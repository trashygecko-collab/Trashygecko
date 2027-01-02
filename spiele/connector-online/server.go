package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"strings"
	"sync/atomic"
	"time"
)

// Diese Datei enthält alles, was die lokale und die Online-Fassung teilen:
// die Endpunkte, die Verbindungs-Zählung und die Kennungen für Spiele. Beide
// Fassungen rufen routes() auf – ein neues Spiel taucht dadurch automatisch in
// beiden auf.

// codeGeheimnis wird beim Start aus crypto/rand gefüllt. Fällt die
// Zufallsquelle später aus, entstehen daraus mit einem Zähler weitere
// unvorhersehbare Codes – nie ein Code ohne Zufallsanteil.
var (
	codeGeheimnis [32]byte
	codeZaehler   atomic.Uint64
)

func init() {
	if _, err := rand.Read(codeGeheimnis[:]); err != nil {
		log.Fatalf("crypto/rand ist nicht verfügbar – sichere Raumcodes sind nicht möglich: %v", err)
	}
}

func randomCode() string {
	return randomCodeMit(rand.Read)
}

// randomCodeMit liest sechzehn Zufallsbytes (128 Bit). Schlägt die Quelle
// fehl, wird der beim Start gesicherte Schlüssel mit einem Zähler gehasht;
// der Code bleibt dadurch unvorhersehbar. Ein leerer oder konstanter Code
// entsteht nie.
func randomCodeMit(quelle func([]byte) (int, error)) string {
	b := make([]byte, 16)
	if n, err := quelle(b); err != nil || n != len(b) {
		var zaehler [8]byte
		binary.LittleEndian.PutUint64(zaehler[:], codeZaehler.Add(1))
		sum := sha256.Sum256(append(codeGeheimnis[:], zaehler[:]...))
		copy(b, sum[:16])
	}
	return "TG-" + strings.ToUpper(hex.EncodeToString(b))
}

// raumCodeLog redigiert einen Raumcode für Warnungen. Der vollständige Code
// ist ein Zugangsmittel und gehört nicht in Protokolle.
func raumCodeLog(code string) string {
	code = strings.ToUpper(strings.TrimSpace(code))
	if len(code) <= 4 {
		return "…"
	}
	return code[:3] + "…" + code[len(code)-4:]
}

// serverFristen bündelt die HTTP-Fristen. Der Connector pollt regelmäßig
// (etwa alle fünf Sekunden), einzelne Rufe sind aber normale, kurze Anfragen.
// Die Schreibfrist liegt über der 10-Sekunden-Grenze der Oberfläche, damit
// langsame, aber legitime Aktionen nicht vorzeitig abbrechen.
type serverFristen struct {
	ReadHeaderTimeout time.Duration
	ReadTimeout       time.Duration
	WriteTimeout      time.Duration
	IdleTimeout       time.Duration
}

var standardFristen = serverFristen{
	ReadHeaderTimeout: 5 * time.Second,
	ReadTimeout:       30 * time.Second,
	WriteTimeout:      30 * time.Second,
	IdleTimeout:       120 * time.Second,
}

func neuerHTTPServer(addr string, handler http.Handler) *http.Server {
	return neuerHTTPServerMit(addr, handler, standardFristen)
}

func neuerHTTPServerMit(addr string, handler http.Handler, fristen serverFristen) *http.Server {
	return &http.Server{
		Addr:              addr,
		Handler:           handler,
		ReadHeaderTimeout: fristen.ReadHeaderTimeout,
		ReadTimeout:       fristen.ReadTimeout,
		WriteTimeout:      fristen.WriteTimeout,
		IdleTimeout:       fristen.IdleTimeout,
	}
}

// zufallsToken erzeugt das Geheimnis, das ein Spieler beim Beitritt bekommt.
// 16 Zufallsbytes als Hex sind nicht erratbar; geraten werden kann höchstens
// die Spielerkennung, und die allein reicht damit zu nichts mehr.
func zufallsToken() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return ""
	}
	return hex.EncodeToString(b)
}

// kontextSchluessel benennt die Werte, die withIdentity an die Handler gibt.
type kontextSchluessel int

const (
	kontextKennung kontextSchluessel = iota
	kontextRaum
)

// kennung liefert die von withIdentity geprüfte Spielerkennung. Die Handler
// lesen sie nur noch hier – der JSON-Rumpf kann eine Aktion damit nicht mehr
// auf einen fremden Platz umlenken.
func kennung(r *http.Request) string {
	wert, _ := r.Context().Value(kontextKennung).(string)
	return wert
}

// raumAusKontext liefert den geprüften Raumcode (Großbuchstaben).
func raumAusKontext(r *http.Request) string {
	wert, _ := r.Context().Value(kontextRaum).(string)
	return wert
}

// withIdentity prüft bei jedem API-Aufruf mit Spielerkennung, ob das
// mitgeschickte Token zu diesem Spieler gehört. Damit kann niemand mit einer
// fremden (etwa aus /api/players ausgelesenen) Kennung einen anderen
// umbenennen, aus einer Partie werfen oder für ihn ziehen. Das Token entsteht
// beim Beitritt (/api/presence) und wird nur dem Gerät ausgegeben, das den
// Platz angelegt hat.
//
// Nebenbei merkt sich die Hülle, wer wirklich etwas tut: Jeder POST außer dem
// automatischen Lebenszeichen zählt als Aktion (Chat, Spielzug, Einladung).
func withIdentity(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.URL.Path, "/api/") {
			next.ServeHTTP(w, r)
			return
		}
		// Online-Räume verbinden nur noch Menschen. Die früheren Bot-Aktionen
		// sind gesperrt, damit auch ein alter Client oder ein direkter Aufruf
		// keinen Computersitz mehr anlegen kann.
		if aktion := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("action"))); aktion == "bot" || aktion == "botadd" || aktion == "botremove" {
			http.Error(w, "Bot-Partien sind im Online-Raum nicht verfügbar.", http.StatusBadRequest)
			return
		}
		// Spiele ohne Online-Modus (Kennzeichen "online": false in der
		// Spieleliste) lehnt der Server auch bei direkten Aufrufen ab. Eine
		// ausgeblendete Schaltfläche allein wäre keine Sperre.
		if aktion := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("action"))); aktion == "create" || aktion == "join" || aktion == "beitreten" {
			if spiel := spielAusPfad(r.URL.Path); spielOhneOnline(spiel) {
				http.Error(w, "Dieses Spiel lässt sich nicht online spielen.", http.StatusConflict)
				return
			}
		}
		code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		token := strings.TrimSpace(r.URL.Query().Get("token"))
		geraet := strings.TrimSpace(r.URL.Query().Get("geraet"))

		// Kennung und Raum aus dem Rumpf füllen nur Lücken in der Adresse.
		// Verbindlich ist, was hier geprüft wird: Die Handler holen die
		// Kennung danach aus dem Kontext (kennung(r)) und nicht mehr aus dem
		// Rumpf – ein Rumpf kann also keine fremde Aktion mehr auslösen.
		rumpfID, rumpfRoom := "", ""
		bodyOK := false
		if r.Method == http.MethodPost {
			body, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
			if err == nil {
				r.Body = io.NopCloser(bytes.NewReader(body))
				var probe struct {
					Room   string `json:"room"`
					ID     string `json:"id"`
					Token  string `json:"token"`
					Geraet string `json:"geraet"`
				}
				if json.Unmarshal(body, &probe) == nil {
					bodyOK = true
					rumpfID = strings.TrimSpace(probe.ID)
					rumpfRoom = strings.ToUpper(strings.TrimSpace(probe.Room))
					if code == "" {
						code = rumpfRoom
					}
					if id == "" {
						id = rumpfID
					}
					if token == "" {
						token = strings.TrimSpace(probe.Token)
					}
					if geraet == "" {
						geraet = strings.TrimSpace(probe.Geraet)
					}
				}
			}
		}
		if id != "" && code != "" {
			mu.Lock()
			gespeichert := ""
			var platz Player
			bekannt := false
			if room := rooms[code]; room != nil {
				if p, ok := room.Players[id]; ok {
					gespeichert = p.Token
					platz = p
					bekannt = true
				}
			}
			// Eine gültige Sitzung dieses Spielers gilt auch dann, wenn der
			// Platz noch ein älteres Token trägt (zweiter Tab, ein anderes
			// Gerät desselben Spielers).
			sitzungGilt := sitzungPasst(id, token)
			// Einheitliche Wiederverbindung für jedes Spiel: Fehlt der Platz,
			// gilt aber die Sitzung und der Spieler sitzt noch in einer
			// laufenden Partie, wird der Platz hier wiederhergestellt – vor
			// jedem Handler, ohne eigene Kopie je Spiel-API.
			if room := rooms[code]; room != nil && !bekannt && sitzungGilt {
				if _, da := room.Players[id]; !da && room.aktivesSpiel(id) != "" {
					platzZurueck(room, id, token, geraet, "")
				}
			}
			mu.Unlock()
			// Nur ein bereits bekannter Platz mit Token kann abgewiesen werden;
			// ein neuer Spieler entsteht im Beitritt.
			if bekannt && !sitzungGilt && gespeichert != "" && gespeichert != token {
				// Ein verlorenes Token erneuert allein der Beitritt: Dort wird
				// die Gerätekennung geprüft und das neue Token gesetzt. Alle
				// anderen Endpunkte bleiben streng.
				darfErneuern := r.URL.Path == "/api/presence" &&
					geraetPasst(platz, geraet, time.Now()) && tokenBrauchbar(token)
				if !darfErneuern {
					http.Error(w, "Diese Spielerkennung gehört zu einem anderen Gerät.", http.StatusForbidden)
					return
				}
			}
		}
		// Erst nach der Token-Prüfung zählt der Rumpf als Aktivität. Sonst
		// könnte ein fremdes Token den Platz eines anderen wach halten.
		// Lebenszeichen und der zentrale Statusruf melden selbst, ob der
		// Spieler etwas getan hat (Feld active). Würden sie hier als Aktion
		// zählen, bliebe die „eingeschlafen“-Meldung aus.
		if bodyOK && r.URL.Path != "/api/presence" && r.URL.Path != "/api/zustand" && id != "" {
			noteActivity(code, id)
		}
		// Geprüfte Identität an die Handler: Sie lesen Kennung und Raum nur
		// noch von hier, nie aus dem Rumpf.
		if id != "" {
			r = r.WithContext(context.WithValue(r.Context(), kontextKennung, id))
		}
		if code != "" {
			r = r.WithContext(context.WithValue(r.Context(), kontextRaum, code))
		}
		next.ServeHTTP(w, r)
	})
}

// routes hängt alle Endpunkte an einen Mux: Connector-Seite, Spiel-APIs und
// die Homepage als statische Dateien.
func routes() http.Handler {
	mux := http.NewServeMux()
	connectorPage := func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write([]byte(page))
	}
	mux.HandleFunc("/connector", connectorPage)
	mux.HandleFunc("/connector/", connectorPage)
	// Die Homepage verlinkt den Connector unter seinem Dateipfad – so heißt die
	// Seite auf GitHub Pages und in der Android-App. Im Docker-Abbild fehlt der
	// Ordner spiele/connector (Quelltext und Programme bleiben draußen), dort
	// antwortete diese Adresse bisher mit 404. Jetzt liefert der Server sie
	// selbst aus, damit ein Link auf allen drei Wegen ankommt.
	mux.HandleFunc("/spiele/connector/connector.html", connectorPage)
	mux.HandleFunc("/api/status", status)
	mux.HandleFunc("/api/spiele", spielRegister)
	mux.HandleFunc("/api/rooms", roomsHandler)
	// Private Einladungen: ohne sichtbaren Code, der Server gibt den Raum
	// allein an die beiden Beteiligten weiter.
	mux.HandleFunc("/api/einladung", einladungHandler)
	mux.HandleFunc("/api/presence", presence)
	// Ein Ruf, alle Zustände: Chat, Spieler, Einladungen, Angebot,
	// Stummschaltungen, laufende Partie und Lebenszeichen in einem. Die
	// Connector-Seite fragt damit im Takt statt mit sieben Timern.
	mux.HandleFunc("/api/zustand", zustandHandler)
	// Identität und Sitzung: /api/ich sagt, wer man ist und wo man sitzt,
	// /api/sitzung meldet an, stellt eine Sitzung wieder her oder meldet ein
	// Gerät ab. Eine neue Identität entsteht nur bei "anmelden".
	mux.HandleFunc("/api/ich", ichHandler)
	mux.HandleFunc("/api/sitzung", sitzungHandler)
	mux.HandleFunc("/api/players", playersHandler)
	mux.HandleFunc("/api/qr", qrCode)
	mux.HandleFunc("/api/messages", messages)
	mux.HandleFunc("/api/smilies", smiliesHandler)
	mux.HandleFunc("/api/tone", toneHandler)
	mux.HandleFunc("/api/moderation", moderationHandler)
	mux.HandleFunc("/api/umbenennen", umbenennenHandler)
	mux.HandleFunc("/api/tictactoe", ticTacToeHandler)
	mux.HandleFunc("/api/viergewinnt", vierGewinntHandler)
	mux.HandleFunc("/api/dame", dameHandler)
	mux.HandleFunc("/api/paare", paareHandler)
	mux.HandleFunc("/api/maensync", maenSyncHandler)
	mux.HandleFunc("/api/kaesekaestche", kaesekaestcheHandler)
	mux.HandleFunc("/api/sim", simHandler)
	mux.HandleFunc("/api/tetris", tetrisHandler)
	mux.HandleFunc("/api/kalaha", kalahaHandler)
	mux.HandleFunc("/api/streichholz", streichholzHandler)
	mux.HandleFunc("/api/muehle", muehleHandler)
	mux.HandleFunc("/api/reversi", reversiHandler)
	mux.HandleFunc("/api/hold", holdHandler)
	mux.HandleFunc("/api/memory", memoryHandler)
	mux.HandleFunc("/api/mastermind", mastermindHandler)
	mux.HandleFunc("/api/skyjo", skyjoHandler)
	mux.HandleFunc("/api/romme", rommeHandler)
	mux.HandleFunc("/api/canasta", canastaHandler)
	mux.HandleFunc("/api/skat", skatHandler)
	mux.HandleFunc("/api/schafkopf", schafkopfHandler)
	mux.HandleFunc("/api/doppelkopf", doppelkopfHandler)
	mux.HandleFunc("/api/bridge", bridgeHandler)
	mux.HandleFunc("/api/watten", wattenHandler)
	mux.HandleFunc("/api/binokel", binokelHandler)
	mux.HandleFunc("/api/cabo", caboHandler)
	mux.HandleFunc("/api/gaigel", gaigelHandler)
	mux.HandleFunc("/api/kniffel", kniffelHandler)
	mux.HandleFunc("/api/zehntausend", zehnTausendHandler)
	mux.HandleFunc("/api/maexchen", maexchenHandler)
	mux.HandleFunc("/api/chicago", chicagoHandler)
	mux.HandleFunc("/api/shipcrew", shipcrewHandler)
	mux.HandleFunc("/api/halma", halmaHandler)
	mux.HandleFunc("/api/minensucher", minensucherHandler)
	mux.HandleFunc("/api/puzzle15", puzzle15Handler)
	mux.HandleFunc("/api/sokoban", sokobanHandler)
	mux.HandleFunc("/api/bejeweled", bejeweledHandler)
	mux.HandleFunc("/api/geckolabyrinth", geckoLabyrinthHandler)
	mux.HandleFunc("/api/geckodungeon", geckoDungeonHandler)
	mux.HandleFunc("/api/samegame", samegameHandler)
	mux.HandleFunc("/api/sudoku", sudokuHandler)
	mux.HandleFunc("/api/wuerfel", wuerfelHandler)
	mux.HandleFunc("/api/schach", chessHandler)
	mux.HandleFunc("/api/go", goHandler)
	mux.HandleFunc("/api/backgammon", backgammonHandler)
	mux.HandleFunc("/api/maumau", maumauHandler)
	mux.HandleFunc("/api/uno", unoHandler)
	mux.HandleFunc("/api/poker", pokerHandler)
	mux.HandleFunc("/api/siebzehn", siebzehnHandler)
	mux.HandleFunc("/api/schiffe", schiffeHandler)
	mux.HandleFunc("/api/pong", pongHandler)
	mux.HandleFunc("/api/airhockey", ahHandler)
	mux.HandleFunc("/api/geckovolley", geckoVolleyHandler)
	mux.HandleFunc("/api/echtzeit", echtzeitHandler)
	// Dingbat: Spieleliste, ROMs (auch aus ZIPs) und das Signalisierungs-
	// Rendezvous des Link-Kabels. Identität und Raum prüft withIdentity.
	mux.HandleFunc("/api/dingbat", dingbatTischHandler)
	mux.HandleFunc("/api/dingbat/roms", dingbatRomsHandler)
	mux.HandleFunc("/api/dingbat/rom/", dingbatRomHandler)
	mux.HandleFunc("/api/dingbat/signal", dingbatSignalHandler)
	mux.HandleFunc("/api/partie", autoPartieHandler)
	mux.HandleFunc("/api/vertrag", vertragHandler)
	mux.HandleFunc("/api/geckoreborn", geckoRebornHandler)
	mux.HandleFunc("/api/geckorunner", geckoRunnerHandler)
	mux.HandleFunc("/api/flappybird", flappyHandler)
	mux.HandleFunc("/api/frogger", froggerHandler)
	mux.HandleFunc("/api/pacman", pacmanHandler)
	mux.HandleFunc("/api/invaders", invadersHandler)
	mux.HandleFunc("/api/arkanoid", arkanoidHandler)
	mux.HandleFunc("/api/arkanoid/kanal", arkanoidKanalHandler)
	mux.HandleFunc("/api/voigtzone", voigtHandler)
	mux.HandleFunc("/api/geckoshooter", geckoShooterHandler)
	mux.HandleFunc("/api/geckowars", geckoWarsHandler)
	mux.HandleFunc("/api/tron", tronHandler)
	mux.HandleFunc("/api/c64/kanal", c64KanalHandler)
	mux.HandleFunc("/api/c64", c64Handler)
	mux.HandleFunc("/api/bomberman", bomberHandler)
	mux.HandleFunc("/api/bubble", bubbleHandler)
	mux.HandleFunc("/api/snake", snakeHandler)
	mux.HandleFunc("/api/schwimmen", schwimmenHandler)
	mux.HandleFunc("/api/arschloch", arschlochHandler)
	mux.HandleFunc("/api/sechsundsechzig", sechsundsechzigHandler)
	mux.HandleFunc("/api/galgen", galgenHandler)
	mux.HandleFunc("/api/ssp", sspHandler)
	mux.HandleFunc("/api/kopfoderzahl", kopfoderzahlHandler)
	mux.HandleFunc("/api/weristes", weristesHandler)
	mux.HandleFunc("/api/sos", sosHandler)
	mux.HandleFunc("/api/doodlejump", doodleHandler)
	mux.HandleFunc("/api/quiz", quizHandler)
	// Fragenkatalog der Scherzshow: GET = lesen, POST = bearbeiten (Editor).
	mux.HandleFunc("/api/quizfragen", quizfragenHandler)
	mux.HandleFunc("/api/bingo", bingoHandler)
	mux.HandleFunc("/api/wortsuche", wortsucheHandler)
	mux.HandleFunc("/api/domino", dominoHandler)
	mux.HandleFunc("/api/schlangen", schlangenHandler)
	mux.HandleFunc("/api/geckoclever", geckocleverHandler)
	mux.HandleFunc("/api/pig", pigHandler)
	mux.HandleFunc("/api/ferkelspiel", ferkelHandler)
	mux.HandleFunc("/api/gaensespiel", gaenseHandler)
	mux.HandleFunc("/api/risiko", risikoSpielHandler)
	mux.HandleFunc("/api/labyrinth", labyrinthHandler)
	mux.HandleFunc("/api/einsxeins", einsxeinsHandler)
	mux.HandleFunc("/api/angebot", angebotHandler)
	mux.HandleFunc("/api/malen", malenHandler)
	mux.HandleFunc("/api/leave", leaveGameHandler)
	mux.HandleFunc("/api/raum/verlassen", wegHandler)
	mux.HandleFunc("/api/imspiel", imSpielHandler)
	// Spielseiten und Skripte ändern sich zwischen den Runden. Seiten werden
	// gar nicht zwischengespeichert, Skripte müssen vor jedem Öffnen
	// nachfragen – sonst spielt ein Gerät mit einem alten Brett weiter (graue
	// Felder, roter Würfel), während der andere schon die neue Fassung hat.
	frisch := func(h http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if strings.HasSuffix(r.URL.Path, ".html") {
				w.Header().Set("Cache-Control", "no-store, must-revalidate")
				w.Header().Set("Pragma", "no-cache")
			} else if strings.HasSuffix(r.URL.Path, ".js") || strings.HasSuffix(r.URL.Path, ".css") {
				w.Header().Set("Cache-Control", "no-cache")
			}
			h.ServeHTTP(w, r)
		})
	}
	mux.Handle("/", frisch(dingbatDateien(http.FileServer(http.Dir(home)))))

	return withIdentity(mitIdempotenz(mitSpielspur(mux)))
}

// mitSpielspur trägt eine Partie sofort in die Spiele-Liste ihres Raums ein,
// sobald sie eröffnet oder gestartet wird. Ohne das erschiene eine Partie, die
// zwischen zwei Statusrufen beginnt und endet, auf keinem anderen Client –
// der Endstand käme nie an. Der Aufruf steht vor dem Handler: Eine Umhüllung
// des Antwortschreibers würde Schnittstellen wie Flushen verdecken.
func mitSpielspur(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			aktion := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("action")))
			if aktion == "create" || aktion == "start" {
				if v, ok := vertragFuer(spielAusPfad(r.URL.Path)); ok {
					spielSpurMerken(raumAusKontext(r), v.ID)
				}
			}
		}
		next.ServeHTTP(w, r)
	})
}

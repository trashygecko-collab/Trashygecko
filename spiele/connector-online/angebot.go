package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strconv"
	"strings"
	"time"
)

// Angebot ist ein offener Spieltisch: Jemand bietet eine Runde an, andere
// nehmen Platz. Ein Raum kann mehrere Tische gleichzeitig haben – einen je
// Spiel, denn je Spiel gibt es einen Spielstand im Raum.
//
// ZielID/ZielName machen daraus eine direkte Einladung: Dann darf nur dieser
// eine Spieler annehmen oder ablehnen, und die Einladung verfällt nach
// angebotFrist – sonst blockierte eine unbeantwortete Einladung das Spiel.
type Angebot struct {
	ID         string    `json:"id"`
	Game       string    `json:"game"`
	GameName   string    `json:"gameName"`
	VonID      string    `json:"vonId"`
	VonName    string    `json:"vonName"`
	ZielID     string    `json:"zielId,omitempty"`
	ZielName   string    `json:"zielName,omitempty"`
	Pairs      int       `json:"pairs,omitempty"`
	Kind       string    `json:"kind,omitempty"`
	MaxPlayers int       `json:"maxPlayers,omitempty"`
	Zeit       time.Time `json:"-"`
	// Vorbereitete Einladung: gewaehlte Spielerzahl (inkl. Spielleiter),
	// Einstellungen und die gezielt eingeladenen Spieler. Ein Angebot ohne
	// Spielerzahl bleibt beim alten Ablauf (sofort offener Tisch).
	Spielerzahl     int            `json:"spielerzahl,omitempty"`
	Einstellungen   map[string]any `json:"einstellungen,omitempty"`
	Zusammenfassung string         `json:"zusammenfassung,omitempty"`
	Ziele           []string       `json:"ziele,omitempty"`
	Abgelehnt       []string       `json:"abgelehnt,omitempty"`
	Gestartet       bool           `json:"gestartet,omitempty"`
	StartFehler     string         `json:"startFehler,omitempty"`
	GestartetAm     time.Time      `json:"-"`
	Startet         bool           `json:"-"`
	// Beigetreten sind die Spieler, die diesen Tisch angenommen haben. Der
	// Ersteller sitzt immer mit; die Liste wächst nur, solange der Tisch offen
	// ist. Wer den Raum verlässt, verschwindet daraus (angeboteVonSpieler).
	Beigetreten []string `json:"-"`
	// Sitze ist abgeleitet: Ersteller und Beigetretene in ihrer Reihenfolge.
	// Damit zeigt die Tischkarte, wer schon sitzt, ohne den Spielstand zu
	// lesen – und ein Beigetretener bekommt kein zweites "Mitspielen".
	Sitze []string `json:"sitze"`
	// Angenommen ist dieselbe Liste fuer die Anzeige in der Vorbereitung.
	Angenommen []string `json:"angenommen,omitempty"`
	// Karten hält fuer Bingo die persönliche Kartenzahl (1 oder 2) je
	// Teilnehmer fest, bis die Runde automatisch startet.
	Karten map[string]int `json:"-"`
}

// angebotFrist: So lange wartet eine direkte Einladung auf Antwort. Danach
// fällt der Tisch weg; sonst bliebe das Spiel besetzt, ohne dass jemand
// antworten kann.
const angebotFrist = 5 * time.Minute

// So lange bleibt eine gestartete Einladung sichtbar, damit alle Geraete den
// Start mitbekommen und die Spielseite von selbst oeffnen koennen.
const angebotStartAnzeige = 2 * time.Minute

func spielName(id string) string { return nameFuer(id) }

// angebotStandard liefert einen Standardwert aus dem zentralen Spielvertrag:
// zuerst aus der Feldbeschreibung, sonst aus den Optionen des Spiels. So hält
// angebot.go keine eigenen Standardwerte mehr fest.
func angebotStandard(spiel, schluessel string) any {
	v, ok := vertragFuer(spiel)
	if !ok {
		return nil
	}
	for _, f := range v.Felder {
		if f.Schluessel == schluessel {
			return feldStandard(f, v.Optionen)
		}
	}
	return v.Optionen[schluessel]
}

func angebotText(w any) string {
	text, _ := w.(string)
	return text
}

func angebotZahl(w any) int {
	switch n := w.(type) {
	case int:
		return n
	case float64:
		return int(n)
	}
	return 0
}

// spielStatus liefert den Zustand der Runde, die zu diesem Spiel im Raum
// steht. ok=false heißt: es steht gar keine Runde. Nur Tischspiele legen beim
// Anbieten sofort eine an – bei Einladungen entsteht sie erst beim Annehmen.
func (r *Room) spielStatus(spiel string) (string, bool) {
	switch spiel {
	case "kniffel":
		if g := r.Kniffel; g != nil {
			return g.Status, true
		}
	case "maumau":
		if g := r.MauMau; g != nil {
			return g.Status, true
		}
	case "uno":
		if g := r.Uno; g != nil {
			return g.Status, true
		}
	case "schwimmen":
		if g := r.Schwimmen; g != nil {
			return g.Status, true
		}
	case "arschloch":
		if g := r.Arschloch; g != nil {
			return g.Status, true
		}
	case "einsxeins":
		if g := r.Rechen; g != nil {
			return g.Status, true
		}
	case "poker":
		if g := r.Poker; g != nil {
			return g.Status, true
		}
	case "siebzehn":
		if g := r.Siebzehn; g != nil {
			return g.Status, true
		}
	case "schiffe":
		if g := r.Schiffe; g != nil {
			return g.Status, true
		}
	case "pong":
		if g := r.Pong; g != nil {
			return g.Status, true
		}
	case "airhockey":
		if g := r.AirHockey; g != nil {
			return g.Status, true
		}
	case "geckovolley":
		if g := r.GeckoVolley; g != nil {
			return g.Status, true
		}
	case "geckoreborn":
		if g := r.GeckoReborn; g != nil {
			return g.Status, true
		}
	case "geckorunner":
		if g := r.GeckoRunner; g != nil {
			return g.Status, true
		}
	case "flappybird":
		if g := r.FlappyBird; g != nil {
			return g.Status, true
		}
	case "frogger":
		if g := r.Frogger; g != nil {
			return g.Status, true
		}
	case "pacman":
		if g := r.Pacman; g != nil {
			return g.Status, true
		}
	case "invaders":
		if g := r.Invaders; g != nil {
			return g.Status, true
		}
	case "arkanoid":
		if g := r.Arkanoid; g != nil {
			return g.Status, true
		}
	case "voigtzone":
		if g := r.Voigt; g != nil {
			return g.Status, true
		}
	case "geckoshooter":
		if g := r.GeckoShooter; g != nil {
			return g.Status, true
		}
	case "geckowars":
		if g := r.GeckoWars; g != nil {
			return g.Status, true
		}
	case "tron":
		if g := r.Tron; g != nil {
			return g.Status, true
		}
	case "dingbat":
		if g := r.Dingbat; g != nil {
			return g.Status, true
		}
	case "c64":
		if g := r.C64; g != nil {
			return g.Status, true
		}
	case "bomberman":
		if g := r.Bomberman; g != nil {
			return g.Status, true
		}
	case "bubble":
		if g := r.Bubble; g != nil {
			return g.Status, true
		}
	case "snake":
		if g := r.Snake; g != nil {
			return g.Status, true
		}
	case "sechsundsechzig":
		if g := r.Sechsundsechzig; g != nil {
			return g.Status, true
		}
	case "galgen":
		if g := r.Galgen; g != nil {
			return g.Status, true
		}
	case "ssp":
		if g := r.SSP; g != nil {
			return g.Status, true
		}
	case "kopfoderzahl":
		if g := r.KopfOderZahl; g != nil {
			return g.Status, true
		}
	case "weristes":
		if g := r.WerIstEs; g != nil {
			return g.Status, true
		}
	case "sos":
		if g := r.SOS; g != nil {
			return g.Status, true
		}
	case "doodlejump":
		if g := r.Doodle; g != nil {
			return g.Status, true
		}
	case "quizshow":
		if g := r.Quiz; g != nil {
			return g.Status, true
		}
	case "bingo":
		if g := r.Bingo; g != nil {
			return g.Status, true
		}
	case "wortsuche":
		if g := r.Wortsuche; g != nil {
			return g.Status, true
		}
	case "domino":
		if g := r.Domino; g != nil {
			return g.Status, true
		}
	case "schlangen":
		if g := r.Schlangen; g != nil {
			return g.Status, true
		}
	case "geckoclever":
		if g := r.GeckoClever; g != nil {
			return g.Status, true
		}
	case "pig":
		if g := r.Pig; g != nil {
			return g.Status, true
		}
	case "ferkelspiel":
		if g := r.Ferkel; g != nil {
			return g.Status, true
		}
	case "gaensespiel":
		if g := r.Gaense; g != nil {
			return g.Status, true
		}
	case "risiko":
		if g := r.Risiko; g != nil {
			return g.Status, true
		}
	case "labyrinth":
		if g := r.Labyrinth; g != nil {
			return g.Status, true
		}
	case "skyjo":
		if g := r.Skyjo; g != nil {
			return g.Status, true
		}
	case "romme":
		if g := r.Romme; g != nil {
			return g.Status, true
		}
	case "canasta":
		if g := r.Canasta; g != nil {
			return g.Status, true
		}
	case "skat":
		if g := r.Skat; g != nil {
			return g.Status, true
		}
	case "schafkopf":
		if g := r.Schafkopf; g != nil {
			return g.Status, true
		}
	case "doppelkopf":
		if g := r.Doppelkopf; g != nil {
			return g.Status, true
		}
	case "bridge":
		if g := r.Bridge; g != nil {
			return g.Status, true
		}
	case "watten":
		if g := r.Watten; g != nil {
			return g.Status, true
		}
	case "binokel":
		if g := r.Binokel; g != nil {
			return g.Status, true
		}
	case "cabo":
		if g := r.Cabo; g != nil {
			return g.Status, true
		}
	case "gaigel":
		if g := r.Gaigel; g != nil {
			return g.Status, true
		}
	case "menschaerger":
		if g := r.Maen; g != nil {
			return g.Status, true
		}
	case "zehntausend":
		if g := r.ZehnTausend; g != nil {
			return g.Status, true
		}
	case "maexchen":
		if g := r.Maexchen; g != nil {
			return g.Status, true
		}
	case "chicago":
		if g := r.Chicago; g != nil {
			return g.Status, true
		}
	case "shipcrew":
		if g := r.ShipCrew; g != nil {
			return g.Status, true
		}
	case "halma":
		if g := r.Halma; g != nil {
			return g.Status, true
		}
	case "minensucher":
		if g := r.Minensucher; g != nil {
			return g.Status, true
		}
	case "puzzle15":
		if g := r.Puzzle15; g != nil {
			return g.Status, true
		}
	case "sokoban":
		if g := r.Sokoban; g != nil {
			return g.Status, true
		}
	case "bejeweled":
		if g := r.Bejeweled; g != nil {
			return g.Status, true
		}
	case "geckolabyrinth":
		if g := r.GeckoLabyrinth; g != nil {
			return g.Status, true
		}
	case "geckodungeon":
		if g := r.GeckoDungeon; g != nil {
			return g.Status, true
		}
	case "samegame":
		if g := r.SameGame; g != nil {
			return g.Status, true
		}
	case "sudoku":
		if g := r.Sudoku; g != nil {
			return g.Status, true
		}
	case "paare":
		if g := r.Paare; g != nil {
			return g.Status, true
		}
	default:
		// Die 18 Würfelspiele teilen sich einen Tisch – gemeint ist nur der,
		// der auch angeboten wurde.
		if api, _ := apiFuer(spiel); api == "wuerfel" {
			if g := r.Wuerfel; g != nil && g.Spiel == spiel {
				return g.Status, true
			}
		}
	}
	return "", false
}

// angebotNochOffen sagt, ob das Angebot noch jemanden aufnehmen kann. Neue
// Spieler nimmt allein die Lobby auf (Status "invited"); sobald die Runde
// läuft – auch wenn sie erst auf der Spielseite gestartet wurde – oder zu Ende
// ist, ist das Angebot erledigt. Die Halle muss dafür nichts aufräumen.

// angeboteKopie liefert alle offenen Tische als Kopien und räumt erledigte
// weg: gestartete Runden, verfallene Einladungen und Tische ohne Spiel.
// Muss unter mu laufen.
func angeboteKopie(room *Room) []Angebot {
	offen := []Angebot{}
	if room == nil {
		return offen
	}
	jetzt := time.Now()
	behalten := room.Angebote[:0]
	for _, a := range room.Angebote {
		if a == nil {
			continue
		}
		if a.Spielerzahl > 0 {
			if a.Gestartet {
				if jetzt.Sub(a.GestartetAm) > angebotStartAnzeige {
					continue
				}
			} else {
				angebotBeigetretenBereinigen(room, a)
				if !room.angebotNochOffen(a) {
					continue
				}
			}
		} else {
			// Eine direkte Einladung, die niemand beantwortet, verfällt: Sonst
			// bliebe ihr Spiel besetzt, obwohl niemand mehr antworten kann.
			if a.ZielID != "" && jetzt.Sub(a.Zeit) > angebotFrist {
				continue
			}
			if !room.angebotNochOffen(a) {
				continue
			}
		}
		behalten = append(behalten, a)
		kopie := *a
		kopie.Sitze = sitzeVon(a)
		kopie.Angenommen = append([]string(nil), a.Beigetreten...)
		kopie.Ziele = append([]string(nil), a.Ziele...)
		kopie.Abgelehnt = append([]string(nil), a.Abgelehnt...)
		if a.Einstellungen != nil {
			kopie.Einstellungen = map[string]any{}
			for k, w := range a.Einstellungen {
				kopie.Einstellungen[k] = w
			}
		}
		offen = append(offen, kopie)
	}
	room.Angebote = behalten
	return offen
}

// sitzeVon nennt Ersteller und Beigetretene eines Tisches – ohne Doppelte,
// auch wenn ein alter Tisch die Kennung zweimal trägt. Muss unter mu laufen.
func sitzeVon(a *Angebot) []string {
	sitze := []string{}
	if a == nil {
		return sitze
	}
	if a.VonID != "" {
		sitze = append(sitze, a.VonID)
	}
	for _, id := range a.Beigetreten {
		if id != "" && !enthaelt(sitze, id) {
			sitze = append(sitze, id)
		}
	}
	return sitze
}

// angebotMitID sucht einen offenen Tisch. Muss unter mu laufen.
func angebotMitID(room *Room, id string) *Angebot {
	if room == nil || id == "" {
		return nil
	}
	for _, a := range room.Angebote {
		if a != nil && a.ID == id {
			return a
		}
	}
	return nil
}

// angebotFuerSpiel sucht den offenen Tisch dieses Spiels. Je Spiel gibt es
// einen Spielstand im Raum, also auch höchstens einen Tisch. Muss unter mu
// laufen.
func angebotFuerSpiel(room *Room, spiel string) *Angebot {
	if room == nil || spiel == "" {
		return nil
	}
	for _, a := range room.Angebote {
		if a != nil && a.Game == spiel && !a.Gestartet {
			return a
		}
	}
	return nil
}

// angebotEntfernen nimmt genau diesen Tisch aus dem Raum. Muss unter mu laufen.
func angebotEntfernen(room *Room, id string) {
	if room == nil || id == "" {
		return
	}
	rest := room.Angebote[:0]
	for _, a := range room.Angebote {
		if a != nil && a.ID != id {
			rest = append(rest, a)
		}
	}
	room.Angebote = rest
}

// angeboteVonSpieler entfernt alle Tische eines Spielers – beim Gehen kann
// niemand mehr annehmen – und streicht ihn aus den Sitzen fremder Tische.
// Sonst stünde auf einer Tischkarte noch jemand, der längst weg ist.
// Muss unter mu laufen.
func angeboteVonSpieler(room *Room, id string) {
	angeboteVonSpielerFuer(room, id, "")
}

// angeboteVonSpielerFuer räumt nur die Tische des genannten Spiels auf. Beim
// Wechsel von einem Spiel zum anderen bleibt so ein bereits neu geöffneter
// Tisch eines anderen Spiels unangetastet. Rückgabe: wurde etwas geändert?
// Muss unter mu laufen.
func angeboteVonSpielerFuer(room *Room, id, spiel string) bool {
	if room == nil || id == "" {
		return false
	}
	geaendert := false
	rest := room.Angebote[:0]
	for _, a := range room.Angebote {
		if a == nil {
			continue
		}
		if spiel != "" && a.Game != spiel {
			rest = append(rest, a)
			continue
		}
		if a.VonID == id {
			geaendert = true
			continue
		}
		if enthaelt(a.Beigetreten, id) {
			bleibt := a.Beigetreten[:0]
			for _, x := range a.Beigetreten {
				if x != id {
					bleibt = append(bleibt, x)
				}
			}
			a.Beigetreten = bleibt
			geaendert = true
		}
		rest = append(rest, a)
	}
	room.Angebote = rest
	return geaendert
}

func (r *Room) angebotNochOffen(a *Angebot) bool {
	if a == nil {
		return false
	}
	if a.Spielerzahl > 0 {
		return !a.Gestartet && !a.Startet
	}
	// Malen ist eine gemeinsame Fläche ohne Plätze: sie bleibt offen.
	if istGemeinsam(a.Game) {
		return true
	}
	// Einladungen an einen Spieler erledigen sich beim Annehmen oder Ablehnen.
	if !istTisch(a.Game) {
		return true
	}
	status, da := r.spielStatus(a.Game)
	if !da {
		return false
	}
	return status == "invited"
}

// spielAufruf ruft einen Spiel-Endpunkt von innen auf – wie ein Klick eines
// Spielers. So gelten beim Beitritt genau dieselben Prüfungen wie sonst.
func spielAufruf(api, code, aktion string, felder map[string]any) (int, string) {
	// Der Aufruf gilt als Klick des Spielers, also gehört sein Token dazu –
	// sonst weist die Kennungsprüfung ihn als fremdes Gerät ab.
	if id, ok := felder["id"].(string); ok && id != "" {
		mu.Lock()
		if room := rooms[code]; room != nil {
			if p, gefunden := room.Players[id]; gefunden {
				felder["token"] = p.Token
			}
		}
		mu.Unlock()
	}
	body, _ := json.Marshal(felder)
	ziel := "/api/" + api + "?room=" + url.QueryEscape(code) + "&action=" + url.QueryEscape(aktion)
	req := httptest.NewRequest(http.MethodPost, ziel, bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	routes().ServeHTTP(rec, req)
	return rec.Code, strings.TrimSpace(rec.Body.String())
}

// angebotHandler: GET liefert das offene Angebot des Raums (oder null),
// POST bietet eine Runde an, tritt ihr bei oder zieht sie zurück.
func angebotHandler(w http.ResponseWriter, r *http.Request) {
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	if code == "" {
		http.Error(w, "Spielraum-Code fehlt", http.StatusBadRequest)
		return
	}

	if r.Method == http.MethodGet {
		// Eine Antwort für alle: die Liste der offenen Tische (leer, wenn keiner
		// steht). Wer einen bestimmten sucht, nimmt ihn aus der Liste – über die
		// Kennung oder das Spiel.
		mu.Lock()
		offen := angeboteKopie(rooms[code])
		mu.Unlock()
		jsonResponse(w, offen)
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID     string `json:"id"`
		Action string `json:"action"`
		Game   string `json:"game"`
		// AngebotID nennt den Tisch. Ohne sie gilt der Tisch zum Spiel – das
		// reicht, solange je Spiel nur einer offen ist, und hält alte Aufrufer
		// am Leben.
		AngebotID string `json:"angebotId"`
		// ZielID macht aus dem Angebot eine direkte Einladung an genau diesen
		// Spieler.
		ZielID     string `json:"zielId"`
		Pairs      int    `json:"pairs"`
		Kind       string `json:"kind"`
		MaxPlayers int    `json:"maxPlayers"`
		Menschen   int    `json:"menschen"`
		Stufe      string `json:"stufe"`
		// Gemeinsame Spielvorbereitung: gewaehlte Spielerzahl (inkl. Spielleiter),
		// Einstellungen und die gezielt eingeladenen Spieler.
		Spielerzahl   int            `json:"spielerzahl"`
		Einstellungen map[string]any `json:"einstellungen"`
		Ziele         []string       `json:"ziele"`
		// Zwei Spiele brauchen beim Eröffnen eine Angabe: Halma die Brettform,
		// Ship Captain Crew die Rundenzahl. Beides steht in der Spielauswahl und
		// wird hier an das Spiel durchgereicht.
		Variante string `json:"variante"`
		Anzahl   int    `json:"anzahl"`
		Runden   int    `json:"runden"`
		// Bingo: persönliche Kartenzahl (1 oder 2) des Spielers, der bietet
		// oder annimmt. Jeder Spieler bringt seine eigene Zahl mit.
		Karten int `json:"karten"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	input.ID = kennung(r)
	aktion := strings.ToLower(strings.TrimSpace(input.Action))

	switch aktion {
	case "bieten":
		spiel := strings.ToLower(strings.TrimSpace(input.Game))
		api, bekannt := apiFuer(spiel)
		if !bekannt {
			http.Error(w, "Dieses Spiel lässt sich nicht anbieten.", http.StatusBadRequest)
			return
		}
		mu.Lock()
		room := rooms[code]
		if room == nil {
			mu.Unlock()
			http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
			return
		}
		room.cleanPlayers()
		player, ok := room.Players[input.ID]
		if !ok {
			mu.Unlock()
			http.Error(w, "Bitte erneut dem Spielraum beitreten.", http.StatusForbidden)
			return
		}
		// Malen ist eine gemeinsame Flaeche: Ist der Zeichenraum schon offen,
		// wird kein zweiter Ablauf angeboten. Die bestehende Flaeche erreicht
		// man ueber die Laufende-Partien-Liste bzw. openMalen.
		if spiel == "malen" && room.malenAktiv() {
			mu.Unlock()
			http.Error(w, "Malen ist bereits geöffnet.", http.StatusConflict)
			return
		}
		vorbereitet := input.Spielerzahl > 0
		var gewaehlt map[string]any
		var zusammenfassung string
		var zielIDs []string
		var ersetzt bool
		if vorbereitet {
			minZahl, maxZahl := spielerzahl(spiel)
			if input.Spielerzahl < minZahl || (maxZahl > 0 && input.Spielerzahl > maxZahl) {
				mu.Unlock()
				http.Error(w, "Bitte eine passende Spielerzahl wählen.", http.StatusBadRequest)
				return
			}
			// Top-Level-Felder aelterer Aufrufer in die Einstellungskarte heben.
			eingabe := map[string]any{}
			for k, v := range input.Einstellungen {
				eingabe[k] = v
			}
			if _, da := eingabe["pairs"]; !da && input.Pairs > 0 {
				eingabe["pairs"] = input.Pairs
			}
			if _, da := eingabe["kind"]; !da && input.Kind != "" {
				eingabe["kind"] = input.Kind
			}
			if _, da := eingabe["variante"]; !da && input.Variante != "" {
				eingabe["variante"] = input.Variante
			}
			if _, da := eingabe["runden"]; !da && input.Runden > 0 {
				eingabe["runden"] = input.Runden
			}
			if _, da := eingabe["stufe"]; !da && input.Stufe != "" {
				eingabe["stufe"] = input.Stufe
			}
			var fehler string
			gewaehlt, fehler = EinstellungenNormalisieren(spiel, eingabe)
			if fehler != "" {
				mu.Unlock()
				http.Error(w, fehler, http.StatusBadRequest)
				return
			}
			if fehler = spielerzahlEinstellung(spiel, input.Spielerzahl, gewaehlt); fehler != "" {
				mu.Unlock()
				http.Error(w, fehler, http.StatusBadRequest)
				return
			}
			zusammenfassung = EinstellungenZusammenfassung(spiel, gewaehlt)
			gesehen := map[string]bool{}
			for _, roh := range input.Ziele {
				z := strings.TrimSpace(roh)
				if z == "" || z == input.ID || gesehen[z] {
					continue
				}
				gs, da := room.Players[z]
				if !da {
					mu.Unlock()
					http.Error(w, "Ein eingeladener Spieler ist nicht mehr im Spielraum.", http.StatusNotFound)
					return
				}
				if !gs.anwesend(time.Now()) {
					mu.Unlock()
					http.Error(w, "Ein eingeladener Spieler ist gerade nicht da.", http.StatusConflict)
					return
				}
				gesehen[z] = true
				zielIDs = append(zielIDs, z)
			}
			if len(zielIDs) == 0 {
				for zid, gs := range room.Players {
					if zid != input.ID && gs.anwesend(time.Now()) {
						zielIDs = append(zielIDs, zid)
					}
				}
			}
			if len(zielIDs) < input.Spielerzahl-1 {
				mu.Unlock()
				http.Error(w, "Es sind nicht genug Mitspieler im Spielraum ("+strconv.Itoa(len(zielIDs))+" von "+strconv.Itoa(input.Spielerzahl-1)+" nötig).", http.StatusConflict)
				return
			}
		}
		// Je Spiel ein Tisch: Wer denselben Tisch noch einmal anbietet, ersetzt
		// seinen eigenen; ein fremder Tisch bleibt stehen (sonst würde ein
		// zweiter Spieler den ersten still verdrängen).
		if alt := angebotFuerSpiel(room, spiel); alt != nil {
			if alt.VonID != input.ID {
				mu.Unlock()
				http.Error(w, "Für dieses Spiel steht schon ein Tisch offen.", http.StatusConflict)
				return
			}
			// Der eigene Tisch steht schon und die Runde dazu läuft noch:
			// Dann ist der Klick "noch einmal anbieten" der Wunsch, diese
			// Runde zu öffnen. Ein neues Eröffnen würde am laufenden Spiel
			// mit 409 scheitern und den Tisch sogar aus der Lobby nehmen.
			if status, da := room.spielStatus(spiel); da && status != "finished" && !vorbereitet {
				mu.Unlock()
				w.WriteHeader(http.StatusNoContent)
				return
			}
			if status, da := room.spielStatus(spiel); da && status != "finished" && vorbereitet {
				mu.Unlock()
				http.Error(w, "Für dieses Spiel läuft gerade eine Partie. Bitte erst beenden.", http.StatusConflict)
				return
			}
			angebotEntfernen(room, alt.ID)
			ersetzt = alt.Spielerzahl > 0
		}
		// Direkte Einladung: Der Eingeladene muss da sein, sonst kommt sie nie an.
		ziel := strings.TrimSpace(input.ZielID)
		zielName := ""
		if !vorbereitet && ziel != "" {
			if ziel == input.ID {
				mu.Unlock()
				http.Error(w, "Bitte einen anderen Spieler auswählen.", http.StatusBadRequest)
				return
			}
			zielSpieler, da := room.Players[ziel]
			if !da {
				mu.Unlock()
				http.Error(w, "Der Spieler ist nicht mehr im Spielraum.", http.StatusNotFound)
				return
			}
			if !zielSpieler.anwesend(time.Now()) {
				mu.Unlock()
				http.Error(w, "Der Spieler ist gerade nicht da.", http.StatusConflict)
				return
			}
			zielName = zielSpieler.Name
		}
		neu := &Angebot{
			ID:         randomCode(),
			Game:       spiel,
			GameName:   spielName(spiel),
			VonID:      input.ID,
			VonName:    player.Name,
			ZielID:     ziel,
			ZielName:   zielName,
			Pairs:      input.Pairs,
			Kind:       input.Kind,
			MaxPlayers: input.MaxPlayers,
			Zeit:       time.Now(),
		}
		if spiel == "bingo" {
			neu.Karten = map[string]int{input.ID: bingoKartenZahl(input.Karten)}
		}
		if vorbereitet {
			neu.Spielerzahl = input.Spielerzahl
			neu.Einstellungen = gewaehlt
			neu.Zusammenfassung = zusammenfassung
			neu.Ziele = zielIDs
		}
		room.Angebote = append(room.Angebote, neu)
		tischID := neu.ID
		room.LastActive = time.Now()
		mu.Unlock()

		if vorbereitet {
			mu.Lock()
			if room := rooms[code]; room != nil {
				if ersetzt {
					room.addMessage(Message{
						Text: "Die Einladung zu " + spielName(spiel) + " wurde geändert – bitte neu annehmen.",
						Time: uhrzeit(time.Now()), System: true,
					})
				}
				text := player.Name + " lädt zu " + spielName(spiel) + " ein (" + strconv.Itoa(input.Spielerzahl) + " Spieler"
				if zusammenfassung != "" {
					text += " · " + zusammenfassung
				}
				text += ")."
				room.addMessage(Message{
					Name: player.Name, Text: text, Time: uhrzeit(time.Now()),
					SenderID: input.ID, GameInvite: true, Angebot: true,
					Game: spiel, GameID: tischID,
					Details: zusammenfassung, Spielerzahl: input.Spielerzahl,
				})
			}
			mu.Unlock()
			w.WriteHeader(http.StatusNoContent)
			return
		}

		// Tischspiele sofort eröffnen: der Ersteller sitzt schon, die anderen
		// kommen über den Knopf im Chat dazu.
		if istTisch(spiel) {
			felder := map[string]any{"id": input.ID}
			felder["spiel"] = spiel
			if input.Pairs > 0 {
				felder["pairs"] = input.Pairs
			}
			if input.Kind != "" {
				felder["kind"] = input.Kind
			}
			if input.MaxPlayers > 0 {
				felder["maxPlayers"] = input.MaxPlayers
			}
			// Kommt nichts mit (alte Seite im Zwischenspeicher, Angebot aus
			// einem alten Tab), gilt der Standard – sonst ließe sich das Spiel
			// gar nicht eröffnen.
			if spiel == "halma" {
				if input.Variante == "" {
					input.Variante = angebotText(angebotStandard(spiel, "variante"))
				}
				if input.Anzahl == 0 {
					input.Anzahl = angebotZahl(angebotStandard(spiel, "anzahl"))
				}
				felder["variante"] = input.Variante
				felder["anzahl"] = input.Anzahl
			}
			if spiel == "minensucher" {
				if input.Variante == "" {
					input.Variante = angebotText(angebotStandard(spiel, "variante"))
				}
				if input.Stufe == "" {
					input.Stufe = angebotText(angebotStandard(spiel, "stufe"))
				}
				felder["variante"] = input.Variante
				felder["stufe"] = input.Stufe
			}
			if spiel == "puzzle15" {
				if input.Stufe == "" {
					input.Stufe = angebotText(angebotStandard(spiel, "stufe"))
				}
				felder["stufe"] = input.Stufe
			}
			if spiel == "shipcrew" {
				if input.Runden == 0 {
					input.Runden = angebotZahl(angebotStandard(spiel, "runden"))
				}
				felder["runden"] = input.Runden
			}
			// Paare finden: Ohne Angabe (alter Aufruf) gilt die Standardauswahl
			// aus dem Spielvertrag, damit bestehende Tische weiter funktionieren.
			if spiel == "paare" {
				if input.Pairs == 0 {
					input.Pairs = angebotZahl(angebotStandard(spiel, "pairs"))
				}
				if input.Kind == "" {
					input.Kind = angebotText(angebotStandard(spiel, "kind"))
				}
				felder["pairs"] = input.Pairs
				felder["kind"] = input.Kind
			}
			// Mensch ärgere dich nicht: Die Sitzzahl steht in der Spielauswahl
			// (maxPlayers), das Spiel liest sie beim Eröffnen als "anzahl". Ohne
			// das Umlegen entstand jede Runde mit zwei Sitzen – egal, was im
			// Connector eingestellt war.
			if spiel == "menschaerger" {
				sitze := input.MaxPlayers
				if sitze == 0 {
					sitze = input.Anzahl
				}
				if sitze < 2 || sitze > 4 {
					sitze = 2
				}
				felder["anzahl"] = sitze
				felder["menschen"] = input.Menschen
				felder["stufe"] = input.Stufe
			}
			if spiel == "bingo" {
				felder["karten"] = bingoKartenZahl(input.Karten)
			}
			if nr, text := spielAufruf(api, code, "create", felder); nr >= 300 {
				mu.Lock()
				if room := rooms[code]; room != nil {
					angebotEntfernen(room, tischID)
				}
				mu.Unlock()
				http.Error(w, "Das Spiel lässt sich gerade nicht öffnen: "+text, http.StatusConflict)
				return
			}
		}

		mu.Lock()
		if room := rooms[code]; room != nil && angebotMitID(room, tischID) != nil {
			msg := Message{
				Name:       player.Name,
				Text:       "bietet " + spielName(spiel) + " an.",
				Time:       uhrzeit(time.Now()),
				SenderID:   input.ID,
				GameInvite: true,
				Angebot:    true,
				Game:       spiel,
				GameID:     tischID,
			}
			// Eine direkte Einladung ist ein Flüstern an genau diesen Spieler –
			// sie steht damit nur in seinem Chat und nur er kann sie annehmen.
			if ziel != "" {
				msg.Text = "lädt dich zu " + spielName(spiel) + " ein."
				msg.ToID, msg.ToName, msg.Whisper = ziel, zielName, true
			}
			room.addMessage(msg)
		}
		mu.Unlock()
		w.WriteHeader(http.StatusNoContent)
		return

	case "annehmen":
		mu.Lock()
		room := rooms[code]
		if room == nil {
			mu.Unlock()
			http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
			return
		}
		room.cleanPlayers()
		player, ok := room.Players[input.ID]
		if !ok {
			mu.Unlock()
			http.Error(w, "Bitte erneut dem Spielraum beitreten.", http.StatusForbidden)
			return
		}
		tisch := angebotMitID(room, input.AngebotID)
		if tisch == nil {
			tisch = angebotFuerSpiel(room, strings.ToLower(strings.TrimSpace(input.Game)))
		}
		if tisch == nil {
			mu.Unlock()
			http.Error(w, "Es steht gerade kein Angebot offen.", http.StatusConflict)
			return
		}
		if tisch.Spielerzahl > 0 {
			if tisch.VonID == input.ID {
				mu.Unlock()
				http.Error(w, "Du hast die Runde selbst eingeladen.", http.StatusBadRequest)
				return
			}
			if tisch.Gestartet {
				mu.Unlock()
				http.Error(w, "Die Partie läuft bereits.", http.StatusConflict)
				return
			}
			if tisch.Startet {
				mu.Unlock()
				http.Error(w, "Die Partie startet bereits.", http.StatusConflict)
				return
			}
			if len(tisch.Ziele) > 0 && !enthaelt(tisch.Ziele, input.ID) {
				mu.Unlock()
				http.Error(w, "Du bist zu dieser Einladung nicht eingeladen.", http.StatusForbidden)
				return
			}
			if enthaelt(tisch.Beigetreten, input.ID) {
				mu.Unlock()
				http.Error(w, "Du hast bereits zugesagt.", http.StatusConflict)
				return
			}
			if enthaelt(tisch.Abgelehnt, input.ID) {
				mu.Unlock()
				http.Error(w, "Du hast diese Einladung abgelehnt.", http.StatusConflict)
				return
			}
			angebotBeigetretenBereinigen(room, tisch)
			if len(tisch.Beigetreten) >= tisch.Spielerzahl-1 {
				mu.Unlock()
				http.Error(w, "Die Partie ist bereits voll.", http.StatusConflict)
				return
			}
			if tisch.Game == "bingo" {
				if tisch.Karten == nil {
					tisch.Karten = map[string]int{}
				}
				tisch.Karten[input.ID] = bingoKartenZahl(input.Karten)
			}
			tisch.Beigetreten = append(tisch.Beigetreten, input.ID)
			voll := len(tisch.Beigetreten) >= tisch.Spielerzahl-1
			if voll {
				tisch.Startet = true
			}
			tischID := tisch.ID
			spiel := tisch.Game
			room.addMessage(Message{Text: player.Name + " sagt zu " + spielName(spiel) + ".", Time: uhrzeit(time.Now()), System: true})
			room.LastActive = time.Now()
			mu.Unlock()
			if !voll {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			fehler := angebotStarten(code, tischID)
			mu.Lock()
			startMeldung := ""
			if r2 := rooms[code]; r2 != nil {
				if q := angebotMitID(r2, tischID); q != nil && !q.Gestartet {
					q.Startet = false
					if fehler == "" {
						q.Gestartet = true
						q.GestartetAm = time.Now()
						q.StartFehler = ""
						startMeldung = angebotStartMeldung(r2, q, "")
					} else {
						q.StartFehler = fehler
						startMeldung = angebotStartMeldung(r2, q, fehler)
					}
					if startMeldung != "" {
						r2.addMessage(Message{Text: startMeldung, Time: uhrzeit(time.Now()), System: true})
					}
				}
			}
			mu.Unlock()
			if fehler == "" {
				spielSpurMerken(code, spiel)
			}
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if tisch.VonID == input.ID {
			mu.Unlock()
			http.Error(w, "Du hast die Runde selbst angeboten.", http.StatusBadRequest)
			return
		}
		// Eine direkte Einladung gilt genau einem Spieler.
		if tisch.ZielID != "" && tisch.ZielID != input.ID {
			mu.Unlock()
			http.Error(w, "Dieser Tisch ist für "+tisch.ZielName+" reserviert.", http.StatusForbidden)
			return
		}
		if !room.angebotNochOffen(tisch) {
			angebotEntfernen(room, tisch.ID)
			mu.Unlock()
			http.Error(w, "Die Runde ist schon gestartet – hier ist nichts mehr offen.", http.StatusConflict)
			return
		}
		angebot := *tisch
		mu.Unlock()

		api, _ := apiFuer(angebot.Game)
		if istGemeinsam(angebot.Game) {
			// Gemeinsame Flaeche: Der erste Beitritt legt das Malbrett an,
			// weitere behalten es. Bei vorbereiteten Einladungen macht das
			// angebotStarten ueber denselben join-Schritt.
			if nr, text := spielAufruf(api, code, "join", map[string]any{"id": input.ID}); nr >= 300 {
				http.Error(w, text, http.StatusConflict)
				return
			}
		} else if istTisch(angebot.Game) {
			felder := map[string]any{"id": input.ID, "spiel": angebot.Game}
			if angebot.Game == "bingo" {
				felder["karten"] = bingoKartenZahl(input.Karten)
			}
			if nr, text := spielAufruf(api, code, "join", felder); nr >= 300 {
				http.Error(w, text, http.StatusConflict)
				return
			}
		} else {
			felder := map[string]any{"id": angebot.VonID, "toId": input.ID}
			if angebot.Pairs > 0 {
				felder["pairs"] = angebot.Pairs
			}
			if angebot.Kind != "" {
				felder["kind"] = angebot.Kind
			}
			if angebot.MaxPlayers > 0 {
				felder["maxPlayers"] = angebot.MaxPlayers
			}
			if nr, text := spielAufruf(api, code, "invite", felder); nr >= 300 {
				http.Error(w, text, http.StatusConflict)
				return
			}
			if nr, text := spielAufruf(api, code, "accept", map[string]any{"id": input.ID}); nr >= 300 {
				http.Error(w, text, http.StatusConflict)
				return
			}
		}

		mu.Lock()
		if room := rooms[code]; room != nil {
			// Der Platz am Tisch gehört jetzt ihm: Die Karte zeigt ihn als
			// sitzend und bietet kein zweites Mitspielen mehr an.
			if tisch := angebotMitID(room, angebot.ID); tisch != nil && !enthaelt(tisch.Beigetreten, input.ID) {
				tisch.Beigetreten = append(tisch.Beigetreten, input.ID)
			}
			text := player.Name + " spielt jetzt " + angebot.GameName + " mit."
			if istGemeinsam(angebot.Game) {
				text = player.Name + " malt jetzt mit."
			}
			room.addMessage(Message{
				Text:   text,
				Time:   uhrzeit(time.Now()),
				System: true,
			})
			// Spiele für zwei sind damit besetzt – der Tisch ist erledigt.
			// An Tischen mit mehreren Plätzen bleiben freie Plätze offen.
			if !istTisch(angebot.Game) && !istGemeinsam(angebot.Game) {
				angebotEntfernen(room, angebot.ID)
			}
		}
		mu.Unlock()
		w.WriteHeader(http.StatusNoContent)
		return

	case "ablehnen":
		// Zu zweit ist ein Angebot eine Einladung an genau diesen einen
		// Spieler – der darf sie auch ablehnen. Sind mehr im Raum, kann
		// jemand anderes noch mitspielen; dann bleibt das Angebot stehen.
		mu.Lock()
		defer mu.Unlock()
		room := rooms[code]
		if room == nil {
			http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
			return
		}
		room.cleanPlayers()
		player, ok := room.Players[input.ID]
		if !ok {
			http.Error(w, "Bitte erneut dem Spielraum beitreten.", http.StatusForbidden)
			return
		}
		tisch := angebotMitID(room, input.AngebotID)
		if tisch == nil {
			tisch = angebotFuerSpiel(room, strings.ToLower(strings.TrimSpace(input.Game)))
		}
		if tisch == nil {
			http.Error(w, "Es steht gerade kein Angebot offen.", http.StatusConflict)
			return
		}
		if tisch.Spielerzahl > 0 {
			if tisch.VonID == input.ID {
				http.Error(w, "Du hast die Runde selbst eingeladen.", http.StatusBadRequest)
				return
			}
			if tisch.Gestartet || tisch.Startet {
				http.Error(w, "Die Partie läuft bereits.", http.StatusConflict)
				return
			}
			if len(tisch.Ziele) > 0 && !enthaelt(tisch.Ziele, input.ID) {
				http.Error(w, "Du bist zu dieser Einladung nicht eingeladen.", http.StatusForbidden)
				return
			}
			if enthaelt(tisch.Beigetreten, input.ID) {
				http.Error(w, "Du hast bereits zugesagt.", http.StatusConflict)
				return
			}
			if !enthaelt(tisch.Abgelehnt, input.ID) {
				tisch.Abgelehnt = append(tisch.Abgelehnt, input.ID)
			}
			room.LastActive = time.Now()
			room.addMessage(Message{
				Text: player.Name + " lehnt die Einladung zu " + tisch.GameName + " ab.",
				Time: uhrzeit(time.Now()), System: true,
			})
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if tisch.VonID == input.ID {
			http.Error(w, "Du hast die Runde selbst angeboten.", http.StatusBadRequest)
			return
		}
		// Eine direkte Einladung darf nur der Eingeladene ablehnen – und sie ist
		// damit erledigt, egal wie viele sonst im Raum sind. Ein offenes Angebot
		// bleibt stehen, solange noch jemand anderes mitspielen könnte.
		if tisch.ZielID != "" {
			if tisch.ZielID != input.ID {
				http.Error(w, "Diese Einladung gilt "+tisch.ZielName+".", http.StatusForbidden)
				return
			}
		} else if room.anwesend() > 2 {
			http.Error(w, "Es sind noch andere im Raum – das Angebot bleibt offen.", http.StatusConflict)
			return
		}
		angebotEntfernen(room, tisch.ID)
		room.LastActive = time.Now()
		room.addMessage(Message{
			Text:   player.Name + " lehnt ab.",
			Time:   uhrzeit(time.Now()),
			System: true,
		})
		w.WriteHeader(http.StatusNoContent)
		return

	case "zurueck":
		mu.Lock()
		defer mu.Unlock()
		room := rooms[code]
		if room == nil {
			http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
			return
		}
		player, ok := room.Players[input.ID]
		if !ok {
			http.Error(w, "Bitte erneut dem Spielraum beitreten.", http.StatusForbidden)
			return
		}
		tisch := angebotMitID(room, input.AngebotID)
		if tisch == nil {
			tisch = angebotFuerSpiel(room, strings.ToLower(strings.TrimSpace(input.Game)))
		}
		if tisch == nil || tisch.VonID != input.ID {
			http.Error(w, "Es steht kein eigenes Angebot offen.", http.StatusConflict)
			return
		}
		if tisch.Spielerzahl > 0 {
			text := player.Name + " zieht die Einladung zu " + tisch.GameName + " zurück."
			if len(tisch.Beigetreten) > 0 {
				text = player.Name + " bricht die Partie " + tisch.GameName + " ab."
				if namen := namenFuerIds(room, tisch.Beigetreten); len(namen) > 0 {
					text += " Zugesagt hatten: " + strings.Join(namen, ", ") + "."
				}
			}
			angebotEntfernen(room, tisch.ID)
			room.addMessage(Message{Text: text, Time: uhrzeit(time.Now()), System: true})
			w.WriteHeader(http.StatusNoContent)
			return
		}
		angebotEntfernen(room, tisch.ID)
		room.addMessage(Message{
			Text:   player.Name + " zieht das Angebot zurück.",
			Time:   uhrzeit(time.Now()),
			System: true,
		})
		w.WriteHeader(http.StatusNoContent)
		return

	case "starten":
		mu.Lock()
		room := rooms[code]
		if room == nil {
			mu.Unlock()
			http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
			return
		}
		if _, ok := room.Players[input.ID]; !ok {
			mu.Unlock()
			http.Error(w, "Bitte erneut dem Spielraum beitreten.", http.StatusForbidden)
			return
		}
		tisch := angebotMitID(room, input.AngebotID)
		if tisch == nil {
			tisch = angebotFuerSpiel(room, strings.ToLower(strings.TrimSpace(input.Game)))
		}
		if tisch == nil || tisch.VonID != input.ID || tisch.Spielerzahl <= 0 {
			mu.Unlock()
			http.Error(w, "Es steht keine eigene vorbereitete Einladung offen.", http.StatusConflict)
			return
		}
		if tisch.Gestartet {
			mu.Unlock()
			http.Error(w, "Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if tisch.Startet {
			mu.Unlock()
			http.Error(w, "Die Partie startet bereits.", http.StatusConflict)
			return
		}
		angebotBeigetretenBereinigen(room, tisch)
		if len(tisch.Beigetreten) < tisch.Spielerzahl-1 {
			mu.Unlock()
			http.Error(w, "Es fehlen noch Spieler.", http.StatusConflict)
			return
		}
		tisch.Startet = true
		tisch.StartFehler = ""
		tischID, spiel := tisch.ID, tisch.Game
		mu.Unlock()
		fehler := angebotStarten(code, tischID)
		mu.Lock()
		if r2 := rooms[code]; r2 != nil {
			if q := angebotMitID(r2, tischID); q != nil && !q.Gestartet {
				q.Startet = false
				q.StartFehler = fehler
				if fehler == "" {
					q.Gestartet = true
					q.GestartetAm = time.Now()
				}
				if m := angebotStartMeldung(r2, q, fehler); m != "" {
					r2.addMessage(Message{Text: m, Time: uhrzeit(time.Now()), System: true})
				}
			}
		}
		mu.Unlock()
		if fehler == "" {
			spielSpurMerken(code, spiel)
		} else {
			http.Error(w, fehler, http.StatusConflict)
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}

	http.Error(w, "Unbekannte Aktion", http.StatusBadRequest)
}

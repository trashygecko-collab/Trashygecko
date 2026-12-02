package main

// Online-Mehrspieler für Das verrückte Labyrinth (Risiko hat seit dem
// 22.11.2026 ein eigenes, servergeprüftes Spiel in risiko.go/risiko_raum.go,
// Mensch ärgere dich nicht seit dem 28.11.2026 in maen.go).
//
// Das Labyrinth rechnet seine Regeln im Browser; der Server führt nur Sitze,
// Zugreihenfolge und den zuletzt gemeldeten Stand. Mensch ärgere dich nicht
// benutzt denselben Lobby-/Sitzweg, würfelt und zieht aber ausschließlich hier:
// der Browser schickt nur "wurf" und "figur", nie einen fertigen Stand.
// Damit gibt es für beide Spiele eine gemeinsame Hülle (Räume, Sitze, Version,
// Wiederverbindung), aber nur einen Schreibweg je Betriebsart.

import (
	"encoding/json"
	"io"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

// SyncSpieler ist ein Sitz am Tisch.
type SyncSpieler struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Platz  int    `json:"platz"`
	Bereit bool   `json:"bereit"`
	Bot    bool   `json:"bot,omitempty"`
}

// SyncGame ist eine Partie eines Spiels mit verteiltem Spielstand.
type SyncGame struct {
	ID      string        `json:"id"`
	Status  string        `json:"status"` // invited | active | finished
	Spieler []SyncSpieler `json:"spieler"`
	Anzahl  int           `json:"anzahl"`
	// MenschSitze ist die Zahl der Menschen, die vor dem Start Platz nehmen
	// dürfen. Die übrigen Sitze füllt der Server beim Start mit Bots. Ohne
	// dieses Feld gilt die alte Regel: alle Sitze sind für Menschen gedacht.
	MenschSitze int             `json:"menschSitze,omitempty"`
	Current     int             `json:"current"`
	Sieger      int             `json:"sieger"`
	ZugNr       int             `json:"zugNr"`
	Stand       json.RawMessage `json:"stand"`
	Version     int             `json:"version"`
	Note        string          `json:"note"`
	HostID      string          `json:"-"`
	// Bot-Stufe und Denkpause gelten nur, solange ein Computer am Zug ist.
	BotStufe string    `json:"botStufe,omitempty"`
	BotFrist time.Time `json:"-"`
}

const syncStandMax = 256 * 1024 // ein Stand bleibt weit darunter

type syncArt struct {
	Name     string
	Min, Max int
	// ServerBot: Der Server spielt Computersitze selbst. Beim Labyrinth steht
	// das Regelwerk in bot_labyrinth.go, bei Mensch ärgere dich nicht in
	// maen.go.
	ServerBot bool
}

var syncArten = map[string]syncArt{
	"labyrinth":    {Name: "Das verrückte Labyrinth", Min: 2, Max: 4, ServerBot: true},
	"menschaerger": {Name: "Mensch ärgere dich nicht", Min: 2, Max: 4, ServerBot: true},
}

// syncFeld liefert den Platz im Raum, an dem die Partie dieser Art liegt.
func syncFeld(room *Room, art string) **SyncGame {
	switch art {
	case "menschaerger":
		return &room.Maen
	}
	return &room.Labyrinth
}

func syncSicht(g *SyncGame) *SyncGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Spieler = append([]SyncSpieler{}, g.Spieler...)
	if len(g.Stand) > 0 {
		c.Stand = append(json.RawMessage{}, g.Stand...)
	}
	return &c
}

func syncPlatzVon(g *SyncGame, id string) int {
	for i, p := range g.Spieler {
		if p.ID == id {
			return i
		}
	}
	return -1
}

func syncMenschen(g *SyncGame) int {
	if g == nil {
		return 0
	}
	n := 0
	for _, p := range g.Spieler {
		if !p.Bot {
			n++
		}
	}
	return n
}

// syncFreierPlatz liefert den ersten unbesetzten Platz oder -1.
func syncFreierPlatz(g *SyncGame) int {
	if g == nil {
		return -1
	}
	for p := 0; p < g.Anzahl; p++ {
		belegt := false
		for _, s := range g.Spieler {
			if s.Platz == p {
				belegt = true
				break
			}
		}
		if !belegt {
			return p
		}
	}
	return -1
}

// syncIDs listet die Kennungen der Sitzenden – für leave.go.
func syncIDs(g *SyncGame) []string {
	if g == nil {
		return nil
	}
	ids := make([]string, 0, len(g.Spieler))
	for _, p := range g.Spieler {
		ids = append(ids, p.ID)
	}
	return ids
}

// syncSitzOrdnung haelt die Sitzliste in Platz-Reihenfolge. Der Spielstand
// nummeriert die Figuren nach Platz, und Current/Weiter sind Indizes in genau
// dieser Liste: ohne feste Ordnung wuerde nach einem spaeteren Beitritt der
// falsche Spieler ziehen.
func syncSitzOrdnung(g *SyncGame) {
	if g == nil {
		return
	}
	sort.SliceStable(g.Spieler, func(a, b int) bool { return g.Spieler[a].Platz < g.Spieler[b].Platz })
}

func labyrinthHandler(w http.ResponseWriter, r *http.Request) { syncHandler(w, r, "labyrinth") }

// maensync ist der Standweg für Mensch ärgere dich nicht (Regeln im Spiel).
func maenSyncHandler(w http.ResponseWriter, r *http.Request) { syncHandler(w, r, "menschaerger") }

// syncHandler bedient beide Spiele: ?room=…&action=… (POST) bzw. GET.
func syncHandler(w http.ResponseWriter, r *http.Request, art string) {
	regeln, bekannt := syncArten[art]
	if !bekannt {
		http.Error(w, "Unbekanntes Spiel", http.StatusBadRequest)
		return
	}
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	if code == "" {
		http.Error(w, "Spielraum-Code fehlt", http.StatusBadRequest)
		return
	}

	if r.Method == http.MethodGet {
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		mu.Lock()
		room := rooms[code]
		if room == nil {
			mu.Unlock()
			http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
			return
		}
		if _, ok := room.Players[id]; !ok {
			mu.Unlock()
			http.Error(w, "Bitte zuerst dem Spielraum beitreten.", http.StatusForbidden)
			return
		}
		g := *syncFeld(room, art)
		// Labyrinth und Mensch ärgere dich nicht haben ihr Regelwerk auf dem
		// Server; jeder Abruf treibt fällige Computersitze weiter.
		if art == "labyrinth" {
			labyrinthBotTreiben(room, g, time.Now())
		} else if art == "menschaerger" {
			maenBotTreiben(g)
		}
		sicht := syncSicht(g)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": sicht})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID       string          `json:"id"`
		Anzahl   int             `json:"anzahl"`
		Menschen int             `json:"menschen"`
		Weiter   int             `json:"weiter"`
		Ende     bool            `json:"ende"`
		Stufe    string          `json:"stufe"`
		Platz    int             `json:"platz"`
		Figur    int             `json:"figur"`
		Stand    json.RawMessage `json:"stand"`
		// Version ist die Version, auf der der eingereichte Stand beruht.
		// Der Client sendet sie; fehlt sie, lässt sich kein veralteter Stand
		// erkennen und der Ruf wird abgelehnt.
		Version *int `json:"version"`
	}
	roh, err := io.ReadAll(io.LimitReader(r.Body, syncStandMax+4096))
	if err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	if err := json.Unmarshal(roh, &input); err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	input.ID = kennung(r)
	action := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("action")))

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
	fehler := func(status int, text string) {
		mu.Unlock()
		http.Error(w, text, status)
	}
	feld := syncFeld(room, art)
	g := *feld

	switch action {
	// Gegen Bots: der Mensch eröffnet, die übrigen Plätze gehören dem Server.
	// Die erste Seite baut die Aufstellung wie bei jeder Partie und schickt
	// sie als Stand; ab dem zweiten Zug spielt der Bot.
	case "bot":
		if !regeln.ServerBot {
			fehler(http.StatusBadRequest, "In "+regeln.Name+" setzt der Server keine Computer ein – die Züge kommen aus dem Browser.")
			return
		}
		if g != nil && g.Status != "finished" {
			fehler(http.StatusConflict, "In diesem Spielraum läuft bereits eine "+regeln.Name+"-Partie.")
			return
		}
		anzahl := input.Anzahl
		if anzahl < regeln.Min || anzahl > regeln.Max {
			anzahl = regeln.Min
		}
		stufe := botStufe(input.Stufe)
		room.botNamenNeu()
		neu := &SyncGame{
			ID: randomCode(), Status: "active", Anzahl: anzahl, Current: 0,
			Sieger: -1, ZugNr: 1, Version: 1, HostID: input.ID,
			Spieler:  []SyncSpieler{{ID: input.ID, Name: player.Name, Platz: 0}},
			BotStufe: stufe,
		}
		var namen []string
		for n := 1; n < anzahl; n++ {
			neu.Spieler = append(neu.Spieler, SyncSpieler{
				ID: botID(n), Name: room.botName(n), Platz: n, Bereit: true, Bot: true,
			})
			namen = append(namen, room.botName(n))
		}
		neu.Note = player.Name + " spielt gegen " + strings.Join(namen, " und ") +
			" (" + botStufeText(stufe) + ")."
		if art == "menschaerger" {
			if err := maenStarten(neu); err != nil {
				fehler(http.StatusBadRequest, err.Error())
				return
			}
		}
		*feld = neu
		room.addMessage(Message{
			Name: player.Name,
			Text: "spielt " + regeln.Name + " gegen " + strings.Join(namen, " und ") +
				" (" + botStufeText(stufe) + ").",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	// botadd setzt einen Computer auf einen freien Platz, solange die Partie
	// noch nicht laeuft. Damit lassen sich gemischte Runden bauen (zwei
	// Menschen und zwei Computer): der Computer ist einfach ein Sitz wie jeder
	// andere, gespielt wird er vom Server (bot_labyrinth.go).
	case "botadd":
		if !regeln.ServerBot {
			fehler(http.StatusBadRequest, "In "+regeln.Name+" setzt der Server keine Computer ein – die Züge kommen aus dem Browser.")
			return
		}
		if g == nil || g.Status != "invited" {
			fehler(http.StatusConflict, "Computer lassen sich nur vor dem Start setzen.")
			return
		}
		if syncPlatzVon(g, input.ID) != 0 {
			fehler(http.StatusForbidden, "Nur der Gastgeber setzt Computer.")
			return
		}
		if len(g.Spieler) >= g.Anzahl {
			fehler(http.StatusConflict, "Es ist kein Platz mehr frei.")
			return
		}
		frei := -1
		for p := 0; p < g.Anzahl; p++ {
			belegt := false
			for _, s := range g.Spieler {
				if s.Platz == p {
					belegt = true
					break
				}
			}
			if !belegt {
				frei = p
				break
			}
		}
		if frei < 0 {
			fehler(http.StatusConflict, "Es ist kein Platz mehr frei.")
			return
		}
		stufe := botStufe(input.Stufe)
		if g.BotStufe == "" {
			g.BotStufe = stufe
		}
		bot := SyncSpieler{ID: botID(frei), Name: room.botName(frei), Platz: frei, Bereit: true, Bot: true}
		g.Spieler = append(g.Spieler, bot)
		// Wer ausdrücklich einen Computer setzt, ersetzt damit einen noch freien
		// menschlichen Platz. Sonst würde der Start weiter auf einen Menschen
		// warten, obwohl der Gastgeber schon einen Computer gewählt hat.
		if g.MenschSitze > syncMenschen(g) && syncMenschen(g) >= 2 {
			g.MenschSitze = syncMenschen(g)
		}
		syncSitzOrdnung(g)
		g.Version++
		g.Note = bot.Name + " (" + botStufeText(stufe) + ") setzt sich dazu."

	case "botremove":
		if !regeln.ServerBot {
			fehler(http.StatusBadRequest, "In "+regeln.Name+" setzt der Server keine Computer ein.")
			return
		}
		if g == nil || g.Status != "invited" {
			fehler(http.StatusConflict, "Computer lassen sich nur vor dem Start entfernen.")
			return
		}
		if syncPlatzVon(g, input.ID) != 0 {
			fehler(http.StatusForbidden, "Nur der Gastgeber entfernt Computer.")
			return
		}
		weg := -1
		for i, s := range g.Spieler {
			if s.Bot && (input.Platz < 0 || s.Platz == input.Platz) {
				weg = i
				if input.Platz >= 0 {
					break
				}
			}
		}
		if weg < 0 {
			fehler(http.StatusConflict, "Kein Computer an diesem Platz.")
			return
		}
		name := g.Spieler[weg].Name
		g.Spieler = append(g.Spieler[:weg], g.Spieler[weg+1:]...)
		syncSitzOrdnung(g)
		g.Version++
		g.Note = name + " verlässt den Tisch."

	case "create":
		if g != nil && g.Status != "finished" {
			fehler(http.StatusConflict, "In diesem Spielraum läuft bereits eine "+regeln.Name+"-Partie.")
			return
		}
		anzahl := input.Anzahl
		if anzahl < regeln.Min || anzahl > regeln.Max {
			anzahl = regeln.Min
		}
		menschen := input.Menschen
		if menschen == 0 {
			// Alte Connector-Seiten schicken keine Menschenzahl: Dann bleiben
			// alle Sitze für Menschen reserviert.
			menschen = anzahl
		}
		if menschen < 2 {
			menschen = 2
		}
		if menschen > anzahl {
			menschen = anzahl
		}
		neu := &SyncGame{
			ID: randomCode(), Status: "invited", Anzahl: anzahl, MenschSitze: menschen, Current: 0,
			Sieger: -1, ZugNr: 0, Version: 1, HostID: input.ID,
			Spieler:  []SyncSpieler{{ID: input.ID, Name: player.Name, Platz: 0}},
			BotStufe: botStufe(input.Stufe),
			Note:     player.Name + " eröffnet " + regeln.Name + ".",
		}
		*feld = neu
		room.addMessage(Message{
			Name: player.Name, Text: "eröffnet " + regeln.Name + ".",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	// join und rejoin tun dasselbe: Platz nehmen, solange einer frei ist –
	// rejoin auch in einer laufenden Partie (Handy gesperrt, Neuladen).
	case "join", "rejoin":
		if g == nil {
			fehler(http.StatusConflict, "Es läuft gerade keine "+regeln.Name+"-Partie.")
			return
		}
		if g.Status == "finished" {
			fehler(http.StatusConflict, "Diese Partie ist beendet.")
			return
		}
		if syncPlatzVon(g, input.ID) >= 0 {
			break
		}
		if action == "join" && g.Status != "invited" {
			fehler(http.StatusConflict, "Die Partie läuft schon.")
			return
		}
		if len(g.Spieler) >= g.Anzahl {
			fehler(http.StatusConflict, "Diese Partie ist schon voll.")
			return
		}
		if action == "join" && syncMenschen(g) >= g.MenschSitze {
			fehler(http.StatusConflict, "Alle menschlichen Plätze sind besetzt – die übrigen Sitze gehören den Computern.")
			return
		}
		frei := syncFreierPlatz(g)
		if frei < 0 {
			fehler(http.StatusConflict, "Diese Partie ist schon voll.")
			return
		}
		g.Spieler = append(g.Spieler, SyncSpieler{ID: input.ID, Name: player.Name, Platz: frei})
		syncSitzOrdnung(g)
		if action == "join" {
			g.Note = player.Name + " spielt mit."
		} else {
			g.Note = player.Name + " ist wieder dabei."
		}
		g.Version++

	case "ready":
		if g == nil || g.Status != "invited" {
			fehler(http.StatusConflict, "Bereit drücken geht nur vor dem Start.")
			return
		}
		k := syncPlatzVon(g, input.ID)
		if k < 0 {
			fehler(http.StatusForbidden, "Du sitzt nicht an diesem Tisch.")
			return
		}
		g.Spieler[k].Bereit = !g.Spieler[k].Bereit
		g.Version++

	case "config":
		if art != "menschaerger" {
			fehler(http.StatusBadRequest, "Unbekannte Aktion.")
			return
		}
		if g == nil || g.Status != "invited" {
			fehler(http.StatusConflict, "Die Tischgröße lässt sich nur vor dem Start ändern.")
			return
		}
		if syncPlatzVon(g, input.ID) != 0 {
			fehler(http.StatusForbidden, "Nur der Gastgeber stellt den Tisch ein.")
			return
		}
		anzahl := input.Anzahl
		if anzahl < regeln.Min || anzahl > regeln.Max {
			fehler(http.StatusBadRequest, "Die Spielerzahl muss zwischen "+strconv.Itoa(regeln.Min)+" und "+strconv.Itoa(regeln.Max)+" liegen.")
			return
		}
		menschen := input.Menschen
		if menschen < 2 || menschen > anzahl {
			fehler(http.StatusBadRequest, "Es müssen zwei bis "+strconv.Itoa(anzahl)+" Menschen mitspielen.")
			return
		}
		if syncMenschen(g) > menschen {
			fehler(http.StatusConflict, "Es sitzen bereits mehr Menschen am Tisch.")
			return
		}
		if len(g.Spieler) > anzahl {
			fehler(http.StatusConflict, "Es sitzen bereits mehr Spieler am Tisch.")
			return
		}
		// Computer sind nur eine Ergänzung beim Start; eine geänderte
		// Konfiguration beginnt ohne sie.
		menschenAmTisch := make([]SyncSpieler, 0, len(g.Spieler))
		for _, s := range g.Spieler {
			if !s.Bot {
				menschenAmTisch = append(menschenAmTisch, s)
			}
		}
		g.Spieler = menschenAmTisch
		g.Anzahl = anzahl
		g.MenschSitze = menschen
		g.BotStufe = botStufe(input.Stufe)
		g.Version++
		g.Note = "Tisch: " + strconv.Itoa(menschen) + " Menschen + " +
			strconv.Itoa(anzahl-menschen) + " Computer (" + botStufeText(g.BotStufe) + ")."

	case "start":
		if g == nil || g.Status != "invited" {
			fehler(http.StatusConflict, "Es wartet keine Partie auf den Start.")
			return
		}
		if syncPlatzVon(g, input.ID) != 0 {
			fehler(http.StatusForbidden, "Nur der Gastgeber startet die Partie.")
			return
		}
		if len(g.Spieler) < regeln.Min {
			fehler(http.StatusConflict, regeln.Name+" braucht mindestens "+strconv.Itoa(regeln.Min)+" Spieler.")
			return
		}
		if art == "menschaerger" {
			if syncMenschen(g) < g.MenschSitze {
				fehler(http.StatusConflict, "Es fehlen noch "+strconv.Itoa(g.MenschSitze-syncMenschen(g))+" menschliche Spieler.")
				return
			}
			// Die konfigurierten Computer füllen die restlichen Plätze. Sie sind
			// keine Menschen und warten deshalb nicht auf einen Beitritt.
			room.botNamenNeu()
			for len(g.Spieler) < g.Anzahl {
				platz := syncFreierPlatz(g)
				if platz < 0 {
					break
				}
				g.Spieler = append(g.Spieler, SyncSpieler{
					ID: botID(platz), Name: room.botName(platz), Platz: platz,
					Bereit: true, Bot: true,
				})
			}
		} else if len(g.Spieler) < g.Anzahl {
			fehler(http.StatusConflict, "Es fehlen noch Spieler: "+strconv.Itoa(len(g.Spieler))+" von "+strconv.Itoa(g.Anzahl)+" Plätzen besetzt.")
			return
		}
		syncSitzOrdnung(g)
		for _, p := range g.Spieler {
			if !p.Bereit {
				fehler(http.StatusConflict, p.Name+" ist noch nicht bereit.")
				return
			}
		}
		syncSitzOrdnung(g)
		g.Status = "active"
		g.Current = 0
		g.Sieger = -1
		g.ZugNr = 1
		if art == "menschaerger" {
			if err := maenStarten(g); err != nil {
				fehler(http.StatusBadRequest, err.Error())
				return
			}
		} else {
			g.Stand = nil // die erste Seite baut die Aufstellung und schickt sie
			g.Version++
			g.Note = "Los geht's – " + g.Spieler[0].Name + " beginnt."
		}

	// Mensch ärgere dich nicht: Der Browser schickt Absichten, keinen Stand.
	// Wurf und Figurenwahl prüft ausschließlich maen.go.
	case "wurf":
		if art != "menschaerger" {
			fehler(http.StatusBadRequest, "Unbekannte Aktion.")
			return
		}
		if g == nil || g.Status != "active" {
			fehler(http.StatusConflict, "Es läuft gerade keine aktive Partie.")
			return
		}
		k := syncPlatzVon(g, input.ID)
		if k < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		z, err := maenStandLesen(g)
		if err != nil {
			fehler(http.StatusConflict, err.Error())
			return
		}
		if z.AmZug != k || !z.Spieler[k].Mensch {
			fehler(http.StatusConflict, "Jetzt ist "+g.Spieler[z.AmZug].Name+" am Zug.")
			return
		}
		if err := maenWurf(g, z, botZufall().Intn(6)+1); err != nil {
			fehler(http.StatusConflict, err.Error())
			return
		}
		maenStandSchreiben(g, z)

	case "figur":
		if art != "menschaerger" {
			fehler(http.StatusBadRequest, "Unbekannte Aktion.")
			return
		}
		if g == nil || g.Status != "active" {
			fehler(http.StatusConflict, "Es läuft gerade keine aktive Partie.")
			return
		}
		k := syncPlatzVon(g, input.ID)
		if k < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		z, err := maenStandLesen(g)
		if err != nil {
			fehler(http.StatusConflict, err.Error())
			return
		}
		if z.AmZug != k || !z.Spieler[k].Mensch {
			fehler(http.StatusConflict, "Jetzt ist "+g.Spieler[z.AmZug].Name+" am Zug.")
			return
		}
		if err := maenZiehen(g, z, input.Figur-1); err != nil {
			fehler(http.StatusConflict, err.Error())
			return
		}
		maenStandSchreiben(g, z)

	// zug und stand nehmen einen vollständigen Spielstand an. Nur wer am Zug
	// ist, darf ihn schicken; die Version verhindert, dass ein alter Stand
	// einen neueren überschreibt. Für Mensch ärgere dich nicht ist dieser Weg
	// gesperrt – dort gilt ausschließlich der Serverstand aus maen.go.
	case "zug", "stand":
		if art == "menschaerger" {
			fehler(http.StatusBadRequest, "Der Spielstand wird serverseitig geführt; bitte würfeln und eine Figur wählen.")
			return
		}
		if g == nil || g.Status != "active" {
			fehler(http.StatusConflict, "Es läuft gerade keine aktive Partie.")
			return
		}
		k := syncPlatzVon(g, input.ID)
		if k < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		if g.Current != k {
			fehler(http.StatusConflict, "Jetzt ist "+g.Spieler[g.Current].Name+" am Zug.")
			return
		}
		if len(input.Stand) == 0 || len(input.Stand) > syncStandMax {
			fehler(http.StatusBadRequest, "Der Spielstand fehlt oder ist zu groß.")
			return
		}
		var probe map[string]any
		if err := json.Unmarshal(input.Stand, &probe); err != nil {
			fehler(http.StatusBadRequest, "Der Spielstand ist kein gültiges JSON.")
			return
		}
		weiter := input.Weiter
		if weiter < 0 || weiter >= len(g.Spieler) {
			weiter = (k + 1) % len(g.Spieler)
		}
		// Mensch und Bot setzen ihren Stand über dieselbe Stelle: Reihenfolge,
		// Version, Zugnummer und „beendet“ prüft der Server für beide gleich.
		if input.Version == nil {
			fehler(http.StatusConflict, "Die Spielstand-Version fehlt – bitte den aktuellen Stand laden.")
			return
		}
		if !syncStandUebernehmen(g, input.Stand, weiter, input.Ende, action == "zug", *input.Version) {
			fehler(http.StatusConflict, "Der Spielstand ist veraltet – bitte den aktuellen Stand laden.")
			return
		}
		if action == "stand" && !input.Ende {
			g.Note = "Aufstellung steht."
		}

	case "neu":
		if g == nil || (g.Status != "finished" && g.Status != "active") {
			fehler(http.StatusConflict, "Eine neue Runde geht erst nach dem Start.")
			return
		}
		if syncPlatzVon(g, input.ID) < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		// Dieselben Sitze, neuer Stand: die Reihenfolge beginnt wieder vorn.
		// Computer sind sofort bereit; Menschen bestätigen weiterhin selbst.
		for i := range g.Spieler {
			g.Spieler[i].Bereit = g.Spieler[i].Bot
		}
		g.Status = "invited"
		g.Stand = nil
		g.Current = 0
		g.Sieger = -1
		g.ZugNr = 0
		g.Version++
		g.Note = "Neue Runde – bitte bereit drücken."

		menschen, bots := 0, 0
		for _, p := range g.Spieler {
			if p.Bot {
				bots++
			} else {
				menschen++
			}
		}
		if menschen == 1 && bots > 0 {
			// Reine Bot-Partie: der eine Mensch startet die Revanche sofort,
			// ohne eine zweite Bereit-Runde.
			for i := range g.Spieler {
				if !g.Spieler[i].Bot {
					g.Spieler[i].Bereit = true
				}
			}
			g.Status = "active"
			g.Current = 0
			g.ZugNr = 1
			if art == "menschaerger" {
				if err := maenStarten(g); err != nil {
					g.Status = "invited"
					g.ZugNr = 0
				}
			} else {
				g.Stand = nil
				g.Version++
				g.Note = "Los geht's – " + g.Spieler[0].Name + " beginnt."
			}
		}

	default:
		fehler(http.StatusBadRequest, "Unbekannte Aktion.")
		return
	}

	if art == "labyrinth" {
		labyrinthBotFristSetzen(*feld, time.Now())
	}
	room.LastActive = time.Now()
	result := syncSicht(*feld)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

// syncStandUebernehmen setzt einen vollständigen Stand: neuer Stand, neuer
// Spieler am Zug, neue Version. neuerZug zählt die Zugnummer hoch (ein Zug),
// sonst handelt es sich um die Aufstellung. ende beendet die Partie und
// erklärt den Spieler am Zug zum Sieger.
func syncStandUebernehmen(g *SyncGame, stand json.RawMessage, weiter int, ende, neuerZug bool, erwartet int) bool {
	if g == nil || len(g.Spieler) == 0 {
		return false
	}
	if erwartet != g.Version {
		return false
	}
	if weiter < 0 || weiter >= len(g.Spieler) {
		weiter = (g.Current + 1) % len(g.Spieler)
	}
	g.Stand = append(json.RawMessage{}, stand...)
	g.Current = weiter
	g.Version++
	g.Note = ""
	if neuerZug {
		g.ZugNr++
	}
	if ende {
		g.Status = "finished"
		g.Sieger = weiter
		g.Note = g.Spieler[weiter].Name + " gewinnt."
	}
	return true
}

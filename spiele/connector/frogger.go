package main

// Frogger im Connector: kooperativer Zweispieler-Modus auf einem Feld.
//
// Beide Geräte steuern ihren eigenen Frosch mit eigener Bewegung und eigener
// Kollision (Schnittstelle 2.0, kein /api/ aus dem Spiel). Der Server führt
// den Tisch (Host = Spieler 1, Gast = Spieler 2), das gemeinsame Level, die
// gemeinsamen Leben und Punkte sowie den zuletzt gemeldeten Froschstand je
// Spieler. Die Bahnen entstehen auf beiden Geräten gleich aus dem Level; die
// Startzeit je Level hält sie im Takt.
//
//   - Beide müssen in verschiedenen Buchten ankommen; erst dann ist das Level
//     geschafft und der Server schaltet nach kurzer Pause weiter.
//   - Jeder Tod kostet ein gemeinsames Leben (drei insgesamt).
//   - Sind alle zwölf Level geschafft oder die Leben aufgebraucht, gibt es ein
//     Ergebnis; der Gastgeber startet vom Ergebnis aus eine neue Partie.

import (
	"encoding/json"
	"io"
	"math"
	"net/http"
	"strings"
	"time"
)

const (
	froggerLevelAnzahl    = 12
	froggerFeldW          = 416.0
	froggerFeldH          = 416.0
	froggerZeitMax        = 35.0
	froggerStartLeben     = 3
	froggerLevelFensterMs = 2400
	froggerVorlaufMs      = 1200
	froggerMaxPunkte      = 1000000
	froggerMaxBodyBytes   = 32 << 10
)

// Buchten mittig auf den Spalten 1, 3, 5, 7, 9 (Spielfeld 13x13, Z = 32).
var froggerBuchtSpalten = [5]int{1, 3, 5, 7, 9}

type FroggerSitzStand struct {
	X        float64 `json:"x"`
	Y        float64 `json:"y"`
	Huepfend bool    `json:"huepfend"`
	ZuHause  bool    `json:"zuHause"`
	Bucht    int     `json:"bucht"`
	Zeit     float64 `json:"zeit"`
	Tode     int     `json:"tode"`
	Seq      int64   `json:"seq"`
}

type FroggerGame struct {
	ID             string
	Status         string // invited, spiel, ergebnis
	HostID         string
	HostName       string
	GuestID        string
	GuestName      string
	Level          int
	Punkte         int
	Rev            int64
	StartAt        int64 // Unix ms, Beginn der Bahnbewegung im aktuellen Level
	LevelFertigBis int64 // Unix ms, ab dem das nächste Level beginnt (0 = keins)
	Host           FroggerSitzStand
	Guest          FroggerSitzStand
	Erfolg         bool
	Text           string
	Zuletzt        time.Time
}

type FroggerSitz struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	Rolle    string  `json:"rolle"`
	X        float64 `json:"x"`
	Y        float64 `json:"y"`
	Huepfend bool    `json:"huepfend"`
	ZuHause  bool    `json:"zuHause"`
	Bucht    int     `json:"bucht"`
	Zeit     float64 `json:"zeit"`
	Tode     int     `json:"tode"`
	Seq      int64   `json:"seq"`
}

type FroggerAnsicht struct {
	ID             string        `json:"id"`
	Status         string        `json:"status"`
	Level          int           `json:"level"`
	LevelAnzahl    int           `json:"levelAnzahl"`
	Punkte         int           `json:"punkte"`
	Leben          int           `json:"leben"`
	StartAt        int64         `json:"startAt"`
	LevelFertigBis int64         `json:"levelFertigBis"`
	Rev            int64         `json:"rev"`
	HostID         string        `json:"hostId"`
	HostName       string        `json:"hostName"`
	GuestID        string        `json:"guestId,omitempty"`
	GuestName      string        `json:"guestName,omitempty"`
	Spieler        []FroggerSitz `json:"spieler"`
	Erfolg         bool          `json:"erfolg"`
	Text           string        `json:"text"`
}

type froggerEingabe struct {
	ID       string  `json:"id"`
	X        float64 `json:"x"`
	Y        float64 `json:"y"`
	Huepfend bool    `json:"huepfend"`
	ZuHause  bool    `json:"zuHause"`
	Bucht    int     `json:"bucht"`
	Zeit     float64 `json:"zeit"`
	Tode     int     `json:"tode"`
	Seq      int64   `json:"seq"`
	Level    int     `json:"level"`
}

func froggerStartX(rolle string) float64 {
	// Spieler 1 (Host) startet links, Spieler 2 (Gast) rechts daneben.
	spalte := 5.0
	if rolle == "guest" {
		spalte = 7.0
	}
	return spalte*32 + 16
}

func froggerLeer(rolle string) FroggerSitzStand {
	return FroggerSitzStand{
		X: froggerStartX(rolle), Y: 12*32 + 16,
		Bucht: -1, Zeit: froggerZeitMax,
	}
}

func froggerNeu(id, hostID, hostName string) *FroggerGame {
	return &FroggerGame{
		ID: id, Status: "invited", HostID: hostID, HostName: hostName,
		Level: 1, Host: froggerLeer("host"), Guest: froggerLeer("guest"),
		Rev: 1, Zuletzt: time.Now(),
	}
}

func froggerIDs(g *FroggerGame) []string {
	if g == nil {
		return nil
	}
	ids := []string{g.HostID}
	if g.GuestID != "" {
		ids = append(ids, g.GuestID)
	}
	return ids
}

// Spieler liefert die Sitze – für leave.go (Sitzprüfung, partien, aktivesSpiel).
func (g *FroggerGame) Spieler() []string {
	return froggerIDs(g)
}

func froggerSitz(g *FroggerGame, id string) *FroggerSitzStand {
	if g == nil {
		return nil
	}
	if id == g.HostID {
		return &g.Host
	}
	if g.GuestID != "" && id == g.GuestID {
		return &g.Guest
	}
	return nil
}

func froggerLeben(g *FroggerGame) int {
	if g == nil {
		return 0
	}
	tode := g.Host.Tode
	if g.GuestID != "" {
		tode += g.Guest.Tode
	}
	leben := froggerStartLeben - tode
	if leben < 0 {
		return 0
	}
	return leben
}

func froggerRunden(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*10) / 10
}

func froggerKlemme(v, min, max float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return min
	}
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

func froggerGanz(v, min, max int) int {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

func froggerAnsicht(g *FroggerGame) *FroggerAnsicht {
	if g == nil {
		return nil
	}
	a := &FroggerAnsicht{
		ID: g.ID, Status: g.Status, Level: g.Level, LevelAnzahl: froggerLevelAnzahl,
		Punkte: g.Punkte, Leben: froggerLeben(g), StartAt: g.StartAt,
		LevelFertigBis: g.LevelFertigBis, Rev: g.Rev,
		HostID: g.HostID, HostName: g.HostName, GuestID: g.GuestID, GuestName: g.GuestName,
		Erfolg: g.Erfolg, Text: g.Text, Spieler: []FroggerSitz{},
	}
	a.Spieler = append(a.Spieler, FroggerSitz{
		ID: g.HostID, Name: g.HostName, Rolle: "host",
		X: froggerRunden(g.Host.X), Y: froggerRunden(g.Host.Y),
		Huepfend: g.Host.Huepfend, ZuHause: g.Host.ZuHause, Bucht: g.Host.Bucht,
		Zeit: froggerRunden(g.Host.Zeit), Tode: g.Host.Tode, Seq: g.Host.Seq,
	})
	if g.GuestID != "" {
		a.Spieler = append(a.Spieler, FroggerSitz{
			ID: g.GuestID, Name: g.GuestName, Rolle: "guest",
			X: froggerRunden(g.Guest.X), Y: froggerRunden(g.Guest.Y),
			Huepfend: g.Guest.Huepfend, ZuHause: g.Guest.ZuHause, Bucht: g.Guest.Bucht,
			Zeit: froggerRunden(g.Guest.Zeit), Tode: g.Guest.Tode, Seq: g.Guest.Seq,
		})
	}
	return a
}

func froggerSetzeErgebnis(g *FroggerGame, erfolg bool, text string) {
	g.Status = "ergebnis"
	g.Erfolg = erfolg
	g.Text = text
	g.LevelFertigBis = 0
	g.Rev++
	g.Zuletzt = time.Now()
}

// froggerPruefen wertet den gemeinsamen Stand aus: Leben, gemeinsamer
// Levelabschluss (beide Frösche in verschiedenen Buchten) und Levelwechsel.
func froggerPruefen(g *FroggerGame, jetztMs int64) {
	if g == nil || g.Status != "spiel" || g.GuestID == "" {
		return
	}
	if froggerLeben(g) <= 0 {
		froggerSetzeErgebnis(g, false, "Keine Leben mehr – die Frösche haben es nicht geschafft.")
		return
	}
	beideZuhause := g.Host.ZuHause && g.Guest.ZuHause &&
		g.Host.Bucht >= 0 && g.Guest.Bucht >= 0 && g.Host.Bucht != g.Guest.Bucht
	if !beideZuhause {
		g.LevelFertigBis = 0
		return
	}
	if g.LevelFertigBis == 0 {
		g.LevelFertigBis = jetztMs + froggerLevelFensterMs
		return
	}
	if jetztMs < g.LevelFertigBis {
		return
	}
	// Wie im lokalen Spiel: +200 Punkte für das gemeinsam geschaffte Level.
	g.Punkte = froggerGanz(g.Punkte+200, 0, froggerMaxPunkte)
	if g.Level >= froggerLevelAnzahl {
		froggerSetzeErgebnis(g, true, "Gemeinsam alle zwölf Level geschafft – beide Frösche sind zu Hause!")
		return
	}
	// Nächstes Level: beide Frösche zurück an den Start, Tode bleiben gezählt.
	g.Level++
	todeH, seqH := g.Host.Tode, g.Host.Seq
	todeG, seqG := g.Guest.Tode, g.Guest.Seq
	g.Host = froggerLeer("host")
	g.Guest = froggerLeer("guest")
	g.Host.Tode, g.Guest.Tode = todeH, todeG
	g.Host.Seq, g.Guest.Seq = seqH, seqG
	g.LevelFertigBis = 0
	g.StartAt = jetztMs + froggerVorlaufMs
	g.Rev++
	g.Zuletzt = time.Now()
}

func froggerDu(g *FroggerGame, id string) string {
	if g == nil {
		return ""
	}
	if g.HostID == id {
		return "host"
	}
	if g.GuestID != "" && g.GuestID == id {
		return "guest"
	}
	return ""
}

func froggerHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.Frogger
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Frogger.", http.StatusNotFound)
			return
		}
		jetztMs := time.Now().UnixMilli()
		froggerPruefen(g, jetztMs)
		du := froggerDu(g, id)
		ansicht := froggerAnsicht(g)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input froggerEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, froggerMaxBodyBytes))
	if err := dec.Decode(&input); err != nil && err != io.EOF {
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
	fail := func(text string, status int) {
		mu.Unlock()
		http.Error(w, text, status)
	}
	jetztMs := time.Now().UnixMilli()

	switch action {
	case "create":
		g := room.Frogger
		if g != nil && g.HostID != input.ID {
			fail("Es läuft schon eine Partie Frogger.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == "ergebnis" {
			g = froggerNeu(randomCode(), input.ID, player.Name)
			room.Frogger = g
		}
		g.HostName = player.Name
		g.Rev++
		g.Zuletzt = time.Now()

	case "join":
		g := room.Frogger
		if g == nil {
			fail("Es steht gerade kein Frogger-Tisch offen.", http.StatusConflict)
			return
		}
		if input.ID == g.HostID || (g.GuestID != "" && input.ID == g.GuestID) {
			if input.ID == g.HostID {
				g.HostName = player.Name
			} else {
				g.GuestName = player.Name
			}
			g.Rev++
			g.Zuletzt = time.Now()
			break
		}
		if g.Status != "invited" {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID != "" {
			fail("Der Platz ist schon besetzt.", http.StatusConflict)
			return
		}
		g.GuestID = input.ID
		g.GuestName = player.Name
		g.Guest = froggerLeer("guest")
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.Frogger
		if g == nil {
			fail("Es läuft gerade keine Partie Frogger.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID && input.ID != g.GuestID {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber startet das Spiel.", http.StatusForbidden)
			return
		}
		if g.Status != "invited" && g.Status != "ergebnis" {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		g.Level = 1
		g.Punkte = 0
		g.StartAt = jetztMs + froggerVorlaufMs
		g.LevelFertigBis = 0
		g.Host = froggerLeer("host")
		g.Guest = froggerLeer("guest")
		g.Erfolg = false
		g.Text = ""
		g.Status = "spiel"
		g.Rev++
		g.Zuletzt = time.Now()

	case "sync":
		g := room.Frogger
		if g == nil {
			fail("Es läuft gerade keine Partie Frogger.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != "spiel" {
			fail("Die Partie läuft nicht.", http.StatusConflict)
			return
		}
		s := froggerSitz(g, input.ID)
		if s != nil && input.Level == g.Level {
			veraltet := input.Seq > 0 && s.Seq > 0 && input.Seq < s.Seq
			if !veraltet {
				s.X = froggerKlemme(input.X, 0, froggerFeldW)
				s.Y = froggerKlemme(input.Y, 0, froggerFeldH)
				s.Huepfend = input.Huepfend
				s.Zeit = froggerKlemme(input.Zeit, 0, froggerZeitMax)
				s.Tode = froggerGanz(input.Tode, 0, 9)
				if input.Seq > s.Seq {
					s.Seq = input.Seq
				}
				g.Zuletzt = time.Now()
				if input.ZuHause && !s.ZuHause && input.Bucht >= 0 && input.Bucht < len(froggerBuchtSpalten) && g.GuestID != "" {
					anderer := &g.Guest
					if input.ID == g.GuestID {
						anderer = &g.Host
					}
					frei := !(anderer.ZuHause && anderer.Bucht == input.Bucht)
					if frei {
						s.ZuHause = true
						s.Bucht = input.Bucht
						s.Huepfend = false
						s.X = float64(froggerBuchtSpalten[input.Bucht]*32 + 16)
						s.Y = 16
						punkte := 50 + int(math.Floor(froggerKlemme(s.Zeit, 0, froggerZeitMax)))*2
						g.Punkte = froggerGanz(g.Punkte+punkte, 0, froggerMaxPunkte)
					}
				}
			}
		}
		froggerPruefen(g, jetztMs)

	case "reset":
		g := room.Frogger
		if g == nil {
			fail("Es läuft gerade keine Partie Frogger.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber eröffnet eine neue Partie.", http.StatusForbidden)
			return
		}
		if g.Status != "ergebnis" {
			fail("Die Partie ist noch nicht vorbei.", http.StatusConflict)
			return
		}
		g.Status = "invited"
		g.Level = 1
		g.Punkte = 0
		g.StartAt = 0
		g.LevelFertigBis = 0
		g.Host = froggerLeer("host")
		g.Guest = froggerLeer("guest")
		g.Erfolg = false
		g.Text = ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "leave":
		g := room.Frogger
		if g == nil {
			break
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.Frogger = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.Frogger
	ansicht := froggerAnsicht(g)
	du := ""
	if g != nil {
		du = froggerDu(g, input.ID)
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
}

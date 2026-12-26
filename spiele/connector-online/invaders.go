package main

// Space Invaders im Connector: kooperativer Zweispieler-Modus auf einem Feld.
//
// Beide Geräte steuern ihren eigenen Geschützturm (Host = Spieler 1 links,
// Gast = Spieler 2 rechts). Der Server führt den Tisch, das gemeinsame Level,
// die gemeinsamen Punkte, die gemeinsamen Leben und den zuletzt gemeldeten
// Wellenstand. Die Welle selbst läuft im Spiel des Gastgebers mit beiden
// Türmen; das Gastgerät schickt seine Tasten und bekommt den Stand.
//
//   - Beide Schüsse werden im selben Wellenstand verarbeitet; Schutzbarrieren
//     und Gegnerschüsse gelten für beide Türme.
//   - Sind alle Gegner einer Welle besiegt, schaltet der Server nach kurzer
//     Pause ins nächste Level (Leben und Punkte bleiben). Level 20 gewinnt.
//   - Sind die gemeinsamen Leben aufgebraucht oder kommt die Flotte unten an,
//     gibt es ein Ergebnis; der Gastgeber startet vom Ergebnis aus eine neue
//     Partie.

import (
	"encoding/json"
	"io"
	"math"
	"net/http"
	"strings"
	"time"
)

const (
	invadersLevelAnzahl    = 20
	invadersStartLeben     = 3
	invadersMaxLeben       = 5
	invadersLevelFensterMs = 2400
	invadersVorlaufMs      = 1500
	invadersMaxPunkte      = 10000000
	invadersMaxBodyBytes   = 64 << 10
	invadersMaxStandBytes  = 32 << 10
	invadersFeldW          = 440.0
	invadersFeldH          = 520.0
	invadersStartXHost     = 93.0
	invadersStartXGast     = 313.0
	invadersStartY         = 468.0
)

type InvadersSitzStand struct {
	X        float64 `json:"x"`
	Y        float64 `json:"y"`
	Links    bool    `json:"links"`
	Rechts   bool    `json:"rechts"`
	FeuerSeq int64   `json:"feuerSeq"`
	NovaSeq  int64   `json:"novaSeq"`
	Seq      int64   `json:"seq"`
}

type InvadersGame struct {
	ID             string
	Status         string // invited, spiel, ergebnis
	HostID         string
	HostName       string
	GuestID        string
	GuestName      string
	Level          int
	Punkte         int
	Leben          int
	Rev            int64
	StartAt        int64
	LevelFertigBis int64
	Verlust        string
	Wellenstand    json.RawMessage
	Host           InvadersSitzStand
	Guest          InvadersSitzStand
	Erfolg         bool
	Text           string
	Zuletzt        time.Time
}

type InvadersSitz struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	Rolle    string  `json:"rolle"`
	X        float64 `json:"x"`
	Y        float64 `json:"y"`
	Links    bool    `json:"links"`
	Rechts   bool    `json:"rechts"`
	FeuerSeq int64   `json:"feuerSeq"`
	NovaSeq  int64   `json:"novaSeq"`
	Seq      int64   `json:"seq"`
}

type InvadersAnsicht struct {
	ID             string          `json:"id"`
	Status         string          `json:"status"`
	Level          int             `json:"level"`
	LevelAnzahl    int             `json:"levelAnzahl"`
	Punkte         int             `json:"punkte"`
	Leben          int             `json:"leben"`
	StartAt        int64           `json:"startAt"`
	LevelFertigBis int64           `json:"levelFertigBis"`
	Rev            int64           `json:"rev"`
	HostID         string          `json:"hostId"`
	HostName       string          `json:"hostName"`
	GuestID        string          `json:"guestId,omitempty"`
	GuestName      string          `json:"guestName,omitempty"`
	Spieler        []InvadersSitz  `json:"spieler"`
	Wellenstand    json.RawMessage `json:"wellenstand,omitempty"`
	Erfolg         bool            `json:"erfolg"`
	Text           string          `json:"text"`
}

type invadersEingabe struct {
	ID          string          `json:"id"`
	Level       int             `json:"level"`
	Punkte      *int            `json:"punkte"`
	Leben       *int            `json:"leben"`
	X           float64         `json:"x"`
	GastX       *float64        `json:"gastX"`
	Wellenstand json.RawMessage `json:"wellenstand"`
	WelleFertig bool            `json:"welleFertig"`
	Verlust     string          `json:"verlust"`
	Links       bool            `json:"links"`
	Rechts      bool            `json:"rechts"`
	FeuerSeq    int64           `json:"feuerSeq"`
	NovaSeq     int64           `json:"novaSeq"`
	Seq         int64           `json:"seq"`
}

func invadersLeer(rolle string) InvadersSitzStand {
	x := invadersStartXHost
	if rolle == "guest" {
		x = invadersStartXGast
	}
	return InvadersSitzStand{X: x, Y: invadersStartY}
}

func invadersNeu(id, hostID, hostName string) *InvadersGame {
	return &InvadersGame{
		ID: id, Status: "invited", HostID: hostID, HostName: hostName,
		Level: 1, Leben: invadersStartLeben,
		Host: invadersLeer("host"), Guest: invadersLeer("guest"),
		Rev: 1, Zuletzt: time.Now(),
	}
}

func invadersIDs(g *InvadersGame) []string {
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
func (g *InvadersGame) Spieler() []string {
	return invadersIDs(g)
}

func invadersSitz(g *InvadersGame, id string) *InvadersSitzStand {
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

func invadersRunden(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*10) / 10
}

func invadersKlemme(v, min, max float64) float64 {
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

func invadersGanz(v, min, max int) int {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

func invadersAnsicht(g *InvadersGame) *InvadersAnsicht {
	if g == nil {
		return nil
	}
	a := &InvadersAnsicht{
		ID: g.ID, Status: g.Status, Level: g.Level, LevelAnzahl: invadersLevelAnzahl,
		Punkte: g.Punkte, Leben: invadersGanz(g.Leben, 0, invadersMaxLeben),
		StartAt: g.StartAt, LevelFertigBis: g.LevelFertigBis, Rev: g.Rev,
		HostID: g.HostID, HostName: g.HostName, GuestID: g.GuestID, GuestName: g.GuestName,
		Erfolg: g.Erfolg, Text: g.Text, Spieler: []InvadersSitz{},
	}
	if len(g.Wellenstand) > 0 {
		a.Wellenstand = append(json.RawMessage(nil), g.Wellenstand...)
	}
	a.Spieler = append(a.Spieler, InvadersSitz{
		ID: g.HostID, Name: g.HostName, Rolle: "host",
		X: invadersRunden(g.Host.X), Y: invadersRunden(g.Host.Y),
		Links: g.Host.Links, Rechts: g.Host.Rechts,
		FeuerSeq: g.Host.FeuerSeq, NovaSeq: g.Host.NovaSeq, Seq: g.Host.Seq,
	})
	if g.GuestID != "" {
		a.Spieler = append(a.Spieler, InvadersSitz{
			ID: g.GuestID, Name: g.GuestName, Rolle: "guest",
			X: invadersRunden(g.Guest.X), Y: invadersRunden(g.Guest.Y),
			Links: g.Guest.Links, Rechts: g.Guest.Rechts,
			FeuerSeq: g.Guest.FeuerSeq, NovaSeq: g.Guest.NovaSeq, Seq: g.Guest.Seq,
		})
	}
	return a
}

func invadersSetzeErgebnis(g *InvadersGame, erfolg bool, text string) {
	g.Status = "ergebnis"
	g.Erfolg = erfolg
	g.Text = text
	g.LevelFertigBis = 0
	g.Rev++
	g.Zuletzt = time.Now()
}

func invadersStarten(g *InvadersGame, jetztMs int64) {
	g.Level = 1
	g.Punkte = 0
	g.Leben = invadersStartLeben
	g.StartAt = jetztMs + invadersVorlaufMs
	g.LevelFertigBis = 0
	g.Verlust = ""
	g.Wellenstand = nil
	g.Host = invadersLeer("host")
	g.Guest = invadersLeer("guest")
	g.Erfolg = false
	g.Text = ""
	g.Status = "spiel"
	g.Rev++
	g.Zuletzt = time.Now()
}

// invadersPruefen wertet den gemeinsamen Stand aus: verlorene Partie bei null
// Leben, nächste Welle nach der kurzen Pause, Sieg nach Level 20.
func invadersPruefen(g *InvadersGame, jetztMs int64) {
	if g == nil || g.Status != "spiel" || g.GuestID == "" {
		return
	}
	if g.Leben <= 0 {
		text := strings.TrimSpace(g.Verlust)
		if text == "" {
			text = "Keine Leben mehr – beide Türme sind gefallen."
		}
		invadersSetzeErgebnis(g, false, text)
		return
	}
	if g.LevelFertigBis == 0 || jetztMs < g.LevelFertigBis {
		return
	}
	if g.Level >= invadersLevelAnzahl {
		invadersSetzeErgebnis(g, true, "Alle zwanzig Wellen besiegt – die Galaxie ist gerettet!")
		return
	}
	g.Level++
	g.LevelFertigBis = 0
	g.Verlust = ""
	g.Wellenstand = nil
	g.StartAt = jetztMs + invadersVorlaufMs
	g.Host = invadersLeer("host")
	g.Guest = invadersLeer("guest")
	g.Rev++
	g.Zuletzt = time.Now()
}

func invadersDu(g *InvadersGame, id string) string {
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

func invadersHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.Invaders
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Space Invaders.", http.StatusNotFound)
			return
		}
		jetztMs := time.Now().UnixMilli()
		invadersPruefen(g, jetztMs)
		du := invadersDu(g, id)
		ansicht := invadersAnsicht(g)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input invadersEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, invadersMaxBodyBytes))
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
		g := room.Invaders
		if g != nil && g.HostID != input.ID {
			fail("Es läuft schon eine Partie Space Invaders.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == "ergebnis" {
			g = invadersNeu(randomCode(), input.ID, player.Name)
			room.Invaders = g
		}
		g.HostName = player.Name
		g.Rev++
		g.Zuletzt = time.Now()

	case "join":
		g := room.Invaders
		if g == nil {
			fail("Es steht gerade kein Space-Invaders-Tisch offen.", http.StatusConflict)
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
		g.Guest = invadersLeer("guest")
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.Invaders
		if g == nil {
			fail("Es läuft gerade keine Partie Space Invaders.", http.StatusNotFound)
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
		invadersStarten(g, jetztMs)

	case "sync":
		g := room.Invaders
		if g == nil {
			fail("Es läuft gerade keine Partie Space Invaders.", http.StatusNotFound)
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
		level := input.Level
		if level == 0 {
			level = g.Level
		}
		if level == g.Level {
			if input.ID == g.HostID {
				s := &g.Host
				veraltet := input.Seq > 0 && s.Seq > 0 && input.Seq <= s.Seq
				if !veraltet {
					if input.X != 0 {
						s.X = invadersKlemme(input.X, 0, invadersFeldW)
					}
					s.Y = invadersStartY
					if input.GastX != nil {
						g.Guest.X = invadersKlemme(*input.GastX, 0, invadersFeldW)
						g.Guest.Y = invadersStartY
					}
					if input.Punkte != nil {
						g.Punkte = invadersGanz(*input.Punkte, 0, invadersMaxPunkte)
					}
					if input.Leben != nil {
						g.Leben = invadersGanz(*input.Leben, 0, invadersMaxLeben)
					}
					if len(input.Wellenstand) > 0 && len(input.Wellenstand) <= invadersMaxStandBytes {
						g.Wellenstand = append(json.RawMessage(nil), input.Wellenstand...)
					}
					if input.WelleFertig && g.LevelFertigBis == 0 && g.Leben > 0 {
						g.LevelFertigBis = jetztMs + invadersLevelFensterMs
						g.Rev++
					}
					if t := strings.TrimSpace(input.Verlust); t != "" {
						if len(t) > 160 {
							t = t[:160]
						}
						g.Verlust = t
					}
					if input.Seq > s.Seq {
						s.Seq = input.Seq
					}
					g.Zuletzt = time.Now()
				}
			} else {
				s := &g.Guest
				veraltet := input.Seq > 0 && s.Seq > 0 && input.Seq < s.Seq
				if !veraltet {
					s.Links = input.Links
					s.Rechts = input.Rechts
					if input.FeuerSeq > s.FeuerSeq {
						s.FeuerSeq = input.FeuerSeq
					}
					if input.NovaSeq > s.NovaSeq {
						s.NovaSeq = input.NovaSeq
					}
					if input.Seq > s.Seq {
						s.Seq = input.Seq
					}
					g.Zuletzt = time.Now()
				}
			}
		}
		invadersPruefen(g, jetztMs)

	case "reset":
		g := room.Invaders
		if g == nil {
			fail("Es läuft gerade keine Partie Space Invaders.", http.StatusNotFound)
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
		g.Leben = invadersStartLeben
		g.StartAt = 0
		g.LevelFertigBis = 0
		g.Verlust = ""
		g.Wellenstand = nil
		g.Host = invadersLeer("host")
		g.Guest = invadersLeer("guest")
		g.Erfolg = false
		g.Text = ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "leave":
		g := room.Invaders
		if g == nil {
			break
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.Invaders = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.Invaders
	if g != nil && g.Status == "spiel" {
		invadersPruefen(g, jetztMs)
	}
	ansicht := invadersAnsicht(g)
	du := ""
	if g != nil {
		du = invadersDu(g, input.ID)
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
}

package main

// Gecko Labyrinth im Spielraum: zwei Spieler, dasselbe Labyrinth, wer zuerst
// den Ausgang erreicht, gewinnt.
//
// Beide Geräte erzeugen aus demselben Seed dasselbe Labyrinth (die Spielseite
// rechnet deterministisch). Der Server führt nur den Tisch (Sitze Host/Gast),
// die Stufe, den gemeinsamen Startzeitpunkt, die gemeldeten Fortschritte und
// den ersten Finisher:
//
//   - Start erst, wenn beide Sitze besetzt sind und der Gastgeber startet.
//   - StartAt = jetzt + kleiner Vorlauf, damit beide gleichzeitig loslaufen.
//   - Fortschritt ist monoton (0..99) und ändert nur die Anzeige.
//   - Der erste gültige "fertig"-Ruf beendet die Partie und bestimmt den
//     Sieger; weitere Rufe ändern nichts mehr.
//   - Nach dem Ende können beide eine neue Runde starten ("rematch").
//   - GET liefert jederzeit den vollständigen Stand.

import (
	"crypto/rand"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	geckoLabyrinthVorlaufMs       = 2400
	geckoLabyrinthMaxBodyBytes    = 64 << 10
	geckoLabyrinthStatusInvited   = "invited"
	geckoLabyrinthStatusActive    = "active"
	geckoLabyrinthStatusFinished  = "finished"
	geckoLabyrinthStandardStufe   = "mittel"
	geckoLabyrinthMaxFortschritt  = 99
	geckoLabyrinthFruehToleranzMs = 500
)

var geckoLabyrinthStufen = map[string]bool{"leicht": true, "mittel": true, "schwer": true, "extrem": true}

type GeckoLabyrinthPunkt struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
}

type GeckoLabyrinthSpieler struct {
	ID          string                `json:"id"`
	Name        string                `json:"name"`
	Rolle       string                `json:"rolle"`
	Fortschritt int                   `json:"fortschritt"`
	Fertig      bool                  `json:"fertig"`
	Zeit        int                   `json:"zeit"`
	Spur        []GeckoLabyrinthPunkt `json:"spur,omitempty"`
}

type GeckoLabyrinthGame struct {
	ID         string
	Status     string // invited, active, finished
	HostID     string
	HostName   string
	GuestID    string
	GuestName  string
	Seed       uint32
	Stufe      string
	StartAt    int64 // Unix ms, gemeinsamer Start
	SiegerID   string
	SiegerName string
	SiegerZeit int // ms ab StartAt
	Text       string
	Rev        int64
	Zuletzt    time.Time
	Host       GeckoLabyrinthSpieler
	Guest      GeckoLabyrinthSpieler
}

type GeckoLabyrinthAnsicht struct {
	ID         string                  `json:"id"`
	Status     string                  `json:"status"`
	Seed       uint32                  `json:"seed"`
	Stufe      string                  `json:"stufe"`
	StartAt    int64                   `json:"startAt"`
	Jetzt      int64                   `json:"jetzt"`
	Rev        int64                   `json:"rev"`
	HostID     string                  `json:"hostId"`
	HostName   string                  `json:"hostName"`
	GuestID    string                  `json:"guestId,omitempty"`
	GuestName  string                  `json:"guestName,omitempty"`
	Spieler    []GeckoLabyrinthSpieler `json:"spieler"`
	SiegerID   string                  `json:"siegerId"`
	SiegerName string                  `json:"siegerName"`
	SiegerZeit int                     `json:"siegerZeit"`
	Text       string                  `json:"text"`
}

type geckoLabyrinthEingabe struct {
	ID          string                `json:"id"`
	Token       string                `json:"token"`
	Stufe       string                `json:"stufe"`
	Fortschritt int                   `json:"fortschritt"`
	Zeit        int                   `json:"zeit"`
	Spur        []GeckoLabyrinthPunkt `json:"spur"`
}

func geckoLabyrinthNeuerSeed(alt uint32) uint32 {
	var b [4]byte
	if _, err := rand.Read(b[:]); err == nil {
		s := binary.LittleEndian.Uint32(b[:])
		if s != 0 && s != alt {
			return s
		}
	}
	s := uint32(time.Now().UnixNano())
	if s == 0 {
		s = 1
	}
	if s == alt {
		s++
		if s == 0 {
			s = 1
		}
	}
	return s
}

func geckoLabyrinthLeer(id, name, rolle string) GeckoLabyrinthSpieler {
	return GeckoLabyrinthSpieler{ID: id, Name: name, Rolle: rolle}
}

func geckoLabyrinthSpurSetzen(s *GeckoLabyrinthSpieler, roh []GeckoLabyrinthPunkt) bool {
	if s == nil || roh == nil {
		return false
	}
	// Laufspur fuer die Anzeige beim Mitspieler: hoechstens 1500 Punkte,
	// nur Werte im Labyrinthbereich.
	if len(roh) > 1500 {
		roh = roh[len(roh)-1500:]
	}
	spur := make([]GeckoLabyrinthPunkt, 0, len(roh))
	for _, pt := range roh {
		if pt.X < 0 || pt.X > 100 || pt.Y < 0 || pt.Y > 100 {
			continue
		}
		spur = append(spur, GeckoLabyrinthPunkt{X: pt.X, Y: pt.Y})
	}
	s.Spur = spur
	return true
}

func geckoLabyrinthName(name, ersatz string) string {
	if strings.TrimSpace(name) == "" {
		return ersatz
	}
	return name
}

func geckoLabyrinthStufe(wert, ersatz string) string {
	w := strings.ToLower(strings.TrimSpace(wert))
	if geckoLabyrinthStufen[w] {
		return w
	}
	if geckoLabyrinthStufen[ersatz] {
		return ersatz
	}
	return geckoLabyrinthStandardStufe
}

func geckoLabyrinthNeu(id, hostID, hostName string) *GeckoLabyrinthGame {
	return &GeckoLabyrinthGame{
		ID:       id,
		Status:   geckoLabyrinthStatusInvited,
		HostID:   hostID,
		HostName: hostName,
		Stufe:    geckoLabyrinthStandardStufe,
		Host:     geckoLabyrinthLeer(hostID, hostName, "host"),
		Guest:    GeckoLabyrinthSpieler{Rolle: "guest"},
		Rev:      1,
		Zuletzt:  time.Now(),
	}
}

func geckoLabyrinthSitz(g *GeckoLabyrinthGame, id string) *GeckoLabyrinthSpieler {
	if g == nil || id == "" {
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

func geckoLabyrinthAnsicht(g *GeckoLabyrinthGame, jetztMs int64) *GeckoLabyrinthAnsicht {
	if g == nil {
		return nil
	}
	a := &GeckoLabyrinthAnsicht{
		ID: g.ID, Status: g.Status, Seed: g.Seed, Stufe: geckoLabyrinthStufe(g.Stufe, geckoLabyrinthStandardStufe),
		StartAt: g.StartAt, Jetzt: jetztMs, Rev: g.Rev,
		HostID: g.HostID, HostName: geckoLabyrinthName(g.HostName, "Host"),
		GuestID: g.GuestID, GuestName: geckoLabyrinthName(g.GuestName, "Gast"),
		SiegerID: g.SiegerID, SiegerName: g.SiegerName, SiegerZeit: g.SiegerZeit, Text: g.Text,
		Spieler: []GeckoLabyrinthSpieler{},
	}
	h := g.Host
	h.ID = g.HostID
	h.Name = geckoLabyrinthName(h.Name, "Host")
	h.Rolle = "host"
	a.Spieler = append(a.Spieler, h)
	if g.GuestID != "" {
		ga := g.Guest
		ga.ID = g.GuestID
		ga.Name = geckoLabyrinthName(ga.Name, "Gast")
		ga.Rolle = "guest"
		a.Spieler = append(a.Spieler, ga)
	}
	return a
}

func geckoLabyrinthSekundenText(ms int) string {
	if ms < 0 {
		ms = 0
	}
	return strings.Replace(fmt.Sprintf("%.1f", float64(ms)/1000.0), ".", ",", 1)
}

func geckoLabyrinthStarten(g *GeckoLabyrinthGame, stufe string, jetztMs int64) {
	g.Seed = geckoLabyrinthNeuerSeed(g.Seed)
	if stufe != "" {
		g.Stufe = geckoLabyrinthStufe(stufe, g.Stufe)
	} else {
		g.Stufe = geckoLabyrinthStufe(g.Stufe, geckoLabyrinthStandardStufe)
	}
	g.StartAt = jetztMs + geckoLabyrinthVorlaufMs
	g.Status = geckoLabyrinthStatusActive
	g.Host = geckoLabyrinthLeer(g.HostID, geckoLabyrinthName(g.HostName, "Host"), "host")
	g.Guest = geckoLabyrinthLeer(g.GuestID, geckoLabyrinthName(g.GuestName, "Gast"), "guest")
	g.SiegerID, g.SiegerName, g.SiegerZeit, g.Text = "", "", 0, ""
	g.Rev++
	g.Zuletzt = time.Now()
}

func geckoLabyrinthHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.GeckoLabyrinth
		if g == nil {
			mu.Unlock()
			jsonResponse(w, map[string]any{"game": nil})
			return
		}
		jetztMs := time.Now().UnixMilli()
		du := ""
		if s := geckoLabyrinthSitz(g, id); s != nil {
			du = s.Rolle
		}
		ansicht := geckoLabyrinthAnsicht(g, jetztMs)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input geckoLabyrinthEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, geckoLabyrinthMaxBodyBytes))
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
		g := room.GeckoLabyrinth
		if g != nil && g.Status != geckoLabyrinthStatusFinished && g.HostID != input.ID {
			fail("In diesem Spielraum läuft bereits ein Gecko-Labyrinth-Duell.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == geckoLabyrinthStatusFinished {
			g = geckoLabyrinthNeu(randomCode(), input.ID, player.Name)
			g.Stufe = geckoLabyrinthStufe(input.Stufe, geckoLabyrinthStandardStufe)
			room.GeckoLabyrinth = g
		}
		g.HostID = input.ID
		g.HostName = player.Name
		g.Host.ID = input.ID
		g.Host.Name = player.Name
		g.Rev++
		g.Zuletzt = time.Now()

	case "join":
		g := room.GeckoLabyrinth
		if g == nil {
			fail("Es steht gerade kein Gecko-Labyrinth-Tisch offen.", http.StatusConflict)
			return
		}
		if input.ID == g.HostID {
			g.HostName = player.Name
			g.Host.Name = player.Name
			g.Rev++
			g.Zuletzt = time.Now()
			break
		}
		if g.GuestID == input.ID {
			g.GuestName = player.Name
			g.Guest.Name = player.Name
			g.Rev++
			g.Zuletzt = time.Now()
			break
		}
		if g.Status != geckoLabyrinthStatusInvited {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID != "" {
			fail("Der Platz ist schon besetzt.", http.StatusConflict)
			return
		}
		g.GuestID = input.ID
		g.GuestName = player.Name
		g.Guest = geckoLabyrinthLeer(input.ID, player.Name, "guest")
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.GeckoLabyrinth
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Labyrinth.", http.StatusNotFound)
			return
		}
		if geckoLabyrinthSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status == geckoLabyrinthStatusActive {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber startet das Duell.", http.StatusForbidden)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		geckoLabyrinthStarten(g, strings.ToLower(strings.TrimSpace(input.Stufe)), jetztMs)

	case "rematch":
		g := room.GeckoLabyrinth
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Labyrinth.", http.StatusNotFound)
			return
		}
		if geckoLabyrinthSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != geckoLabyrinthStatusFinished {
			fail("Die Runde ist noch nicht vorbei.", http.StatusConflict)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		geckoLabyrinthStarten(g, "", jetztMs)

	case "fortschritt":
		g := room.GeckoLabyrinth
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Labyrinth.", http.StatusNotFound)
			return
		}
		s := geckoLabyrinthSitz(g, input.ID)
		if s == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status == geckoLabyrinthStatusFinished {
			// Verspäteter Fortschritt nach dem Zielruf: kein Fehler, nur verwerfen.
			break
		}
		if g.Status != geckoLabyrinthStatusActive {
			fail("Die Partie läuft nicht.", http.StatusConflict)
			return
		}
		if s.Fertig {
			break
		}
		f := input.Fortschritt
		if f < 0 {
			f = 0
		}
		if f > geckoLabyrinthMaxFortschritt {
			f = geckoLabyrinthMaxFortschritt
		}
		if geckoLabyrinthSpurSetzen(s, input.Spur) {
			g.Zuletzt = time.Now()
		}
		if f > s.Fortschritt {
			s.Fortschritt = f
			g.Zuletzt = time.Now()
		}

	case "fertig":
		g := room.GeckoLabyrinth
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Labyrinth.", http.StatusNotFound)
			return
		}
		s := geckoLabyrinthSitz(g, input.ID)
		if s == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status == geckoLabyrinthStatusFinished {
			// Zweiter Zielruf (z. B. Wiederholung): der erste Sieger bleibt.
			break
		}
		if g.Status != geckoLabyrinthStatusActive {
			fail("Die Partie läuft nicht.", http.StatusConflict)
			return
		}
		if g.StartAt > 0 && jetztMs < g.StartAt-geckoLabyrinthFruehToleranzMs {
			fail("Die Partie hat noch nicht begonnen.", http.StatusConflict)
			return
		}
		zeit := int(jetztMs - g.StartAt)
		if zeit < 0 {
			zeit = 0
		}
		if geckoLabyrinthSpurSetzen(s, input.Spur) {
			g.Zuletzt = time.Now()
		}
		s.Fertig = true
		s.Fortschritt = 100
		s.Zeit = zeit
		if g.SiegerID == "" {
			name := geckoLabyrinthName(s.Name, "Spieler")
			g.Status = geckoLabyrinthStatusFinished
			g.SiegerID = s.ID
			g.SiegerName = name
			g.SiegerZeit = zeit
			g.Text = fmt.Sprintf("%s erreicht den Ausgang nach %s s.", name, geckoLabyrinthSekundenText(zeit))
			g.Rev++
		}
		g.Zuletzt = time.Now()

	case "reset":
		g := room.GeckoLabyrinth
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Labyrinth.", http.StatusNotFound)
			return
		}
		if geckoLabyrinthSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != geckoLabyrinthStatusFinished {
			fail("Die Runde ist noch nicht vorbei.", http.StatusConflict)
			return
		}
		g.Status = geckoLabyrinthStatusInvited
		g.Seed = 0
		g.StartAt = 0
		g.Host = geckoLabyrinthLeer(g.HostID, geckoLabyrinthName(g.HostName, "Host"), "host")
		g.Guest = geckoLabyrinthLeer(g.GuestID, geckoLabyrinthName(g.GuestName, "Gast"), "guest")
		g.SiegerID, g.SiegerName, g.SiegerZeit, g.Text = "", "", 0, ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "leave":
		g := room.GeckoLabyrinth
		if g == nil {
			break
		}
		if geckoLabyrinthSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.GeckoLabyrinth = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.GeckoLabyrinth
	ansicht := geckoLabyrinthAnsicht(g, jetztMs)
	du := ""
	if g != nil {
		if s := geckoLabyrinthSitz(g, input.ID); s != nil {
			du = s.Rolle
		}
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
}

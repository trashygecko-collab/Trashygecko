package main

// Flappy Bird im Connector: ein Zweispieler-Rennen auf derselben Strecke.
//
// Beide Geräte rechnen ihren Flug lokal (Schnittstelle 2.0, kein /api/ aus dem
// Spiel). Der Server führt nur den Tisch: Sitze Host/Gast, gemeinsamer Seed,
// gemeinsame Startzeit, den zuletzt gemeldeten Flugstand je Spieler und das
// Ergebnis. Die Rohre werden auf beiden Geräten aus demselben Seed erzeugt,
// die Position des Gegners kommt über die Brücke im Spielrahmen (sync).
//
//   - Wer zuerst mit einem Rohr oder dem Boden kollidiert, verliert.
//   - Scheiden beide innerhalb von 450 ms aus, ist es Unentschieden.
//   - Aufgabe beendet das Rennen sofort mit Sieg für den Gegner.
//   - start aus dem Ergebnis startet eine Revanche mit neuem Seed/StartAt.

import (
	"crypto/rand"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"strings"
	"time"
)

const (
	flappyFensterMs    = 450
	flappyKarenzMs     = 850
	flappyVorlaufMs    = 1800
	flappyMaxY         = 600.0
	flappyMaxVy        = 60.0
	flappyMaxDrall     = 3.0
	flappyMaxPunkte    = 100000
	flappyMaxZeit      = 100000.0
	flappyMaxBodyBytes = 64 << 10
)

type FlappyFortschritt struct {
	Y            float64 `json:"y"`
	Vy           float64 `json:"vy"`
	Drall        float64 `json:"drall"`
	Fluegel      float64 `json:"fluegel"`
	Punkte       int     `json:"punkte"`
	Lebt         bool    `json:"lebt"`
	Zeit         float64 `json:"zeit"`
	Stil         string  `json:"stil"`
	Seq          int64   `json:"seq"`
	Aktualisiert int64   `json:"aktualisiert,omitempty"`
	TotAt        int64   `json:"-"` // Serverzeit in ms, ab der ausgeschieden
}

type FlappyBirdGame struct {
	ID         string
	Status     string // invited, spiel, ergebnis
	HostID     string
	HostName   string
	GuestID    string
	GuestName  string
	Seed       uint32
	StartAt    int64 // Unix ms, gemeinsamer Start
	Host       FlappyFortschritt
	Guest      FlappyFortschritt
	SiegerID   string
	SiegerName string
	Grund      string
	Text       string
	Rev        int64
	Zuletzt    time.Time
}

type FlappySitz struct {
	ID           string  `json:"id"`
	Name         string  `json:"name"`
	Rolle        string  `json:"rolle"`
	Y            float64 `json:"y"`
	Vy           float64 `json:"vy"`
	Drall        float64 `json:"drall"`
	Fluegel      float64 `json:"fluegel"`
	Punkte       int     `json:"punkte"`
	Lebt         bool    `json:"lebt"`
	Zeit         float64 `json:"zeit"`
	Stil         string  `json:"stil"`
	Seq          int64   `json:"seq"`
	Aktualisiert int64   `json:"aktualisiert"`
}

type FlappyAnsicht struct {
	ID         string       `json:"id"`
	Status     string       `json:"status"`
	Seed       uint32       `json:"seed"`
	StartAt    int64        `json:"startAt"`
	Rev        int64        `json:"rev"`
	HostID     string       `json:"hostId"`
	HostName   string       `json:"hostName"`
	GuestID    string       `json:"guestId,omitempty"`
	GuestName  string       `json:"guestName,omitempty"`
	Spieler    []FlappySitz `json:"spieler"`
	SiegerID   string       `json:"siegerId"`
	SiegerName string       `json:"siegerName"`
	Grund      string       `json:"grund"`
	Text       string       `json:"text"`
}

type flappyEingabe struct {
	ID      string  `json:"id"`
	Token   string  `json:"token"`
	Seed    uint32  `json:"seed"`
	Y       float64 `json:"y"`
	Vy      float64 `json:"vy"`
	Drall   float64 `json:"drall"`
	Fluegel float64 `json:"fluegel"`
	Punkte  int     `json:"punkte"`
	Lebt    *bool   `json:"lebt"`
	Zeit    float64 `json:"zeit"`
	Stil    string  `json:"stil"`
	Seq     int64   `json:"seq"`
}

func flappyNeuerSeed(alt uint32) uint32 {
	var b [4]byte
	if _, err := rand.Read(b[:]); err == nil {
		s := binary.LittleEndian.Uint32(b[:])
		if s != 0 && s != alt {
			return s
		}
	}
	s := uint32(time.Now().UnixNano())
	if s == 0 || s == alt {
		s = alt + 1
		if s == 0 {
			s = 1
		}
	}
	return s
}

func flappyLeer() FlappyFortschritt {
	return FlappyFortschritt{Lebt: true, Y: 252, Stil: "normal"}
}

func flappyStil(wert string) string {
	switch strings.ToLower(strings.TrimSpace(wert)) {
	case "normal", "maedchen", "buben":
		return strings.ToLower(strings.TrimSpace(wert))
	}
	return ""
}

func flappyStilOderNormal(wert string) string {
	if s := flappyStil(wert); s != "" {
		return s
	}
	return "normal"
}

func flappyNeu(id, hostID, hostName string) *FlappyBirdGame {
	return &FlappyBirdGame{
		ID: id, Status: "invited", HostID: hostID, HostName: hostName,
		Host: flappyLeer(), Guest: flappyLeer(),
		Rev: 1, Zuletzt: time.Now(),
	}
}

func flappyIDs(g *FlappyBirdGame) []string {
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
func (g *FlappyBirdGame) Spieler() []string {
	return flappyIDs(g)
}

func flappySitz(g *FlappyBirdGame, id string) *FlappyFortschritt {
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

func flappyAnsicht(g *FlappyBirdGame, jetztMs int64) *FlappyAnsicht {
	if g == nil {
		return nil
	}
	a := &FlappyAnsicht{
		ID: g.ID, Status: g.Status, Seed: g.Seed, StartAt: g.StartAt, Rev: g.Rev,
		HostID: g.HostID, HostName: g.HostName, GuestID: g.GuestID, GuestName: g.GuestName,
		SiegerID: g.SiegerID, SiegerName: g.SiegerName, Grund: g.Grund, Text: g.Text,
		Spieler: []FlappySitz{},
	}
	a.Spieler = append(a.Spieler, FlappySitz{
		ID: g.HostID, Name: g.HostName, Rolle: "host",
		Y: g.Host.Y, Vy: g.Host.Vy, Drall: g.Host.Drall, Fluegel: g.Host.Fluegel,
		Punkte: g.Host.Punkte, Lebt: g.Host.Lebt, Zeit: g.Host.Zeit,
		Stil: flappyStilOderNormal(g.Host.Stil), Seq: g.Host.Seq, Aktualisiert: g.Host.Aktualisiert,
	})
	if g.GuestID != "" {
		a.Spieler = append(a.Spieler, FlappySitz{
			ID: g.GuestID, Name: g.GuestName, Rolle: "guest",
			Y: g.Guest.Y, Vy: g.Guest.Vy, Drall: g.Guest.Drall, Fluegel: g.Guest.Fluegel,
			Punkte: g.Guest.Punkte, Lebt: g.Guest.Lebt, Zeit: g.Guest.Zeit,
			Stil: flappyStilOderNormal(g.Guest.Stil), Seq: g.Guest.Seq, Aktualisiert: g.Guest.Aktualisiert,
		})
	}
	return a
}

func flappyZahl(v, max float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) || v < 0 {
		return 0
	}
	if v > max {
		return max
	}
	return v
}

func flappyGanz(v, max int) int {
	if v < 0 {
		return 0
	}
	if v > max {
		return max
	}
	return v
}

func flappyVorzeichenZahl(v, max float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	if v > max {
		return max
	}
	if v < -max {
		return -max
	}
	return v
}

func flappySetzeErgebnis(g *FlappyBirdGame, siegerID, siegerName, grund, text string) {
	g.Status = "ergebnis"
	g.SiegerID = siegerID
	g.SiegerName = siegerName
	g.Grund = grund
	g.Text = text
	g.Rev++
	g.Zuletzt = time.Now()
}

// flappyPruefen wertet den Spielstand aus und setzt bei Bedarf das Ergebnis.
// Es gibt true zurück, wenn die Partie jetzt beendet ist.
func flappyPruefen(g *FlappyBirdGame, jetztMs int64) bool {
	if g == nil || g.Status != "spiel" || g.GuestID == "" {
		return false
	}
	hTot := !g.Host.Lebt && g.Host.TotAt > 0
	gTot := !g.Guest.Lebt && g.Guest.TotAt > 0
	if !hTot && !gTot {
		return false
	}
	hName := g.HostName
	if hName == "" {
		hName = "Host"
	}
	gName := g.GuestName
	if gName == "" {
		gName = "Gast"
	}

	if hTot && gTot {
		diff := g.Host.TotAt - g.Guest.TotAt
		if diff < 0 {
			diff = -diff
		}
		if diff <= flappyFensterMs {
			flappySetzeErgebnis(g, "", "", "gleichzeitig",
				fmt.Sprintf("Unentschieden: Beide sind bei %d Lücken ausgeschieden.", g.Host.Punkte))
			return true
		}
		if g.Host.TotAt > g.Guest.TotAt {
			flappySetzeErgebnis(g, g.HostID, hName, "ueberlebt",
				fmt.Sprintf("%s gewinnt – %s ist bei %d Lücken ausgeschieden.", hName, gName, g.Guest.Punkte))
		} else {
			flappySetzeErgebnis(g, g.GuestID, gName, "ueberlebt",
				fmt.Sprintf("%s gewinnt – %s ist bei %d Lücken ausgeschieden.", gName, hName, g.Host.Punkte))
		}
		return true
	}

	if hTot {
		if jetztMs-g.Host.TotAt >= flappyKarenzMs {
			flappySetzeErgebnis(g, g.GuestID, gName, "ueberlebt",
				fmt.Sprintf("%s gewinnt – %s ist bei %d Lücken ausgeschieden.", gName, hName, g.Host.Punkte))
			return true
		}
		return false
	}
	if jetztMs-g.Guest.TotAt >= flappyKarenzMs {
		flappySetzeErgebnis(g, g.HostID, hName, "ueberlebt",
			fmt.Sprintf("%s gewinnt – %s ist bei %d Lücken ausgeschieden.", hName, gName, g.Guest.Punkte))
		return true
	}
	return false
}

func flappyHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.FlappyBird
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Flappy Bird.", http.StatusNotFound)
			return
		}
		jetztMs := time.Now().UnixMilli()
		flappyPruefen(g, jetztMs)
		du := ""
		if id == g.HostID {
			du = "host"
		} else if g.GuestID != "" && id == g.GuestID {
			du = "guest"
		}
		ansicht := flappyAnsicht(g, jetztMs)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input flappyEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, flappyMaxBodyBytes))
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
		g := room.FlappyBird
		if g != nil && g.HostID != input.ID {
			fail("Es läuft schon eine Partie Flappy Bird.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == "ergebnis" {
			g = flappyNeu(randomCode(), input.ID, player.Name)
			room.FlappyBird = g
		}
		g.HostName = player.Name
		g.Rev++
		g.Zuletzt = time.Now()

	case "join":
		g := room.FlappyBird
		if g == nil {
			fail("Es steht gerade kein Flappy-Bird-Tisch offen.", http.StatusConflict)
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
		g.Guest = flappyLeer()
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.FlappyBird
		if g == nil {
			fail("Es läuft gerade keine Partie Flappy Bird.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID && input.ID != g.GuestID {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status == "invited" && input.ID != g.HostID {
			fail("Nur der Gastgeber startet das Rennen.", http.StatusForbidden)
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
		if input.Seed != 0 {
			g.Seed = input.Seed
		} else {
			g.Seed = flappyNeuerSeed(g.Seed)
		}
		g.StartAt = jetztMs + flappyVorlaufMs
		g.Status = "spiel"
		hostStil := flappyStilOderNormal(g.Host.Stil)
		guestStil := flappyStilOderNormal(g.Guest.Stil)
		g.Host = flappyLeer()
		g.Host.Stil = hostStil
		g.Guest = flappyLeer()
		g.Guest.Stil = guestStil
		g.SiegerID, g.SiegerName, g.Grund, g.Text = "", "", "", ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "sync":
		g := room.FlappyBird
		if g == nil {
			fail("Es läuft gerade keine Partie Flappy Bird.", http.StatusNotFound)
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
		s := flappySitz(g, input.ID)
		// Nach dem Ausscheiden bleibt der Todesstand stehen; verspätete
		// Pakete aus derselben Runde dürfen ihn nicht überschreiben. Ein
		// verspätetes Paket mit kleinerer Sequenz darf den Stand nicht
		// zurücksetzen (die Reihenfolge der Antworten kann wechseln).
		veraltet := input.Seq > 0 && s != nil && s.Seq > 0 && input.Seq < s.Seq
		if s != nil && s.Lebt && !veraltet {
			s.Y = flappyZahl(input.Y, flappyMaxY)
			s.Vy = flappyVorzeichenZahl(input.Vy, flappyMaxVy)
			s.Drall = flappyVorzeichenZahl(input.Drall, flappyMaxDrall)
			s.Fluegel = flappyZahl(input.Fluegel, 1)
			s.Punkte = flappyGanz(input.Punkte, flappyMaxPunkte)
			s.Zeit = flappyZahl(input.Zeit, flappyMaxZeit)
			if st := flappyStil(input.Stil); st != "" {
				s.Stil = st
			}
			if input.Seq > s.Seq {
				s.Seq = input.Seq
			}
			s.Aktualisiert = jetztMs
			if input.Lebt != nil && !*input.Lebt {
				s.Lebt = false
				s.TotAt = jetztMs
			}
			g.Zuletzt = time.Now()
		}
		flappyPruefen(g, jetztMs)

	case "stil":
		g := room.FlappyBird
		if g == nil {
			fail("Es läuft gerade keine Partie Flappy Bird.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		stil := flappyStil(input.Stil)
		if stil == "" {
			fail("Unbekannter Stil.", http.StatusBadRequest)
			return
		}
		s := flappySitz(g, input.ID)
		if s != nil {
			s.Stil = stil
		}
		g.Rev++
		g.Zuletzt = time.Now()

	case "aufgeben":
		g := room.FlappyBird
		if g == nil {
			fail("Es läuft gerade keine Partie Flappy Bird.", http.StatusNotFound)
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
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		s := flappySitz(g, input.ID)
		if s != nil && s.Lebt {
			s.Lebt = false
			s.TotAt = jetztMs
		}
		var siegerID, siegerName, giverName string
		if input.ID == g.HostID {
			siegerID, siegerName = g.GuestID, g.GuestName
			giverName = g.HostName
		} else {
			siegerID, siegerName = g.HostID, g.HostName
			giverName = g.GuestName
		}
		if siegerID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		if siegerName == "" {
			siegerName = "Gegner"
		}
		if giverName == "" {
			giverName = "Spieler"
		}
		flappySetzeErgebnis(g, siegerID, siegerName, "aufgabe", giverName+" hat aufgegeben – "+siegerName+" gewinnt.")

	case "reset":
		g := room.FlappyBird
		if g == nil {
			fail("Es läuft gerade keine Partie Flappy Bird.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber eröffnet eine neue Runde.", http.StatusForbidden)
			return
		}
		if g.Status != "ergebnis" {
			fail("Die Runde ist noch nicht vorbei.", http.StatusConflict)
			return
		}
		g.Status = "invited"
		g.Seed = 0
		g.StartAt = 0
		hostStil := flappyStilOderNormal(g.Host.Stil)
		guestStil := flappyStilOderNormal(g.Guest.Stil)
		g.Host = flappyLeer()
		g.Host.Stil = hostStil
		g.Guest = flappyLeer()
		g.Guest.Stil = guestStil
		g.SiegerID, g.SiegerName, g.Grund, g.Text = "", "", "", ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "leave":
		g := room.FlappyBird
		if g == nil {
			break
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.FlappyBird = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.FlappyBird
	ansicht := flappyAnsicht(g, jetztMs)
	du := ""
	if g != nil {
		if input.ID == g.HostID {
			du = "host"
		} else if g.GuestID != "" && input.ID == g.GuestID {
			du = "guest"
		}
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
}

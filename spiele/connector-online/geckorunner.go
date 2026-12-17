package main

// Gecko Runner im Connector: ein Zweispieler-Rennen auf derselben Strecke.
//
// Beide Geräte rechnen ihren Lauf lokal (Schnittstelle 2.0, kein /api/ aus dem
// Spiel). Der Server führt nur den Tisch: Sitze Host/Gast, gemeinsamer Seed,
// gemeinsame Startzeit, den zuletzt gemeldeten Fortschritt je Spieler und das
// Ergebnis. Der Fortschritt kommt über die Brücke im Spielrahmen (sync), das
// Ergebnis wird hier aus Todeszeitpunkt, Distanz und Münzen bestimmt:
//
//   - Wer zuerst ausscheidet, verliert – nach einer kurzen Karenz, damit ein
//     gleichzeitiger Tod noch ankommen kann.
//   - Scheiden beide innerhalb von 450 ms aus, entscheidet die Distanz,
//     bei gleicher Distanz die Münzen, sonst Gleichstand.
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
	geckoRunnerFensterMs    = 450
	geckoRunnerKarenzMs     = 850
	geckoRunnerVorlaufMs    = 1800
	geckoRunnerMaxDistanz   = 400000.0
	geckoRunnerMaxMuenzen   = 1000000
	geckoRunnerMaxPunkte    = 50000000
	geckoRunnerMaxZeit      = 100000.0
	geckoRunnerMaxHoehe     = 400.0
	geckoRunnerMaxVy        = 2000.0
	geckoRunnerMaxBodyBytes = 64 << 10
)

type GeckoRunnerFortschritt struct {
	Distanz      float64 `json:"distanz"`
	Muenzen      int     `json:"muenzen"`
	Punkte       int     `json:"punkte"`
	Lebt         bool    `json:"lebt"`
	Fertig       bool    `json:"fertig"`
	Zeit         float64 `json:"zeit"`
	Hoehe        float64 `json:"hoehe"`
	Vy           float64 `json:"vy"`
	Ducken       bool    `json:"ducken"`
	Stil         string  `json:"stil"`
	TodesArt     string  `json:"todesArt,omitempty"`
	Seq          int64   `json:"seq"`
	Aktualisiert int64   `json:"aktualisiert,omitempty"`
	TotAt        int64   `json:"-"` // Serverzeit in ms, ab der ausgeschieden
}

type GeckoRunnerGame struct {
	ID         string
	Status     string // invited, spiel, ergebnis
	HostID     string
	HostName   string
	GuestID    string
	GuestName  string
	Seed       uint32
	StartAt    int64 // Unix ms, gemeinsamer Start
	Host       GeckoRunnerFortschritt
	Guest      GeckoRunnerFortschritt
	SiegerID   string
	SiegerName string
	Grund      string
	Text       string
	Rev        int64
	Zuletzt    time.Time
}

type GeckoRunnerSitz struct {
	ID           string  `json:"id"`
	Name         string  `json:"name"`
	Rolle        string  `json:"rolle"`
	Distanz      float64 `json:"distanz"`
	Muenzen      int     `json:"muenzen"`
	Punkte       int     `json:"punkte"`
	Lebt         bool    `json:"lebt"`
	Fertig       bool    `json:"fertig"`
	Zeit         float64 `json:"zeit"`
	Hoehe        float64 `json:"hoehe"`
	Vy           float64 `json:"vy"`
	Ducken       bool    `json:"ducken"`
	Stil         string  `json:"stil"`
	TodesArt     string  `json:"todesArt,omitempty"`
	Seq          int64   `json:"seq"`
	Aktualisiert int64   `json:"aktualisiert"`
}

type GeckoRunnerAnsicht struct {
	ID         string            `json:"id"`
	Status     string            `json:"status"`
	Seed       uint32            `json:"seed"`
	StartAt    int64             `json:"startAt"`
	Rev        int64             `json:"rev"`
	HostID     string            `json:"hostId"`
	HostName   string            `json:"hostName"`
	GuestID    string            `json:"guestId,omitempty"`
	GuestName  string            `json:"guestName,omitempty"`
	Spieler    []GeckoRunnerSitz `json:"spieler"`
	SiegerID   string            `json:"siegerId"`
	SiegerName string            `json:"siegerName"`
	Grund      string            `json:"grund"`
	Text       string            `json:"text"`
}

type geckoRunnerEingabe struct {
	ID       string  `json:"id"`
	Token    string  `json:"token"`
	Seed     uint32  `json:"seed"`
	Distanz  float64 `json:"distanz"`
	Muenzen  int     `json:"muenzen"`
	Punkte   int     `json:"punkte"`
	Lebt     *bool   `json:"lebt"`
	Fertig   bool    `json:"fertig"`
	Zeit     float64 `json:"zeit"`
	Hoehe    float64 `json:"hoehe"`
	Vy       float64 `json:"vy"`
	Ducken   bool    `json:"ducken"`
	Stil     string  `json:"stil"`
	TodesArt string  `json:"todesArt"`
	Seq      int64   `json:"seq"`
}

func geckoRunnerNeuerSeed(alt uint32) uint32 {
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

func geckoRunnerLeer() GeckoRunnerFortschritt {
	return GeckoRunnerFortschritt{Lebt: true, Stil: "normal"}
}

func geckoRunnerStil(wert string) string {
	switch strings.ToLower(strings.TrimSpace(wert)) {
	case "normal", "maedchen", "buben":
		return strings.ToLower(strings.TrimSpace(wert))
	}
	return ""
}

func geckoRunnerStilOderNormal(wert string) string {
	if s := geckoRunnerStil(wert); s != "" {
		return s
	}
	return "normal"
}

func geckoRunnerNeu(id, hostID, hostName string) *GeckoRunnerGame {
	return &GeckoRunnerGame{
		ID: id, Status: "invited", HostID: hostID, HostName: hostName,
		Host: geckoRunnerLeer(), Guest: geckoRunnerLeer(),
		Rev: 1, Zuletzt: time.Now(),
	}
}

func geckoRunnerIDs(g *GeckoRunnerGame) []string {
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
func (g *GeckoRunnerGame) Spieler() []string {
	return geckoRunnerIDs(g)
}

func geckoRunnerSitz(g *GeckoRunnerGame, id string) *GeckoRunnerFortschritt {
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

func geckoRunnerAnsicht(g *GeckoRunnerGame, jetztMs int64) *GeckoRunnerAnsicht {
	if g == nil {
		return nil
	}
	a := &GeckoRunnerAnsicht{
		ID: g.ID, Status: g.Status, Seed: g.Seed, StartAt: g.StartAt, Rev: g.Rev,
		HostID: g.HostID, HostName: g.HostName, GuestID: g.GuestID, GuestName: g.GuestName,
		SiegerID: g.SiegerID, SiegerName: g.SiegerName, Grund: g.Grund, Text: g.Text,
		Spieler: []GeckoRunnerSitz{},
	}
	a.Spieler = append(a.Spieler, GeckoRunnerSitz{
		ID: g.HostID, Name: g.HostName, Rolle: "host",
		Distanz: g.Host.Distanz, Muenzen: g.Host.Muenzen, Punkte: g.Host.Punkte,
		Lebt: g.Host.Lebt, Fertig: g.Host.Fertig, Zeit: g.Host.Zeit, Hoehe: g.Host.Hoehe, Vy: g.Host.Vy, Ducken: g.Host.Ducken,
		Stil: geckoRunnerStilOderNormal(g.Host.Stil), TodesArt: g.Host.TodesArt, Seq: g.Host.Seq, Aktualisiert: g.Host.Aktualisiert,
	})
	if g.GuestID != "" {
		a.Spieler = append(a.Spieler, GeckoRunnerSitz{
			ID: g.GuestID, Name: g.GuestName, Rolle: "guest",
			Distanz: g.Guest.Distanz, Muenzen: g.Guest.Muenzen, Punkte: g.Guest.Punkte,
			Lebt: g.Guest.Lebt, Fertig: g.Guest.Fertig, Zeit: g.Guest.Zeit, Hoehe: g.Guest.Hoehe, Vy: g.Guest.Vy, Ducken: g.Guest.Ducken,
			Stil: geckoRunnerStilOderNormal(g.Guest.Stil), TodesArt: g.Guest.TodesArt, Seq: g.Guest.Seq, Aktualisiert: g.Guest.Aktualisiert,
		})
	}
	return a
}

func geckoRunnerZahl(v, max float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) || v < 0 {
		return 0
	}
	if v > max {
		return max
	}
	return v
}

func geckoRunnerGanz(v, max int) int {
	if v < 0 {
		return 0
	}
	if v > max {
		return max
	}
	return v
}

func geckoRunnerVorzeichenZahl(v, max float64) float64 {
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

func geckoRunnerTodesArt(wert string) string {
	s := strings.ToLower(strings.TrimSpace(wert))
	switch s {
	case "stein", "stamm", "niedrig", "grube", "duck", "walze", "pendel":
		return s
	}
	return ""
}

func geckoRunnerSetzeErgebnis(g *GeckoRunnerGame, siegerID, siegerName, grund, text string, jetztMs int64) {
	g.Status = "ergebnis"
	g.SiegerID = siegerID
	g.SiegerName = siegerName
	g.Grund = grund
	g.Text = text
	g.Rev++
	g.Zuletzt = time.Now()
}

func geckoRunnerMeter(v float64) int {
	return int(math.Floor(v + 0.0001))
}

// geckoRunnerPruefen wertet den Spielstand aus und setzt bei Bedarf das
// Ergebnis. Es gibt true zurück, wenn die Partie jetzt beendet ist.
func geckoRunnerPruefen(g *GeckoRunnerGame, jetztMs int64) bool {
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
		if diff <= geckoRunnerFensterMs {
			// Fast gleichzeitig ausgeschieden: Distanz, dann Münzen.
			if g.Host.Distanz > g.Guest.Distanz+0.049 {
				geckoRunnerSetzeErgebnis(g, g.HostID, hName, "distanz",
					fmt.Sprintf("%s gewinnt nach Distanz: %d m zu %d m.", hName, geckoRunnerMeter(g.Host.Distanz), geckoRunnerMeter(g.Guest.Distanz)), jetztMs)
				return true
			}
			if g.Guest.Distanz > g.Host.Distanz+0.049 {
				geckoRunnerSetzeErgebnis(g, g.GuestID, gName, "distanz",
					fmt.Sprintf("%s gewinnt nach Distanz: %d m zu %d m.", gName, geckoRunnerMeter(g.Guest.Distanz), geckoRunnerMeter(g.Host.Distanz)), jetztMs)
				return true
			}
			if g.Host.Muenzen != g.Guest.Muenzen {
				if g.Host.Muenzen > g.Guest.Muenzen {
					geckoRunnerSetzeErgebnis(g, g.HostID, hName, "muenzen",
						fmt.Sprintf("%s gewinnt nach Münzen: %d zu %d (beide %d m).", hName, g.Host.Muenzen, g.Guest.Muenzen, geckoRunnerMeter(g.Host.Distanz)), jetztMs)
				} else {
					geckoRunnerSetzeErgebnis(g, g.GuestID, gName, "muenzen",
						fmt.Sprintf("%s gewinnt nach Münzen: %d zu %d (beide %d m).", gName, g.Guest.Muenzen, g.Host.Muenzen, geckoRunnerMeter(g.Guest.Distanz)), jetztMs)
				}
				return true
			}
			geckoRunnerSetzeErgebnis(g, "", "", "gleichstand",
				fmt.Sprintf("Gleichstand: beide %d m und %d Münzen.", geckoRunnerMeter(g.Host.Distanz), g.Host.Muenzen), jetztMs)
			return true
		}
		// Deutlich nacheinander ausgeschieden: wer länger lebte, gewinnt.
		if g.Host.TotAt > g.Guest.TotAt {
			geckoRunnerSetzeErgebnis(g, g.HostID, hName, "ueberlebt",
				fmt.Sprintf("%s hat länger durchgehalten (%d m) – %s ist bei %d m ausgeschieden.", hName, geckoRunnerMeter(g.Host.Distanz), gName, geckoRunnerMeter(g.Guest.Distanz)), jetztMs)
		} else {
			geckoRunnerSetzeErgebnis(g, g.GuestID, gName, "ueberlebt",
				fmt.Sprintf("%s hat länger durchgehalten (%d m) – %s ist bei %d m ausgeschieden.", gName, geckoRunnerMeter(g.Guest.Distanz), hName, geckoRunnerMeter(g.Host.Distanz)), jetztMs)
		}
		return true
	}

	if hTot {
		if jetztMs-g.Host.TotAt >= geckoRunnerKarenzMs {
			geckoRunnerSetzeErgebnis(g, g.GuestID, gName, "ueberlebt",
				fmt.Sprintf("%s gewinnt – %s ist bei %d m ausgeschieden.", gName, hName, geckoRunnerMeter(g.Host.Distanz)), jetztMs)
			return true
		}
		return false
	}
	if jetztMs-g.Guest.TotAt >= geckoRunnerKarenzMs {
		geckoRunnerSetzeErgebnis(g, g.HostID, hName, "ueberlebt",
			fmt.Sprintf("%s gewinnt – %s ist bei %d m ausgeschieden.", hName, gName, geckoRunnerMeter(g.Guest.Distanz)), jetztMs)
		return true
	}
	return false
}

func geckoRunnerHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.GeckoRunner
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Runner.", http.StatusNotFound)
			return
		}
		jetztMs := time.Now().UnixMilli()
		geckoRunnerPruefen(g, jetztMs)
		du := ""
		if id == g.HostID {
			du = "host"
		} else if g.GuestID != "" && id == g.GuestID {
			du = "guest"
		}
		ansicht := geckoRunnerAnsicht(g, jetztMs)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input geckoRunnerEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, geckoRunnerMaxBodyBytes))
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
		g := room.GeckoRunner
		if g != nil && g.HostID != input.ID {
			fail("Es läuft schon eine Partie Gecko Runner.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == "ergebnis" {
			g = geckoRunnerNeu(randomCode(), input.ID, player.Name)
			room.GeckoRunner = g
		}
		g.HostName = player.Name
		g.Rev++
		g.Zuletzt = time.Now()

	case "join":
		g := room.GeckoRunner
		if g == nil {
			fail("Es steht gerade kein Gecko-Runner-Tisch offen.", http.StatusConflict)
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
		g.Guest = geckoRunnerLeer()
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.GeckoRunner
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Runner.", http.StatusNotFound)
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
			g.Seed = geckoRunnerNeuerSeed(g.Seed)
		}
		g.StartAt = jetztMs + geckoRunnerVorlaufMs
		g.Status = "spiel"
		hostStil := geckoRunnerStilOderNormal(g.Host.Stil)
		guestStil := geckoRunnerStilOderNormal(g.Guest.Stil)
		g.Host = geckoRunnerLeer()
		g.Host.Stil = hostStil
		g.Guest = geckoRunnerLeer()
		g.Guest.Stil = guestStil
		g.SiegerID, g.SiegerName, g.Grund, g.Text = "", "", "", ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "sync":
		g := room.GeckoRunner
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Runner.", http.StatusNotFound)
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
		s := geckoRunnerSitz(g, input.ID)
		// Nach dem Ausscheiden bleibt der Todesstand stehen; verspätete
		// Pakete aus derselben Runde dürfen ihn nicht überschreiben. Ein
		// verspätetes Paket mit kleinerer Sequenz darf den Stand nicht
		// zurücksetzen (die Reihenfolge der Antworten kann wechseln).
		veraltet := input.Seq > 0 && s != nil && s.Seq > 0 && input.Seq < s.Seq
		if s != nil && s.Lebt && !veraltet {
			s.Distanz = geckoRunnerZahl(input.Distanz, geckoRunnerMaxDistanz)
			s.Muenzen = geckoRunnerGanz(input.Muenzen, geckoRunnerMaxMuenzen)
			s.Punkte = geckoRunnerGanz(input.Punkte, geckoRunnerMaxPunkte)
			s.Zeit = geckoRunnerZahl(input.Zeit, geckoRunnerMaxZeit)
			s.Hoehe = geckoRunnerZahl(input.Hoehe, geckoRunnerMaxHoehe)
			s.Vy = geckoRunnerVorzeichenZahl(input.Vy, geckoRunnerMaxVy)
			s.Ducken = input.Ducken
			if st := geckoRunnerStil(input.Stil); st != "" {
				s.Stil = st
			}
			if art := geckoRunnerTodesArt(input.TodesArt); art != "" {
				s.TodesArt = art
			}
			if input.Seq > s.Seq {
				s.Seq = input.Seq
			}
			s.Aktualisiert = jetztMs
			tot := input.Fertig || (input.Lebt != nil && !*input.Lebt)
			if tot {
				s.Lebt = false
				s.Fertig = true
				s.TotAt = jetztMs
			}
			g.Zuletzt = time.Now()
		}
		geckoRunnerPruefen(g, jetztMs)

	case "stil":
		g := room.GeckoRunner
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Runner.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		stil := geckoRunnerStil(input.Stil)
		if stil == "" {
			fail("Unbekannter Stil.", http.StatusBadRequest)
			return
		}
		s := geckoRunnerSitz(g, input.ID)
		if s != nil {
			s.Stil = stil
		}
		g.Rev++
		g.Zuletzt = time.Now()

	case "aufgeben":
		g := room.GeckoRunner
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Runner.", http.StatusNotFound)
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
		s := geckoRunnerSitz(g, input.ID)
		if s != nil && s.Lebt {
			s.Lebt = false
			s.Fertig = true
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
		geckoRunnerSetzeErgebnis(g, siegerID, siegerName, "aufgabe", giverName+" hat aufgegeben – "+siegerName+" gewinnt.", jetztMs)

	case "reset":
		g := room.GeckoRunner
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Runner.", http.StatusNotFound)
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
		hostStil := geckoRunnerStilOderNormal(g.Host.Stil)
		guestStil := geckoRunnerStilOderNormal(g.Guest.Stil)
		g.Host = geckoRunnerLeer()
		g.Host.Stil = hostStil
		g.Guest = geckoRunnerLeer()
		g.Guest.Stil = guestStil
		g.SiegerID, g.SiegerName, g.Grund, g.Text = "", "", "", ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "leave":
		g := room.GeckoRunner
		if g == nil {
			break
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.GeckoRunner = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.GeckoRunner
	ansicht := geckoRunnerAnsicht(g, jetztMs)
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

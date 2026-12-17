package main

// Bejeweled im Spielraum: ein Punkteduell über 60 Sekunden.
//
// Beide Spieler bekommen dasselbe Startbrett. Der Server legt den Seed beim
// Start fest; aus ihm erzeugt die Spielseite auf beiden Geräten dieselbe
// Ausgangsanordnung (und denselben Nachschub-Zufall). Danach spielt jeder auf
// seinem eigenen Feld weiter – die Felder entwickeln sich unabhängig.
//
// Der Server führt den Tisch (Sitze Host/Gast), den gemeinsamen Start- und
// Endzeitpunkt, die zuletzt gemeldeten Punkte sowie das Ergebnis:
//
//   - Start erst, wenn beide Sitze besetzt sind und der Gastgeber startet.
//   - StartAt = jetzt + kleiner Vorlauf; EndeAt = StartAt + 60 s (+ kurze
//     Gnade, damit ein letztes Punktepaket trotz Netzverzögerung ankommt).
//   - Punkte sind kumulativ und monoton. Jedes Paket trägt eine Sequenznummer;
//     wiederholte oder verspätete Pakete ändern nichts (keine doppelten
//     Punkte). Die Obergrenze wächst großzügig mit der Spielzeit.
//   - Nach Ablauf der Zeit gewinnt der höhere Punktestand, bei Gleichstand
//     unentschieden.
//   - GET liefert jederzeit den vollständigen Stand – nach einem Neuladen
//     oder Verbindungsabbruch geht es mit denselben Punkten und derselben
//     Restzeit weiter.

import (
	"crypto/rand"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"
)

const (
	bejeweledDauerMs        = 60000
	bejeweledVorlaufMs      = 1500
	bejeweledGnadeMs        = 1500
	bejeweledMaxPunkte      = 50000000
	bejeweledStartPuffer    = 20000
	bejeweledPunkteProSek   = 25000
	bejeweledMaxBodyBytes   = 16 << 10
	bejeweledMaxKombos      = 100000
	bejeweledMaxSpezial     = 100000
	bejeweledStatusInvited  = "invited"
	bejeweledStatusActive   = "active"
	bejeweledStatusFinished = "finished"
)

type BejeweledSpieler struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Rolle        string `json:"rolle"`
	Punkte       int    `json:"punkte"`
	Seq          int64  `json:"seq"`
	Kombos       int    `json:"kombos"`
	Spezial      int    `json:"spezial"`
	Aktualisiert int64  `json:"aktualisiert,omitempty"`
}

type BejeweledGame struct {
	ID         string
	Status     string // invited, active, finished
	HostID     string
	HostName   string
	GuestID    string
	GuestName  string
	Seed       uint32
	DauerMs    int
	StartAt    int64 // Unix ms, gemeinsamer Start
	EndeAt     int64 // Unix ms, Ende der Spielzeit (ohne Gnade)
	Host       BejeweledSpieler
	Guest      BejeweledSpieler
	SiegerID   string
	SiegerName string
	Grund      string
	Text       string
	Rev        int64
	Zuletzt    time.Time
}

type BejeweledAnsicht struct {
	ID         string             `json:"id"`
	Status     string             `json:"status"`
	Seed       uint32             `json:"seed"`
	DauerMs    int                `json:"dauerMs"`
	StartAt    int64              `json:"startAt"`
	EndeAt     int64              `json:"endeAt"`
	Jetzt      int64              `json:"jetzt"`
	Rev        int64              `json:"rev"`
	HostID     string             `json:"hostId"`
	HostName   string             `json:"hostName"`
	GuestID    string             `json:"guestId,omitempty"`
	GuestName  string             `json:"guestName,omitempty"`
	Spieler    []BejeweledSpieler `json:"spieler"`
	SiegerID   string             `json:"siegerId"`
	SiegerName string             `json:"siegerName"`
	Grund      string             `json:"grund"`
	Text       string             `json:"text"`
}

type bejeweledEingabe struct {
	ID      string `json:"id"`
	Token   string `json:"token"`
	Punkte  int    `json:"punkte"`
	Seq     int64  `json:"seq"`
	Kombos  int    `json:"kombos"`
	Spezial int    `json:"spezial"`
}

func bejeweledNeuerSeed(alt uint32) uint32 {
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

func bejeweledLeer(id, name, rolle string) BejeweledSpieler {
	return BejeweledSpieler{ID: id, Name: name, Rolle: rolle}
}

func bejeweledNeu(id, hostID, hostName string) *BejeweledGame {
	return &BejeweledGame{
		ID:       id,
		Status:   bejeweledStatusInvited,
		HostID:   hostID,
		HostName: hostName,
		DauerMs:  bejeweledDauerMs,
		Host:     bejeweledLeer(hostID, hostName, "host"),
		Guest:    BejeweledSpieler{Rolle: "guest"},
		Rev:      1,
		Zuletzt:  time.Now(),
	}
}

func bejeweledIDs(g *BejeweledGame) []string {
	if g == nil {
		return nil
	}
	ids := []string{g.HostID}
	if g.GuestID != "" {
		ids = append(ids, g.GuestID)
	}
	return ids
}

func bejeweledSitz(g *BejeweledGame, id string) *BejeweledSpieler {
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

func bejeweledName(name, ersatz string) string {
	if strings.TrimSpace(name) == "" {
		return ersatz
	}
	return name
}

// bejeweledAnsicht baut die Sicht für einen Spieler. Jetzt ist die Serverzeit
// in ms – damit gleichen die Geräte ihre Uhren ab und sehen dieselbe Restzeit.
func bejeweledAnsicht(g *BejeweledGame, ich string, jetztMs int64) *BejeweledAnsicht {
	if g == nil {
		return nil
	}
	a := &BejeweledAnsicht{
		ID: g.ID, Status: g.Status, Seed: g.Seed, DauerMs: g.DauerMs,
		StartAt: g.StartAt, EndeAt: g.EndeAt, Jetzt: jetztMs, Rev: g.Rev,
		HostID: g.HostID, HostName: bejeweledName(g.HostName, "Host"),
		GuestID: g.GuestID, GuestName: bejeweledName(g.GuestName, "Gast"),
		SiegerID: g.SiegerID, SiegerName: g.SiegerName, Grund: g.Grund, Text: g.Text,
		Spieler: []BejeweledSpieler{},
	}
	h := g.Host
	h.Name = bejeweledName(h.Name, "Host")
	h.Rolle = "host"
	a.Spieler = append(a.Spieler, h)
	if g.GuestID != "" {
		ga := g.Guest
		ga.Name = bejeweledName(ga.Name, "Gast")
		ga.ID = g.GuestID
		ga.Rolle = "guest"
		a.Spieler = append(a.Spieler, ga)
	}
	return a
}

func bejeweledGrenze(g *BejeweledGame, jetztMs int64) int {
	if g == nil {
		return bejeweledStartPuffer
	}
	verstrichen := jetztMs - g.StartAt
	if verstrichen < 0 {
		verstrichen = 0
	}
	max := int64(g.DauerMs) + bejeweledGnadeMs
	if verstrichen > max {
		verstrichen = max
	}
	grenze := int64(bejeweledStartPuffer) + verstrichen*bejeweledPunkteProSek/1000
	if grenze > bejeweledMaxPunkte {
		grenze = bejeweledMaxPunkte
	}
	return int(grenze)
}

func bejeweledSetzeErgebnis(g *BejeweledGame, siegerID, siegerName, grund, text string) {
	g.Status = bejeweledStatusFinished
	g.SiegerID = siegerID
	g.SiegerName = siegerName
	g.Grund = grund
	g.Text = text
	g.Rev++
	g.Zuletzt = time.Now()
}

// bejeweledPruefen beendet die Partie, sobald die Spielzeit samt Gnade vorbei
// ist, und bestimmt Sieger oder Gleichstand. Es gibt true zurück, wenn die
// Partie jetzt beendet ist.
func bejeweledPruefen(g *BejeweledGame, jetztMs int64) bool {
	if g == nil || g.Status != bejeweledStatusActive {
		return false
	}
	if g.EndeAt <= 0 {
		g.EndeAt = g.StartAt + int64(g.DauerMs)
	}
	if jetztMs < g.EndeAt+bejeweledGnadeMs {
		return false
	}
	hName := bejeweledName(g.HostName, "Host")
	gName := bejeweledName(g.GuestName, "Gast")
	switch {
	case g.Host.Punkte > g.Guest.Punkte:
		bejeweledSetzeErgebnis(g, g.HostID, hName, "punkte",
			fmt.Sprintf("%s gewinnt mit %s zu %s Punkten.", hName, bejeweledZahl(g.Host.Punkte), bejeweledZahl(g.Guest.Punkte)))
	case g.Guest.Punkte > g.Host.Punkte:
		bejeweledSetzeErgebnis(g, g.GuestID, gName, "punkte",
			fmt.Sprintf("%s gewinnt mit %s zu %s Punkten.", gName, bejeweledZahl(g.Guest.Punkte), bejeweledZahl(g.Host.Punkte)))
	default:
		bejeweledSetzeErgebnis(g, "", "", "gleichstand",
			fmt.Sprintf("Unentschieden – beide %s Punkte.", bejeweledZahl(g.Host.Punkte)))
	}
	return true
}

// bejeweledZahl schreibt eine Punktzahl mit schmalen Leerzeichen als
// Tausendertrennung, damit Text und Anzeige gleich aussehen.
func bejeweledZahl(n int) string {
	s := strconv.Itoa(n)
	if len(s) <= 3 {
		return s
	}
	var b strings.Builder
	vorsprung := len(s) % 3
	if vorsprung > 0 {
		b.WriteString(s[:vorsprung])
		if len(s) > vorsprung {
			b.WriteString("\u202f")
		}
	}
	for i := vorsprung; i < len(s); i += 3 {
		b.WriteString(s[i : i+3])
		if i+3 < len(s) {
			b.WriteString("\u202f")
		}
	}
	return b.String()
}

func bejeweledHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.Bejeweled
		if g == nil {
			mu.Unlock()
			jsonResponse(w, map[string]any{"game": nil})
			return
		}
		jetztMs := time.Now().UnixMilli()
		bejeweledPruefen(g, jetztMs)
		du := ""
		if s := bejeweledSitz(g, id); s != nil {
			du = s.Rolle
		}
		ansicht := bejeweledAnsicht(g, id, jetztMs)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input bejeweledEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, bejeweledMaxBodyBytes))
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
		g := room.Bejeweled
		if g != nil && g.Status != bejeweledStatusFinished && g.HostID != input.ID {
			fail("In diesem Spielraum läuft bereits ein Bejeweled-Duell.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == bejeweledStatusFinished {
			g = bejeweledNeu(randomCode(), input.ID, player.Name)
			room.Bejeweled = g
		}
		g.HostID = input.ID
		g.HostName = player.Name
		g.Host.ID = input.ID
		g.Host.Name = player.Name
		g.Rev++
		g.Zuletzt = time.Now()

	case "join":
		g := room.Bejeweled
		if g == nil {
			fail("Es steht gerade kein Bejeweled-Tisch offen.", http.StatusConflict)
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
		if g.Status != bejeweledStatusInvited {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID != "" {
			fail("Der Platz ist schon besetzt.", http.StatusConflict)
			return
		}
		g.GuestID = input.ID
		g.GuestName = player.Name
		g.Guest = bejeweledLeer(input.ID, player.Name, "guest")
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.Bejeweled
		if g == nil {
			fail("Es läuft gerade keine Partie Bejeweled.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status == bejeweledStatusActive {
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
		g.Seed = bejeweledNeuerSeed(g.Seed)
		g.DauerMs = bejeweledDauerMs
		g.StartAt = jetztMs + bejeweledVorlaufMs
		g.EndeAt = g.StartAt + int64(g.DauerMs)
		g.Status = bejeweledStatusActive
		g.Host = bejeweledLeer(g.HostID, g.HostName, "host")
		g.Guest = bejeweledLeer(g.GuestID, g.GuestName, "guest")
		g.SiegerID, g.SiegerName, g.Grund, g.Text = "", "", "", ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "sync":
		g := room.Bejeweled
		if g == nil {
			fail("Es läuft gerade keine Partie Bejeweled.", http.StatusNotFound)
			return
		}
		s := bejeweledSitz(g, input.ID)
		if s == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != bejeweledStatusActive {
			fail("Die Partie läuft nicht.", http.StatusConflict)
			return
		}
		if bejeweledPruefen(g, jetztMs) {
			fail("Die Spielzeit ist vorbei.", http.StatusConflict)
			return
		}
		if jetztMs > g.EndeAt+bejeweledGnadeMs {
			// Die Prüfung oben beendet die Partie bereits; hier nur als Schutz.
			fail("Die Spielzeit ist vorbei.", http.StatusConflict)
			return
		}
		if input.Punkte < 0 || input.Seq < 0 {
			fail("Ungültige Punkte.", http.StatusBadRequest)
			return
		}
		// Sequenznummern sind streng aufsteigend: Ein wiederholtes Paket
		// (gleiche oder kleinere Nummer) wird verworfen und kann keine Punkte
		// doppelt gutschreiben.
		if input.Seq > 0 && s.Seq > 0 && input.Seq <= s.Seq {
			break
		}
		punkte := input.Punkte
		if punkte > bejeweledMaxPunkte {
			punkte = bejeweledMaxPunkte
		}
		if punkte > bejeweledGrenze(g, jetztMs) {
			fail("Unglaubwürdiger Punktestand.", http.StatusBadRequest)
			return
		}
		geaendert := false
		if punkte > s.Punkte {
			s.Punkte = punkte
			geaendert = true
		}
		if input.Seq > s.Seq {
			s.Seq = input.Seq
		}
		if k := bejeweledGanz(input.Kombos, bejeweledMaxKombos); k > s.Kombos {
			s.Kombos = k
			geaendert = true
		}
		if sp := bejeweledGanz(input.Spezial, bejeweledMaxSpezial); sp > s.Spezial {
			s.Spezial = sp
			geaendert = true
		}
		if geaendert {
			s.Aktualisiert = jetztMs
			g.Zuletzt = time.Now()
		}

	case "reset":
		g := room.Bejeweled
		if g == nil {
			fail("Es läuft gerade keine Partie Bejeweled.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber eröffnet eine neue Runde.", http.StatusForbidden)
			return
		}
		if g.Status != bejeweledStatusFinished {
			fail("Die Runde ist noch nicht vorbei.", http.StatusConflict)
			return
		}
		g.Status = bejeweledStatusInvited
		g.Seed = 0
		g.StartAt, g.EndeAt = 0, 0
		g.Host = bejeweledLeer(g.HostID, g.HostName, "host")
		g.Guest = bejeweledLeer(g.GuestID, g.GuestName, "guest")
		g.SiegerID, g.SiegerName, g.Grund, g.Text = "", "", "", ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "leave":
		g := room.Bejeweled
		if g == nil {
			break
		}
		if bejeweledSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.Bejeweled = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.Bejeweled
	bejeweledPruefen(g, jetztMs)
	ansicht := bejeweledAnsicht(g, input.ID, jetztMs)
	du := ""
	if g != nil {
		if s := bejeweledSitz(g, input.ID); s != nil {
			du = s.Rolle
		}
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
}

func bejeweledGanz(v, max int) int {
	if v < 0 {
		return 0
	}
	if v > max {
		return max
	}
	return v
}

// bejeweledClamp hält Fließkommazahlen endlich (für spätere Erweiterungen).
func bejeweledClamp(v, lo, hi float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return lo
	}
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

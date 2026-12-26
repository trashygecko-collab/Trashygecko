package main

// Pac-Man im Connector: kooperativer Zweispieler-Modus auf einem Labyrinth.
//
// Beide Geräte steuern ihren eigenen Pac-Man mit eigener Bewegung und eigener
// Kollision (Schnittstelle 2.0, kein /api/ aus dem Spiel). Der Server führt
// den Tisch (Host = Spieler 1, Gast = Spieler 2), das gemeinsame Level, die
// gemeinsamen Punkte, das Pillengitter, die Kraftpillen-Zeit und die Leben
// beider Spieler. Die Geister laufen auf jedem Gerät lokal; Treffer und
// gefressene Pillen meldet das Gerät als Ereignisse im sync.
//
//   - Beide sammeln gemeinsam alle Pillen; sind alle weg, schaltet der Server
//     nach kurzer Pause ins nächste Level (Leben bleiben).
//   - Eine Kraftpille gilt für beide Geräte (AngstBis = Serverzeit + 7 s);
//     gefressene Geister zählen serverseitig 200/400/800/1600.
//   - Jeder hat eigene Leben (drei). Sind beide aus, gibt es ein Ergebnis;
//     der Gastgeber startet vom Ergebnis aus eine neue Partie.

import (
	"encoding/json"
	"io"
	"math"
	"net/http"
	"strings"
	"time"
)

const (
	pacmanSpalten        = 19
	pacmanZeilen         = 21
	pacmanStartLeben     = 3
	pacmanLevelFensterMs = 2400
	pacmanVorlaufMs      = 1500
	pacmanAngstMs        = 7000
	pacmanMaxPunkte      = 10000000
	pacmanMaxBodyBytes   = 32 << 10
	pacmanFeldW          = 380.0
	pacmanFeldH          = 420.0
	pacmanStartXHost     = 150.0 // Spalte 7, Zeile 19 (Z = 20)
	pacmanStartXGast     = 230.0 // Spalte 11, Zeile 19
	pacmanStartY         = 390.0
)

var pacmanMaze = []string{
	"###################",
	"#o...............o#",
	"#.###.###.###.###.#",
	"#.###.###.###.###.#",
	"#.###.###.###.###.#",
	"#.................#",
	"#.#######.#######.#",
	"#.#.............#.#",
	"#.#.#####.#####.#.#",
	"#.#.#### - ####.#.#",
	"#.#.####   ####.#.#",
	"#.#.####   ####.#.#",
	"#.#.###########.#.#",
	"#.................#",
	"#.#.#.###.###.#.#.#",
	"#.#.............#.#",
	"#.###.###.###.###.#",
	"#.................#",
	"#.#######.#######.#",
	"#o...............o#",
	"###################",
}

var pacmanFruchtPunkte = []int{100, 300, 500, 700, 1000, 2000, 3000, 5000}

func pacmanLeerePillen() []string {
	rows := make([]string, pacmanZeilen)
	for y := 0; y < pacmanZeilen; y++ {
		b := make([]byte, pacmanSpalten)
		for x := 0; x < pacmanSpalten; x++ {
			switch pacmanMaze[y][x] {
			case '.':
				b[x] = '1'
			case 'o':
				b[x] = '2'
			default:
				b[x] = '0'
			}
		}
		rows[y] = string(b)
	}
	return rows
}

func pacmanOffenePillen(rows []string) int {
	n := 0
	for y := 0; y < len(rows) && y < pacmanZeilen; y++ {
		if len(rows[y]) < pacmanSpalten {
			continue
		}
		for x := 0; x < pacmanSpalten; x++ {
			if rows[y][x] == '1' || rows[y][x] == '2' {
				n++
			}
		}
	}
	return n
}

func pacmanNormalePillen(rows []string) int {
	n := 0
	for y := 0; y < len(rows) && y < pacmanZeilen; y++ {
		if len(rows[y]) < pacmanSpalten {
			continue
		}
		for x := 0; x < pacmanSpalten; x++ {
			if rows[y][x] == '1' {
				n++
			}
		}
	}
	return n
}

type PacmanSitzStand struct {
	X        float64 `json:"x"`
	Y        float64 `json:"y"`
	Richtung string  `json:"richtung"`
	Leben    int     `json:"leben"`
	Aus      bool    `json:"aus"`
	Seq      int64   `json:"seq"`
}

type PacmanEreignis struct {
	Art    string `json:"art"`
	X      int    `json:"x"`
	Y      int    `json:"y"`
	Kraft  bool   `json:"kraft"`
	Punkte int    `json:"punkte"`
}

type PacmanGame struct {
	ID             string
	Status         string // invited, spiel, ergebnis
	HostID         string
	HostName       string
	GuestID        string
	GuestName      string
	Level          int
	Punkte         int
	Rev            int64
	StartAt        int64
	LevelFertigBis int64
	AngstBis       int64
	Kette          int
	Gefressen      int
	Pillen         []string
	Host           PacmanSitzStand
	Guest          PacmanSitzStand
	Erfolg         bool
	Text           string
	Zuletzt        time.Time
}

type PacmanSitz struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	Rolle    string  `json:"rolle"`
	X        float64 `json:"x"`
	Y        float64 `json:"y"`
	Richtung string  `json:"richtung"`
	Leben    int     `json:"leben"`
	Aus      bool    `json:"aus"`
	Seq      int64   `json:"seq"`
}

type PacmanAnsicht struct {
	ID             string       `json:"id"`
	Status         string       `json:"status"`
	Level          int          `json:"level"`
	Punkte         int          `json:"punkte"`
	StartAt        int64        `json:"startAt"`
	LevelFertigBis int64        `json:"levelFertigBis"`
	AngstBis       int64        `json:"angstBis"`
	Kette          int          `json:"kette"`
	Gefressen      int          `json:"gefressen"`
	Rev            int64        `json:"rev"`
	HostID         string       `json:"hostId"`
	HostName       string       `json:"hostName"`
	GuestID        string       `json:"guestId,omitempty"`
	GuestName      string       `json:"guestName,omitempty"`
	Pillen         []string     `json:"pillen"`
	Spieler        []PacmanSitz `json:"spieler"`
	Erfolg         bool         `json:"erfolg"`
	Text           string       `json:"text"`
}

type pacmanEingabe struct {
	ID       string           `json:"id"`
	X        float64          `json:"x"`
	Y        float64          `json:"y"`
	Richtung string           `json:"richtung"`
	Leben    *int             `json:"leben"`
	Aus      *bool            `json:"aus"`
	Seq      int64            `json:"seq"`
	Level    int              `json:"level"`
	Events   []PacmanEreignis `json:"events"`
}

func pacmanLeer(rolle string) PacmanSitzStand {
	x := pacmanStartXHost
	if rolle == "guest" {
		x = pacmanStartXGast
	}
	return PacmanSitzStand{X: x, Y: pacmanStartY, Leben: pacmanStartLeben}
}

func pacmanNeu(id, hostID, hostName string) *PacmanGame {
	return &PacmanGame{
		ID: id, Status: "invited", HostID: hostID, HostName: hostName,
		Level: 1, Pillen: pacmanLeerePillen(),
		Host: pacmanLeer("host"), Guest: pacmanLeer("guest"),
		Rev: 1, Zuletzt: time.Now(),
	}
}

func pacmanIDs(g *PacmanGame) []string {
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
func (g *PacmanGame) Spieler() []string {
	return pacmanIDs(g)
}

func pacmanSitz(g *PacmanGame, id string) *PacmanSitzStand {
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

func pacmanSitzAus(s PacmanSitzStand) bool {
	return s.Aus || s.Leben <= 0
}

func pacmanKlemme(v, min, max float64) float64 {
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

func pacmanGanz(v, min, max int) int {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

func pacmanRichtung(w string) string {
	switch w {
	case "hoch", "runter", "links", "rechts":
		return w
	}
	return ""
}

func pacmanRunden(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*10) / 10
}

func pacmanFruchtWert(p int) bool {
	for _, w := range pacmanFruchtPunkte {
		if w == p {
			return true
		}
	}
	return false
}

func pacmanAnsicht(g *PacmanGame) *PacmanAnsicht {
	if g == nil {
		return nil
	}
	pillen := append([]string(nil), g.Pillen...)
	a := &PacmanAnsicht{
		ID: g.ID, Status: g.Status, Level: g.Level, Punkte: g.Punkte,
		StartAt: g.StartAt, LevelFertigBis: g.LevelFertigBis, AngstBis: g.AngstBis,
		Kette: g.Kette, Gefressen: g.Gefressen, Rev: g.Rev,
		HostID: g.HostID, HostName: g.HostName, GuestID: g.GuestID, GuestName: g.GuestName,
		Pillen: pillen, Erfolg: g.Erfolg, Text: g.Text, Spieler: []PacmanSitz{},
	}
	a.Spieler = append(a.Spieler, PacmanSitz{
		ID: g.HostID, Name: g.HostName, Rolle: "host",
		X: pacmanRunden(g.Host.X), Y: pacmanRunden(g.Host.Y), Richtung: g.Host.Richtung,
		Leben: g.Host.Leben, Aus: pacmanSitzAus(g.Host), Seq: g.Host.Seq,
	})
	if g.GuestID != "" {
		a.Spieler = append(a.Spieler, PacmanSitz{
			ID: g.GuestID, Name: g.GuestName, Rolle: "guest",
			X: pacmanRunden(g.Guest.X), Y: pacmanRunden(g.Guest.Y), Richtung: g.Guest.Richtung,
			Leben: g.Guest.Leben, Aus: pacmanSitzAus(g.Guest), Seq: g.Guest.Seq,
		})
	}
	return a
}

func pacmanSetzeErgebnis(g *PacmanGame, erfolg bool, text string) {
	g.Status = "ergebnis"
	g.Erfolg = erfolg
	g.Text = text
	g.LevelFertigBis = 0
	g.Rev++
	g.Zuletzt = time.Now()
}

func pacmanPilleSetzen(g *PacmanGame, x, y int, zeichen byte) bool {
	if g == nil || y < 0 || y >= len(g.Pillen) || y >= pacmanZeilen || x < 0 || x >= pacmanSpalten {
		return false
	}
	zeile := []byte(g.Pillen[y])
	if len(zeile) < pacmanSpalten {
		return false
	}
	zeile[x] = zeichen
	g.Pillen[y] = string(zeile)
	return true
}

func pacmanEreignisAnwenden(g *PacmanGame, ev PacmanEreignis, jetztMs int64) {
	if g == nil {
		return
	}
	switch ev.Art {
	case "pille":
		if ev.X < 0 || ev.X >= pacmanSpalten || ev.Y < 0 || ev.Y >= pacmanZeilen || ev.Y >= len(g.Pillen) || ev.X >= len(g.Pillen[ev.Y]) {
			return
		}
		alt := g.Pillen[ev.Y][ev.X]
		if alt != '1' && alt != '2' {
			return
		}
		if !pacmanPilleSetzen(g, ev.X, ev.Y, '0') {
			return
		}
		g.Gefressen++
		if alt == '2' {
			g.Punkte = pacmanGanz(g.Punkte+50, 0, pacmanMaxPunkte)
			g.AngstBis = jetztMs + pacmanAngstMs
			g.Kette = 0
		} else {
			g.Punkte = pacmanGanz(g.Punkte+10, 0, pacmanMaxPunkte)
		}
	case "pilleNeu":
		if g.LevelFertigBis > 0 || pacmanNormalePillen(g.Pillen) <= 0 {
			return
		}
		if ev.X < 0 || ev.X >= pacmanSpalten || ev.Y < 0 || ev.Y >= pacmanZeilen || ev.Y >= len(g.Pillen) || ev.X >= len(g.Pillen[ev.Y]) {
			return
		}
		if g.Pillen[ev.Y][ev.X] != '0' {
			return
		}
		pacmanPilleSetzen(g, ev.X, ev.Y, '2')
	case "geist":
		if jetztMs >= g.AngstBis {
			return
		}
		if g.Kette < 4 {
			g.Kette++
		}
		wert := 200 << (g.Kette - 1)
		g.Punkte = pacmanGanz(g.Punkte+wert, 0, pacmanMaxPunkte)
	case "frucht":
		if !pacmanFruchtWert(ev.Punkte) {
			return
		}
		g.Punkte = pacmanGanz(g.Punkte+ev.Punkte, 0, pacmanMaxPunkte)
	}
}

// pacmanPruefen wertet den gemeinsamen Stand aus: verlorene Partie, wenn
// beide aus sind; nächstes Level, wenn alle Pillen weg sind und die kurze
// Pause vorbei ist. Leben und Aus bleiben beim Levelwechsel erhalten.
func pacmanPruefen(g *PacmanGame, jetztMs int64) {
	if g == nil || g.Status != "spiel" || g.GuestID == "" {
		return
	}
	if pacmanSitzAus(g.Host) && pacmanSitzAus(g.Guest) {
		pacmanSetzeErgebnis(g, false, "Keine Leben mehr – beide Pac-Man sind ausgeschieden.")
		return
	}
	offen := pacmanOffenePillen(g.Pillen)
	if offen > 0 {
		if g.LevelFertigBis != 0 && jetztMs < g.LevelFertigBis {
			return
		}
		g.LevelFertigBis = 0
		return
	}
	if g.LevelFertigBis == 0 {
		g.LevelFertigBis = jetztMs + pacmanLevelFensterMs
		return
	}
	if jetztMs < g.LevelFertigBis {
		return
	}
	g.Level++
	g.Pillen = pacmanLeerePillen()
	g.Gefressen = 0
	g.AngstBis = 0
	g.Kette = 0
	g.LevelFertigBis = 0
	g.StartAt = jetztMs + pacmanVorlaufMs
	lebenH, ausH := g.Host.Leben, pacmanSitzAus(g.Host)
	lebenG, ausG := g.Guest.Leben, pacmanSitzAus(g.Guest)
	g.Host = pacmanLeer("host")
	g.Guest = pacmanLeer("guest")
	g.Host.Leben, g.Host.Aus = lebenH, ausH
	g.Guest.Leben, g.Guest.Aus = lebenG, ausG
	g.Rev++
	g.Zuletzt = time.Now()
}

func pacmanDu(g *PacmanGame, id string) string {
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

func pacmanStarten(g *PacmanGame, jetztMs int64) {
	g.Level = 1
	g.Punkte = 0
	g.Gefressen = 0
	g.AngstBis = 0
	g.Kette = 0
	g.LevelFertigBis = 0
	g.Pillen = pacmanLeerePillen()
	g.StartAt = jetztMs + pacmanVorlaufMs
	g.Host = pacmanLeer("host")
	g.Guest = pacmanLeer("guest")
	g.Erfolg = false
	g.Text = ""
	g.Status = "spiel"
	g.Rev++
	g.Zuletzt = time.Now()
}

func pacmanHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.Pacman
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Pac-Man.", http.StatusNotFound)
			return
		}
		jetztMs := time.Now().UnixMilli()
		pacmanPruefen(g, jetztMs)
		du := pacmanDu(g, id)
		ansicht := pacmanAnsicht(g)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input pacmanEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, pacmanMaxBodyBytes))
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
		g := room.Pacman
		if g != nil && g.HostID != input.ID {
			fail("Es läuft schon eine Partie Pac-Man.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == "ergebnis" {
			g = pacmanNeu(randomCode(), input.ID, player.Name)
			room.Pacman = g
		}
		g.HostName = player.Name
		g.Rev++
		g.Zuletzt = time.Now()

	case "join":
		g := room.Pacman
		if g == nil {
			fail("Es steht gerade kein Pac-Man-Tisch offen.", http.StatusConflict)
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
		g.Guest = pacmanLeer("guest")
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.Pacman
		if g == nil {
			fail("Es läuft gerade keine Partie Pac-Man.", http.StatusNotFound)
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
		pacmanStarten(g, jetztMs)

	case "sync":
		g := room.Pacman
		if g == nil {
			fail("Es läuft gerade keine Partie Pac-Man.", http.StatusNotFound)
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
		s := pacmanSitz(g, input.ID)
		if s != nil && input.Level == g.Level {
			veraltet := input.Seq > 0 && s.Seq > 0 && input.Seq <= s.Seq
			if !veraltet {
				s.X = pacmanKlemme(input.X, 0, pacmanFeldW)
				s.Y = pacmanKlemme(input.Y, 0, pacmanFeldH)
				s.Richtung = pacmanRichtung(input.Richtung)
				if input.Leben != nil {
					s.Leben = pacmanGanz(*input.Leben, 0, pacmanStartLeben)
				}
				if input.Aus != nil {
					s.Aus = *input.Aus
				}
				s.Aus = s.Aus || s.Leben <= 0
				if input.Seq > s.Seq {
					s.Seq = input.Seq
				}
				for _, ev := range input.Events {
					pacmanEreignisAnwenden(g, ev, jetztMs)
				}
				g.Zuletzt = time.Now()
			}
		}
		pacmanPruefen(g, jetztMs)

	case "reset":
		g := room.Pacman
		if g == nil {
			fail("Es läuft gerade keine Partie Pac-Man.", http.StatusNotFound)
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
		g.Gefressen = 0
		g.AngstBis = 0
		g.Kette = 0
		g.StartAt = 0
		g.LevelFertigBis = 0
		g.Pillen = pacmanLeerePillen()
		g.Host = pacmanLeer("host")
		g.Guest = pacmanLeer("guest")
		g.Erfolg = false
		g.Text = ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "leave":
		g := room.Pacman
		if g == nil {
			break
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.Pacman = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.Pacman
	ansicht := pacmanAnsicht(g)
	du := ""
	if g != nil {
		du = pacmanDu(g, input.ID)
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
}

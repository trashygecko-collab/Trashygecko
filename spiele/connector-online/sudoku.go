package main

// Sudoku kooperativ im Spielraum: zwei Spieler lösen dasselbe Rätsel.
//
// Der Server erzeugt beim Start (und bei jeder neuen Runde) ein Rätsel mit
// eindeutiger Lösung und führt den gemeinsamen Stand: Werte, Notizen,
// Fehlerzähler, Züge und den zuletzt bearbeiteten Spieler. Jeder Zug ist eine
// gerichtete Änderung an genau einem Feld; der Server wendet sie unter dem
// Raum-Mutex auf den aktuellen Stand an und vergibt eine fortlaufende
// Revision. Dadurch überschreiben sich gleichzeitige Eingaben auf
// verschiedenen Feldern nicht, und ältere Antworten können neuere Stände
// nicht zurückdrehen. Die Lösung bleibt am Server und geht nie an den Browser.

import (
	"encoding/json"
	"fmt"
	"io"
	"math/rand"
	"net/http"
	"strings"
	"time"
)

const (
	sudokuStatusInvited  = "invited"
	sudokuStatusActive   = "active"
	sudokuStatusFinished = "finished"
	sudokuMaxBodyBytes   = 32 << 10
)

type sudokuStufe struct {
	Geben int
	Label string
}

var sudokuStufen = map[string]sudokuStufe{
	"leicht": {44, "Leicht"},
	"mittel": {36, "Mittel"},
	"schwer": {29, "Schwer"},
}

func sudokuStufeGueltig(v string) bool {
	_, ok := sudokuStufen[v]
	return ok
}

type SudokuSpieler struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Rolle string `json:"rolle"`
}

type SudokuSpielerAnsicht struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Rolle     string `json:"rolle"`
	Verbunden bool   `json:"verbunden"`
}

type SudokuGame struct {
	ID           string
	Status       string
	Stufe        string
	Runde        int
	HostID       string
	HostName     string
	GuestID      string
	GuestName    string
	Spieler      []SudokuSpieler
	Loesung      []int `json:"-"`
	Werte        []int
	Gegeben      []bool
	Notizen      []int
	Fehler       int
	Zuege        int
	Rev          int64
	LetzterID    string
	LetzterName  string
	LetzteAktion string
	LetztesFeld  int
	LetzteZahl   int
	Gestartet    time.Time
	Beendet      time.Time
	Strafzeit    int
	Grund        string
	Text         string
}

type SudokuAnsicht struct {
	ID           string                 `json:"id"`
	Status       string                 `json:"status"`
	Stufe        string                 `json:"stufe"`
	StufeLabel   string                 `json:"stufeLabel"`
	Runde        int                    `json:"runde"`
	HostID       string                 `json:"hostId"`
	HostName     string                 `json:"hostName"`
	GuestID      string                 `json:"guestId,omitempty"`
	GuestName    string                 `json:"guestName,omitempty"`
	Spieler      []SudokuSpielerAnsicht `json:"spieler"`
	Brett        []int                  `json:"brett"`
	Gegeben      []bool                 `json:"gegeben"`
	Notizen      [][]int                `json:"notizen"`
	Fehler       int                    `json:"fehler"`
	FehlerFelder []int                  `json:"fehlerFelder"`
	Frei         int                    `json:"frei"`
	Zuege        int                    `json:"zuege"`
	Rev          int64                  `json:"rev"`
	Zeit         int                    `json:"zeit"`
	Geloest      bool                   `json:"geloest"`
	Grund        string                 `json:"grund"`
	Text         string                 `json:"text"`
	LetzterID    string                 `json:"letzterId"`
	LetzterName  string                 `json:"letzterName"`
	LetzteAktion string                 `json:"letzteAktion"`
	LetztesFeld  int                    `json:"letztesFeld"`
	LetzteZahl   int                    `json:"letzteZahl"`
}

type sudokuEingabe struct {
	ID    string `json:"id"`
	Token string `json:"token"`
	Stufe string `json:"stufe"`
	Feld  int    `json:"feld"`
	Zahl  int    `json:"zahl"`
}

// ---------------------------------------------------------------- Sudoku-Kern

func sudokuMoeglich(feld []int, i, zahl int) bool {
	z, s := i/9, i%9
	for k := 0; k < 9; k++ {
		if feld[z*9+k] == zahl || feld[k*9+s] == zahl {
			return false
		}
	}
	bz, bs := (z/3)*3, (s/3)*3
	for dz := 0; dz < 3; dz++ {
		for ds := 0; ds < 3; ds++ {
			if feld[(bz+dz)*9+bs+ds] == zahl {
				return false
			}
		}
	}
	return true
}

func sudokuVollFuellen(rng *rand.Rand, feld []int) bool {
	leer := -1
	for i, v := range feld {
		if v == 0 {
			leer = i
			break
		}
	}
	if leer < 0 {
		return true
	}
	for _, d := range rng.Perm(9) {
		zahl := d + 1
		if !sudokuMoeglich(feld, leer, zahl) {
			continue
		}
		feld[leer] = zahl
		if sudokuVollFuellen(rng, feld) {
			return true
		}
		feld[leer] = 0
	}
	return false
}

func sudokuLoesungenZaehlen(feld []int, grenze int) int {
	leer := -1
	for i, v := range feld {
		if v == 0 {
			leer = i
			break
		}
	}
	if leer < 0 {
		return 1
	}
	anzahl := 0
	for zahl := 1; zahl <= 9; zahl++ {
		if !sudokuMoeglich(feld, leer, zahl) {
			continue
		}
		feld[leer] = zahl
		anzahl += sudokuLoesungenZaehlen(feld, grenze-anzahl)
		feld[leer] = 0
		if anzahl >= grenze {
			break
		}
	}
	return anzahl
}

func sudokuNeuesRaster(rng *rand.Rand, anzahlGegeben int) ([]int, []int) {
	loesung := make([]int, 81)
	sudokuVollFuellen(rng, loesung)
	raetsel := append([]int(nil), loesung...)
	entfernt := 81 - anzahlGegeben
	for _, platz := range rng.Perm(81) {
		if entfernt <= 0 {
			break
		}
		alt := raetsel[platz]
		if alt == 0 {
			continue
		}
		raetsel[platz] = 0
		probe := append([]int(nil), raetsel...)
		if sudokuLoesungenZaehlen(probe, 2) != 1 {
			raetsel[platz] = alt
		} else {
			entfernt--
		}
	}
	return loesung, raetsel
}

// ---------------------------------------------------------------- Spielmodell

func sudokuName(name, ersatz string) string {
	if strings.TrimSpace(name) == "" {
		return ersatz
	}
	return name
}

func sudokuSpielerIndex(g *SudokuGame, id string) int {
	if g == nil || id == "" {
		return -1
	}
	for i, p := range g.Spieler {
		if p.ID == id {
			return i
		}
	}
	return -1
}

func sudokuNeu(id, hostID, hostName, stufe string) *SudokuGame {
	if !sudokuStufeGueltig(stufe) {
		stufe = "mittel"
	}
	hostName = sudokuName(hostName, "Host")
	return &SudokuGame{
		ID:          id,
		Status:      sudokuStatusInvited,
		Stufe:       stufe,
		HostID:      hostID,
		HostName:    hostName,
		Spieler:     []SudokuSpieler{{ID: hostID, Name: hostName, Rolle: "host"}},
		Werte:       make([]int, 81),
		Gegeben:     make([]bool, 81),
		Notizen:     make([]int, 81),
		Rev:         1,
		LetztesFeld: -1,
	}
}

// sudokuNeueRunde erzeugt ein neues Rätsel für beide Spieler. Der Aufrufer hält
// den Raum-Mutex und erhöht danach die Revision.
func sudokuNeueRunde(g *SudokuGame, stufe string, jetzt time.Time) {
	if !sudokuStufeGueltig(stufe) {
		stufe = g.Stufe
	}
	if !sudokuStufeGueltig(stufe) {
		stufe = "mittel"
	}
	info := sudokuStufen[stufe]
	rng := rand.New(rand.NewSource(time.Now().UnixNano()))
	loesung, raetsel := sudokuNeuesRaster(rng, info.Geben)
	g.Stufe = stufe
	g.Loesung = loesung
	g.Werte = append([]int(nil), raetsel...)
	g.Gegeben = make([]bool, 81)
	for i, w := range raetsel {
		g.Gegeben[i] = w != 0
	}
	g.Notizen = make([]int, 81)
	g.Fehler = 0
	g.Zuege = 0
	g.LetzterID = ""
	g.LetzterName = ""
	g.LetzteAktion = ""
	g.LetztesFeld = -1
	g.LetzteZahl = 0
	g.Gestartet = jetzt
	g.Beendet = time.Time{}
	g.Strafzeit = 0
	g.Grund = ""
	g.Text = ""
	g.Status = sudokuStatusActive
	if g.Runde < 1 {
		g.Runde = 1
	} else {
		g.Runde++
	}
}

func sudokuSitz(g *SudokuGame, id string) *SudokuSpieler {
	if g == nil || id == "" {
		return nil
	}
	for i := range g.Spieler {
		if g.Spieler[i].ID == id {
			return &g.Spieler[i]
		}
	}
	return nil
}

func sudokuVerbunden(room *Room, id string, jetzt time.Time) bool {
	if room == nil || id == "" {
		return false
	}
	p, ok := room.Players[id]
	if !ok {
		return false
	}
	return p.anwesend(jetzt)
}

func sudokuAnsicht(g *SudokuGame, room *Room, jetzt time.Time) *SudokuAnsicht {
	if g == nil {
		return nil
	}
	info := sudokuStufen[g.Stufe]
	a := &SudokuAnsicht{
		ID:           g.ID,
		Status:       g.Status,
		Stufe:        g.Stufe,
		StufeLabel:   info.Label,
		Runde:        g.Runde,
		HostID:       g.HostID,
		HostName:     sudokuName(g.HostName, "Host"),
		GuestID:      g.GuestID,
		Brett:        append([]int(nil), g.Werte...),
		Gegeben:      append([]bool(nil), g.Gegeben...),
		Notizen:      make([][]int, 81),
		Fehler:       g.Fehler,
		FehlerFelder: []int{},
		Zuege:        g.Zuege,
		Rev:          g.Rev,
		Geloest:      g.Status == sudokuStatusFinished,
		Grund:        g.Grund,
		Text:         g.Text,
		LetzterID:    g.LetzterID,
		LetzterName:  g.LetzterName,
		LetzteAktion: g.LetzteAktion,
		LetztesFeld:  g.LetztesFeld,
		LetzteZahl:   g.LetzteZahl,
		Spieler:      []SudokuSpielerAnsicht{},
	}
	if len(a.Brett) != 81 {
		a.Brett = make([]int, 81)
	}
	if len(a.Gegeben) != 81 {
		a.Gegeben = make([]bool, 81)
	}
	for i := 0; i < 81; i++ {
		maske := 0
		if i < len(g.Notizen) {
			maske = g.Notizen[i]
		}
		liste := []int{}
		for z := 1; z <= 9; z++ {
			if maske&(1<<(z-1)) != 0 {
				liste = append(liste, z)
			}
		}
		a.Notizen[i] = liste
		if a.Brett[i] == 0 {
			a.Frei++
		}
		if a.Brett[i] != 0 && !a.Gegeben[i] && i < len(g.Loesung) && a.Brett[i] != g.Loesung[i] {
			a.FehlerFelder = append(a.FehlerFelder, i)
		}
	}
	for _, p := range g.Spieler {
		if p.ID == "" {
			continue
		}
		rolle := p.Rolle
		if rolle == "" {
			if p.ID == g.HostID {
				rolle = "host"
			} else {
				rolle = "guest"
			}
		}
		a.Spieler = append(a.Spieler, SudokuSpielerAnsicht{
			ID:        p.ID,
			Name:      sudokuName(p.Name, "Spieler"),
			Rolle:     rolle,
			Verbunden: sudokuVerbunden(room, p.ID, jetzt),
		})
	}
	if g.GuestID != "" {
		a.GuestName = sudokuName(g.GuestName, "Gast")
	}
	if !g.Gestartet.IsZero() && (g.Status == sudokuStatusActive || g.Status == sudokuStatusFinished) {
		var d time.Duration
		if g.Status == sudokuStatusFinished && !g.Beendet.IsZero() {
			d = g.Beendet.Sub(g.Gestartet)
		} else {
			d = jetzt.Sub(g.Gestartet)
		}
		if d < 0 {
			d = 0
		}
		a.Zeit = int(d/time.Second) + g.Strafzeit
	}
	return a
}

func sudokuLetzte(g *SudokuGame, id, name, aktion string, feld, zahl int) {
	g.LetzterID = id
	g.LetzterName = sudokuName(name, "Spieler")
	g.LetzteAktion = aktion
	g.LetztesFeld = feld
	g.LetzteZahl = zahl
}

func sudokuPruefeFertig(g *SudokuGame, jetzt time.Time) bool {
	if g == nil || g.Status != sudokuStatusActive || len(g.Loesung) != 81 {
		return false
	}
	for i := 0; i < 81; i++ {
		if g.Werte[i] != g.Loesung[i] {
			return false
		}
	}
	n1 := sudokuName(g.HostName, "Spieler 1")
	n2 := sudokuName(g.GuestName, "Spieler 2")
	g.Status = sudokuStatusFinished
	g.Beendet = jetzt
	g.Grund = "geloest"
	g.Text = fmt.Sprintf("%s und %s haben das Sudoku gemeinsam gelöst!", n1, n2)
	return true
}

func sudokuSpielerDa(room *Room, id string) {
	if room == nil || id == "" {
		return
	}
	if p, ok := room.Players[id]; ok {
		jetzt := time.Now()
		p.Last = jetzt
		p.ImSpiel = jetzt
		room.Players[id] = p
	}
}

// --------------------------------------------------------------- Handler

func sudokuHandler(w http.ResponseWriter, r *http.Request) {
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
		sudokuSpielerDa(room, id)
		jetzt := time.Now()
		g := room.Sudoku
		if g == nil {
			mu.Unlock()
			jsonResponse(w, map[string]any{"game": nil, "du": ""})
			return
		}
		ansicht := sudokuAnsicht(g, room, jetzt)
		du := ""
		if s := sudokuSitz(g, id); s != nil {
			du = s.Rolle
		}
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input sudokuEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, sudokuMaxBodyBytes))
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
	sudokuSpielerDa(room, input.ID)
	fail := func(text string, status int) {
		mu.Unlock()
		http.Error(w, text, status)
	}
	jetzt := time.Now()

	switch action {
	case "create":
		stufe := strings.ToLower(strings.TrimSpace(input.Stufe))
		if stufe != "" && !sudokuStufeGueltig(stufe) {
			fail("Unbekannte Stufe.", http.StatusBadRequest)
			return
		}
		if stufe == "" {
			stufe = "mittel"
		}
		g := room.Sudoku
		if g != nil && g.Status != sudokuStatusFinished && g.HostID != input.ID {
			fail("In diesem Spielraum läuft bereits eine Sudoku-Partie.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == sudokuStatusFinished {
			g = sudokuNeu(randomCode(), input.ID, player.Name, stufe)
			room.Sudoku = g
		} else {
			g.HostName = player.Name
			if len(g.Spieler) > 0 {
				g.Spieler[0].Name = player.Name
			}
			if g.Status == sudokuStatusInvited && input.Stufe != "" {
				g.Stufe = stufe
			}
			g.Rev++
		}

	case "join":
		g := room.Sudoku
		if g == nil {
			fail("Es steht gerade kein Sudoku-Tisch offen.", http.StatusConflict)
			return
		}
		if input.ID == g.HostID {
			g.HostName = player.Name
			if len(g.Spieler) > 0 {
				g.Spieler[0].Name = player.Name
			}
			g.Rev++
			break
		}
		if g.GuestID == input.ID {
			g.GuestName = player.Name
			if k := sudokuSpielerIndex(g, input.ID); k >= 0 {
				g.Spieler[k].Name = player.Name
			}
			g.Rev++
			break
		}
		if g.Status != sudokuStatusInvited {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID != "" {
			fail("Der Platz ist schon besetzt.", http.StatusConflict)
			return
		}
		g.GuestID = input.ID
		g.GuestName = player.Name
		g.Spieler = append(g.Spieler, SudokuSpieler{ID: input.ID, Name: player.Name, Rolle: "guest"})
		g.Rev++

	case "einstellungen":
		g := room.Sudoku
		if g == nil {
			fail("Es läuft gerade keine Sudoku-Partie.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber ändert die Schwierigkeit.", http.StatusForbidden)
			return
		}
		if g.Status != sudokuStatusInvited {
			fail("Die Partie läuft – bitte eine neue Runde starten.", http.StatusConflict)
			return
		}
		stufe := strings.ToLower(strings.TrimSpace(input.Stufe))
		if !sudokuStufeGueltig(stufe) {
			fail("Unbekannte Stufe.", http.StatusBadRequest)
			return
		}
		g.Stufe = stufe
		g.Rev++

	case "start":
		g := room.Sudoku
		if g == nil {
			fail("Es läuft gerade keine Partie Sudoku.", http.StatusNotFound)
			return
		}
		if sudokuSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status == sudokuStatusActive {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		stufe := g.Stufe
		if v := strings.ToLower(strings.TrimSpace(input.Stufe)); v != "" {
			if !sudokuStufeGueltig(v) {
				fail("Unbekannte Stufe.", http.StatusBadRequest)
				return
			}
			stufe = v
		}
		sudokuNeueRunde(g, stufe, jetzt)
		g.Rev++

	case "setzen":
		g := room.Sudoku
		if g == nil {
			fail("Es läuft gerade keine Partie Sudoku.", http.StatusNotFound)
			return
		}
		if sudokuSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != sudokuStatusActive {
			fail("Die Partie läuft nicht.", http.StatusConflict)
			return
		}
		if input.Feld < 0 || input.Feld > 80 {
			fail("Feld nicht erlaubt.", http.StatusBadRequest)
			return
		}
		if input.Zahl < 1 || input.Zahl > 9 {
			fail("Zahl muss 1 bis 9 sein.", http.StatusBadRequest)
			return
		}
		if g.Gegeben[input.Feld] {
			fail("Vorgegebene Zahlen bleiben unverändert.", http.StatusConflict)
			return
		}
		g.Werte[input.Feld] = input.Zahl
		g.Notizen[input.Feld] = 0
		g.Zuege++
		if g.Loesung[input.Feld] != input.Zahl {
			g.Fehler++
		}
		sudokuLetzte(g, input.ID, player.Name, "setzen", input.Feld, input.Zahl)
		sudokuPruefeFertig(g, jetzt)
		g.Rev++

	case "notiz":
		g := room.Sudoku
		if g == nil {
			fail("Es läuft gerade keine Partie Sudoku.", http.StatusNotFound)
			return
		}
		if sudokuSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != sudokuStatusActive {
			fail("Die Partie läuft nicht.", http.StatusConflict)
			return
		}
		if input.Feld < 0 || input.Feld > 80 {
			fail("Feld nicht erlaubt.", http.StatusBadRequest)
			return
		}
		if input.Zahl < 1 || input.Zahl > 9 {
			fail("Zahl muss 1 bis 9 sein.", http.StatusBadRequest)
			return
		}
		if g.Gegeben[input.Feld] {
			fail("Vorgegebene Zahlen bleiben unverändert.", http.StatusConflict)
			return
		}
		if g.Werte[input.Feld] != 0 {
			fail("Für dieses Feld ist schon eine Zahl eingetragen.", http.StatusConflict)
			return
		}
		g.Notizen[input.Feld] ^= 1 << (input.Zahl - 1)
		g.Zuege++
		sudokuLetzte(g, input.ID, player.Name, "notiz", input.Feld, input.Zahl)
		g.Rev++

	case "loeschen":
		g := room.Sudoku
		if g == nil {
			fail("Es läuft gerade keine Partie Sudoku.", http.StatusNotFound)
			return
		}
		if sudokuSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != sudokuStatusActive {
			fail("Die Partie läuft nicht.", http.StatusConflict)
			return
		}
		if input.Feld < 0 || input.Feld > 80 {
			fail("Feld nicht erlaubt.", http.StatusBadRequest)
			return
		}
		if g.Gegeben[input.Feld] {
			fail("Vorgegebene Zahlen bleiben unverändert.", http.StatusConflict)
			return
		}
		if g.Werte[input.Feld] != 0 || g.Notizen[input.Feld] != 0 {
			g.Werte[input.Feld] = 0
			g.Notizen[input.Feld] = 0
			sudokuLetzte(g, input.ID, player.Name, "loeschen", input.Feld, 0)
			g.Rev++
		}

	case "hinweis":
		g := room.Sudoku
		if g == nil {
			fail("Es läuft gerade keine Partie Sudoku.", http.StatusNotFound)
			return
		}
		if sudokuSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != sudokuStatusActive {
			fail("Die Partie läuft nicht.", http.StatusConflict)
			return
		}
		ziel := input.Feld
		if ziel < 0 || ziel > 80 || g.Gegeben[ziel] || g.Werte[ziel] == g.Loesung[ziel] {
			offen := []int{}
			for i := 0; i < 81; i++ {
				if !g.Gegeben[i] && g.Werte[i] != g.Loesung[i] {
					offen = append(offen, i)
				}
			}
			if len(offen) == 0 {
				fail("Das Rätsel ist bereits gelöst.", http.StatusConflict)
				return
			}
			ziel = offen[rand.Intn(len(offen))]
		}
		g.Werte[ziel] = g.Loesung[ziel]
		g.Notizen[ziel] = 0
		g.Zuege++
		g.Strafzeit += 30
		sudokuLetzte(g, input.ID, player.Name, "hinweis", ziel, g.Loesung[ziel])
		sudokuPruefeFertig(g, jetzt)
		g.Rev++

	case "neu", "reset":
		g := room.Sudoku
		if g == nil {
			fail("Es läuft gerade keine Partie Sudoku.", http.StatusNotFound)
			return
		}
		if sudokuSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		if g.Status == sudokuStatusInvited {
			fail("Die Partie wurde noch nicht gestartet.", http.StatusConflict)
			return
		}
		stufe := g.Stufe
		if v := strings.ToLower(strings.TrimSpace(input.Stufe)); v != "" && sudokuStufeGueltig(v) {
			stufe = v
		}
		sudokuNeueRunde(g, stufe, jetzt)
		g.Rev++

	case "leave":
		g := room.Sudoku
		if g == nil {
			break
		}
		if sudokuSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.Sudoku = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.Sudoku
	ansicht := sudokuAnsicht(g, room, time.Now())
	du := ""
	if g != nil {
		if s := sudokuSitz(g, input.ID); s != nil {
			du = s.Rolle
		}
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du})
}

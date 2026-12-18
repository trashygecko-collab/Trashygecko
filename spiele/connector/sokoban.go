package main

// Sokoban im Spielraum: ein gemeinsames Level für zwei Spieler.
//
// Beide Spieler haben eine eigene Figur auf demselben Brett und dürfen
// jederzeit laufen und Kisten schieben – ohne Zugreihenfolge. Der Server führt
// das eine gemeinsame Level (Wände, Ziele, Kisten, beide Positionen, Züge,
// Schiebezahl) und prüft jeden Zug unter dem Raum-Mutex. Damit können nahezu
// gleichzeitige Eingaben keinen widersprüchlichen Stand erzeugen; ungültige
// Züge (Wand, fremde Figur, Kiste gegen Wand/Kiste/Figur) werden abgewiesen.
// Nach dem gemeinsamen Levelabschluss darf jeder Spieler das nächste Level
// starten.

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strings"
	"time"
)

const sokobanMaxBodyBytes = 32 << 10

type SokobanSpieler struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	X    int    `json:"x"`
	Y    int    `json:"y"`
}

type SokobanGame struct {
	ID           string           `json:"id"`
	LevelID      string           `json:"levelId"`
	HostID       string           `json:"hostId"`
	Status       string           `json:"status"` // invited, active, finished
	Level        int              `json:"level"`
	LevelAnzahl  int              `json:"levelAnzahl"`
	Zeilen       int              `json:"zeilen"`
	Spalten      int              `json:"spalten"`
	Waende       []int            `json:"waende"`
	Ziele        []int            `json:"ziele"`
	Kisten       []int            `json:"kisten"`
	Spieler      []SokobanSpieler `json:"spieler"`
	Zuege        int              `json:"zuege"`
	Schieben     int              `json:"schieben"`
	Rev          int              `json:"rev"`
	LetzterID    string           `json:"letzterId,omitempty"`
	LetzterName  string           `json:"letzterName,omitempty"`
	LetzterZug   int              `json:"letzterZug"`
	LetzterSchub bool             `json:"letzterSchub,omitempty"`
	Geloest      bool             `json:"geloest"`
	Ergebnis     string           `json:"ergebnis,omitempty"`
	Grund        string           `json:"grund,omitempty"`
	Text         string           `json:"text,omitempty"`
	Note         string           `json:"note,omitempty"`
}

// sokobanKarteLaden baut die Spielfeldlisten aus der Kartenvorlage eines
// Levels. Wie im Einzelspieler ist jedes Zeichen außer "#" begehbar; fehlende
// Zeichen am Zeilenende gelten als freies Feld.
func sokobanKarteLaden(nr int) (zeilen, spalten int, waende, ziele, kisten []int, start int, ok bool) {
	if nr < 1 || nr > len(sokobanLevel) {
		return 0, 0, nil, nil, nil, -1, false
	}
	def := sokobanLevel[nr-1]
	zeilen = len(def.Karte)
	for _, zeile := range def.Karte {
		if len(zeile) > spalten {
			spalten = len(zeile)
		}
	}
	start = -1
	waende, ziele, kisten = []int{}, []int{}, []int{}
	for y := 0; y < zeilen; y++ {
		zeile := def.Karte[y]
		for x := 0; x < spalten; x++ {
			c := byte(' ')
			if x < len(zeile) {
				c = zeile[x]
			}
			idx := y*spalten + x
			switch c {
			case '#':
				waende = append(waende, idx)
			case '.':
				ziele = append(ziele, idx)
			case '$':
				kisten = append(kisten, idx)
			case '*':
				ziele = append(ziele, idx)
				kisten = append(kisten, idx)
			case '@':
				start = idx
			case '+':
				ziele = append(ziele, idx)
				start = idx
			}
		}
	}
	if start < 0 {
		return 0, 0, nil, nil, nil, -1, false
	}
	sort.Ints(waende)
	sort.Ints(ziele)
	sort.Ints(kisten)
	return zeilen, spalten, waende, ziele, kisten, start, true
}

// sokobanSpielerPositionen setzt die Startplätze: Spieler 1 auf das @ der
// Karte, Spieler 2 auf den sicheren zweiten Startplatz aus der Leveldatei.
func sokobanSpielerPositionen(g *SokobanGame, start int) {
	if g == nil || g.Level < 1 || g.Level > len(sokobanLevel) {
		return
	}
	def := sokobanLevel[g.Level-1]
	start2 := def.Start2
	if start2 < 0 || start2 >= g.Spalten*g.Zeilen {
		start2 = start
		for start2 == start && start2 < g.Spalten*g.Zeilen-1 {
			start2++
		}
	}
	for i := range g.Spieler {
		pos := start2
		if i == 0 {
			pos = start
		}
		g.Spieler[i].X = pos % g.Spalten
		g.Spieler[i].Y = pos / g.Spalten
	}
}

// sokobanNeu setzt das gewählte Level frisch auf. Status und Spielerliste
// bleiben unangetastet.
func sokobanNeu(g *SokobanGame) {
	if g == nil {
		return
	}
	if g.Level < 1 || g.Level > len(sokobanLevel) {
		g.Level = 1
	}
	zeilen, spalten, waende, ziele, kisten, start, ok := sokobanKarteLaden(g.Level)
	if !ok {
		g.Level = 1
		zeilen, spalten, waende, ziele, kisten, start, _ = sokobanKarteLaden(1)
	}
	g.LevelAnzahl = len(sokobanLevel)
	g.Zeilen = zeilen
	g.Spalten = spalten
	g.Waende = waende
	g.Ziele = ziele
	g.Kisten = kisten
	g.LevelID = randomCode()
	g.Zuege = 0
	g.Schieben = 0
	g.Geloest = false
	g.Ergebnis = ""
	g.Grund = ""
	g.Text = ""
	g.LetzterID = ""
	g.LetzterName = ""
	g.LetzterZug = 0
	g.LetzterSchub = false
	sokobanSpielerPositionen(g, start)
}

func sokobanSpielerIndex(g *SokobanGame, id string) int {
	if g == nil {
		return -1
	}
	for i, p := range g.Spieler {
		if p.ID == id {
			return i
		}
	}
	return -1
}

// sokobanSicht kopiert den Stand, damit die Antwort außerhalb des Mutex
// sicher kodiert werden kann.
func sokobanSicht(g *SokobanGame) *SokobanGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Waende = append([]int(nil), g.Waende...)
	c.Ziele = append([]int(nil), g.Ziele...)
	c.Kisten = append([]int(nil), g.Kisten...)
	c.Spieler = append([]SokobanSpieler(nil), g.Spieler...)
	return &c
}

func sokobanIstWand(g *SokobanGame, idx int) bool {
	for _, w := range g.Waende {
		if w == idx {
			return true
		}
	}
	return false
}

func sokobanKisteIndex(g *SokobanGame, idx int) int {
	for i, k := range g.Kisten {
		if k == idx {
			return i
		}
	}
	return -1
}

// sokobanSpielerAuf liefert den Index der Figur auf dem Feld, oder -1.
func sokobanSpielerAuf(g *SokobanGame, x, y, ausser int) int {
	for i, p := range g.Spieler {
		if i != ausser && p.X == x && p.Y == y {
			return i
		}
	}
	return -1
}

func sokobanGeloest(g *SokobanGame) bool {
	if g == nil || len(g.Kisten) == 0 {
		return false
	}
	ziele := make(map[int]bool, len(g.Ziele))
	for _, z := range g.Ziele {
		ziele[z] = true
	}
	for _, k := range g.Kisten {
		if !ziele[k] {
			return false
		}
	}
	return true
}

// sokobanBewegen prüft und vollzieht einen Zug einer Figur. Ein leerer
// Fehlertext heißt: Der Zug ist angenommen. Läuft unter dem Raum-Mutex.
func sokobanBewegen(g *SokobanGame, slot, dx, dy int) (string, bool) {
	if g == nil || g.Status != "active" {
		return "Es läuft gerade kein aktives Level.", false
	}
	if slot < 0 || slot >= len(g.Spieler) {
		return "Du gehörst nicht zu dieser Partie.", false
	}
	if !((dx == -1 || dx == 1) && dy == 0) && !((dy == -1 || dy == 1) && dx == 0) {
		return "Diese Richtung ist ungültig.", false
	}
	p := &g.Spieler[slot]
	nx, ny := p.X+dx, p.Y+dy
	if nx < 0 || ny < 0 || nx >= g.Spalten || ny >= g.Zeilen {
		return "Dort ist eine Wand.", false
	}
	zielIdx := ny*g.Spalten + nx
	if sokobanIstWand(g, zielIdx) {
		return "Dort ist eine Wand.", false
	}
	if anderer := sokobanSpielerAuf(g, nx, ny, slot); anderer >= 0 {
		return "Dort steht " + g.Spieler[anderer].Name + ".", false
	}
	geschoben := false
	if ki := sokobanKisteIndex(g, zielIdx); ki >= 0 {
		hx, hy := nx+dx, ny+dy
		if hx < 0 || hy < 0 || hx >= g.Spalten || hy >= g.Zeilen {
			return "Die Kiste kann nicht weiter geschoben werden.", false
		}
		hinterIdx := hy*g.Spalten + hx
		if sokobanIstWand(g, hinterIdx) {
			return "Die Kiste kann nicht gegen die Wand geschoben werden.", false
		}
		if anderer := sokobanSpielerAuf(g, hx, hy, slot); anderer >= 0 {
			return "Dort steht " + g.Spieler[anderer].Name + ".", false
		}
		if sokobanKisteIndex(g, hinterIdx) >= 0 {
			return "Dort steht schon eine Kiste.", false
		}
		g.Kisten[ki] = hinterIdx
		sort.Ints(g.Kisten)
		geschoben = true
	}
	p.X = nx
	p.Y = ny
	g.Zuege++
	if geschoben {
		g.Schieben++
	}
	g.LetzterID = p.ID
	g.LetzterName = p.Name
	g.LetzterZug = g.Zuege
	g.LetzterSchub = geschoben
	g.Rev++
	if sokobanGeloest(g) {
		g.Status = "finished"
		g.Geloest = true
		g.Ergebnis = "geloest"
		g.Grund = "alle-kisten"
		g.Text = fmt.Sprintf("Level %d gemeinsam gelöst in %d Zügen!", g.Level, g.Zuege)
	}
	return "", true
}

// --------------------------------------------------------------- Handler

func sokobanHandler(w http.ResponseWriter, r *http.Request) {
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
		sicht := sokobanSicht(room.Sokoban)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": sicht})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID    string `json:"id"`
		Level *int   `json:"level"`
		X     *int   `json:"x"`
		Y     *int   `json:"y"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, sokobanMaxBodyBytes))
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
	fehler := func(status int, text string) {
		mu.Unlock()
		http.Error(w, text, status)
	}

	switch action {
	case "create":
		if room.Sokoban != nil && room.Sokoban.Status != "finished" {
			fehler(http.StatusConflict, "In diesem Spielraum läuft bereits eine Sokoban-Partie.")
			return
		}
		level := 1
		if input.Level != nil {
			level = *input.Level
		}
		if level < 1 || level > len(sokobanLevel) {
			fehler(http.StatusBadRequest, fmt.Sprintf("Level muss zwischen 1 und %d liegen.", len(sokobanLevel)))
			return
		}
		g := &SokobanGame{
			ID: randomCode(), HostID: input.ID, Status: "invited", Level: level,
		}
		g.Spieler = []SokobanSpieler{{ID: input.ID, Name: player.Name}}
		sokobanNeu(g)
		g.Rev = 1
		g.Note = player.Name + " eröffnet Sokoban (Level " + fmt.Sprint(level) + ")."
		room.Sokoban = g
		room.addMessage(Message{
			Name: player.Name,
			Text: "eröffnet Sokoban (Level " + fmt.Sprint(level) + ").",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "join", "rejoin":
		g := room.Sokoban
		if g == nil {
			fehler(http.StatusConflict, "Es läuft gerade keine offene Sokoban-Partie.")
			return
		}
		if idx := sokobanSpielerIndex(g, input.ID); idx >= 0 {
			if g.Spieler[idx].Name != player.Name {
				g.Spieler[idx].Name = player.Name
				if g.LetzterID == input.ID {
					g.LetzterName = player.Name
				}
				g.Rev++
			}
			break
		}
		if action == "join" && g.Status != "invited" {
			fehler(http.StatusConflict, "Die Partie läuft bereits.")
			return
		}
		if g.Status == "finished" {
			fehler(http.StatusConflict, "Diese Partie ist schon beendet.")
			return
		}
		if len(g.Spieler) >= 2 {
			fehler(http.StatusConflict, "Diese Partie ist schon voll.")
			return
		}
		g.Spieler = append(g.Spieler, SokobanSpieler{ID: input.ID, Name: player.Name})
		// Der zweite Spieler bekommt seinen sicheren Startplatz auf dem Brett.
		if g.Spalten > 0 && g.Zeilen > 0 && g.Level >= 1 && g.Level <= len(sokobanLevel) {
			_, _, _, _, _, start, _ := sokobanKarteLaden(g.Level)
			sokobanSpielerPositionen(g, start)
		}
		if action == "join" {
			g.Note = player.Name + " spielt mit."
		} else {
			g.Note = player.Name + " ist wieder dabei."
		}
		g.Rev++

	case "start":
		g := room.Sokoban
		if g == nil || g.Status != "invited" {
			fehler(http.StatusConflict, "Es wartet keine Partie auf den Start.")
			return
		}
		if g.HostID != input.ID {
			fehler(http.StatusForbidden, "Nur der Gastgeber startet die Partie.")
			return
		}
		if len(g.Spieler) < 2 {
			fehler(http.StatusConflict, "Sokoban braucht zwei Spieler.")
			return
		}
		sokobanNeu(g)
		g.Status = "active"
		g.Rev++
		g.Note = "Los geht's – schiebt die Kisten gemeinsam auf die Ziele."

	case "richtung":
		g := room.Sokoban
		if g == nil || g.Status != "active" {
			fehler(http.StatusConflict, "Es läuft gerade kein aktives Level.")
			return
		}
		slot := sokobanSpielerIndex(g, input.ID)
		if slot < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		if input.X == nil || input.Y == nil {
			fehler(http.StatusBadRequest, "Richtung fehlt.")
			return
		}
		if text, gut := sokobanBewegen(g, slot, *input.X, *input.Y); !gut {
			fehler(http.StatusConflict, text)
			return
		}

	case "neu":
		g := room.Sokoban
		if g == nil {
			fehler(http.StatusConflict, "Hier läuft keine Sokoban-Partie.")
			return
		}
		if sokobanSpielerIndex(g, input.ID) < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		if g.Status != "active" && g.Status != "finished" {
			fehler(http.StatusConflict, "Die Partie wurde noch nicht gestartet.")
			return
		}
		sokobanNeu(g)
		g.Status = "active"
		g.Rev++
		g.Note = "Level " + fmt.Sprint(g.Level) + " neu gestartet."

	case "weiter":
		g := room.Sokoban
		if g == nil || g.Status != "finished" {
			fehler(http.StatusConflict, "Es wartet kein abgeschlossenes Level.")
			return
		}
		if sokobanSpielerIndex(g, input.ID) < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		naechstes := g.Level + 1
		if naechstes > len(sokobanLevel) {
			naechstes = 1
		}
		g.Level = naechstes
		sokobanNeu(g)
		g.Status = "active"
		g.Rev++
		g.Note = "Weiter mit Level " + fmt.Sprint(g.Level) + "."

	case "level":
		g := room.Sokoban
		if g == nil {
			fehler(http.StatusConflict, "Hier läuft keine Sokoban-Partie.")
			return
		}
		if sokobanSpielerIndex(g, input.ID) < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		if g.Status == "invited" && g.HostID != input.ID {
			fehler(http.StatusForbidden, "Nur der Gastgeber wählt das Level.")
			return
		}
		if g.Status == "active" {
			fehler(http.StatusConflict, "Das Level lässt sich vor dem Start oder nach dem Abschluss wählen.")
			return
		}
		if input.Level == nil {
			fehler(http.StatusBadRequest, "Level fehlt.")
			return
		}
		level := *input.Level
		if level < 1 || level > len(sokobanLevel) {
			fehler(http.StatusBadRequest, fmt.Sprintf("Level muss zwischen 1 und %d liegen.", len(sokobanLevel)))
			return
		}
		g.Level = level
		sokobanNeu(g)
		if g.Status == "finished" {
			g.Status = "active"
		}
		g.Rev++
		g.Note = "Level " + fmt.Sprint(g.Level) + " gewählt."

	default:
		fehler(http.StatusBadRequest, "Unbekannte Aktion.")
		return
	}

	sicht := sokobanSicht(room.Sokoban)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": sicht})
}

// sokobanRaus nimmt einen Spieler vom Tisch (Verbindung weg oder verlassen).
// Bei einem Spiel zu zweit endet die Partie damit; kurze Unterbrechungen
// überstehen den Stand über die vorhandene Platzerwiederherstellung.
func sokobanRaus(g *SokobanGame, id, name string) (bool, bool, int) {
	if g == nil {
		return false, false, 0
	}
	k := sokobanSpielerIndex(g, id)
	if k < 0 {
		return false, false, len(g.Spieler)
	}
	g.Spieler = append(g.Spieler[:k], g.Spieler[k+1:]...)
	if len(g.Spieler) < 2 {
		return true, true, len(g.Spieler)
	}
	if g.HostID == id {
		g.HostID = g.Spieler[0].ID
	}
	g.Note = name + " ist raus – es geht mit einem Spieler weiter."
	return true, false, len(g.Spieler)
}

package main

// Minensucher im Spielraum: „Gemeinsam lösen“ und „Gegeneinander“.
//
// Das Minenfeld wird genau einmal serverseitig erzeugt – beim Eröffnen der
// Partie (oder bei einer neuen Runde) – und an beide Spieler verteilt. Kein
// Client legt Minen. Der Server führt je Spieler die aufgedeckten und
// markierten Felder und entscheidet jeden Zug.
//
// Gemeinsam: beide sehen und bearbeiten dasselbe Feld. Eine Mine beendet die
// Partie für beide als verloren, alle sicheren Felder als gewonnen.
//
// Gegeneinander: beide haben dasselbe Minenfeld, aber getrennte Kopien und
// Fortschritte. Wer zuerst eine Mine trifft, verliert. Treffen beide innerhalb
// von 300 ms eine Mine, gilt die Runde als unentschieden.

import (
	"encoding/json"
	"math/rand"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

const (
	minenGemeinsam     = "gemeinsam"
	minenGegeneinander = "gegeneinander"
	// minenBombeFenster: So lange nach dem ersten Bombentreffer darf der
	// Gegner noch antworten. Ein Treffer in dieser Zeit ergibt unentschieden.
	minenBombeFenster = 300 * time.Millisecond
)

type minenStufe struct {
	Spalten int
	Reihen  int
	Minen   int
	Name    string
}

var minenStufen = map[string]minenStufe{
	"anfaenger":       {9, 9, 10, "Anfänger"},
	"fortgeschritten": {16, 16, 40, "Fortgeschritten"},
	"experte":         {30, 16, 99, "Experte"},
}

type MinensucherSpieler struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Offen       []bool `json:"offen,omitempty"`
	Flaggen     []bool `json:"flaggen,omitempty"`
	Fortschritt int    `json:"fortschritt"`
	Fertig      bool   `json:"fertig"`
	Bombe       bool   `json:"bombe"`
}

type MinensucherGame struct {
	ID           string               `json:"id"`
	HostID       string               `json:"hostId"`
	Status       string               `json:"status"` // invited, active, finished
	Variante     string               `json:"variante"`
	Stufe        string               `json:"stufe"`
	FeldID       string               `json:"feldId"`
	Spalten      int                  `json:"spalten"`
	Reihen       int                  `json:"reihen"`
	Minen        int                  `json:"minen"`
	MinenFelder  []int                `json:"minenFelder"`
	Spieler      []MinensucherSpieler `json:"spieler"`
	BombeFeld    int                  `json:"bombeFeld"`
	BombeVon     string               `json:"bombeVon,omitempty"`
	Sieger       string               `json:"sieger,omitempty"`
	Ergebnis     string               `json:"ergebnis,omitempty"`
	Grund        string               `json:"grund,omitempty"`
	Note         string               `json:"note,omitempty"`
	bombeZeit    time.Time
	bombeFenster bool
}

func (g *MinensucherGame) gesamt() int { return g.Spalten * g.Reihen }
func (g *MinensucherGame) sicher() int { return g.gesamt() - g.Minen }

func minenVarianteText(v string) string {
	if v == minenGegeneinander {
		return "Gegeneinander"
	}
	return "Gemeinsam lösen"
}

func minenStufeFuer(name string) (minenStufe, bool) {
	s, ok := minenStufen[name]
	return s, ok
}

// minenNachbarn liefert die an ein Feld angrenzenden Felder.
func minenNachbarn(feld, spalten, reihen int) []int {
	x, y := feld%spalten, feld/spalten
	out := make([]int, 0, 8)
	for dy := -1; dy <= 1; dy++ {
		for dx := -1; dx <= 1; dx++ {
			if dx == 0 && dy == 0 {
				continue
			}
			nx, ny := x+dx, y+dy
			if nx < 0 || ny < 0 || nx >= spalten || ny >= reihen {
				continue
			}
			out = append(out, ny*spalten+nx)
		}
	}
	return out
}

func minenMinen(g *MinensucherGame) []bool {
	mine := make([]bool, g.gesamt())
	for _, f := range g.MinenFelder {
		if f >= 0 && f < len(mine) {
			mine[f] = true
		}
	}
	return mine
}

// minenZahlen berechnet für jedes Feld die Zahl der angrenzenden Minen.
func minenZahlen(g *MinensucherGame, mine []bool) []int {
	zahlen := make([]int, g.gesamt())
	for i := range zahlen {
		n := 0
		for _, nb := range minenNachbarn(i, g.Spalten, g.Reihen) {
			if mine[nb] {
				n++
			}
		}
		zahlen[i] = n
	}
	return zahlen
}

func minenFortschritt(p *MinensucherSpieler, mine []bool) int {
	n := 0
	for i := range p.Offen {
		if p.Offen[i] && i < len(mine) && !mine[i] {
			n++
		}
	}
	return n
}

// minenFeldErzeugen legt ein neues Minenfeld an und setzt beide Spielstände
// zurück. Aufgerufen genau einmal beim Eröffnen und einmal je neuer Runde.
func minenFeldErzeugen(g *MinensucherGame) {
	s, ok := minenStufeFuer(g.Stufe)
	if !ok {
		s = minenStufen["anfaenger"]
		g.Stufe = "anfaenger"
	}
	g.Spalten, g.Reihen, g.Minen = s.Spalten, s.Reihen, s.Minen
	gesamt := s.Spalten * s.Reihen
	perm := rand.Perm(gesamt)
	anzahl := s.Minen
	if anzahl > gesamt {
		anzahl = gesamt
	}
	g.MinenFelder = append([]int{}, perm[:anzahl]...)
	sort.Ints(g.MinenFelder)
	g.FeldID = randomCode()
	g.BombeFeld = -1
	g.BombeVon = ""
	g.Sieger = ""
	g.Ergebnis = ""
	g.Grund = ""
	g.bombeZeit = time.Time{}
	g.bombeFenster = false
	minenSpielerZuruecksetzen(g)
}

func minenSpielerZuruecksetzen(g *MinensucherGame) {
	gesamt := g.gesamt()
	for i := range g.Spieler {
		g.Spieler[i].Offen = make([]bool, gesamt)
		g.Spieler[i].Flaggen = make([]bool, gesamt)
		g.Spieler[i].Fortschritt = 0
		g.Spieler[i].Fertig = false
		g.Spieler[i].Bombe = false
	}
}

func minenSpielerIndex(g *MinensucherGame, id string) int {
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

// minenSicht kopiert den Stand für einen Spieler. Im Modus „Gegeneinander“
// sieht jeder nur die eigenen aufgedeckten und markierten Felder; Fortschritt,
// Fertig und Bombe des Gegners bleiben sichtbar.
func minenSicht(g *MinensucherGame, ich int) *MinensucherGame {
	if g == nil {
		return nil
	}
	c := *g
	c.MinenFelder = append([]int{}, g.MinenFelder...)
	c.Spieler = make([]MinensucherSpieler, len(g.Spieler))
	for i, p := range g.Spieler {
		cp := p
		if g.Variante == minenGemeinsam || i == ich {
			cp.Offen = append([]bool{}, p.Offen...)
			cp.Flaggen = append([]bool{}, p.Flaggen...)
		} else {
			cp.Offen = nil
			cp.Flaggen = nil
		}
		c.Spieler[i] = cp
	}
	return &c
}

// minenFensterPruefen schließt das 300-ms-Fenster nach dem ersten
// Bombentreffer: Ist es abgelaufen, gewinnt der andere Spieler.
func minenFensterPruefen(g *MinensucherGame, now time.Time) {
	if g == nil || g.Status != "active" || !g.bombeFenster {
		return
	}
	if now.Before(g.bombeZeit.Add(minenBombeFenster)) {
		return
	}
	loser := -1
	for i := range g.Spieler {
		if g.Spieler[i].Bombe {
			loser = i
			break
		}
	}
	g.bombeFenster = false
	if loser < 0 {
		return
	}
	if g.Variante != minenGegeneinander {
		return
	}
	sieger := 1 - loser
	if sieger < 0 || sieger >= len(g.Spieler) {
		return
	}
	g.Spieler[loser].Fertig = true
	g.Spieler[sieger].Fertig = true
	g.Status = "finished"
	g.Sieger = g.Spieler[sieger].ID
	g.Ergebnis = "sieg"
	g.Grund = "bombe"
	g.Note = g.Spieler[loser].Name + " hat eine Mine getroffen – " + g.Spieler[sieger].Name + " gewinnt."
}

// minenFlut deckt ein sicheres Feld auf; ist es leer, folgen die Nachbarn.
func minenFlut(p *MinensucherSpieler, feld int, mine []bool, zahlen []int, spalten, reihen int) {
	stos := []int{feld}
	for len(stos) > 0 {
		f := stos[len(stos)-1]
		stos = stos[:len(stos)-1]
		if f < 0 || f >= len(p.Offen) || p.Offen[f] || p.Flaggen[f] || mine[f] {
			continue
		}
		p.Offen[f] = true
		if zahlen[f] == 0 {
			for _, nb := range minenNachbarn(f, spalten, reihen) {
				if !p.Offen[nb] && !p.Flaggen[nb] && !mine[nb] {
					stos = append(stos, nb)
				}
			}
		}
	}
}

// minenGleichziehen hält die Spielstände im Modus „Gemeinsam“ gleich.
func minenGleichziehen(g *MinensucherGame, k int) {
	if g.Variante != minenGemeinsam {
		return
	}
	p := g.Spieler[k]
	for i := range g.Spieler {
		g.Spieler[i].Offen = append([]bool{}, p.Offen...)
		g.Spieler[i].Flaggen = append([]bool{}, p.Flaggen...)
		g.Spieler[i].Fortschritt = p.Fortschritt
	}
}

// minenBombe verbucht einen Minentreffer des Spielers k auf Feld feld.
func minenBombe(g *MinensucherGame, k, feld int) {
	now := time.Now()
	mine := minenMinen(g)
	p := &g.Spieler[k]
	if feld >= 0 && feld < len(p.Offen) {
		p.Offen[feld] = true
	}
	p.Fortschritt = minenFortschritt(p, mine)
	g.BombeFeld = feld
	if g.Variante == minenGemeinsam {
		if g.BombeVon == "" {
			g.BombeVon = g.Spieler[k].ID
		}
		minenGleichziehen(g, k)
		for i := range g.Spieler {
			g.Spieler[i].Bombe = true
			g.Spieler[i].Fertig = true
		}
		g.Status = "finished"
		g.Sieger = ""
		g.Ergebnis = "verloren"
		g.Grund = "bombe"
		g.Note = "Mine getroffen – gemeinsam verloren."
		g.bombeFenster = false
		g.bombeZeit = time.Time{}
		return
	}
	// Gegeneinander: Der erste Treffer öffnet das Fenster für den Gegner.
	p.Bombe = true
	p.Fertig = true
	if g.BombeVon == "" {
		g.BombeVon = p.ID
	}
	if !g.bombeFenster {
		g.bombeFenster = true
		g.bombeZeit = now
		g.Note = g.Spieler[k].Name + " hat eine Mine getroffen."
		return
	}
	// Zweiter Treffer im Fenster: Unentschieden.
	minenGleichziehen(g, k)
	for i := range g.Spieler {
		g.Spieler[i].Fertig = true
	}
	g.Status = "finished"
	g.Sieger = "draw"
	g.Ergebnis = "unentschieden"
	g.Grund = "gleichzeitig-bombe"
	g.Note = "Beide haben gleichzeitig eine Mine getroffen – unentschieden."
	g.bombeFenster = false
	g.bombeZeit = time.Time{}
}

func minenSieg(g *MinensucherGame, k int) {
	if g.Variante == minenGemeinsam {
		minenGleichziehen(g, k)
		for i := range g.Spieler {
			g.Spieler[i].Fertig = true
		}
		g.Status = "finished"
		g.Sieger = ""
		g.Ergebnis = "gewonnen"
		g.Grund = "alle-felder"
		g.Note = "Alle sicheren Felder aufgedeckt – gemeinsam gewonnen!"
		return
	}
	for i := range g.Spieler {
		g.Spieler[i].Fertig = true
	}
	g.Status = "finished"
	g.Sieger = g.Spieler[k].ID
	g.Ergebnis = "sieg"
	g.Grund = "alle-felder"
	g.Note = g.Spieler[k].Name + " hat alle sicheren Felder aufgedeckt und gewinnt."
	g.bombeFenster = false
	g.bombeZeit = time.Time{}
}

func minenZugPruefen(g *MinensucherGame, k, feld int) string {
	if g == nil || g.Status != "active" {
		return "Es läuft gerade keine aktive Partie."
	}
	if k < 0 || k >= len(g.Spieler) {
		return "Du gehörst nicht zu dieser Partie."
	}
	if g.Spieler[k].Fertig {
		return "Du bist in dieser Runde bereits fertig."
	}
	if feld < 0 || feld >= g.gesamt() {
		return "Dieses Feld gibt es nicht."
	}
	return ""
}

// minenOeffnen deckt ein Feld auf (Server entscheidet). "" heißt ausgeführt.
func minenOeffnen(g *MinensucherGame, k, feld int) (string, bool) {
	if text := minenZugPruefen(g, k, feld); text != "" {
		return text, false
	}
	p := &g.Spieler[k]
	if p.Offen[feld] {
		return "Dieses Feld ist schon offen.", false
	}
	if p.Flaggen[feld] {
		return "Dieses Feld ist markiert.", false
	}
	mine := minenMinen(g)
	zahlen := minenZahlen(g, mine)
	if mine[feld] {
		minenBombe(g, k, feld)
		return "", true
	}
	minenFlut(p, feld, mine, zahlen, g.Spalten, g.Reihen)
	p.Fortschritt = minenFortschritt(p, mine)
	if g.Variante == minenGemeinsam {
		minenGleichziehen(g, k)
	}
	if p.Fortschritt >= g.sicher() {
		minenSieg(g, k)
	}
	return "", true
}

// minenFlagge setzt oder nimmt eine Flagge.
func minenFlagge(g *MinensucherGame, k, feld int) (string, bool) {
	if text := minenZugPruefen(g, k, feld); text != "" {
		return text, false
	}
	p := &g.Spieler[k]
	if p.Offen[feld] {
		return "Dieses Feld ist schon offen.", false
	}
	p.Flaggen[feld] = !p.Flaggen[feld]
	if g.Variante == minenGemeinsam {
		minenGleichziehen(g, k)
	}
	return "", true
}

// minenNachbarnOeffnen deckt wie im Einzelspieler die Nachbarn eines Felds auf,
// wenn genug Flaggen gesetzt sind.
func minenNachbarnOeffnen(g *MinensucherGame, k, feld int) (string, bool) {
	if text := minenZugPruefen(g, k, feld); text != "" {
		return text, false
	}
	p := &g.Spieler[k]
	if !p.Offen[feld] {
		return "Das Feld ist noch nicht offen.", false
	}
	mine := minenMinen(g)
	zahlen := minenZahlen(g, mine)
	zahl := zahlen[feld]
	if zahl == 0 {
		return "Dieses Feld hat keine Zahl.", false
	}
	umfeld := minenNachbarn(feld, g.Spalten, g.Reihen)
	flaggen := 0
	for _, nb := range umfeld {
		if p.Flaggen[nb] {
			flaggen++
		}
	}
	if flaggen != zahl {
		return "Die Flaggen passen nicht zu dieser Zahl.", false
	}
	for _, nb := range umfeld {
		if p.Offen[nb] || p.Flaggen[nb] {
			continue
		}
		if mine[nb] {
			minenBombe(g, k, nb)
			return "", true
		}
		minenFlut(p, nb, mine, zahlen, g.Spalten, g.Reihen)
	}
	p.Fortschritt = minenFortschritt(p, mine)
	if g.Variante == minenGemeinsam {
		minenGleichziehen(g, k)
	}
	if p.Fortschritt >= g.sicher() {
		minenSieg(g, k)
	}
	return "", true
}

// --------------------------------------------------------------- Handler

func minensucherHandler(w http.ResponseWriter, r *http.Request) {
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
		if room.Minensucher != nil {
			minenFensterPruefen(room.Minensucher, time.Now())
		}
		ich := -1
		if room.Minensucher != nil {
			ich = minenSpielerIndex(room.Minensucher, id)
		}
		sicht := minenSicht(room.Minensucher, ich)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": sicht})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID       string `json:"id"`
		Variante string `json:"variante"`
		Stufe    string `json:"stufe"`
		Feld     int    `json:"feld"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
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
	if room.Minensucher != nil {
		minenFensterPruefen(room.Minensucher, time.Now())
	}

	switch action {
	case "create":
		if room.Minensucher != nil && room.Minensucher.Status != "finished" {
			fehler(http.StatusConflict, "In diesem Spielraum läuft bereits eine Minensucher-Partie.")
			return
		}
		variante := strings.ToLower(strings.TrimSpace(input.Variante))
		if variante == "" {
			variante = minenGemeinsam
		}
		if variante != minenGemeinsam && variante != minenGegeneinander {
			fehler(http.StatusBadRequest, "Bitte gemeinsam oder gegeneinander wählen.")
			return
		}
		stufe := strings.ToLower(strings.TrimSpace(input.Stufe))
		if stufe == "" {
			stufe = "anfaenger"
		}
		s, ok := minenStufeFuer(stufe)
		if !ok {
			fehler(http.StatusBadRequest, "Bitte anfaenger, fortgeschritten oder experte wählen.")
			return
		}
		g := &MinensucherGame{
			ID: randomCode(), HostID: input.ID, Status: "invited",
			Variante: variante, Stufe: stufe,
		}
		g.Spieler = []MinensucherSpieler{{ID: input.ID, Name: player.Name}}
		minenFeldErzeugen(g)
		g.Status = "invited"
		g.Note = player.Name + " eröffnet Minensucher – " + minenVarianteText(variante) + " (" + s.Name + ")."
		room.Minensucher = g
		room.addMessage(Message{
			Name: player.Name,
			Text: "eröffnet Minensucher – " + minenVarianteText(variante) + ".",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "join", "rejoin":
		g := room.Minensucher
		if g == nil || g.Status == "finished" || (action == "join" && g.Status != "invited") {
			fehler(http.StatusConflict, "Es läuft gerade keine offene Minensucher-Partie.")
			return
		}
		if minenSpielerIndex(g, input.ID) >= 0 {
			break
		}
		if len(g.Spieler) >= 2 {
			fehler(http.StatusConflict, "Diese Partie ist schon voll.")
			return
		}
		g.Spieler = append(g.Spieler, MinensucherSpieler{ID: input.ID, Name: player.Name})
		gesamt := g.gesamt()
		neu := &g.Spieler[len(g.Spieler)-1]
		neu.Offen = make([]bool, gesamt)
		neu.Flaggen = make([]bool, gesamt)
		if action == "join" {
			g.Note = player.Name + " spielt mit."
		} else {
			g.Note = player.Name + " ist wieder dabei."
		}

	case "start":
		g := room.Minensucher
		if g == nil || g.Status != "invited" {
			fehler(http.StatusConflict, "Es wartet keine Partie auf den Start.")
			return
		}
		if g.HostID != input.ID {
			fehler(http.StatusForbidden, "Nur der Gastgeber startet die Partie.")
			return
		}
		if len(g.Spieler) < 2 {
			fehler(http.StatusConflict, "Minensucher braucht zwei Spieler.")
			return
		}
		if len(g.MinenFelder) == 0 || g.gesamt() == 0 {
			minenFeldErzeugen(g)
		}
		minenSpielerZuruecksetzen(g)
		g.BombeFeld = -1
		g.BombeVon = ""
		g.Sieger = ""
		g.Ergebnis = ""
		g.Grund = ""
		g.bombeZeit = time.Time{}
		g.bombeFenster = false
		g.Status = "active"
		if g.Variante == minenGemeinsam {
			g.Note = "Los geht's – gemeinsam alle sicheren Felder aufdecken."
		} else {
			g.Note = "Los geht's – wer zuerst eine Mine trifft, verliert."
		}

	case "variante":
		g := room.Minensucher
		if g == nil {
			fehler(http.StatusConflict, "Hier läuft keine Minensucher-Partie.")
			return
		}
		if g.HostID != input.ID {
			fehler(http.StatusForbidden, "Nur der Gastgeber wählt die Variante.")
			return
		}
		if g.Status != "invited" {
			fehler(http.StatusConflict, "Die Variante lässt sich nur vor dem Start wechseln.")
			return
		}
		v := strings.ToLower(strings.TrimSpace(input.Variante))
		if v != minenGemeinsam && v != minenGegeneinander {
			fehler(http.StatusBadRequest, "Bitte gemeinsam oder gegeneinander wählen.")
			return
		}
		g.Variante = v
		g.Note = "Variante: " + minenVarianteText(v) + "."

	case "oeffnen":
		g := room.Minensucher
		if g == nil || g.Status != "active" {
			fehler(http.StatusConflict, "Es läuft gerade keine aktive Partie.")
			return
		}
		k := minenSpielerIndex(g, input.ID)
		if k < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		if text, gut := minenOeffnen(g, k, input.Feld); !gut {
			fehler(http.StatusConflict, text)
			return
		}

	case "flagge":
		g := room.Minensucher
		if g == nil || g.Status != "active" {
			fehler(http.StatusConflict, "Es läuft gerade keine aktive Partie.")
			return
		}
		k := minenSpielerIndex(g, input.ID)
		if k < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		if text, gut := minenFlagge(g, k, input.Feld); !gut {
			fehler(http.StatusConflict, text)
			return
		}

	case "nachbarn":
		g := room.Minensucher
		if g == nil || g.Status != "active" {
			fehler(http.StatusConflict, "Es läuft gerade keine aktive Partie.")
			return
		}
		k := minenSpielerIndex(g, input.ID)
		if k < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		if text, gut := minenNachbarnOeffnen(g, k, input.Feld); !gut {
			fehler(http.StatusConflict, text)
			return
		}

	case "reset":
		g := room.Minensucher
		if g == nil {
			fehler(http.StatusConflict, "Hier läuft keine Minensucher-Partie.")
			return
		}
		if g.Status == "invited" {
			fehler(http.StatusConflict, "Die Partie wurde noch nicht gestartet.")
			return
		}
		k := minenSpielerIndex(g, input.ID)
		if k < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		if len(g.Spieler) < 2 {
			fehler(http.StatusConflict, "Minensucher braucht zwei Spieler.")
			return
		}
		minenFeldErzeugen(g)
		g.Status = "active"
		g.Note = "Neue Runde – neues Feld."

	default:
		fehler(http.StatusBadRequest, "Unbekannte Aktion.")
		return
	}

	g := room.Minensucher
	ich := -1
	if g != nil {
		ich = minenSpielerIndex(g, input.ID)
	}
	sicht := minenSicht(g, ich)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": sicht})
}

// minensucherRaus nimmt einen Spieler vom Tisch (Verbindung weg oder
// verlassen). Bei einem Spiel zu zweit endet die Partie damit.
func minensucherRaus(g *MinensucherGame, id, name string) (bool, bool, int) {
	if g == nil {
		return false, false, 0
	}
	k := minenSpielerIndex(g, id)
	if k < 0 {
		return false, false, len(g.Spieler)
	}
	g.Spieler = append(g.Spieler[:k], g.Spieler[k+1:]...)
	g.bombeZeit = time.Time{}
	g.bombeFenster = false
	if len(g.Spieler) < 2 {
		return true, true, len(g.Spieler)
	}
	if g.HostID == id {
		g.HostID = g.Spieler[0].ID
	}
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Spieler)) + " Spielern weiter."
	return true, false, len(g.Spieler)
}

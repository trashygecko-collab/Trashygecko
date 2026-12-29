package main

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Schere, Stein, Papier: ein Duell mit genau zwei menschlichen Spielern.
// Beide wählen geheim, die Wahl bleibt bis zur Aufdeckung in WahlA/WahlB
// (json:"-") verborgen. Erst wenn beide gewählt haben, wird die Runde
// aufgelöst und das Ergebnis für beide sichtbar. Nach einer kurzen
// Ergebnisanzeige startet die nächste Runde automatisch; Gleichstände
// bringen keinen Punkt. Wer zuerst das Ziel erreicht, gewinnt die Partie.
const (
	sspAufdeckZeit = 3200 * time.Millisecond
	sspMaxSpieler  = 2
)

type sspVariante struct {
	Name string
	Ziel int
}

var sspVarianten = map[string]sspVariante{
	"b3":  {"Best of 3", 2},
	"b5":  {"Best of 5", 3},
	"b10": {"Best of 10", 5},
	"p10": {"Wer zuerst 10 Punkte erreicht", 10},
}

var sspWahlen = map[string]bool{"schere": true, "stein": true, "papier": true}

type SSPSpieler struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Punkte   int    `json:"punkte"`
	Gewaehlt bool   `json:"gewaehlt"`
}

type SSPErgebnis struct {
	Runde  int    `json:"runde"`
	WahlA  string `json:"wahlA"`
	WahlB  string `json:"wahlB"`
	Sieger string `json:"sieger"` // "a", "b" oder "unentschieden"
	Text   string `json:"text,omitempty"`
}

type SSPGame struct {
	ID           string       `json:"id"`
	HostID       string       `json:"hostId"`
	Status       string       `json:"status"` // invited, active, finished
	Variante     string       `json:"variante"`
	VarianteName string       `json:"varianteName"`
	Ziel         int          `json:"ziel"`
	Runde        int          `json:"runde"`
	Phase        string       `json:"phase"` // waehlen, aufgedeckt
	Spieler      []SSPSpieler `json:"spieler"`
	Ergebnis     *SSPErgebnis `json:"ergebnis,omitempty"`
	SiegerID     string       `json:"siegerId,omitempty"`
	Note         string       `json:"note,omitempty"`
	// DeineWahl ist transient und wird je Abruf nur für den eigenen Sitz
	// gesetzt (niemals für den Gegner vor der Aufdeckung).
	DeineWahl     string    `json:"deineWahl,omitempty"`
	WahlA         string    `json:"-"`
	WahlB         string    `json:"-"`
	AufgedecktBis time.Time `json:"-"`
}

func sspNeuesSpiel(hostID, hostName, variante, id string) *SSPGame {
	v, ok := sspVarianten[variante]
	if !ok {
		variante = "b3"
		v = sspVarianten[variante]
	}
	return &SSPGame{
		ID: id, HostID: hostID, Status: "invited",
		Variante: variante, VarianteName: v.Name, Ziel: v.Ziel,
		Runde:   1,
		Phase:   "waehlen",
		Spieler: []SSPSpieler{{ID: hostID, Name: hostName}},
	}
}

func (g *SSPGame) sspSitz(id string) int {
	for i := range g.Spieler {
		if g.Spieler[i].ID == id {
			return i
		}
	}
	return -1
}

func sspSitz(g *SSPGame, id string) int {
	if g == nil {
		return -1
	}
	return g.sspSitz(id)
}

func sspIDs(g *SSPGame) []string {
	if g == nil {
		return nil
	}
	ids := make([]string, 0, len(g.Spieler))
	for _, s := range g.Spieler {
		ids = append(ids, s.ID)
	}
	return ids
}

// sspGewinner liefert "a", "b" oder "unentschieden".
func sspGewinner(a, b string) string {
	if a == b {
		return "unentschieden"
	}
	switch a {
	case "schere":
		if b == "papier" {
			return "a"
		}
	case "papier":
		if b == "stein" {
			return "a"
		}
	case "stein":
		if b == "schere" {
			return "a"
		}
	}
	return "b"
}

func cloneSSP(g *SSPGame) *SSPGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Spieler = append([]SSPSpieler(nil), g.Spieler...)
	if g.Ergebnis != nil {
		e := *g.Ergebnis
		c.Ergebnis = &e
	}
	c.DeineWahl = ""
	return &c
}

// sspSicht liefert den Stand so, wie ihn dieser Spieler sehen darf.
func sspSicht(g *SSPGame, id string) *SSPGame {
	c := cloneSSP(g)
	if c == nil {
		return nil
	}
	if sitz := c.sspSitz(id); sitz >= 0 {
		if sitz == 0 {
			c.DeineWahl = c.WahlA
		} else {
			c.DeineWahl = c.WahlB
		}
	}
	return c
}

// sspFortschritt startet die nächste Runde, sobald die Ergebnisanzeige lang
// genug stand. Muss unter mu laufen.
func sspFortschritt(g *SSPGame, jetzt time.Time) {
	if g == nil || g.Status != "active" || g.Phase != "aufgedeckt" {
		return
	}
	if jetzt.Before(g.AufgedecktBis) {
		return
	}
	g.Runde++
	g.Phase = "waehlen"
	g.WahlA, g.WahlB = "", ""
	g.Ergebnis = nil
	g.DeineWahl = ""
	g.AufgedecktBis = time.Time{}
	for i := range g.Spieler {
		g.Spieler[i].Gewaehlt = false
	}
	g.Note = "Runde " + strconv.Itoa(g.Runde) + " – wählt geheim."
}

// sspAufloesen wertet die Runde aus, sobald beide gewählt haben.
func (g *SSPGame) sspAufloesen(jetzt time.Time) {
	s := sspGewinner(g.WahlA, g.WahlB)
	text := "Unentschieden – niemand bekommt einen Punkt."
	switch s {
	case "a":
		g.Spieler[0].Punkte++
		text = g.Spieler[0].Name + " gewinnt die Runde."
	case "b":
		g.Spieler[1].Punkte++
		text = g.Spieler[1].Name + " gewinnt die Runde."
	}
	g.Phase = "aufgedeckt"
	g.AufgedecktBis = jetzt.Add(sspAufdeckZeit)
	g.Ergebnis = &SSPErgebnis{Runde: g.Runde, WahlA: g.WahlA, WahlB: g.WahlB, Sieger: s, Text: text}
	g.Note = text
	if s == "a" || s == "b" {
		sieger := 0
		if s == "b" {
			sieger = 1
		}
		if g.Spieler[sieger].Punkte >= g.Ziel {
			g.Status = "finished"
			g.SiegerID = g.Spieler[sieger].ID
			g.Note = text + " " + g.Spieler[sieger].Name + " gewinnt die Partie " +
				strconv.Itoa(g.Spieler[0].Punkte) + ":" + strconv.Itoa(g.Spieler[1].Punkte) + "."
		}
	}
}

// sspWaehlen prüft und setzt die geheime Wahl eines Spielers.
func sspWaehlen(g *SSPGame, id, wahl string) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	sitz := g.sspSitz(id)
	if sitz < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Phase != "waehlen" {
		return http.StatusConflict, "Die Runde ist schon aufgedeckt."
	}
	wahl = strings.ToLower(strings.TrimSpace(wahl))
	if !sspWahlen[wahl] {
		return http.StatusBadRequest, "Bitte Schere, Stein oder Papier wählen."
	}
	if sitz == 0 && g.WahlA != "" || sitz == 1 && g.WahlB != "" {
		return http.StatusConflict, "Du hast diese Runde schon gewählt."
	}
	if sitz == 0 {
		g.WahlA = wahl
	} else {
		g.WahlB = wahl
	}
	g.Spieler[sitz].Gewaehlt = true
	g.Note = g.Spieler[sitz].Name + " hat gewählt."
	if g.WahlA != "" && g.WahlB != "" {
		g.sspAufloesen(time.Now())
	}
	return 0, ""
}

func (g *SSPGame) sspStarten() (int, string) {
	if g == nil || g.Status != "invited" {
		return http.StatusConflict, "Es gibt keine offene Runde."
	}
	if len(g.Spieler) < sspMaxSpieler {
		return http.StatusConflict, "Schere, Stein, Papier braucht genau zwei Spieler."
	}
	if len(g.Spieler) > sspMaxSpieler {
		return http.StatusConflict, "Schere, Stein, Papier braucht genau zwei Spieler."
	}
	g.Status = "active"
	g.Runde = 1
	g.Phase = "waehlen"
	g.WahlA, g.WahlB = "", ""
	g.Ergebnis = nil
	g.SiegerID = ""
	g.AufgedecktBis = time.Time{}
	for i := range g.Spieler {
		g.Spieler[i].Punkte = 0
		g.Spieler[i].Gewaehlt = false
	}
	g.Note = "Runde 1 – wählt geheim."
	return 0, ""
}

func (g *SSPGame) sspRevanche(id string) (int, string) {
	if g == nil || g.Status != "finished" {
		return http.StatusConflict, "Eine Revanche ist erst nach Spielende möglich."
	}
	if g.sspSitz(id) < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	g.Status = "active"
	g.Runde = 1
	g.Phase = "waehlen"
	g.WahlA, g.WahlB = "", ""
	g.Ergebnis = nil
	g.SiegerID = ""
	g.AufgedecktBis = time.Time{}
	for i := range g.Spieler {
		g.Spieler[i].Punkte = 0
		g.Spieler[i].Gewaehlt = false
	}
	g.Note = "Revanche! Runde 1 – wählt geheim."
	return 0, ""
}

func sspHandler(w http.ResponseWriter, r *http.Request) {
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
		if room.SSP != nil && room.SSP.sspSitz(id) < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		sspFortschritt(room.SSP, time.Now())
		game := sspSicht(room.SSP, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID       string `json:"id"`
		Variante string `json:"variante"`
		Wahl     string `json:"wahl"`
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
	fail := func(text string, status int) {
		mu.Unlock()
		http.Error(w, text, status)
	}

	sspFortschritt(room.SSP, time.Now())

	switch action {
	case "create":
		variante := strings.ToLower(strings.TrimSpace(input.Variante))
		if variante == "" {
			variante = "b3"
		}
		if _, da := sspVarianten[variante]; !da {
			fail("Variante muss b3, b5, b10 oder p10 sein.", http.StatusBadRequest)
			return
		}
		if room.SSP != nil && !room.gameSlotFree(room.SSP.Status, sspIDs(room.SSP)...) {
			fail("In diesem Spielraum läuft bereits eine Schere-Stein-Papier-Partie.", http.StatusConflict)
			return
		}
		room.SSP = sspNeuesSpiel(input.ID, player.Name, variante, randomCode())
		room.SSP.Note = player.Name + " eröffnet Schere, Stein, Papier (" + room.SSP.VarianteName + ")."

	case "join":
		g := room.SSP
		if g == nil || g.Status != "invited" {
			fail("Es gibt keinen offenen Tisch.", http.StatusConflict)
			return
		}
		if g.sspSitz(input.ID) >= 0 {
			break
		}
		if len(g.Spieler) >= sspMaxSpieler {
			fail("Schere, Stein, Papier ist ein Duell – der Tisch ist voll.", http.StatusConflict)
			return
		}
		g.Spieler = append(g.Spieler, SSPSpieler{ID: input.ID, Name: player.Name})
		g.Note = player.Name + " sitzt mit am Tisch."

	case "start":
		g := room.SSP
		if g == nil || g.Status != "invited" {
			fail("Es gibt keine offene Runde.", http.StatusConflict)
			return
		}
		if g.sspSitz(input.ID) < 0 {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.HostID != input.ID {
			fail("Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		if status, text := g.sspStarten(); status != 0 {
			fail(text, status)
			return
		}

	case "waehlen":
		if status, text := sspWaehlen(room.SSP, input.ID, input.Wahl); status != 0 {
			fail(text, status)
			return
		}

	case "reset":
		if status, text := room.SSP.sspRevanche(input.ID); status != 0 {
			fail(text, status)
			return
		}

	default:
		fail("Unbekannte Schere-Stein-Papier-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	result := sspSicht(room.SSP, input.ID)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

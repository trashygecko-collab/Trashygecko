package main

// 15-Puzzle im Spielraum: ein gemeinsames Schiebepuzzle für zwei Spieler.
//
// Der Server erzeugt das gemischte Brett beim Eröffnen und bei jedem neuen
// Puzzle selbst – durch echte Züge aus der gelösten Stellung, damit jede
// Aufgabe lösbar bleibt. Beide Spieler sehen und verändern genau dasselbe
// Brett: Es gibt keinen festen Spielerwechsel und keine Zugreihenfolge. Jeder
// gültige Zug wird unter dem Raum-Mutex geprüft und sofort für beide gültig;
// ungültige Züge (nicht angrenzend, Loch, fremder Platz, beendete Runde)
// werden abgewiesen. Der Zähler, der zuletzt ziehende Spieler und die Revision
// liegen im gemeinsamen Stand.

import (
	"encoding/json"
	"fmt"
	"io"
	"math/rand"
	"net/http"
	"strings"
	"time"
)

const puzzle15MaxBodyBytes = 32 << 10

var puzzle15Stufen = map[string]int{
	"drei":  3,
	"vier":  4,
	"fuenf": 5,
}

type Puzzle15Spieler struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type Puzzle15Game struct {
	ID          string            `json:"id"`
	FeldID      string            `json:"feldId"`
	HostID      string            `json:"hostId"`
	Status      string            `json:"status"` // invited, active, finished
	Stufe       string            `json:"stufe"`
	N           int               `json:"n"`
	Feld        []int             `json:"feld"`
	Zuege       int               `json:"zuege"`
	Rev         int               `json:"rev"`
	Spieler     []Puzzle15Spieler `json:"spieler"`
	LetzterID   string            `json:"letzterId,omitempty"`
	LetzterName string            `json:"letzterName,omitempty"`
	LetzterWert int               `json:"letzterWert,omitempty"`
	LetzterFeld int               `json:"letzterFeld"`
	LetzterZug  int               `json:"letzterZug"`
	Geloest     bool              `json:"geloest"`
	Ergebnis    string            `json:"ergebnis,omitempty"`
	Grund       string            `json:"grund,omitempty"`
	Text        string            `json:"text,omitempty"`
	Note        string            `json:"note,omitempty"`
}

func puzzle15StufeName(stufe string) string {
	switch stufe {
	case "drei":
		return "3 × 3"
	case "fuenf":
		return "5 × 5"
	default:
		return "4 × 4"
	}
}

// puzzle15Geloest prüft die Zielstellung: 1 bis n²-1 der Reihe nach, Loch
// unten rechts.
func puzzle15Geloest(feld []int, n int) bool {
	if n < 2 || len(feld) != n*n {
		return false
	}
	for i := 0; i < n*n-1; i++ {
		if feld[i] != i+1 {
			return false
		}
	}
	return feld[n*n-1] == 0
}

// puzzle15Mischen mischt durch echte, regelgerechte Züge. Damit bleibt jedes
// erzeugte Puzzle lösbar, ohne dass der Client mischen müsste.
func puzzle15Mischen(n int) []int {
	for {
		feld := make([]int, n*n)
		for i := 0; i < n*n-1; i++ {
			feld[i] = i + 1
		}
		loch := n*n - 1
		letzte := -1
		for i := 0; i < n*n*14; i++ {
			zeile, spalte := loch/n, loch%n
			moeglich := make([]int, 0, 4)
			if zeile > 0 {
				moeglich = append(moeglich, loch-n)
			}
			if zeile < n-1 {
				moeglich = append(moeglich, loch+n)
			}
			if spalte > 0 {
				moeglich = append(moeglich, loch-1)
			}
			if spalte < n-1 {
				moeglich = append(moeglich, loch+1)
			}
			auswahl := make([]int, 0, len(moeglich))
			for _, k := range moeglich {
				if k != letzte {
					auswahl = append(auswahl, k)
				}
			}
			if len(auswahl) == 0 {
				auswahl = moeglich
			}
			ziel := auswahl[rand.Intn(len(auswahl))]
			feld[loch], feld[ziel] = feld[ziel], feld[loch]
			letzte = loch
			loch = ziel
		}
		if !puzzle15Geloest(feld, n) {
			return feld
		}
	}
}

// puzzle15Neu legt ein frisches, gemischtes Puzzle für die gewählte Größe an.
// Status und Spielerliste bleiben unangetastet.
func puzzle15Neu(g *Puzzle15Game) {
	n, ok := puzzle15Stufen[g.Stufe]
	if !ok {
		g.Stufe = "vier"
		n = 4
	}
	g.N = n
	g.Feld = puzzle15Mischen(n)
	g.FeldID = randomCode()
	g.Zuege = 0
	g.Geloest = false
	g.Ergebnis = ""
	g.Grund = ""
	g.Text = ""
	g.LetzterID = ""
	g.LetzterName = ""
	g.LetzterWert = 0
	g.LetzterFeld = -1
	g.LetzterZug = 0
}

func puzzle15SpielerIndex(g *Puzzle15Game, id string) int {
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

// puzzle15Sicht kopiert den Stand, damit die Antwort außerhalb des Mutex
// sicher kodiert werden kann.
func puzzle15Sicht(g *Puzzle15Game) *Puzzle15Game {
	if g == nil {
		return nil
	}
	c := *g
	c.Feld = append([]int(nil), g.Feld...)
	c.Spieler = append([]Puzzle15Spieler(nil), g.Spieler...)
	return &c
}

func puzzle15Abstand(a, b int) int {
	if a < b {
		return b - a
	}
	return a - b
}

// puzzle15Schieben prüft und vollzieht einen Zug. Ein leerer Fehlertext heißt:
// Der Zug ist angenommen. Die Prüfung läuft unter dem Raum-Mutex, deshalb
// können sich zwei gleichzeitige Züge nicht gegenseitig überschreiben: Der
// zweite wird am inzwischen veränderten Brett geprüft und notfalls abgewiesen.
func puzzle15Schieben(g *Puzzle15Game, spieler Puzzle15Spieler, feld int) (string, bool) {
	if g == nil || g.Status != "active" {
		return "Es läuft gerade kein aktives Puzzle.", false
	}
	if feld < 0 || feld >= len(g.Feld) || len(g.Feld) != g.N*g.N {
		return "Dieses Feld gibt es nicht.", false
	}
	loch := -1
	for i, wert := range g.Feld {
		if wert == 0 {
			loch = i
			break
		}
	}
	if loch < 0 {
		return "Das Loch fehlt auf dem Brett.", false
	}
	if feld == loch {
		return "Auf dem Loch liegt keine Platte.", false
	}
	z, s := feld/g.N, feld%g.N
	lz, ls := loch/g.N, loch%g.N
	if puzzle15Abstand(z, lz)+puzzle15Abstand(s, ls) != 1 {
		return "Diese Platte liegt nicht neben dem Loch.", false
	}
	wert := g.Feld[feld]
	g.Feld[loch] = wert
	g.Feld[feld] = 0
	g.Zuege++
	g.LetzterID = spieler.ID
	g.LetzterName = spieler.Name
	g.LetzterWert = wert
	g.LetzterFeld = loch
	g.LetzterZug = g.Zuege
	g.Rev++
	if puzzle15Geloest(g.Feld, g.N) {
		g.Status = "finished"
		g.Geloest = true
		g.Ergebnis = "geloest"
		g.Grund = "alle-platten"
		g.Text = fmt.Sprintf("Gemeinsam gelöst in %d Zügen!", g.Zuege)
	}
	return "", true
}

// --------------------------------------------------------------- Handler

func puzzle15Handler(w http.ResponseWriter, r *http.Request) {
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
		sicht := puzzle15Sicht(room.Puzzle15)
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
		Stufe string `json:"stufe"`
		Feld  *int   `json:"feld"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, puzzle15MaxBodyBytes))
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
		if room.Puzzle15 != nil && room.Puzzle15.Status != "finished" {
			fehler(http.StatusConflict, "In diesem Spielraum läuft bereits eine 15-Puzzle-Partie.")
			return
		}
		stufe := strings.ToLower(strings.TrimSpace(input.Stufe))
		if stufe == "" {
			stufe = "vier"
		}
		if _, ok := puzzle15Stufen[stufe]; !ok {
			fehler(http.StatusBadRequest, "Bitte drei, vier oder fuenf wählen.")
			return
		}
		g := &Puzzle15Game{
			ID: randomCode(), HostID: input.ID, Status: "invited", Stufe: stufe,
			LetzterFeld: -1,
		}
		g.Spieler = []Puzzle15Spieler{{ID: input.ID, Name: player.Name}}
		puzzle15Neu(g)
		g.Rev = 1
		g.Note = player.Name + " eröffnet 15-Puzzle (" + puzzle15StufeName(stufe) + ")."
		room.Puzzle15 = g
		room.addMessage(Message{
			Name: player.Name,
			Text: "eröffnet 15-Puzzle (" + puzzle15StufeName(stufe) + ").",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "join", "rejoin":
		g := room.Puzzle15
		if g == nil {
			fehler(http.StatusConflict, "Es läuft gerade keine offene 15-Puzzle-Partie.")
			return
		}
		if idx := puzzle15SpielerIndex(g, input.ID); idx >= 0 {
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
		g.Spieler = append(g.Spieler, Puzzle15Spieler{ID: input.ID, Name: player.Name})
		if action == "join" {
			g.Note = player.Name + " spielt mit."
		} else {
			g.Note = player.Name + " ist wieder dabei."
		}
		g.Rev++

	case "stufe":
		g := room.Puzzle15
		if g == nil {
			fehler(http.StatusConflict, "Hier läuft keine 15-Puzzle-Partie.")
			return
		}
		if g.HostID != input.ID {
			fehler(http.StatusForbidden, "Nur der Gastgeber wählt die Größe.")
			return
		}
		if g.Status != "invited" {
			fehler(http.StatusConflict, "Die Größe lässt sich nur vor dem Start wechseln.")
			return
		}
		stufe := strings.ToLower(strings.TrimSpace(input.Stufe))
		if _, ok := puzzle15Stufen[stufe]; !ok {
			fehler(http.StatusBadRequest, "Bitte drei, vier oder fuenf wählen.")
			return
		}
		g.Stufe = stufe
		puzzle15Neu(g)
		g.Rev++
		g.Note = "Größe: " + puzzle15StufeName(stufe) + "."

	case "start":
		g := room.Puzzle15
		if g == nil || g.Status != "invited" {
			fehler(http.StatusConflict, "Es wartet keine Partie auf den Start.")
			return
		}
		if g.HostID != input.ID {
			fehler(http.StatusForbidden, "Nur der Gastgeber startet die Partie.")
			return
		}
		if len(g.Spieler) < 2 {
			fehler(http.StatusConflict, "15-Puzzle braucht zwei Spieler.")
			return
		}
		puzzle15Neu(g)
		g.Status = "active"
		g.Rev++
		g.Note = "Los geht's – schiebt die Platten gemeinsam an ihren Platz."

	case "schieben":
		g := room.Puzzle15
		if g == nil || g.Status != "active" {
			fehler(http.StatusConflict, "Es läuft gerade kein aktives Puzzle.")
			return
		}
		k := puzzle15SpielerIndex(g, input.ID)
		if k < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		if input.Feld == nil {
			fehler(http.StatusBadRequest, "Feld fehlt.")
			return
		}
		if text, gut := puzzle15Schieben(g, g.Spieler[k], *input.Feld); !gut {
			fehler(http.StatusConflict, text)
			return
		}

	case "neu":
		g := room.Puzzle15
		if g == nil {
			fehler(http.StatusConflict, "Hier läuft keine 15-Puzzle-Partie.")
			return
		}
		if puzzle15SpielerIndex(g, input.ID) < 0 {
			fehler(http.StatusForbidden, "Du gehörst nicht zu dieser Partie.")
			return
		}
		if g.Status != "active" && g.Status != "finished" {
			fehler(http.StatusConflict, "Die Partie wurde noch nicht gestartet.")
			return
		}
		puzzle15Neu(g)
		g.Status = "active"
		g.Rev++
		g.Note = "Neues Puzzle – " + puzzle15StufeName(g.Stufe) + "."

	default:
		fehler(http.StatusBadRequest, "Unbekannte Aktion.")
		return
	}

	sicht := puzzle15Sicht(room.Puzzle15)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": sicht})
}

// puzzle15Raus nimmt einen Spieler vom Tisch (Verbindung weg oder
// verlassen). Bei einem Spiel zu zweit endet die Partie damit; der Stand
// bleibt bis dahin im Raum liegen und wird bei kurzer Unterbrechung über die
// vorhandene Platzerwiederherstellung weitergeführt.
func puzzle15Raus(g *Puzzle15Game, id, name string) (bool, bool, int) {
	if g == nil {
		return false, false, 0
	}
	k := puzzle15SpielerIndex(g, id)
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

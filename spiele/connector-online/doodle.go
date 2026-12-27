package main

import (
	"encoding/json"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

// Doodle Jump: ein Höhenrennen. Jeder Spieler hüpft auf seinem Gerät; der
// Server hält nur die gemeldete Höhe und die Punkte. Damit ist die Partie
// jederzeit wiederaufnehmbar: Nach einem Neuladen schickt der Server die
// bisherige Höhe, das Spiel zählt von dort weiter. Die Physik, Plattformen
// und Bots liegen im Spiel selbst (Schnittstelle 2.0) – der Connector
// übernimmt nur Raum, Identität, Transport und Stil.
const doodleMaxSpieler = 6

const (
	doodleMaxHoehe           = 100000
	doodleMaxMeterProSekunde = 45
	doodleStartToleranz      = 200
	doodlePunkteToleranz     = 10000
)

type DoodleSpieler struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Hoehe  int    `json:"hoehe"`
	Punkte int    `json:"punkte"`
	Fertig bool   `json:"fertig"`
}

type DoodleGame struct {
	ID        string          `json:"id"`
	HostID    string          `json:"hostId"`
	Status    string          `json:"status"` // invited, spiel, ende
	Runde     int             `json:"runde"`  // zählt jeden Rennstart; der Client erkennt daran ein neues Rennen
	Spieler   []DoodleSpieler `json:"spieler"`
	Sieger    []string        `json:"sieger"`
	Note      string          `json:"note,omitempty"`
	Gestartet time.Time       `json:"-"`
}

func doodleNeu(id, hostID, hostName string) *DoodleGame {
	return &DoodleGame{
		ID: id, HostID: hostID, Status: "invited",
		Spieler: []DoodleSpieler{{ID: hostID, Name: hostName}},
		Note:    hostName + " eröffnet ein Doodle-Jump-Rennen. Höchstens " + strconv.Itoa(doodleMaxSpieler) + " Springer.",
	}
}

func (g *DoodleGame) doodleSitz(id string) int {
	for i := range g.Spieler {
		if g.Spieler[i].ID == id {
			return i
		}
	}
	return -1
}

func (g *DoodleGame) doodleAlleFertig() bool {
	for _, s := range g.Spieler {
		if !s.Fertig {
			return false
		}
	}
	return len(g.Spieler) > 0
}

// doodleGrenze ist die großzügige Obergrenze für eine glaubwürdige
// Höhenmeldung. Sie wächst mit der Zeit seit dem Start; die echte Physik
// kennt der Connector nicht. So fallen sofortige Fantasiewerte auf, ohne
// lange, ehrliche Läufe oder Verbindungsunterbrechungen abzulehnen.
func (g *DoodleGame) doodleGrenze(jetzt time.Time) int {
	start := g.Gestartet
	if start.IsZero() {
		start = jetzt
	}
	sekunden := jetzt.Sub(start).Seconds()
	if sekunden < 0 {
		sekunden = 0
	}
	return doodleStartToleranz + int(sekunden*doodleMaxMeterProSekunde)
}

func (g *DoodleGame) doodlePlausibel(hoehe, punkte int, jetzt time.Time) bool {
	if hoehe < 0 || punkte < 0 || hoehe > doodleMaxHoehe || punkte > doodleMaxHoehe {
		return false
	}
	grenze := g.doodleGrenze(jetzt)
	return hoehe <= grenze && punkte <= grenze+doodlePunkteToleranz
}

// doodleAbschluss setzt die Sieger: die größte gemeldete Höhe, bei Gleichstand
// alle mit dieser Höhe.
func (g *DoodleGame) doodleAbschluss() {
	g.Status = "ende"
	best := 0
	for _, s := range g.Spieler {
		if s.Hoehe > best {
			best = s.Hoehe
		}
	}
	g.Sieger = g.Sieger[:0]
	for _, s := range g.Spieler {
		if s.Hoehe == best {
			g.Sieger = append(g.Sieger, s.Name)
		}
	}
	if len(g.Sieger) == 1 {
		g.Note = g.Sieger[0] + " gewinnt das Höhenrennen mit " + strconv.Itoa(best) + " m."
	} else if len(g.Sieger) > 1 {
		g.Note = "Gleichstand bei " + strconv.Itoa(best) + " m: " + strings.Join(g.Sieger, ", ") + "."
	}
}

// doodleSicht gibt jedem Spieler den ganzen Stand (Höhen sind öffentlich) und
// markiert den eigenen Platz.
func doodleSicht(g *DoodleGame, ich string) map[string]any {
	if g == nil {
		return map[string]any{"game": nil}
	}
	reihenfolge := make([]int, len(g.Spieler))
	for i := range reihenfolge {
		reihenfolge[i] = i
	}
	sort.SliceStable(reihenfolge, func(a, b int) bool {
		return g.Spieler[reihenfolge[a]].Hoehe > g.Spieler[reihenfolge[b]].Hoehe
	})
	platz := make(map[int]int, len(g.Spieler))
	for p, i := range reihenfolge {
		platz[i] = p + 1
	}
	spieler := make([]map[string]any, 0, len(g.Spieler))
	for i, s := range g.Spieler {
		spieler = append(spieler, map[string]any{
			"id": s.ID, "name": s.Name, "hoehe": s.Hoehe,
			"punkte": s.Punkte, "fertig": s.Fertig, "platz": platz[i],
			"ich": s.ID == ich,
		})
	}
	return map[string]any{
		"id": g.ID, "hostId": g.HostID, "status": g.Status, "runde": g.Runde,
		"note": g.Note, "sieger": g.Sieger, "spieler": spieler, "ich": ich,
	}
}

func cloneDoodle(g *DoodleGame) *DoodleGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Spieler = append([]DoodleSpieler(nil), g.Spieler...)
	c.Sieger = append([]string(nil), g.Sieger...)
	return &c
}

func doodleHandler(w http.ResponseWriter, r *http.Request) {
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
		game := cloneDoodle(room.Doodle)
		mu.Unlock()
		if game == nil {
			jsonResponse(w, map[string]any{"game": nil})
			return
		}
		jsonResponse(w, map[string]any{"game": doodleSicht(game, id)})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID     string `json:"id"`
		Hoehe  int    `json:"hoehe"`
		Punkte int    `json:"punkte"`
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

	switch action {
	case "create":
		if room.Doodle != nil && room.Doodle.Status != "ende" {
			fail("In diesem Spielraum läuft bereits ein Doodle-Jump-Rennen.", http.StatusConflict)
			return
		}
		room.Doodle = doodleNeu(randomCode(), input.ID, player.Name)
	case "join":
		g := room.Doodle
		if g == nil {
			// Wer das Spiel im Raum öffnet, während kein Tisch steht, eröffnet
			// einen. So funktioniert der Einstieg auch über die Kachel.
			room.Doodle = doodleNeu(randomCode(), input.ID, player.Name)
			break
		}
		if g.Status != "invited" {
			fail("Es gibt keine offene Runde.", http.StatusConflict)
			return
		}
		if g.doodleSitz(input.ID) >= 0 {
			g.Spieler[g.doodleSitz(input.ID)].Name = player.Name
			break
		}
		if len(g.Spieler) >= doodleMaxSpieler {
			fail("Der Tisch ist voll (höchstens "+strconv.Itoa(doodleMaxSpieler)+" Springer).", http.StatusConflict)
			return
		}
		g.Spieler = append(g.Spieler, DoodleSpieler{ID: input.ID, Name: player.Name})
		if len(g.Spieler) >= 2 {
			g.Note = player.Name + " steigt ein – " + strconv.Itoa(len(g.Spieler)) + " Springer."
		}
	case "start":
		g := room.Doodle
		if g == nil || g.Status != "invited" {
			fail("Es gibt keine offene Runde.", http.StatusConflict)
			return
		}
		if g.doodleSitz(input.ID) < 0 {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.HostID != input.ID {
			fail("Nur der Gastgeber startet das Rennen.", http.StatusForbidden)
			return
		}
		if len(g.Spieler) < 2 {
			fail("Mindestens zwei Springer müssen mitspielen.", http.StatusConflict)
			return
		}
		g.Status = "spiel"
		g.Runde++
		g.Gestartet = time.Now()
		g.Sieger = nil
		g.Note = "Das Rennen läuft – wer kommt am höchsten?"
		for i := range g.Spieler {
			g.Spieler[i].Hoehe = 0
			g.Spieler[i].Punkte = 0
			g.Spieler[i].Fertig = false
		}
	case "hoehe":
		g := room.Doodle
		if g == nil || g.Status != "spiel" {
			fail("Gerade läuft kein Rennen.", http.StatusConflict)
			return
		}
		sitz := g.doodleSitz(input.ID)
		if sitz < 0 {
			fail("Du spielst nicht mit.", http.StatusForbidden)
			return
		}
		if !g.doodlePlausibel(input.Hoehe, input.Punkte, time.Now()) {
			fail("Unplausible Höhe.", http.StatusBadRequest)
			return
		}
		if input.Hoehe > g.Spieler[sitz].Hoehe {
			g.Spieler[sitz].Hoehe = input.Hoehe
		}
		if input.Punkte > g.Spieler[sitz].Punkte {
			g.Spieler[sitz].Punkte = input.Punkte
		}
	case "ende":
		g := room.Doodle
		if g == nil || g.Status != "spiel" {
			// Ein wiederholtes Ende nach dem Abschluss ist kein Fehler: Die
			// erste Antwort kann unterwegs verloren gegangen sein.
			if g != nil && g.Status == "ende" {
				if sitz := g.doodleSitz(input.ID); sitz >= 0 && g.Spieler[sitz].Fertig {
					break
				}
			}
			fail("Gerade läuft kein Rennen.", http.StatusConflict)
			return
		}
		sitz := g.doodleSitz(input.ID)
		if sitz < 0 {
			fail("Du spielst nicht mit.", http.StatusForbidden)
			return
		}
		if !g.doodlePlausibel(input.Hoehe, input.Punkte, time.Now()) {
			fail("Unplausible Höhe.", http.StatusBadRequest)
			return
		}
		if input.Hoehe > g.Spieler[sitz].Hoehe {
			g.Spieler[sitz].Hoehe = input.Hoehe
		}
		if input.Punkte > g.Spieler[sitz].Punkte {
			g.Spieler[sitz].Punkte = input.Punkte
		}
		g.Spieler[sitz].Fertig = true
		g.Note = g.Spieler[sitz].Name + " ist bei " + strconv.Itoa(g.Spieler[sitz].Hoehe) + " m gelandet."
		if g.doodleAlleFertig() {
			g.doodleAbschluss()
		}
	case "reset":
		if room.Doodle != nil && room.Doodle.HostID != input.ID {
			fail("Nur der Gastgeber kann die Runde schließen.", http.StatusForbidden)
			return
		}
		room.Doodle = nil
	default:
		fail("Unbekannte Aktion.", http.StatusBadRequest)
		return
	}
	room.LastActive = time.Now()
	game := cloneDoodle(room.Doodle)
	mu.Unlock()
	if game == nil {
		jsonResponse(w, map[string]any{"game": nil})
		return
	}
	jsonResponse(w, map[string]any{"game": doodleSicht(game, input.ID)})
}

// doodleRemoveSeat nimmt einen Spieler aus dem Rennen (Verlassen/Abbruch).
func doodleRemoveSeat(g *DoodleGame, id, name string) (bool, bool, int) {
	sitz := g.doodleSitz(id)
	if sitz < 0 {
		return false, false, len(g.Spieler)
	}
	g.Spieler = append(g.Spieler[:sitz], g.Spieler[sitz+1:]...)
	if len(g.Spieler) < 2 {
		return true, true, len(g.Spieler)
	}
	if g.HostID == id {
		g.HostID = g.Spieler[0].ID
	}
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Spieler)) + " Springern weiter."
	if g.Status == "spiel" && g.doodleAlleFertig() {
		g.doodleAbschluss()
	}
	return true, false, len(g.Spieler)
}

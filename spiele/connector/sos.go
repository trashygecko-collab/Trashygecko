package main

import (
	"encoding/json"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

// SOS: ein Tisch für genau zwei menschliche Spieler. Beide setzen abwechselnd
// S oder O in freie Felder; wer mit seinem Zug mindestens eine Dreierfolge
// SOS bildet, bekommt dafür je Folge einen Punkt und bleibt am Zug. Der Server
// führt das Brett, prüft jeden Zug und zählt die neuen Folgen; die Spieler
// können nur setzen und keine Punkte oder Felder vorgeben.
const sosMaxSpieler = 2

var sosGroessen = map[int]bool{5: true, 6: true, 8: true}

var sosRichtungen = [][2]int{{0, 1}, {1, 0}, {1, 1}, {1, -1}}

type SOSSpieler struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// SOSLinie ist eine neu gebildete Dreierfolge SOS (drei Felder in einer
// Reihe) samt ihrer Richtung für die Anzeige.
type SOSLinie struct {
	Zellen   [3]int `json:"zellen"`
	Richtung string `json:"richtung"` // waagerecht, senkrecht, diagonal
}

// SOSZug beschreibt den letzten Zug. Extra=true heißt: Der Spieler war mit
// seinem Zug erfolgreich und ist sofort noch einmal am Zug.
type SOSZug struct {
	Feld      int        `json:"feld"`
	Buchstabe string     `json:"buchstabe"`
	Spieler   int        `json:"spieler"`
	Punkte    int        `json:"punkte"` // Anzahl der neuen SOS-Folgen
	Extra     bool       `json:"extra"`
	Linien    []SOSLinie `json:"linien"`
}

type SOSGame struct {
	ID       string       `json:"id"`
	HostID   string       `json:"hostId"`
	Status   string       `json:"status"`  // invited, active
	Phase    string       `json:"phase"`   // menue, spiel, ende
	Groesse  int          `json:"groesse"` // 5, 6 oder 8
	Feld     []string     `json:"feld"`
	Besitzer []int        `json:"besitzer"` // je Feld: -1 leer, 0/1 Spieler
	AmZug    int          `json:"amZug"`    // 0/1; bei phase menue 0
	Punkte   [2]int       `json:"punkte"`
	Sieger   int          `json:"sieger"` // -1 offen, 0/1 Sieger, 2 Unentschieden
	Letzte   *SOSZug      `json:"letzte,omitempty"`
	Runde    int          `json:"runde"`
	Version  int          `json:"version"`
	Note     string       `json:"note,omitempty"`
	Spieler  []SOSSpieler `json:"spieler"`
}

func sosNeuesSpiel(hostID, hostName, id string) *SOSGame {
	return &SOSGame{
		ID: id, HostID: hostID, Status: "invited", Phase: "menue",
		Groesse: 6, Feld: []string{}, Besitzer: []int{},
		AmZug: 0, Sieger: -1,
		Spieler: []SOSSpieler{{ID: hostID, Name: hostName}},
	}
}

func (g *SOSGame) sosSitz(id string) int {
	if g == nil {
		return -1
	}
	for i := range g.Spieler {
		if g.Spieler[i].ID == id {
			return i
		}
	}
	return -1
}

func sosSitz(g *SOSGame, id string) int {
	if g == nil {
		return -1
	}
	return g.sosSitz(id)
}

func sosIDs(g *SOSGame) []string {
	if g == nil {
		return nil
	}
	ids := make([]string, 0, len(g.Spieler))
	for _, s := range g.Spieler {
		ids = append(ids, s.ID)
	}
	return ids
}

func sosName(g *SOSGame, sitz int) string {
	if g == nil || sitz < 0 || sitz >= len(g.Spieler) {
		return "Unbekannt"
	}
	if g.Spieler[sitz].Name != "" {
		return g.Spieler[sitz].Name
	}
	return "Spieler " + strconv.Itoa(sitz+1)
}

func sosClone(g *SOSGame) *SOSGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Spieler = append([]SOSSpieler(nil), g.Spieler...)
	c.Feld = append([]string(nil), g.Feld...)
	if c.Feld == nil {
		c.Feld = []string{}
	}
	c.Besitzer = append([]int(nil), g.Besitzer...)
	if c.Besitzer == nil {
		c.Besitzer = []int{}
	}
	if g.Letzte != nil {
		z := *g.Letzte
		z.Linien = append([]SOSLinie(nil), g.Letzte.Linien...)
		if z.Linien == nil {
			z.Linien = []SOSLinie{}
		}
		c.Letzte = &z
	}
	return &c
}

// sosSicht liefert den Stand für einen Spieler. Es gibt keine geheimen Daten;
// das Brett und beide Punktestände sind für beide Sitze gleich sichtbar.
func sosSicht(g *SOSGame, id string) *SOSGame {
	if g == nil {
		return nil
	}
	if g.sosSitz(id) < 0 {
		return nil
	}
	return sosClone(g)
}

// sosLeeresBrett setzt Größe und leeres Feld für eine neue Partie.
func sosLeeresBrett(g *SOSGame) {
	n := g.Groesse
	if !sosGroessen[n] {
		n = 6
		g.Groesse = n
	}
	g.Feld = make([]string, n*n)
	g.Besitzer = make([]int, n*n)
	for i := range g.Besitzer {
		g.Besitzer[i] = -1
	}
}

func sosRichtungName(dx, dy int) string {
	if dx == 0 {
		return "waagerecht"
	}
	if dy == 0 {
		return "senkrecht"
	}
	return "diagonal"
}

// sosLinien findet alle Dreierfolgen SOS, die das soeben gesetzte Feld
// enthalten. Das Feld enthält den neuen Buchstaben bereits. Weil das Feld
// vorher leer war, ist jede gefundene Folge neu; umgekehrt kann keine bereits
// vorhandene Folge neu gezählt werden, weil sie das neue Feld nicht enthält.
// Jede Folge wird nur einmal gezählt (Schlüssel: Anfangsfeld + Richtung).
func sosLinien(feld []string, n, idx int) []SOSLinie {
	out := make([]SOSLinie, 0, 4)
	if n < 3 || len(feld) != n*n || idx < 0 || idx >= n*n {
		return out
	}
	r, c := idx/n, idx%n
	gesehen := map[[3]int]bool{}
	for _, d := range sosRichtungen {
		dx, dy := d[0], d[1]
		for k := 0; k < 3; k++ {
			sr, sc := r-k*dx, c-k*dy
			er, ec := sr+2*dx, sc+2*dy
			if sr < 0 || sr >= n || sc < 0 || sc >= n || er < 0 || er >= n || ec < 0 || ec >= n {
				continue
			}
			i0 := sr*n + sc
			i1 := (sr+dx)*n + (sc + dy)
			i2 := (sr+2*dx)*n + (sc + 2*dy)
			if feld[i0] != "S" || feld[i1] != "O" || feld[i2] != "S" {
				continue
			}
			schluessel := [3]int{i0, dx, dy}
			if gesehen[schluessel] {
				continue
			}
			gesehen[schluessel] = true
			out = append(out, SOSLinie{Zellen: [3]int{i0, i1, i2}, Richtung: sosRichtungName(dx, dy)})
		}
	}
	sort.Slice(out, func(i, j int) bool {
		a, b := out[i].Zellen, out[j].Zellen
		if a[0] != b[0] {
			return a[0] < b[0]
		}
		if a[1] != b[1] {
			return a[1] < b[1]
		}
		return a[2] < b[2]
	})
	return out
}

func sosFreieFelder(feld []string) int {
	n := 0
	for _, f := range feld {
		if f == "" {
			n++
		}
	}
	return n
}

func sosGroesse(wert int) (int, bool) {
	if wert == 0 {
		return 6, true
	}
	if !sosGroessen[wert] {
		return 0, false
	}
	return wert, true
}

// sosStarten öffnet die Partie: aus invited wird active, beide Spieler sitzen.
// Die Größe wählen die Spieler danach auf dem Startbildschirm (sosRundeStarten).
func (g *SOSGame) sosStarten() (int, string) {
	if g == nil || g.Status != "invited" {
		return http.StatusConflict, "Es gibt keine offene Runde."
	}
	if len(g.Spieler) != sosMaxSpieler {
		return http.StatusConflict, "SOS braucht genau zwei Spieler."
	}
	g.Status = "active"
	g.Phase = "menue"
	g.Runde = 0
	g.Letzte = nil
	g.Sieger = -1
	g.Version++
	g.Note = "Beide sitzen am Tisch – wählt Größe und startet."
	return 0, ""
}

// sosRundeStarten beginnt die Partie mit der gewählten Feldgröße.
func sosRundeStarten(g *SOSGame, id string, groesse int) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	if g.sosSitz(id) < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Phase != "menue" {
		return http.StatusConflict, "Die Partie läuft schon."
	}
	n, ok := sosGroesse(groesse)
	if !ok {
		return http.StatusBadRequest, "Die Spielfeldgröße muss 5, 6 oder 8 sein."
	}
	g.Groesse = n
	sosLeeresBrett(g)
	g.Punkte = [2]int{}
	g.AmZug = 0
	g.Phase = "spiel"
	g.Sieger = -1
	g.Letzte = nil
	g.Runde++
	g.Version++
	g.Note = "SOS – " + sosName(g, 0) + " beginnt."
	return 0, ""
}

// sosSetzen prüft und führt einen Zug aus.
func sosSetzen(g *SOSGame, id string, feld int, buchstabe string) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	sitz := g.sosSitz(id)
	if sitz < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Phase == "ende" {
		return http.StatusConflict, "Die Partie ist beendet – Revanche startet eine neue."
	}
	if g.Phase == "menue" {
		// Ohne Startbildschirm-Auswahl gilt die Standardgröße 6 × 6.
		if status, text := sosRundeStarten(g, id, g.Groesse); status != 0 {
			return status, text
		}
	}
	if g.Phase != "spiel" {
		return http.StatusConflict, "Die Partie läuft nicht."
	}
	if g.AmZug != sitz {
		return http.StatusConflict, "Du bist nicht am Zug."
	}
	n := g.Groesse
	if !sosGroessen[n] || len(g.Feld) != n*n || len(g.Besitzer) != n*n {
		return http.StatusInternalServerError, "Das Spielfeld ist nicht bereit."
	}
	if feld < 0 || feld >= n*n {
		return http.StatusBadRequest, "Das Feld liegt außerhalb des Spielfelds."
	}
	buchstabe = strings.ToUpper(strings.TrimSpace(buchstabe))
	if buchstabe != "S" && buchstabe != "O" {
		return http.StatusBadRequest, "Der Buchstabe muss S oder O sein."
	}
	if g.Feld[feld] != "" {
		return http.StatusConflict, "Dieses Feld ist schon belegt."
	}

	g.Feld[feld] = buchstabe
	g.Besitzer[feld] = sitz
	linien := sosLinien(g.Feld, n, feld)
	anzahl := len(linien)
	g.Punkte[sitz] += anzahl
	extra := anzahl > 0
	naechster := sitz
	if !extra {
		naechster = 1 - sitz
	}
	g.Letzte = &SOSZug{
		Feld: feld, Buchstabe: buchstabe, Spieler: sitz,
		Punkte: anzahl, Extra: extra, Linien: linien,
	}
	g.Version++

	if sosFreieFelder(g.Feld) == 0 {
		g.Phase = "ende"
		g.AmZug = naechster
		switch {
		case g.Punkte[0] > g.Punkte[1]:
			g.Sieger = 0
			g.Note = sosName(g, 0) + " gewinnt " + strconv.Itoa(g.Punkte[0]) + " : " + strconv.Itoa(g.Punkte[1]) + "."
		case g.Punkte[1] > g.Punkte[0]:
			g.Sieger = 1
			g.Note = sosName(g, 1) + " gewinnt " + strconv.Itoa(g.Punkte[1]) + " : " + strconv.Itoa(g.Punkte[0]) + "."
		default:
			g.Sieger = 2
			g.Note = "Unentschieden " + strconv.Itoa(g.Punkte[0]) + " : " + strconv.Itoa(g.Punkte[1]) + "."
		}
	} else {
		g.AmZug = naechster
		if anzahl == 1 {
			g.Note = sosName(g, sitz) + " bildet SOS und ist noch einmal am Zug."
		} else if anzahl > 1 {
			g.Note = sosName(g, sitz) + " bildet " + strconv.Itoa(anzahl) + "× SOS und ist noch einmal am Zug."
		} else {
			g.Note = sosName(g, naechster) + " ist am Zug."
		}
	}
	return 0, ""
}

// sosNeu startet eine Revanche bzw. einen Neustart mit derselben oder einer
// neu gewählten Feldgröße.
func sosNeu(g *SOSGame, id string, groesse int) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	if g.sosSitz(id) < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Phase != "spiel" && g.Phase != "ende" {
		return http.StatusConflict, "Es läuft noch keine Partie."
	}
	n := groesse
	if n == 0 {
		n = g.Groesse
	}
	if !sosGroessen[n] {
		return http.StatusBadRequest, "Die Spielfeldgröße muss 5, 6 oder 8 sein."
	}
	g.Groesse = n
	sosLeeresBrett(g)
	g.Punkte = [2]int{}
	g.AmZug = 0
	g.Phase = "spiel"
	g.Sieger = -1
	g.Letzte = nil
	g.Runde++
	g.Version++
	g.Note = "Neue Partie – " + sosName(g, 0) + " beginnt."
	return 0, ""
}

func sosHandler(w http.ResponseWriter, r *http.Request) {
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
		if room.SOS != nil && room.SOS.sosSitz(id) < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		game := sosSicht(room.SOS, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID        string `json:"id"`
		Groesse   int    `json:"groesse"`
		Feld      int    `json:"feld"`
		Buchstabe string `json:"buchstabe"`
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
		if room.SOS != nil && !room.gameSlotFree(room.SOS.Status, sosIDs(room.SOS)...) {
			fail("In diesem Spielraum läuft bereits eine SOS-Partie.", http.StatusConflict)
			return
		}
		room.SOS = sosNeuesSpiel(input.ID, player.Name, randomCode())
		if n, gueltig := sosGroesse(input.Groesse); gueltig && input.Groesse != 0 {
			room.SOS.Groesse = n
		}
		room.SOS.Note = player.Name + " eröffnet SOS."

	case "join":
		g := room.SOS
		if g == nil || g.Status != "invited" {
			fail("Es gibt keinen offenen Tisch.", http.StatusConflict)
			return
		}
		if g.sosSitz(input.ID) >= 0 {
			break
		}
		if len(g.Spieler) >= sosMaxSpieler {
			fail("SOS ist ein Duell – der Tisch ist voll.", http.StatusConflict)
			return
		}
		g.Spieler = append(g.Spieler, SOSSpieler{ID: input.ID, Name: player.Name})
		g.Version++
		g.Note = player.Name + " sitzt mit am Tisch."

	case "start":
		g := room.SOS
		if g == nil || g.Status != "invited" {
			fail("Es gibt keine offene Runde.", http.StatusConflict)
			return
		}
		if g.sosSitz(input.ID) < 0 {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.HostID != input.ID {
			fail("Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		if status, text := g.sosStarten(); status != 0 {
			fail(text, status)
			return
		}

	case "starten":
		if status, text := sosRundeStarten(room.SOS, input.ID, input.Groesse); status != 0 {
			fail(text, status)
			return
		}

	case "setzen":
		if status, text := sosSetzen(room.SOS, input.ID, input.Feld, input.Buchstabe); status != 0 {
			fail(text, status)
			return
		}

	case "neu":
		if status, text := sosNeu(room.SOS, input.ID, input.Groesse); status != 0 {
			fail(text, status)
			return
		}

	default:
		fail("Unbekannte SOS-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	result := sosSicht(room.SOS, input.ID)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

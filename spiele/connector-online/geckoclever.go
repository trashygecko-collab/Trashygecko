package main

import (
	"encoding/json"
	"math/rand"
	"net/http"
	"strconv"
	"strings"
	"time"
)

func geckocleverAnzeige(g *GeckoCleverGame) *GeckoCleverGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Spieler = append([]GeckoCleverSpieler{}, g.Spieler...)

	return &c
}

func geckocleverHandler(w http.ResponseWriter, r *http.Request) {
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

		game := geckocleverAnzeige(room.GeckoClever)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID                    string `json:"id"`
		Stufe                 string `json:"stufe"`
		Wahl, Karte, Revision *int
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
	amTisch := func(status, fehlt, nichtDabei string) (*GeckoCleverGame, int, string, int) {
		g := room.GeckoClever
		if g == nil || g.Status != status {
			return nil, -1, fehlt, http.StatusConflict
		}
		sitz := g.sitz(input.ID)
		if sitz < 0 {
			return nil, -1, nichtDabei, http.StatusForbidden
		}
		return g, sitz, "", 0
	}

	switch action {
	case "create":
		if room.GeckoClever != nil {
			slot := room.GeckoClever.Status
			if slot == "spiel" {
				slot = "active"
			}
			if !room.gameSlotFree(slot, geckocleverIDs(room.GeckoClever)...) {
				fail("In diesem Spielraum läuft bereits eine Runde Gecko Clever.", http.StatusConflict)
				return
			}
		}
		room.GeckoClever = &GeckoCleverGame{ID: randomCode(), HostID: input.ID, Status: "invited", Spieler: []GeckoCleverSpieler{{ID: input.ID, Name: player.Name}}}
	case "join":
		g := room.GeckoClever
		if g == nil || g.Status != "invited" {
			fail("Es gibt keine offene Runde.", http.StatusConflict)
			return
		}
		if g.sitz(input.ID) >= 0 {
			fail("Du sitzt schon am Tisch.", http.StatusConflict)
			return
		}
		if len(g.Spieler) >= geckocleverMaxSpieler {
			fail("Der Tisch ist voll (höchstens "+strconv.Itoa(geckocleverMaxSpieler)+" Spieler).", http.StatusConflict)
			return
		}
		g.Spieler = append(g.Spieler, GeckoCleverSpieler{ID: input.ID, Name: player.Name})
	case "start":
		g, _, problem, status := amTisch("invited", "Es gibt keine offene Runde.", "Du sitzt nicht an diesem Tisch.")
		if problem != "" {
			fail(problem, status)
			return
		}
		if len(g.Spieler) < 2 {
			fail("Gecko Clever braucht mindestens zwei Spieler.", http.StatusConflict)
			return
		}
		g.begin()
	case "zug":
		g, i, msg, status := amTisch("spiel", "Keine Partie.", "Kein Sitz.")
		if msg != "" {
			fail(msg, status)
			return
		}
		if input.Wahl == nil || input.Karte == nil || input.Revision == nil || !g.play(i, *input.Wahl, *input.Karte, *input.Revision) {
			fail("Wahl nicht mehr möglich.", 409)
			return
		}
	case "naechste":
		g, _, problem, status := amTisch("ende", "Es läuft keine beendete Runde.", "Du spielst nicht mit.")
		if problem != "" {
			fail(problem, status)
			return
		}
		g.begin()
	case "reset":
		if room.GeckoClever != nil && room.GeckoClever.HostID != input.ID {
			fail("Nur der Gastgeber kann die Runde schließen.", http.StatusForbidden)
			return
		}
		room.GeckoClever = nil
	default:
		fail("Unbekannte Aktion.", http.StatusBadRequest)
		return
	}
	room.LastActive = time.Now()
	game := geckocleverAnzeige(room.GeckoClever)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": game})
}

func geckocleverIDs(g *GeckoCleverGame) []string {
	ids := make([]string, 0, len(g.Spieler))
	for _, s := range g.Spieler {
		ids = append(ids, s.ID)
	}
	return ids
}

func geckocleverRemoveSeat(g *GeckoCleverGame, id, name string) (bool, bool, int) {
	sitz := g.sitz(id)
	if sitz < 0 {
		return false, false, len(g.Spieler)
	}
	active := g.Zug == sitz
	g.Spieler = append(g.Spieler[:sitz], g.Spieler[sitz+1:]...)
	if len(g.Spieler) < 2 {
		return true, true, len(g.Spieler)
	}
	if g.HostID == id {
		g.HostID = g.Spieler[0].ID
	}
	if g.Zug > sitz {
		g.Zug--
	}
	if g.Zug >= len(g.Spieler) {
		g.Zug = 0
	}
	if active && g.Status == "spiel" {
		g.roll()
	} else if g.Passiv && g.Status == "spiel" {
		g.advance()
	}
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Spieler)) + " Spielern weiter."
	return true, false, len(g.Spieler)
}

type GeckoCleverSpieler struct {
	ID       string     `json:"id"`
	Name     string     `json:"name"`
	Punkte   int        `json:"punkte"`
	Werte    [5][60]int `json:"werte"`
	Anzahl   [5]int     `json:"anzahl"`
	Score    [5]int     `json:"score"`
	Extra    int        `json:"extra"`
	Fertig   bool       `json:"fertig"`
	Revision int        `json:"revision"`
}
type GeckoCleverGame struct {
	ID      string               `json:"id"`
	HostID  string               `json:"hostId"`
	Status  string               `json:"status"`
	Spieler []GeckoCleverSpieler `json:"spieler"`
	Zug     int                  `json:"zug"`
	Runde   int                  `json:"runde"`
	Limit   int                  `json:"limit"`
	Dice    [6]int               `json:"dice"`
	Used    [6]bool              `json:"used"`
	First   int                  `json:"first"`
	Passiv  bool                 `json:"passiv"`
	Note    string               `json:"note"`
}

func (g *GeckoCleverGame) sitz(id string) int {
	for i, p := range g.Spieler {
		if p.ID == id {
			return i
		}
	}
	return -1
}
func (g *GeckoCleverGame) begin() {
	g.Zug = 0
	g.Runde = 1
	g.Limit = []int{0, 10, 8, 6, 5}[len(g.Spieler)]
	g.Status = "spiel"
	for i, p := range g.Spieler {
		g.Spieler[i] = GeckoCleverSpieler{ID: p.ID, Name: p.Name, Extra: 1, Revision: p.Revision}
	}
	g.roll()
}
func (g *GeckoCleverGame) roll() {
	g.Passiv = false
	g.First = -1
	g.Used = [6]bool{}
	for i := range g.Dice {
		g.Dice[i] = rand.Intn(6) + 1
	}
	for i := range g.Spieler {
		g.Spieler[i].Fertig = false
		g.Spieler[i].Revision++
	}
}
func (g *GeckoCleverGame) advance() {
	for i, p := range g.Spieler {
		if i != g.Zug && !p.Fertig {
			return
		}
	}
	g.Zug++
	if g.Zug == len(g.Spieler) {
		g.Zug = 0
		g.Runde++
	}
	if g.Runde > g.Limit {
		g.Status = "ende"
		g.Runde = g.Limit
		return
	}
	g.roll()
}

// Jede dritte Zahl reicht ihren Spiegelwert an die nächste Farbe weiter.
func (p *GeckoCleverSpieler) entry(c, v int) {
	n := p.Anzahl[c]
	prev := 0
	if n > 0 {
		prev = p.Werte[c][n-1]
	}
	pts := 0
	switch c {
	case 0:
		pts = 2
		if n%2 == 1 && (prev+v == 7 || prev == v) {
			pts += 10
		}
	case 1:
		pts = 2
		if n%2 == 1 {
			sum := prev + v
			if sum == 6 || sum == 9 {
				pts += 10
			} else if sum == 7 || sum == 8 {
				pts += 4
			}
		}
	case 2:
		if v >= 2+n%5 {
			pts = 4 + n%5
		}
	case 3:
		pts = v * []int{1, 1, 2}[n%3]
	case 4:
		if n == 0 || prev%2 != v%2 {
			pts = 6
		}
	}
	p.Werte[c][n] = v
	p.Anzahl[c]++
	p.Score[c] += pts
	if n%3 == 2 {
		p.Extra++
		p.entry((c+1)%5, 7-v)
	}
	p.Punkte = 0
	low := p.Score[0]
	for _, x := range p.Score {
		p.Punkte += x
		if x < low {
			low = x
		}
	}
	p.Punkte += 2 * low
}
func (g *GeckoCleverGame) play(i, d, c, rev int) bool {
	p := &g.Spieler[i]
	if g.Status != "spiel" || p.Revision != rev || p.Fertig || g.Passiv == (i == g.Zug) {
		return false
	}
	if d == -1 {
		if p.Extra == 0 || g.Passiv || c != -1 {
			return false
		}
		p.Extra--
		for k := range g.Dice {
			if !g.Used[k] {
				g.Dice[k] = rand.Intn(6) + 1
			}
		}
		p.Revision++
		return true
	}
	if d < 0 || d > 5 || g.Used[d] || c < 0 || c > 4 || (d != 5 && c != d) {
		return false
	}
	v := g.Dice[d]
	if !g.Passiv && g.First >= 0 && v%2 == g.First%2 {
		for j, x := range g.Dice {
			if !g.Used[j] && x%2 != g.First%2 {
				return false
			}
		}
	}
	p.entry(c, v)
	p.Revision++
	if g.Passiv {
		p.Fertig = true
		g.advance()
	} else {
		g.Used[d] = true
		if g.First < 0 {
			g.First = v
		} else {
			g.Passiv = true
			g.advance()
		}
	}
	return true
}

const geckocleverMaxSpieler = 4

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
		g.startTurn()
	} else if g.Passiv && g.Status == "spiel" {
		g.advance()
	}
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Spieler)) + " Spielern weiter."
	return true, false, len(g.Spieler)
}

type GeckoCleverSpieler struct {
	Gifts    [17]int    `json:"gifts"`
	Special  int        `json:"special"`
	Gecko    int        `json:"gecko"`
	Taken    [6]bool    `json:"taken"`
	Picked   bool       `json:"picked"`
	ID       string     `json:"id"`
	Name     string     `json:"name"`
	Punkte   int        `json:"punkte"`
	Werte    [5][12]int `json:"werte"`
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
	Throws  int                  `json:"throws"`
	Silver  [6]bool              `json:"silver"`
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
	g.startTurn()
}
func (g *GeckoCleverGame) startTurn() {
	g.Passiv = false
	g.Throws = -1
	g.Silver = [6]bool{}
	g.Used = [6]bool{}
	g.Dice = [6]int{}
	for i := range g.Spieler {
		g.Spieler[i].Fertig = false
		g.Spieler[i].Picked = false
		g.Spieler[i].Taken = [6]bool{}
		g.Spieler[i].Revision++
	}
}
func (g *GeckoCleverGame) firstRoll() {
	for i := range g.Dice {
		g.Dice[i] = rand.Intn(6) + 1
	}
	g.Throws = 0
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
	g.startTurn()
}

const geckocleverMaxSpieler = 4

// Gelb: 12 Felder wie im Original, dazu vier vorgedruckte Kreuze an der Gegendiagonalen.
var cleverYellow = [12]int{3, 6, 5, 2, 1, 5, 1, 2, 4, 3, 4, 6}
var cleverYellowRow = [12]int{0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3}
var cleverYellowCol = [12]int{0, 1, 2, 0, 1, 3, 0, 2, 3, 1, 2, 3}
var cleverRowGift = [4]int{0, 1, 2, 16}
var cleverBlue = [11]int{2, 7, 12, 3, 8, 11, 4, 6, 10, 5, 9}
var cleverGreen = [9]int{1, 3, 2, 4, 3, 5, 4, 5, 6}
var cleverFactor = [9]int{1, 2, 1, 1, 3, 1, 2, 1, 1}

// Bonusquelle in Reihenfolge der Karten. -1 Neuwurf, -2 Zusatzauswahl, -3 Punkte.
var cleverGift = [17]int{1, 2, 4, -1, -2, -3, -1, 2, 3, 0, -2, 3, -1, 4, 0, -3, -3}

func (p *GeckoCleverSpieler) award(k int) {
	if p.Gifts[k] != 0 {
		return
	}
	p.Gifts[k] = 1
	if cleverGift[k] == -3 {
		p.Gifts[k] = 2
		p.Special += 6
	}
}
func (p *GeckoCleverSpieler) use(kind int) bool {
	for i, k := range cleverGift {
		if k == kind && p.Gifts[i] == 1 {
			p.Gifts[i] = 2
			return true
		}
	}
	return false
}
func (p *GeckoCleverSpieler) entry(c, j, v int) bool {
	if c < 0 || c >= 5 || j < 0 || j >= 12 || v < 1 || v > 12 || p.Werte[c][j] != 0 {
		return false
	}
	a := &p.Werte[c]
	n := p.Anzahl[c]
	points := 0
	switch c {
	case 0:
		if cleverYellow[j] != v {
			return false
		}
		points = 3
		row, col := true, true
		for i, x := range a {
			if i != j && x == 0 {
				if cleverYellowRow[i] == cleverYellowRow[j] {
					row = false
				}
				if cleverYellowCol[i] == cleverYellowCol[j] {
					col = false
				}
			}
		}
		if row {
			points += 9
			p.award(cleverRowGift[cleverYellowRow[j]])
		}
		if col {
			points += 6
			p.award(3 + cleverYellowCol[j])
		}
	case 1:
		if j >= 11 || cleverBlue[j] != v {
			return false
		}
		points = 5
		complete := true
		for i := j / 3 * 3; i < 11 && i/3 == j/3; i++ {
			if i != j && a[i] == 0 {
				complete = false
			}
		}
		if complete {
			points += 7
			p.award(7 + j/3)
		}
	case 2:
		if j >= 9 || n != j || v < cleverGreen[j] || v > 6 {
			return false
		}
		points = 3 + j
		if j == 2 {
			p.award(11)
		}
		if j == 5 {
			p.award(12)
		}
	case 3:
		if j >= 9 || v > 6 {
			return false
		}
		points = v * cleverFactor[j]
		if n == 2 {
			p.award(13)
		}
	case 4:
		if j >= 9 || j != n || v > 6 {
			return false
		}
		points = 3
		if j > 0 && a[j-1]+v == 7 {
			points += 5
			p.award(14)
		}
		if j >= 2 && v-a[j-1] == a[j-1]-a[j-2] && v != a[j-1] {
			points += 9
			p.award(15)
		}
	}
	a[j] = v
	p.Anzahl[c]++
	p.Score[c] += points
	low := p.Score[0]
	p.Punkte = p.Special
	for _, x := range p.Score {
		if x < low {
			low = x
		}
		p.Punkte += x
	}
	p.Gecko = 2 * low
	p.Punkte += p.Gecko
	return true
}
func (g *GeckoCleverGame) reroll() {
	for i := range g.Dice {
		if !g.Used[i] && !g.Silver[i] {
			g.Dice[i] = rand.Intn(6) + 1
		}
	}
}
func (g *GeckoCleverGame) closeRoll() {
	g.Throws = 3
	for i, u := range g.Used {
		if !u {
			g.Silver[i] = true
		}
	}
}
func (g *GeckoCleverGame) play(i, d, k, rev int) bool {
	if i < 0 || i >= len(g.Spieler) {
		return false
	}
	p := g.Spieler[i]
	if g.Status != "spiel" || p.Revision != rev || p.Fertig || g.Passiv == (i == g.Zug) {
		return false
	}
	// Karte = Feld * 5 + Farbe. Negative Wahlcodes bleiben im selben Brückenvertrag.
	switch {
	case d == -4:
		if k != -1 || g.Throws != -1 || g.Passiv {
			return false
		}
		g.firstRoll()
	case d == -3:
		if k != -1 || g.Throws < 0 {
			return false
		}
		if g.Passiv {
			p.Fertig = true
		} else {
			g.closeRoll()
			g.Passiv = true
		}
	case d == -1:
		if k != -1 || g.Passiv || g.Throws < 0 || g.Throws >= 3 {
			return false
		}
		if !p.use(-1) {
			if p.Extra == 0 {
				return false
			}
			p.Extra--
		}
		g.reroll()
	default:
		if g.Throws < 0 || k < 0 || k >= 60 {
			return false
		}
		c, j := k%5, k/5
		free := d <= -10 && d >= -25
		extra := d >= 6 && d < 12
		v := 0
		if free {
			idx := -10 - d
			if cleverGift[idx] != c || p.Gifts[idx] != 1 {
				return false
			}
			p.Gifts[idx] = 2
			v = 5
			if c == 0 {
				v = cleverYellow[j]
			} else if c == 1 && j < 11 {
				v = cleverBlue[j]
			} else if c == 2 {
				v = 6
			}
		} else {
			if d < 0 || d >= 12 {
				return false
			}
			d %= 6
			if d != 5 && c != d {
				return false
			}
			if extra {
				if !g.Silver[d] || p.Taken[d] || !p.use(-2) {
					return false
				}
			} else if g.Passiv {
				if !g.Silver[d] || p.Taken[d] || p.Picked {
					return false
				}
			} else if g.Used[d] || g.Silver[d] || g.Throws >= 3 {
				return false
			}
			v = g.Dice[d]
			if c == 1 {
				v = g.Dice[1] + g.Dice[5]
			}
		}
		if !p.entry(c, j, v) {
			return false
		}
		if !free {
			if extra || g.Passiv {
				p.Taken[d] = true
				if !extra {
					p.Picked = true
				}
			} else {
				g.Used[d] = true
				g.Throws++
				left := 0
				for a, x := range g.Dice {
					if !g.Used[a] && !g.Silver[a] {
						if x < g.Dice[d] {
							g.Silver[a] = true
						} else {
							left++
						}
					}
				}
				if g.Throws >= 3 || left == 0 {
					g.closeRoll()
				} else {
					g.reroll()
				}
			}
		}
	}
	p.Revision++
	g.Spieler[i] = p
	if g.Passiv {
		g.advance()
	}
	return true
}

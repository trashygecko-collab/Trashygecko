package main

import (
	"encoding/json"
	"math/rand"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Kniffel: 5 Würfel, drei Würfe pro Runde, 13 Kategorien, 2 bis 6 Spieler.
const kniffelMaxPlayers = 6

var kniffelCategories = []string{
	"ones", "twos", "threes", "fours", "fives", "sixes",
	"three", "four", "full", "small", "large", "kniffel", "chance",
}

var kniffelColors = []string{"#42f5ff", "#ff4fd8", "#ffe66d", "#62ff9b", "#b18cff", "#ff985e"}

// kniffelHoechstwert ist der höchste Wert, den ein Feld mit fünf Würfeln
// erreichen kann. Seit dem 09.12.2026 rechnet die Spielseite ihre Punkte
// selbst; der Server prüft nur noch diese Grenze.
var kniffelHoechstwert = map[string]int{
	"ones": 5, "twos": 10, "threes": 15, "fours": 20, "fives": 25, "sixes": 30,
	"three": 30, "four": 30, "full": 25, "small": 30, "large": 40,
	"kniffel": 50, "chance": 30,
}

type KniffelPlayer struct {
	ID           string          `json:"id"`
	Name         string          `json:"name"`
	Color        string          `json:"color"`
	Scores       map[string]*int `json:"scores"`
	KniffelBonus int             `json:"kniffelBonus"`
	Ready        bool            `json:"ready"`
}

type KniffelGame struct {
	ID      string          `json:"id"`
	HostID  string          `json:"hostId"`
	Players []KniffelPlayer `json:"players"`
	Current int             `json:"current"`
	Dice    []int           `json:"dice"`
	Rolls   int             `json:"rolls"`
	Status  string          `json:"status"` // invited, active, finished
	Winner  string          `json:"winner,omitempty"`
	Note    string          `json:"note,omitempty"`
}

func kniffelIsCategory(id string) bool {
	for _, c := range kniffelCategories {
		if c == id {
			return true
		}
	}
	return false
}

func kniffelNewPlayer(id, name string, seat int) KniffelPlayer {
	scores := map[string]*int{}
	for _, c := range kniffelCategories {
		scores[c] = nil
	}
	return KniffelPlayer{
		ID:     id,
		Name:   name,
		Color:  kniffelColors[seat%len(kniffelColors)],
		Scores: scores,
	}
}

func kniffelUpper(p KniffelPlayer) int {
	sum := 0
	for _, c := range kniffelCategories[:6] {
		if p.Scores[c] != nil {
			sum += *p.Scores[c]
		}
	}
	return sum
}

func kniffelTotal(p KniffelPlayer) int {
	upper := kniffelUpper(p)
	total := upper + p.KniffelBonus
	if upper >= 63 {
		total += 35
	}
	for _, c := range kniffelCategories[6:] {
		if p.Scores[c] != nil {
			total += *p.Scores[c]
		}
	}
	return total
}

func kniffelRemaining(p KniffelPlayer) int {
	count := 0
	for _, c := range kniffelCategories {
		if p.Scores[c] == nil {
			count++
		}
	}
	return count
}

// kniffelWurf würfelt alle nicht gehaltenen Würfel neu. Beim ersten Wurf
// werden alle fünf Würfel geworfen; Halten ist erst danach erlaubt. Die
// Prüfungen (Reihenfolge, Anzahl) bleiben im Handler; der Bot nutzt dieselbe
// Mechanik.
func kniffelWurf(g *KniffelGame, kept []bool) {
	if len(g.Dice) != 5 {
		g.Dice = make([]int, 5)
	}
	for i := range g.Dice {
		if g.Rolls == 0 || i >= len(kept) || !kept[i] {
			g.Dice[i] = rand.Intn(6) + 1
		}
	}
	g.Rolls++
}

// kniffelEintrag trägt eine Kategorie ein, vergibt den Kniffel-Zusatzbonus und
// wechselt zum nächsten Spieler bzw. beendet die Partie. Punkte und Bonus
// kommen fertig von der Spielseite; der Server rechnet sie nicht nach.
func kniffelEintrag(g *KniffelGame, seat int, category string, points, bonus int) int {
	g.Players[seat].Scores[category] = &points
	g.Players[seat].KniffelBonus += bonus
	g.Dice = make([]int, 5)
	g.Rolls = 0

	allDone := true
	for _, p := range g.Players {
		if kniffelRemaining(p) > 0 {
			allDone = false
			break
		}
	}
	if allDone {
		g.Status = "finished"
		best := -1
		for _, p := range g.Players {
			if total := kniffelTotal(p); total > best {
				best = total
				g.Winner = p.Name
			}
		}
		g.Note = "Spiel beendet – " + g.Winner + " gewinnt."
		return points
	}
	for step := 1; step <= len(g.Players); step++ {
		next := (seat + step) % len(g.Players)
		if kniffelRemaining(g.Players[next]) > 0 {
			g.Current = next
			break
		}
	}
	return points
}

func kniffelFindPlayer(g *KniffelGame, id string) int {
	for i, p := range g.Players {
		if p.ID == id {
			return i
		}
	}
	return -1
}

func cloneKniffel(g *KniffelGame) *KniffelGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Dice = append([]int(nil), g.Dice...)
	c.Players = make([]KniffelPlayer, len(g.Players))
	for i, p := range g.Players {
		scores := map[string]*int{}
		for k, v := range p.Scores {
			if v == nil {
				scores[k] = nil
				continue
			}
			value := *v
			scores[k] = &value
		}
		p.Scores = scores
		c.Players[i] = p
	}
	return &c
}

func kniffelHandler(w http.ResponseWriter, r *http.Request) {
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
		game := cloneKniffel(room.Kniffel)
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
		Category string `json:"category"`
		// Value setzt die Punkte – beim Streichen 0.
		Value *int `json:"value"`
		// Bonus ist der Kniffel-Zusatzbonus dieses Eintrags (0 oder 100).
		Bonus *int   `json:"bonus"`
		Kept  []bool `json:"kept"`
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

	switch action {
	case "create":
		if room.Kniffel != nil && room.Kniffel.Status != "finished" {
			mu.Unlock()
			http.Error(w, "In diesem Spielraum läuft bereits eine Kniffel-Runde.", http.StatusConflict)
			return
		}
		game := &KniffelGame{
			ID:     randomCode(),
			HostID: input.ID,
			Status: "invited",
			Dice:   make([]int, 5),
		}
		game.Players = append(game.Players, kniffelNewPlayer(input.ID, player.Name, 0))
		game.Note = player.Name + " eröffnet eine Kniffel-Runde."
		room.Kniffel = game
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "eröffnet eine Kniffel-Runde – bis zu 6 Spieler, mitspielen über die Spielkarte.",
			Time:     uhrzeit(time.Now()),
			SenderID: input.ID,
		})

	case "join":
		game := room.Kniffel
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine offene Kniffel-Runde.", http.StatusConflict)
			return
		}
		if kniffelFindPlayer(game, input.ID) >= 0 {
			break
		}
		if len(game.Players) >= kniffelMaxPlayers {
			mu.Unlock()
			http.Error(w, "Diese Kniffel-Runde ist mit 6 Spielern voll.", http.StatusConflict)
			return
		}
		game.Players = append(game.Players, kniffelNewPlayer(input.ID, player.Name, len(game.Players)))
		game.Note = player.Name + " spielt mit."
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "setzt sich zur Kniffel-Runde.",
			Time:     uhrzeit(time.Now()),
			SenderID: input.ID,
		})

	case "start":
		game := room.Kniffel
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet keine Kniffel-Runde auf den Start.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Nur der Gastgeber kann die Runde starten.", http.StatusForbidden)
			return
		}
		if len(game.Players) < 2 {
			mu.Unlock()
			http.Error(w, "Kniffel braucht mindestens zwei Spieler am Tisch.", http.StatusConflict)
			return
		}
		for _, p := range game.Players {
			if !p.Ready {
				mu.Unlock()
				http.Error(w, "Erst müssen alle Spieler BEREIT drücken.", http.StatusConflict)
				return
			}
		}
		game.Status = "active"
		game.Current = 0
		game.Dice = make([]int, 5)
		game.Rolls = 0
		game.Note = "Das Spiel beginnt! " + game.Players[0].Name + " würfelt zuerst."

	case "ready":
		game := room.Kniffel
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Bereit drücken geht nur, solange die Runde noch nicht läuft.", http.StatusConflict)
			return
		}
		seat := kniffelFindPlayer(game, input.ID)
		if seat < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		game.Players[seat].Ready = !game.Players[seat].Ready
		if game.Players[seat].Ready {
			game.Note = player.Name + " ist bereit."
		} else {
			game.Note = player.Name + " wartet noch."
		}

	case "roll":
		game := room.Kniffel
		if game == nil || game.Status != "active" {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine aktive Partie.", http.StatusConflict)
			return
		}
		seat := kniffelFindPlayer(game, input.ID)
		if seat < 0 {
			mu.Unlock()
			http.Error(w, "Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		if game.Current != seat {
			mu.Unlock()
			http.Error(w, "Der andere Spieler ist an der Reihe.", http.StatusConflict)
			return
		}
		if game.Rolls >= 3 {
			mu.Unlock()
			http.Error(w, "Du hast schon dreimal gewürfelt – jetzt Punkte eintragen.", http.StatusConflict)
			return
		}
		if len(input.Kept) != 5 {
			mu.Unlock()
			http.Error(w, "Es müssen fünf Würfel sein.", http.StatusBadRequest)
			return
		}

		kniffelWurf(game, input.Kept)
		game.Note = player.Name + " würfelt (Wurf " + strconv.Itoa(game.Rolls) + " von 3)."

	case "score":
		game := room.Kniffel
		if game == nil || game.Status != "active" {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine aktive Partie.", http.StatusConflict)
			return
		}
		seat := kniffelFindPlayer(game, input.ID)
		if seat < 0 {
			mu.Unlock()
			http.Error(w, "Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		if game.Current != seat {
			mu.Unlock()
			http.Error(w, "Der andere Spieler ist an der Reihe.", http.StatusConflict)
			return
		}
		if game.Rolls == 0 {
			mu.Unlock()
			http.Error(w, "Du musst zuerst würfeln.", http.StatusConflict)
			return
		}
		// Punkte und Bonus kommen von der Spielseite (kniffel-regeln.js).
		// Der Server prüft nur die Hülle: Feld, Wertebereich, Spielzustand.
		if input.Value == nil || input.Bonus == nil {
			mu.Unlock()
			http.Error(w, "Wert oder Bonus fehlt.", http.StatusBadRequest)
			return
		}

		category := strings.ToLower(strings.TrimSpace(input.Category))
		if category == "" {
			mu.Unlock()
			http.Error(w, "Kategorie fehlt.", http.StatusBadRequest)
			return
		}
		if !kniffelIsCategory(category) {
			mu.Unlock()
			http.Error(w, "Unbekannte Kategorie.", http.StatusBadRequest)
			return
		}
		if game.Players[seat].Scores[category] != nil {
			mu.Unlock()
			http.Error(w, "Diese Kategorie ist schon eingetragen.", http.StatusConflict)
			return
		}
		if input.Value != nil {
			if grenze := kniffelHoechstwert[category]; *input.Value < 0 || *input.Value > grenze {
				mu.Unlock()
				http.Error(w, "Wert außerhalb des Felds.", http.StatusBadRequest)
				return
			}
		}
		if input.Bonus != nil && (*input.Bonus < 0 || *input.Bonus > 100) {
			mu.Unlock()
			http.Error(w, "Bonus außerhalb des Felds.", http.StatusBadRequest)
			return
		}

		points := kniffelEintrag(game, seat, category, *input.Value, *input.Bonus)
		if game.Status == "active" {
			game.Note = player.Name + " trägt " + strconv.Itoa(points) + " Punkte ein."
		}

	case "reset":
		game := room.Kniffel
		if game == nil || game.Status != "finished" {
			mu.Unlock()
			http.Error(w, "Ein neues Spiel ist erst nach Spielende möglich.", http.StatusConflict)
			return
		}
		if kniffelFindPlayer(game, input.ID) < 0 {
			mu.Unlock()
			http.Error(w, "Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		// Eine neue Runde beginnt wieder am Tisch: alle drücken erst BEREIT.
		fresh := &KniffelGame{
			ID:     game.ID,
			HostID: game.HostID,
			Status: "invited",
			Dice:   make([]int, 5),
		}
		for i, p := range game.Players {
			fresh.Players = append(fresh.Players, kniffelNewPlayer(p.ID, p.Name, i))
		}
		fresh.Note = "Neue Runde – alle drücken BEREIT, dann startet der Gastgeber."
		room.Kniffel = fresh

	default:
		mu.Unlock()
		http.Error(w, "Unbekannte Kniffel-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	result := cloneKniffel(room.Kniffel)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

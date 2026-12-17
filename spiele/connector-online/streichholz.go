package main

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// 21 Streichhölzer, abwechselnd 1 bis 3 nehmen – wer das letzte nimmt, verliert.
// Hölzerzahl, Höchstmenge je Zug und Regel für das letzte Holz sind einstellbar.
const streichholzTotal = 21

type StreichholzGame struct {
	ID        string   `json:"id"`
	RedID     string   `json:"redId"`
	RedName   string   `json:"redName"`
	BlueID    string   `json:"blueId"`
	BlueName  string   `json:"blueName"`
	Total     int      `json:"total"`
	MaxNehmen int      `json:"maxnehmen"`
	Letzter   string   `json:"letzter"`
	Remaining int      `json:"remaining"`
	Taken     []string `json:"taken"` // pro Holz: "", "red" oder "blue"
	Current   string   `json:"current"`
	Status    string   `json:"status"` // invited, active, finished
	Loser     string   `json:"loser,omitempty"`
	Winner    string   `json:"winner,omitempty"`
	Note      string   `json:"note,omitempty"`
	// Bot: Kennung, Stufe und Ziehzeit (nicht im JSON).
	BotID    string    `json:"botId,omitempty"`
	BotStufe string    `json:"-"`
	BotFrist time.Time `json:"-"`
}

func streichholzNewGame(hostID, hostName, guestID, guestName, id string) *StreichholzGame {
	return &StreichholzGame{
		ID:        id,
		RedID:     hostID,
		RedName:   hostName,
		BlueID:    guestID,
		BlueName:  guestName,
		Total:     streichholzTotal,
		MaxNehmen: 3,
		Letzter:   "verliert",
		Remaining: streichholzTotal,
		Taken:     make([]string, streichholzTotal),
		Current:   "red",
		Status:    "invited",
	}
}

func streichholzMaxFuer(g *StreichholzGame) int {
	if g != nil && g.MaxNehmen > 0 {
		return g.MaxNehmen
	}
	return 3
}

func streichholzLetzterFuer(g *StreichholzGame) string {
	if g != nil && g.Letzter == "gewinnt" {
		return "gewinnt"
	}
	return "verliert"
}

func streichholzColorOf(g *StreichholzGame, id string) string {
	if g.RedID == id {
		return "red"
	}
	if g.BlueID == id {
		return "blue"
	}
	return ""
}

func cloneStreichholz(g *StreichholzGame) *StreichholzGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Taken = append([]string(nil), g.Taken...)
	return &c
}

// streichholzNehmen prüft einen Zug und führt ihn aus – für Mensch und Bot
// derselbe Weg. Rückgabe: HTTP-Nummer und Text (0 = genommen).
func streichholzNehmen(g *StreichholzGame, color string, amount int) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	if g.Current != color {
		return http.StatusConflict, "Der andere Spieler ist an der Reihe."
	}
	max := streichholzMaxFuer(g)
	if amount < 1 || amount > max {
		if max == 3 {
			return http.StatusBadRequest, "Es dürfen nur 1, 2 oder 3 Hölzer sein."
		}
		return http.StatusBadRequest, "Es dürfen nur 1 bis " + strconv.Itoa(max) + " Hölzer genommen werden."
	}
	if amount > g.Remaining {
		return http.StatusConflict, "So viele Hölzer liegen nicht mehr."
	}
	for i := g.Remaining - amount; i < g.Remaining; i++ {
		g.Taken[i] = color
	}
	g.Remaining -= amount
	name := g.RedName
	if color == "blue" {
		name = g.BlueName
	}
	if g.Remaining == 0 {
		g.Status = "finished"
		if streichholzLetzterFuer(g) == "gewinnt" {
			g.Winner = color
			if color == "red" {
				g.Loser = "blue"
			} else {
				g.Loser = "red"
			}
			g.Note = name + " nimmt das letzte Streichholz und gewinnt."
		} else {
			g.Loser = color
			if color == "red" {
				g.Winner = "blue"
			} else {
				g.Winner = "red"
			}
			g.Note = name + " nimmt das letzte Streichholz und verliert."
		}
		return 0, ""
	}
	if color == "red" {
		g.Current = "blue"
	} else {
		g.Current = "red"
	}
	g.Note = name + " nimmt " + streichholzAmount(amount) + "."
	g.BotFrist = time.Time{}
	return 0, ""
}

func streichholzHandler(w http.ResponseWriter, r *http.Request) {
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
		streichholzBotTreiben(room.Streichholz, time.Now())
		game := cloneStreichholz(room.Streichholz)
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
		ToID      string `json:"toId"`
		Amount    int    `json:"amount"`
		Stufe     string `json:"stufe"` // nur bei action=bot
		Hoelzer   int    `json:"hoelzer"`
		MaxNehmen int    `json:"maxnehmen"`
		Letzter   string `json:"letzter"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	input.ID = kennung(r)
	input.ToID = strings.TrimSpace(input.ToID)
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
	case "invite":
		target, ok := room.Players[input.ToID]
		if !ok || input.ToID == input.ID {
			mu.Unlock()
			http.Error(w, "Dieser Spieler ist nicht verfügbar.", http.StatusBadRequest)
			return
		}
		if room.Streichholz != nil && !room.gameSlotFree(room.Streichholz.Status, room.Streichholz.RedID, room.Streichholz.BlueID) {
			mu.Unlock()
			http.Error(w, "In diesem Spielraum läuft bereits eine Streichholz-Partie oder Einladung.", http.StatusConflict)
			return
		}
		hoelzer := input.Hoelzer
		if hoelzer == 0 {
			hoelzer = streichholzTotal
		}
		if hoelzer != 15 && hoelzer != 21 && hoelzer != 31 {
			mu.Unlock()
			http.Error(w, "Es müssen 15, 21 oder 31 Hölzer sein.", http.StatusBadRequest)
			return
		}
		maxNehmen := input.MaxNehmen
		if maxNehmen == 0 {
			maxNehmen = 3
		}
		if maxNehmen != 2 && maxNehmen != 3 && maxNehmen != 4 {
			mu.Unlock()
			http.Error(w, "Es dürfen 2, 3 oder 4 Hölzer je Zug sein.", http.StatusBadRequest)
			return
		}
		letzter := strings.ToLower(strings.TrimSpace(input.Letzter))
		if letzter == "" {
			letzter = "verliert"
		}
		if letzter != "verliert" && letzter != "gewinnt" {
			mu.Unlock()
			http.Error(w, "Letztes Holz muss verlieren oder gewinnen.", http.StatusBadRequest)
			return
		}
		spiel := streichholzNewGame(input.ID, player.Name, input.ToID, target.Name, randomCode())
		spiel.Total = hoelzer
		spiel.Remaining = hoelzer
		spiel.Taken = make([]string, hoelzer)
		spiel.MaxNehmen = maxNehmen
		spiel.Letzter = letzter
		room.Streichholz = spiel
		room.addMessage(Message{
			Name:       player.Name,
			Text:       "lädt dich zum Streichholzspiel ein.",
			Time:       uhrzeit(time.Now()),
			SenderID:   input.ID,
			ToID:       input.ToID,
			ToName:     target.Name,
			Whisper:    true,
			GameInvite: true,
			Game:       "streichholzspiel",
			GameID:     room.Streichholz.ID,
		})

	case "accept":
		game := room.Streichholz
		if game == nil || game.Status != "invited" || game.BlueID != input.ID {
			mu.Unlock()
			http.Error(w, "Diese Einladung ist nicht mehr verfügbar.", http.StatusConflict)
			return
		}
		game.Status = "active"
		game.Note = ""

	case "decline":
		game := room.Streichholz
		if game == nil || game.Status != "invited" || game.BlueID != input.ID {
			mu.Unlock()
			http.Error(w, "Diese Einladung ist nicht mehr verfügbar.", http.StatusConflict)
			return
		}
		game.Status = "declined"

	case "take":
		game := room.Streichholz
		if game == nil || game.Status != "active" {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine aktive Partie.", http.StatusConflict)
			return
		}
		color := streichholzColorOf(game, input.ID)
		if color == "" {
			mu.Unlock()
			http.Error(w, "Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		if nr, text := streichholzNehmen(game, color, input.Amount); nr != 0 {
			mu.Unlock()
			http.Error(w, text, nr)
			return
		}

	case "reset":
		game := room.Streichholz
		if game == nil || game.Status != "finished" || (input.ID != game.RedID && input.ID != game.BlueID) {
			mu.Unlock()
			http.Error(w, "Eine neue Runde ist erst nach Spielende möglich.", http.StatusConflict)
			return
		}
		total := game.Total
		if total <= 0 {
			total = streichholzTotal
		}
		fresh := streichholzNewGame(game.RedID, game.RedName, game.BlueID, game.BlueName, game.ID)
		fresh.Total = total
		fresh.Remaining = total
		fresh.Taken = make([]string, total)
		fresh.MaxNehmen = streichholzMaxFuer(game)
		fresh.Letzter = streichholzLetzterFuer(game)
		fresh.Status = "active"
		fresh.BotID = game.BotID
		fresh.BotStufe = game.BotStufe
		room.Streichholz = fresh

	default:
		mu.Unlock()
		http.Error(w, "Unbekannte Streichholz-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	result := cloneStreichholz(room.Streichholz)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

func streichholzAmount(n int) string {
	if n == 1 {
		return "ein Holz"
	}
	return string(rune('0'+n)) + " Hölzer"
}

package main

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// PaareResult ist das Ergebnis eines Spielers: gebrauchte Zeit in Millisekunden
// und Anzahl der Fehlversuche.
type PaareResult struct {
	Time     int64 `json:"time"`
	Mistakes int   `json:"mistakes"`
}

// PaareSpieler ist ein Teilnehmer einer Partie Paare finden.
type PaareSpieler struct {
	ID   string       `json:"id"`
	Name string       `json:"name"`
	Done *PaareResult `json:"done,omitempty"`
}

// PaareGame ist eine Partie "Paare finden". Alle Spieler lösen dasselbe Brett
// gleichzeitig; wer schneller fertig ist, gewinnt. RedID/BlueID bleiben fuer
// die alten Zweierpartien und den Bot erhalten; Spieler traegt zwei bis drei
// Teilnehmer.
type PaareGame struct {
	ID         string         `json:"id"`
	RedID      string         `json:"redId"`
	RedName    string         `json:"redName"`
	BlueID     string         `json:"blueId"`
	BlueName   string         `json:"blueName"`
	Kind       string         `json:"kind"`  // "numbers", "letters", "symbols"
	Pairs      int            `json:"pairs"` // 1..12
	Status     string         `json:"status"`
	Spieler    []PaareSpieler `json:"spieler,omitempty"`
	Anzahl     int            `json:"anzahl,omitempty"`
	RedDone    *PaareResult   `json:"redDone,omitempty"`
	BlueDone   *PaareResult   `json:"blueDone,omitempty"`
	Winner     string         `json:"winner,omitempty"` // "red", "blue", "draw" (bei 2), sonst Gewinner-ID
	GewinnerID string         `json:"gewinnerId,omitempty"`

	Bots     []string     `json:"bots,omitempty"`
	BotStufe string       `json:"botStufe,omitempty"`
	BotFrist time.Time    `json:"-"`
	BotPlan  *PaareResult `json:"-"`
}

// paareSpielerIDs nennt alle Sitze einer Partie – fuer alte Partien rot/blau,
// fuer neue die Spielerliste.
func paareSpielerIDs(g *PaareGame) []string {
	if g == nil {
		return nil
	}
	ids := []string{}
	if len(g.Spieler) > 0 {
		for _, sp := range g.Spieler {
			if sp.ID != "" && !enthaelt(ids, sp.ID) {
				ids = append(ids, sp.ID)
			}
		}
		return ids
	}
	for _, id := range []string{g.RedID, g.BlueID} {
		if id != "" && !enthaelt(ids, id) {
			ids = append(ids, id)
		}
	}
	return ids
}

func paareSpielerIndex(g *PaareGame, id string) int {
	if g == nil || id == "" {
		return -1
	}
	if len(g.Spieler) > 0 {
		for i := range g.Spieler {
			if g.Spieler[i].ID == id {
				return i
			}
		}
		return -1
	}
	if id == g.RedID {
		return 0
	}
	if id == g.BlueID {
		return 1
	}
	return -1
}

// paareAlleFertig sagt, ob alle Sitze ihr Ergebnis gemeldet haben.
func paareAlleFertig(g *PaareGame) bool {
	if g == nil {
		return false
	}
	if len(g.Spieler) > 0 {
		if len(g.Spieler) == 0 {
			return false
		}
		for _, sp := range g.Spieler {
			if sp.Done == nil {
				return false
			}
		}
		return true
	}
	return g.RedDone != nil && g.BlueDone != nil
}

// paareGesamtErgebnis liefert Sieger und Gewinner-ID aus allen Ergebnissen.
func paareGesamtErgebnis(g *PaareGame) (string, string) {
	type kand struct {
		id  string
		res *PaareResult
	}
	liste := []kand{}
	if g == nil {
		return "", ""
	}
	if len(g.Spieler) > 0 {
		for _, sp := range g.Spieler {
			if sp.Done == nil {
				return "", ""
			}
			liste = append(liste, kand{id: sp.ID, res: sp.Done})
		}
	} else {
		if g.RedDone == nil || g.BlueDone == nil {
			return "", ""
		}
		liste = append(liste, kand{id: g.RedID, res: g.RedDone}, kand{id: g.BlueID, res: g.BlueDone})
	}
	if len(liste) == 0 {
		return "", ""
	}
	best := liste[0]
	gleich := false
	for _, k := range liste[1:] {
		if k.res.Time < best.res.Time || (k.res.Time == best.res.Time && k.res.Mistakes < best.res.Mistakes) {
			best = k
			gleich = false
		} else if k.res.Time == best.res.Time && k.res.Mistakes == best.res.Mistakes {
			gleich = true
		}
	}
	if gleich {
		if len(liste) == 2 {
			return "draw", "draw"
		}
		return "draw", "draw"
	}
	if len(liste) == 2 && len(g.Spieler) == 0 {
		if best.id == g.RedID {
			return "red", best.id
		}
		if best.id == g.BlueID {
			return "blue", best.id
		}
	}
	if len(liste) == 2 && len(g.Spieler) > 0 {
		if best.id == g.RedID {
			return "red", best.id
		}
		if best.id == g.BlueID {
			return "blue", best.id
		}
	}
	return best.id, best.id
}

var paareKinds = []string{"numbers", "letters", "symbols"}

func paareKindValid(kind string) bool {
	for _, known := range paareKinds {
		if kind == known {
			return true
		}
	}
	return false
}

// paareKindName ist die deutsche Bezeichnung der Zeichenart (für Meldungen).
func paareKindName(kind string) string {
	switch kind {
	case "numbers":
		return "Zahlen"
	case "letters":
		return "Buchstaben"
	case "symbols":
		return "Sonderzeichen"
	}
	return kind
}

// paareWinner ermittelt den Sieger. Bei gleicher Zeit entscheiden die Fehler.
func paareWinner(g *PaareGame) string {
	if g.RedDone == nil || g.BlueDone == nil {
		return ""
	}
	switch {
	case g.RedDone.Time < g.BlueDone.Time:
		return "red"
	case g.BlueDone.Time < g.RedDone.Time:
		return "blue"
	}
	switch {
	case g.RedDone.Mistakes < g.BlueDone.Mistakes:
		return "red"
	case g.BlueDone.Mistakes < g.RedDone.Mistakes:
		return "blue"
	}
	return "draw"
}

func paareHandler(w http.ResponseWriter, r *http.Request) {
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
		paareBotTreiben(room, time.Now())
		game := clonePaare(room.Paare)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID          string `json:"id"`
		ToID        string `json:"toId"`
		Kind        string `json:"kind"`
		Art         string `json:"art"`
		Pairs       int    `json:"pairs"`
		Paare       int    `json:"paare"`
		Spielerzahl int    `json:"spielerzahl"`
		Anzahl      int    `json:"anzahl"`
		Time        int64  `json:"time"`
		Mistakes    int    `json:"mistakes"`
		Stufe       string `json:"stufe"`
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
	case "create":
		if room.Paare != nil && !room.gameSlotFree(room.Paare.Status, paareSpielerIDs(room.Paare)...) {
			mu.Unlock()
			http.Error(w, "In diesem Spielraum läuft bereits eine Paare-Partie oder Einladung.", http.StatusConflict)
			return
		}
		anzahl := input.Spielerzahl
		if anzahl == 0 {
			anzahl = input.Anzahl
		}
		if anzahl == 0 {
			anzahl = 2
		}
		if anzahl < 2 || anzahl > 3 {
			mu.Unlock()
			http.Error(w, "Paare finden geht mit 2 oder 3 Spielern.", http.StatusBadRequest)
			return
		}
		pairs := input.Pairs
		if pairs == 0 {
			pairs = input.Paare
		}
		if pairs < 1 || pairs > 12 {
			mu.Unlock()
			http.Error(w, "Bitte 1 bis 12 Paare wählen.", http.StatusBadRequest)
			return
		}
		kind := strings.ToLower(strings.TrimSpace(input.Kind))
		if kind == "" {
			kind = strings.ToLower(strings.TrimSpace(input.Art))
		}
		if kind == "" {
			kind = "numbers"
		}
		if !paareKindValid(kind) {
			mu.Unlock()
			http.Error(w, "Bitte Zahlen, Buchstaben oder Sonderzeichen wählen.", http.StatusBadRequest)
			return
		}
		room.Paare = &PaareGame{
			ID:      randomCode(),
			RedID:   input.ID,
			RedName: player.Name,
			Kind:    kind,
			Pairs:   pairs,
			Status:  "invited",
			Anzahl:  anzahl,
			Spieler: []PaareSpieler{{ID: input.ID, Name: player.Name}},
		}
		room.addMessage(Message{
			Name: player.Name,
			Text: "eröffnet Paare finden (" + strconv.Itoa(pairs) + " Paare · " + paareKindName(kind) + " · " + strconv.Itoa(anzahl) + " Spieler).",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "join":
		game := room.Paare
		if game == nil || game.Status != "invited" || len(game.Spieler) == 0 {
			mu.Unlock()
			http.Error(w, "Es steht gerade keine offene Paare-Einladung.", http.StatusConflict)
			return
		}
		if paareSpielerIndex(game, input.ID) >= 0 {
			break
		}
		if game.Anzahl <= 0 {
			game.Anzahl = 2
		}
		if len(game.Spieler) >= game.Anzahl {
			mu.Unlock()
			http.Error(w, "Diese Paare-Partie ist schon voll.", http.StatusConflict)
			return
		}
		game.Spieler = append(game.Spieler, PaareSpieler{ID: input.ID, Name: player.Name})
		if len(game.Spieler) == 2 && game.BlueID == "" {
			game.BlueID = input.ID
			game.BlueName = player.Name
		}

	case "start":
		game := room.Paare
		if game == nil || game.Status != "invited" || len(game.Spieler) == 0 {
			mu.Unlock()
			http.Error(w, "Es wartet keine Paare-Partie auf den Start.", http.StatusConflict)
			return
		}
		if game.RedID != input.ID {
			mu.Unlock()
			http.Error(w, "Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		if game.Anzahl <= 0 {
			game.Anzahl = 2
		}
		if len(game.Spieler) < game.Anzahl {
			mu.Unlock()
			http.Error(w, "Es fehlen noch Spieler.", http.StatusConflict)
			return
		}
		game.Status = "active"

	case "invite":
		target, ok := room.Players[input.ToID]
		if !ok || input.ToID == input.ID {
			mu.Unlock()
			http.Error(w, "Dieser Spieler ist nicht verfügbar.", http.StatusBadRequest)
			return
		}
		if room.Paare != nil && !room.gameSlotFree(room.Paare.Status, paareSpielerIDs(room.Paare)...) {
			mu.Unlock()
			http.Error(w, "In diesem Spielraum läuft bereits eine Paare-Partie oder Einladung.", http.StatusConflict)
			return
		}
		pairs := input.Pairs
		if pairs < 1 {
			pairs = 8
		}
		if pairs > 12 {
			pairs = 12
		}
		// Der Einladende bestimmt, welche Zeichen auf dem Brett liegen.
		// Ohne gültige Angabe wählt der Server zufällig.
		kind := strings.ToLower(strings.TrimSpace(input.Kind))
		if !paareKindValid(kind) {
			kind = paareKinds[int(time.Now().UnixNano())%len(paareKinds)]
		}
		room.Paare = &PaareGame{
			ID:       randomCode(),
			RedID:    input.ID,
			RedName:  player.Name,
			BlueID:   input.ToID,
			BlueName: target.Name,
			Kind:     kind,
			Pairs:    pairs,
			Status:   "invited",
			Anzahl:   2,
			Spieler:  []PaareSpieler{{ID: input.ID, Name: player.Name}, {ID: input.ToID, Name: target.Name}},
		}
		room.addMessage(Message{
			Name:       player.Name,
			Text:       "lädt dich zu Paare finden ein (" + strconv.Itoa(pairs) + " Paare · " + paareKindName(kind) + ").",
			Time:       uhrzeit(time.Now()),
			SenderID:   input.ID,
			ToID:       input.ToID,
			ToName:     target.Name,
			Whisper:    true,
			GameInvite: true,
			Game:       "paare",
			GameID:     room.Paare.ID,
		})

	case "accept":
		game := room.Paare
		if game == nil || game.Status != "invited" || game.BlueID != input.ID {
			mu.Unlock()
			http.Error(w, "Diese Einladung ist nicht mehr verfügbar.", http.StatusConflict)
			return
		}
		game.Status = "active"

	case "decline":
		game := room.Paare
		if game == nil || game.Status != "invited" || game.BlueID != input.ID {
			mu.Unlock()
			http.Error(w, "Diese Einladung ist nicht mehr verfügbar.", http.StatusConflict)
			return
		}
		game.Status = "declined"

	case "done", "reset":
		if status, meldung := paareAktion(room, input.ID, action, input.Time, input.Mistakes); meldung != "" {
			mu.Unlock()
			http.Error(w, meldung, status)
			return
		}

	default:
		mu.Unlock()
		http.Error(w, "Unbekannte Paare-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	result := clonePaare(room.Paare)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

/* ---------------------------------------------------------------------------
   Gemeinsame Prüfung für Menschen und Bots
   ------------------------------------------------------------------------- */

// paareAktion nimmt ein Ergebnis an oder startet eine neue Runde – für
// Menschen und Bots dieselbe Prüfung.
func paareAktion(room *Room, id, aktion string, zeit int64, fehler int) (int, string) {
	game := room.Paare
	switch aktion {
	case "done":
		if game == nil || (game.Status != "active" && game.Status != "finished") {
			return http.StatusConflict, "Es läuft gerade keine Partie."
		}
		if zeit <= 0 {
			zeit = 1
		}
		if fehler < 0 {
			fehler = 0
		}
		result := &PaareResult{Time: zeit, Mistakes: fehler}
		if len(game.Spieler) > 0 {
			idx := paareSpielerIndex(game, id)
			if idx < 0 {
				return http.StatusForbidden, "Du gehörst nicht zu dieser Partie."
			}
			if game.Spieler[idx].Done != nil {
				return http.StatusConflict, "Ergebnis wurde bereits gemeldet."
			}
			game.Spieler[idx].Done = result
			if id == game.RedID {
				game.RedDone = result
			} else if id == game.BlueID {
				game.BlueDone = result
			}
			if paareAlleFertig(game) {
				game.Winner, game.GewinnerID = paareGesamtErgebnis(game)
				game.Status = "finished"
			}
		} else {
			switch id {
			case game.RedID:
				if game.RedDone != nil {
					return http.StatusConflict, "Ergebnis wurde bereits gemeldet."
				}
				game.RedDone = result
			case game.BlueID:
				if game.BlueDone != nil {
					return http.StatusConflict, "Ergebnis wurde bereits gemeldet."
				}
				game.BlueDone = result
			default:
				return http.StatusForbidden, "Du gehörst nicht zu dieser Partie."
			}
			if game.RedDone != nil && game.BlueDone != nil {
				game.Winner = paareWinner(game)
				game.GewinnerID = game.Winner
				game.Status = "finished"
			}
		}

	case "reset":
		if game == nil || game.Status != "finished" || paareSpielerIndex(game, id) < 0 {
			return http.StatusConflict, "Eine neue Runde ist erst nach Spielende möglich."
		}
		game.ID = randomCode() // neuer Seed, damit alle ein frisches Brett bekommen
		game.RedDone = nil
		game.BlueDone = nil
		game.Winner = ""
		game.GewinnerID = ""
		for i := range game.Spieler {
			game.Spieler[i].Done = nil
		}
		game.Status = "active"
		if len(game.Bots) > 0 {
			game.BotPlan = paareBotPlan(game, game.BotStufe)
			game.BotFrist = time.Now().Add(time.Duration(game.BotPlan.Time) * time.Millisecond)
		}

	default:
		return http.StatusBadRequest, "Unbekannte Paare-Aktion."
	}

	return 0, ""
}

package main

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"
)

type GenericGameSession struct {
	ID        string `json:"id"`
	GameType  string `json:"gameType"` // "tictactoe", "viergewinnt", "dame", etc.
	Player1ID string `json:"player1Id"`
	Player1   string `json:"player1"`
	Player2ID string `json:"player2Id"`
	Player2   string `json:"player2"`
	Status    string `json:"status"` // "invited", "active", "declined", "finished"
	State     any    `json:"state"`  // arbitrary game state
}

type DameGame struct {
	ID       string             `json:"id"`
	RedID    string             `json:"redId"`
	RedName  string             `json:"redName"`
	BlueID   string             `json:"blueId"`
	BlueName string             `json:"blueName"`
	Board    [][]map[string]any `json:"board"`    // 8x8 cells: null or {color: "red"|"blue", king: bool}
	Current  string             `json:"current"`  // "red" or "blue"
	Variante string             `json:"variante"` // "standard" oder "rueckwaertsschlagen"
	Status   string             `json:"status"`   // "invited", "active", "declined", "finished"
	Winner   string             `json:"winner,omitempty"`
	BotID    string             `json:"botId,omitempty"`
	BotStufe string             `json:"-"`
	BotFrist time.Time          `json:"-"`
	Ruhe     int                `json:"-"`
}

const (
	dameStandard    = "standard"
	dameRueckwaerts = "rueckwaertsschlagen"
)

// dameVariante prüft die Regelvariante. Leer oder unbekannt heißt
// "Deutsche Dame (Standard)". Dieselben Werte stehen in dame-regeln.js und
// in der Spieleliste (multiplayer-register.js).
func dameVariante(wert string) string {
	if strings.ToLower(strings.TrimSpace(wert)) == dameRueckwaerts {
		return dameRueckwaerts
	}
	return dameStandard
}

func dameVarianteText(wert string) string {
	if dameVariante(wert) == dameRueckwaerts {
		return "Dame mit Rückwärtsschlagen"
	}
	return "Deutsche Dame (Standard)"
}

func newDameBoard() [][]map[string]any {
	board := make([][]map[string]any, 8)
	for r := 0; r < 8; r++ {
		board[r] = make([]map[string]any, 8)
		for c := 0; c < 8; c++ {
			if (r+c)%2 != 0 {
				if r < 3 {
					board[r][c] = map[string]any{"color": "blue", "king": false}
				} else if r > 4 {
					board[r][c] = map[string]any{"color": "red", "king": false}
				}
			}
		}
	}
	return board
}

func dameColor(cell map[string]any) string {
	if cell == nil {
		return ""
	}
	color, _ := cell["color"].(string)
	if color != "red" && color != "blue" {
		return ""
	}
	return color
}

func dameIsKing(cell map[string]any) bool {
	if cell == nil {
		return false
	}
	king, _ := cell["king"].(bool)
	return king
}

func dameCellValid(cell map[string]any) bool {
	if cell == nil {
		return true
	}
	if _, ok := cell["color"].(string); !ok {
		return false
	}
	if dameColor(cell) == "" {
		return false
	}
	_, ok := cell["king"].(bool)
	return ok
}

func otherDameColor(color string) string {
	if color == "red" {
		return "blue"
	}
	return "red"
}

func absInt(v int) int {
	if v < 0 {
		return -v
	}
	return v
}

// validateDameBoard prüft, ob next ein legaler Zug von color auf prev ist.
// Ein Zug darf ein einzelner Schritt oder eine ganze Schlagkette sein; die
// Figuren und das Brett bleiben die Wahrheit, ein Client kann also nichts
// erfinden. Die Regeln selbst (Schlagzwang, Ketten, Dame) liegen im Spiel.
// Die Regelvariante entscheidet, ob ein Mann auch rückwärts schlagen darf.
func validateDameBoard(prev, next [][]map[string]any, color, variante string) error {
	if len(prev) != 8 || len(next) != 8 {
		return errors.New("ungültiges Brett")
	}
	for r := 0; r < 8; r++ {
		if len(prev[r]) != 8 || len(next[r]) != 8 {
			return errors.New("ungültiges Brett")
		}
		for c := 0; c < 8; c++ {
			if !dameCellValid(prev[r][c]) || !dameCellValid(next[r][c]) {
				return errors.New("ungültiges Brett")
			}
		}
	}

	// Eigene Figuren bleiben vollständig, gegnerische dürfen nur verschwinden.
	eigeneVor, eigeneNach := 0, 0
	for r := 0; r < 8; r++ {
		for c := 0; c < 8; c++ {
			vor, nach := dameColor(prev[r][c]), dameColor(next[r][c])
			if vor == color {
				eigeneVor++
			}
			if nach == color {
				eigeneNach++
			}
			if vor != "" && next[r][c] != nil && nach == "" {
				return errors.New("ungültiges Brett")
			}
			if vor != "" && vor == nach && dameIsKing(prev[r][c]) != dameIsKing(next[r][c]) {
				return errors.New("Figuren dürfen nicht verändert werden")
			}
		}
	}
	if eigeneVor != eigeneNach {
		return errors.New("Figurenanzahl stimmt nicht")
	}
	if dameZugPasst(prev, next, color, variante) {
		return nil
	}
	return errors.New("kein gültiger Zug")
}

func dameKopie(board [][]map[string]any) [][]map[string]any {
	kopie := make([][]map[string]any, 8)
	for r := 0; r < 8; r++ {
		kopie[r] = make([]map[string]any, 8)
		for c := 0; c < 8; c++ {
			if board[r][c] == nil {
				continue
			}
			kopie[r][c] = map[string]any{
				"color": board[r][c]["color"],
				"king":  dameIsKing(board[r][c]),
			}
		}
	}
	return kopie
}

func dameBretterGleich(a, b [][]map[string]any) bool {
	for r := 0; r < 8; r++ {
		for c := 0; c < 8; c++ {
			if dameColor(a[r][c]) != dameColor(b[r][c]) || dameIsKing(a[r][c]) != dameIsKing(b[r][c]) {
				return false
			}
		}
	}
	return true
}

// dameSpruenge liefert alle Einzelsprünge der Figur: nachR, nachC, schlagR, schlagC.
// In der Standardvariante schlägt ein Mann nur vorwärts, mit Rückwärtsschlagen
// in alle vier Diagonalen. Die Dame schlägt immer in alle vier Diagonalen.
func dameSpruenge(board [][]map[string]any, r, c int, variante string) [][4]int {
	out := [][4]int{}
	p := board[r][c]
	if p == nil {
		return out
	}
	farbe := dameColor(p)
	king := dameIsKing(p)
	richtungen := [][2]int{{1, 1}, {1, -1}, {-1, 1}, {-1, -1}}
	if !king && dameVariante(variante) != dameRueckwaerts {
		if farbe == "red" {
			richtungen = [][2]int{{-1, -1}, {-1, 1}}
		} else {
			richtungen = [][2]int{{1, -1}, {1, 1}}
		}
	}
	for _, d := range richtungen {
		if king {
			rr, cc := r+d[0], c+d[1]
			for rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && board[rr][cc] == nil {
				rr += d[0]
				cc += d[1]
			}
			if rr < 0 || rr >= 8 || cc < 0 || cc >= 8 {
				continue
			}
			if dameColor(board[rr][cc]) == farbe || dameColor(board[rr][cc]) == "" {
				continue
			}
			lr, lc := rr+d[0], cc+d[1]
			if lr >= 0 && lr < 8 && lc >= 0 && lc < 8 && board[lr][lc] == nil {
				out = append(out, [4]int{lr, lc, rr, cc})
			}
			continue
		}
		mr, mc := r+d[0], c+d[1]
		lr, lc := r+2*d[0], c+2*d[1]
		if mr < 0 || mr >= 8 || mc < 0 || mc >= 8 || lr < 0 || lr >= 8 || lc < 0 || lc >= 8 {
			continue
		}
		if dameColor(board[mr][mc]) != "" && dameColor(board[mr][mc]) != farbe && board[lr][lc] == nil {
			out = append(out, [4]int{lr, lc, mr, mc})
		}
	}
	return out
}

func dameSchritte(board [][]map[string]any, r, c int) [][2]int {
	out := [][2]int{}
	p := board[r][c]
	if p == nil {
		return out
	}
	farbe := dameColor(p)
	king := dameIsKing(p)
	rich := [][2]int{{1, 1}, {1, -1}, {-1, 1}, {-1, -1}}
	if !king {
		if farbe == "red" {
			rich = [][2]int{{-1, -1}, {-1, 1}}
		} else {
			rich = [][2]int{{1, -1}, {1, 1}}
		}
	}
	for _, d := range rich {
		rr, cc := r+d[0], c+d[1]
		for rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && board[rr][cc] == nil {
			out = append(out, [2]int{rr, cc})
			if !king {
				break
			}
			rr += d[0]
			cc += d[1]
		}
	}
	return out
}

func dameHatSchlagJa(board [][]map[string]any, farbe, variante string) bool {
	for r := 0; r < 8; r++ {
		for c := 0; c < 8; c++ {
			if dameColor(board[r][c]) == farbe && len(dameSpruenge(board, r, c, variante)) > 0 {
				return true
			}
		}
	}
	return false
}

func dameKettePasst(board [][]map[string]any, r, c int, ziel [][]map[string]any, variante string) bool {
	spruenge := dameSpruenge(board, r, c, variante)
	if len(spruenge) == 0 {
		return dameBretterGleich(board, ziel)
	}
	p := board[r][c]
	king := dameIsKing(p)
	farbe := dameColor(p)
	for _, s := range spruenge {
		nb := dameKopie(board)
		nb[r][c] = nil
		nb[s[2]][s[3]] = nil
		neu := map[string]any{"color": farbe, "king": king}
		geworden := false
		if !king && ((farbe == "red" && s[0] == 0) || (farbe == "blue" && s[0] == 7)) {
			neu["king"] = true
			geworden = true
		}
		nb[s[0]][s[1]] = neu
		if geworden {
			if dameBretterGleich(nb, ziel) {
				return true
			}
			continue
		}
		if dameKettePasst(nb, s[0], s[1], ziel, variante) {
			return true
		}
	}
	return false
}

func dameZugPasst(prev, next [][]map[string]any, farbe, variante string) bool {
	pflicht := dameHatSchlagJa(prev, farbe, variante)
	for r := 0; r < 8; r++ {
		for c := 0; c < 8; c++ {
			if dameColor(prev[r][c]) != farbe {
				continue
			}
			if pflicht {
				if len(dameSpruenge(prev, r, c, variante)) > 0 && dameKettePasst(prev, r, c, next, variante) {
					return true
				}
				continue
			}
			for _, s := range dameSchritte(prev, r, c) {
				nb := dameKopie(prev)
				nb[r][c] = nil
				king := dameIsKing(prev[r][c])
				if !king && ((farbe == "red" && s[0] == 0) || (farbe == "blue" && s[0] == 7)) {
					king = true
				}
				nb[s[0]][s[1]] = map[string]any{"color": farbe, "king": king}
				if dameBretterGleich(nb, next) {
					return true
				}
			}
		}
	}
	return false
}

// dameHasAnyMove meldet, ob color überhaupt noch ziehen kann. Es gelten genau
// die Züge aus dameSpruenge und dameSchritte: ein Mann geht nur vorwärts, die
// Dame die ganze Diagonale; ob ein Mann rückwärts schlagen darf, sagt die
// Regelvariante. Dieselbe Regel steht in dame-regeln.js (hatZug).
func dameHasAnyMove(board [][]map[string]any, color, variante string) bool {
	if len(board) != 8 {
		return false
	}
	for r := 0; r < 8; r++ {
		if len(board[r]) != 8 {
			return false
		}
	}
	if dameHatSchlagJa(board, color, variante) {
		return true
	}
	for r := 0; r < 8; r++ {
		for c := 0; c < 8; c++ {
			if dameColor(board[r][c]) == color && len(dameSchritte(board, r, c)) > 0 {
				return true
			}
		}
	}
	return false
}

func dameHandler(w http.ResponseWriter, r *http.Request) {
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
		dameBotTreiben(room.Dame, time.Now())
		game := cloneDame(room.Dame)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID       string             `json:"id"`
		ToID     string             `json:"toId"`
		Board    [][]map[string]any `json:"board"`
		Stufe    string             `json:"stufe"`
		Variante string             `json:"variante"`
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
		if room.Dame != nil && !room.gameSlotFree(room.Dame.Status, room.Dame.RedID, room.Dame.BlueID) {
			mu.Unlock()
			http.Error(w, "In diesem Spielraum läuft bereits eine Dame-Partie oder Einladung.", http.StatusConflict)
			return
		}
		room.Dame = &DameGame{
			ID:       randomCode(),
			RedID:    input.ID,
			RedName:  player.Name,
			BlueID:   input.ToID,
			BlueName: target.Name,
			Board:    newDameBoard(),
			Current:  "red",
			Variante: dameVariante(input.Variante),
			Status:   "invited",
		}
		room.addMessage(Message{
			Name:       player.Name,
			Text:       "lädt dich zu Dame ein.",
			Time:       uhrzeit(time.Now()),
			SenderID:   input.ID,
			ToID:       input.ToID,
			ToName:     target.Name,
			Whisper:    true,
			GameInvite: true,
			Game:       "dame",
			GameID:     room.Dame.ID,
		})

	case "accept":
		game := room.Dame
		if game == nil || game.Status != "invited" || game.BlueID != input.ID {
			mu.Unlock()
			http.Error(w, "Diese Einladung ist nicht mehr verfügbar.", http.StatusConflict)
			return
		}
		game.Status = "active"

	case "decline":
		game := room.Dame
		if game == nil || game.Status != "invited" || game.BlueID != input.ID {
			mu.Unlock()
			http.Error(w, "Diese Einladung ist nicht mehr verfügbar.", http.StatusConflict)
			return
		}
		game.Status = "declined"

	case "move":
		game := room.Dame
		if game == nil || game.Status != "active" {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine aktive Partie.", http.StatusConflict)
			return
		}
		color := ""
		switch input.ID {
		case game.RedID:
			color = "red"
		case game.BlueID:
			color = "blue"
		}
		if color == "" {
			mu.Unlock()
			http.Error(w, "Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		if game.Current != color {
			mu.Unlock()
			http.Error(w, "Der andere Spieler ist an der Reihe.", http.StatusConflict)
			return
		}
		if input.Board == nil {
			mu.Unlock()
			http.Error(w, "Kein Spielbrett übermittelt.", http.StatusBadRequest)
			return
		}
		variante := dameVariante(game.Variante)
		if err := validateDameBoard(game.Board, input.Board, color, variante); err != nil {
			mu.Unlock()
			http.Error(w, "Ungültiger Zug: "+err.Error(), http.StatusBadRequest)
			return
		}
		// Der Server entscheidet, wer als Nächstes zieht und wer gewonnen hat.
		vorher := 0
		for r := 0; r < 8; r++ {
			for c := 0; c < 8; c++ {
				if dameColor(game.Board[r][c]) != "" && dameColor(game.Board[r][c]) != color {
					vorher++
				}
			}
		}
		game.Board = input.Board
		game.Current = otherDameColor(color)
		nachher := 0
		for r := 0; r < 8; r++ {
			for c := 0; c < 8; c++ {
				if dameColor(game.Board[r][c]) != "" && dameColor(game.Board[r][c]) != color {
					nachher++
				}
			}
		}
		if nachher < vorher {
			game.Ruhe = 0
		} else {
			game.Ruhe++
		}
		if !dameHasAnyMove(game.Board, game.Current, variante) {
			game.Winner = color
			game.Status = "finished"
		} else if game.Ruhe >= 100 {
			game.Status = "finished"
			game.Winner = "draw"
		}

	case "reset":
		game := room.Dame
		if game == nil || game.Status != "finished" || (input.ID != game.RedID && input.ID != game.BlueID) {
			mu.Unlock()
			http.Error(w, "Eine neue Runde ist erst nach Spielende möglich.", http.StatusConflict)
			return
		}
		game.Board = newDameBoard()
		game.Current = "red"
		game.Winner = ""
		game.Ruhe = 0
		game.Status = "active"

	default:
		mu.Unlock()
		http.Error(w, "Unbekannte Dame-Aktion.", http.StatusBadRequest)
		return
	}

	if room.Dame != nil && room.Dame.BotID != "" && input.ID != room.Dame.BotID {
		room.Dame.BotFrist = time.Time{}
	}
	room.LastActive = time.Now()
	result := cloneDame(room.Dame)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

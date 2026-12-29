package main

import "time"

/* ===========================================================================
   BOT FÜR DAME

   Der Bot benutzt dieselben Regeln wie Mensch und Serverprüfung
   (dameSpruenge, dameSchritte, dameHatSchlagJa, dameZugPasst):

   - Ein normaler Schritt endet den Zug sofort.
   - Besteht Schlagzwang, wird nur geschlagen.
   - Nach einem Schlag springt dieselbe Figur weiter, solange ein weiterer
     Sprung möglich ist; jeder weitere Sprung schlägt einen Gegner.
   - Die Umwandlung zur Dame beendet den Zug.
   - Ein Mann zieht nur vorwärts. Schlagen darf er in der Standardvariante
     nur vorwärts, mit Rückwärtsschlagen in beide Richtungen. Die Dame zieht
     und schlägt in beide Richtungen über die ganze Diagonale; sie schlägt je
     Sprung genau einen Gegner und landet direkt dahinter.
   - Die Regelvariante steht in DameGame.Variante (standard oder
     rueckwaertsschlagen) und gilt für Mensch, Bot und Serverprüfung gleich.

   Stufen:
     leicht  – nimmt zu 40 % irgendeinen erlaubten Zug, sonst einen Schritt
               voraus (schlagen vor laufen).
     mittel  – zwei Züge voraus.
     schwer  – drei Züge voraus mit Alpha-Beta; Damen und die eigene Grundreihe
               zählen dabei mehr.
   =========================================================================== */

type dameBotSchritt struct {
	vonR, vonC       int
	nachR, nachC     int
	schlagR, schlagC int // -1, -1 bei einem Schritt ohne Schlag
}

type dameBotZug struct {
	weg   []dameBotSchritt
	brett [][]map[string]any // Endbrett nach dem vollständigen Zug
}

func dameBotFarbe(g *DameGame) string {
	if g == nil || g.BotID == "" {
		return ""
	}
	if g.RedID == g.BotID {
		return "red"
	}
	if g.BlueID == g.BotID {
		return "blue"
	}
	return ""
}

func dameBotTreiben(g *DameGame, jetzt time.Time) bool {
	farbe := dameBotFarbe(g)
	if farbe == "" || g.Status != "active" || g.Current != farbe {
		return false
	}
	if g.BotFrist.IsZero() {
		g.BotFrist = jetzt.Add(botWartezeit(g.BotStufe))
		return false
	}
	if jetzt.Before(g.BotFrist) {
		return false
	}
	g.BotFrist = time.Time{}
	zug, ok := dameBotZugWahl(g, farbe, g.BotStufe)
	if !ok {
		return false
	}
	return dameBotAnwenden(g, farbe, zug)
}

// dameBotWende führt einen einzelnen Schritt oder Sprung auf einer Kopie aus
// und meldet, ob die Figur dabei zur Dame wird.
func dameBotWende(board [][]map[string]any, s dameBotSchritt, farbe string) ([][]map[string]any, bool) {
	if len(board) != 8 || s.vonR < 0 || s.vonR >= 8 || s.vonC < 0 || s.vonC >= 8 ||
		s.nachR < 0 || s.nachR >= 8 || s.nachC < 0 || s.nachC >= 8 {
		return nil, false
	}
	nb := dameKopie(board)
	p := nb[s.vonR][s.vonC]
	if dameColor(p) != farbe || nb[s.nachR][s.nachC] != nil {
		return nil, false
	}
	king := dameIsKing(p)
	nb[s.vonR][s.vonC] = nil
	if s.schlagR >= 0 {
		if s.schlagR >= 8 || s.schlagC < 0 || s.schlagC >= 8 {
			return nil, false
		}
		opfer := dameColor(nb[s.schlagR][s.schlagC])
		if opfer == "" || opfer == farbe {
			return nil, false
		}
		nb[s.schlagR][s.schlagC] = nil
	}
	if !king && ((farbe == "red" && s.nachR == 0) || (farbe == "blue" && s.nachR == 7)) {
		king = true
	}
	nb[s.nachR][s.nachC] = map[string]any{"color": farbe, "king": king}
	return nb, !dameIsKing(p) && king
}

// dameBotKette sammelt eine vollständige Schlagkette derselben Figur. Die
// Kette endet erst, wenn kein weiterer Sprung möglich ist oder die Dame
// geworden wurde.
func dameBotKette(board [][]map[string]any, s dameBotSchritt, weg []dameBotSchritt, farbe, variante string, out *[]dameBotZug) {
	nb, wurdeDame := dameBotWende(board, s, farbe)
	if nb == nil {
		return
	}
	neuerWeg := append(append([]dameBotSchritt(nil), weg...), s)
	if wurdeDame {
		*out = append(*out, dameBotZug{weg: neuerWeg, brett: nb})
		return
	}
	weitere := dameSpruenge(nb, s.nachR, s.nachC, variante)
	if len(weitere) == 0 {
		*out = append(*out, dameBotZug{weg: neuerWeg, brett: nb})
		return
	}
	for _, w := range weitere {
		dameBotKette(nb, dameBotSchritt{
			vonR: s.nachR, vonC: s.nachC,
			nachR: w[0], nachC: w[1],
			schlagR: w[2], schlagC: w[3],
		}, neuerWeg, farbe, variante, out)
	}
}

// dameBotZuege liefert alle vollständigen, regelgerechten Züge der Farbe.
func dameBotZuege(board [][]map[string]any, farbe, variante string) []dameBotZug {
	zuege := []dameBotZug{}
	if len(board) != 8 {
		return zuege
	}
	for r := 0; r < 8; r++ {
		if len(board[r]) != 8 {
			return zuege
		}
	}
	pflicht := dameHatSchlagJa(board, farbe, variante)
	for r := 0; r < 8; r++ {
		for c := 0; c < 8; c++ {
			if dameColor(board[r][c]) != farbe {
				continue
			}
			if pflicht {
				for _, s := range dameSpruenge(board, r, c, variante) {
					dameBotKette(board, dameBotSchritt{
						vonR: r, vonC: c,
						nachR: s[0], nachC: s[1],
						schlagR: s[2], schlagC: s[3],
					}, nil, farbe, variante, &zuege)
				}
				continue
			}
			for _, s := range dameSchritte(board, r, c) {
				schritt := dameBotSchritt{
					vonR: r, vonC: c,
					nachR: s[0], nachC: s[1],
					schlagR: -1, schlagC: -1,
				}
				nb, _ := dameBotWende(board, schritt, farbe)
				if nb == nil {
					continue
				}
				zuege = append(zuege, dameBotZug{weg: []dameBotSchritt{schritt}, brett: nb})
			}
		}
	}
	return zuege
}

func dameBotZugWahl(g *DameGame, farbe, stufe string) (dameBotZug, bool) {
	variante := dameVariante(g.Variante)
	zuege := dameBotZuege(g.Board, farbe, variante)
	if len(zuege) == 0 {
		return dameBotZug{}, false
	}
	if botStufe(stufe) == botLeicht && botZufall().Intn(100) < 40 {
		return zuege[botZufall().Intn(len(zuege))], true
	}
	tiefe := 2
	switch botStufe(stufe) {
	case botLeicht:
		tiefe = 1
	case botSchwer:
		tiefe = 3
	}
	beste := zuege[0]
	besterWert := -1 << 30
	for _, zug := range zuege {
		probe := cloneDame(g)
		if !dameBotAnwenden(probe, farbe, zug) {
			continue
		}
		wert := dameBotSuche(probe, farbe, tiefe-1, -1<<30, 1<<30)
		if wert > besterWert || (wert == besterWert && botZufall().Intn(2) == 0) {
			beste, besterWert = zug, wert
		}
	}
	return beste, true
}

func dameBotGegnerZahl(board [][]map[string]any, farbe string) int {
	n := 0
	for r := 0; r < 8; r++ {
		for c := 0; c < 8; c++ {
			f := dameColor(board[r][c])
			if f != "" && f != farbe {
				n++
			}
		}
	}
	return n
}

// dameBotAnwenden prüft den fertigen Zug mit derselben Brettprüfung wie ein
// Mensch und übernimmt ihn erst dann in den Spielstand.
func dameBotAnwenden(g *DameGame, farbe string, zug dameBotZug) bool {
	if g == nil || g.Status != "active" || g.Current != farbe {
		return false
	}
	if len(zug.weg) == 0 || len(g.Board) != 8 || len(zug.brett) != 8 {
		return false
	}
	for r := 0; r < 8; r++ {
		if len(g.Board[r]) != 8 || len(zug.brett[r]) != 8 {
			return false
		}
	}
	variante := dameVariante(g.Variante)
	if !dameZugPasst(g.Board, zug.brett, farbe, variante) {
		return false
	}
	vorher := dameBotGegnerZahl(g.Board, farbe)
	nachher := dameBotGegnerZahl(zug.brett, farbe)
	g.Board = dameKopie(zug.brett)
	if nachher < vorher {
		g.Ruhe = 0
	} else {
		g.Ruhe++
	}
	gegner := otherDameColor(farbe)
	g.Current = gegner
	if g.Ruhe >= 100 {
		g.Status = "finished"
		g.Winner = "draw"
		return true
	}
	if !dameHasAnyMove(g.Board, gegner, variante) {
		g.Winner = farbe
		g.Status = "finished"
	}
	return true
}

func dameBotSuche(g *DameGame, farbe string, tiefe, alpha, beta int) int {
	if g.Status == "finished" || tiefe <= 0 {
		return dameBotWert(g, farbe)
	}
	zuege := dameBotZuege(g.Board, g.Current, dameVariante(g.Variante))
	if len(zuege) == 0 {
		return dameBotWert(g, farbe)
	}
	if g.Current == farbe {
		best := -1 << 30
		for _, zug := range zuege {
			probe := cloneDame(g)
			if !dameBotAnwenden(probe, g.Current, zug) {
				continue
			}
			wert := dameBotSuche(probe, farbe, tiefe-1, alpha, beta)
			if wert > best {
				best = wert
			}
			if best > alpha {
				alpha = best
			}
			if alpha >= beta {
				break
			}
		}
		return best
	}
	best := 1 << 30
	for _, zug := range zuege {
		probe := cloneDame(g)
		if !dameBotAnwenden(probe, g.Current, zug) {
			continue
		}
		wert := dameBotSuche(probe, farbe, tiefe-1, alpha, beta)
		if wert < best {
			best = wert
		}
		if best < beta {
			beta = best
		}
		if alpha >= beta {
			break
		}
	}
	return best
}

func dameBotWert(g *DameGame, farbe string) int {
	if g.Status == "finished" {
		if g.Winner == farbe {
			return 1000000
		}
		if g.Winner == "" {
			return 0
		}
		return -1000000
	}
	wert := 0
	for r := 0; r < 8; r++ {
		for c := 0; c < 8; c++ {
			cell := g.Board[r][c]
			color := dameColor(cell)
			if color == "" {
				continue
			}
			faktor := 1
			if color != farbe {
				faktor = -1
			}
			figur := 100
			if dameIsKing(cell) {
				figur = 185
			} else if color == "red" {
				figur += (7 - r) * 5
			} else {
				figur += r * 5
			}
			// Die eigene Grundreihe ist Deckung.
			if color == "red" && r == 7 {
				figur += 8
			}
			if color == "blue" && r == 0 {
				figur += 8
			}
			// Mitte ist mehr wert als der Rand.
			if c >= 2 && c <= 5 {
				figur += 4
			}
			wert += faktor * figur
		}
	}
	return wert
}

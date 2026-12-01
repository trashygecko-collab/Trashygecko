package main

import (
	"testing"
	"time"
)

// testBotRaum ist der Raum, aus dem die Tests ihre Bot-Namen ziehen. Ein
// gemeinsamer Raum sorgt dafür, dass zwei Bots im selben Test verschiedene
// Namen bekommen – so wie am echten Tisch.
var testBotRaum = &Room{}

func testBotName(n int) string { return testBotRaum.botName(n) }

/* Tests für die zentrale Bot-Schicht und die drei ersten Spiele.
   Sie spielen ganze Partien Bot gegen Bot und prüfen dabei, dass jeder Zug
   durch dieselbe Prüfung geht wie ein menschlicher Zug. */

func TestBotNamenUndStufen(t *testing.T) {
	if testBotName(1) == testBotName(2) {
		t.Fatal("Bots brauchen unterscheidbare Namen")
	}
	if botID(1) == botID(2) {
		t.Fatal("Bots brauchen unterscheidbare Kennungen")
	}
	if botStufe("SCHWER") != botSchwer {
		t.Fatal("Stufe wird nicht erkannt")
	}
	if botStufe("quatsch") != botMittel {
		t.Fatal("unbekannte Stufe muss mittel sein")
	}
	if !botIstFerngesteuert("bot-2") || botIstFerngesteuert("anna") {
		t.Fatal("Bot-Kennung nicht erkannt")
	}
	for _, s := range []string{botLeicht, botMittel, botSchwer} {
		d := botWartezeit(s)
		if d < 400*time.Millisecond || d > 1200*time.Millisecond {
			t.Fatalf("Denkpause %s außerhalb des Rahmens: %v", s, d)
		}
	}
}

// ---------------------------------------------------------------- Tic Tac Toe

func ticTacToePartie(xStufe, oStufe string) *TicTacToeGame {
	g := &TicTacToeGame{
		Board: make([]string, 9), Current: "X", Status: "active",
		XID: "bot-1", OID: "bot-2", BotID: "bot-1",
	}
	for schritte := 0; g.Status == "active" && schritte < 12; schritte++ {
		stufe := xStufe
		if g.Current == "O" {
			stufe = oStufe
		}
		idx := ticTacToeBotZug(g.Board, g.Current, stufe)
		if nr, text := ticTacToeSetzen(g, g.Current, idx); nr != 0 {
			panic("Bot-Zug abgelehnt: " + text)
		}
	}
	return g
}

func TestTicTacToeBotsSpielenRegelkonform(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < 150; i++ {
			g := ticTacToePartie(stufe, stufe)
			if g.Status != "finished" {
				t.Fatalf("%s: Partie endet nicht", stufe)
			}
			if g.Winner == "" {
				t.Fatalf("%s: kein Ergebnis", stufe)
			}
			belegt := 0
			for _, f := range g.Board {
				if f != "" {
					belegt++
				}
			}
			if belegt < 5 || belegt > 9 {
				t.Fatalf("%s: unmögliche Zugzahl %d", stufe, belegt)
			}
		}
	}
}

func TestTicTacToeSchwerVerliertNicht(t *testing.T) {
	verloren := 0
	for i := 0; i < 200; i++ {
		g := ticTacToePartie(botSchwer, botLeicht)
		if g.Winner == "O" {
			verloren++
		}
	}
	if verloren != 0 {
		t.Fatalf("schwer hat %d von 200 gegen leicht verloren", verloren)
	}
}

func TestTicTacToeBotDenktKurzUndZiehtDann(t *testing.T) {
	g := &TicTacToeGame{
		Board: make([]string, 9), Current: "X", Status: "active",
		XID: "anna", OID: "bot-1", BotID: "bot-1", BotStufe: botMittel,
	}
	jetzt := time.Now()
	if ticTacToeBotTreiben(g, jetzt) {
		t.Fatal("Bot darf nicht am Zug sein, wenn X dran ist")
	}
	if nr, _ := ticTacToeSetzen(g, "X", 4); nr != 0 {
		t.Fatal("menschlicher Zug abgelehnt")
	}
	if ticTacToeBotTreiben(g, jetzt) {
		t.Fatal("Bot zieht ohne Denkpause")
	}
	if !ticTacToeBotTreiben(g, jetzt.Add(2*time.Second)) {
		t.Fatal("Bot zieht nach der Denkpause nicht")
	}
	if g.Board[4] != "X" {
		t.Fatal("Bot hat das Feld des Menschen überschrieben")
	}
	if g.Current != "X" {
		t.Fatal("nach dem Bot-Zug ist nicht wieder der Mensch dran")
	}
}

// ---------------------------------------------------------------- Vier gewinnt

func vierGewinntPartie(rotStufe, blauStufe string) *VierGewinntGame {
	g := &VierGewinntGame{
		Grid: newVierGewinntGrid(), Current: "red", Status: "active",
		RedID: "bot-1", BlueID: "bot-2", BotID: "bot-1",
	}
	for schritte := 0; g.Status == "active" && schritte < 42; schritte++ {
		stufe := rotStufe
		if g.Current == "blue" {
			stufe = blauStufe
		}
		col := vierGewinntBotSpalte(g.Grid, g.Current, stufe)
		if nr, text := vierGewinntSetzen(g, g.Current, col); nr != 0 {
			panic("Bot-Zug abgelehnt: " + text)
		}
	}
	return g
}

func TestVierGewinntBotsSpielenRegelkonform(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < 12; i++ {
			g := vierGewinntPartie(stufe, stufe)
			if g.Status != "finished" || g.Winner == "" {
				t.Fatalf("%s: Partie ohne Ergebnis", stufe)
			}
			if g.Winner != "draw" {
				if len(g.Winning) < 4 {
					t.Fatalf("%s: Sieg ohne Viererreihe", stufe)
				}
			}
		}
	}
}

func TestVierGewinntSchwerSchlaegtLeicht(t *testing.T) {
	siege, remis := 0, 0
	for i := 0; i < 20; i++ {
		g := vierGewinntPartie(botSchwer, botLeicht)
		switch g.Winner {
		case "red":
			siege++
		case "draw":
			remis++
		}
	}
	if siege < 17 {
		t.Fatalf("schwer hat nur %d von 20 gegen leicht gewonnen (%d remis)", siege, remis)
	}
}

// ---------------------------------------------------------------- Streichhölzer

func streichholzPartie(rotStufe, blauStufe string) *StreichholzGame {
	g := streichholzNewGame("bot-1", testBotName(1), "bot-2", testBotName(2), "X")
	g.Status = "active"
	g.BotID = "bot-1"
	for schritte := 0; g.Status == "active" && schritte < 30; schritte++ {
		stufe := rotStufe
		if g.Current == "blue" {
			stufe = blauStufe
		}
		amount := streichholzBotZug(g.Remaining, stufe)
		if nr, text := streichholzNehmen(g, g.Current, amount); nr != 0 {
			panic("Bot-Zug abgelehnt: " + text)
		}
	}
	return g
}

func TestStreichholzBotsSpielenRegelkonform(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < 100; i++ {
			g := streichholzPartie(stufe, stufe)
			if g.Status != "finished" || g.Remaining != 0 {
				t.Fatalf("%s: Partie endet nicht", stufe)
			}
			if g.Winner == "" || g.Loser == "" || g.Winner == g.Loser {
				t.Fatalf("%s: Ergebnis unklar", stufe)
			}
			for i, f := range g.Taken {
				if f == "" {
					t.Fatalf("%s: Holz %d blieb unbelegt", stufe, i)
				}
			}
		}
	}
}

func TestStreichholzSchwerGewinntFastImmer(t *testing.T) {
	siege := 0
	for i := 0; i < 100; i++ {
		g := streichholzPartie(botLeicht, botSchwer)
		if g.Winner == "blue" {
			siege++
		}
	}
	if siege < 90 {
		t.Fatalf("schwer hat nur %d von 100 gewonnen", siege)
	}
}

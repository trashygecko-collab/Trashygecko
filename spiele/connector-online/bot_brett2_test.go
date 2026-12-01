package main

import (
	"testing"
)

func TestBotKaeseGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := kaeseNewGame("mensch", "Anna", botID(1), testBotName(1), "K1")
		g.Status, g.BotID, g.BotStufe = "active", botID(1), stufe
		zuege := 0
		for g.Status == "active" && zuege < 200 {
			farbe := g.Current
			linie, ok := kaeseBotWahl(g, farbe, stufe)
			if !ok {
				t.Fatalf("%s: keine Linie mehr", stufe)
			}
			if !kaeseBotZiehen(g, farbe, linie) {
				t.Fatalf("%s: Linie wurde nicht gezogen: %+v", stufe, linie)
			}
			zuege++
		}
		if g.Status != "finished" || g.RedScore+g.BlueScore != 30 {
			t.Fatalf("%s: Partie unvollständig (%d Züge, %d Kästchen)", stufe, zuege, g.RedScore+g.BlueScore)
		}
		t.Logf("%s: %d Linien, %d:%d", stufe, zuege, g.RedScore, g.BlueScore)
	}
}

func TestBotSchachGanzePartien(t *testing.T) {
	stufen := []string{botLeicht, botMittel, botSchwer}
	for _, stufe := range stufen {
		// Weiß und Schwarz spielen mit derselben Stufe, damit die Partie
		// vollständig ohne Menschen läuft.
		g := chessNewGame("mensch", "Anna", botID(1), testBotName(1), "S1")
		g.Status, g.BotID, g.BotStufe = "active", botID(1), stufe
		zuege := 0
		for g.Status == "active" && zuege < 600 {
			farbe := g.State.Turn
			zug, ok := chessBotZug(g, farbe, stufe)
			if !ok {
				break
			}
			if !chessBotSpielen(g, zug) {
				t.Fatalf("%s: Zug abgelehnt", stufe)
			}
			zuege++
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie endete nicht (%d Züge, Ruhe %d)", stufe, zuege, g.Ruhe)
		}
		t.Logf("%s: %d Züge, %s, %s", stufe, zuege, g.Status, g.Note)
	}
}

func TestBotBackgammonGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := bgNewGame("mensch", "Anna", botID(1), testBotName(1), "B1")
		g.Status, g.BotID, g.BotStufe = "active", botID(1), stufe
		aktionen := 0
		for g.Status == "active" && aktionen < 6000 {
			me := g.Player
			if !g.Rolled {
				bgRoll(g)
				aktionen++
				continue
			}
			zug, ok := bgBotZug(g, me, stufe)
			if !ok {
				bgNextTurn(g)
				continue
			}
			if !bgBotAnwenden(g, me, zug) {
				t.Fatalf("%s: Zug abgelehnt: %+v", stufe, zug)
			}
			aktionen++
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie endete nicht (%d Aktionen)", stufe, aktionen)
		}
		t.Logf("%s: %d Aktionen, Sieger %s", stufe, aktionen, g.Winner)
	}
}

func TestBotKaeseZiehenMeldetErfolg(t *testing.T) {
	g := kaeseNewGame("mensch", "Anna", botID(1), testBotName(1), "K2")
	g.Status = "active"
	linien := kaeseBotLinien(g)
	if len(linien) != 71 {
		t.Fatalf("%d Linien statt 71", len(linien))
	}
	if !kaeseBotZiehen(g, "red", linien[0]) {
		t.Fatal("erste Linie wurde nicht gezogen")
	}
	if g.Current != "blue" {
		t.Fatalf("nach der Linie ist %q am Zug", g.Current)
	}
}

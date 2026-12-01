package main

import "testing"

func TestBotPigGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := pigNeuesSpiel("mensch", "Anna", "P1")
		g.Spieler = append(g.Spieler, PigSpieler{ID: botID(1), Name: testBotName(1), Farbe: 1, Ready: true})
		g.Spieler[0].Ready = true
		g.Runde = 1
		g.pigRunde()
		g.BotID, g.BotStufe = botID(1), stufe
		aktionen := 0
		for g.Status == "spiel" && aktionen < 4000 {
			sp := &g.Spieler[g.Zug]
			if sp.Punkte+sp.Runde >= pigZiel || pigBotSichern(g, sp, stufe) {
				g.pigSichern(g.Zug)
			} else {
				g.pigWuerfeln(g.Zug)
			}
			aktionen++
		}
		if g.Status != "ende" || g.Sieger == "" {
			t.Fatalf("%s: Partie endete nicht (%d Aktionen, %d/%d)", stufe, aktionen, g.Spieler[0].Punkte, g.Spieler[1].Punkte)
		}
		t.Logf("%s: %d Aktionen, %d:%d", stufe, aktionen, g.Spieler[0].Punkte, g.Spieler[1].Punkte)
	}
}

func TestBotSchlangenGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := schlangenNeuesSpiel("mensch", "Anna", "S1")
		g.Spieler = append(g.Spieler, SchlangenSpieler{ID: botID(1), Name: testBotName(1), Farbe: 1, Ready: true})
		g.Spieler[0].Ready = true
		g.Runde = 1
		g.schlangenRunde()
		g.BotID, g.BotStufe = botID(1), stufe
		zuege := 0
		for g.Status == "spiel" && zuege < 6000 {
			g.schlangenWuerfeln(g.Zug)
			zuege++
		}
		if g.Status != "ende" || g.Sieger == "" {
			t.Fatalf("%s: Partie endete nicht (%d Würfe)", stufe, zuege)
		}
		t.Logf("%s: %d Würfe, Sieger %s", stufe, zuege, g.Sieger)
	}
}

func TestBotGaenseGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := gaenseNeuesSpiel("mensch", "Anna", "G1")
		g.Spieler = append(g.Spieler, GaenseSpieler{ID: botID(1), Name: testBotName(1), Farbe: 1, Ready: true})
		g.Spieler[0].Ready = true
		g.Runde = 1
		g.gaenseRunde()
		g.BotID, g.BotStufe = botID(1), stufe
		zuege := 0
		for g.Status == "spiel" && zuege < 6000 {
			g.gaenseWuerfeln(g.Zug)
			zuege++
		}
		if g.Status != "ende" || g.Sieger == "" {
			t.Fatalf("%s: Partie endete nicht (%d Würfe)", stufe, zuege)
		}
		t.Logf("%s: %d Würfe, Sieger %s", stufe, zuege, g.Sieger)
	}
}

func TestBotSchiffeGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := &SchiffeGame{ID: "F1", HostID: "mensch", Status: "setzen", Zug: -1}
		g.Spieler = []SchiffeSpieler{
			schiffeNeuerSpieler("mensch", "Anna"),
			schiffeNeuerSpieler(botID(1), testBotName(1)),
		}
		if f := schiffeSetzen(g, 0, schiffeBotFlotte()); f != "" {
			t.Fatal(f)
		}
		if f := schiffeSetzen(g, 1, schiffeBotFlotte()); f != "" {
			t.Fatal(f)
		}
		g.Status = "spiel"
		g.Zug = 0
		g.BotID, g.BotStufe = botID(1), stufe
		schuesse := 0
		for g.Status == "spiel" && schuesse < 400 {
			sitz := g.Zug
			x, y, ok := schiffeBotZiel(g, sitz, stufe)
			if !ok {
				break
			}
			if g.Spieler[1-sitz].Beschuss[y][x] != 0 {
				t.Fatalf("%s: Feld %d/%d wurde doppelt beschossen", stufe, x, y)
			}
			schiffeSchuss(g, sitz, x, y)
			schuesse++
			if schiffeVersenktAlle(g, 1-sitz) {
				g.Status = "ende"
				g.Sieger = g.Spieler[sitz].Name
				break
			}
			if g.Art == "wasser" {
				g.Zug = 1 - sitz
			}
		}
		if g.Status != "ende" {
			t.Fatalf("%s: Gefecht endete nicht (%d Schüsse)", stufe, schuesse)
		}
		t.Logf("%s: %d Schüsse, Sieger %s", stufe, schuesse, g.Sieger)
	}
}

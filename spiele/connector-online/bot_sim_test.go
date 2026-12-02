package main

import (
	"testing"
	"time"
)

// simTestDuell baut eine Partie, in der beide Seiten Bots sind.
func simTestDuell() *SimGame {
	g := simNewGame(botID(3), testBotName(3), botID(1), testBotName(1), "SIM-TEST")
	g.Bots = []string{botID(1), botID(3)}
	g.Status = "active"
	g.Current = "red"
	return g
}

// simTestZug lässt den Bot am Zug handeln (Denkpause übersprungen).
func simTestZug(g *SimGame) bool {
	if !simBotDran(g) {
		return false
	}
	jetzt := time.Now()
	simBotTreiben(g, jetzt)
	return simBotTreiben(g, jetzt.Add(10*time.Second))
}

// TestBotSimGanzePartien spielt volle Partien und prüft Brett und Ausgang.
func TestBotSimGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for lauf := 0; lauf < 10; lauf++ {
			g := simTestDuell()
			g.BotStufe = stufe
			zuege := 0
			for g.Status == "active" && zuege < simEdgeCount {
				vorher := len(g.Edges)
				if !simTestZug(g) {
					t.Fatalf("%s: der Bot findet keinen Zug mehr", stufe)
				}
				gesetzt := 0
				for _, v := range g.Edges {
					if v != "" {
						gesetzt++
					}
				}
				if gesetzt != zuege+1 {
					t.Fatalf("%s: %d Linien gesetzt, erwartet %d", stufe, gesetzt, zuege+1)
				}
				if len(g.Edges) != vorher {
					t.Fatalf("%s: Brett hat sich verändert (%d statt %d Linien)", stufe, len(g.Edges), vorher)
				}
				zuege++
			}
			if g.Status != "finished" {
				t.Fatalf("%s: Partie nach %d Zügen nicht zu Ende", stufe, zuege)
			}
			if g.Winner == "" || g.Loser == "" || g.Winner == g.Loser {
				t.Fatalf("%s: Ausgang unklar (Sieger %q, Verlierer %q)", stufe, g.Winner, g.Loser)
			}
			if len(g.Triangle) != 3 {
				t.Fatalf("%s: Dreieck fehlt (%v)", stufe, g.Triangle)
			}
			for _, i := range g.Triangle {
				if g.Edges[i] != g.Loser {
					t.Fatalf("%s: Dreieck gehört nicht dem Verlierer", stufe)
				}
			}
		}
	}
	t.Logf("30 volle Partien gespielt, alle mit klarem Ausgang")
}

// TestBotSimStufenUnterscheidenSich lässt leicht und schwer gegeneinander
// spielen: schwer muss deutlich öfter gewinnen.
func TestBotSimStufenUnterscheidenSich(t *testing.T) {
	spiele := 60
	siege := map[string]int{}
	for i := 0; i < spiele; i++ {
		g := simTestDuell()
		for schritte := 0; g.Status == "active" && schritte <= simEdgeCount; schritte++ {
			if g.Current == "red" {
				g.BotStufe = botLeicht
			} else {
				g.BotStufe = botSchwer
			}
			if !simTestZug(g) {
				t.Fatalf("Partie %d kommt nicht weiter", i+1)
			}
		}
		if g.Status != "finished" {
			t.Fatalf("Partie %d nicht zu Ende", i+1)
		}
		siege[g.Winner]++
	}
	t.Logf("%d Partien leicht (rot) gegen schwer (blau): rot %d, blau %d",
		spiele, siege["red"], siege["blue"])
	if siege["blue"] <= siege["red"] {
		t.Fatalf("schwer gewinnt nicht öfter als leicht (%d vs %d)", siege["blue"], siege["red"])
	}
}

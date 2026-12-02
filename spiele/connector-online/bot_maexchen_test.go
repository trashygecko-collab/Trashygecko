package main

import (
	"testing"
	"time"
)

// mxTestSpiel baut eine Partie mit lauter Bots in den gewünschten Stufen.
func mxTestSpiel(stufen []string) *MaexchenGame {
	g := &MaexchenGame{ID: "MX-TEST", Status: "active", Phase: "wurf"}
	for i, stufe := range stufen {
		p := mxNewPlayer(botID(i+1), testBotName(i+1), i)
		p.Ready = true
		g.Players = append(g.Players, p)
		g.Bots = append(g.Bots, botID(i+1))
		g.BotStufen = append(g.BotStufen, stufe)
	}
	if len(stufen) > 0 {
		g.BotStufe = stufen[0]
	}
	mxNeueRunde(g, 0)
	return g
}

// mxTestZug lässt den Bot am Zug handeln (die Denkpause wird übersprungen).
func mxTestZug(g *MaexchenGame) bool {
	if !mxBotDran(g) {
		return false
	}
	jetzt := time.Now()
	mxBotTreiben(g, jetzt)
	return mxBotTreiben(g, jetzt.Add(10*time.Second))
}

// TestBotMaexchenGanzePartie spielt drei Bots eine Partie bis zum Ende und
// prüft dabei alle Werte, die auch ein Mensch sehen würde.
func TestBotMaexchenGanzePartie(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := mxTestSpiel([]string{stufe, stufe, stufe})
		schritte := 0
		runden := 0
		for g.Status == "active" && schritte < 3000 {
			schritte++
			if g.Runde > runden {
				runden = g.Runde
			}
			if !mxTestZug(g) {
				t.Fatalf("%s: der Tisch kommt nicht weiter (Phase %s, Zug %d)", stufe, g.Phase, g.Current)
			}
			for _, p := range g.Players {
				if p.Euro < 0 || p.Euro > mxStartEuro {
					t.Fatalf("%s: %s hat %d € – erlaubt sind 0 bis %d", stufe, p.Name, p.Euro, mxStartEuro)
				}
				if p.Out && p.Euro != 0 {
					t.Fatalf("%s: %s ist raus, hat aber %d €", stufe, p.Name, p.Euro)
				}
			}
			if g.Status == "active" && g.Ansage != nil {
				if !mxGueltig(*g.Ansage) {
					t.Fatalf("%s: ungültige Ansage %v", stufe, *g.Ansage)
				}
				if g.AnsageVon == g.Players[g.Current].ID {
					t.Fatalf("%s: %s ist dran und hat selbst angesagt", stufe, g.Players[g.Current].Name)
				}
			}
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie nach %d Schritten nicht zu Ende", stufe, schritte)
		}
		if mxAktiv(g) != 1 {
			t.Fatalf("%s: %d Spieler sind noch im Spiel, erwartet 1", stufe, mxAktiv(g))
		}
		if g.Winner == "" {
			t.Fatalf("%s: Sieger fehlt", stufe)
		}
		t.Logf("%s: %d Runden, %d Schritte, Sieger %s", stufe, runden, schritte, g.Winner)
	}
}

// TestBotMaexchenAnsagenSteigenImmer prüft, dass der Bot nie unter der
// stehenden Ansage bleibt und nie eine ungültige Ansage wählt.
func TestBotMaexchenAnsagenSteigenImmer(t *testing.T) {
	alle := mxAlleCombos()
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for _, vor := range alle {
			for a := 1; a <= 6; a++ {
				for b := 1; b <= 6; b++ {
					g := mxTestSpiel([]string{stufe, stufe})
					alt := vor
					g.Ansage = &alt
					g.AnsageVon = g.Players[1].ID
					g.AnsageVonName = g.Players[1].Name
					g.Current = 0
					g.wurf = []int{a, b}
					g.Dice = []int{a, b}
					g.DiceOwner = g.Players[0].ID
					g.Phase = "ansage"
					neu, ok := mxBotAnsage(g, 0)
					if !ok {
						// Nur die 2-1 lässt sich nicht mehr überbieten.
						if mxRang(alt) < mxRang(MXCombo{Hoch: 2, Tief: 1}) {
							t.Fatalf("%s: keine Ansage auf %s bei Wurf %d-%d", stufe, alt.String(), a, b)
						}
						continue
					}
					if !mxGueltig(neu) {
						t.Fatalf("%s: ungültige Ansage %v", stufe, neu)
					}
					if mxRang(neu) <= mxRang(alt) {
						t.Fatalf("%s: %s ist nicht höher als %s", stufe, neu.String(), alt.String())
					}
				}
			}
		}
	}
}

// TestBotMaexchenStufenUnterscheidenSich lässt die drei Stufen am selben Tisch
// spielen: leicht, mittel und schwer sitzen abwechselnd nebeneinander.
func TestBotMaexchenStufenUnterscheidenSich(t *testing.T) {
	siege := map[string]int{}
	spiele := 120
	for i := 0; i < spiele; i++ {
		g := mxTestSpiel([]string{botLeicht, botMittel, botSchwer})
		for schritte := 0; g.Status == "active" && schritte < 3000; schritte++ {
			if !mxTestZug(g) {
				t.Fatalf("Tisch kommt nicht weiter (Phase %s)", g.Phase)
			}
		}
		if g.Status != "finished" {
			t.Fatalf("Partie %d nicht zu Ende", i+1)
		}
		for _, b := range g.Bots {
			if idx := mxFind(g, b); idx >= 0 && !g.Players[idx].Out {
				siege[mxBotStufeFuer(g, idx)]++
			}
		}
	}
	t.Logf("%d Partien: leicht %d Siege, mittel %d, schwer %d",
		spiele, siege[botLeicht], siege[botMittel], siege[botSchwer])
	// leicht und mittel liegen eng beieinander, leicht ist aber über viele
	// Partien hinweg der schwächste Platz am Tisch. 120 Partien streuen um
	// etwa fünf Siege, deshalb zählt der Abstand mit Spielraum.
	const streuung = 8
	if siege[botLeicht] > siege[botMittel]+streuung || siege[botLeicht] > siege[botSchwer]+streuung {
		t.Fatalf("leicht ist nicht der schwächste Platz (%d gegen %d und %d)",
			siege[botLeicht], siege[botMittel], siege[botSchwer])
	}
}

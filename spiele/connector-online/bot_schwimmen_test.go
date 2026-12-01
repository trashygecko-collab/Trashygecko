package main

/* Tests für den 31-(Schwimmen-)Bot.

   Mensch und Bot spielen über schwimmAktion; der Mensch tauscht die beste
   Karte, klopft bei 26 Punkten und schiebt sonst. Geprüft wird, dass Partien
   über drei Leben zu Ende kommen, der Bot nie schlechter wird und Feuer sowie
   Klopfen richtig auslöst. */

import (
	"net/http"
	"testing"
	"time"
)

func schwimmTestSpiel(stufe string) *SchwimmenGame {
	g := schwimmNewGame("anna", "Anna", "S1")
	g.Players = append(g.Players, &SchwimmPlayer{ID: botID(1), Name: testBotName(1), Lives: schwimmLives, Ready: true})
	g.Players[0].Ready = true
	g.BotID, g.BotStufe = botID(1), stufe
	g.Current = 0
	g.Round = 1
	schwimmDeal(g)
	return g
}

func schwimmTestTu(g *SchwimmenGame, sitz int, akt string, h, t int) bool {
	status, _ := g.schwimmAktion(sitz, akt, h, t)
	return status == 0
}

func schwimmTestMensch(g *SchwimmenGame) bool {
	if g.Phase == "between" {
		return schwimmTestTu(g, 0, "next", 0, 0)
	}
	if g.Phase != "playing" || g.Current != 0 {
		return false
	}
	hand := g.Players[0].Hand
	if schwimmIsFeuer(hand) {
		return schwimmTestTu(g, 0, "pass", 0, 0)
	}
	basis := schwimmPoints(hand)
	if g.FinalTurns == -1 && basis >= 26 {
		return schwimmTestTu(g, 0, "knock", 0, 0)
	}
	bestH, bestT, bestP := -1, -1, basis
	for h := range hand {
		for t := range g.Table {
			if p := schwimmMitKarte(hand, h, g.Table[t]); p > bestP {
				bestH, bestT, bestP = h, t, p
			}
		}
	}
	if bestH >= 0 {
		return schwimmTestTu(g, 0, "swap", bestH, bestT)
	}
	return schwimmTestTu(g, 0, "pass", 0, 0)
}

func TestBotSchwimmenGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for runde := 1; runde <= 3; runde++ {
			g := schwimmTestSpiel(stufe)
			jetzt := time.Now()
			schritte, botZuege := 0, 0
			for g.Status == "active" && schritte < 3000 {
				schritte++
				jetzt = jetzt.Add(3 * time.Second)
				if g.Phase == "between" {
					ok := false
					for i := 0; i < 6 && !ok; i++ {
						jetzt = jetzt.Add(2 * time.Second)
						ok = schwimmBotTreiben(g, jetzt)
					}
					if !ok && !schwimmTestTu(g, 0, "next", 0, 0) {
						t.Fatalf("%s/%d: nächste Runde kommt nicht zustande", stufe, runde)
					}
					continue
				}
				if g.Phase == "playing" && g.Current == 0 {
					if !schwimmTestMensch(g) {
						t.Fatalf("%s/%d: Mensch kommt nicht weiter (Phase %s)", stufe, runde, g.Phase)
					}
					continue
				}
				ok := false
				for i := 0; i < 6 && !ok; i++ {
					jetzt = jetzt.Add(2 * time.Second)
					ok = schwimmBotTreiben(g, jetzt)
				}
				if !ok {
					t.Fatalf("%s/%d: Bot kommt nicht weiter (Phase %s, Zug %d)",
						stufe, runde, g.Phase, g.Current)
				}
				botZuege++
			}
			// Verlieren beide im selben Durchgang ihr letztes Leben, endet die
			// Partie ohne Sieger – das ist regelgerecht.
			unentschieden := g.Winner == "" && g.Players[0].Out && g.Players[1].Out
			if g.Status != "finished" || (g.Winner == "" && !unentschieden) {
				t.Fatalf("%s/%d: Partie endete nicht (%d Schritte, Leben %d:%d)",
					stufe, runde, schritte, g.Players[0].Lives, g.Players[1].Lives)
			}
			if botZuege == 0 {
				t.Fatalf("%s/%d: Bot hat nie gezogen", stufe, runde)
			}
			if g.Players[0].Lives > 0 && g.Players[1].Lives > 0 {
				t.Fatalf("%s/%d: Sieger %s, aber niemand hat verloren", stufe, runde, g.Winner)
			}
			t.Logf("%s/%d: %d Schritte, %d Bot-Züge, %d Runden, Leben %d:%d, Sieger %s",
				stufe, runde, schritte, botZuege, g.Round, g.Players[0].Lives, g.Players[1].Lives, g.Winner)
		}
	}
}

// Der Bot darf seine Punktzahl nicht verschlechtern.
func TestBotSchwimmenWirdNichtSchlechter(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < 300; i++ {
			g := schwimmTestSpiel(stufe)
			g.Current = 1
			g.Phase = "playing"
			vorher := schwimmPoints(g.Players[1].Hand)
			if !schwimmBotSchritt(g, 1) {
				t.Fatalf("%s: Bot handelt nicht (Blatt %v, Tisch %v)", stufe, g.Players[1].Hand, g.Table)
			}
			nachher := schwimmPoints(g.Players[1].Hand)
			if nachher < vorher {
				t.Fatalf("%s: Punkte gefallen (%v -> %v), Blatt %v, Tisch %v",
					stufe, vorher, nachher, g.Players[1].Hand, g.Table)
			}
		}
	}
}

func TestBotSchwimmenKlopftUndFeuer(t *testing.T) {
	// 31 Punkte: klopfen statt weiterzutauschen.
	g := schwimmTestSpiel(botMittel)
	g.Current, g.Phase = 1, "playing"
	g.Players[1].Hand = []SchwimmCard{
		{Suit: "♥", Value: "A"}, {Suit: "♥", Value: "K"}, {Suit: "♥", Value: "D"},
	}
	if !schwimmBotSchritt(g, 1) {
		t.Fatal("Bot klopft nicht")
	}
	if g.FinalTurns < 0 {
		t.Fatalf("kein Klopfen (FinalTurns %d)", g.FinalTurns)
	}

	// Drei Asse: Das Feuer bricht aus, alle anderen verlieren ein Leben.
	g = schwimmTestSpiel(botSchwer)
	g.Current, g.Phase = 1, "playing"
	g.Players[1].Hand = []SchwimmCard{
		{Suit: "♥", Value: "A"}, {Suit: "♠", Value: "A"}, {Suit: "♦", Value: "A"},
	}
	vorher := g.Players[0].Lives
	if !schwimmBotSchritt(g, 1) {
		t.Fatal("Bot handelt nicht")
	}
	if g.Players[0].Lives != vorher-1 {
		t.Fatalf("Feuer: Leben %d statt %d", g.Players[0].Lives, vorher-1)
	}
}

// Über die echte Route: action=bot, der Mensch schiebt, der Bot antwortet.
func TestBotSchwimmenUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "schwimmen", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/schwimmen?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "mittel"}); nr != 200 {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	status, _, stand := mpStand(t, "schwimmen", code, ids[0])
	if status != "active" {
		t.Fatalf("nach action=bot: Status %q", status)
	}
	if cur, _ := stand["current"].(float64); int(cur) != 0 {
		t.Fatalf("der Mensch soll beginnen (current %v)", stand["current"])
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/schwimmen?room="+code+"&action=pass",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("Mensch schiebt: %d %.200s", nr, text)
	}
	zuvor := -1
	for i := 0; i < 50; i++ {
		time.Sleep(120 * time.Millisecond)
		_, _, neu := mpStand(t, "schwimmen", code, ids[0])
		if cur, _ := neu["current"].(float64); int(cur) == 0 {
			return // der Bot ist fertig
		}
		log, _ := neu["log"].([]any)
		if zuvor >= 0 && len(log) != zuvor {
			return
		}
		zuvor = len(log)
	}
	t.Fatal("der Bot hat über die Route nicht gezogen")
}

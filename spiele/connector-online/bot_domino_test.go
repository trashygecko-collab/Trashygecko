package main

/* Tests für den Domino-Bot.

   Domino ist ein Legespiel für zwei. Der Bot spielt über dieselben Funktionen
   wie ein Mensch, deshalb prüfen die Tests vor allem, dass eine Runde mit ihm
   regelgerecht zu Ende kommt, dass er zieht und passt, wenn nichts passt, dass
   die Stufen sich unterscheiden und dass der Weg über die Route läuft. */

import (
	"testing"
	"time"
)

// dominoTestSpiel baut eine Partie Mensch gegen Bot, wie action=bot sie anlegt.
func dominoTestSpiel(stufe string) *DominoGame {
	g := dominoNeuesSpiel("mensch", "Mensch", "DO-"+stufe)
	g.Spieler[0].Ready = true
	g.Spieler = append(g.Spieler, DominoSpieler{ID: botID(1), Name: "Robi", Ready: true})
	g.BotID, g.BotStufe = botID(1), stufe
	g.Runde = 1
	g.dominoRunde()
	g.BotFrist = time.Now().Add(botWartezeit(stufe))
	return g
}

// dominoInvariante: 28 Steine bleiben 28 Steine, und die offenen Enden passen
// zur Kette.
func dominoInvariante(t *testing.T, g *DominoGame, wo string) {
	t.Helper()
	summe := len(g.Kette) + len(g.vorrat)
	for i := range g.Spieler {
		summe += len(g.Spieler[i].Hand)
	}
	if summe != 28 {
		t.Fatalf("%s: %d Steine unterwegs, erwartet 28", wo, summe)
	}
	if len(g.Kette) > 0 {
		if g.Enden[0] != g.Kette[0][0] {
			t.Fatalf("%s: linkes Ende %d, Kette beginnt mit %d", wo, g.Enden[0], g.Kette[0][0])
		}
		if g.Enden[1] != g.Kette[len(g.Kette)-1][1] {
			t.Fatalf("%s: rechtes Ende %d, Kette endet mit %d", wo, g.Enden[1], g.Kette[len(g.Kette)-1][1])
		}
	}
}

// dominoSimRunde spielt eine Runde mit zwei Bots der angegebenen Stufen.
func dominoSimRunde(t *testing.T, stufeA, stufeB string) *DominoGame {
	t.Helper()
	g := dominoNeuesSpiel("a", "Anna", "SIM")
	g.Spieler = append(g.Spieler, DominoSpieler{ID: "b", Name: "Ben"})
	g.dominoRunde()
	for schritt := 0; schritt < 400 && g.Status == "spiel"; schritt++ {
		sitz := g.Zug
		stufe := stufeA
		if sitz == 1 {
			stufe = stufeB
		}
		handVorher := len(g.Spieler[sitz].Hand)
		ketteVorher := len(g.Kette)
		talonVorher := len(g.vorrat)
		if wahl, ok := dominoBotWahl(g, sitz, stufe); ok {
			if text := g.dominoLegen(sitz, wahl.stein, wahl.seite); text != "" {
				t.Fatalf("%s: erlaubter Zug abgelehnt: %s", stufe, text)
			}
			if len(g.Kette) != ketteVorher+1 {
				t.Fatalf("Kette wuchs um %d statt 1", len(g.Kette)-ketteVorher)
			}
			if len(g.Spieler[sitz].Hand) != handVorher-1 {
				t.Fatalf("Hand schrumpfte um %d statt 1", handVorher-len(g.Spieler[sitz].Hand))
			}
		} else if len(g.vorrat) > 0 {
			if text := g.dominoZiehen(sitz); text != "" {
				t.Fatalf("Ziehen abgelehnt: %s", text)
			}
			if len(g.vorrat) != talonVorher-1 {
				t.Fatalf("Vorrat schrumpfte um %d statt 1", talonVorher-len(g.vorrat))
			}
		} else {
			if text := g.dominoPassen(sitz); text != "" {
				t.Fatalf("Passen abgelehnt: %s", text)
			}
		}
		dominoInvariante(t, g, "Schritt")
	}
	if g.Status != "ende" {
		t.Fatalf("Runde kam in 400 Schritten nicht zum Ende")
	}
	return g
}

// TestBotDominoRegeln: 60 Runden mit allen Stufen bleiben regelgerecht.
func TestBotDominoRegeln(t *testing.T) {
	stufen := []string{botLeicht, botMittel, botSchwer}
	fertig, gesperrt := 0, 0
	for i := 0; i < 60; i++ {
		g := dominoSimRunde(t, stufen[i%3], stufen[(i+1)%3])
		if g.Sieger != "" {
			fertig++
		} else {
			gesperrt++
		}
		if g.Note == "" {
			t.Fatalf("Runde ohne Meldung beendet")
		}
	}
	t.Logf("60 Runden: %d mit Sieger, %d gesperrt (Augensumme)", fertig, gesperrt)
}

// TestBotDominoZiehenUndPassen: ohne passenden Stein zieht der Bot, ohne
// Vorrat passt er.
func TestBotDominoZiehenUndPassen(t *testing.T) {
	g := dominoTestSpiel(botSchwer)
	g.Kette = [][2]int{{6, 6}}
	g.Enden = [2]int{6, 6}
	// Feste Hände: sonst kann die Runde zufällig „gesperrt“ enden, obwohl der
	// Bot richtig gepasst hat – der Test wäre dann grundlos rot.
	g.Spieler[0].Hand = [][2]int{{6, 1}, {0, 0}}
	g.Spieler[0].Anzahl = 2
	g.Spieler[1].Hand = [][2]int{{0, 1}, {2, 3}, {4, 5}}
	g.Spieler[1].Anzahl = 3
	g.vorrat = [][2]int{{1, 1}, {2, 2}, {3, 3}}
	g.Talon = len(g.vorrat)
	g.Zug = 1
	g.BotFrist = time.Now()
	if !dominoBotTreiben(g, time.Now()) {
		t.Fatalf("Bot hat nichts getan")
	}
	if len(g.vorrat) != 2 {
		t.Fatalf("Bot hat nicht gezogen (%d Steine im Vorrat)", len(g.vorrat))
	}
	// Ohne Vorrat und ohne passenden Stein muss er passen (Zug geht weiter).
	g2 := dominoTestSpiel(botSchwer)
	g2.Kette = [][2]int{{6, 6}}
	g2.Enden = [2]int{6, 6}
	g2.Spieler[0].Hand = [][2]int{{6, 1}}
	g2.Spieler[0].Anzahl = 1
	g2.Spieler[1].Hand = [][2]int{{0, 1}, {2, 3}}
	g2.Spieler[1].Anzahl = 2
	g2.vorrat = nil
	g2.Talon = 0
	g2.Zug = 1
	g2.BotFrist = time.Now()
	if !dominoBotTreiben(g2, time.Now()) {
		t.Fatalf("Bot hat nicht gepasst")
	}
	if g2.Status != "spiel" || g2.Zug != 0 {
		t.Fatalf("nach dem Passen: Status %q, Zug %d", g2.Status, g2.Zug)
	}
}

// TestBotDominoStufen: mittel gewinnt mehr Runden als leicht, schwer mehr als
// mittel (je 400 Runden, immer Sitz 0 gegen Sitz 1).
func TestBotDominoStufen(t *testing.T) {
	vergleich := func(a, b string) (int, int) {
		siegeA, siegeB := 0, 0
		for i := 0; i < 400; i++ {
			g := dominoSimRunde(t, a, b)
			switch g.Sieger {
			case "a":
				siegeA++
			case "b":
				siegeB++
			}
		}
		return siegeA, siegeB
	}
	a, b := vergleich(botMittel, botLeicht)
	t.Logf("mittel gegen leicht: %d : %d", a, b)
	if a <= b {
		t.Fatalf("mittel gewinnt nicht gegen leicht (%d : %d)", a, b)
	}
	c, d := vergleich(botSchwer, botMittel)
	t.Logf("schwer gegen mittel: %d : %d", c, d)
	if c <= d {
		t.Fatalf("schwer gewinnt nicht gegen mittel (%d : %d)", c, d)
	}
}

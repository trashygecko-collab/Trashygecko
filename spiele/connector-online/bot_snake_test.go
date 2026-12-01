package main

/* Tests für den Snake-Bot.

   Der Bot gibt nur Richtungen über dieselbe Prüfung wie ein Mensch
   (richtungMerken); Takt, Wachsen und Anstoßen rechnet snake.go. Geprüft
   werden ganze Matches (beide Schlangen vom selben Bot gesteuert), der
   Stufenvergleich und der Weg über action=bot. */

import (
	"net/http"
	"testing"
	"time"
)

// snaTestMatch spielt ein Match Bot gegen Bot und liefert Sieger (1/2, 0 =
// unentschieden), Punkte beider Seiten und die Zahl der Schritte.
func snaTestMatch(stufe [2]string, saat int64, grenze int) (int, [2]int, int) {
	g := snakeNeu("T", "a", []SnakeSpieler{
		snakeNeuerSpieler(1, "a", "A"),
		snakeNeuerSpieler(2, "b", "B"),
	}, saat)
	for i := range g.Spieler {
		g.Spieler[i].Ready = true
	}
	g.Status = "spiel"
	g.snakeNeueRunde()
	schritte := 0
	for g.Status != "ende" && schritte < grenze {
		if g.Status == "runde" {
			if g.Gewinner != 0 {
				g.Runde++
			}
			g.Status = "spiel"
			g.snakeNeueRunde()
			continue
		}
		for i := range g.Spieler {
			if g.Spieler[i].Leben {
				g.Spieler[i].richtungMerken(snakeBotWahl(g, i, stufe[i]))
			}
		}
		g.snakeSchritt()
		schritte++
	}
	sieger := 0
	for i := range g.Spieler {
		if g.Spieler[i].Sieg >= snaZiel {
			sieger = g.Spieler[i].Nr
		}
	}
	return sieger, [2]int{g.Spieler[0].Punkte, g.Spieler[1].Punkte}, schritte
}

// TestBotSnakePartien: Matches laufen zu Ende, der Bot frisst Äpfel und
// bewegt sich nur in erlaubte Richtungen (richtungMerken lehnt alles andere
// ab, ein verbotener Zug käme also gar nicht erst in die Warteschlange).
func TestBotSnakePartien(t *testing.T) {
	summePunkte := 0
	for i := int64(1); i <= 6; i++ {
		sieger, punkte, schritte := snaTestMatch([2]string{botMittel, botMittel}, i, 40000)
		if schritte >= 40000 {
			t.Fatalf("Match %d kam nach %d Schritten nicht zum Ende", i, schritte)
		}
		if sieger == 0 {
			t.Fatalf("Match %d ohne Sieger", i)
		}
		summePunkte += punkte[0] + punkte[1]
	}
	if summePunkte == 0 {
		t.Fatal("kein einziger Apfel gefressen")
	}
	t.Logf("6 Matches: %d Punkte zusammen", summePunkte)
}

// TestBotSnakeStufen: schwer gewinnt mehr Matches als leicht.
func TestBotSnakeStufen(t *testing.T) {
	// Feste Saat: der leichte Bot streut über botZufall(), sonst schwankt der
	// Vergleich von Lauf zu Lauf (auch ein 5 : 5 ist dann möglich).
	botSaat.Store(1)
	botZaehler.Store(0)
	t.Cleanup(func() { botSaat.Store(0) })
	leicht, schwer := 0, 0
	for i := int64(1); i <= 10; i++ {
		sieger, _, _ := snaTestMatch([2]string{botLeicht, botSchwer}, i, 40000)
		switch sieger {
		case 1:
			leicht++
		case 2:
			schwer++
		}
	}
	t.Logf("leicht %d : %d schwer", leicht, schwer)
	if schwer <= leicht {
		t.Fatalf("schwer gewinnt nicht mehr als leicht (%d : %d)", leicht, schwer)
	}
}

// TestBotSnakeRoute: action=bot startet das Match, und der Takt lässt den Bot
// ziehen, ohne dass ein Mensch eine Richtung schickt.
func TestBotSnakeRoute(t *testing.T) {
	code, ids := mpRaum(t, "snabot", 1)
	nr, text := mpAktion(t, "snake", code, "bot", ids[0], map[string]any{"stufe": "schwer"})
	if nr != http.StatusOK {
		t.Fatalf("action=bot: %d %s", nr, text)
	}
	g := rooms[code].Snake
	if g == nil || g.Status != "spiel" {
		t.Fatalf("kein laufendes Match nach action=bot")
	}
	if g.BotID == "" || len(g.Spieler) != 2 || g.Spieler[1].ID != g.BotID {
		t.Fatalf("Sitze: %+v (BotID %q)", g.Spieler, g.BotID)
	}
	if g.Spieler[1].Name == "" || g.Spieler[1].Name == "Computer" {
		t.Fatalf("Bot ohne Namen aus der Liste: %q", g.Spieler[1].Name)
	}
	vorher := g.Spieler[1].Segmente[0]
	g.Zuletzt = time.Now().Add(-time.Second)
	_, _, _ = mpStand(t, "snake", code, ids[0])
	nachher := g.Spieler[1].Segmente[0]
	if nachher == vorher && g.Spieler[1].Leben {
		t.Fatalf("Bot hat sich nicht bewegt (Kopf %v)", vorher)
	}
	t.Logf("Bot %q: Kopf %v → %v, Punkte %d, Runde %d",
		g.Spieler[1].Name, vorher, nachher, g.Spieler[1].Punkte, g.Runde)
}

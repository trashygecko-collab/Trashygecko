package main

/* Tests für den Pong-Bot.

   Die Physik läuft im Test im selben 120-Hz-Takt wie auf dem Server; der
   Mensch wird von einem einfachen Verfolger mit Zielfehler gespielt. Geprüft
   wird, dass der Bot den Ball trifft, Partien bis 7 Punkte zu Ende gehen und
   der Schläger über die Route mitläuft. */

import (
	"math"
	"math/rand"
	"testing"
)

func pongTestSpiel(stufe string) *PongGame {
	g := pongNeu("P1", "anna", []PongSpieler{
		pongNeuerSpieler("anna", "Anna"),
		pongNeuerSpieler(botID(1), testBotName(1)),
	})
	g.Spieler[0].Ready, g.Spieler[1].Ready = true, true
	g.BotID, g.BotStufe = botID(1), stufe
	pongStart(g)
	return g
}

// pongTestMensch bewegt den unteren Schläger wie ein Mensch: nur wenn der Ball
// kommt, mit einem Zielfehler je Ballwechsel.
func pongTestMensch(g *PongGame, fehler *float64, rallye *int) {
	ziel := pongBreite / 2
	if g.BallVY > 0 {
		if *rallye != g.Rallye {
			*rallye = g.Rallye
			*fehler = (rand.Float64()*2 - 1) * 50
		}
		ziel = g.BallX + *fehler
	}
	x := g.Spieler[0].X
	schritt := 520 * pongTakt
	delta := ziel - x
	if delta > schritt {
		delta = schritt
	} else if delta < -schritt {
		delta = -schritt
	}
	x += delta
	halb := pongSchlaegerBreite / 2
	if x < halb {
		x = halb
	}
	if x > pongBreite-halb {
		x = pongBreite - halb
	}
	g.Spieler[0].X = x
}

func TestBotPongGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for runde := 1; runde <= 3; runde++ {
			g := pongTestSpiel(stufe)
			fehler, rallye := 0.0, -1
			schritte := 0
			for g.Status == "spiel" && schritte < 900*120 {
				schritte++
				pongBotBewegen(g, pongTakt)
				pongTestMensch(g, &fehler, &rallye)
				pongPhysik(g, pongTakt)
			}
			if g.Status != "ende" || g.Sieger == "" {
				t.Fatalf("%s/%d: Partie endete nicht (%d Schritte, Punkte %d:%d)",
					stufe, runde, schritte, g.Punkte[0], g.Punkte[1])
			}
			if g.Punkte[0] < pongSiegespunkte && g.Punkte[1] < pongSiegespunkte {
				t.Fatalf("%s/%d: Ende ohne 7 Punkte (%d:%d)", stufe, runde, g.Punkte[0], g.Punkte[1])
			}
			t.Logf("%s/%d: %.1f s, Punkte %d:%d, Sieger %s",
				stufe, runde, float64(schritte)*pongTakt, g.Punkte[0], g.Punkte[1], g.Sieger)
		}
	}
}

// Der schwere Bot trifft einen ruhigen Ball sicher.
func TestBotPongTrifftBall(t *testing.T) {
	g := pongTestSpiel(botSchwer)
	g.BallX, g.BallY = 200, 300
	g.BallVX, g.BallVY = 0, -300
	g.Pause = 0
	for i := 0; i < 120*3 && g.Rallye == 0; i++ {
		pongBotBewegen(g, pongTakt)
		pongPhysik(g, pongTakt)
	}
	if g.Rallye == 0 {
		t.Fatalf("kein Treffer (Schläger %.1f, Ball %.1f/%.1f)", g.Spieler[1].X, g.BallX, g.BallY)
	}
	if math.Abs(g.Spieler[1].X-200) > 40 {
		t.Fatalf("Schläger steht bei %.1f statt bei 200", g.Spieler[1].X)
	}
}

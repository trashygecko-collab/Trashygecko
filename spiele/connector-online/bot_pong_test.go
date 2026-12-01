package main

/* Tests für den Pong-Bot.

   Die Physik läuft im Test im selben 120-Hz-Takt wie auf dem Server; der
   Mensch wird von einem einfachen Verfolger mit Zielfehler gespielt. Geprüft
   wird, dass der Bot den Ball trifft, Partien bis 7 Punkte zu Ende gehen und
   der Schläger über die Route mitläuft. */

import (
	"math"
	"math/rand"
	"net/http"
	"testing"
	"time"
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

// Über die echte Route: action=bot startet die Partie, der Schläger des Bots
// bewegt sich beim Abruf mit.
func TestBotPongUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "pong", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/pong?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	status, _, stand := mpStand(t, "pong", code, ids[0])
	if status != "spiel" {
		t.Fatalf("nach action=bot: Status %q", status)
	}
	spieler, _ := stand["spieler"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("nach action=bot: %d Spieler", len(spieler))
	}
	schlaeger, _ := stand["schlaeger"].([]any)
	if len(schlaeger) != 2 {
		t.Fatalf("keine zwei Schläger: %v", stand["schlaeger"])
	}
	start, _ := schlaeger[1].(float64)
	bewegt := false
	for i := 0; i < 12; i++ {
		time.Sleep(180 * time.Millisecond)
		_, _, neu := mpStand(t, "pong", code, ids[0])
		schlaeger, _ = neu["schlaeger"].([]any)
		if len(schlaeger) == 2 {
			if x, _ := schlaeger[1].(float64); math.Abs(x-start) > 4 {
				bewegt = true
				break
			}
		}
	}
	if !bewegt {
		ball, _ := stand["ball"].(map[string]any)
		t.Fatalf("Bot-Schläger bewegt sich nicht (Start %.1f, Ball %v)", start, ball)
	}
	if status, _, _ := mpStand(t, "pong", code, ids[0]); status != "spiel" && status != "ende" {
		t.Fatalf("unerwarteter Status %q", status)
	}
}

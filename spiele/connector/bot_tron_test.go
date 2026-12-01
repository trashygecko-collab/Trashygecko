package main

/* Tests für den Tron-Bot.

   Der Mensch wird von einem einfachen Flächen-Sucher mit gelegentlichem
   Ausrutscher gespielt, der Bot von seiner Stufe. Beide lenken über dieselbe
   Prüfung (tronLenken), die Physik ist tronSchritt. Geprüft wird, dass Matches
   bis drei Rundensiege zu Ende gehen, der Bot nicht in die Wand fährt und er
   über die Route mitspielt. */

import (
	"math/rand"
	"net/http"
	"testing"
	"time"
)

func tronTestSpiel(stufe string) *TronGame {
	g := tronNeu("T1", "anna", []TronSpieler{
		tronNeuerSpieler(1, "anna", "Anna"),
		tronNeuerSpieler(2, botID(1), testBotName(1)),
	})
	g.Spieler[0].Ready, g.Spieler[1].Ready = true, true
	g.BotID, g.BotStufe = botID(1), stufe
	tronStart(g)
	return g
}

// tronTestMensch lenkt den ersten Renner: größte Fläche, mit Ausrutschern.
func tronTestMensch(g *TronGame) {
	s := &g.Spieler[0]
	if s.Tot {
		return
	}
	kandidaten := [3][2]int{
		{s.DX, s.DY},
		{s.DY, -s.DX},
		{-s.DY, s.DX},
	}
	frei := []int{}
	best, bestW := -1, -1
	for i, d := range kandidaten {
		nx, ny := s.X+d[0], s.Y+d[1]
		if !tronBotFrei(g, nx, ny) {
			continue
		}
		frei = append(frei, i)
		if w := tronBotFlaeche(g, nx, ny, 600); w > bestW {
			best, bestW = i, w
		}
	}
	if best < 0 {
		return
	}
	if len(frei) > 1 && rand.Intn(100) < 12 {
		best = frei[rand.Intn(len(frei))]
	}
	if kandidaten[best][0] != s.DX || kandidaten[best][1] != s.DY {
		tronLenken(s, kandidaten[best][0], kandidaten[best][1])
	}
}

func TestBotTronGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for match := 1; match <= 3; match++ {
			g := tronTestSpiel(stufe)
			schritte := 0
			for g.Status != "ende" && schritte < 40000 {
				schritte++
				if g.Status == "runde" {
					tronNaechsteRunde(g)
					continue
				}
				if g.Status != "spiel" {
					t.Fatalf("%s/%d: unerwarteter Status %q", stufe, match, g.Status)
				}
				tronBotDenken(g)
				tronTestMensch(g)
				tronSchritt(g)
			}
			if g.Status != "ende" || g.Sieger == "" {
				t.Fatalf("%s/%d: Match endete nicht (%d Schritte, Siege %d:%d)",
					stufe, match, schritte, g.Spieler[0].Sieg, g.Spieler[1].Sieg)
			}
			if g.Spieler[0].Sieg < tronZiel && g.Spieler[1].Sieg < tronZiel {
				t.Fatalf("%s/%d: Ende ohne drei Siege (%d:%d)", stufe, match,
					g.Spieler[0].Sieg, g.Spieler[1].Sieg)
			}
			t.Logf("%s/%d: %d Schritte, %d Runden, Siege %d:%d, Sieger %s",
				stufe, match, schritte, g.Runde, g.Spieler[0].Sieg, g.Spieler[1].Sieg, g.Sieger)
		}
	}
}

// Steht die Wand direkt voraus, darf der Bot nicht geradeaus fahren.
func TestBotTronLenktUmDieWand(t *testing.T) {
	g := tronTestSpiel(botSchwer)
	s := &g.Spieler[1]
	s.X, s.Y = tronSpalten-1, tronZeilen/2
	s.DX, s.DY = 1, 0
	g.Raster = make([]uint8, tronSpalten*tronZeilen)
	g.Raster[s.Y*tronSpalten+s.X] = s.Spur
	tronBotDenken(g)
	if s.WunschDX == 1 && s.WunschDY == 0 {
		t.Fatal("Bot will in die Wand")
	}
	tronSchritt(g)
	if s.Tot {
		t.Fatal("Bot ist in die Wand gefahren")
	}
}

// Zwischen den Runden startet niemand von selbst: Die Abrechnung bleibt
// stehen, bis ein Mensch „Starten“ drückt.
func TestBotTronLaesstRundeStehen(t *testing.T) {
	g := tronTestSpiel(botMittel)
	g.Status = "runde"
	g.Gewinner = 1
	runde := g.Runde
	for i := 0; i < 12; i++ {
		tronWeiter(g)
		tronBotDenken(g)
	}
	if g.Status != "runde" || g.Runde != runde {
		t.Fatalf("Abrechnung verändert: Status %q, Runde %d", g.Status, g.Runde)
	}
	tronNaechsteRunde(g)
	if g.Status != "spiel" || g.Runde != runde+1 {
		t.Fatalf("nach dem Klick: Status %q, Runde %d", g.Status, g.Runde)
	}
}

// Über die echte Route: action=bot startet das Match, der Bot überlebt die
// erste Runde und gewinnt sie, weil der Mensch nicht lenkt.
func TestBotTronUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "tron", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/tron?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	status, _, stand := mpStand(t, "tron", code, ids[0])
	if status != "spiel" {
		t.Fatalf("nach action=bot: Status %q", status)
	}
	spieler, _ := stand["spieler"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("nach action=bot: %d Spieler", len(spieler))
	}
	gesehen := false
	for i := 0; i < 60; i++ {
		time.Sleep(120 * time.Millisecond)
		status, _, neu := mpStand(t, "tron", code, ids[0])
		spieler, _ = neu["spieler"].([]any)
		if len(spieler) == 2 {
			if bot, _ := spieler[1].(map[string]any); bot != nil {
				if tot, _ := bot["tot"].(bool); tot {
					t.Fatalf("Bot ist gestorben (Runde %v)", neu["runde"])
				}
				if sieg, _ := bot["sieg"].(float64); int(sieg) > 0 {
					gesehen = true
				}
			}
		}
		if gesehen {
			return
		}
		if status == "ende" {
			break
		}
	}
	if !gesehen {
		t.Fatalf("Bot hat keine Runde gewonnen (Status %q)", status)
	}
}

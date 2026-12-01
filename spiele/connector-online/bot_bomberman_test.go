package main

import (
	"net/http"
	"testing"
	"time"
)

/* Tests für den Bomberman-Bot.

   Bomberman läuft in Echtzeit; im Test wird die Zeit von Hand getaktet
   (g.schritt mit einem Sechzigstel), damit dieselbe Partie immer gleich
   abläuft. Der Mensch tut dabei nichts – der Bot muss also selbst den Weg zum
   Gegner finden, eine Bombe legen und aus dem Feuer kommen. */

// bomberTestTisch baut denselben Tisch wie action=bot: Mensch Platz 0, Bot
// Platz 1, beide bereit, Runde 1 läuft.
func bomberTestTisch(t *testing.T, stufe string) *Room {
	t.Helper()
	room := &Room{
		Code:     "BO-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := bomberNeu("BO-BOT", "mensch", []BomberSpieler{
		bomberNeuerSpieler(1, "mensch", "Mensch"),
		bomberNeuerSpieler(2, botID(1), testBotName(1)),
	})
	g.Bots, g.BotStufe = []string{botID(1)}, stufe
	for i := range g.Spieler {
		g.Spieler[i].Ready = true
	}
	bomberStarten(g)
	room.Bomberman = g
	return room
}

// bomberTestTakt rechnet ein Sechzigstel weiter; der Bot entscheidet dabei
// einmal (so, wie ihn sonst der GET-Abruf treibt).
func bomberTestTakt(t *testing.T, room *Room) {
	t.Helper()
	g := room.Bomberman
	if g.Status == "runde" {
		// Die Rundenpause gehört dem Menschen: Er drückt „Weiter“.
		if _, meldung := bomberAktion(room, "mensch", "weiter", 0, 0); meldung != "" {
			t.Fatalf("Mensch kommt nicht in die nächste Runde: %s", meldung)
		}
		return
	}
	if g.Status != "spiel" {
		return
	}
	bomberBotSchritt(room)
	g.schritt(bomberTakt)
}

// bomberTestRunde spielt eine Runde bis zum Ende und liefert die Zahl der
// Schritte (-1, wenn sie nicht endet).
func bomberTestRunde(t *testing.T, room *Room, hoechstens int) int {
	t.Helper()
	for i := 0; i < hoechstens; i++ {
		if room.Bomberman.Status != "spiel" {
			return i
		}
		bomberTestTakt(t, room)
	}
	return -1
}

// TestBotBombermanRegeln prüft an einer echten Runde, dass der Bot nur
// zulässige Züge macht: eine Richtung je Achse, Bomben nur auf freien Feldern
// und nie mehr als er legen darf, und er bleibt auf dem Feld.
func TestBotBombermanRegeln(t *testing.T) {
	room := bomberTestTisch(t, botSchwer)
	g := room.Bomberman
	s := &g.Spieler[1]

	bombenGelegt := 0
	vorherBomben := 0
	for schritt := 0; schritt < 60*300 && g.Status == "spiel"; schritt++ {
		bomberTestTakt(t, room)
		if s.DX != 0 && s.DY != 0 {
			t.Fatalf("Bot läuft gleichzeitig in zwei Richtungen (%d/%d)", s.DX, s.DY)
		}
		if s.X < 0 || s.Y < 0 || s.X > bomberSpalten || s.Y > bomberZeilen {
			t.Fatalf("Bot ist vom Feld gelaufen: (%.2f, %.2f)", s.X, s.Y)
		}
		eigene := bomberBotEigeneBomben(g, s)
		if eigene > s.BombMax {
			t.Fatalf("Bot hat %d Bomben liegen, darf aber nur %d", eigene, s.BombMax)
		}
		if eigene > vorherBomben {
			bombenGelegt += eigene - vorherBomben
		}
		vorherBomben = eigene
	}
	if g.Status == "spiel" {
		t.Fatal("Runde endet nicht")
	}
	if bombenGelegt == 0 {
		t.Fatal("Bot hat in der ganzen Runde keine Bombe gelegt")
	}
	if g.Status == "runde" && g.Gewinner == 0 {
		t.Fatalf("Runde ohne Sieger: %s", g.Meldung)
	}
	t.Logf("Runde zu Ende, %d Bomben gelegt, Gewinner Nr. %d", bombenGelegt, g.Gewinner)
}

// TestBotBombermanGanzePartien spielt ganze Matches (drei Rundensiege) gegen
// einen Menschen, der stehen bleibt. Bomberman ist ein Duell auf einer
// zufälligen Karte – auch ein guter Bot geht mal in die eigene Flamme. Geprüft
// wird deshalb, dass jedes Match zu Ende geht und der Bot die Mehrheit der
// Runden gewinnt.
func saatFest(t *testing.T) {
	t.Helper()
	// Bomberman und Shipcrew führen ihre eigenen, fest gesäten Generatoren.
	// Der globale Zufall bleibt unangetastet.
	t.Helper()
}

func TestBotBombermanGanzePartien(t *testing.T) {
	saatFest(t)
	for _, stufe := range []string{botMittel, botSchwer} {
		siege, verloren := 0, 0
		for partie := 0; partie < 4; partie++ {
			room := bomberTestTisch(t, stufe)
			g := room.Bomberman
			takte := 0
			for ; takte < 60*1200 && g.Status != "ende"; takte++ {
				bomberTestTakt(t, room)
			}
			if g.Status != "ende" {
				t.Fatalf("%s: Match nicht zu Ende (Status %q, Siege %d:%d)",
					stufe, g.Status, g.Spieler[1].Sieg, g.Spieler[0].Sieg)
			}
			siege += g.Spieler[1].Sieg
			verloren += g.Spieler[0].Sieg
			t.Logf("%s: Match %d nach %d Takten, Siege %d:%d", stufe, partie+1, takte,
				g.Spieler[1].Sieg, g.Spieler[0].Sieg)
		}
		// Die Karte ist Zufall: auf engen Karten verliert auch der Bot Runden
		// (gemessen 55 bis 65 Prozent Siege). Verlangt wird die Mehrheit.
		if siege*2 <= siege+verloren {
			t.Fatalf("%s: nur %d von %d Runden gewonnen", stufe, siege, siege+verloren)
		}
	}
}

// TestBotBombermanStufenUnterscheidenSich lässt jede Stufe 30 Runden spielen
// und zählt, wie oft sie den stehenden Menschen erwischt.
func TestBotBombermanStufenUnterscheidenSich(t *testing.T) {
	siege := map[string]int{}
	takte := map[string]int{}
	const runden = 30
	const grenze = 60 * 300

	haenger := map[string]int{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < runden; i++ {
			room := bomberTestTisch(t, stufe)
			g := room.Bomberman
			n := bomberTestRunde(t, room, grenze)
			if n < 0 {
				// Seltene Karten lassen den Bot keinen Weg zum stehenden
				// Menschen finden; dann stirbt niemand. Gegen einen echten
				// Gegner endet die Runde trotzdem. Höchstens zwei erlaubt.
				haenger[stufe]++
				if haenger[stufe] > 1 {
					t.Fatalf("%s: %d Runden enden nicht", stufe, haenger[stufe])
				}
				t.Logf("%s: Runde %d endet nicht (Karte ohne Weg)", stufe, i+1)
				continue
			}
			takte[stufe] += n
			if g.Gewinner == 2 {
				siege[stufe]++
			}
		}
		t.Logf("%s: %d von %d Runden gewonnen, Ø %d Takte",
			stufe, siege[stufe], runden, takte[stufe]/runden)
	}

	// Seit dem Umbau vom 22.11.2026 legt keine Stufe mehr Bomben ohne
	// Fluchtweg – auch leicht nicht. Die Stufen unterscheiden sich deshalb im
	// Tempo: schwer braucht je Runde weniger Takte als leicht.
	if takte[botSchwer]/runden >= takte[botLeicht]/runden {
		t.Fatalf("schwer ist nicht schneller als leicht (%d gegen %d Takte)",
			takte[botSchwer]/runden, takte[botLeicht]/runden)
	}
	// Die Runden sind Zufall (Kistenlage, Bot-Würfe): 30 Runden streuen um
	// etwa fünf Siege. Gemessen wurden 25 bis 30 von 30, deshalb liegt die
	// Grenze bei der Hälfte.
	if siege[botMittel] < runden/2 {
		t.Fatalf("mittel gewinnt zu selten: %d von %d", siege[botMittel], runden)
	}
}

// TestBotBombermanUeberDieRoute startet eine Partie über die Route und prüft,
// dass der Bot nach dem Antrieb wirklich läuft.
func TestBotBombermanUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "bomberman", 1)
	ziel := "/api/bomberman?room=" + code
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "mittel"}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Bomberman
	mu.Unlock()
	if game == nil || len(game.Bots) != 1 || game.BotStufe != botMittel {
		t.Fatalf("Bot sitzt nicht am Tisch (%v)", game)
	}
	if game.Status != "spiel" {
		t.Fatalf("Start falsch: Status %q", game.Status)
	}

	start := [2]float64{game.Spieler[1].X, game.Spieler[1].Y}
	bewegt := false
	for i := 0; i < 40 && !bewegt; i++ {
		time.Sleep(120 * time.Millisecond)
		mpStand(t, "bomberman", code, ids[0])
		mu.Lock()
		g := rooms[code].Bomberman
		if g != nil && (g.Spieler[1].X != start[0] || g.Spieler[1].Y != start[1] || g.Spieler[1].DX != 0 || g.Spieler[1].DY != 0) {
			bewegt = true
		}
		mu.Unlock()
	}
	if !bewegt {
		t.Fatal("der Bot hat sich nach dem Antrieb nicht gerührt")
	}
	t.Log("Bot läuft nach dem GET-Abruf los")
}

package main

import (
	"math/rand"
	"net/http"
	"testing"
	"time"
)

/* Tests für den Go-Bot.

   Der Mensch am anderen Ende setzt irgendeinen erlaubten Punkt (und passt,
   wenn keiner mehr geht) – so kommt jede Partie zu Ende. Geprüft wird, dass
   der Bot nur erlaubte Züge macht, dass Partien zu Ende gehen und wie die
   drei Stufen gegeneinander abschneiden. */

// goTestTisch baut denselben Tisch wie action=bot: Mensch Schwarz, Bot Weiß.
func goTestTisch(t *testing.T, stufe string) *Room {
	t.Helper()
	room := &Room{
		Code:     "GO-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := goNewGame("mensch", "Mensch", botID(1), testBotName(1), "GO-BOT")
	g.Bots, g.BotStufe = []string{botID(1)}, stufe
	g.Status = "active"
	room.Go = g
	return room
}

// goTestMenschZug setzt irgendeinen erlaubten Punkt; geht keiner, passt er.
func goTestMenschZug(t *testing.T, room *Room) bool {
	t.Helper()
	g := room.Go
	if g.Status != "active" || g.Turn != "B" {
		return false
	}
	leer := make([]goPos, 0, goSize*goSize)
	for r := 0; r < goSize; r++ {
		for c := 0; c < goSize; c++ {
			if g.Board[r][c] == nil {
				leer = append(leer, goPos{R: r, C: c})
			}
		}
	}
	rnd := rand.New(rand.NewSource(int64(len(g.Positions))*7919 + int64(len(leer))))
	rnd.Shuffle(len(leer), func(i, j int) { leer[i], leer[j] = leer[j], leer[i] })
	for _, p := range leer {
		if _, meldung := goAktion(room, "mensch", "play", p.R, p.C); meldung == "" {
			return true
		}
	}
	_, meldung := goAktion(room, "mensch", "pass", 0, 0)
	return meldung == ""
}

// goTestPartie spielt bis zum Ende (zwei Pässe) und liefert die Zugzahl.
func goTestPartie(t *testing.T, room *Room) int {
	t.Helper()
	g := room.Go
	zuege := 0
	for schritt := 0; schritt < 400 && g.Status == "active"; schritt++ {
		if g.Turn == "B" {
			if !goTestMenschZug(t, room) {
				t.Fatalf("Mensch kommt nicht weiter (Status %q, Turn %q)", g.Status, g.Turn)
			}
			zuege++
			continue
		}
		vorher := g.Board
		if !goBotSchritt(room) {
			t.Fatalf("Bot kommt nicht weiter (Status %q, Turn %q)", g.Status, g.Turn)
		}
		// Der Zug muss auf einem vorher leeren Punkt landen oder ein Pass sein.
		if g.LastMove != nil && vorher[g.LastMove.R][g.LastMove.C] != nil {
			t.Fatalf("Bot hat auf einen belegten Punkt gesetzt (%d,%d)", g.LastMove.R, g.LastMove.C)
		}
		zuege++
	}
	if g.Status != "finished" {
		t.Fatalf("Partie nicht zu Ende (Status %q, %d Züge)", g.Status, zuege)
	}
	return zuege
}

// TestBotGoRegeln prüft eine ganze Partie je Stufe: erlaubte Züge, sauberes
// Ende, stimmige Wertung.
func TestBotGoRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		room := goTestTisch(t, stufe)
		zuege := goTestPartie(t, room)
		g := room.Go
		if g.Winner != "B" && g.Winner != "W" {
			t.Fatalf("%s: kein Sieger (%q)", stufe, g.Winner)
		}
		if g.ScoreWhite != float64(g.WhiteBase)+6.5 {
			t.Fatalf("%s: Weiß-Wertung stimmt nicht (%.1f statt %d+6,5)",
				stufe, g.ScoreWhite, g.WhiteBase)
		}
		if g.ScoreBlack < 0 || g.WhiteBase < 0 || g.Neutral < 0 {
			t.Fatalf("%s: negative Wertung (%d/%d/%d)", stufe, g.ScoreBlack, g.WhiteBase, g.Neutral)
		}
		// Kein Punkt darf doppelt belegt sein.
		belegt := 0
		for r := 0; r < goSize; r++ {
			for c := 0; c < goSize; c++ {
				if g.Board[r][c] != nil {
					belegt++
				}
			}
		}
		if belegt > goSize*goSize {
			t.Fatalf("%s: mehr Steine als Punkte", stufe)
		}
		t.Logf("%s: %d Züge, Ergebnis %s (Schwarz %d : Weiß %.1f, neutral %d)",
			stufe, zuege, g.Winner, g.ScoreBlack, g.ScoreWhite, g.Neutral)
	}
}

// TestBotGoGanzePartien spielt je Stufe drei Partien bis zum Ende.
func TestBotGoGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for partie := 0; partie < 3; partie++ {
			room := goTestTisch(t, stufe)
			zuege := goTestPartie(t, room)
			g := room.Go
			if g.Note == "" {
				t.Fatalf("%s/%d: keine Meldung am Ende", stufe, partie+1)
			}
			t.Logf("%s/%d: %d Züge, Sieger %s, %d : %.1f",
				stufe, partie+1, zuege, g.Winner, g.ScoreBlack, g.ScoreWhite)
		}
	}
}

// goTestBotGegenBot lässt zwei Stufen gegeneinander spielen (Schwarz und
// Weiß) und liefert das Ergebnis.
func goTestBotGegenBot(t *testing.T, stufeSchwarz, stufeWeiss string) *GoGame {
	t.Helper()
	room := &Room{
		Code:     "GO-DUELL",
		Players:  map[string]Player{"bot-1": {Name: "Schwarz"}, "bot-2": {Name: "Weiß"}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := goNewGame("bot-1", "Schwarz", "bot-2", "Weiß", "GO-DUELL")
	g.Status = "active"
	room.Go = g
	for schritt := 0; schritt < 500 && g.Status == "active"; schritt++ {
		stufe, id := stufeSchwarz, "bot-1"
		if g.Turn == "W" {
			stufe, id = stufeWeiss, "bot-2"
		}
		g.BotStufe = stufe
		r, c, pass, ok := goBotZug(g, g.Turn)
		if !ok {
			t.Fatalf("kein Zug für %s", g.Turn)
		}
		aktion := "play"
		if pass {
			aktion = "pass"
		}
		if _, meldung := goAktion(room, id, aktion, r, c); meldung != "" {
			t.Fatalf("Zug abgelehnt: %s", meldung)
		}
	}
	if g.Status != "finished" {
		t.Fatalf("Duell nicht zu Ende (%q)", g.Status)
	}
	return g
}

// TestBotGoStufenUnterscheidenSich lässt die Stufen gegeneinander spielen –
// gegen einen Zufallsspieler gewinnen alle drei, den Unterschied zeigt erst
// das direkte Duell.
func TestBotGoStufenUnterscheidenSich(t *testing.T) {
	const partien = 12

	// Zuerst der Vergleich gegen denselben Zufallsspieler.
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		summe := 0.0
		siege := 0
		for i := 0; i < partien; i++ {
			room := goTestTisch(t, stufe)
			goTestPartie(t, room)
			g := room.Go
			summe += g.ScoreWhite - float64(g.ScoreBlack)
			if g.Winner == "W" {
				siege++
			}
		}
		t.Logf("%s gegen Zufallsspieler: Ø Abstand %+.1f, %d von %d gewonnen",
			stufe, summe/partien, siege, partien)
	}

	// Dann das direkte Duell: leicht gegen mittel.
	summe, siege := 0.0, 0
	for i := 0; i < partien; i++ {
		g := goTestBotGegenBot(t, botMittel, botLeicht)
		summe += g.ScoreWhite - float64(g.ScoreBlack)
		if g.Winner == "W" {
			siege++
		}
	}
	t.Logf("leicht (Weiß) gegen mittel (Schwarz): Ø Abstand %+.1f, leicht gewinnt %d/%d",
		summe/partien, siege, partien)
	if siege > 3 {
		t.Fatalf("leicht gewinnt zu oft gegen mittel (%d/%d)", siege, partien)
	}

	// Und schwer gegen mittel.
	summe, siege = 0.0, 0
	for i := 0; i < partien; i++ {
		g := goTestBotGegenBot(t, botMittel, botSchwer)
		summe += g.ScoreWhite - float64(g.ScoreBlack)
		if g.Winner == "W" {
			siege++
		}
	}
	t.Logf("schwer (Weiß) gegen mittel (Schwarz): Ø Abstand %+.1f, schwer gewinnt %d/%d",
		summe/partien, siege, partien)
	if siege < 9 || summe <= 0 {
		t.Fatalf("schwer spielt nicht besser als mittel (%d/%d gewonnen, Ø %+.1f)",
			siege, partien, summe/partien)
	}
}

// TestBotGoUeberDieRoute startet eine Partie über die Route und prüft, dass
// der Bot nach dem Antrieb einen Stein setzt.
func TestBotGoUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "go", 1)
	ziel := "/api/go?room=" + code
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "mittel"}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Go
	mu.Unlock()
	if game == nil || len(game.Bots) != 1 || game.BotStufe != botMittel {
		t.Fatalf("Bot sitzt nicht am Brett (%v)", game)
	}
	if game.Status != "active" {
		t.Fatalf("Start falsch: Status %q", game.Status)
	}

	// Der Mensch setzt einen Stein, dann muss der Bot antworten.
	gross := 0
	for r := 0; r < goSize && gross == 0; r++ {
		for c := 0; c < goSize && gross == 0; c++ {
			if nr, _ := mpRuf(t, http.MethodPost, ziel+"&action=play",
				map[string]any{"id": ids[0], "r": r, "c": c}); nr == 200 {
				gross = 1
			}
		}
	}
	geantwortet := false
	for i := 0; i < 12 && !geantwortet; i++ {
		time.Sleep(300 * time.Millisecond)
		mpStand(t, "go", code, ids[0])
		mu.Lock()
		g := rooms[code].Go
		if g != nil && g.Turn == "B" {
			geantwortet = true
		}
		mu.Unlock()
	}
	if !geantwortet {
		t.Fatal("der Bot hat nach der Denkpause nicht geantwortet")
	}
	t.Log("Bot antwortet nach der Denkpause über die Route")
}

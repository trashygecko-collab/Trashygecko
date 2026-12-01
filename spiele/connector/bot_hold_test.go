package main

import (
	"math/rand"
	"net/http"
	"testing"
	"time"
)

/* Tests für den Hold-the-Line-Bot.

   Der Mensch am anderen Ende setzt eine zufällige erlaubte Linie – so kommt
   jede Partie zu Ende. Geprüft wird, dass der Bot nur erlaubte Linien zieht,
   dass Partien zu Ende gehen und wie die drei Stufen gegeneinander und gegen
   denselben Zufallsspieler abschneiden. */

// holdTestTisch baut eine Partie Mensch gegen Bot, wie action=bot sie anlegt.
func holdTestTisch(t *testing.T, stufe, kennung string) *Room {
	t.Helper()
	room := &Room{
		Code:     "HOLD-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := holdNewGame("mensch", "Mensch", botID(1), testBotName(1), kennung)
	g.Bots, g.BotStufe = []string{botID(1)}, stufe
	g.Status = "active"
	g.Note = ""
	room.Hold = g
	return room
}

// holdTestMenschZug zieht eine zufällige erlaubte Linie des Menschen.
func holdTestMenschZug(t *testing.T, room *Room, rnd *rand.Rand) bool {
	t.Helper()
	g := room.Hold
	if g.Status != "active" || g.Current != "red" {
		return false
	}
	zuege := holdBotZuege(g.Lines)
	if len(zuege) == 0 {
		return false
	}
	z := zuege[rnd.Intn(len(zuege))]
	if _, meldung := holdAktion(room, "mensch", "line", z[0], z[1]); meldung != "" {
		t.Fatalf("Mensch abgelehnt: %s", meldung)
	}
	return true
}

// holdTestPartie spielt bis zum Ende und prüft dabei jede Linie.
func holdTestPartie(t *testing.T, room *Room, rnd *rand.Rand) int {
	t.Helper()
	g := room.Hold
	linien := 0
	for schritt := 0; schritt < 60 && g.Status == "active"; schritt++ {
		vorher := append([]HoldLine(nil), g.Lines...)
		if g.Current == "red" {
			if !holdTestMenschZug(t, room, rnd) {
				t.Fatalf("Mensch kommt nicht weiter (Status %q, Current %q)", g.Status, g.Current)
			}
		} else {
			if !holdBotSchritt(room) {
				t.Fatalf("Bot kommt nicht weiter (Status %q, Current %q)", g.Status, g.Current)
			}
		}
		linien++
		// Jede neue Linie muss gegen alle älteren erlaubt sein.
		if len(g.Lines) != len(vorher)+1 {
			t.Fatalf("kein Zug protokolliert (%d → %d Linien)", len(vorher), len(g.Lines))
		}
		neu := g.Lines[len(g.Lines)-1]
		for _, alt := range vorher {
			if holdSegmentsTouch(holdPointOf(alt.A), holdPointOf(alt.B),
				holdPointOf(neu.A), holdPointOf(neu.B)) {
				t.Fatalf("Linie %d–%d berührt %d–%d", neu.A, neu.B, alt.A, alt.B)
			}
		}
	}
	if g.Status != "finished" {
		t.Fatalf("Partie nicht zu Ende (%q, %d Linien)", g.Status, linien)
	}
	if g.Winner != "red" && g.Winner != "blue" {
		t.Fatalf("kein Sieger (%q)", g.Winner)
	}
	return linien
}

// TestBotHoldRegeln prüft eine ganze Partie je Stufe.
func TestBotHoldRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		room := holdTestTisch(t, stufe, "HOLD-"+stufe)
		linien := holdTestPartie(t, room, rand.New(rand.NewSource(7)))
		g := room.Hold
		t.Logf("%s: %d Linien, Sieger %s, %s", stufe, linien, g.Winner, g.Note)
		if g.Note == "" {
			t.Fatalf("%s: keine Meldung am Ende", stufe)
		}
	}
}

// TestBotHoldGanzePartien spielt je Stufe vier Partien bis zum Ende.
func TestBotHoldGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		siege := 0
		for partie := 0; partie < 4; partie++ {
			room := holdTestTisch(t, stufe, "HOLD-"+stufe+"-"+string(rune('A'+partie)))
			rnd := rand.New(rand.NewSource(int64(partie)*7919 + 3))
			linien := holdTestPartie(t, room, rnd)
			g := room.Hold
			if g.Winner == "blue" {
				siege++
			}
			t.Logf("%s/%d: %d Linien, Sieger %s", stufe, partie+1, linien, g.Winner)
		}
		if siege == 0 {
			t.Fatalf("%s: keine Partie gewonnen", stufe)
		}
	}
}

// holdTestDuell lässt zwei Stufen gegeneinander spielen.
func holdTestDuell(t *testing.T, rot, blau string, runde int) string {
	t.Helper()
	room := &Room{
		Code:     "HOLD-DUELL",
		Players:  map[string]Player{"r": {Name: "Rot"}, "b": {Name: "Blau"}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	kennung := "H" + string(rune('A'+runde%26)) + string(rune('A'+runde/26)) + rot[:1] + blau[:1]
	g := holdNewGame("r", "Rot", "b", "Blau", kennung)
	g.Status = "active"
	g.Bots, g.BotStufe = []string{botID(1)}, rot
	room.Hold = g
	for schritt := 0; schritt < 60 && g.Status == "active"; schritt++ {
		id, stufe := "r", rot
		if g.Current == "blue" {
			id, stufe = "b", blau
		}
		g.BotStufe = stufe
		a, b, ok := holdBotZug(g, g.Current)
		if !ok {
			t.Fatalf("kein Zug für %s", g.Current)
		}
		if _, meldung := holdAktion(room, id, "line", a, b); meldung != "" {
			t.Fatalf("Zug abgelehnt: %s", meldung)
		}
	}
	if g.Status != "finished" {
		t.Fatalf("Duell nicht zu Ende (%q)", g.Status)
	}
	return g.Winner
}

// TestBotHoldStufenUnterscheidenSich vergleicht die drei Stufen gegen
// denselben Zufallsspieler und im direkten Duell.
func TestBotHoldStufenUnterscheidenSich(t *testing.T) {
	const partien = 30
	siege := map[string]int{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < partien; i++ {
			room := holdTestTisch(t, stufe, "Z"+stufe[:1]+string(rune('A'+i%26))+string(rune('A'+i/26)))
			rnd := rand.New(rand.NewSource(int64(i)*7919 + 13))
			holdTestPartie(t, room, rnd)
			if room.Hold.Winner == "blue" {
				siege[stufe]++
			}
		}
		t.Logf("%s gegen Zufallsspieler (als Blau): %d von %d gewonnen", stufe, siege[stufe], partien)
	}
	if siege[botSchwer] <= siege[botLeicht] || siege[botSchwer] <= siege[botMittel] {
		t.Fatalf("schwer gewinnt nicht am häufigsten: leicht %d, mittel %d, schwer %d",
			siege[botLeicht], siege[botMittel], siege[botSchwer])
	}
	if siege[botSchwer] < siege[botLeicht]+5 {
		t.Fatalf("schwer kaum besser als leicht: %d gegen %d", siege[botSchwer], siege[botLeicht])
	}

	// Direktes Duell: die stärkere Stufe gewinnt auch als erster Spieler.
	for _, paar := range [][2]string{{botSchwer, botMittel}, {botMittel, botLeicht}} {
		rot := 0
		for i := 0; i < 20; i++ {
			if holdTestDuell(t, paar[0], paar[1], i) == "red" {
				rot++
			}
		}
		t.Logf("Duell %s (Rot) gegen %s (Blau): Rot %d von 20", paar[0], paar[1], rot)
		if rot < 15 {
			t.Fatalf("%s gewinnt nicht gegen %s (%d von 20)", paar[0], paar[1], rot)
		}
	}
}

// TestBotHoldUeberDieRoute startet eine Partie über die Route und prüft, dass
// der Bot nach der Denkpause antwortet.
func TestBotHoldUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "hold", 1)
	ziel := "/api/hold?room=" + code
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Hold
	mu.Unlock()
	if game == nil || len(game.Bots) != 1 || game.BotStufe != botSchwer {
		t.Fatalf("Bot sitzt nicht am Brett (%v)", game)
	}
	if game.Status != "active" || game.Current != "red" {
		t.Fatalf("Start falsch: Status %q, Current %q", game.Status, game.Current)
	}

	// Der Mensch zieht, dann muss der Bot nach der Denkpause antworten.
	zuege := holdBotZuege(game.Lines)
	if len(zuege) == 0 {
		t.Fatal("keine Linie für den Menschen")
	}
	if nr, _ := mpRuf(t, http.MethodPost, ziel+"&action=line",
		map[string]any{"id": ids[0], "a": zuege[0][0], "b": zuege[0][1]}); nr != 200 {
		t.Fatalf("Mensch: Zug %d", nr)
	}
	geantwortet := false
	for i := 0; i < 12 && !geantwortet; i++ {
		time.Sleep(200 * time.Millisecond)
		mpStand(t, "hold", code, ids[0])
		mu.Lock()
		g := rooms[code].Hold
		if g != nil && len(g.Lines) >= 2 {
			geantwortet = true
		}
		mu.Unlock()
	}
	if !geantwortet {
		t.Fatal("der Bot hat nach der Denkpause nicht geantwortet")
	}
	t.Log("Bot antwortet nach der Denkpause über die Route")
}

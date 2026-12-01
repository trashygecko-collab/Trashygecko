package main

import (
	"net/http"
	"testing"
	"time"
)

/* Tests für den Paare-Bot.

   Der Bot rechnet eine Runde im Kopf durch (Karten merken, Paare suchen,
   Fehlgriffe zählen) und meldet erst, wenn seine Zeit um ist. Geprüft wird
   die Rechnung selbst, eine ganze Partie gegen einen Menschen, der Vergleich
   der drei Stufen und der Weg über die Route. */

// paareTestSpiel baut eine Partie Mensch gegen Bot, wie action=bot sie anlegt.
func paareTestSpiel(t *testing.T, stufe string, paare int) *Room {
	t.Helper()
	room := &Room{
		Code:     "PAARE-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := &PaareGame{
		ID:       "PAARE-" + stufe,
		RedID:    "mensch",
		RedName:  "Mensch",
		BlueID:   botID(1),
		BlueName: "Robi",
		Kind:     "symbols",
		Pairs:    paare,
		Status:   "active",
		Bots:     []string{botID(1)},
		BotStufe: stufe,
	}
	g.BotPlan = paareBotPlan(g, stufe)
	g.BotFrist = time.Now().Add(time.Duration(g.BotPlan.Time) * time.Millisecond)
	room.Paare = g
	return room
}

// TestBotPaareRegeln prüft die gerechneten Ergebnisse je Stufe.
func TestBotPaareRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		room := paareTestSpiel(t, stufe, 8)
		plan := room.Paare.BotPlan
		if plan == nil {
			t.Fatalf("%s: kein Plan", stufe)
		}
		if plan.Time <= 0 {
			t.Fatalf("%s: Zeit %d", stufe, plan.Time)
		}
		if plan.Mistakes < 0 {
			t.Fatalf("%s: negative Fehler %d", stufe, plan.Mistakes)
		}
		// Die Zeit muss aus Aufdecken und Sperren erklärt sein: sie liegt
		// zwischen 25 Aufdeckern und dem Maximum aus 600 Aufdeckern.
		ms, _, _ := paareBotTempo(stufe)
		if plan.Time < int64(paareBotKarten*ms) {
			t.Fatalf("%s: Zeit %d ms zu kurz für %d Karten", stufe, plan.Time, paareBotKarten)
		}
		if plan.Time > int64(600*ms+90*paareBotSperre) {
			t.Fatalf("%s: Zeit %d ms unplausibel hoch", stufe, plan.Time)
		}
		t.Logf("%s: %.1f s, %d Fehlversuche", stufe,
			float64(plan.Time)/1000, plan.Mistakes)
	}
}

// TestBotPaareGanzePartien spielt je Stufe vier Partien bis zum Ende.
func TestBotPaareGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for partie := 0; partie < 4; partie++ {
			room := paareTestSpiel(t, stufe, 8+partie%3)
			g := room.Paare
			// Der Mensch braucht länger als der Bot – so gewinnt der Bot.
			menschZeit := g.BotPlan.Time + 4000
			if _, meldung := paareAktion(room, "mensch", "done", menschZeit, 3); meldung != "" {
				t.Fatalf("%s/%d: Mensch abgelehnt: %s", stufe, partie+1, meldung)
			}
			if g.Status != "active" {
				t.Fatalf("%s/%d: Partie endet zu früh (Status %q)", stufe, partie+1, g.Status)
			}
			// Der Bot meldet nach seiner Zeit – über denselben Weg wie der Mensch.
			g.BotFrist = time.Now().Add(-time.Second)
			if !paareBotTreiben(room, time.Now()) {
				t.Fatalf("%s/%d: Bot meldet nicht", stufe, partie+1)
			}
			if g.Status != "finished" {
				t.Fatalf("%s/%d: Partie nicht zu Ende (Status %q)", stufe, partie+1, g.Status)
			}
			if g.Winner != "blue" {
				t.Fatalf("%s/%d: Sieger %q statt blue", stufe, partie+1, g.Winner)
			}
			if g.BlueDone == nil || g.BlueDone.Time != g.BotPlan.Time {
				t.Fatalf("%s/%d: Bot-Ergebnis weicht vom Plan ab", stufe, partie+1)
			}
			// Eine zweite Meldung darf nicht durchgehen.
			if _, meldung := paareAktion(room, botID(1), "done", 1, 0); meldung == "" {
				t.Fatalf("%s/%d: doppelte Meldung angenommen", stufe, partie+1)
			}
			t.Logf("%s/%d: Bot %.1f s, Mensch %.1f s, Sieger %s", stufe, partie+1,
				float64(g.BotPlan.Time)/1000, float64(menschZeit)/1000, g.Winner)
		}
	}
}

// TestBotPaareStufenUnterscheidenSich vergleicht 20 Runden je Stufe.
func TestBotPaareStufenUnterscheidenSich(t *testing.T) {
	const runden = 20
	zeit := map[string]float64{}
	fehler := map[string]float64{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		summeZeit, summeFehler := 0.0, 0.0
		for i := 0; i < runden; i++ {
			room := paareTestSpiel(t, stufe, 8+i%5)
			summeZeit += float64(room.Paare.BotPlan.Time) / 1000
			summeFehler += float64(room.Paare.BotPlan.Mistakes)
		}
		zeit[stufe] = summeZeit / runden
		fehler[stufe] = summeFehler / runden
		t.Logf("%s: Ø %.1f s, Ø %.1f Fehlversuche", stufe, zeit[stufe], fehler[stufe])
	}

	if !(zeit[botLeicht] > zeit[botMittel] && zeit[botMittel] > zeit[botSchwer]) {
		t.Fatalf("Zeiten nicht gestaffelt: leicht %.1f, mittel %.1f, schwer %.1f",
			zeit[botLeicht], zeit[botMittel], zeit[botSchwer])
	}
	if !(fehler[botLeicht] > fehler[botSchwer]) {
		t.Fatalf("Fehlversuche nicht gestaffelt: leicht %.1f, schwer %.1f",
			fehler[botLeicht], fehler[botSchwer])
	}
}

// TestBotPaareUeberDieRoute startet eine Partie über die Route und prüft, dass
// der Bot sein Ergebnis über den GET-Weg meldet.
func TestBotPaareUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "paare", 1)
	ziel := "/api/paare?room=" + code
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer", "pairs": 8}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Paare
	mu.Unlock()
	if game == nil || len(game.Bots) != 1 || game.BotStufe != botSchwer {
		t.Fatalf("Bot sitzt nicht am Brett (%v)", game)
	}
	if game.Status != "active" || game.BotPlan == nil {
		t.Fatalf("Start falsch: Status %q, Plan %v", game.Status, game.BotPlan)
	}

	// Ohne abgelaufene Zeit passiert nichts.
	if nr, _ := mpRuf(t, http.MethodGet, ziel+"&id="+ids[0], nil); nr != 200 {
		t.Fatalf("GET vor der Zeit: %d", nr)
	}
	mu.Lock()
	nochOffen := rooms[code].Paare.BlueDone == nil
	rooms[code].Paare.BotFrist = time.Now().Add(-time.Second)
	mu.Unlock()
	if !nochOffen {
		t.Fatal("Bot hat vor seiner Zeit gemeldet")
	}

	_, _, spiel := mpStand(t, "paare", code, ids[0])
	if spiel == nil || spiel["redId"] != ids[0] {
		t.Fatalf("kein Spielstand über die Route: %v", spiel)
	}
	if spiel["status"] != "active" && spiel["status"] != "finished" {
		t.Fatalf("unerwarteter Stand: %v", spiel["status"])
	}
	mu.Lock()
	g := rooms[code].Paare
	gemeldet := g.BlueDone != nil
	mu.Unlock()
	if !gemeldet {
		t.Fatal("der Bot hat nach seiner Zeit nicht gemeldet")
	}
	t.Logf("Bot meldet über die Route: %.1f s, %d Fehlversuche",
		float64(game.BotPlan.Time)/1000, game.BotPlan.Mistakes)
}

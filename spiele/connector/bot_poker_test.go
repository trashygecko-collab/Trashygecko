package main

import (
	"fmt"
	"net/http"
	"testing"
	"time"
)

// pokerTestTisch baut denselben Tisch wie action=bot: Mensch auf Platz 0,
// zwei Bots dahinter, alle bereit, erste Hand läuft.
func pokerTestTisch(t *testing.T, stufe string) *Room {
	t.Helper()
	room := &Room{
		Code:     "PO-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := &PokerGame{
		ID:       "PO-BOT",
		HostID:   "mensch",
		Status:   "invited",
		Blinds:   []int{pokerKleinerBB, pokerGrosserBB},
		BotID:    botID(1),
		Bots:     []string{botID(1), botID(2)},
		BotStufe: stufe,
	}
	g.Spieler = append(g.Spieler, pokerNeuerSpieler("mensch", "Mensch"))
	for n := 1; n <= 2; n++ {
		g.Spieler = append(g.Spieler, pokerNeuerSpieler(botID(n), testBotName(n)))
	}
	for i := range g.Spieler {
		g.Spieler[i].Ready = true
	}
	room.Poker = g
	if _, meldung := pokerAktion(room, "mensch", "start", 0); meldung != "" {
		t.Fatalf("Start klappt nicht: %s", meldung)
	}
	return room
}

// pokerTestBotZug lässt einen Bot handeln; die Denkpause wird übersprungen.
func pokerTestBotZug(room *Room) bool {
	if _, _, ok := pokerBotAuftrag(room.Poker); !ok {
		return false
	}
	jetzt := time.Now()
	pokerBotTreiben(room, jetzt)
	return pokerBotTreiben(room, jetzt.Add(10*time.Second))
}

// pokerTestMenschZug spielt den Menschen mit einer festen Regel: schieben,
// bis 50 Cent mitgehen, sonst passen.
func pokerTestMenschZug(room *Room) bool {
	g := room.Poker
	if g.Status != "active" {
		return false
	}
	if g.Runde == "showdown" {
		_, meldung := pokerAktion(room, "mensch", "naechste", 0)
		return meldung == ""
	}
	if g.AmZug != 0 {
		return false
	}
	p := &g.Spieler[0]
	zu := g.Hoechster - p.Einsatz
	aktion := "check"
	if zu > 0 {
		if zu <= 50 && zu < p.Chips {
			aktion = "call"
		} else {
			aktion = "fold"
		}
	}
	_, meldung := pokerAktion(room, "mensch", aktion, 0)
	return meldung == ""
}

// pokerTestStand rechnet das Geld am Tisch zusammen (Chips, Einsätze, Pot).
func pokerTestStand(g *PokerGame) int {
	summe := g.Pot
	for _, p := range g.Spieler {
		if p.Chips < 0 {
			panic("negative Chips bei " + p.Name)
		}
		summe += p.Chips + p.Einsatz
	}
	return summe
}

// pokerTestRunde spielt bis zum Partieende oder zur Rundengrenze und prüft
// dabei bei jedem Schritt, dass kein Geld verschwindet.
func pokerTestRunde(t *testing.T, room *Room, maxHaende int) int {
	t.Helper()
	g := room.Poker
	start := pokerTestStand(g)
	botZuege := 0
	spur := []string{}
	for schritt := 0; schritt < 20000 && g.Status == "active" && g.Hand <= maxHaende; schritt++ {
		spur = append(spur, fmt.Sprintf("%s/%d/%d", g.Runde, g.Hand, g.AmZug))
		if len(spur) > 12 {
			spur = spur[len(spur)-12:]
		}
		if pokerTestStand(g) != start {
			t.Fatalf("%s: Geld verschwindet (%d statt %d, Hand %d)", g.BotStufe, pokerTestStand(g), start, g.Hand)
		}
		if pokerTestBotZug(room) {
			botZuege++
			continue
		}
		if pokerTestMenschZug(room) {
			continue
		}
		lage := []string{}
		for i, p := range g.Spieler {
			lage = append(lage, fmt.Sprintf("%d:%s chips=%d einsatz=%d raus=%v allin=%v handeln=%v",
				i, p.ID, p.Chips, p.Einsatz, p.Raus, p.AllIn, p.Gehandelt))
		}
		aktion, betrag, ok := pokerBotAuftrag(g)
		meldung := "-"
		if ok {
			_, meldung = pokerAktion(room, g.Spieler[g.AmZug].ID, aktion, betrag)
		}
		t.Fatalf("%s: Tisch hängt (%s, Hand %d, Zug %d), Auftrag %v/%s/%d, Meldung %q || %v || %v",
			g.BotStufe, g.Runde, g.Hand, g.AmZug, ok, aktion, betrag, meldung, lage, spur)
	}
	return botZuege
}

// TestBotPokerRegeln spielt je Stufe mehrere Hände und prüft Geld und Züge.
func TestBotPokerRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		botZuege, haende := 0, 0
		for lauf := 0; lauf < 3; lauf++ {
			room := pokerTestTisch(t, stufe)
			botZuege += pokerTestRunde(t, room, 20)
			haende += room.Poker.Hand
		}
		if botZuege < 30 {
			t.Fatalf("%s: nur %d Bot-Aktionen in %d Händen", stufe, botZuege, haende)
		}
		t.Logf("%s: 3 Partien, %d Hände, %d Bot-Aktionen", stufe, haende, botZuege)
	}
}

// TestBotPokerGanzePartien spielt, bis nur noch einer Chips hat.
func TestBotPokerGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		ende := 0
		for lauf := 0; lauf < 3; lauf++ {
			room := pokerTestTisch(t, stufe)
			// Mit 2 € je Spieler ist eine Partie in wenigen Händen entschieden.
			for i := range room.Poker.Spieler {
				room.Poker.Spieler[i].Chips = 200
			}
			pokerTestRunde(t, room, 400)
			g := room.Poker
			if g.Status == "ende" {
				ende++
				if pokerMitChips(g) != 1 {
					t.Fatalf("%s: Partie zu Ende, aber %d Spieler haben Chips", stufe, pokerMitChips(g))
				}
			}
		}
		t.Logf("%s: %d von 3 Partien mit 2 € Startchips entschieden", stufe, ende)
		if ende == 0 {
			t.Fatalf("%s: keine Partie kam je zu Ende", stufe)
		}
	}
}

// TestBotPokerStufenUnterscheidenSich: Gegen denselben einfachen Menschen
// sollen die schweren Bots mehr Chips gewinnen. Gespielt wird mit sehr großen
// Kassen, damit keine Partie vorzeitig endet und nur die Spielstärke zählt.
func TestBotPokerStufenUnterscheidenSich(t *testing.T) {
	saatFest(t)
	const start = 1000000
	gewinn := map[string]float64{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		summe, haende := 0, 0
		for lauf := 0; lauf < 10; lauf++ {
			room := pokerTestTisch(t, stufe)
			for i := range room.Poker.Spieler {
				room.Poker.Spieler[i].Chips = start
			}
			vorher := room.Poker.Hand
			pokerTestRunde(t, room, 600)
			for _, p := range room.Poker.Spieler[1:] {
				summe += p.Chips - start
			}
			haende += room.Poker.Hand - vorher
		}
		gewinn[stufe] = float64(summe) / float64(haende)
		t.Logf("%s: %.2f Cent Gewinn je Hand (%d Hände, zusammen %d Cent)",
			stufe, gewinn[stufe], haende, summe)
	}
	// Mittel und schwer liegen dicht beieinander (deshalb kein harter
	// Vergleich der beiden), beide müssen aber deutlich vor leicht liegen.
	if gewinn[botSchwer] < gewinn[botLeicht]+0.3 || gewinn[botMittel] < gewinn[botLeicht]+0.3 {
		t.Fatalf("die höheren Stufen gewinnen nicht deutlich mehr als leicht (leicht %.2f, mittel %.2f, schwer %.2f Cent je Hand)",
			gewinn[botLeicht], gewinn[botMittel], gewinn[botSchwer])
	}
}

// TestBotPokerUeberDieRoute startet die Partie über die echte Route, spielt
// eine menschliche Aktion und wartet auf die Antwort eines Bots.
func TestBotPokerUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "poker", 1)
	ziel := "/api/poker?room=" + code

	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot", map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Poker
	mu.Unlock()
	if game == nil {
		t.Fatal("keine Poker-Partie angelegt")
	}
	if len(game.Bots) != 2 || game.BotID == "" || game.BotStufe != botSchwer {
		t.Fatalf("Bots sitzen nicht am Tisch (%v, Stufe %q)", game.Bots, game.BotStufe)
	}
	if game.Status != "active" || game.Hand != 1 || len(game.Spieler[0].Hand) != 2 {
		t.Fatalf("Start falsch: Status %q, Hand %d, %d Karten",
			game.Status, game.Hand, len(game.Spieler[0].Hand))
	}

	geantwortet := false
	for i := 0; i < 10 && !geantwortet; i++ {
		mu.Lock()
		dran := rooms[code].Poker.AmZug
		runde := rooms[code].Poker.Runde
		mu.Unlock()
		if runde == "showdown" || rooms[code].Poker.Hand > 1 {
			geantwortet = true
			break
		}
		if dran == 0 {
			mpRuf(t, http.MethodPost, ziel+"&action=check", map[string]any{"id": ids[0]})
		}
		time.Sleep(900 * time.Millisecond)
		mpStand(t, "poker", code, ids[0])
		mu.Lock()
		g := rooms[code].Poker
		if g != nil && (g.Hand > 1 || g.Runde == "showdown" || g.AmZug != 0) {
			geantwortet = true
		}
		mu.Unlock()
	}
	if !geantwortet {
		t.Fatal("die Bots haben innerhalb von 10 Sekunden nicht geantwortet")
	}
	t.Logf("Bots haben auf die menschliche Aktion geantwortet")
}

// TestPokerAllInOhneVielfaches sichert die Kante: Wer weniger Chips hat, als
// der Mindestbetrag verlangt, darf trotzdem all-in gehen. Vorher wurde der
// Betrag auf 10-Cent-Schritte abgerundet und dann als zu klein abgelehnt – der
// Tisch stand.
func TestPokerAllInOhneVielfaches(t *testing.T) {
	g := &PokerGame{
		Hoechster: 20,
		Spieler: []PokerSpieler{
			{ID: "a", Name: "A", Chips: 25, Einsatz: 0},
			{ID: "b", Name: "B", Chips: 500, Einsatz: 20},
		},
		BotStufe: botSchwer,
	}
	aktion, betrag := pokerBotErhoehe(g, 0, 10)
	if aktion != "allin" || betrag != 0 {
		t.Fatalf("Bot bietet %q/%d statt allin", aktion, betrag)
	}

	// Der Server muss die 25 Cent annehmen, obwohl das Minimum 30 beträgt.
	room := &Room{Code: "POKER-ALLIN", Players: map[string]Player{"a": {Name: "A"}},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	room.Poker = &PokerGame{
		ID: "ALLIN", Status: "active", Hoechster: 20, Pot: 20,
		AmZug: 0,
		Spieler: []PokerSpieler{
			{ID: "a", Name: "A", Chips: 25, Einsatz: 0},
			{ID: "b", Name: "B", Chips: 500, Einsatz: 20},
		},
	}
	if status, meldung := pokerAktion(room, "a", "allin", 0); meldung != "" {
		t.Fatalf("All-in abgelehnt (%d): %s", status, meldung)
	}
	if p := room.Poker.Spieler[0]; !p.AllIn || p.Chips != 0 {
		t.Fatalf("nach dem All-in: %d Chips, allin %v", p.Chips, p.AllIn)
	}
}

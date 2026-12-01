package main

import (
	"fmt"
	"math/rand"
	"net/http"
	"testing"
	"time"
)

// sechsTestTisch baut denselben Tisch wie action=bot: Mensch auf Platz 0, der
// Bot auf Platz 1, beide bereit, Runde 1 läuft.
func sechsTestTisch(t *testing.T, stufe string) *Room {
	t.Helper()
	room := &Room{
		Code:     "SS-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := &SechsundsechzigGame{
		ID:       "SS-BOT",
		HostID:   "mensch",
		Status:   "invited",
		Zug:      -1,
		Sperrer:  -1,
		BotID:    botID(1),
		Bots:     []string{botID(1)},
		BotStufe: stufe,
	}
	g.Spieler = append(g.Spieler, sechsundsechzigNeuerSpieler("mensch", "Mensch"))
	g.Spieler = append(g.Spieler, sechsundsechzigNeuerSpieler(botID(1), testBotName(1)))
	for i := range g.Spieler {
		g.Spieler[i].Ready = true
	}
	room.Sechsundsechzig = g
	if _, meldung := sechsundsechzigAktion(room, "mensch", "start", 0, 0); meldung != "" {
		t.Fatalf("Start klappt nicht: %s", meldung)
	}
	if room.Sechsundsechzig.Status != "spiel" {
		t.Fatalf("nach dem Start läuft keine Runde (Status %q)", room.Sechsundsechzig.Status)
	}
	return room
}

// sechsTestBotZug lässt den Bot handeln; die Denkpause wird übersprungen.
func sechsTestBotZug(room *Room) bool {
	if _, _, _, ok := sechsundsechzigBotAuftrag(room.Sechsundsechzig); !ok {
		return false
	}
	jetzt := time.Now()
	sechsundsechzigBotTreiben(room, jetzt)
	return sechsundsechzigBotTreiben(room, jetzt.Add(10*time.Second))
}

// sechsTestMenschZug spielt den Menschen mit einer festen einfachen Regel:
// irgendeine erlaubte Karte, bei 66 wird gemeldet. Alles über
// sechsundsechzigAktion – dieselbe Prüfung wie im echten Spiel.
func sechsTestMenschZug(room *Room) bool {
	g := room.Sechsundsechzig
	switch g.Status {
	case "spiel":
		if g.Zug != 0 {
			return false
		}
		if g.Spieler[0].Augen+g.Spieler[0].Ansage >= 66 {
			_, meldung := sechsundsechzigAktion(room, "mensch", "melden", 0, 0)
			return meldung == ""
		}
		erlaubt := sechsundsechzigBotErlaubte(g, 0)
		if len(erlaubt) == 0 {
			return false
		}
		_, meldung := sechsundsechzigAktion(room, "mensch", "spielen", erlaubt[rand.Intn(len(erlaubt))], 0)
		return meldung == ""
	case "runde":
		_, meldung := sechsundsechzigAktion(room, "mensch", "naechste", 0, 0)
		return meldung == ""
	}
	return false
}

// sechsTestZaehler sammelt, wie die Runden ausgehen (Sitz 0 = Mensch,
// Sitz 1 = Bot).
type sechsTestZaehler struct {
	botRunden    int
	menschRunden int
	botAugen     int
	menschAugen  int
}

// sechsTestPartie spielt bis zum Partieende oder bis zur Rundengrenze und prüft
// bei jedem Schritt, dass der Tisch weiterkommt und die Regeln gelten.
func sechsTestPartie(t *testing.T, room *Room, maxRunden int, z *sechsTestZaehler) (int, int) {
	t.Helper()
	g := room.Sechsundsechzig
	botZuege := 0
	spur := []string{}
	for schritt := 0; schritt < 6000 && g.Status != "ende" && g.Runde <= maxRunden; schritt++ {
		spur = append(spur, fmt.Sprintf("%s/zug=%d/runde=%d", g.Status, g.Zug, g.Runde))
		if len(spur) > 10 {
			spur = spur[len(spur)-10:]
		}
		if g.Status == "spiel" {
			for i, p := range g.Spieler {
				if len(p.Hand) > sechsundsechzigHand {
					t.Fatalf("%s: %s hat %d Karten auf der Hand", g.BotStufe, p.Name, i)
				}
			}
			// Außerhalb eines laufenden Stichs haben beide gleich viele Karten.
			if len(g.Tisch) == 0 && len(g.Spieler[0].Hand) != len(g.Spieler[1].Hand) {
				t.Fatalf("%s: ungleiche Handgrößen (%d/%d)", g.BotStufe,
					len(g.Spieler[0].Hand), len(g.Spieler[1].Hand))
			}
		}
		if g.Status == "runde" && g.Ergebnis != nil && z != nil {
			if g.Ergebnis.Sieger == 1 {
				z.botRunden++
			} else {
				z.menschRunden++
			}
			z.botAugen += g.Ergebnis.Augen[1]
			z.menschAugen += g.Ergebnis.Augen[0]
		}
		if sechsTestBotZug(room) {
			botZuege++
			continue
		}
		if sechsTestMenschZug(room) {
			continue
		}
		lage := fmt.Sprintf("Status %q, Zug %d, Runde %d, Tisch %v, Hände %d/%d",
			g.Status, g.Zug, g.Runde, g.Tisch, len(g.Spieler[0].Hand), len(g.Spieler[1].Hand))
		t.Fatalf("%s: Tisch hängt (%s) || %v", g.BotStufe, lage, spur)
	}
	if g.Status != "runde" && g.Status != "ende" && g.Runde > maxRunden {
		// Rundengrenze erreicht: Das ist kein Fehler, nur ein Abbruch.
		return g.Runde, botZuege
	}
	return g.Runde, botZuege
}

// TestBotSechsundsechzigRegeln spielt je Stufe mehrere Runden und prüft, dass
// der Bot nur erlaubte Karten legt und der Tisch weiterläuft.
func TestBotSechsundsechzigRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		rundenGesamt, botZuege := 0, 0
		for lauf := 0; lauf < 3; lauf++ {
			room := sechsTestTisch(t, stufe)
			runden, zuege := sechsTestPartie(t, room, 8, nil)
			rundenGesamt += runden
			botZuege += zuege
		}
		if botZuege < 40 {
			t.Fatalf("%s: nur %d Bot-Züge in %d Runden", stufe, botZuege, rundenGesamt)
		}
		t.Logf("%s: 3 Partien, %d Runden, %d Bot-Züge", stufe, rundenGesamt, botZuege)
	}
}

// TestBotSechsundsechzigGanzePartien spielt ganze Partien bis zum Ende durch
// (sieben Bummerl) und prüft dabei Karten, Punkte und Bummerl.
func TestBotSechsundsechzigGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		ende := 0
		for lauf := 0; lauf < 4; lauf++ {
			room := sechsTestTisch(t, stufe)
			sechsTestPartie(t, room, 60, nil)
			g := room.Sechsundsechzig
			if g.Status == "ende" {
				ende++
				if g.Sieger == "" {
					t.Fatalf("%s: Partie zu Ende ohne Sieger", stufe)
				}
				if g.Spieler[0].Rest != 0 && g.Spieler[1].Rest != 0 {
					t.Fatalf("%s: niemand hat alle Bummerl abgegeben (%d/%d)",
						stufe, g.Spieler[0].Rest, g.Spieler[1].Rest)
				}
			}
			for _, p := range g.Spieler {
				if p.Rest < 0 || p.Rest > sechsundsechzigStart {
					t.Fatalf("%s: unmöglicher Bummerl-Stand %d bei %s", stufe, p.Rest, p.Name)
				}
			}
		}
		t.Logf("%s: %d von 4 Partien in 60 Runden zu Ende gespielt", stufe, ende)
		if ende == 0 {
			t.Fatalf("%s: keine Partie kam je zu Ende", stufe)
		}
	}
}

// TestBotSechsundsechzigStufenUnterscheidenSich: Gegen denselben einfachen
// Menschen soll der schwere Bot mehr Runden gewinnen als der leichte.
func TestBotSechsundsechzigStufenUnterscheidenSich(t *testing.T) {
	z := map[string]*sechsTestZaehler{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		z[stufe] = &sechsTestZaehler{}
		for lauf := 0; lauf < 30; lauf++ {
			room := sechsTestTisch(t, stufe)
			sechsTestPartie(t, room, 12, z[stufe])
		}
		t.Logf("%s: %d von %d Runden an den Bot (%.1f %%), Augen %d:%d",
			stufe, z[stufe].botRunden, z[stufe].botRunden+z[stufe].menschRunden,
			100*float64(z[stufe].botRunden)/float64(z[stufe].botRunden+z[stufe].menschRunden),
			z[stufe].botAugen, z[stufe].menschAugen)
	}
	quote := func(stufe string) float64 {
		return float64(z[stufe].botRunden) / float64(z[stufe].botRunden+z[stufe].menschRunden)
	}
	if quote(botSchwer) <= quote(botLeicht)+0.05 {
		t.Fatalf("schwer gewinnt nicht deutlich mehr Runden als leicht (%.1f %% vs %.1f %%)",
			100*quote(botSchwer), 100*quote(botLeicht))
	}
}

// TestBotSechsundsechzigUeberDieRoute startet die Partie über die echte Route,
// spielt eine menschliche Karte und wartet auf die Antwort des Bots.
func TestBotSechsundsechzigUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "sechsundsechzig", 1)
	ziel := "/api/sechsundsechzig?room=" + code

	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot", map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Sechsundsechzig
	mu.Unlock()
	if game == nil {
		t.Fatal("keine Sechsundsechzig-Partie angelegt")
	}
	if len(game.Bots) != 1 || game.BotID == "" || game.BotStufe != botSchwer {
		t.Fatalf("Bot sitzt nicht richtig am Tisch (%v, Stufe %q)", game.Bots, game.BotStufe)
	}
	if game.Status != "spiel" || len(game.Spieler[0].Hand) != 6 {
		t.Fatalf("Start falsch: Status %q, %d Karten", game.Status, len(game.Spieler[0].Hand))
	}

	mu.Lock()
	karte := sechsundsechzigBotErlaubte(game, 0)[0]
	mu.Unlock()
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=spielen", map[string]any{"id": ids[0], "karte": karte}); nr != 200 {
		t.Fatalf("menschliche Karte abgelehnt (%d): %.200s", nr, text)
	}

	geantwortet := false
	for i := 0; i < 8 && !geantwortet; i++ {
		time.Sleep(900 * time.Millisecond)
		mpStand(t, "sechsundsechzig", code, ids[0])
		mu.Lock()
		if g := rooms[code].Sechsundsechzig; g != nil {
			// Ein Stich ist gespielt, sobald jemand einen Stich hat oder die
			// Runde schon weiter ist.
			if g.Spieler[0].Stiche+g.Spieler[1].Stiche > 0 || g.Status == "runde" || g.Runde > 1 {
				geantwortet = true
			}
		}
		mu.Unlock()
	}
	if !geantwortet {
		t.Fatal("der Bot hat innerhalb von 8 Sekunden nicht geantwortet")
	}
	t.Logf("Bot hat auf die menschliche Karte geantwortet")
}

package main

import (
	"math/rand"
	"net/http"
	"testing"
	"time"
)

/* Tests für den Mastermind-Bot.

   Der Gegner am anderen Ende spielt wie die mittlere Stufe: er behält alle
   Codes, die zu den Rückmeldungen passen, und rät einen davon. Geprüft wird,
   dass die Regeln stimmen, dass Partien zu Ende gehen und wie viele Versuche
   die drei Stufen brauchen. */

func mastermindTestTisch(t *testing.T, stufe, kennung string) *Room {
	t.Helper()
	room := &Room{
		Code:     "MM-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := mastermindNewGame("mensch", "Mensch", botID(1), testBotName(1), kennung, 6)
	g.Bots, g.BotStufe = []string{botID(1)}, stufe
	room.Mastermind = g
	return room
}

// mastermindTestGegner rät wie die mittlere Stufe: ein zufälliger Code aus den
// Kandidaten.
func mastermindTestGegner(g *MastermindGame, rnd *rand.Rand) []int {
	kandidaten := mastermindBotKandidaten(g)
	if len(kandidaten) == 0 {
		rate := make([]int, mastermindPlatz)
		for i := range rate {
			rate[i] = rnd.Intn(g.Farben)
		}
		return rate
	}
	return append([]int(nil), kandidaten[rnd.Intn(len(kandidaten))]...)
}

// mastermindTestPartie spielt bis zum Ende und prüft die Rückmeldungen.
func mastermindTestPartie(t *testing.T, room *Room, rnd *rand.Rand) {
	t.Helper()
	g := room.Mastermind
	for schritt := 0; schritt < 6*g.Max && g.Status == "active"; schritt++ {
		vorher := len(g.Reihen)
		if g.Turn == "red" {
			rate := mastermindTestGegner(g, rnd)
			if status, meldung := mastermindAktion(room, "mensch", "rate", rate); meldung != "" {
				t.Fatalf("Gegner abgelehnt (%d): %s", status, meldung)
			}
		} else {
			if !mastermindBotSchritt(room) {
				t.Fatalf("Bot kommt nicht weiter (%q)", g.Status)
			}
		}
		if len(g.Reihen) != vorher+1 {
			t.Fatalf("kein Versuch protokolliert (%d → %d)", vorher, len(g.Reihen))
		}
		neu := g.Reihen[len(g.Reihen)-1]
		s, w := mastermindWerten(neu.Rate, g.Geheim)
		if s != neu.Schwarz || w != neu.Weiss {
			t.Fatalf("Rückmeldung falsch: %d/%d statt %d/%d", neu.Schwarz, neu.Weiss, s, w)
		}
		if neu.Treffer != (s == mastermindPlatz) {
			t.Fatalf("Treffer-Kennzeichen falsch bei %v", neu.Rate)
		}
	}
	if g.Status != "finished" {
		t.Fatalf("Partie nicht zu Ende (%q, %d Reihen)", g.Status, len(g.Reihen))
	}
	if g.Winner != "red" && g.Winner != "blue" && g.Winner != "draw" {
		t.Fatalf("kein Sieger (%q)", g.Winner)
	}
}

// TestBotMastermindRegeln prüft eine ganze Partie je Stufe.
func TestBotMastermindRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		room := mastermindTestTisch(t, stufe, "MM-"+stufe)
		sicht := mastermindSicht(room.Mastermind, "mensch")
		if _, verraten := sicht["geheim"]; verraten {
			t.Fatalf("%s: der Code steht schon vor dem Ende in der Sicht", stufe)
		}
		mastermindTestPartie(t, room, rand.New(rand.NewSource(3)))
		g := room.Mastermind
		t.Logf("%s: %d Versuche rot, %d blau, Sieger %s – %s",
			stufe, g.Zuege[0], g.Zuege[1], g.Winner, g.Note)
		if _, ok := mastermindSicht(g, "mensch")["geheim"]; !ok {
			t.Fatalf("%s: der Code fehlt nach dem Ende", stufe)
		}
	}
}

// TestBotMastermindGanzePartien spielt je Stufe vier Partien.
func TestBotMastermindGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		siege := 0
		for partie := 0; partie < 4; partie++ {
			room := mastermindTestTisch(t, stufe, "MMG-"+stufe+"-"+string(rune('A'+partie)))
			mastermindTestPartie(t, room, rand.New(rand.NewSource(int64(partie)*7919+9)))
			if room.Mastermind.Winner == "blue" {
				siege++
			}
			t.Logf("%s/%d: rot %d, blau %d, Sieger %s", stufe, partie+1,
				room.Mastermind.Zuege[0], room.Mastermind.Zuege[1], room.Mastermind.Winner)
		}
		// Ob der Bot gewinnt, hängt davon ab, wer zuerst knackt – hier zählt
		// nur, dass die Partien sauber zu Ende gehen.
	}
}

// TestBotMastermindStufenUnterscheidenSich lässt jede Stufe allein gegen
// zufällige Codes raten. Im Zweikampf verfälscht der Gegner die Messung: Wer
// zuerst knackt, beendet die Partie und schneidet die Versuche des Bots ab.
func TestBotMastermindStufenUnterscheidenSich(t *testing.T) {
	const partien = 12
	geloest := map[string]int{}
	versuche := map[string]int{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < partien; i++ {
			room := mastermindTestTisch(t, stufe, "MMS"+stufe[:1]+string(rune('A'+i)))
			g := room.Mastermind
			for schritt := 0; schritt < 2*g.Max && g.Status == "active"; schritt++ {
				g.Turn = "blue"
				if !mastermindBotSchritt(room) {
					t.Fatalf("%s: Bot kommt nicht weiter", stufe)
				}
			}
			if g.Winner == "blue" {
				geloest[stufe]++
			}
			versuche[stufe] += g.Zuege[1]
		}
		t.Logf("%s allein: %d von %d Codes geknackt, zusammen %d Versuche",
			stufe, geloest[stufe], partien, versuche[stufe])
	}
	if geloest[botSchwer] < geloest[botMittel] || geloest[botMittel] <= geloest[botLeicht] {
		t.Fatalf("Trefferquote steigt nicht: leicht %d, mittel %d, schwer %d",
			geloest[botLeicht], geloest[botMittel], geloest[botSchwer])
	}
	if versuche[botSchwer] > versuche[botMittel] || versuche[botMittel] > versuche[botLeicht] {
		t.Fatalf("Versuche sinken nicht: leicht %d, mittel %d, schwer %d",
			versuche[botLeicht], versuche[botMittel], versuche[botSchwer])
	}
}

// TestBotMastermindUeberDieRoute startet eine Partie über die Route und prüft,
// dass der Bot nach der Denkpause rät.
func TestBotMastermindUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "mastermind", 1)
	ziel := "/api/mastermind?room=" + code
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer", "farben": 6}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Mastermind
	mu.Unlock()
	if game == nil || len(game.Bots) != 1 || game.BotStufe != botSchwer {
		t.Fatalf("Bot sitzt nicht am Tisch (%v)", game)
	}
	if nr, _ := mpRuf(t, http.MethodPost, ziel+"&action=rate",
		map[string]any{"id": ids[0], "rate": []int{0, 1, 2, 3}}); nr != 200 {
		t.Fatalf("Mensch: Rateversuch %d", nr)
	}
	geantwortet := false
	for i := 0; i < 12 && !geantwortet; i++ {
		time.Sleep(200 * time.Millisecond)
		mpStand(t, "mastermind", code, ids[0])
		mu.Lock()
		g := rooms[code].Mastermind
		if g != nil && g.Zuege[1] > 0 {
			geantwortet = true
		}
		mu.Unlock()
	}
	if !geantwortet {
		t.Fatal("der Bot hat nach der Denkpause nicht geraten")
	}
	t.Log("Bot rät nach der Denkpause über die Route")
}

// TestBotMastermindRechnetNichtUnterDerSperre prüft, dass der Abruf nicht auf
// die Minimax-Suche wartet: die Suche läuft im Hintergrund, der Versuch wird
// gemerkt und beim nächsten Abruf gespielt.
func TestBotMastermindRechnetNichtUnterDerSperre(t *testing.T) {
	code, ids := mpRaum(t, "mastermind", 1)
	ziel := "/api/mastermind?room=" + code
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer", "farben": 6}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	if nr, _ := mpRuf(t, http.MethodPost, ziel+"&action=rate",
		map[string]any{"id": ids[0], "rate": []int{0, 1, 2, 3}}); nr != 200 {
		t.Fatalf("Mensch: Rateversuch %d", nr)
	}

	// Der teuerste Fall: der erste Zug ohne jede Rückmeldung (alle 1.296
	// Codes sind Kandidaten). Daran wird gemessen, was ein blockierender
	// Abruf kosten würde.
	leer := mastermindNewGame("r", "Rot", "b", "Blau", "LEER", 6)
	leer.BotStufe = botSchwer
	rechne := time.Now()
	_ = mastermindBotRate(leer)
	dauerRechnung := time.Since(rechne)

	time.Sleep(botWartezeit(botSchwer) + 100*time.Millisecond)
	start := time.Now()
	mpStand(t, "mastermind", code, ids[0])
	dauerAbruf := time.Since(start)

	if dauerAbruf >= dauerRechnung {
		t.Fatalf("Abruf %v, reine Rechnung %v – der Abruf wartet auf die Suche",
			dauerAbruf, dauerRechnung)
	}

	geantwortet := false
	for i := 0; i < 20 && !geantwortet; i++ {
		time.Sleep(150 * time.Millisecond)
		mpStand(t, "mastermind", code, ids[0])
		mu.Lock()
		if g := rooms[code].Mastermind; g != nil && g.Zuege[1] > 0 {
			geantwortet = true
		}
		mu.Unlock()
	}
	if !geantwortet {
		t.Fatal("der Bot rät nach der Hintergrundrechnung nicht")
	}
	t.Logf("Abruf %v, reine Rechnung %v, Bot rät danach", dauerAbruf.Round(time.Millisecond),
		dauerRechnung.Round(time.Millisecond))
}

// TestBotMastermindAltesErgebnisNachReset prüft, dass ein verspätetes Ergebnis
// der alten Runde nach einem Reset verfällt: es darf weder den Rechen-Zustand
// der neuen Partie löschen noch einen Zug auf ihr ablegen.
func TestBotMastermindAltesErgebnisNachReset(t *testing.T) {
	room := mastermindTestTisch(t, botSchwer, "ALTPARTIE")
	alt := room.Mastermind
	alt.BotRechnet = alt // die Suche der alten Runde läuft noch
	alt.Status, alt.Winner = "finished", "red"
	if status, meldung := mastermindAktion(room, "mensch", "reset", nil); meldung != "" {
		t.Fatalf("Reset abgelehnt (%d): %s", status, meldung)
	}
	neu := room.Mastermind
	if neu == alt {
		t.Fatal("Reset hat die Partie nicht ersetzt")
	}
	neu.BotRechnet = neu // die neue Runde rechnet bereits

	if mastermindBotErgebnis(room, alt, alt.BotGen, []int{0, 0, 0, 0}) {
		t.Fatal("verspätetes Ergebnis der alten Partie wurde übernommen")
	}
	if neu.BotRechnet != neu {
		t.Fatal("verspätetes Ergebnis hat den Rechen-Zustand der neuen Partie gelöscht")
	}
	if neu.BotZug != nil {
		t.Fatalf("verspäteter Zug %v liegt auf der neuen Partie", neu.BotZug)
	}

	// Das eigene Ergebnis der neuen Partie wird dagegen übernommen.
	if !mastermindBotErgebnis(room, neu, neu.BotGen, []int{1, 1, 2, 2}) {
		t.Fatal("Ergebnis der laufenden Partie wurde verworfen")
	}
	if neu.BotRechnet != nil || neu.BotZug == nil {
		t.Fatalf("Ergebnis nicht übernommen: Rechnet %v, Zug %v", neu.BotRechnet, neu.BotZug)
	}
}

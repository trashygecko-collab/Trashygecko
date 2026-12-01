package main

import (
	"net/http"
	"testing"
	"time"
)

/* Tests für den Bot im 1×1-Rennen.

   Der Bot antwortet auf dieselben Aufgaben wie der Mensch und geht durch
   dieselbe Prüfung (rechenAntwort). Die Stufen unterscheiden sich in der
   Denkpause und in der Fehlerquote – beides wird hier gemessen: die Pause in
   Millisekunden, die Fehler in richtigen Antworten je Partie. */

// rechenTestTisch baut denselben Tisch wie action=bot: Mensch Platz 0, Bot
// Platz 1, beide bereit, Rennen läuft.
func rechenTestTisch(t *testing.T, stufe, mode string, level int) *Room {
	t.Helper()
	room := &Room{
		Code:     "1X1-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := rechenNewGame("mensch", "Mensch")
	g.Mode, g.Level = mode, level
	g.BotID, g.Bots, g.BotStufe = botID(1), []string{botID(1)}, stufe
	g.Players = append(g.Players, &RechenPlayer{ID: botID(1), Name: testBotName(1), Ready: true})
	for _, p := range g.Players {
		p.Ready = true
	}
	room.Rechen = g
	if status, meldung := rechenStart(room, g, "mensch"); meldung != "" {
		t.Fatalf("Start klappt nicht (%d): %s", status, meldung)
	}
	return room
}

// rechenTestMenschZug beantwortet die nächste Aufgabe des Menschen richtig.
func rechenTestMenschZug(room *Room) bool {
	g := room.Rechen
	if g.Status != "active" || g.Players[0].Done {
		return false
	}
	me := g.Players[0]
	if me.Index >= len(g.Tasks) {
		return false
	}
	zug := rechenAntwort(room, g, "mensch", me.Index, g.Tasks[me.Index].Answer)
	return zug.Meldung == ""
}

// rechenTestPartie spielt bis zum Ende – ohne Denkpause, damit die Partien
// schnell durchlaufen.
func rechenTestPartie(t *testing.T, room *Room) {
	t.Helper()
	g := room.Rechen
	for schritt := 0; schritt < 200 && g.Status != "finished"; schritt++ {
		if rechenTestMenschZug(room) {
			continue
		}
		if rechenBotSchritt(room) {
			continue
		}
		t.Fatalf("Tisch hängt: Status %q, Mensch %d/%d, Bot %d/%d",
			g.Status, g.Players[0].Index, len(g.Tasks),
			g.Players[1].Index, len(g.Tasks))
	}
	if g.Status != "finished" {
		t.Fatalf("Partie nicht zu Ende (Status %q)", g.Status)
	}
}

// TestBotEinsxeinsRegeln prüft die Prüfung selbst: nur die aktuelle Aufgabe
// zählt, eine falsche Antwort rückt trotzdem weiter, und die Antwort des Bots
// landet genau auf seinem Platz.
func TestBotEinsxeinsRegeln(t *testing.T) {
	room := rechenTestTisch(t, botMittel, "arithmetic", 2)
	g := room.Rechen

	// Falscher Index wird abgelehnt und rückt nichts weiter.
	zug := rechenAntwort(room, g, "mensch", 3, 1)
	if zug.Meldung == "" {
		t.Fatal("Antwort auf eine spätere Aufgabe wurde angenommen")
	}
	if g.Players[0].Index != 0 {
		t.Fatalf("Index des Menschen steht nach der abgelehnten Antwort auf %d", g.Players[0].Index)
	}

	// Falsche Antwort: zählt nicht als richtig, rückt aber weiter.
	falsch := g.Tasks[0].Answer + 7
	zug = rechenAntwort(room, g, "mensch", 0, falsch)
	if zug.Meldung != "" || zug.Richtig {
		t.Fatalf("falsche Antwort: Meldung %q, richtig %v", zug.Meldung, zug.Richtig)
	}
	if g.Players[0].Index != 1 || g.Players[0].Correct != 0 {
		t.Fatalf("nach falscher Antwort: Index %d, richtig %d",
			g.Players[0].Index, g.Players[0].Correct)
	}

	// Bot: jede Antwort rückt genau eins weiter und trifft die Aufgabe, die
	// gerade offen liegt.
	for i := 0; i < len(g.Tasks); i++ {
		bot := g.Players[1]
		if bot.Index != i {
			t.Fatalf("Bot steht vor seinem Zug auf %d statt %d", bot.Index, i)
		}
		vorher := bot.Correct
		antwort := g.Tasks[i].Answer
		wert, stimmte, ok := rechenBotSchrittWert(room)
		if !ok {
			t.Fatalf("Bot-Antwort auf Aufgabe %d abgelehnt", i)
		}
		richtig := wert == antwort
		if richtig != stimmte {
			t.Fatalf("Aufgabe %d: Wert %d gegen %d, als richtig gemeldet: %v",
				i, wert, antwort, stimmte)
		}
		if richtig && bot.Correct != vorher+1 {
			t.Fatalf("richtige Antwort zählt nicht: %d → %d", vorher, bot.Correct)
		}
		if !richtig && bot.Correct != vorher {
			t.Fatalf("falsche Antwort zählt als richtig: %d → %d", vorher, bot.Correct)
		}
	}
	if !g.Players[1].Done {
		t.Fatal("Bot ist nach allen Aufgaben nicht fertig")
	}
}

// TestBotEinsxeinsGanzePartien spielt jede Spielart in jeder Stufe durch.
func TestBotEinsxeinsGanzePartien(t *testing.T) {
	arten := []struct {
		mode  string
		level int
	}{
		{"arithmetic", 1}, {"arithmetic", 3},
		{"equations", 1}, {"equations", 3},
		{"memory", 6}, {"memory", 9},
		{"sequences", 1}, {"sequences", 2}, {"sequences", 3},
	}
	for _, art := range arten {
		for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
			room := rechenTestTisch(t, stufe, art.mode, art.level)
			rechenTestPartie(t, room)
			g := room.Rechen
			for _, p := range g.Players {
				if p.Index != len(g.Tasks) || !p.Done {
					t.Fatalf("%s/%s/%d: %s steht bei %d von %d",
						art.mode, stufe, art.level, p.Name, p.Index, len(g.Tasks))
				}
				if p.Correct > len(g.Tasks) {
					t.Fatalf("%s/%s/%d: %s hat %d richtige bei %d Aufgaben",
						art.mode, stufe, art.level, p.Name, p.Correct, len(g.Tasks))
				}
			}
			if g.Winner == "" {
				t.Fatalf("%s/%s/%d: kein Sieger", art.mode, stufe, art.level)
			}
		}
	}
}

// TestBotEinsxeinsStufenUnterscheidenSich misst Denkpause und Trefferquote je
// Stufe: leicht überlegt am längsten und vertut sich am häufigsten.
func TestBotEinsxeinsStufenUnterscheidenSich(t *testing.T) {
	pause := map[string]float64{}
	richtig := map[string]float64{}
	const partien = 200
	const aufgaben = 8

	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		summe := time.Duration(0)
		for i := 0; i < 300; i++ {
			summe += rechenBotDenkzeit(stufe)
		}
		pause[stufe] = float64(summe) / 300 / float64(time.Millisecond)

		summeRichtig := 0
		for i := 0; i < partien; i++ {
			room := rechenTestTisch(t, stufe, "arithmetic", 2)
			rechenTestPartie(t, room)
			summeRichtig += room.Rechen.Players[1].Correct
		}
		richtig[stufe] = float64(summeRichtig) / partien
		t.Logf("%s: Ø Denkpause %.0f ms, Ø %.2f von %d richtig",
			stufe, pause[stufe], richtig[stufe], aufgaben)
	}

	if !(pause[botLeicht] > pause[botMittel] && pause[botMittel] > pause[botSchwer]) {
		t.Fatalf("Denkpause nicht gestaffelt: %.0f / %.0f / %.0f ms",
			pause[botLeicht], pause[botMittel], pause[botSchwer])
	}
	if !(richtig[botLeicht] < richtig[botMittel] && richtig[botMittel] < richtig[botSchwer]) {
		t.Fatalf("Trefferquote nicht gestaffelt: %.2f / %.2f / %.2f",
			richtig[botLeicht], richtig[botMittel], richtig[botSchwer])
	}
	if richtig[botSchwer]-richtig[botLeicht] < 1 {
		t.Fatalf("die Stufen liegen zu dicht beieinander: %.2f gegen %.2f",
			richtig[botLeicht], richtig[botSchwer])
	}
}

// TestBotEinsxeinsUeberDieRoute startet das Rennen über die Route und wartet,
// bis der Bot eine Aufgabe beantwortet hat.
func TestBotEinsxeinsUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "einsxeins", 1)
	ziel := "/api/einsxeins?room=" + code
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer", "mode": "arithmetic", "level": 2}); nr != 200 {
		t.Fatalf("Bot-Rennen nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Rechen
	mu.Unlock()
	if game == nil || len(game.Bots) != 1 || game.BotStufe != botSchwer {
		t.Fatalf("Bot sitzt nicht am Tisch (%v)", game)
	}
	if game.Status != "active" {
		t.Fatalf("Start falsch: Status %q", game.Status)
	}

	geantwortet := false
	for i := 0; i < 12 && !geantwortet; i++ {
		time.Sleep(400 * time.Millisecond)
		mpStand(t, "einsxeins", code, ids[0])
		mu.Lock()
		g := rooms[code].Rechen
		if g != nil && g.Players[1].Index > 0 {
			geantwortet = true
		}
		mu.Unlock()
	}
	if !geantwortet {
		t.Fatal("der Bot hat nach der Denkpause nicht geantwortet")
	}
	t.Log("Bot antwortet nach der Denkpause über die Route")
}

// TestRechenGETOhnePartie: ein GET ohne laufende Partie darf den Server nicht
// abstürzen lassen (der Bot-Treiber lief früher in einen nil-Zeiger).
func TestRechenGETOhnePartie(t *testing.T) {
	code, ids := mpRaum(t, "einsxeinsleer", 1)
	if nr, text := mpRuf(t, http.MethodGet, "/api/einsxeins?room="+code+"&id="+ids[0], nil); nr != 200 {
		t.Fatalf("GET ohne Partie: %d %.200s", nr, text)
	}
}

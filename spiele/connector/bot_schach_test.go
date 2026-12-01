package main

import (
	"testing"
	"time"
)

// TestBotSchachErgebnisNachNeuerPartie prüft, dass ein verspätetes Ergebnis
// der alten Partie verfällt, wenn inzwischen eine neue Partie läuft: Es darf
// weder den Rechen-Zustand der neuen Partie löschen noch einen Zug auf ihr
// ablegen.
func TestBotSchachErgebnisNachNeuerPartie(t *testing.T) {
	room := &Room{Code: "S-BOT", Created: time.Now(), Messages: []Message{},
		Players: map[string]Player{"m": {Name: "Mensch"}},
		Mutes:   map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	alt := chessNewGame("m", "Mensch", botID(1), testBotName(1), "ALT")
	alt.Status, alt.BotID, alt.BotStufe = "active", botID(1), botSchwer
	room.Schach = alt
	alt.BotRechnet = alt // die Suche der alten Partie läuft noch
	neu := chessNewGame("m", "Mensch", botID(1), testBotName(1), "NEU")
	neu.Status, neu.BotID, neu.BotStufe = "active", botID(1), botSchwer
	room.Schach = neu
	neu.BotRechnet = neu // die neue Partie rechnet bereits

	if chessBotErgebnis(room, alt, alt.BotGen, chessMove{}, true) {
		t.Fatal("verspäteter Zug der alten Partie wurde übernommen")
	}
	if neu.BotRechnet != neu {
		t.Fatal("verspätetes Ergebnis hat den Rechen-Zustand der neuen Partie gelöscht")
	}
	if neu.BotZug != nil {
		t.Fatalf("verspäteter Zug liegt auf der neuen Partie: %+v", *neu.BotZug)
	}

	// Das eigene Ergebnis der neuen Partie wird dagegen übernommen.
	if !chessBotErgebnis(room, neu, neu.BotGen, chessMove{}, true) {
		t.Fatal("Zug der laufenden Partie wurde verworfen")
	}
	if neu.BotRechnet != nil || neu.BotZug == nil {
		t.Fatalf("Zug nicht übernommen: Rechnet %v, Zug %v", neu.BotRechnet, neu.BotZug)
	}
}

// TestBotSchachRechnetNichtUnterDerSperre prüft, dass chessBotTreiben die
// Suche nicht selbst rechnet: Der Aufruf kehrt sofort zurück, das Ergebnis
// kommt aus der Hintergrundrechnung und wird beim nächsten Aufruf gespielt.
func TestBotSchachRechnetNichtUnterDerSperre(t *testing.T) {
	room := &Room{Code: "S-BOT", Created: time.Now(), Messages: []Message{},
		Players: map[string]Player{"m": {Name: "Mensch"}},
		Mutes:   map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	g := chessNewGame("m", "Mensch", botID(1), testBotName(1), "S-BOT")
	g.Status, g.BotID, g.BotStufe = "active", botID(1), botSchwer
	g.State.Turn = "b"
	mu.Lock()
	g.BotFrist = time.Now().Add(-time.Second)
	room.Schach = g
	mu.Unlock()

	rechne := time.Now()
	chessBotZug(g, "b", botSchwer)
	dauerRechnung := time.Since(rechne)

	start := time.Now()
	mu.Lock()
	chessBotTreiben(room, time.Now())
	mu.Unlock()
	dauerAufruf := time.Since(start)
	if dauerAufruf >= dauerRechnung {
		t.Fatalf("Aufruf %v, reine Rechnung %v – die Suche läuft unter der Sperre",
			dauerAufruf, dauerRechnung)
	}

	gespielt := false
	for i := 0; i < 40 && !gespielt; i++ {
		time.Sleep(50 * time.Millisecond)
		mu.Lock()
		chessBotTreiben(room, time.Now())
		gespielt = len(g.Moves) > 0
		mu.Unlock()
	}
	if !gespielt {
		t.Fatal("der Bot spielt den fertig gerechneten Zug nicht")
	}
	t.Logf("Aufruf %v, reine Rechnung %v", dauerAufruf.Round(time.Millisecond),
		dauerRechnung.Round(time.Millisecond))
}

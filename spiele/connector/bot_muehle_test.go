package main

import (
	"testing"
	"time"
)

func muehleTestRaum(g *MuehleGame, code string) *Room {
	room := &Room{Code: code, Created: time.Now(), Players: map[string]Player{},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	room.Muehle = g
	return room
}

// TestBotMuehleErgebnisNachNeuerPartie prüft, dass eine verspätete Aktion der
// alten Partie verfällt, wenn inzwischen eine neue läuft: Sie darf weder den
// Rechen-Zustand der neuen Partie löschen noch eine Aktion auf ihr ablegen.
func TestBotMuehleErgebnisNachNeuerPartie(t *testing.T) {
	alt := muehleNewGame("m", "Mensch", botID(1), testBotName(1), "ALT")
	alt.Status, alt.BotID, alt.BotStufe = "active", botID(1), botSchwer
	room := muehleTestRaum(alt, "M-BOT")
	alt.BotRechnet = alt // die Suche der alten Partie läuft noch
	neu := muehleNewGame("m", "Mensch", botID(1), testBotName(1), "NEU")
	neu.Status, neu.BotID, neu.BotStufe = "active", botID(1), botSchwer
	room.Muehle = neu
	neu.BotRechnet = neu // die neue Partie rechnet bereits

	if muehleBotErgebnis(room, alt, alt.BotGen, muehleBotAktion{art: "place", nach: 0}, true) {
		t.Fatal("verspätete Aktion der alten Partie wurde übernommen")
	}
	if neu.BotRechnet != neu {
		t.Fatal("verspätetes Ergebnis hat den Rechen-Zustand der neuen Partie gelöscht")
	}
	if neu.BotZug != nil {
		t.Fatalf("verspätete Aktion liegt auf der neuen Partie: %+v", *neu.BotZug)
	}

	// Die eigene Aktion der neuen Partie wird dagegen übernommen.
	if !muehleBotErgebnis(room, neu, neu.BotGen, muehleBotAktion{art: "place", nach: 0}, true) {
		t.Fatal("Aktion der laufenden Partie wurde verworfen")
	}
	if neu.BotRechnet != nil || neu.BotZug == nil {
		t.Fatalf("Aktion nicht übernommen: Rechnet %v, Zug %v", neu.BotRechnet, neu.BotZug)
	}
}

// TestBotMuehleRechnetNichtUnterDerSperre prüft, dass muehleBotTreiben die
// Suche nicht selbst rechnet: Der Aufruf kehrt sofort zurück, die Aktion
// kommt aus der Hintergrundrechnung und wird beim nächsten Aufruf gespielt.
func TestBotMuehleRechnetNichtUnterDerSperre(t *testing.T) {
	g := muehleNewGame("m", "Mensch", botID(1), testBotName(1), "M-BOT")
	g.Status, g.BotID, g.BotStufe = "active", botID(1), botSchwer
	g.Current = "blue"
	room := muehleTestRaum(g, "M-BOT")

	rechne := time.Now()
	muehleBotZug(g, "blue", botSchwer)
	dauerRechnung := time.Since(rechne)

	mu.Lock()
	g.BotFrist = time.Now().Add(-time.Second)
	mu.Unlock()
	start := time.Now()
	mu.Lock()
	muehleBotTreiben(room, time.Now())
	mu.Unlock()
	dauerAufruf := time.Since(start)
	if dauerAufruf >= dauerRechnung {
		t.Fatalf("Aufruf %v, reine Rechnung %v – die Suche läuft unter der Sperre",
			dauerAufruf, dauerRechnung)
	}

	gespielt := false
	for i := 0; i < 60 && !gespielt; i++ {
		time.Sleep(25 * time.Millisecond)
		mu.Lock()
		gespielt = muehleBotTreiben(room, time.Now())
		mu.Unlock()
	}
	if !gespielt {
		t.Fatal("der Bot spielt die fertig gerechnete Aktion nicht")
	}
	mu.Lock()
	plaziert := g.PlacedBlue
	mu.Unlock()
	if plaziert == 0 {
		t.Fatal("der Bot hat keinen Stein gesetzt")
	}
	t.Logf("Aufruf %v, reine Rechnung %v", dauerAufruf.Round(time.Millisecond),
		dauerRechnung.Round(time.Millisecond))
}

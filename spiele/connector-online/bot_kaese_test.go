package main

import (
	"testing"
	"time"
)

func kaeseTestRaum(g *KaeseGame, code string) *Room {
	room := &Room{Code: code, Created: time.Now(), Players: map[string]Player{},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	room.Kaese = g
	return room
}

// TestBotKaeseErgebnisNachNeuerPartie prüft, dass eine verspätete Linie der
// alten Partie verfällt, wenn inzwischen eine neue läuft: Sie darf weder den
// Rechen-Zustand der neuen Partie löschen noch eine Linie auf ihr ablegen.
func TestBotKaeseErgebnisNachNeuerPartie(t *testing.T) {
	alt := kaeseNewGame("m", "Mensch", botID(1), testBotName(1), "ALT")
	alt.Status, alt.BotID, alt.BotStufe = "active", botID(1), botSchwer
	room := kaeseTestRaum(alt, "K-BOT")
	alt.BotRechnet = alt // die Suche der alten Partie läuft noch
	neu := kaeseNewGame("m", "Mensch", botID(1), testBotName(1), "NEU")
	neu.Status, neu.BotID, neu.BotStufe = "active", botID(1), botSchwer
	room.Kaese = neu
	neu.BotRechnet = neu // die neue Partie rechnet bereits

	if kaeseBotErgebnis(room, alt, alt.BotGen, kaeseBotLinie{dir: "h", row: 0, col: 0}, true) {
		t.Fatal("verspätete Linie der alten Partie wurde übernommen")
	}
	if neu.BotRechnet != neu {
		t.Fatal("verspätetes Ergebnis hat den Rechen-Zustand der neuen Partie gelöscht")
	}
	if neu.BotZug != nil {
		t.Fatalf("verspätete Linie liegt auf der neuen Partie: %+v", *neu.BotZug)
	}

	// Die eigene Linie der neuen Partie wird dagegen übernommen.
	if !kaeseBotErgebnis(room, neu, neu.BotGen, kaeseBotLinie{dir: "h", row: 0, col: 0}, true) {
		t.Fatal("Linie der laufenden Partie wurde verworfen")
	}
	if neu.BotRechnet != nil || neu.BotZug == nil {
		t.Fatalf("Linie nicht übernommen: Rechnet %v, Zug %v", neu.BotRechnet, neu.BotZug)
	}
}

// TestBotKaeseRechnetNichtUnterDerSperre prüft, dass kaeseBotTreiben die Suche
// nicht selbst rechnet: Der Aufruf kehrt sofort zurück, die Linie kommt aus
// der Hintergrundrechnung und wird beim nächsten Aufruf gezogen.
func TestBotKaeseRechnetNichtUnterDerSperre(t *testing.T) {
	g := kaeseNewGame("m", "Mensch", botID(1), testBotName(1), "K-BOT")
	g.Status, g.BotID, g.BotStufe = "active", botID(1), botSchwer
	g.Current = "blue"
	room := kaeseTestRaum(g, "K-BOT")

	// Mehrere Suchen zusammennehmen: Eine einzelne Suche liegt mit 2–4 ms so
	// nah an der Auflösung der Uhr, dass ein einzelner Vergleich schwankt.
	const laeufe = 20
	rechne := time.Now()
	for i := 0; i < laeufe; i++ {
		kaeseBotWahl(g, "blue", botSchwer)
	}
	dauerSuchen := time.Since(rechne)
	dauerRechnung := dauerSuchen / laeufe

	mu.Lock()
	g.BotFrist = time.Now().Add(-time.Second)
	mu.Unlock()
	start := time.Now()
	mu.Lock()
	kaeseBotTreiben(room, time.Now())
	startetNur := g.BotRechnet == g && g.BotZug == nil
	mu.Unlock()
	dauerAufruf := time.Since(start)
	if dauerAufruf >= dauerSuchen {
		t.Fatalf("Aufruf %v, %d reine Suchen %v – die Suche läuft unter der Sperre",
			dauerAufruf, laeufe, dauerSuchen)
	}
	if !startetNur {
		t.Fatal("Aufruf hat nicht nur die Rechnung gestartet")
	}

	gezogen := false
	for i := 0; i < 60 && !gezogen; i++ {
		time.Sleep(25 * time.Millisecond)
		mu.Lock()
		gezogen = kaeseBotTreiben(room, time.Now())
		mu.Unlock()
	}
	if !gezogen {
		t.Fatal("der Bot zieht die fertig gerechnete Linie nicht")
	}
	mu.Lock()
	linien := 0
	for _, v := range g.H {
		if v != "" {
			linien++
		}
	}
	for _, v := range g.V {
		if v != "" {
			linien++
		}
	}
	mu.Unlock()
	if linien != 1 {
		t.Fatalf("nach dem Zug sind %d Linien auf dem Brett, erwartet 1", linien)
	}
	t.Logf("Aufruf %v, reine Rechnung %v", dauerAufruf.Round(time.Millisecond),
		dauerRechnung.Round(time.Millisecond))
}

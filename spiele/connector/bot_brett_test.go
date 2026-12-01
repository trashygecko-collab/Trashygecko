package main

import (
	"testing"
	"time"
)

// Die Tests spielen ganze Partien Bot gegen Bot – ohne HTTP und ohne Browser.
// Eine Partie gilt als bestanden, wenn sie regelgerecht endet und keine
// Schleife entsteht.

func TestBotMuehleGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := muehleNewGame("mensch", "Anna", botID(1), testBotName(1), "T1")
		g.Status = "active"
		g.BotID, g.BotStufe = botID(1), stufe
		zuege := 0
		for g.Status == "active" && zuege < 800 {
			farbe := g.Current
			aktion, ok := muehleBotZug(g, farbe, stufe)
			if !ok {
				t.Fatalf("%s: kein Zug bei %d Steinen", stufe, muehleCount(g, farbe))
			}
			if !muehleBotAnwenden(g, farbe, aktion) {
				t.Fatalf("%s: Zug wurde abgelehnt: %+v", stufe, aktion)
			}
			zuege++
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie endete nicht (%d Züge)", stufe, zuege)
		}
		if g.Winner != "red" && g.Winner != "blue" && g.Winner != "" {
			t.Fatalf("%s: unerwarteter Sieger (%q)", stufe, g.Winner)
		}
		t.Logf("%s: %d Aktionen, Sieger %s", stufe, zuege, g.Winner)
	}
}

func TestBotReversiGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := reversiNewGame("mensch", "Anna", botID(1), testBotName(1), "T2")
		g.Status = "active"
		g.BotID, g.BotStufe = botID(1), stufe
		zuege := 0
		for g.Status == "active" && zuege < 200 {
			farbe := "black"
			if g.Turn == -1 {
				farbe = "white"
			}
			zug, ok := reversiBotZugWahl(g, farbe, stufe)
			if !ok {
				break
			}
			if !reversiBotSetzen(g, farbe, zug) {
				t.Fatalf("%s: Zug abgelehnt", stufe)
			}
			zuege++
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie endete nicht (%d Züge)", stufe, zuege)
		}
		t.Logf("%s: %d Züge, Sieger %s", stufe, zuege, g.Winner)
	}
}

func TestBotDameGanzePartien(t *testing.T) {
	// Feste Saat: gleiche Streuung bei gleichwertigen Zügen in jedem Lauf.
	botSaat.Store(1)
	botZaehler.Store(0)
	t.Cleanup(func() { botSaat.Store(0) })
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := &DameGame{
			ID: "T3", RedID: "mensch", RedName: "Anna", BlueID: botID(1), BlueName: testBotName(1),
			Board: newDameBoard(), Current: "red", Status: "active", BotID: botID(1), BotStufe: stufe,
		}
		zuege := 0
		for g.Status == "active" && zuege < 700 {
			farbe := g.Current
			zug, ok := dameBotZugWahl(g, farbe, stufe)
			if !ok {
				break
			}
			if !dameBotAnwenden(g, farbe, zug) {
				t.Fatalf("%s: Zug abgelehnt: %+v", stufe, zug)
			}
			zuege++
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie endete nicht (%d Züge)", stufe, zuege)
		}
		t.Logf("%s: %d Züge, Sieger %s", stufe, zuege, g.Winner)
	}
}

func TestBotKalahaGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := kalahaNewGame("mensch", "Anna", botID(1), testBotName(1), "T4")
		g.Status = "active"
		g.BotID, g.BotStufe = botID(1), stufe
		zuege := 0
		for g.Status == "active" && zuege < 400 {
			index, ok := kalahaBotWahl(g, g.Current, stufe)
			if !ok {
				break
			}
			if !kalahaBotSaeen(g, g.Current, index) {
				t.Fatalf("%s: Zug abgelehnt", stufe)
			}
			zuege++
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie endete nicht (%d Züge)", stufe, zuege)
		}
		t.Logf("%s: %d Züge, %d:%d", stufe, zuege, g.Pits[6], g.Pits[13])
	}
}

func TestBotDenkpause(t *testing.T) {
	g := muehleNewGame(botID(1), testBotName(1), "mensch", "Anna", "T5")
	g.Status, g.BotID, g.BotStufe = "active", botID(1), botMittel
	room := &Room{Code: "T5", Created: time.Now(), Players: map[string]Player{},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	room.Muehle = g
	jetzt := time.Now()
	mu.Lock()
	sofort := muehleBotTreiben(room, jetzt)
	mu.Unlock()
	if sofort {
		t.Fatal("Bot zog sofort ohne Denkpause")
	}
	mu.Lock()
	keineFrist := g.BotFrist.IsZero()
	mu.Unlock()
	if keineFrist {
		t.Fatal("keine Frist gesetzt")
	}
	mu.Lock()
	unterSperre := muehleBotTreiben(room, jetzt.Add(2*time.Second))
	mu.Unlock()
	if unterSperre {
		t.Fatal("Bot zog unter der Sperre statt im Hintergrund")
	}
	gespielt := false
	for i := 0; i < 40 && !gespielt; i++ {
		time.Sleep(25 * time.Millisecond)
		mu.Lock()
		gespielt = muehleBotTreiben(room, time.Now())
		mu.Unlock()
	}
	if !gespielt {
		t.Fatal("Bot zog auch nach der Denkpause nicht")
	}
	mu.Lock()
	steine := g.PlacedRed + g.PlacedBlue
	mu.Unlock()
	if steine != 1 {
		t.Fatalf("nach dem Zug sind %d Steine gesetzt", steine)
	}
}

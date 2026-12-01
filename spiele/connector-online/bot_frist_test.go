package main

// Zeitlimit und Notbremse der Bot-Rechnung.
//
// Die Suche selbst bekommt eine harte Frist (botFrist). Zusätzlich überwacht
// botWacheStarten jede Rechnung, die außerhalb der Sperre läuft: Meldet sie
// sich gar nicht, wird die Partie zum Neuversuch freigegeben, statt für immer
// auf „rechnet“ zu stehen.

import (
	"testing"
	"time"
)

func TestBotFristLaeuftAb(t *testing.T) {
	f := neueBotFrist(-time.Millisecond)
	abgelaufen := false
	for i := 0; i < 2000; i++ {
		if f.vorbei() {
			abgelaufen = true
			break
		}
	}
	if !abgelaufen {
		t.Fatal("Frist ist nie abgelaufen")
	}
	if !f.vorbei() {
		t.Fatal("abgelaufene Frist gilt wieder als offen")
	}
}

func TestBotFristLaesstSchnelleSucheDurch(t *testing.T) {
	f := neueBotFrist(time.Minute)
	for i := 0; i < 5000; i++ {
		if f.vorbei() {
			t.Fatal("Frist lief bei einer schnellen Suche ab")
		}
	}
}

func TestBotSchachAbgelaufeneFristLiefertErlaubtenZug(t *testing.T) {
	g := chessNewGame("m", "Mensch", botID(1), testBotName(1), "ZF-1")
	g.Status, g.BotID, g.BotStufe = "active", botID(1), botSchwer
	farbe := chessBotFarbe(g)
	g.State.Turn = farbe
	start := time.Now()
	zug, ok := chessBotZugMitFrist(g, farbe, botSchwer, neueBotFrist(-time.Millisecond))
	if !ok {
		t.Fatal("kein Zug trotz abgelaufener Frist")
	}
	if d := time.Since(start); d > time.Second {
		t.Fatalf("Zug dauerte %v trotz abgelaufener Frist", d)
	}
	if !chessBotSpielen(g, zug) {
		t.Fatalf("Zug ist nicht erlaubt: %+v", zug)
	}
}

func TestBotSchachNormaleSucheBrichtNichtAb(t *testing.T) {
	g := chessNewGame("m", "Mensch", botID(1), testBotName(1), "ZF-2")
	g.Status, g.BotID, g.BotStufe = "active", botID(1), botSchwer
	farbe := chessBotFarbe(g)
	g.State.Turn = farbe
	f := neueBotFrist(botSuchFrist)
	start := time.Now()
	if _, ok := chessBotZugMitFrist(g, farbe, botSchwer, f); !ok {
		t.Fatal("kein Zug")
	}
	if d := time.Since(start); d > botSuchFrist {
		t.Fatalf("normale Suche dauerte %v (Frist %v)", d, botSuchFrist)
	}
	if f.abgebrochen {
		t.Fatal("normale Suche wurde abgebrochen")
	}
}

func TestBotMuehleAbgelaufeneFristLiefertAktion(t *testing.T) {
	g := muehleNewGame("m", "Mensch", botID(1), testBotName(1), "ZF-3")
	g.Status, g.BotID, g.BotStufe = "active", botID(1), botSchwer
	farbe := muehleBotFarbe(g)
	g.Current = farbe
	start := time.Now()
	aktion, ok := muehleBotZugMitFrist(g, farbe, botSchwer, neueBotFrist(-time.Millisecond))
	if !ok {
		t.Fatal("keine Aktion trotz abgelaufener Frist")
	}
	if d := time.Since(start); d > time.Second {
		t.Fatalf("Aktion dauerte %v trotz abgelaufener Frist", d)
	}
	if !muehleBotAnwenden(g, farbe, aktion) {
		t.Fatalf("Aktion ist nicht erlaubt: %+v", aktion)
	}
}

func TestBotWacheGibtHaengendeRechnungFrei(t *testing.T) {
	los := make(chan struct{}, 1)
	w := botWacheStarten(20*time.Millisecond,
		func() bool { return true },
		func() { los <- struct{}{} })
	defer w.Stop()
	select {
	case <-los:
	case <-time.After(time.Second):
		t.Fatal("Wache hat die hängende Rechnung nicht freigegeben")
	}
}

func TestBotWacheLaesstFertigeRechnungInRuhe(t *testing.T) {
	los := make(chan struct{}, 1)
	w := botWacheStarten(20*time.Millisecond,
		func() bool { return true },
		func() { los <- struct{}{} })
	w.Stop()
	time.Sleep(60 * time.Millisecond)
	select {
	case <-los:
		t.Fatal("Wache hat eine fertige Rechnung freigegeben")
	default:
	}
}

func TestBotWacheIgnoriertAlteRechnung(t *testing.T) {
	los := make(chan struct{}, 1)
	w := botWacheStarten(20*time.Millisecond,
		func() bool { return false },
		func() { los <- struct{}{} })
	defer w.Stop()
	time.Sleep(60 * time.Millisecond)
	select {
	case <-los:
		t.Fatal("alte Rechnung wurde freigegeben")
	default:
	}
}

// TestBotSchachWacheGibtHaengendeSucheFrei prüft die Verdrahtung: Eine Suche,
// die nie zurückkehrt, löst nach der (hier verkürzten) Frist die Rechen-Marke,
// damit der nächste Takt es neu versuchen kann.
func TestBotSchachWacheGibtHaengendeSucheFrei(t *testing.T) {
	altFrist := botRechenFrist
	botRechenFrist = 30 * time.Millisecond
	defer func() { botRechenFrist = altFrist }()

	altRechnen := chessBotRechnen
	block := make(chan struct{})
	rechnungGestartet := make(chan struct{})
	chessBotRechnen = func(*ChessGame, string, string) (chessMove, bool) {
		close(rechnungGestartet)
		<-block
		return chessMove{}, false
	}
	defer func() { chessBotRechnen = altRechnen }()

	room := &Room{Code: "S-FRIST", Created: time.Now(), Messages: []Message{},
		Players: map[string]Player{"m": {Name: "Mensch"}},
		Mutes:   map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	g := chessNewGame("m", "Mensch", botID(1), testBotName(1), "S-FRIST")
	g.Status, g.BotID, g.BotStufe = "active", botID(1), botSchwer
	g.State.Turn = "b"
	g.BotFrist = time.Now().Add(-time.Second)
	room.Schach = g

	mu.Lock()
	chessBotTreiben(room, time.Now())
	gestartet := g.BotRechnet == g
	mu.Unlock()
	if !gestartet {
		t.Fatal("Rechnung wurde nicht gestartet")
	}
	<-rechnungGestartet

	time.Sleep(120 * time.Millisecond)
	mu.Lock()
	laeuft := g.BotRechnet
	mu.Unlock()
	if laeuft != nil {
		t.Fatal("Wache hat die hängende Rechnung nicht freigegeben")
	}

	close(block)
	time.Sleep(50 * time.Millisecond)
}

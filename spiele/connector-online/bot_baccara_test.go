package main

import (
	"fmt"
	"math/rand"
	"net/http"
	"testing"
	"time"
)

// baccTestTisch baut denselben Tisch wie action=bot: Mensch auf Platz 0, Bot
// auf Platz 1, beide bereit, der Bot hat zuerst die Bank.
func baccTestTisch(t *testing.T, stufe string) *Room {
	t.Helper()
	room := &Room{
		Code:     "BA-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := &BaccaraGame{
		ID:        "BA-BOT",
		HostID:    "mensch",
		Status:    "invited",
		BankSitz:  0,
		PonteSitz: -1,
		Zug:       -1,
		BotID:     botID(1),
		Bots:      []string{botID(1)},
		BotStufe:  stufe,
	}
	g.Spieler = append(g.Spieler, baccaraNeuerSpieler("mensch", "Mensch"))
	g.Spieler = append(g.Spieler, baccaraNeuerSpieler(botID(1), testBotName(1)))
	for i := range g.Spieler {
		g.Spieler[i].Ready = true
	}
	room.Baccara = g
	if _, meldung := baccaraAktion(room, "mensch", "start", 0); meldung != "" {
		t.Fatalf("Start klappt nicht: %s", meldung)
	}
	room.Baccara.BankSitz = 1
	room.Baccara.Bank = 0
	room.Baccara.Status = "bank"
	return room
}

// baccTestBotZug lässt den Bot handeln; die Denkpause wird übersprungen.
func baccTestBotZug(room *Room) bool {
	if _, _, ok := baccaraBotAuftrag(room.Baccara); !ok {
		return false
	}
	jetzt := time.Now()
	baccaraBotTreiben(room, jetzt)
	return baccaraBotTreiben(room, jetzt.Add(10*time.Second))
}

// baccTestMenschZug spielt den Menschen mit einer festen Regel: 1 € Bank,
// 50 Cent Einsatz, bei fünf wird zufällig entschieden.
func baccTestMenschZug(room *Room) bool {
	g := room.Baccara
	id := g.Spieler[0].ID
	switch g.Status {
	case "bank":
		if g.BankSitz != 0 {
			return false
		}
		betrag := 100
		if betrag > g.Spieler[0].Kasse {
			betrag = (g.Spieler[0].Kasse / baccaraSchritt) * baccaraSchritt
		}
		if betrag < baccaraBankMin {
			return false
		}
		_, meldung := baccaraAktion(room, id, "bank", betrag)
		return meldung == ""
	case "setzen":
		if g.BankSitz == 0 {
			if !baccaraAlleGesetzt(g) {
				return false
			}
			_, meldung := baccaraAktion(room, id, "geben", 0)
			return meldung == ""
		}
		p := &g.Spieler[0]
		frei := g.Bank - baccaraBelegt(g)
		if p.Einsatz > 0 || p.Kasse < baccaraSchritt || frei < baccaraSchritt {
			return false
		}
		betrag := 50
		if betrag > frei {
			betrag = frei
		}
		if betrag > p.Kasse {
			betrag = p.Kasse
		}
		betrag = (betrag / baccaraSchritt) * baccaraSchritt
		if betrag < baccaraSchritt {
			return false
		}
		_, meldung := baccaraAktion(room, id, "setzen", betrag)
		return meldung == ""
	case "zug":
		if g.Zug != 0 {
			return false
		}
		aktion := "karte"
		if rand.Intn(2) == 0 {
			aktion = "stehen"
		}
		_, meldung := baccaraAktion(room, id, aktion, 0)
		return meldung == ""
	case "runde":
		_, meldung := baccaraAktion(room, id, "naechste", 0)
		return meldung == ""
	}
	return false
}

// baccTestPartie spielt bis zum Ende oder zur Rundengrenze und prüft dabei die
// Geldsumme: Bank plus Kassen bleiben immer gleich.
func baccTestPartie(t *testing.T, room *Room, maxRunden int) (int, int) {
	t.Helper()
	g := room.Baccara
	start := g.Bank
	for _, p := range g.Spieler {
		start += p.Kasse + p.Einsatz
	}
	botZuege := 0
	spur := []string{}
	for schritt := 0; schritt < 8000 && g.Status != "ende" && g.Runde <= maxRunden; schritt++ {
		spur = append(spur, fmt.Sprintf("%s/bank=%d/sitz=%d", g.Status, g.Bank, g.BankSitz))
		if len(spur) > 10 {
			spur = spur[len(spur)-10:]
		}
		summe := g.Bank
		for _, p := range g.Spieler {
			if p.Kasse < 0 {
				t.Fatalf("%s: negative Kasse bei %s (%d)", g.BotStufe, p.Name, p.Kasse)
			}
			// Bis zur Abrechnung sind die Einsätze schon von der Kasse
			// abgebucht und liegen beim Tisch; danach sind sie verrechnet.
			summe += p.Kasse
			if g.Status != "runde" && g.Status != "ende" {
				summe += p.Einsatz
			}
		}
		if summe != start {
			t.Fatalf("%s: Geld verschwindet (%d statt %d, Status %s)", g.BotStufe, summe, start, g.Status)
		}
		if baccTestBotZug(room) {
			botZuege++
			continue
		}
		if baccTestMenschZug(room) {
			continue
		}
		lage := []string{}
		for i, p := range g.Spieler {
			lage = append(lage, fmt.Sprintf("%d:%s kasse=%d einsatz=%d status=%s", i, p.ID, p.Kasse, p.Einsatz, p.Status))
		}
		aktion, betrag, ok := baccaraBotAuftrag(g)
		meldung := "-"
		if ok {
			_, meldung = baccaraAktion(room, g.Spieler[baccaraBotSitz(g)].ID, aktion, betrag)
		}
		t.Fatalf("%s: Tisch hängt (%s, Zug %d), Auftrag %v/%s/%d, Meldung %q, BankSitz %d || %s || %s",
			g.BotStufe, g.Status, g.Zug, ok, aktion, betrag, meldung, g.BankSitz,
			joinTest(lage), joinTest(spur))
	}
	return g.Runde, botZuege
}

func joinTest(teile []string) string {
	out := ""
	for i, t := range teile {
		if i > 0 {
			out += " | "
		}
		out += t
	}
	return out
}

// TestBotBaccaraRegeln spielt je Stufe mehrere Runden und prüft Geld, Kassen
// und dass der Bot wirklich am Zug war.
func TestBotBaccaraRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		rundenGesamt, botZuege := 0, 0
		for lauf := 0; lauf < 3; lauf++ {
			room := baccTestTisch(t, stufe)
			runden, zuege := baccTestPartie(t, room, 20)
			rundenGesamt += runden
			botZuege += zuege
		}
		if botZuege < 30 {
			t.Fatalf("%s: nur %d Bot-Aktionen in %d Runden", stufe, botZuege, rundenGesamt)
		}
		t.Logf("%s: 3 Partien, %d Runden, %d Bot-Aktionen", stufe, rundenGesamt, botZuege)
	}
}

// TestBotBaccaraGanzePartien spielt ganze Partien bis zum Ende durch.
func TestBotBaccaraGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		ende := 0
		for lauf := 0; lauf < 3; lauf++ {
			room := baccTestTisch(t, stufe)
			// Mit 3 € je Spieler endet eine Partie in überschaubarer Zeit.
			for i := range room.Baccara.Spieler {
				room.Baccara.Spieler[i].Kasse = 300
			}
			baccTestPartie(t, room, 300)
			g := room.Baccara
			if g.Status == "ende" {
				ende++
				if g.Sieger == "" {
					t.Fatalf("%s: Partie zu Ende ohne Sieger", stufe)
				}
			}
		}
		t.Logf("%s: %d von 3 Partien in 300 Runden zu Ende gespielt", stufe, ende)
		if ende == 0 {
			t.Fatalf("%s: keine Partie kam zu Ende", stufe)
		}
	}
}

// TestBotBaccaraStufenUnterscheidenSich misst die Entscheidungen selbst:
// Bankhöhe, Einsätze als Ponte und das Ziehen bei fünf Punkten.
func TestBotBaccaraStufenUnterscheidenSich(t *testing.T) {
	bank := map[string]int{}
	einsatz := map[string]float64{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := &BaccaraGame{BotStufe: stufe, Bank: 1000}
		g.Spieler = append(g.Spieler, baccaraNeuerSpieler("mensch", "Mensch"))
		g.Spieler = append(g.Spieler, baccaraNeuerSpieler(botID(1), testBotName(1)))
		g.Spieler[0].Kasse = 1000
		g.Spieler[1].Kasse = 1000
		g.BankSitz = 1
		bank[stufe] = baccaraBotBank(g, 1)

		summe := 0
		laeufe := 300
		for i := 0; i < laeufe; i++ {
			g.Spieler[1].Einsatz = 0
			g.Bank = 1000
			g.Spieler[0].Einsatz = 0
			summe += baccaraBotEinsatz(g, 1)
		}
		einsatz[stufe] = float64(summe) / float64(laeufe)

		ziehen, stehen := 0, 0
		for i := 0; i < 100; i++ {
			if baccaraBotZiehen(stufe) {
				ziehen++
			} else {
				stehen++
			}
		}
		t.Logf("%s: Bank %d Cent, Einsatz im Schnitt %.1f Cent, bei fünf %dx Karte / %dx stehen",
			stufe, bank[stufe], einsatz[stufe], ziehen, stehen)
		if stufe == botSchwer && stehen != 0 {
			t.Fatalf("schwer bleibt bei fünf stehen (%d von 100)", stehen)
		}
		if stufe == botLeicht && stehen == 0 {
			t.Fatal("leicht würfelt die Entscheidung bei fünf nicht aus")
		}
	}
	if !(bank[botSchwer] > bank[botMittel] && bank[botMittel] > bank[botLeicht]) {
		t.Fatalf("Bankhöhen steigen nicht mit der Stufe (%d/%d/%d)",
			bank[botLeicht], bank[botMittel], bank[botSchwer])
	}
	if !(einsatz[botLeicht] > einsatz[botMittel] && einsatz[botMittel] > einsatz[botSchwer]) {
		t.Fatalf("Einsätze fallen nicht mit der Stufe (%.1f/%.1f/%.1f)",
			einsatz[botLeicht], einsatz[botMittel], einsatz[botSchwer])
	}
}

// TestBotBaccaraUeberDieRoute startet die Partie über die echte Route und
// wartet, bis der Bot seine Bank gelegt hat.
func TestBotBaccaraUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "baccara", 1)
	ziel := "/api/baccara?room=" + code

	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot", map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Baccara
	mu.Unlock()
	if game == nil {
		t.Fatal("keine Baccara-Partie angelegt")
	}
	if len(game.Bots) != 1 || game.BotID == "" || game.BotStufe != botSchwer {
		t.Fatalf("Bot sitzt nicht am Tisch (%v, Stufe %q)", game.Bots, game.BotStufe)
	}
	if game.Status != "bank" || game.BankSitz != 1 {
		t.Fatalf("Start falsch: Status %q, BankSitz %d", game.Status, game.BankSitz)
	}

	gelegt := false
	for i := 0; i < 8 && !gelegt; i++ {
		time.Sleep(900 * time.Millisecond)
		mpStand(t, "baccara", code, ids[0])
		mu.Lock()
		if g := rooms[code].Baccara; g != nil && g.Bank > 0 {
			gelegt = true
		}
		mu.Unlock()
	}
	if !gelegt {
		t.Fatal("der Bot hat innerhalb von 8 Sekunden keine Bank gelegt")
	}
	t.Logf("Bot hat die Bank gelegt")
}

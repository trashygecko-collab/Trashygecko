package main

import (
	"fmt"
	"math/rand"
	"testing"
	"time"
)

// baccTestTisch baut einen Tisch mit Mensch auf Platz 0 und Bot auf Platz 1.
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
		ID:         "BA-BOT",
		HostID:     "mensch",
		Status:     "invited",
		Runde:      0,
		BotID:      botID(1),
		Bots:       []string{botID(1)},
		BotStufe:   stufe,
		Ergebnisse: []BaccaraErgebnis{},
		Verlauf:    []string{},
		Historie:   []BaccaraHistorie{},
	}
	g.Spieler = append(g.Spieler, baccaraNeuerSpieler("mensch", "Mensch"))
	g.Spieler = append(g.Spieler, baccaraNeuerSpieler(botID(1), testBotName(1)))
	room.Baccara = g
	if _, meldung := baccaraAktion(room, "mensch", "start", 0, ""); meldung != "" {
		t.Fatalf("Start klappt nicht: %s", meldung)
	}
	return room
}

// baccTestBotZug lässt den Bot handeln; die Denkpause wird übersprungen.
func baccTestBotZug(room *Room) bool {
	g := room.Baccara
	_, _, _, ok := baccaraBotAuftrag(g)
	if !ok {
		return false
	}
	jetzt := time.Now()
	baccaraBotTreiben(room, jetzt)
	return baccaraBotTreiben(room, jetzt.Add(10*time.Second))
}

// baccTestMenschZug spielt den Menschen: setzt 50 Cent auf Spieler, gibt die
// Karten, sobald alle gesetzt haben, und startet die nächste Runde.
func baccTestMenschZug(room *Room) bool {
	g := room.Baccara
	id := g.Spieler[0].ID
	switch g.Status {
	case "setzen":
		p := &g.Spieler[0]
		if p.Status != "pleite" && p.Einsatz <= 0 && p.Kasse >= baccaraSchritt {
			betrag := 50
			if betrag > p.Kasse {
				betrag = (p.Kasse / baccaraSchritt) * baccaraSchritt
			}
			_, meldung := baccaraAktion(room, id, "setzen", betrag, "spieler")
			return meldung == ""
		}
		if baccaraAlleGesetzt(g) {
			_, meldung := baccaraAktion(room, id, "geben", 0, "")
			return meldung == ""
		}
		return false
	case "spiel":
		jetzt := time.Now().Add(10 * time.Second)
		if g.AblaufFrist.After(jetzt) {
			jetzt = g.AblaufFrist.Add(time.Second)
		}
		return baccaraAblaufTreiben(g, jetzt)
	case "runde":
		_, meldung := baccaraAktion(room, id, "naechste", 0, "")
		return meldung == ""
	}
	return false
}

// baccTestPartie spielt bis zum Ende oder zur Rundengrenze und prüft, dass
// Kassen nie negativ werden und der Tisch nicht hängen bleibt.
func baccTestPartie(t *testing.T, room *Room, maxRunden int) (int, int) {
	t.Helper()
	g := room.Baccara
	botZuege := 0
	spur := []string{}
	for schritt := 0; schritt < 8000 && g.Status != "ende" && g.Runde <= maxRunden; schritt++ {
		spur = append(spur, fmt.Sprintf("%s/R%d", g.Status, g.Runde))
		if len(spur) > 10 {
			spur = spur[len(spur)-10:]
		}
		for _, p := range g.Spieler {
			if p.Kasse < 0 {
				t.Fatalf("%s: negative Kasse bei %s (%d)", g.BotStufe, p.Name, p.Kasse)
			}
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
			lage = append(lage, fmt.Sprintf("%d:%s kasse=%d einsatz=%d ziel=%s status=%s", i, p.ID, p.Kasse, p.Einsatz, p.Ziel, p.Status))
		}
		aktion, ziel, betrag, ok := baccaraBotAuftrag(g)
		t.Fatalf("%s: Tisch hängt (%s, Runde %d), Auftrag %v/%s/%s/%d || %s || %s",
			g.BotStufe, g.Status, g.Runde, ok, aktion, ziel, betrag,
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

func TestBotBaccaraRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		rundenGesamt, botZuege := 0, 0
		for lauf := 0; lauf < 3; lauf++ {
			room := baccTestTisch(t, stufe)
			runden, zuege := baccTestPartie(t, room, 20)
			rundenGesamt += runden
			botZuege += zuege
		}
		if botZuege < 20 {
			t.Fatalf("%s: nur %d Bot-Aktionen in %d Runden", stufe, botZuege, rundenGesamt)
		}
		t.Logf("%s: 3 Partien, %d Runden, %d Bot-Aktionen", stufe, rundenGesamt, botZuege)
	}
}

func TestBotBaccaraGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		ende := 0
		for lauf := 0; lauf < 3; lauf++ {
			room := baccTestTisch(t, stufe)
			for i := range room.Baccara.Spieler {
				room.Baccara.Spieler[i].Kasse = 300
			}
			baccTestPartie(t, room, 400)
			g := room.Baccara
			if g.Status == "ende" {
				ende++
				if g.Sieger == "" {
					t.Fatalf("%s: Partie zu Ende ohne Sieger", stufe)
				}
			}
		}
		t.Logf("%s: %d von 3 Partien in 400 Runden zu Ende gespielt", stufe, ende)
		if ende == 0 {
			t.Fatalf("%s: keine Partie kam zu Ende", stufe)
		}
	}
}

func TestBotBaccaraStufenUnterscheidenSich(t *testing.T) {
	einsatz := map[string]float64{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := &BaccaraGame{BotStufe: stufe}
		g.Spieler = append(g.Spieler, baccaraNeuerSpieler("mensch", "Mensch"))
		g.Spieler = append(g.Spieler, baccaraNeuerSpieler(botID(1), testBotName(1)))
		g.Spieler[1].Kasse = 1000
		summe := 0
		laeufe := 300
		for i := 0; i < laeufe; i++ {
			summe += baccaraBotEinsatz(g, 1)
		}
		einsatz[stufe] = float64(summe) / float64(laeufe)
		t.Logf("%s: Einsatz im Schnitt %.1f Cent", stufe, einsatz[stufe])
	}
	if !(einsatz[botLeicht] > einsatz[botMittel] && einsatz[botMittel] > einsatz[botSchwer]) {
		t.Fatalf("Einsätze fallen nicht mit der Stufe (%.1f/%.1f/%.1f)",
			einsatz[botLeicht], einsatz[botMittel], einsatz[botSchwer])
	}
	// Leicht setzt auf alle drei Ziele, schwer bevorzugt die Bank.
	zieleLeicht := map[string]int{}
	zieleSchwer := map[string]int{}
	for i := 0; i < 400; i++ {
		zieleLeicht[baccaraBotZiel(botLeicht)]++
		zieleSchwer[baccaraBotZiel(botSchwer)]++
	}
	if zieleLeicht["unentschieden"] == 0 || zieleLeicht["spieler"] == 0 || zieleLeicht["bank"] == 0 {
		t.Fatalf("leicht setzt nicht auf alle drei Ziele: %v", zieleLeicht)
	}
	if zieleSchwer["bank"] <= zieleSchwer["spieler"] {
		t.Fatalf("schwer bevorzugt die Bank nicht: %v", zieleSchwer)
	}
	_ = rand.Intn(1)
}

package main

/* Tests für den Bubble-Shooter-Bot.

   Der Server rechnet das Duell selbst; der Bot probiert Winkel auf einer
   Brettkopie durch und schießt über dieselbe Prüfung wie der Mensch. Geprüft
   wird: der gewählte Winkel trifft und hängt an, ganze Läufe bis zur goldenen
   Linie, der Stufenvergleich und der Weg über action=bot. */

import (
	"net/http"
	"testing"
	"time"
)

// bubBotLauf lässt den Bot allein eine feste Zahl Schüsse machen (der Bot
// räumt ein leeres Feld immer wieder leer, ein Lauf „bis zum Ende“ endet
// deshalb nicht zuverlässig). Liefert Punkte, Schüsse und Schritte.
func bubBotLauf(stufe string, ziel int) (punkte, schuesse, schritte int) {
	b := bubNeuesBrett()
	b.los()
	for b.Schuesse < ziel && b.Zustand == "laeuft" && schritte < 400000 {
		if b.Kugel == nil {
			w, ok := bubbleBotZiel(b, stufe)
			if !ok {
				break
			}
			if !b.schiessen(w) {
				break
			}
		}
		b.schritt()
		schritte++
	}
	return b.Punkte, b.Schuesse, schritte
}

// TestBotBubbleZiel: der gewählte Winkel ist gültig, die Kugel hängt an, und
// das Ergebnis wird nicht schlechter als das Brett davor.
func TestBotBubbleZiel(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	vorher := b.kugeln()
	w, ok := bubbleBotZiel(b, botSchwer)
	if !ok {
		t.Fatal("kein Winkel gefunden")
	}
	sim, ok := bubSimuliert(b, w)
	if !ok {
		t.Fatalf("Winkel %.3f hängt nicht an", w)
	}
	if sim.kugeln() > vorher+1 || sim.kugeln() < 0 {
		t.Fatalf("Kugelzahl %d → %d", vorher, sim.kugeln())
	}
	if sim.Punkte < 0 {
		t.Fatalf("negative Punkte: %d", sim.Punkte)
	}
	if !b.schiessen(w) {
		t.Fatal("echter Schuss abgelehnt")
	}
	if b.Kugel == nil {
		t.Fatal("keine Kugel unterwegs")
	}
	t.Logf("Winkel %.3f: %d → %d Kugeln, Punkte %d", w, vorher, sim.kugeln(), sim.Punkte)
}

// TestBotBubblePartien lässt den Bot mehrere Bretter allein spielen.
func TestBotBubblePartien(t *testing.T) {
	summePunkte, summeSchuesse := 0, 0
	fertig := 0
	for i := 0; i < 5; i++ {
		punkte, schuesse, schritte := bubBotLauf(botMittel, 60)
		if schritte >= 400000 {
			t.Fatalf("Lauf %d hing nach %d Schritten", i, schritte)
		}
		if schuesse != 60 {
			t.Fatalf("Lauf %d: nur %d von 60 Schüssen (Brett vorher zu)", i, schuesse)
		}
		summePunkte += punkte
		summeSchuesse += schuesse
		fertig++
	}
	if fertig < 5 {
		t.Fatalf("nur %d von 5 Läufen zu Ende", fertig)
	}
	if summePunkte < 300 {
		t.Fatalf("nur %d Punkte in 300 Schüssen – der Bot trifft kaum", summePunkte)
	}
	t.Logf("5 Läufe zu je 60 Schüssen: %d Punkte im Schnitt", summePunkte/5)
}

// TestBotBubbleStufen: schwer soll im Schnitt mehr Punkte holen als leicht.
func TestBotBubbleStufen(t *testing.T) {
	mess := func(stufe string) (int, int) {
		punkte, schuesse := 0, 0
		for i := 0; i < 8; i++ {
			p, s, _ := bubBotLauf(stufe, 80)
			punkte += p
			schuesse += s
		}
		return punkte / 8, schuesse / 8
	}
	leichtP, leichtS := mess(botLeicht)
	schwerP, schwerS := mess(botSchwer)
	t.Logf("leicht %d Punkte / %d Schüsse, schwer %d Punkte / %d Schüsse",
		leichtP, leichtS, schwerP, schwerS)
	if schwerP <= leichtP {
		t.Fatalf("schwer holt nicht mehr Punkte als leicht (%d : %d)", leichtP, schwerP)
	}
}

// TestBotBubbleRoute: action=bot legt das Duell an, der Abruf lässt den Bot
// seinen ersten Schuss machen.
func TestBotBubbleRoute(t *testing.T) {
	code, ids := mpRaum(t, "bubbot", 1)
	nr, text := mpAktion(t, "bubble", code, "bot", ids[0], map[string]any{"stufe": "schwer"})
	if nr != http.StatusOK {
		t.Fatalf("action=bot: %d %s", nr, text)
	}
	g := rooms[code].Bubble
	if g == nil || g.Status != "spiel" {
		t.Fatalf("kein laufendes Duell nach action=bot")
	}
	if len(g.Spieler) != 2 || g.BotID == "" || g.Spieler[1].ID != g.BotID {
		t.Fatalf("Sitze: %+v (BotID %q)", g.Spieler, g.BotID)
	}
	if g.Spieler[1].Name == "" || g.Spieler[1].Name == "Computer" {
		t.Fatalf("Bot ohne Namen aus der Liste: %q", g.Spieler[1].Name)
	}
	b := g.Spieler[1].Brett
	if b == nil {
		t.Fatal("Bot ohne Brett")
	}
	g.BotFrist = time.Now().Add(-time.Second)
	_, _, _ = mpStand(t, "bubble", code, ids[0])
	if b.Schuesse != 1 {
		t.Fatalf("Bot hat %d mal geschossen, erwartet 1", b.Schuesse)
	}
	t.Logf("Bot %q: Schuss %d, Kugeln %d, Punkte %d", g.Spieler[1].Name, b.Schuesse, b.kugeln(), b.Punkte)
}

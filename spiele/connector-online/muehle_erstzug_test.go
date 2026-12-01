package main

// Regressionstest: Beim Wechsel von der Setz- in die Zugphase kann der erste
// Spieler schon blockiert sein (acht eigene Steine, alle Nachbarpunkte
// besetzt). Vorher stand er dann ohne erlaubten Zug da – weder Mensch noch Bot
// kamen weiter. Die Partie muss stattdessen entschieden sein.

import (
	"math/rand"
	"testing"
)

func TestMuehleBlockierterErsterZug(t *testing.T) {
	rnd := rand.New(rand.NewSource(7))
	for versuch := 0; versuch < 20000; versuch++ {
		felder := rnd.Perm(24)
		state := make([]string, 24)
		for i := 0; i < 8; i++ {
			state[felder[i]] = "red"
		}
		for i := 8; i < 16; i++ {
			state[felder[i]] = "blue"
		}

		g := muehleNewGame("mensch", "Anna", botID(1), testBotName(1), "M1")
		g.Status, g.Phase = "active", "placing"
		g.PlacedRed, g.PlacedBlue = 9, 9
		g.State, g.Current = state, "red"
		if muehleHasMove(g, "blue") {
			continue
		}

		// Rot setzt den letzten Stein; Blau ist als Nächster blockiert.
		muehleAdvance(g, "red")
		if g.Status != "finished" || g.Winner != "red" {
			t.Fatalf("blockierter Erster Zug blieb offen: Status %q, Sieger %q", g.Status, g.Winner)
		}
		if !muehleHasMove(g, "blue") {
			t.Logf("Stellung nach %d Versuchen gefunden", versuch+1)
			return
		}
	}
	t.Fatal("keine blockierte Stellung gefunden")
}

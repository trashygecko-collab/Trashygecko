package main

// Ein privater Raum darf nach dem letzten Spieler nicht als Rest weiterleben:
// Partien, offene Tische, der automatische Partieplan und offene Einladungen
// hängen an ihm und müssen mit verschwinden. Der gemeinsame Raum bleibt.

import (
	"testing"
	"time"
)

func TestLetzterSpielerSchliesstRaumUndPlan(t *testing.T) {
	const code = "TG-PRIVAT-LEBENSZYKLUS"
	const ziel = "ziel-lebenszyklus"
	mu.Lock()
	rooms[code] = &Room{
		Code:       code,
		Privat:     true,
		Created:    time.Now(),
		LastActive: time.Now(),
		Players: map[string]Player{
			"anna-lz": {Name: "Anna", Token: "tok-a", Last: time.Now()},
			"ben-lz":  {Name: "Ben", Token: "tok-b", Last: time.Now()},
		},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
		Angebote: []*Angebot{{ID: "A1", Game: "kniffel", VonID: "anna-lz", VonName: "Anna"}},
	}
	autoPartien[code] = &autoPartie{Spiel: "kniffel", HostID: "anna-lz", Spieler: []string{"anna-lz", "ben-lz"}, SeiteGeladen: map[string]bool{}, Stand: "warten"}
	einladungen[ziel] = &Einladung{VonID: "anna-lz", ZielID: ziel, Raum: code, Stand: "angenommen"}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		delete(autoPartien, code)
		delete(einladungen, ziel)
		mu.Unlock()
	})

	// Beide schließen den Tab. Nach der Frist räumt cleanPlayers den Raum.
	for _, id := range []string{"anna-lz", "ben-lz"} {
		mu.Lock()
		p := rooms[code].Players[id]
		p.WegSeit = time.Now().Add(-abgangFrist - time.Second)
		p.Last = p.WegSeit.Add(-time.Second)
		rooms[code].Players[id] = p
		rooms[code].cleanPlayers()
		mu.Unlock()
	}

	mu.Lock()
	_, raumDa := rooms[code]
	_, planDa := autoPartien[code]
	_, einladungDa := einladungen[ziel]
	_, halleDa := rooms[mainRoomCode]
	mu.Unlock()

	if raumDa {
		t.Fatal("privater Raum lebt nach dem letzten Spieler weiter")
	}
	if planDa {
		t.Fatal("Partieplan lebt ohne Raum weiter")
	}
	if einladungDa {
		t.Fatal("Einladung zeigt auf einen geschlossenen Raum")
	}
	if mainRoomCode != "" && !halleDa {
		t.Fatal("der gemeinsame Raum wurde mitgeschlossen")
	}
}

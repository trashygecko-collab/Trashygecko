package main

import (
	"testing"
	"time"
)

// Eine Mensch-gegen-Bots-Partie darf nicht nach den normalen 150/180 Sekunden
// verschwinden. Genau das passierte, wenn das Handy kurz stumm blieb: Der
// einzige menschliche Sitz fiel aus dem Raum, und der Bot stand ohne Partie da.
func TestRisikoBotPartieUeberlebtKurzeStille(t *testing.T) {
	jetzt := time.Now()
	room := &Room{
		Code:     "TG-RBOT",
		Players:  map[string]Player{"anna": {Name: "Anna", Last: jetzt.Add(-4 * time.Minute)}},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
		Risiko: &RisikoSpiel{
			Status:  risikoStatusAktiv,
			Spieler: []RisikoSpieler{{ID: "anna", Name: "Anna"}, {ID: "bot-1", Name: "Bot", Bot: true}},
		},
	}

	room.cleanPlayers()

	if room.Risiko == nil {
		t.Fatal("Bot-Partie wurde nach vier Minuten Stille gelöscht")
	}
	if _, da := room.Players["anna"]; !da {
		t.Fatal("menschlicher Sitz wurde nach vier Minuten Stille entfernt")
	}
}

// Nach der sehr langen Schonfrist darf der normale Aufräumweg wieder greifen.
func TestRisikoBotPartieEndetNachSechsStunden(t *testing.T) {
	jetzt := time.Now()
	room := &Room{
		Code:     "TG-RBOT2",
		Players:  map[string]Player{"anna": {Name: "Anna", Last: jetzt.Add(-7 * time.Hour)}},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
		Risiko: &RisikoSpiel{
			Status:  risikoStatusAktiv,
			Spieler: []RisikoSpieler{{ID: "anna", Name: "Anna"}, {ID: "bot-1", Name: "Bot", Bot: true}},
		},
	}

	room.cleanPlayers()

	if room.Risiko != nil {
		t.Fatal("Bot-Partie blieb nach sieben Stunden Stille stehen")
	}
}

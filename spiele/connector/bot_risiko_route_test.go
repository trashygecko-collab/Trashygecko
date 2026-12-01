package main

/* Test für den Weg „Gegen Bots“ bei Risiko.

   Risiko hatte den Bot samt Takt schon (`botadd`, `risikoBotTreiben` im GET),
   aber der Knopf in der Spielauswahl schickt `action=bot`. Der legt jetzt in
   einem Aufruf die Lobby an, füllt die übrigen Plätze mit dem Computer und
   startet die Partie – über dieselbe Prüfung wie der normale Start.

   Geprüft wird: zwei Sitze, der Computer mit Namen aus der Liste und der
   gewünschten Stufe, 47 Gebiete verteilt, und der Abruf lässt ihn wirklich
   handeln (er setzt seine Startarmeen). */

import (
	"net/http"
	"testing"
)

func TestBotRisikoRoute(t *testing.T) {
	risikoApiRaum(t)
	code, antwort := risikoApiRuf(t, "TG-API", "anna", "bot",
		map[string]any{"anzahl": 2, "stufe": "schwer", "wesen": "ausgewogen", "pause": "schnell"})
	if code != http.StatusOK {
		t.Fatalf("action=bot: %d %v", code, antwort)
	}
	g := rooms["TG-API"].Risiko
	if g == nil || g.Status != risikoStatusAktiv {
		t.Fatalf("keine aktive Partie nach action=bot")
	}
	if len(g.Spieler) != 2 {
		t.Fatalf("%d Sitze, erwartet 2", len(g.Spieler))
	}
	if len(g.Gebiete) != 47 {
		t.Fatalf("%d Gebiete verteilt, erwartet 47", len(g.Gebiete))
	}
	bot := g.Spieler[1]
	if !bot.Bot || bot.Stufe != botSchwer {
		t.Fatalf("Sitz 1 ist kein schwerer Computer: %+v", bot)
	}
	if bot.Name == "" || bot.Name == "Computer" {
		t.Fatalf("Computer ohne Namen aus der Liste: %q", bot.Name)
	}
	// Der Mensch beginnt. Damit der Computer zieht, kommt er hier an die Reihe;
	// die Regel, dass nur der AmZug-Sitz handeln darf, bleibt unangetastet.
	g.AmZug = 1
	vorher := 0
	for _, geb := range g.Gebiete {
		if geb.Besitzer == 1 {
			vorher += geb.Armeen
		}
	}
	for i := 0; i < 6; i++ {
		risikoApiRuf(t, "TG-API", "anna", "", nil) // GET treibt den Bot
		if g.AmZug != 1 || g.Status != risikoStatusAktiv {
			break
		}
	}
	nachher := 0
	for _, geb := range g.Gebiete {
		if geb.Besitzer == 1 {
			nachher += geb.Armeen
		}
	}
	if nachher == vorher && g.AmZug == 1 && g.Status == risikoStatusAktiv {
		t.Fatalf("Computer hat nichts getan (Armeen %d vorher und nachher)", vorher)
	}
	t.Logf("Computer %q: Armeen %d → %d, AmZug %d, Phase %s, Status %s",
		bot.Name, vorher, nachher, g.AmZug, g.Phase, g.Status)
}

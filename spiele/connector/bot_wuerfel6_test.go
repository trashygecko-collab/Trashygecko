package main

/* Tests für die Bots der sechs Würfelspiele mit eigenem Servermodell.
   Kniffel und 10.000 spielen hier Bot gegen Bot bis zum Ende; geprüft wird,
   dass jede Kategorie genau einmal belegt wird, kein Zug hängt und die
   Punkte nach denselben Regeln entstehen. */

import (
	"testing"
)

func TestKniffelBotSpieltPartieZuEnde(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := &KniffelGame{Status: "active", BotStufe: stufe, Dice: make([]int, 5)}
		g.Players = []KniffelPlayer{
			kniffelNewPlayer("anna", "Anna", 0),
			kniffelNewPlayer(botID(1), testBotName(1), 1),
		}
		schritte := 0
		for g.Status == "active" {
			if schritte++; schritte > 500 {
				t.Fatalf("%s: kein Ende nach %d Zügen", stufe, schritte)
			}
			sitz := g.Current
			if !kniffelBotZug(g, sitz) {
				t.Fatalf("%s: Bot findet bei Sitz %d keinen Zug", stufe, sitz)
			}
			if g.Rolls > 3 {
				t.Fatalf("%s: vier Würfe in einem Zug", stufe)
			}
		}
		if g.Winner == "" {
			t.Fatalf("%s: Sieger fehlt", stufe)
		}
		for _, p := range g.Players {
			if len(p.Scores) != len(kniffelCategories) {
				t.Fatalf("%s: %s hat %d statt %d Kategorien", stufe, p.Name, len(p.Scores), len(kniffelCategories))
			}
			if kniffelRemaining(p) != 0 {
				t.Fatalf("%s: %s hat noch offene Felder", stufe, p.Name)
			}
		}
	}
}

func TestZehnTausendBotSpieltPartieZuEnde(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := &ZehnTausendGame{Status: "active", BotStufe: stufe}
		ztNeuerZug(g)
		g.Players = []ZTPlayer{
			ztNewPlayer("anna", "Anna", 0),
			ztNewPlayer(botID(1), testBotName(1), 1),
		}
		schritte := 0
		for g.Status == "active" {
			if schritte++; schritte > 20000 {
				t.Fatalf("%s: kein Ende nach %d Zügen", stufe, schritte)
			}
			if !ztBotZug(g, g.Current) {
				t.Fatalf("%s: Bot findet keinen Zug", stufe)
			}
		}
		if g.Winner == "" {
			t.Fatalf("%s: Sieger fehlt", stufe)
		}
		if g.Players[0].Punkte < ztZiel && g.Players[1].Punkte < ztZiel {
			t.Fatalf("%s: niemand hat 10.000 erreicht", stufe)
		}
	}
}

// Der Weg durch die echte Route: Raum, Bot eröffnen, Mensch spielt seine Züge,
// der Bot zieht über den Abruf (BotFrist wird für den Test übersprungen).
func zahlWert(v any) float64 {
	f, _ := v.(float64)
	return f
}

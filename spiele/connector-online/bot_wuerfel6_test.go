package main

/* Tests für die Bots der sechs Würfelspiele mit eigenem Servermodell.
   Kniffel und 10.000 spielen hier Bot gegen Bot bis zum Ende; geprüft wird,
   dass jede Kategorie genau einmal belegt wird, kein Zug hängt und die
   Punkte nach denselben Regeln entstehen. */

import (
	"net/http"
	"testing"
	"time"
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
func TestBotUeberRouteKniffelUndZehntausend(t *testing.T) {
	faelle := []struct {
		api, name string
	}{
		{"kniffel", "Kniffel"},
		{"zehntausend", "10.000"},
	}
	for _, f := range faelle {
		f := f
		t.Run(f.name, func(t *testing.T) {
			code, ids := mpRaum(t, "bot"+f.api, 1)
			if nr, text := mpAktion(t, f.api, code, "bot", ids[0], map[string]any{"stufe": botSchwer}); nr != 200 {
				t.Fatalf("Bot eröffnen: %d %.200s", nr, text)
			}
			botZuege := 0
			for schritt := 0; schritt < 5000; schritt++ {
				stand := mpStandRoh(t, f.api, code, ids[0])
				if stand["status"] == "finished" {
					break
				}
				aktuell := int(zahlWert(stand["current"]))
				if aktuell == 0 {
					aktion := map[string]any{}
					switch f.api {
					case "kniffel":
						rolls := int(zahlWert(stand["rolls"]))
						if rolls < 3 {
							mpAktion(t, f.api, code, "roll", ids[0], map[string]any{
								"kept": []bool{false, false, false, false, false},
							})
						} else {
							mpAktion(t, f.api, code, "score", ids[0], map[string]any{"category": ""})
						}
					case "zehntausend":
						wuerfe := int(zahlWert(stand["wuerfe"]))
						zug := int(zahlWert(stand["zugPunkte"]))
						if wuerfe == 0 {
							mpAktion(t, f.api, code, "roll", ids[0], aktion)
						} else if zug >= ztEinstieg {
							mpAktion(t, f.api, code, "sichern", ids[0], aktion)
						} else {
							mpAktion(t, f.api, code, "weiter", ids[0], aktion)
						}
					}
					continue
				}
				// Bot: Denkpause überspringen, dann den Abruf auslösen.
				mu.Lock()
				switch f.api {
				case "kniffel":
					if room := rooms[code]; room != nil && room.Kniffel != nil {
						room.Kniffel.BotFrist = time.Now().Add(-time.Second)
					}
				case "zehntausend":
					if room := rooms[code]; room != nil && room.ZehnTausend != nil {
						room.ZehnTausend.BotFrist = time.Now().Add(-time.Second)
					}
				}
				mu.Unlock()
				botZuege++
				mpRuf(t, http.MethodGet, "/api/"+f.api+"?room="+code+"&id="+ids[0], nil)
			}
			stand := mpStandRoh(t, f.api, code, ids[0])
			if stand["status"] != "finished" {
				t.Fatalf("%s: Partie endet nicht (Bot-Züge %d)", f.name, botZuege)
			}
			if botZuege == 0 {
				t.Fatalf("%s: der Bot hat nie gezogen", f.name)
			}
			// Der Bot muss gepunktet haben, nicht nur herumgesessen.
			if f.api == "zehntausend" {
				spieler, _ := stand["players"].([]any)
				botPunkte := 0
				for _, p := range spieler {
					m, _ := p.(map[string]any)
					if m["id"] == botID(1) {
						botPunkte = int(zahlWert(m["punkte"]))
					}
				}
				if botPunkte == 0 {
					t.Fatalf("%s: Bot hat keine Punkte gesichert", f.name)
				}
			} else {
				spieler, _ := stand["players"].([]any)
				botFelder := 0
				for _, p := range spieler {
					m, _ := p.(map[string]any)
					if m["id"] != botID(1) {
						continue
					}
					if scores, ok := m["scores"].(map[string]any); ok {
						for _, v := range scores {
							if v != nil {
								botFelder++
							}
						}
					}
				}
				if botFelder != len(kniffelCategories) {
					t.Fatalf("%s: Bot hat %d statt %d Felder belegt", f.name, botFelder, len(kniffelCategories))
				}
			}
		})
	}
}

func zahlWert(v any) float64 {
	f, _ := v.(float64)
	return f
}

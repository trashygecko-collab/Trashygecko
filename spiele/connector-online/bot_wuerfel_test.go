package main

/* Tests für den Würfelbot.

   Er spielt alle 18 Würfelspiele durch – je einmal in jeder Stufe. Der Mensch
   am Tisch zieht dabei mit derselben Auswahl wie in wuerfel_test.go (aus
   sicht(z)), der Bot über wuerfelBotTreiben. Geprüft wird, dass beide
   regelgerecht ziehen, dass der Bot wirklich dran kommt und dass jede Partie
   ein Ergebnis hat. */

import (
	"encoding/json"
	"testing"
	"time"
)

func wuerfelBotPartie(t *testing.T, spiel, stufe string) *wuerfelPartie {
	t.Helper()
	reg, err := wuerfelRegelnHolen(spiel)
	if err != nil {
		t.Fatalf("%s: Regeln nicht ladbar: %v", spiel, err)
	}
	p := &wuerfelPartie{
		ID:       "bot-" + spiel,
		Spiel:    spiel,
		Host:     "anna",
		Sitze:    []wuerfelSitz{{ID: "anna", Name: "Anna"}, {ID: botID(1), Name: testBotName(1)}},
		Status:   "invited",
		reg:      reg,
		BotID:    botID(1),
		BotStufe: botStufe(stufe),
	}
	if err := p.starten(nil); err != nil {
		t.Fatalf("%s: Start: %v", spiel, err)
	}
	return p
}

func TestWuerfelbotSpieltAlleWuerfelspiele(t *testing.T) {
	for _, spiel := range wuerfelKatalog {
		spiel := spiel
		t.Run(spiel, func(t *testing.T) {
			for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
				p := wuerfelBotPartie(t, spiel, stufe)
				schritte, botZuege := 0, 0
				for p.Status == "active" {
					if schritte > 4000 {
						t.Fatalf("%s/%s: kein Ende nach %d Zügen", spiel, stufe, schritte)
					}
					schritte++
					sitz := p.dran()
					if sitz < 0 || sitz >= len(p.Sitze) {
						t.Fatalf("%s/%s: Zug bei Sitz %d von %d", spiel, stufe, sitz, len(p.Sitze))
					}
					if p.Sitze[sitz].ID == p.BotID {
						weiter := false
						// Die Denkpause überspringen: Erst der Aufruf setzt
						// sie, der nächste mit späterer Uhrzeit zieht.
						for i := 0; i < 20 && p.Status == "active" && !weiter; i++ {
							weiter = wuerfelBotTreiben(p, time.Now().Add(time.Duration(i+2)*time.Second))
						}
						if !weiter && p.Status == "active" {
							t.Fatalf("%s/%s: Bot findet keinen Zug", spiel, stufe)
						}
						botZuege++
						continue
					}
					art, daten, ok := wuerfelBotZug(p.sichtWerte(), botMittel)
					if !ok {
						t.Fatalf("%s/%s: Mensch hat keinen Zug", spiel, stufe)
					}
					erfolg, err := p.aktion(art, daten)
					if err != nil || !erfolg {
						t.Fatalf("%s/%s: menschlicher Zug %q scheiterte (%v)", spiel, stufe, art, err)
					}
				}
				if p.Ende == "" {
					t.Fatalf("%s/%s: Ende ohne Ergebnis", spiel, stufe)
				}
				if botZuege == 0 {
					t.Fatalf("%s/%s: der Bot kam nie dran", spiel, stufe)
				}
			}
		})
	}
}

// Über die echte Route: action=bot setzt Mensch und Bot an einen Tisch, die
// Runde läuft sofort, und der Bot zieht beim Abruf von selbst.
func TestWuerfelbotUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "wuerfelpoker", 1)

	nr, text := wuerfelRuf(t, code, ids[0], "bot", map[string]any{"stufe": "schwer", "spiel": "wuerfelpoker"})
	if nr != 200 {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	stand := wuerfelStand(t, code, ids[0])
	if stand["status"] != "active" {
		t.Fatalf("nach action=bot: Status %v", stand["status"])
	}
	spieler, _ := stand["spieler"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("nach action=bot: %d Mitspieler", len(spieler))
	}
	botDa := false
	for _, s := range spieler {
		if m, _ := s.(map[string]any); m["id"] == botID(1) {
			botDa = true
		}
	}
	if !botDa {
		t.Fatalf("der Bot sitzt nicht am Tisch: %v", spieler)
	}

	// Bis zu 20 s: Mensch zieht, der Bot antwortet beim nächsten Abruf.
	botZuege := 0
	vorher := ""
	for i := 0; i < 200; i++ {
		stand = wuerfelStand(t, code, ids[0])
		if stand["status"] == "finished" {
			break
		}
		zustand, _ := json.Marshal(stand["zustand"])
		dranID, _ := stand["dranId"].(string)
		if dranID == botID(1) {
			time.Sleep(120 * time.Millisecond)
			weiter := wuerfelStand(t, code, ids[0])
			neu, _ := json.Marshal(weiter["zustand"])
			if string(neu) != string(zustand) {
				botZuege++
			}
			continue
		}
		if string(zustand) == vorher {
			time.Sleep(50 * time.Millisecond)
			continue
		}
		vorher = string(zustand)
		art, daten, ok := wuerfelZug(alsDaten(stand["sicht"]))
		if !ok {
			t.Fatalf("kein menschlicher Zug möglich: %v", stand["sicht"])
		}
		if nr, text := wuerfelRuf(t, code, ids[0], "aktion", map[string]any{"art": art, "daten": daten}); nr != 200 {
			t.Fatalf("menschlicher Zug %q: %d %.200s", art, nr, text)
		}
	}
	if botZuege == 0 {
		t.Fatal("der Bot hat über die Route nie gezogen")
	}

	// Ein unbekanntes Spiel wird abgewiesen, bevor ein Tisch entsteht.
	code2, ids2 := mpRaum(t, "wuerfelpoker-neu", 1)
	if nr, _ := wuerfelRuf(t, code2, ids2[0], "bot", map[string]any{"spiel": "gibtsnicht"}); nr != 400 {
		t.Fatalf("unbekanntes Spiel: %d statt 400", nr)
	}
}

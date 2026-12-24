package main

// Prüft die 18 Würfelspiele als gemeinsame Runde über die echten Routen:
//
//	Runde anbieten → mitspielen → starten → Zug für Zug bis zum Ende
//
// Gezogen wird dabei wie im Browser: Die Aktion kommt aus der Sicht, die das
// Regelmodul anbietet (Knopf, Auswahl, wählbarer Würfel). Damit ist belegt,
// dass der Server dieselben Regeln ausführt wie die lokale Seite – auch die
// Würfel fallen dort, nicht im Browser.

import (
	"encoding/json"
	"net/http"
	"reflect"
	"testing"
)

func wuerfelRuf(t *testing.T, code, id, aktion string, felder map[string]any) (int, map[string]any) {
	t.Helper()
	koerper := map[string]any{"room": code, "id": id}
	for k, v := range felder {
		koerper[k] = v
	}
	nr, text := mpRuf(t, http.MethodPost, "/api/wuerfel?room="+code+"&action="+aktion, koerper)
	var antwort map[string]any
	if text != "" {
		_ = json.Unmarshal([]byte(text), &antwort)
	}
	return nr, antwort
}

func wuerfelStand(t *testing.T, code, id string) map[string]any {
	t.Helper()
	nr, text := mpRuf(t, http.MethodGet, "/api/wuerfel?room="+code+"&id="+id, nil)
	if nr != 200 {
		t.Fatalf("Stand von %s: %d %.200s", id, nr, text)
	}
	var antwort map[string]any
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatalf("Stand ist kein JSON: %.200s", text)
	}
	spiel, _ := antwort["game"].(map[string]any)
	return spiel
}

func alsDaten(v any) map[string]any {
	if m, ok := v.(map[string]any); ok {
		return m
	}
	return nil
}

// wuerfelZug liest aus der Sicht, was der Spieler am Zug tun kann.
func wuerfelZug(sicht map[string]any) (string, map[string]any, bool) {
	knopf := func(v any) (string, map[string]any, bool) {
		k, ok := v.(map[string]any)
		if !ok {
			return "", nil, false
		}
		if an, gesetzt := k["an"].(bool); gesetzt && !an {
			return "", nil, false
		}
		art, _ := k["art"].(string)
		if art == "" {
			return "", nil, false
		}
		return art, alsDaten(k["daten"]), true
	}
	// Zuerst der zweite Knopf: Er beendet in den meisten Spielen den Zug
	// („Halten“, „Blatt werten“). Damit kommt jede Partie sicher voran, ohne
	// dass die Prüfung die Regel des jeweiligen Spiels kennen muss.
	if art, daten, ok := knopf(sicht["knopf2"]); ok {
		return art, daten, true
	}
	if art, daten, ok := knopf(sicht["knopf"]); ok {
		return art, daten, true
	}
	if liste, ok := sicht["auswahl"].([]any); ok && len(liste) > 0 {
		if art, daten, ok := knopf(liste[0]); ok {
			return art, daten, true
		}
	}
	if wuerfel, ok := sicht["wuerfel"].([]any); ok {
		for i, w := range wuerfel {
			wm, ok := w.(map[string]any)
			if !ok {
				continue
			}
			if wa, _ := wm["waehlbar"].(bool); wa {
				return "wuerfel", map[string]any{"index": i}, true
			}
		}
	}
	return "", nil, false
}

func TestWuerfelKatalogAusRegister(t *testing.T) {
	bisher := []string{
		"der-turm",
		"eins-bis-sechzehn", "fenster",
		"rentmeister",
		"streichhoelzer", "teure-sieben", "unter-oder-ueber", "wuerfelpoker",
	}
	liste, err := vertraege()
	if err != nil {
		t.Fatalf("Verträge nicht lesbar: %v", err)
	}
	var ausRegister []string
	for _, v := range liste {
		if v.API == "wuerfel" {
			ausRegister = append(ausRegister, v.ID)
		}
	}
	if !reflect.DeepEqual(ausRegister, bisher) {
		t.Fatalf("Register-Würfelspiele: %v, erwartet %v", ausRegister, bisher)
	}
	if got := wuerfelKatalog(); !reflect.DeepEqual(got, bisher) {
		t.Fatalf("wuerfelKatalog: %v, erwartet %v", got, bisher)
	}
	for _, id := range []string{"schach", "gibtsnicht"} {
		if wuerfelBekannt(id) {
			t.Fatalf("%s ist kein Würfelspiel, wurde aber erkannt", id)
		}
	}
}

func TestWuerfelspieleVonAnfangBisEnde(t *testing.T) {
	for _, spiel := range wuerfelKatalog() {
		spiel := spiel
		t.Run(spiel, func(t *testing.T) {
			code, ids := mpRaum(t, spiel, 2)

			// 1. Der Gastgeber bietet die Runde an – dabei entsteht der Tisch.
			if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
				map[string]any{"id": ids[0], "action": "bieten", "game": spiel}); nr != 204 {
				t.Fatalf("anbieten: %d %.200s", nr, text)
			}
			erster := wuerfelStand(t, code, ids[0])
			if erster["status"] != "invited" {
				t.Fatalf("nach dem Anbieten: Status %v", erster["status"])
			}
			if kennung, _ := erster["id"].(string); kennung == "" {
				t.Fatalf("Runde ohne Kennung: %v", erster)
			}

			// 2. Der Zweite tritt bei.
			if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
				map[string]any{"id": ids[1], "action": "annehmen", "game": spiel}); nr != 204 {
				t.Fatalf("beitreten: %d %.200s", nr, text)
			}
			if s := wuerfelStand(t, code, ids[1]); len(s["spieler"].([]any)) != 2 {
				t.Fatalf("nach dem Beitritt: %v", s["spieler"])
			}

			// 3. Nur der Gastgeber startet.
			if nr, text := wuerfelRuf(t, code, ids[1], "start", nil); nr != http.StatusForbidden {
				t.Fatalf("Start durch den Gast: %d %.200s", nr, text)
			}
			if nr, text := wuerfelRuf(t, code, ids[0], "start", nil); nr != 200 {
				t.Fatalf("starten: %d %.200s", nr, text)
			}

			// 4. Bis zum Ende spielen, immer der Spieler, der am Zug ist.
			schritte := 0
			for {
				stand := wuerfelStand(t, code, ids[0])
				if stand["status"] == "finished" {
					break
				}
				spieler := stand["spieler"].([]any)
				dran := int(stand["dran"].(float64))
				if dran < 0 || dran >= len(spieler) {
					t.Fatalf("Zug bei Spieler %d von %d", dran, len(spieler))
				}
				wer := spieler[dran].(map[string]any)["id"].(string)
				sicht := alsDaten(stand["sicht"])
				if sicht == nil {
					t.Fatalf("keine Sicht im Stand: %v", stand)
				}
				art, daten, ok := wuerfelZug(sicht)
				if !ok {
					t.Fatalf("nach %d Zügen kein Zug möglich: %v", schritte, sicht)
				}

				// Ein fremder Spieler darf für niemanden ziehen.
				if schritte == 0 {
					anderer := ids[0]
					if anderer == wer {
						anderer = ids[1]
					}
					if nr, text := wuerfelRuf(t, code, anderer, "aktion",
						map[string]any{"art": art, "daten": daten}); nr != http.StatusConflict {
						t.Fatalf("fremder Zug: %d statt 409 (%.100s)", nr, text)
					}
				}

				if nr, text := wuerfelRuf(t, code, wer, "aktion",
					map[string]any{"art": art, "daten": daten}); nr != 200 {
					t.Fatalf("Zug %q von %s nach %d Zügen: %d %.200s", art, wer, schritte, nr, text)
				}
				schritte++
				// Partien mit langem Schwanz gibt es; 600 war zu knapp.
				if schritte > 2000 {
					t.Fatalf("kein Ende nach %d Zügen", schritte)
				}
			}

			// 5. Am Ende steht ein Ergebnis, und beide sehen dasselbe.
			a := wuerfelStand(t, code, ids[0])
			b := wuerfelStand(t, code, ids[1])
			if a["ende"] == nil || a["ende"] == "" {
				t.Fatalf("Ende ohne Ergebnis: %v", a)
			}
			aZustand, _ := json.Marshal(a["zustand"])
			bZustand, _ := json.Marshal(b["zustand"])
			if string(aZustand) != string(bZustand) {
				t.Fatalf("Stände unterscheiden sich:\n%s\n%s", aZustand, bZustand)
			}
			t.Logf("%d Züge, Ergebnis: %v", schritte, a["ende"])
		})
	}
}

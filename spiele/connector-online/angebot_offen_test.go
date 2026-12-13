package main

// Das Angebot einer Runde stand bisher so lange im Raum, bis die Halle es
// selbst zurückzog. Wer die Partie auf der Spielseite startete, ließ es
// stehen. Jetzt entscheidet der Server beim Abruf: offen ist nur, was noch in
// der Lobby hängt.
//
// Der Test geht für jedes Tischspiel den echten Weg: anbieten, abrufen,
// beitreten, bereit melden, starten – und danach muss der Abruf leer sein.

import (
	"encoding/json"
	"net/http"
	"testing"
)

// angebotLesen holt die Liste der offenen Tische und gibt den ersten zurück.
// Der Abruf hat genau eine Form – die Liste; leer heißt: nichts offen.
func angebotLesen(t *testing.T, code string) *Angebot {
	t.Helper()
	nr, text := mpRuf(t, http.MethodGet, "/api/angebot?room="+code, nil)
	if nr != 200 {
		t.Fatalf("Angebot abrufen: %d %.200s", nr, text)
	}
	var liste []Angebot
	if err := json.Unmarshal([]byte(text), &liste); err != nil {
		t.Fatalf("Angebotsliste ist kein JSON: %.200s", text)
	}
	if len(liste) == 0 {
		return nil
	}
	return &liste[0]
}

func TestAngebotEndetMitDemStartDerRunde(t *testing.T) {
	r := registerLesen(t)
	gestartet := 0
	for _, s := range r.Spiele {
		s := s
		if s.Art != "tisch" {
			continue
		}
		t.Run(s.ID, func(t *testing.T) {
			anzahl := s.Min
			if anzahl < 2 {
				anzahl = 2
			}
			code, ids := mpRaum(t, s.ID, anzahl)

			// 1. Anbieten: die Halle legt das Angebot an, der Tisch entsteht.
			if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
				map[string]any{"id": ids[0], "action": "bieten", "game": s.ID,
					"anzahl": anzahl}); nr != 204 {
				t.Fatalf("anbieten: %d %.200s", nr, text)
			}

			// 2. Solange die Lobby offen ist, ist das Angebot da.
			if a := angebotLesen(t, code); a == nil || a.Game != s.ID {
				t.Fatalf("Angebot fehlt in der Lobby: %#v", a)
			}

			// 3. Alle treten bei und starten die Runde.
			for _, id := range ids[1:] {
				if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
					map[string]any{"id": id, "action": "annehmen", "game": s.ID}); nr != 204 {
					t.Fatalf("beitreten %s: %d %.200s", id, nr, text)
				}
			}
			mpStarten(t, s, code, ids)

			// 4. Läuft die Runde, darf der Abruf kein Angebot mehr liefern –
			//    auch wenn niemand es zurückgezogen hat.
			stand := mpStandRoh(t, s.API, code, ids[0])
			status, _ := stand["status"].(string)
			if status == "" || status == "invited" {
				t.Fatalf("Runde läuft nach dem Start nicht (Status %q)", status)
			}
			if a := angebotLesen(t, code); a != nil {
				t.Fatalf("Angebot %q steht noch, obwohl die Runde läuft (%q)", a.Game, status)
			}
			// Zweiter Abruf: das Angebot bleibt weg (nichts wird neu gesetzt).
			if a := angebotLesen(t, code); a != nil {
				t.Fatalf("Angebot taucht beim zweiten Abruf wieder auf: %#v", a)
			}
			gestartet++
		})
	}
	t.Logf("%d Tischspiele gestartet und geprüft", gestartet)
}

// Ein Angebot, das gar keine Runde mehr hat, ist ebenfalls erledigt – sonst
// stünde im Raum ein Knopf, der nirgends hinführt.
func TestAngebotOhneRundeVerschwindet(t *testing.T) {
	code, ids := mpRaum(t, "angebotohnerunde", 2)
	mu.Lock()
	rooms[code].Angebote = []*Angebot{{ID: "A1", Game: "kniffel", GameName: "Kniffel", VonID: ids[0], VonName: "Anna"}}
	mu.Unlock()
	if a := angebotLesen(t, code); a != nil {
		t.Fatalf("Angebot ohne Runde bleibt stehen: %#v", a)
	}
}

// Ein zweiter Klick auf "Online spielen" beim eigenen offenen Tisch darf die
// schon eröffnete Runde nicht mit 409 abweisen. Er öffnet sie nur: Der Tisch
// bleibt in der Lobby, das Spiel bleibt dasselbe. Sonst wäre nach einer
// privaten Runde der Rückweg in die Halle ein toter Klick – und die nächste
// Einladung hätte kein Spiel mehr, dem man beitreten kann.
func TestEigenesAngebotErneutBietenOeffnetDieRunde(t *testing.T) {
	code, ids := mpRaum(t, "kniffel", 1)
	bieten := func() {
		t.Helper()
		if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
			map[string]any{"id": ids[0], "action": "bieten", "game": "kniffel"}); nr != http.StatusNoContent {
			t.Fatalf("anbieten: %d %.200s", nr, text)
		}
	}
	bieten()
	erste := angebotLesen(t, code)
	if erste == nil || erste.Game != "kniffel" {
		t.Fatalf("erster Tisch fehlt: %#v", erste)
	}
	bieten()
	zweite := angebotLesen(t, code)
	if zweite == nil || zweite.ID != erste.ID {
		t.Fatalf("Tisch wurde beim zweiten Klick ersetzt oder entfernt: %#v", zweite)
	}
	mu.Lock()
	spiel := rooms[code].Kniffel
	mu.Unlock()
	if spiel == nil || spiel.Status != "invited" || len(spiel.Players) != 1 {
		t.Fatalf("Runde wurde neu eröffnet statt geöffnet: %#v", spiel)
	}
}

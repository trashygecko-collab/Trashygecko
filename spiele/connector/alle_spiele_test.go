package main

// Spielt für jedes Spiel der zentralen Spieleverwaltung den Weg durch, den
// Spieler im Connector gehen:
//
//	Raum anlegen → Runde anbieten → alle anderen treten bei → Stände holen
//	→ ein Spieler fällt weg und kommt zurück → Stand ist unverändert
//
// Geprüft wird über die echten Routen (routes()), also mit Kennungsprüfung,
// so wie der Browser sie aufruft. Gespielt wird mit der kleinsten
// Spielerzahl, die das Spiel laut Verwaltung verlangt (bei den meisten zwei,
// bei Arschloch drei). Damit ist belegt: jedes als mehrspielerfähig gelistete
// Spiel eröffnet wirklich eine gemeinsame Partie und verteilt denselben Stand
// an alle.

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

var mpNamen = []string{"Anna", "Ben", "Carl", "Dora", "Emil", "Frida", "Gustav", "Hanna", "Ida"}

func mpRaum(t *testing.T, kennung string, anzahl int) (string, []string) {
	t.Helper()
	code := "MP" + strings.ToUpper(kennung)
	ids := []string{}
	spieler := map[string]Player{}
	for i := 0; i < anzahl; i++ {
		id := string(rune('a' + i))
		ids = append(ids, id)
		spieler[id] = Player{Name: mpNamen[i], Last: time.Now(), LastAction: time.Now()}
	}
	mu.Lock()
	rooms[code] = &Room{
		Code:     code,
		Created:  time.Now(),
		Players:  spieler,
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})
	return code, ids
}

func mpRuf(t *testing.T, methode, ziel string, koerper map[string]any) (int, string) {
	t.Helper()
	roh := ""
	if koerper != nil {
		b, _ := json.Marshal(koerper)
		roh = string(b)
	}
	req := httptest.NewRequest(methode, ziel, strings.NewReader(roh))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	routes().ServeHTTP(rec, req)
	return rec.Code, strings.TrimSpace(rec.Body.String())
}

// mpStand holt den Spielstand eines Spielers und gibt Status, Spielkennung und
// den rohen Stand zurück.
func mpStand(t *testing.T, api, code, id string) (string, string, map[string]any) {
	t.Helper()
	// Das Token gehört zum Platz (spiele/token.js hängt es an jede Adresse);
	// nach einem Wiedereintritt ist es neu, so wie im Browser.
	mu.Lock()
	token := ""
	if room := rooms[code]; room != nil {
		if p, ok := room.Players[id]; ok {
			token = p.Token
		}
	}
	mu.Unlock()
	ziel := "/api/" + api + "?room=" + code + "&id=" + id
	if token != "" {
		ziel += "&token=" + token
	}
	nr, text := mpRuf(t, http.MethodGet, ziel, nil)
	if nr != 200 {
		t.Fatalf("%s: Stand von %s nicht abrufbar (%d): %.200s", api, id, nr, text)
	}
	var antwort map[string]any
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatalf("%s: Antwort ist kein JSON: %.200s", api, text)
	}
	spiel, ok := antwort["game"].(map[string]any)
	if !ok {
		t.Fatalf("%s: Antwort ohne Spielstand: %.200s", api, text)
	}
	status, _ := spiel["status"].(string)
	kennung, _ := spiel["id"].(string)
	return status, kennung, spiel
}

func TestJedesAngeboteneSpielZuZweit(t *testing.T) {
	r := registerLesen(t)
	for _, s := range r.Spiele {
		s := s
		t.Run(s.ID, func(t *testing.T) {
			anzahl := s.Min
			if anzahl < 2 {
				anzahl = 2
			}
			code, ids := mpRaum(t, s.ID, anzahl)

			// 1. Der Gastgeber bietet die Runde an; bei Tischspielen entsteht
			//    sie damit schon.
			if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
				map[string]any{"id": ids[0], "action": "bieten", "game": s.ID}); nr != 204 {
				t.Fatalf("anbieten: %d %.200s", nr, text)
			}
			// 2. Alle anderen treten bei.
			for _, id := range ids[1:] {
				if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
					map[string]any{"id": id, "action": "annehmen", "game": s.ID}); nr != 204 {
					t.Fatalf("beitreten %s: %d %.200s", id, nr, text)
				}
			}

			// 3. Alle holen den Stand – er muss übereinstimmen.
			if s.ID == "malen" {
				// Gemeinsame Fläche: kein Spielstand, nur die Striche.
				for _, id := range ids {
					nr, text := mpRuf(t, http.MethodGet, "/api/malen?room="+code+"&id="+id, nil)
					if nr != 200 || !strings.Contains(text, "\"ok\":true") {
						t.Fatalf("Fläche für %s: %d %.200s", id, nr, text)
					}
				}
				// Ein echter Strich: danach muss er bei beiden auf der Fläche
				// liegen (die Farbe steht nur in diesem Strich).
				if nr, text := mpRuf(t, http.MethodPost, "/api/malen?room="+code+"&action=draw",
					map[string]any{"id": ids[0], "strokes": []any{map[string]any{
						"color": "#a8326e", "width": 2,
						"points": [][2]float64{{10, 10}, {20, 20}},
					}}}); nr != 200 {
					t.Fatalf("Strich zeichnen: %d %.200s", nr, text)
				}
				for _, id := range ids {
					nr, text := mpRuf(t, http.MethodGet, "/api/malen?room="+code+"&id="+id, nil)
					if nr != 200 || !strings.Contains(text, "a8326e") {
						t.Fatalf("Strich fehlt bei %s: %d %.200s", id, nr, text)
					}
				}
				return
			}
			status, kennung, spiel := mpStand(t, s.API, code, ids[0])
			if status == "" {
				t.Fatalf("Spiel ohne Status: %v", spiel)
			}
			if kennung == "" {
				t.Fatalf("Spiel ohne Kennung: %v", spiel)
			}
			for _, id := range ids[1:] {
				aStatus, aKennung, aSpiel := mpStand(t, s.API, code, id)
				if aStatus != status || aKennung != kennung {
					t.Fatalf("%s sieht %q/%q, %s sieht %q/%q", id, aKennung, aStatus, ids[0], kennung, status)
				}
				if n := spielerZahl(aSpiel); n > 0 && n != anzahl {
					t.Fatalf("%s: %d Spieler im Stand, erwartet %d", id, n, anzahl)
				}
			}
			if n := spielerZahl(spiel); n > 0 && n != anzahl {
				t.Fatalf("%d Spieler im Stand, erwartet %d", n, anzahl)
			}

			// 4. Verbindungsabbruch: der letzte Spieler verschwindet aus dem
			//    Raum und kommt über den Beitritt zurück. Die Partie darf das
			//    nicht verlieren.
			letzter := ids[len(ids)-1]
			mu.Lock()
			delete(rooms[code].Players, letzter)
			mu.Unlock()
			if nr, text := mpRuf(t, http.MethodPost, "/api/presence?room="+code,
				map[string]any{"room": code, "id": letzter, "name": mpNamen[len(ids)-1], "neu": true}); nr >= 300 {
				t.Fatalf("Wiedereintritt: %d %.200s", nr, text)
			}
			nStatus, nKennung, _ := mpStand(t, s.API, code, letzter)
			if nKennung != kennung || nStatus != status {
				t.Fatalf("nach dem Wiedereintritt: %q/%q statt %q/%q", nKennung, nStatus, kennung, status)
			}

			// 5. Auch der Gastgeber sieht danach dieselbe Partie.
			gStatus, gKennung, _ := mpStand(t, s.API, code, ids[0])
			if gKennung != kennung || gStatus != status {
				t.Fatalf("Stand des Gastgebers hat sich geändert: %q/%q statt %q/%q", gKennung, gStatus, kennung, status)
			}

			// 6. Echter Zug: bereit melden, starten, dann zieht einer und beide
			//    müssen denselben neuen Stand sehen (siehe spielzuege_test.go).
			mpStarten(t, s, code, ids)
			if s.API == "risiko" {
				// Risiko führt seine Züge seit Phase 2 über /api/risiko; die
				// Prüfungen dazu stehen in risiko_raum_test.go.
				t.Logf("risiko: Serverbetrieb, Zugprüfung in risiko_raum_test.go")
				return
			}
			if s.API == "airhockey" {
				// Echtzeit-Spiel: Schläger, Puck und Pause laufen zwischen zwei
				// Abfragen weiter; ein fester Sichtvergleich beider Spieler ist
				// deshalb nicht aussagekräftig. Geprüft in airhockey_test.go und
				// im Browsertest (test-online.mjs).
				t.Logf("airhockey: Echtzeit-Spiel, Zugprüfung in airhockey_test.go")
				return
			}
			if s.API == "arkanoid" {
				// Echtzeit-Koop: Der Gastgeber führt die Simulation, der Gast
				// zeichnet seinen Stand. Geprüft im Browsertest mit zwei
				// unabhängigen Sitzungen.
				t.Logf("arkanoid: Echtzeit-Koop, Zugprüfung im Browsertest")
				return
			}
			wer, aktion := mpZugPruefen(t, s, code, ids)
			if wer == "" || aktion == "" {
				t.Fatalf("Zug ohne Spieler oder Aktion")
			}
		})
	}
}

// spielerZahl zählt die Spieler in einem Stand, egal wie das Feld heißt.
func spielerZahl(spiel map[string]any) int {
	for _, feld := range []string{"players", "spieler", "seats"} {
		if liste, ok := spiel[feld].([]any); ok {
			return len(liste)
		}
	}
	return 0
}

func TestRegisterDecktAlleSpieleAb(t *testing.T) {
	r := registerLesen(t)
	if len(r.Spiele) != 93 {
		t.Errorf("%d Spiele in der Verwaltung, erwartet 93", len(r.Spiele))
	}
	for _, s := range r.Spiele {
		if s.API == "" {
			t.Errorf("%s hat keinen Endpunkt", s.ID)
		}
		if s.Pfad == "" {
			t.Errorf("%s hat keine Startseite", s.ID)
		}
		if s.Art != "tisch" && s.Art != "einladung" && s.Art != "gemeinsam" {
			t.Errorf("%s: unbekannte Art %q", s.ID, s.Art)
		}
	}
}

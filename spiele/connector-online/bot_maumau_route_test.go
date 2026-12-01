package main

/* Eine ganze Mau-Mau-Partie über die echte Route: Der Mensch zieht per HTTP,
   der Bot antwortet beim Abruf des Spielstands. Geprüft wird, dass die Partie
   über den Server zu Ende kommt und der Gewinner feststeht. */

import (
	"net/http"
	"testing"
	"time"
)

func TestBotMauMauRouteGanzePartie(t *testing.T) {
	if testing.Short() {
		t.Skip("volle Partie über die Route dauert zu lang für -short")
	}
	code, ids := mpRaum(t, "maumau", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/maumau?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "leicht"}); nr != 200 {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	frist := time.Now().Add(180 * time.Second)
	zuege := 0
	for i := 0; i < 900; i++ {
		status, _, stand := mpStand(t, "maumau", code, ids[0])
		if status == "finished" {
			sieger, _ := stand["winner"].(string)
			if sieger == "" {
				t.Fatalf("Partie beendet, aber kein Sieger")
			}
			t.Logf("Partie über die Route beendet nach %d Schritten, Sieger %s", zuege, sieger)
			return
		}
		if status != "active" {
			t.Fatalf("unerwarteter Status %q", status)
		}
		if time.Now().After(frist) {
			// Zustand mitschreiben: Ein stehender Bot ist sonst nicht zu deuten.
			handAnzahl := 0
			if h, ok := stand["hand"].([]any); ok {
				handAnzahl = len(h)
			}
			t.Fatalf("Partie kam nicht voran (%d Schritte, current %v, phase %v, pending %v, drawn %v, hand %d, deck %v)",
				zuege, stand["current"], stand["phase"], stand["pendingMau"], stand["drawn"],
				handAnzahl, stand["deck"])
		}
		pending, _ := stand["pendingMau"].(float64)
		if int(pending) == 0 {
			if nr, text := mpRuf(t, http.MethodPost, "/api/maumau?room="+code+"&action=mau",
				map[string]any{"id": ids[0]}); nr != 200 {
				t.Fatalf("MAU: %d %.200s", nr, text)
			}
			continue
		}
		current, _ := stand["current"].(float64)
		if int(current) != 0 {
			time.Sleep(120 * time.Millisecond)
			continue
		}
		phase, _ := stand["phase"].(string)
		hand, _ := stand["hand"].([]any)
		if phase == "chooseSuit" {
			zaehler := map[string]int{}
			for _, k := range hand {
				if m, _ := k.(map[string]any); m != nil {
					if s, _ := m["suit"].(string); s != "" {
						zaehler[s]++
					}
				}
			}
			farbe, best := maumauSuits[0], 0
			for _, f := range maumauSuits {
				if zaehler[f] > best {
					farbe, best = f, zaehler[f]
				}
			}
			if nr, text := mpRuf(t, http.MethodPost, "/api/maumau?room="+code+"&action=suit",
				map[string]any{"id": ids[0], "suit": farbe}); nr != 200 {
				t.Fatalf("Wunschfarbe: %d %.200s", nr, text)
			}
			zuege++
			continue
		}
		passend, _ := stand["playable"].([]any)
		gelegt := false
		for j, p := range passend {
			if ok, _ := p.(bool); !ok {
				continue
			}
			karte, _ := hand[j].(map[string]any)
			wert, _ := karte["value"].(string)
			if wert == "7" || wert == "8" || wert == "B" {
				continue
			}
			if nr, text := mpRuf(t, http.MethodPost, "/api/maumau?room="+code+"&action=play",
				map[string]any{"id": ids[0], "index": j}); nr != 200 {
				t.Fatalf("legen: %d %.200s", nr, text)
			}
			gelegt = true
			zuege++
			break
		}
		if gelegt {
			continue
		}
		if drawn, _ := stand["drawn"].(map[string]any); drawn != nil {
			if nr, text := mpRuf(t, http.MethodPost, "/api/maumau?room="+code+"&action=keep",
				map[string]any{"id": ids[0]}); nr != 200 {
				t.Fatalf("behalten: %d %.200s", nr, text)
			}
			zuege++
			continue
		}
		if nr, text := mpRuf(t, http.MethodPost, "/api/maumau?room="+code+"&action=draw",
			map[string]any{"id": ids[0]}); nr != 200 {
			t.Fatalf("ziehen: %d %.200s", nr, text)
		}
		zuege++
	}
	t.Fatal("Partie über die Route kam nicht zum Ende")
}

package main

/* Test für den Weg „Gegen Bots“ bei Cabo.

   Cabo hatte den Computer schon (action=solo), aber der Knopf in der
   Spielauswahl schickt action=bot. Beide Wege legen jetzt dieselbe Partie an:
   Mensch auf Platz 0, Computer auf Platz 1, beide bereit, die Runde läuft
   sofort. Geprüft wird, dass action=bot über die Route eine laufende Partie
   anlegt, dass der Computer einen Namen aus der Namensliste bekommt und dass
   der Abruf ihn wirklich weiterspielt. */

import (
	"net/http"
	"testing"
	"time"
)

func TestBotCaboRoute(t *testing.T) {
	code, ids := mpRaum(t, "cabo", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/cabo?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "leicht"}); nr != 200 {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	status, _, stand := mpStand(t, "cabo", code, ids[0])
	if status != "anschauen" && status != "active" {
		t.Fatalf("Status nach action=bot: %q", status)
	}
	spieler, _ := stand["spieler"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("%d Sitze, erwartet 2", len(spieler))
	}
	bot, _ := spieler[1].(map[string]any)
	if bot == nil {
		t.Fatalf("kein zweiter Sitz")
	}
	if isBot, _ := bot["bot"].(bool); !isBot {
		t.Fatalf("Sitz 1 ist kein Computer")
	}
	if name, _ := bot["name"].(string); name == "" || name == "Computer" {
		t.Fatalf("Computer ohne Namen aus der Liste: %q", name)
	}
	// Der Abruf treibt den Computer: er schaut sich seine zwei Karten an.
	frist := time.Now().Add(10 * time.Second)
	for time.Now().Before(frist) {
		_, _, stand = mpStand(t, "cabo", code, ids[0])
		spieler, _ = stand["spieler"].([]any)
		if len(spieler) == 2 {
			if m, _ := spieler[1].(map[string]any); m != nil {
				if g, _ := m["geschaut"].(float64); int(g) >= 2 {
					t.Logf("Computer hat sich %v Karten angeschaut, Status %v", g, stand["status"])
					return
				}
			}
		}
		time.Sleep(200 * time.Millisecond)
	}
	t.Fatalf("Computer hat in 10 s nicht angefangen zu spielen")
}

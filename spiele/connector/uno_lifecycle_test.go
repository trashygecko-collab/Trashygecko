package main

// Der Tisch muss nicht nur eröffnet werden können, sondern auch einen Bot
// aufnehmen, von jedem verlassen und vom Gastgeber wieder aufgelöst werden.
// Diese Tests gehen über dieselben Routen wie der Connector.

import (
	"encoding/json"
	"net/http"
	"testing"
)

func unoTestAntwort(t *testing.T, code, id string) map[string]any {
	t.Helper()
	nr, text := mpRuf(t, http.MethodGet, "/api/uno?room="+code+"&id="+id, nil)
	if nr != 200 {
		t.Fatalf("Stand nicht abrufbar: %d %.200s", nr, text)
	}
	var antwort map[string]any
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatalf("Antwort ist kein JSON: %.200s", text)
	}
	return antwort
}

func TestUnoTischNimmtBotAufUndStartet(t *testing.T) {
	code, ids := mpRaum(t, "uno-bot-tisch", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=create",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("create: %d %.200s", nr, text)
	}

	stand := unoTestAntwort(t, code, ids[0])["game"].(map[string]any)
	seats := stand["seats"].([]any)
	if len(seats) != 1 {
		t.Fatalf("nach create: %d Plätze", len(seats))
	}
	host := seats[0].(map[string]any)
	if ready, _ := host["ready"].(bool); !ready {
		t.Fatal("der Gastgeber ist nach dem Eröffnen nicht bereit")
	}

	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("bot: %d %.200s", nr, text)
	}
	stand = unoTestAntwort(t, code, ids[0])["game"].(map[string]any)
	seats = stand["seats"].([]any)
	if len(seats) != 2 {
		t.Fatalf("nach bot: %d Plätze", len(seats))
	}
	foundBot := false
	for _, s := range seats {
		if bot, _ := s.(map[string]any)["bot"].(bool); bot {
			foundBot = true
		}
	}
	if !foundBot {
		t.Fatal("der Bot ist nicht als Bot markiert")
	}

	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=start",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("start mit Bot: %d %.200s", nr, text)
	}
	stand = unoTestAntwort(t, code, ids[0])["game"].(map[string]any)
	if status, _ := stand["status"].(string); status != "active" {
		t.Fatalf("nach start: Status %q", status)
	}
}

func TestUnoTischVerlassenUndAufloesen(t *testing.T) {
	code, ids := mpRaum(t, "uno-verlassen", 2)
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=create",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("create: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=join",
		map[string]any{"id": ids[1]}); nr != 200 {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=ready",
		map[string]any{"id": ids[1]}); nr != 200 {
		t.Fatalf("ready: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=start",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("start: %d %.200s", nr, text)
	}

	// Der Gast geht: bei nur noch einem Spieler bleibt kein toter Tisch zurück.
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=leave",
		map[string]any{"id": ids[1]}); nr != 200 {
		t.Fatalf("leave: %d %.200s", nr, text)
	}
	antwort := unoTestAntwort(t, code, ids[0])
	if antwort["game"] != nil {
		t.Fatalf("nach leave bleibt ein Tisch übrig: %v", antwort["game"])
	}

	// Neu eröffnen und vom Gastgeber auflösen.
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=create",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("create 2: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=close",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("close: %d %.200s", nr, text)
	}
	antwort = unoTestAntwort(t, code, ids[0])
	if antwort["game"] != nil {
		t.Fatalf("nach close bleibt ein Tisch übrig: %v", antwort["game"])
	}
}

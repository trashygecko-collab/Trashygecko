package main

/* Mensch ärgere dich nicht hat seit dem 28.11.2026 einen Server-Bot. Der
   Standweg nimmt keine fertigen Browserstände mehr an; action=bot und
   action=botadd legen echte Computersitze an, die maen.go selbst spielt. */

import (
	"encoding/json"
	"net/http"
	"testing"
)

func TestMaenMitServerComputer(t *testing.T) {
	code, ids := mpRaum(t, "maenbotneu", 2)
	ziel := "/api/maensync?room=" + code + "&id=" + ids[0]

	nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "anzahl": 2, "stufe": "schwer"})
	if nr != http.StatusOK {
		t.Fatalf("action=bot: erwartet 200, bekommen %d %.200s", nr, text)
	}
	var antwort map[string]any
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatal(err)
	}
	spiel, _ := antwort["game"].(map[string]any)
	if spiel == nil {
		t.Fatal("action=bot: keine Partie")
	}
	sitze, _ := spiel["spieler"].([]any)
	if len(sitze) != 2 {
		t.Fatalf("action=bot: %d statt 2 Sitze", len(sitze))
	}
	stand, _ := spiel["stand"].(map[string]any)
	if stand == nil {
		t.Fatal("action=bot: Stand fehlt")
	}

	// Gegenprobe botadd: zwei Menschen plus ein Computer.
	code2, ids2 := mpRaum(t, "maenbotadd", 2)
	ziel2 := "/api/maensync?room=" + code2 + "&id=" + ids2[0]
	if nr, text := mpRuf(t, http.MethodPost, ziel2+"&action=create",
		map[string]any{"id": ids2[0], "anzahl": 3}); nr != http.StatusOK {
		t.Fatalf("create: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost,
		"/api/maensync?room="+code2+"&id="+ids2[1]+"&action=join",
		map[string]any{"id": ids2[1]}); nr != http.StatusOK {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, ziel2+"&action=botadd",
		map[string]any{"id": ids2[0], "stufe": "mittel"}); nr != http.StatusOK {
		t.Fatalf("botadd: %d %.200s", nr, text)
	}
	for _, id := range ids2 {
		if nr, text := mpRuf(t, http.MethodPost,
			"/api/maensync?room="+code2+"&id="+id+"&action=ready",
			map[string]any{"id": id}); nr != http.StatusOK {
			t.Fatalf("ready %s: %d %.200s", id, nr, text)
		}
	}
	if nr, text := mpRuf(t, http.MethodPost, ziel2+"&action=start",
		map[string]any{"id": ids2[0]}); nr != http.StatusOK {
		t.Fatalf("start: %d %.200s", nr, text)
	}
}

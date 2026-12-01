//go:build connector_uncommitted

// Diese Tests setzen die noch nicht committeten Spieländerungen aus D voraus.
// Nach deren Übernahme: go test -tags connector_uncommitted ./...

package main

import "testing"

// Beim ersten Wurf darf ein clientseitig gesetztes "halten" keine Nullwürfel
// einfrieren. Nach dem Wurf müssen alle fünf Würfel einen echten Wert haben.
func TestKniffelErsterWurfIgnoriertHalten(t *testing.T) {
	g := &KniffelGame{Dice: make([]int, 5)}
	kniffelWurf(g, []bool{true, true, true, true, true})
	if g.Rolls != 1 {
		t.Fatalf("Rolls = %d, erwartet 1", g.Rolls)
	}
	for i, wert := range g.Dice {
		if wert < 1 || wert > 6 {
			t.Fatalf("Würfel %d = %d, erwartet 1..6", i, wert)
		}
	}
}

// Der Server darf keine frei gesetzten Punkte übernehmen. Nur 0 ist als
// ausdrückliches Streichen erlaubt; alles andere muss die Route ablehnen.
func TestKniffelScoreLehntFreiePunkteAb(t *testing.T) {
	code, ids := mpRaum(t, "kniffelregel", 2)
	for _, aufruf := range []struct {
		aktion string
		id     string
		felder map[string]any
	}{
		{"create", ids[0], nil},
		{"join", ids[1], nil},
		{"ready", ids[0], nil},
		{"ready", ids[1], nil},
		{"start", ids[0], nil},
		{"roll", ids[0], map[string]any{"kept": []bool{false, false, false, false, false}}},
	} {
		if nr, text := mpAktion(t, "kniffel", code, aufruf.aktion, aufruf.id, aufruf.felder); nr != 200 {
			t.Fatalf("%s: %d %.200s", aufruf.aktion, nr, text)
		}
	}

	nr, text := mpAktion(t, "kniffel", code, "score", ids[0], map[string]any{
		"category": "ones",
		"value":    1000,
	})
	if nr != 400 {
		t.Fatalf("score mit freiem Wert: %d %.200s, erwartet 400", nr, text)
	}
	stand := mpStandRoh(t, "kniffel", code, ids[0])
	spieler, _ := stand["players"].([]any)
	if len(spieler) == 0 {
		t.Fatal("Spieler fehlen im Stand")
	}
	p, _ := spieler[0].(map[string]any)
	scores, _ := p["scores"].(map[string]any)
	if scores["ones"] != nil {
		t.Fatalf("ones wurde trotz abgelehntem Wert eingetragen: %v", scores["ones"])
	}
}

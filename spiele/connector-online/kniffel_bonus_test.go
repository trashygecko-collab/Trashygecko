package main

/* Der Kniffel-Zusatzbonus (09.12.2026).

   Die Spielseite rechnet den Bonus und schickt ihn mit. Der Server prüft nur
   die Hülle (0 bis 100) und schreibt ihn gut; die Regel selbst prüft er nicht
   mehr. */

import "testing"

// kniffelStandBonus liest den Zusatzbonus eines Sitzes aus dem Stand.
func kniffelStandBonus(t *testing.T, code, id string, sitz int) int {
	t.Helper()
	stand := mpStandRoh(t, "kniffel", code, id)
	spieler, _ := stand["players"].([]any)
	if sitz >= len(spieler) {
		t.Fatalf("Sitz %d fehlt im Stand (%d Spieler)", sitz, len(spieler))
	}
	p, _ := spieler[sitz].(map[string]any)
	zahl, _ := p["kniffelBonus"].(float64)
	return int(zahl)
}

// Der Bonus der Seite wird übernommen, nicht noch einmal dazugerechnet.
func TestKniffelBonusDerSeite(t *testing.T) {
	code, ids := mpRaum(t, "kniffelbonus", 2)
	kniffelRundeStarten(t, code, ids)
	kniffelRoll(t, code, ids[0])

	if nr, text := mpAktion(t, "kniffel", code, "score", ids[0], map[string]any{
		"category": "chance",
		"value":    30,
		"bonus":    100,
	}); nr != 200 {
		t.Fatalf("score mit Bonus: %d %.200s", nr, text)
	}
	if bonus := kniffelStandBonus(t, code, ids[0], 0); bonus != 100 {
		t.Fatalf("Bonus = %d, erwartet 100", bonus)
	}
	if punkte := kniffelStandPunkte(t, code, ids[0], 0, "chance"); punkte == nil || *punkte != 30 {
		t.Fatalf("chance = %v, erwartet 30", punkte)
	}
}

// Ein Bonus außerhalb 0..100 wird abgelehnt, der Eintrag bleibt offen.
func TestKniffelBonusGrenze(t *testing.T) {
	code, ids := mpRaum(t, "kniffelbonusgrenze", 2)
	kniffelRundeStarten(t, code, ids)
	kniffelRoll(t, code, ids[0])

	for _, bonus := range []int{150, -100} {
		nr, text := mpAktion(t, "kniffel", code, "score", ids[0], map[string]any{
			"category": "chance",
			"value":    30,
			"bonus":    bonus,
		})
		if nr != 400 {
			t.Fatalf("Bonus %d: %d %.200s, erwartet 400", bonus, nr, text)
		}
	}
	if punkte := kniffelStandPunkte(t, code, ids[0], 0, "chance"); punkte != nil {
		t.Fatalf("chance wurde trotz abgelehntem Bonus eingetragen: %d", *punkte)
	}
	if bonus := kniffelStandBonus(t, code, ids[0], 0); bonus != 0 {
		t.Fatalf("Bonus = %d, erwartet 0", bonus)
	}
}

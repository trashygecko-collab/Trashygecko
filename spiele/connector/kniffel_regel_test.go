// Diese Tests prüfen die aus D übernommenen Spieländerungen und den Punkteweg:
// Die Spielseite rechnet Wert, Bonus und Feldwahl, der Server prüft die Hülle.
// Sie laufen ohne Build-Tag mit go test ./...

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

// --- Helfer -------------------------------------------------------------

// kniffelRundeStarten legt eine Runde an und startet sie: zwei Spieler,
// bereit, Start. Danach ist Sitz 0 am Zug.
func kniffelRundeStarten(t *testing.T, code string, ids []string) {
	t.Helper()
	for _, a := range []struct {
		aktion string
		id     string
	}{
		{"create", ids[0]},
		{"join", ids[1]},
		{"ready", ids[0]},
		{"ready", ids[1]},
		{"start", ids[0]},
	} {
		if nr, text := mpAktion(t, "kniffel", code, a.aktion, a.id, nil); nr != 200 {
			t.Fatalf("%s: %d %.200s", a.aktion, nr, text)
		}
	}
}

// kniffelRoll würfelt alle fünf Würfel neu.
func kniffelRoll(t *testing.T, code, id string) {
	t.Helper()
	if nr, text := mpAktion(t, "kniffel", code, "roll", id, map[string]any{
		"kept": []bool{false, false, false, false, false},
	}); nr != 200 {
		t.Fatalf("roll: %d %.200s", nr, text)
	}
}

// kniffelScores liest das Punkteblatt eines Sitzes aus dem Stand.
func kniffelScores(t *testing.T, code, id string, sitz int) map[string]any {
	t.Helper()
	stand := mpStandRoh(t, "kniffel", code, id)
	spieler, _ := stand["players"].([]any)
	if sitz >= len(spieler) {
		t.Fatalf("Sitz %d fehlt im Stand (%d Spieler)", sitz, len(spieler))
	}
	p, _ := spieler[sitz].(map[string]any)
	scores, _ := p["scores"].(map[string]any)
	return scores
}

// kniffelStandPunkte nennt ein Feld. nil heißt: noch offen.
func kniffelStandPunkte(t *testing.T, code, id string, sitz int, feld string) *int {
	t.Helper()
	scores := kniffelScores(t, code, id, sitz)
	if scores[feld] == nil {
		return nil
	}
	zahl, _ := scores[feld].(float64)
	n := int(zahl)
	return &n
}

// --- Punktepfad ---------------------------------------------------------

// Jedes Feld hat eine eigene Grenze: knapp darüber und negativ wird
// abgelehnt, nichts eingetragen, der Höchstwert geht durch.
func TestKniffelScoreGrenzeJeFeld(t *testing.T) {
	code, ids := mpRaum(t, "kniffelgrenze", 2)
	kniffelRundeStarten(t, code, ids)
	kniffelRoll(t, code, ids[0])

	for _, fall := range []struct {
		feld string
		wert int
	}{
		{"chance", 31},
		{"kniffel", 51},
		{"ones", 6},
		{"chance", -1},
	} {
		nr, text := mpAktion(t, "kniffel", code, "score", ids[0], map[string]any{
			"category": fall.feld,
			"value":    fall.wert,
			"bonus":    0,
		})
		if nr != 400 {
			t.Fatalf("%s mit Wert %d: %d %.200s, erwartet 400", fall.feld, fall.wert, nr, text)
		}
	}
	if punkte := kniffelStandPunkte(t, code, ids[0], 0, "chance"); punkte != nil {
		t.Fatalf("chance wurde trotz abgelehntem Wert eingetragen: %d", *punkte)
	}

	if nr, text := mpAktion(t, "kniffel", code, "score", ids[0], map[string]any{
		"category": "chance",
		"value":    30,
		"bonus":    0,
	}); nr != 200 {
		t.Fatalf("chance mit Höchstwert: %d %.200s", nr, text)
	}
	if punkte := kniffelStandPunkte(t, code, ids[0], 0, "chance"); punkte == nil || *punkte != 30 {
		t.Fatalf("chance = %v, erwartet 30", punkte)
	}
}

// Die Punkte der Spielseite gelten: Der Server übernimmt die Zahl, solange
// sie im Feld liegt.
func TestKniffelScoreNimmtWertDerSeite(t *testing.T) {
	code, ids := mpRaum(t, "kniffelwert", 2)
	kniffelRundeStarten(t, code, ids)
	kniffelRoll(t, code, ids[0])

	if nr, text := mpAktion(t, "kniffel", code, "score", ids[0], map[string]any{
		"category": "chance",
		"value":    4,
		"bonus":    0,
	}); nr != 200 {
		t.Fatalf("score mit Wert der Seite: %d %.200s", nr, text)
	}
	if punkte := kniffelStandPunkte(t, code, ids[0], 0, "chance"); punkte == nil || *punkte != 4 {
		t.Fatalf("chance = %v, erwartet 4 (Zahl der Seite)", punkte)
	}
}

// Die Seite nennt das Feld. Ohne Kategorie wird der Eintrag abgelehnt, statt
// dass der Server eines errät.
func TestKniffelKategorieIstPflicht(t *testing.T) {
	code, ids := mpRaum(t, "kniffelkategorie", 2)
	kniffelRundeStarten(t, code, ids)
	kniffelRoll(t, code, ids[0])

	nr, text := mpAktion(t, "kniffel", code, "score", ids[0], map[string]any{
		"value": 9,
		"bonus": 0,
	})
	if nr != 400 {
		t.Fatalf("score ohne Kategorie: %d %.200s, erwartet 400", nr, text)
	}
	scores := kniffelScores(t, code, ids[0], 0)
	for _, c := range kniffelCategories {
		if scores[c] != nil {
			t.Fatalf("Feld %s wurde trotz fehlender Kategorie eingetragen", c)
		}
	}
}

// Ohne Wert oder Bonus wird abgelehnt: Beides muss die Seite mitschicken.
func TestKniffelScoreBrauchtWertUndBonus(t *testing.T) {
	code, ids := mpRaum(t, "kniffelpflicht", 2)
	kniffelRundeStarten(t, code, ids)
	kniffelRoll(t, code, ids[0])

	for _, felder := range []map[string]any{
		{"category": "chance", "bonus": 0},
		{"category": "chance", "value": 9},
	} {
		nr, text := mpAktion(t, "kniffel", code, "score", ids[0], felder)
		if nr != 400 {
			t.Fatalf("%v: %d %.200s, erwartet 400", felder, nr, text)
		}
	}
	if punkte := kniffelStandPunkte(t, code, ids[0], 0, "chance"); punkte != nil {
		t.Fatalf("chance wurde trotz fehlendem Wert eingetragen: %d", *punkte)
	}
}

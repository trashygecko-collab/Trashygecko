package main

import "testing"

func dameTestBrett(teile ...[4]any) [][]map[string]any {
	b := make([][]map[string]any, 8)
	for r := 0; r < 8; r++ {
		b[r] = make([]map[string]any, 8)
	}
	for _, t := range teile {
		r, c := t[0].(int), t[1].(int)
		b[r][c] = map[string]any{"color": t[2].(string), "king": t[3].(bool)}
	}
	return b
}

func dameTestZug(b [][]map[string]any, von [2]int, nach [2]int, schlag [][2]int) [][]map[string]any {
	nb := dameKopie(b)
	p := nb[von[0]][von[1]]
	nb[von[0]][von[1]] = nil
	for _, s := range schlag {
		nb[s[0]][s[1]] = nil
	}
	neu := map[string]any{"color": p["color"], "king": dameIsKing(p)}
	if !dameIsKing(p) && ((dameColor(p) == "red" && nach[0] == 0) || (dameColor(p) == "blue" && nach[0] == 7)) {
		neu["king"] = true
	}
	nb[nach[0]][nach[1]] = neu
	return nb
}

func TestDameKetteGueltig(t *testing.T) {
	vor := dameTestBrett(
		[4]any{5, 2, "red", false},
		[4]any{4, 3, "blue", false},
		[4]any{2, 5, "blue", false},
		[4]any{0, 0, "blue", false},
	)
	nach := dameTestZug(vor, [2]int{5, 2}, [2]int{1, 6}, [][2]int{{4, 3}, {2, 5}})
	// Nur der erste Sprung ist kein vollständiger Zug (Kette muss weitergehen).
	halb := dameTestZug(vor, [2]int{5, 2}, [2]int{3, 4}, [][2]int{{4, 3}})
	// Erfundene zusätzliche Figur entfernt.
	falsch := dameKopie(nach)
	falsch[0][0] = nil
	for _, variante := range []string{dameStandard, dameRueckwaerts} {
		if err := validateDameBoard(vor, nach, "red", variante); err != nil {
			t.Fatalf("%s: Doppelschlag wurde abgelehnt: %v", variante, err)
		}
		if err := validateDameBoard(vor, halb, "red", variante); err == nil {
			t.Fatalf("%s: halber Kettenzug wurde angenommen", variante)
		}
		if err := validateDameBoard(vor, falsch, "red", variante); err == nil {
			t.Fatalf("%s: erfundener Schlag wurde angenommen", variante)
		}
	}
}

func TestDameVariantenRegeln(t *testing.T) {
	// Rückwärtsschlag Rot: Standard verbietet ihn, Rückwärtsschlagen erlaubt ihn.
	rueck := dameTestBrett(
		[4]any{3, 2, "red", false},
		[4]any{4, 3, "blue", false},
		[4]any{0, 0, "blue", false},
	)
	nachRueck := dameTestZug(rueck, [2]int{3, 2}, [2]int{5, 4}, [][2]int{{4, 3}})
	if err := validateDameBoard(rueck, nachRueck, "red", dameStandard); err == nil {
		t.Fatal("Standard: roter Mann hat rückwärts geschlagen")
	}
	if err := validateDameBoard(rueck, nachRueck, "red", dameRueckwaerts); err != nil {
		t.Fatalf("Rückwärtsschlagen: roter Rückwärtsschlag abgelehnt: %v", err)
	}

	// Blau spiegelt: Rückwärtsschlag nur mit Rückwärtsschlagen.
	blauRueck := dameTestBrett(
		[4]any{4, 3, "blue", false},
		[4]any{3, 2, "red", false},
		[4]any{7, 7, "red", false},
	)
	nachBlau := dameTestZug(blauRueck, [2]int{4, 3}, [2]int{2, 1}, [][2]int{{3, 2}})
	if err := validateDameBoard(blauRueck, nachBlau, "blue", dameStandard); err == nil {
		t.Fatal("Standard: blauer Mann hat rückwärts geschlagen")
	}
	if err := validateDameBoard(blauRueck, nachBlau, "blue", dameRueckwaerts); err != nil {
		t.Fatalf("Rückwärtsschlagen: blauer Rückwärtsschlag abgelehnt: %v", err)
	}

	// Vorwärtsschlag gilt in beiden Varianten.
	vor := dameTestBrett(
		[4]any{4, 1, "red", false},
		[4]any{3, 2, "blue", false},
		[4]any{0, 7, "blue", false},
	)
	nachVor := dameTestZug(vor, [2]int{4, 1}, [2]int{2, 3}, [][2]int{{3, 2}})
	for _, variante := range []string{dameStandard, dameRueckwaerts} {
		if err := validateDameBoard(vor, nachVor, "red", variante); err != nil {
			t.Fatalf("%s: Vorwärtsschlag abgelehnt: %v", variante, err)
		}
	}

	// Die Dame schlägt und zieht auch in der Standardvariante rückwärts.
	dameSchlagBrett := dameTestBrett(
		[4]any{3, 2, "red", true},
		[4]any{4, 3, "blue", false},
		[4]any{0, 7, "blue", false},
	)
	dameSchlag := dameTestZug(dameSchlagBrett, [2]int{3, 2}, [2]int{5, 4}, [][2]int{{4, 3}})
	if err := validateDameBoard(dameSchlagBrett, dameSchlag, "red", dameStandard); err != nil {
		t.Fatalf("Standard: Dame schlägt rückwärts nicht: %v", err)
	}
	dameZugBrett := dameTestBrett([4]any{4, 4, "red", true}, [4]any{0, 0, "blue", false})
	dameZugNach := dameTestZug(dameZugBrett, [2]int{4, 4}, [2]int{6, 6}, nil)
	if err := validateDameBoard(dameZugBrett, dameZugNach, "red", dameStandard); err != nil {
		t.Fatalf("Standard: Dame zieht rückwärts nicht: %v", err)
	}

	// Ein Mann zieht in keiner Variante rückwärts.
	rueckZug := dameTestBrett([4]any{4, 1, "red", false}, [4]any{0, 7, "blue", false})
	rueckZugNach := dameTestZug(rueckZug, [2]int{4, 1}, [2]int{5, 0}, nil)
	for _, variante := range []string{dameStandard, dameRueckwaerts} {
		if err := validateDameBoard(rueckZug, rueckZugNach, "red", variante); err == nil {
			t.Fatalf("%s: Rückwärtsschritt eines Mannes wurde angenommen", variante)
		}
	}
}

func TestDameSchlagzwangJeVariante(t *testing.T) {
	// Rot kann nur mit dem Mann auf 5/0 rückwärts schlagen; der Mann auf 5/4
	// könnte normal vorwärts ziehen.
	vor := dameTestBrett(
		[4]any{5, 0, "red", false},
		[4]any{6, 1, "blue", false},
		[4]any{5, 4, "red", false},
		[4]any{0, 7, "blue", false},
	)
	schritt := dameTestZug(vor, [2]int{5, 4}, [2]int{4, 5}, nil)
	if err := validateDameBoard(vor, schritt, "red", dameStandard); err != nil {
		t.Fatalf("Standard: normaler Schritt muss erlaubt sein, wenn nur rückwärts geschlagen werden könnte: %v", err)
	}
	if err := validateDameBoard(vor, schritt, "red", dameRueckwaerts); err == nil {
		t.Fatal("Rückwärtsschlagen: normaler Schritt trotz Schlagzwang angenommen")
	}
	sprung := dameTestZug(vor, [2]int{5, 0}, [2]int{7, 2}, [][2]int{{6, 1}})
	if err := validateDameBoard(vor, sprung, "red", dameStandard); err == nil {
		t.Fatal("Standard: rückwärtiger Pflichtsprung angenommen")
	}
	if err := validateDameBoard(vor, sprung, "red", dameRueckwaerts); err != nil {
		t.Fatalf("Rückwärtsschlagen: Pflichtsprung abgelehnt: %v", err)
	}
}

func TestDameKetteMitRichtungswechsel(t *testing.T) {
	vor := dameTestBrett(
		[4]any{3, 2, "red", false},
		[4]any{4, 3, "blue", false},
		[4]any{4, 5, "blue", false},
		[4]any{0, 7, "blue", false},
	)
	// Rückwärts über 4/3 nach 5/4, dann vorwärts über 4/5 nach 3/6.
	voll := dameTestZug(vor, [2]int{3, 2}, [2]int{3, 6}, [][2]int{{4, 3}, {4, 5}})
	if err := validateDameBoard(vor, voll, "red", dameRueckwaerts); err != nil {
		t.Fatalf("Rückwärtsschlagen: Kette mit Richtungswechsel abgelehnt: %v", err)
	}
	if err := validateDameBoard(vor, voll, "red", dameStandard); err == nil {
		t.Fatal("Standard: Kette mit Rückwärtsschlag angenommen")
	}
	halb := dameTestZug(vor, [2]int{3, 2}, [2]int{5, 4}, [][2]int{{4, 3}})
	if err := validateDameBoard(vor, halb, "red", dameRueckwaerts); err == nil {
		t.Fatal("Rückwärtsschlagen: halbe Kette angenommen")
	}
}

func TestDameUmwandlungBeendetKette(t *testing.T) {
	vor := dameTestBrett(
		[4]any{2, 1, "red", false},
		[4]any{1, 2, "blue", false},
		[4]any{1, 4, "blue", false},
	)
	nach := dameTestZug(vor, [2]int{2, 1}, [2]int{0, 3}, [][2]int{{1, 2}})
	for _, variante := range []string{dameStandard, dameRueckwaerts} {
		if err := validateDameBoard(vor, nach, "red", variante); err != nil {
			t.Fatalf("%s: Umwandlung wurde abgelehnt: %v", variante, err)
		}
	}
}

func TestDameSchrittBeendetZug(t *testing.T) {
	vor := dameTestBrett(
		[4]any{5, 0, "red", false},
		[4]any{3, 2, "blue", false},
		[4]any{0, 7, "blue", false},
	)
	schritt := dameTestZug(vor, [2]int{5, 0}, [2]int{4, 1}, nil)
	// Gemeldeter Fehler: erst Schritt 40 -> 33, dann im selben Zug über 26 nach 19.
	verboten := dameTestZug(vor, [2]int{5, 0}, [2]int{4, 1}, nil)
	verboten = dameTestZug(verboten, [2]int{4, 1}, [2]int{2, 3}, [][2]int{{3, 2}})
	for _, variante := range []string{dameStandard, dameRueckwaerts} {
		if err := validateDameBoard(vor, schritt, "red", variante); err != nil {
			t.Fatalf("%s: normaler Schritt wurde abgelehnt: %v", variante, err)
		}
		if err := validateDameBoard(vor, verboten, "red", variante); err == nil {
			t.Fatalf("%s: Schritt mit Folgesprung im selben Zug wurde angenommen", variante)
		}
		if dameZugPasst(vor, verboten, "red", variante) {
			t.Fatalf("%s: dameZugPasst hält Schritt plus Folgesprung für gültig", variante)
		}
	}
	// Nach dem normalen Schritt ist Blau am Zug; der rote Stein bleibt auf 33.
	if dameColor(schritt[4][1]) != "red" || dameColor(schritt[3][2]) != "blue" {
		t.Fatal("normaler Schritt verändert das Brett falsch")
	}
}

func TestDameSchlagzwangUndBewegung(t *testing.T) {
	// Rot kann mit 33 über 26 nach 19 schlagen und außerdem normal ziehen.
	vor := dameTestBrett(
		[4]any{4, 1, "red", false},
		[4]any{3, 2, "blue", false},
		[4]any{5, 4, "red", false},
	)
	schritt := dameTestZug(vor, [2]int{5, 4}, [2]int{4, 5}, nil)
	sprung := dameTestZug(vor, [2]int{4, 1}, [2]int{2, 3}, [][2]int{{3, 2}})
	for _, variante := range []string{dameStandard, dameRueckwaerts} {
		if err := validateDameBoard(vor, schritt, "red", variante); err == nil {
			t.Fatalf("%s: normaler Schritt trotz Schlagzwang wurde angenommen", variante)
		}
		if err := validateDameBoard(vor, sprung, "red", variante); err != nil {
			t.Fatalf("%s: Pflichtsprung wurde abgelehnt: %v", variante, err)
		}
	}
	// Dame: ein Gegner je Sprung, Landung direkt dahinter, Kette vollständig.
	dame := dameTestBrett(
		[4]any{4, 1, "red", true},
		[4]any{3, 2, "blue", false},
		[4]any{1, 4, "blue", false},
	)
	halb := dameTestZug(dame, [2]int{4, 1}, [2]int{2, 3}, [][2]int{{3, 2}})
	voll := dameTestZug(dame, [2]int{4, 1}, [2]int{0, 5}, [][2]int{{3, 2}, {1, 4}})
	for _, variante := range []string{dameStandard, dameRueckwaerts} {
		if got := dameSpruenge(dame, 4, 1, variante); len(got) != 1 || got[0] != [4]int{2, 3, 3, 2} {
			t.Fatalf("%s: Dame-Sprünge %v statt nur über 3/2 nach 2/3", variante, got)
		}
		if err := validateDameBoard(dame, halb, "red", variante); err == nil {
			t.Fatalf("%s: Dame: halbe Kette wurde angenommen", variante)
		}
		if err := validateDameBoard(dame, voll, "red", variante); err != nil {
			t.Fatalf("%s: Dame: Doppelschlag wurde abgelehnt: %v", variante, err)
		}
	}
}

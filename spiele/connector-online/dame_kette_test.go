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
	if err := validateDameBoard(vor, nach, "red"); err != nil {
		t.Fatalf("Doppelschlag wurde abgelehnt: %v", err)
	}
	// Nur der erste Sprung ist kein vollständiger Zug (Kette muss weitergehen).
	halb := dameTestZug(vor, [2]int{5, 2}, [2]int{3, 4}, [][2]int{{4, 3}})
	if err := validateDameBoard(vor, halb, "red"); err == nil {
		t.Fatal("halber Kettenzug wurde angenommen")
	}
	// Erfundene zusätzliche Figur entfernt.
	falsch := dameKopie(nach)
	falsch[0][0] = nil
	if err := validateDameBoard(vor, falsch, "red"); err == nil {
		t.Fatal("erfundener Schlag wurde angenommen")
	}
}

func TestDameRueckwaertsUndEinfach(t *testing.T) {
	vor := dameTestBrett(
		[4]any{3, 2, "red", false},
		[4]any{4, 3, "blue", false},
		[4]any{0, 0, "blue", false},
	)
	nach := dameTestZug(vor, [2]int{3, 2}, [2]int{5, 4}, [][2]int{{4, 3}})
	if err := validateDameBoard(vor, nach, "red"); err != nil {
		t.Fatalf("Rückwärtsschlag wurde abgelehnt: %v", err)
	}
	einfach := dameTestBrett([4]any{7, 0, "red", false}, [4]any{0, 7, "blue", false})
	ziel := dameTestZug(einfach, [2]int{7, 0}, [2]int{6, 1}, nil)
	if err := validateDameBoard(einfach, ziel, "red"); err != nil {
		t.Fatalf("einfacher Zug wurde abgelehnt: %v", err)
	}
}

func TestDameUmwandlungBeendetKette(t *testing.T) {
	vor := dameTestBrett(
		[4]any{2, 1, "red", false},
		[4]any{1, 2, "blue", false},
		[4]any{1, 4, "blue", false},
	)
	nach := dameTestZug(vor, [2]int{2, 1}, [2]int{0, 3}, [][2]int{{1, 2}})
	if err := validateDameBoard(vor, nach, "red"); err != nil {
		t.Fatalf("Umwandlung wurde abgelehnt: %v", err)
	}
}

func TestDameSchrittBeendetZug(t *testing.T) {
	vor := dameTestBrett(
		[4]any{5, 0, "red", false},
		[4]any{3, 2, "blue", false},
		[4]any{0, 7, "blue", false},
	)
	schritt := dameTestZug(vor, [2]int{5, 0}, [2]int{4, 1}, nil)
	if err := validateDameBoard(vor, schritt, "red"); err != nil {
		t.Fatalf("normaler Schritt wurde abgelehnt: %v", err)
	}
	// Gemeldeter Fehler: erst Schritt 40 -> 33, dann im selben Zug über 26 nach 19.
	verboten := dameTestZug(vor, [2]int{5, 0}, [2]int{4, 1}, nil)
	verboten = dameTestZug(verboten, [2]int{4, 1}, [2]int{2, 3}, [][2]int{{3, 2}})
	if err := validateDameBoard(vor, verboten, "red"); err == nil {
		t.Fatal("Schritt mit Folgesprung im selben Zug wurde angenommen")
	}
	if dameZugPasst(vor, verboten, "red") {
		t.Fatal("dameZugPasst hält Schritt plus Folgesprung für gültig")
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
	if err := validateDameBoard(vor, schritt, "red"); err == nil {
		t.Fatal("normaler Schritt trotz Schlagzwang wurde angenommen")
	}
	sprung := dameTestZug(vor, [2]int{4, 1}, [2]int{2, 3}, [][2]int{{3, 2}})
	if err := validateDameBoard(vor, sprung, "red"); err != nil {
		t.Fatalf("Pflichtsprung wurde abgelehnt: %v", err)
	}
	// Mann zieht nicht rückwärts (ohne Schlag).
	rueck := dameTestBrett([4]any{4, 1, "red", false}, [4]any{0, 7, "blue", false})
	rueckNach := dameTestZug(rueck, [2]int{4, 1}, [2]int{5, 0}, nil)
	if err := validateDameBoard(rueck, rueckNach, "red"); err == nil {
		t.Fatal("Rückwärtsschritt eines Mannes wurde angenommen")
	}
	// Dame: ein Gegner je Sprung, Landung direkt dahinter, Kette vollständig.
	dame := dameTestBrett(
		[4]any{4, 1, "red", true},
		[4]any{3, 2, "blue", false},
		[4]any{1, 4, "blue", false},
	)
	if got := dameSpruenge(dame, 4, 1); len(got) != 1 || got[0] != [4]int{2, 3, 3, 2} {
		t.Fatalf("Dame: Sprünge %v statt nur über 3/2 nach 2/3", got)
	}
	halb := dameTestZug(dame, [2]int{4, 1}, [2]int{2, 3}, [][2]int{{3, 2}})
	if err := validateDameBoard(dame, halb, "red"); err == nil {
		t.Fatal("Dame: halbe Kette wurde angenommen")
	}
	voll := dameTestZug(dame, [2]int{4, 1}, [2]int{0, 5}, [][2]int{{3, 2}, {1, 4}})
	if err := validateDameBoard(dame, voll, "red"); err != nil {
		t.Fatalf("Dame: Doppelschlag wurde abgelehnt: %v", err)
	}
}

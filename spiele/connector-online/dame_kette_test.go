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

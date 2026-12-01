package main

// Der Raumname entsteht aus dem Besitzernamen: „Anna“ -> „Annas
// Abenteuerland“. Ein namenloser Besitzer bekommt nur „Abenteuerland“,
// obwohl seine Anzeige „Namenloser 1“ lautet.

import (
	"testing"

	"net/http"
)

func TestRaumnameAusSpielernamen(t *testing.T) {
	faelle := map[string]string{
		"Anna":          "Annas Abenteuerland",
		"Klaus":         "Klaus' Abenteuerland",
		"  Bert  ":      "Berts Abenteuerland",
		"":              "Abenteuerland",
		"Namenloser":    "Abenteuerland",
		"Namenloser 1":  "Abenteuerland",
		"Namenloser 27": "Abenteuerland",
	}
	for name, erwartet := range faelle {
		if got := roomTitle(name); got != erwartet {
			t.Errorf("roomTitle(%q) = %q, erwartet %q", name, got, erwartet)
		}
	}
}

func TestRaumnameNamenloserBesitzer(t *testing.T) {
	const code = "TG-RAUM1"
	namenlosRaum(t, code)

	// Der Erste im Raum ist der Besitzer – hier ohne eigenen Namen.
	if name := namenlosBeitreten(t, code, "n1", ""); name != "Namenloser 1" {
		t.Fatalf("Besitzer heißt %q", name)
	}
	mu.Lock()
	besitzer, raumName := rooms[code].OwnerName, rooms[code].Name
	mu.Unlock()
	if besitzer != "Namenloser 1" {
		t.Fatalf("Besitzername ist %q", besitzer)
	}
	if raumName != "Abenteuerland" {
		t.Fatalf("Raumname ist %q, erwartet \"Abenteuerland\"", raumName)
	}

	// Auch der Takt der Seite und ein zweiter Namenloser ändern ihn nicht.
	namenlosMelden(t, code, "n1", "Namenloser 1")
	namenlosBeitreten(t, code, "n2", "")
	mu.Lock()
	raumName = rooms[code].Name
	mu.Unlock()
	if raumName != "Abenteuerland" {
		t.Fatalf("Raumname nach weiteren Rufen ist %q", raumName)
	}
}

func TestRaumnameMitEchtemNamenBleibt(t *testing.T) {
	const code = "TG-RAUM2"
	namenlosRaum(t, code)

	if name := namenlosBeitreten(t, code, "anna", "Anna"); name != "Anna" {
		t.Fatalf("Anna heißt %q", name)
	}
	mu.Lock()
	raumName := rooms[code].Name
	mu.Unlock()
	if raumName != "Annas Abenteuerland" {
		t.Fatalf("Raumname ist %q, erwartet \"Annas Abenteuerland\"", raumName)
	}

	// Ein Namenloser, der später dazukommt, übernimmt den Raum nicht.
	if status, _ := namenlosRuf(code, "n1", "", namenlosToken("n1"), true, false); status != http.StatusOK {
		t.Fatalf("Beitritt n1: HTTP %d", status)
	}
	mu.Lock()
	raumName = rooms[code].Name
	mu.Unlock()
	if raumName != "Annas Abenteuerland" {
		t.Fatalf("Raumname nach Beitritt ist %q", raumName)
	}
}

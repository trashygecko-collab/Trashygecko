package main

import "testing"

// Ein Platz entsteht genau einmal: Wer doppelt beitritt, bekommt keinen
// zweiten Sitz, und fremde Kennungen kommen nicht in den Plan.
func TestAutoPartiePlaetze(t *testing.T) {
	mu.Lock()
	delete(autoPartien, "TG-TESTPLAN")
	mu.Unlock()
	defer func() {
		mu.Lock()
		delete(autoPartien, "TG-TESTPLAN")
		mu.Unlock()
	}()

	autoAnlegen("TG-TESTPLAN", "pig", "host")
	autoSpielerHinzu("TG-TESTPLAN", "host")
	autoSpielerHinzu("TG-TESTPLAN", "gast")
	autoSpielerHinzu("TG-TESTPLAN", "gast")

	p := autoPlan("TG-TESTPLAN")
	if p == nil {
		t.Fatal("Plan fehlt")
	}
	if len(p.Spieler) != 2 || p.Spieler[0] != "host" || p.Spieler[1] != "gast" {
		t.Fatalf("Plätze falsch: %v", p.Spieler)
	}
	if p.Gestartet || p.Stand != "warten" {
		t.Fatalf("Partie startet zu früh: %+v", p)
	}

	// Die Kopie darf den Plan nicht verändern.
	p.Spieler[0] = "fremd"
	if autoPlan("TG-TESTPLAN").Spieler[0] != "host" {
		t.Fatal("Plan ist nicht gekapselt")
	}

	// Ein Gast, der nicht im Plan steht, meldet keine Seite.
	if autoSeiteGeladen("TG-TESTPLAN", "fremd") != nil {
		t.Fatal("fremde Kennung wurde angenommen")
	}
}

func TestSpielMinAus(t *testing.T) {
	text := `window.TGMultiplayer = {"spiele":[
		{"id":"pig","api":"pig","online":true,"min":2},
		{"id":"skat","api":"skat","min":3}]};`
	if n := spielMinAus(text, "pig"); n != 2 {
		t.Fatalf("pig: %d", n)
	}
	if n := spielMinAus(text, "skat"); n != 3 {
		t.Fatalf("skat: %d", n)
	}
	if n := spielMinAus(text, "unbekannt"); n != 0 {
		t.Fatalf("unbekannt: %d", n)
	}
}

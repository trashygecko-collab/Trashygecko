package main

// Etappe 7: Bedienoberfläche der Spieltische.
//
// Der Raum zeigte bisher nur einen Tisch (den zum ausgewählten Spiel) und
// keinerlei Sitze. Jetzt liefert der Server zu jedem offenen Tisch seine Sitze
// (Ersteller und Beigetretene), damit die Karte „Am Tisch: …“ sagen kann und
// ein Beigetretener kein zweites „Mitspielen“ bekommt. Geprüft wird über die
// echten Routen.

import (
	"encoding/json"
	"net/http"
	"testing"
)

// tischSitze liest die Sitze eines Tisches aus GET /api/angebot.
func tischSitze(t *testing.T, code, spiel string) []string {
	t.Helper()
	nr, text := mpRuf(t, http.MethodGet, "/api/angebot?room="+code, nil)
	if nr != http.StatusOK {
		t.Fatalf("Tische abrufen: %d %.200s", nr, text)
	}
	var liste []Angebot
	if err := json.Unmarshal([]byte(text), &liste); err != nil {
		t.Fatalf("Liste ist kein JSON: %.200s", text)
	}
	for _, a := range liste {
		if a.Game == spiel {
			return a.Sitze
		}
	}
	return nil
}

// Der Tisch kennt seine Sitze: Ersteller zuerst, dann die Beigetretenen.
func TestSitzeAmTisch(t *testing.T) {
	code, ids := mpRaum(t, "sitze1", 3)
	if nr, text := tischBieten(t, code, ids[0], "maumau", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch anbieten: %d %.200s", nr, text)
	}
	if nr, text := tischAktion(t, code, ids[1], "annehmen", "maumau", ""); nr != http.StatusNoContent {
		t.Fatalf("beitreten: %d %.200s", nr, text)
	}
	if nr, text := tischAktion(t, code, ids[2], "annehmen", "maumau", ""); nr != http.StatusNoContent {
		t.Fatalf("zweiter Beitritt: %d %.200s", nr, text)
	}
	sitze := tischSitze(t, code, "maumau")
	if len(sitze) != 3 || sitze[0] != ids[0] || sitze[1] != ids[1] || sitze[2] != ids[2] {
		t.Fatalf("Sitze: %v (erwartet %v)", sitze, ids)
	}
}

// Wer den Raum verlässt, verschwindet auch aus den Sitzen fremder Tische.
func TestSitzeWegBeimGehen(t *testing.T) {
	code, ids := mpRaum(t, "sitze2", 3)
	if nr, text := tischBieten(t, code, ids[0], "maumau", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch anbieten: %d %.200s", nr, text)
	}
	if nr, text := tischAktion(t, code, ids[1], "annehmen", "maumau", ""); nr != http.StatusNoContent {
		t.Fatalf("beitreten: %d %.200s", nr, text)
	}
	if nr, text := tischAktion(t, code, ids[2], "annehmen", "maumau", ""); nr != http.StatusNoContent {
		t.Fatalf("zweiter Beitritt: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/leave?room="+code,
		map[string]any{"id": ids[1]}); nr != http.StatusOK {
		t.Fatalf("verlassen: %d %.200s", nr, text)
	}
	sitze := tischSitze(t, code, "maumau")
	if len(sitze) != 2 || enthaelt(sitze, ids[1]) {
		t.Fatalf("Sitze nach dem Gehen: %v", sitze)
	}
}

// Der zentrale Ruf trägt dieselben Sitze – die Karte liest sie von dort.
func TestZustandZeigtSitze(t *testing.T) {
	code, ids := mpRaum(t, "sitze3", 2)
	if nr, text := tischBieten(t, code, ids[0], "maumau", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch anbieten: %d %.200s", nr, text)
	}
	if nr, text := tischAktion(t, code, ids[1], "annehmen", "maumau", ""); nr != http.StatusNoContent {
		t.Fatalf("beitreten: %d %.200s", nr, text)
	}
	status, antwort := zustandRuf(t, code, ids[0], "", false)
	if status != http.StatusOK {
		t.Fatalf("Statusruf: %d", status)
	}
	angebote, _ := antwort["angebote"].([]any)
	if len(angebote) != 1 {
		t.Fatalf("%d Tische in der Antwort: %v", len(angebote), antwort["angebote"])
	}
	tisch, _ := angebote[0].(map[string]any)
	sitze, _ := tisch["sitze"].([]any)
	if len(sitze) != 2 || sitze[0] != ids[0] || sitze[1] != ids[1] {
		t.Fatalf("Sitze im Statusruf: %v", tisch["sitze"])
	}
}

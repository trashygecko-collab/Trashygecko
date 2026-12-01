//go:build connector_uncommitted

// Diese Tests setzen die noch nicht committeten Spieländerungen aus D voraus.
// Nach deren Übernahme: go test -tags connector_uncommitted ./...

package main

// Etappe 8: Spiele integrieren.
//
// Der Raum erkennt eine laufende Partie an aktivesSpiel (daraus wird
// /api/players "spiel", die Liste "Laufende Partien" und der Sprung ins Spiel).
// Wer dort fehlt, ist für den Raum unsichtbar: keine Karte, kein Fortsetzen.
// Diese Probe geht für jedes Spiel der Verwaltung den echten Weg (anbieten →
// beitreten) und verlangt, dass aktivesSpiel für jeden Sitzenden genau die
// Kennung aus der Verwaltung nennt – dieselbe, mit der die Seite das Spiel
// nachschlägt.

import (
	"net/http"
	"testing"
)

func TestJedesSpielIstImRaumSichtbar(t *testing.T) {
	r := registerLesen(t)
	for _, s := range r.Spiele {
		s := s
		t.Run(s.ID, func(t *testing.T) {
			// Gemeinsame Fläche: kein Spielstand, keine Sitze – der Raum kann
			// hier keine laufende Partie kennen.
			if s.Art == "gemeinsam" {
				t.Skip("gemeinsame Fläche ohne Sitze")
			}
			anzahl := s.Min
			if anzahl < 2 {
				anzahl = 2
			}
			code, ids := mpRaum(t, "int"+s.ID, anzahl)
			if nr, text := tischBieten(t, code, ids[0], s.ID, ""); nr != http.StatusNoContent {
				t.Fatalf("anbieten: %d %.200s", nr, text)
			}
			for _, id := range ids[1:] {
				if nr, text := tischAktion(t, code, id, "annehmen", s.ID, ""); nr != http.StatusNoContent {
					t.Fatalf("beitreten %s: %d %.200s", id, nr, text)
				}
			}
			// Erst mit dem Start läuft die Partie – vorher ist sie ein Tisch.
			// Denselben Weg nimmt die Spielseite (bereit melden, starten).
			mpBereit(t, s, code, ids)
			mu.Lock()
			room := rooms[code]
			erkannt := map[string]string{}
			if room != nil {
				for _, id := range ids {
					erkannt[id] = room.aktivesSpiel(id)
				}
			}
			mu.Unlock()
			for _, id := range ids {
				if erkannt[id] != s.ID {
					t.Fatalf("%s erkennt %q statt %q", id, erkannt[id], s.ID)
				}
			}
		})
	}
}

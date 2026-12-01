package main

// Zwei Spiele brauchen beim Eröffnen eine Angabe, die im Spiel selbst
// geprüft wird: Halma die Brettform samt Spielerzahl, Ship Captain Crew die
// Rundenzahl. Beides wurde beim „Runde anbieten“ nicht mitgeschickt – das
// Spiel ließ sich deshalb aus dem Connector gar nicht starten. Der Test hält
// fest, dass die Angaben aus der Spielauswahl wirklich ankommen.

import (
	"net/http"
	"testing"
)

func TestAngebotReichtBrettformUndRundenDurch(t *testing.T) {
	// Halma: Stern mit vier Spielern.
	code, ids := mpRaum(t, "halma-stern", 4)
	if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
		map[string]any{"id": ids[0], "action": "bieten", "game": "halma",
			"variante": "stern", "anzahl": 4}); nr != 204 {
		t.Fatalf("Halma anbieten: %d %.200s", nr, text)
	}
	for _, id := range ids[1:] {
		if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
			map[string]any{"id": id, "action": "annehmen", "game": "halma"}); nr != 204 {
			t.Fatalf("Halma beitreten %s: %d %.200s", id, nr, text)
		}
	}
	_, _, spiel := mpStand(t, "halma", code, ids[0])
	if spiel["variante"] != "stern" {
		t.Fatalf("Brettform %v statt stern", spiel["variante"])
	}
	if n, _ := spiel["anzahl"].(float64); int(n) != 4 {
		t.Fatalf("Spielerzahl %v statt 4", spiel["anzahl"])
	}
	if n := spielerZahl(spiel); n != 4 {
		t.Fatalf("%d Spieler am Tisch, erwartet 4", n)
	}

	// Ship Captain Crew: eine Runde.
	code2, ids2 := mpRaum(t, "shipcrew-eins", 2)
	if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code2,
		map[string]any{"id": ids2[0], "action": "bieten", "game": "shipcrew",
			"runden": 1}); nr != 204 {
		t.Fatalf("Shipcrew anbieten: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code2,
		map[string]any{"id": ids2[1], "action": "annehmen", "game": "shipcrew"}); nr != 204 {
		t.Fatalf("Shipcrew beitreten: %d %.200s", nr, text)
	}
	_, _, sc := mpStand(t, "shipcrew", code2, ids2[0])
	if n, _ := sc["runden"].(float64); int(n) != 1 {
		t.Fatalf("Rundenzahl %v statt 1", sc["runden"])
	}
}

// Mensch ärgere dich nicht: Die Sitzzahl kommt aus der Spielauswahl
// (maxPlayers). Das Spiel liest beim Eröffnen "anzahl" – ohne das Umlegen
// entstand jede Runde mit zwei Sitzen, egal was im Connector stand.
func TestAngebotReichtSitzzahlDurch(t *testing.T) {
	for _, sitze := range []int{3, 4} {
		code, ids := mpRaum(t, "maen-sitze", sitze)
		if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
			map[string]any{"id": ids[0], "action": "bieten", "game": "menschaerger",
				"maxPlayers": sitze}); nr != 204 {
			t.Fatalf("%d Sitze anbieten: %d %.200s", sitze, nr, text)
		}
		for _, id := range ids[1:] {
			if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
				map[string]any{"id": id, "action": "annehmen", "game": "menschaerger"}); nr != 204 {
				t.Fatalf("%d Sitze beitreten %s: %d %.200s", sitze, id, nr, text)
			}
		}
		_, _, m := mpStand(t, "maensync", code, ids[0])
		if n, _ := m["anzahl"].(float64); int(n) != sitze {
			t.Fatalf("%d Sitze: anzahl %v", sitze, m["anzahl"])
		}
		if n := spielerZahl(m); n != sitze {
			t.Fatalf("%d Sitze: %d Spieler am Tisch", sitze, n)
		}
	}
}

package main

// Die Spiele mit Standardwerten in angebot.go holen diese jetzt aus dem
// zentralen Spielvertrag. Der Test bietet sie ohne Einstellungen an und prüft,
// dass die bisherigen Standardwerte im eröffneten Spiel ankommen und mit den
// Optionen im Vertrag übereinstimmen.

import (
	"fmt"
	"net/http"
	"testing"
)

func TestAngebotStandardwerteAusRegister(t *testing.T) {
	faelle := []struct {
		spiel string
		api   string
		werte map[string]any
	}{
		{"halma", "halma", map[string]any{"variante": "klassisch", "anzahl": 2}},
		{"minensucher", "minensucher", map[string]any{"variante": "gemeinsam", "stufe": "anfaenger"}},
		{"puzzle15", "puzzle15", map[string]any{"stufe": "vier"}},
		{"paare", "paare", map[string]any{"kind": "numbers", "pairs": 8}},
	}
	for _, f := range faelle {
		f := f
		t.Run(f.spiel, func(t *testing.T) {
			v, ok := vertragFuer(f.spiel)
			if !ok {
				t.Fatalf("%s fehlt im Spielvertrag", f.spiel)
			}
			for schluessel, erwartet := range f.werte {
				if roh, da := v.Optionen[schluessel]; !da || !feldWertGleich(roh, erwartet) {
					t.Fatalf("%s: Option %s ist %v, erwartet %v", f.spiel, schluessel, roh, erwartet)
				}
			}

			code, ids := mpRaum(t, "standard-"+f.spiel, 2)
			if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
				map[string]any{"id": ids[0], "action": "bieten", "game": f.spiel}); nr != http.StatusNoContent {
				t.Fatalf("%s anbieten: %d %.200s", f.spiel, nr, text)
			}
			for _, id := range ids[1:] {
				if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
					map[string]any{"id": id, "action": "annehmen", "game": f.spiel}); nr != http.StatusNoContent {
					t.Fatalf("%s beitreten %s: %d %.200s", f.spiel, id, nr, text)
				}
			}
			_, _, spiel := mpStand(t, f.api, code, ids[0])
			for schluessel, erwartet := range f.werte {
				roh, da := spiel[schluessel]
				if !da || !feldWertGleich(roh, erwartet) {
					t.Fatalf("%s: Standard %s ist %v, erwartet %v", f.spiel, schluessel, roh, erwartet)
				}
			}
		})
	}
}

func shipcrewAngebot(t *testing.T, kennung string, runden int) map[string]any {
	t.Helper()
	code, ids := mpRaum(t, kennung, 2)
	bieten := map[string]any{"id": ids[0], "action": "bieten", "game": "shipcrew"}
	if runden > 0 {
		bieten["runden"] = runden
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code, bieten); nr != http.StatusNoContent {
		t.Fatalf("shipcrew anbieten: %d %.200s", nr, text)
	}
	for _, id := range ids[1:] {
		if nr, text := mpRuf(t, http.MethodPost, "/api/angebot?room="+code,
			map[string]any{"id": id, "action": "annehmen", "game": "shipcrew"}); nr != http.StatusNoContent {
			t.Fatalf("shipcrew beitreten %s: %d %.200s", id, nr, text)
		}
	}
	_, _, sc := mpStand(t, "shipcrew", code, ids[0])
	return sc
}

// Ship Captain Crew nutzt wie Register und Spielseite 3 Runden als Standard.
// Ausdrücklich gewählte Werte 1, 3, 5 und 10 werden unverändert durchgereicht.
func TestAngebotShipcrewStandardDreiRunden(t *testing.T) {
	v, ok := vertragFuer("shipcrew")
	if !ok || !feldWertGleich(v.Optionen["runden"], 3) {
		t.Fatalf("shipcrew: Registerwert für runden ist %v, erwartet 3", v.Optionen["runden"])
	}
	sc := shipcrewAngebot(t, "standard-shipcrew", 0)
	if roh, da := sc["runden"]; !da || !feldWertGleich(roh, 3) {
		t.Fatalf("shipcrew: Standard runden ist %v, erwartet 3", roh)
	}
	for _, runden := range []int{1, 3, 5, 10} {
		runden := runden
		t.Run(fmt.Sprintf("%d_Runden", runden), func(t *testing.T) {
			sc := shipcrewAngebot(t, fmt.Sprintf("shipcrew-%d", runden), runden)
			if roh, da := sc["runden"]; !da || !feldWertGleich(roh, runden) {
				t.Fatalf("shipcrew: gewählte runden sind %v, erwartet %d", roh, runden)
			}
		})
	}
}

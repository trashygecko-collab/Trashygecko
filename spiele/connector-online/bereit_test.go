package main

// Etappe 5: zentrale Bereitschaft.
//
// Eine Tür (/api/bereit) schaltet die Bereitschaft über die Aktion des Spiels;
// der zentrale Ruf (/api/zustand) nennt danach, wer an welchem Tisch bereit
// ist. Geprüft wird beides über die echten Routen.

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

func bereitRuf(t *testing.T, code, id, spiel string) (int, string) {
	t.Helper()
	return mpRuf(t, http.MethodPost, "/api/bereit?room="+code,
		map[string]any{"id": id, "game": spiel})
}

// Die Tür schaltet um – und zwar nur für Spieler, die am Tisch sitzen.
func TestBereitUeberEineTuer(t *testing.T) {
	code, ids := mpRaum(t, "bereit", 3)
	if nr, text := tischBieten(t, code, ids[0], "kniffel", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch anbieten: %d %.200s", nr, text)
	}

	// Wer noch nicht beigetreten ist, sitzt nicht am Tisch.
	if nr, text := bereitRuf(t, code, ids[1], "kniffel"); nr != http.StatusForbidden {
		t.Fatalf("Bereit ohne Sitz: %d statt 403 (%.200s)", nr, text)
	}
	if nr, text := tischAktion(t, code, ids[1], "annehmen", "kniffel", ""); nr != http.StatusNoContent {
		t.Fatalf("beitreten: %d %.200s", nr, text)
	}

	// Die Tür antwortet mit dem frischen Stand – sie ist Schalter und Abruf.
	schalten := func(id string) []string {
		t.Helper()
		nr, text := bereitRuf(t, code, id, "kniffel")
		if nr != http.StatusOK {
			t.Fatalf("Bereit schalten: %d %.200s", nr, text)
		}
		var antwort struct {
			Game   string   `json:"game"`
			Bereit []string `json:"bereit"`
		}
		if err := json.Unmarshal([]byte(text), &antwort); err != nil {
			t.Fatalf("Antwort ist kein JSON: %.200s", text)
		}
		return antwort.Bereit
	}

	// Der erste Klick meldet bereit, der zweite nimmt es zurück.
	if namen := schalten(ids[0]); len(namen) != 1 || namen[0] != ids[0] {
		t.Fatalf("nach dem ersten Bereit: %#v", namen)
	}
	if namen := schalten(ids[0]); len(namen) != 0 {
		t.Fatalf("nach dem zweiten Klick (zurücknehmen): %#v", namen)
	}
	if namen := schalten(ids[0]); len(namen) != 1 || namen[0] != ids[0] {
		t.Fatalf("wieder bereit: %#v", namen)
	}
	if namen := schalten(ids[1]); len(namen) != 2 {
		t.Fatalf("beide bereit: %#v", namen)
	}

	// Ein Spiel ohne Bereit-Knopf und ein unbekanntes Spiel sagen es klar.
	if nr, text := bereitRuf(t, code, ids[0], "tictactoe"); nr != http.StatusConflict ||
		!strings.Contains(text, "startet direkt") {
		t.Fatalf("Spiel ohne Bereitschaft: %d %.200s", nr, text)
	}
	if nr, _ := bereitRuf(t, code, ids[0], "gibtsnicht"); nr != http.StatusBadRequest {
		t.Fatalf("unbekanntes Spiel: %d statt 400", nr)
	}
}

// Die Tischkarte erfährt vom Server, ob ein Spiel Bereitschaft kennt; nur
// dann zeigt sie Knopf und Zeile. Der Wert steht am Tisch, nicht im Client.
func TestBereitNurWoDasSpielEsKennt(t *testing.T) {
	code, ids := mpRaum(t, "bereitkann", 2)
	if nr, text := tischBieten(t, code, ids[0], "kniffel", ""); nr != http.StatusNoContent {
		t.Fatalf("Kniffel anbieten: %d %.200s", nr, text)
	}
	if nr, text := tischBieten(t, code, ids[0], "viergewinnt", ""); nr != http.StatusNoContent {
		t.Fatalf("Vier gewinnt anbieten: %d %.200s", nr, text)
	}
	nr, text := mpRuf(t, http.MethodGet, "/api/angebot?room="+code, nil)
	if nr != http.StatusOK {
		t.Fatalf("Tische abrufen: %d %.200s", nr, text)
	}
	var liste []Angebot
	if err := json.Unmarshal([]byte(text), &liste); err != nil {
		t.Fatalf("Liste ist kein JSON: %.200s", text)
	}
	gefunden := map[string]bool{}
	for _, a := range liste {
		gefunden[a.Game] = a.Bereit
	}
	if !gefunden["kniffel"] {
		t.Fatalf("Kniffel kennt Bereitschaft, meldet aber %v", gefunden)
	}
	if gefunden["viergewinnt"] {
		t.Fatalf("Vier gewinnt kennt keine Bereitschaft, meldet aber %v", gefunden)
	}
}

// Der zentrale Ruf nennt die Bereiten je offenem Tisch – und nur dort.
func TestZustandNenntBereitschaft(t *testing.T) {
	sitzungReset(t)
	code := testRaum(t, "TG-BER1")
	token := map[string]string{}
	for _, p := range []struct{ id, name string }{{"anna", "Anna"}, {"bert", "Bert"}} {
		rec := beitreten(t, code, p.id, p.name, true)
		if rec.Code != http.StatusOK {
			t.Fatalf("Beitritt %s: %d %s", p.id, rec.Code, rec.Body.String())
		}
		var antwort map[string]string
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		token[p.id] = antwort["token"]
	}
	ruf := func(id, pfad string, koerper map[string]any) *httptestAntwort {
		t.Helper()
		roh, _ := json.Marshal(koerper)
		rec := sitzungsRuf(t, http.MethodPost, pfad+"&token="+token[id], string(roh))
		return &httptestAntwort{Code: rec.Code, Text: rec.Body.String()}
	}

	if a := ruf("anna", "/api/angebot?room="+code+"&id=anna", map[string]any{
		"id": "anna", "action": "bieten", "game": "kniffel"}); a.Code != http.StatusNoContent {
		t.Fatalf("Tisch anbieten: %d %.200s", a.Code, a.Text)
	}
	if a := ruf("bert", "/api/angebot?room="+code+"&id=bert", map[string]any{
		"id": "bert", "action": "annehmen", "game": "kniffel"}); a.Code != http.StatusNoContent {
		t.Fatalf("beitreten: %d %.200s", a.Code, a.Text)
	}
	// Zweiter Tisch: Zehntausend bleibt ohne Bereite.
	if a := ruf("anna", "/api/angebot?room="+code+"&id=anna", map[string]any{
		"id": "anna", "action": "bieten", "game": "zehntausend"}); a.Code != http.StatusNoContent {
		t.Fatalf("zweiter Tisch: %d %.200s", a.Code, a.Text)
	}

	if a := ruf("anna", "/api/bereit?room="+code+"&id=anna", map[string]any{"game": "kniffel"}); a.Code != http.StatusOK {
		t.Fatalf("Anna bereit: %d %.200s", a.Code, a.Text)
	}

	status, antwort := zustandRuf(t, code, "anna", token["anna"], true)
	if status != http.StatusOK {
		t.Fatalf("Statusruf: %d", status)
	}
	bereit, _ := antwort["bereit"].(map[string]any)
	kniffel, _ := bereit["kniffel"].([]any)
	if len(kniffel) != 1 || kniffel[0] != "anna" {
		t.Fatalf("Kniffel-Bereite: %v", bereit["kniffel"])
	}
	if zehn, ok := bereit["zehntausend"].([]any); !ok || len(zehn) != 0 {
		t.Fatalf("Zehntausend-Bereite: %v", bereit["zehntausend"])
	}

	// Der Tisch selbst trägt die Auskunft für die Karte.
	angeboteRoh, _ := antwort["angebote"].([]any)
	gefunden := false
	for _, eintrag := range angeboteRoh {
		tisch, _ := eintrag.(map[string]any)
		if tisch["game"] != "kniffel" {
			continue
		}
		gefunden = true
		if bereitKann, _ := tisch["bereit"].(bool); !bereitKann {
			t.Fatalf("Kniffel-Tisch meldet keine Bereitschaft: %v", tisch)
		}
	}
	if !gefunden {
		t.Fatal("Kniffel-Tisch fehlt in der Antwort")
	}
}

// httptestAntwort ist nur ein Paar aus Status und Text für die Prüfungen oben.
type httptestAntwort struct {
	Code int
	Text string
}

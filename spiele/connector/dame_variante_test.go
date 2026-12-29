package main

import (
	"encoding/json"
	"strings"
	"testing"
)

// dameAntwort liest das Spiel aus einer Dame-API-Antwort.
func dameAntwort(t *testing.T, text string) map[string]any {
	t.Helper()
	var antwort map[string]any
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatalf("Antwort ist kein JSON: %.200s", text)
	}
	spiel, ok := antwort["game"].(map[string]any)
	if !ok {
		t.Fatalf("Antwort ohne Spiel: %.200s", text)
	}
	return spiel
}

// Die Regelvariante steht in der Spieleliste, wird über die Einladung in den
// Spielstand übernommen, kommt beim Gegenüber an und gilt bei Serverprüfung,
// Neustart und Bot gleichermaßen.
func TestDameRegelvarianteImConnector(t *testing.T) {
	gewaehlt, fehler := EinstellungenNormalisieren("dame", map[string]any{"variante": "rueckwaertsschlagen"})
	if fehler != "" || gewaehlt["variante"] != "rueckwaertsschlagen" {
		t.Fatalf("Spielvorbereitung: %q / %v", fehler, gewaehlt)
	}
	if text := EinstellungenZusammenfassung("dame", gewaehlt); !strings.Contains(text, "Regelvariante: Dame mit Rückwärtsschlagen") {
		t.Fatalf("Zusammenfassung ohne Regelvariante: %q", text)
	}
	if rumpf := EinstellungenRumpf("dame", "anna", gewaehlt); rumpf["variante"] != "rueckwaertsschlagen" {
		t.Fatalf("Einladungsrumpf ohne Regelvariante: %v", rumpf)
	}
	std, fehler := EinstellungenNormalisieren("dame", map[string]any{})
	if fehler != "" || std["variante"] != "standard" {
		t.Fatalf("Standardwert: %q / %v", fehler, std)
	}
	if _, fehler := EinstellungenNormalisieren("dame", map[string]any{"variante": "falsch"}); fehler == "" {
		t.Fatal("unbekannte Regelvariante wurde angenommen")
	}
}

func TestDameHandlerSynchronisiertVariante(t *testing.T) {
	// --- Variante mit Rückwärtsschlagen ---
	code, ids := mpRaum(t, "DAMEVAR", 2)
	nr, text := mpAktion(t, "dame", code, "invite", ids[0], map[string]any{"toId": ids[1], "variante": "rueckwaertsschlagen"})
	if nr != 200 {
		t.Fatalf("Einladung mit Variante: %d %s", nr, text)
	}
	if sp := dameAntwort(t, text); sp["variante"] != "rueckwaertsschlagen" {
		t.Fatalf("Einladung trägt Variante %v", sp["variante"])
	}
	status, _, stand := mpStand(t, "dame", code, ids[1])
	if status != "invited" || stand["variante"] != "rueckwaertsschlagen" {
		t.Fatalf("Gegenüber sieht %q / %v", status, stand["variante"])
	}
	if nr, text := mpAktion(t, "dame", code, "accept", ids[1], nil); nr != 200 {
		t.Fatalf("Annehmen: %d %s", nr, text)
	}
	vor := dameTestBrett(
		[4]any{3, 2, "red", false},
		[4]any{4, 3, "blue", false},
		[4]any{0, 7, "blue", false},
	)
	nach := dameTestZug(vor, [2]int{3, 2}, [2]int{5, 4}, [][2]int{{4, 3}})
	mu.Lock()
	rooms[code].Dame.Board = dameKopie(vor)
	mu.Unlock()
	nr, text = mpAktion(t, "dame", code, "move", ids[0], map[string]any{"board": nach})
	if nr != 200 {
		t.Fatalf("Rückwärtsschlagen: Server lehnt Rückwärtsschlag ab (%d): %s", nr, text)
	}
	// Eine neue Runde behält die einmal gewählte Variante.
	mu.Lock()
	rooms[code].Dame.Status = "finished"
	mu.Unlock()
	nr, text = mpAktion(t, "dame", code, "reset", ids[0], nil)
	if nr != 200 {
		t.Fatalf("Neustart: %d %s", nr, text)
	}
	if sp := dameAntwort(t, text); sp["variante"] != "rueckwaertsschlagen" {
		t.Fatalf("Neustart verliert die Variante: %v", sp["variante"])
	}

	// --- Standard (auch ohne Angabe in der Einladung) ---
	code2, ids2 := mpRaum(t, "DAMESTD", 2)
	nr, text = mpAktion(t, "dame", code2, "invite", ids2[0], map[string]any{"toId": ids2[1]})
	if nr != 200 {
		t.Fatalf("Einladung Standard: %d %s", nr, text)
	}
	if sp := dameAntwort(t, text); sp["variante"] != "standard" {
		t.Fatalf("ohne Angabe muss Standard gelten: %v", sp["variante"])
	}
	if nr, text := mpAktion(t, "dame", code2, "accept", ids2[1], nil); nr != 200 {
		t.Fatalf("Annehmen Standard: %d %s", nr, text)
	}
	mu.Lock()
	rooms[code2].Dame.Board = dameKopie(vor)
	mu.Unlock()
	nr, text = mpAktion(t, "dame", code2, "move", ids2[0], map[string]any{"board": nach})
	if nr == 200 {
		t.Fatal("Standard: Rückwärtsschlag eines Mannes wurde angenommen")
	}
	// Vorwärtsschlag bleibt in der Standardvariante erlaubt.
	vorF := dameTestBrett(
		[4]any{4, 1, "red", false},
		[4]any{3, 2, "blue", false},
		[4]any{0, 7, "blue", false},
	)
	nachF := dameTestZug(vorF, [2]int{4, 1}, [2]int{2, 3}, [][2]int{{3, 2}})
	mu.Lock()
	rooms[code2].Dame.Board = dameKopie(vorF)
	mu.Unlock()
	nr, text = mpAktion(t, "dame", code2, "move", ids2[0], map[string]any{"board": nachF})
	if nr != 200 {
		t.Fatalf("Standard: Vorwärtsschlag abgelehnt (%d): %s", nr, text)
	}
}

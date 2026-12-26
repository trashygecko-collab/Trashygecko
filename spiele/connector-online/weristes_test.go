package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"
)

// weristesStand holt die rohe Sicht eines Spielers (JSON-Text und Karte).
func weristesRoh(t *testing.T, code, id string) string {
	t.Helper()
	nr, text := mpRuf(t, http.MethodGet, "/api/weristes?room="+code+"&id="+id+"&token="+mpToken(code, id), nil)
	if nr != http.StatusOK {
		t.Fatalf("Sicht von %s: %d %s", id, nr, text)
	}
	return text
}

func weristesText(m map[string]any, feld string) string {
	s, _ := m[feld].(string)
	return s
}

func weristesFigur(m map[string]any, feld string) string {
	return weristesText(m, feld)
}

func TestWerIstEsGeheimUndZugwechsel(t *testing.T) {
	code, ids := mpRaum(t, "weristes", 2)
	a, b := ids[0], ids[1]
	mpAktion(t, "weristes", code, "create", a, nil)
	mpAktion(t, "weristes", code, "join", b, nil)
	if nr, text := mpAktion(t, "weristes", code, "start", b, nil); nr != http.StatusForbidden {
		t.Fatalf("Gast darf nicht starten: %d %s", nr, text)
	}
	mpAktion(t, "weristes", code, "start", a, nil)

	_, _, ha := mpStand(t, "weristes", code, a)
	_, _, hb := mpStand(t, "weristes", code, b)
	geheimA := weristesFigur(ha, "geheim")
	geheimB := weristesFigur(hb, "geheim")
	if !wieFigurGueltig(geheimA) || !wieFigurGueltig(geheimB) || geheimA == geheimB {
		t.Fatalf("Geheimfiguren ungültig oder gleich: %q / %q", geheimA, geheimB)
	}
	if ha["sitz"] != float64(0) || hb["sitz"] != float64(1) {
		t.Fatalf("Sitze falsch: %v / %v", ha["sitz"], hb["sitz"])
	}
	if _, da := ha["gegnerGeheim"]; da {
		t.Fatalf("Host-Sicht enthält gegnerGeheim vor dem Ende")
	}
	if _, da := hb["gegnerGeheim"]; da {
		t.Fatalf("Gast-Sicht enthält gegnerGeheim vor dem Ende")
	}
	rohA := weristesRoh(t, code, a)
	rohB := weristesRoh(t, code, b)
	if !strings.Contains(rohA, `"geheim":"`+geheimA+`"`) {
		t.Fatalf("Host-Sicht ohne eigene Figur: %s", rohA)
	}
	if strings.Contains(rohB, `"geheim":"`+geheimA+`"`) || strings.Contains(rohB, geheimA) {
		t.Fatalf("Gast-Sicht enthält die Figur des Hosts: %s", rohB)
	}
	if strings.Contains(rohA, geheimB) {
		t.Fatalf("Host-Sicht enthält die Figur des Gasts")
	}
	if strings.Contains(rohA, "gegnerGeheim") || strings.Contains(rohB, "gegnerGeheim") || strings.Contains(rohB, `"geheim":"`+geheimB+`"`) == false {
		t.Fatalf("Geheimnisfelder vor dem Ende falsch")
	}

	// Zugwechsel: Gast ist nicht am Zug, Host fragt, Gast antwortet.
	if nr, text := mpAktion(t, "weristes", code, "frage", b, map[string]any{"frage": "Hat deine Person eine Brille?"}); nr != http.StatusConflict {
		t.Fatalf("Gast darf nicht vor dem Host fragen: %d %s", nr, text)
	}
	if nr, text := mpAktion(t, "weristes", code, "frage", a, map[string]any{"frage": "   "}); nr != http.StatusBadRequest {
		t.Fatalf("Leere Frage muss abgelehnt werden: %d %s", nr, text)
	}
	mpAktion(t, "weristes", code, "frage", a, map[string]any{"frage": "Hat deine Person eine Brille?"})
	_, _, ha = mpStand(t, "weristes", code, a)
	_, _, hb = mpStand(t, "weristes", code, b)
	if ha["phase"] != "antwort" || hb["phase"] != "antwort" || ha["amZug"] != a {
		t.Fatalf("Nach der Frage: phase %v/%v, amZug %v", ha["phase"], hb["phase"], ha["amZug"])
	}
	fa, _ := ha["offeneFrage"].(map[string]any)
	fb, _ := hb["offeneFrage"].(map[string]any)
	if fa == nil || fb == nil || fa["text"] != "Hat deine Person eine Brille?" || fb["text"] != fa["text"] {
		t.Fatalf("Offene Frage nicht für beide sichtbar: %v / %v", fa, fb)
	}
	if nr, text := mpAktion(t, "weristes", code, "frage", a, map[string]any{"frage": "Noch eine Frage?"}); nr != http.StatusConflict {
		t.Fatalf("Während der Antwort darf nicht gefragt werden: %d %s", nr, text)
	}
	if nr, text := mpAktion(t, "weristes", code, "antwort", a, map[string]any{"antwort": "ja"}); nr != http.StatusConflict {
		t.Fatalf("Fragender darf nicht selbst antworten: %d %s", nr, text)
	}
	if nr, text := mpAktion(t, "weristes", code, "antwort", b, map[string]any{"antwort": "vielleicht"}); nr != http.StatusBadRequest {
		t.Fatalf("Ungültige Antwort muss abgelehnt werden: %d %s", nr, text)
	}
	mpAktion(t, "weristes", code, "antwort", b, map[string]any{"antwort": "ja"})
	_, _, ha = mpStand(t, "weristes", code, a)
	_, _, hb = mpStand(t, "weristes", code, b)
	if ha["phase"] != "frage" || hb["phase"] != "frage" || ha["amZug"] != b || hb["amZug"] != b {
		t.Fatalf("Nach der Antwort muss der Gast am Zug sein: %v/%v %v/%v", ha["phase"], hb["phase"], ha["amZug"], hb["amZug"])
	}
	va, _ := ha["verlauf"].([]any)
	vb, _ := hb["verlauf"].([]any)
	if len(va) != 1 || len(vb) != 1 {
		t.Fatalf("Verlauf nicht bei beiden gleich: %d / %d", len(va), len(vb))
	}
	eintrag, _ := va[0].(map[string]any)
	if eintrag["art"] != "frage" || eintrag["frage"] != "Hat deine Person eine Brille?" || eintrag["antwort"] != "ja" ||
		eintrag["vonId"] != a || eintrag["vonSitz"] != float64(0) || eintrag["antwortName"] != "Ben" || eintrag["antwortSitz"] != float64(1) {
		t.Fatalf("Verlaufseintrag nicht eindeutig zugeordnet: %v", eintrag)
	}
	// Beide sehen denselben öffentlichen Verlauf und dieselbe offene Frage.
	gleichA, _ := json.Marshal(map[string]any{"verlauf": ha["verlauf"], "offeneFrage": ha["offeneFrage"]})
	gleichB, _ := json.Marshal(map[string]any{"verlauf": hb["verlauf"], "offeneFrage": hb["offeneFrage"]})
	if string(gleichA) != string(gleichB) {
		t.Fatalf("Öffentlicher Verlauf unterscheidet sich: %s / %s", gleichA, gleichB)
	}
	if nr, text := mpAktion(t, "weristes", code, "antwort", a, map[string]any{"antwort": "nein"}); nr != http.StatusConflict {
		t.Fatalf("Ohne offene Frage keine Antwort: %d %s", nr, text)
	}

	// Gast fragt, Host antwortet WEISS NICHT – danach ist der Host am Zug.
	mpAktion(t, "weristes", code, "frage", b, map[string]any{"frage": "Hat deine Person einen Bart?"})
	mpAktion(t, "weristes", code, "antwort", a, map[string]any{"antwort": "weiss_nicht"})
	_, _, ha = mpStand(t, "weristes", code, a)
	if ha["amZug"] != a {
		t.Fatalf("Nach der Antwort des Hosts muss der Host am Zug sein: %v", ha["amZug"])
	}
	va, _ = ha["verlauf"].([]any)
	if len(va) != 2 {
		t.Fatalf("Verlauf nach zwei Fragen: %d", len(va))
	}
	zweit, _ := va[1].(map[string]any)
	if zweit["vonId"] != b || zweit["antwort"] != "weiss_nicht" || zweit["antwortName"] != "Anna" {
		t.Fatalf("Zweiter Eintrag falsch: %v", zweit)
	}

	// Tipp: nur am eigenen Zug, nur bestätigt, falsch verliert sofort.
	if nr, text := mpAktion(t, "weristes", code, "tipp", b, map[string]any{"figur": "f05", "bestaetigt": true}); nr != http.StatusConflict {
		t.Fatalf("Gast darf nicht außer der Reihe tippen: %d %s", nr, text)
	}
	falsch := "f01"
	for _, k := range []string{geheimA, geheimB} {
		if falsch == k {
			falsch = "f02"
		}
	}
	if nr, text := mpAktion(t, "weristes", code, "tipp", a, map[string]any{"figur": falsch, "bestaetigt": false}); nr != http.StatusBadRequest {
		t.Fatalf("Tipp ohne Bestätigung muss abgelehnt werden: %d %s", nr, text)
	}
	if nr, text := mpAktion(t, "weristes", code, "tipp", a, map[string]any{"figur": "f99", "bestaetigt": true}); nr != http.StatusBadRequest {
		t.Fatalf("Unbekannte Figur muss abgelehnt werden: %d %s", nr, text)
	}
	mpAktion(t, "weristes", code, "tipp", a, map[string]any{"figur": falsch, "bestaetigt": true})
	_, _, ha = mpStand(t, "weristes", code, a)
	_, _, hb = mpStand(t, "weristes", code, b)
	if ha["status"] != "finished" || hb["status"] != "finished" || ha["phase"] != "ende" {
		t.Fatalf("Nach falschem Tipp nicht beendet: %v/%v %v", ha["status"], hb["status"], ha["phase"])
	}
	if ha["siegerId"] != b || hb["siegerId"] != b || ha["siegerSitz"] != float64(1) || ha["grund"] != "falsch" {
		t.Fatalf("Sieger nach falschem Tipp falsch: %v %v %v %v", ha["siegerId"], hb["siegerId"], ha["siegerSitz"], ha["grund"])
	}
	if ha["gegnerGeheim"] != geheimB || hb["gegnerGeheim"] != geheimA {
		t.Fatalf("Aufdeckung nach dem Ende falsch: %v / %v", ha["gegnerGeheim"], hb["gegnerGeheim"])
	}
	ra, _ := ha["verlauf"].([]any)
	letzter, _ := ra[len(ra)-1].(map[string]any)
	if letzter["art"] != "tipp" || letzter["figur"] != falsch || letzter["antwort"] != "falsch" || letzter["vonId"] != a {
		t.Fatalf("Tipp-Eintrag falsch: %v", letzter)
	}
	if nr, text := mpAktion(t, "weristes", code, "frage", a, map[string]any{"frage": "Weiter?"}); nr != http.StatusConflict {
		t.Fatalf("Nach dem Ende ist keine Frage möglich: %d %s", nr, text)
	}

	// Neue Runde: frische, verschiedene Geheimfiguren; der andere Spieler beginnt.
	if nr, text := mpAktion(t, "weristes", code, "neu", b, nil); nr != http.StatusOK {
		t.Fatalf("Neue Runde fehlgeschlagen: %d %s", nr, text)
	}
	_, _, ha = mpStand(t, "weristes", code, a)
	_, _, hb = mpStand(t, "weristes", code, b)
	if ha["status"] != "active" || ha["runde"] != float64(2) || ha["amZug"] != b || ha["phase"] != "frage" {
		t.Fatalf("Neue Runde falsch aufgesetzt: %v %v %v %v", ha["status"], ha["runde"], ha["amZug"], ha["phase"])
	}
	if ha["geheim"] == geheimA && hb["geheim"] == geheimB {
		t.Logf("Hinweis: Zufall zog dieselben Figuren wie in Runde 1")
	}
	if ha["geheim"] == hb["geheim"] || !wieFigurGueltig(weristesText(ha, "geheim")) || !wieFigurGueltig(weristesText(hb, "geheim")) {
		t.Fatalf("Neue Geheimfiguren ungültig: %v / %v", ha["geheim"], hb["geheim"])
	}
	if _, da := ha["gegnerGeheim"]; da {
		t.Fatalf("Neue Runde verrät die gegnerische Figur")
	}
	if nr, text := mpAktion(t, "weristes", code, "neu", a, nil); nr != http.StatusConflict {
		t.Fatalf("Neue Runde während laufender Partie muss abgelehnt werden: %d %s", nr, text)
	}
	// Richtiger Tipp des Gasts auf die Figur des Hosts gewinnt sofort.
	neuA := weristesText(ha, "geheim")
	neuB := weristesText(hb, "geheim")
	if nr, text := mpAktion(t, "weristes", code, "tipp", b, map[string]any{"figur": neuA, "bestaetigt": true}); nr != http.StatusOK {
		t.Fatalf("Richtiger Tipp abgelehnt: %d %s", nr, text)
	}
	_, _, hb = mpStand(t, "weristes", code, b)
	if hb["status"] != "finished" || hb["siegerId"] != b || hb["grund"] != "richtig" || hb["gegnerGeheim"] != neuA || hb["geheim"] != neuB {
		t.Fatalf("Richtiger Tipp / Aufdeckung falsch: %v", hb)
	}
}

func TestWerIstEsNurZweiSpieler(t *testing.T) {
	code, ids := mpRaum(t, "weristes", 2)
	a, b := ids[0], ids[1]
	mpAktion(t, "weristes", code, "create", a, nil)
	mpAktion(t, "weristes", code, "join", b, nil)
	if nr, text := mpAktion(t, "weristes", code, "join", b, nil); nr != http.StatusOK {
		t.Fatalf("Doppelter Beitritt desselben Spielers: %d %s", nr, text)
	}
	// Ein dritter Raumteilnehmer darf nicht am Tisch sitzen.
	mu.Lock()
	rooms[code].Players["c"] = Player{Name: "Carl", Last: time.Now(), LastAction: time.Now()}
	mu.Unlock()
	if nr, text := mpAktion(t, "weristes", code, "join", "c", nil); nr != http.StatusConflict {
		t.Fatalf("Dritter Spieler muss abgelehnt werden: %d %s", nr, text)
	}
	// Ohne zweiten Spieler kein Start.
	code2, ids2 := mpRaum(t, "weristes2", 1)
	mpAktion(t, "weristes", code2, "create", ids2[0], nil)
	if nr, text := mpAktion(t, "weristes", code2, "start", ids2[0], nil); nr != http.StatusConflict {
		t.Fatalf("Start allein muss abgelehnt werden: %d %s", nr, text)
	}
	// Unbekannte Aktion und unbekannter Raum.
	if nr, _ := mpAktion(t, "weristes", code, "zaubern", a, nil); nr != http.StatusBadRequest {
		t.Fatalf("Unbekannte Aktion: %d", nr)
	}
	if nr, _ := mpRuf(t, http.MethodGet, "/api/weristes?room=GIBTSNICHT&id=a", nil); nr != http.StatusNotFound {
		t.Fatalf("Unbekannter Raum: %d", nr)
	}
}

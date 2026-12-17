package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"
)

// minenSpielStarten legt einen Raum an, eröffnet eine Minensucher-Partie,
// lässt beide Spieler beitreten und startet sie.
func minenSpielStarten(t *testing.T, kennung, variante string) (string, []string, map[string]any) {
	t.Helper()
	code, ids := mpRaum(t, kennung, 2)
	if nr, text := mpAktion(t, "minensucher", code, "create", ids[0], map[string]any{"variante": variante}); nr != 200 {
		t.Fatalf("create: %d %s", nr, text)
	}
	if nr, text := mpAktion(t, "minensucher", code, "join", ids[1], nil); nr != 200 {
		t.Fatalf("join: %d %s", nr, text)
	}
	nr, text := mpAktion(t, "minensucher", code, "start", ids[0], nil)
	if nr != 200 {
		t.Fatalf("start: %d %s", nr, text)
	}
	return code, ids, minenAntwortSpiel(t, text)
}

func minenAntwortSpiel(t *testing.T, text string) map[string]any {
	t.Helper()
	var antwort map[string]any
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatalf("Antwort ist kein JSON: %.200s", text)
	}
	spiel, ok := antwort["game"].(map[string]any)
	if !ok || spiel == nil {
		t.Fatalf("Antwort ohne Spielstand: %.200s", text)
	}
	return spiel
}

func minenTestMinen(spiel map[string]any) map[int]bool {
	out := map[int]bool{}
	for _, v := range mpListe(spiel["minenFelder"]) {
		out[mpZahl(v)] = true
	}
	return out
}

func minenSicherFeld(spiel map[string]any, offen map[int]bool) int {
	mine := minenTestMinen(spiel)
	gesamt := mpZahl(spiel["spalten"]) * mpZahl(spiel["reihen"])
	for i := 0; i < gesamt; i++ {
		if !mine[i] && !offen[i] {
			return i
		}
	}
	return -1
}

func minenOffenVon(spiel map[string]any, id string) map[int]bool {
	out := map[int]bool{}
	for _, p := range mpListe(spiel["spieler"]) {
		if mpText(mpWert(p, "id")) != id {
			continue
		}
		for i, v := range mpListe(mpWert(p, "offen")) {
			if b, _ := v.(bool); b {
				out[i] = true
			}
		}
	}
	return out
}

func minenSpielerVon(spiel map[string]any, id string) map[string]any {
	for _, p := range mpListe(spiel["spieler"]) {
		if m, ok := p.(map[string]any); ok && mpText(m["id"]) == id {
			return m
		}
	}
	return nil
}

func minenFeldID(spiel map[string]any) string { return mpText(spiel["feldId"]) }
func minenFelderGleich(a, b map[string]any) bool {
	x, _ := json.Marshal(a["minenFelder"])
	y, _ := json.Marshal(b["minenFelder"])
	return string(x) == string(y) && minenFeldID(a) == minenFeldID(b)
}

// TestMinensucherGemeinsam prüft das gemeinsame Feld: identisches, einmal
// erzeugtes Minenfeld, sofort geteilte Aufdeckungen und Flaggen, gemeinsame
// Niederlage bei einer Mine und Variantenwechsel nur vor dem Start.
func TestMinensucherGemeinsam(t *testing.T) {
	code, ids, spiel := minenSpielStarten(t, "minengem", "gemeinsam")
	if mpText(spiel["variante"]) != "gemeinsam" {
		t.Fatalf("Variante %q", mpText(spiel["variante"]))
	}
	if mpZahl(spiel["spalten"]) != 9 || mpZahl(spiel["reihen"]) != 9 || mpZahl(spiel["minen"]) != 10 {
		t.Fatalf("Feldgröße %v×%v mit %v Minen", spiel["spalten"], spiel["reihen"], spiel["minen"])
	}
	_, _, sichtA := mpStand(t, "minensucher", code, ids[0])
	_, _, sichtB := mpStand(t, "minensucher", code, ids[1])
	if !minenFelderGleich(sichtA, sichtB) {
		t.Fatalf("Spieler sehen verschiedene Minenfelder")
	}

	// Aufdecken wirkt sofort für beide.
	feld := minenSicherFeld(sichtA, minenOffenVon(sichtA, ids[0]))
	if feld < 0 {
		t.Fatal("kein sicheres Feld gefunden")
	}
	if nr, text := mpAktion(t, "minensucher", code, "oeffnen", ids[0], map[string]any{"feld": feld}); nr != 200 {
		t.Fatalf("oeffnen: %d %s", nr, text)
	}
	_, _, nachA := mpStand(t, "minensucher", code, ids[0])
	_, _, nachB := mpStand(t, "minensucher", code, ids[1])
	offenA, offenB := minenOffenVon(nachA, ids[0]), minenOffenVon(nachB, ids[0])
	if len(offenA) == 0 || len(offenA) != len(offenB) || !minenOffenVon(nachA, ids[0])[feld] {
		t.Fatalf("Aufdeckung nicht geteilt: A %d, B %d", len(offenA), len(offenB))
	}
	x, _ := json.Marshal(nachA["spieler"])
	y, _ := json.Marshal(nachB["spieler"])
	if string(x) != string(y) {
		t.Fatalf("gemeinsame Spielstände unterscheiden sich:\nA %s\nB %s", x, y)
	}
	// Beide Fortschritte laufen mit.
	for _, id := range ids {
		p := minenSpielerVon(nachA, id)
		if mpZahl(p["fortschritt"]) != len(offenA) {
			t.Fatalf("%s: Fortschritt %v, offen %d", id, p["fortschritt"], len(offenA))
		}
	}

	// Flagge setzt der zweite Spieler, der erste sieht sie.
	flagFeld := minenSicherFeld(nachA, offenA)
	if nr, text := mpAktion(t, "minensucher", code, "flagge", ids[1], map[string]any{"feld": flagFeld}); nr != 200 {
		t.Fatalf("flagge: %d %s", nr, text)
	}
	_, _, mitFlagge := mpStand(t, "minensucher", code, ids[0])
	for _, id := range ids {
		p := minenSpielerVon(mitFlagge, id)
		flaggen := mpListe(p["flaggen"])
		gesetzt := false
		if len(flaggen) > flagFeld {
			gesetzt, _ = flaggen[flagFeld].(bool)
		}
		if !gesetzt {
			t.Fatalf("%s sieht Flagge auf Feld %d nicht", id, flagFeld)
		}
	}

	// Variante nur vor dem Start, nur der Gastgeber.
	code2, ids2 := mpRaum(t, "minenvor", 2)
	mpAktion(t, "minensucher", code2, "create", ids2[0], map[string]any{"variante": "gemeinsam"})
	mpAktion(t, "minensucher", code2, "join", ids2[1], nil)
	if nr, _ := mpAktion(t, "minensucher", code2, "variante", ids2[1], map[string]any{"variante": "gegeneinander"}); nr != 403 {
		t.Fatalf("Gast durfte die Variante wechseln: %d", nr)
	}
	if nr, text := mpAktion(t, "minensucher", code2, "variante", ids2[0], map[string]any{"variante": "gegeneinander"}); nr != 200 || mpText(minenAntwortSpiel(t, text)["variante"]) != "gegeneinander" {
		t.Fatalf("Gastgeber konnte nicht wechseln: %d %s", nr, text)
	}
	mpAktion(t, "minensucher", code2, "variante", ids2[0], map[string]any{"variante": "gemeinsam"})
	mpAktion(t, "minensucher", code2, "start", ids2[0], nil)
	if nr, _ := mpAktion(t, "minensucher", code2, "variante", ids2[0], map[string]any{"variante": "gegeneinander"}); nr != 409 {
		t.Fatalf("Variante nach dem Start wechselbar: %d", nr)
	}

	// Mine: gemeinsame Niederlage.
	mine := -1
	for f := range minenTestMinen(nachA) {
		mine = f
		break
	}
	nr, text := mpAktion(t, "minensucher", code, "oeffnen", ids[1], map[string]any{"feld": mine})
	if nr != 200 {
		t.Fatalf("Mine öffnen: %d %s", nr, text)
	}
	ende := minenAntwortSpiel(t, text)
	if mpText(ende["status"]) != "finished" || mpText(ende["ergebnis"]) != "verloren" {
		t.Fatalf("Nach Mine: status %q ergebnis %q", ende["status"], ende["ergebnis"])
	}
	for _, id := range ids {
		p := minenSpielerVon(ende, id)
		if b, _ := p["bombe"].(bool); !b {
			t.Fatalf("%s ohne Bombe-Kennzeichen", id)
		}
		if b, _ := p["fertig"].(bool); !b {
			t.Fatalf("%s nicht fertig", id)
		}
	}
	// Nach dem Ende ist kein Zug mehr möglich.
	if nr, _ := mpAktion(t, "minensucher", code, "oeffnen", ids[0], map[string]any{"feld": feld}); nr != 409 {
		t.Fatalf("Zug nach dem Ende erlaubt: %d", nr)
	}
}

// TestMinensucherGegeneinander prüft getrennte Fortschritte, gleiches Feld,
// Sichtbarkeit des Gegnerfortschritts, Bombenniederlage mit 300-ms-Fenster,
// Sichtbarkeitsschutz fremder Felder und Wiedereintritt.
func TestMinensucherGegeneinander(t *testing.T) {
	code, ids, _ := minenSpielStarten(t, "minengeg", "gegeneinander")
	_, _, sichtA := mpStand(t, "minensucher", code, ids[0])
	_, _, sichtB := mpStand(t, "minensucher", code, ids[1])
	if !minenFelderGleich(sichtA, sichtB) {
		t.Fatal("Spieler sehen verschiedene Minenfelder")
	}

	// A deckt auf; B sieht den Fortschritt, aber nicht As Felder.
	feld := minenSicherFeld(sichtA, minenOffenVon(sichtA, ids[0]))
	if nr, text := mpAktion(t, "minensucher", code, "oeffnen", ids[0], map[string]any{"feld": feld}); nr != 200 {
		t.Fatalf("oeffnen A: %d %s", nr, text)
	}
	_, _, nachA := mpStand(t, "minensucher", code, ids[0])
	_, _, nachB := mpStand(t, "minensucher", code, ids[1])
	aFort := mpZahl(minenSpielerVon(nachA, ids[0])["fortschritt"])
	if aFort == 0 || mpZahl(minenSpielerVon(nachB, ids[1])["fortschritt"]) != 0 {
		t.Fatalf("getrennte Fortschritte verletzt: A %d, B %d", aFort, mpZahl(minenSpielerVon(nachB, ids[1])["fortschritt"]))
	}
	if mpZahl(minenSpielerVon(nachB, ids[0])["fortschritt"]) != aFort {
		t.Fatalf("B sieht As Fortschritt nicht")
	}
	if _, da := minenSpielerVon(nachB, ids[0])["offen"]; da {
		t.Fatalf("B sieht As aufgedeckte Felder")
	}
	if _, da := minenSpielerVon(nachA, ids[0])["offen"]; !da {
		t.Fatalf("A sieht die eigenen Felder nicht")
	}
	// B flaggt; A sieht Bs Flagge nicht.
	flagFeld := minenSicherFeld(nachB, minenOffenVon(nachB, ids[1]))
	mpAktion(t, "minensucher", code, "flagge", ids[1], map[string]any{"feld": flagFeld})
	_, _, nachA2 := mpStand(t, "minensucher", code, ids[0])
	if _, da := minenSpielerVon(nachA2, ids[1])["flaggen"]; da {
		t.Fatalf("A sieht Bs Flaggen")
	}

	// B trifft eine Mine: erst bleibt die Partie im 300-ms-Fenster offen,
	// danach gewinnt A.
	mine := -1
	for f := range minenTestMinen(nachB) {
		mine = f
		break
	}
	nr, text := mpAktion(t, "minensucher", code, "oeffnen", ids[1], map[string]any{"feld": mine})
	if nr != 200 {
		t.Fatalf("Mine B: %d %s", nr, text)
	}
	zwischen := minenAntwortSpiel(t, text)
	if mpText(zwischen["status"]) != "active" {
		t.Fatalf("Fenster fehlt: status %q", zwischen["status"])
	}
	if b, _ := minenSpielerVon(zwischen, ids[1])["bombe"].(bool); !b {
		t.Fatal("Bs Bombe nicht vermerkt")
	}
	// A sieht den Bombentreffer des Gegners.
	_, _, aSicht := mpStand(t, "minensucher", code, ids[0])
	if b, _ := minenSpielerVon(aSicht, ids[1])["bombe"].(bool); !b {
		t.Fatal("A sieht Bs Bombentreffer nicht")
	}
	time.Sleep(minenBombeFenster + 40*time.Millisecond)
	_, _, endeA := mpStand(t, "minensucher", code, ids[0])
	_, _, endeB := mpStand(t, "minensucher", code, ids[1])
	if mpText(endeA["status"]) != "finished" || mpText(endeA["ergebnis"]) != "sieg" || mpText(endeA["sieger"]) != ids[0] || mpText(endeA["grund"]) != "bombe" {
		t.Fatalf("Nach Fenster (A): status %q ergebnis %q sieger %q grund %q",
			endeA["status"], endeA["ergebnis"], endeA["sieger"], endeA["grund"])
	}
	if mpText(endeB["sieger"]) != ids[0] {
		t.Fatalf("B sieht Sieger %q", endeB["sieger"])
	}
	if nr, _ := mpAktion(t, "minensucher", code, "oeffnen", ids[0], map[string]any{"feld": feld}); nr != 409 {
		t.Fatalf("Zug nach Sieg erlaubt: %d", nr)
	}

	// Wiedereintritt: B verlässt den Raum und kommt zurück – gleiches Feld,
	// gleicher Stand, Platz bleibt.
	alt := minenFeldID(endeB)
	mu.Lock()
	delete(rooms[code].Players, ids[1])
	mu.Unlock()
	if nr, text := mpRuf(t, http.MethodPost, "/api/presence?room="+code,
		map[string]any{"room": code, "id": ids[1], "name": mpNamen[1], "neu": true}); nr >= 300 {
		t.Fatalf("Wiedereintritt: %d %s", nr, text)
	}
	_, _, wieder := mpStand(t, "minensucher", code, ids[1])
	if minenFeldID(wieder) != alt || mpText(wieder["status"]) != "finished" || mpText(wieder["sieger"]) != ids[0] {
		t.Fatalf("Wiedereintritt verändert die Partie: feld %q (alt %q) status %q sieger %q",
			minenFeldID(wieder), alt, wieder["status"], wieder["sieger"])
	}

	// Ein Dritter im Raum ist nicht Teil der Partie.
	mu.Lock()
	rooms[code].Players["c"] = Player{Name: "Carl", Last: time.Now(), LastAction: time.Now()}
	mu.Unlock()
	if nr, _ := mpAktion(t, "minensucher", code, "reset", "c", nil); nr != 403 {
		t.Fatalf("Fremder durfte neu starten: %d", nr)
	}
}

// TestMinensucherGleichzeitig prüft das eindeutige Unentschieden: Treffen
// beide innerhalb des 300-ms-Fensters eine Mine, gewinnt niemand.
func TestMinensucherGleichzeitig(t *testing.T) {
	code, ids, spiel := minenSpielStarten(t, "minengl", "gegeneinander")
	mine := -1
	for f := range minenTestMinen(spiel) {
		mine = f
		break
	}
	nr1, text1 := mpAktion(t, "minensucher", code, "oeffnen", ids[0], map[string]any{"feld": mine})
	if nr1 != 200 {
		t.Fatalf("A Mine: %d %s", nr1, text1)
	}
	if mpText(minenAntwortSpiel(t, text1)["status"]) != "active" {
		t.Fatal("Fenster nach erstem Treffer fehlt")
	}
	nr2, text2 := mpAktion(t, "minensucher", code, "oeffnen", ids[1], map[string]any{"feld": mine})
	if nr2 != 200 {
		t.Fatalf("B Mine im Fenster: %d %s", nr2, text2)
	}
	ende := minenAntwortSpiel(t, text2)
	if mpText(ende["status"]) != "finished" || mpText(ende["ergebnis"]) != "unentschieden" ||
		mpText(ende["sieger"]) != "draw" || mpText(ende["grund"]) != "gleichzeitig-bombe" {
		t.Fatalf("Gleichzeitig: status %q ergebnis %q sieger %q grund %q",
			ende["status"], ende["ergebnis"], ende["sieger"], ende["grund"])
	}
	for _, id := range ids {
		p := minenSpielerVon(ende, id)
		if b, _ := p["bombe"].(bool); !b {
			t.Fatalf("%s ohne Bombe", id)
		}
		if b, _ := p["fertig"].(bool); !b {
			t.Fatalf("%s nicht fertig", id)
		}
	}
	// Danach ist die Partie zu.
	time.Sleep(minenBombeFenster + 30*time.Millisecond)
	_, _, nach := mpStand(t, "minensucher", code, ids[0])
	if mpText(nach["sieger"]) != "draw" {
		t.Fatalf("Unentschieden wurde überschrieben: sieger %q", nach["sieger"])
	}
	if nr, _ := mpAktion(t, "minensucher", code, "oeffnen", ids[1], map[string]any{"feld": mine}); nr != 409 {
		t.Fatalf("Zug nach Unentschieden erlaubt: %d", nr)
	}
}

// TestMinensucherSieg prüft: Alle sicheren Felder aufdecken gewinnt; der
// Gegner behält seinen eigenen Fortschritt. Dazu eine neue Runde (reset) mit
// neuem, serverseitig erzeugtem Feld.
func TestMinensucherSieg(t *testing.T) {
	code, ids, spiel := minenSpielStarten(t, "minensieg", "gegeneinander")
	altFeld := minenFeldID(spiel)
	mine := minenTestMinen(spiel)
	gesamt := mpZahl(spiel["spalten"]) * mpZahl(spiel["reihen"])
	// B deckt ein sicheres Feld auf.
	for i := 0; i < gesamt; i++ {
		if !mine[i] {
			mpAktion(t, "minensucher", code, "oeffnen", ids[1], map[string]any{"feld": i})
			break
		}
	}
	_, _, bStand := mpStand(t, "minensucher", code, ids[1])
	bFort := mpZahl(minenSpielerVon(bStand, ids[1])["fortschritt"])
	if bFort == 0 {
		t.Fatal("B hat kein Feld aufgedeckt")
	}
	// A deckt alle sicheren Felder auf.
	for i := 0; i < gesamt; i++ {
		if mine[i] {
			continue
		}
		mpAktion(t, "minensucher", code, "oeffnen", ids[0], map[string]any{"feld": i})
	}
	_, _, ende := mpStand(t, "minensucher", code, ids[0])
	if mpText(ende["status"]) != "finished" || mpText(ende["ergebnis"]) != "sieg" ||
		mpText(ende["sieger"]) != ids[0] || mpText(ende["grund"]) != "alle-felder" {
		t.Fatalf("Sieg: status %q ergebnis %q sieger %q grund %q",
			ende["status"], ende["ergebnis"], ende["sieger"], ende["grund"])
	}
	aFort := mpZahl(minenSpielerVon(ende, ids[0])["fortschritt"])
	ziel := gesamt - mpZahl(ende["minen"])
	if aFort != ziel {
		t.Fatalf("A Fortschritt %d, erwartet %d", aFort, ziel)
	}
	if bFort2 := mpZahl(minenSpielerVon(ende, ids[1])["fortschritt"]); bFort2 != bFort {
		t.Fatalf("B Fortschritt verändert: %d statt %d", bFort2, bFort)
	}

	// Neue Runde: neues Feld, genau einmal erzeugt, beide Fortschritte 0.
	nr, text := mpAktion(t, "minensucher", code, "reset", ids[1], nil)
	if nr != 200 {
		t.Fatalf("reset: %d %s", nr, text)
	}
	neu := minenAntwortSpiel(t, text)
	if minenFeldID(neu) == altFeld {
		t.Fatal("reset hat kein neues Feld erzeugt")
	}
	if mpText(neu["status"]) != "active" || len(mpListe(neu["minenFelder"])) != 10 {
		t.Fatalf("reset: status %q, %d Minen", neu["status"], len(mpListe(neu["minenFelder"])))
	}
	for _, id := range ids {
		p := minenSpielerVon(neu, id)
		if mpZahl(p["fortschritt"]) != 0 || p["fertig"] == true || p["bombe"] == true {
			t.Fatalf("reset lässt Zustand von %s stehen: %v", id, p)
		}
	}
	_, _, bNeu := mpStand(t, "minensucher", code, ids[1])
	if !minenFelderGleich(neu, bNeu) {
		t.Fatal("nach reset sehen beide verschiedene Felder")
	}
}

// TestMinensucherIdempotenz schickt dieselbe Marke (X-Aktion) zweimal:
// die Flagge wird nur einmal umgeschaltet, die Antwort ist dieselbe.
func TestMinensucherIdempotenz(t *testing.T) {
	code, ids, spiel := minenSpielStarten(t, "minenidem", "gemeinsam")
	feld := minenSicherFeld(spiel, minenOffenVon(spiel, ids[0]))
	token := mpToken(code, ids[0])
	ziel := "/api/minensucher?room=" + code + "&action=flagge&token=" + token
	koerper := `{"id":"` + ids[0] + `","feld":` + strconv.Itoa(feld) + `}`
	sende := func() (int, string) {
		req := httptest.NewRequest(http.MethodPost, ziel, strings.NewReader(koerper))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-Aktion", "minen-idem-1")
		rec := httptest.NewRecorder()
		routes().ServeHTTP(rec, req)
		return rec.Code, strings.TrimSpace(rec.Body.String())
	}
	nr1, text1 := sende()
	if nr1 != 200 {
		t.Fatalf("erste Flagge: %d %s", nr1, text1)
	}
	nr2, text2 := sende()
	if nr2 != 200 || text1 != text2 {
		t.Fatalf("Wiederholung: %d (Text gleich: %v)", nr2, text1 == text2)
	}
	_, _, stand := mpStand(t, "minensucher", code, ids[0])
	for _, p := range mpListe(stand["spieler"]) {
		m := p.(map[string]any)
		flaggen := mpListe(m["flaggen"])
		if len(flaggen) <= feld || flaggen[feld] != true {
			t.Fatalf("Flagge wurde doppelt umgeschaltet: %v", flaggen[feld])
		}
	}
}

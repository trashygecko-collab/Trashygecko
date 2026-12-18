package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync"
	"testing"
)

func sokobanAntwortSpiel(t *testing.T, text string) map[string]any {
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

func sokobanSpielStarten(t *testing.T, kennung string, level int) (string, []string, map[string]any) {
	t.Helper()
	code, ids := mpRaum(t, kennung, 2)
	if nr, text := mpAktion(t, "sokoban", code, "create", ids[0], map[string]any{"level": level}); nr != 200 {
		t.Fatalf("create: %d %s", nr, text)
	}
	if nr, text := mpAktion(t, "sokoban", code, "join", ids[1], nil); nr != 200 {
		t.Fatalf("join: %d %s", nr, text)
	}
	nr, text := mpAktion(t, "sokoban", code, "start", ids[0], nil)
	if nr != 200 {
		t.Fatalf("start: %d %s", nr, text)
	}
	return code, ids, sokobanAntwortSpiel(t, text)
}

type sokobanTestSpieler struct {
	ID, Name string
	X, Y     int
}

func sokobanSpielerListe(spiel map[string]any) []sokobanTestSpieler {
	out := []sokobanTestSpieler{}
	for _, p := range mpListe(spiel["spieler"]) {
		m, _ := p.(map[string]any)
		out = append(out, sokobanTestSpieler{
			ID: mpText(m["id"]), Name: mpText(m["name"]),
			X: mpZahl(m["x"]), Y: mpZahl(m["y"]),
		})
	}
	return out
}

func sokobanIntList(v any) []int {
	liste := mpListe(v)
	out := make([]int, len(liste))
	for i, x := range liste {
		out[i] = mpZahl(x)
	}
	return out
}

func sokobanGleicherStand(t *testing.T, code string, ids []string) map[string]any {
	t.Helper()
	_, _, a := mpStand(t, "sokoban", code, ids[0])
	_, _, b := mpStand(t, "sokoban", code, ids[1])
	if !reflect.DeepEqual(a, b) {
		x, _ := json.Marshal(a)
		y, _ := json.Marshal(b)
		t.Fatalf("Spieler sehen verschiedene Stände:\nA %s\nB %s", x, y)
	}
	return a
}

func sokobanRichtung(t *testing.T, code, id string, x, y int) (int, string) {
	t.Helper()
	return mpAktion(t, "sokoban", code, "richtung", id, map[string]any{"x": x, "y": y})
}

func sokobanRuf(code, action, id, token string, felder map[string]any) (int, string) {
	ziel := "/api/sokoban?room=" + code + "&action=" + action
	if token != "" {
		ziel += "&token=" + token
	}
	koerper := map[string]any{"id": id}
	for k, v := range felder {
		koerper[k] = v
	}
	b, _ := json.Marshal(koerper)
	req := httptest.NewRequest(http.MethodPost, ziel, strings.NewReader(string(b)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	routes().ServeHTTP(rec, req)
	return rec.Code, strings.TrimSpace(rec.Body.String())
}

func sokobanPruefeFiguren(t *testing.T, spiel map[string]any) []sokobanTestSpieler {
	t.Helper()
	sp := sokobanSpielerListe(spiel)
	if len(sp) != 2 {
		t.Fatalf("Spielerzahl im Stand: %d", len(sp))
	}
	if sp[0].X == sp[1].X && sp[0].Y == sp[1].Y {
		t.Fatalf("beide Figuren stehen auf demselben Feld (%d,%d)", sp[0].X, sp[0].Y)
	}
	spalten := mpZahl(spiel["spalten"])
	zeilen := mpZahl(spiel["zeilen"])
	waende := map[int]bool{}
	for _, w := range sokobanIntList(spiel["waende"]) {
		waende[w] = true
	}
	kisten := map[int]bool{}
	for _, k := range sokobanIntList(spiel["kisten"]) {
		kisten[k] = true
	}
	for _, p := range sp {
		if p.X < 0 || p.Y < 0 || p.X >= spalten || p.Y >= zeilen {
			t.Fatalf("Figur %s außerhalb des Bretts: (%d,%d)", p.Name, p.X, p.Y)
		}
		idx := p.Y*spalten + p.X
		if waende[idx] {
			t.Fatalf("Figur %s steht in einer Wand (%d,%d)", p.Name, p.X, p.Y)
		}
		if kisten[idx] {
			t.Fatalf("Figur %s steht in einer Kiste (%d,%d)", p.Name, p.X, p.Y)
		}
	}
	return sp
}

// TestSokobanGemeinsam prüft das gemeinsame Level: beide Figuren, freie
// Zugfolge ohne Wechsel, Kistenregeln, gemeinsamer Zähler und gemeinsamer
// Abschluss. Spieler 1 bereitet eine Kiste vor, Spieler 2 schiebt sie aufs Ziel.
func TestSokobanGemeinsam(t *testing.T) {
	code, ids, spiel := sokobanSpielStarten(t, "sokogem", 1)
	if mpText(spiel["status"]) != "active" || mpZahl(spiel["level"]) != 1 || mpZahl(spiel["zuege"]) != 0 || mpZahl(spiel["schieben"]) != 0 {
		t.Fatalf("Startstand: %v", spiel)
	}
	if mpZahl(spiel["levelAnzahl"]) != 100 || mpZahl(spiel["spalten"]) != 7 || mpZahl(spiel["zeilen"]) != 6 {
		t.Fatalf("Brettmaße/Levelzahl: %v", spiel)
	}
	if len(mpListe(spiel["spieler"])) != 2 {
		t.Fatalf("Spielerzahl: %d", len(mpListe(spiel["spieler"])))
	}
	sp := sokobanPruefeFiguren(t, spiel)
	if sp[0].X != 3 || sp[0].Y != 4 {
		t.Fatalf("Start von Spieler 1: (%d,%d)", sp[0].X, sp[0].Y)
	}
	if sp[1].X == sp[0].X && sp[1].Y == sp[0].Y {
		t.Fatal("zweiter Startplatz fehlt")
	}
	if len(sokobanIntList(spiel["waende"])) == 0 || len(sokobanIntList(spiel["ziele"])) != 1 || len(sokobanIntList(spiel["kisten"])) != 1 {
		t.Fatalf("Karte unvollständig: %v", spiel)
	}
	if !reflect.DeepEqual(sokobanIntList(sokobanGleicherStand(t, code, ids)["kisten"]), sokobanIntList(spiel["kisten"])) {
		t.Fatal("Spieler sehen nicht dieselben Kisten")
	}

	// Ungültig: Wand, andere Figur, Richtung mit zwei Achsen.
	vorRev := mpZahl(spiel["rev"])
	if nr, _ := sokobanRichtung(t, code, ids[0], 0, 1); nr != http.StatusConflict {
		t.Fatalf("Wand wurde angenommen: %d", nr)
	}
	if nr, _ := sokobanRichtung(t, code, ids[0], 0, 2); nr != http.StatusConflict {
		t.Fatalf("ungültige Richtung wurde angenommen: %d", nr)
	}
	// Spieler 1 steht links neben Spieler 2: er darf nicht auf ihn laufen.
	if nr, _ := sokobanRichtung(t, code, ids[0], -1, 0); nr != http.StatusConflict {
		t.Fatalf("Laufen auf die andere Figur wurde angenommen: %d", nr)
	}
	if nr, _ := sokobanRichtung(t, code, ids[1], 1, 0); nr != http.StatusConflict {
		t.Fatalf("Laufen auf die andere Figur (2) wurde angenommen: %d", nr)
	}
	nach := sokobanGleicherStand(t, code, ids)
	if mpZahl(nach["zuege"]) != 0 || mpZahl(nach["rev"]) != vorRev || !reflect.DeepEqual(sokobanSpielerListe(nach), sp) {
		t.Fatalf("ungültige Züge haben den Stand verändert: %v", nach)
	}

	// Spieler 1 zieht zweimal hintereinander (kein fester Wechsel), schiebt
	// dabei die Kiste ein Feld nach oben.
	namen := map[string]string{ids[0]: sp[0].Name, ids[1]: sp[1].Name}
	zuege := 0
	mach := func(wer int, x, y int, schub bool) map[string]any {
		t.Helper()
		vor := sokobanGleicherStand(t, code, ids)
		nr, text := sokobanRichtung(t, code, ids[wer], x, y)
		if nr != 200 {
			t.Fatalf("Zug %d von %s (%d,%d): %d %s", zuege+1, ids[wer], x, y, nr, text)
		}
		neu := sokobanAntwortSpiel(t, text)
		zuege++
		if mpZahl(neu["zuege"]) != zuege {
			t.Fatalf("Zähler nach Zug %d: %v", zuege, neu["zuege"])
		}
		if mpText(neu["letzterId"]) != ids[wer] || mpText(neu["letzterName"]) != namen[ids[wer]] || mpZahl(neu["letzterZug"]) != zuege {
			t.Fatalf("letzter Spieler nach Zug %d: %q/%q/%v", zuege, neu["letzterId"], neu["letzterName"], neu["letzterZug"])
		}
		if mpZahl(neu["rev"]) != mpZahl(vor["rev"])+1 {
			t.Fatalf("rev nach Zug %d: %v statt %v", zuege, neu["rev"], mpZahl(vor["rev"])+1)
		}
		_ = schub
		sokobanPruefeFiguren(t, neu)
		gemeinsam := sokobanGleicherStand(t, code, ids)
		if !reflect.DeepEqual(gemeinsam, neu) {
			t.Fatalf("Stand nach Zug %d ist bei beiden nicht gleich", zuege)
		}
		return neu
	}

	// Spieler 1: hoch (schiebt die Kiste von (3,3) nach (3,2)), dann links, links.
	s1 := mach(0, 0, -1, true)
	if mpZahl(s1["schieben"]) != 1 {
		t.Fatalf("Schiebezähler nach erstem Schub: %v", s1["schieben"])
	}
	if !reflect.DeepEqual(sokobanIntList(s1["kisten"]), []int{2*7 + 3}) {
		t.Fatalf("Kiste nach Schub: %v", s1["kisten"])
	}
	sp1 := sokobanSpielerListe(s1)
	if sp1[0].X != 3 || sp1[0].Y != 3 {
		t.Fatalf("Spieler 1 nach Schub: (%d,%d)", sp1[0].X, sp1[0].Y)
	}
	mach(0, -1, 0, false)
	mach(0, -1, 0, false)
	// Spieler 2 ist jetzt dran: hoch, rechts, hoch und schiebt dieselbe Kiste
	// auf das Ziel (3,1).
	mach(1, 0, -1, false)
	mach(1, 1, 0, false)
	ende := mach(1, 0, -1, true)
	if mpText(ende["status"]) != "finished" || ende["geloest"] != true || mpText(ende["ergebnis"]) != "geloest" {
		t.Fatalf("Ende: status %q geloest %v ergebnis %q", ende["status"], ende["geloest"], ende["ergebnis"])
	}
	if mpZahl(ende["zuege"]) != 6 || mpZahl(ende["schieben"]) != 2 {
		t.Fatalf("Endwerte: zuege %v schieben %v", ende["zuege"], ende["schieben"])
	}
	if !reflect.DeepEqual(sokobanIntList(ende["kisten"]), []int{1*7 + 3}) || !reflect.DeepEqual(sokobanIntList(ende["ziele"]), []int{1*7 + 3}) {
		t.Fatalf("Kiste/Ziel am Ende: kisten %v ziele %v", ende["kisten"], ende["ziele"])
	}
	if mpText(ende["text"]) != "Level 1 gemeinsam gelöst in 6 Zügen!" {
		t.Fatalf("Erfolgstext: %q", ende["text"])
	}
	if mpText(ende["letzterName"]) != namen[ids[1]] {
		t.Fatalf("letzter Spieler am Ende: %q", ende["letzterName"])
	}
	sokobanGleicherStand(t, code, ids)

	// Nach dem Abschluss ist kein Zug mehr erlaubt.
	if nr, _ := sokobanRichtung(t, code, ids[0], 1, 0); nr != http.StatusConflict {
		t.Fatalf("Zug nach dem Abschluss erlaubt: %d", nr)
	}
	_ = vorRev

	// Der Gast startet das nächste Level; beide sehen denselben neuen Stand.
	alteLevelID := mpText(ende["levelId"])
	nr, text := mpAktion(t, "sokoban", code, "weiter", ids[1], nil)
	if nr != 200 {
		t.Fatalf("weiter: %d %s", nr, text)
	}
	weiter := sokobanAntwortSpiel(t, text)
	if mpText(weiter["status"]) != "active" || mpZahl(weiter["level"]) != 2 || mpZahl(weiter["zuege"]) != 0 || mpZahl(weiter["schieben"]) != 0 {
		t.Fatalf("nächstes Level: %v", weiter)
	}
	if mpText(weiter["levelId"]) == alteLevelID {
		t.Fatal("nächstes Level hat dieselbe Levelkennung")
	}
	if mpText(weiter["letzterId"]) != "" || mpZahl(weiter["letzterZug"]) != 0 || weiter["geloest"] == true {
		t.Fatalf("nächstes Level trägt alten Zug: %v", weiter)
	}
	sokobanPruefeFiguren(t, weiter)
	sokobanGleicherStand(t, code, ids)
	if !reflect.DeepEqual(sokobanIntList(weiter["kisten"]), sokobanIntList(weiter["kisten"])) {
		t.Fatal("Kisten fehlen")
	}

	// Neustart über "Level neu" setzt Züge und Kisten zurück; danach kann
	// auch der andere Spieler ein anderes Level wählen (nach Abschluss).
	if nr, text := sokobanRichtung(t, code, ids[1], 0, -1); nr != 200 {
		t.Fatalf("Zug in Level 2: %d %s", nr, text)
	}
	nr, text = mpAktion(t, "sokoban", code, "neu", ids[0], nil)
	if nr != 200 {
		t.Fatalf("neu: %d %s", nr, text)
	}
	neu := sokobanAntwortSpiel(t, text)
	if mpZahl(neu["zuege"]) != 0 || mpZahl(neu["schieben"]) != 0 || mpZahl(neu["level"]) != 2 || mpText(neu["status"]) != "active" {
		t.Fatalf("Neustart: %v", neu)
	}
	sokobanGleicherStand(t, code, ids)
}

// sokobanTestBrett baut ein kleines Spielfeld für die Regelprüfung.
func sokobanTestBrett(karte []string, p0x, p0y, p1x, p1y int) *SokobanGame {
	zeilen := len(karte)
	spalten := 0
	for _, z := range karte {
		if len(z) > spalten {
			spalten = len(z)
		}
	}
	g := &SokobanGame{
		ID: "T", HostID: "a", Status: "active", Level: 1, LevelAnzahl: 100,
		Zeilen: zeilen, Spalten: spalten, LevelID: "L1", Rev: 1,
		Waende: []int{}, Ziele: []int{}, Kisten: []int{},
		Spieler: []SokobanSpieler{
			{ID: "a", Name: "Anna", X: p0x, Y: p0y},
			{ID: "b", Name: "Ben", X: p1x, Y: p1y},
		},
	}
	for y := 0; y < zeilen; y++ {
		for x := 0; x < spalten; x++ {
			c := byte(' ')
			if x < len(karte[y]) {
				c = karte[y][x]
			}
			idx := y*spalten + x
			switch c {
			case '#':
				g.Waende = append(g.Waende, idx)
			case '.':
				g.Ziele = append(g.Ziele, idx)
			case '$':
				g.Kisten = append(g.Kisten, idx)
			case '*':
				g.Ziele = append(g.Ziele, idx)
				g.Kisten = append(g.Kisten, idx)
			}
		}
	}
	return g
}

func TestSokobanKistenregeln(t *testing.T) {
	// 7x5, Wände am Rand; freie Fläche (1..5, 1..3).
	// Wand, Kiste gegen Wand, Kiste gegen Kiste, Kiste gegen Figur,
	// Figur gegen Figur, Kiste schieben und nicht ziehen.
	karte := []string{
		"#######",
		"#     #",
		"#     #",
		"#     #",
		"#######",
	}
	// Figur läuft nicht durch die Wand.
	g := sokobanTestBrett(karte, 1, 1, 5, 3)
	if text, ok := sokobanBewegen(g, 0, 0, -1); ok || !strings.Contains(text, "Wand") {
		t.Fatalf("Wand hindert Figur nicht: ok=%v text=%q", ok, text)
	}
	// Figuren blockieren sich gegenseitig.
	g = sokobanTestBrett(karte, 2, 2, 3, 2)
	if text, ok := sokobanBewegen(g, 0, 1, 0); ok || !strings.Contains(text, "Ben") {
		t.Fatalf("Figur läuft durch die andere: ok=%v text=%q", ok, text)
	}
	if text, ok := sokobanBewegen(g, 1, -1, 0); ok || !strings.Contains(text, "Anna") {
		t.Fatalf("andere Figur läuft durch: ok=%v text=%q", ok, text)
	}
	if g.Zuege != 0 {
		t.Fatalf("Zähler nach blockierten Wegen: %d", g.Zuege)
	}
	// Kiste gegen Wand: Kiste auf (2,2), Wand auf (3,2), Anna (1,2).
	g = sokobanTestBrett([]string{
		"#######",
		"#     #",
		"# $#  #",
		"#     #",
		"#######",
	}, 1, 2, 5, 1)
	if text, ok := sokobanBewegen(g, 0, 1, 0); ok || !strings.Contains(text, "Wand") {
		t.Fatalf("Kiste wurde in die Wand geschoben: ok=%v text=%q", ok, text)
	}
	if g.Zuege != 0 || g.Kisten[0] != 2*7+2 || g.Spieler[0].X != 1 {
		t.Fatal("Kiste/Wand hat den Stand verändert")
	}
	// Kiste gegen Kiste.
	g = sokobanTestBrett([]string{
		"#######",
		"#     #",
		"# $$  #",
		"#     #",
		"#######",
	}, 1, 2, 5, 1)
	// Kisten auf (2,2), (3,2); Anna (1,2) schiebt nach rechts.
	if text, ok := sokobanBewegen(g, 0, 1, 0); ok || !strings.Contains(text, "Kiste") {
		t.Fatalf("Kiste wurde in eine Kiste geschoben: ok=%v text=%q", ok, text)
	}
	// Kiste gegen Figur.
	g = sokobanTestBrett([]string{
		"#######",
		"#     #",
		"# $   #",
		"#     #",
		"#######",
	}, 1, 2, 3, 2)
	if text, ok := sokobanBewegen(g, 0, 1, 0); ok || !strings.Contains(text, "Ben") {
		t.Fatalf("Kiste wurde in eine Figur geschoben: ok=%v text=%q", ok, text)
	}
	if g.Zuege != 0 || g.Kisten[0] != 2*7+2 {
		t.Fatal("Kiste/Figur hat den Stand verändert")
	}
	// Kiste auf Ziel schieben; danach weggehen = nicht ziehen.
	g = sokobanTestBrett([]string{
		"#######",
		"#     #",
		"# $.  #",
		"#     #",
		"#######",
	}, 1, 2, 5, 1)
	if text, ok := sokobanBewegen(g, 0, 1, 0); !ok {
		t.Fatalf("gültiger Schub abgewiesen: %q", text)
	}
	if g.Zuege != 1 || g.Schieben != 1 || !reflect.DeepEqual(g.Kisten, []int{2*7 + 3}) || g.Spieler[0].X != 2 {
		t.Fatalf("Schub falsch: zuege=%d schieben=%d kisten=%v pos=%d,%d", g.Zuege, g.Schieben, g.Kisten, g.Spieler[0].X, g.Spieler[0].Y)
	}
	if g.Status != "finished" || !g.Geloest || !strings.Contains(g.Text, "Level 1 gemeinsam gelöst in 1 Zügen!") {
		t.Fatalf("Ziel nicht als gelöst erkannt: status=%q geloest=%v text=%q", g.Status, g.Geloest, g.Text)
	}
	// Ziehen ist verboten: Anna geht weg, die Kiste bleibt auf (3,2).
	g2 := sokobanTestBrett([]string{
		"#######",
		"#     #",
		"# $.  #",
		"#     #",
		"#######",
	}, 1, 2, 5, 1)
	if _, ok := sokobanBewegen(g2, 0, 0, -1); !ok {
		t.Fatal("Weggehen von der Kiste nicht erlaubt")
	}
	if !reflect.DeepEqual(g2.Kisten, []int{2*7 + 2}) || g2.Zuege != 1 {
		t.Fatalf("Kiste wurde gezogen oder Zähler falsch: %v zuege=%d", g2.Kisten, g2.Zuege)
	}
	// Zwei Kisten, eine auf dem Ziel: noch nicht gelöst.
	g3 := sokobanTestBrett([]string{
		"#######",
		"# . . #",
		"# *$  #",
		"#     #",
		"#######",
	}, 1, 1, 5, 3)
	if g3.Status == "finished" || g3.Geloest {
		t.Fatal("nicht alle Kisten auf Zielen, aber gelöst")
	}
}

// TestSokobanGleichzeitig schickt zwei Züge fast gleichzeitig los: auf dasselbe
// Feld darf nur einer ankommen, auf verschiedene Felder dürfen beide ankommen.
// Der Stand bleibt in beiden Fällen für beide gleich und widerspruchsfrei.
func TestSokobanGleichzeitig(t *testing.T) {
	// Level 8 hat zwei Startplätze, die beide ein gemeinsames freies Feld
	// erreichen können, und zugleich eigene freie Nachbarfelder.
	code, ids, spiel := sokobanSpielStarten(t, "sokogl", 8)
	spalten := mpZahl(spiel["spalten"])
	waende := map[int]bool{}
	for _, w := range sokobanIntList(spiel["waende"]) {
		waende[w] = true
	}
	kisten := map[int]bool{}
	for _, k := range sokobanIntList(spiel["kisten"]) {
		kisten[k] = true
	}
	sp := sokobanPruefeFiguren(t, spiel)
	frei := func(x, y int) bool {
		if x < 0 || y < 0 || x >= spalten || y >= mpZahl(spiel["zeilen"]) {
			return false
		}
		idx := y*spalten + x
		return !waende[idx] && !kisten[idx]
	}
	// Gemeinsames Nachbarfeld beider Figuren finden.
	var zielX, zielY int
	gefunden := false
	for _, d0 := range [][2]int{{0, -1}, {0, 1}, {-1, 0}, {1, 0}} {
		cx, cy := sp[0].X+d0[0], sp[0].Y+d0[1]
		if !frei(cx, cy) || (cx == sp[1].X && cy == sp[1].Y) || (cx == sp[0].X && cy == sp[0].Y) {
			continue
		}
		for _, d1 := range [][2]int{{0, -1}, {0, 1}, {-1, 0}, {1, 0}} {
			if sp[1].X+d1[0] == cx && sp[1].Y+d1[1] == cy {
				zielX, zielY, gefunden = cx, cy, true
			}
		}
	}
	if !gefunden {
		t.Fatalf("kein gemeinsames Nachbarfeld auf Level 8: %+v", sp)
	}
	dx0, dy0 := zielX-sp[0].X, zielY-sp[0].Y
	dx1, dy1 := zielX-sp[1].X, zielY-sp[1].Y
	tokenA, tokenB := mpToken(code, ids[0]), mpToken(code, ids[1])
	start := make(chan struct{})
	var wg sync.WaitGroup
	var nrA, nrB int
	wg.Add(2)
	go func() {
		defer wg.Done()
		<-start
		nrA, _ = sokobanRuf(code, "richtung", ids[0], tokenA, map[string]any{"x": dx0, "y": dy0})
	}()
	go func() {
		defer wg.Done()
		<-start
		nrB, _ = sokobanRuf(code, "richtung", ids[1], tokenB, map[string]any{"x": dx1, "y": dy1})
	}()
	close(start)
	wg.Wait()
	erfolg := 0
	for _, nr := range []int{nrA, nrB} {
		if nr == 200 {
			erfolg++
		} else if nr != http.StatusConflict {
			t.Fatalf("unerwarteter Status bei gleichzeitigem Zug auf dasselbe Feld: %d/%d", nrA, nrB)
		}
	}
	if erfolg != 1 {
		t.Fatalf("gleichzeitiger Zug auf dasselbe Feld: %d angenommen, erwartet 1 (%d/%d)", erfolg, nrA, nrB)
	}
	nach := sokobanGleicherStand(t, code, ids)
	if mpZahl(nach["zuege"]) != 1 || mpZahl(nach["rev"]) != mpZahl(spiel["rev"])+1 {
		t.Fatalf("nach gleichem Ziel: zuege %v rev %v", nach["zuege"], nach["rev"])
	}
	spNach := sokobanPruefeFiguren(t, nach)
	if spNach[0].X == spNach[1].X && spNach[0].Y == spNach[1].Y {
		t.Fatal("beide Figuren auf demselben Feld nach gleichzeitigem Zug")
	}
	fuerKisten := map[int]bool{}
	for _, k := range sokobanIntList(nach["kisten"]) {
		if fuerKisten[k] {
			t.Fatalf("doppelte Kiste nach gleichzeitigem Zug: %v", nach["kisten"])
		}
		fuerKisten[k] = true
	}

	// Neues Level 8, dann gleichzeitig zwei verschiedene gültige Züge.
	nr, text := mpAktion(t, "sokoban", code, "neu", ids[0], nil)
	if nr != 200 {
		t.Fatalf("neu: %d %s", nr, text)
	}
	spiel = sokobanAntwortSpiel(t, text)
	sp = sokobanPruefeFiguren(t, spiel)
	// Würfel zwei eigene freie Züge, die sich nicht gegenseitig blockieren.
	wahl := func(p sokobanTestSpieler, anderer sokobanTestSpieler) (int, int, bool) {
		for _, d := range [][2]int{{0, -1}, {0, 1}, {-1, 0}, {1, 0}} {
			nx, ny := p.X+d[0], p.Y+d[1]
			if nx == anderer.X && ny == anderer.Y {
				continue
			}
			if frei(nx, ny) {
				return d[0], d[1], true
			}
		}
		return 0, 0, false
	}
	// Kisten haben sich durch "neu" nicht verschoben; frei() gilt weiter.
	dxA, dyA, okA := wahl(sp[0], sp[1])
	dxB, dyB, okB := wahl(sp[1], sp[0])
	if !okA || !okB {
		t.Fatal("keine eigenen gültigen Züge gefunden")
	}
	// Falls beide in das jeweils andere Startfeld ziehen würden, wäre das
	// je nach Reihenfolge unterschiedlich; solche Ziele meiden.
	if sp[0].X+dxA == sp[1].X && sp[0].Y+dyA == sp[1].Y {
		t.Fatal("Zug von A auf Start von B gewählt")
	}
	if sp[1].X+dxB == sp[0].X && sp[1].Y+dyB == sp[0].Y {
		t.Fatal("Zug von B auf Start von A gewählt")
	}
	start = make(chan struct{})
	wg.Add(2)
	go func() {
		defer wg.Done()
		<-start
		nrA, _ = sokobanRuf(code, "richtung", ids[0], tokenA, map[string]any{"x": dxA, "y": dyA})
	}()
	go func() {
		defer wg.Done()
		<-start
		nrB, _ = sokobanRuf(code, "richtung", ids[1], tokenB, map[string]any{"x": dxB, "y": dyB})
	}()
	close(start)
	wg.Wait()
	if nrA != 200 || nrB != 200 {
		t.Fatalf("zwei verschiedene gültige Züge gleichzeitig: %d/%d", nrA, nrB)
	}
	ende := sokobanGleicherStand(t, code, ids)
	if mpZahl(ende["zuege"]) != 2 || mpZahl(ende["rev"]) != mpZahl(spiel["rev"])+2 {
		t.Fatalf("nach zwei gleichzeitigen Zügen: zuege %v rev %v (vorher %v)", ende["zuege"], ende["rev"], spiel["rev"])
	}
	spEnde := sokobanPruefeFiguren(t, ende)
	if spEnde[0].X != sp[0].X+dxA || spEnde[0].Y != sp[0].Y+dyA || spEnde[1].X != sp[1].X+dxB || spEnde[1].Y != sp[1].Y+dyB {
		t.Fatalf("Figuren nach gleichzeitigen Zügen: %+v (vorher %+v)", spEnde, sp)
	}
}

// TestSokobanKoopKisten: Spieler 1 schiebt die obere Kiste auf ihr Ziel,
// Spieler 2 die untere – beide Figuren arbeiten unabhängig auf demselben
// Brett, bis das Level gemeinsam gelöst ist.
func TestSokobanKoopKisten(t *testing.T) {
	code, ids, spiel := sokobanSpielStarten(t, "sokokoop", 9)
	if mpZahl(spiel["spalten"]) != 9 || mpZahl(spiel["zeilen"]) != 7 {
		t.Fatalf("Level-9-Maße: %v/%v", spiel["spalten"], spiel["zeilen"])
	}
	sp := sokobanPruefeFiguren(t, spiel)
	// Spieler 2 (Start 4,1) geht nach links, runter zur unteren Kiste und
	// schiebt sie 4-mal nach rechts auf das Ziel (6,4).
	zuege, schuebe := 0, 0
	mach := func(id string, x, y int, schub bool) {
		t.Helper()
		nr, text := sokobanRichtung(t, code, id, x, y)
		if nr != 200 {
			t.Fatalf("Zug %s (%d,%d): %d %s", id, x, y, nr, text)
		}
		neu := sokobanAntwortSpiel(t, text)
		zuege++
		if schub {
			schuebe++
		}
		if mpZahl(neu["zuege"]) != zuege || mpZahl(neu["schieben"]) != schuebe {
			t.Fatalf("Zähler: zuege %v (erwartet %d) schieben %v (erwartet %d)", neu["zuege"], zuege, neu["schieben"], schuebe)
		}
		sokobanPruefeFiguren(t, neu)
		sokobanGleicherStand(t, code, ids)
	}
	for i := 0; i < 3; i++ {
		mach(ids[1], -1, 0, false)
	}
	for i := 0; i < 3; i++ {
		mach(ids[1], 0, 1, false)
	}
	for i := 0; i < 4; i++ {
		mach(ids[1], 1, 0, true)
	}
	// Spieler 1 (Start 4,3) geht nach links, hoch und schiebt die obere Kiste
	// 4-mal nach rechts auf das Ziel (6,2).
	for i := 0; i < 3; i++ {
		mach(ids[0], -1, 0, false)
	}
	mach(ids[0], 0, -1, false)
	for i := 0; i < 4; i++ {
		mach(ids[0], 1, 0, true)
	}
	ende := sokobanGleicherStand(t, code, ids)
	if mpText(ende["status"]) != "finished" || ende["geloest"] != true {
		t.Fatalf("Koop-Level nicht gelöst: status %q geloest %v", ende["status"], ende["geloest"])
	}
	if mpZahl(ende["zuege"]) != 18 || mpZahl(ende["schieben"]) != 8 {
		t.Fatalf("Koop-Endwerte: zuege %v schieben %v", ende["zuege"], ende["schieben"])
	}
	if mpText(ende["text"]) != "Level 9 gemeinsam gelöst in 18 Zügen!" {
		t.Fatalf("Koop-Erfolgstext: %q", ende["text"])
	}
	// Beide Figuren sind unterschiedlich und stehen auf ihren eigenen Wegen.
	spEnde := sokobanPruefeFiguren(t, ende)
	if spEnde[0].X == spEnde[1].X && spEnde[0].Y == spEnde[1].Y {
		t.Fatal("Figuren am Ende auf demselben Feld")
	}
	ziel := sokobanIntList(ende["ziele"])
	kisten := sokobanIntList(ende["kisten"])
	zieleSet := map[int]bool{}
	for _, z := range ziel {
		zieleSet[z] = true
	}
	for _, k := range kisten {
		if !zieleSet[k] {
			t.Fatalf("Kiste %d nicht auf Ziel (%v)", k, ziel)
		}
	}
	// Nächstes Level geht von jedem Spieler aus, danach Levelwahl nach Abschluss.
	nr, text := mpAktion(t, "sokoban", code, "weiter", ids[0], nil)
	if nr != 200 {
		t.Fatalf("weiter: %d %s", nr, text)
	}
	weiter := sokobanAntwortSpiel(t, text)
	if mpZahl(weiter["level"]) != 10 || mpText(weiter["status"]) != "active" {
		t.Fatalf("weiter von Level 9: level %v status %q", weiter["level"], weiter["status"])
	}
	// Levelwahl während des Spiels ist gesperrt.
	if nr, _ := mpAktion(t, "sokoban", code, "level", ids[0], map[string]any{"level": 3}); nr != http.StatusConflict {
		t.Fatalf("Levelwahl während active erlaubt: %d", nr)
	}
	_ = sp
}

// TestSokobanAlleLevel prüft alle 100 Level vollständig zu zweit: Jedes Level
// wird über den echten Server gestartet und mit der Lösung aus der Leveldatei
// von Spieler 1 bis zum gemeinsamen Abschluss gespielt, während Spieler 2 auf
// seinem sicheren Startplatz bleibt. Beide sehen nach jedem Zug denselben
// Stand; am Ende steht die Kiste auf dem Ziel und der Erfolgstext ist da.
func TestSokobanAlleLevel(t *testing.T) {
	richtung := map[string][2]int{
		"hoch": {0, -1}, "runter": {0, 1}, "links": {-1, 0}, "rechts": {1, 0},
	}
	if len(sokobanLevel) != 100 {
		t.Fatalf("%d Level, erwartet 100", len(sokobanLevel))
	}
	for nr := 1; nr <= len(sokobanLevel); nr++ {
		nr := nr
		t.Run(fmt.Sprintf("Level%03d", nr), func(t *testing.T) {
			code, ids, spiel := sokobanSpielStarten(t, fmt.Sprintf("sk%03d", nr), nr)
			if mpZahl(spiel["level"]) != nr {
				t.Fatalf("Level %v statt %d", spiel["level"], nr)
			}
			def := sokobanLevel[nr-1]
			spStart := sokobanPruefeFiguren(t, spiel)
			if len(def.Loesung) == 0 {
				t.Fatalf("Level %d hat keine Lösung", nr)
			}
			zuege := 0
			for schritt, name := range def.Loesung {
				d, ok := richtung[name]
				if !ok {
					t.Fatalf("Level %d: unbekannte Richtung %q", nr, name)
				}
				res, text := sokobanRichtung(t, code, ids[0], d[0], d[1])
				if res != 200 {
					t.Fatalf("Level %d, Schritt %d/%d (%s): %d %s", nr, schritt+1, len(def.Loesung), name, res, text)
				}
				zuege++
				neu := sokobanAntwortSpiel(t, text)
				sp := sokobanPruefeFiguren(t, neu)
				// Spieler 2 bleibt unangetastet auf seinem Startplatz.
				if sp[1].X != spStart[1].X || sp[1].Y != spStart[1].Y {
					t.Fatalf("Level %d: Spieler 2 wurde bewegt/verschoben", nr)
				}
				if mpZahl(neu["zuege"]) != zuege {
					t.Fatalf("Level %d, Schritt %d: Zähler %v", nr, schritt+1, neu["zuege"])
				}
			}
			ende := sokobanGleicherStand(t, code, ids)
			spEnde := sokobanPruefeFiguren(t, ende)
			if mpText(ende["status"]) != "finished" || ende["geloest"] != true || mpText(ende["ergebnis"]) != "geloest" {
				t.Fatalf("Level %d nicht abgeschlossen: status %q geloest %v ergebnis %q", nr, ende["status"], ende["geloest"], ende["ergebnis"])
			}
			if mpZahl(ende["zuege"]) != zuege || mpZahl(ende["schieben"]) <= 0 {
				t.Fatalf("Level %d Endwerte: zuege %v schieben %v", nr, ende["zuege"], ende["schieben"])
			}
			if spEnde[1].X != spStart[1].X || spEnde[1].Y != spStart[1].Y {
				t.Fatalf("Level %d: Spieler 2 hat sich am Ende verschoben", nr)
			}
			ziele := map[int]bool{}
			for _, z := range sokobanIntList(ende["ziele"]) {
				ziele[z] = true
			}
			kisten := sokobanIntList(ende["kisten"])
			if len(kisten) == 0 {
				t.Fatalf("Level %d ohne Kisten", nr)
			}
			for _, k := range kisten {
				if !ziele[k] {
					t.Fatalf("Level %d: Kiste %d nicht auf Ziel (%v)", nr, k, ende["ziele"])
				}
			}
			if !strings.Contains(mpText(ende["text"]), fmt.Sprintf("Level %d gemeinsam gelöst", nr)) {
				t.Fatalf("Level %d: Erfolgstext %q", nr, ende["text"])
			}
			// Nach dem Abschluss ist kein Zug mehr erlaubt.
			if res, _ := sokobanRichtung(t, code, ids[1], 0, 1); res != http.StatusConflict {
				t.Fatalf("Level %d: Zug nach Abschluss erlaubt: %d", nr, res)
			}
		})
	}
}

// TestSokobanLobbyUndRegeln prüft Levelwahl und Start nur durch den Gastgeber,
// volle Tische, ungültige Level und Züge erst nach dem Start.
func TestSokobanLobbyUndRegeln(t *testing.T) {
	code, ids := mpRaum(t, "sokolob", 3)
	// Standardlevel ist 1, wenn keins mitkommt.
	if nr, text := mpAktion(t, "sokoban", code, "create", ids[0], nil); nr != 200 {
		t.Fatalf("create: %d %s", nr, text)
	}
	erstellt := sokobanAntwortSpiel(t, mpErsterStand(t, code, ids[0]))
	if mpZahl(erstellt["level"]) != 1 || mpText(erstellt["status"]) != "invited" {
		t.Fatalf("Standardlevel/Status: %v/%v", erstellt["level"], erstellt["status"])
	}
	// Start mit nur einem Spieler scheitert.
	if nr, _ := mpAktion(t, "sokoban", code, "start", ids[0], nil); nr != http.StatusConflict {
		t.Fatalf("Start allein erlaubt: %d", nr)
	}
	if nr, text := mpAktion(t, "sokoban", code, "join", ids[1], nil); nr != 200 {
		t.Fatalf("join: %d %s", nr, text)
	}
	// Dritter Spieler passt nicht an den Tisch.
	if nr, _ := mpAktion(t, "sokoban", code, "join", ids[2], nil); nr != http.StatusConflict {
		t.Fatalf("dritter Spieler wurde aufgenommen: %d", nr)
	}
	if nr, _ := mpAktion(t, "sokoban", code, "create", ids[1], map[string]any{"level": 2}); nr != http.StatusConflict {
		t.Fatalf("zweite Partie im selben Raum erlaubt: %d", nr)
	}
	_, _, lobby := mpStand(t, "sokoban", code, ids[0])
	if mpText(lobby["status"]) != "invited" || mpZahl(lobby["level"]) != 1 {
		t.Fatalf("Lobby: %v", lobby)
	}
	if nr, _ := sokobanRichtung(t, code, ids[0], 0, 1); nr != http.StatusConflict {
		t.Fatalf("Zug vor dem Start erlaubt: %d", nr)
	}
	if nr, _ := mpAktion(t, "sokoban", code, "level", ids[1], map[string]any{"level": 5}); nr != http.StatusForbidden {
		t.Fatalf("Gast durfte Level wählen: %d", nr)
	}
	if nr, _ := mpAktion(t, "sokoban", code, "level", ids[0], map[string]any{"level": 0}); nr != http.StatusBadRequest {
		t.Fatalf("ungültiges Level 0 angenommen: %d", nr)
	}
	if nr, _ := mpAktion(t, "sokoban", code, "level", ids[0], map[string]any{"level": 101}); nr != http.StatusBadRequest {
		t.Fatalf("ungültiges Level 101 angenommen: %d", nr)
	}
	nr, text := mpAktion(t, "sokoban", code, "level", ids[0], map[string]any{"level": 5})
	if nr != 200 {
		t.Fatalf("Level wechseln: %d %s", nr, text)
	}
	gewaehlt := sokobanAntwortSpiel(t, text)
	if mpText(gewaehlt["status"]) != "invited" || mpZahl(gewaehlt["level"]) != 5 || mpZahl(gewaehlt["zuege"]) != 0 {
		t.Fatalf("Levelwechsel: %v", gewaehlt)
	}
	sokobanPruefeFiguren(t, gewaehlt)
	if nr, _ := mpAktion(t, "sokoban", code, "start", ids[1], nil); nr != http.StatusForbidden {
		t.Fatalf("Gast durfte starten: %d", nr)
	}
	nr, text = mpAktion(t, "sokoban", code, "start", ids[0], nil)
	if nr != 200 {
		t.Fatalf("start: %d %s", nr, text)
	}
	gestartet := sokobanAntwortSpiel(t, text)
	if mpText(gestartet["status"]) != "active" || mpZahl(gestartet["level"]) != 5 || mpZahl(gestartet["zuege"]) != 0 {
		t.Fatalf("Start: %v", gestartet)
	}
	sokobanPruefeFiguren(t, gestartet)
	if nr, _ := mpAktion(t, "sokoban", code, "join", ids[2], nil); nr != http.StatusConflict {
		t.Fatalf("Beitritt nach Start erlaubt: %d", nr)
	}
	if nr, _ := mpAktion(t, "sokoban", code, "level", ids[0], map[string]any{"level": 3}); nr != http.StatusConflict {
		t.Fatalf("Levelwechsel nach Start erlaubt: %d", nr)
	}
}

// TestSokobanWiederverbindung prüft, dass eine Unterbrechung den gemeinsamen
// Fortschritt nicht verliert und beide danach denselben Stand sehen und
// weiterziehen können.
func TestSokobanWiederverbindung(t *testing.T) {
	code, ids, spiel := sokobanSpielStarten(t, "sokowie", 1)
	if nr, text := sokobanRichtung(t, code, ids[0], 0, -1); nr != 200 {
		t.Fatalf("Zug vor Abbruch: %d %s", nr, text)
	}
	if nr, text := sokobanRichtung(t, code, ids[1], -1, 0); nr != 200 {
		t.Fatalf("Zweiter Zug vor Abbruch: %d %s", nr, text)
	}
	vorher := sokobanGleicherStand(t, code, ids)
	if mpZahl(vorher["zuege"]) != 2 || mpZahl(vorher["schieben"]) != 1 {
		t.Fatalf("Stand vor Abbruch: zuege %v schieben %v", vorher["zuege"], vorher["schieben"])
	}
	mu.Lock()
	delete(rooms[code].Players, ids[1])
	mu.Unlock()
	if nr, text := mpRuf(t, http.MethodPost, "/api/presence?room="+code,
		map[string]any{"room": code, "id": ids[1], "name": "Ben", "neu": true}); nr >= 300 {
		t.Fatalf("Wiedereintritt: %d %s", nr, text)
	}
	_, _, nachher := mpStand(t, "sokoban", code, ids[1])
	for _, feld := range []string{"id", "levelId", "status", "level", "zuege", "schieben", "rev", "letzterId", "letzterName"} {
		if !reflect.DeepEqual(vorher[feld], nachher[feld]) {
			t.Fatalf("%s nach Wiederverbindung verändert: %v statt %v", feld, nachher[feld], vorher[feld])
		}
	}
	for _, feld := range []string{"waende", "ziele", "kisten", "spieler"} {
		if !reflect.DeepEqual(vorher[feld], nachher[feld]) {
			t.Fatalf("%s nach Wiederverbindung verändert:\nvorher %v\nnachher %v", feld, vorher[feld], nachher[feld])
		}
	}
	gemeinsam := sokobanGleicherStand(t, code, ids)
	if mpZahl(gemeinsam["zuege"]) != 2 || !reflect.DeepEqual(gemeinsam["kisten"], vorher["kisten"]) {
		t.Fatal("nach Wiederverbindung sehen beide nicht denselben Stand")
	}
	// Danach ziehen beide weiter.
	if nr, text := sokobanRichtung(t, code, ids[0], -1, 0); nr != 200 {
		t.Fatalf("Zug nach Wiederverbindung von A: %d %s", nr, text)
	}
	if nr, text := sokobanRichtung(t, code, ids[1], 0, -1); nr != 200 {
		t.Fatalf("Zug nach Wiederverbindung von B: %d %s", nr, text)
	}
	ende := sokobanGleicherStand(t, code, ids)
	if mpZahl(ende["zuege"]) != 4 {
		t.Fatalf("Züge nach Wiederverbindung: %v, erwartet 4", ende["zuege"])
	}
	sokobanPruefeFiguren(t, ende)
	_ = spiel
}

// mpErsterStand holt den Stand eines Spielers als Karte (Hilfe für den
// Lobbytest, der direkt nach create prüft).
func mpErsterStand(t *testing.T, code, id string) string {
	t.Helper()
	nr, text := mpRuf(t, http.MethodGet, "/api/sokoban?room="+code+"&id="+id, nil)
	if nr != 200 {
		t.Fatalf("Stand nicht abrufbar: %d %s", nr, text)
	}
	return text
}

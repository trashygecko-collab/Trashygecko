package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync"
	"testing"
)

func puzzle15SpielStarten(t *testing.T, kennung, stufe string) (string, []string, map[string]any) {
	t.Helper()
	code, ids := mpRaum(t, kennung, 2)
	if nr, text := mpAktion(t, "puzzle15", code, "create", ids[0], map[string]any{"stufe": stufe}); nr != 200 {
		t.Fatalf("create: %d %s", nr, text)
	}
	if nr, text := mpAktion(t, "puzzle15", code, "join", ids[1], nil); nr != 200 {
		t.Fatalf("join: %d %s", nr, text)
	}
	nr, text := mpAktion(t, "puzzle15", code, "start", ids[0], nil)
	if nr != 200 {
		t.Fatalf("start: %d %s", nr, text)
	}
	return code, ids, puzzle15AntwortSpiel(t, text)
}

func puzzle15AntwortSpiel(t *testing.T, text string) map[string]any {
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

func puzzle15Feld(spiel map[string]any) []int {
	liste := mpListe(spiel["feld"])
	out := make([]int, len(liste))
	for i, v := range liste {
		out[i] = mpZahl(v)
	}
	return out
}

func puzzle15Loch(feld []int) int {
	for i, v := range feld {
		if v == 0 {
			return i
		}
	}
	return -1
}

func puzzle15Nachbarn(loch, n int) []int {
	z, s := loch/n, loch%n
	out := []int{}
	if z > 0 {
		out = append(out, loch-n)
	}
	if z < n-1 {
		out = append(out, loch+n)
	}
	if s > 0 {
		out = append(out, loch-1)
	}
	if s < n-1 {
		out = append(out, loch+1)
	}
	return out
}

func puzzle15ParitaetOk(feld []int, n int) bool {
	if len(feld) != n*n {
		return false
	}
	gesehen := make(map[int]bool, len(feld))
	for _, v := range feld {
		if v < 0 || v >= len(feld) || gesehen[v] {
			return false
		}
		gesehen[v] = true
	}
	inv := 0
	for i := 0; i < len(feld); i++ {
		if feld[i] == 0 {
			continue
		}
		for j := i + 1; j < len(feld); j++ {
			if feld[j] != 0 && feld[i] > feld[j] {
				inv++
			}
		}
	}
	if n%2 == 1 {
		return inv%2 == 0
	}
	loch := puzzle15Loch(feld)
	zeileVonUnten := n - loch/n
	return (inv+zeileVonUnten)%2 == 1
}

func puzzle15PruefeBrett(t *testing.T, spiel map[string]any) {
	t.Helper()
	n := mpZahl(spiel["n"])
	feld := puzzle15Feld(spiel)
	if !puzzle15ParitaetOk(feld, n) {
		t.Fatalf("Brett ist keine lösbare Permutation (%d Platten): %v", n, feld)
	}
}

func puzzle15GleicherStand(t *testing.T, code string, ids []string) map[string]any {
	t.Helper()
	_, _, a := mpStand(t, "puzzle15", code, ids[0])
	_, _, b := mpStand(t, "puzzle15", code, ids[1])
	if !reflect.DeepEqual(a, b) {
		x, _ := json.Marshal(a)
		y, _ := json.Marshal(b)
		t.Fatalf("Spieler sehen verschiedene Stände:\nA %s\nB %s", x, y)
	}
	return a
}

func puzzle15Ruf(code, action, id, token string, felder map[string]any) (int, string) {
	ziel := "/api/puzzle15?room=" + code + "&action=" + action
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

// TestPuzzle15Gemeinsam prüft das gemeinsame Brett: beide sehen dasselbe
// Puzzle, beide dürfen jederzeit und mehrfach hintereinander ziehen, nur
// Platten direkt neben dem Loch sind erlaubt, und ungültige Züge verändern
// nichts.
func TestPuzzle15Gemeinsam(t *testing.T) {
	code, ids, spiel := puzzle15SpielStarten(t, "puzzle15gem", "vier")
	if mpText(spiel["status"]) != "active" {
		t.Fatalf("Status nach Start: %q", mpText(spiel["status"]))
	}
	if mpZahl(spiel["n"]) != 4 || mpZahl(spiel["zuege"]) != 0 {
		t.Fatalf("Startstand: n=%v zuege=%v", spiel["n"], spiel["zuege"])
	}
	if len(mpListe(spiel["spieler"])) != 2 {
		t.Fatalf("Spielerzahl: %d", len(mpListe(spiel["spieler"])))
	}
	puzzle15PruefeBrett(t, spiel)
	stand := puzzle15GleicherStand(t, code, ids)
	if !reflect.DeepEqual(stand["feld"], spiel["feld"]) || !reflect.DeepEqual(stand["spieler"], spiel["spieler"]) {
		t.Fatalf("Spieler sehen nicht das Startbrett")
	}
	names := map[string]string{}
	for _, p := range mpListe(stand["spieler"]) {
		m := p.(map[string]any)
		names[mpText(m["id"])] = mpText(m["name"])
	}
	if names[ids[0]] == "" || names[ids[1]] == "" || names[ids[0]] == names[ids[1]] {
		t.Fatalf("Spielernamen fehlen oder doppeln sich: %v", names)
	}

	// Ungültig: Platte weit weg vom Loch.
	feld := puzzle15Feld(stand)
	n := mpZahl(stand["n"])
	loch := puzzle15Loch(feld)
	nachbarn := map[int]bool{}
	for _, k := range puzzle15Nachbarn(loch, n) {
		nachbarn[k] = true
	}
	fern := -1
	for i := range feld {
		if i != loch && !nachbarn[i] {
			fern = i
			break
		}
	}
	if fern < 0 {
		t.Fatal("kein fernes Feld gefunden")
	}
	vorherRev := mpZahl(stand["rev"])
	if nr, _ := mpAktion(t, "puzzle15", code, "schieben", ids[0], map[string]any{"feld": fern}); nr != http.StatusConflict {
		t.Fatalf("nicht angrenzende Platte wurde angenommen: %d", nr)
	}
	if nr, _ := mpAktion(t, "puzzle15", code, "schieben", ids[1], map[string]any{"feld": loch}); nr != http.StatusConflict {
		t.Fatalf("Zug auf das Loch wurde angenommen: %d", nr)
	}
	nach := puzzle15GleicherStand(t, code, ids)
	if mpZahl(nach["zuege"]) != 0 || mpZahl(nach["rev"]) != vorherRev || !reflect.DeepEqual(puzzle15Feld(nach), feld) {
		t.Fatalf("ungültige Züge haben den Stand verändert: %v", nach)
	}

	// Beide ziehen mehrfach hintereinander – kein fester Wechsel.
	folge := []int{0, 0, 1, 1, 1, 0, 1}
	aktuell := feld
	for schritt, wer := range folge {
		loch = puzzle15Loch(aktuell)
		kandidaten := puzzle15Nachbarn(loch, n)
		if len(kandidaten) == 0 {
			t.Fatal("keine angrenzende Platte")
		}
		ziel := kandidaten[schritt%len(kandidaten)]
		erwarteterWert := aktuell[ziel]
		nr, text := mpAktion(t, "puzzle15", code, "schieben", ids[wer], map[string]any{"feld": ziel})
		if nr != 200 {
			t.Fatalf("Zug %d von %s: %d %s", schritt+1, ids[wer], nr, text)
		}
		neuSpiel := puzzle15AntwortSpiel(t, text)
		aktuell = puzzle15Feld(neuSpiel)
		if mpZahl(neuSpiel["zuege"]) != schritt+1 {
			t.Fatalf("Zug %d: Zähler %v statt %d", schritt+1, neuSpiel["zuege"], schritt+1)
		}
		if mpText(neuSpiel["letzterId"]) != ids[wer] || mpText(neuSpiel["letzterName"]) != names[ids[wer]] {
			t.Fatalf("Zug %d: letzter Spieler %q/%q", schritt+1, neuSpiel["letzterId"], neuSpiel["letzterName"])
		}
		if mpZahl(neuSpiel["letzterWert"]) != erwarteterWert || mpZahl(neuSpiel["letzterFeld"]) != loch {
			t.Fatalf("Zug %d: letzte Platte %v/%v statt %d/%d", schritt+1,
				neuSpiel["letzterWert"], neuSpiel["letzterFeld"], erwarteterWert, loch)
		}
		if aktuell[loch] != erwarteterWert || aktuell[ziel] != 0 {
			t.Fatalf("Zug %d falsch verschoben: %v", schritt+1, aktuell)
		}
		puzzle15PruefeBrett(t, neuSpiel)
		gemeinsam := puzzle15GleicherStand(t, code, ids)
		if mpZahl(gemeinsam["zuege"]) != schritt+1 || !reflect.DeepEqual(puzzle15Feld(gemeinsam), aktuell) {
			t.Fatalf("Stand nach Zug %d nicht geteilt", schritt+1)
		}
	}
}

// TestPuzzle15Gleichzeitig schickt zwei Züge fast gleichzeitig los: Der
// Server nimmt genau einen an, weist den anderen ab und lässt ein gültiges,
// für beide identisches Brett zurück.
func TestPuzzle15Gleichzeitig(t *testing.T) {
	code, ids, spiel := puzzle15SpielStarten(t, "puzzle15gl", "vier")
	feld := puzzle15Feld(spiel)
	n := mpZahl(spiel["n"])
	loch := puzzle15Loch(feld)
	kandidaten := puzzle15Nachbarn(loch, n)
	if len(kandidaten) < 2 {
		t.Fatalf("zu wenige Nachbarn: %d", len(kandidaten))
	}
	spieleGleich := func(zielA, zielB int) {
		tokenA, tokenB := mpToken(code, ids[0]), mpToken(code, ids[1])
		start := make(chan struct{})
		var wg sync.WaitGroup
		var nrA, nrB int
		wg.Add(2)
		go func() {
			defer wg.Done()
			<-start
			nrA, _ = puzzle15Ruf(code, "schieben", ids[0], tokenA, map[string]any{"feld": zielA})
		}()
		go func() {
			defer wg.Done()
			<-start
			nrB, _ = puzzle15Ruf(code, "schieben", ids[1], tokenB, map[string]any{"feld": zielB})
		}()
		close(start)
		wg.Wait()
		erfolg := 0
		for _, nr := range []int{nrA, nrB} {
			if nr == 200 {
				erfolg++
			} else if nr != http.StatusConflict {
				t.Fatalf("unerwarteter Status bei gleichzeitigem Zug: %d/%d", nrA, nrB)
			}
		}
		if erfolg != 1 {
			t.Fatalf("gleichzeitige Züge: %d angenommen, erwartet 1 (%d/%d)", erfolg, nrA, nrB)
		}
	}
	spieleGleich(kandidaten[0], kandidaten[0])
	stand := puzzle15GleicherStand(t, code, ids)
	if mpZahl(stand["zuege"]) != 1 || mpZahl(stand["rev"]) != mpZahl(spiel["rev"])+1 {
		t.Fatalf("nach gleichem Ziel: zuege %v, rev %v", stand["zuege"], stand["rev"])
	}
	puzzle15PruefeBrett(t, stand)

	// Neues Puzzle, dann zwei verschiedene angrenzende Platten gleichzeitig.
	nr, text := mpAktion(t, "puzzle15", code, "neu", ids[0], nil)
	if nr != 200 {
		t.Fatalf("neu: %d %s", nr, text)
	}
	spiel = puzzle15AntwortSpiel(t, text)
	feld = puzzle15Feld(spiel)
	loch = puzzle15Loch(feld)
	kandidaten = puzzle15Nachbarn(loch, n)
	spieleGleich(kandidaten[0], kandidaten[1])
	stand = puzzle15GleicherStand(t, code, ids)
	if mpZahl(stand["zuege"]) != 1 || mpZahl(stand["rev"]) != mpZahl(spiel["rev"])+1 {
		t.Fatalf("nach verschiedenen Zielen: zuege %v, rev %v", stand["zuege"], stand["rev"])
	}
	puzzle15PruefeBrett(t, stand)
}

func puzzle15Kodiere(feld []int) string {
	b := make([]byte, len(feld))
	for i, v := range feld {
		b[i] = byte(v)
	}
	return string(b)
}

// puzzle15Loesungszuege findet per Breitensuche die Felder (Plattenpositionen),
// die nacheinander neben dem Loch angetippt werden müssen.
func puzzle15Loesungszuege(start []int, n int) []int {
	ziel := make([]int, n*n)
	for i := 0; i < n*n-1; i++ {
		ziel[i] = i + 1
	}
	zielCode := puzzle15Kodiere(ziel)
	startCode := puzzle15Kodiere(start)
	if startCode == zielCode {
		return nil
	}
	type knoten struct {
		feld  []int
		prev  string
		index int
	}
	besucht := map[string]knoten{startCode: {feld: start, index: -1}}
	queue := []string{startCode}
	for len(queue) > 0 && len(besucht) < 400000 {
		code := queue[0]
		queue = queue[1:]
		k := besucht[code]
		loch := puzzle15Loch(k.feld)
		for _, nb := range puzzle15Nachbarn(loch, n) {
			next := append([]int(nil), k.feld...)
			next[loch], next[nb] = next[nb], next[loch]
			nc := puzzle15Kodiere(next)
			if _, da := besucht[nc]; da {
				continue
			}
			besucht[nc] = knoten{feld: next, prev: code, index: nb}
			if nc == zielCode {
				zuege := []int{}
				for cur := nc; cur != startCode; {
					kn := besucht[cur]
					zuege = append(zuege, kn.index)
					cur = kn.prev
				}
				for i, j := 0, len(zuege)-1; i < j; i, j = i+1, j-1 {
					zuege[i], zuege[j] = zuege[j], zuege[i]
				}
				return zuege
			}
			queue = append(queue, nc)
		}
	}
	return nil
}

// TestPuzzle15LoesenUndNeu spielt ein 3×3-Puzzle gemeinsam bis zur Lösung,
// prüft den gemeinsamen Erfolg, weist Züge danach ab und startet von beiden
// Plätzen aus ein neues Puzzle.
func TestPuzzle15LoesenUndNeu(t *testing.T) {
	code, ids, spiel := puzzle15SpielStarten(t, "puzzle15loes", "drei")
	if mpZahl(spiel["n"]) != 3 {
		t.Fatalf("n=%v, erwartet 3", spiel["n"])
	}
	feld := puzzle15Feld(spiel)
	zuege := puzzle15Loesungszuege(feld, 3)
	if len(zuege) == 0 {
		t.Fatal("keine Lösung gefunden")
	}
	alterFeldID := mpText(spiel["feldId"])
	var ende map[string]any
	for i, feldIndex := range zuege {
		wer := ids[i%2]
		nr, text := mpAktion(t, "puzzle15", code, "schieben", wer, map[string]any{"feld": feldIndex})
		if nr != 200 {
			t.Fatalf("Lösezug %d/%d von %s: %d %s", i+1, len(zuege), wer, nr, text)
		}
		ende = puzzle15AntwortSpiel(t, text)
	}
	if mpText(ende["status"]) != "finished" || mpText(ende["ergebnis"]) != "geloest" || ende["geloest"] != true {
		t.Fatalf("Ende: status %q ergebnis %q geloest %v", ende["status"], ende["ergebnis"], ende["geloest"])
	}
	if mpZahl(ende["zuege"]) != len(zuege) {
		t.Fatalf("Züge %v, erwartet %d", ende["zuege"], len(zuege))
	}
	if !puzzle15Geloest(puzzle15Feld(ende), 3) {
		t.Fatalf("Brett ist nicht gelöst: %v", puzzle15Feld(ende))
	}
	if !strings.Contains(mpText(ende["text"]), "Gemeinsam gelöst") {
		t.Fatalf("Erfolgstext fehlt: %q", mpText(ende["text"]))
	}
	puzzle15GleicherStand(t, code, ids)

	// Nach dem Sieg ist kein Zug mehr erlaubt.
	if nr, _ := mpAktion(t, "puzzle15", code, "schieben", ids[0], map[string]any{"feld": 7}); nr != http.StatusConflict {
		t.Fatalf("Zug nach dem Sieg erlaubt: %d", nr)
	}

	// Der Gast startet ein neues Puzzle; beide sehen denselben neuen Stand.
	nr, text := mpAktion(t, "puzzle15", code, "neu", ids[1], nil)
	if nr != 200 {
		t.Fatalf("neu: %d %s", nr, text)
	}
	neu := puzzle15AntwortSpiel(t, text)
	if mpText(neu["status"]) != "active" || mpZahl(neu["zuege"]) != 0 || neu["geloest"] == true {
		t.Fatalf("neues Puzzle: status %q zuege %v geloest %v", neu["status"], neu["zuege"], neu["geloest"])
	}
	if mpText(neu["feldId"]) == alterFeldID {
		t.Fatal("neues Puzzle hat dieselbe Feldkennung")
	}
	if mpText(neu["letzterId"]) != "" || mpZahl(neu["letzterZug"]) != 0 || mpZahl(neu["letzterFeld"]) != -1 {
		t.Fatalf("neues Puzzle trägt alten Zug: %v", neu)
	}
	puzzle15PruefeBrett(t, neu)
	gemeinsam := puzzle15GleicherStand(t, code, ids)
	if !reflect.DeepEqual(gemeinsam["feld"], neu["feld"]) || mpZahl(gemeinsam["zuege"]) != 0 {
		t.Fatal("neues Puzzle ist nicht für beide gleich")
	}

	// Neustart geht auch aus einer laufenden Runde.
	loch := puzzle15Loch(puzzle15Feld(neu))
	ziel := puzzle15Nachbarn(loch, 3)[0]
	if nr, text := mpAktion(t, "puzzle15", code, "schieben", ids[1], map[string]any{"feld": ziel}); nr != 200 {
		t.Fatalf("Zug vor Neustart: %d %s", nr, text)
	}
	nr, text = mpAktion(t, "puzzle15", code, "neu", ids[0], nil)
	if nr != 200 {
		t.Fatalf("Neustart aus laufender Runde: %d %s", nr, text)
	}
	nochmal := puzzle15AntwortSpiel(t, text)
	if mpZahl(nochmal["zuege"]) != 0 || mpText(nochmal["status"]) != "active" {
		t.Fatalf("Neustart aus laufender Runde: %v", nochmal)
	}
	puzzle15PruefeBrett(t, nochmal)
	puzzle15GleicherStand(t, code, ids)
}

// TestPuzzle15LobbyUndRegeln prüft Größenwechsel und Start nur durch den
// Gastgeber, Züge erst nach dem Start und volle Tische.
func TestPuzzle15LobbyUndRegeln(t *testing.T) {
	code, ids := mpRaum(t, "puzzle15lob", 3)
	if nr, text := mpAktion(t, "puzzle15", code, "create", ids[0], map[string]any{"stufe": "vier"}); nr != 200 {
		t.Fatalf("create: %d %s", nr, text)
	}
	if nr, text := mpAktion(t, "puzzle15", code, "join", ids[1], nil); nr != 200 {
		t.Fatalf("join: %d %s", nr, text)
	}
	// Dritter Spieler passt nicht an den Tisch.
	if nr, _ := mpAktion(t, "puzzle15", code, "join", ids[2], nil); nr != http.StatusConflict {
		t.Fatalf("dritter Spieler wurde aufgenommen: %d", nr)
	}
	if nr, text := mpAktion(t, "puzzle15", code, "create", ids[1], map[string]any{"stufe": "drei"}); nr != http.StatusConflict {
		t.Fatalf("zweite Partie im selben Raum erlaubt: %d %s", nr, text)
	}
	_, _, lobby := mpStand(t, "puzzle15", code, ids[0])
	if mpText(lobby["status"]) != "invited" {
		t.Fatalf("Lobbystatus %q", lobby["status"])
	}
	if nr, _ := mpAktion(t, "puzzle15", code, "schieben", ids[0], map[string]any{"feld": 0}); nr != http.StatusConflict {
		t.Fatalf("Zug vor dem Start erlaubt: %d", nr)
	}
	if nr, _ := mpAktion(t, "puzzle15", code, "stufe", ids[1], map[string]any{"stufe": "fuenf"}); nr != http.StatusForbidden {
		t.Fatalf("Gast durfte Größe wählen: %d", nr)
	}
	if nr, _ := mpAktion(t, "puzzle15", code, "stufe", ids[0], map[string]any{"stufe": "sechs"}); nr != http.StatusBadRequest {
		t.Fatalf("ungültige Größe angenommen: %d", nr)
	}
	nr, text := mpAktion(t, "puzzle15", code, "stufe", ids[0], map[string]any{"stufe": "fuenf"})
	if nr != 200 {
		t.Fatalf("Größe wechseln: %d %s", nr, text)
	}
	gewaehlt := puzzle15AntwortSpiel(t, text)
	if mpText(gewaehlt["status"]) != "invited" || mpZahl(gewaehlt["n"]) != 5 {
		t.Fatalf("Größenwechsel: status %q n %v", gewaehlt["status"], gewaehlt["n"])
	}
	puzzle15PruefeBrett(t, gewaehlt)
	if nr, _ := mpAktion(t, "puzzle15", code, "start", ids[1], nil); nr != http.StatusForbidden {
		t.Fatalf("Gast durfte starten: %d", nr)
	}
	nr, text = mpAktion(t, "puzzle15", code, "start", ids[0], nil)
	if nr != 200 {
		t.Fatalf("start: %d %s", nr, text)
	}
	gestartet := puzzle15AntwortSpiel(t, text)
	if mpText(gestartet["status"]) != "active" || mpZahl(gestartet["n"]) != 5 || mpZahl(gestartet["zuege"]) != 0 {
		t.Fatalf("Start: %v", gestartet)
	}
	puzzle15PruefeBrett(t, gestartet)
	if nr, _ := mpAktion(t, "puzzle15", code, "join", ids[2], nil); nr != http.StatusConflict {
		t.Fatalf("Beitritt nach Start erlaubt: %d", nr)
	}
	if nr, _ := mpAktion(t, "puzzle15", code, "stufe", ids[0], map[string]any{"stufe": "drei"}); nr != http.StatusConflict {
		t.Fatalf("Größenwechsel nach Start erlaubt: %d", nr)
	}
}

// TestPuzzle15Wiederverbindung prüft, dass ein kurzer Verbindungsabbruch den
// gemeinsamen Stand nicht verliert und beide nach der Rückkehr denselben
// Stand sehen und weiterziehen können.
func TestPuzzle15Wiederverbindung(t *testing.T) {
	code, ids, spiel := puzzle15SpielStarten(t, "puzzle15wie", "vier")
	feld := puzzle15Feld(spiel)
	loch := puzzle15Loch(feld)
	ziel := puzzle15Nachbarn(loch, 4)[0]
	if nr, text := mpAktion(t, "puzzle15", code, "schieben", ids[0], map[string]any{"feld": ziel}); nr != 200 {
		t.Fatalf("Zug vor Abbruch: %d %s", nr, text)
	}
	_, _, vorher := mpStand(t, "puzzle15", code, ids[0])

	// Spieler B verschwindet aus dem Raum und kommt über den Beitritt zurück.
	mu.Lock()
	delete(rooms[code].Players, ids[1])
	mu.Unlock()
	if nr, text := mpRuf(t, http.MethodPost, "/api/presence?room="+code,
		map[string]any{"room": code, "id": ids[1], "name": "Ben", "neu": true}); nr >= 300 {
		t.Fatalf("Wiedereintritt: %d %s", nr, text)
	}
	_, _, nachher := mpStand(t, "puzzle15", code, ids[1])
	for _, feldName := range []string{"id", "feldId", "status", "n", "zuege", "rev", "letzterId", "letzterName"} {
		if !reflect.DeepEqual(vorher[feldName], nachher[feldName]) {
			t.Fatalf("%s nach Wiederverbindung verändert: %v statt %v", feldName, nachher[feldName], vorher[feldName])
		}
	}
	if !reflect.DeepEqual(vorher["feld"], nachher["feld"]) {
		t.Fatalf("Brett nach Wiederverbindung verändert:\nvorher %v\nnachher %v", vorher["feld"], nachher["feld"])
	}
	gemeinsam := puzzle15GleicherStand(t, code, ids)
	if !reflect.DeepEqual(gemeinsam["feld"], vorher["feld"]) || mpZahl(gemeinsam["zuege"]) != 1 {
		t.Fatal("nach Wiederverbindung sehen beide nicht denselben Stand")
	}
	// Danach ziehen beide weiter.
	for _, wer := range ids {
		stand := puzzle15GleicherStand(t, code, ids)
		loch = puzzle15Loch(puzzle15Feld(stand))
		ziel = puzzle15Nachbarn(loch, 4)[0]
		if nr, text := mpAktion(t, "puzzle15", code, "schieben", wer, map[string]any{"feld": ziel}); nr != 200 {
			t.Fatalf("Zug nach Wiederverbindung von %s: %d %s", wer, nr, text)
		}
	}
	ende := puzzle15GleicherStand(t, code, ids)
	if mpZahl(ende["zuege"]) != 3 {
		t.Fatalf("Züge nach Wiederverbindung: %v, erwartet 3", ende["zuege"])
	}
	puzzle15PruefeBrett(t, ende)
}

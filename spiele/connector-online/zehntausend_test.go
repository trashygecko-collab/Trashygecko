package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestZehnTausendPunkte(t *testing.T) {
	faelle := []struct {
		werte []int
		want  int
	}{
		{[]int{1}, 100},
		{[]int{5}, 50},
		{[]int{1, 1}, 200},
		{[]int{5, 5}, 100},
		{[]int{2}, 0},
		{[]int{2, 2}, 0},
		{[]int{2, 2, 2}, 200},
		{[]int{3, 3, 3}, 300},
		{[]int{4, 4, 4}, 400},
		{[]int{5, 5, 5}, 500},
		{[]int{6, 6, 6}, 600},
		{[]int{1, 1, 1}, 1000},
		{[]int{2, 2, 2, 2}, 400},
		{[]int{1, 1, 1, 1}, 2000},
		{[]int{2, 5, 5, 3, 4, 6}, 100},
		{[]int{1, 1, 1, 2, 2, 2}, 1200},
		{[]int{5, 5, 5, 5}, 1000},
		{[]int{1, 2, 3, 4, 5, 6}, 1000},
		{[]int{6, 3, 1, 5, 2, 4}, 1000},
		{[]int{1, 5, 2, 4, 6, 6}, 150},
		{nil, 0},
	}
	for _, f := range faelle {
		if got := ztTestPunkte(f.werte); got != f.want {
			t.Fatalf("%v: %d statt %d", f.werte, got, f.want)
		}
	}

	hat := []struct {
		werte []int
		want  bool
	}{
		{[]int{2, 3, 4, 6, 2, 3}, false},
		{[]int{1, 2, 3, 4, 6, 2}, true},
		{[]int{2, 2, 2, 3, 4, 6}, true},
		{[]int{5, 3, 4, 6, 2, 3}, true},
		{[]int{1, 2, 3, 4, 5, 6}, true},
		{[]int{6, 3, 1, 5, 2, 4}, true},
	}
	for _, f := range hat {
		if got := ztHatPunkte(f.werte); got != f.want {
			t.Fatalf("hatPunkte %v: %v", f.werte, got)
		}
	}
}

func ztTestSpiel() *ZehnTausendGame {
	g := &ZehnTausendGame{ID: "T", HostID: "a", Status: "active"}
	ztNeuerZug(g)
	g.Players = []ZTPlayer{
		{ID: "a", Name: "Anna", Punkte: 0},
		{ID: "b", Name: "Ben", Punkte: 0},
	}
	return g
}

func TestZehnTausendZug(t *testing.T) {
	g := ztTestSpiel()
	g.Wuerfel = []int{2, 5, 5, 3, 4, 6}
	g.Wuerfe = 1

	// Eine 5 auswählen und sichern: 50 Punkte.
	auswahl := []bool{false, true, false, false, false, false}
	if p, alle := ztSichernTest(t, g, auswahl); p != 50 || alle {
		t.Fatalf("erste 5: %d / %v", p, alle)
	}
	if g.ZugPunkte != 50 {
		t.Fatalf("Zugpunkte: %d", g.ZugPunkte)
	}
	// Die zweite 5 dazu: noch einmal 50.
	if p, _ := ztSichernTest(t, g, []bool{false, true, true, false, false, false}); p != 50 {
		t.Fatalf("zweite 5: %d", p)
	}
	if g.ZugPunkte != 100 {
		t.Fatalf("Zugpunkte nach zwei 5ern: %d", g.ZugPunkte)
	}
	// Unter 350 darf nicht gespeichert werden (das prüft der Handler).
	if g.ZugPunkte >= ztEinstieg {
		t.Fatalf("100 Punkte dürfen die Schwelle nicht erreichen")
	}

	// Zwei 5er sind gesichert – Weiterwürfeln nimmt nur die vier übrigen.
	geworfen := ztWuerfle(g)
	if len(geworfen) != 4 {
		t.Fatalf("gewürfelte Würfel: %d", len(geworfen))
	}
	if !g.Gesichert[1] || !g.Gesichert[2] || g.Gesichert[0] {
		t.Fatalf("Gesichert falsch: %v", g.Gesichert)
	}
	if g.Wuerfe != 2 {
		t.Fatalf("Wurfzähler: %d", g.Wuerfe)
	}

	// Drei 1er dazu: 1.000 Punkte, zusammen 1.100.
	g.Wuerfel = []int{2, 5, 5, 1, 1, 1}
	g.Gesichert = []bool{false, true, true, false, false, false}
	if p, _ := ztSichernTest(t, g, []bool{false, false, false, true, true, true}); p != 1000 {
		t.Fatalf("drei 1er: %d", p)
	}
	if g.ZugPunkte != 1100 {
		t.Fatalf("Zugpunkte: %d", g.ZugPunkte)
	}

	// Ungültige Auswahl (eine einzelne 2) zählt nicht mit.
	g2 := ztTestSpiel()
	g2.Wuerfel = []int{2, 2, 3, 4, 6, 2}
	if p, _ := ztSichernTest(t, g2, []bool{true, false, false, false, false, false}); p != 0 {
		t.Fatalf("einzelne 2: %d", p)
	}
	// Alle drei 2er schon.
	if p, _ := ztSichernTest(t, g2, []bool{true, true, false, false, false, true}); p != 200 {
		t.Fatalf("drei 2er: %d", p)
	}
}

func TestZehnTausendAlleSechsUndFehlwurf(t *testing.T) {
	g := ztTestSpiel()
	g.Wuerfel = []int{1, 5, 1, 5, 1, 5}
	g.Wuerfe = 1
	p, alle := ztSichernTest(t, g, []bool{true, true, true, true, true, true})
	if p != 1500 || !alle {
		t.Fatalf("alle sechs: %d / %v", p, alle)
	}
	if g.ZugPunkte != 1500 {
		t.Fatalf("Zugpunkte: %d", g.ZugPunkte)
	}
	// "Alle sechs zurück" räumt nur die Würfel ab; die Zugpunkte bleiben.
	ztNaechsterWurf(g)
	if g.ZugPunkte != 1500 || len(g.Wuerfel) != 6 {
		t.Fatalf("naechster Wurf: Zug %d, Wuerfel %d", g.ZugPunkte, len(g.Wuerfel))
	}
	for _, s := range g.Gesichert {
		if s {
			t.Fatalf("Gesichert muss leer sein")
		}
	}

	// Fehlwurf: nur die nicht gespeicherten Zugpunkte gehen verloren.
	g2 := ztTestSpiel()
	g2.Wuerfel = []int{1, 2, 3, 4, 6, 2}
	g2.Wuerfe = 1
	ztSichernTest(t, g2, []bool{true, false, false, false, false, false})
	if g2.ZugPunkte != 100 {
		t.Fatalf("Zugpunkte vor dem Fehlwurf: %d", g2.ZugPunkte)
	}
	if !ztFehlwurf(g2, []int{2, 3, 4, 6, 3}, "Anna") {
		t.Fatalf("Fehlwurf nicht erkannt")
	}
	if g2.Current != 1 || g2.ZugPunkte != 0 {
		t.Fatalf("nach Fehlwurf: Zug %d, Punkte %d", g2.Current, g2.ZugPunkte)
	}
	if g2.Players[0].Punkte != 0 {
		t.Fatalf("Konto darf sich nicht ändern: %d", g2.Players[0].Punkte)
	}
	if !strings.Contains(g2.Note, "Jetzt ist Ben dran") {
		t.Fatalf("Notiz: %q", g2.Note)
	}

	// Die Anzeige für die Seite ist nur ein Kennzeichen; was geschah, steht
	// in der Notiz.
	if !g2.Fehlwurf {
		t.Fatalf("Fehlwurf-Kennzeichen fehlt")
	}
	if !strings.Contains(g2.Note, "2 · 3 · 4 · 6 · 3") || !strings.Contains(g2.Note, "100 Punkte sind weg") {
		t.Fatalf("Notiz nennt Würfel oder Verlust nicht: %q", g2.Note)
	}
	if g2.Wuerfel[0] != 0 || g2.Wuerfe != 0 {
		t.Fatalf("der Tisch muss leer sein: %v / %d", g2.Wuerfel, g2.Wuerfe)
	}
	if g2.Players[0].Punkte != 0 {
		t.Fatalf("Konto darf sich nicht ändern: %d", g2.Players[0].Punkte)
	}

	// Auch der zweite Fehlwurf setzt das Kennzeichen, auch bei nur zwei
	// Spielern.
	if !ztFehlwurf(g2, []int{2, 4, 6, 3, 2, 4}, "Ben") {
		t.Fatalf("zweiter Fehlwurf nicht erkannt")
	}
	if !g2.Fehlwurf || g2.Current != 0 || g2.Players[0].Punkte != 0 {
		t.Fatalf("zweiter Fehlwurf: Kennzeichen %v, Zug %d", g2.Fehlwurf, g2.Current)
	}
}

// Jeder Klick legt einen Würfel sofort fest. Auch der vierte gleiche Würfel
// muss seinen vollen Satz bringen (vier 5er = 1.000).
func TestZehnTausendSofortSichern(t *testing.T) {
	g := ztTestSpiel()
	g.Wuerfel = []int{5, 5, 5, 5, 6, 6}
	g.Wuerfe = 1
	for i, want := range []int{50, 100, 500, 1000} {
		auswahl := make([]bool, 6)
		auswahl[i] = true
		if dazu, _ := ztSichernTest(t, g, auswahl); g.ZugPunkte != want {
			t.Fatalf("nach %d Fünfen: Zug %d (dazu %d), erwartet %d", i+1, g.ZugPunkte, dazu, want)
		}
	}
	if g.WurfPunkte != 1000 {
		t.Fatalf("Wurfpunkte: %d", g.WurfPunkte)
	}
	// Nur die zwei 6er werden neu geworfen; die vier 5er bleiben liegen.
	if n := len(ztWuerfle(g)); n != 2 {
		t.Fatalf("geworfene Würfel: %d", n)
	}
	if g.ZugPunkte != 1000 || g.WurfPunkte != 0 {
		t.Fatalf("nach dem Wurf: Zug %d, Wurf %d", g.ZugPunkte, g.WurfPunkte)
	}
	// Zwei 1er im neuen Wurf: 200 dazu, die alten 1.000 bleiben.
	g.Wuerfel = []int{5, 5, 5, 5, 1, 1}
	g.Gesichert = []bool{true, true, true, true, false, false}
	g.WurfGesichert = []bool{false, false, false, false, false, false}
	if dazu, _ := ztSichernTest(t, g, []bool{false, false, false, false, true, true}); dazu != 200 {
		t.Fatalf("zwei 1er: %d", dazu)
	}
	if g.ZugPunkte != 1200 {
		t.Fatalf("Zug nach zwei 1ern: %d", g.ZugPunkte)
	}
}

// Ein Pasch aus 2ern wird erst mit dem dritten Würfel fest; vorher bleibt er
// vorgemerkt und bringt keine Punkte.
func TestZehnTausendPaschNachUndNach(t *testing.T) {
	g := ztTestSpiel()
	g.Wuerfel = []int{2, 2, 2, 3, 4, 6}
	g.Wuerfe = 1
	auswahl := []bool{true, false, false, false, false, false}
	if p, _ := ztSichernTest(t, g, auswahl); p != 0 || g.ZugPunkte != 0 || g.Gesichert[0] {
		t.Fatalf("eine 2 darf noch nicht festliegen: %d / %d / %v", p, g.ZugPunkte, g.Gesichert)
	}
	auswahl[1] = true
	if p, _ := ztSichernTest(t, g, auswahl); p != 0 || g.ZugPunkte != 0 || g.Gesichert[0] {
		t.Fatalf("zwei 2er dürfen noch nicht festliegen: %d / %d", p, g.ZugPunkte)
	}
	auswahl[2] = true
	if p, _ := ztSichernTest(t, g, auswahl); p != 200 || g.ZugPunkte != 200 {
		t.Fatalf("drei 2er: %d / %d", p, g.ZugPunkte)
	}
	for i := 0; i < 3; i++ {
		if !g.Gesichert[i] || !g.WurfGesichert[i] {
			t.Fatalf("die drei 2er müssen liegen: %v", g.Gesichert)
		}
	}
}

// ---- über HTTP ----

func ztRuf(t *testing.T, code, aktion, id string, auswahl []bool) (int, map[string]any) {
	t.Helper()
	url := "/api/zehntausend?room=" + code
	koerper := ""
	if aktion == "" {
		url += "&id=" + id
	} else {
		url += "&action=" + aktion
		feld := map[string]any{"id": id, "auswahl": auswahl}
		if aktion == "sichern" || aktion == "weiter" || aktion == "waehlen" {
			// Die Seite schickt ihre Wertung mit; der Helfer rechnet sie so.
			mu.Lock()
			if r := rooms[code]; r != nil && r.ZehnTausend != nil {
				punkte, dazu, zug := ztTestWerte(r.ZehnTausend, auswahl)
				feld["punkte"] = punkte
				feld["dazu"] = dazu
				feld["zugPunkte"] = zug
			}
			mu.Unlock()
		}
		roh, _ := json.Marshal(feld)
		koerper = string(roh)
	}
	methode := http.MethodPost
	if aktion == "" {
		methode = http.MethodGet
	}
	req := httptest.NewRequest(methode, url, strings.NewReader(koerper))
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(zehnTausendHandler)).ServeHTTP(rec, req)
	var antwort map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
	return rec.Code, antwort
}

func TestZehnTausendHTTP(t *testing.T) {
	code := "ZT01"
	mu.Lock()
	rooms[code] = &Room{
		Code:     code,
		Created:  time.Now(),
		Players:  map[string]Player{"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()}, "b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()

	if c, _ := ztRuf(t, code, "create", "a", nil); c != 200 {
		t.Fatalf("create: %d", c)
	}
	// Ohne Beitritt kein Sichern/Starten.
	if c, _ := ztRuf(t, code, "start", "b", nil); c != 403 {
		t.Fatalf("start ohne Sitz: %d", c)
	}
	if c, _ := ztRuf(t, code, "join", "b", nil); c != 200 {
		t.Fatalf("join: %d", c)
	}
	if c, _ := ztRuf(t, code, "start", "a", nil); c != 200 {
		t.Fatalf("start: %d", c)
	}

	// Ben ist nicht dran.
	if c, _ := ztRuf(t, code, "roll", "b", nil); c != 409 {
		t.Fatalf("roll des falschen Spielers: %d", c)
	}

	// Anna würfelt, bis ein Wurf mit Punkten steht. Ein Fehlwurf würde sonst
	// zu Ben wechseln; statt dessen beginnt der nächste Versuch mit einer
	// frischen Runde im selben Raum (die vorige wird dabei verworfen).
	neuStarten := func() {
		mu.Lock()
		if rooms[code] != nil {
			rooms[code].ZehnTausend = nil
		}
		mu.Unlock()
		if c, _ := ztRuf(t, code, "create", "a", nil); c != 200 {
			t.Fatalf("create (neuer Versuch): %d", c)
		}
		if c, _ := ztRuf(t, code, "join", "b", nil); c != 200 {
			t.Fatalf("join (neuer Versuch): %d", c)
		}
		if c, _ := ztRuf(t, code, "start", "a", nil); c != 200 {
			t.Fatalf("start (neuer Versuch): %d", c)
		}
	}
	var zug map[string]any
	gelungen := false
	for versuch := 0; versuch < 200 && !gelungen; versuch++ {
		if versuch > 0 {
			neuStarten()
		}
		c, antwort := ztRuf(t, code, "roll", "a", nil)
		if c != 200 {
			t.Fatalf("roll: %d", c)
		}
		zug = antwort
		spiel := zug["game"].(map[string]any)
		if spiel["current"].(float64) == 0 && spiel["wuerfe"].(float64) == 1 {
			gelungen = true
		}
	}
	if !gelungen {
		t.Fatalf("kein gültiger Wurf in 200 Versuchen")
	}

	// Sichern unter 350 Punkten: nur wenn der Wurf überhaupt Punkte hat.
	spiel := zug["game"].(map[string]any)
	wuerfel := spiel["wuerfel"].([]any)
	auswahl := make([]bool, 6)
	gewaehlt := []int{}
	for i, w := range wuerfel {
		if int(w.(float64)) == 1 {
			auswahl[i] = true
			gewaehlt = append(gewaehlt, 1)
		}
	}
	// Drei Einser sind 1.000 Punkte, nicht 300 – die Summe kommt aus der Regel.
	summe := ztTestPunkte(gewaehlt)
	// Der Zug kann schon Punkte gesammelt haben; entscheidend ist, was nach
	// dem Sichern der Auswahl auf dem Konto landet. Nur dann ist die
	// Ablehnung (409) sicher zu erwarten – sonst dürfte der Server zurecht
	// speichern, und der Test wäre zufällig rot.
	zugPunkte := 0
	if zp, ok := spiel["zugPunkte"].(float64); ok {
		zugPunkte = int(zp)
	}
	if summe > 0 && zugPunkte+summe < ztEinstieg {
		if c, _ := ztRuf(t, code, "sichern", "a", auswahl); c != 409 {
			t.Fatalf("sichern unter 350: %d (Zug %d + Auswahl %d)", c, zugPunkte, summe)
		}
	}
}

func ztStand(t *testing.T, code, id string) map[string]any {
	t.Helper()
	c, antwort := ztRuf(t, code, "", id, nil)
	if c != 200 {
		t.Fatalf("GET: %d", c)
	}
	return antwort
}

func ztWer(t *testing.T, spiel map[string]any) string {
	t.Helper()
	spieler := spiel["players"].([]any)
	i := int(spiel["current"].(float64))
	return spieler[i].(map[string]any)["id"].(string)
}

// Die Wertung der Seite wird geprüft: abweichende oder fehlende Punkte werden
// abgelehnt, richtige Punkte landen im Stand.
func TestZehnTausendWertungGeprueft(t *testing.T) {
	code := "ZT09"
	bauen := func() {
		mu.Lock()
		game := &ZehnTausendGame{ID: "G9", HostID: "a", Status: "active", Current: 0,
			Players: []ZTPlayer{{ID: "a", Name: "Anna"}, {ID: "b", Name: "Ben"}}}
		ztNeuerZug(game)
		game.Wuerfel = []int{1, 1, 1, 3, 4, 2}
		game.Wuerfe = 1
		rooms[code] = &Room{Code: code, Created: time.Now(), ZehnTausend: game,
			Players: map[string]Player{"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
				"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()}},
			Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
		mu.Unlock()
	}
	bauen()
	defer func() { mu.Lock(); delete(rooms, code); mu.Unlock() }()

	auswahl := []bool{true, true, true, false, false, false}
	ruf := func(felder map[string]any) int {
		roh, _ := json.Marshal(felder)
		req := httptest.NewRequest(http.MethodPost, "/api/zehntausend?room="+code+"&action=sichern", strings.NewReader(string(roh)))
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(zehnTausendHandler)).ServeHTTP(rec, req)
		return rec.Code
	}

	// Ohne Wertung: abgelehnt (alte Seite).
	if c := ruf(map[string]any{"id": "a", "auswahl": auswahl}); c != 400 {
		t.Fatalf("ohne Wertung: %d, erwartet 400", c)
	}
	// Schwelle 4.000: darüber wird abgelehnt.
	if c := ruf(map[string]any{"id": "a", "auswahl": auswahl, "punkte": 5000, "dazu": 5000, "zugPunkte": 5000}); c != 400 {
		t.Fatalf("Punkte über der Grenze: %d, erwartet 400", c)
	}
	// Kein Vielfaches von 50: abgelehnt.
	if c := ruf(map[string]any{"id": "a", "auswahl": auswahl, "punkte": 1125, "dazu": 1125, "zugPunkte": 1125}); c != 400 {
		t.Fatalf("kein Vielfaches von 50: %d, erwartet 400", c)
	}
	// Unterschied passt nicht zur Wertung: abgelehnt.
	if c := ruf(map[string]any{"id": "a", "auswahl": auswahl, "punkte": 1100, "dazu": 1050, "zugPunkte": 1050}); c != 400 {
		t.Fatalf("Unterschied passt nicht: %d, erwartet 400", c)
	}
	// Punkte ohne festgelegten Würfel: abgelehnt.
	if c := ruf(map[string]any{"id": "a", "auswahl": []bool{false, false, false, true, false, false}, "punkte": 1000, "dazu": 1000, "zugPunkte": 1000}); c != 400 {
		t.Fatalf("Punkte ohne Würfel: %d, erwartet 400", c)
	}
	mu.Lock()
	zwischen := rooms[code].ZehnTausend.ZugPunkte
	mu.Unlock()
	if zwischen != 0 {
		t.Fatalf("nach abgelehnter Wertung ZugPunkte = %d, erwartet 0", zwischen)
	}
	// Richtige Wertung: angenommen.
	if c := ruf(map[string]any{"id": "a", "auswahl": auswahl, "punkte": 1000, "dazu": 1000, "zugPunkte": 1000}); c != 200 {
		t.Fatalf("richtige Wertung: %d, erwartet 200", c)
	}
	// Gesichert wird am Konto; der Zug ist danach beim Nächsten.
	mu.Lock()
	konto := rooms[code].ZehnTausend.Players[0].Punkte
	mu.Unlock()
	if konto != 1000 {
		t.Fatalf("Annas Konto = %d, erwartet 1000", konto)
	}
}

// ztTestPunkte ist die Wertung als Testdoppel. Die Regel selbst steht in der
// Seite (zehntausend-regeln.js) und im Prüfvektor; der Server rechnet sie
// nicht mehr.
func ztTestPunkte(werte []int) int {
	if ztGrosseStrasse(werte) {
		return 1000
	}
	zahl := make([]int, 7)
	for _, w := range werte {
		if w >= 1 && w <= 6 {
			zahl[w]++
		}
	}
	summe := 0
	for w := 1; w <= 6; w++ {
		n := zahl[w]
		if n == 0 {
			continue
		}
		switch {
		case n >= 3:
			dreier := w * 100
			if w == 1 {
				dreier = 1000
			}
			summe += dreier * (n - 2)
		case w == 1:
			summe += n * 100
		case w == 5:
			summe += n * 50
		}
	}
	return summe
}

// ztTestWerte rechnet Punkte, Unterschied und Zugpunkte einer Auswahl auf
// einer Kopie, ohne den Stand zu ändern.
func ztTestWerte(g *ZehnTausendGame, auswahl []bool) (int, int, int) {
	probe := cloneZehnTausend(g)
	alt := probe.WurfPunkte
	alterZug := probe.ZugPunkte
	_, _, _ = ztSichere(probe, auswahl, alt, 0, alterZug)
	werte := []int{}
	for i := 0; i < 6; i++ {
		if probe.Gesichert[i] && probe.WurfGesichert[i] && probe.Wuerfel[i] >= 1 && probe.Wuerfel[i] <= 6 {
			werte = append(werte, probe.Wuerfel[i])
		}
	}
	punkte := ztTestPunkte(werte)
	dazu := punkte - alt
	return punkte, dazu, alterZug + dazu
}

// ztSichernTest legt eine Auswahl mit der Testwertung fest.
func ztSichernTest(t *testing.T, g *ZehnTausendGame, auswahl []bool) (int, bool) {
	t.Helper()
	punkte, dazu, zug := ztTestWerte(g, auswahl)
	wert, alle, err := ztSichere(g, auswahl, punkte, dazu, zug)
	if err != nil {
		t.Fatalf("ztSichere: %v", err)
	}
	return wert, alle
}

// waehlen trägt die Wertung der Seite ein, ohne zu würfeln oder zu wechseln.
func TestZehnTausendWaehlenOhneWurf(t *testing.T) {
	code := "ZTWA"
	mu.Lock()
	game := &ZehnTausendGame{ID: "GWA", HostID: "a", Status: "active", Current: 0,
		Players: []ZTPlayer{{ID: "a", Name: "Anna"}, {ID: "b", Name: "Ben"}}}
	ztNeuerZug(game)
	game.Wuerfel = []int{1, 5, 2, 3, 4, 6}
	game.Wuerfe = 1
	rooms[code] = &Room{Code: code, Created: time.Now(), ZehnTausend: game,
		Players: map[string]Player{"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
			"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	mu.Unlock()
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()

	auswahl := []bool{true, false, false, false, false, false}
	c, antwort := ztRuf(t, code, "waehlen", "a", auswahl)
	if c != 200 {
		t.Fatalf("waehlen: %d", c)
	}
	spiel := antwort["game"].(map[string]any)
	if spiel["wuerfe"].(float64) != 1 || spiel["current"].(float64) != 0 {
		t.Fatalf("waehlen darf nicht würfeln oder wechseln: Wuerfe %v, Current %v",
			spiel["wuerfe"], spiel["current"])
	}
	if spiel["zugPunkte"].(float64) != 100 || spiel["wurfPunkte"].(float64) != 100 {
		t.Fatalf("Wertung fehlt: Zug %v, Wurf %v", spiel["zugPunkte"], spiel["wurfPunkte"])
	}
	if !spiel["gesichert"].([]any)[0].(bool) {
		t.Fatalf("die 1 muss festliegen: %v", spiel["gesichert"])
	}
}

// Weiterwürfeln braucht einen in diesem Wurf gewerteten, markierten Würfel:
// Eine liegende Eins oder Fünf allein reicht nicht, zwei Zweien auch nicht.
// Alle sechs gewertet heißt: sie kommen zurück, die Zugpunkte bleiben.
func TestZehnTausendWeiterBrauchtWertung(t *testing.T) {
	code := "ZTWE"
	bauen := func(wuerfel []int) {
		mu.Lock()
		game := &ZehnTausendGame{ID: "GWE", HostID: "a", Status: "active", Current: 0,
			Players: []ZTPlayer{{ID: "a", Name: "Anna"}, {ID: "b", Name: "Ben"}}}
		ztNeuerZug(game)
		game.Wuerfel = append([]int(nil), wuerfel...)
		game.Wuerfe = 1
		rooms[code] = &Room{Code: code, Created: time.Now(), ZehnTausend: game,
			Players: map[string]Player{"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
				"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()}},
			Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
		mu.Unlock()
	}
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()
	leer := []bool{false, false, false, false, false, false}

	// Eins gewürfelt, nichts markiert: gesperrt, der Stand bleibt unberührt.
	bauen([]int{1, 2, 3, 4, 6, 2})
	if c, _ := ztRuf(t, code, "weiter", "a", leer); c != 409 {
		t.Fatalf("weiter ohne Markierung (1): %d, erwartet 409", c)
	}
	mu.Lock()
	spiel := rooms[code].ZehnTausend
	if spiel.Wuerfe != 1 || spiel.ZugPunkte != 0 || spiel.WurfPunkte != 0 || spiel.Current != 0 {
		t.Fatalf("abgelehntes Weiter darf nichts ändern: Wuerfe %d, Zug %d, Wurf %d, Current %d",
			spiel.Wuerfe, spiel.ZugPunkte, spiel.WurfPunkte, spiel.Current)
	}
	mu.Unlock()

	// Fünf gewürfelt, nichts markiert: ebenfalls gesperrt.
	bauen([]int{5, 2, 3, 4, 6, 2})
	if c, _ := ztRuf(t, code, "weiter", "a", leer); c != 409 {
		t.Fatalf("weiter ohne Markierung (5): %d, erwartet 409", c)
	}

	// Zwei Zweien markiert: noch keine Wertung, also gesperrt.
	bauen([]int{2, 2, 3, 4, 6, 3})
	if c, _ := ztRuf(t, code, "weiter", "a", []bool{true, true, false, false, false, false}); c != 409 {
		t.Fatalf("weiter mit zwei Zweien: %d, erwartet 409", c)
	}

	// Eins markiert: Weiterwürfeln mit den übrigen fünf Würfeln. Der neue Wurf
	// kann ein Fehlwurf sein und dann den Spieler wechseln; dann neu versuchen.
	weiterGeworfen := false
	for versuch := 0; versuch < 40 && !weiterGeworfen; versuch++ {
		bauen([]int{1, 2, 3, 4, 6, 2})
		if c, _ := ztRuf(t, code, "weiter", "a", []bool{true, false, false, false, false, false}); c != 200 {
			t.Fatalf("weiter mit markierter Eins: %d, erwartet 200", c)
		}
		mu.Lock()
		spiel = rooms[code].ZehnTausend
		if spiel.Current == 0 {
			weiterGeworfen = true
			if spiel.Wuerfe != 2 || spiel.ZugPunkte != 100 || spiel.WurfPunkte != 0 {
				werfe, zug, wurf := spiel.Wuerfe, spiel.ZugPunkte, spiel.WurfPunkte
				mu.Unlock()
				t.Fatalf("nach weiter: Wuerfe %d, Zug %d, Wurf %d, erwartet 2 / 100 / 0",
					werfe, zug, wurf)
			}
		}
		mu.Unlock()
	}
	if !weiterGeworfen {
		t.Fatal("in 40 Versuchen kein Wurf ohne Fehlwurf nach markierter Eins")
	}

	// Alle sechs gewertet: sie kommen zurück, die Zugpunkte bleiben. Der neue
	// Wurf mit sechs Würfeln kann eine Niete sein – dann ist Ben dran.
	alle := []bool{true, true, true, true, true, true}
	zurueck := false
	for versuch := 0; versuch < 40 && !zurueck; versuch++ {
		bauen([]int{1, 5, 1, 5, 1, 5})
		if c, _ := ztRuf(t, code, "weiter", "a", alle); c != 200 {
			t.Fatalf("weiter mit allen sechs: %d, erwartet 200", c)
		}
		mu.Lock()
		spiel = rooms[code].ZehnTausend
		if spiel.Current == 0 {
			flach := true
			for _, s := range spiel.Gesichert {
				if s {
					flach = false
				}
			}
			if spiel.Wuerfe != 2 || spiel.WurfPunkte != 0 || spiel.ZugPunkte != 1500 || !flach {
				t.Fatalf("neuer Wurf nach allen sechs: Wuerfe %d, Wurf %d, Zug %d, Gesichert %v",
					spiel.Wuerfe, spiel.WurfPunkte, spiel.ZugPunkte, spiel.Gesichert)
			}
			frisch := true
			for _, w := range spiel.Wuerfel {
				if w < 1 || w > 6 {
					frisch = false
				}
			}
			if !frisch {
				t.Fatalf("die sechs Würfel müssen neu liegen: %v", spiel.Wuerfel)
			}
			zurueck = true
		}
		mu.Unlock()
	}
	if !zurueck {
		t.Fatal("in 40 Versuchen kein neuer Wurf nach allen sechs")
	}
}

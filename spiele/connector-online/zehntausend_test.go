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
		{nil, 0},
	}
	for _, f := range faelle {
		if got := ztPunkte(f.werte); got != f.want {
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
		{ID: "a", Name: "Anna", Punkte: 0, Ready: true},
		{ID: "b", Name: "Ben", Punkte: 0, Ready: true},
	}
	return g
}

func TestZehnTausendZug(t *testing.T) {
	g := ztTestSpiel()
	g.Wuerfel = []int{2, 5, 5, 3, 4, 6}
	g.Wuerfe = 1

	// Eine 5 auswählen und sichern: 50 Punkte.
	auswahl := []bool{false, true, false, false, false, false}
	if p, alle := ztSichere(g, auswahl); p != 50 || alle {
		t.Fatalf("erste 5: %d / %v", p, alle)
	}
	if g.ZugPunkte != 50 {
		t.Fatalf("Zugpunkte: %d", g.ZugPunkte)
	}
	// Die zweite 5 dazu: noch einmal 50.
	if p, _ := ztSichere(g, []bool{false, true, true, false, false, false}); p != 50 {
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
	if p, _ := ztSichere(g, []bool{false, false, false, true, true, true}); p != 1000 {
		t.Fatalf("drei 1er: %d", p)
	}
	if g.ZugPunkte != 1100 {
		t.Fatalf("Zugpunkte: %d", g.ZugPunkte)
	}

	// Ungültige Auswahl (eine einzelne 2) zählt nicht mit.
	g2 := ztTestSpiel()
	g2.Wuerfel = []int{2, 2, 3, 4, 6, 2}
	if p, _ := ztSichere(g2, []bool{true, false, false, false, false, false}); p != 0 {
		t.Fatalf("einzelne 2: %d", p)
	}
	// Alle drei 2er schon.
	if p, _ := ztSichere(g2, []bool{true, true, false, false, false, true}); p != 200 {
		t.Fatalf("drei 2er: %d", p)
	}
}

func TestZehnTausendAlleSechsUndFehlwurf(t *testing.T) {
	g := ztTestSpiel()
	g.Wuerfel = []int{1, 5, 1, 5, 1, 5}
	g.Wuerfe = 1
	p, alle := ztSichere(g, []bool{true, true, true, true, true, true})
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
	ztSichere(g2, []bool{true, false, false, false, false, false})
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

	// Die Anzeige für die Seite: Würfel bleiben in der Meldung stehen.
	if g2.Fehlwurf == nil {
		t.Fatalf("Fehlwurf-Anzeige fehlt")
	}
	f := g2.Fehlwurf
	if f.Nr != 1 || f.Name != "Anna" || f.Verloren != 100 || f.Naechster != "Ben" {
		t.Fatalf("Fehlwurf-Anzeige: %+v", f)
	}
	if len(f.Wuerfel) != 5 || f.Wuerfel[0] != 2 || f.Wuerfel[4] != 3 {
		t.Fatalf("Fehlwurf-Würfel: %v", f.Wuerfel)
	}
	if g2.Wuerfel[0] != 0 || g2.Wuerfe != 0 {
		t.Fatalf("der Tisch muss leer sein: %v / %d", g2.Wuerfel, g2.Wuerfe)
	}
	if g2.Players[0].Punkte != 0 {
		t.Fatalf("Konto darf sich nicht ändern: %d", g2.Players[0].Punkte)
	}

	// Ein zweiter Fehlwurf bekommt eine neue Nummer (die Seite erkennt daran
	// eine neue Meldung), auch bei nur zwei Spielern.
	if !ztFehlwurf(g2, []int{2, 4, 6, 3, 2, 4}, "Ben") {
		t.Fatalf("zweiter Fehlwurf nicht erkannt")
	}
	if g2.Fehlwurf == nil || g2.Fehlwurf.Nr != 2 || g2.Current != 0 || g2.Fehlwurf.Naechster != "Anna" {
		t.Fatalf("zweiter Fehlwurf: %+v (Zug %d)", g2.Fehlwurf, g2.Current)
	}
	if g2.Fehlwurf.Verloren != 0 {
		t.Fatalf("ohne Zugpunkte darf nichts verloren gehen: %d", g2.Fehlwurf.Verloren)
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
		if dazu, _ := ztSichere(g, auswahl); g.ZugPunkte != want {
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
	if dazu, _ := ztSichere(g, []bool{false, false, false, false, true, true}); dazu != 200 {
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
	if p, _ := ztSichere(g, auswahl); p != 0 || g.ZugPunkte != 0 || g.Gesichert[0] {
		t.Fatalf("eine 2 darf noch nicht festliegen: %d / %d / %v", p, g.ZugPunkte, g.Gesichert)
	}
	auswahl[1] = true
	if p, _ := ztSichere(g, auswahl); p != 0 || g.ZugPunkte != 0 || g.Gesichert[0] {
		t.Fatalf("zwei 2er dürfen noch nicht festliegen: %d / %d", p, g.ZugPunkte)
	}
	auswahl[2] = true
	if p, _ := ztSichere(g, auswahl); p != 200 || g.ZugPunkte != 200 {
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
		roh, _ := json.Marshal(map[string]any{"id": id, "auswahl": auswahl})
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
	// Start erst, wenn beide bereit sind.
	if c, _ := ztRuf(t, code, "start", "a", nil); c != 409 {
		t.Fatalf("start ohne Bereitschaft: %d", c)
	}
	ztRuf(t, code, "ready", "a", nil)
	ztRuf(t, code, "ready", "b", nil)
	if c, _ := ztRuf(t, code, "start", "a", nil); c != 200 {
		t.Fatalf("start: %d", c)
	}

	// Ben ist nicht dran.
	if c, _ := ztRuf(t, code, "roll", "b", nil); c != 409 {
		t.Fatalf("roll des falschen Spielers: %d", c)
	}

	// Anna würfelt, bis ein Wurf mit Punkten steht (Fehlwürfe wechseln sonst).
	var zug map[string]any
	gelungen := false
	for versuch := 0; versuch < 200 && !gelungen; versuch++ {
		stand := ztStand(t, code, "a")
		spiel := stand["game"].(map[string]any)
		if spiel["current"].(float64) != 0 || spiel["wuerfe"].(float64) != 0 {
			// Nach einem Fehlwurf ist Ben dran – dann für ihn würfeln und
			// wieder zurückwechseln lassen ist zu umständlich: neu starten.
			if spiel["status"] == "finished" {
				break
			}
			ztRuf(t, code, "roll", ztWer(t, spiel), nil)
			continue
		}
		c, antwort := ztRuf(t, code, "roll", "a", nil)
		if c != 200 {
			t.Fatalf("roll: %d", c)
		}
		zug = antwort
		spiel = zug["game"].(map[string]any)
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
	summe := 0
	for i, w := range wuerfel {
		if int(w.(float64)) == 1 {
			auswahl[i] = true
			summe += 100
		}
	}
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

// "merken" legt den Würfel sofort fest; der andere Spieler kann das nicht und
// bekommt beim Zugwechsel einen leeren Tisch.
func TestZehnTausendMerkenHTTP(t *testing.T) {
	code := "ZT02"
	mu.Lock()
	game := &ZehnTausendGame{ID: "G2", HostID: "a", Status: "active",
		Players: []ZTPlayer{{ID: "a", Name: "Anna", Ready: true}, {ID: "b", Name: "Ben", Ready: true}}}
	ztNeuerZug(game)
	game.Wuerfel = []int{1, 2, 3, 4, 6, 2}
	game.Wuerfe = 1
	rooms[code] = &Room{
		Code: code, Created: time.Now(), ZehnTausend: game,
		Players: map[string]Player{
			"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
			"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()},
		},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()

	if c, _ := ztRuf(t, code, "merken", "b", []bool{true, false, false, false, false, false}); c != 409 {
		t.Fatalf("merken des falschen Spielers: %d", c)
	}
	c, antwort := ztRuf(t, code, "merken", "a", []bool{true, false, false, false, false, false})
	if c != 200 {
		t.Fatalf("merken: %d", c)
	}
	spiel := antwort["game"].(map[string]any)
	if spiel["zugPunkte"].(float64) != 100 || spiel["wurfPunkte"].(float64) != 100 {
		t.Fatalf("Punkte: Zug %v, Wurf %v", spiel["zugPunkte"], spiel["wurfPunkte"])
	}
	ges := spiel["gesichert"].([]any)
	if ges[0] != true || ges[1] != false {
		t.Fatalf("gesichert: %v", ges)
	}

	// Alle sechs beiseitelegen und sichern: Annas Konto, Bens frischer Zug.
	mu.Lock()
	rooms[code].ZehnTausend.Wuerfel = []int{1, 5, 1, 5, 1, 5}
	rooms[code].ZehnTausend.Gesichert = []bool{false, false, false, false, false, false}
	rooms[code].ZehnTausend.WurfGesichert = []bool{false, false, false, false, false, false}
	rooms[code].ZehnTausend.WurfPunkte = 0
	rooms[code].ZehnTausend.ZugPunkte = 0
	mu.Unlock()
	if c, _ := ztRuf(t, code, "merken", "a", []bool{true, true, true, true, true, true}); c != 200 {
		t.Fatalf("alle sechs merken: %d", c)
	}
	if c, _ := ztRuf(t, code, "sichern", "a", nil); c != 200 {
		t.Fatalf("sichern: %d", c)
	}
	stand := ztStand(t, code, "b")
	spiel = stand["game"].(map[string]any)
	players := spiel["players"].([]any)
	if players[0].(map[string]any)["punkte"].(float64) != 1500 {
		t.Fatalf("Annas Konto: %v", players[0])
	}
	if spiel["current"].(float64) != 1 || spiel["zugPunkte"].(float64) != 0 {
		t.Fatalf("Bens Zug: current %v, Punkte %v", spiel["current"], spiel["zugPunkte"])
	}
	if spiel["wurfPunkte"].(float64) != 0 {
		t.Fatalf("Bens Wurfpunkte: %v", spiel["wurfPunkte"])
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

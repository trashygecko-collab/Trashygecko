package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type grPruefer struct {
	t     *testing.T
	room  *Room
	ruf   func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder
	sicht func(id string) (map[string]any, string)
}

func grNeu(t *testing.T) *grPruefer {
	t.Helper()
	now := time.Now()
	room := &Room{
		Code: "TG-GR1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
		Created: now, LastActive: now,
		Players: map[string]Player{
			"a": {Name: "Anna", Token: "ta", Last: now, LastAction: now},
			"b": {Name: "Ben", Token: "tb", Last: now, LastAction: now},
			"c": {Name: "Cem", Token: "tc", Last: now, LastAction: now},
		},
		Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	mu.Lock()
	rooms[room.Code] = room
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, room.Code)
		mu.Unlock()
	})
	p := &grPruefer{t: t, room: room}
	p.ruf = func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
		if koerper == nil {
			koerper = map[string]any{}
		}
		koerper["id"] = id
		rumpf, _ := json.Marshal(koerper)
		ziel := "/api/geckorunner?room=" + room.Code
		if aktion != "" {
			ziel += "&action=" + aktion
		}
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, ziel), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(geckoRunnerHandler)).ServeHTTP(rec, req)
		return rec
	}
	p.sicht = func(id string) (map[string]any, string) {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/geckorunner?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(geckoRunnerHandler)).ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			return nil, ""
		}
		var antwort struct {
			Game  map[string]any `json:"game"`
			Du    string         `json:"du"`
			Jetzt int64          `json:"jetzt"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		return antwort.Game, antwort.Du
	}
	return p
}

func (p *grPruefer) ok(id, aktion string, koerper map[string]any) map[string]any {
	p.t.Helper()
	r := p.ruf(id, aktion, koerper)
	if r.Code != http.StatusOK {
		p.t.Fatalf("%s %s: %d %s", id, aktion, r.Code, r.Body.String())
	}
	var antwort struct {
		Game  map[string]any `json:"game"`
		Du    string         `json:"du"`
		Jetzt int64          `json:"jetzt"`
	}
	if err := json.Unmarshal(r.Body.Bytes(), &antwort); err != nil {
		p.t.Fatalf("%s %s: Antwort unlesbar: %v", id, aktion, err)
	}
	return antwort.Game
}

func (p *grPruefer) status(id, aktion string, koerper map[string]any, erwartet int) string {
	p.t.Helper()
	r := p.ruf(id, aktion, koerper)
	if r.Code != erwartet {
		p.t.Fatalf("%s %s: Code %d, erwartet %d (%s)", id, aktion, r.Code, erwartet, r.Body.String())
	}
	return r.Body.String()
}

func (p *grPruefer) spieler(g map[string]any) []map[string]any {
	p.t.Helper()
	roh, _ := g["spieler"].([]any)
	out := make([]map[string]any, 0, len(roh))
	for _, r := range roh {
		if m, ok := r.(map[string]any); ok {
			out = append(out, m)
		}
	}
	return out
}

func grSitz(g map[string]any, id string) map[string]any {
	if g == nil {
		return nil
	}
	roh, _ := g["spieler"].([]any)
	for _, r := range roh {
		if m, ok := r.(map[string]any); ok && m["id"] == id {
			return m
		}
	}
	return nil
}

func grZahl(v any) float64 {
	f, _ := v.(float64)
	return f
}

func TestGeckoRunnerTischUndFortschritt(t *testing.T) {
	p := grNeu(t)

	// Eröffnen und Beitreten wie im Connector.
	r := p.ruf("a", "create", nil)
	if r.Code != http.StatusOK {
		t.Fatalf("create: %d %s", r.Code, r.Body.String())
	}
	g := p.ok("b", "join", nil)
	if g["status"] != "invited" || g["hostId"] != "a" || g["guestId"] != "b" {
		t.Fatalf("Tisch nach join: %v", g)
	}
	// Dritter Spieler: Platz besetzt.
	p.status("c", "join", nil, http.StatusConflict)
	// Gast darf das erste Rennen nicht starten.
	p.status("b", "start", nil, http.StatusForbidden)

	vorStart := time.Now().UnixMilli()
	g = p.ok("a", "start", map[string]any{"seed": 424242})
	nachStart := time.Now().UnixMilli()
	if g["status"] != "spiel" {
		t.Fatalf("Status nach start: %v", g["status"])
	}
	if grZahl(g["seed"]) != 424242 {
		t.Fatalf("Seed nicht übernommen: %v", g["seed"])
	}
	startAt := int64(grZahl(g["startAt"]))
	if startAt < vorStart+1500 || startAt > nachStart+2600 {
		t.Fatalf("startAt %d nicht ~1,8 s in der Zukunft (%d..%d)", startAt, vorStart, nachStart)
	}
	// doppeltes Starten ist gesperrt
	p.status("a", "start", nil, http.StatusConflict)

	// Beide schicken Fortschritt; beide sehen denselben Stand.
	p.ok("a", "sync", map[string]any{"distanz": 25.4, "muenzen": 5, "punkte": 30, "lebt": true, "zeit": 1.2, "hoehe": 0, "ducken": false})
	p.ok("b", "sync", map[string]any{"distanz": 21.0, "muenzen": 2, "punkte": 4, "zeit": 1.1, "hoehe": 88, "ducken": false})
	ga, duA := p.sicht("a")
	gb, duB := p.sicht("b")
	if duA != "host" || duB != "guest" {
		t.Fatalf("Rollen: %q %q", duA, duB)
	}
	if ga == nil || gb == nil {
		t.Fatal("Sicht fehlt")
	}
	sa := grSitz(ga, "a")
	sb := grSitz(gb, "b")
	if sa == nil || sb == nil || grZahl(sa["distanz"]) != 25.4 || grZahl(sb["hoehe"]) != 88 {
		t.Fatalf("Fortschritt fehlt: a=%v b=%v", sa, sb)
	}
	if sa["lebt"] != true || sb["lebt"] != true {
		t.Fatalf("Leben: %v %v", sa["lebt"], sb["lebt"])
	}
	// Fremder darf nicht schreiben.
	p.status("c", "sync", map[string]any{"distanz": 99}, http.StatusForbidden)

	// Wiederverbindung: dieselbe Sicht bleibt.
	ga2, _ := p.sicht("a")
	if ga2["seed"] != ga["seed"] || grSitz(ga2, "a")["distanz"] != grZahl(sa["distanz"]) {
		t.Fatalf("Wiederverbindung verändert den Stand")
	}
}

func TestGeckoRunnerTodKarenzUndAufgabe(t *testing.T) {
	p := grNeu(t)
	p.ok("a", "create", nil)
	p.ok("b", "join", nil)
	p.ok("a", "start", map[string]any{"seed": 7})
	p.ok("a", "sync", map[string]any{"distanz": 50, "muenzen": 3, "punkte": 80, "lebt": true, "zeit": 3})
	p.ok("b", "sync", map[string]any{"distanz": 40, "muenzen": 1, "punkte": 50, "lebt": true, "zeit": 2.5})

	// A scheidet aus; B ist noch am Leben.
	p.ok("a", "sync", map[string]any{"distanz": 55, "muenzen": 3, "punkte": 85, "lebt": false, "zeit": 3.2})
	g, _ := p.sicht("b")
	if g["status"] != "spiel" {
		t.Fatalf("Ergebnis zu früh (Karenz): %v", g["status"])
	}
	// Ein verspätetes Paket darf A nicht wiederbeleben oder den Todesstand ändern.
	p.ok("a", "sync", map[string]any{"distanz": 10, "muenzen": 0, "punkte": 10, "lebt": true, "zeit": 0.5})
	g, _ = p.sicht("b")
	if sa := grSitz(g, "a"); sa == nil || sa["lebt"] != false || grZahl(sa["distanz"]) != 55 {
		t.Fatalf("Todesstand von A verändert: %v", sa)
	}
	if g["status"] != "spiel" {
		t.Fatalf("Status während Karenz: %v", g["status"])
	}
	// Nach der Karenz gewinnt der Überlebende.
	time.Sleep(950 * time.Millisecond)
	g, _ = p.sicht("a")
	if g["status"] != "ergebnis" || g["siegerId"] != "b" || g["siegerName"] != "Ben" {
		t.Fatalf("Ergebnis nach Karenz: status=%v sieger=%v name=%v grund=%v", g["status"], g["siegerId"], g["siegerName"], g["grund"])
	}
	if g["grund"] != "ueberlebt" || !strings.Contains(g["text"].(string), "Ben") {
		t.Fatalf("Grund/Text: %v / %v", g["grund"], g["text"])
	}
	// Nach dem Ergebnis nimmt der Server keinen Fortschritt mehr an.
	p.status("b", "sync", map[string]any{"distanz": 99, "lebt": true}, http.StatusConflict)

	// Revanche: auch der Gast darf sie starten; neuer Seed, alles zurückgesetzt.
	altSeed := g["seed"]
	altStart := grZahl(g["startAt"])
	g = p.ok("b", "start", nil)
	if g["status"] != "spiel" {
		t.Fatalf("Revanche-Status: %v", g["status"])
	}
	if g["seed"] == altSeed || grZahl(g["seed"]) == 0 {
		t.Fatalf("Revanche behält den alten Seed: %v -> %v", altSeed, g["seed"])
	}
	if grZahl(g["startAt"]) <= altStart {
		t.Fatalf("Revanche-Startzeit nicht neu: %v -> %v", altStart, g["startAt"])
	}
	for _, s := range p.spieler(g) {
		if grZahl(s["distanz"]) != 0 || s["muenzen"].(float64) != 0 || s["lebt"] != true || s["fertig"] != false {
			t.Fatalf("Revanche nicht zurückgesetzt: %v", s)
		}
	}
	if g["siegerId"] != "" || g["grund"] != "" {
		t.Fatalf("Ergebnis nicht geleert: %v %v", g["siegerId"], g["grund"])
	}

	// Aufgabe: sofortiges Ergebnis für den Gegner.
	p.ok("a", "sync", map[string]any{"distanz": 30, "muenzen": 2, "punkte": 50, "lebt": true})
	g = p.ok("a", "aufgeben", nil)
	if g["status"] != "ergebnis" || g["siegerId"] != "b" || g["grund"] != "aufgabe" {
		t.Fatalf("Aufgabe: status=%v sieger=%v grund=%v", g["status"], g["siegerId"], g["grund"])
	}
	if !strings.Contains(g["text"].(string), "aufgegeben") {
		t.Fatalf("Aufgabe-Text: %v", g["text"])
	}
	// Aufgeben nach dem Ende ist gesperrt.
	p.status("b", "aufgeben", nil, http.StatusConflict)
}

func TestGeckoRunnerFensterDistanzMuenzenGleichstand(t *testing.T) {
	faelle := []struct {
		name       string
		aD, bD     float64
		aM, bM     int
		sieger     string
		siegerName string
		grund      string
	}{
		{"Distanz Host", 120.4, 98.2, 5, 9, "a", "Anna", "distanz"},
		{"Distanz Gast", 80.0, 81.5, 3, 0, "b", "Ben", "distanz"},
		{"Muenzen Gast", 100.0, 100.0, 4, 7, "b", "Ben", "muenzen"},
		{"Muenzen Host", 100.0, 100.0, 8, 7, "a", "Anna", "muenzen"},
		{"Gleichstand", 100.0, 100.0, 4, 4, "", "", "gleichstand"},
	}
	for _, f := range faelle {
		t.Run(f.name, func(t *testing.T) {
			p := grNeu(t)
			p.ok("a", "create", nil)
			p.ok("b", "join", nil)
			p.ok("a", "start", map[string]any{"seed": 99})
			// Beide scheiden praktisch gleichzeitig aus (innerhalb 450 ms).
			p.ok("a", "sync", map[string]any{"distanz": f.aD, "muenzen": f.aM, "punkte": 10, "lebt": false})
			g := p.ok("b", "sync", map[string]any{"distanz": f.bD, "muenzen": f.bM, "punkte": 10, "lebt": false})
			if g["status"] != "ergebnis" {
				t.Fatalf("beide tot, Fenster: status=%v", g["status"])
			}
			if g["siegerId"] != f.sieger || g["siegerName"] != f.siegerName || g["grund"] != f.grund {
				t.Fatalf("Ergebnis: sieger=%v name=%v grund=%v (erwartet %q %q %q)",
					g["siegerId"], g["siegerName"], g["grund"], f.sieger, f.siegerName, f.grund)
			}
			if txt, _ := g["text"].(string); txt == "" {
				t.Fatalf("Text fehlt")
			}
		})
	}
}

func TestGeckoRunnerAusserhalbFensterUndReset(t *testing.T) {
	p := grNeu(t)
	p.ok("a", "create", nil)
	p.ok("b", "join", nil)
	p.ok("a", "start", map[string]any{"seed": 5})
	// A stirbt deutlich vor B (außerhalb des 450-ms-Fensters): B gewinnt,
	// auch wenn A weiter gelaufen wäre.
	mu.Lock()
	room := rooms[p.room.Code]
	g := room.GeckoRunner
	g.Host.Lebt = false
	g.Host.Fertig = true
	g.Host.Distanz = 300
	g.Host.TotAt = time.Now().UnixMilli() - geckoRunnerFensterMs - 200
	mu.Unlock()
	gb := p.ok("b", "sync", map[string]any{"distanz": 20, "muenzen": 0, "punkte": 20, "lebt": false})
	if gb["status"] != "ergebnis" || gb["siegerId"] != "b" || gb["grund"] != "ueberlebt" {
		t.Fatalf("später Gestorbener muss gewinnen: status=%v sieger=%v grund=%v", gb["status"], gb["siegerId"], gb["grund"])
	}
	// Nur der Gastgeber darf zurücksetzen; danach ist der Tisch wieder offen.
	p.status("b", "reset", nil, http.StatusForbidden)
	gr := p.ok("a", "reset", nil)
	if gr["status"] != "invited" || grZahl(gr["seed"]) != 0 || gr["siegerId"] != "" {
		t.Fatalf("reset: %v", gr)
	}
	// Der zweite Platz bleibt besetzt, Start scheitert am fehlenden Gast nicht.
	gr = p.ok("a", "start", map[string]any{"seed": 5})
	if gr["status"] != "spiel" {
		t.Fatalf("Neustart nach reset: %v", gr["status"])
	}
	// Verlassen beendet den Tisch; danach 404.
	p.ok("b", "leave", nil)
	if sicht, _ := p.sicht("a"); sicht != nil {
		t.Fatalf("Tisch nach leave noch da: %v", sicht)
	}
	p.status("a", "sync", map[string]any{"distanz": 1, "lebt": true}, http.StatusNotFound)
}

func TestGeckoRunnerStil(t *testing.T) {
	p := grNeu(t)
	p.ok("a", "create", nil)
	g := p.ok("b", "join", nil)
	if grSitz(g, "a")["stil"] != "normal" || grSitz(g, "b")["stil"] != "normal" {
		t.Fatalf("Standardstil nicht normal: a=%v b=%v", grSitz(g, "a")["stil"], grSitz(g, "b")["stil"])
	}
	// Jeder wählt seine Figur schon in der Lobby.
	g = p.ok("a", "stil", map[string]any{"stil": "maedchen"})
	g = p.ok("b", "stil", map[string]any{"stil": "buben"})
	if grSitz(g, "a")["stil"] != "maedchen" || grSitz(g, "b")["stil"] != "buben" {
		t.Fatalf("Stil in Lobby: a=%v b=%v", grSitz(g, "a")["stil"], grSitz(g, "b")["stil"])
	}
	p.status("a", "stil", map[string]any{"stil": "alien"}, http.StatusBadRequest)
	p.status("c", "stil", map[string]any{"stil": "normal"}, http.StatusForbidden)

	// Start und Revanche behalten die gewählte Figur.
	g = p.ok("a", "start", map[string]any{"seed": 123})
	if grSitz(g, "a")["stil"] != "maedchen" || grSitz(g, "b")["stil"] != "buben" {
		t.Fatalf("Stil nach Start: a=%v b=%v", grSitz(g, "a")["stil"], grSitz(g, "b")["stil"])
	}
	// Sync darf den Stil aktualisieren; Unbekanntes wird ignoriert.
	p.ok("a", "sync", map[string]any{"distanz": 10, "lebt": true, "stil": "buben"})
	g, _ = p.sicht("b")
	if grSitz(g, "a")["stil"] != "buben" {
		t.Fatalf("Stil nach Sync: %v", grSitz(g, "a")["stil"])
	}
	p.ok("a", "sync", map[string]any{"distanz": 12, "lebt": true, "stil": "quatsch"})
	g, _ = p.sicht("b")
	if grSitz(g, "a")["stil"] != "buben" {
		t.Fatalf("Unbekannter Stil hat überschrieben: %v", grSitz(g, "a")["stil"])
	}
	p.ok("a", "sync", map[string]any{"distanz": 20, "lebt": false})
	g = p.ok("b", "sync", map[string]any{"distanz": 5, "lebt": false})
	if g["status"] != "ergebnis" {
		t.Fatalf("Runde nicht beendet: %v", g["status"])
	}
	g = p.ok("a", "start", nil)
	if grSitz(g, "a")["stil"] != "buben" || grSitz(g, "b")["stil"] != "buben" {
		t.Fatalf("Stil nach Revanche: a=%v b=%v", grSitz(g, "a")["stil"], grSitz(g, "b")["stil"])
	}
	// Auch reset behält die Figuren.
	p.ok("a", "sync", map[string]any{"distanz": 20, "lebt": false})
	p.ok("b", "sync", map[string]any{"distanz": 5, "lebt": false})
	g = p.ok("a", "reset", nil)
	if g["status"] != "invited" || grSitz(g, "a")["stil"] != "buben" || grSitz(g, "b")["stil"] != "buben" {
		t.Fatalf("Stil nach Reset: status=%v a=%v b=%v", g["status"], grSitz(g, "a")["stil"], grSitz(g, "b")["stil"])
	}
}

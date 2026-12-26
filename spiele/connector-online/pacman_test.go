package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type pmPruefer struct {
	t     *testing.T
	room  *Room
	ruf   func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder
	sicht func(id string) (map[string]any, string)
}

func pmNeu(t *testing.T) *pmPruefer {
	t.Helper()
	now := time.Now()
	room := &Room{
		Code: "TG-PM1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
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
	p := &pmPruefer{t: t, room: room}
	p.ruf = func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
		if koerper == nil {
			koerper = map[string]any{}
		}
		koerper["id"] = id
		rumpf, _ := json.Marshal(koerper)
		ziel := "/api/pacman?room=" + room.Code
		if aktion != "" {
			ziel += "&action=" + aktion
		}
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, ziel), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(pacmanHandler)).ServeHTTP(rec, req)
		return rec
	}
	p.sicht = func(id string) (map[string]any, string) {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/pacman?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(pacmanHandler)).ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			return nil, ""
		}
		var antwort struct {
			Game map[string]any `json:"game"`
			Du   string         `json:"du"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		return antwort.Game, antwort.Du
	}
	return p
}

func (p *pmPruefer) ok(id, aktion string, koerper map[string]any) map[string]any {
	p.t.Helper()
	r := p.ruf(id, aktion, koerper)
	if r.Code != http.StatusOK {
		p.t.Fatalf("%s %s: %d %s", id, aktion, r.Code, r.Body.String())
	}
	var antwort struct {
		Game map[string]any `json:"game"`
	}
	if err := json.Unmarshal(r.Body.Bytes(), &antwort); err != nil {
		p.t.Fatalf("%s %s: Antwort unlesbar: %v", id, aktion, err)
	}
	return antwort.Game
}

func pmSitz(g map[string]any, rolle string) map[string]any {
	liste, _ := g["spieler"].([]any)
	for _, roh := range liste {
		s, _ := roh.(map[string]any)
		if s != nil && s["rolle"] == rolle {
			return s
		}
	}
	return nil
}

func pmPillen(g map[string]any) []string {
	roh, _ := g["pillen"].([]any)
	out := make([]string, 0, len(roh))
	for _, r := range roh {
		s, _ := r.(string)
		out = append(out, s)
	}
	return out
}

func pmZahl(g map[string]any, feld string) float64 {
	v, _ := g[feld].(float64)
	return v
}

func pmStart(t *testing.T, p *pmPruefer) map[string]any {
	t.Helper()
	p.ok("a", "create", nil)
	if r := p.ruf("a", "start", nil); r.Code != http.StatusConflict {
		t.Fatalf("Start ohne Gast: %d statt 409", r.Code)
	}
	p.ok("b", "join", nil)
	if r := p.ruf("b", "start", nil); r.Code != http.StatusForbidden {
		t.Fatalf("Start durch Gast: %d statt 403", r.Code)
	}
	g := p.ok("a", "start", nil)
	if g["status"] != "spiel" {
		t.Fatalf("Status nach Start: %v", g["status"])
	}
	if pmZahl(g, "level") != 1 || pmZahl(g, "punkte") != 0 {
		t.Fatalf("Startwerte falsch: %v", g)
	}
	if pmZahl(g, "startAt") <= 0 {
		t.Fatalf("StartAt fehlt: %v", g["startAt"])
	}
	pillen := pmPillen(g)
	if len(pillen) != pacmanZeilen {
		t.Fatalf("Pillen Zeilen: %d", len(pillen))
	}
	if n := pacmanOffenePillen(pillen); n != 169 {
		t.Fatalf("Pillen beim Start: %d statt 169", n)
	}
	for _, roh := range pillen {
		if len(roh) != pacmanSpalten {
			t.Fatalf("Pillenzeile Länge %d", len(roh))
		}
	}
	h, b := pmSitz(g, "host"), pmSitz(g, "guest")
	if h == nil || b == nil {
		t.Fatalf("Sitze fehlen: %v", g["spieler"])
	}
	if pmZahl(h, "x") != 150 || pmZahl(h, "y") != 390 || pmZahl(b, "x") != 230 || pmZahl(b, "y") != 390 {
		t.Fatalf("Startpositionen falsch: host %v/%v guest %v/%v", h["x"], h["y"], b["x"], b["y"])
	}
	if pmZahl(h, "leben") != 3 || pmZahl(b, "leben") != 3 {
		t.Fatalf("Leben beim Start falsch: %v / %v", h["leben"], b["leben"])
	}
	return g
}

func TestPacmanKoopAblauf(t *testing.T) {
	p := pmNeu(t)
	pmStart(t, p)

	// Bewegung: Der Gast sieht den Host an der gemeldeten Stelle.
	p.ok("a", "sync", map[string]any{"x": 170, "y": 390, "richtung": "rechts", "leben": 3, "aus": false, "seq": 1, "level": 1, "events": []any{}})
	gb, du := p.sicht("b")
	if du != "guest" {
		t.Fatalf("du für b: %q", du)
	}
	if h := pmSitz(gb, "host"); h == nil || pmZahl(h, "x") != 170 || h["richtung"] != "rechts" {
		t.Fatalf("Gast sieht Host nicht synchron: %v", pmSitz(gb, "host"))
	}
	p.ok("b", "sync", map[string]any{"x": 250, "y": 390, "richtung": "links", "leben": 3, "aus": false, "seq": 1, "level": 1, "events": []any{}})
	ga, du := p.sicht("a")
	if du != "host" {
		t.Fatalf("du für a: %q", du)
	}
	if b := pmSitz(ga, "guest"); b == nil || pmZahl(b, "x") != 250 || b["richtung"] != "links" {
		t.Fatalf("Host sieht Gast nicht synchron: %v", pmSitz(ga, "guest"))
	}

	// Falsches Level und veraltete Sequenz werden ignoriert.
	p.ok("a", "sync", map[string]any{"x": 300, "y": 300, "seq": 9, "level": 2, "events": []any{}})
	if h := pmSitz(p.sichtRoh(t, "a"), "host"); pmZahl(h, "x") != 170 || pmZahl(h, "seq") != 1 {
		t.Fatalf("fremdes Level überschreibt Stand: %v", h)
	}
	if h := pmSitz(p.ok("a", "sync", map[string]any{"x": 11, "y": 11, "seq": 1, "level": 1, "events": []any{}}), "host"); pmZahl(h, "x") != 170 {
		t.Fatalf("veraltete Sequenz überschreibt Stand: %v", h)
	}

	// Normale Pille auf (2,1): 10 Punkte, gemeinsames Gitter, doppelt zählt nicht.
	g := p.ok("a", "sync", map[string]any{"x": 170, "y": 390, "seq": 2, "level": 1, "events": []any{
		map[string]any{"art": "pille", "x": 2, "y": 1},
	}})
	if pmZahl(g, "punkte") != 10 || pmZahl(g, "gefressen") != 1 {
		t.Fatalf("Pille zählt nicht: punkte %v gefressen %v", g["punkte"], g["gefressen"])
	}
	if pmPillen(g)[1][2] != '0' {
		t.Fatalf("Pille nicht entfernt: %q", pmPillen(g)[1])
	}
	gb, _ = p.sicht("b")
	if pmPillen(gb)[1][2] != '0' || pmZahl(gb, "punkte") != 10 {
		t.Fatalf("Gast sieht Pille/Punkte nicht: %q %v", pmPillen(gb)[1], gb["punkte"])
	}
	g = p.ok("b", "sync", map[string]any{"x": 250, "y": 390, "seq": 2, "level": 1, "events": []any{
		map[string]any{"art": "pille", "x": 2, "y": 1},
	}})
	if pmZahl(g, "punkte") != 10 || pmZahl(g, "gefressen") != 1 {
		t.Fatalf("doppelte Pille zählt: punkte %v gefressen %v", g["punkte"], g["gefressen"])
	}
	// Unbekannte Koordinaten und unbekannte Kunst zählen nicht.
	g = p.ok("b", "sync", map[string]any{"x": 250, "y": 390, "seq": 3, "level": 1, "events": []any{
		map[string]any{"art": "pille", "x": 0, "y": 0},
		map[string]any{"art": "quatsch", "punkte": 99999},
	}})
	if pmZahl(g, "punkte") != 10 {
		t.Fatalf("ungültige Ereignisse zählen: %v", g["punkte"])
	}

	// Kraftpille in der Ecke (1,1): 50 Punkte, Angstzeit für beide, Geisterkette 200/400.
	p2 := pmNeu(t)
	pmStart(t, p2)
	g = p2.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 1, "level": 1, "events": []any{
		map[string]any{"art": "pille", "x": 1, "y": 1},
	}})
	if pmZahl(g, "punkte") != 50 || pmZahl(g, "gefressen") != 1 {
		t.Fatalf("Kraftpille: punkte %v gefressen %v", g["punkte"], g["gefressen"])
	}
	if int64(pmZahl(g, "angstBis")) <= time.Now().UnixMilli() {
		t.Fatalf("AngstBis nicht gesetzt: %v", g["angstBis"])
	}
	if pmZahl(g, "kette") != 0 {
		t.Fatalf("Kette bei Kraftpille nicht 0: %v", g["kette"])
	}
	gb, _ = p2.sicht("b")
	if pmZahl(gb, "angstBis") != pmZahl(g, "angstBis") {
		t.Fatalf("Gast sieht AngstBis nicht: %v vs %v", gb["angstBis"], g["angstBis"])
	}
	g = p2.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 2, "level": 1, "events": []any{
		map[string]any{"art": "geist", "punkte": 9999},
	}})
	if pmZahl(g, "punkte") != 250 || pmZahl(g, "kette") != 1 {
		t.Fatalf("erster Geist: punkte %v kette %v", g["punkte"], g["kette"])
	}
	g = p2.ok("b", "sync", map[string]any{"x": 230, "y": 390, "seq": 1, "level": 1, "events": []any{
		map[string]any{"art": "geist"},
	}})
	if pmZahl(g, "punkte") != 650 || pmZahl(g, "kette") != 2 {
		t.Fatalf("zweiter Geist (Gast): punkte %v kette %v", g["punkte"], g["kette"])
	}
	// Abgelaufene Kraftpille: Geist zählt nicht mehr.
	mu.Lock()
	p2.room.Pacman.AngstBis = time.Now().UnixMilli() - 100
	mu.Unlock()
	g = p2.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 3, "level": 1, "events": []any{
		map[string]any{"art": "geist"},
	}})
	if pmZahl(g, "punkte") != 650 {
		t.Fatalf("Geist ohne Angst zählt: %v", g["punkte"])
	}
	// Frucht: nur erlaubte Werte.
	g = p2.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 4, "level": 1, "events": []any{
		map[string]any{"art": "frucht", "punkte": 500},
		map[string]any{"art": "frucht", "punkte": 99999},
	}})
	if pmZahl(g, "punkte") != 1150 {
		t.Fatalf("Frucht: %v statt 1150", g["punkte"])
	}

	// Pillen-Nachwuchs auf leerem Feld, solange normale Pillen da sind.
	g = p2.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 5, "level": 1, "events": []any{
		map[string]any{"art": "pilleNeu", "x": 1, "y": 1},
	}})
	if pmPillen(g)[1][1] != '2' {
		t.Fatalf("Kraftpille nicht nachgewachsen: %q", pmPillen(g)[1])
	}
	if pacmanOffenePillen(pmPillen(g)) != 169 {
		t.Fatalf("Pillen nach Nachwuchs: %d", pacmanOffenePillen(pmPillen(g)))
	}

	// Leben: Host verliert eines, Gast zwei – Partner sieht die Leben.
	g = p2.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 6, "level": 1, "leben": 2, "aus": false, "events": []any{}})
	if pmZahl(pmSitz(g, "host"), "leben") != 2 || pmZahl(pmSitz(g, "guest"), "leben") != 3 {
		t.Fatalf("Leben Host falsch: %v / %v", pmSitz(g, "host")["leben"], pmSitz(g, "guest")["leben"])
	}
	g = p2.ok("b", "sync", map[string]any{"x": 230, "y": 390, "seq": 2, "level": 1, "leben": 0, "aus": true, "events": []any{}})
	if pmSitz(g, "guest")["aus"] != true || pmZahl(g, "leben") != 0 {
		t.Fatalf("Gast aus nicht erkannt: %v", pmSitz(g, "guest"))
	}
	if g["status"] != "spiel" {
		t.Fatalf("Partie endet zu früh, Host lebt noch: %v", g["status"])
	}
	// Host verliert letztes Leben → Ergebnis, beide Panel-Werte 0.
	g = p2.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 7, "level": 1, "leben": 0, "aus": true, "events": []any{}})
	if g["status"] != "ergebnis" || g["erfolg"] != false {
		t.Fatalf("verlorene Partie nicht erkannt: %v %v", g["status"], g["erfolg"])
	}
	if !strings.Contains(g["text"].(string), "Pac-Man") {
		t.Fatalf("Ergebnistext: %q", g["text"])
	}
	if r := p2.ruf("b", "start", nil); r.Code != http.StatusForbidden {
		t.Fatalf("Neue Partie durch Gast: %d statt 403", r.Code)
	}
	// Neustart direkt aus dem Ergebnis (Host).
	g = p2.ok("a", "start", nil)
	if g["status"] != "spiel" || pmZahl(g, "level") != 1 || pmZahl(g, "punkte") != 0 {
		t.Fatalf("Revanche falsch: %v", g)
	}
	if pmZahl(pmSitz(g, "host"), "leben") != 3 || pmZahl(pmSitz(g, "guest"), "leben") != 3 {
		t.Fatalf("Leben nach Revanche: %v / %v", pmSitz(g, "host")["leben"], pmSitz(g, "guest")["leben"])
	}
	// Reset aus dem Ergebnis.
	g = p2.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 1, "level": 1, "leben": 0, "aus": true, "events": []any{}})
	g = p2.ok("b", "sync", map[string]any{"x": 230, "y": 390, "seq": 1, "level": 1, "leben": 0, "aus": true, "events": []any{}})
	if g["status"] != "ergebnis" {
		t.Fatalf("nicht im Ergebnis: %v", g["status"])
	}
	g = p2.ok("a", "reset", nil)
	if g["status"] != "invited" {
		t.Fatalf("Reset-Status: %v", g["status"])
	}
	if r := p2.ruf("a", "reset", nil); r.Code != http.StatusConflict {
		t.Fatalf("Reset im invited: %d statt 409", r.Code)
	}

	// Gast verlässt den Tisch: Partie ist weg.
	p2.ok("b", "leave", nil)
	if _, _, ok := pmStandRoh(t, p2, "a"); ok {
		t.Fatalf("Tisch nach leave noch da")
	}
	if _, du := p2.sicht("c"); du != "" {
		t.Fatalf("Nichtspieler c hat Rolle %q", du)
	}
}

func (p *pmPruefer) sichtRoh(t *testing.T, id string) map[string]any {
	t.Helper()
	g, _ := p.sicht(id)
	if g == nil {
		t.Fatalf("kein Stand für %s", id)
	}
	return g
}

func pmStandRoh(t *testing.T, p *pmPruefer, id string) (map[string]any, string, bool) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, mitToken(p.room.Code, id, "/api/pacman?room="+p.room.Code+"&id="+id), nil)
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(pacmanHandler)).ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		return nil, "", false
	}
	var antwort struct {
		Game map[string]any `json:"game"`
		Du   string         `json:"du"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
	return antwort.Game, antwort.Du, true
}

func pmAllePillenEvents(pillen []string) []any {
	ev := []any{}
	for y := 0; y < len(pillen) && y < pacmanZeilen; y++ {
		for x := 0; x < pacmanSpalten && x < len(pillen[y]); x++ {
			if pillen[y][x] == '1' || pillen[y][x] == '2' {
				ev = append(ev, map[string]any{"art": "pille", "x": x, "y": y})
			}
		}
	}
	return ev
}

func TestPacmanLevelAbschluss(t *testing.T) {
	p := pmNeu(t)
	pmStart(t, p)

	// Host isst eine normale Pille, Gast isst den Rest (inklusive Kraftpillen).
	g := p.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 1, "level": 1, "events": []any{
		map[string]any{"art": "pille", "x": 1, "y": 1}, // Kraftpille
	}})
	// Gast isst alle übrigen Pillen; Kraftpille (1,1) ist weg, Angst läuft.
	g = p.ok("b", "sync", map[string]any{"x": 230, "y": 390, "seq": 1, "level": 1, "events": pmAllePillenEvents(pmPillen(g))})
	if pmZahl(g, "gefressen") != 169 {
		t.Fatalf("nicht alle Pillen gezählt: %v", g["gefressen"])
	}
	if pacmanOffenePillen(pmPillen(g)) != 0 {
		t.Fatalf("Pillen übrig: %d", pacmanOffenePillen(pmPillen(g)))
	}
	if pmZahl(g, "punkte") != 50+165*10+3*50 {
		t.Fatalf("Punkte nach allen Pillen: %v statt 1850", g["punkte"])
	}
	if pmZahl(g, "levelFertigBis") <= 0 {
		t.Fatalf("LevelFertigBis fehlt: %v", g["levelFertigBis"])
	}
	if pmZahl(g, "level") != 1 || g["status"] != "spiel" {
		t.Fatalf("verfrühter Levelwechsel: %v / %v", g["level"], g["status"])
	}
	// Kraftpille nachträglich auf leerem Gitter nicht erlaubt.
	g = p.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 2, "level": 1, "events": []any{
		map[string]any{"art": "pilleNeu", "x": 1, "y": 1},
	}})
	if pacmanOffenePillen(pmPillen(g)) != 0 {
		t.Fatalf("Pille auf leerem Gitter nachgewachsen: %d", pacmanOffenePillen(pmPillen(g)))
	}
	// Leben bleibt beim Levelwechsel erhalten: Host verliert vorher ein Leben.
	p.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 3, "level": 1, "leben": 2, "aus": false, "events": []any{}})
	mu.Lock()
	p.room.Pacman.LevelFertigBis = time.Now().UnixMilli() - 10
	mu.Unlock()
	// Nächster Sync mit altem Level 1 löst den Wechsel aus.
	g = p.ok("a", "sync", map[string]any{"x": 150, "y": 390, "seq": 4, "level": 1, "leben": 2, "events": []any{}})
	if pmZahl(g, "level") != 2 || g["status"] != "spiel" {
		t.Fatalf("kein Levelwechsel: %v / %v", g["level"], g["status"])
	}
	if pmZahl(g, "levelFertigBis") != 0 || pmZahl(g, "gefressen") != 0 || pmZahl(g, "kette") != 0 || pmZahl(g, "angstBis") != 0 {
		t.Fatalf("Level 2 nicht zurückgesetzt: %v", g)
	}
	if pacmanOffenePillen(pmPillen(g)) != 169 {
		t.Fatalf("Level 2 Pillen: %d", pacmanOffenePillen(pmPillen(g)))
	}
	if int64(pmZahl(g, "startAt")) <= time.Now().UnixMilli() {
		t.Fatalf("StartAt Level 2 nicht in der Zukunft: %v", g["startAt"])
	}
	if pmZahl(pmSitz(g, "host"), "leben") != 2 || pmZahl(pmSitz(g, "guest"), "leben") != 3 {
		t.Fatalf("Leben nach Levelwechsel: %v / %v", pmSitz(g, "host")["leben"], pmSitz(g, "guest")["leben"])
	}
	if pmZahl(pmSitz(g, "host"), "x") != 150 || pmZahl(pmSitz(g, "guest"), "x") != 230 {
		t.Fatalf("Startpositionen Level 2: %v / %v", pmSitz(g, "host")["x"], pmSitz(g, "guest")["x"])
	}
	if pmZahl(pmSitz(g, "host"), "seq") != 0 || pmZahl(pmSitz(g, "guest"), "seq") != 0 {
		t.Fatalf("Seq nach Levelwechsel nicht 0: %v / %v", pmSitz(g, "host")["seq"], pmSitz(g, "guest")["seq"])
	}
	// Ein alter Sync mit Level 1 ändert in Level 2 nichts mehr.
	g = p.ok("b", "sync", map[string]any{"x": 10, "y": 10, "seq": 99, "level": 1, "events": []any{
		map[string]any{"art": "pille", "x": 1, "y": 1},
	}})
	if pmZahl(g, "level") != 2 || pmZahl(pmSitz(g, "guest"), "x") != 230 || pmZahl(g, "punkte") != 1850 {
		t.Fatalf("alter Level-Sync wirkt in Level 2: %v", g)
	}
	// Frischer Sync in Level 2 mit neuer Sequenz isst wieder Pillen.
	g = p.ok("b", "sync", map[string]any{"x": 230, "y": 390, "seq": 1, "level": 2, "events": []any{
		map[string]any{"art": "pille", "x": 2, "y": 1},
	}})
	if pmZahl(g, "gefressen") != 1 || pmZahl(g, "punkte") != 1860 {
		t.Fatalf("Level-2-Pille: gefressen %v punkte %v", g["gefressen"], g["punkte"])
	}
	// Gastgeber-Rolle prüfen: Gast bekommt 403 bei create für fremden Tisch, etc.
	if r := p.ruf("c", "join", nil); r.Code != http.StatusConflict {
		t.Fatalf("Join als Dritter: %d statt 409", r.Code)
	}
}

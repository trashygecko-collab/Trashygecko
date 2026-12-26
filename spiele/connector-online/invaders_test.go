package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type ivPruefer struct {
	t     *testing.T
	room  *Room
	ruf   func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder
	sicht func(id string) (map[string]any, string)
}

func ivNeu(t *testing.T) *ivPruefer {
	t.Helper()
	now := time.Now()
	room := &Room{
		Code: "TG-IV1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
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
	p := &ivPruefer{t: t, room: room}
	p.ruf = func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
		if koerper == nil {
			koerper = map[string]any{}
		}
		koerper["id"] = id
		rumpf, _ := json.Marshal(koerper)
		ziel := "/api/invaders?room=" + room.Code
		if aktion != "" {
			ziel += "&action=" + aktion
		}
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, ziel), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(invadersHandler)).ServeHTTP(rec, req)
		return rec
	}
	p.sicht = func(id string) (map[string]any, string) {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/invaders?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(invadersHandler)).ServeHTTP(rec, req)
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

func (p *ivPruefer) ok(id, aktion string, koerper map[string]any) map[string]any {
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

func ivSitz(g map[string]any, rolle string) map[string]any {
	liste, _ := g["spieler"].([]any)
	for _, roh := range liste {
		s, _ := roh.(map[string]any)
		if s != nil && s["rolle"] == rolle {
			return s
		}
	}
	return nil
}

func ivZahl(g map[string]any, feld string) float64 {
	v, _ := g[feld].(float64)
	return v
}

func ivStart(t *testing.T, p *ivPruefer) map[string]any {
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
	if ivZahl(g, "level") != 1 || ivZahl(g, "punkte") != 0 || ivZahl(g, "leben") != 3 {
		t.Fatalf("Startwerte falsch: %v", g)
	}
	if ivZahl(g, "startAt") <= 0 || ivZahl(g, "levelAnzahl") != 20 {
		t.Fatalf("StartAt/LevelAnzahl fehlt: %v", g)
	}
	h, b := ivSitz(g, "host"), ivSitz(g, "guest")
	if h == nil || b == nil {
		t.Fatalf("Sitze fehlen: %v", g["spieler"])
	}
	if ivZahl(h, "x") != 93 || ivZahl(h, "y") != 468 || ivZahl(b, "x") != 313 || ivZahl(b, "y") != 468 {
		t.Fatalf("Startpositionen falsch: host %v/%v guest %v/%v", h["x"], h["y"], b["x"], b["y"])
	}
	return g
}

func TestInvadersKoopAblauf(t *testing.T) {
	p := ivNeu(t)
	ivStart(t, p)

	// Host meldet die gemeinsame Welle, Punkte und beide Turmpositionen.
	stand := map[string]any{"level": 1, "tick": 7, "inv": []any{map[string]any{"a": "drohne", "x": 100, "y": 60, "h": 1}}}
	g := p.ok("a", "sync", map[string]any{"level": 1, "punkte": 30, "leben": 3, "x": 150, "gastX": 280,
		"wellenstand": stand, "seq": 1})
	if ivZahl(g, "punkte") != 30 || ivZahl(ivSitz(g, "host"), "x") != 150 || ivZahl(ivSitz(g, "guest"), "x") != 280 {
		t.Fatalf("Host-Sync nicht übernommen: punkte %v host %v guest %v", g["punkte"], ivSitz(g, "host"), ivSitz(g, "guest"))
	}
	gb, du := p.sicht("b")
	if du != "guest" {
		t.Fatalf("du für b: %q", du)
	}
	if ivZahl(gb, "punkte") != 30 || ivZahl(gb, "leben") != 3 {
		t.Fatalf("Gast sieht Punkte/Leben nicht: %v / %v", gb["punkte"], gb["leben"])
	}
	ws, _ := gb["wellenstand"].(map[string]any)
	if ws == nil || ivZahl(ws, "tick") != 7 {
		t.Fatalf("Gast sieht Wellenstand nicht: %v", gb["wellenstand"])
	}
	if ivZahl(gb, "levelFertigBis") != 0 {
		t.Fatalf("LevelFertigBis zu früh: %v", gb["levelFertigBis"])
	}

	// Gast schickt seine Tasten und Schusszähler; Host sieht beides.
	g = p.ok("b", "sync", map[string]any{"level": 1, "links": true, "rechts": false, "feuerSeq": 2, "novaSeq": 1, "seq": 1})
	gb = p.ok("b", "sync", map[string]any{"level": 1, "links": false, "rechts": true, "feuerSeq": 3, "novaSeq": 1, "seq": 2})
	if ivSitz(g, "guest")["links"] != true && ivSitz(g, "guest")["rechts"] != true {
		t.Fatalf("Gast-Eingabe nicht gespeichert: %v", ivSitz(g, "guest"))
	}
	ga, du := p.sicht("a")
	if du != "host" {
		t.Fatalf("du für a: %q", du)
	}
	gast := ivSitz(ga, "guest")
	if gast == nil || gast["rechts"] != true || ivZahl(gast, "feuerSeq") != 3 || ivZahl(gast, "novaSeq") != 1 {
		t.Fatalf("Host sieht Gast-Eingabe nicht: %v", gast)
	}

	// Gast kann Punkte/Leben nicht ändern; falsches Level und alte Sequenz werden ignoriert.
	g = p.ok("b", "sync", map[string]any{"level": 1, "punkte": 9999, "leben": 0, "links": false, "seq": 3})
	if ivZahl(g, "punkte") != 30 || ivZahl(g, "leben") != 3 {
		t.Fatalf("Gast überschreibt gemeinsame Werte: punkte %v leben %v", g["punkte"], g["leben"])
	}
	g = p.ok("a", "sync", map[string]any{"level": 2, "punkte": 500, "leben": 1, "x": 300, "seq": 9})
	if ivZahl(g, "punkte") != 30 || ivZahl(g, "level") != 1 || ivZahl(ivSitz(g, "host"), "x") != 150 {
		t.Fatalf("fremdes Level überschreibt Stand: %v", g)
	}
	g = p.ok("a", "sync", map[string]any{"level": 1, "punkte": 500, "leben": 1, "x": 300, "seq": 1})
	if ivZahl(g, "punkte") != 30 || ivZahl(ivSitz(g, "host"), "x") != 150 {
		t.Fatalf("veraltete Sequenz überschreibt Stand: %v", g)
	}

	// Punkte wachsen, ein Treffer kostet ein gemeinsames Leben.
	g = p.ok("a", "sync", map[string]any{"level": 1, "punkte": 45, "leben": 2, "x": 170, "gastX": 300, "seq": 2})
	if ivZahl(g, "punkte") != 45 || ivZahl(g, "leben") != 2 {
		t.Fatalf("Punkte/Leben falsch: %v / %v", g["punkte"], g["leben"])
	}
	gb, _ = p.sicht("b")
	if ivZahl(gb, "punkte") != 45 || ivZahl(gb, "leben") != 2 {
		t.Fatalf("Gast sieht neuen Stand nicht: %v / %v", gb["punkte"], gb["leben"])
	}

	// Sieg: letzte Welle, LevelFertigBis abgelaufen → Level 2, Leben/Punkte bleiben.
	p2 := ivNeu(t)
	ivStart(t, p2)
	g = p2.ok("a", "sync", map[string]any{"level": 1, "punkte": 120, "leben": 2, "x": 150, "gastX": 280,
		"wellenstand": stand, "welleFertig": true, "seq": 1})
	if ivZahl(g, "levelFertigBis") <= 0 || ivZahl(g, "level") != 1 || g["status"] != "spiel" {
		t.Fatalf("Wellenende nicht erkannt: %v %v %v", g["level"], g["levelFertigBis"], g["status"])
	}
	if ivZahl(ivSitz(g, "host"), "x") != 150 || ivZahl(ivSitz(g, "guest"), "x") != 280 {
		t.Fatalf("Positionen beim Wellenende verschoben: %v / %v", ivSitz(g, "host")["x"], ivSitz(g, "guest")["x"])
	}
	mu.Lock()
	p2.room.Invaders.LevelFertigBis = time.Now().UnixMilli() - 10
	mu.Unlock()
	g = p2.ok("a", "sync", map[string]any{"level": 1, "punkte": 120, "leben": 2, "x": 150, "gastX": 280, "seq": 2})
	if ivZahl(g, "level") != 2 || g["status"] != "spiel" {
		t.Fatalf("kein Levelwechsel: %v / %v", g["level"], g["status"])
	}
	if ivZahl(g, "punkte") != 120 || ivZahl(g, "leben") != 2 {
		t.Fatalf("Punkte/Leben beim Levelwechsel verloren: %v / %v", g["punkte"], g["leben"])
	}
	if ivZahl(g, "levelFertigBis") != 0 || ivZahl(g, "startAt") <= float64(time.Now().UnixMilli()) {
		t.Fatalf("Level 2 nicht zurückgesetzt: %v / %v", g["levelFertigBis"], g["startAt"])
	}
	if _, da := g["wellenstand"]; da {
		t.Fatalf("alter Wellenstand bleibt in Level 2: %v", g["wellenstand"])
	}
	h2, b2 := ivSitz(g, "host"), ivSitz(g, "guest")
	if ivZahl(h2, "x") != 93 || ivZahl(b2, "x") != 313 || ivZahl(h2, "seq") != 0 || ivZahl(b2, "seq") != 0 {
		t.Fatalf("Startpositionen/Seq Level 2 falsch: %v / %v", h2, b2)
	}
	// Ein alter Sync mit Level 1 ändert in Level 2 nichts mehr.
	g = p2.ok("a", "sync", map[string]any{"level": 1, "punkte": 999, "x": 400, "seq": 99})
	if ivZahl(g, "level") != 2 || ivZahl(g, "punkte") != 120 || ivZahl(ivSitz(g, "host"), "x") != 93 {
		t.Fatalf("alter Level-Sync wirkt in Level 2: %v", g)
	}

	// Letztes Level: Sieg nach Ablauf der Pause.
	p3 := ivNeu(t)
	ivStart(t, p3)
	mu.Lock()
	p3.room.Invaders.Level = 20
	mu.Unlock()
	g = p3.ok("a", "sync", map[string]any{"level": 20, "punkte": 5000, "leben": 3, "x": 150, "gastX": 280,
		"wellenstand": stand, "welleFertig": true, "seq": 1})
	mu.Lock()
	p3.room.Invaders.LevelFertigBis = time.Now().UnixMilli() - 10
	mu.Unlock()
	g = p3.ok("a", "sync", map[string]any{"level": 20, "punkte": 5000, "leben": 3, "x": 150, "gastX": 280, "seq": 2})
	if g["status"] != "ergebnis" || g["erfolg"] != true {
		t.Fatalf("Sieg nicht erkannt: %v %v", g["status"], g["erfolg"])
	}
	if !strings.Contains(g["text"].(string), "zwanzig") {
		t.Fatalf("Siegtext: %q", g["text"])
	}
	if r := p3.ruf("b", "start", nil); r.Code != http.StatusForbidden {
		t.Fatalf("Ravanche durch Gast: %d statt 403", r.Code)
	}
	g = p3.ok("a", "start", nil)
	if g["status"] != "spiel" || ivZahl(g, "level") != 1 || ivZahl(g, "punkte") != 0 || ivZahl(g, "leben") != 3 {
		t.Fatalf("Revanche falsch: %v", g)
	}

	// Verlust: Flotte unten / keine Leben mehr → Ergebnis, danach Reset.
	p4 := ivNeu(t)
	ivStart(t, p4)
	g = p4.ok("a", "sync", map[string]any{"level": 1, "punkte": 75, "leben": 0, "x": 150, "gastX": 280,
		"verlust": "Die Flotte ist unten angekommen. Level 1", "seq": 1})
	if g["status"] != "ergebnis" || g["erfolg"] != false {
		t.Fatalf("Niederlage nicht erkannt: %v %v", g["status"], g["erfolg"])
	}
	if !strings.Contains(g["text"].(string), "Flotte") {
		t.Fatalf("Verlusttext: %q", g["text"])
	}
	g = p4.ok("a", "reset", nil)
	if g["status"] != "invited" || ivZahl(g, "leben") != 3 || ivZahl(g, "punkte") != 0 {
		t.Fatalf("Reset-Status falsch: %v", g)
	}
	if r := p4.ruf("a", "reset", nil); r.Code != http.StatusConflict {
		t.Fatalf("Reset im invited: %d statt 409", r.Code)
	}
	// Gast verlässt den Tisch: Partie ist weg.
	p4.ok("b", "leave", nil)
	if _, _, ok := ivStandRoh(t, p4, "a"); ok {
		t.Fatalf("Tisch nach leave noch da")
	}
	if _, du := p4.sicht("c"); du != "" {
		t.Fatalf("Nichtspieler c hat Rolle %q", du)
	}
	if r := p4.ruf("c", "join", nil); r.Code != http.StatusConflict {
		t.Fatalf("Join als Dritter: %d statt 409", r.Code)
	}
}

func ivStandRoh(t *testing.T, p *ivPruefer, id string) (map[string]any, string, bool) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, mitToken(p.room.Code, id, "/api/invaders?room="+p.room.Code+"&id="+id), nil)
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(invadersHandler)).ServeHTTP(rec, req)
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

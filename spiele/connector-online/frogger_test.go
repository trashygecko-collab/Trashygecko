package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type frPruefer struct {
	t     *testing.T
	room  *Room
	ruf   func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder
	sicht func(id string) (map[string]any, string)
}

func frNeu(t *testing.T) *frPruefer {
	t.Helper()
	now := time.Now()
	room := &Room{
		Code: "TG-FR1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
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
	p := &frPruefer{t: t, room: room}
	p.ruf = func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
		if koerper == nil {
			koerper = map[string]any{}
		}
		koerper["id"] = id
		rumpf, _ := json.Marshal(koerper)
		ziel := "/api/frogger?room=" + room.Code
		if aktion != "" {
			ziel += "&action=" + aktion
		}
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, ziel), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(froggerHandler)).ServeHTTP(rec, req)
		return rec
	}
	p.sicht = func(id string) (map[string]any, string) {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/frogger?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(froggerHandler)).ServeHTTP(rec, req)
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

func (p *frPruefer) ok(id, aktion string, koerper map[string]any) map[string]any {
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

func frSitz(g map[string]any, rolle string) map[string]any {
	liste, _ := g["spieler"].([]any)
	for _, roh := range liste {
		s, _ := roh.(map[string]any)
		if s != nil && s["rolle"] == rolle {
			return s
		}
	}
	return nil
}

func frStart(t *testing.T, p *frPruefer) map[string]any {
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
	if g["level"].(float64) != 1 || g["punkte"].(float64) != 0 || g["leben"].(float64) != 3 {
		t.Fatalf("Startwerte falsch: %v", g)
	}
	if g["startAt"].(float64) <= 0 {
		t.Fatalf("StartAt fehlt: %v", g["startAt"])
	}
	h, b := frSitz(g, "host"), frSitz(g, "guest")
	if h == nil || b == nil {
		t.Fatalf("Sitze fehlen: %v", g["spieler"])
	}
	if h["x"].(float64) != 176 || h["y"].(float64) != 400 || b["x"].(float64) != 240 || b["y"].(float64) != 400 {
		t.Fatalf("Startpositionen falsch: host %v/%v guest %v/%v", h["x"], h["y"], b["x"], b["y"])
	}
	return g
}

func TestFroggerKoopAblauf(t *testing.T) {
	p := frNeu(t)
	frStart(t, p)

	// Beide Geräte melden ihren eigenen Froschstand; der andere sieht ihn.
	p.ok("a", "sync", map[string]any{"x": 208, "y": 368, "huepfend": false, "zuHause": false, "bucht": -1, "zeit": 32, "tode": 0, "seq": 1, "level": 1})
	gb, du := p.sicht("b")
	if du != "guest" {
		t.Fatalf("du für b: %q", du)
	}
	if h := frSitz(gb, "host"); h == nil || h["x"].(float64) != 208 || h["y"].(float64) != 368 {
		t.Fatalf("Gast sieht Host nicht synchron: %v", frSitz(gb, "host"))
	}
	p.ok("b", "sync", map[string]any{"x": 272, "y": 368, "huepfend": false, "zuHause": false, "bucht": -1, "zeit": 31, "tode": 0, "seq": 1, "level": 1})
	ga, du := p.sicht("a")
	if du != "host" {
		t.Fatalf("du für a: %q", du)
	}
	if b := frSitz(ga, "guest"); b == nil || b["x"].(float64) != 272 {
		t.Fatalf("Host sieht Gast nicht synchron: %v", frSitz(ga, "guest"))
	}

	// Falsches Level wird ignoriert, veraltete Sequenz ebenso.
	p.ok("a", "sync", map[string]any{"x": 300, "y": 300, "seq": 9, "level": 2})
	if h := frSitz(p.sichtRoh(t, "a"), "host"); h["x"].(float64) != 208 || h["seq"].(float64) != 1 {
		t.Fatalf("fremdes Level überschreibt Stand: %v", h)
	}
	p.ok("a", "sync", map[string]any{"x": 208, "y": 368, "seq": 2, "level": 1})
	if h := frSitz(p.ok("a", "sync", map[string]any{"x": 11, "y": 11, "seq": 1, "level": 1}), "host"); h["x"].(float64) != 208 {
		t.Fatalf("veraltete Sequenz überschreibt Stand: %v", h)
	}

	// Erster Frosch kommt an: Bucht 0 belegt, Punkte gutgeschrieben.
	g := p.ok("a", "sync", map[string]any{"x": 48, "y": 16, "huepfend": false, "zuHause": true, "bucht": 0, "zeit": 30, "tode": 0, "seq": 3, "level": 1})
	gh := frSitz(g, "host")
	if gh["zuHause"] != true || gh["bucht"].(float64) != 0 {
		t.Fatalf("Host nicht im Ziel: %v", gh)
	}
	if g["punkte"].(float64) != 110 {
		t.Fatalf("Punkte nach erster Bucht: %v statt 110", g["punkte"])
	}
	if g["status"] != "spiel" || g["level"].(float64) != 1 {
		t.Fatalf("Level darf erst mit beiden Fröschen enden: %v / %v", g["status"], g["level"])
	}

	// Zweiter Frosch versucht dieselbe Bucht: wird abgelehnt.
	g = p.ok("b", "sync", map[string]any{"x": 48, "y": 16, "huepfend": false, "zuHause": true, "bucht": 0, "zeit": 30, "tode": 0, "seq": 2, "level": 1})
	if frSitz(g, "guest")["zuHause"] == true || g["punkte"].(float64) != 110 {
		t.Fatalf("doppelte Bucht angenommen: %v, Punkte %v", frSitz(g, "guest"), g["punkte"])
	}

	// Zweiter Frosch in anderer Bucht: gemeinsamer Abschluss wird vorbereitet.
	g = p.ok("b", "sync", map[string]any{"x": 112, "y": 16, "huepfend": false, "zuHause": true, "bucht": 2, "zeit": 28, "tode": 0, "seq": 3, "level": 1})
	if g["levelFertigBis"].(float64) <= 0 {
		t.Fatalf("LevelFertigBis fehlt nach beiden Fröschen: %v", g)
	}
	if g["status"] != "spiel" || g["level"].(float64) != 1 {
		t.Fatalf("verfrühter Levelwechsel: %v / %v", g["status"], g["level"])
	}

	// Nach Ablauf der Pause schaltet der Server auf Level 2, beide Frösche neu am Start.
	mu.Lock()
	p.room.Frogger.LevelFertigBis = time.Now().UnixMilli() - 10
	mu.Unlock()
	g = p.ok("a", "sync", map[string]any{"x": 48, "y": 16, "huepfend": false, "zuHause": true, "bucht": 0, "zeit": 30, "tode": 0, "seq": 4, "level": 1})
	if g["level"].(float64) != 2 || g["status"] != "spiel" {
		t.Fatalf("kein Levelwechsel: %v / %v", g["level"], g["status"])
	}
	if g["levelFertigBis"].(float64) != 0 {
		t.Fatalf("LevelFertigBis nicht zurückgesetzt: %v", g["levelFertigBis"])
	}
	for _, rolle := range []string{"host", "guest"} {
		s := frSitz(g, rolle)
		if s["zuHause"] == true || s["bucht"].(float64) != -1 {
			t.Fatalf("%s nach Levelwechsel nicht zurückgesetzt: %v", rolle, s)
		}
	}
	if g["punkte"].(float64) != 110+50+28*2+200 {
		t.Fatalf("Punkte nach Levelwechsel: %v", g["punkte"])
	}

	// Leben: zwei Tode Gast, einer Host → Spiel ist verloren.
	p.ok("b", "sync", map[string]any{"x": 240, "y": 400, "zeit": 33, "tode": 2, "seq": 4, "level": 2})
	g = p.ok("a", "sync", map[string]any{"x": 176, "y": 400, "zeit": 33, "tode": 1, "seq": 5, "level": 2})
	if g["leben"].(float64) != 0 || g["status"] != "ergebnis" || g["erfolg"] != false {
		t.Fatalf("verlorene Partie nicht erkannt: %v", g)
	}
	if r := p.ruf("b", "start", nil); r.Code != http.StatusForbidden {
		t.Fatalf("Neue Partie durch Gast: %d statt 403", r.Code)
	}
	g = p.ok("a", "reset", nil)
	if g["status"] != "invited" {
		t.Fatalf("Reset-Status: %v", g["status"])
	}
	g = p.ok("a", "start", nil)
	if g["status"] != "spiel" || g["level"].(float64) != 1 || g["punkte"].(float64) != 0 || g["leben"].(float64) != 3 {
		t.Fatalf("Revanche falsch: %v", g)
	}

	// Gast verlässt den Tisch: Partie ist weg.
	p.ok("b", "leave", nil)
	if _, _, ok := frStandRoh(t, p, "a"); ok {
		t.Fatalf("Tisch nach leave noch da")
	}
}

func (p *frPruefer) sichtRoh(t *testing.T, id string) map[string]any {
	t.Helper()
	g, _ := p.sicht(id)
	if g == nil {
		t.Fatalf("kein Stand für %s", id)
	}
	return g
}

func frStandRoh(t *testing.T, p *frPruefer, id string) (map[string]any, string, bool) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, mitToken(p.room.Code, id, "/api/frogger?room="+p.room.Code+"&id="+id), nil)
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(froggerHandler)).ServeHTTP(rec, req)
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

func TestFroggerSiegUndStaleSicht(t *testing.T) {
	p := frNeu(t)
	frStart(t, p)
	mu.Lock()
	g := p.room.Frogger
	g.Level = froggerLevelAnzahl
	g.Host.ZuHause = true
	g.Host.Bucht = 1
	p.room.Frogger.LevelFertigBis = time.Now().UnixMilli() - 10
	mu.Unlock()
	// Zweiter Frosch kommt in Bucht 4 an; die Pause ist schon abgelaufen,
	// also entscheidet der Server direkt auf Erfolg.
	view := p.ok("b", "sync", map[string]any{"x": 304, "y": 16, "huepfend": false, "zuHause": true, "bucht": 4, "zeit": 25, "tode": 0, "seq": 1, "level": froggerLevelAnzahl})
	if view["status"] != "ergebnis" || view["erfolg"] != true {
		t.Fatalf("Sieg nicht erkannt: %v", view)
	}
	if text, _ := view["text"].(string); !strings.Contains(text, "geschafft") {
		t.Fatalf("Siegttext fehlt: %q", text)
	}
	if _, du := p.sicht("c"); du != "" {
		t.Fatalf("Nichtspieler c hat Rolle %q", du)
	}
}

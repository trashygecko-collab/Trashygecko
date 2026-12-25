package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type flPruefer struct {
	t     *testing.T
	room  *Room
	ruf   func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder
	sicht func(id string) (map[string]any, string)
}

func flNeu(t *testing.T) *flPruefer {
	t.Helper()
	now := time.Now()
	room := &Room{
		Code: "TG-FL1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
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
	p := &flPruefer{t: t, room: room}
	p.ruf = func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
		if koerper == nil {
			koerper = map[string]any{}
		}
		koerper["id"] = id
		rumpf, _ := json.Marshal(koerper)
		ziel := "/api/flappybird?room=" + room.Code
		if aktion != "" {
			ziel += "&action=" + aktion
		}
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, ziel), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(flappyHandler)).ServeHTTP(rec, req)
		return rec
	}
	p.sicht = func(id string) (map[string]any, string) {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/flappybird?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(flappyHandler)).ServeHTTP(rec, req)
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

func (p *flPruefer) ok(id, aktion string, koerper map[string]any) map[string]any {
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

func flSitz(g map[string]any, rolle string) map[string]any {
	liste, _ := g["spieler"].([]any)
	for _, roh := range liste {
		s, _ := roh.(map[string]any)
		if s != nil && s["rolle"] == rolle {
			return s
		}
	}
	return nil
}

func flStart(t *testing.T, p *flPruefer) map[string]any {
	t.Helper()
	p.ok("a", "create", nil)
	if r := p.ruf("a", "start", nil); r.Code != http.StatusConflict {
		t.Fatalf("Start ohne Gast: %d statt 409", r.Code)
	}
	p.ok("b", "join", nil)
	if r := p.ruf("b", "start", nil); r.Code != http.StatusForbidden {
		t.Fatalf("Start durch Gast in der Lobby: %d statt 403", r.Code)
	}
	p.ok("a", "stil", map[string]any{"stil": "maedchen"})
	p.ok("b", "stil", map[string]any{"stil": "buben"})
	g := p.ok("a", "start", nil)
	if g["status"] != "spiel" {
		t.Fatalf("Status nach Start: %v", g["status"])
	}
	if g["seed"].(float64) == 0 || g["startAt"].(float64) <= 0 {
		t.Fatalf("Seed/StartAt fehlen: %v %v", g["seed"], g["startAt"])
	}
	return g
}

func TestFlappyBirdRennenAblauf(t *testing.T) {
	p := flNeu(t)
	flStart(t, p)

	// Flugstand kommt an und beide sehen dasselbe.
	p.ok("a", "sync", map[string]any{"y": 300, "vy": -2, "drall": 0.1, "fluegel": 0.5, "punkte": 2, "lebt": true, "zeit": 1.2, "seq": 3})
	gb, du := p.sicht("b")
	if du != "guest" {
		t.Fatalf("Sitz von b: %q", du)
	}
	a := flSitz(gb, "host")
	if a == nil || a["y"].(float64) != 300 || a["punkte"].(float64) != 2 {
		t.Fatalf("Stand von a bei b: %v", a)
	}
	if ga, duA := p.sicht("a"); duA != "host" || flSitz(ga, "guest")["lebt"] != true {
		t.Fatalf("Sitz von a: %q", duA)
	}

	// Veraltetes Paket setzt nichts zurück.
	p.ok("a", "sync", map[string]any{"y": 111, "punkte": 0, "lebt": true, "seq": 1})
	if ga, _ := p.sicht("a"); flSitz(ga, "host")["y"].(float64) != 300 {
		t.Fatalf("altes Paket hat den Stand überschrieben: %v", flSitz(ga, "host"))
	}

	// b stirbt zuerst, a gewinnt nach der Karenz.
	p.ok("b", "sync", map[string]any{"y": 590, "lebt": false, "punkte": 1, "seq": 1})
	if gz, _ := p.sicht("a"); gz["status"] != "spiel" {
		t.Fatalf("Ergebnis zu früh: %v", gz["status"])
	}
	deadline := time.Now().Add(2 * time.Second)
	var ende map[string]any
	for time.Now().Before(deadline) {
		ende, _ = p.sicht("a")
		if ende["status"] == "ergebnis" {
			break
		}
		time.Sleep(60 * time.Millisecond)
	}
	if ende["status"] != "ergebnis" || ende["siegerId"] != "a" || ende["grund"] != "ueberlebt" {
		t.Fatalf("Ergebnis nach Tod von b: %v", ende)
	}
	if !strings.Contains(ende["text"].(string), "Anna gewinnt") {
		t.Fatalf("Ergebnistext: %v", ende["text"])
	}
	// Ein verspätetes sync eines Toten ändert nichts.
	if r := p.ruf("b", "sync", nil); r.Code != http.StatusConflict {
		t.Fatalf("sync nach Ergebnis: %d", r.Code)
	}

	// Revanche: auch der Gast darf starten, neuer Seed, alles zurückgesetzt.
	altSeed := ende["seed"]
	g2 := p.ok("b", "start", nil)
	if g2["status"] != "spiel" || g2["seed"] == altSeed {
		t.Fatalf("Revanche: %v / Seed %v (alt %v)", g2["status"], g2["seed"], altSeed)
	}
	if flSitz(g2, "host")["lebt"] != true || flSitz(g2, "guest")["lebt"] != true {
		t.Fatalf("Revanche nicht zurückgesetzt: %v", g2["spieler"])
	}
	if flSitz(g2, "host")["stil"] != "maedchen" || flSitz(g2, "guest")["stil"] != "buben" {
		t.Fatalf("Stil verloren: %v", g2["spieler"])
	}
}

func TestFlappyBirdGleichzeitigUnentschieden(t *testing.T) {
	p := flNeu(t)
	flStart(t, p)
	p.ok("a", "sync", map[string]any{"y": 590, "lebt": false, "punkte": 3, "seq": 1})
	p.ok("b", "sync", map[string]any{"y": 588, "lebt": false, "punkte": 3, "seq": 1})
	g, _ := p.sicht("a")
	if g["status"] != "ergebnis" {
		t.Fatalf("beide tot, Status: %v", g["status"])
	}
	if g["siegerId"] != "" || g["grund"] != "gleichzeitig" {
		t.Fatalf("kein Unentschieden: sieger=%v grund=%v", g["siegerId"], g["grund"])
	}
}

func TestFlappyBirdNacheinanderUndAufgabe(t *testing.T) {
	p := flNeu(t)
	flStart(t, p)
	// b stirbt, a stirbt 700 ms später (außerhalb des Gleichzeitig-Fensters).
	p.ok("b", "sync", map[string]any{"y": 590, "lebt": false, "punkte": 2, "seq": 1})
	time.Sleep(700 * time.Millisecond)
	p.ok("a", "sync", map[string]any{"y": 590, "lebt": false, "punkte": 4, "seq": 1})
	g, _ := p.sicht("a")
	if g["status"] != "ergebnis" || g["siegerId"] != "a" || g["grund"] != "ueberlebt" {
		t.Fatalf("späterer Tod: %v", g)
	}

	// Revanche, dann gibt b auf.
	flStart2 := p.ok("a", "start", nil)
	if flStart2["status"] != "spiel" {
		t.Fatalf("Revanche: %v", flStart2["status"])
	}
	g3 := p.ok("b", "aufgeben", nil)
	if g3["status"] != "ergebnis" || g3["siegerId"] != "a" || g3["grund"] != "aufgabe" {
		t.Fatalf("Aufgabe: %v", g3)
	}
	if !strings.Contains(g3["text"].(string), "Ben hat aufgegeben") {
		t.Fatalf("Aufgabetext: %v", g3["text"])
	}
}

func TestFlappyBirdFremderUndUnbekannterTisch(t *testing.T) {
	p := flNeu(t)
	if r := p.ruf("c", "create", nil); r.Code != http.StatusOK {
		t.Fatalf("create durch c: %d", r.Code)
	}
	if r := p.ruf("a", "join", nil); r.Code != http.StatusOK {
		t.Fatalf("join durch a: %d %s", r.Code, r.Body.String())
	}
	// a ist nicht am Tisch von c? Doch – c ist Host, a ist Gast; b nicht.
	if r := p.ruf("b", "sync", map[string]any{"y": 1, "lebt": true}); r.Code != http.StatusForbidden {
		t.Fatalf("sync durch Nicht-Spieler: %d", r.Code)
	}
	if r := p.ruf("c", "quatsch", nil); r.Code != http.StatusBadRequest {
		t.Fatalf("unbekannte Aktion: %d", r.Code)
	}
	p.ok("c", "leave", nil)
	if g, _ := p.sicht("a"); g != nil {
		if r := p.ruf("a", "sync", nil); r.Code != http.StatusNotFound {
			t.Fatalf("sync nach leave: %d", r.Code)
		}
	}
}

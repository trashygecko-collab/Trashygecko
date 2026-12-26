package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type vgPruefer struct {
	t     *testing.T
	room  *Room
	ruf   func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder
	sicht func(id string) (map[string]any, string)
}

func vgNeu(t *testing.T) *vgPruefer {
	t.Helper()
	now := time.Now()
	room := &Room{
		Code: "TG-VG1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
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
	p := &vgPruefer{t: t, room: room}
	p.ruf = func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
		if koerper == nil {
			koerper = map[string]any{}
		}
		koerper["id"] = id
		rumpf, _ := json.Marshal(koerper)
		ziel := "/api/voigtzone?room=" + room.Code
		if aktion != "" {
			ziel += "&action=" + aktion
		}
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, ziel), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(voigtHandler)).ServeHTTP(rec, req)
		return rec
	}
	p.sicht = func(id string) (map[string]any, string) {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/voigtzone?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(voigtHandler)).ServeHTTP(rec, req)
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

func (p *vgPruefer) ok(id, aktion string, koerper map[string]any) map[string]any {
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

func vgSitz(g map[string]any, rolle string) map[string]any {
	liste, _ := g["spieler"].([]any)
	for _, roh := range liste {
		s, _ := roh.(map[string]any)
		if s != nil && s["rolle"] == rolle {
			return s
		}
	}
	return nil
}

func vgZahl(g map[string]any, feld string) float64 {
	v, _ := g[feld].(float64)
	return v
}

func vgStart(t *testing.T, p *vgPruefer) map[string]any {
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
	if vgZahl(g, "level") != 1 || vgZahl(g, "punkte") != 0 || vgZahl(g, "leben") != 3 {
		t.Fatalf("Startwerte falsch: %v", g)
	}
	if vgZahl(g, "startAt") <= 0 || vgZahl(g, "levelAnzahl") != 17 {
		t.Fatalf("StartAt/LevelAnzahl fehlt: %v", g)
	}
	h, b := vgSitz(g, "host"), vgSitz(g, "guest")
	if h == nil || b == nil {
		t.Fatalf("Sitze fehlen: %v", g["spieler"])
	}
	if vgZahl(h, "dx") != 0 || vgZahl(h, "dy") != 0 || vgZahl(b, "dx") != 0 || vgZahl(b, "dy") != 0 {
		t.Fatalf("Startrichtungen falsch: host %v guest %v", h, b)
	}
	return g
}

func TestVoigtKoopAblauf(t *testing.T) {
	p := vgNeu(t)
	vgStart(t, p)

	// Host meldet gemeinsames Raster, Punkte, Leben und beide Figuren.
	stand := map[string]any{"v": 1, "level": 1, "zustand": "playing", "prozent": 12.5, "raster": "0a.1b.2c",
		"spieler": []any{map[string]any{"x": 422, "y": 500, "d": 1}, map[string]any{"x": 858, "y": 500, "d": 1}},
		"gegner":  []any{map[string]any{"x": 100, "y": 100, "b": 0, "a": 0, "p": 0}}}
	g := p.ok("a", "sync", map[string]any{"level": 1, "punkte": 125, "leben": 3, "stand": stand, "seq": 1})
	if vgZahl(g, "punkte") != 125 || vgZahl(g, "leben") != 3 {
		t.Fatalf("Host-Sync nicht übernommen: punkte %v leben %v", g["punkte"], g["leben"])
	}
	gs, _ := g["stand"].(map[string]any)
	if gs == nil || gs["raster"] != "0a.1b.2c" {
		t.Fatalf("Raster nicht gespeichert: %v", g["stand"])
	}
	gb, du := p.sicht("b")
	if du != "guest" {
		t.Fatalf("du für b: %q", du)
	}
	if vgZahl(gb, "punkte") != 125 || vgZahl(gb, "leben") != 3 {
		t.Fatalf("Gast sieht Punkte/Leben nicht: %v / %v", gb["punkte"], gb["leben"])
	}
	gbs, _ := gb["stand"].(map[string]any)
	if gbs == nil || gbs["raster"] != "0a.1b.2c" || vgZahl(gbs, "prozent") != 12.5 {
		t.Fatalf("Gast sieht Raster/Fläche nicht: %v", gb["stand"])
	}
	if vgZahl(gb, "levelFertigBis") != 0 {
		t.Fatalf("LevelFertigBis zu früh: %v", gb["levelFertigBis"])
	}

	// Gast schickt seine Richtung; Host sieht sie.
	g = p.ok("b", "sync", map[string]any{"level": 1, "dx": -1, "dy": 0, "seq": 1})
	if vgZahl(vgSitz(g, "guest"), "dx") != -1 || vgZahl(vgSitz(g, "guest"), "dy") != 0 {
		t.Fatalf("Gast-Richtung nicht gespeichert: %v", vgSitz(g, "guest"))
	}
	ga, du := p.sicht("a")
	if du != "host" {
		t.Fatalf("du für a: %q", du)
	}
	gast := vgSitz(ga, "guest")
	if gast == nil || vgZahl(gast, "dx") != -1 || vgZahl(gast, "seq") != 1 {
		t.Fatalf("Host sieht Gast-Richtung nicht: %v", gast)
	}

	// Gast kann Punkte/Leben/Raster nicht ändern; falsches Level und alte Sequenz werden ignoriert.
	g = p.ok("b", "sync", map[string]any{"level": 1, "punkte": 9999, "leben": 0, "stand": map[string]any{"raster": "x"}, "dx": 1, "dy": 0, "seq": 2})
	if vgZahl(g, "punkte") != 125 || vgZahl(g, "leben") != 3 || vgSitz(g, "guest")["dx"] != float64(1) {
		t.Fatalf("Gast überschreibt gemeinsame Werte: punkte %v leben %v", g["punkte"], g["leben"])
	}
	g = p.ok("b", "sync", map[string]any{"level": 1, "dx": 0, "dy": 1, "seq": 1})
	if vgZahl(vgSitz(g, "guest"), "dx") != 1 || vgZahl(vgSitz(g, "guest"), "dy") != 0 {
		t.Fatalf("veraltete Gast-Sequenz überschreibt Richtung: %v", vgSitz(g, "guest"))
	}
	g = p.ok("a", "sync", map[string]any{"level": 2, "punkte": 500, "leben": 1, "seq": 9})
	if vgZahl(g, "punkte") != 125 || vgZahl(g, "level") != 1 {
		t.Fatalf("fremdes Level überschreibt Stand: %v", g)
	}
	g = p.ok("a", "sync", map[string]any{"level": 1, "punkte": 500, "leben": 1, "seq": 1})
	if vgZahl(g, "punkte") != 125 || vgZahl(g, "leben") != 3 {
		t.Fatalf("veraltete Sequenz überschreibt Stand: %v", g)
	}

	// Punkte wachsen, ein Treffer kostet ein gemeinsames Leben.
	g = p.ok("a", "sync", map[string]any{"level": 1, "punkte": 250, "leben": 2, "stand": stand, "seq": 2})
	if vgZahl(g, "punkte") != 250 || vgZahl(g, "leben") != 2 {
		t.Fatalf("Punkte/Leben falsch: %v / %v", g["punkte"], g["leben"])
	}
	gb, _ = p.sicht("b")
	if vgZahl(gb, "punkte") != 250 || vgZahl(gb, "leben") != 2 {
		t.Fatalf("Gast sieht neuen Stand nicht: %v / %v", gb["punkte"], gb["leben"])
	}

	// Level geschafft: LevelFertigBis läuft, danach Level 2 mit gleichen Punkten/Leben.
	g = p.ok("a", "sync", map[string]any{"level": 1, "punkte": 250, "leben": 2, "stand": stand, "levelFertig": true, "seq": 3})
	if vgZahl(g, "levelFertigBis") <= 0 || vgZahl(g, "level") != 1 || g["status"] != "spiel" {
		t.Fatalf("Levelende nicht erkannt: %v %v %v", g["level"], g["levelFertigBis"], g["status"])
	}
	mu.Lock()
	p.room.Voigt.LevelFertigBis = time.Now().UnixMilli() - 10
	mu.Unlock()
	g = p.ok("a", "sync", map[string]any{"level": 1, "punkte": 250, "leben": 2, "stand": stand, "seq": 4})
	if vgZahl(g, "level") != 2 || g["status"] != "spiel" {
		t.Fatalf("kein Levelwechsel: %v / %v", g["level"], g["status"])
	}
	if vgZahl(g, "punkte") != 250 || vgZahl(g, "leben") != 2 {
		t.Fatalf("Punkte/Leben beim Levelwechsel verloren: %v / %v", g["punkte"], g["leben"])
	}
	if vgZahl(g, "levelFertigBis") != 0 || vgZahl(g, "startAt") <= float64(time.Now().UnixMilli()) {
		t.Fatalf("Level 2 nicht zurückgesetzt: %v / %v", g["levelFertigBis"], g["startAt"])
	}
	if _, da := g["stand"]; da {
		t.Fatalf("alter Stand bleibt in Level 2: %v", g["stand"])
	}
	h2, b2 := vgSitz(g, "host"), vgSitz(g, "guest")
	if vgZahl(h2, "seq") != 0 || vgZahl(b2, "seq") != 0 || vgZahl(b2, "dx") != 0 {
		t.Fatalf("Sitzstände in Level 2 nicht zurückgesetzt: %v / %v", h2, b2)
	}
	// Ein alter Sync mit Level 1 ändert in Level 2 nichts mehr.
	g = p.ok("a", "sync", map[string]any{"level": 1, "punkte": 999, "leben": 1, "seq": 99})
	if vgZahl(g, "level") != 2 || vgZahl(g, "punkte") != 250 || vgZahl(g, "leben") != 2 {
		t.Fatalf("alter Level-Sync wirkt in Level 2: %v", g)
	}

	// Letztes Level: Sieg nach Ablauf der Pause, danach Revanche.
	p3 := vgNeu(t)
	vgStart(t, p3)
	mu.Lock()
	p3.room.Voigt.Level = 17
	mu.Unlock()
	g = p3.ok("a", "sync", map[string]any{"level": 17, "punkte": 7200, "leben": 3, "stand": stand, "levelFertig": true, "seq": 1})
	mu.Lock()
	p3.room.Voigt.LevelFertigBis = time.Now().UnixMilli() - 10
	mu.Unlock()
	g = p3.ok("a", "sync", map[string]any{"level": 17, "punkte": 7200, "leben": 3, "stand": stand, "seq": 2})
	if g["status"] != "ergebnis" || g["erfolg"] != true {
		t.Fatalf("Sieg nicht erkannt: %v %v", g["status"], g["erfolg"])
	}
	if !strings.Contains(g["text"].(string), "siebzehn") {
		t.Fatalf("Siegtext: %q", g["text"])
	}
	if r := p3.ruf("b", "start", nil); r.Code != http.StatusForbidden {
		t.Fatalf("Revanche durch Gast: %d statt 403", r.Code)
	}
	g = p3.ok("a", "start", nil)
	if g["status"] != "spiel" || vgZahl(g, "level") != 1 || vgZahl(g, "punkte") != 0 || vgZahl(g, "leben") != 3 {
		t.Fatalf("Revanche falsch: %v", g)
	}

	// Verlust: keine Leben mehr → Ergebnis; danach Reset in die Lobby.
	p4 := vgNeu(t)
	vgStart(t, p4)
	g = p4.ok("a", "sync", map[string]any{"level": 1, "punkte": 75, "leben": 0, "stand": stand,
		"verlust": "Keine Leben mehr – beide Spieler sind ausgeschieden."})
	if g["status"] != "ergebnis" || g["erfolg"] != false {
		t.Fatalf("Niederlage nicht erkannt: %v %v", g["status"], g["erfolg"])
	}
	if !strings.Contains(g["text"].(string), "Leben") {
		t.Fatalf("Verlusttext: %q", g["text"])
	}
	g = p4.ok("a", "reset", nil)
	if g["status"] != "invited" || vgZahl(g, "leben") != 3 || vgZahl(g, "punkte") != 0 {
		t.Fatalf("Reset-Status falsch: %v", g)
	}
	if r := p4.ruf("a", "reset", nil); r.Code != http.StatusConflict {
		t.Fatalf("Reset im invited: %d statt 409", r.Code)
	}
	// Gast verlässt den Tisch: Partie ist weg.
	p4.ok("b", "leave", nil)
	if _, _, ok := vgStandRoh(t, p4, "a"); ok {
		t.Fatalf("Tisch nach leave noch da")
	}
	if _, du := p4.sicht("c"); du != "" {
		t.Fatalf("Nichtspieler c hat Rolle %q", du)
	}
	if r := p4.ruf("c", "join", nil); r.Code != http.StatusConflict {
		t.Fatalf("Join als Dritter: %d statt 409", r.Code)
	}
}

func vgStandRoh(t *testing.T, p *vgPruefer, id string) (map[string]any, string, bool) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, mitToken(p.room.Code, id, "/api/voigtzone?room="+p.room.Code+"&id="+id), nil)
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(voigtHandler)).ServeHTTP(rec, req)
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

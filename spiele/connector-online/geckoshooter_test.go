package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type gsPruefer struct {
	t     *testing.T
	room  *Room
	ruf   func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder
	sicht func(id string) (map[string]any, string)
}

func gsNeu(t *testing.T) *gsPruefer {
	t.Helper()
	now := time.Now()
	room := &Room{
		Code: "TG-GS1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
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
	p := &gsPruefer{t: t, room: room}
	p.ruf = func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
		if koerper == nil {
			koerper = map[string]any{}
		}
		koerper["id"] = id
		rumpf, _ := json.Marshal(koerper)
		ziel := "/api/geckoshooter?room=" + room.Code
		if aktion != "" {
			ziel += "&action=" + aktion
		}
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, ziel), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(geckoShooterHandler)).ServeHTTP(rec, req)
		return rec
	}
	p.sicht = func(id string) (map[string]any, string) {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/geckoshooter?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(geckoShooterHandler)).ServeHTTP(rec, req)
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

func (p *gsPruefer) ok(id, aktion string, koerper map[string]any) map[string]any {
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

func gsSitz(g map[string]any, rolle string) map[string]any {
	liste, _ := g["spieler"].([]any)
	for _, roh := range liste {
		s, _ := roh.(map[string]any)
		if s != nil && s["rolle"] == rolle {
			return s
		}
	}
	return nil
}

func gsZahl(g map[string]any, feld string) float64 {
	v, _ := g[feld].(float64)
	return v
}

func gsStart(t *testing.T, p *gsPruefer) map[string]any {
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
	if gsZahl(g, "punkte") != 0 || gsZahl(g, "punkteHost") != 0 || gsZahl(g, "punkteGast") != 0 || gsZahl(g, "team") != 0 {
		t.Fatalf("Startwerte falsch: %v", g)
	}
	if gsZahl(g, "startAt") <= 0 {
		t.Fatalf("StartAt fehlt: %v", g)
	}
	h, b := gsSitz(g, "host"), gsSitz(g, "guest")
	if h == nil || b == nil {
		t.Fatalf("Sitze fehlen: %v", g["spieler"])
	}
	return g
}

func TestGeckoShooterKoopAblauf(t *testing.T) {
	p := gsNeu(t)
	gsStart(t, p)

	// Host meldet Teamwertung, Spielerstände und Snapshot mit beiden Zielscheiben.
	stand := map[string]any{
		"v": 1, "welt": "normal", "modus": "zeit60", "punkte": 150, "treffer": 3,
		"spieler": []any{
			map[string]any{"name": "Anna", "punkte": 100, "treffer": 2, "schuesse": 4, "x": 320, "y": 210, "imFeld": true},
			map[string]any{"name": "Ben", "punkte": 50, "treffer": 1, "schuesse": 3, "x": 640, "y": 260, "imFeld": true},
		},
		"ziele": []any{map[string]any{"id": 1, "typName": "huhn", "x": 500, "y": 200, "hp": 1}},
	}
	g := p.ok("a", "sync", map[string]any{
		"seq": 1, "punkte": 150, "punkteHost": 100, "punkteGast": 50, "trefferHost": 2, "trefferGast": 1, "stand": stand,
	})
	if gsZahl(g, "punkte") != 150 || gsZahl(g, "team") != 150 || gsZahl(g, "punkteHost") != 100 || gsZahl(g, "punkteGast") != 50 || gsZahl(g, "trefferHost") != 2 || gsZahl(g, "trefferGast") != 1 {
		t.Fatalf("Host-Sync nicht übernommen: %v", g)
	}
	gb, du := p.sicht("b")
	if du != "guest" {
		t.Fatalf("du für b: %q", du)
	}
	if gsZahl(gb, "team") != 150 || gsZahl(gb, "punkteGast") != 50 {
		t.Fatalf("Gast sieht Teamwertung nicht: %v", gb)
	}
	gbs, _ := gb["stand"].(map[string]any)
	if gbs == nil || gbs["welt"] != "normal" {
		t.Fatalf("Gast sieht Snapshot nicht: %v", gb["stand"])
	}

	// Gast schickt Zielposition und Schuss; Host sieht beides und die Schussliste.
	g = p.ok("b", "sync", map[string]any{"zielX": 720, "zielY": 330, "imFeld": true, "seq": 1, "schussSeq": 1, "schussX": 715, "schussY": 328})
	gast := gsSitz(g, "guest")
	if gast == nil || gsZahl(gast, "x") != 720 || gsZahl(gast, "y") != 330 || gast["imFeld"] != true {
		t.Fatalf("Gast-Ziel nicht gespeichert: %v", gast)
	}
	schuesse, _ := g["schuesse"].([]any)
	if len(schuesse) != 1 {
		t.Fatalf("Gast-Schuss fehlt: %v", g["schuesse"])
	}
	if s, _ := schuesse[0].(map[string]any); s == nil || gsZahl(s, "seq") != 1 || gsZahl(s, "x") != 715 || gsZahl(s, "y") != 328 {
		t.Fatalf("Gast-Schuss falsch: %v", schuesse[0])
	}
	ga, du := p.sicht("a")
	if du != "host" {
		t.Fatalf("du für a: %q", du)
	}
	if s := gsSitz(ga, "guest"); s == nil || gsZahl(s, "x") != 720 || gsZahl(s, "y") != 330 {
		t.Fatalf("Host sieht Gast-Ziel nicht: %v", s)
	}
	if schuesse, _ := ga["schuesse"].([]any); len(schuesse) != 1 {
		t.Fatalf("Host sieht Gast-Schuss nicht: %v", ga["schuesse"])
	}

	// Doppelter Schuss (gleiche Sequenz) und alte Zielmeldung werden ignoriert.
	g = p.ok("b", "sync", map[string]any{"zielX": 100, "zielY": 100, "imFeld": true, "seq": 1, "schussSeq": 1, "schussX": 1, "schussY": 1})
	if schuesse, _ := g["schuesse"].([]any); len(schuesse) != 1 {
		t.Fatalf("doppelter Schuss wurde übernommen: %v", g["schuesse"])
	}
	g = p.ok("b", "sync", map[string]any{"zielX": 740, "zielY": 340, "imFeld": true, "seq": 2, "schussSeq": 2, "schussX": 738, "schussY": 339})
	if schuesse, _ := g["schuesse"].([]any); len(schuesse) != 2 {
		t.Fatalf("zweiter Schuss fehlt: %v", g["schuesse"])
	}
	g = p.ok("b", "sync", map[string]any{"zielX": 999, "zielY": 999, "imFeld": true, "seq": 1})
	if s := gsSitz(g, "guest"); gsZahl(s, "x") != 740 || gsZahl(s, "y") != 340 {
		t.Fatalf("veraltete Gast-Sequenz überschreibt Ziel: %v", s)
	}

	// Gast wechselt die Waffe und lädt nach: Aktionen kommen mit Art/Waffe an.
	g = p.ok("b", "sync", map[string]any{"zielX": 750, "zielY": 350, "imFeld": true, "seq": 4, "schussSeq": 3, "schussArt": "waffe", "schussWaffe": "schrot"})
	schuesse, _ = g["schuesse"].([]any)
	if len(schuesse) != 3 {
		t.Fatalf("Waffenwechsel fehlt: %v", g["schuesse"])
	}
	letzter, _ := schuesse[len(schuesse)-1].(map[string]any)
	if letzter == nil || letzter["art"] != "waffe" || letzter["waffe"] != "schrot" || gsZahl(letzter, "x") != 0 || gsZahl(letzter, "y") != 0 {
		t.Fatalf("Waffenwechsel falsch: %v", letzter)
	}
	g = p.ok("b", "sync", map[string]any{"zielX": 750, "zielY": 350, "imFeld": true, "seq": 5, "schussSeq": 4, "schussArt": "laden", "schussX": 4000, "schussY": 4000})
	schuesse, _ = g["schuesse"].([]any)
	if len(schuesse) != 4 {
		t.Fatalf("Nachladeaktion fehlt: %v", g["schuesse"])
	}
	letzter, _ = schuesse[len(schuesse)-1].(map[string]any)
	if letzter == nil || letzter["art"] != "laden" || gsZahl(letzter, "x") != 4000 || gsZahl(letzter, "y") != 4000 {
		t.Fatalf("Nachladeaktion falsch: %v", letzter)
	}
	// Ungültige Waffen-ID wird verworfen und belegt keine Sequenz.
	g = p.ok("b", "sync", map[string]any{"zielX": 760, "zielY": 360, "imFeld": true, "seq": 6, "schussSeq": 5, "schussArt": "waffe", "schussWaffe": "rakete"})
	if schuesse, _ := g["schuesse"].([]any); len(schuesse) != 4 {
		t.Fatalf("ungültige Waffe wurde übernommen: %v", g["schuesse"])
	}
	// Schuss mit gültiger Waffenangabe bleibt ein normaler Schuss.
	g = p.ok("b", "sync", map[string]any{"zielX": 760, "zielY": 360, "imFeld": true, "seq": 7, "schussSeq": 6, "schussArt": "schuss", "schussWaffe": "bonus", "schussX": 321, "schussY": 222})
	schuesse, _ = g["schuesse"].([]any)
	if len(schuesse) != 5 {
		t.Fatalf("Schuss mit Waffenangabe fehlt: %v", g["schuesse"])
	}
	letzter, _ = schuesse[len(schuesse)-1].(map[string]any)
	if letzter == nil || letzter["art"] != "schuss" || letzter["waffe"] != "bonus" || gsZahl(letzter, "x") != 321 || gsZahl(letzter, "y") != 222 {
		t.Fatalf("Schuss mit Waffenangabe falsch: %v", letzter)
	}

	// Gast kann Punkte, Teamwertung, Snapshot und Ende nicht setzen.
	g = p.ok("b", "sync", map[string]any{
		"seq": 3, "punkte": 9999, "punkteHost": 9999, "punkteGast": 9999, "trefferGast": 9999,
		"stand": map[string]any{"welt": "buben"}, "ende": true, "erfolg": true, "text": "Cheat",
	})
	if gsZahl(g, "punkte") != 150 || gsZahl(g, "punkteGast") != 50 || gsZahl(g, "trefferGast") != 1 || g["status"] != "spiel" {
		t.Fatalf("Gast überschreibt Host-Werte: %v", g)
	}
	if gs, _ := g["stand"].(map[string]any); gs == nil || gs["welt"] != "normal" {
		t.Fatalf("Gast überschreibt Snapshot: %v", g["stand"])
	}

	// Host-Zahlen wachsen; Gast sieht die gemeinsame Teamwertung sofort.
	g = p.ok("a", "sync", map[string]any{
		"seq": 2, "punkte": 420, "punkteHost": 260, "punkteGast": 160, "trefferHost": 5, "trefferGast": 3, "stand": stand,
	})
	if gsZahl(g, "punkte") != 420 || gsZahl(g, "punkteHost") != 260 || gsZahl(g, "punkteGast") != 160 || gsZahl(g, "trefferGast") != 3 {
		t.Fatalf("neue Werte falsch: %v", g)
	}
	gb, _ = p.sicht("b")
	if gsZahl(gb, "team") != 420 || gsZahl(gb, "punkteHost") != 260 {
		t.Fatalf("Gast sieht neuen Stand nicht: %v", gb)
	}
	// Alte Host-Sequenz ändert nichts mehr.
	g = p.ok("a", "sync", map[string]any{"seq": 1, "punkte": 1, "punkteHost": 1, "punkteGast": 1})
	if gsZahl(g, "punkte") != 420 {
		t.Fatalf("veralteter Host-Sync wirkt: %v", g)
	}

	// Host beendet die Runde: Ergebnis mit Text und gemeinsamer Wertung.
	g = p.ok("a", "sync", map[string]any{"seq": 3, "punkte": 420, "punkteHost": 260, "punkteGast": 160, "ende": true, "erfolg": true, "text": "Zeit um – gemeinsam 420 Punkte!"})
	if g["status"] != "ergebnis" || g["erfolg"] != true || !strings.Contains(g["text"].(string), "420") {
		t.Fatalf("Ergebnis nicht erkannt: %v %v %v", g["status"], g["erfolg"], g["text"])
	}
	if gsZahl(g, "punkteHost") != 260 || gsZahl(g, "punkteGast") != 160 || gsZahl(g, "team") != 420 {
		t.Fatalf("Ergebniswerte verloren: %v", g)
	}
	gb, _ = p.sicht("b")
	if gb["status"] != "ergebnis" || gsZahl(gb, "team") != 420 {
		t.Fatalf("Gast sieht Ergebnis nicht: %v", gb)
	}
	if r := p.ruf("b", "start", nil); r.Code != http.StatusForbidden {
		t.Fatalf("Revanche durch Gast: %d statt 403", r.Code)
	}
	// Host startet Revanche: Werte, Snapshot und Schüsse zurückgesetzt.
	g = p.ok("a", "start", nil)
	if g["status"] != "spiel" || gsZahl(g, "punkte") != 0 || gsZahl(g, "punkteHost") != 0 || gsZahl(g, "punkteGast") != 0 || gsZahl(g, "trefferHost") != 0 || gsZahl(g, "trefferGast") != 0 {
		t.Fatalf("Revanche nicht zurückgesetzt: %v", g)
	}
	if schuesse, _ := g["schuesse"].([]any); len(schuesse) != 0 {
		t.Fatalf("alte Schüsse in Revanche: %v", g["schuesse"])
	}
	if _, da := g["stand"]; da {
		t.Fatalf("alter Snapshot in Revanche: %v", g["stand"])
	}
	if s := gsSitz(g, "guest"); gsZahl(s, "x") != 0 || gsZahl(s, "seq") != 0 {
		t.Fatalf("Gast-Sitz in Revanche nicht zurückgesetzt: %v", s)
	}

	// Reset aus dem Ergebnis in die Lobby.
	g = p.ok("a", "sync", map[string]any{"seq": 1, "ende": true, "erfolg": false, "text": "Niederlage – Zeit um."})
	if g["status"] != "ergebnis" || g["erfolg"] != false {
		t.Fatalf("Niederlage nicht erkannt: %v %v", g["status"], g["erfolg"])
	}
	g = p.ok("a", "reset", nil)
	if g["status"] != "invited" || gsZahl(g, "punkte") != 0 {
		t.Fatalf("Reset-Status falsch: %v", g)
	}
	if r := p.ruf("a", "reset", nil); r.Code != http.StatusConflict {
		t.Fatalf("Reset im invited: %d statt 409", r.Code)
	}

	// Dritter kann nicht beitreten; Gast verlässt den Tisch: Partie ist weg.
	if r := p.ruf("c", "join", nil); r.Code != http.StatusConflict && r.Code != http.StatusForbidden {
		t.Fatalf("Join als Dritter: %d", r.Code)
	}
	if _, du := p.sicht("c"); du != "" {
		t.Fatalf("Nichtspieler c hat Rolle %q", du)
	}
	p.ok("b", "leave", nil)
	if _, _, ok := gsStandRoh(t, p, "a"); ok {
		t.Fatalf("Tisch nach leave noch da")
	}
	if r := p.ruf("c", "join", nil); r.Code != http.StatusConflict {
		t.Fatalf("Join ohne Tisch: %d statt 409", r.Code)
	}
}

func gsStandRoh(t *testing.T, p *gsPruefer, id string) (map[string]any, string, bool) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, mitToken(p.room.Code, id, "/api/geckoshooter?room="+p.room.Code+"&id="+id), nil)
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(geckoShooterHandler)).ServeHTTP(rec, req)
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

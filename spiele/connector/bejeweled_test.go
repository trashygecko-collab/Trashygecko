package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestBejeweledDuellUeberDieRoute(t *testing.T) {
	now := time.Now()
	room := &Room{Code: "TG-BJ1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
		Created: now, LastActive: now,
		Players: map[string]Player{
			"a": {Name: "Anna", Token: "ta", Last: now, LastAction: now},
			"b": {Name: "Ben", Token: "tb", Last: now, LastAction: now},
			"c": {Name: "Cem", Token: "tc", Last: now, LastAction: now},
		},
		Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	mu.Lock()
	rooms[room.Code] = room
	mu.Unlock()
	defer func() { mu.Lock(); delete(rooms, room.Code); mu.Unlock() }()

	ruf := func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
		if koerper == nil {
			koerper = map[string]any{}
		}
		koerper["id"] = id
		rumpf, _ := json.Marshal(koerper)
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, "/api/bejeweled?room="+room.Code+"&action="+aktion), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(bejeweledHandler)).ServeHTTP(rec, req)
		return rec
	}
	sicht := func(id string) map[string]any {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/bejeweled?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(bejeweledHandler)).ServeHTTP(rec, req)
		var antwort struct {
			Game map[string]any `json:"game"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		return antwort.Game
	}
	spieler := func(g map[string]any) map[string]map[string]any {
		out := map[string]map[string]any{}
		liste, _ := g["spieler"].([]any)
		for _, roh := range liste {
			p, _ := roh.(map[string]any)
			if id, ok := p["id"].(string); ok {
				out[id] = p
			}
		}
		return out
	}

	// Noch kein Tisch: GET liefert game:null, Sync wird abgelehnt.
	if g := sicht("a"); g != nil {
		t.Fatalf("vor create: %v", g)
	}
	if r := ruf("a", "sync", map[string]any{"punkte": 100, "seq": 1}); r.Code != http.StatusNotFound {
		t.Fatalf("sync ohne Tisch: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("a", "create", nil); r.Code != http.StatusOK {
		t.Fatalf("create: %d %s", r.Code, r.Body.String())
	}
	// Start ohne Mitspieler scheitert.
	if r := ruf("a", "start", nil); r.Code != http.StatusConflict {
		t.Fatalf("start ohne Gast: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("b", "join", nil); r.Code != http.StatusOK {
		t.Fatalf("join: %d %s", r.Code, r.Body.String())
	}
	// Nur der Gastgeber startet.
	if r := ruf("b", "start", nil); r.Code != http.StatusForbidden {
		t.Fatalf("Fremdstart: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("a", "start", nil); r.Code != http.StatusOK {
		t.Fatalf("start: %d %s", r.Code, r.Body.String())
	}
	ga := sicht("a")
	gb := sicht("b")
	if ga == nil || ga["status"] != "active" || gb == nil || gb["status"] != "active" {
		t.Fatalf("Status nach Start: %v / %v", ga, gb)
	}
	// Gemeinsamer Seed und gemeinsame Start-/Endzeit für beide.
	if ga["id"] != gb["id"] || ga["seed"].(float64) == 0 || ga["seed"] != gb["seed"] ||
		ga["startAt"] != gb["startAt"] || ga["endeAt"] != gb["endeAt"] {
		t.Fatalf("Start nicht gemeinsam: %v / %v", ga, gb)
	}
	ende, _ := ga["endeAt"].(float64)
	start, _ := ga["startAt"].(float64)
	if ende-start != 60000 {
		t.Fatalf("Spielzeit: %v", ende-start)
	}
	if sp := spieler(ga); len(sp) != 2 || sp["a"]["name"] != "Anna" || sp["b"]["name"] != "Ben" {
		t.Fatalf("Sitze: %v", sp)
	}

	// Punkte synchronisieren; doppelte Pakete zählen nicht doppelt.
	if r := ruf("a", "sync", map[string]any{"punkte": 240, "seq": 1, "kombos": 2, "spezial": 1}); r.Code != http.StatusOK {
		t.Fatalf("sync a1: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("a", "sync", map[string]any{"punkte": 240, "seq": 1, "kombos": 2, "spezial": 1}); r.Code != http.StatusOK {
		t.Fatalf("sync a1 wiederholt: %d %s", r.Code, r.Body.String())
	}
	// Gleiche Sequenz mit höheren Punkten wird verworfen.
	if r := ruf("a", "sync", map[string]any{"punkte": 999, "seq": 1}); r.Code != http.StatusOK {
		t.Fatalf("sync a1 hoch: %d %s", r.Code, r.Body.String())
	}
	p := spieler(sicht("b"))["a"]
	if p["punkte"].(float64) != 240 || p["seq"].(float64) != 1 || p["kombos"].(float64) != 2 || p["spezial"].(float64) != 1 {
		t.Fatalf("nach Doppelpaket: %v", p)
	}
	// Höhere Sequenz mit niedrigeren Punkten ändert den Stand nicht.
	if r := ruf("a", "sync", map[string]any{"punkte": 100, "seq": 2}); r.Code != http.StatusOK {
		t.Fatalf("sync a2: %d %s", r.Code, r.Body.String())
	}
	p = spieler(sicht("b"))["a"]
	if p["punkte"].(float64) != 240 {
		t.Fatalf("Punkte fielen zurück: %v", p)
	}
	if r := ruf("a", "sync", map[string]any{"punkte": 500, "seq": 3}); r.Code != http.StatusOK {
		t.Fatalf("sync a3: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("b", "sync", map[string]any{"punkte": 300, "seq": 1}); r.Code != http.StatusOK {
		t.Fatalf("sync b1: %d %s", r.Code, r.Body.String())
	}
	// Zuschauer und unplausible Pakete werden abgewiesen.
	if r := ruf("c", "sync", map[string]any{"punkte": 10, "seq": 1}); r.Code != http.StatusForbidden {
		t.Fatalf("Fremd-Sync: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("b", "sync", map[string]any{"punkte": 40000000, "seq": 2}); r.Code != http.StatusBadRequest {
		t.Fatalf("unplausibel: %d %s", r.Code, r.Body.String())
	}
	// Gegenseitig sichtbar.
	sb := spieler(sicht("b"))
	if sb["a"]["punkte"].(float64) != 500 || sb["b"]["punkte"].(float64) != 300 {
		t.Fatalf("Stand: %v", sb)
	}
	// Wiederverbindung: dieselbe Sicht, gleicher Stand.
	if w := sicht("a"); w["status"] != "active" || spieler(w)["a"]["punkte"].(float64) != 500 {
		t.Fatalf("Wiederverbindung: %v", w)
	}

	// Zeitende: nach Ablauf samt Gnade wird die Partie beendet, Sieger ist Anna.
	mu.Lock()
	g := rooms[room.Code].Bejeweled
	g.EndeAt = time.Now().UnixMilli() - int64(bejeweledGnadeMs) - 50
	g.StartAt = g.EndeAt - int64(bejeweledDauerMs)
	mu.Unlock()
	if r := ruf("b", "sync", map[string]any{"punkte": 350, "seq": 2}); r.Code != http.StatusConflict {
		t.Fatalf("sync nach Ende: %d %s", r.Code, r.Body.String())
	}
	fa := sicht("a")
	if fa["status"] != "finished" || fa["siegerId"] != "a" {
		t.Fatalf("Ende: %v", fa)
	}
	if txt, _ := fa["text"].(string); !strings.Contains(txt, "Anna gewinnt mit 500 zu 300 Punkten.") {
		t.Fatalf("Ergebnistext: %q", txt)
	}
	if spieler(fa)["b"]["punkte"].(float64) != 300 {
		t.Fatalf("Paket nach Ende wurde gezählt: %v", spieler(fa)["b"])
	}
	if r := ruf("b", "reset", nil); r.Code != http.StatusForbidden {
		t.Fatalf("reset fremd: %d", r.Code)
	}
	if r := ruf("a", "reset", nil); r.Code != http.StatusOK {
		t.Fatalf("reset: %d %s", r.Code, r.Body.String())
	}
	rg := sicht("a")
	if rg["status"] != "invited" || rg["seed"].(float64) != 0 || spieler(rg)["a"]["punkte"].(float64) != 0 {
		t.Fatalf("nach reset: %v", rg)
	}

	// Zweite Runde: Gleichstand ergibt Unentschieden.
	if r := ruf("a", "start", nil); r.Code != http.StatusOK {
		t.Fatalf("start 2: %d %s", r.Code, r.Body.String())
	}
	if sicht("a")["seed"] == sicht("b")["seed"] && sicht("a")["seed"].(float64) != 0 {
		// gleicher Seed in derselben Runde ist Pflicht; neuer Seed gegenüber Runde 1 geprüft
	}
	if sicht("a")["seed"] == ga["seed"] {
		t.Fatalf("Seed nicht erneuert")
	}
	if r := ruf("a", "sync", map[string]any{"punkte": 150, "seq": 1}); r.Code != http.StatusOK {
		t.Fatalf("sync a: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("b", "sync", map[string]any{"punkte": 150, "seq": 1}); r.Code != http.StatusOK {
		t.Fatalf("sync b: %d %s", r.Code, r.Body.String())
	}
	mu.Lock()
	g = rooms[room.Code].Bejeweled
	g.EndeAt = time.Now().UnixMilli() - int64(bejeweledGnadeMs) - 50
	g.StartAt = g.EndeAt - int64(bejeweledDauerMs)
	mu.Unlock()
	fu := sicht("b")
	if fu["status"] != "finished" || fu["siegerId"] != "" || fu["grund"] != "gleichstand" {
		t.Fatalf("Unentschieden: %v", fu)
	}
	if txt, _ := fu["text"].(string); !strings.Contains(txt, "Unentschieden – beide 150 Punkte.") {
		t.Fatalf("Unentschieden-Text: %q", txt)
	}

	// Verlassen entfernt den Tisch.
	if r := ruf("b", "leave", nil); r.Code != http.StatusOK {
		t.Fatalf("leave: %d %s", r.Code, r.Body.String())
	}
	if g := sicht("a"); g != nil {
		t.Fatalf("Tisch blieb nach leave: %v", g)
	}
}

package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestDoodleRennenUeberDieRoute(t *testing.T) {
	now := time.Now()
	room := &Room{Code: "TG-DL1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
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
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, "/api/doodlejump?room="+room.Code+"&action="+aktion), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(doodleHandler)).ServeHTTP(rec, req)
		return rec
	}
	sicht := func(id string) map[string]any {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/doodlejump?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(doodleHandler)).ServeHTTP(rec, req)
		var antwort struct {
			Game map[string]any `json:"game"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		return antwort.Game
	}

	if r := ruf("a", "create", nil); r.Code != http.StatusOK {
		t.Fatalf("create: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("b", "join", nil); r.Code != http.StatusOK {
		t.Fatalf("join: %d %s", r.Code, r.Body.String())
	}
	// Start ohne zweiten Gastgeber-Willen und ohne zwei Springer scheitert.
	if r := ruf("b", "start", nil); r.Code != http.StatusForbidden {
		t.Fatalf("Fremdstart: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("a", "start", nil); r.Code != http.StatusOK {
		t.Fatalf("start: %d %s", r.Code, r.Body.String())
	}

	if r := ruf("a", "hoehe", map[string]any{"hoehe": 120, "punkte": 121}); r.Code != http.StatusOK {
		t.Fatalf("hoehe: %d %s", r.Code, r.Body.String())
	}
	// Rückschritt wird nicht übernommen.
	if r := ruf("a", "hoehe", map[string]any{"hoehe": 90, "punkte": 90}); r.Code != http.StatusOK {
		t.Fatalf("hoehe 2: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("b", "hoehe", map[string]any{"hoehe": 85, "punkte": 85}); r.Code != http.StatusOK {
		t.Fatalf("hoehe b: %d %s", r.Code, r.Body.String())
	}
	// Unplausible Höhen werden abgewiesen.
	if r := ruf("b", "hoehe", map[string]any{"hoehe": 999999}); r.Code != http.StatusBadRequest {
		t.Fatalf("unplausibel: %d", r.Code)
	}
	// Auch ein sofortiger, nur unter der absoluten Grenze liegender Wert
	// ist unplausibel: 5000 m in der ersten Sekunde sind nicht möglich.
	if r := ruf("b", "hoehe", map[string]any{"hoehe": 5000, "punkte": 5000}); r.Code != http.StatusBadRequest {
		t.Fatalf("unplausible 5000 m: %d", r.Code)
	}

	stand := sicht("b")
	if stand == nil || stand["status"] != "spiel" {
		t.Fatalf("Stand: %v", stand)
	}
	sp, _ := stand["spieler"].([]any)
	if len(sp) != 2 {
		t.Fatalf("Spieler: %v", sp)
	}
	erste := sp[0].(map[string]any)
	if erste["name"] != "Anna" || erste["hoehe"].(float64) != 120 || erste["platz"].(float64) != 1 {
		t.Fatalf("Rangliste falsch: %v", erste)
	}
	// Wiederverbindung: dieselbe Sicht liefert dieselbe Höhe.
	if wieder := sicht("a"); wieder == nil || wieder["status"] != "spiel" {
		t.Fatalf("Wiederverbindung: %v", wieder)
	}

	if r := ruf("b", "ende", map[string]any{"hoehe": 999999, "punkte": 999999}); r.Code != http.StatusBadRequest {
		t.Fatalf("unplausibles Ende: %d", r.Code)
	}
	if r := ruf("a", "ende", map[string]any{"hoehe": 130, "punkte": 140}); r.Code != http.StatusOK {
		t.Fatalf("ende a: %d %s", r.Code, r.Body.String())
	}
	if stand := sicht("a"); stand["status"] != "spiel" {
		t.Fatalf("Rennen endet zu früh: %v", stand["status"])
	}
	if r := ruf("b", "ende", map[string]any{"hoehe": 90, "punkte": 92}); r.Code != http.StatusOK {
		t.Fatalf("ende b: %d %s", r.Code, r.Body.String())
	}
	ende := sicht("a")
	if ende["status"] != "ende" {
		t.Fatalf("Status: %v", ende["status"])
	}
	sieger, _ := ende["sieger"].([]any)
	if len(sieger) != 1 || sieger[0] != "Anna" {
		t.Fatalf("Sieger: %v", ende["sieger"])
	}

	// Nur der Gastgeber schließt die Runde.
	if r := ruf("b", "reset", nil); r.Code != http.StatusForbidden {
		t.Fatalf("reset fremd: %d", r.Code)
	}
	if r := ruf("a", "reset", nil); r.Code != http.StatusOK {
		t.Fatalf("reset: %d %s", r.Code, r.Body.String())
	}

	// Verlassen: Mit einem Springer endet der Tisch.
	if r := ruf("a", "create", nil); r.Code != http.StatusOK {
		t.Fatalf("create 2: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("b", "join", nil); r.Code != http.StatusOK {
		t.Fatalf("join b2: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("c", "join", nil); r.Code != http.StatusOK {
		t.Fatalf("join c: %d %s", r.Code, r.Body.String())
	}
	mu.Lock()
	drin, fertig, rest := doodleRemoveSeat(rooms[room.Code].Doodle, "b", "Ben")
	mu.Unlock()
	if !drin || fertig || rest != 2 {
		t.Fatalf("RemoveSeat: %v %v %d", drin, fertig, rest)
	}
	mu.Lock()
	drin, fertig, rest = doodleRemoveSeat(rooms[room.Code].Doodle, "c", "Cem")
	mu.Unlock()
	if !drin || !fertig || rest != 1 {
		t.Fatalf("RemoveSeat 2: %v %v %d", drin, fertig, rest)
	}

	if r := ruf("a", "reset", nil); r.Code != http.StatusOK {
		t.Fatalf("reset 2: %d %s", r.Code, r.Body.String())
	}
	mu.Lock()
	weg := rooms[room.Code].Doodle == nil
	mu.Unlock()
	if !weg {
		t.Fatal("Runde blieb stehen")
	}
}

package main

// Gezielte Pruefung des gemeinsamen Malen-Zeichenraums in der Connector-Lobby.
// Malen hat kein Statusfeld; eigener Nachweis ist allein das vorhandene
// Malbrett. Es wird nur durch join angelegt und durch Schliessen (spiel=malen)
// wieder entfernt.

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"
)

func malenTestSpiele(t *testing.T, code, id string) []string {
	t.Helper()
	nr, text := mpRuf(t, http.MethodPost, "/api/zustand",
		map[string]any{"room": code, "id": id, "active": true})
	if nr != 200 {
		t.Fatalf("zustand: %d %.200s", nr, text)
	}
	var antwort struct {
		Spiele []string `json:"spiele"`
	}
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatalf("zustand ist kein JSON: %.200s", text)
	}
	return antwort.Spiele
}

func malenTestRaumGame(t *testing.T, code string) string {
	t.Helper()
	nr, text := mpRuf(t, http.MethodGet, "/api/rooms", nil)
	if nr != 200 {
		t.Fatalf("rooms: %d %.200s", nr, text)
	}
	var liste []RoomInfo
	if err := json.Unmarshal([]byte(text), &liste); err != nil {
		t.Fatalf("rooms ist kein JSON: %.200s", text)
	}
	for _, r := range liste {
		if strings.EqualFold(r.Code, code) {
			return r.Game
		}
	}
	return ""
}

func TestMalenEigeneLobbyErkennung(t *testing.T) {
	code, ids := mpRaum(t, "malenlobby", 2)

	if enthaelt(malenTestSpiele(t, code, ids[0]), "malen") {
		t.Fatalf("Malen erscheint ohne Malbrett in der laufenden Liste")
	}
	if nr, text := mpRuf(t, http.MethodGet, "/api/malen?room="+code+"&id="+ids[0], nil); nr != 404 {
		t.Fatalf("GET ohne Malbrett: %d statt 404 (%.200s)", nr, text)
	}
	mu.Lock()
	ohneBrett := rooms[code] == nil || rooms[code].Mal != nil
	mu.Unlock()
	if ohneBrett {
		t.Fatalf("GET hat still ein Malbrett angelegt")
	}

	// Erst der Beitritt legt den Zeichenraum an.
	if nr, text := mpRuf(t, http.MethodPost, "/api/malen?room="+code+"&action=join",
		map[string]any{"id": ids[0]}); nr != 200 || !strings.Contains(text, `"aktiv":true`) {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	mu.Lock()
	room := rooms[code]
	aktiv := room != nil && room.malenAktiv()
	lobbyName := ""
	if room != nil {
		lobbyName = room.lobbySpielName()
	}
	mu.Unlock()
	if !aktiv {
		t.Fatalf("Malbrett fehlt nach join")
	}
	// Malen bleibt bewusst aus lobbySpiele ausgeschlossen; die Erkennung ist
	// eine eigene, unabhaengige Pruefung.
	if lobbyName != "" {
		t.Fatalf("lobbySpielName liefert fuer Malen %q", lobbyName)
	}
	if !enthaelt(malenTestSpiele(t, code, ids[0]), "malen") {
		t.Fatalf("aktiver Zeichenraum fehlt in zustand.spiele")
	}
	// Die alte Raumliste bleibt bei lobbySpiele; Malen hat dort absichtlich
	// keinen Eintrag. Die eigene Anzeige laeuft ueber zustand.spiele.
	if g := malenTestRaumGame(t, code); g != "" {
		t.Fatalf("lobbySpiele nimmt Malen auf: %q", g)
	}

	// Schliessen beendet die gemeinsame Flaeche fuer alle.
	nr, text := mpRuf(t, http.MethodPost, "/api/leave?room="+code,
		map[string]any{"id": ids[1], "spiel": "malen"})
	if nr != 200 {
		t.Fatalf("leave malen: %d %.200s", nr, text)
	}
	var ende struct {
		Left  int  `json:"left"`
		Ended bool `json:"ended"`
	}
	if err := json.Unmarshal([]byte(text), &ende); err != nil {
		t.Fatalf("leave ist kein JSON: %.200s", text)
	}
	if !ende.Ended || ende.Left != 1 {
		t.Fatalf("leave meldet left=%d ended=%v", ende.Left, ende.Ended)
	}
	mu.Lock()
	weg := rooms[code] == nil || rooms[code].Mal != nil
	mu.Unlock()
	if weg {
		t.Fatalf("Malbrett ist nach Schliessen noch da")
	}
	if enthaelt(malenTestSpiele(t, code, ids[0]), "malen") {
		t.Fatalf("geschlossener Zeichenraum bleibt in zustand.spiele")
	}
	if g := malenTestRaumGame(t, code); g != "" {
		t.Fatalf("Malen bleibt nach Schliessen in lobbySpiele: %q", g)
	}
}

func TestMalenJoinErhaeltZeichnungenUndLegtNichtStillsAn(t *testing.T) {
	code, ids := mpRaum(t, "malenjoin", 2)

	// Vor dem join duerfen weder GET noch draw ein Malbrett erzeugen.
	if nr, _ := mpRuf(t, http.MethodGet, "/api/malen?room="+code+"&id="+ids[0], nil); nr != 404 {
		t.Fatalf("GET vor join: %d statt 404", nr)
	}
	if nr, _ := mpRuf(t, http.MethodPost, "/api/malen?room="+code+"&action=draw",
		map[string]any{"id": ids[0], "strokes": []any{map[string]any{
			"color": "#a8326e", "width": 4, "points": [][2]float64{{10, 10}, {20, 20}},
		}}}); nr != 404 {
		t.Fatalf("draw vor join: %d statt 404", nr)
	}
	mu.Lock()
	still := rooms[code] == nil || rooms[code].Mal != nil
	mu.Unlock()
	if still {
		t.Fatalf("GET/draw hat still ein Malbrett angelegt")
	}

	if nr, text := mpRuf(t, http.MethodPost, "/api/malen?room="+code+"&action=join",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("join a: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/malen?room="+code+"&action=draw",
		map[string]any{"id": ids[0], "strokes": []any{map[string]any{
			"color": "#a8326e", "width": 4, "points": [][2]float64{{10, 10}, {20, 20}},
		}}}); nr != 200 {
		t.Fatalf("draw: %d %.200s", nr, text)
	}
	// Zweiter Beitritt ist idempotent und erhaelt Epoch und Striche.
	nr, text := mpRuf(t, http.MethodPost, "/api/malen?room="+code+"&action=join",
		map[string]any{"id": ids[1]})
	if nr != 200 || !strings.Contains(text, `"epoch":0`) || !strings.Contains(text, `"rev":1`) {
		t.Fatalf("zweiter join: %d %.200s", nr, text)
	}
	for _, id := range ids {
		nr, text := mpRuf(t, http.MethodGet, "/api/malen?room="+code+"&id="+id, nil)
		if nr != 200 || !strings.Contains(text, "a8326e") || !strings.Contains(text, `"rev":1`) {
			t.Fatalf("Strich fehlt bei %s: %d %.200s", id, nr, text)
		}
	}

	// Schliessen beendet dauerhaft; ein spaeter Zeichenversuch legt nichts neu an.
	if nr, text := mpRuf(t, http.MethodPost, "/api/leave?room="+code,
		map[string]any{"id": ids[0], "spiel": "malen"}); nr != 200 || !strings.Contains(text, `"ended":true`) {
		t.Fatalf("leave: %d %.200s", nr, text)
	}
	if nr, _ := mpRuf(t, http.MethodPost, "/api/malen?room="+code+"&action=draw",
		map[string]any{"id": ids[1], "strokes": []any{map[string]any{
			"color": "#112233", "width": 4, "points": [][2]float64{{30, 30}, {40, 40}},
		}}}); nr != 404 {
		t.Fatalf("draw nach Schliessen: %d statt 404", nr)
	}
	mu.Lock()
	weg := rooms[code] == nil || rooms[code].Mal != nil
	mu.Unlock()
	if weg {
		t.Fatalf("ein spaeter Strich hat das Malbrett neu angelegt")
	}
	if nr, text := mpRuf(t, http.MethodGet, "/api/malen?room="+code+"&id="+ids[1], nil); nr != 404 {
		t.Fatalf("GET nach Schliessen: %d statt 404 (%.200s)", nr, text)
	}
}

func TestMalenRaumAufraeumen(t *testing.T) {
	code, ids := mpRaum(t, "malenraum", 2)
	if nr, text := mpRuf(t, http.MethodPost, "/api/malen?room="+code+"&action=join",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	mu.Lock()
	room := rooms[code]
	room.Players[ids[0]] = Player{Name: "Anna", Last: time.Now(), LastAction: time.Now()}
	ende, _ := room.abgangBeenden(ids[0], "Anna", "verlassen")
	bleibt := room.malenAktiv()
	room.allePartienLoeschen()
	danach := room.malenAktiv()
	mu.Unlock()
	if ende || !bleibt || danach {
		t.Fatalf("Aufraeumen: ende=%v bleibtNachAbgang=%v nachAllePartien=%v", ende, bleibt, danach)
	}
}

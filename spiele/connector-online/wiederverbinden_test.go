package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// Nach einem Server-Neustart kennt der Server den Platz nicht mehr. Ohne
// ausdrückliches "neu" wird er abgewiesen – so entstehen keine stillen
// Zweitplätze. Mit "neu" entsteht derselbe Platz wieder: gleiche Kennung,
// gleiches Token, gleicher Name, ein Spieler im Raum.
func TestNeustartLegtPlatzNurMitNeuAn(t *testing.T) {
	now := time.Now()
	code := "TG-NEU7"
	mu.Lock()
	rooms[code] = &Room{Code: code, Name: roomTitle("Anna"), Created: now, LastActive: now,
		Players: map[string]Player{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})

	token := "abcdef0123456789abcdef0123456789"
	ruf := func(neu bool) (*httptest.ResponseRecorder, map[string]string) {
		rumpf, _ := json.Marshal(map[string]any{
			"room": code, "id": "anna", "name": "Anna", "token": token, "neu": neu,
		})
		req := httptest.NewRequest(http.MethodPost, "/api/presence", strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		req.RemoteAddr = "192.168.5.5:2222"
		rec := httptest.NewRecorder()
		// Durch die echte Kette, damit auch die Hülle mitgeprüft wird.
		withIdentity(http.HandlerFunc(presence)).ServeHTTP(rec, req)
		var antwort map[string]string
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		return rec, antwort
	}

	// 1) Unbekannter Platz ohne "neu": abgewiesen, nichts angelegt.
	if rec, _ := ruf(false); rec.Code != http.StatusConflict {
		t.Fatalf("ohne neu: %d statt 409 (%s)", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	mu.Lock()
	spieler := len(rooms[code].Players)
	mu.Unlock()
	if spieler != 0 {
		t.Fatalf("ohne neu wurden %d Plätze angelegt", spieler)
	}

	// 2) Mit "neu": der Platz entsteht.
	rec, antwort := ruf(true)
	if rec.Code != http.StatusOK {
		t.Fatalf("mit neu: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	if antwort["token"] != token || antwort["name"] != "Anna" {
		t.Fatalf("Antwort: %v", antwort)
	}

	// 3) Neustart nachstellen: der Platz ist weg, das Gerät hat sein Token noch.
	mu.Lock()
	delete(rooms[code].Players, "anna")
	mu.Unlock()

	// 4) Lebenszeichen ohne "neu": abgewiesen, kein stiller Zweitplatz.
	if rec, _ := ruf(false); rec.Code != http.StatusConflict {
		t.Fatalf("nach Neustart ohne neu: %d statt 409", rec.Code)
	}

	// 5) Wiederanmelden mit "neu": wieder genau ein Platz, gleiches Token.
	rec, antwort = ruf(true)
	if rec.Code != http.StatusOK {
		t.Fatalf("Wiederanmelden: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	mu.Lock()
	zurueck := rooms[code].Players["anna"]
	spieler = len(rooms[code].Players)
	mu.Unlock()
	if spieler != 1 || zurueck.Token != token || zurueck.Name != "Anna" {
		t.Fatalf("Platz: %d Spieler, Token %q, Name %q", spieler, zurueck.Token, zurueck.Name)
	}
	if antwort["token"] != token {
		t.Fatalf("Antwort-Token %q, erwartet %q", antwort["token"], token)
	}
}
// withIdentity stellt einen fehlenden Platz nur dann vor dem Handler wieder
// her, wenn (a) eine gültige Sitzung genau dieses Spielers vorliegt und (b)
// eine laufende Partie ihn noch führt. Eine beendete Partie, ein fremdes Token
// oder ein unbekanntes Token belebt nichts wieder.
func TestWiederherstellungNurMitSitzungUndLaufenderPartie(t *testing.T) {
	now := time.Now()
	code := "TG-WIEDER"
	tokenAnna := "11111111111111111111111111111111"
	tokenBert := "22222222222222222222222222222222"
	fall := func(status string) {
		mu.Lock()
		delete(sitzungen, tokenAnna)
		delete(sitzungen, tokenBert)
		sitzungen[tokenAnna] = &Sitzung{Kennung: "s-a", Geheimnis: tokenAnna, SpielerID: "anna", Angelegt: now, Zuletzt: now}
		sitzungen[tokenBert] = &Sitzung{Kennung: "s-b", Geheimnis: tokenBert, SpielerID: "bert", Angelegt: now, Zuletzt: now}
		rooms[code] = &Room{Code: code, Name: roomTitle("Anna"), Created: now, LastActive: now,
			Players:   map[string]Player{"bert": {Name: "Bert", Token: tokenBert, Last: now, LastAction: now}},
			Mutes:     map[string]time.Time{},
			MsgTimes:  map[string][]time.Time{},
			TicTacToe: &TicTacToeGame{Status: status, XID: "anna", OID: "bert"}}
		mu.Unlock()
		t.Cleanup(func() {
			mu.Lock()
			delete(rooms, code)
			delete(sitzungen, tokenAnna)
			delete(sitzungen, tokenBert)
			mu.Unlock()
		})
	}
	ruf := func(id, token string) {
		ziel := "/api/imspiel?room=" + code + "&id=" + id
		if token != "" {
			ziel += "&token=" + token
		}
		req := httptest.NewRequest(http.MethodGet, ziel, nil)
		req.RemoteAddr = "192.168.5.5:2222"
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(imSpielHandler)).ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("Ruf %s: %d %s", ziel, rec.Code, strings.TrimSpace(rec.Body.String()))
		}
	}
	hatPlatz := func() bool {
		mu.Lock()
		defer mu.Unlock()
		_, da := rooms[code].Players["anna"]
		return da
	}

	// 1) Gültige Sitzung und laufende Partie: Platz kommt zurück.
	fall("active")
	ruf("anna", tokenAnna)
	if !hatPlatz() {
		t.Fatal("Platz wurde trotz gültiger Sitzung und laufender Partie nicht wiederhergestellt")
	}

	// 2) Partie beendet: keine Wiederbelebung.
	fall("ende")
	ruf("anna", tokenAnna)
	if hatPlatz() {
		t.Fatal("beendete Partie hat den Platz wiederbelebt")
	}

	// 3) Sitzung eines anderen Spielers: keine Wiederbelebung.
	fall("active")
	ruf("anna", tokenBert)
	if hatPlatz() {
		t.Fatal("fremde Sitzung hat Annas Platz wiederhergestellt")
	}

	// 4) Unbekanntes Token: keine Wiederbelebung.
	fall("active")
	ruf("anna", "33333333333333333333333333333333")
	if hatPlatz() {
		t.Fatal("unbekanntes Token hat den Platz wiederhergestellt")
	}

	// 5) Ohne Token: keine Wiederbelebung (kein Platz aus bloßer Kennung).
	fall("active")
	ruf("anna", "")
	if hatPlatz() {
		t.Fatal("Ruf ohne Token hat den Platz wiederhergestellt")
	}
}

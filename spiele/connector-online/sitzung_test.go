package main

// Etappe 1: Identität, Sitzung und Teilnahme sind getrennt. Diese Tests
// prüfen die drei Zusagen, an denen alles Weitere hängt:
//
//   - Eine Abweisung (403) legt keine Identität an.
//   - Eine bestehende Sitzung wird wiedergefunden, statt einen neuen Spieler
//     zu erzeugen – auch wenn das Token verloren ging.
//   - Ein zweiter Tab / eine zweite Sitzung desselben Spielers wird nicht
//     abgewiesen und entfernt niemanden.

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

const testGeraet = "geraetabc1234567890"

func sitzungReset(t *testing.T) {
	t.Helper()
	mu.Lock()
	spielerprofile = map[string]*Spielerprofil{}
	sitzungen = map[string]*Sitzung{}
	mu.Unlock()
}

func testRaum(t *testing.T, code string) string {
	t.Helper()
	jetzt := time.Now()
	mu.Lock()
	rooms[code] = &Room{Code: code, Name: "Testraum", Created: jetzt, LastActive: jetzt,
		Players: map[string]Player{}, Messages: []Message{},
		Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})
	return code
}

func sitzungsRuf(t *testing.T, methode, ziel, rumpf string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(methode, ziel, strings.NewReader(rumpf))
	req.Header.Set("Content-Type", "application/json")
	req.RemoteAddr = "192.168.5.5:2222"
	rec := httptest.NewRecorder()
	routes().ServeHTTP(rec, req)
	return rec
}

func anmelden(t *testing.T, name string) map[string]string {
	t.Helper()
	rumpf, _ := json.Marshal(map[string]string{
		"aktion": "anmelden", "name": name, "geraet": testGeraet,
	})
	rec := sitzungsRuf(t, http.MethodPost, "/api/sitzung", string(rumpf))
	if rec.Code != http.StatusOK {
		t.Fatalf("Anmelden: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	var antwort map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &antwort); err != nil {
		t.Fatalf("Anmeldeantwort kein JSON: %v", err)
	}
	return antwort
}

func bestand() (profile, sitzungenAnzahl int) {
	mu.Lock()
	defer mu.Unlock()
	return len(spielerprofile), len(sitzungen)
}

// Ohne gültige Sitzung antwortet /api/ich mit 401 und legt nichts an.
func TestIchOhneSitzungLegtNichtsAn(t *testing.T) {
	sitzungReset(t)
	rec := sitzungsRuf(t, http.MethodGet, "/api/ich?id=unbekannt&geraet="+testGeraet, "")
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("/api/ich ohne Sitzung: %d statt 401", rec.Code)
	}
	if profile, sitzungenAnzahl := bestand(); profile != 0 || sitzungenAnzahl != 0 {
		t.Fatalf("nach 401 angelegt: %d Profile, %d Sitzungen", profile, sitzungenAnzahl)
	}
}

// Anmelden ist der einzige Weg zu einer neuen Identität; ein verlorenes Token
// holt dieselbe Sitzung über die Gerätekennung zurück.
func TestAnmeldenUndWiederherstellen(t *testing.T) {
	sitzungReset(t)
	antwort := anmelden(t, "Anna")
	id, token := antwort["spielerId"], antwort["token"]
	if id == "" || token == "" || antwort["kennung"] == "" {
		t.Fatalf("Anmeldeantwort unvollständig: %v", antwort)
	}

	rec := sitzungsRuf(t, http.MethodGet, "/api/ich?id="+id+"&token="+token, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("/api/ich mit Token: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	var ich map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &ich)
	spieler, _ := ich["spieler"].(map[string]any)
	if spieler["name"] != "Anna" {
		t.Fatalf("Name in /api/ich: %v", spieler["name"])
	}
	if _, da := ich["token"]; da {
		t.Fatal("/api/ich gibt das Token ohne Wiederherstellung heraus")
	}
	if ich["halle"] != "" {
		t.Fatalf("Halle ohne Raum: %v", ich["halle"])
	}
	if tische, ok := ich["tische"].([]any); !ok || len(tische) != 0 {
		t.Fatalf("Tische ohne Partie: %v", ich["tische"])
	}

	// Token verloren (Speicher geleert): dasselbe Gerät holt dieselbe Sitzung.
	rec = sitzungsRuf(t, http.MethodGet, "/api/ich?id="+id+"&geraet="+testGeraet, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("Wiederherstellen: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	var wieder map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &wieder)
	if wieder["token"] != token {
		t.Fatalf("Wiederhergestelltes Token %v, erwartet %s", wieder["token"], token)
	}
	if profile, sitzungenAnzahl := bestand(); profile != 1 || sitzungenAnzahl != 1 {
		t.Fatalf("nach Wiederherstellen: %d Profile, %d Sitzungen", profile, sitzungenAnzahl)
	}
}

// Eine 403 im Beitritt erzeugt keine neue Identität, keine Sitzung und keinen
// zweiten Platz.
func TestAbweisungLegtKeineIdentitaetAn(t *testing.T) {
	sitzungReset(t)
	code := testRaum(t, "TG-ABW1")

	rumpf, _ := json.Marshal(map[string]any{
		"room": code, "id": "anna", "name": "Anna", "token": "0123456789abcdef0123456789abcdef",
		"geraet": testGeraet, "neu": true,
	})
	rec := sitzungsRuf(t, http.MethodPost, "/api/presence", string(rumpf))
	if rec.Code != http.StatusOK {
		t.Fatalf("Beitritt: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	profileVorher, sitzungenVorher := bestand()

	fremd, _ := json.Marshal(map[string]any{
		"room": code, "id": "anna", "name": "Anna", "token": "fedcba9876543210fedcba9876543210",
		"geraet": "fremdesgeraet1234567", "neu": true,
	})
	rec = sitzungsRuf(t, http.MethodPost, "/api/presence", string(fremd))
	if rec.Code != http.StatusForbidden {
		t.Fatalf("fremdes Gerät: %d statt 403", rec.Code)
	}
	profileNachher, sitzungenNachher := bestand()
	if profileNachher != profileVorher || sitzungenNachher != sitzungenVorher {
		t.Fatalf("403 hat angelegt: %d→%d Profile, %d→%d Sitzungen",
			profileVorher, profileNachher, sitzungenVorher, sitzungenNachher)
	}
	mu.Lock()
	plaetze := len(rooms[code].Players)
	mu.Unlock()
	if plaetze != 1 {
		t.Fatalf("nach 403: %d Plätze statt 1", plaetze)
	}
}

// Ein zweiter Tab (zweite Sitzung desselben Spielers) wird angenommen, auch
// wenn der Platz noch das Token der ersten Sitzung trägt. Ein fremdes Token
// bleibt abgewiesen.
func TestZweiteSitzungWirdNichtAbgewiesen(t *testing.T) {
	sitzungReset(t)
	code := testRaum(t, "TG-ABW2")
	erstesToken := "0123456789abcdef0123456789abcdef"
	rumpf, _ := json.Marshal(map[string]any{
		"room": code, "id": "anna", "name": "Anna", "token": erstesToken,
		"geraet": testGeraet, "neu": true,
	})
	if rec := sitzungsRuf(t, http.MethodPost, "/api/presence", string(rumpf)); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	zweitesToken := "aaaabbbbccccddddaaaabbbbccccdddd"
	mu.Lock()
	sitzungMerken("anna", "zweitesgeraet123456", zweitesToken)
	mu.Unlock()

	rec := sitzungsRuf(t, http.MethodGet, "/api/players?room="+code+"&id=anna&token="+zweitesToken, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("zweite Sitzung: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	rec = sitzungsRuf(t, http.MethodGet, "/api/players?room="+code+"&id=anna&token=ffffffffffffffffffffffffffffffff", "")
	if rec.Code != http.StatusForbidden {
		t.Fatalf("fremdes Token: %d statt 403", rec.Code)
	}
	mu.Lock()
	plaetze := len(rooms[code].Players)
	mu.Unlock()
	if plaetze != 1 {
		t.Fatalf("zweite Sitzung hat den Platz verändert: %d Plätze", plaetze)
	}
}

// Abmelden beendet genau eine Sitzung; das Profil bleibt bestehen.
func TestAbmeldenBehaeltProfil(t *testing.T) {
	sitzungReset(t)
	antwort := anmelden(t, "Anna")
	rumpf, _ := json.Marshal(map[string]string{"aktion": "abmelden", "kennung": antwort["kennung"]})
	rec := sitzungsRuf(t, http.MethodPost,
		"/api/sitzung?id="+antwort["spielerId"]+"&token="+antwort["token"], string(rumpf))
	if rec.Code != http.StatusNoContent {
		t.Fatalf("Abmelden: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	profile, sitzungenAnzahl := bestand()
	if profile != 1 || sitzungenAnzahl != 0 {
		t.Fatalf("nach Abmelden: %d Profile, %d Sitzungen", profile, sitzungenAnzahl)
	}
	rec = sitzungsRuf(t, http.MethodGet,
		"/api/ich?id="+antwort["spielerId"]+"&token="+antwort["token"], "")
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("/api/ich nach Abmelden: %d statt 401", rec.Code)
	}
}

package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// selbstRuf meldet einen Namen über denselben Weg wie die Connector-Seite:
// /api/presence mit umbenennen=true. Token und Kennung kommen aus dem Raum.
func selbstRuf(code, id, name string, umbenennen bool) *httptest.ResponseRecorder {
	rumpf, _ := json.Marshal(map[string]any{
		"room": code, "id": id, "name": name, "umbenennen": umbenennen,
	})
	ziel := mitToken(code, id, "/api/presence?room="+code)
	req := httptest.NewRequest(http.MethodPost, ziel, strings.NewReader(string(rumpf)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(presence)).ServeHTTP(rec, req)
	return rec
}

// Ein Spieler benennt sich selbst um: Raum, Chatverlauf, offene Einladungen,
// Angebot und laufende Partien ziehen mit. Der Spielstand bleibt unberührt.
func TestSelbstUmbenennenZiehtAllesNach(t *testing.T) {
	room, code := umbenennenTestRaum()
	defer raumAufraeumen(code)

	mu.Lock()
	einladungen["zielA"] = &Einladung{
		VonID: "b", VonName: "Ben", ZielID: "zielA", ZielName: "Ziel A",
		Stand: "offen", Zeit: time.Now(),
	}
	einladungen["zielB"] = &Einladung{
		VonID: "admin", VonName: "Anna", ZielID: "b", ZielName: "Ben",
		Stand: "offen", Zeit: time.Now(),
	}
	mu.Unlock()
	defer func() {
		mu.Lock()
		delete(einladungen, "zielA")
		delete(einladungen, "zielB")
		mu.Unlock()
	}()

	rec := selbstRuf(code, "b", "  Ben2  ", true)
	if rec.Code != http.StatusOK {
		t.Fatalf("selbst umbenennen: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	var antwort map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &antwort); err != nil {
		t.Fatalf("Antwort: %v", err)
	}
	if antwort["name"] != "Ben2" {
		t.Fatalf("Antwortname: %q", antwort["name"])
	}

	mu.Lock()
	defer mu.Unlock()
	ben := room.Players["b"]
	if ben.Name != "Ben2" {
		t.Fatalf("Raumname: %q", ben.Name)
	}
	if ben.Token != "token-Ben" {
		t.Fatalf("Token wurde verändert: %q", ben.Token)
	}
	// Chat: alte Absender- und Empfängerzeilen tragen den neuen Namen, die
	// Meldung nennt weiterhin den alten Namen als Absender.
	if room.Messages[0].Name != "Ben2" || room.Messages[0].Text != "Hallo zusammen" {
		t.Fatalf("alte Nachricht: %+v", room.Messages[0])
	}
	if room.Messages[1].ToName != "Ben2" {
		t.Fatalf("Flüsterzeile: %+v", room.Messages[1])
	}
	if !strings.HasPrefix(room.Messages[2].Text, "Ben2 ") {
		t.Fatalf("Systemzeile nicht mitgezogen: %q", room.Messages[2].Text)
	}
	letzte := room.Messages[len(room.Messages)-1]
	if letzte.SenderID != "b" || letzte.Name != "Ben" || letzte.Text != "heißt jetzt Ben2." {
		t.Fatalf("Meldung: %+v", letzte)
	}
	// Offene Tische und laufende Partien.
	if len(room.Angebote) != 1 || room.Angebote[0].VonName != "Ben2" {
		t.Fatalf("Angebot: %#v", room.Angebote)
	}
	if g := room.Gaense; g.Spieler[1].Name != "Ben2" || g.Spieler[1].Pos != 17 ||
		g.Spieler[1].Aussetzen != 1 || g.Spieler[0].Name != "Anna" {
		t.Fatalf("Gänsespiel: %+v", g.Spieler)
	}
	if tr := room.Tron; tr.Spieler[0].Name != "Ben2" || tr.Spieler[0].X != 7 ||
		tr.Spieler[0].Y != 3 || tr.Runde != 2 {
		t.Fatalf("Tron: %+v", tr.Spieler[0])
	}
	// Einladungen in beide Richtungen.
	if e := einladungen["zielA"]; e == nil || e.VonName != "Ben2" {
		t.Fatalf("ausgehende Einladung: %+v", e)
	}
	if e := einladungen["zielB"]; e == nil || e.ZielName != "Ben2" {
		t.Fatalf("eingehende Einladung: %+v", e)
	}
	// Der Admin bleibt unberührt.
	if room.OwnerName != "Anna" || room.Players["admin"].Name != "Anna" {
		t.Fatalf("Admin verändert: %q / %q", room.OwnerName, room.Players["admin"].Name)
	}
}

// Ein Lebenszeichen ohne umbenennen darf den Namen nicht zurücksetzen – sonst
// machte jede Wiederverbindung eine Änderung des Admins oder des Spielers
// wieder rückgängig.
func TestWiederverbindungSetztNamenNichtZurueck(t *testing.T) {
	room, code := umbenennenTestRaum()
	defer raumAufraeumen(code)

	if rec := selbstRuf(code, "b", "Ben2", true); rec.Code != http.StatusOK {
		t.Fatalf("umbenennen: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	if rec := selbstRuf(code, "b", "Ben", false); rec.Code != http.StatusOK {
		t.Fatalf("Lebenszeichen: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	mu.Lock()
	defer mu.Unlock()
	if name := room.Players["b"].Name; name != "Ben2" {
		t.Fatalf("Name nach Wiederverbindung: %q", name)
	}
}

// Auch der Besitzer darf sich selbst umbenennen; der Raumtitel zieht mit.
func TestSelbstUmbenennenBesitzer(t *testing.T) {
	room, code := umbenennenTestRaum()
	defer raumAufraeumen(code)

	if rec := selbstRuf(code, "admin", "Anna2", true); rec.Code != http.StatusOK {
		t.Fatalf("umbenennen: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	mu.Lock()
	defer mu.Unlock()
	if room.OwnerName != "Anna2" || room.Name != roomTitle("Anna2") {
		t.Fatalf("Raumtitel: %q / %q", room.OwnerName, room.Name)
	}
}

// Die Obergrenze von 24 Zeichen gilt auch für den Selbstweg.
func TestSelbstUmbenennenKuerztAuf24Zeichen(t *testing.T) {
	room, code := umbenennenTestRaum()
	defer raumAufraeumen(code)

	lang := strings.Repeat("L", maxNameLen+8)
	if rec := selbstRuf(code, "b", lang, true); rec.Code != http.StatusOK {
		t.Fatalf("umbenennen: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	mu.Lock()
	defer mu.Unlock()
	if name := room.Players["b"].Name; len([]rune(name)) != maxNameLen {
		t.Fatalf("Länge: %d (%q)", len([]rune(name)), name)
	}
}

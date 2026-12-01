package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// Ein privater Einladungsraum darf in der öffentlichen Raumliste nicht
// auftauchen. Sonst könnte jeder den Code aus /api/rooms ablesen und dem
// Raum beitreten, ohne eingeladen zu sein.
func TestRaumlisteVerschweigtPrivateRaeume(t *testing.T) {
	ensureMainRoom()
	priv := privaterRaum("privat-owner", "Owner")
	defer func() {
		mu.Lock()
		delete(rooms, priv.Code)
		mu.Unlock()
	}()

	req := httptest.NewRequest(http.MethodGet, "/api/rooms", nil)
	rec := httptest.NewRecorder()
	roomsHandler(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("Raumliste: %d %.200s", rec.Code, rec.Body.String())
	}
	if strings.Contains(rec.Body.String(), priv.Code) {
		t.Fatalf("privater Raum %s steht in der öffentlichen Liste: %.300s", priv.Code, rec.Body.String())
	}
	var liste []RoomInfo
	if err := json.Unmarshal(rec.Body.Bytes(), &liste); err != nil {
		t.Fatalf("Raumliste nicht lesbar: %v", err)
	}
	for _, r := range liste {
		if r.Code == priv.Code {
			t.Fatalf("privater Raum %s ist als Eintrag vorhanden", priv.Code)
		}
	}
	gefunden := false
	for _, r := range liste {
		if r.Code == mainRoomCode {
			gefunden = true
			break
		}
	}
	if !gefunden {
		t.Fatalf("der gemeinsame Raum fehlt in der Liste: %+v", liste)
	}
}

// Der vollständige private Weg: Einladung, Annahme, Beitritt, Wiederbeitritt
// und ein ungültiger Raumcode. Der Code darf nirgends öffentlich auftauchen.
func TestPrivaterRaumEinladungAnnahmeRejoinUndUngueltigerCode(t *testing.T) {
	sitzungReset(t)
	halle := testRaum(t, "TG-HAL2")
	hauptraumSetzen(t, halle)
	for _, p := range []struct{ id, name string }{{"anna", "Anna"}, {"ben", "Ben"}} {
		if rec := beitreten(t, halle, p.id, p.name, true); rec.Code != http.StatusOK {
			t.Fatalf("Beitritt %s: %d %s", p.name, rec.Code, rec.Body.String())
		}
	}
	ruf := func(id, rumpf string) *httptest.ResponseRecorder {
		t.Helper()
		return sitzungsRuf(t, http.MethodPost,
			"/api/einladung?room="+halle+"&id="+id+"&token="+etappe2Token, rumpf)
	}
	if rec := ruf("anna", `{"action":"senden","zielId":"ben"}`); rec.Code != http.StatusOK {
		t.Fatalf("Einladung senden: %d %s", rec.Code, rec.Body.String())
	}

	mu.Lock()
	e := einladungen["ben"]
	if e == nil {
		mu.Unlock()
		t.Fatal("keine Einladung für Ben")
	}
	privCode := e.Raum
	if _, da := rooms[privCode]; !da {
		mu.Unlock()
		t.Fatalf("privater Raum %q fehlt", privCode)
	}
	mu.Unlock()
	if len(privCode) != 19 {
		t.Fatalf("privater Code %q hat Länge %d, erwartet 19", privCode, len(privCode))
	}
	defer func() {
		mu.Lock()
		delete(rooms, privCode)
		delete(einladungen, "ben")
		mu.Unlock()
	}()

	rec := httptest.NewRecorder()
	roomsHandler(rec, httptest.NewRequest(http.MethodGet, "/api/rooms", nil))
	if strings.Contains(rec.Body.String(), privCode) {
		t.Fatalf("privater Code steht in /api/rooms: %.300s", rec.Body.String())
	}

	if rec := ruf("ben", `{"action":"annehmen"}`); rec.Code != http.StatusOK {
		t.Fatalf("Einladung annehmen: %d %s", rec.Code, rec.Body.String())
	} else {
		var antwort map[string]string
		if err := json.Unmarshal(rec.Body.Bytes(), &antwort); err != nil {
			t.Fatalf("Annahmeantwort: %v", err)
		}
		if antwort["raum"] != privCode {
			t.Fatalf("Annahme liefert Raum %q statt %q", antwort["raum"], privCode)
		}
	}

	for _, p := range []struct{ id, name string }{{"anna", "Anna"}, {"ben", "Ben"}} {
		if rec := beitreten(t, privCode, p.id, p.name, true); rec.Code != http.StatusOK {
			t.Fatalf("Beitritt privat %s: %d %s", p.name, rec.Code, rec.Body.String())
		}
	}
	if rec := beitreten(t, privCode, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Wiederbeitritt privat: %d %s", rec.Code, rec.Body.String())
	}
	if rec := beitreten(t, "TG-0000000000000000", "carla", "Carla", true); rec.Code != http.StatusNotFound {
		t.Fatalf("ungültiger Raumcode: %d statt 404 (%s)", rec.Code, rec.Body.String())
	}
}

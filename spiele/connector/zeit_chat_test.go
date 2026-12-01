package main

// End-to-End-Prüfung der Zeitanzeige über die echte Route: Der Prozess läuft
// hier mit UTC als lokaler Zone – so wie im Render-Container. Trotzdem muss
// die gespeicherte Chat-Zeit und die Anlegezeit in der Raumliste deutsche
// Ortszeit sein (1 h vor UTC im Winter, 2 h im Sommer).

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// abweichungUhr vergleicht zwei Uhrzeiten auf der 24-Stunden-Uhr.
func abweichungUhr(a, b time.Time) time.Duration {
	d := a.Sub(b)
	for d > 12*time.Hour {
		d -= 24 * time.Hour
	}
	for d < -12*time.Hour {
		d += 24 * time.Hour
	}
	return d
}

func TestChatUndRaumzeitSindDeutschImUTCBetrieb(t *testing.T) {
	alt := time.Local
	time.Local = time.UTC
	defer func() { time.Local = alt }()

	code := "TG-ZEIT"
	token := "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"
	jetzt := time.Now().UTC()
	mu.Lock()
	rooms[code] = &Room{Code: code, Name: roomTitle("Anna"), Created: jetzt, LastActive: jetzt,
		Players: map[string]Player{"anna": {Name: "Anna", Token: token, Last: jetzt}},
		Mutes:   map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})

	rumpf, _ := json.Marshal(map[string]any{"id": "anna", "text": "Zeitprobe", "msgId": "z-1"})
	req := httptest.NewRequest(http.MethodPost, "/api/messages?room="+code+"&token="+token, strings.NewReader(string(rumpf)))
	req.Header.Set("Content-Type", "application/json")
	req.RemoteAddr = "192.168.9.9:4200"
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(messages)).ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("Nachricht: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	var antwort map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &antwort); err != nil {
		t.Fatalf("Antwort nicht lesbar: %v", err)
	}

	mu.Lock()
	gespeichert := ""
	if room := rooms[code]; room != nil && len(room.Messages) > 0 {
		gespeichert = room.Messages[len(room.Messages)-1].Time
	}
	mu.Unlock()

	soll := time.Now().In(anzeigeZone)
	for _, got := range []struct {
		wo   string
		zeit string
	}{{"Antwort", antwort["time"]}, {"Verlauf", gespeichert}} {
		uhr, err := time.Parse("15:04:05", got.zeit)
		if err != nil {
			t.Fatalf("%s: keine Uhrzeit %q (%v)", got.wo, got.zeit, err)
		}
		// Nur die Uhrzeit zählt: auf den heutigen Tag in Berliner Zone legen,
		// sonst rechnet die Differenz über Jahre (Duration-Überlauf).
		uhr = time.Date(soll.Year(), soll.Month(), soll.Day(),
			uhr.Hour(), uhr.Minute(), uhr.Second(), 0, anzeigeZone)
		if d := abweichungUhr(uhr, soll); d > 3*time.Second || d < -3*time.Second {
			t.Fatalf("%s: %s statt %s (Abweichung %v) – Prozesszone wäre %s",
				got.wo, got.zeit, soll.Format("15:04:05"), d, time.Local)
		}
	}

	// Raumliste: die Anlegezeit kommt ebenfalls in Ortszeit.
	req = httptest.NewRequest(http.MethodGet, "/api/rooms", nil)
	rec = httptest.NewRecorder()
	roomsHandler(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("Raumliste: %d", rec.Code)
	}
	var liste []RoomInfo
	if err := json.Unmarshal(rec.Body.Bytes(), &liste); err != nil {
		t.Fatalf("Raumliste nicht lesbar: %v", err)
	}
	gefunden := false
	for _, r := range liste {
		if r.Code != code {
			continue
		}
		gefunden = true
		if want := uhrzeitKurz(jetzt); r.Created != want {
			t.Fatalf("Raumliste: %q statt %q", r.Created, want)
		}
	}
	if !gefunden {
		t.Fatalf("Raum %s fehlt in der Liste", code)
	}
}

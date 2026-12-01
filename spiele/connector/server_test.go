package main

import (
	"encoding/hex"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func pruefeCode(t *testing.T, code string) {
	t.Helper()
	if len(code) != 35 || !strings.HasPrefix(code, "TG-") {
		t.Fatalf("ungültiger Code %q", code)
	}
	if _, err := hex.DecodeString(code[3:]); err != nil {
		t.Fatalf("Code %q ist nicht hex: %v", code, err)
	}
}

func TestRandomCodeFormat(t *testing.T) {
	gesehen := map[string]bool{}
	for i := 0; i < 32; i++ {
		code := randomCode()
		pruefeCode(t, code)
		gesehen[code] = true
	}
	if len(gesehen) < 2 {
		t.Fatal("randomCode liefert keinen wechselnden Code")
	}
}

func TestRandomCodeMitFehlerLiefertWechselndeCodes(t *testing.T) {
	quelle := func([]byte) (int, error) { return 0, errors.New("kein Zufall") }
	erst, zweit := randomCodeMit(quelle), randomCodeMit(quelle)
	pruefeCode(t, erst)
	pruefeCode(t, zweit)
	if erst == zweit {
		t.Fatalf("Ersatzcode bleibt gleich: %q", erst)
	}
}

func TestFremdesTokenZaehltKeineAktivitaet(t *testing.T) {
	sitzungReset(t)
	code := testRaum(t, "TG-AKT1")
	if rec := beitreten(t, code, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt: %d %s", rec.Code, rec.Body.String())
	}

	alt := time.Now().Add(-time.Hour).Truncate(time.Second)
	mu.Lock()
	platz := rooms[code].Players["anna"]
	platz.LastAction = alt
	rooms[code].Players["anna"] = platz
	mu.Unlock()

	// /api/umbenennen setzt LastAction nicht selbst; damit prüft die
	// Gegenprobe wirklich die Aktivitätszählung in withIdentity.
	rumpf := `{"targetId":"anna","name":"Anna"}`
	req := httptest.NewRequest(http.MethodPost,
		"/api/umbenennen?room="+code+"&id=anna&token=falschesToken123456",
		strings.NewReader(rumpf))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	routes().ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("fremdes Token: %d statt 403", rec.Code)
	}

	mu.Lock()
	platz = rooms[code].Players["anna"]
	mu.Unlock()
	if !platz.LastAction.Equal(alt) {
		t.Fatalf("fremdes Token hat die Aktivität verschoben: %v statt %v", platz.LastAction, alt)
	}

	// Gegenprobe: Mit dem eigenen Token muss die Aktivität weiter zählen.
	req = httptest.NewRequest(http.MethodPost,
		"/api/umbenennen?room="+code+"&id=anna&token="+etappe2Token,
		strings.NewReader(rumpf))
	req.Header.Set("Content-Type", "application/json")
	rec = httptest.NewRecorder()
	routes().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("eigenes Token: %d %s", rec.Code, rec.Body.String())
	}
	mu.Lock()
	platz = rooms[code].Players["anna"]
	mu.Unlock()
	if !platz.LastAction.After(alt) {
		t.Fatalf("eigenes Token hat die Aktivität nicht verschoben: %v", platz.LastAction)
	}
}

package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// moderationRuf schickt einen Stummschalt-Ruf durch withIdentity.
func moderationRuf(t *testing.T, code, id, token string, daten string) int {
	t.Helper()
	ziel := "/api/moderation?room=" + code + "&id=" + id + "&token=" + token
	req := httptest.NewRequest(http.MethodPost, ziel, strings.NewReader(daten))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(moderationHandler)).ServeHTTP(rec, req)
	return rec.Code
}

// Nur der geprüfte Raum-Besitzer darf stummschalten. Früher kam die
// Besitzer-Kennung aus dem Rumpf (ownerId) – jeder kannte sie aus
// /api/players und konnte damit fremde Spieler stummschalten.
func moderationGetRuf(t *testing.T, code, id, token string) int {
	t.Helper()
	ziel := "/api/moderation?room=" + code + "&id=" + id + "&token=" + token
	req := httptest.NewRequest(http.MethodGet, ziel, nil)
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(moderationHandler)).ServeHTTP(rec, req)
	return rec.Code
}

func TestModerationNurGeprueftenBesitzer(t *testing.T) {
	const code = "TG-MOD"
	mu.Lock()
	rooms[code] = &Room{
		Code:    code,
		OwnerID: "anna",
		Players: map[string]Player{
			"anna": {Name: "Anna", Token: "anna-token-1234567890"},
			"ben":  {Name: "Ben", Token: "ben-token-12345678901"},
		},
		Mutes: map[string]time.Time{},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})

	// Ben gibt sich im Rumpf als Besitzer aus: abgewiesen.
	if got := moderationRuf(t, code, "ben", "ben-token-12345678901",
		`{"room":"`+code+`","ownerId":"anna","targetId":"anna","minutes":2}`); got != http.StatusForbidden {
		t.Fatalf("fremder Besitzer: %d statt 403", got)
	}
	mu.Lock()
	_, stumm := rooms[code].Mutes["anna"]
	mu.Unlock()
	if stumm {
		t.Fatal("Ben konnte Anna stummschalten")
	}

	// Der echte Besitzer darf es.
	if got := moderationRuf(t, code, "anna", "anna-token-1234567890",
		`{"room":"`+code+`","targetId":"ben","minutes":2}`); got != http.StatusNoContent {
		t.Fatalf("Besitzer: %d statt 204", got)
	}
	mu.Lock()
	_, stumm = rooms[code].Mutes["ben"]
	mu.Unlock()
	if !stumm {
		t.Fatal("Besitzer konnte nicht stummschalten")
	}

	// Auch die Liste ist eine Verwaltungsansicht und bleibt beim Besitzer.
	if got := moderationGetRuf(t, code, "ben", "ben-token-12345678901"); got != http.StatusForbidden {
		t.Fatalf("fremde Stummschaltliste: %d statt 403", got)
	}
	if got := moderationGetRuf(t, code, "anna", "anna-token-1234567890"); got != http.StatusOK {
		t.Fatalf("Besitzer-Stummschaltliste: %d statt 200", got)
	}
}

package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// Regressionstest für die verbindliche Betreiber-Vorgabe:
// "/admin admin" und "/Admin admin" müssen im Chat Admin-Rechte geben.
// Der Befehl darf nicht als normale Chatzeile gespeichert werden und die
// Admin-Funktionen (Raum-Besitz, Umbenennen) müssen danach verfügbar sein.
func TestAdminBefehlImChat(t *testing.T) {
	faelle := []struct {
		name        string
		code        string
		text        string
		sender      string
		senderName  string
		altBesitzer string
		ziel        string
	}{
		{"kleinschreibung", "TG-ADM1", "/admin admin", "anna", "Anna", "ben", "ben"},
		{"grossschreibung", "TG-ADM2", "/Admin admin", "berta", "Berta", "anna", "anna"},
	}

	for _, f := range faelle {
		t.Run(f.name, func(t *testing.T) {
			now := time.Now()
			spieler := map[string]Player{
				"anna":  {Name: "Anna", Token: "token-anna", Last: now, LastAction: now},
				"ben":   {Name: "Ben", Token: "token-ben", Last: now, LastAction: now},
				"berta": {Name: "Berta", Token: "token-berta", Last: now, LastAction: now},
			}
			room := &Room{
				Code: f.code, OwnerID: f.altBesitzer, OwnerName: spieler[f.altBesitzer].Name,
				Name: roomTitle(spieler[f.altBesitzer].Name), Created: now, LastActive: now,
				Players: spieler, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
				Messages: []Message{{Name: "Ben", Text: "Hallo", Time: "10:00:00", SenderID: "ben"}},
			}
			mu.Lock()
			rooms[f.code] = room
			mu.Unlock()
			t.Cleanup(func() {
				mu.Lock()
				delete(rooms, f.code)
				mu.Unlock()
			})

			// Admin-Befehl durch die echte Identitätsprüfung schicken.
			body, _ := json.Marshal(map[string]any{"id": f.sender, "text": f.text, "msgId": "admin-" + f.name})
			req := httptest.NewRequest(http.MethodPost,
				"/api/messages?room="+f.code+"&id="+f.sender+"&token="+spieler[f.sender].Token,
				strings.NewReader(string(body)))
			req.Header.Set("Content-Type", "application/json")
			rec := httptest.NewRecorder()
			withIdentity(http.HandlerFunc(messages)).ServeHTTP(rec, req)
			if rec.Code != http.StatusNoContent {
				t.Fatalf("Admin-Befehl %q: Status %d statt 204 (%s)", f.text, rec.Code, strings.TrimSpace(rec.Body.String()))
			}

			mu.Lock()
			besitzer := room.OwnerID
			besitzerName := room.OwnerName
			raumName := room.Name
			verlauf := append([]Message{}, room.Messages...)
			mu.Unlock()
			if besitzer != f.sender || besitzerName != f.senderName || raumName != roomTitle(f.senderName) {
				t.Fatalf("Admin-Rechte nicht gesetzt: OwnerID=%q OwnerName=%q Name=%q", besitzer, besitzerName, raumName)
			}
			adminZeilen := 0
			for _, m := range verlauf {
				if strings.Contains(strings.ToLower(m.Text), "/admin") {
					t.Fatalf("Admin-Befehl steht als Chatzeile im Verlauf: %q", m.Text)
				}
				if m.Text == "ist jetzt Admin." {
					adminZeilen++
				}
			}
			if adminZeilen != 1 {
				t.Fatalf("Admin-Systemzeile: %d statt 1", adminZeilen)
			}

			// Die Admin-Rechte müssen auch in der Spielerliste ankommen:
			// X-Room-Owner steuert auf der Seite isRoomOwner und damit alle
			// Admin-Funktionen (Umbenennen, Stummschalten usw.).
			plReq := httptest.NewRequest(http.MethodGet, "/api/players?room="+f.code, nil)
			plRec := httptest.NewRecorder()
			playersHandler(plRec, plReq)
			if plRec.Code != http.StatusOK || plRec.Header().Get("X-Room-Owner") != f.sender {
				t.Fatalf("Admin-Status in /api/players fehlt: %d X-Room-Owner=%q",
					plRec.Code, plRec.Header().Get("X-Room-Owner"))
			}

			// Eine vorgesehene Admin-Funktion muss jetzt verfügbar sein.
			umbBody, _ := json.Marshal(map[string]any{
				"room": f.code, "id": f.sender, "targetId": f.ziel, "name": "NeuerName",
				"vorher": spieler[f.ziel].Name,
			})
			umbReq := httptest.NewRequest(http.MethodPost,
				"/api/umbenennen?room="+f.code+"&id="+f.sender+"&token="+spieler[f.sender].Token,
				strings.NewReader(string(umbBody)))
			umbReq.Header.Set("Content-Type", "application/json")
			umbRec := httptest.NewRecorder()
			withIdentity(http.HandlerFunc(umbenennenHandler)).ServeHTTP(umbRec, umbReq)
			if umbRec.Code != http.StatusOK {
				t.Fatalf("Admin-Funktion Umbenennen: Status %d statt 200 (%s)", umbRec.Code, strings.TrimSpace(umbRec.Body.String()))
			}
			mu.Lock()
			neuerName := room.Players[f.ziel].Name
			mu.Unlock()
			if neuerName != "NeuerName" {
				t.Fatalf("Umbenennen als Admin wirkte nicht: %q", neuerName)
			}
		})
	}
}

func TestAdminBefehlFalschesPasswort(t *testing.T) {
	now := time.Now()
	const code = "TG-ADM3"
	mu.Lock()
	rooms[code] = &Room{
		Code: code, OwnerID: "ben", OwnerName: "Ben", Name: roomTitle("Ben"),
		Created: now, LastActive: now,
		Players: map[string]Player{
			"anna": {Name: "Anna", Token: "token-anna", Last: now, LastAction: now},
			"ben":  {Name: "Ben", Token: "token-ben", Last: now, LastAction: now},
		},
		Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})

	body, _ := json.Marshal(map[string]any{"id": "anna", "text": "/admin falsch", "msgId": "falsch"})
	req := httptest.NewRequest(http.MethodPost,
		"/api/messages?room="+code+"&id=anna&token=token-anna", strings.NewReader(string(body)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(messages)).ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("falsches Passwort: Status %d statt 403", rec.Code)
	}
	mu.Lock()
	owner := rooms[code].OwnerID
	anzahl := len(rooms[code].Messages)
	mu.Unlock()
	if owner != "ben" || anzahl != 0 {
		t.Fatalf("falsches Passwort verändert den Raum: OwnerID=%q Nachrichten=%d", owner, anzahl)
	}
}

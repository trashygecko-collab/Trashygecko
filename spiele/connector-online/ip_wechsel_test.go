package main

// WLAN weg, mobile Daten an, neue öffentliche IP: Die Identität hängt am Token,
// nicht an der Adresse. Der Platz und die laufende Partie bleiben dieselben –
// bis zur Wiederverbindungsfrist von zehn Minuten.

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestIPWechselBehaeltPlatzUndPartie(t *testing.T) {
	code := "TG-IPX"
	anna, bert := "anna-ip", "bert-ip"
	token := "0123456789abcdef0123456789abcdef"
	jetzt := time.Now()

	mu.Lock()
	rooms[code] = &Room{
		Code: code, Name: "Test", Created: jetzt, LastActive: jetzt,
		Players: map[string]Player{
			// Anna war fünf Minuten still: Funkloch mitten in der Partie.
			anna: {Name: "Anna", Token: token, Last: jetzt.Add(-5 * time.Minute), LastAction: jetzt.Add(-5 * time.Minute)},
			bert: {Name: "Bert", Last: jetzt},
		},
		Mutes:     map[string]time.Time{},
		MsgTimes:  map[string][]time.Time{},
		TicTacToe: &TicTacToeGame{Status: "active", XID: anna, OID: bert},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})

	// Lebenszeichen von einer ganz anderen Adresse, aber mit demselben Token.
	ruf := func(ip string) *httptest.ResponseRecorder {
		rumpf, _ := json.Marshal(map[string]any{
			"room": code, "id": anna, "name": "Anna", "active": true,
		})
		req := httptest.NewRequest(http.MethodPost, "/api/presence?token="+token, strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		req.RemoteAddr = ip
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(presence)).ServeHTTP(rec, req)
		return rec
	}

	if rec := ruf("203.0.113.77:5555"); rec.Code != http.StatusOK {
		t.Fatalf("Lebenszeichen nach IP-Wechsel: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}

	mu.Lock()
	if n := len(rooms[code].Players); n != 2 {
		t.Fatalf("%d Plätze statt 2 – der IP-Wechsel hat einen Spieler erzeugt", n)
	}
	p := rooms[code].Players[anna]
	if p.Token != token {
		t.Fatalf("Token wurde ersetzt: %q", p.Token)
	}
	spiel := rooms[code].TicTacToe
	if spiel == nil || spiel.Status != "active" || spiel.XID != anna {
		t.Fatalf("Partie nach IP-Wechsel verloren: %+v", spiel)
	}
	mu.Unlock()

	// Nach Ablauf der zehn Minuten gelten die bisherigen Aufräumregeln.
	mu.Lock()
	p = rooms[code].Players[anna]
	p.Last = time.Now().Add(-wiederverbindungFrist - time.Second)
	rooms[code].Players[anna] = p
	rooms[code].cleanPlayers()
	_, nochDa := rooms[code].Players[anna]
	spiel = rooms[code].TicTacToe
	mu.Unlock()
	if nochDa {
		t.Fatal("Platz blieb nach zehn Minuten stehen")
	}
	if spiel != nil && spiel.Status == "active" {
		t.Fatal("Partie blieb nach zehn Minuten aktiv")
	}
}

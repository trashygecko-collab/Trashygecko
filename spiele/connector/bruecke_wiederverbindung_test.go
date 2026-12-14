package main

// Wiederverbindung von UNO und Skyjo: Eine laufende Partie übersteht eine
// Stille des Geräts. Der Platz bleibt stehen, ein gültiger Platz wird aus der
// Sitzung zurückgeholt, und erst nach der Wiederverbindungsfrist endet die
// Partie. Ohne gültige Sitzung bleibt es bei 403 – eine fremde Kennung bekommt
// keinen Platz. Ein echter Neustart bleibt eindeutig: Der Raum fehlt.

import (
	"encoding/json"
	"net/http"
	"testing"
	"time"
)

func brueckeTestRaum(t *testing.T, code string, ids ...string) *Room {
	t.Helper()
	room := &Room{
		Code: code, Name: "Test", Created: time.Now(), LastActive: time.Now(),
		Players: map[string]Player{}, Messages: []Message{},
		Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	for i, id := range ids {
		room.Players[id] = Player{Name: mpNamen[i], Last: time.Now(), LastAction: time.Now()}
	}
	mu.Lock()
	rooms[code] = room
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})
	return room
}

func brueckeSitzung(t *testing.T, id string) string {
	t.Helper()
	token := "tok" + id + "0123456789abcdef"
	mu.Lock()
	sitzungen[token] = &Sitzung{
		Kennung: "S-" + id, Geheimnis: token, SpielerID: id,
		Angelegt: time.Now(), Zuletzt: time.Now(),
	}
	spielerMerken(id, "")
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(sitzungen, token)
		mu.Unlock()
	})
	return token
}

func brueckeSpiel(t *testing.T, antwort string) map[string]any {
	t.Helper()
	var d map[string]any
	if err := json.Unmarshal([]byte(antwort), &d); err != nil {
		t.Fatalf("Antwort ist kein JSON: %.200s", antwort)
	}
	spiel, ok := d["game"].(map[string]any)
	if !ok {
		t.Fatalf("Antwort ohne Spielstand: %.200s", antwort)
	}
	return spiel
}

// Eine laufende UNO-Partie übersteht fünf Minuten Stille: Der Platz bleibt,
// die Sitzordnung und die Hände bleiben, und die Meldung kommt einmal.
func TestUnoPartieUeberlebtVerbindungsverlust(t *testing.T) {
	code := "TG-UNO-W"
	host, gast := "uno-a", "uno-b"
	room := brueckeTestRaum(t, code, host, gast)
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=create",
		map[string]any{"id": host}); nr != http.StatusOK {
		t.Fatalf("create: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=join",
		map[string]any{"id": gast}); nr != http.StatusOK {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=start",
		map[string]any{"id": host}); nr != http.StatusOK {
		t.Fatalf("start: %d %.200s", nr, text)
	}
	mu.Lock()
	hand := len(room.Uno.Players[1].Hand)
	mu.Unlock()
	if hand == 0 {
		t.Fatal("Partie startet ohne Karten")
	}

	// Fünf Minuten still: über gameTimeout, unter der Wiederverbindungsfrist.
	mu.Lock()
	p := room.Players[gast]
	p.Last = time.Now().Add(-5 * time.Minute)
	room.Players[gast] = p
	room.cleanPlayers()
	mu.Unlock()

	if room.Uno == nil || room.Uno.Status != "active" {
		t.Fatalf("Partie wurde nach fünf Minuten Stille beendet: %+v", room.Uno)
	}
	if len(room.Uno.Players) != 2 {
		t.Fatalf("%d Plätze statt 2", len(room.Uno.Players))
	}
	if _, da := room.Players[gast]; !da {
		t.Fatal("Platz des stillen Spielers ist verschwunden")
	}
	meldungen := zaehleSystemzeilen(room, "nicht erreichbar")
	if meldungen == 0 {
		t.Fatal("keine Meldung „nicht erreichbar“ im Chat")
	}

	// Dieselbe Stille darf nicht jede Runde neu gemeldet werden.
	mu.Lock()
	room.cleanPlayers()
	mu.Unlock()
	if n := zaehleSystemzeilen(room, "nicht erreichbar"); n != meldungen {
		t.Fatalf("Meldung %d mal statt %d", n, meldungen)
	}

	// Platz weg (wie nach einer Aufräumrunde): Die gültige Sitzung holt ihn
	// zurück, die Partie und die Karten bleiben unverändert.
	mu.Lock()
	delete(room.Players, gast)
	mu.Unlock()
	token := brueckeSitzung(t, gast)
	nr, text := mpRuf(t, http.MethodGet, "/api/uno?room="+code+"&id="+gast+"&token="+token, nil)
	if nr != http.StatusOK {
		t.Fatalf("Wiederverbindung: %d %.200s", nr, text)
	}
	spiel := brueckeSpiel(t, text)
	if spiel["status"] != "active" {
		t.Fatalf("Partie nach Wiederverbindung: %v", spiel["status"])
	}
	seats, _ := spiel["seats"].([]any)
	if len(seats) != 2 {
		t.Fatalf("%d Plätze nach Wiederverbindung", len(seats))
	}
	mu.Lock()
	_, zurueck := room.Players[gast]
	handNachher := 0
	if room.Uno != nil && len(room.Uno.Players) > 1 {
		handNachher = len(room.Uno.Players[1].Hand)
	}
	mu.Unlock()
	if !zurueck {
		t.Fatal("Platz wurde nicht wiederhergestellt")
	}
	if handNachher != hand {
		t.Fatalf("Hand nach Wiederverbindung: %d statt %d Karten", handNachher, hand)
	}

	// Ohne gültige Sitzung bleibt es bei 403.
	mu.Lock()
	delete(room.Players, gast)
	mu.Unlock()
	if nr, _ := mpRuf(t, http.MethodGet, "/api/uno?room="+code+"&id="+gast, nil); nr != http.StatusForbidden {
		t.Fatalf("fremde Kennung bekommt %d statt 403", nr)
	}

	// Nach der Frist endet die Partie mit Meldung, der Platz verschwindet.
	mu.Lock()
	room.Players[gast] = Player{Name: "Ben", Last: time.Now().Add(-wiederverbindungFrist - time.Second), LastAction: time.Now()}
	room.cleanPlayers()
	partie := room.Uno
	_, seat := room.Players[gast]
	mu.Unlock()
	if partie != nil {
		t.Fatalf("Partie läuft nach der Wiederverbindungsfrist weiter: %+v", partie)
	}
	if seat {
		t.Fatal("Platz ist nach der Wiederverbindungsfrist noch da")
	}
}

// Dasselbe für Skyjo: Stand, Karten und Sitzordnung bleiben über die Stille
// hinweg erhalten, und der Platz kommt über die Sitzung zurück.
func TestSkyjoPartieUeberlebtVerbindungsverlust(t *testing.T) {
	code := "TG-SKY-W"
	host, gast := "sky-a", "sky-b"
	room := brueckeTestRaum(t, code, host, gast)
	if nr, text := skyjoRuf(t, code, host, "create", nil); nr != http.StatusOK {
		t.Fatalf("create: %d %.200s", nr, text)
	}
	if nr, text := skyjoRuf(t, code, gast, "join", nil); nr != http.StatusOK {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	if nr, text := skyjoRuf(t, code, host, "start", map[string]any{"spieler": 2}); nr != http.StatusOK {
		t.Fatalf("start: %d %.200s", nr, text)
	}
	mu.Lock()
	karten := len(room.Skyjo.Spieler[1].Karten)
	mu.Unlock()
	if karten != skyjoKarten {
		t.Fatalf("Start mit %d Karten statt %d", karten, skyjoKarten)
	}

	mu.Lock()
	p := room.Players[gast]
	p.Last = time.Now().Add(-5 * time.Minute)
	room.Players[gast] = p
	room.cleanPlayers()
	mu.Unlock()

	if room.Skyjo == nil || room.Skyjo.Status != "active" {
		t.Fatalf("Skyjo-Partie wurde nach fünf Minuten Stille beendet: %+v", room.Skyjo)
	}
	if len(room.Skyjo.Spieler) != 2 {
		t.Fatalf("%d Plätze statt 2", len(room.Skyjo.Spieler))
	}
	if _, da := room.Players[gast]; !da {
		t.Fatal("Platz des stillen Spielers ist verschwunden")
	}

	mu.Lock()
	delete(room.Players, gast)
	mu.Unlock()
	token := brueckeSitzung(t, gast)
	nr, text := mpRuf(t, http.MethodGet, "/api/skyjo?room="+code+"&id="+gast+"&token="+token, nil)
	if nr != http.StatusOK {
		t.Fatalf("Wiederverbindung: %d %.200s", nr, text)
	}
	spiel := brueckeSpiel(t, text)
	if spiel["status"] != "active" {
		t.Fatalf("Partie nach Wiederverbindung: %v", spiel["status"])
	}
	spieler, _ := spiel["spieler"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("%d Plätze nach Wiederverbindung", len(spieler))
	}
	eigene, _ := spiel["eigeneKarten"].([]any)
	if len(eigene) != skyjoKarten {
		t.Fatalf("Wiederverbindung bekommt %d eigene Karten statt %d", len(eigene), skyjoKarten)
	}
	mu.Lock()
	_, zurueck := room.Players[gast]
	mu.Unlock()
	if !zurueck {
		t.Fatal("Platz wurde nicht wiederhergestellt")
	}

	// Nach der Frist endet die Partie; der Platz verschwindet.
	mu.Lock()
	p = room.Players[gast]
	p.Last = time.Now().Add(-wiederverbindungFrist - time.Second)
	room.Players[gast] = p
	room.cleanPlayers()
	partie := room.Skyjo
	_, seat := room.Players[gast]
	mu.Unlock()
	if partie != nil {
		t.Fatalf("Skyjo läuft nach der Wiederverbindungsfrist weiter: %+v", partie)
	}
	if seat {
		t.Fatal("Platz ist nach der Wiederverbindungsfrist noch da")
	}
}

// Ein echter Neustart bleibt eindeutig: Der Raum fehlt, beide Spiele antworten
// mit 404. Das ist nicht mit einem fehlenden Spielerplatz (403) zu verwechseln.
func TestBrueckenTischNachNeustartEindeutigWeg(t *testing.T) {
	code := "TG-NEU-W"
	brueckeTestRaum(t, code, "neu-a")
	mu.Lock()
	delete(rooms, code)
	mu.Unlock()
	if nr, text := mpRuf(t, http.MethodGet, "/api/uno?room="+code+"&id=neu-a", nil); nr != http.StatusNotFound {
		t.Fatalf("UNO nach Neustart: %d statt 404 (%.200s)", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodGet, "/api/skyjo?room="+code+"&id=neu-a", nil); nr != http.StatusNotFound {
		t.Fatalf("Skyjo nach Neustart: %d statt 404 (%.200s)", nr, text)
	}
}

// Die Regel gilt für jede laufende Partie, nicht nur für UNO und Skyjo.
// TicTacToe (eigene API) und Bomberman (Echtzeit) bleiben bei derselben
// Stille stehen; der Platz kommt über die Sitzung zurück. Ein ausdrückliches
// „Spiel verlassen“ beendet die Partie sofort.
func TestJedeLaufendePartieUeberlebtStille(t *testing.T) {
	code := "TG-ALL-W"
	a, b := "all-a", "all-b"
	room := brueckeTestRaum(t, code, a, b)
	room.TicTacToe = &TicTacToeGame{
		ID: "TTT-1", XID: a, OID: b, Status: "active",
		Board: make([]string, 9), Current: "X",
	}
	room.Bomberman = &BomberGame{
		Status:  "spiel",
		Spieler: []BomberSpieler{{ID: a, Name: "Anna"}, {ID: b, Name: "Ben"}},
	}
	mu.Lock()
	p := room.Players[b]
	p.Last = time.Now().Add(-5 * time.Minute)
	room.Players[b] = p
	room.cleanPlayers()
	mu.Unlock()

	if room.TicTacToe == nil || room.TicTacToe.Status != "active" {
		t.Fatalf("TicTacToe nach fünf Minuten Stille beendet: %+v", room.TicTacToe)
	}
	if room.Bomberman == nil || len(room.Bomberman.Spieler) != 2 {
		t.Fatalf("Bomberman nach fünf Minuten Stille verändert: %+v", room.Bomberman)
	}
	if _, da := room.Players[b]; !da {
		t.Fatal("Platz des stillen Spielers ist verschwunden")
	}

	// Platz weg, gültige Sitzung: withIdentity stellt ihn vor dem Handler her
	// – für jedes Spiel, ohne eigenen Code in der Spiel-API.
	mu.Lock()
	delete(room.Players, b)
	mu.Unlock()
	token := brueckeSitzung(t, b)
	if nr, text := mpRuf(t, http.MethodGet, "/api/players?room="+code+"&id="+b+"&token="+token, nil); nr != http.StatusOK {
		t.Fatalf("Wiederverbindung: %d %.200s", nr, text)
	}
	mu.Lock()
	_, zurueck := room.Players[b]
	mu.Unlock()
	if !zurueck {
		t.Fatal("Platz wurde für TicTacToe nicht wiederhergestellt")
	}

	// Ohne gültige Sitzung entsteht kein Platz.
	mu.Lock()
	delete(room.Players, b)
	mu.Unlock()
	mpRuf(t, http.MethodGet, "/api/players?room="+code+"&id="+b, nil)
	mu.Lock()
	_, unerlaubt := room.Players[b]
	mu.Unlock()
	if unerlaubt {
		t.Fatal("ohne Sitzung wurde ein Platz angelegt")
	}

	// Ausdrückliches Verlassen beendet sofort – trotz laufender Partie.
	mu.Lock()
	room.Players[b] = Player{Name: "Ben", Last: time.Now(), LastAction: time.Now()}
	mu.Unlock()
	if nr, text := mpRuf(t, http.MethodPost, "/api/leave?room="+code+"&token="+token, map[string]any{"id": b}); nr != http.StatusOK {
		t.Fatalf("Spiel verlassen: %d %.200s", nr, text)
	}
	mu.Lock()
	partie := room.TicTacToe
	_, bleibt := room.Players[b]
	mu.Unlock()
	if partie != nil {
		t.Fatalf("Partie läuft nach „Spiel verlassen“ weiter: %+v", partie)
	}
	if !bleibt {
		t.Fatal("der Spieler wurde beim Verlassen des Spiels aus dem Raum geworfen")
	}
}

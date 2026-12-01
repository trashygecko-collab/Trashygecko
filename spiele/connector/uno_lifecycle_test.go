package main

// Der Tisch muss nicht nur eröffnet werden können, sondern auch einen Bot
// aufnehmen, von jedem verlassen und vom Gastgeber wieder aufgelöst werden.
// Diese Tests gehen über dieselben Routen wie der Connector.

import (
	"encoding/json"
	"fmt"
	"net/http"
	"testing"
	"time"
)

func unoTestAntwort(t *testing.T, code, id string) map[string]any {
	t.Helper()
	nr, text := mpRuf(t, http.MethodGet, "/api/uno?room="+code+"&id="+id, nil)
	if nr != 200 {
		t.Fatalf("Stand nicht abrufbar: %d %.200s", nr, text)
	}
	var antwort map[string]any
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatalf("Antwort ist kein JSON: %.200s", text)
	}
	return antwort
}

func TestUnoTischNimmtBotAufUndStartet(t *testing.T) {
	code, ids := mpRaum(t, "uno-bot-tisch", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=create",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("create: %d %.200s", nr, text)
	}

	stand := unoTestAntwort(t, code, ids[0])["game"].(map[string]any)
	seats := stand["seats"].([]any)
	if len(seats) != 1 {
		t.Fatalf("nach create: %d Plätze", len(seats))
	}
	host := seats[0].(map[string]any)
	if ready, _ := host["ready"].(bool); !ready {
		t.Fatal("der Gastgeber ist nach dem Eröffnen nicht bereit")
	}

	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("bot: %d %.200s", nr, text)
	}
	stand = unoTestAntwort(t, code, ids[0])["game"].(map[string]any)
	seats = stand["seats"].([]any)
	if len(seats) != 2 {
		t.Fatalf("nach bot: %d Plätze", len(seats))
	}
	foundBot := false
	for _, s := range seats {
		if bot, _ := s.(map[string]any)["bot"].(bool); bot {
			foundBot = true
		}
	}
	if !foundBot {
		t.Fatal("der Bot ist nicht als Bot markiert")
	}

	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=start",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("start mit Bot: %d %.200s", nr, text)
	}
	stand = unoTestAntwort(t, code, ids[0])["game"].(map[string]any)
	if status, _ := stand["status"].(string); status != "active" {
		t.Fatalf("nach start: Status %q", status)
	}
}

// TestUnoResetBehaeltBotUndStartet prüft den Reset nach einer Vs-Bot-Partie:
// Botkennung und Stufe müssen im neuen Zustand bleiben, der Bot muss bereit
// sein, und der Gastgeber muss die neue Runde starten und weiterspielen können.
func TestUnoResetBehaeltBotUndStartet(t *testing.T) {
	code, ids := mpRaum(t, "uno-reset", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "mittel"}); nr != 200 {
		t.Fatalf("bot: %d %.200s", nr, text)
	}

	mu.Lock()
	rooms[code].Uno.Status = "finished"
	rooms[code].Uno.Winner = rooms[code].Uno.Players[0].Name
	mu.Unlock()
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=reset",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("reset: %d %.200s", nr, text)
	}

	mu.Lock()
	g := rooms[code].Uno
	if g == nil {
		mu.Unlock()
		t.Fatal("reset hat den Tisch entfernt")
	}
	if g.BotID != botID(1) || g.BotStufe != botMittel {
		mu.Unlock()
		t.Fatalf("Botdaten nach Reset: id=%q stufe=%q", g.BotID, g.BotStufe)
	}
	botSitz := unoSeat(g, g.BotID)
	if botSitz < 0 || !g.Players[botSitz].Ready {
		mu.Unlock()
		t.Fatal("Bot ist nach dem Reset nicht bereit")
	}
	mu.Unlock()

	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=start",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("start nach Reset: %d %.200s", nr, text)
	}

	mu.Lock()
	defer mu.Unlock()
	g = rooms[code].Uno
	botZog := false
	for i := 0; i < 40 && g.Status == "active"; i++ {
		if g.Current == botSitz {
			g.BotFrist = time.Now().Add(-time.Second)
			if unoBotTreiben(g, time.Now()) {
				botZog = true
				break
			}
			continue
		}
		if !unoTestMensch(g) {
			break
		}
	}
	if !botZog {
		t.Fatalf("Bot hat nach Reset nicht gezogen (Status %q, Zug %d)", g.Status, g.Current)
	}
}

func TestUnoTischVerlassenUndAufloesen(t *testing.T) {
	code, ids := mpRaum(t, "uno-verlassen", 2)
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=create",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("create: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=join",
		map[string]any{"id": ids[1]}); nr != 200 {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=ready",
		map[string]any{"id": ids[1]}); nr != 200 {
		t.Fatalf("ready: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=start",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("start: %d %.200s", nr, text)
	}

	// Der Gast geht: bei nur noch einem Spieler bleibt kein toter Tisch zurück.
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=leave",
		map[string]any{"id": ids[1]}); nr != 200 {
		t.Fatalf("leave: %d %.200s", nr, text)
	}
	antwort := unoTestAntwort(t, code, ids[0])
	if antwort["game"] != nil {
		t.Fatalf("nach leave bleibt ein Tisch übrig: %v", antwort["game"])
	}

	// Neu eröffnen und vom Gastgeber auflösen.
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=create",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("create 2: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=close",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("close: %d %.200s", nr, text)
	}
	antwort = unoTestAntwort(t, code, ids[0])
	if antwort["game"] != nil {
		t.Fatalf("nach close bleibt ein Tisch übrig: %v", antwort["game"])
	}
}

// Nach dem Ziehen ist nur die gezogene Karte (die letzte auf der Hand)
// spielbar. Vorher meldete die Sicht alle Karten als spielbar und der Client
// bot nach einer unpassenden Karte weder eine gültige Karte noch Passen an.
func TestUnoNachZiehenNurGezogeneKarteSpielbar(t *testing.T) {
	neu := func(draw UnoCard) *UnoGame {
		top := UnoCard{Color: "red", Value: "5"}
		g := &UnoGame{
			ID: "U1", HostID: "a", Status: "active", Phase: "playing",
			Current: 0, Direction: 1, PendingUno: -1,
			Discard: []UnoCard{top}, Top: &top, ActiveColor: "red",
			Deck: []UnoCard{draw},
		}
		g.Players = []*UnoPlayer{
			{ID: "a", Name: "Anna", Hand: []UnoCard{{Color: "blue", Value: "1"}, {Color: "green", Value: "2"}}},
			{ID: "b", Name: "Bert", Hand: []UnoCard{{Color: "yellow", Value: "9"}}},
		}
		return g
	}

	// Unpassende gezogene Karte: keine Karte ist spielbar, Passen muss gehen.
	g := neu(UnoCard{Color: "blue", Value: "9"})
	if status, meldung := g.unoAktion(0, "draw", 0, "", "Anna"); status != 0 {
		t.Fatalf("draw: %d %s", status, meldung)
	}
	view := g.viewFor("a")
	if view.Drawn == nil || len(view.Hand) != 3 {
		t.Fatalf("gezogene Karte fehlt: drawn=%v hand=%d", view.Drawn, len(view.Hand))
	}
	for i, ok := range view.Playable {
		if ok {
			t.Fatalf("Karte %d nach unpassendem Ziehen als spielbar gemeldet", i)
		}
	}
	if status, meldung := g.unoAktion(0, "pass", 0, "", "Anna"); status != 0 {
		t.Fatalf("pass: %d %s", status, meldung)
	}
	if g.Current != 1 || g.Drawn != nil {
		t.Fatalf("nach pass: current=%d drawn=%v", g.Current, g.Drawn)
	}

	// Passende gezogene Karte: genau die letzte Karte ist spielbar.
	g = neu(UnoCard{Color: "red", Value: "7"})
	if status, meldung := g.unoAktion(0, "draw", 0, "", "Anna"); status != 0 {
		t.Fatalf("draw passend: %d %s", status, meldung)
	}
	view = g.viewFor("a")
	if len(view.Playable) != 3 || view.Playable[0] || view.Playable[1] || !view.Playable[2] {
		t.Fatalf("falsche playable-Marken nach passendem Ziehen: %v", view.Playable)
	}
	if status, meldung := g.unoAktion(0, "play", 2, "", "Anna"); status != 0 {
		t.Fatalf("gezogene Karte legen: %d %s", status, meldung)
	}
	if len(g.Players[0].Hand) != 2 || g.Drawn != nil {
		t.Fatalf("nach play: hand=%d drawn=%v", len(g.Players[0].Hand), g.Drawn)
	}
}

// TestUnoGastUndGastgeberSpielenAbwechselnd ist der deterministische
// Zwei-Spieler-Kern: Jede Sicht enthält nur die eigene Hand und eigene
// playable-Marken; danach legt erst der Gastgeber, dann der Gast. Keine
// Sonderrolle für den Gastgeber.
func TestUnoGastUndGastgeberSpielenAbwechselnd(t *testing.T) {
	top := UnoCard{Color: "red", Value: "5"}
	g := &UnoGame{
		ID: "U2", HostID: "a", Status: "active", Phase: "playing",
		Current: 0, Direction: 1, PendingUno: -1,
		Discard: []UnoCard{top}, Top: &top, ActiveColor: "red",
	}
	g.Players = []*UnoPlayer{
		{ID: "a", Name: "Anna", Hand: []UnoCard{{Color: "red", Value: "7"}, {Color: "green", Value: "1"}}},
		{ID: "b", Name: "Tanja", Hand: []UnoCard{{Color: "blue", Value: "2"}, {Color: "red", Value: "9"}}},
	}

	viewA := g.viewFor("a")
	viewB := g.viewFor("b")
	if fmt.Sprint(viewA.Hand) == fmt.Sprint(viewB.Hand) {
		t.Fatalf("beide Sichten zeigen dieselbe Hand: %v", viewA.Hand)
	}
	if !viewA.Playable[0] || viewA.Playable[1] || viewB.Playable[0] || viewB.Playable[1] {
		t.Fatalf("falsche playable-Marken: A=%v B=%v", viewA.Playable, viewB.Playable)
	}

	if status, meldung := g.unoAktion(0, "play", 0, "", "Anna"); status != 0 {
		t.Fatalf("Gastgeber legt: %d %s", status, meldung)
	}
	if g.Current != 1 {
		t.Fatalf("nach Gastgeberzug ist %d am Zug statt Gast", g.Current)
	}
	viewB = g.viewFor("b")
	if !viewB.Playable[1] {
		t.Fatalf("Gast sieht seine rote 9 nicht als spielbar: %v", viewB.Playable)
	}
	if status, meldung := g.unoAktion(1, "play", 1, "", "Tanja"); status != 0 {
		t.Fatalf("Gast legt: %d %s", status, meldung)
	}
	if g.Current != 0 {
		t.Fatalf("nach Gastzug ist %d am Zug statt Gastgeber", g.Current)
	}
}

// Diese Tests prüfen die aus D übernommenen Spieländerungen.
// Sie laufen ohne Build-Tag mit go test ./...

package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

/* Skyjo über die Route: Plätze, Bots und die Trennung in eigene und fremde
   Karten. Der Test baut den Raum direkt auf und ruft den Handler mit der
   geprüften Kennung im Kontext auf – so wie es withIdentity im Betrieb tut. */

func skyjoTestRaum(code string, namen ...string) *Room {
	room := &Room{
		Code:     code,
		Created:  time.Now(),
		Players:  map[string]Player{},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	for _, name := range namen {
		room.Players[name] = Player{Name: name, Last: time.Now(), LastAction: time.Now()}
	}
	mu.Lock()
	rooms[code] = room
	mu.Unlock()
	return room
}

func skyjoRuf(t *testing.T, code, id, aktion string, koerper map[string]any) (int, map[string]any) {
	t.Helper()
	rumpf := "{}"
	if koerper != nil {
		daten, _ := json.Marshal(koerper)
		rumpf = string(daten)
	}
	req := httptest.NewRequest(http.MethodPost, "/api/skyjo?room="+code+"&action="+aktion, strings.NewReader(rumpf))
	req = req.WithContext(context.WithValue(req.Context(), kontextKennung, id))
	rec := httptest.NewRecorder()
	skyjoHandler(rec, req)
	var antwort map[string]any
	if rec.Body.Len() > 0 && strings.HasPrefix(rec.Header().Get("Content-Type"), "application/json") {
		if err := json.Unmarshal(rec.Body.Bytes(), &antwort); err != nil {
			t.Fatalf("Antwort nicht lesbar: %v", err)
		}
	}
	return rec.Code, antwort
}

func skyjoHol(t *testing.T, code, id string) (int, map[string]any) {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/api/skyjo?room="+code+"&id="+id, nil)
	req = req.WithContext(context.WithValue(req.Context(), kontextKennung, id))
	rec := httptest.NewRecorder()
	skyjoHandler(rec, req)
	var antwort map[string]any
	if rec.Body.Len() > 0 && strings.HasPrefix(rec.Header().Get("Content-Type"), "application/json") {
		if err := json.Unmarshal(rec.Body.Bytes(), &antwort); err != nil {
			t.Fatalf("Antwort nicht lesbar: %v", err)
		}
	}
	return rec.Code, antwort
}

func skyjoSpielAus(antwort map[string]any) map[string]any {
	spiel, _ := antwort["game"].(map[string]any)
	return spiel
}

// TestSkyjoNeueKennungUebernimmtSitzMitKarten stellt den echten Fehlerfall
// nach: Der Browser steht nach einem Neuladen unter neuer Kennung im Raum,
// der Skyjo-Platz hängt aber noch an der alten. Der Abruf muss den bestehenden
// Platz samt zwölf Karten übernehmen, statt 403 zu liefern.
func TestSkyjoNeueKennungUebernimmtSitzMitKarten(t *testing.T) {
	code := "TG-SKN"
	room := skyjoTestRaum(code, "anna", "bert")
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()
	if status, _ := skyjoRuf(t, code, "anna", "create", nil); status != http.StatusOK {
		t.Fatalf("create: %d", status)
	}
	if status, _ := skyjoRuf(t, code, "bert", "join", nil); status != http.StatusOK {
		t.Fatalf("join: %d", status)
	}
	if status, _ := skyjoRuf(t, code, "anna", "start", map[string]any{"spieler": 2}); status != http.StatusOK {
		t.Fatalf("start: %d", status)
	}
	status, antwort := skyjoHol(t, code, "bert")
	if status != http.StatusOK {
		t.Fatalf("Stand vor dem Kennungswechsel: %d", status)
	}
	spiel := skyjoSpielAus(antwort)
	spielID, _ := spiel["id"].(string)
	vorher, _ := spiel["eigeneKarten"].([]any)
	if len(vorher) != skyjoKarten {
		t.Fatalf("vorher %d eigene Karten", len(vorher))
	}

	// Der alte Platz steht noch im Raum, gilt aber nach der Anwesenheitsfrist
	// als verlassen – genau der Fall, in dem eine neue Kennung ihn übernehmen
	// darf. Ein noch aktiver alter Browser darf dagegen nicht verdrängt werden.
	alt := room.Players["bert"]
	alt.Last = time.Now().Add(-presenceTimeout - time.Second)
	room.Players["bert"] = alt
	room.Players["bert-neu"] = Player{Name: "bert 2", Last: time.Now(), LastAction: time.Now()}
	status, antwort = skyjoHol(t, code, "bert-neu")
	if status != http.StatusOK {
		t.Fatalf("neue Kennung bekommt %d statt 200", status)
	}
	spiel = skyjoSpielAus(antwort)
	if spiel["id"] != spielID {
		t.Fatalf("andere Partie: %v statt %v", spiel["id"], spielID)
	}
	if spiel["ich"] != float64(1) {
		t.Fatalf("falscher Platz: ich=%v", spiel["ich"])
	}
	eigene, _ := spiel["eigeneKarten"].([]any)
	if len(eigene) != skyjoKarten {
		t.Fatalf("neue Kennung bekommt %d eigene Karten", len(eigene))
	}
	spieler, _ := spiel["spieler"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("%d Plätze nach der Übernahme", len(spieler))
	}
	bert, _ := spieler[1].(map[string]any)
	if bert["id"] != "bert-neu" {
		t.Fatalf("Platz hängt weiter an %v", bert["id"])
	}
}

// Ein zweiter Browser auf demselben Gerät darf einen aktiven Mitspieler
// nicht vom Platz verdrängen. Der Gast bekommt bei laufender Partie 409,
// der bestehende Platz bleibt bei seinem alten Besitzer.
func TestSkyjoAktiverSitzWirdNichtVerdraengt(t *testing.T) {
	code := "TG-SKV"
	room := skyjoTestRaum(code, "anna", "bert")
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()
	if status, _ := skyjoRuf(t, code, "anna", "create", nil); status != http.StatusOK {
		t.Fatalf("create: %d", status)
	}
	if status, _ := skyjoRuf(t, code, "bert", "join", nil); status != http.StatusOK {
		t.Fatalf("join: %d", status)
	}
	if status, _ := skyjoRuf(t, code, "anna", "start", map[string]any{"spieler": 2}); status != http.StatusOK {
		t.Fatalf("start: %d", status)
	}
	room.Players["bert-neu"] = Player{Name: "bert 2", Last: time.Now(), LastAction: time.Now()}
	if status, _ := skyjoRuf(t, code, "bert-neu", "join", nil); status != http.StatusConflict {
		t.Fatalf("zweiter Browser bekommt %d statt 409", status)
	}
	status, antwort := skyjoHol(t, code, "anna")
	if status != http.StatusOK {
		t.Fatalf("Stand: %d", status)
	}
	spiel := skyjoSpielAus(antwort)
	spieler, _ := spiel["spieler"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("%d Plätze nach dem zweiten Browser", len(spieler))
	}
	bert, _ := spieler[1].(map[string]any)
	if bert["id"] != "bert" {
		t.Fatalf("aktiver Platz wurde an %v übergeben", bert["id"])
	}
}

func TestSkyjoRouteBotsUndSicht(t *testing.T) {
	code := "TG-SKT"
	skyjoTestRaum(code, "anna", "bert")
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()

	if status, _ := skyjoRuf(t, code, "anna", "bot", map[string]any{"bots": 2, "stufe": "schwer"}); status != http.StatusOK {
		t.Fatalf("Bot-Partie startet nicht: %d", status)
	}
	if status, _ := skyjoHol(t, code, "bert"); status != http.StatusForbidden {
		t.Fatalf("Nicht-Sitzender bekommt %d statt 403", status)
	}
	status, antwort := skyjoHol(t, code, "anna")
	if status != http.StatusOK {
		t.Fatalf("Stand nicht abrufbar: %d", status)
	}
	spiel := skyjoSpielAus(antwort)
	if spiel["status"] != "active" {
		t.Fatalf("Status %v", spiel["status"])
	}
	spieler, _ := spiel["spieler"].([]any)
	if len(spieler) != 3 {
		t.Fatalf("%d Plätze statt 3", len(spieler))
	}
	eigene, _ := spiel["eigeneKarten"].([]any)
	if len(eigene) != skyjoKarten {
		t.Fatalf("eigene Karten: %d", len(eigene))
	}
	for _, eintrag := range eigene {
		karte, _ := eintrag.(map[string]any)
		if _, ok := karte["wert"].(float64); !ok {
			t.Fatalf("eigene Karte ohne Wert: %v", karte)
		}
	}
	for i, eintrag := range spieler {
		p, _ := eintrag.(map[string]any)
		karten, _ := p["karten"].([]any)
		if i == 0 {
			continue
		}
		for _, ke := range karten {
			karte, _ := ke.(map[string]any)
			if karte["offen"] == true {
				continue
			}
			if karte["wert"] != nil {
				t.Fatalf("%v: verdeckte Karte von %v ist sichtbar", p["name"], karte)
			}
		}
	}

	// Der Mensch deckt seine zwei Startkarten auf, dann spielen die Bots.
	for runde := 0; runde < 2; runde++ {
		stand := skyjoSpielAus(antwort)
		karten, _ := stand["eigeneKarten"].([]any)
		index := -1
		for i, ke := range karten {
			karte, _ := ke.(map[string]any)
			if karte["offen"] != true && karte["weg"] != true {
				index = i
				break
			}
		}
		if index < 0 {
			t.Fatal("keine verdeckte eigene Karte mehr")
		}
		if status, antwort = skyjoRuf(t, code, "anna", "reveal", map[string]any{"index": index}); status != http.StatusOK {
			t.Fatalf("Aufdecken: %d", status)
		}
	}
	// Bots über den Abruf weiterspielen lassen, bis der Mensch wieder dran ist.
	for schritt := 0; schritt < 80; schritt++ {
		mu.Lock()
		if g := rooms[code].Skyjo; g != nil {
			g.BotFrist = time.Time{}
		}
		mu.Unlock()
		status, antwort = skyjoHol(t, code, "anna")
		if status != http.StatusOK {
			t.Fatalf("Stand: %d", status)
		}
		spiel = skyjoSpielAus(antwort)
		if spiel["phase"] == "play" && spiel["zug"] == float64(0) {
			break
		}
		if spiel["phase"] == "between" {
			break
		}
		for i, eintrag := range spiel["spieler"].([]any) {
			if i == 0 {
				continue
			}
			p, _ := eintrag.(map[string]any)
			for _, ke := range p["karten"].([]any) {
				karte, _ := ke.(map[string]any)
				if karte["offen"] != true && karte["wert"] != nil {
					t.Fatalf("Bot-Karte verrät sich: %v", karte)
				}
			}
		}
	}
	if spiel["phase"] != "play" || spiel["zug"] != float64(0) {
		t.Fatalf("Mensch kommt nicht wieder dran: Phase %v, Zug %v", spiel["phase"], spiel["zug"])
	}
	notiz, _ := spiel["notiz"].(string)
	if notiz == "" {
		t.Fatal("kein Hinweis zum Zug")
	}
}

// TestSkyjoResetBehaeltGeraetFuerReconnect prüft den Reset nach Spielende:
// Die Gerätekennung ist die einzige sichere Zuordnung, wenn der Browser unter
// neuer Kennung und mit geändertem Namen zurückkommt.
func TestSkyjoResetBehaeltGeraetFuerReconnect(t *testing.T) {
	code := "TG-SKR"
	room := skyjoTestRaum(code, "anna", "bert")
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()
	online := room.Players["anna"]
	online.Geraet = "geraet-anna"
	room.Players["anna"] = online

	if status, _ := skyjoRuf(t, code, "anna", "create", nil); status != http.StatusOK {
		t.Fatalf("create: %d", status)
	}
	if status, _ := skyjoRuf(t, code, "bert", "join", nil); status != http.StatusOK {
		t.Fatalf("join: %d", status)
	}
	if status, _ := skyjoRuf(t, code, "anna", "start", map[string]any{"spieler": 2}); status != http.StatusOK {
		t.Fatalf("start: %d", status)
	}

	mu.Lock()
	room.Skyjo.Status = "finished"
	mu.Unlock()
	if status, _ := skyjoRuf(t, code, "anna", "reset", nil); status != http.StatusOK {
		t.Fatalf("reset: %d", status)
	}
	mu.Lock()
	geraet := ""
	if room.Skyjo != nil && len(room.Skyjo.Spieler) > 0 {
		geraet = room.Skyjo.Spieler[0].Geraet
	}
	mu.Unlock()
	if geraet != "geraet-anna" {
		t.Fatalf("Reset hat die Gerätekennung verloren: %q", geraet)
	}

	// Der alte Platz gilt als verlassen; die neue Kennung kommt mit demselben
	// Gerät und einem anderen Namen zurück. Nur die Gerätekennung kann ihn
	// eindeutig zuordnen.
	alt := room.Players["anna"]
	alt.Last = time.Now().Add(-presenceTimeout - time.Second)
	room.Players["anna"] = alt
	room.Players["anna-neu"] = Player{
		Name: "Gast", Geraet: "geraet-anna", Last: time.Now(), LastAction: time.Now(),
	}
	status, antwort := skyjoHol(t, code, "anna-neu")
	if status != http.StatusOK {
		t.Fatalf("Reconnect nach Reset: %d statt 200", status)
	}
	spiel := skyjoSpielAus(antwort)
	if spiel["ich"] != float64(0) {
		t.Fatalf("Reconnect landete auf Platz %v statt 0", spiel["ich"])
	}
}

func TestSkyjoRouteTischUndStart(t *testing.T) {
	code := "TG-SKT2"
	skyjoTestRaum(code, "anna", "bert")
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()

	if status, _ := skyjoRuf(t, code, "anna", "join", nil); status != http.StatusOK {
		t.Fatalf("Tisch eröffnen: %d", status)
	}
	if status, _ := skyjoRuf(t, code, "bert", "join", nil); status != http.StatusOK {
		t.Fatalf("Mitspielen: %d", status)
	}
	if status, _ := skyjoRuf(t, code, "bert", "start", map[string]any{"spieler": 3}); status != http.StatusForbidden {
		t.Fatalf("Gastgeberrecht: %d statt 403", status)
	}
	status, antwort := skyjoRuf(t, code, "anna", "start", map[string]any{"spieler": 4, "stufe": "normal"})
	if status != http.StatusOK {
		t.Fatalf("Start: %d", status)
	}
	spiel := skyjoSpielAus(antwort)
	spieler, _ := spiel["spieler"].([]any)
	if len(spieler) != 4 {
		t.Fatalf("%d Plätze statt 4", len(spieler))
	}
	bots := 0
	for _, eintrag := range spieler {
		p, _ := eintrag.(map[string]any)
		if p["bot"] == true {
			bots++
		}
	}
	if bots != 2 {
		t.Fatalf("%d Bots statt 2", bots)
	}
	if status, _ := skyjoRuf(t, code, "anna", "start", map[string]any{"spieler": 4}); status == http.StatusOK {
		t.Fatal("zweiter Start wurde angenommen")
	}
}

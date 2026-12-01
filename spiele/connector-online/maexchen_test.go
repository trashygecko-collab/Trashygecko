package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sort"
	"strings"
	"testing"
	"time"
)

func TestMaexchenRangfolge(t *testing.T) {
	alle := []MXCombo{}
	for h := 1; h <= 6; h++ {
		for ti := 1; ti <= h; ti++ {
			alle = append(alle, MXCombo{Hoch: h, Tief: ti})
		}
	}
	if len(alle) != 21 {
		t.Fatalf("%d Kombinationen statt 21", len(alle))
	}
	sort.Slice(alle, func(i, j int) bool { return mxRang(alle[i]) < mxRang(alle[j]) })
	for i := 1; i < len(alle); i++ {
		if mxRang(alle[i-1]) >= mxRang(alle[i]) {
			t.Fatalf("%v liegt nicht unter %v", alle[i-1], alle[i])
		}
	}
	// Mäxchen oben, Pasche über allen übrigen Kombinationen.
	if alle[len(alle)-1] != (MXCombo{Hoch: 2, Tief: 1}) {
		t.Fatalf("höchste Kombination ist %v", alle[len(alle)-1])
	}
	if mxRang(MXCombo{Hoch: 1, Tief: 1}) <= mxRang(MXCombo{Hoch: 6, Tief: 5}) {
		t.Fatalf("ein Pasch muss über 6-5 liegen")
	}
	if mxRang(MXCombo{Hoch: 6, Tief: 4}) >= mxRang(MXCombo{Hoch: 6, Tief: 5}) {
		t.Fatalf("6-5 muss über 6-4 liegen")
	}
	// Reihenfolge der Pasche: 6-6 > 5-5 > … > 1-1
	if mxRang(MXCombo{Hoch: 5, Tief: 5}) >= mxRang(MXCombo{Hoch: 6, Tief: 6}) {
		t.Fatalf("6-6 muss über 5-5 liegen")
	}
	if mxGueltig(MXCombo{Hoch: 0, Tief: 1}) || mxGueltig(MXCombo{Hoch: 7, Tief: 2}) {
		t.Fatalf("ungültige Kombinationen müssen abgelehnt werden")
	}
}

// ---- über HTTP ----

func mxRuf(t *testing.T, code, aktion, id string, ansage *MXCombo) (int, map[string]any) {
	t.Helper()
	url := "/api/maexchen?room=" + code
	koerper := ""
	if aktion == "" {
		url += "&id=" + id
	} else {
		url += "&action=" + aktion
		felder := map[string]any{"id": id}
		if ansage != nil {
			felder["ansage"] = ansage
		}
		roh, _ := json.Marshal(felder)
		koerper = string(roh)
	}
	methode := http.MethodPost
	if aktion == "" {
		methode = http.MethodGet
	}
	req := httptest.NewRequest(methode, url, strings.NewReader(koerper))
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(maexchenHandler)).ServeHTTP(rec, req)
	var antwort map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
	return rec.Code, antwort
}

func mxSpiel(t *testing.T, antwort map[string]any) map[string]any {
	t.Helper()
	spiel, ok := antwort["game"].(map[string]any)
	if !ok || spiel == nil {
		t.Fatalf("kein Spielstand: %v", antwort)
	}
	return spiel
}

// mxEcht liest den echten Wurf des Servers (nur für den Test).
func mxEcht(t *testing.T, code string) MXCombo {
	t.Helper()
	mu.Lock()
	defer mu.Unlock()
	g := rooms[code].Maexchen
	if g == nil || len(g.wurf) != 2 {
		t.Fatalf("kein Wurf gespeichert")
	}
	return mxCombo(g.wurf[0], g.wurf[1])
}

func mxTestRaum(t *testing.T, code string) func() {
	t.Helper()
	mu.Lock()
	rooms[code] = &Room{
		Code:    code,
		Created: time.Now(),
		Players: map[string]Player{
			"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
			"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()},
		},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	return func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}
}

func TestMaexchenHTTP(t *testing.T) {
	code := "MX01"
	defer mxTestRaum(t, code)()

	if c, _ := mxRuf(t, code, "create", "a", nil); c != 200 {
		t.Fatalf("create: %d", c)
	}
	if c, _ := mxRuf(t, code, "start", "b", nil); c != 403 {
		t.Fatalf("start ohne Sitz: %d", c)
	}
	if c, _ := mxRuf(t, code, "join", "b", nil); c != 200 {
		t.Fatalf("join: %d", c)
	}
	if c, _ := mxRuf(t, code, "start", "a", nil); c != 409 {
		t.Fatalf("start ohne Bereitschaft: %d", c)
	}
	mxRuf(t, code, "ready", "a", nil)
	mxRuf(t, code, "ready", "b", nil)
	if c, _ := mxRuf(t, code, "start", "a", nil); c != 200 {
		t.Fatalf("start: %d", c)
	}

	// Startgeld: 3 € für beide.
	stand := mxSpiel(t, mustStand(t, code, "a"))
	spieler := stand["players"].([]any)
	for _, p := range spieler {
		if p.(map[string]any)["euro"].(float64) != mxStartEuro {
			t.Fatalf("Startgeld: %v", p)
		}
	}

	// Ben ist nicht dran.
	if c, _ := mxRuf(t, code, "roll", "b", nil); c != 409 {
		t.Fatalf("roll des falschen Spielers: %d", c)
	}

	// Anna würfelt – nur sie sieht ihre Augen.
	if c, antwort := mxRuf(t, code, "roll", "a", nil); c != 200 {
		t.Fatalf("roll: %d", c)
	} else if _, ok := mxSpiel(t, antwort)["dice"]; !ok {
		t.Fatalf("der Würfler muss seine Würfel sehen")
	}
	beiBen := mxSpiel(t, mustStand(t, code, "b"))
	if _, ok := beiBen["dice"]; ok {
		t.Fatalf("fremde Würfel dürfen nicht sichtbar sein: %v", beiBen["dice"])
	}

	// Ansage unter der stehenden Ansage wird abgewiesen (hier: unter 21).
	echt := mxEcht(t, code)
	if c, _ := mxRuf(t, code, "ansage", "a", &MXCombo{Hoch: echt.Hoch, Tief: echt.Tief}); c != 200 {
		t.Fatalf("ehrliche Ansage: %d", c)
	}
	// Nach dem Weitergeben sind die Würfel bei Anna weg.
	nach := mxSpiel(t, mustStand(t, code, "a"))
	if _, ok := nach["dice"]; ok {
		t.Fatalf("nach dem Weitergeben darf kein Wurf mehr sichtbar sein")
	}
	if nach["current"].(float64) != 1 {
		t.Fatalf("nach der Ansage ist Ben dran: %v", nach["current"])
	}

	// Ben deckt auf: Anna war ehrlich, also zahlt Ben.
	if c, antwort := mxRuf(t, code, "aufdecken", "b", nil); c != 200 {
		t.Fatalf("aufdecken: %d", c)
	} else {
		s := mxSpiel(t, antwort)
		r := s["reveal"].(map[string]any)
		if r["gelogen"].(bool) {
			t.Fatalf("die Ansage war ehrlich")
		}
		if r["verlierer"].(string) != "Ben" {
			t.Fatalf("Zahler: %v", r["verlierer"])
		}
		ps := s["players"].([]any)
		if ps[1].(map[string]any)["euro"].(float64) != 2 {
			t.Fatalf("Ben muss 2 € haben: %v", ps[1])
		}
		if ps[0].(map[string]any)["euro"].(float64) != 3 {
			t.Fatalf("Anna darf nichts verlieren: %v", ps[0])
		}
		if s["ansage"] != nil {
			t.Fatalf("nach dem Aufdecken muss die Ansage weg sein")
		}
		if s["current"].(float64) != 1 {
			t.Fatalf("der Verlierer beginnt die neue Runde: %v", s["current"])
		}
	}

	// Weitere Runden: der Aktive sagt die Wahrheit an, der Aufdecker zahlt.
	// So verliert abwechselnd einer, bis jemand bei 0 € ausgeschieden ist.
	for runde := 0; runde < 6; runde++ {
		stand := mxSpiel(t, mustStand(t, code, "a"))
		if stand["status"].(string) != "active" {
			break
		}
		wer := ztWer(t, stand)
		gegner := "a"
		if wer == "a" {
			gegner = "b"
		}
		if c, _ := mxRuf(t, code, "roll", wer, nil); c != 200 {
			t.Fatalf("roll in Runde %d: %d", runde, c)
		}
		echt := mxEcht(t, code)
		if c, _ := mxRuf(t, code, "ansage", wer, &echt); c != 200 {
			t.Fatalf("Ansage in Runde %d: %d", runde, c)
		}
		c, antwort := mxRuf(t, code, "aufdecken", gegner, nil)
		if c != 200 {
			t.Fatalf("aufdecken in Runde %d: %d", runde, c)
		}
		s := mxSpiel(t, antwort)
		r := s["reveal"].(map[string]any)
		if r["gelogen"].(bool) {
			t.Fatalf("die Ansage war ehrlich: %v", r)
		}
		if r["verliererId"].(string) != gegner {
			t.Fatalf("der Aufdecker muss zahlen: %v", r)
		}
	}

	// Endstand: Ben ist pleite, Anna gewinnt.
	ende := mxSpiel(t, mustStand(t, code, "b"))
	if ende["status"].(string) != "finished" {
		t.Fatalf("Partie muss beendet sein: %v", ende["status"])
	}
	if ende["winner"].(string) != "Anna" {
		t.Fatalf("Sieger: %v", ende["winner"])
	}
	ps := ende["players"].([]any)
	if ps[1].(map[string]any)["euro"].(float64) != 0 || !ps[1].(map[string]any)["out"].(bool) {
		t.Fatalf("Ben muss bei 0 € ausgeschieden sein: %v", ps[1])
	}
}

func TestMaexchenAnsageRegeln(t *testing.T) {
	code := "MX02"
	defer mxTestRaum(t, code)()

	mxRuf(t, code, "create", "a", nil)
	mxRuf(t, code, "join", "b", nil)
	mxRuf(t, code, "ready", "a", nil)
	mxRuf(t, code, "ready", "b", nil)
	mxRuf(t, code, "start", "a", nil)

	// Ansage ohne Wurf geht nicht.
	if c, _ := mxRuf(t, code, "ansage", "a", &MXCombo{Hoch: 5, Tief: 4}); c != 409 {
		t.Fatalf("Ansage ohne Wurf: %d", c)
	}
	// Zweimal würfeln geht nicht.
	mxRuf(t, code, "roll", "a", nil)
	if c, _ := mxRuf(t, code, "roll", "a", nil); c != 409 {
		t.Fatalf("zweiter Wurf: %d", c)
	}
	// Ohne Ansage kann niemand aufdecken.
	if c, _ := mxRuf(t, code, "aufdecken", "b", nil); c != 409 {
		t.Fatalf("aufdecken ohne Ansage: %d", c)
	}
	// Höchste Ansage setzen, danach ist kein höherer Wurf mehr möglich.
	if c, _ := mxRuf(t, code, "ansage", "a", &MXCombo{Hoch: 2, Tief: 1}); c != 200 {
		t.Fatalf("Ansage 2-1: %d", c)
	}
	stand := mxSpiel(t, mustStand(t, code, "b"))
	if stand["ansage"].(map[string]any)["hoch"].(float64) != 2 {
		t.Fatalf("Ansage: %v", stand["ansage"])
	}
	if c, _ := mxRuf(t, code, "roll", "b", nil); c != 409 {
		t.Fatalf("nach 2-1 darf nicht mehr gewürfelt werden: %d", c)
	}
	// Nur aufdecken bleibt – und Anna war (vermutlich) nicht ehrlich.
	if c, _ := mxRuf(t, code, "aufdecken", "b", nil); c != 200 {
		t.Fatalf("aufdecken nach 2-1: %d", c)
	}
}

func mustStand(t *testing.T, code, id string) map[string]any {
	t.Helper()
	c, antwort := mxRuf(t, code, "", id, nil)
	if c != 200 {
		t.Fatalf("GET: %d", c)
	}
	return antwort
}

func TestMaexchenLuege(t *testing.T) {
	code := "MX03"
	defer mxTestRaum(t, code)()

	mxRuf(t, code, "create", "a", nil)
	mxRuf(t, code, "join", "b", nil)
	mxRuf(t, code, "ready", "a", nil)
	mxRuf(t, code, "ready", "b", nil)
	mxRuf(t, code, "start", "a", nil)

	if c, _ := mxRuf(t, code, "roll", "a", nil); c != 200 {
		t.Fatalf("roll: %d", c)
	}
	echt := mxEcht(t, code)
	luege := MXCombo{Hoch: 6, Tief: 6}
	if echt == luege {
		luege = MXCombo{Hoch: 6, Tief: 5}
	}
	if c, _ := mxRuf(t, code, "ansage", "a", &luege); c != 200 {
		t.Fatalf("Ansage: %d", c)
	}

	c, antwort := mxRuf(t, code, "aufdecken", "b", nil)
	if c != 200 {
		t.Fatalf("aufdecken: %d", c)
	}
	s := mxSpiel(t, antwort)
	r := s["reveal"].(map[string]any)
	if !r["gelogen"].(bool) {
		t.Fatalf("Lüge nicht erkannt: %v", r)
	}
	if r["verliererId"].(string) != "a" {
		t.Fatalf("der Lügner muss zahlen: %v", r)
	}
	g := r["gewuerfelt"].(map[string]any)
	if int(g["hoch"].(float64)) != echt.Hoch || int(g["tief"].(float64)) != echt.Tief {
		t.Fatalf("aufgedeckte Würfel: %v statt %v", g, echt)
	}
	if s["lastLiar"].(string) != "Anna" {
		t.Fatalf("wer zuletzt gelogen hat: %v", s["lastLiar"])
	}
	ps := s["players"].([]any)
	if ps[0].(map[string]any)["euro"].(float64) != mxStartEuro-1 {
		t.Fatalf("Anna muss 2 € haben: %v", ps[0])
	}
	// Der Abzug darf nur einmal passieren: ein zweites Aufdecken ist nicht möglich.
	if c, _ := mxRuf(t, code, "aufdecken", "b", nil); c != 409 {
		t.Fatalf("zweites Aufdecken: %d", c)
	}
	if c, _ := mxRuf(t, code, "aufdecken", "a", nil); c != 409 {
		t.Fatalf("Aufdecken des Nicht-Aktiven: %d", c)
	}
	danach := mxSpiel(t, mustStand(t, code, "a"))
	if ps2 := danach["players"].([]any); ps2[0].(map[string]any)["euro"].(float64) != mxStartEuro-1 {
		t.Fatalf("Konto hat sich mehrfach geändert: %v", ps2[0])
	}
}

// Ohne eröffnetes Spiel muss die Abfrage einen leeren Stand liefern, nicht abstürzen.
func TestMaexchenOhneSpiel(t *testing.T) {
	code := "MX04"
	defer mxTestRaum(t, code)()
	c, antwort := mxRuf(t, code, "", "a", nil)
	if c != 200 {
		t.Fatalf("GET ohne Spiel: %d", c)
	}
	if antwort["game"] != nil {
		t.Fatalf("ohne Spiel muss game leer sein: %v", antwort["game"])
	}
	// Ein Raum ohne den Spieler bleibt gesperrt.
	if c, _ := mxRuf(t, code, "", "zz", nil); c != 403 {
		t.Fatalf("GET ohne Sitz: %d", c)
	}
}

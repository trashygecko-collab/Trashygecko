package main

import (
	"encoding/json"
	"net/http"
	"testing"
)

func maenTestStand() *maenStand {
	return &maenStand{
		Spieler: []maenFigurStand{
			{Farbe: "red", Name: "A", Mensch: true, Figuren: []int{-1, -1, -1, -1}},
			{Farbe: "yellow", Name: "B", Mensch: true, Figuren: []int{-1, -1, -1, -1}},
		},
		Sieger: -1,
	}
}

func TestMaenNurSechsBringtRaus(t *testing.T) {
	z := maenTestStand()
	if zuege := maenZuege(z, 0, 5); len(zuege) != 0 {
		t.Fatalf("Fünf darf nicht herausziehen: %v", zuege)
	}
	if zuege := maenZuege(z, 0, 6); len(zuege) != 1 || zuege[0].Ziel != 0 {
		t.Fatalf("Sechs muss genau eine Figur auf A stellen: %v", zuege)
	}
}

func TestMaenSchlagenUndSechsBehaeltZug(t *testing.T) {
	z := maenTestStand()
	z.Spieler[0].Figuren = []int{10, -1, -1, -1}
	// B steht auf demselben Rundwegfeld wie A nach einem Schritt.
	feld := maenFeldVon(z, 0, 11)
	for i := range z.Spieler[1].Figuren {
		z.Spieler[1].Figuren[i] = -1
	}
	z.Spieler[1].Figuren[0] = (feld - maenStartFeld["yellow"] + 40) % 40
	z.Wurf = 1
	g := &SyncGame{Spieler: []SyncSpieler{{ID: "a"}, {ID: "b"}}, Status: "active", Version: 1}
	if err := maenZiehen(g, z, 0); err != nil {
		t.Fatal(err)
	}
	if z.Spieler[1].Figuren[0] != -1 {
		t.Fatalf("Gegner wurde nicht geschlagen: %v", z.Spieler[1].Figuren)
	}
	if z.AmZug != 1 {
		t.Fatalf("Nach einer Eins muss B am Zug sein: %d", z.AmZug)
	}

	z.AmZug = 0
	z.Wurf = 6
	z.Spieler[0].Figuren = []int{20, -1, -1, -1}

	if err := maenZiehen(g, z, 1); err != nil {
		t.Fatal(err)
	}
	if z.AmZug != 0 || !z.Zusatz || z.Wurf != 0 {
		t.Fatalf("Nach einer Sechs muss A erneut würfeln: %+v", z)
	}
}

func TestMaenDreiFehlversucheDannWeiter(t *testing.T) {
	z := maenTestStand()
	g := &SyncGame{Spieler: []SyncSpieler{{ID: "a"}, {ID: "b"}}, Status: "active"}
	for i := 0; i < 2; i++ {
		if err := maenWurf(g, z, 4); err != nil {
			t.Fatal(err)
		}
		if z.AmZug != 0 || z.Versuche != i+1 {
			t.Fatalf("Versuch %d: AmZug=%d Versuche=%d", i+1, z.AmZug, z.Versuche)
		}
	}
	if err := maenWurf(g, z, 4); err != nil {
		t.Fatal(err)
	}
	if z.AmZug != 1 {
		t.Fatalf("Nach drei Fehlversuchen muss B am Zug sein: %d", z.AmZug)
	}
}

func TestMaenApiNimmtNurAbsichten(t *testing.T) {
	code, ids := mpRaum(t, "maenneu", 2)
	ziel := "/api/maensync?room=" + code + "&id=" + ids[0]
	post := func(pfad string, daten map[string]any) (int, string) {
		return mpRuf(t, http.MethodPost, pfad, daten)
	}
	if nr, text := post(ziel+"&action=create", map[string]any{"id": ids[0], "anzahl": 3}); nr != http.StatusOK {
		t.Fatalf("create: %d %.160s", nr, text)
	}
	if nr, text := post("/api/maensync?room="+code+"&id="+ids[1]+"&action=join", map[string]any{"id": ids[1]}); nr != http.StatusOK {
		t.Fatalf("join: %d %.160s", nr, text)
	}
	if nr, text := post(ziel+"&action=botadd", map[string]any{"id": ids[0], "stufe": "schwer"}); nr != http.StatusOK {
		t.Fatalf("botadd: %d %.160s", nr, text)
	}
	for _, id := range ids {
		if nr, text := post("/api/maensync?room="+code+"&id="+id+"&action=ready", map[string]any{"id": id}); nr != http.StatusOK {
			t.Fatalf("ready %s: %d %.160s", id, nr, text)
		}
	}
	if nr, text := post(ziel+"&action=start", map[string]any{"id": ids[0]}); nr != http.StatusOK {
		t.Fatalf("start: %d %.160s", nr, text)
	}
	nr, text := mpRuf(t, http.MethodGet, "/api/maensync?room="+code+"&id="+ids[0], nil)
	if nr != http.StatusOK {
		t.Fatalf("GET: %d %.160s", nr, text)
	}
	var antwort struct {
		Game struct {
			Status string          `json:"status"`
			Stand  json.RawMessage `json:"stand"`
		} `json:"game"`
	}
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatal(err)
	}
	if antwort.Game.Status != "active" || len(antwort.Game.Stand) == 0 {
		t.Fatalf("Stand fehlt: %.200s", text)
	}

	// Ein beliebiger Browserstand darf die Figuren nicht setzen.
	nr, _ = post(ziel+"&action=zug", map[string]any{"id": ids[0], "stand": map[string]any{
		"spieler": []any{map[string]any{"figuren": []int{43, 43, 43, 43}}},
	}, "weiter": 1, "ende": true})
	if nr != http.StatusBadRequest {
		t.Fatalf("freier Stand wurde angenommen: %d", nr)
	}

	// Eine Figur außerhalb 1..4 wird abgelehnt, ebenso ein Zug ohne Wurf.
	nr, _ = post(ziel+"&action=figur", map[string]any{"id": ids[0], "figur": 9})
	if nr != http.StatusBadRequest && nr != http.StatusConflict {
		t.Fatalf("ungültige Figur: erwartet 400/409, bekommen %d", nr)
	}
	// Jeder darf nur für sich würfeln.
	nr, _ = post("/api/maensync?room="+code+"&id="+ids[1]+"&action=wurf", map[string]any{"id": ids[1]})
	if nr != http.StatusConflict {
		t.Fatalf("fremder Wurf: erwartet 409, bekommen %d", nr)
	}
	nr, text = post(ziel+"&action=wurf", map[string]any{"id": ids[0]})
	if nr != http.StatusOK {
		t.Fatalf("Wurf: %d %.160s", nr, text)
	}
}

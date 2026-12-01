package main

import (
	"encoding/json"
	"net/http"
	"testing"
)

// maenKonfigTest baut einen Tisch mit der gewünschten Gesamtzahl und
// Menschenzahl, lässt alle Menschen bereit werden und startet.
func maenKonfigTest(t *testing.T, kennung string, sitze, menschen int) (map[string]any, []string) {
	t.Helper()
	code, ids := mpRaum(t, kennung, sitze)
	ziel := "/api/maensync?room=" + code + "&id=" + ids[0]
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=create",
		map[string]any{"id": ids[0], "anzahl": sitze, "menschen": menschen, "stufe": "schwer"}); nr != http.StatusOK {
		t.Fatalf("create %d/%d: %d %.200s", sitze, menschen, nr, text)
	}
	for _, id := range ids[1:menschen] {
		if nr, text := mpRuf(t, http.MethodPost,
			"/api/maensync?room="+code+"&id="+id+"&action=join",
			map[string]any{"id": id}); nr != http.StatusOK {
			t.Fatalf("join %s: %d %.200s", id, nr, text)
		}
	}
	for _, id := range ids[:menschen] {
		if nr, text := mpRuf(t, http.MethodPost,
			"/api/maensync?room="+code+"&id="+id+"&action=ready",
			map[string]any{"id": id}); nr != http.StatusOK {
			t.Fatalf("ready %s: %d %.200s", id, nr, text)
		}
	}
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=start",
		map[string]any{"id": ids[0]}); nr != http.StatusOK {
		t.Fatalf("start %d/%d: %d %.200s", sitze, menschen, nr, text)
	}
	nr, text := mpRuf(t, http.MethodGet, "/api/maensync?room="+code+"&id="+ids[0], nil)
	if nr != http.StatusOK {
		t.Fatalf("GET: %d %.200s", nr, text)
	}
	var antwort struct {
		Game map[string]any `json:"game"`
	}
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatal(err)
	}
	return antwort.Game, ids
}

func maenSpieler(g map[string]any) []map[string]any {
	roh, _ := g["spieler"].([]any)
	liste := make([]map[string]any, 0, len(roh))
	for _, p := range roh {
		if m, ok := p.(map[string]any); ok {
			liste = append(liste, m)
		}
	}
	return liste
}

func TestMaenKonfigurationZweiMenschenZweiComputer(t *testing.T) {
	g, _ := maenKonfigTest(t, "maenkonf22", 4, 2)
	spieler := maenSpieler(g)
	if len(spieler) != 4 {
		t.Fatalf("4 Sitze erwartet, bekommen %d", len(spieler))
	}
	menschen, bots := 0, 0
	for _, p := range spieler {
		if b, _ := p["bot"].(bool); b {
			bots++
		} else {
			menschen++
		}
	}
	if menschen != 2 || bots != 2 {
		t.Fatalf("2 Menschen + 2 Computer erwartet, bekommen %d + %d", menschen, bots)
	}
	stand, _ := g["stand"].(map[string]any)
	if stand == nil {
		t.Fatal("Stand fehlt")
	}
	figuren, _ := stand["spieler"].([]any)
	if len(figuren) != 4 {
		t.Fatalf("Stand hat %d statt 4 Spieler", len(figuren))
	}
}

func TestMaenKonfigurationDreiMenschenEinComputer(t *testing.T) {
	g, _ := maenKonfigTest(t, "maenkonf31", 4, 3)
	spieler := maenSpieler(g)
	if len(spieler) != 4 {
		t.Fatalf("4 Sitze erwartet, bekommen %d", len(spieler))
	}
	bots := 0
	for _, p := range spieler {
		if b, _ := p["bot"].(bool); b {
			bots++
		}
	}
	if bots != 1 {
		t.Fatalf("1 Computer erwartet, bekommen %d", bots)
	}
}

func TestMaenKonfigurationVierMenschenOhneComputer(t *testing.T) {
	g, _ := maenKonfigTest(t, "maenkonf40", 4, 4)
	spieler := maenSpieler(g)
	if len(spieler) != 4 {
		t.Fatalf("4 Sitze erwartet, bekommen %d", len(spieler))
	}
	for _, p := range spieler {
		if b, _ := p["bot"].(bool); b {
			t.Fatalf("unerwarteter Computer: %v", p)
		}
	}
}

func TestMaenNurGastgeberKonfiguriert(t *testing.T) {
	code, ids := mpRaum(t, "maenkonfgast", 2)
	ziel := "/api/maensync?room=" + code + "&id=" + ids[0]
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=create",
		map[string]any{"id": ids[0], "anzahl": 4, "menschen": 2}); nr != http.StatusOK {
		t.Fatalf("create: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost,
		"/api/maensync?room="+code+"&id="+ids[1]+"&action=config",
		map[string]any{"id": ids[1], "anzahl": 4, "menschen": 2}); nr != http.StatusForbidden {
		t.Fatalf("Gast darf nicht konfigurieren: %d %.200s", nr, text)
	}
}

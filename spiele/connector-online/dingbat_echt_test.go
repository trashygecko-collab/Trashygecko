package main

// Prüfung gegen einen echten ROM-Ordner. Ohne TG_TEST_ROMORDNER übersprungen,
// damit der Test nicht von privaten Dateien abhängt.

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestDingbatEchteRoms(t *testing.T) {
	ordner := os.Getenv("TG_TEST_ROMORDNER")
	if ordner == "" {
		t.Skip("TG_TEST_ROMORDNER nicht gesetzt")
	}
	t.Setenv("TG_DINGBAT_ROMS", ordner)

	alt := home
	home = filepath.Dir(ordner)
	if _, err := os.Stat(filepath.Join(home, "spiele")); err != nil {
		home = filepath.Join(filepath.Dir(ordner), "..", "..")
	}
	defer func() { home = alt }()

	spiele, skipped := dingbatBibliothek()
	if len(spiele) == 0 {
		t.Fatalf("keine Spiele in %s", ordner)
	}
	t.Logf("%d Spiele, %d übersprungen", len(spiele), len(skipped))
	for _, s := range spiele {
		if s.System == "?" {
			t.Errorf("%s: System nicht erkannt", s.Datei)
		}
	}

	// Ein ROM durch den echten Handler holen (als Spieler im Raum).
	testRaumAnlegen(t)
	ziel := spiele[0]
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/api/dingbat/rom/"+ziel.ID, nil)
	req.URL.Path = "/api/dingbat/rom/" + ziel.ID
	dingbatRomHandler(w, mitRaum(req, "anna", "TG-TEST"))
	res := w.Result()
	defer res.Body.Close()
	if res.StatusCode != 200 {
		t.Fatalf("ROM %s: HTTP %d", ziel.Datei, res.StatusCode)
	}
	b, _ := io.ReadAll(res.Body)
	if int64(len(b)) != ziel.Groesse {
		t.Fatalf("ROM %s: %d Bytes, Liste sagt %d", ziel.Datei, len(b), ziel.Groesse)
	}

	// Spieleliste als JSON, wie die Seite sie liest.
	w2 := httptest.NewRecorder()
	dingbatRomsHandler(w2, mitRaum(httptest.NewRequest(http.MethodGet, "/api/dingbat/roms", nil), "anna", "TG-TEST"))
	var liste struct {
		Games []DingbatSpiel `json:"games"`
	}
	if err := json.Unmarshal(w2.Body.Bytes(), &liste); err != nil {
		t.Fatal(err)
	}
	if len(liste.Games) != len(spiele) {
		t.Fatalf("JSON-Liste %d, direkt %d", len(liste.Games), len(spiele))
	}
}

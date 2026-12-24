package main

// Tests für die gemeinsame Einlesegrundlage der Spieleliste
// (spielregister_lesen.go): aktuelles Register, Normalisierung, Kompatibilität
// und verständliche Fehlermeldungen bei fehlerhaften oder unvollständigen
// Einträgen.

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

// gueltigerRegisterEintrag liefert einen vollständigen Spieleintrag der Probe.
func gueltigerRegisterEintrag() map[string]any {
	return map[string]any{
		"id": "probe", "name": "Probe", "kat": "brett",
		"pfad": "/spiele/probe/probe.html", "api": "probe",
		"fensterApi": "Probe", "min": 2, "max": 2,
		"profil": "runde", "eintritt": "standard", "art": "tisch",
		"text":          "Ein Probespiel mit einem langen genügenden Beschreibungstext.",
		"einstellungen": map[string]any{"ziel": 10},
		"felder": []any{map[string]any{
			"schluessel": "ziel", "label": "Spielziel", "typ": "wahl",
			"werte":    []any{map[string]any{"wert": 10, "text": "10"}},
			"standard": 10,
		}},
	}
}

func gueltigesRegister() map[string]any {
	return map[string]any{
		"stand": "2026-11-22",
		"kategorien": []any{map[string]any{
			"id": "brett", "name": "Brettspiele", "text": "Probe-Kategorie",
		}},
		"spiele": []any{gueltigerRegisterEintrag()},
	}
}

func registerAlsText(t *testing.T, inhalt map[string]any) string {
	t.Helper()
	roh, err := json.Marshal(inhalt)
	if err != nil {
		t.Fatalf("Probe nicht serialisierbar: %v", err)
	}
	return "/* Probe */\nwindow.TGMultiplayer = " + string(roh) + ";\n"
}

func TestRegisterEinlesenGrundfall(t *testing.T) {
	text := registerAlsText(t, gueltigesRegister())
	r, err := registerEinlesen(text)
	if err != nil {
		t.Fatalf("gültiges Register abgelehnt: %v", err)
	}
	if r.Stand != "2026-11-22" || len(r.Kategorien) != 1 || len(r.Spiele) != 1 {
		t.Fatalf("Inhalt falsch gelesen: %+v", r)
	}
	if _, err := registerEinlesen("kein Register"); err == nil || !strings.Contains(err.Error(), "nicht lesbar") {
		t.Fatalf("fehlender Rahmen: %v", err)
	}
	if _, err := registerEinlesen("window.TGMultiplayer = {kaputt};"); err == nil || !strings.Contains(err.Error(), "kein gültiges JSON") {
		t.Fatalf("kaputtes JSON: %v", err)
	}

	// Klammern in Zeichenketten und Text nach dem Objekt stören nicht.
	text = "window.TGMultiplayer = {\"stand\":\"x\",\"spiele\":[{\"id\":\"a\",\"text\":\"}; { kaputt\"}]};\n// danach } und ;"
	objekt, err := registerObjekt(text)
	if err != nil {
		t.Fatalf("Objekt nicht gefunden: %v", err)
	}
	if !json.Valid([]byte(objekt)) || strings.Contains(objekt, "danach") {
		t.Fatalf("Objekt falsch ausgeschnitten: %q", objekt)
	}

	// registerParsen liest auch kurze Auszüge (für Online-Sperre und
	// Mindestspielerzahl); registerEinlesen verlangt das vollständige Schema.
	kurz := `window.TGMultiplayer = {"spiele":[{"id":"kniffel","api":"kniffel","online":false,"min":2}]};`
	probe, err := registerParsen(kurz)
	if err != nil || len(probe.Spiele) != 1 || probe.Spiele[0].Online == nil || *probe.Spiele[0].Online {
		t.Fatalf("kurzer Auszug falsch gelesen: %+v (%v)", probe, err)
	}
	if _, err := registerEinlesen(kurz); err == nil {
		t.Fatal("unvollständiges Register wurde angenommen")
	}
}

func TestRegisterPruefenMeldetFehler(t *testing.T) {
	aendereSpiel := func(f func(map[string]any)) func(map[string]any) {
		return func(r map[string]any) {
			f(r["spiele"].([]any)[0].(map[string]any))
		}
	}
	faelle := []struct {
		name     string
		aendern  func(map[string]any)
		erwartet string
	}{
		{"Stand fehlt", func(r map[string]any) { delete(r, "stand") }, `"stand" fehlt`},
		{"Kategorien fehlen", func(r map[string]any) { delete(r, "kategorien") }, "keine Kategorien"},
		{"Spiele fehlen", func(r map[string]any) { delete(r, "spiele") }, "keine Spiele"},
		{"Kategorie leer", func(r map[string]any) {
			r["kategorien"] = append(r["kategorien"].([]any), map[string]any{
				"id": "leer", "name": "Leer", "text": "Keine Spiele",
			})
		}, `Kategorie "leer" hat kein Spiel`},
		{"Kategorie ohne Namen", func(r map[string]any) {
			r["kategorien"].([]any)[0].(map[string]any)["name"] = ""
		}, `Kategorie "brett": Pflichtfeld "name" fehlt`},
		{"Kennung fehlt", aendereSpiel(func(s map[string]any) { delete(s, "id") }), `Pflichtfeld "id" fehlt`},
		{"Kennung doppelt", func(r map[string]any) {
			r["spiele"] = append(r["spiele"].([]any), gueltigerRegisterEintrag())
		}, `Spiel "probe": doppelte Kennung`},
		{"Name fehlt", aendereSpiel(func(s map[string]any) { delete(s, "name") }), `Pflichtfeld "name" fehlt`},
		{"Pfad fehlt", aendereSpiel(func(s map[string]any) { delete(s, "pfad") }), `Pflichtfeld "pfad" fehlt`},
		{"Pfad ausserhalb", aendereSpiel(func(s map[string]any) { s["pfad"] = "/anders/probe.html" }), "liegt nicht unter /spiele/"},
		{"Text fehlt", aendereSpiel(func(s map[string]any) { delete(s, "text") }), `Pflichtfeld "text" fehlt`},
		{"Art fehlt", aendereSpiel(func(s map[string]any) { delete(s, "art") }), `Pflichtfeld "art" fehlt`},
		{"Art unbekannt", aendereSpiel(func(s map[string]any) { s["art"] = "x" }), `unbekannte Art "x"`},
		{"Kategorie unbekannt", aendereSpiel(func(s map[string]any) { s["kat"] = "fehlt" }), `unbekannte Kategorie "fehlt"`},
		{"Profil unbekannt", aendereSpiel(func(s map[string]any) { s["profil"] = "x" }), `unbekanntes Profil "x"`},
		{"Eintritt unbekannt", aendereSpiel(func(s map[string]any) { s["eintritt"] = "x" }), `unbekannte Eintrittsart "x"`},
		{"min zu klein", aendereSpiel(func(s map[string]any) { s["min"] = 0 }), `"min" muss mindestens 1 sein`},
		{"max fehlt", aendereSpiel(func(s map[string]any) { delete(s, "max") }), `Pflichtfeld "max" fehlt`},
		{"max kleiner als min", aendereSpiel(func(s map[string]any) { s["min"] = 3 }), `"max" (2) ist kleiner als "min" (3)`},
		{"Feld ohne Schluessel", aendereSpiel(func(s map[string]any) {
			s["felder"] = []any{map[string]any{"label": "X", "typ": "zahl"}}
		}), `Pflichtfeld "schluessel" fehlt`},
		{"Feld ohne Label", aendereSpiel(func(s map[string]any) {
			s["felder"] = []any{map[string]any{"schluessel": "x", "typ": "zahl"}}
		}), `Pflichtfeld "label" fehlt`},
		{"Feld doppelt", aendereSpiel(func(s map[string]any) {
			s["felder"] = []any{
				map[string]any{"schluessel": "x", "label": "X", "typ": "zahl"},
				map[string]any{"schluessel": "x", "label": "X2", "typ": "zahl"},
			}
		}), "doppelter Feld-Schlüssel"},
		{"Feldtyp unbekannt", aendereSpiel(func(s map[string]any) {
			s["felder"] = []any{map[string]any{"schluessel": "x", "label": "X", "typ": "text"}}
		}), `unbekannter Typ "text"`},
		{"Wahl ohne Werte", aendereSpiel(func(s map[string]any) {
			s["felder"] = []any{map[string]any{"schluessel": "x", "label": "X", "typ": "wahl"}}
		}), `Typ "wahl" braucht "werte"`},
	}
	for _, f := range faelle {
		t.Run(f.name, func(t *testing.T) {
			inhalt := gueltigesRegister()
			f.aendern(inhalt)
			_, err := registerEinlesen(registerAlsText(t, inhalt))
			if err == nil {
				t.Fatalf("fehlerhafter Eintrag wurde angenommen")
			}
			if !strings.Contains(err.Error(), f.erwartet) {
				t.Fatalf("Meldung %q enthält nicht %q", err.Error(), f.erwartet)
			}
		})
	}
}

func TestRegisterKompatibilitaetAlterEintraege(t *testing.T) {
	inhalt := gueltigesRegister()
	spiel := inhalt["spiele"].([]any)[0].(map[string]any)
	delete(spiel, "profil")
	delete(spiel, "eintritt")
	delete(spiel, "api")
	liste, err := registerAusText(registerAlsText(t, inhalt))
	if err != nil {
		t.Fatalf("alter Eintrag abgelehnt: %v", err)
	}
	v := liste[0]
	if v.Profil != "runde" || v.Eintritt != "standard" || v.API != "probe" {
		t.Fatalf("Defaults falsch: %+v", v)
	}
	if reflect.DeepEqual(v.Aktionen, []string{"create", "join", "start"}) == false {
		t.Fatalf("Aktionen falsch: %v", v.Aktionen)
	}

	for _, fall := range []struct {
		art, eintritt string
		aktionen      []string
	}{
		{"einladung", "einladung", []string{"invite", "accept", "decline"}},
		{"gemeinsam", "gemeinsam", []string{"join"}},
	} {
		inhalt = gueltigesRegister()
		spiel = inhalt["spiele"].([]any)[0].(map[string]any)
		spiel["art"] = fall.art
		delete(spiel, "eintritt")
		liste, err = registerAusText(registerAlsText(t, inhalt))
		if err != nil {
			t.Fatalf("%s abgelehnt: %v", fall.art, err)
		}
		if liste[0].Eintritt != fall.eintritt || !reflect.DeepEqual(liste[0].Aktionen, fall.aktionen) {
			t.Fatalf("%s: Eintritt %q, Aktionen %v", fall.art, liste[0].Eintritt, liste[0].Aktionen)
		}
	}
}

func TestRegisterEinlesenAktuellPasstZumVertrag(t *testing.T) {
	roh, err := os.ReadFile(filepath.Join("..", "multiplayer-register.js"))
	if err != nil {
		t.Fatalf("Spieleverwaltung nicht lesbar: %v", err)
	}
	r, err := registerEinlesen(string(roh))
	if err != nil {
		t.Fatalf("aktuelle Spieleliste ungültig: %v", err)
	}
	if len(r.Spiele) != 84 || len(r.Kategorien) != 4 {
		t.Fatalf("%d Spiele, %d Kategorien (erwartet 84/4)", len(r.Spiele), len(r.Kategorien))
	}
	liste, err := vertraege()
	if err != nil {
		t.Fatalf("Verträge nicht lesbar: %v", err)
	}
	if len(liste) != len(r.Spiele) {
		t.Fatalf("%d Verträge für %d Registereinträge", len(liste), len(r.Spiele))
	}
	wuerfel := 0
	for _, s := range r.Spiele {
		v, ok := vertragFuer(s.ID)
		if !ok {
			t.Fatalf("%s fehlt im Vertrag", s.ID)
		}
		if v.Name != s.Name || v.Pfad != s.Pfad || v.API != s.API || v.Art != s.Art ||
			v.Min != s.Min || v.Max != s.Max || v.FensterAPI != s.FensterAPI {
			t.Errorf("%s: Vertrag weicht ab: %+v / %+v", s.ID, v, s)
		}
		if !reflect.DeepEqual(v.Optionen, s.Optionen) || !reflect.DeepEqual(v.Felder, s.Felder) {
			t.Errorf("%s: Einstellungen oder Felder weichen ab", s.ID)
		}
		if s.API == "wuerfel" {
			wuerfel++
		}
	}
	if wuerfel != 8 {
		t.Errorf("%d Spiele teilen sich die API wuerfel, erwartet 8", wuerfel)
	}
	paare, ok := vertragFuer("paare")
	if !ok || paare.Art != "einladung" || paare.Eintritt != "standard" ||
		!reflect.DeepEqual(paare.Aktionen, []string{"create", "join", "start"}) {
		t.Errorf("paare-Sonderfall verändert: %+v", paare)
	}
}

func TestSpielRegisterLiefertRohesObjektUndFehler(t *testing.T) {
	alt := home
	t.Cleanup(func() { home = alt })
	dir := t.TempDir()
	if err := os.MkdirAll(filepath.Join(dir, "spiele"), 0o755); err != nil {
		t.Fatal(err)
	}
	registerPfad := filepath.Join(dir, "spiele", "multiplayer-register.js")

	gueltig := registerAlsText(t, gueltigesRegister())
	if err := os.WriteFile(registerPfad, []byte(gueltig), 0o644); err != nil {
		t.Fatal(err)
	}
	home = dir
	rek := httptest.NewRecorder()
	spielRegister(rek, httptest.NewRequest(http.MethodGet, "/api/spiele", nil))
	if rek.Code != http.StatusOK {
		t.Fatalf("gültiges Register: Status %d, %s", rek.Code, rek.Body.String())
	}
	objekt, _ := registerObjekt(gueltig)
	if rek.Body.String() != objekt {
		t.Fatalf("Ausgabe ist nicht das unveränderte JSON-Objekt: %q", rek.Body.String())
	}

	inhalt := gueltigesRegister()
	delete(inhalt["spiele"].([]any)[0].(map[string]any), "name")
	if err := os.WriteFile(registerPfad, []byte(registerAlsText(t, inhalt)), 0o644); err != nil {
		t.Fatal(err)
	}
	rek = httptest.NewRecorder()
	spielRegister(rek, httptest.NewRequest(http.MethodGet, "/api/spiele", nil))
	if rek.Code != http.StatusInternalServerError {
		t.Fatalf("ungültiges Register: Status %d, %s", rek.Code, rek.Body.String())
	}
	var antwort map[string]string
	if err := json.Unmarshal(rek.Body.Bytes(), &antwort); err != nil {
		t.Fatalf("Fehlerantwort ist kein JSON: %q (%v)", rek.Body.String(), err)
	}
	if !strings.Contains(antwort["fehler"], "Spieleliste ungültig") ||
		!strings.Contains(antwort["fehler"], `Spiel "probe": Pflichtfeld "name" fehlt`) {
		t.Fatalf("Fehlermeldung nicht nachvollziehbar: %q", antwort["fehler"])
	}
}

// Beide API-Wege und die Vertragsabfragen nutzen dieselbe eingelesene und
// geprüfte Registerinstanz.
func TestAPIBeideAusGleicherRegisterinstanz(t *testing.T) {
	daten, err := registerAktuell()
	if err != nil {
		t.Fatalf("Register nicht ladbar: %v", err)
	}
	if daten.Objekt == "" || len(daten.Inhalt.Spiele) != 84 || len(daten.Vertraege) != 84 {
		t.Fatalf("Registerinstanz unvollständig: Objekt %d B, %d Spiele, %d Verträge",
			len(daten.Objekt), len(daten.Inhalt.Spiele), len(daten.Vertraege))
	}
	wieder, err := registerAktuell()
	if err != nil || wieder != daten {
		t.Fatal("aufeinanderfolgende Aufrufe lesen das Register getrennt neu")
	}
	liste, err := vertraege()
	if err != nil || len(liste) == 0 || &liste[0] != &daten.Vertraege[0] {
		t.Fatal("Verträge stammen nicht aus derselben Registerinstanz")
	}
}

func TestVertragHandlerAntworten(t *testing.T) {
	faelle := []struct {
		url, id, api, art, eintritt string
		min, max                    int
		aktionen                    []string
	}{
		{"/api/vertrag?spiel=paare", "paare", "paare", "einladung", "standard", 2, 3, []string{"create", "join", "start"}},
		{"/api/vertrag?spiel=der-turm", "der-turm", "wuerfel", "tisch", "standard", 2, 6, []string{"create", "join", "start"}},
		{"/api/vertrag?spiel=wuerfel", "der-turm", "wuerfel", "tisch", "standard", 2, 6, []string{"create", "join", "start"}},
	}
	for _, f := range faelle {
		rek := httptest.NewRecorder()
		vertragHandler(rek, httptest.NewRequest(http.MethodGet, f.url, nil))
		if rek.Code != http.StatusOK {
			t.Fatalf("%s: Status %d, %s", f.url, rek.Code, rek.Body.String())
		}
		var v Spielvertrag
		if err := json.Unmarshal(rek.Body.Bytes(), &v); err != nil {
			t.Fatalf("%s: kein Vertrags-JSON: %v", f.url, err)
		}
		if v.ID != f.id || v.API != f.api || v.Art != f.art || v.Eintritt != f.eintritt ||
			v.Min != f.min || v.Max != f.max || !reflect.DeepEqual(v.Aktionen, f.aktionen) {
			t.Fatalf("%s: unerwarteter Vertrag: %+v", f.url, v)
		}
	}

	rek := httptest.NewRecorder()
	vertragHandler(rek, httptest.NewRequest(http.MethodGet, "/api/vertrag", nil))
	if rek.Code != http.StatusOK {
		t.Fatalf("alle Verträge: Status %d, %s", rek.Code, rek.Body.String())
	}
	var alle struct {
		Vertraege []Spielvertrag `json:"vertraege"`
		Anzahl    int            `json:"anzahl"`
	}
	if err := json.Unmarshal(rek.Body.Bytes(), &alle); err != nil {
		t.Fatalf("Vertragsliste kein JSON: %v", err)
	}
	if alle.Anzahl != 84 || len(alle.Vertraege) != 84 {
		t.Fatalf("Vertragsliste: anzahl %d, %d Einträge (erwartet 84)", alle.Anzahl, len(alle.Vertraege))
	}

	rek = httptest.NewRecorder()
	vertragHandler(rek, httptest.NewRequest(http.MethodGet, "/api/vertrag?spiel=gibtsnicht", nil))
	if rek.Code != http.StatusNotFound || !strings.Contains(rek.Body.String(), "kennt der Connector nicht") {
		t.Fatalf("unbekanntes Spiel: Status %d, %s", rek.Code, rek.Body.String())
	}
}

func TestVertragHandlerMeldetRegisterfehler(t *testing.T) {
	alt := home
	t.Cleanup(func() { home = alt })
	dir := t.TempDir()
	if err := os.MkdirAll(filepath.Join(dir, "spiele"), 0o755); err != nil {
		t.Fatal(err)
	}
	inhalt := gueltigesRegister()
	delete(inhalt["spiele"].([]any)[0].(map[string]any), "name")
	pfad := filepath.Join(dir, "spiele", "multiplayer-register.js")
	if err := os.WriteFile(pfad, []byte(registerAlsText(t, inhalt)), 0o644); err != nil {
		t.Fatal(err)
	}
	home = dir
	for _, ziel := range []string{"/api/vertrag", "/api/vertrag?spiel=probe"} {
		rek := httptest.NewRecorder()
		vertragHandler(rek, httptest.NewRequest(http.MethodGet, ziel, nil))
		if rek.Code != http.StatusInternalServerError {
			t.Fatalf("%s: Status %d, %s", ziel, rek.Code, rek.Body.String())
		}
		if !strings.Contains(rek.Body.String(), "Spieleliste ungültig") ||
			!strings.Contains(rek.Body.String(), `Spiel "probe": Pflichtfeld "name" fehlt`) {
			t.Fatalf("%s: Fehlermeldung nicht nachvollziehbar: %s", ziel, rek.Body.String())
		}
	}
}

package main

// Prüft die zentrale Spieleverwaltung (spiele/multiplayer-register.js) gegen
// die Go-Seite. Damit kann keine zweite Spieleliste mehr auseinanderlaufen:
// jedes Spiel im Connector steht dort mit Kategorie, Spielerzahl, Startseite
// und Beschreibung, und umgekehrt kennt Go kein Spiel, das dort fehlt.

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

type registerSpiel struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Kat  string `json:"kat"`
	Pfad string `json:"pfad"`
	API  string `json:"api"`
	Min  int    `json:"min"`
	Max  int    `json:"max"`
	Art  string `json:"art"`
	Text string `json:"text"`
}

type register struct {
	Stand      string `json:"stand"`
	Kategorien []struct {
		ID   string `json:"id"`
		Name string `json:"name"`
		Text string `json:"text"`
	} `json:"kategorien"`
	Spiele []registerSpiel `json:"spiele"`
}

// registerLesen holt das JSON aus der JS-Datei: window.TGMultiplayer = { … };
func registerLesen(t *testing.T) register {
	t.Helper()
	roh, err := os.ReadFile(filepath.Join("..", "multiplayer-register.js"))
	if err != nil {
		t.Fatalf("Spieleverwaltung nicht lesbar: %v", err)
	}
	text := string(roh)
	i := strings.Index(text, "window.TGMultiplayer")
	if i < 0 {
		t.Fatal("window.TGMultiplayer fehlt in der Spieleverwaltung")
	}
	text = text[i:]
	text = text[strings.Index(text, "{"):]
	text = strings.TrimSpace(text)
	text = strings.TrimSuffix(text, ";")
	text = strings.TrimSpace(text)
	var r register
	if err := json.Unmarshal([]byte(text), &r); err != nil {
		t.Fatalf("Spieleverwaltung ist kein gültiges JSON: %v", err)
	}
	return r
}

func TestSpieleverwaltungPasstZuGo(t *testing.T) {
	r := registerLesen(t)
	if r.Stand == "" {
		t.Error("Stand fehlt")
	}
	if len(r.Kategorien) != 4 {
		t.Errorf("%d Kategorien, erwartet 4 (Würfel, Karten, Brett, Weitere)", len(r.Kategorien))
	}
	katOK := map[string]bool{}
	for _, k := range r.Kategorien {
		katOK[k.ID] = true
		if k.Name == "" || k.Text == "" {
			t.Errorf("Kategorie %q ohne Namen oder Text", k.ID)
		}
	}
	if len(r.Spiele) != len(spielApi) {
		t.Errorf("%d Spiele in der Verwaltung, %d in spielApi", len(r.Spiele), len(spielApi))
	}

	gesehen := map[string]bool{}
	proKat := map[string]int{}
	for _, s := range r.Spiele {
		if gesehen[s.ID] {
			t.Errorf("%s steht doppelt in der Spieleverwaltung", s.ID)
		}
		gesehen[s.ID] = true
		proKat[s.Kat]++

		api, ok := spielApi[s.ID]
		if !ok {
			t.Errorf("%s fehlt in spielApi (angebot.go)", s.ID)
			continue
		}
		if api != s.API {
			t.Errorf("%s: api %q in der Verwaltung, %q in spielApi", s.ID, s.API, api)
		}
		if name := spielAnzeige[s.ID]; name != s.Name {
			t.Errorf("%s: Name %q in der Verwaltung, %q im Chat", s.ID, s.Name, name)
		}
		art := "einladung"
		if gemeinsam[s.ID] {
			art = "gemeinsam"
		} else if tischspiel[s.ID] {
			art = "tisch"
		}
		if art != s.Art {
			t.Errorf("%s: art %q in der Verwaltung, %q im Server", s.ID, s.Art, art)
		}
		if s.Min < 1 || s.Max < s.Min {
			t.Errorf("%s: Spielerzahl %d–%d ist unsinnig", s.ID, s.Min, s.Max)
		}
		if !katOK[s.Kat] {
			t.Errorf("%s: unbekannte Kategorie %q", s.ID, s.Kat)
		}
		if len(s.Text) < 20 {
			t.Errorf("%s: Beschreibung zu kurz (%q)", s.ID, s.Text)
		}
		if !strings.HasPrefix(s.Pfad, "/spiele/") {
			t.Errorf("%s: Pfad %q liegt nicht unter /spiele/", s.ID, s.Pfad)
		}

		// Startseite muss es geben und sie muss den Endpunkt kennen.
		seite := filepath.Join("..", strings.TrimPrefix(s.Pfad, "/spiele/"))
		roh, err := os.ReadFile(seite)
		if err != nil {
			t.Errorf("%s: Startseite fehlt (%v)", s.ID, err)
			continue
		}
		// Manche Seiten holen ihre Anbindung aus einem gemeinsamen Skript
		// (die 18 Würfelspiele teilen sich online.js). Dann zählt, was die
		// Seite tatsächlich lädt.
		seiteText := string(roh)
		if strings.Contains(seiteText, "online.js") {
			if zusatz, err := os.ReadFile(filepath.Join(filepath.Dir(seite), "online.js")); err == nil {
				seiteText += string(zusatz)
			}
		}
		// Pig spricht den Endpunkt nicht selbst an: Der Connector holt den
		// Stand über /api/pig und schiebt ihn über window.Pick hinein.
		if s.ID == "pig" && strings.Contains(seiteText, "window.Pick") {
			continue
		}
		if s.ID != "malen" && !strings.Contains(seiteText, s.API) {
			t.Errorf("%s: Startseite spricht den Endpunkt /api/%s nicht an", s.ID, s.API)
		}
	}

	for id := range spielApi {
		if !gesehen[id] {
			t.Errorf("%s kennt der Server, die Spieleverwaltung nicht", id)
		}
	}
	for id := range spielAnzeige {
		if _, ok := spielApi[id]; !ok {
			t.Errorf("%s steht in spielAnzeige, aber nicht in spielApi", id)
		}
	}
	for id := range tischspiel {
		if !gesehen[id] {
			t.Errorf("%s ist Tischspiel, fehlt aber in der Spieleverwaltung", id)
		}
	}
	for id := range gemeinsam {
		if !gesehen[id] {
			t.Errorf("%s ist gemeinsame Fläche, fehlt aber in der Spieleverwaltung", id)
		}
	}

	// Jede Kategorie braucht Spiele – sonst wäre ein Reiter im Connector leer.
	for _, k := range r.Kategorien {
		if proKat[k.ID] == 0 {
			t.Errorf("Kategorie %q ist leer", k.ID)
		}
	}
}

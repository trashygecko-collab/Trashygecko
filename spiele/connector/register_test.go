package main

// Prüft die zentrale Spieleverwaltung (spiele/multiplayer-register.js) gegen
// die Go-Seite. Damit kann keine zweite Spieleliste mehr auseinanderlaufen:
// jedes Spiel im Connector steht dort mit Kategorie, Spielerzahl, Startseite
// und Beschreibung, und umgekehrt kennt Go kein Spiel, das dort fehlt.

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// registerLesen liest die zentrale Spieleliste über die gemeinsame
// Einlesegrundlage (spielregister_lesen.go) und beendet den Test bei Fehlern.
func registerLesen(t *testing.T) Register {
	t.Helper()
	roh, err := os.ReadFile(filepath.Join("..", "multiplayer-register.js"))
	if err != nil {
		t.Fatalf("Spieleverwaltung nicht lesbar: %v", err)
	}
	r, err := registerEinlesen(string(roh))
	if err != nil {
		t.Fatalf("Spieleverwaltung ungültig: %v", err)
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
	if liste, err := vertraege(); err == nil && len(r.Spiele) != len(liste) {
		t.Errorf("%d Spiele in der Verwaltung, %d im Vertrag", len(r.Spiele), len(liste))
	}

	gesehen := map[string]bool{}
	proKat := map[string]int{}
	for _, s := range r.Spiele {
		if gesehen[s.ID] {
			t.Errorf("%s steht doppelt in der Spieleverwaltung", s.ID)
		}
		gesehen[s.ID] = true
		proKat[s.Kat]++

		v, ok := vertragFuer(s.ID)
		if !ok {
			t.Errorf("%s fehlt im Spielvertrag", s.ID)
			continue
		}
		if v.API != s.API {
			t.Errorf("%s: api %q in der Verwaltung, %q im Vertrag", s.ID, s.API, v.API)
		}
		if v.Name != s.Name {
			t.Errorf("%s: Name %q in der Verwaltung, %q im Vertrag", s.ID, s.Name, v.Name)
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
		if s.ID == "geckoclever" && strings.Contains(seiteText, "clever.js") {
			js, err := os.ReadFile(filepath.Join(filepath.Dir(seite), "clever.js"))
			if err != nil || !strings.Contains(string(js), "window.GeckoClever") {
				t.Error("Gecko Clever: Schnittstelle fehlt")
			}
			continue
		}
		if s.ID == "pig" && strings.Contains(seiteText, "window.Pick") {
			continue
		}
		if s.ID != "malen" && !strings.Contains(seiteText, s.API) {
			t.Errorf("%s: Startseite spricht den Endpunkt /api/%s nicht an", s.ID, s.API)
		}
	}

	// Jede Kennung im Vertrag muss auch in der Verwaltung stehen.
	for _, v := range mussVertraege(t) {
		if !gesehen[v.ID] {
			t.Errorf("%s kennt der Server, die Spieleverwaltung nicht", v.ID)
		}
	}

	// Jede Kategorie braucht Spiele – sonst wäre ein Reiter im Connector leer.
	for _, k := range r.Kategorien {
		if proKat[k.ID] == 0 {
			t.Errorf("Kategorie %q ist leer", k.ID)
		}
	}
}

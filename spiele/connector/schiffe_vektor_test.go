package main

// Prüft die Schiffe-Regeln des Servers gegen spiele/brettspiele/schiffe/schiffe-vektor.json.
// Dieselben Fälle prüft arbeit/schiffe_regeln_pruefen.js am Regelmodul der Seite.

import (
	"encoding/json"
	"os"
	"reflect"
	"testing"
)

type schiffeVektorSchiff struct {
	X          int  `json:"x"`
	Y          int  `json:"y"`
	Laenge     int  `json:"laenge"`
	Waagerecht bool `json:"waagerecht"`
	Treffer    int  `json:"treffer"`
	Versenkt   bool `json:"versenkt"`
}

type schiffeVektorZellen struct {
	Laenge     int      `json:"laenge"`
	X          int      `json:"x"`
	Y          int      `json:"y"`
	Waagerecht bool     `json:"waagerecht"`
	Erwartet   [][2]int `json:"erwartet"`
}

type schiffeVektorSetzen struct {
	Titel    string                `json:"titel"`
	Schiffe  []schiffeVektorSchiff `json:"schiffe"`
	Erwartet struct {
		Fehler string  `json:"fehler"`
		Feld   [][]int `json:"feld"`
	} `json:"erwartet"`
}

type schiffeVektorSchuss struct {
	Titel    string                `json:"titel"`
	Schiffe  []schiffeVektorSchiff `json:"schiffe"`
	Beschuss [][]int               `json:"beschuss"`
	X        int                   `json:"x"`
	Y        int                   `json:"y"`
	Erwartet struct {
		Art      string  `json:"art"`
		Beschuss [][]int `json:"beschuss"`
		Schiffe  []struct {
			Treffer  int  `json:"treffer"`
			Versenkt bool `json:"versenkt"`
		} `json:"schiffe"`
	} `json:"erwartet"`
}

type schiffeVektor struct {
	Zellen       []schiffeVektorZellen `json:"zellen"`
	Setzen       []schiffeVektorSetzen `json:"setzen"`
	Schuss       []schiffeVektorSchuss `json:"schuss"`
	AlleVersenkt []struct {
		Schiffe  []schiffeVektorSchiff `json:"schiffe"`
		Erwartet bool                  `json:"erwartet"`
	} `json:"alleVersenkt"`
}

func schiffeVektorSchiffe(liste []schiffeVektorSchiff) []SchiffeSchiff {
	out := make([]SchiffeSchiff, len(liste))
	for i, s := range liste {
		out[i] = SchiffeSchiff{X: s.X, Y: s.Y, Laenge: s.Laenge, Waagerecht: s.Waagerecht,
			Treffer: s.Treffer, Versenkt: s.Versenkt}
	}
	return out
}

func schiffeVektorSpiel() *SchiffeGame {
	return &SchiffeGame{Status: "spiel", Spieler: []SchiffeSpieler{
		schiffeNeuerSpieler("a", "Anna"),
		schiffeNeuerSpieler("b", "Bert"),
	}}
}

func TestSchiffeVektorStimmt(t *testing.T) {
	daten, err := os.ReadFile("../brettspiele/schiffe/schiffe-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v schiffeVektor
	if err := json.Unmarshal(daten, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}

	for i, f := range v.Zellen {
		got := schiffeZellen(SchiffeSchiff{X: f.X, Y: f.Y, Laenge: f.Laenge, Waagerecht: f.Waagerecht})
		if !reflect.DeepEqual(got, f.Erwartet) {
			t.Errorf("zellen[%d]: %v, erwartet %v", i, got, f.Erwartet)
		}
	}

	for i, f := range v.Setzen {
		g := schiffeVektorSpiel()
		fehler := schiffeSetzen(g, 0, schiffeVektorSchiffe(f.Schiffe))
		if fehler != f.Erwartet.Fehler {
			t.Errorf("setzen[%d] %s: Fehler %q, erwartet %q", i, f.Titel, fehler, f.Erwartet.Fehler)
			continue
		}
		if f.Erwartet.Fehler == "" && !reflect.DeepEqual(g.Spieler[0].Feld, f.Erwartet.Feld) {
			t.Errorf("setzen[%d] %s: Feld stimmt nicht", i, f.Titel)
		}
	}

	for i, f := range v.Schuss {
		g := schiffeVektorSpiel()
		if fehler := schiffeSetzen(g, 1, schiffeVektorSchiffe(f.Schiffe)); fehler != "" {
			t.Fatalf("schuss[%d] %s: Flotte bauen: %s", i, f.Titel, fehler)
		}
		for j := range g.Spieler[1].Schiffe {
			g.Spieler[1].Schiffe[j].Treffer = f.Schiffe[j].Treffer
			g.Spieler[1].Schiffe[j].Versenkt = f.Schiffe[j].Versenkt
		}
		g.Spieler[1].Beschuss = f.Beschuss
		schiffeSchuss(g, 0, f.X, f.Y)
		// "schon" heißt: der Schuss wird nicht gewertet. Der Server weist ihn
		// vorher mit 409 ab, deshalb bleibt Art hier leer.
		erwarteteArt := f.Erwartet.Art
		if erwarteteArt == "schon" {
			erwarteteArt = ""
		}
		if g.Art != erwarteteArt {
			t.Errorf("schuss[%d] %s: Art %q, erwartet %q", i, f.Titel, g.Art, erwarteteArt)
		}
		if !reflect.DeepEqual(g.Spieler[1].Beschuss, f.Erwartet.Beschuss) {
			t.Errorf("schuss[%d] %s: Beschuss stimmt nicht", i, f.Titel)
		}
		for j, s := range f.Erwartet.Schiffe {
			got := g.Spieler[1].Schiffe[j]
			if got.Treffer != s.Treffer || got.Versenkt != s.Versenkt {
				t.Errorf("schuss[%d] %s: Schiff %d Treffer %d/%v, erwartet %d/%v", i, f.Titel, j, got.Treffer, got.Versenkt, s.Treffer, s.Versenkt)
			}
		}
	}

	for i, f := range v.AlleVersenkt {
		g := schiffeVektorSpiel()
		g.Spieler[1].Schiffe = schiffeVektorSchiffe(f.Schiffe)
		if got := schiffeVersenktAlle(g, 1); got != f.Erwartet {
			t.Errorf("alleVersenkt[%d]: %v, erwartet %v", i, got, f.Erwartet)
		}
	}
}

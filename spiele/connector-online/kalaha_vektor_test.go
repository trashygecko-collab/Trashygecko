package main

// Prüft die Kalaha-Regeln des Servers gegen
// spiele/brettspiele/kalaha/kalaha-vektor.json. Der Vektor entsteht aus dem
// Regelmodul der Seite (kalaha-regeln.js), damit Server und Anzeige dieselben
// Regeln haben. Die Proben für „gegenüber“, „naechste“ und „einsammeln“
// gelten nur für die Seite: der Server rechnet diese Schritte im Zug mit.

import (
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"testing"
)

type kalahaLager struct {
	Farbe string `json:"farbe"`
	Lager int    `json:"lager"`
}

type kalahaMulden struct {
	Farbe  string `json:"farbe"`
	Felder []int  `json:"felder"`
}

type kalahaSeite struct {
	Titel string `json:"titel"`
	Pits  []int  `json:"pits"`
	Rot   bool   `json:"rot"`
	Blau  bool   `json:"blau"`
}

type kalahaErwartet struct {
	Pits   []int  `json:"pits"`
	Dran   string `json:"dran"`
	Ende   bool   `json:"ende"`
	Sieger string `json:"sieger"`
}

type kalahaZug struct {
	Titel    string         `json:"titel"`
	Pits     []int          `json:"pits"`
	Farbe    string         `json:"farbe"`
	Mulde    int            `json:"mulde"`
	Erwartet kalahaErwartet `json:"erwartet"`
}

type kalahaVektor struct {
	Lager     []kalahaLager  `json:"lager"`
	Eigene    []kalahaMulden `json:"eigeneMulde"`
	SeiteLeer []kalahaSeite  `json:"seiteLeer"`
	Saeen     []kalahaZug    `json:"saeen"`
}

func kalahaVektorLesen(t *testing.T) kalahaVektor {
	t.Helper()
	pfad := filepath.Join("..", "brettspiele", "kalaha", "kalaha-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v kalahaVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor unlesbar: %v", err)
	}
	if len(v.Saeen) == 0 || len(v.SeiteLeer) == 0 {
		t.Fatal("Vektor ist leer")
	}
	return v
}

func TestKalahaVektorStimmt(t *testing.T) {
	v := kalahaVektorLesen(t)

	for _, fall := range v.Lager {
		if got := kalahaOwnStore(fall.Farbe); got != fall.Lager {
			t.Fatalf("Lager %s: Go %d, Vektor %d", fall.Farbe, got, fall.Lager)
		}
	}

	for _, fall := range v.Eigene {
		var felder []int
		for i := -1; i <= 13; i++ {
			if kalahaOwnPit(i, fall.Farbe) {
				felder = append(felder, i)
			}
		}
		if !slices.Equal(felder, fall.Felder) {
			t.Fatalf("Eigene Mulden %s: Go %v, Vektor %v", fall.Farbe, felder, fall.Felder)
		}
	}

	for _, fall := range v.SeiteLeer {
		if got := kalahaSideEmpty(fall.Pits, "red"); got != fall.Rot {
			t.Fatalf("Seite Rot %s: Go %v, Vektor %v", fall.Titel, got, fall.Rot)
		}
		if got := kalahaSideEmpty(fall.Pits, "blue"); got != fall.Blau {
			t.Fatalf("Seite Blau %s: Go %v, Vektor %v", fall.Titel, got, fall.Blau)
		}
	}

	for _, fall := range v.Saeen {
		g := &KalahaGame{
			Status:   "active",
			Current:  fall.Farbe,
			Pits:     slices.Clone(fall.Pits),
			RedName:  "Rot",
			BlueName: "Blau",
		}
		kalahaPlay(g, fall.Mulde)
		if !slices.Equal(g.Pits, fall.Erwartet.Pits) {
			t.Fatalf("Säen %s: Pits Go %v, Vektor %v", fall.Titel, g.Pits, fall.Erwartet.Pits)
		}
		if g.Current != fall.Erwartet.Dran {
			t.Fatalf("Säen %s: dran Go %q, Vektor %q", fall.Titel, g.Current, fall.Erwartet.Dran)
		}
		if fall.Erwartet.Ende {
			if g.Status != "finished" {
				t.Fatalf("Säen %s: Go läuft weiter (Status %q)", fall.Titel, g.Status)
			}
			if g.Winner != fall.Erwartet.Sieger {
				t.Fatalf("Säen %s: Sieger Go %q, Vektor %q", fall.Titel, g.Winner, fall.Erwartet.Sieger)
			}
		} else {
			if g.Status != "active" || g.Winner != "" {
				t.Fatalf("Säen %s: Go beendet die Partie (%s, %q)", fall.Titel, g.Status, g.Winner)
			}
		}
	}
}

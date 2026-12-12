package main

// Prüft Kartenwerte, Passen und Handpunkte des Servers gegen den gemeinsamen
// Prüfvektor (../kartenspiele/uno/uno-vektor.json). Die Regel der Seite steht
// in uno-regeln.js; weil die Hände bis zur Auswertung geheim sind, bleibt der
// Server der Schiedsrichter.

import (
	"encoding/json"
	"os"
	"testing"
)

type unoVKarte struct {
	Farbe string `json:"farbe"`
	Wert  string `json:"wert"`
	Punkt int    `json:"punkt"`
}

type unoVPass struct {
	Name  string     `json:"name"`
	Oben  *unoVKarte `json:"oben"`
	Farbe string     `json:"farbe"`
	Karte *unoVKarte `json:"karte"`
	Passt bool       `json:"passt"`
}

type unoVHand struct {
	Hand   []unoVKarte `json:"hand"`
	Punkte int         `json:"punkte"`
}

type unoVektor struct {
	Hinweis string      `json:"hinweis"`
	Ziel    int         `json:"ziel"`
	Karten  []unoVKarte `json:"karten"`
	Passt   []unoVPass  `json:"passt"`
	Haende  []unoVHand  `json:"haende"`
}

func unoKarte(k *unoVKarte) UnoCard {
	if k == nil {
		return UnoCard{}
	}
	return UnoCard{Color: k.Farbe, Value: k.Wert}
}

func TestUnoVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../kartenspiele/uno/uno-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v unoVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if v.Ziel != unoZiel {
		t.Fatalf("Vektor-Ziel %d, Server %d", v.Ziel, unoZiel)
	}
	if len(v.Karten) != 18 {
		t.Fatalf("%d Karten, erwartet 18", len(v.Karten))
	}
	for _, k := range v.Karten {
		if got := unoKartenWert(unoKarte(&k)); got != k.Punkt {
			t.Fatalf("Karte %s/%s: %d statt %d", k.Farbe, k.Wert, got, k.Punkt)
		}
	}
	if len(v.Passt) != 8 {
		t.Fatalf("%d Pass-Fälle, erwartet 8", len(v.Passt))
	}
	for _, f := range v.Passt {
		g := &UnoGame{ActiveColor: f.Farbe}
		if f.Oben != nil {
			top := unoKarte(f.Oben)
			g.Top = &top
		}
		if got := unoPlayable(g, unoKarte(f.Karte)); got != f.Passt {
			t.Fatalf("%s: %v statt %v", f.Name, got, f.Passt)
		}
	}
	if len(v.Haende) != 4 {
		t.Fatalf("%d Hände, erwartet 4", len(v.Haende))
	}
	for _, h := range v.Haende {
		hand := make([]UnoCard, 0, len(h.Hand))
		for _, k := range h.Hand {
			hand = append(hand, unoKarte(&k))
		}
		if got := unoHandWert(hand); got != h.Punkte {
			t.Fatalf("Hand %v: %d statt %d", h.Hand, got, h.Punkte)
		}
	}
}

package main

// Prüft Ränge und Handwerte des Servers gegen den gemeinsamen Prüfvektor
// (../kartenspiele/poker/poker-vektor.json). Die Rechenregel der Seite steht
// in poker-regeln.js; weil die Hände bis zum Showdown geheim sind, bleibt der
// Server der Schiedsrichter.

import (
	"encoding/json"
	"os"
	"testing"
)

type pokerVektorKarte struct {
	Karte string `json:"karte"`
	Rang  int    `json:"rang"`
}

type pokerVektorHand struct {
	Name      string   `json:"name"`
	Karten    []string `json:"karten"`
	Kategorie int      `json:"kategorie"`
	Folge     []int    `json:"folge"`
}

type pokerVektor struct {
	Hinweis string             `json:"hinweis"`
	Raenge  []pokerVektorKarte `json:"raenge"`
	Wert5   []pokerVektorHand  `json:"wert5"`
	Best    []pokerVektorHand  `json:"best"`
}

// pokerZerlegen liest Kategorie und Stichwerte aus der gepackten Zahl.
func pokerZerlegen(wert int64) (int, []int) {
	folge := make([]int, 5)
	for i := 0; i < 5; i++ {
		folge[i] = int((wert >> uint(16-4*i)) & 15)
	}
	return int(wert >> 20), folge
}

func pokerVergleich(t *testing.T, art string, f pokerVektorHand, wert int64) {
	t.Helper()
	kat, folge := pokerZerlegen(wert)
	if kat != f.Kategorie {
		t.Fatalf("%s %q %v: Kategorie %d statt %d", art, f.Name, f.Karten, kat, f.Kategorie)
	}
	for i := range f.Folge {
		if folge[i] != f.Folge[i] {
			t.Fatalf("%s %q %v: Stichwerte %v statt %v", art, f.Name, f.Karten, folge, f.Folge)
		}
	}
}

func TestPokerVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../kartenspiele/poker/poker-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v pokerVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if len(v.Raenge) != 13 {
		t.Fatalf("%d Ränge, erwartet 13", len(v.Raenge))
	}
	for _, r := range v.Raenge {
		if got := pokerRang(r.Karte); got != r.Rang {
			t.Fatalf("Rang %s: %d statt %d", r.Karte, got, r.Rang)
		}
	}
	if len(v.Wert5) != 12 {
		t.Fatalf("%d Fünf-Karten-Fälle, erwartet 12", len(v.Wert5))
	}
	for _, f := range v.Wert5 {
		pokerVergleich(t, "wert5", f, pokerWert5(f.Karten))
	}
	if len(v.Best) != 6 {
		t.Fatalf("%d Best-Fälle, erwartet 6", len(v.Best))
	}
	for _, f := range v.Best {
		pokerVergleich(t, "best", f, pokerBest(f.Karten))
	}
}

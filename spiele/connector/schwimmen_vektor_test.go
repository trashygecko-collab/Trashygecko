package main

// Prüft Kartenwerte, Handpunkte, Feuer und Text des Servers gegen den
// gemeinsamen Prüfvektor (../kartenspiele/schwimmen/schwimmen-vektor.json).
// Die Rechenregel der Seite steht in schwimmen-regeln.js; weil die Hände bis
// zur Auswertung geheim sind, bleibt der Server der Schiedsrichter.

import (
	"encoding/json"
	"fmt"
	"os"
	"testing"
)

type swKarte struct {
	Suit   string `json:"suit"`
	Value  string `json:"value"`
	Punkte int    `json:"punkte"`
}

type swHand struct {
	Hand   []SwimmCardRef `json:"hand"`
	Punkte float64        `json:"punkte"`
}

type SwimmCardRef struct {
	Suit  string `json:"suit"`
	Value string `json:"value"`
}

type swFeuer struct {
	Hand  []SwimmCardRef `json:"hand"`
	Feuer bool           `json:"feuer"`
}

type swText struct {
	Punkte float64 `json:"punkte"`
	Text   string  `json:"text"`
}

type swVektor struct {
	Hinweis    string    `json:"hinweis"`
	Ziel       int       `json:"ziel"`
	Suits      []string  `json:"suits"`
	Karten     []swKarte `json:"karten"`
	Haende     []swHand  `json:"haende"`
	Feuer      []swFeuer `json:"feuer"`
	Texte      []swText  `json:"texte"`
	Niedrigste []struct {
		Punkte []float64 `json:"punkte"`
		Min    float64   `json:"min"`
	} `json:"niedrigste"`
}

func swKarten(refs []SwimmCardRef) []SchwimmCard {
	out := make([]SchwimmCard, 0, len(refs))
	for _, r := range refs {
		out = append(out, SchwimmCard{Suit: r.Suit, Value: r.Value})
	}
	return out
}

func TestSchwimmenVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../kartenspiele/schwimmen/schwimmen-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v swVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if v.Ziel != schwimmZiel {
		t.Fatalf("Vektor-Ziel %d, Server %d", v.Ziel, schwimmZiel)
	}
	if fmt.Sprint(v.Suits) != fmt.Sprint(schwimmSuits) {
		t.Fatalf("Farben %v, Server %v", v.Suits, schwimmSuits)
	}
	if len(v.Karten) != 32 {
		t.Fatalf("%d Karten, erwartet 32", len(v.Karten))
	}
	for _, k := range v.Karten {
		if got := schwimmCardPoints(SchwimmCard{Suit: k.Suit, Value: k.Value}); got != k.Punkte {
			t.Fatalf("Karte %s%s: %d statt %d", k.Suit, k.Value, got, k.Punkte)
		}
	}
	for _, h := range v.Haende {
		if got := schwimmPoints(swKarten(h.Hand)); got != h.Punkte {
			t.Fatalf("Hand %v: %v statt %v", h.Hand, got, h.Punkte)
		}
	}
	for _, f := range v.Feuer {
		if got := schwimmIsFeuer(swKarten(f.Hand)); got != f.Feuer {
			t.Fatalf("Feuer %v: %v statt %v", f.Hand, got, f.Feuer)
		}
	}
	for _, x := range v.Texte {
		if got := schwimmScoreText(x.Punkte); got != x.Text {
			t.Fatalf("Text %v: %q statt %q", x.Punkte, got, x.Text)
		}
	}
	if len(v.Niedrigste) != 5 {
		t.Fatalf("%d Niedrigste-Fälle, erwartet 5", len(v.Niedrigste))
	}
	for _, n := range v.Niedrigste {
		if got := schwimmNiedrigste(n.Punkte); got != n.Min {
			t.Fatalf("Niedrigste %v: %v statt %v", n.Punkte, got, n.Min)
		}
	}
}

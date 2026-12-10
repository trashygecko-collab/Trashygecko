package main

// Prüft die Prüfregeln des Servers gegen den gemeinsamen Prüfvektor
// (../kartenspiele/maumau/maumau-vektor.json). Die Regel der Seite steht in
// maumau-regeln.js; weil die Hände bis zum Ausspielen geheim sind, bleibt der
// Server der Schiedsrichter.

import (
	"encoding/json"
	"os"
	"testing"
)

type mmKarte struct {
	Suit  string `json:"suit"`
	Value string `json:"value"`
}

type mmSpielbar struct {
	Name     string   `json:"name"`
	Oben     *mmKarte `json:"oben"`
	Wunsch   string   `json:"wunsch"`
	Karte    *mmKarte `json:"karte"`
	Spielbar bool     `json:"spielbar"`
}

type mmStart struct {
	Wert    string `json:"wert"`
	Erlaubt bool   `json:"erlaubt"`
}

type mmEffekt struct {
	Wert         string `json:"wert"`
	Zieht        int    `json:"zieht"`
	Ueberspringt bool   `json:"ueberspringt"`
}

type mmVektor struct {
	Hinweis     string       `json:"hinweis"`
	Spielbar    []mmSpielbar `json:"spielbar"`
	Startkarten []mmStart    `json:"startkarten"`
	Effekte     []mmEffekt   `json:"effekte"`
}

func TestMauMauVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../kartenspiele/maumau/maumau-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v mmVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if len(v.Spielbar) != 9 {
		t.Fatalf("%d Spielbar-Fälle, erwartet 9", len(v.Spielbar))
	}
	for _, f := range v.Spielbar {
		g := &MauMauGame{Wished: f.Wunsch}
		if f.Oben != nil {
			g.Top = &MauCard{Suit: f.Oben.Suit, Value: f.Oben.Value}
		}
		karte := MauCard{}
		if f.Karte != nil {
			karte = MauCard{Suit: f.Karte.Suit, Value: f.Karte.Value}
		}
		if got := maumauPlayable(g, karte); got != f.Spielbar {
			t.Fatalf("%s: %v statt %v", f.Name, got, f.Spielbar)
		}
	}
	if len(v.Startkarten) != 8 {
		t.Fatalf("%d Startkarten, erwartet 8", len(v.Startkarten))
	}
	for _, s := range v.Startkarten {
		if got := maumauStartkarte(s.Wert); got != s.Erlaubt {
			t.Fatalf("Startkarte %s: %v statt %v", s.Wert, got, s.Erlaubt)
		}
	}
	if len(v.Effekte) != 8 {
		t.Fatalf("%d Effekte, erwartet 8", len(v.Effekte))
	}
	for _, e := range v.Effekte {
		if got := maumauZiehtKarten(e.Wert); got != e.Zieht {
			t.Fatalf("Ziehen bei %s: %d statt %d", e.Wert, got, e.Zieht)
		}
		if got := maumauUeberspringt(e.Wert); got != e.Ueberspringt {
			t.Fatalf("Aussetzen bei %s: %v statt %v", e.Wert, got, e.Ueberspringt)
		}
	}
}

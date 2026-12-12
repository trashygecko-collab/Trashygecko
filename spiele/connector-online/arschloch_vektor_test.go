package main

// Prüft Werte, erlaubte Karten, Kartentausch und Rangnamen des Servers gegen
// den gemeinsamen Prüfvektor (../kartenspiele/arschloch/arschloch-vektor.json).
// Die Regel der Seite steht in arschloch-regeln.js; weil die Hände geheim
// sind, bleibt der Server der Schiedsrichter.

import (
	"encoding/json"
	"os"
	"testing"
)

type arschVPaar struct {
	Oben   int `json:"oben"`
	Unter  int `json:"unten"`
	Anzahl int `json:"anzahl"`
}

type arschVTausch struct {
	Spieler int          `json:"spieler"`
	Paare   []arschVPaar `json:"paare"`
}

type arschVFall struct {
	Name string `json:"name"`
	Hand []struct {
		R int `json:"r"`
	} `json:"hand"`
	Need      int   `json:"need"`
	TrickRang int   `json:"trickRang"`
	Indizes   []int `json:"indizes"`
}

type arschVStich struct {
	Name      string `json:"name"`
	Anzahl    int    `json:"anzahl"`
	Rang      int    `json:"rang"`
	Need      int    `json:"need"`
	TrickRang int    `json:"trickRang"`
	Fehler    string `json:"fehler"`
}

type arschVRang struct {
	Rang    int    `json:"rang"`
	Spieler int    `json:"spieler"`
	Name    string `json:"name"`
}

type arschVektor struct {
	Hinweis  string          `json:"hinweis"`
	Werte    [][]interface{} `json:"werte"`
	MaxStich int             `json:"maxStich"`
	Erlaubt  []arschVFall    `json:"erlaubt"`
	Stich    []arschVStich   `json:"stich"`
	Tausch   []arschVTausch  `json:"tausch"`
	Raenge   []arschVRang    `json:"raenge"`
}

func TestArschlochVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../kartenspiele/arschloch/arschloch-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v arschVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if v.MaxStich != arschMaxTrick {
		t.Fatalf("Vektor-Obergrenze %d, Server %d", v.MaxStich, arschMaxTrick)
	}
	if len(v.Werte) != len(arschValues) {
		t.Fatalf("%d Werte im Vektor, Server %d", len(v.Werte), len(arschValues))
	}
	for i, w := range v.Werte {
		if arschValues[i].Value != w[0] || arschValues[i].Rank != int(w[1].(float64)) {
			t.Fatalf("Wert %d: Vektor %v, Server %s/%d", i, w, arschValues[i].Value, arschValues[i].Rank)
		}
	}
	if len(v.Erlaubt) != 6 {
		t.Fatalf("%d Erlaubt-Fälle, erwartet 6", len(v.Erlaubt))
	}
	for _, f := range v.Erlaubt {
		hand := make([]ArschCard, 0, len(f.Hand))
		for _, k := range f.Hand {
			hand = append(hand, ArschCard{Rank: k.R})
		}
		got := arschErlaubt(hand, f.Need, f.TrickRang)
		if len(got) != len(f.Indizes) {
			t.Fatalf("%s: %v statt %v", f.Name, got, f.Indizes)
		}
		for i := range got {
			if got[i] != f.Indizes[i] {
				t.Fatalf("%s: %v statt %v", f.Name, got, f.Indizes)
			}
		}
	}
	if len(v.Stich) != 7 {
		t.Fatalf("%d Stich-Fälle, erwartet 7", len(v.Stich))
	}
	for _, f := range v.Stich {
		if got := arschStichFehler(f.Anzahl, f.Rang, f.Need, f.TrickRang); got != f.Fehler {
			t.Fatalf("%s: %q statt %q", f.Name, got, f.Fehler)
		}
	}
	if len(v.Tausch) != 4 {
		t.Fatalf("%d Tausch-Fälle, erwartet 4", len(v.Tausch))
	}
	for _, f := range v.Tausch {
		got := arschTauschPaare(f.Spieler)
		if len(got) != len(f.Paare) {
			t.Fatalf("%d Spieler: %d Paare statt %d", f.Spieler, len(got), len(f.Paare))
		}
		for i := range got {
			if got[i].Oben != f.Paare[i].Oben || got[i].Unter != f.Paare[i].Unter || got[i].Anzahl != f.Paare[i].Anzahl {
				t.Fatalf("%d Spieler, Paar %d: %+v statt %+v", f.Spieler, i, got[i], f.Paare[i])
			}
		}
	}
	if len(v.Raenge) != 8 {
		t.Fatalf("%d Rang-Fälle, erwartet 8", len(v.Raenge))
	}
	for _, f := range v.Raenge {
		if got := arschRankName(f.Rang, f.Spieler); got != f.Name {
			t.Fatalf("Rang %d bei %d Spielern: %q statt %q", f.Rang, f.Spieler, got, f.Name)
		}
	}
}

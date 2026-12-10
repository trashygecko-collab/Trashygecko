package main

// Prüft die Rundenwertung des Servers (skyjoRundenWerte) gegen den
// gemeinsamen Prüfvektor (../kartenspiele/skyjo/skyjo-vektor.json). Die
// Rechenregel steht für die Anzeige in skyjo-regeln.js.

import (
	"encoding/json"
	"os"
	"testing"
)

type skyjoVektorFall struct {
	Haende   [][]*int `json:"haende"`
	Finisher int      `json:"finisher"`
	Werte    []int    `json:"werte"`
}

type skyjoVektorDatei struct {
	Hinweis string            `json:"hinweis"`
	Ziel    int               `json:"ziel"`
	Faelle  []skyjoVektorFall `json:"faelle"`
}

func TestSkyjoVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../kartenspiele/skyjo/skyjo-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v skyjoVektorDatei
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if len(v.Faelle) != 12 {
		t.Fatalf("%d Fälle, erwartet 12", len(v.Faelle))
	}
	if v.Ziel != skyjoZiel {
		t.Fatalf("Vektor-Ziel %d, Server-Ziel %d", v.Ziel, skyjoZiel)
	}
	for i, f := range v.Faelle {
		g := &SkyjoGame{Finisher: f.Finisher}
		for s, h := range f.Haende {
			p := SkyjoSpieler{ID: "p" + string(rune('a'+s)), Name: "P" + string(rune('A'+s))}
			for _, w := range h {
				k := SkyjoKarte{}
				if w == nil {
					k.Weg = true
				} else {
					k.Wert = *w
					k.Offen = true
				}
				p.Karten = append(p.Karten, k)
			}
			g.Spieler = append(g.Spieler, p)
		}
		werte := skyjoRundenWerte(g)
		if len(werte) != len(f.Werte) {
			t.Fatalf("Fall %d: %d Werte, Vektor %d", i, len(werte), len(f.Werte))
		}
		for s := range f.Werte {
			if werte[s] != f.Werte[s] {
				t.Fatalf("Fall %d Finisher %d: Werte %v, Vektor %v", i, f.Finisher, werte, f.Werte)
			}
		}
	}
}

package main

// Prüft die zwei Wertungsfälle, die der Server selbst rechnet, gegen den
// gemeinsamen Prüfvektor (../wuerfelspiele/chicago/chicago-vektor.json).
// Die Regel steht in chicago-regeln.js; hier steht nur die Ausnahme.

import (
	"encoding/json"
	"os"
	"testing"
)

type chVektorWurf struct {
	Wuerfel []int `json:"wuerfel"`
	Wert    int   `json:"wert"`
	Chic    bool  `json:"chic"`
}

type chVektorDrehen struct {
	Vorher  []int `json:"vorher"`
	Nachher []int `json:"nachher"`
}

type chVektorDatei struct {
	Hinweis string           `json:"hinweis"`
	Wuerfe  []chVektorWurf   `json:"wuerfe"`
	Drehen  []chVektorDrehen `json:"drehen"`
}

const chVektorPfad = "../wuerfelspiele/chicago/chicago-vektor.json"

func TestChicagoVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile(chVektorPfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v chVektorDatei
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if len(v.Wuerfe) != 14 || len(v.Drehen) != 7 {
		t.Fatalf("Vektor: %d Würfe, %d Dreh-Fälle, erwartet 14 und 7", len(v.Wuerfe), len(v.Drehen))
	}
	for i, f := range v.Wuerfe {
		if got := chAutoWert(f.Wuerfel); got != f.Wert {
			t.Fatalf("Fall %d %v: Wert %d, Vektor %d", i, f.Wuerfel, got, f.Wert)
		}
		if got := chIstChic(f.Wuerfel); got != f.Chic {
			t.Fatalf("Fall %d %v: Chic %v, Vektor %v", i, f.Wuerfel, got, f.Chic)
		}
	}
	for i, f := range v.Drehen {
		g := &ChicagoGame{Wuerfel: append([]int(nil), f.Vorher...)}
		if !chDrehenSechser(g) {
			// Kein Drehen: der Vektor führt den Wurf dann leer.
			if len(f.Nachher) != 0 {
				t.Fatalf("Dreh-Fall %d %v: kein Drehen, Vektor %v", i, f.Vorher, f.Nachher)
			}
			continue
		}
		if len(g.Wuerfel) != len(f.Nachher) {
			t.Fatalf("Dreh-Fall %d %v: %v statt %v", i, f.Vorher, g.Wuerfel, f.Nachher)
		}
		for j := range f.Nachher {
			if g.Wuerfel[j] != f.Nachher[j] {
				t.Fatalf("Dreh-Fall %d %v: %v statt %v", i, f.Vorher, g.Wuerfel, f.Nachher)
			}
		}
	}
}

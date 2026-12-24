package main

// Prüft Kombinationen, Rangfolge, Gültigkeit und die nächste Ansage des
// Servers gegen den gemeinsamen Prüfvektor
// (../wuerfelspiele/maexchen/maexchen-vektor.json). Die Regel der Seite steht in
// maexchen-regeln.js; weil die Würfel bis zum Aufdecken geheim sind, bleibt
// der Server der Schiedsrichter.

import (
	"encoding/json"
	"os"
	"testing"
)

type mxVCombo struct {
	Hoch int `json:"hoch"`
	Tief int `json:"tief"`
	Rang int `json:"rang"`
}

type mxVGueltig struct {
	Hoch    int  `json:"hoch"`
	Tief    int  `json:"tief"`
	Gueltig bool `json:"gueltig"`
}

type mxVNaechste struct {
	Hoch     int    `json:"hoch"`
	Tief     int    `json:"tief"`
	Naechste string `json:"naechste"`
}

type mxVHoeher struct {
	Name   string    `json:"name"`
	Neu    mxVCombo  `json:"neu"`
	Alt    *mxVCombo `json:"alt"`
	Hoeher bool      `json:"hoeher"`
}

type mxVComboPaar struct {
	A    int `json:"a"`
	B    int `json:"b"`
	Hoch int `json:"hoch"`
	Tief int `json:"tief"`
}

type mxVektor struct {
	Hinweis     string         `json:"hinweis"`
	StartEuro   int            `json:"startEuro"`
	Combos      []mxVCombo     `json:"combos"`
	Reihenfolge []string       `json:"reihenfolge"`
	Gueltig     []mxVGueltig   `json:"gueltig"`
	Naechste    []mxVNaechste  `json:"naechste"`
	Combo       []mxVComboPaar `json:"combo"`
	Hoeher      []mxVHoeher    `json:"hoeher"`
}

func TestMaexchenVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../wuerfelspiele/maexchen/maexchen-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v mxVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if v.StartEuro != mxStartEuro {
		t.Fatalf("Vektor-Start %d, Server %d", v.StartEuro, mxStartEuro)
	}
	if len(v.Combos) != 21 {
		t.Fatalf("%d Kombinationen, erwartet 21", len(v.Combos))
	}
	for _, c := range v.Combos {
		if got := mxRang(MXCombo{Hoch: c.Hoch, Tief: c.Tief}); got != c.Rang {
			t.Fatalf("%d-%d: Rang %d statt %d", c.Hoch, c.Tief, got, c.Rang)
		}
	}
	if len(v.Reihenfolge) != 21 {
		t.Fatalf("%d Reihenfolge-Einträge, erwartet 21", len(v.Reihenfolge))
	}
	alle := mxAlleCombos()
	for i, want := range v.Reihenfolge {
		if got := alle[i].String(); got != want {
			t.Fatalf("Platz %d: %s statt %s", i, got, want)
		}
	}
	if len(v.Gueltig) != 6 {
		t.Fatalf("%d Gültig-Fälle, erwartet 6", len(v.Gueltig))
	}
	for _, f := range v.Gueltig {
		if got := mxGueltig(MXCombo{Hoch: f.Hoch, Tief: f.Tief}); got != f.Gueltig {
			t.Fatalf("Gültig %d-%d: %v statt %v", f.Hoch, f.Tief, got, f.Gueltig)
		}
	}
	if len(v.Naechste) != 5 {
		t.Fatalf("%d Nächste-Fälle, erwartet 5", len(v.Naechste))
	}
	for _, f := range v.Naechste {
		got, ok := mxNaechsteCombo(MXCombo{Hoch: f.Hoch, Tief: f.Tief})
		if f.Naechste == "" {
			if ok {
				t.Fatalf("%d-%d: %s statt keiner Ansage", f.Hoch, f.Tief, got.String())
			}
			continue
		}
		if !ok || got.String() != f.Naechste {
			t.Fatalf("%d-%d: %q statt %q", f.Hoch, f.Tief, got.String(), f.Naechste)
		}
	}
	if len(v.Hoeher) != 5 {
		t.Fatalf("%d Höher-Fälle, erwartet 5", len(v.Hoeher))
	}
	for _, f := range v.Hoeher {
		neu := MXCombo{Hoch: f.Neu.Hoch, Tief: f.Neu.Tief}
		alt := MXCombo{}
		if f.Alt != nil {
			alt = MXCombo{Hoch: f.Alt.Hoch, Tief: f.Alt.Tief}
		}
		if got := mxHoeher(neu, alt); got != f.Hoeher {
			t.Fatalf("%s: %v statt %v", f.Name, got, f.Hoeher)
		}
	}
	if len(v.Combo) != 3 {
		t.Fatalf("%d Combo-Fälle, erwartet 3", len(v.Combo))
	}
	for _, f := range v.Combo {
		got := mxCombo(f.A, f.B)
		if got.Hoch != f.Hoch || got.Tief != f.Tief {
			t.Fatalf("%d/%d: %s statt %d-%d", f.A, f.B, got.String(), f.Hoch, f.Tief)
		}
	}
}

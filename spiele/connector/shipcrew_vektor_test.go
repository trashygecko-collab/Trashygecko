package main

// Prüft die Go-Reste der Wertung gegen den gemeinsamen Prüfvektor
// (../wuerfelspiele/shipcrew/shipcrew-vektor.json). Die Regel steht in
// shipcrew-regeln.js; hier steht nur die Ausnahme für den dritten Wurf und
// den Bot.

import (
	"encoding/json"
	"os"
	"testing"
)

type scVektorFall struct {
	Halten   []int `json:"halten"`
	Wuerfel  []int `json:"wuerfel"`
	Wert     int   `json:"wert"`
	Erwartet int   `json:"erwartet"`
}

type scVektorDatei struct {
	Hinweis string         `json:"hinweis"`
	Faelle  []scVektorFall `json:"faelle"`
}

const scVektorPfad = "../wuerfelspiele/shipcrew/shipcrew-vektor.json"

func TestShipCrewVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile(scVektorPfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v scVektorDatei
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if len(v.Faelle) != 14 {
		t.Fatalf("%d Fälle, erwartet 14", len(v.Faelle))
	}
	for i, f := range v.Faelle {
		p := &ScPlayer{Halten: append([]int{}, f.Halten...), Wuerfel: append([]int{}, f.Wuerfel...)}
		if got := scLadung(p); got != f.Wert {
			t.Fatalf("Fall %d: Ladung %d, Vektor %d", i, got, f.Wert)
		}
		if got := scErwartet(p); got != f.Erwartet {
			t.Fatalf("Fall %d: erwartet %d, Vektor %d", i, got, f.Erwartet)
		}
	}
}

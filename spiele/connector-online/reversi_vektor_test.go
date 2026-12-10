package main

// Prüft die Reversi-Regeln des Servers gegen spiele/brettspiele/reversi/reversi-vektor.json.
// Dieselben Fälle prüft arbeit/reversi_regeln_pruefen.js am Regelmodul der Seite.

import (
	"encoding/json"
	"os"
	"reflect"
	"testing"
)

type reversiVektor struct {
	Start [][]string `json:"start"`
	Flips []struct {
		Titel    string     `json:"titel"`
		Brett    [][]string `json:"brett"`
		R        int        `json:"r"`
		C        int        `json:"c"`
		Farbe    string     `json:"farbe"`
		Erwartet [][2]int   `json:"erwartet"`
	} `json:"flips"`
	HatZug []struct {
		Titel    string     `json:"titel"`
		Brett    [][]string `json:"brett"`
		Farbe    string     `json:"farbe"`
		Erwartet bool       `json:"erwartet"`
	} `json:"hatZug"`
	Anzahl []struct {
		Titel    string     `json:"titel"`
		Brett    [][]string `json:"brett"`
		Erwartet struct {
			B int `json:"B"`
			W int `json:"W"`
		} `json:"erwartet"`
	} `json:"anzahl"`
}

func reversiVektorStein(farbe string) int {
	if farbe == "B" {
		return 1
	}
	return -1
}

func reversiVektorBrett(z [][]string) [][]int {
	b := make([][]int, 8)
	for r := 0; r < 8; r++ {
		b[r] = make([]int, 8)
		for c := 0; c < 8; c++ {
			if z[r][c] != "" {
				b[r][c] = reversiVektorStein(z[r][c])
			}
		}
	}
	return b
}

func TestReversiVektorStimmt(t *testing.T) {
	daten, err := os.ReadFile("../brettspiele/reversi/reversi-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v reversiVektor
	if err := json.Unmarshal(daten, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}

	// Startstellung: dieselben vier Steine in der Mitte.
	frisch := reversiNewGame("a", "A", "b", "B", "x")
	start := make([][]string, 8)
	for r := 0; r < 8; r++ {
		start[r] = make([]string, 8)
		for c := 0; c < 8; c++ {
			switch frisch.Board[r][c] {
			case 1:
				start[r][c] = "B"
			case -1:
				start[r][c] = "W"
			}
		}
	}
	if !reflect.DeepEqual(start, v.Start) {
		t.Errorf("Startstellung weicht ab")
	}

	for i, f := range v.Flips {
		board := reversiVektorBrett(f.Brett)
		got := reversiFlips(board, f.R, f.C, reversiVektorStein(f.Farbe))
		if !reflect.DeepEqual(got, f.Erwartet) {
			t.Errorf("flips[%d] %s: %v, erwartet %v", i, f.Titel, got, f.Erwartet)
		}
	}

	for i, f := range v.HatZug {
		board := reversiVektorBrett(f.Brett)
		if got := reversiHasMove(board, reversiVektorStein(f.Farbe)); got != f.Erwartet {
			t.Errorf("hatZug[%d] %s: %v, erwartet %v", i, f.Titel, got, f.Erwartet)
		}
	}

	for i, f := range v.Anzahl {
		b, w := reversiCount(reversiVektorBrett(f.Brett))
		if b != f.Erwartet.B || w != f.Erwartet.W {
			t.Errorf("anzahl[%d] %s: %d/%d, erwartet %d/%d", i, f.Titel, b, w, f.Erwartet.B, f.Erwartet.W)
		}
	}
}

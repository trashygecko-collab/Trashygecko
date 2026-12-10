package main

// Prüft die Go-Regeln des Servers gegen spiele/brettspiele/go/go-vektor.json.
// Dieselben Fälle prüft arbeit/go_regeln_pruefen.js am Regelmodul der Seite.

import (
	"encoding/json"
	"math"
	"os"
	"reflect"
	"sort"
	"testing"
)

type goVektor struct {
	Komi float64    `json:"komi"`
	Leer [][]string `json:"leer"`
	Drin []struct {
		R        int  `json:"r"`
		C        int  `json:"c"`
		Erwartet bool `json:"erwartet"`
	} `json:"drin"`
	Schluessel []struct {
		Titel    string     `json:"titel"`
		Brett    [][]string `json:"brett"`
		Erwartet string     `json:"erwartet"`
	} `json:"schluessel"`
	Gruppe []struct {
		Titel    string     `json:"titel"`
		Brett    [][]string `json:"brett"`
		R        int        `json:"r"`
		C        int        `json:"c"`
		Erwartet struct {
			Steine     [][2]int `json:"steine"`
			Freiheiten int      `json:"freiheiten"`
		} `json:"erwartet"`
	} `json:"gruppe"`
	Versuch []struct {
		Titel      string     `json:"titel"`
		Brett      [][]string `json:"brett"`
		Positionen []string   `json:"positionen"`
		R          int        `json:"r"`
		C          int        `json:"c"`
		Farbe      string     `json:"farbe"`
		Erwartet   struct {
			Ok       bool       `json:"ok"`
			Gefangen int        `json:"gefangen"`
			Brett    [][]string `json:"brett"`
		} `json:"erwartet"`
	} `json:"versuch"`
	Punkte []struct {
		Titel    string     `json:"titel"`
		Brett    [][]string `json:"brett"`
		Erwartet struct {
			Schwarz     int     `json:"schwarz"`
			Weiss       int     `json:"weiss"`
			WeissGesamt float64 `json:"weissGesamt"`
			Neutral     int     `json:"neutral"`
		} `json:"erwartet"`
	} `json:"punkte"`
}

func goVektorBrett(z [][]string) [][]*string {
	b := goEmptyBoard()
	for r := 0; r < goSize; r++ {
		for c := 0; c < goSize; c++ {
			if z[r][c] != "" {
				v := z[r][c]
				b[r][c] = &v
			}
		}
	}
	return b
}

func goVektorStrings(b [][]*string) [][]string {
	out := make([][]string, goSize)
	for r := 0; r < goSize; r++ {
		out[r] = make([]string, goSize)
		for c := 0; c < goSize; c++ {
			if b[r][c] != nil {
				out[r][c] = *b[r][c]
			}
		}
	}
	return out
}

func TestGoVektorStimmt(t *testing.T) {
	daten, err := os.ReadFile("../brettspiele/go/go-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v goVektor
	if err := json.Unmarshal(daten, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}

	if goSize != len(v.Leer) || goKomi != v.Komi {
		t.Errorf("Brett oder Ausgleich weicht ab: %d/%.1f", goSize, goKomi)
	}
	if !reflect.DeepEqual(goVektorStrings(goEmptyBoard()), v.Leer) {
		t.Errorf("leeres Brett weicht ab")
	}

	for i, f := range v.Drin {
		if got := goInside(f.R, f.C); got != f.Erwartet {
			t.Errorf("drin[%d] %d/%d: %v, erwartet %v", i, f.R, f.C, got, f.Erwartet)
		}
	}

	for i, f := range v.Schluessel {
		if got := goKey(goVektorBrett(f.Brett)); got != f.Erwartet {
			t.Errorf("schluessel[%d] %s weicht ab", i, f.Titel)
		}
	}

	for i, f := range v.Gruppe {
		board := goVektorBrett(f.Brett)
		steine, freiheiten := goGroup(board, f.R, f.C)
		sort.Slice(steine, func(i, j int) bool {
			if steine[i][0] != steine[j][0] {
				return steine[i][0] < steine[j][0]
			}
			return steine[i][1] < steine[j][1]
		})
		gleich := len(steine) == len(f.Erwartet.Steine) && (len(steine) == 0 || reflect.DeepEqual(steine, f.Erwartet.Steine))
		if freiheiten != f.Erwartet.Freiheiten || !gleich {
			t.Errorf("gruppe[%d] %s: %v/%d, erwartet %v/%d", i, f.Titel, steine, freiheiten, f.Erwartet.Steine, f.Erwartet.Freiheiten)
		}
	}

	for i, f := range v.Versuch {
		board := goVektorBrett(f.Brett)
		next, gefangen, ok := goTry(board, f.Positionen, f.R, f.C, f.Farbe)
		if ok != f.Erwartet.Ok || gefangen != f.Erwartet.Gefangen {
			t.Errorf("versuch[%d] %s: %v/%d, erwartet %v/%d", i, f.Titel, ok, gefangen, f.Erwartet.Ok, f.Erwartet.Gefangen)
			continue
		}
		if ok && !reflect.DeepEqual(goVektorStrings(next), f.Erwartet.Brett) {
			t.Errorf("versuch[%d] %s: Brett weicht ab", i, f.Titel)
		}
	}

	for i, f := range v.Punkte {
		schwarz, weiss, neutral := goCalculateScore(goVektorBrett(f.Brett))
		if schwarz != f.Erwartet.Schwarz || weiss != f.Erwartet.Weiss || neutral != f.Erwartet.Neutral {
			t.Errorf("punkte[%d] %s: %d/%d/%d, erwartet %d/%d/%d", i, f.Titel,
				schwarz, weiss, neutral, f.Erwartet.Schwarz, f.Erwartet.Weiss, f.Erwartet.Neutral)
			continue
		}
		if math.Abs(float64(weiss)+goKomi-f.Erwartet.WeissGesamt) > 1e-9 {
			t.Errorf("punkte[%d] %s: Weiß gesamt %.1f, erwartet %.1f", i, f.Titel, float64(weiss)+goKomi, f.Erwartet.WeissGesamt)
		}
	}
}

package main

// Prüft die Dame-Regeln des Servers gegen den gemeinsamen Prüfvektor
// (../brettspiele/dame/dame-vektor.json). Die Seite rechnet dieselben Regeln
// in dame-regeln.js. Brett im Vektor kompakt mit 64 Zeichen: . leer, r/b Mann,
// R/B Dame, Zeile 0 oben.

import (
	"encoding/json"
	"os"
	"sort"
	"testing"
)

type dameVSprung struct {
	Name     string  `json:"name"`
	Variante string  `json:"variante"`
	Brett    string  `json:"brett"`
	Feld     int     `json:"feld"`
	Zuege    [][]int `json:"zuege"`
}

type dameVSchritt struct {
	Name   string `json:"name"`
	Brett  string `json:"brett"`
	Feld   int    `json:"feld"`
	Felder []int  `json:"felder"`
}

type dameVFlagge struct {
	Name     string `json:"name"`
	Variante string `json:"variante"`
	Brett    string `json:"brett"`
	Farbe    string `json:"farbe"`
	Wert     bool   `json:"wert"`
}

type dameVZuege struct {
	Name       string   `json:"name"`
	Variante   string   `json:"variante"`
	Brett      string   `json:"brett"`
	Farbe      string   `json:"farbe"`
	Anzahl     int      `json:"anzahl"`
	Endbretter []string `json:"endbretter"`
}

type dameVZug struct {
	Name     string `json:"name"`
	Variante string `json:"variante"`
	Brett    string `json:"brett"`
	Farbe    string `json:"farbe"`
	Nach     string `json:"nach"`
	Ok       bool   `json:"ok"`
}

type dameVektor struct {
	Hinweis   string         `json:"hinweis"`
	Start     string         `json:"start"`
	Springe   []dameVSprung  `json:"springe"`
	Schritte  []dameVSchritt `json:"schritte"`
	HatSchlag []dameVFlagge  `json:"hatSchlag"`
	HatZug    []dameVFlagge  `json:"hatZug"`
	Zuege     []dameVZuege   `json:"zuege"`
	Zug       []dameVZug     `json:"zug"`
}

func dameVektorBrett(s string) [][]map[string]any {
	b := make([][]map[string]any, 8)
	for r := 0; r < 8; r++ {
		b[r] = make([]map[string]any, 8)
		for c := 0; c < 8; c++ {
			switch s[r*8+c] {
			case 'r':
				b[r][c] = map[string]any{"color": "red", "king": false}
			case 'R':
				b[r][c] = map[string]any{"color": "red", "king": true}
			case 'b':
				b[r][c] = map[string]any{"color": "blue", "king": false}
			case 'B':
				b[r][c] = map[string]any{"color": "blue", "king": true}
			}
		}
	}
	return b
}

func dameVektorText(b [][]map[string]any) string {
	out := make([]byte, 64)
	for r := 0; r < 8; r++ {
		for c := 0; c < 8; c++ {
			z := byte('.')
			switch {
			case dameColor(b[r][c]) == "red" && dameIsKing(b[r][c]):
				z = 'R'
			case dameColor(b[r][c]) == "red":
				z = 'r'
			case dameColor(b[r][c]) == "blue" && dameIsKing(b[r][c]):
				z = 'B'
			case dameColor(b[r][c]) == "blue":
				z = 'b'
			}
			out[r*8+c] = z
		}
	}
	return string(out)
}

func dameVektorLesen(t *testing.T) dameVektor {
	t.Helper()
	roh, err := os.ReadFile("../brettspiele/dame/dame-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v dameVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	return v
}

func TestDameVektorStimmt(t *testing.T) {
	v := dameVektorLesen(t)
	if got := dameVektorText(newDameBoard()); got != v.Start {
		t.Fatalf("Grundstellung: %q statt %q", got, v.Start)
	}
	if len(v.Springe) != 11 || len(v.Schritte) != 5 || len(v.HatSchlag) != 6 || len(v.HatZug) != 6 || len(v.Zuege) != 10 || len(v.Zug) != 17 {
		t.Fatalf("Fallzahl: %d/%d/%d/%d/%d/%d", len(v.Springe), len(v.Schritte), len(v.HatSchlag), len(v.HatZug), len(v.Zuege), len(v.Zug))
	}

	for _, f := range v.Springe {
		b := dameVektorBrett(f.Brett)
		got := dameSpruenge(b, f.Feld/8, f.Feld%8, dameVariante(f.Variante))
		paare := make([][2]int, 0, len(got))
		for _, s := range got {
			paare = append(paare, [2]int{s[0]*8 + s[1], s[2]*8 + s[3]})
		}
		sort.Slice(paare, func(i, j int) bool { return paare[i][0] < paare[j][0] })
		if len(paare) != len(f.Zuege) {
			t.Fatalf("%s: %d Sprünge statt %d", f.Name, len(paare), len(f.Zuege))
		}
		for i := range paare {
			if paare[i][0] != f.Zuege[i][0] || paare[i][1] != f.Zuege[i][1] {
				t.Fatalf("%s: Sprung %v statt %v", f.Name, paare[i], f.Zuege[i])
			}
		}
	}

	for _, f := range v.Schritte {
		b := dameVektorBrett(f.Brett)
		got := dameSchritte(b, f.Feld/8, f.Feld%8)
		felder := make([]int, 0, len(got))
		for _, s := range got {
			felder = append(felder, s[0]*8+s[1])
		}
		sort.Ints(felder)
		if len(felder) != len(f.Felder) {
			t.Fatalf("%s: %d Schritte statt %d", f.Name, len(felder), len(f.Felder))
		}
		for i := range felder {
			if felder[i] != f.Felder[i] {
				t.Fatalf("%s: Schritt %d statt %d", f.Name, felder[i], f.Felder[i])
			}
		}
	}

	for _, f := range v.HatSchlag {
		if got := dameHatSchlagJa(dameVektorBrett(f.Brett), f.Farbe, dameVariante(f.Variante)); got != f.Wert {
			t.Fatalf("%s: Schlagzwang %v statt %v", f.Name, got, f.Wert)
		}
	}
	for _, f := range v.HatZug {
		if got := dameHasAnyMove(dameVektorBrett(f.Brett), f.Farbe, dameVariante(f.Variante)); got != f.Wert {
			t.Fatalf("%s: Zug möglich %v statt %v", f.Name, got, f.Wert)
		}
	}

	for _, f := range v.Zuege {
		b := dameVektorBrett(f.Brett)
		variante := dameVariante(f.Variante)
		if got := dameHasAnyMove(b, f.Farbe, variante); got != (f.Anzahl > 0) {
			t.Fatalf("%s: ziehen möglich %v bei %d Zügen", f.Name, got, f.Anzahl)
		}
		for _, ziel := range f.Endbretter {
			if !dameZugPasst(b, dameVektorBrett(ziel), f.Farbe, variante) {
				t.Fatalf("%s: Ziel %q abgelehnt", f.Name, ziel)
			}
		}
	}

	for _, f := range v.Zug {
		got := dameZugPasst(dameVektorBrett(f.Brett), dameVektorBrett(f.Nach), f.Farbe, dameVariante(f.Variante))
		if got != f.Ok {
			t.Fatalf("%s: Zug %v statt %v", f.Name, got, f.Ok)
		}
	}
}

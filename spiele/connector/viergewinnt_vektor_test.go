package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"testing"
)

type vgSieger struct {
	Titel  string   `json:"titel"`
	Brett  []string `json:"brett"`
	R      int      `json:"r"`
	C      int      `json:"c"`
	Farbe  string   `json:"farbe"`
	Zellen [][]int  `json:"zellen"`
}

type vgErwartet struct {
	Brett  []string `json:"brett"`
	Gewinn [][]int  `json:"gewinn"`
	Voll   bool     `json:"voll"`
}

type vgZug struct {
	Titel    string     `json:"titel"`
	Brett    []string   `json:"brett"`
	Spalte   int        `json:"spalte"`
	Farbe    string     `json:"farbe"`
	Erwartet vgErwartet `json:"erwartet"`
}

type vgAbweisung struct {
	Titel  string   `json:"titel"`
	Brett  []string `json:"brett"`
	Spalte int      `json:"spalte"`
}

type vgVektor struct {
	Zeilen    int           `json:"zeilen"`
	Spalten   int           `json:"spalten"`
	Sieger    []vgSieger    `json:"sieger"`
	Zuege     []vgZug       `json:"zuege"`
	AbwFaelle []vgAbweisung `json:"abweisen"`
}

func vgVektorLesen(t *testing.T) vgVektor {
	t.Helper()
	pfad := filepath.Join("..", "brettspiele", "viergewinnt", "viergewinnt-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v vgVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor unlesbar: %v", err)
	}
	if v.Zeilen != 6 || v.Spalten != 7 || len(v.Zuege) == 0 || len(v.Sieger) == 0 {
		t.Fatal("Vektor ist leer oder falsch")
	}
	return v
}

func vgGrid(v vgVektor, flach []string) [][]string {
	g := make([][]string, v.Zeilen)
	for r := 0; r < v.Zeilen; r++ {
		g[r] = append([]string(nil), flach[r*v.Spalten:(r+1)*v.Spalten]...)
	}
	return g
}

func vgFlach(g [][]string) []string {
	out := []string{}
	for _, reihe := range g {
		out = append(out, reihe...)
	}
	return out
}

func vgReiheGleich(a, b [][]int) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if len(a[i]) != len(b[i]) || a[i][0] != b[i][0] || a[i][1] != b[i][1] {
			return false
		}
	}
	return true
}

func TestVierGewinntVektorStimmt(t *testing.T) {
	v := vgVektorLesen(t)

	for _, f := range v.Sieger {
		got := checkVierGewinntWin(vgGrid(v, f.Brett), f.R, f.C, f.Farbe)
		if !vgReiheGleich(got, f.Zellen) {
			t.Errorf("%s: %v, erwartet %v", f.Titel, got, f.Zellen)
		}
	}

	for _, z := range v.Zuege {
		g := &VierGewinntGame{Grid: vgGrid(v, z.Brett), Current: z.Farbe, Status: "active"}
		if nr, text := vierGewinntSetzen(g, z.Farbe, z.Spalte); nr != 0 {
			t.Fatalf("%s: abgewiesen (%d) %s", z.Titel, nr, text)
		}
		if flach := vgFlach(g.Grid); !slices.Equal(flach, z.Erwartet.Brett) {
			t.Errorf("%s: Brett %v, erwartet %v", z.Titel, flach, z.Erwartet.Brett)
		}
		switch {
		case len(z.Erwartet.Gewinn) > 0:
			if g.Winner != z.Farbe {
				t.Errorf("%s: Sieger %q, erwartet %q", z.Titel, g.Winner, z.Farbe)
			}
			if !vgReiheGleich(g.Winning, z.Erwartet.Gewinn) {
				t.Errorf("%s: Reihe %v, erwartet %v", z.Titel, g.Winning, z.Erwartet.Gewinn)
			}
		case z.Erwartet.Voll:
			if g.Winner != "draw" || g.Status != "finished" {
				t.Errorf("%s: erwartet remis, bekommen %q/%q", z.Titel, g.Winner, g.Status)
			}
		default:
			if g.Current == z.Farbe {
				t.Errorf("%s: Farbe wechselte nicht", z.Titel)
			}
		}
	}

	for _, a := range v.AbwFaelle {
		g := &VierGewinntGame{Grid: vgGrid(v, a.Brett), Current: "red", Status: "active"}
		if nr, _ := vierGewinntSetzen(g, "red", a.Spalte); nr == 0 {
			t.Errorf("%s: Zug wurde angenommen", a.Titel)
		}
		if flach := vgFlach(g.Grid); !slices.Equal(flach, a.Brett) {
			t.Errorf("%s: Brett wurde geändert", a.Titel)
		}
	}
}

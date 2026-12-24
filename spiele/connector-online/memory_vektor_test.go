package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

type memrKarten struct {
	Paare int `json:"paare"`
}

type memrStand struct {
	Red  int `json:"red"`
	Blue int `json:"blue"`
}

type memrFertig struct {
	Titel  string    `json:"titel"`
	Punkte memrStand `json:"punkte"`
	Paare  int       `json:"paare"`
	Fertig bool      `json:"fertig"`
}

type memrSieger struct {
	Titel  string    `json:"titel"`
	Punkte memrStand `json:"punkte"`
	Sieger string    `json:"sieger"`
}

type memrFarbe struct {
	Titel  string `json:"titel"`
	Farbe  string `json:"farbe"`
	Andere string `json:"andere"`
}

type memrVektor struct {
	Karten []memrKarten `json:"karten"`
	Fertig []memrFertig `json:"fertig"`
	Sieger []memrSieger `json:"sieger"`
	Farben []memrFarbe  `json:"farben"`
}

func memrVektorLesen(t *testing.T) memrVektor {
	t.Helper()
	pfad := filepath.Join("..", "puzzlespiele", "memory", "memory-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v memrVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor unlesbar: %v", err)
	}
	if len(v.Karten) == 0 || len(v.Fertig) == 0 || len(v.Sieger) == 0 || len(v.Farben) == 0 {
		t.Fatal("Vektor ist leer")
	}
	return v
}

func TestMemoryVektorStimmt(t *testing.T) {
	v := memrVektorLesen(t)

	for _, k := range v.Karten {
		g := memoryNewGame("r", "Rot", "b", "Blau", "id", k.Paare)
		if g.Paare != k.Paare || len(g.Karten) != 2*k.Paare {
			t.Fatalf("%d Paare: %d Paare, %d Karten", k.Paare, g.Paare, len(g.Karten))
		}
		zaehler := map[int]int{}
		for _, wert := range g.Karten {
			zaehler[wert]++
			if wert < 0 || wert >= k.Paare {
				t.Errorf("%d Paare: Kartenwert %d außerhalb", k.Paare, wert)
			}
		}
		for wert := 0; wert < k.Paare; wert++ {
			if zaehler[wert] != 2 {
				t.Errorf("%d Paare: Wert %d kommt %d-mal vor", k.Paare, wert, zaehler[wert])
			}
		}
	}

	for _, f := range v.Fertig {
		gefunden := 2 * (f.Punkte.Red + f.Punkte.Blue)
		g := &MemoryGame{Paare: f.Paare, Besitzer: make([]int, 2*f.Paare)}
		for i := range g.Besitzer {
			g.Besitzer[i] = -1
		}
		for i := 0; i < gefunden; i++ {
			g.Besitzer[i] = 0
		}
		if got := memoryFertig(g); got != f.Fertig {
			t.Errorf("%s: %v, erwartet %v", f.Titel, got, f.Fertig)
		}
	}

	for _, s := range v.Sieger {
		g := &MemoryGame{Punkte: [2]int{s.Punkte.Red, s.Punkte.Blue}}
		if got := memorySieger(g); got != s.Sieger {
			t.Errorf("%s: %q, erwartet %q", s.Titel, got, s.Sieger)
		}
	}

	for _, f := range v.Farben {
		if got := memoryOther(f.Farbe); got != f.Andere {
			t.Errorf("%s: %q, erwartet %q", f.Titel, got, f.Andere)
		}
	}
}

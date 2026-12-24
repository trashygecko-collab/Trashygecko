package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

type piggZug struct {
	Titel    string `json:"titel"`
	Augen    int    `json:"augen"`
	Runde    int    `json:"runde"`
	RundeNeu int    `json:"rundeNeu"`
	Weiter   bool   `json:"weiter"`
}

type piggSicherung struct {
	Titel     string `json:"titel"`
	Punkte    int    `json:"punkte"`
	Runde     int    `json:"runde"`
	PunkteNeu int    `json:"punkteNeu"`
	Sieg      bool   `json:"sieg"`
}

type piggReihe struct {
	Titel     string `json:"titel"`
	Zug       int    `json:"zug"`
	Spieler   int    `json:"spieler"`
	Naechster int    `json:"naechster"`
}

type piggVektor struct {
	Ziel        int             `json:"ziel"`
	Zuege       []piggZug       `json:"zuege"`
	Sichern     []piggSicherung `json:"sichern"`
	Reihenfolge []piggReihe     `json:"reihenfolge"`
}

func piggVektorLesen(t *testing.T) piggVektor {
	t.Helper()
	pfad := filepath.Join("..", "wuerfelspiele", "pig", "pig-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v piggVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor unlesbar: %v", err)
	}
	if len(v.Zuege) == 0 || len(v.Sichern) == 0 || len(v.Reihenfolge) == 0 {
		t.Fatal("Vektor ist leer")
	}
	return v
}

/* piggSpiel baut eine laufende Partie mit n Spielern. */
func piggSpiel(n int) *PigGame {
	g := pigNeuesSpiel("id0", "S0", "p")
	g.Status = "spiel"
	for i := 1; i < n; i++ {
		g.Spieler = append(g.Spieler, PigSpieler{ID: fmt.Sprintf("id%d", i), Name: fmt.Sprintf("S%d", i)})
	}
	return g
}

func TestPigVektorStimmt(t *testing.T) {
	v := piggVektorLesen(t)

	if pigZiel != v.Ziel {
		t.Errorf("Ziel %d, erwartet %d", pigZiel, v.Ziel)
	}

	for _, z := range v.Zuege {
		g := piggSpiel(2)
		g.Spieler[0].Runde = z.Runde
		if text := g.pigWurf(0, z.Augen); text != "" {
			t.Fatalf("%s: abgewiesen: %s", z.Titel, text)
		}
		if g.Spieler[0].Runde != z.RundeNeu {
			t.Errorf("%s: Summe %d, erwartet %d", z.Titel, g.Spieler[0].Runde, z.RundeNeu)
		}
		weiter := g.Zug == 0
		if weiter != z.Weiter {
			t.Errorf("%s: weiter %v, erwartet %v", z.Titel, weiter, z.Weiter)
		}
	}

	for _, s := range v.Sichern {
		g := piggSpiel(2)
		g.Spieler[0].Punkte = s.Punkte
		g.Spieler[0].Runde = s.Runde
		if text := g.pigSichern(0); text != "" {
			t.Fatalf("%s: abgewiesen: %s", s.Titel, text)
		}
		if g.Spieler[0].Punkte != s.PunkteNeu {
			t.Errorf("%s: Konto %d, erwartet %d", s.Titel, g.Spieler[0].Punkte, s.PunkteNeu)
		}
		gewonnen := g.Status == "ende" && g.Sieger == g.Spieler[0].ID
		if gewonnen != s.Sieg {
			t.Errorf("%s: Sieg %v, erwartet %v", s.Titel, gewonnen, s.Sieg)
		}
		if g.Spieler[0].Runde != 0 {
			t.Errorf("%s: Rundensumme nach dem Sichern nicht gelöscht", s.Titel)
		}
	}

	for _, r := range v.Reihenfolge {
		g := piggSpiel(r.Spieler)
		g.Zug = r.Zug
		g.Spieler[r.Zug].Runde = 7
		g.pigWurf(r.Zug, 1)
		if g.Zug != r.Naechster {
			t.Errorf("%s: Zug %d, erwartet %d", r.Titel, g.Zug, r.Naechster)
		}
	}
}

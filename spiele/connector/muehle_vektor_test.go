package main

// Prüft die Mühle-Regeln des Servers gegen spiele/brettspiele/muehle/muehle-vektor.json.
// Dieselben Fälle prüft arbeit/muehle_regeln_pruefen.js am Regelmodul der Seite.

import (
	"encoding/json"
	"os"
	"reflect"
	"testing"
)

type muehleVektor struct {
	Millen   [][3]int `json:"millen"`
	Nachbarn [][]int  `json:"nachbarn"`
	Muehle   []struct {
		Titel    string   `json:"titel"`
		Brett    []string `json:"brett"`
		Feld     int      `json:"feld"`
		Farbe    string   `json:"farbe"`
		Erwartet bool     `json:"erwartet"`
	} `json:"muehle"`
	Anzahl []struct {
		Brett    []string `json:"brett"`
		Farbe    string   `json:"farbe"`
		Erwartet int      `json:"erwartet"`
	} `json:"anzahl"`
	DarfSchlagen []struct {
		Titel    string   `json:"titel"`
		Brett    []string `json:"brett"`
		Feld     int      `json:"feld"`
		Farbe    string   `json:"farbe"`
		Erwartet bool     `json:"erwartet"`
	} `json:"darfSchlagen"`
	HatZug []struct {
		Titel    string   `json:"titel"`
		Brett    []string `json:"brett"`
		Farbe    string   `json:"farbe"`
		Erwartet bool     `json:"erwartet"`
	} `json:"hatZug"`
}

func muehleVektorSpiel(brett []string) *MuehleGame {
	return &MuehleGame{State: append([]string{}, brett...)}
}

func TestMuehleVektorStimmt(t *testing.T) {
	daten, err := os.ReadFile("../brettspiele/muehle/muehle-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v muehleVektor
	if err := json.Unmarshal(daten, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}

	// Die Geometrie ist Teil der Regeln. Die Kanten des Vektors braucht der
	// Server nicht: er kennt nur Nachbarn, und die decken jede Kante ab.
	if !reflect.DeepEqual(muehleMills, v.Millen) {
		t.Errorf("Mühlen weichen ab: %d statt %d", len(muehleMills), len(v.Millen))
	}
	if !reflect.DeepEqual(muehleNeighbors, v.Nachbarn) {
		t.Errorf("Nachbarschaften weichen ab")
	}

	for i, f := range v.Muehle {
		g := muehleVektorSpiel(f.Brett)
		if got := muehleIsMill(g, f.Feld, f.Farbe); got != f.Erwartet {
			t.Errorf("muehle[%d] %s: %v, erwartet %v", i, f.Titel, got, f.Erwartet)
		}
	}

	for i, f := range v.Anzahl {
		g := muehleVektorSpiel(f.Brett)
		if got := muehleCount(g, f.Farbe); got != f.Erwartet {
			t.Errorf("anzahl[%d]: %d, erwartet %d", i, got, f.Erwartet)
		}
	}

	for i, f := range v.DarfSchlagen {
		g := muehleVektorSpiel(f.Brett)
		if got := muehleCanRemove(g, f.Feld, f.Farbe); got != f.Erwartet {
			t.Errorf("darfSchlagen[%d] %s: %v, erwartet %v", i, f.Titel, got, f.Erwartet)
		}
	}

	for i, f := range v.HatZug {
		g := muehleVektorSpiel(f.Brett)
		if got := muehleHasMove(g, f.Farbe); got != f.Erwartet {
			t.Errorf("hatZug[%d] %s: %v, erwartet %v", i, f.Titel, got, f.Erwartet)
		}
	}
}

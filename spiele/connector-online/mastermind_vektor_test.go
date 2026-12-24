package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

type mdmWertung struct {
	Titel   string `json:"titel"`
	Rate    []int  `json:"rate"`
	Code    []int  `json:"code"`
	Schwarz int    `json:"schwarz"`
	Weiss   int    `json:"weiss"`
}

type mdmZuege struct {
	Red  int `json:"red"`
	Blue int `json:"blue"`
}

type mdmDran struct {
	Titel     string   `json:"titel"`
	Farbe     string   `json:"farbe"`
	Zuege     mdmZuege `json:"zuege"`
	Max       int      `json:"max"`
	Naechster string   `json:"naechster"`
}

type mdmZeile struct {
	Schwarz int `json:"schwarz"`
}

type mdmBester struct {
	Titel  string     `json:"titel"`
	Rot    []mdmZeile `json:"rot"`
	Blau   []mdmZeile `json:"blau"`
	Sieger string     `json:"sieger"`
}

type mdmVektor struct {
	Werten []mdmWertung `json:"werten"`
	Dran   []mdmDran    `json:"dran"`
	Bester []mdmBester  `json:"bester"`
}

func mdmVektorLesen(t *testing.T) mdmVektor {
	t.Helper()
	pfad := filepath.Join("..", "puzzlespiele", "mastermind", "mastermind-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v mdmVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor unlesbar: %v", err)
	}
	if len(v.Werten) == 0 || len(v.Dran) == 0 || len(v.Bester) == 0 {
		t.Fatal("Vektor ist leer")
	}
	return v
}

func TestMastermindVektorStimmt(t *testing.T) {
	v := mdmVektorLesen(t)

	for _, w := range v.Werten {
		schwarz, weiss := mastermindWerten(w.Rate, w.Code)
		if schwarz != w.Schwarz || weiss != w.Weiss {
			t.Errorf("%s: %d/%d, erwartet %d/%d", w.Titel, schwarz, weiss, w.Schwarz, w.Weiss)
		}
	}

	for _, d := range v.Dran {
		id := "r"
		if d.Farbe == "blue" {
			id = "b"
		}
		g := &MastermindGame{
			RedID:  "r",
			BlueID: "b",
			Farben: 6,
			Geheim: []int{5, 5, 4, 4},
			Zuege:  [2]int{d.Zuege.Red, d.Zuege.Blue},
			Max:    d.Max,
			Turn:   d.Farbe,
			Status: "active",
		}
		room := &Room{Mastermind: g}
		if nr, text := mastermindAktion(room, id, "rate", []int{0, 1, 2, 3}); nr != 0 {
			t.Fatalf("%s: abgewiesen (%d) %s", d.Titel, nr, text)
		}
		if g.Status != "active" {
			t.Fatalf("%s: Partie endete unerwartet", d.Titel)
		}
		if g.Turn != d.Naechster {
			t.Errorf("%s: dran %q, erwartet %q", d.Titel, g.Turn, d.Naechster)
		}
	}

	for _, b := range v.Bester {
		g := &MastermindGame{}
		for _, z := range b.Rot {
			g.Reihen = append(g.Reihen, MastermindReihe{Farbe: "red", Schwarz: z.Schwarz})
		}
		for _, z := range b.Blau {
			g.Reihen = append(g.Reihen, MastermindReihe{Farbe: "blue", Schwarz: z.Schwarz})
		}
		if got := mastermindBester(g); got != b.Sieger {
			t.Errorf("%s: %q, erwartet %q", b.Titel, got, b.Sieger)
		}
	}
}

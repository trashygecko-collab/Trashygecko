package main

// Prüft die Tic-Tac-Toe-Regeln des Servers gegen
// spiele/brettspiele/tictac/tictac-vektor.json. Der Vektor entsteht aus dem
// Regelmodul der Seite (tictac-regeln.js), damit Server und Anzeige dieselben
// Regeln haben.

import (
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"testing"
)

type tictacVSieger struct {
	Titel  string   `json:"titel"`
	Brett  []string `json:"brett"`
	Sieger string   `json:"sieger"`
}

type tictacVAnzahl struct {
	Titel  string   `json:"titel"`
	Brett  []string `json:"brett"`
	Anzahl int      `json:"anzahl"`
}

type tictacVZug struct {
	Titel    string   `json:"titel"`
	Brett    []string `json:"brett"`
	Marke    string   `json:"marke"`
	Feld     int      `json:"feld"`
	Ok       bool     `json:"ok"`
	Fehler   string   `json:"fehler"`
	Neu      []string `json:"neu"`
	Sieger   string   `json:"sieger"`
	Voll     bool     `json:"voll"`
	Naechste string   `json:"naechste"`
}

type tictacVektor struct {
	Reihen [][3]int        `json:"reihen"`
	Sieger []tictacVSieger `json:"sieger"`
	Anzahl []tictacVAnzahl `json:"anzahl"`
	Zug    []tictacVZug    `json:"zug"`
}

func tictacVektorLesen(t *testing.T) tictacVektor {
	t.Helper()
	pfad := filepath.Join("..", "brettspiele", "tictac", "tictac-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v tictacVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor unlesbar: %v", err)
	}
	if len(v.Reihen) != 8 || len(v.Sieger) == 0 || len(v.Zug) == 0 {
		t.Fatal("Vektor ist leer")
	}
	return v
}

func tictacVAnzahlSteine(brett []string) int {
	n := 0
	for _, f := range brett {
		if f != "" {
			n++
		}
	}
	return n
}

func TestTictacVektorStimmt(t *testing.T) {
	v := tictacVektorLesen(t)

	for _, fall := range v.Sieger {
		if got := ticTacToeWinner(fall.Brett); got != fall.Sieger {
			t.Fatalf("Sieger %s: Go %q, Vektor %q", fall.Titel, got, fall.Sieger)
		}
	}

	for _, fall := range v.Anzahl {
		if got := tictacVAnzahlSteine(fall.Brett); got != fall.Anzahl {
			t.Fatalf("Anzahl %s: Go zählt %d, Vektor %d", fall.Titel, got, fall.Anzahl)
		}
	}

	for _, fall := range v.Zug {
		g := &TicTacToeGame{Status: "active", Current: fall.Marke, Board: slices.Clone(fall.Brett)}
		code, _ := ticTacToeSetzen(g, fall.Marke, fall.Feld)
		if !fall.Ok {
			if code == 0 {
				t.Fatalf("Zug %s: Go setzt den Zug, Vektor meldet %q", fall.Titel, fall.Fehler)
			}
			if !slices.Equal(g.Board, fall.Brett) || g.Status != "active" || g.Winner != "" {
				t.Fatalf("Zug %s: Go verändert die Partie (%v, %s, %q)", fall.Titel, g.Board, g.Status, g.Winner)
			}
			continue
		}
		if code != 0 {
			t.Fatalf("Zug %s: Go lehnt ab (%d)", fall.Titel, code)
		}
		if !slices.Equal(g.Board, fall.Neu) {
			t.Fatalf("Zug %s: Brett Go %v, Vektor %v", fall.Titel, g.Board, fall.Neu)
		}
		erwarteterStatus := "active"
		erwarteterSieger := ""
		if fall.Sieger != "" || fall.Voll {
			erwarteterStatus = "finished"
			erwarteterSieger = fall.Sieger
			if fall.Voll {
				erwarteterSieger = "draw"
			}
		}
		if g.Status != erwarteterStatus || g.Winner != erwarteterSieger {
			t.Fatalf("Zug %s: Go meldet %s/%q, Vektor %s/%q",
				fall.Titel, g.Status, g.Winner, erwarteterStatus, erwarteterSieger)
		}
		if erwarteterStatus == "active" && g.Current != fall.Naechste {
			t.Fatalf("Zug %s: Go lässt %q ziehen, Vektor %q", fall.Titel, g.Current, fall.Naechste)
		}
	}
}

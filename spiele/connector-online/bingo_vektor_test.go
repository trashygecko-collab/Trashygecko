package main

// Prüft die Bingo-Regeln des Servers gegen spiele/brettspiele/bingo/bingo-vektor.json.
// Dieselben Fälle prüft arbeit/bingo_regeln_pruefen.js am Regelmodul der Seite.

import (
	"encoding/json"
	"os"
	"reflect"
	"strconv"
	"testing"
)

type bingoVektor struct {
	Felder  int `json:"felder"`
	MaxZahl int `json:"maxZahl"`
	Karten  int `json:"karten"`
	Ziele   []struct {
		ID    string `json:"id"`
		Titel string `json:"titel"`
	} `json:"ziele"`
	Linien []struct {
		Titel  string `json:"titel"`
		Marken []bool `json:"marken"`
		Linien int    `json:"linien"`
	} `json:"linien"`
	Markieren []struct {
		Titel    string `json:"titel"`
		Karte    []int  `json:"karte"`
		Marken   []bool `json:"marken"`
		Zahl     int    `json:"zahl"`
		Gezogen  []int  `json:"gezogen"`
		Erwartet struct {
			Fehler string `json:"fehler"`
			Feld   int    `json:"feld"`
			Marke  bool   `json:"marke"`
		} `json:"erwartet"`
		Nach []bool `json:"nach"`
	} `json:"markieren"`
	ZieleFaelle []struct {
		Titel    string `json:"titel"`
		Marken   []bool `json:"marken"`
		Ziel     string `json:"ziel"`
		Gewonnen bool   `json:"gewonnen"`
		Linien   int    `json:"linien"`
		Anzahl   int    `json:"anzahl"`
	} `json:"zieleFaelle"`
}

func bingoVektorSpiel(karte []int, marken []bool, gezogen []int) *BingoGame {
	g := &BingoGame{Status: "spiel", Ziel: "eins", Gezogen: append([]int{}, gezogen...)}
	g.Spieler = []BingoSpieler{{ID: "a", Name: "Anna", KartenAnzahl: 1,
		Karten: [][]int{karte}, Marken: [][]bool{marken},
		Anzahl: []int{0}, Linien: []int{0}, Markiert: [][]int{{}}}}
	return g
}

func TestBingoVektorStimmt(t *testing.T) {
	daten, err := os.ReadFile("../brettspiele/bingo/bingo-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v bingoVektor
	if err := json.Unmarshal(daten, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if v.Felder != bingoFeld || v.MaxZahl != bingoMaxZahl {
		t.Fatalf("Vektorformat: felder=%d maxZahl=%d, Server=%d/%d", v.Felder, v.MaxZahl, bingoFeld, bingoMaxZahl)
	}
	if len(v.Ziele) != len(bingoZiele) {
		t.Fatalf("Ziele: %d im Vektor, %d im Server", len(v.Ziele), len(bingoZiele))
	}
	for _, z := range v.Ziele {
		if got := bingoZielTitel(z.ID); got != z.Titel {
			t.Errorf("Ziel %q: Titel %q, erwartet %q", z.ID, got, z.Titel)
		}
	}

	// Reine Zahlen: 1–75 ohne Buchstaben und ohne Freifeld.
	for zahl := 1; zahl <= bingoMaxZahl; zahl++ {
		if got, want := bingoZahlText(zahl), strconv.Itoa(zahl); got != want {
			t.Errorf("Zahl %d: Text %q, erwartet %q", zahl, got, want)
		}
	}

	// Karten sind zufällig; geprüft wird der Aufbau: 25 verschiedene Zahlen aus 1–75.
	for n := 0; n < v.Karten; n++ {
		karte := karteBauen()
		if len(karte) != bingoFeld {
			t.Fatalf("karte[%d]: %d Felder, erwartet %d", n, len(karte), bingoFeld)
		}
		gesehen := map[int]bool{}
		for feld, zahl := range karte {
			if zahl < 1 || zahl > bingoMaxZahl {
				t.Fatalf("karte[%d]: Feld %d hat %d außerhalb von 1–%d", n, feld, zahl, bingoMaxZahl)
			}
			if gesehen[zahl] {
				t.Fatalf("karte[%d]: Zahl %d doppelt", n, zahl)
			}
			gesehen[zahl] = true
		}
		if len(gesehen) != bingoFeld {
			t.Fatalf("karte[%d]: %d verschiedene Zahlen, erwartet %d", n, len(gesehen), bingoFeld)
		}
	}

	// Zwei Karten am selben Tisch müssen sich unterscheiden.
	spiel := &BingoGame{Spieler: []BingoSpieler{{ID: "a", KartenAnzahl: 1}, {ID: "b", KartenAnzahl: 1}}}
	spiel.bingoKarten()
	if bingoKartenGleich(spiel.Spieler[0].Karten[0], spiel.Spieler[1].Karten[0]) {
		t.Fatal("zwei Spieler haben dieselbe Karte")
	}

	for i, f := range v.Linien {
		if got := bingoLinien(f.Marken); got != f.Linien {
			t.Errorf("linien[%d] %s: %d, erwartet %d", i, f.Titel, got, f.Linien)
		}
	}

	for i, f := range v.Markieren {
		g := bingoVektorSpiel(f.Karte, append([]bool{}, f.Marken...), f.Gezogen)
		fehler := g.bingoMarkieren(0, 0, f.Zahl)
		erwartet := ""
		switch f.Erwartet.Fehler {
		case "":
		case "nichtAufKarte":
			erwartet = "Diese Zahl steht nicht auf deiner Karte."
		case "nichtGezogen":
			erwartet = "Diese Zahl wurde noch nicht gezogen."
		default:
			t.Fatalf("markieren[%d] %s: unbekannter Fehler %q", i, f.Titel, f.Erwartet.Fehler)
		}
		if fehler != erwartet {
			t.Errorf("markieren[%d] %s: Fehler %q, erwartet %q", i, f.Titel, fehler, erwartet)
		}
		if !reflect.DeepEqual(g.Spieler[0].Marken[0], f.Nach) {
			t.Errorf("markieren[%d] %s: Marken stimmen nicht: %v, erwartet %v", i, f.Titel, g.Spieler[0].Marken[0], f.Nach)
		}
		if erwartet == "" && (len(g.Spieler[0].Markiert) != 1 || !reflect.DeepEqual(g.Spieler[0].Marken[0], f.Nach)) {
			t.Errorf("markieren[%d] %s: Markierung nicht übernommen", i, f.Titel)
		}
	}

	for i, f := range v.ZieleFaelle {
		if got := bingoLinien(f.Marken); got != f.Linien {
			t.Errorf("ziele[%d] %s: linien %d, erwartet %d", i, f.Titel, got, f.Linien)
		}
		if got := bingoAnzahl(f.Marken); got != f.Anzahl {
			t.Errorf("ziele[%d] %s: anzahl %d, erwartet %d", i, f.Titel, got, f.Anzahl)
		}
		if got := bingoZielErreicht(f.Marken, f.Ziel); got != f.Gewonnen {
			t.Errorf("ziele[%d] %s: gewonnen %v, erwartet %v", i, f.Titel, got, f.Gewonnen)
		}
	}
}

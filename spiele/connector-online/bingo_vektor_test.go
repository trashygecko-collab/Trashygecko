package main

// Prüft die Bingo-Regeln des Servers gegen spiele/brettspiele/bingo/bingo-vektor.json.
// Dieselben Fälle prüft arbeit/bingo_regeln_pruefen.js am Regelmodul der Seite.

import (
	"encoding/json"
	"os"
	"reflect"
	"strings"
	"testing"
)

type bingoVektor struct {
	Karten int `json:"karten"`
	Zahl   []struct {
		Zahl      int    `json:"zahl"`
		Text      string `json:"text"`
		Buchstabe string `json:"buchstabe"`
	} `json:"zahl"`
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
		Erwartet struct {
			Fehler string `json:"fehler"`
			Feld   int    `json:"feld"`
			Marke  bool   `json:"marke"`
		} `json:"erwartet"`
		Nach []bool `json:"nach"`
	} `json:"markieren"`
	Pruefen []struct {
		Titel    string `json:"titel"`
		Karte    []int  `json:"karte"`
		Marken   []bool `json:"marken"`
		Gezogen  []int  `json:"gezogen"`
		Erwartet struct {
			Ok    bool   `json:"ok"`
			Grund string `json:"grund"`
			Zahl  int    `json:"zahl"`
		} `json:"erwartet"`
	} `json:"pruefen"`
}

// bingoVektorSpiel setzt einen Spieler mit der Vektorkarte an den Tisch.
func bingoVektorSpiel(karte []int, marken []bool, gezogen []int) *BingoGame {
	g := &BingoGame{Status: "spiel", Gezogen: append([]int{}, gezogen...)}
	g.Spieler = []BingoSpieler{{ID: "a", Name: "Anna", Karte: karte, Marken: marken}}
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

	for i, f := range v.Zahl {
		if got := bingoZahlText(f.Zahl); got != f.Text {
			t.Errorf("zahl[%d] %d: Text %q, erwartet %q", i, f.Zahl, got, f.Text)
		}
		got := "?"
		if f.Zahl >= 1 && f.Zahl <= bingoMaxZahl {
			got = bingoBuchstaben[(f.Zahl-1)/bingoSpalten]
		}
		if got != f.Buchstabe {
			t.Errorf("zahl[%d] %d: Buchstabe %q, erwartet %q", i, f.Zahl, got, f.Buchstabe)
		}
	}

	// Karte und Marken sind zufällig; geprüft wird der Aufbau.
	for n := 0; n < v.Karten; n++ {
		karte := karteBauen()
		if len(karte) != bingoFeld {
			t.Fatalf("karte[%d]: %d Felder, erwartet %d", n, len(karte), bingoFeld)
		}
		if karte[bingoFrei] != 0 {
			t.Fatalf("karte[%d]: Mittelfeld %d, erwartet 0", n, karte[bingoFrei])
		}
		for spalte := 0; spalte < 5; spalte++ {
			gesehen := map[int]bool{}
			for zeile := 0; zeile < 5; zeile++ {
				nummer := karte[zeile*5+spalte]
				if zeile*5+spalte == bingoFrei {
					continue
				}
				if nummer < spalte*bingoSpalten+1 || nummer > (spalte+1)*bingoSpalten {
					t.Fatalf("karte[%d]: Spalte %d hat %d außerhalb ihres Bereichs", n, spalte, nummer)
				}
				if gesehen[nummer] {
					t.Fatalf("karte[%d]: Spalte %d hat %d doppelt", n, spalte, nummer)
				}
				gesehen[nummer] = true
			}
			// Nur die mittlere Spalte hat vier Zahlen, ihr Mittelfeld ist frei.
			soll := 5
			if spalte == 2 {
				soll = 4
			}
			if len(gesehen) != soll {
				t.Fatalf("karte[%d]: Spalte %d hat %d Zahlen, erwartet %d", n, spalte, len(gesehen), soll)
			}
		}
		marken := bingoNeueMarken()
		if len(marken) != bingoFeld || !marken[bingoFrei] {
			t.Fatalf("karte[%d]: Marken falsch angelegt", n)
		}
		for feld, marke := range marken {
			if marke != (feld == bingoFrei) {
				t.Fatalf("karte[%d]: Feld %d ist %v, erwartet %v", n, feld, marke, feld == bingoFrei)
			}
		}
	}

	for i, f := range v.Linien {
		if got := bingoLinien(f.Marken); got != f.Linien {
			t.Errorf("linien[%d] %s: %d, erwartet %d", i, f.Titel, got, f.Linien)
		}
	}

	for i, f := range v.Markieren {
		g := bingoVektorSpiel(f.Karte, append([]bool{}, f.Marken...), nil)
		fehler := g.bingoMarkieren(0, f.Zahl)
		// Der Vektor nennt den Grund knapp, der Server den Satz.
		erwartet := ""
		switch f.Erwartet.Fehler {
		case "":
		case "frei":
			erwartet = "Das Mittelfeld ist frei."
		case "nichtAufKarte":
			erwartet = "Diese Zahl steht nicht auf deiner Karte."
		default:
			t.Fatalf("markieren[%d] %s: unbekannter Fehler %q", i, f.Titel, f.Erwartet.Fehler)
		}
		if fehler != erwartet {
			t.Errorf("markieren[%d] %s: Fehler %q, erwartet %q", i, f.Titel, fehler, erwartet)
		}
		if !reflect.DeepEqual(g.Spieler[0].Marken, f.Nach) {
			t.Errorf("markieren[%d] %s: Marken stimmen nicht", i, f.Titel)
		}
	}

	for i, f := range v.Pruefen {
		g := bingoVektorSpiel(f.Karte, f.Marken, f.Gezogen)
		ok, text := g.bingoPruefen(0)
		if ok != f.Erwartet.Ok {
			t.Errorf("pruefen[%d] %s: ok %v, erwartet %v (%q)", i, f.Titel, ok, f.Erwartet.Ok, text)
			continue
		}
		switch f.Erwartet.Grund {
		case "":
		case "keineReihe":
			if text != "Noch keine volle Reihe." {
				t.Errorf("pruefen[%d] %s: Text %q, erwartet \"Noch keine volle Reihe.\"", i, f.Titel, text)
			}
		case "nichtGezogen":
			want := bingoZahlText(f.Erwartet.Zahl) + " wurde noch nicht gezogen."
			if !strings.Contains(text, want) {
				t.Errorf("pruefen[%d] %s: Text %q enthält nicht %q", i, f.Titel, text, want)
			}
		default:
			t.Fatalf("pruefen[%d] %s: unbekannter Grund %q", i, f.Titel, f.Erwartet.Grund)
		}
	}
}

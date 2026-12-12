package main

// Prüft Kartenwerte, Punkte, den Zug der Bank und den Ausgang des Servers
// gegen den gemeinsamen Prüfvektor
// (../kartenspiele/baccara/baccara-vektor.json). Die Regel der Seite steht in
// baccara-regeln.js; weil die Karten bis zum Aufdecken geheim sind, bleibt der
// Server der Schiedsrichter.

import (
	"encoding/json"
	"os"
	"testing"
)

type baccaraVWert struct {
	Karte int `json:"karte"`
	Wert  int `json:"wert"`
}

type baccaraVPunkte struct {
	Karten []int `json:"karten"`
	Punkte int   `json:"punkte"`
}

type baccaraVPonte struct {
	Name  string `json:"name"`
	Ponte int    `json:"ponte"`
	Bank  int    `json:"bank"`
	Zug   string `json:"zug"`
}

type baccaraVZug struct {
	Name   string `json:"name"`
	Bank   int    `json:"bank"`
	Dritte int    `json:"dritte"`
	Zieht  bool   `json:"zieht"`
}

type baccaraVAusgang struct {
	Ponte   int    `json:"ponte"`
	Bank    int    `json:"bank"`
	Ausgang string `json:"ausgang"`
}

type baccaraVektor struct {
	Hinweis   string            `json:"hinweis"`
	Kasse     int               `json:"kasse"`
	Schritt   int               `json:"schritt"`
	BankMin   int               `json:"bankMin"`
	Pakete    int               `json:"pakete"`
	Werte     []baccaraVWert    `json:"werte"`
	Punkte    []baccaraVPunkte  `json:"punkte"`
	PonteZug  []baccaraVPonte   `json:"ponteZug"`
	BankZieht []baccaraVZug     `json:"bankZieht"`
	Ausgang   []baccaraVAusgang `json:"ausgang"`
}

func TestBaccaraVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../kartenspiele/baccara/baccara-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v baccaraVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if v.Kasse != baccaraKasse || v.Schritt != baccaraSchritt || v.BankMin != baccaraBankMin || v.Pakete != baccaraPakete {
		t.Fatalf("Konstanten: Vektor %d/%d/%d/%d, Server %d/%d/%d/%d",
			v.Kasse, v.Schritt, v.BankMin, v.Pakete, baccaraKasse, baccaraSchritt, baccaraBankMin, baccaraPakete)
	}
	if len(v.Werte) != 13 {
		t.Fatalf("%d Werte, erwartet 13", len(v.Werte))
	}
	for _, f := range v.Werte {
		if got := baccaraWert(f.Karte); got != f.Wert {
			t.Fatalf("Karte %d: %d statt %d", f.Karte, got, f.Wert)
		}
	}
	if len(v.Punkte) != 7 {
		t.Fatalf("%d Punkte-Fälle, erwartet 7", len(v.Punkte))
	}
	for _, f := range v.Punkte {
		if got := baccaraPunkte(f.Karten); got != f.Punkte {
			t.Fatalf("Punkte %v: %d statt %d", f.Karten, got, f.Punkte)
		}
	}
	if len(v.PonteZug) != 8 {
		t.Fatalf("%d Ponte-Fälle, erwartet 8", len(v.PonteZug))
	}
	for _, f := range v.PonteZug {
		if got := baccaraPonteZug(f.Ponte, f.Bank); got != f.Zug {
			t.Fatalf("%s: %q statt %q", f.Name, got, f.Zug)
		}
	}
	if len(v.BankZieht) != 15 {
		t.Fatalf("%d Bank-Fälle, erwartet 15", len(v.BankZieht))
	}
	for _, f := range v.BankZieht {
		if got := baccaraBankZieht(f.Bank, f.Dritte); got != f.Zieht {
			t.Fatalf("%s: %v statt %v", f.Name, got, f.Zieht)
		}
	}
	if len(v.Ausgang) != 4 {
		t.Fatalf("%d Ausgang-Fälle, erwartet 4", len(v.Ausgang))
	}
	for _, f := range v.Ausgang {
		if got := baccaraAusgang(f.Ponte, f.Bank); got != f.Ausgang {
			t.Fatalf("Ponte %d gegen Bank %d: %q statt %q", f.Ponte, f.Bank, got, f.Ausgang)
		}
	}
}

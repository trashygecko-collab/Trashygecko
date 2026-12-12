package main

// Prüft Kartensumme, Namen, Blackjack, Feuer und Ausgang des Servers gegen den
// gemeinsamen Prüfvektor (../kartenspiele/siebzehn/siebzehn-vektor.json). Die
// Regel der Seite steht in siebzehn-regeln.js; weil die Karten bis zum
// Aufdecken geheim sind, bleibt der Server der Schiedsrichter.

import (
	"encoding/json"
	"os"
	"testing"
)

type siebzehnVSumme struct {
	Name   string `json:"name"`
	Karten []int  `json:"karten"`
	Summe  int    `json:"summe"`
}

type siebzehnVName struct {
	Karten []int  `json:"karten"`
	Name   string `json:"name"`
}

type siebzehnVBlackjack struct {
	Karten    []int `json:"karten"`
	Blackjack bool  `json:"blackjack"`
}

type siebzehnVFeuer struct {
	Karten []int `json:"karten"`
	Feuer  bool  `json:"feuer"`
}

type siebzehnVBank struct {
	Summe int  `json:"summe"`
	Zieht bool `json:"zieht"`
}

type siebzehnVAusgang struct {
	Hand    int    `json:"hand"`
	Bank    int    `json:"bank"`
	Ausgang string `json:"ausgang"`
}

type siebzehnVektor struct {
	Hinweis    string               `json:"hinweis"`
	Kasse      int                  `json:"kasse"`
	Schritt    int                  `json:"schritt"`
	BankMin    int                  `json:"bankMin"`
	MaxSpieler int                  `json:"maxSpieler"`
	Summe      []siebzehnVSumme     `json:"summe"`
	Namen      []siebzehnVName      `json:"namen"`
	Blackjack  []siebzehnVBlackjack `json:"blackjack"`
	Feuer      []siebzehnVFeuer     `json:"feuer"`
	Bank       []siebzehnVBank      `json:"bank"`
	Ausgang    []siebzehnVAusgang   `json:"ausgang"`
}

func TestSiebzehnVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../kartenspiele/siebzehn/siebzehn-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v siebzehnVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if v.Kasse != siebzehnKasse || v.Schritt != siebzehnSchritt || v.BankMin != siebzehnBankMin || v.MaxSpieler != siebzehnMaxSpieler {
		t.Fatalf("Konstanten: Vektor %d/%d/%d/%d, Server %d/%d/%d/%d",
			v.Kasse, v.Schritt, v.BankMin, v.MaxSpieler, siebzehnKasse, siebzehnSchritt, siebzehnBankMin, siebzehnMaxSpieler)
	}
	if len(v.Summe) != 8 {
		t.Fatalf("%d Summen-Fälle, erwartet 8", len(v.Summe))
	}
	for _, f := range v.Summe {
		if got := siebzehnSumme(f.Karten); got != f.Summe {
			t.Fatalf("%s: %d statt %d", f.Name, got, f.Summe)
		}
	}
	if len(v.Namen) != 4 {
		t.Fatalf("%d Namen-Fälle, erwartet 4", len(v.Namen))
	}
	for _, f := range v.Namen {
		if got := siebzehnName(f.Karten); got != f.Name {
			t.Fatalf("Namen %v: %q statt %q", f.Karten, got, f.Name)
		}
	}
	if len(v.Blackjack) != 4 {
		t.Fatalf("%d Blackjack-Fälle, erwartet 4", len(v.Blackjack))
	}
	for _, f := range v.Blackjack {
		if got := siebzehnBlackjack(f.Karten); got != f.Blackjack {
			t.Fatalf("Blackjack %v: %v statt %v", f.Karten, got, f.Blackjack)
		}
	}
	if len(v.Feuer) != 4 {
		t.Fatalf("%d Feuer-Fälle, erwartet 4", len(v.Feuer))
	}
	for _, f := range v.Feuer {
		if got := siebzehnFeuer(f.Karten); got != f.Feuer {
			t.Fatalf("Feuer %v: %v statt %v", f.Karten, got, f.Feuer)
		}
	}
	if len(v.Bank) != 5 {
		t.Fatalf("%d Bank-Fälle, erwartet 5", len(v.Bank))
	}
	for _, f := range v.Bank {
		if got := siebzehnBankZieht(f.Summe); got != f.Zieht {
			t.Fatalf("Bank bei %d: %v statt %v", f.Summe, got, f.Zieht)
		}
	}
	if len(v.Ausgang) != 6 {
		t.Fatalf("%d Ausgang-Fälle, erwartet 6", len(v.Ausgang))
	}
	for _, f := range v.Ausgang {
		if got := siebzehnAusgang(f.Hand, f.Bank); got != f.Ausgang {
			t.Fatalf("Hand %d gegen Bank %d: %q statt %q", f.Hand, f.Bank, got, f.Ausgang)
		}
	}
}

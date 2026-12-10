package main

// Prüft Kartenwerte, Ansagen und Rundpunkte des Servers gegen den
// gemeinsamen Prüfvektor (../kartenspiele/sechsundsechzig/
// sechsundsechzig-vektor.json). Die Rechenregel der Seite steht in
// sechsundsechzig-regeln.js; weil die Karten bis zum Stich geheim sind,
// bleibt der Server der Schiedsrichter.

import (
	"encoding/json"
	"os"
	"testing"
)

type ssVektorKarte struct {
	Karte  int `json:"karte"`
	Punkte int `json:"punkte"`
}

type ssVektorAnsage struct {
	Farbe  int `json:"farbe"`
	Trumpf int `json:"trumpf"`
	Wert   int `json:"wert"`
}

type ssVektorFall struct {
	Gesperrt                bool  `json:"gesperrt"`
	Sperrer                 int   `json:"sperrer"`
	GegnerSticheBeimSperren int   `json:"gegnerSticheBeimSperren"`
	Stiche                  []int `json:"stiche"`
	Augen                   []int `json:"augen"`
	Ansage                  []int `json:"ansage"`
	Sieger                  int   `json:"sieger"`
	Punkte                  int   `json:"punkte"`
}

type ssVektorDatei struct {
	Hinweis        string           `json:"hinweis"`
	Ziel           int              `json:"ziel"`
	Bummerl        int              `json:"bummerl"`
	Karten         []ssVektorKarte  `json:"karten"`
	Ansagen        []ssVektorAnsage `json:"ansagen"`
	AnsagenGueltig []struct {
		Stiche   int `json:"stiche"`
		Ansage   int `json:"ansage"`
		Ergebnis int `json:"ergebnis"`
	} `json:"ansagenGueltig"`
	PunkteFuer []ssVektorFall `json:"punkteFuer"`
}

func TestSechsundsechzigVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../kartenspiele/sechsundsechzig/sechsundsechzig-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v ssVektorDatei
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if v.Ziel != sechsundsechzigZiel || v.Bummerl != sechsundsechzigStart {
		t.Fatalf("Vektor %d/%d, Server %d/%d", v.Ziel, v.Bummerl, sechsundsechzigZiel, sechsundsechzigStart)
	}
	if len(v.Karten) != 24 {
		t.Fatalf("%d Karten, erwartet 24", len(v.Karten))
	}
	for _, k := range v.Karten {
		if got := sechsundsechzigPunkte(k.Karte); got != k.Punkte {
			t.Fatalf("Karte %d: %d statt %d", k.Karte, got, k.Punkte)
		}
	}
	for _, a := range v.Ansagen {
		if got := sechsundsechzigAnsageWert(a.Farbe, a.Trumpf); got != a.Wert {
			t.Fatalf("Ansage Farbe %d Trumpf %d: %d statt %d", a.Farbe, a.Trumpf, got, a.Wert)
		}
	}
	if len(v.AnsagenGueltig) != 6 {
		t.Fatalf("%d Ansage-Fälle, erwartet 6", len(v.AnsagenGueltig))
	}
	for _, a := range v.AnsagenGueltig {
		if got := sechsundsechzigAnsageZaehlt(a.Stiche, a.Ansage); got != a.Ergebnis {
			t.Fatalf("Ansage mit %d Stichen (%d): %d statt %d", a.Stiche, a.Ansage, got, a.Ergebnis)
		}
	}
	if len(v.PunkteFuer) != 9 {
		t.Fatalf("%d Punkte-Fälle, erwartet 9", len(v.PunkteFuer))
	}
	for i, f := range v.PunkteFuer {
		g := &SechsundsechzigGame{
			Gesperrt: f.Gesperrt, Sperrer: f.Sperrer,
			GegnerSticheBeimSperren: f.GegnerSticheBeimSperren,
		}
		for s := 0; s < 2; s++ {
			g.Spieler = append(g.Spieler, SechsundsechzigSpieler{
				ID: "p" + string(rune('a'+s)), Name: "P" + string(rune('A'+s)),
				Stiche: f.Stiche[s], Augen: f.Augen[s], Ansage: f.Ansage[s],
			})
		}
		if got := sechsundsechzigPunkteFuer(g, f.Sieger); got != f.Punkte {
			t.Fatalf("Fall %d (Sieger %d): %d statt %d", i, f.Sieger, got, f.Punkte)
		}
	}
}

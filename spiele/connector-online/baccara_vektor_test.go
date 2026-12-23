package main

// Prüft Kartenwerte, Punkte, Ziehungsregeln, Ausgang, Auszahlung und ganze
// Runden des Servers gegen den gemeinsamen Prüfvektor
// (../kartenspiele/baccara/baccara-vektor.json). Die Regeln der Seite stehen
// in baccara-regeln.js; derselbe Vektor hält beide Fassungen gleich.

import (
	"encoding/json"
	"os"
	"reflect"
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

type baccaraVSpieler struct {
	Name    string `json:"name"`
	Spieler int    `json:"spieler"`
	Bank    int    `json:"bank"`
	Zieht   bool   `json:"zieht"`
}

type baccaraVBank struct {
	Name   string `json:"name"`
	Bank   int    `json:"bank"`
	Dritte int    `json:"dritte"`
	Zieht  bool   `json:"zieht"`
}

type baccaraVAusgang struct {
	Spieler int    `json:"spieler"`
	Bank    int    `json:"bank"`
	Ausgang string `json:"ausgang"`
}

type baccaraVGewinn struct {
	Name      string `json:"name"`
	Ziel      string `json:"ziel"`
	Einsatz   int    `json:"einsatz"`
	Ergebnis  string `json:"ergebnis"`
	Ausgang   string `json:"ausgang"`
	Netto     int    `json:"netto"`
	Provision int    `json:"provision"`
}

type baccaraVFall struct {
	Name                  string   `json:"name"`
	SpielerKarten         []int    `json:"spielerKarten"`
	BankKarten            []int    `json:"bankKarten"`
	NaechsteKarten        []int    `json:"naechsteKarten"`
	SpielerKartenErgebnis []int    `json:"spielerKartenErgebnis"`
	BankKartenErgebnis    []int    `json:"bankKartenErgebnis"`
	SpielerPunkte         int      `json:"spielerPunkte"`
	BankPunkte            int      `json:"bankPunkte"`
	Ausgang               string   `json:"ausgang"`
	Verlauf               []string `json:"verlauf"`
}

type baccaraVektor struct {
	Hinweis          string            `json:"hinweis"`
	Kasse            int               `json:"kasse"`
	Schritt          int               `json:"schritt"`
	Pakete           int               `json:"pakete"`
	ProvisionProzent int               `json:"provisionProzent"`
	Auszahlung       map[string]int    `json:"auszahlung"`
	Werte            []baccaraVWert    `json:"werte"`
	Punkte           []baccaraVPunkte  `json:"punkte"`
	SpielerZieht     []baccaraVSpieler `json:"spielerZieht"`
	BankZieht        []baccaraVBank    `json:"bankZieht"`
	Ausgang          []baccaraVAusgang `json:"ausgang"`
	Gewinn           []baccaraVGewinn  `json:"gewinn"`
	Spiele           []baccaraVFall    `json:"spiele"`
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
	if v.Kasse != baccaraKasse || v.Schritt != baccaraSchritt || v.Pakete != baccaraPakete || v.ProvisionProzent != baccaraProvisionProzent {
		t.Fatalf("Konstanten: Vektor %d/%d/%d/%d, Server %d/%d/%d/%d",
			v.Kasse, v.Schritt, v.Pakete, v.ProvisionProzent,
			baccaraKasse, baccaraSchritt, baccaraPakete, baccaraProvisionProzent)
	}
	for ziel, quote := range map[string]int{"spieler": 1, "bank": 1, "unentschieden": 8} {
		if v.Auszahlung[ziel] != quote {
			t.Fatalf("Auszahlung %s: Vektor %d statt %d", ziel, v.Auszahlung[ziel], quote)
		}
	}
	if len(v.Werte) != 52 {
		t.Fatalf("%d Werte, erwartet 52", len(v.Werte))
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
	if len(v.SpielerZieht) != 12 {
		t.Fatalf("%d Spieler-Fälle, erwartet 12", len(v.SpielerZieht))
	}
	for _, f := range v.SpielerZieht {
		if got := baccaraSpielerZieht(f.Spieler, f.Bank); got != f.Zieht {
			t.Fatalf("%s: %v statt %v", f.Name, got, f.Zieht)
		}
	}
	if len(v.BankZieht) != 88 {
		t.Fatalf("%d Bank-Fälle, erwartet 88", len(v.BankZieht))
	}
	for _, f := range v.BankZieht {
		if got := baccaraBankZieht(f.Bank, f.Dritte); got != f.Zieht {
			t.Fatalf("%s: %v statt %v", f.Name, got, f.Zieht)
		}
	}
	if len(v.Ausgang) != 6 {
		t.Fatalf("%d Ausgang-Fälle, erwartet 6", len(v.Ausgang))
	}
	for _, f := range v.Ausgang {
		if got := baccaraAusgang(f.Spieler, f.Bank); got != f.Ausgang {
			t.Fatalf("Spieler %d gegen Bank %d: %q statt %q", f.Spieler, f.Bank, got, f.Ausgang)
		}
	}
	if len(v.Gewinn) != 10 {
		t.Fatalf("%d Gewinn-Fälle, erwartet 10", len(v.Gewinn))
	}
	for _, f := range v.Gewinn {
		aus, netto, prov := baccaraGewinn(f.Ziel, f.Einsatz, f.Ergebnis)
		if aus != f.Ausgang || netto != f.Netto || prov != f.Provision {
			t.Fatalf("%s: %s/%d/%d statt %s/%d/%d", f.Name, aus, netto, prov, f.Ausgang, f.Netto, f.Provision)
		}
	}
	if len(v.Spiele) != 14 {
		t.Fatalf("%d Spiel-Fälle, erwartet 14", len(v.Spiele))
	}
	for _, f := range v.Spiele {
		sp := append([]int{}, f.SpielerKarten...)
		bk := append([]int{}, f.BankKarten...)
		naechste := append([]int{}, f.NaechsteKarten...)
		nimm := func() int {
			if len(naechste) == 0 {
				t.Fatalf("%s: Vektor liefert zu wenige Karten", f.Name)
			}
			k := naechste[0]
			naechste = naechste[1:]
			return k
		}
		ps, pb := baccaraPunkte(sp), baccaraPunkte(bk)
		if ps < 8 && pb < 8 {
			if baccaraSpielerZieht(ps, pb) {
				sp = append(sp, nimm())
			}
			dritte := -1
			if len(sp) >= 3 {
				dritte = baccaraWert(sp[2])
			}
			if baccaraBankZieht(pb, dritte) {
				bk = append(bk, nimm())
			}
		}
		ps, pb = baccaraPunkte(sp), baccaraPunkte(bk)
		aus := baccaraAusgang(ps, pb)
		if !reflect.DeepEqual(sp, f.SpielerKartenErgebnis) || !reflect.DeepEqual(bk, f.BankKartenErgebnis) {
			t.Fatalf("%s: Karten %v/%v statt %v/%v", f.Name, sp, bk, f.SpielerKartenErgebnis, f.BankKartenErgebnis)
		}
		if ps != f.SpielerPunkte || pb != f.BankPunkte || aus != f.Ausgang {
			t.Fatalf("%s: %d:%d %s statt %d:%d %s", f.Name, ps, pb, aus, f.SpielerPunkte, f.BankPunkte, f.Ausgang)
		}
		if len(f.Verlauf) == 0 {
			t.Fatalf("%s: Verlauf fehlt", f.Name)
		}
	}
}

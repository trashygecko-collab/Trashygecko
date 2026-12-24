package main

/* Prüfvektor für Kniffel (spiele/wuerfelspiele/kniffel/kniffel-vektor.json).

   Die Punkte rechnet die Spielseite (kniffel-regeln.js); das prüft
   arbeit/kniffel_regeln_pruefen.js. Der Server hält noch die Feldreihenfolge,
   den Höchstwert je Feld, den oberen Block, die offenen Felder und das
   Gesamt – genau diese Teile prüft dieser Test gegen denselben Vektor. */

import (
	"encoding/json"
	"os"
	"testing"
)

type kniffelVektorBlatt struct {
	Punkte       map[string]*int `json:"punkte"`
	KniffelBonus int             `json:"kniffelBonus"`
	Gesamt       int             `json:"gesamt"`
	ObererTeil   int             `json:"obererTeil"`
	Offen        int             `json:"offen"`
}

type kniffelVektor struct {
	Kategorien  []string             `json:"kategorien"`
	Hoechstwert map[string]int       `json:"hoechstwert"`
	Gesamt      []kniffelVektorBlatt `json:"gesamt"`
}

func TestKniffelVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../wuerfelspiele/kniffel/kniffel-vektor.json")
	if err != nil {
		t.Fatalf("Vektor nicht lesbar: %v", err)
	}
	var v kniffelVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor nicht lesbar: %v", err)
	}
	if len(v.Kategorien) == 0 || len(v.Hoechstwert) == 0 || len(v.Gesamt) == 0 {
		t.Fatalf("Vektor ist leer")
	}

	// Reihenfolge: sie entscheidet, welches Feld bei Gleichstand zuerst kommt.
	if len(v.Kategorien) != len(kniffelCategories) {
		t.Fatalf("Felder: Server %d, Vektor %d", len(kniffelCategories), len(v.Kategorien))
	}
	for i, id := range v.Kategorien {
		if kniffelCategories[i] != id {
			t.Errorf("Feld %d: Server %q, Vektor %q", i, kniffelCategories[i], id)
		}
	}

	// Höchstwert: der Server lehnt alles darüber ab.
	if len(v.Hoechstwert) != len(kniffelHoechstwert) {
		t.Fatalf("Höchstwerte: Server %d, Vektor %d", len(kniffelHoechstwert), len(v.Hoechstwert))
	}
	for _, id := range kniffelCategories {
		if kniffelHoechstwert[id] != v.Hoechstwert[id] {
			t.Errorf("%s: Server %d, Vektor %d", id, kniffelHoechstwert[id], v.Hoechstwert[id])
		}
	}

	// Gesamt, oberer Block und offene Felder.
	for i, b := range v.Gesamt {
		p := KniffelPlayer{Scores: b.Punkte, KniffelBonus: b.KniffelBonus}
		if got := kniffelTotal(p); got != b.Gesamt {
			t.Errorf("Blatt %d: Gesamt %d statt %d", i, got, b.Gesamt)
		}
		if got := kniffelUpper(p); got != b.ObererTeil {
			t.Errorf("Blatt %d: oberer Teil %d statt %d", i, got, b.ObererTeil)
		}
		if got := kniffelRemaining(p); got != b.Offen {
			t.Errorf("Blatt %d: offen %d statt %d", i, got, b.Offen)
		}
	}
}

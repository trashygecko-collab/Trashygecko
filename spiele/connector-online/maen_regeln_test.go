package main

import (
	"testing"
)

func maenTestStand() *maenStand {
	return &maenStand{
		Spieler: []maenFigurStand{
			{Farbe: "red", Name: "A", Mensch: true, Figuren: []int{-1, -1, -1, -1}},
			{Farbe: "yellow", Name: "B", Mensch: true, Figuren: []int{-1, -1, -1, -1}},
		},
		Sieger: -1,
	}
}

func TestMaenNurSechsBringtRaus(t *testing.T) {
	z := maenTestStand()
	if zuege := maenZuege(z, 0, 5); len(zuege) != 0 {
		t.Fatalf("Fünf darf nicht herausziehen: %v", zuege)
	}
	if zuege := maenZuege(z, 0, 6); len(zuege) != 1 || zuege[0].Ziel != 0 {
		t.Fatalf("Sechs muss genau eine Figur auf A stellen: %v", zuege)
	}
}

func TestMaenSchlagenUndSechsBehaeltZug(t *testing.T) {
	z := maenTestStand()
	z.Spieler[0].Figuren = []int{10, -1, -1, -1}
	// B steht auf demselben Rundwegfeld wie A nach einem Schritt.
	feld := maenFeldVon(z, 0, 11)
	for i := range z.Spieler[1].Figuren {
		z.Spieler[1].Figuren[i] = -1
	}
	z.Spieler[1].Figuren[0] = (feld - maenStartFeld["yellow"] + 40) % 40
	z.Wurf = 1
	g := &SyncGame{Spieler: []SyncSpieler{{ID: "a"}, {ID: "b"}}, Status: "active", Version: 1}
	if err := maenZiehen(g, z, 0); err != nil {
		t.Fatal(err)
	}
	if z.Spieler[1].Figuren[0] != -1 {
		t.Fatalf("Gegner wurde nicht geschlagen: %v", z.Spieler[1].Figuren)
	}
	if z.AmZug != 1 {
		t.Fatalf("Nach einer Eins muss B am Zug sein: %d", z.AmZug)
	}

	z.AmZug = 0
	z.Wurf = 6
	z.Spieler[0].Figuren = []int{20, -1, -1, -1}

	if err := maenZiehen(g, z, 1); err != nil {
		t.Fatal(err)
	}
	if z.AmZug != 0 || !z.Zusatz || z.Wurf != 0 {
		t.Fatalf("Nach einer Sechs muss A erneut würfeln: %+v", z)
	}
}

func TestMaenDreiFehlversucheDannWeiter(t *testing.T) {
	z := maenTestStand()
	g := &SyncGame{Spieler: []SyncSpieler{{ID: "a"}, {ID: "b"}}, Status: "active"}
	for i := 0; i < 2; i++ {
		if err := maenWurf(g, z, 4); err != nil {
			t.Fatal(err)
		}
		if z.AmZug != 0 || z.Versuche != i+1 {
			t.Fatalf("Versuch %d: AmZug=%d Versuche=%d", i+1, z.AmZug, z.Versuche)
		}
	}
	if err := maenWurf(g, z, 4); err != nil {
		t.Fatal(err)
	}
	if z.AmZug != 1 {
		t.Fatalf("Nach drei Fehlversuchen muss B am Zug sein: %d", z.AmZug)
	}
}

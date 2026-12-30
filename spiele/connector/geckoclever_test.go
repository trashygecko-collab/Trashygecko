package main

import "testing"

func TestGeckoCleverKette(t *testing.T) {
	g := GeckoCleverGame{Spieler: make([]GeckoCleverSpieler, 2)}
	g.begin()
	if !g.play(0, -4, -1, 1) {
		t.Fatal("Wurf")
	}
	p := &g.Spieler[0]
	for j := 0; j < 4; j++ {
		p.entry(0, j, cleverYellow[j])
	}
	p.entry(1, 0, 2)
	p.entry(1, 1, 7)
	if !g.play(0, -10, 11, p.Revision) || p.Gifts[7] != 1 || g.play(0, -10, 11, p.Revision) || !g.play(0, -17, 2, p.Revision) {
		t.Fatal(p.Gifts)
	}
	if p.Score[0] != 21 || p.Score[1] != 22 || p.Score[2] != 3 {
		t.Fatal(p.Score)
	}
}
func TestGeckoCleverVorgedruckt(t *testing.T) {
	g := GeckoCleverGame{Spieler: make([]GeckoCleverSpieler, 2)}
	g.begin()
	p := &g.Spieler[0]
	p.entry(0, 0, cleverYellow[0])
	p.entry(0, 1, cleverYellow[1])
	if p.Score[0] != 6 || p.Gifts[0] != 0 {
		t.Fatal(p.Score, p.Gifts)
	}
	p.entry(0, 2, cleverYellow[2])
	if p.Score[0] != 18 || p.Gifts[0] != 1 {
		t.Fatal("Reihe mit vorgedrucktem Kreuz", p.Score, p.Gifts)
	}
	p.entry(0, 3, cleverYellow[3])
	p.entry(0, 6, cleverYellow[6])
	if p.Score[0] != 30 || p.Gifts[3] != 1 {
		t.Fatal("Spalte mit vorgedrucktem Kreuz", p.Score, p.Gifts)
	}
}
func TestGeckoCleverErsterWurf(t *testing.T) {
	g := GeckoCleverGame{Spieler: make([]GeckoCleverSpieler, 2)}
	g.begin()
	p := &g.Spieler[0]
	if g.Throws != -1 || g.Dice != [6]int{} {
		t.Fatal("Neues Spiel muss ungewürfelt sein", g.Throws, g.Dice)
	}
	if g.play(0, 0, 0, p.Revision) || g.play(0, -3, -1, p.Revision) || g.play(0, -1, -1, p.Revision) {
		t.Fatal("Vor dem ersten Wurf darf nichts gewählt oder beendet werden")
	}
	if !g.play(0, -4, -1, p.Revision) || g.Throws != 0 {
		t.Fatal("Würfeln", g.Throws)
	}
	for _, v := range g.Dice {
		if v < 1 || v > 6 {
			t.Fatal("Augenzahlen", g.Dice)
		}
	}
	if g.play(0, -4, -1, p.Revision) {
		t.Fatal("Zweiter Erststartwurf")
	}
}
func TestGeckoCleverRestwahl(t *testing.T) {
	g := GeckoCleverGame{Spieler: make([]GeckoCleverSpieler, 4)}
	g.begin()
	p := &g.Spieler[0]
	if !g.play(0, -4, -1, p.Revision) {
		t.Fatal("Wurf")
	}
	g.Dice = [6]int{4, 1, 2, 5, 6, 3}
	if !g.play(0, 0, 40, p.Revision) || !g.Silver[1] || !g.Silver[5] || g.Silver[4] || g.play(0, 1, 1, p.Revision) {
		t.Fatal(g.Silver)
	}
	if !g.play(0, -3, -1, p.Revision) {
		t.Fatal("Ende")
	}
	for _, i := range []int{2, 3, 1} {
		if !g.play(i, 1, 31, 1) || g.play(i, 1, 31, 1) || !g.play(i, -3, -1, 2) {
			t.Fatal(i)
		}
	}
	if g.Zug != 1 || g.Throws != -1 || g.Dice != [6]int{} {
		t.Fatal("Nächster Zug muss ungewürfelt beginnen", g.Zug, g.Throws, g.Dice)
	}
}

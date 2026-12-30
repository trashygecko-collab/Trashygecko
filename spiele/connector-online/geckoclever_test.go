package main

import "testing"

func TestGeckoCleverKette(t *testing.T) {
	g := GeckoCleverGame{Spieler: make([]GeckoCleverSpieler, 2)}
	g.begin()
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
func TestGeckoCleverRestwahl(t *testing.T) {
	g := GeckoCleverGame{Spieler: make([]GeckoCleverSpieler, 4)}
	g.begin()
	g.Dice = [6]int{4, 1, 2, 5, 6, 3}
	if !g.play(0, 0, 5, 1) || !g.Silver[1] || !g.Silver[5] || g.Silver[4] || g.play(0, 1, 1, 2) {
		t.Fatal(g.Silver)
	}
	if !g.play(0, -3, -1, 2) {
		t.Fatal("Ende")
	}
	for _, i := range []int{2, 3, 1} {
		if !g.play(i, 1, 31, 1) || g.play(i, 1, 31, 1) || !g.play(i, -3, -1, 2) {
			t.Fatal(i)
		}
	}
	if g.Zug != 1 {
		t.Fatal(g.Zug)
	}
}

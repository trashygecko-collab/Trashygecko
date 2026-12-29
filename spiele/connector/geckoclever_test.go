package main

import "testing"

func TestGeckoCleverKette(t *testing.T) {
	var p GeckoCleverSpieler
	for c := 0; c < 5; c++ {
		p.entry(c, 2)
		p.entry(c, 5)
	}
	if p.Score != [5]int{14, 8, 9, 7, 12} || p.Punkte != 64 {
		t.Fatal(p.Score, p.Punkte)
	}
	p.entry(0, 4)
	if p.Extra != 5 || p.Anzahl != [5]int{4, 3, 3, 3, 3} || p.Werte[1][2] != 3 || p.Werte[0][3] != 3 {
		t.Fatal(p.Extra, p.Anzahl)
	}
}
func TestGeckoCleverRestwahl(t *testing.T) {
	for n := 2; n <= 4; n++ {
		g := GeckoCleverGame{Spieler: make([]GeckoCleverSpieler, n)}
		g.begin()
		for turn := 0; turn < n*g.Limit; turn++ {
			i := g.Zug
			g.Dice = [6]int{2, 4, 1, 6, 2, 2}
			r := g.Spieler[i].Revision
			if !g.play(i, 0, 0, r) || g.play(i, 2, 2, r) || g.play(i, 1, 1, r+1) || !g.play(i, 2, 2, r+1) {
				t.Fatal("Reihenfolge")
			}
			for k := 1; k < n; k++ {
				j := (i + k) % n
				rev := g.Spieler[j].Revision
				if g.play(j, 0, 0, rev) || !g.play(j, 5, 4, rev) || g.play(j, 5, 4, rev) {
					t.Fatal("Restwahl", j)
				}
			}
		}
		if g.Status != "ende" {
			t.Fatal(g.Status)
		}
		g.begin()
		if g.Runde != 1 || g.Spieler[0].Punkte != 0 {
			t.Fatal("Revanche")
		}
	}
}

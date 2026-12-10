package main

// Prüft die Backgammon-Regeln des Servers gegen den gemeinsamen Prüfvektor
// (../brettspiele/backgammon/backgammon-vektor.json). Die Seite rechnet
// dieselben Regeln in backgammon-regeln.js. Zustand im Vektor kompakt:
// 24 Punktzahlen (positiv Spieler 0), dann |bar0 bar1|off0 off1.

import (
	"encoding/json"
	"os"
	"sort"
	"strconv"
	"strings"
	"testing"
)

type bgVHome struct {
	Name   string `json:"name"`
	State  string `json:"state"`
	Player int    `json:"player"`
	Wert   bool   `json:"wert"`
}

type bgVMoves struct {
	Name   string  `json:"name"`
	State  string  `json:"state"`
	Player int     `json:"player"`
	Die    int     `json:"die"`
	Zuege  [][]int `json:"zuege"`
}

type bgVApply struct {
	Name   string `json:"name"`
	State  string `json:"state"`
	Player int    `json:"player"`
	Von    int    `json:"von"`
	Nach   int    `json:"nach"`
	Danach string `json:"danach"`
}

type bgVHasMove struct {
	Name   string `json:"name"`
	State  string `json:"state"`
	Player int    `json:"player"`
	Dice   []int  `json:"dice"`
	Wert   bool   `json:"wert"`
}

type bgVSieger struct {
	Name   string `json:"name"`
	State  string `json:"state"`
	Winner int    `json:"winner"`
	Art    string `json:"art"`
	Mult   int    `json:"mult"`
}

type bgVektor struct {
	Hinweis string       `json:"hinweis"`
	Start   string       `json:"start"`
	Home    []bgVHome    `json:"home"`
	Moves   []bgVMoves   `json:"moves"`
	Apply   []bgVApply   `json:"apply"`
	HasMove []bgVHasMove `json:"hasMove"`
	Sieger  []bgVSieger  `json:"sieger"`
}

func bgVLesen(t *testing.T) bgVektor {
	t.Helper()
	roh, err := os.ReadFile("../brettspiele/backgammon/backgammon-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v bgVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	return v
}

func bgVZustand(s string) ([]int, [2]int, [2]int) {
	teile := strings.Split(s, "|")
	if len(teile) != 3 {
		panic("Zustand kaputt: " + s)
	}
	zahl := func(text string) []int {
		felder := strings.Fields(text)
		out := make([]int, len(felder))
		for i, f := range felder {
			n, err := strconv.Atoi(f)
			if err != nil {
				panic("Zahl kaputt: " + f)
			}
			out[i] = n
		}
		return out
	}
	points := zahl(teile[0])
	bar := zahl(teile[1])
	off := zahl(teile[2])
	var b, o [2]int
	copy(b[:], bar)
	copy(o[:], off)
	return points, b, o
}

func bgVText(points []int, bar, off [2]int) string {
	zahlen := make([]string, 24)
	for i, n := range points {
		zahlen[i] = strconv.Itoa(n)
	}
	return strings.Join(zahlen, " ") + "|" + strconv.Itoa(bar[0]) + " " + strconv.Itoa(bar[1]) +
		"|" + strconv.Itoa(off[0]) + " " + strconv.Itoa(off[1])
}

func TestBackgammonVektorStimmt(t *testing.T) {
	v := bgVLesen(t)
	if got := bgVText(bgInitialPoints(), [2]int{}, [2]int{}); got != v.Start {
		t.Fatalf("Grundstellung: %q statt %q", got, v.Start)
	}
	if len(v.Home) != 4 || len(v.Moves) != 11 || len(v.Apply) != 5 || len(v.HasMove) != 3 || len(v.Sieger) != 6 {
		t.Fatalf("Fallzahl: %d/%d/%d/%d/%d", len(v.Home), len(v.Moves), len(v.Apply), len(v.HasMove), len(v.Sieger))
	}

	for _, f := range v.Home {
		points, bar, _ := bgVZustand(f.State)
		if got := bgIsHome(points, bar, f.Player); got != f.Wert {
			t.Fatalf("%s: Heimat %v statt %v", f.Name, got, f.Wert)
		}
	}

	for _, f := range v.Moves {
		points, bar, _ := bgVZustand(f.State)
		got := bgLegalMoves(points, bar, f.Player, f.Die)
		paare := make([][2]int, 0, len(got))
		for _, m := range got {
			paare = append(paare, [2]int{m.From, m.To})
		}
		sort.Slice(paare, func(i, j int) bool {
			if paare[i][0] != paare[j][0] {
				return paare[i][0] < paare[j][0]
			}
			return paare[i][1] < paare[j][1]
		})
		if len(paare) != len(f.Zuege) {
			t.Fatalf("%s: %d Züge statt %d", f.Name, len(paare), len(f.Zuege))
		}
		for i := range paare {
			if paare[i][0] != f.Zuege[i][0] || paare[i][1] != f.Zuege[i][1] {
				t.Fatalf("%s: Zug %v statt %v", f.Name, paare[i], f.Zuege[i])
			}
		}
	}

	for _, f := range v.Apply {
		points, bar, off := bgVZustand(f.State)
		np, nb, no := bgApply(points, bar, off, f.Player, bgMove{From: f.Von, To: f.Nach, Die: 1})
		if got := bgVText(np, nb, no); got != f.Danach {
			t.Fatalf("%s: %q statt %q", f.Name, got, f.Danach)
		}
	}

	for _, f := range v.HasMove {
		points, bar, _ := bgVZustand(f.State)
		dice := make([]bgDie, len(f.Dice))
		for i, wert := range f.Dice {
			dice[i] = bgDie{Value: wert}
		}
		if got := bgHasMove(points, bar, f.Player, dice); got != f.Wert {
			t.Fatalf("%s: Zug möglich %v statt %v", f.Name, got, f.Wert)
		}
	}

	for _, f := range v.Sieger {
		points, bar, off := bgVZustand(f.State)
		g := &BackgammonGame{Points: points, Bar: bar, Off: off, Player: f.Winner, Status: "active"}
		bgFinish(g)
		soll := "red"
		if f.Winner == 1 {
			soll = "blue"
		}
		if g.Winner != soll || g.Multiplier != f.Mult {
			t.Fatalf("%s: %s mit %d statt %s mit %d", f.Name, g.Winner, g.Multiplier, soll, f.Mult)
		}
	}
}

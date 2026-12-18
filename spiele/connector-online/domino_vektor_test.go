package main

// Prüft die Domino-Regeln des Servers gegen spiele/brettspiele/domino/domino-vektor.json.
// Dieselben Fälle prüft arbeit/domino_regeln_pruefen.js am Regelmodul der Seite.

import (
	"encoding/json"
	"os"
	"reflect"
	"strconv"
	"testing"
)

type dominoVektorZustand struct {
	Kette      [][2]int   `json:"kette"`
	Enden      [2]int     `json:"enden"`
	Vorrat     [][2]int   `json:"vorrat"`
	Haende     [][][2]int `json:"haende"`
	Zug        int        `json:"zug"`
	Punkte     []int      `json:"punkte"`
	Runden     []int      `json:"runden"`
	Status     string     `json:"status"`
	Gewinner   int        `json:"gewinner"`
	StartSitz  int        `json:"startSitz"`
	StartStein [2]int     `json:"startStein"`
	StartIndex int        `json:"startIndex"`
}

type dominoVektorFall struct {
	Titel    string              `json:"titel"`
	Zustand  dominoVektorZustand `json:"zustand"`
	Sitz     int                 `json:"sitz"`
	Stein    [2]int              `json:"stein"`
	Seite    string              `json:"seite"`
	Erwartet json.RawMessage     `json:"erwartet"`
}

type dominoVektorErwartet struct {
	Fehler    string   `json:"fehler"`
	Kette     [][2]int `json:"kette"`
	Enden     [2]int   `json:"enden"`
	Zug       int      `json:"zug"`
	Status    string   `json:"status"`
	Gewinner  int      `json:"gewinner"`
	Punkte    []int    `json:"punkte"`
	Runden    []int    `json:"runden"`
	Hand0      int      `json:"hand0"`
	Vorrat     int      `json:"vorrat"`
	Stein      [2]int   `json:"stein"`
	Passt      bool     `json:"passt"`
	Blockiert  bool     `json:"blockiert"`
	StartIndex int      `json:"startIndex"`
}

type dominoVektorEroeffnung struct {
	Haende   [][][2]int `json:"haende"`
	Erwartet *struct {
		Sitz  int    `json:"sitz"`
		Stein [2]int `json:"stein"`
	} `json:"erwartet"`
}

type dominoVektorBeenden struct {
	Haende   [][][2]int `json:"haende"`
	Punkte   []int      `json:"punkte"`
	Runden   []int      `json:"runden"`
	Gewinner int        `json:"gewinner"`
	Erwartet struct {
		Gewinner      int    `json:"gewinner"`
		Punkte        int    `json:"punkte"`
		Unentschieden bool   `json:"unentschieden"`
		PunkteNach    []int  `json:"punkteNach"`
		RundenNach    []int  `json:"rundenNach"`
		Status        string `json:"status"`
	} `json:"erwartet"`
}

type dominoVektor struct {
	Passt      []dominoVektorFall       `json:"passt"`
	KannLegen  []dominoVektorFall       `json:"kannLegen"`
	Seiten     []dominoVektorFall       `json:"seiten"`
	Eroeffnung []dominoVektorEroeffnung `json:"eroeffnung"`
	Legen      []dominoVektorFall       `json:"legen"`
	Ziehen     []dominoVektorFall       `json:"ziehen"`
	Passen     []dominoVektorFall       `json:"passen"`
	Beenden    []dominoVektorBeenden    `json:"beenden"`
}

// dominoVektorSpiel baut einen Spielstand aus einem Vektorfall.
func dominoVektorSpiel(z dominoVektorZustand) *DominoGame {
	g := &DominoGame{Kette: z.Kette, Enden: z.Enden, Zug: z.Zug, Status: z.Status, vorrat: z.Vorrat,
		StartSitz: z.StartSitz, StartStein: z.StartStein, StartIndex: z.StartIndex}
	g.Spieler = make([]DominoSpieler, len(z.Haende))
	for i := range g.Spieler {
		g.Spieler[i].ID = strconv.Itoa(i)
		g.Spieler[i].Hand = z.Haende[i]
		g.Spieler[i].Anzahl = len(z.Haende[i])
		if i < len(z.Punkte) {
			g.Spieler[i].Punkte = z.Punkte[i]
		}
		if i < len(z.Runden) {
			g.Spieler[i].Runden = z.Runden[i]
		}
	}
	return g
}

func dominoVektorSitz(g *DominoGame) int {
	if g.Sieger == "" {
		return -1
	}
	for i := range g.Spieler {
		if g.Spieler[i].ID == g.Sieger {
			return i
		}
	}
	return -1
}

func dominoVektorZahlen(g *DominoGame) ([]int, []int) {
	punkte := make([]int, len(g.Spieler))
	runden := make([]int, len(g.Spieler))
	for i := range g.Spieler {
		punkte[i] = g.Spieler[i].Punkte
		runden[i] = g.Spieler[i].Runden
	}
	return punkte, runden
}

func dominoVektorLies(t *testing.T, roh json.RawMessage) dominoVektorErwartet {
	t.Helper()
	var e dominoVektorErwartet
	if err := json.Unmarshal(roh, &e); err != nil {
		t.Fatalf("Erwartung lesen: %v", err)
	}
	return e
}

func dominoVektorBool(t *testing.T, roh json.RawMessage) bool {
	t.Helper()
	var b bool
	if err := json.Unmarshal(roh, &b); err != nil {
		t.Fatalf("Erwartung lesen: %v", err)
	}
	return b
}

func TestDominoVektorStimmt(t *testing.T) {
	daten, err := os.ReadFile("../brettspiele/domino/domino-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v dominoVektor
	if err := json.Unmarshal(daten, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}

	for i, f := range v.Passt {
		if got := dominoVektorSpiel(f.Zustand).dominoPasstAn(f.Stein); got != dominoVektorBool(t, f.Erwartet) {
			t.Errorf("passt[%d]: %v", i, got)
		}
	}
	for i, f := range v.KannLegen {
		if got := dominoVektorSpiel(f.Zustand).dominoKannLegen(f.Sitz); got != dominoVektorBool(t, f.Erwartet) {
			t.Errorf("kannLegen[%d]: %v", i, got)
		}
	}
	for i, f := range v.Seiten {
		var e []string
		if err := json.Unmarshal(f.Erwartet, &e); err != nil {
			t.Fatalf("Erwartung lesen: %v", err)
		}
		sp := dominoVektorSpiel(f.Zustand)
		got := sp.dominoSeiten(f.Sitz, f.Stein)
		if got == nil {
			got = []string{}
		}
		if !reflect.DeepEqual(got, e) {
			t.Errorf("seiten[%d]: %v, erwartet %v", i, got, e)
		}
	}

	for i, f := range v.Eroeffnung {
		sitz, stein, ok := dominoEroeffnungFinden(f.Haende)
		if f.Erwartet == nil {
			if ok {
				t.Errorf("eroeffnung[%d]: %d/%v gefunden, erwartet nichts", i, sitz, stein)
			}
			continue
		}
		if !ok || sitz != f.Erwartet.Sitz || stein != f.Erwartet.Stein {
			t.Errorf("eroeffnung[%d]: %d/%v ok=%v, erwartet %d/%v", i, sitz, stein, ok, f.Erwartet.Sitz, f.Erwartet.Stein)
		}
	}

	for i, f := range v.Legen {
		e := dominoVektorLies(t, f.Erwartet)
		g := dominoVektorSpiel(f.Zustand)
		fehler := g.dominoLegen(f.Sitz, f.Stein, f.Seite)
		if fehler != e.Fehler {
			t.Errorf("legen[%d] %s: Fehler %q, erwartet %q", i, f.Titel, fehler, e.Fehler)
			continue
		}
		if e.Fehler != "" {
			continue
		}
		if !reflect.DeepEqual(g.Kette, e.Kette) || g.Enden != e.Enden {
			t.Errorf("legen[%d] %s: Kette %v Enden %v, erwartet %v %v", i, f.Titel, g.Kette, g.Enden, e.Kette, e.Enden)
		}
		if g.Zug != e.Zug || g.Status != e.Status || dominoVektorSitz(g) != e.Gewinner {
			t.Errorf("legen[%d] %s: Zug %d Status %q Sieger %d", i, f.Titel, g.Zug, g.Status, dominoVektorSitz(g))
		}
		punkte, runden := dominoVektorZahlen(g)
		if !reflect.DeepEqual(punkte, e.Punkte) || !reflect.DeepEqual(runden, e.Runden) {
			t.Errorf("legen[%d] %s: Punkte %v Runden %v, erwartet %v %v", i, f.Titel, punkte, runden, e.Punkte, e.Runden)
		}
		if len(g.Spieler[f.Sitz].Hand) != e.Hand0 {
			t.Errorf("legen[%d] %s: Hand %d Steine, erwartet %d", i, f.Titel, len(g.Spieler[f.Sitz].Hand), e.Hand0)
		}
		if g.StartIndex != e.StartIndex {
			t.Errorf("legen[%d] %s: StartIndex %d, erwartet %d", i, f.Titel, g.StartIndex, e.StartIndex)
		}
	}

	for i, f := range v.Ziehen {
		e := dominoVektorLies(t, f.Erwartet)
		g := dominoVektorSpiel(f.Zustand)
		oben := [2]int{-1, -1}
		if len(f.Zustand.Vorrat) > 0 {
			oben = f.Zustand.Vorrat[0]
		}
		fehler := g.dominoZiehen(f.Sitz)
		if fehler != e.Fehler {
			t.Errorf("ziehen[%d] %s: Fehler %q, erwartet %q", i, f.Titel, fehler, e.Fehler)
			continue
		}
		if e.Fehler != "" {
			continue
		}
		if oben != e.Stein || g.dominoPasstJetzt(f.Sitz, oben) != e.Passt {
			t.Errorf("ziehen[%d] %s: Stein %v passt %v", i, f.Titel, oben, g.dominoPasstJetzt(f.Sitz, oben))
		}
		if g.Zug != e.Zug || len(g.vorrat) != e.Vorrat || len(g.Spieler[f.Sitz].Hand) != e.Hand0 {
			t.Errorf("ziehen[%d] %s: Zug %d Vorrat %d Hand %d", i, f.Titel, g.Zug, len(g.vorrat), len(g.Spieler[f.Sitz].Hand))
		}
	}

	for i, f := range v.Passen {
		e := dominoVektorLies(t, f.Erwartet)
		g := dominoVektorSpiel(f.Zustand)
		fehler := g.dominoPassen(f.Sitz)
		if fehler != e.Fehler {
			t.Errorf("passen[%d] %s: Fehler %q, erwartet %q", i, f.Titel, fehler, e.Fehler)
			continue
		}
		if e.Fehler != "" {
			continue
		}
		if (g.Status == "ende") != e.Blockiert {
			t.Errorf("passen[%d] %s: gesperrt %v", i, f.Titel, g.Status == "ende")
		}
		if g.Zug != e.Zug || g.Status != e.Status || dominoVektorSitz(g) != e.Gewinner {
			t.Errorf("passen[%d] %s: Zug %d Status %q Sieger %d", i, f.Titel, g.Zug, g.Status, dominoVektorSitz(g))
		}
		punkte, runden := dominoVektorZahlen(g)
		if !reflect.DeepEqual(punkte, e.Punkte) || !reflect.DeepEqual(runden, e.Runden) {
			t.Errorf("passen[%d] %s: Punkte %v Runden %v, erwartet %v %v", i, f.Titel, punkte, runden, e.Punkte, e.Runden)
		}
	}

	for i, f := range v.Beenden {
		g := dominoVektorSpiel(dominoVektorZustand{Haende: f.Haende, Punkte: f.Punkte, Runden: f.Runden, Status: "spiel"})
		g.dominoBeenden(f.Gewinner, "Test.")
		punkte, runden := dominoVektorZahlen(g)
		if g.Status != f.Erwartet.Status || dominoVektorSitz(g) != f.Erwartet.Gewinner {
			t.Errorf("beenden[%d]: Status %q Sieger %d, erwartet %q %d", i, g.Status, dominoVektorSitz(g), f.Erwartet.Status, f.Erwartet.Gewinner)
		}
		if !reflect.DeepEqual(punkte, f.Erwartet.PunkteNach) || !reflect.DeepEqual(runden, f.Erwartet.RundenNach) {
			t.Errorf("beenden[%d]: Punkte %v Runden %v, erwartet %v %v", i, punkte, runden, f.Erwartet.PunkteNach, f.Erwartet.RundenNach)
		}
		if f.Erwartet.Unentschieden && g.Sieger != "" {
			t.Errorf("beenden[%d]: Unentschieden, aber Sieger %q", i, g.Sieger)
		}
	}
}

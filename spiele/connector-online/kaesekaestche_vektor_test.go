package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

type kaeseKaestenFall struct {
	Titel  string   `json:"titel"`
	R      int      `json:"r"`
	C      int      `json:"c"`
	H      []string `json:"h"`
	V      []string `json:"v"`
	Fertig bool     `json:"fertig"`
}

type kaeseZugErwartet struct {
	H           []string `json:"h"`
	V           []string `json:"v"`
	Boxes       []string `json:"boxes"`
	Geschlossen int      `json:"geschlossen"`
	Rot         int      `json:"rot"`
	Blau        int      `json:"blau"`
}

type kaeseZugFall struct {
	Titel    string           `json:"titel"`
	Farbe    string           `json:"farbe"`
	Typ      string           `json:"typ"`
	R        int              `json:"r"`
	C        int              `json:"c"`
	H        []string         `json:"h"`
	V        []string         `json:"v"`
	Boxes    []string         `json:"boxes"`
	Erwartet kaeseZugErwartet `json:"erwartet"`
}

type kaeseVektor struct {
	Rows    int                `json:"rows"`
	Cols    int                `json:"cols"`
	Kaesten []kaeseKaestenFall `json:"kaesten"`
	Zuege   []kaeseZugFall     `json:"zuege"`
}

func kaeseVektorLesen(t *testing.T) kaeseVektor {
	t.Helper()
	pfad := filepath.Join("..", "brettspiele", "kaesekaestche", "kaesekaestche-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v kaeseVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor unlesbar: %v", err)
	}
	if v.Rows == 0 || v.Cols == 0 || len(v.Zuege) == 0 {
		t.Fatal("Vektor ist leer")
	}
	return v
}

func kaeseSpielAus(v kaeseVektor, h, vert, boxes []string, farbe string) *KaeseGame {
	return &KaeseGame{
		Cols:    v.Cols,
		Rows:    v.Rows,
		H:       append([]string(nil), h...),
		V:       append([]string(nil), vert...),
		Boxes:   append([]string(nil), boxes...),
		Current: farbe,
		Status:  "active",
	}
}

func TestKaeseVektorStimmt(t *testing.T) {
	v := kaeseVektorLesen(t)

	for _, f := range v.Kaesten {
		g := kaeseSpielAus(v, f.H, f.V, nil, "red")
		if got := g.boxComplete(f.R, f.C); got != f.Fertig {
			t.Errorf("%s: boxComplete(%d,%d) = %v, erwartet %v", f.Titel, f.R, f.C, got, f.Fertig)
		}
	}

	for _, z := range v.Zuege {
		g := kaeseSpielAus(v, z.H, z.V, z.Boxes, z.Farbe)
		g.RedScore = kaeseZaehlen(z.Boxes, "red")
		g.BlueScore = kaeseZaehlen(z.Boxes, "blue")

		got := kaesePlayLine(g, z.Typ, z.R, z.C)
		if got != z.Erwartet.Geschlossen {
			t.Errorf("%s: geschlossen = %d, erwartet %d", z.Titel, got, z.Erwartet.Geschlossen)
		}
		kaeseVergleichen(t, z.Titel+" H", g.H, z.Erwartet.H)
		kaeseVergleichen(t, z.Titel+" V", g.V, z.Erwartet.V)
		kaeseVergleichen(t, z.Titel+" Boxes", g.Boxes, z.Erwartet.Boxes)
		if g.RedScore != z.Erwartet.Rot {
			t.Errorf("%s: Rot = %d, erwartet %d", z.Titel, g.RedScore, z.Erwartet.Rot)
		}
		if g.BlueScore != z.Erwartet.Blau {
			t.Errorf("%s: Blau = %d, erwartet %d", z.Titel, g.BlueScore, z.Erwartet.Blau)
		}
		// Ein geschlossenes Kästchen gibt einen weiteren Zug: die Farbe bleibt.
		if got > 0 && g.Current != z.Farbe {
			t.Errorf("%s: Farbe wechselte trotz Kästchen", z.Titel)
		}
	}
}

func kaeseZaehlen(liste []string, farbe string) int {
	n := 0
	for _, x := range liste {
		if x == farbe {
			n++
		}
	}
	return n
}

func kaeseVergleichen(t *testing.T, was string, got, want []string) {
	t.Helper()
	if len(got) != len(want) {
		t.Fatalf("%s: %d Felder, erwartet %d", was, len(got), len(want))
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("%s: Feld %d = %q, erwartet %q", was, i, got[i], want[i])
		}
	}
}

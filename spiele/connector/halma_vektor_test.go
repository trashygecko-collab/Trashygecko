package main

// Prüft die Halma-Regeln des Servers gegen spiele/brettspiele/halma/halma-vektor.json.
// Der Vektor entsteht aus dem Regelmodul der Seite (js/brett.js + js/regeln.js),
// damit Server und Anzeige dieselben Regeln haben. Brettgeometrie (alle Felder,
// Nachbarn und Sprungpaare) prüft halma_jsvergleich_test.go vollständig; hier
// stehen Kennzahlen, Aufstellung, Züge, Zugprüfung und Zählung.

import (
	"encoding/json"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"sort"
	"strconv"
	"strings"
	"testing"
)

type halmaVErwartet struct {
	Nach string   `json:"nach"`
	Art  string   `json:"art"`
	Weg  []string `json:"weg"`
}

type halmaVBrett struct {
	Art         string         `json:"art"`
	Anzahl      int            `json:"anzahl"`
	Variante    string         `json:"variante"`
	Felder      int            `json:"felder"`
	Figuren     int            `json:"figuren"`
	Zonen       []int          `json:"zonen"`
	Gegenseite  []int          `json:"gegenseite"`
	Plaetze     []int          `json:"plaetze"`
	Aufstellung map[string]int `json:"aufstellung"`
}

type halmaVZugfall struct {
	Titel    string           `json:"titel"`
	Art      string           `json:"art"`
	Anzahl   int              `json:"anzahl"`
	Variante string           `json:"variante"`
	Steine   map[string]int   `json:"steine"`
	Feld     string           `json:"feld"`
	Erwartet []halmaVErwartet `json:"erwartet"`
}

type halmaVPruefung struct {
	Titel    string         `json:"titel"`
	Art      string         `json:"art"`
	Anzahl   int            `json:"anzahl"`
	Variante string         `json:"variante"`
	Steine   map[string]int `json:"steine"`
	Von      string         `json:"von"`
	Nach     string         `json:"nach"`
	Gueltig  bool           `json:"gueltig"`
}

type halmaVZiel struct {
	Titel    string `json:"titel"`
	Art      string `json:"art"`
	Anzahl   int    `json:"anzahl"`
	Variante string `json:"variante"`
	Platz    int    `json:"platz"`
	Steine   int    `json:"steine"`
	ImZiel   int    `json:"imZiel"`
	Sieg     bool   `json:"sieg"`
}

type halmaVektor struct {
	Bretter []halmaVBrett    `json:"bretter"`
	Zuege   []halmaVZugfall  `json:"zuege"`
	Pruefen []halmaVPruefung `json:"pruefen"`
	Ziel    []halmaVZiel     `json:"ziel"`
}

func halmaVektorLesen(t *testing.T) halmaVektor {
	t.Helper()
	pfad := filepath.Join("..", "brettspiele", "halma", "halma-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v halmaVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor unlesbar: %v", err)
	}
	if len(v.Bretter) == 0 || len(v.Zuege) == 0 || len(v.Pruefen) == 0 || len(v.Ziel) == 0 {
		t.Fatal("Vektor ist leer")
	}
	return v
}

func halmaVSchluessel(b *HalmaBrett, i int) string {
	return strconv.Itoa(b.x[i]) + ":" + strconv.Itoa(b.y[i])
}

// halmaVIdx liest einen Feldschlüssel „x:y“ (auch „q:r“ beim Sternbrett).
func halmaVIdx(t *testing.T, b *HalmaBrett, k string) int {
	t.Helper()
	teile := strings.Split(k, ":")
	if len(teile) != 2 {
		t.Fatalf("Feldschlüssel %q", k)
	}
	a, err1 := strconv.Atoi(teile[0])
	c, err2 := strconv.Atoi(teile[1])
	if err1 != nil || err2 != nil {
		t.Fatalf("Feldschlüssel %q", k)
	}
	var i int
	if b.Art == halmaStern {
		v, da := b.index[strconv.Itoa(a)+":"+strconv.Itoa(c)]
		if da {
			i = v
		} else {
			i = -1
		}
	} else if a < 0 || c < 0 || a > 15 || c > 15 {
		i = -1
	} else {
		i = c*16 + a
	}
	if i < 0 {
		t.Fatalf("Feld %q gibt es nicht (Brett %s)", k, b.Art)
	}
	return i
}

func halmaVBelegung(t *testing.T, b *HalmaBrett, steine map[string]int) []int {
	t.Helper()
	belegung := make([]int, b.Anzahl)
	for i := range belegung {
		belegung[i] = -1
	}
	for k, platz := range steine {
		belegung[halmaVIdx(t, b, k)] = platz
	}
	return belegung
}

func TestHalmaVektorStimmt(t *testing.T) {
	v := halmaVektorLesen(t)

	for _, fall := range v.Bretter {
		b := halmaBrettBauen(fall.Art, fall.Anzahl)
		was := "Brett " + fall.Art + "/" + strconv.Itoa(fall.Anzahl)
		if b.Art != fall.Art || b.Anzahl != fall.Felder || b.Figuren != fall.Figuren {
			t.Fatalf("%s: Art/Felder/Figuren Go %s/%d/%d, Vektor %s/%d/%d",
				was, b.Art, b.Anzahl, b.Figuren, fall.Art, fall.Felder, fall.Figuren)
		}
		if len(b.zonen) != len(fall.Zonen) {
			t.Fatalf("%s: Go hat %d Zonen, Vektor %d", was, len(b.zonen), len(fall.Zonen))
		}
		for z := range b.zonen {
			if len(b.zonen[z]) != fall.Zonen[z] {
				t.Fatalf("%s: Zone %d hat in Go %d Felder, im Vektor %d", was, z, len(b.zonen[z]), fall.Zonen[z])
			}
		}
		if !slices.Equal(b.Gegenseite, fall.Gegenseite) {
			t.Fatalf("%s: Gegenseite Go %v, Vektor %v", was, b.Gegenseite, fall.Gegenseite)
		}
		if !slices.Equal(halmaPlaetze(fall.Variante, fall.Anzahl), fall.Plaetze) {
			t.Fatalf("%s: Plätze Go %v, Vektor %v", was, halmaPlaetze(fall.Variante, fall.Anzahl), fall.Plaetze)
		}
		belegung, _ := halmaStartAufstellung(b, fall.Variante, fall.Anzahl)
		steine := map[string]int{}
		for i, platz := range belegung {
			if platz >= 0 {
				steine[halmaVSchluessel(b, i)] = platz
			}
		}
		if !maps.Equal(steine, fall.Aufstellung) {
			t.Fatalf("%s: Aufstellung Go %v, Vektor %v", was, steine, fall.Aufstellung)
		}
	}

	for _, fall := range v.Zuege {
		b := halmaBrettBauen(fall.Art, fall.Anzahl)
		belegung := halmaVBelegung(t, b, fall.Steine)
		zuege := halmaZuegeVon(b, belegung, fall.Variante, halmaVIdx(t, b, fall.Feld))
		sort.Slice(zuege, func(i, j int) bool { return zuege[i].Nach < zuege[j].Nach })
		if len(zuege) != len(fall.Erwartet) {
			t.Fatalf("Zug %s: Go findet %d Züge, Vektor %d", fall.Titel, len(zuege), len(fall.Erwartet))
		}
		for i, z := range zuege {
			soll := fall.Erwartet[i]
			weg := make([]string, 0, len(z.Weg))
			for _, w := range z.Weg {
				weg = append(weg, halmaVSchluessel(b, w))
			}
			sort.Strings(weg)
			if halmaVSchluessel(b, z.Nach) != soll.Nach || z.Art != soll.Art || !slices.Equal(weg, soll.Weg) {
				t.Fatalf("Zug %s: Nummer %d ist in Go %s/%s/%v, im Vektor %s/%s/%v",
					fall.Titel, i, halmaVSchluessel(b, z.Nach), z.Art, weg, soll.Nach, soll.Art, soll.Weg)
			}
		}
	}

	for _, fall := range v.Pruefen {
		b := halmaBrettBauen(fall.Art, fall.Anzahl)
		belegung := halmaVBelegung(t, b, fall.Steine)
		_, ok := halmaZugPruefen(b, belegung, fall.Variante,
			halmaVIdx(t, b, fall.Von), halmaVIdx(t, b, fall.Nach))
		if ok != fall.Gueltig {
			t.Fatalf("Prüfung %s: Go sagt %v, Vektor %v", fall.Titel, ok, fall.Gueltig)
		}
	}

	for _, fall := range v.Ziel {
		b := halmaBrettBauen(fall.Art, fall.Anzahl)
		belegung := make([]int, b.Anzahl)
		for i := range belegung {
			belegung[i] = -1
		}
		zone := b.zielZone(fall.Platz)
		for i := 0; i < fall.Steine; i++ {
			belegung[zone[i]] = fall.Platz
		}
		if n := halmaImZiel(b, belegung, fall.Platz); n != fall.ImZiel {
			t.Fatalf("Ziel %s: Go zählt %d, Vektor %d", fall.Titel, n, fall.ImZiel)
		}
		if s := halmaSieg(b, belegung, fall.Platz); s != fall.Sieg {
			t.Fatalf("Ziel %s: Go meldet Sieg %v, Vektor %v", fall.Titel, s, fall.Sieg)
		}
	}
}

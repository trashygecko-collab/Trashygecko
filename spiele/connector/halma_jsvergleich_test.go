package main

// Abgleich der beiden Regelengines: connector/halma.go (verbindlich) gegen
// spiele/brettspiele/halma/js/brett.js + regeln.js (Anzeige und KI).
//
// Der Test startet Node, lädt dort beide JS-Module und vergleicht für
// klassisch und Stern:
//   * Felder (Koordinaten und Reihenfolge),
//   * Zonen (Start-/Zielfelder, als Menge),
//   * Nachbarschaften (Schrittfelder und Sprungpaare, als Menge),
//   * Gegenseiten,
//   * alle Züge einer aus der Startaufstellung gespielten Beispielstellung.
//
// Sortiert wird auf beiden Seiten gleich, weil Go Sprungziele aus einer Map
// liefert (zufällige Reihenfolge) und die JS-Suche anders läuft. Verglichen
// wird also der Inhalt, nicht die Reihenfolge.
//
// Fehlt Node, wird der Test übersprungen – die Regel selbst prüfen die
// übrigen Halma-Tests.

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"testing"
)

type halmaJSFeld [2]int

type halmaJSZug struct {
	Von  int    `json:"von"`
	Nach int    `json:"nach"`
	Art  string `json:"art"`
	Weg  []int  `json:"weg"`
}

type halmaJSBrett struct {
	Art        string        `json:"art"`
	Figuren    int           `json:"figuren"`
	Felder     []halmaJSFeld `json:"felder"`
	Zonen      [][]int       `json:"zonen"`
	Nachbar    [][]int       `json:"nachbar"`
	Sprung     [][][2]int    `json:"sprung"`
	Gegenseite []int         `json:"gegenseite"`
}

type halmaJSFall struct {
	Variante string `json:"variante"`
	Art      string `json:"art"`
	Anzahl   int    `json:"anzahl"`
	Belegung []int  `json:"belegung"`
}

type halmaJSErgebnis struct {
	Bretter map[string]halmaJSBrett `json:"bretter"`
	Zuege   map[string][]halmaJSZug `json:"zuege"`
}

const halmaJSSkript = `
const fs = require("fs");
const eingabe = JSON.parse(fs.readFileSync(0, "utf8"));
global.window = {};
for (const datei of eingabe.dateien) {
  (0, eval)(fs.readFileSync(datei, "utf8"));
}
const HB = global.window.HB;
if (!HB || !HB.Brett || !HB.Regeln) {
  console.error("HB.Brett/HB.Regeln fehlen");
  process.exit(3);
}
const zahl = (a, b) => a - b;
const bretter = {};
const zuege = {};
for (const fall of eingabe.faelle) {
  const brett = HB.Brett[fall.art](fall.anzahl);
  bretter[fall.variante] = {
    art: brett.art,
    figuren: brett.figuren,
    felder: brett.felder.map(f => brett.art === "stern" ? [f.q, f.r] : [f.x, f.y]),
    zonen: brett.zonen.map(z => z.slice().sort(zahl)),
    nachbar: brett.nachbar.map(n => n.slice().sort(zahl)),
    sprung: brett.sprung.map(s => s.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])),
    gegenseite: brett.gegenseite.slice()
  };
  const liste = [];
  for (let i = 0; i < fall.belegung.length; i++) {
    if (fall.belegung[i] < 0) continue;
    for (const z of HB.Regeln.zuegeVon(brett, fall.belegung, fall.variante, i)) {
      liste.push({ von: z.von, nach: z.nach, art: z.art, weg: (z.weg || []).slice().sort(zahl) });
    }
  }
  liste.sort((a, b) => a.von - b.von || a.nach - b.nach ||
    (a.art < b.art ? -1 : a.art > b.art ? 1 : 0));
  zuege[fall.variante] = liste;
}
process.stdout.write(JSON.stringify({ bretter, zuege }));
`

func halmaJSVerzeichnis(t *testing.T) string {
	t.Helper()
	pfad := filepath.Join("..", "brettspiele", "halma", "js")
	for _, name := range []string{"brett.js", "regeln.js"} {
		if _, err := os.Stat(filepath.Join(pfad, name)); err != nil {
			t.Fatalf("JS-Regelwerk nicht gefunden (%s): %v", filepath.Join(pfad, name), err)
		}
	}
	abs, err := filepath.Abs(pfad)
	if err != nil {
		t.Fatalf("Pfad %s: %v", pfad, err)
	}
	return abs
}

// halmaJSBefragen lässt Node Brett und Züge ausrechnen.
func halmaJSBefragen(t *testing.T, jsVerz string, faelle []halmaJSFall) halmaJSErgebnis {
	t.Helper()
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("Node nicht gefunden – Abgleich Go/JS übersprungen")
	}
	skript := filepath.Join(t.TempDir(), "halma_vergleich.js")
	if err := os.WriteFile(skript, []byte(halmaJSSkript), 0o644); err != nil {
		t.Fatalf("Skript schreiben: %v", err)
	}
	anfrage := map[string]any{
		"dateien": []string{filepath.Join(jsVerz, "brett.js"), filepath.Join(jsVerz, "regeln.js")},
		"faelle":  faelle,
	}
	rumpf, err := json.Marshal(anfrage)
	if err != nil {
		t.Fatalf("Anfrage: %v", err)
	}
	cmd := exec.Command(node, skript)
	cmd.Stdin = bytes.NewReader(rumpf)
	var aus, fehler bytes.Buffer
	cmd.Stdout = &aus
	cmd.Stderr = &fehler
	if err := cmd.Run(); err != nil {
		t.Fatalf("Node: %v\n%s", err, fehler.String())
	}
	var ergebnis halmaJSErgebnis
	if err := json.Unmarshal(aus.Bytes(), &ergebnis); err != nil {
		t.Fatalf("Antwort von Node unlesbar: %v\n%s", err, aus.String())
	}
	return ergebnis
}

// halmaJSBeispielStellung spielt aus der Startaufstellung zehn Züge
// (abwechselnd je Spieler, an drei Stellen ein Sprung), damit die Stellung
// Schritte, Sprünge und blockierte Felder enthält. Alles ist festgelegt,
// damit Go und JS dieselbe Belegung sehen.
func halmaJSBeispielStellung(b *HalmaBrett, variante string, anzahl int) []int {
	belegung, plaetze := halmaStartAufstellung(b, variante, anzahl)
	for zug := 0; zug < 10; zug++ {
		spieler := plaetze[zug%anzahl]
		var zuege []HalmaZug
		for feld := range belegung {
			if belegung[feld] == spieler {
				zuege = append(zuege, halmaZuegeVon(b, belegung, variante, feld)...)
			}
		}
		if len(zuege) == 0 {
			continue
		}
		sort.Slice(zuege, func(i, j int) bool {
			if zuege[i].Von != zuege[j].Von {
				return zuege[i].Von < zuege[j].Von
			}
			if zuege[i].Nach != zuege[j].Nach {
				return zuege[i].Nach < zuege[j].Nach
			}
			return zuege[i].Art < zuege[j].Art
		})
		wahl := zuege[0]
		if zug == 4 || zug == 6 || zug == 8 {
			for _, z := range zuege {
				if z.Art == "sprung" {
					wahl = z
					break
				}
			}
		}
		belegung[wahl.Nach] = spieler
		belegung[wahl.Von] = -1
	}
	return belegung
}

func halmaJSPruefeZahlen(t *testing.T, was string, goWert, jsWert []int) {
	t.Helper()
	if len(goWert) != len(jsWert) {
		t.Fatalf("%s: Go hat %d Werte, JS %d", was, len(goWert), len(jsWert))
	}
	for i := range goWert {
		if goWert[i] != jsWert[i] {
			t.Fatalf("%s[%d]: Go %d, JS %d", was, i, goWert[i], jsWert[i])
		}
	}
}

func halmaJSPruefeBrett(t *testing.T, variante string, b *HalmaBrett, js halmaJSBrett) {
	t.Helper()
	if b.Art != js.Art {
		t.Fatalf("%s: Brettart Go %q, JS %q", variante, b.Art, js.Art)
	}
	if b.Figuren != js.Figuren {
		t.Fatalf("%s: Go meldet %d Figuren je Spieler, JS %d", variante, b.Figuren, js.Figuren)
	}
	if b.Anzahl != len(js.Felder) {
		t.Fatalf("%s: Go hat %d Felder, JS %d", variante, b.Anzahl, len(js.Felder))
	}
	for i := range b.x {
		if b.x[i] != js.Felder[i][0] || b.y[i] != js.Felder[i][1] {
			t.Fatalf("%s: Feld %d ist in Go (%d,%d), in JS (%d,%d)",
				variante, i, b.x[i], b.y[i], js.Felder[i][0], js.Felder[i][1])
		}
	}
	if len(b.zonen) != len(js.Zonen) {
		t.Fatalf("%s: Go hat %d Zonen, JS %d", variante, len(b.zonen), len(js.Zonen))
	}
	for z := range b.zonen {
		halmaJSPruefeZahlen(t, fmt.Sprintf("%s: Zone %d", variante, z), b.zonen[z], js.Zonen[z])
	}
	halmaJSPruefeZahlen(t, fmt.Sprintf("%s: Gegenseite", variante), b.Gegenseite, js.Gegenseite)
	if len(b.nachbar) != len(js.Nachbar) || len(b.sprung) != len(js.Sprung) {
		t.Fatalf("%s: Nachbartabellen unterschiedlich lang (Go %d/%d, JS %d/%d)",
			variante, len(b.nachbar), len(b.sprung), len(js.Nachbar), len(js.Sprung))
	}
	for i := range b.nachbar {
		nach := append([]int{}, b.nachbar[i]...)
		sort.Ints(nach)
		halmaJSPruefeZahlen(t, fmt.Sprintf("%s: Nachbarn von %d", variante, i), nach, js.Nachbar[i])
		p, q := [][2]int{}, [][2]int{}
		for _, s := range b.sprung[i] {
			p = append(p, s)
		}
		for _, s := range js.Sprung[i] {
			q = append(q, s)
		}
		ordne := func(v [][2]int) {
			sort.Slice(v, func(a, c int) bool {
				if v[a][0] != v[c][0] {
					return v[a][0] < v[c][0]
				}
				return v[a][1] < v[c][1]
			})
		}
		ordne(p)
		ordne(q)
		if len(p) != len(q) {
			t.Fatalf("%s: Feld %d hat in Go %d Sprungpaare, in JS %d", variante, i, len(p), len(q))
		}
		for k := range p {
			if p[k] != q[k] {
				t.Fatalf("%s: Sprungpaar %d von Feld %d: Go %v, JS %v", variante, k, i, p[k], q[k])
			}
		}
	}
}

func halmaJSGoZuege(b *HalmaBrett, belegung []int, variante string) []halmaJSZug {
	var out []halmaJSZug
	for feld := range belegung {
		if belegung[feld] < 0 {
			continue
		}
		for _, z := range halmaZuegeVon(b, belegung, variante, feld) {
			weg := append([]int{}, z.Weg...)
			sort.Ints(weg)
			out = append(out, halmaJSZug{Von: z.Von, Nach: z.Nach, Art: z.Art, Weg: weg})
		}
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Von != out[j].Von {
			return out[i].Von < out[j].Von
		}
		if out[i].Nach != out[j].Nach {
			return out[i].Nach < out[j].Nach
		}
		return out[i].Art < out[j].Art
	})
	return out
}

func TestHalmaGleichheitMitJS(t *testing.T) {
	jsVerz := halmaJSVerzeichnis(t)
	faelle := []halmaJSFall{
		{Variante: halmaKlassisch + "2", Art: halmaKlassisch, Anzahl: 2,
			Belegung: halmaJSBeispielStellung(halmaBrettBauen(halmaKlassisch, 2), halmaKlassisch, 2)},
		{Variante: halmaKlassisch + "4", Art: halmaKlassisch, Anzahl: 4,
			Belegung: halmaJSBeispielStellung(halmaBrettBauen(halmaKlassisch, 4), halmaKlassisch, 4)},
		{Variante: halmaStern, Art: halmaStern, Anzahl: 6,
			Belegung: halmaJSBeispielStellung(halmaBrettBauen(halmaStern, 6), halmaStern, 6)},
	}
	js := halmaJSBefragen(t, jsVerz, faelle)
	for _, fall := range faelle {
		jsBrett, ok := js.Bretter[fall.Variante]
		if !ok {
			t.Fatalf("%s: JS lieferte kein Brett", fall.Variante)
		}
		b := halmaBrettBauen(fall.Art, fall.Anzahl)
		halmaJSPruefeBrett(t, fall.Variante, b, jsBrett)
		jsZuege, ok := js.Zuege[fall.Variante]
		if !ok {
			t.Fatalf("%s: JS lieferte keine Züge", fall.Variante)
		}
		goZuege := halmaJSGoZuege(b, fall.Belegung, fall.Variante)
		if len(goZuege) != len(jsZuege) {
			t.Fatalf("%s: Go findet %d Züge, JS %d", fall.Variante, len(goZuege), len(jsZuege))
		}
		for i := range goZuege {
			g, j := goZuege[i], jsZuege[i]
			if g.Von != j.Von || g.Nach != j.Nach || g.Art != j.Art {
				t.Fatalf("%s: Zug %d ist in Go %+v, in JS %+v", fall.Variante, i, g, j)
			}
			halmaJSPruefeZahlen(t, fmt.Sprintf("%s: Weg von %d nach %d", fall.Variante, g.Von, g.Nach), g.Weg, j.Weg)
		}
		t.Logf("%s: %d Felder, %d Zonen, %d Züge in der Beispielstellung gleich",
			fall.Variante, b.Anzahl, len(b.zonen), len(goZuege))
	}
}

package main

import (
	"encoding/json"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Bubble Shooter als Online-Duell über den Connector: Jeder Spieler hat sein
// eigenes Feld, und der Server rechnet beide Felder selbst – Kugelflug,
// Anhängen, Dreiergruppen, Sonderkugeln, Absturz, Nachschub, Angriffe und die
// goldene Linie. Regeln und Maße sind dieselben wie in der lokalen Fassung
// (spiele/arcade/bubbleshooter/bubbleshooter.html): Feld 196 × 560, Kugelradius 13,
// sieben Spalten, sechs Startreihen, goldene Linie 66 px über dem Boden,
// vier Startfarben, Seed 7.
//
// Neu gegenüber der ersten Fassung:
//   - Stufen (1–6) nach Spielzeit und gesprengten Kugeln; die Decke senkt sich,
//     die Zahl der Farben steigt auf fünf, neue Reihen werden lückiger und
//     kommen online schneller (6 → 5 → 4 → 3 Schüsse).
//   - Sonderkugeln: Bombe, Blitz, Regenbogen, Feuer, Farbwechsel. Sie werden
//     reihum gemischt und in Abständen verteilt, nie dauerhaft.
//   - Kombos, Bonus für große Gruppen, Bandenschüsse, Abstürze und
//     Sonderkugeln; eine Kette ab fünf gleichen Kugeln räumt die Umgebung.
//   - Angriffe auf das gegnerische Feld: Steinreihe mit 1–3 Stufen. Eine
//     Rettungsbremse verhindert, dass ein Angriff unmittelbar in die goldene
//     Linie drückt; danach gilt kurz eine Angriffssperre.

const (
	bubW                 = 196.0
	bubH                 = 560.0
	bubR                 = 13.0
	bubRh                = 22.516660498395405 // R * sqrt(3)
	bubSp                = 7                  // floor((W-2)/(2R))
	bubReihen            = 6
	bubTod               = 66.0 // Abstand der goldenen Linie vom unteren Rand
	bubReihenBisNeu      = 6
	bubFarben            = 4 // Startfarben; ab Stufe 3 kommt die fünfte dazu
	bubFarbenMax         = 5
	bubStein             = 6 // Feldwert für unzerstörbare Stein-/Hinderniskugeln
	bubTempo             = 8.5
	bubWinkelMax         = 1.32
	bubSchussY           = 534.0
	bubTakt              = 1.0 / 60.0
	bubMaxSchritte       = 240
	bubVorsprung         = 3.0
	bubStufenMax         = 6
	bubStufenSekunden    = 24.0
	bubFortschrittFaktor = 0.35 // gesprengte Kugeln zählen wie Spielzeit
	bubDeckeSchritt      = 7.0
	bubFeuerDurch        = 3
	bubKetteRadius       = 3.4
	bubKetteMax          = 10
	bubAngriffSicherheit = 2.0 // Reihen Luft, die ein Angriff stehen lassen muss
	bubAngriffRuhe       = 90  // Frames Angriffssperre nach einem Treffer
	bubEreignisMax       = 24

	// Kugelarten außerhalb der Farben 0..4 (gleiche Zahlen wie in der Seite).
	bubBombe       = -1
	bubBlitz       = -2
	bubRegenbogen  = -3
	bubFeuer       = -4
	bubFarbwechsel = -5
)

// ---------------------------------------------------------------- Zufall

// bubMulberry bildet mulberry32 aus der Seite nach – beide Felder starten
// dadurch mit derselben Karte, und der Verlauf bleibt nachvollziehbar.
type bubMulberry struct{ a uint32 }

func (m *bubMulberry) next() float64 {
	m.a += 0x6D2B79F5
	t := m.a
	t = (t ^ (t >> 15)) * (1 | t)
	u := (t ^ (t >> 7)) * (61 | t)
	// In der Vorlage steht „t + Math.imul(...) ^ t“; die Addition bindet
	// stärker als das exklusive Oder.
	t = (t + u) ^ t
	return float64(t^(t>>14)) / 4294967296.0
}

// ---------------------------------------------------------------- Brett

type bubReihe struct {
	V int   `json:"v"`
	Z []int `json:"z"` // 0 = leer, 1..5 Farbe, 6 = Stein
}

type bubKugel struct {
	X       float64 `json:"x"`
	Y       float64 `json:"y"`
	VX      float64 `json:"-"`
	VY      float64 `json:"-"`
	Farbe   int     `json:"farbe"` // 0..4 Farbe, -1..-5 Sonderkugel
	Durch   int     `json:"-"`     // Restdurchschläge der Feuerkugel
	Bounces int     `json:"-"`     // Wandberührungen auf dem Weg
}

type bubAngriff struct {
	Staerke int
}

type bubEreignis struct {
	ID   int     `json:"id"`
	Art  string  `json:"art"`
	X    float64 `json:"x,omitempty"`
	Y    float64 `json:"y,omitempty"`
	Wert int     `json:"wert,omitempty"`
	Text string  `json:"text,omitempty"`
}

type bubBrett struct {
	Feld          []bubReihe
	Zufall        bubMulberry
	Punkte        int
	Schuesse      int
	Aktuell       int
	Naechste      int
	Winkel        float64
	Kugel         *bubKugel
	Zustand       string // start, laeuft, ende
	Stufe         int
	Decke         float64
	FarbenAktiv   int
	Farbwahl      int
	Spielzeit     float64
	Gesprengt     int
	Combo         int
	BesteCombo    int
	Ketten        int
	ReihenBisNeu  int
	ReihenAnzahl  int
	SpezialWarten int
	SpezialReihe  []int
	LetzteSpezial int
	AngriffRuhe   int

	// Bilanz des laufenden Schusses
	SchussArt      int
	SchussAktiv    bool
	SchussEntfernt int
	SchussGruppe   int
	SchussAbsturz  int
	SchussBounces  int
	SchussX        float64
	SchussY        float64

	Ausgang    []bubAngriff
	Ereignisse []bubEreignis
	EreignisNr int
}

func bubNeuesBrett() *bubBrett {
	b := &bubBrett{Zufall: bubMulberry{a: 7}, Zustand: "start"}
	b.neu()
	return b
}

func (b *bubBrett) farbe() int {
	return int(math.Floor(b.Zufall.next() * bubFarben))
}

func (b *bubBrett) farbenFuerStufe(stufe int) int {
	if stufe >= 3 {
		return bubFarbenMax
	}
	return bubFarben
}

// bubStufeFuer rechnet die Stufe aus Spielzeit und Fortschritt. 24 Sekunden
// bzw. 24 „Sekunden“ inklusive gesprengter Kugeln heben um eine Stufe.
func bubStufeFuer(zeit float64, gesprengt int) int {
	p := zeit + float64(gesprengt)*bubFortschrittFaktor
	st := 1 + int(p/bubStufenSekunden)
	if st < 1 {
		st = 1
	}
	if st > bubStufenMax {
		st = bubStufenMax
	}
	return st
}

func bubReihenBisNeuFuer(stufe int) int {
	n := 7 - stufe
	if n < 3 {
		n = 3
	}
	return n
}

func (b *bubBrett) neu() {
	b.Zufall = bubMulberry{a: 7}
	b.Feld = nil
	for r := 0; r < bubReihen; r++ {
		z := make([]int, bubSp)
		for c := 0; c < bubSp; c++ {
			z[c] = b.farbe() + 1
		}
		b.Feld = append(b.Feld, bubReihe{V: r % 2, Z: z})
	}
	// Startkugeln bleiben wie in der ersten Fassung normale Farben; die
	// Sonderkugeln kommen erst im Spielverlauf.
	b.Aktuell = b.farbe()
	b.Naechste = b.farbe()
	b.Punkte = 0
	b.Kugel = nil
	b.Schuesse = 0
	b.Winkel = 0
	b.Zustand = "start"
	b.Stufe = 1
	b.Decke = 0
	b.FarbenAktiv = bubFarben
	b.Farbwahl = 0
	b.Spielzeit = 0
	b.Gesprengt = 0
	b.Combo = 0
	b.BesteCombo = 0
	b.Ketten = 0
	b.ReihenBisNeu = bubReihenBisNeu
	b.ReihenAnzahl = 0
	b.SpezialWarten = 2 + int(b.Zufall.next()*2)
	b.SpezialReihe = nil
	b.LetzteSpezial = 0
	b.AngriffRuhe = 0
	b.SchussArt = 0
	b.SchussAktiv = false
	b.SchussEntfernt = 0
	b.SchussGruppe = 0
	b.SchussAbsturz = 0
	b.SchussBounces = 0
	b.SchussX = 0
	b.SchussY = 0
	b.Ausgang = nil
	b.Ereignisse = nil
	b.EreignisNr = 0
}

func (b *bubBrett) ereignis(art string, x, y float64, text string, wert int) {
	b.EreignisNr++
	b.Ereignisse = append(b.Ereignisse, bubEreignis{
		ID:   b.EreignisNr,
		Art:  art,
		X:    math.Round(x*10) / 10,
		Y:    math.Round(y*10) / 10,
		Wert: wert,
		Text: text,
	})
	if len(b.Ereignisse) > bubEreignisMax {
		b.Ereignisse = append([]bubEreignis(nil), b.Ereignisse[len(b.Ereignisse)-bubEreignisMax:]...)
	}
}

func (b *bubBrett) stufeAktualisieren() {
	neu := bubStufeFuer(b.Spielzeit, b.Gesprengt)
	if neu <= b.Stufe {
		return
	}
	b.Stufe = neu
	b.FarbenAktiv = b.farbenFuerStufe(neu)
	b.Decke = float64(neu-1) * bubDeckeSchritt
	b.ReihenBisNeu = bubReihenBisNeuFuer(neu)
	b.ereignis("stufe", bubW/2, bubR+b.Decke+12,
		"Stufe "+strconv.Itoa(neu)+" – Decke senkt sich!", neu)
	b.pruefeEnde()
}

// farbeKlug wählt ab Stufe 2 bevorzugt Farben, die im Feld seltener sind.
// Das verteilt die Farben gleichmäßiger und macht große Treffer schwerer.
func (b *bubBrett) farbeKlug() int {
	n := b.FarbenAktiv
	if n < 1 {
		n = 1
	}
	if n > bubFarbenMax {
		n = bubFarbenMax
	}
	if b.Stufe < 2 {
		return int(b.Zufall.next() * float64(n))
	}
	counts := make([]int, n)
	for r := range b.Feld {
		for c := 0; c < bubSp; c++ {
			v := b.Feld[r].Z[c]
			if v >= 1 && v <= bubFarbenMax {
				counts[v-1]++
			}
		}
	}
	min := counts[0]
	for _, c := range counts[1:] {
		if c < min {
			min = c
		}
	}
	kandidaten := make([]int, 0, n)
	for i, c := range counts {
		if c <= min+1 {
			kandidaten = append(kandidaten, i)
		}
	}
	if len(kandidaten) > 0 && b.Zufall.next() < 0.7 {
		return kandidaten[int(b.Zufall.next()*float64(len(kandidaten)))]
	}
	return int(b.Zufall.next() * float64(n))
}

// spezialWaehlen mischt die fünf Sonderkugeln und gibt sie reihum aus, ohne
// dieselbe Sorte direkt zweimal hintereinander.
func (b *bubBrett) spezialWaehlen() int {
	if len(b.SpezialReihe) == 0 {
		b.SpezialReihe = []int{bubBombe, bubBlitz, bubRegenbogen, bubFeuer, bubFarbwechsel}
		for i := len(b.SpezialReihe) - 1; i > 0; i-- {
			j := int(b.Zufall.next() * float64(i+1))
			b.SpezialReihe[i], b.SpezialReihe[j] = b.SpezialReihe[j], b.SpezialReihe[i]
		}
	}
	typ := b.SpezialReihe[0]
	b.SpezialReihe = b.SpezialReihe[1:]
	if typ == b.LetzteSpezial && len(b.SpezialReihe) > 0 {
		typ, b.SpezialReihe[0] = b.SpezialReihe[0], typ
	}
	b.LetzteSpezial = typ
	return typ
}

func (b *bubBrett) naechsteKugel() int {
	if b.kugeln() >= 4 {
		if b.SpezialWarten > 0 {
			b.SpezialWarten--
			return b.farbeKlug()
		}
		typ := b.spezialWaehlen()
		b.SpezialWarten = 6 - b.Stufe/2 + int(b.Zufall.next()*3)
		if b.SpezialWarten < 3 {
			b.SpezialWarten = 3
		}
		return typ
	}
	return b.farbeKlug()
}

// reihenMuster baut eine neue obere Reihe. Ab Stufe 2 wechseln sich volle,
// lückenhafte und blockige Reihen ab; jede dritte Reihe bringt eine klare
// Vierergruppe, ab Stufe 4 kommen einzelne Steine dazu.
func (b *bubBrett) reihenMuster() []int {
	z := make([]int, bubSp)
	if b.Stufe <= 1 {
		for c := 0; c < bubSp; c++ {
			z[c] = b.farbe() + 1
		}
		return z
	}
	if b.ReihenAnzahl%3 == 0 && bubSp >= 5 {
		start := int(b.Zufall.next() * float64(bubSp-3))
		if start > bubSp-4 {
			start = bubSp - 4
		}
		if start < 0 {
			start = 0
		}
		col := b.farbeKlug()
		for c := start; c < start+4 && c < bubSp; c++ {
			z[c] = col + 1
		}
		for c := 0; c < bubSp; c++ {
			if z[c] == 0 {
				z[c] = b.farbeKlug() + 1
			}
		}
		return z
	}
	switch (b.Stufe + b.ReihenAnzahl) % 4 {
	case 0: // volle, gemischte Reihe
		for c := 0; c < bubSp; c++ {
			z[c] = b.farbeKlug() + 1
		}
	case 1: // Lückenreihe
		l1 := 1 + int(b.Zufall.next()*float64(bubSp-2))
		l2 := int(b.Zufall.next() * float64(bubSp))
		for c := 0; c < bubSp; c++ {
			if c == l1 || c == l2 {
				continue
			}
			z[c] = b.farbeKlug() + 1
		}
	case 2: // Doppelblöcke mit Lücke
		for c := 0; c < bubSp; c++ {
			if c%3 == 2 {
				continue
			}
			if c%3 == 1 && c > 0 && z[c-1] != 0 {
				z[c] = z[c-1]
			} else {
				z[c] = b.farbeKlug() + 1
			}
		}
	default: // Steine ab Stufe 4, sonst eine Lücke
		stein := -1
		if b.Stufe >= 4 && bubSp >= 7 {
			stein = int(b.Zufall.next() * float64(bubSp))
		}
		luecke := (stein + 3) % bubSp
		if stein < 0 {
			luecke = 2
		}
		for c := 0; c < bubSp; c++ {
			if c == stein {
				z[c] = bubStein
				continue
			}
			if c == luecke {
				continue
			}
			z[c] = b.farbeKlug() + 1
		}
	}
	return z
}

// reihenV: Versatz einer Reihe; unter dem Raster gilt die gedachte nächste Reihe.
func (b *bubBrett) reihenV(r int) int {
	if r < len(b.Feld) {
		return b.Feld[r].V
	}
	if len(b.Feld) > 0 {
		return 1 - b.Feld[len(b.Feld)-1].V
	}
	return 0
}

func (b *bubBrett) zelleX(r, c int) float64 {
	x := bubR + 2*bubR*float64(c)
	if b.reihenV(r) != 0 {
		x += bubR
	}
	return x
}

func (b *bubBrett) zelleY(r int) float64 {
	return bubR + bubRh*float64(r) + b.Decke
}

func (b *bubBrett) nachbarn(r, c int) [][2]int {
	v := b.reihenV(r)
	drs := [][2]int{{-1, -1}, {-1, 0}, {0, -1}, {0, 1}, {1, -1}, {1, 0}}
	if v != 0 {
		drs = [][2]int{{-1, 0}, {-1, 1}, {0, -1}, {0, 1}, {1, 0}, {1, 1}}
	}
	liste := [][2]int{}
	for _, d := range drs {
		rr, cc := r+d[0], c+d[1]
		if rr < 0 || rr > len(b.Feld) {
			continue
		}
		if cc < 0 || cc >= bubSp {
			continue
		}
		liste = append(liste, [2]int{rr, cc})
	}
	return liste
}

func (b *bubBrett) kugelBei(r, c int) bool {
	return r < len(b.Feld) && r >= 0 && c >= 0 && c < bubSp && b.Feld[r].Z[c] != 0
}

func (b *bubBrett) los() {
	b.Zustand = "laeuft"
}

func (b *bubBrett) schiessen(winkel float64, wahl ...int) bool {
	if b.Zustand != "laeuft" || b.Kugel != nil {
		return false
	}
	if winkel < -bubWinkelMax {
		winkel = -bubWinkelMax
	}
	if winkel > bubWinkelMax {
		winkel = bubWinkelMax
	}
	b.Winkel = winkel

	farbe := b.Aktuell
	if b.Aktuell == bubFarbwechsel {
		if len(wahl) > 0 && wahl[0] >= 0 && wahl[0] < b.FarbenAktiv {
			b.Farbwahl = wahl[0]
		}
		if b.Farbwahl < 0 || b.Farbwahl >= b.FarbenAktiv {
			b.Farbwahl = 0
		}
		farbe = b.Farbwahl
	}
	b.Kugel = &bubKugel{
		X:     bubW / 2,
		Y:     bubSchussY - bubR,
		VX:    math.Sin(winkel) * bubTempo,
		VY:    -math.Cos(winkel) * bubTempo,
		Farbe: farbe,
	}
	if b.Aktuell == bubFeuer {
		b.Kugel.Durch = bubFeuerDurch
	}
	b.SchussArt = b.Aktuell
	b.SchussAktiv = true
	b.SchussEntfernt = 0
	b.SchussGruppe = 0
	b.SchussAbsturz = 0
	b.SchussBounces = 0
	b.SchussX = bubW / 2
	b.SchussY = bubH - bubTod - 60

	b.Aktuell = b.Naechste
	if b.Aktuell == bubFarbwechsel {
		b.Farbwahl = b.farbeKlug()
	}
	b.Naechste = b.naechsteKugel()
	b.Schuesse++
	return true
}

// freieZellen sammelt alle leeren Zellen, die an eine Kugel grenzen – in der
// Reihenfolge, in der sie gefunden werden (bei gleich weiten Kandidaten
// entscheidet sie).
func (b *bubBrett) freieZellen() [][2]int {
	gesehen := map[[2]int]bool{}
	liste := [][2]int{}
	merken := func(z [2]int) {
		if !gesehen[z] {
			gesehen[z] = true
			liste = append(liste, z)
		}
	}
	hatKugel := false
	for r := 0; r < len(b.Feld); r++ {
		for c := 0; c < bubSp; c++ {
			if !b.kugelBei(r, c) {
				continue
			}
			hatKugel = true
			for _, n := range b.nachbarn(r, c) {
				if !b.kugelBei(n[0], n[1]) {
					merken(n)
				}
			}
		}
	}
	if !hatKugel {
		if len(b.Feld) == 0 {
			b.Feld = append(b.Feld, bubReihe{V: 0, Z: make([]int, bubSp)})
		}
		for c := 0; c < bubSp; c++ {
			merken([2]int{0, c})
		}
	}
	return liste
}

// entfernen nimmt eine Kugel aus dem Feld und verbucht sie für die Bilanz.
func (b *bubBrett) entfernen(r, c, punkte int) bool {
	if !b.kugelBei(r, c) {
		return false
	}
	b.Feld[r].Z[c] = 0
	b.Punkte += punkte
	b.SchussEntfernt++
	b.Gesprengt++
	return true
}

func (b *bubBrett) schwebendeEntfernen() int {
	weg := b.schwebende()
	anz := 0
	for _, z := range weg {
		if b.entfernen(z[0], z[1], 20) {
			anz++
		}
	}
	if anz > 0 {
		b.SchussAbsturz += anz
		b.ereignis("absturz", bubW/2, bubH-bubTod-34,
			"Absturz +"+strconv.Itoa(20*anz), anz)
	}
	return anz
}

func (b *bubBrett) anhaengen(x, y float64) {
	if b.Kugel == nil {
		return
	}
	farbe := b.Kugel.Farbe
	b.SchussBounces = b.Kugel.Bounces
	b.Kugel = nil
	if farbe == bubBombe {
		b.bombe(x, y)
		b.schussAbschluss()
		return
	}
	if farbe == bubBlitz {
		b.blitz(x, y)
		b.schussAbschluss()
		return
	}
	kandidaten := b.freieZellen()
	bestD := math.Inf(1)
	beste := [2]int{-1, -1}
	for _, k := range kandidaten {
		dx := b.zelleX(k[0], k[1]) - x
		dy := b.zelleY(k[0]) - y
		d := dx*dx + dy*dy
		if d < bestD {
			bestD = d
			beste = k
		}
	}
	if beste[0] < 0 {
		if b.SchussAktiv {
			b.schussAbschluss()
		}
		return
	}
	r, c := beste[0], beste[1]
	if r >= len(b.Feld) {
		b.Feld = append(b.Feld, bubReihe{V: b.reihenV(r), Z: make([]int, bubSp)})
	}
	b.SchussX = b.zelleX(r, c)
	b.SchussY = b.zelleY(r)
	if farbe == bubRegenbogen {
		farbe = b.waehleRegenbogenFarbe(r, c)
		b.ereignis("regenbogen", b.SchussX, b.SchussY, "Regenbogen!", 0)
	}
	if farbe < 0 || farbe > bubFarbenMax-1 {
		farbe = 0
	}
	b.Feld[r].Z[c] = farbe + 1
	b.pruefen(r, c)
	if b.SchussAktiv {
		b.schussAbschluss()
	}
}

// waehleRegenbogenFarbe sucht die Farbe, die an der Aufprallstelle die größte
// Gruppe ergibt; so wirkt der Regenbogen wie jede Farbe.
func (b *bubBrett) waehleRegenbogenFarbe(r, c int) int {
	bestFarbe, bestGroesse := -1, 0
	for _, n := range b.nachbarn(r, c) {
		if !b.kugelBei(n[0], n[1]) {
			continue
		}
		v := b.Feld[n[0]].Z[n[1]]
		if v == bubStein {
			continue
		}
		farbe := v - 1
		if farbe < 0 || farbe >= bubFarbenMax {
			continue
		}
		groesse := len(b.gleiche(n[0], n[1]))
		if groesse > bestGroesse || (groesse == bestGroesse && (bestFarbe < 0 || farbe < bestFarbe)) {
			bestFarbe, bestGroesse = farbe, groesse
		}
	}
	if bestFarbe >= 0 {
		return bestFarbe
	}
	return b.farbeKlug()
}

func (b *bubBrett) gleiche(r, c int) [][2]int {
	if r < 0 || r >= len(b.Feld) || c < 0 || c >= bubSp {
		return nil
	}
	farbe := b.Feld[r].Z[c]
	if farbe == 0 || farbe == bubStein {
		return nil
	}
	gesehen := map[[2]int]bool{{r, c}: true}
	stapel := [][2]int{{r, c}}
	treffer := [][2]int{}
	for len(stapel) > 0 {
		zelle := stapel[len(stapel)-1]
		stapel = stapel[:len(stapel)-1]
		treffer = append(treffer, zelle)
		for _, n := range b.nachbarn(zelle[0], zelle[1]) {
			if gesehen[n] || !b.kugelBei(n[0], n[1]) {
				continue
			}
			if b.Feld[n[0]].Z[n[1]] != farbe {
				continue
			}
			gesehen[n] = true
			stapel = append(stapel, n)
		}
	}
	return treffer
}

func (b *bubBrett) schwebende() [][2]int {
	erreichbar := map[[2]int]bool{}
	stapel := [][2]int{}
	for c := 0; c < bubSp; c++ {
		if b.kugelBei(0, c) {
			erreichbar[[2]int{0, c}] = true
			stapel = append(stapel, [2]int{0, c})
		}
	}
	for len(stapel) > 0 {
		zelle := stapel[len(stapel)-1]
		stapel = stapel[:len(stapel)-1]
		for _, n := range b.nachbarn(zelle[0], zelle[1]) {
			if erreichbar[n] || !b.kugelBei(n[0], n[1]) {
				continue
			}
			erreichbar[n] = true
			stapel = append(stapel, n)
		}
	}
	weg := [][2]int{}
	for r := 0; r < len(b.Feld); r++ {
		for c := 0; c < bubSp; c++ {
			if !b.kugelBei(r, c) {
				continue
			}
			if !erreichbar[[2]int{r, c}] {
				weg = append(weg, [2]int{r, c})
			}
		}
	}
	return weg
}

func (b *bubBrett) kette(mx, my float64) {
	radius := bubR * bubKetteRadius
	anz := 0
	for r := 0; r < len(b.Feld) && anz < bubKetteMax; r++ {
		for c := 0; c < bubSp && anz < bubKetteMax; c++ {
			if !b.kugelBei(r, c) {
				continue
			}
			dx := b.zelleX(r, c) - mx
			dy := b.zelleY(r) - my
			if dx*dx+dy*dy > radius*radius {
				continue
			}
			if b.entfernen(r, c, 25) {
				anz++
			}
		}
	}
	if anz > 0 {
		b.Ketten++
		b.ereignis("kette", mx, my, "Kette! +"+strconv.Itoa(25*anz), anz)
	}
}

func (b *bubBrett) pruefen(r, c int) {
	gruppe := b.gleiche(r, c)
	if len(gruppe) >= 3 {
		if len(gruppe) > b.SchussGruppe {
			b.SchussGruppe = len(gruppe)
		}
		mx, my := 0.0, 0.0
		for _, z := range gruppe {
			mx += b.zelleX(z[0], z[1])
			my += b.zelleY(z[0])
		}
		mx /= float64(len(gruppe))
		my /= float64(len(gruppe))
		b.SchussX, b.SchussY = mx, my
		for _, z := range gruppe {
			b.entfernen(z[0], z[1], 10)
		}
		bonus := 0
		if len(gruppe) >= 4 {
			bonus = 25 * (len(gruppe) - 3)
			b.Punkte += bonus
		}
		b.ereignis("platz", mx, my, "+"+strconv.Itoa(10*len(gruppe)+bonus), len(gruppe))
		if len(gruppe) >= 5 {
			b.kette(mx, my)
		}
		b.schwebendeEntfernen()
	}
	b.pruefeEnde()
}

// naechsteZelle liefert die nächste besetzte Zelle zu einem Punkt.
func (b *bubBrett) naechsteZelle(x, y float64) (int, int, bool) {
	bestD := math.Inf(1)
	br, bc := -1, -1
	for r := 0; r < len(b.Feld); r++ {
		for c := 0; c < bubSp; c++ {
			if !b.kugelBei(r, c) {
				continue
			}
			dx := b.zelleX(r, c) - x
			dy := b.zelleY(r) - y
			d := dx*dx + dy*dy
			if d < bestD {
				bestD = d
				br, bc = r, c
			}
		}
	}
	return br, bc, br >= 0
}

func (b *bubBrett) bombe(x, y float64) {
	radius := bubR * 2.8
	// Explosion um die getroffene Kugel herum: so bricht sie auch bei
	// schrägem Aufprall eine ganze Gruppe auf (Mitte + sechs Nachbarn).
	bx, by := x, y
	r0, c0, ok := b.naechsteZelle(x, y)
	if ok {
		bx, by = b.zelleX(r0, c0), b.zelleY(r0)
	}
	b.SchussX, b.SchussY = bx, by
	anz := 0
	for r := 0; r < len(b.Feld); r++ {
		for c := 0; c < bubSp; c++ {
			if !b.kugelBei(r, c) {
				continue
			}
			dx := b.zelleX(r, c) - bx
			dy := b.zelleY(r) - by
			if dx*dx+dy*dy <= radius*radius {
				if b.entfernen(r, c, 15) {
					anz++
				}
			}
		}
	}
	if anz == 0 && ok {
		if b.entfernen(r0, c0, 15) {
			anz++
		}
		for _, n := range b.nachbarn(r0, c0) {
			if b.entfernen(n[0], n[1], 15) {
				anz++
			}
		}
	}
	b.ereignis("bombe", bx, by, "Bombe! +"+strconv.Itoa(15*anz), anz)
	b.schwebendeEntfernen()
}

func (b *bubBrett) blitz(x, y float64) {
	r0, c0, ok := b.naechsteZelle(x, y)
	if !ok {
		b.ereignis("blitz", x, y, "Blitz – kein Ziel", 0)
		return
	}
	b.SchussX, b.SchussY = b.zelleX(r0, c0), b.zelleY(r0)
	anz := 0
	for c := 0; c < bubSp; c++ {
		if b.entfernen(r0, c, 15) {
			anz++
		}
	}
	for r := 0; r < len(b.Feld); r++ {
		if r == r0 {
			continue
		}
		if b.entfernen(r, c0, 15) {
			anz++
		}
	}
	b.ereignis("blitz", b.SchussX, b.SchussY, "Blitz! +"+strconv.Itoa(15*anz), anz)
	b.schwebendeEntfernen()
}

func (b *bubBrett) feuerBeenden() {
	if b.Kugel != nil {
		b.SchussBounces = b.Kugel.Bounces
	}
	b.Kugel = nil
	b.schwebendeEntfernen()
	if b.SchussAktiv {
		b.schussAbschluss()
	}
}

// schussAbschluss rechnet Kombo, Bonus, Angriff und Fortschritt eines
// abgeschlossenen Schusses ab.
func (b *bubBrett) schussAbschluss() {
	if !b.SchussAktiv {
		return
	}
	b.SchussAktiv = false
	entf := b.SchussEntfernt
	spez := b.SchussArt
	if entf >= 3 {
		b.Combo++
		if b.Combo > b.BesteCombo {
			b.BesteCombo = b.Combo
		}
	} else {
		b.Combo = 0
	}

	tx := b.SchussX
	ty := b.SchussY - bubR*2.2
	if tx <= 0 {
		tx = bubW / 2
	}
	if ty < bubR+b.Decke+14 {
		ty = bubR + b.Decke + 30
	}

	if b.Combo >= 2 {
		kb := 25 * (b.Combo - 1)
		b.Punkte += kb
		b.ereignis("kombo", tx, ty, "Kombo ×"+strconv.Itoa(b.Combo)+" +"+strconv.Itoa(kb), b.Combo)
		ty += 18
	}
	if entf >= 3 && b.SchussBounces > 0 {
		b.Punkte += 30
		b.ereignis("bande", tx, ty, "Bande! +30", b.SchussBounces)
		ty += 18
	}
	spezBonus := 0
	spezText := ""
	switch spez {
	case bubBombe:
		if entf >= 6 {
			spezBonus = 50
		} else if entf >= 3 {
			spezBonus = 20
		}
		spezText = "Bombe"
	case bubBlitz:
		if entf >= 5 {
			spezBonus = 40
		} else if entf >= 3 {
			spezBonus = 20
		}
		spezText = "Blitz"
	case bubRegenbogen:
		if entf >= 3 {
			spezBonus = 35
		}
		spezText = "Regenbogen"
	case bubFeuer:
		if entf >= 3 {
			spezBonus = 30
		} else if entf >= 1 {
			spezBonus = 10 * entf
		}
		spezText = "Feuer"
	case bubFarbwechsel:
		if entf >= 3 {
			spezBonus = 25
		}
		spezText = "Farbwechsel"
	}
	if spezBonus > 0 {
		b.Punkte += spezBonus
		b.ereignis("spezial", tx, ty, spezText+"! +"+strconv.Itoa(spezBonus), spez)
		ty += 18
	}
	if b.kugeln() == 0 && entf > 0 {
		b.Punkte += 100
		b.ereignis("leer", bubW/2, bubH/2, "Feld leer! +100", 100)
	}

	staerke := 0
	if b.SchussGruppe >= 4 {
		staerke = 1
	}
	if b.SchussGruppe >= 5 {
		staerke = 2
	}
	if b.SchussGruppe >= 6 {
		staerke = 3
	}
	if entf >= 6 && staerke < 2 {
		staerke = 2
	}
	if entf >= 9 {
		staerke = 3
	}
	if b.Combo >= 2 && staerke < 1 {
		staerke = 1
	}
	if b.Combo >= 3 && staerke < 2 {
		staerke = 2
	}
	if b.Combo >= 4 {
		staerke = 3
	}
	if b.SchussAbsturz >= 4 && staerke < 1 {
		staerke = 1
	}
	if spez == bubBombe && entf >= 6 && staerke < 2 {
		staerke = 2
	}
	if spez == bubBlitz && entf >= 6 && staerke < 2 {
		staerke = 2
	}
	if spez == bubFeuer && entf >= 3 && staerke < 1 {
		staerke = 1
	}
	if staerke > 0 && b.Zustand == "laeuft" {
		if staerke > 3 {
			staerke = 3
		}
		b.Ausgang = append(b.Ausgang, bubAngriff{Staerke: staerke})
	}
}

func (b *bubBrett) pruefeEnde() {
	for r := 0; r < len(b.Feld); r++ {
		for c := 0; c < bubSp; c++ {
			if !b.kugelBei(r, c) {
				continue
			}
			if b.zelleY(r)+bubR >= bubH-bubTod {
				b.ende()
				return
			}
		}
	}
}

func (b *bubBrett) neueReihe() {
	if len(b.Feld) == 0 {
		b.Feld = append(b.Feld, bubReihe{V: 0, Z: make([]int, bubSp)})
	}
	v := 1 - b.Feld[0].V
	b.ReihenAnzahl++
	z := b.reihenMuster()
	b.Feld = append([]bubReihe{{V: v, Z: z}}, b.Feld...)
	b.ereignis("reihe", bubW/2, bubR+b.Decke+10, "Neue Reihe!", 0)
	b.pruefeEnde()
}

func (b *bubBrett) findeTreffer(x, y float64) (int, int, bool) {
	bestD := math.Inf(1)
	br, bc := -1, -1
	for r := 0; r < len(b.Feld); r++ {
		for c := 0; c < bubSp; c++ {
			if !b.kugelBei(r, c) {
				continue
			}
			dx := b.zelleX(r, c) - x
			dy := b.zelleY(r) - y
			d := dx*dx + dy*dy
			if d < bubR*bubR*3.1 && d < bestD {
				bestD = d
				br, bc = r, c
			}
		}
	}
	return br, bc, br >= 0
}

func (b *bubBrett) trifftKugel(x, y float64) bool {
	_, _, ok := b.findeTreffer(x, y)
	return ok
}

func (b *bubBrett) bewegen() {
	k := b.Kugel
	if k == nil {
		return
	}
	schritte := int(math.Ceil(math.Hypot(k.VX, k.VY) / 3))
	if schritte < 1 {
		schritte = 1
	}
	sx := k.VX / float64(schritte)
	sy := k.VY / float64(schritte)
	for i := 0; i < schritte; i++ {
		k.X += sx
		k.Y += sy
		if k.X < bubR+1 {
			k.X = bubR + 1
			k.VX = math.Abs(k.VX)
			k.Bounces++
		}
		if k.X > bubW-bubR-1 {
			k.X = bubW - bubR - 1
			k.VX = -math.Abs(k.VX)
			k.Bounces++
		}
		if k.Y <= bubR+1+b.Decke {
			if k.Farbe == bubFeuer {
				b.feuerBeenden()
			} else {
				b.anhaengen(k.X, k.Y)
			}
			return
		}
		if rr, cc, ok := b.findeTreffer(k.X, k.Y); ok {
			if k.Farbe == bubFeuer {
				b.SchussX, b.SchussY = b.zelleX(rr, cc), b.zelleY(rr)
				b.entfernen(rr, cc, 15)
				b.ereignis("feuer", b.SchussX, b.SchussY, "Feuer!", 1)
				k.Durch--
				if k.Durch <= 0 {
					b.feuerBeenden()
					return
				}
				continue
			}
			b.anhaengen(k.X, k.Y)
			return
		}
	}
}

func (b *bubBrett) schritt() {
	if b.Zustand != "laeuft" {
		return
	}
	b.Spielzeit += bubTakt
	if b.AngriffRuhe > 0 {
		b.AngriffRuhe--
	}
	b.stufeAktualisieren()
	if b.Zustand != "laeuft" {
		return
	}
	if b.Kugel != nil {
		b.bewegen()
	} else if b.Schuesse >= b.ReihenBisNeu {
		b.Schuesse = 0
		b.neueReihe()
	}
}

func (b *bubBrett) ende() {
	if b.Zustand != "laeuft" {
		return
	}
	b.Zustand = "ende"
}

func bubAngriffName(staerke int) string {
	switch staerke {
	case 1:
		return "Steinreihe"
	case 2:
		return "Steinlawine"
	default:
		return "Großangriff"
	}
}

// angriffAnwenden schiebt dem Gegner eine Angriffsreihe ins Feld. Die
// Rettungsbremse lässt immer zwei Reihen Luft zur goldenen Linie; direkt nach
// einem Treffer schützt eine kurze Sperre vor Kettenangriffen.
func (b *bubBrett) angriffAnwenden(staerke int) bool {
	if b.Zustand != "laeuft" {
		return false
	}
	if staerke < 1 {
		staerke = 1
	}
	if staerke > 3 {
		staerke = 3
	}
	if b.AngriffRuhe > 0 {
		b.ereignis("schutz", bubW/2, bubR+b.Decke+14,
			"Schutz aktiv – Angriff abgewehrt!", 0)
		return false
	}
	// Unterste belegte Reihe suchen.
	unten := math.Inf(-1)
	for r := 0; r < len(b.Feld); r++ {
		for c := 0; c < bubSp; c++ {
			if b.kugelBei(r, c) {
				if y := b.zelleY(r); y > unten {
					unten = y
				}
			}
		}
	}
	if !math.IsInf(unten, -1) {
		nachEinfuegen := unten + bubRh + bubR
		if nachEinfuegen+bubRh*bubAngriffSicherheit >= bubH-bubTod {
			b.ereignis("schutz", bubW/2, bubH-bubTod-28,
				"Rettungslinie – Angriff abgewehrt!", 0)
			return false
		}
	}
	steine, farben := 2, 2
	if staerke == 2 {
		steine, farben = 3, 3
	} else if staerke == 3 {
		steine, farben = 3, 4
	}
	v := 0
	if len(b.Feld) > 0 {
		v = 1 - b.Feld[0].V
	}
	z := make([]int, bubSp)
	cols := make([]int, bubSp)
	for i := range cols {
		cols[i] = i
	}
	for i := bubSp - 1; i > 0; i-- {
		j := int(b.Zufall.next() * float64(i+1))
		cols[i], cols[j] = cols[j], cols[i]
	}
	idx := 0
	for i := 0; i < steine && idx < bubSp; i++ {
		z[cols[idx]] = bubStein
		idx++
	}
	for i := 0; i < farben && idx < bubSp; i++ {
		z[cols[idx]] = b.farbeKlug() + 1
		idx++
	}
	b.Feld = append([]bubReihe{{V: v, Z: z}}, b.Feld...)
	b.AngriffRuhe = bubAngriffRuhe
	b.ereignis("angriff", bubW/2, bubR+b.Decke+14,
		"ANGRIFF! "+bubAngriffName(staerke), staerke)
	b.pruefeEnde()
	return true
}

func (b *bubBrett) kugeln() int {
	n := 0
	for r := range b.Feld {
		for c := 0; c < bubSp; c++ {
			if b.Feld[r].Z[c] != 0 {
				n++
			}
		}
	}
	return n
}

// ---------------------------------------------------------------- Partie

type BubbleSpieler struct {
	ID    string    `json:"id"`
	Name  string    `json:"name"`
	Nr    int       `json:"-"`
	Brett *bubBrett `json:"-"`
}

type BubbleGame struct {
	ID       string          `json:"id"`
	HostID   string          `json:"hostId"`
	Status   string          `json:"status"` // invited, spiel, ende
	Spieler  []BubbleSpieler `json:"spieler"`
	Gewinner int             `json:"-"`
	Meldung  string          `json:"meldung"`
	Note     string          `json:"note"`
	Sieger   string          `json:"sieger,omitempty"`
	Zuletzt  time.Time       `json:"-"`
	Rest     float64         `json:"-"`
	Runde    int             `json:"-"`
	BotID    string          `json:"-"`
	BotStufe string          `json:"-"`
	BotFrist time.Time       `json:"-"`
}

type BubbleBrettSicht struct {
	Reihen           []bubReihe    `json:"reihen"`
	Punkte           int           `json:"punkte"`
	Schuesse         int           `json:"schuesse"`
	Kugeln           int           `json:"kugeln"`
	Aktuell          int           `json:"aktuell"`
	Naechste         int           `json:"naechste"`
	Farbwahl         int           `json:"farbwahl"`
	Winkel           float64       `json:"winkel"`
	Kugel            *bubKugel     `json:"kugel"`
	SchuesseBisReihe int           `json:"schuesseBisReihe"`
	ReihenBisNeu     int           `json:"reihenBisNeu"`
	Stufe            int           `json:"stufe"`
	Decke            float64       `json:"decke"`
	Farben           int           `json:"farben"`
	Combo            int           `json:"combo"`
	BesteCombo       int           `json:"besteKombo"`
	Ketten           int           `json:"ketten"`
	Zeit             float64       `json:"zeit"`
	Zustand          string        `json:"zustand"`
	Ereignisse       []bubEreignis `json:"ereignisse,omitempty"`
}

type BubbleSpielerSicht struct {
	ID               string  `json:"id"`
	Name             string  `json:"name"`
	Nr               int     `json:"nr"`
	Punkte           int     `json:"punkte"`
	Kugeln           int     `json:"kugeln"`
	Reihen           int     `json:"reihen"`
	SchuesseBisReihe int     `json:"schuesseBisReihe"`
	Stufe            int     `json:"stufe"`
	Decke            float64 `json:"decke"`
	Farben           int     `json:"farben"`
	Combo            int     `json:"combo"`
	Verloren         bool    `json:"verloren"`
}

type BubbleAnsicht struct {
	ID       string               `json:"id"`
	HostID   string               `json:"hostId"`
	Status   string               `json:"status"`
	Spalten  int                  `json:"spalten"`
	Radius   float64              `json:"radius"`
	Breite   float64              `json:"breite"`
	Hoehe    float64              `json:"hoehe"`
	Linie    float64              `json:"linie"`
	Stufe    int                  `json:"stufe"`
	Runde    int                  `json:"runde"`
	Brett    *BubbleBrettSicht    `json:"brett"`
	Spieler  []BubbleSpielerSicht `json:"spieler"`
	Gewinner int                  `json:"gewinner"`
	Meldung  string               `json:"meldung"`
	Note     string               `json:"note"`
	Sieger   string               `json:"sieger,omitempty"`
	Du       int                  `json:"du"`
	Tick     int64                `json:"tick"`
}

func bubbleSitz(g *BubbleGame, id string) int {
	for i, p := range g.Spieler {
		if p.ID == id {
			return i
		}
	}
	return -1
}

// bubbleSitzWeg entfernt genau einen Spieler aus dem Tisch. Bleibt der andere
// Spieler sitzen, läuft dessen Feld weiter und der Gastgeber wechselt bei
// Bedarf. Erst wenn niemand mehr sitzt, ist die Partie fertig und wird vom
// Aufrufer gelöscht.
func bubbleSitzWeg(g *BubbleGame, id, _ string) (bool, bool, int) {
	if g == nil {
		return false, false, 0
	}
	if bubbleSitz(g, id) < 0 {
		return false, false, len(g.Spieler)
	}
	rest := make([]BubbleSpieler, 0, len(g.Spieler))
	for _, p := range g.Spieler {
		if p.ID != id {
			rest = append(rest, p)
		}
	}
	g.Spieler = rest
	if len(rest) == 0 {
		return true, true, 0
	}
	if g.HostID == id {
		g.HostID = rest[0].ID
	}
	if g.Status == "invited" {
		g.Note = rest[0].Name + " ist Gastgeber. Der Tisch wartet auf einen zweiten Spieler."
	} else if g.Status == "spiel" && len(rest) == 1 {
		g.Note = rest[0].Name + " spielt allein weiter – der Gegner hat verlassen."
	}
	return true, false, len(rest)
}

func bubbleNeu(ID, hostID string, spieler []BubbleSpieler) *BubbleGame {
	return &BubbleGame{
		ID:       ID,
		HostID:   hostID,
		Status:   "invited",
		Spieler:  spieler,
		Gewinner: -1,
		Zuletzt:  time.Now(),
		Note:     "Tisch eröffnet – gesucht wird ein zweiter Spieler.",
	}
}

func (g *BubbleGame) starten() {
	for i := range g.Spieler {
		g.Spieler[i].Brett = bubNeuesBrett()
		g.Spieler[i].Brett.los()
	}
	g.Runde++
	g.Status = "spiel"
	g.Gewinner = -1
	g.Sieger = ""
	g.Meldung = ""
	g.Note = "Los! Sonderkugeln nutzen, Kombos bauen und den Gegner mit Steinreihen unter Druck setzen."
	g.Rest = 0
	g.Zuletzt = time.Now()
}

// angriffeWeiterreichen gibt die Angriffe eines Feldes an das andere Feld weiter.
func (g *BubbleGame) angriffeWeiterreichen() {
	if g == nil || g.Status != "spiel" || len(g.Spieler) < 2 {
		for i := range g.Spieler {
			if g.Spieler[i].Brett != nil {
				g.Spieler[i].Brett.Ausgang = nil
			}
		}
		return
	}
	for i := range g.Spieler {
		b := g.Spieler[i].Brett
		if b == nil || len(b.Ausgang) == 0 {
			continue
		}
		aus := b.Ausgang
		b.Ausgang = nil
		ziel := g.Spieler[1-i].Brett
		for _, a := range aus {
			if ziel == nil || b == nil || g.Status != "spiel" {
				continue
			}
			name := bubAngriffName(a.Staerke)
			if ziel.angriffAnwenden(a.Staerke) {
				b.ereignis("angriff_gesendet", bubW/2, bubR+b.Decke+20,
					"Angriff gesendet: "+name, a.Staerke)
			} else {
				b.ereignis("angriff_gesendet", bubW/2, bubR+b.Decke+20,
					"Angriff abgewehrt!", a.Staerke)
			}
		}
	}
}

// bubbleWeiter rechnet die Kugeln beider Felder bis jetzt weiter.
func bubbleWeiter(g *BubbleGame) {
	if g == nil || g.Status != "spiel" {
		return
	}
	jetzt := time.Now()
	dt := jetzt.Sub(g.Zuletzt).Seconds()
	if dt < 0 {
		dt = 0
	}
	if dt > bubVorsprung {
		dt = bubVorsprung
	}
	g.Zuletzt = jetzt
	g.Rest += dt
	schritte := 0
	for g.Rest >= bubTakt && g.Status == "spiel" && schritte < bubMaxSchritte {
		g.Rest -= bubTakt
		schritte++
		for i := range g.Spieler {
			if g.Spieler[i].Brett != nil {
				g.Spieler[i].Brett.schritt()
			}
		}
		g.angriffeWeiterreichen()
		for i := range g.Spieler {
			if g.Spieler[i].Brett != nil && g.Spieler[i].Brett.Zustand == "ende" {
				g.verloren(i)
				break
			}
		}
	}
	if schritte >= bubMaxSchritte {
		g.Rest = 0
	}
}

func (g *BubbleGame) verloren(sitz int) {
	if g.Status != "spiel" || sitz < 0 || sitz >= len(g.Spieler) {
		return
	}
	if len(g.Spieler) < 2 {
		p := g.Spieler[sitz]
		g.Status = "ende"
		g.Gewinner = p.Nr
		g.Sieger = p.Name
		g.Meldung = p.Name + " hat das Feld zu Ende gespielt."
		g.Note = "Neue Partie startet mit einem Klick."
		return
	}
	verlierer := g.Spieler[sitz]
	gewinner := g.Spieler[1-sitz]
	g.Status = "ende"
	g.Gewinner = gewinner.Nr
	g.Sieger = gewinner.Name
	if verlierer.Brett != nil && gewinner.Brett != nil {
		g.Meldung = verlierer.Name + " hat die goldene Linie überschritten – " + gewinner.Name +
			" gewinnt mit " + strconv.Itoa(gewinner.Brett.Punkte) + " zu " + strconv.Itoa(verlierer.Brett.Punkte) + " Punkten."
	} else {
		g.Meldung = verlierer.Name + " hat die goldene Linie überschritten – " + gewinner.Name + " gewinnt."
	}
	g.Note = "Neue Partie startet mit einem Klick."
}

func bubbleAnsicht(g *BubbleGame, id string) *BubbleAnsicht {
	if g == nil {
		return nil
	}
	du := bubbleSitz(g, id)
	a := &BubbleAnsicht{
		ID:       g.ID,
		HostID:   g.HostID,
		Status:   g.Status,
		Spalten:  bubSp,
		Radius:   bubR,
		Breite:   bubW,
		Hoehe:    bubH,
		Linie:    bubH - bubTod,
		Stufe:    1,
		Runde:    g.Runde,
		Gewinner: g.Gewinner,
		Meldung:  g.Meldung,
		Note:     g.Note,
		Sieger:   g.Sieger,
		Du:       du,
		Tick:     time.Now().UnixMilli(),
	}
	a.Spieler = []BubbleSpielerSicht{}
	for _, p := range g.Spieler {
		s := BubbleSpielerSicht{ID: p.ID, Name: p.Name, Nr: p.Nr, Stufe: 1, Farben: bubFarben}
		if p.Brett != nil {
			s.Punkte = p.Brett.Punkte
			s.Kugeln = p.Brett.kugeln()
			s.Reihen = len(p.Brett.Feld)
			rest := p.Brett.ReihenBisNeu - p.Brett.Schuesse
			if rest < 0 {
				rest = 0
			}
			s.SchuesseBisReihe = rest
			s.Stufe = p.Brett.Stufe
			s.Decke = p.Brett.Decke
			s.Farben = p.Brett.FarbenAktiv
			s.Combo = p.Brett.Combo
			s.Verloren = p.Brett.Zustand == "ende"
		}
		a.Spieler = append(a.Spieler, s)
	}
	if du >= 0 && g.Spieler[du].Brett != nil {
		b := g.Spieler[du].Brett
		rest := b.ReihenBisNeu - b.Schuesse
		if rest < 0 {
			rest = 0
		}
		sicht := &BubbleBrettSicht{
			Reihen:           b.Feld,
			Punkte:           b.Punkte,
			Schuesse:         b.Schuesse,
			Kugeln:           b.kugeln(),
			Aktuell:          b.Aktuell,
			Naechste:         b.Naechste,
			Farbwahl:         b.Farbwahl,
			Winkel:           math.Round(b.Winkel*1000) / 1000,
			SchuesseBisReihe: rest,
			ReihenBisNeu:     b.ReihenBisNeu,
			Stufe:            b.Stufe,
			Decke:            b.Decke,
			Farben:           b.FarbenAktiv,
			Combo:            b.Combo,
			BesteCombo:       b.BesteCombo,
			Ketten:           b.Ketten,
			Zeit:             math.Round(b.Spielzeit*10) / 10,
			Zustand:          b.Zustand,
			Ereignisse:       append([]bubEreignis(nil), b.Ereignisse...),
		}
		if b.Kugel != nil {
			sicht.Kugel = &bubKugel{
				X:     math.Round(b.Kugel.X),
				Y:     math.Round(b.Kugel.Y),
				Farbe: b.Kugel.Farbe,
			}
		}
		a.Brett = sicht
		a.Stufe = b.Stufe
	}
	return a
}

// ---------------------------------------------------------------- Endpunkt

func bubbleHandler(w http.ResponseWriter, r *http.Request) {
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	if code == "" {
		http.Error(w, "Spielraum-Code fehlt", http.StatusBadRequest)
		return
	}

	if r.Method == http.MethodGet {
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		mu.Lock()
		room := rooms[code]
		if room == nil {
			mu.Unlock()
			http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
			return
		}
		if _, ok := room.Players[id]; !ok {
			mu.Unlock()
			http.Error(w, "Bitte zuerst dem Spielraum beitreten.", http.StatusForbidden)
			return
		}
		bubbleWeiter(room.Bubble)
		// Der Bot schießt auf seinem eigenen Feld, sobald es frei ist.
		bubbleBotTreiben(room.Bubble, time.Now())
		game := bubbleAnsicht(room.Bubble, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID     string  `json:"id"`
		Winkel float64 `json:"winkel"`
		Farbe  *int    `json:"farbe"`
		Stufe  string  `json:"stufe"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	input.ID = kennung(r)
	action := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("action")))

	mu.Lock()
	room := rooms[code]
	if room == nil {
		mu.Unlock()
		http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
		return
	}
	room.cleanPlayers()
	player, ok := room.Players[input.ID]
	if !ok {
		mu.Unlock()
		http.Error(w, "Bitte erneut dem Spielraum beitreten.", http.StatusForbidden)
		return
	}
	zeit := uhrzeit(time.Now())

	switch action {
	// Gegen den Server-Bot: der Mensch bleibt Gastgeber, der Computer sitzt
	// am zweiten Feld, und das Duell startet sofort.
	case "create":
		if room.Bubble != nil && room.Bubble.Status != "ende" {
			mu.Unlock()
			http.Error(w, "Es läuft schon ein Bubble-Shooter-Duell.", http.StatusConflict)
			return
		}
		room.Bubble = bubbleNeu(randomCode(), input.ID,
			[]BubbleSpieler{{ID: input.ID, Name: player.Name, Nr: 1}})
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "eröffnet ein Duell in Bubble Shooter – mitspielen über die Spielkarte.",
			Time:     zeit,
			SenderID: input.ID,
		})

	case "join":
		game := room.Bubble
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet kein Tisch auf Mitspieler.", http.StatusConflict)
			return
		}
		if bubbleSitz(game, input.ID) >= 0 {
			break
		}
		if len(game.Spieler) >= 2 {
			mu.Unlock()
			http.Error(w, "Der Tisch ist voll.", http.StatusConflict)
			return
		}
		game.Spieler = append(game.Spieler, BubbleSpieler{ID: input.ID, Name: player.Name, Nr: 2})
		game.Note = player.Name + " sitzt mit am Tisch. Der Gastgeber startet."

	case "start":
		game := room.Bubble
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet kein Duell auf den Start.", http.StatusConflict)
			return
		}
		if len(game.Spieler) < 2 {
			mu.Unlock()
			http.Error(w, "Das Duell braucht zwei Spieler.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Nur der Gastgeber startet das Duell.", http.StatusForbidden)
			return
		}
		game.starten()

	case "schiessen":
		game := room.Bubble
		if game == nil || game.Status != "spiel" {
			mu.Unlock()
			http.Error(w, "Gerade läuft kein Duell.", http.StatusConflict)
			return
		}
		sitz := bubbleSitz(game, input.ID)
		if sitz < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if input.Winkel != input.Winkel || input.Winkel > 10 || input.Winkel < -10 {
			mu.Unlock()
			http.Error(w, "Ungültiger Winkel.", http.StatusBadRequest)
			return
		}
		wahl := []int{}
		if input.Farbe != nil {
			if *input.Farbe < 0 || *input.Farbe >= bubFarbenMax {
				mu.Unlock()
				http.Error(w, "Ungültige Farbe.", http.StatusBadRequest)
				return
			}
			wahl = append(wahl, *input.Farbe)
		}
		if !game.Spieler[sitz].Brett.schiessen(input.Winkel, wahl...) {
			mu.Unlock()
			http.Error(w, "Jetzt geht kein Schuss.", http.StatusConflict)
			return
		}

	case "reset":
		game := room.Bubble
		if game == nil || game.Status != "ende" {
			mu.Unlock()
			http.Error(w, "Ein neues Duell geht erst nach dem Ende.", http.StatusConflict)
			return
		}
		if bubbleSitz(game, input.ID) < 0 {
			mu.Unlock()
			http.Error(w, "Du gehörst nicht zu diesem Duell.", http.StatusForbidden)
			return
		}
		frisch := bubbleNeu(game.ID, game.HostID, []BubbleSpieler{})
		frisch.Runde = game.Runde
		frisch.Note = "Neues Duell – der Gastgeber startet."
		for _, p := range game.Spieler {
			frisch.Spieler = append(frisch.Spieler, BubbleSpieler{ID: p.ID, Name: p.Name, Nr: p.Nr})
		}
		frisch.BotID, frisch.BotStufe = game.BotID, game.BotStufe
		if frisch.BotID != "" {
			frisch.starten()
		}
		room.Bubble = frisch

	default:
		mu.Unlock()
		http.Error(w, "Unbekannte Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	bubbleWeiter(room.Bubble)
	result := bubbleAnsicht(room.Bubble, input.ID)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

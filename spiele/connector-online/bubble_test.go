package main

import (
	"math"
	"testing"
	"time"
)

// Die Farben der Startreihen stammen aus mulberry32(7) – dieselbe Folge wie
// in der lokalen Fassung, damit beide Felder gleich aussehen.
var bubStartReihen = []string{"0032211", "0221032", "0112130", "3000123", "0322232", "3300110"}

func TestBubbleZufallUndStart(t *testing.T) {
	b := bubNeuesBrett()
	if len(b.Feld) != bubReihen {
		t.Fatalf("%d Reihen statt %d", len(b.Feld), bubReihen)
	}
	for r := range b.Feld {
		if len(b.Feld[r].Z) != bubSp {
			t.Fatalf("Reihe %d hat %d Spalten", r, len(b.Feld[r].Z))
		}
		if b.Feld[r].V != r%2 {
			t.Fatalf("Reihe %d hat Versatz %d", r, b.Feld[r].V)
		}
		got := ""
		for _, v := range b.Feld[r].Z {
			if v < 1 || v > bubFarben {
				t.Fatalf("Farbe %d außerhalb 1..%d", v, bubFarben)
			}
			got += string(rune('0' + v - 1))
		}
		if got != bubStartReihen[r] {
			t.Fatalf("Reihe %d: %s, erwartet %s", r, got, bubStartReihen[r])
		}
	}
	if b.kugeln() != bubReihen*bubSp {
		t.Fatalf("%d Kugeln auf dem Startfeld", b.kugeln())
	}
	if b.Zustand != "start" {
		t.Fatalf("Zustand %q", b.Zustand)
	}
	// Zwei Felder starten gleich.
	z := bubNeuesBrett()
	for r := range b.Feld {
		for c := 0; c < bubSp; c++ {
			if z.Feld[r].Z[c] != b.Feld[r].Z[c] {
				t.Fatal("zwei Felder starten unterschiedlich")
			}
		}
	}
	// Goldene Linie: 66 px über dem Boden.
	if bubH-bubTod != 494 {
		t.Fatalf("goldene Linie bei %v", bubH-bubTod)
	}
}

func TestBubbleSchussHaengtAn(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	vorher := b.kugeln()
	nachschub := b.Naechste
	if !b.schiessen(0) {
		t.Fatal("Schuss ging nicht los")
	}
	if b.schiessen(0) {
		t.Fatal("zweiter Schuss während des Flugs erlaubt")
	}
	if b.Schuesse != 1 || b.Aktuell != nachschub {
		t.Fatalf("Nachschub falsch: Schüsse %d, Kugel %d statt %d", b.Schuesse, b.Aktuell, nachschub)
	}
	for i := 0; i < 200 && b.Kugel != nil; i++ {
		b.schritt()
	}
	if b.Kugel != nil {
		t.Fatal("Kugel hängt in der Luft")
	}
	nach := b.kugeln()
	// Entweder eine Kugel mehr oder eine Dreiergruppe geplatzt.
	if nach != vorher+1 && nach > vorher {
		t.Fatalf("Kugeln %d → %d (erwartet +1 oder weniger)", vorher, nach)
	}
	if b.Zustand != "laeuft" {
		t.Fatalf("Feld ist nach einem Schuss schon vorbei: %q", b.Zustand)
	}
}

func TestBubbleDreiergruppeUndAbsturz(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	// Ein leeres Feld mit drei gleichfarbigen Kugeln in der obersten Reihe.
	b.Feld = []bubReihe{{V: 0, Z: make([]int, bubSp)}}
	b.Feld[0].Z[0] = 1
	b.Feld[0].Z[1] = 1
	// Eine Kugel hängt allein darunter (Reihe 1) und muss mit abstürzen.
	b.Feld = append(b.Feld, bubReihe{V: 1, Z: make([]int, bubSp)})
	b.Feld[1].Z[0] = 2
	vorher := b.kugeln()
	b.Kugel = &bubKugel{X: b.zelleX(0, 2), Y: b.zelleY(0), Farbe: 0}
	b.anhaengen(b.zelleX(0, 2), b.zelleY(0))
	if b.Punkte != 30+20 {
		t.Fatalf("Punkte %d (Dreiergruppe 30 + Absturz 20 erwartet)", b.Punkte)
	}
	if b.kugeln() != 0 {
		t.Fatalf("%d Kugeln übrig (vorher %d)", b.kugeln(), vorher)
	}
}

func TestBubbleNachschubUndLinie(t *testing.T) {
	g := bubbleNeu("BG-TEST", "p1", []BubbleSpieler{
		{ID: "p1", Name: "Anna", Nr: 1},
		{ID: "p2", Name: "Ben", Nr: 2},
	})
	g.starten()
	b := g.Spieler[0].Brett
	reihen := len(b.Feld)

	// Sechs Schüsse ohne Flug: jeder Schuss zählt, nach dem sechsten kommt
	// eine neue Reihe – genau wie lokal.
	for i := 0; i < bubReihenBisNeu; i++ {
		if !b.schiessen(0) {
			t.Fatalf("Schuss %d ging nicht los", i+1)
		}
		b.Kugel = nil
		b.schritt()
	}
	if len(b.Feld) != reihen+1 {
		t.Fatalf("%d Reihen nach sechs Schüssen, erwartet %d", len(b.Feld), reihen+1)
	}
	if b.Schuesse != 0 {
		t.Fatalf("Schusszähler steht bei %d", b.Schuesse)
	}
}

func TestBubbleGoldeneLinieVerliert(t *testing.T) {
	g := bubbleNeu("BG-TEST", "p1", []BubbleSpieler{
		{ID: "p1", Name: "Anna", Nr: 1},
		{ID: "p2", Name: "Ben", Nr: 2},
	})
	g.starten()
	anna := g.Spieler[0].Brett

	// 22 Reihen reichen bis an die goldene Linie (zelleY(21)+R ≥ 494).
	anna.Feld = nil
	for r := 0; r < 22; r++ {
		anna.Feld = append(anna.Feld, bubReihe{V: r % 2, Z: make([]int, bubSp)})
	}
	anna.pruefeEnde()
	if anna.Zustand != "laeuft" {
		t.Fatalf("leere Reihen beenden das Feld: Zustand %q", anna.Zustand)
	}

	// Jetzt eine Kugel in der untersten Reihe – sie berührt die Linie.
	anna.Feld[len(anna.Feld)-1].Z[0] = 1
	anna.pruefeEnde()
	if anna.Zustand != "ende" {
		t.Fatal("Kugel unter der goldenen Linie beendet das Feld nicht")
	}

	g.verloren(0)
	if g.Status != "ende" || g.Gewinner != 2 || g.Sieger != "Ben" {
		t.Fatalf("Duellende falsch: Status %s, Gewinner %d, Sieger %q", g.Status, g.Gewinner, g.Sieger)
	}
	if g.Meldung == "" {
		t.Fatal("Meldung fehlt")
	}
	// Ein zweiter Verlust ändert nichts mehr.
	g.verloren(1)
	if g.Gewinner != 2 {
		t.Fatal("Gewinner wurde nachträglich überschrieben")
	}
}

func TestBubbleWandUndAnsicht(t *testing.T) {
	g := bubbleNeu("BG-TEST", "p1", []BubbleSpieler{
		{ID: "p1", Name: "Anna", Nr: 1},
		{ID: "p2", Name: "Ben", Nr: 2},
	})
	g.starten()
	b := g.Spieler[0].Brett
	if !b.schiessen(1.25) {
		t.Fatal("Schuss ging nicht los")
	}
	min, max, gesehen := math.Inf(1), math.Inf(-1), 0
	for i := 0; i < 300 && b.Kugel != nil; i++ {
		b.schritt()
		if b.Kugel != nil {
			min = math.Min(min, b.Kugel.X)
			max = math.Max(max, b.Kugel.X)
			gesehen++
		}
	}
	if b.Kugel != nil {
		t.Fatal("Kugel hängt in der Luft")
	}
	if gesehen == 0 {
		t.Fatal("kein Flug beobachtet")
	}
	if min < bubR || max > bubW-bubR {
		t.Fatalf("Kugel verlässt das Feld: x %.1f … %.1f", min, max)
	}

	a := bubbleAnsicht(g, "p2")
	if a == nil || a.Du != 1 || a.Spalten != bubSp || a.Linie != 494 {
		t.Fatalf("Ansicht unvollständig: %+v", a)
	}
	if a.Brett == nil || len(a.Brett.Reihen) == 0 {
		t.Fatal("eigenes Brett fehlt in der Ansicht")
	}
	if len(a.Spieler) != 2 {
		t.Fatalf("%d Spieler in der Ansicht", len(a.Spieler))
	}
	// Jeder bekommt sein eigenes Brett: nach einem Schuss von Anna unterscheidet
	// sich die Kugelzahl.
	anna := bubbleAnsicht(g, "p1")
	ben := bubbleAnsicht(g, "p2")
	if anna.Brett.Schuesse != 1 || ben.Brett.Schuesse != 0 {
		t.Fatalf("Schüsse vertauscht: Anna %d, Ben %d", anna.Brett.Schuesse, ben.Brett.Schuesse)
	}

	// Vorsprung: drei Sekunden werden nachgerechnet, mehr nicht.
	g.Zuletzt = time.Now().Add(-10 * time.Second)
	bubbleWeiter(g)
	if g.Rest > bubTakt {
		t.Fatalf("Restzeit nach dem Nachrechnen: %v", g.Rest)
	}
}

// ---------------------------------------------------------------- Erweiterung

func bubTestFeld(b *bubBrett, reihen ...[]int) {
	b.Feld = nil
	for r, z := range reihen {
		b.Feld = append(b.Feld, bubReihe{V: r % 2, Z: append([]int(nil), z...)})
	}
	b.Kugel = nil
	b.SchussAktiv = false
	b.SchussEntfernt = 0
	b.SchussGruppe = 0
	b.SchussAbsturz = 0
	b.SchussBounces = 0
	b.Schuesse = 0
	b.AngriffRuhe = 0
}

func bubTestReihe(farbe int, ausnahmen map[int]int) []int {
	z := make([]int, bubSp)
	for c := range z {
		z[c] = farbe
	}
	for c, v := range ausnahmen {
		z[c] = v
	}
	return z
}

func bubTestSchuss(b *bubBrett, t *testing.T, winkel float64, wahl ...int) {
	t.Helper()
	if !b.schiessen(winkel, wahl...) {
		t.Fatal("Schuss ging nicht los")
	}
	for i := 0; i < 900 && b.Kugel != nil; i++ {
		b.schritt()
	}
	if b.Kugel != nil {
		t.Fatal("Kugel hängt in der Luft")
	}
}

func bubTestHatEreignis(b *bubBrett, art string) int {
	n := 0
	for _, e := range b.Ereignisse {
		if e.Art == art {
			n++
		}
	}
	return n
}

// TestBubbleStufenUndDecke prüft den steigenden Schwierigkeitsgrad über alle
// sechs Stufen: Decke, Farben und Abstand der neuen Reihen.
func TestBubbleStufenUndDecke(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	if b.Stufe != 1 || b.Decke != 0 || b.FarbenAktiv != bubFarben {
		t.Fatalf("Start: Stufe %d, Decke %v, Farben %d", b.Stufe, b.Decke, b.FarbenAktiv)
	}
	pruefe := func(nach int, stufe int, decke float64, farben int, bisNeu int) {
		t.Helper()
		for i := 0; i < nach*60; i++ {
			b.schritt()
		}
		if b.Stufe != stufe {
			t.Fatalf("nach %d s: Stufe %d, erwartet %d", nach, b.Stufe, stufe)
		}
		if b.Decke != decke {
			t.Fatalf("Stufe %d: Decke %v, erwartet %v", stufe, b.Decke, decke)
		}
		if b.FarbenAktiv != farben {
			t.Fatalf("Stufe %d: %d Farben, erwartet %d", stufe, b.FarbenAktiv, farben)
		}
		if b.ReihenBisNeu != bisNeu {
			t.Fatalf("Stufe %d: Reihen nach %d Schüssen, erwartet %d", stufe, b.ReihenBisNeu, bisNeu)
		}
	}
	pruefe(25, 2, 7, 4, 5)
	pruefe(25, 3, 14, 5, 4)
	pruefe(25, 4, 21, 5, 3)
	pruefe(25, 5, 28, 5, 3)
	pruefe(25, 6, 35, 5, 3)
	if len(b.Feld) != bubReihen || b.Zustand != "laeuft" {
		t.Fatalf("Stufenwechsel verändert das Feld unerwartet: %d Reihen, Zustand %q", len(b.Feld), b.Zustand)
	}
	for i := 0; i < 30*60; i++ {
		b.schritt()
	}
	if b.Stufe != bubStufenMax {
		t.Fatalf("Stufe steigt über das Maximum: %d", b.Stufe)
	}
	a := bubbleAnsicht(&BubbleGame{Spieler: []BubbleSpieler{{ID: "p1", Brett: b}}}, "p1")
	if a.Brett == nil || a.Brett.Stufe != bubStufenMax || a.Brett.Farben != bubFarbenMax || a.Brett.Decke != 35 {
		t.Fatalf("Ansicht zeigt die Stufe nicht: %+v", a.Brett)
	}
}

// TestBubbleSonderkugelnVerteilung: die fünf Sorten kommen reihum gemischt, nie
// direkt hintereinander und nie dauerhaft; auf einem fast leeren Feld gibt es
// wieder normale Farben.
func TestBubbleSonderkugelnVerteilung(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	gueltig := map[int]bool{bubBombe: true, bubBlitz: true, bubRegenbogen: true, bubFeuer: true, bubFarbwechsel: true}
	zaehler := map[int]int{}
	letzte, luecke, normals, minLuecke := 0, 0, 0, 1<<30
	hatteSpezial := false
	for i := 0; i < 240; i++ {
		k := b.naechsteKugel()
		if gueltig[k] {
			if hatteSpezial && luecke < minLuecke {
				minLuecke = luecke
			}
			if k == letzte {
				t.Fatalf("Sonderkugel %d direkt zweimal hintereinander", k)
			}
			hatteSpezial = true
			luecke = 0
			letzte = k
			zaehler[k]++
		} else {
			if k < 0 || k >= b.FarbenAktiv {
				t.Fatalf("ungültige Farbe %d", k)
			}
			normals++
			luecke++
		}
	}
	for typ := range gueltig {
		if zaehler[typ] == 0 {
			t.Fatalf("Sonderkugel %d kam nie vor", typ)
		}
	}
	if normals == 0 || minLuecke < 3 {
		t.Fatalf("Sonderkugeln zu häufig: %d normal, kleinste Pause %d", normals, minLuecke)
	}

	leer := bubNeuesBrett()
	leer.los()
	leer.Feld = []bubReihe{{V: 0, Z: make([]int, bubSp)}}
	leer.Feld[0].Z[0] = 1
	for i := 0; i < 80; i++ {
		k := leer.naechsteKugel()
		if k < 0 || k >= leer.FarbenAktiv {
			t.Fatalf("auf fast leerem Feld kam Sonderkugel %d", k)
		}
	}
}

func TestBubbleSonderkugelBombe(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	bubTestFeld(b, bubTestReihe(1, nil), bubTestReihe(2, nil), bubTestReihe(1, nil), bubTestReihe(2, nil))
	vor := b.kugeln()
	b.Aktuell, b.Naechste = bubBombe, 0
	bubTestSchuss(b, t, 0)
	if b.kugeln() > vor-5 || b.SchussEntfernt < 5 {
		t.Fatalf("Bombe räumt zu wenig: %d → %d Kugeln, entfernt %d", vor, b.kugeln(), b.SchussEntfernt)
	}
	if b.SchussEntfernt > 9 {
		t.Fatalf("Bombe räumt zu viel: %d Kugeln", b.SchussEntfernt)
	}
	if bubTestHatEreignis(b, "bombe") == 0 {
		t.Fatal("Bombe ohne Ereignis")
	}
	if b.Punkte < 15*b.SchussEntfernt {
		t.Fatalf("Bombenpunkte zu niedrig: %d bei %d Kugeln", b.Punkte, b.SchussEntfernt)
	}
	if b.kugeln() != vor-b.SchussEntfernt {
		t.Fatalf("Bombe hat angehängt statt gesprengt: %d → %d, entfernt %d", vor, b.kugeln(), b.SchussEntfernt)
	}
}

func TestBubbleSonderkugelBlitz(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	bubTestFeld(b, bubTestReihe(1, nil), bubTestReihe(2, nil), bubTestReihe(1, nil), bubTestReihe(2, nil))
	vor := b.kugeln()
	b.Aktuell, b.Naechste = bubBlitz, 0
	bubTestSchuss(b, t, 0)
	if b.SchussEntfernt < bubSp {
		t.Fatalf("Blitz entfernt nur %d Kugeln (mindestens eine Reihe von %d erwartet)", b.SchussEntfernt, bubSp)
	}
	if b.kugeln() != vor-b.SchussEntfernt {
		t.Fatalf("Blitz: %d → %d, entfernt %d", vor, b.kugeln(), b.SchussEntfernt)
	}
	if bubTestHatEreignis(b, "blitz") == 0 {
		t.Fatal("Blitz ohne Ereignis")
	}
}

func TestBubbleSonderkugelRegenbogen(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	// Oben drei Farb-0-Kugeln, dann zwei Farb-1-Kugeln; der Regenbogen landet
	// darunter und wählt die größere angrenzende Gruppe (Farb-1-Paar → Dreier).
	bubTestFeld(b, []int{1, 1, 1, 2, 2, 1, 1})
	b.Aktuell, b.Naechste = bubRegenbogen, 0
	bubTestSchuss(b, t, 0)
	if b.kugeln() != 5 {
		t.Fatalf("Regenbogen: %d Kugeln übrig, erwartet 5", b.kugeln())
	}
	if b.SchussEntfernt != 3 || b.Punkte != 30+35 {
		t.Fatalf("Regenbogen: entfernt %d, Punkte %d (30 + 35 erwartet)", b.SchussEntfernt, b.Punkte)
	}
	if bubTestHatEreignis(b, "regenbogen") == 0 {
		t.Fatal("Regenbogen ohne Ereignis")
	}
}

func TestBubbleSonderkugelFeuer(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	bubTestFeld(b, bubTestReihe(1, nil), bubTestReihe(2, nil), bubTestReihe(1, nil), bubTestReihe(2, nil))
	vor := b.kugeln()
	b.Aktuell, b.Naechste = bubFeuer, 0
	bubTestSchuss(b, t, 0)
	if b.SchussEntfernt != bubFeuerDurch {
		t.Fatalf("Feuer durchschlägt %d Kugeln, erwartet %d", b.SchussEntfernt, bubFeuerDurch)
	}
	if b.kugeln() != vor-bubFeuerDurch {
		t.Fatalf("Feuer: %d → %d Kugeln", vor, b.kugeln())
	}
	if bubTestHatEreignis(b, "feuer") != bubFeuerDurch {
		t.Fatalf("Feuer-Ereignisse: %d, erwartet %d", bubTestHatEreignis(b, "feuer"), bubFeuerDurch)
	}
	if b.Punkte != 3*15+30 {
		t.Fatalf("Feuerpunkte %d (45 + 30 erwartet)", b.Punkte)
	}
}

func TestBubbleSonderkugelFarbwechsel(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	bubTestFeld(b, []int{1, 1, 1, 2, 2, 1, 1})
	b.Aktuell, b.Naechste = bubFarbwechsel, 0
	bubTestSchuss(b, t, 0, 1)
	if b.kugeln() != 5 || b.SchussEntfernt != 3 {
		t.Fatalf("Farbwechsel: %d Kugeln, entfernt %d (5 und 3 erwartet)", b.kugeln(), b.SchussEntfernt)
	}
	if b.Farbwahl != 1 {
		t.Fatalf("Farbwahl %d, erwartet 1", b.Farbwahl)
	}
	if b.Punkte != 30+25 {
		t.Fatalf("Farbwechsel-Punkte %d (30 + 25 erwartet)", b.Punkte)
	}
	// Die gewählte Farbe wird nur bei der Farbwechselkugel verwendet und nur,
	// wenn sie im aktuellen Farbvorrat liegt.
	b2 := bubNeuesBrett()
	b2.los()
	b2.Aktuell, b2.Naechste, b2.Farbwahl = bubFarbwechsel, 0, 0
	if !b2.schiessen(0, 99) || b2.Farbwahl != 0 {
		t.Fatalf("ungültige Farbe wurde übernommen: Farbwahl %d", b2.Farbwahl)
	}
}

func TestBubbleKomboUndKette(t *testing.T) {
	b := bubNeuesBrett()
	b.los()
	reihe := []int{1, 2, 2, 2, 1, 1, 1}
	bubTestFeld(b, reihe)
	b.Aktuell, b.Naechste = 1, 0
	bubTestSchuss(b, t, 0)
	if b.Combo != 1 || b.SchussGruppe != 4 || b.Punkte != 65 {
		t.Fatalf("erster Vierertreffer: Kombo %d, Gruppe %d, Punkte %d", b.Combo, b.SchussGruppe, b.Punkte)
	}
	if len(b.Ausgang) != 1 || b.Ausgang[0].Staerke != 1 {
		t.Fatalf("Vierergruppe schickt keinen Angriff der Stärke 1: %+v", b.Ausgang)
	}
	// Zweiter Vierertreffer: 65 Punkte + Kombobonus 25 = 90.
	bubTestFeld(b, reihe)
	b.Aktuell, b.Naechste = 1, 0
	bubTestSchuss(b, t, 0)
	if b.Combo != 2 || b.BesteCombo != 2 || b.Punkte != 65+90 {
		t.Fatalf("zweiter Treffer: Kombo %d, beste %d, Punkte %d", b.Combo, b.BesteCombo, b.Punkte)
	}
	if len(b.Ausgang) != 2 || b.Ausgang[1].Staerke != 1 {
		t.Fatalf("zweiter Angriff fehlt: %+v", b.Ausgang)
	}
	if bubTestHatEreignis(b, "kombo") != 1 {
		t.Fatalf("Komboereignis fehlt oder doppelt: %d", bubTestHatEreignis(b, "kombo"))
	}

	// Fünfergruppe löst eine Kettenreaktion aus und schickt einen Angriff der
	// Stärke 2.
	k := bubNeuesBrett()
	k.los()
	bubTestFeld(k, []int{0, 0, 2, 2, 2, 2, 0}, []int{0, 0, 0, 0, 1, 0, 0})
	k.Aktuell, k.Naechste = 1, 0
	bubTestSchuss(k, t, 0)
	if k.Ketten < 1 {
		t.Fatalf("Fünfergruppe ohne Kette: Ketten %d", k.Ketten)
	}
	if k.SchussEntfernt < 5 {
		t.Fatalf("Fünfergruppe entfernt nur %d Kugeln", k.SchussEntfernt)
	}
	if len(k.Ausgang) != 1 || k.Ausgang[0].Staerke != 2 {
		t.Fatalf("Fünfergruppe schickt keinen Angriff der Stärke 2: %+v", k.Ausgang)
	}
	if bubTestHatEreignis(k, "kette") == 0 {
		t.Fatal("Kettenereignis fehlt")
	}
}

func TestBubbleAngriffSchutzUndRettung(t *testing.T) {
	g := bubbleNeu("BG-TEST", "p1", []BubbleSpieler{
		{ID: "p1", Name: "Anna", Nr: 1},
		{ID: "p2", Name: "Ben", Nr: 2},
	})
	g.starten()
	anna, ben := g.Spieler[0].Brett, g.Spieler[1].Brett
	reihenVorher := len(ben.Feld)
	anna.Ausgang = []bubAngriff{{Staerke: 1}}
	g.angriffeWeiterreichen()
	if len(ben.Feld) != reihenVorher+1 {
		t.Fatalf("Angriff legt keine Reihe an: %d → %d", reihenVorher, len(ben.Feld))
	}
	steine := 0
	for _, v := range ben.Feld[0].Z {
		if v == bubStein {
			steine++
		}
	}
	if steine != 2 {
		t.Fatalf("Steinreihe hat %d Steine, erwartet 2", steine)
	}
	if ben.AngriffRuhe != bubAngriffRuhe {
		t.Fatalf("Angriffssperre %d, erwartet %d", ben.AngriffRuhe, bubAngriffRuhe)
	}
	if bubTestHatEreignis(anna, "angriff_gesendet") != 1 || bubTestHatEreignis(ben, "angriff") != 1 {
		t.Fatal("Angriffsereignisse fehlen")
	}

	// Zweiter Angriff während der Sperre wird abgewehrt.
	reihenNachErstem := len(ben.Feld)
	anna.Ausgang = []bubAngriff{{Staerke: 2}}
	g.angriffeWeiterreichen()
	if len(ben.Feld) != reihenNachErstem {
		t.Fatalf("Schutz hielt den zweiten Angriff nicht ab: %d → %d", reihenNachErstem, len(ben.Feld))
	}
	if bubTestHatEreignis(ben, "schutz") == 0 {
		t.Fatal("Schutzereignis fehlt")
	}
	// Nach Ablauf der Sperre trifft der nächste Angriff wieder.
	for i := 0; i < bubAngriffRuhe; i++ {
		ben.schritt()
	}
	if ben.AngriffRuhe != 0 {
		t.Fatalf("Angriffssperre läuft nicht ab: %d", ben.AngriffRuhe)
	}
	anna.Ausgang = []bubAngriff{{Staerke: 3}}
	g.angriffeWeiterreichen()
	if len(ben.Feld) != reihenNachErstem+1 {
		t.Fatalf("Angriff nach Ablauf der Sperre fehlt: %d", len(ben.Feld))
	}
	steine = 0
	for _, v := range ben.Feld[0].Z {
		if v == bubStein {
			steine++
		}
	}
	if steine != 3 {
		t.Fatalf("Großangriff hat %d Steine, erwartet 3", steine)
	}

	// Rettungslinie: Ben steht so tief, dass eine weitere Reihe die goldene
	// Linie erreichen würde – der Angriff wird abgewehrt, das Feld bleibt.
	ben.AngriffRuhe = 0
	ben.Feld = nil
	for r := 0; r < 19; r++ {
		ben.Feld = append(ben.Feld, bubReihe{V: r % 2, Z: make([]int, bubSp)})
	}
	ben.Feld[18].Z[0] = 1
	// Rettungslinie prüft nur die Lage, nicht die Verbindung zur Decke.
	reihenBen := len(ben.Feld)
	if ben.zelleY(18)+bubRh+bubR+bubRh*bubAngriffSicherheit < bubH-bubTod {
		t.Fatalf("Testaufbau zu hoch: %.1f", ben.zelleY(18)+bubRh+bubR+bubRh*bubAngriffSicherheit)
	}
	anna.Ausgang = []bubAngriff{{Staerke: 3}}
	g.angriffeWeiterreichen()
	if len(ben.Feld) != reihenBen {
		t.Fatalf("Rettungslinie hielt den Angriff nicht ab: %d → %d", reihenBen, len(ben.Feld))
	}
	if ben.Zustand != "laeuft" {
		t.Fatalf("abgewehrter Angriff beendet das Feld: %q", ben.Zustand)
	}
	schutzText := ""
	for _, e := range ben.Ereignisse {
		if e.Art == "schutz" {
			schutzText = e.Text
		}
	}
	if schutzText != "Rettungslinie – Angriff abgewehrt!" {
		t.Fatalf("Rettungslinien-Ereignis fehlt: %q", schutzText)
	}

	// Ohne Rettungsbremse darf ein Angriff genau dann ankommen, wenn zwei
	// Reihen Luft bleiben.
	ben.Feld = nil
	for r := 0; r < 18; r++ {
		ben.Feld = append(ben.Feld, bubReihe{V: r % 2, Z: make([]int, bubSp)})
	}
	ben.Feld[17].Z[0] = 1
	ben.AngriffRuhe = 0
	anna.Ausgang = []bubAngriff{{Staerke: 1}}
	g.angriffeWeiterreichen()
	if len(ben.Feld) != 19 {
		t.Fatalf("Angriff mit genug Luft wurde abgewehrt: %d Reihen", len(ben.Feld))
	}
}

func TestBubbleDuellEndeUeberWeiter(t *testing.T) {
	g := bubbleNeu("BG-TEST", "p1", []BubbleSpieler{
		{ID: "p1", Name: "Anna", Nr: 1},
		{ID: "p2", Name: "Ben", Nr: 2},
	})
	g.starten()
	ben := g.Spieler[1].Brett
	ben.Feld = nil
	for r := 0; r < 21; r++ {
		ben.Feld = append(ben.Feld, bubReihe{V: r % 2, Z: make([]int, bubSp)})
	}
	ben.Feld[20].Z[0] = 1
	if ben.zelleY(20)+bubR >= bubH-bubTod {
		t.Fatal("Testaufbau steht schon auf der goldenen Linie")
	}
	ben.Schuesse = ben.ReihenBisNeu
	g.Zuletzt = time.Now().Add(-2 * time.Second)
	bubbleWeiter(g)
	if g.Status != "ende" || g.Gewinner != 1 || g.Sieger != "Anna" {
		t.Fatalf("Duellende über neue Reihe falsch: Status %s, Gewinner %d, Sieger %q", g.Status, g.Gewinner, g.Sieger)
	}
	if g.Meldung == "" || g.Note == "" {
		t.Fatal("Meldung oder Hinweis fehlt")
	}
	// Ein weiterer Aufruf ändert das Ergebnis nicht.
	bubbleWeiter(g)
	if g.Sieger != "Anna" {
		t.Fatal("Sieger wurde nachträglich geändert")
	}
	// Die Ansicht für beide Spieler bleibt konsistent.
	a := bubbleAnsicht(g, "p1")
	b := bubbleAnsicht(g, "p2")
	if a.Status != "ende" || b.Status != "ende" || a.Gewinner != 1 || b.Gewinner != 1 {
		t.Fatalf("Ansichten uneinig: %+v / %+v", a, b)
	}
}

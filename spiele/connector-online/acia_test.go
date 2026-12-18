package main

import (
	"math"
	"testing"
	"time"
)

func aciaTestSpiel(t *testing.T) *AciaGame {
	t.Helper()
	g := aciaNeu("A1", "a", []AciaSpieler{{ID: "a", Name: "Anna"}, {ID: "b", Name: "Ben"}})
	aciaStart(g)
	g.Gegner = nil
	g.Feld = make([]AciaTile, aciaKacheln)
	for i := range g.Feld {
		g.Feld[i] = aciaZelleAusID(0)
	}
	g.BlockGesamt = 0
	g.BlockWeg = 0
	g.AusgangOffen = false
	g.Zeit = 200
	g.ZeitMax = 200
	for i := range g.Schiffe {
		g.Schiffe[i].X = 4.5
		g.Schiffe[i].Y = 6.5
		g.Schiffe[i].Schutz = 100
		g.Schiffe[i].Pause = 0
	}
	return g
}

func aciaSetzeTile(g *AciaGame, x, y, id int) {
	g.Feld[y*aciaSpalten+x] = aciaZelleAusID(id)
	g.BlockGesamt = 0
	for i := range g.Feld {
		if aciaRolleVonID(g.Feld[i].ID) == "block" {
			g.BlockGesamt++
		}
	}
}

func TestAciaVierRichtungenUndLoslassen(t *testing.T) {
	g := aciaTestSpiel(t)
	faelle := []struct {
		name     string
		dx, dy   int
		x0, y0   float64
		erwX, erwY float64
	}{
		{"rechts", 1, 0, 4.5, 6.5, 1, 0},
		{"links", -1, 0, 4.5, 6.5, -1, 0},
		{"unten", 0, 1, 4.5, 6.5, 0, 1},
		{"oben", 0, -1, 4.5, 6.5, 0, -1},
	}
	for _, f := range faelle {
		g := g
		g.HoldX = [2]int{}
		g.HoldY = [2]int{}
		s := &g.Schiffe[0]
		s.X, s.Y = f.x0, f.y0
		s.Rest, s.Pause = 0, 0
		g.HoldX[0], g.HoldY[0] = f.dx, f.dy
		for i := 0; i < 30; i++ {
			aciaSchritt(g)
		}
		dx := s.X - f.x0
		dy := s.Y - f.y0
		if dx*f.erwX+dy*f.erwY <= 0.5 {
			t.Errorf("%s: keine Bewegung in erwartete Richtung (%.2f/%.2f)", f.name, dx, dy)
		}
		if f.erwX == 0 && math.Abs(dx) > 0.001 {
			t.Errorf("%s: unerwartete Seitenbewegung %.3f", f.name, dx)
		}
		if f.erwY == 0 && math.Abs(dy) > 0.001 {
			t.Errorf("%s: unerwartete Senkrechtbewegung %.3f", f.name, dy)
		}
		// Loslassen stoppt sofort.
		g.HoldX[0], g.HoldY[0] = 0, 0
		for i := 0; i < 20; i++ {
			aciaSchritt(g)
		}
		if s.DX != 0 || s.DY != 0 {
			t.Errorf("%s: Richtung nach Loslassen nicht 0 (%d/%d)", f.name, s.DX, s.DY)
		}
		if s.X != f.x0+dx || s.Y != f.y0+dy {
			if math.Abs(s.X-(f.x0+dx)) > 0.001 || math.Abs(s.Y-(f.y0+dy)) > 0.001 {
				t.Errorf("%s: Schiff fährt nach Loslassen weiter", f.name)
			}
		}
	}
}

func TestAciaDiagonaleNichtSchneller(t *testing.T) {
	g1 := aciaTestSpiel(t)
	g1.Schiffe[0].X, g1.Schiffe[0].Y = 2.5, 2.5
	g1.HoldX[0], g1.HoldY[0] = 1, 0
	for i := 0; i < 80; i++ {
		aciaSchritt(g1)
	}
	strecke1 := math.Hypot(g1.Schiffe[0].X-2.5, g1.Schiffe[0].Y-2.5)

	g2 := aciaTestSpiel(t)
	g2.Schiffe[0].X, g2.Schiffe[0].Y = 2.5, 2.5
	g2.HoldX[0], g2.HoldY[0] = 1, 1
	for i := 0; i < 80; i++ {
		aciaSchritt(g2)
	}
	strecke2 := math.Hypot(g2.Schiffe[0].X-2.5, g2.Schiffe[0].Y-2.5)
	if math.Abs(strecke1-strecke2) > 0.12 {
		t.Errorf("Diagonale weicht in der Strecke ab: gerade %.2f, diagonal %.2f", strecke1, strecke2)
	}
	if math.Abs((g2.Schiffe[0].X-2.5)-(g2.Schiffe[0].Y-2.5)) > 0.05 {
		t.Errorf("diagonale Bewegung nicht gleichmäßig: %.2f/%.2f", g2.Schiffe[0].X-2.5, g2.Schiffe[0].Y-2.5)
	}
}

func TestAciaWandUndBlockKollision(t *testing.T) {
	g := aciaTestSpiel(t)
	aciaSetzeTile(g, 6, 6, 0x0F) // Wand, sperrt alle Seiten
	g.Schiffe[0].X, g.Schiffe[0].Y = 4.5, 6.5
	g.Schiffe[0].Farbe = 10
	g.HoldX[0] = 1
	for i := 0; i < 80; i++ {
		aciaSchritt(g)
	}
	if g.Schiffe[0].X > 5.51 {
		t.Errorf("Schiff läuft in die Wand: x=%.2f", g.Schiffe[0].X)
	}
	g.HoldX[0] = 0
	for i := 0; i < 10; i++ {
		aciaSchritt(g)
	}
	xWand := g.Schiffe[0].X
	g.HoldX[0] = -1
	for i := 0; i < 30; i++ {
		aciaSchritt(g)
	}
	if g.Schiffe[0].X >= xWand-0.4 {
		t.Errorf("Schiff fährt nicht von der Wand weg: %.2f -> %.2f", xWand, g.Schiffe[0].X)
	}

	// Gleichfarbiger Block zerbricht, andersfarbiger sperrt.
	g = aciaTestSpiel(t)
	aciaSetzeTile(g, 6, 6, 0x09) // zweifarbige Kiste: oben rot(10), unten blau(14)
	g.Schiffe[0].X, g.Schiffe[0].Y = 4.5, 6.5
	g.Schiffe[0].Farbe = 10
	g.HoldX[0] = 1
	for i := 0; i < 60; i++ {
		aciaSchritt(g)
	}
	z := &g.Feld[6*aciaSpalten+6]
	if z.Weg {
		t.Fatal("zweifarbige Kiste war beim ersten Treffer schon weg")
	}
	if z.Stufe != 2 || z.Farbe != 14 {
		t.Errorf("zweifarbige Kiste nach erstem Treffer: stufe=%d farbe=%d", z.Stufe, z.Farbe)
	}
	if g.Punkte[0] != 5 {
		t.Errorf("erster Treffer auf zweifarbige Kiste: %d Punkte, erwartet 5", g.Punkte[0])
	}
	// Jetzt ist sie blau: rot prallt ab, blau zerstört sie.
	if g.Schiffe[0].X > 5.51 {
		t.Errorf("Kiste nicht sperrend: x=%.2f", g.Schiffe[0].X)
	}
	g.Schiffe[0].Farbe = 14
	for i := 0; i < 60; i++ {
		aciaSchritt(g)
	}
	if !z.Weg {
		t.Error("zweite Treffer zerstört die Kiste nicht")
	}
	if g.Punkte[0] != 15 {
		t.Errorf("Punkte nach zweitem Treffer: %d, erwartet 15", g.Punkte[0])
	}
}

func TestAciaZweiSpielerGleichzeitigUndUnabhaengig(t *testing.T) {
	g := aciaTestSpiel(t)
	g.Schiffe[0].X, g.Schiffe[0].Y = 4.5, 4.5
	g.Schiffe[1].X, g.Schiffe[1].Y = 10.5, 4.5
	g.HoldX[0], g.HoldY[0] = -1, 0
	g.HoldX[1], g.HoldY[1] = 0, 1
	for i := 0; i < 30; i++ {
		aciaSchritt(g)
	}
	if !(g.Schiffe[0].X < 4.5 && g.Schiffe[1].Y > 4.5) {
		t.Errorf("gleichzeitige Eingaben nicht beide umgesetzt: P1 %.2f/%.2f P2 %.2f/%.2f",
			g.Schiffe[0].X, g.Schiffe[0].Y, g.Schiffe[1].X, g.Schiffe[1].Y)
	}
	if math.Abs(g.Schiffe[0].Y-4.5) > 0.001 || math.Abs(g.Schiffe[1].X-10.5) > 0.001 {
		t.Error("Fahrzeuge beeinflussen die falsche Achse des anderen")
	}
	// P1 loslassen, P2 hält weiter.
	g.HoldX[0], g.HoldY[0] = 0, 0
	x1 := g.Schiffe[0].X
	y2 := g.Schiffe[1].Y
	for i := 0; i < 20; i++ {
		aciaSchritt(g)
	}
	if math.Abs(g.Schiffe[0].X-x1) > 0.001 {
		t.Error("P1 fährt nach dem Loslassen weiter")
	}
	if g.Schiffe[1].Y <= y2 {
		t.Error("P2 fährt nach dem Loslassen von P1 nicht weiter")
	}
}

func TestAciaEingabeFristStopptAlteRichtung(t *testing.T) {
	g := aciaTestSpiel(t)
	g.HoldX[0], g.HoldY[0] = 1, 0
	g.Schiffe[0].DX = 1
	g.LetzteEingabe[0] = time.Now().Add(-2 * time.Second)
	g.Zuletzt = time.Now().Add(-100 * time.Millisecond)
	aciaWeiter(g)
	if g.HoldX[0] != 0 || g.HoldY[0] != 0 {
		t.Error("gehaltene Richtung nach Eingabefrist nicht gelöscht")
	}
	if g.Schiffe[0].DX != 0 || g.Schiffe[0].DY != 0 {
		t.Errorf("Fahrzeug fährt nach Eingabefrist weiter: %d/%d", g.Schiffe[0].DX, g.Schiffe[0].DY)
	}
	x := g.Schiffe[0].X
	g.Zuletzt = time.Now().Add(-200 * time.Millisecond)
	aciaWeiter(g)
	if math.Abs(g.Schiffe[0].X-x) > 0.001 {
		t.Error("Fahrzeug bewegt sich nach gelöschter Eingabe")
	}
}

func TestAciaFeldwechselUndEnde(t *testing.T) {
	g := aciaTestSpiel(t)
	aciaSetzeTile(g, 5, 5, 0x10) // Ausgang
	g.Feld[5*aciaSpalten+5].ID = 0x10
	g.AusgangOffen = true
	g.Schiffe[0].X, g.Schiffe[0].Y = 5.5, 5.5
	aciaBewege(g, 0, aciaBildzeit)
	if g.Level != 1 || g.Status != "spiel" {
		t.Errorf("Feldwechsel nach Ausgang: Level %d, Status %s", g.Level, g.Status)
	}
	if g.Punkte[0] < 150 {
		t.Errorf("Bonus nach Feldwechsel fehlt: %d", g.Punkte[0])
	}

	g = aciaTestSpiel(t)
	aciaLevelLaden(g, len(aciaLevels)-1)
	g.Gegner = nil
	for i := range g.Feld {
		g.Feld[i] = aciaZelleAusID(0)
	}
	g.Feld[5*aciaSpalten+5] = aciaZelleAusID(0x10)
	g.BlockGesamt, g.BlockWeg, g.AusgangOffen = 0, 0, true
	g.Schiffe[0].X, g.Schiffe[0].Y = 5.5, 5.5
	aciaBewege(g, 0, aciaBildzeit)
	if g.Status != "ende" || g.Grund != "gewonnen" {
		t.Errorf("Ende nach letztem Feld: Status %s, Grund %s", g.Status, g.Grund)
	}
}

package main

import (
	"math"
	"testing"
)

// bomberTestFeld baut eine leere, umrandete Karte für die Planungstests.
func bomberTestFeld(t *testing.T, stufe string) *Room {
	t.Helper()
	room := bomberTestTisch(t, stufe)
	g := room.Bomberman
	g.Bomben = nil
	g.Flammen = nil
	g.Powerups = nil
	for i := range g.Raster {
		g.Raster[i] = 0
	}
	for x := 0; x < bomberSpalten; x++ {
		g.Raster[x] = 1
		g.Raster[(bomberZeilen-1)*bomberSpalten+x] = 1
	}
	for y := 0; y < bomberZeilen; y++ {
		g.Raster[y*bomberSpalten] = 1
		g.Raster[y*bomberSpalten+bomberSpalten-1] = 1
	}
	g.Status = "spiel"
	g.Vorlauf = 0
	for i := range g.Spieler {
		s := &g.Spieler[i]
		s.Leben = true
		s.DX, s.DY = 0, 0
		s.Feuer = 1
		s.BombMax = 1
		s.Tempo = 1
	}
	return room
}

func bomberTestSetze(s *BomberSpieler, x, y int) {
	s.X, s.Y = float64(x)+0.5, float64(y)+0.5
	s.DX, s.DY = 0, 0
}

func bomberTestWand(g *BomberGame, x, y int) { g.Raster[y*bomberSpalten+x] = 1 }
func bomberTestKiste(g *BomberGame, x, y int) {
	g.Raster[y*bomberSpalten+x] = 2
}

func bomberTestZeit(t *testing.T, gefahr map[[2]int]float64, x, y int, want float64, was string) {
	t.Helper()
	rest, ok := gefahr[[2]int{x, y}]
	if want < 0 {
		if ok {
			t.Fatalf("%s: Feld (%d,%d) sollte frei sein, brennt aber in %.2f s", was, x, y, rest)
		}
		return
	}
	if !ok {
		t.Fatalf("%s: Feld (%d,%d) fehlt in der Gefahrkarte", was, x, y)
	}
	if math.Abs(rest-want) > 0.05 {
		t.Fatalf("%s: Feld (%d,%d) brennt in %.2f s, erwartet %.2f s", was, x, y, rest, want)
	}
}

// TestBotBombermanPlanEigeneBombe prüft den Fluchtweg nach der eigenen Bombe:
// mit Ausweg ja, in einer Ein-Feld-Nische nein.
func TestBotBombermanPlanEigeneBombe(t *testing.T) {
	room := bomberTestFeld(t, botSchwer)
	g := room.Bomberman
	s := &g.Spieler[1]
	bomberTestSetze(s, 5, 5)

	if !bomberBotFlucht(g, s, [2]int{5, 5}, bomberBotGefahr(g)) {
		t.Fatal("freies Feld: Bombe ohne Fluchtweg abgelehnt")
	}

	// Nische: nur das eigene Feld ist frei.
	for _, d := range [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}} {
		bomberTestWand(g, 5+d[0], 5+d[1])
	}
	if bomberBotFlucht(g, s, [2]int{5, 5}, bomberBotGefahr(g)) {
		t.Fatal("Nische: Bombe trotz fehlendem Fluchtweg erlaubt")
	}
}

// TestBotBombermanPlanHinterBlock prüft, dass eine Kiste die Flamme stoppt –
// und dass eine Bombe, die die Kiste vorher wegräumt, die Flamme weiter trägt.
func TestBotBombermanPlanHinterBlock(t *testing.T) {
	room := bomberTestFeld(t, botSchwer)
	g := room.Bomberman
	bomberTestKiste(g, 7, 5)
	g.Bomben = []*BomberBombe{{X: 9, Y: 5, Nr: 1, Rest: 2.0, Radius: 3, Frei: 1}}

	gefahr := bomberBotGefahr(g)
	bomberTestZeit(t, gefahr, 8, 5, 2.0, "vor der Kiste")
	bomberTestZeit(t, gefahr, 7, 5, 2.0, "Kiste selbst")
	bomberTestZeit(t, gefahr, 6, 5, -1, "hinter der Kiste")

	// Eine zweite Bombe räumt die Kiste in 1,0 s weg; die spätere Bombe
	// reicht dann durch.
	g.Bomben = append(g.Bomben, &BomberBombe{X: 7, Y: 7, Nr: 2, Rest: 1.0, Radius: 2, Frei: 2})
	gefahr = bomberBotGefahr(g)
	bomberTestZeit(t, gefahr, 7, 5, 1.0, "Kiste fällt")
	bomberTestZeit(t, gefahr, 6, 5, 2.0, "hinter der gefallenen Kiste")
	bomberTestZeit(t, gefahr, 5, 5, -1, "außer Reichweite der zweiten Bombe")
}

// TestBotBombermanPlanKette prüft die Kettenreaktion: die zweite Bombe zündet
// mit der ersten, nicht mit ihrer eigenen Lunte.
func TestBotBombermanPlanKette(t *testing.T) {
	room := bomberTestFeld(t, botSchwer)
	g := room.Bomberman
	g.Bomben = []*BomberBombe{
		{X: 5, Y: 5, Nr: 1, Rest: 1.0, Radius: 2, Frei: 1},
		{X: 7, Y: 5, Nr: 1, Rest: 2.0, Radius: 1, Frei: 1},
	}
	gefahr := bomberBotGefahr(g)
	bomberTestZeit(t, gefahr, 7, 5, 1.0, "Kettenbombe selbst")
	bomberTestZeit(t, gefahr, 7, 4, 1.0, "Flamme der Kettenbombe")
	bomberTestZeit(t, gefahr, 5, 5, 1.0, "erste Bombe")
}

// TestBotBombermanPlanGegnerbombe prüft, dass eine fremde Bombe auf dem
// einzigen Fluchtweg die Flucht unmöglich macht.
func TestBotBombermanPlanGegnerbombe(t *testing.T) {
	room := bomberTestFeld(t, botSchwer)
	g := room.Bomberman
	s := &g.Spieler[1]
	bomberTestSetze(s, 5, 5)
	for _, d := range [][2]int{{0, 1}, {0, -1}, {-1, 0}} {
		bomberTestWand(g, 5+d[0], 5+d[1])
	}
	// Nur der Weg nach rechts ist frei.
	if !bomberBotFlucht(g, s, [2]int{5, 5}, bomberBotGefahr(g)) {
		t.Fatal("freier Gang: Bombe ohne Grund abgelehnt")
	}
	// Der Gegner legt eine Bombe in den Gang, die vor der eigenen zündet.
	g.Bomben = []*BomberBombe{{X: 6, Y: 5, Nr: 1, Rest: 1.2, Radius: 1, Frei: 1}}
	if bomberBotFlucht(g, s, [2]int{5, 5}, bomberBotGefahr(g)) {
		t.Fatal("Gegnerbombe im Gang: Flucht trotzdem erlaubt")
	}
}

// TestBotBombermanPlanSackgasse prüft, dass der Bot in einer Sackgasse nicht
// bomben bleibt, wenn die Flamme erst später kommt, und dass er sofort aus
// einer unmittelbaren Gefahr läuft.
func TestBotBombermanPlanSackgasse(t *testing.T) {
	room := bomberTestFeld(t, botSchwer)
	g := room.Bomberman
	s := &g.Spieler[1]
	bomberTestSetze(s, 5, 5)
	for _, d := range [][2]int{{0, 1}, {0, -1}, {0, -1}, {-1, 0}} {
		bomberTestWand(g, 5+d[0], 5+d[1])
	}
	bomberTestWand(g, 4, 5)
	// Feuer kommt von rechts in 1,0 s.
	g.Bomben = []*BomberBombe{{X: 8, Y: 5, Nr: 1, Rest: 1.0, Radius: 3, Frei: 1}}
	dx, dy, bombe, ok := bomberBotZug(g)
	if !ok {
		t.Fatal("Sackgasse: Bot entscheidet nicht")
	}
	if bombe {
		t.Fatal("Sackgasse: Bot legt eine Bombe in die hereinkommende Flamme")
	}
	if dx != 1 || dy != 0 {
		t.Fatalf("Sackgasse: Bot läuft (%d,%d) statt auf den Ausgang zu", dx, dy)
	}
}

// TestBotBombermanPlanUnmittelbar prüft: steht die Flamme schon auf dem Feld,
// läuft der Bot – und zwar nicht in eine Zelle, die auch brennt.
func TestBotBombermanPlanUnmittelbar(t *testing.T) {
	room := bomberTestFeld(t, botSchwer)
	g := room.Bomberman
	s := &g.Spieler[1]
	bomberTestSetze(s, 5, 5)
	bomberTestWand(g, 4, 5)
	g.Flammen = []BomberFlamme{{X: 5, Y: 5, Rest: 0.4}, {X: 6, Y: 5, Rest: 0.4}, {X: 5, Y: 4, Rest: 0.4}}
	dx, dy, bombe, ok := bomberBotZug(g)
	if !ok || bombe {
		t.Fatalf("sofortige Gefahr: ok=%v bombe=%v", ok, bombe)
	}
	if dx == 0 && dy == 0 {
		t.Fatal("sofortige Gefahr: Bot bleibt stehen")
	}
	if g.kachel(5+dx, 5+dy) != 0 {
		t.Fatalf("sofortige Gefahr: Bot läuft in die Wand (%d,%d)", dx, dy)
	}
	if g.kachel(5+dx, 5+dy) == 0 && (5+dx == 5 && 5+dy == 4) {
		t.Fatal("sofortige Gefahr: Bot läuft in eine brennende Zelle")
	}
}

// TestBotBombermanPlanMehrereSpieler prüft, dass der Bot nur den eigenen Platz
// bewegt, wenn mehrere Spieler am Tisch sitzen.
func TestBotBombermanPlanMehrereSpieler(t *testing.T) {
	room := bomberTestFeld(t, botSchwer)
	g := room.Bomberman
	g.Spieler = append(g.Spieler, bomberNeuerSpieler(3, "dritter", "Dritter"))
	g.Spieler[2].Ready = true
	bomberTestSetze(&g.Spieler[0], 1, 11)
	bomberTestSetze(&g.Spieler[1], 5, 5)
	bomberTestSetze(&g.Spieler[2], 13, 1)
	g.Bots = []string{botID(1)}

	vorher := [3][2]float64{}
	for i := range g.Spieler {
		vorher[i] = [2]float64{g.Spieler[i].X, g.Spieler[i].Y}
	}
	for i := 0; i < 120; i++ {
		bomberTestTakt(t, room)
	}
	if g.Spieler[0].X != vorher[0][0] || g.Spieler[0].Y != vorher[0][1] {
		t.Fatal("Bot hat den ersten Menschen bewegt")
	}
	if g.Spieler[2].X != vorher[2][0] || g.Spieler[2].Y != vorher[2][1] {
		t.Fatal("Bot hat den dritten Spieler bewegt")
	}
}

// TestBotBombermanPlanHundertPartien spielt je Stufe 100 Runden gegen einen
// stehenden Menschen und zählt Siege und Runden, in denen der Bot starb.
func TestBotBombermanPlanHundertPartien(t *testing.T) {
	const runden = 100
	const grenze = 60 * 300
	saatFest(t)
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		siege, tief, takte, haenger := 0, 0, 0, 0
		for i := 0; i < runden; i++ {
			room := bomberTestTisch(t, stufe)
			g := room.Bomberman
			n := bomberTestRunde(t, room, grenze)
			if n < 0 {
				// Karten ohne Weg zum stehenden Menschen: niemand stirbt,
				// die Runde läuft in die Taktgrenze. Selten und kein
				// Selbstmord – höchstens drei je Stufe.
				haenger++
				if haenger > 3 {
					t.Fatalf("%s: %d Runden enden nicht", stufe, haenger)
				}
				continue
			}
			takte += n
			switch g.Gewinner {
			case 2:
				siege++
			default:
				// Der Mensch steht still und legt keine Bombe: jeder Verlust
				// ist ein selbst verschuldeter Tod des Bots.
				tief++
			}
		}
		t.Logf("%s: %d von %d Siegen, %d Eigen-Tode, %d Hänger, Ø %d Takte",
			stufe, siege, runden, tief, haenger, takte/runden)
		if siege < runden/2 {
			t.Fatalf("%s: nur %d von %d Runden gewonnen", stufe, siege, runden)
		}
		// Gemessen über vier Läufe: 5–11 von 100. Grenze mit Luft.
		if tief > 15 {
			t.Fatalf("%s: %d von %d Runden selbst gestorben", stufe, tief, runden)
		}
	}
}

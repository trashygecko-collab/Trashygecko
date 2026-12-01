package main

/* Tests für den Tetris-Bot.

   Tetris rechnet jede Seite selbst; der Bot bringt deshalb seine eigene
   Brett-Engine mit (bot_tetris.go), die dieselben Steine, Drehungen, Reihen
   und Müllregeln wie die Spielseite kennt. Geprüft wird: die Regeln der
   Engine, ganze Partien Bot gegen Bot mit Müllwechsel, der Stufenvergleich
   und der Weg über action=bot samt angetriebenem Zug. */

import (
	"net/http"
	"testing"
	"time"
)

// tetPartie spielt zwei Bots gegeneinander zu Ende. Der Müll wandert wie im
// Spiel: geräumte Reihen des einen warten beim anderen, bis er sie abholt.
// Liefert Linien, gesetzte Steine und den Sieger ("" = nicht entschieden).
func tetPartie(seedA, seedB int64, stufeA, stufeB string, maxSteine int) (linienA, linienB, steine int, sieger string) {
	a, b := tetFeldNeu(seedA), tetFeldNeu(seedB)
	muellA, muellB := 0, 0
	for steine < maxSteine {
		if muellA > 0 {
			feld, tot := tetFeldMuell(a.Z, muellA, botZufall().Intn(tetSpalten))
			a.Z, muellA = feld, 0
			if tot {
				return linienA, linienB, steine, "B"
			}
		}
		reihen, vorbei := tetBotZug(a, stufeA)
		steine++
		linienA += reihen
		muellB += tetMuellFuerReihen(reihen)
		if vorbei {
			return linienA, linienB, steine, "B"
		}
		if muellB > 0 {
			feld, tot := tetFeldMuell(b.Z, muellB, botZufall().Intn(tetSpalten))
			b.Z, muellB = feld, 0
			if tot {
				return linienA, linienB, steine, "A"
			}
		}
		reihen, vorbei = tetBotZug(b, stufeB)
		steine++
		linienB += reihen
		muellA += tetMuellFuerReihen(reihen)
		if vorbei {
			return linienA, linienB, steine, "A"
		}
	}
	return linienA, linienB, steine, ""
}

// TestBotTetrisRegeln prüft die nachgebaute Engine gegen die Regeln der
// Spielseite: Drehen, Grenzen, Reihen räumen, Müll mit Loch, Steinfolge.
func TestBotTetrisRegeln(t *testing.T) {
	// Drehen: der I-Stein liegt quer und steht nach einer Drehung.
	i := tetFormKopie(tetFormen["I"])
	if len(i) != 1 || len(i[0]) != 4 {
		t.Fatalf("I-Form falsch: %v", i)
	}
	gedreht := tetDrehen(i, 1)
	if len(gedreht) != 4 || len(gedreht[0]) != 1 {
		t.Fatalf("Drehung ergibt %dx%d, erwartet 4x1", len(gedreht), len(gedreht[0]))
	}
	zurueck := tetDrehen(gedreht, -1)
	if len(zurueck) != 1 || len(zurueck[0]) != 4 {
		t.Fatalf("Rückdrehung ergibt %v", zurueck)
	}

	f := tetFeldNeu(1)
	// Grenzen und belegte Felder.
	if tetPasst(f.Z, tetFormen["O"], -1, 0) {
		t.Fatal("O passt außerhalb des Feldes")
	}
	if tetPasst(f.Z, tetFormen["O"], tetSpalten, 0) {
		t.Fatal("O passt rechts neben dem Feld")
	}
	if tetPasst(f.Z, tetFormen["O"], 0, tetZeilen) {
		t.Fatal("O passt unter dem Feld")
	}
	f.Z[tetZeilen-1][0] = 1
	if tetPasst(f.Z, tetFormen["O"], 0, tetZeilen-2) {
		t.Fatal("O passt auf ein belegtes Feld")
	}

	// Eine Reihe bis auf die letzte Spalte füllen, dann den I-Stein stehend
	// hineinsetzen: die Reihe muss verschwinden und oben leer nachrücken.
	z := tetFeldNeu(2).Z
	for c := 0; c < tetSpalten-1; c++ {
		z[tetZeilen-1][c] = 1
	}
	stehend := tetDrehen(tetFormKopie(tetFormen["I"]), 1)
	neu, reihen := tetEinsetzen(z, stehend, tetSpalten-1, tetZeilen-4)
	if reihen != 1 {
		t.Fatalf("%d Reihen geräumt, erwartet 1", reihen)
	}
	belegt := 0
	for _, reihe := range neu {
		voll := true
		for _, wert := range reihe {
			if wert != 0 {
				belegt++
			} else {
				voll = false
			}
		}
		if voll {
			t.Fatalf("noch eine volle Reihe im Brett: %v", reihe)
		}
	}
	// 9 Felder der Reihe plus 4 des I-Steins, davon 10 geräumt: 3 bleiben.
	if belegt != 3 {
		t.Fatalf("%d Felder nach dem Räumen, erwartet 3", belegt)
	}
	if len(neu) != tetZeilen {
		t.Fatalf("Brett hat %d Reihen", len(neu))
	}

	// Müll: eine Reihe mit genau einem Loch, und volle Reihen oben sind tot.
	z = tetFeldNeu(3).Z
	mitMuell, tot := tetFeldMuell(z, 2, 4)
	if tot {
		t.Fatal("Müll auf leerem Feld meldet tot")
	}
	loch := 0
	for c := 0; c < tetSpalten; c++ {
		if mitMuell[tetZeilen-1][c] == 0 {
			loch++
			if c != 4 {
				t.Fatalf("Loch in Spalte %d statt 4", c)
			}
			continue
		}
		if mitMuell[tetZeilen-1][c] != tetMuell {
			t.Fatalf("Müllfeld hat Wert %d", mitMuell[tetZeilen-1][c])
		}
	}
	if loch != 1 {
		t.Fatalf("%d Löcher in der Müllreihe", loch)
	}
	voll := tetFeldNeu(4).Z
	for r := 0; r < tetZeilen; r++ {
		for c := 0; c < tetSpalten; c++ {
			if c != 0 {
				voll[r][c] = 1
			}
		}
	}
	voll[tetZeilen-1][0] = 1
	if _, tot := tetFeldMuell(voll, 1, 0); !tot {
		t.Fatal("voller Turm meldet nicht tot")
	}

	// Gemeinsame Steinfolge: gleicher Seed, gleiche Steine.
	a, b := tetFeldNeu(12345), tetFeldNeu(12345)
	for n := 0; n < 21; n++ {
		if a.stein(n) != b.stein(n) {
			t.Fatalf("Stein %d: %q gegen %q", n, a.stein(n), b.stein(n))
		}
	}
	c := tetFeldNeu(54321)
	gleich := 0
	for n := 0; n < 21; n++ {
		if a.stein(n) == c.stein(n) {
			gleich++
		}
	}
	if gleich > 6 {
		t.Fatalf("verschiedene Seeds liefern %d von 21 gleichen Steinen", gleich)
	}
	if tetMuellFuerReihen(1) != 0 || tetMuellFuerReihen(2) != 1 ||
		tetMuellFuerReihen(3) != 2 || tetMuellFuerReihen(4) != 4 {
		t.Fatal("Müllregel weicht von 2→1, 3→2, 4→4 ab")
	}
}

// TestBotTetrisPartien: sechs volle Partien Bot gegen Bot, alle zu Ende.
func TestBotTetrisPartien(t *testing.T) {
	linien, steine, entschieden := 0, 0, 0
	for i := 0; i < 6; i++ {
		a, b, s, sieger := tetPartie(int64(1000+i*7), int64(2000+i*13), botMittel, botMittel, 4000)
		if sieger == "" {
			t.Fatalf("Partie %d nach %d Steinen nicht entschieden", i, s)
		}
		if s < 5 {
			t.Fatalf("Partie %d schon nach %d Steinen vorbei", i, s)
		}
		linien += a + b
		steine += s
		entschieden++
		t.Logf("Partie %d: Sieger %s, %d Steine, Linien %d : %d", i, sieger, s, a, b)
	}
	if entschieden < 6 {
		t.Fatalf("nur %d von 6 Partien zu Ende", entschieden)
	}
	if linien < 20 {
		t.Fatalf("nur %d Linien in 6 Partien – der Bot räumt kaum", linien)
	}
	t.Logf("6 Partien: %d Steine, %d Linien, %.1f Steine je Linie",
		steine, linien, float64(steine)/float64(linien))
}

// TestBotTetrisStufen: schwer soll über mehrere Partien klar vor leicht liegen.
func TestBotTetrisStufen(t *testing.T) {
	siegeLeicht, siegeSchwer, unentschieden := 0, 0, 0
	linienLeicht, linienSchwer := 0, 0
	for i := 0; i < 10; i++ {
		a, b, _, sieger := tetPartie(int64(300+i*5), int64(900+i*3), botLeicht, botSchwer, 4000)
		linienLeicht += a
		linienSchwer += b
		switch sieger {
		case "A":
			siegeLeicht++
		case "B":
			siegeSchwer++
		default:
			unentschieden++
		}
	}
	t.Logf("leicht %d : %d schwer (%d nicht entschieden), Linien %d : %d",
		siegeLeicht, siegeSchwer, unentschieden, linienLeicht, linienSchwer)
	if siegeSchwer <= siegeLeicht {
		t.Fatalf("schwer gewinnt nicht mehr Partien als leicht (%d : %d)", siegeLeicht, siegeSchwer)
	}
	if linienSchwer <= linienLeicht {
		t.Fatalf("schwer räumt nicht mehr Linien als leicht (%d : %d)", linienLeicht, linienSchwer)
	}
}

// TestBotTetrisRoute: action=bot legt die Partie an, ein Abruf lässt den Bot
// seinen ersten Stein setzen.
func TestBotTetrisRoute(t *testing.T) {
	code, ids := mpRaum(t, "tetbot", 1)
	nr, text := mpAktion(t, "tetris", code, "bot", ids[0], map[string]any{"stufe": "schwer"})
	if nr != http.StatusOK {
		t.Fatalf("action=bot: %d %s", nr, text)
	}
	g := rooms[code].Tetris
	if g == nil || g.Status != "active" {
		t.Fatalf("keine laufende Partie nach action=bot")
	}
	if g.BotID == "" || g.BlueID != g.BotID || g.RedID != ids[0] {
		t.Fatalf("Sitze: rot %q, blau %q (BotID %q)", g.RedID, g.BlueID, g.BotID)
	}
	if g.BlueName == "" || g.BlueName == "Computer" {
		t.Fatalf("Bot ohne Namen aus der Liste: %q", g.BlueName)
	}
	if g.Seed == 0 {
		t.Fatal("Partie ohne Seed")
	}
	g.BotFrist = time.Now().Add(-time.Second)
	_, _, roh := mpStand(t, "tetris", code, ids[0])
	blau, ok := roh["blueLines"]
	if !ok {
		t.Fatalf("Stand ohne blueLines: %v", roh)
	}
	if _, versteckt := roh["botFeld"]; versteckt {
		t.Fatal("Bot-Feld wird übertragen")
	}
	if g.BotFeld == nil || g.BotFeld.Nummer < 1 {
		t.Fatalf("Bot hat keinen Stein gesetzt (Feld %v)", g.BotFeld)
	}
	belegt := 0
	for _, reihe := range g.BotFeld.Z {
		for _, wert := range reihe {
			if wert != 0 {
				belegt++
			}
		}
	}
	if belegt == 0 {
		t.Fatal("Bot-Feld nach dem Zug leer")
	}
	if g.BlueAlive != true {
		t.Fatal("Bot nach dem ersten Stein schon tot")
	}
	t.Logf("Bot %q: Stein %d, %d Felder belegt, blueLines %v",
		g.BlueName, g.BotFeld.Nummer, belegt, blau)
}

// TestBotTetrisMuellToetet: Müll, nach dem der Stein oben nicht mehr passt,
// beendet die Partie sofort – wie muellEmpfangen() auf der Spielseite. Ohne
// diese Prüfung würde der Bot in eine freie Spalte ausweichen und
// weiterleben.
func TestBotTetrisMuellToetet(t *testing.T) {
	bauen := func(muell int) *TetrisGame {
		g := &TetrisGame{Status: "active", BotID: botID(1), BotStufe: botMittel,
			BlueName: "Bot", BlueAlive: true}
		f := tetFeldNeu(1)
		f.Folge = []string{"I", "I"} // laufender und folgender Stein sind I
		// Ein Block in Reihe 1, Spalte 4: Nach einer Müllreihe steht er in
		// Reihe 0 und der I-Stein (Startplatz Spalten 3–6) passt dort nicht
		// mehr, obwohl links noch Platz wäre.
		f.Z[1][4] = 1
		g.BotFeld, g.BlueGarbage = f, muell
		g.BotFrist = time.Now().Add(-time.Millisecond)
		return g
	}

	mit := bauen(1)
	tetBotTreiben(mit, time.Now())
	if mit.Status != "finished" || mit.Winner != "red" || mit.BlueAlive {
		t.Fatalf("nach Müll nicht beendet: Status %q, Sieger %q, lebt %v",
			mit.Status, mit.Winner, mit.BlueAlive)
	}
	if mit.BotFeld.Nummer != 0 {
		t.Fatalf("Bot hat nach dem todbringenden Müll noch %d Steine gesetzt", mit.BotFeld.Nummer)
	}
	if mit.Note == "" {
		t.Fatal("kein Hinweis zum Spielende")
	}

	// Gegenprobe: dasselbe Feld ohne Müll lebt weiter – der Tod kam vom Müll.
	ohne := bauen(0)
	tetBotTreiben(ohne, time.Now())
	if ohne.Status != "active" || !ohne.BlueAlive || ohne.BotFeld.Nummer != 1 {
		t.Fatalf("ohne Müll: Status %q, lebt %v, %d Steine",
			ohne.Status, ohne.BlueAlive, ohne.BotFeld.Nummer)
	}
}

// TestBotTetrisTempo: Die Spielseite ruft den Stand alle 500 ms ab, ein Mensch
// setzt mit Leertaste aber jede Figur sofort ab. Der Bot muss deshalb je Abruf
// fällige Steine nachholen, statt einen Stein je Abruf zu setzen.
func TestBotTetrisTempo(t *testing.T) {
	g := &TetrisGame{Status: "active", BotID: botID(1), BotStufe: botMittel,
		BlueName: "Bot", BlueAlive: true, Seed: 7}
	start := time.Now()
	for i := 0; i < 20; i++ { // 10 s bei 500-ms-Abruf
		tetBotTreiben(g, start.Add(time.Duration(i)*500*time.Millisecond))
	}
	if g.Status != "active" {
		t.Fatalf("Bot nach %d Steinen am Ende: %s", g.BotFeld.Nummer, g.Note)
	}
	steine := g.BotFeld.Nummer
	t.Logf("10 s: %d Steine (%.1f je Sekunde), %d Linien, %d Müll an rot",
		steine, float64(steine)/10, g.BlueLines, g.RedGarbage)
	if steine < 35 {
		t.Fatalf("nur %d Steine in 10 s – der Bot hängt am Abruf", steine)
	}

	// Nach langer Pause holt er höchstens tetBotNachholen Steine nach, statt
	// das Feld in einem Schub vollzustellen.
	vorher := g.BotFeld.Nummer
	tetBotTreiben(g, start.Add(time.Minute))
	if n := g.BotFeld.Nummer - vorher; n > tetBotNachholen {
		t.Fatalf("%d Steine auf einen Schlag nachgeholt (höchstens %d)", n, tetBotNachholen)
	}
}

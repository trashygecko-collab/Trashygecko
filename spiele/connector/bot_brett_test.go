package main

import (
	"testing"
	"time"
)

// Die Tests spielen ganze Partien Bot gegen Bot – ohne HTTP und ohne Browser.
// Eine Partie gilt als bestanden, wenn sie regelgerecht endet und keine
// Schleife entsteht.

func TestBotMuehleGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := muehleNewGame("mensch", "Anna", botID(1), testBotName(1), "T1")
		g.Status = "active"
		g.BotID, g.BotStufe = botID(1), stufe
		zuege := 0
		for g.Status == "active" && zuege < 800 {
			farbe := g.Current
			aktion, ok := muehleBotZug(g, farbe, stufe)
			if !ok {
				t.Fatalf("%s: kein Zug bei %d Steinen", stufe, muehleCount(g, farbe))
			}
			if !muehleBotAnwenden(g, farbe, aktion) {
				t.Fatalf("%s: Zug wurde abgelehnt: %+v", stufe, aktion)
			}
			zuege++
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie endete nicht (%d Züge)", stufe, zuege)
		}
		if g.Winner != "red" && g.Winner != "blue" && g.Winner != "" {
			t.Fatalf("%s: unerwarteter Sieger (%q)", stufe, g.Winner)
		}
		t.Logf("%s: %d Aktionen, Sieger %s", stufe, zuege, g.Winner)
	}
}

func TestBotReversiGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := reversiNewGame("mensch", "Anna", botID(1), testBotName(1), "T2")
		g.Status = "active"
		g.BotID, g.BotStufe = botID(1), stufe
		zuege := 0
		for g.Status == "active" && zuege < 200 {
			farbe := "black"
			if g.Turn == -1 {
				farbe = "white"
			}
			zug, ok := reversiBotZugWahl(g, farbe, stufe)
			if !ok {
				break
			}
			if !reversiBotSetzen(g, farbe, zug) {
				t.Fatalf("%s: Zug abgelehnt", stufe)
			}
			zuege++
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie endete nicht (%d Züge)", stufe, zuege)
		}
		t.Logf("%s: %d Züge, Sieger %s", stufe, zuege, g.Winner)
	}
}

func TestBotDameGanzePartien(t *testing.T) {
	// Feste Saat: gleiche Streuung bei gleichwertigen Zügen in jedem Lauf.
	botSaat.Store(1)
	botZaehler.Store(0)
	t.Cleanup(func() { botSaat.Store(0) })
	for _, variante := range []string{dameStandard, dameRueckwaerts} {
		for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
			g := &DameGame{
				ID: "T3", RedID: "mensch", RedName: "Anna", BlueID: botID(1), BlueName: testBotName(1),
				Board: newDameBoard(), Current: "red", Variante: variante, Status: "active", BotID: botID(1), BotStufe: stufe,
			}
			zuege := 0
			for g.Status == "active" && zuege < 700 {
				farbe := g.Current
				zug, ok := dameBotZugWahl(g, farbe, stufe)
				if !ok {
					break
				}
				vorher := dameKopie(g.Board)
				if !dameBotAnwenden(g, farbe, zug) {
					t.Fatalf("%s/%s: Zug abgelehnt: %+v", variante, stufe, zug)
				}
				if err := validateDameBoard(vorher, g.Board, farbe, variante); err != nil {
					t.Fatalf("%s/%s: Botzug nicht regelgerecht: %v", variante, stufe, err)
				}
				zuege++
			}
			if g.Status != "finished" {
				t.Fatalf("%s/%s: Partie endete nicht (%d Züge)", variante, stufe, zuege)
			}
			t.Logf("%s/%s: %d Züge, Sieger %s", variante, stufe, zuege, g.Winner)
		}
	}
}

func TestDameBotZuegeFolgenDenRegeln(t *testing.T) {
	// Schlagzwang: Rot kann mit 33 über 26 nach 19 schlagen; der normale
	// Schritt eines anderen Steins darf im Zugangebot nicht auftauchen.
	vor := dameTestBrett(
		[4]any{4, 1, "red", false},
		[4]any{3, 2, "blue", false},
		[4]any{4, 5, "red", false},
	)
	zuege := dameBotZuege(vor, "red", dameStandard)
	if len(zuege) != 1 {
		t.Fatalf("Schlagzwang: %d Botzüge statt 1", len(zuege))
	}
	for _, z := range zuege {
		if len(z.weg) != 1 || z.weg[0].schlagR != 3 || z.weg[0].schlagC != 2 {
			t.Fatalf("Schlagzwang: falscher Botzug %+v", z.weg)
		}
		if err := validateDameBoard(vor, z.brett, "red", dameStandard); err != nil {
			t.Fatalf("Schlagzwang: Server lehnt Botzug ab: %v", err)
		}
	}

	// Dame: je Sprung ein Gegner, Landung direkt dahinter, Kette 33 -> 19 -> 5
	// mit derselben Figur; die halbe Kette darf es nicht geben.
	dame := dameTestBrett(
		[4]any{4, 1, "red", true},
		[4]any{3, 2, "blue", false},
		[4]any{1, 4, "blue", false},
	)
	zuege = dameBotZuege(dame, "red", dameStandard)
	if len(zuege) != 1 || len(zuege[0].weg) != 2 {
		t.Fatalf("Dame: %d Botzüge, Kettenlängen unerwartet", len(zuege))
	}
	if zuege[0].weg[0].vonR != 4 || zuege[0].weg[0].vonC != 1 ||
		zuege[0].weg[1].vonR != 2 || zuege[0].weg[1].vonC != 3 ||
		zuege[0].weg[1].schlagR != 1 || zuege[0].weg[1].schlagC != 4 {
		t.Fatalf("Dame: Kette nutzt nicht dieselbe Figur oder falschen Schlag: %+v", zuege[0].weg)
	}
	if !dameBretterGleich(zuege[0].brett, dameTestZug(dame, [2]int{4, 1}, [2]int{0, 5}, [][2]int{{3, 2}, {1, 4}})) {
		t.Fatal("Dame: Endbrett der Bot-Kette ist falsch")
	}
	if err := validateDameBoard(dame, zuege[0].brett, "red", dameStandard); err != nil {
		t.Fatalf("Dame: Server lehnt Bot-Kette ab: %v", err)
	}

	// Ohne Schlagzwang geht ein Mann nur vorwärts, nicht rückwärts.
	ruhig := dameTestBrett([4]any{4, 1, "red", false}, [4]any{0, 7, "blue", false})
	for _, z := range dameBotZuege(ruhig, "red", dameStandard) {
		if len(z.weg) != 1 || z.weg[0].schlagR != -1 || z.weg[0].nachR != 3 {
			t.Fatalf("Mann: unerlaubter Botzug %+v", z.weg)
		}
		if err := validateDameBoard(ruhig, z.brett, "red", dameStandard); err != nil {
			t.Fatalf("Mann: Server lehnt Botzug ab: %v", err)
		}
	}

	// Umwandlung beendet auch für den Bot die Kette.
	umbau := dameTestBrett(
		[4]any{2, 1, "red", false},
		[4]any{1, 2, "blue", false},
		[4]any{1, 4, "blue", false},
	)
	zuege = dameBotZuege(umbau, "red", dameStandard)
	if len(zuege) != 1 || len(zuege[0].weg) != 1 || !dameIsKing(zuege[0].brett[0][3]) {
		t.Fatalf("Umwandlung: Botkette %+v endet nicht als Dame", zuege)
	}
	if err := validateDameBoard(umbau, zuege[0].brett, "red", dameStandard); err != nil {
		t.Fatalf("Umwandlung: Server lehnt Botzug ab: %v", err)
	}

	// Rückwärtsschlagen: Der Bot nutzt den Rückwärtsschlag nur in dieser Variante.
	rueck := dameTestBrett(
		[4]any{5, 0, "red", false},
		[4]any{6, 1, "blue", false},
		[4]any{0, 7, "blue", false},
	)
	std := dameBotZuege(rueck, "red", dameStandard)
	if len(std) != 1 || std[0].weg[0].schlagR != -1 || std[0].weg[0].nachR != 4 {
		t.Fatalf("Standard: Bot bietet Rückwärtsschlag an: %+v", std)
	}
	rw := dameBotZuege(rueck, "red", dameRueckwaerts)
	if len(rw) != 1 || rw[0].weg[0].schlagR != 6 || rw[0].weg[0].schlagC != 1 || rw[0].weg[0].nachR != 7 || rw[0].weg[0].nachC != 2 {
		t.Fatalf("Rückwärtsschlagen: Bot nutzt den Rückwärtsschlag nicht: %+v", rw)
	}
	for _, z := range std {
		if err := validateDameBoard(rueck, z.brett, "red", dameStandard); err != nil {
			t.Fatalf("Standard: Server lehnt Botzug ab: %v", err)
		}
	}
	for _, z := range rw {
		if err := validateDameBoard(rueck, z.brett, "red", dameRueckwaerts); err != nil {
			t.Fatalf("Rückwärtsschlagen: Server lehnt Botzug ab: %v", err)
		}
	}
}

func TestBotKalahaGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := kalahaNewGame("mensch", "Anna", botID(1), testBotName(1), "T4")
		g.Status = "active"
		g.BotID, g.BotStufe = botID(1), stufe
		zuege := 0
		for g.Status == "active" && zuege < 400 {
			index, ok := kalahaBotWahl(g, g.Current, stufe)
			if !ok {
				break
			}
			if !kalahaBotSaeen(g, g.Current, index) {
				t.Fatalf("%s: Zug abgelehnt", stufe)
			}
			zuege++
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie endete nicht (%d Züge)", stufe, zuege)
		}
		t.Logf("%s: %d Züge, %d:%d", stufe, zuege, g.Pits[6], g.Pits[13])
	}
}

func TestBotDenkpause(t *testing.T) {
	g := muehleNewGame(botID(1), testBotName(1), "mensch", "Anna", "T5")
	g.Status, g.BotID, g.BotStufe = "active", botID(1), botMittel
	room := &Room{Code: "T5", Created: time.Now(), Players: map[string]Player{},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	room.Muehle = g
	jetzt := time.Now()
	mu.Lock()
	sofort := muehleBotTreiben(room, jetzt)
	mu.Unlock()
	if sofort {
		t.Fatal("Bot zog sofort ohne Denkpause")
	}
	mu.Lock()
	keineFrist := g.BotFrist.IsZero()
	mu.Unlock()
	if keineFrist {
		t.Fatal("keine Frist gesetzt")
	}
	mu.Lock()
	unterSperre := muehleBotTreiben(room, jetzt.Add(2*time.Second))
	mu.Unlock()
	if unterSperre {
		t.Fatal("Bot zog unter der Sperre statt im Hintergrund")
	}
	gespielt := false
	for i := 0; i < 40 && !gespielt; i++ {
		time.Sleep(25 * time.Millisecond)
		mu.Lock()
		gespielt = muehleBotTreiben(room, time.Now())
		mu.Unlock()
	}
	if !gespielt {
		t.Fatal("Bot zog auch nach der Denkpause nicht")
	}
	mu.Lock()
	steine := g.PlacedRed + g.PlacedBlue
	mu.Unlock()
	if steine != 1 {
		t.Fatalf("nach dem Zug sind %d Steine gesetzt", steine)
	}
}

package main

import (
	"fmt"
	"math/rand"
	"net/http"
	"strings"
	"testing"
	"time"
)

// siebzehnTestBotTisch baut denselben Tisch wie action=bot: Mensch auf Platz 0,
// zwei Bots dahinter, Bot 1 ist die Bank.
func siebzehnTestBotTisch(stufe string) *SiebzehnGame {
	g := &SiebzehnGame{
		ID:        "SZ-BOT",
		HostID:    "p1",
		Status:    "bank",
		BankSitz:  1,
		BotID:     botID(1),
		Bots:      []string{botID(1), botID(2)},
		BotStufe:  stufe,
		FeuerSitz: -1,
	}
	g.Spieler = append(g.Spieler, siebzehnNeuerSpieler("p1", "Mensch"))
	for n := 1; n <= 2; n++ {
		g.Spieler = append(g.Spieler, siebzehnNeuerSpieler(botID(n), testBotName(n)))
	}
	return g
}

// siebzehnTestBotZug lässt einen Bot handeln; die Denkpause wird übersprungen.
func siebzehnTestBotZug(g *SiebzehnGame) bool {
	jetzt := time.Now()
	siebzehnBotTreiben(g, jetzt)
	return siebzehnBotTreiben(g, jetzt.Add(10*time.Second))
}

// siebzehnTestMenschZug spielt den Menschen mit einer einfachen Regel: 200 Cent
// Bank, 50 Cent Einsatz, bis 16 ziehen. Alles über siebzehnAktion – also
// dieselbe Prüfung wie im echten Spiel.
func siebzehnTestMenschZug(g *SiebzehnGame) bool {
	id := g.Spieler[0].ID
	switch g.Status {
	case "bank":
		if g.BankSitz != 0 {
			return false
		}
		betrag := 200
		if betrag > g.Spieler[0].Kasse {
			betrag = (g.Spieler[0].Kasse / siebzehnSchritt) * siebzehnSchritt
		}
		if betrag < siebzehnBankMin {
			return false
		}
		_, meldung := siebzehnAktion(g, id, "bank", betrag)
		return meldung == ""
	case "setzen":
		if g.BankSitz == 0 {
			// Mensch ist die Bank: Er gibt die Karten, sobald alle gesetzt
			// haben oder niemand mehr setzen kann.
			if !siebzehnAlleGesetzt(g) {
				return false
			}
			_, meldung := siebzehnAktion(g, id, "geben", 0)
			return meldung == ""
		}
		p := &g.Spieler[0]
		frei := g.Bank - siebzehnBelegt(g)
		if p.Einsatz > 0 || p.Kasse < siebzehnSchritt || frei < siebzehnSchritt {
			return false
		}
		betrag := 50
		if betrag > frei {
			betrag = frei
		}
		if betrag > p.Kasse {
			betrag = p.Kasse
		}
		betrag = (betrag / siebzehnSchritt) * siebzehnSchritt
		if betrag < siebzehnSchritt {
			return false
		}
		_, meldung := siebzehnAktion(g, id, "setzen", betrag)
		return meldung == ""
	case "spiel":
		if g.Zug != 0 {
			return false
		}
		if siebzehnSumme(g.Spieler[0].Karten) <= 16 {
			_, meldung := siebzehnAktion(g, id, "ziehen", 0)
			return meldung == ""
		}
		_, meldung := siebzehnAktion(g, id, "halten", 0)
		return meldung == ""
	case "runde":
		// „Nächste Runde“ darf jeder am Tisch drücken – der Bot tut es nicht
		// mehr, auch nicht als Bank.
		_, meldung := siebzehnAktion(g, id, "naechste", 0)
		return meldung == ""
	}
	return false
}

// siebzehnTestSpielen spielt bis zum Ende oder bis zur Rundengrenze und
// prüft dabei bei jedem Schritt, dass kein Geld verschwindet.
func siebzehnTestSpielen(t *testing.T, g *SiebzehnGame, maxRunden int) (int, int) {
	t.Helper()
	start := g.Bank
	for _, p := range g.Spieler {
		start += p.Kasse
	}
	botZuege := 0
	spur := []string{}
	for schritt := 0; schritt < 30000 && g.Status != "ende" && g.Runde < maxRunden; schritt++ {
		spur = append(spur, fmt.Sprintf("%s/bank=%d/sitz=%d", g.Status, g.Bank, g.BankSitz))
		if len(spur) > 12 {
			spur = spur[len(spur)-12:]
		}
		summe := g.Bank
		for _, p := range g.Spieler {
			if p.Kasse < 0 {
				t.Fatalf("%s: negative Kasse bei %s (%d)", g.BotStufe, p.Name, p.Kasse)
			}
			summe += p.Kasse
		}
		// Einsätze sind bis zur Abrechnung nur vorgemerkt: Sie stecken noch in
		// der Kasse, die Bank hält sie noch nicht. Bank plus Kassen ergeben
		// deshalb in jedem Zustand denselben Betrag.
		if summe != start {
			t.Fatalf("%s: Geld verschwindet (%d statt %d, Status %s)", g.BotStufe, summe, start, g.Status)
		}
		if siebzehnTestBotZug(g) {
			botZuege++
			continue
		}
		if siebzehnTestMenschZug(g) {
			continue
		}
		lage := []string{}
		for i, p := range g.Spieler {
			lage = append(lage, fmt.Sprintf("%d:%s kasse=%d einsatz=%d status=%s bot=%v",
				i, p.ID, p.Kasse, p.Einsatz, p.Status, siebzehnBotIstBot(g, p.ID)))
		}
		sitz, aktion, betrag, ok := siebzehnBotAuftrag(g)
		meldung := "-"
		if ok {
			_, meldung = siebzehnAktion(g, g.Spieler[sitz].ID, aktion, betrag)
		}
		t.Fatalf("%s: Tisch hängt (%s, Zug %d), Auftrag %v/%d/%s/%d, Meldung %q, BankSitz %d || %s || %s",
			g.BotStufe, g.Status, g.Zug, ok, sitz, aktion, betrag, meldung, g.BankSitz,
			strings.Join(lage, " | "), strings.Join(spur, " | "))
	}
	for _, p := range g.Spieler {
		for _, karte := range p.Karten {
			if karte < 2 || karte > 14 {
				t.Fatalf("%s: unmögliche Karte %d bei %s", g.BotStufe, karte, p.Name)
			}
		}
	}
	return g.Runde, botZuege
}

// TestBotSiebzehnGanzePartien spielt je Stufe mehrere Partien über 40 Runden
// und prüft Karten, Kassen und dass der Bot wirklich am Zug war.
func TestBotSiebzehnGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		rundenGesamt := 0
		botZuegeGesamt := 0
		for lauf := 0; lauf < 4; lauf++ {
			g := siebzehnTestBotTisch(stufe)
			runden, botZuege := siebzehnTestSpielen(t, g, 40)
			rundenGesamt += runden
			botZuegeGesamt += botZuege
		}
		if botZuegeGesamt < 40 {
			t.Fatalf("%s: nur %d Bot-Aktionen in %d Runden", stufe, botZuegeGesamt, rundenGesamt)
		}
		t.Logf("%s: 4 Partien, %d Runden, %d Bot-Aktionen", stufe, rundenGesamt, botZuegeGesamt)
	}
}

// TestBotSiebzehnStufenUnterscheidenSich misst die Entscheidung am Tisch:
// 4000 Hände je Stufe, gezogen wird nach der Bot-Regel. Leicht muss sich
// häufiger überkaufen als schwer, schwer dafür höher stehen als leicht.
func TestBotSiebzehnStufenUnterscheidenSich(t *testing.T) {
	ergebnis := map[string]struct {
		ueberkauft int
		summe      int
		zuViel     int // Züge bei 18 oder mehr
	}{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := &SiebzehnGame{BotStufe: stufe}
		g.Spieler = append(g.Spieler, siebzehnNeuerSpieler("p1", "Mensch"))
		ueberkauft, summeGesamt, zuViel := 0, 0, 0
		haende := 4000
		for hand := 0; hand < haende; hand++ {
			karten := []int{2 + rand.Intn(9), 2 + rand.Intn(9)} // 2–10
			g.Spieler[0].Karten = karten
			g.BankKarten = []int{2 + rand.Intn(13)} // 2–14 offen
			stapel := siebzehnDeck()
			for schritte := 0; schritte < 12; schritte++ {
				if !siebzehnBotZiehen(g, 0) {
					break
				}
				if siebzehnSumme(g.Spieler[0].Karten) >= 18 {
					zuViel++
				}
				g.Spieler[0].Karten = append(g.Spieler[0].Karten, stapel[0])
				stapel = stapel[1:]
			}
			summe := siebzehnSumme(g.Spieler[0].Karten)
			if summe > 21 {
				ueberkauft++
			}
			summeGesamt += summe
		}
		ergebnis[stufe] = struct {
			ueberkauft int
			summe      int
			zuViel     int
		}{ueberkauft, summeGesamt / haende, zuViel}
		t.Logf("%s: %d von %d Händen überkauft (%.1f %%), Schnitt %d, %d Züge über 17",
			stufe, ueberkauft, haende, 100*float64(ueberkauft)/float64(haende), summeGesamt/haende, zuViel)
	}
	if ergebnis[botSchwer].summe <= ergebnis[botLeicht].summe {
		t.Fatalf("schwer steht nicht höher als leicht (%d vs %d)",
			ergebnis[botSchwer].summe, ergebnis[botLeicht].summe)
	}
	for stufe, wert := range ergebnis {
		if wert.zuViel != 0 {
			t.Fatalf("%s zieht bei 18 oder mehr (%d Züge)", stufe, wert.zuViel)
		}
	}
	if ergebnis[botMittel].summe < ergebnis[botLeicht].summe {
		t.Fatalf("mittel steht niedriger als leicht (%d vs %d)",
			ergebnis[botMittel].summe, ergebnis[botLeicht].summe)
	}
}

// TestBotSiebzehnNurDerBankhalterLegt prüft die gemeinsame Regel: Ein Pointeur
// kann keine Bank legen, eine zu kleine Bank wird abgelehnt.
func TestBotSiebzehnNurDerBankhalterLegt(t *testing.T) {
	g := siebzehnTestBotTisch(botMittel)
	if _, meldung := siebzehnAktion(g, g.Spieler[0].ID, "bank", 200); meldung == "" {
		t.Fatal("der Pointeur durfte eine Bank legen")
	}
	if _, meldung := siebzehnAktion(g, g.Spieler[1].ID, "bank", 50); meldung == "" {
		t.Fatal("eine Bank unter der Mindesthöhe wurde angenommen")
	}
	if _, meldung := siebzehnAktion(g, g.Spieler[1].ID, "bank", 200); meldung != "" {
		t.Fatalf("der Bankhalter durfte nicht legen: %s", meldung)
	}
	if g.Bank != 200 || g.Status != "setzen" {
		t.Fatalf("nach dem Legen falsch: Bank %d, Status %q", g.Bank, g.Status)
	}
	if _, meldung := siebzehnAktion(g, g.Spieler[1].ID, "setzen", 10); meldung == "" {
		t.Fatal("die Bank durfte gegen sich selbst setzen")
	}
}

// TestBotSiebzehnUeberDieRoute startet die Partie über die echte Route und
// wartet, bis der Bot seine Bank gelegt hat.
func TestBotSiebzehnUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "siebzehn", 1)
	ziel := "/api/siebzehn?room=" + code

	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot", map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Siebzehn
	mu.Unlock()
	if game == nil {
		t.Fatal("keine 17-und-4-Partie angelegt")
	}
	if len(game.Bots) != 2 || game.BotID == "" {
		t.Fatalf("Bots sitzen nicht am Tisch (%v)", game.Bots)
	}
	if game.Status != "bank" || game.BankSitz != 1 {
		t.Fatalf("Start falsch: Status %q, BankSitz %d", game.Status, game.BankSitz)
	}

	gelegt := false
	for i := 0; i < 8 && !gelegt; i++ {
		time.Sleep(900 * time.Millisecond)
		mpStand(t, "siebzehn", code, ids[0])
		mu.Lock()
		if g := rooms[code].Siebzehn; g != nil && g.Bank > 0 {
			gelegt = true
		}
		mu.Unlock()
	}
	if !gelegt {
		t.Fatal("der Bot hat innerhalb von 8 Sekunden keine Bank gelegt")
	}
	t.Logf("Bot hat die Bank gelegt")
}

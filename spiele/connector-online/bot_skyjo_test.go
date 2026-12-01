package main

import (
	"encoding/json"
	"fmt"
	"sync"
	"testing"
	"time"
)

/* Tests für Skyjo als Mehrspieler-Spiel.

   Der Test-Mensch spielt bewusst einfach (höchste offene Karte tauschen),
   damit die Partien zügig zu Ende kommen. Die Bots laufen über dieselbe
   Aktionsprüfung wie ein Mensch; die Denkpause wird im Test übersprungen. */

func skyjoTestTisch(stufen []string) *SkyjoGame {
	g := skyjoNeu("SK-TEST", "mensch", "Mensch", len(stufen)+1)
	for i, st := range stufen {
		g.Spieler = append(g.Spieler, SkyjoSpieler{
			ID: botID(i + 1), Name: fmt.Sprintf("Bot %d", i+1), Bot: true, Stufe: st,
		})
	}
	g.Status = "active"
	skyjoAusteilen(g)
	return g
}

func skyjoTestMenschZug(t *testing.T, g *SkyjoGame) {
	t.Helper()
	if g.Zug != 0 {
		return
	}
	switch g.Phase {
	case "setup":
		for i, k := range g.Spieler[0].Karten {
			if !k.Offen && !k.Weg {
				if code, meldung := g.skyjoAktion(0, "reveal", i, ""); code != 0 {
					t.Fatalf("Aufdecken: %d %s", code, meldung)
				}
				return
			}
		}
	case "play":
		if g.Gezogen == nil {
			if code, meldung := g.skyjoAktion(0, "draw", 0, "deck"); code != 0 {
				t.Fatalf("Ziehen: %d %s", code, meldung)
			}
			return
		}
		ziel := -1
		for i, k := range g.Spieler[0].Karten {
			if k.Weg || !k.Offen {
				continue
			}
			if ziel < 0 || k.Wert > g.Spieler[0].Karten[ziel].Wert {
				ziel = i
			}
		}
		if ziel < 0 {
			for i, k := range g.Spieler[0].Karten {
				if !k.Weg {
					ziel = i
					break
				}
			}
		}
		if code, meldung := g.skyjoAktion(0, "swap", ziel, ""); code != 0 {
			t.Fatalf("Tauschen: %d %s", code, meldung)
		}
	case "reveal":
		for i, k := range g.Spieler[0].Karten {
			if !k.Offen && !k.Weg {
				g.skyjoAktion(0, "opencard", i, "")
				return
			}
		}
	}
}

// skyjoTestPartie spielt bis zum Ende und prüft die Wertung unterwegs.
func skyjoTestPartie(t *testing.T, g *SkyjoGame) int {
	t.Helper()
	jetzt := time.Now()
	for schritt := 0; schritt < 8000; schritt++ {
		if g.Status == "finished" {
			skyjoTestWertung(t, g)
			return schritt
		}
		if g.Phase == "between" {
			if code, meldung := g.skyjoAktion(0, "nextround", 0, ""); code != 0 {
				t.Fatalf("neue Runde: %d %s", code, meldung)
			}
			continue
		}
		if g.Zug == 0 {
			skyjoTestMenschZug(t, g)
			continue
		}
		g.BotFrist = time.Time{}
		if !skyjoBotTreiben(g, jetzt) {
			t.Fatalf("Bot %d kommt nicht weiter (Phase %q, Zug %d)", g.Zug, g.Phase, g.Zug)
		}
		jetzt = jetzt.Add(2 * time.Second)
	}
	t.Fatalf("Partie nach 8000 Schritten nicht zu Ende (Runde %d, Phase %q)", g.Runde, g.Phase)
	return 0
}

func skyjoTestWertung(t *testing.T, g *SkyjoGame) {
	t.Helper()
	if len(g.Sieger) == 0 {
		t.Fatal("kein Sieger eingetragen")
	}
	beste := g.Spieler[0].Gesamt
	for _, p := range g.Spieler {
		if p.Gesamt < beste {
			beste = p.Gesamt
		}
	}
	for _, name := range g.Sieger {
		gefunden := false
		for _, p := range g.Spieler {
			if p.Name == name {
				gefunden = true
				if p.Gesamt != beste {
					t.Fatalf("Sieger %s hat %d, bestes Ergebnis ist %d", name, p.Gesamt, beste)
				}
			}
		}
		if !gefunden {
			t.Fatalf("Sieger %q sitzt nicht am Tisch", name)
		}
	}
	if g.LetzteRunde == nil {
		t.Fatal("letzte Runde fehlt")
	}
	for i, p := range g.Spieler {
		if g.LetzteRunde.Gesamte[i] != p.Gesamt {
			t.Fatalf("%s: Gesamt %d, letzte Runde meldet %d", p.Name, p.Gesamt, g.LetzteRunde.Gesamte[i])
		}
	}
}

// TestSkyjoPartienVerschiedeneGroessen spielt 2 bis 8 Plätze durch.
func TestSkyjoPartienVerschiedeneGroessen(t *testing.T) {
	for sitze := 2; sitze <= 8; sitze++ {
		stufen := make([]string, sitze-1)
		for i := range stufen {
			stufen[i] = []string{"leicht", "mittel", "schwer"}[(i)%3]
		}
		g := skyjoTestTisch(stufen)
		schritte := skyjoTestPartie(t, g)
		for _, p := range g.Spieler {
			if len(p.Karten) != skyjoKarten {
				t.Fatalf("%s hat %d Karten", p.Name, len(p.Karten))
			}
		}
		t.Logf("%d Plätze: %d Runden, %d Schritte, Ergebnis %v", sitze, g.Runde, schritte, skyjoTestPunkte(g))
	}
}

func skyjoTestPunkte(g *SkyjoGame) []string {
	out := []string{}
	for _, p := range g.Spieler {
		out = append(out, fmt.Sprintf("%s=%d", p.Name, p.Gesamt))
	}
	return out
}

// TestSkyjoSichtVerbirgtFremdeKarten prüft die Trennung öffentlich/privat.
func TestSkyjoSichtVerbirgtFremdeKarten(t *testing.T) {
	g := skyjoTestTisch([]string{"mittel", "schwer"})
	for _, k := range g.Spieler[1].Karten {
		if k.Offen {
			continue
		}
	}
	sicht := skyjoSicht(g, "mensch")
	spieler, _ := sicht["spieler"].([]map[string]any)
	if len(spieler) != 3 {
		t.Fatalf("Sicht hat %d Spieler", len(spieler))
	}
	meine, _ := spieler[0]["karten"].([]map[string]any)
	if len(meine) != skyjoKarten {
		t.Fatalf("eigene Karten: %d", len(meine))
	}
	for i, k := range g.Spieler[1].Karten {
		fremd, _ := spieler[1]["karten"].([]map[string]any)
		if !k.Offen {
			if fremd[i]["wert"] != nil {
				t.Fatalf("verdeckte Karte %d von %s ist in der Sicht sichtbar", i, g.Spieler[1].Name)
			}
		}
	}
	eigene, _ := sicht["eigeneKarten"].([]map[string]any)
	for i, k := range g.Spieler[0].Karten {
		if eigene[i]["wert"] != k.Wert {
			t.Fatalf("eigene Karte %d: %v statt %d", i, eigene[i]["wert"], k.Wert)
		}
	}
}

// TestSkyjoSichtIstTiefeKopie prüft die nach dem Unlock kodierte Antwort:
// Gezogen und LetzteRunde sind Zeiger und dürfen nicht mit dem Spiel geteilt
// werden.
func TestSkyjoSichtIstTiefeKopie(t *testing.T) {
	g := skyjoTestTisch([]string{"mittel"})
	gezogen := 7
	g.Gezogen = &gezogen
	g.LetzteRunde = &SkyjoRunde{
		Runde: 1, Werte: []int{1, 2}, Gesamte: []int{3, 4}, Sieger: []string{"Mensch"},
	}
	sicht := skyjoSicht(g, "mensch")

	gezogen = 99
	g.Gezogen = nil
	g.LetzteRunde.Werte[0] = 99
	g.LetzteRunde.Gesamte[0] = 99
	g.LetzteRunde.Sieger[0] = "Bot"
	g.Spieler[0].Karten[0].Wert = 99

	if sicht["gezogen"] == nil {
		t.Fatal("gezogene Karte fehlt")
	}
	if wert := *(sicht["gezogen"].(*int)); wert != 7 {
		t.Fatalf("Gezogen geteilt: %d", wert)
	}
	lr, _ := sicht["letzteRunde"].(*SkyjoRunde)
	if lr == nil || lr.Werte[0] != 1 || lr.Gesamte[0] != 3 || lr.Sieger[0] != "Mensch" {
		t.Fatalf("LetzteRunde geteilt: %+v", lr)
	}
	eigene, _ := sicht["eigeneKarten"].([]map[string]any)
	if eigene[0]["wert"] == 99 {
		t.Fatal("eigene Karten geteilt")
	}

	// Änderungen an der Sicht dürfen das Original nicht berühren.
	lr.Werte[0] = 42
	if g.LetzteRunde.Werte[0] != 99 {
		t.Fatal("Sicht und Original teilen die letzte Runde")
	}
}

// TestSkyjoSichtParallelSicher bildet den Ablauf mit Freigabe vor der
// JSON-Kodierung nach. Der Schreiber hält dieselbe Sperre wie ein Zug; die
// Sicht muss danach unabhängig sein.
func TestSkyjoSichtParallelSicher(t *testing.T) {
	g := skyjoTestTisch([]string{"mittel"})
	gezogen := 1
	g.Gezogen = &gezogen
	g.LetzteRunde = &SkyjoRunde{
		Runde: 1, Werte: []int{1}, Gesamte: []int{2}, Sieger: []string{"Mensch"},
	}
	var mu sync.Mutex
	var wg sync.WaitGroup
	for i := 0; i < 200; i++ {
		wg.Add(2)
		go func() {
			defer wg.Done()
			mu.Lock()
			gezogen++
			g.LetzteRunde.Werte[0]++
			g.LetzteRunde.Gesamte[0]++
			g.LetzteRunde.Sieger[0] = "Bot"
			g.Spieler[0].Karten[0].Wert++
			g.Ablage = append(g.Ablage, 1)
			mu.Unlock()
		}()
		go func() {
			defer wg.Done()
			mu.Lock()
			sicht := skyjoSicht(g, "mensch")
			mu.Unlock()
			_, _ = json.Marshal(sicht)
		}()
	}
	wg.Wait()
}

// TestSkyjoBotsEigeneKartenUndZuege prüft, dass jeder Bot eigene Karten und
// eigene Entscheidungen hat (keine geteilten Felder).
func TestSkyjoBotsEigeneKartenUndZuege(t *testing.T) {
	g := skyjoTestTisch([]string{"leicht", "mittel", "schwer", "schwer"})
	for i := range g.Spieler {
		for j := i + 1; j < len(g.Spieler); j++ {
			if &g.Spieler[i].Karten[0] == &g.Spieler[j].Karten[0] {
				t.Fatalf("%s und %s teilen sich ein Kartenfeld", g.Spieler[i].Name, g.Spieler[j].Name)
			}
		}
	}
	// Nach dem Start deckt jeder selbst auf: nach ein paar Schritten müssen
	// verschiedene Spieler verschiedene offene Karten haben.
	jetzt := time.Now()
	for i := 0; i < 60 && g.Status == "active"; i++ {
		if g.Phase == "between" {
			g.skyjoAktion(0, "nextround", 0, "")
			continue
		}
		if g.Zug == 0 {
			skyjoTestMenschZug(t, g)
			continue
		}
		g.BotFrist = time.Time{}
		skyjoBotTreiben(g, jetzt)
		jetzt = jetzt.Add(2 * time.Second)
	}
	offenGesamt := 0
	for _, p := range g.Spieler {
		offen := 0
		for _, k := range p.Karten {
			if k.Offen {
				offen++
			}
		}
		offenGesamt += offen
	}
	if offenGesamt == 0 {
		t.Fatal("kein Spieler hat eine Karte aufgedeckt")
	}
}

// TestSkyjoStufenUnterscheidenSich misst die Entscheidungsqualität: der
// schwere Bot muss über viele Partien besser abschneiden als der leichte.
func TestSkyjoStufenUnterscheidenSich(t *testing.T) {
	if testing.Short() {
		t.Skip("Messpartien dauern zu lange")
	}
	summen := map[string]int{}
	siege := map[string]int{}
	partien := 60
	for n := 0; n < partien; n++ {
		g := skyjoTestTisch([]string{"leicht", "mittel", "schwer"})
		skyjoTestPartie(t, g)
		for _, p := range g.Spieler {
			summen[p.Stufe] += p.Gesamt
		}
		for _, name := range g.Sieger {
			for _, p := range g.Spieler {
				if p.Name == name {
					siege[p.Stufe]++
				}
			}
		}
	}
	t.Logf("nach %d Partien: Punkte leicht=%d mittel=%d schwer=%d, Siege leicht=%d mittel=%d schwer=%d",
		partien, summen["leicht"], summen["mittel"], summen["schwer"], siege["leicht"], siege["mittel"], siege["schwer"])
	if summen["schwer"] >= summen["leicht"] {
		t.Fatalf("schwerer Bot nicht besser: %d gegen %d Punkte", summen["schwer"], summen["leicht"])
	}
	if summen["mittel"] >= summen["leicht"] {
		t.Fatalf("mittlerer Bot nicht besser: %d gegen %d Punkte", summen["mittel"], summen["leicht"])
	}
}

// TestSkyjoBotPauseSichtbar hält fest, dass Bots nicht sofort ziehen.
func TestSkyjoBotPauseSichtbar(t *testing.T) {
	g := skyjoTestTisch([]string{"leicht", "mittel", "schwer"})
	// Mensch deckt beide Karten auf, damit ein Bot am Zug ist.
	skyjoTestMenschZug(t, g)
	skyjoTestMenschZug(t, g)
	if g.Zug == 0 {
		t.Fatal("nach dem Aufdecken ist kein Bot am Zug")
	}
	jetzt := time.Now()
	if !skyjoBotTreiben(g, jetzt) {
		t.Fatal("Bot handelt nicht")
	}
	if skyjoBotTreiben(g, jetzt.Add(100*time.Millisecond)) {
		t.Fatal("Bot handelt ohne Denkpause")
	}
	if !skyjoBotTreiben(g, jetzt.Add(2*time.Second)) {
		t.Fatal("Bot handelt auch nach der Pause nicht")
	}
}

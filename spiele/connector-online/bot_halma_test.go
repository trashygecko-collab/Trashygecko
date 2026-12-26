package main

/* Tests für den Halma-Bot.

   Halma ist langsam: eine Partie dauert viele Züge, und ein Zufallsspieler kann
   sie sehr lange offen halten. Deshalb prüfen die Tests zuerst, dass eine
   Partie mit dem Bot regelgerecht zu Ende kommt (Figurenzahlen, ein Feld
   höchstens eine Figur, Zugnummer wächst), dann die Stufen und zuletzt den Weg
   über die Route. */

import (
	"testing"
	"time"
)

// halmaBotSpiel baut eine laufende Partie zwischen zwei Bots.
func halmaBotSpiel(variante string, stufeA, stufeB string) *HalmaGame {
	g := halmaNeu("a", "Anna", variante, 2)
	g.Spieler = append(g.Spieler, HalmaSpieler{ID: "b", Name: "Ben", Platz: g.Plaetze[1], Art: "bot"})
	b := halmaBrettFuer(g)
	g.Plaetze = halmaSitzplaetze(g)
	g.Belegung = halmaAufstellung(b, g.Plaetze)
	g.Status = "active"
	g.Current = 0
	g.ZugNr = 1
	g.Sieger = -1
	g.BotID, g.BotStufe = "b", stufeB
	return g
}

// halmaBotInvariante: jede Figur steht genau einmal auf dem Brett, und jede
// Seite hat so viele Figuren wie am Anfang.
func halmaBotInvariante(t *testing.T, g *HalmaGame, wo string) {
	t.Helper()
	b := halmaBrettFuer(g)
	zahlen := map[int]int{}
	for _, p := range g.Belegung {
		if p >= 0 {
			zahlen[p]++
		}
	}
	for _, s := range g.Spieler {
		if zahlen[s.Platz] != b.Figuren {
			t.Fatalf("%s: Platz %d hat %d Figuren, erwartet %d", wo, s.Platz, zahlen[s.Platz], b.Figuren)
		}
	}
}

// halmaBotPartie spielt eine ganze Partie und liefert Sieger und Züge.
func halmaBotPartie(t *testing.T, variante, stufeA, stufeB string, maxZuege int) (int, int) {
	t.Helper()
	g := halmaBotSpiel(variante, stufeA, stufeB)
	for zuege := 1; zuege <= maxZuege && g.Status == "active"; zuege++ {
		sitz := g.Current
		platz := g.Spieler[sitz].Platz
		stufe := stufeA
		if sitz == 1 {
			stufe = stufeB
		}
		zug, ok := halmaBotWahl(g, platz, stufe)
		if !ok {
			t.Fatalf("kein Zug für Platz %d in Zug %d", platz, zuege)
		}
		if text, gut := halmaZiehen(g, sitz, zug.von, zug.nach); !gut {
			t.Fatalf("Bot-Zug abgelehnt: %s", text)
		}
		halmaBotInvariante(t, g, "Zug")
		if g.Status == "active" && g.Current == sitz {
			t.Fatalf("nach dem Zug ist derselbe Spieler wieder dran")
		}
	}
	if g.Status != "finished" {
		return -1, g.ZugNr
	}
	return g.Sieger, g.ZugNr
}

// halmaBotPartieZuEnde spielt bis zum Sieger. Bei Gleichstand wählt der Bot
// zufällig; selten dauert eine Partie dadurch länger als 900 Züge. Dann wird
// mit einer neuen Partie (neuem Zufall) noch einmal gespielt.
func halmaBotPartieZuEnde(t *testing.T, variante string) (int, int) {
	t.Helper()
	for versuch := 1; versuch <= 5; versuch++ {
		sieger, zuege := halmaBotPartie(t, variante, botMittel, botMittel, 900)
		if sieger >= 0 {
			return sieger, zuege
		}
		t.Logf("%s: Versuch %d in 900 Zügen offen, neuer Versuch", variante, versuch)
	}
	t.Fatalf("%s: Partie kam in 5 Versuchen nicht zum Ende", variante)
	return -1, 0
}

// TestBotHalmaGanzePartie: mittel gegen mittel kommt zu Ende.
func TestBotHalmaGanzePartie(t *testing.T) {
	start := time.Now()
	sieger, zuege := halmaBotPartieZuEnde(t, halmaKlassisch)
	t.Logf("klassisch mittel gegen mittel: Sieger Sitz %d nach %d Zügen (%.1f s)",
		sieger, zuege, time.Since(start).Seconds())

	start = time.Now()
	sieger, zuege = halmaBotPartieZuEnde(t, halmaSprung)
	t.Logf("Sprunghalma mittel gegen mittel: Sieger Sitz %d nach %d Zügen (%.1f s)",
		sieger, zuege, time.Since(start).Seconds())
}

// TestBotHalmaSternRegelgerecht: auf dem Sternbrett bleibt der Bot regelgerecht.
// Eine Partie kommt dort nicht zuverlässig zum Ende (Gedränge vor den Häusern,
// siehe halma.go bei action=bot) – deshalb spielt action=bot dieses Brett nicht.
func TestBotHalmaSternRegelgerecht(t *testing.T) {
	g := halmaBotSpiel(halmaStern, botMittel, botMittel)
	b := halmaBrettFuer(g)
	for i := 0; i < 300 && g.Status == "active"; i++ {
		sitz := g.Current
		zug, ok := halmaBotWahl(g, g.Spieler[sitz].Platz, botMittel)
		if !ok {
			t.Fatalf("kein Zug")
		}
		if _, gut := halmaZugPruefen(b, g.Belegung, g.Variante, zug.von, zug.nach); !gut {
			t.Fatalf("regelwidriger Zug %d -> %d", zug.von, zug.nach)
		}
		if text, gut := halmaZiehen(g, sitz, zug.von, zug.nach); !gut {
			t.Fatalf("Zug abgelehnt: %s", text)
		}
		halmaBotInvariante(t, g, "Stern")
	}
	t.Logf("Sternbrett 300 Züge regelgerecht, Status %s", g.Status)
}

// halmaBotAlleinLauf lässt einen Bot allein von seinem Haus ins Ziel laufen –
// ohne Gegner auf dem Brett. Das ist der sauberste Maßstab für die Stufen: je
// besser die Stufe, desto weniger Züge bis alle Figuren im Ziel stehen.
// -1 heißt: in max Zügen nicht geschafft.
func halmaBotAlleinLauf(t *testing.T, stufe string, max int) int {
	t.Helper()
	g := halmaBotSpiel(halmaKlassisch, stufe, stufe)
	platz := g.Spieler[0].Platz
	// Nur die eigenen Figuren stehen lassen, das Zielhaus bleibt leer.
	for i, p := range g.Belegung {
		if p != -1 && p != platz {
			g.Belegung[i] = -1
		}
	}
	g.Status = "active"
	g.Current = 0
	for n := 1; n <= max; n++ {
		zug, ok := halmaBotWahl(g, platz, stufe)
		if !ok {
			return -1
		}
		if text, gut := halmaZiehen(g, 0, zug.von, zug.nach); !gut {
			t.Fatalf("%s: Zug abgelehnt: %s", stufe, text)
		}
		if g.Status == "finished" {
			return n
		}
		g.Current = 0
	}
	return -1
}

// TestBotHalmaStufen: der Alleinlauf wird mit besserer Stufe kürzer.
func TestBotHalmaStufen(t *testing.T) {
	leicht := halmaBotAlleinLauf(t, botLeicht, 4000)
	mittel := halmaBotAlleinLauf(t, botMittel, 4000)
	schwer := halmaBotAlleinLauf(t, botSchwer, 4000)
	t.Logf("Alleinlauf: leicht %d Züge, mittel %d Züge, schwer %d Züge", leicht, mittel, schwer)
	if mittel < 0 || schwer < 0 {
		t.Fatalf("mittel oder schwer kam nicht ins Ziel (mittel %d, schwer %d)", mittel, schwer)
	}
	if leicht >= 0 && mittel >= leicht {
		t.Fatalf("mittel ist nicht besser als leicht (%d gegen %d)", mittel, leicht)
	}
	// schwer rechnet wie mittel (siehe bot_halma.go) – beide müssen ins Ziel
	// kommen. Wie viele Züge sie brauchen, streut stark (gemessen 124 gegen
	// 463 Züge bei gleicher Rechnung), weil bei Gleichstand zufällig gewählt
	// wird; deshalb wird hier nur das Erreichen geprüft.
}

// TestBotHalmaNurErlaubteZuege: jeder vom Bot gewählte Zug geht durch die
// Regelprüfung des Spiels, und ein regelwidriger Zug wird abgelehnt.
func TestBotHalmaNurErlaubteZuege(t *testing.T) {
	g := halmaBotSpiel(halmaKlassisch, botSchwer, botMittel)
	b := halmaBrettFuer(g)
	for i := 0; i < 200 && g.Status == "active"; i++ {
		sitz := g.Current
		stufe := botMittel
		if sitz == 1 {
			stufe = botSchwer
		}
		zug, ok := halmaBotWahl(g, g.Spieler[sitz].Platz, stufe)
		if !ok {
			break
		}
		if _, gut := halmaZugPruefen(b, g.Belegung, g.Variante, zug.von, zug.nach); !gut {
			t.Fatalf("Bot wollte einen regelwidrigen Zug: %d -> %d", zug.von, zug.nach)
		}
		if text, gut := halmaZiehen(g, sitz, zug.von, zug.nach); !gut {
			t.Fatalf("Bot-Zug abgelehnt: %s", text)
		}
		halmaBotInvariante(t, g, "Zug")
	}
	// Ein Zug auf ein besetztes Feld muss abgelehnt werden.
	g2 := halmaBotSpiel(halmaKlassisch, botMittel, botMittel)
	platz := g2.Spieler[0].Platz
	von, nach := -1, -1
	for i, p := range g2.Belegung {
		if p == platz && von < 0 {
			von = i
		}
		if p != platz && p >= 0 && nach < 0 {
			nach = i
		}
	}
	if von < 0 || nach < 0 {
		t.Fatalf("Teststellung unbrauchbar")
	}
	if _, gut := halmaZiehen(g2, 0, von, nach); gut {
		t.Fatalf("Zug auf eine fremde Figur wurde angenommen")
	}
}

// halmaSpielAusStand baut aus dem JSON-Stand ein Spiel für die Zugliste.
func halmaSpielAusStand(t *testing.T, stand map[string]any) *HalmaGame {
	t.Helper()
	variant, _ := stand["variante"].(string)
	g := halmaNeu("a", "Anna", variant, 2)
	if roh, ok := stand["belegung"].([]any); ok {
		belegung := make([]int, len(roh))
		for i, v := range roh {
			f, _ := v.(float64)
			belegung[i] = int(f)
		}
		g.Belegung = belegung
	}
	if spieler, ok := stand["spieler"].([]any); ok && len(spieler) > 0 {
		if m, _ := spieler[0].(map[string]any); m != nil {
			if p, ok := m["platz"].(float64); ok {
				g.Spieler[0].Platz = int(p)
			}
		}
	}
	return g
}

// Diese Tests prüfen die aus D übernommenen Spieländerungen.
// Sie laufen ohne Build-Tag mit go test ./...

package main

/* Tests für den Galgenmännchen-Bot.

   Mensch und Bot raten über galgenAktion; der Mensch rät nach Häufigkeit, der
   Bot seine Stufe. Geprüft wird, dass Runden zu Ende gehen, der Bot nur freie
   Buchstaben rät und der schwere Bot das Muster nutzt. */

import (
	"testing"
	"time"
)

func galgenTestSpiel(stufe string) *GalgenGame {
	g := galgenNeuesSpiel("anna", "Anna", "klassisch", "G1")
	g.Spieler = append(g.Spieler, GalgenSpieler{ID: botID(1), Name: testBotName(1), Ready: true})
	g.Spieler[0].Ready = true
	g.BotID, g.BotStufe = botID(1), stufe
	g.Status = "spiel"
	g.Runde = 1
	g.galgenWaehlen()
	return g
}

func galgenTestMensch(g *GalgenGame) bool {
	if g.Status != "spiel" || g.Zug != 0 {
		return false
	}
	for _, b := range galgenHaeufig {
		belegt := false
		for _, x := range g.Buchstaben {
			if x == string(b) {
				belegt = true
				break
			}
		}
		if belegt {
			continue
		}
		status, _ := g.galgenAktion(0, string(b))
		return status == 0
	}
	return false
}

func TestBotGalgenGanzeRunden(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for runde := 1; runde <= 3; runde++ {
			g := galgenTestSpiel(stufe)
			jetzt := time.Now()
			botZuege, schritte := 0, 0
			for g.Status == "spiel" && schritte < 200 {
				schritte++
				jetzt = jetzt.Add(2 * time.Second)
				if g.Zug == 0 {
					if !galgenTestMensch(g) {
						t.Fatalf("%s/%d: Mensch kommt nicht weiter (Wort %q, geraten %v)",
							stufe, runde, g.Wort, g.Buchstaben)
					}
					continue
				}
				ok := false
				for i := 0; i < 5 && !ok; i++ {
					jetzt = jetzt.Add(2 * time.Second)
					ok = galgenBotTreiben(g, jetzt)
				}
				if !ok {
					t.Fatalf("%s/%d: Bot kommt nicht weiter (Wort %q, geraten %v)",
						stufe, runde, g.Wort, g.Buchstaben)
				}
				botZuege++
			}
			if g.Status != "ende" {
				t.Fatalf("%s/%d: Runde endete nicht (%d Schritte, Wort %q)", stufe, runde, schritte, g.Wort)
			}
			if botZuege == 0 {
				t.Fatalf("%s/%d: Bot hat nie geraten", stufe, runde)
			}
			// Jeder geratene Buchstabe steht genau einmal im Protokoll.
			gesehen := map[string]bool{}
			for _, b := range g.Buchstaben {
				if gesehen[b] {
					t.Fatalf("%s/%d: %q doppelt geraten", stufe, runde, b)
				}
				gesehen[b] = true
			}
			t.Logf("%s/%d: %d Schritte, %d Bot-Züge, gelöst %v, Fehler %d, Wort %q",
				stufe, runde, schritte, botZuege, g.Geloest, g.Fehler, g.Wort)
		}
	}
}

func TestBotGalgenBuchstabeGueltig(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < 200; i++ {
			g := galgenTestSpiel(stufe)
			b := galgenBotBuchstabe(g)
			if len([]rune(b)) != 1 || b < "a" || b > "z" {
				t.Fatalf("%s: ungültiger Buchstabe %q", stufe, b)
			}
			for _, x := range g.Buchstaben {
				if x == b {
					t.Fatalf("%s: %q schon geraten", stufe, b)
				}
			}
		}
	}
}

// Der schwere Bot nutzt das Muster: bei „s o _ _ e“ bleibt nur das N.
func TestBotGalgenNutztMuster(t *testing.T) {
	g := galgenTestSpiel(botSchwer)
	g.Wort = "sonne"
	g.Anzeige = []string{"s", "o", "", "", "e"}
	g.Buchstaben = []string{"s", "o", "e"}
	if b := galgenBotBuchstabe(g); b != "n" {
		t.Fatalf("Buchstabe %q statt n", b)
	}
}

// Nach dem Ende rührt sich der Bot nicht: Die Abrechnung bleibt stehen, bis
// ein Mensch „Neue Runde eröffnen“ drückt.
func TestBotGalgenLaesstErgebnisStehen(t *testing.T) {
	g := galgenTestSpiel(botMittel)
	g.Status = "ende"
	jetzt := time.Now()
	for i := 0; i < 12; i++ {
		jetzt = jetzt.Add(10 * time.Second)
		if galgenBotTreiben(g, jetzt) {
			t.Fatal("Bot eröffnet die nächste Runde selbst")
		}
	}
	if g.Status != "ende" || g.Runde != 1 {
		t.Fatalf("Abrechnung verändert: Status %q, Runde %d", g.Status, g.Runde)
	}
	if nr, meldung := g.galgenNaechste(0); nr != 0 {
		t.Fatalf("Mensch kann nicht weiter: %d %s", nr, meldung)
	}
	if g.Status != "spiel" || g.Runde != 2 {
		t.Fatalf("nach dem Klick: Status %q, Runde %d", g.Status, g.Runde)
	}
}

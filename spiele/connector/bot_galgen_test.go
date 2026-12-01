//go:build connector_uncommitted

// Diese Tests setzen die noch nicht committeten Spieländerungen aus D voraus.
// Nach deren Übernahme: go test -tags connector_uncommitted ./...

package main

/* Tests für den Galgenmännchen-Bot.

   Mensch und Bot raten über galgenAktion; der Mensch rät nach Häufigkeit, der
   Bot seine Stufe. Geprüft wird, dass Runden zu Ende gehen, der Bot nur freie
   Buchstaben rät und der schwere Bot das Muster nutzt. */

import (
	"net/http"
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

// Über die echte Route: action=bot setzt den Bot an den Tisch; nach einem
// menschlichen Zug antwortet er beim Abruf.
func TestBotGalgenUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "galgen", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/galgen?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer", "variante": "klassisch"}); nr != 200 {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	status, _, stand := mpStand(t, "galgen", code, ids[0])
	if status != "spiel" {
		t.Fatalf("nach action=bot: Status %q", status)
	}
	spieler, _ := stand["spieler"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("nach action=bot: %d Spieler", len(spieler))
	}
	zug, _ := stand["zug"].(float64)
	gewuenscht := 1
	if int(zug) != 1 {
		// Der Mensch ist zuerst dran und rät einen häufigen Buchstaben.
		if nr, text := mpRuf(t, http.MethodPost, "/api/galgen?room="+code+"&action=raten",
			map[string]any{"id": ids[0], "buchstabe": "e"}); nr != 200 {
			t.Fatalf("Mensch rät: %d %.200s", nr, text)
		}
		gewuenscht = 2
	}
	zuvor := 0
	for i := 0; i < 50; i++ {
		time.Sleep(120 * time.Millisecond)
		_, _, neu := mpStand(t, "galgen", code, ids[0])
		buchstaben, _ := neu["buchstaben"].([]any)
		if len(buchstaben) >= gewuenscht {
			return
		}
		zuvor = len(buchstaben)
		if st, _ := neu["status"].(string); st == "ende" {
			return
		}
	}
	t.Fatalf("der Bot hat nicht geraten (%d Buchstaben)", zuvor)
}

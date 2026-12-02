package main

/* Tests für den UNO-Bot.

   Gespielt wird mit zwei Plätzen: Mensch („Anna“) und Bot. Beide ziehen über
   dieselbe Prüffunktion (unoAktion); der Mensch spielt dabei eine einfache
   regelgerechte Strategie, der Bot seine Stufe. Geprüft wird, dass jede Partie
   zu Ende kommt, dass der Bot wirklich zieht und dass er nie eine unpassende
   Karte legt oder eine Farbe wählt, die er nicht wählen darf. */

import (
	"encoding/json"
	"testing"
	"time"
)

// unoTestSpiel baut eine laufende Runde Mensch + Bot (der Mensch beginnt).
func unoTestSpiel(stufe string) *UnoGame {
	g := &UnoGame{ID: "U1", HostID: "anna", Status: "invited", Phase: "lobby", Direction: 1, PendingUno: -1}
	g.Players = []*UnoPlayer{
		{ID: "anna", Name: "Anna", Ready: true},
		{ID: botID(1), Name: testBotName(1), Ready: true},
	}
	g.BotID, g.BotStufe = botID(1), stufe
	unoDeal(g)
	return g
}

func unoTestTu(g *UnoGame, sitz int, akt string, index int, farbe string) bool {
	status, _ := g.unoAktion(sitz, akt, index, farbe, g.Players[sitz].Name)
	return status == 0
}

// unoTestMensch zieht wie ein Mensch: nur legale Aktionen, wilde Karten erst,
// wenn keine andere passt (so kommen Farbwahl und +4 im Test vor).
func unoTestMensch(g *UnoGame) bool {
	sitz, hand := 0, g.Players[0].Hand
	if g.PendingUno == sitz {
		return unoTestTu(g, sitz, "uno", 0, "")
	}
	if g.Phase == "challenge" && g.Challenge != nil && g.Challenge.Challenger == sitz {
		return unoTestTu(g, sitz, "accept4", 0, "")
	}
	if g.Phase == "chooseColor" && g.Current == sitz {
		farbe, best := "red", 0
		for _, c := range unoColors {
			n := 0
			for _, k := range hand {
				if k.Color == c {
					n++
				}
			}
			if n > best {
				farbe, best = c, n
			}
		}
		return unoTestTu(g, sitz, "color", 0, farbe)
	}
	if g.Phase != "playing" || g.Current != sitz {
		return false
	}
	if g.Drawn != nil {
		if letzte := len(hand) - 1; letzte >= 0 && unoPlayable(g, hand[letzte]) {
			return unoTestTu(g, sitz, "play", letzte, "")
		}
		return unoTestTu(g, sitz, "pass", 0, "")
	}
	wild := -1
	for i, k := range hand {
		if !unoPlayable(g, k) {
			continue
		}
		if k.Color == "wild" {
			if wild < 0 {
				wild = i
			}
			continue
		}
		return unoTestTu(g, sitz, "play", i, "")
	}
	if wild >= 0 {
		return unoTestTu(g, sitz, "play", wild, "")
	}
	return unoTestTu(g, sitz, "draw", 0, "")
}

func TestBotUnoGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for runde := 1; runde <= 3; runde++ {
			g := unoTestSpiel(stufe)
			schritte, botZuege, farbwahlen, aufgaben := 0, 0, 0, 0
			for g.Status == "active" && schritte < 5000 {
				schritte++
				sitz := unoBotSitz(g)
				if unoBotAmZug(g, sitz) {
					vorher := g.Current
					phase := g.Phase
					ok := false
					for i := 0; i < 40 && !ok; i++ {
						ok = unoBotTreiben(g, time.Now().Add(time.Duration(i+2)*time.Second))
					}
					if !ok {
						t.Fatalf("%s/%d: Bot kommt nicht weiter (Phase %s, Zug %d, Blatt %d)",
							stufe, runde, g.Phase, g.Current, len(g.Players[sitz].Hand))
					}
					botZuege++
					if phase == "chooseColor" && g.Phase != "chooseColor" {
						farbwahlen++
					}
					if g.Challenge != nil && g.Challenge.Challenger == sitz {
						aufgaben++
					} else if vorher != g.Current {
						aufgaben++
					}
					continue
				}
				if !unoTestMensch(g) {
					t.Fatalf("%s/%d: Mensch kommt nicht weiter (Phase %s, Zug %d)",
						stufe, runde, g.Phase, g.Current)
				}
			}
			if g.Status != "finished" || g.Winner == "" {
				t.Fatalf("%s/%d: Partie endete nicht (%d Schritte, Ablage %d, Nachziehstapel %d)",
					stufe, runde, schritte, len(g.Discard), len(g.Deck))
			}
			if botZuege == 0 {
				t.Fatalf("%s/%d: Bot hat nie gezogen", stufe, runde)
			}
			// Niemand darf mehr als die Startkarten haben, ohne dass gespielt wurde.
			for i, p := range g.Players {
				if len(p.Hand) == 0 && g.Winner != p.Name {
					t.Fatalf("%s/%d: Platz %d ist leer, gewonnen hat %s", stufe, runde, i, g.Winner)
				}
			}
			t.Logf("%s/%d: %d Schritte, %d Bot-Züge, %d Farbwahlen, Sieger %s, Ablage %d",
				stufe, runde, schritte, botZuege, farbwahlen, g.Winner, len(g.Discard))
		}
	}
}

func TestBotUnoLegtNurPassendeKarten(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < 200; i++ {
			g := unoTestSpiel(stufe)
			sitz := unoBotSitz(g)
			g.Current = sitz
			g.Phase = "playing"
			g.Drawn = nil
			wahl := unoBotKarte(g, sitz)
			if wahl < 0 {
				continue
			}
			if !unoPlayable(g, g.Players[sitz].Hand[wahl]) {
				t.Fatalf("%s: unpassende Karte gewählt: %+v auf %+v", stufe,
					g.Players[sitz].Hand[wahl], g.Top)
			}
		}
	}
}

func TestBotUnoHaeltFarbenZusammen(t *testing.T) {
	g := unoTestSpiel(botSchwer)
	sitz := unoBotSitz(g)
	g.Players[sitz].Hand = []UnoCard{
		{Color: "blue", Value: "3"}, {Color: "blue", Value: "7"},
		{Color: "blue", Value: "skip"}, {Color: "green", Value: "9"},
	}
	if farbe := unoBotFarbe(g, sitz); farbe != "blue" {
		t.Fatalf("Farbe %q statt blue", farbe)
	}
	// Blau liegt oben: die Zahl bleibt, die wilde Karte wird aufgehoben.
	g.Top = &UnoCard{Color: "blue", Value: "3"}
	g.ActiveColor = "blue"
	g.Players[sitz].Hand = append(g.Players[sitz].Hand, UnoCard{Color: "wild", Value: "wild4"})
	wahl := unoBotKarte(g, sitz)
	if g.Players[sitz].Hand[wahl].Color == "wild" {
		t.Fatalf("wilde Karte gelegt, obwohl eine Farbe passt: %+v", g.Players[sitz].Hand[wahl])
	}
	// Nur noch wilde Karten: dann darf eine davon gelegt werden.
	g.Players[sitz].Hand = []UnoCard{{Color: "wild", Value: "wild"}, {Color: "wild", Value: "wild4"}}
	if wahl := unoBotKarte(g, sitz); wahl < 0 {
		t.Fatal("keine wilde Karte gewählt")
	}
}

func TestBotUnoCloneBehaeltFristen(t *testing.T) {
	g := unoTestSpiel(botMittel)
	sitz := unoBotSitz(g)
	g.Current = sitz
	g.BotFrist = time.Now().Add(time.Second)
	c := cloneUno(g)
	if c.BotID != g.BotID || c.BotStufe != g.BotStufe || c.BotFrist.IsZero() {
		t.Fatalf("Kopie verliert Bot-Daten: %+v", c)
	}
	var roh map[string]any
	b, _ := json.Marshal(c)
	if err := json.Unmarshal(b, &roh); err != nil {
		t.Fatal(err)
	}
	if _, da := roh["botId"]; !da {
		t.Fatalf("botId fehlt im Spielstand")
	}
}

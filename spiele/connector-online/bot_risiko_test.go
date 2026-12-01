package main

import (
	"math/rand"
	"testing"
	"time"
)

// risikoTestPartie lässt vier Bots eine ganze Partie spielen. Jeder Zug wird
// wie im Betrieb als Plan gerechnet und Schritt für Schritt angewandt.
func risikoTestPartie(t *testing.T, stufen, wesen []string, modus string) (*RisikoSpiel, int) {
	t.Helper()
	r := rand.New(rand.NewSource(11))
	n := len(stufen)
	ids := make([]string, n)
	namen := make([]string, n)
	bots := make([]bool, n)
	for k := 0; k < n; k++ {
		ids[k] = botID(k + 1)
		namen[k] = testBotName(k + 1)
		bots[k] = true
	}
	g := risikoNeuesSpiel(RisikoEinstellung{Modus: modus, Anzahl: n, IDs: ids, Namen: namen,
		Bots: bots, Stufen: stufen, Wesen: wesen}, r)

	schritte := 0
	for g.Status == risikoStatusAktiv && schritte < 60000 {
		k := g.AmZug
		plan := risikoBotPlanen(g, k, r)
		if len(plan) == 0 {
			t.Fatalf("%s: Bot hat keinen Plan (Phase %s, Vorrat %d)", g.Spieler[k].Name, g.Phase, g.Pool)
		}
		for len(plan) > 0 {
			if g.Status != risikoStatusAktiv || g.AmZug != k {
				break
			}
			aktion := plan[0]
			plan = plan[1:]
			if err := risikoAktionAusfuehren(g, k, aktion, r); err != nil {
				// Die echten Würfel können anders fallen als im Plan; dann wird
				// aus dem echten Stand neu geplant.
				plan = risikoBotPlanen(g, k, r)
				if len(plan) == 0 {
					t.Fatalf("%s: kein neuer Plan nach %v", g.Spieler[k].Name, err)
				}
				if wieder := risikoAktionAusfuehren(g, k, plan[0], r); wieder != nil {
					t.Fatalf("%s: %s scheiterte zweimal: %v", g.Spieler[k].Name, plan[0].Art, wieder)
				}
				plan = plan[1:]
			}
			schritte++
		}
	}
	return g, schritte
}

func TestRisikoBotPartienAlleStufen(t *testing.T) {
	stufen := []string{"leicht", "mittel", "schwer", "experte"}
	wesen := []string{"aggressiv", "defensiv", "expansion", "kontinent"}
	start := time.Now()
	g, schritte := risikoTestPartie(t, stufen, wesen, "welt")
	if g.Status != risikoStatusBeendet {
		t.Fatalf("Partie endete nicht (%d Schritte, Runde %d, %d Gebiete)",
			schritte, g.Runde, len(g.Gebiete))
	}
	if g.Sieger < 0 || g.Sieger >= len(g.Spieler) {
		t.Fatalf("kein Sieger: %d", g.Sieger)
	}
	if g.SiegGrund == "" {
		t.Fatal("Sieg ohne Grund")
	}
	t.Logf("%d Schritte, Runde %d, Sieger %s (%s), %v", schritte, g.Runde,
		g.Spieler[g.Sieger].Name, g.SiegGrund, time.Since(start).Round(time.Millisecond))
}

func TestRisikoBotPartienAlleWesen(t *testing.T) {
	for _, wes := range risikoBotWesenListe {
		stufen := []string{"mittel", "schwer", "experte", "mittel"}
		wesen := []string{wes, wes, "ausgewogen", "taktiker"}
		start := time.Now()
		g, schritte := risikoTestPartie(t, stufen, wesen, "welt")
		if g.Status != risikoStatusBeendet {
			t.Fatalf("%s: Partie endete nicht (%d Schritte)", wes, schritte)
		}
		t.Logf("%s: %d Schritte, Runde %d, %v", wes, schritte, g.Runde,
			time.Since(start).Round(time.Millisecond))
	}
}

func TestRisikoBotPartienVarianten(t *testing.T) {
	for _, modus := range []string{"schnell", "kontinent", "mission", "hauptstadt", "team"} {
		stufen := []string{"schwer", "mittel", "experte", "schwer"}
		wesen := []string{"kontinent", "taktiker", "aggressiv", "defensiv"}
		start := time.Now()
		g, schritte := risikoTestPartie(t, stufen, wesen, modus)
		if g.Status != risikoStatusBeendet {
			t.Fatalf("%s: Partie endete nicht (%d Schritte)", modus, schritte)
		}
		t.Logf("%s: %d Schritte, Runde %d, Sieger %d (%s), %v", modus, schritte, g.Runde,
			g.Sieger, g.SiegGrund, time.Since(start).Round(time.Millisecond))
	}
}

func TestRisikoBotPlantNurErlaubtes(t *testing.T) {
	g, r := risikoTestSpiel(t, 3, "welt")
	// Bots planen ihre Züge, ohne den echten Stand anzufassen.
	vorher := g.Version
	plan := risikoBotPlanen(g, 0, r)
	if len(plan) == 0 {
		t.Fatal("leerer Plan")
	}
	if g.Version != vorher {
		t.Fatal("Planen hat den echten Stand verändert")
	}
	for _, a := range plan {
		if a.Art == "setzen" && g.Gebiete[a.Gebiet].Besitzer != 0 {
			t.Fatalf("Plan setzt in fremdes Gebiet %s", a.Gebiet)
		}
	}
}

func TestRisikoBotNamenAusDemPool(t *testing.T) {
	alt := risikoStaendeOrdner
	risikoStaendeOrdner = t.TempDir()
	defer func() { risikoStaendeOrdner = alt }()

	room := &Room{Code: "TG-NAMEN", Players: map[string]Player{}, Messages: []Message{},
		Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}, botNamen: map[string]string{}}
	lobby := risikoNeueLobby("mensch", "Anna", 4)
	room.Risiko = lobby
	namen := map[string]bool{}
	for i := 0; i < 3; i++ {
		n := 1
		for _, sp := range lobby.Spieler {
			if sp.Bot {
				n++
			}
		}
		name := room.botName(n)
		if namen[name] {
			t.Fatalf("Name %s doppelt", name)
		}
		namen[name] = true
		lobby.Spieler = append(lobby.Spieler, RisikoSpieler{ID: botID(n), Name: name, Bot: true, Bereit: true})
	}
	if len(namen) != 3 {
		t.Fatal("nicht alle Bots haben Namen")
	}
}

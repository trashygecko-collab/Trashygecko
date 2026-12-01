//go:build connector_uncommitted

// Diese Tests setzen die noch nicht committeten Spieländerungen aus D voraus.
// Nach deren Übernahme: go test -tags connector_uncommitted ./...

package main

import (
	"fmt"
	"math/rand"
	"net/http"
	"strconv"
	"testing"
	"time"
)

/* Tests für den Bot in „Schiffe versenken“ (Ship Captain Crew).

   Der Test-Mensch spielt ohne Ladungs-Nachbesserung: er sucht Schiff,
   Kapitän und Maat und nimmt die Ladung, wie sie liegt. So lässt sich messen,
   was das Nachwürfeln der höheren Stufen bringt. */

// shipcrewTestZufall hält die Würfelfolge einer Testpartie fest.
var shipcrewTestZufall = rand.New(rand.NewSource(1))

func shipcrewTestTisch(t *testing.T, stufe string, runden int) *Room {
	t.Helper()
	shipcrewTestZufall = rand.New(rand.NewSource(1))
	room := &Room{
		Code:     "SC-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	game := &ShipCrewGame{
		ID: "SC-BOT", HostID: "mensch", Status: "invited", Runde: 1, Runden: runden,
		BotID: botID(1), Bots: []string{botID(1)}, BotStufe: stufe,
	}
	game.Players = append(game.Players, scNewPlayer("mensch", "Mensch", 0))
	game.Players = append(game.Players, scNewPlayer(botID(1), testBotName(1), 1))
	for i := range game.Players {
		game.Players[i].Ready = true
	}
	room.ShipCrew = game
	if status, meldung := shipcrewAktion(room, "mensch", "start", 0); meldung != "" {
		t.Fatalf("Start klappt nicht (%d): %s", status, meldung)
	}
	return room
}

// shipcrewTestWurf würfelt wie der Handler, aber mit fester Folge. Der dritte
// Wurf beendet den Zug wie in shipcrewAktion.
func shipcrewTestWurf(g *ShipCrewGame, seat int) {
	n := scWuerfel - len(g.Players[seat].Halten)
	if n < 1 {
		n = 1
	}
	augen := make([]int, n)
	for i := range augen {
		augen[i] = shipcrewTestZufall.Intn(6) + 1
	}
	scWurfMit(g, seat, augen)
	if g.Players[seat].Wuerfe >= scWuerfe {
		scZugBeenden(g, seat)
	}
}

// shipcrewTestBotSchritt übernimmt nur den Wurf vom Bot; Sichern und
// Bestätigen laufen weiter durch die echte Aktion.
func shipcrewTestBotSchritt(room *Room) bool {
	g := room.ShipCrew
	aktion, _, ok := shipcrewBotAuftrag(g)
	if !ok {
		return false
	}
	if aktion == "wurf" {
		shipcrewTestWurf(g, shipcrewBotSitz(g))
		return true
	}
	return shipcrewBotSchritt(room)
}

// shipcrewTestMenschZug: Spezialwürfel sichern, sonst würfeln, am Ende
// bestätigen – ohne die Ladung nachzubessern.
func shipcrewTestMenschZug(room *Room) bool {
	g := room.ShipCrew
	if g.Status != "active" || g.Current != 0 || g.Players[0].Fertig {
		return false
	}
	p := &g.Players[0]
	if len(p.Wuerfel) == 0 {
		if p.Wuerfe >= scWuerfe {
			_, meldung := shipcrewAktion(room, "mensch", "bestaetigen", 0)
			return meldung == ""
		}
		shipcrewTestWurf(g, 0)
		return true
	}
	if erwartet := scErwartet(p); erwartet != 0 {
		for i, a := range p.Wuerfel {
			if a == erwartet {
				_, meldung := shipcrewAktion(room, "mensch", "sichern", i)
				return meldung == ""
			}
		}
		if p.Wuerfe < scWuerfe {
			shipcrewTestWurf(g, 0)
			return true
		}
		_, meldung := shipcrewAktion(room, "mensch", "bestaetigen", 0)
		return meldung == ""
	}
	// Alle drei Spezialwürfel liegen: Ladung nehmen, wie sie ist.
	_, meldung := shipcrewAktion(room, "mensch", "bestaetigen", 0)
	return meldung == ""
}

// shipcrewTestPartie spielt bis zum Ende und prüft die Regeln.
func shipcrewTestPartie(t *testing.T, room *Room, ladungen *[]int) {
	t.Helper()
	g := room.ShipCrew
	for schritt := 0; schritt < 4000 && g.Status != "finished"; schritt++ {
		if aktion, index, ok := shipcrewBotAuftrag(g); ok {
			if !shipcrewTestBotSchritt(room) {
				t.Fatalf("%s: Bot-Aktion %q (%d) abgelehnt: %s",
					g.BotStufe, aktion, index, shipcrewTestLage(g))
			}
			continue
		}
		if shipcrewTestMenschZug(room) {
			continue
		}
		if g.Status == "runde" {
			// Die Rundenübersicht gehört dem Menschen. Vor dem Weiterklicken
			// die Ladung dieser Runde einsammeln – danach ist sie weg.
			if ladungen != nil && g.Letzte != nil {
				for _, e := range g.Letzte.Ergebnisse {
					if e.ID == botID(1) {
						*ladungen = append(*ladungen, e.Wert)
					}
				}
			}
			if _, meldung := shipcrewAktion(room, "mensch", "weiter", 0); meldung != "" {
				t.Fatalf("%s: weiter abgelehnt: %s", g.BotStufe, meldung)
			}
			continue
		}
		t.Fatalf("%s: Tisch hängt: %s", g.BotStufe, shipcrewTestLage(g))
	}
	if g.Status != "finished" {
		t.Fatalf("%s: Partie nicht zu Ende (Status %q)", g.BotStufe, g.Status)
	}
}

// shipcrewTestLage beschreibt den Tisch für Fehlermeldungen.
func shipcrewTestLage(g *ShipCrewGame) string {
	lage := fmt.Sprintf("Status %q Runde %d/%d Zug %d Wer %q | ",
		g.Status, g.Runde, g.Runden, g.Current, g.Wer)
	for i, p := range g.Players {
		lage += fmt.Sprintf("%d:%s fertig=%v wuerfe=%d halten=%v wuerfel=%v wert=%d | ",
			i, p.ID, p.Fertig, p.Wuerfe, p.Halten, p.Wuerfel, p.Wert)
	}
	return lage
}

// TestBotShipcrewRegeln prüft die Regeln an echten Zügen: gesichert wird nur
// der Würfel, der gerade dran ist, und die Ladung ist die Summe der zwei
// übrigen Würfel.
func TestBotShipcrewRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		// Leicht gibt früh auf und sichert deshalb seltener – mehr Runden,
		// damit der Regeltest trotzdem genug echte Sicherungen sieht.
		runden := 5
		if botStufe(stufe) == botLeicht {
			runden = 12
		}
		room := shipcrewTestTisch(t, stufe, runden)
		g := room.ShipCrew
		gesichert := 0
		for schritt := 0; schritt < 4000 && g.Status != "finished"; schritt++ {
			if aktion, index, ok := shipcrewBotAuftrag(g); ok {
				if aktion == "sichern" {
					p := &g.Players[1]
					wunsch := scErwartet(p)
					if wunsch == 0 || p.Wuerfel[index] != wunsch {
						t.Fatalf("%s: sichert %d statt %d", stufe, p.Wuerfel[index], wunsch)
					}
					gesichert++
				}
				if !shipcrewTestBotSchritt(room) {
					t.Fatalf("%s: Bot-Aktion abgelehnt: %s", stufe, shipcrewTestLage(g))
				}
				continue
			}
			if shipcrewTestMenschZug(room) {
				continue
			}
			if g.Status == "runde" {
				shipcrewAktion(room, "mensch", "weiter", 0)
				continue
			}
			t.Fatalf("%s: Tisch hängt: %s", stufe, shipcrewTestLage(g))
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie nicht zu Ende", stufe)
		}
		// Leicht gibt früh auf, mittel und schwer sichern dagegen fast in jeder Runde.
		mindestens := 3
		if botStufe(stufe) == botLeicht {
			mindestens = 2
		}
		if gesichert < mindestens {
			t.Fatalf("%s: nur %d Sicherungen in %d Runden", stufe, gesichert, runden)
		}
		// Jede Runde ist entweder vollständig (drei Spezialwürfel) oder 0.
		for _, e := range g.Letzte.Ergebnisse {
			if e.Wert > 0 && len(e.Halten) != 3 {
				t.Fatalf("%s: Ladung %d ohne drei Spezialwürfel", stufe, e.Wert)
			}
			if e.Wert > 12 {
				t.Fatalf("%s: Ladung %d ist zu hoch (zwei Würfel, höchstens 12)", stufe, e.Wert)
			}
		}
		teile := []string{}
		for _, e := range g.Letzte.Ergebnisse {
			teile = append(teile, e.Name+": "+strconv.Itoa(e.Wert))
		}
		t.Logf("%s: 5 Runden, %d Sicherungen, letzte Runde: %v", stufe, gesichert, teile)
	}
}

// TestBotShipcrewStufenUnterscheidenSich: Wer die Ladung nachwürfelt, hat im
// Schnitt mehr Ladung als einer, der sie einfach nimmt.
func TestBotShipcrewStufenUnterscheidenSich(t *testing.T) {
	ladung := map[string]int{}
	runden := map[string]int{}
	siege := map[string]int{}
	const partien = 40
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for lauf := 0; lauf < partien; lauf++ {
			room := shipcrewTestTisch(t, stufe, 3)
			werte := []int{}
			shipcrewTestPartie(t, room, &werte)
			for _, w := range werte {
				ladung[stufe] += w
				runden[stufe]++
			}
			for _, p := range room.ShipCrew.Players {
				if p.ID == botID(1) {
					siege[stufe] += p.Siege
				}
			}
		}
		t.Logf("%s: Ø Ladung %.2f je Runde, %d Rundensiege in %d Partien",
			stufe, float64(ladung[stufe])/float64(runden[stufe]), siege[stufe], partien)
	}
	// Mittel und schwer bessern die Ladung nach, leicht nicht. Die Rundensiege
	// streuen zu stark, um daraus eine harte Grenze zu machen.
	for _, stufe := range []string{botMittel, botSchwer} {
		if ladung[stufe] <= ladung[botLeicht] {
			t.Fatalf("%s hat nicht mehr Ladung als leicht (%d vs %d)",
				stufe, ladung[stufe], ladung[botLeicht])
		}
	}
}

// TestBotShipcrewUeberDieRoute startet eine Partie über die Route und wartet,
// bis der Bot gewürfelt hat.
func TestBotShipcrewUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "shipcrew", 1)
	ziel := "/api/shipcrew?room=" + code
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].ShipCrew
	mu.Unlock()
	if game == nil || len(game.Bots) != 1 || game.BotStufe != botSchwer {
		t.Fatalf("Bot sitzt nicht am Tisch (%v)", game)
	}
	if game.Status != "active" {
		t.Fatalf("Start falsch: Status %q", game.Status)
	}
	// Der Mensch beginnt: würfeln und bestätigen.
	mpRuf(t, http.MethodPost, ziel+"&action=wurf", map[string]any{"id": ids[0]})
	mpRuf(t, http.MethodPost, ziel+"&action=bestaetigen", map[string]any{"id": ids[0]})
	gewuerfelt := false
	for i := 0; i < 10 && !gewuerfelt; i++ {
		time.Sleep(700 * time.Millisecond)
		mpStand(t, "shipcrew", code, ids[0])
		mu.Lock()
		g := rooms[code].ShipCrew
		if g != nil && g.Players[1].Wuerfe > 0 {
			gewuerfelt = true
		}
		mu.Unlock()
	}
	if !gewuerfelt {
		t.Fatal("der Bot hat nach dem menschlichen Zug nicht gewürfelt")
	}
	t.Log("Bot würfelt nach der Denkpause über die Route")
}

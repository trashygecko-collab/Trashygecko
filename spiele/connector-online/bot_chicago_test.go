package main

import (
	"fmt"
	"net/http"
	"testing"
	"time"
)

// chicagoTestLage beschreibt den Tisch für Fehlermeldungen.
func chicagoTestLage(g *ChicagoGame) string {
	lage := fmt.Sprintf("Status %q Phase %d Runde %d Zug %d Wurfzahl %d Wer %q Wuerfel %v | ",
		g.Status, g.Phase, g.Runde, g.Current, g.Wurfzahl, g.Wer, g.Wuerfel)
	for i, p := range g.Players {
		lage += fmt.Sprintf("%d:%s raus=%v fertig=%v wuerfe=%d halten=%v wert=%d deckel=%d | ",
			i, p.ID, p.Raus, p.Fertig, p.Wuerfe, p.Halten, p.Wert, p.Deckel)
	}
	return lage
}

/* Tests für den Chicago-Bot.

   Der Bot entscheidet, welche Würfel er liegen lässt. Der Test-Mensch hält
   alles, was er sieht – so kommt jede Partie zu Ende, ohne dass die
   menschliche Seite etwas klug spielt. */

func chicagoTestTisch(t *testing.T, stufe string) *Room {
	t.Helper()
	room := &Room{
		Code:     "CH-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	game := &ChicagoGame{
		ID: "CH-BOT", HostID: "mensch", Status: "invited", Phase: 1, Runde: 1,
		BotID: botID(1), Bots: []string{botID(1)}, BotStufe: stufe,
	}
	game.Players = append(game.Players, chNewPlayer("mensch", "Mensch", 0))
	game.Players = append(game.Players, chNewPlayer(botID(1), testBotName(1), 1))
	for i := range game.Players {
		game.Players[i].Ready = true
	}
	game.FilzeMax = len(game.Players) + 1
	room.Chicago = game
	if status, meldung := chicagoAktion(room, "mensch", "start", nil); meldung != "" {
		t.Fatalf("Start klappt nicht (%d): %s", status, meldung)
	}
	return room
}

// chicagoTestMenschZug: würfeln, und alles liegen lassen, was da ist.
func chicagoTestMenschZug(room *Room) bool {
	g := room.Chicago
	if g.Status != "active" || g.Current != 0 || g.Players[0].Fertig {
		return false
	}
	// Der Test-Mensch behält nichts und würfelt seine drei Würfe aus – damit
	// bestimmt er drei Würfe je Runde, und der Bot muss selbst entscheiden.
	if _, meldung := chicagoAktion(room, "mensch", "wurf", nil); meldung != "" {
		return false
	}
	return true
}

// chicagoTestPartie spielt bis zum Ende und prüft unterwegs die Regeln.
func chicagoTestPartie(t *testing.T, room *Room) {
	t.Helper()
	g := room.Chicago
	for schritt := 0; schritt < 4000 && g.Status != "finished"; schritt++ {
		// Filze: die Summe der Deckel ist immer die Zahl der verteilten Filze.
		summe := 0
		for _, p := range g.Players {
			if p.Deckel < 0 {
				t.Fatalf("%s: negativer Filz bei %s", g.BotStufe, p.Name)
			}
			summe += p.Deckel
		}
		if summe != g.Filze {
			t.Fatalf("%s: %d Filze bei den Spielern, %d verteilt", g.BotStufe, summe, g.Filze)
		}
		if aktion, _, ok := chicagoBotAuftrag(g); ok {
			if aktion == "halten" {
				sitz := chicagoBotSitz(g)
				vorher := len(g.Players[sitz].Halten)
				if !chicagoBotSchritt(room) {
					t.Fatalf("%s: halten wurde abgelehnt", g.BotStufe)
				}
				if len(g.Players[sitz].Halten) <= vorher {
					t.Fatalf("%s: Bot hat nichts behalten", g.BotStufe)
				}
			} else if !chicagoBotSchritt(room) {
				t.Fatalf("%s: Bot-Aktion %q wurde abgelehnt", g.BotStufe, aktion)
			}
			continue
		}
		if chicagoTestMenschZug(room) {
			continue
		}
		if g.Status == "runde" {
			if _, meldung := chicagoAktion(room, "mensch", "weiter", nil); meldung != "" {
				t.Fatalf("%s: weiter abgelehnt: %s", g.BotStufe, meldung)
			}
			continue
		}
		t.Fatalf("%s: Tisch hängt: %s", g.BotStufe, chicagoTestLage(g))
	}
	if g.Status != "finished" {
		t.Fatalf("%s: Partie nicht zu Ende (Status %q, Phase %d)", g.BotStufe, g.Status, g.Phase)
	}
	// In seltenen Fällen nimmt ein Chic in Phase 2 alle Filze vom Tisch –
	// dann endet die Partie ohne Verlierer.
	if g.Verlierer == "" && g.Filze != 0 {
		t.Fatalf("%s: Partie zu Ende, aber kein Verlierer (%d Filze)", g.BotStufe, g.Filze)
	}
}

// TestBotChicagoRegeln spielt je Stufe mehrere ganze Partien.
func TestBotChicagoRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for lauf := 0; lauf < 3; lauf++ {
			room := chicagoTestTisch(t, stufe)
			chicagoTestPartie(t, room)
		}
		t.Logf("%s: 3 Partien durchgespielt", stufe)
	}
}

// TestBotChicagoBehaeltNurWertvolles prüft die Behaltensregel je Stufe an
// echten Zügen: leicht nimmt alles, mittel 1/5/6, schwer nur 1 und 6.
func TestBotChicagoBehaeltNurWertvolles(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		room := chicagoTestTisch(t, stufe)
		g := room.Chicago
		gesehen := 0
		for schritt := 0; schritt < 4000 && g.Status != "finished"; schritt++ {
			if _, _, ok := chicagoBotAuftrag(g); ok {
				// Vor dem Behalten prüfen, ob der Bot nur erlaubte Würfel nimmt.
				if len(g.Wuerfel) > 0 && g.Current == chicagoBotSitz(g) && !g.Players[1].Fertig {
					aktion, indizes, _ := chicagoBotAuftrag(g)
					if aktion == "halten" {
						for _, i := range indizes {
							if !chicagoBotBehalten(stufe, g.Wuerfel[i]) {
								t.Fatalf("%s: hält %d, das ist für die Stufe nicht wertvoll",
									stufe, g.Wuerfel[i])
							}
							gesehen++
						}
					}
				}
				if !chicagoBotSchritt(room) {
					t.Fatalf("%s: Bot-Aktion abgelehnt", stufe)
				}
				continue
			}
			if chicagoTestMenschZug(room) {
				continue
			}
			if g.Status == "runde" {
				chicagoAktion(room, "mensch", "weiter", nil)
				continue
			}
			t.Fatalf("%s: Tisch hängt: %s", stufe, chicagoTestLage(g))
		}
		if g.Status != "finished" {
			t.Fatalf("%s: Partie nicht zu Ende", stufe)
		}
		if gesehen == 0 {
			t.Fatalf("%s: der Bot hat nie Würfel behalten", stufe)
		}
		t.Logf("%s: %d behaltene Würfel geprüft", stufe, gesehen)
	}
}

// TestBotChicagoStufenUnterscheidenSich: Wer nur 1 und 6 behält, sollte
// seltener Verlierer sein als einer, der alles behält.
func TestBotChicagoStufenUnterscheidenSich(t *testing.T) {
	verloren := map[string]int{}
	punkte := map[string]int{}
	runden := map[string]int{}
	const partien = 40
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for lauf := 0; lauf < partien; lauf++ {
			room := chicagoTestTisch(t, stufe)
			chicagoTestPartie(t, room)
			g := room.Chicago
			if g.Verlierer != "" && g.Verlierer == g.Players[1].Name {
				verloren[stufe]++
			}
			// Durchschnittlicher Wert der Bot-Züge in Phase 1.
			if g.Letzte != nil {
				for _, e := range g.Letzte.Ergebnisse {
					if e.ID == botID(1) {
						punkte[stufe] += e.Wert
						runden[stufe]++
					}
				}
			}
		}
		schnitt := 0.0
		if runden[stufe] > 0 {
			schnitt = float64(punkte[stufe]) / float64(runden[stufe])
		}
		t.Logf("%s: %d von %d Partien verloren, Ø %.1f Punkte in der letzten Runde",
			stufe, verloren[stufe], partien, schnitt)
	}
	if verloren[botSchwer] >= verloren[botLeicht] {
		t.Fatalf("schwer verliert nicht seltener als leicht (%d vs %d von %d)",
			verloren[botSchwer], verloren[botLeicht], partien)
	}
}

// TestBotChicagoUeberDieRoute startet eine Partie über die Route und wartet,
// bis der Bot gewürfelt hat.
func TestBotChicagoUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "chicago", 1)
	ziel := "/api/chicago?room=" + code
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Chicago
	mu.Unlock()
	if game == nil || len(game.Bots) != 1 || game.BotStufe != botSchwer {
		t.Fatalf("Bot sitzt nicht am Tisch (%v)", game)
	}
	if game.Status != "active" || game.Phase != 1 {
		t.Fatalf("Start falsch: Status %q, Phase %d", game.Status, game.Phase)
	}
	// Der Mensch legt vor: würfeln, Würfel liegen lassen, ansagen.
	mpRuf(t, http.MethodPost, ziel+"&action=wurf", map[string]any{"id": ids[0]})
	mpRuf(t, http.MethodPost, ziel+"&action=halten", map[string]any{"id": ids[0], "indizes": []int{0, 1, 2}})
	gewuerfelt := false
	for i := 0; i < 10 && !gewuerfelt; i++ {
		time.Sleep(700 * time.Millisecond)
		mpStand(t, "chicago", code, ids[0])
		mu.Lock()
		g := rooms[code].Chicago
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

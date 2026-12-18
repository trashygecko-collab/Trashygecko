package main

// Regelvarianten UNO: Original bleibt unverändert, Heimspielerregeln stapeln
// +2/+4, sammeln Strafkarten und lassen den Spieler danach weiterspielen.
// Bot und Connector werden getrennt für beide Varianten geprüft.

import (
	"encoding/json"
	"net/http"
	"testing"
	"time"
)

func unoRegelSpiel(regel string, n int) *UnoGame {
	g := &UnoGame{
		ID: "R1", HostID: "a", Status: "active", Phase: "playing",
		Direction: 1, PendingUno: -1, Ziel: 500, Regel: regel, HandKarten: 7,
	}
	namen := []string{"Anna", "Bert", "Cara", "Dora"}
	ids := []string{"a", "b", "c", "d"}
	for i := 0; i < n; i++ {
		g.Players = append(g.Players, &UnoPlayer{ID: ids[i], Name: namen[i]})
	}
	return g
}

func unoRegelDeck(n int) []UnoCard {
	deck := make([]UnoCard, n)
	for i := range deck {
		deck[i] = UnoCard{Color: "green", Value: "1"}
	}
	return deck
}

func TestUnoOriginalKeineStapel(t *testing.T) {
	g := unoRegelSpiel(unoRegelOriginal, 3)
	top := UnoCard{Color: "red", Value: "5"}
	g.Discard = []UnoCard{top}
	g.Top = &top
	g.ActiveColor = "red"
	g.Players[0].Hand = []UnoCard{{Color: "red", Value: "draw2"}, {Color: "blue", Value: "9"}}
	g.Players[1].Hand = []UnoCard{{Color: "blue", Value: "draw2"}, {Color: "green", Value: "8"}}
	g.Players[2].Hand = []UnoCard{{Color: "yellow", Value: "7"}}
	g.Deck = unoRegelDeck(6)

	if status, meldung := g.unoAktion(0, "play", 0, "", "Anna"); status != 0 {
		t.Fatalf("Original +2 legen: %d %s", status, meldung)
	}
	if len(g.Players[1].Hand) != 4 {
		t.Fatalf("Original: Bert muss zwei Karten ziehen, hat %d", len(g.Players[1].Hand))
	}
	if g.Current != 2 || g.StrafStapel != 0 || g.StrafTyp != "" {
		t.Fatalf("Original: nach +2 muss Cara am Zug sein, current=%d stapel=%d", g.Current, g.StrafStapel)
	}
	if status, _ := g.unoAktion(1, "strafziehen", 0, "", "Bert"); status == 0 {
		t.Fatal("Original: Strafkarten ziehen darf es nicht geben")
	}
	if status, _ := g.unoAktion(1, "play", 0, "", "Bert"); status == 0 {
		t.Fatal("Original: Bert darf nach +2 nicht stapeln")
	}

	// +4 bleibt im Original eine Anfechtung, kein Stapel.
	g = unoRegelSpiel(unoRegelOriginal, 3)
	top = UnoCard{Color: "red", Value: "5"}
	g.Discard = []UnoCard{top}
	g.Top = &top
	g.ActiveColor = "red"
	g.Players[0].Hand = []UnoCard{{Color: "wild", Value: "wild4"}, {Color: "blue", Value: "9"}}
	g.Players[1].Hand = []UnoCard{{Color: "wild", Value: "wild4"}, {Color: "green", Value: "8"}}
	g.Players[2].Hand = []UnoCard{{Color: "yellow", Value: "7"}}
	g.Deck = unoRegelDeck(8)
	if status, meldung := g.unoAktion(0, "play", 0, "", "Anna"); status != 0 {
		t.Fatalf("Original +4 legen: %d %s", status, meldung)
	}
	if status, meldung := g.unoAktion(0, "color", 0, "red", "Anna"); status != 0 {
		t.Fatalf("Original Farbe wählen: %d %s", status, meldung)
	}
	if g.Phase != "challenge" || g.Challenge == nil || g.Current != 1 || g.StrafStapel != 0 {
		t.Fatalf("Original +4 muss Anfechtung öffnen: phase=%s challenge=%v current=%d stapel=%d",
			g.Phase, g.Challenge, g.Current, g.StrafStapel)
	}
}

func TestUnoHeimPlus2Stapeln(t *testing.T) {
	g := unoRegelSpiel(unoRegelHeim, 3)
	top := UnoCard{Color: "red", Value: "5"}
	g.Discard = []UnoCard{top}
	g.Top = &top
	g.ActiveColor = "red"
	g.Players[0].Hand = []UnoCard{{Color: "red", Value: "draw2"}, {Color: "blue", Value: "3"}}
	g.Players[1].Hand = []UnoCard{{Color: "blue", Value: "draw2"}, {Color: "green", Value: "8"}}
	g.Players[2].Hand = []UnoCard{{Color: "blue", Value: "7"}, {Color: "yellow", Value: "9"}}
	g.Deck = unoRegelDeck(12)

	if status, meldung := g.unoAktion(0, "play", 0, "", "Anna"); status != 0 {
		t.Fatalf("Heim +2 legen: %d %s", status, meldung)
	}
	if g.Current != 1 || g.StrafStapel != 2 || g.StrafTyp != "draw2" || len(g.Players[1].Hand) != 2 {
		t.Fatalf("Heim +2: current=%d stapel=%d typ=%s BertHand=%d", g.Current, g.StrafStapel, g.StrafTyp, len(g.Players[1].Hand))
	}
	viewB := g.viewFor("b")
	if len(viewB.Playable) != 2 || !viewB.Playable[0] || viewB.Playable[1] {
		t.Fatalf("Heim +2: Bert darf nur +2 stapeln, playable=%v", viewB.Playable)
	}
	if status, _ := g.unoAktion(1, "draw", 0, "", "Bert"); status == 0 {
		t.Fatal("Heim +2: normale Ziehen-Aktion darf bei offenem Stapel nicht gehen")
	}
	if status, meldung := g.unoAktion(1, "play", 0, "", "Bert"); status != 0 {
		t.Fatalf("Heim +2 stapeln: %d %s", status, meldung)
	}
	if g.Current != 2 || g.StrafStapel != 4 || len(g.Players[2].Hand) != 2 {
		t.Fatalf("Heim +2 Stapel: current=%d stapel=%d CaraHand=%d", g.Current, g.StrafStapel, len(g.Players[2].Hand))
	}
	viewC := g.viewFor("c")
	if len(viewC.Playable) != 2 || viewC.Playable[0] || viewC.Playable[1] {
		t.Fatalf("Heim +2: Cara hat keine +2, playable=%v", viewC.Playable)
	}
	if status, meldung := g.unoAktion(2, "strafziehen", 0, "", "Cara"); status != 0 {
		t.Fatalf("Heim +2 Strafkarten ziehen: %d %s", status, meldung)
	}
	if g.Current != 2 || !g.StrafFrei || g.StrafStapel != 0 || len(g.Players[2].Hand) != 6 {
		t.Fatalf("Heim +2 nach Strafziehen: current=%d frei=%v stapel=%d hand=%d",
			g.Current, g.StrafFrei, g.StrafStapel, len(g.Players[2].Hand))
	}
	// Nach dem Strafziehen bleibt Cara am Zug und darf ihre blaue 7 legen.
	if status, meldung := g.unoAktion(2, "play", 0, "", "Cara"); status != 0 {
		t.Fatalf("Heim +2 nach Strafziehen weiterspielen: %d %s", status, meldung)
	}
	if g.Current != 0 || g.StrafFrei || len(g.Players[2].Hand) != 5 {
		t.Fatalf("Heim +2 nach Weiterspielen: current=%d frei=%v hand=%d", g.Current, g.StrafFrei, len(g.Players[2].Hand))
	}
}

func TestUnoHeimStrafkartenZiehenUndWeitergeben(t *testing.T) {
	g := unoRegelSpiel(unoRegelHeim, 3)
	top := UnoCard{Color: "red", Value: "5"}
	g.Discard = []UnoCard{top}
	g.Top = &top
	g.ActiveColor = "red"
	g.Players[0].Hand = []UnoCard{{Color: "red", Value: "draw2"}, {Color: "green", Value: "3"}}
	g.Players[1].Hand = []UnoCard{{Color: "yellow", Value: "8"}}
	g.Players[2].Hand = []UnoCard{{Color: "yellow", Value: "9"}}
	g.Deck = []UnoCard{
		{Color: "green", Value: "2"}, {Color: "green", Value: "3"},
		{Color: "green", Value: "4"}, {Color: "green", Value: "6"},
	}
	g.StrafStapel = 2
	g.StrafTyp = "draw2"
	g.Current = 1
	g.Players[1].Hand = []UnoCard{{Color: "yellow", Value: "8"}}

	viewB := g.viewFor("b")
	if viewB.Playable[0] {
		t.Fatal("ohne +2 darf keine andere Karte im Stapel als spielbar gelten")
	}
	if status, meldung := g.unoAktion(1, "strafziehen", 0, "", "Bert"); status != 0 {
		t.Fatalf("Strafkarten ziehen: %d %s", status, meldung)
	}
	// Gelbe 8 passt weder auf Rot noch auf +2; die gezogenen grünen Karten auch nicht.
	for i, ok := range g.viewFor("b").Playable {
		if ok {
			t.Fatalf("Bert darf nach dem Ziehen keine unpassende Karte legen (Index %d)", i)
		}
	}
	if status, meldung := g.unoAktion(1, "pass", 0, "", "Bert"); status != 0 {
		t.Fatalf("nach Strafziehen weitergeben: %d %s", status, meldung)
	}
	if g.Current != 2 || g.StrafFrei || g.Drawn != nil {
		t.Fatalf("nach Weitergeben: current=%d frei=%v drawn=%v", g.Current, g.StrafFrei, g.Drawn)
	}
}

func TestUnoHeimPlus4Stapeln(t *testing.T) {
	g := unoRegelSpiel(unoRegelHeim, 3)
	top := UnoCard{Color: "red", Value: "5"}
	g.Discard = []UnoCard{top}
	g.Top = &top
	g.ActiveColor = "red"
	g.Players[0].Hand = []UnoCard{{Color: "wild", Value: "wild4"}, {Color: "blue", Value: "3"}}
	g.Players[1].Hand = []UnoCard{{Color: "wild", Value: "wild4"}, {Color: "yellow", Value: "8"}}
	g.Players[2].Hand = []UnoCard{{Color: "blue", Value: "8"}, {Color: "yellow", Value: "9"}}
	g.Deck = unoRegelDeck(12)

	if status, meldung := g.unoAktion(0, "play", 0, "", "Anna"); status != 0 {
		t.Fatalf("Heim +4 legen: %d %s", status, meldung)
	}
	if g.Phase != "chooseColor" {
		t.Fatalf("Heim +4 muss erst Farbe wählen: phase=%s", g.Phase)
	}
	if status, meldung := g.unoAktion(0, "color", 0, "red", "Anna"); status != 0 {
		t.Fatalf("Heim +4 Farbe wählen: %d %s", status, meldung)
	}
	if g.Phase != "playing" || g.Challenge != nil || g.Current != 1 || g.StrafStapel != 4 || g.StrafTyp != "wild4" {
		t.Fatalf("Heim +4: phase=%s challenge=%v current=%d stapel=%d typ=%s",
			g.Phase, g.Challenge, g.Current, g.StrafStapel, g.StrafTyp)
	}
	viewB := g.viewFor("b")
	if len(viewB.Playable) != 2 || !viewB.Playable[0] || viewB.Playable[1] {
		t.Fatalf("Heim +4: Bert darf nur +4 stapeln, playable=%v", viewB.Playable)
	}
	if status, _ := g.unoAktion(1, "accept4", 0, "", "Bert"); status == 0 {
		t.Fatal("Heim +4: accept4 darf im Stapelmodus nicht gehen")
	}
	if status, meldung := g.unoAktion(1, "play", 0, "", "Bert"); status != 0 {
		t.Fatalf("Heim +4 stapeln: %d %s", status, meldung)
	}
	if status, meldung := g.unoAktion(1, "color", 0, "blue", "Bert"); status != 0 {
		t.Fatalf("Heim +4 zweite Farbe: %d %s", status, meldung)
	}
	if g.Current != 2 || g.StrafStapel != 8 || g.StrafTyp != "wild4" {
		t.Fatalf("Heim +4 Stapel: current=%d stapel=%d typ=%s", g.Current, g.StrafStapel, g.StrafTyp)
	}
	if status, meldung := g.unoAktion(2, "strafziehen", 0, "", "Cara"); status != 0 {
		t.Fatalf("Heim +4 Strafkarten ziehen: %d %s", status, meldung)
	}
	if g.Current != 2 || !g.StrafFrei || g.StrafStapel != 0 || len(g.Players[2].Hand) != 10 {
		t.Fatalf("Heim +4 nach Strafziehen: current=%d frei=%v stapel=%d hand=%d",
			g.Current, g.StrafFrei, g.StrafStapel, len(g.Players[2].Hand))
	}
	// Danach mit passender Karte weiterspielen (blaue 8 passt auf Blau).
	if status, meldung := g.unoAktion(2, "play", 0, "", "Cara"); status != 0 {
		t.Fatalf("Heim +4 nach Strafziehen weiterspielen: %d %s", status, meldung)
	}
	if g.Current != 0 || g.StrafFrei || len(g.Players[2].Hand) != 9 {
		t.Fatalf("Heim +4 nach Weiterspielen: current=%d frei=%v hand=%d", g.Current, g.StrafFrei, len(g.Players[2].Hand))
	}
}

func TestUnoHeimMehrereStrafkartenHintereinander(t *testing.T) {
	g := unoRegelSpiel(unoRegelHeim, 4)
	top := UnoCard{Color: "red", Value: "5"}
	g.Discard = []UnoCard{top}
	g.Top = &top
	g.ActiveColor = "red"
	g.Players[0].Hand = []UnoCard{{Color: "red", Value: "draw2"}, {Color: "green", Value: "3"}}
	g.Players[1].Hand = []UnoCard{{Color: "blue", Value: "draw2"}, {Color: "green", Value: "4"}}
	g.Players[2].Hand = []UnoCard{{Color: "yellow", Value: "draw2"}, {Color: "green", Value: "5"}}
	g.Players[3].Hand = []UnoCard{{Color: "green", Value: "draw2"}, {Color: "green", Value: "6"}}
	g.Deck = unoRegelDeck(12)

	for sitz := 0; sitz < 4; sitz++ {
		if status, meldung := g.unoAktion(sitz, "play", 0, "", g.Players[sitz].Name); status != 0 {
			t.Fatalf("Stapel %d: %d %s", sitz, status, meldung)
		}
		if g.StrafStapel != (sitz+1)*2 || g.Current != (sitz+1)%4 {
			t.Fatalf("nach Zug %d: current=%d stapel=%d", sitz, g.Current, g.StrafStapel)
		}
	}
	// Anna ist wieder am Zug, hat keine +2 mehr und zieht alle 8 Strafkarten.
	if status, meldung := g.unoAktion(0, "strafziehen", 0, "", "Anna"); status != 0 {
		t.Fatalf("8 Strafkarten ziehen: %d %s", status, meldung)
	}
	if g.Current != 0 || !g.StrafFrei || g.StrafStapel != 0 || len(g.Players[0].Hand) != 9 {
		t.Fatalf("nach 8 Strafkarten: current=%d frei=%v stapel=%d hand=%d",
			g.Current, g.StrafFrei, g.StrafStapel, len(g.Players[0].Hand))
	}
	if status, meldung := g.unoAktion(0, "pass", 0, "", "Anna"); status != 0 {
		t.Fatalf("nach 8 Strafkarten weitergeben: %d %s", status, meldung)
	}
	if g.Current != 1 || g.StrafFrei {
		t.Fatalf("Reihenfolge nach Weitergeben: current=%d frei=%v", g.Current, g.StrafFrei)
	}
	// Die anderen drei haben nichts gezogen.
	for i := 1; i < 4; i++ {
		if len(g.Players[i].Hand) != 1 {
			t.Fatalf("Spieler %d hat %d Karten statt 1", i, len(g.Players[i].Hand))
		}
	}
}

func TestUnoBotHeimStapeltUndZieht(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := unoRegelSpiel(unoRegelHeim, 2)
		g.BotID = botID(1)
		g.BotStufe = stufe
		g.Players[0].ID, g.Players[0].Name = "anna", "Anna"
		g.Players[1].ID, g.Players[1].Name = botID(1), testBotName(1)
		top := UnoCard{Color: "red", Value: "draw2"}
		g.Discard = []UnoCard{top}
		g.Top = &top
		g.ActiveColor = "red"
		g.Current = 1
		g.StrafStapel = 2
		g.StrafTyp = "draw2"
		g.Players[0].Hand = []UnoCard{{Color: "yellow", Value: "7"}}
		g.Players[1].Hand = []UnoCard{{Color: "blue", Value: "draw2"}, {Color: "green", Value: "9"}}
		g.Deck = unoRegelDeck(16)

		if !unoBotSchritt(g, 1) {
			t.Fatalf("%s: Bot muss +2 stapeln", stufe)
		}
		if g.StrafStapel != 4 || g.Current != 0 || len(g.Players[1].Hand) != 1 {
			t.Fatalf("%s: nach Stapeln current=%d stapel=%d hand=%d", stufe, g.Current, g.StrafStapel, len(g.Players[1].Hand))
		}

		g.Current = 1
		g.ActiveColor = "blue"
		top = UnoCard{Color: "yellow", Value: "draw2"}
		g.Discard = []UnoCard{top}
		g.Top = &top
		g.StrafStapel = 4
		g.StrafTyp = "draw2"
		g.StrafFrei = false
		g.PendingUno = -1
		g.Players[1].Hand = []UnoCard{{Color: "blue", Value: "7"}, {Color: "green", Value: "9"}}
		if !unoBotSchritt(g, 1) {
			t.Fatalf("%s: Bot muss ohne +2 die Strafkarten ziehen", stufe)
		}
		if !g.StrafFrei || g.Current != 1 || g.StrafStapel != 0 || len(g.Players[1].Hand) != 6 {
			t.Fatalf("%s: nach Strafziehen current=%d frei=%v stapel=%d hand=%d",
				stufe, g.Current, g.StrafFrei, g.StrafStapel, len(g.Players[1].Hand))
		}
		if !unoBotSchritt(g, 1) {
			t.Fatalf("%s: Bot muss nach dem Ziehen weiterspielen", stufe)
		}
		if g.Current != 0 || g.StrafFrei || len(g.Players[1].Hand) != 5 || g.Top == nil || g.Top.Color != "blue" || g.Top.Value != "7" {
			t.Fatalf("%s: nach Weiterspielen current=%d frei=%v top=%v hand=%v", stufe, g.Current, g.StrafFrei, g.Top, g.Players[1].Hand)
		}
	}
}

// unoHeimTestMensch spielt wie ein Mensch mit Heimspielerregeln.
func unoHeimTestMensch(g *UnoGame) bool {
	sitz := 0
	hand := g.Players[sitz].Hand
	if g.PendingUno == sitz {
		return unoTestTu(g, sitz, "uno", 0, "")
	}
	if g.Phase == "chooseColor" && g.Current == sitz {
		return unoTestTu(g, sitz, "color", 0, unoBotFarbe(g, sitz))
	}
	if g.Phase != "playing" || g.Current != sitz {
		return false
	}
	if g.StrafStapel > 0 {
		for i, k := range hand {
			if unoPlayable(g, k) {
				return unoTestTu(g, sitz, "play", i, "")
			}
		}
		return unoTestTu(g, sitz, "strafziehen", 0, "")
	}
	if g.StrafFrei {
		for i, k := range hand {
			if unoPlayable(g, k) {
				return unoTestTu(g, sitz, "play", i, "")
			}
		}
		return unoTestTu(g, sitz, "pass", 0, "")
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

func TestBotUnoHeimGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for runde := 1; runde <= 2; runde++ {
			g := unoTestSpiel(stufe)
			g.Regel = unoRegelHeim
			schritte, botZuege, stapelZuege := 0, 0, 0
			for g.Status == "active" && schritte < 8000 {
				schritte++
				sitz := unoBotSitz(g)
				if unoBotAmZug(g, sitz) {
					ok := false
					for i := 0; i < 40 && !ok; i++ {
						ok = unoBotTreiben(g, time.Now().Add(time.Duration(i+2)*time.Second))
					}
					if !ok {
						t.Fatalf("Heim %s/%d: Bot kommt nicht weiter (Phase %s, Zug %d, Blatt %d, Stapel %d)",
							stufe, runde, g.Phase, g.Current, len(g.Players[sitz].Hand), g.StrafStapel)
					}
					botZuege++
					if g.StrafStapel > 0 || g.StrafFrei {
						stapelZuege++
					}
					continue
				}
				if !unoHeimTestMensch(g) {
					t.Fatalf("Heim %s/%d: Mensch kommt nicht weiter (Phase %s, Zug %d, Stapel %d)",
						stufe, runde, g.Phase, g.Current, g.StrafStapel)
				}
			}
			if g.Status != "finished" || g.Winner == "" {
				t.Fatalf("Heim %s/%d: Partie endete nicht (%d Schritte, Ablage %d, Deck %d)",
					stufe, runde, schritte, len(g.Discard), len(g.Deck))
			}
			if botZuege == 0 {
				t.Fatalf("Heim %s/%d: Bot hat nie gezogen", stufe, runde)
			}
			if g.Regel != unoRegelHeim {
				t.Fatalf("Heim %s/%d: Variante ging verloren: %q", stufe, runde, g.Regel)
			}
			t.Logf("Heim %s/%d: %d Schritte, %d Bot-Züge, %d Strafzüge, Sieger %s",
				stufe, runde, schritte, botZuege, stapelZuege, g.Winner)
		}
	}
}

func unoRegelAntwort(t *testing.T, code, id string) map[string]any {
	t.Helper()
	antwort := unoTestAntwort(t, code, id)
	game, _ := antwort["game"].(map[string]any)
	if game == nil {
		t.Fatalf("kein UNO-Spielstand in der Antwort: %v", antwort)
	}
	return game
}

func TestUnoRegelUeberConnector(t *testing.T) {
	code, ids := mpRaum(t, "uno-regel", 2)
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=create",
		map[string]any{"id": ids[0], "regel": "heim"}); nr != 200 {
		t.Fatalf("create heim: %d %.200s", nr, text)
	}
	if game := unoRegelAntwort(t, code, ids[0]); game["regel"] != "heim" {
		t.Fatalf("create: regel=%v statt heim", game["regel"])
	}
	// Auch ein abweichender Wunsch beim Beitreten oder Starten ändert nichts.
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=join",
		map[string]any{"id": ids[1], "regel": "original"}); nr != 200 {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	if game := unoRegelAntwort(t, code, ids[1]); game["regel"] != "heim" {
		t.Fatalf("join: Teilnehmer sieht regel=%v statt heim", game["regel"])
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=start",
		map[string]any{"id": ids[0], "regel": "original"}); nr != 200 {
		t.Fatalf("start: %d %.200s", nr, text)
	}
	for _, id := range ids {
		game := unoRegelAntwort(t, code, id)
		if game["regel"] != "heim" {
			t.Fatalf("nach start: Teilnehmer %s sieht regel=%v statt heim", id, game["regel"])
		}
	}

	// Unbekannte Variante wird abgelehnt; ohne Angabe gilt Original.
	code2, ids2 := mpRaum(t, "uno-regel-falsch", 1)
	if nr, _ := mpRuf(t, http.MethodPost, "/api/uno?room="+code2+"&action=create",
		map[string]any{"id": ids2[0], "regel": "zauber"}); nr != http.StatusBadRequest {
		t.Fatalf("ungültige Regel: Status %d statt 400", nr)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code2+"&action=create",
		map[string]any{"id": ids2[0]}); nr != 200 {
		t.Fatalf("create ohne regel: %d %.200s", nr, text)
	}
	var roh map[string]any
	_, text := mpRuf(t, http.MethodGet, "/api/uno?room="+code2+"&id="+ids2[0], nil)
	if err := json.Unmarshal([]byte(text), &roh); err != nil {
		t.Fatal(err)
	}
	game, _ := roh["game"].(map[string]any)
	if game == nil || game["regel"] != "original" {
		t.Fatalf("Standardvariante muss original sein: %v", game)
	}
}

// Regression: Das Strafkartenziehen der Heimspielerregeln muss auch über die
// HTTP-Route ankommen. Der Handler hatte die Aktion zuvor nicht weitergereicht.
func TestUnoStrafziehenUeberRoute(t *testing.T) {
	code, ids := mpRaum(t, "uno-straf-route", 2)
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=create",
		map[string]any{"id": ids[0], "regel": "heim"}); nr != 200 {
		t.Fatalf("create heim: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=join",
		map[string]any{"id": ids[1]}); nr != 200 {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=start",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("start: %d %.200s", nr, text)
	}
	mu.Lock()
	g := rooms[code].Uno
	g.Phase = "playing"
	g.Status = "active"
	g.Current = 0
	g.Players[0].Hand = []UnoCard{{Color: "red", Value: "5"}}
	g.Players[1].Hand = []UnoCard{{Color: "blue", Value: "7"}}
	top := UnoCard{Color: "red", Value: "draw2"}
	g.Top = &top
	g.Discard = []UnoCard{top}
	g.ActiveColor = "red"
	g.StrafStapel = 2
	g.StrafTyp = "draw2"
	g.StrafFrei = false
	g.Drawn = nil
	g.Deck = unoRegelDeck(5)
	mu.Unlock()
	if nr, text := mpRuf(t, http.MethodPost, "/api/uno?room="+code+"&action=strafziehen",
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("strafziehen über Route: %d %.200s", nr, text)
	}
	mu.Lock()
	hand := len(rooms[code].Uno.Players[0].Hand)
	strafFrei := rooms[code].Uno.StrafFrei
	stapel := rooms[code].Uno.StrafStapel
	mu.Unlock()
	if hand != 3 || !strafFrei || stapel != 0 {
		t.Fatalf("nach strafziehen: hand=%d strafFrei=%v stapel=%d", hand, strafFrei, stapel)
	}
}

package main

/* Tests für den Arschloch-Bot.

   Gespielt wird zu dritt: Mensch („Anna“) und zwei Bots. Mensch und Bots
   ziehen über dieselbe Prüffunktion (arschAktion); der Mensch legt immer die
   niedrigste erlaubte Gruppe. Geprüft wird, dass jede Runde zu Ende kommt,
   dass Karten weder verschwinden noch doppelt entstehen, dass die Bots nur
   erlaubte Züge machen und dass sich die Stufen unterscheiden. */

import (
	"net/http"
	"testing"
	"time"
)

// arschTestSpiel baut eine laufende Runde: Mensch + zwei Bots.
func arschTestSpiel(stufe string) *ArschlochGame {
	g := arschNewGame("anna", "Anna", "A1")
	g.Players[0].Ready = true
	for n := 1; n <= 2; n++ {
		g.Players = append(g.Players, &ArschPlayer{ID: botID(n), Name: testBotName(n), Active: true, Ready: true})
		g.Bots = append(g.Bots, botID(n))
	}
	g.BotID, g.BotStufe = botID(1), stufe
	g.Round = 1
	g.arschDeal()
	return g
}

// arschTestKarten zählt alle Karten im Umlauf (Hände + offener Stich).
func arschTestKarten(g *ArschlochGame) int {
	n := len(g.Trick)
	for _, p := range g.Players {
		n += len(p.Hand)
	}
	return n
}

// arschTestMensch spielt die niedrigste erlaubte Gruppe; passt, wenn nichts
// passt. Damit ist der Mensch ein berechenbarer Gegner.
func arschTestMensch(g *ArschlochGame) bool {
	seat := 0
	if g.Phase != "playing" || g.Current != seat {
		return false
	}
	name := g.Players[seat].Name
	erlaubt := g.arschPlayable(seat)
	if len(erlaubt) == 0 {
		msg, status := g.arschAktion(seat, nil, true, name)
		return status == 0 && msg == ""
	}
	gruppen := map[int][]int{}
	raenge := []int{}
	for _, index := range erlaubt {
		rank := g.Players[seat].Hand[index].Rank
		if _, da := gruppen[rank]; !da {
			raenge = append(raenge, rank)
		}
		gruppen[rank] = append(gruppen[rank], index)
	}
	sortInts(raenge)
	wahl := gruppen[raenge[0]]
	if need := len(g.Trick); need > 0 {
		wahl = wahl[:need]
	} else {
		wahl = wahl[:1]
	}
	msg, status := g.arschAktion(seat, wahl, false, name)
	return status == 0 && msg == ""
}

func sortInts(a []int) {
	for i := 1; i < len(a); i++ {
		for j := i; j > 0 && a[j] < a[j-1]; j-- {
			a[j], a[j-1] = a[j-1], a[j]
		}
	}
}

// arschTestRunde spielt eine Runde aus: Bots werden mit fester Uhr getrieben,
// der Mensch zieht dazwischen selbst. Liefert die Zahl der Schritte.
func arschTestRunde(t *testing.T, g *ArschlochGame) int {
	t.Helper()
	schritte := 0
	for g.Phase == "playing" {
		schritte++
		if schritte > 600 {
			t.Fatalf("Runde endet nicht (%d Schritte, Runde %d)", schritte, g.Round)
		}
		// Abgelegte Stiche sind aus dem Spiel; im Umlauf darf nie mehr als ein
		// Blatt sein und nie eine Karte dazukommen.
		if karten := arschTestKarten(g); karten > 52 {
			t.Fatalf("mehr Karten im Umlauf als im Blatt: %d (Runde %d)", karten, g.Round)
		}
		if arschBotIstBot(g, g.Current) {
			jetzt := time.Now()
			arschBotTreiben(g, jetzt)
			if !arschBotTreiben(g, jetzt.Add(3*time.Second)) && arschBotIstBot(g, g.Current) {
				t.Fatalf("Bot handelt nicht (Runde %d, Platz %d)", g.Round, g.Current)
			}
			continue
		}
		if !arschTestMensch(g) {
			t.Fatalf("Mensch konnte nicht ziehen (Runde %d, Phase %s)", g.Round, g.Phase)
		}
	}
	return schritte
}

func TestBotArschlochGanzeRunden(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for runde := 1; runde <= 3; runde++ {
			g := arschTestSpiel(stufe)
			schritte := arschTestRunde(t, g)
			if g.Phase != "between" {
				t.Fatalf("%s/%d: Runde nicht beendet (%s)", stufe, runde, g.Phase)
			}
			// Das Arschloch behält seine Restkarten – so steht es auch im
			// Spielstand (nach der Runde sieht jeder, wer was hatte). Alle
			// anderen müssen ihr Blatt losgeworden sein.
			mitKarten := 0
			for i, p := range g.Players {
				if p.Rank < 1 || p.Rank > len(g.Players) {
					t.Fatalf("%s/%d: Platz %d ohne Rang (%d)", stufe, runde, i, p.Rank)
				}
				if len(p.Hand) > 0 {
					mitKarten++
					if p.Rank != len(g.Players) {
						t.Fatalf("%s/%d: Platz %d (Rang %d) hat noch %d Karten",
							stufe, runde, i, p.Rank, len(p.Hand))
					}
				}
			}
			if mitKarten > 1 {
				t.Fatalf("%s/%d: %d Spieler mit Restkarten", stufe, runde, mitKarten)
			}
			if len(g.Result) != len(g.Players)+1 {
				t.Fatalf("%s/%d: Rangliste unvollständig (%d Zeilen)", stufe, runde, len(g.Result))
			}
			t.Logf("%s/%d: %d Schritte, Sieger %s, %s", stufe, runde, schritte, g.Winner, g.Note)
		}
	}
}

func TestBotArschlochZuegeSindErlaubt(t *testing.T) {
	g := arschTestSpiel(botSchwer)
	zuege := 0
	runden := 0
	for i := 0; i < 900 && runden < 4; i++ {
		if g.Phase == "between" {
			g.Round++
			g.arschDeal()
			runden++
			continue
		}
		if !arschBotIstBot(g, g.Current) {
			arschTestMensch(g)
			continue
		}
		seat := g.Current
		handVorher := len(g.Players[seat].Hand)
		trickVorher := len(g.Trick)
		jetzt := time.Now()
		arschBotTreiben(g, jetzt)
		arschBotTreiben(g, jetzt.Add(3*time.Second))
		gelegt := handVorher - len(g.Players[seat].Hand)
		if gelegt == 0 {
			continue
		}
		// Der Bot hat Karten gelegt: Anzahl, Wert und Höhe müssen stimmen.
		if gelegt > arschMaxTrick {
			t.Fatalf("Bot legte %d Karten auf einmal", gelegt)
		}
		if trickVorher > 0 && gelegt != trickVorher {
			t.Fatalf("Bot legte %d Karten auf einen %d-Stich", gelegt, trickVorher)
		}
		// Ist der Stich noch offen, muss er dem Bot gehören und genau die
		// gelegten Karten enthalten; ein beendeter Stich ist leer.
		if len(g.Trick) > 0 {
			if g.TrickSeat != seat || len(g.Trick) != gelegt {
				t.Fatalf("Stich gehört nicht dem Bot (%d Karten, Platz %d)", len(g.Trick), g.TrickSeat)
			}
			for _, k := range g.Trick {
				if k.Rank != g.Trick[0].Rank {
					t.Fatalf("Bot legte verschiedene Werte: %v", g.Trick)
				}
			}
		}
		zuege++
	}
	if zuege < 20 {
		t.Fatalf("zu wenige Bot-Züge geprüft: %d", zuege)
	}
	t.Logf("%d Bot-Züge in %d Runden geprüft, alle regelgerecht", zuege, runden)
}

// arschTestStufe lässt eine Runde spielen und liefert den Rang des besten Bots
// (1 = Präsident, 3 = Arschloch).
func arschTestStufe(t *testing.T, stufe string) int {
	t.Helper()
	g := arschTestSpiel(stufe)
	arschTestRunde(t, g)
	best := len(g.Players) + 1
	for _, p := range g.Players {
		if arschBotIstBot(g, arschSeat(g, p.ID)) && p.Rank < best {
			best = p.Rank
		}
	}
	return best
}

func TestBotArschlochStufenUnterscheidenSich(t *testing.T) {
	spiele := 24
	summe := map[string]int{}
	gewinne := map[string]int{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < spiele; i++ {
			rang := arschTestStufe(t, stufe)
			summe[stufe] += rang
			if rang == 1 {
				gewinne[stufe]++
			}
		}
		t.Logf("%s: %d Spiele, bester Bot im Schnitt Rang %.2f, %d× Präsident",
			stufe, spiele, float64(summe[stufe])/float64(spiele), gewinne[stufe])
	}
	if summe[botMittel] >= summe[botLeicht] {
		t.Fatalf("mittel spielt nicht besser als leicht (%d vs %d Ränge)",
			summe[botMittel], summe[botLeicht])
	}
	// mittel und schwer liegen dicht beieinander (gemessen 1,0–1,3 gegen
	// 1,1–1,25) – geprüft wird deshalb nur der Abstand zu leicht.
	if summe[botSchwer] >= summe[botLeicht] {
		t.Fatalf("schwer spielt nicht besser als leicht (%d vs %d Ränge)",
			summe[botSchwer], summe[botLeicht])
	}
	if gewinne[botSchwer] < gewinne[botLeicht] {
		t.Fatalf("schwer gewinnt seltener als leicht (%d vs %d)", gewinne[botSchwer], gewinne[botLeicht])
	}
}

func TestBotArschlochUeberDieRoute(t *testing.T) {
	// Die Route prüft den vollen Ablauf. Mit der echten Denkpause dauert
	// dieser Test über eine Minute; 1 ms reicht, damit die Frist zwischen
	// zwei Abrufen abläuft, und lässt Ablauf und Abdeckung unverändert.
	botWartezeitTest.Store(int64(time.Millisecond))
	defer botWartezeitTest.Store(0)

	code, ids := mpRaum(t, "arsch", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/arschloch?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "mittel"}); nr != 200 {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	status, _, stand := mpStand(t, "arschloch", code, ids[0])
	if status != "active" {
		t.Fatalf("Partie läuft nicht: %q", status)
	}
	seats, _ := stand["seats"].([]any)
	if len(seats) != 3 {
		t.Fatalf("erwartet 3 Plätze, bekommen %d", len(seats))
	}
	bots := 0
	for _, s := range seats[1:] {
		if m, _ := s.(map[string]any); m != nil {
			// Bots erkennt man an der Kennung, nicht am Namen – die Namen
			// sind seit der zentralen Vergabe zufällig.
			if id, _ := m["id"].(string); botIstFerngesteuert(id) {
				bots++
			}
		}
	}
	if bots != 2 {
		t.Fatalf("erwartet 2 Bots am Tisch, gefunden %d", bots)
	}

	frist := time.Now().Add(240 * time.Second)
	zuege := 0
	for i := 0; i < 4000; i++ {
		_, _, stand = mpStand(t, "arschloch", code, ids[0])
		runde, _ := stand["round"].(float64)
		phase, _ := stand["phase"].(string)
		if int(runde) >= 2 && phase == "between" {
			result, _ := stand["result"].([]any)
			if len(result) != 4 {
				t.Fatalf("Rangliste nach Runde 2 unvollständig: %v", result)
			}
			t.Logf("zwei Runden über die Route gespielt, %d eigene Züge", zuege)
			return
		}
		if time.Now().After(frist) {
			t.Fatalf("Partie kam nicht voran (Runde %.0f, Phase %s)", runde, phase)
		}
		// Seit dem 28.11. startet kein Bot mehr die nächste Runde: Nach der
		// Rangliste muss der Mensch „Nächste Runde“ drücken. Ohne diesen
		// Schritt blieb der Test bis zu seiner 240-s-Frist stehen.
		if phase == "between" {
			if nr, text := mpRuf(t, http.MethodPost, "/api/arschloch?room="+code+"&action=next",
				map[string]any{"id": ids[0]}); nr != 200 {
				t.Fatalf("next: %d %.200s", nr, text)
			}
			continue
		}
		current, _ := stand["current"].(float64)
		if phase != "playing" || int(current) != 0 {
			time.Sleep(5 * time.Millisecond)
			continue
		}
		playable, _ := stand["playable"].([]any)
		if len(playable) == 0 {
			// Kein erlaubter Zug: passen (nur bei liegendem Stich).
			if nr, text := mpRuf(t, http.MethodPost, "/api/arschloch?room="+code+"&action=pass",
				map[string]any{"id": ids[0]}); nr != 200 {
				t.Fatalf("pass: %d %.200s", nr, text)
			}
			zuege++
			continue
		}
		hand, _ := stand["hand"].([]any)
		need := 1
		if trick, _ := stand["trick"].([]any); len(trick) > 0 {
			need = len(trick)
		}
		gruppen := map[int][]int{}
		niedrigster := 0
		for _, index := range playable {
			f, _ := index.(float64)
			i := int(f)
			if i < 0 || i >= len(hand) {
				t.Fatalf("unbekannter Kartenindex %d", i)
			}
			m, _ := hand[i].(map[string]any)
			rankwert, _ := m["rank"].(float64)
			rank := int(rankwert)
			if _, da := gruppen[rank]; !da {
				if niedrigster == 0 || rank < niedrigster {
					niedrigster = rank
				}
			}
			gruppen[rank] = append(gruppen[rank], i)
		}
		wahl := gruppen[niedrigster]
		if len(wahl) > need {
			wahl = wahl[:need]
		}
		if nr, text := mpRuf(t, http.MethodPost, "/api/arschloch?room="+code+"&action=play",
			map[string]any{"id": ids[0], "cards": wahl}); nr != 200 {
			t.Fatalf("play %v: %d %.200s", wahl, nr, text)
		}
		zuege++
	}
	t.Fatalf("Partie über die Route nicht beendet")
}

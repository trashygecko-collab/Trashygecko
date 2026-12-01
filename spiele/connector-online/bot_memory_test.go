package main

import (
	"math/rand"
	"net/http"
	"testing"
	"time"
)

/* Tests für den Memory-Bot.

   Der Mensch am anderen Ende deckt zufällige Karten auf. Geprüft wird, dass
   die Regeln stimmen (zwei Karten je Versuch, Treffer behält den Zug, Wert
   erst beim Aufdecken sichtbar), dass Partien zu Ende gehen und wie die drei
   Stufen gegen denselben Zufallsspieler abschneiden. */

func memoryTestTisch(t *testing.T, stufe, kennung string, paare int) *Room {
	t.Helper()
	id := memoryPaareNormal(paare)
	room := &Room{
		Code:     "MEM-BOT",
		Created:  time.Now(),
		Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	g := memoryNewGame("mensch", "Mensch", botID(1), testBotName(1), kennung, id)
	g.Bots, g.BotStufe = []string{botID(1)}, stufe
	room.Memory = g
	return room
}

// memoryTestFreiesFeld liefert ein Feld, das weder vergeben noch offen ist.
func memoryTestFreiesFeld(g *MemoryGame, rnd *rand.Rand) int {
	kandidaten := []int{}
	for _, feld := range memoryBotFrei(g) {
		if !memoryBotOffen(g, feld) {
			kandidaten = append(kandidaten, feld)
		}
	}
	if len(kandidaten) == 0 {
		return -1
	}
	return kandidaten[rnd.Intn(len(kandidaten))]
}

// memoryTestMenschZug spielt einen Versuch des Menschen (zwei Karten) und
// wiederholt ihn, solange er Paare findet.
func memoryTestMenschZug(t *testing.T, room *Room, rnd *rand.Rand) {
	t.Helper()
	g := room.Memory
	for versuch := 0; versuch < 20; versuch++ {
		for karte := 0; karte < 2; karte++ {
			feld := memoryTestFreiesFeld(g, rnd)
			if feld < 0 {
				return
			}
			if status, meldung := memoryAktion(room, "mensch", "flip", feld); meldung != "" {
				t.Fatalf("Mensch abgelehnt (%d): %s", status, meldung)
			}
			if g.Status != "active" || g.Turn != "red" {
				return
			}
		}
	}
}

// memoryTestPartie spielt bis zum Ende und prüft die Regeln mit.
func memoryTestPartie(t *testing.T, room *Room, rnd *rand.Rand) {
	t.Helper()
	g := room.Memory
	paare := len(g.Karten) / 2
	for schritt := 0; schritt < 400 && g.Status == "active"; schritt++ {
		vorherPunkte := g.Punkte
		vorherZuege := g.Zuege
		wer := g.Turn
		offenVorher := len(g.Offen)
		if wer == "red" {
			memoryTestMenschZug(t, room, rnd)
		} else {
			if !memoryBotSchritt(room) {
				t.Fatalf("Bot kommt nicht weiter (%q, %d offen)", g.Status, len(g.Offen))
			}
		}
		// Ein Versuch des Bots besteht aus zwei Karten; nach der ersten
		// bleibt der Zug beim Bot, also hier nur grob prüfen.
		if g.Turn == wer && g.Status == "active" && len(g.Offen) == 0 && offenVorher == 0 {
			if g.Punkte == vorherPunkte && g.Zuege == vorherZuege {
				t.Fatalf("kein Zug protokolliert (Turn %s)", wer)
			}
		}
	}
	if g.Status != "finished" {
		t.Fatalf("Partie nicht zu Ende (%q, %d:%d)", g.Status, g.Punkte[0], g.Punkte[1])
	}
	if g.Winner != "red" && g.Winner != "blue" && g.Winner != "draw" {
		t.Fatalf("kein Sieger (%q)", g.Winner)
	}
	if g.Punkte[0]+g.Punkte[1] != paare {
		t.Fatalf("Punkte %d+%d ergeben nicht %d Paare", g.Punkte[0], g.Punkte[1], paare)
	}
	for _, b := range g.Besitzer {
		if b < 0 {
			t.Fatal("Karte ohne Besitzer am Ende")
		}
	}
}

// TestBotMemoryRegeln prüft eine ganze Partie je Stufe und die Sicht.
func TestBotMemoryRegeln(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		room := memoryTestTisch(t, stufe, "MEM-"+stufe, 6)
		rnd := rand.New(rand.NewSource(11))
		// Sicht: verdeckte Karten dürfen keinen Wert verraten.
		sicht := memorySicht(room.Memory, "mensch")
		for i, k := range sicht["karten"].([]map[string]any) {
			if _, verraten := k["wert"]; verraten && !k["offen"].(bool) {
				t.Fatalf("%s: Feld %d verrät seinen Wert", stufe, i)
			}
		}
		memoryTestPartie(t, room, rnd)
		g := room.Memory
		t.Logf("%s: %d:%d, Sieger %s, %s", stufe, g.Punkte[0], g.Punkte[1], g.Winner, g.Note)
		if g.Note == "" {
			t.Fatalf("%s: keine Meldung am Ende", stufe)
		}
	}
}

// TestBotMemoryGanzePartien spielt je Stufe vier Partien auf dem großen Brett.
func TestBotMemoryGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		siege := 0
		for partie := 0; partie < 4; partie++ {
			room := memoryTestTisch(t, stufe, "MEMG-"+stufe+"-"+string(rune('A'+partie)), 10)
			memoryTestPartie(t, room, rand.New(rand.NewSource(int64(partie)*7919+5)))
			g := room.Memory
			if g.Winner == "blue" {
				siege++
			}
			t.Logf("%s/%d: %d:%d, Sieger %s", stufe, partie+1, g.Punkte[0], g.Punkte[1], g.Winner)
		}
		if siege == 0 {
			t.Fatalf("%s: keine Partie gewonnen", stufe)
		}
	}
}

// memGegner ist ein Gegner mit mittlerem Gedächtnis: er merkt sich zehn
// Karten und greift gelegentlich daneben. So messen die Stufen nicht nur
// gegen blindes Raten.
type memGegner struct {
	weiss  map[int]int
	reihe  []int
	platz  int
	fehler int
	rnd    *rand.Rand
}

func neuerMemGegner(saat int64) *memGegner {
	return &memGegner{weiss: map[int]int{}, platz: 10, fehler: 12,
		rnd: rand.New(rand.NewSource(saat))}
}

// merken nimmt alle Karten auf, die seit dem letzten Blick offen lagen.
func (m *memGegner) merken(g *MemoryGame) {
	for _, feld := range append(append([]int{}, g.Offen...), g.Letzte...) {
		if _, schon := m.weiss[feld]; schon {
			continue
		}
		m.weiss[feld] = g.Karten[feld]
		m.reihe = append(m.reihe, feld)
		for len(m.reihe) > m.platz {
			delete(m.weiss, m.reihe[0])
			m.reihe = m.reihe[1:]
		}
	}
}

func (m *memGegner) waehle(g *MemoryGame) int {
	frei := []int{}
	for _, feld := range memoryBotFrei(g) {
		if !memoryBotOffen(g, feld) {
			frei = append(frei, feld)
		}
	}
	if len(g.Offen) == 1 {
		wert := g.Karten[g.Offen[0]]
		partner := []int{}
		for _, feld := range frei {
			if m.weiss[feld] == wert {
				partner = append(partner, feld)
			}
		}
		if len(partner) > 0 && m.rnd.Intn(100) >= m.fehler {
			return partner[m.rnd.Intn(len(partner))]
		}
	}
	gesehen := map[int]bool{}
	for _, feld := range frei {
		if wert, kennt := m.weiss[feld]; kennt {
			if gesehen[wert] && m.rnd.Intn(100) >= m.fehler {
				return feld
			}
			gesehen[wert] = true
		}
	}
	unbekannt := []int{}
	for _, feld := range frei {
		if _, kennt := m.weiss[feld]; !kennt {
			unbekannt = append(unbekannt, feld)
		}
	}
	if len(unbekannt) > 0 {
		return unbekannt[m.rnd.Intn(len(unbekannt))]
	}
	return frei[m.rnd.Intn(len(frei))]
}

func (m *memGegner) zug(t *testing.T, room *Room) {
	t.Helper()
	g := room.Memory
	for versuch := 0; versuch < 20; versuch++ {
		for karte := 0; karte < 2; karte++ {
			feld := m.waehle(g)
			if status, meldung := memoryAktion(room, "mensch", "flip", feld); meldung != "" {
				t.Fatalf("Gegner abgelehnt (%d): %s", status, meldung)
			}
			m.merken(g)
			if g.Status != "active" || g.Turn != "red" {
				return
			}
		}
	}
}

// TestBotMemoryStufenUnterscheidenSich lässt die drei Stufen nacheinander
// gegen denselben Gegner mit mittlerem Gedächtnis spielen.
func TestBotMemoryStufenUnterscheidenSich(t *testing.T) {
	const partien = 24
	siege := map[string]int{}
	paare := map[string]int{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < partien; i++ {
			room := memoryTestTisch(t, stufe, "MEMZ"+stufe[:1]+string(rune('A'+i)), 10)
			g := room.Memory
			gegner := neuerMemGegner(int64(i)*104729 + 17)
			for schritt := 0; schritt < 400 && g.Status == "active"; schritt++ {
				if g.Turn == "red" {
					gegner.zug(t, room)
					continue
				}
				if !memoryBotSchritt(room) {
					t.Fatalf("Bot kommt nicht weiter")
				}
				gegner.merken(g)
			}
			if g.Status != "finished" {
				t.Fatalf("%s/%d: Partie nicht zu Ende (%q)", stufe, i, g.Status)
			}
			if g.Winner == "blue" {
				siege[stufe]++
			}
			paare[stufe] += g.Punkte[1]
		}
		t.Logf("%s gegen Gedächtnis-Gegner: %d von %d Partien, %d von %d Paaren",
			stufe, siege[stufe], partien, paare[stufe], partien*10)
	}
	if paare[botSchwer] <= paare[botMittel] || paare[botMittel] <= paare[botLeicht] {
		t.Fatalf("Stufen steigern sich nicht: leicht %d, mittel %d, schwer %d",
			paare[botLeicht], paare[botMittel], paare[botSchwer])
	}
	if siege[botSchwer] < siege[botLeicht]+5 {
		t.Fatalf("schwer kaum besser als leicht: %d gegen %d", siege[botSchwer], siege[botLeicht])
	}
}

// TestBotMemoryUeberDieRoute startet eine Partie über die Route und prüft,
// dass der Bot nach der Denkpause aufdeckt.
func TestBotMemoryUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "memory", 1)
	ziel := "/api/memory?room=" + code
	if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer", "pairs": 6}); nr != 200 {
		t.Fatalf("Bot-Partie nicht gestartet (%d): %.200s", nr, text)
	}
	mu.Lock()
	game := rooms[code].Memory
	mu.Unlock()
	if game == nil || len(game.Bots) != 1 || game.BotStufe != botSchwer || game.Paare != 6 {
		t.Fatalf("Bot sitzt nicht am Brett (%v)", game)
	}

	// Der Mensch deckt Karten auf, bis der Bot an der Reihe ist; findet der
	// Mensch ein Paar, bleibt er dran. Danach muss der Bot aufdecken.
	zuegeDesBots := func() int {
		mu.Lock()
		defer mu.Unlock()
		if g := rooms[code].Memory; g != nil {
			return g.Zuege[1]
		}
		return -1
	}
	for versuch := 0; versuch < 30 && zuegeDesBots() == 0; versuch++ {
		mu.Lock()
		g := rooms[code].Memory
		meinZug := g != nil && g.Status == "active" && g.Turn == "red"
		var feld int = -1
		if meinZug {
			for _, kandidat := range memoryBotFrei(g) {
				if !memoryBotOffen(g, kandidat) {
					feld = kandidat
					break
				}
			}
		}
		mu.Unlock()
		if feld >= 0 {
			if nr, _ := mpRuf(t, http.MethodPost, ziel+"&action=flip",
				map[string]any{"id": ids[0], "feld": feld}); nr != 200 {
				t.Fatalf("Mensch: Feld %d (%d)", feld, nr)
			}
		}
		time.Sleep(250 * time.Millisecond)
		if feld < 0 {
			mpStand(t, "memory", code, ids[0])
		}
	}
	if zuegeDesBots() <= 0 {
		t.Fatal("der Bot hat nach der Denkpause nicht aufgedeckt")
	}
	t.Log("Bot deckt nach der Denkpause über die Route auf")
}

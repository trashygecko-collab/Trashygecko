package main

import (
	"math/rand"
	"strings"
	"testing"
	"time"
)

/* Tests für den Memory-Bot.

   Der Mensch am anderen Ende deckt zufällige Karten auf. Geprüft wird, dass
   die Regeln stimmen (zwei Karten je Versuch, Treffer behält den Zug, Wert
   erst beim Aufdecken sichtbar), dass Partien zu Ende gehen und wie die drei
   Stufen gegen denselben Zufallsspieler abschneiden. */

// memoryTestUhrEinrichten lässt die Uhr in Regeltests schnell weiterlaufen,
// damit die Mindest-Sichtzeit die vielen Partien nicht ausbremst.
func memoryTestUhrEinrichten(t *testing.T) {
	t.Helper()
	jetzt := time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC)
	alt := memoryJetzt
	memoryJetzt = func() time.Time {
		jetzt = jetzt.Add(memorySichtFrist + 500*time.Millisecond)
		return jetzt
	}
	t.Cleanup(func() { memoryJetzt = alt })
}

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
	memoryTestUhrEinrichten(t)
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
	memoryTestUhrEinrichten(t)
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
		switch stufe {
		case botMittel:
			if siege == 0 {
				t.Fatalf("mittel: keine Partie gegen blindes Raten gewonnen")
			}
		case botSchwer:
			if siege < 3 {
				t.Fatalf("schwer gewinnt zu selten gegen blindes Raten: %d von 4", siege)
			}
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
	memoryTestUhrEinrichten(t)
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

// TestMemorySichtzeitUndNaechsterZug prüft die Mindest-Sichtzeit auf dem
// Server: beide Karten eines Fehlpaars bleiben sichtbar, und ein früher
// nächster Zug wird abgelehnt.
func TestMemorySichtzeitUndNaechsterZug(t *testing.T) {
	clock := time.Date(2026, 12, 17, 14, 0, 0, 0, time.UTC)
	alt := memoryJetzt
	memoryJetzt = func() time.Time { return clock }
	t.Cleanup(func() { memoryJetzt = alt })

	room := memoryTestTisch(t, botMittel, "MEM-SICHT", 6)
	g := room.Memory
	g.Bots = nil
	g.BotStufe = ""
	g.Turn = "red"

	a, b := -1, -1
	for i := 0; i < len(g.Karten); i++ {
		if a < 0 {
			a = i
		} else if g.Karten[i] != g.Karten[a] {
			b = i
			break
		}
	}
	if a < 0 || b < 0 {
		t.Fatal("keine zwei verschiedenen Karten gefunden")
	}
	if status, meldung := memoryAktion(room, "mensch", "flip", a); meldung != "" {
		t.Fatalf("erste Karte abgelehnt (%d): %s", status, meldung)
	}
	if g.SichtBis.IsZero() == false {
		t.Fatal("nach der ersten Karte darf noch keine Sicht-Sperre laufen")
	}
	if status, meldung := memoryAktion(room, "mensch", "flip", b); meldung != "" {
		t.Fatalf("zweite Karte abgelehnt (%d): %s", status, meldung)
	}
	if g.Treffer {
		t.Fatal("Testkarten waren gleich")
	}
	if g.Turn != "blue" {
		t.Fatalf("Zugwechsel fehlt: %q", g.Turn)
	}
	if g.SichtBis.Sub(clock) != memorySichtFrist {
		t.Fatalf("SichtBis %v statt %v", g.SichtBis.Sub(clock), memorySichtFrist)
	}
	if rest := memorySichtMs(g); rest < int64(memorySichtFrist/time.Millisecond)-1 {
		t.Fatalf("sichtMs %d zu klein", rest)
	}
	for _, id := range []string{"mensch", g.BlueID} {
		sicht := memorySicht(g, id)
		karten := sicht["karten"].([]map[string]any)
		for _, feld := range []int{a, b} {
			if _, ok := karten[feld]["wert"]; !ok {
				t.Fatalf("%s: Karte %d hat keinen sichtbaren Wert", id, feld)
			}
			if zeige, _ := karten[feld]["zeige"].(bool); !zeige {
				t.Fatalf("%s: Karte %d ist nicht als Anzeige markiert", id, feld)
			}
		}
		for i, eintrag := range karten {
			if i == a || i == b {
				continue
			}
			if _, verraten := eintrag["wert"]; verraten {
				t.Fatalf("%s: verdeckte Karte %d verrät ihren Wert", id, i)
			}
		}
	}

	c := -1
	for i := 0; i < len(g.Karten); i++ {
		if i != a && i != b && g.Besitzer[i] < 0 {
			c = i
			break
		}
	}
	if c < 0 {
		t.Fatal("kein freies Feld")
	}
	clock = clock.Add(memorySichtFrist - 100*time.Millisecond)
	if status, meldung := memoryAktion(room, g.BlueID, "flip", c); status != 409 || !strings.Contains(meldung, "noch zu sehen") {
		t.Fatalf("früher Zug: %d %q", status, meldung)
	}
	clock = clock.Add(memorySichtFrist + 20*time.Millisecond)
	if status, meldung := memoryAktion(room, g.BlueID, "flip", c); meldung != "" {
		t.Fatalf("Zug nach Sichtzeit abgelehnt (%d): %s", status, meldung)
	}
	if len(g.Offen) != 1 || g.Offen[0] != c {
		t.Fatalf("Karte nicht offen: %v", g.Offen)
	}
}

// TestMemoryBotSichtzeit misst die Abstände zwischen den Aufdeckungen des
// Server-Bots: mindestens 1,45 s Abstand, keine zweite Karte zu früh.
func TestMemoryBotSichtzeit(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		clock := time.Date(2026, 12, 17, 15, 0, 0, 0, time.UTC)
		alt := memoryJetzt
		memoryJetzt = func() time.Time { return clock }
		room := memoryTestTisch(t, stufe, "MEM-BOTS-"+stufe, 6)
		g := room.Memory
		g.Turn = "blue"
		g.BotFrist = clock.Add(-time.Second)
		g.SichtBis = time.Time{}

		clock = clock.Add(time.Second)
		memoryBotTreiben(room, clock)
		if len(g.Offen) != 1 {
			t.Fatalf("%s: Bot hat nicht aufgedeckt", stufe)
		}
		t1 := clock
		if g.BotFrist.Sub(t1) < memorySichtFrist {
			t.Fatalf("%s: Bot-Pause %v kürzer als Sichtzeit %v", stufe, g.BotFrist.Sub(t1), memorySichtFrist)
		}
		clock = t1.Add(memorySichtFrist - 50*time.Millisecond)
		memoryBotTreiben(room, clock)
		if len(g.Offen) != 1 {
			t.Fatalf("%s: zweite Karte vor Ablauf der Sichtzeit (%v)", stufe, clock.Sub(t1))
		}
		clock = t1.Add(memoryBotPause + 10*time.Millisecond)
		memoryBotTreiben(room, clock)
		if len(g.Offen) != 0 || g.Zuege[1] != 1 {
			t.Fatalf("%s: zweite Karte nicht nach Sichtzeit aufgedeckt (offen %v, zuege %v)", stufe, g.Offen, g.Zuege)
		}
		t2 := clock
		if g.Treffer {
			clock = t2.Add(memorySichtFrist - 50*time.Millisecond)
			memoryBotTreiben(room, clock)
			if g.Zuege[1] != 1 {
				t.Fatalf("%s: dritte Karte vor Ablauf der Sichtzeit", stufe)
			}
		} else {
			if g.SichtBis.Sub(t2) < memorySichtFrist {
				t.Fatalf("%s: SichtBis %v kürzer als %v", stufe, g.SichtBis.Sub(t2), memorySichtFrist)
			}
			clock = t2.Add(memorySichtFrist - 100*time.Millisecond)
			frei := -1
			for _, feld := range memoryBotFrei(g) {
				if !memoryBotOffen(g, feld) {
					frei = feld
					break
				}
			}
			if status, meldung := memoryAktion(room, "mensch", "flip", frei); status != 409 {
				t.Fatalf("%s: Mensch durfte vor Sichtzeit aufdecken: %d %q", stufe, status, meldung)
			}
			clock = t2.Add(memorySichtFrist + 20*time.Millisecond)
			if _, meldung := memoryAktion(room, "mensch", "flip", frei); meldung != "" {
				t.Fatalf("%s: Mensch nach Sichtzeit abgelehnt: %s", stufe, meldung)
			}
		}
		memoryJetzt = alt
	}
}

// TestMemoryBotKenntKeineVerdecktenKarten ändert nur nie gesehene Karten und
// verlangt dieselbe Bot-Entscheidung. Die Zufallsquelle darf verdeckte Werte
// nicht verwenden.
func TestMemoryBotKenntKeineVerdecktenKarten(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for fall := 0; fall < 30; fall++ {
			room := memoryTestTisch(t, stufe, "MEMH-"+stufe+"-"+string(rune('A'+fall)), 10)
			g := room.Memory
			g.Bots = []string{botID(1)}
			g.BotStufe = stufe
			g.BotWeiss = map[int]int{}
			g.BotReihe = nil
			anzahl := fall % 4
			for i := 0; i < anzahl && i < len(g.Karten); i++ {
				g.BotWeiss[i] = g.Karten[i]
				g.BotReihe = append(g.BotReihe, i)
			}
			if fall%2 == 1 && anzahl > 0 {
				g.Offen = []int{0}
			} else {
				g.Offen = []int{}
			}
			kopie := *g
			kopie.Karten = append([]int(nil), g.Karten...)
			kopie.Besitzer = append([]int(nil), g.Besitzer...)
			kopie.Offen = append([]int(nil), g.Offen...)
			kopie.BotWeiss = map[int]int{}
			for k, v := range g.BotWeiss {
				kopie.BotWeiss[k] = v
			}
			kopie.BotReihe = append([]int(nil), g.BotReihe...)
			geaendert := 0
			for i := range kopie.Karten {
				if _, kennt := kopie.BotWeiss[i]; kennt {
					continue
				}
				if memoryBotOffen(&kopie, i) {
					continue
				}
				kopie.Karten[i] = (kopie.Karten[i] + 4) % 10
				geaendert++
			}
			if geaendert == 0 {
				continue
			}
			f1, ok1 := memoryBotFlip(g)
			f2, ok2 := memoryBotFlip(&kopie)
			if ok1 != ok2 || f1 != f2 {
				t.Fatalf("%s/%d: Entscheidung hängt an verdeckten Karten: %d/%v gegen %d/%v", stufe, fall, f1, ok1, f2, ok2)
			}
		}
	}
}

// TestMemoryBotMerktNurGesehenes stellt sicher, dass das Gedächtnis nur
// tatsächlich aufgedeckte Felder enthält.
func TestMemoryBotMerktNurGesehenes(t *testing.T) {
	memoryTestUhrEinrichten(t)
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		room := memoryTestTisch(t, stufe, "MEMM-"+stufe, 6)
		g := room.Memory
		gesehen := map[int]bool{}
		rnd := rand.New(rand.NewSource(7))
		for schritt := 0; schritt < 400 && g.Status == "active"; schritt++ {
			if g.Turn == "red" {
				feld := memoryTestFreiesFeld(g, rnd)
				if feld < 0 {
					break
				}
				if _, meldung := memoryAktion(room, "mensch", "flip", feld); meldung != "" {
					t.Fatalf("%s: Mensch abgelehnt: %s", stufe, meldung)
				}
				gesehen[feld] = true
			} else {
				feld, ok := memoryBotFlip(g)
				if !ok {
					t.Fatal("Bot kommt nicht weiter")
				}
				if _, meldung := memoryAktion(room, g.Bots[0], "flip", feld); meldung != "" {
					t.Fatalf("%s: Bot abgelehnt: %s", stufe, meldung)
				}
				gesehen[feld] = true
			}
			for f := range g.BotWeiss {
				if !gesehen[f] {
					t.Fatalf("%s: Bot kennt Feld %d, bevor es aufgedeckt wurde", stufe, f)
				}
			}
		}
	}
}

// TestBotMemoryLeichtGegenGelegenheitsspieler spielt die Stufen gegen einen
// Menschen mit mäßigem Gedächtnis (vier Karten, 28 % Fehler). Leicht darf
// nicht dominieren; die Stufen müssen sich klar unterscheiden.
func TestBotMemoryLeichtGegenGelegenheitsspieler(t *testing.T) {
	memoryTestUhrEinrichten(t)
	const partien = 60
	siege := map[string]int{}
	paare := map[string]int{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < partien; i++ {
			room := memoryTestTisch(t, stufe, "MEML"+stufe[:1]+string(rune('A'+i%26))+string(rune('0'+i/26)), 10)
			g := room.Memory
			gegner := &memGegner{weiss: map[int]int{}, platz: 4, fehler: 28, rnd: rand.New(rand.NewSource(int64(i)*7919 + 31))}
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
				t.Fatalf("%s/%d: Partie nicht zu Ende", stufe, i)
			}
			if g.Winner == "blue" {
				siege[stufe]++
			}
			paare[stufe] += g.Punkte[1]
		}
		t.Logf("%s gegen Gelegenheitsspieler: %d von %d Partien gewonnen, %d von %d Paaren",
			stufe, siege[stufe], partien, paare[stufe], partien*10)
	}
	if siege[botLeicht] > partien*45/100 {
		t.Fatalf("Leicht gewinnt zu oft: %d von %d", siege[botLeicht], partien)
	}
	if paare[botSchwer] <= paare[botMittel] || paare[botMittel] <= paare[botLeicht] {
		t.Fatalf("Stufen steigern sich nicht: leicht %d, mittel %d, schwer %d",
			paare[botLeicht], paare[botMittel], paare[botSchwer])
	}
}

// TestMemoryResetNeueRunde prüft, dass reset nach dem Spielende für beide
// Spieler eine echte neue Partie mit gleichen Sitzen anlegt.
func TestMemoryResetNeueRunde(t *testing.T) {
	memoryTestUhrEinrichten(t)
	room := memoryTestTisch(t, botSchwer, "MEM-RESET", 8)
	g := room.Memory
	g.Status = "finished"
	g.Winner = "red"
	g.Punkte = [2]int{8, 0}
	for i := range g.Karten {
		g.Besitzer[i] = 0
	}
	alteID := g.ID
	alteKarten := append([]int(nil), g.Karten...)
	// Der Mischwurf nutzt die echte Uhr; ein kurzer Abstand macht den
	// neuen Wurf auch auf grober Systemzeit eindeutig.
	time.Sleep(3 * time.Millisecond)
	status, meldung := memoryAktion(room, g.BlueID, "reset", 0)
	if status != 0 || meldung != "" {
		t.Fatalf("Reset abgelehnt (%d): %s", status, meldung)
	}
	neu := room.Memory
	if neu == g {
		t.Fatal("Reset hat kein neues Spiel angelegt")
	}
	if neu.ID == alteID {
		t.Fatal("Neue Runde hat dieselbe Kennung")
	}
	if neu.RedID != g.RedID || neu.BlueID != g.BlueID || neu.RedName != g.RedName || neu.BlueName != g.BlueName {
		t.Fatalf("Sitze/Namen nicht übernommen: %+v", neu)
	}
	if neu.Paare != g.Paare || len(neu.Karten) != len(g.Karten) {
		t.Fatalf("Brettgröße geändert: %d Paare / %d Karten", neu.Paare, len(neu.Karten))
	}
	if neu.Status != "active" || neu.Turn != "red" || neu.Winner != "" || neu.Punkte != [2]int{} || neu.Zuege != [2]int{} {
		t.Fatalf("Neue Runde nicht zurückgesetzt: %+v", neu)
	}
	if len(neu.Offen) != 0 || len(neu.Letzte) != 0 {
		t.Fatalf("Offene Karten nicht geleert: %v / %v", neu.Offen, neu.Letzte)
	}
	for i, b := range neu.Besitzer {
		if b != -1 {
			t.Fatalf("Feld %d noch vergeben", i)
		}
	}
	if neu.BotStufe != botSchwer || len(neu.Bots) != len(g.Bots) {
		t.Fatalf("Bot-Einstellungen nicht übernommen: %v %q", neu.Bots, neu.BotStufe)
	}
	gleich := true
	for i := range alteKarten {
		if alteKarten[i] != neu.Karten[i] {
			gleich = false
			break
		}
	}
	if gleich {
		t.Fatal("Neue Runde wurde nicht neu gemischt")
	}
	for _, id := range []string{neu.RedID, neu.BlueID} {
		sicht := memorySicht(neu, id)
		for i, roh := range sicht["karten"].([]map[string]any) {
			if _, verraten := roh["wert"]; verraten {
				t.Fatalf("%s: Feld %d verrät vor dem Aufdecken seinen Wert", id, i)
			}
		}
	}
	// Reset vor Spielende muss abgelehnt werden.
	if status, _ := memoryAktion(room, neu.RedID, "reset", 0); status != 409 {
		t.Fatalf("Reset während der Partie nicht abgelehnt: %d", status)
	}
}

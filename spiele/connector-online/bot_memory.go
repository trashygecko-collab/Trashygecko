package main

import (
	"math/rand"
	"sort"
	"time"
)

/* Memory-Bot.

   Der Bot spielt mit demselben Brett wie der Mensch, sieht aber nur, was
   aufgedeckt wurde. Wie viel er davon behält und wie sicher er es nutzt,
   hängt von der Stufe ab:

     leicht – merkt sich zwei Karten, verwechselt sie oft und greift häufig daneben,
     mittel – merkt sich sieben Karten, macht gelegentlich Fehler,
     schwer – merkt sich sechzehn Karten und spielt fast immer optimal.

   Verdeckte Karten gehen weder in die Zufallsquelle noch in die Auswahl ein.
*/

type memoryBotDaten struct {
	merken  int
	partner int
	paar    int
	verw    int
}

func memoryBotStufe(stufe string) memoryBotDaten {
	switch stufe {
	case botLeicht:
		return memoryBotDaten{merken: 2, partner: 25, paar: 10, verw: 30}
	case botSchwer:
		return memoryBotDaten{merken: 16, partner: 97, paar: 95, verw: 0}
	}
	return memoryBotDaten{merken: 7, partner: 65, paar: 55, verw: 10}
}

func memoryBotGedaechtnis(stufe string) int { return memoryBotStufe(stufe).merken }

// memoryBotZufall bindet den Würfel an öffentliche Stellung, Stufe und
// Gedächtnis des Bots – nicht an die Werte verdeckter Karten.
func memoryBotZufall(g *MemoryGame, salz int) *rand.Rand {
	saat := int64(1)
	saat = saat*31 + int64(len(g.Besitzer))
	for _, b := range g.Besitzer {
		saat = saat*31 + int64(b+2)
	}
	for _, o := range g.Offen {
		saat = saat*17 + int64(o+1)
	}
	felder := make([]int, 0, len(g.BotWeiss))
	for feld := range g.BotWeiss {
		felder = append(felder, feld)
	}
	sort.Ints(felder)
	for _, feld := range felder {
		saat = saat*13 + int64(feld+1)
		saat = saat*7 + int64(g.BotWeiss[feld]+1)
	}
	for _, o := range g.Offen {
		if wert, ok := g.BotWeiss[o]; ok {
			saat = saat*19 + int64(wert+1)
		}
	}
	saat = saat*23 + int64(g.Zuege[0])*3 + int64(g.Zuege[1])*5
	switch g.BotStufe {
	case botLeicht:
		saat = saat*7 + 3
	case botSchwer:
		saat = saat*7 + 5
	}
	return rand.New(rand.NewSource(saat*101 + int64(salz)))
}

// memoryBotVergissGefundene räumt gefundene Karten aus dem Gedächtnis, damit
// die Merkplätze für noch verdeckte Karten frei bleiben.
func memoryBotVergissGefundene(g *MemoryGame) {
	if g == nil || len(g.BotReihe) == 0 {
		return
	}
	neu := g.BotReihe[:0]
	for _, feld := range g.BotReihe {
		if feld >= 0 && feld < len(g.Besitzer) && g.Besitzer[feld] < 0 {
			neu = append(neu, feld)
		} else {
			delete(g.BotWeiss, feld)
		}
	}
	g.BotReihe = neu
}

// memoryBotMerken nimmt eine aufgedeckte Karte ins Gedächtnis. Auf leichten
// Stufen verwechselt der Bot gelegentlich schon Gemerktes und vergisst es.
func memoryBotMerken(g *MemoryGame, feld int) {
	if g == nil || len(g.Bots) == 0 || feld < 0 || feld >= len(g.Karten) {
		return
	}
	if g.BotWeiss == nil {
		g.BotWeiss = map[int]int{}
		g.BotReihe = nil
	}
	memoryBotVergissGefundene(g)
	if _, schon := g.BotWeiss[feld]; schon {
		return
	}
	daten := memoryBotStufe(g.BotStufe)
	rnd := memoryBotZufall(g, 4242)
	if len(g.BotReihe) > 0 && daten.verw > 0 && rnd.Intn(100) < daten.verw {
		idx := rnd.Intn(len(g.BotReihe))
		alt := g.BotReihe[idx]
		g.BotReihe = append(g.BotReihe[:idx], g.BotReihe[idx+1:]...)
		delete(g.BotWeiss, alt)
	}
	g.BotWeiss[feld] = g.Karten[feld]
	g.BotReihe = append(g.BotReihe, feld)
	for len(g.BotReihe) > daten.merken {
		alt := g.BotReihe[0]
		g.BotReihe = g.BotReihe[1:]
		delete(g.BotWeiss, alt)
	}
}

// memoryBotFrei liefert alle Felder, die noch keinem gehören.
func memoryBotFrei(g *MemoryGame) []int {
	frei := []int{}
	for i, b := range g.Besitzer {
		if b < 0 {
			frei = append(frei, i)
		}
	}
	return frei
}

func memoryBotOffen(g *MemoryGame, feld int) bool {
	for _, o := range g.Offen {
		if o == feld {
			return true
		}
	}
	return false
}

func memoryBotWaehle(rnd *rand.Rand, felder []int) int {
	return felder[rnd.Intn(len(felder))]
}

// memoryBotFlip entscheidet die nächste Karte, die der Bot aufdeckt.
func memoryBotFlip(g *MemoryGame) (int, bool) {
	frei := []int{}
	for _, feld := range memoryBotFrei(g) {
		if !memoryBotOffen(g, feld) {
			frei = append(frei, feld)
		}
	}
	if len(frei) == 0 {
		return 0, false
	}
	daten := memoryBotStufe(g.BotStufe)
	rnd := memoryBotZufall(g, len(g.BotWeiss)*3+len(g.Offen))

	// Liegt schon eine Karte offen, passt sie zu einer bekannten?
	if len(g.Offen) == 1 {
		wert := g.Karten[g.Offen[0]] // die offene Karte ist sichtbar
		partner := []int{}
		falsch := []int{}
		unbekannt := []int{}
		for _, feld := range frei {
			bw, kennt := g.BotWeiss[feld]
			switch {
			case kennt && bw == wert:
				partner = append(partner, feld)
			case kennt:
				falsch = append(falsch, feld)
			default:
				unbekannt = append(unbekannt, feld)
			}
		}
		if len(partner) > 0 {
			if rnd.Intn(100) < daten.partner {
				return memoryBotWaehle(rnd, partner), true
			}
			if rnd.Intn(100) < daten.verw && len(falsch) > 0 {
				return memoryBotWaehle(rnd, falsch), true
			}
		}
		if len(unbekannt) > 0 {
			return memoryBotWaehle(rnd, unbekannt), true
		}
		return memoryBotWaehle(rnd, frei), true
	}

	// Erstes Aufdecken: bekannte Paare suchen, sonst erkunden.
	if rnd.Intn(100) < daten.paar {
		gesehen := map[int]int{}
		for _, feld := range frei {
			w, kennt := g.BotWeiss[feld]
			if !kennt {
				continue
			}
			if _, da := gesehen[w]; da {
				return feld, true
			}
			gesehen[w] = feld
		}
	}
	if rnd.Intn(100) < daten.verw {
		gesehen := []int{}
		for _, feld := range frei {
			if _, kennt := g.BotWeiss[feld]; kennt {
				gesehen = append(gesehen, feld)
			}
		}
		if len(gesehen) > 0 {
			return memoryBotWaehle(rnd, gesehen), true
		}
	}
	unbekannt := []int{}
	for _, feld := range frei {
		if _, kennt := g.BotWeiss[feld]; !kennt {
			unbekannt = append(unbekannt, feld)
		}
	}
	if len(unbekannt) > 0 {
		return memoryBotWaehle(rnd, unbekannt), true
	}
	return memoryBotWaehle(rnd, frei), true
}

// memoryBotTreiben lässt den Bot nach seiner Denkpause eine Karte aufdecken.
// Die Sperre hält der Aufrufer.
func memoryBotTreiben(room *Room, now time.Time) {
	g := room.Memory
	if g == nil || len(g.Bots) == 0 || g.Status != "active" {
		return
	}
	if g.Turn != "blue" || !now.After(g.BotFrist) {
		return
	}
	if !g.SichtBis.IsZero() && now.Before(g.SichtBis) {
		return
	}
	feld, ok := memoryBotFlip(g)
	if !ok {
		return
	}
	if _, meldung := memoryAktion(room, g.Bots[0], "flip", feld); meldung != "" {
		g.BotFrist = now.Add(time.Second)
		return
	}
	g.BotFrist = now.Add(memoryBotPause)
}

// memoryBotSchritt deckt eine Karte auf, ohne auf die Denkpause zu warten –
// für Tests und für den GET-Antrieb im schnellen Takt.
func memoryBotSchritt(room *Room) bool {
	g := room.Memory
	if g == nil || len(g.Bots) == 0 || g.Status != "active" || g.Turn != "blue" {
		return false
	}
	feld, ok := memoryBotFlip(g)
	if !ok {
		return false
	}
	_, meldung := memoryAktion(room, g.Bots[0], "flip", feld)
	return meldung == ""
}

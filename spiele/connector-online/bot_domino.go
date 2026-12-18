package main

/* ===========================================================================
   BOT FÜR DOMINO

   Domino ist ein Legespiel für zwei: je sieben Steine, der Rest im Vorrat, wer
   zuerst alle Steine weg hat, bekommt die Augen des Gegners als Punkte. Der
   Bot spielt über dieselben Funktionen wie ein Mensch (`dominoLegen`,
   `dominoZiehen`, `dominoPassen`) – er kann also nichts legen, was nicht
   passt, und zieht wie jeder andere, wenn nichts passt.

   Was er sieht, ist die eigene Hand und die offene Kette; die Hand des Gegners
   kennt er nicht. Er bewertet jeden erlaubten Zug danach, wie viele seiner
   eigenen Steine danach noch passen:

     · leicht  – legt irgendeinen passenden Stein (auch den letzten Anschluss weg)
     · mittel  – legt den Stein, nach dem die meisten eigenen Steine passen
     · schwer  – wie mittel, dazu hohe Steine zuerst (die zählen am Ende gegen
                 einen) und ein Doppelkopf, der dem Gegner wenig lässt

   Passt nichts, zieht er einen Stein aus dem Vorrat; ist der Vorrat leer,
   passt er. Damit kommt jede Runde voran.
   =========================================================================== */

import (
	"time"
)

// dominoBotZugWahl ist ein Zug: Stein und Seite.
type dominoBotZugWahl struct {
	stein [2]int
	seite string
}

// dominoBotEnden rechnet aus, welche zwei Werte nach dem Anlegen offen liegen.
func dominoBotEnden(g *DominoGame, stein [2]int, seite string) ([2]int, bool) {
	if len(g.Kette) == 0 {
		return [2]int{stein[0], stein[1]}, true
	}
	if seite == "links" {
		switch {
		case stein[1] == g.Enden[0]:
			return [2]int{stein[0], g.Enden[1]}, true
		case stein[0] == g.Enden[0]:
			return [2]int{stein[1], g.Enden[1]}, true
		}
		return [2]int{}, false
	}
	switch {
	case stein[0] == g.Enden[1]:
		return [2]int{g.Enden[0], stein[1]}, true
	case stein[1] == g.Enden[1]:
		return [2]int{g.Enden[0], stein[0]}, true
	}
	return [2]int{}, false
}

// dominoBotAnschluss zählt, wie viele eigene Steine nach diesem Zug noch
// passen – das ist die einzige Sicherheit, die ein Spieler hier hat.
func dominoBotAnschluss(g *DominoGame, sitz int, gespielt [2]int, enden [2]int) int {
	n := 0
	for _, k := range g.Spieler[sitz].Hand {
		if dominoGleich(k, gespielt) {
			continue
		}
		if k[0] == enden[0] || k[1] == enden[0] || k[0] == enden[1] || k[1] == enden[1] {
			n++
		}
	}
	return n
}

// dominoBotEndenAus rechnet die offenen Enden nach einem Zug aus, ohne den
// Spielstand zu verändern.
func dominoBotEndenAus(leer bool, enden [2]int, stein [2]int, seite string) ([2]int, bool) {
	if leer {
		return [2]int{stein[0], stein[1]}, true
	}
	if seite == "links" {
		switch {
		case stein[1] == enden[0]:
			return [2]int{stein[0], enden[1]}, true
		case stein[0] == enden[0]:
			return [2]int{stein[1], enden[1]}, true
		}
		return [2]int{}, false
	}
	switch {
	case stein[0] == enden[1]:
		return [2]int{enden[0], stein[1]}, true
	case stein[1] == enden[1]:
		return [2]int{enden[0], stein[0]}, true
	}
	return [2]int{}, false
}

func dominoBotPasstEnden(stein [2]int, enden [2]int) bool {
	return stein[0] == enden[0] || stein[1] == enden[0] || stein[0] == enden[1] || stein[1] == enden[1]
}

// dominoBotKettenPotenzial zählt, wie viele eigene Steine der Bot nacheinander
// loswerden könnte, wenn er nach diesem Zug weiter am Zug bliebe. Das nutzt nur
// die eigene Hand und die offenen Enden.
func dominoBotKettenPotenzial(hand [][2]int, gespielt [2]int, enden [2]int) int {
	rest := make([][2]int, 0, len(hand))
	for _, k := range hand {
		if !dominoGleich(k, gespielt) {
			rest = append(rest, k)
		}
	}
	anzahl := 0
	for len(rest) > 0 {
		bestI, bestEnden, bestWert := -1, [2]int{}, -1
		for i, k := range rest {
			if !dominoBotPasstEnden(k, enden) {
				continue
			}
			for _, seite := range []string{"links", "rechts"} {
				neu, ok := dominoBotEndenAus(false, enden, k, seite)
				if !ok {
					continue
				}
				wert := 0
				for j, m := range rest {
					if j != i && dominoBotPasstEnden(m, neu) {
						wert++
					}
				}
				if wert > bestWert {
					bestI, bestEnden, bestWert = i, neu, wert
				}
			}
		}
		if bestI < 0 {
			break
		}
		rest = append(rest[:bestI], rest[bestI+1:]...)
		enden = bestEnden
		anzahl++
	}
	return anzahl
}

// dominoBotGegnerDruck zählt, wie viele noch nicht gesehene Steine an die neuen
// Enden passen würden. Weniger ist besser: der Gegner hat dann weniger Wege.
func dominoBotGegnerDruck(g *DominoGame, sitz int, gespielt [2]int, enden [2]int) int {
	gedeckt := make(map[[2]int]bool)
	for _, k := range g.Kette {
		gedeckt[k] = true
	}
	for _, k := range g.Spieler[sitz].Hand {
		gedeckt[k] = true
	}
	druck := 0
	for _, k := range dominoSatz() {
		if gedeckt[k] || dominoGleich(k, gespielt) {
			continue
		}
		if dominoBotPasstEnden(k, enden) {
			druck++
		}
	}
	return druck
}

// dominoBotWahl sucht den besten erlaubten Zug der Stufe.
func dominoBotWahl(g *DominoGame, sitz int, stufe string) (dominoBotZugWahl, bool) {
	if g == nil || sitz < 0 || sitz >= len(g.Spieler) {
		return dominoBotZugWahl{}, false
	}
	kandidaten := make([]dominoBotZugWahl, 0, len(g.Spieler[sitz].Hand)*2)
	for _, stein := range g.Spieler[sitz].Hand {
		for _, seite := range g.dominoSeiten(sitz, stein) {
			if _, ok := dominoBotEnden(g, stein, seite); ok {
				kandidaten = append(kandidaten, dominoBotZugWahl{stein: stein, seite: seite})
			}
		}
	}
	if len(kandidaten) == 0 {
		return dominoBotZugWahl{}, false
	}
	if botStufe(stufe) == botLeicht {
		return kandidaten[botZufall().Intn(len(kandidaten))], true
	}
	best, bestWert := kandidaten[0], -1<<30
	for _, k := range kandidaten {
		enden, _ := dominoBotEnden(g, k.stein, k.seite)
		wert := dominoBotAnschluss(g, sitz, k.stein, enden) * 10
		if botStufe(stufe) == botSchwer {
			wert += dominoBotKettenPotenzial(g.Spieler[sitz].Hand, k.stein, enden) * 12
			wert -= dominoBotGegnerDruck(g, sitz, k.stein, enden) * 3
			wert += k.stein[0] + k.stein[1] // hohe Steine zuerst loswerden
			if enden[0] == enden[1] {
				wert += 2
			}
		}
		if wert > bestWert {
			best, bestWert = k, wert
		}
	}
	return best, true
}

// dominoBotTreiben lässt den Bot einen Schritt machen, sobald seine Denkpause
// um ist. Ein Zug je Abruf, damit die Mitspieler mitlesen können.
func dominoBotTreiben(g *DominoGame, jetzt time.Time) bool {
	if g == nil || g.Status != "spiel" || g.BotID == "" {
		return false
	}
	if !g.BotFrist.IsZero() && jetzt.Before(g.BotFrist) {
		return false
	}
	sitz := g.Zug
	if sitz < 0 || sitz >= len(g.Spieler) || g.Spieler[sitz].ID != g.BotID {
		return false
	}
	g.BotFrist = jetzt.Add(botWartezeit(g.BotStufe))
	if wahl, ok := dominoBotWahl(g, sitz, g.BotStufe); ok {
		return g.dominoLegen(sitz, wahl.stein, wahl.seite) == ""
	}
	if len(g.vorrat) > 0 {
		return g.dominoZiehen(sitz) == ""
	}
	return g.dominoPassen(sitz) == ""
}

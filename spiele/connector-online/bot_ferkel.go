package main

import "time"

/* ===========================================================================
   BOT FÜR FERKELSPIEL

   Ein Bot sitzt als eigener Platz am Tisch (nur vor dem Start ergänzt) und
   würfelt über dieselbe Regelprüfung wie ein Mensch. Weil das Spiel keinen
   strategischen Entscheidungsspielraum hat, unterscheiden die Stufen vor
   allem die Denkpause: leicht etwas bedächtiger, schwer etwas zügiger –
   immer sichtbar und nie im Sekundentakt.
   =========================================================================== */

func ferkelBotTreiben(g *FerkelGame, jetzt time.Time) bool {
	if g == nil || g.Status != "spiel" || len(g.Spieler) == 0 {
		return false
	}
	if g.Zug < 0 || g.Zug >= len(g.Spieler) {
		return false
	}
	sp := &g.Spieler[g.Zug]
	if !sp.Bot {
		g.BotFrist = time.Time{}
		return false
	}
	if g.BotFrist.IsZero() {
		g.BotFrist = jetzt.Add(botWartezeit(sp.Stufe))
		return false
	}
	if jetzt.Before(g.BotFrist) {
		return false
	}
	g.BotFrist = time.Time{}
	return ferkelWuerfeln(g, g.Zug) == ""
}

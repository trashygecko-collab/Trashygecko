package main

/* ===========================================================================
   BOT FÜR BACCARA (Punto Banco)

   Der Bot sitzt an einem Tisch und setzt pro Runde auf genau ein Ziel
   (Spieler, Bank oder Unentschieden). Jede Bot-Aktion läuft durch
   baccaraAktion – dieselbe Prüfung wie ein menschlicher Klick. Nach der
   Abrechnung wartet der Bot auf den Menschen; er startet nie selbst eine neue
   Runde.

   Stufen:
     leicht  – setzt zufällig auf alle drei Ziele, Betrag zufällig bis 2 €.
     mittel  – setzt 10–40 Cent auf Spieler oder Bank.
     schwer  – setzt 10–30 Cent, bevorzugt die Bank (1:1 minus 5 % Provision).
   =========================================================================== */

import (
	"math/rand"
	"time"
)

// baccaraBotSitz liefert den Sitz des Bots (-1, wenn keiner).
func baccaraBotSitz(g *BaccaraGame) int {
	if g == nil || len(g.Bots) == 0 {
		return -1
	}
	return baccaraSitz(g, g.Bots[0])
}

// baccaraBotAuftrag sagt, was der Bot jetzt tun soll: Aktion, Ziel, Betrag.
func baccaraBotAuftrag(g *BaccaraGame) (string, string, int, bool) {
	sitz := baccaraBotSitz(g)
	if sitz < 0 {
		return "", "", 0, false
	}
	if g.Status != "setzen" {
		return "", "", 0, false
	}
	p := &g.Spieler[sitz]
	if p.Status == "pleite" || p.Einsatz > 0 || p.Kasse < baccaraSchritt {
		if g.HostID == p.ID && baccaraAlleGesetzt(g) {
			return "geben", "", 0, true
		}
		return "", "", 0, false
	}
	if p.Kasse < baccaraSchritt {
		return "", "", 0, false
	}
	betrag := baccaraBotEinsatz(g, sitz)
	if betrag < baccaraSchritt {
		return "", "", 0, false
	}
	return "setzen", baccaraBotZiel(g.BotStufe), betrag, true
}

// baccaraBotTreiben lässt den Bot nach der Denkpause handeln.
func baccaraBotTreiben(room *Room, jetzt time.Time) bool {
	if room == nil || room.Baccara == nil {
		return false
	}
	g := room.Baccara
	if _, _, _, ok := baccaraBotAuftrag(g); !ok {
		g.BotFrist = time.Time{}
		return false
	}
	if g.BotFrist.IsZero() {
		g.BotFrist = jetzt.Add(botWartezeit(g.BotStufe))
		return false
	}
	if jetzt.Before(g.BotFrist) {
		return false
	}
	g.BotFrist = time.Time{}
	return baccaraBotSchritt(room)
}

// baccaraBotSchritt führt genau eine Bot-Aktion aus.
func baccaraBotSchritt(room *Room) bool {
	g := room.Baccara
	aktion, ziel, betrag, ok := baccaraBotAuftrag(g)
	if !ok {
		return false
	}
	sitz := baccaraBotSitz(g)
	if _, meldung := baccaraAktion(room, g.Spieler[sitz].ID, aktion, betrag, ziel); meldung != "" {
		return false
	}
	return true
}

// baccaraBotEinsatz wählt den Betrag für die Wette.
func baccaraBotEinsatz(g *BaccaraGame, sitz int) int {
	kasse := g.Spieler[sitz].Kasse
	hoechstens := (kasse / baccaraSchritt) * baccaraSchritt
	if hoechstens < baccaraSchritt {
		return 0
	}
	betrag := baccaraSchritt
	switch botStufe(g.BotStufe) {
	case botLeicht:
		grenze := hoechstens / baccaraSchritt
		if grenze > 20 {
			grenze = 20
		}
		if grenze < 1 {
			grenze = 1
		}
		betrag = (1 + rand.Intn(grenze)) * baccaraSchritt
	case botMittel:
		betrag = (1 + rand.Intn(4)) * baccaraSchritt
	case botSchwer:
		betrag = (1 + rand.Intn(3)) * baccaraSchritt
	}
	if betrag > hoechstens {
		betrag = hoechstens
	}
	return betrag
}

// baccaraBotZiel wählt das Wettziel.
func baccaraBotZiel(stufe string) string {
	switch botStufe(stufe) {
	case botLeicht:
		return []string{"spieler", "bank", "unentschieden"}[rand.Intn(3)]
	case botMittel:
		if rand.Intn(2) == 0 {
			return "spieler"
		}
		return "bank"
	default:
		if rand.Intn(10) < 6 {
			return "bank"
		}
		return "spieler"
	}
}

//go:build connector_uncommitted

// Diese Tests setzen die noch nicht committeten Spieländerungen aus D voraus.
// Nach deren Übernahme: go test -tags connector_uncommitted ./...

package main

/* Regressionstests für die Abrechnung gegen einen Bot.

   Fehlerbild (wie bei Skyjo): Der Bot startete in der Abrechnung selbst die
   nächste Runde. Damit verschwand das Ergebnis, bevor es jemand lesen konnte,
   und die Rundenpunkte waren beim nächsten Abruf schon zurückgesetzt.

   Jeder Test spielt eine volle Runde gegen einen Bot und lässt danach zwölf
   Sekunden Bot-Takt über den Spielstand laufen: Nichts darf sich ändern. Erst
   der ausdrückliche Klick eines Menschen startet die nächste Runde, und die
   Wertung der Runde (Leben, Bummerl, Geld, Chips) bleibt dabei erhalten.
*/

import (
	"net/http"
	"testing"
	"time"
)

// botTakt schickt dem Bot zwölf Sekunden lang Schläge – mehr als jede Denkpause.
func botTakt(jetzt time.Time, schritt func(time.Time) bool) time.Time {
	for i := 0; i < 12; i++ {
		jetzt = jetzt.Add(time.Second)
		if schritt(jetzt) {
			return time.Time{}
		}
	}
	return jetzt
}

func TestAbrechnungSchwimmenBleibtStehen(t *testing.T) {
	g := schwimmTestSpiel(botMittel)
	jetzt := time.Now()
	for i := 0; i < 4000 && g.Status == "active" && g.Phase != "between"; i++ {
		jetzt = jetzt.Add(3 * time.Second)
		if g.Phase == "playing" && g.Current == 0 {
			schwimmTestMensch(g)
			continue
		}
		schwimmBotTreiben(g, jetzt)
	}
	if g.Phase != "between" {
		t.Fatalf("Runde nicht beendet (Phase %q, Status %q)", g.Phase, g.Status)
	}

	runde := g.Round
	zeilen := len(g.Result)
	leben := [2]int{g.Players[0].Lives, g.Players[1].Lives}
	if zeilen == 0 {
		t.Fatal("Abrechnung ohne Zeilen")
	}
	ende := botTakt(jetzt, func(jetzt time.Time) bool { return schwimmBotTreiben(g, jetzt) })
	if ende.IsZero() {
		t.Fatal("Bot hat die nächste Runde selbst gestartet")
	}
	if g.Phase != "between" || g.Round != runde || len(g.Result) != zeilen {
		t.Fatalf("Abrechnung verändert: Phase %q, Runde %d, Zeilen %d", g.Phase, g.Round, len(g.Result))
	}
	if g.Players[0].Lives != leben[0] || g.Players[1].Lives != leben[1] {
		t.Fatalf("Leben verändert: %v statt %v", [2]int{g.Players[0].Lives, g.Players[1].Lives}, leben)
	}

	if status, meldung := g.schwimmAktion(0, "next", 0, 0); status != 0 {
		t.Fatalf("Mensch kann nicht weiter: %d %s", status, meldung)
	}
	if g.Phase != "playing" || g.Round != runde+1 {
		t.Fatalf("nach dem Klick: Phase %q, Runde %d", g.Phase, g.Round)
	}
	if g.Players[0].Lives != leben[0] || g.Players[1].Lives != leben[1] {
		t.Fatal("Leben nach dem Klick verändert – Wertung ging verloren")
	}
}

func TestAbrechnungArschlochBleibtStehen(t *testing.T) {
	g := arschTestSpiel(botMittel)
	arschTestRunde(t, g)
	if g.Phase != "between" {
		t.Fatalf("Runde nicht beendet (Phase %q)", g.Phase)
	}

	runde := g.Round
	zeilen := len(g.Result)
	if zeilen != len(g.Players)+1 {
		t.Fatalf("Rangliste unvollständig (%d Zeilen)", zeilen)
	}
	ende := botTakt(time.Now(), func(jetzt time.Time) bool { return arschBotTreiben(g, jetzt) })
	if ende.IsZero() {
		t.Fatal("Bot hat die nächste Runde selbst gestartet")
	}
	if g.Phase != "between" || g.Round != runde || len(g.Result) != zeilen {
		t.Fatalf("Abrechnung verändert: Phase %q, Runde %d, Zeilen %d", g.Phase, g.Round, len(g.Result))
	}

	// Der Klick eines Menschen (Aktion "next" im Raum-Handler).
	g.Round++
	g.arschDeal()
	if g.Phase != "playing" || g.Round != runde+1 {
		t.Fatalf("nach dem Klick: Phase %q, Runde %d", g.Phase, g.Round)
	}
}

func TestAbrechnungSechsundsechzigBleibtStehen(t *testing.T) {
	room := sechsTestTisch(t, botMittel)
	g := room.Sechsundsechzig
	for i := 0; i < 4000 && g.Status == "spiel"; i++ {
		if sechsTestBotZug(room) {
			continue
		}
		if sechsTestMenschZug(room) {
			continue
		}
		t.Fatalf("Tisch hängt (Zug %d, Hände %d/%d)",
			g.Zug, len(g.Spieler[0].Hand), len(g.Spieler[1].Hand))
	}
	if g.Status != "runde" {
		t.Skipf("Partie war nach einer Runde zu Ende (Status %q) – nichts zu wiederholen", g.Status)
	}

	runde := g.Runde
	rest := [2]int{g.Spieler[0].Rest, g.Spieler[1].Rest}
	if g.Ergebnis == nil {
		t.Fatal("Abrechnung ohne Ergebnis")
	}
	ende := botTakt(time.Now(), func(jetzt time.Time) bool {
		return sechsundsechzigBotTreiben(room, jetzt)
	})
	if ende.IsZero() {
		t.Fatal("Bot hat die nächste Runde selbst gestartet")
	}
	if g.Status != "runde" || g.Runde != runde || g.Ergebnis == nil {
		t.Fatalf("Abrechnung verändert: Status %q, Runde %d", g.Status, g.Runde)
	}
	if g.Spieler[0].Rest != rest[0] || g.Spieler[1].Rest != rest[1] {
		t.Fatalf("Bummerl verändert: %v statt %v", [2]int{g.Spieler[0].Rest, g.Spieler[1].Rest}, rest)
	}

	if nr, meldung := sechsundsechzigAktion(room, "mensch", "naechste", 0, 0); nr != 0 {
		t.Fatalf("Mensch kann nicht weiter: %d %s", nr, meldung)
	}
	if g.Status != "spiel" || g.Runde != runde+1 {
		t.Fatalf("nach dem Klick: Status %q, Runde %d", g.Status, g.Runde)
	}
	summe := g.Spieler[0].Rest + g.Spieler[1].Rest
	if summe != rest[0]+rest[1] {
		t.Fatalf("Bummerl nach dem Klick anders (%d statt %d)", summe, rest[0]+rest[1])
	}
}

func TestAbrechnungBaccaraBleibtStehen(t *testing.T) {
	room := baccTestTisch(t, botMittel)
	g := room.Baccara
	for i := 0; i < 4000 && g.Status != "runde" && g.Status != "ende"; i++ {
		if baccTestBotZug(room) {
			continue
		}
		if baccTestMenschZug(room) {
			continue
		}
		t.Fatalf("Tisch hängt (Status %q, Zug %d)", g.Status, g.Zug)
	}
	if g.Status != "runde" {
		t.Skipf("Partie war nach einer Runde zu Ende (Status %q)", g.Status)
	}

	runde := g.Runde
	ergebnisse := len(g.Ergebnisse)
	// In der Abrechnung sind die Einsätze schon verrechnet; beim nächsten
	// Abruf (neue Runde) liegen sie als Einsatz beim Tisch.
	geld := g.Bank
	for _, p := range g.Spieler {
		geld += p.Kasse
	}
	ende := botTakt(time.Now(), func(jetzt time.Time) bool { return baccaraBotTreiben(room, jetzt) })
	if ende.IsZero() {
		t.Fatal("Bot hat die nächste Runde selbst gestartet")
	}
	if g.Status != "runde" || g.Runde != runde || len(g.Ergebnisse) != ergebnisse {
		t.Fatalf("Abrechnung verändert: Status %q, Runde %d", g.Status, g.Runde)
	}

	if nr, meldung := baccaraAktion(room, "mensch", "naechste", 0); nr != 0 {
		t.Fatalf("Mensch kann nicht weiter: %d %s", nr, meldung)
	}
	// Nach dem Klick ist die Abrechnung zu – je nach Ausgang beginnt die neue
	// Runde oder erst einmal die nächste Bank.
	if g.Status == "runde" {
		t.Fatal("Klick hat die Abrechnung nicht geschlossen")
	}
	neu := g.Bank
	for _, p := range g.Spieler {
		neu += p.Kasse
		if g.Status != "runde" && g.Status != "ende" {
			neu += p.Einsatz
		}
	}
	if neu != geld {
		t.Fatalf("Geld nach dem Klick anders (%d statt %d)", neu, geld)
	}
}

func TestAbrechnungSiebzehnBleibtStehen(t *testing.T) {
	g := siebzehnTestBotTisch(botMittel)
	for i := 0; i < 40000 && g.Status != "runde" && g.Status != "ende"; i++ {
		if siebzehnTestBotZug(g) {
			continue
		}
		if siebzehnTestMenschZug(g) {
			continue
		}
		t.Fatalf("Tisch hängt (Status %q, Zug %d)", g.Status, g.Zug)
	}
	if g.Status != "runde" {
		t.Skipf("Partie war nach einer Runde zu Ende (Status %q)", g.Status)
	}

	runde := g.Runde
	// In der Abrechnung sind die Einsätze schon verrechnet (sie stecken in
	// der Kasse); erst die neue Runde hält sie wieder als Einsatz fest.
	geld := g.Bank
	for _, p := range g.Spieler {
		geld += p.Kasse
	}
	ende := botTakt(time.Now(), func(jetzt time.Time) bool { return siebzehnBotTreiben(g, jetzt) })
	if ende.IsZero() {
		t.Fatal("Bot hat die nächste Runde selbst gestartet")
	}
	if g.Status != "runde" || g.Runde != runde {
		t.Fatalf("Abrechnung verändert: Status %q, Runde %d", g.Status, g.Runde)
	}

	// Siebzehn meldet Erfolg mit http.StatusOK, nicht mit 0.
	if nr, meldung := siebzehnAktion(g, g.Spieler[0].ID, "naechste", 0); nr != http.StatusOK || meldung != "" {
		t.Fatalf("Mensch kann nicht weiter: %d %s", nr, meldung)
	}
	// Je nach Ausgang beginnt die neue Runde oder erst einmal die nächste Bank.
	if g.Status == "runde" {
		t.Fatal("Klick hat die Abrechnung nicht geschlossen")
	}
	neu := g.Bank
	for _, p := range g.Spieler {
		neu += p.Kasse
		if g.Status != "runde" && g.Status != "ende" {
			neu += p.Einsatz
		}
	}
	if neu != geld {
		t.Fatalf("Geld nach dem Klick anders (%d statt %d)", neu, geld)
	}
}

func TestAbrechnungPokerBleibtStehen(t *testing.T) {
	room := pokerTestTisch(t, botMittel)
	g := room.Poker
	for i := 0; i < 4000 && g.Status == "active" && g.Runde != "showdown"; i++ {
		if pokerTestBotZug(room) {
			continue
		}
		if pokerTestMenschZug(room) {
			continue
		}
		t.Fatalf("Tisch hängt (Runde %q, Zug %d)", g.Runde, g.AmZug)
	}
	if g.Runde != "showdown" || g.Status != "active" {
		t.Skipf("Hand endete anders (Status %q, Runde %q)", g.Status, g.Runde)
	}

	hand := g.Hand
	chips := 0
	for _, p := range g.Spieler {
		chips += p.Chips + p.Einsatz
	}
	jetzt := time.Now()
	for i := 0; i < 12; i++ {
		jetzt = jetzt.Add(time.Second)
		if pokerBotTreiben(room, jetzt) {
			t.Fatal("Bot hat die nächste Hand selbst gestartet")
		}
	}
	if _, _, ok := pokerBotAuftrag(g); ok {
		t.Fatal("Bot will im Showdown handeln")
	}
	if g.Runde != "showdown" || g.Hand != hand {
		t.Fatalf("Showdown verändert: Runde %q, Hand %d", g.Runde, g.Hand)
	}

	if nr, meldung := pokerAktion(room, "mensch", "naechste", 0); nr != 0 {
		t.Fatalf("Mensch kann nicht weiter: %d %s", nr, meldung)
	}
	if g.Hand != hand+1 || g.Runde == "showdown" {
		t.Fatalf("nach dem Klick: Hand %d, Runde %q", g.Hand, g.Runde)
	}
	neu := 0
	for _, p := range g.Spieler {
		neu += p.Chips + p.Einsatz
	}
	if neu != chips {
		t.Fatalf("Chips nach dem Klick anders (%d statt %d)", neu, chips)
	}
}

// --- Chicago, Schiff Captain Crew, Bomberman, Galgen, Tron ---
//
// Dieselbe Ursache, fünf weitere Stellen: Der Bot drückte in der Abrechnung
// „Weiter“ (Chicago, Shipcrew, Bomberman) bzw. eröffnete selbst die
// nächste Runde (Galgen, Tron). Überall gilt jetzt: Das Ergebnis bleibt
// stehen, bis ein Mensch klickt.

func TestAbrechnungChicagoBleibtStehen(t *testing.T) {
	room := chicagoTestTisch(t, botMittel)
	g := room.Chicago
	for i := 0; i < 4000 && g.Status == "active"; i++ {
		if _, _, ok := chicagoBotAuftrag(g); ok {
			if !chicagoBotSchritt(room) {
				t.Fatalf("Bot-Aktion wurde abgelehnt (Status %q, Zug %d)", g.Status, g.Current)
			}
			continue
		}
		if chicagoTestMenschZug(room) {
			continue
		}
		t.Fatalf("Tisch hängt (Status %q, Zug %d)", g.Status, g.Current)
	}
	if g.Status != "runde" {
		t.Skipf("Runde beendete die Partie (Status %q)", g.Status)
	}

	runde := g.Runde
	if g.Letzte == nil {
		t.Fatal("Abrechnung ohne Rundenergebnis")
	}
	letzte := *g.Letzte
	zeilen := len(letzte.Ergebnisse)
	werte := []int{}
	for _, p := range g.Players {
		werte = append(werte, p.Wert)
	}
	if zeilen == 0 {
		t.Fatal("Abrechnung ohne Zeilen")
	}
	ende := botTakt(time.Now(), func(jetzt time.Time) bool { return chicagoBotTreiben(room, jetzt) })
	if ende.IsZero() {
		t.Fatal("Bot hat die nächste Runde selbst gestartet")
	}
	if g.Status != "runde" || g.Runde != runde || len(g.Letzte.Ergebnisse) != zeilen {
		t.Fatalf("Abrechnung verändert: Status %q, Runde %d, Zeilen %d", g.Status, g.Runde, len(g.Letzte.Ergebnisse))
	}
	if g.Letzte.Nr != letzte.Nr {
		t.Fatalf("Rundenübersicht getauscht (%d statt %d)", g.Letzte.Nr, letzte.Nr)
	}
	for i, p := range g.Players {
		if p.Wert != werte[i] {
			t.Fatalf("Rundenergebnis von Platz %d verändert (%d statt %d)", i, p.Wert, werte[i])
		}
	}

	if nr, meldung := chicagoAktion(room, "mensch", "weiter", nil); nr != 0 || meldung != "" {
		t.Fatalf("Mensch kann nicht weiter: %d %s", nr, meldung)
	}
	if g.Status == "runde" || g.Runde == runde {
		t.Fatalf("nach dem Klick: Status %q, Runde %d", g.Status, g.Runde)
	}
}

func TestAbrechnungShipcrewBleibtStehen(t *testing.T) {
	room := shipcrewTestTisch(t, botMittel, 3)
	g := room.ShipCrew
	for i := 0; i < 4000 && g.Status == "active"; i++ {
		if _, _, ok := shipcrewBotAuftrag(g); ok {
			if !shipcrewTestBotSchritt(room) {
				t.Fatalf("Bot-Aktion wurde abgelehnt (Status %q, Zug %d)", g.Status, g.Current)
			}
			continue
		}
		if shipcrewTestMenschZug(room) {
			continue
		}
		t.Fatalf("Tisch hängt (Status %q, Zug %d)", g.Status, g.Current)
	}
	if g.Status != "runde" {
		t.Skipf("Runde beendete die Partie (Status %q)", g.Status)
	}

	runde := g.Runde
	if g.Letzte == nil {
		t.Fatal("Abrechnung ohne Rundenergebnis")
	}
	letzte := *g.Letzte
	zeilen := len(letzte.Ergebnisse)
	ladungen := []int{}
	for _, p := range g.Players {
		ladungen = append(ladungen, p.Wert)
	}
	if zeilen == 0 {
		t.Fatal("Abrechnung ohne Zeilen")
	}
	ende := botTakt(time.Now(), func(jetzt time.Time) bool { return shipcrewBotTreiben(room, jetzt) })
	if ende.IsZero() {
		t.Fatal("Bot hat die nächste Runde selbst gestartet")
	}
	if g.Status != "runde" || g.Runde != runde || len(g.Letzte.Ergebnisse) != zeilen {
		t.Fatalf("Abrechnung verändert: Status %q, Runde %d, Zeilen %d", g.Status, g.Runde, len(g.Letzte.Ergebnisse))
	}
	if g.Letzte.Nr != letzte.Nr {
		t.Fatalf("Rundenübersicht getauscht (%d statt %d)", g.Letzte.Nr, letzte.Nr)
	}
	for i, p := range g.Players {
		if p.Wert != ladungen[i] {
			t.Fatalf("Ladung von Platz %d verändert (%d statt %d)", i, p.Wert, ladungen[i])
		}
	}

	if nr, meldung := shipcrewAktion(room, "mensch", "weiter", 0); nr != 0 || meldung != "" {
		t.Fatalf("Mensch kann nicht weiter: %d %s", nr, meldung)
	}
	if g.Status != "active" || g.Runde != runde+1 {
		t.Fatalf("nach dem Klick: Status %q, Runde %d", g.Status, g.Runde)
	}
}

func TestAbrechnungBombermanBleibtStehen(t *testing.T) {
	room := bomberTestTisch(t, botMittel)
	g := room.Bomberman
	if bomberTestRunde(t, room, 40000) < 0 {
		t.Skip("Runde endet im Testrahmen nicht")
	}
	if g.Status != "runde" {
		t.Skipf("Runde endete die Partie (Status %q)", g.Status)
	}

	runde := g.Runde
	siege := [2]int{g.Spieler[0].Sieg, g.Spieler[1].Sieg}
	ende := botTakt(time.Now(), func(jetzt time.Time) bool { return bomberBotTreiben(room, jetzt) })
	if ende.IsZero() {
		t.Fatal("Bot hat die nächste Runde selbst gestartet")
	}
	if g.Status != "runde" || g.Runde != runde {
		t.Fatalf("Abrechnung verändert: Status %q, Runde %d", g.Status, g.Runde)
	}
	if g.Spieler[0].Sieg != siege[0] || g.Spieler[1].Sieg != siege[1] {
		t.Fatalf("Rundensieg verändert: %v statt %v",
			[2]int{g.Spieler[0].Sieg, g.Spieler[1].Sieg}, siege)
	}

	if nr, meldung := bomberAktion(room, "mensch", "weiter", 0, 0); nr != 0 || meldung != "" {
		t.Fatalf("Mensch kann nicht weiter: %d %s", nr, meldung)
	}
	if g.Status != "spiel" {
		t.Fatalf("nach dem Klick: Status %q", g.Status)
	}
}

func TestAbrechnungGalgenBleibtStehen(t *testing.T) {
	g := galgenTestSpiel(botMittel)
	jetzt := time.Now()
	for i := 0; i < 400 && g.Status == "spiel"; i++ {
		jetzt = jetzt.Add(2 * time.Second)
		if g.Zug == 0 {
			if !galgenTestMensch(g) {
				t.Fatalf("Mensch kommt nicht weiter (Wort %q, geraten %v)", g.Wort, g.Buchstaben)
			}
			continue
		}
		galgenBotTreiben(g, jetzt)
	}
	if g.Status != "ende" {
		t.Skipf("Runde endete nicht (Status %q, Fehler %d)", g.Status, g.Fehler)
	}

	runde, wort, fehler := g.Runde, g.Wort, g.Fehler
	geloest := g.Geloest
	ende := botTakt(time.Now(), func(jetzt time.Time) bool { return galgenBotTreiben(g, jetzt) })
	if ende.IsZero() {
		t.Fatal("Bot hat die nächste Runde selbst eröffnet")
	}
	if g.Status != "ende" || g.Runde != runde || g.Wort != wort || g.Fehler != fehler || g.Geloest != geloest {
		t.Fatalf("Abrechnung verändert: Status %q, Runde %d, Wort %q, Fehler %d", g.Status, g.Runde, g.Wort, g.Fehler)
	}

	// Der Klick eines Menschen („Neue Runde eröffnen“).
	if nr, meldung := g.galgenNaechste(0); nr != 0 {
		t.Fatalf("Mensch kann nicht weiter: %d %s", nr, meldung)
	}
	if g.Status != "spiel" || g.Runde != runde+1 {
		t.Fatalf("nach dem Klick: Status %q, Runde %d", g.Status, g.Runde)
	}
}

func TestAbrechnungTronBleibtStehen(t *testing.T) {
	g := tronTestSpiel(botMittel)
	for i := 0; i < 40000 && g.Status == "spiel"; i++ {
		tronBotDenken(g)
		tronTestMensch(g)
		tronSchritt(g)
	}
	if g.Status != "runde" {
		t.Skipf("Runde endete nicht (Status %q)", g.Status)
	}

	runde := g.Runde
	siege := [2]int{g.Spieler[0].Sieg, g.Spieler[1].Sieg}
	for i := 0; i < 12; i++ {
		tronWeiter(g)
		tronBotDenken(g)
	}
	if g.Status != "runde" || g.Runde != runde {
		t.Fatalf("Abrechnung verändert: Status %q, Runde %d", g.Status, g.Runde)
	}
	if g.Spieler[0].Sieg != siege[0] || g.Spieler[1].Sieg != siege[1] {
		t.Fatalf("Rundensieg verändert: %v statt %v",
			[2]int{g.Spieler[0].Sieg, g.Spieler[1].Sieg}, siege)
	}

	// Der Klick eines Menschen („Starten“).
	tronNaechsteRunde(g)
	if g.Status != "spiel" || g.Runde != runde+1 {
		t.Fatalf("nach dem Klick: Status %q, Runde %d", g.Status, g.Runde)
	}
}

package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

func pokerTestSpiel(t *testing.T, spieler int, variante, ziel string, zielwert, kleidung int, reihenfolge any) *PokerGame {
	t.Helper()
	regeln, meldung := pokerRegelnLesen(variante, ziel, zielwert, kleidung, reihenfolge)
	if meldung != "" {
		t.Fatalf("Regeln %s/%s: %s", variante, ziel, meldung)
	}
	g := &PokerGame{
		ID:          "PS" + strings.ToUpper(variante),
		HostID:      "a",
		Status:      "active",
		Variante:    regeln.Variante,
		Ziel:        regeln.Ziel,
		Zielwert:    regeln.Zielwert,
		KleidungMax: regeln.KleidungMax,
		Reihenfolge: regeln.Reihenfolge,
		Blinds:      []int{pokerKleinerBB, pokerGrosserBB},
		StartChips:  10000,
		Schritt:     100,
	}
	for i := 0; i < spieler; i++ {
		id := string(rune('a' + i))
		p := pokerNeuerSpieler(id, strings.ToUpper(id), 10000)
		pokerKleidungGeben(g, &p)
		g.Spieler = append(g.Spieler, p)
	}
	return g
}

func pokerTestKleidung(p *PokerSpieler) string { return strings.Join(p.Kleidung, ",") }

func TestPokerRegelnVarianten(t *testing.T) {
	tests := []struct {
		name, variante, ziel   string
		zielwert, kleidung     int
		reihenfolge            any
		wantVariante, wantZiel string
		wantWert, wantMax      int
		wantFolge              string
		wantFehler             bool
	}{
		{name: "Standard klassisch", wantVariante: "klassisch", wantZiel: "chips", wantMax: 6, wantFolge: "jacke,oberteil,strümpfe,hose,schuhe,accessoire"},
		{name: "Standard strip", variante: "strip", wantVariante: "strip", wantZiel: "kleidung", wantMax: 6, wantFolge: "jacke,oberteil,strümpfe,hose,schuhe,accessoire"},
		{name: "Strip mit Ziel", variante: "strip", ziel: "siege", zielwert: 4, kleidung: 3, reihenfolge: "hausordnung", wantVariante: "strip", wantZiel: "siege", wantWert: 4, wantMax: 3, wantFolge: "jacke,schuhe,strümpfe,hose,oberteil,accessoire"},
		{name: "Runden klassisch", ziel: "runden", zielwert: 7, wantVariante: "klassisch", wantZiel: "runden", wantWert: 7, wantMax: 6, wantFolge: "jacke,oberteil,strümpfe,hose,schuhe,accessoire"},
		{name: "Eigene Reihenfolge", variante: "strip", kleidung: 4, reihenfolge: []any{"hose", "jacke", "strümpfe", "hose"}, wantVariante: "strip", wantZiel: "kleidung", wantMax: 3, wantFolge: "hose,jacke,strümpfe"},
		{name: "Kleidung über Vorrat gekappt", variante: "strip", kleidung: 5, reihenfolge: "hose,jacke", wantVariante: "strip", wantZiel: "kleidung", wantMax: 2, wantFolge: "hose,jacke"},
		{name: "Unbekannte Variante", variante: "joker", wantFehler: true},
		{name: "Chipsziel bei Strip", variante: "strip", ziel: "chips", wantFehler: true},
		{name: "Kleidungsziel klassisch", variante: "klassisch", ziel: "kleidung", wantFehler: true},
		{name: "Siege zu hoch", ziel: "siege", zielwert: 21, wantFehler: true},
		{name: "Runden zu hoch", ziel: "runden", zielwert: 51, wantFehler: true},
		{name: "Kleidung zu viel", kleidung: 7, wantFehler: true},
		{name: "Unbekanntes Teil", variante: "strip", reihenfolge: "jacke,maske", wantFehler: true},
		{name: "Leere Reihenfolge", variante: "strip", reihenfolge: []any{}, wantFehler: true},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			r, meldung := pokerRegelnLesen(tc.variante, tc.ziel, tc.zielwert, tc.kleidung, tc.reihenfolge)
			if tc.wantFehler {
				if meldung == "" {
					t.Fatalf("Fehler erwartet, bekommen: %+v", r)
				}
				return
			}
			if meldung != "" {
				t.Fatalf("unerwarteter Fehler: %s", meldung)
			}
			if r.Variante != tc.wantVariante || r.Ziel != tc.wantZiel || r.Zielwert != tc.wantWert || r.KleidungMax != tc.wantMax {
				t.Fatalf("Regeln = %+v", r)
			}
			if got := strings.Join(r.Reihenfolge, ","); got != tc.wantFolge {
				t.Fatalf("Reihenfolge = %q, erwartet %q", got, tc.wantFolge)
			}
		})
	}
}

func TestPokerStripKleidungFortschritt(t *testing.T) {
	g := pokerTestSpiel(t, 3, "strip", "", 0, 3, nil)
	for i, p := range g.Spieler {
		if p.KleidungStart != 3 || len(p.Kleidung) != 3 {
			t.Fatalf("Spieler %d startet nicht mit 3 Teilen: %+v", i, p)
		}
	}
	// Eindeutiger Sieger: Gewinner behält alles, die anderen legen das erste Teil ab.
	if pokerRundeAuswerten(g, []int64{50, 20, 10}) {
		t.Fatal("Partie darf nicht enden")
	}
	if g.LetzteRunde == nil || g.LetzteRunde.Gleichstand || g.LetzteRunde.SiegerName != "A" {
		t.Fatalf("Rundenergebnis = %+v", g.LetzteRunde)
	}
	if got := pokerTestKleidung(&g.Spieler[0]); got != "jacke,oberteil,strümpfe" {
		t.Fatalf("Sieger-Kleidung = %q", got)
	}
	if got := pokerTestKleidung(&g.Spieler[1]); got != "oberteil,strümpfe" {
		t.Fatalf("Verlierer 1 Kleidung = %q", got)
	}
	if got := pokerTestKleidung(&g.Spieler[2]); got != "oberteil,strümpfe" {
		t.Fatalf("Verlierer 2 Kleidung = %q", got)
	}
	if g.Spieler[0].RundenGewonnen != 1 || g.Spieler[1].Verloren != 1 || g.Spieler[2].Verloren != 1 {
		t.Fatalf("Fortschritt falsch: %+v", g.Spieler)
	}
	if len(g.LetzteRunde.Abgelegt) != 2 {
		t.Fatalf("Abgelegt = %+v", g.LetzteRunde.Abgelegt)
	}

	// Gleichstand: niemand legt etwas ab, keiner bekommt einen Rundensieg.
	vorher := []string{pokerTestKleidung(&g.Spieler[0]), pokerTestKleidung(&g.Spieler[1]), pokerTestKleidung(&g.Spieler[2])}
	if pokerRundeAuswerten(g, []int64{20, 40, 40}) {
		t.Fatal("Partie darf nicht enden")
	}
	if g.LetzteRunde == nil || !g.LetzteRunde.Gleichstand || len(g.LetzteRunde.Abgelegt) != 0 {
		t.Fatalf("Gleichstand nicht erkannt: %+v", g.LetzteRunde)
	}
	for i := range g.Spieler {
		if got := pokerTestKleidung(&g.Spieler[i]); got != vorher[i] {
			t.Fatalf("Spieler %d verliert bei Gleichstand: %q statt %q", i, got, vorher[i])
		}
	}
	if g.Spieler[0].RundenGewonnen != 1 || g.Spieler[1].RundenGewonnen != 0 || g.Spieler[2].RundenGewonnen != 0 {
		t.Fatalf("Rundensiege bei Gleichstand falsch: %+v", g.Spieler)
	}
	if g.RundenGespielt != 2 {
		t.Fatalf("RundenGespielt = %d", g.RundenGespielt)
	}
}

func TestPokerStripZielKleidungBeendet(t *testing.T) {
	g := pokerTestSpiel(t, 2, "strip", "", 0, 1, "jacke")
	// Gleichstand bei einem Teil: nichts passiert.
	if pokerRundeAuswerten(g, []int64{10, 10}) {
		t.Fatal("Gleichstand darf nicht beenden")
	}
	if len(g.Spieler[0].Kleidung) != 1 || len(g.Spieler[1].Kleidung) != 1 {
		t.Fatal("Gleichstand hat Kleidung gekostet")
	}
	// B gewinnt: A verliert das letzte Teil, Partie endet.
	if !pokerRundeAuswerten(g, []int64{5, 9}) {
		t.Fatal("Ende erwartet, wenn alle Kleidungsstücke verloren sind")
	}
	if g.Status != "ende" || g.Gewinner != "B" {
		t.Fatalf("Status/Gewinner = %q/%q", g.Status, g.Gewinner)
	}
	if len(g.Spieler[0].Kleidung) != 0 || g.Spieler[0].Verloren != 1 || g.LetzteRunde.Abgelegt[0].Item != "jacke" {
		t.Fatalf("A Garderobe/Ergebnis = %+v / %+v", g.Spieler[0], g.LetzteRunde)
	}
	if !strings.Contains(strings.ToLower(g.Note), "alle kleidungsstücke verloren") {
		t.Fatalf("Hinweis fehlt: %q", g.Note)
	}
}

func TestPokerZieleSiegeUndRunden(t *testing.T) {
	// Siege: klassisch bis 2 gewonnene Runden.
	g := pokerTestSpiel(t, 2, "klassisch", "siege", 2, 0, nil)
	if pokerRundeAuswerten(g, []int64{30, 10}) {
		t.Fatal("Siegziel zu früh beendet")
	}
	if !pokerRundeAuswerten(g, []int64{30, 10}) {
		t.Fatal("Siegziel nicht beendet")
	}
	if g.Status != "ende" || g.Gewinner != "A" || g.Spieler[0].RundenGewonnen != 2 {
		t.Fatalf("Siegziel: %+v / %q", g.Spieler[0], g.Gewinner)
	}

	// Feste Rundenzahl mit Gleichstand an der Spitze.
	g = pokerTestSpiel(t, 2, "klassisch", "runden", 2, 0, nil)
	if pokerRundeAuswerten(g, []int64{30, 10}) {
		t.Fatal("Rundenziel zu früh beendet")
	}
	if !pokerRundeAuswerten(g, []int64{10, 30}) {
		t.Fatal("Rundenziel nicht beendet")
	}
	if g.Status != "ende" || g.Gewinner != "Gleichstand" || g.RundenGespielt != 2 {
		t.Fatalf("Rundenziel Gleichstand: Status %q, Gewinner %q, Runden %d", g.Status, g.Gewinner, g.RundenGespielt)
	}

	// Feste Rundenzahl mit klarem Sieger nach Rundensiegen (nicht Chips).
	g = pokerTestSpiel(t, 2, "klassisch", "runden", 2, 0, nil)
	pokerRundeAuswerten(g, []int64{30, 10})
	pokerRundeAuswerten(g, []int64{30, 10})
	if g.Status != "ende" || g.Gewinner != "A" || g.Spieler[0].RundenGewonnen != 2 {
		t.Fatalf("Rundenziel Sieger: Status %q, Gewinner %q", g.Status, g.Gewinner)
	}

	// Strip mit Siegziel: Gewinner bekommt Rundensieg, andere verlieren Kleidung.
	g = pokerTestSpiel(t, 2, "strip", "siege", 2, 2, nil)
	pokerRundeAuswerten(g, []int64{30, 10})
	if len(g.Spieler[1].Kleidung) != 1 || g.Spieler[0].RundenGewonnen != 1 {
		t.Fatalf("Strip-Siegziel Fortschritt: %+v", g.Spieler)
	}
	if !pokerRundeAuswerten(g, []int64{30, 10}) {
		t.Fatal("Strip-Siegziel nicht beendet")
	}
	if g.Gewinner != "A" {
		t.Fatalf("Strip-Siegziel Gewinner = %q", g.Gewinner)
	}
}

func TestPokerAussteigen(t *testing.T) {
	g := pokerTestSpiel(t, 3, "strip", "kleidung", 0, 3, nil)
	g.Runde = "showdown"
	room := &Room{Poker: g}
	if nr, meldung := pokerAktion(room, "b", "aussteigen", 0); nr != 0 || meldung != "" {
		t.Fatalf("Aussteigen b: %d %s", nr, meldung)
	}
	if !g.Spieler[1].Ausgestiegen || g.Status != "active" || pokerMitAusgestiegen(g) != 2 {
		t.Fatalf("Nach b aussteigen: Status %q, ausgestiegen=%v", g.Status, g.Spieler[1].Ausgestiegen)
	}
	// Bei der Wertung wird der Ausgestiegene nicht mehr bestraft.
	pokerRundeAuswerten(g, []int64{10, 99, 5})
	if len(g.Spieler[1].Kleidung) != 3 || g.LetzteRunde.SiegerName != "A" {
		t.Fatalf("Ausgestiegener wurde gewertet: %+v / %+v", g.Spieler[1], g.LetzteRunde)
	}
	if nr, meldung := pokerAktion(room, "c", "aussteigen", 0); nr != 0 || meldung != "" {
		t.Fatalf("Aussteigen c: %d %s", nr, meldung)
	}
	if g.Status != "ende" || g.Gewinner != "A" {
		t.Fatalf("Nach c aussteigen: Status %q, Gewinner %q", g.Status, g.Gewinner)
	}
	// Doppeltes Aussteigen und Unbeteiligte werden abgewiesen.
	if _, meldung := pokerAktion(room, "c", "aussteigen", 0); meldung == "" {
		t.Fatal("Doppeltes Aussteigen muss abgelehnt werden")
	}
	if _, meldung := pokerAktion(room, "x", "aussteigen", 0); meldung == "" {
		t.Fatal("Unbeteiligter muss abgelehnt werden")
	}
}

func TestPokerOnlineStripErstellenBeitretenStarten(t *testing.T) {
	code, ids := mpRaum(t, "pokerstrip", 3)
	nr, text := mpAktion(t, "poker", code, "create", ids[0], map[string]any{
		"startchips": 1000, "blinds": "10/20",
		"variante": "strip", "ziel": "standard", "zielwert": 4,
		"kleidung": 4, "reihenfolge": "hausordnung",
	})
	if nr != http.StatusOK {
		t.Fatalf("create: %d %s", nr, text)
	}
	for _, id := range ids[1:] {
		if nr, text := mpAktion(t, "poker", code, "join", id, nil); nr != http.StatusOK {
			t.Fatalf("join %s: %d %s", id, nr, text)
		}
	}
	if nr, text := mpAktion(t, "poker", code, "start", ids[0], nil); nr != http.StatusOK {
		t.Fatalf("start: %d %s", nr, text)
	}

	mu.Lock()
	g := rooms[code].Poker
	mu.Unlock()
	if g == nil || g.Status != "active" || g.Variante != "strip" || g.Ziel != "kleidung" || g.KleidungMax != 4 {
		t.Fatalf("Spielstand nach Start: %+v", g)
	}
	if got := strings.Join(g.Reihenfolge, ","); got != "jacke,schuhe,strümpfe,hose,oberteil,accessoire" {
		t.Fatalf("Reihenfolge = %q", got)
	}
	for i, p := range g.Spieler {
		if got := pokerTestKleidung(&p); got != "jacke,schuhe,strümpfe,hose" || p.KleidungStart != 4 {
			t.Fatalf("Spieler %d Garderobe = %q (Start %d)", i, got, p.KleidungStart)
		}
	}

	// Ansicht für einen Spieler enthält Variante, Garderobe und Ziel, aber keine fremden Karten.
	sicht := pokerAnsicht(g, ids[0])
	roh, _ := json.Marshal(sicht)
	if !strings.Contains(string(roh), "\"kleidung\":[\"jacke\",\"schuhe\",\"strümpfe\",\"hose\"]") {
		t.Fatalf("Ansicht ohne Garderobe: %s", roh)
	}
	for i, p := range sicht.Spieler {
		if i > 0 && len(p.Hand) != 0 && g.Runde != "showdown" {
			t.Fatalf("Fremde Hand sichtbar bei Spieler %d", i)
		}
	}

	// Nach Partieende setzt reset Variante, Ziel und Garderobe zurück.
	mu.Lock()
	g.Status = "ende"
	rooms[code].Poker = g
	mu.Unlock()
	if nr, text := mpAktion(t, "poker", code, "reset", ids[0], nil); nr != http.StatusOK {
		t.Fatalf("reset: %d %s", nr, text)
	}
	mu.Lock()
	neu := rooms[code].Poker
	mu.Unlock()
	if neu.Status != "invited" || neu.Variante != "strip" || neu.Ziel != "kleidung" || neu.KleidungMax != 4 {
		t.Fatalf("Reset verliert Einstellungen: %+v", neu)
	}
	for _, p := range neu.Spieler {
		if len(p.Kleidung) != 4 || p.RundenGewonnen != 0 || p.Verloren != 0 || p.Ausgestiegen {
			t.Fatalf("Reset Garderobe/Fortschritt: %+v", p)
		}
	}
}

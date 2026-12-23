package main

import (
	"reflect"
	"strconv"
	"testing"
	"time"
)

// baccaraTestTisch baut einen Tisch in der Setzphase; Kasse je Spieler in Cent.
func baccaraTestTisch(kassen []int) *BaccaraGame {
	g := &BaccaraGame{
		ID: "BA-TEST", HostID: "p1", Status: "setzen", Runde: 1,
		Ergebnisse: []BaccaraErgebnis{}, Verlauf: []string{}, Historie: []BaccaraHistorie{},
	}
	for i, kasse := range kassen {
		p := baccaraNeuerSpieler("p"+strconv.Itoa(i+1), "Spieler"+strconv.Itoa(i+1))
		p.Kasse = kasse
		g.Spieler = append(g.Spieler, p)
	}
	return g
}

func baccaraTestRoom(g *BaccaraGame) *Room {
	room := &Room{Code: "BA-TEST", Created: time.Now(), Players: map[string]Player{}}
	for _, p := range g.Spieler {
		room.Players[p.ID] = Player{Name: p.Name, Last: time.Now(), LastAction: time.Now()}
	}
	room.Baccara = g
	return room
}

// baccaraTestAblauf lässt alle sichtbaren Schritte durchlaufen.
func baccaraTestAblauf(g *BaccaraGame) {
	jetzt := time.Now()
	for i := 0; i < 8 && g.Status == "spiel"; i++ {
		jetzt = jetzt.Add(2 * time.Second)
		baccaraAblaufTreiben(g, jetzt)
	}
}

// baccaraTestStapel liefert einen Schuh mit den gewünschten ersten Karten und
// genug Füllkarten, damit nicht neu gemischt wird.
func baccaraTestStapel(vorne []int) []int {
	stapel := append([]int{}, vorne...)
	for len(stapel) < 30 {
		stapel = append(stapel, 0)
	}
	return stapel
}

// Karten-IDs: Farbe*13 + (Rang-1); Farbe 0 Kreuz, 1 Pik, 2 Herz, 3 Karo.
func baccaraTestKarte(rang, farbe int) int { return farbe*13 + rang - 1 }

func TestBaccaraLeererTischOhnePanik(t *testing.T) {
	room := &Room{}
	if baccaraBotTreiben(room, time.Now()) {
		t.Fatal("Bot meldet Zug ohne Tisch")
	}
	if baccaraAblaufTreiben(nil, time.Now()) {
		t.Fatal("Ablauf meldet Schritt ohne Tisch")
	}
}

func TestBaccaraAuszahlungen(t *testing.T) {
	faelle := []struct {
		ziel, ergebnis, ausgang string
		einsatz, netto, prov    int
	}{
		{"spieler", "spieler", "gewonnen", 100, 100, 0},
		{"bank", "bank", "gewonnen", 100, 95, 5},
		{"bank", "bank", "gewonnen", 50, 48, 2},
		{"bank", "bank", "gewonnen", 10, 10, 0},
		{"spieler", "bank", "verloren", 100, -100, 0},
		{"bank", "spieler", "verloren", 100, -100, 0},
		{"unentschieden", "unentschieden", "gewonnen", 100, 800, 0},
		{"unentschieden", "spieler", "verloren", 100, -100, 0},
		{"spieler", "unentschieden", "gleichstand", 100, 0, 0},
		{"bank", "unentschieden", "gleichstand", 100, 0, 0},
	}
	for _, f := range faelle {
		aus, netto, prov := baccaraGewinn(f.ziel, f.einsatz, f.ergebnis)
		if aus != f.ausgang || netto != f.netto || prov != f.prov {
			t.Fatalf("%s auf %d bei %s: %s/%d/%d statt %s/%d/%d",
				f.ziel, f.einsatz, f.ergebnis, aus, netto, prov, f.ausgang, f.netto, f.prov)
		}
	}
}

func TestBaccaraNeueRundeOhneGeldBeendetPartie(t *testing.T) {
	g := baccaraTestTisch([]int{5, 5})
	baccaraNeueRunde(g)
	if g.Status != "ende" {
		t.Fatalf("Status falsch: %q statt ende", g.Status)
	}
	if g.Sieger == "" || g.Note == "" {
		t.Fatalf("kein Sieger/Hinweis am Ende: %q / %q", g.Sieger, g.Note)
	}
}

// Naturel Spieler 9 gegen Bank 8: keine dritte Karte, Auszahlung 1:1.
func TestBaccaraNaturelSpielerGewinnt(t *testing.T) {
	// Spieler: 4♣ + 5♠ = 9, Bank: 3♥ + 5♦ = 8.
	g := baccaraTestTisch([]int{1000, 1000})
	g.HostID = "p1"
	g.Stapel = baccaraTestStapel([]int{
		baccaraTestKarte(4, 0), baccaraTestKarte(3, 2),
		baccaraTestKarte(5, 1), baccaraTestKarte(5, 3),
	})
	room := baccaraTestRoom(g)
	if nr, m := baccaraAktion(room, "p1", "setzen", 100, "spieler"); nr != 0 {
		t.Fatalf("setzen p1: %d %s", nr, m)
	}
	if nr, m := baccaraAktion(room, "p2", "setzen", 100, "bank"); nr != 0 {
		t.Fatalf("setzen p2: %d %s", nr, m)
	}
	if !baccaraAlleGesetzt(g) {
		t.Fatal("alleGesetzt falsch")
	}
	if nr, m := baccaraAktion(room, "p1", "geben", 0, ""); nr != 0 {
		t.Fatalf("geben: %d %s", nr, m)
	}
	if g.Status != "spiel" {
		t.Fatalf("Status nach Geben: %q", g.Status)
	}
	p1 := g.Spieler[0].Kasse
	if p1 != 900 {
		t.Fatalf("Kasse nach Einsatz: %d statt 900", p1)
	}
	baccaraTestAblauf(g)
	if g.Status != "runde" {
		t.Fatalf("Status nach Ablauf: %q", g.Status)
	}
	if len(g.SpielerKarten) != 2 || len(g.BankKarten) != 2 {
		t.Fatalf("Karten falsch: %v / %v", g.SpielerKarten, g.BankKarten)
	}
	a := baccaraAnsicht(g)
	if a.SpielerPunkte != 9 || a.BankPunkte != 8 || a.Ausgang != "spieler" {
		t.Fatalf("Ansicht: %d:%d %q", a.SpielerPunkte, a.BankPunkte, a.Ausgang)
	}
	if len(g.Historie) != 1 || len(g.Verlauf) < 4 {
		t.Fatalf("Historie/Verlauf fehlt: %d / %d", len(g.Historie), len(g.Verlauf))
	}
	if g.Spieler[0].Kasse != 1100 || g.Spieler[1].Kasse != 900 {
		t.Fatalf("Kassen nach Spieler-Sieg: %d / %d", g.Spieler[0].Kasse, g.Spieler[1].Kasse)
	}
	if e := g.Ergebnisse[0]; e.Ausgang != "gewonnen" || e.Netto != 100 || e.Provision != 0 {
		t.Fatalf("Ergebnis p1: %+v", e)
	}
	if e := g.Ergebnisse[1]; e.Ausgang != "verloren" || e.Netto != -100 {
		t.Fatalf("Ergebnis p2: %+v", e)
	}
}

// Bank gewinnt 7:6, Bank-Wette zahlt 1:1 minus 5 % Provision.
func TestBaccaraBankGewinntMitProvision(t *testing.T) {
	// Spieler: 2♣ + 4♠ = 6 (steht), Bank: 3♥ + 4♦ = 7 (steht).
	g := baccaraTestTisch([]int{1000, 1000})
	g.Stapel = baccaraTestStapel([]int{
		baccaraTestKarte(2, 0), baccaraTestKarte(3, 2),
		baccaraTestKarte(4, 1), baccaraTestKarte(4, 3),
	})
	room := baccaraTestRoom(g)
	if nr, m := baccaraAktion(room, "p1", "setzen", 100, "bank"); nr != 0 {
		t.Fatalf("setzen p1: %d %s", nr, m)
	}
	if nr, m := baccaraAktion(room, "p2", "setzen", 100, "spieler"); nr != 0 {
		t.Fatalf("setzen p2: %d %s", nr, m)
	}
	if nr, m := baccaraAktion(room, "p1", "geben", 0, ""); nr != 0 {
		t.Fatalf("geben: %d %s", nr, m)
	}
	baccaraTestAblauf(g)
	if g.Ausgang != "bank" || baccaraPunkte(g.SpielerKarten) != 6 || baccaraPunkte(g.BankKarten) != 7 {
		t.Fatalf("Ausgang: %q %d:%d", g.Ausgang, baccaraPunkte(g.SpielerKarten), baccaraPunkte(g.BankKarten))
	}
	if len(g.SpielerKarten) != 2 || len(g.BankKarten) != 2 {
		t.Fatalf("es wurde unerwartet eine dritte Karte gezogen: %v / %v", g.SpielerKarten, g.BankKarten)
	}
	if g.Spieler[0].Kasse != 1095 {
		t.Fatalf("Bank-Gewinn mit Provision falsch: %d statt 1095", g.Spieler[0].Kasse)
	}
	if e := g.Ergebnisse[0]; e.Netto != 95 || e.Provision != 5 || e.Ziel != "bank" || e.Ausgang != "gewonnen" {
		t.Fatalf("Ergebnis Bank: %+v", e)
	}
	if g.Spieler[1].Kasse != 900 {
		t.Fatalf("Spieler-Kasse falsch: %d", g.Spieler[1].Kasse)
	}
}

// Unentschieden 9:9: Spieler-Wetten gehen zurück, Unentschieden zahlt 8:1.
func TestBaccaraUnentschieden(t *testing.T) {
	// Spieler: 2♣ + 3♠ = 5, zieht 4♥ → 9; Bank: 2♥ + 2♦ = 4, zieht 5♣ → 9.
	g := baccaraTestTisch([]int{1000, 1000, 1000})
	g.Stapel = baccaraTestStapel([]int{
		baccaraTestKarte(2, 0), baccaraTestKarte(2, 2),
		baccaraTestKarte(3, 1), baccaraTestKarte(2, 3),
		baccaraTestKarte(4, 0), baccaraTestKarte(5, 0),
	})
	room := baccaraTestRoom(g)
	if nr, m := baccaraAktion(room, "p1", "setzen", 100, "unentschieden"); nr != 0 {
		t.Fatalf("setzen p1: %d %s", nr, m)
	}
	if nr, m := baccaraAktion(room, "p2", "setzen", 100, "spieler"); nr != 0 {
		t.Fatalf("setzen p2: %d %s", nr, m)
	}
	if nr, m := baccaraAktion(room, "p3", "setzen", 100, "bank"); nr != 0 {
		t.Fatalf("setzen p3: %d %s", nr, m)
	}
	if nr, m := baccaraAktion(room, "p1", "geben", 0, ""); nr != 0 {
		t.Fatalf("geben: %d %s", nr, m)
	}
	baccaraTestAblauf(g)
	if g.Status != "runde" || g.Ausgang != "unentschieden" || baccaraPunkte(g.SpielerKarten) != 9 || baccaraPunkte(g.BankKarten) != 9 {
		t.Fatalf("Ergebnis: %q %q %d:%d", g.Status, g.Ausgang, baccaraPunkte(g.SpielerKarten), baccaraPunkte(g.BankKarten))
	}
	if len(g.SpielerKarten) != 3 || len(g.BankKarten) != 3 {
		t.Fatalf("dritte Karten fehlen: %v / %v", g.SpielerKarten, g.BankKarten)
	}
	if g.Spieler[0].Kasse != 1800 {
		t.Fatalf("Unentschieden-Auszahlung falsch: %d statt 1800", g.Spieler[0].Kasse)
	}
	if g.Spieler[1].Kasse != 1000 || g.Spieler[2].Kasse != 1000 {
		t.Fatalf("Einsätze bei Gleichstand nicht zurück: %d / %d", g.Spieler[1].Kasse, g.Spieler[2].Kasse)
	}
}

// Dritte Karte des Spielers und danach der Bank nach Tableau; mehrere Runden.
func TestBaccaraDritteKarteUndMehrereRunden(t *testing.T) {
	// Runde 1: Spieler 2♣+3♠=5 zieht 4♥ → 9; Bank 2♥+2♦=4, dritte Karte 4
	// erlaubt Zug, Bank zieht 5♣ → 9 (Unentschieden).
	g := baccaraTestTisch([]int{1000, 1000})
	g.Stapel = baccaraTestStapel([]int{
		baccaraTestKarte(2, 0), baccaraTestKarte(2, 2),
		baccaraTestKarte(3, 1), baccaraTestKarte(2, 3),
		baccaraTestKarte(4, 0), baccaraTestKarte(5, 0),
	})
	room := baccaraTestRoom(g)
	_, _ = baccaraAktion(room, "p1", "setzen", 50, "spieler")
	_, _ = baccaraAktion(room, "p2", "setzen", 20, "bank")
	if nr, m := baccaraAktion(room, "p1", "geben", 0, ""); nr != 0 {
		t.Fatalf("geben R1: %d %s", nr, m)
	}
	// Schritt 1 nach Pause: Spieler zieht.
	if !baccaraAblaufTreiben(g, time.Now().Add(2*time.Second)) {
		t.Fatal("Spieler-Schritt lief nicht")
	}
	if len(g.SpielerKarten) != 3 || len(g.BankKarten) != 2 {
		t.Fatalf("nach Spielerzug: %v / %v", g.SpielerKarten, g.BankKarten)
	}
	// Schritt 2: Bank zieht (dritte Karte 4).
	if !baccaraAblaufTreiben(g, time.Now().Add(4*time.Second)) {
		t.Fatal("Bank-Schritt lief nicht")
	}
	if len(g.BankKarten) != 3 {
		t.Fatalf("Bank zog nicht: %v", g.BankKarten)
	}
	// Schritt 3: Abrechnung.
	if !baccaraAblaufTreiben(g, time.Now().Add(6*time.Second)) {
		t.Fatal("Abrechnung lief nicht")
	}
	if g.Status != "runde" || len(g.Historie) != 1 {
		t.Fatalf("Runde 1 nicht abgerechnet: %q %d", g.Status, len(g.Historie))
	}
	if !reflect.DeepEqual(g.Verlauf[2][:14], "Spieler zieht ") {
		t.Logf("Verlauf: %v", g.Verlauf)
	}

	// Runde 2: neue Karten, Bank gewinnt 7:6 – Bankprovision 5 %.
	g.Stapel = baccaraTestStapel([]int{
		baccaraTestKarte(2, 0), baccaraTestKarte(3, 2),
		baccaraTestKarte(4, 1), baccaraTestKarte(4, 3),
	})
	if nr, m := baccaraAktion(room, "p1", "naechste", 0, ""); nr != 0 {
		t.Fatalf("naechste: %d %s", nr, m)
	}
	if g.Status != "setzen" || g.Runde != 2 || len(g.SpielerKarten) != 0 || len(g.Historie) != 1 {
		t.Fatalf("Runde 2 nicht vorbereitet: %q R%d Karten %d Hist %d", g.Status, g.Runde, len(g.SpielerKarten), len(g.Historie))
	}
	if g.Spieler[0].Einsatz != 0 || g.Spieler[1].Einsatz != 0 {
		t.Fatal("Einsätze der Vorrunde nicht zurückgesetzt")
	}
	if nr, m := baccaraAktion(room, "p1", "setzen", 100, "bank"); nr != 0 {
		t.Fatalf("setzen R2 p1: %d %s", nr, m)
	}
	if nr, m := baccaraAktion(room, "p2", "setzen", 100, "spieler"); nr != 0 {
		t.Fatalf("setzen R2 p2: %d %s", nr, m)
	}
	if nr, m := baccaraAktion(room, "p1", "geben", 0, ""); nr != 0 {
		t.Fatalf("geben R2: %d %s", nr, m)
	}
	baccaraTestAblauf(g)
	if g.Status != "runde" || g.Ausgang != "bank" || len(g.Historie) != 2 {
		t.Fatalf("Runde 2 falsch: %q %q Hist %d", g.Status, g.Ausgang, len(g.Historie))
	}
	if e := g.Ergebnisse[0]; e.Netto != 95 || e.Provision != 5 {
		t.Fatalf("Provision R2 falsch: %+v", e)
	}
}

// Ungültige Aktionen werden abgelehnt: doppelt setzen, falsches Ziel, zu wenig,
// Geben ohne alle Einsätze.
func TestBaccaraUngueltigeAktionen(t *testing.T) {
	g := baccaraTestTisch([]int{1000, 1000})
	room := baccaraTestRoom(g)
	if nr, _ := baccaraAktion(room, "p1", "setzen", 100, "quatsch"); nr == 0 {
		t.Fatal("falsches Ziel angenommen")
	}
	if nr, _ := baccaraAktion(room, "p1", "setzen", 5, "spieler"); nr == 0 {
		t.Fatal("zu kleiner Einsatz angenommen")
	}
	if nr, _ := baccaraAktion(room, "p1", "setzen", 2000, "spieler"); nr == 0 {
		t.Fatal("Einsatz über Kasse angenommen")
	}
	if nr, _ := baccaraAktion(room, "p1", "geben", 0, ""); nr == 0 {
		t.Fatal("Geben ohne Einsätze angenommen")
	}
	if nr, _ := baccaraAktion(room, "p1", "setzen", 100, "spieler"); nr != 0 {
		t.Fatalf("gültiger Einsatz abgelehnt: %d", nr)
	}
	if nr, _ := baccaraAktion(room, "p1", "setzen", 100, "bank"); nr == 0 {
		t.Fatal("doppeltes Setzen angenommen")
	}
	if nr, _ := baccaraAktion(room, "p1", "geben", 0, ""); nr == 0 {
		t.Fatal("Geben ohne alle Einsätze angenommen")
	}
}

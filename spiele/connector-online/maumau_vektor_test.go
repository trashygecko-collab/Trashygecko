package main

// Prüft die Prüfregeln des Servers gegen den gemeinsamen Prüfvektor
// (../kartenspiele/maumau/maumau-vektor.json). Die Regel der Seite steht in
// maumau-regeln.js; weil die Hände bis zum Ausspielen geheim sind, bleibt der
// Server der Schiedsrichter.

import (
	"encoding/json"
	"os"
	"strings"
	"testing"
	"time"
)

type mmKarte struct {
	Suit  string `json:"suit"`
	Value string `json:"value"`
}

type mmSpielbar struct {
	Name     string   `json:"name"`
	Oben     *mmKarte `json:"oben"`
	Wunsch   string   `json:"wunsch"`
	Karte    *mmKarte `json:"karte"`
	Spielbar bool     `json:"spielbar"`
}

type mmStart struct {
	Wert    string `json:"wert"`
	Erlaubt bool   `json:"erlaubt"`
}

type mmEffekt struct {
	Wert         string `json:"wert"`
	Zieht        int    `json:"zieht"`
	Ueberspringt bool   `json:"ueberspringt"`
}

type mmVariante struct {
	Startkarten []mmStart  `json:"startkarten"`
	Effekte     []mmEffekt `json:"effekte"`
}

type mmVarianten struct {
	Hinweis    string     `json:"hinweis"`
	OhneSonder mmVariante `json:"ohneSonder"`
}

type mmVektor struct {
	Hinweis     string       `json:"hinweis"`
	Spielbar    []mmSpielbar `json:"spielbar"`
	Startkarten []mmStart    `json:"startkarten"`
	Effekte     []mmEffekt   `json:"effekte"`
	Varianten   mmVarianten  `json:"varianten"`
}

func TestMauMauVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../kartenspiele/maumau/maumau-vektor.json")
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v mmVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	if len(v.Spielbar) != 9 {
		t.Fatalf("%d Spielbar-Fälle, erwartet 9", len(v.Spielbar))
	}
	for _, f := range v.Spielbar {
		g := &MauMauGame{Wished: f.Wunsch}
		if f.Oben != nil {
			g.Top = &MauCard{Suit: f.Oben.Suit, Value: f.Oben.Value}
		}
		karte := MauCard{}
		if f.Karte != nil {
			karte = MauCard{Suit: f.Karte.Suit, Value: f.Karte.Value}
		}
		if got := maumauPlayable(g, karte); got != f.Spielbar {
			t.Fatalf("%s: %v statt %v", f.Name, got, f.Spielbar)
		}
	}
	if len(v.Startkarten) != 8 {
		t.Fatalf("%d Startkarten, erwartet 8", len(v.Startkarten))
	}
	for _, s := range v.Startkarten {
		if got := maumauStartkarte(s.Wert); got != s.Erlaubt {
			t.Fatalf("Startkarte %s: %v statt %v", s.Wert, got, s.Erlaubt)
		}
	}
	if len(v.Effekte) != 8 {
		t.Fatalf("%d Effekte, erwartet 8", len(v.Effekte))
	}
	for _, e := range v.Effekte {
		if got := maumauZiehtKarten(e.Wert); got != e.Zieht {
			t.Fatalf("Ziehen bei %s: %d statt %d", e.Wert, got, e.Zieht)
		}
		if got := maumauUeberspringt(e.Wert); got != e.Ueberspringt {
			t.Fatalf("Aussetzen bei %s: %v statt %v", e.Wert, got, e.Ueberspringt)
		}
	}
	// Variante ohne Sonderaktionen: 7 und 2 sind normale Karten, 8 setzt aus.
	ohne := v.Varianten.OhneSonder
	if len(ohne.Startkarten) != 4 {
		t.Fatalf("%d Startkarten ohne Sonderaktionen, erwartet 4", len(ohne.Startkarten))
	}
	for _, s := range ohne.Startkarten {
		if got := maumauStartkarteFuer(s.Wert, maumauVarianteOhneSonder); got != s.Erlaubt {
			t.Fatalf("Startkarte %s ohne Sonderaktionen: %v statt %v", s.Wert, got, s.Erlaubt)
		}
	}
	if len(ohne.Effekte) != 4 {
		t.Fatalf("%d Effekte ohne Sonderaktionen, erwartet 4", len(ohne.Effekte))
	}
	for _, e := range ohne.Effekte {
		if got := maumauZiehtKartenFuer(e.Wert, maumauVarianteOhneSonder); got != e.Zieht {
			t.Fatalf("Ziehen bei %s ohne Sonderaktionen: %d statt %d", e.Wert, got, e.Zieht)
		}
		if got := maumauUeberspringtFuer(e.Wert, maumauVarianteOhneSonder); got != e.Ueberspringt {
			t.Fatalf("Aussetzen bei %s ohne Sonderaktionen: %v statt %v", e.Wert, got, e.Ueberspringt)
		}
	}
	if variante, ok := maumauVarianteVon(""); !ok || variante != maumauVarianteKlassisch {
		t.Fatalf("leere Variante: %q %v statt klassisch", variante, ok)
	}
	if _, ok := maumauVarianteVon("quatsch"); ok {
		t.Fatal("unbekannte Variante wurde angenommen")
	}
}

func maumauTestRunde(variante string) *MauMauGame {
	g := &MauMauGame{ID: "V", HostID: "a", Status: "active", Phase: "playing", PendingMau: -1, Variante: variante}
	g.Players = []*MauPlayer{{ID: "a", Name: "Anna"}, {ID: "b", Name: "Bert"}, {ID: "c", Name: "Cem"}}
	for _, p := range g.Players {
		p.Hand = []MauCard{{Suit: "♣", Value: "9"}}
	}
	g.Deck = []MauCard{{Suit: "♠", Value: "A"}, {Suit: "♦", Value: "K"}, {Suit: "♣", Value: "D"}, {Suit: "♥", Value: "10"}}
	g.Top = &MauCard{Suit: "♥", Value: "9"}
	g.Current = 0
	return g
}

// Die bisherigen Regeln bleiben: 7 zieht zwei Karten und setzt aus, 8 setzt
// aus. Ohne Sonderaktionen ist die 7 normal, die 8 setzt weiter aus.
func TestMauMauEffekteJeVariante(t *testing.T) {
	fälle := []struct {
		name         string
		variante     string
		wert         string
		naechster    int
		gezogenBert  int
		noteEnthaelt string
	}{
		{"klassisch 7", "", "7", 2, 2, "zieht zwei Karten"},
		{"klassisch 8", "", "8", 2, 0, "setzt aus"},
		{"klassisch 2", "", "2", 1, 0, "ist am Zug"},
		{"ohne-sonder 7", maumauVarianteOhneSonder, "7", 1, 0, "ist am Zug"},
		{"ohne-sonder 2", maumauVarianteOhneSonder, "2", 1, 0, "ist am Zug"},
		{"ohne-sonder 8", maumauVarianteOhneSonder, "8", 2, 0, "setzt aus"},
	}
	for _, f := range fälle {
		g := maumauTestRunde(f.variante)
		maumauFinishTurn(g, 0, MauCard{Suit: "♥", Value: f.wert})
		if g.Current != f.naechster {
			t.Fatalf("%s: Zug %d statt %d", f.name, g.Current, f.naechster)
		}
		if got := len(g.Players[1].Hand) - 1; got != f.gezogenBert {
			t.Fatalf("%s: Bert hat %d Karten gezogen statt %d", f.name, got, f.gezogenBert)
		}
		if !strings.Contains(g.Note, f.noteEnthaelt) {
			t.Fatalf("%s: Notiz %q enthält %q nicht", f.name, g.Note, f.noteEnthaelt)
		}
	}
}

// Auch ohne Sonderaktionen wünscht der Bube eine Farbe, und das Spiel endet
// mit der letzten Karte.
func TestMauMauOhneSonderBubeUndEnde(t *testing.T) {
	g := maumauTestRunde(maumauVarianteOhneSonder)
	g.Top = &MauCard{Suit: "♥", Value: "9"}
	g.Players[0].Hand = []MauCard{{Suit: "♠", Value: "B"}, {Suit: "♣", Value: "9"}, {Suit: "♣", Value: "K"}}
	if code, meldung := g.maumauAktion(0, "play", 0, "", "Anna"); code != 0 {
		t.Fatalf("Bube legen: %d %s", code, meldung)
	}
	if g.Phase != "chooseSuit" {
		t.Fatalf("Phase %q statt chooseSuit", g.Phase)
	}
	if code, meldung := g.maumauAktion(0, "suit", 0, "♦", "Anna"); code != 0 {
		t.Fatalf("Farbe wählen: %d %s", code, meldung)
	}
	if g.Wished != "♦" || g.Current != 1 || g.Phase != "playing" {
		t.Fatalf("nach Wunsch: Wunsch %q, Zug %d, Phase %q", g.Wished, g.Current, g.Phase)
	}
	// Letzte Karte: Auch ohne Sonderaktionen gewinnt sie.
	g = maumauTestRunde(maumauVarianteOhneSonder)
	g.Players[0].Hand = []MauCard{{Suit: "♥", Value: "K"}}
	if code, meldung := g.maumauAktion(0, "play", 0, "", "Anna"); code != 0 {
		t.Fatalf("letzte Karte legen: %d %s", code, meldung)
	}
	if g.Status != "finished" || g.Winner != "Anna" {
		t.Fatalf("Ende fehlt: Status %q, Sieger %q", g.Status, g.Winner)
	}
}

// MAU-Fenster: mindestens fünf Sekunden Zeit, kein Zug des Nächsten davor,
// Strafe nur einmal, zweite Ansage wird abgelehnt.
func TestMauMauAnsageFensterUndStrafe(t *testing.T) {
	neu := func() *MauMauGame {
		g := &MauMauGame{ID: "M", HostID: "a", Status: "active", Phase: "playing", PendingMau: -1}
		g.Players = []*MauPlayer{{ID: "a", Name: "Anna"}, {ID: "b", Name: "Bert"}}
		g.Deck = []MauCard{{Suit: "♠", Value: "9"}, {Suit: "♦", Value: "10"}, {Suit: "♣", Value: "A"}, {Suit: "♥", Value: "7"}}
		g.Top = &MauCard{Suit: "♥", Value: "9"}
		g.Current = 0
		g.Players[0].Hand = []MauCard{{Suit: "♥", Value: "K"}, {Suit: "♥", Value: "8"}}
		g.Players[1].Hand = []MauCard{{Suit: "♠", Value: "K"}, {Suit: "♣", Value: "9"}}
		if code, meldung := g.maumauAktion(0, "play", 0, "", "Anna"); code != 0 {
			t.Fatalf("vorletzte Karte legen: %d %s", code, meldung)
		}
		return g
	}

	g := neu()
	if g.PendingMau != 0 || g.Current != 1 {
		t.Fatalf("nach dem Legen: MAU %d, Zug %d", g.PendingMau, g.Current)
	}
	if rest := time.Until(g.MauUntil); rest < 5*time.Second {
		t.Fatalf("MAU-Fenster nur noch %v – weniger als fünf Sekunden", rest)
	}
	if code, _ := g.maumauAktion(1, "play", 0, "", "Bert"); code != 409 {
		t.Fatalf("Bert konnte während offenem MAU legen: %d", code)
	}
	if code, _ := g.maumauAktion(1, "draw", 0, "", "Bert"); code != 409 {
		t.Fatalf("Bert konnte während offenem MAU ziehen: %d", code)
	}
	if vb := g.viewFor("b"); len(vb.Playable) == 0 {
		t.Fatal("Bert hat keine Karten in der Sicht")
	} else {
		for i, darf := range vb.Playable {
			if darf {
				t.Fatalf("Karte %d ist für Bert spielbar, obwohl das MAU offen ist", i)
			}
		}
	}
	// Bert erwischt Anna: zwei Strafkarten, danach darf Bert legen.
	if code, meldung := g.maumauAktion(1, "catch", 0, "", "Bert"); code != 0 {
		t.Fatalf("Erwischen: %d %s", code, meldung)
	}
	if g.PendingMau != -1 || len(g.Players[0].Hand) != 3 {
		t.Fatalf("Strafe: MAU %d, Annas Hand %d statt 3", g.PendingMau, len(g.Players[0].Hand))
	}
	if code, _ := g.maumauAktion(0, "mau", 0, "", "Anna"); code != 409 {
		t.Fatalf("MAU nach dem Erwischen angenommen: %d", code)
	}
	if code, meldung := g.maumauAktion(1, "play", 0, "", "Bert"); code != 0 {
		t.Fatalf("Bert kann nach dem Erwischen nicht legen: %d %s", code, meldung)
	}

	// Rechtzeitig MAU: Ansage gilt, ein zweites Mal wird sie abgelehnt.
	g = neu()
	if code, meldung := g.maumauAktion(0, "mau", 0, "", "Anna"); code != 0 {
		t.Fatalf("MAU: %d %s", code, meldung)
	}
	if g.PendingMau != -1 {
		t.Fatalf("MAU bleibt offen (%d)", g.PendingMau)
	}
	if code, _ := g.maumauAktion(0, "mau", 0, "", "Anna"); code != 409 {
		t.Fatalf("zweite MAU-Ansage angenommen: %d", code)
	}
	if code, meldung := g.maumauAktion(1, "play", 0, "", "Bert"); code != 0 {
		t.Fatalf("Bert kann nach Annas MAU nicht legen: %d %s", code, meldung)
	}

	// Abgelaufenes Fenster: MAU gilt als gesagt, keine Strafe.
	g = neu()
	g.MauUntil = time.Now().Add(-time.Second)
	g.maumauClearExpiredMau(time.Now())
	if g.PendingMau != -1 || len(g.Players[0].Hand) != 1 {
		t.Fatalf("Ablauf: MAU %d, Annas Hand %d", g.PendingMau, len(g.Players[0].Hand))
	}
	if code, meldung := g.maumauAktion(1, "play", 0, "", "Bert"); code != 0 {
		t.Fatalf("Bert kann nach Ablauf nicht legen: %d %s", code, meldung)
	}
}

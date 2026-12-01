package main

// Tests für den Quizmaster: Vorratsgröße, Platzhalter, Wiederholungssperre und
// die Zuordnung der Sprüche zu den Spielsituationen.

import (
	"math/rand"
	"strings"
	"testing"
	"time"
)

// Erwartete Situationen – jede muss einen Vorrat haben.
var quizModArten = []string{
	"auftakt", "richtig", "falsch", "grottig", "falschantwort", "verlust", "fuehrung",
	"gleichstand", "ende_sieg", "ende_gleich", "ende_doppel", "abgang", "zwischen", "leer",
}

func TestQuizModeratorVorrat(t *testing.T) {
	gesamt := 0
	for _, art := range quizModArten {
		texte := quizModTexte[art]
		if len(texte) < 6 {
			t.Errorf("Art %q hat nur %d Sprüche", art, len(texte))
		}
		gesehen := map[string]bool{}
		for _, text := range texte {
			if gesehen[text] {
				t.Errorf("Art %q enthält einen Text doppelt: %q", art, text)
			}
			gesehen[text] = true
		}
		gesamt += len(texte)
	}
	if gesamt < 150 {
		t.Fatalf("nur %d Sprüche, mindestens 150 gefordert", gesamt)
	}
	t.Logf("%d eigene Sprüche in %d Situationen", gesamt, len(quizModArten))
}

func TestQuizModeratorPlatzhalter(t *testing.T) {
	lage := quizModLage{Name: "Anna", Andere: "Ben", Punkte: "+100", Abstand: 25}
	for _, art := range quizModArten {
		for _, text := range quizModTexte[art] {
			fertig := quizModFuelle(text, lage)
			if strings.ContainsAny(fertig, "{}") {
				t.Errorf("Art %q: Platzhalter blieb stehen: %q", art, fertig)
			}
		}
	}
	// Ohne Angaben darf kein Loch entstehen.
	leer := quizModFuelle("{name} gegen {andere} um {punkte}, {abstand} vor", quizModLage{})
	if strings.ContainsAny(leer, "{}") || strings.Contains(leer, "  ") {
		t.Errorf("Ersatztexte fehlen: %q", leer)
	}
}

func TestQuizModeratorKeineWiederholung(t *testing.T) {
	g := &QuizGame{ID: "QTEST"}
	g.Spieler = []QuizSpieler{{ID: "a", Name: "Anna"}, {ID: "b", Name: "Ben"}}
	letzte := map[string]int{}
	for i := 1; i <= 400; i++ {
		g.quizModSage("falsch", quizModLage{Name: "Anna"})
		text := g.Moderator.Text
		if vorher, ok := letzte[text]; ok && i-vorher <= quizModFenster {
			t.Fatalf("Text nach %d Ansagen wiederholt: %q", i-vorher, text)
		}
		letzte[text] = i
	}
}

func TestQuizModeratorSituationen(t *testing.T) {
	antworten := func(g *QuizGame, wahlen ...int) {
		jetzt := time.Now()
		for i, wahl := range wahlen {
			if wahl < 0 {
				continue
			}
			w := wahl
			g.Spieler[i].Antwort = &w
			g.Spieler[i].Zeit = jetzt.Add(time.Duration(i) * time.Millisecond)
		}
		g.quizAuswerten(jetzt)
	}

	t.Run("richtig", func(t *testing.T) {
		g := quizTestSpiel(t, "tempo", quizTestFrage("f1", "Alpha"))
		richtig := g.Aktuell.Richtig
		antworten(g, richtig, -1, -1)
		if g.Moderator == nil || g.Moderator.Art != "richtig" {
			t.Fatalf("Art = %v", g.Moderator)
		}
		if !strings.Contains(g.Moderator.Text, "Anna") {
			t.Errorf("Name fehlt: %q", g.Moderator.Text)
		}
	})

	t.Run("grottig", func(t *testing.T) {
		g := quizTestSpiel(t, "tempo", quizTestFrage("f1", "Alpha"))
		falsch := (g.Aktuell.Richtig + 1) % 4
		antworten(g, -1, falsch, -1) // Ben rutscht auf -25
		if g.Spieler[1].Punkte != -25 {
			t.Fatalf("Punkte Ben = %d", g.Spieler[1].Punkte)
		}
		if g.Moderator.Art != "grottig" || !strings.Contains(g.Moderator.Text, "Ben") {
			t.Fatalf("Art/Text = %q / %q", g.Moderator.Art, g.Moderator.Text)
		}
	})

	// Zitiert der Moderator die Antwort, die wirklich gewählt wurde? Der Zufall
	// entscheidet nur, ob die Situation dran ist – gestreut wird sie deshalb
	// über viele frische Partien.
	t.Run("falschantwort", func(t *testing.T) {
		var g *QuizGame
		var zitat string
		for i := 0; i < 300; i++ {
			g = quizTestSpiel(t, "tempo", quizTestFrage("f1", "Alpha"))
			// Feste Saat je Runde: dieselbe Folge in jedem Lauf. Die Lage
			// bleibt zufällig, aber der Test hängt nicht mehr am Zufall.
			g.ModStand = &quizModStand{rng: rand.New(rand.NewSource(int64(i) + 1)), letzte: map[string]int{}}
			// Anna führt allein, damit kein Gleichstand dazwischenfunkt.
			g.Spieler[0].Punkte, g.Spieler[1].Punkte, g.Spieler[2].Punkte = 200, 100, 50
			falsch := (g.Aktuell.Richtig + 1) % 4
			zitat = g.Aktuell.Antworten[falsch]
			antworten(g, -1, falsch, -1) // Ben antwortet falsch
			if g.Moderator.Art == "falschantwort" {
				break
			}
		}
		if g.Moderator.Art != "falschantwort" {
			t.Fatalf("keine Antwortzitate in 300 Runden (zuletzt %q)", g.Moderator.Art)
		}
		if !strings.Contains(g.Moderator.Text, "„"+zitat+"“") {
			t.Errorf("Zitat fehlt: %q (erwartet %q)", g.Moderator.Text, zitat)
		}
		if !strings.Contains(g.Moderator.Text, "Ben") {
			t.Errorf("Name fehlt: %q", g.Moderator.Text)
		}
	})

	// Wer richtig antwortet, wird nicht mit seiner Antwort zitiert.
	t.Run("falschantwort_nur_bei_falsch", func(t *testing.T) {
		for i := 0; i < 100; i++ {
			g := quizTestSpiel(t, "punkte", quizTestFrage("f1", "Alpha"))
			g.Spieler[0].Punkte, g.Spieler[1].Punkte, g.Spieler[2].Punkte = 100, 100, 100
			richtig := g.Aktuell.Richtig
			antworten(g, richtig, richtig, richtig)
			if g.Moderator.Art == "falschantwort" {
				t.Fatalf("Runde %d: Zitat trotz richtiger Antworten: %q", i, g.Moderator.Text)
			}
		}
	})

	t.Run("fuehrung", func(t *testing.T) {
		g := quizTestSpiel(t, "tempo", quizTestFrage("f1", "Alpha"))
		g.Spieler[0].Punkte = 100
		g.Spieler[1].Punkte = 0
		g.Spieler[2].Punkte = 0
		richtig := g.Aktuell.Richtig
		falsch := (richtig + 1) % 4
		antworten(g, falsch, richtig, -1) // Anna -25, Ben +100
		if g.quizFuehrer() != "b" {
			t.Fatalf("Führer = %q, Punkte %d/%d", g.quizFuehrer(), g.Spieler[0].Punkte, g.Spieler[1].Punkte)
		}
		if g.Moderator.Art != "fuehrung" {
			t.Fatalf("Art = %q (%q)", g.Moderator.Art, g.Moderator.Text)
		}
		if !strings.Contains(g.Moderator.Text, "Ben") || !strings.Contains(g.Moderator.Text, "Anna") {
			t.Errorf("Namen fehlen: %q", g.Moderator.Text)
		}
	})

	t.Run("gleichstand", func(t *testing.T) {
		g := quizTestSpiel(t, "punkte", quizTestFrage("f1", "Alpha"))
		g.Spieler[0].Punkte = 100
		g.Spieler[1].Punkte = 100
		g.Spieler[2].Punkte = 0
		richtig := g.Aktuell.Richtig
		antworten(g, richtig, richtig, -1) // beide +100 -> weiter gleichauf
		if g.Moderator.Art != "gleichstand" {
			t.Fatalf("Art = %q (%q)", g.Moderator.Art, g.Moderator.Text)
		}
	})

	t.Run("ende_sieg", func(t *testing.T) {
		g := quizTestSpiel(t, "tempo", quizTestFrage("f1", "Alpha"))
		g.Spieler[0].Punkte = 300
		g.Spieler[1].Punkte = 120
		g.Spieler[2].Punkte = 40
		g.quizEnde()
		if g.Moderator.Art != "ende_sieg" {
			t.Fatalf("Art = %q (%q)", g.Moderator.Art, g.Moderator.Text)
		}
		if !strings.Contains(g.Moderator.Text, "Anna") {
			t.Errorf("Siegerin fehlt: %q", g.Moderator.Text)
		}
	})

	t.Run("ende_gleich", func(t *testing.T) {
		g := quizTestSpiel(t, "tempo", quizTestFrage("f1", "Alpha"))
		g.Spieler[0].Punkte = 150
		g.Spieler[1].Punkte = 150
		g.Spieler[2].Punkte = 150
		g.quizEnde()
		if g.Moderator.Art != "ende_gleich" {
			t.Fatalf("Art = %q (%q)", g.Moderator.Art, g.Moderator.Text)
		}
	})

	t.Run("ende_doppel", func(t *testing.T) {
		g := quizTestSpiel(t, "tempo", quizTestFrage("f1", "Alpha"))
		g.Spieler[0].Punkte = 150
		g.Spieler[1].Punkte = 150
		g.Spieler[2].Punkte = 20
		g.quizEnde()
		if g.Moderator.Art != "ende_doppel" {
			t.Fatalf("Art = %q (%q)", g.Moderator.Art, g.Moderator.Text)
		}
		if !strings.Contains(g.Moderator.Text, "Anna") || !strings.Contains(g.Moderator.Text, "Ben") {
			t.Errorf("beide Sieger fehlen: %q", g.Moderator.Text)
		}
	})

	t.Run("leer", func(t *testing.T) {
		g := quizTestSpiel(t, "tempo", quizTestFrage("f1", "Alpha"))
		antworten(g, -1, -1, -1)
		if g.Moderator.Art != "leer" {
			t.Fatalf("Art = %q (%q)", g.Moderator.Art, g.Moderator.Text)
		}
	})

	t.Run("abgang", func(t *testing.T) {
		g := quizTestSpiel(t, "tempo", quizTestFrage("f1", "Alpha"))
		quizRemoveSeat(g, "c", "Carl")
		if g.Moderator == nil || g.Moderator.Art != "abgang" || !strings.Contains(g.Moderator.Text, "Carl") {
			t.Fatalf("Art/Text = %v", g.Moderator)
		}
	})
}

// Der Moderator darf den Ablauf nicht anhalten: Nach einer Auswertung steht die
// Auflösung sofort, die Ansage hängt nur daneben.
func TestQuizModeratorAendertDenAblaufNicht(t *testing.T) {
	g := quizTestSpiel(t, "tempo", quizTestFrage("f1", "Alpha"))
	richtig := g.Aktuell.Richtig
	jetzt := time.Now()
	w := richtig
	g.Spieler[0].Antwort = &w
	g.Spieler[0].Zeit = jetzt
	g.Spieler[1].Antwort = &w
	g.Spieler[1].Zeit = jetzt
	g.Spieler[2].Antwort = &w
	g.Spieler[2].Zeit = jetzt
	g.quizAuswerten(jetzt)
	if g.Status != "aufloesung" || g.Loesung == nil || g.PauseBis.IsZero() {
		t.Fatalf("Ablauf verändert: %+v", g)
	}
	if g.Spieler[0].Punkte != 100 || g.Spieler[1].Punkte != 75 || g.Spieler[2].Punkte != 50 {
		t.Errorf("Punkte verändert: %d/%d/%d", g.Spieler[0].Punkte, g.Spieler[1].Punkte, g.Spieler[2].Punkte)
	}
}

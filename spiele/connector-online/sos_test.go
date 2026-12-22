package main

// Tests für die SOS-Serverregeln: Erkennung in allen vier Richtungen,
// mehrere gleichzeitig entstehende SOS, Mehrfachwertung, Extra-Zug, Wechsel
// ohne SOS, volles Feld, Sieg/Unentschieden und die Abwehr ungültiger Züge.

import (
	"net/http"
	"testing"
)

func sosTestSpiel(n int) *SOSGame {
	g := sosNeuesSpiel("a", "Anna", "SOSTEST")
	g.Status = "active"
	g.Phase = "menue"
	g.Spieler = append(g.Spieler, SOSSpieler{ID: "b", Name: "Ben"})
	if status, text := sosRundeStarten(g, "a", n); status != 0 {
		panic(text)
	}
	return g
}

func sosSetze(t *testing.T, g *SOSGame, wer string, feld int, b string) (int, string) {
	t.Helper()
	return sosSetzen(g, wer, feld, b)
}

func sosMussSetzen(t *testing.T, g *SOSGame, wer string, feld int, b string) {
	t.Helper()
	if status, text := sosSetze(t, g, wer, feld, b); status != 0 {
		t.Fatalf("setzen %s %d %s: %d %s", wer, feld, b, status, text)
	}
}

func sosRichtungenPruefen(t *testing.T, g *SOSGame, felder []int, buchstaben []string, erwartet int) {
	t.Helper()
	// Brett leeren und die vorgegebenen Züge abwechselnd setzen ist nicht
	// nötig: Wir schreiben die Buchstaben direkt und prüfen die letzte Folge.
	n := g.Groesse
	for i, idx := range felder {
		g.Feld[idx] = buchstaben[i]
	}
	linien := sosLinien(g.Feld, n, felder[len(felder)-1])
	if len(linien) != erwartet {
		t.Fatalf("Richtung: %d Linien, erwartet %d: %+v", len(linien), erwartet, linien)
	}
	if erwartet == 1 && (linien[0].Zellen != [3]int{felder[0], felder[1], felder[2]}) {
		t.Fatalf("falsche Zellen: %+v", linien[0])
	}
}

func TestSOSRichtungen(t *testing.T) {
	// 5×5: waagerecht (0,1,2), senkrecht (0,5,10),
	// diagonal links oben nach rechts unten (0,6,12),
	// diagonal rechts oben nach links unten (4,8,12).
	for _, tc := range []struct {
		name   string
		felder []int
	}{
		{"waagerecht", []int{0, 1, 2}},
		{"senkrecht", []int{0, 5, 10}},
		{"diagonal-lr", []int{0, 6, 12}},
		{"diagonal-rl", []int{4, 8, 12}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			g := sosTestSpiel(5)
			sosRichtungenPruefen(t, g, tc.felder, []string{"S", "O", "S"}, 1)
		})
	}
}

func TestSOSMehrereGleichzeitig(t *testing.T) {
	// 5×5, Mitte (2,2)=12 ist O, alle vier Nachbarachsen tragen S:
	// waagerecht, senkrecht und beide Diagonalen ergeben zusammen 4 SOS.
	g := sosTestSpiel(5)
	// Erst S außen herum setzen (abwechselnd, ohne SOS), dann O in die Mitte.
	// Direktes Schreiben ist für die Zählfunktion erlaubt; die Punkteregel
	// prüfen wir danach in einem echten Zug.
	for _, idx := range []int{11, 13, 7, 17, 6, 18, 8, 16} {
		g.Feld[idx] = "S"
	}
	// Die Mitte ist frei; ein Zug darauf bildet vier Folgen.
	g.Feld[12] = "O"
	linien := sosLinien(g.Feld, 5, 12)
	if len(linien) != 4 {
		t.Fatalf("4 gleichzeitige SOS erwartet, gefunden %d: %+v", len(linien), linien)
	}
	// Jede Folge hat eine eigene Zellenfolge.
	gesehen := map[[3]int]bool{}
	for _, l := range linien {
		if gesehen[l.Zellen] {
			t.Fatalf("Folge doppelt gezählt: %+v", l)
		}
		gesehen[l.Zellen] = true
		if l.Zellen[1] != 12 {
			t.Fatalf("Mitte muss das neue Feld sein: %+v", l)
		}
	}
}

func TestSOSZugPunkteUndExtraZug(t *testing.T) {
	g := sosTestSpiel(5)
	// Kein SOS: Spieler 0 setzt S, dann ist Spieler 1 am Zug.
	sosMussSetzen(t, g, "a", 0, "S")
	if g.AmZug != 1 || g.Punkte != [2]int{} {
		t.Fatalf("nach S: amZug %d Punkte %v", g.AmZug, g.Punkte)
	}
	if g.Letzte == nil || g.Letzte.Extra || g.Letzte.Punkte != 0 || len(g.Letzte.Linien) != 0 {
		t.Fatalf("letzter Zug ohne SOS: %+v", g.Letzte)
	}
	// Spieler 1 setzt O, wieder kein SOS -> Spieler 0.
	sosMussSetzen(t, g, "b", 1, "O")
	if g.AmZug != 0 || g.Punkte != [2]int{} {
		t.Fatalf("nach O: amZug %d Punkte %v", g.AmZug, g.Punkte)
	}
	// Spieler 0 setzt S -> waagerecht SOS, 1 Punkt, bleibt am Zug.
	sosMussSetzen(t, g, "a", 2, "S")
	if g.Punkte != [2]int{1, 0} || g.AmZug != 0 {
		t.Fatalf("nach SOS: amZug %d Punkte %v", g.AmZug, g.Punkte)
	}
	if g.Letzte == nil || !g.Letzte.Extra || g.Letzte.Punkte != 1 || len(g.Letzte.Linien) != 1 {
		t.Fatalf("letzter Zug mit SOS: %+v", g.Letzte)
	}
	// Bereits vorhandenes SOS wird nicht erneut gezählt: Ein anderer Zug
	// bringt keinen Punkt, auch wenn das alte SOS noch auf dem Brett steht.
	sosMussSetzen(t, g, "a", 10, "S")
	if g.Punkte != [2]int{1, 0} || g.AmZug != 1 {
		t.Fatalf("alter Treffer erneut gezählt: amZug %d Punkte %v", g.AmZug, g.Punkte)
	}
}

func TestSOSMehrfachwertungImZug(t *testing.T) {
	// 3×3: S an allen acht Außenfeldern, dann setzt Spieler 0 O in die Mitte.
	// Vorher müssen die S abwechselnd gesetzt werden, ohne SOS zu bilden;
	// das geht auf einem 5×5 leichter: Wir bauen die Stellung mit echten Zügen
	// auf einem 5×5 auf und setzen das mittlere O als echten Zug.
	g := sosTestSpiel(5)
	// Nachbarn der Mitte (12): 11,13 (waagerecht), 7,17 (senkrecht),
	// 6,18 (diag lr), 8,16 (diag rl). Abwechselnd S setzen; nach jedem S ist
	// der andere dran, keiner bildet SOS, weil keine O auf dem Brett ist.
	for _, idx := range []int{11, 13, 7, 17, 6, 18, 8, 16} {
		wer := "a"
		if g.AmZug == 1 {
			wer = "b"
		}
		// Falls das Feld schon belegt wäre, überspringen (nicht der Fall).
		sosMussSetzen(t, g, wer, idx, "S")
	}
	// Die nächste freie Außenposition ist nicht mehr nötig; das Brett hat
	// jetzt 8 S. Spieler am Zug setzt O in die Mitte: 4 SOS auf einmal.
	wer := "a"
	if g.AmZug == 1 {
		wer = "b"
	}
	vorher := g.Punkte[g.AmZug]
	sosMussSetzen(t, g, wer, 12, "O")
	sitz := 0
	if wer == "b" {
		sitz = 1
	}
	if g.Punkte[sitz]-vorher != 4 {
		t.Fatalf("4 Punkte erwartet, %d bekommen: %+v", g.Punkte[sitz]-vorher, g.Letzte)
	}
	if !g.Letzte.Extra || g.Letzte.Punkte != 4 || len(g.Letzte.Linien) != 4 {
		t.Fatalf("Mehrfachzug falsch: %+v", g.Letzte)
	}
	if g.AmZug != sitz {
		t.Fatalf("Spieler %d muss nach 4× SOS noch einmal dran sein, dran ist %d", sitz, g.AmZug)
	}
}

func TestSOSVollesFeldSiegUndUnentschieden(t *testing.T) {
	// 5×5 vollständig füllen. Die Buchstaben werden so gesetzt, dass kein SOS
	// entsteht (nur S und O in 2er-Blöcken? Einfacher: alle Felder mit S
	// füllen; S S S enthält kein SOS). Dann steht es 0:0 -> Unentschieden.
	g := sosTestSpiel(5)
	for feld := 0; feld < 25; feld++ {
		wer := "a"
		if g.AmZug == 1 {
			wer = "b"
		}
		sosMussSetzen(t, g, wer, feld, "S")
	}
	if g.Phase != "ende" || g.Sieger != 2 || g.Punkte != [2]int{} {
		t.Fatalf("Unentschieden erwartet: phase %s sieger %d punkte %v", g.Phase, g.Sieger, g.Punkte)
	}
	if status, _ := sosSetze(t, g, "a", 0, "S"); status != http.StatusConflict {
		t.Fatalf("Zug nach Ende: Status %d", status)
	}

	// Sieg: 3×3? Größen sind nur 5,6,8. Auf 5×5 zwei echte SOS für Spieler 0
	// aufbauen und den Rest mit S füllen; am Ende muss Spieler 0 gewinnen.
	g = sosTestSpiel(5)
	// Spieler 0: S(0), dann Spieler 1 setzt S(24), Spieler 0 O? Nein: Für
	// SOS braucht ein Spieler drei eigene Züge, dazwischen setzt der andere.
	// 0: S auf 0; 1: S auf 4; 0: O auf 1; 1: S auf 24; 0: S auf 2 -> SOS.
	sosMussSetzen(t, g, "a", 0, "S")
	sosMussSetzen(t, g, "b", 4, "S")
	sosMussSetzen(t, g, "a", 1, "O")
	sosMussSetzen(t, g, "b", 24, "S")
	sosMussSetzen(t, g, "a", 2, "S") // SOS, 1 Punkt, bleibt dran
	if g.Punkte != [2]int{1, 0} || g.AmZug != 0 {
		t.Fatalf("Zwischenstand: %v amZug %d", g.Punkte, g.AmZug)
	}
	// Restliche freie Felder mit S füllen (wer dran ist, setzt; kein SOS).
	for feld := 0; feld < 25; feld++ {
		if g.Feld[feld] != "" {
			continue
		}
		wer := "a"
		if g.AmZug == 1 {
			wer = "b"
		}
		sosMussSetzen(t, g, wer, feld, "S")
	}
	if g.Phase != "ende" || g.Sieger != 0 || g.Punkte != [2]int{1, 0} {
		t.Fatalf("Sieg erwartet: phase %s sieger %d punkte %v", g.Phase, g.Sieger, g.Punkte)
	}
}

func TestSOSUngueltigeZuege(t *testing.T) {
	g := sosTestSpiel(6)
	if status, _ := sosSetze(t, g, "b", 0, "S"); status != http.StatusConflict {
		t.Fatalf("fremder Zug: %d", status)
	}
	if status, _ := sosSetze(t, g, "a", 0, "X"); status != http.StatusBadRequest {
		t.Fatalf("falscher Buchstabe: %d", status)
	}
	if status, _ := sosSetze(t, g, "a", 36, "S"); status != http.StatusBadRequest {
		t.Fatalf("Feld außerhalb: %d", status)
	}
	if status, _ := sosSetze(t, g, "a", -1, "S"); status != http.StatusBadRequest {
		t.Fatalf("negatives Feld: %d", status)
	}
	sosMussSetzen(t, g, "a", 0, "S")
	// Doppelbelegung: egal wer, das Feld ist belegt.
	if status, _ := sosSetze(t, g, "b", 0, "O"); status != http.StatusConflict {
		t.Fatalf("belegtes Feld: %d", status)
	}
	if status, _ := sosSetze(t, g, "a", 1, "O"); status != http.StatusConflict {
		t.Fatalf("Zug ohne Zugrecht: %d", status)
	}
}

func TestSOSNeueRundeGroessen(t *testing.T) {
	for _, n := range []int{5, 6, 8} {
		g := sosTestSpiel(n)
		if g.Groesse != n || len(g.Feld) != n*n || len(g.Besitzer) != n*n {
			t.Fatalf("Größe %d: groesse %d feld %d besitzer %d", n, g.Groesse, len(g.Feld), len(g.Besitzer))
		}
	}
	g := sosTestSpiel(6)
	sosMussSetzen(t, g, "a", 0, "S")
	if status, _ := sosNeu(g, "a", 7); status != http.StatusBadRequest {
		t.Fatalf("ungültige Größe: %d", status)
	}
	if status, _ := sosNeu(g, "a", 8); status != 0 {
		t.Fatalf("neu 8: %d", status)
	}
	if g.Groesse != 8 || len(g.Feld) != 64 || g.AmZug != 0 || g.Punkte != [2]int{} || g.Letzte != nil {
		t.Fatalf("neu 8 nicht sauber: %+v", g)
	}
}

func TestSOSZweiSpielerGrenze(t *testing.T) {
	g := sosNeuesSpiel("a", "Anna", "SOS2")
	g.Spieler = append(g.Spieler, SOSSpieler{ID: "b", Name: "Ben"})
	if status, _ := g.sosStarten(); status != 0 {
		t.Fatalf("starten: %d", status)
	}
	if status, text := sosRundeStarten(g, "c", 6); status != http.StatusForbidden {
		t.Fatalf("dritter Spieler: %d %s", status, text)
	}
}

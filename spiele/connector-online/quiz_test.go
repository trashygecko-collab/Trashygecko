package main

// Tests für die Scherzshow: Katalog, Antwortgruppen und automatische
// Falschantworten, Punktelogik beider Modi, der Weg über die echten Routen und
// die Rechte am Frageneditor.

import (
	"encoding/json"
	"net/http"
	"os"
	"strconv"
	"strings"
	"testing"
	"time"
)

func quizTestFrage(id, antwort string) QuizFrage {
	return QuizFrage{
		ID: id, Kat: "scherz", Stufe: 2,
		Frage:      "Testfrage " + id + "?",
		Antwort:    antwort,
		Aufloesung: "Weil es lustig ist.",
	}
}

func quizTestBank(fragen ...QuizFrage) QuizBank {
	return QuizBank{
		Stand:      "2026-11-23",
		Kategorien: []QuizKategorie{{ID: "scherz", Name: "Klassische Scherzfragen"}},
		Fragen:     fragen,
	}
}

// quizTestSpiel baut eine Partie ohne Katalog drumherum: Die Fragen kommen
// direkt in den Vorrat, drei Füllerfragen liefern die falschen Antworten.
func quizTestSpiel(t *testing.T, modus string, fragen ...QuizFrage) *QuizGame {
	t.Helper()
	fueller := []QuizFrage{
		quizTestFrage("h1", "Beta"),
		quizTestFrage("h2", "Gamma"),
		quizTestFrage("h3", "Delta"),
	}
	bank := quizTestBank(append(fueller, fragen...)...)
	g := quizNeuesSpiel("a", "Anna", modus, "", len(fragen), "QTEST")
	g.Spieler = []QuizSpieler{
		{ID: "a", Name: "Anna"},
		{ID: "b", Name: "Ben"},
		{ID: "c", Name: "Carl"},
	}
	g.Bank = bank
	g.Pool = quizAntwortPool(bank)
	g.Vorrat = append([]QuizFrage(nil), fragen...)
	if len(fragen) > 0 && !g.quizNaechste(time.Now()) {
		t.Fatal("erste Frage kam nicht")
	}
	return g
}

func TestQuizKatalogIstSpielbar(t *testing.T) {
	bank, err := quizBankLaden()
	if err != nil {
		t.Fatalf("Katalog: %v", err)
	}
	if len(bank.Fragen) < 24 {
		t.Errorf("%d Fragen im Katalog, erwartet mindestens 24", len(bank.Fragen))
	}
	if len(bank.Kategorien) < 6 {
		t.Errorf("%d Kategorien, erwartet mindestens 6", len(bank.Kategorien))
	}
	for _, id := range []string{"scherz", "wortspiel", "denkfalle", "absurd", "fangfrage", "bescheuert"} {
		gefunden := false
		for _, k := range bank.Kategorien {
			if k.ID == id {
				gefunden = true
			}
		}
		if !gefunden {
			t.Errorf("Kategorie %q fehlt", id)
		}
	}
	gesehen := map[string]bool{}
	for _, f := range bank.Fragen {
		if gesehen[f.Frage] {
			t.Errorf("Fragetext doppelt: %s", f.Frage)
		}
		gesehen[f.Frage] = true
		if strings.TrimSpace(f.Antwort) == "" {
			t.Errorf("Frage %s hat keine richtige Antwort", f.ID)
		}
		if len(f.Antworten) != 0 {
			t.Errorf("Frage %s trägt noch die alten vier Antworten", f.ID)
		}
		if !quizTypBekannt(f.Typ) {
			t.Errorf("Frage %s hat keinen Antworttyp (%q)", f.ID, f.Typ)
		}
	}
	for _, k := range bank.Kategorien {
		n := 0
		for _, f := range bank.Fragen {
			if f.Kat == k.ID {
				n++
			}
		}
		if n == 0 {
			t.Errorf("Kategorie %q hat keine Frage", k.Name)
		}
	}
	// Jede Frage muss aus dem Pool vier Antworten bauen können.
	pool := quizAntwortPool(bank)
	for _, f := range bank.Fragen {
		if _, _, err := quizOptionen(f, pool); err != nil {
			t.Errorf("Frage %s ist gesperrt: %v", f.ID, err)
		}
	}
}

func TestQuizAntwortTypen(t *testing.T) {
	faelle := []struct {
		frage    QuizFrage
		erwartet string
	}{
		{QuizFrage{Frage: "Was ist ein Keks unter einem Baum?", Antwort: "Klopfsalat"}, quizTypWort},
		{QuizFrage{Frage: "Was ist ein Keks unter einem Baum?", Antwort: "Ein schattiges Plätzchen"}, quizTypGruppe},
		{QuizFrage{Frage: "Was liegt unter dem Tisch?", Antwort: "unter dem Tisch"}, quizTypGruppe},
		{QuizFrage{Frage: "Wer hat das gemacht?", Antwort: "Klaus"}, quizTypName},
		{QuizFrage{Frage: "Alle Kinder …, nur nicht {NAME}, der schaut raus.", Antwort: "Rüdiger"}, quizTypName},
		{QuizFrage{Frage: "Warum?", Antwort: "Weil er keine Schuhe hatte."}, quizTypAussage},
		{QuizFrage{Frage: "Warum?", Antwort: "Weil der Keks unter dem Baum lag."}, quizTypSatz},
		{QuizFrage{Frage: "Wie viele?", Antwort: "42"}, quizTypZahl},
		{QuizFrage{Frage: "Wie viele?", Antwort: "7"}, quizTypZahl},
		{QuizFrage{Frage: "Wie viele?", Antwort: ""}, quizTypSonstig},
	}
	for _, f := range faelle {
		if got := quizAntwortTypErkennen(f.frage); got != f.erwartet {
			t.Errorf("%q (%q): Gruppe %q, erwartet %q", f.frage.Antwort, f.frage.Frage, got, f.erwartet)
		}
	}
	// Ein gespeicherter Typ schlägt die Automatik.
	f := QuizFrage{Frage: "Wer war es?", Antwort: "Klaus", Typ: quizTypWort}
	if got := quizAntwortTyp(f); got != quizTypWort {
		t.Errorf("gespeicherter Typ ignoriert: %q", got)
	}
}

func TestQuizFalscheAntworten(t *testing.T) {
	namen := quizTestBank(
		quizTestFrage("n1", "Klaus"),
		quizTestFrage("n2", "Peter"),
		quizTestFrage("n3", "Rüdiger"),
		quizTestFrage("n4", "Kunibert"),
	)
	ziel := namen.Fragen[0]
	optionen, typ, err := quizOptionen(ziel, quizAntwortPool(namen))
	if err != nil {
		t.Fatalf("Namensfrage: %v", err)
	}
	if typ != quizTypName {
		t.Errorf("Gruppe %q, erwartet name", typ)
	}
	gesehen := map[string]bool{}
	for _, o := range optionen {
		if gesehen[strings.ToLower(o)] {
			t.Errorf("Antwort doppelt: %q", o)
		}
		gesehen[strings.ToLower(o)] = true
		if o != "Klaus" && !quizNamensListe[strings.ToLower(o)] {
			t.Errorf("Nicht-Name %q unter den Namensantworten", o)
		}
	}
	if len(optionen) != 4 || !gesehen["klaus"] {
		t.Errorf("Antworten %v – Klaus fehlt oder es sind nicht vier", optionen)
	}

	zahlen := quizTestBank(
		quizTestFrage("z1", "7"),
		quizTestFrage("z2", "42"),
		quizTestFrage("z3", "100"),
		quizTestFrage("z4", "3"),
	)
	optionen, typ, err = quizOptionen(zahlen.Fragen[1], quizAntwortPool(zahlen))
	if err != nil {
		t.Fatalf("Zahlenfrage: %v", err)
	}
	if typ != quizTypZahl {
		t.Errorf("Gruppe %q, erwartet zahl", typ)
	}
	for _, o := range optionen {
		if !quizZahlMuster.MatchString(o) {
			t.Errorf("%q ist keine Zahl", o)
		}
		if o == "42" && len(optionen) != 4 {
			t.Errorf("Antworten unvollständig: %v", optionen)
		}
	}
	// Die richtige Antwort steht genau einmal drin.
	n := 0
	for _, o := range optionen {
		if o == "42" {
			n++
		}
	}
	if n != 1 {
		t.Errorf("richtige Antwort %d-mal in %v", n, optionen)
	}
}

func TestQuizZuWenigAntwortenSperrtFrage(t *testing.T) {
	bank := quizTestBank(
		quizTestFrage("n1", "Klaus"),
		quizTestFrage("n2", "Peter"),
	)
	pool := quizAntwortPool(bank)
	if _, _, err := quizOptionen(bank.Fragen[0], pool); err == nil {
		t.Fatal("Frage mit zwei Namen wurde freigegeben")
	} else if !strings.Contains(err.Error(), "Zu wenige") {
		t.Errorf("Meldung: %v", err)
	}
	sicht := quizBankSicht(bank)
	for _, f := range bank.Fragen {
		if sicht.Vorschau[f.ID].Fehler == "" {
			t.Errorf("Frage %s zeigt keinen Hinweis", f.ID)
		}
	}
	// Auch die Partie nimmt so eine Frage nicht in den Vorrat.
	g := quizNeuesSpiel("a", "Anna", "tempo", "", 5, "QTEST")
	if meldung := g.quizStart(bank); meldung == "" {
		t.Error("Start ohne spielbare Frage wurde erlaubt")
	}
}

func TestQuizAlterStandWirdUebernommen(t *testing.T) {
	alt := QuizFrage{
		ID: "qalt", Kat: "scherz", Stufe: 1,
		Frage:      "Alte Frage?",
		Antworten:  []string{"Erste", "Zweite", "Dritte", "Vierte"},
		Richtig:    2,
		Aufloesung: "Weil es so war.",
	}
	f := quizFrageNormal(alt)
	if f.Antwort != "Dritte" {
		t.Errorf("Antwort %q, erwartet Dritte", f.Antwort)
	}
	if len(f.Antworten) != 0 || f.Richtig != 0 {
		t.Errorf("alte Antworten blieben stehen: %+v", f)
	}
}

func TestQuizFehlenderName(t *testing.T) {
	fragen := []QuizFrage{
		quizTestFrage("n1", "Klaus"),
		quizTestFrage("n2", "Peter"),
		quizTestFrage("n3", "Rüdiger"),
		quizTestFrage("n4", "Kunibert"),
	}
	for i := range fragen {
		fragen[i].Frage = "Alle Kinder gehen zum Bäcker, nur nicht {NAME}, der wartet auf den Wecker."
	}
	bank := quizTestBank(fragen...)
	g := quizNeuesSpiel("a", "Anna", "tempo", "", 1, "QTEST")
	g.Spieler = []QuizSpieler{{ID: "a", Name: "Anna"}, {ID: "b", Name: "Ben"}}
	if meldung := g.quizStart(bank); meldung != "" {
		t.Fatalf("Start: %s", meldung)
	}
	if g.Frage == nil {
		t.Fatal("keine Frage")
	}
	// Der Platzhalter wird zur Lücke – die Lösung steht nicht im Fragetext.
	if strings.Contains(g.Frage.Frage, "{NAME}") || !strings.Contains(g.Frage.Frage, "______") {
		t.Errorf("Fragetext %q zeigt die Lücke nicht", g.Frage.Frage)
	}
	gesehen := 0
	for _, a := range g.Frage.Antworten {
		if !quizNamensListe[strings.ToLower(a)] {
			t.Errorf("Nicht-Name %q unter den Antworten", a)
		}
		if a == g.Aktuell.Antwort {
			gesehen++
		}
	}
	if gesehen != 1 {
		t.Errorf("richtige Antwort %d-mal unter %v", gesehen, g.Frage.Antworten)
	}
	if g.Frage.Antworten[g.Aktuell.Richtig] != g.Aktuell.Antwort {
		t.Errorf("Richtig-Index %d zeigt auf %q, erwartet %q",
			g.Aktuell.Richtig, g.Frage.Antworten[g.Aktuell.Richtig], g.Aktuell.Antwort)
	}
}

func TestQuizTempoPunkte(t *testing.T) {
	g := quizTestSpiel(t, "tempo", quizTestFrage("q1", "Alpha"))
	richtig := g.Aktuell.Richtig
	falsch := (richtig + 1) % 4
	start := time.Now()

	if status, _ := g.quizAntwort(0, richtig, start.Add(1*time.Second)); status != 0 {
		t.Fatalf("Annas Antwort abgelehnt (%d)", status)
	}
	if status, _ := g.quizAntwort(1, falsch, start.Add(2*time.Second)); status != 0 {
		t.Fatalf("Bens Antwort abgelehnt (%d)", status)
	}
	if status, _ := g.quizAntwort(2, richtig, start.Add(3*time.Second)); status != 0 {
		t.Fatalf("Carls Antwort abgelehnt (%d)", status)
	}
	if g.Status != "aufloesung" {
		t.Fatalf("Status %q nach der letzten Antwort, erwartet aufloesung", g.Status)
	}
	if g.Spieler[0].Punkte != 100 || g.Spieler[2].Punkte != 75 {
		t.Errorf("Punkte nach Reihenfolge: Anna %d (100), Carl %d (75)",
			g.Spieler[0].Punkte, g.Spieler[2].Punkte)
	}
	if g.Spieler[1].Punkte != -25 {
		t.Errorf("Ben %d Punkte, erwartet -25 für falsch", g.Spieler[1].Punkte)
	}
	if g.Loesung == nil || g.Loesung.Richtig != richtig || g.Loesung.Text != "Alpha" {
		t.Errorf("Auflösung falsch: %+v", g.Loesung)
	}

	g2 := quizTestSpiel(t, "tempo", quizTestFrage("q2", "Alpha"), quizTestFrage("q3", "Epsilon"))
	if status, _ := g2.quizAntwort(0, 0, time.Now()); status != 0 {
		t.Fatalf("erste Antwort abgelehnt (%d)", status)
	}
	if status, _ := g2.quizAntwort(0, 1, time.Now()); status == 0 {
		t.Error("zweite Antwort auf dieselbe Frage wurde angenommen")
	}
	if status, _ := g2.quizAntwort(1, 0, time.Now().Add(g2.Zeit+time.Second)); status == 0 {
		t.Error("Antwort nach Ablauf der Frist wurde angenommen")
	}
}

func TestQuizPunkteModusOhneTempo(t *testing.T) {
	g := quizTestSpiel(t, "punkte", quizTestFrage("q1", "Alpha"))
	richtig := g.Aktuell.Richtig
	start := time.Now()
	g.quizAntwort(1, richtig, start.Add(1*time.Second))
	g.quizAntwort(0, richtig, start.Add(2*time.Second))
	quizTreiben(g, start.Add(g.Zeit+time.Second))

	if g.Status != "aufloesung" {
		t.Fatalf("Status %q, erwartet aufloesung", g.Status)
	}
	for _, i := range []int{0, 1} {
		if g.Spieler[i].Punkte != 100 {
			t.Errorf("%s: %d Punkte, erwartet 100", g.Spieler[i].Name, g.Spieler[i].Punkte)
		}
	}
	if g.Spieler[2].Punkte != 0 {
		t.Errorf("Carl ohne Antwort: %d Punkte, erwartet 0", g.Spieler[2].Punkte)
	}
}

func TestScherzshowUeberDieRouten(t *testing.T) {
	code, ids := mpRaum(t, "quizshow", 2)
	ziel := func(action string) string {
		return "/api/quiz?room=" + code + "&action=" + action
	}

	if nr, text := mpRuf(t, http.MethodPost, ziel("create"),
		map[string]any{"id": ids[0], "modus": "punkte", "runden": 2}); nr != 200 {
		t.Fatalf("create: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, ziel("join"),
		map[string]any{"id": ids[1]}); nr != 200 {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	for _, id := range ids {
		if nr, text := mpRuf(t, http.MethodPost, ziel("ready"),
			map[string]any{"id": id}); nr != 200 {
			t.Fatalf("ready: %d %.200s", nr, text)
		}
	}
	if nr, text := mpRuf(t, http.MethodPost, ziel("start"),
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("start: %d %.200s", nr, text)
	}

	status, _, stand := mpStand(t, "quiz", code, ids[1])
	if status != "spiel" {
		t.Fatalf("Status nach dem Start: %q", status)
	}
	if zeit, _ := stand["zeitMs"].(float64); zeit != 30000 {
		t.Errorf("Antwortzeit im Stand: %v ms, erwartet 30000", stand["zeitMs"])
	}
	frage, ok := stand["frage"].(map[string]any)
	if !ok {
		t.Fatalf("keine Frage im Stand: %v", stand)
	}
	if _, da := frage["richtig"]; da {
		t.Error("die richtige Antwort steht schon vor der Auflösung im Stand")
	}
	if _, da := stand["loesung"]; da {
		t.Error("die Auflösung steht schon vor der Auflösung im Stand")
	}
	antworten, _ := frage["antworten"].([]any)
	if len(antworten) != 4 {
		t.Fatalf("%d Antworten, erwartet 4", len(antworten))
	}
	// Beide Spieler dieser Runde sehen exakt dieselben vier Antworten.
	_, _, standAnders := mpStand(t, "quiz", code, ids[0])
	frageAnders, _ := standAnders["frage"].(map[string]any)
	antwortenAnders, _ := frageAnders["antworten"].([]any)
	if len(antwortenAnders) != 4 {
		t.Fatalf("zweiter Spieler sieht %d Antworten", len(antwortenAnders))
	}
	for i := range antworten {
		if antworten[i] != antwortenAnders[i] {
			t.Errorf("Antwort %d unterscheidet sich: %v / %v", i, antworten[i], antwortenAnders[i])
		}
	}
	for i := 0; i < len(antworten); i++ {
		for j := i + 1; j < len(antworten); j++ {
			if antworten[i] == antworten[j] {
				t.Errorf("Antwort %v steht doppelt", antworten[i])
			}
		}
	}

	// Beide antworten gleich – im Punktequiz bekommen beide dasselbe.
	for _, id := range ids {
		if nr, text := mpRuf(t, http.MethodPost, ziel("antwort"),
			// Eigene Punkte im Rumpf: gerechnet wird trotzdem am Server.
			map[string]any{"id": id, "wahl": 0, "punkte": map[string]any{"erste": 9999}}); nr != 200 {
			t.Fatalf("antwort: %d %.200s", nr, text)
		}
	}
	status, _, stand = mpStand(t, "quiz", code, ids[0])
	if status != "aufloesung" {
		t.Fatalf("Status nach zwei Antworten: %q", status)
	}
	// Die Runde endet mit der letzten Antwort, nicht erst nach 30 s.
	if rest, _ := stand["restMs"].(float64); rest <= 0 || rest > 7000 {
		t.Errorf("Auflösungsdauer im Stand: %v ms, erwartet 0 < x <= 7000", stand["restMs"])
	}
	loesung, ok := stand["loesung"].(map[string]any)
	if !ok {
		t.Fatalf("keine Auflösung im Stand: %v", stand)
	}
	richtig, _ := loesung["richtig"].(float64)
	if richtig < 0 || richtig > 3 {
		t.Errorf("richtige Antwort %v liegt nicht bei 0–3", richtig)
	}
	if text, _ := loesung["text"].(string); text != antworten[int(richtig)] {
		t.Errorf("Auflösung %q passt nicht zu Antwort %v", text, richtig)
	}
	spieler, _ := stand["spieler"].([]any)
	for _, roh := range spieler {
		s, _ := roh.(map[string]any)
		punkte, _ := s["punkte"].(float64)
		if punkte != 100 && punkte != -25 {
			t.Errorf("%v hat %v Punkte – der Client hat mitgerechnet", s["name"], punkte)
		}
	}

	// Zweite Frage, dann die Rangliste.
	if nr, text := mpRuf(t, http.MethodPost, ziel("weiter"),
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("weiter: %d %.200s", nr, text)
	}
	status, _, stand = mpStand(t, "quiz", code, ids[0])
	if status != "spiel" {
		t.Fatalf("Status der zweiten Frage: %q", status)
	}
	if runde, _ := stand["runde"].(float64); runde != 2 {
		t.Errorf("Runde %v, erwartet 2", runde)
	}
	for _, id := range ids {
		if nr, text := mpRuf(t, http.MethodPost, ziel("antwort"),
			map[string]any{"id": id, "wahl": 0}); nr != 200 {
			t.Fatalf("antwort (2): %d %.200s", nr, text)
		}
	}
	if nr, text := mpRuf(t, http.MethodPost, ziel("weiter"),
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("weiter zum Ende: %d %.200s", nr, text)
	}
	status, _, stand = mpStand(t, "quiz", code, ids[1])
	if status != "ende" {
		t.Fatalf("Status am Ende: %q, erwartet ende", status)
	}
	if note, _ := stand["note"].(string); !strings.Contains(note, "Unentschieden") {
		t.Errorf("Note am Ende: %q", note)
	}
	if _, da := stand["sieger"]; da {
		t.Error("bei Gleichstand steht ein Sieger im Stand")
	}
}

func TestQuizStandOhneBeitrittVerboten(t *testing.T) {
	code, _ := mpRaum(t, "quizfremd", 1)
	if nr, _ := mpRuf(t, http.MethodGet, "/api/quiz?room="+code+"&id=fremd", nil); nr != http.StatusForbidden {
		t.Errorf("GET ohne Beitritt: %d, erwartet 403", nr)
	}
	if nr, _ := mpRuf(t, http.MethodPost, "/api/quiz?room="+code+"&action=create",
		map[string]any{"id": "fremd"}); nr != http.StatusForbidden {
		t.Errorf("create ohne Beitritt: %d, erwartet 403", nr)
	}
}

func TestQuizFragenEditorBrauchtPlatz(t *testing.T) {
	pfad, err := quizBankPfad()
	if err != nil {
		t.Fatalf("Katalogpfad: %v", err)
	}
	vorher, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Katalog lesen: %v", err)
	}
	t.Cleanup(func() { _ = os.WriteFile(pfad, vorher, 0o644) })

	code, ids := mpRaum(t, "quizeditor", 1)
	// Ein echter Platz hat ein Token (kommt aus dem Beitritt); ohne dieses
	// Token weist die Hülle (withIdentity) jeden Schreibversuch ab.
	mu.Lock()
	platz := rooms[code].Players[ids[0]]
	platz.Token = "token-quizeditor"
	rooms[code].Players[ids[0]] = platz
	mu.Unlock()

	ohne := "/api/quizfragen?room=" + code + "&id=" + ids[0]
	if nr, _ := mpRuf(t, http.MethodPost, ohne, map[string]any{
		"id": ids[0], "action": "loeschen", "frageId": "q001",
	}); nr != http.StatusForbidden {
		t.Errorf("Schreiben ohne Token: %d, erwartet 403", nr)
	}

	mit := ohne + "&token=token-quizeditor"
	// Der Editor zeigt zu jeder Frage die Vorschau und die Poolgrößen.
	if nr, text := mpRuf(t, http.MethodGet, mit, nil); nr != 200 {
		t.Fatalf("Katalog lesen: %d %.200s", nr, text)
	} else {
		var sicht QuizBankSicht
		if err := json.Unmarshal([]byte(text), &sicht); err != nil {
			t.Fatalf("Sicht lesen: %v", err)
		}
		if len(sicht.Typen) < 7 {
			t.Errorf("%d Antwortgruppen, erwartet mindestens 7", len(sicht.Typen))
		}
		if len(sicht.Vorschau) != len(sicht.Fragen) {
			t.Errorf("Vorschau für %d von %d Fragen", len(sicht.Vorschau), len(sicht.Fragen))
		}
		for _, f := range sicht.Fragen {
			v := sicht.Vorschau[f.ID]
			if v.Fehler == "" && len(v.Antworten) != 4 {
				t.Errorf("Vorschau für %s hat %d Antworten", f.ID, len(v.Antworten))
			}
		}
	}

	// Der echte Katalog führt keine Namen – für die Namensprobe also erst
	// einen kleinen Namenspool anlegen (die Sicherung stellt ihn danach
	// wieder her).
	for i, name := range []string{"Klaus", "Peter", "Rüdiger"} {
		if nr, text := mpRuf(t, http.MethodPost, mit, map[string]any{
			"action": "speichern",
			"frage": map[string]any{
				"id": "qtestname" + strconv.Itoa(i), "kat": "scherz", "stufe": 1, "typ": "name",
				"frage": "Wer steht am Zaun?", "antwort": name,
				"aufloesung": "Weil er nicht durch das Tor passt.",
			},
		}); nr != 200 {
			t.Fatalf("Namenspool %d: %d %.200s", i, nr, text)
		}
	}

	neue := map[string]any{
		"id": "qtest", "kat": "scherz", "stufe": 1,
		"typ":        "name",
		"frage":      "Alle Kinder …, nur nicht {NAME}, der schaut raus.",
		"antwort":    "Kunibert",
		"aufloesung": "Weil Kunibert immer als Letzter aus dem Haus geht.",
	}
	if nr, text := mpRuf(t, http.MethodPost, mit,
		map[string]any{"action": "speichern", "frage": neue}); nr != 200 {
		t.Fatalf("speichern: %d %.200s", nr, text)
	}
	bank, err := quizBankLaden()
	if err != nil {
		t.Fatalf("Katalog nach dem Speichern: %v", err)
	}
	gefunden := false
	for _, f := range bank.Fragen {
		if f.ID == "qtest" {
			gefunden = true
			if f.Antwort != "Kunibert" || f.Typ != quizTypName {
				t.Errorf("gespeicherte Frage falsch: %+v", f)
			}
		}
	}
	if !gefunden {
		t.Fatal("gespeicherte Frage steht nicht im Katalog")
	}
	// Die Vorschau nimmt für die Namensfrage nur Namen.
	sicht := quizBankSicht(bank)
	v := sicht.Vorschau["qtest"]
	if v.Fehler != "" {
		t.Errorf("Namensfrage gesperrt: %s", v.Fehler)
	}
	// Maßstab ist der Namenspool des Katalogs (nicht die kleine
	// Erkennungsliste – Familiennamen wie Schröder stehen dort nicht).
	namenspool := map[string]bool{}
	for _, f := range bank.Fragen {
		if quizAntwortTyp(f) == quizTypName {
			namenspool[strings.ToLower(f.Antwort)] = true
		}
	}
	for _, a := range v.Antworten {
		if a != "Kunibert" && !namenspool[strings.ToLower(a)] {
			t.Errorf("Nicht-Name %q in der Namensvorschau", a)
		}
	}
	if nr, text := mpRuf(t, http.MethodPost, mit,
		map[string]any{"action": "loeschen", "frageId": "qtest"}); nr != 200 {
		t.Fatalf("löschen: %d %.200s", nr, text)
	}
	bank, err = quizBankLaden()
	if err != nil {
		t.Fatalf("Katalog nach dem Löschen: %v", err)
	}
	for _, f := range bank.Fragen {
		if f.ID == "qtest" {
			t.Fatal("gelöschte Frage steht noch im Katalog")
		}
	}
}

// TestQuizAntwortzeitUndSofortigesEnde prüft die Zeitsteuerung: höchstens 30 s
// Antwortzeit in beiden Modi, und die Runde endet sofort, sobald der letzte
// Spieler geantwortet hat – ohne die Restzeit abzuwarten.
func TestQuizAntwortzeitUndSofortigesEnde(t *testing.T) {
	for _, modus := range []string{"tempo", "punkte"} {
		g := quizTestSpiel(t, modus, quizTestFrage("z1", "Alpha"))
		if g.Zeit != 30*time.Second || g.ZeitMs != 30000 {
			t.Fatalf("%s: Antwortzeit %v (%d ms), erwartet 30 s", modus, g.Zeit, g.ZeitMs)
		}
		start := time.Now()
		richtig := g.Aktuell.Richtig
		if nr, text := g.quizAntwort(0, richtig, start.Add(time.Second)); nr != 0 {
			t.Fatalf("%s: erste Antwort abgelehnt (%d) %s", modus, nr, text)
		}
		if nr, text := g.quizAntwort(1, richtig, start.Add(2*time.Second)); nr != 0 {
			t.Fatalf("%s: zweite Antwort abgelehnt (%d) %s", modus, nr, text)
		}
		if g.Status != "spiel" {
			t.Fatalf("%s: Status %q nach zwei von drei Antworten, erwartet spiel", modus, g.Status)
		}
		if nr, text := g.quizAntwort(2, richtig, start.Add(3*time.Second)); nr != 0 {
			t.Fatalf("%s: dritte Antwort abgelehnt (%d) %s", modus, nr, text)
		}
		if g.Status != "aufloesung" {
			t.Fatalf("%s: Status %q nach der letzten Antwort, erwartet aufloesung", modus, g.Status)
		}
		// Der nächste Abruf, ohne dass Zeit vergeht, zeigt schon die Auflösung.
		s := quizSicht(g, start.Add(3*time.Second))
		if s.Status != "aufloesung" || s.Loesung == nil {
			t.Fatalf("%s: Sicht nach dem Ende: Status %q, Lösung fehlt: %v", modus, s.Status, s.Loesung == nil)
		}
		if s.RestMs <= 0 || s.RestMs > int(quizPauseZeit/time.Millisecond) {
			t.Errorf("%s: Anzeigedauer der Auflösung %d ms, erwartet 0 < x <= %d",
				modus, s.RestMs, int(quizPauseZeit/time.Millisecond))
		}
	}

	// Die 30 s sind eine Obergrenze: Fehlt eine Antwort, endet die Runde erst
	// mit der Frist, und später eintreffende Antworten zählen nicht mehr.
	g := quizTestSpiel(t, "tempo", quizTestFrage("z2", "Alpha"))
	start := time.Now()
	g.quizAntwort(0, g.Aktuell.Richtig, start.Add(time.Second))
	g.quizAntwort(1, g.Aktuell.Richtig, start.Add(2*time.Second))
	if g.Status != "spiel" {
		t.Fatalf("ohne dritte Antwort Status %q, erwartet spiel", g.Status)
	}
	if nr, _ := g.quizAntwort(2, g.Aktuell.Richtig, start.Add(30*time.Second)); nr == 0 {
		t.Error("Antwort zum Fristende wurde angenommen")
	}
	quizTreiben(g, start.Add(31*time.Second))
	if g.Status != "aufloesung" {
		t.Fatalf("nach Ablauf Status %q, erwartet aufloesung", g.Status)
	}
	if quizZeit(0) != 30*time.Second {
		t.Errorf("quizZeit(0) = %v, erwartet 30 s", quizZeit(0))
	}
}

// TestScherzshowTempoEndetSofort: Auch im Geschwindigkeitsquiz ist die Runde
// vorbei, sobald alle geantwortet haben, und die Seite bekommt 30 s gemeldet.
func TestScherzshowTempoEndetSofort(t *testing.T) {
	code, ids := mpRaum(t, "quizshow", 2)
	ziel := func(action string) string {
		return "/api/quiz?room=" + code + "&action=" + action
	}
	if nr, text := mpRuf(t, http.MethodPost, ziel("create"),
		map[string]any{"id": ids[0], "modus": "tempo", "runden": 1}); nr != 200 {
		t.Fatalf("create: %d %.200s", nr, text)
	}
	if nr, text := mpRuf(t, http.MethodPost, ziel("join"),
		map[string]any{"id": ids[1]}); nr != 200 {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	for _, id := range ids {
		if nr, text := mpRuf(t, http.MethodPost, ziel("ready"),
			map[string]any{"id": id}); nr != 200 {
			t.Fatalf("ready: %d %.200s", nr, text)
		}
	}
	if nr, text := mpRuf(t, http.MethodPost, ziel("start"),
		map[string]any{"id": ids[0]}); nr != 200 {
		t.Fatalf("start: %d %.200s", nr, text)
	}
	status, _, stand := mpStand(t, "quiz", code, ids[0])
	if status != "spiel" {
		t.Fatalf("Status nach dem Start: %q", status)
	}
	if zeit, _ := stand["zeitMs"].(float64); zeit != 30000 {
		t.Errorf("Antwortzeit im Stand: %v ms, erwartet 30000", stand["zeitMs"])
	}
	mine := time.Now()
	if nr, text := mpRuf(t, http.MethodPost, ziel("antwort"),
		map[string]any{"id": ids[0], "wahl": 0}); nr != 200 {
		t.Fatalf("antwort 1: %d %.200s", nr, text)
	}
	status, _, _ = mpStand(t, "quiz", code, ids[0])
	if status != "spiel" {
		t.Fatalf("nach einer von zwei Antworten Status %q, erwartet spiel", status)
	}
	if nr, text := mpRuf(t, http.MethodPost, ziel("antwort"),
		map[string]any{"id": ids[1], "wahl": 1}); nr != 200 {
		t.Fatalf("antwort 2: %d %.200s", nr, text)
	}
	status, _, stand = mpStand(t, "quiz", code, ids[0])
	if status != "aufloesung" {
		t.Fatalf("nach der letzten Antwort Status %q, erwartet aufloesung", status)
	}
	if gedauert := time.Since(mine); gedauert > 5*time.Second {
		t.Errorf("Runde brauchte %v bis zur Auflösung", gedauert)
	}
	if _, da := stand["loesung"]; !da {
		t.Error("Auflösung fehlt im Stand")
	}
}

func TestQuizKuratierteAntworten(t *testing.T) {
	f := quizTestFrage("k1", "Zwei")
	f.Falsch = []string{"Drei", "Vier", "Fünf"}
	optionen, _, err := quizOptionen(f, quizAntwortPool(quizTestBank(f)))
	if err != nil {
		t.Fatalf("kuratierte Optionen: %v", err)
	}
	if len(optionen) != 4 {
		t.Fatalf("%d Optionen, erwartet 4", len(optionen))
	}
	gesehen := map[string]bool{}
	for _, o := range optionen {
		if gesehen[o] {
			t.Errorf("Option doppelt: %s", o)
		}
		gesehen[o] = true
	}
	for _, o := range []string{"Zwei", "Drei", "Vier", "Fünf"} {
		if !gesehen[o] {
			t.Errorf("Option %q fehlt: %v", o, optionen)
		}
	}
	f.Falsch = []string{"Zwei", "Vier", "Fünf"}
	if _, _, err := quizOptionen(f, quizAntwortPool(quizTestBank(f))); err == nil {
		t.Error("richtige Antwort als Falschantwort wurde nicht abgelehnt")
	}
}

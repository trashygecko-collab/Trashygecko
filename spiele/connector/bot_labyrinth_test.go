package main

/* Tests für den Labyrinth-Bot.

   Das Spiel rechnet seine Regeln sonst im Browser; für den Server-Bot stehen
   sie in bot_labyrinth.go. Geprüft wird hier:
     · die Regeln selbst (Linien, Drehen, Einschieben, Ziehen, Einsammeln),
     · ganze Partien Bot gegen Bot (jeder Zug durch die Prüffunktion),
     · der Stufenvergleich leicht gegen schwer,
     · der Weg über die Route: action=bot, Aufstellung, menschlicher Zug,
       danach zieht der Bot beim nächsten Abruf. */

import (
	"encoding/json"
	"fmt"
	"math/rand"
	"net/http"
	"testing"
	"time"
)

// labTestSpiel baut einen Stand wie die Spielseite: zufällige Gänge (jede
// innere Kante mit 65 % offen, in beide Richtungen), feste Kacheln auf
// geraden Zeilen und Spalten, ein freier Stein, Figuren in den Ecken und je
// aufgaben Gegenstände.
func labTestSpiel(n, spieler, aufgaben int, saat int64) labStand {
	rnd := rand.New(rand.NewSource(saat))
	offen := make([][]int, n*n)
	for i := range offen {
		offen[i] = []int{0, 0, 0, 0}
	}
	for r := 0; r < n; r++ {
		for c := 0; c < n; c++ {
			i := r*n + c
			if c < n-1 && rnd.Intn(100) < 50 {
				offen[i][1], offen[i+1][3] = 1, 1
			}
			if r < n-1 && rnd.Intn(100) < 50 {
				offen[i][2], offen[i+n][0] = 1, 1
			}
		}
	}
	fest := make([]bool, n*n)
	for r := 0; r < n; r++ {
		for c := 0; c < n; c++ {
			fest[r*n+c] = r%2 == 0 && c%2 == 0
		}
	}
	// Jede Kachel braucht mindestens einen Gang, sonst steht sie nur im Weg.
	for i := range offen {
		summe := offen[i][0] + offen[i][1] + offen[i][2] + offen[i][3]
		if summe == 0 {
			r, c := i/n, i%n
			if c < n-1 {
				offen[i][1], offen[i+1][3] = 1, 1
			} else if c > 0 {
				offen[i][3], offen[i-1][1] = 1, 1
			} else if r < n-1 {
				offen[i][2], offen[i+n][0] = 1, 1
			}
		}
	}
	formen := [][]int{{1, 0, 1, 0}, {1, 1, 0, 0}, {1, 1, 1, 0}, {1, 1, 1, 1}}
	frei := labKachel{Offen: labDrehe(formen[rnd.Intn(len(formen))], rnd.Intn(4))}

	starts := []int{0, n*n - 1, n - 1, (n - 1) * n}
	st := labStand{
		Groesse: n, Thema: "klassisch", Modus: "mehrspieler", Phase: "schieben",
		AmZug: 0, Fest: fest, Frei: frei,
	}
	belegt := map[int]bool{}
	for k := 0; k < spieler; k++ {
		st.Figuren = append(st.Figuren, labFigur{
			I: starts[k], Heim: starts[k], Name: fmt.Sprintf("Spieler %d", k+1), Farbe: "#fff",
		})
		belegt[starts[k]] = true
	}
	for k := 0; k < spieler; k++ {
		auf := make([]int, aufgaben)
		for a := 0; a < aufgaben; a++ {
			auf[a] = a % 8
		}
		st.Figuren[k].Auf = auf
	}
	st.Feld = make([]labKachel, n*n)
	for i := 0; i < n*n; i++ {
		st.Feld[i] = labKachel{Offen: offen[i]}
	}
	plaetze := []int{}
	for i := 0; i < n*n; i++ {
		if !belegt[i] {
			plaetze = append(plaetze, i)
		}
	}
	rnd.Shuffle(len(plaetze), func(a, b int) { plaetze[a], plaetze[b] = plaetze[b], plaetze[a] })
	platz := 0
	for k := 0; k < spieler; k++ {
		for a := 0; a < aufgaben; a++ {
			if platz >= len(plaetze) {
				break
			}
			g := st.Figuren[k].Auf[a]
			st.Feld[plaetze[platz]].G = &g
			platz++
		}
	}
	return st
}

// labTestZaehlen prüft die Invarianten eines Stands und liefert die Zahl der
// Gegenstände auf dem Brett und im freien Stein.
func labTestZaehlen(t *testing.T, st labStand) (int, int) {
	t.Helper()
	if len(st.Feld) != st.Groesse*st.Groesse {
		t.Fatalf("%d Felder bei Größe %d", len(st.Feld), st.Groesse)
	}
	for i, k := range st.Feld {
		if len(k.Offen) != 4 {
			t.Fatalf("Feld %d hat %d Seiten", i, len(k.Offen))
		}
		for s, v := range k.Offen {
			if v != 0 && v != 1 {
				t.Fatalf("Feld %d Seite %d = %d", i, s, v)
			}
		}
	}
	besetzt := map[int]bool{}
	for k, f := range st.Figuren {
		if f.I < 0 || f.I >= len(st.Feld) {
			t.Fatalf("Figur %d steht auf %d", k, f.I)
		}
		if besetzt[f.I] {
			t.Fatalf("zwei Figuren auf Feld %d", f.I)
		}
		besetzt[f.I] = true
		if f.Erledigt < 0 || f.Erledigt > len(f.Auf) {
			t.Fatalf("Figur %d hat %d von %d Aufgaben", k, f.Erledigt, len(f.Auf))
		}
	}
	offen := 0
	for _, k := range st.Feld {
		if k.G != nil {
			offen++
		}
	}
	imFrei := 0
	if st.Frei.G != nil {
		imFrei = 1
	}
	rest := 0
	for _, f := range st.Figuren {
		rest += len(f.Auf) - f.Erledigt
	}
	return offen, rest - imFrei
}

// TestLabyrinthVeralteterStandWirdAbgelehnt prüft die Versionsprüfung des
// Brett-Syncs: Ein Stand, der auf einer alten Version beruht, darf den neueren
// Stand nicht überschreiben.
func TestLabyrinthVeralteterStandWirdAbgelehnt(t *testing.T) {
	code, ids := mpRaum(t, "labyrinth-version", 2)
	ruf := func(id, action string, koerper map[string]any) (int, string) {
		return mpRuf(t, http.MethodPost,
			"/api/labyrinth?room="+code+"&id="+id+"&action="+action, koerper)
	}

	if nr, text := ruf(ids[0], "create", map[string]any{"anzahl": 2}); nr != http.StatusOK {
		t.Fatalf("create: %d %.200s", nr, text)
	}
	if nr, text := ruf(ids[1], "join", map[string]any{"id": ids[1]}); nr != http.StatusOK {
		t.Fatalf("join: %d %.200s", nr, text)
	}
	for _, id := range ids {
		if nr, text := ruf(id, "ready", map[string]any{"id": id}); nr != http.StatusOK {
			t.Fatalf("ready %s: %d %.200s", id, nr, text)
		}
	}
	if nr, text := ruf(ids[0], "start", map[string]any{"id": ids[0]}); nr != http.StatusOK {
		t.Fatalf("start: %d %.200s", nr, text)
	}

	mu.Lock()
	version := 0
	if g := rooms[code].Labyrinth; g != nil {
		version = g.Version
	}
	mu.Unlock()
	stand := map[string]any{"amZug": 0, "vorbei": false}
	if nr, text := ruf(ids[0], "stand", map[string]any{
		"stand": stand, "weiter": 0, "version": version,
	}); nr != http.StatusOK {
		t.Fatalf("erster Stand: %d %.200s", nr, text)
	}

	mu.Lock()
	g := rooms[code].Labyrinth
	neu := g.Version
	gespeichert := string(g.Stand)
	mu.Unlock()
	if neu != version+1 {
		t.Fatalf("Version nach Stand: %d statt %d", neu, version+1)
	}

	// Derselbe Spieler ist weiter am Zug, schickt aber die alte Version und
	// einen anderen Stand. Der Server muss mit 409 antworten und nichts ändern.
	if nr, text := ruf(ids[0], "stand", map[string]any{
		"stand":  map[string]any{"amZug": 0, "vorbei": false, "marke": "alt"},
		"weiter": 0, "version": version,
	}); nr != http.StatusConflict {
		t.Fatalf("veralteter Stand: %d statt 409 (%.200s)", nr, text)
	}
	mu.Lock()
	if string(g.Stand) != gespeichert || g.Version != neu {
		mu.Unlock()
		t.Fatal("veralteter Stand hat den Spielstand verändert")
	}
	mu.Unlock()

	// Ohne Versionsangabe ist kein Konflikt erkennbar; der Ruf wird abgelehnt.
	if nr, text := ruf(ids[0], "stand", map[string]any{
		"stand":  map[string]any{"amZug": 0, "vorbei": false, "marke": "ohne"},
		"weiter": 0,
	}); nr != http.StatusConflict {
		t.Fatalf("Stand ohne Version: %d statt 409 (%.200s)", nr, text)
	}

	// Mit der aktuellen Version geht derselbe Stand durch.
	if nr, text := ruf(ids[0], "stand", map[string]any{
		"stand":  map[string]any{"amZug": 0, "vorbei": false, "marke": "neu"},
		"weiter": 0, "version": neu,
	}); nr != http.StatusOK {
		t.Fatalf("aktueller Stand: %d %.200s", nr, text)
	}
}

// TestBotLabyrinthRegeln prüft Einschub und Figurenzug einzeln.
func TestBotLabyrinthRegeln(t *testing.T) {
	st := labTestSpiel(7, 2, 3, 42)

	// Nur ungerade Linien, nicht die zuletzt geschobene Richtung zurück.
	if labyrinthLinieErlaubt(&st, "r", 0, "links") {
		t.Fatal("gerade Linie 0 darf nicht geschoben werden")
	}
	if !labyrinthLinieErlaubt(&st, "r", 1, "links") {
		t.Fatal("Linie 1 muss schiebbar sein")
	}
	if labyrinthLinieErlaubt(&st, "r", 1, "oben") {
		t.Fatal("Zeile mit Seite oben ist kein Einschub")
	}

	vorher := labKopie(st)
	if !labyrinthSchieben(&st, "r", 1, "links", 1) {
		t.Fatal("Einschub abgelehnt")
	}
	if st.Phase != "ziehen" || st.Zuege != 1 {
		t.Fatalf("nach dem Einschub: Phase %q, Züge %d", st.Phase, st.Zuege)
	}
	if st.Letzter == nil || st.Letzter.Achse != "r" || st.Letzter.Index != 1 {
		t.Fatalf("letzter Einschub nicht gemerkt: %+v", st.Letzter)
	}
	// Die Linie ist gewandert, der herausgeschobene Stein liegt jetzt frei.
	if st.Feld[labIdx(7, 1, 0)].Offen[0] != labDrehe(vorher.Frei.Offen, 1)[0] {
		t.Fatal("eingeschobener Stein ist nicht gedreht an der Kante")
	}
	if labyrinthSchieben(&st, "r", 1, "rechts", 0) {
		t.Fatal("sofort zurückzuschieben muss verboten sein")
	}

	// Figuren in der Linie wandern mit; eine andere Linie lässt sie stehen.
	st2 := labTestSpiel(7, 2, 3, 7)
	st2.Figuren[1].I = labIdx(7, 1, 4)
	vorFIG := st2.Figuren[1].I
	labyrinthSchieben(&st2, "r", 1, "links", 0)
	if st2.Figuren[1].I != labIdx(7, 1, 5) {
		t.Fatalf("Figur nicht mitgeschoben: %d → %d", vorFIG, st2.Figuren[1].I)
	}

	// Ziehen: nur erreichbare Felder, Gegenstand wird eingesammelt, danach
	// ist der andere am Zug.
	st3 := labTestSpiel(7, 2, 3, 11)
	if !labyrinthSchieben(&st3, "c", 3, "oben", 0) {
		t.Fatal("Einschub c/3 abgelehnt")
	}
	f := &st3.Figuren[st3.AmZug]
	karte := labKarte(&st3, f.I, st3.AmZug, true)
	var fern int = -1
	for i := range st3.Feld {
		if _, da := karte[i]; !da {
			fern = i
			break
		}
	}
	if fern >= 0 && labyrinthZiehen(&st3, fern) {
		t.Fatalf("Zug auf nicht erreichbares Feld %d wurde angenommen", fern)
	}
	ziel := labZielFuer(&st3, *f)
	if ziel >= 0 {
		if _, da := karte[ziel]; da {
			vorErledigt := f.Erledigt
			vorZug := st3.AmZug
			if !labyrinthZiehen(&st3, ziel) {
				t.Fatal("Zug zum Ziel abgelehnt")
			}
			if st3.Figuren[vorZug].Erledigt != vorErledigt+1 {
				t.Fatalf("Gegenstand nicht eingesammelt: %d → %d", vorErledigt, st3.Figuren[vorZug].Erledigt)
			}
			if st3.AmZug == vorZug {
				t.Fatal("Spieler am Zug nicht gewechselt")
			}
		}
	}
	if st3.Phase != "schieben" {
		t.Fatalf("Phase nach dem Zug %q", st3.Phase)
	}
}

// TestBotLabyrinthPartien spielt ganze Partien Bot gegen Bot. Jeder Zug geht
// durch labyrinthSchieben/labyrinthZiehen; geprüft werden danach die
// Invarianten des Bretts.
func TestBotLabyrinthPartien(t *testing.T) {
	beendet := 0
	summeZuege := 0
	for saat := int64(1); saat <= 12; saat++ {
		st := labTestSpiel(7, 2, 3, saat)
		st.Vorbei = false
		zuege := 0
		for !st.Vorbei && zuege < 600 {
			var ok bool
			st, ok = labyrinthBotZug(st, botMittel)
			if !ok {
				t.Fatalf("Partie %d: Bot fand keinen Zug", saat)
			}
			zuege++
			labTestZaehlen(t, st)
			if f := st.Figuren[st.AmZug%len(st.Figuren)]; f.I < 0 {
				t.Fatalf("Figur ohne Feld")
			}
		}
		if st.Vorbei {
			beendet++
			sieger := st.Figuren[st.AmZug]
			if sieger.Erledigt != len(sieger.Auf) || sieger.I != sieger.Heim {
				t.Fatalf("Partie %d: Sieger ohne alle Aufgaben am Start (%d/%d, Feld %d/%d)",
					saat, sieger.Erledigt, len(sieger.Auf), sieger.I, sieger.Heim)
			}
		}
		summeZuege += zuege
	}
	if beendet < 10 {
		t.Fatalf("nur %d von 12 Partien zu Ende gespielt", beendet)
	}
	t.Logf("%d von 12 Partien zu Ende, im Schnitt %.1f Züge", beendet, float64(summeZuege)/12)
}

// TestBotLabyrinthStufen lässt leicht gegen schwer spielen.
func TestBotLabyrinthStufen(t *testing.T) {
	leicht, schwer := 0, 0
	for saat := int64(1); saat <= 30; saat++ {
		st := labTestSpiel(7, 2, 3, saat)
		zuege := 0
		for !st.Vorbei && zuege < 800 {
			stufe := botLeicht
			if st.AmZug == 1 {
				stufe = botSchwer
			}
			var ok bool
			st, ok = labyrinthBotZug(st, stufe)
			if !ok {
				t.Fatalf("Partie %d: kein Zug", saat)
			}
			zuege++
		}
		if !st.Vorbei {
			continue
		}
		if st.AmZug == 0 {
			leicht++
		} else {
			schwer++
		}
	}
	t.Logf("leicht %d : %d schwer", leicht, schwer)
	if schwer <= leicht {
		t.Fatalf("schwer gewinnt nicht mehr als leicht (%d : %d)", leicht, schwer)
	}
}

// TestBotLabyrinthRoute geht den Weg des Knopfes „Gegen Bot spielen“:
// action=bot legt die Partie an, der Mensch schickt Aufstellung und einen Zug,
// der nächste Abruf lässt den Bot ziehen.
func TestBotLabyrinthRoute(t *testing.T) {
	code, ids := mpRaum(t, "labbot", 1)
	nr, text := mpAktion(t, "labyrinth", code, "bot", ids[0],
		map[string]any{"anzahl": 2, "stufe": "schwer"})
	if nr != 200 {
		t.Fatalf("action=bot: %d %s", nr, text)
	}
	g := rooms[code].Labyrinth
	if g == nil || g.Status != "active" {
		t.Fatalf("keine aktive Partie nach action=bot")
	}
	if len(g.Spieler) != 2 || !g.Spieler[1].Bot {
		t.Fatalf("Sitze: %+v", g.Spieler)
	}
	if g.Spieler[1].Name == "" || g.Spieler[1].Name == "Computer" {
		t.Fatalf("Bot ohne Namen aus der Liste: %q", g.Spieler[1].Name)
	}
	if g.BotStufe != botSchwer {
		t.Fatalf("Stufe %q", g.BotStufe)
	}

	// Aufstellung wie die erste Seite: der Mensch legt das Brett an.
	st := labTestSpiel(7, 2, 3, 99)
	nr, text = mpAktion(t, "labyrinth", code, "stand", ids[0],
		map[string]any{"stand": st, "weiter": 0, "version": g.Version})
	if nr != 200 {
		t.Fatalf("Aufstellung: %d %s", nr, text)
	}

	// Mensch schiebt und zieht.
	w, ok := labyrinthWahl(st, botMittel)
	if !ok || !labyrinthSchieben(&st, w.Achse, w.Index, w.Seite, w.Drehung) {
		t.Fatal("menschlicher Einschub nicht möglich")
	}
	if ziel := labyrinthZiel(&st, botMittel); ziel >= 0 {
		labyrinthZiehen(&st, ziel)
	} else {
		labAbschluss(&st)
	}
	vorVersion := g.Version
	nr, text = mpAktion(t, "labyrinth", code, "zug", ids[0],
		map[string]any{"stand": st, "weiter": st.AmZug, "version": vorVersion})
	if nr != 200 {
		t.Fatalf("menschlicher Zug: %d %s", nr, text)
	}
	if g.Current != 1 {
		t.Fatalf("nach dem Zug ist Sitz %d am Zug, erwartet 1", g.Current)
	}

	// Denkpause abkürzen, dann treibt der Abruf den Bot.
	g.BotFrist = time.Time{}
	_, _, spiel := mpStand(t, "labyrinth", code, ids[0])
	if spiel == nil {
		t.Fatal("kein Spielstand")
	}
	roh, _ := json.Marshal(spiel["stand"])
	var nach labStand
	if err := json.Unmarshal(roh, &nach); err != nil {
		t.Fatalf("Stand nicht lesbar: %v", err)
	}
	if g.Version == vorVersion {
		t.Fatal("Stand nach dem Bot-Zug unverändert")
	}
	if !nach.Vorbei && nach.AmZug != 0 {
		t.Fatalf("nach dem Bot ist Sitz %d am Zug, erwartet 0", nach.AmZug)
	}
	if nach.Zuege != st.Zuege+1 {
		t.Fatalf("%d Einschübe, erwartet %d", nach.Zuege, st.Zuege+1)
	}
	labTestZaehlen(t, nach)
	t.Logf("Bot %q: Zug %d, %d Einschübe, AmZug %d, vorbei %v",
		g.Spieler[1].Name, g.ZugNr, nach.Zuege, nach.AmZug, nach.Vorbei)
}

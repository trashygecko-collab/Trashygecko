package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// ---- Wertung ----

func TestChicagoWert(t *testing.T) {
	faelle := []struct {
		augen []int
		want  int
	}{
		{[]int{1, 2, 3}, 105},
		{[]int{6, 6, 3}, 123},
		{[]int{2, 3, 4}, 9},
		{[]int{1, 1, 4}, 204},
		{[]int{5, 5, 5}, 15},
		{[]int{6, 1, 2}, 162},
	}
	for _, f := range faelle {
		if got := chAutoWert(f.augen); got != f.want {
			t.Errorf("Wert von %v = %d, erwartet %d", f.augen, got, f.want)
		}
	}
	if !chIstChic([]int{1, 1, 1}) {
		t.Error("drei Einser müssen ein Chic sein")
	}
	if chIstChic([]int{1, 1, 2}) || chIstChic([]int{1, 1}) {
		t.Error("nur drei Einser in einem Wurf sind ein Chic")
	}
}

// Alle 216 Würfelkombinationen: Wert, Chic und Drilling folgen den
// bestehenden Chicago-Regeln. Drillinge haben keinen Zusatzbonus; drei
// Einser (Chic) sind mit 300 der höchste Wert.
func TestChicagoAlleWuerfel(t *testing.T) {
	for a := 1; a <= 6; a++ {
		for b := 1; b <= 6; b++ {
			for c := 1; c <= 6; c++ {
				w := []int{a, b, c}
				want := 0
				for _, x := range w {
					switch x {
					case 1:
						want += 100
					case 6:
						want += 60
					default:
						want += x
					}
				}
				if got := chAutoWert(w); got != want {
					t.Fatalf("Wert von %v = %d, erwartet %d", w, got, want)
				}
				if got := chIstChic(w); got != (a == 1 && b == 1 && c == 1) {
					t.Fatalf("Chic von %v = %v", w, got)
				}
			}
		}
	}
	drillinge := map[int]int{1: 300, 2: 6, 3: 9, 4: 12, 5: 15, 6: 180}
	for auge, want := range drillinge {
		if got := chAutoWert([]int{auge, auge, auge}); got != want {
			t.Fatalf("Drilling %d = %d, erwartet %d", auge, got, want)
		}
	}
	if chAutoWert([]int{1, 1, 1}) != chHoechstwert {
		t.Fatalf("Chic ist nicht der höchste Wert: %d", chAutoWert([]int{1, 1, 1}))
	}
}

// Neuer Ein-Klick-Weg: markierte Würfel werden mit dem Weiterwürfeln in
// einem Schritt gesichert, danach wird mit den übrigen neu gewürfelt.
func TestChicagoWurfMitAuswahl(t *testing.T) {
	room := chicagoTestTisch(t, botSchwer)
	g := room.Chicago
	g.Current = 0
	g.Wer = g.Players[0].ID
	g.Players[0].Wuerfe = 1
	g.Wuerfel = []int{1, 6, 5}
	if status, meldung := chicagoAktion(room, "mensch", "wurf", []int{0, 1}, nil); meldung != "" {
		t.Fatalf("wurf mit Auswahl: %d %s", status, meldung)
	}
	p := g.Players[0]
	if len(p.Halten) != 2 || p.Halten[0] != 1 || p.Halten[1] != 6 {
		t.Fatalf("gesicherte Würfel: %v", p.Halten)
	}
	if len(g.Wuerfel) != 1 || p.Wuerfe != 2 || p.Fertig {
		t.Fatalf("nach dem Weiterwürfeln: %s", chicagoTestLage(g))
	}
	if g.Current != 0 || g.Status != "active" {
		t.Fatalf("Spielerwechsel zu früh: %s", chicagoTestLage(g))
	}
	// Letzten Würfel markieren und weiterwürfeln: drei gesichert = Zug endet.
	letzte := g.Wuerfel[0]
	if status, meldung := chicagoAktion(room, "mensch", "wurf", []int{0}, nil); meldung != "" {
		t.Fatalf("wurf mit letzter Auswahl: %d %s", status, meldung)
	}
	p = g.Players[0]
	if !p.Fertig || p.Wert != chAutoWert([]int{1, 6, letzte}) {
		t.Fatalf("Abschluss mit drei gesicherten: %s", chicagoTestLage(g))
	}
	if len(g.Wuerfel) != 0 || p.Wuerfe != 2 {
		t.Fatalf("kein neuer Wurf nach drei gesicherten Würfeln: %s", chicagoTestLage(g))
	}
	if g.Current == 0 {
		t.Fatalf("Spielerwechsel fehlt: %s", chicagoTestLage(g))
	}
}

func TestChicagoWurfDreiAuswahlEndet(t *testing.T) {
	room := chicagoTestTisch(t, botSchwer)
	g := room.Chicago
	g.Current = 0
	g.Wer = g.Players[0].ID
	g.Players[0].Wuerfe = 1
	g.Wuerfel = []int{2, 3, 4}
	if status, meldung := chicagoAktion(room, "mensch", "wurf", []int{0, 1, 2}, nil); meldung != "" {
		t.Fatalf("wurf mit drei markierten: %d %s", status, meldung)
	}
	p := g.Players[0]
	if !p.Fertig || p.Wert != 9 || len(p.Halten) != 3 || p.Wuerfe != 1 {
		t.Fatalf("drei gesicherte beenden den Zug: %s", chicagoTestLage(g))
	}
	if len(g.Wuerfel) != 0 || g.Wurfzahl != 1 || g.Current == 0 {
		t.Fatalf("nach drei gesicherten: %s", chicagoTestLage(g))
	}
}

func TestChicagoWurfAuswahlOhneWurf(t *testing.T) {
	room := chicagoTestTisch(t, botSchwer)
	g := room.Chicago
	g.Current = 0
	g.Players[0].Wuerfe = 1
	g.Wuerfel = []int{1, 2, 3}
	g.Wer = ""
	if status, meldung := chicagoAktion(room, "mensch", "wurf", []int{0}, nil); meldung == "" || status != http.StatusConflict {
		t.Fatalf("Auswahl ohne eigenen Wurf: %d %q", status, meldung)
	}
}

func TestChicagoHTTPWurfMitAuswahl(t *testing.T) {
	code := "CHWA"
	mu.Lock()
	rooms[code] = &Room{
		Code: code, Created: time.Now(),
		Players: map[string]Player{
			"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
			"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()},
		},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	game := chTestSpiel()
	game.Status = "active"
	game.Current = 0
	game.Wer = "a"
	game.Players[0].Wuerfe = 1
	game.Wuerfel = []int{1, 6, 5}
	rooms[code].Chicago = game
	mu.Unlock()
	defer func() { mu.Lock(); delete(rooms, code); mu.Unlock() }()

	roh, _ := json.Marshal(map[string]any{"id": "a", "indizes": []int{0, 1}})
	req := httptest.NewRequest(http.MethodPost, "/api/chicago?room="+code+"&action=wurf", strings.NewReader(string(roh)))
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(chicagoHandler)).ServeHTTP(rec, req)
	if rec.Code != 200 {
		t.Fatalf("wurf mit Auswahl über HTTP: %d %s", rec.Code, rec.Body.String())
	}
	if game.Players[0].Halten == nil || len(game.Players[0].Halten) != 2 || game.Players[0].Wuerfe != 2 {
		t.Fatalf("HTTP-Auswahl nicht gesichert und weitergewürfelt: %s", chicagoTestLage(game))
	}
}

// ---- Wurfaufbau ----

func chTestSpiel() *ChicagoGame {
	g := &ChicagoGame{ID: "T", HostID: "a", Status: "invited", Phase: 1, Runde: 1}
	g.Players = []ChPlayer{
		chNewPlayer("a", "Anna", 0),
		chNewPlayer("b", "Ben", 1),
		chNewPlayer("c", "Carl", 2),
	}
	g.FilzeMax = len(g.Players) + 1
	return g
}

func TestChicagoWurfAufbau(t *testing.T) {
	for lauf := 0; lauf < 300; lauf++ {
		g := chTestSpiel()
		chRundeStarten(g, 0)

		// Erster Wurf: drei Würfel.
		w1, _ := chWurfMit(g, 0, nil)
		if len(w1) != 3 {
			t.Fatalf("erster Wurf mit %d Würfeln", len(w1))
		}
		if g.Players[0].Wuerfe != 1 {
			t.Fatalf("Würfe nach Wurf 1: %d", g.Players[0].Wuerfe)
		}
		// Zwei Würfel liegen lassen: der nächste Wurf hat nur einen Würfel.
		g.Players[0].Halten = append(g.Players[0].Halten, w1[0], w1[1])
		w2, _ := chWurfMit(g, 0, nil)
		if len(w2) != 1 {
			t.Fatalf("zweiter Wurf mit %d Würfeln statt 1", len(w2))
		}
		// Drei liegen gelassen: kein Wurf mehr möglich.
		g.Players[0].Halten = append(g.Players[0].Halten, w2[0])
		chWeitergeben(g, 0, chAutoEndwert(g, 0))
		p := g.Players[0]
		if !p.Fertig || p.Wert != chAutoWert(p.Halten) || len(p.Halten) != 3 {
			t.Fatalf("nach dem Weitergeben: %+v", p)
		}
		if g.Wurfzahl != 2 {
			t.Fatalf("der Vorleger bestimmt die Wurfzahl, gesetzt: %d", g.Wurfzahl)
		}
		if len(g.Wuerfel) != 0 {
			t.Fatalf("der Tisch muss nach dem Zug leer sein: %v", g.Wuerfel)
		}
		// Die Nachfolger haben nur noch zwei Würfe.
		if chMaxWuerfe(g) != 2 {
			t.Fatalf("Höchstzahl Würfe: %d", chMaxWuerfe(g))
		}
	}
}

func TestChicagoWeitergebenNimmtLiegendeWuerfel(t *testing.T) {
	g := chTestSpiel()
	chRundeStarten(g, 0)
	chWurfMit(g, 0, []int{6, 6, 2})
	chWeitergeben(g, 0, chAutoEndwert(g, 0))
	if g.Players[0].Wert != 122 {
		t.Fatalf("Wert: %d", g.Players[0].Wert)
	}
	if g.Wurfzahl != 1 {
		t.Fatalf("Wurfzahl: %d", g.Wurfzahl)
	}
	if g.Hoch != 122 || g.HochName != "Anna" {
		t.Fatalf("Hoch: %d %s", g.Hoch, g.HochName)
	}
	if g.TiefID != "a" {
		t.Fatalf("der erste Wert ist zugleich der tiefste: %s", g.TiefID)
	}
}

// ---- Vergleich, „mit ist Shit“ ----

func TestChicagoVergleichUndGleichstand(t *testing.T) {
	g := chTestSpiel()
	chRundeStarten(g, 0)

	chWurfMit(g, 0, []int{1, 2, 3}) // 105
	chWeitergeben(g, 0, chAutoEndwert(g, 0))
	chWurfMit(g, 1, []int{1, 1, 4}) // 204 – überbietet
	chWeitergeben(g, 1, chAutoEndwert(g, 1))
	if g.Hoch != 204 || g.HochName != "Ben" {
		t.Fatalf("Hoch nach Ben: %d %s", g.Hoch, g.HochName)
	}
	if g.TiefName != "Anna" {
		t.Fatalf("Anna muss tief sein, tief ist %s", g.TiefName)
	}

	// Carl zieht nur gleich – „mit ist Shit“, also ist er selbst tief.
	chWurfMit(g, 2, []int{1, 1, 4})
	chWeitergeben(g, 2, chAutoEndwert(g, 2))
	if g.TiefName != "Carl" {
		t.Fatalf("Gleichstand: tief ist %s statt Carl", g.TiefName)
	}
	if g.Hoch != 204 {
		t.Fatalf("Gleichstand darf das Hoch nicht ändern: %d", g.Hoch)
	}

	// Runde auswerten: der Tiefste bekommt einen Filz.
	chAuswerten(g)
	if g.Status != "runde" {
		t.Fatalf("Status: %s", g.Status)
	}
	if g.Players[2].Deckel != 1 || g.Players[0].Deckel != 0 || g.Players[1].Deckel != 0 {
		t.Fatalf("Filze: %d %d %d", g.Players[0].Deckel, g.Players[1].Deckel, g.Players[2].Deckel)
	}
	if g.Filze != 1 || g.Letzte == nil || g.Letzte.Verlierer != "Carl" {
		t.Fatalf("Rundenergebnis: %+v", g.Letzte)
	}
}

// ---- Chic ----

func TestChicagoChicBefreit(t *testing.T) {
	g := chTestSpiel()
	chRundeStarten(g, 0)
	g.Players[0].Deckel = 2
	g.Filze = 2

	w, chic := chWurfMit(g, 0, []int{1, 1, 1})
	if !chic || len(w) != 3 {
		t.Fatalf("Chic nicht erkannt: %v", w)
	}
	p := g.Players[0]
	if !p.Chic || !p.Fertig {
		t.Fatalf("Chic-Spieler muss fertig sein: %+v", p)
	}
	// Die Mitspieler würfeln schlechter, der Chic-Spieler bekommt keinen Filz.
	chWurfMit(g, 1, []int{2, 2, 2})
	chWeitergeben(g, 1, chAutoEndwert(g, 1))
	chWurfMit(g, 2, []int{3, 3, 3})
	chWeitergeben(g, 2, chAutoEndwert(g, 2))
	chAuswerten(g)

	if g.Players[0].Deckel != 0 {
		t.Fatalf("Chic nimmt die Filze aus dem Spiel: %d", g.Players[0].Deckel)
	}
	if g.Players[1].Deckel != 1 {
		t.Fatalf("der Tiefste muss einen Filz bekommen: %+v", g.Players[1])
	}
	if g.Letzte.Chic != "Anna" {
		t.Fatalf("Chic im Ergebnis: %+v", g.Letzte)
	}
}

// ---- Sechser drehen ----

func TestChicagoDrehen(t *testing.T) {
	g := chTestSpiel()
	chRundeStarten(g, 0)
	chWurfMit(g, 0, []int{6, 6, 3})
	if !chDrehenSechser(g) {
		t.Fatalf("zwei Sechser müssen sich drehen lassen: %v", g.Wuerfel)
	}
	if len(g.Wuerfel) != 2 || g.Wuerfel[0] != 1 || g.Wuerfel[1] != 3 {
		t.Fatalf("aus zwei Sechsen wird eine Eins: %v", g.Wuerfel)
	}
	chWeitergeben(g, 0, chAutoEndwert(g, 0))
	if g.Players[0].Wert != 103 {
		t.Fatalf("Wert nach dem Drehen: %d", g.Players[0].Wert)
	}

	// Drei Sechser ergeben zwei Einsen, eine Sechs geht zurück in den Becher.
	g2 := chTestSpiel()
	chRundeStarten(g2, 0)
	chWurfMit(g2, 0, []int{6, 6, 6})
	if !chDrehenSechser(g2) {
		t.Fatalf("drei Sechser müssen sich drehen lassen")
	}
	if len(g2.Wuerfel) != 2 || g2.Wuerfel[0] != 1 || g2.Wuerfel[1] != 1 {
		t.Fatalf("drei Sechser: %v", g2.Wuerfel)
	}
	// Ein einzelner Sechser lässt sich nicht drehen.
	g3 := chTestSpiel()
	chRundeStarten(g3, 0)
	chWurfMit(g3, 0, []int{6, 2, 3})
	if chDrehenSechser(g3) {
		t.Fatalf("ein Sechser darf sich nicht drehen lassen")
	}
}

// ---- Phase 1 → Phase 2 → Ende ----

func TestChicagoZweiPhasen(t *testing.T) {
	g := chTestSpiel()
	chRundeStarten(g, 0)

	// Phase 1: n+1 = 4 Filze – verteilt auf alle, damit Phase 2 zu dritt läuft.
	// Runde 1 ist Anna tief, Runde 2 Ben, Runde 3 Carl, Runde 4 wieder Anna.

	tief := []int{0, 1, 2, 0}
	for r := 1; r <= 4; r++ {
		chRundeStarten(g, 0)
		for i := range g.Players {
			g.Players[i].Fertig = true
			if i == tief[r-1] {
				g.Players[i].Wert = 10
			} else {
				g.Players[i].Wert = 20 + 10*i
			}
			g.TiefID = g.Players[tief[r-1]].ID
		}
		chAuswerten(g)
		if g.Status != "runde" {
			t.Fatalf("Runde %d: Status %s", r, g.Status)
		}
		if g.Phase == 1 && g.Filze != r {
			t.Fatalf("Runde %d: %d Filze verteilt", r, g.Filze)
		}
		chWeiter(g)
	}
	if g.Phase != 2 {
		t.Fatalf("nach vier Runden muss Phase 2 laufen, Phase ist %d", g.Phase)
	}
	if g.Status != "active" || g.Runde != 1 {
		t.Fatalf("Phase 2 startet nicht sauber: Status %s, Runde %d", g.Status, g.Runde)
	}
	// Anna hat zwei Filze, Ben und Carl je einen.
	if g.Players[0].Deckel != 2 || g.Players[1].Deckel != 1 || g.Players[2].Deckel != 1 {
		t.Fatalf("Filzverteilung: %d %d %d", g.Players[0].Deckel, g.Players[1].Deckel, g.Players[2].Deckel)
	}
	if g.Players[0].Raus || g.Players[1].Raus || g.Players[2].Raus {
		t.Fatalf("in Phase 2 ist niemand raus")
	}

	// Phase 2: Der Beste gibt einen Filz ab, wer leer ist, scheidet aus.
	schutz := 0
	for g.Status != "finished" && schutz < 20 {
		schutz++
		filzeVorher := g.Filze
		chRundeStarten(g, 0)
		for i := range g.Players {
			if !g.Players[i].Raus {
				g.Players[i].Fertig = true
				g.Players[i].Wert = 10 + i
			}
		}
		chAuswerten(g)
		if g.Status == "runde" && g.Filze != filzeVorher-1 {
			t.Fatalf("Phase 2: %d Filze vorher, %d nachher", filzeVorher, g.Filze)
		}
		if g.Status == "runde" {
			chWeiter(g)
		}
	}
	if g.Status != "finished" {
		t.Fatalf("Phase 2 endet nicht: %s", g.Status)
	}
	if g.Verlierer == "" {
		t.Fatalf("kein Verlierer benannt")
	}
	// Genau einer hat noch Filze.
	letzte := ""
	anzahl := 0
	for _, p := range g.Players {
		if p.Deckel > 0 {
			letzte = p.Name
			anzahl++
		}
	}
	if anzahl != 1 || letzte != g.Verlierer {
		t.Fatalf("Verlierer %q, Filze bei %d Spielern (%s)", g.Verlierer, anzahl, letzte)
	}
}

func TestChicagoWurfListeFuerAnzeige(t *testing.T) {
	g := chTestSpiel()
	chRundeStarten(g, 0)
	chWurfMit(g, 0, []int{2, 5, 1})
	if len(g.WurfListe) != 1 {
		t.Fatalf("WurfListe nach erstem Wurf: %d Einträge", len(g.WurfListe))
	}
	w := g.WurfListe[0]
	if w.Nr != 1 || w.ID != "a" || w.Name != "Anna" || w.Wert != 107 ||
		len(w.Wuerfel) != 3 || w.Wuerfel[0] != 2 || w.Wuerfel[1] != 5 || w.Wuerfel[2] != 1 {
		t.Fatalf("erster Eintrag: %+v", w)
	}
	// Dritter Wurf beendet den Zug: der Tisch wird leer, die Wurfanzeige
	// behält die tatsächlich gewürfelten Würfel samt Spielernamen.
	g.Players[0].Wuerfe = 2
	chWurfMit(g, 0, []int{6, 6, 3})
	chWeitergeben(g, 0, chAutoEndwert(g, 0))
	if len(g.Wuerfel) != 0 {
		t.Fatalf("Tisch nach dem Zug nicht leer: %v", g.Wuerfel)
	}
	if len(g.WurfListe) != 2 {
		t.Fatalf("WurfListe nach dem Zug: %d Einträge", len(g.WurfListe))
	}
	letzter := g.WurfListe[1]
	if letzter.Nr != 2 || letzter.ID != "a" || letzter.Name != "Anna" || letzter.Wert != 123 ||
		len(letzter.Wuerfel) != 3 || letzter.Wuerfel[0] != 6 || letzter.Wuerfel[2] != 3 {
		t.Fatalf("letzter Eintrag nach dem Zug: %+v", letzter)
	}
	// Die Sicht kopiert die Liste; spätere Änderungen wirken nicht zurück.
	sicht := chSicht(g)
	if sicht == nil || len(sicht.WurfListe) != 2 {
		t.Fatalf("Sicht ohne WurfListe: %+v", sicht)
	}
	sicht.WurfListe[1].Wuerfel[0] = 1
	if g.WurfListe[1].Wuerfel[0] != 6 {
		t.Fatal("Sicht teilt die Würfelliste mit dem Spiel")
	}
	roh, err := json.Marshal(sicht)
	if err != nil || !strings.Contains(string(roh), `"wurfListe"`) {
		t.Fatalf("WurfListe fehlt im JSON: %v %s", err, string(roh))
	}
	// Neue Runde: alte Würfe gehören nicht mehr zur Anzeige.
	chRundeStarten(g, 1)
	if len(g.WurfListe) != 0 {
		t.Fatalf("WurfListe nach Rundenstart: %d Einträge", len(g.WurfListe))
	}
	// Innerhalb einer Runde geht kein Wurf verloren.
	for i := 0; i < 14; i++ {
		chWurfMit(g, 0, nil)
	}
	if len(g.WurfListe) != 14 {
		t.Fatalf("WurfListe nach 14 Würfen: %d Einträge", len(g.WurfListe))
	}
	if g.WurfListe[13].Nr != g.WurfNr {
		t.Fatalf("letzter Wurf Nr %d, Zähler %d", g.WurfListe[13].Nr, g.WurfNr)
	}
}

// ---- HTTP ----

func chRuf(t *testing.T, code, aktion, id string) (int, map[string]any) {
	t.Helper()
	url := "/api/chicago?room=" + code
	koerper := ""
	if aktion == "" {
		url += "&id=" + id
	} else {
		url += "&action=" + aktion
		feld := map[string]any{"id": id}
		if aktion == "weitergeben" || aktion == "halten" {
			// Die Seite schickt ihre Wertung mit.
			mu.Lock()
			if r := rooms[code]; r != nil && r.Chicago != nil {
				feld["wert"] = chTestEndwert(r.Chicago, chFind(r.Chicago, id))
			}
			mu.Unlock()
		}
		roh, _ := json.Marshal(feld)
		koerper = string(roh)
	}
	methode := http.MethodPost
	if aktion == "" {
		methode = http.MethodGet
	}
	req := httptest.NewRequest(methode, url, strings.NewReader(koerper))
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(chicagoHandler)).ServeHTTP(rec, req)
	var antwort map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
	return rec.Code, antwort
}

func chStand(t *testing.T, code, id string) map[string]any {
	t.Helper()
	c, antwort := chRuf(t, code, "", id)
	if c != 200 {
		t.Fatalf("GET: %d", c)
	}
	spiel, ok := antwort["game"].(map[string]any)
	if !ok || spiel == nil {
		t.Fatalf("kein Spielstand: %v", antwort)
	}
	return spiel
}

func TestChicagoHTTPPartie(t *testing.T) {
	code := "CH01"
	mu.Lock()
	rooms[code] = &Room{
		Code:    code,
		Created: time.Now(),
		Players: map[string]Player{
			"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
			"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()},
		},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()

	if c, _ := chRuf(t, code, "start", "a"); c != 409 {
		t.Fatalf("start ohne Runde: %d", c)
	}
	if c, _ := chRuf(t, code, "create", "a"); c != 200 {
		t.Fatalf("create: %d", c)
	}
	if c, _ := chRuf(t, code, "create", "b"); c != 409 {
		t.Fatalf("zweite Runde im selben Raum: %d", c)
	}
	if c, _ := chRuf(t, code, "join", "b"); c != 200 {
		t.Fatalf("join: %d", c)
	}
	if c, _ := chRuf(t, code, "start", "b"); c != 403 {
		t.Fatalf("start durch Nicht-Gastgeber: %d", c)
	}
	if c, antwort := chRuf(t, code, "start", "a"); c != 200 {
		t.Fatalf("start: %d", c)
	} else {
		s := antwort["game"].(map[string]any)
		if s["status"].(string) != "active" || s["phase"].(float64) != 1 {
			t.Fatalf("Start: %v", s)
		}
	}

	// Falscher Spieler darf nicht würfeln.
	if c, _ := chRuf(t, code, "wurf", "b"); c != 409 {
		t.Fatalf("wurf des falschen Spielers: %d", c)
	}

	runden := 0
	phasen1Runden := 0
	phasen2Runden := 0
	wuersehen := 0
	for schutz := 0; schutz < 300; schutz++ {
		s := chStand(t, code, "a")
		status := s["status"].(string)
		if status == "finished" {
			break
		}
		if status == "runde" {
			runden++
			if s["phase"].(float64) == 1 {
				phasen1Runden++
			} else {
				phasen2Runden++
			}
			t.Logf("Runde %v (Phase %v): Filze %v, Würfe %v, Verlierer %v, Bester %v, Chic %v",
				s["runde"], s["phase"], s["filze"], s["letzte"].(map[string]any)["wurfzahl"],
				s["letzte"].(map[string]any)["verlierer"], s["letzte"].(map[string]any)["bester"],
				s["letzte"].(map[string]any)["chic"])
			if s["letzte"] == nil {
				t.Fatalf("Runde ohne Übersicht")
			}
			if c, _ := chRuf(t, code, "weiter", "b"); c != 200 {
				t.Fatalf("weiter: %d", c)
			}
			continue
		}

		spieler := s["players"].([]any)
		idx := int(s["current"].(float64))
		wer := spieler[idx].(map[string]any)["id"].(string)
		vorher := int(spieler[idx].(map[string]any)["wuerfe"].(float64))
		c, antwort := chRuf(t, code, "wurf", wer)
		if c != 200 {
			t.Fatalf("wurf: %d", c)
		}
		neu := antwort["game"].(map[string]any)
		p := neu["players"].([]any)[idx].(map[string]any)
		// Nach dem letzten erlaubten Wurf gibt der Server von selbst weiter;
		// dann ist der Tisch leer und der Zug fertig.
		if len(neu["wuerfel"].([]any)) < 1 && !p["chic"].(bool) && !p["fertig"].(bool) {
			t.Fatalf("Wurf ohne Würfel")
		}
		if int(p["wuerfe"].(float64)) != vorher+1 {
			t.Fatalf("Wurfzähler: %v → %v", vorher, p["wuerfe"])
		}
		wuersehen++

		// Solange die Wurfzahl offen ist, ist der Vorleger noch dran: er sagt an.
		if neu["status"].(string) == "active" && int(neu["current"].(float64)) == idx &&
			neu["wurfzahl"].(float64) == 0 {
			if c, _ := chRuf(t, code, "weitergeben", wer); c != 200 {
				t.Fatalf("weitergeben: %d", c)
			}
			nach := chStand(t, code, "a")
			if nach["wurfzahl"].(float64) < 1 {
				t.Fatalf("Wurfzahl nach der Ansage: %v", nach["wurfzahl"])
			}
		}

		// Nach jedem fertigen Zug gilt: das Hoch ist der beste Wert der Runde.
		check := chStand(t, code, "a")
		if check["status"].(string) == "active" {
			ps := check["players"].([]any)
			best := 0.0
			for _, q := range ps {
				qm := q.(map[string]any)
				if qm["fertig"].(bool) && !qm["chic"].(bool) {
					if w := qm["wert"].(float64); w > best {
						best = w
					}
				}
			}
			if best > 0 && check["hoch"].(float64) != best {
				t.Fatalf("Hoch %v, bester Wert %v", check["hoch"], best)
			}
		}
	}

	ende := chStand(t, code, "b")
	if ende["status"].(string) != "finished" {
		t.Fatalf("Status am Ende: %v", ende["status"])
	}
	if ende["phase"].(float64) != 2 {
		t.Fatalf("Partie endet nicht in Phase 2: %v", ende["phase"])
	}
	// Ein Chic kann in Phase 2 alle Filze vom Tisch nehmen; dann endet die
	// Partie laut chicago.go ohne Verlierer. Das ist kein Fehler, muss aber
	// begründet sein.
	if v, ok := ende["verlierer"].(string); ok {
		if v == "" {
			t.Fatalf("leerer Verlierer")
		}
	} else if note, _ := ende["note"].(string); !strings.Contains(note, "ohne Verlierer") {
		t.Fatalf("kein Verlierer ohne Begründung: %v", ende)
	}
	// Phase 1 hat bei zwei Spielern genau drei Filzrunden (n+1). Phase 2 kann
	// ausfallen: Hat nach Phase 1 nur einer Filze (etwa 3:0), ist die Partie
	// sofort entschieden.
	// Ein Chic (drei Einser) nimmt Filze aus dem Spiel und verlängert Phase 1
	// dadurch. Bei zwei Spielern sind es also mindestens drei Runden.
	if phasen1Runden < 3 {
		t.Fatalf("%d Runden in Phase 1 statt mindestens 3", phasen1Runden)
	}
	mitFilz := 0
	for _, p := range ende["players"].([]any) {
		if p.(map[string]any)["deckel"].(float64) > 0 {
			mitFilz++
		}
	}
	if _, hatVerlierer := ende["verlierer"].(string); hatVerlierer {
		if mitFilz != 1 {
			t.Fatalf("am Ende dürfen nur einen Filz haben, es sind %d", mitFilz)
		}
	} else if mitFilz != 0 {
		t.Fatalf("ohne Verlierer dürfen keine Filze übrig sein, es sind %d", mitFilz)
	}
	if runden != phasen1Runden+phasen2Runden {
		t.Fatalf("Rundenzähler: %d statt %d", runden, phasen1Runden+phasen2Runden)
	}
	if phasen2Runden == 0 && mitFilz != 1 {
		t.Fatalf("ohne Phase-2-Runde muss genau einer Filze haben")
	}
	// Drei Runden mit zwei Spielern sind mindestens sechs Züge – jeder Zug
	// hat wenigstens einen Wurf.
	if wuersehen < 6 {
		t.Fatalf("zu wenige Würfe: %d", wuersehen)
	}

	// Eine neue Partie setzt die Filze zurück.
	if c, antwort := chRuf(t, code, "reset", "b"); c != 200 {
		t.Fatalf("reset: %d", c)
	} else {
		s := antwort["game"].(map[string]any)
		if s["status"].(string) != "invited" || s["filze"].(float64) != 0 {
			t.Fatalf("reset: %v", s)
		}
	}
}

// ---- Abgeben, wenn keine Würfel mehr auf dem Tisch liegen ----
//
// Wer nach dem Liegenlassen keine Würfe mehr hat, muss abgeben können; sonst
// steht der Tisch, weil weder Wurf noch Halten noch Weitergeben erlaubt ist.
func TestChicagoWeitergebenNachLiegenlassen(t *testing.T) {
	room := chicagoTestTisch(t, botSchwer)
	g := room.Chicago
	if _, meldung := chicagoAktion(room, "mensch", "wurf", nil, nil); meldung != "" {
		t.Fatalf("Wurf abgelehnt: %s", meldung)
	}
	if len(g.Wuerfel) == 0 {
		t.Fatal("nach dem Wurf liegen keine Würfel")
	}
	if _, meldung := chicagoAktion(room, "mensch", "halten", []int{0}, nil); meldung != "" {
		t.Fatalf("Halten abgelehnt: %s", meldung)
	}
	if len(g.Wuerfel) != 0 {
		t.Fatalf("nach dem Halten liegen noch Würfel: %v", g.Wuerfel)
	}
	if _, meldung := chicagoAktion(room, "mensch", "weitergeben", nil, nil); meldung != "" {
		t.Fatalf("Weitergeben ohne Würfel am Tisch abgelehnt: %s", meldung)
	}
	if !g.Players[0].Fertig || g.Players[0].Wert == 0 {
		t.Fatalf("nach dem Weitergeben: %s", chicagoTestLage(g))
	}
	if _, meldung := chicagoAktion(room, "mensch", "weitergeben", nil, nil); meldung == "" {
		t.Fatal("ein zweites Weitergeben muss abgelehnt werden")
	}
}

// Der Bot darf bei erschöpften Würfen nicht aufgeben – sonst hängt der Tisch.
func TestChicagoBotGibtBeiErschoepftenWuerfenAb(t *testing.T) {
	room := chicagoTestTisch(t, botSchwer)
	g := room.Chicago
	g.Current = 1
	g.Wer = g.Players[1].ID
	g.Wuerfel = []int{}
	g.Players[1].Wuerfe = chMaxWuerfe(g)
	aktion, _, ok := chicagoBotAuftrag(g)
	if !ok || aktion != "weitergeben" {
		t.Fatalf("Bot-Auftrag: %q (ok=%v)", aktion, ok)
	}
	if !chicagoBotSchritt(room) {
		t.Fatalf("der Bot konnte nicht abgeben: %s", chicagoTestLage(g))
	}
	if !g.Players[1].Fertig {
		t.Fatalf("Bot-Zug nicht fertig: %s", chicagoTestLage(g))
	}
}

// Die Wertung beim Weitergeben und Halten kommt aus der Seite. Der Server
// prüft nur Grenzen und Zusammenhang: 1 … 100 je zählendem Würfel, höchstens
// 300. Die Zahl der zählenden Würfel gibt der Aufrufer mit.
func TestChicagoWertungGeprueft(t *testing.T) {
	g := chTestSpiel()
	g.Status = "active"
	g.Players[0].Halten = []int{1}
	g.Wuerfel = []int{6, 6}
	anzahl := chZaehlende(g, 0)
	if anzahl != 3 {
		t.Fatalf("zählende Würfel: %d, erwartet 3", anzahl)
	}
	wert := chTestEndwert(g, 0) // 100 + 60 + 60 = 220
	if wert != 220 {
		t.Fatalf("Endwert: %d, erwartet 220", wert)
	}
	if meldung := chWertungPruefen(g, anzahl, nil); meldung == "" {
		t.Fatal("ohne Wertung muss abgelehnt werden")
	}
	zuHoch := chHoechstwert + 1
	if meldung := chWertungPruefen(g, anzahl, &zuHoch); meldung == "" {
		t.Fatal("Wertung über 300 muss abgelehnt werden")
	}
	negativ := -1
	if meldung := chWertungPruefen(g, anzahl, &negativ); meldung == "" {
		t.Fatal("negative Wertung muss abgelehnt werden")
	}
	if meldung := chWertungPruefen(g, anzahl, &wert); meldung != "" {
		t.Fatalf("richtige Wertung abgelehnt: %s", meldung)
	}
	// Zusammenhang: je zählendem Würfel 1 … 100, also mit einem Würfel 1 … 100.
	if meldung := chWertungPruefen(g, 1, &wert); meldung == "" {
		t.Fatal("220 bei einem Würfel muss abgelehnt werden")
	}
	min := 1
	if meldung := chWertungPruefen(g, 3, &min); meldung == "" {
		t.Fatal("1 bei drei Würfeln muss abgelehnt werden")
	}
	// Beim Halten zählen nur die gelegten Würfel, nicht die offenen.
	if got := chZaehlNachHalten(g, 0, []int{0, 1}); got != 3 {
		t.Fatalf("nach dem Halten: %d Würfel, erwartet 3", got)
	}
	zwei := 2
	if meldung := chWertungPruefen(g, 1, &zwei); meldung != "" {
		t.Fatalf("2 bei einem gelegten Würfel abgelehnt: %s", meldung)
	}
	// Höchstens drei Würfel zählen, auch wenn mehr am Tisch liegen.
	g.Players[0].Halten = nil
	g.Wuerfel = []int{1, 1, 1, 1}
	if got := chZaehlende(g, 0); got != 3 {
		t.Fatalf("zählende Würfel bei vier: %d, erwartet 3", got)
	}
	if got := chAutoEndwert(g, 0); got != 300 {
		t.Fatalf("Auto-Endwert mit vier Würfeln: %d, erwartet 300", got)
	}
	// Über HTTP: ohne Wertung und mit falscher Wertung 400, mit richtiger 200.
	code := "CH09"
	mu.Lock()
	rooms[code] = &Room{
		Code: code, Created: time.Now(),
		Players: map[string]Player{
			"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
			"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()},
		},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	game := chTestSpiel()
	game.Status = "active"
	game.Current = 0
	game.Players[0].Wuerfe = 1
	game.Wuerfel = []int{1, 5}
	rooms[code].Chicago = game
	mu.Unlock()
	defer func() { mu.Lock(); delete(rooms, code); mu.Unlock() }()

	ruf := func(wert any) int {
		feld := map[string]any{"id": "a"}
		if wert != nil {
			feld["wert"] = wert
		}
		roh, _ := json.Marshal(feld)
		req := httptest.NewRequest(http.MethodPost, "/api/chicago?room="+code+"&action=weitergeben", strings.NewReader(string(roh)))
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(chicagoHandler)).ServeHTTP(rec, req)
		return rec.Code
	}
	if c := ruf(nil); c != 400 {
		t.Fatalf("ohne Wertung über HTTP: %d, erwartet 400", c)
	}
	if c := ruf(999); c != 400 {
		t.Fatalf("falsche Wertung über HTTP: %d, erwartet 400", c)
	}
	if game.Players[0].Fertig {
		t.Fatal("nach abgelehnter Wertung ist der Zug schon fertig")
	}
	end := chTestEndwert(game, 0) // 100 + 50 = 150
	if c := ruf(end); c != 200 {
		t.Fatalf("richtige Wertung über HTTP: %d, erwartet 200", c)
	}
	if !game.Players[0].Fertig || game.Players[0].Wert != end {
		t.Fatalf("nach dem Weitergeben: fertig %v, Wert %d statt %d", game.Players[0].Fertig, game.Players[0].Wert, end)
	}
}

// chTestWert ist die Wertung als Testdoppel (Eins 100, Sechs 60, sonst
// Augenzahl). Die Regel selbst steht in chicago-regeln.js.
func chTestWert(w []int) int {
	s := 0
	for _, a := range w {
		switch a {
		case 1:
			s += 100
		case 6:
			s += 60
		default:
			s += a
		}
	}
	return s
}

// chTestEndwert ist der Wert, den die Seite beim Weitergeben schickt.
func chTestEndwert(g *ChicagoGame, seat int) int {
	probe := append([]int(nil), g.Players[seat].Halten...)
	for _, a := range g.Wuerfel {
		if len(probe) >= 3 {
			break
		}
		probe = append(probe, a)
	}
	return chTestWert(probe)
}

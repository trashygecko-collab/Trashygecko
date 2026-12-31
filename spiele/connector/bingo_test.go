package main

import (
	"encoding/json"
	"math/rand"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func bingoTestRaum(t *testing.T, code string) *Room {
	t.Helper()
	now := time.Now()
	room := &Room{
		Code: code, OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
		Created: now, LastActive: now,
		Players: map[string]Player{
			"a": {Name: "Anna", Token: "ta", Last: now, LastAction: now},
			"b": {Name: "Ben", Token: "tb", Last: now, LastAction: now},
			"c": {Name: "Cem", Token: "tc", Last: now, LastAction: now},
		},
		Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	mu.Lock()
	rooms[code] = room
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})
	return room
}

func bingoRuf(t *testing.T, room *Room, id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
	t.Helper()
	if koerper == nil {
		koerper = map[string]any{}
	}
	koerper["id"] = id
	rumpf, _ := json.Marshal(koerper)
	req := httptest.NewRequest(http.MethodPost,
		mitToken(room.Code, id, "/api/bingo?room="+room.Code+"&action="+aktion),
		strings.NewReader(string(rumpf)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(bingoHandler)).ServeHTTP(rec, req)
	return rec
}

func bingoSicht(t *testing.T, room *Room, id string) *BingoGame {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet,
		mitToken(room.Code, id, "/api/bingo?room="+room.Code+"&id="+id), nil)
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(bingoHandler)).ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("Sicht %s: %d %s", id, rec.Code, rec.Body.String())
	}
	var antwort struct {
		Game *BingoGame `json:"game"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &antwort); err != nil {
		t.Fatalf("Sicht %s lesen: %v", id, err)
	}
	return antwort.Game
}

func bingoEigener(g *BingoGame, id string) BingoSpieler {
	for _, s := range g.Spieler {
		if s.ID == id {
			return s
		}
	}
	return BingoSpieler{}
}

func bingoKartePruefen(t *testing.T, wer string, karte []int) {
	t.Helper()
	if len(karte) != bingoFeld {
		t.Fatalf("%s: Karte hat %d Felder, erwartet %d", wer, len(karte), bingoFeld)
	}
	gesehen := map[int]bool{}
	for _, zahl := range karte {
		if zahl < 1 || zahl > bingoMaxZahl {
			t.Fatalf("%s: Zahl %d außerhalb von 1–%d", wer, zahl, bingoMaxZahl)
		}
		if gesehen[zahl] {
			t.Fatalf("%s: Zahl %d doppelt auf der Karte", wer, zahl)
		}
		gesehen[zahl] = true
	}
}

func bingoTestUhr(t *testing.T, saat int64) *time.Time {
	t.Helper()
	alt := bingoJetzt
	altSaat := bingoSaat.Load()
	altZaehler := bingoZaehler.Load()
	jetzt := time.Now().Add(time.Hour).Truncate(time.Second)
	bingoJetzt = func() time.Time { return jetzt }
	bingoSaat.Store(saat)
	bingoZaehler.Store(0)
	t.Cleanup(func() {
		bingoJetzt = alt
		bingoSaat.Store(altSaat)
		bingoZaehler.Store(altZaehler)
	})
	return &jetzt
}

func TestBingoRegeln(t *testing.T) {
	jetzt := bingoTestUhr(t, 1)
	room := bingoTestRaum(t, "TG-BIN1")

	if r := bingoRuf(t, room, "a", "create", nil); r.Code != http.StatusOK {
		t.Fatalf("create: %d %s", r.Code, r.Body.String())
	}
	if r := bingoRuf(t, room, "b", "join", nil); r.Code != http.StatusOK {
		t.Fatalf("join b: %d %s", r.Code, r.Body.String())
	}
	if r := bingoRuf(t, room, "c", "join", nil); r.Code != http.StatusOK {
		t.Fatalf("join c: %d %s", r.Code, r.Body.String())
	}
	if r := bingoRuf(t, room, "a", "start", nil); r.Code != http.StatusOK {
		t.Fatalf("start: %d %s", r.Code, r.Body.String())
	}

	g := bingoSicht(t, room, "a")
	if g == nil || g.Status != "spiel" || g.Runde != 1 || len(g.Spieler) != 3 {
		t.Fatalf("Start: %+v", g)
	}
	if g.Ziel != "eins" || len(g.Gezogen) != 0 || g.Rest != bingoMaxZahl {
		t.Fatalf("Startzustand: ziel=%q gezogen=%d rest=%d", g.Ziel, len(g.Gezogen), g.Rest)
	}
	if g.Pausiert || g.NaechsteZeit != jetzt.Add(bingoTakt).UnixMilli() {
		t.Fatalf("Takt nach Start: pausiert=%v naechste=%d erwartet=%d", g.Pausiert, g.NaechsteZeit, jetzt.Add(bingoTakt).UnixMilli())
	}

	// Karten: 25 verschiedene Zahlen 1–75, je Spieler eine eigene, fremde Karten geheim.
	karten := map[string][]int{}
	for _, id := range []string{"a", "b", "c"} {
		sicht := bingoSicht(t, room, id)
		eigene := bingoEigener(sicht, id)
		bingoKartePruefen(t, id, eigene.Karten[0])
		if len(eigene.Karten) != 1 || eigene.KartenAnzahl != 1 {
			t.Fatalf("%s: %d Karten bei KartenAnzahl %d", id, len(eigene.Karten), eigene.KartenAnzahl)
		}
		karten[id] = eigene.Karten[0]
		if len(eigene.Anzahl) != 1 || eigene.Anzahl[0] != 0 || len(eigene.Linien) != 1 || eigene.Linien[0] != 0 || eigene.Gewonnen {
			t.Fatalf("%s: frischer Stand falsch: %+v", id, eigene)
		}
		for _, s := range sicht.Spieler {
			if s.ID != id && len(s.Karten) != 0 {
				t.Fatalf("%s sieht fremde Karte von %s", id, s.ID)
			}
		}
	}
	for _, paar := range [][2]string{{"a", "b"}, {"a", "c"}, {"b", "c"}} {
		if bingoKartenGleich(karten[paar[0]], karten[paar[1]]) {
			t.Fatalf("%s und %s haben dieselbe Karte", paar[0], paar[1])
		}
	}

	// Vor Ablauf der 7,5 Sekunden wird nicht gezogen.
	*jetzt = jetzt.Add(bingoTakt - time.Millisecond)
	if g = bingoSicht(t, room, "a"); len(g.Gezogen) != 0 {
		t.Fatalf("zu früh gezogen: %v", g.Gezogen)
	}
	// Bei genau 7,5 Sekunden: eine Zahl, bei allen gleich.
	*jetzt = jetzt.Add(time.Millisecond)
	ga := bingoSicht(t, room, "a")
	gb := bingoSicht(t, room, "b")
	if len(ga.Gezogen) != 1 || ga.Rest != 74 {
		t.Fatalf("erste Ziehung: gezogen=%d rest=%d", len(ga.Gezogen), ga.Rest)
	}
	if !reflectIntsEqual(ga.Gezogen, gb.Gezogen) {
		t.Fatalf("Spieler sehen verschiedene Ziehungen: a=%v b=%v", ga.Gezogen, gb.Gezogen)
	}
	erste := append([]int{}, ga.Gezogen...)

	// 7499 ms später keine neue Zahl, nach 7500 ms die zweite.
	*jetzt = jetzt.Add(bingoTakt - time.Millisecond)
	if g = bingoSicht(t, room, "b"); len(g.Gezogen) != 1 {
		t.Fatalf("verfrühte zweite Ziehung: %v", g.Gezogen)
	}
	*jetzt = jetzt.Add(time.Millisecond)
	g = bingoSicht(t, room, "a")
	if len(g.Gezogen) != 2 {
		t.Fatalf("zweite Ziehung fehlt: %v", g.Gezogen)
	}
	if g.Gezogen[0] != erste[0] || g.Gezogen[1] < 1 || g.Gezogen[1] > bingoMaxZahl || g.Gezogen[0] == g.Gezogen[1] {
		t.Fatalf("Ziehungen nicht eindeutig: %v", g.Gezogen)
	}
	if b := bingoSicht(t, room, "c"); !reflectIntsEqual(g.Gezogen, b.Gezogen) || b.Rest != 73 {
		t.Fatalf("c sieht anderen Stand: %v / rest=%d", b.Gezogen, b.Rest)
	}

	// Markieren: nur eigene Karte, nur gezogene Zahlen.
	ich := bingoEigener(g, "a")
	aufKarte := map[int]bool{}
	for _, z := range ich.Karten[0] {
		aufKarte[z] = true
	}
	nichtAufKarte := 0
	for z := 1; z <= bingoMaxZahl; z++ {
		if !aufKarte[z] {
			nichtAufKarte = z
			break
		}
	}
	if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": nichtAufKarte}); r.Code != http.StatusConflict {
		t.Fatalf("fremde Karten-Zahl markiert: %d %s", r.Code, r.Body.String())
	}
	nichtGezogen := 0
	for _, z := range ich.Karten[0] {
		if !enthaeltZahl(g.Gezogen, z) {
			nichtGezogen = z
			break
		}
	}
	if nichtGezogen == 0 {
		t.Fatal("Testannahme verletzt: alle Kartenzahlen schon gezogen")
	}
	if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": nichtGezogen}); r.Code != http.StatusConflict || !strings.Contains(r.Body.String(), "noch nicht gezogen") {
		t.Fatalf("nicht gezogene Zahl markiert: %d %s", r.Code, r.Body.String())
	}

	// Bis mindestens eine Kartenzahl von A gezogen ist, weiter im Takt ziehen.
	treffer := 0
	for i := 0; i < 60; i++ {
		g = bingoSicht(t, room, "a")
		if g.Status != "spiel" {
			break
		}
		for _, z := range ich.Karten[0] {
			if enthaeltZahl(g.Gezogen, z) {
				treffer = z
				break
			}
		}
		if treffer != 0 {
			break
		}
		*jetzt = jetzt.Add(bingoTakt)
	}
	if treffer == 0 {
		t.Fatal("keine Kartenzahl von A gezogen")
	}
	if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": treffer}); r.Code != http.StatusOK {
		t.Fatalf("eigene gezogene Zahl markieren: %d %s", r.Code, r.Body.String())
	}
	if sichtA, sichtB := bingoSicht(t, room, "a"), bingoSicht(t, room, "b"); bingoEigener(sichtA, "a").Anzahl[0] != 1 ||
		len(bingoEigener(sichtA, "a").Markiert) != 1 || !reflectIntsEqual(bingoEigener(sichtA, "a").Markiert[0], []int{treffer}) ||
		bingoEigener(sichtB, "b").Anzahl[0] != 0 || len(bingoEigener(sichtB, "a").Markiert) != 0 {
		t.Fatalf("Markierung nicht getrennt: a=%+v b=%+v", bingoEigener(sichtA, "a"), bingoEigener(sichtB, "b"))
	}
	// Nochmal tippen entfernt die Markierung wieder.
	if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": treffer}); r.Code != http.StatusOK {
		t.Fatalf("Markierung entfernen: %d %s", r.Code, r.Body.String())
	}
	if sicht := bingoSicht(t, room, "a"); bingoEigener(sicht, "a").Anzahl[0] != 0 {
		t.Fatal("Markierung blieb stehen")
	}

	// Pause: Ziehung steht, Markierungen bleiben möglich, Restzeit bleibt erhalten.
	*jetzt = jetzt.Add(500 * time.Millisecond)
	if r := bingoRuf(t, room, "b", "pause", nil); r.Code != http.StatusOK {
		t.Fatalf("pause: %d %s", r.Code, r.Body.String())
	}
	g = bingoSicht(t, room, "a")
	if !g.Pausiert || g.NaechsteZeit != 0 || g.RestMs <= 0 || g.RestMs > bingoTakt.Milliseconds() {
		t.Fatalf("Pause nicht gesetzt: pausiert=%v naechste=%d rest=%d", g.Pausiert, g.NaechsteZeit, g.RestMs)
	}
	anzahlVorPause := len(g.Gezogen)
	restMs := g.RestMs
	*jetzt = jetzt.Add(30 * time.Second)
	if g = bingoSicht(t, room, "a"); len(g.Gezogen) != anzahlVorPause || !g.Pausiert {
		t.Fatalf("während Pause wurde gezogen: %v", g.Gezogen)
	}
	// Während der Pause kann A weiter markieren (gezogene Zahl auf eigener Karte).
	markeWaehrendPause := 0
	for _, z := range ich.Karten[0] {
		if enthaeltZahl(g.Gezogen, z) {
			markeWaehrendPause = z
			break
		}
	}
	if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": markeWaehrendPause}); r.Code != http.StatusOK {
		t.Fatalf("Markieren während Pause: %d %s", r.Code, r.Body.String())
	}
	// Fortsetzen: die Restzeit läuft weiter, nicht wieder volle 7,5 Sekunden.
	if r := bingoRuf(t, room, "a", "weiter", nil); r.Code != http.StatusOK {
		t.Fatalf("weiter: %d %s", r.Code, r.Body.String())
	}
	g = bingoSicht(t, room, "a")
	if g.Pausiert || g.NaechsteZeit != jetzt.UnixMilli()+restMs {
		t.Fatalf("Fortsetzen falsch: pausiert=%v naechste=%d erwartet=%d", g.Pausiert, g.NaechsteZeit, jetzt.UnixMilli()+restMs)
	}
	*jetzt = jetzt.Add(time.Duration(restMs-1) * time.Millisecond)
	if g = bingoSicht(t, room, "a"); len(g.Gezogen) != anzahlVorPause {
		t.Fatalf("zu früh nach Pause gezogen: %v", g.Gezogen)
	}
	*jetzt = jetzt.Add(time.Millisecond)
	if g = bingoSicht(t, room, "a"); g.Status == "spiel" && len(g.Gezogen) != anzahlVorPause+1 {
		t.Fatalf("nach Pause keine Ziehung: %v", g.Gezogen)
	}
	if g = bingoSicht(t, room, "b"); g == nil || g.Status != "ende" && len(g.Gezogen) != anzahlVorPause+1 {
		t.Fatalf("B sieht nach Pause anderen Stand: %+v", g)
	}

	// Verlassen und Aufräumen beschädigen den Raum nicht.
	mu.Lock()
	aktuell := rooms[room.Code].Bingo
	mu.Unlock()
	if drin, fertig, rest := bingoRemoveSeat(aktuell, "c", "Cem"); !drin || fertig || rest != 2 {
		t.Fatalf("Cem raus: drin=%v fertig=%v rest=%d", drin, fertig, rest)
	}
	if drin, fertig, rest := bingoRemoveSeat(aktuell, "b", "Ben"); !drin || !fertig || rest != 1 {
		t.Fatalf("Ben raus: drin=%v fertig=%v rest=%d", drin, fertig, rest)
	}
	if r := bingoRuf(t, room, "a", "reset", nil); r.Code != http.StatusOK {
		t.Fatalf("reset: %d %s", r.Code, r.Body.String())
	}
	if sicht := bingoSicht(t, room, "a"); sicht != nil {
		t.Fatal("Runde blieb nach reset stehen")
	}
}

func reflectIntsEqual(a, b []int) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

func TestBingoGewinnArtenUndNeueRunden(t *testing.T) {
	arten := []struct {
		name  string
		linie []int
	}{
		{"waagerecht", []int{0, 1, 2, 3, 4}},
		{"senkrecht", []int{0, 5, 10, 15, 20}},
		{"diagonal", []int{0, 6, 12, 18, 24}},
	}
	for idx, art := range arten {
		t.Run(art.name, func(t *testing.T) {
			jetzt := bingoTestUhr(t, int64(200+idx))
			room := bingoTestRaum(t, "TG-BIN-"+strings.ToUpper(art.name))
			// Nur zwei Spieler für die Gewinnprüfung; Cem bleibt als Dritter draußen.
			mu.Lock()
			delete(room.Players, "c")
			mu.Unlock()
			if r := bingoRuf(t, room, "a", "create", nil); r.Code != http.StatusOK {
				t.Fatalf("create: %d %s", r.Code, r.Body.String())
			}
			if r := bingoRuf(t, room, "b", "join", nil); r.Code != http.StatusOK {
				t.Fatalf("join: %d %s", r.Code, r.Body.String())
			}
			if r := bingoRuf(t, room, "a", "start", nil); r.Code != http.StatusOK {
				t.Fatalf("start: %d %s", r.Code, r.Body.String())
			}
			vorher := bingoSicht(t, room, "a")
			karteA := bingoEigener(vorher, "a").Karten[0]
			karteB := bingoEigener(bingoSicht(t, room, "b"), "b").Karten[0]
			ziele := make([]int, len(art.linie))
			for i, feld := range art.linie {
				ziele[i] = karteA[feld]
			}

			// Im Takt ziehen, bis alle fünf Zahlen der gewählten Linie gezogen sind.
			g := vorher
			for {
				alle := true
				for _, z := range ziele {
					if !enthaeltZahl(g.Gezogen, z) {
						alle = false
						break
					}
				}
				if alle {
					break
				}
				if g.Status != "spiel" {
					t.Fatalf("Runde endete vor der Gewinnlinie: %s", g.Note)
				}
				*jetzt = jetzt.Add(bingoTakt)
				g = bingoSicht(t, room, "a")
			}
			if g.Status != "spiel" {
				t.Fatalf("Runde schon vor dem Markieren beendet: %s", g.Note)
			}
			for i, zahl := range ziele {
				r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": zahl})
				if r.Code != http.StatusOK {
					t.Fatalf("Zielzahl %d markieren: %d %s", zahl, r.Code, r.Body.String())
				}
				if i < len(ziele)-1 {
					if zwischen := bingoSicht(t, room, "a"); zwischen.Status != "spiel" {
						t.Fatalf("Sieg zu früh nach %d Marken: %s", i+1, zwischen.Note)
					}
				}
			}
			// Der Sieg wird beim letzten Feld ausgelöst und ist für beide gleich.
			ga, gb := bingoSicht(t, room, "a"), bingoSicht(t, room, "b")
			if ga.Status != "ende" || ga.Sieger != "a" || ga.SiegerName != "Anna" {
				t.Fatalf("Sieg falsch: status=%s sieger=%q name=%q note=%q", ga.Status, ga.Sieger, ga.SiegerName, ga.Note)
			}
			if gb.Status != "ende" || gb.Sieger != "a" || gb.SiegerName != "Anna" {
				t.Fatalf("B sieht Sieg nicht: status=%s sieger=%q name=%q", gb.Status, gb.Sieger, gb.SiegerName)
			}
			if !bingoEigener(ga, "a").Gewonnen || bingoEigener(gb, "b").Gewonnen {
				t.Fatalf("Gewonnen-Zustand falsch: a=%v b=%v", bingoEigener(ga, "a").Gewonnen, bingoEigener(gb, "b").Gewonnen)
			}
			if !reflectIntsEqual(ga.Gezogen, gb.Gezogen) {
				t.Fatalf("Ziehungen nach Sieg verschieden: %v / %v", ga.Gezogen, gb.Gezogen)
			}

			// Nach dem Sieg wird nicht weitergezogen und nicht mehr markiert.
			anzahlGezogen := len(ga.Gezogen)
			*jetzt = jetzt.Add(bingoTakt * 3)
			if nach := bingoSicht(t, room, "a"); len(nach.Gezogen) != anzahlGezogen || nach.Status != "ende" {
				t.Fatalf("nach Sieg weitergezogen: %v", nach.Gezogen)
			}
			if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": ziele[0]}); r.Code != http.StatusConflict {
				t.Fatalf("Markieren nach Sieg: %d %s", r.Code, r.Body.String())
			}
			if r := bingoRuf(t, room, "a", "bingo", nil); r.Code != http.StatusBadRequest {
				t.Fatalf("alter Bingo-Ruf muss abgelehnt werden: %d %s", r.Code, r.Body.String())
			}
			if r := bingoRuf(t, room, "a", "ziehen", nil); r.Code != http.StatusBadRequest {
				t.Fatalf("altes manuelles Ziehen muss abgelehnt werden: %d %s", r.Code, r.Body.String())
			}

			// Neue Runde setzt Karten, Ziehungen, Marken, Sieger, Pause und Takt zurück.
			if r := bingoRuf(t, room, "b", "naechste", nil); r.Code != http.StatusOK {
				t.Fatalf("naechste: %d %s", r.Code, r.Body.String())
			}
			neu := bingoSicht(t, room, "a")
			if neu.Status != "spiel" || neu.Runde != 2 || len(neu.Gezogen) != 0 || neu.Rest != bingoMaxZahl ||
				neu.Sieger != "" || neu.SiegerName != "" || neu.Pausiert || neu.NaechsteZeit != jetzt.Add(bingoTakt).UnixMilli() {
				t.Fatalf("neue Runde falsch: %+v", neu)
			}
			for _, id := range []string{"a", "b"} {
				sicht := bingoSicht(t, room, id)
				eigene := bingoEigener(sicht, id)
				bingoKartePruefen(t, id+" Runde 2", eigene.Karten[0])
				if len(eigene.Anzahl) != 1 || eigene.Anzahl[0] != 0 || len(eigene.Linien) != 1 || eigene.Linien[0] != 0 || eigene.Gewonnen || len(eigene.Markiert) != 1 || len(eigene.Markiert[0]) != 0 {
					t.Fatalf("%s Runde 2 nicht frisch: %+v", id, eigene)
				}
				alt := karteA
				if id == "b" {
					alt = karteB
				}
				if bingoKartenGleich(alt, eigene.Karten[0]) {
					t.Fatalf("%s hat in Runde 2 dieselbe Karte wie vorher", id)
				}
			}
			if bingoKartenGleich(bingoEigener(bingoSicht(t, room, "a"), "a").Karten[0],
				bingoEigener(bingoSicht(t, room, "b"), "b").Karten[0]) {
				t.Fatal("Runde 2: beide Spieler haben dieselbe Karte")
			}

			// Ohne Markierungen läuft die Runde bis alle 75 Zahlen gezogen sind und endet ohne Sieger.
			vorRunde := neu.Runde
			for i := 0; i < bingoMaxZahl; i++ {
				*jetzt = jetzt.Add(bingoTakt)
				gesehen := bingoSicht(t, room, "a")
				if i == bingoMaxZahl-1 {
					// Nach der 75. Zahl: kurze Gnadenfrist zum Fertigmarkieren, noch kein Ende.
					if gesehen.Status != "spiel" || gesehen.Sieger != "" {
						t.Fatalf("75. Ziehung beendet zu früh: status=%s sieger=%q note=%q", gesehen.Status, gesehen.Sieger, gesehen.Note)
					}
					if len(gesehen.Gezogen) != bingoMaxZahl {
						t.Fatalf("nicht alle 75 gezogen: %d", len(gesehen.Gezogen))
					}
					alle := map[int]bool{}
					for _, z := range gesehen.Gezogen {
						if z < 1 || z > bingoMaxZahl || alle[z] {
							t.Fatalf("Ziehungsliste ungültig: %v", gesehen.Gezogen)
						}
						alle[z] = true
					}
					if len(alle) != bingoMaxZahl || gesehen.Rest != 0 {
						t.Fatalf("Ziehungsmenge unvollständig: %d rest=%d", len(alle), gesehen.Rest)
					}
					if b := bingoSicht(t, room, "b"); !reflectIntsEqual(b.Gezogen, gesehen.Gezogen) || b.Status != "spiel" {
						t.Fatalf("B sieht 75. Ziehung anders: status=%s %v", b.Status, b.Gezogen)
					}
					// In der Gnadenfrist darf noch markiert werden.
					marke := bingoEigener(gesehen, "a").Karten[0][0]
					if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": marke}); r.Code != http.StatusOK {
						t.Fatalf("Markieren in Gnadenfrist: %d %s", r.Code, r.Body.String())
					}
					if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": marke}); r.Code != http.StatusOK {
						t.Fatalf("Entmarkieren in Gnadenfrist: %d %s", r.Code, r.Body.String())
					}
				}
			}
			// Nach Ablauf der Gnadenfrist endet die Runde ohne Sieger.
			*jetzt = jetzt.Add(bingoTakt)
			ende := bingoSicht(t, room, "a")
			if ende.Status != "ende" || ende.Sieger != "" || ende.SiegerName != "" || len(ende.Gezogen) != bingoMaxZahl {
				t.Fatalf("Ende nach Gnadenfrist falsch: status=%s sieger=%q name=%q gezogen=%d", ende.Status, ende.Sieger, ende.SiegerName, len(ende.Gezogen))
			}
			if b := bingoSicht(t, room, "b"); b.Status != "ende" || b.Sieger != "" || !reflectIntsEqual(b.Gezogen, ende.Gezogen) {
				t.Fatalf("B sieht Ende anders: status=%s sieger=%q", b.Status, b.Sieger)
			}
			*jetzt = jetzt.Add(bingoTakt * 5)
			if nach := bingoSicht(t, room, "a"); len(nach.Gezogen) != bingoMaxZahl || nach.Status != "ende" {
				t.Fatalf("nach Rundenende weitergezogen: %v", nach.Gezogen)
			}
			if r := bingoRuf(t, room, "a", "naechste", nil); r.Code != http.StatusOK {
				t.Fatalf("naechste nach Unentschieden: %d %s", r.Code, r.Body.String())
			}
			if dritte := bingoSicht(t, room, "a"); dritte.Status != "spiel" || dritte.Runde != vorRunde+1 || len(dritte.Gezogen) != 0 {
				t.Fatalf("dritte Runde nicht frisch: %+v", dritte)
			}
		})
	}
}

// TestBingoTisch: das Spiel lässt sich anbieten, beitreten und starten wie die
// anderen Tischspiele.
func TestBingoTisch(t *testing.T) {
	bingoTestUhr(t, 999)
	room := bingoTestRaum(t, "TG-BIN2")
	mu.Lock()
	delete(room.Players, "c")
	mu.Unlock()

	if !istTisch("bingo") {
		t.Fatal("Bingo fehlt bei den Tischspielen")
	}
	if nr, text := spielAufruf(mussApi(t, "bingo"), room.Code, "create", map[string]any{"id": "a"}); nr >= 300 {
		t.Fatalf("create über den Connector: %d %s", nr, text)
	}
	if nr, text := spielAufruf(mussApi(t, "bingo"), room.Code, "join", map[string]any{"id": "b"}); nr >= 300 {
		t.Fatalf("join über den Connector: %d %s", nr, text)
	}
	mu.Lock()
	spieler := len(rooms[room.Code].Bingo.Spieler)
	mu.Unlock()
	if spieler != 2 {
		t.Fatalf("Plätze nach dem Beitritt: %d", spieler)
	}
	// Umbenennen erreicht auch den Bingo-Tisch.
	mu.Lock()
	rooms[room.Code].spielerUmbenennen("b", "Berta")
	name := rooms[room.Code].Bingo.Spieler[1].Name
	mu.Unlock()
	if name != "Berta" {
		t.Fatalf("Name am Tisch: %q", name)
	}
}

// bingoTestsKarte baut eine Karte, die zu allen Zahlen 1–75 passt.
func bingoTestAlleGezogen() []int {
	alle := make([]int, bingoMaxZahl)
	for i := range alle {
		alle[i] = i + 1
	}
	return alle
}

func bingoTestZweiKartenSpiel(ziel string) *BingoGame {
	rng := rand.New(rand.NewSource(77))
	kartenA := [][]int{bingoKarteBauenMit(rng), bingoKarteBauenMit(rng)}
	kartenB := [][]int{bingoKarteBauenMit(rng)}
	g := &BingoGame{
		ID: "TG-BINZ", HostID: "a", Status: "spiel", Ziel: ziel, Runde: 1,
		Gezogen: bingoTestAlleGezogen(), NaechsteZeit: bingoJetzt().Add(bingoTakt).UnixMilli(),
		Spieler: []BingoSpieler{
			{ID: "a", Name: "Anna", KartenAnzahl: 2, Karten: kartenA, Marken: bingoNeueMarken(2)},
			{ID: "b", Name: "Ben", KartenAnzahl: 1, Karten: kartenB, Marken: bingoNeueMarken(1)},
		},
	}
	g.bingoAuffrischen()
	return g
}

func TestBingoZweiKartenGetrennteGewinnpruefung(t *testing.T) {
	bingoTestUhr(t, 505)

	// Ziel „Zwei Reihen“: je eine volle Reihe auf Karte 1 und Karte 2 ist
	// zusammen noch kein Sieg – die Reihen werden nicht vermischt.
	g := bingoTestZweiKartenSpiel("zwei")
	a := &g.Spieler[0]
	if len(a.Karten) != 2 || bingoKartenGleich(a.Karten[0], a.Karten[1]) {
		t.Fatal("Spieler A hat nicht zwei unterschiedliche Karten")
	}
	if bingoKartenGleich(a.Karten[0], g.Spieler[1].Karten[0]) || bingoKartenGleich(a.Karten[1], g.Spieler[1].Karten[0]) {
		t.Fatal("Karten verschiedener Spieler sind gleich")
	}
	for k := 0; k < 5; k++ {
		if text := g.bingoMarkieren(0, 0, a.Karten[0][k]); text != "" {
			t.Fatalf("Karte 1 Reihe 1: %s", text)
		}
	}
	if g.Status != "spiel" {
		t.Fatal("Eine Reihe mit Ziel Zwei Reihen beendet die Runde zu früh")
	}
	for k := 0; k < 5; k++ {
		if text := g.bingoMarkieren(0, 1, a.Karten[1][k]); text != "" {
			t.Fatalf("Karte 2 Reihe 1: %s", text)
		}
	}
	if g.Status != "spiel" {
		t.Fatal("Zwei Reihen auf verschiedenen Karten wurden als Sieg gewertet")
	}
	if a.Anzahl[0] != 5 || a.Anzahl[1] != 5 || a.Linien[0] != 1 || a.Linien[1] != 1 {
		t.Fatalf("Zähler vermischt: anzahl=%v linien=%v", a.Anzahl, a.Linien)
	}
	if len(a.Markiert[0]) != 5 || len(a.Markiert[1]) != 5 {
		t.Fatalf("Markenlisten vermischt: %v / %v", a.Markiert[0], a.Markiert[1])
	}
	// Ein Feld auf Karte 2 lässt sich nicht über Karte 1 markieren.
	nurKarte2 := 0
	for _, z := range a.Karten[1] {
		if !enthaeltZahl(a.Karten[0], z) {
			nurKarte2 = z
			break
		}
	}
	if nurKarte2 == 0 {
		t.Fatal("Testannahme verletzt: Karten 1 und 2 haben dieselben Zahlen")
	}
	if text := g.bingoMarkieren(0, 0, nurKarte2); text == "" {
		t.Fatal("Zahl von Karte 2 wurde auf Karte 1 markiert")
	}
	if a.Anzahl[0] != 5 || a.Anzahl[1] != 5 {
		t.Fatalf("Fremde Karte verändert Zähler: %v", a.Anzahl)
	}
	// Zweite Reihe auf Karte 2: jetzt hat genau eine Karte zwei Reihen.
	for k := 5; k < 10; k++ {
		if text := g.bingoMarkieren(0, 1, a.Karten[1][k]); text != "" {
			t.Fatalf("Karte 2 Reihe 2: %s", text)
		}
	}
	if g.Status != "ende" || g.Sieger != "a" || !a.Gewonnen || g.Spieler[1].Gewonnen {
		t.Fatalf("Sieg nach zwei Reihen auf einer Karte falsch: status=%s sieger=%q", g.Status, g.Sieger)
	}
	if a.Linien[0] != 1 || a.Linien[1] != 2 {
		t.Fatalf("Linien nach Sieg: %v", a.Linien)
	}

	// Ziel „Volle Karte“: 24 Marken auf jeder Karte sind kein Sieg, die 25.
	// Marke auf einer Karte gewinnt.
	v := bingoTestZweiKartenSpiel("voll")
	va := &v.Spieler[0]
	for k := 0; k < 24; k++ {
		if text := v.bingoMarkieren(0, 0, va.Karten[0][k]); text != "" {
			t.Fatalf("volle Karte 1: %s", text)
		}
		if text := v.bingoMarkieren(0, 1, va.Karten[1][k]); text != "" {
			t.Fatalf("volle Karte 2: %s", text)
		}
	}
	if v.Status != "spiel" {
		t.Fatal("48 Marken auf zwei Karten wurden als volle Karte gewertet")
	}
	if va.Anzahl[0] != 24 || va.Anzahl[1] != 24 {
		t.Fatalf("Anzahl bei voll: %v", va.Anzahl)
	}
	if text := v.bingoMarkieren(0, 1, va.Karten[1][24]); text != "" {
		t.Fatalf("letztes Feld Karte 2: %s", text)
	}
	if v.Status != "ende" || v.Sieger != "a" {
		t.Fatalf("Volle Karte auf Karte 2 gewinnt nicht: status=%s sieger=%q", v.Status, v.Sieger)
	}

	// Ziel „Eine Reihe“: eine Reihe auf Karte 2 genügt, Karte 1 bleibt leer.
	e := bingoTestZweiKartenSpiel("eins")
	ea := &e.Spieler[0]
	for k := 0; k < 5; k++ {
		if text := e.bingoMarkieren(0, 1, ea.Karten[1][k*6]); text != "" {
			t.Fatalf("Diagonale Karte 2: %s", text)
		}
	}
	if e.Status != "ende" || e.Sieger != "a" || ea.Linien[0] != 0 || ea.Linien[1] != 1 {
		t.Fatalf("Diagonale auf Karte 2: status=%s linien=%v", e.Status, ea.Linien)
	}
}

func TestBingoKartenzahlUeberAPI(t *testing.T) {
	jetzt := bingoTestUhr(t, 606)
	room := bingoTestRaum(t, "TG-BIN4")
	mu.Lock()
	delete(room.Players, "c")
	mu.Unlock()
	if r := bingoRuf(t, room, "a", "create", map[string]any{"karten": 2}); r.Code != http.StatusOK {
		t.Fatalf("create mit zwei Karten: %d %s", r.Code, r.Body.String())
	}
	if r := bingoRuf(t, room, "b", "join", map[string]any{"karten": 1}); r.Code != http.StatusOK {
		t.Fatalf("join mit einer Karte: %d %s", r.Code, r.Body.String())
	}
	// Vor dem Austeilen: persönliche Zahl sichtbar, noch keine Karten.
	vorA := bingoSicht(t, room, "a")
	if bingoEigener(vorA, "a").KartenAnzahl != 2 || bingoEigener(vorA, "b").KartenAnzahl != 1 {
		t.Fatalf("Kartenzahlen vor Start: a=%d b=%d", bingoEigener(vorA, "a").KartenAnzahl, bingoEigener(vorA, "b").KartenAnzahl)
	}
	if len(bingoEigener(vorA, "a").Karten) != 0 {
		t.Fatal("Karten wurden schon vor dem Start ausgeteilt")
	}
	// Jeder darf nur die eigene Kartenzahl ändern; B stellt auf 2 um.
	if r := bingoRuf(t, room, "b", "karten", map[string]any{"karten": 2}); r.Code != http.StatusOK {
		t.Fatalf("karten ändern: %d %s", r.Code, r.Body.String())
	}
	if r := bingoRuf(t, room, "a", "start", nil); r.Code != http.StatusOK {
		t.Fatalf("start: %d %s", r.Code, r.Body.String())
	}
	ga := bingoSicht(t, room, "a")
	gb := bingoSicht(t, room, "b")
	a, b := bingoEigener(ga, "a"), bingoEigener(gb, "b")
	if len(a.Karten) != 2 || len(b.Karten) != 2 || a.KartenAnzahl != 2 || b.KartenAnzahl != 2 {
		t.Fatalf("Karten nach Start: a=%d b=%d", len(a.Karten), len(b.Karten))
	}
	for _, karte := range append(append([][]int{}, a.Karten...), b.Karten...) {
		bingoKartePruefen(t, "zwei Karten", karte)
	}
	alleKarten := append(append([][]int{}, a.Karten...), b.Karten...)
	for x := 0; x < len(alleKarten); x++ {
		for y := x + 1; y < len(alleKarten); y++ {
			if bingoKartenGleich(alleKarten[x], alleKarten[y]) {
				t.Fatalf("Karten %d und %d am Tisch sind gleich", x, y)
			}
		}
	}
	// Fremde Karten bleiben geheim; eigene Karten beider Spieler kommen an.
	aSiehtB := bingoEigener(ga, "b")
	if len(aSiehtB.Karten) != 0 || len(aSiehtB.Markiert) != 0 || len(aSiehtB.Anzahl) != 2 || len(aSiehtB.Linien) != 2 {
		t.Fatalf("fremde Sicht falsch: %+v", aSiehtB)
	}
	if len(a.Anzahl) != 2 || len(b.Anzahl) != 2 {
		t.Fatalf("Zählerlisten je Karte fehlen: a=%v b=%v", a.Anzahl, b.Anzahl)
	}
	// Während der Runde lässt sich die Kartenzahl nicht mehr ändern.
	if r := bingoRuf(t, room, "a", "karten", map[string]any{"karten": 1}); r.Code != http.StatusConflict {
		t.Fatalf("karten während der Runde: %d %s", r.Code, r.Body.String())
	}
	// Markieren auf beiden eigenen Karten getrennt; fremde Kartenzahl wird abgewiesen.
	*jetzt = jetzt.Add(bingoTakt * 10)
	g := bingoSicht(t, room, "a")
	ia := bingoEigener(g, "a")
	zahl0, zahl1 := ia.Karten[0][0], ia.Karten[1][0]
	for {
		if enthaeltZahl(g.Gezogen, zahl0) && enthaeltZahl(g.Gezogen, zahl1) {
			break
		}
		*jetzt = jetzt.Add(bingoTakt)
		g = bingoSicht(t, room, "a")
	}
	if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": zahl0, "karte": 0}); r.Code != http.StatusOK {
		t.Fatalf("Karte 1 markieren: %d %s", r.Code, r.Body.String())
	}
	if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": zahl1, "karte": 1}); r.Code != http.StatusOK {
		t.Fatalf("Karte 2 markieren: %d %s", r.Code, r.Body.String())
	}
	if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": zahl0, "karte": 2}); r.Code != http.StatusConflict {
		t.Fatalf("nicht vorhandene Karte 3: %d %s", r.Code, r.Body.String())
	}
	stand := bingoEigener(bingoSicht(t, room, "a"), "a")
	if stand.Anzahl[0] != 1 || stand.Anzahl[1] != 1 || len(stand.Markiert[0]) != 1 || len(stand.Markiert[1]) != 1 {
		t.Fatalf("Marken je Karte: anzahl=%v markiert=%v", stand.Anzahl, stand.Markiert)
	}
	// Entfernen auf Karte 1 lässt Karte 2 unberührt.
	if r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": zahl0, "karte": 0}); r.Code != http.StatusOK {
		t.Fatalf("Karte 1 entmarkieren: %d %s", r.Code, r.Body.String())
	}
	stand = bingoEigener(bingoSicht(t, room, "a"), "a")
	if stand.Anzahl[0] != 0 || stand.Anzahl[1] != 1 {
		t.Fatalf("Entmarkieren wirkte auf andere Karte: %v", stand.Anzahl)
	}
	// Ziel „Eine Reihe“ über die API: volle erste Reihe auf Karte 2 gewinnt,
	// Karte 1 bleibt dabei unberührt.
	for _, z := range stand.Karten[1][:5] {
		for {
			gesehen := bingoSicht(t, room, "a")
			if enthaeltZahl(gesehen.Gezogen, z) {
				break
			}
			if geseheStatus := bingoSicht(t, room, "a").Status; geseheStatus != "spiel" {
				t.Fatalf("Runde endete vor der Reihe: %s", geseheStatus)
			}
			*jetzt = jetzt.Add(bingoTakt)
		}
		if enthaeltZahl(stand.Markiert[1], z) {
			continue
		}
		r := bingoRuf(t, room, "a", "markieren", map[string]any{"zahl": z, "karte": 1})
		if r.Code != http.StatusOK {
			t.Fatalf("Reihe auf Karte 2 markieren (%d): %d %s", z, r.Code, r.Body.String())
		}
	}
	ende := bingoSicht(t, room, "a")
	if ende.Status != "ende" || ende.Sieger != "a" {
		t.Fatalf("Reihe auf Karte 2 gewinnt nicht: status=%s sieger=%q", ende.Status, ende.Sieger)
	}
	fertig := bingoEigener(ende, "a")
	if fertig.Linien[0] != 0 || fertig.Linien[1] != 1 || fertig.Anzahl[0] != 0 || fertig.Anzahl[1] != 5 {
		t.Fatalf("Gewinnpruefung vermischt: anzahl=%v linien=%v", fertig.Anzahl, fertig.Linien)
	}
	if ende.Spieler[1].Gewonnen {
		t.Fatal("fremder Spieler als Sieger markiert")
	}
}

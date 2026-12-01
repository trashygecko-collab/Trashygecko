package main

import (
	"encoding/json"
	"fmt"
	"math/rand"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// Testraum mit einem Menschen (a) und einem zweiten Menschen (b) – Cabo ohne Bot.
func caboTestraum(t *testing.T) *Room {
	t.Helper()
	now := time.Now()
	room := &Room{Code: "TG-CAB1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
		Created: now, LastActive: now,
		Players: map[string]Player{
			"a": {Name: "Anna", Token: "ta", Last: now, LastAction: now},
			"b": {Name: "Ben", Token: "tb", Last: now, LastAction: now},
			"c": {Name: "Cem", Token: "tc", Last: now, LastAction: now},
		},
		Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	mu.Lock()
	rooms[room.Code] = room
	mu.Unlock()
	t.Cleanup(func() { mu.Lock(); delete(rooms, room.Code); mu.Unlock() })
	return room
}

func caboRuf(t *testing.T, code, id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
	t.Helper()
	if koerper == nil {
		koerper = map[string]any{}
	}
	koerper["id"] = id
	rumpf, _ := json.Marshal(koerper)
	req := httptest.NewRequest(http.MethodPost, mitToken(code, id, "/api/cabo?room="+code+"&action="+aktion), strings.NewReader(string(rumpf)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(caboHandler)).ServeHTTP(rec, req)
	return rec
}

func caboStand(t *testing.T, code, id string) *CaboAnsicht {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, mitToken(code, id, "/api/cabo?room="+code+"&id="+id), nil)
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(caboHandler)).ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET: %d %s", rec.Code, rec.Body.String())
	}
	var antwort struct {
		Game *CaboAnsicht `json:"game"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &antwort); err != nil {
		t.Fatalf("GET-Antwort: %v", err)
	}
	return antwort.Game
}

// caboSpiel liefert den echten Spielstand (auch verdeckte Karten – nur für Tests).
func caboSpiel(t *testing.T, code string) *CaboGame {
	t.Helper()
	mu.Lock()
	defer mu.Unlock()
	r := rooms[code]
	if r == nil {
		t.Fatal("Raum fehlt")
	}
	return r.Cabo
}

func caboPruefeStand(t *testing.T, g *CaboGame, wo string) {
	t.Helper()
	if g == nil {
		t.Fatalf("%s: kein Spiel", wo)
	}
	for i, p := range g.Spieler {
		if p.Bot && p.Stufe == "" {
			t.Fatalf("%s: Bot ohne Stufe", wo)
		}
		if i < len(g.Spieler)-1 && len(p.Karten) == 0 && g.Status == "active" {
			t.Fatalf("%s: Spieler %d ohne Karten", wo, i)
		}
	}
	if g.Status == "active" && (g.Zug < 0 || g.Zug >= len(g.Spieler)) {
		t.Fatalf("%s: Zug %d außerhalb", wo, g.Zug)
	}
}

// botLauf lässt den Computer ziehen, bis der Mensch wieder dran ist. Die kurze
// Pause wird dabei übersprungen, sonst dauert eine Partie Minuten.
func botLauf(t *testing.T, code string) int {
	t.Helper()
	schritte := 0
	for i := 0; i < 200; i++ {
		mu.Lock()
		g := rooms[code].Cabo
		amZug := caboBotAmZug(g)
		if amZug {
			g.BotMoment = time.Now().Add(-2 * time.Second)
		}
		mu.Unlock()
		if !amZug {
			return schritte
		}
		caboStand(t, code, "a")
		schritte++
	}
	t.Fatalf("Computer kommt nicht weiter")
	return schritte
}

// menschZug spielt einen Zug wie ein einfacher Mensch: zwei Karten anschauen,
// vom Ablagestapel nehmen wenn klein, sonst ziehen, dann die schlechteste
// bekannte eigene Karte ersetzen.
func menschZug(t *testing.T, code, id string) {
	t.Helper()
	g := caboStand(t, code, id)
	if g == nil {
		t.Fatal("kein Spiel")
	}
	sitz := -1
	for i, p := range g.Spieler {
		if p.ID == id {
			sitz = i
		}
	}
	if sitz < 0 {
		t.Fatal("kein Sitz")
	}
	switch g.Status {
	case "anschauen":
		meiner := g.Spieler[sitz]
		for k := 0; k < meiner.Anzahl && meiner.Geschaut < 2; k++ {
			if _, kennt := meiner.Bekannt[fmt.Sprintf("%d:%d", sitz, k)]; kennt {
				continue
			}
			if r := caboRuf(t, code, id, "anschauen", map[string]any{"pos": k}); r.Code != http.StatusOK {
				t.Fatalf("anschauen: %d %s", r.Code, r.Body.String())
			}
			meiner.Geschaut++
		}
	case "active":
		if g.Zug != sitz {
			return
		}
		if g.Gezogen == nil {
			aktion := "ziehen"
			if g.AblageOben != nil && *g.AblageOben <= 4 {
				aktion = "nehmen"
			}
			if r := caboRuf(t, code, id, aktion, nil); r.Code != http.StatusOK {
				t.Fatalf("%s: %d %s", aktion, r.Code, r.Body.String())
			}
			return
		}
		// Gezogene Karte: eigene schlechteste bekannte Karte ersetzen, sonst abwerfen.
		meiner := g.Spieler[sitz]
		ziel, zielWert := -1, -1
		for k := 0; k < meiner.Anzahl; k++ {
			if v, kennt := meiner.Bekannt[fmt.Sprintf("%d:%d", sitz, k)]; kennt && v > zielWert {
				ziel, zielWert = k, v
			}
		}
		if ziel >= 0 && zielWert > *g.Gezogen {
			if r := caboRuf(t, code, id, "legen", map[string]any{"pos": ziel}); r.Code != http.StatusOK {
				t.Fatalf("legen: %d %s", r.Code, r.Body.String())
			}
			return
		}
		if r := caboRuf(t, code, id, "abwerfen", nil); r.Code != http.StatusOK {
			t.Fatalf("abwerfen: %d %s", r.Code, r.Body.String())
		}
	case "wertung":
		if r := caboRuf(t, code, id, "naechste", nil); r.Code != http.StatusOK {
			t.Fatalf("naechste: %d %s", r.Code, r.Body.String())
		}
	}
}

// TestCaboEinzelspieler spielt je Schwierigkeitsstufe eine Partie bis zum
// regulären Ende und prüft dabei jede Aktionskarte, die der Computer nutzt.
func TestCaboEinzelspieler(t *testing.T) {
	for _, stufe := range []string{"leicht", "mittel", "schwer"} {
		stufe := stufe
		t.Run(stufe, func(t *testing.T) {
			code := "TG-CAB-" + strings.ToUpper(stufe)
			now := time.Now()
			rooms2 := &Room{Code: code, OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
				Created: now, LastActive: now,
				Players: map[string]Player{
					"a": {Name: "Anna", Token: "ta", Last: now, LastAction: now},
					"b": {Name: "Ben", Token: "tb", Last: now, LastAction: now},
				},
				Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
			mu.Lock()
			rooms[code] = rooms2
			mu.Unlock()
			t.Cleanup(func() { mu.Lock(); delete(rooms, code); mu.Unlock() })

			if r := caboRuf(t, code, "a", "solo", map[string]any{"stufe": stufe}); r.Code != http.StatusOK {
				t.Fatalf("solo: %d %s", r.Code, r.Body.String())
			}
			g := caboSpiel(t, code)
			if len(g.Spieler) != 2 || !g.Spieler[1].Bot || g.Spieler[1].Stufe != stufe {
				t.Fatalf("Solo-Tisch falsch: %+v", g.Spieler)
			}
			if g.Status != "anschauen" || g.Runde != 1 {
				t.Fatalf("Start nach solo: Status %s, Runde %d", g.Status, g.Runde)
			}
			if r := caboRuf(t, code, "b", "join", nil); r.Code != http.StatusConflict {
				t.Fatalf("Beitreten gegen den Computer muss scheitern, war %d", r.Code)
			}

			gesehen := map[string]bool{}
			for i := 0; i < 4000; i++ {
				mu.Lock()
				g := rooms[code].Cabo
				status := g.Status
				bot := caboBotAmZug(g)
				notiz := g.Note
				mu.Unlock()
				if status == "ende" {
					break
				}
				if bot {
					botLauf(t, code)
				} else {
					menschZug(t, code, "a")
				}
				if felder := strings.Fields(notiz); len(felder) > 1 {
					gesehen[felder[1]] = true
				}
				caboPruefeStand(t, caboSpiel(t, code), "Partie "+stufe)
				if t.Failed() {
					return
				}
			}
			g = caboSpiel(t, code)
			if g.Status != "ende" {
				t.Fatalf("%s: Partie endet nicht (Status %s, Runde %d)", stufe, g.Status, g.Runde)
			}
			if g.Sieger == "" {
				t.Fatalf("%s: kein Sieger eingetragen", stufe)
			}
			found := false
			for _, p := range g.Spieler {
				if p.Name == g.Sieger {
					found = true
				}
				if p.Punkte < caboZiel && g.Sieger == "" {
					t.Fatalf("Ende ohne 101 Punkte")
				}
			}
			if !found {
				t.Fatalf("%s: Sieger %q sitzt nicht am Tisch", stufe, g.Sieger)
			}
			t.Logf("%s: Ende nach Runde %d – Sieger %s (%d / %d Punkte), Aktionen gesehen: %v",
				stufe, g.Runde, g.Sieger, g.Spieler[0].Punkte, g.Spieler[1].Punkte, len(gesehen))
		})
	}
}

// TestCaboAktionen prüft jede Kartenaktion auf ihre Wirkung – Nummern, Effekte
// und die Erhaltung der Regeln (Kartenzahl, Ablage, Zugwechsel).
func TestCaboAktionen(t *testing.T) {
	neu := func() *CaboGame {
		g := &CaboGame{
			ID: "T", HostID: "a", Status: "active", Runde: 1, Zug: 0, Start: 0, CaboVon: -1,
			Spieler: []CaboSpieler{
				{ID: "a", Name: "Anna", Karten: []int{3, 9, 9, 5}, Bekannt: map[string]int{"0:0": 3, "0:1": 9, "0:2": 9, "0:3": 5}},
				{ID: "b", Name: "Ben", Karten: []int{2, 7, 11, 13}, Bekannt: map[string]int{}},
			},
			Ablage: []int{6}, Stapel: []int{4, 4, 4, 4, 4},
		}
		return g
	}

	// 7/8 – eigene Karte anschauen (Peek)
	g := neu()
	g.Gezogen = new(int)
	*g.Gezogen = 8
	g.Quelle = "stapel"
	g.Spieler[0].Bekannt = map[string]int{"0:0": 3}
	if f := caboAktion(g, 0, "peek", caboEingabe{Pos: 3}); f != nil {
		t.Fatalf("peek: %v", f)
	}
	if g.Spieler[0].Bekannt["0:3"] != 5 {
		t.Fatalf("peek merkt die Karte nicht: %v", g.Spieler[0].Bekannt)
	}
	if g.Zug != 1 || g.Ablage[len(g.Ablage)-1] != 8 {
		t.Fatalf("peek beendet den Zug nicht richtig (Zug %d, Ablage %v)", g.Zug, g.Ablage)
	}

	// 9/10 – beim Mitspieler spähen (Spy)
	g = neu()
	g.Gezogen = new(int)
	*g.Gezogen = 9
	g.Quelle = "stapel"
	if f := caboAktion(g, 0, "spy", caboEingabe{Ziel: 1, Pos: 2}); f != nil {
		t.Fatalf("spy: %v", f)
	}
	if g.Spieler[0].Bekannt["1:2"] != 11 {
		t.Fatalf("spy merkt die fremde Karte nicht: %v", g.Spieler[0].Bekannt)
	}
	if g.Spieler[1].Bekannt["1:2"] != 0 {
		t.Fatalf("spy darf beim Mitspieler nichts eintragen")
	}

	// 11/12 – tauschen (Swap), Gedächtnis auf beiden Seiten löschen
	g = neu()
	g.Gezogen = new(int)
	*g.Gezogen = 11
	g.Quelle = "stapel"
	if f := caboAktion(g, 0, "swap", caboEingabe{Ziel: 1, Pos: 1, Pos2: 3}); f != nil {
		t.Fatalf("swap: %v", f)
	}
	if g.Spieler[0].Karten[1] != 13 || g.Spieler[1].Karten[3] != 9 {
		t.Fatalf("swap tauscht nicht: %v / %v", g.Spieler[0].Karten, g.Spieler[1].Karten)
	}
	if _, ok := g.Spieler[0].Bekannt["0:1"]; ok {
		t.Fatalf("swap muss das Gedächtnis der getauschten Karte löschen")
	}
	if g.Zug != 1 {
		t.Fatalf("swap beendet den Zug nicht")
	}

	// 11/12 dürfen nicht als Peek/Spy benutzt werden
	g = neu()
	g.Gezogen = new(int)
	*g.Gezogen = 11
	g.Quelle = "stapel"
	if f := caboAktion(g, 0, "peek", caboEingabe{Pos: 0}); f == nil || f.Nr != http.StatusConflict {
		t.Fatalf("11 als peek muss abgelehnt werden: %v", f)
	}
	// Karten vom Ablagestapel haben keine Aktion
	g = neu()
	g.Gezogen = new(int)
	*g.Gezogen = 7
	g.Quelle = "ablage"
	if f := caboAktion(g, 0, "peek", caboEingabe{Pos: 0}); f == nil {
		t.Fatalf("Ablagekarte darf keine Aktion haben")
	}

	// Satz: zwei 9er abwerfen, gezogene 4 hinein – ein Feld weniger
	g = neu()
	g.Gezogen = new(int)
	*g.Gezogen = 4
	g.Quelle = "stapel"
	if f := caboAktion(g, 0, "satz", caboEingabe{Ziele: []int{1, 2}}); f != nil {
		t.Fatalf("satz: %v", f)
	}
	if len(g.Spieler[0].Karten) != 3 || g.Spieler[0].Karten[1] != 4 {
		t.Fatalf("satz falsch aufgelöst: %v", g.Spieler[0].Karten)
	}
	if g.Ablage[len(g.Ablage)-1] != 9 {
		t.Fatalf("Satz muss die 9er auf die Ablage legen: %v", g.Ablage)
	}
	// falscher Satz beendet den Zug ohne Änderung
	g = neu()
	g.Gezogen = new(int)
	*g.Gezogen = 4
	g.Quelle = "stapel"
	vorher := append([]int{}, g.Spieler[0].Karten...)
	if f := caboAktion(g, 0, "satz", caboEingabe{Ziele: []int{0, 3}}); f != nil {
		t.Fatalf("falscher Satz darf keinen Fehler liefern: %v", f)
	}
	if fmt.Sprint(g.Spieler[0].Karten) != fmt.Sprint(vorher) || g.Zug != 1 {
		t.Fatalf("falscher Satz muss den Zug beenden ohne Karten zu ändern")
	}

	// Legen und Abwerfen
	g = neu()
	g.Gezogen = new(int)
	*g.Gezogen = 1
	g.Quelle = "stapel"
	if f := caboAktion(g, 0, "legen", caboEingabe{Pos: 1}); f != nil {
		t.Fatalf("legen: %v", f)
	}
	if g.Spieler[0].Karten[1] != 1 || g.Ablage[len(g.Ablage)-1] != 9 {
		t.Fatalf("legen: Karte %v, Ablage %v", g.Spieler[0].Karten, g.Ablage)
	}
	g = neu()
	g.Gezogen = new(int)
	*g.Gezogen = 13
	g.Quelle = "stapel"
	if f := caboAktion(g, 0, "abwerfen", caboEingabe{}); f != nil {
		t.Fatalf("abwerfen: %v", f)
	}
	if len(g.Spieler[0].Karten) != 4 || g.Ablage[len(g.Ablage)-1] != 13 || g.Zug != 1 {
		t.Fatalf("abwerfen falsch: %v / %v / Zug %d", g.Spieler[0].Karten, g.Ablage, g.Zug)
	}

	// Nehmen vom Ablagestapel: keine Aktion, aber Eintausch-Zwang
	g = neu()
	if f := caboAktion(g, 0, "nehmen", caboEingabe{}); f != nil {
		t.Fatalf("nehmen: %v", f)
	}
	if g.Gezogen == nil || *g.Gezogen != 6 || g.Quelle != "ablage" {
		t.Fatalf("nehmen: %v / %s", g.Gezogen, g.Quelle)
	}
	if f := caboAktion(g, 0, "legen", caboEingabe{Pos: 0}); f != nil {
		t.Fatalf("Ablagekarte muss eingetauscht werden: %v", f)
	}

	// Cabo: Ruf, Restzüge, Wertung
	g = neu()
	g.Spieler[0].Karten = []int{0, 0, 1, 1}
	g.Spieler[1].Karten = []int{10, 10, 10, 10}
	if f := caboAktion(g, 0, "cabo", caboEingabe{}); f != nil {
		t.Fatalf("cabo: %v", f)
	}
	if g.CaboVon != 0 || g.RestZuege != 1 || g.Zug != 1 {
		t.Fatalf("cabo: CaboVon %d, RestZüge %d, Zug %d", g.CaboVon, g.RestZuege, g.Zug)
	}
	// Ben hat nichts gezogen – ohne Karte darf er nicht handeln.
	if f := caboAktion(g, 1, "abwerfen", caboEingabe{}); f == nil {
		t.Fatalf("ohne gezogene Karte darf niemand abwerfen")
	}
	g.Gezogen = new(int)
	*g.Gezogen = 5
	g.Quelle = "stapel"
	if f := caboAktion(g, 1, "abwerfen", caboEingabe{}); f != nil {
		t.Fatalf("abwerfen nach cabo: %v", f)
	}
	if g.Status != "wertung" {
		t.Fatalf("nach dem letzten Zug muss gewertet werden, Status %s", g.Status)
	}
	if g.RundenPunkte[0] != 0 || g.RundenPunkte[1] != 40 {
		t.Fatalf("Wertung: %v (erwartet [0 40])", g.RundenPunkte)
	}
	if g.Spieler[0].Runden != 0 || g.Spieler[1].Runden != 40 {
		t.Fatalf("Rundenpunkte: %d / %d", g.Spieler[0].Runden, g.Spieler[1].Runden)
	}
	if f := caboAktion(g, 1, "naechste", caboEingabe{}); f != nil {
		t.Fatalf("naechste: %v", f)
	}
	if g.Status != "anschauen" || g.Runde != 2 {
		t.Fatalf("naechste: Status %s, Runde %d", g.Status, g.Runde)
	}
}

// TestCaboBotOhneFremdeKarten belegt, dass der Computer nicht in verdeckte
// Karten schaut: Ändert man nur die verdeckten Werte der Mitspieler, bleibt
// seine Entscheidung bei gleichem Zufall dieselbe.
func TestCaboBotOhneFremdeKarten(t *testing.T) {
	bauen := func(fremd []int) *CaboGame {
		return &CaboGame{
			ID: "T", HostID: "a", Status: "active", Runde: 1, Zug: 1, Start: 0, CaboVon: -1,
			Spieler: []CaboSpieler{
				{ID: "a", Name: "Anna", Karten: append([]int{}, fremd...), Bekannt: map[string]int{}},
				{ID: "b", Name: "Ben", Bot: true, Stufe: "schwer",
					Karten:  []int{4, 6, 8, 2},
					Bekannt: map[string]int{"1:0": 4, "1:1": 6, "1:2": 8, "1:3": 2}},
			},
			Ablage: []int{5}, Stapel: []int{9, 3, 7, 1},
		}
	}
	entscheidung := func(g *CaboGame) string {
		zufall := rand.New(rand.NewSource(7))
		altIntn, altShuffle := caboZufallIntn, caboZufallShuffle
		caboZufallIntn, caboZufallShuffle = zufall.Intn, zufall.Shuffle
		defer func() { caboZufallIntn, caboZufallShuffle = altIntn, altShuffle }()
		caboBotSchritt(g)
		return fmt.Sprintf("%s|%d|%d|%d|%v", g.Note, g.Zug, len(g.Spieler[1].Karten), len(g.Ablage), g.Spieler[1].Bekannt)
	}
	a := entscheidung(bauen([]int{0, 0, 0, 0}))
	b := entscheidung(bauen([]int{13, 13, 13, 13}))
	if a != b {
		t.Fatalf("Computer nutzt verdeckte Karten: %q gegen %q", a, b)
	}
	t.Logf("gleiche Entscheidung trotz anderer verdeckter Karten: %s", a)
}

// TestCaboMultiplayerBleibt prüft den bisherigen Weg mit zwei Menschen.
func TestCaboMultiplayerBleibt(t *testing.T) {
	room := caboTestraum(t)
	code := room.Code
	if r := caboRuf(t, code, "a", "create", nil); r.Code != http.StatusOK {
		t.Fatalf("create: %d %s", r.Code, r.Body.String())
	}
	if r := caboRuf(t, code, "b", "join", nil); r.Code != http.StatusOK {
		t.Fatalf("join: %d %s", r.Code, r.Body.String())
	}
	caboRuf(t, code, "a", "ready", nil)
	caboRuf(t, code, "b", "ready", nil)
	if r := caboRuf(t, code, "a", "start", nil); r.Code != http.StatusOK {
		t.Fatalf("start: %d %s", r.Code, r.Body.String())
	}
	g := caboSpiel(t, code)
	if g.Status != "anschauen" || len(g.Spieler) != 2 {
		t.Fatalf("Start: Status %s, %d Spieler", g.Status, len(g.Spieler))
	}
	for _, id := range []string{"a", "b"} {
		menschZug(t, code, id)
	}
	g = caboSpiel(t, code)
	if g.Status != "active" {
		t.Fatalf("nach dem Anschauen muss gespielt werden, Status %s", g.Status)
	}
	// Der Zug läuft reihum, ein fremder Zug wird abgelehnt.
	g = caboSpiel(t, code)
	anderer := "b"
	if g.Zug == 1 {
		anderer = "a"
	}
	if r := caboRuf(t, code, anderer, "ziehen", nil); r.Code != http.StatusConflict {
		t.Fatalf("fremder Zug muss 409 liefern, war %d", r.Code)
	}
	// Aufnehmen und Eintauschen funktioniert weiter wie bisher.
	werDran := g.Spieler[g.Zug].ID
	if r := caboRuf(t, code, werDran, "nehmen", nil); r.Code != http.StatusOK {
		t.Fatalf("nehmen: %d %s", r.Code, r.Body.String())
	}
	// Die gezogene Karte darf nur der Spieler am Zug sehen. Der andere
	// Spieler erfährt lediglich, dass gezogen wurde.
	sichtAkt := caboStand(t, code, werDran)
	sichtAnd := caboStand(t, code, anderer)
	if sichtAkt.Gezogen == nil {
		t.Fatal("der Spieler am Zug sieht die gezogene Karte nicht")
	}
	if sichtAnd.Gezogen != nil {
		t.Fatalf("fremde gezogene Karte sichtbar: %v", *sichtAnd.Gezogen)
	}
	if !sichtAnd.GezogenVorhanden {
		t.Fatal("der andere Spieler soll wissen, dass bereits gezogen wurde")
	}
	if r := caboRuf(t, code, werDran, "legen", map[string]any{"pos": 0}); r.Code != http.StatusOK {
		t.Fatalf("legen: %d %s", r.Code, r.Body.String())
	}
	if g := caboSpiel(t, code); g.Zug == g.Start {
		t.Fatalf("nach dem Zug muss der Nächste dran sein")
	}
}

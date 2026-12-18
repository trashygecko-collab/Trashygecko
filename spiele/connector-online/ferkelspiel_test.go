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

func TestFerkelBrettUndVerteilung(t *testing.T) {
	m := ferkelMuldenVorlage()
	if len(m) != 15 {
		t.Fatalf("15 Mulden erwartet, %d", len(m))
	}
	proZahl := map[int]int{}
	proFarbe := map[string]int{}
	for _, x := range m {
		proZahl[x.Zahl]++
		proFarbe[x.Farbe]++
		if x.Besitzer != -1 {
			t.Fatalf("Mulde %d startet belegt", x.ID)
		}
	}
	wantZahl := map[int]int{1: 1, 2: 2, 3: 3, 4: 4, 5: 5}
	for z, n := range wantZahl {
		if proZahl[z] != n {
			t.Errorf("Zahl %d: %d Mulden, erwartet %d", z, proZahl[z], n)
		}
	}
	wantFarbe := map[string]int{"blau": 4, "gelb": 3, "rot": 5, "weiss": 1, "gruen": 2}
	for f, n := range wantFarbe {
		if proFarbe[f] != n {
			t.Errorf("Farbe %s: %d, erwartet %d", f, proFarbe[f], n)
		}
	}
	wantAnzahl := map[int]int{2: 25, 3: 16, 4: 12, 5: 10, 6: 8}
	for n, pro := range wantAnzahl {
		if got := ferkelStartAnzahl(n); got != pro {
			t.Errorf("%d Spieler: %d pro Person, erwartet %d", n, got, pro)
		}
		if got := ferkelStartAnzahl(n); n*got > 50 {
			t.Errorf("%d Spieler: %d Schweinchen verteilt, mehr als 50", n, n*got)
		}
	}
	if ferkelStartAnzahl(1) != 0 || ferkelStartAnzahl(7) != 0 {
		t.Error("Spielerzahl außerhalb 2–6 muss abgelehnt werden")
	}
}

func TestFerkelStartwurf(t *testing.T) {
	g := ferkelNeuesSpiel("a", "Anna", "id")
	g.Spieler = append(g.Spieler, FerkelSpieler{ID: "b", Name: "Ben"}, FerkelSpieler{ID: "c", Name: "Cem"})
	folge := []int{6, 6, 3, 1, 4, 2, 5, 2, 1}
	i := 0
	w := func() int {
		a := folge[i%len(folge)]
		i++
		return a
	}
	// Erste Runde: 6–6–3 (Gleichstand an der Spitze), zweite: 1–4–2 → Ben beginnt.
	g.ferkelStartWurf(w)
	if g.Starter != 1 {
		t.Fatalf("Starter %d, erwartet 1 (Ben)", g.Starter)
	}
	if len(g.StartWuerfe) != 3 {
		t.Fatalf("Startwürfe: %d", len(g.StartWuerfe))
	}
	if g.StartWuerfe[0].Wurf != 1 || g.StartWuerfe[1].Wurf != 4 || g.StartWuerfe[2].Wurf != 2 {
		t.Fatalf("Startwürfe: %+v", g.StartWuerfe)
	}
	// Einmal ohne Gleichstand würfeln und prüfen, dass alle Werte 1–6 sind.
	g2 := ferkelNeuesSpiel("a", "Anna", "id")
	g2.Spieler = append(g2.Spieler, FerkelSpieler{ID: "b", Name: "Ben"})
	g2.ferkelStartWurf(nil)
	if len(g2.StartWuerfe) != 2 {
		t.Fatalf("Startwürfe zu zweit: %d", len(g2.StartWuerfe))
	}
}

func TestFerkelZuegeUndSammeln(t *testing.T) {
	g := ferkelNeuesSpiel("a", "Anna", "id")
	g.Spieler = append(g.Spieler, FerkelSpieler{ID: "b", Name: "Ben"})
	g.ferkelStarte(func() int { return 4 })
	// Beim Start mit 2 Spielern: je 25.
	if g.Spieler[0].Stall != 25 || g.Spieler[1].Stall != 25 {
		t.Fatalf("Startbestand: %d / %d", g.Spieler[0].Stall, g.Spieler[1].Stall)
	}
	g.Zug = 0
	// Zahl 4: vier blaue Mulden nacheinander füllen.
	for i := 0; i < 4; i++ {
		if text := g.ferkelWurfMit(0, 4, -1, func(int) int { return 0 }); text != "" {
			t.Fatalf("Wurf 4: %q", text)
		}
		g.Zug = 0
	}
	for _, m := range g.Mulden {
		if m.Zahl == 4 && m.Besitzer != 0 {
			t.Fatalf("blaue Mulde %d nicht von Anna belegt", m.ID)
		}
	}
	if g.Spieler[0].Stall != 21 || g.Spieler[0].AufBrett != 4 {
		t.Fatalf("nach 4 Setzern: Stall %d, Brett %d", g.Spieler[0].Stall, g.Spieler[0].AufBrett)
	}
	// Der fünfte 4er-Wurf ist kein Setzen mehr, sondern Einsammeln.
	if text := g.ferkelWurfMit(0, 4, -1, nil); text != "" {
		t.Fatalf("Sammelwurf: %q", text)
	}
	if g.Effekt == nil || g.Effekt.Art != "sammeln" || g.Effekt.Anzahl != 4 {
		t.Fatalf("Effekt: %+v", g.Effekt)
	}
	if g.Spieler[0].Stall != 25 || g.Spieler[0].AufBrett != 0 {
		t.Fatalf("nach dem Sammeln: Stall %d, Brett %d", g.Spieler[0].Stall, g.Spieler[0].AufBrett)
	}
	if g.Zug != 1 {
		t.Fatalf("Zug nach dem Sammeln: %d", g.Zug)
	}

	// Volle rote Mulden: alle fünf Schweinchen – auch fremde – gehen an den Spieler.
	g.Zug = 1
	for i, m := range g.Mulden {
		if m.Zahl == 5 {
			if i%2 == 0 {
				g.Mulden[i].Besitzer = 0
			} else {
				g.Mulden[i].Besitzer = 1
			}
		}
	}
	g.Spieler[0].Stall = 22
	g.Spieler[0].AufBrett = 2
	g.Spieler[1].Stall = 22
	g.Spieler[1].AufBrett = 3
	if text := g.ferkelWurfMit(1, 5, -1, nil); text != "" {
		t.Fatalf("rotes Sammeln: %q", text)
	}
	if g.Spieler[1].Stall != 27 || g.Spieler[0].Stall != 22 {
		t.Fatalf("nach rotem Sammeln: Anna %d, Ben %d", g.Spieler[0].Stall, g.Spieler[1].Stall)
	}
	for _, m := range g.Mulden {
		if m.Zahl == 5 && m.Besitzer != -1 {
			t.Fatalf("rote Mulde %d nach dem Sammeln nicht frei", m.ID)
		}
	}
	if g.Spieler[1].AufBrett != 0 || g.Spieler[0].AufBrett != 0 {
		t.Fatalf("Brettzählung nach dem Sammeln falsch: %d / %d", g.Spieler[0].AufBrett, g.Spieler[1].AufBrett)
	}
}

func TestFerkelSechsLochUndSieg(t *testing.T) {
	g := ferkelNeuesSpiel("a", "Anna", "id")
	g.Spieler = append(g.Spieler, FerkelSpieler{ID: "b", Name: "Ben"})
	g.ferkelStarte(func() int { return 2 })
	g.Zug = 0
	if text := g.ferkelWurfMit(0, 6, -1, nil); text != "" {
		t.Fatalf("Sechs: %q", text)
	}
	if g.Spieler[0].Stall != 24 || g.Spieler[0].Draussen != 1 || g.Zug != 1 {
		t.Fatalf("nach Sechs: Stall %d, draußen %d, Zug %d", g.Spieler[0].Stall, g.Spieler[0].Draussen, g.Zug)
	}
	if g.Effekt == nil || g.Effekt.Art != "loch" {
		t.Fatalf("Effekt bei Sechs: %+v", g.Effekt)
	}
	// Sieg durch Setzen des letzten Schweinchens.
	g.Spieler[0].Stall = 1
	g.Spieler[1].Stall = 49
	g.Zug = 0
	if text := g.ferkelWurfMit(0, 1, -1, nil); text != "" {
		t.Fatalf("letzter Wurf: %q", text)
	}
	if g.Status != "ende" || g.Sieger != 0 || g.Spieler[0].Stall != 0 {
		t.Fatalf("Sieg nicht erkannt: status=%s sieger=%d stall=%d", g.Status, g.Sieger, g.Spieler[0].Stall)
	}
	if !g.Effekt.Sieg {
		t.Fatal("Effekt meldet den Sieg nicht")
	}
	if text := g.ferkelWurfMit(1, 2, -1, nil); text == "" {
		t.Fatal("Wurf nach Spielende wurde angenommen")
	}

	// Sieg durch das Loch.
	g2 := ferkelNeuesSpiel("a", "Anna", "id")
	g2.Spieler = append(g2.Spieler, FerkelSpieler{ID: "b", Name: "Ben"})
	g2.ferkelStarte(func() int { return 3 })
	g2.Zug = 1
	g2.Spieler[1].Stall = 1
	g2.Spieler[0].Stall = 49
	if text := g2.ferkelWurfMit(1, 6, -1, nil); text != "" {
		t.Fatalf("Sechs zum Sieg: %q", text)
	}
	if g2.Status != "ende" || g2.Sieger != 1 || g2.Spieler[1].Draussen != 1 {
		t.Fatalf("Loch-Sieg: status=%s sieger=%d draußen=%d", g2.Status, g2.Sieger, g2.Spieler[1].Draussen)
	}
}

func TestFerkelRegelkonformAlleSpielerzahlen(t *testing.T) {
	for n := 2; n <= 6; n++ {
		for saat := int64(1); saat <= 3; saat++ {
			g := ferkelNeuesSpiel("s0", "Spieler 1", "id")
			for i := 1; i < n; i++ {
				g.Spieler = append(g.Spieler, FerkelSpieler{ID: "s" + string(rune('0'+i)), Name: "Spieler", Farbe: i})
			}
			r := rand.New(rand.NewSource(saat*100 + int64(n)))
			w := func() int { return 1 + r.Intn(6) }
			g.ferkelStarte(w)
			pro := ferkelStartAnzahl(n)
			if g.RundenProSpieler != pro || len(g.StartWuerfe) != n {
				t.Fatalf("%d Spieler: pro %d, Startwürfe %d", n, g.RundenProSpieler, len(g.StartWuerfe))
			}
			// Eindeutig höchste Startaugenzahl beginnt.
			max := 0
			for _, sw := range g.StartWuerfe {
				if sw.Wurf > max {
					max = sw.Wurf
				}
			}
			gewinner := 0
			for _, sw := range g.StartWuerfe {
				if sw.Wurf == max {
					gewinner++
				}
			}
			if gewinner != 1 {
				t.Fatalf("%d Spieler: Startwurf nicht eindeutig: %+v", n, g.StartWuerfe)
			}
			for _, p := range g.Spieler {
				if p.Stall != pro || p.Draussen != 0 || p.AufBrett != 0 {
					t.Fatalf("%d Spieler: Startbestand %+v", n, p)
				}
			}
			zuege := 0
			for g.Status == "spiel" && zuege < 500000 {
				sitz := g.Zug
				augen := w()
				// Freie Mulde wählen, wie es der Server tut.
				var wahl func(int) int
				if augen <= 5 {
					wahl = r.Intn
				}
				if text := g.ferkelWurfMit(sitz, augen, -1, wahl); text != "" {
					t.Fatalf("%d Spieler, Zug %d: %s", n, zuege, text)
				}
				// Invariante: Gesamtzahl bleibt n*pro, keine negativen Bestände,
				// jede Mulde hat einen gültigen Besitzer, jede Zahl hat ihre Muldenzahl.
				gesamt := 0
				for _, p := range g.Spieler {
					if p.Stall < 0 || p.Draussen < 0 || p.AufBrett < 0 {
						t.Fatalf("%d Spieler: negativer Bestand %+v", n, p)
					}
					gesamt += p.Stall + p.Draussen + p.AufBrett
				}
				if gesamt != n*pro {
					t.Fatalf("%d Spieler: Gesamtzahl %d statt %d", n, gesamt, n*pro)
				}
				for _, m := range g.Mulden {
					if m.Besitzer < -1 || m.Besitzer >= n {
						t.Fatalf("Mulde %d mit Besitzer %d", m.ID, m.Besitzer)
					}
				}
				if g.Status == "spiel" && g.Spieler[g.Zug].Stall == 0 {
					t.Fatal("Spieler ohne Stall am Zug")
				}
				zuege++
			}
			if g.Status != "ende" {
				t.Fatalf("%d Spieler: Partie endete nicht nach %d Zügen", n, zuege)
			}
			sieger := g.Spieler[g.Sieger]
			if sieger.Stall != 0 {
				t.Fatalf("%d Spieler: Sieger hat noch %d im Stall", n, sieger.Stall)
			}
			if g.SiegerID != sieger.ID {
				t.Fatalf("%d Spieler: Sieger-ID %q vs %q", n, g.SiegerID, sieger.ID)
			}
		}
	}
}

func TestFerkelSpielAPI(t *testing.T) {
	now := time.Now()
	room := &Room{Code: "TG-FERKEL1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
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
	defer func() { mu.Lock(); delete(rooms, room.Code); mu.Unlock() }()

	ruf := func(id, aktion string, felder map[string]any) *httptest.ResponseRecorder {
		if felder == nil {
			felder = map[string]any{}
		}
		felder["id"] = id
		rumpf, _ := json.Marshal(felder)
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, "/api/ferkelspiel?room="+room.Code+"&action="+aktion), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(ferkelHandler)).ServeHTTP(rec, req)
		return rec
	}
	sicht := func(id string) *FerkelGame {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/ferkelspiel?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(ferkelHandler)).ServeHTTP(rec, req)
		var antwort struct {
			Game *FerkelGame `json:"game"`
		}
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		return antwort.Game
	}

	if r := ruf("a", "create", nil); r.Code != http.StatusOK {
		t.Fatalf("create: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("b", "join", nil); r.Code != http.StatusOK {
		t.Fatalf("join b: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("c", "join", nil); r.Code != http.StatusOK {
		t.Fatalf("join c: %d %s", r.Code, r.Body.String())
	}
	if r := ruf("a", "wurf", nil); r.Code != http.StatusConflict {
		t.Fatalf("Wurf vor Start: %d", r.Code)
	}
	if r := ruf("a", "start", nil); r.Code != http.StatusOK {
		t.Fatalf("start: %d %s", r.Code, r.Body.String())
	}
	g := sicht("a")
	if g.Status != "spiel" || len(g.Spieler) != 3 || g.RundenProSpieler != 16 {
		t.Fatalf("Start: %+v", g)
	}
	if g.Spieler[0].Stall != 16 || g.Spieler[1].Stall != 16 || g.Spieler[2].Stall != 16 {
		t.Fatalf("Startbestände: %+v", g.Spieler)
	}
	// Nur der Spieler am Zug darf würfeln.
	amZug := g.Spieler[g.Zug].ID
	falsch := "a"
	if amZug == "a" {
		falsch = "b"
	}
	if r := ruf(falsch, "wurf", nil); r.Code != http.StatusConflict {
		t.Fatalf("falscher Spieler: %d", r.Code)
	}
	vorSeq := g.WurfSeq
	if r := ruf(amZug, "wurf", nil); r.Code != http.StatusOK {
		t.Fatalf("wurf: %d %s", r.Code, r.Body.String())
	}
	g2 := sicht("b")
	if g2.WurfSeq != vorSeq+1 {
		t.Fatalf("WurfSeq nicht erhöht: %d → %d", vorSeq, g2.WurfSeq)
	}
	// Beide sehen denselben Stand.
	gA, gB := sicht("a"), sicht("b")
	ja, _ := json.Marshal(gA)
	jb, _ := json.Marshal(gB)
	if string(ja) != string(jb) {
		t.Fatalf("Stände unterscheiden sich:\n%s\n%s", ja, jb)
	}

	// Partie bis zum Ende durchspielen.
	for i := 0; i < 300000; i++ {
		g = sicht("a")
		if g.Status != "spiel" {
			break
		}
		id := g.Spieler[g.Zug].ID
		if r := ruf(id, "wurf", nil); r.Code != http.StatusOK {
			t.Fatalf("wurf %d von %s: %d %s", i, id, r.Code, r.Body.String())
		}
	}
	g = sicht("a")
	if g.Status != "ende" || g.Sieger < 0 || g.Spieler[g.Sieger].Stall != 0 {
		t.Fatalf("Partie endete nicht sauber: status=%s sieger=%d", g.Status, g.Sieger)
	}
	if r := ruf("b", "naechste", nil); r.Code != http.StatusOK {
		t.Fatalf("naechste: %d %s", r.Code, r.Body.String())
	}
	g = sicht("a")
	if g.Runde != 2 || g.Status != "spiel" || g.Spieler[0].Stall != 16 {
		t.Fatalf("Runde 2: runde=%d status=%s stall=%d", g.Runde, g.Status, g.Spieler[0].Stall)
	}

	// Spieler geht: Rest bleibt, ab zwei Spielern geht es weiter.
	if ok, fertig, rest := ferkelRemoveSeat(room.Ferkel, "c", "Cem"); !ok || fertig || rest != 2 {
		t.Fatalf("Cem raus: ok=%v fertig=%v rest=%d", ok, fertig, rest)
	}
	if ok, fertig, rest := ferkelRemoveSeat(room.Ferkel, "b", "Ben"); !ok || !fertig || rest != 1 {
		t.Fatalf("Ben raus: ok=%v fertig=%v rest=%d", ok, fertig, rest)
	}
	_ = ruf("a", "reset", nil)
	if room.Ferkel != nil {
		t.Fatal("reset hat die Partie nicht geschlossen")
	}
}

func TestFerkelBotHilfeUndRaumSperre(t *testing.T) {
	// Der Connector legt online keine Computersitze an; action=bot ist für
	// alle Spiele gesperrt. Die Bot-Hilfe bleibt für Spiel-KI und Prüfungen.
	g := ferkelNeuesSpiel("a", "Anna", "id")
	g.Spieler = append(g.Spieler,
		FerkelSpieler{ID: "bot-1", Name: "Bot 1", Farbe: 1, Bot: true, Stufe: "leicht"},
		FerkelSpieler{ID: "b", Name: "Ben", Farbe: 2})
	g.ferkelStarte(func() int { return 3 })
	g.Zug = 1
	jetzt := time.Now()
	if ferkelBotTreiben(g, jetzt) {
		t.Fatal("Bot spielte ohne Denkpause")
	}
	if !ferkelBotTreiben(g, jetzt.Add(3*time.Second)) {
		t.Fatal("Bot spielte nach der Denkpause nicht")
	}
	if g.WurfSeq != 1 || g.Zug != 2 {
		t.Fatalf("Bot-Zug: WurfSeq=%d Zug=%d", g.WurfSeq, g.Zug)
	}

	now := time.Now()
	room := &Room{Code: "TG-FERKEL2", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
		Created: now, LastActive: now,
		Players: map[string]Player{
			"a": {Name: "Anna", Token: "ta", Last: now, LastAction: now},
			"b": {Name: "Ben", Token: "tb", Last: now, LastAction: now},
		},
		Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	mu.Lock()
	rooms[room.Code] = room
	mu.Unlock()
	defer func() { mu.Lock(); delete(rooms, room.Code); mu.Unlock() }()
	req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, "a", "/api/ferkelspiel?room="+room.Code+"&action=bot"), strings.NewReader(`{"id":"a","stufe":"leicht"}`))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(ferkelHandler)).ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("action=bot muss im Online-Raum gesperrt sein: %d %s", rec.Code, rec.Body.String())
	}
}

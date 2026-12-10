package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func scTestSpiel(n int) *ShipCrewGame {
	g := &ShipCrewGame{ID: "T", HostID: "a", Status: "invited", Runde: 1, Runden: 3}
	ids := []string{"a", "b", "c", "d"}
	namen := []string{"Anna", "Ben", "Carl", "Dora"}
	for i := 0; i < n; i++ {
		g.Players = append(g.Players, scNewPlayer(ids[i], namen[i], i))
	}
	return g
}

// ---- Reihenfolge ----

func TestShipCrewReihenfolge(t *testing.T) {
	g := scTestSpiel(2)
	scRundeStarten(g, 0)
	p := &g.Players[0]

	if wer := scErwartet(p); wer != 6 {
		t.Fatalf("zuerst muss die 6 (Schiff) gesichert werden, erwartet: %d", wer)
	}
	// Wurf 1: 6, 3, 2, 2, 1 – die 6 als Schiff sichern.
	w := scWurfMit(g, 0, []int{6, 3, 2, 2, 1})
	if len(w) != 5 {
		t.Fatalf("erster Wurf mit %d Würfeln", len(w))
	}
	if p.Wuerfel[0] != 6 {
		t.Fatalf("Wurf: %v", p.Wuerfel)
	}
	p.Halten = append(p.Halten, p.Wuerfel[0])
	p.Wuerfel = p.Wuerfel[1:]
	if len(p.Halten) != 1 || p.Halten[0] != 6 {
		t.Fatalf("Schiff nicht gesichert: %+v", p)
	}
	if wer := scErwartet(p); wer != 5 {
		t.Fatalf("nach dem Schiff zählt die 5, erwartet: %d", wer)
	}

	// Wurf 2 mit vier Würfeln: 5, 4, 3, 2 – Kapitän, dann Maat.
	w2 := scWurfMit(g, 0, []int{5, 4, 3, 2})
	if len(w2) != 4 {
		t.Fatalf("zweiter Wurf mit %d Würfeln statt 4", len(w2))
	}
	p.Halten = append(p.Halten, p.Wuerfel[0]) // 5
	p.Wuerfel = p.Wuerfel[1:]
	if wer := scErwartet(p); wer != 4 {
		t.Fatalf("nach dem Kapitän zählt die 4, erwartet: %d", wer)
	}
	p.Halten = append(p.Halten, p.Wuerfel[0]) // 4
	p.Wuerfel = p.Wuerfel[1:]

	if len(p.Halten) != 3 || p.Halten[1] != 5 || p.Halten[2] != 4 {
		t.Fatalf("Reihenfolge: %v", p.Halten)
	}
	if len(p.Wuerfel) != 2 {
		t.Fatalf("zwei Würfel müssen als Ladung übrig sein: %v", p.Wuerfel)
	}
	if wert := scLadung(p); wert != 5 {
		t.Fatalf("Ladung 3+2 = 5, bekommen: %d", wert)
	}
}

func TestShipCrewOhneSchiffKeinKapitaen(t *testing.T) {
	g := scTestSpiel(2)
	scRundeStarten(g, 0)
	p := &g.Players[0]
	scWurfMit(g, 0, []int{5, 4, 3, 2, 1})
	// Ohne Schiff ist die 5 kein Kapitän und die 4 kein Maat.
	if wer := scErwartet(p); wer != 6 {
		t.Fatalf("ohne Schiff zählt nur die 6, erwartet: %d", wer)
	}
	if p.Wuerfel[0] == 5 && scErwartet(p) == 5 {
		t.Fatalf("eine 5 darf ohne Schiff nicht Kapitän sein")
	}
}

// ---- Zugende ----

func TestShipCrewKeinSchiffInSicht(t *testing.T) {
	g := scTestSpiel(2)
	scRundeStarten(g, 0)
	scWurfMit(g, 0, []int{1, 2, 3, 3, 2})
	scWurfMit(g, 0, []int{2, 2, 3, 1}) // nichts gesichert, zweiter Wurf
	scWurfMit(g, 0, []int{1, 1, 1})    // dritter Wurf
	scZugBeenden(g, 0, scLadung(&g.Players[0]))

	if g.Players[0].Wert != 0 {
		t.Fatalf("ohne Kombination 0 Punkte, bekommen: %d", g.Players[0].Wert)
	}
	if !strings.Contains(g.Note, "KEIN SCHIFF IN SICHT") {
		t.Fatalf("Meldung: %s", g.Note)
	}
	if g.Players[0].Siege != 0 {
		t.Fatalf("kein Siegpunkt ohne Ladung: %d", g.Players[0].Siege)
	}
	// Der Nächste ist dran, die Runde läuft weiter.
	if g.Current != 1 || g.Status != "active" {
		t.Fatalf("nach dem Zug: Current %d, Status %s", g.Current, g.Status)
	}
}

func TestShipCrewDritterWurfBeendetZug(t *testing.T) {
	g := scTestSpiel(2)
	scRundeStarten(g, 0)
	// Drei Würfe, ohne etwas zu sichern: der dritte Wurf schließt den Zug ab.
	scWurfMit(g, 0, nil)
	scWurfMit(g, 0, nil)
	scWurfMit(g, 0, []int{6, 5, 4})
	if g.Players[0].Wuerfe != 3 {
		t.Fatalf("Würfe: %d", g.Players[0].Wuerfe)
	}
	// Hier noch nicht beendet – das macht der Handler nach dem dritten Wurf.
	scZugBeenden(g, 0, scLadung(&g.Players[0]))
	if g.Players[0].Wert != 0 {
		t.Fatalf("nichts gesichert, also 0 Punkte: %d", g.Players[0].Wert)
	}
}

func TestShipCrewLadungZaehltNurDieRestlichen(t *testing.T) {
	g := scTestSpiel(2)
	scRundeStarten(g, 0)
	p := &g.Players[0]
	// Schiff, Kapitän und Maat aus verschiedenen Würfen sichern.
	scWurfMit(g, 0, []int{6, 1, 1, 1, 1})
	p.Halten = append(p.Halten, 6)
	p.Wuerfel = p.Wuerfel[1:]
	scWurfMit(g, 0, []int{5, 2, 2, 2})
	p.Halten = append(p.Halten, 5)
	p.Wuerfel = p.Wuerfel[1:]
	scWurfMit(g, 0, []int{4, 6, 6})
	p.Halten = append(p.Halten, 4)
	p.Wuerfel = p.Wuerfel[1:]
	if wert := scLadung(p); wert != 12 {
		t.Fatalf("Ladung 6+6 = 12, bekommen: %d", wert)
	}

	// Die Ladung darf mit dem dritten Wurf verbessert werden.
	scWurfMit(g, 0, []int{3, 2})
	if wert := scLadung(p); wert != 5 {
		t.Fatalf("Ladung 3+2 = 5, bekommen: %d", wert)
	}
	scZugBeenden(g, 0, scLadung(&g.Players[0]))
	if p.Wert != 5 {
		t.Fatalf("Wert nach dem Zug: %d", p.Wert)
	}
}

// ---- Runden ----

func TestShipCrewRundeUndGleichstand(t *testing.T) {
	g := scTestSpiel(3)
	scRundeStarten(g, 0)
	g.Players[0].Wert, g.Players[0].Fertig = 9, true
	g.Players[1].Wert, g.Players[1].Fertig = 9, true
	g.Players[2].Wert, g.Players[2].Fertig = 5, true
	scAuswerten(g)

	if g.Status != "runde" {
		t.Fatalf("Status: %s", g.Status)
	}
	if g.Players[0].Siege != 1 || g.Players[1].Siege != 1 || g.Players[2].Siege != 0 {
		t.Fatalf("Siegpunkte bei Gleichstand: %d %d %d",
			g.Players[0].Siege, g.Players[1].Siege, g.Players[2].Siege)
	}
	if g.Letzte == nil || len(g.Letzte.Sieger) != 2 || g.Letzte.Best != 9 {
		t.Fatalf("Rundenergebnis: %+v", g.Letzte)
	}
	if !strings.Contains(g.Note, "Anna und Ben") {
		t.Fatalf("Meldung bei Gleichstand: %s", g.Note)
	}

	scWeiter(g)
	if g.Runde != 2 || g.Status != "active" {
		t.Fatalf("nach weiter: Runde %d, Status %s", g.Runde, g.Status)
	}
	for _, p := range g.Players {
		if p.Fertig || p.Wert != 0 || p.Wuerfe != 0 || len(p.Wuerfel) != 0 || len(p.Halten) != 0 {
			t.Fatalf("Runde 2 nicht zurückgesetzt: %+v", p)
		}
	}
	if g.Players[0].Siege != 1 {
		t.Fatalf("Siegpunkte müssen bleiben: %d", g.Players[0].Siege)
	}
	if g.Players[g.Current].ID != "a" {
		t.Fatalf("der Rundensieger beginnt: %s", g.Players[g.Current].Name)
	}

	// Letzte Runde: Gesamtsieger nach Siegpunkten, Gleichstand möglich.
	g.Runde = g.Runden
	scRundeStarten(g, 0)
	g.Players[0].Wert, g.Players[0].Fertig = 10, true
	g.Players[1].Wert, g.Players[1].Fertig = 10, true
	g.Players[2].Wert, g.Players[2].Fertig = 0, true
	scAuswerten(g)
	if g.Status != "runde" {
		t.Fatalf("Rundenübersicht fehlt: Status %s", g.Status)
	}
	if len(g.Sieger) != 2 {
		t.Fatalf("geteilte Sieger: %v", g.Sieger)
	}
	scWeiter(g)
	if g.Status != "finished" {
		t.Fatalf("Status nach der letzten Runde: %s", g.Status)
	}
	if len(g.Sieger) != 2 {
		t.Fatalf("geteilte Sieger: %v", g.Sieger)
	}
}

// ---- HTTP ----

func scRuf(t *testing.T, code, aktion, id string, runden int) (int, map[string]any) {
	t.Helper()
	url := "/api/shipcrew?room=" + code
	koerper := ""
	if aktion == "" {
		url += "&id=" + id
	} else {
		url += "&action=" + aktion
		feld := map[string]any{"id": id, "runden": runden}
		if aktion == "bestaetigen" {
			// Die Seite schickt ihre Ladung mit.
			mu.Lock()
			if r := rooms[code]; r != nil && r.ShipCrew != nil {
				if i := scFind(r.ShipCrew, id); i >= 0 {
					feld["wert"] = scTestLadung(&r.ShipCrew.Players[i])
				}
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
	withIdentity(http.HandlerFunc(shipcrewHandler)).ServeHTTP(rec, req)
	var antwort map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
	return rec.Code, antwort
}

func scStand(t *testing.T, code, id string) map[string]any {
	t.Helper()
	c, antwort := scRuf(t, code, "", id, 0)
	if c != 200 {
		t.Fatalf("GET: %d", c)
	}
	spiel, ok := antwort["game"].(map[string]any)
	if !ok || spiel == nil {
		t.Fatalf("kein Spielstand: %v", antwort)
	}
	return spiel
}

func TestShipCrewHTTPPartie(t *testing.T) {
	code := "SC01"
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

	if c, _ := scRuf(t, code, "create", "a", 7); c != 400 {
		t.Fatalf("create mit 7 Runden: %d", c)
	}
	if c, _ := scRuf(t, code, "create", "a", 3); c != 200 {
		t.Fatalf("create: %d", c)
	}
	if c, _ := scRuf(t, code, "start", "a", 0); c != 409 {
		t.Fatalf("start mit einem Spieler: %d", c)
	}
	if c, _ := scRuf(t, code, "join", "b", 0); c != 200 {
		t.Fatalf("join: %d", c)
	}
	if c, _ := scRuf(t, code, "start", "b", 0); c != 403 {
		t.Fatalf("start durch Nicht-Gastgeber: %d", c)
	}
	scRuf(t, code, "ready", "a", 0)
	scRuf(t, code, "ready", "b", 0)
	if c, antwort := scRuf(t, code, "start", "a", 0); c != 200 {
		t.Fatalf("start: %d", c)
	} else {
		s := antwort["game"].(map[string]any)
		if s["status"].(string) != "active" || s["runden"].(float64) != 3 {
			t.Fatalf("Start: %v", s)
		}
	}

	// Der falsche Spieler darf nicht würfeln.
	if c, _ := scRuf(t, code, "wurf", "b", 0); c != 409 {
		t.Fatalf("wurf des falschen Spielers: %d", c)
	}

	runden := 0
	zuege := 0
	for schutz := 0; schutz < 400; schutz++ {
		s := scStand(t, code, "a")
		status := s["status"].(string)
		if status == "finished" {
			break
		}
		if status == "runde" {
			runden++
			l := s["letzte"].(map[string]any)
			// Sieger müssen die höchste Ladung haben.
			best := l["best"].(float64)
			sieger := l["sieger"].([]any)
			if best > 0 && len(sieger) == 0 {
				t.Fatalf("Runde ohne Sieger bei Ladung %v", best)
			}
			for _, es := range l["ergebnisse"].([]any) {
				e := es.(map[string]any)
				if e["wert"].(float64) > best {
					t.Fatalf("Ergebnis über dem Bestwert: %v", e)
				}
				if e["voll"].(bool) == false && e["wert"].(float64) != 0 {
					t.Fatalf("unvollständige Kombination mit Punkten: %v", e)
				}
			}
			if c, _ := scRuf(t, code, "weiter", "b", 0); c != 200 {
				t.Fatalf("weiter: %d", c)
			}
			continue
		}

		spieler := s["players"].([]any)
		idx := int(s["current"].(float64))
		wer := spieler[idx].(map[string]any)["id"].(string)
		vorherWuerfe := int(spieler[idx].(map[string]any)["wuerfe"].(float64))
		c, antwort := scRuf(t, code, "wurf", wer, 0)
		if c != 200 {
			t.Fatalf("wurf: %d", c)
		}
		neu := antwort["game"].(map[string]any)
		p := neu["players"].([]any)[idx].(map[string]any)
		if int(p["wuerfe"].(float64)) != vorherWuerfe+1 {
			t.Fatalf("Wurfzähler: %v → %v", vorherWuerfe, p["wuerfe"])
		}
		// Die Zahl der geworfenen Würfel passt zu den gesicherten.
		erwarteteZahl := 5 - len(p["halten"].([]any))
		if erwarteteZahl < 1 {
			erwarteteZahl = 1
		}
		if len(p["wuerfel"].([]any)) != erwarteteZahl && p["fertig"].(bool) == false {
			t.Fatalf("Wurf mit %d statt %d Würfeln", len(p["wuerfel"].([]any)), erwarteteZahl)
		}

		// Gültige Spezialwürfel sichern, solange welche da sind.
		for {
			s2 := scStand(t, code, "a")
			if s2["status"].(string) != "active" || int(s2["current"].(float64)) != idx {
				break
			}
			q := s2["players"].([]any)[idx].(map[string]any)
			if q["fertig"].(bool) {
				break
			}
			halten := len(q["halten"].([]any))
			if halten >= 3 {
				break
			}
			mu.Lock()
			ziel := 0
			if halten == 0 {
				ziel = 6
			} else if halten == 1 {
				ziel = 5
			} else {
				ziel = 4
			}
			mu.Unlock()
			found := -1
			for i, a := range q["wuerfel"].([]any) {
				if int(a.(float64)) == ziel {
					found = i
					break
				}
			}
			if found < 0 {
				break
			}
			url := "/api/shipcrew?room=" + code + "&action=sichern"
			roh, _ := json.Marshal(map[string]any{"id": wer, "index": found})
			req := httptest.NewRequest(http.MethodPost, url, strings.NewReader(string(roh)))
			rec := httptest.NewRecorder()
			withIdentity(http.HandlerFunc(shipcrewHandler)).ServeHTTP(rec, req)
			if rec.Code != 200 {
				t.Fatalf("sichern: %d %s", rec.Code, rec.Body.String())
			}
			_ = json.Unmarshal(rec.Body.Bytes(), &neu)
			q = neu["game"].(map[string]any)["players"].([]any)[idx].(map[string]any)
			if len(q["halten"].([]any)) != halten+1 {
				t.Fatalf("nach dem Sichern: %v", q)
			}
		}
		zuege++
	}

	ende := scStand(t, code, "b")
	if ende["status"].(string) != "finished" {
		t.Fatalf("Status am Ende: %v", ende["status"])
	}
	if runden != 3 {
		t.Fatalf("%d Runden statt 3", runden)
	}
	if zuege < 6 {
		t.Fatalf("zu wenige Züge: %d", zuege)
	}
	sieger := []any{}
	if v, ok := ende["siegerNamen"].([]any); ok {
		sieger = v
	}
	// Höchstens ein Siegpunkt je Runde (bei Gleichstand mehrere, deshalb bis 6).
	summe := 0.0
	best := 0.0
	for _, p := range ende["players"].([]any) {
		pm := p.(map[string]any)
		s := pm["siege"].(float64)
		summe += s
		if s > best {
			best = s
		}
	}
	if summe > 6 {
		t.Fatalf("Siegpunkte insgesamt %v, höchstens 6", summe)
	}
	if summe > 0 && len(sieger) == 0 {
		t.Fatalf("kein Gesamtsieger bei %v Siegpunkten", summe)
	}
	for _, name := range sieger {
		gefunden := false
		for _, p := range ende["players"].([]any) {
			pm := p.(map[string]any)
			if pm["name"].(string) == name.(string) && pm["siege"].(float64) == best {
				gefunden = true
			}
		}
		if !gefunden {
			t.Fatalf("Sieger ohne Bestwert: %v", sieger)
		}
	}

	// Neue Partie setzt alles zurück.
	if c, antwort := scRuf(t, code, "reset", "b", 0); c != 200 {
		t.Fatalf("reset: %d", c)
	} else {
		s := antwort["game"].(map[string]any)
		if s["status"].(string) != "invited" || s["runde"].(float64) != 1 {
			t.Fatalf("reset: %v", s)
		}
	}
}

// scTestLadung ist die Ladung als Testdoppel. Die Regel der Seite steht in
// shipcrew-regeln.js, der Prüfvektor hält dieselben Fälle.
func scTestLadung(p *ScPlayer) int {
	if p == nil || len(p.Halten) < len(scSonder) {
		return 0
	}
	s := 0
	for _, a := range p.Wuerfel {
		s += a
	}
	return s
}

// Die Ladung kommt aus der Seite. Der Server prüft nur Grenzen und
// Zusammenhang: ohne die drei Spezialwürfel genau 0, sonst 1 … 12.
func TestShipCrewLadungGeprueft(t *testing.T) {
	code := "SC09"
	mu.Lock()
	rooms[code] = &Room{
		Code: code, Created: time.Now(),
		Players: map[string]Player{
			"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
			"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()},
		},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	g := scTestSpiel(2)
	g.Status = "active"
	g.Current = 0
	g.Wer = "a"
	g.Players[0].Wuerfe = 1
	g.Players[0].Halten = []int{6, 5, 4}
	g.Players[0].Wuerfel = []int{3, 2}
	rooms[code].ShipCrew = g
	mu.Unlock()
	defer func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	}()

	post := func(koerper map[string]any) (int, map[string]any) {
		roh, _ := json.Marshal(koerper)
		req := httptest.NewRequest(http.MethodPost,
			"/api/shipcrew?room="+code+"&action=bestaetigen", strings.NewReader(string(roh)))
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(shipcrewHandler)).ServeHTTP(rec, req)
		var antwort map[string]any
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		return rec.Code, antwort
	}

	if c, _ := post(map[string]any{"id": "a"}); c != 400 {
		t.Fatalf("ohne Ladung: %d, erwartet 400", c)
	}
	if c, _ := post(map[string]any{"id": "a", "wert": 13}); c != 400 {
		t.Fatalf("Ladung 13: %d, erwartet 400", c)
	}
	if c, _ := post(map[string]any{"id": "a", "wert": 999}); c != 400 {
		t.Fatalf("Ladung 999: %d, erwartet 400", c)
	}
	mu.Lock()
	fertig := rooms[code].ShipCrew.Players[0].Fertig
	mu.Unlock()
	if fertig {
		t.Fatal("nach abgelehnter Ladung ist der Zug schon fertig")
	}
	if c, _ := post(map[string]any{"id": "a", "wert": 5}); c != 200 {
		t.Fatalf("richtige Ladung: %d, erwartet 200", c)
	}
	mu.Lock()
	wert := rooms[code].ShipCrew.Players[0].Wert
	mu.Unlock()
	if wert != 5 {
		t.Fatalf("gespeicherte Ladung %d, erwartet 5", wert)
	}

	// Ohne Schiff, Kapitän und Maat gibt es keine Ladung, nur 0.
	mu.Lock()
	g2 := scTestSpiel(2)
	g2.Status = "active"
	g2.Current = 0
	g2.Wer = "a"
	g2.Players[0].Wuerfe = 1
	g2.Players[0].Halten = []int{6, 5}
	g2.Players[0].Wuerfel = []int{4, 1, 1}
	rooms[code].ShipCrew = g2
	mu.Unlock()
	if c, _ := post(map[string]any{"id": "a", "wert": 6}); c != 400 {
		t.Fatalf("Ladung ohne Kombination: %d, erwartet 400", c)
	}
}

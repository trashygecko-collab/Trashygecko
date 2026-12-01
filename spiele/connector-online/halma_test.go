package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// ---------------------------------------------------------------- Bretter

func TestHalmaBretter(t *testing.T) {
	// Zu viert: vier Eckhäuser mit je 13 Feldern (1-2-3-4-3).
	k := halmaBrettBauen(halmaKlassisch, 4)
	if k.Anzahl != 256 {
		t.Fatalf("klassisch: %d Felder", k.Anzahl)
	}
	if len(k.zonen) != 4 {
		t.Fatalf("klassisch: %d Zonen", len(k.zonen))
	}
	for i, z := range k.zonen {
		if len(z) != 13 {
			t.Fatalf("Viererspiel: Zone %d hat %d Felder", i, len(z))
		}
	}
	// Zu zweit: 19 Felder (1-2-3-4-5-4), das 13er-Haus steckt darin.
	zwei := halmaBrettBauen(halmaKlassisch, 2)
	for i, z := range zwei.zonen {
		if len(z) != 19 {
			t.Fatalf("Zweierspiel: Zone %d hat %d Felder", i, len(z))
		}
		for _, feld := range k.zonen[i] {
			drin := false
			for _, gross := range zwei.zonen[i] {
				if gross == feld {
					drin = true
				}
			}
			if !drin {
				t.Fatalf("Zweierspiel: Feld %d der 13er-Zone %d fehlt im 19er-Haus", feld, i)
			}
		}
	}
	for i := 0; i < k.Anzahl; i++ {
		for _, j := range k.nachbar[i] {
			gefunden := false
			for _, zurueck := range k.nachbar[j] {
				if zurueck == i {
					gefunden = true
				}
			}
			if !gefunden {
				t.Fatalf("Nachbarschaft nicht beidseitig: %d → %d", i, j)
			}
		}
	}

	s := halmaBrettBauen(halmaStern, 0)
	if s.Anzahl != 121 {
		t.Fatalf("Stern: %d Felder", s.Anzahl)
	}
	mitte := 0
	for i := 0; i < s.Anzahl; i++ {
		if halmaMax3(halmaAbs(s.x[i]), halmaAbs(s.y[i]), halmaAbs(s.x[i]+s.y[i])) <= 4 {
			mitte++
		}
	}
	if mitte != 61 {
		t.Fatalf("Stern: Mittelfelder %d", mitte)
	}
	if len(s.zonen) != 6 {
		t.Fatalf("Stern: %d Zacken", len(s.zonen))
	}
	for i, z := range s.zonen {
		if len(z) != 10 {
			t.Fatalf("Zacke %d hat %d Felder", i, len(z))
		}
	}
}

func TestHalmaAufstellung(t *testing.T) {
	for _, fall := range []struct {
		variante string
		anzahl   int
		figuren  int
	}{
		{halmaKlassisch, 2, 38},
		{halmaKlassisch, 4, 52},
		{halmaStern, 2, 20},
		{halmaStern, 3, 30},
		{halmaStern, 4, 40},
		{halmaStern, 6, 60},
		{halmaSprung, 2, 38},
		{halmaSprung, 4, 52},
	} {
		b := halmaBrettBauen(halmaBrettArt(fall.variante), fall.anzahl)
		belegung, plaetze := halmaStartAufstellung(b, fall.variante, fall.anzahl)
		if len(plaetze) != fall.anzahl {
			t.Fatalf("%s/%d: %d Plätze", fall.variante, fall.anzahl, len(plaetze))
		}
		zahl := 0
		for _, v := range belegung {
			if v >= 0 {
				zahl++
			}
		}
		if zahl != fall.figuren {
			t.Fatalf("%s/%d: %d Figuren", fall.variante, fall.anzahl, zahl)
		}
		for k, p := range plaetze {
			for _, i := range b.zonen[b.Gegenseite[p]] {
				if belegung[i] == k {
					t.Fatalf("%s/%d: eigenes Ziel von Platz %d ist besetzt", fall.variante, fall.anzahl, k)
				}
			}
		}
	}
}

// ----------------------------------------------------------------- Züge

func leer(anzahl int) []int {
	b := make([]int, anzahl)
	for i := range b {
		b[i] = -1
	}
	return b
}

func TestHalmaZuegeUndSpruenge(t *testing.T) {
	b := halmaBrettBauen(halmaKlassisch, 4)
	belegung := leer(256)
	belegung[0] = 0
	if z := halmaZuegeVon(b, belegung, halmaKlassisch, 0); len(z) != 3 {
		t.Fatalf("Ecke: %d Züge", len(z))
	}
	belegung[1] = 1
	for _, z := range halmaZuegeVon(b, belegung, halmaKlassisch, 0) {
		if z.Nach == 1 {
			t.Fatal("besetztes Feld ist ein Ziel")
		}
	}
	belegung[17] = 1 // (1,1)
	gefunden := false
	for _, z := range halmaZuegeVon(b, belegung, halmaKlassisch, 0) {
		if z.Nach == 34 && z.Art == "sprung" {
			gefunden = true
		}
		if z.Nach == 17 {
			t.Fatal("Landung auf der übersprungenen Figur")
		}
	}
	if !gefunden {
		t.Fatal("Sprung (0,0) über (1,1) nach (2,2) fehlt")
	}

	// Kette: über (3,3) bis (4,4)
	belegung = leer(256)
	belegung[0] = 0
	belegung[17] = 1
	belegung[51] = 1
	gefunden = false
	for _, z := range halmaZuegeVon(b, belegung, halmaKlassisch, 0) {
		if z.Nach == 68 {
			gefunden = len(z.Weg) == 2
		}
	}
	if !gefunden {
		t.Fatal("Sprungkette bis (4,4) fehlt")
	}

	// Kein Sprung über zwei Figuren hintereinander.
	belegung = leer(256)
	belegung[0] = 0
	belegung[17] = 1
	belegung[34] = 1
	for _, z := range halmaZuegeVon(b, belegung, halmaKlassisch, 0) {
		if z.Art == "sprung" {
			t.Fatal("über zwei Figuren hintereinander wird gesprungen")
		}
	}

	// Zugprüfung
	belegung = leer(256)
	belegung[0] = 0
	belegung[1] = 1
	if _, gut := halmaZugPruefen(b, belegung, halmaKlassisch, 0, 1); gut {
		t.Fatal("Zug auf besetztes Feld ist erlaubt")
	}
	if _, gut := halmaZugPruefen(b, belegung, halmaKlassisch, 0, 85); gut {
		t.Fatal("Zug außer Reichweite ist erlaubt")
	}
	if _, gut := halmaZugPruefen(b, belegung, halmaKlassisch, 0, 2); !gut {
		t.Fatal("Schritt nach (2,0) ist verboten")
	}
}

func TestHalmaSprunghalma(t *testing.T) {
	b := halmaBrettBauen(halmaKlassisch, 2)
	von, ueber, nach := 5*16+5, 10*16+10, 15*16+15
	belegung := leer(256)
	belegung[von] = 0
	belegung[ueber] = 1

	gefunden := false
	for _, z := range halmaZuegeVon(b, belegung, halmaSprung, von) {
		if z.Nach == nach {
			gefunden = true
		}
		if z.Nach == ueber {
			t.Fatal("Ziel ist der übersprungene Stein")
		}
	}
	if !gefunden {
		t.Fatal("weiter Sprung (5,5) → (15,15) fehlt")
	}
	for _, z := range halmaZuegeVon(b, belegung, halmaKlassisch, von) {
		if z.Nach == nach {
			t.Fatal("weiter Sprung gilt auch im klassischen Halma")
		}
	}
	if _, gut := halmaZugPruefen(b, belegung, halmaSprung, von, nach); !gut {
		t.Fatal("weiter Sprung wird abgelehnt")
	}
	if _, gut := halmaZugPruefen(b, belegung, halmaKlassisch, von, nach); gut {
		t.Fatal("weiter Sprung gilt fälschlich im klassischen Halma")
	}
}

func TestHalmaSieg(t *testing.T) {
	b := halmaBrettBauen(halmaKlassisch, 2)
	belegung := leer(256)
	for _, i := range b.zonen[3] {
		belegung[i] = 0
	}
	if !halmaSieg(b, belegung, 0) {
		t.Fatal("alle im Ziel, aber kein Sieg")
	}
	belegung[b.zonen[3][0]] = -1
	if halmaSieg(b, belegung, 0) {
		t.Fatal("Sieg trotz fehlender Figur")
	}
	if got, want := halmaImZiel(b, belegung, 0), len(b.zonen[3])-1; got != want {
		t.Fatalf("im Ziel: %d, erwartet %d", got, want)
	}
}

// Die Figurenzahlen der Standardaufstellungen – ausdrücklich geprüft.
func TestHalmaFigurenZahl(t *testing.T) {
	for _, fall := range []struct {
		variante string
		anzahl   int
		je       int
		erwartet string
	}{
		{halmaKlassisch, 2, 19, "19 + 19"},
		{halmaKlassisch, 4, 13, "13 + 13 + 13 + 13"},
		{halmaStern, 2, 10, "10 je Spieler"},
		{halmaStern, 3, 10, "10 je Spieler"},
		{halmaStern, 4, 10, "10 je Spieler"},
		{halmaStern, 6, 10, "10 je Spieler"},
		{halmaSprung, 2, 19, "19 + 19"},
		{halmaSprung, 4, 13, "13 + 13 + 13 + 13"},
	} {
		b := halmaBrettBauen(halmaBrettArt(fall.variante), fall.anzahl)
		belegung, plaetze := halmaStartAufstellung(b, fall.variante, fall.anzahl)
		if b.Figuren != fall.je {
			t.Fatalf("%s/%d: Brett meldet %d Figuren (%s)", fall.variante, fall.anzahl, b.Figuren, fall.erwartet)
		}
		gesamt := 0
		for k := range plaetze {
			n := 0
			for _, v := range belegung {
				if v == plaetze[k] {
					n++
				}
			}
			if n != fall.je {
				t.Fatalf("%s/%d: Platz %d hat %d Figuren, erwartet %d (%s)",
					fall.variante, fall.anzahl, k, n, fall.je, fall.erwartet)
			}
			gesamt += n
		}
		if want := fall.je * fall.anzahl; gesamt != want {
			t.Fatalf("%s/%d: %d Figuren auf dem Brett, erwartet %d (%s)",
				fall.variante, fall.anzahl, gesamt, want, fall.erwartet)
		}
	}
}

// ------------------------------------------------------------------ HTTP

func halmaRaum(t *testing.T) string {
	t.Helper()
	code := "HL01"
	mu.Lock()
	rooms[code] = &Room{
		Code:    code,
		Created: time.Now(),
		Players: map[string]Player{
			"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
			"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()},
			"c": {Name: "Carl", Last: time.Now(), LastAction: time.Now()},
		},
		Messages: []Message{},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})
	return code
}

func halmaRuf(t *testing.T, code, aktion, id string, koerper map[string]any) (int, map[string]any) {
	t.Helper()
	url := "/api/halma?room=" + code
	methode := http.MethodPost
	roh := ""
	if aktion == "" {
		url += "&id=" + id
		methode = http.MethodGet
	} else {
		url += "&action=" + aktion
		inhalt := map[string]any{"id": id}
		for k, v := range koerper {
			inhalt[k] = v
		}
		b, _ := json.Marshal(inhalt)
		roh = string(b)
	}
	req := httptest.NewRequest(methode, url, strings.NewReader(roh))
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(halmaHandler)).ServeHTTP(rec, req)
	var antwort map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
	return rec.Code, antwort
}

func halmaStand(t *testing.T, code, id string) map[string]any {
	t.Helper()
	c, antwort := halmaRuf(t, code, "", id, nil)
	if c != 200 {
		t.Fatalf("Stand: %d", c)
	}
	return antwort["game"].(map[string]any)
}

func TestHalmaHTTPPartie(t *testing.T) {
	code := halmaRaum(t)

	if c, _ := halmaRuf(t, code, "create", "a", map[string]any{"variante": "klassisch", "anzahl": 3}); c != 400 {
		t.Fatalf("create mit 3 Spielern (klassisch): %d", c)
	}
	if c, _ := halmaRuf(t, code, "create", "a", map[string]any{"variante": "klassisch", "anzahl": 2}); c != 200 {
		t.Fatalf("create: %d", c)
	}
	if c, _ := halmaRuf(t, code, "start", "a", nil); c != 409 {
		t.Fatalf("start mit einem Spieler: %d", c)
	}
	if c, _ := halmaRuf(t, code, "join", "b", nil); c != 200 {
		t.Fatalf("join: %d", c)
	}
	if c, _ := halmaRuf(t, code, "join", "c", nil); c != 409 {
		t.Fatalf("join in volle Partie: %d", c)
	}
	if c, _ := halmaRuf(t, code, "start", "b", nil); c != 403 {
		t.Fatalf("start durch Nicht-Gastgeber: %d", c)
	}
	if c, _ := halmaRuf(t, code, "start", "a", nil); c != 409 {
		t.Fatalf("start ohne Bereitschaft: %d", c)
	}
	halmaRuf(t, code, "ready", "a", nil)
	halmaRuf(t, code, "ready", "b", nil)
	if c, antwort := halmaRuf(t, code, "start", "a", nil); c != 200 {
		t.Fatalf("start: %d", c)
	} else if g := antwort["game"].(map[string]any); g["status"].(string) != "active" {
		t.Fatalf("Start: %v", g["status"])
	}

	// Ben ist nicht dran.
	if c, _ := halmaRuf(t, code, "zug", "b", map[string]any{"von": 15, "nach": 14}); c != 409 {
		t.Fatalf("Zug von Ben, obwohl Anna dran ist: %d", c)
	}
	// Ungültiger Zug: weit weg und auf besetztem Feld.
	if c, _ := halmaRuf(t, code, "zug", "a", map[string]any{"von": 0, "nach": 100}); c != 409 {
		t.Fatalf("unsinniger Zug: %d", c)
	}
	if c, _ := halmaRuf(t, code, "zug", "a", map[string]any{"von": 0, "nach": 1}); c != 409 {
		t.Fatalf("Zug auf eigene Figur: %d", c)
	}
	// Gültiger Zug: die erste Figur, die aus dem vollen Haus herausziehen kann.
	b := halmaBrettBauen(halmaKlassisch, 2)
	start, plaetze := halmaStartAufstellung(b, halmaKlassisch, 2)
	von, nach := -1, -1
	for f, v := range start {
		if v != 0 {
			continue
		}
		if z := halmaZuegeVon(b, start, halmaKlassisch, f); len(z) > 0 {
			von, nach = f, z[0].Nach
			break
		}
	}
	if von < 0 {
		t.Fatal("keine Figur kann aus der Startaufstellung ziehen")
	}
	c, antwort := halmaRuf(t, code, "zug", "a", map[string]any{"von": von, "nach": nach})
	if c != 200 {
		t.Fatalf("gültiger Zug %d→%d: %d", von, nach, c)
	}
	g := antwort["game"].(map[string]any)
	if g["current"].(float64) != 1 {
		t.Fatalf("nach dem Zug ist nicht Ben dran: %v", g["current"])
	}
	if g["zugNr"].(float64) != 2 {
		t.Fatalf("Zugnummer: %v", g["zugNr"])
	}
	belegung := g["belegung"].([]any)
	if belegung[nach].(float64) != 0 || belegung[von].(float64) != -1 {
		t.Fatal("Belegung nach dem Zug stimmt nicht")
	}
	// Ben zieht aus seiner Ecke.
	bvon, bnach := -1, -1
	for f, v := range start {
		if v != plaetze[1] {
			continue
		}
		if z := halmaZuegeVon(b, start, halmaKlassisch, f); len(z) > 0 {
			bvon, bnach = f, z[0].Nach
			break
		}
	}
	if c, _ := halmaRuf(t, code, "zug", "b", map[string]any{"von": bvon, "nach": bnach}); c != 200 {
		t.Fatalf("Zug von Ben %d→%d: %d", bvon, bnach, c)
	}
	if s := halmaStand(t, code, "a"); s["current"].(float64) != 0 {
		t.Fatalf("nach Bens Zug ist nicht wieder Anna dran: %v", s["current"])
	}
}

// rejoin nimmt einen Platz auch in einer laufenden Partie, solange einer frei
// ist; wer schon sitzt, bleibt sitzen. join gilt nur für die offene Lobby.
func TestHalmaHTTPRejoin(t *testing.T) {
	code := halmaRaum(t)
	halmaRuf(t, code, "create", "a", map[string]any{"variante": "klassisch", "anzahl": 4})
	halmaRuf(t, code, "join", "b", nil)
	halmaRuf(t, code, "ready", "a", nil)
	halmaRuf(t, code, "ready", "b", nil)
	halmaRuf(t, code, "start", "a", nil)

	spielerZahl := func(antwort map[string]any) int {
		return len(antwort["game"].(map[string]any)["spieler"].([]any))
	}
	if c, antwort := halmaRuf(t, code, "rejoin", "c", nil); c != 200 {
		t.Fatalf("rejoin in laufende Partie: %d", c)
	} else if n := spielerZahl(antwort); n != 3 {
		t.Fatalf("rejoin: %d Spieler", n)
	}
	if c, antwort := halmaRuf(t, code, "rejoin", "b", nil); c != 200 {
		t.Fatalf("rejoin eines Sitzenden: %d", c)
	} else if n := spielerZahl(antwort); n != 3 {
		t.Fatalf("rejoin eines Sitzenden macht %d Spieler", n)
	}
	if c, _ := halmaRuf(t, code, "join", "c", nil); c != 409 {
		t.Fatalf("join nach dem Start: %d", c)
	}
	if c, _ := halmaRuf(t, code, "create", "a", map[string]any{"variante": "klassisch", "anzahl": 2}); c != 409 {
		t.Fatalf("create während laufender Partie: %d", c)
	}

	// Volle Partie: kein Platz mehr, egal über welche Aktion.
	mu.Lock()
	rooms[code].Halma.Status = "finished"
	mu.Unlock()
	halmaRuf(t, code, "create", "a", map[string]any{"variante": "klassisch", "anzahl": 2})
	halmaRuf(t, code, "join", "b", nil)
	halmaRuf(t, code, "ready", "a", nil)
	halmaRuf(t, code, "ready", "b", nil)
	halmaRuf(t, code, "start", "a", nil)
	if c, _ := halmaRuf(t, code, "rejoin", "c", nil); c != 409 {
		t.Fatalf("rejoin in volle Partie: %d", c)
	}

	// Beendete Partie: hier sitzt niemand mehr nach.
	mu.Lock()
	rooms[code].Halma.Status = "finished"
	mu.Unlock()
	if c, _ := halmaRuf(t, code, "rejoin", "c", nil); c != 409 {
		t.Fatalf("rejoin in beendete Partie: %d", c)
	}
}

func TestHalmaHTTPEndeUndNeustart(t *testing.T) {
	code := halmaRaum(t)
	halmaRuf(t, code, "create", "a", map[string]any{"variante": "klassisch", "anzahl": 2})
	halmaRuf(t, code, "join", "b", nil)
	halmaRuf(t, code, "ready", "a", nil)
	halmaRuf(t, code, "ready", "b", nil)
	halmaRuf(t, code, "start", "a", nil)

	mu.Lock()
	g := rooms[code].Halma
	b := halmaBrettFuer(g)
	belegung := make([]int, b.Anzahl)
	for i := range belegung {
		belegung[i] = -1
	}
	ziel := b.zonen[3]
	for _, i := range ziel {
		belegung[i] = 0
	}
	belegung[12*16+13] = -1 // (13,12) bleibt frei – ein Feld des großen Hauses
	belegung[11*16+13] = 0  // letzte Figur direkt davor, noch außerhalb
	belegung[0] = 1         // Gegner in dessen eigener Ecke
	g.Belegung = belegung
	g.Current = 0
	mu.Unlock()

	c, antwort := halmaRuf(t, code, "zug", "a", map[string]any{"von": 11*16 + 13, "nach": 12*16 + 13})
	if c != 200 {
		t.Fatalf("letzter Zug: %d", c)
	}
	s := antwort["game"].(map[string]any)
	if s["status"].(string) != "finished" || s["sieger"].(float64) != 0 {
		t.Fatalf("Ende nicht erkannt: %v / %v", s["status"], s["sieger"])
	}
	// Nach dem Ende nimmt der Server keine Züge mehr an.
	if c, _ := halmaRuf(t, code, "zug", "b", map[string]any{"von": 15 * 16, "nach": 15*16 + 1}); c != 409 {
		t.Fatalf("Zug nach Spielende: %d", c)
	}
	// Neustart
	if c, antwort := halmaRuf(t, code, "reset", "b", nil); c != 200 {
		t.Fatalf("reset: %d", c)
	} else {
		r := antwort["game"].(map[string]any)
		if r["status"].(string) != "active" || r["zugNr"].(float64) != 1 {
			t.Fatalf("Neustart: %v", r["status"])
		}
		figuren := 0
		for _, v := range r["belegung"].([]any) {
			if v.(float64) >= 0 {
				figuren++
			}
		}
		if want := 2 * b.Figuren; figuren != want {
			t.Fatalf("Neustart: %d Figuren, erwartet %d", figuren, want)
		}
	}
}

// halmaFiguren zählt die Figuren, die zu einem Platz gehören.
func halmaFiguren(belegung []int, platz int) int {
	n := 0
	for _, v := range belegung {
		if v == platz {
			n++
		}
	}
	return n
}

func halmaGleicheZahlen(a, b []int) bool {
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

// Verlässt jemand mitten in der Partie den Tisch, muss der Stand stimmen:
// die Plätze der Übrigen bleiben, die Figuren des Gehenden verschwinden –
// keine Geister, kein Besitzerwechsel, kein falsches „dran“.
// halmaZahlen wandelt die JSON-Belegung in ein int-Feld.
func halmaZahlen(t *testing.T, roh any) []int {
	t.Helper()
	liste, ok := roh.([]any)
	if !ok {
		t.Fatalf("Belegung hat den Typ %T", roh)
	}
	out := make([]int, len(liste))
	for i, v := range liste {
		out[i] = int(v.(float64))
	}
	return out
}

// halmaVerlassen ruft /api/leave – derselbe Weg wie der Knopf im Spielraum.
func halmaVerlassen(t *testing.T, code, id string) (int, map[string]any) {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/api/leave?room="+code,
		strings.NewReader(`{"id":"`+id+`"}`))
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(leaveGameHandler)).ServeHTTP(rec, req)
	var antwort map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
	return rec.Code, antwort
}

// Der gemeldete Fehler: einer verlässt mitten in der Partie den Raum. Danach
// müssen Plätze, Figuren und Zugreihenfolge zusammenpassen – keine
// Geisterfiguren, kein Besitzerwechsel.
func TestHalmaHTTPVerlassen(t *testing.T) {
	code := halmaRaum(t)
	halmaRuf(t, code, "create", "a", map[string]any{"variante": halmaKlassisch, "anzahl": 4})
	halmaRuf(t, code, "join", "b", nil)
	halmaRuf(t, code, "join", "c", nil)
	for _, id := range []string{"a", "b", "c"} {
		halmaRuf(t, code, "ready", id, nil)
	}
	if c, _ := halmaRuf(t, code, "start", "a", nil); c != 200 {
		t.Fatalf("start: %d", c)
	}

	vorher := halmaStand(t, code, "a")
	b := halmaBrettBauen(halmaKlassisch, 4)
	stand := halmaZahlen(t, vorher["belegung"])
	if n := halmaFiguren(stand, 1); n != b.Figuren {
		t.Fatalf("Ben hat vorher %d Figuren, erwartet %d", n, b.Figuren)
	}
	// Anna zieht, damit die Partie nicht mehr in der Startstellung steht.
	von, nach := -1, -1
	for f, v := range stand {
		if v != 0 {
			continue
		}
		if z := halmaZuegeVon(b, stand, halmaKlassisch, f); len(z) > 0 {
			von, nach = f, z[0].Nach
			break
		}
	}
	if von < 0 {
		t.Fatal("Anna kann nicht ziehen")
	}
	if c, _ := halmaRuf(t, code, "zug", "a", map[string]any{"von": von, "nach": nach}); c != 200 {
		t.Fatalf("Zug von Anna: %d", c)
	}

	// Ben verlässt mitten in der Partie.
	if c, antwort := halmaVerlassen(t, code, "b"); c != 200 || antwort["ok"] != true {
		t.Fatalf("verlassen: %d %v", c, antwort)
	}

	stand2 := halmaStand(t, code, "a")
	if stand2["status"].(string) != "active" {
		t.Fatalf("Partie läuft nicht weiter: %v", stand2["status"])
	}
	spieler := stand2["spieler"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("%d Spieler nach dem Verlassen", len(spieler))
	}
	plaetze := stand2["plaetze"].([]any)
	if len(plaetze) != 2 || plaetze[0].(float64) != 0 || plaetze[1].(float64) != 2 {
		t.Fatalf("Plätze nach dem Verlassen: %v, erwartet [0 2]", plaetze)
	}
	for i, p := range spieler {
		if p.(map[string]any)["platz"].(float64) != plaetze[i].(float64) {
			t.Fatalf("Spieler %d sitzt nicht auf Platz %v", i, plaetze[i])
		}
	}
	belegung := halmaZahlen(t, stand2["belegung"])
	if n := halmaFiguren(belegung, 1); n != 0 {
		t.Fatalf("%d Geisterfiguren von Ben", n)
	}
	for feld, v := range belegung {
		if v >= 0 && v != 0 && v != 2 {
			t.Fatalf("Feld %d gehört Platz %d, den es nicht mehr gibt", feld, v)
		}
	}
	if gesamt := len(belegung) - countFrei(belegung); gesamt != 2*b.Figuren {
		t.Fatalf("%d Figuren auf dem Brett, erwartet %d", gesamt, 2*b.Figuren)
	}
	if stand2["current"].(float64) != 1 {
		t.Fatalf("dran ist Platz %v, erwartet Carl", stand2["current"])
	}

	// Carl kann normal weiterspielen.
	cvon, cnach := -1, -1
	for f, v := range belegung {
		if v != 2 {
			continue
		}
		if z := halmaZuegeVon(b, belegung, halmaKlassisch, f); len(z) > 0 {
			cvon, cnach = f, z[0].Nach
			break
		}
	}
	if cvon < 0 {
		t.Fatal("Carl kann nicht ziehen")
	}
	if c, _ := halmaRuf(t, code, "zug", "c", map[string]any{"von": cvon, "nach": cnach}); c != 200 {
		t.Fatalf("Zug von Carl: %d", c)
	}
}

func countFrei(belegung []int) int {
	n := 0
	for _, v := range belegung {
		if v < 0 {
			n++
		}
	}
	return n
}

// Eine Viererpartie, zu der nur zwei kommen: der Start setzt nur zwei Häuser,
// sonst stünden dort Figuren ohne Besitzer.
func TestHalmaHTTPStartZuZweitVonVier(t *testing.T) {
	code := halmaRaum(t)
	halmaRuf(t, code, "create", "a", map[string]any{"variante": halmaKlassisch, "anzahl": 4})
	halmaRuf(t, code, "join", "b", nil)
	halmaRuf(t, code, "ready", "a", nil)
	halmaRuf(t, code, "ready", "b", nil)
	c, antwort := halmaRuf(t, code, "start", "a", nil)
	if c != 200 {
		t.Fatalf("start: %d", c)
	}
	g := antwort["game"].(map[string]any)
	belegung := halmaZahlen(t, g["belegung"])
	b := halmaBrettBauen(halmaKlassisch, 4)
	if gesamt := len(belegung) - countFrei(belegung); gesamt != 2*b.Figuren {
		t.Fatalf("%d Figuren, erwartet %d", gesamt, 2*b.Figuren)
	}
	for feld, v := range belegung {
		if v >= 0 && v != 0 && v != 1 {
			t.Fatalf("Feld %d gehört Platz %d – dort sitzt niemand", feld, v)
		}
	}
	if n := halmaFiguren(belegung, 0); n != b.Figuren {
		t.Fatalf("Anna: %d Figuren, erwartet %d", n, b.Figuren)
	}
	if n := halmaFiguren(belegung, 1); n != b.Figuren {
		t.Fatalf("Ben: %d Figuren, erwartet %d", n, b.Figuren)
	}
	plaetze := g["plaetze"].([]any)
	if len(plaetze) != 2 {
		t.Fatalf("%d Plätze im Start, erwartet 2", len(plaetze))
	}
}

func TestHalmaRaus(t *testing.T) {
	b := halmaBrettBauen(halmaKlassisch, 4)
	g := halmaNeu("a", "Anna", halmaKlassisch, 4)
	g.Spieler = append(g.Spieler,
		HalmaSpieler{ID: "b", Name: "Ben", Platz: 1},
		HalmaSpieler{ID: "c", Name: "Carl", Platz: 2},
		HalmaSpieler{ID: "d", Name: "Dora", Platz: 3})
	g.Plaetze = halmaSitzplaetze(g)
	g.Belegung = halmaAufstellung(b, g.Plaetze)
	g.Status = "active"
	g.Current = 2

	// Carl zieht eine Figur aus seinem Haus, damit es nicht die Startstellung
	// ist.
	gezogen := false
	for f, v := range g.Belegung {
		if v != 2 {
			continue
		}
		if z := halmaZuegeVon(b, g.Belegung, halmaKlassisch, f); len(z) > 0 {
			g.Belegung[z[0].Nach] = 2
			g.Belegung[f] = -1
			g.Letzter = &HalmaZug{Von: f, Nach: z[0].Nach, Art: z[0].Art, Spieler: 2}
			gezogen = true
			break
		}
	}
	if !gezogen {
		t.Fatal("keine Figur von Carl kann ziehen")
	}
	if n := halmaFiguren(g.Belegung, 1); n != b.Figuren {
		t.Fatalf("Ben hat vor dem Rauswurf %d Figuren, erwartet %d", n, b.Figuren)
	}

	weg, ende, zahl := halmaRaus(g, "b", "Ben")
	if !weg || ende || zahl != 3 {
		t.Fatalf("Raus: weg=%v ende=%v zahl=%d", weg, ende, zahl)
	}
	if want := []int{0, 2, 3}; !halmaGleicheZahlen(g.Plaetze, want) {
		t.Fatalf("Plätze nach dem Rauswurf: %v, erwartet %v", g.Plaetze, want)
	}
	for i, p := range g.Spieler {
		if p.Platz != g.Plaetze[i] {
			t.Fatalf("%s sitzt auf Platz %d, Plätze sagen %d", p.Name, p.Platz, g.Plaetze[i])
		}
	}
	if g.Spieler[g.Current].Name != "Carl" {
		t.Fatalf("dran ist %s, erwartet Carl", g.Spieler[g.Current].Name)
	}
	// Keine Geister: Bens Figuren sind weg, niemand hat sie geerbt.
	if n := halmaFiguren(g.Belegung, 1); n != 0 {
		t.Fatalf("%d Geisterfiguren von Ben auf dem Brett", n)
	}
	for feld, v := range g.Belegung {
		if v >= 0 && v != 0 && v != 2 && v != 3 {
			t.Fatalf("Feld %d trägt Besitzer %d, den es nicht mehr gibt", feld, v)
		}
	}
	if gesamt := halmaFiguren(g.Belegung, 0) + halmaFiguren(g.Belegung, 2) + halmaFiguren(g.Belegung, 3); gesamt != 3*b.Figuren {
		t.Fatalf("%d Figuren auf dem Brett, erwartet %d", gesamt, 3*b.Figuren)
	}
	// Bens Haus ist leer, damit der Gegenüber dort gewinnen kann.
	for _, feld := range b.zonen[1] {
		if g.Belegung[feld] >= 0 {
			t.Fatalf("Feld %d in Bens altem Haus ist noch besetzt", feld)
		}
	}
	if g.Letzter != nil {
		t.Fatal("letzter Zug zeigt noch auf die alte Partie")
	}
	// Die Sicht zählt für jeden Sitzenden seine eigenen Figuren.
	sicht := halmaSicht(g)
	for i, p := range g.Spieler {
		if sicht.Spieler[i].ImZiel != 0 {
			t.Fatalf("%s: %d Figuren im Ziel, erwartet 0", p.Name, sicht.Spieler[i].ImZiel)
		}
	}

	// Anna geht auch: der Gastgeber wandert weiter, die Plätze bleiben.
	if weg, ende, _ := halmaRaus(g, "a", "Anna"); !weg || ende {
		t.Fatalf("Anna raus: weg=%v ende=%v", weg, ende)
	}
	if g.HostID != "c" {
		t.Fatalf("Gastgeber nicht weitergegeben: %s", g.HostID)
	}
	if want := []int{2, 3}; !halmaGleicheZahlen(g.Plaetze, want) {
		t.Fatalf("Plätze nach zwei Abgängen: %v, erwartet %v", g.Plaetze, want)
	}
	if g.Spieler[g.Current].Name != "Carl" {
		t.Fatalf("dran ist %s, erwartet Carl", g.Spieler[g.Current].Name)
	}
	// Bleibt nur einer übrig, endet die Partie.
	if _, ende, _ := halmaRaus(g, "d", "Dora"); !ende {
		t.Fatal("Partie mit einem Spieler muss enden")
	}
}

// Zweierspiel: die Sitze sind 0 und 3 (diagonal), die Figuren tragen ihren
// Platz und der zweite Spieler gewinnt in Ecke 0.
func TestHalmaZweierspielerPlaetze(t *testing.T) {
	b := halmaBrettBauen(halmaKlassisch, 2)
	g := halmaNeu("a", "Anna", halmaKlassisch, 2)
	frei := halmaFreierPlatz(g)
	if frei != 3 {
		t.Fatalf("freier Platz %d, erwartet 3 (diagonal)", frei)
	}
	g.Spieler = append(g.Spieler, HalmaSpieler{ID: "b", Name: "Ben", Platz: frei})
	g.Plaetze = halmaSitzplaetze(g)
	g.Belegung = halmaAufstellung(b, g.Plaetze)
	if n := halmaFiguren(g.Belegung, 0); n != 19 {
		t.Fatalf("Anna: %d Figuren in Ecke 0, erwartet 19", n)
	}
	if n := halmaFiguren(g.Belegung, 3); n != 19 {
		t.Fatalf("Ben: %d Figuren in Ecke 3, erwartet 19", n)
	}
	if n := halmaFiguren(g.Belegung, 1); n != 0 {
		t.Fatalf("%d Figuren in Ecke 1 – dort sitzt niemand", n)
	}
	for _, feld := range b.zonen[0] {
		g.Belegung[feld] = 3
	}
	if !halmaSieg(b, g.Belegung, 3) {
		t.Fatal("Ben hat sein Ziel voll, aber kein Sieg")
	}
	if halmaSieg(b, g.Belegung, 1) {
		t.Fatal("Sieg über die alte Verwechslung Platz 1")
	}

	// Und nach einem Abgang gewinnt der Verbliebene im leeren Haus.
	g2 := halmaNeu("a", "Anna", halmaKlassisch, 2)
	g2.Spieler = append(g2.Spieler, HalmaSpieler{ID: "b", Name: "Ben", Platz: 3})
	g2.Plaetze = halmaSitzplaetze(g2)
	g2.Belegung = halmaAufstellung(b, g2.Plaetze)
	g2.Status = "active"
	if _, ende, _ := halmaRaus(g2, "b", "Ben"); !ende {
		t.Fatal("mit nur noch einem Spieler muss die Partie enden")
	}
	if _, ende, _ := halmaRaus(g2, "a", "Anna"); !ende {
		t.Fatal("mit null Spielern muss die Partie enden")
	}
}

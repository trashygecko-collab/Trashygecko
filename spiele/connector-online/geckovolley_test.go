package main

import (
	"encoding/json"
	"math"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func geckoTestRaum(t *testing.T) (*Room, func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder, func(id string) *GeckoVolleyAnsicht) {
	t.Helper()
	now := time.Now()
	room := &Room{
		Code: "TG-GKV1", OwnerID: "a", OwnerName: "Anna", Name: roomTitle("Anna"),
		Created: now, LastActive: now,
		Players: map[string]Player{
			"a": {Name: "Anna", Token: "ta", Last: now, LastAction: now},
			"b": {Name: "Ben", Token: "tb", Last: now, LastAction: now},
		},
		Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	mu.Lock()
	rooms[room.Code] = room
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, room.Code)
		mu.Unlock()
	})

	ruf := func(id, aktion string, koerper map[string]any) *httptest.ResponseRecorder {
		if koerper == nil {
			koerper = map[string]any{}
		}
		koerper["id"] = id
		rumpf, _ := json.Marshal(koerper)
		req := httptest.NewRequest(http.MethodPost, mitToken(room.Code, id, "/api/geckovolley?room="+room.Code+"&action="+aktion), strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(geckoVolleyHandler)).ServeHTTP(rec, req)
		return rec
	}
	sicht := func(id string) *GeckoVolleyAnsicht {
		req := httptest.NewRequest(http.MethodGet, mitToken(room.Code, id, "/api/geckovolley?room="+room.Code+"&id="+id), nil)
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(geckoVolleyHandler)).ServeHTTP(rec, req)
		var antwort struct {
			Game *GeckoVolleyAnsicht `json:"game"`
		}
		if err := json.Unmarshal(rec.Body.Bytes(), &antwort); err != nil {
			t.Fatalf("Antwort unlesbar: %v (%s)", err, rec.Body.String())
		}
		return antwort.Game
	}
	return room, ruf, sicht
}

func geckoTestSpiel() *GeckoVolleyGame {
	g := geckoNeu("TG-GKV-SPIEL", "a", []GeckoVolleySpieler{
		geckoNeuerSpieler("a", "Anna", 0),
		geckoNeuerSpieler("b", "Ben", 1),
	})
	geckoStart(g)
	g.Pause = 0
	g.AufschlagWartet = false
	return g
}

func TestGeckoVolleyTischUndStart(t *testing.T) {
	_, ruf, sicht := geckoTestRaum(t)

	if rec := ruf("a", "create", nil); rec.Code != http.StatusOK {
		t.Fatalf("create: %d %s", rec.Code, rec.Body.String())
	}
	if rec := ruf("b", "join", nil); rec.Code != http.StatusOK {
		t.Fatalf("join: %d %s", rec.Code, rec.Body.String())
	}
	if rec := ruf("b", "start", nil); rec.Code != http.StatusForbidden {
		t.Fatalf("start durch Gast: erwartet 403, war %d", rec.Code)
	}
	if rec := ruf("a", "start", nil); rec.Code != http.StatusOK {
		t.Fatalf("start: %d %s", rec.Code, rec.Body.String())
	}

	a := sicht("a")
	if a == nil || a.Status != "spiel" || a.Ziel != 15 {
		t.Fatalf("Ansicht nach Start: %+v", a)
	}
	if len(a.Spieler) != 2 || len(a.Punkte) != 2 || len(a.Beruehrungen) != 2 {
		t.Fatalf("Ansicht unvollständig: %+v", a)
	}
	if a.Du != 0 || sicht("b").Du != 1 {
		t.Fatalf("Sitze falsch: %+v", a)
	}
	if a.Aufschlag != 0 || a.Pause <= 0 || a.Ball.X != geckoAufschlagX {
		t.Fatalf("Aufschlag fehlt: %+v", a)
	}
	if math.Abs(a.Spieler[0].Y-geckoSpielerY) > 0.01 {
		t.Fatalf("Startposition links: %.1f", a.Spieler[0].Y)
	}
}

func TestGeckoVolleyEingabeUndGrenzen(t *testing.T) {
	_, ruf, sicht := geckoTestRaum(t)
	ruf("a", "create", nil)
	ruf("b", "join", nil)
	ruf("a", "start", nil)

	if rec := ruf("a", "input", map[string]any{"x": 5, "sprung": true}); rec.Code != http.StatusOK {
		t.Fatalf("input: %d %s", rec.Code, rec.Body.String())
	}
	// x wird auf 1 geklemmt; danach wieder anhalten. Der Sprung wird im
	// nächsten Physikschritt sichtbar, die Antwort wartet nicht auf einen Timer.
	ruf("a", "input", map[string]any{"x": 0})
	g := sicht("a")
	xVorher := g.Spieler[0].X
	direkt := geckoTestSpiel()
	if !geckoEingabe(direkt, 0, 0, true) {
		t.Fatal("Sprung wurde abgelehnt")
	}
	geckoSchritt(direkt, geckoTakt)
	if direkt.Spieler[0].Y >= geckoSpielerY-1 {
		t.Fatalf("Sprung fehlt: y=%.2f", direkt.Spieler[0].Y)
	}
	// Ben darf Annas Spieler nicht bewegen.
	ruf("b", "input", map[string]any{"x": -1})
	g = sicht("a")
	if math.Abs(g.Spieler[0].X-xVorher) > 0.01 {
		t.Fatalf("Annas Spieler wurde durch Ben bewegt: x=%.1f", g.Spieler[0].X)
	}
	if rec := ruf("a", "input", map[string]any{"x": 1}); rec.Code != http.StatusOK {
		t.Fatalf("input x: %d", rec.Code)
	}
}

func TestGeckoVolleyBallAufBoden(t *testing.T) {
	g := geckoTestSpiel()
	// Beide Spieler aus dem Weg, damit nur der Boden zählt.
	g.Spieler[0].X = 120
	g.Spieler[1].X = 900
	g.BallX = 300
	g.BallY = 500
	g.BallVX = 0
	g.BallVY = 300
	g.Pause = 0

	for i := 0; i < 30 && g.Punkte[1] == 0; i++ {
		geckoSchritt(g, geckoTakt)
	}
	if g.Punkte[1] != 1 {
		t.Fatalf("Punkt für rechts fehlt: punkte=%v ball=(%.1f,%.1f)", g.Punkte, g.BallX, g.BallY)
	}
	if g.Aufschlag != 1 || g.Pause <= 0 {
		t.Fatalf("Aufschlag nach Punkt: aufschlag=%d pause=%.2f", g.Aufschlag, g.Pause)
	}
	if g.Beruehrungen != [2]int{} || g.Rallye != 0 {
		t.Fatalf("Ballkontakte nach Punkt nicht geleert: %v rallye=%d", g.Beruehrungen, g.Rallye)
	}
}

func TestGeckoVolleyDreiKontakteSindFehler(t *testing.T) {
	g := geckoTestSpiel()
	g.BallX = 260
	g.BallY = 430
	g.BallVX = 100
	g.BallVY = 0
	g.Beruehrungen[0] = 3
	g.TrefferCooldown[0] = 0

	if !geckoSpielerTreffer(g, 0) {
		t.Fatal("Treffer am dritten Kontakt wurde nicht erkannt")
	}
	if g.Punkte[1] != 1 || g.Status != "spiel" {
		t.Fatalf("4. Kontakt muss Punkt für rechts geben: punkte=%v status=%s", g.Punkte, g.Status)
	}
}

func TestGeckoVolleyTrefferUndNetz(t *testing.T) {
	g := geckoTestSpiel()
	g.BallX = 260
	g.BallY = 425
	g.BallVX = 0
	g.BallVY = 0
	if !geckoSpielerTreffer(g, 0) {
		t.Fatal("Treffer am linken Spieler wurde nicht erkannt")
	}
	if g.BallVX <= 0 || g.BallVY >= 0 {
		t.Fatalf("Ball fliegt nach Treffer nicht nach rechts oben: vx=%.1f vy=%.1f", g.BallVX, g.BallVY)
	}
	if g.Beruehrungen[0] != 1 || g.Rallye != 1 {
		t.Fatalf("Treffer nicht gezählt: beruehrungen=%v rallye=%d", g.Beruehrungen, g.Rallye)
	}

	// Ein Ball unterhalb des Netzes wird abgewiesen, nicht hindurchgelassen.
	g = geckoTestSpiel()
	g.BallX = 480
	g.BallY = 410
	g.BallVX = 500
	g.BallVY = 0
	geckoSchritt(g, geckoTakt)
	if g.BallX > geckoNetzX {
		t.Fatalf("Ball ist durch das Netz gegangen: x=%.1f", g.BallX)
	}

	// Ein hoher Ball darf über das Netz fliegen.
	g = geckoTestSpiel()
	g.BallX = 470
	g.BallY = 240
	g.BallVX = 500
	g.BallVY = -50
	for i := 0; i < 12; i++ {
		geckoSchritt(g, geckoTakt)
	}
	if g.BallX <= geckoNetzX {
		t.Fatalf("hoher Ball wurde vom Netz aufgehalten: x=%.1f y=%.1f", g.BallX, g.BallY)
	}
}

func TestGeckoVolleyZielUndVorsprung(t *testing.T) {
	g := geckoTestSpiel()
	g.Ziel = 15
	g.Punkte = [2]int{14, 14}
	geckoPunkt(g, 0)
	if g.Status != "spiel" || g.Punkte != [2]int{15, 14} {
		t.Fatalf("15:14 darf nicht beenden: status=%s punkte=%v", g.Status, g.Punkte)
	}
	geckoPunkt(g, 0)
	if g.Status != "ende" || g.Sieger != "Anna" || g.Punkte != [2]int{16, 14} {
		t.Fatalf("16:14 muss beenden: status=%s sieger=%s punkte=%v", g.Status, g.Sieger, g.Punkte)
	}
}

func TestGeckoVolleyAufschlagKommtInsSpiel(t *testing.T) {
	g := geckoTestSpiel()
	g.Pause = geckoServePause
	g.AufschlagWartet = true
	geckoBallAufschlag(g)
	for i := 0; i < 130; i++ {
		geckoSchritt(g, geckoTakt)
	}
	if !g.AufschlagWartet || g.Pause <= 0 || g.BallVX != 0 || g.BallVY != 0 {
		t.Fatalf("Zeit-Aufschlag ohne Sprung: wartet=%v pause=%.2f vx=%.1f vy=%.1f", g.AufschlagWartet, g.Pause, g.BallVX, g.BallVY)
	}
	// Der Gegner darf den fremden Aufschlag nicht auslösen.
	geckoEingabe(g, 1, 0, true)
	if !g.AufschlagWartet || g.BallVX != 0 || g.BallVY != 0 {
		t.Fatalf("Gegner-Sprung hat den Aufschlag ausgelöst: vx=%.1f vy=%.1f", g.BallVX, g.BallVY)
	}
	// Der Aufschläger löst ihn mit seinem Sprung aus.
	if !geckoEingabe(g, 0, 0, true) {
		t.Fatal("Sprung des Aufschlägers wurde abgelehnt")
	}
	if g.AufschlagWartet || g.Pause != 0 || g.BallVX <= 0 || g.BallVY >= 0 {
		t.Fatalf("Sprung-Aufschlag fehlt: wartet=%v pause=%.2f vx=%.1f vy=%.1f", g.AufschlagWartet, g.Pause, g.BallVX, g.BallVY)
	}
	for i := 0; i < 20; i++ {
		geckoSchritt(g, geckoTakt)
	}
	if g.BallX <= geckoAufschlagX {
		t.Fatalf("Aufschlag bewegt sich nicht: x=%.1f", g.BallX)
	}

	// Dasselbe für den rechten Aufschläger: nur sein eigener Sprung löst aus.
	g = geckoTestSpiel()
	geckoPunkt(g, 1)
	if g.Aufschlag != 1 || !g.AufschlagWartet {
		t.Fatalf("Aufschlag rechts nicht vorbereitet: aufschlag=%d wartet=%v", g.Aufschlag, g.AufschlagWartet)
	}
	geckoEingabe(g, 0, 0, true)
	if !g.AufschlagWartet || g.BallVX != 0 {
		t.Fatalf("Linker Sprung hat den rechten Aufschlag ausgelöst: vx=%.1f", g.BallVX)
	}
	geckoEingabe(g, 1, 0, true)
	if g.AufschlagWartet || g.Pause != 0 || g.BallVX >= 0 || g.BallVY >= 0 {
		t.Fatalf("Rechter Sprung-Aufschlag fehlt: wartet=%v pause=%.2f vx=%.1f vy=%.1f", g.AufschlagWartet, g.Pause, g.BallVX, g.BallVY)
	}
}

func TestGeckoVolleyAufschlagSchwebtUeberSpieler(t *testing.T) {
	g := geckoTestSpiel()
	g.Spieler[0].X = 300
	g.Aufschlag = 0
	g.Pause = geckoServePause
	geckoBallAufschlag(g)
	if math.Abs(g.BallX-345) > 0.01 || math.Abs(g.BallY-(geckoSpielerY-geckoSpielerRY-18)) > 0.01 {
		t.Fatalf("Aufschlag liegt nicht über dem Spieler: (%.1f, %.1f)", g.BallX, g.BallY)
	}
}

func TestGeckoVolleyNetzEckeIstKeinTreffer(t *testing.T) {
	g := geckoTestSpiel()
	g.BallX = 478
	g.BallY = 318
	g.BallVX = 0
	g.BallVY = 0
	geckoNetzKollision(g)
	if g.BallX != 478 || g.BallY != 318 || g.BallVX != 0 {
		t.Fatalf("Ball an der Netzecke wurde fälschlich abgewiesen: %.1f/%.1f vx=%.1f", g.BallX, g.BallY, g.BallVX)
	}
}

func TestGeckoVolleySiegerSitz(t *testing.T) {
	g := geckoTestSpiel()
	g.Ziel = 15
	g.Punkte = [2]int{14, 14}
	geckoPunkt(g, 1)
	geckoPunkt(g, 1)
	if g.Status != "ende" || g.SiegerSitz != 1 || g.Sieger != "Ben" {
		t.Fatalf("Siegersitz fehlt: status=%s siegerSitz=%d sieger=%q", g.Status, g.SiegerSitz, g.Sieger)
	}
}

func TestGeckoVolleyZielWirdValidiert(t *testing.T) {
	_, ruf, _ := geckoTestRaum(t)
	if rec := ruf("a", "create", map[string]any{"ziel": 12}); rec.Code != http.StatusBadRequest {
		t.Fatalf("ungültiges Ziel: erwartet 400, war %d", rec.Code)
	}
	if rec := ruf("a", "create", map[string]any{"ziel": 21}); rec.Code != http.StatusOK {
		t.Fatalf("Ziel 21: %d %s", rec.Code, rec.Body.String())
	}
}

func TestGeckoVolleyNeuePartieNachEnde(t *testing.T) {
	room, ruf, sicht := geckoTestRaum(t)
	ruf("a", "create", map[string]any{"ziel": 21})
	ruf("b", "join", nil)
	mu.Lock()
	room.GeckoVolley.Status = "ende"
	room.GeckoVolley.Sieger = "Anna"
	mu.Unlock()
	if rec := ruf("b", "reset", nil); rec.Code != http.StatusOK {
		t.Fatalf("reset: %d %s", rec.Code, rec.Body.String())
	}
	g := sicht("a")
	if g.Status != "invited" || g.Ziel != 21 || len(g.Spieler) != 2 {
		t.Fatalf("neue Partie: %+v", g)
	}
}
func TestGeckoVolleyTrefferImpulseModerat(t *testing.T) {
	// Kopfball auf einen stehenden Spieler: 400 vorwärts, 403 aufwärts.
	g := geckoTestSpiel()
	g.Spieler[0].X = 300
	g.Spieler[0].Y = geckoSpielerY
	g.Spieler[0].VX = 0
	g.Spieler[0].VY = 0
	cy := g.Spieler[0].Y + geckoBlobCY
	g.BallX = 300
	g.BallY = cy - (geckoBlobR + geckoBallR)
	g.BallVX = 0
	g.BallVY = 200
	if !geckoSpielerTreffer(g, 0) {
		t.Fatal("Kopftreffer wurde nicht erkannt")
	}
	if math.Abs(g.BallVX-geckoTrefferVor) > 0.01 {
		t.Fatalf("Vorwärtsimpuls: %.2f, erwartet %.2f", g.BallVX, geckoTrefferVor)
	}
	if want := -geckoTrefferAuf - geckoTrefferAufHoehe; math.Abs(g.BallVY-want) > 0.01 {
		t.Fatalf("Aufwärtsimpuls oben: %.2f, erwartet %.2f", g.BallVY, want)
	}

	// Seitlicher tiefer Treffer: mindestens 400 vorwärts, 265 aufwärts.
	g = geckoTestSpiel()
	g.Spieler[0].X = 300
	g.Spieler[0].Y = geckoSpielerY
	g.Spieler[0].VX = 0
	g.Spieler[0].VY = 0
	cy = g.Spieler[0].Y + geckoBlobCY
	g.BallX = 300 + 55.12
	g.BallY = cy + 34.44
	g.BallVX = 0
	g.BallVY = 200
	if !geckoSpielerTreffer(g, 0) {
		t.Fatal("seitlicher Treffer wurde nicht erkannt")
	}
	if math.Abs(g.BallVX-geckoTrefferVor) > 0.5 {
		t.Fatalf("Vorwärtsimpuls tief: %.2f, erwartet mindestens %.2f", g.BallVX, geckoTrefferVor)
	}
	if g.BallVY > -geckoTrefferAuf+0.01 {
		t.Fatalf("Aufwärtsimpuls tief zu schwach: %.2f", g.BallVY)
	}

	// Sprungtreffer: zusätzlich 64 aufwärts und 10 vorwärts.
	g = geckoTestSpiel()
	g.Spieler[0].X = 300
	g.Spieler[0].Y = geckoSpielerY - 90
	g.Spieler[0].VX = 0
	g.Spieler[0].VY = -350
	cy = g.Spieler[0].Y + geckoBlobCY
	g.BallX = 300
	g.BallY = cy - (geckoBlobR + geckoBallR)
	g.BallVX = 0
	g.BallVY = 100
	if !geckoSpielerTreffer(g, 0) {
		t.Fatal("Sprungtreffer wurde nicht erkannt")
	}
	if want := -geckoTrefferAuf - geckoTrefferAufHoehe - geckoTrefferSprungAuf; math.Abs(g.BallVY-want) > 0.01 {
		t.Fatalf("Aufwärtsimpuls im Sprung: %.2f, erwartet %.2f", g.BallVY, want)
	}
	if want := geckoTrefferVor + geckoTrefferSprungVor; math.Abs(g.BallVX-want) > 0.01 {
		t.Fatalf("Vorwärtsimpuls im Sprung: %.2f, erwartet %.2f", g.BallVX, want)
	}
}

func TestGeckoVolleyTrefferVerliertKeinTempo(t *testing.T) {
	// Schneller steigender Ball, den ein springender Spieler von unten trifft.
	// Früher wurde die Aufwärtsbewegung gespiegelt und auf den Mindestwert
	// gedrückt; der Energieboden hält das Ausgangstempo jetzt mindestens auf
	// dem Eintrefftempo.
	g := geckoTestSpiel()
	g.Spieler[0].X = 300
	g.Spieler[0].Y = 420
	g.Spieler[0].VX = 0
	g.Spieler[0].VY = -350
	cy := g.Spieler[0].Y + geckoBlobCY
	g.BallX = 300
	g.BallY = cy - (geckoBlobR + geckoBallR)
	g.BallVX = 100
	g.BallVY = -700
	tempoVor := math.Hypot(g.BallVX, g.BallVY)
	if !geckoSpielerTreffer(g, 0) {
		t.Fatal("Treffer wurde nicht erkannt")
	}
	tempoNach := math.Hypot(g.BallVX, g.BallVY)
	if tempoNach+0.01 < tempoVor {
		t.Fatalf("Tempo verloren: vorher %.2f, nachher %.2f", tempoVor, tempoNach)
	}
	if g.BallVY >= 0 {
		t.Fatalf("Ball steigt nach dem Treffer nicht mehr: vy=%.2f", g.BallVY)
	}
}

package main

import (
	"encoding/json"
	"math"
	"net/http"
	"strings"
	"testing"
	"time"
)

func ahTestSpiel(ziel int) *AirHockeyGame {
	g := ahNeu("AHTEST", "p1", "Anna")
	g.Spieler = append(g.Spieler, ahNeuerSpieler("p2", "Ben", 1))
	g.GuestID = "p2"
	g.Ziel = ziel
	ahStart(g)
	return g
}

func ahTestPhysik(g *AirHockeyGame, sekunden float64) {
	schritte := int(math.Round(sekunden * 60))
	for i := 0; i < schritte; i++ {
		ahSchritt(g, 1.0/60.0)
	}
}

func TestAirhockeyPusherBleibtInEigenerHaelfte(t *testing.T) {
	if x, _ := ahClampPusher(0, 9999, 320); x > ahMitteX()-ahSchlaegerR+0.001 {
		t.Errorf("Schläger 0 überschreitet die Mittellinie: x=%.2f", x)
	}
	if x, _ := ahClampPusher(1, -9999, 320); x < ahMitteX()+ahSchlaegerR-0.001 {
		t.Errorf("Schläger 1 überschreitet die Mittellinie: x=%.2f", x)
	}
	if x, _ := ahClampPusher(0, -9999, 320); x < ahRand+ahSchlaegerR-0.001 {
		t.Errorf("Schläger 0 verlässt die Bande: x=%.2f", x)
	}
	if _, y := ahClampPusher(0, 200, 9999); y > ahHoehe-ahRand-ahSchlaegerR+0.001 {
		t.Errorf("Schläger 0 verlässt die untere Bande: y=%.2f", y)
	}
	if _, y := ahClampPusher(1, 700, -9999); y < ahRand+ahSchlaegerR-0.001 {
		t.Errorf("Schläger 1 verlässt die obere Bande: y=%.2f", y)
	}
	if x, y := ahClampPusher(0, math.NaN(), math.Inf(1)); math.IsNaN(x) || math.IsNaN(y) || math.IsInf(x, 0) || math.IsInf(y, 0) {
		t.Errorf("NaN/Inf nicht abgefangen: %v/%v", x, y)
	}
	// Beide Schläger bleiben über viele Zufallsziele in ihrer Hälfte.
	g := ahTestSpiel(7)
	g.Phase = "spiel"
	for i := 0; i < 600; i++ {
		for s := 0; s < 2; s++ {
			zx := math.Sin(float64(i)*0.31+float64(s)) * 3000
			zy := math.Cos(float64(i)*0.17) * 3000
			g.Spieler[s].ZielX, g.Spieler[s].ZielY = zx, zy
		}
		ahSchritt(g, 1.0/60.0)
		if g.Spieler[0].X > ahMitteX()-ahSchlaegerR+0.01 {
			t.Fatalf("Schritt %d: Schläger 0 über der Mittellinie (%.2f)", i, g.Spieler[0].X)
		}
		if g.Spieler[1].X < ahMitteX()+ahSchlaegerR-0.01 {
			t.Fatalf("Schritt %d: Schläger 1 über der Mittellinie (%.2f)", i, g.Spieler[1].X)
		}
	}
}

func TestAirhockeyBandeReflektiertUndKlebtNicht(t *testing.T) {
	g := ahTestSpiel(7)
	g.Phase = "spiel"
	g.Pause = 0
	g.PuckX, g.PuckY = 200, 120
	g.PuckVX, g.PuckVY = -900, 40
	g.Spieler[0].X, g.Spieler[0].Y = ahStartX(0), ahMitteY()
	g.Spieler[0].ZielX, g.Spieler[0].ZielY = g.Spieler[0].X, g.Spieler[0].Y
	g.Spieler[1].X, g.Spieler[1].Y = ahStartX(1), ahMitteY()
	g.Spieler[1].ZielX, g.Spieler[1].ZielY = g.Spieler[1].X, g.Spieler[1].Y
	gebounct := false
	minAbstand := math.Inf(1)
	for i := 0; i < 60; i++ {
		ahSchritt(g, 1.0/60.0)
		if g.PuckVX > 0 && !gebounct {
			gebounct = true
		}
		if d := g.PuckX - (ahRand + ahPuckR); d < minAbstand {
			minAbstand = d
		}
		if g.PuckX < ahRand+ahPuckR-0.6 {
			t.Fatalf("Puck dringt in die Bande ein: x=%.2f", g.PuckX)
		}
	}
	if !gebounct {
		t.Fatal("Puck ist nicht von der linken Bande abgeprallt")
	}
	if g.PuckX < ahRand+ahPuckR+120 {
		t.Errorf("Puck klebt an der Bande: x=%.2f nach 1 s", g.PuckX)
	}
	if math.Hypot(g.PuckVX, g.PuckVY) < 150 {
		t.Errorf("Puck ist nach dem Abpraller zu langsam: v=%.1f", math.Hypot(g.PuckVX, g.PuckVY))
	}
	if minAbstand < -0.6 {
		t.Errorf("Puck war zu tief in der Bande: %.2f", minAbstand)
	}

	// Auch ein sehr langsamer Puck an der Bande kommt wieder los.
	g2 := ahTestSpiel(7)
	g2.Phase = "spiel"
	g2.PuckX, g2.PuckY = ahRand+ahPuckR-0.2, 140
	g2.PuckVX, g2.PuckVY = -12, 0
	ahTestPhysik(g2, 0.5)
	if g2.PuckX < ahRand+ahPuckR+20 {
		t.Errorf("langsamer Puck bleibt an der Bande hängen: x=%.2f vx=%.1f", g2.PuckX, g2.PuckVX)
	}
}

func TestAirhockeyPusherStossOhneDurchrutschen(t *testing.T) {
	g := ahTestSpiel(7)
	g.Phase = "spiel"
	g.Pause = 0
	// Schläger 0 steht still bei x=360; Puck fliegt mit Höchsttempo darauf zu.
	g.Spieler[0].X, g.Spieler[0].Y = 360, 150
	g.Spieler[0].ZielX, g.Spieler[0].ZielY = 360, 150
	g.Spieler[1].X, g.Spieler[1].Y = ahStartX(1), 500
	g.Spieler[1].ZielX, g.Spieler[1].ZielY = g.Spieler[1].X, g.Spieler[1].Y
	g.PuckX, g.PuckY = 700, 150
	g.PuckVX, g.PuckVY = -ahTempoMax, 0
	minAbstand := math.Inf(1)
	getroffen := false
	rs := ahPuckR + ahSchlaegerR
	for i := 0; i < 30 && !getroffen; i++ {
		ahSchritt(g, 1.0/60.0)
		d := math.Hypot(g.PuckX-g.Spieler[0].X, g.PuckY-g.Spieler[0].Y)
		if d < minAbstand {
			minAbstand = d
		}
		if d < rs-0.75 {
			t.Fatalf("Schritt %d: Puck steckt im Schläger (Abstand %.2f, Puck %.1f/%.1f)", i, d, g.PuckX, g.PuckY)
		}
		if g.PuckVX > 0 {
			getroffen = true
			continue
		}
		if g.PuckX <= 360 {
			t.Fatalf("Schritt %d: Puck ist durch den Schläger hindurch (x=%.2f)", i, g.PuckX)
		}
	}
	if !getroffen {
		t.Fatalf("Puck wurde nicht zurückgespielt (min. Abstand %.2f, Puck %.1f/%.1f, vx %.1f)", minAbstand, g.PuckX, g.PuckY, g.PuckVX)
	}
	if d := math.Hypot(g.PuckX-g.Spieler[0].X, g.PuckY-g.Spieler[0].Y); d < rs-0.75 {
		t.Errorf("Puck steckt nach dem Abpraller im Schläger: Abstand %.2f", d)
	}

	// Bewegter Schläger trifft einen ruhenden Puck und gibt Tempo mit.
	g2 := ahTestSpiel(7)
	g2.Phase = "spiel"
	g2.Pause = 0
	g2.Spieler[0].X, g2.Spieler[0].Y = 300, 320
	g2.Spieler[0].ZielX, g2.Spieler[0].ZielY = 300, 320
	g2.Spieler[1].X, g2.Spieler[1].Y = ahStartX(1), 110
	g2.Spieler[1].ZielX, g2.Spieler[1].ZielY = g2.Spieler[1].X, g2.Spieler[1].Y
	g2.PuckX, g2.PuckY = 380, 320
	g2.PuckVX, g2.PuckVY = 0, 0
	// Ein großer Sprung (300 px in einem Schritt) darf nicht durch den Puck führen.
	g2.Spieler[0].ZielX, g2.Spieler[0].ZielY = 600, 320
	ahSchritt(g2, 1.0/60.0)
	if x, _ := ahClampPusher(0, g2.Spieler[0].ZielX, 320); x > ahMitteX()-ahSchlaegerR {
		t.Fatalf("Ziel nicht begrenzt: %.1f", x)
	}
	if g2.PuckVX <= 0 {
		t.Errorf("Puck bekam keinen Stoß ab: vx=%.1f (Puck %.1f, Schläger %.1f)", g2.PuckVX, g2.PuckX, g2.Spieler[0].X)
	}
	if d := math.Hypot(g2.PuckX-g2.Spieler[0].X, g2.PuckY-g2.Spieler[0].Y); d < ahPuckR+ahSchlaegerR-0.75 {
		t.Errorf("Puck steckt nach dem Stoß im Schläger: Abstand %.2f", d)
	}
}

func TestAirhockeyTorAufschlagUndSieg(t *testing.T) {
	g := ahTestSpiel(3)
	g.Phase = "spiel"
	g.Pause = 0
	g.Spieler[0].X, g.Spieler[0].Y = ahStartX(0), ahMitteY()
	g.Spieler[1].X, g.Spieler[1].Y = ahStartX(1), 110
	g.Spieler[0].ZielX, g.Spieler[0].ZielY = g.Spieler[0].X, g.Spieler[0].Y
	g.Spieler[1].ZielX, g.Spieler[1].ZielY = g.Spieler[1].X, g.Spieler[1].Y
	g.PuckX, g.PuckY = 900, 320
	g.PuckVX, g.PuckVY = 700, 0
	ahTestPhysik(g, 0.3)
	if g.Punkte[0] != 1 {
		t.Fatalf("Tor für rechts nicht gezählt: Punkte %v, Puck %.1f/%.1f, Phase %s", g.Punkte, g.PuckX, g.PuckY, g.Phase)
	}
	if g.Phase != "tor" || g.LetzterTaeter != 0 || g.AufschlagZiel != 1 {
		t.Errorf("falscher Torzustand: Phase %s, Taeter %d, AufschlagZiel %d", g.Phase, g.LetzterTaeter, g.AufschlagZiel)
	}
	if g.Punkte[1] != 0 {
		t.Errorf("falscher Spieler gutgeschrieben: %v", g.Punkte)
	}
	if !strings.Contains(g.Meldung, "1 : 0") {
		t.Errorf("Tormeldung fehlt: %q", g.Meldung)
	}
	// Nach der Torpause: Puck in der Mitte, Schläger zu Hause, dann Aufschlag nach rechts.
	ahTestPhysik(g, 1.3)
	if g.Phase != "aufschlag" {
		t.Fatalf("nach der Torpause nicht in der Aufschlagphase: %s (Pause %.2f)", g.Phase, g.Pause)
	}
	if math.Abs(g.PuckX-ahMitteX()) > 1 || math.Abs(g.PuckY-ahMitteY()) > 1 {
		t.Errorf("Puck nicht in der Mitte: %.1f/%.1f", g.PuckX, g.PuckY)
	}
	if math.Abs(g.Spieler[0].X-ahStartX(0)) > 1 || math.Abs(g.Spieler[1].X-ahStartX(1)) > 1 {
		t.Errorf("Schläger nicht zu Hause: %.1f / %.1f", g.Spieler[0].X, g.Spieler[1].X)
	}
	if math.Hypot(g.PuckVX, g.PuckVY) != 0 {
		t.Errorf("Puck bewegt sich während der Aufschlagpause: v=%.1f", math.Hypot(g.PuckVX, g.PuckVY))
	}
	ahTestPhysik(g, ahPauseAufschlag+0.05)
	if g.Phase != "spiel" {
		t.Fatalf("Aufschlag nicht ausgelöst: %s", g.Phase)
	}
	if g.PuckVX <= 0 {
		t.Errorf("Aufschlag geht nicht zum kassierenden Spieler rechts: vx=%.1f", g.PuckVX)
	}

	// Zwei weitere Tore für links beenden die Partie bei Ziel 3.
	for runde := 0; runde < 2; runde++ {
		g.Phase = "spiel"
		g.Pause = 0
		g.PuckX, g.PuckY = 900, 330
		g.PuckVX, g.PuckVY = 800, 0
		ahTestPhysik(g, 0.25)
		ahTestPhysik(g, ahPauseTor+ahPauseAufschlag+0.2)
	}
	if g.Punkte[0] != 3 || g.Status != "ende" || g.SiegerSitz != 0 || g.Sieger != "Anna" {
		t.Fatalf("Spielende bei 3 Toren verpasst: Punkte %v, Status %s, Sieger %q (Sitz %d)", g.Punkte, g.Status, g.Sieger, g.SiegerSitz)
	}
	if !strings.Contains(g.Meldung, "3 : 0") {
		t.Errorf("Meldung nennt den Endstand nicht: %q", g.Meldung)
	}
	vorher := *g
	ahTestPhysik(g, 3)
	if g.Status != "ende" || g.Punkte != vorher.Punkte {
		t.Errorf("Partie nach dem Ende verändert: %s %v", g.Status, g.Punkte)
	}
}

func TestAirhockeyDauerlaufBleibtStabil(t *testing.T) {
	g := ahTestSpiel(10)
	// Beide Schläger bleiben in ihrer Ecke, damit der Puck frei läuft.
	g.Spieler[0].ZielX, g.Spieler[0].ZielY = ahStartX(0), 100
	g.Spieler[1].ZielX, g.Spieler[1].ZielY = ahStartX(1), 100
	strecke := 0.0
	vxAlt, vyAlt := 0.0, 0.0
	beruehrungen := 0
	for i := 0; i < 60*20; i++ {
		xAlt, yAlt := g.PuckX, g.PuckY
		ahSchritt(g, 1.0/60.0)
		if math.IsNaN(g.PuckX) || math.IsNaN(g.PuckY) || math.IsNaN(g.PuckVX) || math.IsNaN(g.PuckVY) {
			t.Fatalf("Schritt %d: NaN im Zustand", i)
		}
		strecke += math.Hypot(g.PuckX-xAlt, g.PuckY-yAlt)
		if g.PuckX < 0 || g.PuckX > ahBreite || g.PuckY < 0 || g.PuckY > ahHoehe {
			t.Fatalf("Schritt %d: Puck verlässt den Tisch (%.1f/%.1f)", i, g.PuckX, g.PuckY)
		}
		if g.PuckX > ahRand+ahPuckR-0.6 && g.PuckX < ahBreite-ahRand-ahPuckR+0.6 && (g.PuckY < ahRand+ahPuckR-0.6 || g.PuckY > ahHoehe-ahRand-ahPuckR+0.6) {
			t.Fatalf("Schritt %d: Puck steckt in der Querbande (%.1f/%.1f)", i, g.PuckX, g.PuckY)
		}
		if (vxAlt < 0 && g.PuckVX > 0) || (vyAlt < 0 && g.PuckVY > 0) || (vxAlt > 0 && g.PuckVX < 0) || (vyAlt > 0 && g.PuckVY < 0) {
			beruehrungen++
		}
		vxAlt, vyAlt = g.PuckVX, g.PuckVY
		if g.Status == "ende" {
			break
		}
	}
	if strecke < 1500 {
		t.Errorf("Puck wirkt eingefroren: Strecke %.0f px in 20 s", strecke)
	}
	if g.Punkte[0]+g.Punkte[1] == 0 && beruehrungen == 0 {
		t.Errorf("weder Tor noch Bandenberührung im Dauerlauf (Strecke %.0f)", strecke)
	}
}

func TestAirhockeyServerRunde(t *testing.T) {
	code, ids := mpRaum(t, "airhockey", 2)
	anfrage := func(action, id string, felder map[string]any) (int, map[string]any) {
		t.Helper()
		rumpf := map[string]any{"id": id}
		for k, v := range felder {
			rumpf[k] = v
		}
		ziel := "/api/airhockey?room=" + code + "&action=" + action
		nr, text := mpRuf(t, http.MethodPost, ziel, rumpf)
		if nr != 200 {
			return nr, map[string]any{"text": text}
		}
		var antwort map[string]any
		if err := json.Unmarshal([]byte(text), &antwort); err != nil {
			t.Fatalf("%s: Antwort kein JSON: %.200s", action, text)
		}
		game, _ := antwort["game"].(map[string]any)
		return nr, game
	}
	stand := func(id string) map[string]any {
		t.Helper()
		_, _, spiel := mpStand(t, "airhockey", code, id)
		return spiel
	}

	if nr, text := mpRuf(t, http.MethodGet, "/api/airhockey?room="+code+"&id="+ids[0], nil); nr != 404 {
		t.Fatalf("ohne Tisch: %d %.120s", nr, text)
	}
	if nr, g := anfrage("create", ids[0], map[string]any{"ziel": 5}); nr != 200 || g["status"] != "invited" {
		t.Fatalf("create: %d %v", nr, g)
	}
	if nr, _ := anfrage("create", ids[1], map[string]any{}); nr != 409 {
		t.Errorf("zweites create muss 409 liefern, war %d", nr)
	}
	if nr, g := anfrage("join", ids[1], nil); nr != 200 || len(g["spieler"].([]any)) != 2 {
		t.Fatalf("join: %d %v", nr, g)
	}
	if nr, g := anfrage("start", ids[1], nil); nr != 403 {
		t.Errorf("Start durch Gast muss 403 liefern, war %d (%v)", nr, g)
	}
	if nr, g := anfrage("start", ids[0], nil); nr != 200 || g["status"] != "spiel" || g["ziel"].(float64) != 5 {
		t.Fatalf("start: %d %v", nr, g)
	}
	// Schlägerposition des Gastes wird auf dessen Hälfte begrenzt.
	nr, g := anfrage("schlaeger", ids[1], map[string]any{"x": 100.0, "y": 100.0})
	if nr != 200 {
		t.Fatalf("schlaeger: %d %v", nr, g)
	}
	spieler := g["spieler"].([]any)
	gast := spieler[1].(map[string]any)
	if gx := gast["x"].(float64); gx < ahMitteX()+ahSchlaegerR-0.01 {
		t.Errorf("Gast-Schläger über der Mittellinie: %.2f", gx)
	}
	if gy := gast["y"].(float64); gy < ahRand+ahSchlaegerR-0.01 {
		t.Errorf("Gast-Schläger außerhalb der Bande: %.2f", gy)
	}
	// Beide sehen denselben Stand (bis auf das persönliche du).
	a := stand(ids[0])
	b := stand(ids[1])
	delete(a, "du")
	delete(b, "du")
	rohA, _ := json.Marshal(a)
	rohB, _ := json.Marshal(b)
	// tick und puck/pause laufen weiter; nur die festen Felder vergleichen.
	for _, feld := range []string{"id", "status", "ziel", "punkte"} {
		ja, _ := json.Marshal(a[feld])
		jb, _ := json.Marshal(b[feld])
		if string(ja) != string(jb) {
			t.Errorf("Host und Gast sehen %s verschieden: %s / %s", feld, ja, jb)
		}
	}
	if len(rohA) == 0 || len(rohB) == 0 {
		t.Error("leerer Stand")
	}
	if nr, _ := anfrage("schlaeger", "fremd", map[string]any{"x": 300.0, "y": 300.0}); nr != 403 {
		t.Errorf("fremde Kennung muss 403 liefern, war %d", nr)
	}

	// Revanche nach Spielende.
	mu.Lock()
	rooms[code].AirHockey.Punkte[0] = 5
	rooms[code].AirHockey.Status = "ende"
	rooms[code].AirHockey.Phase = "ende"
	rooms[code].AirHockey.Sieger = "Anna"
	rooms[code].AirHockey.SiegerSitz = 0
	mu.Unlock()
	if nr, g := anfrage("reset", ids[1], nil); nr != 200 || g["status"] != "spiel" {
		t.Fatalf("reset nach Ende: %d %v", nr, g)
	} else if p := g["punkte"].([]any); p[0].(float64) != 0 || p[1].(float64) != 0 {
		t.Errorf("Revanche setzt Punkte nicht zurück: %v", p)
	}
	if nr, _ := anfrage("start", ids[0], nil); nr != 200 {
		t.Errorf("start auf laufender Partie durch Gastgeber muss idempotent sein, war %d", nr)
	}

	// Echtzeitkanal: Anbieter liefert Schnapp mit Puck, Schlägern und Stand.
	anbieter, raum, ok := ahEchtzeitAnbieter(code, ids[0])
	if !ok || raum != code {
		t.Fatalf("Echtzeit-Anbieter fehlt: ok=%v raum=%q", ok, raum)
	}
	if sitz := anbieter.Sitz(ids[1]); sitz != 1 {
		t.Errorf("Sitz des Gastes: %d statt 1", sitz)
	}
	anbieter.EingabePunkt(0, 320, 240)
	anbieter.Schritt()
	roh, ok := anbieter.Schnapp(map[string]uint64{ids[0]: 7})
	if !ok || !strings.Contains(roh, `"t":"s"`) || !strings.Contains(roh, `"b":`) {
		t.Fatalf("Schnapp unvollständig: ok=%v %s", ok, roh)
	}
	var schnapp struct {
		ST string      `json:"st"`
		B  []float64   `json:"b"`
		P  [][]float64 `json:"p"`
		SC []int       `json:"sc"`
		ZI int         `json:"zi"`
		PH string      `json:"ph"`
	}
	if err := json.Unmarshal([]byte(roh), &schnapp); err != nil {
		t.Fatalf("Schnapp kein JSON: %v", err)
	}
	if schnapp.ST != "spiel" || len(schnapp.B) != 4 || len(schnapp.P) != 2 || len(schnapp.SC) != 2 || schnapp.ZI != 5 {
		t.Errorf("Schnapp-Felder unvollständig: %+v", schnapp)
	}
	for i := 0; i < 12 && schnapp.P[0][0] < ahStartX(0)+40; i++ {
		time.Sleep(15 * time.Millisecond)
		anbieter.Schritt()
		roh, ok = anbieter.Schnapp(nil)
		if !ok {
			t.Fatal("Schnapp nach Schritt fehlgeschlagen")
		}
		if err := json.Unmarshal([]byte(roh), &schnapp); err != nil {
			t.Fatalf("Schnapp kein JSON: %v", err)
		}
	}
	if schnapp.P[0][0] < ahStartX(0)+30 || schnapp.P[0][0] > 322 {
		t.Errorf("Schlägerposition nicht übernommen: %.1f (Ziel 320)", schnapp.P[0][0])
	}
	mu.Lock()
	rooms[code].AirHockey.Status = "ende"
	mu.Unlock()
	if _, ok := anbieter.Schnapp(nil); !ok {
		t.Error("Schnapp muss auch nach Spielende liefern")
	}
	mu.Lock()
	rooms[code].AirHockey = nil
	mu.Unlock()
	if _, ok := anbieter.Schnapp(nil); ok {
		t.Error("Schnapp darf ohne Tisch nichts liefern")
	}
	_ = time.Now()
}

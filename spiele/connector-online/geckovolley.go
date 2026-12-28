package main

import (
	"encoding/json"
	"io"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Gecko Volley für zwei Spieler über den Connector.
//
// Der Server führt Ball, Spieler und Punkte selbst. Die Geräte schicken nur
// ihre gehaltene Laufrichtung und einen Sprungimpuls; dadurch sehen beide
// denselben Ball, auch wenn ein Handy kurz hängt, und niemand kann am anderen
// vorbei mogeln. Regeln, Grafik, Bots und Startbildschirm bleiben im Spiel.

const (
	geckoBreite     = 1000.0
	geckoHoehe      = 600.0
	geckoBoden      = 540.0
	geckoNetzX      = 500.0
	geckoNetzOben   = 330.0
	geckoNetzBreite = 12.0
	geckoWandLinks  = 20.0
	geckoWandRechts = 980.0
	geckoDecke      = 20.0
	geckoSpielerRX  = 44.0
	geckoSpielerRY  = 54.0
	// Runde Trefferfläche der Blobs: Kreis um den sichtbaren Körper.
	geckoBlobR         = 46.0
	geckoBlobCY        = -2.0
	geckoSpielerY      = geckoBoden - geckoSpielerRY
	geckoBallR         = 19.0
	geckoMaxSpieler    = 2
	geckoZielStandard  = 15
	geckoTakt          = 1.0 / 120.0
	geckoMaxVorsprung  = 0.10
	geckoAufschlagX    = 305.0
	geckoAufschlagY    = 414.0
	geckoLaufTempo     = 360.0
	geckoLaufAnlauf    = 4200.0
	geckoLaufAbbremsen = 5600.0
	geckoSprungTempo   = -760.0
	geckoSprungPuffer  = 0.14
	geckoSchwerkraft   = 1900.0
	geckoBallFall      = 1050.0
	geckoBallTempoMax  = 1500.0
	geckoServePause    = 1.0
	geckoTrefferPause  = 0.18
	geckoMaxRallye     = 12.0
	// Trefferimpulse: moderat angehobener Vorwärts- und Aufwärtsanteil,
	// etwas mehr Sprungschwung und ein Energieboden gegen wiederholte Treffer.
	geckoTrefferVor       = 400.0
	geckoTrefferLauf      = 0.21
	geckoTrefferAuf       = 265.0
	geckoTrefferAufHoehe  = 138.0
	geckoTrefferSprungAuf = 64.0
	geckoTrefferSprungVor = 10.0
)

type GeckoVolleySpieler struct {
	ID           string  `json:"id"`
	Name         string  `json:"name"`
	X            float64 `json:"x"`
	Y            float64 `json:"y"`
	VX           float64 `json:"-"`
	VY           float64 `json:"-"`
	Richtung     int     `json:"-"`
	AmBoden      bool    `json:"-"`
	SprungPuffer float64 `json:"-"`
}

type GeckoVolleyGame struct {
	ID              string               `json:"id"`
	HostID          string               `json:"hostId"`
	Status          string               `json:"status"` // invited, spiel, ende
	Ziel            int                  `json:"ziel"`
	Spieler         []GeckoVolleySpieler `json:"spieler"`
	Punkte          [2]int               `json:"punkte"`
	BallX           float64              `json:"-"`
	BallY           float64              `json:"-"`
	BallVX          float64              `json:"-"`
	BallVY          float64              `json:"-"`
	Aufschlag       int                  `json:"-"`
	AufschlagWartet bool                 `json:"-"`
	Beruehrungen    [2]int               `json:"-"`
	Rallye          int                  `json:"-"`
	Runde           int                  `json:"-"`
	Pause           float64              `json:"-"`
	Sieger          string               `json:"sieger"`
	SiegerSitz      int                  `json:"-"`
	Meldung         string               `json:"meldung"`
	Note            string               `json:"note"`
	Zuletzt         time.Time            `json:"-"`
	Rest            float64              `json:"-"`
	LetzterTreffer  int                  `json:"-"`
	SeitAufschlag   float64              `json:"-"`
	TrefferCooldown [2]float64           `json:"-"`
	SprungPuffer    float64              `json:"-"`
}

type GeckoVolleyBall struct {
	X  float64 `json:"x"`
	Y  float64 `json:"y"`
	VX float64 `json:"vx"`
	VY float64 `json:"vy"`
}

type GeckoVolleySpielerSicht struct {
	ID      string  `json:"id"`
	Name    string  `json:"name"`
	X       float64 `json:"x"`
	Y       float64 `json:"y"`
	VX      float64 `json:"vx"`
	VY      float64 `json:"vy"`
	AmBoden bool    `json:"amBoden"`
	Punkte  int     `json:"punkte"`
}

type GeckoVolleyAnsicht struct {
	ID           string                    `json:"id"`
	HostID       string                    `json:"hostId"`
	Status       string                    `json:"status"`
	Ziel         int                       `json:"ziel"`
	Punkte       []int                     `json:"punkte"`
	Spieler      []GeckoVolleySpielerSicht `json:"spieler"`
	Ball         GeckoVolleyBall           `json:"ball"`
	Du           int                       `json:"du"`
	Aufschlag    int                       `json:"aufschlag"`
	Beruehrungen []int                     `json:"beruehrungen"`
	Rallye       int                       `json:"rallye"`
	Runde        int                       `json:"runde"`
	Pause        float64                   `json:"pause"`
	Sieger       string                    `json:"sieger"`
	SiegerSitz   int                       `json:"siegerSitz"`
	Meldung      string                    `json:"meldung"`
	Note         string                    `json:"note"`
	Tick         int64                     `json:"tick"`
}

// ---------------------------------------------------------------- Aufbau

func geckoNeuerSpieler(id, name string, sitz int) GeckoVolleySpieler {
	p := GeckoVolleySpieler{ID: id, Name: name, AmBoden: true}
	geckoAufStartplatz(&p, sitz)
	return p
}

func geckoAufStartplatz(p *GeckoVolleySpieler, sitz int) {
	if sitz == 1 {
		p.X = 740
	} else {
		p.X = 260
	}
	p.Y = geckoSpielerY
	p.VX = 0
	p.VY = 0
	p.Richtung = 0
	p.AmBoden = true
	p.SprungPuffer = 0
}

func geckoSitz(g *GeckoVolleyGame, id string) int {
	for i, p := range g.Spieler {
		if p.ID == id {
			return i
		}
	}
	return -1
}

func geckoIDs(g *GeckoVolleyGame) []string {
	if g == nil {
		return nil
	}
	ids := make([]string, 0, len(g.Spieler))
	for _, p := range g.Spieler {
		ids = append(ids, p.ID)
	}
	return ids
}

func geckoBallAufschlag(g *GeckoVolleyGame) {
	links := g.Aufschlag == 0
	seite := 1.0
	if !links {
		seite = -1
	}
	x := geckoAufschlagX
	if !links {
		x = geckoBreite - geckoAufschlagX
	}
	y := geckoAufschlagY
	if g.Aufschlag >= 0 && g.Aufschlag < len(g.Spieler) {
		p := g.Spieler[g.Aufschlag]
		x = p.X + seite*45
		y = p.Y - geckoSpielerRY - 18
	}
	g.BallX = x
	g.BallY = y
	g.BallVX = 0
	g.BallVY = 0
}

// geckoAufschlagLoesen startet den Aufschlag ausschließlich durch den Sprung
// des Aufschlägers. Ein Timer oder eine gehaltene Taste löst ihn nicht aus.
func geckoAufschlagLoesen(g *GeckoVolleyGame) {
	if g == nil || g.Status != "spiel" || !g.AufschlagWartet ||
		g.Aufschlag < 0 || g.Aufschlag >= len(g.Spieler) {
		return
	}
	p := &g.Spieler[g.Aufschlag]
	seite := 1.0
	if g.Aufschlag == 1 {
		seite = -1
	}
	g.BallX = p.X + seite*45
	g.BallY = p.Y - geckoSpielerRY - 18
	g.BallVX = seite * 560
	g.BallVY = -520
	g.Pause = 0
	g.AufschlagWartet = false
	g.SeitAufschlag = 0
	g.Note = "Aufschlag – der Ball ist im Spiel."
}

func geckoNeu(ID, hostID string, spieler []GeckoVolleySpieler) *GeckoVolleyGame {
	g := &GeckoVolleyGame{
		ID:             ID,
		HostID:         hostID,
		Status:         "invited",
		Ziel:           geckoZielStandard,
		Spieler:        spieler,
		Runde:          1,
		Zuletzt:        time.Now(),
		Note:           "Tisch eröffnet – gesucht wird ein zweiter Spieler.",
		LetzterTreffer: -1,
		SiegerSitz:     -1,
	}
	for i := range g.Spieler {
		geckoAufStartplatz(&g.Spieler[i], i)
	}
	g.BallX = geckoBreite / 2
	g.BallY = 300
	g.Aufschlag = 0
	return g
}

func geckoStart(g *GeckoVolleyGame) {
	g.Punkte = [2]int{}
	g.Sieger = ""
	g.SiegerSitz = -1
	g.Meldung = ""
	g.Status = "spiel"
	g.Runde = 1
	g.Aufschlag = 0
	g.Beruehrungen = [2]int{}
	g.Rallye = 0
	g.Pause = geckoServePause
	g.AufschlagWartet = true
	g.LetzterTreffer = -1
	g.SeitAufschlag = 0
	g.TrefferCooldown = [2]float64{}
	g.Rest = 0
	g.Zuletzt = time.Now()
	for i := range g.Spieler {
		geckoAufStartplatz(&g.Spieler[i], i)
	}
	geckoBallAufschlag(g)
	g.Note = "Aufschlag links – spring, um aufzuschlagen."
}

// geckoPunkt vergibt einen Punkt. Nach einem Punkt serviert die Seite, die ihn
// gemacht hat, und wartet auf ihren Sprung; die Spieler stehen wieder an ihren
// Startplätzen.
func geckoPunkt(g *GeckoVolleyGame, wer int) {
	if g == nil || g.Status != "spiel" || (wer != 0 && wer != 1) {
		return
	}
	g.Punkte[wer]++
	g.Runde++
	g.Rallye = 0
	g.Pause = geckoServePause
	g.AufschlagWartet = true
	g.Aufschlag = wer
	g.Beruehrungen = [2]int{}
	g.LetzterTreffer = -1
	g.SeitAufschlag = 0
	g.TrefferCooldown = [2]float64{}
	for i := range g.Spieler {
		geckoAufStartplatz(&g.Spieler[i], i)
	}
	geckoBallAufschlag(g)

	if g.Punkte[wer] >= g.Ziel && g.Punkte[wer]-g.Punkte[1-wer] >= 2 {
		g.Status = "ende"
		g.Sieger = g.Spieler[wer].Name
		g.SiegerSitz = wer
		g.Pause = 0
		g.AufschlagWartet = false
		g.Meldung = g.Spieler[wer].Name + " gewinnt mit " +
			strconv.Itoa(g.Punkte[wer]) + " : " + strconv.Itoa(g.Punkte[1-wer]) + "."
		g.Note = "Neue Partie startet mit einem Klick."
		return
	}
	g.Note = g.Spieler[wer].Name + " macht den Punkt – Aufschlag " +
		map[bool]string{true: "links", false: "rechts"}[wer == 0] + "."
}

// ---------------------------------------------------------------- Physik

func geckoClamp(v, min, max float64) float64 {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

func geckoSpielerGrenzen(sitz int) (float64, float64) {
	if sitz == 1 {
		return geckoNetzX + geckoSpielerRX + 6, geckoWandRechts - geckoSpielerRX
	}
	return geckoWandLinks + geckoSpielerRX, geckoNetzX - geckoSpielerRX - 6
}

func geckoSpielerSchritt(p *GeckoVolleySpieler, sitz int, dt float64) {
	min, max := geckoSpielerGrenzen(sitz)
	zielVX := float64(p.Richtung) * geckoLaufTempo
	rate := geckoLaufAbbremsen
	if p.Richtung != 0 {
		rate = geckoLaufAnlauf
	}
	diff := zielVX - p.VX
	if diff > rate*dt {
		diff = rate * dt
	} else if diff < -rate*dt {
		diff = -rate * dt
	}
	p.VX += diff
	p.X += p.VX * dt
	p.X = geckoClamp(p.X, min, max)
	if (p.X <= min && p.VX < 0) || (p.X >= max && p.VX > 0) {
		p.VX = 0
	}
	p.VY += geckoSchwerkraft * dt
	p.Y += p.VY * dt
	if p.Y >= geckoSpielerY {
		p.Y = geckoSpielerY
		p.VY = 0
		p.AmBoden = true
	} else {
		p.AmBoden = false
	}
	if p.Y < geckoDecke+geckoSpielerRY {
		p.Y = geckoDecke + geckoSpielerRY
		if p.VY < 0 {
			p.VY = 0
		}
	}
	if p.AmBoden {
		if p.SprungPuffer > 0 {
			p.VY = geckoSprungTempo
			p.AmBoden = false
			p.SprungPuffer = 0
			p.Y -= 0.01
		}
	} else if p.SprungPuffer > 0 {
		p.SprungPuffer -= dt
		if p.SprungPuffer < 0 {
			p.SprungPuffer = 0
		}
	}
}

func geckoEingabe(g *GeckoVolleyGame, sitz int, x float64, sprung bool) bool {
	if g == nil || g.Status != "spiel" || sitz < 0 || sitz >= len(g.Spieler) {
		return false
	}
	if math.IsNaN(x) {
		x = 0
	}
	if x > 0 {
		x = 1
	} else if x < 0 {
		x = -1
	} else {
		x = 0
	}
	p := &g.Spieler[sitz]
	p.Richtung = int(x)
	if sprung {
		p.SprungPuffer = geckoSprungPuffer
		if p.AmBoden {
			p.VY = geckoSprungTempo
			p.AmBoden = false
			p.SprungPuffer = 0
			p.Y -= 0.01
		}
		// Der eigene Aufschlag geht nur mit dem Sprung des Aufschlägers los.
		if g.AufschlagWartet && sitz == g.Aufschlag {
			geckoAufschlagLoesen(g)
		}
	}
	return true
}

func geckoBallTempo(g *GeckoVolleyGame) float64 {
	return math.Hypot(g.BallVX, g.BallVY)
}

func geckoBallBegrenzen(g *GeckoVolleyGame) {
	tempo := geckoBallTempo(g)
	if tempo > geckoBallTempoMax {
		f := geckoBallTempoMax / tempo
		g.BallVX *= f
		g.BallVY *= f
	}
}

func geckoNetzKollision(g *GeckoVolleyGame) {
	links := geckoNetzX - geckoNetzBreite/2
	rechts := geckoNetzX + geckoNetzBreite/2
	if g.BallX+geckoBallR <= links || g.BallX-geckoBallR >= rechts ||
		g.BallY+geckoBallR <= geckoNetzOben || g.BallY-geckoBallR >= geckoBoden {
		return
	}
	cx := geckoClamp(g.BallX, links, rechts)
	cy := geckoClamp(g.BallY, geckoNetzOben, geckoBoden)
	dx := g.BallX - cx
	dy := g.BallY - cy
	if dx*dx+dy*dy > geckoBallR*geckoBallR {
		return
	}
	if g.BallY < geckoNetzOben {
		if g.BallVY > 0 {
			g.BallY = geckoNetzOben - geckoBallR
			g.BallVY = -math.Abs(g.BallVY) * 0.72
		}
		return
	}
	if g.BallX < geckoNetzX {
		g.BallX = links - geckoBallR
		if g.BallVX > 0 {
			g.BallVX = -math.Abs(g.BallVX) * 0.72
		}
	} else {
		g.BallX = rechts + geckoBallR
		if g.BallVX < 0 {
			g.BallVX = math.Abs(g.BallVX) * 0.72
		}
	}
}

// geckoSpielerTreffer prüft den runden Blob-Körper eines Spielers und schlägt
// den Ball am Kontaktpunkt zurück. Die Flugrichtung folgt der Reflexion am
// Kreis; ein Vorwärtsanteil und die Trefferhöhe halten den Ball im Spiel.
// Ein vierter Treffer derselben Seite ist ein Fehler.
func geckoSpielerTreffer(g *GeckoVolleyGame, sitz int) bool {
	if g == nil || g.Status != "spiel" || sitz < 0 || sitz >= len(g.Spieler) {
		return false
	}
	p := &g.Spieler[sitz]
	// Das Netz trennt die Hälften: Kein Spieler trifft einen Ball, der schon
	// auf der anderen Seite ist.
	if sitz == 0 && g.BallX > geckoNetzX {
		return false
	}
	if sitz == 1 && g.BallX < geckoNetzX {
		return false
	}
	cx := p.X
	cy := p.Y + geckoBlobCY
	kx, ky := g.BallX, g.BallY
	dx, dy := kx-cx, ky-cy
	d := math.Hypot(dx, dy)
	grenze := geckoBlobR + geckoBallR
	if d > grenze {
		return false
	}
	if g.TrefferCooldown[sitz] > 0 {
		return false
	}
	if g.Beruehrungen[sitz] >= 3 {
		geckoPunkt(g, 1-sitz)
		return true
	}

	seite := 1.0
	if sitz == 1 {
		seite = -1
	}
	if d < 0.001 {
		dx, dy = seite, -1
		d = math.Hypot(dx, dy)
	}
	nx, ny := dx/d, dy/d
	// Den Ball am Kontaktpunkt heraussetzen, damit er nicht im Spieler klebt.
	g.BallX = cx + nx*(grenze+1)
	g.BallY = cy + ny*(grenze+1)
	// Nicht über das Netz hinaussetzen: Ein Treffer aus der Nähe soll den Ball
	// auf der eigenen Seite lösen, nicht direkt auf die andere Seite teleportieren.
	if sitz == 0 && g.BallX > geckoNetzX-geckoBallR-2 {
		g.BallX = geckoNetzX - geckoBallR - 2
	} else if sitz == 1 && g.BallX < geckoNetzX+geckoBallR+2 {
		g.BallX = geckoNetzX + geckoBallR + 2
	}
	g.BallX = geckoClamp(g.BallX, geckoWandLinks+geckoBallR, geckoWandRechts-geckoBallR)

	// Reflexion am Kreis: Einfallswinkel gleich Ausfallswinkel.
	tempoVor := math.Hypot(g.BallVX, g.BallVY)
	vn := g.BallVX*nx + g.BallVY*ny
	rvx := g.BallVX - 2*vn*nx
	rvy := g.BallVY - 2*vn*ny
	// Vorwärtsanteil sichern, sonst fällt der Ball nach einem Kopftreffer
	// wieder auf die eigene Seite.
	vor := rvx * seite
	mindest := geckoTrefferVor + math.Abs(p.VX)*geckoTrefferLauf
	if vor < mindest {
		rvx += seite * (mindest - vor)
	}
	// Oben getroffen steigt der Ball steiler als seitlich getroffen.
	hoehe := geckoClamp((cy-ky)/grenze, 0, 1)
	if lim := -geckoTrefferAuf - geckoTrefferAufHoehe*hoehe; rvy > lim {
		rvy = lim
	}
	if p.VY < 0 {
		rvy -= geckoTrefferSprungAuf
		rvx += seite * geckoTrefferSprungVor
	}
	// Wiederholte Treffer dürfen den Ball nicht abbremsen: Das Ausgangstempo
	// bleibt mindestens so hoch wie das Eintrefftempo. Die Richtung kommt
	// weiterhin aus Kontaktpunkt und Spielerbewegung.
	tempo := math.Hypot(rvx, rvy)
	if tempo > 0.001 && tempo < tempoVor {
		f := tempoVor / tempo
		rvx *= f
		rvy *= f
	}
	g.BallVX, g.BallVY = rvx, rvy
	geckoBallBegrenzen(g)

	g.Beruehrungen[sitz]++
	g.Rallye++
	g.LetzterTreffer = sitz
	g.SeitAufschlag = 0
	g.TrefferCooldown[sitz] = geckoTrefferPause
	g.Note = p.Name + " trifft – " + strconv.Itoa(g.Beruehrungen[sitz]) + ". Ballkontakt."
	return true
}

func geckoBallSchritt(g *GeckoVolleyGame, dt float64) {
	altX := g.BallX

	g.BallVX *= 0.9995
	g.BallVY = g.BallVY*0.9995 + geckoBallFall*dt
	geckoBallBegrenzen(g)
	g.BallX += g.BallVX * dt
	g.BallY += g.BallVY * dt

	// Decke und Seitenwände.
	if g.BallX-geckoBallR < geckoWandLinks {
		g.BallX = geckoWandLinks + geckoBallR
		g.BallVX = math.Abs(g.BallVX) * 0.72
	}
	if g.BallX+geckoBallR > geckoWandRechts {
		g.BallX = geckoWandRechts - geckoBallR
		g.BallVX = -math.Abs(g.BallVX) * 0.72
	}
	if g.BallY-geckoBallR < geckoDecke {
		g.BallY = geckoDecke + geckoBallR
		g.BallVY = math.Abs(g.BallVY) * 0.72
	}

	geckoNetzKollision(g)

	// Eine neue Seite hat wieder drei Ballkontakte.
	if (altX < geckoNetzX && g.BallX >= geckoNetzX) ||
		(altX > geckoNetzX && g.BallX <= geckoNetzX) {
		g.Beruehrungen = [2]int{}
	}

	for i := range g.Spieler {
		if geckoSpielerTreffer(g, i) {
			if g.Status != "spiel" {
				return
			}
		}
	}

	if g.BallY+geckoBallR >= geckoBoden {
		g.BallY = geckoBoden - geckoBallR
		wer := 0
		if g.BallX < geckoNetzX {
			wer = 1
		}
		geckoPunkt(g, wer)
		return
	}

	g.SeitAufschlag += dt
	if g.SeitAufschlag > geckoMaxRallye {
		wer := 1 - g.Aufschlag
		if g.LetzterTreffer >= 0 {
			wer = 1 - g.LetzterTreffer
		}
		geckoPunkt(g, wer)
	}
}

func geckoSchritt(g *GeckoVolleyGame, dt float64) {
	if g == nil || g.Status != "spiel" {
		return
	}
	for i := range g.Spieler {
		if g.TrefferCooldown[i] > 0 {
			g.TrefferCooldown[i] -= dt
			if g.TrefferCooldown[i] < 0 {
				g.TrefferCooldown[i] = 0
			}
		}
		geckoSpielerSchritt(&g.Spieler[i], i, dt)
	}
	if g.AufschlagWartet {
		// Der Ball bleibt über dem Aufschläger, bis dieser tatsächlich springt.
		// Kein Zeitgeber löst den Aufschlag aus.
		if g.Aufschlag >= 0 && g.Aufschlag < len(g.Spieler) {
			p := g.Spieler[g.Aufschlag]
			seite := 1.0
			if g.Aufschlag == 1 {
				seite = -1
			}
			g.BallX = p.X + seite*45
			g.BallY = p.Y - geckoSpielerRY - 18
		}
		g.BallVX = 0
		g.BallVY = 0
		g.Pause = geckoServePause
		return
	}
	geckoBallSchritt(g, dt)
}

// geckoWeiter rechnet die Partie bis jetzt nach. Ohne Abfrage steht sie still;
// das ist gewollt, weil niemand zusieht.
func geckoWeiter(g *GeckoVolleyGame) {
	if g == nil || g.Status != "spiel" {
		return
	}
	jetzt := time.Now()
	dt := jetzt.Sub(g.Zuletzt).Seconds()
	if dt < 0 || math.IsNaN(dt) {
		dt = 0
	}
	if dt > geckoMaxVorsprung {
		dt = geckoMaxVorsprung
	}
	g.Zuletzt = jetzt
	g.Rest += dt
	schritte := 0
	for g.Rest >= geckoTakt && schritte < 24 {
		g.Rest -= geckoTakt
		geckoSchritt(g, geckoTakt)
		schritte++
		if g.Status != "spiel" {
			g.Rest = 0
			return
		}
	}
}

// ---------------------------------------------------------------- Sicht

func geckoAnsicht(g *GeckoVolleyGame, id string) *GeckoVolleyAnsicht {
	if g == nil {
		return nil
	}
	a := &GeckoVolleyAnsicht{
		ID:           g.ID,
		HostID:       g.HostID,
		Status:       g.Status,
		Ziel:         g.Ziel,
		Punkte:       []int{g.Punkte[0], g.Punkte[1]},
		Ball:         GeckoVolleyBall{X: g.BallX, Y: g.BallY, VX: g.BallVX, VY: g.BallVY},
		Du:           geckoSitz(g, id),
		Aufschlag:    g.Aufschlag,
		Beruehrungen: []int{g.Beruehrungen[0], g.Beruehrungen[1]},
		Rallye:       g.Rallye,
		Runde:        g.Runde,
		Pause:        g.Pause,
		Sieger:       g.Sieger,
		SiegerSitz:   g.SiegerSitz,
		Meldung:      g.Meldung,
		Note:         g.Note,
		Tick:         time.Now().UnixMilli(),
	}
	for i, p := range g.Spieler {
		a.Spieler = append(a.Spieler, GeckoVolleySpielerSicht{
			ID: p.ID, Name: p.Name, X: p.X, Y: p.Y,
			VX: p.VX, VY: p.VY, AmBoden: p.AmBoden, Punkte: g.Punkte[i],
		})
	}
	return a
}

// ---------------------------------------------------------------- Endpunkt

func geckoVolleyHandler(w http.ResponseWriter, r *http.Request) {
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	if code == "" {
		http.Error(w, "Spielraum-Code fehlt", http.StatusBadRequest)
		return
	}

	if r.Method == http.MethodGet {
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		mu.Lock()
		room := rooms[code]
		if room == nil {
			mu.Unlock()
			http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
			return
		}
		if _, ok := room.Players[id]; !ok {
			mu.Unlock()
			http.Error(w, "Bitte zuerst dem Spielraum beitreten.", http.StatusForbidden)
			return
		}
		geckoWeiter(room.GeckoVolley)
		game := geckoAnsicht(room.GeckoVolley, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID     string  `json:"id"`
		X      float64 `json:"x"`
		Sprung bool    `json:"sprung"`
		Ziel   int     `json:"ziel"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil && err != io.EOF {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	input.ID = kennung(r)
	action := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("action")))

	mu.Lock()
	room := rooms[code]
	if room == nil {
		mu.Unlock()
		http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
		return
	}
	room.cleanPlayers()
	player, ok := room.Players[input.ID]
	if !ok {
		mu.Unlock()
		http.Error(w, "Bitte erneut dem Spielraum beitreten.", http.StatusForbidden)
		return
	}
	zeit := uhrzeit(time.Now())

	switch action {
	case "create":
		if room.GeckoVolley != nil && room.GeckoVolley.Status != "ende" {
			mu.Unlock()
			http.Error(w, "Es läuft schon eine Partie Gecko Volley.", http.StatusConflict)
			return
		}
		ziel := input.Ziel
		if ziel == 0 {
			ziel = geckoZielStandard
		}
		if ziel != 10 && ziel != 15 && ziel != 21 {
			mu.Unlock()
			http.Error(w, "Das Spielziel muss 10, 15 oder 21 sein.", http.StatusBadRequest)
			return
		}
		g := geckoNeu(randomCode(), input.ID, []GeckoVolleySpieler{
			geckoNeuerSpieler(input.ID, player.Name, 0),
		})
		g.Ziel = ziel
		room.GeckoVolley = g
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "eröffnet eine Partie Gecko Volley – mitspielen über die Spielkarte.",
			Time:     zeit,
			SenderID: input.ID,
		})

	case "join":
		g := room.GeckoVolley
		if g == nil || g.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet kein Tisch auf Mitspieler.", http.StatusConflict)
			return
		}
		if geckoSitz(g, input.ID) >= 0 {
			break
		}
		if len(g.Spieler) >= geckoMaxSpieler {
			mu.Unlock()
			http.Error(w, "Gecko Volley ist ein Duell – der Tisch ist voll.", http.StatusConflict)
			return
		}
		g.Spieler = append(g.Spieler, geckoNeuerSpieler(input.ID, player.Name, len(g.Spieler)))
		g.Note = player.Name + " sitzt mit am Tisch. Der Gastgeber startet."

	case "start":
		g := room.GeckoVolley
		if g == nil || g.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet keine Partie auf den Start.", http.StatusConflict)
			return
		}
		if len(g.Spieler) < geckoMaxSpieler {
			mu.Unlock()
			http.Error(w, "Gecko Volley braucht zwei Spieler.", http.StatusConflict)
			return
		}
		if g.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		geckoStart(g)

	case "input":
		g := room.GeckoVolley
		if g == nil || g.Status != "spiel" {
			mu.Unlock()
			http.Error(w, "Es läuft keine Partie Gecko Volley.", http.StatusConflict)
			return
		}
		sitz := geckoSitz(g, input.ID)
		if sitz < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if !geckoEingabe(g, sitz, input.X, input.Sprung) {
			mu.Unlock()
			http.Error(w, "Die Eingabe ist gerade nicht möglich.", http.StatusConflict)
			return
		}
		geckoWeiter(g)

	case "reset":
		g := room.GeckoVolley
		if g == nil || g.Status != "ende" {
			mu.Unlock()
			http.Error(w, "Eine neue Partie geht erst nach dem Ende.", http.StatusConflict)
			return
		}
		if geckoSitz(g, input.ID) < 0 {
			mu.Unlock()
			http.Error(w, "Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		frisch := geckoNeu(g.ID, g.HostID, nil)
		frisch.Ziel = g.Ziel
		frisch.Note = "Neue Partie – der Gastgeber startet."
		for i, p := range g.Spieler {
			np := geckoNeuerSpieler(p.ID, p.Name, i)
			frisch.Spieler = append(frisch.Spieler, np)
		}
		room.GeckoVolley = frisch
		g = frisch

	default:
		mu.Unlock()
		http.Error(w, "Unbekannte Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	geckoWeiter(room.GeckoVolley)
	result := geckoAnsicht(room.GeckoVolley, input.ID)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

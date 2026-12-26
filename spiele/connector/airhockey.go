package main

// Airhockey im Connector: Der Server führt Tisch, Puck, Schläger und
// Punktestand selbst. Die Geräte schicken nur die Zielposition ihres
// Schlägers und holen den Stand ab (Echtzeitkanal 60/30 Hz, sonst HTTP).
// So sehen Host und Gast denselben Puck, dieselben Schläger und denselben
// Spielstand.
//
// Feld in Draufsicht: 1000 × 640, Spieler 0 (Host) links, Spieler 1 (Gast)
// rechts. Jeder Schläger bleibt in seiner Hälfte und überschreitet die
// Mittellinie nie.

import (
	"encoding/json"
	"fmt"
	"io"
	"math"
	"math/rand"
	"net/http"
	"strings"
	"time"
)

const (
	ahBreite          = 1000.0
	ahHoehe           = 640.0
	ahRand            = 34.0
	ahPuckR           = 16.0
	ahSchlaegerR      = 44.0
	ahTorBreite       = 190.0
	ahPfostenR        = 8.0
	ahZielStandard    = 7
	ahMaxSpieler      = 2
	ahPauseTor        = 1.15
	ahPauseAufschlag  = 0.85
	ahStartPause      = 1.0
	ahAufschlagTempo  = 330.0
	ahAufschlagWinkel = 0.42
	ahTempoMax        = 1500.0
	ahTrennPusher     = 70.0
	ahWandMin         = 60.0
	ahWandE           = 0.94
	ahSchlaegerE      = 0.9
	ahReibung         = 0.02
	ahSchlaegerTempo  = 1400.0
	ahMaxVorsprung    = 2.0
	ahSchrittMaxPx    = 3.0
	ahMaxSub          = 48
	ahMaxBodyBytes    = 64 << 10
)

type AirHockeySpieler struct {
	ID    string  `json:"id"`
	Name  string  `json:"name"`
	Rolle string  `json:"rolle"` // host, guest
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	// ZielX/ZielY ist die zuletzt gemeldete Wunschposition des Geräts.
	ZielX float64 `json:"-"`
	ZielY float64 `json:"-"`
}

type AirHockeyGame struct {
	ID            string
	Status        string // invited, spiel, ende
	HostID        string
	GuestID       string
	Spieler       []AirHockeySpieler
	PuckX         float64
	PuckY         float64
	PuckVX        float64
	PuckVY        float64
	Punkte        [2]int
	Ziel          int
	Phase         string // aufschlag, spiel, tor, ende
	Pause         float64
	AufschlagZiel int // Spieler, zu dem der nächste Aufschlag geht (0 links, 1 rechts)
	LetzterTaeter int // wer das letzte Tor erzielte (-1 = keins)
	Sieger        string
	SiegerSitz    int
	Meldung       string
	Rev           int64
	Zuletzt       time.Time
}

type AirHockeyPuck struct {
	X  float64 `json:"x"`
	Y  float64 `json:"y"`
	VX float64 `json:"vx"`
	VY float64 `json:"vy"`
}

type AirHockeySpielerSicht struct {
	ID     string  `json:"id"`
	Name   string  `json:"name"`
	Rolle  string  `json:"rolle"`
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Punkte int     `json:"punkte"`
}

type AirHockeyAnsicht struct {
	ID            string                  `json:"id"`
	Status        string                  `json:"status"`
	Phase         string                  `json:"phase"`
	Ziel          int                     `json:"ziel"`
	Puck          AirHockeyPuck           `json:"puck"`
	Spieler       []AirHockeySpielerSicht `json:"spieler"`
	Punkte        []int                   `json:"punkte"`
	Pause         float64                 `json:"pause"`
	LetzterTaeter int                     `json:"letzterTaeter"`
	Sieger        string                  `json:"sieger"`
	SiegerName    string                  `json:"siegerName"`
	SiegerSitz    int                     `json:"siegerSitz"`
	Meldung       string                  `json:"meldung"`
	Du            string                  `json:"du"`
	HostID        string                  `json:"hostId"`
	GuestID       string                  `json:"guestId,omitempty"`
	Rev           int64                   `json:"rev"`
	Tick          int64                   `json:"tick"`
}

type airhockeyEingabe struct {
	ID   string  `json:"id"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
	Ziel int     `json:"ziel"`
}

func ahZielGueltig(z int) bool { return z == 3 || z == 5 || z == 7 || z == 10 }

func ahMitteX() float64 { return ahBreite / 2 }
func ahMitteY() float64 { return ahHoehe / 2 }

func ahRunden(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*10) / 10
}

func ahRunden2(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*100) / 100
}

// ahStartX ist die Heimposition eines Schlägers.
func ahStartX(sitz int) float64 {
	if sitz == 0 {
		return ahRand + ahSchlaegerR + 120
	}
	return ahBreite - ahRand - ahSchlaegerR - 120
}

// ahClampPusher hält einen Schläger in seiner eigenen Hälfte: Der ganze
// Schläger bleibt zwischen Bande und Mittellinie.
func ahClampPusher(sitz int, x, y float64) (float64, float64) {
	minY := ahRand + ahSchlaegerR
	maxY := ahHoehe - ahRand - ahSchlaegerR
	if math.IsNaN(x) || math.IsInf(x, 0) {
		x = ahStartX(sitz)
	}
	if math.IsNaN(y) || math.IsInf(y, 0) {
		y = ahMitteY()
	}
	var minX, maxX float64
	if sitz == 0 {
		minX = ahRand + ahSchlaegerR
		maxX = ahMitteX() - ahSchlaegerR
	} else {
		minX = ahMitteX() + ahSchlaegerR
		maxX = ahBreite - ahRand - ahSchlaegerR
	}
	if x < minX {
		x = minX
	}
	if x > maxX {
		x = maxX
	}
	if y < minY {
		y = minY
	}
	if y > maxY {
		y = maxY
	}
	return x, y
}

func ahNeuerSpieler(id, name string, sitz int) AirHockeySpieler {
	rolle := "host"
	if sitz == 1 {
		rolle = "guest"
	}
	x, y := ahClampPusher(sitz, ahStartX(sitz), ahMitteY())
	return AirHockeySpieler{ID: id, Name: name, Rolle: rolle, X: x, Y: y, ZielX: x, ZielY: y}
}

func ahSitz(g *AirHockeyGame, id string) int {
	if g == nil {
		return -1
	}
	for i, p := range g.Spieler {
		if p.ID == id {
			return i
		}
	}
	return -1
}

func ahIDs(g *AirHockeyGame) []string {
	if g == nil {
		return nil
	}
	ids := make([]string, 0, len(g.Spieler))
	for _, p := range g.Spieler {
		ids = append(ids, p.ID)
	}
	return ids
}

func ahPusherHeim(g *AirHockeyGame) {
	for i := range g.Spieler {
		x, y := ahClampPusher(i, ahStartX(i), ahMitteY())
		g.Spieler[i].X, g.Spieler[i].Y = x, y
		g.Spieler[i].ZielX, g.Spieler[i].ZielY = x, y
	}
}

func ahPuckMitte(g *AirHockeyGame) {
	g.PuckX = ahMitteX()
	g.PuckY = ahMitteY()
	g.PuckVX = 0
	g.PuckVY = 0
}

func ahNeu(ID, hostID, hostName string) *AirHockeyGame {
	g := &AirHockeyGame{
		ID: ID, Status: "invited", HostID: hostID,
		Ziel: ahZielStandard, Phase: "aufschlag", AufschlagZiel: 0,
		LetzterTaeter: -1, SiegerSitz: -1, Rev: 1, Zuletzt: time.Now(),
	}
	g.Spieler = []AirHockeySpieler{ahNeuerSpieler(hostID, hostName, 0)}
	ahPuckMitte(g)
	return g
}

// ahStart beginnt die Partie: Punktestand auf null, Aufschlag nach kurzer Pause.
func ahStart(g *AirHockeyGame) {
	if g == nil {
		return
	}
	g.Status = "spiel"
	g.Punkte = [2]int{}
	g.Phase = "aufschlag"
	g.Pause = ahStartPause
	g.AufschlagZiel = 0
	g.LetzterTaeter = -1
	g.Sieger, g.SiegerSitz, g.Meldung = "", -1, ""
	ahPusherHeim(g)
	ahPuckMitte(g)
	g.Rev++
	g.Zuletzt = time.Now()
}

// ahRevanche startet dieselbe Tischrunde neu (gleiche Spieler, gleiches Ziel).
func ahRevanche(g *AirHockeyGame, ziel int) {
	if g == nil {
		return
	}
	if ahZielGueltig(ziel) {
		g.Ziel = ziel
	}
	g.Status = "spiel"
	g.Punkte = [2]int{}
	g.Phase = "aufschlag"
	g.Pause = ahStartPause
	g.AufschlagZiel = 0
	g.LetzterTaeter = -1
	g.Sieger, g.SiegerSitz, g.Meldung = "", -1, ""
	ahPusherHeim(g)
	ahPuckMitte(g)
	g.Rev++
	g.Zuletzt = time.Now()
}

// ahBeginneAufschlag räumt den Tisch nach einem Tor: Puck in die Mitte,
// Schläger nach Hause, kurze Pause.
func ahBeginneAufschlag(g *AirHockeyGame) {
	g.Phase = "aufschlag"
	g.Pause = ahPauseAufschlag
	ahPusherHeim(g)
	ahPuckMitte(g)
	g.Rev++
}

// ahAufschlag spielt den Puck zum Spieler ein, der das letzte Tor kassiert hat.
func ahAufschlag(g *AirHockeyGame) {
	dir := -1.0 // zum linken Spieler (Sitz 0)
	if g.AufschlagZiel == 1 {
		dir = 1.0
	}
	winkel := (rand.Float64()*2 - 1) * ahAufschlagWinkel
	ahPuckMitte(g)
	g.PuckVX = dir * math.Cos(winkel) * ahAufschlagTempo
	g.PuckVY = math.Sin(winkel) * ahAufschlagTempo
	g.Phase = "spiel"
	g.Pause = 0
	g.Rev++
}

// ahTor zählt ein Tor für wer (0 = links, 1 = rechts) und setzt Torpause
// oder Spielende.
func ahTor(g *AirHockeyGame, wer int) {
	if wer != 0 && wer != 1 {
		return
	}
	g.Punkte[wer]++
	g.LetzterTaeter = wer
	g.PuckVX, g.PuckVY = 0, 0
	// Puck liegt sichtbar in der Torluke.
	g.PuckY = math.Max(ahMitteY()-ahTorBreite/2+ahPuckR, math.Min(ahMitteY()+ahTorBreite/2-ahPuckR, g.PuckY))
	if wer == 0 {
		g.PuckX = ahBreite - ahRand + 8
	} else {
		g.PuckX = ahRand - 8
	}
	name := "Spieler"
	if wer < len(g.Spieler) && g.Spieler[wer].Name != "" {
		name = g.Spieler[wer].Name
	}
	g.AufschlagZiel = 1 - wer
	if g.Punkte[wer] >= g.Ziel {
		gegner := 1 - wer
		g.Status = "ende"
		g.Phase = "ende"
		g.Pause = 0
		g.Sieger = name
		g.SiegerSitz = wer
		g.Meldung = fmt.Sprintf("%s gewinnt %d : %d.", name, g.Punkte[wer], g.Punkte[gegner])
		g.Rev++
		return
	}
	g.Phase = "tor"
	g.Pause = ahPauseTor
	g.Meldung = fmt.Sprintf("Tor für %s – %d : %d.", name, g.Punkte[0], g.Punkte[1])
	g.Rev++
}

// ahPusherStoss löst die Kollision Puck/Schläger auf. Der Schläger ist schwer
// und bewegt sich mit (pvx, pvy); der Puck wird aus dem Schläger geschoben,
// am Schläger reflektiert und bekommt einen Teil von dessen Tempo mit.
func ahPusherStoss(g *AirHockeyGame, px, py, pvx, pvy float64) bool {
	rs := ahPuckR + ahSchlaegerR
	dx := g.PuckX - px
	dy := g.PuckY - py
	d2 := dx*dx + dy*dy
	if d2 >= rs*rs {
		return false
	}
	d := math.Sqrt(d2)
	nx, ny := 1.0, 0.0
	if d > 0.0001 {
		nx, ny = dx/d, dy/d
	}
	g.PuckX = px + nx*(rs+0.05)
	g.PuckY = py + ny*(rs+0.05)
	rvx := g.PuckVX - pvx
	rvy := g.PuckVY - pvy
	vn := rvx*nx + rvy*ny
	if vn < 0 {
		rvx -= (1 + ahSchlaegerE) * vn * nx
		rvy -= (1 + ahSchlaegerE) * vn * ny
		g.PuckVX = rvx + pvx*0.55
		g.PuckVY = rvy + pvy*0.55
	}
	// Mindest-Trenntempo, damit der Puck nicht am Schläger kleben bleibt.
	vn2 := g.PuckVX*nx + g.PuckVY*ny
	if vn2 < ahTrennPusher {
		g.PuckVX += nx * (ahTrennPusher - vn2)
		g.PuckVY += ny * (ahTrennPusher - vn2)
	}
	sp := math.Hypot(g.PuckVX, g.PuckVY)
	if sp > ahTempoMax {
		g.PuckVX *= ahTempoMax / sp
		g.PuckVY *= ahTempoMax / sp
	}
	return true
}

// ahPfostenStoss reflektiert den Puck an einem Torpfosten (statischer Kreis).
func ahPfostenStoss(g *AirHockeyGame, px, py float64) bool {
	rs := ahPuckR + ahPfostenR
	dx := g.PuckX - px
	dy := g.PuckY - py
	d2 := dx*dx + dy*dy
	if d2 >= rs*rs {
		return false
	}
	d := math.Sqrt(d2)
	nx, ny := 1.0, 0.0
	if d > 0.0001 {
		nx, ny = dx/d, dy/d
	}
	g.PuckX = px + nx*(rs+0.05)
	g.PuckY = py + ny*(rs+0.05)
	vn := g.PuckVX*nx + g.PuckVY*ny
	if vn < 0 {
		g.PuckVX -= 1.9 * vn * nx
		g.PuckVY -= 1.9 * vn * ny
	}
	vn2 := g.PuckVX*nx + g.PuckVY*ny
	if vn2 < ahWandMin {
		g.PuckVX += nx * (ahWandMin - vn2)
		g.PuckVY += ny * (ahWandMin - vn2)
	}
	sp := math.Hypot(g.PuckVX, g.PuckVY)
	if sp > ahTempoMax {
		g.PuckVX *= ahTempoMax / sp
		g.PuckVY *= ahTempoMax / sp
	}
	return true
}

// ahWandUndTor prüft Bande, Pfosten und Tore. Es liefert true, wenn ein Tor
// gefallen ist (die Partie geht dann in die Torpause oder ist beendet).
func ahWandUndTor(g *AirHockeyGame) bool {
	mitteY := ahMitteY()
	torOben := mitteY - ahTorBreite/2
	torUnten := mitteY + ahTorBreite/2
	imMund := g.PuckY > torOben && g.PuckY < torUnten

	// Tore: Puck über die Torlinie im Torraum.
	if g.PuckX <= ahRand && imMund && g.PuckX < ahRand-8 {
		ahTor(g, 1)
		return true
	}
	if g.PuckX >= ahBreite-ahRand && imMund && g.PuckX > ahBreite-ahRand+8 {
		ahTor(g, 0)
		return true
	}

	// Torpfosten (nur an den Rändern des Torraums).
	ahPfostenStoss(g, ahRand, torOben)
	ahPfostenStoss(g, ahRand, torUnten)
	ahPfostenStoss(g, ahBreite-ahRand, torOben)
	ahPfostenStoss(g, ahBreite-ahRand, torUnten)

	// Obere und untere Bande.
	if g.PuckY-ahPuckR < ahRand {
		g.PuckY = ahRand + ahPuckR
		if g.PuckVY < 0 {
			g.PuckVY = -g.PuckVY * ahWandE
		}
		if g.PuckVY < ahWandMin {
			g.PuckVY = ahWandMin
		}
	}
	if g.PuckY+ahPuckR > ahHoehe-ahRand {
		g.PuckY = ahHoehe - ahRand - ahPuckR
		if g.PuckVY > 0 {
			g.PuckVY = -g.PuckVY * ahWandE
		}
		if g.PuckVY > -ahWandMin {
			g.PuckVY = -ahWandMin
		}
	}

	// Linke Bande (im Torraum offen).
	if !imMund && g.PuckX-ahPuckR < ahRand {
		g.PuckX = ahRand + ahPuckR
		if g.PuckVX < 0 {
			g.PuckVX = -g.PuckVX * ahWandE
		}
		if g.PuckVX < ahWandMin {
			g.PuckVX = ahWandMin
		}
	}
	// Rechte Bande (im Torraum offen).
	if !imMund && g.PuckX+ahPuckR > ahBreite-ahRand {
		g.PuckX = ahBreite - ahRand - ahPuckR
		if g.PuckVX > 0 {
			g.PuckVX = -g.PuckVX * ahWandE
		}
		if g.PuckVX > -ahWandMin {
			g.PuckVX = -ahWandMin
		}
	}

	// Sicherheitsnetz: Der Puck verlässt den Tisch nie.
	if g.PuckX < ahRand-12 {
		g.PuckX = ahRand - 12
	}
	if g.PuckX > ahBreite-ahRand+12 {
		g.PuckX = ahBreite - ahRand + 12
	}
	if g.PuckY < ahRand+ahPuckR*0.5 {
		g.PuckY = ahRand + ahPuckR*0.5
	}
	if g.PuckY > ahHoehe-ahRand-ahPuckR*0.5 {
		g.PuckY = ahHoehe - ahRand - ahPuckR*0.5
	}
	return false
}

// ahSchritt rechnet die Partie um dt Sekunden weiter.
func ahSchritt(g *AirHockeyGame, dt float64) {
	if g == nil || g.Status != "spiel" || len(g.Spieler) < 2 || dt <= 0 {
		return
	}
	if dt > ahMaxVorsprung {
		dt = ahMaxVorsprung
	}
	var alt, neu [2][2]float64
	for i := 0; i < 2; i++ {
		alt[i] = [2]float64{g.Spieler[i].X, g.Spieler[i].Y}
		nx, ny := ahClampPusher(i, g.Spieler[i].ZielX, g.Spieler[i].ZielY)
		neu[i] = [2]float64{nx, ny}
	}
	setzePusher := func() {
		for i := 0; i < 2; i++ {
			g.Spieler[i].X, g.Spieler[i].Y = neu[i][0], neu[i][1]
		}
	}

	// Pausierende Phasen: Schläger folgen ihrem Ziel, Puck ruht.
	if g.Phase == "tor" || g.Phase == "aufschlag" || g.Phase == "ende" {
		setzePusher()
		g.Pause -= dt
		if g.Phase == "tor" && g.Pause <= 0 {
			ahBeginneAufschlag(g)
		} else if g.Phase == "aufschlag" && g.Pause <= 0 {
			ahAufschlag(g)
		}
		return
	}
	if g.Phase != "spiel" {
		setzePusher()
		return
	}

	var pv [2][2]float64
	maxMove := math.Hypot(g.PuckVX, g.PuckVY) * dt
	for i := 0; i < 2; i++ {
		vx := (neu[i][0] - alt[i][0]) / dt
		vy := (neu[i][1] - alt[i][1]) / dt
		sp := math.Hypot(vx, vy)
		if sp > ahSchlaegerTempo {
			vx *= ahSchlaegerTempo / sp
			vy *= ahSchlaegerTempo / sp
		}
		pv[i] = [2]float64{vx, vy}
		if d := math.Hypot(neu[i][0]-alt[i][0], neu[i][1]-alt[i][1]); d > maxMove {
			maxMove = d
		}
	}

	n := int(math.Ceil(maxMove / ahSchrittMaxPx))
	if n < 1 {
		n = 1
	}
	if n > ahMaxSub {
		n = ahMaxSub
	}
	h := dt / float64(n)
	damp := math.Exp(-ahReibung * h)

	for s := 1; s <= n; s++ {
		f := float64(s) / float64(n)
		var pos [2][2]float64
		for i := 0; i < 2; i++ {
			pos[i] = [2]float64{alt[i][0] + (neu[i][0]-alt[i][0])*f, alt[i][1] + (neu[i][1]-alt[i][1])*f}
		}
		// Puck bewegen, dann Stöße auflösen.
		g.PuckX += g.PuckVX * h
		g.PuckY += g.PuckVY * h
		for iter := 0; iter < 2; iter++ {
			for i := 0; i < 2; i++ {
				ahPusherStoss(g, pos[i][0], pos[i][1], pv[i][0], pv[i][1])
			}
		}
		g.PuckVX *= damp
		g.PuckVY *= damp
		if sp := math.Hypot(g.PuckVX, g.PuckVY); sp > ahTempoMax {
			g.PuckVX *= ahTempoMax / sp
			g.PuckVY *= ahTempoMax / sp
		}
		if ahWandUndTor(g) {
			setzePusher()
			return
		}
	}
	setzePusher()
}

// ahWeiter lässt die Partie bis jetzt laufen.
func ahWeiter(g *AirHockeyGame) {
	if g == nil || g.Status != "spiel" {
		return
	}
	jetzt := time.Now()
	dt := jetzt.Sub(g.Zuletzt).Seconds()
	g.Zuletzt = jetzt
	if dt < 0 {
		dt = 0
	}
	if dt > ahMaxVorsprung {
		dt = ahMaxVorsprung
	}
	ahSchritt(g, dt)
}

// ahAnsicht baut die Sicht für ein Gerät. id bestimmt "du" (host/guest).
func ahAnsicht(g *AirHockeyGame, id string) *AirHockeyAnsicht {
	if g == nil {
		return nil
	}
	a := &AirHockeyAnsicht{
		ID: g.ID, Status: g.Status, Phase: g.Phase, Ziel: g.Ziel,
		Puck: AirHockeyPuck{
			X: ahRunden(g.PuckX), Y: ahRunden(g.PuckY),
			VX: ahRunden(g.PuckVX), VY: ahRunden(g.PuckVY),
		},
		Punkte: []int{g.Punkte[0], g.Punkte[1]},
		Pause:  ahRunden2(g.Pause), LetzterTaeter: g.LetzterTaeter,
		Sieger: g.Sieger, SiegerSitz: g.SiegerSitz, Meldung: g.Meldung,
		HostID: g.HostID, GuestID: g.GuestID, Rev: g.Rev,
		Tick:    time.Now().UnixMilli(),
		Spieler: []AirHockeySpielerSicht{},
	}
	for i, p := range g.Spieler {
		a.Spieler = append(a.Spieler, AirHockeySpielerSicht{
			ID: p.ID, Name: p.Name, Rolle: p.Rolle,
			X: ahRunden(p.X), Y: ahRunden(p.Y), Punkte: g.Punkte[i],
		})
	}
	switch id {
	case g.HostID:
		a.Du = "host"
	case g.GuestID:
		if g.GuestID != "" {
			a.Du = "guest"
		}
	}
	return a
}

func ahDuRolle(g *AirHockeyGame, id string) string {
	if g == nil {
		return ""
	}
	if id == g.HostID {
		return "host"
	}
	if g.GuestID != "" && id == g.GuestID {
		return "guest"
	}
	return ""
}

// ahHandler: /api/airhockey?room=..&id=.. (GET Stand, POST Aktion).
func ahHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.AirHockey
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Airhockey.", http.StatusNotFound)
			return
		}
		ahWeiter(g)
		view := ahAnsicht(g, id)
		jetzt := time.Now().UnixMilli()
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": view, "du": view.Du, "jetzt": jetzt})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input airhockeyEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, ahMaxBodyBytes))
	if err := dec.Decode(&input); err != nil && err != io.EOF {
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
	fail := func(text string, status int) {
		mu.Unlock()
		http.Error(w, text, status)
	}
	jetzt := uhrzeit(time.Now())

	switch action {
	case "create":
		if room.AirHockey != nil && room.AirHockey.Status != "ende" {
			fail("Es läuft schon eine Partie Airhockey.", http.StatusConflict)
			return
		}
		ziel := input.Ziel
		if ziel == 0 {
			ziel = ahZielStandard
		}
		if !ahZielGueltig(ziel) {
			fail("Das Spielziel muss 3, 5, 7 oder 10 sein.", http.StatusBadRequest)
			return
		}
		g := ahNeu(randomCode(), input.ID, player.Name)
		g.Ziel = ziel
		room.AirHockey = g
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "eröffnet eine Partie Airhockey – mitspielen über die Spielkarte.",
			Time:     jetzt,
			SenderID: input.ID,
		})

	case "join":
		g := room.AirHockey
		if g == nil {
			fail("Es steht gerade kein Airhockey-Tisch offen.", http.StatusConflict)
			return
		}
		if sitz := ahSitz(g, input.ID); sitz >= 0 {
			g.Spieler[sitz].Name = player.Name
			g.Rev++
			break
		}
		if g.Status != "invited" {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if len(g.Spieler) >= ahMaxSpieler {
			fail("Airhockey ist ein Duell – der Tisch ist voll.", http.StatusConflict)
			return
		}
		g.Spieler = append(g.Spieler, ahNeuerSpieler(input.ID, player.Name, len(g.Spieler)))
		g.GuestID = input.ID
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.AirHockey
		if g == nil {
			fail("Es läuft gerade keine Partie Airhockey.", http.StatusNotFound)
			return
		}
		if g.Status == "spiel" && ahSitz(g, input.ID) >= 0 {
			break // schon gestartet (zweiter Aufruf beim automatischen Eintritt)
		}
		if g.Status != "invited" {
			fail("Es wartet keine Partie auf den Start.", http.StatusConflict)
			return
		}
		if len(g.Spieler) < ahMaxSpieler {
			fail("Airhockey braucht zwei Spieler.", http.StatusConflict)
			return
		}
		if g.HostID != input.ID {
			fail("Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		ahStart(g)

	case "schlaeger":
		g := room.AirHockey
		if g == nil || g.Status != "spiel" {
			fail("Es läuft keine Partie Airhockey.", http.StatusConflict)
			return
		}
		sitz := ahSitz(g, input.ID)
		if sitz < 0 {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if math.IsNaN(input.X) || math.IsInf(input.X, 0) || math.IsNaN(input.Y) || math.IsInf(input.Y, 0) {
			fail("Ungültige Position.", http.StatusBadRequest)
			return
		}
		x, y := ahClampPusher(sitz, input.X, input.Y)
		g.Spieler[sitz].ZielX, g.Spieler[sitz].ZielY = x, y
		ahWeiter(g)

	case "reset":
		g := room.AirHockey
		if g == nil {
			fail("Es läuft gerade keine Partie Airhockey.", http.StatusNotFound)
			return
		}
		if g.Status != "ende" {
			fail("Eine neue Partie geht erst nach dem Ende.", http.StatusConflict)
			return
		}
		if ahSitz(g, input.ID) < 0 {
			fail("Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		ahRevanche(g, input.Ziel)

	case "leave":
		g := room.AirHockey
		if g == nil {
			break
		}
		if ahSitz(g, input.ID) < 0 {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.AirHockey = nil

	default:
		fail("Unbekannte Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	ahWeiter(room.AirHockey)
	view := ahAnsicht(room.AirHockey, input.ID)
	du := ""
	if view != nil {
		du = view.Du
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": view, "du": du, "jetzt": time.Now().UnixMilli()})
}

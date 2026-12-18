package main

import (
	"encoding/base64"
	"encoding/json"
	"math"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

// Acia (Farben und Blöcke) für zwei Spieler über den Connector.
//
// Der Server führt das Feld, beide Fahrzeuge, Gegner, Blöcke, Punkte, Schild
// und Zeit. Die Geräte senden nur ihre gehaltene Richtung (dx/dy) und holen den
// Stand ab. Ohne Lebenszeichen einer Seite wird deren Richtung nach kurzer Zeit
// gelöscht, damit ein Fahrzeug bei einem Verbindungsabbruch nicht dauerhaft in
// der alten Richtung weiterfährt. Nach der Wiederverbindung liefert der Server
// denselben Stand an beide Geräte.

const (
	aciaSpalten   = 15
	aciaZeilen    = 12
	aciaKacheln   = aciaSpalten * aciaZeilen
	aciaTemp      = 6.25
	aciaBildzeit  = 1.0 / 50.0
	aciaZeitfaktor = 0.7
	aciaSimTakt   = 1.0 / 50.0
	aciaSchrittDt = aciaSimTakt * aciaZeitfaktor
	aciaPauseTreffer = 0.24
	aciaTrefferDauer = 60.0
	aciaMaxSpieler   = 2
	aciaEingabeFrist = 600 * time.Millisecond
	aciaMaxVorsprung = 0.6
)

type AciaSpieler struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type AciaShip struct {
	X, Y       float64
	DX, DY     int
	Farbe      int
	Tempo      float64
	Schutz     float64
	Blitz      float64
	BlitzFarbe int
	PortalSperre float64
	Pause      float64
	Rest       float64
	Treffer    float64
	TrefferRest float64
	Aus        bool
}

type AciaEnemy struct {
	X, Y  float64
	DX, DY float64
	Bild  int
	Farbe int
	Anim  []int
	Phase float64
	Haengt int
}

type AciaTile struct {
	ID        int
	Basis     int
	Farbe     int
	Farbe2    int
	Stufe     int
	Weg       bool
	Partner   int
	Paar      int
}

type AciaGame struct {
	ID       string        `json:"id"`
	HostID   string        `json:"hostId"`
	Status   string        `json:"status"` // invited, spiel, ende
	Spieler  []AciaSpieler `json:"spieler"`
	Level    int           `json:"-"`
	Zeit     float64       `json:"-"`
	ZeitMax  float64       `json:"-"`
	Punkte   [2]int        `json:"-"`
	Leben    [2]int        `json:"-"`
	Schild   [2]int        `json:"-"`
	Hunderter [2]int       `json:"-"`
	BlockGesamt int        `json:"-"`
	BlockWeg int           `json:"-"`
	AusgangOffen bool      `json:"-"`
	Schiffe  []AciaShip    `json:"-"`
	Gegner   []AciaEnemy   `json:"-"`
	Feld     []AciaTile    `json:"-"`
	Portale  []int         `json:"-"`
	Takt     int           `json:"-"`
	TickNo   int           `json:"-"`
	LevelWechsel bool      `json:"-"`
	HoldX    [2]int        `json:"-"`
	HoldY    [2]int        `json:"-"`
	LetzteEingabe [2]time.Time `json:"-"`
	Zuletzt  time.Time     `json:"-"`
	Akkum    float64       `json:"-"`
	Meldung  string        `json:"meldung"`
	Note     string        `json:"note"`
	Sieger   string        `json:"sieger,omitempty"`
	Grund    string        `json:"grund,omitempty"`
	Titel    string        `json:"titel,omitempty"`
}

type AciaSpielerSicht struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type AciaSchiffSicht struct {
	X          float64 `json:"x"`
	Y          float64 `json:"y"`
	DX         int     `json:"dx"`
	DY         int     `json:"dy"`
	Farbe      int     `json:"farbe"`
	Aus        bool    `json:"aus"`
	Blitz      float64 `json:"blitz"`
	BlitzFarbe int     `json:"blitzFarbe"`
	Schutz     float64 `json:"schutz"`
	Pause      float64 `json:"pause"`
	Treffer    float64 `json:"treffer"`
}

type AciaGegnerSicht struct {
	X     float64 `json:"x"`
	Y     float64 `json:"y"`
	Bild  int     `json:"bild"`
	Farbe int     `json:"farbe"`
	Anim  []int   `json:"anim"`
	Phase float64 `json:"phase"`
}

type AciaAnsicht struct {
	ID          string            `json:"id"`
	HostID      string            `json:"hostId"`
	Status      string            `json:"status"`
	Level       int               `json:"level"`   // 1-basiert für die Anzeige
	LevelNr     int               `json:"levelNr"` // 0-basiert für Felddaten
	Zeit        float64           `json:"zeit"`
	ZeitMax     float64           `json:"zeitMax"`
	Punkte      [2]int            `json:"punkte"`
	Leben       [2]int            `json:"leben"`
	Schild      [2]int            `json:"schild"`
	Bloecke     int               `json:"bloecke"`
	Gesamt      int               `json:"gesamt"`
	AusgangOffen bool             `json:"ausgangOffen"`
	Takt        int               `json:"takt"`
	Tick        int               `json:"tick"`
	Spieler     []AciaSpielerSicht `json:"spieler"`
	Du          int               `json:"du"`
	Schiffe     []AciaSchiffSicht `json:"schiffe"`
	Gegner      []AciaGegnerSicht `json:"gegner"`
	Felder      [][4]int          `json:"felder"` // [id, weg, stufe, farbe]
	Meldung     string            `json:"meldung"`
	Note        string            `json:"note"`
	Sieger      string            `json:"sieger,omitempty"`
	Grund       string            `json:"grund,omitempty"`
	Titel       string            `json:"titel,omitempty"`
}

// ---------------------------------------------------------------- Tabellen

var aciaIDTAB = [64][2]int{
	{0x40, 0x0F}, {0x44, 0x09}, {0x54, 0x0F}, {0x4C, 0x0F}, {0x50, 0x0F}, {0x48, 0x0F}, {0x5C, 0x0E}, {0x5C, 0x0A},
	{0x5C, 0x0D}, {0x58, 0x0A}, {0x58, 0x0A}, {0x58, 0x0E}, {0x58, 0x0E}, {0x58, 0x0A}, {0x58, 0x0D}, {0x60, 0x0F},
	{0x7C, 0x0F}, {0x64, 0x0C}, {0x64, 0x0B}, {0x96, 0x0B}, {0x96, 0x0C}, {0x96, 0x0A}, {0x96, 0x0D}, {0x96, 0x0E},
	{0x9A, 0x0B}, {0x9A, 0x0C}, {0x9A, 0x0A}, {0x9A, 0x0D}, {0x9A, 0x0E}, {0x60, 0x0E}, {0x60, 0x0A}, {0x60, 0x0D},
	{0x80, 0x09}, {0x84, 0x09}, {0x88, 0x09}, {0x8C, 0x09}, {0x9E, 0x0F}, {0x58, 0x09}, {0x58, 0x0F}, {0x00, 0x00},
	{0x00, 0x00}, {0x00, 0x00}, {0x00, 0x00}, {0x00, 0x00}, {0x6C, 0x0C}, {0x6C, 0x0B}, {0x68, 0x0F}, {0x7C, 0x00},
	{0x70, 0x09}, {0x72, 0x09}, {0x70, 0x09}, {0x70, 0x09}, {0x72, 0x09}, {0x71, 0x09}, {0x71, 0x09}, {0x71, 0x09},
	{0x71, 0x09}, {0x40, 0x09}, {0x72, 0x09}, {0x40, 0x09}, {0x40, 0x09}, {0x70, 0x09}, {0x41, 0x0F}, {0x45, 0x09},
}

var aciaZweitfarbe = map[int]int{0x09: 0x0E, 0x0A: 0x0D, 0x0B: 0x0D}

var aciaFestV [4]string = [4]string{
	"01 02 03 05 09 0A 0B 0C 0D 0E 0F 18 19 1A 1B 1C 25 26 32 34 37 38 39 3C 3D",
	"01 03 04 05 09 0A 0B 0C 0D 0E 0F 18 19 1A 1B 1C 25 26 31 34 35 36 37 38 3A",
	"01 02 03 04 09 0A 0B 0C 0D 0E 0F 18 19 1A 1B 1C 25 26 33 36 37 39 3A 3B 3D",
	"01 02 04 05 09 0A 0B 0C 0D 0E 0F 18 19 1A 1B 1C 25 26 30 31 32 33 34 3A 3D",
}
var aciaFestE [4]string = [4]string{
	"31 34 35 36 37 38 3A 02 03 05",
	"32 34 37 38 39 3C 3D 03 04 05",
	"30 31 32 33 34 3A 3D 02 03 04",
	"33 36 37 39 3A 3B 3D 02 04 05",
}

var aciaFest [64]int

func init() {
	for d := 0; d < 4; d++ {
		for _, feld := range []string{aciaFestV[d], aciaFestE[d]} {
			for _, teil := range strings.Fields(feld) {
				n, err := strconv.ParseInt(teil, 16, 32)
				if err == nil {
					aciaFest[int(n)&0x3F] |= 1 << d
				}
			}
		}
	}
}

func aciaRolleBas(id int) string {
	switch id {
	case 0x58, 0x59, 0x5A, 0x5B:
		return "block"
	case 0x5C, 0x96, 0x9A:
		return "wechsler"
	case 0x64, 0x6C:
		return "portal"
	case 0x7C:
		return "ausgang"
	case 0x44, 0x60, 0x70, 0x71, 0x48, 0x50, 0x72:
		return "wand"
	case 0x68:
		return "boden"
	}
	return "boden"
}

func aciaRolleVonID(id int) string {
	id &= 0x3F
	if id == 0x39 || id == 0x3B {
		return "wand"
	}
	if id == 0x1D {
		return "boden"
	}
	return aciaRolleBas(aciaIDTAB[id][0])
}

func aciaZelleAusID(id int) AciaTile {
	id &= 0x3F
	t := aciaIDTAB[id]
	z := AciaTile{ID: id, Basis: t[0], Farbe: t[1], Partner: -1}
	if zweit, ok := aciaZweitfarbe[id]; ok && aciaRolleVonID(id) == "block" {
		z.Farbe2 = zweit
		z.Stufe = 1
	}
	return z
}

func aciaSperrBit(dx, dy int) int {
	if dy < 0 {
		return 1
	}
	if dy > 0 {
		return 2
	}
	if dx < 0 {
		return 4
	}
	return 8
}

func aciaZelleSperrt(z AciaTile, dx, dy int) bool {
	id := z.ID & 0x3F
	return aciaFest[id]&aciaSperrBit(dx, dy) != 0
}

func aciaSkala(farbe int) string {
	switch farbe {
	case 10:
		return "R"
	case 13:
		return "G"
	case 14:
		return "B"
	case 12:
		return "Y"
	}
	return ""
}

// ---------------------------------------------------------------- Aufbau

func aciaSitz(g *AciaGame, id string) int {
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

func aciaIDs(g *AciaGame) []string {
	out := make([]string, 0, len(g.Spieler))
	for _, p := range g.Spieler {
		out = append(out, p.ID)
	}
	return out
}

func aciaNeu(ID, hostID string, spieler []AciaSpieler) *AciaGame {
	g := &AciaGame{
		ID:       ID,
		HostID:   hostID,
		Status:   "invited",
		Spieler:  spieler,
		Zuletzt:  time.Now(),
		Note:     "Tisch eröffnet – gesucht wird ein zweiter Spieler.",
	}
	g.Leben = [2]int{3, 3}
	g.Schild = [2]int{3, 3}
	aciaLevelLaden(g, 0)
	return g
}

func aciaReset(g *AciaGame) *AciaGame {
	spieler := make([]AciaSpieler, len(g.Spieler))
	copy(spieler, g.Spieler)
	frisch := aciaNeu(g.ID, g.HostID, spieler)
	frisch.Note = "Neue Partie – der Gastgeber startet."
	return frisch
}

func aciaStart(g *AciaGame) {
	g.Punkte = [2]int{}
	g.Leben = [2]int{3, 3}
	g.Schild = [2]int{3, 3}
	g.Hunderter = [2]int{}
	g.HoldX = [2]int{}
	g.HoldY = [2]int{}
	g.LetzteEingabe = [2]time.Time{}
	g.TickNo = 0
	g.Grund = ""
	g.Sieger = ""
	g.Meldung = ""
	g.Titel = ""
	aciaLevelLaden(g, 0)
	g.Status = "spiel"
	g.Note = "Los! Vier Richtungen – gedrückt halten fährt, loslassen stoppt."
	g.Zuletzt = time.Now()
	g.Akkum = 0
}

func aciaLevelLaden(g *AciaGame, nr int) {
	if nr < 0 {
		nr = 0
	}
	if nr >= len(aciaLevels) {
		nr = len(aciaLevels) - 1
	}
	def := aciaLevels[nr]
	g.Level = nr
	roh, err := base64.StdEncoding.DecodeString(def.IDs)
	if err != nil {
		roh = make([]byte, aciaKacheln)
	}
	g.Feld = make([]AciaTile, aciaKacheln)
	for i := 0; i < aciaKacheln; i++ {
		id := 0
		if i < len(roh) {
			id = int(roh[i]) & 0x3F
		}
		g.Feld[i] = aciaZelleAusID(id)
	}
	g.BlockGesamt = 0
	for i := range g.Feld {
		if aciaRolleVonID(g.Feld[i].ID) == "block" {
			g.BlockGesamt++
		}
	}
	g.BlockWeg = 0
	g.AusgangOffen = g.BlockGesamt == 0

	// Portale zu Paaren verbinden (diagonal gegenüberliegende Kacheln).
	g.Portale = g.Portale[:0]
	for i := range g.Feld {
		if aciaRolleVonID(g.Feld[i].ID) == "portal" {
			g.Portale = append(g.Portale, i)
		}
	}
	for _, i := range g.Portale {
		x, y := i%aciaSpalten, i/aciaSpalten
		gx, gy := aciaSpalten-1-x, aciaZeilen-1-y
		ziel := gy*aciaSpalten + gx
		if ziel != i && aciaRolleVonID(g.Feld[ziel].ID) == "portal" {
			g.Feld[i].Partner = ziel
		} else {
			g.Feld[i].Partner = -1
		}
	}
	var schluessel []int
	feldIndex := func(s int) int {
		for i, v := range schluessel {
			if v == s {
				return i
			}
		}
		schluessel = append(schluessel, s)
		return len(schluessel) - 1
	}
	for _, i := range g.Portale {
		p := g.Feld[i].Partner
		s := i
		if p >= 0 && p < i {
			s = p
		}
		_ = feldIndex(s)
	}
	sort.Ints(schluessel)
	for _, i := range g.Portale {
		p := g.Feld[i].Partner
		s := i
		if p >= 0 && p < i {
			s = p
		}
		for j, v := range schluessel {
			if v == s {
				g.Feld[i].Paar = j
				break
			}
		}
	}

	if def.Zeit <= 0 {
		g.ZeitMax = 0
	} else {
		g.ZeitMax = float64(def.Zeit)
	}
	g.Zeit = g.ZeitMax
	g.Takt = 0
	g.LevelWechsel = false

	g.Gegner = make([]AciaEnemy, 0, len(def.Gegner))
	for i, gg := range def.Gegner {
		anim := make([]int, len(gg.Anim))
		copy(anim, gg.Anim)
		g.Gegner = append(g.Gegner, AciaEnemy{
			X: gg.X, Y: gg.Y, DX: gg.DX, DY: gg.DY,
			Bild: gg.Bild, Farbe: gg.Farbe, Anim: anim, Phase: float64(i * 7),
		})
	}

	g.Schiffe = make([]AciaShip, 2)
	g.Schiffe[0] = AciaShip{
		X: def.StartX, Y: def.StartY, DX: def.StartDX, DY: def.StartDY,
		Farbe: def.StartFarbe, Schutz: 1.2, Tempo: 1, Aus: g.Leben[0] <= 0,
	}
	g.Schiffe[1] = AciaShip{
		X: def.StartX, Y: def.StartY, DX: -1, DY: 0,
		Farbe: def.StartFarbe, Schutz: 1.2, Tempo: 1, Aus: g.Leben[1] <= 0,
	}
	for i := 0; i < 2; i++ {
		if g.HoldX[i] != 0 || g.HoldY[i] != 0 {
			g.Schiffe[i].DX = g.HoldX[i]
			g.Schiffe[i].DY = g.HoldY[i]
			g.Schiffe[i].Tempo = aciaTempoFuer(g.HoldX[i], g.HoldY[i])
		}
	}
}

func aciaTempoFuer(dx, dy int) float64 {
	if dx != 0 && dy != 0 {
		return math.Sqrt(0.5)
	}
	return 1
}

// ---------------------------------------------------------------- Regeln

func aciaEckeNah(g *AciaGame, idx int) bool {
	tx, ty := idx%aciaSpalten, idx/aciaSpalten
	for i := range g.Schiffe {
		s := &g.Schiffe[i]
		if math.Abs(s.X-(float64(tx)+0.5)) < 1 && math.Abs(s.Y-(float64(ty)+0.5)) < 1 {
			return true
		}
	}
	return false
}

func aciaEckeLeuchtet(g *AciaGame, idx int) bool {
	z := &g.Feld[idx]
	if z.Partner == -2 || z.Paar < 0 {
		return false
	}
	if g.Level == 1 { // Feld 2: öffnet bei Annäherung
		return !(aciaEckeNah(g, idx) || (z.Partner >= 0 && aciaEckeNah(g, z.Partner)))
	}
	if g.Level == 4 { // Feld 5: Blinkpaare
		anker := 236
		if z.Paar == 1 {
			anker = 361
		}
		if g.Takt < anker-250+28 {
			return true
		}
		a := (g.Takt - anker) % 250
		return a >= 0 && a < 28
	}
	return false
}

func aciaGegnerFrei(g *AciaGame, x, y float64) bool {
	x0 := int(math.Floor((x + 6) / 16))
	x1 := int(math.Floor((x + 17) / 16))
	y0 := int(math.Floor((y + 5) / 16))
	y1 := int(math.Floor((y + 15) / 16))
	for ty := y0; ty <= y1; ty++ {
		for tx := x0; tx <= x1; tx++ {
			if tx < 0 || ty < 0 || tx >= aciaSpalten || ty >= aciaZeilen {
				continue
			}
			z := &g.Feld[ty*aciaSpalten+tx]
			if aciaRolleVonID(z.ID) == "block" && !z.Weg {
				return false
			}
		}
	}
	return true
}

func aciaGegnerSchritt(g *AciaGame, ge *AciaEnemy, h float64) {
	sx := ge.DX * 30 * h
	sy := ge.DY * 30 * h
	altX, altY := ge.X, ge.Y
	if sx != 0 {
		if aciaGegnerFrei(g, ge.X+sx, ge.Y) {
			ge.X += sx
		} else {
			ge.DX = -ge.DX
		}
	}
	if sy != 0 {
		if aciaGegnerFrei(g, ge.X, ge.Y+sy) {
			ge.Y += sy
		} else {
			ge.DY = -ge.DY
		}
	}
	if ge.X < -1 {
		ge.X = -1
		ge.DX = math.Abs(ge.DX)
	}
	if ge.X > 240-24 {
		ge.X = 240 - 24
		ge.DX = -math.Abs(ge.DX)
	}
	if ge.Y < -1 {
		ge.Y = -1
		ge.DY = math.Abs(ge.DY)
	}
	if ge.Y > 192-21 {
		ge.Y = 192 - 21
		ge.DY = -math.Abs(ge.DY)
	}
	if math.Abs(ge.X-altX) < 0.01 && math.Abs(ge.Y-altY) < 0.01 {
		ge.Haengt++
		if ge.Haengt > 20 {
			ge.X += ge.DX * 8 * h * 30
			ge.Y += ge.DY * 8 * h * 30
			ge.Haengt = 0
		}
	} else {
		ge.Haengt = 0
	}
}

func aciaGegnerTrifft(g *AciaGame, s *AciaShip) bool {
	cx, cy := s.X*16, s.Y*16
	for i := range g.Gegner {
		gg := &g.Gegner[i]
		if cx+4 > gg.X+4 && cx-4 < gg.X+20 && cy+4 > gg.Y+4 && cy-4 < gg.Y+17 {
			return true
		}
	}
	return false
}

func aciaPunkteAdd(g *AciaGame, slot, w int) {
	if slot < 0 || slot > 1 {
		return
	}
	alt := g.Punkte[slot]
	g.Punkte[slot] += w
	neue := g.Punkte[slot]/100 - alt/100
	for ; neue > 0; neue-- {
		g.Hunderter[slot]++
		if g.Hunderter[slot] >= 15 {
			g.Hunderter[slot] = 0
			if g.Schild[slot] < 99 {
				g.Schild[slot]++
			}
		}
	}
}

func aciaEnde(g *AciaGame, grund, titel, meldung string) {
	g.Status = "ende"
	g.Grund = grund
	g.Titel = titel
	g.Meldung = meldung
	g.Note = "Neue Partie startet mit einem Klick."
}

func aciaGetroffen(g *AciaGame, slot int) {
	if slot < 0 || slot >= len(g.Schiffe) {
		return
	}
	s := &g.Schiffe[slot]
	s.Treffer = aciaTrefferDauer
	s.TrefferRest = 0
	if g.Schild[slot] > 0 {
		g.Schild[slot]--
		s.Schutz = 1.2
		return
	}
	g.Leben[slot]--
	if g.Leben[slot] < 0 {
		g.Leben[slot] = 0
	}
	if g.Leben[slot] <= 0 {
		if len(g.Schiffe) == 2 && g.Leben[1-slot] > 0 {
			s.Aus = true
			s.Treffer = 0
			s.Schutz = 0
			return
		}
		aciaEnde(g, "verloren", "VORBEI",
			"Alle Leben verspielt – bis Level "+strconv.Itoa(g.Level+1)+". Punkte: "+strconv.Itoa(g.Punkte[0]))
		return
	}
	def := aciaLevels[g.Level]
	s.X = def.StartX
	s.Y = def.StartY
	s.DX = def.StartDX
	s.DY = def.StartDY
	s.Schutz = 1.6
}

func aciaPortalSprung(g *AciaGame, slot, tx, ty int) {
	idx := ty*aciaSpalten + tx
	z := &g.Feld[idx]
	if z.Partner < 0 || z.Partner >= len(g.Feld) {
		return
	}
	px, py := z.Partner%aciaSpalten, z.Partner/aciaSpalten
	if px == tx && py == ty {
		return
	}
	s := &g.Schiffe[slot]
	s.X = float64(px) + 0.5
	s.Y = float64(py) + 0.5
	s.PortalSperre = 0.6
	s.Blitz = 0.8
	s.BlitzFarbe = z.Farbe
	if s.Schutz < 0.6 {
		s.Schutz = 0.6
	}
}

func aciaKreuzt(p, m, st float64) bool {
	return (p-st-m)*st < 0 && (p-m)*st >= 0
}

func aciaLevelGeschafft(g *AciaGame) {
	bonus := 150 + int(math.Round(g.Zeit))*2
	g.Punkte[0] += bonus
	if g.Level+1 >= len(aciaLevels) {
		g.Sieger = ""
		if g.Punkte[1] > g.Punkte[0] && len(g.Spieler) > 1 {
			g.Sieger = g.Spieler[1].Name
		} else if len(g.Spieler) > 0 {
			g.Sieger = g.Spieler[0].Name
		}
		aciaEnde(g, "gewonnen", "GESCHAFFT!",
			"Alle "+strconv.Itoa(len(aciaLevels))+" Felder geschafft. Endstand: "+strconv.Itoa(g.Punkte[0])+" Punkte.")
		return
	}
	aciaLevelLaden(g, g.Level+1)
	g.Status = "spiel"
	g.LevelWechsel = true
}

func aciaBewege(g *AciaGame, slot int, h float64) {
	s := &g.Schiffe[slot]
	if s.Pause > 0 {
		return
	}
	const r = 0.5
	tf := s.Tempo
	if tf == 0 {
		tf = 1
	}
	vx := float64(s.DX) * aciaTemp * h * tf
	vy := float64(s.DY) * aciaTemp * h * tf
	s.X += vx
	s.Y += vy

	if s.X-r < 0 {
		s.X = r
		s.DX = int(math.Abs(float64(s.DX)))
	}
	if s.X+r > aciaSpalten {
		s.X = aciaSpalten - r
		s.DX = -int(math.Abs(float64(s.DX)))
	}
	if s.Y-r < 0 {
		s.Y = r
		s.DY = int(math.Abs(float64(s.DY)))
	}
	if s.Y+r > aciaZeilen {
		s.Y = aciaZeilen - r
		s.DY = -int(math.Abs(float64(s.DY)))
	}

	x0 := int(math.Floor(s.X - r))
	x1 := int(math.Floor(s.X + r))
	y0 := int(math.Floor(s.Y - r))
	y1 := int(math.Floor(s.Y + r))
	for ty := y0; ty <= y1; ty++ {
		for tx := x0; tx <= x1; tx++ {
			if tx < 0 || ty < 0 || tx >= aciaSpalten || ty >= aciaZeilen {
				continue
			}
			z := &g.Feld[ty*aciaSpalten+tx]
			ox := math.Min(s.X+r, float64(tx+1)) - math.Max(s.X-r, float64(tx))
			oy := math.Min(s.Y+r, float64(ty+1)) - math.Max(s.Y-r, float64(ty))
			if ox <= 0 || oy <= 0 {
				continue
			}
			rolle := aciaRolleVonID(z.ID)
			if rolle == "block" && !z.Weg {
				passt := aciaSkala(z.Farbe) == aciaSkala(s.Farbe)
				if passt && z.Stufe == 1 {
					z.Stufe = 2
					z.Farbe = z.Farbe2
					aciaPunkteAdd(g, slot, 5)
					if ox < oy {
						if s.X < float64(tx)+0.5 {
							s.X -= ox
						} else {
							s.X += ox
						}
						s.DX = -s.DX
					} else {
						if s.Y < float64(ty)+0.5 {
							s.Y -= oy
						} else {
							s.Y += oy
						}
						s.DY = -s.DY
					}
				} else if passt {
					z.Weg = true
					g.BlockWeg++
					s.Pause = aciaPauseTreffer
					aciaPunkteAdd(g, slot, 10)
					if g.BlockWeg >= g.BlockGesamt {
						g.AusgangOffen = true
					}
				} else {
					if ox < oy {
						if s.X < float64(tx)+0.5 {
							s.X -= ox
						} else {
							s.X += ox
						}
						s.DX = -s.DX
					} else {
						if s.Y < float64(ty)+0.5 {
							s.Y -= oy
						} else {
							s.Y += oy
						}
						s.DY = -s.DY
					}
				}
			} else if rolle == "portal" {
				if !(s.PortalSperre > 0) {
					if aciaEckeLeuchtet(g, ty*aciaSpalten+tx) {
						aciaGetroffen(g, slot)
						return
					}
					aciaPortalSprung(g, slot, tx, ty)
				}
			} else if rolle == "wechsler" {
				mitte := math.Abs(s.X-(float64(tx)+0.5)) <= 0.0625 && math.Abs(s.Y-(float64(ty)+0.5)) <= 0.0625
				if mitte && aciaSkala(z.Farbe) != "" && s.Farbe != z.Farbe {
					s.Farbe = z.Farbe
				}
			} else if rolle == "ausgang" {
				if g.AusgangOffen {
					aciaLevelGeschafft(g)
					return
				}
				if aciaKreuzt(s.X, float64(tx)+0.5, vx) {
					s.X -= vx
					s.DX = -s.DX
				}
				if aciaKreuzt(s.Y, float64(ty)+0.5, vy) {
					s.Y -= vy
					s.DY = -s.DY
				}
			} else if rolle != "block" {
				blockedX := s.DX != 0 && aciaZelleSperrt(*z, s.DX, 0)
				blockedY := s.DY != 0 && aciaZelleSperrt(*z, 0, s.DY)
				if blockedX || blockedY {
					if blockedX {
						if s.X < float64(tx)+0.5 {
							s.X -= ox
						} else {
							s.X += ox
						}
					}
					if blockedY {
						if s.Y < float64(ty)+0.5 {
							s.Y -= oy
						} else {
							s.Y += oy
						}
					}
				}
			}
		}
	}
}

func aciaSchritt(g *AciaGame) {
	if g.Status != "spiel" {
		return
	}
	if g.LevelWechsel {
		g.LevelWechsel = false
	}
	g.Takt++
	g.TickNo++

	// Gegner
	for i := range g.Gegner {
		schritte := int(math.Ceil(30 * aciaSchrittDt / 4))
		if schritte < 1 {
			schritte = 1
		}
		for k := 0; k < schritte; k++ {
			aciaGegnerSchritt(g, &g.Gegner[i], aciaSchrittDt/float64(schritte))
		}
	}

	// Schiffe: Zustände, Gegnerkontakt
	for i := range g.Schiffe {
		s := &g.Schiffe[i]
		if s.Aus {
			continue
		}
		if s.Blitz > 0 {
			s.Blitz -= aciaSchrittDt
		}
		if s.Treffer > 0 {
			s.TrefferRest += aciaSchrittDt
			for s.TrefferRest >= aciaBildzeit && s.Treffer > 0 {
				s.TrefferRest -= aciaBildzeit
				s.Treffer--
			}
		}
		if s.PortalSperre > 0 {
			s.PortalSperre -= aciaSchrittDt
		}
		if s.Pause > 0 {
			s.Pause -= aciaSchrittDt
			if s.Pause < 0 {
				s.Pause = 0
			}
		}
		if s.Schutz > 0 {
			s.Schutz -= aciaSchrittDt
			continue
		}
		if aciaGegnerTrifft(g, s) {
			aciaGetroffen(g, i)
			if g.Status != "spiel" {
				return
			}
		}
	}

	// Zeit
	if g.ZeitMax > 0 {
		g.Zeit -= aciaSchrittDt
		if g.Zeit <= 0 {
			g.Zeit = 0
			aciaEnde(g, "zeit", "ZEIT UM",
				"Die Zeit ist abgelaufen – bis Level "+strconv.Itoa(g.Level+1)+". Punkte: "+strconv.Itoa(g.Punkte[0]))
			return
		}
	}

	// Bewegung in festen Originalbildern (2 Pixel je 1/50 s)
	for i := range g.Schiffe {
		s := &g.Schiffe[i]
		if s.Aus {
			continue
		}
		if s.Pause > 0 {
			s.Rest = 0
			continue
		}
		if g.HoldX[i] == 0 && g.HoldY[i] == 0 {
			s.DX, s.DY = 0, 0
			s.Tempo = 1
			s.Rest = 0
			continue
		}
		s.Rest += aciaSchrittDt
		n := 0
		for s.Rest >= aciaBildzeit && n < 8 {
			s.Rest -= aciaBildzeit
			n++
			s.DX, s.DY = g.HoldX[i], g.HoldY[i]
			s.Tempo = aciaTempoFuer(s.DX, s.DY)
			aciaBewege(g, i, aciaBildzeit)
			if g.Status != "spiel" || g.LevelWechsel {
				return
			}
			if s.Aus {
				break
			}
		}
	}
}

// aciaWeiter lässt die Partie bis jetzt laufen. Ohne Abfrage steht sie still.
func aciaWeiter(g *AciaGame) {
	if g == nil || g.Status != "spiel" {
		return
	}
	jetzt := time.Now()
	// Ohne Lebenszeichen wird die gehaltene Richtung gelöscht.
	for i := 0; i < 2; i++ {
		if g.HoldX[i] == 0 && g.HoldY[i] == 0 {
			continue
		}
		if g.LetzteEingabe[i].IsZero() || jetzt.Sub(g.LetzteEingabe[i]) > aciaEingabeFrist {
			g.HoldX[i], g.HoldY[i] = 0, 0
			if i < len(g.Schiffe) {
				s := &g.Schiffe[i]
				s.DX, s.DY = 0, 0
				s.Tempo = 1
				s.Rest = 0
			}
		}
	}
	dt := jetzt.Sub(g.Zuletzt).Seconds()
	if dt < 0 {
		dt = 0
	}
	if dt > aciaMaxVorsprung {
		dt = aciaMaxVorsprung
	}
	g.Zuletzt = jetzt
	g.Akkum += dt
	schritte := 0
	for g.Akkum >= aciaSimTakt && g.Status == "spiel" && schritte < 30 {
		g.Akkum -= aciaSimTakt
		schritte++
		aciaSchritt(g)
	}
	if schritte >= 30 {
		g.Akkum = 0
	}
}

// ---------------------------------------------------------------- Sicht

func aciaAnsicht(g *AciaGame, id string) *AciaAnsicht {
	if g == nil {
		return nil
	}
	a := &AciaAnsicht{
		ID: g.ID, HostID: g.HostID, Status: g.Status,
		Level: g.Level + 1, LevelNr: g.Level,
		Zeit: g.Zeit, ZeitMax: g.ZeitMax,
		Punkte: g.Punkte, Leben: g.Leben, Schild: g.Schild,
		Bloecke: g.BlockGesamt - g.BlockWeg, Gesamt: g.BlockGesamt,
		AusgangOffen: g.AusgangOffen,
		Takt: g.Takt, Tick: g.TickNo,
		Du: aciaSitz(g, id),
		Meldung: g.Meldung, Note: g.Note, Sieger: g.Sieger, Grund: g.Grund, Titel: g.Titel,
	}
	for _, p := range g.Spieler {
		a.Spieler = append(a.Spieler, AciaSpielerSicht{ID: p.ID, Name: p.Name})
	}
	for i := range g.Schiffe {
		s := &g.Schiffe[i]
		a.Schiffe = append(a.Schiffe, AciaSchiffSicht{
			X: s.X, Y: s.Y, DX: s.DX, DY: s.DY, Farbe: s.Farbe,
			Aus: s.Aus, Blitz: s.Blitz, BlitzFarbe: s.BlitzFarbe,
			Schutz: s.Schutz, Pause: s.Pause, Treffer: s.Treffer,
		})
	}
	for i := range g.Gegner {
		gg := &g.Gegner[i]
		anim := make([]int, len(gg.Anim))
		copy(anim, gg.Anim)
		a.Gegner = append(a.Gegner, AciaGegnerSicht{
			X: gg.X, Y: gg.Y, Bild: gg.Bild, Farbe: gg.Farbe,
			Anim: anim, Phase: gg.Phase,
		})
	}
	a.Felder = make([][4]int, 0, len(g.Feld))
	for i := range g.Feld {
		z := &g.Feld[i]
		weg := 0
		if z.Weg {
			weg = 1
		}
		stufe := z.Stufe
		a.Felder = append(a.Felder, [4]int{z.ID, weg, stufe, z.Farbe})
	}
	return a
}

// ---------------------------------------------------------------- HTTP

func aciaHandler(w http.ResponseWriter, r *http.Request) {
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
		aciaWeiter(room.Acia)
		game := aciaAnsicht(room.Acia, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID string `json:"id"`
		DX int    `json:"dx"`
		DY int    `json:"dy"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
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
		if room.Acia != nil && room.Acia.Status != "ende" {
			mu.Unlock()
			http.Error(w, "Es läuft schon eine Partie Acia.", http.StatusConflict)
			return
		}
		room.Acia = aciaNeu(randomCode(), input.ID,
			[]AciaSpieler{{ID: input.ID, Name: player.Name}})
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "eröffnet eine Partie Acia – mitspielen über die Spielkarte.",
			Time:     zeit,
			SenderID: input.ID,
		})
	case "join":
		game := room.Acia
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet kein Tisch auf Mitspieler.", http.StatusConflict)
			return
		}
		if aciaSitz(game, input.ID) >= 0 {
			break
		}
		if len(game.Spieler) >= aciaMaxSpieler {
			mu.Unlock()
			http.Error(w, "Acia ist ein Duell – der Tisch ist voll.", http.StatusConflict)
			return
		}
		game.Spieler = append(game.Spieler, AciaSpieler{ID: input.ID, Name: player.Name})
		game.Note = player.Name + " sitzt mit am Tisch. Der Gastgeber startet."
	case "start":
		game := room.Acia
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet keine Partie auf den Start.", http.StatusConflict)
			return
		}
		if len(game.Spieler) < aciaMaxSpieler {
			mu.Unlock()
			http.Error(w, "Acia braucht zwei Spieler.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		aciaStart(game)
	case "richtung", "input":
		game := room.Acia
		if game == nil || game.Status != "spiel" {
			mu.Unlock()
			http.Error(w, "Gerade läuft keine Partie.", http.StatusConflict)
			return
		}
		sitz := aciaSitz(game, input.ID)
		if sitz < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if input.DX < -1 || input.DX > 1 || input.DY < -1 || input.DY > 1 {
			mu.Unlock()
			http.Error(w, "Ungültige Richtung.", http.StatusBadRequest)
			return
		}
		game.HoldX[sitz] = input.DX
		game.HoldY[sitz] = input.DY
		game.LetzteEingabe[sitz] = time.Now()
		if sitz < len(game.Schiffe) {
			s := &game.Schiffe[sitz]
			s.DX, s.DY = input.DX, input.DY
			s.Tempo = aciaTempoFuer(input.DX, input.DY)
			if input.DX == 0 && input.DY == 0 {
				s.Rest = 0
			}
		}
	case "reset":
		game := room.Acia
		if game == nil || game.Status != "ende" {
			mu.Unlock()
			http.Error(w, "Eine neue Partie geht erst nach dem Ende.", http.StatusConflict)
			return
		}
		if aciaSitz(game, input.ID) < 0 {
			mu.Unlock()
			http.Error(w, "Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		room.Acia = aciaReset(game)
	default:
		mu.Unlock()
		http.Error(w, "Unbekannte Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	aciaWeiter(room.Acia)
	result := aciaAnsicht(room.Acia, input.ID)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

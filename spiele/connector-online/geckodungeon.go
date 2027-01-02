package main

// Gecko Dungeon Escape im Spielraum: zwei Spieler fliehen gemeinsam aus einem
// prozeduralen Kerker. Beide Geräte erzeugen aus Seed, Stockwerk, Schwierigkeit
// und FloorSeed dasselbe Stockwerk und bewegen die Gegner deterministisch aus
// der Serveruhr (FloorStartAt + jetzt). Der Server führt den Tisch (Sitze
// Host/Gast), Einstellungen, Stockwerk, Positionen, Tod/Rückkehr und Treppe:
//
//   - Start erst, wenn beide Sitze besetzt sind und der Gastgeber startet.
//   - FloorStartAt = jetzt + kleiner Vorlauf, damit beide gleichzeitig beginnen.
//   - Jede Berührung tötet (auf dem Gerät erkannt). Ein Gefallener kehrt nach
//     6 Sekunden am Stockwerksanfang zurück und ist 2,5 Sekunden geschützt –
//     aber nur, solange der Mitspieler lebt. Sind beide tot, ist die Partie
//     vorbei; sie können dasselbe Stockwerk neu versuchen oder neu beginnen.
//   - Die Treppe trägt erst weiter, wenn beide leben und beide an der Treppe
//     stehen (mindestens 1,5 Sekunden nach Stockwerkbeginn). Nach dem letzten
//     Stockwerk erreichen sie die Oberfläche und gewinnen.
//   - GET liefert jederzeit den vollständigen Stand (inklusive Fortschreibung
//     von Rückkehr, Tod und Treppe, damit all das auch ohne Positionsmeldungen läuft).

import (
	"crypto/rand"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"strings"
	"time"
)

const (
	geckoDungeonMaxBodyBytes       = 64 << 10
	geckoDungeonStatusInvited      = "invited"
	geckoDungeonStatusActive       = "active"
	geckoDungeonStatusFinished     = "finished"
	geckoDungeonStandardStufe      = "normal"
	geckoDungeonStandardLaenge     = "mittel"
	geckoDungeonTotenWarteMs       = 6000
	geckoDungeonRespawnSchutzMs    = 2500
	geckoDungeonStartVorlaufMs     = 1400
	geckoDungeonFloorVorlaufMs     = 700
	geckoDungeonTreppeMinMs        = 1500
	geckoDungeonMaxKoordinatenWert = 600.0
)

var geckoDungeonStufen = map[string]bool{"leicht": true, "normal": true, "schwer": true}
var geckoDungeonLaengen = map[string]int{"kurz": 5, "mittel": 8, "lang": 12, "endlos": 0}

type GeckoDungeonSpieler struct {
	ID        string  `json:"id"`
	Name      string  `json:"name"`
	Rolle     string  `json:"rolle"`
	X         float64 `json:"x"`
	Y         float64 `json:"y"`
	Dir       float64 `json:"dir"`
	Bewegt    bool    `json:"bewegt"`
	Tot       bool    `json:"tot"`
	Treppe    bool    `json:"treppe"`
	TotSeit   int64   `json:"totSeit"`
	SchutzBis int64   `json:"schutzBis"`
	WiederDa  bool    `json:"wiederDa"`
}

type GeckoDungeonGame struct {
	ID            string
	Status        string // invited, active, finished
	HostID        string
	HostName      string
	GuestID       string
	GuestName     string
	Schwierigkeit string
	Laenge        string
	Seed          uint32
	Stockwerk     int
	Versuch       int
	FloorSeed     uint32
	FloorStartAt  int64 // Unix ms, Beginn des Stockwerks (Gegneruhr)
	Erfolg        bool
	Grund         string
	Text          string
	Rev           int64
	Zuletzt       time.Time
	Host          GeckoDungeonSpieler
	Guest         GeckoDungeonSpieler
}

type GeckoDungeonAnsicht struct {
	ID            string                `json:"id"`
	Status        string                `json:"status"`
	Schwierigkeit string                `json:"schwierigkeit"`
	Laenge        string                `json:"laenge"`
	Seed          uint32                `json:"seed"`
	Stockwerk     int                   `json:"stockwerk"`
	Stockwerke    int                   `json:"stockwerke"`
	FloorSeed     uint32                `json:"floorSeed"`
	FloorStartAt  int64                 `json:"floorStartAt"`
	Jetzt         int64                 `json:"jetzt"`
	HostID        string                `json:"hostId"`
	HostName      string                `json:"hostName"`
	GuestID       string                `json:"guestId,omitempty"`
	GuestName     string                `json:"guestName,omitempty"`
	Spieler       []GeckoDungeonSpieler `json:"spieler"`
	Erfolg        bool                  `json:"erfolg"`
	Grund         string                `json:"grund"`
	Text          string                `json:"text"`
	Rev           int64                 `json:"rev"`
	Versuch       int                   `json:"versuch"`
}

type geckoDungeonZug struct {
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Dir    float64 `json:"dir"`
	Bewegt bool    `json:"bewegt"`
	Tot    bool    `json:"tot"`
	Treppe bool    `json:"treppe"`
}

type geckoDungeonEingabe struct {
	ID            string `json:"id"`
	Token         string `json:"token"`
	Stufe         string `json:"stufe"`
	Schwierigkeit string `json:"schwierigkeit"`
	Laenge        string `json:"laenge"`
	// Roh, weil manche Eintrittsschritte unter "spiel" die Spielkennung
	// oder die Spielerzahl schicken. Nur ein Objekt ist ein Positionszug.
	Spiel json.RawMessage `json:"spiel"`
}

func geckoDungeonNeuerSeed(alt uint32) uint32 {
	var b [4]byte
	if _, err := rand.Read(b[:]); err == nil {
		s := binary.LittleEndian.Uint32(b[:])
		if s != 0 && s != alt {
			return s
		}
	}
	s := uint32(time.Now().UnixNano())
	if s == 0 {
		s = 1
	}
	if s == alt {
		s++
		if s == 0 {
			s = 1
		}
	}
	return s
}

func geckoDungeonName(name, ersatz string) string {
	if strings.TrimSpace(name) == "" {
		return ersatz
	}
	return name
}

func geckoDungeonStufeNormal(wert, ersatz string) string {
	w := strings.ToLower(strings.TrimSpace(wert))
	if geckoDungeonStufen[w] {
		return w
	}
	if geckoDungeonStufen[ersatz] {
		return ersatz
	}
	return geckoDungeonStandardStufe
}

func geckoDungeonLaengeNormal(wert, ersatz string) string {
	w := strings.ToLower(strings.TrimSpace(wert))
	if _, ok := geckoDungeonLaengen[w]; ok {
		return w
	}
	if _, ok := geckoDungeonLaengen[ersatz]; ok {
		return ersatz
	}
	return geckoDungeonStandardLaenge
}

func geckoDungeonStockwerke(laenge string) int {
	if n, ok := geckoDungeonLaengen[laenge]; ok {
		return n
	}
	return geckoDungeonLaengen[geckoDungeonStandardLaenge]
}

func geckoDungeonLeer(id, name, rolle string) GeckoDungeonSpieler {
	return GeckoDungeonSpieler{ID: id, Name: name, Rolle: rolle}
}

func geckoDungeonNeu(id, hostID, hostName string) *GeckoDungeonGame {
	return &GeckoDungeonGame{
		ID:            id,
		Status:        geckoDungeonStatusInvited,
		HostID:        hostID,
		HostName:      hostName,
		Schwierigkeit: geckoDungeonStandardStufe,
		Laenge:        geckoDungeonStandardLaenge,
		Stockwerk:     1,
		Host:          geckoDungeonLeer(hostID, hostName, "host"),
		Guest:         GeckoDungeonSpieler{Rolle: "guest"},
		Rev:           1,
		Zuletzt:       time.Now(),
	}
}

func geckoDungeonSitz(g *GeckoDungeonGame, id string) *GeckoDungeonSpieler {
	if g == nil || id == "" {
		return nil
	}
	if id == g.HostID {
		return &g.Host
	}
	if g.GuestID != "" && id == g.GuestID {
		return &g.Guest
	}
	return nil
}

func geckoDungeonAnsicht(g *GeckoDungeonGame, jetztMs int64) *GeckoDungeonAnsicht {
	if g == nil {
		return nil
	}
	a := &GeckoDungeonAnsicht{
		ID: g.ID, Status: g.Status,
		Schwierigkeit: geckoDungeonStufeNormal(g.Schwierigkeit, geckoDungeonStandardStufe),
		Laenge:        geckoDungeonLaengeNormal(g.Laenge, geckoDungeonStandardLaenge),
		Seed:          g.Seed, Stockwerk: g.Stockwerk, Stockwerke: geckoDungeonStockwerke(g.Laenge),
		FloorSeed: g.FloorSeed, FloorStartAt: g.FloorStartAt, Jetzt: jetztMs,
		HostID: g.HostID, HostName: geckoDungeonName(g.HostName, "Host"),
		GuestID: g.GuestID, GuestName: geckoDungeonName(g.GuestName, "Gast"),
		Erfolg: g.Erfolg, Grund: g.Grund, Text: g.Text, Rev: g.Rev, Versuch: g.Versuch,
		Spieler: []GeckoDungeonSpieler{},
	}
	h := g.Host
	h.ID = g.HostID
	h.Name = geckoDungeonName(h.Name, "Host")
	h.Rolle = "host"
	a.Spieler = append(a.Spieler, h)
	if g.GuestID != "" {
		ga := g.Guest
		ga.ID = g.GuestID
		ga.Name = geckoDungeonName(ga.Name, "Gast")
		ga.Rolle = "guest"
		a.Spieler = append(a.Spieler, ga)
	}
	return a
}

// geckoDungeonSpielerZuruecksetzen leert den Bewegungszustand für einen neuen
// Lauf, ein neues Stockwerk oder einen Versuch.
func geckoDungeonSpielerZuruecksetzen(s *GeckoDungeonSpieler, schutzBis int64) {
	s.X, s.Y, s.Dir = 0, 0, 0
	s.Bewegt = false
	s.Tot = false
	s.Treppe = false
	s.TotSeit = 0
	s.SchutzBis = schutzBis
	s.WiederDa = false
}

// geckoDungeonLaufStarten beginnt einen neuen Lauf auf Stockwerk 1 mit neuem
// Seed und neuem Stockwerksseed.
func geckoDungeonLaufStarten(g *GeckoDungeonGame, jetztMs int64) {
	g.Seed = geckoDungeonNeuerSeed(g.Seed)
	g.FloorSeed = geckoDungeonNeuerSeed(g.FloorSeed)
	g.Stockwerk = 1
	g.Versuch = 0
	g.FloorStartAt = jetztMs + geckoDungeonStartVorlaufMs
	g.Erfolg, g.Grund, g.Text = false, "", ""
	g.Status = geckoDungeonStatusActive
	schutz := jetztMs + geckoDungeonStartVorlaufMs
	g.Host = geckoDungeonLeer(g.HostID, geckoDungeonName(g.HostName, "Host"), "host")
	g.Guest = geckoDungeonLeer(g.GuestID, geckoDungeonName(g.GuestName, "Gast"), "guest")
	geckoDungeonSpielerZuruecksetzen(&g.Host, schutz)
	geckoDungeonSpielerZuruecksetzen(&g.Guest, schutz)
	g.Rev++
	g.Zuletzt = time.Now()
}

// geckoDungeonFortschreiben zieht Rückkehr nach dem Tod und den gemeinsamen
// Treppenwechsel nach. Muss unter mu laufen und wird auch bei GET aufgerufen.
func geckoDungeonFortschreiben(g *GeckoDungeonGame, jetztMs int64) {
	if g == nil || g.Status != geckoDungeonStatusActive || g.GuestID == "" {
		return
	}
	if g.Host.Tot && g.Guest.Tot {
		g.Status = geckoDungeonStatusFinished
		g.Erfolg = false
		g.Grund = "beide-tot"
		g.Text = "Beide sind im Kerker gefallen. Versucht dasselbe Stockwerk noch einmal oder beginnt einen neuen Lauf."
		g.Rev++
		g.Zuletzt = time.Now()
		return
	}
	// Ein Gefallener kehrt nur zurück, solange der Mitspieler lebt.
	if g.Host.Tot && !g.Guest.Tot && g.Host.TotSeit > 0 && jetztMs-g.Host.TotSeit >= geckoDungeonTotenWarteMs {
		geckoDungeonWecken(&g.Host, jetztMs)
		g.Rev++
		g.Zuletzt = time.Now()
	}
	if g.Guest.Tot && !g.Host.Tot && g.Guest.TotSeit > 0 && jetztMs-g.Guest.TotSeit >= geckoDungeonTotenWarteMs {
		geckoDungeonWecken(&g.Guest, jetztMs)
		g.Rev++
		g.Zuletzt = time.Now()
	}
	// Die Treppe trägt nur, wenn beide leben und beide dort stehen.
	if !g.Host.Tot && !g.Guest.Tot && g.Host.Treppe && g.Guest.Treppe &&
		g.FloorStartAt > 0 && jetztMs-g.FloorStartAt >= geckoDungeonTreppeMinMs {
		anzahl := geckoDungeonStockwerke(g.Laenge)
		if anzahl > 0 && g.Stockwerk >= anzahl {
			g.Status = geckoDungeonStatusFinished
			g.Erfolg = true
			g.Grund = "sieg"
			g.Text = fmt.Sprintf("Ihr habt gemeinsam die Oberfläche erreicht und dem Kerker entkommen. %d Stockwerke liegen hinter euch.", g.Stockwerk)
			g.Rev++
			g.Zuletzt = time.Now()
			return
		}
		g.Stockwerk++
		g.Versuch = 0
		g.FloorSeed = geckoDungeonNeuerSeed(g.FloorSeed)
		g.FloorStartAt = jetztMs + geckoDungeonFloorVorlaufMs
		schutz := jetztMs + geckoDungeonFloorVorlaufMs
		geckoDungeonSpielerZuruecksetzen(&g.Host, schutz)
		geckoDungeonSpielerZuruecksetzen(&g.Guest, schutz)
		g.Rev++
		g.Zuletzt = time.Now()
	}
}

func geckoDungeonWecken(s *GeckoDungeonSpieler, jetztMs int64) {
	s.Tot = false
	s.TotSeit = 0
	s.Treppe = false
	s.Bewegt = false
	s.WiederDa = true
	s.SchutzBis = jetztMs + geckoDungeonRespawnSchutzMs
}

func geckoDungeonZahl(v, alt float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return alt
	}
	return v
}

func geckoDungeonHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.GeckoDungeon
		if g == nil {
			mu.Unlock()
			jsonResponse(w, map[string]any{"game": nil})
			return
		}
		jetztMs := time.Now().UnixMilli()
		geckoDungeonFortschreiben(g, jetztMs)
		du := ""
		if s := geckoDungeonSitz(g, id); s != nil {
			du = s.Rolle
		}
		ansicht := geckoDungeonAnsicht(g, jetztMs)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input geckoDungeonEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, geckoDungeonMaxBodyBytes))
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
	jetztMs := time.Now().UnixMilli()
	stufeEingabe := strings.TrimSpace(input.Schwierigkeit)
	if stufeEingabe == "" {
		stufeEingabe = strings.TrimSpace(input.Stufe)
	}
	laengeEingabe := strings.TrimSpace(input.Laenge)

	switch action {
	case "create":
		g := room.GeckoDungeon
		if g != nil && g.Status != geckoDungeonStatusFinished && g.HostID != input.ID {
			// Ein verwaister Tisch (Gastgeber nicht mehr im Raum) darf neu
			// eröffnet werden; ein laufender Tisch eines Anwesenden nicht.
			if _, hostDa := room.Players[g.HostID]; hostDa {
				fail("In diesem Spielraum läuft bereits eine Partie Gecko Dungeon Escape.", http.StatusConflict)
				return
			}
			g = nil
		}
		if g == nil || g.Status == geckoDungeonStatusFinished {
			g = geckoDungeonNeu(randomCode(), input.ID, player.Name)
			g.Schwierigkeit = geckoDungeonStufeNormal(stufeEingabe, geckoDungeonStandardStufe)
			g.Laenge = geckoDungeonLaengeNormal(laengeEingabe, geckoDungeonStandardLaenge)
			room.GeckoDungeon = g
		}
		g.HostID = input.ID
		g.HostName = player.Name
		g.Host = geckoDungeonLeer(input.ID, player.Name, "host")
		if g.Status == geckoDungeonStatusInvited {
			if stufeEingabe != "" && geckoDungeonStufen[strings.ToLower(stufeEingabe)] {
				g.Schwierigkeit = strings.ToLower(stufeEingabe)
			}
			if laengeEingabe != "" {
				if _, ok := geckoDungeonLaengen[strings.ToLower(laengeEingabe)]; ok {
					g.Laenge = strings.ToLower(laengeEingabe)
				}
			}
		}
		g.Rev++
		g.Zuletzt = time.Now()

	case "join":
		g := room.GeckoDungeon
		if g == nil {
			fail("Es steht gerade kein Tisch für Gecko Dungeon Escape offen.", http.StatusConflict)
			return
		}
		if input.ID == g.HostID {
			g.HostName = player.Name
			g.Host.Name = player.Name
			g.Rev++
			g.Zuletzt = time.Now()
			break
		}
		if g.GuestID == input.ID {
			g.GuestName = player.Name
			g.Guest.Name = player.Name
			g.Rev++
			g.Zuletzt = time.Now()
			break
		}
		if g.Status != geckoDungeonStatusInvited {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID != "" {
			fail("Der Platz ist schon besetzt.", http.StatusConflict)
			return
		}
		g.GuestID = input.ID
		g.GuestName = player.Name
		g.Guest = geckoDungeonLeer(input.ID, player.Name, "guest")
		g.Rev++
		g.Zuletzt = time.Now()

	case "einstellungen":
		g := room.GeckoDungeon
		if g == nil {
			fail("Es gibt gerade keine Partie Gecko Dungeon Escape.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber stellt Schwierigkeit und Länge ein.", http.StatusForbidden)
			return
		}
		if g.Status != geckoDungeonStatusInvited {
			fail("Die Einstellungen lassen sich nur vor dem Start ändern.", http.StatusConflict)
			return
		}
		if stufeEingabe != "" {
			w := strings.ToLower(stufeEingabe)
			if !geckoDungeonStufen[w] {
				fail("Unbekannte Schwierigkeit.", http.StatusBadRequest)
				return
			}
			g.Schwierigkeit = w
		}
		if laengeEingabe != "" {
			w := strings.ToLower(laengeEingabe)
			if _, ok := geckoDungeonLaengen[w]; !ok {
				fail("Unbekannte Abenteuerlänge.", http.StatusBadRequest)
				return
			}
			g.Laenge = w
		}
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.GeckoDungeon
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Dungeon Escape.", http.StatusNotFound)
			return
		}
		if geckoDungeonSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status == geckoDungeonStatusActive {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber öffnet das Tor.", http.StatusForbidden)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		if stufeEingabe != "" && geckoDungeonStufen[strings.ToLower(stufeEingabe)] {
			g.Schwierigkeit = strings.ToLower(stufeEingabe)
		}
		if laengeEingabe != "" {
			if _, ok := geckoDungeonLaengen[strings.ToLower(laengeEingabe)]; ok {
				g.Laenge = strings.ToLower(laengeEingabe)
			}
		}
		geckoDungeonLaufStarten(g, jetztMs)

	case "state":
		g := room.GeckoDungeon
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Dungeon Escape.", http.StatusNotFound)
			return
		}
		s := geckoDungeonSitz(g, input.ID)
		if s == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		var zug *geckoDungeonZug
		rohSpiel := strings.TrimSpace(string(input.Spiel))
		if strings.HasPrefix(rohSpiel, "{") {
			var z geckoDungeonZug
			if err := json.Unmarshal(input.Spiel, &z); err == nil {
				zug = &z
			}
		}
		if g.Status == geckoDungeonStatusActive && zug != nil {
			if zug.Tot {
				if !s.Tot {
					// Ein verspäteter Todesruf aus der Schutzzeit zählt nicht.
					if jetztMs >= s.SchutzBis {
						s.Tot = true
						s.TotSeit = jetztMs
						s.Treppe = false
						s.Bewegt = false
						s.WiederDa = false
						g.Zuletzt = time.Now()
					}
				}
			} else if !s.Tot {
				s.X = math.Max(0, math.Min(geckoDungeonMaxKoordinatenWert, geckoDungeonZahl(zug.X, s.X)))
				s.Y = math.Max(0, math.Min(geckoDungeonMaxKoordinatenWert, geckoDungeonZahl(zug.Y, s.Y)))
				s.Dir = geckoDungeonZahl(zug.Dir, s.Dir)
				s.Bewegt = zug.Bewegt
				s.Treppe = zug.Treppe
				if s.WiederDa {
					s.WiederDa = false
				}
				g.Zuletzt = time.Now()
			}
		}
		geckoDungeonFortschreiben(g, jetztMs)

	case "versuch":
		g := room.GeckoDungeon
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Dungeon Escape.", http.StatusNotFound)
			return
		}
		if geckoDungeonSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != geckoDungeonStatusFinished || g.Erfolg {
			fail("Einen neuen Versuch gibt es nur nach einer verlorenen Partie.", http.StatusConflict)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		// Dasselbe Stockwerk mit demselben FloorSeed beginnt neu; die
		// Gegneruhr startet wieder mit Vorlauf.
		g.Versuch++
		g.FloorStartAt = jetztMs + geckoDungeonFloorVorlaufMs
		g.Status = geckoDungeonStatusActive
		g.Erfolg, g.Grund, g.Text = false, "", ""
		schutz := jetztMs + geckoDungeonFloorVorlaufMs
		geckoDungeonSpielerZuruecksetzen(&g.Host, schutz)
		geckoDungeonSpielerZuruecksetzen(&g.Guest, schutz)
		g.Rev++
		g.Zuletzt = time.Now()

	case "neu":
		g := room.GeckoDungeon
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Dungeon Escape.", http.StatusNotFound)
			return
		}
		if geckoDungeonSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != geckoDungeonStatusFinished {
			fail("Die Partie ist noch nicht vorbei.", http.StatusConflict)
			return
		}
		if g.GuestID == "" {
			g.Status = geckoDungeonStatusInvited
			g.Seed, g.FloorSeed, g.FloorStartAt = 0, 0, 0
			g.Stockwerk, g.Versuch = 1, 0
			g.Erfolg, g.Grund, g.Text = false, "", ""
			g.Host = geckoDungeonLeer(g.HostID, geckoDungeonName(g.HostName, "Host"), "host")
			g.Guest = GeckoDungeonSpieler{Rolle: "guest"}
			g.Rev++
			g.Zuletzt = time.Now()
			break
		}
		geckoDungeonLaufStarten(g, jetztMs)

	case "leave":
		g := room.GeckoDungeon
		if g == nil {
			break
		}
		if geckoDungeonSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.GeckoDungeon = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.GeckoDungeon
	if g != nil {
		geckoDungeonFortschreiben(g, jetztMs)
	}
	ansicht := geckoDungeonAnsicht(g, jetztMs)
	du := ""
	if g != nil {
		if s := geckoDungeonSitz(g, input.ID); s != nil {
			du = s.Rolle
		}
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
}

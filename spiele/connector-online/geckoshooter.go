package main

// Gecko Shooter im Connector: kooperativer Zweispieler-Modus auf einem Feld.
//
// Beide Geräte steuern ihr eigenes Fadenkreuz (Host = Spieler 1, Gast =
// Spieler 2). Der Server führt den Tisch, den Status, die Teamwertung, die
// individuellen Punkte und Treffer beider Spieler sowie die Schüsse des Gastes.
// Das Feld mit Zielen, Effekten und beiden Spielern läuft im Spiel des
// Gastgebers; das Gastgerät schickt Zielposition und Schüsse und bekommt den
// Stand als Snapshot.
//
//   - Der Gastgeber schickt Team- und Spielerwerte sowie den Snapshot (stand);
//     der Gast zeichnet dasselbe Feld und sieht die gemeinsame Teamwertung.
//   - Der Gast schickt seine Zielposition und seine Schüsse (schussSeq,
//     schussX, schussY). Der Server merkt sich die letzten 16 Schüsse; der
//     Gastgeber wendet jeden neuen Schuss genau einmal auf das Feld an.
//   - Meldet der Gastgeber das Ende (ende), steht der Tisch auf ergebnis mit
//     Text und Erfolg. Nur der Gastgeber startet vom Ergebnis aus eine neue
//     Partie.

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	geckoShooterVorlaufMs     = 1500
	geckoShooterMaxPunkte     = 10000000
	geckoShooterMaxTreffer    = 1000000
	geckoShooterMaxKoordinate = 4000
	geckoShooterMaxBodyBytes  = 512 << 10
	geckoShooterMaxStandBytes = 256 << 10
	geckoShooterMaxSchuesse   = 16
)

type GeckoShooterSchuss struct {
	Seq   int64  `json:"seq"`
	X     int    `json:"x"`
	Y     int    `json:"y"`
	Art   string `json:"art,omitempty"`
	Waffe string `json:"waffe,omitempty"`
}

type GeckoShooterSitzStand struct {
	X      int   `json:"x"`
	Y      int   `json:"y"`
	ImFeld bool  `json:"imFeld"`
	Seq    int64 `json:"seq"`
}

type GeckoShooterGame struct {
	ID            string
	Status        string // invited, spiel, ergebnis
	HostID        string
	HostName      string
	GuestID       string
	GuestName     string
	Punkte        int
	PunkteHost    int
	PunkteGast    int
	TrefferHost   int
	TrefferGast   int
	Rev           int64
	StartAt       int64
	Stand         json.RawMessage
	HostSeq       int64
	Guest         GeckoShooterSitzStand
	Schuesse      []GeckoShooterSchuss
	GastSchussMax int64
	Erfolg        bool
	Text          string
	Zuletzt       time.Time
}

type GeckoShooterSitz struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Rolle  string `json:"rolle"`
	X      int    `json:"x"`
	Y      int    `json:"y"`
	ImFeld bool   `json:"imFeld"`
	Seq    int64  `json:"seq"`
}

type GeckoShooterAnsicht struct {
	ID          string               `json:"id"`
	Status      string               `json:"status"`
	Rev         int64                `json:"rev"`
	StartAt     int64                `json:"startAt"`
	HostID      string               `json:"hostId"`
	HostName    string               `json:"hostName"`
	GuestID     string               `json:"guestId,omitempty"`
	GuestName   string               `json:"guestName,omitempty"`
	Punkte      int                  `json:"punkte"`
	Team        int                  `json:"team"`
	PunkteHost  int                  `json:"punkteHost"`
	PunkteGast  int                  `json:"punkteGast"`
	TrefferHost int                  `json:"trefferHost"`
	TrefferGast int                  `json:"trefferGast"`
	Spieler     []GeckoShooterSitz   `json:"spieler"`
	Schuesse    []GeckoShooterSchuss `json:"schuesse"`
	Stand       json.RawMessage      `json:"stand,omitempty"`
	Erfolg      bool                 `json:"erfolg"`
	Text        string               `json:"text"`
}

type geckoShooterEingabe struct {
	ID          string          `json:"id"`
	Punkte      *int            `json:"punkte"`
	PunkteHost  *int            `json:"punkteHost"`
	PunkteGast  *int            `json:"punkteGast"`
	TrefferHost *int            `json:"trefferHost"`
	TrefferGast *int            `json:"trefferGast"`
	Stand       json.RawMessage `json:"stand"`
	ZielX       int             `json:"zielX"`
	ZielY       int             `json:"zielY"`
	ImFeld      bool            `json:"imFeld"`
	Seq         int64           `json:"seq"`
	SchussSeq   int64           `json:"schussSeq"`
	SchussX     int             `json:"schussX"`
	SchussY     int             `json:"schussY"`
	SchussArt   string          `json:"schussArt"`
	SchussWaffe string          `json:"schussWaffe"`
	Ende        bool            `json:"ende"`
	Erfolg      bool            `json:"erfolg"`
	Text        string          `json:"text"`
}

func geckoShooterNeu(id, hostID, hostName string) *GeckoShooterGame {
	return &GeckoShooterGame{
		ID: id, Status: "invited", HostID: hostID, HostName: hostName,
		Rev: 1, Schuesse: []GeckoShooterSchuss{}, Zuletzt: time.Now(),
	}
}

func geckoShooterIDs(g *GeckoShooterGame) []string {
	if g == nil {
		return nil
	}
	ids := []string{g.HostID}
	if g.GuestID != "" {
		ids = append(ids, g.GuestID)
	}
	return ids
}

// Spieler liefert die Sitze – für leave.go (Sitzprüfung, partien, aktivesSpiel).
func (g *GeckoShooterGame) Spieler() []string {
	return geckoShooterIDs(g)
}

func geckoShooterWaffeGueltig(id string) bool {
	switch id {
	case "pistole", "schrot", "schnell", "bonus":
		return true
	}
	return false
}

func geckoShooterGanz(v, min, max int) int {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

func geckoShooterAnsicht(g *GeckoShooterGame) *GeckoShooterAnsicht {
	if g == nil {
		return nil
	}
	a := &GeckoShooterAnsicht{
		ID: g.ID, Status: g.Status, Rev: g.Rev, StartAt: g.StartAt,
		HostID: g.HostID, HostName: g.HostName, GuestID: g.GuestID, GuestName: g.GuestName,
		Punkte: g.Punkte, Team: g.Punkte, PunkteHost: g.PunkteHost, PunkteGast: g.PunkteGast,
		TrefferHost: g.TrefferHost, TrefferGast: g.TrefferGast,
		Erfolg: g.Erfolg, Text: g.Text,
		Spieler:  []GeckoShooterSitz{},
		Schuesse: append([]GeckoShooterSchuss{}, g.Schuesse...),
	}
	if a.Schuesse == nil {
		a.Schuesse = []GeckoShooterSchuss{}
	}
	if len(g.Stand) > 0 {
		a.Stand = append(json.RawMessage(nil), g.Stand...)
	}
	a.Spieler = append(a.Spieler, GeckoShooterSitz{
		ID: g.HostID, Name: g.HostName, Rolle: "host",
	})
	if g.GuestID != "" {
		a.Spieler = append(a.Spieler, GeckoShooterSitz{
			ID: g.GuestID, Name: g.GuestName, Rolle: "guest",
			X: g.Guest.X, Y: g.Guest.Y, ImFeld: g.Guest.ImFeld, Seq: g.Guest.Seq,
		})
	}
	return a
}

func geckoShooterSetzeErgebnis(g *GeckoShooterGame, erfolg bool, text string) {
	g.Status = "ergebnis"
	g.Erfolg = erfolg
	g.Text = text
	g.Rev++
	g.Zuletzt = time.Now()
}

func geckoShooterStarten(g *GeckoShooterGame, jetztMs int64) {
	g.StartAt = jetztMs + geckoShooterVorlaufMs
	g.Stand = nil
	g.Punkte = 0
	g.PunkteHost = 0
	g.PunkteGast = 0
	g.TrefferHost = 0
	g.TrefferGast = 0
	g.HostSeq = 0
	g.Guest = GeckoShooterSitzStand{}
	g.Schuesse = []GeckoShooterSchuss{}
	g.GastSchussMax = 0
	g.Erfolg = false
	g.Text = ""
	g.Status = "spiel"
	g.Rev++
	g.Zuletzt = time.Now()
}

func geckoShooterDu(g *GeckoShooterGame, id string) string {
	if g == nil {
		return ""
	}
	if g.HostID == id {
		return "host"
	}
	if g.GuestID != "" && g.GuestID == id {
		return "guest"
	}
	return ""
}

func geckoShooterHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.GeckoShooter
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Shooter.", http.StatusNotFound)
			return
		}
		jetztMs := time.Now().UnixMilli()
		du := geckoShooterDu(g, id)
		ansicht := geckoShooterAnsicht(g)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input geckoShooterEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, geckoShooterMaxBodyBytes))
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

	switch action {
	case "create":
		g := room.GeckoShooter
		if g != nil && g.HostID != input.ID {
			fail("Es läuft schon eine Partie Gecko Shooter.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == "ergebnis" {
			g = geckoShooterNeu(randomCode(), input.ID, player.Name)
			room.GeckoShooter = g
		}
		g.HostName = player.Name
		g.Rev++
		g.Zuletzt = time.Now()

	case "join":
		g := room.GeckoShooter
		if g == nil {
			fail("Es steht gerade kein Gecko-Shooter-Tisch offen.", http.StatusConflict)
			return
		}
		if input.ID == g.HostID || (g.GuestID != "" && input.ID == g.GuestID) {
			if input.ID == g.HostID {
				g.HostName = player.Name
			} else {
				g.GuestName = player.Name
			}
			g.Rev++
			g.Zuletzt = time.Now()
			break
		}
		if g.Status != "invited" {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID != "" {
			fail("Der Platz ist schon besetzt.", http.StatusConflict)
			return
		}
		g.GuestID = input.ID
		g.GuestName = player.Name
		g.Guest = GeckoShooterSitzStand{}
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.GeckoShooter
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Shooter.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID && input.ID != g.GuestID {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber startet das Spiel.", http.StatusForbidden)
			return
		}
		if g.Status != "invited" && g.Status != "ergebnis" {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		geckoShooterStarten(g, jetztMs)

	case "sync":
		g := room.GeckoShooter
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Shooter.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != "spiel" {
			fail("Die Partie läuft nicht.", http.StatusConflict)
			return
		}
		if input.ID == g.HostID {
			if input.Seq > 0 && g.HostSeq > 0 && input.Seq <= g.HostSeq {
				break
			}
			if input.Seq > g.HostSeq {
				g.HostSeq = input.Seq
			}
			if input.Punkte != nil {
				g.Punkte = geckoShooterGanz(*input.Punkte, 0, geckoShooterMaxPunkte)
			}
			if input.PunkteHost != nil {
				g.PunkteHost = geckoShooterGanz(*input.PunkteHost, 0, geckoShooterMaxPunkte)
			}
			if input.PunkteGast != nil {
				g.PunkteGast = geckoShooterGanz(*input.PunkteGast, 0, geckoShooterMaxPunkte)
			}
			if input.TrefferHost != nil {
				g.TrefferHost = geckoShooterGanz(*input.TrefferHost, 0, geckoShooterMaxTreffer)
			}
			if input.TrefferGast != nil {
				g.TrefferGast = geckoShooterGanz(*input.TrefferGast, 0, geckoShooterMaxTreffer)
			}
			if input.Punkte == nil && (input.PunkteHost != nil || input.PunkteGast != nil) {
				g.Punkte = g.PunkteHost + g.PunkteGast
			}
			if len(input.Stand) > 0 && len(input.Stand) <= geckoShooterMaxStandBytes && json.Valid(input.Stand) {
				g.Stand = append(json.RawMessage(nil), input.Stand...)
			}
			g.Zuletzt = time.Now()
			if input.Ende {
				text := strings.TrimSpace(input.Text)
				if len([]rune(text)) > 240 {
					text = string([]rune(text)[:240])
				}
				if text == "" {
					if input.Erfolg {
						text = "Gemeinsam geschafft!"
					} else {
						text = "Die Runde ist beendet."
					}
				}
				geckoShooterSetzeErgebnis(g, input.Erfolg, text)
			}
		} else {
			s := &g.Guest
			veraltet := input.Seq > 0 && s.Seq > 0 && input.Seq < s.Seq
			if !veraltet {
				s.X = geckoShooterGanz(input.ZielX, 0, geckoShooterMaxKoordinate)
				s.Y = geckoShooterGanz(input.ZielY, 0, geckoShooterMaxKoordinate)
				s.ImFeld = input.ImFeld
				if input.Seq > s.Seq {
					s.Seq = input.Seq
				}
				if input.SchussSeq > g.GastSchussMax && input.SchussSeq > 0 {
					art := strings.ToLower(strings.TrimSpace(input.SchussArt))
					waffe := strings.ToLower(strings.TrimSpace(input.SchussWaffe))
					if art == "" {
						art = "schuss"
					}
					if art == "waffe" && !geckoShooterWaffeGueltig(waffe) {
						art = ""
					}
					if art != "" {
						g.GastSchussMax = input.SchussSeq
						x := geckoShooterGanz(input.SchussX, 0, geckoShooterMaxKoordinate)
						y := geckoShooterGanz(input.SchussY, 0, geckoShooterMaxKoordinate)
						if art == "waffe" {
							x, y = 0, 0
						}
						g.Schuesse = append(g.Schuesse, GeckoShooterSchuss{
							Seq: input.SchussSeq, X: x, Y: y, Art: art, Waffe: waffe,
						})
						if len(g.Schuesse) > geckoShooterMaxSchuesse {
							g.Schuesse = append([]GeckoShooterSchuss{}, g.Schuesse[len(g.Schuesse)-geckoShooterMaxSchuesse:]...)
						}
					}
				}
				g.Zuletzt = time.Now()
			}
		}

	case "reset":
		g := room.GeckoShooter
		if g == nil {
			fail("Es läuft gerade keine Partie Gecko Shooter.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber eröffnet eine neue Partie.", http.StatusForbidden)
			return
		}
		if g.Status != "ergebnis" {
			fail("Die Partie ist noch nicht vorbei.", http.StatusConflict)
			return
		}
		g.Status = "invited"
		g.StartAt = 0
		g.Stand = nil
		g.Punkte = 0
		g.PunkteHost = 0
		g.PunkteGast = 0
		g.TrefferHost = 0
		g.TrefferGast = 0
		g.Guest = GeckoShooterSitzStand{}
		g.Schuesse = []GeckoShooterSchuss{}
		g.GastSchussMax = 0
		g.HostSeq = 0
		g.Erfolg = false
		g.Text = ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "leave":
		g := room.GeckoShooter
		if g == nil {
			break
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.GeckoShooter = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.GeckoShooter
	ansicht := geckoShooterAnsicht(g)
	du := ""
	if g != nil {
		du = geckoShooterDu(g, input.ID)
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
}

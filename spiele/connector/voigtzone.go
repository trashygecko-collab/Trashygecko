package main

// Voigt Zone im Connector: kooperativer Zweispieler-Modus auf einem Feld.
//
// Beide Geräte steuern ihre eigene Figur (Host = Spieler 1, Gast = Spieler 2).
// Der Server führt den Tisch, das gemeinsame Level, die gemeinsame Fläche in
// Zehntelprozent, die gemeinsamen Leben und den zuletzt gemeldeten Stand.
// Das Feld mit beiden Figuren, Gegnern und dem Raster läuft im Spiel des
// Gastgebers; das Gastgerät schickt nur seine Richtung und bekommt den Stand.
//
//   - Der Gastgeber schickt das Raster als kompaktes RLE und beide Figuren;
//     der Gast zeichnet dasselbe Feld und sieht die gemeinsame Fläche.
//   - Ist das Levelziel erreicht, läuft die kurze Levelpause; danach schaltet
//     der Server ins nächste Level (Leben und Punkte bleiben). Level 17 gewinnt.
//   - Sind die gemeinsamen Leben aufgebraucht, gibt es ein Ergebnis; der
//     Gastgeber startet vom Ergebnis aus eine neue Partie.

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	voigtLevelAnzahl    = 17
	voigtStartLeben     = 3
	voigtMaxLeben       = 5
	voigtLevelFensterMs = 3000
	voigtVorlaufMs      = 1500
	voigtMaxPunkte      = 10000
	voigtMaxBodyBytes   = 256 << 10
	voigtMaxStandBytes  = 96 << 10
)

type VoigtSitzStand struct {
	DX  int   `json:"dx"`
	DY  int   `json:"dy"`
	Seq int64 `json:"seq"`
}

type VoigtGame struct {
	ID             string
	Status         string // invited, spiel, ergebnis
	HostID         string
	HostName       string
	GuestID        string
	GuestName      string
	Level          int
	Punkte         int
	Leben          int
	Rev            int64
	StartAt        int64
	LevelFertigBis int64
	Verlust        string
	Stand          json.RawMessage
	Host           VoigtSitzStand
	Guest          VoigtSitzStand
	Erfolg         bool
	Text           string
	Zuletzt        time.Time
}

type VoigtSitz struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Rolle string `json:"rolle"`
	DX    int    `json:"dx"`
	DY    int    `json:"dy"`
	Seq   int64  `json:"seq"`
}

type VoigtAnsicht struct {
	ID             string          `json:"id"`
	Status         string          `json:"status"`
	Level          int             `json:"level"`
	LevelAnzahl    int             `json:"levelAnzahl"`
	Punkte         int             `json:"punkte"`
	Leben          int             `json:"leben"`
	StartAt        int64           `json:"startAt"`
	LevelFertigBis int64           `json:"levelFertigBis"`
	Rev            int64           `json:"rev"`
	HostID         string          `json:"hostId"`
	HostName       string          `json:"hostName"`
	GuestID        string          `json:"guestId,omitempty"`
	GuestName      string          `json:"guestName,omitempty"`
	Spieler        []VoigtSitz     `json:"spieler"`
	Stand          json.RawMessage `json:"stand,omitempty"`
	Erfolg         bool            `json:"erfolg"`
	Text           string          `json:"text"`
}

type voigtEingabe struct {
	ID          string          `json:"id"`
	Level       int             `json:"level"`
	Punkte      *int            `json:"punkte"`
	Leben       *int            `json:"leben"`
	Stand       json.RawMessage `json:"stand"`
	LevelFertig bool            `json:"levelFertig"`
	Verlust     string          `json:"verlust"`
	DX          int             `json:"dx"`
	DY          int             `json:"dy"`
	Seq         int64           `json:"seq"`
}

func voigtNeu(id, hostID, hostName string) *VoigtGame {
	return &VoigtGame{
		ID: id, Status: "invited", HostID: hostID, HostName: hostName,
		Level: 1, Leben: voigtStartLeben,
		Rev: 1, Zuletzt: time.Now(),
	}
}

func voigtIDs(g *VoigtGame) []string {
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
func (g *VoigtGame) Spieler() []string {
	return voigtIDs(g)
}

func voigtGanz(v, min, max int) int {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

func voigtRichtung(v int) int {
	if v < -1 {
		return -1
	}
	if v > 1 {
		return 1
	}
	return v
}

func voigtAnsicht(g *VoigtGame) *VoigtAnsicht {
	if g == nil {
		return nil
	}
	a := &VoigtAnsicht{
		ID: g.ID, Status: g.Status, Level: g.Level, LevelAnzahl: voigtLevelAnzahl,
		Punkte: g.Punkte, Leben: voigtGanz(g.Leben, 0, voigtMaxLeben),
		StartAt: g.StartAt, LevelFertigBis: g.LevelFertigBis, Rev: g.Rev,
		HostID: g.HostID, HostName: g.HostName, GuestID: g.GuestID, GuestName: g.GuestName,
		Erfolg: g.Erfolg, Text: g.Text, Spieler: []VoigtSitz{},
	}
	if len(g.Stand) > 0 {
		a.Stand = append(json.RawMessage(nil), g.Stand...)
	}
	a.Spieler = append(a.Spieler, VoigtSitz{
		ID: g.HostID, Name: g.HostName, Rolle: "host",
		DX: g.Host.DX, DY: g.Host.DY, Seq: g.Host.Seq,
	})
	if g.GuestID != "" {
		a.Spieler = append(a.Spieler, VoigtSitz{
			ID: g.GuestID, Name: g.GuestName, Rolle: "guest",
			DX: g.Guest.DX, DY: g.Guest.DY, Seq: g.Guest.Seq,
		})
	}
	return a
}

func voigtSetzeErgebnis(g *VoigtGame, erfolg bool, text string) {
	g.Status = "ergebnis"
	g.Erfolg = erfolg
	g.Text = text
	g.LevelFertigBis = 0
	g.Rev++
	g.Zuletzt = time.Now()
}

func voigtStarten(g *VoigtGame, jetztMs int64) {
	g.Level = 1
	g.Punkte = 0
	g.Leben = voigtStartLeben
	g.StartAt = jetztMs + voigtVorlaufMs
	g.LevelFertigBis = 0
	g.Verlust = ""
	g.Stand = nil
	g.Host = VoigtSitzStand{}
	g.Guest = VoigtSitzStand{}
	g.Erfolg = false
	g.Text = ""
	g.Status = "spiel"
	g.Rev++
	g.Zuletzt = time.Now()
}

// voigtPruefen wertet den gemeinsamen Stand aus: verlorene Partie bei null
// Leben, nächste Fläche nach der kurzen Pause, Sieg nach Level 17.
func voigtPruefen(g *VoigtGame, jetztMs int64) {
	if g == nil || g.Status != "spiel" || g.GuestID == "" {
		return
	}
	if g.Leben <= 0 {
		text := strings.TrimSpace(g.Verlust)
		if text == "" {
			text = "Keine Leben mehr – beide Spieler sind ausgeschieden."
		}
		voigtSetzeErgebnis(g, false, text)
		return
	}
	if g.LevelFertigBis == 0 || jetztMs < g.LevelFertigBis {
		return
	}
	if g.Level >= voigtLevelAnzahl {
		voigtSetzeErgebnis(g, true, "Alle siebzehn Level gemeinsam geschafft – das Bild ist vollständig enthüllt!")
		return
	}
	g.Level++
	g.LevelFertigBis = 0
	g.Verlust = ""
	g.Stand = nil
	g.StartAt = jetztMs + voigtVorlaufMs
	g.Host = VoigtSitzStand{}
	g.Guest = VoigtSitzStand{}
	g.Rev++
	g.Zuletzt = time.Now()
}

func voigtDu(g *VoigtGame, id string) string {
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

func voigtHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.Voigt
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Voigt Zone.", http.StatusNotFound)
			return
		}
		jetztMs := time.Now().UnixMilli()
		voigtPruefen(g, jetztMs)
		du := voigtDu(g, id)
		ansicht := voigtAnsicht(g)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input voigtEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, voigtMaxBodyBytes))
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
		g := room.Voigt
		if g != nil && g.HostID != input.ID {
			fail("Es läuft schon eine Partie Voigt Zone.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == "ergebnis" {
			g = voigtNeu(randomCode(), input.ID, player.Name)
			room.Voigt = g
		}
		g.HostName = player.Name
		g.Rev++
		g.Zuletzt = time.Now()

	case "join":
		g := room.Voigt
		if g == nil {
			fail("Es steht gerade kein Voigt-Zone-Tisch offen.", http.StatusConflict)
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
		g.Guest = VoigtSitzStand{}
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.Voigt
		if g == nil {
			fail("Es läuft gerade keine Partie Voigt Zone.", http.StatusNotFound)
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
		voigtStarten(g, jetztMs)

	case "sync":
		g := room.Voigt
		if g == nil {
			fail("Es läuft gerade keine Partie Voigt Zone.", http.StatusNotFound)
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
		level := input.Level
		if level == 0 {
			level = g.Level
		}
		if level == g.Level {
			if input.ID == g.HostID {
				s := &g.Host
				veraltet := input.Seq > 0 && s.Seq > 0 && input.Seq <= s.Seq
				if !veraltet {
					if input.Punkte != nil {
						g.Punkte = voigtGanz(*input.Punkte, 0, voigtMaxPunkte)
					}
					if input.Leben != nil {
						g.Leben = voigtGanz(*input.Leben, 0, voigtMaxLeben)
					}
					if len(input.Stand) > 0 && len(input.Stand) <= voigtMaxStandBytes {
						g.Stand = append(json.RawMessage(nil), input.Stand...)
					}
					if input.LevelFertig && g.LevelFertigBis == 0 && g.Leben > 0 {
						g.LevelFertigBis = jetztMs + voigtLevelFensterMs
						g.Rev++
					}
					if t := strings.TrimSpace(input.Verlust); t != "" {
						if len(t) > 160 {
							t = t[:160]
						}
						g.Verlust = t
					}
					if input.Seq > s.Seq {
						s.Seq = input.Seq
					}
					g.Zuletzt = time.Now()
				}
			} else {
				s := &g.Guest
				veraltet := input.Seq > 0 && s.Seq > 0 && input.Seq < s.Seq
				if !veraltet {
					s.DX = voigtRichtung(input.DX)
					s.DY = voigtRichtung(input.DY)
					if input.Seq > s.Seq {
						s.Seq = input.Seq
					}
					g.Zuletzt = time.Now()
				}
			}
		}
		voigtPruefen(g, jetztMs)

	case "reset":
		g := room.Voigt
		if g == nil {
			fail("Es läuft gerade keine Partie Voigt Zone.", http.StatusNotFound)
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
		g.Level = 1
		g.Punkte = 0
		g.Leben = voigtStartLeben
		g.StartAt = 0
		g.LevelFertigBis = 0
		g.Verlust = ""
		g.Stand = nil
		g.Host = VoigtSitzStand{}
		g.Guest = VoigtSitzStand{}
		g.Erfolg = false
		g.Text = ""
		g.Rev++
		g.Zuletzt = time.Now()

	case "leave":
		g := room.Voigt
		if g == nil {
			break
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.Voigt = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.Voigt
	if g != nil && g.Status == "spiel" {
		voigtPruefen(g, jetztMs)
	}
	ansicht := voigtAnsicht(g)
	du := ""
	if g != nil {
		du = voigtDu(g, input.ID)
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetztMs})
}

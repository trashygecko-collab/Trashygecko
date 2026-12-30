package main

// Gecko Reborn im Connector.
//
// Gecko Reborn rechnet die Welt auf dem Host-Gerät. Der Server führt nur den
// Tisch: wer sitzt, welche Wahl der Host getroffen hat, die letzte Eingabe des
// Gasts und den zuletzt gemeldeten Spielstand. Damit braucht das Spiel selbst
// keinen /api/-Aufruf, und ein kurzer Netzausfall beendet den Einzelspieler
// nicht. Snapshot und Eingabe werden ausschließlich vom jeweiligen Gerät
// angenommen: der Host schreibt den Stand, der Gast schreibt seine Eingabe.

import (
	"encoding/json"
	"io"
	"math"
	"net/http"
	"strings"
	"time"
)

const geckoRebornMaxStand = 1 << 20 // 1 MiB – die Welt ist klein, das reicht dick.

type GeckoRebornSkills map[string]int

type GeckoRebornSitz struct {
	ID        string            `json:"id"`
	Name      string            `json:"name"`
	Rolle     string            `json:"rolle"`
	Begleiter string            `json:"begleiter"`
	Skills    GeckoRebornSkills `json:"skills"`
}

type GeckoRebornEingabe struct {
	Stil       string  `json:"stil,omitempty"`
	Begleiter  string  `json:"begleiter,omitempty"`
	Seq        int64   `json:"seq"`
	X          float64 `json:"x"`
	Y          float64 `json:"y"`
	Winkel     float64 `json:"winkel"`
	Angriff    bool    `json:"angriff"`
	Spezial    bool    `json:"spezial"`
	Ausweichen bool    `json:"ausweichen"`
}

type GeckoRebornGame struct {
	ID             string
	Status         string // lobby, spiel, ergebnis
	HostID         string
	HostName       string
	GuestID        string
	GuestName      string
	HostBegleiter  string
	GuestBegleiter string
	HostSkills     GeckoRebornSkills
	GuestSkills    GeckoRebornSkills
	Stufe          string
	Stil           string
	Seed           uint32
	Rev            int64
	InputSeq       int64
	Input          GeckoRebornEingabe
	Snapshot       json.RawMessage
	Phase          string
	Zuletzt        time.Time
}

type GeckoRebornAnsicht struct {
	ID             string             `json:"id"`
	Status         string             `json:"status"`
	Phase          string             `json:"phase"`
	Rev            int64              `json:"rev"`
	HostID         string             `json:"hostId"`
	GuestID        string             `json:"guestId,omitempty"`
	HostName       string             `json:"hostName"`
	GuestName      string             `json:"guestName,omitempty"`
	HostBegleiter  string             `json:"hostBegleiter,omitempty"`
	GuestBegleiter string             `json:"guestBegleiter,omitempty"`
	HostSkills     GeckoRebornSkills  `json:"hostSkills"`
	GuestSkills    GeckoRebornSkills  `json:"guestSkills"`
	Stufe          string             `json:"stufe"`
	Stil           string             `json:"stil"`
	Seed           uint32             `json:"seed"`
	Spieler        []GeckoRebornSitz  `json:"spieler"`
	Input          GeckoRebornEingabe `json:"input"`
	Snapshot       json.RawMessage    `json:"snapshot,omitempty"`
}

func geckoRebornSkillsLeer() GeckoRebornSkills {
	return GeckoRebornSkills{"leben": 0, "angriff": 0, "verteidigung": 0, "bewegung": 0, "beute": 0}
}

func geckoRebornSkills(d GeckoRebornSkills) GeckoRebornSkills {
	out := geckoRebornSkillsLeer()
	for _, k := range []string{"leben", "angriff", "verteidigung", "bewegung", "beute"} {
		v := d[k]
		if v < 0 {
			v = 0
		}
		if v > 4 {
			v = 4
		}
		out[k] = v
	}
	return out
}

func geckoRebornBegleiter(id string) bool {
	return id == "buffer" || id == "heiler" || id == "schuetzer"
}

func geckoRebornStufe(s string) bool {
	return s == "gemuetlich" || s == "normal" || s == "herausfordernd"
}

func geckoRebornStil(s string) bool {
	return s == "normal" || s == "maedchen" || s == "buben"
}

func geckoRebornSitz(g *GeckoRebornGame, id string) *GeckoRebornSitz {
	if g == nil {
		return nil
	}
	if id == g.HostID {
		return &GeckoRebornSitz{ID: g.HostID, Name: g.HostName, Rolle: "host", Begleiter: g.HostBegleiter, Skills: g.HostSkills}
	}
	if g.GuestID != "" && id == g.GuestID {
		return &GeckoRebornSitz{ID: g.GuestID, Name: g.GuestName, Rolle: "guest", Begleiter: g.GuestBegleiter, Skills: g.GuestSkills}
	}
	return nil
}

func (g *GeckoRebornGame) Spieler() []string {
	return geckoRebornIDs(g)
}

func geckoRebornIDs(g *GeckoRebornGame) []string {
	if g == nil {
		return nil
	}
	ids := []string{g.HostID}
	if g.GuestID != "" {
		ids = append(ids, g.GuestID)
	}
	return ids
}

func geckoRebornAnsicht(g *GeckoRebornGame) *GeckoRebornAnsicht {
	if g == nil {
		return nil
	}
	a := &GeckoRebornAnsicht{
		ID: g.ID, Status: g.Status, Phase: g.Phase, Rev: g.Rev,
		HostID: g.HostID, GuestID: g.GuestID, HostName: g.HostName, GuestName: g.GuestName,
		HostBegleiter: g.HostBegleiter, GuestBegleiter: g.GuestBegleiter,
		HostSkills: geckoRebornSkills(g.HostSkills), GuestSkills: geckoRebornSkills(g.GuestSkills),
		Stufe: g.Stufe, Stil: g.Stil, Seed: g.Seed,
		Input: g.Input, Snapshot: g.Snapshot,
	}
	a.Spieler = append(a.Spieler, GeckoRebornSitz{ID: g.HostID, Name: g.HostName, Rolle: "host", Begleiter: g.HostBegleiter, Skills: a.HostSkills})
	if g.GuestID != "" {
		a.Spieler = append(a.Spieler, GeckoRebornSitz{ID: g.GuestID, Name: g.GuestName, Rolle: "guest", Begleiter: g.GuestBegleiter, Skills: a.GuestSkills})
	}
	return a
}

func geckoRebornNeu(id, hostID, hostName string) *GeckoRebornGame {
	return &GeckoRebornGame{
		ID: id, Status: "invited", HostID: hostID, HostName: hostName,
		HostSkills: geckoRebornSkillsLeer(), GuestSkills: geckoRebornSkillsLeer(),
		Stufe: "normal", Stil: "normal", Zuletzt: time.Now(),
	}
}

func geckoRebornHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.GeckoReborn
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Reborn.", http.StatusNotFound)
			return
		}
		du := ""
		if id == g.HostID {
			du = "host"
		} else if id == g.GuestID {
			du = "guest"
		}
		ansicht := geckoRebornAnsicht(g)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID         string            `json:"id"`
		Token      string            `json:"token"`
		X          float64           `json:"x"`
		Y          float64           `json:"y"`
		Winkel     float64           `json:"winkel"`
		Angriff    bool              `json:"angriff"`
		Spezial    bool              `json:"spezial"`
		Ausweichen bool              `json:"ausweichen"`
		Begleiter  string            `json:"begleiter"`
		Skills     GeckoRebornSkills `json:"skills"`
		Stufe      string            `json:"stufe"`
		Stil       string            `json:"stil"`
		Seed       uint32            `json:"seed"`
		Stand      json.RawMessage   `json:"stand"`
		Snapshot   json.RawMessage   `json:"snapshot"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, geckoRebornMaxStand+4096))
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

	switch action {
	case "create":
		g := room.GeckoReborn
		if g != nil && g.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Es läuft schon eine Partie Gecko Reborn.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == "ergebnis" {
			g = geckoRebornNeu(randomCode(), input.ID, player.Name)
			room.GeckoReborn = g
		}
		g.HostName = player.Name
		g.Zuletzt = time.Now()

	case "join":
		g := room.GeckoReborn
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es steht gerade kein Gecko-Reborn-Tisch offen.", http.StatusConflict)
			return
		}
		if input.ID == g.HostID || input.ID == g.GuestID {
			break
		}
		if g.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID != "" {
			mu.Unlock()
			http.Error(w, "Der Platz ist schon besetzt.", http.StatusConflict)
			return
		}
		g.GuestID = input.ID
		g.GuestName = player.Name
		g.GuestBegleiter = ""
		g.GuestSkills = geckoRebornSkillsLeer()
		g.Zuletzt = time.Now()

	case "settings", "profil":
		g := room.GeckoReborn
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Reborn.", http.StatusNotFound)
			return
		}
		if g.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Die Vorbereitung ist schon vorbei.", http.StatusConflict)
			return
		}
		if input.ID != g.HostID && input.ID != g.GuestID {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		begleiter := strings.ToLower(strings.TrimSpace(input.Begleiter))
		if begleiter != "" && !geckoRebornBegleiter(begleiter) {
			begleiter = ""
		}
		skills := geckoRebornSkills(input.Skills)
		if input.ID == g.HostID {
			g.HostName = player.Name
			g.HostBegleiter = begleiter
			g.HostSkills = skills
			if geckoRebornStufe(input.Stufe) {
				g.Stufe = input.Stufe
			}
			if geckoRebornStil(input.Stil) {
				g.Stil = input.Stil
			}
		} else {
			g.GuestName = player.Name
			g.GuestBegleiter = begleiter
			g.GuestSkills = skills
		}
		g.Zuletzt = time.Now()

	case "start":
		g := room.GeckoReborn
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Reborn.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			mu.Unlock()
			http.Error(w, "Nur der Host startet die Partie.", http.StatusForbidden)
			return
		}
		if g.GuestID == "" {
			mu.Unlock()
			http.Error(w, "Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		if g.Status == "spiel" || g.Status == "ergebnis" {
			break
		}
		if geckoRebornStufe(input.Stufe) {
			g.Stufe = input.Stufe
		}
		if geckoRebornStil(input.Stil) {
			g.Stil = input.Stil
		}
		if input.Seed != 0 {
			g.Seed = input.Seed
		} else if g.Seed == 0 {
			g.Seed = uint32(time.Now().UnixNano())
			if g.Seed == 0 {
				g.Seed = 1
			}
		}
		g.Status = "spiel"
		g.Phase = "spiel"
		g.Rev++
		g.InputSeq = 0
		g.Input = GeckoRebornEingabe{}
		g.Snapshot = nil
		g.Zuletzt = time.Now()

	case "input":
		g := room.GeckoReborn
		if g == nil || g.Status != "spiel" {
			mu.Unlock()
			http.Error(w, "Gerade läuft keine Partie.", http.StatusConflict)
			return
		}
		if input.ID != g.GuestID {
			mu.Unlock()
			http.Error(w, "Nur der Gast schickt Eingaben.", http.StatusForbidden)
			return
		}
		x, y := input.X, input.Y
		l := math.Hypot(x, y)
		if l > 1 {
			x /= l
			y /= l
		}
		if math.IsNaN(x) || math.IsInf(x, 0) || math.IsNaN(y) || math.IsInf(y, 0) {
			x, y = 0, 0
		}
		winkel := input.Winkel
		if math.IsNaN(winkel) || math.IsInf(winkel, 0) {
			winkel = 0
		}
		// Bei Sofortstart kann die Profilphase entfallen. Die erste gültige
		// Wahl pro Lauf bleibt auch bei zusammengefassten Eingaben erhalten.
		profil := g.Input
		if profil.Stil == "" && geckoRebornStil(input.Stil) {
			profil.Stil = input.Stil
			profil.Begleiter = g.GuestBegleiter
			if profil.Begleiter == "" && geckoRebornBegleiter(input.Begleiter) {
				profil.Begleiter = input.Begleiter
			}
		}
		g.InputSeq++
		g.Input = GeckoRebornEingabe{
			Stil: profil.Stil, Begleiter: profil.Begleiter,
			Seq: g.InputSeq, X: x, Y: y, Winkel: winkel,
			Angriff: input.Angriff, Spezial: input.Spezial, Ausweichen: input.Ausweichen,
		}
		g.Zuletzt = time.Now()

	case "snapshot":
		g := room.GeckoReborn
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Reborn.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			mu.Unlock()
			http.Error(w, "Nur der Host schreibt den Spielstand.", http.StatusForbidden)
			return
		}
		if g.Status != "spiel" && g.Status != "ergebnis" {
			mu.Unlock()
			http.Error(w, "Die Partie läuft noch nicht.", http.StatusConflict)
			return
		}
		stand := input.Stand
		if len(stand) == 0 {
			stand = input.Snapshot
		}
		if len(stand) == 0 || len(stand) > geckoRebornMaxStand {
			mu.Unlock()
			http.Error(w, "Der Spielstand fehlt oder ist zu groß.", http.StatusBadRequest)
			return
		}
		var pruefung map[string]any
		if err := json.Unmarshal(stand, &pruefung); err != nil || pruefung == nil {
			mu.Unlock()
			http.Error(w, "Der Spielstand ist kein gültiges Objekt.", http.StatusBadRequest)
			return
		}
		// Ein Stand aus der alten Runde darf die gerade begonnene nicht wieder
		// auf "ergebnis" zurückwerfen. Nach einem Neustart trägt jeder Stand den
		// Seed seiner Welt; passt er nicht, ist er nur noch ein verspäteter Takt.
		if rohSeed, da := pruefung["seed"].(float64); da && g.Seed != 0 && uint32(rohSeed) != g.Seed {
			mu.Unlock()
			http.Error(w, "Der Spielstand gehört zu einer alten Runde.", http.StatusConflict)
			return
		}
		g.Snapshot = append(g.Snapshot[:0], stand...)
		g.Rev++
		if phase, _ := pruefung["phase"].(string); phase != "" {
			g.Phase = phase
			if phase == "ergebnis" {
				g.Status = "ergebnis"
			}
		}
		g.Zuletzt = time.Now()

	case "leave":
		g := room.GeckoReborn
		if g == nil {
			break
		}
		if input.ID != g.HostID && input.ID != g.GuestID {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.GeckoReborn = nil

	case "reset":
		g := room.GeckoReborn
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Reborn.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			mu.Unlock()
			http.Error(w, "Nur der Host eröffnet eine neue Runde.", http.StatusForbidden)
			return
		}
		if g.Status != "ergebnis" {
			mu.Unlock()
			http.Error(w, "Die Runde ist noch nicht vorbei.", http.StatusConflict)
			return
		}
		g.Status = "invited"
		g.Phase = "lobby"
		g.Seed = 0
		g.Rev++
		g.Snapshot = nil
		g.Input = GeckoRebornEingabe{}
		g.Zuletzt = time.Now()

	default:
		mu.Unlock()
		http.Error(w, "Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	ansicht := geckoRebornAnsicht(room.GeckoReborn)
	du := ""
	if ansicht != nil {
		if input.ID == ansicht.HostID {
			du = "host"
		} else if input.ID == ansicht.GuestID {
			du = "guest"
		}
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du})
}

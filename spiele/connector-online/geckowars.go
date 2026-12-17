package main

// Gecko Wars im Connector.
//
// Gecko Wars rechnet die Partie auf dem Host-Gerät. Der Server führt nur den
// Tisch: wer sitzt, der Seed der Runde, der zuletzt gemeldete Spielstand und
// die letzte Eingabe des Gasts. Damit braucht das Spiel im Einzelspieler
// keinen /api/-Aufruf, und ein kurzer Netzausfall beendet die Partie nicht.
// Stand und Eingabe werden ausschließlich vom jeweiligen Gerät angenommen:
// der Host schreibt den Stand, der Gast schreibt seine Züge.

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"time"
)

const geckoWarsMaxStand = 1 << 20 // 1 MiB – der Stand ist klein, das reicht dick.

// GeckoWarsEingabe ist ein Zug des Gasts: zielen, feuern, bewegen, Waffe
// wählen, Zündzeit setzen oder Figur wählen. Der Server liest nur den Namen
// der Aktion und reicht die Daten roh an den Host weiter.
type GeckoWarsEingabe struct {
	Seq    int64           `json:"seq"`
	Aktion string          `json:"aktion"`
	Daten  json.RawMessage `json:"daten,omitempty"`
}

type GeckoWarsSitz struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Rolle string `json:"rolle"`
}

type GeckoWarsGame struct {
	ID        string
	Status    string // invited, spiel, ergebnis
	Phase     string
	HostID    string
	HostName  string
	GuestID   string
	GuestName string
	Stil      string
	Seed      uint32
	Config    json.RawMessage
	Rev       int64
	InputSeq  int64
	Input     GeckoWarsEingabe
	Snapshot  json.RawMessage
	Zuletzt   time.Time
}

type GeckoWarsAnsicht struct {
	ID        string           `json:"id"`
	Status    string           `json:"status"`
	Phase     string           `json:"phase"`
	Rev       int64            `json:"rev"`
	HostID    string           `json:"hostId"`
	GuestID   string           `json:"guestId,omitempty"`
	HostName  string           `json:"hostName"`
	GuestName string           `json:"guestName,omitempty"`
	Stil      string           `json:"stil"`
	Seed      uint32           `json:"seed"`
	Config    json.RawMessage  `json:"config,omitempty"`
	Input     GeckoWarsEingabe `json:"input"`
	Snapshot  json.RawMessage  `json:"snapshot,omitempty"`
	Spieler   []GeckoWarsSitz  `json:"spieler"`
}

func geckoWarsStil(s string) bool {
	return s == "normal" || s == "maedchen" || s == "buben"
}

func geckoWarsAktion(s string) bool {
	switch s {
	case "waehlen", "bewegen", "zielen", "waffe", "zuenden", "feuer":
		return true
	}
	return false
}

func geckoWarsIDs(g *GeckoWarsGame) []string {
	if g == nil {
		return nil
	}
	ids := []string{g.HostID}
	if g.GuestID != "" {
		ids = append(ids, g.GuestID)
	}
	return ids
}

func (g *GeckoWarsGame) Spieler() []string {
	return geckoWarsIDs(g)
}

func geckoWarsAnsicht(g *GeckoWarsGame) *GeckoWarsAnsicht {
	if g == nil {
		return nil
	}
	a := &GeckoWarsAnsicht{
		ID: g.ID, Status: g.Status, Phase: g.Phase, Rev: g.Rev,
		HostID: g.HostID, GuestID: g.GuestID, HostName: g.HostName, GuestName: g.GuestName,
		Stil: g.Stil, Seed: g.Seed, Config: g.Config,
		Input: g.Input, Snapshot: g.Snapshot,
	}
	a.Spieler = append(a.Spieler, GeckoWarsSitz{ID: g.HostID, Name: g.HostName, Rolle: "host"})
	if g.GuestID != "" {
		a.Spieler = append(a.Spieler, GeckoWarsSitz{ID: g.GuestID, Name: g.GuestName, Rolle: "guest"})
	}
	return a
}

func geckoWarsNeu(id, hostID, hostName string) *GeckoWarsGame {
	return &GeckoWarsGame{
		ID: id, Status: "invited", Phase: "lobby",
		HostID: hostID, HostName: hostName,
		Stil: "normal", Zuletzt: time.Now(),
	}
}

func geckoWarsHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.GeckoWars
		if g == nil {
			mu.Unlock()
			jsonResponse(w, map[string]any{"game": nil, "du": ""})
			return
		}
		du := ""
		if id == g.HostID {
			du = "host"
		} else if id == g.GuestID {
			du = "guest"
		}
		ansicht := geckoWarsAnsicht(g)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID       string           `json:"id"`
		Token    string           `json:"token"`
		Stil              string           `json:"stil"`
		FightersPerPlayer int              `json:"fightersPerPlayer"`
		Battle            string           `json:"battle"`
		Karte             string           `json:"map"`
		Arsenal           string           `json:"arsenal"`
		Seed              uint32           `json:"seed"`
		Config   json.RawMessage  `json:"config"`
		Stand    json.RawMessage  `json:"stand"`
		Snapshot json.RawMessage  `json:"snapshot"`
		Eingabe  GeckoWarsEingabe `json:"eingabe"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, geckoWarsMaxStand+4096))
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
		g := room.GeckoWars
		if g != nil && g.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Es läuft schon eine Partie Gecko Wars.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == "ergebnis" {
			g = geckoWarsNeu(randomCode(), input.ID, player.Name)
			room.GeckoWars = g
		}
		g.HostName = player.Name
		g.Zuletzt = time.Now()
		opts := map[string]any{}
		if len(g.Config) > 0 {
			_ = json.Unmarshal(g.Config, &opts)
			if opts == nil {
				opts = map[string]any{}
			}
		}
		if input.FightersPerPlayer >= 1 && input.FightersPerPlayer <= 4 {
			opts["fightersPerPlayer"] = input.FightersPerPlayer
		}
		if input.Battle == "ffa" || input.Battle == "team" {
			opts["battle"] = input.Battle
		}
		switch input.Karte {
		case "zufall", "huegel", "canyon", "inseln", "festung":
			opts["map"] = input.Karte
		}
		switch input.Arsenal {
		case "standard", "heavy", "chaos":
			opts["arsenal"] = input.Arsenal
		}
		if len(opts) > 0 {
			if roh, err := json.Marshal(opts); err == nil {
				g.Config = roh
			}
		}

	case "join":
		g := room.GeckoWars
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es steht gerade kein Gecko-Wars-Tisch offen.", http.StatusConflict)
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
		g.Zuletzt = time.Now()

	case "settings":
		g := room.GeckoWars
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Wars.", http.StatusNotFound)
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
		if input.ID == g.HostID {
			g.HostName = player.Name
			if geckoWarsStil(input.Stil) {
				g.Stil = input.Stil
			}
			if len(input.Config) > 0 {
				var pruefung map[string]any
				if err := json.Unmarshal(input.Config, &pruefung); err == nil && pruefung != nil && len(input.Config) <= 8192 {
					g.Config = append(g.Config[:0], input.Config...)
				}
			}
		} else {
			g.GuestName = player.Name
		}
		g.Zuletzt = time.Now()

	case "start":
		g := room.GeckoWars
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Wars.", http.StatusNotFound)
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
		if geckoWarsStil(input.Stil) {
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
		g.Input = GeckoWarsEingabe{}
		g.Snapshot = nil
		g.Zuletzt = time.Now()

	case "input":
		g := room.GeckoWars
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
		aktion := strings.ToLower(strings.TrimSpace(input.Eingabe.Aktion))
		if !geckoWarsAktion(aktion) {
			mu.Unlock()
			http.Error(w, "Unbekannte Aktion", http.StatusBadRequest)
			return
		}
		daten := input.Eingabe.Daten
		if len(daten) > 4096 {
			mu.Unlock()
			http.Error(w, "Die Eingabe ist zu groß.", http.StatusBadRequest)
			return
		}
		if len(daten) > 0 {
			var pruefung map[string]any
			if err := json.Unmarshal(daten, &pruefung); err != nil || pruefung == nil {
				mu.Unlock()
				http.Error(w, "Die Eingabe ist kein gültiges Objekt.", http.StatusBadRequest)
				return
			}
		}
		g.InputSeq++
		g.Input = GeckoWarsEingabe{Seq: g.InputSeq, Aktion: aktion, Daten: append(json.RawMessage(nil), daten...)}
		g.Rev++
		g.Zuletzt = time.Now()

	case "snapshot":
		g := room.GeckoWars
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Wars.", http.StatusNotFound)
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
		if len(stand) == 0 || len(stand) > geckoWarsMaxStand {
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
		g := room.GeckoWars
		if g == nil {
			break
		}
		if input.ID != g.HostID && input.ID != g.GuestID {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.GeckoWars = nil

	case "reset":
		g := room.GeckoWars
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Gecko Wars.", http.StatusNotFound)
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
		g.Input = GeckoWarsEingabe{}
		g.Zuletzt = time.Now()

	default:
		mu.Unlock()
		http.Error(w, "Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	ansicht := geckoWarsAnsicht(room.GeckoWars)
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

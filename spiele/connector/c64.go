package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

// C64 zu zweit über den Connector.
//
// Jedes Gerät führt seinen eigenen Emulator mit demselben Spielabbild und
// demselben Ausgangszustand aus. Der Connector führt nur den Tisch, verteilt
// die Joystick-Zustände (Spieler 1 → Port 1, Spieler 2 → Port 2) und reicht
// kleine Synchronitätsdaten weiter. Es wird kein Bild übertragen.
//
// Der Kanal (/api/c64/kanal) ist ein eigener WebSocket nur für diesen Tisch:
// Gesendet wird bei Eingabeänderungen, alle paar Sekunden ein kleiner
// Bildschirm-Abgleich und bei Bedarf ein komprimierter Emulator-Schnappschuss
// zur Korrektur. Der Server leitet die Nachrichten nur zwischen den beiden
// Spielern weiter; er speichert den letzten Eingabezustand für die
// Wiederverbindung.

const (
	c64StandardSpiel = "bubble-bobble"
	c64MaxSpieler    = 2
	c64MaxSnapLen    = 900000
)

type C64Spieler struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Port   int    `json:"port"`
	Bits   int    `json:"-"`
	Bereit bool   `json:"-"`
	Hash   string `json:"-"`
}

type C64Game struct {
	ID        string       `json:"id"`
	HostID    string       `json:"hostId"`
	Status    string       `json:"status"` // invited, spiel, ende
	Spieler   []C64Spieler `json:"spieler"`
	Spiel     string       `json:"spiel"`
	Name      string       `json:"name"`
	Runde     int          `json:"runde"`
	Note      string       `json:"note"`
	Meldung   string       `json:"meldung,omitempty"`
	Gestartet time.Time    `json:"-"`
	Tick      int64        `json:"-"`
}

type C64Ansicht struct {
	ID       string       `json:"id"`
	HostID   string       `json:"hostId"`
	Status   string       `json:"status"`
	Spiel    string       `json:"spiel"`
	Name     string       `json:"name"`
	Runde    int          `json:"runde"`
	Note     string       `json:"note"`
	Meldung  string       `json:"meldung,omitempty"`
	Spieler  []C64Spieler `json:"spieler"`
	Du       int          `json:"du"`
	Tick     int64        `json:"tick"`
	Anzahl   int          `json:"anzahl"`
	HostName string       `json:"hostName,omitempty"`
}

type c64KanalNachricht struct {
	T  string `json:"t"`
	B  int    `json:"b,omitempty"`
	R  int    `json:"r,omitempty"`
	H  string `json:"h,omitempty"`
	Z  int    `json:"z,omitempty"`
	D  string `json:"d,omitempty"`
	P  int    `json:"p,omitempty"`
	Da bool   `json:"da,omitempty"`
}

// c64Verbindungen: Raum → Spieler-ID → offener WebSocket.
var c64Verbindungen = map[string]map[string]*wsVerbindung{}

func c64NeuesSpiel(id, hostID, hostName, spiel string) *C64Game {
	if !c64SpielGueltig(spiel) {
		spiel = c64StandardSpiel
	}
	return &C64Game{
		ID:      id,
		HostID:  hostID,
		Status:  "invited",
		Spieler: []C64Spieler{{ID: hostID, Name: hostName, Port: 1}},
		Spiel:   spiel,
		Runde:   0,
		Note:    hostName + " hat einen C64-Tisch geöffnet.",
	}
}

func c64SpielGueltig(s string) bool {
	if len(s) == 0 || len(s) > 40 {
		return false
	}
	for _, r := range s {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r == '-' {
			continue
		}
		return false
	}
	return true
}

func c64Sitz(g *C64Game, id string) int {
	if g == nil {
		return -1
	}
	for i := range g.Spieler {
		if g.Spieler[i].ID == id {
			return i
		}
	}
	return -1
}

func c64IDs(g *C64Game) []string {
	if g == nil {
		return nil
	}
	ids := make([]string, 0, len(g.Spieler))
	for _, p := range g.Spieler {
		ids = append(ids, p.ID)
	}
	return ids
}

func c64Ansicht(g *C64Game, id string) *C64Ansicht {
	if g == nil {
		return nil
	}
	spieler := make([]C64Spieler, 0, len(g.Spieler))
	hostName := ""
	for _, p := range g.Spieler {
		spieler = append(spieler, C64Spieler{ID: p.ID, Name: p.Name, Port: p.Port})
		if p.ID == g.HostID {
			hostName = p.Name
		}
	}
	du := 0
	if i := c64Sitz(g, id); i >= 0 {
		du = g.Spieler[i].Port
	}
	return &C64Ansicht{
		ID: g.ID, HostID: g.HostID, Status: g.Status, Spiel: g.Spiel,
		Name: g.Name, Runde: g.Runde, Note: g.Note, Meldung: g.Meldung,
		Spieler: spieler, Du: du, Tick: g.Tick, Anzahl: len(g.Spieler),
		HostName: hostName,
	}
}

func c64ResetRunde(g *C64Game) {
	for i := range g.Spieler {
		g.Spieler[i].Bits = 0
		g.Spieler[i].Bereit = false
		g.Spieler[i].Hash = ""
	}
}

// c64KanalSenden schickt Text an eine Liste von Verbindungen. Verbindungen
// werden unter mu gesammelt; geschrieben wird danach ohne Sperre.
func c64KanalSenden(code string, an map[string]bool, text string) {
	if text == "" || len(an) == 0 {
		return
	}
	mu.Lock()
	raum := c64Verbindungen[code]
	var ziele []*wsVerbindung
	for id := range an {
		if raum != nil {
			if c, ok := raum[id]; ok && c != nil {
				ziele = append(ziele, c)
			}
		}
	}
	mu.Unlock()
	for _, c := range ziele {
		_ = c.text(text)
	}
}

// c64ZustandMelden schickt allen verbundenen Spielern den neuen Tischstand.
func c64ZustandMelden(code string) {
	mu.Lock()
	room := rooms[code]
	if room == nil || room.C64 == nil || len(c64Verbindungen[code]) == 0 {
		mu.Unlock()
		return
	}
	ziele := map[string]*C64Ansicht{}
	for id := range c64Verbindungen[code] {
		ziele[id] = c64Ansicht(room.C64, id)
	}
	mu.Unlock()
	for id, a := range ziele {
		if a == nil {
			continue
		}
		rumpf, err := json.Marshal(map[string]any{
			"t": "zustand", "id": a.ID, "hostId": a.HostID, "status": a.Status,
			"spiel": a.Spiel, "name": a.Name, "runde": a.Runde, "note": a.Note,
			"meldung": a.Meldung, "spieler": a.Spieler, "du": a.Du, "tick": a.Tick,
			"anzahl": a.Anzahl, "hostName": a.HostName,
		})
		if err == nil {
			c64KanalSenden(code, map[string]bool{id: true}, string(rumpf))
		}
	}
}

func c64SendeAnGegner(code string, g *C64Game, vonID, text string) {
	if g == nil || text == "" {
		return
	}
	ziele := map[string]bool{}
	for _, p := range g.Spieler {
		if p.ID != vonID {
			ziele[p.ID] = true
		}
	}
	c64KanalSenden(code, ziele, text)
}

func c64SendeAnAlle(code string, g *C64Game, text string) {
	if g == nil || text == "" {
		return
	}
	ziele := map[string]bool{}
	for _, p := range g.Spieler {
		ziele[p.ID] = true
	}
	c64KanalSenden(code, ziele, text)
}

// ---------------------------------------------------------------- Endpunkt

func c64Handler(w http.ResponseWriter, r *http.Request) {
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
		game := room.C64
		if game != nil {
			room.cleanPlayers()
		}
		var ansicht *C64Ansicht
		if game != nil {
			ansicht = c64Ansicht(game, id)
		}
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID     string `json:"id"`
		Abbild string `json:"abbild"`
		Text   string `json:"text"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	input.ID = kennung(r)
	if input.ID == "" {
		http.Error(w, "Spielerkennung fehlt", http.StatusUnauthorized)
		return
	}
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

	var antwort *C64Ansicht
	melden := false
	nachricht := ""

	switch action {
	case "create":
		if room.C64 != nil && room.C64.Status != "ende" {
			if c64Sitz(room.C64, input.ID) < 0 {
				mu.Unlock()
				http.Error(w, "Es läuft schon eine C64-Partie.", http.StatusConflict)
				return
			}
			break
		}
		spiel := strings.ToLower(strings.TrimSpace(input.Abbild))
		if !c64SpielGueltig(spiel) {
			spiel = c64StandardSpiel
		}
		room.C64 = c64NeuesSpiel(randomCode(), input.ID, player.Name, spiel)
		melden = true

	case "join":
		game := room.C64
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet kein C64-Tisch auf Mitspieler.", http.StatusConflict)
			return
		}
		if c64Sitz(game, input.ID) < 0 {
			if len(game.Spieler) >= c64MaxSpieler {
				mu.Unlock()
				http.Error(w, "Der C64-Tisch ist voll (zwei Spieler).", http.StatusConflict)
				return
			}
			port := 2
			for _, p := range game.Spieler {
				if p.Port == port {
					port = 1
					break
				}
			}
			game.Spieler = append(game.Spieler, C64Spieler{ID: input.ID, Name: player.Name, Port: port})
			game.Note = player.Name + " sitzt an Joystick-Port " + itoaKlein(port) + ". Der Gastgeber startet."
		}
		melden = true

	case "spiel":
		game := room.C64
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Das Spiel lässt sich nur vor dem Start wechseln.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Nur der Gastgeber wählt das Spiel.", http.StatusForbidden)
			return
		}
		spiel := strings.ToLower(strings.TrimSpace(input.Abbild))
		if !c64SpielGueltig(spiel) {
			mu.Unlock()
			http.Error(w, "Unbekanntes Spielabbild.", http.StatusBadRequest)
			return
		}
		game.Spiel = spiel
		melden = true

	case "start":
		game := room.C64
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet keine C64-Partie auf den Start.", http.StatusConflict)
			return
		}
		if len(game.Spieler) < c64MaxSpieler {
			mu.Unlock()
			http.Error(w, "C64 zu zweit braucht zwei Spieler.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		game.Runde++
		game.Status = "spiel"
		game.Meldung = ""
		game.Note = "Beide Geräte laden dasselbe Spielabbild."
		game.Gestartet = time.Now()
		c64ResetRunde(game)
		game.Tick = time.Now().UnixMilli()
		melden = true

	case "ende":
		game := room.C64
		if game == nil || c64Sitz(game, input.ID) < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if game.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Nur der Gastgeber beendet die Partie.", http.StatusForbidden)
			return
		}
		if game.Status == "spiel" {
			game.Status = "ende"
			game.Meldung = strings.TrimSpace(input.Text)
			if game.Meldung == "" {
				game.Meldung = "Partie beendet."
			}
			c64ResetRunde(game)
			melden = true
		}

	case "reset":
		game := room.C64
		if game == nil || c64Sitz(game, input.ID) < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if game.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Nur der Gastgeber öffnet eine neue Partie.", http.StatusForbidden)
			return
		}
		game.Status = "invited"
		game.Meldung = ""
		game.Note = "Neue Partie – der Gastgeber startet."
		c64ResetRunde(game)
		game.Tick = time.Now().UnixMilli()
		melden = true

	case "ping":
		game := room.C64
		if game == nil || c64Sitz(game, input.ID) < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		game.Tick = time.Now().UnixMilli()
		nachricht = ""

	default:
		mu.Unlock()
		http.Error(w, "Unbekannte Aktion.", http.StatusBadRequest)
		return
	}

	if game := room.C64; game != nil {
		room.LastActive = time.Now()
		antwort = c64Ansicht(game, input.ID)
		game.Tick = time.Now().UnixMilli()
		antwort.Tick = game.Tick
	}
	mu.Unlock()
	if melden {
		c64ZustandMelden(code)
	}
	_ = nachricht
	jsonResponse(w, map[string]any{"game": antwort})
}

// ---------------------------------------------------------------- Kanal

func c64KanalHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	id := kennung(r)
	if code == "" || id == "" {
		http.Error(w, "Spielraum oder Spieler fehlt", http.StatusBadRequest)
		return
	}
	mu.Lock()
	room := rooms[code]
	if room == nil || room.C64 == nil {
		mu.Unlock()
		http.Error(w, "Kein C64-Tisch in diesem Raum.", http.StatusNotFound)
		return
	}
	sitz := c64Sitz(room.C64, id)
	if sitz < 0 {
		mu.Unlock()
		http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
		return
	}
	mu.Unlock()

	conn, err := wsAufwerten(w, r)
	if err != nil {
		http.Error(w, "WebSocket erforderlich", http.StatusBadRequest)
		return
	}

	mu.Lock()
	room = rooms[code]
	if room == nil || room.C64 == nil || c64Sitz(room.C64, id) < 0 {
		mu.Unlock()
		conn.schliessen()
		return
	}
	if raum := c64Verbindungen[code]; raum == nil {
		c64Verbindungen[code] = map[string]*wsVerbindung{id: conn}
	} else {
		if alt := raum[id]; alt != nil && alt != conn {
			alt.schliessen()
		}
		raum[id] = conn
	}
	game := room.C64
	mein := game.Spieler[sitz]
	hallo := map[string]any{
		"t": "hallo", "du": mein.Port, "status": game.Status, "runde": game.Runde,
		"spiel": game.Spiel, "name": game.Name, "hostId": game.HostID,
	}
	gegnerID := ""
	gegnerBits := 0
	gegnerBereit := false
	gegnerDa := false
	for _, p := range game.Spieler {
		if p.ID == id {
			continue
		}
		gegnerID = p.ID
		gegnerBits = p.Bits
		gegnerBereit = p.Bereit
		if raum := c64Verbindungen[code]; raum != nil && raum[p.ID] != nil {
			gegnerDa = true
		}
	}
	hallo["gegnerId"] = gegnerID
	hallo["gegnerBits"] = gegnerBits
	hallo["gegnerBereit"] = gegnerBereit
	hallo["gegnerDa"] = gegnerDa
	ansicht := c64Ansicht(game, id)
	alleIDs := map[string]bool{}
	for _, p := range game.Spieler {
		alleIDs[p.ID] = true
	}
	mu.Unlock()

	_ = antwortJSON(conn, hallo)
	if ansicht != nil {
		rumpf, jerr := json.Marshal(map[string]any{
			"t": "zustand", "id": ansicht.ID, "hostId": ansicht.HostID, "status": ansicht.Status,
			"spiel": ansicht.Spiel, "name": ansicht.Name, "runde": ansicht.Runde, "note": ansicht.Note,
			"meldung": ansicht.Meldung, "spieler": ansicht.Spieler, "du": ansicht.Du, "tick": ansicht.Tick,
			"anzahl": ansicht.Anzahl, "hostName": ansicht.HostName,
		})
		if jerr == nil {
			_ = conn.text(string(rumpf))
		}
	}
	if gegnerID != "" {
		da, _ := json.Marshal(map[string]any{"t": "da", "p": mein.Port, "da": true})
		c64KanalSenden(code, map[string]bool{gegnerID: true}, string(da))
	}
	_ = alleIDs

	for {
		op, daten, err := conn.lesen()
		if err != nil {
			break
		}
		if op == wsClose {
			break
		}
		if op == wsPing {
			_ = conn.schreiben(wsPong, daten)
			continue
		}
		if op != wsText {
			continue
		}
		var m c64KanalNachricht
		if err := json.Unmarshal(daten, &m); err != nil {
			continue
		}
		verarbeiten := func() (text string, ziel string) {
			mu.Lock()
			defer mu.Unlock()
			room := rooms[code]
			if room == nil || room.C64 == nil {
				return "", ""
			}
			g := room.C64
			s := c64Sitz(g, id)
			if s < 0 {
				return "", ""
			}
			ich := &g.Spieler[s]
			switch m.T {
			case "frame":
				// Nur der Gastgeber taktet die beiden Emulatoren. Zwei Joystickmasken
				// und eine optionale Starttaste passen in 13 Bit.
				if g.Status != "spiel" || g.Runde != m.R || g.HostID != id || m.B < 0 || m.B >= 5120 {
					return "", ""
				}
				b, _ := json.Marshal(map[string]any{"t": "frame", "r": m.R, "b": m.B})
				return string(b), "gegner"
			case "i":
				if g.Status != "spiel" || (m.R != 0 && g.Runde != m.R) || m.B < 0 || m.B > 31 {
					return "", ""
				}
				ich.Bits = m.B
				b, _ := json.Marshal(map[string]any{"t": "i", "b": m.B})
				return string(b), "gegner"
			case "h":
				if g.Status != "spiel" || g.HostID != id || g.Runde != m.R || len(m.H) > 64 {
					return "", ""
				}
				ich.Hash = m.H
				b, _ := json.Marshal(map[string]any{"t": "h", "p": ich.Port, "r": m.R, "h": m.H})
				return string(b), "gegner"
			case "r":
				if g.Status != "spiel" || g.Runde != m.R {
					return "", ""
				}
				ich.Bereit = true
				b, _ := json.Marshal(map[string]any{"t": "r", "p": ich.Port, "r": m.R})
				return string(b), "gegner"
			case "sx":
				if g.Status != "spiel" || g.Runde != m.R || g.HostID == id {
					return "", ""
				}
				b, _ := json.Marshal(map[string]any{"t": "sx", "p": ich.Port, "r": m.R})
				return string(b), "gegner"
			case "snap":
				if g.Status != "spiel" || g.Runde != m.R || g.HostID != id || len(m.D) == 0 || len(m.D) > c64MaxSnapLen {
					return "", ""
				}
				rumpf, err := json.Marshal(map[string]any{"t": "snap", "r": m.R, "z": m.Z, "d": m.D})
				if err != nil {
					return "", ""
				}
				return string(rumpf), "gegner"
			case "snapok":
				if g.Status != "spiel" || g.Runde != m.R || g.HostID == id {
					return "", ""
				}
				b, _ := json.Marshal(map[string]any{"t": "snapok", "p": ich.Port, "r": m.R})
				return string(b), "gegner"
			case "go":
				if g.Status != "spiel" || g.Runde != m.R || g.HostID != id {
					return "", ""
				}
				b, _ := json.Marshal(map[string]any{"t": "go", "r": m.R})
				return string(b), "gegner"
			}
			return "", ""
		}
		text, ziel := verarbeiten()
		if text == "" {
			continue
		}
		if ziel == "gegner" {
			mu.Lock()
			var gegner string
			if room := rooms[code]; room != nil && room.C64 != nil {
				for _, p := range room.C64.Spieler {
					if p.ID != id {
						gegner = p.ID
					}
				}
			}
			mu.Unlock()
			if gegner != "" {
				c64KanalSenden(code, map[string]bool{gegner: true}, text)
			}
		}
	}

	// Verbindung aufräumen: nur wenn noch dieselbe Verbindung eingetragen ist.
	mu.Lock()
	if raum := c64Verbindungen[code]; raum != nil && raum[id] == conn {
		delete(raum, id)
		if len(raum) == 0 {
			delete(c64Verbindungen, code)
		}
	}
	var gegner string
	if room := rooms[code]; room != nil && room.C64 != nil {
		if s := c64Sitz(room.C64, id); s >= 0 {
			room.C64.Spieler[s].Bits = 0
			room.C64.Spieler[s].Bereit = false
			room.C64.Spieler[s].Hash = ""
			for _, p := range room.C64.Spieler {
				if p.ID != id {
					gegner = p.ID
				}
			}
		}
	}
	mu.Unlock()
	if gegner != "" {
		weg, _ := json.Marshal(map[string]any{"t": "weg", "p": 0})
		c64KanalSenden(code, map[string]bool{gegner: true}, string(weg))
		null, _ := json.Marshal(map[string]any{"t": "i", "b": 0})
		c64KanalSenden(code, map[string]bool{gegner: true}, string(null))
	}
	conn.schliessen()
}

func antwortJSON(conn *wsVerbindung, wert any) error {
	b, err := json.Marshal(wert)
	if err != nil {
		return err
	}
	return conn.text(string(b))
}

func itoaKlein(n int) string {
	if n == 1 {
		return "1"
	}
	return "2"
}

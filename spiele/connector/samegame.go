package main

// SameGame im Spielraum: zwei Spieler spielen abwechselnd auf demselben Brett.
//
// Der Server führt das vollständige Brett, den aktuellen Spieler und die
// getrennten Punktestände. Jeder Zug wird serverseitig geprüft (Gruppe aus
// mindestens zwei gleichen Steinen, richtiger Spieler am Zug), angewendet und
// als neuer Stand an beide Spieler verteilt. Nachrutschen und Spaltenrücken
// entsprechen den klassischen SameGame-Regeln; Punkte sind (n-2)², ein leeres
// Brett bringt 1000 Punkte extra für den Spieler, der es leert.
//
// Der Raum hält die Partie als room.SameGame. GET liefert jederzeit den
// vollständigen Stand – nach Neuladen oder Verbindungsabbruch geht es mit
// demselben Brett, denselben Punkten und demselben Spieler am Zug weiter.

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"io"
	"math/big"
	"net/http"
	"strings"
	"time"
)

const (
	samegameStatusInvited  = "invited"
	samegameStatusActive   = "active"
	samegameStatusFinished = "finished"
	samegameMaxBodyBytes   = 32 << 10
)

type samegameEinstellungen struct {
	Groesse       string `json:"groesse"`
	Schwierigkeit string `json:"schwierigkeit"`
	Form          string `json:"form"`
	Darstellung   string `json:"darstellung"`
	Thema         string `json:"thema"`
}

type SameGameSpieler struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Rolle  string `json:"rolle"`
	Punkte int    `json:"punkte"`
	Zuege  int    `json:"zuege"`
}

type SameGameGame struct {
	ID            string
	Status        string
	HostID        string
	HostName      string
	GuestID       string
	GuestName     string
	Einstellungen samegameEinstellungen
	Feld          [][]int
	Aktueller     int
	Runde         int
	Zuege         int
	Host          SameGameSpieler
	Guest         SameGameSpieler
	SiegerID      string
	SiegerName    string
	Grund         string
	Text          string
	Rev           int64
	Zuletzt       time.Time
}

type SameGameAnsicht struct {
	ID            string            `json:"id"`
	Status        string            `json:"status"`
	Groesse       string            `json:"groesse"`
	Schwierigkeit string            `json:"schwierigkeit"`
	Form          string            `json:"form"`
	Darstellung   string            `json:"darstellung"`
	Thema         string            `json:"thema"`
	Farben        int               `json:"farben"`
	Spalten       int               `json:"spalten"`
	Zeilen        int               `json:"zeilen"`
	Feld          [][]int           `json:"feld"`
	Runde         int               `json:"runde"`
	Zuege         int               `json:"zuege"`
	Aktueller     int               `json:"aktueller"`
	AktuellerID   string            `json:"aktuellerId"`
	AktuellerName string            `json:"aktuellerName"`
	HostID        string            `json:"hostId"`
	HostName      string            `json:"hostName"`
	GuestID       string            `json:"guestId,omitempty"`
	GuestName     string            `json:"guestName,omitempty"`
	Spieler       []SameGameSpieler `json:"spieler"`
	SiegerID      string            `json:"siegerId"`
	SiegerName    string            `json:"siegerName"`
	Grund         string            `json:"grund"`
	Text          string            `json:"text"`
	Rev           int64             `json:"rev"`
}

type samegameEingabe struct {
	ID            string                 `json:"id"`
	Token         string                 `json:"token"`
	Groesse       string                 `json:"groesse"`
	Schwierigkeit string                 `json:"schwierigkeit"`
	Form          string                 `json:"form"`
	Darstellung   string                 `json:"darstellung"`
	Thema         string                 `json:"thema"`
	Einstellungen *samegameEinstellungen `json:"einstellungen"`
	Z             int                    `json:"z"`
	S             int                    `json:"s"`
	Feld          []int                  `json:"feld"`
}

var samegameGroessen = map[string][2]int{
	"klein":  {8, 8},
	"normal": {12, 10},
	"gross":  {16, 12},
	"extra":  {20, 15},
}

var samegameFarben = map[string]int{
	"einfach":       3,
	"normal":        4,
	"anspruchsvoll": 5,
	"schwer":        6,
}

var samegameFormen = map[string]bool{
	"quadrate": true, "rund": true, "sechseck": true, "raute": true, "stern": true,
}

var samegameDarstellungen = map[string]bool{
	"farben": true, "symbole": true, "kombiniert": true, "muster": true,
}

var samegameThemen = map[string]bool{
	"edelsteine": true, "neon": true, "suessigkeiten": true, "metall": true,
}

func samegameStandardEinstellungen() samegameEinstellungen {
	return samegameEinstellungen{
		Groesse:       "normal",
		Schwierigkeit: "normal",
		Form:          "quadrate",
		Darstellung:   "kombiniert",
		Thema:         "edelsteine",
	}
}

// samegameWaehle prüft einen einzelnen Wert. Leer heißt: bisherigen Wert behalten.
func samegameWaehle(alt, neu string, erlaubt func(string) bool, was string) (string, error) {
	neu = strings.ToLower(strings.TrimSpace(neu))
	if neu == "" {
		return alt, nil
	}
	if !erlaubt(neu) {
		return "", fmt.Errorf("Ungültige Einstellung für %s.", was)
	}
	return neu, nil
}

func samegameGroesseErlaubt(v string) bool { _, ok := samegameGroessen[v]; return ok }
func samegameFarbenErlaubt(v string) bool  { _, ok := samegameFarben[v]; return ok }
func samegameFormErlaubt(v string) bool    { return samegameFormen[v] }
func samegameDarstellungErlaubt(v string) bool {
	return samegameDarstellungen[v]
}
func samegameThemaErlaubt(v string) bool { return samegameThemen[v] }

// samegameEinstellungenAus baut aus dem Aufruf eine geprüfte Einstellung.
// basis ist der bisherige Stand (bei create die Standardwerte). Fehlende
// Felder bleiben aus der Basis erhalten.
func samegameEinstellungenAus(input samegameEingabe, basis samegameEinstellungen) (samegameEinstellungen, error) {
	e := basis
	var werte samegameEinstellungen
	if input.Einstellungen != nil {
		werte = *input.Einstellungen
	}
	// Top-Level-Felder (auto_partie/Register) haben Vorrang vor verschachtelten.
	if strings.TrimSpace(input.Groesse) != "" {
		werte.Groesse = input.Groesse
	}
	if strings.TrimSpace(input.Schwierigkeit) != "" {
		werte.Schwierigkeit = input.Schwierigkeit
	}
	if strings.TrimSpace(input.Form) != "" {
		werte.Form = input.Form
	}
	if strings.TrimSpace(input.Darstellung) != "" {
		werte.Darstellung = input.Darstellung
	}
	if strings.TrimSpace(input.Thema) != "" {
		werte.Thema = input.Thema
	}
	var err error
	if e.Groesse, err = samegameWaehle(e.Groesse, werte.Groesse, samegameGroesseErlaubt, "Groesse"); err != nil {
		return e, err
	}
	if e.Schwierigkeit, err = samegameWaehle(e.Schwierigkeit, werte.Schwierigkeit, samegameFarbenErlaubt, "Schwierigkeit"); err != nil {
		return e, err
	}
	if e.Form, err = samegameWaehle(e.Form, werte.Form, samegameFormErlaubt, "Form"); err != nil {
		return e, err
	}
	if e.Darstellung, err = samegameWaehle(e.Darstellung, werte.Darstellung, samegameDarstellungErlaubt, "Darstellung"); err != nil {
		return e, err
	}
	if e.Thema, err = samegameWaehle(e.Thema, werte.Thema, samegameThemaErlaubt, "Thema"); err != nil {
		return e, err
	}
	return e, nil
}

func samegameName(name, ersatz string) string {
	if strings.TrimSpace(name) == "" {
		return ersatz
	}
	return name
}

func samegameNeu(id, hostID, hostName string, e samegameEinstellungen) *SameGameGame {
	hostName = samegameName(hostName, "Host")
	return &SameGameGame{
		ID:            id,
		Status:        samegameStatusInvited,
		HostID:        hostID,
		HostName:      hostName,
		Einstellungen: e,
		Aktueller:     0,
		Runde:         1,
		Host:          SameGameSpieler{ID: hostID, Name: hostName, Rolle: "host"},
		Guest:         SameGameSpieler{Rolle: "guest"},
		Rev:           1,
		Zuletzt:       time.Now(),
	}
}

func samegameSitz(g *SameGameGame, id string) *SameGameSpieler {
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

func samegameKopieFeld(f [][]int) [][]int {
	if f == nil {
		return nil
	}
	k := make([][]int, len(f))
	for i := range f {
		k[i] = append([]int(nil), f[i]...)
	}
	return k
}

func samegameAnsicht(g *SameGameGame) *SameGameAnsicht {
	if g == nil {
		return nil
	}
	e := g.Einstellungen
	masse := samegameGroessen[e.Groesse]
	if masse[0] == 0 {
		masse = samegameGroessen["normal"]
	}
	farben := samegameFarben[e.Schwierigkeit]
	if farben == 0 {
		farben = 4
	}
	a := &SameGameAnsicht{
		ID:            g.ID,
		Status:        g.Status,
		Groesse:       e.Groesse,
		Schwierigkeit: e.Schwierigkeit,
		Form:          e.Form,
		Darstellung:   e.Darstellung,
		Thema:         e.Thema,
		Farben:        farben,
		Spalten:       masse[0],
		Zeilen:        masse[1],
		Feld:          samegameKopieFeld(g.Feld),
		Runde:         g.Runde,
		Zuege:         g.Zuege,
		Aktueller:     g.Aktueller,
		HostID:        g.HostID,
		HostName:      samegameName(g.HostName, "Host"),
		GuestID:       g.GuestID,
		GuestName:     "",
		SiegerID:      g.SiegerID,
		SiegerName:    g.SiegerName,
		Grund:         g.Grund,
		Text:          g.Text,
		Rev:           g.Rev,
		Spieler:       []SameGameSpieler{},
	}
	h := g.Host
	h.ID = g.HostID
	h.Name = samegameName(h.Name, "Host")
	h.Rolle = "host"
	a.Spieler = append(a.Spieler, h)
	if g.GuestID != "" {
		a.GuestName = samegameName(g.GuestName, "Gast")
		ga := g.Guest
		ga.ID = g.GuestID
		ga.Name = samegameName(ga.Name, "Gast")
		ga.Rolle = "guest"
		a.Spieler = append(a.Spieler, ga)
	}
	if n := len(a.Spieler); n > 0 {
		idx := g.Aktueller
		if idx < 0 || idx >= n {
			idx = 0
		}
		a.Aktueller = idx
		a.AktuellerID = a.Spieler[idx].ID
		a.AktuellerName = a.Spieler[idx].Name
	}
	return a
}

func samegameZufall(farben int) int {
	if farben < 1 {
		farben = 1
	}
	n, err := rand.Int(rand.Reader, big.NewInt(int64(farben)))
	if err != nil {
		return int(time.Now().UnixNano() % int64(farben))
	}
	return int(n.Int64())
}

func samegameGruppe(f [][]int, sp, ze, z0, s0 int) [][2]int {
	if z0 < 0 || z0 >= ze || s0 < 0 || s0 >= sp {
		return nil
	}
	if z0 >= len(f) || s0 >= len(f[z0]) {
		return nil
	}
	farbe := f[z0][s0]
	if farbe < 0 {
		return nil
	}
	gesehen := map[[2]int]bool{{z0, s0}: true}
	stapel := [][2]int{{z0, s0}}
	var liste [][2]int
	for len(stapel) > 0 {
		p := stapel[len(stapel)-1]
		stapel = stapel[:len(stapel)-1]
		liste = append(liste, p)
		for _, d := range [][2]int{{-1, 0}, {1, 0}, {0, -1}, {0, 1}} {
			nz, ns := p[0]+d[0], p[1]+d[1]
			if nz < 0 || nz >= ze || ns < 0 || ns >= sp {
				continue
			}
			if gesehen[[2]int{nz, ns}] {
				continue
			}
			if nz >= len(f) || ns >= len(f[nz]) || f[nz][ns] != farbe {
				continue
			}
			gesehen[[2]int{nz, ns}] = true
			stapel = append(stapel, [2]int{nz, ns})
		}
	}
	return liste
}

func samegameZugMoeglich(f [][]int, sp, ze int) bool {
	gesehen := map[[2]int]bool{}
	for z := 0; z < ze; z++ {
		for s := 0; s < sp; s++ {
			if z >= len(f) || s >= len(f[z]) || f[z][s] < 0 {
				continue
			}
			if gesehen[[2]int{z, s}] {
				continue
			}
			g := samegameGruppe(f, sp, ze, z, s)
			for _, p := range g {
				gesehen[p] = true
			}
			if len(g) >= 2 {
				return true
			}
		}
	}
	return false
}

func samegameNachrutschen(f [][]int, sp, ze int) [][]int {
	neu := make([][]int, ze)
	for z := range neu {
		neu[z] = make([]int, sp)
		for s := range neu[z] {
			neu[z][s] = -1
		}
	}
	zielS := 0
	for s := 0; s < sp; s++ {
		belegt := false
		for z := 0; z < ze; z++ {
			if z < len(f) && s < len(f[z]) && f[z][s] >= 0 {
				belegt = true
				break
			}
		}
		if !belegt {
			continue
		}
		zielZ := ze - 1
		for z := ze - 1; z >= 0; z-- {
			if z < len(f) && s < len(f[z]) && f[z][s] >= 0 {
				neu[zielZ][zielS] = f[z][s]
				zielZ--
			}
		}
		zielS++
	}
	return neu
}

func samegameNeuesFeld(sp, ze, farben int) [][]int {
	var f [][]int
	for versuch := 0; versuch < 30; versuch++ {
		f = make([][]int, ze)
		for z := 0; z < ze; z++ {
			f[z] = make([]int, sp)
			for s := 0; s < sp; s++ {
				f[z][s] = samegameZufall(farben)
			}
		}
		if samegameZugMoeglich(f, sp, ze) {
			return f
		}
	}
	return f
}

func samegameAnzahl(f [][]int) int {
	n := 0
	for _, r := range f {
		for _, v := range r {
			if v >= 0 {
				n++
			}
		}
	}
	return n
}

func samegameStarten(g *SameGameGame) {
	e := g.Einstellungen
	masse := samegameGroessen[e.Groesse]
	if masse[0] == 0 {
		masse = samegameGroessen["normal"]
	}
	farben := samegameFarben[e.Schwierigkeit]
	if farben == 0 {
		farben = 4
	}
	g.Feld = samegameNeuesFeld(masse[0], masse[1], farben)
	g.Status = samegameStatusActive
	g.Aktueller = 0
	g.Zuege = 0
	g.Host.Punkte, g.Host.Zuege = 0, 0
	g.Guest.Punkte, g.Guest.Zuege = 0, 0
	g.Host.ID, g.Host.Name, g.Host.Rolle = g.HostID, samegameName(g.HostName, "Host"), "host"
	g.Guest.ID, g.Guest.Name, g.Guest.Rolle = g.GuestID, samegameName(g.GuestName, "Gast"), "guest"
	g.SiegerID, g.SiegerName, g.Grund, g.Text = "", "", "", ""
	g.Rev++
	g.Zuletzt = time.Now()
}

func samegamePunkteName(g *SameGameGame, idx int) string {
	if idx == 0 {
		return samegameName(g.HostName, "Host")
	}
	return samegameName(g.GuestName, "Gast")
}

// samegameZug führt einen Zug aus. mover ist der Index des ziehenden Spielers.
func samegameZug(g *SameGameGame, mover, z, s int) (bool, string) {
	e := g.Einstellungen
	masse := samegameGroessen[e.Groesse]
	if masse[0] == 0 {
		masse = samegameGroessen["normal"]
	}
	sp, ze := masse[0], masse[1]
	if z < 0 || z >= ze || s < 0 || s >= sp {
		return false, "Feld außerhalb des Bretts."
	}
	gruppe := samegameGruppe(g.Feld, sp, ze, z, s)
	if len(gruppe) == 0 {
		return false, "Dieses Feld ist leer."
	}
	if len(gruppe) < 2 {
		return false, "Mindestens zwei gleiche Steine antippen."
	}
	spieler := &g.Host
	if mover == 1 {
		spieler = &g.Guest
	}
	if spieler.ID == "" {
		return false, "Dieser Platz ist nicht besetzt."
	}
	gewinn := (len(gruppe) - 2) * (len(gruppe) - 2)
	spieler.Punkte += gewinn
	spieler.Zuege++
	g.Zuege++
	for _, p := range gruppe {
		g.Feld[p[0]][p[1]] = -1
	}
	g.Feld = samegameNachrutschen(g.Feld, sp, ze)
	rest := samegameAnzahl(g.Feld)
	beendet := !samegameZugMoeglich(g.Feld, sp, ze)
	if beendet {
		if rest == 0 {
			spieler.Punkte += 1000
		}
		g.Status = samegameStatusFinished
		hostPunkte := g.Host.Punkte
		guestPunkte := g.Guest.Punkte
		switch {
		case hostPunkte > guestPunkte:
			g.SiegerID, g.SiegerName = g.HostID, samegamePunkteName(g, 0)
		case guestPunkte > hostPunkte:
			g.SiegerID, g.SiegerName = g.GuestID, samegamePunkteName(g, 1)
		default:
			g.SiegerID, g.SiegerName = "", ""
		}
		if rest == 0 {
			g.Grund = "brett-leer"
		} else if g.SiegerID == "" {
			g.Grund = "gleichstand"
		} else {
			g.Grund = "keine-zuege"
		}
		switch {
		case g.SiegerID == g.HostID:
			g.Text = fmt.Sprintf("%s gewinnt mit %d zu %d Punkten.", samegamePunkteName(g, 0), hostPunkte, guestPunkte)
		case g.SiegerID == g.GuestID:
			g.Text = fmt.Sprintf("%s gewinnt mit %d zu %d Punkten.", samegamePunkteName(g, 1), guestPunkte, hostPunkte)
		default:
			g.Text = fmt.Sprintf("Unentschieden – beide %d Punkte.", hostPunkte)
		}
		if rest == 0 {
			g.Text = "Brett leer! " + g.Text
		}
	}
	// Nach jedem Zug wechselt der Spieler.
	g.Aktueller = 1 - mover
	g.Rev++
	g.Zuletzt = time.Now()
	return true, ""
}

func samegameHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.SameGame
		if g == nil {
			mu.Unlock()
			jsonResponse(w, map[string]any{"game": nil})
			return
		}
		ansicht := samegameAnsicht(g)
		du := ""
		if s := samegameSitz(g, id); s != nil {
			du = s.Rolle
		}
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input samegameEingabe
	dec := json.NewDecoder(io.LimitReader(r.Body, samegameMaxBodyBytes))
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

	switch action {
	case "create":
		e, err := samegameEinstellungenAus(input, samegameStandardEinstellungen())
		if err != nil {
			fail(err.Error(), http.StatusBadRequest)
			return
		}
		g := room.SameGame
		if g != nil && g.Status != samegameStatusFinished && g.HostID != input.ID {
			fail("In diesem Spielraum läuft bereits eine SameGame-Partie.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == samegameStatusFinished {
			g = samegameNeu(randomCode(), input.ID, player.Name, e)
			room.SameGame = g
		} else {
			g.HostID = input.ID
			g.HostName = player.Name
			g.Host.ID = input.ID
			g.Host.Name = player.Name
			if g.Status == samegameStatusInvited {
				if _, err := samegameEinstellungenAus(input, g.Einstellungen); err == nil {
					g.Einstellungen, _ = samegameEinstellungenAus(input, g.Einstellungen)
				}
			}
			g.Rev++
			g.Zuletzt = time.Now()
		}

	case "join":
		g := room.SameGame
		if g == nil {
			fail("Es steht gerade kein SameGame-Tisch offen.", http.StatusConflict)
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
		if g.Status != samegameStatusInvited {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID != "" {
			fail("Der Platz ist schon besetzt.", http.StatusConflict)
			return
		}
		g.GuestID = input.ID
		g.GuestName = player.Name
		g.Guest = SameGameSpieler{ID: input.ID, Name: player.Name, Rolle: "guest"}
		g.Rev++
		g.Zuletzt = time.Now()

	case "start":
		g := room.SameGame
		if g == nil {
			fail("Es läuft gerade keine Partie SameGame.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status == samegameStatusActive {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		if _, err := samegameEinstellungenAus(input, g.Einstellungen); err == nil {
			g.Einstellungen, _ = samegameEinstellungenAus(input, g.Einstellungen)
		}
		samegameStarten(g)

	case "zug":
		g := room.SameGame
		if g == nil {
			fail("Es läuft gerade keine Partie SameGame.", http.StatusNotFound)
			return
		}
		if samegameSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.Status != samegameStatusActive {
			fail("Die Partie läuft nicht.", http.StatusConflict)
			return
		}
		mover := g.Aktueller
		aktuell := &g.Host
		if mover == 1 {
			aktuell = &g.Guest
		}
		if aktuell.ID != input.ID {
			fail("Du bist nicht am Zug.", http.StatusConflict)
			return
		}
		z, s := input.Z, input.S
		if len(input.Feld) == 2 {
			z, s = input.Feld[0], input.Feld[1]
		}
		if ok, grund := samegameZug(g, mover, z, s); !ok {
			fail(grund, http.StatusConflict)
			return
		}

	case "einstellungen":
		g := room.SameGame
		if g == nil {
			fail("Es läuft gerade keine Partie SameGame.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber ändert die Einstellungen.", http.StatusForbidden)
			return
		}
		if g.Status == samegameStatusActive {
			fail("Die Partie läuft – bitte eine neue Runde starten.", http.StatusConflict)
			return
		}
		e, err := samegameEinstellungenAus(input, g.Einstellungen)
		if err != nil {
			fail(err.Error(), http.StatusBadRequest)
			return
		}
		g.Einstellungen = e
		g.Rev++
		g.Zuletzt = time.Now()

	case "neu", "reset":
		g := room.SameGame
		if g == nil {
			fail("Es läuft gerade keine Partie SameGame.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID {
			fail("Nur der Gastgeber startet eine neue Runde.", http.StatusForbidden)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		e, err := samegameEinstellungenAus(input, g.Einstellungen)
		if err != nil {
			fail(err.Error(), http.StatusBadRequest)
			return
		}
		g.Einstellungen = e
		if g.Runde < 1 {
			g.Runde = 1
		}
		g.Runde++
		samegameStarten(g)

	case "leave":
		g := room.SameGame
		if g == nil {
			break
		}
		if samegameSitz(g, input.ID) == nil {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		room.SameGame = nil

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.SameGame
	ansicht := samegameAnsicht(g)
	du := ""
	if g != nil {
		if s := samegameSitz(g, input.ID); s != nil {
			du = s.Rolle
		}
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du})
}

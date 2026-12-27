package main

// Arkanoid im Connector: kooperativer Zweispieler-Modus auf einem Feld.
//
// Der Gastgeber (Spieler 1, oberer Schläger) führt die gemeinsame Simulation
// für beide Schläger, Bälle, Steine, Extras, Punkte und Leben. Er schickt
// kompakte Zustände über den WebSocket-Kanal; das Gastgerät (Spieler 2,
// unterer Schläger) schickt nur seine Eingaben und zeichnet den Stand des
// Gastgebers. So gibt es genau eine Ballphysik und keine zwei Spielstände.
//
// Der HTTP-Teil führt Tisch, Lobby, Start, Ergebnis und Wiederverbindung.
// Der Kanal (/api/arkanoid/kanal) vermittelt Zustände und Eingaben mit wenig
// Verkehr: 30 kompakte Zustände je Sekunde zum Gast, Eingaben nur bei
// Änderung, dazu seltene vollständige Schlüsselbilder für die Wiederaufnahme.

import (
	"encoding/json"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	arkanoidMaxBodyBytes  = 64 << 10
	arkanoidMaxKanalBytes = 64 << 10
)

type arkanoidKanal struct {
	ws       *wsVerbindung
	rolle    string
	id       string
	stop     chan struct{}
	stopOnce sync.Once
}

func (k *arkanoidKanal) beenden() {
	if k == nil {
		return
	}
	k.stopOnce.Do(func() { close(k.stop) })
}

type ArkanoidSpieler struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Rolle  string `json:"rolle"`
	Online bool   `json:"online"`
}

type ArkanoidAnsicht struct {
	ID        string            `json:"id"`
	Status    string            `json:"status"`
	Runde     int               `json:"runde"`
	Rev       int64             `json:"rev"`
	HostID    string            `json:"hostId"`
	HostName  string            `json:"hostName"`
	GuestID   string            `json:"guestId,omitempty"`
	GuestName string            `json:"guestName,omitempty"`
	Punkte    int               `json:"punkte"`
	Level     int               `json:"level"`
	Leben     int               `json:"leben"`
	Erfolg    bool              `json:"erfolg"`
	Text      string            `json:"text"`
	Spieler   []ArkanoidSpieler `json:"spieler"`
}

type ArkanoidGame struct {
	ID          string
	Status      string // invited, spiel, ergebnis
	HostID      string
	HostName    string
	GuestID     string
	GuestName   string
	Runde       int
	Rev         int64
	Punkte      int
	Level       int
	Leben       int
	Erfolg      bool
	Text        string
	Stand       string // letzter kompakter Zustand des Gastgebers (für den Gast)
	Keyframe    string // letztes vollständiges Schlüsselbild (für den Gastgeber)
	GastEingabe string // letzte Eingabe des Gastes (für den Gastgeber)
	HostKanal   *arkanoidKanal
	GuestKanal  *arkanoidKanal
	Zuletzt     time.Time
}

func arkanoidNeu(id, hostID, hostName string) *ArkanoidGame {
	return &ArkanoidGame{
		ID: id, Status: "invited", HostID: hostID, HostName: hostName,
		Level: 1, Leben: 3, Rev: 1, Zuletzt: time.Now(),
	}
}

func arkanoidIDs(g *ArkanoidGame) []string {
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
func (g *ArkanoidGame) Spieler() []string { return arkanoidIDs(g) }

func arkanoidDu(g *ArkanoidGame, id string) string {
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

func arkanoidAnsicht(g *ArkanoidGame) *ArkanoidAnsicht {
	if g == nil {
		return nil
	}
	a := &ArkanoidAnsicht{
		ID: g.ID, Status: g.Status, Runde: g.Runde, Rev: g.Rev,
		HostID: g.HostID, HostName: g.HostName, GuestID: g.GuestID, GuestName: g.GuestName,
		Punkte: g.Punkte, Level: g.Level, Leben: g.Leben, Erfolg: g.Erfolg, Text: g.Text,
		Spieler: []ArkanoidSpieler{},
	}
	a.Spieler = append(a.Spieler, ArkanoidSpieler{
		ID: g.HostID, Name: g.HostName, Rolle: "host", Online: g.HostKanal != nil,
	})
	if g.GuestID != "" {
		a.Spieler = append(a.Spieler, ArkanoidSpieler{
			ID: g.GuestID, Name: g.GuestName, Rolle: "guest", Online: g.GuestKanal != nil,
		})
	}
	return a
}

func arkanoidSende(k *arkanoidKanal, text string) {
	if k == nil || k.ws == nil {
		return
	}
	_ = k.ws.text(text)
}

func arkanoidHeartbeat(k *arkanoidKanal) {
	if k == nil {
		return
	}
	t := time.NewTicker(1500 * time.Millisecond)
	defer t.Stop()
	for {
		select {
		case <-k.stop:
			return
		case <-t.C:
			if err := k.ws.text(`{"t":"hb"}`); err != nil {
				_ = k.ws.Close()
				return
			}
		}
	}
}

func arkanoidBegrenzen(v, min, max int) int {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

// arkanoidHostStand nimmt den kompakten Zustand des Gastgebers an, aktualisiert
// die Anzeige und schickt ihn an das Gastgerät. Nur der Gastgeber darf senden.
func arkanoidHostStand(code, spielID string, k *arkanoidKanal, daten []byte) {
	if len(daten) > arkanoidMaxKanalBytes {
		return
	}
	var meta struct {
		Ph string `json:"ph"`
		Lv int    `json:"lv"`
		Sc int    `json:"sc"`
		Li int    `json:"li"`
		Et string `json:"et"`
		Eo bool   `json:"eo"`
	}
	if json.Unmarshal(daten, &meta) != nil {
		return
	}
	mu.Lock()
	room := rooms[code]
	if room == nil || room.Arkanoid == nil || room.Arkanoid.ID != spielID {
		mu.Unlock()
		return
	}
	g := room.Arkanoid
	if k == nil || g.HostKanal != k || g.Status != "spiel" {
		mu.Unlock()
		return
	}
	g.Stand = string(daten)
	g.Level = arkanoidBegrenzen(meta.Lv, 1, 50)
	g.Punkte = arkanoidBegrenzen(meta.Sc, 0, 100000000)
	g.Leben = arkanoidBegrenzen(meta.Li, 0, 6)
	if meta.Ph == "ende" || meta.Ph == "gewonnen" {
		g.Status = "ergebnis"
		g.Erfolg = meta.Eo || meta.Ph == "gewonnen"
		if meta.Et != "" {
			g.Text = meta.Et
		} else if g.Erfolg {
			g.Text = "Gewonnen – alle Level gemeinsam zerlegt."
		} else {
			g.Text = "Game Over – keine Leben mehr."
		}
		g.Rev++
	}
	g.Zuletzt = time.Now()
	guest := g.GuestKanal
	mu.Unlock()
	if guest != nil {
		arkanoidSende(guest, string(daten))
	}
}

// arkanoidHostKeyframe speichert das vollständige Schlüsselbild des
// Gastgebers, damit er nach einem Neuladen weitermachen kann.
func arkanoidHostKeyframe(code, spielID string, k *arkanoidKanal, daten []byte) {
	if len(daten) > arkanoidMaxKanalBytes {
		return
	}
	var nachricht struct {
		D json.RawMessage `json:"d"`
	}
	if json.Unmarshal(daten, &nachricht) != nil || len(nachricht.D) == 0 {
		return
	}
	if !json.Valid(nachricht.D) {
		return
	}
	mu.Lock()
	room := rooms[code]
	if room == nil || room.Arkanoid == nil || room.Arkanoid.ID != spielID {
		mu.Unlock()
		return
	}
	g := room.Arkanoid
	if k == nil || g.HostKanal != k || (g.Status != "spiel" && g.Status != "ergebnis") {
		mu.Unlock()
		return
	}
	g.Keyframe = string(nachricht.D)
	g.Zuletzt = time.Now()
	mu.Unlock()
}

// arkanoidGastEingabe reicht die Eingabe des Gastes an den Gastgeber weiter.
func arkanoidGastEingabe(code, spielID string, k *arkanoidKanal, daten []byte) {
	if len(daten) > 4096 {
		return
	}
	mu.Lock()
	room := rooms[code]
	if room == nil || room.Arkanoid == nil || room.Arkanoid.ID != spielID {
		mu.Unlock()
		return
	}
	g := room.Arkanoid
	if k == nil || g.GuestKanal != k || g.Status != "spiel" {
		mu.Unlock()
		return
	}
	g.GastEingabe = string(daten)
	g.Zuletzt = time.Now()
	host := g.HostKanal
	mu.Unlock()
	if host != nil {
		arkanoidSende(host, string(daten))
	}
}

func arkanoidKanalNachricht(code, spielID string, k *arkanoidKanal, daten []byte) {
	var kopf struct {
		T string `json:"t"`
	}
	if len(daten) == 0 || len(daten) > arkanoidMaxKanalBytes || json.Unmarshal(daten, &kopf) != nil {
		return
	}
	switch kopf.T {
	case "s":
		if k.rolle == "host" {
			arkanoidHostStand(code, spielID, k, daten)
		}
	case "k":
		if k.rolle == "host" {
			arkanoidHostKeyframe(code, spielID, k, daten)
		}
	case "i":
		if k.rolle == "guest" {
			arkanoidGastEingabe(code, spielID, k, daten)
		}
	}
}

// arkanoidKanalHandler ist der WebSocket-Kanal für den laufenden Tisch.
func arkanoidKanalHandler(w http.ResponseWriter, r *http.Request) {
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	id := kennung(r)
	if code == "" {
		http.Error(w, "Spielraum-Code fehlt", http.StatusBadRequest)
		return
	}
	if id == "" {
		http.Error(w, "Spielerkennung fehlt", http.StatusUnauthorized)
		return
	}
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
	g := room.Arkanoid
	if g == nil {
		mu.Unlock()
		http.Error(w, "Es läuft gerade keine Partie Arkanoid.", http.StatusNotFound)
		return
	}
	rolle := arkanoidDu(g, id)
	spielID := g.ID
	mu.Unlock()
	if rolle == "" {
		http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
		return
	}

	ws, err := wsAufwerten(w, r)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	k := &arkanoidKanal{ws: ws, rolle: rolle, id: id, stop: make(chan struct{})}

	mu.Lock()
	room = rooms[code]
	if room == nil || room.Arkanoid == nil || room.Arkanoid.ID != spielID {
		mu.Unlock()
		_ = ws.Close()
		return
	}
	g = room.Arkanoid
	var alt *arkanoidKanal
	var partner *arkanoidKanal
	if rolle == "host" {
		alt = g.HostKanal
		g.HostKanal = k
		partner = g.GuestKanal
	} else {
		alt = g.GuestKanal
		g.GuestKanal = k
		partner = g.HostKanal
	}
	g.Zuletzt = time.Now()
	hs := map[string]any{
		"t": "h", "r": rolle, "st": g.Status, "runde": g.Runde, "rev": g.Rev,
		"id": g.ID, "hostName": g.HostName, "guestName": g.GuestName,
		"po": partner != nil,
	}
	if rolle == "host" {
		if g.Keyframe != "" {
			hs["k"] = json.RawMessage(g.Keyframe)
		}
		if g.GastEingabe != "" {
			hs["i"] = json.RawMessage(g.GastEingabe)
		}
	} else if g.Stand != "" {
		hs["s"] = json.RawMessage(g.Stand)
	}
	handschlag, _ := json.Marshal(hs)
	mu.Unlock()

	if alt != nil {
		alt.beenden()
		alt.ws.schliessen()
	}
	_ = ws.text(string(handschlag))
	if partner != nil {
		arkanoidSende(partner, `{"t":"p","r":"`+rolle+`","on":true}`)
	}
	go arkanoidHeartbeat(k)

	for {
		op, daten, err := ws.lesen()
		if err != nil {
			break
		}
		switch op {
		case wsText:
			arkanoidKanalNachricht(code, spielID, k, daten)
		case wsPing:
			_ = ws.schreiben(wsPong, daten)
		case wsClose:
			_ = ws.schreiben(wsClose, daten)
		}
	}
	k.beenden()
	mu.Lock()
	var partnerJetzt *arkanoidKanal
	if r2 := rooms[code]; r2 != nil && r2.Arkanoid != nil && r2.Arkanoid.ID == spielID {
		if k.rolle == "host" && r2.Arkanoid.HostKanal == k {
			r2.Arkanoid.HostKanal = nil
			partnerJetzt = r2.Arkanoid.GuestKanal
		}
		if k.rolle == "guest" && r2.Arkanoid.GuestKanal == k {
			r2.Arkanoid.GuestKanal = nil
			partnerJetzt = r2.Arkanoid.HostKanal
		}
	}
	mu.Unlock()
	_ = ws.Close()
	if partnerJetzt != nil {
		arkanoidSende(partnerJetzt, `{"t":"p","r":"`+k.rolle+`","on":false}`)
	}
}

func arkanoidHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.Arkanoid
		if g == nil {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine Partie Arkanoid.", http.StatusNotFound)
			return
		}
		ansicht := arkanoidAnsicht(g)
		du := arkanoidDu(g, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": time.Now().UnixMilli()})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID string `json:"id"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, arkanoidMaxBodyBytes))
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
	jetzt := time.Now()

	switch action {
	case "create":
		g := room.Arkanoid
		if g != nil && g.HostID != input.ID {
			_, hostDa := room.Players[g.HostID]
			if g.Status == "ergebnis" || !hostDa {
				// Beendete oder verwaiste Partie: Platz fuer einen neuen Tisch.
				g = nil
				room.Arkanoid = nil
			}
		}
		if g != nil && g.HostID != input.ID {
			fail("Es läuft schon eine Partie Arkanoid.", http.StatusConflict)
			return
		}
		if g == nil || g.Status == "ergebnis" {
			g = arkanoidNeu(randomCode(), input.ID, player.Name)
			room.Arkanoid = g
		}
		g.HostName = player.Name
		g.Rev++
		g.Zuletzt = jetzt

	case "join":
		g := room.Arkanoid
		if g == nil {
			fail("Es steht gerade kein Arkanoid-Tisch offen.", http.StatusConflict)
			return
		}
		if input.ID == g.HostID || (g.GuestID != "" && input.ID == g.GuestID) {
			if input.ID == g.HostID {
				g.HostName = player.Name
			} else {
				g.GuestName = player.Name
			}
			g.Rev++
			g.Zuletzt = jetzt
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
		g.Rev++
		g.Zuletzt = jetzt

	case "start", "reset":
		g := room.Arkanoid
		if g == nil {
			fail("Es läuft gerade keine Partie Arkanoid.", http.StatusNotFound)
			return
		}
		if input.ID != g.HostID && !(g.Status == "ergebnis" && g.GuestID != "" && input.ID == g.GuestID) {
			fail("Nur der Gastgeber startet das Spiel.", http.StatusForbidden)
			return
		}
		if g.Status == "spiel" {
			fail("Die Partie läuft bereits.", http.StatusConflict)
			return
		}
		if g.GuestID == "" {
			fail("Es fehlt noch ein Mitspieler.", http.StatusConflict)
			return
		}
		g.Runde++
		g.Status = "spiel"
		g.Punkte = 0
		g.Level = 1
		g.Leben = 3
		g.Erfolg = false
		g.Text = ""
		g.Stand = ""
		g.Keyframe = ""
		g.GastEingabe = ""
		g.Rev++
		g.Zuletzt = jetzt
		host, guest := g.HostKanal, g.GuestKanal
		nachricht := `{"t":"z","runde":` + strconv.Itoa(g.Runde) + `,"status":"spiel","rev":` + strconv.FormatInt(g.Rev, 10) + `}`
		ansicht := arkanoidAnsicht(g)
		du := arkanoidDu(g, input.ID)
		mu.Unlock()
		arkanoidSende(host, nachricht)
		arkanoidSende(guest, nachricht)
		jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetzt.UnixMilli()})
		return

	case "leave", "verlassen":
		g := room.Arkanoid
		if g == nil {
			break
		}
		if input.ID != g.HostID && (g.GuestID == "" || input.ID != g.GuestID) {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		host, guest := g.HostKanal, g.GuestKanal
		room.Arkanoid = nil
		mu.Unlock()
		text := `{"t":"e","text":"Die Partie Arkanoid wurde beendet."}`
		arkanoidSende(host, text)
		arkanoidSende(guest, text)
		if host != nil {
			host.beenden()
			host.ws.schliessen()
		}
		if guest != nil {
			guest.beenden()
			guest.ws.schliessen()
		}
		jsonResponse(w, map[string]any{"game": nil, "du": "", "jetzt": jetzt.UnixMilli()})
		return

	default:
		fail("Unbekannte Aktion", http.StatusBadRequest)
		return
	}

	g := room.Arkanoid
	ansicht := arkanoidAnsicht(g)
	du := ""
	if g != nil {
		du = arkanoidDu(g, input.ID)
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": ansicht, "du": du, "jetzt": jetzt.UnixMilli()})
}

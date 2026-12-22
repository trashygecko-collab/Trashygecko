package main

// Doppelkopf online (spiele/kartenspiele/doppelkopf).
//
// Die Regeln stehen genau einmal im lokalen Regelmodul regeln.js; der
// Connector lädt es in eine goja-Maschine. In Go steht keine Regel-Logik:
// Jede Aktion (Vorbehalt, Gesund, Ansage, Absage, Karte) wird über
// DoppelkopfRegeln geprüft. Bots gibt es nur lokal im Browser (bot.js); der
// Connector lädt bot.js nicht.
// Der vollständige Zustand bleibt in der Maschine; jeder Spieler bekommt nur
// das, was R.sicht(state, sitz) freigibt (eigene Hand, eigene Rolle, bekannte
// Partner und Gegner, offene Ansagen). Bei einer stillen Hochzeit sieht jeder
// andere ein Normalspiel.
//
// Ein Tisch hat genau vier Sitze. Menschliche Spieler treten über join bei.
// Computergegner sind im Online-Raum gesperrt (withIdentity in server.go und
// die bestehenden Tests dazu); Doppelkopf wird online deshalb mit vier Menschen
// gespielt, gegen drei Bots lokal am Gerät.
//
// Alle Zugriffe auf die Partie laufen unter mu; die Partie hat keine eigene
// Sperre. Nie eine Funktion aus dieser Datei ohne mu aufrufen.

import (
	"crypto/rand"
	"encoding/binary"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/dop251/goja"
)

const (
	doppelkopfSpieler = 4
	doppelkopfRunden  = 12
)

type DoppelkopfSitz struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type DoppelkopfGame struct {
	ID     string
	HostID string
	Seats  []DoppelkopfSitz
	Runden int
	Status string // invited, active, finished
	vm     *goja.Runtime
	regeln goja.Value
	state  goja.Value
}

func doppelkopfDateiPfad(name string) (string, error) {
	var kandidaten []string
	if home != "" {
		kandidaten = append(kandidaten, filepath.Join(home, "spiele", "kartenspiele", "doppelkopf", name))
	}
	if hier, err := os.Getwd(); err == nil {
		kandidaten = append(kandidaten,
			filepath.Join(hier, "..", "kartenspiele", "doppelkopf", name),
			filepath.Join(hier, "spiele", "kartenspiele", "doppelkopf", name),
			filepath.Join(hier, "kartenspiele", "doppelkopf", name))
	}
	for _, k := range kandidaten {
		if info, err := os.Stat(k); err == nil && !info.IsDir() {
			return k, nil
		}
	}
	return "", errors.New("Doppelkopf-Modul " + name + " nicht gefunden")
}

func doppelkopfSaat() int64 {
	var b [8]byte
	if _, err := rand.Read(b[:]); err != nil {
		return time.Now().UnixNano()
	}
	return int64(binary.LittleEndian.Uint64(b[:]) >> 1)
}

func doppelkopfRegelnLaden(g *DoppelkopfGame) error {
	rpfad, err := doppelkopfDateiPfad("regeln.js")
	if err != nil {
		return err
	}
	rquelle, err := os.ReadFile(rpfad)
	if err != nil {
		return err
	}
	vm := goja.New()
	if _, err = vm.RunString(wuerfelUmgebung); err != nil {
		return err
	}
	if _, err = vm.RunString(string(rquelle)); err != nil {
		return err
	}
	reg := vm.Get("DoppelkopfRegeln")
	if reg == nil || goja.IsUndefined(reg) || goja.IsNull(reg) {
		return errors.New("Doppelkopf-Regelmodul meldet sich nicht an")
	}
	g.vm = vm
	g.regeln = reg
	return nil
}

func (g *DoppelkopfGame) fn(name string) (goja.Callable, error) {
	if g == nil || g.vm == nil || g.regeln == nil {
		return nil, errors.New("Regelmodul nicht geladen")
	}
	f, ok := goja.AssertFunction(g.regeln.ToObject(g.vm).Get(name))
	if !ok {
		return nil, errors.New("Regelmodul hat kein " + name)
	}
	return f, nil
}

func (g *DoppelkopfGame) ruf(name string, args ...any) (goja.Value, error) {
	f, err := g.fn(name)
	if err != nil {
		return nil, err
	}
	werte := make([]goja.Value, len(args))
	for i, a := range args {
		werte[i] = g.vm.ToValue(a)
	}
	return f(g.regeln, werte...)
}

// doppelkopfErgebnis liest {ok, fehler} aus einer Regelantwort.
func doppelkopfErgebnis(g *DoppelkopfGame, res goja.Value) (bool, string) {
	if res == nil || goja.IsUndefined(res) || goja.IsNull(res) {
		return false, "Das ist gerade nicht möglich."
	}
	o := res.ToObject(g.vm)
	if v := o.Get("ok"); v != nil && !goja.IsUndefined(v) && !goja.IsNull(v) {
		if b, ok := v.Export().(bool); ok && b {
			return true, ""
		}
	}
	fehler := "Das ist gerade nicht möglich."
	if f := o.Get("fehler"); f != nil && !goja.IsUndefined(f) && !goja.IsNull(f) {
		if s := strings.TrimSpace(f.String()); s != "" {
			fehler = s
		}
	}
	return false, fehler
}

func (g *DoppelkopfGame) rufState(name string, args ...any) (bool, string) {
	if g == nil || g.state == nil {
		return false, "Es läuft gerade keine Doppelkopf-Runde."
	}
	alle := append([]any{g.state}, args...)
	res, err := g.ruf(name, alle...)
	if err != nil {
		return false, "Die Regelprüfung ist fehlgeschlagen."
	}
	ok, fehler := doppelkopfErgebnis(g, res)
	if ok {
		g.statusNachziehen()
	}
	return ok, fehler
}

func (g *DoppelkopfGame) statusNachziehen() {
	if g == nil || g.state == nil || g.vm == nil {
		return
	}
	ph := g.state.ToObject(g.vm).Get("phase")
	if ph != nil && !goja.IsUndefined(ph) && !goja.IsNull(ph) && ph.String() == "ende" {
		g.Status = "finished"
	} else {
		g.Status = "active"
	}
}

func (g *DoppelkopfGame) sitz(id string) int {
	for i, s := range g.Seats {
		if s.ID == id {
			return i
		}
	}
	return -1
}

func (g *DoppelkopfGame) hostNachruecken() {
	if len(g.Seats) == 0 {
		g.HostID = ""
		return
	}
	if g.HostID == "" || g.sitz(g.HostID) < 0 {
		g.HostID = g.Seats[0].ID
	}
}

// doppelkopfNeuesSpiel baut den Zustand aus den Sitzen. Die Regeln legen
// Karten, Geber, Vorhand und Phasen an; alle vier Sitze sind Menschen.
func doppelkopfNeuesSpiel(g *DoppelkopfGame) error {
	if err := doppelkopfRegelnLaden(g); err != nil {
		return err
	}
	namen := make([]string, len(g.Seats))
	for i, s := range g.Seats {
		namen[i] = s.Name
	}
	bots := make([]bool, len(g.Seats))
	opts := g.vm.NewObject()
	_ = opts.Set("seed", doppelkopfSaat())
	_ = opts.Set("namen", g.vm.ToValue(namen))
	_ = opts.Set("bots", g.vm.ToValue(bots))
	_ = opts.Set("runden", g.Runden)
	res, err := g.ruf("neuesSpiel", opts)
	if err != nil || res == nil || goja.IsUndefined(res) || goja.IsNull(res) {
		return errors.New("neues Spiel ließ sich nicht anlegen")
	}
	g.state = res
	arr := g.state.ToObject(g.vm).Get("spieler")
	if arr != nil && !goja.IsUndefined(arr) && !goja.IsNull(arr) {
		a := arr.ToObject(g.vm)
		for i := range g.Seats {
			pv := a.Get(strconv.Itoa(i))
			if pv == nil || goja.IsUndefined(pv) || goja.IsNull(pv) {
				continue
			}
			p := pv.ToObject(g.vm)
			_ = p.Set("name", g.Seats[i].Name)
		}
	}
	g.Status = "active"
	g.statusNachziehen()
	return nil
}

func doppelkopfJson(vm *goja.Runtime, wert goja.Value) ([]byte, bool) {
	if vm == nil || wert == nil || goja.IsUndefined(wert) || goja.IsNull(wert) {
		return nil, false
	}
	fn, ok := goja.AssertFunction(vm.Get("JSON").ToObject(vm).Get("stringify"))
	if !ok {
		return nil, false
	}
	out, err := fn(goja.Undefined(), wert)
	if err != nil || out == nil || goja.IsUndefined(out) {
		return nil, false
	}
	text := out.String()
	if text == "" || text == "null" {
		return nil, false
	}
	return []byte(text), true
}

// doppelkopfSicht liefert die Antwort für einen Spieler. In der Lobby (invited)
// gibt es noch keinen Zustand, nur Sitze und Einstellungen. Läuft die Runde,
// kommt die Sicht direkt aus R.sicht(state, sitz); Metadaten werden ergänzt.
func doppelkopfSicht(g *DoppelkopfGame, id string) map[string]any {
	if g == nil {
		return nil
	}
	if g.state == nil || g.Status == "invited" {
		return map[string]any{
			"id": g.ID, "hostId": g.HostID, "status": "invited",
			"runden": g.Runden,
			"seats":  append([]DoppelkopfSitz(nil), g.Seats...),
		}
	}
	sitz := g.sitz(id)
	if sitz < 0 {
		return map[string]any{
			"id": g.ID, "hostId": g.HostID, "status": g.Status,
			"runden": g.Runden,
			"seats":  append([]DoppelkopfSitz(nil), g.Seats...),
		}
	}
	res, err := g.ruf("sicht", g.state, sitz)
	if err != nil {
		return nil
	}
	roh, ok := doppelkopfJson(g.vm, res)
	if !ok {
		return nil
	}
	var sicht map[string]any
	if err := json.Unmarshal(roh, &sicht); err != nil {
		return nil
	}
	sicht["id"] = g.ID
	sicht["hostId"] = g.HostID
	sicht["seats"] = append([]DoppelkopfSitz(nil), g.Seats...)
	if ph, _ := sicht["phase"].(string); ph == "ende" {
		sicht["status"] = "finished"
	} else {
		sicht["status"] = "active"
	}
	return sicht
}

func doppelkopfRemoveSeat(g *DoppelkopfGame, id, name string) (bool, bool, int) {
	if g == nil {
		return false, false, 0
	}
	idx := g.sitz(id)
	if idx < 0 {
		return false, false, len(g.Seats)
	}
	// Läuft oder endete die Partie, wird sie mit dem Platz beendet: Der
	// Regelzustand kennt keine Lücke in der Sitzreihenfolge. In der Lobby
	// kann der Rest warten, der Gastgeber rückt nach.
	if g.Status != "invited" {
		g.Seats = nil
		return true, true, 0
	}
	g.Seats = append(g.Seats[:idx], g.Seats[idx+1:]...)
	if len(g.Seats) == 0 {
		return true, true, 0
	}
	g.hostNachruecken()
	return true, false, len(g.Seats)
}

func doppelkopfSpielerUmbenennen(g *DoppelkopfGame, id, neu string) {
	if g == nil || id == "" || neu == "" {
		return
	}
	idx := g.sitz(id)
	if idx < 0 {
		return
	}
	g.Seats[idx].Name = neu
	if g.state == nil || g.vm == nil {
		return
	}
	spieler := g.state.ToObject(g.vm).Get("spieler")
	if spieler == nil || goja.IsUndefined(spieler) || goja.IsNull(spieler) {
		return
	}
	platz := spieler.ToObject(g.vm).Get(strconv.Itoa(idx))
	if platz == nil || goja.IsUndefined(platz) || goja.IsNull(platz) {
		return
	}
	_ = platz.ToObject(g.vm).Set("name", neu)
}

func doppelkopfStateFeld(g *DoppelkopfGame, name string) string {
	if g == nil || g.state == nil || g.vm == nil {
		return ""
	}
	v := g.state.ToObject(g.vm).Get(name)
	if v == nil || goja.IsUndefined(v) || goja.IsNull(v) {
		return ""
	}
	return v.String()
}

func doppelkopfHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.Doppelkopf
		if g == nil {
			mu.Unlock()
			jsonResponse(w, map[string]any{"game": nil})
			return
		}
		if g.sitz(id) < 0 && g.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		sicht := doppelkopfSicht(g, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": sicht})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID       string `json:"id"`
		Runden   int    `json:"runden"`
		Spielart string `json:"spielart"`
		Trumpf   string `json:"trumpf"`
		Farbe    string `json:"farbe"`
		Karte    string `json:"karte"`
		Ansage   string `json:"ansage"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	input.ID = kennung(r)
	aktion := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("action")))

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

	fail := func(message string, status int) {
		mu.Unlock()
		http.Error(w, message, status)
	}

	game := room.Doppelkopf
	if game != nil && game.state != nil {
		game.statusNachziehen()
	}

	switch aktion {
	case "create":
		if game != nil && game.Status != "finished" {
			fail("An diesem Tisch läuft schon eine Doppelkopf-Runde.", http.StatusConflict)
			return
		}
		runden := input.Runden
		if runden == 0 {
			runden = doppelkopfRunden
		}
		if runden < 1 || runden > 36 {
			fail("Die Rundenzahl muss zwischen 1 und 36 liegen.", http.StatusBadRequest)
			return
		}
		room.Doppelkopf = &DoppelkopfGame{
			ID: randomCode(), HostID: input.ID,
			Seats:  []DoppelkopfSitz{{ID: input.ID, Name: player.Name}},
			Runden: runden, Status: "invited",
		}
		game = room.Doppelkopf
		room.addMessage(Message{
			Name: player.Name, Text: "eröffnet eine Doppelkopf-Runde – vier Spieler, mitspielen über die Spielkarte.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "join":
		if game == nil || game.Status != "invited" {
			fail("Es läuft gerade keine offene Doppelkopf-Runde.", http.StatusConflict)
			return
		}
		if game.sitz(input.ID) >= 0 {
			break
		}
		if len(game.Seats) >= doppelkopfSpieler {
			fail("Diese Doppelkopf-Runde ist voll (genau 4 Spieler).", http.StatusConflict)
			return
		}
		game.Seats = append(game.Seats, DoppelkopfSitz{ID: input.ID, Name: player.Name})
		room.addMessage(Message{
			Name: player.Name, Text: "setzt sich zur Doppelkopf-Runde.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "start":
		if game == nil || game.Status != "invited" {
			fail("Es wartet keine Doppelkopf-Runde auf den Start.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			fail("Nur der Gastgeber kann die Runde starten.", http.StatusForbidden)
			return
		}
		if len(game.Seats) != doppelkopfSpieler {
			fail("Doppelkopf wird mit genau vier Spielern gespielt.", http.StatusConflict)
			return
		}
		if err := doppelkopfNeuesSpiel(game); err != nil {
			fail("Doppelkopf lässt sich nicht starten: "+err.Error(), http.StatusInternalServerError)
			return
		}
		room.addMessage(Message{
			Name: player.Name, Text: "startet die Doppelkopf-Runde.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "leave":
		if game == nil {
			break
		}
		if game.sitz(input.ID) < 0 {
			break
		}
		_, fertig, anzahl := doppelkopfRemoveSeat(game, input.ID, player.Name)
		if fertig || anzahl < doppelkopfSpieler {
			room.Doppelkopf = nil
			game = nil
			room.addMessage(Message{
				Name: player.Name, Text: "verlässt den Doppelkopf-Tisch – die Runde wird aufgelöst.",
				Time: uhrzeit(time.Now()), SenderID: input.ID,
			})
		}

	case "close":
		if game == nil {
			break
		}
		if game.HostID != input.ID {
			fail("Nur der Gastgeber kann den Doppelkopf-Tisch auflösen.", http.StatusForbidden)
			return
		}
		room.Doppelkopf = nil
		game = nil
		room.addMessage(Message{
			Name: player.Name, Text: "löst den Doppelkopf-Tisch auf.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "reset", "neuepartie":
		if game == nil || game.Status != "finished" {
			fail("Eine neue Partie gibt es erst nach Spielende.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			fail("Nur der Gastgeber kann eine neue Partie eröffnen.", http.StatusForbidden)
			return
		}
		fresh := &DoppelkopfGame{
			ID: game.ID, HostID: game.HostID,
			Seats:  append([]DoppelkopfSitz(nil), game.Seats...),
			Runden: game.Runden, Status: "invited",
		}
		room.Doppelkopf = fresh
		game = fresh
		room.addMessage(Message{
			Name: player.Name, Text: "eröffnet eine neue Doppelkopf-Partie.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "naechsterunde":
		if game == nil || game.Status != "active" {
			fail("Es läuft gerade keine aktive Doppelkopf-Runde.", http.StatusConflict)
			return
		}
		if game.sitz(input.ID) < 0 {
			fail("Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		if game.HostID != input.ID {
			fail("Nur der Gastgeber kann die nächste Runde beginnen.", http.StatusForbidden)
			return
		}
		if ok, meldung := game.rufState("naechsteRunde"); !ok {
			fail(meldung, http.StatusConflict)
			return
		}
		room.addMessage(Message{
			Name: player.Name, Text: "beginnt die nächste Doppelkopf-Runde.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "vorbehalt", "gesund", "ansage", "karte", "spielen":
		if game == nil || game.Status != "active" {
			fail("Es läuft gerade keine aktive Doppelkopf-Runde.", http.StatusConflict)
			return
		}
		seat := game.sitz(input.ID)
		if seat < 0 {
			fail("Du sitzt nicht an diesem Doppelkopf-Tisch.", http.StatusForbidden)
			return
		}
		var okAct bool
		var meldung string
		switch aktion {
		case "vorbehalt":
			art := strings.ToLower(strings.TrimSpace(input.Spielart))
			trumpf := strings.ToLower(strings.TrimSpace(input.Trumpf))
			if art == "" {
				art = "gesund"
			}
			if trumpf == "" {
				okAct, meldung = game.rufState("vorbehalt", seat, art, nil)
			} else {
				okAct, meldung = game.rufState("vorbehalt", seat, art, trumpf)
			}
		case "gesund":
			okAct, meldung = game.rufState("vorbehalt", seat, "gesund", nil)
		case "ansage":
			okAct, meldung = game.rufState("ansage", seat, strings.ToLower(strings.TrimSpace(input.Ansage)))
		case "karte", "spielen":
			okAct, meldung = game.rufState("karteSpielen", seat, strings.TrimSpace(input.Karte))
		}
		if !okAct {
			fail(meldung, http.StatusConflict)
			return
		}
		if game.Status == "finished" || doppelkopfStateFeld(game, "phase") == "runde" || doppelkopfStateFeld(game, "phase") == "ende" {
			room.addMessage(Message{
				Name: player.Name, Text: "beendet die Doppelkopf-Runde.",
				Time: uhrzeit(time.Now()), SenderID: input.ID,
			})
		}

	default:
		fail("Unbekannte Doppelkopf-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	var sicht map[string]any
	if room.Doppelkopf != nil {
		sicht = doppelkopfSicht(room.Doppelkopf, input.ID)
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": sicht})
}

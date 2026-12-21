package main

// Skat online (spiele/kartenspiele/skat).
//
// Die Regeln stehen genau einmal im lokalen Regelmodul regeln.js; der
// Connector lädt es in eine goja-Maschine. In Go steht keine Regel-Logik:
// Jede Aktion wird über SkatRegeln geprüft. Bots gibt es nur lokal im Browser
// (bot.js); der Connector lädt bot.js nicht.
// Der vollständige Zustand bleibt in der Maschine; jeder Spieler bekommt nur
// das, was R.sicht(state, sitz) freigibt (eigene Hand, kein Skat, keine
// fremden Hände).
//
// Ein Tisch hat genau drei Sitze. Menschliche Spieler treten über join bei.
// Computergegner sind im Online-Raum gesperrt (withIdentity in server.go und
// die bestehenden Tests dazu); Skat wird online deshalb mit drei Menschen
// gespielt, gegen zwei Bots lokal am Gerät.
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
	skatSpieler = 3
	skatRunden  = 12
)

type SkatSitz struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type SkatGame struct {
	ID     string
	HostID string
	Seats  []SkatSitz
	Runden int
	Ramsch bool
	Status string // invited, active, finished
	vm     *goja.Runtime
	regeln goja.Value
	state  goja.Value
}

func skatDateiPfad(name string) (string, error) {
	var kandidaten []string
	if home != "" {
		kandidaten = append(kandidaten, filepath.Join(home, "spiele", "kartenspiele", "skat", name))
	}
	if hier, err := os.Getwd(); err == nil {
		kandidaten = append(kandidaten,
			filepath.Join(hier, "..", "kartenspiele", "skat", name),
			filepath.Join(hier, "spiele", "kartenspiele", "skat", name),
			filepath.Join(hier, "kartenspiele", "skat", name))
	}
	for _, k := range kandidaten {
		if info, err := os.Stat(k); err == nil && !info.IsDir() {
			return k, nil
		}
	}
	return "", errors.New("Skat-Modul " + name + " nicht gefunden")
}

func skatSaat() int64 {
	var b [8]byte
	if _, err := rand.Read(b[:]); err != nil {
		return time.Now().UnixNano()
	}
	return int64(binary.LittleEndian.Uint64(b[:]) >> 1)
}

func skatRegelnLaden(g *SkatGame) error {
	rpfad, err := skatDateiPfad("regeln.js")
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
	reg := vm.Get("SkatRegeln")
	if reg == nil || goja.IsUndefined(reg) || goja.IsNull(reg) {
		return errors.New("Skat-Regelmodul meldet sich nicht an")
	}
	g.vm = vm
	g.regeln = reg
	return nil
}

func (g *SkatGame) fn(name string) (goja.Callable, error) {
	if g == nil || g.vm == nil || g.regeln == nil {
		return nil, errors.New("Regelmodul nicht geladen")
	}
	f, ok := goja.AssertFunction(g.regeln.ToObject(g.vm).Get(name))
	if !ok {
		return nil, errors.New("Regelmodul hat kein " + name)
	}
	return f, nil
}

func (g *SkatGame) ruf(name string, args ...any) (goja.Value, error) {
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

// skatErgebnis liest {ok, fehler} aus einer Regelantwort.
func skatErgebnis(g *SkatGame, res goja.Value) (bool, string) {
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

func (g *SkatGame) rufState(name string, args ...any) (bool, string) {
	if g == nil || g.state == nil {
		return false, "Es läuft gerade keine Skat-Runde."
	}
	alle := append([]any{g.state}, args...)
	res, err := g.ruf(name, alle...)
	if err != nil {
		return false, "Die Regelprüfung ist fehlgeschlagen."
	}
	ok, fehler := skatErgebnis(g, res)
	if ok {
		g.statusNachziehen()
	}
	return ok, fehler
}

func (g *SkatGame) statusNachziehen() {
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

func (g *SkatGame) sitz(id string) int {
	for i, s := range g.Seats {
		if s.ID == id {
			return i
		}
	}
	return -1
}

func (g *SkatGame) hostNachruecken() {
	if len(g.Seats) == 0 {
		g.HostID = ""
		return
	}
	if g.HostID == "" || g.sitz(g.HostID) < 0 {
		g.HostID = g.Seats[0].ID
	}
}

// skatNeuesSpiel baut den Zustand aus den Sitzen. Die Regeln legen Karten,
// Geber, Vorhand und Phasen an; alle drei Sitze sind Menschen.
func skatNeuesSpiel(g *SkatGame) error {
	if err := skatRegelnLaden(g); err != nil {
		return err
	}
	namen := make([]string, len(g.Seats))
	for i, s := range g.Seats {
		namen[i] = s.Name
	}
	bots := make([]bool, len(g.Seats))
	opts := g.vm.NewObject()
	_ = opts.Set("seed", skatSaat())
	_ = opts.Set("namen", g.vm.ToValue(namen))
	_ = opts.Set("bots", g.vm.ToValue(bots))
	_ = opts.Set("ramsch", g.Ramsch)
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

func skatJson(vm *goja.Runtime, wert goja.Value) ([]byte, bool) {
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

// skatSicht liefert die Antwort für einen Spieler. In der Lobby (invited) gibt
// es noch keinen Zustand, nur Sitze und Einstellungen. Läuft die Runde, kommt
// die Sicht direkt aus R.sicht(state, sitz); Metadaten werden ergänzt.
func skatSicht(g *SkatGame, id string) map[string]any {
	if g == nil {
		return nil
	}
	if g.state == nil || g.Status == "invited" {
		return map[string]any{
			"id": g.ID, "hostId": g.HostID, "status": "invited",
			"runden": g.Runden, "ramsch": g.Ramsch,
			"seats": append([]SkatSitz(nil), g.Seats...),
		}
	}
	sitz := g.sitz(id)
	if sitz < 0 {
		return map[string]any{
			"id": g.ID, "hostId": g.HostID, "status": g.Status,
			"runden": g.Runden, "ramsch": g.Ramsch,
			"seats": append([]SkatSitz(nil), g.Seats...),
		}
	}
	res, err := g.ruf("sicht", g.state, sitz)
	if err != nil {
		return nil
	}
	roh, ok := skatJson(g.vm, res)
	if !ok {
		return nil
	}
	var sicht map[string]any
	if err := json.Unmarshal(roh, &sicht); err != nil {
		return nil
	}
	sicht["id"] = g.ID
	sicht["hostId"] = g.HostID
	sicht["seats"] = append([]SkatSitz(nil), g.Seats...)
	if ph, _ := sicht["phase"].(string); ph == "ende" {
		sicht["status"] = "finished"
	} else {
		sicht["status"] = "active"
	}
	return sicht
}

func skatRemoveSeat(g *SkatGame, id, name string) (bool, bool, int) {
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

func skatSpielerUmbenennen(g *SkatGame, id, neu string) {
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

func skatStateFeld(g *SkatGame, name string) string {
	if g == nil || g.state == nil || g.vm == nil {
		return ""
	}
	v := g.state.ToObject(g.vm).Get(name)
	if v == nil || goja.IsUndefined(v) || goja.IsNull(v) {
		return ""
	}
	return v.String()
}

func skatHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.Skat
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
		sicht := skatSicht(g, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": sicht})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID        string   `json:"id"`
		Runden    int      `json:"runden"`
		Ramsch    bool     `json:"ramsch"`
		Wert      int      `json:"wert"`
		Karten    []string `json:"karten"`
		Karte     string   `json:"karte"`
		Spielart  string   `json:"spielart"`
		Schneider bool     `json:"schneider"`
		Schwarz   bool     `json:"schwarz"`
		Ouvert    bool     `json:"ouvert"`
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

	game := room.Skat
	if game != nil && game.state != nil {
		game.statusNachziehen()
	}

	switch aktion {
	case "create":
		if game != nil && game.Status != "finished" {
			fail("An diesem Tisch läuft schon eine Skat-Runde.", http.StatusConflict)
			return
		}
		runden := input.Runden
		if runden == 0 {
			runden = skatRunden
		}
		if runden < 1 || runden > 36 {
			fail("Die Rundenzahl muss zwischen 1 und 36 liegen.", http.StatusBadRequest)
			return
		}
		room.Skat = &SkatGame{
			ID: randomCode(), HostID: input.ID,
			Seats:  []SkatSitz{{ID: input.ID, Name: player.Name}},
			Runden: runden, Ramsch: input.Ramsch, Status: "invited",
		}
		game = room.Skat
		room.addMessage(Message{
			Name: player.Name, Text: "eröffnet eine Skat-Runde – drei Spieler, mitspielen über die Spielkarte.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "join":
		if game == nil || game.Status != "invited" {
			fail("Es läuft gerade keine offene Skat-Runde.", http.StatusConflict)
			return
		}
		if game.sitz(input.ID) >= 0 {
			break
		}
		if len(game.Seats) >= skatSpieler {
			fail("Diese Skat-Runde ist voll (genau 3 Spieler).", http.StatusConflict)
			return
		}
		game.Seats = append(game.Seats, SkatSitz{ID: input.ID, Name: player.Name})
		room.addMessage(Message{
			Name: player.Name, Text: "setzt sich zur Skat-Runde.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "start":
		if game == nil || game.Status != "invited" {
			fail("Es wartet keine Skat-Runde auf den Start.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			fail("Nur der Gastgeber kann die Runde starten.", http.StatusForbidden)
			return
		}
		if len(game.Seats) != skatSpieler {
			fail("Skat wird mit genau drei Spielern gespielt.", http.StatusConflict)
			return
		}
		if err := skatNeuesSpiel(game); err != nil {
			fail("Skat lässt sich nicht starten: "+err.Error(), http.StatusInternalServerError)
			return
		}
		room.addMessage(Message{
			Name: player.Name, Text: "startet die Skat-Runde.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "leave":
		if game == nil {
			break
		}
		if game.sitz(input.ID) < 0 {
			break
		}
		_, fertig, anzahl := skatRemoveSeat(game, input.ID, player.Name)
		if fertig || anzahl < skatSpieler {
			room.Skat = nil
			game = nil
			room.addMessage(Message{
				Name: player.Name, Text: "verlässt den Skat-Tisch – die Runde wird aufgelöst.",
				Time: uhrzeit(time.Now()), SenderID: input.ID,
			})
		}

	case "close":
		if game == nil {
			break
		}
		if game.HostID != input.ID {
			fail("Nur der Gastgeber kann den Skat-Tisch auflösen.", http.StatusForbidden)
			return
		}
		room.Skat = nil
		game = nil
		room.addMessage(Message{
			Name: player.Name, Text: "löst den Skat-Tisch auf.",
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
		fresh := &SkatGame{
			ID: game.ID, HostID: game.HostID,
			Seats:  append([]SkatSitz(nil), game.Seats...),
			Runden: game.Runden, Ramsch: game.Ramsch, Status: "invited",
		}
		room.Skat = fresh
		game = fresh
		room.addMessage(Message{
			Name: player.Name, Text: "eröffnet eine neue Skat-Partie.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "naechsterunde":
		if game == nil || game.Status != "active" {
			fail("Es läuft gerade keine aktive Skat-Runde.", http.StatusConflict)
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
			Name: player.Name, Text: "beginnt die nächste Skat-Runde.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "bieten", "halten", "passen", "vorhandspielen", "aufnehmen", "skataufnehmen",
		"hand", "handspielen", "druecken", "ansagen", "karte", "spielen":
		if game == nil || game.Status != "active" {
			fail("Es läuft gerade keine aktive Skat-Runde.", http.StatusConflict)
			return
		}
		seat := game.sitz(input.ID)
		if seat < 0 {
			fail("Du sitzt nicht an diesem Skat-Tisch.", http.StatusForbidden)
			return
		}
		var okAct bool
		var meldung string
		switch aktion {
		case "bieten":
			if input.Wert > 0 {
				okAct, meldung = game.rufState("bieten", seat, input.Wert)
			} else {
				okAct, meldung = game.rufState("bieten", seat)
			}
		case "halten":
			okAct, meldung = game.rufState("halten", seat)
		case "passen":
			okAct, meldung = game.rufState("passen", seat)
		case "vorhandspielen":
			okAct, meldung = game.rufState("vorhandSpielen", seat)
		case "aufnehmen", "skataufnehmen":
			okAct, meldung = game.rufState("skatAufnehmen", seat)
		case "hand", "handspielen":
			okAct, meldung = game.rufState("handSpielen", seat)
		case "druecken":
			okAct, meldung = game.rufState("druecken", seat, input.Karten)
		case "ansagen":
			angabe := game.vm.NewObject()
			_ = angabe.Set("spielart", strings.ToLower(strings.TrimSpace(input.Spielart)))
			_ = angabe.Set("schneider", input.Schneider)
			_ = angabe.Set("schwarz", input.Schwarz)
			_ = angabe.Set("ouvert", input.Ouvert)
			okAct, meldung = game.rufState("ansagen", seat, angabe)
		case "karte", "spielen":
			okAct, meldung = game.rufState("karteSpielen", seat, input.Karte)
		}
		if !okAct {
			fail(meldung, http.StatusConflict)
			return
		}
		if game.Status == "finished" || skatStateFeld(game, "phase") == "runde" || skatStateFeld(game, "phase") == "ende" {
			room.addMessage(Message{
				Name: player.Name, Text: "beendet die Skat-Runde.",
				Time: uhrzeit(time.Now()), SenderID: input.ID,
			})
		}

	default:
		fail("Unbekannte Skat-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	var sicht map[string]any
	if room.Skat != nil {
		sicht = skatSicht(room.Skat, input.ID)
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": sicht})
}

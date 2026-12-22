package main

// Canasta online (spiele/kartenspiele/canasta).
//
// Die Regeln stehen genau einmal im lokalen Regelmodul regeln.js. Der
// Connector lädt diese Datei in eine kleine JavaScript-Maschine (goja) und
// ruft daraus neuesSpiel, ziehen, neueFigur, entwurfZurueck, anlegen, abwerfen,
// naechsteRunde und sicht auf. In Go steht keine Regel. Der vollständige
// Zustand bleibt in der Maschine; jeder Spieler bekommt nur das, was
// R.sicht(state, sitz) freigibt (eigene Hand, kein Stock, keine fremden Hände).
//
// Alle Zugriffe auf die Partie laufen unter mu; die Partie hat keine eigene
// Sperre. Damit gilt: nie eine Funktion aus dieser Datei ohne mu aufrufen.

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
	canastaSpieler = 4
	canastaZiel    = 5000
)

type CanastaSitz struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type CanastaGame struct {
	ID     string
	HostID string
	Seats  []CanastaSitz
	Ziel   int
	Status string // invited, active, finished
	vm     *goja.Runtime
	regeln goja.Value
	state  goja.Value
}

func canastaRegelnPfad() (string, error) {
	var kandidaten []string
	if home != "" {
		kandidaten = append(kandidaten, filepath.Join(home, "spiele", "kartenspiele", "canasta", "regeln.js"))
	}
	if hier, err := os.Getwd(); err == nil {
		kandidaten = append(kandidaten,
			filepath.Join(hier, "..", "kartenspiele", "canasta", "regeln.js"),
			filepath.Join(hier, "spiele", "kartenspiele", "canasta", "regeln.js"),
			filepath.Join(hier, "kartenspiele", "canasta", "regeln.js"))
	}
	for _, k := range kandidaten {
		if info, err := os.Stat(k); err == nil && !info.IsDir() {
			return k, nil
		}
	}
	return "", errors.New("Regelmodul für Canasta nicht gefunden")
}

func canastaSaat() int64 {
	var b [8]byte
	if _, err := rand.Read(b[:]); err != nil {
		return time.Now().UnixNano()
	}
	return int64(binary.LittleEndian.Uint64(b[:]) >> 1)
}

func canastaRegelnLaden(g *CanastaGame) error {
	pfad, err := canastaRegelnPfad()
	if err != nil {
		return err
	}
	quelle, err := os.ReadFile(pfad)
	if err != nil {
		return err
	}
	vm := goja.New()
	if _, err = vm.RunString(wuerfelUmgebung); err != nil {
		return err
	}
	if _, err = vm.RunString(string(quelle)); err != nil {
		return err
	}
	reg := vm.Get("CanastaRegeln")
	if reg == nil || goja.IsUndefined(reg) || goja.IsNull(reg) {
		return errors.New("Regelmodul meldet sich nicht an")
	}
	g.vm = vm
	g.regeln = reg
	return nil
}

func (g *CanastaGame) fn(name string) (goja.Callable, error) {
	if g == nil || g.vm == nil || g.regeln == nil {
		return nil, errors.New("Regelmodul nicht geladen")
	}
	f, ok := goja.AssertFunction(g.regeln.ToObject(g.vm).Get(name))
	if !ok {
		return nil, errors.New("Regelmodul hat kein " + name)
	}
	return f, nil
}

func (g *CanastaGame) ruf(name string, args ...any) (goja.Value, error) {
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

// canastaErgebnis liest {ok, fehler} aus einer Regelantwort.
func canastaErgebnis(g *CanastaGame, res goja.Value) (bool, string) {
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

func (g *CanastaGame) rufState(name string, args ...any) (bool, string) {
	if g == nil || g.state == nil {
		return false, "Es läuft gerade keine Canasta-Runde."
	}
	alle := append([]any{g.state}, args...)
	res, err := g.ruf(name, alle...)
	if err != nil {
		return false, "Die Regelprüfung ist fehlgeschlagen."
	}
	ok, fehler := canastaErgebnis(g, res)
	if ok {
		g.statusNachziehen()
	}
	return ok, fehler
}

func (g *CanastaGame) statusNachziehen() {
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

func (g *CanastaGame) sitz(id string) int {
	for i, s := range g.Seats {
		if s.ID == id {
			return i
		}
	}
	return -1
}

func (g *CanastaGame) hostNachruecken() {
	if len(g.Seats) == 0 {
		g.HostID = ""
		return
	}
	if g.HostID == "" || g.sitz(g.HostID) < 0 {
		g.HostID = g.Seats[0].ID
	}
}

// canastaNeuesSpiel baut den Zustand aus den Sitzen. Die Regeln legen Karten,
// Figuren und Phasen an; danach werden nur die Spieler als Menschen markiert
// (online spielen genau 4 Menschen, keine Bots).
func canastaNeuesSpiel(g *CanastaGame) error {
	if err := canastaRegelnLaden(g); err != nil {
		return err
	}
	namen := make([]string, len(g.Seats))
	for i, s := range g.Seats {
		namen[i] = s.Name
	}
	opts := g.vm.NewObject()
	_ = opts.Set("spielerAnzahl", len(g.Seats))
	_ = opts.Set("namen", g.vm.ToValue(namen))
	_ = opts.Set("ziel", g.Ziel)
	_ = opts.Set("seed", canastaSaat())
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
			_ = p.Set("bot", false)
			_ = p.Set("stufe", goja.Null())
		}
	}
	g.Status = "active"
	g.statusNachziehen()
	return nil
}

func canastaJson(vm *goja.Runtime, wert goja.Value) ([]byte, bool) {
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

// canastaSicht liefert die Antwort für einen Spieler. Bei einer offenen Runde
// (invited) gibt es noch keinen Zustand, nur Sitze und Ziel. Läuft die Runde,
// kommt die Sicht direkt aus R.sicht(state, sitz); Metadaten für Connector
// und Brücke werden ergänzt.
func canastaSicht(g *CanastaGame, id string) map[string]any {
	if g == nil {
		return nil
	}
	if g.state == nil || g.Status == "invited" {
		return map[string]any{
			"id": g.ID, "hostId": g.HostID, "status": "invited", "ziel": g.Ziel,
			"seats": append([]CanastaSitz(nil), g.Seats...),
		}
	}
	sitz := g.sitz(id)
	if sitz < 0 {
		return map[string]any{
			"id": g.ID, "hostId": g.HostID, "status": g.Status, "ziel": g.Ziel,
			"seats": append([]CanastaSitz(nil), g.Seats...),
		}
	}
	res, err := g.ruf("sicht", g.state, sitz)
	if err != nil {
		return nil
	}
	roh, ok := canastaJson(g.vm, res)
	if !ok {
		return nil
	}
	var sicht map[string]any
	if err := json.Unmarshal(roh, &sicht); err != nil {
		return nil
	}
	sicht["id"] = g.ID
	sicht["hostId"] = g.HostID
	sicht["seats"] = append([]CanastaSitz(nil), g.Seats...)
	if ph, _ := sicht["phase"].(string); ph == "ende" {
		sicht["status"] = "finished"
	} else {
		sicht["status"] = "active"
	}
	return sicht
}

func canastaRemoveSeat(g *CanastaGame, id, name string) (bool, bool, int) {
	if g == nil {
		return false, false, 0
	}
	idx := g.sitz(id)
	if idx < 0 {
		return false, false, len(g.Seats)
	}
	// Läuft oder endete die Partie, wird sie mit dem Platz beendet: Der
	// Regelzustand kennt keine Lücke in der Sitzreihenfolge. In der Lobby
	// kann der Rest weiterspielen, der Gastgeber rückt nach.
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

func canastaSpielerUmbenennen(g *CanastaGame, id, neu string) {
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

func (g *CanastaGame) aktion(seat int, aktion, quelle string, karten []string, index int, karte, meldID string) (bool, string) {
	switch aktion {
	case "ziehen":
		q := strings.ToLower(strings.TrimSpace(quelle))
		if q == "" {
			q = "stapel"
		}
		return g.rufState("ziehen", seat, q)
	case "neu":
		if karten == nil {
			karten = []string{}
		}
		return g.rufState("neueFigur", seat, karten)
	case "entwurfZurueck":
		return g.rufState("entwurfZurueck", seat, index)
	case "anlegen":
		return g.rufState("anlegen", seat, karte, meldID)
	case "abwerfen":
		return g.rufState("abwerfen", seat, karte)
	case "naechsteRunde":
		return g.rufState("naechsteRunde")
	}
	return false, "Unbekannte Canasta-Aktion."
}

func canastaHandler(w http.ResponseWriter, r *http.Request) {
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
		g := room.Canasta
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
		sicht := canastaSicht(g, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": sicht})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID     string   `json:"id"`
		Ziel   int      `json:"ziel"`
		Quelle string   `json:"quelle"`
		Karten []string `json:"karten"`
		Index  int      `json:"index"`
		Karte  string   `json:"karte"`
		MeldID string   `json:"meldId"`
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

	game := room.Canasta
	if game != nil && game.state != nil {
		game.statusNachziehen()
	}

	switch aktion {
	case "create":
		if game != nil && game.Status != "finished" {
			fail("An diesem Tisch läuft schon eine Canasta-Runde.", http.StatusConflict)
			return
		}
		ziel := input.Ziel
		if ziel == 0 {
			ziel = canastaZiel
		}
		if ziel != 3000 && ziel != 5000 && ziel != 10000 {
			fail("Ziel muss 3000, 5000 oder 10000 Punkte sein.", http.StatusBadRequest)
			return
		}
		room.Canasta = &CanastaGame{
			ID: randomCode(), HostID: input.ID,
			Seats: []CanastaSitz{{ID: input.ID, Name: player.Name}},
			Ziel:  ziel, Status: "invited",
		}
		game = room.Canasta
		room.addMessage(Message{
			Name: player.Name, Text: "eröffnet eine Canasta-Runde – genau 4 Spieler, mitspielen über die Spielkarte.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "join":
		if game == nil || game.Status != "invited" {
			fail("Es läuft gerade keine offene Canasta-Runde.", http.StatusConflict)
			return
		}
		if game.sitz(input.ID) >= 0 {
			break
		}
		if len(game.Seats) >= canastaSpieler {
			fail("Diese Canasta-Runde ist voll (höchstens 4 Spieler).", http.StatusConflict)
			return
		}
		game.Seats = append(game.Seats, CanastaSitz{ID: input.ID, Name: player.Name})
		room.addMessage(Message{
			Name: player.Name, Text: "setzt sich zur Canasta-Runde.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "start":
		if game == nil || game.Status != "invited" {
			fail("Es wartet keine Canasta-Runde auf den Start.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			fail("Nur der Gastgeber kann die Runde starten.", http.StatusForbidden)
			return
		}
		if len(game.Seats) != canastaSpieler {
			fail("Canasta braucht genau vier Spieler am Tisch.", http.StatusConflict)
			return
		}
		if err := canastaNeuesSpiel(game); err != nil {
			fail("Canasta lässt sich nicht starten: "+err.Error(), http.StatusInternalServerError)
			return
		}
		room.addMessage(Message{
			Name: player.Name, Text: "startet die Canasta-Runde.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "leave":
		if game == nil {
			break
		}
		if game.sitz(input.ID) < 0 {
			break
		}
		_, fertig, anzahl := canastaRemoveSeat(game, input.ID, player.Name)
		if fertig || anzahl < 2 {
			room.Canasta = nil
			game = nil
			room.addMessage(Message{
				Name: player.Name, Text: "verlässt den Canasta-Tisch – die Runde wird aufgelöst.",
				Time: uhrzeit(time.Now()), SenderID: input.ID,
			})
		} else {
			room.addMessage(Message{
				Name: player.Name, Text: "verlässt den Canasta-Tisch.",
				Time: uhrzeit(time.Now()), SenderID: input.ID,
			})
		}

	case "close":
		if game == nil {
			break
		}
		if game.HostID != input.ID {
			fail("Nur der Gastgeber kann den Canasta-Tisch auflösen.", http.StatusForbidden)
			return
		}
		room.Canasta = nil
		game = nil
		room.addMessage(Message{
			Name: player.Name, Text: "löst den Canasta-Tisch auf.",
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
		fresh := &CanastaGame{
			ID: game.ID, HostID: game.HostID,
			Seats: append([]CanastaSitz(nil), game.Seats...),
			Ziel:  game.Ziel, Status: "invited",
		}
		room.Canasta = fresh
		game = fresh
		room.addMessage(Message{
			Name: player.Name, Text: "eröffnet eine neue Canasta-Partie.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "naechsterunde", "naechsteRunde":
		if game == nil || game.Status != "active" {
			fail("Es läuft gerade keine aktive Canasta-Runde.", http.StatusConflict)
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
			Name: player.Name, Text: "beginnt die nächste Canasta-Runde.",
			Time: uhrzeit(time.Now()), SenderID: input.ID,
		})

	case "ziehen", "neu", "entwurfzurueck", "anlegen", "abwerfen":
		if game == nil || game.Status != "active" {
			fail("Es läuft gerade keine aktive Canasta-Runde.", http.StatusConflict)
			return
		}
		seat := game.sitz(input.ID)
		if seat < 0 {
			fail("Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		norm := aktion
		if norm == "entwurfzurueck" {
			norm = "entwurfZurueck"
		}
		if ok, meldung := game.aktion(seat, norm, input.Quelle, input.Karten, input.Index, input.Karte, input.MeldID); !ok {
			fail(meldung, http.StatusConflict)
			return
		}
		if game.Status == "finished" {
			room.addMessage(Message{
				Name: player.Name, Text: "beendet die Canasta-Partie.",
				Time: uhrzeit(time.Now()), SenderID: input.ID,
			})
		}

	default:
		fail("Unbekannte Canasta-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	var sicht map[string]any
	if room.Canasta != nil {
		sicht = canastaSicht(room.Canasta, input.ID)
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": sicht})
}

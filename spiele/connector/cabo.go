package main

// Cabo online (spiele/kartenspiele/cabo).
//
// Die Regeln stehen genau einmal im lokalen Regelmodul regeln.js. Der
// Connector lädt diese Datei in eine kleine JavaScript-Maschine (goja) und
// ruft daraus neuesSpiel, anschauen, ziehen, vonAblage, zurueck, tauschen,
// abwerfen, satz, aktion, cabo, weiter und sicht auf. In Go steht keine Regel.
// Der vollständige Zustand bleibt in der Maschine; jeder Spieler bekommt nur
// das, was R.sicht(state, sitz) freigibt (eigene Hand und eigenes Wissen,
// offene Karten, kein fremdes verdecktes Blatt). Online gibt es nur echte
// Menschen; Bots werden nicht eingesetzt.
//
// Alle Zugriffe auf die Partie laufen unter mu; die Partie hat keine eigene
// Sperre. Damit gilt: nie eine Funktion aus dieser Datei ohne mu aufrufen.

import (
	"encoding/json"
	"errors"
	"math/rand"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/dop251/goja"
)

const (
	caboMinSpieler = 2
	caboMaxSpieler = 4
)

type CaboSitz struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Geraet string `json:"-"` // Gerätekennung des Browsers, nur für die Sitzzuordnung
}

type CaboGame struct {
	ID     string
	HostID string
	Seats  []CaboSitz
	Status string // invited, active, finished
	vm     *goja.Runtime
	regeln goja.Value
	state  goja.Value
	// Blick hält den zuletzt angesehenen Startwert je Sitz für die aktuelle
	// Runde. Nur der eigene Sitz bekommt ihn in seiner Sicht; fremde Blicke
	// verlassen den Server nie.
	Blick map[int]map[string]any
	// Ausstehend hält einmalige Anzeigeereignisse (PEEK, SPY, Satzfehler) für
	// genau den Sitz, der die Aktion ausgeführt hat. Sie werden mit der
	// nächsten Antwort an diesen Sitz ausgeliefert und danach gelöscht.
	Ausstehend map[int]map[string]any
}

func caboRegelnPfad() (string, error) {
	var kandidaten []string
	if home != "" {
		kandidaten = append(kandidaten, filepath.Join(home, "spiele", "kartenspiele", "cabo", "regeln.js"))
	}
	if hier, err := os.Getwd(); err == nil {
		kandidaten = append(kandidaten,
			filepath.Join(hier, "..", "kartenspiele", "cabo", "regeln.js"),
			filepath.Join(hier, "spiele", "kartenspiele", "cabo", "regeln.js"),
			filepath.Join(hier, "kartenspiele", "cabo", "regeln.js"))
	}
	for _, k := range kandidaten {
		if info, err := os.Stat(k); err == nil && !info.IsDir() {
			return k, nil
		}
	}
	return "", errors.New("Regelmodul für Cabo nicht gefunden")
}

// caboRegelnLaden liest regeln.js und richtet eine frische JS-Maschine ein.
// Die Zufallsquelle der Maschine ist gesät, damit die Partien nicht mit
// denselben Karten beginnen.
func caboRegelnLaden(g *CaboGame) error {
	pfad, err := caboRegelnPfad()
	if err != nil {
		return err
	}
	quelle, err := os.ReadFile(pfad)
	if err != nil {
		return err
	}
	vm := goja.New()
	if _, err = vm.RunString(string(quelle)); err != nil {
		return err
	}
	reg := vm.Get("CaboRegeln")
	if reg == nil || goja.IsUndefined(reg) || goja.IsNull(reg) {
		return errors.New("Regelmodul meldet sich nicht an")
	}
	g.vm = vm
	g.regeln = reg
	return nil
}

func (g *CaboGame) fn(name string) (goja.Callable, error) {
	if g == nil || g.vm == nil || g.regeln == nil {
		return nil, errors.New("Regelmodul nicht geladen")
	}
	f, ok := goja.AssertFunction(g.regeln.ToObject(g.vm).Get(name))
	if !ok {
		return nil, errors.New("Regelmodul hat kein " + name)
	}
	return f, nil
}

func (g *CaboGame) ruf(name string, args ...any) (goja.Value, error) {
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

func caboJson(vm *goja.Runtime, wert goja.Value) ([]byte, bool) {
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

func caboErgebnisMap(g *CaboGame, res goja.Value) (map[string]any, bool, string) {
	if res == nil || goja.IsUndefined(res) || goja.IsNull(res) {
		return nil, false, "Das ist gerade nicht möglich."
	}
	m := map[string]any{}
	if roh, ok := caboJson(g.vm, res); ok {
		_ = json.Unmarshal(roh, &m)
	}
	if ok, _ := m["ok"].(bool); ok {
		return m, true, ""
	}
	fehler := "Das ist gerade nicht möglich."
	if f, ok := m["fehler"].(string); ok && strings.TrimSpace(f) != "" {
		fehler = strings.TrimSpace(f)
	}
	return m, false, fehler
}

// rufState ruft eine Regelaktion mit state als erstem Argument auf.
func (g *CaboGame) rufState(name string, args ...any) (map[string]any, bool, string) {
	return g.rufStateWerte(name, args, nil)
}

// rufStateWerte erlaubt für den Satz zusätzlich eine echte JS-Liste.
func (g *CaboGame) rufStateWerte(name string, args []any, liste goja.Value) (map[string]any, bool, string) {
	if g == nil || g.state == nil {
		return nil, false, "Es läuft gerade keine Cabo-Partie."
	}
	f, err := g.fn(name)
	if err != nil {
		return nil, false, "Die Regelprüfung ist fehlgeschlagen."
	}
	werte := make([]goja.Value, 0, len(args)+2)
	werte = append(werte, g.state)
	for _, a := range args {
		werte = append(werte, g.vm.ToValue(a))
	}
	if liste != nil {
		werte = append(werte, liste)
	}
	res, err := f(g.regeln, werte...)
	if err != nil {
		return nil, false, "Die Regelprüfung ist fehlgeschlagen."
	}
	m, ok, fehler := caboErgebnisMap(g, res)
	if ok {
		g.statusNachziehen()
	}
	return m, ok, fehler
}

func (g *CaboGame) statusNachziehen() {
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

func (g *CaboGame) sitz(id string) int {
	for i, s := range g.Seats {
		if s.ID == id {
			return i
		}
	}
	return -1
}

func (g *CaboGame) name(i int) string {
	if i < 0 || i >= len(g.Seats) {
		return "—"
	}
	return g.Seats[i].Name
}

// caboNeuePartie eröffnet mit den vorhandenen Sitzen eine frische Partie. Die
// Sitzreihenfolge, Namen und der Gastgeber bleiben erhalten; nur Karten,
// Punkte und Runde beginnen neu. Wird für Start und „Neue Partie“ benutzt.
func (g *CaboGame) caboNeuePartie() error {
	if err := caboRegelnLaden(g); err != nil {
		return err
	}
	namen := make([]string, len(g.Seats))
	bots := make([]bool, len(g.Seats))
	for i, s := range g.Seats {
		namen[i] = s.Name
		bots[i] = false
	}
	opts := g.vm.NewObject()
	_ = opts.Set("namen", g.vm.ToValue(namen))
	_ = opts.Set("bots", g.vm.ToValue(bots))
	_ = opts.Set("rnd", g.vm.ToValue(func() float64 { return rand.Float64() }))
	res, err := g.ruf("neuesSpiel", opts)
	if err != nil {
		return err
	}
	if res == nil || goja.IsUndefined(res) || goja.IsNull(res) {
		return errors.New("Regelmodul lieferte keinen Spielstand")
	}
	g.state = res
	g.Blick = map[int]map[string]any{}
	g.Ausstehend = map[int]map[string]any{}
	g.Status = "active"
	return nil
}

// caboNameBasis entfernt den Nummernanhang, den der Raum bei doppelten
// Namen vergibt ("Tanja 2"). So findet eine neue Sitzung ihren alten Platz
// auch dann, wenn die alte Kennung beim Neuladen noch im Raum steht.
func caboNameBasis(name string) string {
	name = strings.TrimSpace(name)
	for len(name) > 0 && name[len(name)-1] >= '0' && name[len(name)-1] <= '9' {
		name = strings.TrimSpace(name[:len(name)-1])
	}
	return name
}

// sitzUebernehmen hängt einen bestehenden menschlichen Platz an eine neue
// Sitzungskennung (Neuladen, verlorenes Token). Übernommen wird nur ein
// eindeutiger Platz desselben Geräts oder – wenn das Gerät nicht bekannt ist –
// desselben Namens. Karten, Punkte und Zugfolge bleiben erhalten.
func (g *CaboGame) sitzUebernehmen(id, name, geraet string, aktiv func(string) bool) bool {
	id = strings.TrimSpace(id)
	if id == "" || g.sitz(id) >= 0 {
		return false
	}
	name = strings.TrimSpace(name)
	geraet = strings.TrimSpace(geraet)
	treffer := -1
	for i := range g.Seats {
		s := &g.Seats[i]
		if strings.TrimSpace(s.ID) == "" {
			continue
		}
		if aktiv != nil && aktiv(s.ID) {
			continue
		}
		passt := geraet != "" && s.Geraet == geraet
		if !passt && name != "" && strings.EqualFold(strings.TrimSpace(s.Name), name) {
			passt = true
		}
		if !passt && name != "" {
			basis := caboNameBasis(name)
			passt = basis != "" && strings.EqualFold(caboNameBasis(s.Name), basis)
		}
		if !passt {
			continue
		}
		if treffer >= 0 {
			return false // mehrere passende Plätze: nichts raten
		}
		treffer = i
	}
	if treffer < 0 {
		return false
	}
	alt := g.Seats[treffer].ID
	g.Seats[treffer].ID = id
	if g.HostID == alt {
		g.HostID = id
	}
	return true
}

func (g *CaboGame) anschauenZahl(seat int) int {
	if g == nil || g.state == nil || g.vm == nil {
		return 0
	}
	sp := g.state.ToObject(g.vm).Get("spieler")
	if sp == nil || goja.IsUndefined(sp) || goja.IsNull(sp) {
		return 0
	}
	platz := sp.ToObject(g.vm).Get(strconv.Itoa(seat))
	if platz == nil || goja.IsUndefined(platz) || goja.IsNull(platz) {
		return 0
	}
	v := platz.ToObject(g.vm).Get("anschauen")
	if v == nil || goja.IsUndefined(v) || goja.IsNull(v) {
		return 0
	}
	return int(v.ToInteger())
}

func (g *CaboGame) ereignisMerken(seat int, aktion string, m map[string]any) {
	if m == nil {
		return
	}
	zeigen, hat := m["zeigen"].(map[string]any)
	if !hat || zeigen == nil {
		return
	}
	switch aktion {
	case "anschauen":
		if g.Blick == nil {
			g.Blick = map[int]map[string]any{}
		}
		g.Blick[seat] = zeigen
	case "aktion":
		if art, _ := zeigen["art"].(string); art == "peek" || art == "spy" {
			if g.Ausstehend == nil {
				g.Ausstehend = map[int]map[string]any{}
			}
			g.Ausstehend[seat] = zeigen
		}
	case "satz":
		if falsch, _ := m["falsch"].(bool); falsch {
			if g.Ausstehend == nil {
				g.Ausstehend = map[int]map[string]any{}
			}
			g.Ausstehend[seat] = zeigen
		}
	}
}

type caboInput struct {
	ID      string `json:"id"`
	Pos     int    `json:"pos"`
	Ziel    int    `json:"ziel"`
	Pos2    int    `json:"pos2"`
	Art     string `json:"art"`
	Plaetze []int  `json:"plaetze"`
	Spieler int    `json:"spieler"`
	Anzahl  int    `json:"anzahl"`
	Max     int    `json:"maxPlayers"`
}

// ausfuehren führt eine Regelaktion für einen Sitz aus. Rückgabe false und
// Meldung bedeutet: die Regel hat abgelehnt, der Zustand blieb unverändert.
func (g *CaboGame) ausfuehren(seat int, aktion string, input caboInput) (bool, string) {
	if g == nil || g.state == nil {
		return false, "Es läuft gerade keine Cabo-Partie."
	}
	if g.Status != "active" {
		return false, "Es läuft gerade keine aktive Partie."
	}
	if seat < 0 || seat >= len(g.Seats) {
		return false, "Du gehörst nicht zu dieser Partie."
	}

	var m map[string]any
	var ok bool
	var fehler string

	switch aktion {
	case "anschauen":
		m, ok, fehler = g.rufState("anschauen", seat, input.Pos)
	case "ziehen":
		m, ok, fehler = g.rufState("ziehen", seat)
	case "vonablage":
		m, ok, fehler = g.rufState("vonAblage", seat)
	case "zurueck":
		m, ok, fehler = g.rufState("zurueck", seat)
	case "tauschen":
		m, ok, fehler = g.rufState("tauschen", seat, input.Pos)
	case "abwerfen":
		m, ok, fehler = g.rufState("abwerfen", seat)
	case "satz":
		arr := g.vm.NewArray()
		for i, p := range input.Plaetze {
			_ = arr.Set(strconv.Itoa(i), g.vm.ToValue(p))
		}
		m, ok, fehler = g.rufStateWerte("satz", []any{seat}, arr)
	case "aktion":
		m, ok, fehler = g.rufState("aktion", seat, strings.ToLower(strings.TrimSpace(input.Art)), input.Ziel, input.Pos, input.Pos2)
	case "cabo":
		m, ok, fehler = g.rufState("cabo", seat)
	case "weiter":
		m, ok, fehler = g.rufState("weiter")
	default:
		return false, "Unbekannte Cabo-Aktion."
	}
	if !ok {
		return false, fehler
	}
	if aktion == "weiter" {
		g.Blick = map[int]map[string]any{}
		g.Ausstehend = map[int]map[string]any{}
	} else {
		g.ereignisMerken(seat, aktion, m)
	}
	return true, ""
}

// caboSpielerBasis liefert die Sitze ohne Kartenwerte (offene Runde oder
// Zuschauer). Sie enthält nur öffentliche Angaben.
func caboSpielerBasis(g *CaboGame) []map[string]any {
	liste := make([]map[string]any, len(g.Seats))
	for i, s := range g.Seats {
		liste[i] = map[string]any{
			"id": s.ID, "name": s.Name, "bot": false, "sitz": i,
			"punkte": 0, "anzahl": 0, "zug": false, "caboRufe": 0,
			"anschauen": 0, "karten": []any{},
		}
	}
	return liste
}

// caboView liefert die Antwort für einen Spieler. Bei einer offenen Runde
// (invited) gibt es noch keinen Zustand, nur Sitze. Läuft die Partie, kommt
// die Sicht direkt aus R.sicht(state, sitz); Metadaten und der private
// Startblick des Anfragenden werden ergänzt.
func caboView(g *CaboGame, id string) map[string]any {
	if g == nil {
		return nil
	}
	seat := g.sitz(id)
	if g.state == nil || g.Status == "invited" {
		return map[string]any{
			"id": g.ID, "hostId": g.HostID, "status": "invited", "phase": "anschauen",
			"spieler": caboSpielerBasis(g), "ich": seat, "sitz": seat,
			"runde": 1, "zug": 0, "note": "Warte auf Mitspieler.",
		}
	}
	if seat < 0 {
		// Kein Platz: nur die öffentliche Sitzliste, niemals ein Spielstand.
		status := g.Status
		if status == "" {
			status = "active"
		}
		return map[string]any{
			"id": g.ID, "hostId": g.HostID, "status": status,
			"spieler": caboSpielerBasis(g), "ich": -1, "sitz": -1,
		}
	}
	res, err := g.ruf("sicht", g.state, seat)
	if err != nil {
		return nil
	}
	roh, ok := caboJson(g.vm, res)
	if !ok {
		return nil
	}
	var sicht map[string]any
	if err := json.Unmarshal(roh, &sicht); err != nil {
		return nil
	}
	if sp, ok := sicht["spieler"].([]any); ok {
		for i := range sp {
			if i >= len(g.Seats) {
				break
			}
			if m, ok := sp[i].(map[string]any); ok {
				m["id"] = g.Seats[i].ID
				m["bot"] = false
				m["anschauen"] = g.anschauenZahl(i)
			}
		}
	}
	sicht["id"] = g.ID
	sicht["hostId"] = g.HostID
	ph, _ := sicht["phase"].(string)
	if ph == "ende" {
		sicht["status"] = "finished"
	} else {
		sicht["status"] = "active"
	}
	sicht["ich"] = seat
	sicht["sitz"] = seat
	if n, ok := sicht["note"].(string); ok {
		sicht["notiz"] = n
	}
	if blick, da := g.Blick[seat]; da && blick != nil {
		sicht["blick"] = blick
	}
	if ereignis, da := g.Ausstehend[seat]; da && ereignis != nil {
		sicht["ereignis"] = ereignis
		delete(g.Ausstehend, seat)
	}
	return sicht
}

func caboRemoveSeat(g *CaboGame, id, name string) (bool, bool, int) {
	if g == nil {
		return false, false, 0
	}
	idx := g.sitz(id)
	if idx < 0 {
		return false, false, len(g.Seats)
	}
	// Läuft die Partie, endet sie für alle: Mitten im Spiel kennt der
	// Regelzustand keine Lücke in der Sitzreihenfolge.
	if g.Status == "active" {
		g.Seats = nil
		return true, true, 0
	}
	g.Seats = append(g.Seats[:idx], g.Seats[idx+1:]...)
	if len(g.Seats) == 0 {
		return true, true, 0
	}
	if g.HostID == id {
		g.HostID = g.Seats[0].ID
	}
	if g.Status == "finished" && len(g.Seats) < caboMinSpieler {
		g.Seats = nil
		return true, true, 0
	}
	return true, false, len(g.Seats)
}

func caboSpielerUmbenennen(g *CaboGame, id, neu string) {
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

func caboHandler(w http.ResponseWriter, r *http.Request) {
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
		player, ok := room.Players[id]
		if !ok {
			mu.Unlock()
			http.Error(w, "Bitte zuerst dem Spielraum beitreten.", http.StatusForbidden)
			return
		}
		if room.Cabo == nil {
			mu.Unlock()
			http.Error(w, "Noch keine Cabo-Partie am Tisch.", http.StatusNotFound)
			return
		}
		if g := room.Cabo; g != nil && g.sitz(id) < 0 {
			g.sitzUebernehmen(id, player.Name, player.Geraet, func(alt string) bool {
				p, da := room.Players[alt]
				return da && time.Since(p.Last) < presenceTimeout
			})
		}
		if g := room.Cabo; g != nil && g.sitz(id) < 0 && g.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		var sicht map[string]any
		if g := room.Cabo; g != nil {
			if g.state != nil {
				g.statusNachziehen()
			}
			sicht = caboView(g, id)
		}
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": sicht})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input caboInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	input.ID = kennung(r)
	aktion := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("action")))
	if aktion == "vonablage" {
		aktion = "vonablage"
	}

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

	g := room.Cabo
	if g != nil && g.state != nil {
		g.statusNachziehen()
	}

	switch aktion {
	case "create", "join":
		if g == nil || g.Status == "finished" {
			g = &CaboGame{
				ID: randomCode(), HostID: input.ID,
				Seats:  []CaboSitz{{ID: input.ID, Name: player.Name, Geraet: player.Geraet}},
				Status: "invited",
			}
			room.Cabo = g
		}
		g.sitzUebernehmen(input.ID, player.Name, player.Geraet, func(alt string) bool {
			p, da := room.Players[alt]
			return da && time.Since(p.Last) < presenceTimeout
		})
		if g.Status == "active" {
			if g.sitz(input.ID) < 0 {
				fail("Die Partie läuft schon.", http.StatusConflict)
				return
			}
		} else if g.sitz(input.ID) < 0 {
			if len(g.Seats) >= caboMaxSpieler {
				fail("Der Tisch ist voll (höchstens vier Spieler).", http.StatusConflict)
				return
			}
			g.Seats = append(g.Seats, CaboSitz{ID: input.ID, Name: player.Name, Geraet: player.Geraet})
		}

	case "start":
		if g == nil {
			fail("Es wartet keine Cabo-Partie auf den Start.", http.StatusConflict)
			return
		}
		if g.HostID != input.ID {
			fail("Nur der Gastgeber kann die Partie starten.", http.StatusForbidden)
			return
		}
		if g.Status != "invited" {
			fail("Die Partie läuft schon.", http.StatusConflict)
			return
		}
		if len(g.Seats) < caboMinSpieler {
			fail("Cabo braucht mindestens zwei Spieler am Tisch.", http.StatusConflict)
			return
		}
		if err := g.caboNeuePartie(); err != nil {
			fail("Cabo lässt sich nicht starten: "+err.Error(), http.StatusInternalServerError)
			return
		}

	case "leave":
		if g == nil {
			fail("Keine Partie am Tisch.", http.StatusConflict)
			return
		}
		if g.sitz(input.ID) < 0 {
			break
		}
		if g.Status == "active" {
			fail("Während der Partie kann niemand aufstehen.", http.StatusConflict)
			return
		}
		_, fertig, anzahl := caboRemoveSeat(g, input.ID, player.Name)
		if fertig || anzahl == 0 {
			room.Cabo = nil
			g = nil
		}

	case "reset":
		if g == nil || g.Status != "finished" {
			fail("Ein neues Spiel ist erst nach Spielende möglich.", http.StatusConflict)
			return
		}
		if g.sitz(input.ID) < 0 {
			fail("Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		if err := g.caboNeuePartie(); err != nil {
			fail("Cabo lässt sich nicht neu starten: "+err.Error(), http.StatusInternalServerError)
			return
		}

	case "anschauen", "ziehen", "vonablage", "zurueck", "tauschen", "abwerfen", "satz", "aktion", "cabo", "weiter":
		if g == nil || g.Status != "active" {
			fail("Es läuft gerade keine aktive Partie.", http.StatusConflict)
			return
		}
		seat := g.sitz(input.ID)
		if seat < 0 {
			fail("Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		if ok, meldung := g.ausfuehren(seat, aktion, input); !ok {
			if strings.HasPrefix(meldung, "Unbekannte") {
				fail(meldung, http.StatusBadRequest)
			} else {
				fail(meldung, http.StatusConflict)
			}
			return
		}

	default:
		fail("Unbekannte Cabo-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	var sicht map[string]any
	if room.Cabo != nil {
		sicht = caboView(room.Cabo, input.ID)
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": sicht})
}

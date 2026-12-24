package main

import (
	"encoding/json"
	"fmt"
	"math/rand"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// 10.000: sechs Würfel, 2 bis 6 Spieler, Ziel 10.000 Punkte, Speichern erst
// ab 350 Punkten im Zug. Die Regeln stehen in der Spielseite
// (spiele/wuerfelspiele/zehntausend/zehntausend-regeln.js). Der Server nimmt
// deren Wertung an und prüft nur Auswahl, Grenzen und Zusammenhang.
const ztMaxPlayers = 6
const ztZiel = 10000
const ztEinstieg = 350

var ztColors = []string{"#e8cd8e", "#7fb98a", "#d98878", "#8aa9d6", "#b18cff", "#ff985e"}

type ZTPlayer struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Color  string `json:"color"`
	Punkte int    `json:"punkte"`
}

type ZehnTausendGame struct {
	ID            string     `json:"id"`
	HostID        string     `json:"hostId"`
	Ziel          int        `json:"ziel"`
	Einstieg      int        `json:"einstieg"`
	Players       []ZTPlayer `json:"players"`
	Current       int        `json:"current"`
	Wuerfel       []int      `json:"wuerfel"`
	Gesichert     []bool     `json:"gesichert"`
	WurfGesichert []bool     `json:"wurfGesichert"`
	WurfPunkte    int        `json:"wurfPunkte"`
	ZugPunkte     int        `json:"zugPunkte"`
	Wuerfe        int        `json:"wuerfe"`
	Status        string     `json:"status"` // invited, active, finished
	Winner        string     `json:"winner,omitempty"`
	Note          string     `json:"note,omitempty"`
	// Fehlwurf ist nur ein Kennzeichen für die Seite: heißt der letzte Zug
	// mit einem Fehlwurf geendet. Was geschah, steht in der Notiz.
	Fehlwurf bool `json:"fehlwurf,omitempty"`
	// Der letzte Fehlwurf bleibt mit Nummer, Würfeln, verlorenen Punkten und
	// dem nächsten Spieler im Stand. Die Seite erkennt ihn an der Nummer; so
	// sieht ihn auch ein Gerät mit langsamer Leitung, dessen Abruf erst nach
	// dem nächsten Zug ankommt. Die Nummer steigt bei jedem Fehlwurf.
	FehlwurfNr        int    `json:"fehlwurfNr,omitempty"`
	FehlwurfWuerfel   []int  `json:"fehlwurfWuerfel,omitempty"`
	FehlwurfVerloren  int    `json:"fehlwurfVerloren,omitempty"`
	FehlwurfNaechster string `json:"fehlwurfNaechster,omitempty"`
}

// ztHoechstwert ist der höchste Wert, den sechs Würfel in einem Schritt
// bringen können (sechs Einser = 4.000). Grenze für die Wertung der Seite.
const ztHoechstwert = 4000

// ztZaehlt sagt, ob diese Augenzahl in dieser Anzahl Punkte bringt.
func ztZaehlt(wert, anzahl int) bool {
	return wert == 1 || wert == 5 || anzahl >= 3
}

// ztGrosseStrasse: 1 bis 6 mit allen sechs Würfeln, jede Zahl genau einmal.
func ztGrosseStrasse(werte []int) bool {
	if len(werte) != 6 {
		return false
	}
	zahl := make([]int, 7)
	for _, w := range werte {
		if w >= 1 && w <= 6 {
			zahl[w]++
		}
	}
	for w := 1; w <= 6; w++ {
		if zahl[w] != 1 {
			return false
		}
	}
	return true
}

// ztHatPunkte: Gibt es in diesem Wurf überhaupt einen Würfel, der zählt?
func ztHatPunkte(werte []int) bool {
	if ztGrosseStrasse(werte) {
		return true
	}
	zahl := make([]int, 7)
	for _, w := range werte {
		if w >= 1 && w <= 6 {
			zahl[w]++
		}
	}
	if zahl[1] > 0 || zahl[5] > 0 {
		return true
	}
	for w := 2; w <= 6; w++ {
		if zahl[w] >= 3 {
			return true
		}
	}
	return false
}

func ztNewPlayer(id, name string, seat int) ZTPlayer {
	return ZTPlayer{ID: id, Name: name, Color: ztColors[seat%len(ztColors)]}
}

func ztFindPlayer(g *ZehnTausendGame, id string) int {
	for i, p := range g.Players {
		if p.ID == id {
			return i
		}
	}
	return -1
}

func ztNeuerZug(g *ZehnTausendGame) {
	g.Wuerfel = make([]int, 6)
	g.Gesichert = make([]bool, 6)
	g.WurfGesichert = make([]bool, 6)
	g.WurfPunkte = 0
	g.ZugPunkte = 0
	g.Wuerfe = 0
}

// ztNaechsterWurf räumt nur die Würfel ab (alle sechs kommen zurück);
// die im Zug gesammelten Punkte bleiben erhalten.
func ztNaechsterWurf(g *ZehnTausendGame) {
	g.Wuerfel = make([]int, 6)
	g.Gesichert = make([]bool, 6)
	g.WurfGesichert = make([]bool, 6)
	g.WurfPunkte = 0
}

func ztNaechster(g *ZehnTausendGame) {
	g.Current = (g.Current + 1) % len(g.Players)
	ztNeuerZug(g)
}

// ztSichere übernimmt die Wertung der Seite. Der Server rechnet sie nicht
// mehr nach: Er prüft, dass die drei Zahlen in den Grenzen liegen und
// zusammenpassen, legt die zählenden Würfel fest und trägt die Werte ein.
func ztSichere(g *ZehnTausendGame, auswahl []bool, punkte, dazu, zug int) (int, bool, error) {
	if punkte < 0 || punkte > ztHoechstwert || punkte%50 != 0 {
		return 0, false, fmt.Errorf("Punkte müssen zwischen 0 und %d liegen und durch 50 teilbar sein", ztHoechstwert)
	}
	if dazu != punkte-g.WurfPunkte {
		return 0, false, fmt.Errorf("Der Unterschied passt nicht zum Wurf")
	}
	if zug != g.ZugPunkte+dazu {
		return 0, false, fmt.Errorf("Die Zugpunkte passen nicht")
	}
	if len(g.WurfGesichert) != 6 {
		g.WurfGesichert = make([]bool, 6)
	}
	// Gezählt wird die ganze Gruppe dieses Wurfs: neu ausgewählte Würfel UND
	// die in diesem Wurf schon gesicherten. Sonst ließe sich der vierte
	// gleiche Würfel nach dem Sichern der ersten drei nicht mehr nehmen.
	gewaehlt := make([]int, 7)
	for i := 0; i < 6; i++ {
		gewaehltMit := (i < len(auswahl) && auswahl[i]) || g.WurfGesichert[i]
		if !gewaehltMit {
			continue
		}
		if w := g.Wuerfel[i]; w >= 1 && w <= 6 {
			gewaehlt[w]++
		}
	}
	// Die große Straße dieses Wurfs zuerst erkennen: Liegen alle sechs Zahlen
	// 1 bis 6 ausgewählt oder in diesem Wurf schon gesichert, kommen alle sechs
	// Würfel gemeinsam beiseite – unabhängig von der Reihenfolge.
	strasse := make([]int, 0, 6)
	for i := 0; i < 6; i++ {
		wurfFest := g.WurfGesichert[i]
		neuGewaehlt := i < len(auswahl) && auswahl[i] && !g.Gesichert[i]
		if !wurfFest && !neuGewaehlt {
			continue
		}
		if w := g.Wuerfel[i]; w >= 1 && w <= 6 {
			strasse = append(strasse, w)
		}
	}
	grosseStrasse := ztGrosseStrasse(strasse)
	neuFest := 0
	for i := 0; i < 6; i++ {
		if i >= len(auswahl) || !auswahl[i] || g.Gesichert[i] {
			continue
		}
		w := g.Wuerfel[i]
		if w < 1 || w > 6 || (!grosseStrasse && !ztZaehlt(w, gewaehlt[w])) {
			continue
		}
		g.Gesichert[i] = true
		g.WurfGesichert[i] = true
		neuFest++
	}
	// Punkte ohne festgelegten Würfel gibt es nicht.
	if punkte != g.WurfPunkte && neuFest == 0 {
		return 0, false, fmt.Errorf("Punkte ohne festgelegte Würfel")
	}
	g.WurfPunkte = punkte
	g.ZugPunkte = zug
	alle := true
	for _, s := range g.Gesichert {
		if !s {
			alle = false
			break
		}
	}
	return dazu, alle, nil
}

// ztEingabe ist der Rumpf einer Aktion. Die Wertung kommt von der Seite.
type ztEingabe struct {
	ID        string `json:"id"`
	Auswahl   []bool `json:"auswahl"`
	Punkte    *int   `json:"punkte"`
	Dazu      *int   `json:"dazu"`
	ZugPunkte *int   `json:"zugPunkte"`
	Ziel      int    `json:"ziel"`
	Einstieg  int    `json:"einstieg"`
}

func ztZielFuer(g *ZehnTausendGame) int {
	if g != nil && g.Ziel > 0 {
		return g.Ziel
	}
	return ztZiel
}

func ztEinstiegFuer(g *ZehnTausendGame) int {
	if g != nil && g.Einstieg > 0 {
		return g.Einstieg
	}
	return ztEinstieg
}

// ztSichereMitRumpf prüft die Wertung aus dem Rumpf und trägt sie ein.
func ztSichereMitRumpf(g *ZehnTausendGame, in ztEingabe) (int, bool, error) {
	if in.Punkte == nil || in.Dazu == nil || in.ZugPunkte == nil {
		return 0, false, fmt.Errorf("Diese Spielseite ist zu alt – bitte neu laden.")
	}
	return ztSichere(g, in.Auswahl, *in.Punkte, *in.Dazu, *in.ZugPunkte)
}

// ztWuerfle würfelt alle nicht gesicherten Würfel neu.
func ztWuerfle(g *ZehnTausendGame) []int {
	// Ein neuer Wurf beginnt eine eigene Punktgruppe.
	g.WurfGesichert = make([]bool, 6)
	g.WurfPunkte = 0
	geworfen := []int{}
	for i := 0; i < 6; i++ {
		if g.Gesichert[i] {
			continue
		}
		g.Wuerfel[i] = rand.Intn(6) + 1
		geworfen = append(geworfen, g.Wuerfel[i])
	}
	g.Wuerfe++
	return geworfen
}

// ztFehlwurf prüft einen Wurf und beendet den Zug, wenn nichts zählt.
func ztFehlwurf(g *ZehnTausendGame, geworfen []int, name string) bool {
	if ztHatPunkte(geworfen) {
		return false
	}
	verloren := g.ZugPunkte
	ztNaechster(g)
	g.Fehlwurf = true
	g.FehlwurfNr++
	g.FehlwurfWuerfel = append([]int(nil), geworfen...)
	g.FehlwurfVerloren = verloren
	g.FehlwurfNaechster = g.Players[g.Current].Name
	g.Note = name + " hat einen Fehlwurf (" + ztListe(geworfen) + ")"
	if verloren > 0 {
		g.Note += " – " + strconv.Itoa(verloren) + " Punkte sind weg."
	} else {
		g.Note += " – der Zug wechselt."
	}
	g.Note += " Jetzt ist " + g.Players[g.Current].Name + " dran."
	return true
}

func ztListe(werte []int) string {
	teile := make([]string, 0, len(werte))
	for _, w := range werte {
		teile = append(teile, strconv.Itoa(w))
	}
	return strings.Join(teile, " · ")
}

func cloneZehnTausend(g *ZehnTausendGame) *ZehnTausendGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Players = append([]ZTPlayer(nil), g.Players...)
	c.Wuerfel = append([]int(nil), g.Wuerfel...)
	c.Gesichert = append([]bool(nil), g.Gesichert...)
	c.WurfGesichert = append([]bool(nil), g.WurfGesichert...)
	c.FehlwurfWuerfel = append([]int(nil), g.FehlwurfWuerfel...)
	return &c
}

func zehnTausendRemoveSeat(g *ZehnTausendGame, id, name string) (bool, bool, int) {
	idx := ztFindPlayer(g, id)
	if idx < 0 {
		return false, false, len(g.Players)
	}
	g.Players = append(g.Players[:idx], g.Players[idx+1:]...)
	if len(g.Players) < 2 {
		return true, true, len(g.Players)
	}
	if g.HostID == id {
		g.HostID = g.Players[0].ID
	}
	if g.Current > idx {
		g.Current--
	}
	if g.Current >= len(g.Players) {
		g.Current = 0
	}
	ztNeuerZug(g)
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Players)) + " Spielern weiter."
	return true, false, len(g.Players)
}

// ztBank schreibt die Zugpunkte gut und wechselt den Spieler. false heißt:
// Die 350 Punkte fürs Speichern sind noch nicht erreicht. Bei 10.000 endet
// die Partie; der Aufrufer setzt keine weitere Meldung mehr.
func ztBank(g *ZehnTausendGame, seat int) bool {
	einstieg := ztEinstiegFuer(g)
	ziel := ztZielFuer(g)
	if seat < 0 || seat >= len(g.Players) || g.ZugPunkte < einstieg {
		return false
	}
	summe := g.ZugPunkte
	g.Players[seat].Punkte += summe
	g.Note = g.Players[seat].Name + " sichert " + strconv.Itoa(summe) + " Punkte. Konto: " +
		strconv.Itoa(g.Players[seat].Punkte) + " von " + strconv.Itoa(ziel) + "."
	if g.Players[seat].Punkte >= ziel {
		g.Status = "finished"
		g.Winner = g.Players[seat].Name
		g.Note = g.Players[seat].Name + " gewinnt mit " + strconv.Itoa(g.Players[seat].Punkte) + " Punkten!"
		return true
	}
	ztNaechster(g)
	g.Note += " Jetzt ist " + g.Players[g.Current].Name + " dran."
	return true
}

func zehnTausendHandler(w http.ResponseWriter, r *http.Request) {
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
		game := cloneZehnTausend(room.ZehnTausend)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input ztEingabe
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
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

	// Jede Aktion räumt die Fehlwurf-Meldung ab; ein neuer Fehlwurf setzt sie
	// gleich wieder. So bleibt sie genau bis zum nächsten Zug stehen.
	if room.ZehnTausend != nil {
		room.ZehnTausend.Fehlwurf = false
	}

	// Jede Aktion braucht eine laufende Partie, den eigenen Sitz und die Reihe.
	// Der Helfer antwortet selbst und gibt false zurück, wenn etwas fehlt.
	amZug := func(brauchtWurf bool) (*ZehnTausendGame, int, bool) {
		game := room.ZehnTausend
		if game == nil || game.Status != "active" {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine aktive Partie.", http.StatusConflict)
			return nil, 0, false
		}
		seat := ztFindPlayer(game, input.ID)
		if seat < 0 {
			mu.Unlock()
			http.Error(w, "Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return nil, 0, false
		}
		if game.Current != seat {
			mu.Unlock()
			http.Error(w, "Der andere Spieler ist an der Reihe.", http.StatusConflict)
			return nil, 0, false
		}
		if brauchtWurf && game.Wuerfe == 0 {
			mu.Unlock()
			http.Error(w, "Du musst zuerst würfeln.", http.StatusConflict)
			return nil, 0, false
		}
		return game, seat, true
	}

	switch action {
	case "create":
		if room.ZehnTausend != nil && room.ZehnTausend.Status != "finished" {
			mu.Unlock()
			http.Error(w, "In diesem Spielraum läuft bereits eine 10.000-Runde.", http.StatusConflict)
			return
		}
		ziel := input.Ziel
		if ziel == 0 {
			ziel = ztZiel
		}
		if ziel != 5000 && ziel != 10000 && ziel != 15000 {
			mu.Unlock()
			http.Error(w, "Ziel muss 5000, 10000 oder 15000 Punkte sein.", http.StatusBadRequest)
			return
		}
		einstieg := input.Einstieg
		if einstieg == 0 {
			einstieg = ztEinstieg
		}
		if einstieg != 350 && einstieg != 500 {
			mu.Unlock()
			http.Error(w, "Einstieg muss 350 oder 500 Punkte sein.", http.StatusBadRequest)
			return
		}
		game := &ZehnTausendGame{
			ID:       randomCode(),
			HostID:   input.ID,
			Status:   "invited",
			Ziel:     ziel,
			Einstieg: einstieg,
		}
		ztNeuerZug(game)
		game.Players = append(game.Players, ztNewPlayer(input.ID, player.Name, 0))
		game.Note = player.Name + " eröffnet eine 10.000-Runde."
		room.ZehnTausend = game
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "eröffnet eine 10.000-Runde – bis zu 6 Spieler, mitspielen über die Spielkarte.",
			Time:     uhrzeit(time.Now()),
			SenderID: input.ID,
		})

	case "join":
		game := room.ZehnTausend
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es läuft gerade keine offene 10.000-Runde.", http.StatusConflict)
			return
		}
		if ztFindPlayer(game, input.ID) >= 0 {
			break
		}
		if len(game.Players) >= ztMaxPlayers {
			mu.Unlock()
			http.Error(w, "Diese 10.000-Runde ist mit 6 Spielern voll.", http.StatusConflict)
			return
		}
		game.Players = append(game.Players, ztNewPlayer(input.ID, player.Name, len(game.Players)))
		game.Note = player.Name + " spielt mit."
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "setzt sich zur 10.000-Runde.",
			Time:     uhrzeit(time.Now()),
			SenderID: input.ID,
		})

	case "start":
		game := room.ZehnTausend
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet keine 10.000-Runde auf den Start.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			mu.Unlock()
			http.Error(w, "Nur der Gastgeber kann die Runde starten.", http.StatusForbidden)
			return
		}
		if len(game.Players) < 2 {
			mu.Unlock()
			http.Error(w, "10.000 braucht mindestens zwei Spieler am Tisch.", http.StatusConflict)
			return
		}
		game.Status = "active"
		game.Current = 0
		ztNeuerZug(game)
		game.Note = "Das Spiel beginnt! " + game.Players[0].Name + " würfelt zuerst."

	case "roll":
		game, _, ok := amZug(false)
		if !ok {
			return
		}
		if game.Wuerfe > 0 {
			mu.Unlock()
			http.Error(w, "Du hast schon gewürfelt – nimm WEITERWÜRFELN.", http.StatusConflict)
			return
		}
		geworfen := ztWuerfle(game)
		if ztFehlwurf(game, geworfen, player.Name) {
			break
		}
		game.Note = player.Name + " würfelt: " + ztListe(geworfen) + "."

	case "weiter":
		game, _, ok := amZug(true)
		if !ok {
			return
		}
		/* Erst auf einer Kopie prüfen: Weiterwürfeln braucht einen in diesem
		   Wurf gewerteten, markierten Würfel – eine liegende Eins oder Fünf
		   allein reicht nicht. So bleibt der echte Stand bei einer Ablehnung
		   unberührt. Liegen alle sechs, ist die Prüfung gegenstandslos. */
		probe := cloneZehnTausend(game)
		if _, alle, wertFehler := ztSichereMitRumpf(probe, input); wertFehler != nil {
			mu.Unlock()
			http.Error(w, wertFehler.Error(), http.StatusBadRequest)
			return
		} else if !alle && probe.WurfPunkte == 0 {
			mu.Unlock()
			http.Error(w, "Markiere mindestens einen Würfel, der Punkte bringt – erst dann geht es weiter.", http.StatusConflict)
			return
		}
		sicher, alle, wertFehler := ztSichereMitRumpf(game, input)
		if wertFehler != nil {
			mu.Unlock()
			http.Error(w, wertFehler.Error(), http.StatusBadRequest)
			return
		}
		if alle {
			// Alle sechs Würfel sind verbraucht und kommen zurück; die Zugpunkte
			// bleiben. Danach geht es gleich mit allen sechs weiter.
			punkte := game.ZugPunkte
			ztNaechsterWurf(game)
			geworfen := ztWuerfle(game)
			if ztFehlwurf(game, geworfen, player.Name) {
				break
			}
			game.Note = player.Name + " hat alle sechs Würfel verbraucht – sie kommen alle zurück. Zug: " +
				strconv.Itoa(punkte) + " Punkte. Neuer Wurf: " + ztListe(geworfen) + "."
			break
		}
		geworfen := ztWuerfle(game)
		if ztFehlwurf(game, geworfen, player.Name) {
			break
		}
		game.Note = player.Name + " würfelt weiter: " + ztListe(geworfen) + "."
		if sicher > 0 {
			game.Note = strconv.Itoa(sicher) + " Punkte gesichert. " + game.Note
		}
		game.Note += " Zug: " + strconv.Itoa(game.ZugPunkte) + " Punkte."

	case "waehlen":
		// Die Seite hat die Auswahl bereits gerechnet. Hier wird nur die
		// Wertung eingetragen – ohne Wurf, ohne Bank, ohne Spielerwechsel.
		game, _, ok := amZug(true)
		if !ok {
			return
		}
		if _, _, wertFehler := ztSichereMitRumpf(game, input); wertFehler != nil {
			mu.Unlock()
			http.Error(w, wertFehler.Error(), http.StatusBadRequest)
			return
		}

	case "sichern":
		game, seat, ok := amZug(true)
		if !ok {
			return
		}
		if _, _, wertFehler := ztSichereMitRumpf(game, input); wertFehler != nil {
			mu.Unlock()
			http.Error(w, wertFehler.Error(), http.StatusBadRequest)
			return
		}
		if !ztBank(game, seat) {
			mu.Unlock()
			einstieg := ztEinstiegFuer(game)
			http.Error(w, "Erst ab "+strconv.Itoa(einstieg)+" Punkten speichern – es fehlen noch "+
				strconv.Itoa(einstieg-game.ZugPunkte)+".", http.StatusConflict)
			return
		}

	case "reset":
		game := room.ZehnTausend
		if game == nil || game.Status != "finished" {
			mu.Unlock()
			http.Error(w, "Ein neues Spiel ist erst nach Spielende möglich.", http.StatusConflict)
			return
		}
		if ztFindPlayer(game, input.ID) < 0 {
			mu.Unlock()
			http.Error(w, "Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		fresh := &ZehnTausendGame{
			ID:       game.ID,
			HostID:   game.HostID,
			Status:   "invited",
			Ziel:     ztZielFuer(game),
			Einstieg: ztEinstiegFuer(game),
		}
		ztNeuerZug(fresh)
		for i, p := range game.Players {
			fresh.Players = append(fresh.Players, ztNewPlayer(p.ID, p.Name, i))
		}
		fresh.Note = "Neue Runde – der Gastgeber startet."
		room.ZehnTausend = fresh

	default:
		mu.Unlock()
		http.Error(w, "Unbekannte 10.000-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	result := cloneZehnTausend(room.ZehnTausend)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

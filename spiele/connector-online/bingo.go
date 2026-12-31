package main

import (
	"encoding/json"
	"math/rand"
	"net/http"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

// Bingo: Jeder hat eine eigene 5×5-Karte mit 25 verschiedenen Zahlen aus 1–75.
// Es gibt keine Buchstaben und kein Freifeld. Der Server zieht alle 7,5
// Sekunden automatisch eine noch nicht gezogene Zahl; beide Spieler sehen
// dieselbe Zahl und markieren nur auf ihrer eigenen Karte. Wer zuerst eine
// volle waagerechte, senkrechte oder diagonale Reihe markiert, gewinnt.
const (
	bingoMaxSpieler = 6
	bingoFeld       = 25
	bingoReihen     = 5
	bingoMaxZahl    = 75
)

var bingoTakt = 7500 * time.Millisecond

// bingoJetzt ist die Uhr des Servers; Tests stellen sie auf eine feste Zeit.
var bingoJetzt = time.Now

var bingoZiele = map[string]string{
	"eins": "Eine Reihe",
	"zwei": "Zwei Reihen",
	"voll": "Volle Karte",
}

var bingoGewinnlinien = func() [][]int {
	var listen [][]int
	for zeile := 0; zeile < bingoReihen; zeile++ {
		linie := make([]int, bingoReihen)
		for spalte := 0; spalte < bingoReihen; spalte++ {
			linie[spalte] = zeile*bingoReihen + spalte
		}
		listen = append(listen, linie)
	}
	for spalte := 0; spalte < bingoReihen; spalte++ {
		linie := make([]int, bingoReihen)
		for zeile := 0; zeile < bingoReihen; zeile++ {
			linie[zeile] = zeile*bingoReihen + spalte
		}
		listen = append(listen, linie)
	}
	listen = append(listen, []int{0, 6, 12, 18, 24}, []int{4, 8, 12, 16, 20})
	return listen
}()

type BingoSpieler struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	Gewonnen     bool     `json:"gewonnen"`
	KartenAnzahl int      `json:"kartenAnzahl"`       // 1 oder 2, für alle sichtbar
	Karten       [][]int  `json:"karten,omitempty"`   // nur die eigenen Karten gehen hinaus
	Markiert     [][]int  `json:"markiert,omitempty"` // je Karte: nur die eigenen Marken gehen hinaus
	Marken       [][]bool `json:"-"`                  // je Karte ein Eintrag je Feld
	Anzahl       []int    `json:"anzahl"`             // je Karte markierte Felder, für alle sichtbar
	Linien       []int    `json:"linien"`             // je Karte volle Reihen/Spalten/Diagonalen
}

type BingoGame struct {
	ID           string         `json:"id"`
	HostID       string         `json:"hostId"`
	Status       string         `json:"status"` // invited, spiel, ende
	Runde        int            `json:"runde"`
	Ziel         string         `json:"ziel"`
	Gezogen      []int          `json:"gezogen"`
	Rest         int            `json:"rest"` // noch nicht gezogene Zahlen
	Spieler      []BingoSpieler `json:"spieler"`
	Sieger       string         `json:"sieger,omitempty"`
	SiegerName   string         `json:"siegerName,omitempty"`
	Note         string         `json:"note,omitempty"`
	Pausiert     bool           `json:"pausiert"`
	NaechsteZeit int64          `json:"naechsteZeit"` // Millisekunden seit 1970; 0 bei Pause/Ende
	RestMs       int64          `json:"restMs"`       // Rest bis zur nächsten Ziehung, solange pausiert
}

func bingoKarteBauenMit(rng *rand.Rand) []int {
	pool := make([]int, bingoMaxZahl)
	for i := range pool {
		pool[i] = i + 1
	}
	rng.Shuffle(len(pool), func(i, j int) { pool[i], pool[j] = pool[j], pool[i] })
	return append([]int{}, pool[:bingoFeld]...)
}

// karteBauen erzeugt eine zufällige Karte: 25 verschiedene Zahlen aus 1–75.
func karteBauen() []int {
	return bingoKarteBauenMit(bingoZufall())
}

func bingoKartenGleich(a, b []int) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

// bingoKartenZahl begrenzt die persönliche Kartenzahl auf 1 oder 2.
func bingoKartenZahl(anzahl int) int {
	if anzahl == 2 {
		return 2
	}
	return 1
}

func bingoNeueMarken(kartenAnzahl int) [][]bool {
	n := bingoKartenZahl(kartenAnzahl)
	marken := make([][]bool, n)
	for i := range marken {
		marken[i] = make([]bool, bingoFeld)
	}
	return marken
}

func bingoLinien(marken []bool) int {
	if len(marken) != bingoFeld {
		return 0
	}
	linien := 0
	for _, linie := range bingoGewinnlinien {
		voll := true
		for _, feld := range linie {
			if !marken[feld] {
				voll = false
				break
			}
		}
		if voll {
			linien++
		}
	}
	return linien
}

func bingoAnzahl(marken []bool) int {
	n := 0
	for i := 0; i < bingoFeld && i < len(marken); i++ {
		if marken[i] {
			n++
		}
	}
	return n
}

func bingoZielTitel(ziel string) string {
	if titel, ok := bingoZiele[ziel]; ok {
		return titel
	}
	return bingoZiele["eins"]
}

func bingoZielErreicht(marken []bool, ziel string) bool {
	if len(marken) != bingoFeld {
		return false
	}
	switch ziel {
	case "zwei":
		return bingoLinien(marken) >= 2
	case "voll":
		return bingoAnzahl(marken) >= bingoFeld
	default:
		return bingoLinien(marken) >= 1
	}
}

// bingoAuffrischen hält Anzahl, Linien und Markenliste je Karte aktuell.
// Karten werden nie vermischt: jede Karte hat eigene Marken und Zähler.
func (g *BingoGame) bingoAuffrischen() {
	for i := range g.Spieler {
		s := &g.Spieler[i]
		s.KartenAnzahl = bingoKartenZahl(s.KartenAnzahl)
		n := len(s.Marken)
		s.Anzahl = make([]int, n)
		s.Linien = make([]int, n)
		s.Markiert = make([][]int, n)
		for k := 0; k < n; k++ {
			s.Markiert[k] = make([]int, 0)
			for feld, marke := range s.Marken[k] {
				if !marke {
					continue
				}
				s.Anzahl[k]++
				if k < len(s.Karten) && feld < len(s.Karten[k]) && s.Karten[k][feld] > 0 {
					s.Markiert[k] = append(s.Markiert[k], s.Karten[k][feld])
				}
			}
			s.Linien[k] = bingoLinien(s.Marken[k])
		}
	}
	g.Rest = bingoMaxZahl - len(g.Gezogen)
}

func bingoNeuesSpiel(hostID, hostName, id string) *BingoGame {
	return &BingoGame{
		ID: id, HostID: hostID, Status: "invited", Ziel: "eins",
		// Leere Listen statt null: die Seiten rechnen mit ihnen.
		Gezogen: []int{}, Rest: bingoMaxZahl,
		Spieler: []BingoSpieler{{
			ID: hostID, Name: hostName, KartenAnzahl: 1,
			Anzahl: []int{}, Linien: []int{},
		}},
	}
}

// bingoKarten verteilt neue, unterschiedliche Karten und setzt die Runde
// vollständig zurück (Ziehungen, Markierungen, Pause, Sieger, Takt). Jeder
// Spieler erhält seine eigene Kartenzahl (1 oder 2); alle Karten am Tisch
// unterscheiden sich.
func (g *BingoGame) bingoKarten() {
	rng := bingoZufall()
	vergeben := make([][]int, 0, len(g.Spieler)*2)
	for i := range g.Spieler {
		anzahl := bingoKartenZahl(g.Spieler[i].KartenAnzahl)
		g.Spieler[i].KartenAnzahl = anzahl
		karten := make([][]int, 0, anzahl)
		for k := 0; k < anzahl; k++ {
			var karte []int
			for versuch := 0; versuch < 10000; versuch++ {
				karte = bingoKarteBauenMit(rng)
				doppelt := false
				for _, alte := range vergeben {
					if bingoKartenGleich(alte, karte) {
						doppelt = true
						break
					}
				}
				if !doppelt {
					break
				}
			}
			vergeben = append(vergeben, karte)
			karten = append(karten, karte)
		}
		g.Spieler[i].Karten = karten
		g.Spieler[i].Marken = bingoNeueMarken(anzahl)
		g.Spieler[i].Gewonnen = false
		g.Spieler[i].Anzahl = make([]int, anzahl)
		g.Spieler[i].Linien = make([]int, anzahl)
		g.Spieler[i].Markiert = make([][]int, anzahl)
	}
	g.Gezogen = []int{}
	g.Sieger = ""
	g.SiegerName = ""
	g.Pausiert = false
	g.RestMs = 0
	g.Status = "spiel"
	g.NaechsteZeit = bingoJetzt().Add(bingoTakt).UnixMilli()
	g.bingoAuffrischen()
}

func (g *BingoGame) sitz(id string) int {
	for i := range g.Spieler {
		if g.Spieler[i].ID == id {
			return i
		}
	}
	return -1
}

// bingoSaat stellt den Zufall der Karten und Züge auf einen festen Wert
// (Tests). 0 heißt: echter Zufall.
var bingoSaat atomic.Int64

var bingoZaehler atomic.Int64

// bingoZufall liefert den Zufall für Karten und Züge. Mit gesetzter Saat
// entsteht je Aufruf dieselbe Folge – so sind Prüfläufe wiederholbar.
func bingoZufall() *rand.Rand {
	if s := bingoSaat.Load(); s != 0 {
		return rand.New(rand.NewSource(s + bingoZaehler.Add(1)))
	}
	return rand.New(rand.NewSource(time.Now().UnixNano()))
}

// bingoZahlText liefert die reine Zahl ohne Buchstaben.
func bingoZahlText(zahl int) string {
	return strconv.Itoa(zahl)
}

func enthaeltZahl(zahlen []int, zahl int) bool {
	for _, z := range zahlen {
		if z == zahl {
			return true
		}
	}
	return false
}

// bingoZiehen zieht genau eine noch nicht gezogene Zahl. Nach der 75. Zahl
// bleibt eine kurze Gnadenfrist von 7,5 Sekunden zum Fertigmarkieren; erst
// danach endet die Runde ohne Gewinner.
func (g *BingoGame) bingoZiehen() (int, string) {
	if len(g.Gezogen) >= bingoMaxZahl {
		g.bingoBeenden(-1, "Alle 75 Zahlen sind gezogen – kein Gewinner.")
		return 0, "Alle 75 Zahlen sind gezogen."
	}
	offen := make([]int, 0, bingoMaxZahl-len(g.Gezogen))
	for zahl := 1; zahl <= bingoMaxZahl; zahl++ {
		if !enthaeltZahl(g.Gezogen, zahl) {
			offen = append(offen, zahl)
		}
	}
	if len(offen) == 0 {
		g.bingoBeenden(-1, "Alle 75 Zahlen sind gezogen – kein Gewinner.")
		return 0, "Alle 75 Zahlen sind gezogen."
	}
	zahl := offen[bingoZufall().Intn(len(offen))]
	g.Gezogen = append(g.Gezogen, zahl)
	g.Note = "Zahl " + bingoZahlText(zahl) + " gezogen."
	g.bingoAuffrischen()
	if len(g.Gezogen) >= bingoMaxZahl {
		g.NaechsteZeit = bingoJetzt().Add(bingoTakt).UnixMilli()
		g.Note = "Alle 75 Zahlen sind gezogen – letzte Chance zum Markieren."
	}
	return zahl, ""
}

// bingoFortschreiben zieht alle Zahlen, deren 7,5-Sekunden-Termin erreicht
// ist. Der Aufruf läuft unter der Raum-Sperre; die Clients holen den Stand
// regelmäßig, sodass beide Seiten denselben Stand sehen.
func (g *BingoGame) bingoFortschreiben() {
	if g == nil || g.Status != "spiel" || g.Pausiert {
		return
	}
	jetzt := bingoJetzt().UnixMilli()
	if g.NaechsteZeit == 0 {
		g.NaechsteZeit = bingoJetzt().Add(bingoTakt).UnixMilli()
		return
	}
	schutz := 0
	for g.Status == "spiel" && !g.Pausiert && jetzt >= g.NaechsteZeit && schutz < bingoMaxZahl+5 {
		schutz++
		if len(g.Gezogen) >= bingoMaxZahl {
			g.bingoBeenden(-1, "Alle 75 Zahlen sind gezogen – kein Gewinner.")
			break
		}
		g.bingoZiehen()
		if g.Status == "spiel" {
			if len(g.Gezogen) >= bingoMaxZahl {
				break // Gnadenfrist läuft ab NaechsteZeit; nicht weiterziehen.
			}
			g.NaechsteZeit += bingoTakt.Milliseconds()
		} else {
			g.NaechsteZeit = 0
		}
	}
}

// bingoMarkieren setzt oder entfernt eine Marke auf genau einer eigenen Karte.
// Markiert werden dürfen nur bereits gezogene Zahlen. Wird dadurch das Ziel
// auf dieser Karte erreicht, endet die Runde sofort mit diesem Spieler als
// Sieger. Marken und Gewinnprüfung bleiben je Karte getrennt.
func (g *BingoGame) bingoMarkieren(sitz, karte, zahl int) string {
	if g.Status != "spiel" {
		return "Gerade läuft keine Runde."
	}
	if sitz < 0 || sitz >= len(g.Spieler) {
		return "Du spielst nicht mit."
	}
	s := &g.Spieler[sitz]
	if karte < 0 || karte >= len(s.Karten) || karte >= len(s.Marken) {
		return "Diese Karte gibt es nicht."
	}
	feld := -1
	for i, wert := range s.Karten[karte] {
		if wert == zahl {
			feld = i
			break
		}
	}
	if feld < 0 {
		return "Diese Zahl steht nicht auf deiner Karte."
	}
	if !enthaeltZahl(g.Gezogen, zahl) {
		return "Diese Zahl wurde noch nicht gezogen."
	}
	s.Marken[karte][feld] = !s.Marken[karte][feld]
	g.bingoAuffrischen()
	if s.Marken[karte][feld] && bingoZielErreicht(s.Marken[karte], g.Ziel) {
		g.bingoBeenden(sitz, s.Name+" hat Bingo und gewinnt die Runde.")
	}
	return ""
}

func (g *BingoGame) bingoPausieren() {
	g.bingoFortschreiben()
	if g.Pausiert || g.Status != "spiel" {
		return
	}
	rest := g.NaechsteZeit - bingoJetzt().UnixMilli()
	if rest < 0 {
		rest = 0
	}
	if rest > bingoTakt.Milliseconds() {
		rest = bingoTakt.Milliseconds()
	}
	g.RestMs = rest
	g.Pausiert = true
	g.NaechsteZeit = 0
}

func (g *BingoGame) bingoWeiter() {
	if !g.Pausiert || g.Status != "spiel" {
		return
	}
	rest := g.RestMs
	if rest <= 0 {
		rest = 1
	}
	if rest > bingoTakt.Milliseconds() {
		rest = bingoTakt.Milliseconds()
	}
	g.NaechsteZeit = bingoJetzt().UnixMilli() + rest
	g.RestMs = 0
	g.Pausiert = false
}

// bingoBeenden schließt die Runde; sitz < 0 heißt: niemand hat gewonnen.
func (g *BingoGame) bingoBeenden(sitz int, note string) {
	g.Status = "ende"
	g.Sieger = ""
	g.SiegerName = ""
	g.Pausiert = false
	g.NaechsteZeit = 0
	g.RestMs = 0
	if sitz >= 0 && sitz < len(g.Spieler) {
		g.Spieler[sitz].Gewonnen = true
		g.Sieger = g.Spieler[sitz].ID
		g.SiegerName = g.Spieler[sitz].Name
	}
	g.Note = note
	g.bingoAuffrischen()
}

// bingoAnzeige kopiert den Stand für einen Betrachter: fremde Karten und
// Marken bleiben draußen, Ziehungen und Spielstände sind für alle gleich.
func bingoAnzeige(g *BingoGame, id string) *BingoGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Gezogen = append([]int{}, g.Gezogen...)
	c.Spieler = make([]BingoSpieler, len(g.Spieler))
	for i := range g.Spieler {
		quelle := g.Spieler[i]
		c.Spieler[i] = quelle
		c.Spieler[i].Marken = nil
		c.Spieler[i].Anzahl = append([]int{}, quelle.Anzahl...)
		c.Spieler[i].Linien = append([]int{}, quelle.Linien...)
		if quelle.ID == id {
			c.Spieler[i].Karten = make([][]int, len(quelle.Karten))
			for k := range quelle.Karten {
				c.Spieler[i].Karten[k] = append([]int{}, quelle.Karten[k]...)
			}
			c.Spieler[i].Markiert = make([][]int, len(quelle.Markiert))
			for k := range quelle.Markiert {
				c.Spieler[i].Markiert[k] = append([]int{}, quelle.Markiert[k]...)
			}
		} else {
			c.Spieler[i].Karten = nil
			c.Spieler[i].Markiert = nil
		}
	}
	return &c
}

func bingoHandler(w http.ResponseWriter, r *http.Request) {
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
		if room.Bingo != nil {
			room.Bingo.bingoFortschreiben()
		}
		game := bingoAnzeige(room.Bingo, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID     string `json:"id"`
		Zahl   int    `json:"zahl"`
		Karte  int    `json:"karte"`  // 0 oder 1: welche eigene Karte markiert wird
		Karten int    `json:"karten"` // 1 oder 2: persönliche Kartenzahl
	}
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
	fail := func(text string, status int) {
		mu.Unlock()
		http.Error(w, text, status)
	}
	// Erst fällige Ziehungen nachholen, damit jede Aktion auf dem aktuellen
	// Stand arbeitet (z. B. Markieren genau nach dem 7,5-Sekunden-Takt).
	if room.Bingo != nil {
		room.Bingo.bingoFortschreiben()
	}
	// amTisch liefert die Runde in der erwarteten Lage und den eigenen Platz.
	// Ohne Runde ist es ein Konflikt, ohne eigenen Platz eine Absage.
	amTisch := func(status, fehlt, nichtDabei string) (*BingoGame, int, string, int) {
		g := room.Bingo
		if g == nil || g.Status != status {
			return nil, -1, fehlt, http.StatusConflict
		}
		sitz := g.sitz(input.ID)
		if sitz < 0 {
			return nil, -1, nichtDabei, http.StatusForbidden
		}
		return g, sitz, "", 0
	}

	switch action {
	case "create":
		if room.Bingo != nil && !room.gameSlotFree(room.Bingo.Status, bingoIDs(room.Bingo)...) {
			fail("In diesem Spielraum läuft bereits eine Bingo-Runde.", http.StatusConflict)
			return
		}
		room.Bingo = bingoNeuesSpiel(input.ID, player.Name, randomCode())
		room.Bingo.Spieler[0].KartenAnzahl = bingoKartenZahl(input.Karten)
		room.Bingo.Note = player.Name + " eröffnet eine Runde Bingo."
	case "join":
		g := room.Bingo
		if g == nil || g.Status != "invited" {
			fail("Es gibt keine offene Runde.", http.StatusConflict)
			return
		}
		if g.sitz(input.ID) >= 0 {
			fail("Du sitzt schon am Tisch.", http.StatusConflict)
			return
		}
		if len(g.Spieler) >= bingoMaxSpieler {
			fail("Der Tisch ist voll (höchstens "+strconv.Itoa(bingoMaxSpieler)+" Spieler).", http.StatusConflict)
			return
		}
		g.Spieler = append(g.Spieler, BingoSpieler{
			ID: input.ID, Name: player.Name, KartenAnzahl: bingoKartenZahl(input.Karten),
			Anzahl: []int{}, Linien: []int{},
		})
	case "start":
		g, _, problem, code := amTisch("invited", "Es gibt keine offene Runde.", "Du sitzt nicht an diesem Tisch.")
		if problem != "" {
			fail(problem, code)
			return
		}
		if len(g.Spieler) < 2 {
			fail("Bingo braucht mindestens zwei Spieler.", http.StatusConflict)
			return
		}
		g.Runde = 1
		g.bingoKarten()
		g.Note = "Runde 1 läuft – alle 7,5 Sekunden eine neue Zahl."
	case "pause":
		g, sitz, problem, code := amTisch("spiel", "Gerade läuft keine Runde.", "Du spielst nicht mit.")
		if problem != "" {
			fail(problem, code)
			return
		}
		g.bingoPausieren()
		if g.Pausiert {
			g.Note = g.Spieler[sitz].Name + " hat pausiert."
		}
	case "weiter":
		g, sitz, problem, code := amTisch("spiel", "Gerade läuft keine Runde.", "Du spielst nicht mit.")
		if problem != "" {
			fail(problem, code)
			return
		}
		if g.Pausiert {
			g.bingoWeiter()
			g.Note = g.Spieler[sitz].Name + " setzt fort."
		}
	case "markieren":
		g, sitz, problem, code := amTisch("spiel", "Gerade läuft keine Runde.", "Du spielst nicht mit.")
		if problem != "" {
			fail(problem, code)
			return
		}
		if text := g.bingoMarkieren(sitz, input.Karte, input.Zahl); text != "" {
			fail(text, http.StatusConflict)
			return
		}
	case "karten":
		g := room.Bingo
		if g == nil || g.sitz(input.ID) < 0 {
			fail("Du spielst nicht mit.", http.StatusForbidden)
			return
		}
		if g.Status != "invited" && g.Status != "ende" {
			fail("Die Kartenzahl lässt sich nur vor der Runde ändern.", http.StatusConflict)
			return
		}
		g.Spieler[g.sitz(input.ID)].KartenAnzahl = bingoKartenZahl(input.Karten)
		g.bingoAuffrischen()
	case "naechste":
		g, _, problem, code := amTisch("ende", "Es läuft keine beendete Runde.", "Du spielst nicht mit.")
		if problem != "" {
			fail(problem, code)
			return
		}
		g.Runde++
		g.bingoKarten()
		g.Note = "Runde " + strconv.Itoa(g.Runde) + " – neue Karten, alle 7,5 Sekunden eine neue Zahl."
	case "reset":
		if room.Bingo != nil && room.Bingo.HostID != input.ID {
			fail("Nur der Gastgeber kann die Runde schließen.", http.StatusForbidden)
			return
		}
		room.Bingo = nil
	default:
		fail("Unbekannte Aktion.", http.StatusBadRequest)
		return
	}
	room.LastActive = time.Now()
	game := bingoAnzeige(room.Bingo, input.ID)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": game})
}

func bingoIDs(g *BingoGame) []string {
	ids := make([]string, 0, len(g.Spieler))
	for _, s := range g.Spieler {
		ids = append(ids, s.ID)
	}
	return ids
}

// bingoRemoveSeat nimmt einen Spieler aus der Runde (Verlassen/Abbruch).
func bingoRemoveSeat(g *BingoGame, id, name string) (bool, bool, int) {
	sitz := g.sitz(id)
	if sitz < 0 {
		return false, false, len(g.Spieler)
	}
	g.Spieler = append(g.Spieler[:sitz], g.Spieler[sitz+1:]...)
	if len(g.Spieler) < 2 {
		return true, true, len(g.Spieler)
	}
	if g.HostID == id {
		g.HostID = g.Spieler[0].ID
	}
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Spieler)) + " Spielern weiter."
	g.bingoAuffrischen()
	return true, false, len(g.Spieler)
}

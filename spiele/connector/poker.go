package main

import (
	"encoding/json"
	"fmt"
	"math/rand"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

// Texas Hold'em für den Connector. Standard: 10 € (1000 Cent) Startchips,
// kleine Blinds 10 ct, große 20 ct, Schrittweite 10 ct. Startchips und
// Blinds sind pro Tisch einstellbar; der Schritt ist der kleine Blind.

const (
	pokerStartChips = 1000
	pokerKleinerBB  = 10
	pokerGrosserBB  = 20
	pokerMaxSpieler = 6
	pokerSchritt    = 10
)

func pokerChipsFuer(g *PokerGame) int {
	if g != nil && g.StartChips > 0 {
		return g.StartChips
	}
	return pokerStartChips
}

func pokerSchrittFuer(g *PokerGame) int {
	if g != nil && g.Schritt > 0 {
		return g.Schritt
	}
	return pokerSchritt
}

func pokerBlindsFuer(g *PokerGame) (int, int) {
	if g != nil && len(g.Blinds) >= 2 && g.Blinds[0] > 0 && g.Blinds[1] >= g.Blinds[0] {
		return g.Blinds[0], g.Blinds[1]
	}
	return pokerKleinerBB, pokerGrosserBB
}

func pokerBlindText(cent int) string {
	if cent < 100 {
		return strconv.Itoa(cent) + " ct"
	}
	return pokerEuro(cent)
}

// ---------------------------------------------------------------- Varianten

// Reihenfolge der virtuellen Kleidungsstücke: zuerst außen, dann innen.
var pokerKleidungStandard = []string{"jacke", "oberteil", "strümpfe", "hose", "schuhe", "accessoire"}

var pokerReihenfolgePresets = map[string][]string{
	"standard":    {"jacke", "oberteil", "strümpfe", "hose", "schuhe", "accessoire"},
	"hausordnung": {"jacke", "schuhe", "strümpfe", "hose", "oberteil", "accessoire"},
	"laessig":     {"jacke", "oberteil", "hose", "strümpfe", "schuhe", "accessoire"},
	"umgekehrt":   {"accessoire", "schuhe", "hose", "strümpfe", "oberteil", "jacke"},
}

func pokerKleidungName(id string) string {
	switch id {
	case "jacke":
		return "Jacke"
	case "oberteil":
		return "Oberteil"
	case "strümpfe":
		return "Strümpfe"
	case "hose":
		return "Hose/Rock"
	case "schuhe":
		return "Schuhe"
	case "accessoire":
		return "Accessoire"
	}
	return id
}

func pokerKleidungGueltig(id string) bool {
	for _, x := range pokerKleidungStandard {
		if x == id {
			return true
		}
	}
	return false
}

// pokerReihenfolgeAus liest eine Reihenfolge aus Vorgabe-Name, Komma-Liste
// oder JSON-Liste. Leer heißt Standardreihenfolge.
func pokerReihenfolgeAus(wert any) ([]string, string) {
	if wert == nil {
		return append([]string{}, pokerKleidungStandard...), ""
	}
	liste := []string{}
	switch v := wert.(type) {
	case string:
		s := strings.TrimSpace(v)
		if s == "" || strings.EqualFold(s, "standard") {
			return append([]string{}, pokerKleidungStandard...), ""
		}
		if preset, ok := pokerReihenfolgePresets[strings.ToLower(s)]; ok {
			return append([]string{}, preset...), ""
		}
		for _, teil := range strings.Split(s, ",") {
			liste = append(liste, strings.TrimSpace(teil))
		}
	case []any:
		for _, teil := range v {
			liste = append(liste, fmt.Sprint(teil))
		}
	case []string:
		liste = append(liste, v...)
	default:
		return nil, "Die Reihenfolge muss Text oder eine Liste sein."
	}
	out := []string{}
	gesehen := map[string]bool{}
	for _, roh := range liste {
		id := strings.ToLower(strings.TrimSpace(roh))
		if id == "" {
			continue
		}
		if !pokerKleidungGueltig(id) {
			return nil, "Unbekanntes Kleidungsstück: " + roh
		}
		if !gesehen[id] {
			gesehen[id] = true
			out = append(out, id)
		}
	}
	if len(out) == 0 {
		return nil, "Die Reihenfolge darf nicht leer sein."
	}
	return out, ""
}

type pokerTischRegeln struct {
	Variante    string
	Ziel        string
	Zielwert    int
	KleidungMax int
	Reihenfolge []string
}

// pokerRegelnLesen prüft Variante und Spielziel. Standardziel ist klassisch
// „Chips“ und bei Strip „Kleidung“.
func pokerRegelnLesen(variante, ziel string, zielwert, kleidung int, reihenfolge any) (pokerTischRegeln, string) {
	r := pokerTischRegeln{}
	r.Variante = strings.ToLower(strings.TrimSpace(variante))
	if r.Variante == "" {
		r.Variante = "klassisch"
	}
	if r.Variante != "klassisch" && r.Variante != "strip" {
		return r, "Spielvariante muss klassisch oder strip sein."
	}

	r.Ziel = strings.ToLower(strings.TrimSpace(ziel))
	if r.Ziel == "" || r.Ziel == "standard" {
		if r.Variante == "strip" {
			r.Ziel = "kleidung"
		} else {
			r.Ziel = "chips"
		}
	}
	if r.Ziel != "chips" && r.Ziel != "kleidung" && r.Ziel != "siege" && r.Ziel != "runden" {
		return r, "Unbekanntes Spielziel."
	}
	if r.Variante == "klassisch" && r.Ziel == "kleidung" {
		return r, "Das Kleidungsziel gibt es nur mit Strip-Poker."
	}
	if r.Variante == "strip" && r.Ziel == "chips" {
		return r, "Das Chipsziel gibt es nur mit klassischem Poker."
	}

	if r.Ziel == "siege" || r.Ziel == "runden" {
		if zielwert == 0 {
			if r.Ziel == "siege" {
				zielwert = 3
			} else {
				zielwert = 5
			}
		}
		max := 20
		if r.Ziel == "runden" {
			max = 50
		}
		if zielwert < 1 || zielwert > max {
			return r, "Der Zielwert muss zwischen 1 und " + strconv.Itoa(max) + " liegen."
		}
		r.Zielwert = zielwert
	}

	if kleidung == 0 {
		kleidung = 6
	}
	if kleidung < 1 || kleidung > len(pokerKleidungStandard) {
		return r, "Es können 1 bis 6 Kleidungsstücke eingestellt werden."
	}
	r.KleidungMax = kleidung
	reihenfolgeListe, meldung := pokerReihenfolgeAus(reihenfolge)
	if meldung != "" {
		return r, meldung
	}
	if r.KleidungMax > len(reihenfolgeListe) {
		r.KleidungMax = len(reihenfolgeListe)
	}
	r.Reihenfolge = reihenfolgeListe
	return r, ""
}

func pokerEinstellungen(startChips int, blinds string) (int, []int, int, string) {
	if startChips == 0 {
		startChips = pokerStartChips
	}
	if startChips != 500 && startChips != 1000 && startChips != 2000 {
		return 0, nil, 0, "Startchips müssen 500, 1000 oder 2000 sein."
	}
	blinds = strings.TrimSpace(blinds)
	if blinds == "" {
		blinds = "10/20"
	}
	klein, gross := 0, 0
	switch blinds {
	case "5/10":
		klein, gross = 5, 10
	case "10/20":
		klein, gross = 10, 20
	case "25/50":
		klein, gross = 25, 50
	default:
		return 0, nil, 0, "Blinds müssen 5/10, 10/20 oder 25/50 sein."
	}
	return startChips, []int{klein, gross}, klein, ""
}

type PokerSpieler struct {
	ID        string   `json:"id"`
	Name      string   `json:"name"`
	Chips     int      `json:"chips"`
	Einsatz   int      `json:"einsatz"` // in dieser Setzrunde schon gesetzt
	Gesetzt   int      `json:"gesetzt"` // in dieser Hand insgesamt
	Hand      []string `json:"hand"`    // zwei Karten, leer bei den anderen
	Raus      bool     `json:"raus"`    // gepasst
	AllIn     bool     `json:"allIn"`
	Gezeigt   bool     `json:"gezeigt"`   // Karten offen (Showdown)
	Gehandelt bool     `json:"gehandelt"` // in dieser Setzrunde dran gewesen

	// Strip-Poker: virtuelle Garderobe und Fortschritt je Spieler.
	Kleidung       []string `json:"kleidung,omitempty"`
	KleidungStart  int      `json:"kleidungStart,omitempty"`
	RundenGewonnen int      `json:"rundenGewonnen,omitempty"`
	Verloren       int      `json:"verloren,omitempty"`
	Ausgestiegen   bool     `json:"ausgestiegen,omitempty"`
}

// PokerRundeAbgelegt hält fest, wer in der Runde welches Kleidungsstück ablegt.
type PokerRundeAbgelegt struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Item     string `json:"item"`
	ItemName string `json:"itemName"`
}

// PokerRunde ist das Ergebnis einer gespielten Hand/Runde.
type PokerRunde struct {
	Hand        int                  `json:"hand"`
	Nummer      int                  `json:"nummer"`
	Gleichstand bool                 `json:"gleichstand"`
	SiegerID    string               `json:"siegerId,omitempty"`
	SiegerName  string               `json:"siegerName,omitempty"`
	Gewinner    []string             `json:"gewinner,omitempty"`
	Abgelegt    []PokerRundeAbgelegt `json:"abgelegt,omitempty"`
	Hinweis     string               `json:"hinweis,omitempty"`
}

type PokerGame struct {
	ID         string         `json:"id"`
	HostID     string         `json:"hostId"`
	Status     string         `json:"status"` // invited, active, ende
	Spieler    []PokerSpieler `json:"spieler"`
	Tisch      []string       `json:"tisch"`
	Pot        int            `json:"pot"`
	Hoechster  int            `json:"hoechster"`
	AmZug      int            `json:"amZug"`
	Runde      string         `json:"runde"` // preflop, flop, turn, river, showdown
	Hand       int            `json:"hand"`
	Dealer     int            `json:"dealer"`
	Note       string         `json:"note"`
	Gewinner   string         `json:"gewinner,omitempty"`
	Blinds     []int          `json:"blinds"`
	StartChips int            `json:"startChips"`
	Schritt    int            `json:"schritt"`
	Deck       []string       `json:"-"`

	// Variante und Spielziel. Leere Variante gilt als klassisch.
	Variante       string      `json:"variante,omitempty"`
	Ziel           string      `json:"ziel,omitempty"`
	Zielwert       int         `json:"zielwert,omitempty"`
	KleidungMax    int         `json:"kleidungMax,omitempty"`
	Reihenfolge    []string    `json:"reihenfolge,omitempty"`
	RundenGespielt int         `json:"rundenGespielt,omitempty"`
	LetzteRunde    *PokerRunde `json:"letzteRunde,omitempty"`

	// Bots am Tisch (action=bot). Sie setzen über pokerAktion – dieselbe
	// Prüfung wie ein menschlicher Klick.
	BotID    string    `json:"botId,omitempty"`
	Bots     []string  `json:"-"`
	BotStufe string    `json:"botStufe,omitempty"`
	BotFrist time.Time `json:"-"`
}

// ---------------------------------------------------------------- Karten

func pokerDeck() []string {
	raenge := []string{"2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"}
	deck := make([]string, 0, 52)
	for _, farbe := range []string{"s", "h", "d", "c"} {
		for _, rang := range raenge {
			deck = append(deck, rang+farbe)
		}
	}
	rand.Shuffle(len(deck), func(i, j int) { deck[i], deck[j] = deck[j], deck[i] })
	return deck
}

func pokerRang(karte string) int {
	switch karte[:1] {
	case "T":
		return 10
	case "J":
		return 11
	case "Q":
		return 12
	case "K":
		return 13
	case "A":
		return 14
	}
	n, _ := strconv.Atoi(karte[:1])
	return n
}

// pokerWert5 bewertet genau fünf Karten: Kategorie und Stichwerte, gepackt.
func pokerWert5(karten []string) int64 {
	if len(karten) != 5 {
		return 0
	}
	raenge := make([]int, 0, 5)
	anzahl := map[int]int{}
	farbe := karten[0][1]
	flush := true
	for _, karte := range karten {
		rang := pokerRang(karte)
		raenge = append(raenge, rang)
		anzahl[rang]++
		if karte[1] != farbe {
			flush = false
		}
	}
	sort.Sort(sort.Reverse(sort.IntSlice(raenge)))

	straight, hoch := false, 0
	if len(anzahl) == 5 {
		if raenge[0]-raenge[4] == 4 {
			straight, hoch = true, raenge[0]
		}
		if raenge[0] == 14 && raenge[1] == 5 { // Ass zählt auch unten
			straight, hoch = true, 5
		}
	}

	gruppen := make([]int, 0, 5)
	for rang := range anzahl {
		gruppen = append(gruppen, rang)
	}
	sort.Slice(gruppen, func(i, j int) bool {
		if anzahl[gruppen[i]] != anzahl[gruppen[j]] {
			return anzahl[gruppen[i]] > anzahl[gruppen[j]]
		}
		return gruppen[i] > gruppen[j]
	})

	kategorie := 0
	folge := gruppen
	switch {
	case straight && flush:
		kategorie, folge = 8, []int{hoch}
	case anzahl[gruppen[0]] == 4:
		kategorie = 7
	case anzahl[gruppen[0]] == 3 && len(gruppen) > 1 && anzahl[gruppen[1]] == 2:
		kategorie = 6
	case flush:
		kategorie = 5
	case straight:
		kategorie, folge = 4, []int{hoch}
	case anzahl[gruppen[0]] == 3:
		kategorie = 3
	case anzahl[gruppen[0]] == 2 && len(gruppen) > 1 && anzahl[gruppen[1]] == 2:
		kategorie = 2
	case anzahl[gruppen[0]] == 2:
		kategorie = 1
	}

	wert := int64(kategorie)
	for i := 0; i < 5; i++ {
		rang := 0
		if i < len(folge) {
			rang = folge[i]
		}
		wert = wert*16 + int64(rang)
	}
	return wert
}

// pokerBest sucht aus bis zu sieben Karten die beste Fünf.
func pokerBest(karten []string) int64 {
	if len(karten) < 5 {
		return 0
	}
	var best int64
	n := len(karten)
	for a := 0; a < n-4; a++ {
		for b := a + 1; b < n-3; b++ {
			for c := b + 1; c < n-2; c++ {
				for d := c + 1; d < n-1; d++ {
					for e := d + 1; e < n; e++ {
						wert := pokerWert5([]string{karten[a], karten[b], karten[c], karten[d], karten[e]})
						if wert > best {
							best = wert
						}
					}
				}
			}
		}
	}
	return best
}

// ---------------------------------------------------------------- Tisch

func pokerNeuerSpieler(id, name string, chips ...int) PokerSpieler {
	start := pokerStartChips
	if len(chips) > 0 && chips[0] > 0 {
		start = chips[0]
	}
	return PokerSpieler{ID: id, Name: name, Chips: start, Hand: []string{}}
}

func pokerIstStrip(g *PokerGame) bool {
	return g != nil && g.Variante == "strip"
}

func pokerZielArt(g *PokerGame) string {
	if g == nil {
		return "chips"
	}
	if g.Ziel != "" {
		return g.Ziel
	}
	if pokerIstStrip(g) {
		return "kleidung"
	}
	return "chips"
}

func pokerZielwertFuer(g *PokerGame) int {
	if g == nil {
		return 0
	}
	if g.Zielwert > 0 {
		return g.Zielwert
	}
	switch pokerZielArt(g) {
	case "siege":
		return 3
	case "runden":
		return 5
	}
	return 0
}

// pokerKleidungGeben stattet einen Spieler mit der virtuellen Startgarderobe aus.
func pokerKleidungGeben(g *PokerGame, p *PokerSpieler) {
	if !pokerIstStrip(g) || p == nil {
		return
	}
	order := g.Reihenfolge
	if len(order) == 0 {
		order = pokerKleidungStandard
	}
	max := g.KleidungMax
	if max <= 0 || max > len(order) {
		max = len(order)
	}
	p.Kleidung = append([]string{}, order[:max]...)
	p.KleidungStart = len(p.Kleidung)
}

func pokerMitAusgestiegen(g *PokerGame) int {
	n := 0
	for _, p := range g.Spieler {
		if !p.Ausgestiegen {
			n++
		}
	}
	return n
}

func pokerSitz(g *PokerGame, id string) int {
	for i, p := range g.Spieler {
		if p.ID == id {
			return i
		}
	}
	return -1
}

func pokerAktiv(g *PokerGame) int {
	n := 0
	for _, p := range g.Spieler {
		if !p.Raus {
			n++
		}
	}
	return n
}

func pokerMitChips(g *PokerGame) int {
	n := 0
	for _, p := range g.Spieler {
		if p.Chips > 0 {
			n++
		}
	}
	return n
}

// pokerNaechster sucht ab "von" den nächsten Sitz, der noch mitspielt.
func pokerNaechster(g *PokerGame, von int) int {
	n := len(g.Spieler)
	for i := 1; i <= n; i++ {
		k := (von + i) % n
		if g.Spieler[k].Ausgestiegen {
			continue
		}
		if g.Spieler[k].Chips > 0 || !g.Spieler[k].Raus {
			return k
		}
	}
	return 0
}

// pokerNaechsterZumSetzen liefert den nächsten, der noch setzen kann.
func pokerNaechsterZumSetzen(g *PokerGame, von int) int {
	n := len(g.Spieler)
	for i := 1; i <= n; i++ {
		k := (von + i) % n
		p := g.Spieler[k]
		if p.Raus || p.AllIn || p.Chips <= 0 {
			continue
		}
		if p.Einsatz < g.Hoechster || !p.Gehandelt {
			return k
		}
	}
	return -1
}

func pokerLege(g *PokerGame, sitz, betrag int) int {
	if betrag <= 0 {
		return 0
	}
	if betrag > g.Spieler[sitz].Chips {
		betrag = g.Spieler[sitz].Chips
	}
	g.Spieler[sitz].Chips -= betrag
	g.Spieler[sitz].Einsatz += betrag
	g.Spieler[sitz].Gesetzt += betrag
	if g.Spieler[sitz].Chips == 0 {
		g.Spieler[sitz].AllIn = true
	}
	if g.Spieler[sitz].Einsatz > g.Hoechster {
		g.Hoechster = g.Spieler[sitz].Einsatz
	}
	return betrag
}

// pokerNeueHand teilt aus, setzt Blinds und bestimmt, wer zuerst dran ist.
func pokerNeueHand(room *Room, g *PokerGame) {
	g.Deck = pokerDeck()
	g.Tisch = []string{}
	g.Pot = 0
	g.Hoechster = 0
	g.Hand++
	g.Runde = "preflop"
	g.Gewinner = ""
	g.LetzteRunde = nil

	for i := range g.Spieler {
		p := &g.Spieler[i]
		p.Hand = []string{}
		p.Einsatz = 0
		p.Gesetzt = 0
		p.Raus = p.Chips <= 0 || p.Ausgestiegen
		p.AllIn = false
		p.Gezeigt = false
		p.Gehandelt = false
	}

	// Zwei Karten, reihum.
	for runde := 0; runde < 2; runde++ {
		for sitz := 0; sitz < len(g.Spieler); sitz++ {
			k := (g.Dealer + 1 + sitz) % len(g.Spieler)
			if g.Spieler[k].Raus {
				continue
			}
			g.Spieler[k].Hand = append(g.Spieler[k].Hand, g.Deck[0])
			g.Deck = g.Deck[1:]
		}
	}

	klein := pokerNaechster(g, g.Dealer)
	gross := pokerNaechster(g, klein)
	kleinBlind, grossBlind := pokerBlindsFuer(g)
	pokerLege(g, klein, kleinBlind)
	pokerLege(g, gross, grossBlind)

	// Wer nach dem großen Blind dran wäre, kann schon all-in sein (kleiner
	// Blind mit letztem Geld). Dann rückt der Zug weiter; kann niemand mehr
	// setzen, laufen die Straßen bis zum Showdown durch.
	g.AmZug = pokerNaechster(g, gross)
	if g.Spieler[g.AmZug].Raus || g.Spieler[g.AmZug].AllIn {
		naechster := pokerNaechsterZumSetzen(g, gross)
		if naechster < 0 {
			pokerWeiter(g)
			return
		}
		g.AmZug = naechster
	}
	g.Note = "Neue Hand – " + g.Spieler[klein].Name + " setzt " + pokerBlindText(kleinBlind) + ", " +
		g.Spieler[gross].Name + " " + pokerBlindText(grossBlind) + ". " + g.Spieler[g.AmZug].Name + " ist dran."
}

// pokerWeiter sammelt die Einsätze ein und öffnet die nächste Straße.
func pokerWeiter(g *PokerGame) {
	for i := range g.Spieler {
		g.Pot += g.Spieler[i].Einsatz
		g.Spieler[i].Einsatz = 0
		g.Spieler[i].Gehandelt = false
	}
	g.Hoechster = 0

	if pokerAktiv(g) <= 1 {
		pokerShowdown(g)
		return
	}

	switch g.Runde {
	case "preflop":
		g.Runde = "flop"
		pokerGebeTisch(g, 3)
	case "flop":
		g.Runde = "turn"
		pokerGebeTisch(g, 1)
	case "turn":
		g.Runde = "river"
		pokerGebeTisch(g, 1)
	case "river":
		pokerShowdown(g)
		return
	}

	g.AmZug = pokerNaechster(g, g.Dealer)
	if g.Spieler[g.AmZug].Raus || g.Spieler[g.AmZug].AllIn {
		// Alle anderen sind all-in: es wird nicht mehr gesetzt.
		pokerWeiter(g)
		return
	}
	g.Note = "Nächste Straße: " + pokerStrassenName(g.Runde) + " – " + g.Spieler[g.AmZug].Name + " beginnt."
}

func pokerGebeTisch(g *PokerGame, anzahl int) {
	for i := 0; i < anzahl && len(g.Deck) > 0; i++ {
		g.Tisch = append(g.Tisch, g.Deck[0])
		g.Deck = g.Deck[1:]
	}
}

func pokerStrassenName(runde string) string {
	switch runde {
	case "preflop":
		return "die ersten zwei Karten"
	case "flop":
		return "der Flop"
	case "turn":
		return "der Turn"
	case "river":
		return "der River"
	}
	return runde
}

// pokerShowdown deckt auf und verteilt den Pot – mit Seitenpötten, falls
// jemand mit weniger Chips all-in gegangen ist.
func pokerShowdown(g *PokerGame) {
	for i := range g.Spieler {
		g.Pot += g.Spieler[i].Einsatz
		g.Spieler[i].Einsatz = 0
	}
	g.Runde = "showdown"

	werte := make([]int64, len(g.Spieler))
	for i := range g.Spieler {
		if g.Spieler[i].Raus {
			continue
		}
		g.Spieler[i].Gezeigt = true
		werte[i] = pokerBest(append(append([]string{}, g.Spieler[i].Hand...), g.Tisch...))
	}

	// Stufen aus den Einsätzen: erst der kleinste Beitrag, dann der nächste.
	stufen := make([]int, 0, len(g.Spieler))
	for i := range g.Spieler {
		if g.Spieler[i].Gesetzt > 0 {
			stufen = append(stufen, g.Spieler[i].Gesetzt)
		}
	}
	sort.Ints(stufen)

	gewinne := map[int]int{}
	vorher := 0
	for _, stufe := range stufen {
		if stufe <= vorher {
			continue
		}
		summe := 0
		teilnehmer := []int{}
		for i := range g.Spieler {
			if g.Spieler[i].Gesetzt < stufe {
				continue
			}
			summe += stufe - vorher
			if !g.Spieler[i].Raus {
				teilnehmer = append(teilnehmer, i)
			}
		}
		vorher = stufe
		if summe == 0 {
			continue
		}
		if len(teilnehmer) == 0 {
			continue
		}
		best := int64(-1)
		sieger := []int{}
		for _, i := range teilnehmer {
			if werte[i] > best {
				best = werte[i]
				sieger = []int{i}
			} else if werte[i] == best {
				sieger = append(sieger, i)
			}
		}
		anteil := summe / len(sieger)
		rest := summe - anteil*len(sieger)
		for k, i := range sieger {
			g.Spieler[i].Chips += anteil
			if k == 0 {
				g.Spieler[i].Chips += rest
			}
			gewinne[i] += anteil
			if k == 0 {
				gewinne[i] += rest
			}
		}
	}

	g.Pot = 0
	siegerListe := make([]int, 0, len(gewinne))
	for i := range gewinne {
		siegerListe = append(siegerListe, i)
	}
	sort.Slice(siegerListe, func(a, b int) bool { return gewinne[siegerListe[a]] > gewinne[siegerListe[b]] })
	beschreibung := make([]string, 0, len(siegerListe))
	for _, i := range siegerListe {
		beschreibung = append(beschreibung, g.Spieler[i].Name+" gewinnt "+pokerEuro(gewinne[i]))
	}
	if len(beschreibung) > 0 {
		g.Note = "Showdown – " + strings.Join(beschreibung, ", ") + "."
	} else {
		g.Note = "Showdown."
	}

	// Karten der Gewinner kurz benennen.
	for i := range g.Spieler {
		if !g.Spieler[i].Raus && !g.Spieler[i].Gezeigt {
			g.Spieler[i].Gezeigt = true
		}
	}

	if pokerRundeAuswerten(g, werte) {
		return
	}

	if pokerMitChips(g) <= 1 || pokerMitAusgestiegen(g) <= 1 {
		g.Status = "ende"
		g.Gewinner = ""
		for i := range g.Spieler {
			if g.Spieler[i].Chips > 0 && !g.Spieler[i].Ausgestiegen {
				g.Gewinner = g.Spieler[i].Name
				break
			}
		}
		if g.Gewinner != "" {
			g.Note += " " + g.Gewinner + " hat den Tisch abgeräumt."
		}
	}
}

// pokerRundeAuswerten bestimmt Rundensieger, virtuelle Kleidung und das
// Spielziel. Rückgabe true heißt: Die Partie ist beendet.
func pokerRundeAuswerten(g *PokerGame, werte []int64) bool {
	best := int64(-1)
	sieger := []int{}
	for i := range g.Spieler {
		p := &g.Spieler[i]
		if p.Raus || p.Ausgestiegen {
			continue
		}
		if werte[i] > best {
			best = werte[i]
			sieger = []int{i}
		} else if werte[i] == best {
			sieger = append(sieger, i)
		}
	}
	gleichstand := len(sieger) > 1
	g.RundenGespielt++
	lr := &PokerRunde{Hand: g.Hand, Nummer: g.RundenGespielt, Gleichstand: gleichstand}
	for _, i := range sieger {
		lr.Gewinner = append(lr.Gewinner, g.Spieler[i].Name)
	}
	if len(sieger) == 1 {
		lr.SiegerID = g.Spieler[sieger[0]].ID
		lr.SiegerName = g.Spieler[sieger[0]].Name
	}

	strip := pokerIstStrip(g)
	if strip {
		if gleichstand {
			lr.Hinweis = "Gleichstand – es wird kein Kleidungsstück abgelegt."
		} else if len(sieger) == 1 {
			s := &g.Spieler[sieger[0]]
			s.RundenGewonnen++
			for i := range g.Spieler {
				p := &g.Spieler[i]
				if i == sieger[0] || p.Ausgestiegen {
					continue
				}
				if len(p.Kleidung) > 0 {
					item := p.Kleidung[0]
					p.Kleidung = p.Kleidung[1:]
					p.Verloren++
					lr.Abgelegt = append(lr.Abgelegt, PokerRundeAbgelegt{
						ID: p.ID, Name: p.Name, Item: item, ItemName: pokerKleidungName(item),
					})
				}
			}
			lr.Hinweis = s.Name + " gewinnt die Runde und behält Kleidung."
			if len(lr.Abgelegt) > 0 {
				teile := make([]string, 0, len(lr.Abgelegt))
				for _, a := range lr.Abgelegt {
					teile = append(teile, a.Name+" legt "+a.ItemName+" ab")
				}
				lr.Hinweis += " " + strings.Join(teile, ", ") + "."
			} else {
				lr.Hinweis += " Niemand hatte noch ein Kleidungsstück zum Ablegen."
			}
		} else {
			lr.Hinweis = "Keine Wertung – es wird kein Kleidungsstück abgelegt."
		}
	} else {
		if len(sieger) == 1 {
			g.Spieler[sieger[0]].RundenGewonnen++
		}
		if gleichstand {
			lr.Hinweis = "Gleichstand – der Pot wird geteilt."
		}
	}
	g.LetzteRunde = lr
	if lr.Hinweis != "" {
		g.Note += " " + lr.Hinweis
	}

	ziel := pokerZielArt(g)
	if ziel == "kleidung" && strip {
		ohne := []int{}
		for i := range g.Spieler {
			p := &g.Spieler[i]
			if !p.Ausgestiegen && p.KleidungStart > 0 && len(p.Kleidung) == 0 {
				ohne = append(ohne, i)
			}
		}
		if len(ohne) > 0 {
			g.Status = "ende"
			bestIdx := -1
			for i := range g.Spieler {
				p := &g.Spieler[i]
				if p.Ausgestiegen {
					continue
				}
				if bestIdx < 0 {
					bestIdx = i
					continue
				}
				b := &g.Spieler[bestIdx]
				if len(p.Kleidung) > len(b.Kleidung) || (len(p.Kleidung) == len(b.Kleidung) && p.Chips > b.Chips) {
					bestIdx = i
				}
			}
			if bestIdx >= 0 {
				g.Gewinner = g.Spieler[bestIdx].Name
			}
			namen := make([]string, 0, len(ohne))
			for _, i := range ohne {
				namen = append(namen, g.Spieler[i].Name)
			}
			if len(namen) == 1 {
				g.Note += " " + namen[0] + " hat alle Kleidungsstücke verloren – die Partie ist beendet."
			} else {
				g.Note += " " + strings.Join(namen, " und ") + " haben alle Kleidungsstücke verloren – die Partie ist beendet."
			}
			if g.Gewinner != "" {
				g.Note += " " + g.Gewinner + " gewinnt."
			}
			return true
		}
	}

	if ziel == "siege" {
		zw := pokerZielwertFuer(g)
		for i := range g.Spieler {
			p := &g.Spieler[i]
			if !p.Ausgestiegen && p.RundenGewonnen >= zw {
				g.Status = "ende"
				g.Gewinner = p.Name
				g.Note += " " + p.Name + " gewinnt die Partie mit " + strconv.Itoa(p.RundenGewonnen) + " gewonnenen Runden."
				return true
			}
		}
	}

	if ziel == "runden" && g.RundenGespielt >= pokerZielwertFuer(g) {
		g.Status = "ende"
		rang := []int{}
		for i := range g.Spieler {
			if !g.Spieler[i].Ausgestiegen {
				rang = append(rang, i)
			}
		}
		sort.SliceStable(rang, func(a, b int) bool {
			pa, pb := &g.Spieler[rang[a]], &g.Spieler[rang[b]]
			if pa.RundenGewonnen != pb.RundenGewonnen {
				return pa.RundenGewonnen > pb.RundenGewonnen
			}
			return pa.Chips > pb.Chips
		})
		if len(rang) > 1 && g.Spieler[rang[0]].RundenGewonnen == g.Spieler[rang[1]].RundenGewonnen {
			g.Gewinner = "Gleichstand"
			g.Note += " Nach " + strconv.Itoa(g.RundenGespielt) + " Runden Gleichstand an der Spitze."
		} else if len(rang) > 0 {
			top := &g.Spieler[rang[0]]
			g.Gewinner = top.Name
			g.Note += " Nach " + strconv.Itoa(g.RundenGespielt) + " Runden gewinnt " + top.Name + " mit " + strconv.Itoa(top.RundenGewonnen) + " Runden."
		}
		return true
	}
	return false
}

func pokerEuro(cent int) string {
	return strconv.Itoa(cent/100) + "," + strconv.Itoa(100 + cent%100)[1:] + " €"
}

// pokerAnsicht lässt die Karten der anderen weg, solange sie verdeckt sind.
func pokerAnsicht(g *PokerGame, id string) *PokerGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Spieler = make([]PokerSpieler, len(g.Spieler))
	copy(c.Spieler, g.Spieler)
	c.Tisch = append([]string{}, g.Tisch...)
	c.Blinds = append([]int{}, g.Blinds...)
	c.Reihenfolge = append([]string{}, g.Reihenfolge...)
	if g.LetzteRunde != nil {
		lr := *g.LetzteRunde
		lr.Gewinner = append([]string{}, g.LetzteRunde.Gewinner...)
		lr.Abgelegt = append([]PokerRundeAbgelegt{}, g.LetzteRunde.Abgelegt...)
		c.LetzteRunde = &lr
	}
	for i := range c.Spieler {
		c.Spieler[i].Kleidung = append([]string{}, c.Spieler[i].Kleidung...)
		if c.Spieler[i].ID == id || c.Spieler[i].Gezeigt {
			c.Spieler[i].Hand = append([]string{}, c.Spieler[i].Hand...)
		} else {
			c.Spieler[i].Hand = []string{}
		}
	}
	return &c
}

// ---------------------------------------------------------------- Endpunkt

func pokerHandler(w http.ResponseWriter, r *http.Request) {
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
		pokerBotTreiben(room, time.Now())
		game := pokerAnsicht(room.Poker, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID          string `json:"id"`
		Betrag      int    `json:"betrag"`
		Stufe       string `json:"stufe"`
		StartChips  int    `json:"startchips"`
		Blinds      string `json:"blinds"`
		Variante    string `json:"variante"`
		Ziel        string `json:"ziel"`
		Zielwert    int    `json:"zielwert"`
		Kleidung    int    `json:"kleidung"`
		Reihenfolge any    `json:"reihenfolge"`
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

	zeit := uhrzeit(time.Now())

	switch action {
	case "create":
		if room.Poker != nil && room.Poker.Status != "ende" {
			mu.Unlock()
			http.Error(w, "An diesem Tisch läuft schon eine Partie.", http.StatusConflict)
			return
		}
		startChips, blinds, schritt, meldung := pokerEinstellungen(input.StartChips, input.Blinds)
		if meldung != "" {
			mu.Unlock()
			http.Error(w, meldung, http.StatusBadRequest)
			return
		}
		regeln, meldung := pokerRegelnLesen(input.Variante, input.Ziel, input.Zielwert, input.Kleidung, input.Reihenfolge)
		if meldung != "" {
			mu.Unlock()
			http.Error(w, meldung, http.StatusBadRequest)
			return
		}
		host := pokerNeuerSpieler(input.ID, player.Name, startChips)
		note := "Tisch eröffnet – bis zu 6 Spieler, jeder mit " + pokerEuro(startChips) + "."
		if regeln.Variante == "strip" {
			note = "Tisch eröffnet – Strip-Poker mit " + strconv.Itoa(regeln.KleidungMax) +
				" virtuellen Kleidungsstücken, bis zu 6 Spieler, jeder mit " + pokerEuro(startChips) + "."
		}
		game := &PokerGame{
			ID:          randomCode(),
			HostID:      input.ID,
			Status:      "invited",
			Blinds:      blinds,
			StartChips:  startChips,
			Schritt:     schritt,
			Variante:    regeln.Variante,
			Ziel:        regeln.Ziel,
			Zielwert:    regeln.Zielwert,
			KleidungMax: regeln.KleidungMax,
			Reihenfolge: regeln.Reihenfolge,
			Spieler:     []PokerSpieler{host},
			Note:        note,
		}
		pokerKleidungGeben(game, &game.Spieler[0])
		room.Poker = game
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "eröffnet einen Poker-Tisch – Setzrunde ab " + pokerBlindText(blinds[0]) + ", mitspielen über die Spielkarte.",
			Time:     zeit,
			SenderID: input.ID,
		})

	case "join":
		game := room.Poker
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet kein Poker-Tisch auf Mitspieler.", http.StatusConflict)
			return
		}
		if pokerSitz(game, input.ID) >= 0 {
			break
		}
		if len(game.Spieler) >= pokerMaxSpieler {
			mu.Unlock()
			http.Error(w, "Dieser Tisch ist mit 6 Spielern voll.", http.StatusConflict)
			return
		}
		neu := pokerNeuerSpieler(input.ID, player.Name, pokerChipsFuer(game))
		pokerKleidungGeben(game, &neu)
		game.Spieler = append(game.Spieler, neu)
		game.Note = player.Name + " setzt sich an den Tisch."
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "setzt sich an den Poker-Tisch.",
			Time:     zeit,
			SenderID: input.ID,
		})

	default:
		if status, meldung := pokerAktion(room, input.ID, action, input.Betrag); meldung != "" {
			mu.Unlock()
			http.Error(w, meldung, status)
			return
		}
	}

	room.LastActive = time.Now()
	result := pokerAnsicht(room.Poker, input.ID)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

// ---------------------------------------------------------------- Aktionen

// pokerAktion führt eine Aktion am Tisch aus. Mensch und Bot gehen durch
// dieselbe Prüfung; die Rückgabe ist HTTP-Status und Meldung ("" heißt
// erledigt).
func pokerAktion(room *Room, id, aktion string, betrag int) (int, string) {
	game := room.Poker

	switch aktion {
	case "start":
		if game == nil || game.Status != "invited" {
			return http.StatusConflict, "Es wartet keine Partie auf den Start."
		}
		if game.HostID != id {
			return http.StatusForbidden, "Nur der Gastgeber kann geben."
		}
		if len(game.Spieler) < 2 {
			return http.StatusConflict, "Poker braucht mindestens zwei Spieler."
		}
		game.Status = "active"
		game.Dealer = len(game.Spieler) - 1
		game.Hand = 0
		game.RundenGespielt = 0
		game.LetzteRunde = nil
		for i := range game.Spieler {
			p := &game.Spieler[i]
			p.RundenGewonnen = 0
			p.Verloren = 0
			p.Ausgestiegen = false
			pokerKleidungGeben(game, p)
		}
		pokerNeueHand(room, game)

	case "fold", "check", "call", "raise", "allin":
		if game == nil || game.Status != "active" || game.Runde == "showdown" {
			return http.StatusConflict, "Gerade läuft keine Setzrunde."
		}
		sitz := pokerSitz(game, id)
		if sitz < 0 {
			return http.StatusForbidden, "Du gehörst nicht zu dieser Partie."
		}
		if game.AmZug != sitz {
			return http.StatusConflict, "Du bist nicht an der Reihe."
		}
		p := &game.Spieler[sitz]

		switch aktion {
		case "fold":
			p.Raus = true
			p.Gehandelt = true
			game.Note = p.Name + " passt."

		case "check":
			if p.Einsatz < game.Hoechster {
				return http.StatusConflict, "Zum Mitgehen fehlen dir " + pokerEuro(game.Hoechster-p.Einsatz) + "."
			}
			p.Gehandelt = true
			game.Note = p.Name + " schiebt."

		case "call":
			fehlt := game.Hoechster - p.Einsatz
			if fehlt <= 0 {
				p.Gehandelt = true
				game.Note = p.Name + " schiebt."
				break
			}
			gezahlt := pokerLege(game, sitz, fehlt)
			p.Gehandelt = true
			if p.AllIn {
				game.Note = p.Name + " geht mit " + pokerEuro(gezahlt) + " all-in."
			} else {
				game.Note = p.Name + " geht mit (" + pokerEuro(gezahlt) + ")."
			}

		case "raise", "allin":
			ziel := betrag
			if aktion == "allin" {
				ziel = p.Einsatz + p.Chips
			}
			if ziel <= p.Einsatz {
				return http.StatusBadRequest, "Der Einsatz muss höher sein."
			}
			// All-in geht ohne Rundung: die ganzen Chips sind selten ein
			// Vielfaches der Schrittweite, abgerundet lägen sie unter dem
			// Mindestbetrag und der Tisch stünde.
			schritt := pokerSchrittFuer(game)
			if aktion != "allin" {
				ziel = (ziel / schritt) * schritt
				if ziel > p.Einsatz+p.Chips {
					ziel = p.Einsatz + p.Chips
				}
			}
			minimum := game.Hoechster + schritt
			if ziel < minimum && ziel < p.Einsatz+p.Chips {
				return http.StatusConflict, "Mindestens " + pokerEuro(minimum) + " – in " + strconv.Itoa(schritt) + "-Cent-Schritten."
			}
			gezahlt := pokerLege(game, sitz, ziel-p.Einsatz)
			p.Gehandelt = true
			// Nach einer Erhöhung sind alle anderen wieder dran.
			for i := range game.Spieler {
				if i != sitz {
					game.Spieler[i].Gehandelt = false
				}
			}
			if p.AllIn {
				game.Note = p.Name + " geht all-in (" + pokerEuro(p.Einsatz) + ")."
			} else {
				game.Note = p.Name + " erhöht auf " + pokerEuro(p.Einsatz) + " (+" + pokerEuro(gezahlt) + ")."
			}
		}

		// Passen alle anderen, ist die Hand sofort zu Ende – auch mitten in
		// einer Setzrunde.
		naechster := pokerNaechsterZumSetzen(game, sitz)
		if pokerAktiv(game) <= 1 || naechster < 0 {
			pokerWeiter(game)
		} else {
			game.AmZug = naechster
		}

	case "aussteigen":
		if game == nil || game.Status != "active" {
			return http.StatusConflict, "Gerade läuft keine Partie."
		}
		sitz := pokerSitz(game, id)
		if sitz < 0 {
			return http.StatusForbidden, "Du gehörst nicht zu dieser Partie."
		}
		p := &game.Spieler[sitz]
		if p.Ausgestiegen {
			break
		}
		p.Ausgestiegen = true
		p.Raus = true
		p.Gehandelt = true
		game.Note = p.Name + " steigt aus."
		if pokerMitAusgestiegen(game) < 2 {
			game.Status = "ende"
			game.Gewinner = ""
			for i := range game.Spieler {
				if !game.Spieler[i].Ausgestiegen {
					game.Gewinner = game.Spieler[i].Name
					break
				}
			}
			game.Note += " Die Partie ist beendet."
			break
		}
		if game.Runde != "showdown" && game.AmZug == sitz {
			naechster := pokerNaechsterZumSetzen(game, sitz)
			if pokerAktiv(game) <= 1 || naechster < 0 {
				pokerWeiter(game)
			} else {
				game.AmZug = naechster
			}
		}

	case "naechste":
		if game == nil || game.Status != "active" || game.Runde != "showdown" {
			return http.StatusConflict, "Die laufende Hand ist noch nicht zu Ende."
		}
		if pokerSitz(game, id) < 0 {
			return http.StatusForbidden, "Du gehörst nicht zu dieser Partie."
		}
		if pokerMitChips(game) < 2 || pokerMitAusgestiegen(game) < 2 {
			game.Status = "ende"
			game.Note = "Nur noch ein Spieler ist dabei – die Partie ist vorbei."
			break
		}
		game.Dealer = pokerNaechster(game, game.Dealer)
		pokerNeueHand(room, game)

	case "reset":
		if game == nil || game.Status != "ende" {
			return http.StatusConflict, "Eine neue Partie geht erst nach dem Ende."
		}
		if pokerSitz(game, id) < 0 {
			return http.StatusForbidden, "Du gehörst nicht zu dieser Partie."
		}
		startChips := pokerChipsFuer(game)
		kleinBlind, grossBlind := pokerBlindsFuer(game)
		frisch := &PokerGame{
			ID:          game.ID,
			HostID:      game.HostID,
			Status:      "invited",
			Blinds:      []int{kleinBlind, grossBlind},
			StartChips:  startChips,
			Schritt:     pokerSchrittFuer(game),
			Variante:    game.Variante,
			Ziel:        game.Ziel,
			Zielwert:    game.Zielwert,
			KleidungMax: game.KleidungMax,
			Reihenfolge: append([]string{}, game.Reihenfolge...),
			Spieler:     []PokerSpieler{},
			BotID:       game.BotID,
			Bots:        append([]string(nil), game.Bots...),
			BotStufe:    game.BotStufe,
			Note:        "Neue Partie – jeder wieder mit " + pokerEuro(startChips) + ". Der Gastgeber startet.",
		}
		for _, p := range game.Spieler {
			neu := pokerNeuerSpieler(p.ID, p.Name, startChips)
			pokerKleidungGeben(frisch, &neu)
			frisch.Spieler = append(frisch.Spieler, neu)
		}
		if pokerIstStrip(frisch) {
			frisch.Note = "Neue Partie Strip-Poker – jeder wieder mit " + pokerEuro(startChips) + " und vollständiger Garderobe. Der Gastgeber startet."
		}
		room.Poker = frisch
		// Gegen Computer beginnt die Revanche sofort.
		if len(frisch.Bots) > 0 || frisch.BotID != "" {
			menschen := 0
			for _, p := range frisch.Spieler {
				istBot := p.ID == frisch.BotID
				for _, bot := range frisch.Bots {
					if p.ID == bot {
						istBot = true
					}
				}
				if !istBot {
					menschen++
				}
			}
			if menschen == 1 {
				pokerAktion(room, frisch.HostID, "start", 0)
			}
		}
		room.LastActive = time.Now()
		return 0, ""

	default:
		return http.StatusBadRequest, "Unbekannte Poker-Aktion."
	}

	room.LastActive = time.Now()
	return 0, ""
}

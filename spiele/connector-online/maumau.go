package main

import (
	"encoding/json"
	"math/rand"
	"net/http"
	"strings"
	"time"
)

// Mau Mau: 32 Karten, fünf auf die Hand, gleiche Farbe oder gleicher Wert
// legen. 7 lässt den Nächsten zwei Karten ziehen und aussetzen, 8 setzt den
// Nächsten aus, Bube wünscht eine Farbe. Bei der letzten Karte muss MAU gesagt
// werden, sonst gibt es zwei Strafkarten.
const (
	maumauMaxPlayers = 7
	maumauHandSize   = 5
	// maumauMauWindow ist die Zeit, in der die anderen „Erwischt!“ rufen
	// können, bevor das MAU als gesagt gilt.
	maumauMauWindow = 10 * time.Second
	// Regelvarianten: klassisch = bisherige Regeln (7 zieht zwei Karten und
	// setzt aus, 8 setzt aus, Bube wünscht Farbe); ohne-sonder = 7 und 2 sind
	// normale Karten, 8 setzt weiter aus, Bube wünscht weiter eine Farbe.
	maumauVarianteKlassisch  = "klassisch"
	maumauVarianteOhneSonder = "ohne-sonder"
)

var maumauSuits = []string{"♥", "♦", "♠", "♣"}
var maumauValues = []string{"7", "8", "9", "10", "B", "D", "K", "A"}

type MauCard struct {
	Suit  string `json:"suit"`
	Value string `json:"value"`
}

type MauPlayer struct {
	ID   string    `json:"id"`
	Name string    `json:"name"`
	Hand []MauCard `json:"-"`
}

type MauMauGame struct {
	ID           string       `json:"id"`
	HostID       string       `json:"hostId"`
	Players      []*MauPlayer `json:"-"`
	Deck         []MauCard    `json:"-"`
	Discard      []MauCard    `json:"-"`
	Top          *MauCard     `json:"top"`
	Current      int          `json:"current"`
	Wished       string       `json:"wished"`
	Drawn        *MauCard     `json:"-"`
	DrawnSource  string       `json:"drawnSource"`
	Phase        string       `json:"phase"`  // lobby, playing, chooseSuit
	Status       string       `json:"status"` // invited, active, finished
	Variante     string       `json:"variante,omitempty"` // leer = klassisch
	PendingMau   int          `json:"pendingMau"`
	MauUntil     time.Time    `json:"-"`
	Winner       string       `json:"winner,omitempty"`
	Note         string       `json:"note,omitempty"`
	LastPlayed   string       `json:"lastPlayed,omitempty"`
	DeckCount    int          `json:"deckCount"`
	DiscardCount int          `json:"discardCount"`
	BotID        string       `json:"botId,omitempty"`
	BotStufe     string       `json:"-"`
	BotFrist     time.Time    `json:"-"`
	// BotCatchUm merkt sich die MAU-Frist, für die der Bot schon entschieden
	// hat, ob er einschreitet – sonst würde er bei jedem Abruf neu würfeln.
	BotCatchUm time.Time `json:"-"`
}

// MauSeatView zeigt einen Mitspieler, ohne dessen Karten zu verraten.
type MauSeatView struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Count int    `json:"count"`
}

// MauMauView ist der Spielstand aus Sicht eines Spielers: eigenes Blatt,
// welche Karten davon passen, sonst nur die Anzahl der Mitspieler.
type MauMauView struct {
	ID             string        `json:"id"`
	HostID         string        `json:"hostId"`
	Status         string        `json:"status"`
	Phase          string        `json:"phase"`
	Variante       string        `json:"variante"`
	Seats          []MauSeatView `json:"seats"`
	Current        int           `json:"current"`
	Top            *MauCard      `json:"top"`
	DeckCount      int           `json:"deckCount"`
	DiscardCount   int           `json:"discardCount"`
	Wished         string        `json:"wished"`
	Drawn          *MauCard      `json:"drawn,omitempty"`
	DrawnSource    string        `json:"drawnSource,omitempty"`
	PendingMau     int           `json:"pendingMau"`
	BotID          string        `json:"botId,omitempty"`
	Winner         string        `json:"winner,omitempty"`
	Note           string        `json:"note,omitempty"`
	LastPlayed     string        `json:"lastPlayed,omitempty"`
	You            int           `json:"you"`
	Hand           []MauCard     `json:"hand"`
	Playable       []bool        `json:"playable"`
	MustChooseSuit bool          `json:"mustChooseSuit"`
}

func maumauDeck() []MauCard {
	deck := make([]MauCard, 0, len(maumauSuits)*len(maumauValues))
	for _, suit := range maumauSuits {
		for _, value := range maumauValues {
			deck = append(deck, MauCard{Suit: suit, Value: value})
		}
	}
	for i := len(deck) - 1; i > 0; i-- {
		j := rand.Intn(i + 1)
		deck[i], deck[j] = deck[j], deck[i]
	}
	return deck
}

// maumauDrawCard nimmt eine Karte vom Nachziehstapel. Ist er leer, wird die
// Ablage bis auf die oberste Karte neu gemischt.
func maumauDrawCard(g *MauMauGame) (MauCard, bool) {
	if len(g.Deck) == 0 {
		if len(g.Discard) <= 1 {
			return MauCard{}, false
		}
		top := g.Discard[len(g.Discard)-1]
		rest := append([]MauCard(nil), g.Discard[:len(g.Discard)-1]...)
		for i := len(rest) - 1; i > 0; i-- {
			j := rand.Intn(i + 1)
			rest[i], rest[j] = rest[j], rest[i]
		}
		g.Deck = rest
		g.Discard = []MauCard{top}
	}
	card := g.Deck[len(g.Deck)-1]
	g.Deck = g.Deck[:len(g.Deck)-1]
	return card, true
}

func maumauNewGame(hostID, hostName, id string) *MauMauGame {
	g := &MauMauGame{
		ID:         id,
		HostID:     hostID,
		Status:     "invited",
		Phase:      "lobby",
		PendingMau: -1,
	}
	g.Players = append(g.Players, &MauPlayer{ID: hostID, Name: hostName})
	return g
}

func maumauSeat(g *MauMauGame, id string) int {
	for i, p := range g.Players {
		if p.ID == id {
			return i
		}
	}
	return -1
}

// maumauIDs listet die Plätze einer Runde – damit lässt sich prüfen, ob ein
// neues Spiel den Tisch übernehmen darf (gameSlotFree).
func maumauIDs(g *MauMauGame) []string {
	ids := make([]string, 0, len(g.Players))
	for _, p := range g.Players {
		ids = append(ids, p.ID)
	}
	return ids
}

func maumauNext(g *MauMauGame, seat int) int {
	return (seat + 1) % len(g.Players)
}

// maumauActiveSuit ist die Farbe, die gerade liegt – nach einem Buben die
// gewünschte.
func maumauActiveSuit(g *MauMauGame) string {
	if g.Wished != "" {
		return g.Wished
	}
	if g.Top != nil {
		return g.Top.Suit
	}
	return ""
}

// maumauVarianteVon prüft die Regelvariante. Leer heißt: bisherige Regeln.
func maumauVarianteVon(wert string) (string, bool) {
	switch strings.ToLower(strings.TrimSpace(wert)) {
	case "", maumauVarianteKlassisch:
		return maumauVarianteKlassisch, true
	case maumauVarianteOhneSonder:
		return maumauVarianteOhneSonder, true
	}
	return "", false
}

// variante liefert die Variante einer Partie; alte Spielstände ohne Feld
// spielen nach den bisherigen Regeln.
func (g *MauMauGame) variante() string {
	if g != nil && g.Variante == maumauVarianteOhneSonder {
		return maumauVarianteOhneSonder
	}
	return maumauVarianteKlassisch
}

// maumauStartkarte sagt, ob eine Karte nach den bisherigen Regeln als erste
// offene taugt. 7, 8 und Bube würden sofort jemanden treffen.
func maumauStartkarte(wert string) bool {
	return maumauStartkarteFuer(wert, maumauVarianteKlassisch)
}

// maumauStartkarteFuer: ohne Sonderaktionen ist die 7 eine normale Startkarte.
func maumauStartkarteFuer(wert, variante string) bool {
	if variante == maumauVarianteOhneSonder {
		return wert != "8" && wert != "B"
	}
	return wert != "7" && wert != "8" && wert != "B"
}

// maumauZiehtKarten: die 7 lässt nach den bisherigen Regeln zwei Karten
// ziehen, sonst keine.
func maumauZiehtKarten(wert string) int {
	return maumauZiehtKartenFuer(wert, maumauVarianteKlassisch)
}

// maumauZiehtKartenFuer: ohne Sonderaktionen ziehen weder 7 noch 2 Karten.
func maumauZiehtKartenFuer(wert, variante string) int {
	if variante == maumauVarianteOhneSonder {
		return 0
	}
	if wert == "7" {
		return 2
	}
	return 0
}

// maumauUeberspringt: nach der 7 und der 8 fällt der Nächste aus.
func maumauUeberspringt(wert string) bool {
	return maumauUeberspringtFuer(wert, maumauVarianteKlassisch)
}

// maumauUeberspringtFuer: ohne Sonderaktionen setzt nur die 8 aus; die 7 und
// die 2 sind normale Karten.
func maumauUeberspringtFuer(wert, variante string) bool {
	if variante == maumauVarianteOhneSonder {
		return wert == "8"
	}
	return wert == "7" || wert == "8"
}

func maumauPlayable(g *MauMauGame, card MauCard) bool {
	if g.Top == nil {
		return true
	}
	return card.Suit == maumauActiveSuit(g) || card.Value == g.Top.Value || card.Value == "B"
}

// maumauDeal gibt jedem fünf Karten und legt eine Karte auf. 7, 8 und Bube
// taugen nicht als Startkarte, weil sie sofort jemanden treffen würden.
func maumauDeal(g *MauMauGame) {
	g.Deck = maumauDeck()
	g.Discard = nil
	for _, p := range g.Players {
		p.Hand = nil
		for i := 0; i < maumauHandSize; i++ {
			card, ok := maumauDrawCard(g)
			if !ok {
				break
			}
			p.Hand = append(p.Hand, card)
		}
	}
	first, ok := maumauDrawCard(g)
	for ok && !maumauStartkarteFuer(first.Value, g.variante()) {
		g.Deck = append([]MauCard{first}, g.Deck...)
		first, ok = maumauDrawCard(g)
	}
	g.Discard = []MauCard{first}
	g.Top = &g.Discard[0]
	g.Current = 0
	g.Wished = ""
	g.Drawn = nil
	g.DrawnSource = ""
	g.PendingMau = -1
	g.Winner = ""
	g.Phase = "playing"
	g.Status = "active"
	g.Note = g.Players[0].Name + " beginnt."
	g.refreshCounts()
}

func (g *MauMauGame) refreshCounts() {
	g.DeckCount = len(g.Deck)
	g.DiscardCount = len(g.Discard)
	if len(g.Discard) > 0 {
		top := g.Discard[len(g.Discard)-1]
		g.Top = &top
	}
}

// maumauClearExpiredMau beendet das kurze Zeitfenster, in dem jemand beim
// MAU noch erwischt werden konnte.
func (g *MauMauGame) maumauClearExpiredMau(now time.Time) {
	if g.PendingMau >= 0 && !g.MauUntil.IsZero() && now.After(g.MauUntil) {
		g.PendingMau = -1
	}
}

// maumauGiveCards teilt einem Spieler Karten aus.
func maumauGiveCards(g *MauMauGame, seat, count int) int {
	given := 0
	for i := 0; i < count; i++ {
		card, ok := maumauDrawCard(g)
		if !ok {
			break
		}
		g.Players[seat].Hand = append(g.Players[seat].Hand, card)
		given++
	}
	return given
}

// maumauFinishTurn gibt den Zug weiter und wendet die Sonderregeln der 7 und
// der 8 an.
func maumauFinishTurn(g *MauMauGame, seat int, played MauCard) {
	if played.Value != "B" {
		g.Wished = ""
	}
	next := maumauNext(g, seat)
	variante := g.variante()
	zieht := maumauZiehtKartenFuer(played.Value, variante)
	skip := maumauUeberspringtFuer(played.Value, variante)
	switch {
	case skip && zieht > 0:
		victim := g.Players[next]
		drawn := maumauGiveCards(g, next, zieht)
		g.Note = victim.Name + " zieht " + maumauCountText(drawn) + " und setzt aus."
	case skip:
		g.Note = g.Players[next].Name + " setzt aus."
	default:
		g.Note = g.Players[next].Name + " ist am Zug."
	}
	if skip {
		next = maumauNext(g, next)
	}
	g.Current = next
	g.Phase = "playing"
	g.Drawn = nil
	g.DrawnSource = ""
}

func maumauCountText(n int) string {
	switch n {
	case 0:
		return "keine Karte mehr"
	case 1:
		return "eine Karte"
	case 2:
		return "zwei Karten"
	}
	return "Karten"
}

func (g *MauMauGame) viewFor(id string) MauMauView {
	g.refreshCounts()
	view := MauMauView{
		ID:             g.ID,
		HostID:         g.HostID,
		Status:         g.Status,
		Phase:          g.Phase,
		Variante:       g.variante(),
		Current:        g.Current,
		Top:            g.Top,
		DeckCount:      g.DeckCount,
		DiscardCount:   g.DiscardCount,
		Wished:         g.Wished,
		DrawnSource:    g.DrawnSource,
		PendingMau:     g.PendingMau,
		BotID:          g.BotID,
		Winner:         g.Winner,
		Note:           g.Note,
		LastPlayed:     g.LastPlayed,
		You:            maumauSeat(g, id),
		Hand:           []MauCard{},
		Playable:       []bool{},
		MustChooseSuit: g.Phase == "chooseSuit" && maumauSeat(g, id) == g.Current,
	}
	for _, p := range g.Players {
		view.Seats = append(view.Seats, MauSeatView{ID: p.ID, Name: p.Name, Count: len(p.Hand)})
	}
	if view.You >= 0 {
		me := g.Players[view.You]
		view.Hand = append([]MauCard(nil), me.Hand...)
		if g.Status == "active" && g.Current == view.You && g.Phase == "playing" &&
			!(g.PendingMau >= 0 && g.PendingMau != view.You) {
			for _, card := range me.Hand {
				view.Playable = append(view.Playable, maumauPlayable(g, card))
			}
		} else {
			view.Playable = make([]bool, len(me.Hand))
		}
		if g.Current == view.You && g.Drawn != nil {
			card := *g.Drawn
			view.Drawn = &card
		}
	}
	return view
}

func cloneMauMau(g *MauMauGame) *MauMauGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Deck = append([]MauCard(nil), g.Deck...)
	c.Discard = append([]MauCard(nil), g.Discard...)
	c.Players = make([]*MauPlayer, len(g.Players))
	for i, p := range g.Players {
		copied := *p
		copied.Hand = append([]MauCard(nil), p.Hand...)
		c.Players[i] = &copied
	}
	if g.Drawn != nil {
		card := *g.Drawn
		c.Drawn = &card
	}
	if g.Top != nil {
		top := *g.Top
		c.Top = &top
	}
	return &c
}

// maumauAktion führt eine Spielaktion aus. Mensch (HTTP) und Bot
// (maumauBotSchritt) gehen durch dieselbe Prüfung: Karte passt, Spieler ist
// dran, 7/8/Bube, MAU-Frist und Spielende entstehen hier und nicht im Handler.
// Rückgabe 0 heißt „ausgeführt“; sonst HTTP-Status und Meldung.
func (g *MauMauGame) maumauAktion(seat int, akt string, index int, suit, name string) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	if seat < 0 || seat >= len(g.Players) {
		return http.StatusForbidden, "Du gehörst nicht zu dieser Partie."
	}
	if strings.TrimSpace(name) == "" {
		name = g.Players[seat].Name
	}
	switch akt {
	case "draw":
		if g.Current != seat || g.Phase != "playing" {
			return http.StatusConflict, "Du bist nicht am Zug."
		}
		if g.PendingMau >= 0 && g.PendingMau != seat {
			return http.StatusConflict, "Erst muss das MAU geklärt werden."
		}
		if g.Drawn != nil {
			return http.StatusConflict, "Du hast schon eine Karte gezogen."
		}
		card, available := maumauDrawCard(g)
		if !available {
			// Auch die Ablage ist leer: Dann geht der Zug weiter, statt die
			// Runde für immer zu blockieren.
			maumauFinishTurn(g, seat, MauCard{Value: "?"})
			g.Note = "Keine Karte mehr zum Ziehen – " + g.Players[g.Current].Name + " ist am Zug."
			return 0, ""
		}
		g.Players[seat].Hand = append(g.Players[seat].Hand, card)
		if maumauPlayable(g, card) {
			g.Drawn = &card
			g.DrawnSource = "deck"
			g.Note = "Karte gezogen – du kannst sie legen oder behalten."
		} else {
			g.Note = name + " zieht eine Karte und kann sie nicht legen."
			maumauFinishTurn(g, seat, MauCard{Value: "?"})
		}

	case "play":
		if g.Current != seat || g.Phase != "playing" {
			return http.StatusConflict, "Du bist nicht am Zug."
		}
		if g.PendingMau >= 0 && g.PendingMau != seat {
			return http.StatusConflict, "Erst muss das MAU geklärt werden."
		}
		hand := g.Players[seat].Hand
		if index < 0 || index >= len(hand) {
			return http.StatusBadRequest, "Diese Karte hast du nicht."
		}
		// Nach dem Ziehen darf nur die gezogene Karte gelegt werden.
		if g.Drawn != nil && index != len(hand)-1 {
			return http.StatusConflict, "Nach dem Ziehen kannst du nur die gezogene Karte spielen."
		}
		card := hand[index]
		if !maumauPlayable(g, card) {
			return http.StatusConflict, "Diese Karte passt nicht."
		}
		g.Players[seat].Hand = append(hand[:index], hand[index+1:]...)
		g.Discard = append(g.Discard, card)
		g.Drawn = nil
		g.DrawnSource = ""
		g.LastPlayed = name
		g.refreshCounts()

		if len(g.Players[seat].Hand) == 0 {
			g.Status = "finished"
			g.Phase = "finished"
			g.Winner = name
			g.PendingMau = -1
			g.Note = name + " legt die letzte Karte und gewinnt!"
			break
		}
		if len(g.Players[seat].Hand) == 1 {
			g.PendingMau = seat
			g.MauUntil = time.Now().Add(maumauMauWindow)
			g.Note = name + " hat nur noch eine Karte – MAU sagen!"
		}
		if card.Value == "B" {
			g.Phase = "chooseSuit"
			if g.PendingMau < 0 {
				g.Note = "Wunschfarbe wählen!"
			}
			break
		}
		maumauFinishTurn(g, seat, card)
		if g.PendingMau == seat {
			g.Note += " MAU nicht vergessen!"
		}

	case "keep":
		if g.Current != seat || g.Drawn == nil {
			return http.StatusConflict, "Du hast keine gezogene Karte zum Behalten."
		}
		if g.PendingMau >= 0 && g.PendingMau != seat {
			return http.StatusConflict, "Erst muss das MAU geklärt werden."
		}
		maumauFinishTurn(g, seat, MauCard{Value: "?"})

	case "suit":
		if g.Current != seat || g.Phase != "chooseSuit" {
			return http.StatusConflict, "Du darfst gerade keine Farbe wünschen."
		}
		wish := strings.TrimSpace(suit)
		valid := false
		for _, farbe := range maumauSuits {
			if farbe == wish {
				valid = true
				break
			}
		}
		if !valid {
			return http.StatusBadRequest, "Unbekannte Farbe."
		}
		g.Wished = wish
		g.Phase = "playing"
		maumauFinishTurn(g, seat, MauCard{Value: "B"})
		g.Note = "Wunschfarbe " + wish + " – " + g.Note

	case "mau":
		if g.PendingMau != seat {
			return http.StatusConflict, "Du musst gerade kein MAU melden."
		}
		g.PendingMau = -1
		g.Note = name + " ruft MAU!"

	case "catch":
		if g.PendingMau < 0 {
			return http.StatusConflict, "Es gibt gerade nichts zu erwischen."
		}
		if g.PendingMau == seat {
			return http.StatusConflict, "Du kannst dich nicht selbst erwischen."
		}
		offender := g.Players[g.PendingMau]
		drawn := maumauGiveCards(g, g.PendingMau, 2)
		g.PendingMau = -1
		g.Note = name + " erwischt " + offender.Name + " – " + maumauCountText(drawn) + " Strafkarten."

	default:
		return http.StatusBadRequest, "Unbekannte Mau-Mau-Aktion."
	}
	return 0, ""
}

func maumauHandler(w http.ResponseWriter, r *http.Request) {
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
		if room.MauMau != nil {
			// MAU-Frist und Bot gelten im Raum, nicht nur in der Kopie – sonst
			// zeigt der Stand eine Strafe, die nie gebucht wurde.
			room.MauMau.maumauClearExpiredMau(time.Now())
			maumauBotTreiben(room.MauMau, time.Now())
		}
		game := cloneMauMau(room.MauMau)
		if game != nil {
			game.maumauClearExpiredMau(time.Now())
		}
		var view *MauMauView
		if game != nil {
			v := game.viewFor(id)
			view = &v
		}
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": view})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID       string `json:"id"`
		Index    int    `json:"index"`
		Suit     string `json:"suit"`
		Stufe    string `json:"stufe"`
		Variante string `json:"variante"`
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

	fail := func(message string, status int) {
		mu.Unlock()
		http.Error(w, message, status)
	}

	game := room.MauMau
	if game != nil {
		game.maumauClearExpiredMau(time.Now())
	}

	switch action {
	case "create":
		if game != nil && game.Status != "finished" {
			fail("An diesem Tisch läuft schon eine Mau-Mau-Runde.", http.StatusConflict)
			return
		}
		variante, gueltig := maumauVarianteVon(input.Variante)
		if !gueltig {
			fail("Regelvariante muss klassisch oder ohne-sonder sein.", http.StatusBadRequest)
			return
		}
		room.MauMau = maumauNewGame(input.ID, player.Name, randomCode())
		room.MauMau.Variante = variante
		room.MauMau.Note = player.Name + " eröffnet eine Mau-Mau-Runde – bis zu 7 Spieler, mitspielen über die Spielkarte."
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "eröffnet eine Mau-Mau-Runde – bis zu 7 Spieler, mitspielen über die Spielkarte.",
			Time:     uhrzeit(time.Now()),
			SenderID: input.ID,
		})

	case "join":
		if game == nil || game.Status != "invited" {
			fail("Es läuft gerade keine offene Mau-Mau-Runde.", http.StatusConflict)
			return
		}
		if maumauSeat(game, input.ID) >= 0 {
			break
		}
		if len(game.Players) >= maumauMaxPlayers {
			fail("Diese Mau-Mau-Runde ist mit 7 Spielern voll.", http.StatusConflict)
			return
		}
		game.Players = append(game.Players, &MauPlayer{ID: input.ID, Name: player.Name})
		game.Note = player.Name + " spielt mit."
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "setzt sich zur Mau-Mau-Runde.",
			Time:     uhrzeit(time.Now()),
			SenderID: input.ID,
		})

	case "start":
		if game == nil || game.Status != "invited" {
			fail("Es wartet keine Mau-Mau-Runde auf den Start.", http.StatusConflict)
			return
		}
		if game.HostID != input.ID {
			fail("Nur der Gastgeber kann die Runde starten.", http.StatusForbidden)
			return
		}
		if len(game.Players) < 2 {
			fail("Mau Mau braucht mindestens zwei Spieler am Tisch.", http.StatusConflict)
			return
		}
		maumauDeal(game)
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "startet die Mau-Mau-Runde.",
			Time:     uhrzeit(time.Now()),
			SenderID: input.ID,
		})

	case "reset":
		if game == nil || game.Status != "finished" {
			fail("Ein neues Spiel ist erst nach Spielende möglich.", http.StatusConflict)
			return
		}
		if maumauSeat(game, input.ID) < 0 {
			fail("Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		fresh := &MauMauGame{ID: game.ID, HostID: game.HostID, Status: "invited", Phase: "lobby", PendingMau: -1}
		fresh.BotID, fresh.BotStufe = game.BotID, game.BotStufe
		fresh.Variante = game.variante()
		for _, p := range game.Players {
			fresh.Players = append(fresh.Players, &MauPlayer{ID: p.ID, Name: p.Name})
		}
		fresh.Note = "Neue Runde – warte auf Mitspieler."
		room.MauMau = fresh
		// Revanche mit beiden Spielern: der Server teilt sofort neu aus.
		if len(fresh.Players) >= 2 {
			maumauDeal(fresh)
		}

	case "draw", "play", "keep", "suit", "mau", "catch":
		if game == nil || game.Status != "active" {
			fail("Es läuft gerade keine aktive Partie.", http.StatusConflict)
			return
		}
		seat := maumauSeat(game, input.ID)
		if seat < 0 {
			fail("Du gehörst nicht zu dieser Partie.", http.StatusForbidden)
			return
		}
		if status, meldung := game.maumauAktion(seat, action, input.Index, input.Suit, player.Name); status != 0 {
			fail(meldung, status)
			return
		}
	default:
		fail("Unbekannte Mau-Mau-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	if room.MauMau != nil {
		room.MauMau.refreshCounts()
	}
	var view *MauMauView
	if room.MauMau != nil {
		v := room.MauMau.viewFor(input.ID)
		view = &v
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": view})
}

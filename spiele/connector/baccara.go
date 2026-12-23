package main

import (
	"encoding/json"
	"math/rand"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Baccara (Punto Banco): Jeder Spieler setzt für sich auf Spieler, Bank oder
// Unentschieden. Die Karten werden offen gegeben; die dritte Karte folgt den
// festen Ziehungsregeln (Spieler 0–5 zieht, 6–7 steht, 8–9 Naturel; Bank nach
// Tableau). Auszahlung: Spieler 1:1, Bank 1:1 minus 5 % Provision,
// Unentschieden 8:1; bei Gleichstand gehen Spieler- und Bank-Einsätze zurück.
// Dieselben Regeln stehen in baccara-regeln.js; baccara-vektor.json hält beide
// Fassungen gleich.

const (
	baccaraMaxSpieler       = 6
	baccaraKasse            = 1000 // 10 € Startgeld
	baccaraSchritt          = 10   // kleinste Einheit: 10 Cent
	baccaraPakete           = 8    // acht Spiele a 52 Karten
	baccaraProvisionProzent = 5

	// baccaraAblaufPause ist die Zeit zwischen zwei sichtbaren Schritten
	// (zwei Karten, dritte Spielerkarte, Bankkarte, Abrechnung).
	baccaraAblaufPause = 700 * time.Millisecond
)

var (
	baccaraFarben = []string{"♣", "♠", "♥", "♦"}
	baccaraZiele  = map[string]bool{"spieler": true, "bank": true, "unentschieden": true}
)

var baccaraFarbName = map[string]string{
	"spieler": "Spieler", "bank": "Bank", "unentschieden": "Unentschieden",
}

type BaccaraSpieler struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Kasse   int    `json:"kasse"`
	Einsatz int    `json:"einsatz"`
	Ziel    string `json:"ziel"`
	Status  string `json:"status"` // wartet, setzt, pleite
}

type BaccaraErgebnis struct {
	Name      string `json:"name"`
	Einsatz   int    `json:"einsatz"`
	Ziel      string `json:"ziel"`
	Ausgang   string `json:"ausgang"` // gewonnen, verloren, gleichstand
	Netto     int    `json:"netto"`
	Provision int    `json:"provision"`
}

type BaccaraHistorie struct {
	Runde         int    `json:"runde"`
	SpielerKarten []int  `json:"spielerKarten"`
	BankKarten    []int  `json:"bankKarten"`
	SpielerPunkte int    `json:"spielerPunkte"`
	BankPunkte    int    `json:"bankPunkte"`
	Ausgang       string `json:"ausgang"`
}

type BaccaraGame struct {
	ID            string            `json:"id"`
	HostID        string            `json:"hostId"`
	Status        string            `json:"status"` // invited, setzen, spiel, runde, ende
	Runde         int               `json:"runde"`
	SpielerKarten []int             `json:"-"`
	BankKarten    []int             `json:"-"`
	Stapel        []int             `json:"-"`
	Spieler       []BaccaraSpieler  `json:"spieler"`
	Note          string            `json:"note"`
	Sieger        string            `json:"sieger,omitempty"`
	Ausgang       string            `json:"ausgang,omitempty"`
	Ergebnisse    []BaccaraErgebnis `json:"ergebnisse"`
	Verlauf       []string          `json:"verlauf"`
	Historie      []BaccaraHistorie `json:"historie"`

	// Bots am Tisch (nur lokale Partien; im Online-Raum gesperrt).
	BotID    string    `json:"botId,omitempty"`
	Bots     []string  `json:"-"`
	BotStufe string    `json:"botStufe,omitempty"`
	BotFrist time.Time `json:"-"`

	// Ablauf hält den nächsten sichtbaren Spielschritt (spielerZug, bankZug,
	// abrechnen). Die Karten liegen dabei schon auf dem Tisch und werden über
	// die Ansicht an alle Tische übertragen.
	Ablauf      string    `json:"-"`
	AblaufFrist time.Time `json:"-"`
}

type BaccaraAnsicht struct {
	ID            string            `json:"id"`
	HostID        string            `json:"hostId"`
	Status        string            `json:"status"`
	Runde         int               `json:"runde"`
	SpielerKarten []int             `json:"spielerKarten"`
	SpielerPunkte int               `json:"spielerPunkte"`
	BankKarten    []int             `json:"bankKarten"`
	BankPunkte    int               `json:"bankPunkte"`
	Belegt        int               `json:"belegt"`
	Ausgang       string            `json:"ausgang"`
	Spieler       []BaccaraSpieler  `json:"spieler"`
	Note          string            `json:"note"`
	Sieger        string            `json:"sieger,omitempty"`
	Ergebnisse    []BaccaraErgebnis `json:"ergebnisse"`
	Verlauf       []string          `json:"verlauf"`
	Historie      []BaccaraHistorie `json:"historie"`
	BotStufe      string            `json:"botStufe,omitempty"`
}

// ---------------------------------------------------------------- Karten

func baccaraDeck() []int {
	deck := make([]int, 0, baccaraPakete*52)
	for p := 0; p < baccaraPakete; p++ {
		for farbe := 0; farbe < 4; farbe++ {
			for rang := 1; rang <= 13; rang++ {
				deck = append(deck, farbe*13+rang-1)
			}
		}
	}
	rand.Shuffle(len(deck), func(i, j int) { deck[i], deck[j] = deck[j], deck[i] })
	return deck
}

func baccaraBasis(karte int) int {
	return ((karte % 52) + 52) % 52
}

// baccaraRang: 1 Ass bis 13 König.
func baccaraRang(karte int) int {
	return baccaraBasis(karte)%13 + 1
}

// baccaraFarbe: 0 Kreuz, 1 Pik, 2 Herz, 3 Karo.
func baccaraFarbe(karte int) int {
	return baccaraBasis(karte) / 13
}

// baccaraWert ist der Zählwert einer Karte: Ass 1, Zehn und Bilder 0.
func baccaraWert(karte int) int {
	r := baccaraRang(karte)
	if r >= 10 {
		return 0
	}
	return r
}

// baccaraPunkte zählt nur die Einerstelle: 7 + 5 = 12 zählt 2.
func baccaraPunkte(karten []int) int {
	summe := 0
	for _, karte := range karten {
		summe += baccaraWert(karte)
	}
	return summe % 10
}

func baccaraRangText(karte int) string {
	r := baccaraRang(karte)
	switch r {
	case 1:
		return "A"
	case 11:
		return "B"
	case 12:
		return "D"
	case 13:
		return "K"
	}
	return strconv.Itoa(r)
}

func baccaraKartenName(karte int) string {
	return baccaraRangText(karte) + baccaraFarben[baccaraFarbe(karte)]
}

func baccaraKartenText(karten []int) string {
	teile := make([]string, 0, len(karten))
	for _, k := range karten {
		teile = append(teile, baccaraKartenName(k))
	}
	return strings.Join(teile, " ")
}

// baccaraSpielerZieht: Naturel (8/9) steht, 0–5 zieht, 6–7 steht.
func baccaraSpielerZieht(spieler, bank int) bool {
	if spieler >= 8 || bank >= 8 {
		return false
	}
	return spieler <= 5
}

// baccaraBankZieht: Tableau der Bank. dritte ist der Wert der dritten
// Spieler-Karte, -1 wenn der Spieler nur zwei Karten hat.
func baccaraBankZieht(punkte, dritte int) bool {
	if punkte >= 8 {
		return false
	}
	if dritte < 0 {
		return punkte <= 5
	}
	switch {
	case punkte <= 2:
		return true
	case punkte == 3:
		return dritte != 8
	case punkte == 4:
		return dritte >= 2 && dritte <= 7
	case punkte == 5:
		return dritte >= 4 && dritte <= 7
	case punkte == 6:
		return dritte == 6 || dritte == 7
	}
	return false
}

// baccaraAusgang: "spieler", "bank" oder "unentschieden".
func baccaraAusgang(spieler, bank int) string {
	if spieler > bank {
		return "spieler"
	}
	if bank > spieler {
		return "bank"
	}
	return "unentschieden"
}

// baccaraProvision: 5 % auf den Gewinn, auf ganze Cent abgerundet.
func baccaraProvision(einsatz int) int {
	return einsatz * baccaraProvisionProzent / 100
}

// baccaraGewinn rechnet eine Wette ab. Rückgabe: Ausgang aus Sicht des
// Spielers, Netto-Gewinn (negativ = Verlust) und Provision.
func baccaraGewinn(ziel string, einsatz int, ergebnis string) (string, int, int) {
	if einsatz < 0 {
		einsatz = 0
	}
	if ergebnis == "unentschieden" {
		switch ziel {
		case "unentschieden":
			return "gewonnen", einsatz * 8, 0
		case "spieler", "bank":
			return "gleichstand", 0, 0
		}
	}
	if ziel == ergebnis {
		if ziel == "bank" {
			p := baccaraProvision(einsatz)
			return "gewonnen", einsatz - p, p
		}
		return "gewonnen", einsatz, 0
	}
	return "verloren", -einsatz, 0
}

func baccaraEuro(cent int) string {
	v := cent
	zeichen := ""
	if v < 0 {
		zeichen = "−"
		v = -v
	}
	return zeichen + strconv.Itoa(v/100) + "," + strconv.Itoa(100 + v%100)[1:] + " €"
}

// ---------------------------------------------------------------- Aufbau

func baccaraNeuerSpieler(id, name string) BaccaraSpieler {
	return BaccaraSpieler{ID: id, Name: name, Kasse: baccaraKasse, Status: "wartet"}
}

func baccaraSitz(g *BaccaraGame, id string) int {
	for i, p := range g.Spieler {
		if p.ID == id {
			return i
		}
	}
	return -1
}

func baccaraBelegt(g *BaccaraGame) int {
	summe := 0
	for _, p := range g.Spieler {
		summe += p.Einsatz
	}
	return summe
}

// baccaraKannSetzen: mindestens ein Spieler hat genug Geld für den kleinsten
// Einsatz.
func baccaraKannSetzen(g *BaccaraGame) bool {
	for i := range g.Spieler {
		if g.Spieler[i].Status == "pleite" {
			continue
		}
		if g.Spieler[i].Kasse >= baccaraSchritt {
			return true
		}
	}
	return false
}

// baccaraAlleGesetzt: Jeder, der noch setzen kann, hat gesetzt – und es liegt
// mindestens ein Einsatz auf dem Tisch.
func baccaraAlleGesetzt(g *BaccaraGame) bool {
	wer := 0
	for i := range g.Spieler {
		p := &g.Spieler[i]
		if p.Einsatz > 0 {
			wer++
			continue
		}
		if p.Status != "pleite" && p.Kasse >= baccaraSchritt {
			return false
		}
	}
	return wer > 0
}

// baccaraNeueRunde startet die nächste Setzrunde. Kann niemand mehr setzen,
// endet die Partie.
func baccaraNeueRunde(g *BaccaraGame) {
	g.Runde++
	g.SpielerKarten = []int{}
	g.BankKarten = []int{}
	g.Ergebnisse = []BaccaraErgebnis{}
	g.Verlauf = []string{}
	g.Ausgang = ""
	g.Ablauf = ""
	g.AblaufFrist = time.Time{}
	for i := range g.Spieler {
		p := &g.Spieler[i]
		p.Einsatz = 0
		p.Ziel = ""
		if p.Kasse < baccaraSchritt {
			p.Status = "pleite"
		} else {
			p.Status = "wartet"
		}
	}
	if !baccaraKannSetzen(g) {
		baccaraEnde(g, "")
		return
	}
	g.Status = "setzen"
	g.Note = "Runde " + strconv.Itoa(g.Runde) + ": Setzt auf Spieler, Bank oder Unentschieden."
}

// baccaraEnde beendet die Partie und nennt den reichsten Spieler als Sieger.
func baccaraEnde(g *BaccaraGame, zusatz string) {
	g.Status = "ende"
	g.Ablauf = ""
	g.AblaufFrist = time.Time{}
	best := -1
	for i := range g.Spieler {
		if best < 0 || g.Spieler[i].Kasse > g.Spieler[best].Kasse {
			best = i
		}
	}
	if best >= 0 {
		g.Sieger = g.Spieler[best].Name
		g.Note = zusatz + " Spiel beendet – " + g.Sieger + " hat mit " +
			baccaraEuro(g.Spieler[best].Kasse) + " die Partie gewonnen."
	} else {
		g.Sieger = ""
		g.Note = zusatz + " Die Partie ist beendet."
	}
}

// ---------------------------------------------------------------- Spiel

func baccaraZiehen(g *BaccaraGame) int {
	if len(g.Stapel) < 12 {
		g.Stapel = baccaraDeck()
	}
	karte := g.Stapel[0]
	g.Stapel = g.Stapel[1:]
	return karte
}

// baccaraGeben teilt die ersten zwei Karten je Seite aus und stellt den
// nächsten sichtbaren Schritt ein. Erst baccaraAblaufTreiben führt ihn nach
// der Denkpause aus.
func baccaraGeben(g *BaccaraGame) {
	g.SpielerKarten = []int{baccaraZiehen(g)}
	g.BankKarten = []int{baccaraZiehen(g)}
	g.SpielerKarten = append(g.SpielerKarten, baccaraZiehen(g))
	g.BankKarten = append(g.BankKarten, baccaraZiehen(g))
	g.Ergebnisse = []BaccaraErgebnis{}
	g.Ausgang = ""
	g.Status = "spiel"
	g.Ablauf = ""
	g.AblaufFrist = time.Time{}

	sp := baccaraPunkte(g.SpielerKarten)
	pb := baccaraPunkte(g.BankKarten)
	g.Verlauf = []string{
		"Spieler: " + baccaraKartenText(g.SpielerKarten) + " = " + strconv.Itoa(sp) + " Punkte",
		"Bank: " + baccaraKartenText(g.BankKarten) + " = " + strconv.Itoa(pb) + " Punkte",
	}
	note := "Spieler " + strconv.Itoa(sp) + " – Bank " + strconv.Itoa(pb) + "."

	if sp >= 8 || pb >= 8 {
		switch {
		case sp >= 8 && pb >= 8:
			g.Verlauf = append(g.Verlauf, "Naturel auf beiden Seiten – keine dritte Karte.")
			note += " Naturel auf beiden Seiten."
		case sp >= 8:
			g.Verlauf = append(g.Verlauf, "Naturel beim Spieler – keine dritte Karte.")
			note += " Naturel beim Spieler – die Bank zieht nicht."
		default:
			g.Verlauf = append(g.Verlauf, "Naturel bei der Bank – keine dritte Karte.")
			note += " Naturel bei der Bank – der Spieler zieht nicht."
		}
		g.Note = note
		g.Ablauf = "abrechnen"
		g.AblaufFrist = time.Now().Add(baccaraAblaufPause)
		return
	}

	if baccaraSpielerZieht(sp, pb) {
		g.Note = note + " Der Spieler zieht eine dritte Karte."
		g.Ablauf = "spielerZug"
		g.AblaufFrist = time.Now().Add(baccaraAblaufPause)
		return
	}
	g.Verlauf = append(g.Verlauf, "Spieler steht bei "+strconv.Itoa(sp)+".")
	if baccaraBankZieht(pb, -1) {
		g.Note = note + " Der Spieler steht – die Bank zieht."
		g.Ablauf = "bankZug"
	} else {
		g.Note = note + " Der Spieler steht – die Bank bleibt stehen."
		g.Ablauf = "abrechnen"
	}
	g.AblaufFrist = time.Now().Add(baccaraAblaufPause)
}

// baccaraAblaufTreiben führt den nächsten sichtbaren Schritt aus, sobald die
// Denkpause vorbei ist.
func baccaraAblaufTreiben(g *BaccaraGame, jetzt time.Time) bool {
	if g == nil || g.Status != "spiel" || g.Ablauf == "" {
		return false
	}
	if g.AblaufFrist.IsZero() {
		g.AblaufFrist = jetzt.Add(baccaraAblaufPause)
		return false
	}
	if jetzt.Before(g.AblaufFrist) {
		return false
	}
	schritt := g.Ablauf
	g.AblaufFrist = jetzt.Add(baccaraAblaufPause)
	switch schritt {
	case "spielerZug":
		if len(g.SpielerKarten) != 2 {
			g.Ablauf = ""
			g.AblaufFrist = time.Time{}
			return false
		}
		karte := baccaraZiehen(g)
		g.SpielerKarten = append(g.SpielerKarten, karte)
		sp := baccaraPunkte(g.SpielerKarten)
		g.Verlauf = append(g.Verlauf, "Spieler zieht "+baccaraKartenName(karte)+" – nun "+strconv.Itoa(sp)+" Punkte.")
		g.Note = "Spieler zieht " + baccaraKartenName(karte) + " – " + strconv.Itoa(sp) + " Punkte."
		dritte := baccaraWert(karte)
		pb := baccaraPunkte(g.BankKarten)
		if baccaraBankZieht(pb, dritte) {
			g.Ablauf = "bankZug"
		} else {
			g.Verlauf = append(g.Verlauf, "Bank bleibt bei "+strconv.Itoa(pb)+" stehen.")
			g.Note += " Die Bank bleibt stehen."
			g.Ablauf = "abrechnen"
		}
		return true
	case "bankZug":
		if len(g.BankKarten) >= 3 {
			g.Ablauf = "abrechnen"
			return false
		}
		karte := baccaraZiehen(g)
		g.BankKarten = append(g.BankKarten, karte)
		pb := baccaraPunkte(g.BankKarten)
		g.Verlauf = append(g.Verlauf, "Bank zieht "+baccaraKartenName(karte)+" – nun "+strconv.Itoa(pb)+" Punkte.")
		g.Note = "Bank zieht " + baccaraKartenName(karte) + " – " + strconv.Itoa(pb) + " Punkte."
		g.Ablauf = "abrechnen"
		return true
	case "abrechnen":
		baccaraAbrechnen(g)
		return true
	}
	g.Ablauf = ""
	g.AblaufFrist = time.Time{}
	return false
}

func baccaraAbrechnen(g *BaccaraGame) {
	g.Ablauf = ""
	g.AblaufFrist = time.Time{}
	sp := baccaraPunkte(g.SpielerKarten)
	pb := baccaraPunkte(g.BankKarten)
	aus := baccaraAusgang(sp, pb)
	ergebnisse := []BaccaraErgebnis{}

	for i := range g.Spieler {
		p := &g.Spieler[i]
		if p.Einsatz <= 0 {
			continue
		}
		einsatz := p.Einsatz
		ziel := p.Ziel
		if ziel == "" {
			ziel = "spieler"
		}
		ausgang, netto, provision := baccaraGewinn(ziel, einsatz, aus)
		ergebnis := BaccaraErgebnis{
			Name: p.Name, Einsatz: einsatz, Ziel: ziel,
			Ausgang: ausgang, Netto: netto, Provision: provision,
		}
		switch ausgang {
		case "gewonnen":
			p.Kasse += einsatz + netto
		case "gleichstand":
			p.Kasse += einsatz
		}
		ergebnisse = append(ergebnisse, ergebnis)
	}

	g.Ergebnisse = ergebnisse
	g.Ausgang = aus
	g.Status = "runde"

	var text string
	switch aus {
	case "spieler":
		text = "Spieler gewinnt " + strconv.Itoa(sp) + ":" + strconv.Itoa(pb) + " – Spieler-Wetten 1:1."
	case "bank":
		text = "Bank gewinnt " + strconv.Itoa(pb) + ":" + strconv.Itoa(sp) + " – Bank-Wetten 1:1 abzüglich 5 % Provision."
	default:
		text = "Gleichstand " + strconv.Itoa(sp) + ":" + strconv.Itoa(pb) + " – Spieler- und Bank-Wetten gehen zurück, Unentschieden-Wetten zahlen 8:1."
	}
	g.Verlauf = append(g.Verlauf, text)
	g.Note = "Spieler " + strconv.Itoa(sp) + " : Bank " + strconv.Itoa(pb) + ". " + text

	g.Historie = append(g.Historie, BaccaraHistorie{
		Runde:         g.Runde,
		SpielerKarten: append([]int{}, g.SpielerKarten...),
		BankKarten:    append([]int{}, g.BankKarten...),
		SpielerPunkte: sp,
		BankPunkte:    pb,
		Ausgang:       aus,
	})

	mitGeld := 0
	for i := range g.Spieler {
		if g.Spieler[i].Kasse >= baccaraSchritt {
			mitGeld++
		}
	}
	if mitGeld < 2 {
		baccaraEnde(g, g.Note)
	}
}

// ---------------------------------------------------------------- Sicht

func baccaraAnsicht(g *BaccaraGame) *BaccaraAnsicht {
	if g == nil {
		return nil
	}
	verlauf := append([]string{}, g.Verlauf...)
	historie := append([]BaccaraHistorie{}, g.Historie...)
	if verlauf == nil {
		verlauf = []string{}
	}
	if historie == nil {
		historie = []BaccaraHistorie{}
	}
	for i := range historie {
		historie[i].SpielerKarten = append([]int{}, historie[i].SpielerKarten...)
		historie[i].BankKarten = append([]int{}, historie[i].BankKarten...)
	}
	spieler := append([]BaccaraSpieler{}, g.Spieler...)
	ergebnisse := append([]BaccaraErgebnis{}, g.Ergebnisse...)
	if ergebnisse == nil {
		ergebnisse = []BaccaraErgebnis{}
	}
	return &BaccaraAnsicht{
		ID:            g.ID,
		HostID:        g.HostID,
		Status:        g.Status,
		Runde:         g.Runde,
		SpielerKarten: append([]int{}, g.SpielerKarten...),
		SpielerPunkte: baccaraPunkte(g.SpielerKarten),
		BankKarten:    append([]int{}, g.BankKarten...),
		BankPunkte:    baccaraPunkte(g.BankKarten),
		Belegt:        baccaraBelegt(g),
		Ausgang:       g.Ausgang,
		Spieler:       spieler,
		Note:          g.Note,
		Sieger:        g.Sieger,
		Ergebnisse:    ergebnisse,
		Verlauf:       verlauf,
		Historie:      historie,
		BotStufe:      g.BotStufe,
	}
}

// ---------------------------------------------------------------- Endpunkt

func baccaraHandler(w http.ResponseWriter, r *http.Request) {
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
		jetzt := time.Now()
		baccaraBotTreiben(room, jetzt)
		baccaraAblaufTreiben(room.Baccara, jetzt)
		game := baccaraAnsicht(room.Baccara)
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
		Betrag int    `json:"betrag"`
		Ziel   string `json:"ziel"`
		Stufe  string `json:"stufe"`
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
		if room.Baccara != nil && room.Baccara.Status != "ende" {
			mu.Unlock()
			http.Error(w, "Es läuft schon eine Runde Baccara.", http.StatusConflict)
			return
		}
		room.Baccara = &BaccaraGame{
			ID:         randomCode(),
			HostID:     input.ID,
			Status:     "invited",
			Runde:      0,
			Spieler:    []BaccaraSpieler{baccaraNeuerSpieler(input.ID, player.Name)},
			Note:       "Tisch eröffnet – der Gastgeber startet die erste Runde.",
			Ergebnisse: []BaccaraErgebnis{},
			Verlauf:    []string{},
			Historie:   []BaccaraHistorie{},
		}
		room.addMessage(Message{
			Name:     player.Name,
			Text:     "eröffnet eine Runde Baccara – mitspielen über die Spielkarte.",
			Time:     zeit,
			SenderID: input.ID,
		})

	case "join":
		game := room.Baccara
		if game == nil || game.Status != "invited" {
			mu.Unlock()
			http.Error(w, "Es wartet kein Tisch auf Mitspieler.", http.StatusConflict)
			return
		}
		if baccaraSitz(game, input.ID) >= 0 {
			break
		}
		if len(game.Spieler) >= baccaraMaxSpieler {
			mu.Unlock()
			http.Error(w, "Dieser Tisch ist mit 6 Spielern voll.", http.StatusConflict)
			return
		}
		game.Spieler = append(game.Spieler, baccaraNeuerSpieler(input.ID, player.Name))
		game.Note = player.Name + " setzt sich dazu."

	default:
		if status, meldung := baccaraAktion(room, input.ID, action, input.Betrag, input.Ziel); meldung != "" {
			mu.Unlock()
			http.Error(w, meldung, status)
			return
		}
	}

	room.LastActive = time.Now()
	result := baccaraAnsicht(room.Baccara)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

// ---------------------------------------------------------------- Aktionen

// baccaraAktion führt eine Aktion am Tisch aus. Mensch und Bot gehen durch
// dieselbe Prüfung; die Rückgabe ist HTTP-Status und Meldung ("" heißt
// erledigt).
func baccaraAktion(room *Room, id, aktion string, betrag int, ziel string) (int, string) {
	game := room.Baccara

	switch aktion {
	case "start":
		if game == nil || game.Status != "invited" {
			return http.StatusConflict, "Es wartet keine Runde auf den Start."
		}
		if game.HostID != id {
			return http.StatusForbidden, "Nur der Gastgeber kann die Runde starten."
		}
		if len(game.Spieler) < 2 {
			return http.StatusConflict, "Baccara braucht mindestens zwei Spieler."
		}
		game.Runde = 0
		baccaraNeueRunde(game)

	case "setzen":
		if game == nil || game.Status != "setzen" {
			return http.StatusConflict, "Gerade wird nicht gesetzt."
		}
		sitz := baccaraSitz(game, id)
		if sitz < 0 {
			return http.StatusForbidden, "Du gehörst nicht zu dieser Runde."
		}
		p := &game.Spieler[sitz]
		if p.Status == "pleite" {
			return http.StatusConflict, "Deine Kasse ist leer."
		}
		if p.Einsatz > 0 {
			return http.StatusConflict, "Du hast für diese Runde schon gesetzt."
		}
		ziel = strings.ToLower(strings.TrimSpace(ziel))
		if !baccaraZiele[ziel] {
			return http.StatusBadRequest, "Bitte auf Spieler, Bank oder Unentschieden setzen."
		}
		if betrag < baccaraSchritt {
			return http.StatusBadRequest, "Mindestens " + baccaraEuro(baccaraSchritt) + "."
		}
		einsatz := (betrag / baccaraSchritt) * baccaraSchritt
		if einsatz > p.Kasse {
			return http.StatusConflict, "So viel Geld hast du nicht."
		}
		p.Kasse -= einsatz
		p.Einsatz = einsatz
		p.Ziel = ziel
		p.Status = "setzt"
		game.Note = p.Name + " setzt " + baccaraEuro(einsatz) + " auf " + baccaraFarbName[ziel] + "."

	case "geben":
		if game == nil || game.Status != "setzen" {
			return http.StatusConflict, "Gerade wird nicht gegeben."
		}
		if baccaraSitz(game, id) != 0 && game.HostID != id {
			return http.StatusForbidden, "Nur der Gastgeber gibt die Karten."
		}
		if !baccaraAlleGesetzt(game) {
			return http.StatusConflict, "Es haben noch nicht alle gesetzt."
		}
		baccaraGeben(game)

	case "naechste":
		if game == nil || game.Status != "runde" {
			return http.StatusConflict, "Die Runde ist noch nicht abgerechnet."
		}
		if baccaraSitz(game, id) < 0 {
			return http.StatusForbidden, "Du gehörst nicht zu dieser Runde."
		}
		baccaraNeueRunde(game)

	case "reset":
		if game == nil || game.Status != "ende" {
			return http.StatusConflict, "Eine neue Partie geht erst nach dem Ende."
		}
		if baccaraSitz(game, id) < 0 {
			return http.StatusForbidden, "Du gehörst nicht zu dieser Runde."
		}
		frisch := &BaccaraGame{
			ID:         game.ID,
			HostID:     game.HostID,
			Status:     "invited",
			Runde:      0,
			Spieler:    []BaccaraSpieler{},
			Ergebnisse: []BaccaraErgebnis{},
			Verlauf:    []string{},
			Historie:   []BaccaraHistorie{},
			BotID:      game.BotID,
			Bots:       append([]string(nil), game.Bots...),
			BotStufe:   game.BotStufe,
			Note:       "Neue Partie – der Gastgeber startet.",
		}
		for _, p := range game.Spieler {
			frisch.Spieler = append(frisch.Spieler, baccaraNeuerSpieler(p.ID, p.Name))
		}
		room.Baccara = frisch
		// Gegen Computer ist die Revanche sofort spielbar.
		menschen := 0
		for _, p := range frisch.Spieler {
			istBot := false
			for _, bot := range frisch.Bots {
				if p.ID == bot {
					istBot = true
					break
				}
			}
			if !istBot {
				menschen++
			}
		}
		if len(frisch.Bots) > 0 && menschen == 1 {
			baccaraAktion(room, frisch.HostID, "start", 0, "")
		}
		room.LastActive = time.Now()
		return 0, ""

	default:
		return http.StatusBadRequest, "Unbekannte Aktion."
	}

	room.LastActive = time.Now()
	return 0, ""
}

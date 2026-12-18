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

// Ferkelspiel nach ROMBOL Artikel 6407.
//
// 15 Mulden (4 blau = 4, 3 gelb = 3, 5 rot = 5, 1 weiß = 1, 2 grün = 2) und
// in der Mitte das Loch für die 6. 50 Schweinchen; jeder Spieler bekommt
// floor(50 / Spielerzahl), der Rest bleibt in der Box. Die höchste
// Startaugenzahl beginnt. Reihum wird einmal gewürfelt:
//
//	1–5: Ein eigenes Schweinchen in eine freie Mulde dieser Zahl. Ist keine
//	     Mulde dieser Zahl mehr frei, nimmt der Spieler alle dort liegenden
//	     Schweinchen in seinen Stall. Danach ist der Nächste dran.
//	6:   Ein eigenes Schweinchen fällt durchs Loch aus dem Spiel.
//
// Wer zuerst keine Schweinchen mehr im Stall hat, gewinnt sofort.
const (
	ferkelMinSpieler  = 2
	ferkelMaxSpieler  = 6
	ferkelStartGesamt = 50
)

type FerkelMulde struct {
	ID       int    `json:"id"`
	Zahl     int    `json:"zahl"`
	Farbe    string `json:"farbe"`
	Besitzer int    `json:"besitzer"`
}

type FerkelSpieler struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Farbe    int    `json:"farbe"`
	Stall    int    `json:"stall"`
	Draussen int    `json:"draussen"`
	AufBrett int    `json:"aufBrett"`
	Bot      bool   `json:"bot,omitempty"`
	Stufe    string `json:"stufe,omitempty"`
}

type FerkelStartWurf struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Wurf int    `json:"wurf"`
}

type FerkelEffekt struct {
	Art     string `json:"art"`
	Spieler int    `json:"spieler"`
	Zahl    int    `json:"zahl"`
	Mulde   int    `json:"mulde"`
	Mulden  []int  `json:"mulden,omitempty"`
	Anzahl  int    `json:"anzahl"`
	Sieg    bool   `json:"sieg"`
}

type FerkelGame struct {
	ID               string            `json:"id"`
	HostID           string            `json:"hostId"`
	Status           string            `json:"status"` // invited, spiel, ende
	Runde            int               `json:"runde"`
	Zug              int               `json:"zug"`
	Spieler          []FerkelSpieler   `json:"spieler"`
	Mulden           []FerkelMulde     `json:"mulden"`
	Wurf             int               `json:"wurf"`
	WurfSeq          int               `json:"wurfSeq"`
	Letzte           string            `json:"letzte"`
	Verlauf          []string          `json:"verlauf"`
	Sieger           int               `json:"sieger"`
	SiegerID         string            `json:"siegerId,omitempty"`
	Note             string            `json:"note"`
	Effekt           *FerkelEffekt     `json:"effekt"`
	StartWuerfe      []FerkelStartWurf `json:"startWuerfe"`
	Starter          int               `json:"starter"`
	RundenProSpieler int               `json:"rundenProSpieler,omitempty"`
	BotFrist         time.Time         `json:"-"`
}

func ferkelMuldenVorlage() []FerkelMulde {
	return []FerkelMulde{
		{ID: 0, Zahl: 4, Farbe: "blau", Besitzer: -1},
		{ID: 1, Zahl: 4, Farbe: "blau", Besitzer: -1},
		{ID: 2, Zahl: 4, Farbe: "blau", Besitzer: -1},
		{ID: 3, Zahl: 4, Farbe: "blau", Besitzer: -1},
		{ID: 4, Zahl: 3, Farbe: "gelb", Besitzer: -1},
		{ID: 5, Zahl: 3, Farbe: "gelb", Besitzer: -1},
		{ID: 6, Zahl: 3, Farbe: "gelb", Besitzer: -1},
		{ID: 7, Zahl: 5, Farbe: "rot", Besitzer: -1},
		{ID: 8, Zahl: 5, Farbe: "rot", Besitzer: -1},
		{ID: 9, Zahl: 5, Farbe: "rot", Besitzer: -1},
		{ID: 10, Zahl: 5, Farbe: "rot", Besitzer: -1},
		{ID: 11, Zahl: 5, Farbe: "rot", Besitzer: -1},
		{ID: 12, Zahl: 1, Farbe: "weiss", Besitzer: -1},
		{ID: 13, Zahl: 2, Farbe: "gruen", Besitzer: -1},
		{ID: 14, Zahl: 2, Farbe: "gruen", Besitzer: -1},
	}
}

func ferkelStartAnzahl(n int) int {
	if n < ferkelMinSpieler || n > ferkelMaxSpieler {
		return 0
	}
	return ferkelStartGesamt / n
}

func ferkelNeuesSpiel(hostID, hostName, id string) *FerkelGame {
	return &FerkelGame{
		ID: id, HostID: hostID, Status: "invited", Runde: 1,
		Spieler: []FerkelSpieler{{ID: hostID, Name: hostName}}, Mulden: ferkelMuldenVorlage(),
		Verlauf: []string{}, Sieger: -1, StartWuerfe: []FerkelStartWurf{},
	}
}

func (g *FerkelGame) sitz(id string) int {
	for i := range g.Spieler {
		if g.Spieler[i].ID == id {
			return i
		}
	}
	return -1
}

func ferkelAugenzahl() int { return 1 + rand.Intn(6) }

func farbeName(farbe string) string {
	switch farbe {
	case "blau":
		return "blaue"
	case "gelb":
		return "gelbe"
	case "rot":
		return "rote"
	case "weiss":
		return "weiße"
	case "gruen":
		return "grüne"
	}
	return farbe + "e"
}

func (g *FerkelGame) zaehleAufBrett() {
	z := make([]int, len(g.Spieler))
	for _, m := range g.Mulden {
		if m.Besitzer >= 0 && m.Besitzer < len(z) {
			z[m.Besitzer]++
		}
	}
	for i := range g.Spieler {
		g.Spieler[i].AufBrett = z[i]
	}
}

func (g *FerkelGame) eintrag(text string) {
	g.Letzte = text
	g.Verlauf = append(g.Verlauf, text)
	if len(g.Verlauf) > 14 {
		g.Verlauf = g.Verlauf[len(g.Verlauf)-14:]
	}
}

// ferkelStartWurf ermittelt den Startspieler: Jeder würfelt einmal, die
// höchste Augenzahl beginnt; bei Gleichstand an der Spitze wird wiederholt.
func (g *FerkelGame) ferkelStartWurf(wuerfel func() int) int {
	if wuerfel == nil {
		wuerfel = ferkelAugenzahl
	}
	var letzte []int
	for versuch := 0; versuch < 64; versuch++ {
		letzte = make([]int, len(g.Spieler))
		max := 0
		for i := range g.Spieler {
			letzte[i] = wuerfel()
			if letzte[i] > max {
				max = letzte[i]
			}
		}
		beste := -1
		anzahl := 0
		for i, a := range letzte {
			if a == max {
				beste = i
				anzahl++
			}
		}
		if anzahl == 1 {
			g.Starter = beste
			g.setzeStartWuerfe(letzte)
			return g.Starter
		}
	}
	hoechste := 0
	for _, a := range letzte {
		if a > hoechste {
			hoechste = a
		}
	}
	for i, a := range letzte {
		if a == hoechste {
			g.Starter = i
			break
		}
	}
	g.setzeStartWuerfe(letzte)
	return g.Starter
}

func (g *FerkelGame) setzeStartWuerfe(werte []int) {
	g.StartWuerfe = make([]FerkelStartWurf, len(g.Spieler))
	for i, s := range g.Spieler {
		w := 0
		if i < len(werte) {
			w = werte[i]
		}
		g.StartWuerfe[i] = FerkelStartWurf{ID: s.ID, Name: s.Name, Wurf: w}
	}
}

// ferkelStarte verteilt die Schweinchen und öffnet die Runde.
func (g *FerkelGame) ferkelStarte(wuerfel func() int) {
	pro := ferkelStartAnzahl(len(g.Spieler))
	g.RundenProSpieler = pro
	g.Mulden = ferkelMuldenVorlage()
	for i := range g.Spieler {
		g.Spieler[i].Stall = pro
		g.Spieler[i].Draussen = 0
		g.Spieler[i].AufBrett = 0
	}
	g.Wurf = 0
	g.WurfSeq = 0
	g.Letzte = ""
	g.Verlauf = []string{}
	g.Sieger = -1
	g.SiegerID = ""
	g.Effekt = nil
	g.BotFrist = time.Time{}
	g.Status = "spiel"
	g.ferkelStartWurf(wuerfel)
	g.Zug = g.Starter
	starter := g.Spieler[g.Starter].Name
	teile := make([]string, 0, len(g.StartWuerfe))
	for _, w := range g.StartWuerfe {
		teile = append(teile, w.Name+" "+strconv.Itoa(w.Wurf))
	}
	g.Note = fmt.Sprintf("Jeder hat %d Schweinchen. Startwurf: %s. %s beginnt.", pro, strings.Join(teile, ", "), starter)
	g.eintrag(g.Note)
	g.zaehleAufBrett()
}

// ferkelWurfMit rechnet einen Zug mit vorgegebener Augenzahl (Tests und
// Server-Logik). muldeWahl < 0 wählt zufällig eine freie Mulde.
func (g *FerkelGame) ferkelWurfMit(sitz, augen, muldeWahl int, wuerfel func(int) int) string {
	if g.Status != "spiel" {
		return "Gerade läuft keine Runde."
	}
	if sitz != g.Zug {
		return "Du bist nicht an der Reihe."
	}
	if augen < 1 || augen > 6 {
		return "Ungültige Augenzahl."
	}
	sp := &g.Spieler[sitz]
	if sp.Stall <= 0 {
		return "Dieser Spieler hat keine Schweinchen mehr im Stall."
	}
	var effekt FerkelEffekt
	var text string
	if augen == 6 {
		sp.Stall--
		sp.Draussen++
		effekt = FerkelEffekt{Art: "loch", Spieler: sitz, Anzahl: 1}
		text = sp.Name + " würfelt eine 6 – ein Schweinchen fällt durch das Loch."
	} else {
		var gruppe []int
		var frei []int
		for i, m := range g.Mulden {
			if m.Zahl != augen {
				continue
			}
			gruppe = append(gruppe, i)
			if m.Besitzer < 0 {
				frei = append(frei, i)
			}
		}
		if len(frei) == 0 {
			ids := make([]int, 0, len(gruppe))
			anzahl := 0
			for _, i := range gruppe {
				ids = append(ids, g.Mulden[i].ID)
				if g.Mulden[i].Besitzer >= 0 {
					anzahl++
					g.Mulden[i].Besitzer = -1
				}
			}
			sp.Stall += anzahl
			effekt = FerkelEffekt{Art: "sammeln", Spieler: sitz, Zahl: augen, Mulden: ids, Anzahl: anzahl}
			text = fmt.Sprintf("%s würfelt %d – alle %der-Mulden sind voll, %d Schweinchen wandern in den Stall.",
				sp.Name, augen, augen, anzahl)
		} else {
			ziel := frei[0]
			if muldeWahl >= 0 {
				gefunden := false
				for _, i := range frei {
					if g.Mulden[i].ID == muldeWahl {
						ziel = i
						gefunden = true
						break
					}
				}
				if !gefunden {
					if wuerfel == nil {
						ziel = frei[rand.Intn(len(frei))]
					} else {
						ziel = frei[wuerfel(len(frei))]
					}
				}
			} else if wuerfel == nil {
				ziel = frei[rand.Intn(len(frei))]
			} else {
				ziel = frei[wuerfel(len(frei))]
			}
			m := &g.Mulden[ziel]
			m.Besitzer = sitz
			sp.Stall--
			effekt = FerkelEffekt{Art: "setzen", Spieler: sitz, Zahl: augen, Mulde: m.ID, Anzahl: 1}
			text = fmt.Sprintf("%s würfelt %d und setzt ein Schweinchen in die %s Mulde.", sp.Name, augen, farbeName(m.Farbe))
		}
	}
	g.Wurf = augen
	g.WurfSeq++
	if sp.Stall == 0 {
		effekt.Sieg = true
		g.Status = "ende"
		g.Sieger = sitz
		g.SiegerID = sp.ID
		g.Note = sp.Name + " hat keine Schweinchen mehr im Stall und gewinnt!"
		g.eintrag(text)
		g.eintrag(g.Note)
	} else {
		effekt.Sieg = false
		g.eintrag(text)
		g.Zug = (sitz + 1) % len(g.Spieler)
	}
	g.Effekt = &effekt
	g.zaehleAufBrett()
	return ""
}

func ferkelAnzeige(g *FerkelGame) *FerkelGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Spieler = append([]FerkelSpieler{}, g.Spieler...)
	c.Mulden = append([]FerkelMulde{}, g.Mulden...)
	c.Verlauf = append([]string{}, g.Verlauf...)
	c.StartWuerfe = append([]FerkelStartWurf{}, g.StartWuerfe...)
	if g.Effekt != nil {
		e := *g.Effekt
		if g.Effekt.Mulden != nil {
			e.Mulden = append([]int{}, g.Effekt.Mulden...)
		}
		c.Effekt = &e
	}
	return &c
}

func ferkelHandler(w http.ResponseWriter, r *http.Request) {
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
		game := ferkelAnzeige(room.Ferkel)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID    string `json:"id"`
		Stufe string `json:"stufe"`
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
	amTisch := func(status, fehlt, nichtDabei string) (*FerkelGame, int, string, int) {
		g := room.Ferkel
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
		if room.Ferkel != nil {
			slot := room.Ferkel.Status
			if slot == "spiel" {
				slot = "active"
			}
			if !room.gameSlotFree(slot, ferkelIDs(room.Ferkel)...) {
				fail("In diesem Spielraum läuft bereits eine Runde Ferkelspiel.", http.StatusConflict)
				return
			}
		}
		room.Ferkel = ferkelNeuesSpiel(input.ID, player.Name, randomCode())
		room.Ferkel.Note = player.Name + " eröffnet eine Runde Ferkelspiel."
	case "join":
		g := room.Ferkel
		if g == nil || g.Status != "invited" {
			fail("Es gibt keine offene Runde.", http.StatusConflict)
			return
		}
		if g.sitz(input.ID) >= 0 {
			fail("Du sitzt schon am Tisch.", http.StatusConflict)
			return
		}
		if len(g.Spieler) >= ferkelMaxSpieler {
			fail("Der Tisch ist voll (höchstens "+strconv.Itoa(ferkelMaxSpieler)+" Spieler).", http.StatusConflict)
			return
		}
		g.Spieler = append(g.Spieler, FerkelSpieler{ID: input.ID, Name: player.Name, Farbe: len(g.Spieler)})
		room.Ferkel.Note = player.Name + " setzt sich an den Tisch."
	case "start":
		g, _, problem, status := amTisch("invited", "Es gibt keine offene Runde.", "Du sitzt nicht an diesem Tisch.")
		if problem != "" {
			fail(problem, status)
			return
		}
		if len(g.Spieler) < ferkelMinSpieler {
			fail("Ferkelspiel braucht mindestens zwei Spieler.", http.StatusConflict)
			return
		}
		if len(g.Spieler) > ferkelMaxSpieler {
			fail("Ferkelspiel spielt mit höchstens sechs Spielern.", http.StatusConflict)
			return
		}
		g.Runde = 1
		g.ferkelStarte(nil)
	case "wurf":
		g, sitz, problem, status := amTisch("spiel", "Gerade läuft keine Runde.", "Du spielst nicht mit.")
		if problem != "" {
			fail(problem, status)
			return
		}
		if text := ferkelWuerfeln(g, sitz); text != "" {
			fail(text, http.StatusConflict)
			return
		}
	case "naechste":
		g, _, problem, status := amTisch("ende", "Es läuft keine beendete Runde.", "Du spielst nicht mit.")
		if problem != "" {
			fail(problem, status)
			return
		}
		g.Runde++
		g.ferkelStarte(nil)
	case "reset":
		if room.Ferkel != nil && room.Ferkel.HostID != input.ID {
			fail("Nur der Gastgeber kann die Runde schließen.", http.StatusForbidden)
			return
		}
		room.Ferkel = nil
	default:
		fail("Unbekannte Aktion.", http.StatusBadRequest)
		return
	}
	room.LastActive = time.Now()
	game := ferkelAnzeige(room.Ferkel)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": game})
}

// ferkelWuerfeln fuehrt den Wurf eines Spielers aus. Der Wurf wird serverseitig
// gewürfelt; die freie Mulde wählt der Server gleichverteilt.
func ferkelWuerfeln(g *FerkelGame, sitz int) string {
	if g == nil || g.Status != "spiel" {
		return "Gerade läuft keine Runde."
	}
	if sitz != g.Zug {
		return "Du bist nicht an der Reihe."
	}
	return g.ferkelWurfMit(sitz, ferkelAugenzahl(), -1, rand.Intn)
}

func ferkelIDs(g *FerkelGame) []string {
	ids := make([]string, 0, len(g.Spieler))
	for _, s := range g.Spieler {
		ids = append(ids, s.ID)
	}
	return ids
}

// ferkelRemoveSeat nimmt einen Spieler aus der Partie (Raum verlassen).
// Seine Schweinchen auf dem Brett werden frei; mit weniger als zwei
// verbleibenden Spielern endet die Partie.
func ferkelRemoveSeat(g *FerkelGame, id, name string) (bool, bool, int) {
	sitz := g.sitz(id)
	if sitz < 0 {
		return false, false, len(g.Spieler)
	}
	for i := range g.Mulden {
		if g.Mulden[i].Besitzer == sitz {
			g.Mulden[i].Besitzer = -1
		} else if g.Mulden[i].Besitzer > sitz {
			g.Mulden[i].Besitzer--
		}
	}
	g.Spieler = append(g.Spieler[:sitz], g.Spieler[sitz+1:]...)
	if len(g.Spieler) < ferkelMinSpieler {
		return true, true, len(g.Spieler)
	}
	if g.HostID == id {
		g.HostID = g.Spieler[0].ID
	}
	if g.Zug > sitz {
		g.Zug--
	} else if g.Zug == sitz && g.Zug >= len(g.Spieler) {
		g.Zug = 0
	}
	if g.Sieger == sitz {
		g.Sieger = -1
		g.SiegerID = ""
	} else if g.Sieger > sitz {
		g.Sieger--
	}
	if g.Status == "spiel" && g.Spieler[g.Zug].Stall == 0 {
		g.Zug = (g.Zug + 1) % len(g.Spieler)
	}
	g.zaehleAufBrett()
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Spieler)) + " Spielern weiter."
	g.eintrag(g.Note)
	return true, false, len(g.Spieler)
}

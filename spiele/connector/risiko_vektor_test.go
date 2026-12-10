package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

type rskKampf struct {
	Titel               string `json:"titel"`
	Angriff             []int  `json:"angriff"`
	Verteidigung        []int  `json:"verteidigung"`
	AngriffVerlust      int    `json:"angriffVerlust"`
	VerteidigungVerlust int    `json:"verteidigungVerlust"`
}

type rskVerstaerkung struct {
	Titel      string   `json:"titel"`
	Land       int      `json:"land"`
	Bonus      int      `json:"bonus"`
	Kontinente []string `json:"kontinente"`
	Basis      int      `json:"basis"`
	Gesamt     int      `json:"gesamt"`
}

type rskSatzWert struct {
	Index int `json:"index"`
	Wert  int `json:"wert"`
}

type rskSatz struct {
	Titel   string   `json:"titel"`
	Symbole []string `json:"symbole"`
	Satz    bool     `json:"satz"`
}

type rskSchnell struct {
	Titel   string `json:"titel"`
	Spieler int    `json:"spieler"`
	Land    int    `json:"land"`
	Ziel    int    `json:"ziel"`
	Sieg    bool   `json:"sieg"`
}

type rskSieg struct {
	Titel string `json:"titel"`
	Fall  string `json:"fall"`
	Modus string `json:"modus"`
	Sieg  bool   `json:"sieg"`
}

type rskMissionFall struct {
	Titel    string `json:"titel"`
	Fall     string `json:"fall"`
	Erfuellt bool   `json:"erfuellt"`
}

type rskHauptstadt struct {
	Titel        string                            `json:"titel"`
	Fall         string                            `json:"fall"`
	Hauptstaedte []string                          `json:"hauptstaedte"`
	Gebiete      map[string]struct{ Besitzer int } `json:"gebiete"`
	K            int                               `json:"k"`
	Alle         bool                              `json:"alle"`
}

type rskVektor struct {
	Kaempfe      []rskKampf        `json:"kaempfe"`
	Verstaerkung []rskVerstaerkung `json:"verstaerkung"`
	SatzWerte    []rskSatzWert     `json:"satzWerte"`
	Saetze       []rskSatz         `json:"saetze"`
	Schnell      []rskSchnell      `json:"schnell"`
	Siege        []rskSieg         `json:"siege"`
	Missionen    []rskMissionFall  `json:"missionen"`
	Hauptstaedte []rskHauptstadt   `json:"hauptstaedte"`
}

func rskVektorLesen(t *testing.T) rskVektor {
	t.Helper()
	pfad := filepath.Join("..", "brettspiele", "risiko", "risiko-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v rskVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor unlesbar: %v", err)
	}
	if len(v.Kaempfe) == 0 || len(v.Verstaerkung) == 0 || len(v.SatzWerte) == 0 || len(v.Saetze) == 0 || len(v.Schnell) == 0 {
		t.Fatal("Vektor ist leer")
	}
	if len(v.Siege) == 0 || len(v.Missionen) == 0 || len(v.Hauptstaedte) == 0 {
		t.Fatal("Vektor ohne Sieg-, Missions- oder Hauptstadtfälle")
	}
	return v
}

/*
rskSpiel baut eine Partie mit allen 47 Gebieten; die ersten `land` Gebiete

	gehören Spieler 0, der Rest Spieler 1.
*/
func rskSpiel(spieler, land int) *RisikoSpiel {
	g := &RisikoSpiel{Modus: "schnell", Gebiete: map[string]*RisikoGebiet{}}
	for i := 0; i < spieler; i++ {
		g.Spieler = append(g.Spieler, RisikoSpieler{Name: fmt.Sprintf("S%d", i)})
	}
	for i, def := range risikoGebiete {
		besitzer := 1
		if i < land {
			besitzer = 0
		}
		g.Gebiete[def.ID] = &RisikoGebiet{Besitzer: besitzer, Armeen: 1}
	}
	return g
}

func rskFrei(g *RisikoSpiel, kont string) int {
	frei := 0
	for _, def := range risikoGebiete {
		if def.Kont == kont && g.Gebiete[def.ID].Besitzer < 0 {
			frei++
		}
	}
	return frei
}

func TestRisikoVektorStimmt(t *testing.T) {
	v := rskVektorLesen(t)

	for _, k := range v.Kaempfe {
		verlustA, verlustV := risikoVergleiche(k.Angriff, k.Verteidigung)
		if verlustA != k.AngriffVerlust || verlustV != k.VerteidigungVerlust {
			t.Errorf("%s: %d/%d verloren, erwartet %d/%d", k.Titel, verlustA, verlustV, k.AngriffVerlust, k.VerteidigungVerlust)
		}
	}

	for _, s := range v.SatzWerte {
		g := &RisikoSpiel{KartenSatz: s.Index}
		if got := risikoSatzWert(g); got != s.Wert {
			t.Errorf("Satzwert %d: %d, erwartet %d", s.Index, got, s.Wert)
		}
	}

	for _, s := range v.Saetze {
		var karten []RisikoKarte
		for _, sym := range s.Symbole {
			karten = append(karten, RisikoKarte{Sym: sym})
		}
		if got := risikoIstSatz(karten); got != s.Satz {
			t.Errorf("%s: %v, erwartet %v", s.Titel, got, s.Satz)
		}
	}

	for _, s := range v.Schnell {
		g := rskSpiel(s.Spieler, s.Land)
		gewonnen := risikoSiegGrund(g, 0) != ""
		if gewonnen != s.Sieg {
			t.Errorf("%s: Sieg %v, erwartet %v", s.Titel, gewonnen, s.Sieg)
		}
	}

	for _, vv := range v.Verstaerkung {
		g := &RisikoSpiel{Gebiete: map[string]*RisikoGebiet{}}
		for _, def := range risikoGebiete {
			g.Gebiete[def.ID] = &RisikoGebiet{Besitzer: -1, Armeen: 1}
		}
		voll := map[string]bool{}
		for _, kont := range vv.Kontinente {
			voll[kont] = true
		}
		need := vv.Land
		for _, def := range risikoGebiete {
			if voll[def.Kont] && g.Gebiete[def.ID].Besitzer < 0 {
				g.Gebiete[def.ID].Besitzer = 0
				need--
			}
		}
		for _, def := range risikoGebiete {
			if need == 0 {
				break
			}
			if voll[def.Kont] || g.Gebiete[def.ID].Besitzer == 0 || rskFrei(g, def.Kont) <= 1 {
				continue
			}
			g.Gebiete[def.ID].Besitzer = 0
			need--
		}
		if need != 0 {
			t.Fatalf("%s: %d Gebiete ließen sich nicht ohne vollen Kontinent verteilen", vv.Titel, need)
		}
		if got := risikoVerstaerkung(g, 0); got != vv.Gesamt {
			t.Errorf("%s: %d Armeen, erwartet %d", vv.Titel, got, vv.Gesamt)
		}
	}
}

/* rskBasis baut eine Partie mit allen 47 Gebieten, noch ohne Besitzer. */
func rskBasis(spieler int, teams []int) *RisikoSpiel {
	g := &RisikoSpiel{Gebiete: map[string]*RisikoGebiet{}}
	for i := 0; i < spieler; i++ {
		team := 0
		if teams != nil {
			team = teams[i]
		}
		g.Spieler = append(g.Spieler, RisikoSpieler{Name: fmt.Sprintf("S%d", i), Team: team})
	}
	g.Teams = teams
	for _, def := range risikoGebiete {
		g.Gebiete[def.ID] = &RisikoGebiet{Besitzer: -1, Armeen: 1}
	}
	return g
}

func rskGebe(g *RisikoSpiel, k, anzahl int) {
	for _, def := range risikoGebiete {
		if anzahl == 0 {
			return
		}
		if g.Gebiete[def.ID].Besitzer < 0 {
			g.Gebiete[def.ID].Besitzer = k
			anzahl--
		}
	}
}

func rskGebeRest(g *RisikoSpiel, k int) {
	for _, def := range risikoGebiete {
		if g.Gebiete[def.ID].Besitzer < 0 {
			g.Gebiete[def.ID].Besitzer = k
		}
	}
}

func rskGebeKontinent(g *RisikoSpiel, k int, kont string) {
	for _, def := range risikoGebiete {
		if def.Kont == kont {
			g.Gebiete[def.ID].Besitzer = k
		}
	}
}

func rskSiegSpiel(t *testing.T, fall string) *RisikoSpiel {
	t.Helper()
	var g *RisikoSpiel
	switch fall {
	case "welt46", "weltVoll", "schnell30", "schnell29":
		g = rskBasis(2, nil)
		land := map[string]int{"welt46": 46, "weltVoll": 47, "schnell30": 30, "schnell29": 29}[fall]
		rskGebe(g, 0, land)
		rskGebeRest(g, 1)
	case "schnell26":
		g = rskBasis(4, nil)
		rskGebe(g, 0, 26)
		rskGebeRest(g, 1)
	case "kontinent3", "kontinent2":
		g = rskBasis(2, nil)
		ks := []string{"ozeanien", "sued"}
		if fall == "kontinent3" {
			ks = append(ks, "nord")
		}
		for _, kont := range ks {
			rskGebeKontinent(g, 0, kont)
		}
		rskGebeRest(g, 1)
	case "missionJa", "missionNein":
		g = rskBasis(2, nil)
		rskGebe(g, 0, 26)
		rskGebeRest(g, 1)
		anzahl := 26
		if fall == "missionNein" {
			anzahl = 27
		}
		g.Missionen = []RisikoMission{{Art: "gebiete", Anzahl: anzahl}, {Art: "gebiete", Anzahl: 47}}
	case "hauptstadtJa", "hauptstadtNein":
		g = rskBasis(2, nil)
		rskGebe(g, 0, 20)
		rskGebeRest(g, 1)
		g.Hauptstaedte = []string{"alaska", "nwterr", "neuseeland"}
		if fall == "hauptstadtJa" {
			g.Gebiete["neuseeland"].Besitzer = 0
			rskGebe(g, 1, 1)
		}
		g.Missionen = []RisikoMission{{}, {}}
	case "teamWelt", "teamWeg":
		g = rskBasis(4, []int{0, 0, 1, 1})
		rskGebe(g, 0, 30)
		rskGebe(g, 1, 17)
		if fall == "teamWeg" {
			g.Spieler[2].Ausgeschieden = true
			g.Spieler[3].Ausgeschieden = true
		}
	case "teamNein":
		g = rskBasis(4, []int{0, 0, 1, 1})
		rskGebe(g, 0, 20)
		rskGebe(g, 1, 10)
		rskGebe(g, 2, 7)
		rskGebeRest(g, 3)
	default:
		t.Fatalf("unbekannter Fall %q", fall)
	}
	return g
}

func rskMissionSpiel(t *testing.T, fall string) *RisikoSpiel {
	t.Helper()
	var g *RisikoSpiel
	var m RisikoMission
	switch fall {
	case "zerstoerenJa":
		g = rskBasis(3, nil)
		rskGebe(g, 0, 27)
		rskGebe(g, 2, 20)
		g.Spieler[1].Ausgeschieden = true
		m = RisikoMission{Art: "zerstoeren", Spieler: 1}
	case "zerstoerenNein":
		g = rskBasis(3, nil)
		rskGebe(g, 0, 27)
		rskGebe(g, 1, 10)
		rskGebeRest(g, 2)
		m = RisikoMission{Art: "zerstoeren", Spieler: 1}
	case "kontinenteJa", "kontinenteNein":
		g = rskBasis(2, nil)
		rskGebeKontinent(g, 0, "ozeanien")
		rskGebeKontinent(g, 0, "sued")
		rskGebeRest(g, 1)
		m = RisikoMission{Art: "kontinente", Kont: []string{"ozeanien", "sued"}}
		if fall == "kontinenteNein" {
			m.Kont = []string{"ozeanien", "nord"}
		}
	case "gebieteJa", "gebieteNein":
		g = rskBasis(2, nil)
		land := 26
		if fall == "gebieteNein" {
			land = 25
		}
		rskGebe(g, 0, land)
		rskGebeRest(g, 1)
		m = RisikoMission{Art: "gebiete", Anzahl: 26}
	default:
		t.Fatalf("unbekannter Missionsfall %q", fall)
	}
	g.Modus = "mission"
	g.Missionen = []RisikoMission{m, {Art: "gebiete", Anzahl: 47}}
	return g
}

func TestRisikoSiegVektorStimmt(t *testing.T) {
	v := rskVektorLesen(t)

	for _, s := range v.Siege {
		g := rskSiegSpiel(t, s.Fall)
		g.Modus = s.Modus
		gewonnen := risikoSiegGrund(g, 0) != ""
		if gewonnen != s.Sieg {
			t.Errorf("%s: Sieg %v, erwartet %v", s.Titel, gewonnen, s.Sieg)
		}
	}

	for _, m := range v.Missionen {
		g := rskMissionSpiel(t, m.Fall)
		if got := risikoSiegGrund(g, 0) != ""; got != m.Erfuellt {
			t.Errorf("%s: %v, erwartet %v", m.Titel, got, m.Erfuellt)
		}
	}

	for _, h := range v.Hauptstaedte {
		g := rskBasis(2, nil)
		rskGebe(g, 0, 20)
		rskGebeRest(g, 1)
		g.Modus = "hauptstadt"
		g.Hauptstaedte = h.Hauptstaedte
		for id, feld := range h.Gebiete {
			g.Gebiete[id].Besitzer = feld.Besitzer
		}
		gewonnen := risikoSiegGrund(g, h.K) != ""
		if gewonnen != h.Alle {
			t.Errorf("%s: %v, erwartet %v", h.Titel, gewonnen, h.Alle)
		}
	}
}

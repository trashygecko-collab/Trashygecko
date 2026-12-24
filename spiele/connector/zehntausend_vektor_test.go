package main

/* Prüfvektor für 10.000 (spiele/wuerfelspiele/zehntausend/zehntausend-vektor.json).

   Die Wertung rechnet die Spielseite (zehntausend-regeln.js); das prüft
   arbeit/zehntausend_regeln_pruefen.js. Der Server prüft Ziel, Einstieg,
   Höchstwert, Auswahl und den Zusammenhang der drei Zahlen – genau diese
   Teile prüft dieser Test gegen denselben Vektor. */

import (
	"encoding/json"
	"os"
	"testing"
)

type ztVektorVorher struct {
	Gesichert     []bool `json:"gesichert"`
	WurfGesichert []bool `json:"wurfGesichert"`
	WurfPunkte    int    `json:"wurfPunkte"`
	ZugPunkte     int    `json:"zugPunkte"`
}

type ztVektorErwartet struct {
	Gesichert     []bool `json:"gesichert"`
	WurfGesichert []bool `json:"wurfGesichert"`
	Punkte        int    `json:"punkte"`
	Dazu          int    `json:"dazu"`
	WurfPunkte    int    `json:"wurfPunkte"`
	ZugPunkte     int    `json:"zugPunkte"`
	Alle          bool   `json:"alle"`
}

type ztVektorFall struct {
	Name      string           `json:"name"`
	Wurf      []int            `json:"wurf"`
	Auswahl   []bool           `json:"auswahl"`
	Vorher    ztVektorVorher   `json:"vorher"`
	HatPunkte bool             `json:"hatPunkte"`
	Erwartet  ztVektorErwartet `json:"erwartet"`
}

type ztVektorAbweisung struct {
	Name      string `json:"name"`
	Punkte    int    `json:"punkte"`
	Dazu      int    `json:"dazu"`
	ZugPunkte int    `json:"zugPunkte"`
	Auswahl   []bool `json:"auswahl"`
}

type ztVektor struct {
	Ziel        int                 `json:"ziel"`
	Einstieg    int                 `json:"einstieg"`
	Hoechstwert int                 `json:"hoechstwert"`
	Faelle      []ztVektorFall      `json:"faelle"`
	Abweisungen []ztVektorAbweisung `json:"abweisungen"`
}

// ztVektorSpiel baut den Stand vor einem Zug aus dem Vektor.
func ztVektorSpiel(wurf []int, v ztVektorVorher) *ZehnTausendGame {
	return &ZehnTausendGame{
		Wuerfel:       append([]int(nil), wurf...),
		Gesichert:     append([]bool(nil), v.Gesichert...),
		WurfGesichert: append([]bool(nil), v.WurfGesichert...),
		WurfPunkte:    v.WurfPunkte,
		ZugPunkte:     v.ZugPunkte,
	}
}

func TestZehnTausendVektorStimmt(t *testing.T) {
	roh, err := os.ReadFile("../wuerfelspiele/zehntausend/zehntausend-vektor.json")
	if err != nil {
		t.Fatalf("Vektor nicht lesbar: %v", err)
	}
	var v ztVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor nicht lesbar: %v", err)
	}
	if len(v.Faelle) == 0 || len(v.Abweisungen) == 0 {
		t.Fatalf("Vektor ist leer")
	}

	if v.Ziel != ztZiel || v.Einstieg != ztEinstieg || v.Hoechstwert != ztHoechstwert {
		t.Errorf("Grenzen: Server %d/%d/%d, Vektor %d/%d/%d",
			ztZiel, ztEinstieg, ztHoechstwert, v.Ziel, v.Einstieg, v.Hoechstwert)
	}

	for _, fall := range v.Faelle {
		if got := ztHatPunkte(fall.Wurf); got != fall.HatPunkte {
			t.Errorf("%s: hatPunkte %v statt %v", fall.Name, got, fall.HatPunkte)
		}
		g := ztVektorSpiel(fall.Wurf, fall.Vorher)
		e := fall.Erwartet
		dazu, alle, err := ztSichere(g, fall.Auswahl, e.Punkte, e.Dazu, e.ZugPunkte)
		if err != nil {
			t.Errorf("%s: abgelehnt: %v", fall.Name, err)
			continue
		}
		if dazu != e.Dazu || alle != e.Alle {
			t.Errorf("%s: dazu/alle %d/%v statt %d/%v", fall.Name, dazu, alle, e.Dazu, e.Alle)
		}
		if !gleichBool(g.Gesichert, e.Gesichert) {
			t.Errorf("%s: gesichert %v statt %v", fall.Name, g.Gesichert, e.Gesichert)
		}
		if !gleichBool(g.WurfGesichert, e.WurfGesichert) {
			t.Errorf("%s: wurfGesichert %v statt %v", fall.Name, g.WurfGesichert, e.WurfGesichert)
		}
		if g.WurfPunkte != e.WurfPunkte || g.ZugPunkte != e.ZugPunkte {
			t.Errorf("%s: Punkte %d/%d statt %d/%d", fall.Name, g.WurfPunkte, g.ZugPunkte, e.WurfPunkte, e.ZugPunkte)
		}
	}

	for _, a := range v.Abweisungen {
		g := ztVektorSpiel(v.Faelle[0].Wurf, v.Faelle[0].Vorher)
		if _, _, err := ztSichere(g, a.Auswahl, a.Punkte, a.Dazu, a.ZugPunkte); err == nil {
			t.Errorf("%s: angenommen, erwartet Ablehnung", a.Name)
		}
	}
}

func gleichBool(a, b []bool) bool {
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

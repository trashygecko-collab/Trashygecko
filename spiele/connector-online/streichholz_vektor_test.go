package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

type streichholzErlaubnis struct {
	Anzahl int  `json:"anzahl"`
	Rest   int  `json:"rest"`
	Ok     bool `json:"ok"`
}

type streichholzVektorZug struct {
	Titel     string `json:"titel"`
	Rest      int    `json:"rest"`
	Anzahl    int    `json:"anzahl"`
	Farbe     string `json:"farbe"`
	RestNeu   int    `json:"restNeu"`
	Naechste  string `json:"naechste"`
	Beendet   bool   `json:"beendet"`
	Sieger    string `json:"sieger"`
	Verlierer string `json:"verlierer"`
}

type streichholzVektorReihe struct {
	Titel     string `json:"titel"`
	Start     string `json:"start"`
	Zuege     []int  `json:"zuege"`
	Rest      int    `json:"rest"`
	Beendet   bool   `json:"beendet"`
	Verlierer string `json:"verlierer"`
}

type streichholzVektor struct {
	Total   int                      `json:"total"`
	Erlaubt []streichholzErlaubnis   `json:"erlaubt"`
	Zuege   []streichholzVektorZug   `json:"zuege"`
	Reihen  []streichholzVektorReihe `json:"reihen"`
}

func streichholzVektorLesen(t *testing.T) streichholzVektor {
	t.Helper()
	pfad := filepath.Join("..", "brettspiele", "streichholzspiel", "streichholz-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor nicht lesbar: %v", err)
	}
	var v streichholzVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor nicht lesbar: %v", err)
	}
	return v
}

// streichholzVektorSpiel baut eine aktive Partie mit festem Rest und Zugrecht.
func streichholzVektorSpiel(rest int, farbe string) *StreichholzGame {
	g := streichholzNewGame("rot", "Rot", "blau", "Blau", "vektor")
	g.Status = "active"
	g.Remaining = rest
	g.Current = farbe
	return g
}

func TestStreichholzVektorStimmt(t *testing.T) {
	v := streichholzVektorLesen(t)
	if v.Total != streichholzTotal {
		t.Fatalf("Hölzer: Server %d, Vektor %d", streichholzTotal, v.Total)
	}
	if len(v.Erlaubt) == 0 || len(v.Zuege) == 0 || len(v.Reihen) == 0 {
		t.Fatalf("Vektor ist leer")
	}

	for _, e := range v.Erlaubt {
		g := streichholzVektorSpiel(e.Rest, "red")
		code, _ := streichholzNehmen(g, "red", e.Anzahl)
		if (code == 0) != e.Ok {
			t.Errorf("%d Hölzer bei %d: Server %v, Vektor %v", e.Anzahl, e.Rest, code == 0, e.Ok)
		}
	}

	for _, z := range v.Zuege {
		g := streichholzVektorSpiel(z.Rest, z.Farbe)
		if code, text := streichholzNehmen(g, z.Farbe, z.Anzahl); code != 0 {
			t.Errorf("%s: abgelehnt (%d) %s", z.Titel, code, text)
			continue
		}
		if g.Remaining != z.RestNeu {
			t.Errorf("%s: Rest %d statt %d", z.Titel, g.Remaining, z.RestNeu)
		}
		if g.Current != z.Naechste {
			t.Errorf("%s: dran %q statt %q", z.Titel, g.Current, z.Naechste)
		}
		if (g.Status == "finished") != z.Beendet {
			t.Errorf("%s: Ende %v statt %v", z.Titel, g.Status == "finished", z.Beendet)
		}
		if g.Winner != z.Sieger || g.Loser != z.Verlierer {
			t.Errorf("%s: Sieger %q/%q, Verlierer %q/%q", z.Titel, g.Winner, z.Sieger, g.Loser, z.Verlierer)
		}
	}

	for _, r := range v.Reihen {
		g := streichholzVektorSpiel(v.Total, r.Start)
		farbe := r.Start
		ok := true
		for _, n := range r.Zuege {
			if code, text := streichholzNehmen(g, farbe, n); code != 0 {
				t.Errorf("%s: Zug %d abgelehnt (%d) %s", r.Titel, n, code, text)
				ok = false
				break
			}
			farbe = g.Current
		}
		if !ok {
			continue
		}
		if g.Remaining != r.Rest {
			t.Errorf("%s: Rest %d statt %d", r.Titel, g.Remaining, r.Rest)
		}
		if (g.Status == "finished") != r.Beendet {
			t.Errorf("%s: Ende %v statt %v", r.Titel, g.Status == "finished", r.Beendet)
		}
		if g.Loser != r.Verlierer {
			t.Errorf("%s: Verlierer %q statt %q", r.Titel, g.Loser, r.Verlierer)
		}
	}
}

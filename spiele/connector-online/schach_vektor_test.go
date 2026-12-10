package main

// Prüft die Schach-Regeln des Servers gegen spiele/brettspiele/schach/schach-vektor.json.
// Der Vektor entsteht aus dem Regelmodul der Seite (schach-regeln.js), damit
// Server und Anzeige dieselben Regeln haben.

import (
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

type schachVZustand struct {
	Brett    []string `json:"brett"`
	Zug      string   `json:"zug"`
	Rochade  string   `json:"rochade"`
	Ep       string   `json:"ep"`
	Fullmove int      `json:"fullmove"`
}

type schachVErwartet struct {
	Nach       string `json:"nach"`
	Umwandlung bool   `json:"umwandlung"`
	Rochade    string `json:"rochade"`
	Enpassant  bool   `json:"enpassant"`
}

type schachVZug struct {
	Titel    string            `json:"titel"`
	Stellung schachVZustand    `json:"stellung"`
	Von      string            `json:"von"`
	Erwartet []schachVErwartet `json:"erwartet"`
}

type schachVZiehen struct {
	Titel       string         `json:"titel"`
	Stellung    schachVZustand `json:"stellung"`
	Von         string         `json:"von"`
	Nach        string         `json:"nach"`
	Umwandlung  bool           `json:"umwandlung"`
	RochadeFlag string         `json:"rochadeFlag"`
	Enpassant   bool           `json:"enpassant"`
	Erwartet    schachVZustand `json:"erwartet"`
}

type schachVSchach struct {
	Titel    string         `json:"titel"`
	Stellung schachVZustand `json:"stellung"`
	Farbe    string         `json:"farbe"`
	ImSchach bool           `json:"imSchach"`
}

type schachVAlle struct {
	Titel    string         `json:"titel"`
	Stellung schachVZustand `json:"stellung"`
	Farbe    string         `json:"farbe"`
	Anzahl   int            `json:"anzahl"`
}

type schachVNamen struct {
	Titel string `json:"titel"`
	R     int    `json:"r"`
	C     int    `json:"c"`
	Name  string `json:"name"`
}

type schachVektor struct {
	Start      schachVZustand  `json:"start"`
	Kandidaten []schachVZug    `json:"kandidaten"`
	Zuege      []schachVZug    `json:"zuege"`
	Ziehen     []schachVZiehen `json:"ziehen"`
	Schach     []schachVSchach `json:"schach"`
	Alle       []schachVAlle   `json:"alle"`
	Namen      []schachVNamen  `json:"namen"`
}

func schachVektorLesen(t *testing.T) schachVektor {
	t.Helper()
	pfad := filepath.Join("..", "brettspiele", "schach", "schach-vektor.json")
	roh, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatalf("Vektor lesen: %v", err)
	}
	var v schachVektor
	if err := json.Unmarshal(roh, &v); err != nil {
		t.Fatalf("Vektor unlesbar: %v", err)
	}
	if len(v.Kandidaten) == 0 || len(v.Ziehen) == 0 || len(v.Alle) == 0 {
		t.Fatal("Vektor ist leer")
	}
	return v
}

func schachVFeld(t *testing.T, k string) chessPos {
	t.Helper()
	if len(k) != 2 {
		t.Fatalf("Feld %q", k)
	}
	c := int(k[0] - 'a')
	r := 8 - int(k[1]-'0')
	if c < 0 || c > 7 || r < 0 || r > 7 {
		t.Fatalf("Feld %q", k)
	}
	return chessPos{R: r, C: c}
}

func schachVZustandBauen(t *testing.T, z schachVZustand) chessState {
	t.Helper()
	s := chessState{
		Turn:     z.Zug,
		Castling: map[string]bool{},
		Fullmove: z.Fullmove,
	}
	for i, key := range []string{"wK", "wQ", "bK", "bQ"} {
		s.Castling[key] = strings.Contains(z.Rochade, []string{"K", "Q", "k", "q"}[i])
	}
	for r := 0; r < 8 && r < len(z.Brett); r++ {
		if len(z.Brett[r]) != 8 {
			t.Fatalf("Reihe %d hat %q", r, z.Brett[r])
		}
		for c := 0; c < 8; c++ {
			ch := z.Brett[r][c]
			if ch == '.' {
				continue
			}
			color := "w"
			if ch >= 'a' && ch <= 'z' {
				color = "b"
			}
			s.Board[r][c] = &chessPiece{Color: color, Type: string([]byte{ch & 0x5f})}
		}
	}
	if z.Ep != "" {
		p := schachVFeld(t, z.Ep)
		s.EP = &p
	}
	return s
}

func schachVZustandText(s chessState) schachVZustand {
	out := schachVZustand{
		Brett:    make([]string, 8),
		Zug:      s.Turn,
		Fullmove: s.Fullmove,
	}
	for r := 0; r < 8; r++ {
		row := make([]byte, 8)
		for c := 0; c < 8; c++ {
			p := s.Board[r][c]
			if p == nil {
				row[c] = '.'
				continue
			}
			if p.Color == "w" {
				row[c] = p.Type[0]
			} else {
				row[c] = p.Type[0] + 32
			}
		}
		out.Brett[r] = string(row)
	}
	for i, key := range []string{"wK", "wQ", "bK", "bQ"} {
		if s.Castling[key] {
			out.Rochade += []string{"K", "Q", "k", "q"}[i]
		}
	}
	if s.EP != nil {
		out.Ep = chessSquareName(*s.EP)
	}
	return out
}

func schachVZuege(b []chessMove) []schachVErwartet {
	out := make([]schachVErwartet, 0, len(b))
	for _, m := range b {
		out = append(out, schachVErwartet{
			Nach:       chessSquareName(m.To),
			Umwandlung: m.Promotion,
			Rochade:    m.Castle,
			Enpassant:  m.EnPassant,
		})
	}
	slices.SortFunc(out, func(a, b schachVErwartet) int { return strings.Compare(a.Nach, b.Nach) })
	return out
}

func schachVGleichZuege(a, b []schachVErwartet) bool {
	return slices.Equal(a, b)
}

func TestSchachVektorStimmt(t *testing.T) {
	v := schachVektorLesen(t)

	if got := schachVZustandText(chessInitialState()); !schachVGleichZustand(got, v.Start) {
		t.Fatalf("Start: Go %+v, Vektor %+v", got, v.Start)
	}

	for _, fall := range v.Kandidaten {
		s := schachVZustandBauen(t, fall.Stellung)
		p := schachVFeld(t, fall.Von)
		got := schachVZuege(chessPseudoMoves(s, p.R, p.C))
		if !schachVGleichZuege(got, fall.Erwartet) {
			t.Fatalf("Kandidaten %s: Go %+v, Vektor %+v", fall.Titel, got, fall.Erwartet)
		}
	}

	for _, fall := range v.Zuege {
		s := schachVZustandBauen(t, fall.Stellung)
		p := schachVFeld(t, fall.Von)
		got := schachVZuege(chessLegalMovesAt(s, p.R, p.C))
		if !schachVGleichZuege(got, fall.Erwartet) {
			t.Fatalf("Züge %s: Go %+v, Vektor %+v", fall.Titel, got, fall.Erwartet)
		}
	}

	for _, fall := range v.Ziehen {
		s := schachVZustandBauen(t, fall.Stellung)
		move := chessMove{From: schachVFeld(t, fall.Von), To: schachVFeld(t, fall.Nach),
			Promotion: fall.Umwandlung, Castle: fall.RochadeFlag, EnPassant: fall.Enpassant}
		got := schachVZustandText(chessApplyMove(s, move, "Q"))
		if !schachVGleichZustand(got, fall.Erwartet) {
			t.Fatalf("Ziehen %s: Go %+v, Vektor %+v", fall.Titel, got, fall.Erwartet)
		}
	}

	for _, fall := range v.Schach {
		s := schachVZustandBauen(t, fall.Stellung)
		if got := chessInCheck(s, fall.Farbe); got != fall.ImSchach {
			t.Fatalf("Schach %s: Go %v, Vektor %v", fall.Titel, got, fall.ImSchach)
		}
	}

	for _, fall := range v.Alle {
		s := schachVZustandBauen(t, fall.Stellung)
		n := 0
		for r := 0; r < 8; r++ {
			for c := 0; c < 8; c++ {
				p := s.Board[r][c]
				if p != nil && p.Color == fall.Farbe {
					n += len(chessLegalMovesAt(s, r, c))
				}
			}
		}
		if n != fall.Anzahl {
			t.Fatalf("Alle Züge %s: Go zählt %d, Vektor %d", fall.Titel, n, fall.Anzahl)
		}
	}

	for _, fall := range v.Namen {
		if got := chessSquareName(chessPos{R: fall.R, C: fall.C}); got != fall.Name {
			t.Fatalf("Feldname %s: Go %q, Vektor %q", fall.Titel, got, fall.Name)
		}
	}

}

func schachVGleichZustand(a, b schachVZustand) bool {
	return slices.Equal(a.Brett, b.Brett) && a.Zug == b.Zug && a.Rochade == b.Rochade &&
		a.Ep == b.Ep && a.Fullmove == b.Fullmove
}

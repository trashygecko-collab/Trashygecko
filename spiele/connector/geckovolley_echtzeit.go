package main

// Gecko Volley im Echtzeitkanal.
//
// Das Spiel liefert Simulation und Zustand, der Kanal (echtzeit.go) macht
// Takt, Übertragung, Sequenzen und Wiederverbinden. Gecko Volley ist damit
// das Referenzspiel für Netzwerkprofil B; weitere Spiele melden sich mit
// derselben kleinen Schnittstelle an und brauchen keine Connector-Sonderlogik.

import (
	"encoding/json"
	"math"
	"strings"
	"time"
)

func init() {
	echtzeitSpielAnmelden("geckovolley", geckoEchtzeitAnbieter)
}

// geckoEchtzeitSchnapp ist absichtlich kurz gehalten: kurze Feldnamen, keine
// Namen, keine Meldungstexte in jedem Paket. Ein Zustand wiegt damit rund
// 250 Byte statt der vollen Ansicht mit Spielernamen und Punkteobjekten.
type geckoEchtzeitSchnapp struct {
	T    string            `json:"t"`
	K    int64             `json:"k"`
	P    [][]float64       `json:"p"`
	B    []float64         `json:"b"`
	SC   [2]int            `json:"sc"`
	ST   string            `json:"st"`
	PA   float64           `json:"pa"`
	R    int               `json:"r"`
	ZI   int               `json:"zi"`
	SI   string            `json:"si,omitempty"`
	SIS  int               `json:"sis"`
	ME   string            `json:"me,omitempty"`
	NO   string            `json:"no,omitempty"`
	A    map[string]uint64 `json:"a"`
	Zeit int64             `json:"-"`
}

func geckoRunden(v float64) float64 {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return 0
	}
	return math.Round(v*10) / 10
}

func geckoEchtzeitAnbieter(room, id string) (echtzeitAnbieter, string, bool) {
	mu.Lock()
	defer mu.Unlock()
	raum := rooms[room]
	if raum == nil {
		return echtzeitAnbieter{}, "", false
	}
	if _, ok := raum.Players[id]; !ok {
		return echtzeitAnbieter{}, "", false
	}
	if raum.GeckoVolley == nil {
		return echtzeitAnbieter{}, "", false
	}
	anbieter := echtzeitAnbieter{
		Schritt: func() {
			mu.Lock()
			if r := rooms[room]; r != nil {
				if g := r.GeckoVolley; g != nil && g.Status == "spiel" {
					geckoWeiter(g)
				}
			}
			mu.Unlock()
		},
		Schnapp: func(acks map[string]uint64) (string, bool) {
			mu.Lock()
			defer mu.Unlock()
			r := rooms[room]
			if r == nil || r.GeckoVolley == nil {
				return "", false
			}
			g := r.GeckoVolley
			if g.Status == "invited" || (g.Status != "spiel" && g.Status != "ende" && g.Status != "pause") {
				// Vor dem Start gibt es nichts zu übertragen; die Lobby läuft
				// weiter über die rundenbasierte Schnittstelle.
				return "", false
			}
			s := geckoEchtzeitSchnapp{
				T:   "s",
				K:   time.Now().UnixMilli(),
				SC:  [2]int{g.Punkte[0], g.Punkte[1]},
				ST:  g.Status,
				PA:  geckoRunden(g.Pause),
				R:   g.Rallye,
				ZI:  g.Ziel,
				SI:  g.Sieger,
				SIS: g.SiegerSitz,
				ME:  g.Meldung,
				NO:  g.Note,
				A:   map[string]uint64{},
			}
			for _, p := range g.Spieler {
				s.P = append(s.P, []float64{geckoRunden(p.X), geckoRunden(p.Y), geckoRunden(p.VX), geckoRunden(p.VY), boolZahl(p.AmBoden)})
			}
			s.B = []float64{geckoRunden(g.BallX), geckoRunden(g.BallY), geckoRunden(g.BallVX), geckoRunden(g.BallVY)}
			for k, v := range acks {
				s.A[k] = v
			}
			roh, err := json.Marshal(s)
			if err != nil {
				return "", false
			}
			return string(roh), true
		},
		Eingabe: func(sitz int, x float64, sprung bool) {
			mu.Lock()
			defer mu.Unlock()
			r := rooms[room]
			if r == nil || r.GeckoVolley == nil {
				return
			}
			g := r.GeckoVolley
			if g.Status != "spiel" || sitz < 0 || sitz >= len(g.Spieler) {
				return
			}
			geckoEingabe(g, sitz, x, sprung)
		},
		Sitz: func(id string) int {
			mu.Lock()
			defer mu.Unlock()
			r := rooms[room]
			if r == nil || r.GeckoVolley == nil {
				return -1
			}
			return geckoSitz(r.GeckoVolley, id)
		},
	}
	return anbieter, strings.ToUpper(room), true
}

func boolZahl(b bool) float64 {
	if b {
		return 1
	}
	return 0
}

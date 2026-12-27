package main

// Airhockey im Echtzeitkanal (Netzwerkprofil B).
//
// Der Kanal (echtzeit.go) macht Takt, Übertragung, Sequenzen und
// Wiederverbinden; hier stehen nur Simulation, kompakter Zustand und die
// Annahme der Schlägerposition. Der Server rechnet 60-mal je Sekunde, sendet
// 30 Zustände je Sekunde; jedes Gerät schickt die Zielposition seines
// Schlägers (x, y) und bekommt Puck, beide Schläger und Punktestand zurück.

import (
	"encoding/json"
	"strings"
	"time"
)

func init() {
	echtzeitSpielAnmelden("airhockey", ahEchtzeitAnbieter)
}

type ahEchtzeitSchnapp struct {
	T   string            `json:"t"`  // "s"
	K   int64             `json:"k"`  // Serverzeit in ms
	ST  string            `json:"st"` // Status
	PH  string            `json:"ph"` // Phase
	B   []float64         `json:"b"`  // Puck x, y, vx, vy
	P   [][]float64       `json:"p"`  // Schläger [[x,y],[x,y]]
	SC  [2]int            `json:"sc"`
	ZI  int               `json:"zi"`
	LT  int               `json:"lt"`
	SI  string            `json:"si,omitempty"`
	SIS int               `json:"sis"`
	ME  string            `json:"me,omitempty"`
}
// Hinweis: Airhockey braucht keine Bestätigungsliste im Zustand – die Position
// des eigenen Schlägers gilt mit dem nächsten Bild. Die langen Kennungen im
// Feld "a" kosteten rund ein Drittel jeder Nachricht (30-mal je Sekunde).

func ahEchtzeitAnbieter(room, id string) (echtzeitAnbieter, string, bool) {
	mu.Lock()
	defer mu.Unlock()
	raum := rooms[room]
	if raum == nil {
		return echtzeitAnbieter{}, "", false
	}
	if _, ok := raum.Players[id]; !ok {
		return echtzeitAnbieter{}, "", false
	}
	if raum.AirHockey == nil {
		return echtzeitAnbieter{}, "", false
	}
	anbieter := echtzeitAnbieter{
		Schritt: func() {
			mu.Lock()
			if r := rooms[room]; r != nil {
				if g := r.AirHockey; g != nil && g.Status == "spiel" {
					ahWeiter(g)
				}
			}
			mu.Unlock()
		},
		Schnapp: func(acks map[string]uint64) (string, bool) {
			mu.Lock()
			defer mu.Unlock()
			r := rooms[room]
			if r == nil || r.AirHockey == nil {
				return "", false
			}
			g := r.AirHockey
			if g.Status == "invited" {
				// Vor dem Start gibt es nichts zu übertragen; die Lobby läuft
				// über die rundenbasierte Schnittstelle.
				return "", false
			}
			ahWeiter(g)
			s := ahEchtzeitSchnapp{
				T: "s", K: time.Now().UnixMilli(),
				ST: g.Status, PH: g.Phase,
				SC: [2]int{g.Punkte[0], g.Punkte[1]},
				ZI: g.Ziel,
				LT: g.LetzterTaeter,
				SI: g.Sieger, SIS: g.SiegerSitz, ME: g.Meldung,
			}
			s.B = []float64{ahRunden(g.PuckX), ahRunden(g.PuckY), ahRunden(g.PuckVX), ahRunden(g.PuckVY)}
			for _, p := range g.Spieler {
				s.P = append(s.P, []float64{ahRunden(p.X), ahRunden(p.Y)})
			}
			_ = acks
			roh, err := json.Marshal(s)
			if err != nil {
				return "", false
			}
			return string(roh), true
		},
		EingabePunkt: func(sitz int, x, y float64) {
			mu.Lock()
			defer mu.Unlock()
			r := rooms[room]
			if r == nil || r.AirHockey == nil {
				return
			}
			g := r.AirHockey
			if g.Status != "spiel" || sitz < 0 || sitz >= len(g.Spieler) {
				return
			}
			cx, cy := ahClampPusher(sitz, x, y)
			g.Spieler[sitz].ZielX, g.Spieler[sitz].ZielY = cx, cy
		},
		Sitz: func(id string) int {
			mu.Lock()
			defer mu.Unlock()
			r := rooms[room]
			if r == nil || r.AirHockey == nil {
				return -1
			}
			return ahSitz(r.AirHockey, id)
		},
	}
	return anbieter, strings.ToUpper(room), true
}

package main

import (
	"encoding/json"
	"net/http"
	"strings"
)

// Die Platznummer entspricht der Kabelseite. Der Tisch trägt keine ROM-Daten.
func dingbatTischHandler(w http.ResponseWriter, r *http.Request) {
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	id := kennung(r)
	var input struct{ Abbild string }
	if r.Method == http.MethodPost {
		if json.NewDecoder(r.Body).Decode(&input) != nil {
			http.Error(w, "Ungültige Eingabe", 400)
			return
		}
	} else if r.Method != http.MethodGet {
		w.WriteHeader(405)
		return
	}
	mu.Lock()
	defer mu.Unlock()
	room := rooms[code]
	if room == nil {
		http.NotFound(w, r)
		return
	}
	player, ok := room.Players[id]
	if !ok {
		http.Error(w, "Raumbeitritt erforderlich", 403)
		return
	}
	g := room.Dingbat
	if r.Method == http.MethodPost {
		switch r.URL.Query().Get("action") {
		case "create":
			if g != nil && g.Status != "ende" {
				http.Error(w, "Link-Kabel belegt", 409)
				return
			}
			if input.Abbild == "" {
				input.Abbild = "8"
			}
			switch input.Abbild {
			case "1", "2", "3", "4", "5", "6", "7", "8", "9", "10":
			default:
				http.Error(w, "Kein Link-Spiel", 400)
				return
			}
			g = c64NeuesSpiel(randomCode(), id, player.Name, input.Abbild)
			g.Spiel = input.Abbild
			room.Dingbat = g
		case "join":
			if g == nil || g.Status != "invited" || len(g.Spieler) != 1 || id == g.HostID {
				http.Error(w, "Kein freier Platz", 409)
				return
			}
			g.Spieler = append(g.Spieler, C64Spieler{ID: id, Name: player.Name, Port: 2})
		case "start":
			if g == nil || g.HostID != id || g.Status != "invited" || len(g.Spieler) != 2 {
				http.Error(w, "Zwei Spieler erforderlich", 409)
				return
			}
			g.Status = "spiel"
			g.Runde = 1
		case "ping":
			if c64Sitz(g, id) < 0 {
				http.Error(w, "Kein Platz", 403)
				return
			}
		case "reset", "ende":
			if g == nil || c64Sitz(g, id) < 0 {
				http.Error(w, "Kein Platz", 403)
				return
			}
			room.Dingbat = nil
			g = nil
		default:
			http.Error(w, "Unbekannte Aktion", 400)
			return
		}
	}
	jsonResponse(w, map[string]any{"game": c64Ansicht(g, id)})
}

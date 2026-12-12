package main

import (
	"net/http"
	"os"
	"strings"
)

// onlineAdresse ist die feste Adresse des Connectors auf Render. Sie wird im
// Online-Betrieb unverändert angezeigt und in den QR-Code geschrieben – keine
// Suche nach einer LAN-Adresse und keine Ableitung aus der Anfrage.
const onlineAdresse = "https://trashygecko.onrender.com/connector"

// onlineBetrieb sagt, wo der Connector läuft. Render setzt die Kennzeichen
// RENDER und RENDER_EXTERNAL_URL; ein Container hat /.dockerenv. Fehlt alles,
// läuft das Programm auf einem PC zu Hause. PUBLIC_URL gilt ebenfalls als
// Online-Betrieb (eigener Server mit fester Adresse).
func onlineBetrieb() bool {
	for _, name := range []string{"RENDER", "RENDER_EXTERNAL_URL", "PUBLIC_URL"} {
		if strings.TrimSpace(os.Getenv(name)) != "" {
			return true
		}
	}
	if _, err := os.Stat("/.dockerenv"); err == nil {
		return true
	}
	return false
}

// Online gibt es keinen Rechner, auf dem der Connector "neben dem Bildschirm"
// läuft: Boss und Admin ist, wer den Raum als Erster betritt. Danach kommen
// alle als Spieler1, Spieler2, … – umbenennen geht wie gehabt.
func init() {
	bossErkennen = func(r *http.Request, room *Room) bool {
		return room.OwnerID == ""
	}
}

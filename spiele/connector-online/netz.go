package main

import (
	"net/http"
)

// Online gibt es keinen Rechner, auf dem der Connector "neben dem Bildschirm"
// läuft: Boss und Admin ist, wer den Raum als Erster betritt. Danach kommen
// alle als Spieler1, Spieler2, … – umbenennen geht wie gehabt.
func init() {
	bossErkennen = func(r *http.Request, room *Room) bool {
		return room.OwnerID == ""
	}
}

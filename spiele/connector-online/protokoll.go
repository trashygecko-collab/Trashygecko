package main

import "log"

// ereignis schreibt ein nachvollziehbares Spielereignis ins Serverprotokoll:
// wer den Raum verlässt, wessen Platz wegen fehlender Lebenszeichen entfernt
// wurde, wann eine Partie ohne Spielseite aufgelöst wurde und ob eine
// Wiederverbindung gelang. Geheimnisse (Token, Passwort, Sitzungskennung)
// stehen bewusst nie darin.
func ereignis(was, raum, spieler, grund string) {
	log.Printf("Ereignis: %s | Raum %s | Spieler %s | %s", was, raum, spieler, grund)
}

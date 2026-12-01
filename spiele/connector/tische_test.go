package main

// Etappe 4: Spieltische und direkte Einladungen.
//
// Bisher gab es genau einen Platz für ein Angebot im Raum – ein zweites
// Angebot überschrieb das erste. Jetzt steht je Spiel ein Tisch offen, und ein
// Angebot darf an genau einen Spieler gehen. Geprüft wird der echte Weg über
// die Routen, so wie der Browser ihn geht.

import (
	"encoding/json"
	"net/http"
	"testing"
)

// tischListe liest die offenen Tische direkt aus dem Raum.
func tischListe(t *testing.T, code string) []*Angebot {
	t.Helper()
	mu.Lock()
	defer mu.Unlock()
	room := rooms[code]
	if room == nil {
		t.Fatalf("Raum %s fehlt", code)
	}
	return append([]*Angebot{}, room.Angebote...)
}

// tischBieten bietet ein Spiel an; ziel ist leer für ein Angebot an den ganzen
// Raum und sonst die Kennung des eingeladenen Spielers.
func tischBieten(t *testing.T, code, id, spiel, ziel string) (int, string) {
	t.Helper()
	koerper := map[string]any{"id": id, "action": "bieten", "game": spiel}
	if ziel != "" {
		koerper["zielId"] = ziel
	}
	return mpRuf(t, http.MethodPost, "/api/angebot?room="+code, koerper)
}

func tischAktion(t *testing.T, code, id, aktion, spiel, angebotID string) (int, string) {
	t.Helper()
	koerper := map[string]any{"id": id, "action": aktion, "game": spiel}
	if angebotID != "" {
		koerper["angebotId"] = angebotID
	}
	return mpRuf(t, http.MethodPost, "/api/angebot?room="+code, koerper)
}

// Zwei Spiele, zwei Tische: Beide bleiben offen, und der Abruf nach Spiel
// liefert den richtigen.
func TestZweiTischeGleichzeitig(t *testing.T) {
	code, ids := mpRaum(t, "tische", 3)

	if nr, text := tischBieten(t, code, ids[0], "tictactoe", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch 1 anbieten: %d %.200s", nr, text)
	}
	if nr, text := tischBieten(t, code, ids[1], "viergewinnt", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch 2 anbieten: %d %.200s", nr, text)
	}
	if liste := tischListe(t, code); len(liste) != 2 {
		t.Fatalf("%d Tische statt 2: %#v", len(liste), liste)
	}

	// Der Abruf liefert die Liste aller Tische – der gesuchte wird darin
	// gefunden, nicht über einen eigenen Abruf geholt.
	nr, text := mpRuf(t, http.MethodGet, "/api/angebot?room="+code, nil)
	if nr != 200 {
		t.Fatalf("Tische abrufen: %d %.200s", nr, text)
	}
	var alle []Angebot
	if err := json.Unmarshal([]byte(text), &alle); err != nil || len(alle) != 2 {
		t.Fatalf("Liste: %v (%d Einträge, %.200s)", err, len(alle), text)
	}
	var a *Angebot
	for i := range alle {
		if alle[i].Game == "viergewinnt" {
			a = &alle[i]
		}
	}
	if a == nil || a.VonID != ids[1] {
		t.Fatalf("Tisch zu viergewinnt fehlt oder gehört dem Falschen: %#v", alle)
	}

	// Ein zweiter Anbieter verdrängt den offenen Tisch nicht.
	if nr, _ := tischBieten(t, code, ids[2], "viergewinnt", ""); nr != http.StatusConflict {
		t.Fatalf("fremder Tisch für dasselbe Spiel: %d statt 409", nr)
	}
	// Der eigene lässt sich neu anbieten und bleibt einer.
	if nr, text := tischBieten(t, code, ids[1], "viergewinnt", ""); nr != http.StatusNoContent {
		t.Fatalf("eigenen Tisch erneuern: %d %.200s", nr, text)
	}
	if liste := tischListe(t, code); len(liste) != 2 {
		t.Fatalf("nach dem Erneuern %d Tische statt 2", len(liste))
	}
}

// Eine direkte Einladung gilt genau dem Eingeladenen: nur er kann annehmen,
// und die Chatzeile sieht nur er.
func TestDirekteEinladungNurFuerDenEingeladenen(t *testing.T) {
	code, ids := mpRaum(t, "direkt", 3)

	if nr, text := tischBieten(t, code, ids[0], "tictactoe", ids[1]); nr != http.StatusNoContent {
		t.Fatalf("Einladung anbieten: %d %.200s", nr, text)
	}
	liste := tischListe(t, code)
	if len(liste) != 1 || liste[0].ZielID != ids[1] || liste[0].ZielName != "Ben" {
		t.Fatalf("Tisch ohne Ziel: %#v", liste)
	}
	tisch := liste[0]

	mu.Lock()
	var einladung *Message
	for i := range rooms[code].Messages {
		if m := &rooms[code].Messages[i]; m.GameInvite {
			einladung = m
		}
	}
	mu.Unlock()
	if einladung == nil {
		t.Fatal("keine Einladung im Chat")
	}
	if einladung.ToID != ids[1] || !einladung.Whisper || einladung.GameID != tisch.ID {
		t.Fatalf("Einladung ist kein Flüstern an Ben: %+v", *einladung)
	}

	// Carl ist nicht gemeint.
	if nr, text := tischAktion(t, code, ids[2], "annehmen", "tictactoe", tisch.ID); nr != http.StatusForbidden {
		t.Fatalf("Fremder tritt bei: %d statt 403 (%.200s)", nr, text)
	}
	// Ben schon.
	if nr, text := tischAktion(t, code, ids[1], "annehmen", "tictactoe", tisch.ID); nr != http.StatusNoContent {
		t.Fatalf("Eingeladener tritt bei: %d %.200s", nr, text)
	}
	// Zu zweit ist der Tisch damit besetzt.
	if liste := tischListe(t, code); len(liste) != 0 {
		t.Fatalf("Tisch steht nach dem Beitritt noch: %#v", liste)
	}
}

// Ein offenes Angebot bleibt bei drei Anwesenden stehen – eine direkte
// Einladung nicht: Sie ist mit der Ablehnung erledigt.
func TestDirekteEinladungAblehnenSchliesstTisch(t *testing.T) {
	code, ids := mpRaum(t, "ablehnung", 3)

	if nr, text := tischBieten(t, code, ids[0], "tictactoe", ids[1]); nr != http.StatusNoContent {
		t.Fatalf("Einladung anbieten: %d %.200s", nr, text)
	}
	tisch := tischListe(t, code)[0]

	if nr, _ := tischAktion(t, code, ids[2], "ablehnen", "tictactoe", tisch.ID); nr != http.StatusForbidden {
		t.Fatalf("Fremder lehnt ab: %d statt 403", nr)
	}
	if nr, text := tischAktion(t, code, ids[1], "ablehnen", "tictactoe", tisch.ID); nr != http.StatusNoContent {
		t.Fatalf("Eingeladener lehnt ab: %d %.200s", nr, text)
	}
	if liste := tischListe(t, code); len(liste) != 0 {
		t.Fatalf("Einladung steht nach der Ablehnung noch: %#v", liste)
	}
}

// Zurückziehen trifft genau den genannten Tisch.
func TestZurueckziehenTrifftEinenTisch(t *testing.T) {
	code, ids := mpRaum(t, "zurueck", 2)

	if nr, text := tischBieten(t, code, ids[0], "tictactoe", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch 1: %d %.200s", nr, text)
	}
	if nr, text := tischBieten(t, code, ids[0], "viergewinnt", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch 2: %d %.200s", nr, text)
	}
	var weg string
	for _, a := range tischListe(t, code) {
		if a.Game == "viergewinnt" {
			weg = a.ID
		}
	}
	if weg == "" {
		t.Fatal("Tisch zu viergewinnt fehlt")
	}
	if nr, text := tischAktion(t, code, ids[0], "zurueck", "", weg); nr != http.StatusNoContent {
		t.Fatalf("zurückziehen: %d %.200s", nr, text)
	}
	rest := tischListe(t, code)
	if len(rest) != 1 || rest[0].Game != "tictactoe" {
		t.Fatalf("falscher Tisch übrig: %#v", rest)
	}
}

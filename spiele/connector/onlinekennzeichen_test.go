package main

// Prüft das Kennzeichen "online" aus der Spieleliste: Der Server lehnt
// create/join für Spiele ab, die dort als nicht onlinefähig stehen.

import "testing"

const probeRegister = `/* Kommentar */
window.TGMultiplayer = {
  "spiele": [
    { "id": "kniffel", "api": "kniffel", "art": "tisch" },
    { "id": "ohne", "api": "ohneapi", "art": "tisch", "online": false },
    { "id": "mit", "api": "mitapi", "art": "tisch", "online": true }
  ]
};`

func TestSpielOhneOnlineAus(t *testing.T) {
	faelle := []struct {
		name     string
		gesucht  string
		ohne     bool
		gefunden bool
	}{
		{"ohne Kennzeichen gilt als online", "kniffel", false, true},
		{"online:false sperrt", "ohne", true, true},
		{"API-Name zählt auch", "ohneapi", true, true},
		{"online:true bleibt offen", "mit", false, true},
		{"unbekanntes Spiel", "gibtsnicht", false, false},
	}
	for _, f := range faelle {
		ohne, gefunden := spielOhneOnlineAus(probeRegister, f.gesucht)
		if ohne != f.ohne || gefunden != f.gefunden {
			t.Errorf("%s: ohne=%v gefunden=%v, erwartet %v/%v", f.name, ohne, gefunden, f.ohne, f.gefunden)
		}
	}
	if ohne, gefunden := spielOhneOnlineAus("kein JSON", "kniffel"); ohne || gefunden {
		t.Errorf("kaputter Text muss (false,false) liefern, war (%v,%v)", ohne, gefunden)
	}
}

func TestSpielAusPfad(t *testing.T) {
	if got := spielAusPfad("/api/skyjo"); got != "skyjo" {
		t.Errorf("Pfad: %q", got)
	}
	if got := spielAusPfad("/api/paare/extra"); got != "paare" {
		t.Errorf("Unterpfad: %q", got)
	}
	if got := spielAusPfad("/connector"); got != "" {
		t.Errorf("Nicht-API: %q", got)
	}
}

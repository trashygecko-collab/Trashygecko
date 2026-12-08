package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

// Ein privater Raum entsteht nur auf Einladung. Er hat einen Code wie jeder
// Raum, aber niemand sieht ihn: Der Server gibt ihn allein an die beiden
// Programme weiter, die ihn brauchen. Der gemeinsame Hauptraum bleibt davon
// unberührt – dort laufen Chat, Angebote und Partien weiter.
type Einladung struct {
	VonID    string    `json:"vonId"`
	VonName  string    `json:"vonName"`
	ZielID   string    `json:"zielId"`
	ZielName string    `json:"zielName"`
	Raum     string    `json:"raum,omitempty"`
	Stand    string    `json:"stand"` // offen | angenommen | abgelehnt
	Zeit     time.Time `json:"-"`
	// Spiel ist gesetzt, wenn die Einladung eine ganze Partie meint.
	// Dann setzt der Server den Gast selbst in den Raum und startet,
	// sobald beide Spielseiten geladen sind.
	Spiel string `json:"spiel,omitempty"`
	// Hauptraum ist der Raum, in dem die Einladung entstand. Aus ihm
	// kommt der Platz des Gastes (Name, Gerät, Token).
	Hauptraum string `json:"-"`
}

// einladungen hängt am Ziel: eine Einladung je Spieler, eine neue ersetzt die
// alte. Der Schlüssel ist die Kennung des Eingeladenen.
var einladungen = map[string]*Einladung{}

// Zwei Minuten reichen zum Antworten; länger soll niemand auf eine offene
// Einladung warten.
const einladungFrist = 2 * time.Minute

// einladungAufraeumen wirft alte Einladungen weg und räumt den privaten Raum
// ab, den niemand mehr betreten hat. Muss unter mu laufen.
func einladungAufraeumen(jetzt time.Time) {
	for zielID, e := range einladungen {
		if jetzt.Sub(e.Zeit) <= einladungFrist {
			continue
		}
		// Nur einen Raum abräumen, in dem niemand mehr sitzt: Eine angenommene
		// Einladung führt eine laufende Partie weiter.
		if e.Raum != "" && e.Raum != mainRoomCode {
			// Wer nicht antwortet, gibt seinen reservierten Platz frei.
			if p := autoPartien[e.Raum]; p != nil && !p.Gestartet && e.Stand == "offen" {
				rest := make([]string, 0, len(p.Spieler))
				for _, sp := range p.Spieler {
					if sp != e.ZielID {
						rest = append(rest, sp)
					}
				}
				p.Spieler = rest
				delete(p.Bereit, e.ZielID)
				if len(rest) == 0 {
					delete(autoPartien, e.Raum)
				}
			}
			if raum := rooms[e.Raum]; raum != nil && len(raum.Players) == 0 &&
				autoPartien[e.Raum] == nil && e.Stand != "angenommen" {
				delete(rooms, e.Raum)
			}
		}
		delete(einladungen, zielID)
	}
}

// privaterRaum legt den Raum für genau diese zwei Spieler an. Er startet leer;
// die Sitze entstehen, sobald die beiden ihn betreten (wie in jedem Raum).
func privaterRaum(vonVon, vonBis string) *Room {
	mu.Lock()
	defer mu.Unlock()
	code := randomCode()
	for rooms[code] != nil || code == mainRoomCode {
		code = randomCode()
	}
	rooms[code] = &Room{
		Code:       code,
		Privat:     true,
		OwnerID:    vonVon,
		OwnerName:  vonBis,
		Name:       "Privater Raum",
		Created:    time.Now(),
		LastActive: time.Now(),
		Players:    map[string]Player{},
		Messages:   []Message{},
		Mutes:      map[string]time.Time{},
		MsgTimes:   map[string][]time.Time{},
	}
	return rooms[code]
}

// einladungenFuer liefert die Einladungen dieses Spielers: die eine offene an
// ihn und alle, die er selbst verschickt hat. Muss unter mu laufen, nachdem
// einladungAufraeumen gelaufen ist.
func einladungenFuer(ich string) ([]Einladung, []Einladung) {
	eingehend := []Einladung{}
	ausgehend := []Einladung{}
	if ich == "" {
		return eingehend, ausgehend
	}
	if e := einladungen[ich]; e != nil && e.Stand == "offen" {
		eingehend = append(eingehend, *e)
	}
	for _, e := range einladungen {
		if e.VonID == ich {
			ausgehend = append(ausgehend, *e)
		}
	}
	return eingehend, ausgehend
}

// einladungenUmbenennen zieht einen neuen Namen durch offene Einladungen.
// Muss unter mu laufen; die Aufrufer halten die Sperre bereits.
func einladungenUmbenennen(id, neu string) {
	if id == "" || neu == "" {
		return
	}
	for _, e := range einladungen {
		if e == nil {
			continue
		}
		if e.VonID == id {
			e.VonName = neu
		}
		if e.ZielID == id {
			e.ZielName = neu
		}
	}
}

// einladungHandler: GET liefert meine Einladungen (eingehend und ausgehend),
// POST sendet, nimmt an, lehnt ab oder führt zurück in den Hauptraum.
func einladungHandler(w http.ResponseWriter, r *http.Request) {
	ich := kennung(r)
	if ich == "" {
		http.Error(w, "Spielerkennung fehlt", http.StatusBadRequest)
		return
	}

	if r.Method == http.MethodGet {
		mu.Lock()
		einladungAufraeumen(time.Now())
		eingehend, ausgehend := einladungenFuer(ich)
		mu.Unlock()
		jsonResponse(w, map[string]any{"eingehend": eingehend, "ausgehend": ausgehend})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var in struct {
		Action string `json:"action"`
		ZielID string `json:"zielId"`
		VonID  string `json:"vonId"`
		Raum   string `json:"raum"`
		Spiel  string `json:"spiel"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}

	switch strings.ToLower(strings.TrimSpace(in.Action)) {
	case "senden":
		ziel := strings.TrimSpace(in.ZielID)
		if ziel == "" || ziel == ich {
			http.Error(w, "Bitte einen anderen Spieler auswählen.", http.StatusBadRequest)
			return
		}
		mu.Lock()
		einladungAufraeumen(time.Now())
		// Beide müssen im selben Raum sein – der Einladende hier, der
		// Eingeladene ebenfalls.
		raum := rooms[mainRoomCode]
		ein := Player{}
		da := false
		if raum != nil {
			ein, da = raum.Players[ich]
		}
		zielSpieler, zielDa := Player{}, false
		if raum != nil {
			zielSpieler, zielDa = raum.Players[ziel]
		}
		mu.Unlock()
		if !da || !zielDa {
			http.Error(w, "Der Spieler ist nicht mehr im Spielraum.", http.StatusNotFound)
			return
		}
		// Ein Platz, dessen Browser längst zu ist, steht noch eine Weile in der
		// Liste. Eine Einladung dorthin käme nie an – also gleich sagen.
		if !zielSpieler.anwesend(time.Now()) {
			http.Error(w, "Der Spieler ist gerade nicht da.", http.StatusConflict)
			return
		}
		spiel := strings.ToLower(strings.TrimSpace(in.Spiel))
		if spiel != "" {
			vertrag, bekannt := vertragFuer(spiel)
			if !bekannt || vertrag.API == "" {
				http.Error(w, "Dieses Spiel lässt sich nicht einladen.", http.StatusBadRequest)
				return
			}
		}
		// Mehrere Einladungen zum selben Spiel gehören in DENSELBEN Raum:
		// Sonst säße jeder Gast in einer eigenen Partie, und ein Spiel für
		// drei oder mehr Spieler käme nie zustande.
		var priv *Room
		mu.Lock()
		gemeinsam := ""
		if spiel != "" {
			for _, alt := range einladungen {
				if alt.VonID == ich && alt.Spiel == spiel && alt.Raum != "" &&
					alt.Stand != "abgelehnt" && rooms[alt.Raum] != nil {
					gemeinsam = alt.Raum
					break
				}
			}
		}
		if gemeinsam != "" {
			priv = rooms[gemeinsam]
		}
		mu.Unlock()
		if priv == nil {
			priv = privaterRaum(ich, ein.Name)
		}
		mu.Lock()
		if spiel != "" {
			// Das Token wandert mit: Der Client trägt es beim Raumwechsel
			// unter den neuen Raum um, damit dieselbe Kennung derselbe
			// Spieler bleibt und kein zweiter Platz entsteht.
			platz := ein
			platz.Last = time.Now()
			platz.LastAction = time.Now()
			priv.Players[ich] = platz
		}
		einladungen[ziel] = &Einladung{
			VonID:    ich,
			VonName:  ein.Name,
			ZielID:   ziel,
			ZielName: zielSpieler.Name,
			Raum:     priv.Code,
			Stand:    "offen",
			Zeit:     time.Now(),
			Spiel:    spiel,
			Hauptraum: raumAusKontext(r),
		}
		mu.Unlock()
		if spiel != "" {
			autoAnlegen(priv.Code, spiel, ich)
			// Der Platz ist mit der Einladung reserviert: Der Start wartet
			// auf diesen Gast, auch wenn noch andere dazukommen. Die Höchstzahl
			// steht im Spielvertrag; ein voller Tisch nimmt niemanden mehr auf.
			_, hoechstens := spielerzahl(spiel)
			if p := autoPlan(priv.Code); p != nil && hoechstens > 0 && len(p.Spieler) >= hoechstens {
				http.Error(w, "Der Tisch ist voll.", http.StatusConflict)
				return
			}
			autoSpielerHinzu(priv.Code, ziel)
		}
		jsonResponse(w, map[string]string{"stand": "offen", "raum": priv.Code, "spiel": spiel})

	case "annehmen":
		mu.Lock()
		einladungAufraeumen(time.Now())
		e := einladungen[ich]
		if e == nil || e.Stand != "offen" || (in.VonID != "" && e.VonID != in.VonID) {
			mu.Unlock()
			http.Error(w, "Diese Einladung gibt es nicht mehr.", http.StatusNotFound)
			return
		}
		raum := rooms[e.Raum]
		if raum == nil {
			delete(einladungen, ich)
			mu.Unlock()
			http.Error(w, "Der private Raum ist nicht mehr da.", http.StatusNotFound)
			return
		}
		e.Stand = "angenommen"
		raum.LastActive = time.Now()
		if e.Spiel != "" {
			// Der Gast kommt mit seinem Platz aus dem gemeinsamen Raum: gleiche
			// Kennung, gleicher Name, gleiches Gerät. Ein leerer Platz wäre ein
			// zweiter Spieler ohne Namen.
			platz := Player{Name: e.ZielName}
			if haupt := rooms[e.Hauptraum]; haupt != nil {
				if p, ok := haupt.Players[e.ZielID]; ok {
					platz = p
				}
			}
			platz.Last = time.Now()
			platz.LastAction = time.Now()
			raum.Players[e.ZielID] = platz
		}
		antwort := map[string]string{"raum": e.Raum, "vonName": e.VonName, "vonId": e.VonID, "spiel": e.Spiel}
		mu.Unlock()
		if e.Spiel != "" {
			autoSpielerHinzu(e.Raum, e.ZielID)
		}
		jsonResponse(w, antwort)

	case "ablehnen":
		mu.Lock()
		e := einladungen[ich]
		code := ""
		if e != nil {
			e.Stand = "abgelehnt"
			code = e.Raum
		}
		mu.Unlock()
		if code != "" {
			// Nur den eigenen Platz freigeben. Der Raum bleibt bestehen, solange
			// noch ein anderer Gast eingeladen ist – sonst hinterließe die
			// Ablehnung einen blockierten Raum.
			autoSpielerEntfernen(code, ich)
			mu.Lock()
			erwartet := false
			for _, x := range einladungen {
				if x.Raum == code && x.Stand == "offen" && x.ZielID != ich {
					erwartet = true
				}
			}
			if !erwartet {
				delete(rooms, code)
				delete(autoPartien, code)
			}
			mu.Unlock()
			if erwartet {
				// Die übrigen Gäste können jetzt starten, wenn sie bereit sind.
				autoStartPruefen(code)
			}
		}
		w.WriteHeader(http.StatusNoContent)

	case "zurueck":
		// Zurück in den gemeinsamen Raum: Platz im privaten Raum freigeben und
		// die Einladung schließen. Die Rückkehr selbst ist ein normales
		// Betreten des Hauptraums.
		mu.Lock()
		code := strings.TrimSpace(in.Raum)
		if code == "" || code == mainRoomCode {
			for _, e := range einladungen {
				if e.VonID == ich || e.ZielID == ich {
					code = e.Raum
					break
				}
			}
		}
		if code != "" && code != mainRoomCode {
			if raum := rooms[code]; raum != nil {
				delete(raum.Players, ich)
				raum.cleanPlayers()
				raum.LastActive = time.Now()
				if len(raum.Players) == 0 {
					delete(rooms, code)
				}
			}
		}
		for ziel, e := range einladungen {
			if e.VonID == ich || e.ZielID == ich {
				delete(einladungen, ziel)
			}
		}
		mu.Unlock()
		w.WriteHeader(http.StatusNoContent)

	default:
		http.Error(w, "Unbekannte Aktion", http.StatusBadRequest)
	}
}

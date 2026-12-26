package main

// Echtzeitkanal für Spiele (Netzwerkprofil B).
//
// Der Transport kennt nur Räume, Verbindungen und Textnachrichten. Die
// Simulation und der Zustand kommen aus dem Spiel selbst – hier liegt keine
// Spielregel. Ein Spiel liefert dafür vier Funktionen (Schritt, Schnapp,
// Eingabe, Sitz); alles andere – Takt, Sequenzen, Bestätigungen,
// Wiederverbinden, Senden – macht dieser Kanal.
//
// Feste Frequenzen: Die Simulation läuft mit 60 Hz, Zustände gehen mit 30 Hz
// hinaus, unabhängig davon. Eingaben werden sofort verarbeitet und mit einer
// Sequenznummer bestätigt; der Client kann daraus abgleichen, was der Server
// schon gesehen hat.

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"
)

const (
	echtzeitSimHz      = 60
	echtzeitSchnappHz  = 30
	echtzeitMaxWechsel = 4 // Verbindungen je Spieler (Neuladen, zweiter Tab)
)

// echtzeitAnbieter ist der Vertrag zwischen Kanal und Spiel.
type echtzeitAnbieter struct {
	// Schritt lässt die Simulation einen Simulationsschritt weiterlaufen.
	Schritt func()
	// Schnapp baut den kompakten Zustand (JSON) für alle Teilnehmer.
	// acks nennt je Spieler die zuletzt verarbeitete Eingabesequenz.
	Schnapp func(acks map[string]uint64) (string, bool)
	// Eingabe verarbeitet eine Eingabe des Spielers an diesem Sitz.
	Eingabe func(sitz int, x float64, sprung bool)
	// EingabePunkt verarbeitet eine freie Zielposition (x, y), wie sie
	// Airhockey für den Schläger schickt. Ist sie gesetzt und trägt eine
	// Nachricht den y-Wert, hat sie Vorrang vor Eingabe.
	EingabePunkt func(sitz int, x, y float64)
	// Sitz nennt den Platz eines Spielers (-1, wenn keiner).
	Sitz func(id string) int
}

type echtzeitVerbindung struct {
	ws   *wsVerbindung
	id   string
	sitz int
	ack  uint64
}

type echtzeitRaum struct {
	name         string
	anbieter     echtzeitAnbieter
	verbindungen map[*echtzeitVerbindung]bool
	stop         chan struct{}
	takt         int64
}

var (
	echtzeitMu     sync.Mutex
	echtzeitRaeume = map[string]*echtzeitRaum{}
	echtzeitSpiele = map[string]func(room string, id string) (echtzeitAnbieter, string, bool){}
)

// echtzeitSpielAnmelden macht ein Spiel im Echtzeitkanal bekannt. Die Funktion
// liefert den Anbieter und den Raumnamen, oder ok=false, wenn der Spieler
// nicht (mehr) im Raum sitzt.
func echtzeitSpielAnmelden(name string, bauen func(room, id string) (echtzeitAnbieter, string, bool)) {
	echtzeitSpiele[name] = bauen
}

func echtzeitHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	spiel := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("spiel")))
	bauen := echtzeitSpiele[spiel]
	if bauen == nil {
		http.Error(w, "Für dieses Spiel gibt es keinen Echtzeitkanal.", http.StatusNotFound)
		return
	}
	id := kennung(r)
	if id == "" {
		http.Error(w, "Spielerkennung fehlt", http.StatusUnauthorized)
		return
	}
	anbieter, raumCode, ok := bauen(strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room"))), id)
	if !ok {
		http.Error(w, "Bitte zuerst dem Spielraum beitreten.", http.StatusForbidden)
		return
	}
	ws, err := wsAufwerten(w, r)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	v := &echtzeitVerbindung{ws: ws, id: id, sitz: anbieter.Sitz(id)}
	echtzeitBeitreten(spiel, raumCode, anbieter, v)
	// Erster Zustand sofort: Ein wiederverbundener Client braucht keinen Umweg.
	_ = ws.text(`{"t":"h","sitz":` + itoa(v.sitz) + `}`)
	echtzeitSchnappSenden(spiel, raumCode)

	for {
		op, daten, err := ws.lesen()
		if err != nil {
			break
		}
		switch op {
		case wsText:
			echtzeitNachricht(spiel, raumCode, v, daten)
		case wsPing:
			_ = ws.schreiben(wsPong, daten)
		case wsClose:
			_ = ws.schreiben(wsClose, daten)
			echtzeitVerlassen(spiel, raumCode, v)
			_ = ws.Close()
			return
		}
	}
	echtzeitVerlassen(spiel, raumCode, v)
	_ = ws.Close()
}

type echtzeitEingabe struct {
	T      string   `json:"t"`
	Seq    uint64   `json:"s"`
	X      float64  `json:"x"`
	Y      *float64 `json:"y"`
	Sprung bool     `json:"j"`
}

func echtzeitNachricht(spiel, raumCode string, v *echtzeitVerbindung, daten []byte) {
	var e echtzeitEingabe
	if err := json.Unmarshal(daten, &e); err != nil {
		return
	}
	if e.T != "i" {
		return
	}
	echtzeitMu.Lock()
	raum := echtzeitRaeume[spiel+"/"+raumCode]
	echtzeitMu.Unlock()
	if raum == nil {
		return
	}
	if e.Seq > v.ack {
		v.ack = e.Seq
	}
	if e.Y != nil && raum.anbieter.EingabePunkt != nil {
		raum.anbieter.EingabePunkt(v.sitz, e.X, *e.Y)
		return
	}
	x := 0.0
	if e.X < 0 {
		x = -1
	} else if e.X > 0 {
		x = 1
	}
	raum.anbieter.Eingabe(v.sitz, x, e.Sprung)
}

func echtzeitBeitreten(spiel, raumCode string, anbieter echtzeitAnbieter, v *echtzeitVerbindung) {
	echtzeitMu.Lock()
	defer echtzeitMu.Unlock()
	schluessel := spiel + "/" + raumCode
	raum := echtzeitRaeume[schluessel]
	if raum == nil {
		raum = &echtzeitRaum{
			name:         schluessel,
			anbieter:     anbieter,
			verbindungen: map[*echtzeitVerbindung]bool{},
			stop:         make(chan struct{}),
		}
		echtzeitRaeume[schluessel] = raum
		go echtzeitTakt(raum)
	}
	raum.verbindungen[v] = true
}

func echtzeitVerlassen(spiel, raumCode string, v *echtzeitVerbindung) {
	echtzeitMu.Lock()
	defer echtzeitMu.Unlock()
	schluessel := spiel + "/" + raumCode
	raum := echtzeitRaeume[schluessel]
	if raum == nil {
		return
	}
	delete(raum.verbindungen, v)
	if len(raum.verbindungen) == 0 {
		delete(echtzeitRaeume, schluessel)
		close(raum.stop)
	}
}

// echtzeitTakt hält die Simulation am Laufen, unabhängig von Anfragen und
// davon, ob gerade jemand Daten schickt. Ein hängender Client bremst die
// Simulation damit nicht aus.
func echtzeitTakt(raum *echtzeitRaum) {
	schritt := time.NewTicker(time.Second / echtzeitSimHz)
	defer schritt.Stop()
	senden := time.NewTicker(time.Second / echtzeitSchnappHz)
	defer senden.Stop()
	for {
		select {
		case <-raum.stop:
			return
		case <-schritt.C:
			raum.takt++
			if raum.anbieter.Schritt != nil {
				raum.anbieter.Schritt()
			}
		case <-senden.C:
			echtzeitSchnappSenden(raum.name[:strings.IndexByte(raum.name, '/')], raum.name[strings.IndexByte(raum.name, '/')+1:])
		}
	}
}

// echtzeitSchnappSenden baut den Zustand einmal und verteilt ihn an alle
// Verbindungen des Raums. Bestätigungen je Spieler stecken im selben Dokument.
func echtzeitSchnappSenden(spiel, raumCode string) {
	echtzeitMu.Lock()
	raum := echtzeitRaeume[spiel+"/"+raumCode]
	if raum == nil {
		echtzeitMu.Unlock()
		return
	}
	acks := map[string]uint64{}
	for v := range raum.verbindungen {
		acks[v.id] = v.ack
	}
	anbieter := raum.anbieter
	echtzeitMu.Unlock()

	if anbieter.Schnapp == nil {
		return
	}
	text, ok := anbieter.Schnapp(acks)
	if !ok || text == "" {
		return
	}
	echtzeitMu.Lock()
	ziel := make([]*echtzeitVerbindung, 0, len(raum.verbindungen))
	for v := range raum.verbindungen {
		ziel = append(ziel, v)
	}
	echtzeitMu.Unlock()
	for _, v := range ziel {
		if err := v.ws.text(text); err != nil {
			echtzeitVerlassen(spiel, raumCode, v)
			_ = v.ws.Close()
		}
	}
}

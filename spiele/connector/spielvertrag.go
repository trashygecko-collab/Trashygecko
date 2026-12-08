package main

// Connector 2.0: der Spielvertrag.
//
// Jedes Spiel meldet sich einmal zentral an – in spiele/multiplayer-register.js.
// Dort stehen Kennung, Name, Seite, API, Spielerzahl, Art und seit Connector 2.0
// auch das Übertragungsprofil und die Eintrittsart. Diese Datei liest die Liste
// ein und macht daraus den Vertrag, den Connector, Einladung, Spielstart und
// Spielbrücke gemeinsam benutzen. Kein Teil des Connectors hält eigene Listen
// von Spielen, Spielerzahlen oder Profilen.
//
// Die Eintrittsart sagt, wie eine Partie zustande kommt:
//   standard   create → join → ready → start (Tischspiele)
//   einladung  invite → accept innerhalb des Spiels (Zweierspiele)
//   gemeinsam  nur beitreten, kein Start (Malbrett)
//
// Das Profil sagt, wie der Zustand übertragen wird:
//   runde      Zustand per HTTP, Aktionen als Aktionen der Spiel-API
//   echtzeit   Zustand über den Echtzeitkanal (/api/echtzeit, 60/30 Hz)
//
// Alles andere – Identität, Raum, Chat, Anwesenheit, Einladung, Wiederaufnahme
// – ist für alle Spiele dasselbe und liegt nicht hier, sondern in server.go,
// einladung.go und auto_partie.go.

import (
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
)

type spielEintrag struct {
	// Bereit sagt, ob die Spiel-API ein "ready" kennt. Fehlt das Feld, gilt
	// ja; nein steht nur bei Spielen, die ohne Bereitschaft starten.
	Bereit     *bool          `json:"bereit"`
	ID         string         `json:"id"`
	Name       string         `json:"name"`
	Pfad       string         `json:"pfad"`
	API        string         `json:"api"`
	Kat        string         `json:"kat"`
	Art        string         `json:"art"`
	Min        int            `json:"min"`
	Max        int            `json:"max"`
	Profil     string         `json:"profil"`
	Eintritt   string         `json:"eintritt"`
	FensterAPI string         `json:"fensterApi"`
	Text       string         `json:"text"`
	Optionen   map[string]any `json:"einstellungen"`
}

type registerInhalt struct {
	Stand  string         `json:"stand"`
	Spiele []spielEintrag `json:"spiele"`
}

// Spielvertrag ist die verbindliche Sicht des Connectors auf ein Spiel.
type Spielvertrag struct {
	ID         string         `json:"id"`
	Name       string         `json:"name"`
	Pfad       string         `json:"pfad"`
	API        string         `json:"api"`
	Art        string         `json:"art"`
	Profil     string         `json:"profil"`
	Eintritt   string         `json:"eintritt"`
	FensterAPI string         `json:"fensterApi,omitempty"`
	Min        int            `json:"min"`
	Max        int            `json:"max"`
	Optionen   map[string]any `json:"einstellungen,omitempty"`
	// Aktionen nennt die Aktionen, die der Connector für dieses Spiel selbst
	// aufruft. Sie kommen aus der Eintrittsart, nicht aus dem Spiel.
	Aktionen []string `json:"aktionen"`
	// Startbedingung sagt, worauf der Start wartet: "alleBereit" (Standard),
	// "annehmen" (eigene Einladung des Spiels) oder "beitreten" (gemeinsame
	// Fläche ohne Start). Sie ersetzt Sonderwissen im Server.
	Startbedingung string `json:"startbedingung"`
}

// StandardAktionen je Eintrittsart. Der Connector ruft nur diese auf; alles
// Weitere (würfeln, ziehen, setzen …) gehört dem Spiel und seiner Seite.
func standardAktionen(eintritt string) []string {
	switch eintritt {
	case "standard":
		return []string{"create", "join", "ready", "start"}
	case "einladung":
		return []string{"invite", "accept", "decline"}
	case "gemeinsam":
		return []string{"join"}
	}
	return []string{"join"}
}

func profilGueltig(p string) bool { return p == "runde" || p == "echtzeit" }

func eintrittGueltig(e string) bool {
	return e == "standard" || e == "einladung" || e == "gemeinsam"
}

var (
	vertragMu     sync.Mutex
	vertragCache  []Spielvertrag
	vertragStand  time.Time
	vertragQuelle string
)

// vertraege liest die zentrale Liste. Sie wird nur neu gelesen, wenn sich die
// Datei geändert hat – der Connector fragt sie bei jeder Partie.
func vertraege() ([]Spielvertrag, error) {
	pfad, err := registerDatei()
	if err != nil {
		return nil, err
	}
	info, err := os.Stat(pfad)
	if err != nil {
		return nil, err
	}
	vertragMu.Lock()
	defer vertragMu.Unlock()
	if vertragCache != nil && pfad == vertragQuelle && info.ModTime().Equal(vertragStand) {
		return vertragCache, nil
	}
	roh, err := os.ReadFile(pfad)
	if err != nil {
		return nil, err
	}
	liste, err := registerAusText(string(roh))
	if err != nil {
		return nil, err
	}
	vertragCache = liste
	vertragQuelle = pfad
	vertragStand = info.ModTime()
	return liste, nil
}

// registerAusText schneidet das JSON aus der JS-Datei und prüft jedes Feld.
// Ein Eintrag ohne Profil gilt als Rundenprofil; die Eintrittsart ergibt sich
// notfalls aus der Art, damit eine ältere Liste weiter funktioniert.
func registerAusText(text string) ([]Spielvertrag, error) {
	i := strings.Index(text, "window.TGMultiplayer")
	if i < 0 {
		return nil, errKeinRegister
	}
	rest := text[i:]
	j := strings.Index(rest, "{")
	k := strings.LastIndex(rest, "}")
	if j < 0 || k < j {
		return nil, errKeinRegister
	}
	var inhalt registerInhalt
	if err := json.Unmarshal([]byte(rest[j:k+1]), &inhalt); err != nil {
		return nil, err
	}
	liste := make([]Spielvertrag, 0, len(inhalt.Spiele))
	for _, e := range inhalt.Spiele {
		profil := strings.TrimSpace(e.Profil)
		if profil == "" {
			profil = "runde"
		}
		eintritt := strings.TrimSpace(e.Eintritt)
		if eintritt == "" {
			switch e.Art {
			case "einladung":
				eintritt = "einladung"
			case "gemeinsam":
				eintritt = "gemeinsam"
			default:
				eintritt = "standard"
			}
		}
		v := Spielvertrag{
			ID: e.ID, Name: e.Name, Pfad: e.Pfad, API: e.API, Art: e.Art,
			Profil: profil, Eintritt: eintritt, Min: e.Min, Max: e.Max,
			FensterAPI: e.FensterAPI,
			Optionen:   e.Optionen,
		}
		if v.API == "" {
			v.API = v.ID
		}
		v.Aktionen = standardAktionen(v.Eintritt)
		if e.Bereit != nil && !*e.Bereit {
			v.Aktionen = ohneAktion(v.Aktionen, "ready")
		}
		v.Startbedingung = startbedingung(v.Eintritt)
		liste = append(liste, v)
	}
	return liste, nil
}

type registerFehler string

func (f registerFehler) Error() string { return string(f) }

const errKeinRegister = registerFehler("Spieleliste nicht lesbar")

// vertragFuer sucht ein Spiel über seine Kennung oder seinen API-Namen.
func vertragFuer(id string) (Spielvertrag, bool) {
	id = strings.ToLower(strings.TrimSpace(id))
	liste, err := vertraege()
	if err != nil {
		return Spielvertrag{}, false
	}
	for _, v := range liste {
		if v.ID == id || v.API == id {
			return v, true
		}
	}
	return Spielvertrag{}, false
}

// spielerzahl liefert die Spielerzahl eines Spiels aus dem Vertrag (2, wenn das
// Spiel unbekannt ist – dann entscheidet ohnehin das Spiel selbst).
func spielerzahl(spiel string) (min, max int) {
	if v, ok := vertragFuer(spiel); ok {
		if v.Min < 1 {
			return 1, v.Max
		}
		return v.Min, v.Max
	}
	return 2, 0
}

// eintrittsRumpf baut den Rumpf für eine Aktion des Connectors: Kennung und die
// vom Spiel selbst hinterlegten Einstellungen (z. B. Rundenzahl, Variante).
func eintrittsRumpf(spiel, id string) map[string]any {
	rumpf := map[string]any{"id": id}
	if v, ok := vertragFuer(spiel); ok {
		for k, wert := range v.Optionen {
			if _, da := rumpf[k]; !da {
				rumpf[k] = wert
			}
		}
		if v.API == "wuerfel" {
			rumpf["spiel"] = v.ID
		}
	}
	return rumpf
}

// vertragHandler: GET /api/vertrag?spiel=<id> liefert den Vertrag eines Spiels,
// ohne Angabe alle Verträge. Die Spielbrücke und die Doku lesen daraus.
func vertragHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method != http.MethodGet {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}
	if id := strings.TrimSpace(r.URL.Query().Get("spiel")); id != "" {
		v, ok := vertragFuer(id)
		if !ok {
			http.Error(w, "Dieses Spiel kennt der Connector nicht.", http.StatusNotFound)
			return
		}
		jsonResponse(w, v)
		return
	}
	liste, err := vertraege()
	if err != nil {
		http.Error(w, "Spieleliste nicht lesbar.", http.StatusInternalServerError)
		return
	}
	jsonResponse(w, map[string]any{"vertraege": liste, "anzahl": len(liste)})
}

// --- Eine Quelle für API, Name und Rolle -------------------------------------
//
// Früher standen dieselben Angaben in drei Maps (spielApi, spielAnzeige,
// tischspiel) neben der Spieleliste. Sie kommen jetzt ausschließlich aus dem
// Vertrag, also aus spiele/multiplayer-register.js.

// apiFuer liefert den API-Namen eines Spiels.
func apiFuer(spiel string) (string, bool) {
	v, ok := vertragFuer(spiel)
	if !ok || v.API == "" {
		return "", false
	}
	return v.API, true
}

// nameFuer liefert den Anzeigenamen (im Chat und auf der Karte).
func nameFuer(spiel string) string {
	if v, ok := vertragFuer(spiel); ok && v.Name != "" {
		return v.Name
	}
	return spiel
}

// istTisch: Das Spiel eröffnet beim Anbieten einen Tisch (create/join/ready).
func istTisch(spiel string) bool {
	v, ok := vertragFuer(spiel)
	return ok && v.Eintritt == "standard"
}

// istGemeinsam: gemeinsame Fläche ohne Plätze (nur beitreten).
func istGemeinsam(spiel string) bool {
	v, ok := vertragFuer(spiel)
	return ok && v.Eintritt == "gemeinsam"
}

// kenntBereit: Das Spiel hat eine Bereitschaft (Aktion "ready").
func kenntBereit(spiel string) bool {
	v, ok := vertragFuer(spiel)
	if !ok {
		return false
	}
	for _, a := range v.Aktionen {
		if a == "ready" {
			return true
		}
	}
	return false
}

func ohneAktion(aktionen []string, weg string) []string {
	rest := make([]string, 0, len(aktionen))
	for _, a := range aktionen {
		if a != weg {
			rest = append(rest, a)
		}
	}
	return rest
}

// startbedingung nennt, worauf ein Start wartet – abgeleitet aus der
// Eintrittsart, damit der Server keine Spiele einzeln kennen muss.
func startbedingung(eintritt string) string {
	switch eintritt {
	case "einladung":
		return "annehmen"
	case "gemeinsam":
		return "beitreten"
	}
	return "alleBereit"
}

// Eintrittsschritt ist ein Aufruf der Spiel-API beim automatischen Eintritt.
// Wer ist "host" (der Gastgeber), "gast" (alle anderen) oder "alle".
type Eintrittsschritt struct {
	Aktion string
	Wer    string
	Zusatz map[string]any
}

// Eintrittsschritte übersetzt die Eintrittsart in Aufrufe der Spiel-API.
// Erweiterungspunkt: Eine neue Eintrittsart ist genau ein Fall hier – Raum,
// Übertragung und Spielseite bleiben unberührt. Die Spiel-API behält ihre
// eigenen Verben (invite/accept), der Connector übersetzt sie.
func Eintrittsschritte(v Spielvertrag, ids []string) []Eintrittsschritt {
	switch v.Eintritt {
	case "einladung":
		// Kein offener Tisch: Der Gastgeber lädt einen bestimmten Spieler ein,
		// der die Einladung annimmt. Danach läuft die Partie; "bereit" und
		// "start" gibt es in diesen Spielen nicht.
		if len(ids) < 2 {
			return nil
		}
		return []Eintrittsschritt{
			{Aktion: "invite", Wer: "host", Zusatz: map[string]any{"toId": ids[1]}},
			{Aktion: "accept", Wer: "gast"},
		}
	case "gemeinsam":
		return []Eintrittsschritt{{Aktion: "join", Wer: "alle"}}
	}
	schritte := []Eintrittsschritt{
		{Aktion: "create", Wer: "host"},
		{Aktion: "join", Wer: "alle"},
	}
	if kenntBereit(v.ID) {
		// Sollwert mitschicken: Manche Spiele schalten mit "ready" um, andere
		// setzen. Beide verstehen den ausdrücklichen Wert.
		schritte = append(schritte, Eintrittsschritt{Aktion: "ready", Wer: "alle",
			Zusatz: map[string]any{"ready": true, "bereit": true}})
	}
	return append(schritte, Eintrittsschritt{Aktion: "start", Wer: "alle"})
}

// hatStart sagt, ob die Schritte selbst starten (sonst ist der Eintritt der
// Start, etwa bei einer angenommenen Einladung).
func hatStart(schritte []Eintrittsschritt) bool {
	for _, s := range schritte {
		if s.Aktion == "start" {
			return true
		}
	}
	return false
}

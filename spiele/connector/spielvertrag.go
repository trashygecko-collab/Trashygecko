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
//   standard   create → join → start (Tischspiele)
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
	"fmt"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

type spielEintrag struct {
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
	Felder     []SpielFeld    `json:"felder"`
}

// SpielWert ist eine Auswahlmoeglichkeit einer Spieleinstellung. Wert kann
// eine Zeichenkette oder eine Zahl sein (z. B. Rundenzahl, Spielziel).
type SpielWert struct {
	Wert any    `json:"wert"`
	Text string `json:"text"`
}

// SpielFeld beschreibt eine Einstellung, die die gemeinsame Spielvorbereitung
// fuer dieses Spiel anbietet. Die Werte kommen aus der zentralen Spieleliste.
type SpielFeld struct {
	Schluessel string      `json:"schluessel"`
	Label      string      `json:"label"`
	Typ        string      `json:"typ"` // wahl | zahl
	Werte      []SpielWert `json:"werte,omitempty"`
	Min        int         `json:"min,omitempty"`
	Max        int         `json:"max,omitempty"`
	Standard   any         `json:"standard,omitempty"`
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
	Felder     []SpielFeld    `json:"felder,omitempty"`
	// Aktionen nennt die Aktionen, die der Connector für dieses Spiel selbst
	// aufruft. Sie kommen aus der Eintrittsart, nicht aus dem Spiel.
	Aktionen []string `json:"aktionen"`
}

// StandardAktionen je Eintrittsart. Der Connector ruft nur diese auf; alles
// Weitere (würfeln, ziehen, setzen …) gehört dem Spiel und seiner Seite.
func standardAktionen(eintritt string) []string {
	switch eintritt {
	case "standard":
		return []string{"create", "join", "start"}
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
			Felder:     e.Felder,
		}
		if v.API == "" {
			v.API = v.ID
		}
		v.Aktionen = standardAktionen(v.Eintritt)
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

// istTisch: Das Spiel eröffnet beim Anbieten einen Tisch (create/join).
func istTisch(spiel string) bool {
	v, ok := vertragFuer(spiel)
	return ok && v.Eintritt == "standard"
}

// istGemeinsam: gemeinsame Fläche ohne Plätze (nur beitreten).
func istGemeinsam(spiel string) bool {
	v, ok := vertragFuer(spiel)
	return ok && v.Eintritt == "gemeinsam"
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
		// der die Einladung annimmt. Danach läuft die Partie; einen eigenen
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
	return []Eintrittsschritt{
		{Aktion: "create", Wer: "host"},
		{Aktion: "join", Wer: "alle"},
		{Aktion: "start", Wer: "alle"},
	}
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

// --- Gemeinsame Spielvorbereitung: Einstellungen pruefen und erklaeren --------

func feldWertGleich(a, b any) bool {
	return strings.EqualFold(strings.TrimSpace(fmt.Sprint(a)), strings.TrimSpace(fmt.Sprint(b)))
}

// feldWertText liefert die lesbare Beschriftung eines Auswahlwerts.
func feldWertText(f SpielFeld, wert any) string {
	for _, w := range f.Werte {
		if feldWertGleich(w.Wert, wert) {
			if w.Text != "" {
				return w.Text
			}
			return fmt.Sprint(w.Wert)
		}
	}
	return fmt.Sprint(wert)
}

// feldWertKanonisch prueft einen Wert gegen die Felddefinition und liefert ihn
// in der Schreibweise der Spieleliste (Zahl bleibt Zahl, Text bleibt Text).
func feldWertKanonisch(f SpielFeld, wert any) (any, bool) {
	switch strings.ToLower(strings.TrimSpace(f.Typ)) {
	case "zahl":
		var n int
		switch v := wert.(type) {
		case float64:
			if v != float64(int(v)) {
				return nil, false
			}
			n = int(v)
		case int:
			n = v
		case string:
			z, err := strconv.Atoi(strings.TrimSpace(v))
			if err != nil {
				return nil, false
			}
			n = z
		default:
			return nil, false
		}
		if f.Min != 0 && n < f.Min {
			return nil, false
		}
		if f.Max != 0 && n > f.Max {
			return nil, false
		}
		if len(f.Werte) > 0 {
			for _, w := range f.Werte {
				if feldWertGleich(w.Wert, n) {
					return w.Wert, true
				}
			}
			return nil, false
		}
		return n, true
	default:
		for _, w := range f.Werte {
			if feldWertGleich(w.Wert, wert) {
				return w.Wert, true
			}
		}
		return nil, false
	}
}

// standardWert eines Feldes, falls der Spielleiter nichts waehlt.
func feldStandard(f SpielFeld, optionen map[string]any) any {
	if f.Standard != nil {
		return f.Standard
	}
	if optionen != nil {
		if w, ok := optionen[f.Schluessel]; ok {
			if k, ok2 := feldWertKanonisch(f, w); ok2 {
				return k
			}
		}
	}
	if len(f.Werte) > 0 {
		return f.Werte[0].Wert
	}
	return nil
}

// EinstellungenNormalisieren prueft die Auswahl des Spielleiters gegen die
// Felder der Spieleliste. Unbekannte Felder oder ungueltige Werte werden
// abgelehnt, damit kein Spiel still mit einem anderen Wert startet.
func EinstellungenNormalisieren(spiel string, eingabe map[string]any) (map[string]any, string) {
	v, ok := vertragFuer(spiel)
	if !ok || len(v.Felder) == 0 {
		if len(eingabe) == 0 {
			return map[string]any{}, ""
		}
		// Ohne Feldbeschreibung nur die vom Spiel selbst hinterlegten Optionen
		// zulassen (alte Registerstaende).
		out := map[string]any{}
		for k, w := range eingabe {
			if _, da := v.Optionen[k]; da {
				out[k] = w
				continue
			}
			return nil, "Diese Einstellung gibt es für dieses Spiel nicht: " + k
		}
		return out, ""
	}
	// Gebraeuchliche Kurzformen aus aelteren Aufrufern auf die Feldnamen legen.
	roh := map[string]any{}
	for k, w := range eingabe {
		roh[k] = w
	}
	if spiel == "paare" {
		if w, da := roh["art"]; da {
			if _, hat := roh["kind"]; !hat {
				roh["kind"] = w
			}
		}
		if w, da := roh["paare"]; da {
			if _, hat := roh["pairs"]; !hat {
				roh["pairs"] = w
			}
		}
	}
	erlaubt := map[string]bool{}
	out := map[string]any{}
	for _, f := range v.Felder {
		erlaubt[f.Schluessel] = true
		wert, da := roh[f.Schluessel]
		if !da {
			wert = feldStandard(f, v.Optionen)
		}
		if wert == nil {
			continue
		}
		k, gueltig := feldWertKanonisch(f, wert)
		if !gueltig {
			return nil, "Ungültiger Wert für " + f.Label + "."
		}
		out[f.Schluessel] = k
	}
	for k := range roh {
		if !erlaubt[k] {
			if spiel == "paare" && (k == "art" || k == "paare") {
				continue
			}
			return nil, "Diese Einstellung gibt es für dieses Spiel nicht: " + k
		}
	}
	return out, ""
}

// EinstellungenZusammenfassung ist die verstaendliche Kurzfassung fuer die
// Einladung im Chat.
// spielerzahlEinstellung prueft, ob die gewaehlte Spielerzahl zur gewaehlten
// Einstellung passt. Halma erlaubt je Brettform unterschiedliche Zahlen.
func spielerzahlEinstellung(spiel string, anzahl int, gewaehlt map[string]any) string {
	if spiel == "halma" {
		variante := strings.ToLower(strings.TrimSpace(fmt.Sprint(gewaehlt["variante"])))
		if variante == "stern" {
			switch anzahl {
			case 2, 3, 4, 6:
				return ""
			}
			return "Für Sternhalma sind 2, 3, 4 oder 6 Spieler erlaubt."
		}
		switch anzahl {
		case 2, 4:
			return ""
		}
		return "Für Klassisches Halma sind 2 oder 4 Spieler erlaubt."
	}
	return ""
}

func EinstellungenZusammenfassung(spiel string, gewaehlt map[string]any) string {
	v, ok := vertragFuer(spiel)
	if !ok {
		return ""
	}
	teile := []string{}
	for _, f := range v.Felder {
		wert, da := gewaehlt[f.Schluessel]
		if !da {
			wert = feldStandard(f, v.Optionen)
		}
		if wert == nil {
			continue
		}
		teile = append(teile, f.Label+": "+feldWertText(f, wert))
	}
	return strings.Join(teile, " · ")
}

// EinstellungenRumpf baut den Anfrage-Rumpf fuer einen automatischen
// Spielstart: Standardwerte des Spiels, dann die Auswahl des Spielleiters.
func EinstellungenRumpf(spiel, id string, gewaehlt map[string]any) map[string]any {
	rumpf := eintrittsRumpf(spiel, id)
	for k, w := range gewaehlt {
		rumpf[k] = w
	}
	// Paare finden kennt die Felder kind/pairs direkt; aeltere Aufrufer nutzen
	// art/paare. Beide Schreibweisen werden durchgereicht.
	if spiel == "paare" {
		if w, da := rumpf["kind"]; da {
			rumpf["kind"] = w
		}
		if w, da := rumpf["pairs"]; da {
			rumpf["pairs"] = w
		}
	}
	return rumpf
}

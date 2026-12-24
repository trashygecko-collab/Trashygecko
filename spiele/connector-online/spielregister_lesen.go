package main

// Gemeinsame Einlesegrundlage für die zentrale Spieleliste
// (spiele/multiplayer-register.js).
//
// Die Datei ist die einzige Quelle der Spielmetadaten. Diese Datei liest sie
// für alle Verbraucher gleich ein:
//
//	registerObjekt   schneidet das unveränderte JSON-Objekt hinter
//	                 window.TGMultiplayer = … aus (für /api/spiele)
//	registerParsen   liest das JSON-Objekt in Register (ohne Schemaprüfung)
//	registerPruefen  prüft Stand, Kategorien und Spieleinträge
//	registerEinlesen = registerParsen + registerPruefen
//
// Die eine geprüfte Instanz für die API hält registerAktuell() in
// spielregister.go; /api/spiele und /api/vertrag lesen daraus.
// Die kleinen Kennzeichen-Abfragen (online-Sperre, Mindestspielerzahl) nutzen
// registerParsen, damit sie weiterhin auch kurze Register-Auszüge lesen.

import (
	"encoding/json"
	"fmt"
	"strings"
)

// RegisterKategorie ist eine Kategorie aus "kategorien".
type RegisterKategorie struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Text string `json:"text"`
}

// RegisterSpiel ist ein Eintrag aus "spiele". Die Defaults für profil,
// eintritt und api setzt erst die Umwandlung in einen Spielvertrag.
type RegisterSpiel struct {
	ID         string         `json:"id"`
	Name       string         `json:"name"`
	Kat        string         `json:"kat"`
	Pfad       string         `json:"pfad"`
	API        string         `json:"api"`
	Min        int            `json:"min"`
	Max        int            `json:"max"`
	Art        string         `json:"art"`
	Profil     string         `json:"profil"`
	Eintritt   string         `json:"eintritt"`
	FensterAPI string         `json:"fensterApi"`
	Online     *bool          `json:"online"`
	Text       string         `json:"text"`
	Optionen   map[string]any `json:"einstellungen"`
	Felder     []SpielFeld    `json:"felder"`
}

// Register ist der vollständige Inhalt von spiele/multiplayer-register.js.
type Register struct {
	Stand      string              `json:"stand"`
	Kategorien []RegisterKategorie `json:"kategorien"`
	Spiele     []RegisterSpiel     `json:"spiele"`
}

// registerFehler ist ein Fehler aus der Spieleliste.
type registerFehler string

func (f registerFehler) Error() string { return string(f) }

// Fehlerarten der gemeinsamen Registerdatei. Sie unterscheiden, welche
// Antwort ein API-Aufruf bei ungültigen Daten bekommt.
const (
	errKeinRegister          = registerFehler("Spieleliste nicht lesbar")
	errRegisterNichtGefunden = registerFehler("Spieleliste nicht gefunden")
	errRegisterNichtLesbar   = registerFehler("Spieleliste kann nicht gelesen werden")
	errRegisterJSON          = registerFehler("Spieleliste ist kein gültiges JSON")
	errRegisterUngueltig     = registerFehler("Spieleliste ungültig")
)

// registerObjekt schneidet das JSON-Objekt aus window.TGMultiplayer = { … };
// aus. Die schließende Klammer wird über die Klammertiefe gesucht; Klammern
// in Zeichenketten zählen nicht. Der zurückgegebene Text ist das unveränderte
// JSON-Objekt.
func registerObjekt(text string) (string, error) {
	i := strings.Index(text, "window.TGMultiplayer")
	if i < 0 {
		return "", errKeinRegister
	}
	rest := text[i:]
	if gleich := strings.Index(rest, "="); gleich >= 0 {
		rest = rest[gleich+1:]
	}
	start := strings.Index(rest, "{")
	if start < 0 {
		return "", errKeinRegister
	}
	tiefe := 0
	inText := false
	maskiert := false
	for pos := start; pos < len(rest); pos++ {
		c := rest[pos]
		if inText {
			switch {
			case maskiert:
				maskiert = false
			case c == '\\':
				maskiert = true
			case c == '"':
				inText = false
			}
			continue
		}
		switch c {
		case '"':
			inText = true
		case '{':
			tiefe++
		case '}':
			tiefe--
			if tiefe == 0 {
				return strings.TrimSpace(rest[start : pos+1]), nil
			}
		}
	}
	return "", errKeinRegister
}

// registerParsen liest die Spieleliste, ohne die Pflichtfelder zu prüfen.
func registerParsen(text string) (Register, error) {
	objekt, err := registerObjekt(text)
	if err != nil {
		return Register{}, err
	}
	return registerAusObjekt(objekt)
}

// registerAusObjekt liest ein bereits ausgeschnittenes JSON-Objekt.
func registerAusObjekt(objekt string) (Register, error) {
	var r Register
	if err := json.Unmarshal([]byte(objekt), &r); err != nil {
		return Register{}, fmt.Errorf("%w: %v", errRegisterJSON, err)
	}
	return r, nil
}

// registerEinlesen liest die Spieleliste und prüft sie vollständig. Der
// zurückgegebene Fehler nennt jedes gefundene Problem mit Kategorie bzw. Spiel.
func registerEinlesen(text string) (Register, error) {
	r, err := registerParsen(text)
	if err != nil {
		return Register{}, err
	}
	if err := registerPruefen(r); err != nil {
		return Register{}, err
	}
	return r, nil
}

// registerPruefen prüft die Pflichtfelder, Wertebereiche und Beziehungen der
// Spieleliste. Alle Probleme werden gesammelt und gemeinsam gemeldet.
func registerPruefen(r Register) error {
	var probleme []string
	add := func(format string, args ...any) {
		probleme = append(probleme, fmt.Sprintf(format, args...))
	}

	if strings.TrimSpace(r.Stand) == "" {
		add(`Pflichtfeld "stand" fehlt`)
	}
	if len(r.Kategorien) == 0 {
		add(`keine Kategorien ("kategorien" fehlt oder ist leer)`)
	}
	katIDs := map[string]bool{}
	for i, k := range r.Kategorien {
		bez := fmt.Sprintf("Kategorie #%d", i+1)
		if strings.TrimSpace(k.ID) != "" {
			bez = fmt.Sprintf("Kategorie %q", k.ID)
		}
		if strings.TrimSpace(k.ID) == "" {
			add(`%s: Pflichtfeld "id" fehlt`, bez)
		} else if katIDs[k.ID] {
			add(`%s: doppelte Kategorie-ID`, bez)
		}
		katIDs[k.ID] = true
		if strings.TrimSpace(k.Name) == "" {
			add(`%s: Pflichtfeld "name" fehlt`, bez)
		}
		if strings.TrimSpace(k.Text) == "" {
			add(`%s: Pflichtfeld "text" fehlt`, bez)
		}
	}

	if len(r.Spiele) == 0 {
		add(`keine Spiele ("spiele" fehlt oder ist leer)`)
	}
	ids := map[string]bool{}
	proKat := map[string]int{}
	for i, s := range r.Spiele {
		bez := fmt.Sprintf("Spiel #%d", i+1)
		if strings.TrimSpace(s.ID) != "" {
			bez = fmt.Sprintf("Spiel %q", s.ID)
		}
		if strings.TrimSpace(s.ID) == "" {
			add(`%s: Pflichtfeld "id" fehlt`, bez)
		} else if ids[s.ID] {
			add(`%s: doppelte Kennung`, bez)
		}
		ids[s.ID] = true

		for _, f := range []struct{ name, wert string }{
			{"name", s.Name}, {"pfad", s.Pfad}, {"art", s.Art}, {"text", s.Text},
		} {
			if strings.TrimSpace(f.wert) == "" {
				add(`%s: Pflichtfeld %q fehlt`, bez, f.name)
			}
		}
		if strings.TrimSpace(s.Kat) == "" {
			add(`%s: Pflichtfeld "kat" fehlt`, bez)
		} else if !katIDs[s.Kat] {
			add(`%s: unbekannte Kategorie %q`, bez, s.Kat)
		} else {
			proKat[s.Kat]++
		}
		if s.Pfad != "" && !strings.HasPrefix(s.Pfad, "/spiele/") {
			add(`%s: Pfad %q liegt nicht unter /spiele/`, bez, s.Pfad)
		}
		if s.Art != "" && s.Art != "tisch" && s.Art != "einladung" && s.Art != "gemeinsam" {
			add(`%s: unbekannte Art %q (erlaubt: tisch, einladung, gemeinsam)`, bez, s.Art)
		}
		if s.Profil != "" && !profilGueltig(s.Profil) {
			add(`%s: unbekanntes Profil %q (erlaubt: runde, echtzeit)`, bez, s.Profil)
		}
		if s.Eintritt != "" && !eintrittGueltig(s.Eintritt) {
			add(`%s: unbekannte Eintrittsart %q (erlaubt: standard, einladung, gemeinsam)`, bez, s.Eintritt)
		}
		if s.Min < 1 {
			add(`%s: "min" muss mindestens 1 sein (ist %d)`, bez, s.Min)
		}
		if s.Max < 1 {
			add(`%s: Pflichtfeld "max" fehlt oder ist ungültig (ist %d)`, bez, s.Max)
		} else if s.Max < s.Min {
			add(`%s: "max" (%d) ist kleiner als "min" (%d)`, bez, s.Max, s.Min)
		}

		feldKeys := map[string]bool{}
		for j, f := range s.Felder {
			fbez := fmt.Sprintf("%s, Feld #%d", bez, j+1)
			if strings.TrimSpace(f.Schluessel) != "" {
				fbez = fmt.Sprintf("%s, Feld %q", bez, f.Schluessel)
			}
			if strings.TrimSpace(f.Schluessel) == "" {
				add(`%s: Pflichtfeld "schluessel" fehlt`, fbez)
			} else if feldKeys[f.Schluessel] {
				add(`%s: doppelter Feld-Schlüssel`, fbez)
			}
			feldKeys[f.Schluessel] = true
			if strings.TrimSpace(f.Label) == "" {
				add(`%s: Pflichtfeld "label" fehlt`, fbez)
			}
			switch strings.ToLower(strings.TrimSpace(f.Typ)) {
			case "wahl":
				if len(f.Werte) == 0 {
					add(`%s: Typ "wahl" braucht "werte"`, fbez)
				}
			case "zahl":
			default:
				add(`%s: unbekannter Typ %q (erlaubt: wahl, zahl)`, fbez, f.Typ)
			}
		}
	}

	for _, k := range r.Kategorien {
		if k.ID != "" && proKat[k.ID] == 0 {
			add(`Kategorie %q hat kein Spiel`, k.ID)
		}
	}
	if len(probleme) > 0 {
		return registerFehler(strings.Join(probleme, "; "))
	}
	return nil
}

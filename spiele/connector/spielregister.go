package main

// Rückfall für die Spielauswahl: Die Seite holt ihre Liste aus
// /spiele/multiplayer-register.js. Kommt dieses Skript im Browser nicht an
// (404, Netzfehler, blockiert), fragt der Connector /api/spiele – dieser
// Handler liest dieselbe Datei und gibt ihr JSON-Objekt unverändert zurück.
// Es bleibt also bei einer einzigen Liste; der Server ist nur eine zweite Tür
// dahinter. Fehlt die Datei wirklich, antwortet er mit 404 und die Seite zeigt
// den Grund an, statt eine leere Auswahl zu lassen.
//
// Die Datei wird genau einmal eingelesen und geprüft (registerAktuell);
// /api/spiele, /api/vertrag und die Online-Sperre nutzen dieselbe Instanz.

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// registerDatei sucht /spiele/multiplayer-register.js neben der Seite.
func registerDatei() (string, error) {
	var kandidaten []string
	if home != "" {
		kandidaten = append(kandidaten, filepath.Join(home, "spiele", "multiplayer-register.js"))
	}
	if hier, err := os.Getwd(); err == nil {
		kandidaten = append(kandidaten,
			filepath.Join(hier, "..", "multiplayer-register.js"),
			filepath.Join(hier, "spiele", "multiplayer-register.js"),
			filepath.Join(hier, "multiplayer-register.js"))
	}
	for _, k := range kandidaten {
		if info, err := os.Stat(k); err == nil && !info.IsDir() {
			return k, nil
		}
	}
	return "", errRegisterNichtGefunden
}

// registerDaten ist die eine eingelesene und geprüfte Registrierung. Aus ihr
// bedienen sich /api/spiele (Objekt), /api/vertrag (Vertraege) und die
// Online-Sperre (Inhalt).
type registerDaten struct {
	Pfad      string
	Inhalt    Register
	Objekt    string
	Vertraege []Spielvertrag
}

var (
	registerMu      sync.Mutex
	registerCache   *registerDaten
	registerQuelle  string
	registerStand   time.Time
	registerGroesse int64
)

// registerAktuell liefert die eine geprüfte Registrierung. Sie wird nur neu
// gelesen, wenn sich Pfad, Änderungszeit oder Größe der Datei geändert haben.
func registerAktuell() (*registerDaten, error) {
	pfad, err := registerDatei()
	if err != nil {
		return nil, err
	}
	info, err := os.Stat(pfad)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", errRegisterNichtLesbar, err)
	}
	registerMu.Lock()
	defer registerMu.Unlock()
	if registerCache != nil && pfad == registerQuelle &&
		info.ModTime().Equal(registerStand) && info.Size() == registerGroesse {
		return registerCache, nil
	}
	roh, err := os.ReadFile(pfad)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", errRegisterNichtLesbar, err)
	}
	objekt, err := registerObjekt(string(roh))
	if err != nil {
		return nil, err
	}
	inhalt, err := registerAusObjekt(objekt)
	if err != nil {
		return nil, err
	}
	if err := registerPruefen(inhalt); err != nil {
		return nil, fmt.Errorf("%w: %v", errRegisterUngueltig, err)
	}
	daten := &registerDaten{
		Pfad:      pfad,
		Inhalt:    inhalt,
		Objekt:    objekt,
		Vertraege: vertraegeAusRegister(inhalt),
	}
	registerCache = daten
	registerQuelle = pfad
	registerStand = info.ModTime()
	registerGroesse = info.Size()
	return daten, nil
}

// spieleFehler antwortet mit {"fehler": text} als Fehlerkörper.
func spieleFehler(w http.ResponseWriter, status int, text string) {
	b, _ := json.Marshal(map[string]string{"fehler": text})
	http.Error(w, string(b), status)
}

// spielRegister liefert { kategorien, spiele } als JSON aus der einen
// geprüften Registerinstanz. Ausgegeben wird das unveränderte JSON-Objekt der
// Registerdatei.
func spielRegister(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	daten, err := registerAktuell()
	if err != nil {
		switch {
		case errors.Is(err, errRegisterNichtGefunden):
			spieleFehler(w, http.StatusNotFound, "Spieleliste nicht gefunden")
		case errors.Is(err, errRegisterNichtLesbar):
			spieleFehler(w, http.StatusInternalServerError, "Spieleliste nicht lesbar")
		case errors.Is(err, errKeinRegister):
			spieleFehler(w, http.StatusInternalServerError, "Spieleliste hat ein unerwartetes Format")
		case errors.Is(err, errRegisterJSON):
			spieleFehler(w, http.StatusInternalServerError, "Spieleliste ist kein gültiges JSON")
		case errors.Is(err, errRegisterUngueltig):
			spieleFehler(w, http.StatusInternalServerError, err.Error())
		default:
			spieleFehler(w, http.StatusInternalServerError, "Spieleliste nicht lesbar")
		}
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	if _, err := io.WriteString(w, daten.Objekt); err != nil {
		return
	}
}

// spielOhneOnlineAus liest das Kennzeichen aus dem Registertext (über die
// gemeinsame Einlesegrundlage). Der zweite Rückgabewert sagt, ob das Spiel
// überhaupt gefunden wurde. Fehlt "online", gilt das Spiel wie bisher als
// onlinefähig.
func spielOhneOnlineAus(text, name string) (bool, bool) {
	reg, err := registerParsen(text)
	if err != nil {
		return false, false
	}
	return spielOhneOnlineIn(reg, name)
}

// spielOhneOnlineIn prüft das Kennzeichen in einer bereits gelesenen Liste.
func spielOhneOnlineIn(reg Register, name string) (bool, bool) {
	for _, s := range reg.Spiele {
		if s.ID != name && s.API != name {
			continue
		}
		return s.Online != nil && !*s.Online, true
	}
	return false, false
}

// spielOhneOnline beantwortet dieselbe Frage anhand der einen geprüften
// Registerinstanz. Wird bei create/join mitgeschickt: Eine ausgeblendete
// Schaltfläche allein wäre keine Sperre, ein direkter Aufruf muss ebenso
// scheitern.
func spielOhneOnline(name string) bool {
	if name == "" {
		return false
	}
	daten, err := registerAktuell()
	if err != nil {
		return false
	}
	ohne, _ := spielOhneOnlineIn(daten.Inhalt, name)
	return ohne
}

// spielAusPfad macht aus "/api/skyjo" die Kennung "skyjo".
func spielAusPfad(pfad string) string {
	if !strings.HasPrefix(pfad, "/api/") {
		return ""
	}
	name := strings.TrimPrefix(pfad, "/api/")
	if i := strings.IndexAny(name, "/?"); i >= 0 {
		name = name[:i]
	}
	return name
}

// spielMinAus liest die erforderliche Spielerzahl eines Spiels aus dem
// Registertext (über die gemeinsame Einlesegrundlage). 0 bedeutet: kein
// Eintrag gefunden.
func spielMinAus(text, name string) int {
	reg, err := registerParsen(text)
	if err != nil {
		return 0
	}
	for _, s := range reg.Spiele {
		if s.ID == name || s.API == name {
			return s.Min
		}
	}
	return 0
}

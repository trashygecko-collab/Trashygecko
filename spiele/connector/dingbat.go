package main

// Dingbat im Connector: Spielebibliothek, ROM-Auslieferung und das
// Signalisierungs-Rendezvous für das Link-Kabel.
//
// Bewusst nah am bestehenden Connector:
//   - Identität und Raum kommen aus withIdentity (kennung, raumAusKontext).
//     Ein Signalisierungs-Socket entsteht nur für einen Spieler, der wirklich
//     in diesem Raum sitzt.
//   - Der WebSocket ist derselbe hauseigene (wsAufwerten/wsVerbindung), es
//     kommt kein Fremdpaket dazu.
//   - Das Rendezvous ist bewusst klein: nach dem Paaren wandern nur sdp/ice
//     durch den Server, mit einem harten Byte-Budget. Spiel-, Speicher- und
//     ROM-Daten laufen direkt über den WebRTC-Datenkanal der Browser.
//
// Die ROMs liegen außerhalb des Repos (Urheberrecht): Standard ist
// <Homepage>/spiele/retro/dingbat/roms, überschreibbar mit TG_DINGBAT_ROMS.
// Die Titelzuordnung darf auch neben dem ROM-Ordner liegen
// (<Homepage>/spiele/retro/dingbat/bibliothek.json) oder mit TG_DINGBAT_BIBLIOTHEK
// auf eine eigene Datei zeigen. So behält ein Datenträger auf dem Server die
// Titel, auch wenn die ROMs woanders liegen.

import (
	"archive/zip"
	"encoding/base64"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	dingbatPraefix       = "spiele/retro/dingbat"
	dingbatMaxRelay      = 256 * 1024
	dingbatWarteFrist    = 10 * time.Minute
	dingbatMaxRomGroesse = 64 << 20
	dingbatKopfLaenge    = 0x150
	dingbatSignalMinZeit = 3 * time.Second
)

var (
	dingbatRomExt = []string{".gb", ".gbc", ".sgb", ".gba"}
	dingbatArchiv = []string{".7z", ".rar", ".tar", ".gz", ".bz2", ".xz"}
)

// dingbatRomOrdner liefert den Ordner mit den ROMs. Er liegt nie im Repo.
func dingbatRomOrdner() string {
	if p := strings.TrimSpace(os.Getenv("TG_DINGBAT_ROMS")); p != "" {
		if abs, err := filepath.Abs(p); err == nil {
			return abs
		}
		return p
	}
	if home == "" {
		return ""
	}
	return filepath.Join(home, "spiele", "retro", "dingbat", "roms")
}

// DingbatSpiel ist eine Karte der Spieleliste. Die Feldnamen sind dieselben wie
// im Testprojekt (games/skipped), damit beide Seiten dieselbe Anzeige nutzen.
type DingbatSpiel struct {
	ID      string `json:"id"`
	Datei   string `json:"file"`
	Ordner  string `json:"folder"`
	Archiv  string `json:"archive"`
	System  string `json:"system"`
	Groesse int64  `json:"size"`
	Titel   string `json:"titel"`
}

// dingbatEintrag ist der einzige Inhalt, den die Spieleliste nach aussen gibt:
// Kennung, Anzeigename, System und Groesse. Datei- und Archivnamen bleiben
// drin, damit niemand aus der Liste einen Pfad ableiten kann.
type dingbatEintrag struct {
	ID      string `json:"id"`
	Titel   string `json:"titel"`
	System  string `json:"system"`
	Groesse int64  `json:"groesse"`
}

// dingbatBibliothekPfad sucht die Datei mit der Titelzuordnung. Reihenfolge:
//  1. TG_DINGBAT_BIBLIOTHEK (direkter Dateipfad)
//  2. bibliothek.json im ROM-Ordner
//  3. bibliothek.json neben dem ROM-Ordner (spiele/retro/dingbat/bibliothek.json)
//  4. <Homepage>/spiele/retro/dingbat/bibliothek.json
//
// Fehlt überall eine Datei, kommt ein leerer Pfad zurück.
func dingbatBibliothekPfad() string {
	if p := strings.TrimSpace(os.Getenv("TG_DINGBAT_BIBLIOTHEK")); p != "" {
		if abs, err := filepath.Abs(p); err == nil {
			return abs
		}
		return p
	}
	kandidaten := []string{}
	if ordner := dingbatRomOrdner(); ordner != "" {
		kandidaten = append(kandidaten, filepath.Join(ordner, "bibliothek.json"))
		kandidaten = append(kandidaten, filepath.Join(filepath.Dir(ordner), "bibliothek.json"))
	}
	if home != "" {
		kandidaten = append(kandidaten, filepath.Join(home, "spiele", "retro", "dingbat", "bibliothek.json"))
	}
	for _, p := range kandidaten {
		if info, err := os.Stat(p); err == nil && !info.IsDir() {
			return p
		}
	}
	return ""
}

// dingbatBibliothekTitel liest die interne Zuordnung neutrale Datei -> Spiel
// aus der Datei von dingbatBibliothekPfad. Fehlt sie, bleibt der Dateiname ohne
// Endung der Anzeigename.
func dingbatBibliothekTitel() map[string]string {
	titel := map[string]string{}
	pfad := dingbatBibliothekPfad()
	if pfad == "" {
		return titel
	}
	roh, err := os.ReadFile(pfad)
	if err != nil {
		return titel
	}
	var eintraege map[string]struct {
		Titel string `json:"titel"`
	}
	if json.Unmarshal(roh, &eintraege) != nil {
		return titel
	}
	for name, e := range eintraege {
		if strings.TrimSpace(e.Titel) != "" {
			titel[strings.ToLower(name)] = e.Titel
		}
	}
	return titel
}

func dingbatAnzeigename(datei string, titel map[string]string) string {
	if t, ok := titel[strings.ToLower(datei)]; ok {
		return t
	}
	base := path.Base(datei)
	return strings.TrimSuffix(base, path.Ext(base))
}

type dingbatUebersprungen struct {
	Datei string `json:"file"`
	Grund string `json:"reason"`
}

func dingbatEndung(name string) string {
	return strings.ToLower(path.Ext(name))
}

func dingbatIstRom(name string) bool {
	e := dingbatEndung(name)
	for _, x := range dingbatRomExt {
		if e == x {
			return true
		}
	}
	return false
}

func dingbatIstArchiv(name string) bool {
	e := dingbatEndung(name)
	for _, x := range dingbatArchiv {
		if e == x {
			return true
		}
	}
	return false
}

// dingbatKennung packt Datei und Archiv-Eintrag in eine unumkehrbar
// aussehende, aber rein lesbare Kennung (wie im Testprojekt).
func dingbatKennung(rel, eintrag string) string {
	roh, _ := json.Marshal([2]string{rel, eintrag})
	return base64.RawURLEncoding.EncodeToString(roh)
}

func dingbatEntpackeKennung(id string) (string, string, bool) {
	roh, err := base64.RawURLEncoding.DecodeString(id)
	if err != nil {
		return "", "", false
	}
	var teile [2]string
	if json.Unmarshal(roh, &teile) != nil {
		return "", "", false
	}
	if teile[0] == "" {
		return "", "", false
	}
	return teile[0], teile[1], true
}

// dingbatSystem rät das System aus dem ROM-Kopf, nicht aus dem Namen.
func dingbatSystem(kopf []byte, name string) string {
	if dingbatEndung(name) == ".gba" {
		return "GBA"
	}
	if len(kopf) > 0x143 {
		cgb := kopf[0x143]
		if cgb == 0x80 || cgb == 0xC0 {
			return "GBC"
		}
		return "GB"
	}
	if len(kopf) >= 0xb3 && kopf[0xb2] == 0x96 {
		return "GBA"
	}
	if len(kopf) >= 0x108 && kopf[0x104] == 0xce && kopf[0x105] == 0xed && kopf[0x106] == 0x66 && kopf[0x107] == 0x66 {
		return "GB"
	}
	return "?"
}

func dingbatKopf(datei string) []byte {
	f, err := os.Open(datei)
	if err != nil {
		return nil
	}
	defer f.Close()
	b := make([]byte, dingbatKopfLaenge)
	n, _ := io.ReadFull(f, b)
	return b[:n]
}

func dingbatKopfAusArchiv(f *zip.File) []byte {
	r, err := f.Open()
	if err != nil {
		return nil
	}
	defer r.Close()
	b := make([]byte, dingbatKopfLaenge)
	n, _ := io.ReadFull(r, b)
	return b[:n]
}

func dingbatDateienSammeln(basis string) ([]string, error) {
	var out []string
	err := filepath.Walk(basis, func(p string, info os.FileInfo, err error) error {
		if err != nil {
			return nil
		}
		if info.IsDir() {
			return nil
		}
		rel, relErr := filepath.Rel(basis, p)
		if relErr != nil {
			return nil
		}
		out = append(out, filepath.ToSlash(rel))
		return nil
	})
	return out, err
}

var dingbatRomWarnung sync.Once

// dingbatRomOrdnerWarnen schreibt einmal ins Protokoll, wenn der ROM-Ordner
// fehlt. Ohne diese Zeile bleibt die Spieleliste still leer.
func dingbatRomOrdnerWarnen(basis string, err error) {
	dingbatRomWarnung.Do(func() {
		log.Printf("Dingbat: ROM-Ordner %q nicht lesbar (%v) – die Spieleliste bleibt leer.", basis, err)
	})
}

// dingbatBibliothek liest lose ROMs (auch in Unterordnern) und ROMs aus ZIPs.
func dingbatBibliothek() ([]DingbatSpiel, []dingbatUebersprungen) {
	spiele := []DingbatSpiel{}
	uebersprungen := []dingbatUebersprungen{}
	basis := dingbatRomOrdner()
	if basis == "" {
		return spiele, uebersprungen
	}
	dateien, err := dingbatDateienSammeln(basis)
	if err != nil {
		dingbatRomOrdnerWarnen(basis, err)
		return spiele, uebersprungen
	}
	titel := dingbatBibliothekTitel()
	for _, rel := range dateien {
		voll := filepath.Join(basis, filepath.FromSlash(rel))
		ordner := path.Dir(rel)
		if ordner == "." {
			ordner = ""
		}
		if dingbatIstRom(rel) {
			info, statErr := os.Stat(voll)
			if statErr != nil {
				continue
			}
			spiele = append(spiele, DingbatSpiel{
				ID:      dingbatKennung(rel, ""),
				Datei:   path.Base(rel),
				Ordner:  ordner,
				System:  dingbatSystem(dingbatKopf(voll), rel),
				Groesse: info.Size(),
				Titel:   dingbatAnzeigename(rel, titel),
			})
			continue
		}
		if dingbatEndung(rel) != ".zip" {
			if dingbatIstArchiv(rel) {
				uebersprungen = append(uebersprungen, dingbatUebersprungen{rel, "Archivart nicht unterstuetzt"})
			}
			continue
		}
		zr, zipErr := zip.OpenReader(voll)
		if zipErr != nil {
			uebersprungen = append(uebersprungen, dingbatUebersprungen{rel, "ZIP nicht lesbar: " + zipErr.Error()})
			continue
		}
		gefunden := 0
		for _, f := range zr.File {
			if f.FileInfo().IsDir() || !dingbatIstRom(f.Name) {
				continue
			}
			gefunden++
			spiele = append(spiele, DingbatSpiel{
				ID:      dingbatKennung(rel, f.Name),
				Datei:   path.Base(f.Name),
				Ordner:  ordner,
				Archiv:  path.Base(rel),
				System:  dingbatSystem(dingbatKopfAusArchiv(f), f.Name),
				Groesse: int64(f.UncompressedSize64),
				Titel:   dingbatAnzeigename(rel, titel),
			})
		}
		zr.Close()
		if gefunden == 0 {
			uebersprungen = append(uebersprungen, dingbatUebersprungen{rel, "kein GB-/GBC-/GBA-ROM im Archiv"})
		}
	}
	rang := map[string]int{"GB": 0, "GBC": 1, "GBA": 2, "?": 3}
	sort.SliceStable(spiele, func(i, j int) bool {
		if rang[spiele[i].System] != rang[spiele[j].System] {
			return rang[spiele[i].System] < rang[spiele[j].System]
		}
		if strings.ToLower(spiele[i].Titel) != strings.ToLower(spiele[j].Titel) {
			return strings.ToLower(spiele[i].Titel) < strings.ToLower(spiele[j].Titel)
		}
		return spiele[i].ID < spiele[j].ID
	})
	return spiele, uebersprungen
}

// dingbatRomBytes liefert genau das gewählte ROM, auch aus einem ZIP.
func dingbatRomBytes(id string) ([]byte, bool) {
	basis := dingbatRomOrdner()
	if basis == "" {
		return nil, false
	}
	rel, eintrag, ok := dingbatEntpackeKennung(id)
	if !ok {
		// Alter Weg: reiner Dateiname im ROM-Ordner.
		rel, eintrag = id, ""
	}
	voll := filepath.Join(basis, filepath.FromSlash(rel))
	// Kein Ausbruch aus dem ROM-Ordner.
	if r, err := filepath.Rel(basis, voll); err != nil || strings.HasPrefix(r, "..") {
		return nil, false
	}
	if eintrag == "" {
		if !dingbatIstRom(rel) {
			return nil, false
		}
		info, err := os.Stat(voll)
		if err != nil || info.Size() > dingbatMaxRomGroesse {
			return nil, false
		}
		b, err := os.ReadFile(voll)
		return b, err == nil
	}
	if dingbatEndung(rel) != ".zip" {
		return nil, false
	}
	zr, err := zip.OpenReader(voll)
	if err != nil {
		return nil, false
	}
	defer zr.Close()
	for _, f := range zr.File {
		if f.Name != eintrag {
			continue
		}
		if int64(f.UncompressedSize64) > dingbatMaxRomGroesse {
			return nil, false
		}
		r, err := f.Open()
		if err != nil {
			return nil, false
		}
		defer r.Close()
		b, err := io.ReadAll(io.LimitReader(r, dingbatMaxRomGroesse))
		return b, err == nil
	}
	return nil, false
}

// ---------------------------------------------------------------- Endpunkte

// dingbatZugang prüft, ob der Aufrufer wirklich in diesem Raum sitzt. Die
// ROMs sind damit nicht frei abrufbar: ohne Raum, Kennung und gültiges Token
// gibt es weder Liste noch Datei. Die Prüfung des Tokens macht withIdentity.
func dingbatZugang(r *http.Request) bool {
	raum := strings.ToUpper(strings.TrimSpace(raumAusKontext(r)))
	id := strings.TrimSpace(kennung(r))
	if raum == "" || id == "" {
		return false
	}
	mu.Lock()
	defer mu.Unlock()
	rm := rooms[raum]
	if rm == nil {
		return false
	}
	_, ok := rm.Players[id]
	return ok
}

// dingbatZugangFehlt antwortet einheitlich: fehlende Angaben sind 401, ein
// fremder oder unbekannter Platz 403.
func dingbatZugangFehlt(w http.ResponseWriter, r *http.Request) {
	if kennung(r) == "" || raumAusKontext(r) == "" {
		http.Error(w, "Bitte zuerst dem Raum beitreten.", http.StatusUnauthorized)
		return
	}
	http.Error(w, "Diese Spielerkennung gehört nicht zu diesem Raum.", http.StatusForbidden)
}

func dingbatRomsHandler(w http.ResponseWriter, r *http.Request) {
	if !dingbatZugang(r) {
		dingbatZugangFehlt(w, r)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	spiele, uebersprungen := dingbatBibliothek()
	liste := make([]dingbatEintrag, 0, len(spiele))
	for _, s := range spiele {
		liste = append(liste, dingbatEintrag{ID: s.ID, Titel: s.Titel, System: s.System, Groesse: s.Groesse})
	}
	_ = json.NewEncoder(w).Encode(map[string]any{
		"games":   liste,
		"skipped": uebersprungen,
	})
}

func dingbatRomHandler(w http.ResponseWriter, r *http.Request) {
	if !dingbatZugang(r) {
		dingbatZugangFehlt(w, r)
		return
	}
	id := strings.TrimPrefix(r.URL.Path, "/api/dingbat/rom/")
	data, ok := dingbatRomBytes(id)
	if !ok {
		http.Error(w, "ROM nicht gefunden", http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Content-Length", itoa(len(data)))
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(data)
}

// ------------------------------------------------------------- Signalisierung

type dingbatKnoten struct {
	ws *wsVerbindung
	id string
}

type dingbatPaar struct {
	host    *dingbatKnoten
	gast    *dingbatKnoten
	relayed int64
	frist   *time.Timer
}

var (
	dingbatMu    sync.Mutex
	dingbatPaare = map[string]*dingbatPaar{}
)

func dingbatSende(k *dingbatKnoten, nachricht map[string]any) {
	if k == nil || k.ws == nil {
		return
	}
	roh, err := json.Marshal(nachricht)
	if err != nil {
		return
	}
	_ = k.ws.text(string(roh))
}

// dingbatPaarSchliessen räumt einen Paarplatz ab. Muss unter dingbatMu laufen.
func dingbatPaarSchliessen(schluessel string) *dingbatPaar {
	p := dingbatPaare[schluessel]
	if p == nil {
		return nil
	}
	if p.frist != nil {
		p.frist.Stop()
	}
	delete(dingbatPaare, schluessel)
	return p
}

// dingbatSignalHandler ist ein WebSocket-Rendezvous je Connector-Raum. Beide
// Spieler öffnen dieselbe Seite im selben Raum; der erste ist host, der zweite
// guest. Der Code, den die Dingbat-Seite sonst tippt, ist hier der Raum.
func dingbatSignalHandler(w http.ResponseWriter, r *http.Request) {
	raum := strings.ToUpper(strings.TrimSpace(raumAusKontext(r)))
	id := strings.TrimSpace(kennung(r))
	if raum == "" || id == "" {
		http.Error(w, "Raum und Spielerkennung fehlen", http.StatusUnauthorized)
		return
	}
	// Nur wer wirklich in diesem Raum sitzt, bekommt einen Signalisierungsplatz.
	mu.Lock()
	imRaum := false
	tisch := r.URL.Query().Get("tisch")
	host := ""
	if rm := rooms[raum]; rm != nil {
		_, imRaum = rm.Players[id]
		if tisch != "" {
			g := rm.Dingbat
			imRaum = imRaum && g != nil && g.ID == tisch && g.Status == "spiel" && c64Sitz(g, id) >= 0
			if imRaum {
				host = g.HostID
			}
		}
	}
	mu.Unlock()
	if !imRaum {
		http.Error(w, "Bitte zuerst dem Raum beitreten.", http.StatusForbidden)
		return
	}
	spiel := strings.TrimSpace(r.URL.Query().Get("spiel"))
	schluessel := raum + "/" + spiel
	if tisch != "" {
		schluessel = raum + "/tisch/" + tisch
	}

	ws, err := wsAufwerten(w, r)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	knoten := &dingbatKnoten{ws: ws, id: id}

	dingbatMu.Lock()
	p := dingbatPaare[schluessel]
	if p == nil {
		p = &dingbatPaar{}
		dingbatPaare[schluessel] = p
	}
	// Ein zweiter Tab desselben Spielers übernimmt seinen Platz; der alte
	// Socket wird still geschlossen (er ist ein Neuladen, kein dritter Spieler).
	if p.host != nil && p.host.id == id {
		alt := p.host
		p.host = knoten
		dingbatMu.Unlock()
		_ = alt.ws.Close()
		dingbatMu.Lock()
	} else if p.gast != nil && p.gast.id == id {
		alt := p.gast
		p.gast = knoten
		dingbatMu.Unlock()
		_ = alt.ws.Close()
		dingbatMu.Lock()
	} else if p.host == nil {
		p.host = knoten
	} else if p.gast == nil {
		p.gast = knoten
	} else {
		dingbatMu.Unlock()
		dingbatSende(knoten, map[string]any{"t": "error", "msg": "Dieser Raum hat schon zwei Spieler am Link-Kabel."})
		_ = ws.Close()
		return
	}

	if p.gast != nil && p.host != nil {
		if p.frist != nil {
			p.frist.Stop()
			p.frist = nil
		}
		if host != "" && p.host.id != host {
			p.host, p.gast = p.gast, p.host
		}
		host, gast := p.host, p.gast
		dingbatMu.Unlock()
		dingbatSende(host, map[string]any{"t": "paired", "role": "host"})
		dingbatSende(gast, map[string]any{"t": "paired", "role": "guest"})
	} else {
		p.frist = time.AfterFunc(dingbatWarteFrist, func() {
			dingbatMu.Lock()
			jetzt := dingbatPaare[schluessel]
			if jetzt == p && p.gast == nil {
				dingbatPaarSchliessen(schluessel)
			}
			dingbatMu.Unlock()
			dingbatSende(knoten, map[string]any{"t": "error", "msg": "Niemand ist beigetreten — bitte erneut versuchen."})
			_ = ws.Close()
		})
		dingbatMu.Unlock()
		dingbatSende(knoten, map[string]any{"t": "waiting"})
	}

	// Ab hier: nur noch SDP/ICE weitergeben. Alles andere wird verworfen.
	for {
		op, daten, leseErr := ws.lesen()
		if leseErr != nil {
			break
		}
		switch op {
		case wsText:
			var nachricht struct {
				T string `json:"t"`
			}
			if json.Unmarshal(daten, &nachricht) != nil {
				continue
			}
			if nachricht.T != "sdp" && nachricht.T != "ice" {
				// rendezvous und alles andere: kein Inhalt für den Server.
				continue
			}
			dingbatMu.Lock()
			ziel := (*dingbatKnoten)(nil)
			jetzt := dingbatPaare[schluessel]
			if jetzt == p && p.gast != nil && p.host != nil {
				p.relayed += int64(len(daten))
				if p.host == knoten {
					ziel = p.gast
				} else if p.gast == knoten {
					ziel = p.host
				}
				if p.relayed > dingbatMaxRelay {
					ziel = nil
					dingbatMu.Unlock()
					dingbatSende(knoten, map[string]any{"t": "error", "msg": "Zu viele Signalisierungsdaten."})
					_ = ws.Close()
					break
				}
			}
			dingbatMu.Unlock()
			if ziel != nil {
				_ = ziel.ws.text(string(daten))
			}
		case wsPing:
			_ = ws.schreiben(wsPong, daten)
		case wsClose:
			_ = ws.schreiben(wsClose, daten)
			_ = ws.Close()
			goto fertig
		}
	}
fertig:
	// Platz freigeben; der andere hört, dass niemand mehr da ist.
	dingbatMu.Lock()
	jetzt := dingbatPaare[schluessel]
	var anderer *dingbatKnoten
	if jetzt == p {
		if p.host == knoten {
			p.host = nil
			anderer = p.gast
		} else if p.gast == knoten {
			p.gast = nil
			anderer = p.host
		}
		if p.host == nil && p.gast == nil {
			dingbatPaarSchliessen(schluessel)
		}
	}
	dingbatMu.Unlock()
	_ = ws.Close()
	if anderer != nil {
		dingbatSende(anderer, map[string]any{"t": "peer-closed"})
		anderer.ws.Close()
	}
}

// dingbatDateien setzt für die Emulator-Dateien die richtigen Köpfe. Go rät
// .wasm unter Windows gern falsch; ohne application/wasm verweigert der
// Browser die Instanz. Dazu no-cache wie bei den Spielseiten.
func dingbatDateien(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/"+dingbatPraefix+"/") {
			switch strings.ToLower(path.Ext(r.URL.Path)) {
			case ".wasm":
				w.Header().Set("Content-Type", "application/wasm")
			case ".mjs", ".js":
				w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
			}
			w.Header().Set("Cache-Control", "no-cache")
			w.Header().Set("Cross-Origin-Opener-Policy", "same-origin-allow-popups")
		}
		next.ServeHTTP(w, r)
	})
}

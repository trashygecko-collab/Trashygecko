package main

// Automatischer Spieleintritt und Spielstart nach Einladung.
//
// Der Ablauf ohne Zwischenschritte:
//   1. Der Gastgeber lädt mit einem Spiel ein (einladung.go, Feld "spiel").
//      Dabei wird der Platz des Gastes im Plan reserviert.
//   2. Der Eingeladene nimmt an: Der Server setzt ihn in denselben privaten
//      Raum, ohne dass er einen Code suchen oder erneut beitreten muss.
//   3. Sobald alle reservierten Spieler ihre Spielseite geladen haben (die
//      Seite meldet sich über /api/partie), legt der Server die Partie über die
//      Spiel-API an und startet sie – kein Klick auf "Bereit" oder "Start".
//
// Der Server kennt dabei keine Regel: Er ruft nur die vorhandenen Aktionen
// create/join/start der Spiel-API auf, mit dem Token des jeweiligen
// Spielers. Lehnt das Spiel den Start ab (zu wenige Spieler, eigene Regel),
// bleibt der Plan offen und nennt den Grund.

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"time"
)

// autoPartie ist der Plan für eine eingeladene Partie. Er hängt am privaten
// Raum; ein Raum ohne Plan verhält sich wie bisher (manueller Ablauf).
type autoPartie struct {
	Spiel        string          `json:"spiel"`
	HostID       string          `json:"hostId"`
	Spieler      []string        `json:"spieler"`      // Reihenfolge: Gastgeber zuerst
	SeiteGeladen map[string]bool `json:"seiteGeladen"` // Spielseite geladen
	Gestartet    bool            `json:"gestartet"`
	Fehler       string          `json:"fehler,omitempty"`
	Stand        string          `json:"stand"`
	Zeit         time.Time       `json:"-"`
}

var autoPartien = map[string]*autoPartie{} // Raumcode → Plan; unter mu

// autoAnlegen erstellt den Plan für einen privaten Raum. Ein vorhandener Plan
// bleibt: Weitere Einladungen erweitern ihn, sie fangen die Partie nicht neu an.
func autoAnlegen(raum, spiel, hostID string) *autoPartie {
	mu.Lock()
	defer mu.Unlock()
	if alt := autoPartien[raum]; alt != nil && !alt.Gestartet {
		return alt
	}
	p := &autoPartie{
		Spiel:        spiel,
		HostID:       hostID,
		Spieler:      []string{hostID},
		SeiteGeladen: map[string]bool{},
		Stand:        "warten",
		Zeit:         time.Now(),
	}
	autoPartien[raum] = p
	return p
}

// autoSpielerHinzu reserviert einen weiteren Platz. Ein bereits eingetragener
// Spieler bleibt einmalig (keine Doppelplätze).
func autoSpielerHinzu(raum, id string) {
	mu.Lock()
	defer mu.Unlock()
	p := autoPartien[raum]
	if p == nil || id == "" || p.Gestartet {
		return
	}
	for _, s := range p.Spieler {
		if s == id {
			return
		}
	}
	p.Spieler = append(p.Spieler, id)
	p.SeiteGeladen[id] = false
}

// autoSpielerEntfernen gibt einen reservierten Platz frei (Ablehnung, Frist).
func autoSpielerEntfernen(raum, id string) (leer bool) {
	mu.Lock()
	defer mu.Unlock()
	p := autoPartien[raum]
	if p == nil {
		return true
	}
	rest := make([]string, 0, len(p.Spieler))
	for _, s := range p.Spieler {
		if s != id {
			rest = append(rest, s)
		}
	}
	p.Spieler = rest
	delete(p.SeiteGeladen, id)
	if len(rest) == 0 {
		delete(autoPartien, raum)
		return true
	}
	return false
}

// autoPlan liefert eine Kopie des Plans (für Antworten).
func autoPlan(raum string) *autoPartie {
	mu.Lock()
	defer mu.Unlock()
	p := autoPartien[raum]
	if p == nil {
		return nil
	}
	k := *p
	k.Spieler = append([]string(nil), p.Spieler...)
	k.SeiteGeladen = map[string]bool{}
	for s, b := range p.SeiteGeladen {
		k.SeiteGeladen[s] = b
	}
	return &k
}

// autoSeiteGeladen meldet die geladene Spielseite eines Spielers. Fremde
// Kennungen und Plätze nach dem Start werden abgewiesen.
func autoSeiteGeladen(raum, id string) *autoPartie {
	mu.Lock()
	p := autoPartien[raum]
	if p == nil {
		mu.Unlock()
		return nil
	}
	gefunden := false
	for _, s := range p.Spieler {
		if s == id {
			gefunden = true
			break
		}
	}
	if !gefunden {
		mu.Unlock()
		return nil
	}
	// Die Seite eines Spielers kann sich auch nach dem Start noch einmal
	// melden (Neuladen, Wiederbeitritt). Die laufende Partie bleibt dann, wie
	// sie ist – der Plan nennt sie weiterhin.
	if p.Gestartet {
		mu.Unlock()
		return autoPlan(raum)
	}
	p.SeiteGeladen[id] = true
	p.Zeit = time.Now()
	mu.Unlock()

	autoStartPruefen(raum)
	return autoPlan(raum)
}

// autoStartPruefen startet, sobald alle reservierten Spielseiten geladen sind und die
// erforderliche Spielerzahl erreicht ist. Mehrfach aufrufbar.
func autoStartPruefen(raum string) {
	mu.Lock()
	p := autoPartien[raum]
	if p == nil || p.Gestartet {
		mu.Unlock()
		return
	}
	// Wer den Raum verlassen hat, zählt nicht mehr mit. Sonst wartete eine
	// Partie ewig auf einen Gast, dessen Platz längst weg ist.
	if raum := rooms[raum]; raum != nil {
		rest := make([]string, 0, len(p.Spieler))
		for _, s := range p.Spieler {
			if _, da := raum.Players[s]; da {
				rest = append(rest, s)
			}
		}
		p.Spieler = rest
		for id := range p.SeiteGeladen {
			if !enthaelt(rest, id) {
				delete(p.SeiteGeladen, id)
			}
		}
	}
	// Spielerzahl und Eintrittsart stehen im Spielvertrag, nicht hier.
	nötig, hoechstens := spielerzahl(p.Spiel)
	if len(p.Spieler) < nötig {
		mu.Unlock()
		return
	}
	if hoechstens > 0 && len(p.Spieler) > hoechstens {
		mu.Unlock()
		return
	}
	for _, s := range p.Spieler {
		if !p.SeiteGeladen[s] {
			mu.Unlock()
			return
		}
	}
	p.Stand = "startet"
	spiel := p.Spiel
	mu.Unlock()

	// Erst wenn das Spiel den Start angenommen hat, läuft die Partie.
	fehler := autoStarten(raum, spiel)
	mu.Lock()
	if q := autoPartien[raum]; q != nil && !q.Gestartet {
		if fehler == "" {
			q.Gestartet = true
			q.Stand = "laeuft"
			q.Fehler = ""
		} else {
			q.Stand = "warten"
			q.Fehler = fehler
		}
	}
	mu.Unlock()
}

// autoStarten führt die Eintrittsschritte des Vertrags aus. Die Schritte
// kommen aus Eintrittsschritte (spielvertrag.go): Standard ist
// create/join/start, eine eigene Einladung wird zu invite/accept
// übersetzt, eine gemeinsame Fläche nur zu join. Der Server kennt keine Regel
// und keine Spielmechanik.
func autoStarten(raum, spiel string) string {
	v, ok := vertragFuer(spiel)
	if !ok || v.API == "" {
		return "Für dieses Spiel gibt es keinen Startweg."
	}
	mu.Lock()
	r := rooms[raum]
	var ids, tokens, namen []string
	if r != nil {
		if p := autoPartien[raum]; p != nil {
			for _, id := range p.Spieler {
				if platz, ok := r.Players[id]; ok {
					ids = append(ids, id)
					tokens = append(tokens, platz.Token)
					namen = append(namen, platz.Name)
				}
			}
		}
	}
	mu.Unlock()
	if len(ids) == 0 {
		return "Es ist niemand im Raum."
	}
	schritte := Eintrittsschritte(v, ids)
	if len(schritte) == 0 {
		return "Für diesen Eintritt fehlen Spieler."
	}
	var fehler string
	for _, schritt := range schritte {
		switch schritt.Wer {
		case "host":
			// create und join dürfen scheitern: Bei Echtzeitspielen hat die
			// Seite den Tisch schon selbst eröffnet, dann holt join den Host
			// hinein. Alles andere zählt als Ablehnung.
			if f := autoRuf(spiel, v.API, schritt.Aktion, raum, ids[0], tokens[0], namen[0], schritt.Zusatz); f != "" && schritt.Aktion != "create" {
				fehler = f
			}
		case "gast":
			for i := 1; i < len(ids); i++ {
				if f := autoRuf(spiel, v.API, schritt.Aktion, raum, ids[i], tokens[i], namen[i], schritt.Zusatz); f != "" {
					fehler = f
				}
			}
		default:
			if schritt.Aktion == "start" {
				continue
			}
			for i := range ids {
				if f := autoRuf(spiel, v.API, schritt.Aktion, raum, ids[i], tokens[i], namen[i], schritt.Zusatz); f != "" && schritt.Aktion != "join" {
					fehler = f
				}
			}
		}
	}
	if !hatStart(schritte) {
		// Der Eintritt selbst war der Start (angenommene Einladung, gemeinsame
		// Fläche). Ein Fehler dabei ist der Grund der Ablehnung.
		return fehler
	}
	// Wer den Tisch eröffnet hat, weiß das Spiel – nicht der Connector. Also
	// das Startsignal von jedem Platz aus versuchen, bis einer annimmt.
	startFehler := "Niemand konnte die Partie starten."
	for i := range ids {
		if f := autoRuf(spiel, v.API, "start", raum, ids[i], tokens[i], namen[i], nil); f == "" {
			return ""
		} else {
			startFehler = f
		}
	}
	return startFehler
}

// autoRuf ruft eine Aktion der Spiel-API auf. Ein leerer Rückgabewert heißt:
// angenommen. Sonst steht dort der Grund des Spiels. zusatz ergänzt den Rumpf
// (etwa toId für die Einladung des Spiels selbst).
func autoRuf(spiel, api, aktion, raum, id, token, name string, zusatz map[string]any) string {
	adresse := strings.TrimRight(eigeneAdresse, "/") + "/api/" + api +
		"?room=" + raum + "&action=" + aktion + "&id=" + id + "&token=" + token
	felder := eintrittsRumpf(spiel, id)
	for k, wert := range zusatz {
		felder[k] = wert
	}
	felder["name"] = name
	rumpf, _ := json.Marshal(felder)
	req, err := http.NewRequest(http.MethodPost, adresse, bytes.NewReader(rumpf))
	if err != nil {
		return err.Error()
	}
	req.Header.Set("Content-Type", "application/json")
	client := &http.Client{Timeout: 3 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "Das Spiel antwortet nicht."
	}
	rest, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
	resp.Body.Close()
	if resp.StatusCode >= 400 {
		return strings.TrimSpace(string(rest))
	}
	return ""
}

// autoPartieHandler: GET liefert den Plan (Raum, Spiel, Spieler, geladene Seiten),
// GET ohne Raum die Partie, die auf diesen Spieler wartet, und
// POST action=seite meldet die geladene Spielseite, action=verlassen trägt den
// Spieler aus dem Plan aus.
func autoPartieHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	ich := kennung(r)
	// Ohne Raumangabe: Welche Partie wartet auf mich? Damit findet ein
	// Spieler nach einem Abbruch oder Neuladen von selbst zurück.
	if code == "" {
		if r.Method != http.MethodGet || ich == "" {
			http.Error(w, "Spielraum-Code fehlt", http.StatusBadRequest)
			return
		}
		mu.Lock()
		gefunden := ""
		for raum, p := range autoPartien {
			raumDa := rooms[raum] != nil
			for _, s := range p.Spieler {
				if s != ich || !raumDa {
					continue
				}
				// Erst zurückholen, wenn die Einladung angenommen ist (oder die
				// Partie schon läuft) UND der Spieler im privaten Raum sitzt.
				// Wer nur reserviert ist oder noch nichts zugesagt hat, bleibt
				// im gemeinsamen Raum.
				if _, da := rooms[raum].Players[ich]; !da {
					continue
				}
				if !p.Gestartet {
					angenommen := false
					for _, e := range einladungen {
						if e != nil && e.Raum == raum && e.Stand == "angenommen" {
							angenommen = true
							break
						}
					}
					if !angenommen {
						continue
					}
				}
				gefunden = raum
			}
		}
		mu.Unlock()
		if gefunden == "" {
			jsonResponse(w, map[string]any{"auto": false})
			return
		}
		plan := autoPlan(gefunden)
		jsonResponse(w, map[string]any{"auto": true, "raum": gefunden, "partie": plan, "nötig": erste(spielerzahl(plan.Spiel)), "hoechstens": zweite(spielerzahl(plan.Spiel))})
		return
	}
	if ich == "" {
		http.Error(w, "Spielerkennung fehlt", http.StatusUnauthorized)
		return
	}
	if r.Method == http.MethodGet {
		// Ein Plan ohne Raum ist ein Rest: Er kann nie mehr starten und darf
		// nicht als wartende Partie gemeldet werden.
		mu.Lock()
		raumDa := rooms[code] != nil
		mu.Unlock()
		p := autoPlan(code)
		if p == nil || !raumDa {
			jsonResponse(w, map[string]any{"auto": false})
			return
		}
		jsonResponse(w, map[string]any{"auto": true, "partie": p, "nötig": erste(spielerzahl(p.Spiel)), "hoechstens": zweite(spielerzahl(p.Spiel))})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}
	var in struct {
		Action string `json:"action"`
	}
	_ = json.NewDecoder(r.Body).Decode(&in)
	switch strings.ToLower(strings.TrimSpace(in.Action)) {
	case "seite":
		p := autoSeiteGeladen(code, ich)
		if p == nil {
			http.Error(w, "Für diesen Raum ist keine automatische Partie geplant.", http.StatusNotFound)
			return
		}
		jsonResponse(w, map[string]any{"partie": p})
	case "verlassen":
		// Wer den privaten Raum ausdrücklich verlässt, wird aus dem Plan
		// gestrichen – sonst holte ihn die Wiederaufnahme sofort zurück.
		leer := autoSpielerEntfernen(code, ich)
		if leer {
			mu.Lock()
			if raum := rooms[code]; raum != nil && len(raum.Players) > 0 {
				// Noch jemand im Raum: nur den Plan entfernen.
				delete(autoPartien, code)
			} else {
				raumSchliessen(code)
			}
			mu.Unlock()
		} else {
			autoStartPruefen(code)
		}
		jsonResponse(w, map[string]any{"ok": true})
	default:
		http.Error(w, "Unbekannte Aktion", http.StatusBadRequest)
	}
}

// erste und zweite ziehen einen Wert aus dem Vertragspaar.
func erste(a, _ int) int  { return a }
func zweite(_, b int) int { return b }

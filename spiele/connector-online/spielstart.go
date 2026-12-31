package main

// Gemeinsamer Start einer vorbereiteten Einladung.
//
// Der Spielleiter hat Spielerzahl und Einstellungen gewaehlt; die Eingeladenen
// haben zugesagt. Erst wenn genau die gewaehlte Zahl beisammen ist, ruft der
// Server hier die Eintrittsschritte des Spiels auf – mit denselben
// Einstellungen fuer alle und ohne dass ein Spieler noch einen Startknopf
// druecken muss. Die Spiel-API bleibt dabei die einzige Stelle, die Regeln und
// Startbedingungen prueft.

import (
	"sort"
	"strconv"
	"strings"
	"time"
)

// angebotTeilnehmer liefert Host und zugesagte Spieler in fester Reihenfolge,
// nur solange sie noch im Raum stehen. Muss unter mu laufen.
func angebotTeilnehmer(room *Room, a *Angebot) []string {
	if room == nil || a == nil {
		return nil
	}
	ids := []string{}
	if a.VonID != "" {
		if _, da := room.Players[a.VonID]; da {
			ids = append(ids, a.VonID)
		}
	}
	for _, id := range a.Beigetreten {
		if id == "" || enthaelt(ids, id) {
			continue
		}
		if _, da := room.Players[id]; da {
			ids = append(ids, id)
		}
	}
	return ids
}

// angebotBeigetretenBereinigen streicht zugesagte Spieler, die den Raum
// verlassen haben. Sonst wuerde eine Partie starten, obwohl jemand nicht mehr
// da ist – oder ewig auf einen verschwundenen Platz warten.
func angebotBeigetretenBereinigen(room *Room, a *Angebot) {
	if room == nil || a == nil || a.Spielerzahl <= 0 || a.Gestartet {
		return
	}
	rest := a.Beigetreten[:0]
	for _, id := range a.Beigetreten {
		if _, da := room.Players[id]; da {
			rest = append(rest, id)
		}
	}
	a.Beigetreten = rest
	// Auch abgelehnte Spieler, die weg sind, muessen nicht mehr genannt werden.
	if len(a.Abgelehnt) > 0 {
		restA := a.Abgelehnt[:0]
		for _, id := range a.Abgelehnt {
			if _, da := room.Players[id]; da {
				restA = append(restA, id)
			}
		}
		a.Abgelehnt = restA
	}
}

// namenFuerIds liefert Spielernamen in der Reihenfolge der Kennungen.
func namenFuerIds(room *Room, ids []string) []string {
	out := []string{}
	if room == nil {
		return out
	}
	for _, id := range ids {
		if p, da := room.Players[id]; da && p.Name != "" {
			out = append(out, p.Name)
		}
	}
	return out
}

// angebotStarten fuehrt die Eintrittsschritte fuer eine vorbereitete Einladung
// aus. Rueckgabe: leer = gestartet, sonst der Grund des Spiels.
func angebotStarten(code, angebotID string) string {
	mu.Lock()
	room := rooms[code]
	if room == nil {
		mu.Unlock()
		return "Der Spielraum ist nicht mehr da."
	}
	a := angebotMitID(room, angebotID)
	if a == nil || a.Spielerzahl <= 0 {
		mu.Unlock()
		return "Die Einladung gibt es nicht mehr."
	}
	if a.Gestartet {
		mu.Unlock()
		return ""
	}
	angebotBeigetretenBereinigen(room, a)
	ids := angebotTeilnehmer(room, a)
	if len(ids) < a.Spielerzahl {
		mu.Unlock()
		return "Es fehlen noch Spieler."
	}
	if len(ids) > a.Spielerzahl {
		ids = ids[:a.Spielerzahl]
	}
	spiel := a.Game
	gewaehlt := map[string]any{}
	for k, w := range a.Einstellungen {
		gewaehlt[k] = w
	}
	kartenWerte := map[string]int{}
	if spiel == "bingo" {
		for id, k := range a.Karten {
			kartenWerte[id] = bingoKartenZahl(k)
		}
	}
	anzahl := a.Spielerzahl
	mu.Unlock()

	v, ok := vertragFuer(spiel)
	if !ok || v.API == "" {
		return "Für dieses Spiel gibt es keinen Startweg."
	}
	schritte := Eintrittsschritte(v, ids)
	if len(schritte) == 0 {
		return "Für diesen Eintritt fehlen Spieler."
	}

	// Rumpf je Aktion: gewaehlte Einstellungen plus die Spielerzahl. Die
	// Spielerzahl hat Vorrang vor einem alten Register-Standardwert (etwa
	// Halma/Risiko mit festem anzahl=2).
	rumpfFuer := func(id string) map[string]any {
		f := EinstellungenRumpf(spiel, id, gewaehlt)
		f["anzahl"] = anzahl
		f["maxPlayers"] = anzahl
		f["spielerzahl"] = anzahl
		f["spieler"] = anzahl
		if spiel == "bingo" {
			if k, da := kartenWerte[id]; da {
				f["karten"] = k
			}
		}
		return f
	}
	ruf := func(aktion, id string, zusatz map[string]any) string {
		f := rumpfFuer(id)
		for k, w := range zusatz {
			f[k] = w
		}
		nr, text := spielAufruf(v.API, code, aktion, f)
		if nr >= 300 {
			return strings.TrimSpace(text)
		}
		return ""
	}

	var fehler string
	for _, schritt := range schritte {
		switch schritt.Wer {
		case "host":
			if f := ruf(schritt.Aktion, ids[0], schritt.Zusatz); f != "" {
				// create muss gelingen; join darf scheitern, wenn der Host
				// bereits sitzt (manche Spiele fuegen ihn beim Erstellen ein).
				if schritt.Aktion == "create" || schritt.Aktion == "invite" {
					return f
				}
				if schritt.Aktion != "join" {
					fehler = f
				}
			}
		case "gast":
			for i := 1; i < len(ids); i++ {
				if f := ruf(schritt.Aktion, ids[i], schritt.Zusatz); f != "" {
					if schritt.Aktion != "join" {
						fehler = f
					}
				}
			}
		default:
			if schritt.Aktion == "start" {
				continue
			}
			if schritt.Aktion == "accept" {
				for i := 1; i < len(ids); i++ {
					if f := ruf("accept", ids[i], nil); f != "" {
						return f
					}
				}
				continue
			}
			for i := range ids {
				if f := ruf(schritt.Aktion, ids[i], schritt.Zusatz); f != "" && schritt.Aktion != "join" {
					fehler = f
				}
			}
		}
	}
	if !hatStart(schritte) {
		return fehler
	}
	startFehler := "Niemand konnte die Partie starten."
	for i := range ids {
		if f := ruf("start", ids[i], nil); f == "" {
			return ""
		} else {
			startFehler = f
		}
	}
	return startFehler
}

// angebotStartMeldung baut die Systemzeile nach einem Startversuch.
func angebotStartMeldung(room *Room, a *Angebot, fehler string) string {
	if a == nil {
		return ""
	}
	if fehler != "" {
		return "Start von " + a.GameName + " nicht möglich: " + fehler
	}
	namen := namenFuerIds(room, angebotTeilnehmer(room, a))
	zusatz := ""
	if len(namen) > 0 {
		zusatz = " mit " + strings.Join(namen, ", ")
	}
	return "Die Partie " + a.GameName + " startet" + zusatz + " (" + strconv.Itoa(a.Spielerzahl) + " Spieler)."
}

// angebotZieleLesbar sortiert Kennungen fuer Anzeigen stabil.
func angebotZieleLesbar(ids []string) []string {
	out := append([]string(nil), ids...)
	sort.Strings(out)
	return out
}

func angebotJetzt() time.Time { return time.Now() }

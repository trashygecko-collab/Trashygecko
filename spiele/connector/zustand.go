package main

// Ein Ruf statt sieben: /api/zustand liefert alles, was die Connector-Seite im
// Takt braucht – Lebenszeichen, Chat, Spieler, Einladungen, offenes Angebot,
// Stummschaltungen, laufende Partie und Hinweise. Vorher fragte die Seite mit
// sieben Timern einzeln (am sichtbaren Fenster gemessen 205–225 Rufe je
// Minute); jetzt ist es ein Ruf alle fünf Sekunden.
//
// Der Ruf legt nichts an: Wer hier nicht im Raum steht, bekommt 409 und meldet
// sich über den Beitritt (/api/presence) an. Damit gilt weiter: eine neue
// Identität entsteht ausschließlich beim ausdrücklichen Beitritt.

import (
	"encoding/json"
	"net/http"
	"sort"
	"strings"
	"time"
)

// serverStart ist der Beginn dieses Serverprozesses. Er steht in jeder Antwort
// des zentralen Statusrufs: Ändert er sich, wurde der Server neu gestartet –
// dann sind Chat und laufende Partien aus dem Speicher weg. Die Seite sagt das
// ausdrücklich, statt es stillschweigend hinzunehmen.
var serverStart = time.Now().Unix()

func zustandHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST erforderlich", http.StatusMethodNotAllowed)
		return
	}
	var in struct {
		// Active meldet, ob der Spieler seit dem letzten Ruf etwas getan hat.
		// Nur dann gilt er als wach – sonst bliebe die „eingeschlafen“-Meldung
		// für immer aus.
		Active bool `json:"active"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	id := kennung(r)
	code := raumAusKontext(r)
	if id == "" || code == "" {
		http.Error(w, "Spielraum oder Spielerkennung fehlt", http.StatusBadRequest)
		return
	}

	mu.Lock()
	room := rooms[code]
	if room == nil {
		mu.Unlock()
		http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
		return
	}
	room.cleanPlayers()
	player, bekannt := room.Players[id]
	if !bekannt {
		mu.Unlock()
		http.Error(w, "Diese Spielerkennung ist hier nicht bekannt – bitte neu beitreten.", http.StatusConflict)
		return
	}
	jetzt := time.Now()
	player.Last = jetzt
	if in.Active {
		player.LastAction = jetzt
		player.AfkWarned = false
	}
	room.Players[id] = player
	// Ein Lebenszeichen gilt für alle Räume, in denen der Spieler Mitglied ist
	// (Etappe 2): Die Halle bleibt frisch, während er an einem privaten Tisch
	// sitzt.
	fuerAllePlaetze(id, func(andere *Room, platz *Player) {
		if andere.Code == room.Code {
			return
		}
		platz.Last = jetzt
		if in.Active {
			platz.LastAction = jetzt
			platz.AfkWarned = false
		}
		andere.LastActive = jetzt
	})

	// Ab hier wird nur gelesen. Alles in einem Zug, damit die Antwort einen
	// einzigen, in sich stimmigen Stand zeigt.
	// Flüstern sieht nur, wer es schreibt oder bekommt. /api/messages hat das
	// immer so gehalten; der zentrale Ruf darf es nicht umgehen – sonst stünde
	// jede private Einladung im Chat aller.
	msgs := make([]Message, 0, len(room.Messages))
	for _, m := range room.Messages {
		if !m.Whisper || m.SenderID == id || m.ToID == id {
			msgs = append(msgs, m)
		}
	}

	zeilen := make([]SpielerZeile, 0, len(room.Players))
	for pid, p := range room.Players {
		zeilen = append(zeilen, SpielerZeile{ID: pid, Name: p.Name,
			Anwesend: p.anwesend(jetzt), Spiel: room.aktivesSpiel(pid)})
	}
	sort.Slice(zeilen, func(i, j int) bool {
		return strings.ToLower(zeilen[i].Name) < strings.ToLower(zeilen[j].Name)
	})

	// Welche Partien in diesem Raum gerade laufen bzw. besetzt sind, als reine
	// Kennungen. Beendete oder abgelehnte Spielstände gehören nicht in die
	// Liste „Laufende Partien“; sie bleiben nur im Feld "verlauf" für den
	// Endstand-Abgleich der Clients eine Weile erhalten.
	spiele := make([]string, 0, len(zeilen))
	// Malen ist eine gemeinsame Flaeche ohne Statusfeld. Der eigene Nachweis
	// ist allein das vorhandene Malbrett – unabhaengig von lobbySpiele.
	if room.malenAktiv() && !enthaelt(spiele, "malen") {
		spiele = append(spiele, "malen")
	}
	if liste, err := vertraege(); err == nil {
		for _, v := range liste {
			if status, da := room.spielStatus(v.ID); da && spielStatusOffen(status) && !enthaelt(spiele, v.ID) {
				spiele = append(spiele, v.ID)
			}
		}
	}
	for _, z := range zeilen {
		if z.Spiel == "" || enthaelt(spiele, z.Spiel) {
			continue
		}
		if status, da := room.spielStatus(z.Spiel); !da || spielStatusOffen(status) {
			spiele = append(spiele, z.Spiel)
		}
	}
	sort.Strings(spiele)
	if room.LetzteSpiele == nil {
		room.LetzteSpiele = map[string]time.Time{}
	}
	for _, id := range spiele {
		room.LetzteSpiele[id] = jetzt
	}
	verlauf := make([]string, 0, len(room.LetzteSpiele))
	for id, zeit := range room.LetzteSpiele {
		if jetzt.Sub(zeit) > 10*time.Minute {
			delete(room.LetzteSpiele, id)
			continue
		}
		verlauf = append(verlauf, id)
	}
	sort.Strings(verlauf)
	meineSpiele := room.spieleVonSpieler(id)

	owner := room.OwnerID
	angebote := angeboteKopie(room)
	einladungAufraeumen(jetzt)
	eingehend, ausgehend := einladungenFuer(id)
	// Stummschaltungen sieht nur der Raum-Besitzer – die Liste ist eine
	// Verwaltungsansicht, kein Aushang für alle.
	mutes := []map[string]string{}
	if owner == id {
		mutes = mutesListe(room, jetzt)
	}
	hinweis := room.hinweisNehmen(id)
	inGame := room.playerInGame(id)
	aktiv := room.aktivesSpiel(id)
	mu.Unlock()

	jsonResponse(w, map[string]any{
		"ok":       true,
		"name":     player.Name,
		"ownerId":  owner,
		"messages": msgs,
		"players":  zeilen,
		"angebote": angebote,
		"einladungen": map[string]any{
			"eingehend": eingehend,
			"ausgehend": ausgehend,
		},
		"mutes":       mutes,
		"inGame":      inGame,
		"start":       serverStart,
		"aktiv":       aktiv,
		"hinweis":     hinweis,
		"spiele":      spiele,
		"verlauf":     verlauf,
		"meineSpiele": meineSpiele,
	})
}

// spielStatusOffen sagt, ob ein Spielstand noch als laufende/besetzte Partie
// zählt. Beendete und abgelehnte Runden bleiben nur im Verlauf für den
// Endstand-Abgleich.
func spielStatusOffen(status string) bool {
	switch strings.ToLower(strings.TrimSpace(status)) {
	case "", "ende", "finished", "declined":
		return false
	}
	return true
}

// spieleVonSpieler nennt die Partien, in denen genau dieser Spieler gerade
// sitzt oder die er selbst als Tisch angeboten hat. Damit kann die Seite beim
// Öffnen eines anderen Spiels gezielt die bisherige Partie verlassen.
func (r *Room) spieleVonSpieler(id string) []string {
	out := []string{}
	if r == nil || id == "" {
		return out
	}
	add := func(spiel string) {
		if spiel != "" && spiel != "malen" && !enthaelt(out, spiel) {
			out = append(out, spiel)
		}
	}
	add(r.aktivesSpiel(id))
	if g := r.Bubble; g != nil && g.Status != "ende" && bubbleSitz(g, id) >= 0 {
		add("bubble")
	}
	if g := r.Memory; g != nil && (g.RedID == id || g.BlueID == id) && spielStatusOffen(g.Status) {
		add("memory")
	}
	if g := r.Paare; g != nil && paareSpielerIndex(g, id) >= 0 && spielStatusOffen(g.Status) {
		add("paare")
	}
	for _, a := range r.Angebote {
		if a != nil && a.Game != "" && a.Game != "malen" && (a.VonID == id || enthaelt(a.Beigetreten, id)) {
			add(a.Game)
		}
	}
	sort.Strings(out)
	return out
}

// spielSpurMerken hält eine Partie im Raum fest, sobald sie eröffnet wird.
// Der Statusruf nennt sie danach zehn Minuten lang, damit auch ein Client ohne
// Spielfenster Stand und Ende sieht – auch bei einer sehr kurzen Partie.
func spielSpurMerken(code, spiel string) {
	if code == "" || spiel == "" {
		return
	}
	mu.Lock()
	defer mu.Unlock()
	room := rooms[code]
	if room == nil {
		return
	}
	if room.LetzteSpiele == nil {
		room.LetzteSpiele = map[string]time.Time{}
	}
	room.LetzteSpiele[spiel] = time.Now()
}

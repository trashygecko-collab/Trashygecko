package main

import (
	"crypto/rand"
	"encoding/json"
	"math/big"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Kopf oder Zahl: ein Tisch für genau zwei menschliche Spieler mit drei Modi
// (Kopf oder Zahl, Hoch oder Tief, Orakel). Der Server erzeugt alle
// Zufallsergebnisse (Münze, Würfel, Orakel) mit crypto/rand und bewahrt sie
// auf; die Spieler können nur Aktionen auslösen und keine Ergebnisse setzen.
const (
	kdzMaxSpieler = 2
)

var kdzModi = map[string]bool{"kopf": true, "hoch": true, "orakel": true}

var kdzOrakelJa = []string{
	"Die Sterne nicken. Wage den Schritt.",
	"Ein helles Licht fällt auf deinen Weg.",
	"Die Geister flüstern: Es wird geschehen.",
	"Das Schicksal lächelt dir zu.",
	"Der Nebel lichtet sich – der Weg ist frei.",
	"Mond und Sterne halten zu dir.",
	"Ein goldener Faden liegt in deiner Hand.",
	"Ja – doch zögere nicht zu lange.",
	"Was du suchst, ist näher, als du denkst.",
	"Die Kugel leuchtet warm. Vertraue dem ersten Schritt.",
	"Kühn voran – die Nacht ist dir hold.",
	"Ein leises Ja wandert durch den Rauch.",
	"Die Zeichen stehen günstig, fast verdächtig günstig.",
	"Selbst die alten Sterne zwinkern dir zu.",
	"Die Tür steht offen. Nur du musst hindurchgehen.",
	"Das Orakel hat heute Großes mit dir vor.",
}

var kdzOrakelNein = []string{
	"Die Zeichen stehen dunkel – halte noch inne.",
	"Der Nebel rät: Noch nicht.",
	"Das Schicksal schüttelt leise das Haupt.",
	"Die Sterne schweigen. Warte auf einen besseren Mond.",
	"Nein – noch liegt ein Schatten auf dem Weg.",
	"Die Geister wenden den Blick ab.",
	"Nicht jetzt. Die Nacht ist noch nicht reif.",
	"Ein kalter Wind mahnt zur Vorsicht.",
	"Was du suchst, verbirgt sich noch im Dunkel.",
	"Die Karten liegen verkehrt. Suche einen anderen Pfad.",
	"Die Kugel trübt sich. Später vielleicht.",
	"Selbst die Sterne brauchen manchmal eine Pause.",
	"Das Schicksal sagt diesmal leise: lieber nicht.",
	"Die Zeichen raten dir, erst noch einmal zu schlafen.",
	"Noch nicht – die Sterne sind heute eigenwillig.",
	"Ein anderer Weg wartet schon auf dich.",
}

type KopfOderZahlSpieler struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type KopfOderZahlErgebnis struct {
	Runde     int    `json:"runde"`
	Modus     string `json:"modus"`
	Wert      string `json:"wert,omitempty"`      // kopf|zahl, hoch|tief, ja|nein
	Zahl      int    `json:"zahl,omitempty"`      // Würfel 1..6
	Kategorie string `json:"kategorie,omitempty"` // hoch|tief
	Frage     string `json:"frage,omitempty"`     // Orakel-Frage, unverändert
	Antwort   string `json:"antwort,omitempty"`   // ja|nein
	Spruch    string `json:"spruch,omitempty"`    // stimmungsvoller Orakelspruch
	SiegerID  string `json:"siegerId,omitempty"`  // wer richtig getippt hat
	Text      string `json:"text,omitempty"`
}

type KopfOderZahlGame struct {
	ID       string                `json:"id"`
	HostID   string                `json:"hostId"`
	Status   string                `json:"status"` // invited, active
	Modus    string                `json:"modus"`  // "", kopf, hoch, orakel
	Phase    string                `json:"phase"`  // menue, bereit, ergebnis
	Runde    int                   `json:"runde"`
	Spieler  []KopfOderZahlSpieler `json:"spieler"`
	KopfID   string                `json:"kopfId,omitempty"` // Spieler mit der Seite Kopf
	ZahlID   string                `json:"zahlId,omitempty"` // Spieler mit der Seite Zahl
	Ergebnis *KopfOderZahlErgebnis `json:"ergebnis,omitempty"`
	Note     string                `json:"note,omitempty"`
}

func kdzNeuesSpiel(hostID, hostName, id string) *KopfOderZahlGame {
	return &KopfOderZahlGame{
		ID: id, HostID: hostID, Status: "invited",
		Phase:   "menue",
		Spieler: []KopfOderZahlSpieler{{ID: hostID, Name: hostName}},
	}
}

func (g *KopfOderZahlGame) kdzSitz(id string) int {
	for i := range g.Spieler {
		if g.Spieler[i].ID == id {
			return i
		}
	}
	return -1
}

func kdzSitz(g *KopfOderZahlGame, id string) int {
	if g == nil {
		return -1
	}
	return g.kdzSitz(id)
}

func kdzIDs(g *KopfOderZahlGame) []string {
	if g == nil {
		return nil
	}
	ids := make([]string, 0, len(g.Spieler))
	for _, s := range g.Spieler {
		ids = append(ids, s.ID)
	}
	return ids
}

func kdzZufall(n int64) int64 {
	if n <= 1 {
		return 0
	}
	v, err := rand.Int(rand.Reader, big.NewInt(n))
	if err != nil {
		// crypto/rand fällt praktisch nie aus; als letzte Rückfallebene dient
		// die Uhrzeit, damit der Ablauf nicht stehen bleibt.
		return time.Now().UnixNano() % n
	}
	return v.Int64()
}

func kdzName(g *KopfOderZahlGame, sitz int) string {
	if g == nil || sitz < 0 || sitz >= len(g.Spieler) {
		return "Unbekannt"
	}
	if g.Spieler[sitz].Name != "" {
		return g.Spieler[sitz].Name
	}
	return "Spieler " + strconv.Itoa(sitz+1)
}

func kdzClone(g *KopfOderZahlGame) *KopfOderZahlGame {
	if g == nil {
		return nil
	}
	c := *g
	c.Spieler = append([]KopfOderZahlSpieler(nil), g.Spieler...)
	if g.Ergebnis != nil {
		e := *g.Ergebnis
		c.Ergebnis = &e
	}
	return &c
}

// kdzSeitenSichern hält fest, welcher Spieler Kopf und welcher Zahl hat.
// Ohne eigene Wahl gilt die bisherige Reihenfolge: Sitz 0 ist Kopf, Sitz 1
// ist Zahl. Eine gültige Wahl bleibt erhalten.
func (g *KopfOderZahlGame) kdzSeitenSichern() {
	if g == nil || len(g.Spieler) != kdzMaxSpieler {
		return
	}
	if g.KopfID == g.Spieler[0].ID {
		g.ZahlID = g.Spieler[1].ID
		return
	}
	if g.KopfID == g.Spieler[1].ID {
		g.ZahlID = g.Spieler[0].ID
		return
	}
	g.KopfID = g.Spieler[0].ID
	g.ZahlID = g.Spieler[1].ID
}

// kdzSicht liefert den Stand für einen Spieler. Alle Ergebnisse sind nach der
// Aufdeckung für beide sichtbar; Geheimnisse gibt es nicht.
func kdzSicht(g *KopfOderZahlGame, id string) *KopfOderZahlGame {
	c := kdzClone(g)
	if c == nil {
		return nil
	}
	if c.kdzSitz(id) < 0 {
		return nil
	}
	c.kdzSeitenSichern()
	return c
}

func (g *KopfOderZahlGame) kdzStarten() (int, string) {
	if g == nil || g.Status != "invited" {
		return http.StatusConflict, "Es gibt keine offene Runde."
	}
	if len(g.Spieler) != kdzMaxSpieler {
		return http.StatusConflict, "Kopf oder Zahl braucht genau zwei Spieler."
	}
	g.Status = "active"
	g.Modus = ""
	g.Phase = "menue"
	g.Runde = 0
	g.KopfID, g.ZahlID = "", ""
	g.Ergebnis = nil
	g.Note = "Wählt einen Modus."
	return 0, ""
}

// kdzModusStart beginnt eine neue Runde im gewählten Modus. Die Auswahl kann
// jeder der beiden Spieler treffen; der Server setzt sie für beide Spieler.
func kdzModusStart(g *KopfOderZahlGame, id, modus string) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	if g.kdzSitz(id) < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	modus = strings.ToLower(strings.TrimSpace(modus))
	if !kdzModi[modus] {
		return http.StatusBadRequest, "Modus muss kopf, hoch oder orakel sein."
	}
	g.Modus = modus
	g.Runde++
	g.Phase = "bereit"
	g.Ergebnis = nil
	g.kdzSeitenSichern()
	switch modus {
	case "kopf":
		g.Note = "Kopf oder Zahl – die Münze wird geworfen."
	case "hoch":
		g.Note = "Hoch oder Tief – der Würfel wird geworfen."
	default:
		g.Note = "Orakel – stellt eine Frage."
	}
	return 0, ""
}

// kdzWerfen erzeugt das Ergebnis für Münze oder Würfel auf dem Server.
func kdzWerfen(g *KopfOderZahlGame, id string) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	if g.kdzSitz(id) < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Phase != "bereit" {
		return http.StatusConflict, "Die Runde ist schon aufgedeckt."
	}
	switch g.Modus {
	case "kopf":
		wert := "kopf"
		if kdzZufall(2) == 1 {
			wert = "zahl"
		}
		g.kdzSeitenSichern()
		sieger := kdzSitz(g, g.KopfID)
		if wert == "zahl" {
			sieger = kdzSitz(g, g.ZahlID)
		}
		if sieger < 0 {
			sieger = 0
		}
		label := "Kopf"
		if wert == "zahl" {
			label = "Zahl"
		}
		g.Phase = "ergebnis"
		g.Runde = kdzRundeSicher(g.Runde)
		g.Ergebnis = &KopfOderZahlErgebnis{
			Runde: g.Runde, Modus: "kopf", Wert: wert,
			SiegerID: g.Spieler[sieger].ID,
			Text:     "Die Münze zeigt " + label + ". " + kdzName(g, sieger) + " hat richtig getippt.",
		}
		g.Note = g.Ergebnis.Text
	case "hoch":
		zahl := int(kdzZufall(6)) + 1
		kat := "tief"
		if zahl >= 4 {
			kat = "hoch"
		}
		sieger := 0
		if kat == "tief" {
			sieger = 1
		}
		label := "Tief"
		if kat == "hoch" {
			label = "Hoch"
		}
		g.Phase = "ergebnis"
		g.Runde = kdzRundeSicher(g.Runde)
		g.Ergebnis = &KopfOderZahlErgebnis{
			Runde: g.Runde, Modus: "hoch", Wert: kat, Zahl: zahl, Kategorie: kat,
			SiegerID: g.Spieler[sieger].ID,
			Text:     "Gewürfelt: " + strconv.Itoa(zahl) + " – " + label + ". " + kdzName(g, sieger) + " hat richtig getippt.",
		}
		g.Note = g.Ergebnis.Text
	default:
		return http.StatusConflict, "Im Orakel wird eine Frage gestellt."
	}
	return 0, ""
}

// kdzZuordnung legt vor dem Münzwurf fest, welcher Spieler Kopf und welcher
// Zahl übernimmt. Jeder der beiden Spieler darf die Zuordnung ändern; sie
// gilt für beide und bleibt bis zur nächsten Änderung stehen.
func kdzZuordnung(g *KopfOderZahlGame, id, kopfID string) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	if g.kdzSitz(id) < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Modus != "kopf" {
		return http.StatusConflict, "Die Seiten werden nur bei Kopf oder Zahl gewählt."
	}
	if g.Phase != "bereit" {
		return http.StatusConflict, "Die Seiten lassen sich nur vor dem Münzwurf ändern."
	}
	if len(g.Spieler) != kdzMaxSpieler {
		return http.StatusConflict, "Kopf oder Zahl braucht genau zwei Spieler."
	}
	kopfID = strings.TrimSpace(kopfID)
	sitzKopf := g.kdzSitz(kopfID)
	if kopfID == "" || sitzKopf < 0 {
		return http.StatusBadRequest, "Der Spieler für Kopf sitzt nicht an diesem Tisch."
	}
	sitzZahl := 1 - sitzKopf
	g.KopfID = g.Spieler[sitzKopf].ID
	g.ZahlID = g.Spieler[sitzZahl].ID
	g.Note = "Kopf oder Zahl – " + kdzName(g, sitzKopf) + " ist Kopf, " + kdzName(g, sitzZahl) + " ist Zahl."
	return 0, ""
}

func kdzOrakelSpruch(antwort string) string {
	liste := kdzOrakelNein
	if antwort == "ja" {
		liste = kdzOrakelJa
	}
	if len(liste) == 0 {
		return ""
	}
	return liste[int(kdzZufall(int64(len(liste))))]
}

// kdzOrakel nimmt die Frage eines Spielers an und erzeugt die Antwort.
func kdzOrakel(g *KopfOderZahlGame, id, frage string) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	if g.kdzSitz(id) < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Phase != "bereit" {
		return http.StatusConflict, "Die Runde ist schon aufgedeckt."
	}
	if g.Modus != "orakel" {
		return http.StatusConflict, "Gerade ist nicht das Orakel dran."
	}
	frage = strings.TrimSpace(frage)
	if frage == "" {
		return http.StatusBadRequest, "Bitte eine Frage eingeben."
	}
	antwort := "nein"
	if kdzZufall(2) == 1 {
		antwort = "ja"
	}
	label := "NEIN"
	if antwort == "ja" {
		label = "JA"
	}
	spruch := kdzOrakelSpruch(antwort)
	g.Phase = "ergebnis"
	g.Runde = kdzRundeSicher(g.Runde)
	g.Ergebnis = &KopfOderZahlErgebnis{
		Runde: g.Runde, Modus: "orakel", Wert: antwort, Antwort: antwort, Frage: frage,
		Spruch: spruch,
		Text:   "Das Orakel sagt: " + label + " – " + spruch,
	}
	g.Note = g.Ergebnis.Text
	return 0, ""
}

// kdzRundeSicher stellt sicher, dass eine Runde mindestens 1 ist.
func kdzRundeSicher(runde int) int {
	if runde < 1 {
		return 1
	}
	return runde
}

// kdzNeu startet im selben Modus sofort eine neue Runde.
func kdzNeu(g *KopfOderZahlGame, id string) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	if g.kdzSitz(id) < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Phase != "ergebnis" {
		return http.StatusConflict, "Eine neue Runde ist erst nach dem Ergebnis möglich."
	}
	if g.Modus == "" {
		return http.StatusConflict, "Bitte zuerst einen Modus wählen."
	}
	g.Runde++
	g.Phase = "bereit"
	g.Ergebnis = nil
	g.kdzSeitenSichern()
	switch g.Modus {
	case "kopf":
		g.Note = "Kopf oder Zahl – die Münze wird geworfen."
	case "hoch":
		g.Note = "Hoch oder Tief – der Würfel wird geworfen."
	default:
		g.Note = "Orakel – stellt eine Frage."
	}
	return 0, ""
}

func kopfoderzahlHandler(w http.ResponseWriter, r *http.Request) {
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	if code == "" {
		http.Error(w, "Spielraum-Code fehlt", http.StatusBadRequest)
		return
	}

	if r.Method == http.MethodGet {
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		mu.Lock()
		room := rooms[code]
		if room == nil {
			mu.Unlock()
			http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
			return
		}
		if _, ok := room.Players[id]; !ok {
			mu.Unlock()
			http.Error(w, "Bitte zuerst dem Spielraum beitreten.", http.StatusForbidden)
			return
		}
		if room.KopfOderZahl != nil && room.KopfOderZahl.kdzSitz(id) < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		game := kdzSicht(room.KopfOderZahl, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID     string `json:"id"`
		Modus  string `json:"modus"`
		Frage  string `json:"frage"`
		KopfID string `json:"kopfId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Ungültige Daten", http.StatusBadRequest)
		return
	}
	input.ID = kennung(r)
	action := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("action")))

	mu.Lock()
	room := rooms[code]
	if room == nil {
		mu.Unlock()
		http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
		return
	}
	room.cleanPlayers()
	player, ok := room.Players[input.ID]
	if !ok {
		mu.Unlock()
		http.Error(w, "Bitte erneut dem Spielraum beitreten.", http.StatusForbidden)
		return
	}
	fail := func(text string, status int) {
		mu.Unlock()
		http.Error(w, text, status)
	}

	switch action {
	case "create":
		if room.KopfOderZahl != nil && !room.gameSlotFree(room.KopfOderZahl.Status, kdzIDs(room.KopfOderZahl)...) {
			fail("In diesem Spielraum läuft bereits eine Kopf-oder-Zahl-Partie.", http.StatusConflict)
			return
		}
		room.KopfOderZahl = kdzNeuesSpiel(input.ID, player.Name, randomCode())
		room.KopfOderZahl.Note = player.Name + " eröffnet Kopf oder Zahl."

	case "join":
		g := room.KopfOderZahl
		if g == nil || g.Status != "invited" {
			fail("Es gibt keinen offenen Tisch.", http.StatusConflict)
			return
		}
		if g.kdzSitz(input.ID) >= 0 {
			break
		}
		if len(g.Spieler) >= kdzMaxSpieler {
			fail("Kopf oder Zahl ist ein Duell – der Tisch ist voll.", http.StatusConflict)
			return
		}
		g.Spieler = append(g.Spieler, KopfOderZahlSpieler{ID: input.ID, Name: player.Name})
		g.Note = player.Name + " sitzt mit am Tisch."

	case "start":
		g := room.KopfOderZahl
		if g == nil || g.Status != "invited" {
			fail("Es gibt keine offene Runde.", http.StatusConflict)
			return
		}
		if g.kdzSitz(input.ID) < 0 {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.HostID != input.ID {
			fail("Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		if status, text := g.kdzStarten(); status != 0 {
			fail(text, status)
			return
		}

	case "modus":
		if status, text := kdzModusStart(room.KopfOderZahl, input.ID, input.Modus); status != 0 {
			fail(text, status)
			return
		}

	case "zuordnung":
		if status, text := kdzZuordnung(room.KopfOderZahl, input.ID, input.KopfID); status != 0 {
			fail(text, status)
			return
		}

	case "werfen":
		if status, text := kdzWerfen(room.KopfOderZahl, input.ID); status != 0 {
			fail(text, status)
			return
		}

	case "orakel":
		if status, text := kdzOrakel(room.KopfOderZahl, input.ID, input.Frage); status != 0 {
			fail(text, status)
			return
		}

	case "neu":
		if status, text := kdzNeu(room.KopfOderZahl, input.ID); status != 0 {
			fail(text, status)
			return
		}

	default:
		fail("Unbekannte Kopf-oder-Zahl-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	result := kdzSicht(room.KopfOderZahl, input.ID)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

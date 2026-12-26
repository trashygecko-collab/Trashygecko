package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

// Wer ist es?: ein Tisch für genau zwei menschliche Spieler. Der Server führt
// Runde, Fragerecht, offene Frage, gemeinsamen Verlauf und die beiden
// geheimen Figuren. Jede Sicht enthält ausschließlich die eigene geheime
// Figur; die gegnerische Figur wird erst nach dem Ende der Runde ausgeliefert.
// Die Figuren selbst (Eigenschaften, Bilder) kennt der Server nicht – er
// verwaltet nur stabile Figuren-IDs f01..f24 aus dem gemeinsamen Paket.
const (
	wieMaxSpieler = 2
	wieFiguren    = 24
	wieFrageMax   = 240
)

var wieAntworten = map[string]bool{"ja": true, "nein": true, "weiss_nicht": true}

type WerIstEsSpieler struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// WerIstEsFrage ist die gerade offene Frage. Sie ist für beide Spieler
// sichtbar; der Gefragte antwortet mit JA, NEIN oder WEISS NICHT.
type WerIstEsFrage struct {
	Nr      int    `json:"nr"`
	VonSitz int    `json:"vonSitz"`
	VonID   string `json:"vonId"`
	VonName string `json:"vonName"`
	Text    string `json:"text"`
}

// WerIstEsEintrag ist eine abgeschlossene Zeile im gemeinsamen Verlauf:
// entweder eine beantwortete Frage (art "frage") oder ein Tipp (art "tipp").
type WerIstEsEintrag struct {
	Nr          int    `json:"nr"`
	Runde       int    `json:"runde"`
	Art         string `json:"art"` // frage | tipp
	VonSitz     int    `json:"vonSitz"`
	VonID       string `json:"vonId"`
	VonName     string `json:"vonName"`
	Frage       string `json:"frage,omitempty"`
	Antwort     string `json:"antwort,omitempty"` // ja|nein|weiss_nicht bei frage, richtig|falsch bei tipp
	AntwortSitz int    `json:"antwortSitz"`       // Sitz des Antwortenden, bei tipp -1
	AntwortName string `json:"antwortName,omitempty"`
	Figur       string `json:"figur,omitempty"`
}

type WerIstEsGame struct {
	ID          string             `json:"id"`
	HostID      string             `json:"hostId"`
	Status      string             `json:"status"` // invited, active, finished
	Runde       int                `json:"runde"`
	Phase       string             `json:"phase"` // "", frage, antwort, ende
	AmZug       string             `json:"amZug,omitempty"`
	Spieler     []WerIstEsSpieler  `json:"spieler"`
	Geheim      [2]string          `json:"-"` // figure IDs je Sitz – nie roh ausliefern
	OffeneFrage *WerIstEsFrage     `json:"offeneFrage,omitempty"`
	Verlauf     []WerIstEsEintrag  `json:"verlauf"`
	SiegerID    string             `json:"siegerId,omitempty"`
	SiegerSitz  int                `json:"siegerSitz"`
	Grund       string             `json:"grund,omitempty"` // richtig | falsch
	Note        string             `json:"note,omitempty"`
}

// WerIstEsSicht ist der Stand für genau einen Spieler. Geheim trägt nur die
// eigene Figur; GegnerGeheim erscheint ausschließlich nach dem Rundenende.
type WerIstEsSicht struct {
	ID           string            `json:"id"`
	HostID       string            `json:"hostId"`
	Status       string            `json:"status"`
	Runde        int               `json:"runde"`
	Phase        string            `json:"phase"`
	AmZug        string            `json:"amZug,omitempty"`
	Sitz         int               `json:"sitz"`
	Spieler      []WerIstEsSpieler `json:"spieler"`
	Geheim       string            `json:"geheim,omitempty"`
	GegnerGeheim string            `json:"gegnerGeheim,omitempty"`
	OffeneFrage  *WerIstEsFrage    `json:"offeneFrage,omitempty"`
	Verlauf      []WerIstEsEintrag `json:"verlauf"`
	SiegerID     string            `json:"siegerId,omitempty"`
	SiegerSitz   int               `json:"siegerSitz"`
	Grund        string            `json:"grund,omitempty"`
	Note         string            `json:"note,omitempty"`
}

func wieNeuesSpiel(hostID, hostName, id string) *WerIstEsGame {
	return &WerIstEsGame{
		ID: id, HostID: hostID, Status: "invited",
		SiegerSitz: -1,
		Spieler:    []WerIstEsSpieler{{ID: hostID, Name: hostName}},
		Verlauf:    []WerIstEsEintrag{},
	}
}

func (g *WerIstEsGame) wieSitz(id string) int {
	if g == nil {
		return -1
	}
	for i := range g.Spieler {
		if g.Spieler[i].ID == id {
			return i
		}
	}
	return -1
}

func wieIDs(g *WerIstEsGame) []string {
	if g == nil {
		return nil
	}
	ids := make([]string, 0, len(g.Spieler))
	for _, s := range g.Spieler {
		ids = append(ids, s.ID)
	}
	return ids
}

func wieName(g *WerIstEsGame, sitz int) string {
	if g == nil || sitz < 0 || sitz >= len(g.Spieler) {
		return "Unbekannt"
	}
	if g.Spieler[sitz].Name != "" {
		return g.Spieler[sitz].Name
	}
	return fmt.Sprintf("Spieler %d", sitz+1)
}

// wieFigurGueltig prüft eine stabile Figuren-ID aus dem gemeinsamen Paket.
func wieFigurGueltig(figur string) bool {
	if len(figur) != 3 || figur[0] != 'f' {
		return false
	}
	n := 0
	for _, r := range figur[1:] {
		if r < '0' || r > '9' {
			return false
		}
		n = n*10 + int(r-'0')
	}
	return n >= 1 && n <= wieFiguren
}

// wieGeheimZiehen wählt zwei verschiedene Figuren für die beiden Sitze.
func wieGeheimZiehen(g *WerIstEsGame) {
	a := int(kdzZufall(wieFiguren))
	b := int(kdzZufall(wieFiguren - 1))
	if b >= a {
		b++
	}
	g.Geheim[0] = fmt.Sprintf("f%02d", a+1)
	g.Geheim[1] = fmt.Sprintf("f%02d", b+1)
}

// wieRundeVorbereiten setzt eine neue Runde mit frischen geheimen Figuren auf.
// Wer beginnt, wechselt mit jeder Runde.
func wieRundeVorbereiten(g *WerIstEsGame) {
	g.Runde++
	wieGeheimZiehen(g)
	g.OffeneFrage = nil
	g.Verlauf = []WerIstEsEintrag{}
	g.SiegerID = ""
	g.SiegerSitz = -1
	g.Grund = ""
	g.Phase = "frage"
	start := (g.Runde - 1) % wieMaxSpieler
	g.AmZug = g.Spieler[start].ID
	g.Note = fmt.Sprintf("Runde %d – %s beginnt.", g.Runde, wieName(g, start))
}

func (g *WerIstEsGame) wieStarten() (int, string) {
	if g == nil || g.Status != "invited" {
		return http.StatusConflict, "Es gibt keine offene Runde."
	}
	if len(g.Spieler) != wieMaxSpieler {
		return http.StatusConflict, "Wer ist es? braucht genau zwei Spieler."
	}
	g.Status = "active"
	g.Runde = 0
	wieRundeVorbereiten(g)
	return 0, ""
}

// wieSicht baut die Sicht für einen Spieler. Vor dem Rundenende enthält sie
// nur die eigene geheime Figur; die gegnerische Figur fehlt vollständig.
func wieSicht(g *WerIstEsGame, id string) *WerIstEsSicht {
	if g == nil {
		return nil
	}
	sitz := g.wieSitz(id)
	if sitz < 0 {
		return nil
	}
	v := &WerIstEsSicht{
		ID: g.ID, HostID: g.HostID, Status: g.Status,
		Runde: g.Runde, Phase: g.Phase, AmZug: g.AmZug, Sitz: sitz,
		Spieler: append([]WerIstEsSpieler(nil), g.Spieler...),
		Verlauf: append([]WerIstEsEintrag{}, g.Verlauf...),
		SiegerID: g.SiegerID, SiegerSitz: g.SiegerSitz, Grund: g.Grund, Note: g.Note,
	}
	if g.OffeneFrage != nil {
		f := *g.OffeneFrage
		v.OffeneFrage = &f
	}
	if g.Status == "active" || g.Status == "finished" {
		v.Geheim = g.Geheim[sitz]
	}
	if g.Status == "finished" {
		v.GegnerGeheim = g.Geheim[1-sitz]
	}
	return v
}

// wieFrage nimmt die Frage des Spielers an, der gerade am Zug ist.
func wieFrage(g *WerIstEsGame, id, text string) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	sitz := g.wieSitz(id)
	if sitz < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Phase != "frage" {
		return http.StatusConflict, "Gerade wird eine Frage beantwortet."
	}
	if g.AmZug != id {
		return http.StatusConflict, "Du bist nicht am Zug."
	}
	text = strings.TrimSpace(text)
	if text == "" {
		return http.StatusBadRequest, "Bitte eine Frage eingeben."
	}
	if len([]rune(text)) > wieFrageMax {
		return http.StatusBadRequest, fmt.Sprintf("Die Frage darf höchstens %d Zeichen lang sein.", wieFrageMax)
	}
	g.OffeneFrage = &WerIstEsFrage{
		Nr: len(g.Verlauf) + 1, VonSitz: sitz, VonID: id, VonName: wieName(g, sitz), Text: text,
	}
	g.Phase = "antwort"
	g.Note = fmt.Sprintf("%s fragt: „%s“", wieName(g, sitz), text)
	return 0, ""
}

// wieAntwort nimmt die Antwort des Gefragten an. Danach wird der Antwortende
// selbst zum Fragenden; die Frage darf nicht von ihm selbst stammen.
func wieAntwort(g *WerIstEsGame, id, antwort string) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	sitz := g.wieSitz(id)
	if sitz < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Phase != "antwort" || g.OffeneFrage == nil {
		return http.StatusConflict, "Gerade ist keine Frage offen."
	}
	if g.OffeneFrage.VonSitz == sitz {
		return http.StatusConflict, "Über diese Frage entscheidet der andere Spieler."
	}
	antwort = strings.ToLower(strings.TrimSpace(antwort))
	if !wieAntworten[antwort] {
		return http.StatusBadRequest, "Antwort muss ja, nein oder weiss_nicht sein."
	}
	f := g.OffeneFrage
	g.Verlauf = append(g.Verlauf, WerIstEsEintrag{
		Nr: f.Nr, Runde: g.Runde, Art: "frage",
		VonSitz: f.VonSitz, VonID: f.VonID, VonName: f.VonName, Frage: f.Text,
		Antwort: antwort, AntwortSitz: sitz, AntwortName: wieName(g, sitz),
	})
	g.OffeneFrage = nil
	g.Phase = "frage"
	g.AmZug = id
	g.Note = fmt.Sprintf("%s antwortet auf die Frage von %s.", wieName(g, sitz), f.VonName)
	return 0, ""
}

// wieTipp nimmt einen ausdrücklich bestätigten Tipp an. Ein richtiger Tipp
// gewinnt sofort; ein falscher Tipp verliert sofort. Ein Tipp geht nur, wenn
// der Spieler am Zug ist und keine Frage offen ist.
func wieTipp(g *WerIstEsGame, id, figur string, bestaetigt bool) (int, string) {
	if g == nil || g.Status != "active" {
		return http.StatusConflict, "Es läuft gerade keine aktive Partie."
	}
	sitz := g.wieSitz(id)
	if sitz < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if g.Phase != "frage" {
		return http.StatusConflict, "Ein Tipp ist erst nach der Antwort möglich."
	}
	if g.AmZug != id {
		return http.StatusConflict, "Du bist nicht am Zug."
	}
	figur = strings.TrimSpace(figur)
	if !wieFigurGueltig(figur) {
		return http.StatusBadRequest, "Unbekannte Figur."
	}
	if !bestaetigt {
		return http.StatusBadRequest, "Bitte den Tipp ausdrücklich bestätigen."
	}
	gegner := 1 - sitz
	richtig := figur == g.Geheim[gegner]
	antwort := "falsch"
	sieger := gegner
	if richtig {
		antwort = "richtig"
		sieger = sitz
	}
	g.Verlauf = append(g.Verlauf, WerIstEsEintrag{
		Nr: len(g.Verlauf) + 1, Runde: g.Runde, Art: "tipp",
		VonSitz: sitz, VonID: id, VonName: wieName(g, sitz),
		Figur: figur, Antwort: antwort, AntwortSitz: -1,
	})
	g.Status = "finished"
	g.Phase = "ende"
	g.AmZug = ""
	g.OffeneFrage = nil
	g.SiegerID = g.Spieler[sieger].ID
	g.SiegerSitz = sieger
	g.Grund = antwort
	if richtig {
		g.Note = fmt.Sprintf("%s tippt auf %s und gewinnt – richtig!", wieName(g, sitz), figur)
	} else {
		g.Note = fmt.Sprintf("%s tippt auf %s – leider falsch. %s gewinnt.", wieName(g, sitz), figur, wieName(g, gegner))
	}
	return 0, ""
}

// wieNeu startet nach dem Ende im selben Tisch eine frische Runde.
func wieNeu(g *WerIstEsGame, id string) (int, string) {
	if g == nil || g.Status != "finished" {
		return http.StatusConflict, "Eine neue Runde ist erst nach dem Ende möglich."
	}
	if g.wieSitz(id) < 0 {
		return http.StatusForbidden, "Du sitzt nicht an diesem Tisch."
	}
	if len(g.Spieler) != wieMaxSpieler {
		return http.StatusConflict, "Wer ist es? braucht genau zwei Spieler."
	}
	g.Status = "active"
	wieRundeVorbereiten(g)
	return 0, ""
}

func weristesHandler(w http.ResponseWriter, r *http.Request) {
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
		if room.WerIstEs != nil && room.WerIstEs.wieSitz(id) < 0 {
			mu.Unlock()
			http.Error(w, "Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		game := wieSicht(room.WerIstEs, id)
		mu.Unlock()
		jsonResponse(w, map[string]any{"game": game})
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Methode nicht erlaubt", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		ID          string `json:"id"`
		Frage       string `json:"frage"`
		Antwort     string `json:"antwort"`
		Figur       string `json:"figur"`
		Bestaetigt  bool   `json:"bestaetigt"`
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
		if room.WerIstEs != nil && !room.gameSlotFree(room.WerIstEs.Status, wieIDs(room.WerIstEs)...) {
			fail("In diesem Spielraum läuft bereits eine Wer-ist-es-Partie.", http.StatusConflict)
			return
		}
		room.WerIstEs = wieNeuesSpiel(input.ID, player.Name, randomCode())
		room.WerIstEs.Note = player.Name + " eröffnet Wer ist es?."

	case "join":
		g := room.WerIstEs
		if g == nil || g.Status != "invited" {
			fail("Es gibt keinen offenen Tisch.", http.StatusConflict)
			return
		}
		if g.wieSitz(input.ID) >= 0 {
			break
		}
		if len(g.Spieler) >= wieMaxSpieler {
			fail("Wer ist es? ist ein Duell – der Tisch ist voll.", http.StatusConflict)
			return
		}
		g.Spieler = append(g.Spieler, WerIstEsSpieler{ID: input.ID, Name: player.Name})
		g.Note = player.Name + " sitzt mit am Tisch."

	case "start":
		g := room.WerIstEs
		if g == nil || g.Status != "invited" {
			fail("Es gibt keine offene Runde.", http.StatusConflict)
			return
		}
		if g.wieSitz(input.ID) < 0 {
			fail("Du sitzt nicht an diesem Tisch.", http.StatusForbidden)
			return
		}
		if g.HostID != input.ID {
			fail("Nur der Gastgeber startet die Partie.", http.StatusForbidden)
			return
		}
		if status, text := g.wieStarten(); status != 0 {
			fail(text, status)
			return
		}

	case "frage":
		if status, text := wieFrage(room.WerIstEs, input.ID, input.Frage); status != 0 {
			fail(text, status)
			return
		}

	case "antwort":
		if status, text := wieAntwort(room.WerIstEs, input.ID, input.Antwort); status != 0 {
			fail(text, status)
			return
		}

	case "tipp":
		if status, text := wieTipp(room.WerIstEs, input.ID, input.Figur, input.Bestaetigt); status != 0 {
			fail(text, status)
			return
		}

	case "neu":
		if status, text := wieNeu(room.WerIstEs, input.ID); status != 0 {
			fail(text, status)
			return
		}

	default:
		fail("Unbekannte Wer-ist-es-Aktion.", http.StatusBadRequest)
		return
	}

	room.LastActive = time.Now()
	result := wieSicht(room.WerIstEs, input.ID)
	mu.Unlock()
	jsonResponse(w, map[string]any{"game": result})
}

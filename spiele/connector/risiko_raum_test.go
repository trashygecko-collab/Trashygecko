package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
)

func risikoApiRuf(t *testing.T, code, id, action string, daten map[string]any) (int, map[string]any) {
	t.Helper()
	ziel := "/api/risiko?room=" + code
	if action != "" {
		ziel += "&action=" + action
	} else {
		ziel += "&id=" + id
	}
	var leser *strings.Reader
	if daten == nil {
		daten = map[string]any{}
	}
	if _, da := daten["id"]; !da {
		daten["id"] = id
	}
	roh, _ := json.Marshal(daten)
	leser = strings.NewReader(string(roh))
	methode := http.MethodPost
	if action == "" {
		methode = http.MethodGet
	}
	req := httptest.NewRequest(methode, ziel, leser)
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	// Durch die echte Hülle: Sie legt die geprüfte Kennung in den Kontext,
	// und genau die lesen die Handler.
	withIdentity(http.HandlerFunc(risikoSpielHandler)).ServeHTTP(rec, req)
	var antwort map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
	if testing.Verbose() {
		if r := rooms["TG-API"]; r != nil {
			keys := []string{}
			for k := range r.Players {
				keys = append(keys, k)
			}
			t.Logf("%s %s [%d Bytes]: %d %s (Spieler %v)", action, id, leser.Size(), rec.Code, strings.TrimSpace(rec.Body.String()), keys)
		}
	}
	return rec.Code, antwort
}

func risikoApiRaum(t *testing.T) *Room {
	t.Helper()
	alt := risikoStaendeOrdner
	risikoStaendeOrdner = t.TempDir()
	t.Cleanup(func() { risikoStaendeOrdner = alt })

	room := &Room{
		Code: "TG-API", Name: "Api-Raum", Created: time.Now(), LastActive: time.Now(),
		Players: map[string]Player{
			"anna":  {Name: "Anna", Last: time.Now()},
			"ben":   {Name: "Ben", Last: time.Now()},
			"carla": {Name: "Carla", Last: time.Now()},
		},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	rooms["TG-API"] = room
	t.Cleanup(func() { delete(rooms, "TG-API") })
	return room
}

// Jeder Abruf der Spielseite muss als offene Seite zählen. Vorher erneuerte
// der GET-Handler nur Last; nach 90 s hielt seitenAlleWeg die Partie für
// zurückgelassen und löschte sie mitten in der Aufstellung.
func TestRisikoAbrufErneuertSpielseite(t *testing.T) {
	room := risikoApiRaum(t)
	risikoApiSpiel(t)
	p := room.Players["anna"]
	p.Last = time.Now().Add(-4 * time.Minute)
	p.ImSpiel = time.Time{}
	room.Players["anna"] = p

	code, antwort := risikoApiRuf(t, "TG-API", "anna", "", nil)
	if code != http.StatusOK || antwort["game"] == nil {
		t.Fatalf("Abruf: %d %v", code, antwort)
	}
	frisch := room.Players["anna"].ImSpiel
	if frisch.IsZero() || time.Since(frisch) > 5*time.Second {
		t.Fatalf("ImSpiel wurde beim Abruf nicht erneuert: %v", frisch)
	}
	if room.Risiko == nil {
		t.Fatal("Partie wurde beim Abruf gelöscht")
	}
}

func risikoApiSpiel(t *testing.T) *RisikoSpiel {
	t.Helper()
	_, antwort := risikoApiRuf(t, "TG-API", "anna", "create", map[string]any{"anzahl": 3})
	if _, ok := antwort["game"]; !ok {
		t.Fatalf("create ohne Spiel: %v", antwort)
	}
	for _, id := range []string{"ben", "carla"} {
		risikoApiRuf(t, "TG-API", id, "join", nil)
		risikoApiRuf(t, "TG-API", id, "ready", nil)
	}
	code, antwort := risikoApiRuf(t, "TG-API", "anna", "start", nil)
	if code != 200 {
		t.Fatalf("start: %d %v", code, antwort)
	}
	spiel, _ := antwort["game"].(map[string]any)
	if spiel == nil {
		t.Fatalf("start ohne Spiel: %v", antwort)
	}
	return rooms["TG-API"].Risiko
}

func TestRisikoApiLobbyUndStart(t *testing.T) {
	risikoApiRaum(t)
	g := risikoApiSpiel(t)
	if g.Status != risikoStatusAktiv || len(g.Gebiete) != 47 {
		t.Fatalf("Start: %s, %d Gebiete", g.Status, len(g.Gebiete))
	}
	if len(g.Spieler) != 3 {
		t.Fatalf("%d Sitze", len(g.Spieler))
	}
	for _, sp := range g.Spieler {
		if sp.Bot || sp.Name == "" {
			t.Fatalf("kein menschlicher Sitz: %+v", sp)
		}
	}
}

func TestRisikoApiPruefungen(t *testing.T) {
	risikoApiRaum(t)
	g := risikoApiSpiel(t)

	// Aufstellung abkürzen, damit die Zugphase geprüft werden kann.
	for k := range g.Spieler {
		g.Spieler[k].StartPool = 0
	}
	risikoAufstellungBeenden(g)
	mensch := -1
	for k := range g.Spieler {
		if !g.Spieler[k].Bot {
			mensch = k
			break
		}
	}
	if mensch != 0 {
		g.AmZug = mensch
	}
	eigen := risikoGebieteVon(g, mensch)[0]
	fremd := ""
	for _, id := range risikoGebieteVon(g, (mensch+1)%len(g.Spieler)) {
		fremd = id
		break
	}
	id := g.Spieler[mensch].ID

	if code, _ := risikoApiRuf(t, "TG-API", id, "setzen", map[string]any{"gebiet": fremd}); code != http.StatusConflict {
		t.Fatalf("fremdes Gebiet: %d", code)
	}
	if code, _ := risikoApiRuf(t, "TG-API", id, "setzen", map[string]any{"gebiet": eigen}); code != 200 {
		t.Fatalf("eigenes Gebiet: %d", code)
	}
	// Ein Spieler, der nicht am Zug ist, darf nichts tun.
	anderer := g.Spieler[(mensch+1)%len(g.Spieler)]
	if anderer.Bot {
		anderer = g.Spieler[(mensch+2)%len(g.Spieler)]
	}
	if anderer.ID != "" {
		if code, _ := risikoApiRuf(t, "TG-API", anderer.ID, "setzen", map[string]any{"gebiet": risikoGebieteVon(g, (mensch+1)%len(g.Spieler))[0]}); code == 200 {
			t.Fatal("Spieler außer der Reihe durfte setzen")
		}
	}
	if code, _ := risikoApiRuf(t, "TG-API", id, "angriff", map[string]any{"von": eigen, "nach": "japan"}); code != http.StatusConflict {
		t.Fatalf("Angriff ohne Nachbarschaft: %d", code)
	}
	if code, _ := risikoApiRuf(t, "TG-API", id, "unbekannt", nil); code != http.StatusConflict {
		t.Fatalf("unbekannte Aktion: %d", code)
	}
}

func TestRisikoApiGetUndWiederverbindung(t *testing.T) {
	risikoApiRaum(t)
	g := risikoApiSpiel(t)
	version := g.Version
	code, antwort := risikoApiRuf(t, "TG-API", "ben", "", nil)
	if code != 200 {
		t.Fatalf("GET: %d", code)
	}
	spiel := antwort["game"].(map[string]any)
	if int(spiel["version"].(float64)) != version {
		t.Fatal("GET liefert eine andere Version")
	}
	// Wiederverbindung: derselbe Spieler bleibt auf seinem Platz.
	code, _ = risikoApiRuf(t, "TG-API", "ben", "rejoin", nil)
	if code != 200 {
		t.Fatalf("rejoin: %d", code)
	}
	if len(rooms["TG-API"].Risiko.Spieler) != 3 {
		t.Fatal("rejoin hat einen Sitz doppelt angelegt")
	}
	// Ein Fremder ohne Platz kommt nicht in die laufende Partie.
	if code, _ := risikoApiRuf(t, "TG-API", "dora", "rejoin", nil); code != http.StatusForbidden {
		t.Fatalf("unbekannter Spieler: %d", code)
	}
}

func TestRisikoApiSpeichertStand(t *testing.T) {
	risikoApiRaum(t)
	risikoApiSpiel(t)
	// create/start haben gespeichert.
	rooms["TG-API"].Risiko.Version++
	risikoSpeichern(rooms["TG-API"])
	datei := risikoStandPfad("TG-API")
	if _, err := os.ReadFile(datei); err != nil {
		t.Fatalf("kein Spielstand: %v", err)
	}
}

func TestRisikoSichtVerbirgtFremdeHand(t *testing.T) {
	g := &RisikoSpiel{
		Status: risikoStatusAktiv,
		Spieler: []RisikoSpieler{
			{ID: "anna", Name: "Anna", Hand: []RisikoKarte{{Gebiet: "alaska", Sym: "infanterie"}}},
			{ID: "ben", Name: "Ben", Hand: []RisikoKarte{{Gebiet: "peru", Sym: "kavallerie"}}},
		},
		Stapel: []RisikoKarte{{Gebiet: "japan", Sym: "artillerie"}},
	}
	sicht := risikoSichtFuer(g, "anna")
	if len(sicht.Spieler[0].Hand) != 1 {
		t.Fatalf("eigene Hand fehlt: %v", sicht.Spieler[0].Hand)
	}
	if sicht.Spieler[1].Hand != nil {
		t.Fatalf("fremde Hand sichtbar: %v", sicht.Spieler[1].Hand)
	}
	if sicht.Stapel != nil {
		t.Fatalf("Nachziehstapel sichtbar: %v", sicht.Stapel)
	}
	if len(g.Spieler[1].Hand) != 1 || len(g.Stapel) != 1 {
		t.Fatalf("Original wurde verändert")
	}
}

// TestRisikoSichtIstTiefeKopie hält fest, dass die nach dem Unlock kodierte
// Antwort keine Maps, Slices oder Zeiger mit dem laufenden Spiel teilt.
func TestRisikoSichtIstTiefeKopie(t *testing.T) {
	g := &RisikoSpiel{
		Status: risikoStatusAktiv,
		Spieler: []RisikoSpieler{
			{ID: "anna", Name: "Anna", Hand: []RisikoKarte{{Gebiet: "alaska", Sym: "infanterie"}}},
			{ID: "ben", Name: "Ben", Hand: []RisikoKarte{{Gebiet: "peru", Sym: "kavallerie"}}},
		},
		Gebiete:      map[string]*RisikoGebiet{"alaska": {Besitzer: 0, Armeen: 3}},
		Hauptstaedte: []string{"alaska"},
		Missionen:    []RisikoMission{{Art: "kontinent", Kont: []string{"nordamerika"}, Text: "Test"}},
		Teams:        []int{0},
		Ablage:       []RisikoKarte{{Gebiet: "peru", Sym: "artillerie"}},
		Log:          []RisikoEintrag{{Text: "Start"}},
		Nachruecken:  &RisikoNachruecken{Von: "alaska", Nach: "peru", Max: 3},
		LetzterKampf: &RisikoKampf{
			Von: "alaska", Nach: "peru", AW: []int{6}, DW: []int{2}, Vorher: 3,
		},
	}
	sicht := risikoSichtFuer(g, "anna")

	// Das Original ändern: Die Sicht muss auf ihren eigenen Daten bleiben.
	g.Gebiete["alaska"].Armeen = 99
	g.Gebiete["peru"] = &RisikoGebiet{Besitzer: 1, Armeen: 1}
	g.Spieler[0].Hand[0].Gebiet = "geaendert"
	g.Hauptstaedte[0] = "peru"
	g.Missionen[0].Kont[0] = "suedamerika"
	g.Teams[0] = 1
	g.Ablage[0].Gebiet = "geaendert"
	g.Log[0].Text = "geaendert"
	g.Nachruecken.Max = 99
	g.LetzterKampf.AW[0] = 99
	g.LetzterKampf.Vorher = 99

	if sicht.Gebiete["alaska"].Armeen != 3 {
		t.Fatalf("Gebietskopie geteilt: %d", sicht.Gebiete["alaska"].Armeen)
	}
	if _, da := sicht.Gebiete["peru"]; da {
		t.Fatal("neue Gebietsmap des Originals in der Sicht")
	}
	if sicht.Spieler[0].Hand[0].Gebiet != "alaska" {
		t.Fatalf("eigene Hand geteilt: %+v", sicht.Spieler[0].Hand)
	}
	if sicht.Hauptstaedte[0] != "alaska" || sicht.Missionen[0].Kont[0] != "nordamerika" {
		t.Fatal("Hauptstädte oder Missionen geteilt")
	}
	if sicht.Teams[0] != 0 || sicht.Ablage[0].Gebiet != "peru" || sicht.Log[0].Text != "Start" {
		t.Fatal("Teams, Ablage oder Log geteilt")
	}
	if sicht.Nachruecken.Max != 3 || sicht.LetzterKampf.AW[0] != 6 || sicht.LetzterKampf.Vorher != 3 {
		t.Fatal("Nachrücken oder Kampf geteilt")
	}
	if sicht.Spieler[1].Hand != nil {
		t.Fatal("fremde Hand sichtbar")
	}

	// Auch Änderungen an der Sicht dürfen den Spielstand nicht berühren.
	sicht.Gebiete["alaska"].Armeen = 7
	sicht.Spieler[0].Hand[0].Gebiet = "sicht"
	if g.Gebiete["alaska"].Armeen != 99 || g.Spieler[0].Hand[0].Gebiet != "geaendert" {
		t.Fatal("Sicht und Original teilen noch Daten")
	}
}

// TestRisikoSichtParallelSicher bildet den echten Ablauf nach: Der Handler
// baut die Sicht unter mu, gibt mu frei und kodiert erst danach. Parallel
// schreibt der Spielzug in den Originalstand. Ohne tiefe Kopie meldet der
// Race-Detektor hier einen Zugriff auf dieselbe Map beziehungsweise Slice.
func TestRisikoSichtParallelSicher(t *testing.T) {
	g := &RisikoSpiel{
		Status: risikoStatusAktiv,
		Spieler: []RisikoSpieler{
			{ID: "anna", Name: "Anna", Hand: []RisikoKarte{{Gebiet: "alaska", Sym: "infanterie"}}},
			{ID: "ben", Name: "Ben"},
		},
		Gebiete:      map[string]*RisikoGebiet{"alaska": {Besitzer: 0, Armeen: 3}},
		Hauptstaedte: []string{"alaska"},
		Missionen:    []RisikoMission{{Art: "kontinent", Kont: []string{"nordamerika"}}},
		Teams:        []int{0},
		Ablage:       []RisikoKarte{{Gebiet: "peru"}},
		Log:          []RisikoEintrag{{Text: "Start"}},
		Nachruecken:  &RisikoNachruecken{Max: 3},
		LetzterKampf: &RisikoKampf{AW: []int{6}, DW: []int{2}},
	}
	var mu sync.Mutex
	var wg sync.WaitGroup
	for i := 0; i < 200; i++ {
		wg.Add(2)
		go func(i int) {
			defer wg.Done()
			mu.Lock()
			g.Gebiete["alaska"].Armeen++
			g.Gebiete["neu"] = &RisikoGebiet{Besitzer: 1, Armeen: i}
			g.Spieler[0].Hand[0].Gebiet = "alaska"
			g.Spieler[0].Hand = append(g.Spieler[0].Hand, RisikoKarte{Gebiet: "peru"})
			g.Ablage = append(g.Ablage, RisikoKarte{Gebiet: "japan"})
			g.Log = append(g.Log, RisikoEintrag{Text: "Zug"})
			g.Missionen[0].Kont[0] = "nordamerika"
			g.Nachruecken.Max++
			g.LetzterKampf.AW[0]++
			mu.Unlock()
		}(i)
		go func() {
			defer wg.Done()
			mu.Lock()
			sicht := risikoSichtFuer(g, "anna")
			mu.Unlock()
			_, _ = json.Marshal(sicht)
		}()
	}
	wg.Wait()
}

func TestRisikoBotTreibenAmRaum(t *testing.T) {
	risikoApiRaum(t)
	g := risikoApiSpiel(t)
	// Die beiden Menschen sofort fertig stellen, dann ist der Bot am Zug.
	for k := range g.Spieler {
		g.Spieler[k].StartPool = 0
	}
	risikoAufstellungBeenden(g)
	// Züge der Menschen überspringen, bis der Bot dran ist.
	for i := 0; i < 4 && !g.Spieler[g.AmZug].Bot; i++ {
		g.Pool = 0
		_ = risikoEndeVerstaerken(g, g.AmZug)
		_ = risikoEndeAngriff(g, g.AmZug)
		_ = risikoZugEnde(g, g.AmZug)
	}
	if !g.Spieler[g.AmZug].Bot {
		t.Skip("in dieser Verteilung kam kein Bot an die Reihe")
	}
	vorher := g.Version
	jetzt := time.Now()
	for i := 0; i < 40 && g.Spieler[g.AmZug].Bot && g.Status == risikoStatusAktiv; i++ {
		risikoBotTreiben(rooms["TG-API"], jetzt.Add(time.Duration(i)*time.Second))
	}
	if g.Version == vorher {
		t.Fatal("der Bot hat nichts getan")
	}
	if g.BotPlan != nil && g.AmZug == 2 && g.Status == risikoStatusAktiv {
		// Ein laufender Plan ist in Ordnung; entscheidend ist, dass Züge kamen.
		t.Logf("Plan mit %d Schritten offen", len(g.BotPlan))
	}
}

func TestRisikoRevancheOhneAutomatischeBereitschaft(t *testing.T) {
	risikoApiRaum(t)
	g := risikoApiSpiel(t)
	g.Status = risikoStatusBeendet
	g.Sieger = 0

	if code, antwort := risikoApiRuf(t, "TG-API", "anna", "neu", nil); code != 200 {
		t.Fatalf("neu: %d %v", code, antwort)
	}
	if g.Status != risikoStatusLobby {
		t.Fatalf("nach neu: Status %q", g.Status)
	}
	// In einer Runde mit drei Menschen darf niemand automatisch bereit sein –
	// auch der Gastgeber nicht. Alle bestätigen selbst.
	for _, p := range g.Spieler {
		if p.Bereit {
			t.Fatalf("automatische Bereitschaft nach Revanche: %+v", p)
		}
	}
	if code, antwort := risikoApiRuf(t, "TG-API", "anna", "start", nil); code != http.StatusConflict {
		t.Fatalf("start ohne Bereitschaft: %d %v", code, antwort)
	}
	for _, id := range []string{"ben", "carla"} {
		risikoApiRuf(t, "TG-API", id, "ready", nil)
	}
	if code, antwort := risikoApiRuf(t, "TG-API", "anna", "start", nil); code != http.StatusConflict {
		t.Fatalf("start ohne Gastgeber-Bereitschaft: %d %v", code, antwort)
	}
	risikoApiRuf(t, "TG-API", "anna", "ready", nil)
	if code, antwort := risikoApiRuf(t, "TG-API", "anna", "start", nil); code != 200 {
		t.Fatalf("start nach Revanche: %d %v", code, antwort)
	}
	if g.Status != risikoStatusAktiv || len(g.Gebiete) != 47 {
		t.Fatalf("Revanche: %s, %d Gebiete", g.Status, len(g.Gebiete))
	}
}

// risikoApiRufHuelle schickt den Ruf durch withIdentity – die Prüfung, die im
// echten Server vor jedem /api/-Aufruf steht.
func risikoApiRufHuelle(t *testing.T, code, id, token, action string, daten map[string]any) int {
	t.Helper()
	ziel := "/api/risiko?room=" + code + "&id=" + id + "&token=" + token
	if action != "" {
		ziel += "&action=" + action
	}
	if daten == nil {
		daten = map[string]any{}
	}
	roh, _ := json.Marshal(daten)
	req := httptest.NewRequest(http.MethodPost, ziel, strings.NewReader(string(roh)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(risikoSpielHandler)).ServeHTTP(rec, req)
	return rec.Code
}

func TestApiFremdeKennungImRumpfWirdIgnoriert(t *testing.T) {
	room := risikoApiRaum(t)
	g := risikoApiSpiel(t)
	// Anna und Ben bekommen echte Tokens, damit die Hülle prüfen kann.
	mu.Lock()
	anna := room.Players["anna"]
	anna.Token = "anna-token-1234567890"
	room.Players["anna"] = anna
	ben := room.Players["ben"]
	ben.Token = "ben-token-12345678901"
	room.Players["ben"] = ben
	mu.Unlock()

	// Annas Token, aber Bens Kennung im Rumpf: Der Rumpf wird nicht mehr
	// gelesen – die Aktion gilt Anna, nicht Ben.
	if code := risikoApiRufHuelle(t, "TG-API", "anna", anna.Token, "aufgeben", map[string]any{"id": "ben"}); code != http.StatusOK {
		t.Fatalf("fremde Rumpf-Kennung: %d statt 200", code)
	}
	if g.Status != risikoStatusBeendet || g.SiegGrund != "Anna gibt auf." {
		t.Fatalf("Rumpf-Kennung hat gewirkt: %s %q", g.Status, g.SiegGrund)
	}
	// Ein fremdes Token bleibt abgewiesen, auch mit richtiger Kennung.
	if code := risikoApiRufHuelle(t, "TG-API", "anna", "ben-token-12345678901", "aufgeben", nil); code != http.StatusForbidden {
		t.Fatalf("fremdes Token: %d statt 403", code)
	}
}

func risikoApiLobby(t *testing.T, anzahl int) *RisikoSpiel {
	t.Helper()
	risikoApiRaum(t)
	if code, antwort := risikoApiRuf(t, "TG-API", "anna", "create", map[string]any{"anzahl": anzahl}); code != http.StatusOK {
		t.Fatalf("create: %d %v", code, antwort)
	}
	g := rooms["TG-API"].Risiko
	if g == nil || g.Status != risikoStatusLobby {
		t.Fatalf("keine Lobby: %+v", g)
	}
	return g
}

// Der Gast bricht nur seine eigene Warteanfrage ab: Die Lobby bleibt für den
// Gastgeber stehen, der Sitz verschwindet aus dem Spiel und aus dem Raum.
func TestRisikoLobbyVerlassenGastBleibtFuerHost(t *testing.T) {
	g := risikoApiLobby(t, 2)
	if code, antwort := risikoApiRuf(t, "TG-API", "ben", "join", nil); code != http.StatusOK {
		t.Fatalf("join: %d %v", code, antwort)
	}
	version := g.Version
	code, antwort := risikoApiRuf(t, "TG-API", "ben", "leave", nil)
	if code != http.StatusOK || antwort["left"] != true {
		t.Fatalf("leave: %d %v", code, antwort)
	}
	room := rooms["TG-API"]
	if room == nil || room.Risiko == nil {
		t.Fatal("Lobby wurde beim Verlassen des Gasts gelöscht")
	}
	spiel := room.Risiko
	if spiel.Status != risikoStatusLobby || len(spiel.Spieler) != 1 {
		t.Fatalf("Lobby: %s, %d Sitze", spiel.Status, len(spiel.Spieler))
	}
	if spiel.Spieler[0].ID != "anna" || spiel.HostID != "anna" {
		t.Fatalf("Host oder Sitz verändert: %+v", spiel)
	}
	if spiel.Version <= version {
		t.Fatalf("Version nicht erhöht: %d", spiel.Version)
	}
	if _, da := room.Players["ben"]; da {
		t.Fatal("Ben blieb im Raum")
	}
}

// Geht der Gastgeber, übernimmt der nächste Mensch; die anderen bleiben in
// ihrer Lobby und müssen nicht neu beitreten.
func TestRisikoLobbyVerlassenHostUebergibt(t *testing.T) {
	g := risikoApiLobby(t, 3)
	for _, id := range []string{"ben", "carla"} {
		if code, antwort := risikoApiRuf(t, "TG-API", id, "join", nil); code != http.StatusOK {
			t.Fatalf("join %s: %d %v", id, code, antwort)
		}
	}
	version := g.Version
	if code, antwort := risikoApiRuf(t, "TG-API", "anna", "leave", nil); code != http.StatusOK {
		t.Fatalf("leave: %d %v", code, antwort)
	}
	room := rooms["TG-API"]
	if room == nil || room.Risiko == nil {
		t.Fatal("Lobby wurde trotz verbleibender Spieler gelöscht")
	}
	spiel := room.Risiko
	if len(spiel.Spieler) != 2 || spiel.Spieler[0].ID != "ben" || spiel.Spieler[1].ID != "carla" {
		t.Fatalf("Sitze nach Hostabgang: %+v", spiel.Spieler)
	}
	if spiel.HostID != "ben" || !spiel.Spieler[0].Bereit {
		t.Fatalf("Hostübergabe fehlt: %+v", spiel.Spieler)
	}
	if spiel.Spieler[0].Farbe != risikoFarben[0] || spiel.Spieler[1].Farbe != risikoFarben[1] {
		t.Fatalf("Farben nicht neu vergeben: %+v", spiel.Spieler)
	}
	if spiel.Version <= version {
		t.Fatalf("Version nicht erhöht: %d", spiel.Version)
	}
	if _, da := room.Players["anna"]; da {
		t.Fatal("Anna blieb im Raum")
	}
}

// Der letzte Mensch nimmt die Lobby mit: Raum, Spielstand und Datei sind weg.
func TestRisikoLobbyVerlassenLetzterLoeschtPartie(t *testing.T) {
	risikoApiLobby(t, 2)
	datei := risikoStandPfad("TG-API")
	if _, err := os.Stat(datei); err != nil {
		t.Fatalf("create hat keinen Stand gespeichert: %v", err)
	}
	if code, antwort := risikoApiRuf(t, "TG-API", "anna", "leave", nil); code != http.StatusOK {
		t.Fatalf("leave: %d %v", code, antwort)
	}
	room := rooms["TG-API"]
	if room == nil {
		t.Fatal("Raum wurde gelöscht, obwohl noch Zuschauer darin sind")
	}
	if room.Risiko != nil {
		t.Fatalf("leere Lobby blieb stehen: %+v", room.Risiko)
	}
	if _, da := room.Players["anna"]; da {
		t.Fatal("Anna blieb im Raum")
	}
	if _, err := os.Stat(datei); !os.IsNotExist(err) {
		t.Fatalf("Spielstand blieb liegen: %v", err)
	}
}

// Ein Tab, der geschlossen wird, meldet sich über /api/raum/verlassen. Nach
// der Schonfrist räumt cleanPlayers den Platz über denselben Lobby-Weg auf.
func TestRisikoLobbyTabSchliessenRaeumtSitzAuf(t *testing.T) {
	risikoApiLobby(t, 2)
	risikoApiRuf(t, "TG-API", "ben", "join", nil)
	room := rooms["TG-API"]
	p := room.Players["ben"]
	p.WegSeit = time.Now().Add(-abgangFrist - time.Second)
	p.Last = p.WegSeit.Add(-time.Second)
	room.Players["ben"] = p
	room.cleanPlayers()
	if room.Risiko == nil || len(room.Risiko.Spieler) != 1 || room.Risiko.Spieler[0].ID != "anna" {
		t.Fatalf("geschlossener Tab nicht aufgeräumt: %+v", room.Risiko)
	}
	if _, da := room.Players["ben"]; da {
		t.Fatal("Ben blieb nach geschlossenem Tab im Raum")
	}
}

// Auch ein stiller Verbindungsverlust räumt den Lobby-Sitz weg, ohne die
// verbliebenen Spieler zu treffen.
func TestRisikoLobbyVerbindungRaeumtSitzAuf(t *testing.T) {
	risikoApiLobby(t, 2)
	risikoApiRuf(t, "TG-API", "ben", "join", nil)
	room := rooms["TG-API"]
	p := room.Players["ben"]
	p.Last = time.Now().Add(-presenceTimeout - time.Second)
	p.WegSeit = time.Time{}
	room.Players["ben"] = p
	room.cleanPlayers()
	if room.Risiko == nil || len(room.Risiko.Spieler) != 1 || room.Risiko.Spieler[0].ID != "anna" {
		t.Fatalf("Verbindungsverlust nicht aufgeräumt: %+v", room.Risiko)
	}
	if _, da := room.Players["ben"]; da {
		t.Fatal("Ben blieb nach Verbindungsverlust im Raum")
	}
}

// In einer laufenden Partie bleibt „Aufgeben“ der richtige Weg; ein Abbruch
// darf die anderen nicht mitten im Spiel aus dem Tisch werfen.
func TestRisikoLobbyVerlassenAktivePartieAbgelehnt(t *testing.T) {
	risikoApiRaum(t)
	g := risikoApiSpiel(t)
	version := g.Version
	code, _ := risikoApiRuf(t, "TG-API", "ben", "leave", nil)
	if code != http.StatusConflict {
		t.Fatalf("leave in aktiver Partie: %d statt 409", code)
	}
	room := rooms["TG-API"]
	if room == nil || room.Risiko == nil || len(room.Risiko.Spieler) != 3 {
		t.Fatalf("aktive Partie wurde verändert: %+v", room)
	}
	if room.Risiko.Version != version {
		t.Fatalf("Version der aktiven Partie geändert: %d", room.Risiko.Version)
	}
	if _, da := room.Players["ben"]; !da {
		t.Fatal("Ben wurde aus dem Raum geworfen")
	}
}

// Wer nur im Raum steht und noch nicht am Tisch sitzt, kann den Raum trotzdem
// sauber verlassen; eine bestehende Lobby bleibt unberührt.
func TestRisikoRaumVerlassenOhneSitz(t *testing.T) {
	risikoApiLobby(t, 2)
	room := rooms["TG-API"]
	room.Players["dora"] = Player{Name: "Dora", Last: time.Now()}
	if code, antwort := risikoApiRuf(t, "TG-API", "dora", "leave", nil); code != http.StatusOK {
		t.Fatalf("leave ohne Sitz: %d %v", code, antwort)
	}
	if room.Risiko == nil || len(room.Risiko.Spieler) != 1 || room.Risiko.Spieler[0].ID != "anna" {
		t.Fatalf("Lobby nach Raumverlassen verändert: %+v", room.Risiko)
	}
	if _, da := room.Players["dora"]; da {
		t.Fatal("Dora blieb im Raum")
	}
}

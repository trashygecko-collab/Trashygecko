package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strconv"
	"strings"
	"testing"
	"time"
)

// lobbyAltListe ist die bisherige Ausgabe von /api/rooms in alter Reihenfolge.
var lobbyAltListe = []struct{ id, name string }{
	{"tictactoe", "TicTacToe"},
	{"viergewinnt", "Vier gewinnt"},
	{"dame", "Dame"},
	{"paare", "Paare finden"},
	{"kaesekaestche", "Käsekästchen"},
	{"sim", "Sim"},
	{"kalaha", "Kalaha"},
	{"streichholzspiel", "Streichholzspiel"},
	{"muehle", "Mühle"},
	{"reversi", "Reversi"},
	{"hold", "Hold the Line"},
	{"skyjo", "Skyjo"},
	{"romme", "Rommé"},
	{"canasta", "Canasta"},
	{"skat", "Skat"},
	{"schafkopf", "Schafkopf"},
	{"doppelkopf", "Doppelkopf"},
	{"bridge", "Bridge"},
	{"watten", "Watten"},
	{"binokel", "Binokel"},
	{"cabo", "Cabo"},
	{"gaigel", "Gaigel"},
	{"ssp", "Schere, Stein, Papier"},
	{"kopfoderzahl", "Kopf oder Zahl"},
	{"sos", "SOS"},
	{"kniffel", "Kniffel"},
	{"zehntausend", "10.000"},
	{"maexchen", "Lügen Mäxchen"},
	{"chicago", "Chicago"},
	{"shipcrew", "Ship Captain Crew"},
	{"halma", "Halma"},
	{"minensucher", "Minensucher"},
	{"puzzle15", "15-Puzzle"},
	{"sokoban", "Sokoban"},
	{"bejeweled", "Bejeweled"},
	{"samegame", "SameGame"},
	{"sudoku", "Sudoku"},
	{"schach", "Schach"},
	{"go", "Go"},
	{"backgammon", "Backgammon"},
	{"sechsundsechzig", "Sechsundsechzig"},
}

// lobbyNeuListe sind die 40 zusätzlich aufgenommenen Spiele in der
// Reihenfolge der Zuordnung.
var lobbyNeuListe = []string{
	"der-turm", "eins-bis-sechzehn", "fenster", "rentmeister",
	"streichhoelzer", "teure-sieben", "unter-oder-ueber", "wuerfelpoker",
	"maumau", "uno", "schwimmen", "arschloch", "poker", "menschaerger",
	"labyrinth", "mastermind", "memory", "risiko", "tetris", "einsxeins",
	"geckoclever", "pig", "ferkelspiel", "doodlejump", "bingo", "domino", "schlangen",
	"gaensespiel", "pong", "geckovolley", "geckoreborn", "geckorunner",
	"flappybird", "frogger", "pacman", "invaders", "arkanoid", "voigtzone", "geckoshooter",
	"bubble", "galgen", "wortsuche", "tron", "bomberman", "snake",
	"schiffe", "siebzehn", "quizshow",
}

var lobbyWuerfelIDs = []string{
	"der-turm", "eins-bis-sechzehn", "fenster", "rentmeister",
	"streichhoelzer", "teure-sieben", "unter-oder-ueber", "wuerfelpoker",
}

// lobbyZusatzListe sind die später ergänzten Spiele hinter der bisherigen
// Zuordnung: Gecko Wars und C64.
var lobbyZusatzListe = []string{"geckowars", "dingbat", "c64", "airhockey", "weristes", "geckolabyrinth", "geckodungeon"}

// lobbyAusgeschlossen sind bewusst nicht in der Raumliste.
var lobbyAusgeschlossen = []string{"malen"}

func lobbyTestStatus(id string) string {
	switch id {
	case "chicago", "shipcrew", "tron", "bomberman", "snake":
		return "runde"
	case "sechsundsechzig", "geckoclever", "pig", "ferkelspiel", "doodlejump", "bingo",
		"domino", "schlangen", "gaensespiel", "pong", "geckovolley",
		"geckoreborn", "geckorunner", "flappybird", "frogger", "pacman", "invaders", "voigtzone", "geckoshooter", "airhockey", "bubble", "galgen", "wortsuche":
		return "spiel"
	case "schiffe":
		return "setzen"
	case "siebzehn":
		return "bank"
	case "quizshow":
		return "aufloesung"
	case "geckowars", "dingbat", "c64":
		return "invited"
	}
	return "active"
}

// lobbyTestSpielSetzen setzt das Partiefeld zu einer Spiel-ID per Reflektion.
// statusPflicht gilt für alle Spiele mit Statusfeld; nur Malen hat keines.
func lobbyTestSpielSetzen(t *testing.T, room *Room, id, status string, statusPflicht bool) {
	t.Helper()
	feldName := spielFeld[id]
	if feldName == "" {
		t.Fatalf("%s: kein Raumfeld in spielFeld", id)
	}
	rv := reflect.ValueOf(room).Elem()
	fv := rv.FieldByName(feldName)
	if !fv.IsValid() || fv.Kind() != reflect.Ptr {
		t.Fatalf("%s: Raumfeld %s ist kein Zeiger", id, feldName)
	}
	g := reflect.New(fv.Type().Elem())
	sf := g.Elem().FieldByName("Status")
	if sf.IsValid() && sf.CanSet() && sf.Kind() == reflect.String {
		sf.SetString(status)
	} else if statusPflicht {
		t.Fatalf("%s: Raumfeld %s hat kein Statusfeld", id, feldName)
	}
	// Alle Würfelspiele teilen sich Room.Wuerfel; die Spiel-ID unterscheidet sie.
	if feldName == "Wuerfel" {
		sp := g.Elem().FieldByName("Spiel")
		if !sp.IsValid() || !sp.CanSet() || sp.Kind() != reflect.String {
			t.Fatalf("%s: Raumfeld Wuerfel hat kein Spiel-Feld", id)
		}
		sp.SetString(id)
	}
	fv.Set(g)
}

func lobbyTestSichtbar(t *testing.T, id, status string, sichtbar bool) {
	t.Helper()
	room := &Room{}
	lobbyTestSpielSetzen(t, room, id, status, id != "malen")
	if got := room.lobbySpielName() != ""; got != sichtbar {
		t.Fatalf("%s mit Status %q: sichtbar=%v, erwartet %v", id, status, got, sichtbar)
	}
}

func TestLobbySpieleAusRegister(t *testing.T) {
	reg := registerLesen(t)
	registerIDs := map[string]RegisterSpiel{}
	for _, s := range reg.Spiele {
		registerIDs[s.ID] = s
	}
	if len(lobbyAltListe) != 41 {
		t.Fatalf("alte Lobbyliste hat %d Spiele, erwartet 41", len(lobbyAltListe))
	}
	if len(lobbyNeuListe) != 48 {
		t.Fatalf("neue Lobbyliste hat %d Spiele, erwartet 48", len(lobbyNeuListe))
	}
	gesucht := len(lobbyAltListe) + len(lobbyNeuListe) + len(lobbyZusatzListe)
	if len(lobbySpiele) != gesucht {
		t.Fatalf("Zuordnung hat %d Spiele, erwartet %d", len(lobbySpiele), gesucht)
	}

	altSet := map[string]bool{}
	for i, alt := range lobbyAltListe {
		altSet[alt.id] = true
		if lobbySpiele[i].id != alt.id {
			t.Fatalf("Platz %d: ID %q statt %q", i, lobbySpiele[i].id, alt.id)
		}
		s, ok := registerIDs[alt.id]
		if !ok {
			t.Fatalf("%s: fehlt im Register", alt.id)
		}
		if nameFuer(alt.id) != s.Name {
			t.Fatalf("%s: nameFuer=%q, Register=%q", alt.id, nameFuer(alt.id), s.Name)
		}
		got := lobbySpiele[i].altName
		if got == "" {
			got = nameFuer(alt.id)
		}
		if got != alt.name {
			t.Fatalf("%s: Anzeige %q statt bisher %q", alt.id, got, alt.name)
		}
	}

	// Die 40 neuen Spiele stehen vollständig, eindeutig und in fester
	// Reihenfolge hinter den alten 41; ihre Namen kommen aus dem Register.
	neuSet := map[string]bool{}
	for j, id := range lobbyNeuListe {
		index := len(lobbyAltListe) + j
		if lobbySpiele[index].id != id {
			t.Fatalf("Platz %d: ID %q statt %q", index, lobbySpiele[index].id, id)
		}
		if neuSet[id] || altSet[id] {
			t.Fatalf("%s: doppelt in der Lobby-Zuordnung", id)
		}
		neuSet[id] = true
		s, ok := registerIDs[id]
		if !ok {
			t.Fatalf("%s: fehlt im Register", id)
		}
		if lobbySpiele[index].altName != "" {
			t.Fatalf("%s: neues Spiel hat altName %q", id, lobbySpiele[index].altName)
		}
		if nameFuer(id) != s.Name {
			t.Fatalf("%s: nameFuer=%q, Register=%q", id, nameFuer(id), s.Name)
		}
	}
	// Die später ergänzten Spiele stehen vollständig hinter den alten 41 und
	// den 40 neuen; auch ihre Namen kommen aus dem Register.
	for k, id := range lobbyZusatzListe {
		index := len(lobbyAltListe) + len(lobbyNeuListe) + k
		if lobbySpiele[index].id != id {
			t.Fatalf("Platz %d: ID %q statt %q", index, lobbySpiele[index].id, id)
		}
		if neuSet[id] || altSet[id] {
			t.Fatalf("%s: doppelt in der Lobby-Zuordnung", id)
		}
		neuSet[id] = true
		s, ok := registerIDs[id]
		if !ok {
			t.Fatalf("%s: fehlt im Register", id)
		}
		if lobbySpiele[index].altName != "" {
			t.Fatalf("%s: späteres Spiel hat altName %q", id, lobbySpiele[index].altName)
		}
		if nameFuer(id) != s.Name {
			t.Fatalf("%s: nameFuer=%q, Register=%q", id, nameFuer(id), s.Name)
		}
	}
	gesehen := map[string]bool{}
	for _, e := range lobbySpiele {
		if gesehen[e.id] {
			t.Fatalf("%s: doppelt in lobbySpiele", e.id)
		}
		gesehen[e.id] = true
	}

	// Malen bleibt ausgeschlossen.
	ausschlussSet := map[string]bool{}
	for _, id := range lobbyAusgeschlossen {
		ausschlussSet[id] = true
		if _, da := lobbySpieleNachID(id); da {
			t.Fatalf("%s: ausgeschlossenes Spiel steht in der Lobby-Zuordnung", id)
		}
	}
	fehlend := []string{}
	for _, s := range reg.Spiele {
		if altSet[s.ID] || neuSet[s.ID] {
			continue
		}
		fehlend = append(fehlend, s.ID)
		if !ausschlussSet[s.ID] {
			t.Fatalf("%s: fehlt in der Lobby-Zuordnung, ist aber nicht ausgeschlossen", s.ID)
		}
	}
	if len(fehlend) != len(lobbyAusgeschlossen) {
		t.Fatalf("ausgeschlossene Spiele: %d statt %d", len(fehlend), len(lobbyAusgeschlossen))
	}

	// 41 alte Räume, 40 neue Räume, Gecko Wars, C64 und ein Raum mit dem
	// ausgeschlossenen Spiel. Jeder Raum zeigt genau den erwarteten Namen.
	const prefix = "TG-LOBBY-"
	Basis := time.Now().Add(-time.Hour)
	erwartet := make([]struct{ code, name string }, 0, len(lobbySpiele)+1)
	codes := make([]string, 0, len(lobbySpiele)+1)
	mu.Lock()
	for i, alt := range lobbyAltListe {
		code := prefix + strconv.Itoa(i)
		room := &Room{
			Code:       code,
			Name:       "Lobbytest " + alt.id,
			Created:    Basis.Add(time.Duration(i) * time.Second),
			LastActive: Basis,
			Players:    map[string]Player{},
			Messages:   []Message{},
			Mutes:      map[string]time.Time{},
			MsgTimes:   map[string][]time.Time{},
		}
		lobbyTestSpielSetzen(t, room, alt.id, lobbyTestStatus(alt.id), true)
		rooms[code] = room
		codes = append(codes, code)
		erwartet = append(erwartet, struct{ code, name string }{code, alt.name})
	}
	for j, id := range lobbyNeuListe {
		code := prefix + strconv.Itoa(len(lobbyAltListe)+j)
		room := &Room{
			Code:       code,
			Name:       "Lobbytest " + id,
			Created:    Basis.Add(time.Duration(len(lobbyAltListe)+j) * time.Second),
			LastActive: Basis,
			Players:    map[string]Player{},
			Messages:   []Message{},
			Mutes:      map[string]time.Time{},
			MsgTimes:   map[string][]time.Time{},
		}
		lobbyTestSpielSetzen(t, room, id, lobbyTestStatus(id), true)
		rooms[code] = room
		codes = append(codes, code)
		erwartet = append(erwartet, struct{ code, name string }{code, nameFuer(id)})
	}
	for k, id := range lobbyZusatzListe {
		code := prefix + strconv.Itoa(len(lobbyAltListe)+len(lobbyNeuListe)+k)
		room := &Room{
			Code:       code,
			Name:       "Lobbytest " + id,
			Created:    Basis.Add(time.Duration(len(lobbyAltListe)+len(lobbyNeuListe)+k) * time.Second),
			LastActive: Basis,
			Players:    map[string]Player{},
			Messages:   []Message{},
			Mutes:      map[string]time.Time{},
			MsgTimes:   map[string][]time.Time{},
		}
		lobbyTestSpielSetzen(t, room, id, lobbyTestStatus(id), true)
		rooms[code] = room
		codes = append(codes, code)
		erwartet = append(erwartet, struct{ code, name string }{code, nameFuer(id)})
	}
	fehlCode := prefix + "FEHLT"
	fehlRoom := &Room{
		Code:       fehlCode,
		Name:       "Lobbytest ausgeschlossene Spiele",
		Created:    Basis.Add(time.Hour),
		LastActive: Basis,
		Players:    map[string]Player{},
		Messages:   []Message{},
		Mutes:      map[string]time.Time{},
		MsgTimes:   map[string][]time.Time{},
	}
	for _, id := range lobbyAusgeschlossen {
		lobbyTestSpielSetzen(t, fehlRoom, id, "active", false)
	}
	if got := fehlRoom.lobbySpielName(); got != "" {
		t.Fatalf("Raum mit ausgeschlossenen Spielen zeigt Spiel %q", got)
	}
	rooms[fehlCode] = fehlRoom
	codes = append(codes, fehlCode)
	erwartet = append(erwartet, struct{ code, name string }{fehlCode, ""})
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		for _, code := range codes {
			delete(rooms, code)
		}
		mu.Unlock()
	})

	rec := httptest.NewRecorder()
	roomsHandler(rec, httptest.NewRequest(http.MethodGet, "/api/rooms", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("Raumliste: %d %s", rec.Code, rec.Body.String())
	}
	var liste []RoomInfo
	if err := json.Unmarshal(rec.Body.Bytes(), &liste); err != nil {
		t.Fatalf("Raumliste nicht lesbar: %v", err)
	}
	var unsere []RoomInfo
	for _, r := range liste {
		if strings.HasPrefix(r.Code, prefix) {
			unsere = append(unsere, r)
		}
	}
	if len(unsere) != len(erwartet) {
		t.Fatalf("%d Testräume in der Liste, erwartet %d", len(unsere), len(erwartet))
	}
	for i, w := range erwartet {
		if unsere[i].Code != w.code || unsere[i].Game != w.name {
			t.Fatalf("Platz %d: %s/%q, erwartet %s/%q",
				i, unsere[i].Code, unsere[i].Game, w.code, w.name)
		}
	}

	// Die acht Würfelspiele erzeugen acht verschiedene Anzeigen, und ein
	// fremdes g.Spiel passt zu keinem von ihnen.
	wuerfelNamen := map[string]bool{}
	for _, id := range lobbyWuerfelIDs {
		lobbyTestSichtbar(t, id, "active", true)
		lobbyTestSichtbar(t, id, "invited", true)
		lobbyTestSichtbar(t, id, "finished", false)
		name := nameFuer(id)
		if wuerfelNamen[name] {
			t.Fatalf("%s: Würfelname %q doppelt", id, name)
		}
		wuerfelNamen[name] = true
		room := &Room{Wuerfel: &wuerfelPartie{Spiel: "fremd-" + id, Status: "active"}}
		if got := room.lobbySpielName(); got != "" {
			t.Fatalf("%s: fremdes g.Spiel zeigt %q", id, got)
		}
	}
	if len(wuerfelNamen) != len(lobbyWuerfelIDs) {
		t.Fatalf("nur %d verschiedene Würfelanzeigen, erwartet %d",
			len(wuerfelNamen), len(lobbyWuerfelIDs))
	}

	// Besondere Statusregeln der alten und neuen Spiele.
	for _, fall := range []struct {
		id, status string
		sichtbar   bool
	}{
		{"chicago", "runde", true},
		{"shipcrew", "runde", true},
		{"sechsundsechzig", "spiel", true},
		{"tictactoe", "invited", true},
		{"tictactoe", "ende", false},
		{"sechsundsechzig", "active", false},
		// Gruppe 1: active/invited.
		{"maumau", "active", true},
		{"maumau", "invited", true},
		{"maumau", "finished", false},
		{"poker", "active", true},
		{"poker", "ende", false},
		{"einsxeins", "invited", true},
		{"einsxeins", "active", true},
		{"einsxeins", "finished", false},
		{"tetris", "invited", true},
		{"tetris", "active", true},
		{"tetris", "finished", false},
		// Gruppe 2: spiel/invited.
		{"pig", "invited", true},
		{"pig", "spiel", true},
		{"pig", "ende", false},
		{"ferkelspiel", "spiel", true},
		{"ferkelspiel", "ende", false},
		{"doodlejump", "spiel", true},
		{"doodlejump", "ende", false},
		{"bingo", "spiel", true},
		{"bingo", "ende", false},
		{"domino", "spiel", true},
		{"domino", "ende", false},
		{"schlangen", "spiel", true},
		{"schlangen", "ende", false},
		{"gaensespiel", "spiel", true},
		{"gaensespiel", "ende", false},
		{"pong", "spiel", true},
		{"pong", "ende", false},
		{"geckovolley", "spiel", true},
		{"geckovolley", "ende", false},
		{"geckoreborn", "spiel", true},
		{"geckoreborn", "ergebnis", false},
		{"geckorunner", "spiel", true},
		{"geckorunner", "ergebnis", false},
		{"bubble", "spiel", true},
		{"bubble", "ende", false},
		{"galgen", "spiel", true},
		{"galgen", "ende", false},
		{"wortsuche", "invited", true},
		{"wortsuche", "spiel", true},
		{"wortsuche", "ende", false},
		// Eigene Zwischenzustände.
		{"tron", "invited", true},
		{"tron", "spiel", true},
		{"tron", "runde", true},
		{"tron", "ende", false},
		{"bomberman", "spiel", true},
		{"bomberman", "runde", true},
		{"bomberman", "ende", false},
		{"snake", "spiel", true},
		{"snake", "runde", true},
		{"snake", "ende", false},
		{"schiffe", "invited", true},
		{"schiffe", "setzen", true},
		{"schiffe", "spiel", true},
		{"schiffe", "ende", false},
		{"siebzehn", "setzen", true},
		{"siebzehn", "spiel", true},
		{"siebzehn", "bank", true},
		{"siebzehn", "ende", false},
		{"quizshow", "invited", true},
		{"quizshow", "spiel", true},
		{"quizshow", "aufloesung", true},
		{"quizshow", "ende", false},
		// Gecko Wars: eingeladen und laufend sichtbar, Ergebnis nicht.
		{"geckowars", "invited", true},
		{"geckowars", "spiel", true},
		{"geckowars", "ergebnis", false},
		{"geckowars", "active", false},
		// C64: eingeladen und laufend sichtbar, Ende und fremde Status nicht.
		{"dingbat", "invited", true},
		{"dingbat", "spiel", true},
		{"c64", "invited", true},
		{"c64", "spiel", true},
		{"c64", "ende", false},
		{"c64", "active", false},
		// Wer ist es?: eingeladen und laufend sichtbar, beendet nicht.
		{"weristes", "invited", true},
		{"weristes", "active", true},
		{"weristes", "finished", false},
		// Malen bleibt ausgeschlossen.
		{"malen", "active", false},
	} {
		lobbyTestSichtbar(t, fall.id, fall.status, fall.sichtbar)
	}
}

func lobbySpieleNachID(id string) (lobbySpielEintrag, bool) {
	for _, e := range lobbySpiele {
		if e.id == id {
			return e, true
		}
	}
	return lobbySpielEintrag{}, false
}

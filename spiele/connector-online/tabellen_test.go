// Diese Tests prüfen die aus D übernommenen Spieländerungen.
// Sie laufen ohne Build-Tag mit go test ./...

package main

import (
	"os"
	"sort"
	"strings"
	"testing"
)

// spielFeld ordnet jeder Spielkennung das Feld im Raum zu, in dem die Partie
// liegt. Genau hier waren Lücken entstanden: „17 und 4“ und „Sechsundsechzig“
// fehlten in einzelnen Tabellen, weil jede Liste für sich gepflegt wurde.
//
// Der Test prüft, dass jedes Spiel aus SUPPORTED_GAMES (der Liste in
// connector.html) in allen Spieltabellen vorkommt. Kommt ein Spiel dazu oder
// wird eines umbenannt, schlägt er fehl, bis alle Stellen nachgezogen sind.
var spielFeld = map[string]string{
	"tictactoe":        "TicTacToe",
	"viergewinnt":      "VierGewinnt",
	"dame":             "Dame",
	"paare":            "Paare",
	"menschaerger":     "Maen",
	"kaesekaestche":    "Kaese",
	"sim":              "Sim",
	"tetris":           "Tetris",
	"kalaha":           "Kalaha",
	"streichholzspiel": "Streichholz",
	"muehle":           "Muehle",
	"reversi":          "Reversi",
	"hold":             "Hold",
	"memory":           "Memory",
	"mastermind":       "Mastermind",
	"skyjo":            "Skyjo",
	"romme":            "Romme",
	"canasta":          "Canasta",
	"skat":             "Skat",
	"schafkopf":        "Schafkopf",
	"doppelkopf":       "Doppelkopf",
	"bridge":           "Bridge",
	"watten":           "Watten",
	"binokel":          "Binokel",
	"cabo":             "Cabo",
	"gaigel":           "Gaigel",
	"kniffel":          "Kniffel",
	"zehntausend":      "ZehnTausend",
	"maexchen":         "Maexchen",
	"chicago":          "Chicago",
	"shipcrew":         "ShipCrew",
	"halma":            "Halma",
	"minensucher":      "Minensucher",
	"puzzle15":         "Puzzle15",
	"sokoban":          "Sokoban",
	"bejeweled":        "Bejeweled",
	"geckolabyrinth":   "GeckoLabyrinth",
	"geckodungeon":     "GeckoDungeon",
	"samegame":         "SameGame",
	"sudoku":           "Sudoku",
	"risiko":           "Risiko",
	"labyrinth":        "Labyrinth",
	"schach":           "Schach",
	"go":               "Go",
	"backgammon":       "Backgammon",
	"maumau":           "MauMau",
	"siebzehn":         "Siebzehn",
	"schiffe":          "Schiffe",
	"pong":             "Pong",
	"airhockey":        "AirHockey",
	"geckovolley":      "GeckoVolley",
	"geckoreborn":      "GeckoReborn",
	"geckorunner":      "GeckoRunner",
	"flappybird":       "FlappyBird",
	"frogger":          "Frogger",
	"pacman":           "Pacman",
	"invaders":         "Invaders",
	"arkanoid":         "Arkanoid",
	"voigtzone":        "Voigt",
	"geckoshooter":     "GeckoShooter",
	"geckowars":        "GeckoWars",
	"tron":             "Tron",
	"c64":              "C64",
	"dingbat":          "Dingbat",
	"bomberman":        "Bomberman",
	"bubble":           "Bubble",
	"snake":            "Snake",
	"poker":            "Poker",
	"uno":              "Uno",
	"schwimmen":        "Schwimmen",
	"arschloch":        "Arschloch",
	"einsxeins":        "Rechen",
	"quizshow":         "Quiz",
	"sechsundsechzig":  "Sechsundsechzig",
	"galgen":           "Galgen",
	"ssp":              "SSP",
	"kopfoderzahl":     "KopfOderZahl",
	"weristes":         "WerIstEs",
	"sos":              "SOS",
	"bingo":            "Bingo",
	"wortsuche":        "Wortsuche",
	"domino":           "Domino",
	"schlangen":        "Schlangen",
	"geckoclever":      "GeckoClever",
	"pig":              "Pig",
	"ferkelspiel":      "Ferkel",
	"gaensespiel":      "Gaense",
	"doodlejump":       "Doodle",
	"malen":            "Mal",
	// Die 10 Würfelspiele der Sammlung teilen sich einen Tisch im Raum:
	// room.Wuerfel. Jedes Spiel hat sein eigenes Regelmodul, aber nur eine
	// Partie je Raum.
	"der-turm":          "Wuerfel",
	"eins-bis-sechzehn": "Wuerfel",
	"fenster":           "Wuerfel",
	"rentmeister":       "Wuerfel",
	"streichhoelzer":    "Wuerfel",
	"teure-sieben":      "Wuerfel",
	"unter-oder-ueber":  "Wuerfel",
	"wuerfelpoker":      "Wuerfel",
}

// spielLautSeite ist ein Eintrag aus der zentralen Spieleverwaltung.
type spielLautSeite struct {
	ID   string
	Name string
	API  string
	Pfad string
}

// spieleAusSeite liest die Spieleliste, aus der die Oberfläche ihre Auswahl
// baut: /spiele/multiplayer-register.js. Früher stand die Liste doppelt in
// connector.html; seit dem 21.11.2026 gibt es nur noch diese eine.
func spieleAusSeite(t *testing.T) []spielLautSeite {
	t.Helper()
	r := registerLesen(t)
	spiele := make([]spielLautSeite, 0, len(r.Spiele))
	for _, s := range r.Spiele {
		spiele = append(spiele, spielLautSeite{
			ID:   s.ID,
			Name: s.Name,
			Pfad: s.Pfad,
			API:  "/api/" + s.API,
		})
	}
	if len(spiele) < 20 {
		t.Fatalf("nur %d Spiele in der Spieleverwaltung gelesen", len(spiele))
	}
	return spiele
}

// funktionstext schneidet den Rumpf einer Methode aus einer Quelldatei heraus.
func funktionstext(t *testing.T, datei, kopf string) string {
	t.Helper()
	roh, err := os.ReadFile(datei)
	if err != nil {
		t.Fatalf("%s nicht lesbar: %v", datei, err)
	}
	text := string(roh)
	i := strings.Index(text, kopf)
	if i < 0 {
		t.Fatalf("%q nicht in %s gefunden", kopf, datei)
	}
	rest := text[i:]
	if ende := strings.Index(rest, "\n}\n"); ende >= 0 {
		return rest[:ende]
	}
	return rest
}

func schluessel(m map[string]string) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

func schluesselBool(m map[string]bool) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// TestSpieltabellenVollstaendig meldet jede Lücke zwischen der Spieleliste der
// Oberfläche und den Tabellen des Servers.
func TestSpieltabellenVollstaendig(t *testing.T) {
	spiele := spieleAusSeite(t)

	// Die Tabellen, in denen ein Spiel stehen muss.
	ip := funktionstext(t, "leave.go", "func (r *Room) playerInGame(")
	aktiv := funktionstext(t, "leave.go", "func (r *Room) aktivesSpiel(")
	partien := funktionstext(t, "leave.go", "func (r *Room) partien()")
	routen := funktionstext(t, "server.go", "func routes()")

	inSeite := map[string]bool{}
	for _, s := range spiele {
		inSeite[s.ID] = true

		if _, ok := spielFeld[s.ID]; !ok {
			t.Errorf("%s: fehlt in spielFeld (diesem Test) – neues Spiel?", s.ID)
		}
		api, ok := apiFuer(s.ID)
		if !ok {
			t.Errorf("%s: kein API-Name im Vertrag – „Runde anbieten“ scheitert", s.ID)
		} else {
			if s.API != "" && "/api/"+api != s.API {
				t.Errorf("%s: Vertrag zeigt auf %q, die Oberfläche auf %q", s.ID, api, s.API)
			}
			if !strings.Contains(routen, `"/api/`+api+`"`) {
				t.Errorf("%s: kein Endpunkt /api/%s in routes()", s.ID, api)
			}
		}
		if name := nameFuer(s.ID); s.Name != "" && name != s.Name {
			t.Errorf("%s: Vertrag heißt %q, die Oberfläche %q", s.ID, name, s.Name)
		}

		// Malen ist eine gemeinsame Fläche: niemand „sitzt“ darin, sie endet nie.
		feld := spielFeld[s.ID]
		if s.ID != "malen" && feld != "" {
			for name, text := range map[string]string{
				"playerInGame": ip,
				"aktivesSpiel": aktiv,
				"partien":      partien,
			} {
				if !strings.Contains(text, "r."+feld) {
					t.Errorf("%s: %s kennt das Spiel nicht (r.%s fehlt)", s.ID, name, feld)
				}
			}
		}
	}

	// Auch das Umbenennen während einer Partie muss jedes Spiel kennen.
	umbenennen := funktionstext(t, "umbenennen.go", "func (r *Room) spielerUmbenennen(")
	for _, id := range schluessel(spielFeld) {
		feld := spielFeld[id]
		if feld == "" || id == "malen" {
			continue
		}
		if !strings.Contains(umbenennen, "r."+feld) {
			t.Errorf("%s: spielerUmbenennen kennt r.%s nicht – Namen bleiben in der Partie alt", id, feld)
		}
	}
	if len(spielFeld) != len(spiele) {
		t.Errorf("spielFeld hat %d Einträge, SUPPORTED_GAMES %d", len(spielFeld), len(spiele))
	}
}

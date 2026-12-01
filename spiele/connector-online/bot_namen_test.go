package main

import (
	"net/http"
	"reflect"
	"strings"
	"testing"
)

/* Tests für die zentrale Namensvergabe der Computergegner.

   Geprüft wird, was am Tisch zählt: die Liste ist vollständig, die Namen sind
   zufällig, innerhalb einer Partie einmalig, während der Partie stabil und
   nach einem Neustart neu. */

// botSpitznamenSoll ist die Liste aus der Vorgabe – Wort für Wort.
var botSpitznamenSoll = []string{
	"Klappstuhl", "Denkpause", "Toastbrot", "BinGleichWeg", "WarIchNicht",
	"KeinPlan", "FastWach", "Huch", "Gießkanne", "GuckNurZu",
	"Blumentopf", "BisschenMüde", "Büroklammer", "SendHelp", "Oopsie",
	"Kunibert", "Rüdiger", "Gottfried", "Detlef", "Waltraud",
	"Brunhilde", "Kunigunde", "Gertrud", "Pumpernickel", "Bimmel",
	"Schimmelpfennig", "Krawinkel", "Mumpitz", "Kevin", "Chantal",
	"Jacqueline", "Bärbel", "Horst", "Karlheinz", "Herbert",
	"Dieter", "Willi", "Hannelore", "Anneliese", "Ingeborg",
	"Brigitte", "Hanspeter", "Klausdieter", "Annegret", "Lieselotte",
	"Sepp", "Schorsch", "Vroni", "Resi", "Zensi",
	"Traudl", "Frauke", "Poppo", "Busenwunder", "Kurvenwunder",
	"Schürzenjäger", "Lustmolch", "Fummel-Vroni", "Nippel-Norbert", "Betthupferl",
	"Pralle-Resi", "Sitzpinkler", "Pantoffelheld", "Schmuddelkind", "Lustknabe",
}

func botIstSpitzname(name string) bool {
	for _, n := range botSpitznamen {
		if n == name {
			return true
		}
	}
	return false
}

func TestBotSpitznamenListeGenau(t *testing.T) {
	if !reflect.DeepEqual(botSpitznamen, botSpitznamenSoll) {
		t.Fatalf("die Namensliste weicht von der Vorgabe ab:\nist:  %v\nsoll: %v",
			botSpitznamen, botSpitznamenSoll)
	}
	if len(botSpitznamen) != 65 {
		t.Fatalf("%d Namen, erwartet 65", len(botSpitznamen))
	}
	gesehen := map[string]bool{}
	for _, n := range botSpitznamen {
		if strings.TrimSpace(n) == "" {
			t.Fatal("ein Name ist leer")
		}
		if gesehen[n] {
			t.Fatalf("Name doppelt in der Liste: %s", n)
		}
		gesehen[n] = true
	}
}

// TestBotNamenZufaelligUndEinmalig zieht in vielen Partien Namen und prüft,
// dass sie gestreut sind und innerhalb einer Partie nicht doppelt vorkommen.
func TestBotNamenZufaelligUndEinmalig(t *testing.T) {
	alle := map[string]int{}
	doppelt := 0
	for lauf := 0; lauf < 60; lauf++ {
		room := &Room{Code: "NAME" + string(rune('A'+lauf%26))}
		gesehen := map[string]bool{}
		for n := 1; n <= 3; n++ {
			name := room.botName(n)
			if !botIstSpitzname(name) {
				t.Fatalf("Name außerhalb der Liste: %q", name)
			}
			if gesehen[name] {
				doppelt++
			}
			gesehen[name] = true
			alle[name]++
		}
	}
	if doppelt != 0 {
		t.Fatalf("%d doppelte Namen innerhalb einer Partie", doppelt)
	}
	if len(alle) < 40 {
		t.Fatalf("nur %d verschiedene Namen in 180 Zügen – die Auswahl streut zu wenig", len(alle))
	}
	t.Logf("180 Züge ergaben %d verschiedene Namen (von %d)", len(alle), len(botSpitznamen))
}

// TestBotNamenBleibenStabil: derselbe Raum, dieselbe Partie – immer derselbe
// Name, egal wie oft gefragt wird (Neuladen, Wiederverbindung).
func TestBotNamenBleibenStabil(t *testing.T) {
	room := &Room{Code: "STABIL"}
	erste := []string{room.botName(1), room.botName(2), room.botName(3)}
	for i := 0; i < 50; i++ {
		for n := 1; n <= 3; n++ {
			if name := room.botName(n); name != erste[n-1] {
				t.Fatalf("Bot %d hieß %q und jetzt %q", n, erste[n-1], name)
			}
		}
	}
	// Ein anderer Raum würfelt unabhängig – der erste bleibt davon unberührt.
	(&Room{Code: "ANDERS"}).botName(1)
	if room.botName(1) != erste[0] {
		t.Fatal("ein fremder Raum hat den Namen geändert")
	}
}

// TestBotNamenNeuBeiNeuerPartie: botNamenNeu (das „action=bot“ aufruft) würfelt
// frisch, während der Name einer laufenden Partie am Spielstand hängt.
func TestBotNamenNeuBeiNeuerPartie(t *testing.T) {
	room := &Room{Code: "NEU"}
	wechsel := 0
	for lauf := 0; lauf < 10; lauf++ {
		vorher := room.botName(1)
		room.botNamenNeu()
		if room.botName(1) != vorher {
			wechsel++
		}
	}
	if wechsel < 8 {
		t.Fatalf("nur %d von 10 Neustarts brachten einen neuen Namen", wechsel)
	}
	t.Logf("%d von 10 Neustarts brachten einen neuen Namen", wechsel)
}

// TestBotNamenNichtFuerMenschen: Kein Bot bekommt den Namen eines Mitspielers.
func TestBotNamenNichtFuerMenschen(t *testing.T) {
	room := &Room{
		Code: "MENSCH",
		Players: map[string]Player{
			"a": {Name: "Toastbrot"},
			"b": {Name: "Huch"},
			"c": {Name: "Anna"},
		},
	}
	for lauf := 0; lauf < 300; lauf++ {
		room.botNamenNeu()
		for n := 1; n <= 2; n++ {
			name := room.botName(n)
			if name == "Toastbrot" || name == "Huch" {
				t.Fatalf("Bot bekam den Namen eines Menschen: %s", name)
			}
		}
	}
	if room.Players["a"].Name != "Toastbrot" {
		t.Fatal("der Name eines Menschen wurde verändert")
	}
}

// botNamenAmTisch liest die Namen der Bots aus dem laufenden Spielstand.
func botNamenAmTisch(t *testing.T, code, spiel string) []string {
	t.Helper()
	mu.Lock()
	defer mu.Unlock()
	room := rooms[code]
	if room == nil {
		t.Fatalf("%s: Raum fehlt", spiel)
	}
	namen := []string{}
	switch spiel {
	case "poker":
		if room.Poker == nil {
			t.Fatalf("poker: kein Tisch")
		}
		for _, p := range room.Poker.Spieler[1:] {
			namen = append(namen, p.Name)
		}
	case "arschloch":
		if room.Arschloch == nil {
			t.Fatalf("arschloch: kein Tisch")
		}
		for _, p := range room.Arschloch.Players[1:] {
			namen = append(namen, p.Name)
		}
	case "siebzehn":
		if room.Siebzehn == nil {
			t.Fatalf("siebzehn: kein Tisch")
		}
		for _, p := range room.Siebzehn.Spieler[1:] {
			namen = append(namen, p.Name)
		}
	case "tictactoe":
		if room.TicTacToe == nil {
			t.Fatalf("tictactoe: kein Tisch")
		}
		namen = append(namen, room.TicTacToe.OName)
	case "baccara":
		if room.Baccara == nil {
			t.Fatalf("baccara: kein Tisch")
		}
		for _, p := range room.Baccara.Spieler[1:] {
			namen = append(namen, p.Name)
		}
	case "maexchen":
		if room.Maexchen == nil {
			t.Fatalf("maexchen: kein Tisch")
		}
		for _, p := range room.Maexchen.Players[1:] {
			namen = append(namen, p.Name)
		}
	default:
		t.Fatalf("%s: unbekanntes Spiel", spiel)
	}
	return namen
}

// TestBotNamenInDenPartien startet echte Partien über die Routen: ein Bot,
// zwei Bots, verschiedene Spiele. Geprüft werden Einmaligkeit, Stabilität über
// mehrere Abrufe und die Anzeige im Spielstand.
func TestBotNamenInDenPartien(t *testing.T) {
	spiele := []struct {
		id    string
		bots  int
		kenn  string
		stufe string
	}{
		{"poker", 2, "namenspoker", "mittel"},
		{"arschloch", 2, "namensarsch", "schwer"},
		{"siebzehn", 2, "namenssiebzehn", "leicht"},
		{"tictactoe", 1, "namensttt", "mittel"},
		{"baccara", 1, "namensbaccara", "schwer"},
		{"maexchen", 2, "namensmaexchen", "leicht"},
	}
	for _, s := range spiele {
		s := s
		t.Run(s.id, func(t *testing.T) {
			code, ids := mpRaum(t, s.kenn, 1)
			ziel := "/api/" + s.id + "?room=" + code
			if nr, text := mpRuf(t, http.MethodPost, ziel+"&action=bot",
				map[string]any{"id": ids[0], "stufe": s.stufe}); nr != 200 {
				t.Fatalf("Bot-Partie startet nicht (%d): %.200s", nr, text)
			}
			namen := botNamenAmTisch(t, code, s.id)
			if len(namen) != s.bots {
				t.Fatalf("%d Bot-Namen am Tisch, erwartet %d (%v)", len(namen), s.bots, namen)
			}
			gesehen := map[string]bool{}
			for _, name := range namen {
				if !botIstSpitzname(name) {
					t.Fatalf("Bot heißt %q – nicht aus der Liste", name)
				}
				if gesehen[name] {
					t.Fatalf("Name doppelt am Tisch: %s", name)
				}
				gesehen[name] = true
			}
			// Neuladen: zwei Abrufe, danach dieselben Namen, und der
			// Spielstand zeigt sie an.
			for i := 0; i < 2; i++ {
				status, _, _ := mpStand(t, s.id, code, ids[0])
				if status == "" {
					t.Fatalf("%s: Spielstand ohne Status", s.id)
				}
			}
			mu.Lock()
			mensch := rooms[code].Players[ids[0]].Name
			mu.Unlock()
			nachher := botNamenAmTisch(t, code, s.id)
			if !reflect.DeepEqual(namen, nachher) {
				t.Fatalf("Namen nach dem Neuladen anders: %v → %v", namen, nachher)
			}
			if mensch != "Anna" {
				t.Fatalf("der menschliche Spieler heißt jetzt %q", mensch)
			}
			nr, text := mpRuf(t, http.MethodGet, ziel+"&id="+ids[0], nil)
			if nr != 200 {
				t.Fatalf("%s: Abruf fehlgeschlagen (%d)", s.id, nr)
			}
			for _, name := range namen {
				if !strings.Contains(text, name) {
					t.Fatalf("%s: Name %q fehlt im Spielstand", s.id, name)
				}
			}
			t.Logf("%s: %v", s.id, namen)
		})
	}
}

// TestBotNamenNeuePartieNeueNamen startet im selben Raum nacheinander mehrere
// Partien und prüft, dass die Namen dabei neu ausgelost werden.
func TestBotNamenNeuePartienImSelbenRaum(t *testing.T) {
	code, ids := mpRaum(t, "namenswechsel", 1)
	gesehen := map[string]bool{}
	for lauf := 0; lauf < 6; lauf++ {
		mu.Lock()
		rooms[code].TicTacToe = nil
		mu.Unlock()
		if nr, text := mpRuf(t, http.MethodPost, "/api/tictactoe?room="+code+"&action=bot",
			map[string]any{"id": ids[0], "stufe": "mittel"}); nr != 200 {
			t.Fatalf("Partie %d startet nicht (%d): %.200s", lauf+1, nr, text)
		}
		namen := botNamenAmTisch(t, code, "tictactoe")
		if len(namen) != 1 || !botIstSpitzname(namen[0]) {
			t.Fatalf("Partie %d: unerwarteter Name %v", lauf+1, namen)
		}
		gesehen[namen[0]] = true
	}
	if len(gesehen) < 4 {
		t.Fatalf("6 Partien brachten nur %d verschiedene Namen – die Namen werden nicht neu ausgelost", len(gesehen))
	}
	t.Logf("6 Partien im selben Raum: %d verschiedene Namen", len(gesehen))
}

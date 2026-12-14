package main

// Etappe 6: einheitliches Verlassen und Aufräumen.
//
// Vorher kannte der Raum zwei Wege hinaus: den Tab schließen (der Platz fiel
// erst nach presenceTimeout weg) und den Timeout in cleanPlayers. Jetzt sagt
// die Seite beim Schließen selbst Bescheid (/api/raum/verlassen), und beide
// Wege laufen durch dieselbe Stelle (spielerGeht): Partien enden, offene
// Tische verschwinden, die Besitzerrolle wechselt, ein leerer eigener Raum
// geht mit. Geprüft wird über die echten Routen.

import (
	"net/http"
	"strings"
	"testing"
	"time"
)

// wegRuf meldet "mein Tab geht zu" über die echte Route.
func wegRuf(t *testing.T, code, id string) (int, string) {
	t.Helper()
	return mpRuf(t, http.MethodPost, "/api/raum/verlassen?room="+code+"&id="+id, map[string]any{"id": id})
}

// wegAltern lässt die Frist verstreichen: Die Marke liegt länger als
// abgangFrist zurück, das letzte Lebenszeichen noch davor – so sieht es nach
// zehn Sekunden ohne Rückkehr aus. Danach läuft cleanPlayers wie beim nächsten
// Abruf eines Mitspielers.
func wegAltern(t *testing.T, code, id string) {
	t.Helper()
	mu.Lock()
	defer mu.Unlock()
	room := rooms[code]
	if room == nil {
		t.Fatalf("Raum %s fehlt", code)
	}
	p, ok := room.Players[id]
	if !ok {
		t.Fatalf("%s sitzt nicht mehr im Raum", id)
	}
	p.WegSeit = time.Now().Add(-abgangFrist - time.Second)
	p.Last = p.WegSeit.Add(-time.Second)
	room.Players[id] = p
	room.cleanPlayers()
}

// raumStand liest die Werte, die nach einem Abgang stimmen müssen.
type raumStand struct {
	da        bool
	besitzer  string
	spielDa   bool
	inGame    []bool
	chat      []string
	raumExist bool
	tische    int
}

func raumLesen(code string, ids []string) raumStand {
	mu.Lock()
	defer mu.Unlock()
	st := raumStand{}
	room := rooms[code]
	if room == nil {
		return st
	}
	st.raumExist = true
	_, st.da = room.Players[ids[0]]
	st.besitzer = room.OwnerID
	st.spielDa = room.TicTacToe != nil
	for _, id := range ids {
		st.inGame = append(st.inGame, room.playerInGame(id))
	}
	st.tische = len(room.Angebote)
	for _, m := range room.Messages {
		st.chat = append(st.chat, strings.TrimSpace(m.Name+" "+m.Text))
	}
	return st
}

// hatChat meldet, ob eine Chatzeile den Text enthält.
func hatChat(zeilen []string, text string) bool {
	for _, z := range zeilen {
		if strings.Contains(z, text) {
			return true
		}
	}
	return false
}

// Ein geschlossener Tab beendet die Partie, gibt die Besitzerrolle weiter und
// räumt die Tische des Gehenden ab – aber erst nach der Frist, damit ein
// Neuladen nicht als Gehen gilt.
func TestSchliessenBeendetPartieUndGibtDenRaumWeiter(t *testing.T) {
	code, ids := mpRaum(t, "weg1", 2)
	if nr, text := tischBieten(t, code, ids[0], "tictactoe", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch anbieten: %d %.200s", nr, text)
	}
	if nr, text := tischAktion(t, code, ids[1], "annehmen", "tictactoe", ""); nr != http.StatusNoContent {
		t.Fatalf("beitreten: %d %.200s", nr, text)
	}
	if nr, text := tischBieten(t, code, ids[0], "viergewinnt", ""); nr != http.StatusNoContent {
		t.Fatalf("zweiter Tisch: %d %.200s", nr, text)
	}
	mu.Lock()
	rooms[code].OwnerID = ids[0]
	rooms[code].OwnerName = "Anna"
	rooms[code].Name = roomTitle("Anna")
	mu.Unlock()

	if nr, text := wegRuf(t, code, ids[0]); nr != http.StatusOK || !strings.Contains(text, `"gemerkt":true`) {
		t.Fatalf("Meldung: %d %.200s", nr, text)
	}
	// Sofort danach steht der Platz noch: Ein Neuladen käme jetzt zurück.
	if st := raumLesen(code, ids); !st.da || !st.inGame[0] {
		t.Fatalf("nach der Meldung schon weg: %+v", st)
	}

	wegAltern(t, code, ids[0])
	st := raumLesen(code, ids)
	if st.da {
		t.Fatal("Anna ist nach der Frist noch im Raum")
	}
	if !st.raumExist || st.besitzer != ids[1] {
		t.Fatalf("Besitzer nach dem Gehen: %q (Raum da: %v)", st.besitzer, st.raumExist)
	}
	if st.spielDa || st.inGame[0] || st.inGame[1] {
		t.Fatalf("Partie lebt weiter: %+v", st)
	}
	if st.tische != 0 {
		t.Fatalf("%d Tische statt 0", st.tische)
	}
	if !hatChat(st.chat, "Anna verlässt den Raum.") {
		t.Fatalf("Chat ohne Abschied: %v", st.chat)
	}
	if !hatChat(st.chat, "Anna hat das Spiel verlassen – Tic Tac Toe beendet.") {
		t.Fatalf("Chat ohne Spielende: %v", st.chat)
	}
}

// Wer nach der Meldung zurückkommt (Neuladen), bleibt im Raum und in seiner
// Partie – das Lebenszeichen hebt die Marke auf.
func TestNeuladenBleibtImRaum(t *testing.T) {
	code, ids := mpRaum(t, "weg2", 2)
	if nr, text := tischBieten(t, code, ids[0], "tictactoe", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch anbieten: %d %.200s", nr, text)
	}
	if nr, text := tischAktion(t, code, ids[1], "annehmen", "tictactoe", ""); nr != http.StatusNoContent {
		t.Fatalf("beitreten: %d %.200s", nr, text)
	}
	if nr, text := wegRuf(t, code, ids[0]); nr != http.StatusOK {
		t.Fatalf("Meldung: %d %.200s", nr, text)
	}
	// Das Lebenszeichen des zurückkehrenden Tabs: /api/presence setzt genau
	// diese Zeile (p.Last = jetzt). Die Route selbst verlangt Token oder
	// Gerätekennung; hier zählt nur, dass das Lebenszeichen die Marke aufhebt.
	mu.Lock()
	zurueck := rooms[code].Players[ids[0]]
	zurueck.Last = time.Now()
	rooms[code].Players[ids[0]] = zurueck
	rooms[code].cleanPlayers()
	marke := rooms[code].Players[ids[0]].WegSeit
	mu.Unlock()
	if !marke.IsZero() {
		t.Fatalf("Marke bleibt stehen: %v", marke)
	}
	if st := raumLesen(code, ids); !st.da || !st.inGame[0] || !st.spielDa {
		t.Fatalf("nach dem Neuladen verloren: %+v", st)
	}
}

// Der Timeout geht denselben Weg: gleiche Chatzeile, gleiche Besitzerübergabe,
// gleiches Aufräumen. Ein eigener Raum bleibt dabei stehen (Schonfrist für ein
// gesperrtes Handy).
func TestTimeoutGehtDenGleichenWeg(t *testing.T) {
	code, ids := mpRaum(t, "weg3", 2)
	if nr, text := tischBieten(t, code, ids[0], "tictactoe", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch anbieten: %d %.200s", nr, text)
	}
	if nr, text := tischAktion(t, code, ids[1], "annehmen", "tictactoe", ""); nr != http.StatusNoContent {
		t.Fatalf("beitreten: %d %.200s", nr, text)
	}
	mu.Lock()
	rooms[code].OwnerID = ids[0]
	rooms[code].OwnerName = "Anna"
	alt := rooms[code].Players[ids[0]]
	// Seit der einheitlichen Regel bleibt ein Platz in einer laufenden Partie
	// bis zur Wiederverbindungsfrist stehen; danach geht er denselben Weg.
	alt.Last = time.Now().Add(-wiederverbindungFrist - time.Second)
	rooms[code].Players[ids[0]] = alt
	rooms[code].cleanPlayers()
	mu.Unlock()

	st := raumLesen(code, ids)
	if !st.raumExist || st.da {
		t.Fatalf("nach dem Timeout: %+v", st)
	}
	if st.besitzer != ids[1] {
		t.Fatalf("Besitzer nach dem Timeout: %q", st.besitzer)
	}
	if st.spielDa || !hatChat(st.chat, "Anna verlässt den Raum.") ||
		!hatChat(st.chat, "Anna hat die Verbindung verloren") {
		t.Fatalf("Timeout räumt anders auf: %+v", st)
	}
}

// Der letzte Spieler nimmt einen eigenen Raum mit; der gemeinsame Hauptraum
// bleibt stehen, aber ohne Partien und Tische.
func TestLetzterSchliesserNimmtDenRaumMit(t *testing.T) {
	code, ids := mpRaum(t, "weg4", 1)
	if nr, text := tischBieten(t, code, ids[0], "tictactoe", ""); nr != http.StatusNoContent {
		t.Fatalf("Tisch anbieten: %d %.200s", nr, text)
	}
	if nr, text := wegRuf(t, code, ids[0]); nr != http.StatusOK {
		t.Fatalf("Meldung: %d %.200s", nr, text)
	}
	wegAltern(t, code, ids[0])
	mu.Lock()
	weg := rooms[code]
	mu.Unlock()
	if weg != nil {
		t.Fatalf("Raum %s steht nach dem letzten Abgang noch", code)
	}

	// Hauptraum: bleibt, aber aufgeräumt.
	haupt, hids := mpRaum(t, "haupt", 1)
	hauptraumSetzen(t, haupt)
	if nr, text := tischBieten(t, haupt, hids[0], "tictactoe", ""); nr != http.StatusNoContent {
		t.Fatalf("Hauptraum anbieten: %d %.200s", nr, text)
	}
	if nr, text := wegRuf(t, haupt, hids[0]); nr != http.StatusOK {
		t.Fatalf("Hauptraum-Meldung: %d %.200s", nr, text)
	}
	wegAltern(t, haupt, hids[0])
	st := raumLesen(haupt, hids)
	if !st.raumExist || st.da {
		t.Fatalf("Hauptraum nach dem Gehen: %+v", st)
	}
	if st.tische != 0 || st.spielDa {
		t.Fatalf("Hauptraum nicht aufgeräumt: %+v", st)
	}
}

// Wer geht, sitzt danach in keiner Partie mehr – für jedes Spiel der
// Verwaltung. Das ist die Probe, dass kein Spiel beim Aufräumen vergessen ist.
func TestVerlassenBeendetJedesSpiel(t *testing.T) {
	r := registerLesen(t)
	for _, s := range r.Spiele {
		s := s
		t.Run(s.ID, func(t *testing.T) {
			anzahl := s.Min
			if anzahl < 2 {
				anzahl = 2
			}
			code, ids := mpRaum(t, "weg"+s.ID, anzahl)
			if nr, text := tischBieten(t, code, ids[0], s.ID, ""); nr != http.StatusNoContent {
				t.Fatalf("anbieten: %d %.200s", nr, text)
			}
			for _, id := range ids[1:] {
				if nr, text := tischAktion(t, code, id, "annehmen", s.ID, ""); nr != http.StatusNoContent {
					t.Fatalf("beitreten %s: %d %.200s", id, nr, text)
				}
			}
			if nr, text := mpRuf(t, http.MethodPost, "/api/leave?room="+code,
				map[string]any{"id": ids[0]}); nr != http.StatusOK {
				t.Fatalf("verlassen: %d %.200s", nr, text)
			}
			if st := raumLesen(code, ids); st.inGame[0] {
				t.Fatalf("%s: %s sitzt nach dem Verlassen noch in der Partie", s.ID, ids[0])
			}
		})
	}
}

package main

// Etappe 2: Ein Raumwechsel ist eine zusätzliche Mitgliedschaft, kein Umzug.
// Diese Tests prüfen die drei Zusagen der globalen Präsenz:
//
//   - Wer eine private Runde betritt, bleibt in der Halle stehen.
//   - Ein Lebenszeichen hält jeden Raum frisch, in dem der Spieler Mitglied
//     ist – die Halle verfällt nicht nach presenceTimeout.
//   - Eine Partie in der Halle endet nicht, weil die Spielseite jetzt den
//     privaten Raum meldet.

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

const etappe2Token = "0123456789abcdef0123456789abcdef"

// hauptraumSetzen macht einen Testraum zur Halle und stellt danach den alten
// Wert wieder her.
func hauptraumSetzen(t *testing.T, code string) {
	t.Helper()
	mu.Lock()
	alt := mainRoomCode
	mainRoomCode = code
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		mainRoomCode = alt
		mu.Unlock()
	})
}

func beitreten(t *testing.T, code, id, name string, neu bool) *httptest.ResponseRecorder {
	t.Helper()
	rumpf, _ := json.Marshal(map[string]any{
		"room": code, "id": id, "name": name, "token": etappe2Token,
		"geraet": testGeraet, "neu": neu,
	})
	return sitzungsRuf(t, http.MethodPost, "/api/presence", string(rumpf))
}

func spielSeiteRuf(t *testing.T, code, id, seite string) *httptest.ResponseRecorder {
	t.Helper()
	ziel := "/api/imspiel?room=" + code + "&id=" + id + "&seite=" + seite +
		"&token=" + etappe2Token
	return sitzungsRuf(t, http.MethodGet, ziel, "")
}

func platzDa(code, id string) (Player, bool) {
	mu.Lock()
	defer mu.Unlock()
	raum := rooms[code]
	if raum == nil {
		return Player{}, false
	}
	platz, da := raum.Players[id]
	return platz, da
}

// Der Weg in eine private Runde löscht den Platz in der Halle nicht und meldet
// dort auch keinen Abgang.
func TestRaumwechselBehaeltHalle(t *testing.T) {
	sitzungReset(t)
	halle := testRaum(t, "TG-HAL1")
	hauptraumSetzen(t, halle)
	privat := testRaum(t, "TG-PRI1")

	if rec := beitreten(t, halle, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt Halle: %d %s", rec.Code, rec.Body.String())
	}
	if rec := beitreten(t, privat, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt privat: %d %s", rec.Code, rec.Body.String())
	}

	if _, da := platzDa(halle, "anna"); !da {
		t.Fatal("Raumwechsel hat den Platz in der Halle gelöscht")
	}
	if _, da := platzDa(privat, "anna"); !da {
		t.Fatal("privater Raum hat keinen Platz")
	}

	mu.Lock()
	abgang := false
	for _, m := range rooms[halle].Messages {
		if m.SenderID == "anna" && m.Text == "verlässt den Raum." {
			abgang = true
		}
	}
	mu.Unlock()
	if abgang {
		t.Fatal("die Halle meldet einen Abgang, obwohl der Spieler nur zusätzlich in einer privaten Runde sitzt")
	}
}

// Ein Lebenszeichen aus dem privaten Raum hält den hallenplatz frisch: Nach
// presenceTimeout Stille fällt er nicht aus der Halle.
func TestLebenszeichenHaeltAlleRaeumeFrisch(t *testing.T) {
	sitzungReset(t)
	halle := testRaum(t, "TG-HAL2")
	hauptraumSetzen(t, halle)
	privat := testRaum(t, "TG-PRI2")

	if rec := beitreten(t, halle, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt Halle: %d %s", rec.Code, rec.Body.String())
	}
	// Die Halle steht kurz vor dem Verfall: seit über presenceTimeout kein Ruf.
	mu.Lock()
	alt := rooms[halle].Players["anna"]
	alt.Last = time.Now().Add(-presenceTimeout - 10*time.Second)
	rooms[halle].Players["anna"] = alt
	mu.Unlock()

	if rec := beitreten(t, privat, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt privat: %d %s", rec.Code, rec.Body.String())
	}

	mu.Lock()
	rooms[halle].cleanPlayers()
	platz, da := rooms[halle].Players["anna"]
	mu.Unlock()
	if !da {
		t.Fatal("die Halle hat den Spieler trotz Lebenszeichen aus dem privaten Raum verworfen")
	}
	if time.Since(platz.Last) > gameTimeout {
		t.Fatalf("Lebenszeichen in der Halle nicht erneuert: %v alt", time.Since(platz.Last))
	}
}

// Die Spielseite meldet beim Wechsel in die private Runde deren Raum. Die
// Partie in der Halle darf davon nicht beendet werden.
func TestPartieInDerHalleUeberlebtRaumwechsel(t *testing.T) {
	sitzungReset(t)
	halle := testRaum(t, "TG-HAL3")
	hauptraumSetzen(t, halle)
	privat := testRaum(t, "TG-PRI3")

	if rec := beitreten(t, halle, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt Halle: %d %s", rec.Code, rec.Body.String())
	}
	if rec := beitreten(t, privat, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt privat: %d %s", rec.Code, rec.Body.String())
	}

	mu.Lock()
	rooms[halle].TicTacToe = &TicTacToeGame{
		ID: "TG-SPIEL", XID: "anna", XName: "Anna", OID: "bert", OName: "Bert",
		Board:   []string{"", "", "", "", "", "", "", "", ""},
		Current: "anna", Status: "active",
	}
	alt := rooms[halle].Players["anna"]
	// Seit über einer Minute kein Zug, und die Spielseite hat sich lange nicht
	// gemeldet: beides sähe ohne den Raumwechsel wie ein Abgang aus.
	alt.Last = time.Now().Add(-gameTimeout - 5*time.Second)
	alt.ImSpiel = time.Now().Add(-spielSeiteFrist - 5*time.Second)
	rooms[halle].Players["anna"] = alt
	mu.Unlock()

	if rec := spielSeiteRuf(t, privat, "anna", "spiel"); rec.Code != http.StatusOK {
		t.Fatalf("Spielseite: %d %s", rec.Code, rec.Body.String())
	}

	mu.Lock()
	rooms[halle].cleanPlayers()
	partie := rooms[halle].TicTacToe
	platz := rooms[halle].Players["anna"]
	mu.Unlock()
	if partie == nil {
		t.Fatal("die Partie in der Halle wurde beendet, weil die Spielseite den privaten Raum meldet")
	}
	if platz.ImSpiel.IsZero() || time.Since(platz.ImSpiel) > spielSeiteFrist {
		t.Fatal("die Spielseite hat die Halle nicht als frisch markiert")
	}
}

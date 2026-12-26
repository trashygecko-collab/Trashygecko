package main

// Etappe 3: ein Ruf statt sieben. /api/zustand bringt Chat, Spieler,
// Einladungen, Angebot, Stummschaltungen, laufende Partie und das
// Lebenszeichen in einer Antwort. Diese Tests prüfen die drei Zusagen:
//
//   - Der Ruf legt nichts an: unbekannter Platz → 409, keine neue Identität.
//   - Ein Ruf hält den Platz frisch und zählt nur mit „active“ als Aktion.
//   - Die Antwort enthält alles, was die Seite zum Zeichnen braucht — und die
//     Stummschaltliste nur für den Raum-Besitzer.

import (
	"encoding/json"
	"net/http"
	"testing"
	"time"
)

func zustandRuf(t *testing.T, code, id, token string, active bool) (int, map[string]any) {
	t.Helper()
	rumpf, _ := json.Marshal(map[string]any{
		"room": code, "id": id, "token": token, "active": active,
	})
	ziel := "/api/zustand?room=" + code + "&id=" + id + "&token=" + token
	rec := sitzungsRuf(t, http.MethodPost, ziel, string(rumpf))
	var antwort map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
	return rec.Code, antwort
}

// Ohne Platz im Raum antwortet der Ruf mit 409 und legt weder Profil noch Platz
// noch Sitzung an.
func TestZustandOhnePlatzLegtNichtsAn(t *testing.T) {
	sitzungReset(t)
	code := testRaum(t, "TG-ZUS1")
	vorherProfil, vorherSitzung := bestand()

	if status, _ := zustandRuf(t, code, "anna", etappe2Token, false); status != http.StatusConflict {
		t.Fatalf("unbekannter Platz: %d statt 409", status)
	}
	mu.Lock()
	plaetze := len(rooms[code].Players)
	mu.Unlock()
	if plaetze != 0 {
		t.Fatalf("der Statusruf hat %d Plätze angelegt", plaetze)
	}
	if profil, sitzung := bestand(); profil != vorherProfil || sitzung != vorherSitzung {
		t.Fatalf("der Statusruf hat Identität angelegt: %d→%d Profile, %d→%d Sitzungen",
			vorherProfil, profil, vorherSitzung, sitzung)
	}
}

// Der Ruf ist zugleich das Lebenszeichen: Er frischt Last auf, und nur mit
// active gilt er als Aktion (sonst käme die „eingeschlafen“-Meldung nie).
func TestZustandIstLebenszeichen(t *testing.T) {
	sitzungReset(t)
	code := testRaum(t, "TG-ZUS2")
	if rec := beitreten(t, code, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt: %d %s", rec.Code, rec.Body.String())
	}
	// Der Platz steht noch (unter presenceTimeout), gilt aber längst nicht mehr
	// als anwesend (über gameTimeout) und hat lange nichts getan.
	mu.Lock()
	alt := rooms[code].Players["anna"]
	alt.Last = time.Now().Add(-gameTimeout - 10*time.Second)
	alt.LastAction = time.Now().Add(-afkAfter - time.Minute)
	rooms[code].Players["anna"] = alt
	mu.Unlock()

	status, antwort := zustandRuf(t, code, "anna", etappe2Token, false)
	if status != http.StatusOK {
		t.Fatalf("Statusruf: %d (%v)", status, antwort)
	}
	platz, da := platzDa(code, "anna")
	if !da {
		t.Fatal("der Platz ist nach dem Statusruf verschwunden")
	}
	if time.Since(platz.Last) > gameTimeout {
		t.Fatalf("Last nicht erneuert: %v alt", time.Since(platz.Last))
	}
	if time.Since(platz.LastAction) < afkAfter {
		t.Fatal("ohne active wurde eine Aktion gezählt")
	}

	if status, _ := zustandRuf(t, code, "anna", etappe2Token, true); status != http.StatusOK {
		t.Fatalf("Statusruf mit active: %d", status)
	}
	platz, _ = platzDa(code, "anna")
	if time.Since(platz.LastAction) > 5*time.Second {
		t.Fatal("mit active wurde keine Aktion gezählt")
	}
}

// Flüstern steht im zentralen Stand nur bei Absender und Empfänger – sonst
// läse jeder die private Einladung mit. /api/messages filtert seit jeher so.
func TestZustandZeigtFluesternNurBeteiligten(t *testing.T) {
	sitzungReset(t)
	code := testRaum(t, "TG-ZUS4")
	hauptraumSetzen(t, code)
	token := map[string]string{}
	for _, p := range []struct{ id, name string }{{"anna", "Anna"}, {"bert", "Bert"}, {"carl", "Carl"}} {
		rec := beitreten(t, code, p.id, p.name, true)
		if rec.Code != http.StatusOK {
			t.Fatalf("Beitritt %s: %d %s", p.id, rec.Code, rec.Body.String())
		}
		var antwort map[string]string
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		token[p.id] = antwort["token"]
	}
	mu.Lock()
	rooms[code].addMessage(Message{Name: "Anna", Text: "nur für Bert", Time: "10:00:00",
		SenderID: "anna", ToID: "bert", ToName: "Bert", Whisper: true})
	rooms[code].addMessage(Message{Name: "Anna", Text: "für alle", Time: "10:00:01", SenderID: "anna"})
	mu.Unlock()

	for id, sehen := range map[string]bool{"anna": true, "bert": true, "carl": false} {
		status, antwort := zustandRuf(t, code, id, token[id], true)
		if status != http.StatusOK {
			t.Fatalf("Statusruf %s: %d", id, status)
		}
		msgs, _ := antwort["messages"].([]any)
		fluester := false
		for _, m := range msgs {
			if zeile, _ := m.(map[string]any); zeile["text"] == "nur für Bert" {
				fluester = true
			}
		}
		if fluester != sehen {
			t.Fatalf("%s sieht das Flüstern: %v (erwartet %v)", id, fluester, sehen)
		}
		if len(msgs) == 0 {
			t.Fatalf("%s sieht gar keinen Chat", id)
		}
	}
}

// Eine Antwort enthält Chat, Spieler mit Besitzer, Einladungen und Angebot –
// die Stummschaltliste aber nur für den Besitzer.
func TestZustandLiefertEinenStand(t *testing.T) {
	sitzungReset(t)
	code := testRaum(t, "TG-ZUS3")
	hauptraumSetzen(t, code)
	if rec := beitreten(t, code, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt Anna: %d %s", rec.Code, rec.Body.String())
	}
	if rec := beitreten(t, code, "bert", "Bert", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt Bert: %d %s", rec.Code, rec.Body.String())
	}

	mu.Lock()
	room := rooms[code]
	// Der zentrale Stand muss echte Chatnachrichten liefern. Die Zeile wird
	// ausdrücklich angelegt: Beim Beitritt entsteht keine automatische mehr.
	room.addMessage(Message{Name: "Anna", Text: "Hallo Bert!", Time: "10:00:00", SenderID: "anna"})
	room.Angebote = []*Angebot{{ID: "A-1", VonID: "bert", VonName: "Bert", Game: "malen"}}
	room.Mutes["bert"] = time.Now().Add(time.Minute)
	einladungen["anna"] = &Einladung{VonID: "bert", VonName: "Bert", ZielID: "anna",
		ZielName: "Anna", Raum: "TG-PRIV", Stand: "offen", Zeit: time.Now()}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(einladungen, "anna")
		mu.Unlock()
	})

	status, antwort := zustandRuf(t, code, "anna", etappe2Token, true)
	if status != http.StatusOK {
		t.Fatalf("Statusruf: %d (%v)", status, antwort)
	}
	spieler, _ := antwort["players"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("Spieler im Stand: %d statt 2", len(spieler))
	}
	besitzer, _ := antwort["ownerId"].(string)
	if besitzer == "" {
		t.Fatal("ownerId fehlt")
	}
	if msgs, ok := antwort["messages"].([]any); !ok || len(msgs) != 1 {
		t.Fatalf("Chat fehlt oder falsche Anzahl: %v", antwort["messages"])
	}
	ein, _ := antwort["einladungen"].(map[string]any)
	if e, _ := ein["eingehend"].([]any); len(e) != 1 {
		t.Fatalf("eingehende Einladungen: %v", ein["eingehend"])
	}
	angebote, _ := antwort["angebote"].([]any)
	if len(angebote) != 1 {
		t.Fatalf("Angebote: %v", antwort["angebote"])
	}
	if a, _ := angebote[0].(map[string]any); a["game"] != "malen" {
		t.Fatalf("Angebot: %v", angebote[0])
	}
	// Anna ist nicht der Besitzer (Bert kam zuerst nicht, aber der Server-PC
	// vergibt die Rolle an den ersten lokalen Ruf) – deshalb gilt: nur der
	// Besitzer sieht die Liste.
	_, riecht := antwort["mutes"].([]any)
	if !riecht {
		t.Fatal("mutes fehlt in der Antwort")
	}
	if besitzer != "anna" {
		if liste, _ := antwort["mutes"].([]any); len(liste) != 0 {
			t.Fatalf("Nicht-Besitzer sieht %d Stummschaltungen", len(liste))
		}
	}
	if antwort["inGame"] != false {
		t.Fatalf("inGame ohne Partie: %v", antwort["inGame"])
	}
	if _, da := antwort["hinweis"]; !da {
		t.Fatal("hinweis fehlt in der Antwort")
	}
}

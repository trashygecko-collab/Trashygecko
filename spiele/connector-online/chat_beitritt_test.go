package main

// Beitritt, Wiederverbindung und normaler Chat über die echten Routen.
//
// Beim Betreten des Raums und beim Wiederverbinden darf der Server keine
// automatischen Chatzeilen mehr erzeugen: keine Beitrittsmeldung, keine
// Begrüßung, kein Flüstern von "Der Raum". Normale Nachrichten zwischen
// Spielern bleiben vollständig erhalten, ebenso die Spielerliste.

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func chatToken(id string) string {
	basis := strings.NewReplacer("-", "", "_", "").Replace(id)
	for len(basis) < 32 {
		basis += "x"
	}
	return basis[:32]
}

func chatGeraet(id string) string {
	basis := strings.NewReplacer("-", "", "_", "").Replace("geraet" + id)
	for len(basis) < 32 {
		basis += "y"
	}
	return basis[:32]
}

// chatPresence schickt /api/presence wie die Seite: Token und Gerätekennung
// liegen in Adresse und Rumpf, "neu" entspricht dem Beitritt bzw. dem
// Wiederanlauf der Verbindung (join(room, true)).
func chatPresence(t *testing.T, code, id, name string, neu bool) *httptest.ResponseRecorder {
	t.Helper()
	token, geraet := chatToken(id), chatGeraet(id)
	rumpf, _ := json.Marshal(map[string]any{
		"room": code, "id": id, "name": name, "token": token,
		"geraet": geraet, "neu": neu,
	})
	ziel := "/api/presence?room=" + code + "&id=" + id + "&token=" + token + "&geraet=" + geraet
	return sitzungsRuf(t, http.MethodPost, ziel, string(rumpf))
}

func chatMeldungen(t *testing.T, code, id string) []Message {
	t.Helper()
	ziel := "/api/messages?room=" + code + "&id=" + id + "&token=" + chatToken(id)
	rec := sitzungsRuf(t, http.MethodGet, ziel, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("Chatverlauf %s: %d %s", id, rec.Code, rec.Body.String())
	}
	var msgs []Message
	if err := json.Unmarshal(rec.Body.Bytes(), &msgs); err != nil {
		t.Fatalf("Chatverlauf %s unlesbar: %v", id, err)
	}
	return msgs
}

func chatSpieler(t *testing.T, code, id string) []SpielerZeile {
	t.Helper()
	ziel := "/api/players?room=" + code + "&id=" + id + "&token=" + chatToken(id)
	rec := sitzungsRuf(t, http.MethodGet, ziel, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("Spielerliste: %d %s", rec.Code, rec.Body.String())
	}
	var liste []SpielerZeile
	if err := json.Unmarshal(rec.Body.Bytes(), &liste); err != nil {
		t.Fatalf("Spielerliste unlesbar: %v", err)
	}
	return liste
}

func chatSenden(t *testing.T, code, id, text, toID, msgID string) {
	t.Helper()
	inhalt := map[string]any{"id": id, "text": text, "msgId": msgID}
	if toID != "" {
		inhalt["toId"] = toID
	}
	rumpf, _ := json.Marshal(inhalt)
	ziel := "/api/messages?room=" + code + "&id=" + id + "&token=" + chatToken(id)
	rec := sitzungsRuf(t, http.MethodPost, ziel, string(rumpf))
	if rec.Code != http.StatusOK {
		t.Fatalf("Chatnachricht %s: %d %s", id, rec.Code, rec.Body.String())
	}
}

func TestBeitrittUndWiederverbindungOhneAutomatischeChatmeldungen(t *testing.T) {
	sitzungReset(t)
	code := testRaum(t, "TG-CHT1")

	// Eigener Beitritt: Der Raum begrüßt weder öffentlich noch als Flüstern.
	if rec := chatPresence(t, code, "anna", "Anna", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt Anna: %d %s", rec.Code, rec.Body.String())
	}
	if msgs := chatMeldungen(t, code, "anna"); len(msgs) != 0 {
		t.Fatalf("eigener Beitritt erzeugt Chatzeilen: %+v", msgs)
	}
	// Die Spielerübersicht zeigt den Neuen weiterhin als anwesend.
	spieler := chatSpieler(t, code, "anna")
	if len(spieler) != 1 || spieler[0].Name != "Anna" || !spieler[0].Anwesend {
		t.Fatalf("Spielerübersicht nach eigenem Beitritt: %+v", spieler)
	}

	// Beitritt eines zweiten Spielers: keine Meldung für ihn oder die anderen.
	if rec := chatPresence(t, code, "bert", "Bert", true); rec.Code != http.StatusOK {
		t.Fatalf("Beitritt Bert: %d %s", rec.Code, rec.Body.String())
	}
	for _, id := range []string{"anna", "bert"} {
		if msgs := chatMeldungen(t, code, id); len(msgs) != 0 {
			t.Fatalf("Beitritt Bert erzeugt Chatzeilen für %s: %+v", id, msgs)
		}
	}
	spieler = chatSpieler(t, code, "anna")
	if len(spieler) != 2 {
		t.Fatalf("Spielerübersicht nach zweitem Beitritt: %+v", spieler)
	}

	// Wiederverbindung: Die Seite schickt "neu" auch beim Wiederanlauf, danach
	// folgen normale Lebenszeichen. Auch das darf keine Zeilen anlegen.
	for _, ruf := range []struct {
		id, name string
		neu      bool
	}{{"bert", "Bert", true}, {"bert", "Bert", false}, {"anna", "Anna", true}, {"anna", "Anna", false}} {
		if rec := chatPresence(t, code, ruf.id, ruf.name, ruf.neu); rec.Code != http.StatusOK {
			t.Fatalf("Wiederverbindung %s (neu=%v): %d %s", ruf.id, ruf.neu, rec.Code, rec.Body.String())
		}
	}
	for _, id := range []string{"anna", "bert"} {
		if msgs := chatMeldungen(t, code, id); len(msgs) != 0 {
			t.Fatalf("Wiederverbindung erzeugt Chatzeilen für %s: %+v", id, msgs)
		}
	}
	// Auch der zentrale Statusruf (Takt der Seite) liefert keinen Chat.
	status, antwort := zustandRuf(t, code, "anna", chatToken("anna"), true)
	if status != http.StatusOK {
		t.Fatalf("Statusruf: %d (%v)", status, antwort)
	}
	if msgs, _ := antwort["messages"].([]any); len(msgs) != 0 {
		t.Fatalf("Statusruf liefert automatische Chatzeilen: %+v", msgs)
	}
	spieler = chatSpieler(t, code, "bert")
	if len(spieler) != 2 {
		t.Fatalf("Spielerübersicht nach Wiederverbindung: %+v", spieler)
	}
}

func TestNormaleChatnachrichtenBleibenErhalten(t *testing.T) {
	sitzungReset(t)
	code := testRaum(t, "TG-CHT2")
	for _, p := range []struct{ id, name string }{{"anna", "Anna"}, {"bert", "Bert"}} {
		if rec := chatPresence(t, code, p.id, p.name, true); rec.Code != http.StatusOK {
			t.Fatalf("Beitritt %s: %d %s", p.id, rec.Code, rec.Body.String())
		}
	}

	chatSenden(t, code, "anna", "Hallo Bert!", "", "chat-1")
	chatSenden(t, code, "bert", "Hallo Anna!", "", "chat-2")
	chatSenden(t, code, "anna", "Nur für Bert", "bert", "chat-3")

	geprueft := []struct {
		id     string
		texte  []string
		namen  []string
		toName []string
	}{
		{"anna", []string{"Hallo Bert!", "Hallo Anna!", "Nur für Bert"}, []string{"Anna", "Bert", "Anna"}, []string{"", "", "Bert"}},
		{"bert", []string{"Hallo Bert!", "Hallo Anna!", "Nur für Bert"}, []string{"Anna", "Bert", "Anna"}, []string{"", "", "Bert"}},
	}
	for _, pruef := range geprueft {
		msgs := chatMeldungen(t, code, pruef.id)
		if len(msgs) != len(pruef.texte) {
			t.Fatalf("%s sieht %d Chatzeilen, erwartet %d: %+v", pruef.id, len(msgs), len(pruef.texte), msgs)
		}
		for i, m := range msgs {
			if m.Text != pruef.texte[i] || m.Name != pruef.namen[i] || m.ToName != pruef.toName[i] {
				t.Fatalf("%s Zeile %d: %+v", pruef.id, i, m)
			}
			if m.System {
				t.Fatalf("%s Zeile %d ist fälschlich eine Systemmeldung: %+v", pruef.id, i, m)
			}
			if m.Whisper != (i == 2) {
				t.Fatalf("%s Zeile %d Flüstern=%v: %+v", pruef.id, i, m.Whisper, m)
			}
		}
	}

	// Der zentrale Statusruf zeigt denselben Verlauf, nichts doppelt.
	status, antwort := zustandRuf(t, code, "bert", chatToken("bert"), true)
	if status != http.StatusOK {
		t.Fatalf("Statusruf: %d (%v)", status, antwort)
	}
	msgs, _ := antwort["messages"].([]any)
	if len(msgs) != 3 {
		t.Fatalf("Statusruf liefert %d Chatzeilen, erwartet 3: %+v", len(msgs), msgs)
	}
	spieler := chatSpieler(t, code, "anna")
	if len(spieler) != 2 {
		t.Fatalf("Spielerübersicht nach Chat: %+v", spieler)
	}
}

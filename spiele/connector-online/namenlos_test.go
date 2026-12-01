package main

// Namenlose Spieler tragen eine eigene Anzeigenummer: „Namenloser 1“,
// „Namenloser 2“, … Geprüft wird über die echte Route /api/presence – also
// samt Identitätsprüfung, so wie der Browser beitritt und sich meldet.

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"
)

// namenlosRaum legt einen eigenen Raum an, damit die Prüfungen einander nicht
// in die Quere kommen.
func namenlosRaum(t *testing.T, code string) {
	t.Helper()
	now := time.Now()
	mu.Lock()
	rooms[code] = &Room{Code: code, Created: now, LastActive: now,
		Players: map[string]Player{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{}}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})
}

// namenlosToken macht zu jeder Kennung ein eigenes, gültiges Token.
func namenlosToken(id string) string {
	basis := strings.NewReplacer("-", "", "_", "").Replace(id)
	for len(basis) < 32 {
		basis += "x"
	}
	return basis[:32]
}

// namenlosRuf schickt ein Lebenszeichen wie die Seite: Kennung, Name und Token
// im Rumpf. neu legt einen unbekannten Platz an, umbenennen entspricht dem
// Absenden des Namensfelds. Liefert HTTP-Status und den vergebenen Namen.
func namenlosRuf(code, id, name, token string, neu, umbenennen bool) (int, string) {
	rumpf, _ := json.Marshal(map[string]any{
		"room": code, "id": id, "name": name, "token": token,
		"neu": neu, "umbenennen": umbenennen,
	})
	req := httptest.NewRequest(http.MethodPost, "/api/presence", strings.NewReader(string(rumpf)))
	req.Header.Set("Content-Type", "application/json")
	req.RemoteAddr = "192.168.7.9:51234"
	rec := httptest.NewRecorder()
	withIdentity(http.HandlerFunc(presence)).ServeHTTP(rec, req)
	antwort := map[string]string{}
	_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
	return rec.Code, antwort["name"]
}

// namenlosBeitreten tritt bei und liefert den vergebenen Anzeigenamen.
func namenlosBeitreten(t *testing.T, code, id, wunsch string) string {
	t.Helper()
	status, name := namenlosRuf(code, id, wunsch, namenlosToken(id), true, false)
	if status != http.StatusOK {
		t.Fatalf("Beitritt %s: HTTP %d", id, status)
	}
	return name
}

// namenlosMelden ist der Takt der offenen Seite: Sie schickt den Namen zurück,
// den sie im Feld stehen hat.
func namenlosMelden(t *testing.T, code, id, feldName string) string {
	t.Helper()
	status, name := namenlosRuf(code, id, feldName, namenlosToken(id), false, false)
	if status != http.StatusOK {
		t.Fatalf("Lebenszeichen %s: HTTP %d", id, status)
	}
	return name
}

// namenlosWeg meldet „mein Tab geht zu“ über die echte Route.
func namenlosWeg(t *testing.T, code, id string) {
	t.Helper()
	ziel := "/api/raum/verlassen?room=" + code + "&id=" + id + "&token=" + namenlosToken(id)
	req := httptest.NewRequest(http.MethodPost, ziel, strings.NewReader(`{"id":"`+id+`"}`))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	routes().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("Verlassen %s: HTTP %d %s", id, rec.Code, strings.TrimSpace(rec.Body.String()))
	}
}

// namenImRaum liefert Kennung -> Anzeigename, so wie /api/players sie ausgibt.
func namenImRaum(code string) map[string]string {
	mu.Lock()
	defer mu.Unlock()
	liste := map[string]string{}
	room := rooms[code]
	if room == nil {
		return liste
	}
	for id, p := range room.Players {
		liste[id] = p.Name
	}
	return liste
}

func TestIstNamenlosBezeichnung(t *testing.T) {
	ja := []string{"Namenloser", "Namenloser 1", "namenloser 12", "  Namenloser 3  "}
	for _, name := range ja {
		if !istNamenlosBezeichnung(name) {
			t.Errorf("%q gilt nicht als namenlos", name)
		}
	}
	nein := []string{"Anna", "Namenloser1", "Namenloser 1a", "Namenloser 0x", "Namenlose", "Boss", "Spieler1"}
	for _, name := range nein {
		if istNamenlosBezeichnung(name) {
			t.Errorf("%q gilt fälschlich als namenlos", name)
		}
	}
}

func TestNamenloseSpielerWerdenFortlaufendNummeriert(t *testing.T) {
	const code = "TG-NAM1"
	namenlosRaum(t, code)

	ids := []string{"n1", "n2", "n3"}
	for i, id := range ids {
		if name := namenlosBeitreten(t, code, id, ""); name != fmt.Sprintf("Namenloser %d", i+1) {
			t.Fatalf("%s heißt %q, erwartet \"Namenloser %d\"", id, name, i+1)
		}
	}
	// Der Takt der Seite schickt die angezeigte Bezeichnung zurück: Sie darf
	// nicht neu nummerieren, solange der Spieler online ist.
	for i, id := range ids {
		if name := namenlosMelden(t, code, id, fmt.Sprintf("Namenloser %d", i+1)); name != fmt.Sprintf("Namenloser %d", i+1) {
			t.Fatalf("Lebenszeichen %s vergab %q", id, name)
		}
	}

	namen := namenImRaum(code)
	if len(namen) != len(ids) {
		t.Fatalf("%d Plätze im Raum, erwartet %d", len(namen), len(ids))
	}
	gesehen := map[string]bool{}
	for i, id := range ids {
		if namen[id] != fmt.Sprintf("Namenloser %d", i+1) {
			t.Errorf("Platz %s heißt %q", id, namen[id])
		}
		if gesehen[namen[id]] {
			t.Errorf("Nummer doppelt: %q", namen[id])
		}
		gesehen[namen[id]] = true
	}
}

func TestNamenloseNummerWirdNachAbgangWiederFrei(t *testing.T) {
	const code = "TG-NAM2"
	namenlosRaum(t, code)

	if name := namenlosBeitreten(t, code, "a1", ""); name != "Namenloser 1" {
		t.Fatalf("a1 heißt %q", name)
	}
	if name := namenlosBeitreten(t, code, "b2", ""); name != "Namenloser 2" {
		t.Fatalf("b2 heißt %q", name)
	}
	if name := namenlosBeitreten(t, code, "c3", ""); name != "Namenloser 3" {
		t.Fatalf("c3 heißt %q", name)
	}

	// b2 schließt den Tab. Nach der Frist ist sein Platz weg und seine Nummer
	// wieder frei.
	namenlosWeg(t, code, "b2")
	wegAltern(t, code, "b2")
	namen := namenImRaum(code)
	if _, nochDa := namen["b2"]; nochDa {
		t.Fatalf("b2 steht nach dem Abgang noch im Raum")
	}
	if namen["a1"] != "Namenloser 1" || namen["c3"] != "Namenloser 3" {
		t.Fatalf("Nummern der Verbliebenen haben sich geändert: %v", namen)
	}

	// Der nächste Namenlose erbt die freie 2.
	if name := namenlosBeitreten(t, code, "d4", ""); name != "Namenloser 2" {
		t.Fatalf("d4 heißt %q, erwartet \"Namenloser 2\"", name)
	}
	// b2 kommt zurück und bringt nur seine alte Anzeige im Feld mit: Er bekommt
	// die nächste freie Nummer, keinen Namensanhang wie „Namenloser 21“.
	if name := namenlosBeitreten(t, code, "b2", "Namenloser 2"); name != "Namenloser 4" {
		t.Fatalf("Rückkehrer b2 heißt %q, erwartet \"Namenloser 4\"", name)
	}

	// Geht a1, wird auch die 1 wieder vergeben.
	namenlosWeg(t, code, "a1")
	wegAltern(t, code, "a1")
	if name := namenlosBeitreten(t, code, "e5", ""); name != "Namenloser 1" {
		t.Fatalf("e5 heißt %q, erwartet \"Namenloser 1\"", name)
	}
}

func TestNamenloseNummernBleibenBeiGleichzeitigemBeitrittEindeutig(t *testing.T) {
	const code = "TG-NAM3"
	const anzahl = 8
	namenlosRaum(t, code)

	status := make([]int, anzahl)
	namen := make([]string, anzahl)
	var wg sync.WaitGroup
	for i := 0; i < anzahl; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			id := fmt.Sprintf("g%d", i+1)
			status[i], namen[i] = namenlosRuf(code, id, "", namenlosToken(id), true, false)
		}(i)
	}
	wg.Wait()

	gesehen := map[string]bool{}
	for i := range namen {
		if status[i] != http.StatusOK {
			t.Fatalf("Beitritt %d: HTTP %d", i+1, status[i])
		}
		if gesehen[namen[i]] {
			t.Fatalf("Nummer doppelt vergeben: %q", namen[i])
		}
		gesehen[namen[i]] = true
	}
	erwartet := []string{}
	ist := []string{}
	for i := 1; i <= anzahl; i++ {
		erwartet = append(erwartet, fmt.Sprintf("Namenloser %d", i))
	}
	for name := range gesehen {
		ist = append(ist, name)
	}
	sort.Strings(erwartet)
	sort.Strings(ist)
	if strings.Join(ist, "|") != strings.Join(erwartet, "|") {
		t.Fatalf("vergeben: %v, erwartet: %v", ist, erwartet)
	}
}

func TestEchteNamenBleibenUnveraendert(t *testing.T) {
	const code = "TG-NAM4"
	namenlosRaum(t, code)

	if name := namenlosBeitreten(t, code, "anna", "Anna"); name != "Anna" {
		t.Fatalf("Anna heißt %q", name)
	}
	if name := namenlosBeitreten(t, code, "bert", "Bert"); name != "Bert" {
		t.Fatalf("Bert heißt %q", name)
	}
	if name := namenlosBeitreten(t, code, "n1", ""); name != "Namenloser 1" {
		t.Fatalf("n1 heißt %q", name)
	}

	// Lebenszeichen und erneutes Absenden des eigenen Namens ändern nichts.
	if name := namenlosMelden(t, code, "anna", "Anna"); name != "Anna" {
		t.Fatalf("Anna heißt nach dem Takt %q", name)
	}
	if status, name := namenlosRuf(code, "anna", "Anna", namenlosToken("anna"), false, true); status != http.StatusOK || name != "Anna" {
		t.Fatalf("Anna nach dem Absenden: HTTP %d, %q", status, name)
	}
	// Wie bisher: Ein doppelter Name bekommt einen Anhang, der bestehende
	// Name bleibt stehen.
	if name := namenlosBeitreten(t, code, "anna2", "Anna"); name != "Anna1" {
		t.Fatalf("zweite Anna heißt %q", name)
	}

	namen := namenImRaum(code)
	if namen["anna"] != "Anna" || namen["bert"] != "Bert" || namen["n1"] != "Namenloser 1" {
		t.Fatalf("Namen wurden verändert: %v", namen)
	}
}

package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// Ein Funkloch von 100 s war früher das Ende der Partie: gameTimeout stand bei
// 90 s, obwohl der Platz im Raum noch bis presenceTimeout (150 s) reserviert
// blieb. Jetzt bleibt die Partie stehen und die Mitspieler erfahren einmal,
// dass es hakt.
func TestKurzerAussetzerBeendetPartieNicht(t *testing.T) {
	code := "TG-WIED"
	anna, bert := "anna-w", "bert-w"
	jetzt := time.Now()
	mu.Lock()
	rooms[code] = &Room{
		Code: code, Name: "Test", Created: jetzt, LastActive: jetzt,
		Players: map[string]Player{
			anna: {Name: "Anna", Last: jetzt.Add(-100 * time.Second), LastAction: jetzt.Add(-100 * time.Second)},
			bert: {Name: "Bert", Last: jetzt},
		},
		Mutes:     map[string]time.Time{},
		MsgTimes:  map[string][]time.Time{},
		TicTacToe: &TicTacToeGame{Status: "active", XID: anna, OID: bert},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})

	raum := rooms[code]
	raum.cleanPlayers()

	if raum.TicTacToe == nil || raum.TicTacToe.Status != "active" {
		t.Fatalf("Partie wurde nach 100 s beendet (Status %v)", raum.TicTacToe)
	}
	if _, da := raum.Players[anna]; !da {
		t.Fatal("Platz von Anna ist nach 100 s verschwunden")
	}
	if !hatSystemzeile(raum, "nicht erreichbar") {
		t.Fatal("keine Meldung „nicht erreichbar“ im Chat")
	}

	// Dieselbe Stille darf nicht jede Runde neu gemeldet werden.
	raum.cleanPlayers()
	if n := zaehleSystemzeilen(raum, "nicht erreichbar"); n != 1 {
		t.Fatalf("Meldung %d mal statt einmal", n)
	}

	// Seit der einheitlichen Regel bleibt die Partie samt Platz bis zur
	// Wiederverbindungsfrist stehen (10 Minuten) – nicht nur bis gameTimeout.
	// So übersteht ein eingefrorener Tab die Partie.
	bertPlatz := raum.Players[bert]
	bertPlatz.Last = jetzt.Add(-160 * time.Second)
	raum.Players[bert] = bertPlatz
	raum.cleanPlayers()
	if raum.TicTacToe == nil || raum.TicTacToe.Status != "active" {
		t.Fatal("Partie wurde nach 160 s beendet, obwohl die Wiederverbindungsfrist läuft")
	}
	if _, da := raum.Players[bert]; !da {
		t.Fatal("Platz von Bert ist nach 160 s verschwunden")
	}

	// Erst nach der Wiederverbindungsfrist endet die Partie und der Platz fällt.
	bertPlatz = raum.Players[bert]
	bertPlatz.Last = jetzt.Add(-wiederverbindungFrist - time.Second)
	raum.Players[bert] = bertPlatz
	raum.cleanPlayers()
	if raum.TicTacToe != nil && raum.TicTacToe.Status == "active" {
		t.Fatal("Partie läuft nach der Wiederverbindungsfrist noch")
	}
	if _, da := raum.Players[bert]; da {
		t.Fatal("Platz von Bert ist nach der Wiederverbindungsfrist noch da")
	}
}

// Der gemeinsame Raum hat eine feste Kennung und entsteht nach einem Neustart
// unter derselben Kennung neu – offene Seiten finden ihn wieder, statt in
// einem neuen Raum zu landen.
func TestHauptRaumUeberlebtNeustart(t *testing.T) {
	mu.Lock()
	alt := mainRoomCode
	mainRoomCode = ""
	delete(rooms, hauptRaumCode)
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, hauptRaumCode)
		mainRoomCode = alt
		mu.Unlock()
	})

	ensureMainRoom()
	mu.Lock()
	code := mainRoomCode
	_, da := rooms[code]
	mu.Unlock()
	if !da || code != hauptRaumCode {
		t.Fatalf("Hauptraum %q fehlt (mainRoomCode %q)", hauptRaumCode, code)
	}

	// Neustart nachstellen: der Raum ist weg, das Gerät hat Kennung und Token.
	mu.Lock()
	delete(rooms, hauptRaumCode)
	mu.Unlock()

	token := "abcdef0123456789abcdef0123456789"
	ruf := func(neu bool) *httptest.ResponseRecorder {
		rumpf, _ := json.Marshal(map[string]any{
			"room": hauptRaumCode, "id": "anna-h", "name": "Anna", "token": token, "neu": neu,
		})
		req := httptest.NewRequest(http.MethodPost, "/api/presence", strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		req.RemoteAddr = "192.168.3.3:1234"
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(presence)).ServeHTTP(rec, req)
		return rec
	}
	rec := ruf(true)
	if rec.Code != http.StatusOK {
		t.Fatalf("Wiederbeitritt nach Neustart: %d %s", rec.Code, strings.TrimSpace(rec.Body.String()))
	}
	mu.Lock()
	raum := rooms[hauptRaumCode]
	platz, da := Player{}, false
	if raum != nil {
		platz, da = raum.Players["anna-h"]
	}
	mu.Unlock()
	if !da || platz.Token != token {
		t.Fatalf("Platz nach Neustart: da=%v token=%q", da, platz.Token)
	}
}

// Dieselbe Aktionsmarke darf nur einmal gespielt werden – auch wenn die Seite
// den Ruf nach einer Wiederverbindung wiederholt.
func TestDoppelterZugLaeuftNurEinmal(t *testing.T) {
	code := "TG-IDEM"
	id := "anna-i"
	jetzt := time.Now()
	mu.Lock()
	rooms[code] = &Room{
		Code: code, Name: "Test", Created: jetzt, LastActive: jetzt,
		Players:  map[string]Player{id: {Name: "Anna", Last: jetzt}},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})

	aufrufe := 0
	huelle := withIdentity(mitIdempotenz(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		aufrufe++
		w.Header().Set("Content-Type", "application/json")
		if _, err := io.WriteString(w, `{"ok":true,"aufruf":`+string(rune('0'+aufrufe))+`}`); err != nil {
			t.Errorf("Antwort schreiben: %v", err)
		}
	})))

	ruf := func(marke string) *httptest.ResponseRecorder {
		rumpf, _ := json.Marshal(map[string]any{"room": code, "id": id})
		req := httptest.NewRequest(http.MethodPost, "/api/zehntausend?action=wuerfeln", strings.NewReader(string(rumpf)))
		req.Header.Set("Content-Type", "application/json")
		if marke != "" {
			req.Header.Set("X-Aktion", marke)
		}
		rec := httptest.NewRecorder()
		huelle.ServeHTTP(rec, req)
		return rec
	}

	erst := ruf("marke-1")
	zweit := ruf("marke-1")
	dritt := ruf("marke-2")

	if aufrufe != 2 {
		t.Fatalf("Zug %d mal ausgeführt, erwartet 2 (einmal je Marke)", aufrufe)
	}
	if erst.Body.String() != zweit.Body.String() {
		t.Fatalf("Wiederholung lieferte %q statt %q", zweit.Body.String(), erst.Body.String())
	}
	if zweit.Header().Get("X-Aktion-Wiederholt") != "1" {
		t.Fatal("Wiederholung ist nicht als solche gekennzeichnet")
	}
	if dritt.Header().Get("X-Aktion-Wiederholt") != "" || dritt.Body.String() == erst.Body.String() {
		t.Fatal("neue Marke wurde als Wiederholung behandelt")
	}
	// Ohne Marke bleibt alles wie bisher: jeder Ruf zählt.
	ruf("")
	ruf("")
	if aufrufe != 4 {
		t.Fatalf("ohne Marke: %d Aufrufe, erwartet 4", aufrufe)
	}
}

// Gleichzeitige identische Rufe müssen sich einen Lauf teilen. Ohne
// In-Flight-Marker sahen alle den leeren Cache und führten den Zug mehrfach
// aus, bevor der erste seine Antwort speicherte.
func TestGleichzeitigeIdempotenteAnfragenLaufenEinmal(t *testing.T) {
	code := "TG-IDEM-C"
	id := "anna-c"
	jetzt := time.Now()
	mu.Lock()
	rooms[code] = &Room{
		Code: code, Name: "Test", Created: jetzt, LastActive: jetzt,
		Players:  map[string]Player{id: {Name: "Anna", Last: jetzt}},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})

	var aufrufe atomic.Int32
	huelle := withIdentity(mitIdempotenz(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := aufrufe.Add(1)
		time.Sleep(50 * time.Millisecond)
		w.Header().Set("Content-Type", "application/json")
		if _, err := io.WriteString(w, `{"ok":true,"aufruf":`+string(rune('0'+n))+`}`); err != nil {
			t.Errorf("Antwort schreiben: %v", err)
		}
	})))

	const anzahl = 8
	start := make(chan struct{})
	var bereit, fertig sync.WaitGroup
	bereit.Add(anzahl)
	fertig.Add(anzahl)
	ergebnisse := make([]*httptest.ResponseRecorder, anzahl)
	for i := 0; i < anzahl; i++ {
		ergebnisse[i] = httptest.NewRecorder()
		go func(i int) {
			defer fertig.Done()
			bereit.Done()
			<-start
			rumpf, _ := json.Marshal(map[string]any{"room": code, "id": id})
			req := httptest.NewRequest(http.MethodPost, "/api/zehntausend?action=wuerfeln", strings.NewReader(string(rumpf)))
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("X-Aktion", t.Name())
			huelle.ServeHTTP(ergebnisse[i], req)
		}(i)
	}
	bereit.Wait()
	close(start)
	fertig.Wait()

	if got := aufrufe.Load(); got != 1 {
		t.Fatalf("Zug %d mal ausgeführt, erwartet genau einmal", got)
	}
	wiederholt := 0
	for i, rec := range ergebnisse {
		if rec.Code != http.StatusOK {
			t.Fatalf("Antwort %d: %d %s", i, rec.Code, rec.Body.String())
		}
		if rec.Body.String() != ergebnisse[0].Body.String() {
			t.Fatalf("Antwort %d lautet %q statt %q", i, rec.Body.String(), ergebnisse[0].Body.String())
		}
		if rec.Header().Get("X-Aktion-Wiederholt") == "1" {
			wiederholt++
		}
	}
	if wiederholt != anzahl-1 {
		t.Fatalf("%d Wiederholungen markiert, erwartet %d", wiederholt, anzahl-1)
	}
}

// Ein Fehler wird nicht gespeichert: Gleichzeitige Wiederholungen dürfen ihn
// erneut versuchen, aber nicht parallel am selben Schlüssel laufen.
func TestGleichzeitigeIdempotenteFehlerWerdenWiederholt(t *testing.T) {
	code := "TG-IDEM-F"
	id := "anna-f"
	jetzt := time.Now()
	mu.Lock()
	rooms[code] = &Room{
		Code: code, Name: "Test", Created: jetzt, LastActive: jetzt,
		Players:  map[string]Player{id: {Name: "Anna", Last: jetzt}},
		Mutes:    map[string]time.Time{},
		MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})

	var aufrufe atomic.Int32
	huelle := withIdentity(mitIdempotenz(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		aufrufe.Add(1)
		time.Sleep(20 * time.Millisecond)
		http.Error(w, "kaputt", http.StatusInternalServerError)
	})))

	const anzahl = 4
	var wg sync.WaitGroup
	for i := 0; i < anzahl; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			rumpf, _ := json.Marshal(map[string]any{"room": code, "id": id})
			req := httptest.NewRequest(http.MethodPost, "/api/zehntausend?action=wuerfeln", strings.NewReader(string(rumpf)))
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("X-Aktion", t.Name())
			rec := httptest.NewRecorder()
			huelle.ServeHTTP(rec, req)
			if rec.Code != http.StatusInternalServerError {
				t.Errorf("Fehlerantwort: %d statt 500", rec.Code)
			}
		}()
	}
	wg.Wait()
	if got := aufrufe.Load(); got != anzahl {
		t.Fatalf("Fehler %d mal versucht, erwartet %d", got, anzahl)
	}
}

func zaehleSystemzeilen(r *Room, teil string) int {
	n := 0
	for _, m := range r.Messages {
		if m.System && strings.Contains(m.Text, teil) {
			n++
		}
	}
	return n
}

func hatSystemzeile(r *Room, teil string) bool {
	return zaehleSystemzeilen(r, teil) > 0
}
// Zwei eingefrorene Geräte: Kein Lebenszeichen und keine Spielseite mehr. Die
// 90-Sekunden-Regel „niemand mehr am Spielbrett“ darf die laufende Partie
// nicht beenden, solange die Wiederverbindungsfrist (10 Minuten) läuft.
func TestStummesGeraetBeendetPartieNichtVorDerWiederverbindungsfrist(t *testing.T) {
	code := "TG-STUMM"
	anna, bert := "anna-stumm", "bert-stumm"
	jetzt := time.Now()
	stumm := jetzt.Add(-200 * time.Second)
	spielAlt := jetzt.Add(-100 * time.Second)
	mu.Lock()
	rooms[code] = &Room{
		Code: code, Name: "Test", Created: jetzt, LastActive: jetzt,
		Players: map[string]Player{
			anna: {Name: "Anna", Last: stumm, LastAction: stumm, ImSpiel: spielAlt},
			bert: {Name: "Bert", Last: stumm, LastAction: stumm, ImSpiel: spielAlt},
		},
		Mutes:     map[string]time.Time{},
		MsgTimes:  map[string][]time.Time{},
		TicTacToe: &TicTacToeGame{Status: "active", XID: anna, OID: bert},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})

	raum := rooms[code]
	raum.cleanPlayers()

	if raum.TicTacToe == nil || raum.TicTacToe.Status != "active" {
		t.Fatal("Partie wurde nach 100 s ohne Spielseite beendet, obwohl die Wiederverbindungsfrist läuft")
	}
	if _, da := raum.Players[anna]; !da {
		t.Fatal("Annas Platz fiel trotz laufender Wiederverbindungsfrist weg")
	}

	// Gegenprobe: Beide sind wieder im Raum (frisches Lebenszeichen), nur die
	// Spielseite ist alt. Jetzt löst die Frist die Partie wie bisher auf.
	for id, p := range raum.Players {
		p.Last = jetzt
		raum.Players[id] = p
	}
	raum.cleanPlayers()
	if raum.TicTacToe != nil && raum.TicTacToe.Status == "active" {
		t.Fatal("Partie blieb stehen, obwohl alle wieder im Raum sind")
	}
}

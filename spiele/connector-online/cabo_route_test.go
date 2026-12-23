package main

// Prüft Cabo über die echten Routen: 2 bis 4 Menschen, Startphase mit
// verdeckten Karten, private Sichten, Zug-Synchronisierung, Wiederverbindung,
// Verlassen und Neustart nach Spielende. Bots kommen online nicht vor.

import (
	"encoding/json"
	"net/http"
	"reflect"
	"strings"
	"testing"
	"time"
)

func caboTestRaum(t *testing.T, kennung string, namen ...string) (string, []string) {
	t.Helper()
	code := "CT" + strings.ToUpper(kennung)
	ids := []string{}
	spieler := map[string]Player{}
	for i, name := range namen {
		id := string(rune('a' + i))
		ids = append(ids, id)
		spieler[id] = Player{
			Name: name, Geraet: "geraet-" + id,
			Last: time.Now(), LastAction: time.Now(),
		}
	}
	mu.Lock()
	rooms[code] = &Room{
		Code: code, Created: time.Now(), Players: spieler,
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		delete(rooms, code)
		mu.Unlock()
	})
	return code, ids
}

func caboAktion(t *testing.T, code, aktion, id string, felder map[string]any) (int, map[string]any, string) {
	t.Helper()
	nr, text := mpAktion(t, "cabo", code, aktion, id, felder)
	if nr != http.StatusOK {
		return nr, nil, text
	}
	var antwort map[string]any
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatalf("cabo %s: Antwort ist kein JSON: %.200s", aktion, text)
	}
	g, _ := antwort["game"].(map[string]any)
	return nr, g, text
}

func caboMuss(t *testing.T, code, aktion, id string, felder map[string]any) map[string]any {
	t.Helper()
	nr, g, text := caboAktion(t, code, aktion, id, felder)
	if nr != http.StatusOK || g == nil {
		t.Fatalf("cabo %s durch %s: %d %.200s", aktion, id, nr, text)
	}
	return g
}

func caboAbgelehnt(t *testing.T, code, aktion, id string, felder map[string]any, erwartet int) {
	t.Helper()
	nr, g, text := caboAktion(t, code, aktion, id, felder)
	if nr != erwartet || g != nil {
		t.Fatalf("cabo %s durch %s: %d statt %d (%.160s)", aktion, id, nr, erwartet, text)
	}
}

func caboSpielerListe(v map[string]any) []any { return mpListe(v["spieler"]) }

func caboKartenVon(v map[string]any, sitz int) []any {
	liste := caboSpielerListe(v)
	if sitz < 0 || sitz >= len(liste) {
		return nil
	}
	return mpListe(mpWert(liste[sitz], "karten"))
}

func caboHand(v map[string]any) []any { return mpListe(v["hand"]) }

func caboWert(k any) any { return mpWert(k, "wert") }

func caboZeigerSitz(t *testing.T, v map[string]any, id string) int {
	t.Helper()
	for i, p := range caboSpielerListe(v) {
		if mpText(mpWert(p, "id")) == id {
			return i
		}
	}
	t.Fatalf("Spieler %s fehlt in der Sitzliste", id)
	return -1
}

func caboPruefeKeineFremdenWerte(t *testing.T, label string, v map[string]any, me int) {
	t.Helper()
	liste := caboSpielerListe(v)
	for i, p := range liste {
		if i == me {
			continue
		}
		for pos, k := range mpListe(mpWert(p, "karten")) {
			if w := caboWert(k); w != nil {
				t.Fatalf("%s: fremde Karte von Platz %d, Position %d zeigt Wert %v", label, i, pos, w)
			}
		}
	}
	for _, feld := range []string{"wissen", "deck", "ereignis"} {
		if _, da := v[feld]; da {
			t.Fatalf("%s: Sicht enthält %q", label, feld)
		}
	}
	for i, p := range liste {
		if bot, _ := mpWert(p, "bot").(bool); bot {
			t.Fatalf("%s: Platz %d ist als Bot markiert", label, i)
		}
	}
}

func caboVergleicheOeffentlich(t *testing.T, label string, a map[string]any, idA string, b map[string]any, idB string) {
	t.Helper()
	sa := mpSichtbar(a, idA, "cabo")
	sb := mpSichtbar(b, idB, "cabo")
	if !reflect.DeepEqual(sa, sb) {
		ja, _ := json.Marshal(sa)
		jb, _ := json.Marshal(sb)
		t.Fatalf("%s: Sichten widersprechen sich:\nA: %s\nB: %s", label, ja, jb)
	}
}

// caboAlleAngeschaut lässt jeden Spieler nacheinander seine zwei Startkarten
// ansehen und liefert danach die Sicht jedes Spielers.
func caboAlleAngeschaut(t *testing.T, code string, ids []string) map[string]map[string]any {
	t.Helper()
	for schritt := 0; schritt < len(ids)*2; schritt++ {
		for _, id := range ids {
			v := mpStandRoh(t, "cabo", code, id)
			if mpText(v["phase"]) != "anschauen" {
				continue
			}
			me := caboZeigerSitz(t, v, id)
			if mpZahl(mpWert(caboSpielerListe(v)[me], "anschauen")) >= 2 {
				continue
			}
			pos := -1
			for p, h := range caboHand(v) {
				if leer, _ := mpWert(h, "leer").(bool); leer {
					continue
				}
				if caboWert(h) == nil {
					pos = p
					break
				}
			}
			if pos < 0 {
				continue
			}
			caboMuss(t, code, "anschauen", id, map[string]any{"pos": pos})
			break
		}
	}
	views := map[string]map[string]any{}
	for _, id := range ids {
		v := mpStandRoh(t, "cabo", code, id)
		if mpText(v["phase"]) != "aktiv" {
			t.Fatalf("nach zwei Blicken je Spieler ist Phase %q statt aktiv (Spieler %s)", mpText(v["phase"]), id)
		}
		views[id] = v
	}
	return views
}

func TestCaboZweiMenschenStartphaseUndZug(t *testing.T) {
	code, ids := caboTestRaum(t, "zwei", "Anna", "Ben")

	caboMuss(t, code, "create", ids[0], nil)
	caboMuss(t, code, "join", ids[1], nil)
	status, spielID, v := mpStand(t, "cabo", code, ids[0])
	if status != "invited" || mpText(v["hostId"]) != ids[0] || len(caboSpielerListe(v)) != 2 {
		t.Fatalf("Lobby falsch: status=%q host=%v spieler=%d", status, v["hostId"], len(caboSpielerListe(v)))
	}
	// Nur der Gastgeber startet; vor dem Start gibt es noch keine Partie.
	caboAbgelehnt(t, code, "start", ids[1], nil, http.StatusForbidden)
	caboAbgelehnt(t, code, "anschauen", ids[0], map[string]any{"pos": 0}, http.StatusConflict)

	startView := caboMuss(t, code, "start", ids[0], nil)
	if mpText(startView["status"]) != "active" || mpText(startView["phase"]) != "anschauen" || mpText(startView["id"]) != spielID {
		t.Fatalf("Start liefert status=%q phase=%q id=%q", mpText(startView["status"]), mpText(startView["phase"]), mpText(startView["id"]))
	}
	if mpZahl(startView["runde"]) != 1 || len(caboSpielerListe(startView)) != 2 {
		t.Fatalf("Startstand falsch: runde=%v spieler=%d", startView["runde"], len(caboSpielerListe(startView)))
	}
	// Doppelter Start wird abgelehnt und verteilt keine neuen Karten.
	caboAbgelehnt(t, code, "start", ids[0], nil, http.StatusConflict)
	caboAbgelehnt(t, code, "start", ids[1], nil, http.StatusForbidden)
	_, idNachDoppelstart, vNach := mpStand(t, "cabo", code, ids[0])
	if idNachDoppelstart != spielID || mpZahl(vNach["runde"]) != 1 || mpText(vNach["phase"]) != "anschauen" {
		t.Fatalf("doppelter Start hat die Partie verändert: id=%q runde=%v phase=%q", idNachDoppelstart, vNach["runde"], mpText(vNach["phase"]))
	}

	for _, id := range ids {
		v := mpStandRoh(t, "cabo", code, id)
		me := caboZeigerSitz(t, v, id)
		caboPruefeKeineFremdenWerte(t, "Start "+id, v, me)
		for _, h := range caboHand(v) {
			if caboWert(h) != nil {
				t.Fatalf("Start %s: eigene Karte zeigt vor dem Blick einen Wert", id)
			}
		}
		if _, da := v["blick"]; da {
			t.Fatalf("Start %s: Sicht enthält einen Blick ohne anschauen", id)
		}
	}

	// Anna schaut zwei Karten an: Werte nur in ihrer eigenen Sicht.
	vA1 := caboMuss(t, code, "anschauen", ids[0], map[string]any{"pos": 0})
	blick, ok := vA1["blick"].(map[string]any)
	if !ok || mpText(blick["art"]) != "start" || mpZahl(blick["pos"]) != 0 {
		t.Fatalf("Startblick fehlt oder ist falsch: %v", vA1["blick"])
	}
	startWert, ok := blick["wert"].(float64)
	if !ok || startWert < 0 || startWert > 13 {
		t.Fatalf("Startblick ohne Kartenwert: %v", blick["wert"])
	}
	if got := caboWert(caboHand(vA1)[0]); got != startWert {
		t.Fatalf("Startblick-Wert %v steht nicht in der eigenen Hand (%v)", startWert, got)
	}
	if got := caboWert(caboKartenVon(vA1, 0)[0]); got != startWert {
		t.Fatalf("Startblick-Wert %v steht nicht in der eigenen Auslage (%v)", startWert, got)
	}
	if mpText(vA1["phase"]) != "anschauen" {
		t.Fatalf("nach einer Karte ist Phase %q statt anschauen", mpText(vA1["phase"]))
	}
	if mpZahl(mpWert(caboSpielerListe(vA1)[0], "anschauen")) != 1 {
		t.Fatalf("Anschau-Zähler nach erstem Blick falsch: %v", caboSpielerListe(vA1)[0])
	}
	caboPruefeKeineFremdenWerte(t, "Anna nach Blick 1", vA1, 0)
	caboAbgelehnt(t, code, "anschauen", ids[0], map[string]any{"pos": 0}, http.StatusConflict)

	vA2 := caboMuss(t, code, "anschauen", ids[0], map[string]any{"pos": 1})
	if mpText(vA2["phase"]) != "anschauen" {
		t.Fatal("Phase wird aktiv, obwohl Ben noch nicht geschaut hat")
	}
	caboAbgelehnt(t, code, "anschauen", ids[0], map[string]any{"pos": 2}, http.StatusConflict)

	// Bens Sicht: von Annas Wissen ist nichts zu sehen.
	vB0 := mpStandRoh(t, "cabo", code, ids[1])
	caboPruefeKeineFremdenWerte(t, "Ben vor eigenem Blick", vB0, 1)
	if _, da := vB0["blick"]; da {
		t.Fatal("Ben sieht Annas Startblick")
	}
	for _, h := range caboHand(vB0) {
		if caboWert(h) != nil {
			t.Fatal("Ben sieht vor dem eigenen Blick einen Wert")
		}
	}

	vB1 := caboMuss(t, code, "anschauen", ids[1], map[string]any{"pos": 0})
	if mpText(vB1["phase"]) != "anschauen" {
		t.Fatal("Phase ist schon aktiv, obwohl Ben erst eine Karte gesehen hat")
	}
	caboPruefeKeineFremdenWerte(t, "Ben nach Blick 1", vB1, 1)
	fremd := mpStandRoh(t, "cabo", code, ids[0])
	caboPruefeKeineFremdenWerte(t, "Anna nach Bens Blick 1", fremd, 0)
	annasHand := caboHand(fremd)
	if caboWert(annasHand[0]) != startWert || caboWert(annasHand[1]) == nil || caboWert(annasHand[2]) != nil || caboWert(annasHand[3]) != nil {
		t.Fatalf("Annas gemerkte Karten stimmen nicht: %v", annasHand)
	}

	vB2 := caboMuss(t, code, "anschauen", ids[1], map[string]any{"pos": 1})
	if mpText(vB2["phase"]) != "aktiv" {
		t.Fatalf("nach beiden Blicken ist Phase %q statt aktiv", mpText(vB2["phase"]))
	}

	a := mpStandRoh(t, "cabo", code, ids[0])
	b := mpStandRoh(t, "cabo", code, ids[1])
	caboVergleicheOeffentlich(t, "nach Startphase", a, ids[0], b, ids[1])
	caboPruefeKeineFremdenWerte(t, "Anna aktiv", a, 0)
	caboPruefeKeineFremdenWerte(t, "Ben aktiv", b, 1)
	for _, pruef := range []struct {
		label string
		v     map[string]any
	}{{"Anna", a}, {"Ben", b}} {
		bekannt := 0
		for _, h := range caboHand(pruef.v) {
			if caboWert(h) != nil {
				bekannt++
			}
		}
		if bekannt != 2 {
			t.Fatalf("%s kennt %d statt 2 eigene Karten", pruef.label, bekannt)
		}
		for i, p := range caboSpielerListe(pruef.v) {
			if mpZahl(mpWert(p, "anschauen")) != 2 {
				t.Fatalf("%s: Platz %d hat anschauen=%v", pruef.label, i, mpWert(p, "anschauen"))
			}
		}
	}

	// Zug synchronisieren: der Startspieler zieht und wirft ab.
	zug := mpZahl(a["zug"])
	if zug < 0 || zug >= 2 {
		t.Fatalf("ungültiger Zug %d", zug)
	}
	dran, anderer := ids[zug], ids[1-zug]
	caboAbgelehnt(t, code, "ziehen", anderer, nil, http.StatusConflict)

	z1 := caboMuss(t, code, "ziehen", dran, nil)
	gz, ok := z1["gezogen"].(map[string]any)
	if !ok || mpText(gz["quelle"]) != "stapel" {
		t.Fatalf("gezogene Karte fehlt: %v", z1["gezogen"])
	}
	wert, ok := gz["wert"].(float64)
	if !ok || wert < 0 || wert > 13 {
		t.Fatalf("Ziehender sieht den gezogenen Wert nicht: %v", gz["wert"])
	}
	if mpZahl(z1["stapel"]) != mpZahl(a["stapel"])-1 {
		t.Fatalf("Stapel nach Ziehen: %v statt %d", z1["stapel"], mpZahl(a["stapel"])-1)
	}
	zAnd := mpStandRoh(t, "cabo", code, anderer)
	gzAnd, ok := zAnd["gezogen"].(map[string]any)
	if !ok || mpText(gzAnd["quelle"]) != "stapel" {
		t.Fatalf("andere Sicht ohne gezogene Karte: %v", zAnd["gezogen"])
	}
	if w, da := gzAnd["wert"]; da && w != nil {
		t.Fatalf("Mitspieler sieht den gezogenen Wert: %v", w)
	}
	caboVergleicheOeffentlich(t, "nach ziehen", z1, dran, zAnd, anderer)
	caboAbgelehnt(t, code, "abwerfen", anderer, nil, http.StatusConflict)

	abwurf := caboMuss(t, code, "abwerfen", dran, nil)
	if mpZahl(abwurf["ablageOben"]) != int(wert) {
		t.Fatalf("Ablage zeigt %v statt der abgeworfenen %v", abwurf["ablageOben"], wert)
	}
	if mpZahl(abwurf["zug"]) != 1-zug {
		t.Fatalf("Zug nach Abwerfen ist %v statt %d", abwurf["zug"], 1-zug)
	}
	if abwurf["gezogen"] != nil {
		t.Fatalf("gezogene Karte bleibt nach Abwerfen stehen: %v", abwurf["gezogen"])
	}
	wAnd := mpStandRoh(t, "cabo", code, anderer)
	caboVergleicheOeffentlich(t, "nach abwerfen", abwurf, dran, wAnd, anderer)

	// Cabo rufen, dann die letzte Runde bis zur Wertung.
	caboAnsage := caboMuss(t, code, "cabo", anderer, nil)
	if mpZahl(caboAnsage["caboVon"]) != 1-zug || mpZahl(caboAnsage["rest"]) != 1 || mpZahl(caboAnsage["zug"]) != zug {
		t.Fatalf("Cabo-Zustand falsch: caboVon=%v rest=%v zug=%v", caboAnsage["caboVon"], caboAnsage["rest"], caboAnsage["zug"])
	}
	caboVergleicheOeffentlich(t, "nach cabo", caboAnsage, anderer, mpStandRoh(t, "cabo", code, dran), dran)
	caboMuss(t, code, "ziehen", dran, nil)
	w2 := caboMuss(t, code, "abwerfen", dran, nil)
	if mpText(w2["phase"]) != "wertung" || mpText(w2["status"]) != "active" {
		t.Fatalf("nach letztem Zug: phase=%q status=%q", mpText(w2["phase"]), mpText(w2["status"]))
	}
	w2And := mpStandRoh(t, "cabo", code, anderer)
	caboVergleicheOeffentlich(t, "Wertung", w2, dran, w2And, anderer)
	for _, pruef := range []struct {
		label string
		v     map[string]any
	}{{"Anna", w2}, {"Ben", w2And}} {
		if len(mpListe(pruef.v["rundenPunkte"])) != 2 || len(mpListe(pruef.v["rundenSieger"])) == 0 {
			t.Fatalf("%s: Wertung unvollständig: %v / %v", pruef.label, pruef.v["rundenPunkte"], pruef.v["rundenSieger"])
		}
		for s := 0; s < 2; s++ {
			for _, k := range caboKartenVon(pruef.v, s) {
				if caboWert(k) == nil {
					t.Fatalf("%s: Karte bei Platz %d bleibt in der Wertung verdeckt", pruef.label, s)
				}
			}
		}
	}

	// Nächste Runde: klare neue Startphase, kein doppelter Rundenstart.
	n1 := caboMuss(t, code, "weiter", anderer, nil)
	if mpZahl(n1["runde"]) != 2 || mpText(n1["phase"]) != "anschauen" {
		t.Fatalf("weiter liefert runde=%v phase=%q", n1["runde"], mpText(n1["phase"]))
	}
	if _, da := n1["blick"]; da {
		t.Fatal("Startblick der alten Runde bleibt erhalten")
	}
	for _, h := range caboHand(n1) {
		if caboWert(h) != nil {
			t.Fatal("neue Runde zeigt eigenen Wert vor dem Blick")
		}
	}
	if mpZahl(mpWert(caboSpielerListe(n1)[0], "anschauen")) != 0 || mpZahl(mpWert(caboSpielerListe(n1)[1], "anschauen")) != 0 {
		t.Fatal("Anschau-Zähler wurde nicht zurückgesetzt")
	}
	caboAbgelehnt(t, code, "weiter", dran, nil, http.StatusConflict)
	nAnd := mpStandRoh(t, "cabo", code, dran)
	if mpZahl(nAnd["runde"]) != 2 {
		t.Fatalf("doppeltes weiter hat Runde %v gestartet", nAnd["runde"])
	}
	caboVergleicheOeffentlich(t, "neue Runde", n1, anderer, nAnd, dran)
}

func TestCaboDreiUndVierMenschen(t *testing.T) {
	for _, anzahl := range []int{3, 4} {
		namen := []string{"Anna", "Ben", "Carl", "Dora"}[:anzahl]
		code, ids := caboTestRaum(t, "viele"+string(rune('0'+anzahl)), namen...)
		caboMuss(t, code, "create", ids[0], nil)
		for _, id := range ids[1:] {
			caboMuss(t, code, "join", id, nil)
		}
		status, spielID, lobby := mpStand(t, "cabo", code, ids[0])
		if status != "invited" || len(caboSpielerListe(lobby)) != anzahl || mpText(lobby["hostId"]) != ids[0] {
			t.Fatalf("%d Spieler: Lobby falsch (%q, %d Sitze, host %v)", anzahl, status, len(caboSpielerListe(lobby)), lobby["hostId"])
		}
		caboAbgelehnt(t, code, "start", ids[anzahl-1], nil, http.StatusForbidden)
		start := caboMuss(t, code, "start", ids[0], nil)
		if mpText(start["id"]) != spielID || mpText(start["status"]) != "active" || len(caboSpielerListe(start)) != anzahl {
			t.Fatalf("%d Spieler: Startstand falsch", anzahl)
		}
		caboAbgelehnt(t, code, "start", ids[0], nil, http.StatusConflict)

		views := caboAlleAngeschaut(t, code, ids)
		erste := views[ids[0]]
		for i, id := range ids {
			v := views[id]
			caboPruefeKeineFremdenWerte(t, "viele "+id, v, i)
			if len(caboSpielerListe(v)) != anzahl {
				t.Fatalf("%d Spieler: Sicht von %s hat %d Sitze", anzahl, id, len(caboSpielerListe(v)))
			}
			bekannt := 0
			for _, h := range caboHand(v) {
				if caboWert(h) != nil {
					bekannt++
				}
			}
			if bekannt != 2 {
				t.Fatalf("%d Spieler: %s kennt %d statt 2 eigene Karten", anzahl, id, bekannt)
			}
			if mpText(v["phase"]) != "aktiv" || mpZahl(v["zug"]) != mpZahl(erste["zug"]) || mpZahl(v["start"]) != mpZahl(erste["start"]) {
				t.Fatalf("%d Spieler: %s sieht anderen Zug/Start", anzahl, id)
			}
			for s := 0; s < anzahl; s++ {
				if mpText(mpWert(caboSpielerListe(v)[s], "name")) != namen[s] {
					t.Fatalf("%d Spieler: Sitzreihenfolge bei %s weicht ab", anzahl, id)
				}
				if mpZahl(mpWert(caboSpielerListe(v)[s], "anschauen")) != 2 {
					t.Fatalf("%d Spieler: anschauen bei Sitz %d ist %v", anzahl, s, mpWert(caboSpielerListe(v)[s], "anschauen"))
				}
			}
			caboVergleicheOeffentlich(t, "viele "+id, v, id, erste, ids[0])
		}
	}
}

func TestCaboGrenzenUndVolleRunde(t *testing.T) {
	code, ids := caboTestRaum(t, "grenzen", "Anna", "Ben", "Carl", "Dora", "Emil")
	caboMuss(t, code, "create", ids[0], nil)
	caboAbgelehnt(t, code, "start", ids[0], nil, http.StatusConflict) // allein
	for _, id := range ids[1:4] {
		caboMuss(t, code, "join", id, nil)
	}
	caboAbgelehnt(t, code, "join", ids[4], nil, http.StatusConflict) // Tisch voll
	_, _, v := mpStand(t, "cabo", code, ids[0])
	if len(caboSpielerListe(v)) != 4 {
		t.Fatalf("nach vollem Tisch %d Sitze statt 4", len(caboSpielerListe(v)))
	}
	// Ein späterer Beitritt in eine laufende Partie ergibt keinen Sitz ohne Karten.
	caboMuss(t, code, "start", ids[0], nil)
	caboAbgelehnt(t, code, "join", ids[4], nil, http.StatusConflict)
	caboMuss(t, code, "join", ids[1], nil) // eigener Platz bleibt idempotent
	_, _, nach := mpStand(t, "cabo", code, ids[0])
	if len(caboSpielerListe(nach)) != 4 {
		t.Fatalf("laufende Partie hat %d Sitze statt 4", len(caboSpielerListe(nach)))
	}
}

func TestCaboWiederverbindungUndVerlassen(t *testing.T) {
	// Gastgeber lädt vor dem Start neu: neuer Platz übernimmt Host und Sitz.
	code, ids := caboTestRaum(t, "hostneu", "Anna", "Ben")
	caboMuss(t, code, "create", ids[0], nil)
	caboMuss(t, code, "join", ids[1], nil)
	mu.Lock()
	room := rooms[code]
	delete(room.Players, ids[0])
	room.Players["a2"] = Player{Name: "Anna", Geraet: "geraet-a", Last: time.Now(), LastAction: time.Now()}
	mu.Unlock()
	v := mpStandRoh(t, "cabo", code, "a2")
	if mpText(v["hostId"]) != "a2" || mpText(mpWert(caboSpielerListe(v)[0], "id")) != "a2" {
		t.Fatalf("Hostplatz nicht übernommen: host=%v sitze=%v", v["hostId"], caboSpielerListe(v))
	}
	start := caboMuss(t, code, "start", "a2", nil)
	if mpText(start["status"]) != "active" || mpZahl(start["sitz"]) != 0 {
		t.Fatalf("Start nach Hostwechsel misslungen: %v", start)
	}

	// Laufende Partie: Ben kommt unter neuer Kennung zurück und behält Platz
	// und Wissen; Anna sieht denselben neuen Sitznamen.
	caboAlleAngeschaut(t, code, []string{"a2", ids[1]})
	mu.Lock()
	room = rooms[code]
	delete(room.Players, ids[1])
	room.Players["b2"] = Player{Name: "Ben", Geraet: "geraet-b", Last: time.Now(), LastAction: time.Now()}
	mu.Unlock()
	vB := mpStandRoh(t, "cabo", code, "b2")
	if mpZahl(vB["sitz"]) != 1 || mpText(mpWert(caboSpielerListe(vB)[1], "id")) != "b2" {
		t.Fatalf("Ben hat seinen Platz nicht zurück: %v", caboSpielerListe(vB))
	}
	bekannt := 0
	for _, h := range caboHand(vB) {
		if caboWert(h) != nil {
			bekannt++
		}
	}
	if bekannt != 2 || mpText(vB["phase"]) != "aktiv" {
		t.Fatalf("Wissen nach Wiederverbindung verloren: bekannt=%d phase=%q", bekannt, mpText(vB["phase"]))
	}
	vA := mpStandRoh(t, "cabo", code, "a2")
	if mpText(mpWert(caboSpielerListe(vA)[1], "id")) != "b2" || mpText(vA["hostId"]) != "a2" {
		t.Fatalf("Anna sieht den wiederverbundenen Platz nicht: %v", caboSpielerListe(vA))
	}

	// Fremder neuer Browser mit gleichem Gerät verdrängt keinen aktiven Platz.
	room.Players["b3"] = Player{Name: "Ben", Geraet: "geraet-b", Last: time.Now(), LastAction: time.Now()}
	nr, text := mpRuf(t, http.MethodGet, "/api/cabo?room="+code+"&id=b3", nil)
	if nr != http.StatusForbidden || !strings.Contains(text, "sitzt nicht") {
		t.Fatalf("fremder Platz wurde übernommen: %d %.160s", nr, text)
	}

	// Verlässt ein Spieler bei laufender Partie den Raum, endet sie sauber.
	code2, ids2 := caboTestRaum(t, "verlassen", "Anna", "Ben", "Carl")
	caboMuss(t, code2, "create", ids2[0], nil)
	caboMuss(t, code2, "join", ids2[1], nil)
	caboMuss(t, code2, "join", ids2[2], nil)
	caboMuss(t, code2, "start", ids2[0], nil)
	caboAlleAngeschaut(t, code2, ids2)
	nr, text = mpRuf(t, http.MethodPost, "/api/leave?room="+code2, map[string]any{"id": ids2[1], "spiel": "cabo"})
	if nr != http.StatusOK || !strings.Contains(text, `"ended":true`) {
		t.Fatalf("Verlassen beendet die Partie nicht: %d %.200s", nr, text)
	}
	nr, _ = mpRuf(t, http.MethodGet, "/api/cabo?room="+code2+"&id="+ids2[0], nil)
	if nr != http.StatusNotFound {
		t.Fatalf("nach Verlassen bleibt die Partie hängen: %d", nr)
	}
	mu.Lock()
	room2 := rooms[code2]
	haengt := room2.Cabo != nil || room2.aktivesSpiel(ids2[0]) == "cabo" || room2.playerInGame(ids2[0])
	mu.Unlock()
	if haengt {
		t.Fatal("Raum führt die beendete Partie weiter")
	}

	// In der Lobby rückt der Gastgeber nach, wenn er den Tisch verlässt.
	code3, ids3 := caboTestRaum(t, "lobbyweg", "Anna", "Ben", "Carl")
	caboMuss(t, code3, "create", ids3[0], nil)
	caboMuss(t, code3, "join", ids3[1], nil)
	caboMuss(t, code3, "leave", ids3[0], nil)
	v3 := mpStandRoh(t, "cabo", code3, ids3[1])
	if mpText(v3["status"]) != "invited" || mpText(v3["hostId"]) != ids3[1] || len(caboSpielerListe(v3)) != 1 {
		t.Fatalf("Lobby nach Gastgeber-Abgang falsch: %v", v3)
	}
	caboMuss(t, code3, "join", ids3[2], nil)
	caboMuss(t, code3, "start", ids3[1], nil)
}

func TestCaboNeuePartieOhneDoppelstart(t *testing.T) {
	code, ids := caboTestRaum(t, "reset", "Anna", "Ben")
	caboMuss(t, code, "create", ids[0], nil)
	caboMuss(t, code, "join", ids[1], nil)
	caboMuss(t, code, "start", ids[0], nil)
	caboAlleAngeschaut(t, code, ids)
	_, spielID, _ := mpStand(t, "cabo", code, ids[0])

	// Ein Neustart ist nur nach Spielende möglich.
	caboAbgelehnt(t, code, "reset", ids[0], nil, http.StatusConflict)

	// Spielende herstellen: die Regeln selbst kennen phase "ende".
	mu.Lock()
	g := rooms[code].Cabo
	if err := g.state.ToObject(g.vm).Set("phase", "ende"); err != nil {
		mu.Unlock()
		t.Fatalf("phase nicht setzbar: %v", err)
	}
	g.statusNachziehen()
	mu.Unlock()
	status, _, ende := mpStand(t, "cabo", code, ids[0])
	if status != "finished" || mpText(ende["phase"]) != "ende" {
		t.Fatalf("Spielende nicht sichtbar: status=%q phase=%q", status, mpText(ende["phase"]))
	}

	neu := caboMuss(t, code, "reset", ids[1], nil)
	if mpText(neu["id"]) != spielID || mpText(neu["status"]) != "active" || mpZahl(neu["runde"]) != 1 || mpText(neu["phase"]) != "anschauen" {
		t.Fatalf("Neustart falsch: id=%q status=%q runde=%v phase=%q", mpText(neu["id"]), mpText(neu["status"]), neu["runde"], mpText(neu["phase"]))
	}
	if mpText(neu["hostId"]) != ids[0] || len(caboSpielerListe(neu)) != 2 {
		t.Fatalf("Neustart verliert Host oder Sitze: host=%v spieler=%d", neu["hostId"], len(caboSpielerListe(neu)))
	}
	if _, da := neu["blick"]; da {
		t.Fatal("Neustart zeigt alten Startblick")
	}
	for _, h := range caboHand(neu) {
		if caboWert(h) != nil {
			t.Fatal("Neustart zeigt einen Kartenwert vor dem Blick")
		}
	}
	for i, p := range caboSpielerListe(neu) {
		if mpZahl(mpWert(p, "anschauen")) != 0 || mpZahl(mpWert(p, "punkte")) != 0 {
			t.Fatalf("Neustart lässt Platz %d nicht frisch: %v", i, p)
		}
	}
	// Zweiter Neustart direkt danach wird abgelehnt und startet keine zweite Partie.
	caboAbgelehnt(t, code, "reset", ids[0], nil, http.StatusConflict)
	_, _, nach := mpStand(t, "cabo", code, ids[0])
	if mpZahl(nach["runde"]) != 1 || mpText(nach["phase"]) != "anschauen" || len(caboSpielerListe(nach)) != 2 {
		t.Fatalf("doppelter Neustart hat den Stand verändert: runde=%v phase=%q", nach["runde"], mpText(nach["phase"]))
	}
}

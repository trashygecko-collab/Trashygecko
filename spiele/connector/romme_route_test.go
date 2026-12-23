package main

// Prüft Rommé über die echten Routen: Ziehen und Abwerfen ohne 40 Punkte,
// Abwerfen mit vorläufiger Erstauslage, Ablagekarte verwenden und synchroner
// Stand bei beiden Spielern.

import (
	"encoding/json"
	"net/http"
	"reflect"
	"strings"
	"testing"
	"time"
)

func rommeTestRaum(t *testing.T, kennung string, namen ...string) (string, []string) {
	t.Helper()
	code := "RT" + strings.ToUpper(kennung)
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

func rommeAktion(t *testing.T, code, aktion, id string, felder map[string]any) (int, map[string]any, string) {
	t.Helper()
	nr, text := mpAktion(t, "romme", code, aktion, id, felder)
	if nr != http.StatusOK {
		return nr, nil, text
	}
	var antwort map[string]any
	if err := json.Unmarshal([]byte(text), &antwort); err != nil {
		t.Fatalf("romme %s: Antwort ist kein JSON: %.200s", aktion, text)
	}
	g, _ := antwort["game"].(map[string]any)
	return nr, g, text
}

func rommeMuss(t *testing.T, code, aktion, id string, felder map[string]any) map[string]any {
	t.Helper()
	nr, g, text := rommeAktion(t, code, aktion, id, felder)
	if nr != http.StatusOK || g == nil {
		t.Fatalf("romme %s durch %s: %d %.200s", aktion, id, nr, text)
	}
	return g
}

func rommeAbgelehnt(t *testing.T, code, aktion, id string, felder map[string]any, erwartet int) {
	t.Helper()
	nr, g, text := rommeAktion(t, code, aktion, id, felder)
	if nr != erwartet || g != nil {
		t.Fatalf("romme %s durch %s: %d statt %d (%.160s)", aktion, id, nr, erwartet, text)
	}
}

func rommeHand(v map[string]any) []any { return mpListe(v["hand"]) }

func rommeKartenIds(liste []any) []string {
	out := []string{}
	for _, k := range liste {
		out = append(out, mpText(mpWert(k, "id")))
	}
	return out
}

func rommeSetzeZustand(t *testing.T, code, skript string) {
	t.Helper()
	mu.Lock()
	defer mu.Unlock()
	g := rooms[code].Romme
	if g == nil || g.vm == nil || g.state == nil {
		t.Fatalf("keine laufende Rommé-Partie für Testzustand")
	}
	if err := g.vm.Set("__rommeTestState", g.state); err != nil {
		t.Fatalf("Testzustand nicht gesetzt: %v", err)
	}
	if _, err := g.vm.RunString(skript); err != nil {
		t.Fatalf("Testzustand fehlerhaft: %v", err)
	}
}

func rommeVergleicheOeffentlich(t *testing.T, label string, a map[string]any, idA string, b map[string]any, idB string) {
	t.Helper()
	sa := mpSichtbar(a, idA, "romme")
	sb := mpSichtbar(b, idB, "romme")
	if !reflect.DeepEqual(sa, sb) {
		ja, _ := json.Marshal(sa)
		jb, _ := json.Marshal(sb)
		t.Fatalf("%s: Sichten widersprechen sich:\nA: %s\nB: %s", label, ja, jb)
	}
}

func TestRommeZweiMenschenZugOhne40UndSynchron(t *testing.T) {
	code, ids := rommeTestRaum(t, "zug", "Anna", "Ben")

	rommeMuss(t, code, "create", ids[0], nil)
	rommeMuss(t, code, "join", ids[1], nil)
	rommeMuss(t, code, "start", ids[0], nil)

	va := mpStandRoh(t, "romme", code, ids[0])
	if mpText(va["phase"]) != "ziehen" || mpZahl(va["zug"]) != 0 {
		t.Fatalf("Startstand falsch: phase=%q zug=%v", mpText(va["phase"]), va["zug"])
	}
	if len(rommeHand(va)) != 13 {
		t.Fatalf("Start: Anna hat %d statt 13 Karten", len(rommeHand(va)))
	}
	if ausgelegt, _ := va["ausgelegt"].(bool); ausgelegt {
		t.Fatalf("Start: Anna ist bereits ausgelegt")
	}

	// Anna zieht vom Stapel und wirft die gezogene Karte direkt ab, ohne 40 Augen.
	vz := rommeMuss(t, code, "ziehen", ids[0], map[string]any{"quelle": "stapel"})
	if mpText(vz["phase"]) != "handeln" || len(rommeHand(vz)) != 14 {
		t.Fatalf("Nach Ziehen: phase=%q hand=%d", mpText(vz["phase"]), len(rommeHand(vz)))
	}
	gez, _ := vz["gezogen"].(map[string]any)
	gezID := mpText(gez["karteId"])
	if gezID == "" {
		t.Fatalf("gezogene Karte hat keine Kennung: %v", vz["gezogen"])
	}
	vab := rommeMuss(t, code, "abwerfen", ids[0], map[string]any{"karte": gezID})
	if mpText(vab["phase"]) != "ziehen" || mpZahl(vab["zug"]) != 1 {
		t.Fatalf("Nach Abwerfen: phase=%q zug=%v", mpText(vab["phase"]), vab["zug"])
	}
	if len(rommeHand(vab)) != 13 {
		t.Fatalf("Nach Abwerfen: Anna hat %d statt 13 Karten", len(rommeHand(vab)))
	}
	if ausgelegt, _ := vab["ausgelegt"].(bool); ausgelegt {
		t.Fatalf("Abwerfen ohne 40 Augen hat Anna fälschlich ausgelegt")
	}
	ablage, _ := vab["ablageOben"].(map[string]any)
	if mpText(ablage["id"]) != gezID {
		t.Fatalf("Ablage zeigt %v statt der abgeworfenen Karte %s", ablage["id"], gezID)
	}

	vb := mpStandRoh(t, "romme", code, ids[1])
	if mpText(vb["phase"]) != "ziehen" || mpZahl(vb["zug"]) != 1 {
		t.Fatalf("Ben sieht phase=%q zug=%v", mpText(vb["phase"]), vb["zug"])
	}
	if len(rommeHand(vb)) != 13 {
		t.Fatalf("Ben hat %d statt 13 Karten", len(rommeHand(vb)))
	}
	ablageB, _ := vb["ablageOben"].(map[string]any)
	if mpText(ablageB["id"]) != gezID {
		t.Fatalf("Ben sieht auf der Ablage %v statt %s", ablageB["id"], gezID)
	}
	rommeVergleicheOeffentlich(t, "nach Annas Zug", vab, ids[0], vb, ids[1])

	// Ben zieht und wirft eine andere Karte ab; danach ist Anna wieder dran.
	vbz := rommeMuss(t, code, "ziehen", ids[1], map[string]any{"quelle": "stapel"})
	benHand := rommeHand(vbz)
	if len(benHand) != 14 {
		t.Fatalf("Ben hat nach dem Ziehen %d Karten", len(benHand))
	}
	var benAbwurf string
	for _, k := range benHand {
		id := mpText(mpWert(k, "id"))
		if id != gezID {
			benAbwurf = id
			break
		}
	}
	if benAbwurf == "" {
		t.Fatalf("Ben hat keine abwerfbare Karte")
	}
	vbz2 := rommeMuss(t, code, "abwerfen", ids[1], map[string]any{"karte": benAbwurf})
	if mpText(vbz2["phase"]) != "ziehen" || mpZahl(vbz2["zug"]) != 0 {
		t.Fatalf("Nach Bens Zug: phase=%q zug=%v", mpText(vbz2["phase"]), vbz2["zug"])
	}
	va2 := mpStandRoh(t, "romme", code, ids[0])
	rommeVergleicheOeffentlich(t, "nach Bens Zug", vbz2, ids[1], va2, ids[0])
}

func TestRommeVorlaeufigerEntwurfAbwerfenOnline(t *testing.T) {
	code, ids := rommeTestRaum(t, "entwurf", "Anna", "Ben")
	rommeMuss(t, code, "create", ids[0], nil)
	rommeMuss(t, code, "join", ids[1], nil)
	rommeMuss(t, code, "start", ids[0], nil)

	rommeSetzeZustand(t, code, `(function () {
		const k = (id, farbe, wert) => ({ id: id, farbe: farbe, wert: wert });
		const s = __rommeTestState;
		s.phase = "ziehen";
		s.zug = 0;
		s.ausgelegt = [false, false];
		s.entwurf = [];
		s.gezogen = null;
		s.vomAblagestapel = null;
		s.jokerPflicht = [];
		s.tisch = [];
		s.haende[0] = [k("h1", "herz", 7), k("h2", "karo", 7), k("h3", "pik", 7), k("h4", "kreuz", 2)];
		s.haende[1] = [k("b1", "pik", 4)];
		s.stock = [k("s0", "pik", 4), k("s1", "pik", 5)];
		s.ablage = [k("a1", "kreuz", 3)];
	})()`)

	vz := rommeMuss(t, code, "ziehen", ids[0], map[string]any{"quelle": "stapel"})
	if mpText(vz["phase"]) != "handeln" || len(rommeHand(vz)) != 5 {
		t.Fatalf("Nach Ziehen: phase=%q hand=%d", mpText(vz["phase"]), len(rommeHand(vz)))
	}
	entwurf := rommeMuss(t, code, "neu", ids[0], map[string]any{"karten": []string{"h1", "h2", "h3"}})
	if e := mpListe(entwurf["entwurf"]); len(e) != 1 {
		t.Fatalf("Vorläufiger Entwurf fehlt: %v", entwurf["entwurf"])
	}
	if len(rommeHand(entwurf)) != 2 {
		t.Fatalf("Nach Entwurf: Hand hat %d statt 2 Karten", len(rommeHand(entwurf)))
	}
	if ausgelegt, _ := entwurf["ausgelegt"].(bool); ausgelegt {
		t.Fatalf("Unter 40 Augen wurde fälschlich ausgelegt")
	}

	// Abwerfen muss trotz vorläufigem Entwurf unter 40 Augen gehen; der Entwurf
	// kommt zurück auf die Hand.
	ab := rommeMuss(t, code, "abwerfen", ids[0], map[string]any{"karte": "h4"})
	if mpText(ab["phase"]) != "ziehen" || mpZahl(ab["zug"]) != 1 {
		t.Fatalf("Nach Abwerfen mit Entwurf: phase=%q zug=%v", mpText(ab["phase"]), ab["zug"])
	}
	if len(mpListe(ab["entwurf"])) != 0 {
		t.Fatalf("Entwurf wurde beim Abwerfen nicht aufgelöst")
	}
	if len(rommeHand(ab)) != 4 {
		t.Fatalf("Anna hat nach Abwerfen %d statt 4 Karten (Entwurf zurück): %v", len(rommeHand(ab)), rommeKartenIds(rommeHand(ab)))
	}
	handIds := strings.Join(rommeKartenIds(rommeHand(ab)), ",")
	for _, id := range []string{"h1", "h2", "h3", "s1"} {
		if !strings.Contains(handIds, id) {
			t.Fatalf("Karte %s fehlt nach Rückgabe des Entwurfs: %s", id, handIds)
		}
	}
	if ausgelegt, _ := ab["ausgelegt"].(bool); ausgelegt {
		t.Fatalf("Abwerfen mit Entwurf unter 40 Augen hat fälschlich ausgelegt")
	}
	ablage, _ := ab["ablageOben"].(map[string]any)
	if mpText(ablage["id"]) != "h4" {
		t.Fatalf("Ablage zeigt %v statt h4", ablage["id"])
	}

	vb := mpStandRoh(t, "romme", code, ids[1])
	if mpText(vb["phase"]) != "ziehen" || mpZahl(vb["zug"]) != 1 {
		t.Fatalf("Ben sieht phase=%q zug=%v", mpText(vb["phase"]), vb["zug"])
	}
	if got := rommeKartenIds(rommeHand(vb)); len(got) != 1 || got[0] != "b1" {
		t.Fatalf("Ben sieht fremde Karten: %v", got)
	}
	ablageB, _ := vb["ablageOben"].(map[string]any)
	if mpText(ablageB["id"]) != "h4" {
		t.Fatalf("Ben sieht auf der Ablage %v statt h4", ablageB["id"])
	}
	rommeVergleicheOeffentlich(t, "nach Entwurf-Abwurf", ab, ids[0], vb, ids[1])
}

func TestRommeAblageAnlegenAbwerfenOnline(t *testing.T) {
	code, ids := rommeTestRaum(t, "ablage", "Anna", "Ben")
	rommeMuss(t, code, "create", ids[0], nil)
	rommeMuss(t, code, "join", ids[1], nil)
	rommeMuss(t, code, "start", ids[0], nil)

	rommeSetzeZustand(t, code, `(function () {
		const k = (id, farbe, wert) => ({ id: id, farbe: farbe, wert: wert });
		const s = __rommeTestState;
		s.phase = "ziehen";
		s.zug = 0;
		s.ausgelegt = [true, false];
		s.entwurf = [];
		s.gezogen = null;
		s.vomAblagestapel = null;
		s.jokerPflicht = [];
		s.tisch = [{ id: "m1", von: 1, art: "folge",
			karten: [k("t5", "herz", 5), k("t6", "herz", 6), k("t7", "herz", 7)],
			augen: 18, wert: 0, farbe: "herz", start: 5, jokerAnzahl: 0, entwurf: false }];
		s.haende[0] = [k("h1", "kreuz", 2), k("h2", "pik", 9)];
		s.haende[1] = [k("b1", "pik", 4)];
		s.stock = [k("s1", "pik", 5)];
		s.ablage = [k("ab1", "herz", 8)];
	})()`)

	vz := rommeMuss(t, code, "ziehen", ids[0], map[string]any{"quelle": "ablage"})
	if mpText(vz["vomAblagestapel"]) != "ab1" || len(rommeHand(vz)) != 3 {
		t.Fatalf("Ablagekarte nicht genommen: vomAblagestapel=%q hand=%d", mpText(vz["vomAblagestapel"]), len(rommeHand(vz)))
	}
	// Die genommene Ablagekarte muss zuerst verwendet werden.
	rommeAbgelehnt(t, code, "abwerfen", ids[0], map[string]any{"karte": "h1"}, http.StatusConflict)

	angelegt := rommeMuss(t, code, "anlegen", ids[0], map[string]any{"karte": "ab1", "meldId": "m1"})
	tisch := mpListe(angelegt["tisch"])
	if len(tisch) != 1 {
		t.Fatalf("Tisch hat %d Figuren", len(tisch))
	}
	figur, _ := tisch[0].(map[string]any)
	if len(mpListe(figur["karten"])) != 4 {
		t.Fatalf("Folge hat nach Anlegen %d statt 4 Karten", len(mpListe(figur["karten"])))
	}

	ab := rommeMuss(t, code, "abwerfen", ids[0], map[string]any{"karte": "h1"})
	if mpText(ab["phase"]) != "ziehen" || mpZahl(ab["zug"]) != 1 {
		t.Fatalf("Nach Abwerfen: phase=%q zug=%v", mpText(ab["phase"]), ab["zug"])
	}
	if got := rommeKartenIds(rommeHand(ab)); len(got) != 1 || got[0] != "h2" {
		t.Fatalf("Anna hat nach Anlegen und Abwerfen %v statt [h2]", got)
	}
	ablage, _ := ab["ablageOben"].(map[string]any)
	if mpText(ablage["id"]) != "h1" {
		t.Fatalf("Ablage zeigt %v statt h1", ablage["id"])
	}

	vb := mpStandRoh(t, "romme", code, ids[1])
	if mpText(vb["phase"]) != "ziehen" || mpZahl(vb["zug"]) != 1 {
		t.Fatalf("Ben sieht phase=%q zug=%v", mpText(vb["phase"]), vb["zug"])
	}
	tischB := mpListe(vb["tisch"])
	if len(tischB) != 1 {
		t.Fatalf("Ben sieht %d Tischfiguren", len(tischB))
	}
	figurB, _ := tischB[0].(map[string]any)
	if len(mpListe(figurB["karten"])) != 4 {
		t.Fatalf("Ben sieht %d Karten in der Folge", len(mpListe(figurB["karten"])))
	}
	ablageB, _ := vb["ablageOben"].(map[string]any)
	if mpText(ablageB["id"]) != "h1" {
		t.Fatalf("Ben sieht auf der Ablage %v statt h1", ablageB["id"])
	}
	if got := rommeKartenIds(rommeHand(vb)); len(got) != 1 || got[0] != "b1" {
		t.Fatalf("Ben sieht fremde Karten: %v", got)
	}
	rommeVergleicheOeffentlich(t, "nach Ablage-Anlegen-Abwurf", ab, ids[0], vb, ids[1])
}

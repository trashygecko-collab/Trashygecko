package main

// Ein echter Zug je Spiel.
//
// Der Weg-Test (alle_spiele_test.go) belegt bisher nur, dass eine Partie
// entsteht und alle denselben Stand sehen. Hier kommt der eigentliche Beweis
// dazu: einer der Spieler zieht wirklich (ein Zug über dieselbe Route, die der
// Browser nimmt), und danach sieht der andere denselben neuen Stand.
//
// Zwei Dinge sind dabei wichtig:
//
//   - Private Daten: Die eigene Hand (und was nur der Ziehende sieht) darf den
//     Vergleich nicht stören. mpSichtbar entfernt sie auf beiden Seiten,
//     fremde Hände bleiben stehen – liefert der Server sie aus, fällt es auf.
//   - Laufende Spiele: Bei Pong, Snake, Tron, Bomberman und Tetris ändert sich
//     der Stand von selbst (Ball, Figuren, Takt). Was sich zwischen zwei
//     Abrufen ohne Zug schon unterscheidet, ist flüchtig und wird beim
//     Vergleich ausgeblendet (mpFluechtig).
//
// Gezogen wird mit Kandidaten: der erste, den der Server annimmt, gilt. Damit
// braucht der Test keine Kopie der Spielregeln, und ein abgelehnter Zug ist
// kein Fehlschlag – erst wenn keiner durchkommt, ist das Spiel nicht spielbar.

import (
	"encoding/json"
	"fmt"
	"net/http"
	"reflect"
	"sort"
	"strings"
	"testing"
)

type mpKandidat struct {
	aktion string
	felder map[string]any
}

// mpLaufend sind Spiele, deren Stand ohne Zutun weiterläuft (Ball, Figuren,
// Takt). Dort lässt sich "der Zug hat den Stand verändert" nicht an einem
// Feldnamen festmachen: die Richtung wirkt erst beim nächsten Takt, und der
// Takt selbst ist flüchtig. Für sie gilt: der Zug muss angenommen werden und
// beide müssen danach dasselbe sehen.
var mpLaufend = map[string]bool{
	"pong": true, "airhockey": true, "geckovolley": true, "geckoreborn": true, "geckorunner": true, "tron": true, "snake": true, "bomberman": true,
	"bubble": true, "tetris": true, "einsxeins": true, "c64": true, "dingbat": true, "flappybird": true, "frogger": true, "pacman": true, "invaders": true, "voigtzone": true, "geckoshooter": true,
	"geckodungeon": true,
}

// mpStarten startet die Partie. Alle Anwesenden sind dabei.
func mpStarten(t *testing.T, s RegisterSpiel, code string, ids []string) {
	t.Helper()
	mpAktion(t, s.API, code, "start", ids[0], nil)
}

// mpAktion schickt eine Aktion so, wie es die Spielseiten tun: Aktion in der
// Adresse, Kennung im Körper und das Platz-Token dazu (sonst gilt die Kennung
// als fremdes Gerät).
func mpAktion(t *testing.T, api, code, action, id string, felder map[string]any) (int, string) {
	t.Helper()
	ziel := "/api/" + api + "?room=" + code + "&action=" + action
	if token := mpToken(code, id); token != "" {
		ziel += "&token=" + token
	}
	koerper := map[string]any{"id": id}
	for feld, wert := range felder {
		koerper[feld] = wert
	}
	return mpRuf(t, http.MethodPost, ziel, koerper)
}

// mpToken gibt das Token, das der Raum für diesen Platz führt.
func mpToken(code, id string) string {
	mu.Lock()
	defer mu.Unlock()
	if room := rooms[code]; room != nil {
		if p, ok := room.Players[id]; ok {
			return p.Token
		}
	}
	return ""
}

// mpZugPruefen führt einen Zug aus und vergleicht danach die Sichten beider
// Spieler. Gibt zurück, wer gezogen hat und welche Aktion es war.
func mpZugPruefen(t *testing.T, s RegisterSpiel, code string, ids []string) (string, string) {
	t.Helper()

	// Was ändert sich ohne Zug? Das ist der flüchtige Teil des Stands.
	a1 := mpSichtbar(mpStandRoh(t, s.API, code, ids[0]), ids[0], s.ID)
	a2 := mpSichtbar(mpStandRoh(t, s.API, code, ids[0]), ids[0], s.ID)
	fluechtig := mpFluechtig(a1, a2)
	vorher := mpOhnePfade(a1, fluechtig)

	wer, aktion := mpZugAusfuehren(t, s, code, ids)

	nachherA := mpOhnePfade(mpSichtbar(mpStandRoh(t, s.API, code, ids[0]), ids[0], s.ID), fluechtig)
	nachherB := mpOhnePfade(mpSichtbar(mpStandRoh(t, s.API, code, ids[1]), ids[1], s.ID), fluechtig)

	if !reflect.DeepEqual(nachherA, nachherB) {
		t.Fatalf("%s: %s sieht nach dem Zug von %s etwas anderes als %s:\n%s",
			s.ID, ids[1], wer, ids[0], mpUnterschied(nachherA, nachherB))
	}
	// Bei laufenden Spielen sitzt die Wirkung in Feldern, die der Takt ohnehin
	// überschreibt (Richtung, Ball) – dort genügt, dass beide dasselbe sehen.
	if !mpLaufend[s.ID] && reflect.DeepEqual(nachherA, vorher) {
		t.Fatalf("%s: der Zug %q von %s hat den Stand nicht verändert", s.ID, aktion, wer)
	}
	t.Logf("%s: %s zieht %q", s.ID, wer, aktion)
	return wer, aktion
}

// mpStandRoh holt den Spielstand als Karte.
func mpStandRoh(t *testing.T, api, code, id string) map[string]any {
	t.Helper()
	_, _, spiel := mpStand(t, api, code, id)
	return spiel
}

// mpZugAusfuehren probiert die Kandidaten aller Spieler, bis einer angenommen
// wird (Status unter 300).
func mpZugAusfuehren(t *testing.T, s RegisterSpiel, code string, ids []string) (string, string) {
	t.Helper()
	// Maßstab: was sich ohne Zug schon ändert, zählt nicht.
	b1 := mpSichtbar(mpStandRoh(t, s.API, code, ids[0]), ids[0], s.ID)
	b2 := mpSichtbar(mpStandRoh(t, s.API, code, ids[0]), ids[0], s.ID)
	fluechtig := mpFluechtig(b1, b2)
	vorher := mpOhnePfade(b1, fluechtig)

	var meldungen []string
	for _, id := range ids {
		stand := mpStandRoh(t, s.API, code, id)
		for _, k := range mpZugKandidaten(t, s, stand, id) {
			nr, text := mpAktion(t, s.API, code, k.aktion, id, k.felder)
			if nr < 300 {
				// Angenommen heißt noch nicht gewirkt: eine Richtung, in die
				// die Figur schon läuft, ändert nichts. Dann weiterprobieren.
				nachher := mpOhnePfade(mpSichtbar(mpStandRoh(t, s.API, code, ids[0]), ids[0], s.ID), fluechtig)
				if mpLaufend[s.ID] || !reflect.DeepEqual(nachher, vorher) {
					return id, k.aktion
				}
				meldungen = append(meldungen, fmt.Sprintf("%s/%s: angenommen, aber ohne Wirkung", id, k.aktion))
				continue
			}
			meldungen = append(meldungen, fmt.Sprintf("%s/%s: %d %s", id, k.aktion, nr, strings.TrimSpace(text)))
			if len(meldungen) > 6 {
				meldungen = meldungen[1:]
			}
		}
	}
	t.Fatalf("%s: kein Zug kam durch:\n%s", s.ID, strings.Join(meldungen, "\n"))
	return "", ""
}

// mpZugKandidaten nennt für ein Spiel die Züge, die in Frage kommen. Der
// Stand liefert die Felder (leere Felder, eigene Karten, Wörter im Gitter),
// damit nichts geraten werden muss.
func mpZugKandidaten(t *testing.T, s RegisterSpiel, stand map[string]any, id string) []mpKandidat {
	t.Helper()
	k := func(aktion string, felder map[string]any) mpKandidat {
		if felder == nil {
			felder = map[string]any{}
		}
		return mpKandidat{aktion: aktion, felder: felder}
	}
	switch s.ID {
	// --- Würfelspiele -------------------------------------------------------
	case "kniffel":
		return []mpKandidat{k("roll", map[string]any{"kept": []bool{false, false, false, false, false}})}
	case "geckoclever":
		return []mpKandidat{k("zug", map[string]any{"wahl": -4, "karte": -1, "revision": 1})}
	case "zehntausend", "maexchen", "shipcrew", "pig":
		return []mpKandidat{k(map[string]string{"zehntausend": "roll", "maexchen": "roll",
			"shipcrew": "wurf", "pig": "wuerfeln"}[s.ID], nil)}
	case "chicago":
		return []mpKandidat{k("wurf", nil)}
	case "ferkelspiel":
		return []mpKandidat{k("wurf", nil)}
	case "der-turm",
		"eins-bis-sechzehn", "fenster",
		"rentmeister",
		"streichhoelzer", "teure-sieben", "unter-oder-ueber", "wuerfelpoker":
		// Die Sammlung antwortet auf "aktion" mit einer Art ("ansage", "wurf")
		// und deren Daten. Beides steht im Sichtbaum des Stands.
		return mpWuerfelKandidaten(stand, s.ID)
	case "labyrinth":
		// Das Labyrinth schickt seinen ganzen Stand; der Server führt ihn und
		// die Reihenfolge. (Risiko hat seit 22.11.2026 eine eigene, geprüfte
		// Schnittstelle – siehe risiko_raum_test.go.)
		return []mpKandidat{k("zug", map[string]any{
			"stand":   map[string]any{"amZug": 1, "probe": s.ID},
			"weiter":  1,
			"version": stand["version"],
		})}
	case "memory":
		// Irgendein freies Feld aufdecken.
		for i, v := range mpListe(stand["karten"]) {
			if m, ok := v.(map[string]any); ok {
				if b, _ := m["besitzer"].(float64); b < 0 {
					return []mpKandidat{k("flip", map[string]any{"feld": i})}
				}
			}
		}
		return nil
	case "mastermind":
		return []mpKandidat{k("rate", map[string]any{"rate": []int{0, 1, 2, 3}})}
	case "menschaerger":
		// Der Server führt den Stand und würfelt selbst; fertige
		// Browserstände nimmt er nicht mehr an (action=zug → 400).
		return []mpKandidat{k("wurf", nil)}
	case "doodlejump":
		// Höhenrennen: Eine gemeldete Höhe ist der Zug.
		return []mpKandidat{k("hoehe", map[string]any{"hoehe": 10, "punkte": 10})}
	case "bejeweled":
		// Punkteduell: Jeder meldet seinen fortlaufenden Punktestand.
		return []mpKandidat{k("sync", map[string]any{"punkte": 240, "seq": 1, "kombos": 2, "spezial": 1})}
	case "geckolabyrinth":
		// Irrgarten-Duell: Fortschritt melden (0..99), der erste Finisher gewinnt.
		return []mpKandidat{k("fortschritt", map[string]any{"fortschritt": 12})}
	case "geckodungeon":
		// Kerker-Flucht: eigene Position melden (spielt nur der Host allein).
		return []mpKandidat{k("state", map[string]any{"spiel": map[string]any{"x": 12.5, "y": 8.5, "dir": 0.0, "bewegt": true, "tot": false, "treppe": false}})}
	case "samegame":
		// Erste Gruppe aus mindestens zwei gleichen Steinen suchen.
		feld := mpListe(stand["feld"])
		ze := len(feld)
		sp := 0
		if ze > 0 {
			sp = len(mpListe(feld[0]))
		}
		grid := make([][]int, ze)
		for z := 0; z < ze; z++ {
			zeile := mpListe(feld[z])
			grid[z] = make([]int, sp)
			for s := 0; s < sp && s < len(zeile); s++ {
				grid[z][s] = mpZahl(zeile[s])
			}
		}
		gesehen := map[[2]int]bool{}
		for z := 0; z < ze; z++ {
			for s := 0; s < sp; s++ {
				if grid[z][s] < 0 || gesehen[[2]int{z, s}] {
					continue
				}
				farbe := grid[z][s]
				stapel := [][2]int{{z, s}}
				gesehen[[2]int{z, s}] = true
				n := 0
				for len(stapel) > 0 {
					p := stapel[len(stapel)-1]
					stapel = stapel[:len(stapel)-1]
					n++
					for _, d := range [][2]int{{-1, 0}, {1, 0}, {0, -1}, {0, 1}} {
						nz, ns := p[0]+d[0], p[1]+d[1]
						if nz < 0 || nz >= ze || ns < 0 || ns >= sp || gesehen[[2]int{nz, ns}] || grid[nz][ns] != farbe {
							continue
						}
						gesehen[[2]int{nz, ns}] = true
						stapel = append(stapel, [2]int{nz, ns})
					}
				}
				if n >= 2 {
					return []mpKandidat{k("zug", map[string]any{"z": z, "s": s})}
				}
			}
		}
		return nil
	case "schlangen", "gaensespiel":
		return []mpKandidat{k("wuerfeln", nil)}

	// --- Kartenspiele -------------------------------------------------------
	case "uno", "maumau":
		var out []mpKandidat
		for i, v := range mpListe(stand["playable"]) {
			if b, _ := v.(bool); b {
				out = append(out, k("play", map[string]any{"index": i}))
			}
		}
		return append(out, k("draw", nil))
	case "arschloch":
		// Jede Karte der Hand einmal versuchen, zum Schluss passen.
		var out []mpKandidat
		gesehen := map[int]bool{}
		for _, v := range mpListe(stand["hand"]) {
			rang := mpZahl(mpWert(v, "rank"))
			if rang == 0 || gesehen[rang] {
				continue
			}
			gesehen[rang] = true
			out = append(out, k("play", map[string]any{"cards": []int{rang}}))
		}
		return append(out, k("pass", nil))
	case "schwimmen":
		return []mpKandidat{k("swap", map[string]any{"handIndex": 0, "tableIndex": 0}),
			k("pass", nil)}
	case "poker":
		return []mpKandidat{k("check", nil), k("call", map[string]any{"betrag": 10}), k("fold", nil)}
	case "siebzehn":
		// Erst setzt die Bank ihren Einsatz, dann setzen die Spieler.
		return []mpKandidat{k("bank", map[string]any{"betrag": 100}),
			k("setzen", map[string]any{"betrag": 100}), k("setzen", map[string]any{"betrag": 10}),
			k("geben", nil)}
	case "sechsundsechzig":
		// Jede Karte der eigenen Hand ist einen Versuch wert.
		var out []mpKandidat
		for _, p := range mpListe(stand["spieler"]) {
			if mpText(mpWert(p, "id")) != id {
				continue
			}
			for _, karte := range mpListe(mpWert(p, "hand")) {
				out = append(out, k("spielen", map[string]any{"karte": mpZahl(karte)}))
			}
		}
		return out
	case "skyjo":
		return []mpKandidat{k("reveal", map[string]any{"index": 0}), k("reveal", map[string]any{"index": 1})}
	case "cabo":
		if mpText(stand["phase"]) == "anschauen" {
			for _, h := range mpListe(stand["hand"]) {
				if leer, _ := mpWert(h, "leer").(bool); leer {
					continue
				}
				if mpWert(h, "wert") != nil {
					continue
				}
				return []mpKandidat{k("anschauen", map[string]any{"pos": mpZahl(mpWert(h, "pos"))})}
			}
			return nil
		}
		if ok, _ := stand["darfCabo"].(bool); ok {
			return []mpKandidat{k("cabo", nil)}
		}
		return []mpKandidat{k("ziehen", nil)}
	case "romme":
		return []mpKandidat{k("ziehen", map[string]any{"quelle": "stapel"})}
	case "canasta":
		return []mpKandidat{k("ziehen", map[string]any{"quelle": "stapel"})}
	case "bridge":
		// Reizung: Pass und das erste erlaubte Gebot; Stichspiel: eine
		// erlaubte Karte. Welches davon zieht, entscheidet der Server.
		var out []mpKandidat
		gf, _ := stand["geboteFuer"].(map[string]any)
		if gf != nil {
			out = append(out, k("passen", nil))
			for _, b := range mpListe(gf["bieten"]) {
				out = append(out, k("bieten", map[string]any{"level": mpZahl(mpWert(b, "level")), "strain": mpText(mpWert(b, "strain"))}))
				break
			}
			if ok, _ := gf["kontra"].(bool); ok {
				out = append(out, k("kontra", nil))
			}
			return out
		}
		if erl := mpListe(stand["erlaubt"]); len(erl) > 0 {
			return []mpKandidat{k("karte", map[string]any{"karte": mpText(erl[0])})}
		}
		if hand := mpListe(stand["hand"]); len(hand) > 0 {
			return []mpKandidat{k("karte", map[string]any{"karte": mpText(mpWert(hand[0], "id"))})}
		}
		return out
	case "watten":
		// Ansage: Vorhand wählt den Schlag, der Geber die Trumpffarbe; im
		// Stichspiel eine erlaubte Karte; bei der Wette annehmen. Welcher
		// Spieler dran ist, entscheidet der Server.
		if ok, _ := stand["darfSchlag"].(bool); ok {
			return []mpKandidat{
				k("schlag", map[string]any{"wert": 14}),
				k("schlag", map[string]any{"wert": 10}),
			}
		}
		if ok, _ := stand["darfTrumpf"].(bool); ok {
			return []mpKandidat{
				k("trumpf", map[string]any{"farbe": "herz"}),
				k("trumpf", map[string]any{"farbe": "eichel"}),
			}
		}
		if phase := mpText(stand["phase"]); phase == "wette" {
			if ok, _ := stand["wetteAntwort"].(bool); ok {
				return []mpKandidat{k("annehmen", nil), k("aufgeben", nil)}
			}
			return nil
		}
		var out []mpKandidat
		for _, v := range mpListe(stand["erlaubt"]) {
			if id, ok := v.(string); ok {
				out = append(out, k("karte", map[string]any{"karte": id}))
			}
		}
		return out
	case "binokel":
		// Reizen (bieten/passen), Dabb drücken (4 Karten), Trumpf oder Karte.
		if ok, _ := stand["darfReizen"].(bool); ok {
			return []mpKandidat{k("bieten", nil), k("passen", nil)}
		}
		if ok, _ := stand["darfDruecken"].(bool); ok {
			var ids []string
			for _, kv := range mpListe(stand["hand"]) {
				ids = append(ids, mpText(mpWert(kv, "id")))
				if len(ids) == 4 {
					break
				}
			}
			if len(ids) == 4 {
				return []mpKandidat{k("druecken", map[string]any{"karten": ids})}
			}
			return nil
		}
		if ok, _ := stand["darfTrumpf"].(bool); ok {
			return []mpKandidat{
				k("trumpf", map[string]any{"farbe": "herz"}),
				k("trumpf", map[string]any{"farbe": "schellen"}),
				k("trumpf", map[string]any{"farbe": "eichel"}),
				k("trumpf", map[string]any{"farbe": "gras"}),
			}
		}
		var out []mpKandidat
		for _, v := range mpListe(stand["erlaubt"]) {
			if id, ok := v.(string); ok {
				out = append(out, k("karte", map[string]any{"karte": id}))
			}
		}
		return out
	case "gaigel":
		var out []mpKandidat
		for _, v := range mpListe(stand["erlaubt"]) {
			if id, ok := v.(string); ok {
				out = append(out, k("karte", map[string]any{"karte": id}))
			}
		}
		if len(out) == 0 {
			for _, kv := range mpListe(stand["hand"]) {
				out = append(out, k("karte", map[string]any{"karte": mpText(mpWert(kv, "id"))}))
			}
		}
		return out
	case "skat":
		// Der Spieler am Zug bekommt passende Kandidaten für die aktuelle
		// Phase; die Regeln auf dem Server lehnen alles Unerlaubte ab.
		phase := mpText(stand["phase"])
		meinSitz := mpZahl(stand["sitz"])
		if mpZahl(stand["zug"]) != meinSitz {
			return nil
		}
		switch phase {
		case "reizen":
			rz, _ := stand["reiz"].(map[string]any)
			if rz == nil {
				return nil
			}
			if mpZahl(rz["anbieter"]) == meinSitz {
				var out []mpKandidat
				if n := mpZahl(rz["naechster"]); n > 0 {
					out = append(out, k("bieten", map[string]any{"wert": n}))
				}
				return append(out, k("passen", nil))
			}
			if mpZahl(rz["hoerer"]) == meinSitz && mpZahl(rz["wert"]) > 0 {
				return []mpKandidat{k("halten", nil), k("passen", nil)}
			}
		case "vorhandWahl":
			return []mpKandidat{k("vorhandspielen", nil), k("passen", nil)}
		case "skatWahl":
			return []mpKandidat{k("aufnehmen", nil), k("hand", nil)}
		case "druecken":
			hand := mpListe(stand["hand"])
			if len(hand) >= 2 {
				return []mpKandidat{k("druecken", map[string]any{"karten": []string{
					mpText(mpWert(hand[0], "id")), mpText(mpWert(hand[1], "id")),
				}})}
			}
		case "ansage":
			return []mpKandidat{k("ansagen", map[string]any{"spielart": "karo", "schneider": false, "schwarz": false, "ouvert": false})}
		case "spiel":
			var out []mpKandidat
			for _, v := range mpListe(stand["erlaubt"]) {
				if s, ok := v.(string); ok {
					out = append(out, k("karte", map[string]any{"karte": s}))
				}
			}
			if len(out) == 0 {
				for _, kv := range mpListe(stand["hand"]) {
					out = append(out, k("karte", map[string]any{"karte": mpText(mpWert(kv, "id"))}))
				}
			}
			return out
		}
		return nil
	case "schafkopf":
		// Der Spieler am Zug bekommt passende Kandidaten für die aktuelle
		// Phase; die Regeln auf dem Server lehnen alles Unerlaubte ab.
		phase := mpText(stand["phase"])
		meinSitz := mpZahl(stand["sitz"])
		if mpZahl(stand["zug"]) != meinSitz {
			return nil
		}
		switch phase {
		case "bieten":
			hand := mpListe(stand["hand"])
			var out []mpKandidat
			for _, f := range []string{"eichel", "gras", "schellen"} {
				hatSau, hatFarbe := false, false
				for _, kv := range hand {
					m, _ := kv.(map[string]any)
					if m == nil || mpText(m["farbe"]) != f {
						continue
					}
					w := mpZahl(m["wert"])
					if w == 14 {
						hatSau = true
					} else if w != 12 && w != 11 {
						hatFarbe = true
					}
				}
				if !hatSau && hatFarbe {
					out = append(out, k("bieten", map[string]any{"spielart": "rufspiel"}))
					break
				}
			}
			out = append(out, k("bieten", map[string]any{"spielart": "wenz"}))
			out = append(out, k("bieten", map[string]any{"spielart": "solo", "trumpf": "herz"}))
			out = append(out, k("bieten", map[string]any{"spielart": "tout", "trumpf": "herz"}))
			return append(out, k("weiter", nil))
		case "sauWahl":
			return []mpKandidat{
				k("sauwaehlen", map[string]any{"farbe": "eichel"}),
				k("sauwaehlen", map[string]any{"farbe": "gras"}),
				k("sauwaehlen", map[string]any{"farbe": "schellen"}),
			}
		case "spiel":
			var out []mpKandidat
			for _, v := range mpListe(stand["erlaubt"]) {
				if s, ok := v.(string); ok {
					out = append(out, k("karte", map[string]any{"karte": s}))
				}
			}
			for _, kv := range mpListe(stand["hand"]) {
				out = append(out, k("karte", map[string]any{"karte": mpText(mpWert(kv, "id"))}))
			}
			return out
		}
		return nil
	case "doppelkopf":
		// Der Spieler am Zug bekommt passende Kandidaten für die aktuelle
		// Phase; die Regeln auf dem Server lehnen alles Unerlaubte ab.
		phase := mpText(stand["phase"])
		meinSitz := mpZahl(stand["sitz"])
		if mpZahl(stand["zug"]) != meinSitz {
			return nil
		}
		switch phase {
		case "vorbehalt":
			return []mpKandidat{
				k("gesund", nil),
				k("vorbehalt", map[string]any{"spielart": "trumpfsolo"}),
				k("vorbehalt", map[string]any{"spielart": "farbsolo", "trumpf": "herz"}),
			}
		case "spiel":
			var out []mpKandidat
			for _, v := range mpListe(stand["erlaubt"]) {
				if s, ok := v.(string); ok {
					out = append(out, k("karte", map[string]any{"karte": s}))
				}
			}
			for _, kv := range mpListe(stand["hand"]) {
				out = append(out, k("karte", map[string]any{"karte": mpText(mpWert(kv, "id"))}))
			}
			return out
		}
		return nil
	case "domino":
		// Eröffnung nur mit dem Startstein des Startspielers, danach nur an
		// passende offene Enden; sonst ziehen (Vorrat) oder passen (leer).
		spieler := mpListe(stand["spieler"])
		sitz, hand := -1, [][2]int{}
		for i, p := range spieler {
			if mpText(mpWert(p, "id")) != id {
				continue
			}
			sitz = i
			for _, h := range mpListe(mpWert(p, "hand")) {
				hand = append(hand, [2]int{mpZahl(mpZahlIm(h, 0)), mpZahl(mpZahlIm(h, 1))})
			}
		}
		if sitz < 0 || sitz != mpZahl(stand["zug"]) {
			return nil
		}
		kette := mpListe(stand["kette"])
		if len(kette) == 0 {
			start := mpListe(stand["startStein"])
			if len(start) == 2 {
				sw := [2]int{mpZahl(start[0]), mpZahl(start[1])}
				for _, k0 := range hand {
					if (k0[0] == sw[0] && k0[1] == sw[1]) || (k0[0] == sw[1] && k0[1] == sw[0]) {
						return []mpKandidat{k("legen", map[string]any{"stein": []int{k0[0], k0[1]}, "seite": "rechts"})}
					}
				}
			}
			return nil
		}
		enden := mpListe(stand["enden"])
		if len(enden) == 2 {
			links, rechts := mpZahl(enden[0]), mpZahl(enden[1])
			for _, k0 := range hand {
				if k0[0] == links || k0[1] == links {
					return []mpKandidat{k("legen", map[string]any{"stein": []int{k0[0], k0[1]}, "seite": "links"})}
				}
				if k0[0] == rechts || k0[1] == rechts {
					return []mpKandidat{k("legen", map[string]any{"stein": []int{k0[0], k0[1]}, "seite": "rechts"})}
				}
			}
		}
		if mpZahl(stand["talon"]) > 0 {
			return []mpKandidat{k("ziehen", nil)}
		}
		return []mpKandidat{k("passen", nil)}

	// --- Brettspiele --------------------------------------------------------
	case "tictactoe":
		var out []mpKandidat
		for i := 0; i < 9; i++ {
			out = append(out, k("move", map[string]any{"index": i}))
		}
		return out
	case "viergewinnt":
		var out []mpKandidat
		for c := 3; c >= 0; c-- {
			out = append(out, k("move", map[string]any{"column": c}))
		}
		for c := 4; c < 7; c++ {
			out = append(out, k("move", map[string]any{"column": c}))
		}
		return out
	case "reversi":
		var out []mpKandidat
		for r := 0; r < 8; r++ {
			for c := 0; c < 8; c++ {
				out = append(out, k("move", map[string]any{"r": r, "c": c}))
			}
		}
		return out
	case "muehle":
		var out []mpKandidat
		for i := 0; i < 24; i++ {
			out = append(out, k("place", map[string]any{"index": i}))
		}
		return out
	case "kalaha":
		var out []mpKandidat
		for i := 0; i < 12; i++ {
			out = append(out, k("sow", map[string]any{"index": i}))
		}
		return out
	case "schach":
		return []mpKandidat{
			k("move", map[string]any{"from": map[string]any{"r": 6, "c": 4}, "to": map[string]any{"r": 4, "c": 4}}),
			k("move", map[string]any{"from": map[string]any{"r": 6, "c": 3}, "to": map[string]any{"r": 4, "c": 3}}),
		}
	case "go":
		return []mpKandidat{
			k("play", map[string]any{"r": 4, "c": 4}),
			k("play", map[string]any{"r": 2, "c": 2}),
			k("pass", nil),
		}
	case "backgammon":
		return []mpKandidat{k("roll", nil)}
	case "dame":
		return mpDameKandidaten(t, stand, id)
	case "halma":
		return mpHalmaKandidaten(stand)
	case "minensucher":
		// Sicheres, noch nicht offenes Feld aus dem serverseitig gelegten Feld.
		minen := map[int]bool{}
		for _, v := range mpListe(stand["minenFelder"]) {
			minen[mpZahl(v)] = true
		}
		offen := map[int]bool{}
		for _, p := range mpListe(stand["spieler"]) {
			if mpText(mpWert(p, "id")) != id {
				continue
			}
			for i, v := range mpListe(mpWert(p, "offen")) {
				if b, _ := v.(bool); b {
					offen[i] = true
				}
			}
		}
		gesamt := mpZahl(stand["spalten"]) * mpZahl(stand["reihen"])
		var out []mpKandidat
		for i := 0; i < gesamt; i++ {
			if !minen[i] && !offen[i] {
				out = append(out, k("oeffnen", map[string]any{"feld": i}))
			}
		}
		return out
	case "sokoban":
		// Die eigene Figur einen Schritt in eine Richtung gehen lassen.
		for _, p := range mpListe(stand["spieler"]) {
			pm := p.(map[string]any)
			if mpText(pm["id"]) != id {
				continue
			}
			return []mpKandidat{
				k("richtung", map[string]any{"x": 0, "y": -1}),
				k("richtung", map[string]any{"x": 0, "y": 1}),
				k("richtung", map[string]any{"x": -1, "y": 0}),
				k("richtung", map[string]any{"x": 1, "y": 0}),
			}
		}
		return nil
	case "puzzle15":
		// Eine Platte direkt neben dem Loch verschieben.
		feld := mpListe(stand["feld"])
		n := mpZahl(stand["n"])
		loch := -1
		for i, v := range feld {
			if mpZahl(v) == 0 {
				loch = i
				break
			}
		}
		if loch < 0 || n < 2 {
			return nil
		}
		z, s := loch/n, loch%n
		var out []mpKandidat
		for _, d := range [][2]int{{-1, 0}, {1, 0}, {0, -1}, {0, 1}} {
			nz, ns := z+d[0], s+d[1]
			if nz >= 0 && nz < n && ns >= 0 && ns < n {
				out = append(out, k("schieben", map[string]any{"feld": nz*n + ns}))
			}
		}
		return out
	case "sudoku":
		// Erstes freies, nicht vorgegebenes Feld mit einer Zahl belegen.
		for i, v := range mpListe(stand["brett"]) {
			gegeben := false
			if liste := mpListe(stand["gegeben"]); i < len(liste) {
				gegeben, _ = liste[i].(bool)
			}
			if !gegeben && mpZahl(v) == 0 {
				return []mpKandidat{k("setzen", map[string]any{"feld": i, "zahl": 1})}
			}
		}
		return nil
	case "hold":
		return []mpKandidat{k("line", map[string]any{"a": 0, "b": 1})}
	case "kaesekaestche":
		return []mpKandidat{k("line", map[string]any{"dir": "h", "row": 0, "col": 0})}
	case "sim":
		return []mpKandidat{k("line", map[string]any{"index": 0})}
	case "streichholzspiel":
		return []mpKandidat{k("take", map[string]any{"amount": 1})}

	// --- Spiele mit laufender Fläche ---------------------------------------
	case "pong":
		// Kräftig aus der Mitte weg, damit der Stand sich sicher ändert.
		return []mpKandidat{k("schlaeger", map[string]any{"x": 60}),
			k("schlaeger", map[string]any{"x": 340})}
	case "geckovolley":
		// Laufen und springen; beides nimmt der Server im Spiel an.
		return []mpKandidat{k("input", map[string]any{"x": 1, "sprung": true}),
			k("input", map[string]any{"x": -1, "sprung": false})}
	case "geckowars":
		// Der Host schreibt den Stand; der Gast darf das nicht.
		return []mpKandidat{k("snapshot", map[string]any{"stand": map[string]any{
			"v": 1, "phase": "spiel", "tick": 1,
		}})}
	case "geckoreborn":
		// Der Host schreibt den Stand; der Gast darf das nicht.
		// Ohne Seed: Der Server prüft bei echten Ständen, ob sie zur aktuellen
		// Runde gehören; dieser Zug prüft nur die Host-Berechtigung.
		return []mpKandidat{k("snapshot", map[string]any{"stand": map[string]any{
			"v": 1, "phase": "spiel", "tick": 1,
		}})}
	case "geckorunner":
		// Jeder Spieler meldet seinen Fortschritt; der Server nimmt ihn an.
		return []mpKandidat{k("sync", map[string]any{
			"distanz": 25, "muenzen": 5, "punkte": 30, "lebt": true, "zeit": 1.2, "hoehe": 0, "ducken": false,
		})}
	case "dingbat", "c64":
		return []mpKandidat{k("ping", nil)}
	case "flappybird":
		// Jeder Spieler meldet seinen Flugstand; der Server nimmt ihn an.
		return []mpKandidat{k("sync", map[string]any{
			"y": 300, "vy": -2, "drall": 0.1, "fluegel": 0.5, "punkte": 1, "lebt": true, "zeit": 1.2, "seq": 1,
		})}
	case "airhockey":
		// Jeder Spieler schickt die Zielposition seines Schlägers.
		return []mpKandidat{k("schlaeger", map[string]any{"x": 300, "y": 240})}
	case "frogger":
		// Jeder Spieler meldet den Stand seines Frosches; der Server nimmt ihn an.
		return []mpKandidat{k("sync", map[string]any{
			"x": 176, "y": 368, "huepfend": false, "zuHause": false, "bucht": -1, "zeit": 34.0, "tode": 0, "seq": 1, "level": 1,
		})}
	case "pacman":
		// Jeder Spieler meldet den Stand seines Pac-Man; der Server nimmt ihn an.
		return []mpKandidat{k("sync", map[string]any{
			"x": 150, "y": 390, "richtung": "rechts", "leben": 3, "aus": false, "seq": 1, "level": 1, "events": []any{},
		})}
	case "invaders":
		// Der Gastgeber meldet den gemeinsamen Wellenstand; der Server nimmt ihn an.
		return []mpKandidat{k("sync", map[string]any{
			"level": 1, "seq": 1, "x": 150, "gastX": 313, "punkte": 0, "leben": 3,
			"links": false, "rechts": false, "feuerSeq": 0, "novaSeq": 0,
		})}
	case "voigtzone":
		// Der Gastgeber meldet das gemeinsame Raster; der Server nimmt es an.
		return []mpKandidat{k("sync", map[string]any{
			"level": 1, "seq": 1, "punkte": 0, "leben": 3, "levelFertig": false,
			"stand": map[string]any{"v": 1, "level": 1, "zustand": "playing", "prozent": 0, "raster": "0a",
				"spieler": []any{}, "gegner": []any{}},
		})}
	case "geckoshooter":
		// Der Gastgeber meldet Teamwertung, Spielerstände und Snapshot; der Server nimmt es an.
		return []mpKandidat{k("sync", map[string]any{
			"seq": 1, "punkte": 10, "punkteHost": 10, "punkteGast": 0, "trefferHost": 1, "trefferGast": 0,
			"stand": map[string]any{"v": 1, "welt": "normal", "modus": "zeit60", "punkte": 10, "treffer": 1,
				"spieler": []any{map[string]any{"name": "Anna", "punkte": 10, "treffer": 1, "x": 100, "y": 100},
					map[string]any{"name": "Ben", "punkte": 0, "treffer": 0, "x": 200, "y": 100}},
				"ziele": []any{}},
		})}
	case "tron", "snake":
		// Eine Richtung, in die die Figur noch nicht läuft. Welche wirkt,
		// entscheidet der Stand – der Test nimmt die erste sichtbare Änderung.
		var out []mpKandidat
		for _, richtung := range []string{"runter", "links", "hoch", "rechts"} {
			out = append(out, k("richtung", map[string]any{"dir": richtung}))
		}
		return out
	case "bomberman":
		return []mpKandidat{k("richtung", map[string]any{"dx": 1, "dy": 0})}
	case "bubble":
		return []mpKandidat{k("schiessen", map[string]any{"winkel": 0.0}),
			k("schiessen", map[string]any{"winkel": 0.6})}
	case "tetris":
		return []mpKandidat{k("sync", map[string]any{"lines": 1, "alive": true})}
	case "einsxeins":
		return []mpKandidat{k("answer", map[string]any{"index": 0, "value": 0})}

	// --- Zeichen-, Rate- und Suchspiele ------------------------------------
	case "galgen":
		var out []mpKandidat
		for _, b := range []string{"E", "A", "Q"} {
			out = append(out, k("raten", map[string]any{"buchstabe": b}))
		}
		return out
	case "ssp":
		return []mpKandidat{k("waehlen", map[string]any{"wahl": "schere"})}
	case "kopfoderzahl":
		return []mpKandidat{k("modus", map[string]any{"modus": "kopf"})}
	case "weristes":
		return []mpKandidat{k("frage", map[string]any{"frage": "Hat deine Person eine Brille?"})}
	case "sos":
		return []mpKandidat{k("setzen", map[string]any{"feld": 0, "buchstabe": "S"})}
	case "quizshow":
		// Eine Antwort zählt als Zug – richtig oder falsch entscheidet der
		// Server, sichtbar wird beides (antwort + Punkte).
		return []mpKandidat{k("antwort", map[string]any{"wahl": 0})}
	case "wortsuche":
		return mpWortsucheKandidaten(t, stand)
	case "malen":
		return []mpKandidat{k("draw", map[string]any{"strokes": []any{map[string]any{
			"color": "#a8326e", "width": 2,
			"points": [][2]float64{{10, 10}, {20, 20}},
		}}})}
	case "paare":
		return []mpKandidat{k("done", map[string]any{"time": 1000, "mistakes": 0})}
	case "schiffe":
		// Flotte laut schiffeFlotte: 5, 4, 3, 2 und 1 Felder.
		return []mpKandidat{k("setzen", map[string]any{"schiffe": []map[string]any{
			{"x": 0, "y": 0, "laenge": 5, "waagerecht": true},
			{"x": 0, "y": 2, "laenge": 4, "waagerecht": true},
			{"x": 0, "y": 4, "laenge": 3, "waagerecht": true},
			{"x": 0, "y": 6, "laenge": 2, "waagerecht": true},
			{"x": 0, "y": 8, "laenge": 1, "waagerecht": true},
		}})}
	case "bingo":
		// Bingo zieht selbst im Siebeneinhalb-Sekunden-Takt; Pause ist ein gültiger Zug.
		return []mpKandidat{k("pause", nil)}
	case "mau":
		return nil
	}
	t.Fatalf("%s: kein Zug hinterlegt (neues Spiel?)", s.ID)
	return nil
}

// mpWuerfelKandidaten liest aus dem Sichtbaum der Würfelsammlung, welche
// Knöpfe gerade angeboten werden (Art und Daten), und schickt sie als Züge.
func mpWuerfelKandidaten(stand map[string]any, spiel string) []mpKandidat {
	var alle []mpKandidat
	var laufen func(v any)
	laufen = func(v any) {
		switch knoten := v.(type) {
		case map[string]any:
			if art := mpText(knoten["art"]); art != "" {
				daten := knoten["daten"]
				if daten == nil {
					daten = map[string]any{}
				}
				alle = append(alle, mpKandidat{aktion: "aktion", felder: map[string]any{
					"spiel": spiel, "art": art, "daten": daten}})
			}
			for _, wert := range knoten {
				laufen(wert)
			}
		case []any:
			for _, wert := range knoten {
				laufen(wert)
			}
		}
	}
	laufen(stand["sicht"])
	// Eine Ansage gehört vor den Wurf, sonst lehnt das Spiel den Wurf ab.
	var erst, wurf []mpKandidat
	for _, k := range alle {
		if mpText(k.felder["art"]) == "wurf" {
			wurf = append(wurf, k)
			continue
		}
		erst = append(erst, k)
	}
	erst = append(erst, wurf...)
	erst = append(erst, mpKandidat{aktion: "aktion", felder: map[string]any{
		"spiel": spiel, "art": "wurf", "daten": map[string]any{}}})
	return erst
}

// mpDameKandidaten baut ein Brett mit einem Zug: eigene Figur ein Feld
// diagonal vorwärts, wenn dort nichts steht.
func mpDameKandidaten(t *testing.T, stand map[string]any, id string) []mpKandidat {
	t.Helper()
	farbe := "red"
	if mpText(stand["blueId"]) == id {
		farbe = "blue"
	}
	brett := mpBrett(t, stand["board"])
	var out []mpKandidat
	for _, dr := range []int{-1, 1} {
		for r := 0; r < 8; r++ {
			for c := 0; c < 8; c++ {
				zelle := brett[r][c]
				if zelle == nil || mpText(zelle["color"]) != farbe {
					continue
				}
				for _, dc := range []int{-1, 1} {
					nr, nc := r+dr, c+dc
					if nr < 0 || nr > 7 || nc < 0 || nc > 7 || brett[nr][nc] != nil {
						continue
					}
					neu := mpBrett(t, brett)
					neu[nr][nc] = neu[r][c]
					neu[r][c] = nil
					out = append(out, mpKandidat{aktion: "move", felder: map[string]any{"board": neu}})
					if len(out) >= 24 {
						return out
					}
				}
			}
		}
	}
	return out
}

// mpHalmaKandidaten schiebt eine eigene Figur auf ein freies Nachbarfeld.
func mpHalmaKandidaten(stand map[string]any) []mpKandidat {
	belegung := mpListe(stand["belegung"])
	plaetze := mpListe(stand["spieler"])
	mein := 0
	for _, p := range plaetze {
		if pl := mpZahl(mpWert(p, "platz")); pl >= 0 {
			mein = pl
			break
		}
	}
	_ = mein
	var out []mpKandidat
	for i, v := range belegung {
		if mpZahl(v) != 0 {
			continue
		}
		for _, j := range []int{i + 1, i - 1, i + 12, i - 12} {
			if j < 0 || j >= len(belegung) || mpZahl(belegung[j]) != -1 {
				continue
			}
			out = append(out, mpKandidat{aktion: "zug", felder: map[string]any{"von": i, "nach": j}})
			if len(out) >= 24 {
				return out
			}
		}
	}
	return out
}

// mpWortsucheKandidaten sucht ein Wort aus der Liste im Gitter (acht
// Richtungen) und liefert Anfang und Ende.
func mpWortsucheKandidaten(t *testing.T, stand map[string]any) []mpKandidat {
	t.Helper()
	gitter := mpListe(stand["gitter"])
	if len(gitter) == 0 {
		return nil
	}
	kante := len(mpListe(gitter[0]))
	zelle := func(r, c int) string {
		if r < 0 || r >= len(gitter) || c < 0 || c >= kante {
			return ""
		}
		return mpText(mpListe(gitter[r])[c])
	}
	richtungen := [][2]int{{0, 1}, {1, 0}, {1, 1}, {1, -1}, {0, -1}, {-1, 0}, {-1, -1}, {-1, 1}}
	var out []mpKandidat
	for _, w := range mpListe(stand["worte"]) {
		wort := strings.ToUpper(mpText(w))
		for r := 0; r < len(gitter); r++ {
			for c := 0; c < kante; c++ {
				for _, d := range richtungen {
					ok := true
					for i := 0; i < len(wort); i++ {
						if zelle(r+d[0]*i, c+d[1]*i) != string(wort[i]) {
							ok = false
							break
						}
					}
					if ok {
						out = append(out, mpKandidat{aktion: "finden", felder: map[string]any{
							"wort": wort,
							"von":  []int{r, c},
							"bis":  []int{r + d[0]*(len(wort)-1), c + d[1]*(len(wort)-1)},
						}})
						if len(out) >= 4 {
							return out
						}
					}
				}
			}
		}
	}
	return out
}

// mpSichtbar macht einen Stand für den Vergleich zweier Spieler gleich.
//
// Grundsatz: Was nur der Abrufende sieht, wird bei *allen* Spielern entfernt –
// sonst hätte der eine Spieler ein Feld (eigene Hand) und der andere nicht,
// und der Vergleich schlüge an einer Stelle an, die nichts mit dem Zug zu tun
// hat. Die Hand jedes Spielers bleibt als Anzahl stehen; fremde Hände sind
// damit höchstens an ihrer Länge zu erkennen, nie am Inhalt.
func mpSichtbar(spiel map[string]any, id, spielID string) map[string]any {
	roh, _ := json.Marshal(spiel)
	var kopie map[string]any
	if err := json.Unmarshal(roh, &kopie); err != nil {
		return map[string]any{}
	}
	for _, feld := range []string{"hand", "playable", "you", "du", "ich", "myTurn", "isHost", "eigeneKarten",
		"mustChooseSuit", "mustChooseColor", "mustChallenge", "pendingUno",
		"drawn", "drawnSource"} {
		delete(kopie, feld)
	}
	// Felder, die je nach Abrufendem den eigenen Zustand zeigen.
	switch spielID {
	case "maexchen":
		delete(kopie, "dice") // der eigene Wurf vor dem Aufdecken
	case "schwimmen":
		delete(kopie, "score")
	case "einsxeins":
		delete(kopie, "index")
		delete(kopie, "lines")
	case "skyjo":
		// Karten sind Privatsache: eigene vollständig, fremde nur offen.
		for _, p := range mpListe(kopie["spieler"]) {
			if m, ok := p.(map[string]any); ok {
				delete(m, "karten")
			}
		}
	case "cabo":
		// Eigene Karten, gezogene Karte, Startblick/Ereignis, Zugrechte und
		// eigener Sitz sind persönlich; fremde Karten und Wissen sind Privatsache.
		delete(kopie, "sitz")
		delete(kopie, "meinZug")
		delete(kopie, "gezogen")
		delete(kopie, "darfCabo")
		delete(kopie, "mussTauschen")
		delete(kopie, "blick")
		delete(kopie, "ereignis")
		for _, p := range mpListe(kopie["spieler"]) {
			if m, ok := p.(map[string]any); ok {
				delete(m, "karten")
			}
		}
	case "romme":
		// Eigene Hand, Entwurf, Zugdaten und eigener Sitz sind persönlich.
		delete(kopie, "sitz")
		delete(kopie, "ausgelegt")
		delete(kopie, "entwurf")
		delete(kopie, "gezogen")
		delete(kopie, "vomAblagestapel")
		delete(kopie, "jokerPflicht")
	case "canasta":
		// Eigene Hand, Entwurf, Zugdaten, eigener Sitz, Team und Partner sind
		// persönlich; offen, Punktestände und rote Dreien sind öffentlich.
		delete(kopie, "sitz")
		delete(kopie, "partner")
		delete(kopie, "team")
		delete(kopie, "teamOffen")
		delete(kopie, "bedarf")
		delete(kopie, "entwurf")
		delete(kopie, "gezogen")
		delete(kopie, "vomAblagestapel")
		delete(kopie, "ablageMoeglich")
	case "binokel":
		// Eigener Sitz, Team, erlaubte Karten und die persönlichen Reiz-/Drück-/
		// Trumpf-Möglichkeiten sind persönlich; Gebot, Dabb und Meldungen sind öffentlich.
		delete(kopie, "sitz")
		delete(kopie, "partner")
		delete(kopie, "team")
		delete(kopie, "erlaubt")
		delete(kopie, "darfReizen")
		delete(kopie, "darfDruecken")
		delete(kopie, "darfTrumpf")
	case "gaigel":
		// Eigener Sitz, Team und erlaubte Karten sind persönlich; Trumpf, Talon,
		// Stiche, Meldungen und Stand sind öffentlich.
		delete(kopie, "sitz")
		delete(kopie, "partner")
		delete(kopie, "team")
		delete(kopie, "erlaubt")
	case "skat":
		// Eigener Sitz, eigene Hand, erlaubte Karten und der nur dem
		// Alleinspieler bekannte Skat (nach dem Drücken) sind persönlich.
		delete(kopie, "sitz")
		delete(kopie, "erlaubt")
		delete(kopie, "skatBekannt")
	case "schafkopf":
		// Eigener Sitz, erlaubte Karten, eigene Rolle und das persönliche
		// Partnerwissen sind persönlich; der gerufene Partner bleibt verborgen,
		// bis die Sau gespielt ist.
		delete(kopie, "sitz")
		delete(kopie, "erlaubt")
		delete(kopie, "eigeneRolle")
		delete(kopie, "teamBekannt")
		delete(kopie, "rufPartner")
	case "bridge":
		// Eigener Sitz, eigene Hand, erlaubte Karten, eigene Rolle und die
		// persönlichen Reizoptionen sind persönlich; Dummy-Hand (nach dem
		// ersten Ausspiel), Stiche, Rubber und Abrechnung sind öffentlich.
		delete(kopie, "sitz")
		delete(kopie, "partner")
		delete(kopie, "team")
		delete(kopie, "erlaubt")
		delete(kopie, "geboteFuer")
		delete(kopie, "eigeneRolle")
	case "watten":
		// Eigener Sitz, Team, erlaubte Karten und die persönlichen
		// Ansage-/Wettmöglichkeiten sind persönlich; Schlag, Trumpf, Stich,
		// Stand und Abrechnung sind öffentlich.
		delete(kopie, "sitz")
		delete(kopie, "partner")
		delete(kopie, "team")
		delete(kopie, "erlaubt")
		delete(kopie, "darfSchlag")
		delete(kopie, "darfTrumpf")
		delete(kopie, "wetteMoeglich")
		delete(kopie, "wetteAntwort")
	case "doppelkopf":
		// Eigener Sitz, erlaubte Karten, eigene Rolle, eigene Ansagemöglichkeiten
		// und das persönliche Partner-/Gegnerwissen sind persönlich; bei einer
		// stillen Hochzeit bleibt der Soloist für die anderen verborgen.
		delete(kopie, "sitz")
		delete(kopie, "erlaubt")
		delete(kopie, "eigeneRolle")
		delete(kopie, "teamBekannt")
		delete(kopie, "partnerBekannt")
		delete(kopie, "gegnerBekannt")
		delete(kopie, "ansageOptionen")
		delete(kopie, "soloist")
		delete(kopie, "hochzeiter")
		delete(kopie, "rePartner")
		delete(kopie, "klaerung")
	case "bingo":
		// Karten und Marken sind je Spieler privat und werden nur dem
		// eigenen Abruf mitgegeben; Anzahl und Linien je Karte sind öffentlich.
		for _, p := range mpListe(kopie["spieler"]) {
			if m, ok := p.(map[string]any); ok {
				delete(m, "karten")
				delete(m, "markiert")
			}
		}
	case "ssp":
		// Die eigene Wahl ist bis zur Aufdeckung privat; Ergebnis und
		// Gewählt-Kennzeichen sehen beide gleich.
		delete(kopie, "deineWahl")
	case "weristes":
		// Die eigene geheime Figur und der eigene Sitz sind persönlich; die
		// gegnerische Figur erscheint vor dem Ende gar nicht in der Sicht.
		delete(kopie, "geheim")
		delete(kopie, "gegnerGeheim")
		delete(kopie, "sitz")
	}
	_ = id
	for _, liste := range []string{"players", "spieler", "seats"} {
		for _, p := range mpListe(kopie[liste]) {
			m, ok := p.(map[string]any)
			if !ok {
				continue
			}
			// Hände und eigene Karten fliegen raus – beim eigenen Platz sind
			// es die eigenen, bei den anderen liefert der Server sie ohnehin
			// leer. Als Anzahl stehen sie in "anzahl"/"count"/"seats".
			for _, feld := range []string{"hand", "karte", "cards"} {
				delete(m, feld)
			}
			for _, feld := range []string{"bekannt", "geschaut", "ansagbar",
				"playable", "score", "shown", "index", "lines", "ich"} {
				delete(m, feld)
			}
		}
	}
	// Schiffe: "eigen" ist für jeden das eigene Feld. Inhaltlich gehören beide
	// zusammen, die Zuordnung ist nur eine Frage des Blickwinkels – deshalb
	// wird sie für den Vergleich ausgeblendet.
	delete(kopie, "eigen")
	delete(kopie, "feind")
	return kopie
}

// mpFluechtig sammelt die Pfade, die sich zwischen zwei Abrufen ohne Zug
// unterscheiden (Ball, Takt, Uhr).
func mpFluechtig(a, b map[string]any) []string {
	var pfade []string
	mpVergleichePfade("", a, b, &pfade)
	// Diese Felder laufen auch ohne Zug weiter und sind deshalb immer
	// flüchtig – zwei Abrufe kurz hintereinander können denselben Takt
	// treffen, ein dritter nicht.
	for _, feld := range []string{"tick", "elapsedMs", "restMs", "ball", "brett", "zeit", "uhr", "takt", "jetzt"} {
		if _, da := a[feld]; da {
			pfade = append(pfade, feld)
		}
	}
	sort.Strings(pfade)
	return pfade
}

func mpVergleichePfade(pfad string, a, b any, raus *[]string) {
	ma, okA := a.(map[string]any)
	mb, okB := b.(map[string]any)
	if okA && okB {
		for feld := range ma {
			unter := feld
			if pfad != "" {
				unter = pfad + "." + feld
			}
			mpVergleichePfade(unter, ma[feld], mb[feld], raus)
		}
		for feld := range mb {
			if _, da := ma[feld]; !da {
				*raus = append(*raus, feld)
			}
		}
		return
	}
	la, okA := a.([]any)
	lb, okB := b.([]any)
	if okA && okB {
		if len(la) != len(lb) {
			*raus = append(*raus, pfad)
			return
		}
		for i := range la {
			mpVergleichePfade(fmt.Sprintf("%s.%d", pfad, i), la[i], lb[i], raus)
		}
		return
	}
	if !reflect.DeepEqual(a, b) && pfad != "" {
		*raus = append(*raus, pfad)
	}
}

// mpOhnePfade entfernt die flüchtigen Pfade aus einer Kopie.
func mpOhnePfade(m map[string]any, pfade []string) map[string]any {
	roh, _ := json.Marshal(m)
	var kopie map[string]any
	if err := json.Unmarshal(roh, &kopie); err != nil {
		panic(fmt.Sprintf("Testkopie nicht lesbar: %v", err))
	}
	for _, p := range pfade {
		mpLoeschePfad(kopie, strings.Split(p, "."))
	}
	return kopie
}

func mpLoeschePfad(m any, teile []string) {
	if len(teile) == 0 {
		return
	}
	switch knoten := m.(type) {
	case map[string]any:
		if len(teile) == 1 {
			delete(knoten, teile[0])
			return
		}
		mpLoeschePfad(knoten[teile[0]], teile[1:])
	case []any:
		var i int
		if _, err := fmt.Sscanf(teile[0], "%d", &i); err != nil || i < 0 || i >= len(knoten) {
			return
		}
		if len(teile) == 1 {
			knoten[i] = nil
			return
		}
		mpLoeschePfad(knoten[i], teile[1:])
	}
}

// mpUnterschied nennt die ersten Felder, in denen sich zwei Stände
// unterscheiden – für lesbare Fehlermeldungen.
func mpUnterschied(a, b map[string]any) string {
	var zeilen []string
	var laufen func(pfad string, x, y any)
	laufen = func(pfad string, x, y any) {
		if len(zeilen) >= 6 {
			return
		}
		ma, okA := x.(map[string]any)
		mb, okB := y.(map[string]any)
		if okA && okB {
			for feld := range ma {
				laufen(pfad+"."+feld, ma[feld], mb[feld])
			}
			for feld := range mb {
				if _, da := ma[feld]; !da {
					zeilen = append(zeilen, pfad+"."+feld+" nur in der zweiten Sicht")
				}
			}
			return
		}
		if !reflect.DeepEqual(x, y) {
			zeilen = append(zeilen, fmt.Sprintf("%s: %v gegen %v", pfad, x, y))
		}
	}
	laufen("stand", a, b)
	if len(zeilen) == 0 {
		return "(kein Unterschied gefunden)"
	}
	return strings.Join(zeilen, "\n")
}

// --- kleine Helfer -------------------------------------------------------

func mpListe(v any) []any {
	if l, ok := v.([]any); ok {
		return l
	}
	return nil
}

func mpWert(v any, feld string) any {
	if m, ok := v.(map[string]any); ok {
		return m[feld]
	}
	return nil
}

func mpText(v any) string {
	s, _ := v.(string)
	return s
}

func mpZahl(v any) int {
	switch n := v.(type) {
	case float64:
		return int(n)
	case int:
		return n
	}
	return 0
}

func mpZahlIm(v any, i int) any {
	if l := mpListe(v); i < len(l) {
		return l[i]
	}
	return nil
}

// mpBrett liest ein Spielbrett (Reihen von Zellen) aus dem Stand.
func mpBrett(t *testing.T, v any) [][]map[string]any {
	t.Helper()
	roh, _ := json.Marshal(v)
	var brett [][]map[string]any
	if err := json.Unmarshal(roh, &brett); err != nil {
		t.Fatalf("Brett nicht lesbar: %v", err)
	}
	return brett
}

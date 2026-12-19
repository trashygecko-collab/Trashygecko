package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func chModiSpiel(art string, namen ...string) *ChicagoGame {
	g := &ChicagoGame{ID: "M-" + art, HostID: "p0", Status: "invited", Phase: 1, Runde: 1, Art: art}
	for i, n := range namen {
		g.Players = append(g.Players, chNewPlayer("p"+string(rune('0'+i)), n, i))
	}
	g.FilzeMax = chFilzeMax(art, len(g.Players))
	if art == chArtJackpot {
		g.EinsatzCent = chEinsatzCent
		g.JackpotCent = chEinsatzCent * len(g.Players)
	}
	return g
}

func chModiStart(t *testing.T, g *ChicagoGame) {
	t.Helper()
	room := &Room{Code: "M", Created: time.Now(), Chicago: g}
	g.HostID = g.Players[0].ID
	if status, meldung := chicagoAktion(room, g.Players[0].ID, "start", nil, nil); meldung != "" {
		t.Fatalf("Start %s: %d %s", g.Art, status, meldung)
	}
}

func chModiRunde(g *ChicagoGame, bestWert int) {
	chRundeStarten(g, g.Current)
	for i := range g.Players {
		if g.Players[i].Raus {
			continue
		}
		g.Players[i].Fertig = true
		g.Players[i].Wert = 10 + i
	}
	// Bestwert beim gewünschten Spieler setzen.
	if bestWert >= 0 && bestWert < len(g.Players) {
		g.Players[bestWert].Wert = 200 + bestWert
		g.HochID = g.Players[bestWert].ID
		g.HochName = g.Players[bestWert].Name
		g.Hoch = g.Players[bestWert].Wert
	}
	chAuswerten(g)
}

func TestChicagoArtenNormalisieren(t *testing.T) {
	faelle := map[string]string{
		"":          chArtKlassisch,
		"klassisch": chArtKlassisch,
		"jackpot":   chArtJackpot,
		" Jackpot ": chArtJackpot,
		"KNEIPE":    chArtKneipe,
		"unbekannt": chArtKlassisch,
	}
	for ein, want := range faelle {
		if got := chArtNormalisieren(ein); got != want {
			t.Errorf("Art %q = %q, erwartet %q", ein, got, want)
		}
	}
}

func TestChicagoArtenStandardUnveraendert(t *testing.T) {
	for _, art := range []string{"", chArtKlassisch} {
		g := chModiSpiel(art, "Anna", "Ben")
		chModiStart(t, g)
		if g.Art != chArtKlassisch || g.Phase != 1 || g.Filze != 0 || g.FilzeMax != 3 {
			t.Fatalf("Standard %q: Art %q Phase %d Filze %d/%d", art, g.Art, g.Phase, g.Filze, g.FilzeMax)
		}
		for _, p := range g.Players {
			if p.Deckel != 0 {
				t.Fatalf("Standard: Spieler %s hat unerwartet Deckel: %+v", p.Name, p)
			}
		}
		if g.JackpotCent != 0 || len(g.Gewinner) != 0 {
			t.Fatalf("Standard darf keinen Jackpot haben: %+v", g)
		}
	}
}

func TestChicagoKneipeAufbauUndAbgabe(t *testing.T) {
	g := chModiSpiel(chArtKneipe, "Anna", "Ben", "Carl")
	chModiStart(t, g)
	if g.Phase != 1 || g.Runde != 1 || g.Status != "active" {
		t.Fatalf("Start: %+v", g)
	}
	if g.Filze != 15 || g.FilzeMax != 15 {
		t.Fatalf("Kneipe: %d/%d Deckel erwartet 15/15", g.Filze, g.FilzeMax)
	}
	for _, p := range g.Players {
		if p.Deckel != 5 {
			t.Fatalf("%s startet mit %d Deckeln statt 5", p.Name, p.Deckel)
		}
	}
	// Beste Runde: Ben gibt einen eigenen Deckel ab.
	chModiRunde(g, 1)
	if g.Status != "runde" || g.Filze != 14 || g.Players[1].Deckel != 4 || g.Players[0].Deckel != 5 || g.Players[2].Deckel != 5 {
		t.Fatalf("nach Runde 1: %+v", g)
	}
	if g.Letzte == nil || g.Letzte.Bester != "Ben" {
		t.Fatalf("Bester nicht Ben: %+v", g.Letzte)
	}
	// Nächste Runde beginnt der Beste (Ben).
	chWeiter(g)
	if g.Status != "active" || g.Runde != 2 || g.Current != 1 {
		t.Fatalf("Runde 2: Status %s Runde %d Current %d", g.Status, g.Runde, g.Current)
	}
}

func TestChicagoKneipeGleichstand(t *testing.T) {
	g := chModiSpiel(chArtKneipe, "Anna", "Ben", "Carl")
	chModiStart(t, g)
	chRundeStarten(g, 0)
	// Anna und Ben ziehen gleich hoch; „Mit ist Shit“ – Anna bleibt Bestwert.
	chWurfMit(g, 0, []int{1, 1, 4}) // 204
	chWeitergeben(g, 0, chAutoEndwert(g, 0))
	chWurfMit(g, 1, []int{1, 1, 4}) // 204, nur gleich
	chWeitergeben(g, 1, chAutoEndwert(g, 1))
	chWurfMit(g, 2, []int{2, 3, 4}) // 9
	chWeitergeben(g, 2, chAutoEndwert(g, 2))
	chAuswerten(g)
	if g.Players[0].Deckel != 4 || g.Players[1].Deckel != 5 || g.Players[2].Deckel != 5 {
		t.Fatalf("Gleichstand: Deckel %d/%d/%d, erwartet 4/5/5", g.Players[0].Deckel, g.Players[1].Deckel, g.Players[2].Deckel)
	}
	if g.Letzte.Bester != "Anna" {
		t.Fatalf("Gleichstand: Bester %q statt Anna", g.Letzte.Bester)
	}
}

func TestChicagoKneipeEndeUndSieger(t *testing.T) {
	g := chModiSpiel(chArtKneipe, "Anna", "Ben", "Carl")
	chModiStart(t, g)
	// Anna gibt fünf Runden lang ab und ist zuerst deckelfrei.
	for r := 0; r < 5; r++ {
		if g.Status != "active" {
			t.Fatalf("vor Runde %d nicht aktiv: %s", r+1, g.Status)
		}
		chModiRunde(g, 0)
		if r < 4 {
			if g.Sieger != "" {
				t.Fatalf("Sieger zu früh: %q", g.Sieger)
			}
			chWeiter(g)
		}
	}
	if g.Players[0].Deckel != 0 || !g.Players[0].Raus || g.Sieger != "Anna" {
		t.Fatalf("Anna nicht deckelfrei: %+v Sieger %q", g.Players[0], g.Sieger)
	}
	if g.Status != "runde" || g.Verlierer != "" {
		t.Fatalf("nach Annas letztem Deckel: %s Verlierer %q", g.Status, g.Verlierer)
	}
	chWeiter(g)
	if g.Status != "active" {
		t.Fatalf("Partie zu früh beendet: %s", g.Status)
	}
	// Ben gibt ab, bis er deckelfrei ist; Carl bleibt mit Deckeln übrig.
	for r := 0; r < 5; r++ {
		chModiRunde(g, 1)
		if g.Status == "runde" {
			chWeiter(g)
		}
		if g.Status == "finished" {
			break
		}
	}
	if g.Status != "finished" {
		t.Fatalf("Kneipe endet nicht: %s", chicagoTestLage(g))
	}
	if g.Sieger != "Anna" {
		t.Fatalf("Sieger %q statt Anna", g.Sieger)
	}
	if g.Verlierer != "Carl" {
		t.Fatalf("Verlierer %q statt Carl", g.Verlierer)
	}
	mitDeckel := 0
	for _, p := range g.Players {
		if p.Deckel > 0 {
			mitDeckel++
		}
	}
	if mitDeckel != 1 || g.Players[2].Deckel == 0 {
		t.Fatalf("am Ende muss genau Carl Deckel haben: %+v", g.Players)
	}
	// Zwei Spieler, Chic: sofort deckelfrei und Partie endet.
	g2 := chModiSpiel(chArtKneipe, "Tanja", "Thomas")
	chModiStart(t, g2)
	chRundeStarten(g2, 0)
	chWurfMit(g2, 0, []int{1, 1, 1})
	chWurfMit(g2, 1, []int{2, 2, 2})
	chWeitergeben(g2, 1, chAutoEndwert(g2, 1))
	chAuswerten(g2)
	if g2.Sieger != "Tanja" || g2.Players[0].Deckel != 0 || g2.Verlierer != "Thomas" || g2.Status != "runde" {
		t.Fatalf("Chic in Kneipe: Sieger %q Verlierer %q Status %s", g2.Sieger, g2.Verlierer, g2.Status)
	}
	chWeiter(g2)
	if g2.Status != "finished" {
		t.Fatalf("Chic-Partie endet nicht: %s", g2.Status)
	}
}

func TestChicagoJackpotAnteile(t *testing.T) {
	g := chModiSpiel(chArtJackpot, "Anna", "Ben", "Carl", "Dora")
	chModiStart(t, g)
	if g.JackpotCent != 400 || g.EinsatzCent != 100 {
		t.Fatalf("Jackpot-Start: %d Cent Einsatz %d", g.JackpotCent, g.EinsatzCent)
	}
	if g.FilzeMax != 5 || g.Phase != 1 || g.Filze != 0 {
		t.Fatalf("Jackpot muss die bisherigen Regeln nutzen: FilzeMax %d Phase %d", g.FilzeMax, g.Phase)
	}
	// Einzelner Gewinner: alle außer dem Verlierer.
	g.Verlierer = "Dora"
	g.Phase = 2
	g.Status = "runde"
	chWeiter(g)
	if g.Status != "finished" {
		t.Fatalf("Jackpot endet nicht: %s", g.Status)
	}
	if len(g.Gewinner) != 3 {
		t.Fatalf("3 Gewinner erwartet: %+v", g.Gewinner)
	}
	summe := 0
	for _, w := range g.Gewinner {
		if w.Name == "Dora" {
			t.Fatalf("Verlierer darf nichts gewinnen: %+v", g.Gewinner)
		}
		summe += w.Cent
	}
	if summe != g.JackpotCent {
		t.Fatalf("Anteile %d != Jackpot %d", summe, g.JackpotCent)
	}
	if g.Gewinner[0].Cent != 134 || g.Gewinner[1].Cent != 133 || g.Gewinner[2].Cent != 133 {
		t.Fatalf("Cent-Aufteilung 400/3: %+v", g.Gewinner)
	}
	// Zwei Gewinner: glatte Teilung 400/2 = 200.
	g2 := chModiSpiel(chArtJackpot, "Thomas", "Tanja", "Ben", "Carl")
	chModiStart(t, g2)
	g2.Verlierer = "Carl"
	if len(g2.Gewinner) != 0 {
		t.Fatal("Gewinner stehen erst am Ende fest")
	}
	g2.Phase = 2
	g2.Status = "runde"
	chWeiter(g2)
	if len(g2.Gewinner) != 3 {
		t.Fatalf("3 Gewinner erwartet: %+v", g2.Gewinner)
	}
	g3 := chModiSpiel(chArtJackpot, "Thomas", "Tanja")
	chModiStart(t, g3)
	g3.Verlierer = "Tanja"
	g3.Phase = 2
	g3.Status = "runde"
	chWeiter(g3)
	if len(g3.Gewinner) != 1 || g3.Gewinner[0].Name != "Thomas" || g3.Gewinner[0].Cent != 200 {
		t.Fatalf("Einzelgewinner bei 2 Spielern: %+v", g3.Gewinner)
	}
	// Gleichstand: kein Verlierer (Chic räumt alles ab) → alle teilen.
	g4 := chModiSpiel(chArtJackpot, "Anna", "Ben", "Carl", "Dora")
	chModiStart(t, g4)
	g4.Verlierer = ""
	g4.Phase = 2
	g4.Status = "runde"
	chWeiter(g4)
	if len(g4.Gewinner) != 4 {
		t.Fatalf("Gleichstand: 4 Gewinner erwartet: %+v", g4.Gewinner)
	}
	for _, w := range g4.Gewinner {
		if w.Cent != 100 {
			t.Fatalf("Gleichstand: je 100 Cent erwartet: %+v", g4.Gewinner)
		}
	}
}

func TestChicagoHTTPArtWahl(t *testing.T) {
	code := "CHART"
	mu.Lock()
	rooms[code] = &Room{
		Code: code, Created: time.Now(),
		Players: map[string]Player{
			"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
			"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()},
		},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	defer func() { mu.Lock(); delete(rooms, code); mu.Unlock() }()

	post := func(aktion, id string, feld map[string]any) (int, map[string]any) {
		if feld == nil {
			feld = map[string]any{}
		}
		feld["id"] = id
		roh, _ := json.Marshal(feld)
		req := httptest.NewRequest(http.MethodPost, "/api/chicago?room="+code+"&action="+aktion, strings.NewReader(string(roh)))
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(chicagoHandler)).ServeHTTP(rec, req)
		var antwort map[string]any
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		return rec.Code, antwort
	}
	if c, _ := post("create", "a", map[string]any{"art": "kneipe"}); c != 200 {
		t.Fatalf("create kneipe: %d", c)
	}
	if c, _ := post("join", "b", nil); c != 200 {
		t.Fatalf("join: %d", c)
	}
	if c, _ := post("art", "b", map[string]any{"art": "jackpot"}); c != 403 {
		t.Fatalf("art durch Gast: %d", c)
	}
	if c, antwort := post("art", "a", map[string]any{"art": "jackpot"}); c != 200 {
		t.Fatalf("art durch Gastgeber: %d %v", c, antwort)
	} else {
		s := antwort["game"].(map[string]any)
		if s["art"] != "jackpot" || s["jackpotCent"].(float64) != 200 {
			t.Fatalf("art jackpot: %v", s)
		}
	}
	if c, antwort := post("start", "a", nil); c != 200 {
		t.Fatalf("start: %d %v", c, antwort)
	} else {
		s := antwort["game"].(map[string]any)
		if s["art"] != "jackpot" || s["jackpotCent"].(float64) != 200 || s["einsatzCent"].(float64) != 100 {
			t.Fatalf("Jackpot nach Start: %v", s)
		}
	}
	if c, _ := post("art", "a", map[string]any{"art": "kneipe"}); c != 409 {
		t.Fatalf("art nach Start: %d, erwartet 409", c)
	}

	// Kneipe: Start mit 5 Deckeln je Spieler und 10 im Spiel.
	code2 := "CHKN"
	mu.Lock()
	rooms[code2] = &Room{
		Code: code2, Created: time.Now(),
		Players: map[string]Player{
			"a": {Name: "Anna", Last: time.Now(), LastAction: time.Now()},
			"b": {Name: "Ben", Last: time.Now(), LastAction: time.Now()},
		},
		Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
	}
	mu.Unlock()
	defer func() { mu.Lock(); delete(rooms, code2); mu.Unlock() }()
	post2 := func(aktion, id string, feld map[string]any) (int, map[string]any) {
		if feld == nil {
			feld = map[string]any{}
		}
		feld["id"] = id
		roh, _ := json.Marshal(feld)
		req := httptest.NewRequest(http.MethodPost, "/api/chicago?room="+code2+"&action="+aktion, strings.NewReader(string(roh)))
		rec := httptest.NewRecorder()
		withIdentity(http.HandlerFunc(chicagoHandler)).ServeHTTP(rec, req)
		var antwort map[string]any
		_ = json.Unmarshal(rec.Body.Bytes(), &antwort)
		return rec.Code, antwort
	}
	post2("create", "a", map[string]any{"art": "kneipe"})
	post2("join", "b", nil)
	if c, antwort := post2("start", "a", nil); c != 200 {
		t.Fatalf("Kneipe start: %d %v", c, antwort)
	} else {
		s := antwort["game"].(map[string]any)
		if s["art"] != "kneipe" || s["filzeMax"].(float64) != 10 || s["filze"].(float64) != 10 {
			t.Fatalf("Kneipe nach Start: %v", s)
		}
		for _, roh := range s["players"].([]any) {
			p := roh.(map[string]any)
			if p["deckel"].(float64) != 5 {
				t.Fatalf("Kneipe: %s hat %v Deckel statt 5", p["name"], p["deckel"])
			}
		}
	}
}

func TestBotChicagoAlleModi(t *testing.T) {
	for _, art := range []string{chArtKlassisch, chArtJackpot, chArtKneipe} {
		for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
			room := &Room{
				Code: "CH-MODI", Created: time.Now(),
				Players:  map[string]Player{"mensch": {Name: "Mensch", Last: time.Now(), LastAction: time.Now()}},
				Messages: []Message{}, Mutes: map[string]time.Time{}, MsgTimes: map[string][]time.Time{},
			}
			game := &ChicagoGame{
				ID: "CH-MODI", HostID: "mensch", Status: "invited", Phase: 1, Runde: 1, Art: art,
				BotID: botID(1), Bots: []string{botID(1)}, BotStufe: stufe,
			}
			game.Players = append(game.Players, chNewPlayer("mensch", "Mensch", 0))
			game.Players = append(game.Players, chNewPlayer(botID(1), testBotName(1), 1))
			game.FilzeMax = chFilzeMax(art, len(game.Players))
			room.Chicago = game
			if status, meldung := chicagoAktion(room, "mensch", "start", nil, nil); meldung != "" {
				t.Fatalf("%s/%s: Start %d %s", art, stufe, status, meldung)
			}
			chicagoTestPartie(t, room)
			g := room.Chicago
			if g.Status != "finished" {
				t.Fatalf("%s/%s: nicht beendet", art, stufe)
			}
			switch art {
			case chArtJackpot:
				if g.JackpotCent != 200 || len(g.Gewinner) == 0 {
					t.Fatalf("%s/%s: Jackpot/Gewinner fehlen: %d %+v", art, stufe, g.JackpotCent, g.Gewinner)
				}
				summe := 0
				for _, w := range g.Gewinner {
					summe += w.Cent
					if w.Name == g.Verlierer {
						t.Fatalf("%s/%s: Verlierer unter Gewinnern", art, stufe)
					}
				}
				if summe != g.JackpotCent {
					t.Fatalf("%s/%s: Anteile %d != Jackpot %d", art, stufe, summe, g.JackpotCent)
				}
			case chArtKneipe:
				if g.Sieger == "" {
					t.Fatalf("%s/%s: kein Sieger: %s", art, stufe, chicagoTestLage(g))
				}
				summe := 0
				for _, p := range g.Players {
					summe += p.Deckel
				}
				if summe != g.Filze {
					t.Fatalf("%s/%s: Deckel %d != Filze %d", art, stufe, summe, g.Filze)
				}
				if g.Verlierer == "" && g.Filze != 0 {
					t.Fatalf("%s/%s: ohne Verlierer müssen alle Deckel weg sein: %s", art, stufe, chicagoTestLage(g))
				}
			}
			t.Logf("%s/%s beendet: Sieger %q Verlierer %q Gewinner %d", art, stufe, g.Sieger, g.Verlierer, len(g.Gewinner))
		}
	}
}

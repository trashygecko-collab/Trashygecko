package main

/* Tests für den Mau-Mau-Bot.

   Gespielt wird mit zwei Plätzen: Mensch („Anna“) und Bot. Beide ziehen über
   dieselbe Prüffunktion (maumauAktion); der Mensch spielt eine einfache
   regelgerechte Strategie und sagt sein MAU sofort, der Bot seine Stufe.
   Geprüft wird, dass jede Partie zu Ende kommt, dass der Bot nur passende
   Karten legt, die richtige Farbe wünscht und ein vergessenes MAU erwischt. */

import (
	"encoding/json"
	"net/http"
	"testing"
	"time"
)

// maumauTestSpiel baut eine laufende Runde Mensch + Bot (der Mensch beginnt).
func maumauTestSpiel(stufe string) *MauMauGame {
	g := &MauMauGame{ID: "M1", HostID: "anna", Status: "invited", Phase: "lobby", PendingMau: -1}
	g.Players = []*MauPlayer{
		{ID: "anna", Name: "Anna", Ready: true},
		{ID: botID(1), Name: testBotName(1), Ready: true},
	}
	g.BotID, g.BotStufe = botID(1), stufe
	maumauDeal(g)
	return g
}

func maumauTestTu(g *MauMauGame, sitz int, akt string, index int, suit string) bool {
	status, _ := g.maumauAktion(sitz, akt, index, suit, g.Players[sitz].Name)
	return status == 0
}

// maumauTestMensch spielt wie ein Mensch: passende Karte, sonst ziehen; die
// gezogene Karte wird gelegt, wenn sie passt, sonst behalten. MAU sofort.
func maumauTestMensch(g *MauMauGame) bool {
	sitz := 0
	if g.PendingMau == sitz {
		return maumauTestTu(g, sitz, "mau", 0, "")
	}
	if g.Phase == "chooseSuit" && g.Current == sitz {
		farbe, best := maumauSuits[0], 0
		for _, f := range maumauSuits {
			n := 0
			for _, k := range g.Players[sitz].Hand {
				if k.Suit == f {
					n++
				}
			}
			if n > best {
				farbe, best = f, n
			}
		}
		return maumauTestTu(g, sitz, "suit", 0, farbe)
	}
	if g.Phase != "playing" || g.Current != sitz {
		return false
	}
	hand := g.Players[sitz].Hand
	if g.Drawn != nil {
		letzte := len(hand) - 1
		if letzte >= 0 && maumauPlayable(g, hand[letzte]) {
			return maumauTestTu(g, sitz, "play", letzte, "")
		}
		return maumauTestTu(g, sitz, "keep", 0, "")
	}
	for i, k := range hand {
		if maumauPlayable(g, k) {
			ok := maumauTestTu(g, sitz, "play", i, "")
			if ok && g.PendingMau == sitz {
				maumauTestTu(g, sitz, "mau", 0, "")
			}
			return ok
		}
	}
	return maumauTestTu(g, sitz, "draw", 0, "")
}

func TestBotMauMauGanzePartien(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		gesamtBot := 0
		for runde := 1; runde <= 3; runde++ {
			g := maumauTestSpiel(stufe)
			jetzt := time.Now()
			schritte, botZuege, farbwahlen := 0, 0, 0
			for g.Status == "active" && schritte < 3000 {
				schritte++
				jetzt = jetzt.Add(2 * time.Second)
				if g.PendingMau == 0 || g.Current == 0 {
					if !maumauTestMensch(g) {
						t.Fatalf("%s/%d: Mensch kommt nicht weiter (Phase %s, Zug %d, Blatt %d)",
							stufe, runde, g.Phase, g.Current, len(g.Players[0].Hand))
					}
					continue
				}
				phase := g.Phase
				ok := false
				for i := 0; i < 5 && !ok; i++ {
					jetzt = jetzt.Add(2 * time.Second)
					ok = maumauBotTreiben(g, jetzt)
				}
				if !ok {
					t.Fatalf("%s/%d: Bot kommt nicht weiter (Phase %s, Zug %d, Blatt %d, Ablage %d, Stapel %d)",
						stufe, runde, g.Phase, g.Current, len(g.Players[1].Hand), len(g.Discard), len(g.Deck))
				}
				botZuege++
				if phase == "chooseSuit" && g.Phase != "chooseSuit" {
					farbwahlen++
				}
			}
			if g.Status != "finished" || g.Winner == "" {
				t.Fatalf("%s/%d: Partie endete nicht (%d Schritte, Ablage %d, Stapel %d)",
					stufe, runde, schritte, len(g.Discard), len(g.Deck))
			}
			gesamtBot += botZuege
			for i, p := range g.Players {
				if len(p.Hand) == 0 && g.Winner != p.Name {
					t.Fatalf("%s/%d: Platz %d ist leer, gewonnen hat %s", stufe, runde, i, g.Winner)
				}
			}
			t.Logf("%s/%d: %d Schritte, %d Bot-Züge, %d Farbwahlen, Sieger %s, Ablage %d, Stapel %d",
				stufe, runde, schritte, botZuege, farbwahlen, g.Winner, len(g.Discard), len(g.Deck))
		}
		// Eine einzelne Runde kann der Mensch allein mit 7ern durchspielen;
		// über drei Runden muss der Bot aber gezogen haben.
		if gesamtBot == 0 {
			t.Fatalf("%s: Bot hat in keiner Runde gezogen", stufe)
		}
	}
}

func TestBotMauMauLegtNurPassendeKarten(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		for i := 0; i < 200; i++ {
			g := maumauTestSpiel(stufe)
			sitz := maumauBotSitz(g)
			g.Current = sitz
			g.Phase = "playing"
			g.Drawn = nil
			wahl := maumauBotKarte(g, sitz)
			if wahl < 0 {
				// Dann darf wirklich keine Karte passen.
				for _, k := range g.Players[sitz].Hand {
					if maumauPlayable(g, k) {
						t.Fatalf("%s: keine Karte gewählt, obwohl %+v passt", stufe, k)
					}
				}
				continue
			}
			if !maumauPlayable(g, g.Players[sitz].Hand[wahl]) {
				t.Fatalf("%s: unpassende Karte gewählt: %+v auf %+v", stufe,
					g.Players[sitz].Hand[wahl], g.Top)
			}
		}
	}
}

func TestBotMauMauWunschfarbe(t *testing.T) {
	g := maumauTestSpiel(botSchwer)
	sitz := maumauBotSitz(g)
	g.Players[sitz].Hand = []MauCard{
		{Suit: "♥", Value: "9"}, {Suit: "♥", Value: "K"},
		{Suit: "♥", Value: "A"}, {Suit: "♠", Value: "10"},
	}
	if farbe := maumauBotFarbe(g, sitz); farbe != "♥" {
		t.Fatalf("Farbe %q statt ♥", farbe)
	}
	// Bube oben: bei drei Herzen ist die Wunschfarbe klar.
	g.Top = &MauCard{Suit: "♣", Value: "B"}
	g.Phase, g.Current = "chooseSuit", sitz
	g.BotFrist = time.Time{}
	if !maumauBotSchritt(g, sitz, time.Now()) {
		t.Fatal("Bot wählt keine Farbe")
	}
	if g.Wished != "♥" || g.Phase != "playing" {
		t.Fatalf("nach der Wahl: Wunsch %q, Phase %q", g.Wished, g.Phase)
	}
}

// Ein vergessenes MAU: Der schwere Bot greift zu, sobald die Frist knapp wird.
func TestBotMauMauErwischtVergessenesMau(t *testing.T) {
	g := maumauTestSpiel(botSchwer)
	g.Players[0].Hand = []MauCard{{Suit: "♥", Value: "9"}, {Suit: "♠", Value: "10"}}
	g.PendingMau = 0
	g.MauUntil = time.Now().Add(4 * time.Second)
	vorher := len(g.Players[0].Hand)

	// Erster Abruf setzt nur die Denkpause, der zweite greift zu.
	maumauBotTreiben(g, time.Now())
	if !maumauBotTreiben(g, time.Now().Add(3*time.Second)) {
		t.Fatal("Bot hat nicht reagiert")
	}
	if g.PendingMau != -1 {
		t.Fatalf("MAU-Frist läuft noch (%d)", g.PendingMau)
	}
	if len(g.Players[0].Hand) != vorher+2 {
		t.Fatalf("Strafkarten: %d statt %d", len(g.Players[0].Hand), vorher+2)
	}
	// Ein zweites Mal wird dieselbe Frist nicht noch einmal bestraft.
	if maumauBotTreiben(g, time.Now().Add(4*time.Second)) {
		t.Fatal("Bot hat zweimal für dieselbe Frist gestraft")
	}
}

// Über die echte Route: action=bot setzt Mensch und Bot an einen Tisch, der
// Mensch zieht, und beim nächsten Abruf antwortet der Bot von selbst.
func TestBotMauMauUeberDieRoute(t *testing.T) {
	code, ids := mpRaum(t, "maumau", 1)
	nr, text := mpRuf(t, http.MethodPost, "/api/maumau?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "mittel"})
	if nr != 200 {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	status, _, stand := mpStand(t, "maumau", code, ids[0])
	if status != "active" {
		t.Fatalf("nach action=bot: Status %q", status)
	}
	seats, _ := stand["seats"].([]any)
	if len(seats) != 2 {
		t.Fatalf("nach action=bot: %d Plätze", len(seats))
	}
	botSitz := -1
	for i, s := range seats {
		if m, _ := s.(map[string]any); m["id"] == botID(1) {
			botSitz = i
		}
	}
	if botSitz < 0 {
		t.Fatalf("der Bot sitzt nicht am Tisch: %v", seats)
	}

	// Der Mensch legt eine unverfängliche Zahl, damit der Bot sicher dran ist.
	hand, _ := stand["hand"].([]any)
	passend, _ := stand["playable"].([]any)
	gelegt := false
	for i, p := range passend {
		if ok, _ := p.(bool); !ok {
			continue
		}
		karte, _ := hand[i].(map[string]any)
		wert, _ := karte["value"].(string)
		if wert == "7" || wert == "8" || wert == "B" {
			continue
		}
		if nr, text := mpRuf(t, http.MethodPost, "/api/maumau?room="+code+"&action=play",
			map[string]any{"id": ids[0], "index": i}); nr != 200 {
			t.Fatalf("Mensch legt %v: %d %.200s", karte, nr, text)
		}
		gelegt = true
		break
	}
	if !gelegt {
		// Sonst ziehen und behalten – in beiden Fällen geht der Zug weiter.
		if nr, text := mpRuf(t, http.MethodPost, "/api/maumau?room="+code+"&action=draw",
			map[string]any{"id": ids[0]}); nr != 200 {
			t.Fatalf("Mensch zieht: %d %.200s", nr, text)
		}
		_, _, neu := mpStand(t, "maumau", code, ids[0])
		if cur, _ := neu["current"].(float64); int(cur) == 0 {
			if nr, text := mpRuf(t, http.MethodPost, "/api/maumau?room="+code+"&action=keep",
				map[string]any{"id": ids[0]}); nr != 200 {
				t.Fatalf("Mensch behält: %d %.200s", nr, text)
			}
		}
	}

	// Bis zu 4 s: Der Bot zieht nach der Denkpause beim Abruf.
	zuvor := -1
	for i := 0; i < 40; i++ {
		time.Sleep(120 * time.Millisecond)
		status, _, neu := mpStand(t, "maumau", code, ids[0])
		if status != "active" {
			return
		}
		seats, _ = neu["seats"].([]any)
		if botSitz < len(seats) {
			if m, _ := seats[botSitz].(map[string]any); m != nil {
				if n, _ := m["count"].(float64); int(n) != zuvor {
					if zuvor >= 0 && int(n) < zuvor {
						return // Bot hat gespielt
					}
					zuvor = int(n)
				}
			}
		}
		if cur, _ := neu["current"].(float64); int(cur) == 0 && zuvor >= 0 {
			return // der Bot ist fertig, der Mensch ist wieder dran
		}
	}
	t.Fatal("der Bot hat über die Route nicht gezogen")
}

func TestBotMauMauCloneBehaeltFristen(t *testing.T) {
	g := maumauTestSpiel(botMittel)
	sitz := maumauBotSitz(g)
	g.Current = sitz
	g.BotFrist = time.Now().Add(time.Second)
	c := cloneMauMau(g)
	if c.BotID != g.BotID || c.BotStufe != g.BotStufe || c.BotFrist.IsZero() {
		t.Fatalf("Kopie verliert Bot-Daten: %+v", c)
	}
	var roh map[string]any
	b, _ := json.Marshal(c)
	if err := json.Unmarshal(b, &roh); err != nil {
		t.Fatal(err)
	}
	if _, da := roh["botId"]; !da {
		t.Fatalf("botId fehlt im Spielstand")
	}
}

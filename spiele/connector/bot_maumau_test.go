package main

/* Tests für den Mau-Mau-Bot.

   Gespielt wird mit zwei Plätzen: Mensch („Anna“) und Bot. Beide ziehen über
   dieselbe Prüffunktion (maumauAktion); der Mensch spielt eine einfache
   regelgerechte Strategie und sagt sein MAU sofort, der Bot seine Stufe.
   Geprüft wird, dass jede Partie zu Ende kommt, dass der Bot nur passende
   Karten legt, die richtige Farbe wünscht und ein vergessenes MAU erwischt. */

import (
	"encoding/json"
	"testing"
	"time"
)

// maumauTestSpiel baut eine laufende Runde Mensch + Bot (der Mensch beginnt).
func maumauTestSpiel(stufe string) *MauMauGame {
	g := &MauMauGame{ID: "M1", HostID: "anna", Status: "invited", Phase: "lobby", PendingMau: -1}
	g.Players = []*MauPlayer{
		{ID: "anna", Name: "Anna"},
		{ID: botID(1), Name: testBotName(1)},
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
				// Wartet ein MAU des Bots, ist der Bot zuerst dran; sonst blockiert
				// ein offenes MAU des Menschen dessen Zug.
				if g.PendingMau == 0 || (g.Current == 0 && g.PendingMau < 0) {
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

// Der Bot darf die MAU-Ansage des Menschen nicht überholen: Er spielt nicht
// sofort weiter und erwischT erst nach der Gnade von sechs Sekunden.
func TestBotMauMauWartetAufMenschenMau(t *testing.T) {
	g := maumauTestSpiel(botSchwer)
	sitz := maumauBotSitz(g)
	g.Current = sitz
	g.Phase = "playing"
	g.Drawn = nil
	g.PendingMau = 0
	start := time.Now()
	g.MauUntil = start.Add(maumauMauWindow)
	g.Players[0].Hand = []MauCard{{Suit: "♥", Value: "9"}}
	g.Top = &MauCard{Suit: "♣", Value: "9"}
	g.Players[sitz].Hand = []MauCard{{Suit: "♣", Value: "K"}, {Suit: "♠", Value: "A"}}
	handVorher := len(g.Players[sitz].Hand)
	for _, sek := range []int{1, 3, 5} {
		jetzt := start.Add(time.Duration(sek) * time.Second)
		if maumauBotTreiben(g, jetzt) {
			t.Fatalf("Bot hat nach %d s schon gehandelt", sek)
		}
		if g.Current != sitz || len(g.Players[sitz].Hand) != handVorher || g.PendingMau != 0 {
			t.Fatalf("Bot hat nach %d s die Ansage überholt: Zug %d, Blatt %d, MAU %d",
				sek, g.Current, len(g.Players[sitz].Hand), g.PendingMau)
		}
	}
	// Ab Sekunde 6 darf der Bot erwischen: erst die Denkpause, dann der Zugriff.
	if maumauBotTreiben(g, start.Add(6*time.Second)) {
		t.Fatal("Bot hat in derselben Abfrage wie die Denkpause gehandelt")
	}
	if !maumauBotTreiben(g, start.Add(7*time.Second)) {
		t.Fatal("Bot hat das vergessene MAU nicht erwicht")
	}
	if g.PendingMau != -1 || len(g.Players[0].Hand) != 3 {
		t.Fatalf("Strafe fehlt: MAU %d, Hand des Menschen %d statt 3", g.PendingMau, len(g.Players[0].Hand))
	}
}

// Sagt der Mensch rechtzeitig MAU, spielt der Bot danach normal weiter.
func TestBotMauMauNachRechtzeitigerAnsage(t *testing.T) {
	g := maumauTestSpiel(botSchwer)
	sitz := maumauBotSitz(g)
	g.Current = sitz
	g.Phase = "playing"
	g.Drawn = nil
	g.PendingMau = 0
	start := time.Now()
	g.MauUntil = start.Add(maumauMauWindow)
	g.Players[0].Hand = []MauCard{{Suit: "♥", Value: "9"}}
	g.Top = &MauCard{Suit: "♣", Value: "9"}
	g.Players[sitz].Hand = []MauCard{{Suit: "♣", Value: "K"}, {Suit: "♠", Value: "A"}}
	if ok := maumauTestTu(g, 0, "mau", 0, ""); !ok {
		t.Fatal("Mensch konnte MAU nicht sagen")
	}
	if maumauTestTu(g, 0, "mau", 0, "") {
		t.Fatal("zweite MAU-Ansage wurde angenommen")
	}
	maumauBotTreiben(g, start.Add(time.Second))
	if !maumauBotTreiben(g, start.Add(2*time.Second)) {
		t.Fatal("Bot spielt nach der Ansage nicht weiter")
	}
	if len(g.Players[sitz].Hand) != 1 {
		t.Fatalf("Bot hat nicht gelegt: Blatt %d statt 1", len(g.Players[sitz].Hand))
	}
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

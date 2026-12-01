package main

/* Tests für den Wortsuche-Bot.

   Der Bot liest das Gitter wie ein Mensch: er sucht jedes offene Wort in vier
   Richtungen und schickt seinen Fund durch dieselbe Prüfung wie ein Spieler.
   Geprüft wird, dass er nur echte Linien meldet, dass jede Stufe eine Runde
   zu Ende bringt, dass die Stufen sich im Tempo unterscheiden und dass der
   Weg über die Route (action=bot, GET treibt den Bot) funktioniert. */

import (
	"net/http"
	"testing"
	"time"
)

// wortsucheTestSpiel baut eine Partie Mensch gegen Bot, wie action=bot sie anlegt.
func wortsucheTestSpiel(t *testing.T, stufe string) *WortsucheGame {
	t.Helper()
	g := wortsucheNeuesSpiel("mensch", "Mensch", "WS-"+stufe)
	g.Spieler[0].Ready = true
	g.Spieler = append(g.Spieler, WortsucheSpieler{ID: botID(1), Name: "Robi", Ready: true})
	g.BotID, g.BotStufe = botID(1), stufe
	g.Runde = 1
	g.wortsucheRunde()
	g.BotFrist = time.Now().Add(wortsucheBotPause(stufe))
	return g
}

// wortsucheKopie liefert dieselbe Runde mit einer anderen Bot-Stufe.
func wortsucheKopie(g *WortsucheGame, stufe string) *WortsucheGame {
	k := *g
	k.Gitter = make([][]string, len(g.Gitter))
	for i := range g.Gitter {
		k.Gitter[i] = append([]string{}, g.Gitter[i]...)
	}
	k.Worte = append([]string{}, g.Worte...)
	k.Funde = []WortsucheFund{}
	for i := range g.Spieler {
		k.Spieler[i] = g.Spieler[i]
		k.Spieler[i].Punkte, k.Spieler[i].Treffer, k.Spieler[i].Fehlversuch = 0, 0, 0
	}
	k.BotStufe = stufe
	k.Status = "spiel"
	k.start = time.Now()
	k.Rest = wortsucheDauer
	k.Sieger = ""
	return &k
}

// wortsucheFundPruefen: die Zellen eines Fundes müssen das Wort ergeben.
func wortsucheFundPruefen(t *testing.T, g *WortsucheGame, f WortsucheFund) {
	t.Helper()
	if !enthaelt(g.Worte, f.Wort) {
		t.Fatalf("Bot meldet ein Wort, das nicht auf der Liste steht: %q", f.Wort)
	}
	zeichen := []rune(f.Wort)
	if len(f.Zellen) != len(zeichen) {
		t.Fatalf("%q: %d Zellen für %d Buchstaben", f.Wort, len(f.Zellen), len(zeichen))
	}
	for i, z := range f.Zellen {
		if z[0] < 0 || z[1] < 0 || z[0] >= g.Kante || z[1] >= g.Kante {
			t.Fatalf("%q: Zelle außerhalb des Gitters: %v", f.Wort, z)
		}
		if g.Gitter[z[0]][z[1]] != string(zeichen[i]) {
			t.Fatalf("%q: Feld %v hat %q statt %q", f.Wort, z, g.Gitter[z[0]][z[1]], string(zeichen[i]))
		}
	}
}

// TestBotWortsucheFindetAlle lässt jede Stufe eine ganze Runde spielen.
func TestBotWortsucheFindetAlle(t *testing.T) {
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := wortsucheTestSpiel(t, stufe)
		jetzt := time.Now()
		dauer := 0
		for sekunde := 0; sekunde < 400 && g.Status == "spiel"; sekunde++ {
			jetzt = jetzt.Add(time.Second)
			if !wortsucheBotTreiben(g, jetzt) {
				continue
			}
			dauer = sekunde + 1
			wortsucheFundPruefen(t, g, g.Funde[len(g.Funde)-1])
		}
		if g.Status != "ende" {
			t.Fatalf("%s: Runde nach 400 s nicht beendet (%d Funde)", stufe, len(g.Funde))
		}
		if len(g.Funde) != len(g.Worte) {
			t.Fatalf("%s: %d von %d Wörtern gefunden", stufe, len(g.Funde), len(g.Worte))
		}
		if g.Sieger != botID(1) {
			t.Fatalf("%s: Sieger %q, erwartet der Bot", stufe, g.Sieger)
		}
		// Punkte des Bots: Summe der Wortlängen mal zehn.
		punkte := 0
		for _, w := range g.Worte {
			punkte += len([]rune(w)) * wortsuchePunktFak
		}
		if g.Spieler[1].Punkte != punkte {
			t.Fatalf("%s: %d Punkte, erwartet %d", stufe, g.Spieler[1].Punkte, punkte)
		}
		t.Logf("%s: alle %d Wörter in %d s, %d Punkte", stufe, len(g.Worte), dauer, punkte)
	}
}

// TestBotWortsucheStufen: bei gleichem Gitter ist schwer schneller als mittel
// und mittel schneller als leicht. Die Pausenbereiche überschneiden sich
// nicht, deshalb ist die Reihenfolge nicht vom Zufall abhängig.
func TestBotWortsucheStufen(t *testing.T) {
	basis := wortsucheTestSpiel(t, botMittel)
	dauer := map[string]int{}
	for _, stufe := range []string{botLeicht, botMittel, botSchwer} {
		g := wortsucheKopie(basis, stufe)
		g.BotFrist = time.Now()
		jetzt := time.Now()
		for sekunde := 1; sekunde <= 400; sekunde++ {
			jetzt = jetzt.Add(time.Second)
			wortsucheBotTreiben(g, jetzt)
			if g.Status == "ende" {
				dauer[stufe] = sekunde
				break
			}
		}
		if dauer[stufe] == 0 {
			t.Fatalf("%s: Runde nicht beendet", stufe)
		}
		t.Logf("%s braucht %d s für %d Wörter", stufe, dauer[stufe], len(g.Worte))
	}
	if !(dauer[botLeicht] > dauer[botMittel] && dauer[botMittel] > dauer[botSchwer]) {
		t.Fatalf("Stufen nicht getrennt: leicht %d, mittel %d, schwer %d",
			dauer[botLeicht], dauer[botMittel], dauer[botSchwer])
	}
	// Die Pausen selbst müssen die Ordnung erklären.
	if wortsucheBotPause(botLeicht) <= wortsucheBotPause(botMittel) {
		t.Fatalf("leicht ist nicht langsamer als mittel")
	}
	if wortsucheBotPause(botMittel) <= wortsucheBotPause(botSchwer) {
		t.Fatalf("mittel ist nicht langsamer als schwer")
	}
}

// TestBotWortsucheNurEchteLinien prüft 40 Gitter: der Bot findet nur Wörter,
// die wirklich im Gitter stehen, und erfindet keine Linie.
func TestBotWortsucheNurEchteLinien(t *testing.T) {
	for i := 0; i < 40; i++ {
		g := wortsucheNeuesSpiel("mensch", "Mensch", "WS-LINIE")
		g.Kante = wortsucheKante
		g.wortsucheRunde()
		kandidaten := wortsucheBotKandidaten(g)
		if len(kandidaten) == 0 {
			t.Fatalf("Gitter %d: kein einziger Fund", i)
		}
		for _, k := range kandidaten {
			zeichen := []rune(k.Wort)
			if k.Bis[0]-k.Von[0] != 0 && k.Bis[1]-k.Von[1] != 0 &&
				absInt(k.Bis[0]-k.Von[0]) != absInt(k.Bis[1]-k.Von[1]) {
				t.Fatalf("%q: keine gerade Linie %v → %v", k.Wort, k.Von, k.Bis)
			}
			for n, z := range zeichen {
				zz := k.Von[0] + n*vorzeichen(k.Bis[0]-k.Von[0])
				ss := k.Von[1] + n*vorzeichen(k.Bis[1]-k.Von[1])
				if g.Gitter[zz][ss] != string(z) {
					t.Fatalf("%q: Gitter passt nicht bei %d,%d", k.Wort, zz, ss)
				}
			}
			if g.gefunden(k.Wort) {
				t.Fatalf("%q ist schon gefunden und darf nicht als Kandidat kommen", k.Wort)
			}
		}
		// Ein Wort, das nicht im Gitter steht, findet der Bot nicht.
		if _, ok := wortsucheBotLinie(g, "QQQQQQ"); ok {
			t.Fatalf("Bot findet ein Wort, das nicht im Gitter steht")
		}
	}
}

// TestBotWortsucheRoute: action=bot legt die Partie an, der Abruf treibt den
// Bot nach seiner Denkpause.
func TestBotWortsucheRoute(t *testing.T) {
	code, ids := mpRaum(t, "wortsuche", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/wortsuche?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "schwer"}); nr != 200 {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	status, _, stand := mpStand(t, "wortsuche", code, ids[0])
	if status != "spiel" {
		t.Fatalf("Status nach action=bot: %q", status)
	}
	spieler, _ := stand["spieler"].([]any)
	if len(spieler) != 2 {
		t.Fatalf("%d Sitze, erwartet 2", len(spieler))
	}
	if stand["botId"] == nil || stand["botId"] == "" {
		t.Fatalf("kein Bot am Tisch")
	}
	frist := time.Now().Add(20 * time.Second)
	for time.Now().Before(frist) {
		_, _, stand = mpStand(t, "wortsuche", code, ids[0])
		if funde, _ := stand["funde"].([]any); len(funde) > 0 {
			t.Logf("Bot hat nach dem Aufruf gefunden: %v", funde[0])
			return
		}
		time.Sleep(400 * time.Millisecond)
	}
	t.Fatalf("Bot hat in 20 s nichts gefunden")
}

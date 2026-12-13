package main

import (
	"math"
	"math/rand"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func risikoTestSpiel(t *testing.T, anzahl int, modus string) (*RisikoSpiel, *rand.Rand) {
	t.Helper()
	r := rand.New(rand.NewSource(7))
	ids := make([]string, anzahl)
	namen := make([]string, anzahl)
	bots := make([]bool, anzahl)
	stufen := make([]string, anzahl)
	wesen := make([]string, anzahl)
	for k := 0; k < anzahl; k++ {
		ids[k] = "spieler-" + string(rune('a'+k))
		namen[k] = "Spieler " + string(rune('A'+k))
		bots[k] = true
		stufen[k] = botMittel
		wesen[k] = "ausgewogen"
	}
	return risikoNeuesSpiel(RisikoEinstellung{Modus: modus, Anzahl: anzahl,
		IDs: ids, Namen: namen, Bots: bots, Stufen: stufen, Wesen: wesen}, r), r
}

func TestRisikoAufbau(t *testing.T) {
	for _, anzahl := range []int{2, 3, 4, 5, 6} {
		g, _ := risikoTestSpiel(t, anzahl, "welt")
		if len(g.Gebiete) != len(risikoGebiete) {
			t.Fatalf("%d Spieler: %d Gebiete", anzahl, len(g.Gebiete))
		}
		armeen := 0
		for _, def := range risikoGebiete {
			f := g.Gebiete[def.ID]
			if f.Armeen != 3 {
				t.Fatalf("%s hat %d Armeen", def.ID, f.Armeen)
			}
			if f.Besitzer < 0 || f.Besitzer >= anzahl {
				t.Fatalf("%s gehört %d", def.ID, f.Besitzer)
			}
			armeen += f.Armeen
		}
		if armeen != 3*len(risikoGebiete) {
			t.Fatalf("%d Spieler: %d Armeen auf der Karte", anzahl, armeen)
		}
		for k := 0; k < anzahl; k++ {
			if len(risikoGebieteVon(g, k)) == 0 {
				t.Fatalf("Spieler %d hat kein Gebiet", k)
			}
			if g.Gebiete[g.Hauptstaedte[k]].Besitzer != k {
				t.Fatalf("Hauptstadt von %d gehört jemand anderem", k)
			}
			if g.Missionen[k].Text == "" {
				t.Fatalf("Spieler %d hat keine Mission", k)
			}
		}
		if len(g.Stapel) != len(risikoGebiete)+2 {
			t.Fatalf("Stapel: %d Karten", len(g.Stapel))
		}
		if g.Phase != risikoPhaseAufstellen || g.AmZug != 0 {
			t.Fatalf("Start nicht in der Aufstellung")
		}
	}
}

func TestRisikoNachbarschaftenSymmetrisch(t *testing.T) {
	for _, def := range risikoGebiete {
		for _, n := range def.Nach {
			if _, ok := risikoGebietNach[n]; !ok {
				t.Fatalf("%s kennt unbekanntes Gebiet %s", def.ID, n)
			}
			zurueck := false
			for _, m := range risikoGebietNach[n] {
				if m == def.ID {
					zurueck = true
					break
				}
			}
			if !zurueck {
				t.Fatalf("%s → %s ist einseitig", def.ID, n)
			}
		}
	}
}

func TestRisikoVerstaerkung(t *testing.T) {
	g, _ := risikoTestSpiel(t, 2, "welt")
	// Alle Gebiete einem Spieler geben: 47/3 = 15 plus drei Kontinentboni.
	for _, def := range risikoGebiete {
		g.Gebiete[def.ID].Besitzer = 0
	}
	w := risikoVerstaerkung(g, 0)
	if w != 15+5+2+5+3+7+2 {
		t.Fatalf("Verstärkung mit allen Kontinenten: %d", w)
	}
	g.Gebiete["alaska"].Besitzer = 1
	g.Gebiete["alberta"].Besitzer = 1
	w = risikoVerstaerkung(g, 0)
	if w != 15+2+5+3+7+2 {
		t.Fatalf("Verstärkung nach Verlust von Nordland: %d", w)
	}
}

func TestRisikoKampfPruefungen(t *testing.T) {
	g, r := risikoTestSpiel(t, 2, "welt")
	g.Phase = risikoPhaseAngreifen
	g.AmZug = 0
	von := risikoGebieteVon(g, 0)[0]
	var nach string
	for _, n := range risikoGebietNach[von] {
		if g.Gebiete[n].Besitzer == 1 {
			nach = n
			break
		}
	}
	if nach == "" {
		t.Skip("keine feindliche Nachbarschaft in dieser Verteilung")
	}
	if _, err := risikoAngriff(g, 1, von, nach, r); err == nil {
		t.Fatal("Spieler 1 durfte für Spieler 0 angreifen")
	}
	if _, err := risikoAngriff(g, 0, nach, von, r); err == nil {
		t.Fatal("Angriff aus fremdem Gebiet ging durch")
	}
	g.Gebiete[von].Armeen = 1
	if _, err := risikoAngriff(g, 0, von, nach, r); err == nil {
		t.Fatal("Angriff mit einer Armee ging durch")
	}
	g.Gebiete[von].Armeen = 5
	if _, err := risikoAngriff(g, 0, von, "japan", r); err == nil {
		t.Fatal("Angriff über zwei Ozeane ging durch")
	}
	if err := risikoSetzeArmee(g, 1, von); err == nil {
		t.Fatal("Spieler 1 durfte in ein fremdes Gebiet setzen")
	}
}

func TestRisikoKampfVerluste(t *testing.T) {
	g, r := risikoTestSpiel(t, 2, "welt")
	g.Phase = risikoPhaseAngreifen
	g.AmZug = 0
	von := risikoGebieteVon(g, 0)[0]
	var nach string
	for _, n := range risikoGebietNach[von] {
		if g.Gebiete[n].Besitzer == 1 {
			nach = n
			break
		}
	}
	if nach == "" {
		t.Skip("keine feindliche Nachbarschaft")
	}
	g.Gebiete[von].Armeen, g.Gebiete[nach].Armeen = 6, 1
	kampf, err := risikoAngriff(g, 0, von, nach, r)
	if err != nil {
		t.Fatal(err)
	}
	if len(kampf.AW) > 3 || len(kampf.DW) > 2 {
		t.Fatalf("zu viele Würfel: %v %v", kampf.AW, kampf.DW)
	}
	if kampf.VerlustA+kampf.VerlustV != len(kampf.DW) && len(kampf.DW) != 0 {
		t.Fatalf("Verluste %d/%d passen nicht zu %v", kampf.VerlustA, kampf.VerlustV, kampf.DW)
	}
	if !kampf.Erobert || g.Gebiete[nach].Besitzer != 0 {
		t.Fatalf("Eroberung fehlt: %+v", kampf)
	}
	if g.Nachruecken == nil || g.Nachruecken.Max < 1 {
		t.Fatal("kein Nachrücken nach der Eroberung")
	}
	if err := risikoNachrueckenArmeen(g, 0, g.Nachruecken.Max); err != nil {
		t.Fatal(err)
	}
	if g.Nachruecken != nil {
		t.Fatal("Nachrücken blieb stehen")
	}
}

func TestRisikoWahrscheinlichkeit(t *testing.T) {
	if p := risikoSiegChance(2, 1); math.Abs(p-15.0/36.0) > 0.001 {
		t.Fatalf("Chance 2 gegen 1: %.4f, erwartet %.4f", p, 15.0/36.0)
	}
	if risikoSiegChance(1, 3) != 0 {
		t.Fatal("eine Armee kann nicht angreifen")
	}
	if risikoSiegChance(3, 0) != 1 {
		t.Fatal("ohne Verteidiger ist die Chance 1")
	}
	if p := risikoSiegChance(10, 1); p < 0.9 {
		t.Fatalf("10 gegen 1 sollte fast sicher sein: %.3f", p)
	}
	// Verteilung der Verlustpaare muss 1 ergeben.
	summe := 0.0
	for _, p := range risikoWurfVerteilung(3, 2) {
		summe += p
	}
	if math.Abs(summe-1) > 0.0001 {
		t.Fatalf("Wahrscheinlichkeiten summieren zu %.6f", summe)
	}
}

func TestRisikoKartenTausch(t *testing.T) {
	g, _ := risikoTestSpiel(t, 2, "welt")
	g.Phase = risikoPhaseVerstaerken
	g.AmZug = 0
	eigenes := risikoGebieteVon(g, 0)[0]
	g.Spieler[0].Hand = []RisikoKarte{
		{ID: "a", Sym: "joker"},
		{ID: "b", Sym: "joker"},
		{ID: "c", Gebiet: eigenes, Sym: "infanterie"},
	}
	poolVorher := g.Pool
	if _, err := risikoKartenTauschen(g, 0, []int{0, 1, 2}); err != nil {
		t.Fatal(err)
	}
	// Zwei Joker + eine Infanterie: Wert 4, +2 für das eigene Gebiet.
	if g.Pool != poolVorher+6 {
		t.Fatalf("Pool %d, erwartet %d", g.Pool, poolVorher+6)
	}
	if len(g.Spieler[0].Hand) != 0 || len(g.Ablage) != 3 {
		t.Fatalf("Hand %d, Ablage %d", len(g.Spieler[0].Hand), len(g.Ablage))
	}
	if g.KartenSatz != 1 {
		t.Fatalf("Kartensatz %d", g.KartenSatz)
	}
	// Ohne Karten geht nichts mehr.
	if _, err := risikoKartenTauschen(g, 0, []int{0, 1, 2}); err == nil {
		t.Fatal("Tausch ohne Karten ging durch")
	}
}

func TestRisikoKartenstapelNeuMischen(t *testing.T) {
	g, r := risikoTestSpiel(t, 2, "welt")
	g.Stapel = nil
	g.Ablage = []RisikoKarte{{ID: "x", Sym: "joker"}}
	if k := risikoZieheKarte(g, 0, r); k == nil || k.ID != "x" {
		t.Fatal("Ablage wurde nicht als neuer Stapel genommen")
	}
	if len(g.Ablage) != 0 {
		t.Fatal("Ablage blieb gefüllt")
	}
}

func TestRisikoSiegWeltherrschaft(t *testing.T) {
	g, r := risikoTestSpiel(t, 2, "welt")
	g.Phase = risikoPhaseAngreifen
	g.AmZug = 0
	for _, def := range risikoGebiete {
		g.Gebiete[def.ID].Besitzer = 0
		g.Gebiete[def.ID].Armeen = 1
	}
	ziel := ""
	for _, def := range risikoGebiete {
		for _, n := range def.Nach {
			if n != "" {
				ziel = def.ID
				g.Gebiete[ziel].Besitzer = 1
				break
			}
		}
		if ziel != "" {
			break
		}
	}
	g.Gebiete[ziel].Armeen = 1
	nachbar := risikoGebietNach[ziel][0]
	g.Gebiete[nachbar].Besitzer, g.Gebiete[nachbar].Armeen = 0, 20
	for i := 0; i < 50 && g.Status == risikoStatusAktiv; i++ {
		if g.Nachruecken != nil {
			_ = risikoNachrueckenArmeen(g, 0, g.Nachruecken.Max)
			continue
		}
		_, err := risikoAngriff(g, 0, nachbar, ziel, r)
		if err != nil {
			t.Fatalf("Angriff: %v", err)
		}
	}
	if g.Status != risikoStatusBeendet || g.Sieger != 0 {
		t.Fatalf("kein Sieg: Status %s, Sieger %d", g.Status, g.Sieger)
	}
	if g.SiegGrund == "" {
		t.Fatal("Sieg ohne Grund")
	}
}

func TestRisikoAusscheiden(t *testing.T) {
	g, r := risikoTestSpiel(t, 2, "welt")
	g.Phase = risikoPhaseAngreifen
	g.AmZug = 0
	// Spieler 1 bekommt genau ein Gebiet mit einer Armee.
	for _, def := range risikoGebiete {
		g.Gebiete[def.ID].Besitzer = 0
		g.Gebiete[def.ID].Armeen = 1
	}
	ziel := risikoGebiete[0].ID
	g.Gebiete[ziel].Besitzer, g.Gebiete[ziel].Armeen = 1, 1
	nachbar := risikoGebietNach[ziel][0]
	g.Gebiete[nachbar].Armeen = 10
	for i := 0; i < 20 && !g.Spieler[1].Ausgeschieden; i++ {
		if g.Nachruecken != nil {
			_ = risikoNachrueckenArmeen(g, 0, g.Nachruecken.Max)
		}
		if _, err := risikoAngriff(g, 0, nachbar, ziel, r); err != nil {
			t.Fatal(err)
		}
	}
	if !g.Spieler[1].Ausgeschieden {
		t.Fatal("Spieler 1 ist nicht ausgeschieden")
	}
	// Ein ausgeschiedener Spieler darf nichts mehr tun.
	if err := risikoSetzeArmee(g, 1, risikoGebieteVon(g, 0)[0]); err == nil {
		t.Fatal("ausgeschiedener Spieler durfte setzen")
	}
}

func TestRisikoZugWechsel(t *testing.T) {
	g, _ := risikoTestSpiel(t, 2, "welt")
	// Aufstellung abkürzen: Vorräte auf 0, dann Start des ersten Zuges.
	for k := range g.Spieler {
		g.Spieler[k].StartPool = 0
	}
	risikoAufstellungBeenden(g)
	if g.Phase != risikoPhaseVerstaerken || g.AmZug != 0 {
		t.Fatalf("nach der Aufstellung: %s, %d", g.Phase, g.AmZug)
	}
	if g.Pool != risikoVerstaerkung(g, 0) {
		t.Fatalf("Vorrat %d", g.Pool)
	}
	// Ohne Verteilen kein Phasenwechsel.
	if err := risikoEndeVerstaerken(g, 0); err == nil {
		t.Fatal("Phasenwechsel mit vollem Vorrat ging durch")
	}
	for g.Pool > 0 {
		if err := risikoSetzeArmee(g, 0, risikoGebieteVon(g, 0)[0]); err != nil {
			t.Fatal(err)
		}
	}
	if err := risikoEndeVerstaerken(g, 0); err != nil {
		t.Fatal(err)
	}
	if err := risikoEndeAngriff(g, 0); err != nil {
		t.Fatal(err)
	}
	if err := risikoZugEnde(g, 0); err != nil {
		t.Fatal(err)
	}
	if g.AmZug != 1 || g.Phase != risikoPhaseVerstaerken {
		t.Fatalf("nach Zugende: Spieler %d, Phase %s", g.AmZug, g.Phase)
	}
}

func TestRisikoSpeichernUndLaden(t *testing.T) {
	alt := risikoStaendeOrdner
	risikoStaendeOrdner = t.TempDir()
	defer func() { risikoStaendeOrdner = alt }()

	g, _ := risikoTestSpiel(t, 3, "welt")
	room := &Room{Code: "TG-TEST", Name: "Testraum", Risiko: g}
	risikoSpeichern(room)
	pfad := filepath.Join(risikoStaendeOrdner, "TG-TEST.json")
	if _, err := os.Stat(pfad); err != nil {
		t.Fatalf("kein Spielstand: %v", err)
	}
	for k := range rooms {
		if k == "TG-TEST" {
			delete(rooms, k)
		}
	}
	risikoStaendeLaden()
	geladen := rooms["TG-TEST"]
	if geladen == nil || geladen.Risiko == nil {
		t.Fatal("Spielstand wurde nicht geladen")
	}
	if len(geladen.Risiko.Gebiete) != len(risikoGebiete) || geladen.Risiko.ID != g.ID {
		t.Fatal("geladener Stand passt nicht")
	}
	delete(rooms, "TG-TEST")
	risikoStandWeg("TG-TEST")
	if _, err := os.Stat(pfad); !os.IsNotExist(err) {
		t.Fatal("Spielstand blieb liegen")
	}
}

// Gespeicherte Stände ohne fortsetzbare Partie dürfen beim Start nicht als
// Tisch zurückkommen: Eine Lobby blockiert den Raum dauerhaft, eine beendete
// Partie lässt weder Beitritt noch Revanche zu. Nur eine laufende Partie
// bleibt; sie wird über „rejoin“ fortgesetzt.
func TestRisikoStandOhneFortsetzungWirdVerworfen(t *testing.T) {
	alt := risikoStaendeOrdner
	risikoStaendeOrdner = t.TempDir()
	defer func() { risikoStaendeOrdner = alt }()
	defer func() {
		delete(rooms, "TG-LOBBY")
		delete(rooms, "TG-ENDE")
		delete(rooms, "TG-KLEIN")
		delete(rooms, "TG-LAUF")
	}()

	anlegen := func(code string, g *RisikoSpiel) string {
		risikoSpeichern(&Room{Code: code, Name: "Halle", Risiko: g})
		delete(rooms, code)
		pfad := risikoStandPfad(code)
		if _, err := os.Stat(pfad); err != nil {
			t.Fatalf("%s: kein Spielstand: %v", code, err)
		}
		return pfad
	}
	zweiSitze := func() *RisikoSpiel {
		g := risikoNeueLobby("anna", "Anna", 2)
		g.Spieler = append(g.Spieler, RisikoSpieler{ID: "ben", Name: "Ben", Team: -1})
		return g
	}

	lobbyPfad := anlegen("TG-LOBBY", zweiSitze())
	fertig := zweiSitze()
	fertig.Status = risikoStatusBeendet
	fertigPfad := anlegen("TG-ENDE", fertig)
	aktiv := zweiSitze()
	for i := range aktiv.Spieler {
		aktiv.Spieler[i].Bereit = true
	}
	if err := risikoStarten(aktiv, "anna", time.Now()); err != nil {
		t.Fatalf("Start fehlgeschlagen: %v", err)
	}
	anlegen("TG-LAUF", aktiv)

	// Auch eine umbenannte Datei muss weg sein: geräumt wird die Datei, die
	// gelesen wurde, nicht ein aus dem Code abgeleiteter Name.
	umbenannt := filepath.Join(risikoStaendeOrdner, "risiko-alt.json")
	if err := os.Rename(anlegen("TG-KLEIN", zweiSitze()), umbenannt); err != nil {
		t.Fatalf("umbenennen: %v", err)
	}

	// Alle Dateien liegen nebeneinander; ein Lauf räumt nur die unnützen ab.
	risikoStaendeLaden()

	for code, pfad := range map[string]string{
		"TG-LOBBY": lobbyPfad, "TG-ENDE": fertigPfad, "TG-KLEIN": umbenannt,
	} {
		if rooms[code] != nil {
			t.Fatalf("%s wurde geladen", code)
		}
		if _, err := os.Stat(pfad); !os.IsNotExist(err) {
			t.Fatalf("%s blieb als Datei liegen", code)
		}
	}
	geladen := rooms["TG-LAUF"]
	if geladen == nil || geladen.Risiko == nil || geladen.Risiko.Status != risikoStatusAktiv {
		t.Fatal("laufende Partie wurde beim Laden verworfen")
	}
}

func TestRisikoLobbyUndStart(t *testing.T) {
	alt := risikoStaendeOrdner
	risikoStaendeOrdner = t.TempDir()
	defer func() { risikoStaendeOrdner = alt }()

	rooms["TG-LOBBY"] = &Room{Code: "TG-LOBBY", Created: time.Now(), LastActive: time.Now(),
		Players: map[string]Player{}, Messages: []Message{}, Mutes: map[string]time.Time{},
		MsgTimes: map[string][]time.Time{}}
	defer delete(rooms, "TG-LOBBY")

	lobby := risikoNeueLobby("mensch", "Anna", 4)
	if lobby.Status != risikoStatusLobby || len(lobby.Spieler) != 1 {
		t.Fatal("Lobby falsch aufgebaut")
	}
	lobby.Spieler = append(lobby.Spieler, RisikoSpieler{
		ID: "bot-1", Name: "Toastbrot", Bot: true, Stufe: "schwer", Wesen: "kontinent", Bereit: true,
	})
	lobby.Spieler = append(lobby.Spieler, RisikoSpieler{ID: "m2", Name: "Ben"})
	risikoAufbau(lobby, rand.New(rand.NewSource(3)))
	if lobby.Status != risikoStatusAktiv || len(lobby.Gebiete) != 47 {
		t.Fatal("Start aus der Lobby fehlgeschlagen")
	}
	if !lobby.Spieler[1].Bot || lobby.Spieler[1].Name != "Toastbrot" {
		t.Fatal("Bot-Sitz ging verloren")
	}
}

func TestRisikoAufgeben(t *testing.T) {
	g := &RisikoSpiel{
		Status: risikoStatusAktiv, AmZug: 0, Phase: risikoPhaseAngreifen,
		Spieler: []RisikoSpieler{{ID: "anna", Name: "Anna"}, {ID: "ben", Name: "Ben"}},
		Gebiete: map[string]*RisikoGebiet{},
	}
	for _, id := range []string{"alaska", "alberta", "ontario"} {
		g.Gebiete[id] = &RisikoGebiet{Besitzer: 1, Armeen: 3}
	}
	g.Gebiete["peru"] = &RisikoGebiet{Besitzer: 0, Armeen: 3}
	if err := risikoAufgeben(g, 0); err != nil {
		t.Fatalf("aufgeben: %v", err)
	}
	if g.Status != risikoStatusBeendet || g.Sieger != 1 {
		t.Fatalf("nach dem Aufgeben: Status %q, Sieger %d", g.Status, g.Sieger)
	}
	if g.SiegGrund != "Anna gibt auf." {
		t.Fatalf("Grund: %q", g.SiegGrund)
	}
	if err := risikoAufgeben(g, 1); err == nil {
		t.Fatalf("zweites Aufgeben wurde angenommen")
	}
}

package main

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// leaveGameHandler beendet sofort alle Partien, in denen dieser Spieler sitzt.
// Der Spieler bleibt im Raum; verlassen wird ausschließlich das Spiel.
func leaveGameHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST erforderlich", http.StatusMethodNotAllowed)
		return
	}
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	var input struct {
		ID    string `json:"id"`
		Spiel string `json:"spiel"`
	}
	_ = json.NewDecoder(r.Body).Decode(&input)
	// Die Kennung kommt aus der geprüften Sitzung (withIdentity), nicht
	// aus dem Rumpf.
	id := kennung(r)
	spiel := strings.ToLower(strings.TrimSpace(input.Spiel))
	if spiel == "" {
		spiel = strings.ToLower(strings.TrimSpace(r.URL.Query().Get("spiel")))
	}
	if code == "" || id == "" {
		http.Error(w, "Spielraum oder Spieler fehlt", http.StatusBadRequest)
		return
	}

	mu.Lock()
	room := rooms[code]
	if room == nil {
		mu.Unlock()
		http.Error(w, "Spielraum nicht gefunden", http.StatusNotFound)
		return
	}
	room.cleanPlayers()
	player, ok := room.Players[id]
	if !ok {
		mu.Unlock()
		http.Error(w, "Bitte erneut dem Spielraum beitreten.", http.StatusForbidden)
		return
	}
	ende, links, text := room.abgangBeendenFuer(id, player.Name, "verlassen", spiel)
	if ende {
		room.LastActive = time.Now()
	}
	mu.Unlock()

	left := 0
	if links {
		left = 1
	}
	jsonResponse(w, map[string]any{"ok": true, "left": left, "ended": ende, "text": text})
}

// partie ist ein Eintrag in der Liste aller Partien eines Raums. Alles, was
// mit Abgängen zu tun hat, läuft über diese eine Liste – kein Spiel wird an
// zwei Stellen behandelt.
type partie struct {
	id   string
	name string
	// betroffen meldet, ob dieser Spieler in der Partie sitzt, und ob sie
	// danach zu Ende ist. Bei Tischen mit Sitzplatzverwaltung entfernt der
	// Aufruf zugleich den Platz; der Tisch kann mit genug Spielern weiterlaufen.
	betroffen func(id, name string) (drin, fertig bool)
	ende      func()
}

// partieKuerzel ordnet die abweichenden Anzeigenamen aus partien() der
// Kennung aus der Spieleliste zu. Alle übrigen Namen stimmen (ohne Rücksicht
// auf Groß-/Kleinschreibung) mit dem Register überein.
var partieKuerzel = map[string]string{
	"Paare":            "paare",
	"Streichholzspiel": "streichholzspiel",
	"Hold":             "hold",
	"Mau-Mau":          "maumau",
	"Schwimmen":        "schwimmen",
	"1x1":              "einsxeins",
	"Siebzehn":         "siebzehn",
	"Würfelspiel":      "wuerfel",
}

func partieKennung(name string) string {
	if id, ok := partieKuerzel[name]; ok {
		return id
	}
	liste, err := vertraege()
	if err == nil {
		for _, v := range liste {
			if strings.EqualFold(strings.TrimSpace(v.Name), strings.TrimSpace(name)) {
				return v.ID
			}
		}
	}
	return ""
}

func (p partie) passt(ziel string) bool {
	if ziel == "" || p.id == ziel {
		return true
	}
	if p.id == "wuerfel" {
		if ziel == "wuerfel" {
			return true
		}
		if api, ok := apiFuer(ziel); ok && api == "wuerfel" {
			return true
		}
	}
	return false
}

// partien listet alle Partien des Raums mit ihrer Abgangsregel.
func (r *Room) partien() []partie {
	// duell: zwei feste Kennungen – fehlt einer, ist die Partie vorbei.
	duell := func(name string, ids func() (string, string), ende func()) partie {
		return partie{
			name: name,
			betroffen: func(id, _ string) (bool, bool) {
				a, b := ids()
				return id != "" && (a == id || b == id), true
			},
			ende: ende,
		}
	}
	// sitz: Tisch mit Sitzplatzverwaltung.
	sitz := func(name string, weg func(id, name string) (bool, bool, int), ende func()) partie {
		return partie{
			name: name,
			betroffen: func(id, n string) (bool, bool) {
				drin, fertig, _ := weg(id, n)
				return drin, fertig
			},
			ende: ende,
		}
	}
	// ohneSitz: Tisch ohne sichere Sitzplatzverwaltung – endet ganz.
	ohneSitz := func(name string, ids func() []string, ende func()) partie {
		return partie{
			name:      name,
			betroffen: func(id, _ string) (bool, bool) { return enthaelt(ids(), id), true },
			ende:      ende,
		}
	}
	// mitID setzt die stabile Spiel-ID aus dem zentralen Register für eine
	// Partie, deren bisheriger Anzeigename davon abweicht. Der Name bleibt
	// für Meldungen erhalten; die übrigen Partien lösen ihre ID weiter über
	// partieKennung auf.
	mitID := func(id string, p partie) partie {
		p.id = id
		return p
	}

	liste := []partie{
		sitz("Risiko",
			func(id, n string) (bool, bool, int) {
				drin, fertig, anzahl := risikoSitzWeg(r.Risiko, id, n)
				// Bleibt die Lobby bestehen, muss der neue Stand sofort auf die
				// Platte – sonst käme nach einem Neustart der alte Sitz zurück.
				// Endet sie, räumt ende() die Datei ab.
				if drin && !fertig {
					risikoSpeichern(r)
				}
				return drin, fertig, anzahl
			},
			func() { r.Risiko = nil; risikoStandWeg(r.Code) }),
		ohneSitz("Das verrückte Labyrinth",
			func() []string { return syncIDs(r.Labyrinth) },
			func() { r.Labyrinth = nil }),
		ohneSitz("Mensch ärgere dich nicht",
			func() []string { return syncIDs(r.Maen) },
			func() { r.Maen = nil }),
		mitID("wuerfel", sitz("Würfelspiel",
			func(id, n string) (bool, bool, int) {
				if g := r.Wuerfel; g != nil {
					return wuerfelRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Wuerfel = nil })),
		duell("Tic Tac Toe",
			func() (string, string) {
				if g := r.TicTacToe; g != nil {
					return g.XID, g.OID
				}
				return "", ""
			},
			func() { r.TicTacToe = nil }),
		duell("Schere, Stein, Papier",
			func() (string, string) {
				if g := r.SSP; g != nil && len(g.Spieler) == 2 {
					return g.Spieler[0].ID, g.Spieler[1].ID
				}
				return "", ""
			},
			func() { r.SSP = nil }),
		duell("Kopf oder Zahl",
			func() (string, string) {
				if g := r.KopfOderZahl; g != nil && len(g.Spieler) == 2 {
					return g.Spieler[0].ID, g.Spieler[1].ID
				}
				return "", ""
			},
			func() { r.KopfOderZahl = nil }),
		duell("Wer ist es?",
			func() (string, string) {
				if g := r.WerIstEs; g != nil && len(g.Spieler) == 2 {
					return g.Spieler[0].ID, g.Spieler[1].ID
				}
				return "", ""
			},
			func() { r.WerIstEs = nil }),
		duell("SOS",
			func() (string, string) {
				if g := r.SOS; g != nil && len(g.Spieler) == 2 {
					return g.Spieler[0].ID, g.Spieler[1].ID
				}
				return "", ""
			},
			func() { r.SOS = nil }),
		duell("Vier gewinnt",
			func() (string, string) {
				if g := r.VierGewinnt; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.VierGewinnt = nil }),
		duell("Dame",
			func() (string, string) {
				if g := r.Dame; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Dame = nil }),
		mitID("paare", duell("Paare",
			func() (string, string) {
				if g := r.Paare; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Paare = nil })),
		duell("Käsekästchen",
			func() (string, string) {
				if g := r.Kaese; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Kaese = nil }),
		duell("Sim",
			func() (string, string) {
				if g := r.Sim; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Sim = nil }),
		duell("Kalaha",
			func() (string, string) {
				if g := r.Kalaha; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Kalaha = nil }),
		mitID("streichholzspiel", duell("Streichholzspiel",
			func() (string, string) {
				if g := r.Streichholz; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Streichholz = nil })),
		duell("Mühle",
			func() (string, string) {
				if g := r.Muehle; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Muehle = nil }),
		duell("Reversi",
			func() (string, string) {
				if g := r.Reversi; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Reversi = nil }),
		mitID("hold", duell("Hold",
			func() (string, string) {
				if g := r.Hold; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Hold = nil })),
		duell("Memory",
			func() (string, string) {
				if g := r.Memory; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Memory = nil }),
		duell("Mastermind",
			func() (string, string) {
				if g := r.Mastermind; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Mastermind = nil }),
		sitz("Skyjo",
			func(id, n string) (bool, bool, int) {
				return skyjoRemoveSeat(r.Skyjo, id, n)
			},
			func() { r.Skyjo = nil }),
		sitz("Rommé",
			func(id, n string) (bool, bool, int) {
				if g := r.Romme; g != nil {
					return rommeRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Romme = nil }),
		sitz("Canasta",
			func(id, n string) (bool, bool, int) {
				if g := r.Canasta; g != nil {
					return canastaRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Canasta = nil }),
		sitz("Bridge",
			func(id, n string) (bool, bool, int) {
				if g := r.Bridge; g != nil {
					return bridgeRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Bridge = nil }),
		sitz("Watten",
			func(id, n string) (bool, bool, int) {
				if g := r.Watten; g != nil {
					return wattenRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Watten = nil }),
		sitz("Binokel",
			func(id, n string) (bool, bool, int) {
				if g := r.Binokel; g != nil {
					return binokelRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Binokel = nil }),
		sitz("Cabo",
			func(id, n string) (bool, bool, int) {
				if g := r.Cabo; g != nil {
					return caboRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Cabo = nil }),
		sitz("Gaigel",
			func(id, n string) (bool, bool, int) {
				if g := r.Gaigel; g != nil {
					return gaigelRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Gaigel = nil }),
		sitz("Skat",
			func(id, n string) (bool, bool, int) {
				if g := r.Skat; g != nil {
					return skatRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Skat = nil }),
		sitz("Schafkopf",
			func(id, n string) (bool, bool, int) {
				if g := r.Schafkopf; g != nil {
					return schafkopfRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Schafkopf = nil }),
		sitz("Doppelkopf",
			func(id, n string) (bool, bool, int) {
				if g := r.Doppelkopf; g != nil {
					return doppelkopfRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Doppelkopf = nil }),
		duell("Schach",
			func() (string, string) {
				if g := r.Schach; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Schach = nil }),
		duell("Go",
			func() (string, string) {
				if g := r.Go; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Go = nil }),
		duell("Backgammon",
			func() (string, string) {
				if g := r.Backgammon; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Backgammon = nil }),
		duell("Tetris",
			func() (string, string) {
				if g := r.Tetris; g != nil {
					return g.RedID, g.BlueID
				}
				return "", ""
			},
			func() { r.Tetris = nil }),

		mitID("maumau", sitz("Mau-Mau",
			func(id, n string) (bool, bool, int) {
				if g := r.MauMau; g != nil {
					return maumauRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.MauMau = nil })),
		sitz("UNO",
			func(id, n string) (bool, bool, int) {
				if g := r.Uno; g != nil {
					return unoRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Uno = nil }),
		mitID("schwimmen", sitz("Schwimmen",
			func(id, n string) (bool, bool, int) {
				if g := r.Schwimmen; g != nil {
					return schwimmRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Schwimmen = nil })),
		sitz("Kniffel",
			func(id, n string) (bool, bool, int) {
				if g := r.Kniffel; g != nil {
					return kniffelRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Kniffel = nil }),
		sitz("10.000",
			func(id, n string) (bool, bool, int) {
				if g := r.ZehnTausend; g != nil {
					return zehnTausendRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.ZehnTausend = nil }),
		sitz("Lügen Mäxchen",
			func(id, n string) (bool, bool, int) {
				if g := r.Maexchen; g != nil {
					return mxRaus(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Maexchen = nil }),
		sitz("Chicago",
			func(id, n string) (bool, bool, int) {
				if g := r.Chicago; g != nil {
					return chRaus(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Chicago = nil }),
		sitz("Ship Captain Crew",
			func(id, n string) (bool, bool, int) {
				if g := r.ShipCrew; g != nil {
					return scRaus(g, id, n)
				}
				return false, false, 0
			},
			func() { r.ShipCrew = nil }),
		sitz("Halma",
			func(id, n string) (bool, bool, int) {
				if g := r.Halma; g != nil {
					return halmaRaus(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Halma = nil }),
		sitz("Minensucher",
			func(id, n string) (bool, bool, int) {
				if g := r.Minensucher; g != nil {
					return minensucherRaus(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Minensucher = nil }),
		sitz("15-Puzzle",
			func(id, n string) (bool, bool, int) {
				if g := r.Puzzle15; g != nil {
					return puzzle15Raus(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Puzzle15 = nil }),
		sitz("Sokoban",
			func(id, n string) (bool, bool, int) {
				if g := r.Sokoban; g != nil {
					return sokobanRaus(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Sokoban = nil }),
		sitz("Arschloch",
			func(id, n string) (bool, bool, int) {
				if g := r.Arschloch; g != nil {
					return arschlochRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Arschloch = nil }),
		sitz("Galgenmännchen",
			func(id, n string) (bool, bool, int) {
				if g := r.Galgen; g != nil {
					return galgenRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Galgen = nil }),
		duell("Bejeweled",
			func() (string, string) {
				if g := r.Bejeweled; g != nil {
					return g.HostID, g.GuestID
				}
				return "", ""
			},
			func() { r.Bejeweled = nil }),
		duell("Gecko Labyrinth",
			func() (string, string) {
				if g := r.GeckoLabyrinth; g != nil {
					return g.HostID, g.GuestID
				}
				return "", ""
			},
			func() { r.GeckoLabyrinth = nil }),
		duell("Gecko Dungeon Escape",
			func() (string, string) {
				if g := r.GeckoDungeon; g != nil {
					return g.HostID, g.GuestID
				}
				return "", ""
			},
			func() { r.GeckoDungeon = nil }),
		duell("SameGame",
			func() (string, string) {
				if g := r.SameGame; g != nil {
					return g.HostID, g.GuestID
				}
				return "", ""
			},
			func() { r.SameGame = nil }),
		duell("Sudoku",
			func() (string, string) {
				if g := r.Sudoku; g != nil {
					return g.HostID, g.GuestID
				}
				return "", ""
			},
			func() { r.Sudoku = nil }),
		sitz("Doodle Jump",
			func(id, n string) (bool, bool, int) {
				if g := r.Doodle; g != nil {
					return doodleRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Doodle = nil }),
		sitz("Scherzshow",
			func(id, n string) (bool, bool, int) {
				if g := r.Quiz; g != nil {
					return quizRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Quiz = nil }),
		sitz("Bingo",
			func(id, n string) (bool, bool, int) {
				if g := r.Bingo; g != nil {
					return bingoRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Bingo = nil }),
		sitz("Wortsuche",
			func(id, n string) (bool, bool, int) {
				if g := r.Wortsuche; g != nil {
					return wortsucheRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Wortsuche = nil }),
		sitz("Domino",
			func(id, n string) (bool, bool, int) {
				if g := r.Domino; g != nil {
					return dominoRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Domino = nil }),
		sitz("Schlangen und Leitern",
			func(id, n string) (bool, bool, int) {
				if g := r.Schlangen; g != nil {
					return schlangenRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Schlangen = nil }),
		sitz("GeckoClever",
			func(id, n string) (bool, bool, int) {
				if g := r.GeckoClever; g != nil {
					return geckocleverRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.GeckoClever = nil }),
		sitz("Pig",
			func(id, n string) (bool, bool, int) {
				if g := r.Pig; g != nil {
					return pigRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Pig = nil }),
		sitz("Ferkelspiel",
			func(id, n string) (bool, bool, int) {
				if g := r.Ferkel; g != nil {
					return ferkelRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Ferkel = nil }),
		sitz("Gänsespiel",
			func(id, n string) (bool, bool, int) {
				if g := r.Gaense; g != nil {
					return gaenseRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Gaense = nil }),
		mitID("einsxeins", sitz("1x1",
			func(id, n string) (bool, bool, int) {
				if g := r.Rechen; g != nil {
					return rechenRemoveSeat(g, id, n)
				}
				return false, false, 0
			},
			func() { r.Rechen = nil })),

		ohneSitz("Poker",
			func() []string {
				if g := r.Poker; g != nil {
					return idsVon(g.Spieler, func(p PokerSpieler) string { return p.ID })
				}
				return nil
			},
			func() { r.Poker = nil }),
		mitID("siebzehn", ohneSitz("Siebzehn",
			func() []string {
				if g := r.Siebzehn; g != nil {
					return idsVon(g.Spieler, func(p SiebzehnSpieler) string { return p.ID })
				}
				return nil
			},
			func() { r.Siebzehn = nil })),
		ohneSitz("Tron",
			func() []string {
				if g := r.Tron; g != nil {
					return idsVon(g.Spieler, func(p TronSpieler) string { return p.ID })
				}
				return nil
			},
			func() { r.Tron = nil }),
		ohneSitz("Game Boy",
			func() []string {
				if g := r.Dingbat; g != nil {
					return idsVon(g.Spieler, func(p C64Spieler) string { return p.ID })
				}
				return nil
			},
			func() { r.Dingbat = nil }),
		ohneSitz("C64",
			func() []string {
				if g := r.C64; g != nil {
					return idsVon(g.Spieler, func(p C64Spieler) string { return p.ID })
				}
				return nil
			},
			func() { r.C64 = nil }),
		ohneSitz("Bomberman",
			func() []string {
				if g := r.Bomberman; g != nil {
					return idsVon(g.Spieler, func(p BomberSpieler) string { return p.ID })
				}
				return nil
			},
			func() { r.Bomberman = nil }),
		sitz("Bubble Shooter",
			func(id, n string) (bool, bool, int) {
				return bubbleSitzWeg(r.Bubble, id, n)
			},
			func() { r.Bubble = nil }),
		ohneSitz("Snake",
			func() []string {
				if g := r.Snake; g != nil {
					return idsVon(g.Spieler, func(p SnakeSpieler) string { return p.ID })
				}
				return nil
			},
			func() { r.Snake = nil }),
		ohneSitz("Pong",
			func() []string {
				if g := r.Pong; g != nil {
					return idsVon(g.Spieler, func(p PongSpieler) string { return p.ID })
				}
				return nil
			},
			func() { r.Pong = nil }),
		ohneSitz("Gecko Volley",
			func() []string {
				if g := r.GeckoVolley; g != nil {
					return geckoIDs(g)
				}
				return nil
			},
			func() { r.GeckoVolley = nil }),
		ohneSitz("Gecko Reborn",
			func() []string {
				if g := r.GeckoReborn; g != nil {
					return geckoRebornIDs(g)
				}
				return nil
			},
			func() { r.GeckoReborn = nil }),
		ohneSitz("Gecko Runner",
			func() []string {
				if g := r.GeckoRunner; g != nil {
					return g.Spieler()
				}
				return nil
			},
			func() { r.GeckoRunner = nil }),
		ohneSitz("Flappy Bird",
			func() []string {
				if g := r.FlappyBird; g != nil {
					return g.Spieler()
				}
				return nil
			},
			func() { r.FlappyBird = nil }),
		ohneSitz("Airhockey",
			func() []string {
				if g := r.AirHockey; g != nil {
					return ahIDs(g)
				}
				return nil
			},
			func() { r.AirHockey = nil }),
		ohneSitz("Frogger",
			func() []string {
				if g := r.Frogger; g != nil {
					return g.Spieler()
				}
				return nil
			},
			func() { r.Frogger = nil }),
		ohneSitz("Pac-Man",
			func() []string {
				if g := r.Pacman; g != nil {
					return g.Spieler()
				}
				return nil
			},
			func() { r.Pacman = nil }),
		ohneSitz("Space Invaders",
			func() []string {
				if g := r.Invaders; g != nil {
					return g.Spieler()
				}
				return nil
			},
			func() { r.Invaders = nil }),
		ohneSitz("Arkanoid",
			func() []string {
				if g := r.Arkanoid; g != nil {
					return g.Spieler()
				}
				return nil
			},
			func() { r.Arkanoid = nil }),
		ohneSitz("Voigt Zone",
			func() []string {
				if g := r.Voigt; g != nil {
					return g.Spieler()
				}
				return nil
			},
			func() { r.Voigt = nil }),
		ohneSitz("Gecko Shooter",
			func() []string {
				if g := r.GeckoShooter; g != nil {
					return g.Spieler()
				}
				return nil
			},
			func() { r.GeckoShooter = nil }),
		ohneSitz("Gecko Wars",
			func() []string {
				if g := r.GeckoWars; g != nil {
					return geckoWarsIDs(g)
				}
				return nil
			},
			func() { r.GeckoWars = nil }),
		ohneSitz("Schiffe versenken",
			func() []string {
				if g := r.Schiffe; g != nil {
					return idsVon(g.Spieler, func(p SchiffeSpieler) string { return p.ID })
				}
				return nil
			},
			func() { r.Schiffe = nil }),
		ohneSitz("Sechsundsechzig",
			func() []string {
				if g := r.Sechsundsechzig; g != nil {
					return idsVon(g.Spieler, func(p SechsundsechzigSpieler) string { return p.ID })
				}
				return nil
			},
			func() { r.Sechsundsechzig = nil }),
	}
	// Die Partien mit abweichendem Anzeigenamen tragen ihre stabile Spiel-ID
	// bereits direkt; alle übrigen lösen sie über den Registernamen auf.
	for i := range liste {
		if liste[i].id == "" {
			liste[i].id = partieKennung(liste[i].name)
		}
	}
	return liste
}

// abgangBeenden löst alle Partien, in denen dieser Spieler sitzt. Es ist die
// einzige Stelle, an der Partien wegen eines Abgangs enden – gleich ob er
// ausdrücklich "Spiel verlassen" gedrückt hat (grund "verlassen"), ob seine
// Lebenszeichen ausgeblieben sind (grund "verbindung") oder ob alle wieder im
// Raum sind (grund "zurueck").
func (r *Room) abgangBeenden(id, name, grund string) (bool, string) {
	ende, _, text := r.abgangBeendenFuer(id, name, grund, "")
	return ende, text
}

// abgangBeendenFuer ist derselbe Abgang, optional nur für ein bestimmtes Spiel
// (ziel). Beim Spielwechsel oder „Schließen“ bleibt so eine zweite Partie
// unberührt. Rückgabe: Ende der Partie, ob der Spieler irgendwo entfernt wurde,
// und die Meldung für beendete Partien.
func (r *Room) abgangBeendenFuer(id, name, grund, ziel string) (bool, bool, string) {
	if id == "" {
		return false, false, ""
	}
	ziel = strings.ToLower(strings.TrimSpace(ziel))
	// Malen ist die gemeinsame Flaeche ohne Statusfeld. Gezieltes Schliessen
	// (spiel="malen") beendet sie fuer alle: Malbrett weg, offene Malen-Tische
	// weg. Ohne Ziel (Spieler verlaesst den Raum) bleibt die Flaeche fuer die
	// uebrigen bestehen; allePartienLoeschen raeumt sie beim leeren Raum ab.
	if ziel == "malen" {
		angebotWeg := false
		rest := r.Angebote[:0]
		for _, a := range r.Angebote {
			if a == nil {
				continue
			}
			if a.Game == "malen" {
				angebotWeg = true
				continue
			}
			rest = append(rest, a)
		}
		r.Angebote = rest
		if r.malenAktiv() {
			r.Mal = nil
			text := name + " beendet Malen."
			r.addMessage(Message{Text: text, System: true})
			r.LastActive = time.Now()
			r.imSpielVergessen()
			return true, true, text
		}
		if angebotWeg {
			r.LastActive = time.Now()
			return false, true, ""
		}
		return false, false, ""
	}
	var namen []string
	verlassen := false
	for _, p := range r.partien() {
		if ziel != "" && !p.passt(ziel) {
			continue
		}
		drin, fertig := p.betroffen(id, name)
		if !drin {
			continue
		}
		verlassen = true
		if fertig {
			p.ende()
			namen = append(namen, p.name)
		}
	}
	// Offene Tische dieses Spielers kann niemand mehr annehmen.
	angebotWeg := false
	if ziel == "" {
		angeboteVonSpieler(r, id)
	} else {
		angebotWeg = angeboteVonSpielerFuer(r, id, ziel)
	}
	if len(namen) == 0 {
		if verlassen || angebotWeg {
			r.LastActive = time.Now()
		}
		return false, verlassen || angebotWeg, ""
	}
	links := verlassen || angebotWeg

	// Beim Zurück-Knopf ist niemand gegangen – die Meldung nennt deshalb
	// keinen Spieler und keine Trennung. Hinweise entfallen: alle sind im Raum.
	if grund == "zurueck" {
		text := strings.Join(namen, ", ") + " beendet – niemand war mehr am Spielbrett."
		ereignis("Partie aufgelöst", r.Code, "", "niemand war mehr am Spielbrett: "+strings.Join(namen, ", "))
		r.addMessage(Message{Text: text, System: true})
		r.LastActive = time.Now()
		r.imSpielVergessen()
		return true, links, text
	}

	verb := "hat das Spiel verlassen"
	if grund == "verbindung" {
		verb = "hat die Verbindung verloren"
	}
	text := name + " " + verb + " – " + strings.Join(namen, ", ") + " beendet."
	switch grund {
	case "verbindung":
		ereignis("Partie aufgelöst", r.Code, name, "Verbindung fehlte: "+strings.Join(namen, ", "))
	default:
		ereignis("Partie aufgelöst", r.Code, name, "Spiel verlassen: "+strings.Join(namen, ", "))
	}
	r.addMessage(Message{Text: text, System: true})
	r.LastActive = time.Now()
	r.imSpielVergessen()

	// Wer danach in keiner Partie mehr sitzt, wird sofort herausgeführt.
	// Der Hinweis geht an genau diesen Spieler und wird beim Abholen gelöscht.
	for pid := range r.Players {
		if pid == id {
			continue
		}
		if !r.playerInGame(pid) {
			r.hinweisFuer(pid, text)
		}
	}
	return true, links, text
}

// spielerGeht nimmt einen Spieler aus dem Raum. Es ist die einzige Stelle, an
// der ein Platz verschwindet – gleich ob er den Tab geschlossen hat (grund
// "verlassen") oder ob seine Lebenszeichen ausgeblieben sind ("verbindung").
// Partien, offene Tische, Chatzeile, Besitzerrolle und der leere Raum werden
// hier gemeinsam aufgeräumt. Muss unter mu laufen.
func (r *Room) spielerGeht(id, grund string) bool {
	if id == "" {
		return false
	}
	p, ok := r.Players[id]
	if !ok {
		return false
	}
	// Diagnose ohne Geheimnisse: Wer seinen Platz verliert und warum.
	// Token und Sitzungskennung stehen bewusst nicht im Protokoll.
	was := "Verbindung fehlte"
	switch grund {
	case "verlassen":
		was = "hat den Raum verlassen"
	case "zurueck":
		was = "war nicht mehr am Spielbrett"
	}
	ereignis("Spielerplatz entfernt", r.Code, p.Name, was)
	// Partien dieses Spielers enden (mit Meldung im Chat), seine offenen
	// Tische verschwinden – beides in abgangBeenden, der einen Liste aller
	// Partien. Sitzt er in keiner, bleibt es bei der Chatzeile unten.
	r.abgangBeenden(id, p.Name, grund)
	delete(r.Players, id)
	jetzt := time.Now()
	// Mit Absender, damit der Name im Chat steht und angeklickt werden kann.
	r.addMessage(Message{
		Name:     p.Name,
		Text:     "verlässt den Raum.",
		Time:     uhrzeit(jetzt),
		SenderID: id,
		Gone:     true,
	})
	r.LastActive = jetzt
	// Die Besitzerrolle bleibt nicht an einem leeren Platz hängen: Sie geht an
	// den verbleibenden Spieler, der zuletzt etwas geschickt hat.
	if r.OwnerID == id {
		neuID, neuName := "", ""
		for pid := range r.Players {
			if neuID == "" || r.Players[pid].Last.After(r.Players[neuID].Last) {
				neuID, neuName = pid, r.Players[pid].Name
			}
		}
		r.OwnerID, r.OwnerName = neuID, neuName
		r.Name = roomTitle(neuName)
	}
	if len(r.Players) == 0 {
		if r.EmptySince.IsZero() {
			r.EmptySince = jetzt
		}
		// Wer den Tab schließt, lässt keine Partie zurück: Sie enden sofort, ein
		// eigener Raum verschwindet gleich mit. Nach einem Verbindungsabbruch
		// gilt weiter die Schonfrist (EmptySince), damit ein gesperrtes Handy
		// zurückkommen kann.
		if grund == "verlassen" {
			raumSchliessen(r.Code)
		}
		return true
	}
	r.EmptySince = time.Time{}
	return true
}

// allePartienLoeschen räumt einen Raum ohne Spieler vollständig auf – Partien
// und offene Tische. Eine leere Tischliste gehört dazu, sonst stünde danach
// noch ein Angebot, das niemand mehr annehmen kann.
func (r *Room) allePartienLoeschen() {
	for _, p := range r.partien() {
		p.ende()
	}
	r.Mal = nil
	r.Angebote = nil
}

// raumSchliessen nimmt einen Raum aus dem Register und räumt alles ab, was an
// ihm hängt: Partien, offene Tische, den automatischen Partieplan und offene
// Einladungen. Sonst blieben nach dem Verlassen des letzten Spielers ein Plan
// und Einladungen mit alten Kennungen zurück, die auf einen toten Raum zeigen.
// Der gemeinsame Hauptraum bleibt immer bestehen. Muss unter mu laufen.
func raumSchliessen(code string) {
	code = strings.ToUpper(strings.TrimSpace(code))
	if code == "" || code == mainRoomCode {
		return
	}
	if room := rooms[code]; room != nil {
		room.allePartienLoeschen()
		delete(rooms, code)
	}
	// Ein Plan ohne Raum kann nie mehr starten und hielte nur noch Kennungen.
	delete(autoPartien, code)
	for ziel, e := range einladungen {
		if e != nil && e.Raum == code {
			delete(einladungen, ziel)
		}
	}
}

// wegHandler nimmt die Meldung "mein Tab wird geschlossen" entgegen. Der
// Platz bleibt noch abgangFrist stehen, damit ein Neuladen nicht als Gehen
// gilt; danach räumt cleanPlayers ihn auf (gleicher Weg wie beim Timeout).
// Antwortet immer mit 200, damit ein geschlossener Tab nicht auf Fehlern hängt.
func wegHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST erforderlich", http.StatusMethodNotAllowed)
		return
	}
	code, id := raumAusKontext(r), kennung(r)
	if code == "" || id == "" {
		http.Error(w, "Spielraum oder Spieler fehlt", http.StatusBadRequest)
		return
	}
	gemerkt := false
	mu.Lock()
	if room := rooms[code]; room != nil {
		if p, ok := room.Players[id]; ok {
			p.WegSeit = time.Now()
			room.Players[id] = p
			room.LastActive = p.WegSeit
			gemerkt = true
		}
	}
	mu.Unlock()
	jsonResponse(w, map[string]any{"ok": true, "gemerkt": gemerkt})
}

// enthaelt meldet, ob die Kennung in der Liste steht.
func enthaelt(ids []string, id string) bool {
	for _, x := range ids {
		if x != "" && x == id {
			return true
		}
	}
	return false
}

// idsVon zieht die Kennungen aus einer Spielerliste.
func idsVon[T any](list []T, kennung func(T) string) []string {
	out := make([]string, 0, len(list))
	for _, e := range list {
		out = append(out, kennung(e))
	}
	return out
}

// imSpielHandler beantwortet die Frage "sitze ich noch in einer Partie?".
// Die Spielseiten fragen das im Hintergrund und gehen zurück in den Raum,
// sobald die eigene Partie vorbei ist – niemand wartet auf einen Mitspieler,
// der längst weg ist. Ein hinterlegter Hinweis erklärt dabei, warum.
func imSpielHandler(w http.ResponseWriter, r *http.Request) {
	code := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	imSpiel := false
	aktiv := ""
	hinweis := ""
	if id != "" {
		mu.Lock()
		if room := rooms[code]; room != nil {
			// Wer gerade auf einer Spielseite sitzt, ist da: das gilt als
			// Lebenszeichen. Ohne das würden Seiten ohne eigenen Takt (Schach,
			// Reversi) nach 150 s aus dem Raum fallen und ihre Partie verlieren.
			// Die Connector-Seite meldet sich mit seite=raum: sie hält den
			// Spieler im Raum, gilt aber nicht als lebende Spielseite.
			// seite=versteckt meldet einen Tab im Hintergrund: Lebenszeichen
			// ja, Spielseite nein – so bleibt eine eingefrorene Partie stehen.
			if p, ok := room.Players[id]; ok {
				seite := strings.TrimSpace(r.URL.Query().Get("seite"))
				jetzt := time.Now()
				merken := func(p *Player) {
					p.Last = jetzt
					if seite == "versteckt" {
						// Nur der erste Ruf beginnt die Phase; weitere versteckte Rufe
						// halten sie am Leben, ohne die Pause-Meldung zu verschieben.
						if p.Versteckt.IsZero() {
							p.VerstecktSeit = jetzt
						}
						p.Versteckt = jetzt
						return
					}
					if seite != "raum" {
						p.ImSpiel = jetzt
					}
					// Wieder sichtbar (oder zurück im Raum): die Pause ist vorbei.
					if !p.Versteckt.IsZero() {
						p.Versteckt = time.Time{}
						p.VerstecktSeit = time.Time{}
						p.PauseGemeldet = false
					}
				}
				merken(&p)
				room.Players[id] = p
				// Ein Tab ist in allen Räumen derselbe: Wer aus einer privaten Runde
				// in die Halle wechselt (oder umgekehrt), darf seine Partie dort
				// nicht verlieren, nur weil die Spielseite den anderen Raum meldet.
				// Deshalb gilt das Lebenszeichen der Spielseite auch für die
				// übrigen Mitgliedschaften.
				fuerAllePlaetze(id, func(andere *Room, platz *Player) {
					if andere.Code == room.Code {
						return
					}
					merken(platz)
				})
			}
			room.cleanPlayers()
			imSpiel = room.playerInGame(id)
			aktiv = room.aktivesSpiel(id)
			hinweis = room.hinweisNehmen(id)
		}
		mu.Unlock()
	}
	jsonResponse(w, map[string]any{"ok": true, "inGame": imSpiel, "aktiv": aktiv, "hinweis": hinweis})
}

// aktivesSpiel liefert die Kennung der Partie, die gerade läuft und in der
// dieser Spieler sitzt. Damit springt die Connector-Seite von selbst ins Spiel,
// sobald eine Einladung angenommen oder ein Tisch gestartet wurde.
func (r *Room) aktivesSpiel(id string) string {
	if wuerfelAktiv(r.Wuerfel, id) {
		// Die Würfelsammlung ist eine Partie, aber 18 Spiele: Die Seite sucht
		// das Spiel über seine Kennung (fenster, jule, …) und öffnet
		// dessen eigene Seite. "wuerfel" fände sie nicht – die Partie bliebe
		// unsichtbar (keine Zeile unter „Laufende Partien“, kein Fortsetzen).
		if r.Wuerfel != nil && r.Wuerfel.Spiel != "" {
			return r.Wuerfel.Spiel
		}
		return "wuerfel"
	}
	if g := r.Risiko; g != nil && g.Status == "active" {
		for _, p := range g.Spieler {
			if p.ID == id {
				return "risiko"
			}
		}
	}
	if g := r.Labyrinth; g != nil && g.Status == "active" {
		for _, p := range g.Spieler {
			if p.ID == id {
				return "labyrinth"
			}
		}
	}
	if g := r.Maen; g != nil && g.Status == "active" {
		for _, p := range g.Spieler {
			if p.ID == id {
				return "menschaerger"
			}
		}
	}
	zwei := func(name, status, a, b string) string {
		if status == "active" && (a == id || b == id) {
			return name
		}
		return ""
	}
	if g := r.TicTacToe; g != nil {
		if s := zwei("tictactoe", g.Status, g.XID, g.OID); s != "" {
			return s
		}
	}
	if g := r.SSP; g != nil && len(g.Spieler) == 2 {
		if s := zwei("ssp", g.Status, g.Spieler[0].ID, g.Spieler[1].ID); s != "" {
			return s
		}
	}
	if g := r.KopfOderZahl; g != nil && len(g.Spieler) == 2 {
		if s := zwei("kopfoderzahl", g.Status, g.Spieler[0].ID, g.Spieler[1].ID); s != "" {
			return s
		}
	}
	if g := r.WerIstEs; g != nil && len(g.Spieler) == wieMaxSpieler {
		if s := zwei("weristes", g.Status, g.Spieler[0].ID, g.Spieler[1].ID); s != "" {
			return s
		}
	}
	if g := r.SOS; g != nil && len(g.Spieler) == 2 {
		if s := zwei("sos", g.Status, g.Spieler[0].ID, g.Spieler[1].ID); s != "" {
			return s
		}
	}
	if g := r.VierGewinnt; g != nil {
		if s := zwei("viergewinnt", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Dame; g != nil {
		if s := zwei("dame", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Paare; g != nil {
		if s := zwei("paare", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Hold; g != nil {
		if s := zwei("hold", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Memory; g != nil {
		if s := zwei("memory", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Mastermind; g != nil {
		if s := zwei("mastermind", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Kaese; g != nil {
		if s := zwei("kaesekaestche", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Sim; g != nil {
		if s := zwei("sim", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Kalaha; g != nil {
		if s := zwei("kalaha", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Streichholz; g != nil {
		if s := zwei("streichholzspiel", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Muehle; g != nil {
		if s := zwei("muehle", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Reversi; g != nil {
		if s := zwei("reversi", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Hold; g != nil {
		if s := zwei("hold", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Skyjo; g != nil {
		if g.Status == "active" && g.indexVon(id) >= 0 {
			return "skyjo"
		}
	}
	if g := r.Romme; g != nil {
		if g.Status == "active" && g.sitz(id) >= 0 {
			return "romme"
		}
	}
	if g := r.Canasta; g != nil {
		if g.Status == "active" && g.sitz(id) >= 0 {
			return "canasta"
		}
	}
	if g := r.Bridge; g != nil {
		if g.Status == "active" && g.sitz(id) >= 0 {
			return "bridge"
		}
	}
	if g := r.Watten; g != nil {
		if g.Status == "active" && g.sitz(id) >= 0 {
			return "watten"
		}
	}
	if g := r.Binokel; g != nil {
		if g.Status == "active" && g.sitz(id) >= 0 {
			return "binokel"
		}
	}
	if g := r.Cabo; g != nil {
		if g.Status == "active" && g.sitz(id) >= 0 {
			return "cabo"
		}
	}
	if g := r.Gaigel; g != nil {
		if g.Status == "active" && g.sitz(id) >= 0 {
			return "gaigel"
		}
	}
	if g := r.Skat; g != nil {
		if g.Status == "active" && g.sitz(id) >= 0 {
			return "skat"
		}
	}
	if g := r.Schafkopf; g != nil {
		if g.Status == "active" && g.sitz(id) >= 0 {
			return "schafkopf"
		}
	}
	if g := r.Doppelkopf; g != nil {
		if g.Status == "active" && g.sitz(id) >= 0 {
			return "doppelkopf"
		}
	}
	if g := r.Schach; g != nil {
		if s := zwei("schach", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Go; g != nil {
		if s := zwei("go", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.Backgammon; g != nil {
		if s := zwei("backgammon", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	if g := r.MauMau; g != nil && g.Status == "active" {
		for _, p := range g.Players {
			if p.ID == id {
				return "maumau"
			}
		}
	}
	if g := r.Uno; g != nil && g.Status == "active" {
		for _, p := range g.Players {
			if p.ID == id {
				return "uno"
			}
		}
	}
	if g := r.Schwimmen; g != nil && g.Status == "active" {
		for _, p := range g.Players {
			if p.ID == id {
				return "schwimmen"
			}
		}
	}
	if g := r.Kniffel; g != nil && g.Status == "active" {
		for _, p := range g.Players {
			if p.ID == id {
				return "kniffel"
			}
		}
	}
	if g := r.ZehnTausend; g != nil && g.Status == "active" {
		for _, p := range g.Players {
			if p.ID == id {
				return "zehntausend"
			}
		}
	}
	if g := r.Maexchen; g != nil && g.Status == "active" {
		for _, p := range g.Players {
			if p.ID == id {
				return "maexchen"
			}
		}
	}
	if g := r.Chicago; g != nil && (g.Status == "active" || g.Status == "runde") {
		for _, p := range g.Players {
			if p.ID == id {
				return "chicago"
			}
		}
	}
	if g := r.ShipCrew; g != nil && (g.Status == "active" || g.Status == "runde") {
		for _, p := range g.Players {
			if p.ID == id {
				return "shipcrew"
			}
		}
	}
	if g := r.Halma; g != nil && g.Status == "active" {
		for _, p := range g.Spieler {
			if p.ID == id {
				return "halma"
			}
		}
	}
	if g := r.Minensucher; g != nil && g.Status == "active" {
		for _, p := range g.Spieler {
			if p.ID == id {
				return "minensucher"
			}
		}
	}
	if g := r.Puzzle15; g != nil && g.Status == "active" {
		for _, p := range g.Spieler {
			if p.ID == id {
				return "puzzle15"
			}
		}
	}
	if g := r.Sokoban; g != nil && g.Status == "active" {
		for _, p := range g.Spieler {
			if p.ID == id {
				return "sokoban"
			}
		}
	}
	if g := r.Bejeweled; g != nil && g.Status == bejeweledStatusActive {
		if bejeweledSitz(g, id) != nil {
			return "bejeweled"
		}
	}
	if g := r.GeckoLabyrinth; g != nil && g.Status == geckoLabyrinthStatusActive {
		if geckoLabyrinthSitz(g, id) != nil {
			return "geckolabyrinth"
		}
	}
	if g := r.GeckoDungeon; g != nil && g.Status == geckoDungeonStatusActive {
		if geckoDungeonSitz(g, id) != nil {
			return "geckodungeon"
		}
	}
	if g := r.SameGame; g != nil && g.Status == samegameStatusActive {
		if samegameSitz(g, id) != nil {
			return "samegame"
		}
	}
	if g := r.Sudoku; g != nil && g.Status == sudokuStatusActive {
		if sudokuSitz(g, id) != nil {
			return "sudoku"
		}
	}
	if g := r.Arschloch; g != nil && g.Status == "active" {
		for _, p := range g.Players {
			if p.ID == id {
				return "arschloch"
			}
		}
	}
	// Spiele, die in keiner Liste standen: Sie laufen, sobald ein Tisch
	// offen ist – also alles außer Einladung und Ende.
	laeuft := func(status string) bool {
		return status != "" && status != "invited" && status != "ende"
	}
	if g := r.Tetris; g != nil {
		if s := zwei("tetris", g.Status, g.RedID, g.BlueID); s != "" {
			return s
		}
	}
	fuerSitz := func(name string, status string, ids []string) string {
		if laeuft(status) && enthaelt(ids, id) {
			return name
		}
		return ""
	}
	if g := r.Poker; g != nil {
		if s := fuerSitz("poker", g.Status, idsVon(g.Spieler, func(p PokerSpieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.Tron; g != nil {
		if s := fuerSitz("tron", g.Status, idsVon(g.Spieler, func(p TronSpieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.Dingbat; g != nil {
		if s := fuerSitz("dingbat", g.Status, idsVon(g.Spieler, func(p C64Spieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.C64; g != nil {
		if s := fuerSitz("c64", g.Status, idsVon(g.Spieler, func(p C64Spieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.Bomberman; g != nil {
		if s := fuerSitz("bomberman", g.Status, idsVon(g.Spieler, func(p BomberSpieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.Bubble; g != nil {
		if s := fuerSitz("bubble", g.Status, idsVon(g.Spieler, func(p BubbleSpieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.Snake; g != nil {
		if s := fuerSitz("snake", g.Status, idsVon(g.Spieler, func(p SnakeSpieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.Pong; g != nil {
		if s := fuerSitz("pong", g.Status, idsVon(g.Spieler, func(p PongSpieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.GeckoVolley; g != nil {
		if s := fuerSitz("geckovolley", g.Status, idsVon(g.Spieler, func(p GeckoVolleySpieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.GeckoReborn; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "geckoreborn"
			}
		}
	}
	if g := r.GeckoRunner; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "geckorunner"
			}
		}
	}
	if g := r.FlappyBird; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "flappybird"
			}
		}
	}
	if g := r.AirHockey; g != nil && (g.Status == "spiel" || g.Status == "ende") {
		for _, p := range ahIDs(g) {
			if p == id {
				return "airhockey"
			}
		}
	}
	if g := r.Frogger; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "frogger"
			}
		}
	}
	if g := r.Pacman; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "pacman"
			}
		}
	}
	if g := r.Invaders; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "invaders"
			}
		}
	}
	if g := r.Arkanoid; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "arkanoid"
			}
		}
	}
	if g := r.Voigt; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "voigtzone"
			}
		}
	}
	if g := r.GeckoShooter; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "geckoshooter"
			}
		}
	}
	if g := r.GeckoShooter; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "geckoshooter"
			}
		}
	}
	if g := r.GeckoWars; g != nil && (g.Status == "spiel" || g.Status == "ergebnis") {
		for _, p := range g.Spieler() {
			if p == id {
				return "geckowars"
			}
		}
	}
	if g := r.Schiffe; g != nil {
		if s := fuerSitz("schiffe", g.Status, idsVon(g.Spieler, func(p SchiffeSpieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.Siebzehn; g != nil {
		if s := fuerSitz("siebzehn", g.Status, idsVon(g.Spieler, func(p SiebzehnSpieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.Sechsundsechzig; g != nil {
		if s := fuerSitz("sechsundsechzig", g.Status, idsVon(g.Spieler, func(p SechsundsechzigSpieler) string { return p.ID })); s != "" {
			return s
		}
	}
	if g := r.Galgen; g != nil {
		if s := fuerSitz("galgen", g.Status, galgenIDs(g)); s != "" {
			return s
		}
	}
	if g := r.Doodle; g != nil && g.Status == "spiel" {
		for _, p := range g.Spieler {
			if p.ID == id {
				return "doodlejump"
			}
		}
	}
	if g := r.Quiz; g != nil {
		if s := fuerSitz("quizshow", g.Status, quizIDs(g)); s != "" {
			return s
		}
	}
	if g := r.Bingo; g != nil {
		if s := fuerSitz("bingo", g.Status, bingoIDs(g)); s != "" {
			return s
		}
	}
	if g := r.Wortsuche; g != nil {
		if s := fuerSitz("wortsuche", g.Status, wortsucheIDs(g)); s != "" {
			return s
		}
	}
	if g := r.Domino; g != nil {
		if s := fuerSitz("domino", g.Status, dominoIDs(g)); s != "" {
			return s
		}
	}
	if g := r.Schlangen; g != nil {
		if s := fuerSitz("schlangen", g.Status, schlangenIDs(g)); s != "" {
			return s
		}
	}
	if g := r.GeckoClever; g != nil {
		if s := fuerSitz("geckoclever", g.Status, geckocleverIDs(g)); s != "" {
			return s
		}
	}
	if g := r.Pig; g != nil {
		if s := fuerSitz("pig", g.Status, pigIDs(g)); s != "" {
			return s
		}
	}
	if g := r.Ferkel; g != nil {
		if s := fuerSitz("ferkelspiel", g.Status, ferkelIDs(g)); s != "" {
			return s
		}
	}
	if g := r.Gaense; g != nil {
		if s := fuerSitz("gaensespiel", g.Status, gaenseIDs(g)); s != "" {
			return s
		}
	}
	if g := r.Rechen; g != nil && g.Status == "active" {
		for _, p := range g.Players {
			if p.ID == id {
				return "einsxeins"
			}
		}
	}
	return ""
}

// playerInGame prüft alle Partien des Raums auf diesen Spieler.
func (r *Room) playerInGame(id string) bool {
	if wuerfelSitzt(r.Wuerfel, id) {
		return true
	}
	if g := r.Dingbat; g != nil && c64Sitz(g, id) >= 0 {
		return true
	}
	if g := r.C64; g != nil && c64Sitz(g, id) >= 0 {
		return true
	}
	if g := r.Bejeweled; g != nil && bejeweledSitz(g, id) != nil {
		return true
	}
	if g := r.GeckoLabyrinth; g != nil && geckoLabyrinthSitz(g, id) != nil {
		return true
	}
	if g := r.GeckoDungeon; g != nil && geckoDungeonSitz(g, id) != nil {
		return true
	}
	if g := r.SameGame; g != nil && samegameSitz(g, id) != nil {
		return true
	}
	if g := r.Sudoku; g != nil && sudokuSitz(g, id) != nil {
		return true
	}
	if g := r.TicTacToe; g != nil && (g.XID == id || g.OID == id) {
		return true
	}
	if g := r.SSP; g != nil && g.sspSitz(id) >= 0 {
		return true
	}
	if g := r.KopfOderZahl; g != nil && g.kdzSitz(id) >= 0 {
		return true
	}
	if g := r.WerIstEs; g != nil && g.wieSitz(id) >= 0 {
		return true
	}
	if g := r.SOS; g != nil && g.sosSitz(id) >= 0 {
		return true
	}
	if g := r.VierGewinnt; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Dame; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Paare; g != nil && paareSpielerIndex(g, id) >= 0 {
		return true
	}
	if g := r.Kaese; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Sim; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Kalaha; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Streichholz; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Muehle; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Reversi; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Hold; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Memory; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Mastermind; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Skyjo; g != nil && g.indexVon(id) >= 0 {
		return true
	}
	if g := r.Romme; g != nil && g.sitz(id) >= 0 {
		return true
	}
	if g := r.Canasta; g != nil && g.sitz(id) >= 0 {
		return true
	}
	if g := r.Bridge; g != nil && g.sitz(id) >= 0 {
		return true
	}
	if g := r.Watten; g != nil && g.sitz(id) >= 0 {
		return true
	}
	if g := r.Binokel; g != nil && g.sitz(id) >= 0 {
		return true
	}
	if g := r.Cabo; g != nil && g.sitz(id) >= 0 {
		return true
	}
	if g := r.Gaigel; g != nil && g.sitz(id) >= 0 {
		return true
	}
	if g := r.Skat; g != nil && g.sitz(id) >= 0 {
		return true
	}
	if g := r.Schafkopf; g != nil && g.sitz(id) >= 0 {
		return true
	}
	if g := r.Doppelkopf; g != nil && g.sitz(id) >= 0 {
		return true
	}
	if g := r.Schach; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Go; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Backgammon; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	if g := r.Tetris; g != nil && (g.RedID == id || g.BlueID == id) {
		return true
	}
	// Kartenspiele mit Sitzliste: Ohne sie hielte sich die Spielseite für
	// „nicht im Spiel“ und schickte den Spieler nach wenigen Sekunden
	// zurück in den Raum, obwohl er noch am Tisch sitzt.
	sitzliste := []func() []string{
		func() []string {
			if g := r.Poker; g != nil {
				return idsVon(g.Spieler, func(p PokerSpieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.Tron; g != nil {
				return idsVon(g.Spieler, func(p TronSpieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.Dingbat; g != nil {
				return idsVon(g.Spieler, func(p C64Spieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.C64; g != nil {
				return idsVon(g.Spieler, func(p C64Spieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.Bomberman; g != nil {
				return idsVon(g.Spieler, func(p BomberSpieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.Bubble; g != nil {
				return idsVon(g.Spieler, func(p BubbleSpieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.Snake; g != nil {
				return idsVon(g.Spieler, func(p SnakeSpieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.Pong; g != nil {
				return idsVon(g.Spieler, func(p PongSpieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.GeckoVolley; g != nil {
				return idsVon(g.Spieler, func(p GeckoVolleySpieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.GeckoReborn; g != nil {
				return g.Spieler()
			}
			return nil
		},
		func() []string {
			if g := r.GeckoRunner; g != nil {
				return g.Spieler()
			}
			return nil
		},
		func() []string {
			if g := r.FlappyBird; g != nil {
				return g.Spieler()
			}
			return nil
		},
		func() []string {
			if g := r.AirHockey; g != nil {
				return ahIDs(g)
			}
			return nil
		},
		func() []string {
			if g := r.Frogger; g != nil {
				return g.Spieler()
			}
			return nil
		},
		func() []string {
			if g := r.Pacman; g != nil {
				return g.Spieler()
			}
			return nil
		},
		func() []string {
			if g := r.Invaders; g != nil {
				return g.Spieler()
			}
			return nil
		},
		func() []string {
			if g := r.Arkanoid; g != nil {
				return g.Spieler()
			}
			return nil
		},
		func() []string {
			if g := r.Voigt; g != nil {
				return g.Spieler()
			}
			return nil
		},
		func() []string {
			if g := r.GeckoShooter; g != nil {
				return g.Spieler()
			}
			return nil
		},
		func() []string {
			if g := r.GeckoWars; g != nil {
				return g.Spieler()
			}
			return nil
		},
		func() []string {
			if g := r.Schiffe; g != nil {
				return idsVon(g.Spieler, func(p SchiffeSpieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.Siebzehn; g != nil {
				return idsVon(g.Spieler, func(p SiebzehnSpieler) string { return p.ID })
			}
			return nil
		},
		func() []string {
			if g := r.Sechsundsechzig; g != nil {
				return idsVon(g.Spieler, func(p SechsundsechzigSpieler) string { return p.ID })
			}
			return nil
		},
	}
	// Risiko und Das verrückte Labyrinth: der Stand liegt beim Client, die
	// Sitze beim Server.
	if g := r.Risiko; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Labyrinth; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Maen; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	for _, liste := range sitzliste {
		if enthaelt(liste(), id) {
			return true
		}
	}
	if g := r.MauMau; g != nil {
		for _, p := range g.Players {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Uno; g != nil {
		for _, p := range g.Players {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Schwimmen; g != nil {
		for _, p := range g.Players {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Kniffel; g != nil {
		for _, p := range g.Players {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.ZehnTausend; g != nil {
		for _, p := range g.Players {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Maexchen; g != nil {
		for _, p := range g.Players {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Chicago; g != nil {
		for _, p := range g.Players {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.ShipCrew; g != nil {
		for _, p := range g.Players {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Halma; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Minensucher; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Puzzle15; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Sokoban; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Arschloch; g != nil {
		for _, p := range g.Players {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Galgen; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Doodle; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Quiz; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Bingo; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Wortsuche; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Domino; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Schlangen; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.GeckoClever; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Pig; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Ferkel; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Gaense; g != nil {
		for _, p := range g.Spieler {
			if p.ID == id {
				return true
			}
		}
	}
	if g := r.Rechen; g != nil {
		for _, p := range g.Players {
			if p.ID == id {
				return true
			}
		}
	}
	return false
}

// --- Tischspiele: einen Platz entfernen ------------------------------------
// Alle Helfer melden, ob der Spieler überhaupt dabei war, ob die Partie damit
// beendet ist und wie viele Spieler übrig bleiben.

func maumauRemoveSeat(g *MauMauGame, id, name string) (bool, bool, int) {
	idx := -1
	for i, p := range g.Players {
		if p.ID == id {
			idx = i
		}
	}
	if idx < 0 {
		return false, false, len(g.Players)
	}
	g.Players = append(g.Players[:idx], g.Players[idx+1:]...)
	if len(g.Players) < 2 {
		return true, true, len(g.Players)
	}
	if g.HostID == id {
		g.HostID = g.Players[0].ID
	}
	if g.Current > idx {
		g.Current--
	}
	if g.Current >= len(g.Players) {
		g.Current = 0
	}
	g.Drawn = nil
	g.DrawnSource = ""
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Players)) + " Spielern weiter."
	return true, false, len(g.Players)
}

func unoRemoveSeat(g *UnoGame, id, name string) (bool, bool, int) {
	idx := -1
	for i, p := range g.Players {
		if p.ID == id {
			idx = i
		}
	}
	if idx < 0 {
		return false, false, len(g.Players)
	}
	g.Players = append(g.Players[:idx], g.Players[idx+1:]...)
	if len(g.Players) < 2 {
		return true, true, len(g.Players)
	}
	if g.HostID == id {
		g.HostID = g.Players[0].ID
	}
	if g.Current > idx {
		g.Current--
	}
	if g.Current >= len(g.Players) {
		g.Current = 0
	}
	g.Drawn = nil
	g.Challenge = nil
	if g.Phase == "chooseColor" || g.Phase == "challenge" {
		g.Phase = "playing"
	}
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Players)) + " Spielern weiter."
	return true, false, len(g.Players)
}

func schwimmRemoveSeat(g *SchwimmenGame, id, name string) (bool, bool, int) {
	idx := schwimmSeat(g, id)
	if idx < 0 {
		return false, false, len(g.Players)
	}
	g.Players = append(g.Players[:idx], g.Players[idx+1:]...)
	if len(g.Players) < 2 {
		return true, true, len(g.Players)
	}
	if g.HostID == id {
		g.HostID = g.Players[0].ID
	}
	if g.Current > idx {
		g.Current--
	}
	if g.Current >= len(g.Players) {
		g.Current = 0
	}
	if g.Phase == "playing" && g.Players[g.Current].Out {
		g.Current = schwimmNext(g, g.Current)
	}
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Players)) + " Spielern weiter."
	return true, false, len(g.Players)
}

func kniffelRemoveSeat(g *KniffelGame, id, name string) (bool, bool, int) {
	idx := -1
	for i, p := range g.Players {
		if p.ID == id {
			idx = i
		}
	}
	if idx < 0 {
		return false, false, len(g.Players)
	}
	g.Players = append(g.Players[:idx], g.Players[idx+1:]...)
	if len(g.Players) < 2 {
		return true, true, len(g.Players)
	}
	if g.HostID == id {
		g.HostID = g.Players[0].ID
	}
	if g.Current > idx {
		g.Current--
	}
	if g.Current >= len(g.Players) {
		g.Current = 0
	}
	g.Dice = nil
	g.Rolls = 0
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Players)) + " Spielern weiter."
	return true, false, len(g.Players)
}

func arschlochRemoveSeat(g *ArschlochGame, id, name string) (bool, bool, int) {
	idx := arschSeat(g, id)
	if idx < 0 {
		return false, false, len(g.Players)
	}
	rank := g.Players[idx].Rank
	g.Players = append(g.Players[:idx], g.Players[idx+1:]...)
	if len(g.Players) < 2 {
		return true, true, len(g.Players)
	}
	if g.HostID == id {
		g.HostID = g.Players[0].ID
	}
	// Plätze nachrücken lassen, damit die Rangfolge lückenlos bleibt.
	if rank > 0 {
		for _, p := range g.Players {
			if p.Rank > rank {
				p.Rank--
			}
		}
	}
	if g.TrickSeat == idx {
		g.Trick = nil
		g.TrickRank = 0
		g.TrickSeat = -1
	}
	if g.TrickSeat > idx {
		g.TrickSeat--
	}
	if g.Current > idx {
		g.Current--
	}
	if g.Current >= len(g.Players) {
		g.Current = 0
	}
	g.Note = name + " ist raus – es geht mit " + strconv.Itoa(len(g.Players)) + " Spielern weiter."
	return true, false, len(g.Players)
}

package main

// Mensch ärgere dich nicht: Das Regelwerk liegt hier, nicht im Browser.
//
// Bis zum 28.11.2026 nahm /api/maensync jeden vollständigen Stand aus dem
// Browser an. Der Server prüfte nur, wer am Zug ist, nicht was gezogen wurde –
// ein manipulierter oder veralteter Stand konnte Figuren versetzen, Gegner
// zurückschlagen oder eine Partie beenden. Seit diesem Umbau würfelt und zieht
// der Server; der Browser schickt nur die Absichten "wurf" und "figur".
//
// Die Offline-Partie in menschaerger.html bleibt unverändert und rechnet
// weiterhin selbst. Online spiegelt sie ausschließlich den Stand, den dieser
// Server führt (menschaerger-fern.js). Damit gibt es eine Regelquelle je
// Betriebsart und keinen zweiten, ungeprüften Schreibweg.

import (
	"encoding/json"
	"errors"
	"strconv"
)

type maenFigurStand struct {
	Farbe   string `json:"farbe"`
	Name    string `json:"name"`
	Mensch  bool   `json:"mensch"`
	Figuren []int  `json:"figuren"` // -1 = Haus, 0..39 Rundweg, 40..43 Zielfelder
}

type maenStand struct {
	Spieler     []maenFigurStand `json:"spieler"`
	AmZug       int              `json:"amZug"`
	Wurf        int              `json:"wurf"`
	LetzterWurf int              `json:"letzterWurf"`
	Versuche    int              `json:"versuche"`
	Zusatz      bool             `json:"zusatz"`
	Tick        int              `json:"tick"`
	Beendet     bool             `json:"beendet"`
	Sieger      int              `json:"sieger"`
}

type maenZug struct {
	Figur int
	Ziel  int
}

var maenStartFeld = map[string]int{"green": 0, "yellow": 10, "blue": 20, "red": 30}

func maenFarben(anzahl int) []string {
	switch anzahl {
	case 3:
		return []string{"red", "green", "yellow"}
	case 4:
		return []string{"red", "green", "yellow", "blue"}
	}
	return []string{"red", "yellow"}
}

func maenFeldVon(z *maenStand, spieler, fortschritt int) int {
	farbe := z.Spieler[spieler].Farbe
	return (maenStartFeld[farbe] + fortschritt) % 40
}

// maenZuege liefert alle regelkonformen Züge. Die Regeln entsprechen der
// Offline-Partie: heraus nur mit einer Sechs, überspringen erlaubt, eigene
// Figuren dürfen nicht auf demselben Feld stehen, Zielfelder 40..43 zählen
// einzeln, und solange Figuren im Haus warten, muss das A-Feld geräumt werden.
func maenZuege(z *maenStand, spieler, wurf int) []maenZug {
	if z == nil || wurf < 1 || wurf > 6 || spieler < 0 || spieler >= len(z.Spieler) {
		return nil
	}
	p := z.Spieler[spieler]
	var liste []maenZug
	for i, wert := range p.Figuren {
		var ziel int
		if wert < 0 {
			if wurf != 6 {
				continue
			}
			ziel = 0
		} else {
			ziel = wert + wurf
			if ziel > 43 {
				continue
			}
		}
		belegt := false
		for j, eigen := range p.Figuren {
			if j != i && eigen >= 0 && eigen == ziel {
				belegt = true
				break
			}
		}
		if belegt {
			continue
		}
		liste = append(liste, maenZug{Figur: i, Ziel: ziel})
	}
	hatHaus := false
	for _, wert := range p.Figuren {
		if wert < 0 {
			hatHaus = true
			break
		}
	}
	if hatHaus {
		var raus, aufA *maenZug
		for i := range liste {
			if raus == nil && p.Figuren[liste[i].Figur] < 0 {
				raus = &liste[i]
			}
			if aufA == nil && p.Figuren[liste[i].Figur] == 0 {
				aufA = &liste[i]
			}
		}
		if wurf == 6 && raus != nil {
			return []maenZug{*raus}
		}
		if aufA != nil {
			return []maenZug{*aufA}
		}
	}
	return liste
}

func maenStandLesen(g *SyncGame) (*maenStand, error) {
	if g == nil || len(g.Stand) == 0 {
		return nil, errors.New("Die Partie hat noch keinen Stand.")
	}
	var z maenStand
	if err := json.Unmarshal(g.Stand, &z); err != nil {
		return nil, errors.New("Der Spielstand ist beschädigt.")
	}
	if len(z.Spieler) < 2 {
		return nil, errors.New("Die Partie hat keine Spieler.")
	}
	return &z, nil
}

func maenStandSchreiben(g *SyncGame, z *maenStand) {
	if g == nil || z == nil {
		return
	}
	roh, err := json.Marshal(z)
	if err != nil {
		return
	}
	g.Stand = roh
	g.Current = z.AmZug
	g.Version++
	if z.Beendet {
		g.Status = "finished"
		g.Sieger = z.Sieger
		if z.Sieger >= 0 && z.Sieger < len(g.Spieler) {
			g.Note = g.Spieler[z.Sieger].Name + " gewinnt."
		}
	}
}

// maenStarten baut den verbindlichen Anfangsstand aus den Sitzen. Aufgerufen
// von syncHandler nach create/bot/start; die Sitze sind zu diesem Zeitpunkt
// sortiert und vollständig.
func maenStarten(g *SyncGame) error {
	if g == nil || len(g.Spieler) < 2 || len(g.Spieler) > 4 {
		return errors.New("Mensch ärgere dich nicht braucht zwei bis vier Sitze.")
	}
	farben := maenFarben(len(g.Spieler))
	z := &maenStand{Sieger: -1, LetzterWurf: 0}
	for i, s := range g.Spieler {
		fig := []int{-1, -1, -1, -1}
		z.Spieler = append(z.Spieler, maenFigurStand{
			Farbe: farben[i], Name: s.Name, Mensch: !s.Bot, Figuren: fig,
		})
	}
	g.Status = "active"
	g.ZugNr = 1
	g.Sieger = -1
	g.Current = 0
	g.Note = "Los geht's – " + g.Spieler[0].Name + " würfelt."
	roh, err := json.Marshal(z)
	if err != nil {
		return err
	}
	g.Stand = roh
	g.Version++
	return nil
}

func maenWeiter(z *maenStand) {
	if z == nil || len(z.Spieler) == 0 {
		return
	}
	z.AmZug = (z.AmZug + 1) % len(z.Spieler)
	z.Wurf = 0
	z.Versuche = 0
	z.Zusatz = false
}

// maenWurf würfelt für den Spieler am Zug. Gibt es keinen Zug, wird – wie im
// Offline-Spiel – bis zu dreimal neu gewürfelt, solange noch keine Figur auf
// dem Weg oder im Ziel steht; danach ist der Nächste dran.
func maenWurf(g *SyncGame, z *maenStand, augen int) error {
	if z == nil || z.Beendet {
		return errors.New("Die Partie ist beendet.")
	}
	if augen < 1 || augen > 6 {
		return errors.New("Ungültiger Würfelwurf.")
	}
	if z.Wurf != 0 {
		return errors.New("Es liegt schon ein Wurf vor – bitte eine Figur wählen.")
	}
	p := z.Spieler[z.AmZug]
	z.LetzterWurf = augen
	liste := maenZuege(z, z.AmZug, augen)
	if len(liste) == 0 {
		// Drei Würfe gibt es nur, solange keine eigene Figur auf der Laufbahn
		// steht (0..39). Figuren auf der Zielstraße (40..43) ändern daran
		// nichts – früher sperrten sie die Wiederholung, sobald zwei oder drei
		// Figuren im Ziel lagen.
		aufBahn := false
		for _, wert := range p.Figuren {
			if wert >= 0 && wert <= 39 {
				aufBahn = true
			}
		}
		if augen != 6 && !aufBahn && !z.Zusatz {
			z.Versuche++
			if z.Versuche < 3 {
				g.Note = p.Name + " würfelt " + strconv.Itoa(augen) + " – noch " +
					strconv.Itoa(3-z.Versuche) + " Versuch."
				return nil
			}
		}
		g.Note = p.Name + " würfelt " + strconv.Itoa(augen) + " – kein Zug, der Nächste."
		maenWeiter(z)
		return nil
	}
	z.Wurf = augen
	if augen == 6 {
		z.Versuche = 0
	}
	g.Note = p.Name + " würfelt " + strconv.Itoa(augen) + " – Figur wählen."
	return nil
}

func maenZiehen(g *SyncGame, z *maenStand, figur int) error {
	if z == nil || z.Beendet {
		return errors.New("Die Partie ist beendet.")
	}
	if z.Wurf == 0 {
		return errors.New("Bitte zuerst würfeln.")
	}
	if figur < 0 || figur > 3 {
		return errors.New("Ungültige Figur.")
	}
	liste := maenZuege(z, z.AmZug, z.Wurf)
	zug := -1
	for _, k := range liste {
		if k.Figur == figur {
			zug = k.Ziel
			break
		}
	}
	if zug < 0 {
		return errors.New("Diese Figur kann nicht ziehen.")
	}
	p := &z.Spieler[z.AmZug]
	p.Figuren[figur] = zug
	z.Tick++

	// Schlagen: nur auf dem Rundweg, nie in den Zielfeldern.
	if zug <= 39 {
		feld := maenFeldVon(z, z.AmZug, zug)
		for oi := range z.Spieler {
			if oi == z.AmZug {
				continue
			}
			for fi, wert := range z.Spieler[oi].Figuren {
				if wert >= 0 && wert <= 39 && maenFeldVon(z, oi, wert) == feld {
					z.Spieler[oi].Figuren[fi] = -1
				}
			}
		}
	}

	fertig := true
	for _, wert := range p.Figuren {
		if wert < 40 {
			fertig = false
			break
		}
	}
	if fertig {
		z.Beendet = true
		z.Sieger = z.AmZug
		z.Wurf = 0
		g.Note = p.Name + " bringt alle vier Figuren ins Ziel und gewinnt."
		maenStandSchreiben(g, z)
		return nil
	}

	if z.Wurf == 6 {
		z.Wurf = 0
		z.Zusatz = true
		z.Versuche = 0
		g.Note = p.Name + " zieht Figur " + strconv.Itoa(figur+1) + " – Sechs, noch einmal."
	} else {
		zugText := " zieht Figur " + strconv.Itoa(figur+1)
		if zug >= 40 {
			zugText += " ins Ziel"
		}
		maenWeiter(z)
		g.Note = p.Name + zugText + "."
	}
	return nil
}

// maenBotWahl gewinnt aus den regelkonformen Zügen. Die Stufen unterscheiden
// sich sichtbar: leicht spielt gelegentlich absichtlich nicht den besten Zug,
// mittel bewertet mit Streuung, schwer nimmt den besten Zug ohne Zufall.
func maenBotWahl(z *maenStand, liste []maenZug, stufe string) int {
	if len(liste) == 0 {
		return -1
	}
	stufe = botStufe(stufe)
	if stufe == botLeicht {
		var schlag []maenZug
		for _, k := range liste {
			if k.Ziel <= 39 {
				feld := maenFeldVon(z, z.AmZug, k.Ziel)
			suche:
				for oi := range z.Spieler {
					if oi == z.AmZug {
						continue
					}
					for _, wert := range z.Spieler[oi].Figuren {
						if wert >= 0 && wert <= 39 && maenFeldVon(z, oi, wert) == feld {
							schlag = append(schlag, k)
							break suche
						}
					}
				}
			}
		}
		if len(schlag) > 0 && botZufall().Intn(100) < 70 {
			return schlag[botZufall().Intn(len(schlag))].Figur
		}
		return liste[botZufall().Intn(len(liste))].Figur
	}
	beste, bestePunkte := liste[0].Figur, -1<<30
	for _, k := range liste {
		p := z.Spieler[z.AmZug]
		vorher := p.Figuren[k.Figur]
		punkte := k.Ziel * 2
		if k.Ziel >= 40 {
			punkte += 220
		}
		if vorher < 0 {
			punkte += 90
		}
		if k.Ziel <= 39 {
			feld := maenFeldVon(z, z.AmZug, k.Ziel)
			for oi := range z.Spieler {
				if oi == z.AmZug {
					continue
				}
				for _, wert := range z.Spieler[oi].Figuren {
					if wert >= 0 && wert <= 39 && maenFeldVon(z, oi, wert) == feld {
						punkte += 320
					}
				}
			}
		}
		if stufe == botMittel {
			punkte += botZufall().Intn(25)
		}
		if punkte > bestePunkte {
			beste, bestePunkte = k.Figur, punkte
		}
	}
	return beste
}

// maenBotTreiben lässt alle aufeinanderfolgenden Computersitze spielen, bis
// ein Mensch am Zug ist oder die Partie endet. Wird bei jedem GET aufgerufen,
// damit eine Partie auch ohne geöffnete Browserseite weiterläuft.
func maenBotTreiben(g *SyncGame) {
	if g == nil || g.Status != "active" || len(g.Spieler) == 0 {
		return
	}
	z, err := maenStandLesen(g)
	if err != nil || z.Beendet {
		return
	}
	for schritt := 0; schritt < 200; schritt++ {
		if z.Beendet {
			break
		}
		if z.AmZug < 0 || z.AmZug >= len(z.Spieler) {
			break
		}
		if z.Spieler[z.AmZug].Mensch {
			break
		}
		if z.Wurf == 0 {
			if err := maenWurf(g, z, botZufall().Intn(6)+1); err != nil {
				break
			}
		} else {
			liste := maenZuege(z, z.AmZug, z.Wurf)
			figur := maenBotWahl(z, liste, g.BotStufe)
			if figur < 0 {
				z.Wurf = 0
				maenWeiter(z)
			} else if err := maenZiehen(g, z, figur); err != nil {
				z.Wurf = 0
				maenWeiter(z)
			}
		}
	}
	maenStandSchreiben(g, z)
}

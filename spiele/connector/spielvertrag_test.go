package main

import (
	"reflect"
	"testing"
)

// Der Vertrag muss für jedes registrierte Spiel vollständig und widerspruchsfrei
// sein – sonst kann Einladung oder Spielstart nicht generisch arbeiten.
func TestVertragVollstaendig(t *testing.T) {
	liste, err := vertraege()
	if err != nil {
		t.Fatalf("Spielverträge nicht lesbar: %v", err)
	}
	if len(liste) < 60 {
		t.Fatalf("nur %d Spiele im Vertrag", len(liste))
	}
	gesehen := map[string]bool{}
	for _, v := range liste {
		if v.ID == "" || v.API == "" || v.Pfad == "" || v.Name == "" {
			t.Errorf("unvollständiger Eintrag: %+v", v)
		}
		if gesehen[v.ID] {
			t.Errorf("doppelte Kennung: %s", v.ID)
		}
		gesehen[v.ID] = true
		if !profilGueltig(v.Profil) {
			t.Errorf("%s: unbekanntes Profil %q", v.ID, v.Profil)
		}
		if !eintrittGueltig(v.Eintritt) {
			t.Errorf("%s: unbekannte Eintrittsart %q", v.ID, v.Eintritt)
		}
		if v.Min < 1 || (v.Max > 0 && v.Max < v.Min) {
			t.Errorf("%s: Spielerzahl %d–%d unplausibel", v.ID, v.Min, v.Max)
		}
		if len(v.Aktionen) == 0 {
			t.Errorf("%s: keine Aktionen", v.ID)
		}
	}
}

// Kennung und API müssen zu der Tabelle passen, mit der die Spiel-APIs
// tatsächlich geroutet werden.
func TestVertragVollstaendigBleibt(t *testing.T) {
	for _, v := range mussVertraege(t) {
		if v.ID == "" || v.API == "" {
			t.Errorf("Vertrag ohne Kennung oder API: %+v", v)
		}
		if api, ok := apiFuer(v.ID); !ok || api != v.API {
			t.Errorf("%s: apiFuer liefert %q (ok=%v), Vertrag %q", v.ID, api, ok, v.API)
		}
		if name := nameFuer(v.ID); name != v.Name {
			t.Errorf("%s: nameFuer liefert %q, Vertrag %q", v.ID, name, v.Name)
		}
	}
}

// Die Eintrittsart wird zu Aufrufen der Spiel-API. Das ist der einzige Ort,
// an dem eine neue Eintrittsart entsteht – Raum, Übertragung und Seite bleiben.
func TestEintrittsschritte(t *testing.T) {
	ids := []string{"a", "b"}
	einladung := vertragMit(t, "muehle")
	schritte := Eintrittsschritte(einladung, ids)
	if hatStart(schritte) {
		t.Errorf("mühle: eigene Einladung darf keinen Start aufrufen: %+v", schritte)
	}
	if len(schritte) != 2 || schritte[0].Aktion != "invite" || schritte[0].Zusatz["toId"] != "b" {
		t.Errorf("mühle: Einladungsschritte %+v", schritte)
	}
	if schritte[1].Aktion != "accept" || schritte[1].Wer != "gast" {
		t.Errorf("mühle: zweiter Schritt %+v, erwartet accept vom Gast", schritte[1])
	}
	if Eintrittsschritte(einladung, []string{"a"}) != nil {
		t.Errorf("mühle: ohne Gast darf kein Eintritt geplant werden")
	}

	gemeinsam := vertragMit(t, "malen")
	schritte = Eintrittsschritte(gemeinsam, ids)
	if len(schritte) != 1 || schritte[0].Aktion != "join" || hatStart(schritte) {
		t.Errorf("malen: %+v, erwartet nur join", schritte)
	}
}

// vertragMit liest einen Vertrag oder beendet den Test.
func vertragMit(t *testing.T, spiel string) Spielvertrag {
	t.Helper()
	v, ok := vertragFuer(spiel)
	if !ok {
		t.Fatalf("%s fehlt im Spielvertrag", spiel)
	}
	return v
}

// Die Eintrittsart bestimmt, welche Aktionen der Connector selbst aufruft.
func TestVertragAktionenJeEintritt(t *testing.T) {
	standard := map[string]bool{"create": true, "join": true, "start": true}
	for _, v := range []struct{ eintritt, aktion string }{
		{"standard", "create"}, {"standard", "start"},
		{"einladung", "invite"}, {"einladung", "accept"},
		{"gemeinsam", "join"},
	} {
		hat := false
		for _, a := range standardAktionen(v.eintritt) {
			if a == v.aktion {
				hat = true
			}
		}
		if !hat {
			t.Errorf("Eintritt %s kennt %s nicht", v.eintritt, v.aktion)
		}
	}
	if standardAktionen("standard")[0] != "create" {
		t.Error("Standard beginnt nicht mit create")
	}
	if standard["start"] != true {
		t.Error("Standard ohne start")
	}
}

// Echtzeit ist eine bewusste Auswahl: nur Spiele mit laufender Bewegung. Der
// Test hält die Liste fest, damit sie nicht unbemerkt wächst.
func TestEchtzeitProfilBleibtBewusst(t *testing.T) {
	erwartet := map[string]bool{
		"pong": true, "airhockey": true, "geckovolley": true, "geckoreborn": true, "geckorunner": true, "tron": true, "bomberman": true, "bubble": true, "snake": true, "schlangen": true,
		"doodlejump": true, "bejeweled": true, "flappybird": true, "frogger": true, "pacman": true, "invaders": true, "voigtzone": true, "geckoshooter": true, "arkanoid": true, "geckodungeon": true,
	}
	liste, err := vertraege()
	if err != nil {
		t.Fatalf("Spielverträge nicht lesbar: %v", err)
	}
	for _, v := range liste {
		if v.Profil == "echtzeit" && !erwartet[v.ID] {
			t.Errorf("%s nutzt Echtzeit, steht aber nicht in der Liste", v.ID)
		}
		if v.Profil == "runde" && erwartet[v.ID] {
			t.Errorf("%s sollte Echtzeit sein", v.ID)
		}
	}
}

// Der Echtzeitkanal kennt heute Gecko Volley; weitere Spiele folgen über
// dieselbe Anmeldung, nicht über eigene Netzwerkwege.
func TestEchtzeitkanalKenntGeckovolley(t *testing.T) {
	if _, ok := echtzeitSpiele["geckovolley"]; !ok {
		t.Fatal("Gecko Volley ist im Echtzeitkanal nicht angemeldet")
	}
}

// Das Spielfeld für den Startrumpf: Kennung immer, Würfelspiele zusätzlich ihr
// Spiel, damit der gemeinsame Endpunkt die richtige Runde anspricht.
func TestEintrittsRumpf(t *testing.T) {
	rumpf := eintrittsRumpf("pig", "abc")
	if rumpf["id"] != "abc" {
		t.Errorf("Kennung fehlt: %v", rumpf)
	}
	if _, da := rumpf["spiel"]; da {
		t.Errorf("pig braucht kein spiel-Feld: %v", rumpf)
	}
	w := eintrittsRumpf("der-turm", "abc")
	if w["spiel"] != "der-turm" {
		t.Errorf("Würfelspiel ohne spiel-Feld: %v", w)
	}
}

// mussApi liefert den API-Namen eines Spiels oder beendet den Test.
func mussApi(t *testing.T, spiel string) string {
	t.Helper()
	api, ok := apiFuer(spiel)
	if !ok {
		t.Fatalf("%s hat keinen API-Namen im Vertrag", spiel)
	}
	return api
}

// mussVertraege liefert alle Verträge oder beendet den Test.
func mussVertraege(t *testing.T) []Spielvertrag {
	t.Helper()
	liste, err := vertraege()
	if err != nil {
		t.Fatalf("Spielverträge nicht lesbar: %v", err)
	}
	return liste
}

// Paare finden bleibt trotz art=einladung ein Tischspiel mit Einstieg
// standard. Der Startrumpf kommt aus dem Vertrag; alte Schreibweisen art/paare
// werden weiter normalisiert, ohne dass es dafür einen eigenen Sonderblock im
// Rumpf braucht.
func TestPaareVertragUndStartrumpf(t *testing.T) {
	v := vertragMit(t, "paare")
	if v.Art != "einladung" || v.Eintritt != "standard" ||
		!reflect.DeepEqual(v.Aktionen, []string{"create", "join", "start"}) {
		t.Fatalf("paare-Vertrag weicht ab: %+v", v)
	}
	if len(v.Felder) != 2 || v.Felder[0].Schluessel != "kind" || v.Felder[1].Schluessel != "pairs" {
		t.Fatalf("paare-Felder weichen ab: %+v", v.Felder)
	}

	gewaehlt, fehler := EinstellungenNormalisieren("paare", map[string]any{"art": "letters", "paare": 12})
	if fehler != "" {
		t.Fatalf("alte Paare-Schreibweise abgelehnt: %s", fehler)
	}
	if !reflect.DeepEqual(gewaehlt, map[string]any{"kind": "letters", "pairs": 12}) {
		t.Fatalf("alte Paare-Schreibweise falsch normalisiert: %v", gewaehlt)
	}

	rumpf := EinstellungenRumpf("paare", "abc", map[string]any{"kind": "letters", "pairs": 12})
	if rumpf["id"] != "abc" || rumpf["kind"] != "letters" || !feldWertGleich(rumpf["pairs"], 12) {
		t.Fatalf("Paare-Startrumpf weicht ab: %v", rumpf)
	}
	if _, da := rumpf["art"]; da {
		t.Fatalf("Paare-Startrumpf enthält altes Feld art: %v", rumpf)
	}
	if _, da := rumpf["paare"]; da {
		t.Fatalf("Paare-Startrumpf enthält altes Feld paare: %v", rumpf)
	}

	standard := EinstellungenRumpf("paare", "abc", nil)
	if !feldWertGleich(standard["kind"], "numbers") || !feldWertGleich(standard["pairs"], 8) {
		t.Fatalf("Paare-Standardrumpf weicht ab: %v", standard)
	}
}

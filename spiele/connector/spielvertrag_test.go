package main

import "testing"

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
		if v.Startbedingung == "" {
			t.Errorf("%s: keine Startbedingung", v.ID)
		}
	}
}

// Die Eintrittsart wird zu Aufrufen der Spiel-API. Das ist der einzige Ort,
// an dem eine neue Eintrittsart entsteht – Raum, Übertragung und Seite bleiben.
func TestEintrittsschritte(t *testing.T) {
	ids := []string{"a", "b"}
	standard := vertragMit(t, "cabo")
	schritte := Eintrittsschritte(standard, ids)
	if !hatStart(schritte) {
		t.Fatalf("cabo: Eintritt ohne Start: %+v", schritte)
	}
	if schritte[0].Aktion != "create" || schritte[0].Wer != "host" {
		t.Errorf("cabo: erster Schritt %+v, erwartet create vom Host", schritte[0])
	}

	einladung := vertragMit(t, "muehle")
	schritte = Eintrittsschritte(einladung, ids)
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

// "Bereit" gibt es nur, wo die Spiel-API es kennt: das steht im Register.
func TestBereitNurWoDieApiEsKennt(t *testing.T) {
	if kenntBereit("der-turm") {
		t.Errorf("der-turm: Würfelfamilie kennt kein ready")
	}
	if !kenntBereit("skyjo") {
		t.Errorf("skyjo: hat ein ready, wird aber als ohne gemeldet")
	}
	if !kenntBereit("cabo") {
		t.Errorf("cabo: hat ein ready")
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
	standard := map[string]bool{"create": true, "join": true, "ready": true, "start": true}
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
		"pong": true, "geckovolley": true, "geckoreborn": true, "tron": true,
		"bomberman": true, "bubble": true, "snake": true, "schlangen": true,
		"doodlejump": true,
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

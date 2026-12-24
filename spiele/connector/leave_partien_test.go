package main

// Die Partien mit abweichendem Anzeigenamen tragen ihre stabile Spiel-ID aus
// dem Register direkt. Die Sammelpartie "Würfelspiel" bleibt für alle acht
// Würfelspiele zuständig.
import "testing"

func partieNachName(liste []partie, name string) *partie {
	for i := range liste {
		if liste[i].name == name {
			return &liste[i]
		}
	}
	return nil
}

func TestPartienStabileIDsUndWuerfelspiel(t *testing.T) {
	liste := (&Room{}).partien()
	fest := map[string]string{
		"Paare":            "paare",
		"Streichholzspiel": "streichholzspiel",
		"Hold":             "hold",
		"Mau-Mau":          "maumau",
		"Schwimmen":        "schwimmen",
		"1x1":              "einsxeins",
		"Siebzehn":         "siebzehn",
	}
	for name, id := range fest {
		p := partieNachName(liste, name)
		if p == nil {
			t.Fatalf("Partie %q fehlt", name)
		}
		if p.id != id {
			t.Fatalf("Partie %q hat ID %q, erwartet %q", name, p.id, id)
		}
		v, ok := vertragFuer(id)
		if !ok || v.ID != id {
			t.Fatalf("%q ist keine stabile Spiel-ID im Vertrag", id)
		}
	}

	sammel := partieNachName(liste, "Würfelspiel")
	if sammel == nil {
		t.Fatal("Sammelpartie Würfelspiel fehlt")
	}
	if sammel.id != "wuerfel" {
		t.Fatalf("Sammelpartie Würfelspiel hat ID %q, erwartet wuerfel", sammel.id)
	}
	vertragsliste, err := vertraege()
	if err != nil {
		t.Fatalf("Verträge nicht lesbar: %v", err)
	}
	anzahl := 0
	for _, v := range vertragsliste {
		if v.API != "wuerfel" {
			continue
		}
		anzahl++
		if !sammel.passt(v.ID) {
			t.Fatalf("Würfelspiel-Sammelpartie passt nicht zu %s", v.ID)
		}
	}
	if anzahl != 8 {
		t.Fatalf("%d Würfelspiel-IDs gefunden, erwartet 8", anzahl)
	}
	if !sammel.passt("wuerfel") {
		t.Fatal("Würfelspiel-Sammelpartie passt nicht zur Sammel-ID wuerfel")
	}
	for _, ziel := range []string{"schach", "gibtsnicht"} {
		if sammel.passt(ziel) {
			t.Fatalf("Würfelspiel-Sammelpartie passt fälschlich zu %s", ziel)
		}
	}
}

package main

// Prüft die zentrale Bot-Steuerung des Connectors: Jedes Spiel, das der
// Connector als „Gegen Computer“ anbietet (BOTS_SPIELE in connector.html),
// muss sich über die echte Route mit jeder der drei Stufen starten lassen,
// und die Stufe muss im Spiel ankommen. Dazu die Standardwerte der vier
// Spiele, die keine Einstellungen mehr in der Oberfläche haben.

import (
	"net/http"
	"os"
	"reflect"
	"regexp"
	"strings"
	"testing"
)

// botSpieleListe liest die Spiele aus der Oberfläche, damit der Test neue
// Einträge von selbst mitnimmt.
func botSpieleListe(t *testing.T) [][2]string {
	t.Helper()
	roh, err := os.ReadFile("connector.html")
	if err != nil {
		t.Fatalf("connector.html: %v", err)
	}
	text := string(roh)
	anfang := strings.Index(text, "const BOTS_SPIELE={")
	if anfang < 0 {
		t.Fatalf("BOTS_SPIELE nicht gefunden")
	}
	ende := strings.Index(text[anfang:], "};")
	if ende < 0 {
		t.Fatalf("BOTS_SPIELE nicht geschlossen")
	}
	block := text[anfang : anfang+ende]
	paar := regexp.MustCompile(`([\w"-]+)\s*:\s*"(\w+)"`)
	var liste [][2]string
	for _, m := range paar.FindAllStringSubmatch(block, -1) {
		liste = append(liste, [2]string{strings.Trim(m[1], `"`), m[2]})
	}
	if len(liste) < 55 {
		t.Fatalf("nur %d Bot-Spiele gelesen", len(liste))
	}
	return liste
}

// botStufeImRaum sucht die gespeicherte Bot-Stufe des laufenden Spiels.
func botStufeImRaum(code string) string {
	mu.Lock()
	defer mu.Unlock()
	room := rooms[code]
	if room == nil {
		return ""
	}
	v := reflect.ValueOf(room).Elem()
	for i := 0; i < v.NumField(); i++ {
		f := v.Field(i)
		if f.Kind() != reflect.Pointer || f.IsNil() {
			continue
		}
		e := f.Elem()
		if e.Kind() != reflect.Struct {
			continue
		}
		b := e.FieldByName("BotStufe")
		if b.IsValid() && b.Kind() == reflect.String && b.String() != "" {
			return b.String()
		}
	}
	return ""
}

// TestBotStufenUeberDieRoute startet jedes Bot-Spiel in jeder Stufe.
func TestBotStufenUeberDieRoute(t *testing.T) {
	spiele := botSpieleListe(t)
	stufen := []string{botLeicht, botMittel, botSchwer}
	for _, s := range spiele {
		spiel, api := s[0], s[1]
		for _, stufe := range stufen {
			code, ids := mpRaum(t, "bot"+spiel+stufe, 1)
			nr, text := mpRuf(t, http.MethodPost, "/api/"+api+"?room="+code+"&action=bot",
				map[string]any{"id": ids[0], "stufe": stufe, "spiel": spiel})
			if nr != http.StatusOK {
				t.Errorf("%s (%s, %s): action=bot %d %.200s", spiel, api, stufe, nr, text)
				continue
			}
			if got := botStufeImRaum(code); got != "" && got != stufe {
				t.Errorf("%s (%s, %s): Stufe im Spiel %q", spiel, api, stufe, got)
			}
		}
	}
}

// TestBotOhneStufeSpieltMittel: fehlt die Stufe, gilt „mittel“ – nie leer.
func TestBotOhneStufeSpieltMittel(t *testing.T) {
	for _, s := range [][2]string{{"tictactoe", "tictactoe"}, {"halma", "halma"}, {"paare", "paare"}} {
		code, ids := mpRaum(t, "ohne"+s[0], 1)
		if nr, text := mpRuf(t, http.MethodPost, "/api/"+s[1]+"?room="+code+"&action=bot",
			map[string]any{"id": ids[0]}); nr != http.StatusOK {
			t.Fatalf("%s: %d %.200s", s[0], nr, text)
		}
		if got := botStufeImRaum(code); got != botMittel {
			t.Fatalf("%s: Stufe ohne Angabe %q", s[0], got)
		}
	}
}

// TestBotUnbekannteStufeSpieltMittel: Unsinn wird nicht durchgereicht.
func TestBotUnbekannteStufeSpieltMittel(t *testing.T) {
	code, ids := mpRaum(t, "unsinn", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/tictactoe?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": "unmoeglich"}); nr != http.StatusOK {
		t.Fatalf("action=bot: %d %.200s", nr, text)
	}
	if got := botStufeImRaum(code); got != botMittel {
		t.Fatalf("unbekannte Stufe wurde %q", got)
	}
}

// TestBotStandardwerteHaeltDieSpielparameter: Die drei Spiele ohne
// Einstellungen in der Oberfläche starten mit ihren festgelegten Werten.
func TestBotStandardwerteHaeltDieSpielparameter(t *testing.T) {
	// Paare finden: 8 Paare, Zahlen.
	code, ids := mpRaum(t, "stdpaare", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/paare?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": botMittel}); nr != http.StatusOK {
		t.Fatalf("paare: %d %.200s", nr, text)
	}
	mu.Lock()
	paare := rooms[code].Paare
	mu.Unlock()
	if paare == nil || paare.Pairs != 8 || paare.Kind != "numbers" {
		t.Fatalf("Paare finden: %+v, erwartet 8 Paare in Zahlen", paare)
	}

	// Halma: klassisches Brett, zwei Spieler.
	code, ids = mpRaum(t, "stdhalma", 1)
	if nr, text := mpRuf(t, http.MethodPost, "/api/halma?room="+code+"&action=bot",
		map[string]any{"id": ids[0], "stufe": botMittel}); nr != http.StatusOK {
		t.Fatalf("halma: %d %.200s", nr, text)
	}
	mu.Lock()
	halma := rooms[code].Halma
	mu.Unlock()
	if halma == nil || halma.Variante != halmaKlassisch || halma.Anzahl != 2 || len(halma.Spieler) != 2 {
		t.Fatalf("Halma: %+v", halma)
	}

	// Ship Captain Crew: fünf Runden ohne Angabe, Wahl wird übernommen.
	for _, fall := range []struct {
		name   string
		runden any
		erwart int
	}{
		{"ohneAngabe", nil, 5},
		{"Wahl10", 10, 10},
		{"Wahl3", 3, 3},
		{"Unsinn7", 7, 5},
	} {
		code, ids := mpRaum(t, "stdcrew"+fall.name, 1)
		koerper := map[string]any{"id": ids[0], "stufe": botMittel}
		if fall.runden != nil {
			koerper["runden"] = fall.runden
		}
		if nr, text := mpRuf(t, http.MethodPost, "/api/shipcrew?room="+code+"&action=bot", koerper); nr != http.StatusOK {
			t.Fatalf("shipcrew %s: %d %.200s", fall.name, nr, text)
		}
		mu.Lock()
		crew := rooms[code].ShipCrew
		meldungen := []string{}
		for _, m := range rooms[code].Messages {
			meldungen = append(meldungen, m.Text)
		}
		mu.Unlock()
		if crew == nil || crew.Runden != fall.erwart {
			t.Fatalf("Ship Captain Crew %s: %+v, erwartet %d Runden", fall.name, crew, fall.erwart)
		}
		// Der Bot nennt das Spiel beim richtigen Namen (nicht „Schiffe versenken“).
		if !strings.Contains(strings.Join(meldungen, " | "), "Ship Captain Crew") || strings.Contains(strings.Join(meldungen, " | "), "Schiffe versenken") {
			t.Fatalf("Ship Captain Crew %s: Meldung %q", fall.name, strings.Join(meldungen, " | "))
		}
	}
}

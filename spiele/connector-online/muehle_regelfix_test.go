package main

import "testing"

func muehleTestGame(felder map[int]string, phase string) *MuehleGame {
	g := muehleNewGame("rot", "Rita", "blau", "Bodo", "test")
	g.Status = "active"
	g.Phase = phase
	g.State = make([]string, 24)
	for i, f := range felder {
		g.State[i] = f
	}
	return g
}

func TestMuehleUnterDreiSteinenVerliertSofort(t *testing.T) {
	// Rot hat in der Zugphase nur zwei Steine, aber einen freien Nachbarn.
	g := muehleTestGame(map[int]string{0: "red", 8: "red", 12: "blue", 13: "blue", 14: "blue", 19: "blue", 20: "blue"}, "moving")
	g.Current = "red"
	g.PlacedRed, g.PlacedBlue = 9, 9
	if !muehleHasMove(g, "red") {
		t.Fatal("Vorbedingung: der einzelne Stein hat einen freien Nachbarn")
	}
	if muehleSpielbar(g, "red") {
		t.Fatal("zwei Steine in der Zugphase dürfen nicht spielbar sein")
	}
	muehleEndTurn(g, "blue")
	if g.Status != "finished" || g.Winner != "blue" {
		t.Fatalf("Rot mit zwei Steinen muss sofort verlieren: status=%s winner=%s", g.Status, g.Winner)
	}
	if aktionen := muehleBotAktionen(g, "red"); len(aktionen) != 0 {
		t.Fatalf("Bot mit zwei Steinen darf keine Aktion haben: %v", aktionen)
	}

	// Übergang Setzphase -> Zugphase: Blau setzt den letzten Stein mit Mühle,
	// schlägt Rot auf zwei Steine; der Übergang muss Blau sofort gewinnen lassen.
	h := muehleTestGame(map[int]string{0: "red", 1: "red", 12: "blue", 13: "blue"}, "placing")
	h.BotID = "blau"
	h.Current = "blue"
	h.PlacedRed, h.PlacedBlue = 9, 8
	for _, i := range []int{3, 5, 7, 9, 11, 16} {
		h.State[i] = "blue"
	}
	if !muehleBotAnwenden(h, "blue", muehleBotAktion{art: "place", nach: 14}) {
		t.Fatal("Bot muss den letzten Stein auf 14 setzen können")
	}
	if !h.CapturePending || h.Current != "blue" {
		t.Fatalf("nach der Mühle muss Blau noch schlagen: pending=%v current=%s", h.CapturePending, h.Current)
	}
	if !muehleBotAnwenden(h, "blue", muehleBotAktion{art: "capture", nach: 0}) {
		t.Fatal("Bot muss den roten Stein 0 schlagen können")
	}
	if h.Status != "finished" || h.Winner != "blue" {
		t.Fatalf("Übergang in die Zugphase mit zwei roten Steinen muss Blau gewinnen lassen: status=%s winner=%s", h.Status, h.Winner)
	}
	if h.Phase != "moving" || h.PlacedRed != 9 || h.PlacedBlue != 9 {
		t.Fatalf("Zugphase/gesetzte Steine falsch: phase=%s rot=%d blau=%d", h.Phase, h.PlacedRed, h.PlacedBlue)
	}
}

func TestBotMuehleSchlagInDerSetzphase(t *testing.T) {
	felder := map[int]string{12: "blue", 13: "blue"}
	for _, i := range []int{3, 5, 7, 9, 11, 16} {
		felder[i] = "blue"
	}
	for _, i := range []int{0, 1, 2, 4, 6, 10, 15, 17, 23} {
		felder[i] = "red"
	}
	g := muehleTestGame(felder, "placing")
	g.BotID = "blau"
	g.Current = "blue"
	g.PlacedRed, g.PlacedBlue = 9, 8
	if !muehleBotAnwenden(g, "blue", muehleBotAktion{art: "place", nach: 14}) {
		t.Fatal("Bot muss die Mühle 12-13-14 schließen können")
	}
	if !g.CapturePending || g.Current != "blue" {
		t.Fatalf("Mühle in der Setzphase muss Schlag offen halten: pending=%v current=%s", g.CapturePending, g.Current)
	}
	var erlaubt []int
	for _, a := range muehleBotAktionen(g, "blue") {
		if a.art != "capture" {
			t.Fatalf("Bot darf nur schlagen, nicht %s", a.art)
		}
		erlaubt = append(erlaubt, a.nach)
	}
	for _, geschuetzt := range []int{0, 1, 2} {
		for _, i := range erlaubt {
			if i == geschuetzt {
				t.Fatalf("geschützter Mühlenstein %d darf nicht schlagbar sein: %v", geschuetzt, erlaubt)
			}
		}
	}
	for _, i := range []int{4, 6, 10, 15, 17, 23} {
		gefunden := false
		for _, e := range erlaubt {
			if e == i {
				gefunden = true
			}
		}
		if !gefunden {
			t.Fatalf("freier roter Stein %d muss schlagbar sein: %v", i, erlaubt)
		}
	}
	if !muehleBotAnwenden(g, "blue", muehleBotAktion{art: "capture", nach: 4}) {
		t.Fatal("Bot muss den freien roten Stein 4 schlagen können")
	}
	if g.State[4] != "" || g.CapturePending || g.Current != "red" || g.Status != "active" {
		t.Fatalf("nach dem Schlag: feld4=%q pending=%v current=%s status=%s", g.State[4], g.CapturePending, g.Current, g.Status)
	}
	if g.PlacedRed != 9 || g.PlacedBlue != 9 || g.Phase != "moving" {
		t.Fatalf("nach dem 18. Stein muss die Zugphase beginnen: phase=%s rot=%d blau=%d", g.Phase, g.PlacedRed, g.PlacedBlue)
	}
	if g.State[0] != "red" || g.State[1] != "red" || g.State[2] != "red" {
		t.Fatal("geschützte rote Mühle 0-1-2 muss unversehrt bleiben")
	}

	// Ausnahme: alle roten Steine stehen in Mühlen -> jeder rote Stein ist schlagbar.
	alle := muehleTestGame(map[int]string{0: "red", 1: "red", 2: "red", 12: "blue", 13: "blue", 14: "blue"}, "moving")
	alle.BotID = "blau"
	alle.Current = "blue"
	alle.CapturePending = true
	if aktionen := muehleBotAktionen(alle, "blue"); len(aktionen) != 3 {
		t.Fatalf("alle roten Steine in Mühlen: 3 Schlagziele erwartet, %v", aktionen)
	}
}

func TestMuehleMuehleOeffnenUndSchliessenGo(t *testing.T) {
	g := muehleTestGame(map[int]string{
		0: "red", 1: "red", 2: "red", 17: "red", 18: "red", 23: "red",
		4: "blue", 7: "blue", 12: "blue", 13: "blue", 14: "blue", 19: "blue",
	}, "moving")
	g.Current = "red"
	g.PlacedRed, g.PlacedBlue = 9, 9
	// Mühle 0-1-2 öffnen: 1 -> 9. Kein neuer Mühlenschluss, also kein Schlag.
	if !muehleBotAnwenden(g, "red", muehleBotAktion{art: "move", von: 1, nach: 9}) {
		t.Fatal("Mühle öffnen (1 -> 9) muss erlaubt sein")
	}
	if g.CapturePending || g.Current != "blue" {
		t.Fatalf("nach dem Öffnen kein Schlag, Zug an Blau: pending=%v current=%s", g.CapturePending, g.Current)
	}
	// Blau zieht 19 -> 20 (kein Mühlenschluss).
	if !muehleBotAnwenden(g, "blue", muehleBotAktion{art: "move", von: 19, nach: 20}) {
		t.Fatal("Blau 19 -> 20 muss erlaubt sein")
	}
	if g.Current != "red" {
		t.Fatalf("Zug muss an Rot zurückgehen: %s", g.Current)
	}
	// Rot schließt 0-1-2 wieder: 9 -> 1; Schlag offen, Zug bleibt bei Rot.
	if !muehleBotAnwenden(g, "red", muehleBotAktion{art: "move", von: 9, nach: 1}) {
		t.Fatal("Mühle wieder schließen (9 -> 1) muss erlaubt sein")
	}
	if !g.CapturePending || g.Current != "red" {
		t.Fatalf("wieder geschlossene Mühle muss Schlag geben und Zug bei Rot lassen: pending=%v current=%s", g.CapturePending, g.Current)
	}
	if muehleCanRemove(g, 12, "red") {
		t.Fatal("blauer Mühlenstein 12 darf nicht schlagbar sein")
	}
	for _, i := range []int{4, 7, 20} {
		if !muehleCanRemove(g, i, "red") {
			t.Fatalf("freier blauer Stein %d muss schlagbar sein", i)
		}
	}
	if !muehleBotAnwenden(g, "red", muehleBotAktion{art: "capture", nach: 7}) {
		t.Fatal("Schlag nach erneutem Schließen muss erlaubt sein")
	}
	if g.State[7] != "" || g.CapturePending || g.Current != "blue" || g.Status != "active" {
		t.Fatalf("nach dem Schlag: feld7=%q pending=%v current=%s status=%s", g.State[7], g.CapturePending, g.Current, g.Status)
	}
}

func TestMuehleSprungphaseGo(t *testing.T) {
	g := muehleTestGame(map[int]string{0: "red", 1: "red", 16: "red", 12: "blue", 13: "blue", 19: "blue"}, "moving")
	g.BotID = "blau"
	g.Current = "red"
	g.PlacedRed, g.PlacedBlue = 9, 9
	if muehleHasMove(g, "red") != true {
		t.Fatal("drei Steine haben mit freien Feldern einen Zug")
	}
	if !muehleBotAnwenden(g, "red", muehleBotAktion{art: "move", von: 16, nach: 2}) {
		t.Fatal("Sprung 16 -> 2 muss mit drei Steinen erlaubt sein")
	}
	if !g.CapturePending || g.Current != "red" || !muehleIsMill(g, 2, "red") {
		t.Fatalf("Sprung schließt Mühle 0-1-2: pending=%v current=%s mill=%v", g.CapturePending, g.Current, muehleIsMill(g, 2, "red"))
	}
	if !muehleBotAnwenden(g, "red", muehleBotAktion{art: "capture", nach: 13}) {
		t.Fatal("Sprung-Mühle muss Schlag erlauben")
	}
	if g.Status != "finished" || g.Winner != "red" {
		t.Fatalf("Blau mit zwei Steinen muss verlieren: status=%s winner=%s", g.Status, g.Winner)
	}
	// Mit vier Steinen ist derselbe Sprung verboten.
	h := muehleTestGame(map[int]string{0: "red", 1: "red", 8: "red", 16: "red", 12: "blue", 13: "blue", 19: "blue", 20: "blue"}, "moving")
	h.BotID = "blau"
	h.Current = "red"
	if muehleBotAnwenden(h, "red", muehleBotAktion{art: "move", von: 16, nach: 2}) {
		t.Fatal("Sprung mit vier Steinen darf nicht erlaubt sein")
	}
}

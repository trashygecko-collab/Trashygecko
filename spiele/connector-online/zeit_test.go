package main

// Prüft die Zeitanzeige: Server rechnet in Zeitpunkten, angezeigt wird in
// Europe/Berlin – mit Sommerzeit, Winterzeit, Tages- und Jahreswechsel.
// Die festen Zeitpunkte sind bewusst in UTC angegeben, so wie sie im
// Container entstehen (dort gilt UTC als Prozesszone).

import (
	"testing"
	"time"
)

func TestUhrzeitWinterzeit(t *testing.T) {
	// 18:30 UTC im Januar = 19:30 MEZ (UTC+1)
	winter := time.Date(2026, 1, 15, 18, 30, 0, 0, time.UTC)
	if got, want := uhrzeit(winter), "19:30:00"; got != want {
		t.Fatalf("Winterzeit: %q, erwartet %q", got, want)
	}
}

func TestUhrzeitSommerzeit(t *testing.T) {
	// 17:30 UTC im Juli = 19:30 MESZ (UTC+2)
	sommer := time.Date(2026, 7, 15, 17, 30, 0, 0, time.UTC)
	if got, want := uhrzeit(sommer), "19:30:00"; got != want {
		t.Fatalf("Sommerzeit: %q, erwartet %q", got, want)
	}
}

func TestUhrzeitZeitumstellung(t *testing.T) {
	// Letzter Sonntag im März 2026: 02:00 MEZ -> 03:00 MESZ (01:00 UTC)
	vorher := time.Date(2026, 3, 29, 0, 59, 0, 0, time.UTC) // 01:59 MEZ
	nachher := time.Date(2026, 3, 29, 1, 0, 0, 0, time.UTC) // 03:00 MESZ
	if got, want := uhrzeit(vorher), "01:59:00"; got != want {
		t.Fatalf("vor der Umstellung: %q, erwartet %q", got, want)
	}
	if got, want := uhrzeit(nachher), "03:00:00"; got != want {
		t.Fatalf("nach der Umstellung: %q, erwartet %q", got, want)
	}
	// Letzter Sonntag im Oktober 2026: 03:00 MESZ -> 02:00 MEZ (01:00 UTC)
	oktVorher := time.Date(2026, 10, 25, 0, 30, 0, 0, time.UTC)  // 02:30 MESZ
	oktNachher := time.Date(2026, 10, 25, 1, 30, 0, 0, time.UTC) // 02:30 MEZ
	if got, want := uhrzeit(oktVorher), "02:30:00"; got != want {
		t.Fatalf("Oktober vor der Umstellung: %q, erwartet %q", got, want)
	}
	if got, want := uhrzeit(oktNachher), "02:30:00"; got != want {
		t.Fatalf("Oktober nach der Umstellung: %q, erwartet %q", got, want)
	}
}

func TestDatumTageswechsel(t *testing.T) {
	// 23:30 UTC am 25.11. ist in Berlin schon der 26.11. (00:30 MEZ)
	spaet := time.Date(2026, 11, 25, 23, 30, 0, 0, time.UTC)
	if got, want := datum(spaet), "2026-11-26"; got != want {
		t.Fatalf("Tageswechsel: %q, erwartet %q", got, want)
	}
	// 22:30 UTC ist in Berlin noch der 25.11. (23:30 MEZ)
	frueh := time.Date(2026, 11, 25, 22, 30, 0, 0, time.UTC)
	if got, want := datum(frueh), "2026-11-25"; got != want {
		t.Fatalf("kurz vor Mitternacht: %q, erwartet %q", got, want)
	}
	// Sommerzeit: 22:30 UTC am 15.07. ist 00:30 MESZ am 16.07.
	sommer := time.Date(2026, 7, 15, 22, 30, 0, 0, time.UTC)
	if got, want := datum(sommer), "2026-07-16"; got != want {
		t.Fatalf("Tageswechsel im Sommer: %q, erwartet %q", got, want)
	}
}

func TestDatumJahreswechsel(t *testing.T) {
	silvester := time.Date(2026, 12, 31, 23, 30, 0, 0, time.UTC) // 00:30 MEZ am 1.1.2027
	if got, want := datum(silvester), "2027-01-01"; got != want {
		t.Fatalf("Jahreswechsel-Datum: %q, erwartet %q", got, want)
	}
	if got, want := uhrzeit(silvester), "00:30:00"; got != want {
		t.Fatalf("Jahreswechsel-Uhrzeit: %q, erwartet %q", got, want)
	}
	vorher := time.Date(2026, 12, 31, 22, 30, 0, 0, time.UTC) // 23:30 MEZ
	if got, want := datum(vorher), "2026-12-31"; got != want {
		t.Fatalf("Silvesterabend: %q, erwartet %q", got, want)
	}
}

func TestUhrzeitKurz(t *testing.T) {
	p := time.Date(2026, 7, 15, 22, 10, 42, 0, time.UTC) // 00:10 MESZ
	if got, want := uhrzeitKurz(p), "00:10"; got != want {
		t.Fatalf("kurze Uhrzeit: %q, erwartet %q", got, want)
	}
}

// Der eigentliche Fehler: Die Prozesszone im Container ist UTC. Die Anzeige
// muss trotzdem deutsch bleiben – und darf nicht doppelt verschoben werden.
func TestAnzeigeUnabhaengigVonProzesszone(t *testing.T) {
	alt := time.Local
	defer func() { time.Local = alt }()

	jetzt := time.Date(2026, 11, 25, 18, 5, 0, 0, time.UTC)
	for _, zone := range []*time.Location{time.UTC, time.FixedZone("MESZ", 2*60*60), alt} {
		time.Local = zone
		if got, want := uhrzeit(jetzt), "19:05:00"; got != want {
			t.Fatalf("Prozesszone %s: %q, erwartet %q", zone, got, want)
		}
	}
	// Eine Zeit, die schon in Berliner Zone vorliegt, bleibt unverändert.
	berlin := jetzt.In(anzeigeZone)
	if got, want := uhrzeit(berlin), "19:05:00"; got != want {
		t.Fatalf("Berliner Zeit doppelt verschoben: %q, erwartet %q", got, want)
	}
}

// Zeitpunkte bleiben Zeitpunkte: Speichern, Vergleiche und Fristen sind
// unabhängig von der Anzeigezone.
func TestZeitpunkteBleibenAbsolut(t *testing.T) {
	a := time.Date(2026, 11, 25, 18, 0, 0, 0, time.UTC)
	b := a.In(anzeigeZone)
	if !a.Equal(b) {
		t.Fatalf("gleicher Zeitpunkt, verschiedene Zone: %v vs %v", a, b)
	}
	if d := b.Sub(a); d != 0 {
		t.Fatalf("Differenz verändert: %v", d)
	}
	if uhrzeit(a) != uhrzeit(b) {
		t.Fatalf("Anzeige hängt von der Zone des Werts ab: %q vs %q", uhrzeit(a), uhrzeit(b))
	}
}

package main

import "testing"

// Die Sync-Metadaten müssen aus dem zentralen Spielvertrag kommen und dürfen
// nicht noch einmal in brettsync.go stehen.
func TestSyncMetadatenKommenAusVertrag(t *testing.T) {
	for _, id := range []string{"labyrinth", "menschaerger"} {
		v, ok := vertragFuer(id)
		if !ok {
			t.Fatalf("%s fehlt im Spielvertrag", id)
		}
		name, minZahl, maxZahl, bekannt := syncSpielRegeln(id)
		if !bekannt {
			t.Fatalf("%s: syncSpielRegeln meldet unbekannt", id)
		}
		if name != v.Name || minZahl != v.Min || maxZahl != v.Max {
			t.Fatalf("%s: syncSpielRegeln liefert %q/%d/%d, Vertrag %q/%d/%d",
				id, name, minZahl, maxZahl, v.Name, v.Min, v.Max)
		}
	}
	if _, _, _, bekannt := syncSpielRegeln("gibtsnicht"); bekannt {
		t.Fatal("unbekannte Spielart wurde von syncSpielRegeln akzeptiert")
	}
}

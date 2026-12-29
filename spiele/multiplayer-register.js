/* ===========================================================================
   Zentrale Spieleverwaltung für den Mehrspieler-Teil
   ---------------------------------------------------------------------------
   Diese Datei ist die einzige Liste der Spiele, die über den Connector zu
   mehreren gespielt werden. Sie wird geladen von:

     - spiele/connector/connector.html   (Spielauswahl im Multiplayer-Tab)

   Der Connector baut seine Auswahl daraus. Die Uebersicht (spiele.html) ist
   eine fertige Seite; ihre Merkmale „Multi“/„Online“ wurden aus dieser
   Liste abgeleitet und stehen fest in den Karten. Neue Eintraege hier also
   dort nachziehen (der Android-Bau liest beide Dateien). Die Go-Seite (spiele/connector/angebot.go: spielApi,
   spielAnzeige, tischspiel) wird von register_test.go gegen diese Datei
   geprüft: fehlt hier ein Spiel oder heißt anders, schlägt der Test fehl.

   Aufbau eines Eintrags:
     id      Kennung im Connector und in der Adresse (?game=…)
     name    Anzeigename (wie im Chat)
     kat     eine id aus „kategorien“
     pfad    Spielseite, absolut ab der Seitenwurzel
     api     Endpunkt ohne /api/ – der Connector hängt /api/ davor
     min/max kleinste und größte Spielerzahl am Tisch
     art     „tisch“     mehrere sitzen am Tisch, Beitritt über die Spielkarte
             „einladung“ einer lädt den anderen ein, dann geht es los
             „gemeinsam“ keine Züge, alle malen gleichzeitig
     online  false  die Seite hat keinen Online-Modus: dann bietet der
                    Connector keinen Tisch an, sondern nur den Start am
                    Gerät (sonst läuft jede Seite als eigene lokale
                    Partie, während der Server einen unsichtbaren Tisch führt)
             fehlt  wie true: die Seite spricht den Server selbst an
     text    ein Satz für die Auswahl

   Neues Spiel: einen Eintrag ergänzen, in Go spielApi/spielAnzeige/tischspiel
   nachziehen, fertig. Kein weiterer Ort muss angefasst werden.

   Ausnahme „malen“: kein Spiel der Spielhalle, sondern ein gemeinsames
   Kritzelbrett (eigene Kachel bei den Werkzeugen in spiele.html). Der Eintrag
   hier öffnet nur den Raum im Connector – deshalb steht werkzeuge/malen/malen.html
   bewusst nicht in spieldaten.js.
   ========================================================================= */
window.TGMultiplayer = {
  "stand": "2026-11-22",
  "kategorien": [
    {
      "id": "wuerfel",
      "name": "Würfelspiele",
      "text": "Kniffel, 10.000, Mäxchen und andere Runden, in denen die Würfel entscheiden. Gewürfelt wird auf dem Server, alle sehen dasselbe Ergebnis."
    },
    {
      "id": "karten",
      "name": "Kartenspiele",
      "text": "UNO, Mau Mau, Poker, SKYJO und mehr. Die Karten liegen auf dem Server, jeder sieht nur seine eigene Hand."
    },
    {
      "id": "brett",
      "name": "Brettspiele",
      "text": "Schach, Mühle, Halma, Mensch ärgere dich nicht und andere Brett- und Denkspiele für zwei bis sechs Spieler."
    },
    {
      "id": "weitere",
      "name": "Weitere Multiplayer-Spiele",
      "text": "Geschicklichkeit und Tempo: Pong, Tron, Bomberman, Snake, Tetris, Malen und die Rate- und Rechenspiele."
    }
  ],
  "spiele": [
    { "id": "kniffel", "name": "Kniffel", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/kniffel/kniffel.html", "api": "kniffel", "fensterApi": "Kniffel", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Fünf Würfel, drei Würfe, 13 Kategorien – Yahtzee mit bis zu sechs Spielern." },
    { "id": "zehntausend", "name": "10.000", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/zehntausend/zehntausend.html", "api": "zehntausend", "fensterApi": "Zehntausend", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":5000,"text":"5.000 Punkte"},{"wert":10000,"text":"10.000 Punkte"},{"wert":15000,"text":"15.000 Punkte"}],"standard":10000},{"schluessel":"einstieg","label":"Einstieg zum Sichern","typ":"wahl","werte":[{"wert":350,"text":"350 Punkte"},{"wert":500,"text":"500 Punkte"}],"standard":350}],
      "text": "Sechs Würfel, Punkte sammeln und sichern – wer zuerst 10.000 hat, gewinnt." },
    { "id": "maexchen", "name": "Lügen Mäxchen", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/maexchen/maexchen.html", "api": "maexchen", "fensterApi": "Maexchen", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Zwei verdeckte Würfel, Ansage und Zweifel – wer zu hoch lügt, verliert." },
    { "id": "chicago", "name": "Chicago", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/chicago/chicago.html", "api": "chicago", "fensterApi": "Chicago", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"art","label":"Spielmodus","typ":"wahl","werte":[{"wert":"jackpot","text":"Jackpot – 1 € Einsatz pro Spieler"},{"wert":"kneipe","text":"Kneipenrunde – 5 Bierdeckel"},{"wert":"klassisch","text":"Drei-Deckel-Chicago – bisherige Variante"}],"standard":"klassisch"}],
      "text": "Chicago in drei Modi: Jackpot, Kneipenrunde mit fünf Bierdeckeln oder Drei-Deckel-Chicago." },
    { "id": "shipcrew", "name": "Ship Captain Crew", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/shipcrew/shipcrew.html", "api": "shipcrew", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"runden": 3}, "felder": [{"schluessel":"runden","label":"Runden","typ":"wahl","werte":[{"wert":1,"text":"1"},{"wert":3,"text":"3"},{"wert":5,"text":"5"},{"wert":10,"text":"10"}],"standard":3}],
      "text": "Schiff, Kapitän, Crew – drei Würfel in der richtigen Reihenfolge, dann 500 Punkte." },
    { "id": "pig", "name": "Pig", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/pig/pig.html", "api": "pig", "fensterApi": "Pick", "min": 2, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":50,"text":"50 Punkte"},{"wert":100,"text":"100 Punkte"},{"wert":150,"text":"150 Punkte"}],"standard":100}],
      "text": "Würfeln und sammeln, aber vor der Eins aufhören – sonst ist die Runde weg." },
    { "id": "ferkelspiel", "name": "Ferkelspiel", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/ferkelspiel/ferkelspiel.html", "api": "ferkelspiel", "fensterApi": "Ferkelspiel", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Ferkelspiel nach ROMBOL 6407: Schweinchen in die farbigen Mulden setzen, volle Mulden einsammeln, die 6 durchs Loch." },

    { "id": "der-turm", "name": "Der Turm", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/der-turm.html", "api": "wuerfel", "fensterApi": "WuerfelOnline", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Jeder hat eine eigene Stichzahl; Treffer holen Steine aus dem Turm – oder geben sie weiter." },
    { "id": "eins-bis-sechzehn", "name": "Eins bis Sechzehn", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/eins-bis-sechzehn.html", "api": "wuerfel", "fensterApi": "WuerfelOnline", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Bilde die Zahlen 1 bis 16 aus drei Würfeln – erst vorwärts, dann rückwärts." },
    { "id": "fenster", "name": "Fenster würfeln", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/fenster.html", "api": "wuerfel", "fensterApi": "WuerfelOnline", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Drei Würfel, nur Zweien zählen: eine = 1, zwei = 4, drei = 9. Ziel sind 30." },
    { "id": "rentmeister", "name": "Rentmeister", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/rentmeister.html", "api": "wuerfel", "fensterApi": "WuerfelOnline", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Sechs feste Zahlen von 3 bis 8, jede mal einem gewählten Würfel – Summe sammeln." },
    { "id": "streichhoelzer", "name": "Streichhölzer auswürfeln", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/streichhoelzer.html", "api": "wuerfel", "fensterApi": "WuerfelOnline", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Zehn Hölzer: Einsen wandern nach links, Sechsen in die Mitte. Wer zuletzt Hölzer hat, gewinnt." },
    { "id": "teure-sieben", "name": "Teure Sieben", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/teure-sieben.html", "api": "wuerfel", "fensterApi": "WuerfelOnline", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Streiche 2–6 und 8–12; die Sieben erlaubt zwei Striche, doppelte Zahlen wandern weiter." },
    { "id": "unter-oder-ueber", "name": "Unter oder über sieben", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/unter-oder-ueber.html", "api": "wuerfel", "fensterApi": "WuerfelOnline", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Sage vor dem Wurf unter, über oder genau sieben an – richtig bringt Punkte, falsch kostet." },
    { "id": "wuerfelpoker", "name": "Würfelpoker", "kat": "wuerfel", "pfad": "/spiele/wuerfelspiele/wuerfelpoker.html", "api": "wuerfel", "fensterApi": "WuerfelOnline", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Fünf Würfel, zwei Nachwürfe, drei Blätter – volle Pokerwertung, höchste Summe gewinnt." },
    { "id": "doodlejump", "name": "Doodle Jump", "kat": "weitere", "pfad": "/spiele/arcade/doodlejump/doodlejump.html", "api": "doodlejump", "fensterApi": "DoodleJump", "min": 2, "max": 6, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Höhenrennen: Jeder springt auf seinem Gerät, die größte Höhe gewinnt." },
    { "id": "skyjo", "name": "SKYJO", "kat": "karten", "pfad": "/spiele/kartenspiele/skyjo/skyjo.html", "api": "skyjo", "fensterApi": "Skyjo", "min": 2, "max": 8, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":50,"text":"50 Punkte"},{"wert":100,"text":"100 Punkte"},{"wert":150,"text":"150 Punkte"}],"standard":100}],
      "text": "Karten aufdecken und tauschen, am Ende zählt die niedrigste Summe." },
    { "id": "cabo", "name": "Cabo", "kat": "karten", "pfad": "/spiele/kartenspiele/cabo/cabo.html", "api": "cabo", "fensterApi": "Cabo", "min": 2, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Vier verdeckte Karten, zwei kennst du: tauschen, Aktionen nutzen und möglichst niedrig bleiben." },
    { "id": "maumau", "name": "Mau Mau", "kat": "karten", "pfad": "/spiele/kartenspiele/maumau/maumau.html", "api": "maumau", "fensterApi": "MauMau", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"variante","label":"Regelvariante","typ":"wahl","werte":[{"wert":"klassisch","text":"Bisherige Regeln (7 zieht zwei Karten und setzt aus)"},{"wert":"ohne-sonder","text":"Ohne 7er- und 2er-Sonderaktionen"}],"standard":"klassisch"}],
      "text": "Mau Mau: Farbe oder Zahl bedienen, sieben Karten ziehen, Mau sagen." },
    { "id": "uno", "name": "UNO", "kat": "karten", "pfad": "/spiele/kartenspiele/uno/uno.html", "api": "uno", "fensterApi": "Uno", "min": 2, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":200,"text":"200 Punkte"},{"wert":300,"text":"300 Punkte"},{"wert":500,"text":"500 Punkte"}],"standard":500},{"schluessel":"handkarten","label":"Startkarten","typ":"wahl","werte":[{"wert":5,"text":"5 Karten"},{"wert":7,"text":"7 Karten"}],"standard":7},{"schluessel":"regel","label":"Regelvariante","typ":"wahl","werte":[{"wert":"original","text":"Originalregeln"},{"wert":"heim","text":"Heimspielerregeln (+2/+4 stapeln)"}],"standard":"original"}],
      "text": "UNO mit Aussetzen, Richtungswechsel, +2 und +4." },
    { "id": "schwimmen", "name": "31 Schwimmen", "kat": "karten", "pfad": "/spiele/kartenspiele/schwimmen/schwimmen.html", "api": "schwimmen", "fensterApi": "Schwimmen", "min": 2, "max": 9, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "31 Schwimmen: drei Karten tauschen und klopfen – wer am nächsten an 31 ist." },
    { "id": "arschloch", "name": "Arschloch", "kat": "karten", "pfad": "/spiele/kartenspiele/arschloch/arschloch.html", "api": "arschloch", "fensterApi": "Arschloch", "min": 3, "max": 9, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Arschloch: Karten abwerfen und am Ende die Plätze tauschen." },
    { "id": "poker", "name": "Poker", "kat": "karten", "pfad": "/spiele/kartenspiele/poker/poker.html", "api": "poker", "fensterApi": "Poker", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"variante","label":"Spielvariante","typ":"wahl","werte":[{"wert":"klassisch","text":"Klassisches Poker"},{"wert":"strip","text":"Strip-Poker (virtuelle Garderobe)"}],"standard":"klassisch"},{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":"standard","text":"Standardziel (Chips bzw. Kleidung)"},{"wert":"siege","text":"Bis N gewonnene Runden"},{"wert":"runden","text":"Festgelegte Rundenzahl"}],"standard":"standard"},{"schluessel":"zielwert","label":"Zielwert (Siege oder Runden)","typ":"zahl","min":1,"max":20,"standard":3},{"schluessel":"kleidung","label":"Kleidungsstücke (Strip-Poker)","typ":"zahl","min":3,"max":6,"standard":6},{"schluessel":"reihenfolge","label":"Kleidungsreihenfolge (Strip-Poker)","typ":"wahl","werte":[{"wert":"standard","text":"Standard: Jacke, Oberteil, Strümpfe, Hose, Schuhe, Accessoire"},{"wert":"hausordnung","text":"Hausordnung: Jacke, Schuhe, Strümpfe, Hose, Oberteil, Accessoire"},{"wert":"laessig","text":"Lässig: Jacke, Oberteil, Hose, Strümpfe, Schuhe, Accessoire"},{"wert":"umgekehrt","text":"Umgekehrt: Accessoire, Schuhe, Hose, Strümpfe, Oberteil, Jacke"}],"standard":"standard"},{"schluessel":"startchips","label":"Startchips","typ":"wahl","werte":[{"wert":500,"text":"500 Chips (5 €)"},{"wert":1000,"text":"1000 Chips (10 €)"},{"wert":2000,"text":"2000 Chips (20 €)"}],"standard":1000},{"schluessel":"blinds","label":"Blinds","typ":"wahl","werte":[{"wert":"5/10","text":"5 / 10 ct"},{"wert":"10/20","text":"10 / 20 ct"},{"wert":"25/50","text":"25 / 50 ct"}],"standard":"10/20"}],
      "text": "Texas Hold'em klassisch oder als Strip-Poker mit virtueller Garderobe – gegen Bots, am Gerät und online." },
    { "id": "siebzehn", "name": "17 und 4", "kat": "karten", "pfad": "/spiele/kartenspiele/siebzehn/siebzehn.html", "api": "siebzehn", "fensterApi": "Siebzehn", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "17 und 4: gegen die Bank auf 21 kommen, ohne zu überkaufen." },
    { "id": "romme", "name": "Rommé", "kat": "karten", "pfad": "/spiele/kartenspiele/romme/romme.html", "api": "romme", "fensterApi": "Romme", "min": 2, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":300,"text":"300 Punkte"},{"wert":500,"text":"500 Punkte"},{"wert":1000,"text":"1000 Punkte"}],"standard":500}],
      "text": "Rommé: Figuren auslegen, anlegen, Joker tauschen und als Erster alle Karten loswerden." },
    { "id": "skat", "name": "Skat", "kat": "karten", "pfad": "/spiele/kartenspiele/skat/skat.html", "api": "skat", "fensterApi": "Skat", "min": 3, "max": 3, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"runden": 12, "ramsch": false}, "felder": [{"schluessel":"runden","label":"Rundenzahl","typ":"wahl","werte":[{"wert":6,"text":"6 Spiele"},{"wert":12,"text":"12 Spiele"},{"wert":24,"text":"24 Spiele"}],"standard":12},{"schluessel":"ramsch","label":"Ramsch (Hausregel)","typ":"wahl","werte":[{"wert":false,"text":"Aus (offiziell)"},{"wert":true,"text":"An (Hausregel)"}],"standard":false}],
      "text": "Skat: zu dritt reizen, Spielart wählen, zehn Stiche spielen und nach Spielwert abrechnen – gegen zwei Bots oder online." },
    { "id": "schafkopf", "name": "Schafkopf", "kat": "karten", "pfad": "/spiele/kartenspiele/schafkopf/schafkopf.html", "api": "schafkopf", "fensterApi": "Schafkopf", "min": 4, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"runden": 12}, "felder": [{"schluessel":"runden","label":"Rundenzahl","typ":"wahl","werte":[{"wert":6,"text":"6 Runden"},{"wert":12,"text":"12 Runden"},{"wert":24,"text":"24 Runden"}],"standard":12}],
      "text": "Schafkopf: zu viert rufen, Wenz oder Solo ansagen, Stiche sammeln und nach Tarif abrechnen – gegen drei Bots oder online." },
    { "id": "doppelkopf", "name": "Doppelkopf", "kat": "karten", "pfad": "/spiele/kartenspiele/doppelkopf/doppelkopf.html", "api": "doppelkopf", "fensterApi": "Doppelkopf", "min": 4, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"runden": 12}, "felder": [{"schluessel":"runden","label":"Rundenzahl","typ":"wahl","werte":[{"wert":6,"text":"6 Runden"},{"wert":12,"text":"12 Runden"},{"wert":24,"text":"24 Runden"}],"standard":12}],
      "text": "Doppelkopf: zu viert Vorbehalt ansagen, mit Re und Kontra zwölf Stiche holen und mit Ansagen, Absagen und Sonderpunkten abrechnen – gegen drei Bots oder online." },
    { "id": "canasta", "name": "Canasta", "kat": "karten", "pfad": "/spiele/kartenspiele/canasta/canasta.html", "api": "canasta", "fensterApi": "Canasta", "min": 4, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"ziel": 5000}, "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":3000,"text":"3000 Punkte"},{"wert":5000,"text":"5000 Punkte"},{"wert":10000,"text":"10000 Punkte"}],"standard":5000}],
      "text": "Canasta: zu viert in zwei Teams Figuren auslegen, Canastas bauen, rote Dreien sammeln und mit der Ablage punkten – gegen drei Bots oder online." },
    { "id": "bridge", "name": "Bridge", "kat": "karten", "pfad": "/spiele/kartenspiele/bridge/bridge.html", "api": "bridge", "fensterApi": "Bridge", "min": 4, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"rubber": 2}, "felder": [{"schluessel":"rubber","label":"Spielformat","typ":"wahl","werte":[{"wert":1,"text":"Einzelspiel (ein Spiel)"},{"wert":2,"text":"Rubber (bis zwei Spiele)"}],"standard":2}],
      "text": "Bridge: zu viert in zwei Teams reizen, einen Kontrakt spielen, Stiche sammeln und im Rubber abrechnen – gegen drei Bots oder online." },
    { "id": "watten", "name": "Watten", "kat": "karten", "pfad": "/spiele/kartenspiele/watten/watten.html", "api": "watten", "fensterApi": "Watten", "min": 4, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"ziel": 11}, "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":11,"text":"Bis 11 Punkte"},{"wert":15,"text":"Bis 15 Punkte"}],"standard":11}],
      "text": "Watten: zu viert in zwei Teams Schlag und Trumpf ansagen, drei Stiche holen, ausschaffen und bis 11 oder 15 Punkte spielen – gegen drei Bots oder online." },
    { "id": "binokel", "name": "Binokel", "kat": "karten", "pfad": "/spiele/kartenspiele/binokel/binokel.html", "api": "binokel", "fensterApi": "Binokel", "min": 4, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"ziel": 1000}, "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":500,"text":"Bis 500 Punkte"},{"wert":1000,"text":"Bis 1000 Punkte"},{"wert":1500,"text":"Bis 1500 Punkte"}],"standard":1000}],
      "text": "Binokel: zu viert in zwei Teams reizen, Dabb tauschen und drücken, Trumpf wählen, melden und mit Familien, Binokel und Stichen bis 500, 1000 oder 1500 Punkte spielen – gegen drei Bots oder online." },
    { "id": "gaigel", "name": "Gaigel", "kat": "karten", "pfad": "/spiele/kartenspiele/gaigel/gaigel.html", "api": "gaigel", "fensterApi": "Gaigel", "min": 4, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"ziel": 5}, "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":3,"text":"Bis 3 Siege"},{"wert":5,"text":"Bis 5 Siege"},{"wert":10,"text":"Bis 10 Siege"}],"standard":5}],
      "text": "Gaigel: zu viert in zwei Teams mit 48 Karten um 101 Augen spielen, vom Talon nachziehen, König und Ober melden und Gigackel holen – gegen drei Bots oder online." },
    { "id": "sechsundsechzig", "name": "Sechsundsechzig", "kat": "karten", "pfad": "/spiele/kartenspiele/sechsundsechzig/sechsundsechzig.html", "api": "sechsundsechzig", "fensterApi": "Sechsundsechzig", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Sechsundsechzig: 24 Karten, Stiche und 66 Punkte." },

    { "id": "tictactoe", "name": "Tic Tac Toe", "kat": "brett", "pfad": "/spiele/brettspiele/tictac/tictactoe.html", "api": "tictactoe", "fensterApi": "TicTacToe", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Drei gewinnt auf dem Neon-Brett." },
    { "id": "viergewinnt", "name": "Vier gewinnt", "kat": "brett", "pfad": "/spiele/brettspiele/viergewinnt/viergewinnt.html", "api": "viergewinnt", "fensterApi": "VierGewinnt", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Vier gewinnt: Steine fallen lassen und vier in eine Reihe bringen." },
    { "id": "dame", "name": "Dame", "kat": "brett", "pfad": "/spiele/brettspiele/dame/dame.html", "api": "dame", "fensterApi": "Dame", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Dame mit Schlagzwang – wer keine Figur mehr hat, verliert." },
    { "id": "paare", "name": "Paare finden", "kat": "brett", "pfad": "/spiele/puzzlespiele/paare/paare.html", "api": "paare", "fensterApi": "PaareFinden", "min": 2, "max": 3, "profil": "runde", "eintritt": "standard", "art": "einladung", "einstellungen": {"kind": "numbers", "pairs": 8}, "felder": [{"schluessel":"kind","label":"Spielart","typ":"wahl","werte":[{"wert":"numbers","text":"Zahlen"},{"wert":"letters","text":"Buchstaben"},{"wert":"symbols","text":"Sonderzeichen"}],"standard":"numbers"},{"schluessel":"pairs","label":"Anzahl der Paare","typ":"zahl","min":1,"max":12,"standard":8}],
      "text": "Paare finden: beide lösen dasselbe Brett – wer schneller ist, gewinnt." },
    { "id": "menschaerger", "name": "Mensch ärgere dich nicht", "kat": "brett", "pfad": "/spiele/brettspiele/menschaerger/menschaerger.html", "api": "maensync", "fensterApi": "MenschAergereDichNicht", "min": 2, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Mensch ärgere dich nicht mit zwei bis vier Spielern am Tisch." },
    { "id": "kaesekaestche", "name": "Käsekästchen", "kat": "brett", "pfad": "/spiele/brettspiele/kaesekaestche/kaesekaestche.html", "api": "kaesekaestche", "fensterApi": "Kaesekaestchen", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Käsekästchen: Linien ziehen und Kästchen schließen." },
    { "id": "sim", "name": "Sim", "kat": "brett", "pfad": "/spiele/brettspiele/sim/sim.html", "api": "sim", "fensterApi": "Sim", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Sim: Linien setzen – wer das letzte Dreieck schließt, verliert." },
    { "id": "kalaha", "name": "Kalaha", "kat": "brett", "pfad": "/spiele/brettspiele/kalaha/kalaha.html", "api": "kalaha", "fensterApi": "Kalaha", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Kalaha: Steine verteilen und im eigenen Kasten sammeln." },
    { "id": "streichholzspiel", "name": "21 Streichhölzer", "kat": "brett", "pfad": "/spiele/brettspiele/streichholzspiel/streichholzspiel.html", "api": "streichholz", "fensterApi": "Streichholz", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung", "felder": [{"schluessel":"hoelzer","label":"Streichhölzer","typ":"wahl","werte":[{"wert":15,"text":"15 Hölzer"},{"wert":21,"text":"21 Hölzer"},{"wert":31,"text":"31 Hölzer"}],"standard":21},{"schluessel":"maxnehmen","label":"Pro Zug nehmen","typ":"wahl","werte":[{"wert":2,"text":"1 bis 2"},{"wert":3,"text":"1 bis 3"},{"wert":4,"text":"1 bis 4"}],"standard":3},{"schluessel":"letzter","label":"Letztes Holz","typ":"wahl","werte":[{"wert":"verliert","text":"verliert"},{"wert":"gewinnt","text":"gewinnt"}],"standard":"verliert"}],
      "text": "21 Streichhölzer: reihum ein bis drei nehmen – wer das letzte nimmt, verliert." },
    { "id": "muehle", "name": "Mühle", "kat": "brett", "pfad": "/spiele/brettspiele/muehle/muehle.html", "api": "muehle", "fensterApi": "Muehle", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Mühle: setzen, ziehen, Mühlen schließen und Steine abräumen." },
    { "id": "reversi", "name": "Reversi", "kat": "brett", "pfad": "/spiele/brettspiele/reversi/reversi.html", "api": "reversi", "fensterApi": "Reversi", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Reversi: Steine einschließen und umdrehen – am Ende zählt die Mehrheit." },
    { "id": "hold", "name": "Hold the Line", "kat": "brett", "pfad": "/spiele/brettspiele/hold/holdtheline.html", "api": "hold", "fensterApi": "HoldTheLine", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Hold the Line: die eigene Linie gegen den Gegner halten." },
    { "id": "mastermind", "name": "Mastermind", "kat": "brett", "pfad": "/spiele/puzzlespiele/mastermind/mastermind.html", "api": "mastermind", "fensterApi": "Mastermind", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung", "felder": [{"schluessel":"farben","label":"Farben","typ":"wahl","werte":[{"wert":4,"text":"Leicht (4 Farben)"},{"wert":6,"text":"Normal (6 Farben)"},{"wert":7,"text":"Schwer (7 Farben)"}],"standard":6}],
      "text": "Mastermind: denselben Farbcode knacken, wer zuerst vier schwarze Treffer hat gewinnt." },
    { "id": "memory", "name": "Memory", "kat": "brett", "pfad": "/spiele/puzzlespiele/memory/memory.html", "api": "memory", "fensterApi": "Memory", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung", "felder": [{"schluessel":"pairs","label":"Paare","typ":"wahl","werte":[{"wert":6,"text":"6 Paare (4 × 3)"},{"wert":8,"text":"8 Paare (4 × 4)"},{"wert":10,"text":"10 Paare (4 × 5)"}],"standard":8}],
      "text": "Memory: Kartenpaare finden, abwechselnd, wer ein Paar hat bleibt dran." },
    { "id": "halma", "name": "Halma", "kat": "brett", "pfad": "/spiele/brettspiele/halma/halma.html", "api": "halma", "fensterApi": "Halma", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"variante": "klassisch", "anzahl": 2}, "felder": [{"schluessel":"variante","label":"Brettform","typ":"wahl","werte":[{"wert":"klassisch","text":"Klassisches Halma"},{"wert":"stern","text":"Sternhalma"},{"wert":"sprung","text":"Sprunghalma"}],"standard":"klassisch"}],
      "text": "Halma: die eigenen Figuren ins gegenüberliegende Haus bringen." },
    { "id": "minensucher", "name": "Minensucher", "kat": "brett", "pfad": "/spiele/raetsel/minesweeper/minesweeper.html", "api": "minensucher", "fensterApi": "Minensucher", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"variante": "gemeinsam", "stufe": "anfaenger"}, "felder": [{"schluessel":"variante","label":"Spielart","typ":"wahl","werte":[{"wert":"gemeinsam","text":"Gemeinsam"},{"wert":"gegeneinander","text":"Gegeneinander"}],"standard":"gemeinsam"},{"schluessel":"stufe","label":"Schwierigkeit","typ":"wahl","werte":[{"wert":"anfaenger","text":"Anfänger"},{"wert":"fortgeschritten","text":"Fortgeschritten"},{"wert":"experte","text":"Experte"}],"standard":"anfaenger"}],
      "text": "Minensucher: dasselbe Feld zu zweit – gemeinsam lösen oder gegeneinander." },
    { "id": "puzzle15", "name": "15-Puzzle", "kat": "brett", "pfad": "/spiele/puzzlespiele/puzzle15/puzzle15.html", "api": "puzzle15", "fensterApi": "Puzzle15", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"stufe": "vier"}, "felder": [{"schluessel":"stufe","label":"Größe","typ":"wahl","werte":[{"wert":"drei","text":"3 × 3"},{"wert":"vier","text":"4 × 4"},{"wert":"fuenf","text":"5 × 5"}],"standard":"vier"}],
      "text": "15-Puzzle: dasselbe Schiebepuzzle zu zweit – jederzeit abwechselnd oder mehrere Züge hintereinander." },
    { "id": "sokoban", "name": "Sokoban", "kat": "brett", "pfad": "/spiele/puzzlespiele/sokoban/sokoban.html", "api": "sokoban", "fensterApi": "Sokoban", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"level": 1}, "felder": [{"schluessel":"level","label":"Level","typ":"zahl","min":1,"max":100,"standard":1}],
      "text": "Sokoban: zwei Figuren auf einem Level – gemeinsam Kisten auf die Ziele schieben." },
    { "id": "bejeweled", "name": "Bejeweled", "kat": "brett", "pfad": "/spiele/puzzlespiele/bejeweled/bejeweled.html", "api": "bejeweled", "fensterApi": "Bejeweled", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Bejeweled: Juwelen tauschen, Kombos und Spezialsteine – 60 Sekunden Kopf-an-Kopf-Duell." },
    { "id": "samegame", "name": "SameGame", "kat": "brett", "pfad": "/spiele/puzzlespiele/samegame/samegame.html", "api": "samegame", "fensterApi": "SameGame", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"groesse": "normal", "schwierigkeit": "normal", "form": "quadrate", "darstellung": "kombiniert", "thema": "edelsteine"}, "felder": [{"schluessel":"groesse","label":"Größe","typ":"wahl","werte":[{"wert":"klein","text":"8 × 8"},{"wert":"normal","text":"12 × 10"},{"wert":"gross","text":"16 × 12"},{"wert":"extra","text":"20 × 15"}],"standard":"normal"},{"schluessel":"schwierigkeit","label":"Schwierigkeit","typ":"wahl","werte":[{"wert":"einfach","text":"Einfach (3 Farben)"},{"wert":"normal","text":"Normal (4 Farben)"},{"wert":"anspruchsvoll","text":"Anspruchsvoll (5 Farben)"},{"wert":"schwer","text":"Schwer (6 Farben)"}],"standard":"normal"},{"schluessel":"form","label":"Steinform","typ":"wahl","werte":[{"wert":"quadrate","text":"Quadrate"},{"wert":"rund","text":"Runde Steine"},{"wert":"sechseck","text":"Sechsecke"},{"wert":"raute","text":"Rauten"},{"wert":"stern","text":"Sterne"}],"standard":"quadrate"},{"schluessel":"darstellung","label":"Darstellung","typ":"wahl","werte":[{"wert":"farben","text":"Nur Farben"},{"wert":"symbole","text":"Nur Symbole"},{"wert":"kombiniert","text":"Farben + Symbole"},{"wert":"muster","text":"Farben + Muster"}],"standard":"kombiniert"},{"schluessel":"thema","label":"Thema","typ":"wahl","werte":[{"wert":"edelsteine","text":"Edelsteine"},{"wert":"neon","text":"Neon"},{"wert":"suessigkeiten","text":"Süßigkeiten"},{"wert":"metall","text":"Metall"}],"standard":"edelsteine"}],
      "text": "SameGame: gleichfarbige Gruppen wegklicken – allein, zu zweit am Gerät oder online mit abwechselnden Zügen." },
    { "id": "sudoku", "name": "Sudoku", "kat": "brett", "pfad": "/spiele/raetsel/sudoku/sudoku.html", "api": "sudoku", "fensterApi": "Sudoku", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"stufe": "mittel"}, "felder": [{"schluessel":"stufe","label":"Schwierigkeit","typ":"wahl","werte":[{"wert":"leicht","text":"Leicht (44 Vorgaben)"},{"wert":"mittel","text":"Mittel (36 Vorgaben)"},{"wert":"schwer","text":"Schwer (29 Vorgaben)"}],"standard":"mittel"}],
      "text": "Sudoku: dasselbe Rätsel zu zweit lösen – gemeinsam eintragen, Notizen teilen, Fehler korrigieren." },
    { "id": "risiko", "name": "Risiko", "kat": "brett", "pfad": "/spiele/brettspiele/risiko/risiko.html", "api": "risiko", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch", "fensterApi": "Risiko", "einstellungen": {"modus": "welt"}, "felder": [{"schluessel":"modus","label":"Spielmodus","typ":"wahl","werte":[{"wert":"welt","text":"Weltherrschaft"},{"wert":"schnell","text":"Schnellspiel"},{"wert":"kontinent","text":"Kontinentkrieg"},{"wert":"mission","text":"Geheime Mission"},{"wert":"hauptstadt","text":"Hauptstadtkrieg"},{"wert":"team","text":"Teamkrieg"}],"standard":"welt"}],
      "text": "Risiko: Welteroberung mit Armeen, Würfeln und geheimen Missionen für zwei bis sechs Spieler." },
    { "id": "labyrinth", "name": "Das verrückte Labyrinth", "kat": "brett", "pfad": "/spiele/brettspiele/verruecktes-labyrinth/verruecktes-labyrinth.html", "api": "labyrinth", "fensterApi": "Labyrinth", "min": 2, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"groesse","label":"Feldgröße","typ":"wahl","werte":[{"wert":5,"text":"5 × 5"},{"wert":7,"text":"7 × 7"},{"wert":9,"text":"9 × 9"}],"standard":7},{"schluessel":"aufgaben","label":"Aufgaben","typ":"wahl","werte":[{"wert":3,"text":"3 Aufgaben"},{"wert":5,"text":"5 Aufgaben"},{"wert":7,"text":"7 Aufgaben"}],"standard":5},{"schluessel":"kreuze","label":"Kreuze","typ":"wahl","werte":[{"wert":true,"text":"Mit Kreuzen"},{"wert":false,"text":"Ohne Kreuze"}],"standard":true}],
      "text": "Das verrückte Labyrinth: Gänge verschieben und Gegenstände einsammeln." },
    { "id": "schach", "name": "Schach", "kat": "brett", "pfad": "/spiele/brettspiele/schach/schach.html", "api": "schach", "fensterApi": "Schach", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Schach mit allen Regeln – matt oder Aufgabe." },
    { "id": "go", "name": "Go", "kat": "brett", "pfad": "/spiele/brettspiele/go/go.html", "api": "go", "fensterApi": "Go", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Go auf dem 9×9-Brett: Gebiet gewinnen und Steine schlagen." },
    { "id": "backgammon", "name": "Backgammon", "kat": "brett", "pfad": "/spiele/brettspiele/backgammon/backgammon.html", "api": "backgammon", "fensterApi": "Backgammon", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Backgammon: 24 Punkte, Würfel und der eigene Heimbereich." },
    { "id": "schiffe", "name": "Schiffe versenken", "kat": "brett", "pfad": "/spiele/brettspiele/schiffe/schiffe.html", "api": "schiffe", "fensterApi": "SchiffeVersenken", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"aufstellung","label":"Flottenaufstellung","typ":"wahl","werte":[{"wert":"selbst","text":"Selbst setzen"},{"wert":"zufall","text":"Zufällig"}],"standard":"selbst"}],
      "text": "Schiffe versenken: Flotten setzen und die des Gegners treffen." },
    { "id": "bingo", "name": "Bingo", "kat": "brett", "pfad": "/spiele/brettspiele/bingo/bingo.html", "api": "bingo", "fensterApi": "Bingo", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Bingo: Zahlen ziehen und Reihen auf der eigenen Karte abhaken." },
    { "id": "domino", "name": "Domino", "kat": "brett", "pfad": "/spiele/brettspiele/domino/domino.html", "api": "domino", "fensterApi": "Domino", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Domino: passende Steine anlegen, wer keinen hat, zieht nach." },
    { "id": "schlangen", "name": "Schlangen und Leitern", "kat": "brett", "pfad": "/spiele/brettspiele/schlangen/schlangen.html", "api": "schlangen", "fensterApi": "SchlangenUndLeitern", "min": 2, "max": 4, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Schlangen und Leitern: würfeln, klettern und wieder zurückfallen." },
    { "id": "gaensespiel", "name": "Gänsespiel", "kat": "brett", "pfad": "/spiele/brettspiele/gaensespiel/gaensespiel.html", "api": "gaensespiel", "fensterApi": "Gaensespiel", "min": 2, "max": 4, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Gänsespiel: das Rennen ums Brett mit seinen Glücksfeldern." },

    { "id": "pong", "name": "Pong", "kat": "weitere", "pfad": "/spiele/arcade/pong/pong.html", "api": "pong", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Pong: Schläger unten und oben, der Ball wird mit jedem Schlag schneller." },
    { "id": "airhockey", "name": "Airhockey", "kat": "weitere", "pfad": "/spiele/arcade/airhockey/airhockey.html", "api": "airhockey", "fensterApi": "AirHockey", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":3,"text":"3 Tore"},{"wert":5,"text":"5 Tore"},{"wert":7,"text":"7 Tore"},{"wert":10,"text":"10 Tore"}],"standard":7}],
      "text": "Airhockey: Schläger frei bewegen und den Puck ins Tor schießen – gegen den Gecko-Bot, zu zweit oder online." },
    { "id": "geckovolley", "name": "Gecko Volley", "kat": "weitere", "pfad": "/spiele/arcade/gecko-volley/gecko-volley.html", "api": "geckovolley", "fensterApi": "GeckoVolley", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"ziel","label":"Spielziel","typ":"wahl","werte":[{"wert":10,"text":"10"},{"wert":15,"text":"15"},{"wert":21,"text":"21"}],"standard":15}],
      "text": "Gecko Volley: elastische Geckos, Netz und Ball – Volleyball für zwei." },
    { "id": "geckowars", "name": "Gecko Wars", "kat": "weitere", "pfad": "/spiele/arcade/gecko-wars/index.html", "api": "geckowars", "fensterApi": "GeckoWars", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"fightersPerPlayer","label":"Kämpfer pro Spieler","typ":"wahl","werte":[{"wert":1,"text":"1 Kämpfer"},{"wert":2,"text":"2 Kämpfer"},{"wert":3,"text":"3 Kämpfer"},{"wert":4,"text":"4 Kämpfer"}],"standard":2},{"schluessel":"battle","label":"Gefechtsart","typ":"wahl","werte":[{"wert":"ffa","text":"Freies Gefecht"},{"wert":"team","text":"Teamkampf"}],"standard":"ffa"},{"schluessel":"map","label":"Karte","typ":"wahl","werte":[{"wert":"zufall","text":"Zufallskarte"},{"wert":"huegel","text":"Grüne Hügel"},{"wert":"canyon","text":"Roter Canyon"},{"wert":"inseln","text":"Inselbogen"},{"wert":"festung","text":"Alte Festung"}],"standard":"zufall"},{"schluessel":"arsenal","label":"Waffenarsenal","typ":"wahl","werte":[{"wert":"standard","text":"Standard · ausgewogen"},{"wert":"heavy","text":"Schwer · mehr Sprengkraft"},{"wert":"chaos","text":"Chaos · viel von allem"}],"standard":"standard"}],
      "text": "Gecko Wars: winzige Geckos, Winkel und Kraft – Artillerie-Duell für zwei." },
    { "id": "geckoreborn", "name": "Gecko Reborn", "kat": "weitere", "pfad": "/spiele/arcade/gecko-reborn/gecko-reborn.html", "api": "geckoreborn", "fensterApi": "GeckoReborn", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"stufe","label":"Schwierigkeit","typ":"wahl","werte":[{"wert":"gemuetlich","text":"Gemütlich"},{"wert":"normal","text":"Normal"},{"wert":"herausfordernd","text":"Herausfordernd"}],"standard":"normal"}],
      "text": "Gecko Reborn: gemeinsames Pixel-Roguelite – zu zweit durch den Flüsterwald bis zum Wurzelkönig." },
    { "id": "geckorunner", "name": "Gecko Runner", "kat": "weitere", "pfad": "/spiele/arcade/gecko-runner/gecko-runner.html", "api": "geckorunner", "fensterApi": "GeckoRunner", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Gecko Runner: Endless-Runner – springen, rutschen, Münzen sammeln, im Online-Rennen gegen den anderen Gecko." },
    { "id": "flappybird", "name": "Flappy Bird", "kat": "weitere", "pfad": "/spiele/arcade/flappybird/flappybird.html", "api": "flappybird", "fensterApi": "FlappyBird", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Flappy Bird: durch die Rohrlücken flattern – im Online-Rennen gegen den anderen Vogel." },
    { "id": "frogger", "name": "Frogger", "kat": "weitere", "pfad": "/spiele/arcade/frogger/frogger.html", "api": "frogger", "fensterApi": "Frogger", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Frogger: über Straße und Fluss nach Hause – im Online-Koop bringen zwei Frösche sich gemeinsam in die Buchten." },
    { "id": "pacman", "name": "Pac-Man", "kat": "weitere", "pfad": "/spiele/arcade/pacman/pacman.html", "api": "pacman", "fensterApi": "PacMan", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Pac-Man: gemeinsam alle Punkte fressen – im Online-Koop laufen zwei Pac-Man durch ein Labyrinth, die Geister gefährden beide." },
    { "id": "invaders", "name": "Space Invaders", "kat": "weitere", "pfad": "/spiele/arcade/invaders/invaders.html", "api": "invaders", "fensterApi": "SpaceInvaders", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Space Invaders: eine Alien-Invasion gemeinsam abwehren – im Online-Koop verteidigen zwei Geschütztürme dasselbe Feld." },
    { "id": "arkanoid", "name": "Arkanoid", "kat": "weitere", "pfad": "/spiele/arcade/arkanoid/arkanoid.html", "api": "arkanoid", "fensterApi": "Arkanoid", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Arkanoid: Steine zerlegen und den Ball gemeinsam halten – im Online-Koop steuern zwei Spieler je einen Schläger auf demselben Feld." },
    { "id": "voigtzone", "name": "Voigt Zone", "kat": "weitere", "pfad": "/spiele/arcade/zone/voigtzone.html", "api": "voigtzone", "fensterApi": "VoigtZone", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Voigt Zone: gemeinsam Linien ziehen und Flächen abgrenzen – im Online-Koop teilen sich zwei Figuren ein Feld, die Gegner bleiben für beide aktiv." },
    { "id": "geckoshooter", "name": "Gecko Shooter", "kat": "weitere", "pfad": "/spiele/arcade/gecko-shooter/gecko-shooter.html", "api": "geckoshooter", "fensterApi": "GeckoShooter", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Gecko Shooter: Moorhuhnjagd mit zwei Fadenkreuzen – im Online-Koop teilen sich beide Spieler ein Feld, gemeinsame Zeit und Teamwertung." },
    { "id": "tron", "name": "Tron", "kat": "weitere", "pfad": "/spiele/arcade/tron/tron.html", "api": "tron", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Tron: Lichtspuren ziehen – wer anstößt, verliert die Runde." },
    { "id": "bomberman", "name": "Bomberman", "kat": "weitere", "pfad": "/spiele/arcade/bomberman/bomberman.html", "api": "bomberman", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Bomberman: Bomben legen und den Gegner in die Flammen locken." },
    { "id": "bubble", "name": "Bubble Shooter", "kat": "weitere", "pfad": "/spiele/arcade/bubbleshooter/bubbleshooter.html", "api": "bubble", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Bubble Shooter: Blasen schießen und gleiche Farben sprengen." },
    { "id": "snake", "name": "Snake", "kat": "weitere", "pfad": "/spiele/arcade/snake/snake.html", "api": "snake", "min": 2, "max": 2, "profil": "echtzeit", "eintritt": "standard", "art": "tisch",
      "text": "Snake: fressen, wachsen und nicht in die eigene Spur fahren." },
    { "id": "tetris", "name": "Tetris", "kat": "weitere", "pfad": "/spiele/arcade/tetris/tetris.html", "api": "tetris", "min": 2, "max": 2, "profil": "runde", "eintritt": "einladung", "art": "einladung",
      "text": "Tetris: Reihen füllen – beide sehen das Feld des anderen." },
    { "id": "einsxeins", "name": "1×1-Rennen", "kat": "weitere", "pfad": "/spiele/raetsel/1x1/1x1.html", "api": "einsxeins", "fensterApi": "EinsMalEins", "min": 2, "max": 7, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"mode","label":"Rechenart","typ":"wahl","werte":[{"wert":"arithmetic","text":"Grundrechenarten"},{"wert":"equations","text":"Gleichungen"},{"wert":"memory","text":"Zahlen merken"},{"wert":"sequences","text":"Zahlenketten"}],"standard":"arithmetic"},{"schluessel":"level","label":"Stufe","typ":"zahl","min":1,"max":3,"standard":1}],
      "text": "1×1-Rennen: Kopfrechnen um die Wette – richtig rechnen bringt Punkte." },
    { "id": "ssp", "name": "Schere, Stein, Papier", "kat": "weitere", "pfad": "/spiele/quiz-und-partyspiele/scheresteinpapier/scheresteinpapier.html", "api": "ssp", "fensterApi": "SchereSteinPapier", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"variante": "b3"}, "felder": [{"schluessel": "variante", "label": "Spielvariante", "typ": "wahl", "werte": [{"wert": "b3", "text": "Best of 3"}, {"wert": "b5", "text": "Best of 5"}, {"wert": "b10", "text": "Best of 10"}, {"wert": "p10", "text": "Wer zuerst 10 Punkte erreicht"}], "standard": "b3"}],
      "text": "Schere, Stein, Papier: geheim wählen, gleichzeitig aufdecken und in Best of 3, 5, 10 oder bis 10 Punkte spielen – gegen den Bot oder online zu zweit." },
    { "id": "kopfoderzahl", "name": "Kopf oder Zahl", "kat": "weitere", "pfad": "/spiele/quiz-und-partyspiele/kopfoderzahl/kopfoderzahl.html", "api": "kopfoderzahl", "fensterApi": "KopfOderZahl", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Kopf oder Zahl: Münzwurf, Hoch oder Tief und Orakel – drei Modi, allein oder online zu zweit." },
    { "id": "weristes", "name": "Wer ist es?", "kat": "weitere", "pfad": "/spiele/quiz-und-partyspiele/wer-ist-es/wer-ist-es.html", "api": "weristes", "fensterApi": "WerIstEs", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "Wer ist es?: Fragen stellen, Figuren ausschließen und die geheime Person erraten – gegen den Bot, zu zweit am Gerät oder online." },
    { "id": "sos", "name": "SOS", "kat": "brett", "pfad": "/spiele/brettspiele/sos/sos.html", "api": "sos", "fensterApi": "SOS", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch",
      "text": "SOS: abwechselnd S oder O setzen, Dreierfolgen bilden und mit jedem SOS am Zug bleiben – gegen den Bot oder online zu zweit." },
    { "id": "galgen", "name": "Galgenmännchen", "kat": "weitere", "pfad": "/spiele/raetsel/galgen/galgen.html", "api": "galgen", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"variante","label":"Variante","typ":"wahl","werte":[{"wert":"klassisch","text":"Klassisch (8 Fehler)"},{"wert":"streng","text":"Streng (6 Fehler)"},{"wert":"ohnehilfe","text":"Ohne Hinweis"},{"wert":"leicht","text":"Leicht (kurze Wörter)"}],"standard":"klassisch"}],
      "text": "Galgenmännchen: reihum raten – wer das letzte Feld füllt, gewinnt." },
    { "id": "quizshow", "name": "Scherzshow", "kat": "weitere", "pfad": "/spiele/quiz-und-partyspiele/quizshow/quizshow.html", "api": "quiz", "fensterApi": "Scherzshow", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"modus","label":"Spielmodus","typ":"wahl","werte":[{"wert":"tempo","text":"Geschwindigkeitsquiz"},{"wert":"punkte","text":"Punktequiz"}],"standard":"tempo"},{"schluessel":"kat","label":"Kategorie","typ":"wahl","werte":[{"wert":"","text":"Alle Kategorien"},{"wert":"scherz","text":"Klassische Scherzfragen"},{"wert":"wortspiel","text":"Wortspiele"},{"wert":"denkfalle","text":"Denkfallen"},{"wert":"absurd","text":"Absurde Situationen"},{"wert":"fangfrage","text":"Lustige Fangfragen"},{"wert":"bescheuert","text":"Völlig bescheuerte Fragen"},{"wert":"allekinder","text":"Alle Kinder"},{"wert":"rekorde","text":"Kuriose Weltrekorde"},{"wert":"fakten","text":"Verrückte Fakten"},{"wert":"tier","text":"Tierisch daneben"},{"wert":"welt","text":"Unglaubliche Welt"},{"wert":"frech","text":"Frech & zweideutig"}],"standard":""},{"schluessel":"runden","label":"Fragen","typ":"wahl","werte":[{"wert":5,"text":"5 Fragen"},{"wert":10,"text":"10 Fragen"},{"wert":15,"text":"15 Fragen"}],"standard":5}],
      "text": "Scherzfragen im Studio: vier Antworten, schnelle Finger oder ruhige Punkte – Wissen ist ausdrücklich nicht gefragt." },
    { "id": "wortsuche", "name": "Wortsuche", "kat": "weitere", "pfad": "/spiele/raetsel/wortsuche/wortsuche.html", "api": "wortsuche", "min": 2, "max": 6, "profil": "runde", "eintritt": "standard", "art": "tisch", "felder": [{"schluessel":"kante","label":"Brettgröße","typ":"wahl","werte":[{"wert":8,"text":"8 × 8"},{"wert":10,"text":"10 × 10"}],"standard":10},{"schluessel":"worte","label":"Wörter","typ":"wahl","werte":[{"wert":4,"text":"4"},{"wert":5,"text":"5"},{"wert":6,"text":"6"},{"wert":7,"text":"7"},{"wert":8,"text":"8"}],"standard":8}],
      "text": "Wortsuche: beide suchen im selben Gitter – wer mehr Wörter findet." },
    {"id": "dingbat", "name": "Game Boy", "kat": "weitere", "pfad": "/spiele/retro/dingbat/index.html", "api": "dingbat", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"abbild": "8"}, "felder": [{"schluessel": "abbild", "label": "Link-Kabel-Spiel", "typ": "wahl", "werte": [{"wert": "8", "text": "Mario Kart – Super Circuit"}, {"wert": "1", "text": "Bomberman Tournament"}, {"wert": "2", "text": "Crash Bandicoot 2 – N-Tranced"}, {"wert": "3", "text": "Donkey Kong Country 3"}, {"wert": "4", "text": "Digimon Racing"}, {"wert": "5", "text": "F-Zero – Maximum Velocity"}, {"wert": "6", "text": "Kirby & the Amazing Mirror"}, {"wert": "7", "text": "Zelda – A Link to the Past & Four Swords"}, {"wert": "9", "text": "Shining Soul II"}, {"wert": "10", "text": "Street Fighter Alpha 3"}], "standard": "8"}], "text": "Zu zweit über das Link-Kabel spielen."},
    { "id": "c64", "name": "C64", "kat": "weitere", "pfad": "/spiele/retro/c64/index.html", "api": "c64", "min": 2, "max": 2, "profil": "runde", "eintritt": "standard", "art": "tisch", "einstellungen": {"abbild": "bubble-bobble"}, "felder": [{"schluessel":"abbild","label":"C64-Spiel","typ":"wahl","werte":[{"wert":"archon-2-adept","text":"Archon II – Adept"},{"wert":"archon-3-exciter","text":"Archon III – Exciter"},{"wert":"bop-n-rumble","text":"Bop 'n Rumble"},{"wert":"bubble-bobble","text":"Bubble Bobble"},{"wert":"mehrspieler-test","text":"Mehrspieler-Test (frei)"}],"standard":"bubble-bobble"}],
      "text": "C64 zu zweit: jeder spielt auf eigenem Emulator, Spieler 1 an Joystick-Port 1, Spieler 2 an Port 2 – nur Eingaben laufen über den Connector." },
    { "id": "malen", "name": "Malen", "kat": "weitere", "pfad": "/spiele/werkzeuge/malen/malen.html", "api": "malen", "min": 2, "max": 8, "profil": "runde", "eintritt": "gemeinsam", "art": "gemeinsam",
      "text": "Malen: eine gemeinsame Fläche, alle malen gleichzeitig darauf." }
  ]
};

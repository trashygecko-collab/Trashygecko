/* Spieldaten – die eine Quelle für Spielhalle (spiele.html) und Connector.

   Kategorien, Spiele, Kurztexte und Highlights stehen nur noch hier. Der
   Connector laedt diese Datei; die Spielhalle (spiele.html) ist eine fertige
   Seite, deren Karten aus dieser Liste entstanden sind. Nach einer Aenderung
   hier muss spiele.html nachgezogen werden (der Android-Bau erzeugt seine
   Fassung dagegen selbst aus dieser Datei).

   Merkmale (an den Spielseiten geprüft, Stand 24.11.2026):
     solo     allein spielbar (Solo-Modus oder Gegner-KI)
     lokal    Mehrspieler am selben Gerät
     zwei     lokal mit zwei Personen spielbar (Arschloch: lokal erst ab drei)
     computer, highscore, controller   wie bisher

   „online“ steht bewusst nicht in den Merkmalen: online ist nur, was im
   multiplayer-register.js steht (echte Connector-Anbindung). Connector und
   Spielhalle leiten das daraus ab; in spiele.html stehen die Merkmale fest
   in den Karten und muessen dort nachgezogen werden.

   Nicht in dieser Liste: malen/malen.html. Das ist ein gemeinsames
   Kritzelbrett ohne Ziel, Punkte und Sieger; es steht als Werkzeug-Kachel in
   spiele.html und nur für den gemeinsamen Raum im Register. */
window.TGSpieldaten = (function () {
 var KATEGORIEN = [
    { id: "wuerfel", name: "Würfelspiele", akzent: "#8fd0a8",
      text: "Kniffel, 10.000, Mäxchen – hier entscheiden die Würfel." },
    { id: "karten", name: "Kartenspiele", akzent: "#e8cd8e",
      text: "UNO, Mau Mau, Poker und Solitär – alles mit einem Blatt Karten." },
    { id: "brett", name: "Brettspiele", akzent: "#7fb7e8",
      text: "Schach, Mühle, Halma, Risiko – Brett- und Gesellschaftsspiele." },
    { id: "denk", name: "Denkspiele", akzent: "#b9a0e8",
      text: "Sudoku, Memory, Mastermind – knobeln, merken und kombinieren." },
    { id: "arcade", name: "Arcade und Geschicklichkeit", akzent: "#f0a35e",
      text: "Pac-Man, Tetris, Snake, Flipper – Klassiker und ruhige Finger." },
    { id: "quiz", name: "Quiz und Partyspiele", akzent: "#ef9e9e",
      text: "Rateshows und Partyspiele – schnell antworten, gemeinsam lachen." }
  ];
 var SPIELE = [
    /* --- Kartenspiele -------------------------------------------------- */
    ["Arschloch", "kartenspiele/arschloch/arschloch.html", "karten", "lokal"],
    ["Baccara", "kartenspiele/baccara/baccara.html", "karten", "lokal computer", "baccarat"],
    ["Cabo", "kartenspiele/cabo/cabo.html", "karten", "lokal computer"],
    ["Mau Mau", "kartenspiele/maumau/maumau.html", "karten", "solo computer", "maumau"],
    ["Poker", "kartenspiele/poker/poker.html", "karten", "solo lokal zwei computer", "texas holdem strip"],
    ["Rommé", "kartenspiele/romme/romme.html", "karten", "lokal computer", "romme rummy"],
    ["Canasta", "kartenspiele/canasta/canasta.html", "karten", "solo computer", "canasta canastra"],
    ["Bridge", "kartenspiele/bridge/bridge.html", "karten", "solo computer", "rubber reizen dummy kontrakt sans atout"],
    ["Watten", "kartenspiele/watten/watten.html", "karten", "solo computer", "schlag trumpf kritische max welle spitz ausschaffen maschine"],
    ["Binokel", "kartenspiele/binokel/binokel.html", "karten", "solo computer", "reizen dabb druecken melden familie binokel"],
    ["Gaigel", "kartenspiele/gaigel/gaigel.html", "karten", "solo computer", "talon trumpf melden gigackel"],
    ["Schafkopf", "kartenspiele/schafkopf/schafkopf.html", "karten", "solo computer", "rufspiel wenz solo tout tarif"],
    ["Doppelkopf", "kartenspiele/doppelkopf/doppelkopf.html", "karten", "solo computer", "vorbehalt re kontra hochzeit dulle fuchs karlchen"],
    ["Sechsundsechzig", "kartenspiele/sechsundsechzig/sechsundsechzig.html", "karten", "lokal zwei computer", "66"],
    ["Skat", "kartenspiele/skat/skat.html", "karten", "solo computer", "reizen trumpf grand null ramsch"],
    ["17 und 4", "kartenspiele/siebzehn/siebzehn.html", "karten", "lokal zwei computer", "blackjack siebzehn"],
    ["SKYJO", "kartenspiele/skyjo/skyjo.html", "karten", "lokal zwei"],
    ["Solitär", "kartenspiele/solitaer/solitaer.html", "karten", "solo", "klondike spider freecell pyramid tripeaks patience solitaire"],
    ["31 Schwimmen", "kartenspiele/schwimmen/schwimmen.html", "karten", "lokal zwei computer", "einunddreissig knack"],
    ["UNO", "kartenspiele/uno/uno.html", "karten", "lokal zwei"],

    /* --- Würfelspiele -------------------------------------------------- */
    ["10.000", "brettspiele/zehntausend/zehntausend.html", "wuerfel", "lokal zwei computer", "10000 zehntausend"],
    ["Chicago", "brettspiele/chicago/chicago.html", "wuerfel", "lokal zwei computer"],
    ["Kniffel", "brettspiele/kniffel/kniffel.html", "wuerfel", "lokal zwei computer", "yahtzee"],
    ["Lügen Mäxchen", "brettspiele/maexchen/maexchen.html", "wuerfel", "lokal zwei computer", "maexchen mäxchen"],
    ["Ferkelspiel", "brettspiele/ferkelspiel/ferkelspiel.html", "wuerfel", "lokal zwei computer", "ferkel rombol 6407 schweinchen"],
    ["Pig", "brettspiele/pig/pig.html", "wuerfel", "lokal zwei computer", "schweinchen"],
    ["Ship Captain Crew", "brettspiele/shipcrew/shipcrew.html", "wuerfel", "lokal zwei computer", "schiffe versenken"],

    /* --- Würfelspiel-Sammlung (lokal am selben Gerät) ------------------- */
    ["Der Turm", "wuerfelspiele/der-turm.html", "wuerfel", "lokal zwei computer"],
    ["Eins bis Sechzehn", "wuerfelspiele/eins-bis-sechzehn.html", "wuerfel", "lokal zwei computer"],
    ["Fenster würfeln", "wuerfelspiele/fenster.html", "wuerfel", "lokal zwei computer"],
    ["Rentmeister", "wuerfelspiele/rentmeister.html", "wuerfel", "lokal zwei computer"],
    ["Streichhölzer auswürfeln", "wuerfelspiele/streichhoelzer.html", "wuerfel", "lokal zwei computer", "streichhoelzer"],
    ["Teure Sieben", "wuerfelspiele/teure-sieben.html", "wuerfel", "lokal zwei computer"],
    ["Unter oder über sieben", "wuerfelspiele/unter-oder-ueber.html", "wuerfel", "lokal zwei computer"],
    ["Würfelpoker", "wuerfelspiele/wuerfelpoker.html", "wuerfel", "lokal zwei computer", "poker würfel"],

    /* --- Brettspiele --------------------------------------------------- */
    ["Backgammon", "brettspiele/backgammon/backgammon.html", "brett", "lokal zwei"],
    ["Bingo", "brettspiele/bingo/bingo.html", "brett", "solo lokal zwei"],
    ["Dame", "brettspiele/dame/dame.html", "brett", "lokal zwei", "checkers"],
    ["Das verrückte Labyrinth", "brettspiele/verruecktes-labyrinth/verruecktes-labyrinth.html", "brett", "lokal zwei computer", "gaenge schieben schaetze labyrinth"],
    ["Domino", "brettspiele/domino/domino.html", "brett", "lokal zwei computer"],
    ["Gänsespiel", "brettspiele/gaensespiel/gaensespiel.html", "brett", "lokal zwei", "ganzespiel"],
    ["Go", "brettspiele/go/go.html", "brett", "lokal zwei", "goban baduk"],
    ["Halma", "brettspiele/halma/halma.html", "brett", "solo lokal zwei computer", "sternhalma sprunghalma"],
    ["Hold the Line", "brettspiele/hold/holdtheline.html", "brett", "lokal zwei"],
    ["Käsekästchen", "brettspiele/kaesekaestche/kaesekaestche.html", "brett", "lokal zwei", "punkte verbinden dots boxes"],
    ["Kalaha", "brettspiele/kalaha/kalaha.html", "brett", "lokal zwei", "mancala"],
    ["Mahjong", "brettspiele/mahjong/mahjong.html", "brett", "solo", "mahjongg steine"],
    ["Mensch ärgere dich nicht", "brettspiele/menschaerger/menschaerger.html", "brett", "lokal zwei", "ludo"],
    ["Mühle", "brettspiele/muehle/muehle.html", "brett", "lokal zwei", "muehle"],
    ["Reversi", "brettspiele/reversi/reversi.html", "brett", "lokal zwei", "othello"],
    ["Risiko – Welt erobern", "brettspiele/risiko/risiko.html", "brett", "lokal zwei computer", "erobern weltkarte strategie armeen wuerfel"],
    ["Schach", "brettspiele/schach/schach.html", "brett", "lokal zwei", "chess"],
    ["Schiffe versenken", "brettspiele/schiffe/schiffe.html", "brett", "", "battleship flotte"],
    ["Schlangen und Leitern", "brettspiele/schlangen/schlangen.html", "brett", "lokal zwei", "leiterlispiel"],
    ["Sim", "brettspiele/sim/sim.html", "brett", "lokal zwei", "verbindungslinien"],
    ["SOS", "brettspiele/sos/sos.html", "brett", "solo", "sos buchstaben strategie zwei spieler online bot"],
    ["Tic Tac Toe", "brettspiele/tictac/tictactoe.html", "brett", "lokal zwei", "tic-tac-toe drei gewinnt"],
    ["Vier gewinnt", "brettspiele/viergewinnt/viergewinnt.html", "brett", "lokal zwei", "connect four"],

    /* --- Denkspiele ---------------------------------------------------- */
    ["1×1-Training", "1x1/1x1.html", "denk", "solo", "einmaleins rechnen mathe"],
    ["Bejeweled", "bejeweled/bejeweled.html", "denk", "solo highscore", "juwelen match 3 online duell zwei spieler"],
    ["Galgenmännchen", "brettspiele/galgen/galgen.html", "denk", "solo", "hangman galgen"],
    ["Lights Out", "lightsout/lightsout.html", "denk", "solo highscore", "lichter"],
    ["Mastermind", "brettspiele/mastermind/mastermind.html", "denk", "solo highscore", "farbcode"],
    ["Memory", "brettspiele/memory/memory.html", "denk", "solo highscore", "kartenspiel gedaechtnis"],
    ["Minensucher", "minesweeper/minesweeper.html", "denk", "solo highscore", "minesweeper"],
    ["Paare finden", "brettspiele/paare/paare.html", "denk", "solo", "memory paare"],
    ["15-Puzzle", "puzzle15/puzzle15.html", "denk", "solo online highscore", "schiebepuzzle puzzel"],
    ["SameGame", "samegame/samegame.html", "denk", "solo lokal zwei highscore", "steine wegklicken gruppen formen"],
    ["Schere, Stein, Papier", "brettspiele/scheresteinpapier/scheresteinpapier.html", "denk", "solo", "schnick schnack schnuck duell"],
    ["Kopf oder Zahl", "brettspiele/kopfoderzahl/kopfoderzahl.html", "denk", "solo", "kopf zahl muenze hoch tief wuerfel orakel glueck"],
    ["Sokoban", "sokoban/sokoban.html", "denk", "solo online highscore", "kisten schieben"],
    ["Steine-Solitär", "brettspiele/solitaer/solitaer.html", "denk", "solo highscore", "solitär solitaire peg steine"],
    ["21 Streichhölzer", "brettspiele/streichholzspiel/streichholzspiel.html", "denk", "lokal zwei", "streichhoelzer nim"],
    ["Sudoku", "sudoku/sudoku.html", "denk", "solo highscore", "raetsel zahlen gemeinsam"],
    ["Wortsuche", "brettspiele/wortsuche/wortsuche.html", "denk", "solo", "wortsalat buchstaben"],

    /* --- Quiz und Partyspiele ------------------------------------------ */
    ["Scherzshow", "quizshow/quizshow.html", "quiz", "", "quiz scherzfragen witze rate show"],

    /* --- Arcade und Geschicklichkeit ----------------------------------- */
    ["Arkanoid", "arkanoid/arkanoid.html", "arcade", "solo highscore", "breakout schlaeger"],
    ["Bubble Shooter", "bubbleshooter/bubbleshooter.html", "arcade", "solo lokal zwei highscore", "blasen"],
    ["Flappy Bird", "flappybird/flappybird.html", "arcade", "solo highscore", "flappy"],
    ["Frogger", "frogger/frogger.html", "arcade", "solo highscore", "frosch"],
    ["Gold Miner", "goldminer/goldminer.html", "arcade", "solo", "goldgraeber haken"],
    ["Pac-Man", "pacman/pacman.html", "arcade", "solo highscore", "pacman geister"],
    ["Pong", "pong/pong.html", "arcade", "lokal zwei computer highscore"],
    ["Gecko Volley", "gecko-volley/gecko-volley.html", "arcade", "solo lokal zwei computer", "volleyball blobby gecko"],
    ["Gecko Reborn", "arcade/gecko-reborn/gecko-reborn.html", "arcade", "solo", "roguelite pixel abenteuer wald koop"],
    ["Gecko Runner", "arcade/gecko-runner/gecko-runner.html", "arcade", "solo", "endless runner gecko springen rutschen muenzen rennen"],
    ["Snake", "snake/snake.html", "arcade", "solo highscore", "nokia schlange"],
    ["Space Invaders", "invaders/invaders.html", "arcade", "solo highscore", "invaders alien"],
    ["Super Pimmelchen", "pimmel/spimmel.html", "arcade", "solo highscore", "spimmel retro"],
    ["Tetris", "tetris/tetris.html", "arcade", "solo", "kloetze steine"],
    ["Tron", "tron/tron.html", "arcade", "lokal zwei", "lichtrennen lightcycle"],
    ["Voigt Zone", "zone/voigtzone.html", "arcade", "solo", "qix flaechen"],
    ["Bomberman", "bomberman/bomberman.html", "arcade", "lokal zwei", "bombe"],
    ["Flipper", "flipper/flipper.html", "arcade", "solo highscore", "pinball"],
    ["Labyrinth Plus!", "brettspiele/labyrinth/labyrinth.html", "arcade", "solo highscore", "kugel kippen"],
    ["Tower Bloxx", "towerbloxx/towerbloxx.html", "arcade", "solo highscore", "turm stapeln"],
    ["Doodle Jump", "doodlejump/doodlejump.html", "arcade", "solo highscore", "springen plattformen"],
    ["Durst", "durst/durst.html", "arcade", "solo", "bier level abenteuer"],
    ["Rotlicht", "rotlicht/rotlicht.html", "arcade", "solo", "idle clicker wirtschaft imperium"],
    ["Gecko Wars", "gecko-wars/index.html", "arcade", "lokal zwei computer", "gecko artillerie kanone panzer explosions"],
    ["Gecko Shooter", "arcade/gecko-shooter/gecko-shooter.html", "arcade", "solo highscore", "moorhuhn vogel schiessen arcade drei welten"],
    ["Bop 'n Rumble", "arcade/bop-n-rumble/bop-n-rumble.html", "arcade", "solo highscore", "bop rumble boxen schlaegerei beat em up strasse"],

    /* --- Werkzeuge & Extras ------------------------------------------- */
    /* Ohne eigene Kategorie: Sie stehen im Bereich „Weitere“ unter Malen. */
    ["Würfelbecher", "wuerfel/wuerfel.html", "extras", "", "würfel becher sechs festhalten"],
    ["Sanduhr", "sanduhr/sanduhr.html", "extras", "", "sanduhr timer laufzeit"],
    ["Taschenrechner", "rechner/rechner.html", "extras", "", "rechner taschenrechner neon"],
    ["C64-Spiele", "c64/index.html", "extras", "lokal zwei controller", "c64 commodore retro emulator joystick touch bubble bobble"]
  ];
 var TEXTE = {
    "gecko-wars/index.html": "Rundenbasierte Artillerie: Winkel, Kraft und Gelände im Duell der Geckos.",
    "kartenspiele/arschloch/arschloch.html": "Karten abwerfen und am Ende die Plätze tauschen.",
    "kartenspiele/baccara/baccara.html": "Auf Spieler, Bank oder Unentschieden setzen – näher an neun gewinnt.",
    "kartenspiele/cabo/cabo.html": "Vier verdeckte Karten tauschen und möglichst niedrig bleiben.",
    "kartenspiele/maumau/maumau.html": "Farbe oder Zahl bedienen, sieben ziehen, Mau sagen.",
    "kartenspiele/poker/poker.html": "Texas Hold'em klassisch oder als Strip-Poker – gegen Bots, am Gerät und online.",
    "kartenspiele/romme/romme.html": "Sätze und Folgen auslegen, Joker tauschen – wer zuerst alle Karten los ist, gewinnt.",
    "kartenspiele/schafkopf/schafkopf.html": "Schafkopf: zu viert rufen, Wenz oder Solo ansagen, Stiche sammeln und nach Tarif abrechnen – gegen drei Bots oder online.",
    "kartenspiele/canasta/canasta.html": "Canasta: zu viert in zwei Teams Figuren auslegen, Canastas bauen, rote Dreien sammeln und mit der Ablage punkten – gegen drei Bots oder online.",
    "kartenspiele/bridge/bridge.html": "Bridge: zu viert in zwei Teams reizen, einen Kontrakt spielen, Stiche sammeln und im Rubber abrechnen – gegen drei Bots oder online.",
    "kartenspiele/watten/watten.html": "Watten: zu viert in zwei Teams Schlag und Trumpf ansagen, drei Stiche holen, ausschaffen und bis 11 oder 15 Punkte spielen – gegen drei Bots oder online.",
    "kartenspiele/binokel/binokel.html": "Binokel: zu viert in zwei Teams reizen, Dabb tauschen und drücken, Trumpf wählen, melden und mit Familien, Binokel und Stichen bis 500, 1000 oder 1500 Punkte spielen – gegen drei Bots oder online.",
    "kartenspiele/gaigel/gaigel.html": "Gaigel: zu viert in zwei Teams mit 48 Karten um 101 Augen spielen, vom Talon nachziehen, König und Ober melden und Gigackel holen – gegen drei Bots oder online.",
    "kartenspiele/doppelkopf/doppelkopf.html": "Doppelkopf: zu viert Vorbehalt ansagen, mit Re und Kontra zwölf Stiche holen und mit Ansagen, Absagen und Sonderpunkten abrechnen – gegen drei Bots oder online.",
    "kartenspiele/sechsundsechzig/sechsundsechzig.html": "24 Karten, Stiche sammeln und 66 Punkte erreichen.",
    "kartenspiele/skat/skat.html": "Skat: zu dritt reizen, Spielart wählen, zehn Stiche spielen und nach Spielwert abrechnen – gegen zwei Bots oder online.",
    "kartenspiele/siebzehn/siebzehn.html": "Gegen die Bank auf 21 kommen, ohne zu überkaufen.",
    "kartenspiele/skyjo/skyjo.html": "Karten aufdecken und tauschen – die niedrigste Summe gewinnt.",
    "kartenspiele/solitaer/solitaer.html": "Klondike, Spider und mehr – Kartenlegen in Ruhe.",
    "kartenspiele/schwimmen/schwimmen.html": "Drei Karten tauschen und klopfen – wer am nächsten an 31 ist.",
    "kartenspiele/uno/uno.html": "Farben wechseln, aussetzen und mit +2 und +4 ärgern.",

    "brettspiele/zehntausend/zehntausend.html": "Sechs Würfel, Punkte sichern – wer zuerst 10.000 hat.",
    "brettspiele/chicago/chicago.html": "Filze, Würfe und der beste Wurf der Runde.",
    "brettspiele/kniffel/kniffel.html": "Fünf Würfel, drei Würfe, 13 Kategorien.",
    "brettspiele/maexchen/maexchen.html": "Zwei verdeckte Würfel, Ansage und Zweifel.",
    "brettspiele/ferkelspiel/ferkelspiel.html": "Schweinchen in die Mulden setzen, volle Mulden einsammeln, die 6 durchs Loch.",
    "brettspiele/pig/pig.html": "Würfeln und sammeln – aber vor der Eins aufhören.",
    "brettspiele/shipcrew/shipcrew.html": "Schiff, Kapitän, Crew – dann 500 Punkte sammeln.",
    "wuerfelspiele/der-turm.html": "Eigene Stichzahl treffen und Steine aus dem Turm holen.",
    "wuerfelspiele/eins-bis-sechzehn.html": "Die Zahlen 1 bis 16 aus drei Würfeln bilden.",
    "wuerfelspiele/fenster.html": "Nur Zweien zählen – eine 1, zwei 4, drei 9.",
    "wuerfelspiele/rentmeister.html": "Sechs feste Zahlen, jede mal einem gewählten Würfel.",
    "wuerfelspiele/streichhoelzer.html": "Einsen nach links, Sechsen in die Mitte – Hölzer räumen.",
    "wuerfelspiele/teure-sieben.html": "2–6 und 8–12 streichen, die Sieben zählt doppelt.",
    "wuerfelspiele/unter-oder-ueber.html": "Vor dem Wurf ansagen – richtig bringt Punkte.",
    "wuerfelspiele/wuerfelpoker.html": "Fünf Würfel, zwei Nachwürfe, volle Pokerwertung.",

    "brettspiele/backgammon/backgammon.html": "24 Punkte, Würfel und der eigene Heimbereich.",
    "brettspiele/bingo/bingo.html": "Zahlen im Fünf-Sekunden-Takt, Reihen auf der eigenen Karte markieren.",
    "brettspiele/dame/dame.html": "Mit Schlagzwang – wer keine Figur mehr hat, verliert.",
    "brettspiele/verruecktes-labyrinth/verruecktes-labyrinth.html": "Gänge verschieben und Gegenstände einsammeln.",
    "brettspiele/domino/domino.html": "Passende Steine anlegen, sonst nachziehen.",
    "brettspiele/gaensespiel/gaensespiel.html": "Das Rennen ums Brett mit seinen Glücksfeldern.",
    "brettspiele/go/go.html": "Auf 9×9 Gebiet gewinnen und Steine schlagen.",
    "brettspiele/halma/halma.html": "Figuren ins gegenüberliegende Haus bringen.",
    "brettspiele/hold/holdtheline.html": "Die eigene Linie gegen den Gegner halten.",
    "brettspiele/kaesekaestche/kaesekaestche.html": "Linien ziehen und Kästchen schließen.",
    "brettspiele/kalaha/kalaha.html": "Steine verteilen und im eigenen Kasten sammeln.",
    "brettspiele/mahjong/mahjong.html": "Steinpaare finden und das Brett abräumen.",
    "brettspiele/menschaerger/menschaerger.html": "Würfeln, rauswerfen und als Erster im Ziel.",
    "brettspiele/muehle/muehle.html": "Setzen, ziehen, Mühlen schließen und Steine abräumen.",
    "brettspiele/reversi/reversi.html": "Steine einschließen und umdrehen – Mehrheit gewinnt.",
    "brettspiele/risiko/risiko.html": "Armeen, Würfel und Missionen – die Welt erobern.",
    "brettspiele/schach/schach.html": "Alle Regeln, matt oder Aufgabe.",
    "brettspiele/schiffe/schiffe.html": "Flotten setzen und die des Gegners treffen.",
    "brettspiele/schlangen/schlangen.html": "Würfeln, klettern und wieder zurückfallen.",
    "brettspiele/sim/sim.html": "Linien setzen – wer das letzte Dreieck schließt, verliert.",
    "brettspiele/tictac/tictactoe.html": "Drei gewinnt auf dem Neon-Brett.",
    "brettspiele/viergewinnt/viergewinnt.html": "Steine fallen lassen und vier in eine Reihe bringen.",

    "1x1/1x1.html": "Einmaleins üben – gegen die Zeit oder andere.",
    "bejeweled/bejeweled.html": "Juwelen tauschen, Kombos und Spezialsteine – solo oder im Online-Duell.",
    "brettspiele/galgen/galgen.html": "Buchstaben raten, bevor das Männchen fertig ist.",
    "lightsout/lightsout.html": "Lichter ausschalten – jeder Klick kippt die Nachbarn.",
    "brettspiele/mastermind/mastermind.html": "Den Farbcode in möglichst wenigen Versuchen knacken.",
    "brettspiele/memory/memory.html": "Kartenpaare finden und im Kopf behalten.",
    "brettspiele/scheresteinpapier/scheresteinpapier.html": "Drei Handzeichen, ein Duell – geheim wählen und aufdecken.",
    "brettspiele/kopfoderzahl/kopfoderzahl.html": "Münze, Würfel oder Orakel – drei Modi für allein oder zu zweit.",
    "brettspiele/sos/sos.html": "Abwechselnd S oder O setzen, SOS bilden und am Zug bleiben.",
    "minesweeper/minesweeper.html": "Minen markieren, ohne auf eine zu treten.",
    "brettspiele/paare/paare.html": "Dasselbe Brett lösen – wer ist schneller?",
    "puzzle15/puzzle15.html": "Steine schieben, bis die Zahlen stimmen.",
    "samegame/samegame.html": "Gleichfarbige Gruppen wegklicken – allein, zu zweit am Gerät oder online mit abwechselnden Zügen.",
    "sokoban/sokoban.html": "Kisten in die richtigen Ecken schieben.",
    "brettspiele/solitaer/solitaer.html": "Steine überspringen, bis nur einer übrig bleibt.",
    "brettspiele/streichholzspiel/streichholzspiel.html": "Reihum ein bis drei nehmen – wer das letzte nimmt, verliert.",
    "sudoku/sudoku.html": "Zahlen 1 bis 9 in jede Reihe, Spalte und Box – allein oder kooperativ zu zweit online.",
    "brettspiele/wortsuche/wortsuche.html": "Wörter im Buchstabengitter finden.",

    "quizshow/quizshow.html": "Vier Antworten, schnelle Finger – Wissen ist nicht gefragt.",

    "arkanoid/arkanoid.html": "Mit dem Schläger den Ball halten und Steine abbrechen.",
    "bubbleshooter/bubbleshooter.html": "Blasen schießen und gleiche Farben sprengen.",
    "flappybird/flappybird.html": "Durch die Lücken flattern, so weit es geht.",
    "frogger/frogger.html": "Über Straße und Fluss nach Hause.",
    "goldminer/goldminer.html": "Mit dem Haken Gold und Schätze hochziehen.",
    "pacman/pacman.html": "Punkte fressen und den Geistern entkommen.",
    "pong/pong.html": "Schläger unten und oben – der Ball wird schneller.",
    "gecko-volley/gecko-volley.html": "Elastische Geckos, Netz und Ball – Volleyball mit drei Designs.",
    "arcade/gecko-reborn/gecko-reborn.html": "Kleines Pixel-Roguelite: Flüsterwald, Beute, Skilltree – allein oder zu zweit online.",
    "arcade/gecko-runner/gecko-runner.html": "Endless-Runner mit eigenem Gecko: springen, rutschen, Münzen sammeln – allein oder gegen einen Freund online.",
    "snake/snake.html": "Fressen, wachsen und nicht in die eigene Spur fahren.",
    "invaders/invaders.html": "Reihen von Aliens abschießen und Deckung nutzen.",
    "pimmel/spimmel.html": "Retro-Hüpfer mit eigenen Leveln.",
    "tetris/tetris.html": "Reihen füllen, bevor der Stapel oben ankommt.",
    "tron/tron.html": "Lichtspuren ziehen – wer anstößt, verliert.",
    "zone/voigtzone.html": "Flächen abgrenzen und Gegner aussperren.",
    "bomberman/bomberman.html": "Bomben legen und den Gegner in die Flammen locken.",
    "flipper/flipper.html": "Die Kugel mit den Flippern oben halten.",
    "brettspiele/labyrinth/labyrinth.html": "Kugel durchs Labyrinth kippen und Ziele treffen.",
    "towerbloxx/towerbloxx.html": "Stockwerke stapeln, bis der Turm wächst.",
    "doodlejump/doodlejump.html": "Plattform für Plattform nach oben springen.",
    "durst/durst.html": "Level-Abenteuer – Flaschen sammeln und weiterkommen.",
    "rotlicht/rotlicht.html": "Vom Straßenstrich zum Luxusimperium – Idle-Clicker mit Personal, Ausbau und Offline-Ertrag.",
    "arcade/gecko-shooter/gecko-shooter.html": "Drei Welten, fünf Modi, vier Waffen – Moorhuhn-Jagd mit eigenen Figuren.",
    "arcade/bop-n-rumble/bop-n-rumble.html": "Neun Straßen, fünf Leben, ein Boxgecko – Beat'em-up nach der C64-Vorlage.",

    "wuerfel/wuerfel.html": "Sechs Würfel, einzeln festhalten.",
    "sanduhr/sanduhr.html": "Neon-Sanduhr mit Laufzeit.",
    "rechner/rechner.html": "Neon-Taschenrechner.",
    "c64/index.html": "Eigene C64-Auswahl mit Emulator, zwei Joystick-Ports und Touch-Steuerung."
  };
 var HIGHLIGHTS = [
    { pfad: "brettspiele/mahjong/mahjong.html", bild: "bilder/highlights/mahjong.jpg",
      text: "Steine paaren, Schichten freilegen – ruhiges Denkspiel mit 144 Steinen." },
    { pfad: "brettspiele/zehntausend/zehntausend.html", bild: "bilder/highlights/zehntausend.jpg",
      text: "Sechs Würfel, sichere Punkte, ein Tisch für zwei bis sechs – auch online." },
    { pfad: "brettspiele/risiko/risiko.html", bild: "bilder/highlights/risiko.jpg",
      text: "Weltkarte, Armeen, Würfel – Eroberung für zwei bis sechs Spieler." },
    { pfad: "brettspiele/verruecktes-labyrinth/verruecktes-labyrinth.html", bild: "bilder/highlights/labyrinth.jpg",
      text: "Gänge schieben, Schätze einsammeln – das Brett verändert sich mit jedem Zug." },
    { pfad: "flipper/flipper.html",
      text: "Retro-Spiele – Game Boy und GBA im Connector-Raum." },
    { pfad: "quizshow/quizshow.html", bild: "bilder/highlights/quizshow.jpg",
      text: "Scherzshow mit Moderator: Fragen, Antworten, Punkte – auch mit Freunden." }
  ];
 return { kategorien: KATEGORIEN, spiele: SPIELE, texte: TEXTE, highlights: HIGHLIGHTS };
})();

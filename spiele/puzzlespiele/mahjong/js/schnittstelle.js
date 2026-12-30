/*
 * TRASHYGECKO MAHJONG
 * Öffentliche Schnittstelle 2.0
 *
 * Ein globaler Name: window.Mahjong. Alle Aufrufe antworten und werfen nie.
 *
 * Aktionen (aktion(name, daten)):
 *   stein {id}   freien Stein wählen bzw. das Paar abräumen (0–143)
 *   tipp         freies Paar markieren, kostet 200 Punkte
 *   mischen      Motive der restlichen Steine neu verteilen (nur Schwer)
 *   weiter       nach dem Sieg das nächste offene Level starten
 *   neu          laufendes Level neu aufbauen
 *
 * start(konfiguration?) nimmt stufe (leicht|schwer), level (1–1000),
 * satz (1 = PC, 2 = Handy) und stil (klassisch|maedchen|buben).
 * Eine Konfiguration mit ausschließlich stil stellt nur die Ansicht um und
 * lässt den Startbildschirm stehen – so übergibt der Connector die Wahl.
 *
 * Ereignisse: mahjong:bereit|ende|pausiert|weiter
 */

const MAHJONG_VERSION = "2.0.0";
const MAHJONG_STUFEN = ["leicht", "schwer"];
const MAHJONG_STILE = ["klassisch", "maedchen", "buben"];

let mahjongBereit = false;
let bereitLoeser = null;

const bereitVersprechen = new Promise(function (aufloesen) {
    bereitLoeser = aufloesen;
});

// --------------------------------------------------
// HILFEN
// --------------------------------------------------

function antwort(zusatz) {
    return Object.assign({ ok: true }, zusatz || {});
}

function abweisung(code, zusatz) {
    return Object.assign({ ok: false, fehler: code }, zusatz || {});
}

function emit(name, detail) {
    try {
        window.dispatchEvent(
            new CustomEvent("mahjong:" + name, { detail: detail || {} })
        );
    } catch (error) {
        // Ohne CustomEvent bleibt das Spiel bedienbar.
    }
}

function stilWert() {
    return window.TGStil ? TGStil.hole() : "klassisch";
}

// Alle Level einer Variante (100 Formen × 10 Farbrunden).
function levelAnzahl(satz = FORMEN_SATZ) {
    return hoechstesLevelGesamt(satz);
}

// Zeile auf dem Startbildschirm: Variante, Level, Runde, Farbe.
function startInfoAktualisieren() {
    const feld = getElement("startInfo");

    if (!feld) return;

    const runde = rundeVon(currentLevel);
    const teile = [
        variantenText(FORMEN_SATZ, spielModus),
        `Level ${String(currentLevel).padStart(2, "0")}`,
        `Runde ${runde} · ${farbenName(runde)}`
    ];

    if (typeof formName === "function") {
        const name = formName(currentLevel, FORMEN_SATZ);

        if (name) teile.push(name);
    }

    feld.textContent = teile.join(" · ");
}

// --------------------------------------------------
// STARTBILDSCHIRM
// --------------------------------------------------

function startbildschirmZeigen() {
    amStart = true;
    pausiert = false;
    spielEnde = null;
    gameRunning = false;

    stopGameTimer();
    schliesseLevelAuswahl();
    schliesseEinstellungen();

    const feld = getElement("spielFeld");
    const start = getElement("startbildschirm");

    if (feld) feld.hidden = true;
    if (start) start.hidden = false;

    versteckeSiegEhrung();
    zeigeWeiterKnopf("");
    zeigeSiegel(false);

    const fehlerFeld = getElement("startFehler");

    if (fehlerFeld) fehlerFeld.textContent = "";

    startInfoAktualisieren();

    return antwort({ startbildschirm: true });
}

function spielZeigen() {
    amStart = false;

    const feld = getElement("spielFeld");
    const start = getElement("startbildschirm");

    if (feld) feld.hidden = false;
    if (start) start.hidden = true;
}

// --------------------------------------------------
// START
// --------------------------------------------------

function start(konfiguration) {
    if (!mahjongBereit) return abweisung("spiel-nicht-bereit");
    if (typeof mahjongBilderBereit !== "undefined" && !mahjongBilderBereit) {
        return abweisung("bilder-werden-geladen");
    }

    let k = konfiguration;

    if (k === undefined || k === null) k = {};

    if (typeof k !== "object" || Array.isArray(k)) {
        return abweisung("konfiguration-muss-objekt-sein");
    }

    const erlaubt = ["stufe", "level", "satz", "stil"];

    for (const feld in k) {
        if (
            Object.prototype.hasOwnProperty.call(k, feld) &&
            erlaubt.indexOf(feld) < 0
        ) {
            return abweisung("unbekanntes-feld", { feld: feld });
        }
    }

    if (k.stufe !== undefined) {
        if (typeof k.stufe !== "string") return abweisung("stufe-muss-text-sein");
        if (MAHJONG_STUFEN.indexOf(k.stufe) < 0) return abweisung("unbekannte-stufe");
    }

    if (k.satz !== undefined) {
        if (
            typeof k.satz !== "number" ||
            !Number.isInteger(k.satz) ||
            (k.satz !== 1 && k.satz !== 2)
        ) {
            return abweisung("satz-muss-1-oder-2-sein");
        }
    }

    if (k.stil !== undefined) {
        if (typeof k.stil !== "string") return abweisung("stil-muss-text-sein");
        if (MAHJONG_STILE.indexOf(k.stil) < 0) return abweisung("unbekannter-stil");
    }

    const zielSatz = k.satz !== undefined ? k.satz : FORMEN_SATZ;
    const zielStufe = k.stufe !== undefined ? k.stufe : spielModus;
    const anzahl = levelAnzahl(zielSatz);

    if (k.level !== undefined) {
        if (
            typeof k.level !== "number" ||
            !Number.isInteger(k.level) ||
            k.level < 1 ||
            k.level > anzahl
        ) {
            return abweisung("level-muss-1-bis-" + anzahl + "-sein", {
                bereich: "1-" + anzahl
            });
        }
    }

    // Nur der Stil: Ansicht umstellen, Auswahl bleibt stehen.
    const nurStil =
        k.stil !== undefined &&
        k.stufe === undefined &&
        k.satz === undefined &&
        k.level === undefined;

    if (nurStil) {
        if (window.TGStil) TGStil.setze(k.stil);

        startInfoAktualisieren();

        return antwort({ stil: stilWert() });
    }

    if (!amStart) return abweisung("spiel-laeuft");

    if (window.TGStil && k.stil !== undefined) TGStil.setze(k.stil);
    if (zielStufe !== spielModus) setzeModus(zielStufe, true);

    FORMEN_SATZ = zielSatz === 1 ? 1 : 2;

    if (k.level !== undefined) {
        satzDaten().currentLevel = k.level;
        speichereSpielstand();
    }

    spielZeigen();
    startGame();

    return antwort({
        stufe: spielModus,
        satz: FORMEN_SATZ,
        level: currentLevel,
        levelAnzahl: levelAnzahl(),
        stil: stilWert()
    });
}

function einstellungen() {
    return {
        stufe: spielModus,
        stufen: MAHJONG_STUFEN.slice(),
        level: currentLevel,
        levelAnzahl: levelAnzahl(FORMEN_SATZ),
        satz: FORMEN_SATZ,
        saetze: [1, 2],
        stil: stilWert(),
        stile: MAHJONG_STILE.slice(),
        tippKosten: TIPP_KOSTEN
    };
}

// --------------------------------------------------
// ZUSTAND
// --------------------------------------------------

function zustand() {
    const brett = currentBoard
        .filter(stein => !stein.removed)
        .map(stein => ({
            id: stein.id,
            x: stein.x,
            y: stein.y,
            z: stein.z,
            symbol: stein.symbolId,
            frei: isTileFree(stein, currentBoard)
        }));

    return {
        laeuft: gameRunning,
        pausiert: pausiert,
        tick: zuege,
        startbildschirm: amStart,
        level: currentLevel,
        levelAnzahl: levelAnzahl(FORMEN_SATZ),
        stufe: spielModus,
        laufendeStufe: laufendeStufe,
        satz: FORMEN_SATZ,
        stil: stilWert(),
        punkte: score,
        fehler: mistakes,
        paare: foundPairs,
        steine: brett.length,
        auswahl: selectedTile,
        hinweis: hinweisTiles.slice(),
        moeglich: getFreeTiles(currentBoard).map(stein => stein.id),
        zeit: gameSeconds,
        runde: rundeVon(currentLevel),
        farbe: farbenName(rundeVon(currentLevel)),
        beendet: !!spielEnde,
        ende: spielEnde ? Object.assign({}, spielEnde) : null,
        bilderBereit: typeof mahjongBilderBereit === "boolean" ? mahjongBilderBereit : true,
        brett: brett
    };
}

// --------------------------------------------------
// PAUSE
// --------------------------------------------------

function pause() {
    if (!mahjongBereit) return abweisung("spiel-nicht-bereit");
    if (amStart) return abweisung("spiel-laeuft-nicht");
    if (spielEnde) return abweisung("aktion-nicht-erlaubt");
    if (pausiert) return abweisung("aktion-nicht-erlaubt");

    pausiert = true;

    stopGameTimer();
    setMessage("Pausiert – Weiter geht es mit FORTSETZEN.");

    emit("pausiert", { tick: zuege });

    return antwort({ pausiert: true });
}

function resume() {
    if (!mahjongBereit) return abweisung("spiel-nicht-bereit");
    if (amStart) return abweisung("spiel-laeuft-nicht");
    if (!pausiert) return abweisung("nicht-pausiert");

    pausiert = false;

    if (gameRunning) startGameTimer();

    setMessage("Weiter geht's.");

    emit("weiter", { tick: zuege });

    return antwort({ pausiert: false });
}

// --------------------------------------------------
// AKTIONEN
// --------------------------------------------------

function aktion(name, daten) {
    if (!mahjongBereit) return abweisung("spiel-nicht-bereit");
    if (typeof name !== "string" || !name) return abweisung("unbekannte-aktion");

    let d = daten === undefined ? {} : daten;

    if (d === null || typeof d !== "object" || Array.isArray(d)) {
        return abweisung("daten-muessen-objekt-sein");
    }

    if (name === "stein") {
        if (amStart) return abweisung("spiel-laeuft-nicht");
        if (spielEnde) return abweisung("aktion-nicht-erlaubt");
        if (pausiert) return abweisung("aktion-nicht-erlaubt");

        const id = d.id;

        if (typeof id !== "number" || !Number.isInteger(id)) {
            return abweisung("stein-muss-ganzzahl-sein");
        }

        const stein = currentBoard.find(eintrag => eintrag.id === id);

        if (!stein || stein.removed) return abweisung("stein-nicht-erlaubt");
        if (!isTileFree(stein, currentBoard)) return abweisung("stein-nicht-frei");

        const vorher = { paare: foundPairs, punkte: score };
        const ersteWahl = selectedTile;

        handleTileClick(id);

        return antwort({
            id: id,
            auswahl: selectedTile,
            paar: foundPairs > vorher.paare,
            entfernt: foundPairs - vorher.paare,
            punkte: score,
            paare: foundPairs,
            steine: currentBoard.filter(eintrag => !eintrag.removed).length,
            tick: zuege,
            hinweis: hinweisTiles.slice(),
            vorherigeWahl: ersteWahl
        });
    }

    if (name === "tipp") {
        if (amStart) return abweisung("spiel-laeuft-nicht");
        if (spielEnde) return abweisung("aktion-nicht-erlaubt");
        if (pausiert) return abweisung("aktion-nicht-erlaubt");
        if (score < TIPP_KOSTEN) {
            return abweisung("tipp-nicht-moeglich", { grund: "punkte" });
        }

        const punkteVorher = score;

        showHint();

        if (hinweisTiles.length === 0) {
            return abweisung("tipp-nicht-moeglich", { grund: "kein-paar" });
        }

        return antwort({
            hinweis: hinweisTiles.slice(),
            punkte: score,
            kosten: punkteVorher - score,
            tick: zuege
        });
    }

    if (name === "mischen") {
        if (amStart) return abweisung("spiel-laeuft-nicht");
        if (spielEnde) return abweisung("aktion-nicht-erlaubt");
        if (pausiert) return abweisung("aktion-nicht-erlaubt");
        if (spielModus !== "schwer") {
            return abweisung("mischen-nicht-erlaubt", { grund: "nur-schwer" });
        }

        if (!mischeMotive()) {
            return abweisung("mischen-nicht-erlaubt", { grund: "nicht-moeglich" });
        }

        return antwort({ tick: zuege });
    }

    if (name === "weiter") {
        if (amStart) return abweisung("spiel-laeuft-nicht");
        if (!spielEnde) return abweisung("aktion-nicht-erlaubt");
        if (!weiterSpielen()) return abweisung("aktion-nicht-erlaubt");

        return antwort({ level: currentLevel, tick: 0 });
    }

    if (name === "neu") {
        if (amStart) return abweisung("spiel-laeuft-nicht");
        if (spielEnde) return abweisung("aktion-nicht-erlaubt");
        if (pausiert) return abweisung("aktion-nicht-erlaubt");

        startGame();

        return antwort({ neu: true, level: currentLevel, tick: 0 });
    }

    return abweisung("unbekannte-aktion");
}

// --------------------------------------------------
// API
// --------------------------------------------------

const mahjongApi = {
    name: "Mahjong",
    version: MAHJONG_VERSION,
    get bereit() {
        return mahjongBereit;
    },
    whenReady: function () {
        return mahjongBereit
            ? Promise.resolve({ ok: true, version: MAHJONG_VERSION })
            : bereitVersprechen;
    },
    start: start,
    einstellungen: einstellungen,
    zustand: zustand,
    startbildschirm: startbildschirmZeigen,
    stop: startbildschirmZeigen,
    pause: pause,
    resume: resume,
    aktion: aktion
};

Object.freeze(mahjongApi);
window.Mahjong = mahjongApi;

const mahjongStartKnopf = getElement("btnStart");

if (mahjongStartKnopf) {
    mahjongStartKnopf.addEventListener("click", function () {
        const ergebnis = start();

        if (!ergebnis.ok) {
            const feld = getElement("startFehler");

            if (feld) feld.textContent = "Die Partie konnte nicht gestartet werden.";
        }
    });
}

function meldeBereit() {
    if (mahjongBereit || meldeBereit.laeuft) return;

    meldeBereit.laeuft = true;

    // Erst bereit melden, wenn alle Grafiken geladen und dekodiert sind.
    // So startet auch ein Aufruf ueber window.Mahjong.start() nie vor der
    // vollstaendigen Bildvorbereitung.
    const warten = typeof warteAufMahjongBilder === "function"
        ? warteAufMahjongBilder()
        : Promise.resolve(true);

    warten.then(function (ok) {
        meldeBereit.laeuft = false;

        if (!ok || mahjongBereit) return;

        mahjongBereit = true;

        emit("bereit", { version: MAHJONG_VERSION });

        if (bereitLoeser) {
            bereitLoeser({ ok: true, version: MAHJONG_VERSION });
            bereitLoeser = null;
        }
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", meldeBereit);
} else {
    meldeBereit();
}

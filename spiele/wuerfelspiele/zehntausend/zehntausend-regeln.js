/* 10.000 – Regeln an einer Stelle.

   Diese Datei rechnet genau wie der Go-Server in
   spiele/connector/zehntausend.go (ztDreier, ztPunkte, ztHatPunkte,
   ztSichere). Der Prüfvektor zehntausend-vektor.json hält beide Seiten fest:
   er wird aus dem Go-Code geschrieben und danach von hier geprüft
   (arbeit/zehntausend_regeln_pruefen.js).

   Die Seite benutzt nur dieses Modul: Anzeige, lokale Partie, Bots und die
   Online-Rückmeldung. Kein zweiter Rechenweg. */
(function (root) {
  "use strict";

  const WUERFEL = 6;      // sechs Würfel, mehr gibt es nicht
  const ZIEL = 10000;     // wer zuerst so viele Punkte hat, gewinnt
  const EINSTIEG = 350;   // erst ab so vielen Punkten im Zug darf man sichern

  // Punkte für drei gleiche einer Augenzahl.
  function dreier(wert) {
    return wert === 1 ? 1000 : wert * 100;
  }

  // Große Straße: 1, 2, 3, 4, 5 und 6 mit allen sechs Würfeln, jede Zahl genau
  // einmal. Die Reihenfolge der Würfel spielt keine Rolle.
  function istGrosseStrasse(werte) {
    if (!Array.isArray(werte) || werte.length !== WUERFEL) return false;
    const zahl = zaehle(werte);
    for (let w = 1; w <= 6; w++) if (zahl[w] !== 1) return false;
    return true;
  }

  // Zählt diese Augenzahl in dieser Anzahl überhaupt?
  function zaehlt(wert, anzahl) {
    return wert === 1 || wert === 5 || anzahl >= 3;
  }

  // Wie oft kommt jede Augenzahl vor? Feld 1 bis 6, Feld 0 bleibt leer.
  function zaehle(werte) {
    const zahl = [0, 0, 0, 0, 0, 0, 0];
    for (const w of werte || []) if (w >= 1 && w <= 6) zahl[w]++;
    return zahl;
  }

  // Punkte einer Würfelmenge (Auswahl oder ganzer Wurf). Jeder gleiche Würfel
  // über drei hinaus zählt den Satz noch einmal: vier 2er = 400.
  function punkte(werte) {
    // Die große Straße steht für sich allein: 1.000 Punkte, nicht 1 und 5.
    if (istGrosseStrasse(werte)) return 1000;
    const zahl = zaehle(werte);
    let summe = 0;
    for (let w = 1; w <= 6; w++) {
      const n = zahl[w];
      if (!n) continue;
      if (n >= 3) summe += dreier(w) * (n - 2);
      else if (w === 1) summe += n * 100;
      else if (w === 5) summe += n * 50;
    }
    return summe;
  }

  // Hat dieser Wurf mindestens einen Würfel, der zählt?
  function hatPunkte(werte) {
    if (istGrosseStrasse(werte)) return true;
    const zahl = zaehle(werte);
    if (zahl[1] > 0 || zahl[5] > 0) return true;
    for (let w = 2; w <= 6; w++) if (zahl[w] >= 3) return true;
    return false;
  }

  function wahr(feld) {
    return !!feld;
  }

  function zahl(wert) {
    const n = Number(wert);
    return Number.isFinite(n) ? n : 0;
  }

  /* Eine Auswahl festlegen und Punkte buchen – dasselbe wie ztSichere im
     Server. Gezählt wird nur, was ausgewählt ist: eine einzelne 2 zählt auch
     dann nichts, wenn drei 2er auf dem Tisch liegen. Gerechnet wird die ganze
     Gruppe des laufenden Wurfs neu; gebucht wird nur der Unterschied, damit
     auch der vierte gleiche Würfel seinen vollen Satz bringt.

     zustand: { wuerfel, gesichert, wurfGesichert, wurfPunkte, zugPunkte }
     Rückgabe: neuer Zustandsteil + Punkte des Wurfs + Unterschied + alle. */
  function buchung(zustand, auswahl) {
    const z = zustand || {};
    const wuerfel = [];
    for (let i = 0; i < WUERFEL; i++) wuerfel.push(zahl((z.wuerfel || [])[i]));
    const gesichert = [];
    const wurfGesichert = [];
    for (let i = 0; i < WUERFEL; i++) {
      gesichert.push(wahr((z.gesichert || [])[i]));
      wurfGesichert.push(wahr((z.wurfGesichert || [])[i]));
    }
    const wurfPunkteVorher = zahl(z.wurfPunkte);
    const zugPunkteVorher = zahl(z.zugPunkte);

    /* Gezählt wird die ganze Gruppe dieses Wurfs: neu ausgewählte Würfel UND
       die in diesem Wurf schon gesicherten. Sonst ließe sich der vierte
       gleiche Würfel nach dem Sichern der ersten drei nicht mehr nehmen. */
    const gewaehlt = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < WUERFEL; i++) {
      if (!wahr((auswahl || [])[i]) && !wurfGesichert[i]) continue;
      const w = wuerfel[i];
      if (w >= 1 && w <= 6) gewaehlt[w]++;
    }
    if (!Array.isArray(auswahl)) auswahl = [];
    // Die große Straße dieses Wurfs zuerst erkennen: Liegen alle sechs Zahlen
    // 1 bis 6 ausgewählt (auch in Teilen nachgesichert), kommen alle sechs
    // Würfel gemeinsam beiseite – unabhängig von der Reihenfolge.
    const strasse = [];
    for (let i = 0; i < WUERFEL; i++) {
      if (!wurfGesichert[i] && (gesichert[i] || !wahr(auswahl[i]))) continue;
      const w = wuerfel[i];
      if (w >= 1 && w <= 6) strasse.push(w);
    }
    const istStrasse = istGrosseStrasse(strasse);
    for (let i = 0; i < WUERFEL; i++) {
      if (!wahr(auswahl[i]) || gesichert[i]) continue;
      const w = wuerfel[i];
      if (w < 1 || w > 6) continue;
      if (!istStrasse && !zaehlt(w, gewaehlt[w])) continue;
      gesichert[i] = true;
      wurfGesichert[i] = true;
    }

    const werte = [];
    for (let i = 0; i < WUERFEL; i++) {
      if (gesichert[i] && wurfGesichert[i] && wuerfel[i] >= 1 && wuerfel[i] <= 6) {
        werte.push(wuerfel[i]);
      }
    }
    const punkteJetzt = punkte(werte);
    const dazu = punkteJetzt - wurfPunkteVorher;
    return {
      gesichert: gesichert,
      wurfGesichert: wurfGesichert,
      werte: werte,
      punkte: punkteJetzt,
      dazu: dazu,
      wurfPunkte: punkteJetzt,
      zugPunkte: zugPunkteVorher + dazu,
      alle: gesichert.every(Boolean)
    };
  }

  // Wie viele Würfel liegen in diesem Wurf noch frei (werden also geworfen)?
  function freieWuerfel(gesichert) {
    let frei = 0;
    for (let i = 0; i < WUERFEL; i++) if (!wahr((gesichert || [])[i])) frei++;
    return frei;
  }

  root.ZehnTausendRegeln = Object.freeze({
    WUERFEL: WUERFEL,
    ZIEL: ZIEL,
    EINSTIEG: EINSTIEG,
    dreier: dreier,
    istGrosseStrasse: istGrosseStrasse,
    zaehlt: zaehlt,
    zaehle: zaehle,
    punkte: punkte,
    hatPunkte: hatPunkte,
    buchung: buchung,
    freieWuerfel: freieWuerfel
  });
})(typeof window !== "undefined" ? window : globalThis);

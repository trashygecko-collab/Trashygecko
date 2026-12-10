/* ===========================================================================
   RISIKO – Regelwerk (unabhängig von Anzeige, Netz und KI)

   Gewürfelt wird mit drei Angriffs- und drei Verteidigungswürfeln; höchster
   gegen höchsten, bei Gleichstand verliert der Angreifer. Neue Armeen: ein
   Drittel der Gebiete, mindestens drei, plus Bonus für volle Kontinente.
   Kartensätze steigen im Wert, drei gleiche Zeichen oder drei verschiedene
   gelten, ein Joker ersetzt jedes Zeichen. Im Schnellspiel gewinnt zu zweit,
   wer 30 Gebiete hält, sonst 24.

   Der Server (risiko.go) ist der Schiedsrichter; die Seite nutzt dieselben
   Regeln für Anzeige, lokale Partie und KI.
   =========================================================================== */
(function (root) {
  "use strict";

  /* Wert des n-ten Kartensatzes; danach bleibt es beim letzten Wert. */
  var SATZ_WERTE = [4, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];

  /* Würfel: Ergebnisse absteigend. Die Zufallsquelle lässt sich austauschen,
     damit der Testvektor feste Werte bekommt. */
  function wuerfle(anzahl, zufall) {
    var rnd = zufall || Math.random;
    var aus = [];
    for (var i = 0; i < anzahl; i++) aus.push(1 + Math.floor(rnd() * 6));
    aus.sort(function (a, b) { return b - a; });
    return aus;
  }

  /* Vergleich: höchster gegen höchsten, Gleichstand gewinnt die Verteidigung.
     Liefert die Anzahl verlorener Armeen beider Seiten. */
  function vergleiche(angriff, verteidigung) {
    var a = angriff.slice().sort(function (x, y) { return y - x; });
    var v = verteidigung.slice().sort(function (x, y) { return y - x; });
    var paar = Math.min(a.length, v.length);
    var verlorAngriff = 0, verlorVerteidigung = 0;
    for (var i = 0; i < paar; i++) {
      if (a[i] > v[i]) verlorVerteidigung++;
      else verlorAngriff++;
    }
    return { angriff: verlorAngriff, verteidigung: verlorVerteidigung, paare: paar };
  }

  /* Neue Armeen in der Verstärkungsphase: ein Drittel der Gebiete (abgerundet),
     mindestens drei, plus Bonus der vollen Kontinente. */
  function verstaerkung(land, bonus) {
    var basis = Math.max(3, Math.floor(land / 3));
    return { basis: basis, bonus: bonus, gesamt: basis + bonus };
  }

  function satzWert(index) {
    return SATZ_WERTE[Math.min(index, SATZ_WERTE.length - 1)];
  }

  /* Drei Karten bilden einen Satz: drei gleiche Symbole oder je eines,
     ein Joker ersetzt alles. */
  function istSatz(symbole) {
    if (!symbole || symbole.length !== 3) return false;
    var rest = symbole.filter(function (s) { return s !== "joker"; });
    if (rest.length <= 2) return true;
    return (rest[0] === rest[1] && rest[1] === rest[2]) ||
           (rest[0] !== rest[1] && rest[1] !== rest[2] && rest[0] !== rest[2]);
  }

  /* Mission erfüllt? lage: eigene Gebiete, volle Kontinente, Ziel (bei
     „zerstoeren“: ausgeschieden oder keine Gebiete mehr). */
  function missionErfuellt(m, lage) {
    if (!m) return false;
    if (m.art === "zerstoeren") {
      return !!lage.ziel && (lage.ziel.ausgeschieden || lage.ziel.gebiete === 0);
    }
    if (m.art === "kontinente") {
      return m.kont.every(function (k) { return lage.volleKontinente.indexOf(k) >= 0; });
    }
    if (m.art === "gebiete") return lage.gebiete >= m.anzahl;
    return false;
  }

  /* Alle Hauptstädte in eigener Hand? Ohne Hauptstädte nie. */
  function hauptstaedteGehalten(hauptstaedte, karte, k) {
    if (!hauptstaedte || !hauptstaedte.length) return false;
    return hauptstaedte.every(function (id) { return karte[id].besitzer === k; });
  }

  /* Ist die Partie für diesen Spieler gewonnen? lage: gebiete, gesamt, spieler,
     volleKontinente, mission, hauptstaedte mit gebieteMap und k, teamGebiete,
     gegnerWeg. Die Seite reicht nur Zahlen und Listen herein. */
  function sieg(modus, lage) {
    if (modus === "welt") return lage.gebiete >= lage.gesamt;
    if (modus === "schnell") return lage.gebiete >= schnellZiel(lage.spieler);
    if (modus === "kontinent") return lage.volleKontinente.length >= 3;
    if (modus === "mission") return missionErfuellt(lage.mission, lage);
    if (modus === "hauptstadt") return hauptstaedteGehalten(lage.hauptstaedte, lage.gebieteMap, lage.k);
    if (modus === "team") return lage.teamGebiete >= lage.gesamt || !!lage.gegnerWeg;
    return false;
  }

  /* Ziel im Schnellspiel: zu zweit 30 Gebiete, weil 47 Gebiete sonst schon
     nach dem Aufstellen 24 : 23 stehen und die Partie sofort endet. */
  function schnellZiel(spieler) {
    return spieler === 2 ? 30 : 24;
  }

  var A = {
    wuerfle: wuerfle,
    vergleiche: vergleiche,
    verstaerkung: verstaerkung,
    satzWert: satzWert,
    istSatz: istSatz,
    schnellZiel: schnellZiel,
    sieg: sieg
  };

  if (typeof module !== "undefined" && module.exports) module.exports = A;
  root.RisikoRegeln = A;
})(typeof window !== "undefined" ? window : globalThis);

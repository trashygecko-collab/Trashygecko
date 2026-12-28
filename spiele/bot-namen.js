/* Gemeinsame Namensbibliothek (65 feste Bot-Namen) und Connector-Name.
   Einzige Quelle für Bot-Namen. Keine eigenen Listen in einzelnen Spielen. */
(function () {
  "use strict";
  var NAMEN = [
  "Klappstuhl",
  "Denkpause",
  "Toastbrot",
  "BinGleichWeg",
  "WarIchNicht",
  "KeinPlan",
  "FastWach",
  "Huch",
  "Gießkanne",
  "GuckNurZu",
  "Blumentopf",
  "BisschenMüde",
  "Büroklammer",
  "SendHelp",
  "Oopsie",
  "Kunibert",
  "Rüdiger",
  "Gottfried",
  "Detlef",
  "Waltraud",
  "Brunhilde",
  "Kunigunde",
  "Gertrud",
  "Pumpernickel",
  "Bimmel",
  "Schimmelpfennig",
  "Krawinkel",
  "Mumpitz",
  "Kevin",
  "Chantal",
  "Jacqueline",
  "Bärbel",
  "Horst",
  "Karlheinz",
  "Herbert",
  "Dieter",
  "Willi",
  "Hannelore",
  "Anneliese",
  "Ingeborg",
  "Brigitte",
  "Hanspeter",
  "Klausdieter",
  "Annegret",
  "Lieselotte",
  "Sepp",
  "Schorsch",
  "Vroni",
  "Resi",
  "Zensi",
  "Traudl",
  "Frauke",
  "Poppo",
  "Busenwunder",
  "Kurvenwunder",
  "Schürzenjäger",
  "Lustmolch",
  "Fummel-Vroni",
  "Nippel-Norbert",
  "Betthupferl",
  "Pralle-Resi",
  "Sitzpinkler",
  "Pantoffelheld",
  "Schmuddelkind",
  "Lustknabe"
];
  function normal(wert) { return String(wert == null ? "" : wert).trim(); }
  function ziehen(anzahl, belegt) {
    var besetzt = {};
    (belegt || []).forEach(function (n) {
      var k = normal(n).toLowerCase();
      if (k) besetzt[k] = true;
    });
    var frei = NAMEN.filter(function (n) { return !besetzt[n.toLowerCase()]; });
    for (var i = frei.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = frei[i]; frei[i] = frei[j]; frei[j] = t;
    }
    var zahl = Math.max(0, Math.floor(Number(anzahl) || 0));
    return frei.slice(0, zahl);
  }
  function connectorName(fallback) {
    var name = "";
    try { name = normal(new URLSearchParams(window.location.search).get("name")); } catch (e) {}
    if (!name) { try { name = normal(sessionStorage.getItem("tg-player-name")); } catch (e) {} }
    if (!name) { try { name = normal(localStorage.getItem("tg-player-name")); } catch (e) {} }
    return name || normal(fallback);
  }
  var oeffentlich = {
    namen: NAMEN.slice(),
    alle: NAMEN.slice(),
    ziehen: ziehen,
    botNamenZiehen: ziehen,
    name: function (belegt) { return ziehen(1, belegt)[0] || ""; },
    connectorName: connectorName,
    normal: normal
  };
  window.TGBotNamen = oeffentlich;
})();

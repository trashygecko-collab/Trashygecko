/* ===========================================================================
   ROTLICHT – Spielwelt (Szenen, Hotspots, Figuren, Dialoge, Inventar)

   Die Welt ist eine reine Oberflächen- und Interaktionsschicht. Geld, Personal,
   Gebäude, Aufträge und Fortschritt bleiben in rotlicht-kern.js. Die Brücke
   (RLWelt.montieren(el, bruecke)) reicht nur die bestehenden Funktionen durch.
   =========================================================================== */
(function () {
  "use strict";

  var host = null;
  var bruecke = null;
  var debug = false;
  var panel = null;            /* { art: "hotspot"|"meldung", hotspotId, titel, text, aktionen } */
  var panelSig = "";           /* Zustandssignatur des offenen Aktionsblatts */
  var dialog = null;           /* { figurId, knoten, hinweis } */
  var invOffen = false;
  var invWahl = "";
  var kombiA = "";
  var invHinweis = "";
  var zuletztGeoeffnet = "";

  /* Nur diese vorhandenen Grafiken zeigen eine vollständige Figur mit Füßen.
     Alle übrigen Porträts (Brustbilder und angeschnittene Figuren) bleiben in
     der Personalverwaltung, werden aber nicht in Szenen eingeblendet. */
  var GANZKOERPER = {
    "portraits/frau-gut-03.webp": 1, "portraits/frau-gut-04.webp": 1,
    "portraits/frau-gut-08.webp": 1, "portraits/frau-gut-09.webp": 1
  };
  (function () {
    var i;
    for (i = 1; i <= 13; i++) GANZKOERPER["portraits/mann-gut-" + (i < 10 ? "0" : "") + i + ".webp"] = 1;
    for (i = 1; i <= 16; i++) GANZKOERPER["portraits/mann-schlecht-" + (i < 10 ? "0" : "") + i + ".webp"] = 1;
  })();
  function ganzkoerperBild(pfad) { return GANZKOERPER[pfad] ? pfad : ""; }

  function esc(x) {
    return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function wert(v, s) { return typeof v === "function" ? v(s) : v; }
  function sJetzt() { return bruecke.stand(); }
  function welt() {
    var s = sJetzt();
    if (!s.welt || typeof s.welt !== "object") {
      s.welt = { szene: "rotlichtviertel", besucht: { rotlichtviertel: true }, inventar: {}, flags: {}, debug: false };
    }
    if (!s.welt.inventar) s.welt.inventar = {};
    if (!s.welt.flags) s.welt.flags = {};
    if (!s.welt.vermittlungBis || typeof s.welt.vermittlungBis !== "object") s.welt.vermittlungBis = {};
    if (!s.welt.besucher || typeof s.welt.besucher !== "object") s.welt.besucher = {};
    if (!Array.isArray(s.welt.anwerbeCafe)) s.welt.anwerbeCafe = [];
    return s.welt;
  }
  function geldText(n) { return bruecke && bruecke.formatGeld ? bruecke.formatGeld(n) : (Number(n) || 0).toFixed(2).replace(".", ",") + " €"; }
  function zahl(x, ersatz) { var n = Number(x); return isFinite(n) ? n : (ersatz || 0); }

  /* ------------------------------------------------------------ Gegenstände */
  var GEGENSTAENDE = {
    kondome: {
      name: "Kondome", symbol: "🛡", bestand: true,
      beschreibung: "Viererpack aus dem Sexshop. Wird direkt aus dem bestehenden Vorrat für das Zusatzgeschäft genutzt."
    },
    batterien: {
      name: "Batterien", symbol: "🔋", kauf: 3, verkauf: 1,
      beschreibung: "Zwei Batterien aus dem Kiosk. Vielleicht steckt irgendwo ein Gerät, das danach ruft."
    },
    taschenlampe: {
      name: "Alte Taschenlampe", symbol: "🔦", verkauf: 2,
      beschreibung: "Vom Lagerstaub befreit. Der Schalter klickt, aber das Licht bleibt aus – die Batterien fehlen."
    },
    "taschenlampe-an": {
      name: "Taschenlampe (an)", symbol: "🔦", verkauf: 3,
      beschreibung: "Leuchtet gelblich durch den Staub. Damit lässt sich die verschlossene Nische in der Lagerhalle erkennen."
    },
    kaffee: {
      name: "Kaffee to go", symbol: "☕", kauf: 3, verkauf: 1,
      beschreibung: "Lunas heißer Straßenkaffee. Am Bahnhof kann ihn jemand dringend gebrauchen."
    },
    energy: {
      name: "Energy-Dose", symbol: "⚡", kauf: 2, verkauf: 1,
      beschreibung: "Zuckrig, koffeinhaltig und verdächtig nach Neonlicht schmeckend."
    },
    muenze: {
      name: "Glücksmünze", symbol: "🪙", verkauf: 1,
      beschreibung: "Herr Petrovs Glücksmünze. Angeblich bringt sie Glück – zumindest glänzt sie."
    },
    schluessel: {
      name: "Schlüssel „Zimmer 13“", symbol: "🔑", verkauf: 2,
      beschreibung: "Ein alter Messingschlüssel mit angeknabbertem Anhänger. Er passt zu einem Hotel, das ihn längst verloren glaubte."
    }
  };

  var KOMBINATIONEN = [
    { a: "taschenlampe", b: "batterien", ergebnis: "taschenlampe-an",
      text: "Die Batterien passen. Die Lampe flackert kurz – dann leuchtet sie." }
  ];

  function itemAnzahl(id) {
    if (id === "kondome") return Math.max(0, Math.floor(zahl(sJetzt().kondome, 0)));
    return Math.max(0, Math.floor(zahl(welt().inventar[id], 0)));
  }
  function itemGeben(id, n) {
    if (!GEGENSTAENDE[id]) return;
    var w = welt();
    w.inventar[id] = Math.max(0, Math.floor(zahl(w.inventar[id], 0)) + (n || 1));
  }
  function itemNehmen(id, n) {
    var w = welt();
    var neu = Math.max(0, Math.floor(zahl(w.inventar[id], 0)) - (n || 1));
    if (neu > 0) w.inventar[id] = neu;
    else delete w.inventar[id];
  }
  function hatItem(id) { return itemAnzahl(id) > 0; }
  function flag(name) { return !!welt().flags[name]; }
  function setzeFlag(name) { if (name) welt().flags[name] = true; }

  function bedarfOk(b) {
    if (!b) return true;
    if (b.item && !hatItem(b.item)) return false;
    if (b.itemNicht && hatItem(b.itemNicht)) return false;
    if (b.flag && !flag(b.flag)) return false;
    if (b.nichtFlag && flag(b.nichtFlag)) return false;
    if (b.geld && sJetzt().geld + 1e-9 < b.geld) return false;
    if (b.gebaeude === true && bruecke.gebaeudeIndex && bruecke.gebaeudeIndex() < 0) return false;
    return true;
  }
  function bedarfText(b) {
    if (!b) return "";
    var teile = [];
    if (b.item && !hatItem(b.item)) teile.push(GEGENSTAENDE[b.item] ? GEGENSTAENDE[b.item].name : b.item);
    if (b.itemNicht && hatItem(b.itemNicht)) teile.push("nicht mit " + (GEGENSTAENDE[b.itemNicht] ? GEGENSTAENDE[b.itemNicht].name : b.itemNicht));
    if (b.flag && !flag(b.flag)) teile.push(b.flagText || "noch nicht freigeschaltet");
    if (b.nichtFlag && flag(b.nichtFlag)) teile.push(b.nichtFlagText || "schon erledigt");
    if (b.geld && sJetzt().geld + 1e-9 < b.geld) teile.push("Geld: " + geldText(b.geld - sJetzt().geld) + " fehlen");
    if (b.gebaeude === true && bruecke.gebaeudeIndex && bruecke.gebaeudeIndex() < 0) teile.push("eigenes Gebäude");
    return teile.join(" · ");
  }

  /* ------------------------------------------------------- Vermittlung */
  var VERMITTLUNG_GRUPPEN = [
    { id: "models", titel: "Models & Begleitung" },
    { id: "kunden", titel: "Geschäftskunden" },
    { id: "events", titel: "Private Partys & exklusive Veranstaltungen" }
  ];

  var VERMITTLUNG = [
    { id: "model-editorial", gruppe: "models", art: "Weibliche Models", titel: "Editorial mit zwei Models",
      text: "Zwei junge Frauen aus Rubys Modelkartei für ein privates Fotoshooting. Pünktlich, professionell, diskret.",
      preis: 15, verdienst: 32, dauer: 15 },
    { id: "begleitung-abend", gruppe: "models", art: "Männliches Model", titel: "Begleitung für den Geschäftsabend",
      text: "Ein gut aussehender Mann am Arm deiner Kundin – gebildet, charmant und mit passendem Anzug.",
      preis: 35, verdienst: 78, dauer: 25 },
    { id: "escort-oper", gruppe: "models", art: "Weibliche Begleitung", titel: "Opernnacht mit Escort",
      text: "Eine elegante Begleitung für die Loge. Ruby wählt jemanden, der schweigen und glänzen kann.",
      preis: 140, verdienst: 310, dauer: 45, ruf: 55 },
    { id: "model-vernissage", gruppe: "models", art: "Männliches Model", titel: "Vernissage mit männlichem Model",
      text: "Ein Fotomodel für die Kunstszene: schmal, ausdrucksstark und teuer gekleidet.",
      preis: 260, verdienst: 580, dauer: 60, ruf: 60 },
    { id: "kunde-kanzlei", gruppe: "kunden", art: "Geschäftskunde", titel: "Kanzlei sucht diskrete Begleitung",
      text: "Ein Anwalt mit gutem Namen und schlechten Gewohnheiten sucht eine Begleitung für den Abend. Zahlt bar und schweigt.",
      preis: 450, verdienst: 1020, dauer: 70, gebaeude: true },
    { id: "kunde-villa", gruppe: "kunden", art: "Geschäftskunde", titel: "Villa des Unternehmers",
      text: "Der Unternehmer lädt in seine Villa am Stadtrand. Ruby schickt diskrete Gesellschaft für den ganzen Abend.",
      preis: 900, verdienst: 2200, dauer: 90, ruf: 65, gebaeude: true },
    { id: "party-dach", gruppe: "events", art: "Private Party", titel: "Privatparty auf der Dachterrasse",
      text: "Champagner, DJ und ausgewählte Gäste. Ruby stellt Models und Begleitung für eine Nacht unter Sternen.",
      preis: 1500, verdienst: 3700, dauer: 110, ruf: 70, gebaeude: true },
    { id: "gala-models", gruppe: "events", art: "Exklusive Veranstaltung", titel: "Exklusive Gala mit Models",
      text: "Galerie-Eröffnung mit Presse und Geldadel. Weibliche und männliche Models stehen an deiner Seite.",
      preis: 2600, verdienst: 6800, dauer: 140, ruf: 75, gebaeude: true, kontakte: 1 },
    { id: "herrenclub", gruppe: "events", art: "Exklusive Veranstaltung", titel: "Geheime Herrenclub-Nacht",
      text: "Nur auf Empfehlung: eine geschlossene Veranstaltung hinter schweren Vorhängen. Ruby bleiben keine Wünsche offen.",
      preis: 4500, verdienst: 12000, dauer: 180, ruf: 80, gebaeude: true, kontakte: 2 }
  ];

  function vermittlungDef(id) {
    for (var i = 0; i < VERMITTLUNG.length; i++) if (VERMITTLUNG[i].id === id) return VERMITTLUNG[i];
    return null;
  }
  function rufWert(s) {
    if (bruecke && bruecke.status) {
      try { return zahl(bruecke.status().ruf, 50); } catch (e) {}
    }
    return zahl(s && s.ruf, 50);
  }
  function vermittlungFehlt(def, s) {
    var fehlt = [];
    if (def.ruf && rufWert(s) < def.ruf) fehlt.push("Ruf " + def.ruf);
    if (def.gebaeude && !(bruecke.gebaeudeIndex && bruecke.gebaeudeIndex() >= 0)) fehlt.push("eigenes Gebäude");
    if (def.kontakte && Math.max(0, Math.floor(zahl(s.szeneKontakte, 0))) < def.kontakte) fehlt.push("Szene-Kontakte " + def.kontakte);
    return fehlt;
  }
  function vermittlungRest(def, jetzt) {
    var bis = zahl(welt().vermittlungBis[def.id], 0);
    return Math.max(0, Math.ceil((bis - zahl(jetzt, Date.now())) / 1000));
  }
  function vermittlungStatusText(def, s, jetzt) {
    var fehlt = vermittlungFehlt(def, s);
    var rest = vermittlungRest(def, jetzt);
    var geldOk = s.geld + 1e-9 >= def.preis;
    if (fehlt.length) return "Gesperrt: " + fehlt.join(" · ");
    if (rest > 0) return "Noch " + rest + " s gesperrt";
    if (!geldOk) return "Zu wenig Geld: " + geldText(def.preis - s.geld) + " fehlen";
    return "Bereit";
  }
  function oeffneVermittlung() {
    dialog = null;
    panel = {
      art: "vermittlung",
      titel: "Rubys Vermittlung",
      text: "Ruby schlägt ihr Notizbuch auf. Wähle einen Kontakt aus der gehobenen Szene. Die Gebühr geht an Ruby, den Verdienst holt dein Kontakt für dich heraus.",
      hinweis: ""
    };
    invOffen = false;
    invWahl = "";
    kombiA = "";
    invHinweis = "";
    render();
  }
  function vermittlungHtml() {
    var s = sJetzt(), jetzt = Date.now();
    var teile = [];
    var port = (window.RG && window.RG.portrait) ? window.RG.portrait("ruby", "ruby", "w") : "";
    teile.push('<div class="wd-kopf"><div class="wd-wer">' +
      (port ? '<span class="wd-avatar" aria-hidden="true">' + port + '</span>' : '') +
      '<span class="wd-name">Ruby · Vermittlung</span></div>' +
      '<button type="button" class="wd-zu" data-welt-zu="1">‹ Zurück</button></div>');
    teile.push('<p class="wd-text">' + esc(panel.text || "") + '</p>');
    if (panel.hinweis) teile.push('<p class="wd-hinweis" role="status">' + esc(panel.hinweis) + '</p>');
    teile.push('<div class="vm-hinweis">Dein Ruf: ' + esc(String(rufWert(s))) + ' / 100 · Szene-Kontakte: ' + esc(String(Math.max(0, Math.floor(zahl(s.szeneKontakte, 0))))) + ' / 5</div>');
    for (var g = 0; g < VERMITTLUNG_GRUPPEN.length; g++) {
      var gruppe = VERMITTLUNG_GRUPPEN[g];
      teile.push('<section class="vm-gruppe"><h3>' + esc(gruppe.titel) + '</h3><div class="vm-liste">');
      for (var i = 0; i < VERMITTLUNG.length; i++) {
        var def = VERMITTLUNG[i];
        if (def.gruppe !== gruppe.id) continue;
        var fehlt = vermittlungFehlt(def, s);
        var rest = vermittlungRest(def, jetzt);
        var geldOk = s.geld + 1e-9 >= def.preis;
        var frei = !fehlt.length && rest <= 0 && geldOk;
        var req = [];
        if (def.ruf) req.push("Ruf " + def.ruf);
        if (def.gebaeude) req.push("eigenes Gebäude");
        if (def.kontakte) req.push("Szene-Kontakte " + def.kontakte);
        var status = vermittlungStatusText(def, s, jetzt);
        var statusKlasse = fehlt.length || (!fehlt.length && rest <= 0 && !geldOk) ? " fehlt" : (rest > 0 ? " wartet" : "");
        var gewinn = def.verdienst - def.preis;
        teile.push('<article class="vm-karte' + (frei ? "" : " gesperrt") + '" data-vermittlung-karte="' + esc(def.id) + '">' +
          '<div class="vm-kopf"><b class="vm-titel">' + esc(def.titel) + '</b><span class="vm-tag">' + esc(def.art) + '</span></div>' +
          '<p class="vm-text">' + esc(def.text) + '</p>' +
          '<div class="vm-zahlen"><span>Gebühr <b>' + esc(geldText(def.preis)) + '</b></span><span>Verdienst <b>' + esc(geldText(def.verdienst)) + '</b></span><span>Gewinn <b>+' + esc(geldText(gewinn)) + '</b></span></div>' +
          '<div class="vm-req">Anforderung: ' + esc(req.length ? req.join(" · ") : "keine") + '</div>' +
          '<div class="vm-fuss"><span class="vm-status' + statusKlasse + '" data-vermittlung-status="' + esc(def.id) + '">' + esc(status) + '</span>' +
          '<button type="button" class="wd-opt haupt vm-btn" data-vermittlung="' + esc(def.id) + '"' + (frei ? "" : " disabled") + '>Vermitteln · −' + esc(geldText(def.preis)) + '</button></div>' +
          '</article>');
      }
      teile.push('</div></section>');
    }
    return teile.join("");
  }
  function aktualisiereVermittlung() {
    if (!host || !panel || panel.art !== "vermittlung") return;
    var s = sJetzt(), jetzt = Date.now();
    for (var i = 0; i < VERMITTLUNG.length; i++) {
      var def = VERMITTLUNG[i];
      var st = host.querySelector('[data-vermittlung-status="' + def.id + '"]');
      var bt = host.querySelector('[data-vermittlung="' + def.id + '"]');
      if (!st || !bt) continue;
      var fehlt = vermittlungFehlt(def, s);
      var rest = vermittlungRest(def, jetzt);
      var geldOk = s.geld + 1e-9 >= def.preis;
      var frei = !fehlt.length && rest <= 0 && geldOk;
      var text = vermittlungStatusText(def, s, jetzt);
      if (st.textContent !== text) st.textContent = text;
      st.classList.toggle("fehlt", fehlt.length > 0 || (!fehlt.length && rest <= 0 && !geldOk));
      st.classList.toggle("wartet", !fehlt.length && rest > 0);
      if (bt.disabled !== !frei) bt.disabled = !frei;
      var karte = host.querySelector('[data-vermittlung-karte="' + def.id + '"]');
      if (karte) karte.classList.toggle("gesperrt", !frei);
    }
  }
  function vermitteln(id) {
    var def = vermittlungDef(id);
    if (!def) return { ok: false, text: "Diesen Kontakt gibt es nicht." };
    var s = sJetzt(), jetzt = Date.now(), w = welt();
    var fehlt = vermittlungFehlt(def, s);
    if (fehlt.length) {
      if (panel) panel.hinweis = "Noch nicht verfügbar: " + fehlt.join(" · ") + ".";
      render();
      return { ok: false, text: "Es fehlt: " + fehlt.join(" · ") + "." };
    }
    var rest = vermittlungRest(def, jetzt);
    if (rest > 0) {
      if (panel) panel.hinweis = "Ruby hat gerade keine freie Leitung – noch " + rest + " s.";
      render();
      return { ok: false, text: "Noch " + rest + " s gesperrt." };
    }
    if (s.geld + 1e-9 < def.preis) {
      if (panel) panel.hinweis = "Zu wenig Geld: Es fehlen " + geldText(def.preis - s.geld) + ".";
      render();
      return { ok: false, text: "Zu wenig Geld." };
    }
    var z = bruecke && bruecke.bezahlen ? bruecke.bezahlen(def.preis) : { ok: false };
    if (!z || !z.ok) {
      if (panel) panel.hinweis = "Die Vermittlungsgebühr ließ sich nicht bezahlen.";
      render();
      return { ok: false, text: "Die Vermittlungsgebühr ließ sich nicht bezahlen." };
    }
    var e = bruecke && bruecke.einnahme ? bruecke.einnahme(def.verdienst) : { ok: false };
    if (!e || !e.ok) {
      if (panel) panel.hinweis = "Der Verdienst konnte nicht verbucht werden.";
      render();
      return { ok: false, text: "Der Verdienst konnte nicht verbucht werden." };
    }
    if (!w.vermittlungBis || typeof w.vermittlungBis !== "object") w.vermittlungBis = {};
    w.vermittlungBis[def.id] = jetzt + def.dauer * 1000;
    if (bruecke.speichern) bruecke.speichern();
    var gewinn = def.verdienst - def.preis;
    var msg = "Vermittelt: " + def.titel + " · −" + geldText(def.preis) + " Gebühr, +" + geldText(def.verdienst) + " Verdienst · Gewinn +" + geldText(gewinn) + ".";
    if (panel) panel.hinweis = msg;
    toast(msg, "gold");
    render();
    return { ok: true, text: msg, gewinn: gewinn };
  }

  /* ----------------------------------------------------------------- Szenen */
  var SZENEN = {
    rotlichtviertel: {
      id: "rotlichtviertel", name: "Straße 2 · Rotlichtviertel", art: "strasse", eyebrow: "Straße 2",
      platzhalter: "platzhalter-strasse-rot", bild: "bilder/strasse2.png",
      bildBreite: 1774, bildHoehe: 459, figurenStill: true, hotspotsStill: true,
      beschreibung: "Neon, Sexshop und Café: Die zweite Straße des Viertels. Zwischen Sexshop und Hotel wartet die alte Immobilie – und die Laterne für schnelles Geld.",
      nachbarn: { links: "bahnhofsviertel", rechts: "strasse3" },
      pfeile: { links: "1", rechts: "3" },
      wege: [
        { text: "Sexshop", ziel: "sexshop" },
        { text: "Café", ziel: "cafe" },
        { text: "Hotel", ziel: "hotel" },
        { text: "Unterkunft", hotspot: "unterkunft" },
        { text: "Eckkneipe", hotspot: "eckkneipe" },
        { text: "Straßenlaterne", hotspot: "laterne" },
        { text: "Frau ansprechen", anwerben: "party" },
        { text: "Straße 1", ziel: "bahnhofsviertel" },
        { text: "Straße 3", ziel: "strasse3" }
      ],
      hotspots: [
        { id: "eckkneipe", art: "ort", x: 2, y: 2, w: 15, h: 29, name: "Eckkneipe · Bier 2,-€", kurz: "Bier 2,-€",
          beschreibung: "Hinter der abgeblätterten Wand klebt ein Plakat: „Bier 2,-€“. Drinnen singt jemand, der nicht singen kann.",
          aktionen: function (s) {
            var liste = [
              { text: "Plakat lesen", typ: "info", antwort: "„Bier 2,-€“. Darunter mit Kugelschreiber: „Milch 5,-€ – für die, die es sich leisten können.“" }
            ];
            /* Die wechselnden Kneipengäste stehen mit am Tresen und lassen
               sich über die bestehende Aktionsliste ansprechen. */
            var gaeste = besucherGastDefs("kneipe");
            for (var gi = 0; gi < gaeste.length; gi++) {
              liste.push({ text: "Mit " + gaeste[gi].name + " reden", typ: "gast", gast: gaeste[gi].id });
            }
            return liste;
          } },
        { id: "sexshop", art: "tuer", x: 17, y: 12, w: 16.5, h: 78, name: "Sexshop",
          beschreibung: "Bernds Laden: Neonherz im Schaufenster, Kondome und mehr hinter der Theke.",
          aktionen: [
            { text: "Sexshop betreten", typ: "gehe", ziel: "sexshop" },
            { text: "Schaufenster ansehen", typ: "info", antwort: "Zwischen Klebeband und Staub hängt ein handgemaltes Schild: „WIRKT WUNDER“. Der Rest ist Schaufensterdekoration mit sehr klarer Absicht." }
          ] },
        { id: "unterkunft", art: "ort", x: 44.5, y: 24, w: 11, h: 66, kurz: "Unterkunft",
          name: function (s) {
            var g = bruecke.gebaeudeName ? bruecke.gebaeudeName() : "Straße";
            return bruecke.gebaeudeIndex && bruecke.gebaeudeIndex() < 0 ? "Kleine Unterkunft" : g;
          },
          beschreibung: function (s) {
            return bruecke.gebaeudeIndex && bruecke.gebaeudeIndex() < 0
              ? "Ein zugemauertes Haus mit Schild „ZU VERKAUFEN“ und einem Zettel „Privat zu vermieten – 150 €“. Noch gehört es dir nicht."
              : "Hier liegt dein Betrieb. Kümmere dich im Bordell um Zimmer, Betten und Ausbau.";
          },
          aktionen: function (s) {
            if (bruecke.gebaeudeIndex && bruecke.gebaeudeIndex() < 0) {
              return [
                { text: "Kleine private Unterkunft kaufen · 150 €", typ: "kaufGebaeude", ziel: "klein" },
                { text: "Immobilien ansehen", typ: "verwaltung", ziel: "immobilien" }
              ];
            }
            return [
              { text: "Zum Haus", typ: "verwaltung", ziel: "haus" },
              { text: "Zimmer & Betten ansehen", typ: "verwaltung", ziel: "zimmer" }
            ];
          } },
        { id: "laterne", art: "person", x: 35, y: 1, w: 9, h: 19, name: "Straßenlaterne", kurz: "Laterne", labelUnten: true,
          beschreibung: "Unter der roten Laterne kann direkt Geld verdient werden – Handarbeit oder Zusatzgeschäft.",
          aktionen: [
            { text: "Handarbeit starten", typ: "arbeit", art: "hand" },
            { text: "Zusatzgeschäft starten (braucht Kondom)", typ: "arbeit", art: "extra", bedarf: { item: "kondome" } },
            { text: "Laterne ansehen", typ: "info", antwort: "Das Licht summt wie ein alter Kühlschrank. Ein Kaugummi klebt am Pfosten, darunter steht „Feste Preise“." }
          ] },
        { id: "cafe", art: "tuer", x: 65.5, y: 12, w: 14.5, h: 75, name: "Café",
          beschreibung: "Das Café Lila: Samt, Champagner und Rubys Kontakte in die gehobene Szene.",
          aktionen: [
            { text: "Café betreten", typ: "gehe", ziel: "cafe" },
            { text: "Durchs Fenster schauen", typ: "info", antwort: "An einem Tisch sitzt ein Mann im Anzug mit Aktentasche. Er rührt seit zehn Minuten in einem leeren Kaffeebecher." }
          ] },
        { id: "hotel", art: "tuer", x: 84, y: 8, w: 16, h: 80, name: "Hotel",
          beschreibung: "Alte Zimmerpreise, ein Schlüsselbrett und eine Rezeption, die schon bessere Jahre gesehen hat.",
          aktionen: [
            { text: "Hotel betreten", typ: "gehe", ziel: "hotel" },
            { text: "Leuchtschild beäugen", typ: "info", antwort: "Das „HOTEL“-Schild flackert. Ein Buchstabe fehlt, aber der Portier sagt, das sei Absicht." }
          ] }
      ],
      figuren: ["roxy", "gerd"]
    },
    buero: {
      id: "buero", name: "Büro", art: "innen",
      eyebrow: "Büro · Verwaltung",
      platzhalter: "platzhalter-buero", bild: "bilder/buero.png",
      bildBreite: 824, bildHoehe: 940, figurenMarker: true, figurenStill: true, hotspotsStill: true,
      beschreibung: "Das Büro mit Schreibtisch, PC, Kaffeetasse, Kalender und der Sekretärin an ihrem Arbeitsplatz.",
      nachbarn: { links: "rotlichtviertel", rechts: null },
      pfeile: { links: "2" },
      hotspots: [
        { id: "pc", art: "gegenstand", x: 61, y: 38, w: 28, h: 25, name: "PC · Verwaltung",
          beschreibung: "Der Monitor zeigt die Büroverwaltung. Von hier aus erreichst du die bestehenden Bereiche für Haus, Immobilien, Zimmer, Aufträge, Sexshop und Personal.",
          aktionen: [
            { text: "Hausverwaltung öffnen", typ: "verwaltung", ziel: "haus" },
            { text: "Immobilien ansehen", typ: "verwaltung", ziel: "immobilien" },
            { text: "Zimmer & Betten ansehen", typ: "verwaltung", ziel: "zimmer" },
            { text: "Aufträge ansehen", typ: "verwaltung", ziel: "auftraege" },
            { text: "Sexshop verwalten", typ: "verwaltung", ziel: "sexshop" },
            { text: "Personal verwalten", typ: "verwaltung", ziel: "personal" }
          ] }
      ],
      figuren: ["sekretaerin"]
    },
    bahnhofsviertel: {
      id: "bahnhofsviertel", name: "Straße 1 · Bahnhofsviertel", art: "strasse", eyebrow: "Straße 1",
      platzhalter: "platzhalter-strasse-bahn", bild: "bilder/strasse1.png",
      bildBreite: 1774, bildHoehe: 425, figurenMarker: true, figurenStill: true, hotspotsStill: true,
      beschreibung: "Züge, Kioske, Neonlicht und Leute, die alle woanders hinwollen. Kiosk, Bahnhof, Spielhalle, Unterführung und Lagerhalle liegen hier dicht beieinander.",
      nachbarn: { links: null, rechts: "rotlichtviertel" },
      pfeile: { rechts: "2" },
      wege: [
        { text: "Bahnhof", ziel: "bahnhof" },
        { text: "Spielhalle", ziel: "spielhalle" },
        { text: "Unterführung", ziel: "unterfuehrung" },
        { text: "Lagerhalle", ziel: "lagerhalle" },
        { text: "Kiosk", hotspot: "kiosk" },
        { text: "Straße 2", ziel: "rotlichtviertel" }
      ],
      hotspots: [
        { id: "kiosk", art: "ware", x: 0, y: 10, w: 18, h: 85, name: "Kiosk",
          beschreibung: "Ein Kiosk mit leuchtender Klappe: Bier, Snacks, Zigaretten und Batterien.",
          aktionen: [
            { text: "Batterien kaufen · 3 €", typ: "kauf", item: "batterien" },
            { text: "Energy-Dose kaufen · 2 €", typ: "kauf", item: "energy" },
            { text: "Zeitungsschlagzeile lesen", typ: "info", antwort: "„Stadtrat verspricht neue Laternen.“ Daneben ein Foto von drei Laternen, von denen eine nur gemalt ist." }
          ] },
        { id: "bahnhof", art: "tuer", x: 29, y: 7, w: 23, h: 86, name: "Bahnhof",
          beschreibung: "Bahnhofshalle mit Fahrplan, Bank und Zugang zur Bahnhofstoilette.",
          aktionen: [
            { text: "Bahnhof betreten", typ: "gehe", ziel: "bahnhof" },
            { text: "Bahnhofsuhr prüfen", typ: "info", antwort: "Die Uhr über dem Eingang zeigt 23:47. Der Zug hat Verspätung – laut Aushang älter als die Station." }
          ] },
        { id: "spielhalle", art: "tuer", x: 55, y: 8, w: 11, h: 84, name: "Spielhalle",
          beschreibung: "Neonreklame, blinkende Automaten und Sitzgelegenheiten mit Klebeflecken.",
          aktionen: [
            { text: "Spielhalle betreten", typ: "gehe", ziel: "spielhalle" },
            { text: "Neon draußen beobachten", typ: "info", antwort: "Das Schild blinkt in drei Farben. Zwei davon heißen „aus“ und „fast aus“." }
          ] },
        { id: "unterfuehrung", art: "tuer", x: 67, y: 24, w: 20, h: 68, name: "Unterführung", kurz: "Tunnel",
          beschreibung: "Ein dunkler Durchgang unter den Gleisen. Hier verliert man Münzen, Zeit oder beides.",
          aktionen: [
            { text: "Unterführung betreten", typ: "gehe", ziel: "unterfuehrung" },
            { text: "Durch die Unterführung gehen", typ: "info", antwort: "Die Wand ist voller Schmierereien. Eine sagt: „Exception in thread main“. Der Rest ist piepsegal." }
          ] },
        { id: "lagerhalle", art: "tuer", x: 87, y: 12, w: 13, h: 82, name: "Lagerhalle",
          beschreibung: "Alte Regale, Kisten, Maschinen und eine Nische, die seit Jahren verschlossen ist.",
          aktionen: [
            { text: "Lagerhalle betreten", typ: "gehe", ziel: "lagerhalle" },
            { text: "Türschloss prüfen", typ: "info", antwort: "Das Schloss ist verrostet, die Tür klemmt. Drinnen hört man ein leises Kratzen – oder das ist nur der Wind." }
          ] }
      ],
      figuren: ["penny"]
    },
    sexshop: {
      id: "sexshop", name: "Sexshop", art: "innen",
      platzhalter: "platzhalter-laden", bild: "bilder/sexshop.png",
      bildBreite: 515, bildHoehe: 510, figurenMarker: true,
      beschreibung: "Bernds Laden. Neonherz, volle Regale, Verkaufstheke und ein Schild, das Kondome, Gleitgel und mehr verspricht.",
      nachbarn: { links: "rotlichtviertel", rechts: null },
      pfeile: { links: "2" },
      hotspots: [
        { id: "regale", art: "ware", x: 0, y: 12, w: 30, h: 56, name: "Regale mit Waren", kurz: "Regale",
          beschreibung: "Regale voller bunter Dosen, Tuben und Päckchen. Daneben hängt das Schild „Kondome, Gleitgel und mehr…“.",
          aktionen: [
            { text: "Regale bestaunen", typ: "info", antwort: "Von „Diskret verpackt“ bis „Wirkt Wunder“: Die Beschriftungen sind mit Edding korrigiert, die Fantasie ist kostenlos." },
            { text: "Preisschilder prüfen", typ: "info", antwort: "Die Preise sind mit Edding korrigiert. Zwei Nullen wurden einfach drangehängt." }
          ] },
        { id: "plakat", art: "gegenstand", x: 78, y: 10, w: 22, h: 35, name: "Hinweisschild", kurz: "Schild", labelUnten: true,
          beschreibung: "Ein rosafarbenes Schild mit Herz und Lippenstift-Mund: „Kondome, Gleitgel und mehr…“.",
          aktionen: [
            { text: "Schild lesen", typ: "info", antwort: "„Kondome, Gleitgel und mehr…“ – darunter ein Lippenstiftkuss. Sehr dezent ist anders." }
          ] },
        { id: "theke", art: "ort", x: 0, y: 72, w: 73, h: 24, name: "Verkaufstheke", kurz: "Theke",
          beschreibung: "Die abgewetzte Theke mit Kaffeebechern, Kartons und einem kleinen Schild: „Diskret verpackt!“.",
          aktionen: [
            { text: "Viererpack Kondome kaufen · 5 €", typ: "kondome" },
            { text: "Bernd ansprechen", typ: "dialog", dialog: "bernd_start" }
          ] },
        { id: "muelleimer", art: "gegenstand", x: 75, y: 86, w: 25, h: 13, name: "Mülleimer", kurz: "Müll",
          beschreibung: "Ein übervoller Mülleimer mit zerknüllten Verpackungen. Diskretion endet offenbar am Rand.",
          aktionen: [
            { text: "Mülleimer ansehen", typ: "info", antwort: "Obenauf liegt eine leere Schachtel mit der Aufschrift „Für Fortgeschrittene“. Darunter: sehr viele Gummibärchen-Verpackungen." }
          ] }
      ],
      figuren: ["bernd"]
    },
    cafe: {
      id: "cafe", name: "Café Lila", art: "innen",
      eyebrow: "Café Lila · Gehobene Vermittlung",
      platzhalter: "platzhalter-cafe", bild: "bilder/cafe.png",
      bildBreite: 504, bildHoehe: 509, figurenMarker: true,
      beschreibung: "Samt, Messing und Champagner-Laune: Im Café Lila führt Luna die Theke, Herr Schmitt brütet über Zahlen – und Ruby vermittelt die feine Gesellschaft.",
      nachbarn: { links: "rotlichtviertel", rechts: null },
      pfeile: { links: "2" },
      wege: [
        { text: "Frau ansprechen", anwerben: "cafe" }
      ],
      hotspots: [
        { id: "tische", art: "mobiliar", x: 0, y: 84, w: 20, h: 15, name: "Tische und Stühle", kurz: "Tische",
          beschreibung: "Unaufgeräumte Tische mit alten Zeitungen, klebrigen Marmeladengläsern und Fliegen – selbst hier bleibt der Dreck nicht draußen.",
          aktionen: [
            { text: "Tisch abräumen (scherzhaft)", typ: "info", antwort: "Unter der Zeitung liegt eine Rechnung von 1997. Sie ist noch offen – wie die Wunde am Tischbein." },
            { text: "Alte Zeitung lesen", typ: "info", antwort: "Titelseite: „Lokalpolitiker verspricht saubere Straßen.“ Jemand hat mit Kugelschreiber „lol“ danebengeschrieben." }
          ] },
        { id: "cafe_theke", art: "ort", x: 49, y: 22, w: 23, h: 22, name: "Theke", kurz: "Theke",
          beschreibung: "Hinter der Theke dampft eine Kaffeemaschine, die mehr zischt als kocht. An der Wand hängt die Preisliste in Kreide.",
          aktionen: [
            { text: "Kaffee mitnehmen · 3 €", typ: "kauf", item: "kaffee" },
            { text: "Luna ansprechen", typ: "dialog", dialog: "luna_start" }
          ] },
        { id: "cafe_fenster", art: "ort", x: 73, y: 8, w: 26, h: 24, name: "Fensterplatz", kurz: "Fenster",
          beschreibung: "Hier sitzt ein Geschäftsmann, der zwischen Aktentasche und Kuchen völlig verloren wirkt.",
          aktionen: [
            { text: "Herrn Schmitt ansprechen", typ: "dialog", dialog: "schmitt_start" },
            { text: "Fensterbank prüfen", typ: "info", antwort: "Ein aufgeschlagenes Notizbuch: „Gewinn = Einnahmen – Ausgaben“. Darunter, eingekringelt: „Warum ist hier alles rot?“" }
          ] }
      ],
      figuren: ["luna", "schmitt", "ruby"]
    },
    hotel: {
      id: "hotel", name: "Hotel", art: "innen",
      platzhalter: "platzhalter-hotel", bild: "bilder/hotel.png",
      bildBreite: 497, bildHoehe: 504,
      beschreibung: "Empfangstresen, altes Telefon, Schlüsselbrett und Zimmerpreise von vorgestern.",
      nachbarn: { links: "rotlichtviertel", rechts: null },
      pfeile: { links: "2" },
      hotspots: [
        { id: "empfang", art: "ort", x: 0, y: 81, w: 55, h: 17, name: "Empfangstresen",
          beschreibung: "Der Tresen ist abgewetzt, die Klingel klemmt und hinter ihm wartet Frau Hempel.",
          aktionen: [
            { text: "Frau Hempel ansprechen", typ: "dialog", dialog: "hempel_start" }
          ] },
        { id: "schluesselbrett", art: "gegenstand", x: 27, y: 18, w: 48, h: 15, name: "Schlüsselbrett", kurz: "Schlüssel",
          beschreibung: "Ein Brett voller Haken. Nur der Haken für Zimmer 13 ist leer – und mit Kreide umkreist.",
          aktionen: [
            { text: "Haken für Zimmer 13 prüfen", typ: "info", antwort: "Ein leerer Haken, darunter steht in Kreide: „13 – Schlüssel verschollen“. Jemand hat ein trauriges Gesicht danebengemalt." }
          ] },
        { id: "telefon", art: "gegenstand", x: 55, y: 42, w: 9, h: 18, name: "Altes Telefon", kurz: "Telefon",
          beschreibung: "Ein Wählscheibentelefon mit Schnur, die schon bessere Tage kannte.",
          aktionen: [
            { text: "Hörer abnehmen", typ: "info", antwort: "Am anderen Ende rauscht es. Dann sagt eine Stimme: „Zimmer 13 ist nicht buchbar.“ Klick." }
          ] },
        { id: "zimmerpreise", art: "gegenstand", x: 76, y: 14, w: 24, h: 34, name: "Alte Zimmerpreise", kurz: "Preise",
          beschreibung: "Eine vergilbte Preisliste: „Stunde 12 Mark, Übernachtung 20 Mark, Frühstück: Vertrauen“.",
          aktionen: [
            { text: "Preisliste lesen", typ: "info", antwort: "Ganz unten steht handschriftlich: „Ab 3 Stunden Rabatt. Ab 4 Stunden redet niemand mehr darüber.“" }
          ] }
      ],
      figuren: ["hempel"]
    },
    bahnhof: {
      id: "bahnhof", name: "Bahnhof", art: "innen",
      platzhalter: "platzhalter-bahnhof", bild: "bilder/bahnhof.png",
      bildBreite: 825, bildHoehe: 937, figurenMarker: true, figurenStill: true, hotspotsStill: true,
      beschreibung: "Bahnhofshalle mit Abfahrtstafel, McDonald's, Sitzbank, wartenden Leuten und der Toilettentür.",
      nachbarn: { links: "bahnhofsviertel", rechts: null },
      pfeile: { links: "1" },
      wege: [
        { text: "Toilette", ziel: "toilette" }
      ],
      hotspots: [
        { id: "bahnhof_wc", art: "tuer", x: 68, y: 21, w: 31, h: 58, name: "Toilettentür", kurz: "WC", labelDarunter: true,
          beschreibung: "Die Toilettentür steht offen. Der Weg führt in die bestehende Bahnhofstoilette.",
          aktionen: [
            { text: "Toilette betreten", typ: "gehe", ziel: "toilette" }
          ] }
      ],
      figuren: ["petrov"]
    },
    toilette: {
      id: "toilette", name: "Bahnhofstoilette", art: "innen",
      platzhalter: "platzhalter-toilette", bild: "bilder/klo.png",
      bildBreite: 758, bildHoehe: 502,
      beschreibung: "Klapprige Kabinen, Waschbecken, Spiegel und Wandbeschriftungen, die niemand schöner findet als der Verfasser.",
      nachbarn: { links: "bahnhof", rechts: null },
      pfeile: { links: "Bahnhof" },
      wege: [
        { text: "Aktionsmenü", menue: "toilette" },
        { text: "Bahnhof", ziel: "bahnhof" }
      ],
      wandtext: [
        { text: "KEIN PAPIER · KEIN FRIEDEN", x: 33, y: 12, rot: -3 },
        { text: "OPI WAR HIER", x: 50, y: 54, rot: 2 },
        { text: "HIER STAND DEIN EX", x: 8, y: 72, rot: -2 }
      ],
      hotspots: [
        { id: "waschbecken", art: "mobiliar", x: 0, y: 42, w: 30, h: 30, name: "Waschbecken",
          beschreibung: "Ein tropfender Wasserhahn und ein Seifenspender, der nur Luft spuckt.",
          aktionen: [
            { text: "Hahn aufdrehen", typ: "info", antwort: "Der Hahn röchelt, spuckt dreimal und zieht sich beleidigt zurück." }
          ] },
        { id: "spiegel", art: "gegenstand", x: 5, y: 3, w: 14, h: 38, name: "Spiegel",
          beschreibung: "Ein angeknackster Spiegel mit Aufkleber: „Objekte im Spiegel können hässlicher sein als sie aussehen.“",
          aktionen: [
            { text: "In den Spiegel schauen", typ: "info", antwort: "Du siehst müde aus, aber entschlossen. Der Spiegel sieht schlimmer aus als du – und du hast nichts dagegen." }
          ] },
        { id: "kabinen", art: "tuer", x: 46, y: 6, w: 52, h: 90, name: "Klokabinen",
          beschreibung: "Drei Türen, zwei kaputte Schlösser und eine Kabine, die verdächtig ruhig ist.",
          aktionen: [
            { text: "Aktionsmenü öffnen", typ: "menue", menue: "toilette", haupt: true },
            { text: "Erste Kabine öffnen", typ: "info", antwort: "Leer. Bis auf einen Zettel: „Bitte nicht die Spülung drücken, sie ist sensibel.“" },
            { text: "Zweite Kabine öffnen", typ: "info", antwort: "Die Tür klemmt. Aus der Ritze dringt ein Plätschern – oder ein sehr langsames Tropfkonzert." },
            { text: "Dritte Kabine klopfen", typ: "info", antwort: "Keine Antwort. Trotzdem sagt eine Stimme aus dem Nichts: „Besetzt!“" }
          ] }
      ],
      figuren: []
    },
    spielhalle: {
      id: "spielhalle", name: "Spielhalle", art: "innen",
      platzhalter: "platzhalter-spielhalle", bild: "bilder/spielhalle.png",
      bildBreite: 505, bildHoehe: 505,
      beschreibung: "Alte Automaten, Neonreklame, blinkende Displays und Sitzgelegenheiten, die schon viel gesehen haben.",
      nachbarn: { links: "bahnhofsviertel", rechts: null },
      pfeile: { links: "1" },
      hotspots: [
        { id: "automaten", art: "gegenstand", x: 0, y: 20, w: 72, h: 24, name: "Spielautomaten",
          beschreibung: "Eine Reihe Automaten mit blinkenden Displays und Aufkleber: „Gewinnquote: gefühlt“.",
          aktionen: [
            { text: "Automaten beobachten", typ: "info", antwort: "Die Walzen drehen sich kurz, bleiben auf drei Kirschen stehen und zeigen dann „Fast!“ – ein philosophischer Automat." },
            { text: "Münzschlitz prüfen", typ: "info", antwort: "Im Schlitz steckt ein Kaugummi. Der Automat wirkt dadurch nicht weniger gierig." }
          ] },
        { id: "spielhalle_sitz", art: "mobiliar", x: 45, y: 74, w: 15, h: 19, name: "Sitzgelegenheit",
          beschreibung: "Ein abgewetzter Stuhl mit Klebeflecken und Blick auf alle Automaten.",
          aktionen: [
            { text: "Hinsetzen", typ: "info", antwort: "Der Stuhl quietscht, gibt nach und summt leise. Du entscheidest dich, ihn nicht zu fragen, warum." }
          ] },
        { id: "neon", art: "gegenstand", x: 20, y: 4, w: 66, h: 15, name: "Neonreklame",
          beschreibung: "Ein Neonschild mit der Aufschrift „GLÜCK“ – das „Ü“ flackert und ist manchmal nur ein Strich.",
          aktionen: [
            { text: "Neon beobachten", typ: "info", antwort: "Mal heißt es „GLÜCK“, mal „GLICK“, mal „GLÜC“. Der Elektriker sagt, das sei Stimmung." }
          ] }
      ],
      figuren: ["manni"]
    },
    lagerhalle: {
      id: "lagerhalle", name: "Lagerhalle", art: "innen",
      platzhalter: "platzhalter-lager", bild: "bilder/lagerhalle.png",
      bildBreite: 499, bildHoehe: 507,
      beschreibung: "Alte Regale, Kisten und Paletten, eine kaputte Lampe, Maschinen und eine Ratte mit eigenem Terminkalender.",
      nachbarn: { links: "bahnhofsviertel", rechts: null },
      pfeile: { links: "1" },
      hotspots: [
        { id: "lager_regale", art: "mobiliar", x: 0, y: 27, w: 42, h: 24, name: "Alte Lagerregale",
          beschreibung: "Metallregale voller Kisten, Dosen und Dinge, die niemand mehr vermisst.",
          aktionen: [
            { text: "Regale durchsuchen", typ: "info", antwort: "Zwischen zwei Kisten liegt ein alter Kalender von 1998. Der Dezember ist komplett durchgestrichen." }
          ] },
        { id: "lager_kisten", art: "gegenstand", x: 0, y: 54, w: 26, h: 42, name: "Kisten und Paletten", kurz: "Kisten",
          beschreibung: "Eine Kiste steht offen, daneben stapeln sich Paletten mit Staubschicht.",
          aktionen: [
            { text: "Offene Kiste durchsuchen", typ: "finde", item: "taschenlampe", flag: "kiste_durchsucht",
              bedarf: { nichtFlag: "kiste_durchsucht" }, textBeiFlag: "Die Kiste ist leer – bis auf Krümel und ein schlechtes Gewissen." },
            { text: "Paletten zählen", typ: "info", antwort: "Sieben Paletten. Auf der obersten sitzt eine Taube und tut so, als würde sie mieten." }
          ] },
        { id: "lager_maschinen", art: "gegenstand", x: 68, y: 64, w: 32, h: 32, name: "Alte Maschinen",
          beschreibung: "Verstaubte Maschinen mit Schildern wie „Nicht anfassen“ und „Doch, aber dann wehe“.",
          aktionen: [
            { text: "Maschine inspizieren", typ: "info", antwort: "Auf einer steht „Modell 4 – funktioniert fast“. Der Startknopf fehlt, dafür ist ein Zettel mit „Start“ darauf geklebt." }
          ] },
        { id: "lager_nische", art: "tuer", x: 60, y: 34, w: 26, h: 28, name: "Verschlossene Nische", kurz: "Nische",
          beschreibung: "Eine schmale Nische hinter einem Vorhang aus Plastikplanen. Ohne Licht sieht man hier gar nichts.",
          bedarf: { item: "taschenlampe-an" },
          aktionen: [
            { text: "Nische öffnen", typ: "finde", item: "schluessel", flag: "nische_offen",
              bedarf: { nichtFlag: "nische_offen" }, textBeiFlag: "Die Nische ist leer. Nur der Staub hat sich einen neuen Platz gesucht." }
          ] }
      ],
      figuren: ["opi"]
    },
    strasse3: {
      id: "strasse3", name: "Straße 3 · Einkaufsstraße", art: "strasse", eyebrow: "Straße 3",
      platzhalter: "platzhalter-strasse-bahn", bild: "bilder/strasse3.png",
      bildBreite: 1536, bildHoehe: 504, figurenStill: true, hotspotsStill: true,
      beschreibung: "Euro-Shop, Fotostudio, Tattoo & Piercing und ein leeres Haus: In der dritten Straße gibt es billige Ware, schrille Motive und einen Weg ins Filmstudio.",
      nachbarn: { links: "rotlichtviertel", rechts: "strasse4" },
      pfeile: { links: "2", rechts: "4" },
      wege: [
        { text: "Ein-Euro-Shop", ziel: "1euroshop" },
        { text: "Fotostudio", ziel: "fotostudio" },
        { text: "Filmstudio", ziel: "filmstudio" },
        { text: "Tattoo & Piercing", hotspot: "tattoo" },
        { text: "Immobilie", hotspot: "immobilie" },
        { text: "Büro", ziel: "buero" },
        { text: "Straße 2", ziel: "rotlichtviertel" },
        { text: "Straße 4", ziel: "strasse4" }
      ],
      hotspots: [
        { id: "euroshop", art: "ware", x: 2, y: 18, w: 28, h: 76, name: "Ein-Euro-Shop", kurz: "1-Euro-Shop",
          beschreibung: "Elektronik, Lampen, Möbel und Krimskrams – alles für wenig Geld.",
          aktionen: [
            { text: "Ein-Euro-Shop betreten", typ: "gehe", ziel: "1euroshop" },
            { text: "Schild lesen", typ: "info", antwort: "„EURO-SHOP · Elektronik · Lampen · Möbel · Krimskrams“. Der Schriftzug ist älter als das Sortiment." }
          ] },
        { id: "fotostudio", art: "tuer", x: 30, y: 18, w: 20, h: 74, name: "Fotostudio",
          beschreibung: "Fotos, Videos und Erotik-Shootings – hinter der roten Wand wartet das Studio.",
          aktionen: [
            { text: "Fotostudio betreten", typ: "gehe", ziel: "fotostudio" },
            { text: "Durchs Schaufenster schauen", typ: "info", antwort: "Hinter der Scheibe steht ein Model vor rotem Stoff. Der Fotograf kniet mit der Kamera davor und sucht den richtigen Winkel." }
          ] },
        { id: "immobilie", art: "ort", x: 51, y: 12, w: 18, h: 78, name: "Leere Immobilie · Zu verkaufen", kurz: "Immobilie",
          beschreibung: "Ein heruntergekommenes Haus mit schiefem Verkaufsschild. Gerd steht woanders und tut so, als wäre es ein Palast.",
          aktionen: [
            { text: "Verkaufsschild lesen", typ: "info", antwort: "„Beste Lage! Nur leichte Gebrauchsspuren.“ Darunter klebt ein Zettel: „Schimmel gegen Aufpreis.“" },
            { text: "Immobilien ansehen", typ: "verwaltung", ziel: "immobilien" }
          ] },
        { id: "tattoo", art: "ware", x: 70, y: 26, w: 16, h: 66, name: "Tattoo & Piercing", kurz: "Tattoo",
          beschreibung: "Pinkes Neon, ein Totenkopf und Motive im Schaufenster. Hier sticht jemand Nadeln mit Überzeugung.",
          aktionen: [
            { text: "Schaufenster ansehen", typ: "info", antwort: "Zwischen den Motiven hängt ein handgeschriebenes Schild: „Schmerz ist nur ein Gefühl – Trinkgeld ist ein anderes.“" },
            { text: "Preisschild prüfen", typ: "info", antwort: "„Kleine Motive ab 20 €, große ab 50 €, bereuen inklusive.“" }
          ] },
        { id: "hauseingang", art: "ort", x: 86, y: 42, w: 14, h: 50, name: "Büro & Hauseingang", kurz: "Büro",
          beschreibung: "Haus Nr. 27: eine braune Tür, ein Fahrrad und ein Hinterhof. Gleich hinter dem Eingang liegt das Büro.",
          aktionen: [
            { text: "Büro betreten", typ: "gehe", ziel: "buero" },
            { text: "Hinterhof betreten", typ: "info", antwort: "Zwischen Mülltonnen steht ein Klappstuhl. Jemand hat „Chefbüro“ mit Kreide auf die Wand geschrieben." },
            { text: "Klingelschilder lesen", typ: "info", antwort: "„1. OG: Omi“, „2. OG: Opi“, „Dachboden: nicht klingeln“. Der Rest ist mit Klebeband überklebt." }
          ] }
      ],
      figuren: []
    },
    strasse4: {
      id: "strasse4", name: "Straße 4 · Straßenstrich", art: "strasse", eyebrow: "Straße 4",
      platzhalter: "platzhalter-strasse-rot", bild: "bilder/strasse4.png",
      bildBreite: 1672, bildHoehe: 941, figurenStill: true, hotspotsStill: true,
      beschreibung: "Der Straßenstrich: Pflaster, Neon und die eigene Besetzung. Hier stehen die eingestellten Mitarbeiterinnen, die auf der Straße arbeiten – jede an ihrem festen Platz.",
      nachbarn: { links: "strasse3", rechts: null },
      pfeile: { links: "3" },
      wege: [
        { text: "Straßenlaterne", hotspot: "strichlaterne" },
        { text: "Personal verwalten", verwaltung: "personal" },
        { text: "Straße 3", ziel: "strasse3" }
      ],
      /* Feste Plätze für die eigenen Mitarbeiterinnen (Reihenfolge = Platznummer
         der Frauen in CHARAKTERE): 13 Spalten zu je zwei Reihen – neun links
         der Laterne (bis 58 %) und vier rechts (ab 70,5 %). So haben alle 26
         weiblichen Charaktere (18 bisherige + 8 neue) einen festen Platz. */
      mitarbeiterinnen: {
        plaetze: [
          { x: 0.5, y: 52, w: 5.9, h: 24 }, { x: 0.5, y: 76, w: 5.9, h: 22 },
          { x: 6.95, y: 52, w: 5.9, h: 24 }, { x: 6.95, y: 76, w: 5.9, h: 22 },
          { x: 13.4, y: 52, w: 5.9, h: 24 }, { x: 13.4, y: 76, w: 5.9, h: 22 },
          { x: 19.85, y: 52, w: 5.9, h: 24 }, { x: 19.85, y: 76, w: 5.9, h: 22 },
          { x: 26.3, y: 52, w: 5.9, h: 24 }, { x: 26.3, y: 76, w: 5.9, h: 22 },
          { x: 32.75, y: 52, w: 5.9, h: 24 }, { x: 32.75, y: 76, w: 5.9, h: 22 },
          { x: 39.2, y: 52, w: 5.9, h: 24 }, { x: 39.2, y: 76, w: 5.9, h: 22 },
          { x: 45.65, y: 52, w: 5.9, h: 24 }, { x: 45.65, y: 76, w: 5.9, h: 22 },
          { x: 52.1, y: 52, w: 5.9, h: 24 }, { x: 52.1, y: 76, w: 5.9, h: 22 },
          { x: 70.5, y: 52, w: 5.9, h: 24 }, { x: 70.5, y: 76, w: 5.9, h: 22 },
          { x: 77.2, y: 52, w: 5.9, h: 24 }, { x: 77.2, y: 76, w: 5.9, h: 22 },
          { x: 83.9, y: 52, w: 5.9, h: 24 }, { x: 83.9, y: 76, w: 5.9, h: 22 },
          { x: 90.6, y: 52, w: 5.9, h: 24 }, { x: 90.6, y: 76, w: 5.9, h: 22 }
        ]
      },
      hotspots: [
        { id: "strichlaterne", art: "person", x: 60, y: 16, w: 10, h: 66, name: "Straßenlaterne", kurz: "Laterne", labelUnten: true,
          beschreibung: "Unter der Laterne auf dem Strich kann direkt Geld verdient werden – Handarbeit oder Zusatzgeschäft.",
          aktionen: [
            { text: "Handarbeit starten", typ: "arbeit", art: "hand" },
            { text: "Zusatzgeschäft starten (braucht Kondom)", typ: "arbeit", art: "extra", bedarf: { item: "kondome" } },
            { text: "Laterne ansehen", typ: "info", antwort: "Das Licht fällt auf Pflaster, Neon und sehr selbstbewusste Schuhe. Ein Kaugummi klebt am Pfosten." }
          ] }
      ],
      figuren: []
    },
    unterfuehrung: {
      id: "unterfuehrung", name: "Unterführung", art: "innen", eyebrow: "Unterführung · Tunnel",
      platzhalter: "platzhalter-bahnhof", bild: "bilder/unterfuehrung.png",
      bildBreite: 756, bildHoehe: 501,
      beschreibung: "Ein dunkler Durchgang unter den Gleisen. Graffiti, Karton, ein Einkaufswagen und Leute, die hier ihre Pause machen.",
      nachbarn: { links: "bahnhofsviertel", rechts: null },
      pfeile: { links: "1" },
      wege: [
        { text: "Straße 1", ziel: "bahnhofsviertel" }
      ],
      hotspots: [
        { id: "einkaufswagen", art: "gegenstand", x: 16, y: 27, w: 21, h: 34, name: "Einkaufswagen", kurz: "Wagen",
          beschreibung: "Ein Einkaufswagen voller Flaschen, Karton und Dingen, die niemand mehr vermisst.",
          aktionen: [
            { text: "Wagen durchsuchen", typ: "info", antwort: "Zwischen den Flaschen liegt eine Zeitung von gestern. Die Schlagzeile lautet: „Alles bleibt anders.“" }
          ] },
        { id: "treppe", art: "ort", x: 40, y: 8, w: 30, h: 55, name: "Treppe zur Straße", kurz: "Treppe",
          beschreibung: "Die Treppe führt zurück zur Straße. Oben stehen Passanten, unten riecht es nach Pfütze und Abenteuer.",
          aktionen: [
            { text: "Durch die Unterführung gehen", typ: "info", antwort: "Die Wand ist voller Schmierereien. Eine sagt: „Exception in thread main“. Der Rest ist piepsegal." }
          ] },
        { id: "muenzen", art: "gegenstand", x: 33, y: 78, w: 38, h: 19, name: "Boden absuchen", kurz: "Boden",
          beschreibung: "Zwischen Kippen, Pizzakarton und Kaugummi glitzert vielleicht eine Münze.",
          aktionen: [
            { text: "Boden absuchen", typ: "finde", item: "muenze", flag: "muenze_gefunden",
              bedarf: { nichtFlag: "muenze_gefunden" }, textBeiFlag: "Hier liegt nur noch ein alter Kaugummi." }
          ] }
      ],
      figuren: []
    },
    "1euroshop": {
      id: "1euroshop", name: "Ein-Euro-Shop", art: "innen", eyebrow: "Ein-Euro-Shop · Schnäppchen",
      platzhalter: "platzhalter-laden", bild: "bilder/1euroshop.png",
      bildBreite: 593, bildHoehe: 473,
      beschreibung: "Kameras, Lampen, Möbel, Deko und Elektronik: Im Ein-Euro-Shop gibt es fast alles, was woanders zu teuer ist.",
      nachbarn: { links: "strasse3", rechts: null },
      pfeile: { links: "3" },
      wege: [
        { text: "Straße 3", ziel: "strasse3" }
      ],
      hotspots: [
        { id: "regale", art: "ware", x: 0, y: 18, w: 35, h: 42, name: "Regale mit Kameras und Geräten", kurz: "Regale",
          beschreibung: "Regale voller Kameras, Lampen, Kabel und Kartons. Auf jedem Teil klebt ein Preisschild, das jemand mit Edding korrigiert hat.",
          aktionen: [
            { text: "Regale bestaunen", typ: "info", antwort: "Links stehen Kameras, rechts Radios und dazwischen Dinge, deren Namen niemand kennt. Alles trägt ein Preisschild mit sehr runder Zahl." },
            { text: "Nach Schnäppchen fragen", typ: "info", antwort: "„Heute besonders günstig“, sagt der Inhaber und deutet auf einen Stapel Kabel, der aussieht wie drei Meter Glück." }
          ] },
        { id: "theke", art: "ort", x: 36, y: 24, w: 34, h: 72, name: "Inhaber & Theke", kurz: "Theke",
          beschreibung: "Der Inhaber steht mit verschränkten Armen hinter der Glasvitrine und bewacht seine Schätze.",
          aktionen: [
            { text: "Inhaber ansprechen", typ: "info", antwort: "„Alles original, fast neu, endgültig billig“, sagt er. Sein Blick verrät, dass er heute schon mehrfach gefragt wurde." },
            { text: "Vitrine ansehen", typ: "info", antwort: "In der Vitrine liegen Kabel, Adapter und ein Gerät, das auffällig nach Fisch riecht." }
          ] },
        { id: "technik", art: "gegenstand", x: 71, y: 43, w: 28, h: 16, name: "Fernseher & Technik", kurz: "TV",
          beschreibung: "Ein alter Fernseher steht zwischen Sofa und Regal, als hätte er sich dort versteckt.",
          aktionen: [
            { text: "Fernseher prüfen", typ: "info", antwort: "Das Bild flackert in Regenbogenfarben. Der Inhaber sagt, das sei ein Feature." }
          ] },
        { id: "schild", art: "gegenstand", x: 76, y: 64, w: 23, h: 32, name: "Angebotstafel", kurz: "Tafel",
          beschreibung: "Eine dunkle Tafel mit gelber Schrift: Kameras, Lampen, Möbel, Deko und mehr.",
          aktionen: [
            { text: "Angebotstafel lesen", typ: "info", antwort: "„Kameras · Lampen · Möbel · Deko und mehr…“ Darunter steht klein: „Selbstbedienung nur, wenn der Chef nicht hinsieht.“" }
          ] }
      ],
      figuren: []
    },
    fotostudio: {
      id: "fotostudio", name: "Fotostudio", art: "innen", eyebrow: "Fotostudio · ROSA Pictures",
      platzhalter: "platzhalter-buero", bild: "bilder/fotostudio.png",
      bildBreite: 761, bildHoehe: 503,
      beschreibung: "Rote Wand, weiches Licht, Spiegel und ein Teddy als stiller Zuschauer: Hier entstehen die Aufnahmen für ROSA Pictures. Beim Betreten wählst du Fotoshooting oder den Weg zum Filmstudio.",
      nachbarn: { links: "strasse3", rechts: null },
      pfeile: { links: "3" },
      wege: [
        { text: "Fotoshooting", studio: "fotoshooting" },
        { text: "Filmstudio", ziel: "filmstudio" },
        { text: "Straße 3", ziel: "strasse3" }
      ],
      hotspots: [
        { id: "fotograf", art: "person", x: 16, y: 26, w: 42, h: 69, name: "Fotograf & Kamera", kurz: "Fotograf",
          beschreibung: "Der Fotograf kniet vor dem Model und sucht durch den Sucher den richtigen Ausschnitt.",
          aktionen: [
            { text: "Fotoshooting starten", typ: "studio", art: "fotoshooting", haupt: true },
            { text: "Beim Fotografen zusehen", typ: "info", antwort: "Er murmelt etwas von „Licht“, „Winkel“ und „bitte nicht blinzeln“. Die Kamera klickt, als würde sie mitdenken." }
          ] },
        { id: "model", art: "person", x: 60, y: 5, w: 27, h: 85, name: "Model", kurz: "Model",
          beschreibung: "Das Model sitzt auf dem Hocker vor der roten Wand und wartet auf den nächsten Schuss.",
          aktionen: [
            { text: "Model ansprechen", typ: "info", antwort: "„Ein bisschen mehr nach links“, sagt der Fotograf. Sie dreht sich kaum merklich und lächelt in die Kamera." }
          ] },
        { id: "requisiten", art: "gegenstand", x: 0, y: 30, w: 14, h: 28, name: "Requisiten & Teddy", kurz: "Requisiten",
          beschreibung: "Ein Teddy sitzt zwischen Kisten, Kabeln und rosa Boas, als gehörte er zum Team.",
          aktionen: [
            { text: "Teddy ansehen", typ: "info", antwort: "Der Teddy schaut mit großen Augen in Richtung Kamera. Er wirkt professioneller als die meisten Models." }
          ] },
        { id: "spiegel", art: "gegenstand", x: 88, y: 5, w: 12, h: 68, name: "Spiegel", kurz: "Spiegel",
          beschreibung: "Ein goldener Standspiegel wirft das Studiolicht zurück.",
          aktionen: [
            { text: "In den Spiegel schauen", typ: "info", antwort: "Im Spiegel sieht man die rote Wand, den Teddy und dich, wie du versuchst, nicht im Bild zu stehen." }
          ] }
      ],
      figuren: []
    },
    filmstudio: {
      id: "filmstudio", name: "Filmstudio", art: "innen", eyebrow: "Filmstudio · ROSA Pictures",
      platzhalter: "platzhalter-lila", bild: "bilder/filmstudio.png",
      bildBreite: 757, bildHoehe: 503,
      beschreibung: "Greenscreen, Scheinwerfer, Kamera und Regie: Hier werden aus Aufnahmen Filme – und Mitarbeiterinnen drehen einen eigenen Filmstudio-Auftrag.",
      nachbarn: { links: "fotostudio", rechts: null },
      pfeile: { links: "Foto" },
      wege: [
        { text: "Filmstudio-Auftrag", studio: "filmstudio" },
        { text: "Fotostudio", ziel: "fotostudio" },
        { text: "Straße 3", ziel: "strasse3" }
      ],
      hotspots: [
        { id: "regisseur", art: "person", x: 0, y: 34, w: 24, h: 64, name: "Regisseur", kurz: "Regie",
          beschreibung: "Der Regisseur sitzt im Klappstuhl, hat ein Megafon in der Hand und lacht über seinen eigenen Witz.",
          aktionen: [
            { text: "Filmstudio-Auftrag starten", typ: "studio", art: "filmstudio", haupt: true },
            { text: "Regisseur ansprechen", typ: "info", antwort: "„Noch eine Einstellung“, ruft er ins Megafon. „Diesmal mit mehr Gefühl und weniger Kabel im Bild!“" }
          ] },
        { id: "schauspieler", art: "person", x: 25, y: 8, w: 24, h: 58, name: "Schauspieler", kurz: "Cast",
          beschreibung: "Zwei Schauspieler stehen vor dem Greenscreen und warten auf den Einsatz.",
          aktionen: [
            { text: "Schauspieler beobachten", typ: "info", antwort: "Vor dem Greenscreen sieht alles nach großem Kino aus. Auf dem Monitor später nur nach sehr viel grüner Wand." }
          ] },
        { id: "kamera", art: "gegenstand", x: 52, y: 18, w: 30, h: 72, name: "Kamera & Kameramann", kurz: "Kamera",
          beschreibung: "Eine große Filmkamera steht auf einem Dolly, dahinter hantiert der Kameramann mit den Einstellungen.",
          aktionen: [
            { text: "Kamera prüfen", typ: "info", antwort: "Auf dem Kameradisplay leuchtet eine kleine rote Aufnahme-Anzeige. Der Kameramann nickt zufrieden." }
          ] },
        { id: "monitor", art: "gegenstand", x: 84, y: 5, w: 16, h: 22, name: "Vorschaumonitor", kurz: "Monitor",
          beschreibung: "Ein Vorschaumonitor zeigt das Bild der Szene – mit etwas Verzögerung und sehr viel Grün.",
          aktionen: [
            { text: "Monitor ansehen", typ: "info", antwort: "Auf dem Monitor steht ein Schauspieler vor grüner Wand. Ein Zettel daneben sagt: „Später wird das eine Großstadt.“" }
          ] }
      ],
      figuren: []
    }
  };

  /* ------------------------------------------------- Figuren auf freien Flächen
     Die aktuellen Szenenbilder enthalten fest eingezeichnete Personen. Dort
     werden keine weiteren Figuren darübergelegt. Nur auf einer nachweislich
     freien Fläche (aktuell Straße 3) stehen Figuren. Sobald ein Hintergrund
     durch ein menschenleeres Bild ersetzt wird, genügt für diese Szene
     `figurenErlaubt: true`; Gäste und Mitarbeiterinnen erscheinen dann nur mit
     den vollständigen Ganzkörpergrafiken ihrer Karteikarte automatisch an den
     vorgesehenen Plätzen. */
  (function () {
    var id;
    for (id in SZENEN) {
      SZENEN[id].figuren = [];
      SZENEN[id].figurenErlaubt = false;
    }
    SZENEN.strasse3.figurenErlaubt = true;
    SZENEN.strasse3.anwerbePlaetze = [
      { x: 34, y: 59, w: 8.2, h: 33 }, { x: 47, y: 60, w: 8.2, h: 32 },
      { x: 63, y: 58, w: 8.2, h: 34 }, { x: 78, y: 60, w: 8.2, h: 32 }
    ];

    var h;
    h = hotspotFinden("rotlichtviertel", "unterkunft");
    if (h) h.aktionen = function () {
      if (bruecke && bruecke.gebaeudeIndex && bruecke.gebaeudeIndex() < 0) {
        return [{ text: "Kleine private Unterkunft kaufen · 150 €", typ: "kaufGebaeude", ziel: "klein" }];
      }
      return [{ text: "Bordell betreten", typ: "gehe", ziel: "bordell" }];
    };
    h = hotspotFinden("sexshop", "theke");
    if (h) h.aktionen = [{ text: "Verkaufstheke ansehen", typ: "info", antwort: "Die abgewetzte Theke mit Kaffeebechern, Kartons und einem kleinen Schild: „Diskret verpackt!“." }];
    h = hotspotFinden("cafe", "cafe_theke");
    if (h) h.aktionen = [
      { text: "Kaffee mitnehmen · 3 €", typ: "kauf", item: "kaffee" },
      { text: "Theke ansehen", typ: "info", antwort: "Hinter der Theke dampft eine Kaffeemaschine, die mehr zischt als kocht." }
    ];
    h = hotspotFinden("cafe", "cafe_fenster");
    if (h) h.aktionen = [{ text: "Fensterbank prüfen", typ: "info", antwort: "Ein aufgeschlagenes Notizbuch: „Gewinn = Einnahmen – Ausgaben“. Darunter, eingekringelt: „Warum ist hier alles rot?“" }];
    h = hotspotFinden("hotel", "empfang");
    if (h) h.aktionen = [{ text: "Empfangstresen ansehen", typ: "info", antwort: "Der Tresen ist abgewetzt, die Klingel klemmt und hinter ihm wartet Frau Hempel." }];
    h = hotspotFinden("buero", "pc");
    if (h) {
      h.aktionen = [{ text: "Monitor ansehen", typ: "info", antwort: "Auf dem Monitor laufen die Zahlen des Betriebs. Die Verwaltung öffnest du über die Schaltflächen unter dem Bild." }];
    }
    h = hotspotFinden("fotostudio", "fotograf");
    if (h) h.aktionen = [{ text: "Beim Fotografen zusehen", typ: "info", antwort: "Er murmelt etwas von „Licht“, „Winkel“ und „bitte nicht blinzeln“. Die Kamera klickt, als würde sie mitdenken." }];
    h = hotspotFinden("filmstudio", "regisseur");
    if (h) h.aktionen = [{ text: "Regisseur ansprechen", typ: "info", antwort: "„Noch eine Einstellung“, ruft er ins Megafon. „Diesmal mit mehr Gefühl und weniger Kabel im Bild!“" }];
    h = hotspotFinden("strasse3", "hauseingang");
    if (h) h.aktionen = function () {
      var liste = [];
      if (bruecke && bruecke.anlageGebaut && bruecke.anlageGebaut("buero")) {
        liste.push({ text: "Büro betreten", typ: "gehe", ziel: "buero" });
      } else {
        liste.push({ text: "Büro prüfen", typ: "info", antwort: "Hinter der braunen Tür ist noch kein Büro eingerichtet. Ein Büro entsteht im eigenen Haus, sobald ein Geschäftshaus steht." });
      }
      liste.push({ text: "Klingelschilder lesen", typ: "info", antwort: "„1. OG: Omi“, „2. OG: Opi“, „Dachboden: nicht klingeln“. Der Rest ist mit Klebeband überklebt." });
      return liste;
    };
    h = hotspotFinden("rotlichtviertel", "eckkneipe");
    if (h) {
      var alteKneipe = h.aktionen;
      h.aktionen = function (s) {
        var liste = typeof alteKneipe === "function" ? alteKneipe(s) : (alteKneipe || []).slice();
        liste.push({ text: "Kontakte & Einfluss", typ: "ortPanel", bereich: "szene", unter: "all" });
        return liste;
      };
    }

    SZENEN.rotlichtviertel.aktionen = [
      { text: "Frau ansprechen", typ: "anwerben", ort: "party" },
      { text: "Roxy ansprechen", typ: "dialog", dialog: "roxy_start", figur: "roxy" },
      { text: "Gerd ansprechen", typ: "dialog", dialog: "gerd_start", figur: "gerd" },
      { text: "Arbeiten", typ: "hotspot", hotspot: "laterne" },
      { text: "Gäste", typ: "gaeste", ort: "rotlichtviertel" }
    ];
    SZENEN.bahnhofsviertel.aktionen = [
      { text: "Penny ansprechen", typ: "dialog", dialog: "penny_start", figur: "penny" },
      { text: "Gäste", typ: "gaeste", ort: "bahnhofsviertel" }
    ];
    SZENEN.strasse3.aktionen = [
      { text: "Frau ansprechen", typ: "anwerben", ort: "party" }
    ];
    SZENEN.strasse4.aktionen = [
      { text: "Laterne & Arbeit", typ: "hotspot", hotspot: "strichlaterne" }
    ];
    SZENEN.cafe.aktionen = [
      { text: "Frau ansprechen", typ: "anwerben", ort: "cafe" },
      { text: "Luna ansprechen", typ: "dialog", dialog: "luna_start", figur: "luna" },
      { text: "Herrn Schmitt ansprechen", typ: "dialog", dialog: "schmitt_start", figur: "schmitt" },
      { text: "Ruby ansprechen", typ: "dialog", dialog: "ruby_start", figur: "ruby" },
      { text: "Gäste", typ: "gaeste", ort: "cafe" }
    ];
    SZENEN.hotel.aktionen = [
      { text: "Frau Hempel ansprechen", typ: "dialog", dialog: "hempel_start", figur: "hempel" }
    ];
    SZENEN.bahnhof.aktionen = [
      { text: "Herrn Petrov ansprechen", typ: "dialog", dialog: "petrov_start", figur: "petrov" },
      { text: "Gäste", typ: "gaeste", ort: "bahnhof" }
    ];
    SZENEN.toilette.aktionen = [
      { text: "Aktionsmenü", typ: "menue", menue: "toilette" }
    ];
    SZENEN.spielhalle.aktionen = [
      { text: "Manni ansprechen", typ: "dialog", dialog: "manni_start", figur: "manni" }
    ];
    SZENEN.lagerhalle.aktionen = [
      { text: "Opi ansprechen", typ: "dialog", dialog: "opi_start", figur: "opi" }
    ];
    SZENEN.unterfuehrung.aktionen = [
      { text: "Gäste", typ: "gaeste", ort: "unterfuehrung" }
    ];
    SZENEN.rotlichtviertel.nachbarn = { links: "bahnhofsviertel", rechts: "strasse3" };
    SZENEN.rotlichtviertel.pfeile = { links: "1", rechts: "3" };

    /* Büro: Finanzen, Verwaltung und Statistiken. */
    SZENEN.buero.nachbarn = { links: "strasse3", rechts: null };
    SZENEN.buero.pfeile = { links: "3" };
    SZENEN.buero.aktionen = [
      { text: "Finanzen", typ: "ortPanel", bereich: "archiv", unter: "zahlen" },
      { text: "Verwaltung", typ: "ortPanel", bereich: "haus", unter: "ausbau" },
      { text: "Statistiken", typ: "archiv", unter: "zahlen" },
      { text: "Sekretärin ansprechen", typ: "dialog", dialog: "sekretaerin_start", figur: "sekretaerin" }
    ];

    /* Bordell: Betrieb, Zimmerbelegung und Personalzuweisung. */
    SZENEN.bordell = {
      id: "bordell", name: "Bordell", art: "innen", eyebrow: "Dein Betrieb",
      bild: "bilder/haus-querschnitt.png", bildBreite: 1672, bildHoehe: 941,
      beschreibung: "Dein Bordell mit Zimmern, Funktionsräumen und Personal.",
      nachbarn: { links: "rotlichtviertel", rechts: null }, pfeile: { links: "2" },
      hotspots: [], figuren: [], figurenErlaubt: false,
      aktionen: [
        { text: "Zimmer & Belegung", typ: "ortPanel", bereich: "haus", unter: "zimmer" },
        { text: "Aufträge", typ: "ortPanel", bereich: "haus", unter: "auftraege" },
        { text: "Personalraum", typ: "gehe", ziel: "personalraum" },
        { text: "Zur Straße", typ: "gehe", ziel: "rotlichtviertel" }
      ]
    };

    /* Personalraum: Mitarbeiter und Karteikarten. */
    SZENEN.personalraum = {
      id: "personalraum", name: "Personalraum", art: "innen", eyebrow: "Personal",
      bild: "bilder/buero-innen.png", bildBreite: 826, bildHoehe: 941,
      beschreibung: "Karteikarten, Personalmarkt und Stammcrew.",
      nachbarn: { links: "bordell", rechts: null }, pfeile: { links: "Haus" },
      hotspots: [], figuren: [], figurenErlaubt: false,
      aktionen: [
        { text: "Team & Karteikarten", typ: "ortPanel", bereich: "personal", unter: "team" },
        { text: "Personalmarkt", typ: "ortPanel", bereich: "personal", unter: "markt" },
        { text: "Stammcrew", typ: "ortPanel", bereich: "personal", unter: "stammcrew" },
        { text: "Beziehungen", typ: "ortPanel", bereich: "haus", unter: "beziehungen" },
        { text: "Zurück ins Bordell", typ: "gehe", ziel: "bordell" }
      ]
    };

    /* Fotostudio: nur Fotoshootings und Studioausstattung. */
    SZENEN.fotostudio.nachbarn = { links: "strasse3", rechts: "filmstudio" };
    SZENEN.fotostudio.pfeile = { links: "3", rechts: "Film" };
    SZENEN.fotostudio.aktionen = [
      { text: "Fotoshooting", typ: "studio", art: "fotoshooting" },
      { text: "Studioausstattung", typ: "ortPanel", bereich: "rosa", unter: "studio" }
    ];

    /* Filmstudio: Filmaufträge, Requisiten, Filmarchiv und Studioaufträge. */
    SZENEN.filmstudio.nachbarn = { links: "fotostudio", rechts: "strasse3" };
    SZENEN.filmstudio.pfeile = { links: "Foto", rechts: "3" };
    SZENEN.filmstudio.aktionen = [
      { text: "Filmauftrag", typ: "ortPanel", bereich: "rosa", unter: "dreh" },
      { text: "Requisiten", typ: "ortPanel", bereich: "rosa", unter: "requisiten" },
      { text: "Filmarchiv", typ: "ortPanel", bereich: "rosa", unter: "archiv" },
      { text: "Studioaufträge", typ: "studio", art: "filmstudio" }
    ];

    /* Sexshop: nur Waren, die gerade verfügbar sind. */
    SZENEN.sexshop.aktionen = function (s) {
      var K = window.RLKern || {}, liste = [
        { text: "Bernd ansprechen", typ: "dialog", dialog: "bernd_start", figur: "bernd" },
        { text: "Kondome kaufen · 5 €", typ: "kondome" }
      ];
      if (K.sexshopBesitz && K.sexshopBesitz(s)) {
        liste.push({ text: "Sortiment", typ: "ortPanel", bereich: "sexshop", unter: "sortiment" });
        liste.push({ text: "Kasse", typ: "ortPanel", bereich: "sexshop", unter: "theke" });
        liste.push({ text: "Lager", typ: "ortPanel", bereich: "sexshop", unter: "lager" });
        liste.push({ text: "Stammgäste", typ: "ortPanel", bereich: "stammkunden", unter: "" });
        if (K.schwarzOffen && K.schwarzOffen(s)) liste.push({ text: "Unter der Theke", typ: "ortPanel", bereich: "schwarz", unter: "ware" });
      } else if (K.berndInfo) {
        var info = K.berndInfo(s);
        if (info && info.frei) liste.push({ text: "Laden übernehmen", typ: "ortPanel", bereich: "sexshop", unter: "theke" });
      }
      return liste;
    };

    /* Ein-Euro-Shop: Ausstattungsgegenstände als Angebote. */
    SZENEN["1euroshop"].aktionen = [
      { text: "Ausstattung", typ: "ortPanel", bereich: "haus", unter: "ausstattung" }
    ];
  })();

  /* ---------------------------------------------------------------- Figuren */
  var FIGUREN = {
    roxy: {
      name: "Roxy", szene: "rotlichtviertel", x: 34.2, y: 22, w: 9.5, h: 70, farbe: "#e8397f",
      erscheinung: "Rotes Kleid, Leopardenmuster, Zigarettenhalter wie ein Zepter, Blick wie eine Preisliste.",
      beschreibung: "Kennt die Laterne, die Preise und jede Ausrede der Kundschaft. Arbeitet selbst auf der Straße.",
      dialog: "roxy_start", reaktionen: { neutral: "Sie mustert dich von oben bis unten.", freundlich: "Sie nickt dir zu.", misstrauisch: "Sie hebt eine Augenbraue." },
      aufgaben: ["Straßenarbeit", "Kundenhinweise"], beziehung: "neutral", bedarf: null
    },
    gerd: {
      name: "Gerd", szene: "rotlichtviertel", x: 56, y: 40, w: 8, h: 46, farbe: "#7c5cff",
      erscheinung: "Zu großer Mantel, Toupet zu hoch, Aktenkoffer mit Aufkleber „Diskret“.",
      beschreibung: "Zwielichtiger Immobilienvermittler. Steht vor der leeren Immobilie und wartet auf einen Dummen mit Geld.",
      dialog: "gerd_start", reaktionen: { neutral: "Er reibt sich die Hände.", freundlich: "Er grinst wie ein Rabatt.", misstrauisch: "Er schaut zur Seite." },
      aufgaben: ["Immobilienhinweis"], beziehung: "neutral", bedarf: null
    },
    bernd: {
      name: "Bernd", szene: "sexshop", x: 31, y: 28, w: 38, h: 43, farbe: "#f2a51a",
      erscheinung: "Weißes Tanktop, kräftige Arme, gelangweilter Blick hinter der Verkaufstheke.",
      beschreibung: "Betreibt den Sexshop. Verkauft Kondome und Waren, träumt aber davon, dass du den Laden übernimmst.",
      dialog: "bernd_start", reaktionen: { neutral: "Er putzt die Theke, obwohl sie sauber ist.", freundlich: "Er zwinkert.", misstrauisch: "Er versteckt eine Kiste unter der Theke." },
      aufgaben: ["Kondome", "Ladenübernahme"], beziehung: "neutral", bedarf: null
    },
    luna: {
      name: "Luna", szene: "cafe", x: 50, y: 45, w: 13, h: 27, farbe: "#5a8a7a",
      erscheinung: "Fleckige Schürze, Bleistift hinter dem Ohr, Lächeln wie mit Edding aufgemalt.",
      beschreibung: "Führt das Café Lila. Kennt jeden Gast und jeden Klatsch, der zwischen zwei Kaffeetassen passt.",
      dialog: "luna_start", reaktionen: { neutral: "Sie wischt einen Tisch, der schon sauber ist.", freundlich: "Sie hebt die Kaffeekanne.", misstrauisch: "Sie verschränkt die Arme." },
      aufgaben: ["Kaffee", "Botengang zu Herrn Petrov"], beziehung: "neutral", bedarf: null
    },
    schmitt: {
      name: "Herr Schmitt", szene: "cafe", x: 64, y: 45, w: 26, h: 46, farbe: "#17b3a3",
      erscheinung: "Anzug mit Fischgrätmuster, Aktentasche auf dem Schoß, Krawatte wie ein Fragezeichen.",
      beschreibung: "Ein Geschäftsmann, der zwischen Kuchen und Kaffeebechern völlig fehl am Platz wirkt.",
      dialog: "schmitt_start", reaktionen: { neutral: "Er rührt in einem leeren Becher.", freundlich: "Er richtet seine Krawatte.", misstrauisch: "Er klappt die Aktentasche zu." },
      aufgaben: ["Zahlenberatung (humorvoll)"], beziehung: "neutral", bedarf: null
    },
    ruby: {
      name: "Ruby", zusatz: "Vermittlung", szene: "cafe", x: 21, y: 28, w: 28, h: 62, farbe: "#c0392b", grafik: "ruby",
      erscheinung: "Rote Haare, rotes Kleid mit hellem Pelzkragen, Wimpern wie Preislisten und ein Blick, der Chancen sortiert.",
      beschreibung: "Stammgast im Café Lila und Vermittlerin für die gehobene Szene. Sie kennt Models, Begleitungen, zahlungskräftige Geschäftskunden, private Partys und exklusive Veranstaltungen.",
      dialog: "ruby_start", reaktionen: { neutral: "Sie winkt dich an ihren Tisch.", freundlich: "Sie hebt ihr Champagnerglas.", misstrauisch: "Sie mustert deinen Aufzug." },
      aufgaben: ["Vermittlung an die gehobene Szene"], beziehung: "neutral", bedarf: null
    },
    hempel: {
      name: "Frau Hempel", szene: "hotel", x: 18, y: 33, w: 36, h: 46, farbe: "#b97745",
      erscheinung: "Alte Rezeptionistin mit Lesebrille auf der Nase, Strickjacke und Schlüsselbund am Gürtel.",
      beschreibung: "Kennt das Hotel seit dreißig Jahren. Weiß, welche Zimmer es gibt – und welches offiziell nicht existiert.",
      dialog: "hempel_start", reaktionen: { neutral: "Sie blättert in einem Gästebuch von 1989.", freundlich: "Sie schiebt dir eine Tasse Tee rüber.", misstrauisch: "Sie mustert deine Schuhe." },
      aufgaben: ["Zimmer 13"], beziehung: "neutral", bedarf: null
    },
    sekretaerin: {
      name: "Sekretärin", szene: "buero", x: 10, y: 16, w: 47, h: 81, farbe: "#e8397f",
      erscheinung: "Blonde Sekretärin im pinken Top, am Schreibtisch sitzend, den Kopf auf die Hand gestützt.",
      beschreibung: "Die Sekretärin des Büros. Sie hat den Schreibtisch und den PC im Blick.",
      dialog: "sekretaerin_start", reaktionen: { neutral: "Sie sieht vom Schreibtisch auf.", freundlich: "Sie lächelt kurz.", misstrauisch: "Sie hebt eine Augenbraue." },
      aufgaben: [], beziehung: "neutral", bedarf: null
    },
    petrov: {
      name: "Herr Petrov", szene: "bahnhof", x: 1, y: 57, w: 40, h: 42, farbe: "#4b6b3a",
      erscheinung: "Sitzender Mann mit Kappe, grüner Jacke und Bierflasche auf der Bank.",
      beschreibung: "Reisender mit drei Stunden Verspätung, leerem Magen und einer Schwäche für Glücksmünzen.",
      dialog: "petrov_start", reaktionen: { neutral: "Er schaut auf die Anzeigetafel.", freundlich: "Er lächelt schwach.", misstrauisch: "Er hält seine Flasche fester." },
      aufgaben: ["Kaffee", "Glücksmünze"], beziehung: "neutral", bedarf: null
    },
    penny: {
      name: "Penny", szene: "bahnhofsviertel", x: 19, y: 42, w: 9, h: 44, farbe: "#ff7fae",
      erscheinung: "Bunte Jacke, Münzbeutel am Gürtel, misstrauischer Blick auf jede Hand mit Kleingeld.",
      beschreibung: "Sammelt verlorene Münzen rund um die Unterführung und kennt jede Abkürzung im Viertel.",
      dialog: "penny_start", reaktionen: { neutral: "Sie klimpert mit Münzen.", freundlich: "Sie zwinkert.", misstrauisch: "Sie hält ihren Beutel zu." },
      aufgaben: ["Hinweis auf die Unterführung"], beziehung: "neutral", bedarf: null
    },
    manni: {
      name: "Manni", szene: "spielhalle", x: 0, y: 47, w: 42, h: 51, farbe: "#7ef0d0",
      erscheinung: "Hemd mit Energie-Drink-Flecken, Münzrolle in der Hand, Blick klebt an den Automaten.",
      beschreibung: "Betreiber der Spielhalle. Hat schon jeden Automaten gesehen, aber noch keinen gewinnen sehen.",
      dialog: "manni_start", reaktionen: { neutral: "Er lauscht dem Blinken.", freundlich: "Er klopft einem Automaten aufs Blech.", misstrauisch: "Er verdeckt die Kasse." },
      aufgaben: ["Automatenhinweis"], beziehung: "neutral", bedarf: null
    },
    opi: {
      name: "Opi", szene: "lagerhalle", x: 43, y: 54, w: 15, h: 34, farbe: "#b9f1e8",
      erscheinung: "Schlosserkappe, Kopfpflaster, riesiger Schlüsselring und eine Taschenlampe am Gürtel – ohne Batterien.",
      beschreibung: "Bewacht die Lagerhalle seit dreißig Jahren. Seine Alarmanlage hat ihn schon zweimal ausgesperrt.",
      dialog: "opi_start", reaktionen: { neutral: "Er pfeift durch die Zähne.", freundlich: "Er hebt den Schraubenschlüssel.", misstrauisch: "Er rückt seine Kappe zurecht." },
      aufgaben: ["Hinweis auf die Nische"], beziehung: "neutral", bedarf: null
    }
  };

  /* ------------------------------------------------- Besucher und Gäste
     Die neuen Männer (RLKern.BESUCHER) sind keine Mitarbeiter. Je Ort steht
     eine kleine Platzzahl bereit; bei jedem Szenenwechsel wird die Auswahl
     neu gezogen und im Spielstand (s.welt.besucher) festgehalten. In der
     Eckkneipe gibt es statt Bildplätzen zwei Sprechplätze. */
  var BESUCHER = (window.RLKern && window.RLKern.BESUCHER) || [];
  var BESUCHER_PLAETZE = {
    cafe: [{ x: 1, y: 42, w: 18, h: 40 }, { x: 90.5, y: 45, w: 9, h: 43 }],
    rotlichtviertel: [{ x: 46, y: 1, w: 8, h: 22 }, { x: 56.5, y: 1, w: 8, h: 22 }],
    bahnhof: [{ x: 43, y: 34, w: 11, h: 40 }, { x: 55, y: 28, w: 11, h: 40 }],
    bahnhofsviertel: [{ x: 19.5, y: 1, w: 9, h: 39 }],
    unterfuehrung: [{ x: 72, y: 28, w: 12, h: 46 }, { x: 85, y: 22, w: 12, h: 46 }]
  };
  var BESUCHER_KNEIPE = 2;

  function besucherDef(id) {
    for (var i = 0; i < BESUCHER.length; i++) if (BESUCHER[i].id === id) return BESUCHER[i];
    return null;
  }
  function besucherPool(ort) {
    var pool = [];
    for (var i = 0; i < BESUCHER.length; i++) if (BESUCHER[i].ort === ort) pool.push(BESUCHER[i]);
    return pool;
  }
  function besucherImPool(pool, id) {
    for (var i = 0; i < pool.length; i++) if (pool[i].id === id) return true;
    return false;
  }
  function besucherAnzahl(ort) {
    var plaetze = ort === "kneipe" ? BESUCHER_KNEIPE : (BESUCHER_PLAETZE[ort] || []).length;
    return Math.min(plaetze, besucherPool(ort).length);
  }
  function besucherNeu(ort) {
    var w = welt(), pool = besucherPool(ort), anzahl = besucherAnzahl(ort);
    if (!w.besucher || typeof w.besucher !== "object") w.besucher = {};
    if (!anzahl) { delete w.besucher[ort]; return; }
    var alt = Array.isArray(w.besucher[ort]) ? w.besucher[ort].slice().sort().join(",") : "";
    var wahl = [];
    for (var versuch = 0; versuch < 24; versuch++) {
      var rest = pool.slice(), ids = [];
      for (var n = 0; n < anzahl; n++) {
        var k = Math.floor(Math.random() * rest.length);
        ids.push(rest.splice(k, 1)[0].id);
      }
      wahl = ids;
      if (pool.length <= anzahl || ids.slice().sort().join(",") !== alt) break;
    }
    w.besucher[ort] = wahl;
  }
  function besucherWaehlen(ort) {
    var w = welt(), pool = besucherPool(ort), anzahl = besucherAnzahl(ort);
    if (!w.besucher || typeof w.besucher !== "object") w.besucher = {};
    if (!anzahl) { delete w.besucher[ort]; return []; }
    var drin = w.besucher[ort], ok = Array.isArray(drin) && drin.length === anzahl;
    if (ok) {
      var gesehen = {};
      for (var i = 0; i < drin.length; i++) {
        if (gesehen[drin[i]] || !besucherImPool(pool, drin[i])) { ok = false; break; }
        gesehen[drin[i]] = true;
      }
    }
    if (!ok) { besucherNeu(ort); drin = w.besucher[ort]; }
    return Array.isArray(drin) ? drin : [];
  }
  function besucherGastDefs(ort) {
    var ids = besucherWaehlen(ort), out = [];
    for (var i = 0; i < ids.length; i++) { var d = besucherDef(ids[i]); if (d) out.push(d); }
    return out;
  }
  function besucherFiguren(ort) {
    var ids = besucherWaehlen(ort), plaetze = BESUCHER_PLAETZE[ort] || [], out = [];
    for (var i = 0; i < ids.length && i < plaetze.length; i++) {
      var d = besucherDef(ids[i]);
      if (d) out.push({ id: d.id, def: d, platz: plaetze[i] });
    }
    return out;
  }
  function gastHtml(g) {
    var d = g.def, p = g.platz, bild = ganzkoerperBild(d.portrait);
    if (!bild) return "";
    return '<button type="button" class="welt-figur figur-gast" data-figur="gast-' + esc(d.id) + '" data-gast="' + esc(d.id) + '" style="left:' + p.x + '%;top:' + p.y + '%;width:' + p.w + '%;height:' + p.h + '%;--fig-farbe:#7ef0d0" aria-label="' +
      esc(d.name + " · " + d.rolle + ": " + d.text) + '">' +
      '<span class="wf-bild wf-ganz" aria-hidden="true"><img src="' + esc(bild) + '" alt="" draggable="false"></span>' +
      '<span class="wf-name">' + esc(d.name) + '</span>' +
      '<span class="welt-debugkoord">' + esc(d.id) + ' · ' + p.x + ',' + p.y + ' · ' + p.w + '×' + p.h + '</span></button>';
  }
  function oeffneGaeste(ort) {
    dialog = null;
    panel = { art: "gaeste", ort: ort, hinweis: "" };
    invOffen = false;
    render();
  }
  function gaesteHtml() {
    var ort = panel && panel.ort ? panel.ort : "";
    var defs = besucherGastDefs(ort);
    var teile = ['<div class="wd-kopf"><span class="wd-name">Gäste</span>' +
      '<button type="button" class="wd-zu" data-welt-zu="1">‹ Zurück</button></div>'];
    if (!defs.length) {
      teile.push('<p class="wd-text">Hier ist gerade niemand, der ein Gespräch sucht.</p>');
      return teile.join("");
    }
    teile.push('<div class="gaeste-liste">');
    for (var i = 0; i < defs.length; i++) {
      var d = defs[i], bild = ganzkoerperBild(d.portrait);
      teile.push('<button type="button" class="gast-karte" data-gast="' + esc(d.id) + '">' +
        (bild ? '<span class="gast-bild" aria-hidden="true"><img src="' + esc(bild) + '" alt="" loading="lazy"></span>' : '') +
        '<span class="gast-text"><b>' + esc(d.name) + '</b><small>' + esc(d.rolle) + '</small></span></button>');
    }
    teile.push('</div>');
    return teile.join("");
  }
  function oeffneGast(id) {
    var d = besucherDef(id);
    if (!d) return;
    panel = null;
    invOffen = false;
    dialog = { gast: id, figurId: id, knoten: "", hinweis: "" };
    render();
  }
  function gastDialogHtml() {
    var d = besucherDef(dialog.gast);
    if (!d) { dialog = null; return ""; }
    return '<div class="wd-kopf"><div class="wd-wer">' +
      '<span class="wd-avatar" aria-hidden="true"><img src="' + esc(d.portrait) + '" alt=""></span>' +
      '<span class="wd-name">' + esc(d.name) + '</span></div>' +
      '<button type="button" class="wd-zu" data-welt-zu="1">‹ Zurück</button></div>' +
      '<p class="wd-text"><b>' + esc(d.rolle) + '.</b> ' + esc(d.text) + '</p>' +
      '<p class="wd-hinweis">„' + esc(d.zitat) + '“</p>' +
      '<div class="wd-optionen"><button type="button" class="wd-opt haupt" data-welt-zu="1">Bis später</button></div>';
  }

  /* --------------------------------------------------------------- Dialoge */
  var DIALOGE = {
    roxy_start: {
      figur: "roxy",
      text: "Na, Frischfleisch? Die Laterne ist rot, die Preise sind es auch. Willst du anschaffen oder nur die Fassade anstarren?",
      optionen: [
        { text: "Ich will arbeiten.", weiter: "roxy_arbeit" },
        { text: "Wie läuft das mit der Kundschaft?", weiter: "roxy_kunden" },
        { text: "Was hat es mit der leeren Immobilie auf sich?", weiter: "roxy_immobilie" },
        { text: "Bis später.", ende: true }
      ]
    },
    roxy_arbeit: {
      figur: "roxy",
      text: "Ganz einfach: entweder selbst Hand anlegen oder mit Schutz arbeiten. Die Kondome holst du bei Bernd im Sexshop – nicht aus irgendeinem Automaten.",
      optionen: [
        { text: "Handarbeit an der Laterne starten", aktion: { typ: "arbeit", art: "hand" }, ende: true, haupt: true },
        { text: "Zusatzgeschäft starten (braucht Kondom)", aktion: { typ: "arbeit", art: "extra" }, ende: true, haupt: true, bedarf: { item: "kondome" } },
        { text: "Zurück", weiter: "roxy_start" }
      ]
    },
    roxy_kunden: {
      figur: "roxy",
      text: "Wer hier stehen bleibt, hat Zeit, Kleingeld und eine schlechte Ausrede. Sprich die Leute an: Manche werden Kunden, manche nur Stammgäste. Und pass auf, dass du nicht selbst zum Klischee wirst.",
      optionen: [
        { text: "Aufträge im Haus ansehen", aktion: { typ: "verwaltung", ziel: "auftraege" }, ende: true },
        { text: "Zurück", weiter: "roxy_start" }
      ]
    },
    roxy_immobilie: {
      figur: "roxy",
      text: "Gehört Gerd. Seit Jahren zu verkaufen, Schimmel inklusive. Er steht meistens direkt davor und riecht nach Provision.",
      optionen: [{ text: "Zurück", weiter: "roxy_start" }, { text: "Bis später.", ende: true }]
    },
    ruby_start: {
      figur: "ruby",
      text: "Willkommen im Café Lila. Ich bin Ruby. Auf der Straße bekommst du schnelle Nummern für ein Taschengeld – bei mir bekommst du die feine Gesellschaft: Models, Begleitungen, zahlungskräftige Kunden und Einladungen zu den richtigen Partys.",
      optionen: [
        { text: "Deine Kontakte ansehen", aktion: { typ: "vermittlung" }, haupt: true },
        { text: "Wie läuft die Vermittlung?", weiter: "ruby_vermittlung" },
        { text: "Was ist der Unterschied zur Straße?", weiter: "ruby_unterschied" },
        { text: "Bis später.", ende: true }
      ]
    },
    ruby_vermittlung: {
      figur: "ruby",
      text: "Ich stelle den Kontakt her und halte die Sache diskret. Du zahlst meine Vermittlungsgebühr, dein Gegenüber zahlt dir den vereinbarten Verdienst. Je besser dein Ruf und je solider dein Haus, desto höher die Kreise, in die ich dich bringe.",
      optionen: [
        { text: "Kontakte ansehen", aktion: { typ: "vermittlung" }, haupt: true },
        { text: "Zurück", weiter: "ruby_start" },
        { text: "Bis später.", ende: true }
      ]
    },
    ruby_unterschied: {
      figur: "ruby",
      text: "Die Leute an der Laterne und in den Straßenfenstern sind billig, laut und schnell. Meine Gäste zahlen für Stil, Diskretion und Namen, die man nicht auf ein Schild schreibt. Dafür verlange ich eine Gebühr – und ein Mindestmaß an Ruf und Haus.",
      optionen: [{ text: "Zurück", weiter: "ruby_start" }, { text: "Bis später.", ende: true }]
    },
    gerd_start: {
      figur: "gerd",
      text: "Ah, ein Mann mit Visionen! Die Hütte da drüben ist ein Schnäppchen: undicht, verschuldet, aber mit Charakter. Interesse?",
      optionen: [
        { text: "Was soll die Immobilie kosten?", weiter: "gerd_kosten" },
        { text: "Was ist mit der kleinen Unterkunft?", weiter: "gerd_unterkunft" },
        { text: "Immobilien ansehen", typ: "verwaltung", ziel: "immobilien", aktion: { typ: "verwaltung", ziel: "immobilien" }, ende: true },
        { text: "Bis später.", ende: true }
      ]
    },
    gerd_kosten: {
      figur: "gerd",
      text: "Frag nicht nach dem Preis, frag nach der Anzahlung! Aber im Ernst: Erst musst du dir die kleine private Unterkunft leisten. Alles Weitere steht im Büro unter „Verwaltung“.",
      optionen: [{ text: "Immobilien ansehen", aktion: { typ: "verwaltung", ziel: "immobilien" }, ende: true }, { text: "Zurück", weiter: "gerd_start" }, { text: "Bis später.", ende: true }]
    },
    gerd_unterkunft: {
      figur: "gerd",
      text: "150 € für die kleine private Unterkunft. Ein Flur, vier mögliche Räume, null Betten. Ein Bordell ist das noch lange nicht – erst musst du Zimmer bauen.",
      optionen: [{ text: "Zurück", weiter: "gerd_start" }, { text: "Bis später.", ende: true }]
    },
    bernd_start: {
      figur: "bernd",
      text: "Willkommen in meinem Laden! Kondome, Öl und ein bisschen Trost – alles gegen Vorkasse. Was darf es sein?",
      optionen: [
        { text: "Viererpack Kondome · 5 €", aktion: { typ: "kondome" }, kauf: true },
        { text: "Was gibt es sonst?", weiter: "bernd_sortiment" },
        { text: "Kann man den Laden übernehmen?", weiter: "bernd_uebernahme" },
        { text: "Bis später.", ende: true }
      ]
    },
    bernd_sortiment: {
      figur: "bernd",
      text: "Regale voller Überraschungen. Die Preisschilder sind mit Edding korrigiert, das ist rechtlich gesehen „künstlerische Freiheit“.",
      optionen: [
        { text: "Viererpack Kondome · 5 €", aktion: { typ: "kondome" }, kauf: true },
        { text: "Energy-Dose · 2 €", aktion: { typ: "kauf", item: "energy" }, kauf: true },
        { text: "Zurück", weiter: "bernd_start" }
      ]
    },
    bernd_uebernahme: {
      figur: "bernd",
      text: "Irgendwann gehört der Laden dir – aber erst brauchst du ein Büro und genug Kleingeld. Die Bedingungen stehen im Sexshop unter „Laden übernehmen“.",
      optionen: [
        { text: "Zum Sexshop", aktion: { typ: "verwaltung", ziel: "sexshop" }, ende: true },
        { text: "Zurück", weiter: "bernd_start" },
        { text: "Bis später.", ende: true }
      ]
    },
    luna_start: {
      figur: "luna",
      text: "Kaffee, Kuchen und Klatsch. Der Kaffee ist heiß, der Klatsch lauwarm. Was darf ich bringen?",
      optionen: [
        { text: "Kaffee mitnehmen · 3 €", aktion: { typ: "kauf", item: "kaffee" }, kauf: true },
        { text: "Hast du eine Aufgabe für mich?", weiter: "luna_auftrag" },
        { text: "Aufträge im Haus ansehen", aktion: { typ: "verwaltung", ziel: "auftraege" }, ende: true },
        { text: "Bis später.", ende: true }
      ]
    },
    luna_auftrag: {
      figur: "luna",
      text: "Am Bahnhof sitzt Herr Petrov und wartet auf einen Zug, der längst ausgefallen ist. Bring ihm einen Kaffee von mir, dann sieht er vielleicht nicht so aus, als würde er gleich weinen.",
      optionen: [
        { text: "Mache ich.", ende: true, flag: "luna_auftrag_erhalten" },
        { text: "Herr Petrov hat den Kaffee bekommen.", bedarf: { flag: "petrov_kaffee" }, weiter: "luna_belohnung", haupt: true },
        { text: "Zurück", weiter: "luna_start" }
      ]
    },
    luna_belohnung: {
      figur: "luna",
      text: "Dann hat er dir bestimmt seine Glücksmünze gegeben. Hier, fünf Euro für den Botengang – und ein Geheimtipp: Im Hotel fehlt ein Schlüssel, der angeblich zu Zimmer 13 gehört.",
      optionen: [
        { text: "Trinkgeld annehmen · +5 €", aktion: { typ: "einnahme", betrag: 5, flag: "luna_bonus" }, bedarf: { nichtFlag: "luna_bonus" }, ende: true, haupt: true },
        { text: "Bis später.", ende: true }
      ]
    },
    schmitt_start: {
      figur: "schmitt",
      text: "Ich bin von der Bank. Oder war ich beim Finanzamt? Egal – ich trinke hier Kaffee, weil die Zahlen hier so schön rot sind.",
      optionen: [
        { text: "Was machen Sie hier?", weiter: "schmitt_beruf" },
        { text: "Bis später.", ende: true }
      ]
    },
    schmitt_beruf: {
      figur: "schmitt",
      text: "Ich prüfe, ob sich Investitionen lohnen. Diese Straße hat Potenzial: viel Fußverkehr, wenig Moral, erstaunlich gute Margen. Menschlich bin ich hier allerdings völlig fehl am Platz – das ist Teil meines Charmes.",
      optionen: [{ text: "Zurück", weiter: "schmitt_start" }, { text: "Bis später.", ende: true }]
    },
    hempel_start: {
      figur: "hempel",
      text: "Zimmer frei? Immer. Sauber? Meistens. Und der Schlüssel zu Zimmer 13 ist seit Jahren verschwunden – frag lieber nicht.",
      optionen: [
        { text: "Was kostet ein Zimmer?", weiter: "hempel_preis" },
        { text: "Was ist mit Zimmer 13?", weiter: "hempel_zimmer13" },
        { text: "Schlüssel zeigen", bedarf: { item: "schluessel" }, weiter: "hempel_schluessel", haupt: true },
        { text: "Bis später.", ende: true }
      ]
    },
    hempel_preis: {
      figur: "hempel",
      text: "Zwölf Euro die Stunde, zwanzig für die Nacht. Frühstück kostet Vertrauen. Das Haus ist alt, aber die Betten quietschen inzwischen in einem sehr harmonischen Ton.",
      optionen: [{ text: "Zurück", weiter: "hempel_start" }, { text: "Bis später.", ende: true }]
    },
    hempel_zimmer13: {
      figur: "hempel",
      text: "Zimmer 13 ist offiziell nicht buchbar. Der Schlüssel fehlt, die Tür klemmt, und ich habe keine Lust auf eine Diskussion mit der Versicherung.",
      optionen: [{ text: "Zurück", weiter: "hempel_start" }, { text: "Bis später.", ende: true }]
    },
    hempel_schluessel: {
      figur: "hempel",
      text: "Wo hast du den denn her? Das ist der Schlüssel zu Zimmer 13! Behalt ihn lieber. Ich will nicht wissen, was in dem Zimmer wohnt – ich habe es einmal betreten und die Vorhänge haben sich bewegt.",
      optionen: [{ text: "Schlüssel behalten", flag: "zimmer13_gezeigt", ende: true, haupt: true }, { text: "Zurück", weiter: "hempel_start" }]
    },
    petrov_start: {
      figur: "petrov",
      text: "Seit drei Stunden verspätet. Kein Zug, kein Kaffee, keine Hoffnung. Diese Anzeigetafel hat mich aufgegeben.",
      optionen: [
        { text: "Kaffee geben", bedarf: { item: "kaffee" }, nimmt: "kaffee", gibt: "muenze", flag: "petrov_kaffee", weiter: "petrov_dank", haupt: true },
        { text: "Brauchst du etwas?", weiter: "petrov_hilfe" },
        { text: "Kennst du dich hier aus?", weiter: "petrov_tipps" },
        { text: "Bis später.", ende: true }
      ]
    },
    petrov_hilfe: {
      figur: "petrov",
      text: "Ein Kaffee von Luna aus dem Café am Rotlichtviertel wäre ein Anfang. Sie macht den einzigen, der nach mehr schmeckt als Verzweiflung.",
      optionen: [{ text: "Zurück", weiter: "petrov_start" }, { text: "Bis später.", ende: true }]
    },
    petrov_tipps: {
      figur: "petrov",
      text: "Im Rotlichtviertel steht eine leere Immobilie zum Verkauf. Gerd versucht sie seit Jahren an jeden zu bringen, der nicht schnell genug wegläuft. Und im Hotel fehlt ein Schlüssel zu Zimmer 13 – angeblich.",
      optionen: [{ text: "Zurück", weiter: "petrov_start" }, { text: "Bis später.", ende: true }]
    },
    petrov_dank: {
      figur: "petrov",
      text: "Ah! Der Kaffee von Luna. Du bist ein Lebensretter. Hier, meine Glücksmünze – sie bringt angeblich Glück. Bei mir hat sie bisher nur den Kaffee finanziert.",
      optionen: [
        { text: "Danke, Herr Petrov.", weiter: "petrov_luna" },
        { text: "Bis später.", ende: true }
      ]
    },
    petrov_luna: {
      figur: "petrov",
      text: "Sag Luna, der Kaffee war großartig. Und falls du im Hotel einen alten Schlüssel findest: Zimmer 13 ist der Grund, warum ich immer auf dem Bahnhof sitze.",
      optionen: [{ text: "Bis später.", ende: true }]
    },
    sekretaerin_start: {
      figur: "sekretaerin",
      text: "Guten Tag, Chef. Der Schreibtisch ist aufgeräumt und der PC läuft. Die Verwaltung wartet dort drüben.",
      optionen: [{ text: "Danke. Bis später.", ende: true }]
    },
    penny_start: {
      figur: "penny",
      text: "Ich sammle verlorene Münzen und gute Ausreden. Was hast du?",
      optionen: [
        { text: "Was weißt du über die Gegend?", weiter: "penny_tipps" },
        { text: "Ist unter der Unterführung etwas zu holen?", weiter: "penny_unterfuehrung" },
        { text: "Bis später.", ende: true }
      ]
    },
    penny_tipps: {
      figur: "penny",
      text: "Hier gibt's den Kiosk mit Batterien, die Spielhalle und die Lagerhalle. Opi da drüben nennt sie „sein Archiv“, aber die Ratte wohnt länger dort als er.",
      optionen: [{ text: "Zurück", weiter: "penny_start" }, { text: "Bis später.", ende: true }]
    },
    penny_unterfuehrung: {
      figur: "penny",
      text: "Manchmal fällt Leuten Kleingeld aus den Taschen. Ich war schon da – aber ich habe bestimmt etwas übersehen. Schau einfach am Boden.",
      optionen: [{ text: "Zurück", weiter: "penny_start" }, { text: "Bis später.", ende: true }]
    },
    manni_start: {
      figur: "manni",
      text: "Die Automaten sind alle fast leer – wie meine Geldbörse. Heute gibt's hier nur Neon, Krach und Hoffnung.",
      optionen: [
        { text: "Welcher Automat lohnt sich?", weiter: "manni_automaten" },
        { text: "Was ist das für ein Laden?", weiter: "manni_laden" },
        { text: "Bis später.", ende: true }
      ]
    },
    manni_automaten: {
      figur: "manni",
      text: "Lohnen? Keiner. Der rote da hinten zeigt „FAST!“, der blaue zeigt „GLEICH!“ und der grüne zeigt nur noch ein Gesicht, das enttäuscht schaut. Die richtige Spielmechanik kommt hier später rein.",
      optionen: [{ text: "Zurück", weiter: "manni_start" }, { text: "Bis später.", ende: true }]
    },
    manni_laden: {
      figur: "manni",
      text: "Neon, alte Sitze, ein Kaffeeautomat, der nur warmes Wasser macht. Mehr braucht es nicht, um Leute von der Straße zu holen.",
      optionen: [{ text: "Zurück", weiter: "manni_start" }, { text: "Bis später.", ende: true }]
    },
    opi_start: {
      figur: "opi",
      text: "Hier lagert der Kram von dreißig Jahren. Die Kiste rechts ist meine. Und die verschlossene Nische da hinten ist älter als meine Alarmanlage – also fast so alt wie ich.",
      optionen: [
        { text: "Was ist in der Nische?", weiter: "opi_nische" },
        { text: "Wie komme ich da rein?", weiter: "opi_licht" },
        { text: "Bis später.", ende: true }
      ]
    },
    opi_nische: {
      figur: "opi",
      text: "Keine Ahnung. Der Schlüssel ist weg, und ohne Licht sehe ich da hinten nicht mal meine eigene Hand. Vielleicht findest du ja eine Lampe in der Kiste.",
      optionen: [{ text: "Zurück", weiter: "opi_start" }, { text: "Bis später.", ende: true }]
    },
    opi_licht: {
      figur: "opi",
      text: "Eine alte Lampe liegt irgendwo im Gerümpel. Batterien gibt's im Kiosk am Bahnhof. Und wenn du sie gefunden hast, setz sie ein – ich halte solange die Luft an.",
      optionen: [
        { text: "Nische geöffnet – ich habe den Schlüssel", bedarf: { flag: "nische_offen" }, weiter: "opi_gefunden", haupt: true },
        { text: "Zurück", weiter: "opi_start" },
        { text: "Bis später.", ende: true }
      ]
    },
    opi_gefunden: {
      figur: "opi",
      text: "Ein Schlüssel mit Anhänger „Zimmer 13“! Den hat die alte Hempel im Hotel verloren, als sie noch jung war. Oder war es umgekehrt? Egal – bring ihn ihr, bevor sie wieder die Versicherung ruft.",
      optionen: [{ text: "Bis später.", ende: true }]
    }
  };

  /* -------------------------------------------------------------- Hilfen */
  /* Feste Figuren hatten bisher selbst gebaute Silhouetten oder alte
     SVG-Figuren, die nicht zur Karteikarte passen. Ihre Gespräche bleiben
     über die Aktionsflächen der Schauplätze erreichbar; gezeichnet werden
     nur noch vollständige Karteikarten-Grafiken aus GANZKOERPER. */
  function figurenImSzene() { return []; }
  function hotspotFinden(szeneId, id) {
    var s = SZENEN[szeneId];
    if (!s) return null;
    for (var i = 0; i < s.hotspots.length; i++) if (s.hotspots[i].id === id) return s.hotspots[i];
    return null;
  }
  function hotspotAktionen(h, s) {
    var roh = wert(h.aktionen, s) || [];
    var out = [];
    for (var i = 0; i < roh.length; i++) {
      var a = roh[i];
      if (!a) continue;
      if (a.einmal && flag(a.einmal)) continue;
      if (a.bedarf && a.bedarf.nichtFlag && flag(a.bedarf.nichtFlag) && a.textBeiFlag) continue;
      out.push(a);
    }
    return out;
  }
  function oeffneMeldung(titel, text, aktionen) {
    dialog = null;
    panel = { art: "meldung", titel: titel, text: text, aktionen: aktionen || [] };
  }
  function schliessePanel() { panel = null; dialog = null; invHinweis = ""; }

  function oeffneHotspot(id) {
    var s = sJetzt(), w = welt();
    var szeneId = SZENEN[w.szene] ? w.szene : "rotlichtviertel";
    var h = hotspotFinden(szeneId, id);
    if (!h) return;
    dialog = null;
    var name = wert(h.name, s), beschr = wert(h.beschreibung, s);
    if (h.bedarf && !bedarfOk(h.bedarf)) {
      panel = {
        art: "hotspot", hotspotId: id, titel: name,
        text: beschr + " Noch gesperrt: " + bedarfText(h.bedarf) + ".",
        aktionen: []
      };
      render();
      return;
    }
    panel = { art: "hotspot", hotspotId: id, titel: name, text: beschr, aktionen: hotspotAktionen(h, s) };
    render();
  }

  function starteDialog(dialogId, figurId) {
    var d = DIALOGE[dialogId];
    if (!d) { dialog = null; oeffneMeldung("Keine Antwort", "Die Person schweigt und tut so, als hätte sie dich nicht gesehen."); render(); return; }
    var fId = figurId || d.figur || "";
    dialog = { figurId: fId, dialogId: dialogId, knoten: dialogId, hinweis: "" };
    panel = null;
    invOffen = false;
    render();
  }
  function zeigeKnoten(knotenId) {
    if (!DIALOGE[knotenId]) { schliessePanel(); render(); return; }
    dialog.knoten = knotenId;
    dialog.hinweis = "";
    render();
  }
  function figurName(figurId) {
    if (figurId && FIGUREN[figurId]) return FIGUREN[figurId].name;
    var d = dialog && DIALOGE[dialog.knoten];
    return d && d.figur && FIGUREN[d.figur] ? FIGUREN[d.figur].name : "Jemand";
  }

  /* -------------------------------------------------------------- Aktionen */
  function ausfuehren(aktion) {
    if (!aktion) return { ok: true };
    var typ = aktion.typ || "";
    var s = sJetzt();
    if (aktion.bedarf && !bedarfOk(aktion.bedarf)) return { ok: false, text: "Es fehlt: " + bedarfText(aktion.bedarf) + "." };
    if (aktion.einmal && flag(aktion.einmal)) return { ok: true, text: "Das ist schon erledigt." };
    if (typ === "gehe") {
      if (!SZENEN[aktion.ziel]) return { ok: false, text: "Dorthin führt gerade kein Weg." };
      gehe(aktion.ziel);
      return { ok: true, text: "" };
    }
    if (typ === "dialog") { starteDialog(aktion.dialog); render(); return { ok: true, text: "" }; }
    if (typ === "gast") { oeffneGast(aktion.gast); return { ok: true, text: "" }; }
    if (typ === "vermittlung") { oeffneVermittlung(); return { ok: true, text: "" }; }
    if (typ === "studio") { oeffneStudio(aktion.art); return { ok: true, text: "" }; }
    if (typ === "menue") {
      if (aktion.menue === "toilette") { oeffneToiletteMenue(); return { ok: true, text: "" }; }
      return { ok: false, text: "Dieses Menü gibt es hier nicht." };
    }
    if (typ === "info") { oeffneMeldung(aktion.titel || "Notiz", aktion.antwort || aktion.text || "", []); render(); return { ok: true, text: "" }; }
    if (typ === "verwaltung") {
      schliessePanel();
      if (bruecke.verwaltung) bruecke.verwaltung(aktion.ziel || "haus");
      return { ok: true, text: "" };
    }
    if (typ === "ortPanel") {
      schliessePanel();
      if (bruecke.ortPanel) bruecke.ortPanel(aktion.bereich, aktion.unter || "", aktion.titel || "");
      return { ok: true, text: "" };
    }
    if (typ === "archiv") {
      schliessePanel();
      if (bruecke.archiv) bruecke.archiv(aktion.unter || "zahlen");
      return { ok: true, text: "" };
    }
    if (typ === "gaeste") { oeffneGaeste(aktion.ort); return { ok: true, text: "" }; }
    if (typ === "hotspot") { oeffneHotspot(aktion.hotspot); return { ok: true, text: "" }; }
    if (typ === "kauf") {
      var kr = kaufen(aktion.item);
      return kr;
    }
    if (typ === "kondome") {
      var kd = bruecke.kondomeKaufen ? bruecke.kondomeKaufen() : { ok: false, grund: "unbekannt" };
      if (kd && kd.ok) {
        itemHinweis("Viererpack Kondome gekauft · −" + geldText(5) + " · Vorrat: " + itemAnzahl("kondome") + ".");
        return { ok: true, text: "Kondome gekauft." };
      }
      return { ok: false, text: kd && kd.grund === "geld" ? "Zu wenig Geld: Ein Viererpack kostet 5 €." : "Das hat nicht geklappt." };
    }
    if (typ === "arbeit") {
      var ar = bruecke.strassenArbeit ? bruecke.strassenArbeit(aktion.art === "extra" ? "extra" : "hand") : { ok: false, grund: "unbekannt" };
      if (ar && ar.ok) {
        var t = "Straßenarbeit erledigt · +" + geldText(ar.betrag) + ".";
        if (ar.zusatz > 0) t += " Zusatzverkauf: +" + geldText(ar.zusatz) + ".";
        toast(t, "gut");
        return { ok: true, text: t };
      }
      var text = "Das geht gerade nicht.";
      if (ar && ar.grund === "warte") text = "Noch nicht bereit – in " + ar.rest + " s wieder.";
      else if (ar && ar.grund === "keine-kondome") text = "Ohne Kondom läuft das Zusatzgeschäft nicht. Hol dir Nachschub im Sexshop.";
      toast(text, "");
      return { ok: false, text: text };
    }
    if (typ === "finde") {
      if (aktion.flag && flag(aktion.flag)) return { ok: false, text: aktion.textBeiFlag || "Hier ist nichts mehr." };
      if (aktion.item) itemGeben(aktion.item, 1);
      if (aktion.flag) setzeFlag(aktion.flag);
      var def = aktion.item ? GEGENSTAENDE[aktion.item] : null;
      var msg = def ? "Gefunden: " + def.name + ". " + def.beschreibung : "Du findest nichts Besonderes.";
      if (aktion.einmal) setzeFlag(aktion.einmal);
      toast(def ? def.name + " gefunden." : "Nichts gefunden.", def ? "gut" : "");
      bruecke.speichern();
      itemHinweis(msg);
      return { ok: true, text: msg };
    }
    if (typ === "einnahme") {
      if (aktion.flag && flag(aktion.flag)) return { ok: true, text: "Schon erledigt." };
      var betrag = Math.max(0, zahl(aktion.betrag, 0));
      if (bruecke.einnahme) bruecke.einnahme(betrag);
      if (aktion.flag) setzeFlag(aktion.flag);
      bruecke.speichern();
      var em = "+" + geldText(betrag) + " erhalten.";
      toast(em, "gut");
      return { ok: true, text: em };
    }
    if (typ === "kaufGebaeude") {
      if (bruecke.kaufGebaeude) {
        var kr2 = bruecke.kaufGebaeude(aktion.ziel || "");
        if (kr2 && kr2.ok) {
          if (aktion.einmal) setzeFlag(aktion.einmal);
          toast(kr2.name + " gekauft · −" + geldText(kr2.preis) + " · " + kr2.maxRaeume + " Räume Platz.", "gold");
          return { ok: true, text: kr2.name + " gekauft." };
        }
        var km = "Das klappt gerade nicht.";
        if (kr2 && kr2.grund === "geld") km = "Zu wenig Geld: Es fehlen " + geldText(Math.max(0, (kr2.preis || 0) - s.geld)) + ".";
        else if (kr2 && kr2.grund === "bedingung") km = "Es fehlt: " + (kr2.fehlt || []).join(" · ");
        toast(km, "");
        return { ok: false, text: km };
      }
      return { ok: false, text: "Das geht gerade nicht." };
    }
    if (typ === "auftrag") {
      var au = bruecke.auftragAnnehmen ? bruecke.auftragAnnehmen() : { ok: false, grund: "keiner" };
      if (au && au.ok) return { ok: true, text: "Auftrag angenommen: „" + au.auftrag.titel + "“." };
      return { ok: false, text: "Gerade liegt kein passender Auftrag auf dem Tisch." };
    }
    return { ok: false, text: "Das geht gerade nicht." };
  }

  function kaufen(itemId) {
    if (itemId === "kondome") {
      var kd = bruecke.kondomeKaufen ? bruecke.kondomeKaufen() : { ok: false };
      if (kd && kd.ok) {
        bruecke.speichern();
        return { ok: true, text: "Viererpack Kondome gekauft · −" + geldText(5) + "." };
      }
      return { ok: false, text: "Zu wenig Geld: Ein Viererpack kostet 5 €." };
    }
    var def = GEGENSTAENDE[itemId];
    if (!def || !def.kauf) return { ok: false, text: "Das gibt es hier nicht." };
    var s = sJetzt();
    if (s.geld + 1e-9 < def.kauf) return { ok: false, text: "Zu wenig Geld: " + def.name + " kostet " + geldText(def.kauf) + "." };
    var r = bruecke.bezahlen ? bruecke.bezahlen(def.kauf) : { ok: false };
    if (!r.ok) return { ok: false, text: "Zu wenig Geld: " + def.name + " kostet " + geldText(def.kauf) + "." };
    itemGeben(itemId, 1);
    bruecke.speichern();
    toast(def.name + " gekauft · −" + geldText(def.kauf), "gut");
    return { ok: true, text: def.name + " gekauft · −" + geldText(def.kauf) + "." };
  }

  function verkaufen(itemId) {
    var def = GEGENSTAENDE[itemId];
    if (!def || !def.verkauf || itemAnzahl(itemId) < 1) return;
    itemNehmen(itemId, 1);
    bruecke.einnahme(def.verkauf);
    bruecke.speichern();
    invHinweis = def.name + " verkauft · +" + geldText(def.verkauf) + ".";
    toast(invHinweis, "gut");
    render();
  }

  function kombiniere(a, b) {
    if (!a || !b || a === b) { invHinweis = "Wähle zwei verschiedene Gegenstände."; render(); return; }
    for (var i = 0; i < KOMBINATIONEN.length; i++) {
      var k = KOMBINATIONEN[i];
      if ((k.a === a && k.b === b) || (k.a === b && k.b === a)) {
        if (!hatItem(k.a) || !hatItem(k.b)) { invHinweis = "Dafür fehlt ein Teil."; render(); return; }
        itemNehmen(k.a, 1);
        itemNehmen(k.b, 1);
        itemGeben(k.ergebnis, 1);
        setzeFlag("kombiniert_" + k.ergebnis);
        bruecke.speichern();
        invHinweis = k.text + " → " + GEGENSTAENDE[k.ergebnis].name + ".";
        toast(GEGENSTAENDE[k.ergebnis].name + " hergestellt.", "gold");
        invWahl = k.ergebnis;
        kombiA = "";
        render();
        return;
      }
    }
    invHinweis = "Das passt nicht zusammen.";
    kombiA = "";
    render();
  }

  function itemHinweis(text) { invHinweis = text; }

  function gehe(zielId) {
    if (!SZENEN[zielId]) return { ok: false, text: "Unbekannter Ort." };
    var w = welt();
    if (zielId === "toilette") w._toiletteRueck = w.szene === "toilette" ? "bahnhof" : w.szene;
    w.szene = zielId;
    w.besucht[zielId] = true;
    /* Neue Besucher je Szenenbesuch; die Auswahl bleibt bis zum nächsten
       Wechsel im Spielstand erhalten (keine Doppelten durch Neuladen). */
    if (BESUCHER_PLAETZE[zielId]) besucherNeu(zielId);
    dialog = null;
    panel = null;
    invOffen = false;
    invWahl = "";
    kombiA = "";
    invHinweis = "";
    if (bruecke.speichern) bruecke.speichern();
    render();
    if (typeof window !== "undefined" && window.scrollTo) window.scrollTo(0, 0);
    return { ok: true, szene: zielId };
  }

  function toast(text, art) { if (bruecke && bruecke.toast) bruecke.toast(text, art); }
  function kopfAktualisieren() { if (bruecke && bruecke.kopf) bruecke.kopf(); }

  /* --------------------------------------------------------------- Rendern */
  function aktuellerOrt() {
    var w = welt();
    return SZENEN[w.szene] ? w.szene : "rotlichtviertel";
  }

  function hotspotHtml(h, s) {
    var name = wert(h.name, s) || "";
    var desc = wert(h.beschreibung, s) || "";
    var art = h.art || "ort";
    return '<button type="button" class="welt-hotspot art-' + esc(art) + (h.labelUnten ? ' label-unten' : '') + (h.labelDarunter ? ' label-darunter' : '') + '" data-hotspot="' + esc(h.id) +
      '" style="left:' + h.x + '%;top:' + h.y + '%;width:' + h.w + '%;height:' + h.h + '%" aria-label="' +
      esc(name + ": " + desc) + '">' +
      (h.kurz ? '<span class="wh-label lang">' + esc(name) + '</span><span class="wh-label kurz">' + esc(h.kurz) + '</span>' : '<span class="wh-label">' + esc(name) + '</span>') +
      '<span class="welt-debugkoord">' + esc(h.id) + ' · ' + h.x + ',' + h.y + ' · ' + h.w + '×' + h.h + '</span></button>';
  }

  /* Keine Ersatzfiguren mehr: nur vorhandene Ganzkörperbilder der Karteikarte. */
  function figurHtml(id, f) {
    var bild = f && f.portrait ? ganzkoerperBild(f.portrait) : "";
    if (!bild) return "";
    var anzeige = f.name + (f.zusatz ? " · " + f.zusatz : "");
    return '<button type="button" class="welt-figur figur-karte" data-figur="' + esc(id) + '" data-karte="' + esc(f.karte || "") + '" style="left:' + f.x + '%;top:' + f.y +
      '%;width:' + f.w + '%;height:' + f.h + '%;--fig-farbe:#ff7fae" aria-label="' + esc(anzeige) + '">' +
      '<span class="wf-bild wf-ganz" aria-hidden="true"><img src="' + esc(bild) + '" alt="" draggable="false"></span>' +
      '<span class="wf-name">' + esc(anzeige) + '</span></button>';
  }

  /* Eigene Mitarbeiterinnen auf dem Straßenstrich: jede Frau aus der
     bestehenden Personalverwaltung, die auf der Straße arbeitet, steht an
     ihrem festen Platz. Bild und Daten kommen aus dem Personalbestand. */
  function mitarbeiterinnenHtml(sz, s) {
    if (!sz.figurenErlaubt || !sz.mitarbeiterinnen || !bruecke || !bruecke.strassenMitarbeiterinnen) return "";
    var liste = bruecke.strassenMitarbeiterinnen();
    var plaetze = sz.mitarbeiterinnen.plaetze || [];
    if (!liste || !liste.length || !plaetze.length) return "";
    var teile = [];
    for (var i = 0; i < liste.length; i++) {
      var m = liste[i], bild = ganzkoerperBild(m.portrait);
      if (!bild) continue;
      var p = plaetze[zahl(m.platz, i)] || plaetze[i % plaetze.length];
      if (!p) continue;
      teile.push('<button type="button" class="welt-figur figur-mitarbeiterin" data-mitarbeiterin="' + esc(m.id) +
        '" data-figur="' + esc(m.id) + '" style="left:' + p.x + '%;top:' + p.y + '%;width:' + p.w + '%;height:' + p.h + '%;--fig-farbe:#ff7fae" aria-label="' +
        esc(m.name + " · " + m.rolle + " arbeitet auf dem Straßenstrich") + '">' +
        '<span class="wf-bild wf-ganz" aria-hidden="true"><img src="' + esc(bild) + '" alt="" draggable="false"></span>' +
        '<span class="wf-name">' + esc(m.name) + '</span></button>');
    }
    return teile.join("");
  }

  /* Auf freien Straßenflächen stehen anwerbbare Frauen als anklickbare
     Ganzkörperfiguren. Nur Bilder mit vollständigem Körper inklusive Füßen. */
  function anwerbeFigurenHtml(sz) {
    if (!sz.figurenErlaubt || !sz.anwerbePlaetze || !bruecke || !bruecke.anwerbePool) return "";
    var pool = bruecke.anwerbePool() || [], plaetze = sz.anwerbePlaetze, teile = [], n = 0;
    for (var i = 0; i < pool.length && n < plaetze.length; i++) {
      var d = pool[i], bild = ganzkoerperBild(d.portrait);
      if (!bild) continue;
      var p = plaetze[n++];
      teile.push('<button type="button" class="welt-figur figur-anwerben" data-anwerben-figur="' + esc(d.id) +
        '" style="left:' + p.x + '%;top:' + p.y + '%;width:' + p.w + '%;height:' + p.h + '%;--fig-farbe:#ff7fae" aria-label="' +
        esc(d.name + " · " + d.rolle + " kennenlernen und anwerben") + '">' +
        '<span class="wf-bild wf-ganz" aria-hidden="true"><img src="' + esc(bild) + '" alt="" draggable="false"></span>' +
        '<span class="wf-name">' + esc(d.name) + '</span></button>');
    }
    return teile.join("");
  }

  function oeffneMitarbeiterin(id) {
    var liste = bruecke && bruecke.strassenMitarbeiterinnen ? bruecke.strassenMitarbeiterinnen() : [];
    var m = null;
    for (var i = 0; i < liste.length; i++) if (liste[i].id === id) { m = liste[i]; break; }
    if (!m) return;
    dialog = null;
    panel = {
      art: "mitarbeiterin",
      titel: m.name + " · " + m.rolle,
      text: m.text + " Sie steht hier auf Straße 4 am Straßenstrich" + (m.wartet ? " und wartet auf ein freies Bett." : ".") +
        " Zugeteilt wird sie über die bestehende Personalverwaltung: „In Zimmer holen“ nimmt sie von der Straße, „Auf die Straße“ schickt sie hierher zurück.",
      aktionen: [
        { text: "Personal verwalten", typ: "verwaltung", ziel: "personal" }
      ]
    };
    invHinweis = "";
    render();
  }

  function ambienteHtml(sz) {
    var teile = [];
    if (sz.ambiente) {
      for (var i = 0; i < sz.ambiente.length; i++) {
        if (sz.ambiente[i] === "ratte") teile.push('<span class="welt-ratte" aria-hidden="true"></span>');
      }
    }
    if (sz.id === "cafe") {
      teile.push('<span class="welt-fliege" style="left:18%;top:42%"></span>');
      teile.push('<span class="welt-fliege" style="left:78%;top:34%"></span>');
      teile.push('<span class="welt-fliege" style="left:48%;top:66%"></span>');
    }
    if (sz.wandtext) {
      for (var j = 0; j < sz.wandtext.length; j++) {
        var wt = sz.wandtext[j];
        teile.push('<span class="welt-wandtext" style="left:' + wt.x + '%;top:' + wt.y + '%;transform:rotate(' + (wt.rot || 0) + 'deg)">' + esc(wt.text) + '</span>');
      }
    }
    return teile.join("");
  }

  function wegeHtml(sz) {
    var wege = sz.wege || [];
    var teile = [];
    for (var i = 0; i < wege.length; i++) {
      var wg = wege[i];
      if (!wg) continue;
      if (wg.ziel && SZENEN[wg.ziel]) {
        teile.push('<button type="button" class="welt-weg" data-welt-gehe="' + esc(wg.ziel) + '">' + esc(wg.text || SZENEN[wg.ziel].name) + '</button>');
      } else if (wg.hotspot && hotspotFinden(sz.id, wg.hotspot)) {
        teile.push('<button type="button" class="welt-weg" data-hotspot="' + esc(wg.hotspot) + '">' + esc(wg.text || wg.hotspot) + '</button>');
      } else if (wg.verwaltung) {
        teile.push('<button type="button" class="welt-weg" data-welt-verwaltung="' + esc(wg.verwaltung) + '">' + esc(wg.text || "Verwalten") + '</button>');
      } else if (wg.studio) {
        teile.push('<button type="button" class="welt-weg" data-welt-studio="' + esc(wg.studio) + '">' + esc(wg.text || "Studioauftrag") + '</button>');
      } else if (wg.menue) {
        teile.push('<button type="button" class="welt-weg" data-welt-menue="' + esc(wg.menue) + '">' + esc(wg.text || "Aktionsmenü") + '</button>');
      } else if (wg.anwerben) {
        teile.push('<button type="button" class="welt-weg" data-welt-anwerben="' + esc(wg.anwerben) + '">' + esc(wg.text || "Frau ansprechen") + '</button>');
      }
    }
    if (!teile.length) return "";
    return '<nav class="welt-wege" aria-label="Wege und Orte"><span class="welt-wege-titel">Orte</span>' + teile.join("") + '</nav>';
  }

  function pfeileHtml(sz) {
    var s = sJetzt();
    var nb = sz.nachbarn || {};
    var links = wert(nb.links, s);
    var rechts = wert(nb.rechts, s);
    var out = "";
    if (links && SZENEN[links]) {
      out += '<button type="button" class="welt-pfeil links" data-welt-gehe="' + esc(links) + '" aria-label="Zurück nach ' +
        esc(SZENEN[links].name) + '" title="' + esc(SZENEN[links].name) + '"><b>‹</b><small>' +
        esc((sz.pfeile && sz.pfeile.links) || SZENEN[links].name) + '</small></button>';
    }
    if (rechts && SZENEN[rechts]) {
      out += '<button type="button" class="welt-pfeil rechts" data-welt-gehe="' + esc(rechts) + '" aria-label="Weiter nach ' +
        esc(SZENEN[rechts].name) + '" title="' + esc(SZENEN[rechts].name) + '"><b>›</b><small>' +
        esc((sz.pfeile && sz.pfeile.rechts) || SZENEN[rechts].name) + '</small></button>';
    }
    return out;
  }

  function statusDaten() {
    if (bruecke && bruecke.status) return bruecke.status();
    var s = sJetzt();
    return {
      gebaeude: bruecke.gebaeudeName ? bruecke.gebaeudeName() : "Straße",
      zimmer: Math.max(0, Math.round(zahl(s.zimmer, 0))),
      betten: 0, belegt: 0, personal: 0, ruf: 50
    };
  }
  function statusHtml() {
    var st = statusDaten();
    return '<span><b>Gebäude</b> ' + esc(st.gebaeude) + '</span>' +
      '<span><b>Zimmer</b> ' + st.zimmer + '</span>' +
      '<span><b>Betten</b> ' + st.betten + ' · belegt ' + st.belegt + '</span>' +
      '<span><b>Personal</b> ' + st.personal + '</span>' +
      '<span><b>Ruf</b> ' + st.ruf + '</span>';
  }

  function inventarInhalt() {
    var s = sJetzt();
    var eintraege = [];
    if (itemAnzahl("kondome") > 0) eintraege.push({ id: "kondome", def: GEGENSTAENDE.kondome, n: itemAnzahl("kondome") });
    var inv = welt().inventar || {};
    for (var id in inv) {
      var n = Math.floor(zahl(inv[id], 0));
      if (n > 0 && GEGENSTAENDE[id]) eintraege.push({ id: id, def: GEGENSTAENDE[id], n: n });
    }
    var teile = ['<div class="welt-inventar" id="weltInventar">'];
    teile.push('<div class="wi-kopf"><b>Inventar' + (kombiA ? ' · Kombinieren: wähle ein zweites Teil' : '') +
      '</b><button type="button" class="wd-zu" data-welt-panel-zu="1">‹ Zurück</button></div>');
    if (!eintraege.length) {
      teile.push('<p class="wi-leer">Noch leer. Im Kiosk, im Sexshop oder in der Lagerhalle kannst du etwas finden oder kaufen.</p>');
    } else {
      teile.push('<div class="wi-liste">');
      for (var i = 0; i < eintraege.length; i++) {
        var en = eintraege[i];
        teile.push('<button type="button" class="wi-item' + (invWahl === en.id || kombiA === en.id ? ' gewaehlt' : '') +
          '" data-welt-item="' + esc(en.id) + '"><span class="wi-symbol" aria-hidden="true">' + en.def.symbol +
          '</span>' + esc(en.def.name) + ' <b>' + en.n + '</b></button>');
      }
      teile.push('</div>');
    }
    if (invHinweis) teile.push('<p class="wi-hinweis">' + esc(invHinweis) + '</p>');
    if (invWahl && GEGENSTAENDE[invWahl]) {
      var d = GEGENSTAENDE[invWahl];
      var anzahl = itemAnzahl(invWahl);
      teile.push('<div class="wi-detail"><h3>' + d.symbol + ' ' + esc(d.name) + ' <small>(' + anzahl + ')</small></h3>' +
        '<p>' + esc(d.beschreibung) + '</p><div class="wi-aktionen">');
      if (invWahl === "kondome") {
        teile.push('<span class="welt-hinweis">Nachschub gibt es im Sexshop am Rotlichtviertel (Viererpack 5 €).</span>');
      } else {
        if (anzahl > 0) teile.push('<button type="button" class="welt-knopf" data-welt-kombi="' + esc(invWahl) + '">' +
          (kombiA === invWahl ? 'Kombinieren abbrechen' : 'Kombinieren') + '</button>');
        if (d.verkauf && anzahl > 0) teile.push('<button type="button" class="welt-knopf" data-welt-verkauf="' + esc(invWahl) + '">Verkaufen · +' + geldText(d.verkauf) + '</button>');
        teile.push('<button type="button" class="welt-knopf" data-welt-item-zu="1">‹ Zurück</button>');
      }
      teile.push('</div></div>');
    }
    teile.push('</div>');
    return teile.join("");
  }

  /* ------------------------------------------- Studio und Bahnhofsklo */
  function fmtDauer(sek) {
    if (bruecke && bruecke.formatDauer) return bruecke.formatDauer(Math.max(0, zahl(sek, 0)));
    var s = Math.max(0, Math.round(zahl(sek, 0)));
    if (s < 60) return s + " s";
    var m = Math.floor(s / 60), r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r + " min";
  }

  function setzeFotostudioAuswahl() {
    dialog = null;
    panel = {
      art: "fotostudio-auswahl",
      titel: "Fotostudio · ROSA Pictures",
      text: "Rote Wand, weiches Licht, Kamera bereit. Was soll es sein?",
      hinweis: ""
    };
    invHinweis = "";
  }
  function oeffneFotostudioAuswahl() { setzeFotostudioAuswahl(); render(); }

  function oeffneStudio(job) {
    dialog = null;
    panel = { art: "studio", job: job === "filmstudio" ? "filmstudio" : "fotoshooting", hinweis: "" };
    invHinweis = "";
    render();
  }

  function auswahlHtml() {
    var info = bruecke && bruecke.studioInfo ? bruecke.studioInfo() : null;
    var foto = info && info.defs ? info.defs.fotoshooting : null;
    var film = info && info.defs ? info.defs.filmstudio : null;
    var teile = [];
    teile.push('<div class="wd-kopf"><span class="wd-name">' + esc(panel.titel || "Fotostudio") + '</span>' +
      '<button type="button" class="wd-zu" data-welt-zu="1">‹ Zurück</button></div>');
    teile.push('<p class="wd-text">' + esc(panel.text || "") + '</p>');
    teile.push('<div class="wd-optionen">');
    teile.push('<button type="button" class="wd-opt haupt" data-welt-studio="fotoshooting"><b>Fotoshooting</b><small>' +
      (foto ? "Mitarbeiterin einsetzen · " + esc(fmtDauer(foto.dauer)) + " · +" + esc(geldText(foto.ertrag)) + " nach Abschluss" : "Mitarbeiterin einsetzen") +
      '</small></button>');
    teile.push('<button type="button" class="wd-opt" data-welt-gehe="filmstudio"><b>Zum Filmstudio</b><small>' +
      (film ? "Eigener Auftrag · " + esc(fmtDauer(film.dauer)) + " · +" + esc(geldText(film.ertrag)) + " nach Abschluss" : "Zum Filmstudio") +
      '</small></button>');
    teile.push('</div>');
    return teile.join("");
  }

  function studioHtml() {
    var info = bruecke && bruecke.studioInfo ? bruecke.studioInfo() : null;
    if (!info) return "";
    var job = panel.job === "filmstudio" ? "filmstudio" : "fotoshooting";
    var def = info.defs ? info.defs[job] : null;
    if (!def) return "";
    var teile = [];
    teile.push('<div class="wd-kopf"><span class="wd-name">' + esc(def.name) + ' · ' + esc(def.ort) + '</span>' +
      '<button type="button" class="wd-zu" data-welt-zu="1">‹ Zurück</button></div>');
    teile.push('<p class="wd-text">' + esc(def.text) + ' Dauer: <b>' + esc(fmtDauer(def.dauer)) + '</b> (' + def.stunden +
      ' Spielstunden). Einnahme nach Abschluss: <b>+' + esc(geldText(def.ertrag)) +
      '</b>. Während des Auftrags ist die Mitarbeiterin beschäftigt und kann nicht gleichzeitig etwas anderes machen.</p>');
    if (panel.hinweis) teile.push('<p class="wd-hinweis" role="status">' + esc(panel.hinweis) + '</p>');
    teile.push('<div class="vm-hinweis">Mitarbeiterinnen: ' + info.frauen.length + ' · Laufende Studioaufträge: ' + info.auftraege.length + '</div>');
    if (!info.frauen.length) {
      teile.push('<p class="wd-text">Noch keine Mitarbeiterin eingestellt. Stelle im Personalraum (Menü „Orte“) eine Mitarbeiterin ein.</p>');
      teile.push('<div class="wd-optionen"><button type="button" class="wd-opt haupt" data-welt-verwaltung="personal">Personal verwalten</button></div>');
    } else {
      teile.push('<div class="vm-liste">');
      for (var i = 0; i < info.frauen.length; i++) {
        var f = info.frauen[i];
        var frei = !f.beschaeftigt;
        teile.push('<article class="vm-karte' + (frei ? "" : " gesperrt") + '" data-studio-frau="' + esc(f.id) + '">' +
          '<div class="vm-kopf"><b class="vm-titel">' + esc(f.name) + ' <small>LV ' + f.level + '</small></b>' +
          '<span class="vm-tag">' + esc(f.rolle) + '</span></div>' +
          '<p class="vm-text">' + esc(f.imHaus ? "Im Haus" : "Auf der Straße") + '</p>' +
          '<div class="vm-fuss"><span class="vm-status' + (frei ? "" : " wartet") + '" data-studio-status="' + esc(f.id) + '">' +
          (frei ? "Bereit" : esc(f.beschaeftigung || "Beschäftigt") + (f.rest > 0 ? " · noch " + esc(fmtDauer(f.rest)) : "")) + '</span>' +
          '<button type="button" class="wd-opt haupt vm-btn studio-btn" data-welt-studio-start="' + esc(f.id) + '|' + esc(job) + '"' +
          (frei ? "" : " disabled") + '>' + (frei ? esc(def.name) + ' starten · +' + esc(geldText(def.ertrag)) : "Beschäftigt") + '</button></div></article>');
      }
      teile.push('</div>');
    }
    if (info.auftraege.length) {
      teile.push('<div class="vm-gruppe"><h3>Laufende Studioaufträge</h3><div class="vm-liste">');
      for (var a = 0; a < info.auftraege.length; a++) {
        var au = info.auftraege[a];
        var rest = Math.max(0, Math.ceil((zahl(au.ende, 0) - info.jetzt) / 1000));
        teile.push('<article class="vm-karte"><div class="vm-kopf"><b class="vm-titel">' + esc(au.name) + ' · ' + esc(au.castName) + '</b>' +
          '<span class="vm-tag">' + esc(au.ort) + '</span></div>' +
          '<div class="vm-zahlen"><span>Einnahme <b>+' + esc(geldText(au.ertrag)) + '</b></span></div>' +
          '<div class="vm-fuss"><span class="vm-status wartet">noch <b data-studio-rest="' + esc(au.id) + '">' + esc(fmtDauer(rest)) + '</b> · ' + esc(au.castName) + ' ist beschäftigt</span></div></article>');
      }
      teile.push('</div></div>');
    }
    teile.push('<div class="wd-optionen">' +
      '<button type="button" class="wd-opt" data-welt-gehe="fotostudio">Zum Fotostudio</button>' +
      '<button type="button" class="wd-opt" data-welt-gehe="filmstudio">Zum Filmstudio</button>' +
      '</div>');
    return teile.join("");
  }

  function setzeToiletteMenue() {
    dialog = null;
    panel = { art: "toilette", hinweis: "" };
    invHinweis = "";
  }
  function oeffneToiletteMenue() { setzeToiletteMenue(); render(); }

  function toiletteMenuHtml() {
    var lage = bruecke && bruecke.strassenAktionLage ? bruecke.strassenAktionLage() : null;
    var teile = [];
    teile.push('<div class="wd-kopf"><span class="wd-name">Bahnhofsklo · Aktionsmenü</span>' +
      '<button type="button" class="wd-zu" data-welt-zu="1">‹ Zurück</button></div>');
    teile.push('<p class="wd-text">Zwischen Waschbecken und Klokabinen lässt sich hier direkt Geld verdienen. ' +
      'Es gelten dieselben Spielzeiten und Einnahmen wie auf der Straße. Deine Mitarbeiterinnen arbeiten weiter an ihren eigenen Plätzen.</p>');
    if (panel.hinweis) teile.push('<p class="wd-hinweis" role="status">' + esc(panel.hinweis) + '</p>');
    if (lage) {
      teile.push('<div class="vm-hinweis">Kondome: <b>' + lage.kondome + '</b> · Handjob: <b>' +
        (lage.hand.rest <= 0 ? "bereit" : "noch " + fmtDauer(lage.hand.rest)) + '</b> · Zusatzgeschäft: <b>' +
        (lage.kondome < 1 ? "ohne Kondom gesperrt" : (lage.extra.rest <= 0 ? "bereit" : "noch " + fmtDauer(lage.extra.rest))) + '</b></div>');
      var handText = arbeitStatusText(lage, "hand");
      var extraText = arbeitStatusText(lage, "extra");
      teile.push('<div class="wd-optionen">');
      teile.push('<button type="button" class="wd-opt haupt" data-welt-arbeit="hand"' + (lage.hand.rest > 0 ? " disabled" : "") +
        '><b>Handjob anbieten</b><small data-welt-arbeit-info="hand">' + esc(handText) + '</small></button>');
      teile.push('<button type="button" class="wd-opt' + (lage.kondome < 1 ? "" : " kauf") + '" data-welt-arbeit="extra"' +
        (lage.kondome < 1 || lage.extra.rest > 0 ? " disabled" : "") +
        '><b>Zusatzgeschäft anbieten (braucht Kondom)</b><small data-welt-arbeit-info="extra">' + esc(extraText) + '</small></button>');
      teile.push('</div>');
    }
    teile.push('<div class="wd-optionen">' +
      '<button type="button" class="wd-opt" data-welt-gehe="bahnhof">Zum Bahnhof</button>' +
      '<button type="button" class="wd-opt" data-welt-verwaltung="personal">Personal verwalten</button></div>');
    return teile.join("");
  }

  /* ------------------------------------------- Anwerbung (Café & Rotlichtviertel) */
  function oeffneAnwerbung(ort, wahl) {
    dialog = null;
    panel = { art: "anwerbung", ort: ort === "party" ? "party" : "cafe", wahl: wahl || "", aktuell: wahl || "", ausser: "", hinweis: "" };
    invOffen = false; invWahl = ""; kombiA = ""; invHinweis = "";
    render();
  }

  function anwerbungHtml() {
    var ort = panel.ort === "party" ? "party" : "cafe";
    var info = bruecke && bruecke.anwerbeInfo ? bruecke.anwerbeInfo(ort, panel.aktuell || "", panel.ausser || "") : null;
    if (!info) return "";
    /* Die Begegnung im Rotlichtviertel bleibt stehen, bis man weitergeht
       oder anwirbt – sonst würde jeder Neuaufbau eine andere Frau zeigen. */
    if (ort === "party" && info.kandidaten.length) panel.aktuell = info.kandidaten[0].id;
    var teile = [];
    teile.push('<div class="wd-kopf"><span class="wd-name">' + esc(ort === "cafe" ? "Frau ansprechen · Café Lila" : "Frau ansprechen · Rotlichtviertel") + '</span>' +
      '<button type="button" class="wd-zu" data-welt-zu="1">‹ Zurück</button></div>');
    teile.push('<p class="wd-text">' + (ort === "cafe"
      ? "Ruby winkt dich an ihren Tisch und stellt dir Frauen vor, die einen Job suchen. Porträt, Eigenschaften und Anwerbungskosten stehen direkt dabei. Ein freies Zimmer ist nicht nötig – ohne Bett arbeitet sie zuerst auf der Straße."
      : "Du sprichst eine Frau auf der Straße an. Je nach Begegnung stellt sie sich vor und fragt, ob sie bei dir einsteigen kann. Ein freies Zimmer ist nicht nötig – ohne Bett arbeitet sie zuerst auf der Straße.") + '</p>');
    if (panel.hinweis) teile.push('<p class="wd-hinweis" role="status">' + esc(panel.hinweis) + '</p>');
    teile.push('<div class="vm-hinweis">Bargeld: <b data-anwerbe-geld="1">' + esc(geldText(info.geld)) + '</b> · Verfügbare Frauen: <b>' + info.verfuegbar + '</b></div>');
    if (!info.kandidaten.length) {
      teile.push('<p class="wd-text">' + (info.verfuegbar ? "Hier ist gerade niemand Neues." : "Alle Frauen sind bereits bei dir im Team. Der Personalmarkt zeigt, wer sonst noch da ist.") + '</p>');
    } else {
      teile.push('<div class="vm-liste anw-liste">');
      for (var i = 0; i < info.kandidaten.length; i++) {
        var k = info.kandidaten[i];
        var gewaehlt = panel.wahl === k.id;
        teile.push('<article class="vm-karte anw-karte' + (gewaehlt ? " gewaehlt" : "") + '" data-anwerbe-karte="' + esc(k.id) + '">' +
          '<div class="anw-kopf">' +
            '<span class="anw-foto" aria-hidden="true"><img src="' + esc(k.portrait) + '" alt="" loading="lazy" decoding="async"></span>' +
            '<div class="anw-ident"><b class="vm-titel">' + esc(k.name) + '</b>' +
              '<div class="anw-rolle">' + esc(k.rolle) + ' · LV ' + k.level + '</div>' +
              '<span class="vm-tag anw-preis">' + esc(geldText(k.preis)) + '</span></div>' +
          '</div>' +
          '<p class="vm-text">' + esc(k.text) + '</p>' +
          (k.eigName ? '<div class="anw-eig"><b>' + esc(k.eigName) + '</b><span>' + esc(k.eigText) + '</span></div>'
            : (k.artName ? '<div class="anw-eig"><b>Spezialität</b><span>' + esc(k.artName) + '</span></div>' : '')) +
          (gewaehlt ? '<div class="anw-detail">' +
            (k.zitat ? '<p class="anw-zitat">„' + esc(k.zitat) + '“</p>' : '') +
            (k.eigNachteil ? '<p class="anw-macke"><b>Macke:</b> ' + esc(k.eigNachteil) + '</p>' : '') +
            '<div class="vm-zahlen"><span>Zimmer <b>' + esc(geldText(k.stunde)) + '/h</b></span><span>Straße <b>' + esc(geldText(k.strasse)) + '/h</b></span>' +
            '<span>Gage <b>−' + esc(geldText(k.gage)) + '/h</b></span><span>Filmtalent <b>' + k.film + '</b></span></div></div>' : '') +
          '<div class="anw-aktionen">' +
            (gewaehlt ? '' : '<button type="button" class="wd-opt anw-btn" data-anwerbe-wahl="' + esc(k.id) + '">Kennenlernen</button>') +
            '<button type="button" class="wd-opt haupt anw-btn" data-anwerbe-hire="' + esc(k.id) + '">Anwerben · ' + esc(geldText(k.preis)) + '</button>' +
          '</div>' +
          (!k.bezahlbar ? '<div class="anw-fehlt">Es fehlen noch ' + esc(geldText(k.preis - info.geld)) + '.</div>' : '') +
          '</article>');
      }
      teile.push('</div>');
    }
    if (ort === "party" && info.verfuegbar) {
      teile.push('<div class="wd-optionen"><button type="button" class="wd-opt" data-anwerbe-neu="1">Andere Frau ansprechen</button></div>');
    }
    teile.push('<div class="wd-optionen"><button type="button" class="wd-opt" data-welt-verwaltung="personal">Personal verwalten</button></div>');
    return teile.join("");
  }

  function arbeitStatusText(lage, art) {
    var teil = art === "extra" ? lage.extra : lage.hand;
    if (art === "extra" && lage.kondome < 1) return "Kondom fehlt – erst im Sexshop nachkaufen";
    if (teil.rest > 0) return "Bereit in " + fmtDauer(teil.rest);
    return "Sofort · +" + geldText(teil.betrag) + " · danach " + fmtDauer(teil.cd) + " Pause";
  }
  function arbeitGesperrt(lage, art) {
    var teil = art === "extra" ? lage.extra : lage.hand;
    if (art === "extra" && lage.kondome < 1) return true;
    return teil.rest > 0;
  }

  function panelSignatur() {
    if (!panel) return "";
    if (panel.art === "studio" && bruecke && bruecke.studioInfo) {
      var info = bruecke.studioInfo();
      var q = [panel.job || ""], i;
      for (i = 0; i < info.frauen.length; i++) q.push(info.frauen[i].id + (info.frauen[i].beschaeftigt ? "1" : "0"));
      for (i = 0; i < info.auftraege.length; i++) q.push(info.auftraege[i].id + ":" + info.auftraege[i].ende);
      return "studio|" + q.join(",");
    }
    if (panel.art === "toilette" && bruecke && bruecke.strassenAktionLage) {
      var l = bruecke.strassenAktionLage();
      return "klo|" + (l.hand.rest > 0 ? 1 : 0) + "|" + (l.extra.rest > 0 ? 1 : 0) + "|" + l.kondome;
    }
    return "";
  }

  function aktualisiereStudioUndKlo() {
    if (!host) return;
    var offen = panel && (panel.art === "studio" || panel.art === "toilette");
    var restKnoten = host.querySelectorAll("[data-studio-rest]");
    var infoKnoten = host.querySelectorAll("[data-welt-arbeit-info]");
    if (!offen && !restKnoten.length && !infoKnoten.length) return;
    if (restKnoten.length && bruecke && bruecke.studioInfo) {
      var info = bruecke.studioInfo();
      for (var i = 0; i < restKnoten.length; i++) {
        var aid = restKnoten[i].getAttribute("data-studio-rest"), ende = 0;
        for (var a = 0; a < info.auftraege.length; a++) if (info.auftraege[a].id === aid) { ende = zahl(info.auftraege[a].ende, 0); break; }
        var txt = fmtDauer(Math.max(0, Math.ceil((ende - info.jetzt) / 1000)));
        if (restKnoten[i].textContent !== txt) restKnoten[i].textContent = txt;
      }
    }
    if ((infoKnoten.length || (panel && panel.art === "toilette")) && bruecke && bruecke.strassenAktionLage) {
      var lage = bruecke.strassenAktionLage();
      for (var k = 0; k < infoKnoten.length; k++) {
        var art = infoKnoten[k].getAttribute("data-welt-arbeit-info");
        var text = arbeitStatusText(lage, art);
        if (infoKnoten[k].textContent !== text) infoKnoten[k].textContent = text;
        var arbeitBtn = infoKnoten[k].closest ? infoKnoten[k].closest("button") : null;
        if (arbeitBtn) {
          var aus = arbeitGesperrt(lage, art);
          if (arbeitBtn.disabled !== aus) arbeitBtn.disabled = aus;
          arbeitBtn.classList.toggle("gesperrt", aus);
        }
      }
    }
    if (offen) {
      var sig = panelSignatur();
      if (sig !== panelSig) { panelSig = sig; render(); }
    }
  }

  function oeffneAbend() {
    var r = bruecke && bruecke.abendRunde ? bruecke.abendRunde() : { ok: false, text: "Das geht gerade nicht." };
    if (r && r.ok === false) {
      panel = { art: "abend", hinweis: r.text || "Das geht gerade nicht." };
      invHinweis = "";
      render();
      return;
    }
    panel = { art: "abend", hinweis: "" };
    invHinweis = "";
    render();
  }

  function abendCharBtn(p, gi, art, deckung, macke) {
    var cls = art === "voll" ? " passt" : (art === "teil" ? " teil" : "");
    var zeichen = art === "voll" ? " ✓" : (art === "teil" ? " ½" : "");
    var klein = art === "teil" && deckung ? deckung : p.tagName;
    return '<button type="button" class="abend-chip' + cls + '"' + (p.eigAbend ? ' title="' + esc(p.eigAbend) + '"' : '') + ' data-abend-bedienen="' + gi + '|' + esc(p.id) + '">' +
      '<b>' + esc(p.name) + '</b><small>' + esc(klein) + zeichen + '</small>' +
      (macke ? '<em class="abend-macke">' + esc(macke) + '</em>' : '') + '</button>';
  }

  function abendPanelHtml() {
    var info = bruecke && bruecke.abendInfo ? bruecke.abendInfo() : null;
    if (!info) return "";
    var K = window.RLKern || {};
    var teile = [];
    teile.push('<div class="wd-kopf"><span class="wd-name">Gästeabend' +
      (info.runde ? ' · Runde ' + info.runde : '') + '</span>' +
      '<button type="button" class="wd-zu" data-welt-zu="1">‹ Zurück</button></div>');
    if (panel && panel.hinweis) teile.push('<p class="wd-hinweis">' + esc(panel.hinweis) + '</p>');
    if (!info.gaeste.length) {
      teile.push('<p class="wd-text">Heute wartet niemand. Baue ein Zimmer aus und stell Personal ein – dann kommen die Gäste.</p>');
      return teile.join("");
    }
    var summe = info.fertig ? 'Abend beendet' : info.offen + ' von ' + info.gaeste.length + ' Gästen warten';
    if (info.serie > 0) summe += ' · Stimmung ×' + String(Number(info.stimmung).toFixed(2)).replace('.', ',') + ' (' + info.serie + ' in Folge)';
    if (info.kultBonus > 0) summe += ' · Kultfilme +' + Math.round(info.kultBonus * 100) + ' %';
    teile.push('<p class="wd-text abend-summe"><b>' + esc(summe) + '</b>' +
      (info.perfekt ? ' · Perfekter Abend!' : '') + '</p>');
    for (var i = 0; i < info.gaeste.length; i++) {
      var g = info.gaeste[i];
      var gWunsch = g.tags && g.tags.length ? g.tags : [g.tag];
      teile.push('<article class="abend-gast' + (g.erledigt ? ' erledigt' : '') + ' q-' + esc(g.qualitaet) + '">');
      teile.push('<div class="abend-gast-kopf">');
      if (g.portrait) teile.push('<img class="abend-portrait" src="' + esc(g.portrait) + '" alt="" width="46" height="60" loading="lazy" decoding="async">');
      teile.push('<div class="abend-gast-info"><div class="abend-gast-name">' + esc(g.name) +
        ' <small>' + esc(g.rolle) + '</small><span class="abend-q q-' + esc(g.qualitaet) + '">' + esc(g.qualitaetName) + '</span>' +
        (g.gunst > 0 ? '<span class="abend-gunst" title="Gunst: +10 % je Stufe bei passender Bedienung, höchstens +30 %">★' + g.gunst + ' · +' + (g.gunst * 10) + ' %</span>' : '') + '</div>' +
        '<div class="abend-wunsch"><b>' + esc(g.tagNamen || g.tagName) + '</b>' + (gWunsch.length > 1 ? ' <em>(2 Wünsche)</em>' : '') + ' · ' + esc(g.raumName) + '</div>' +
        (g.produktName ? '<div class="abend-produkt' + (g.produktDa ? '' : ' fehlt') + '">Wunsch: ' + esc(g.produktName) +
          (g.produktArt === 'schwarz' ? ' (Schwarzmarkt)' : '') + (g.produktDa ? '' : ' – nicht vorrätig') + '</div>' : '') +
        '</div></div>');
      if (g.erledigt && g.ergebnis) {
        teile.push('<p class="abend-ergebnis' + (g.ergebnis.match ? ' gut' : (g.ergebnis.teil ? ' teil' : '')) + '">' + esc(g.ergebnis.text) + '</p>');
      } else {
        var passend = [], halb = [], andere = [], j;
        function deckung(p) {
          var n = 0, namen = [];
          for (var t = 0; t < gWunsch.length; t++) {
            if (p.tags.indexOf(gWunsch[t]) >= 0) { n++; namen.push(K.gastTagName ? K.gastTagName(gWunsch[t]) : gWunsch[t]); }
          }
          return { n: n, text: namen.join(" + ") };
        }
        for (j = 0; j < info.personal.length; j++) {
          var p = info.personal[j];
          if (!p.verfuegbar) continue;
          var dk = deckung(p);
          if (dk.n >= gWunsch.length) passend.push({ p: p, d: dk });
          else if (dk.n > 0) halb.push({ p: p, d: dk });
          else andere.push({ p: p, d: dk });
        }
        var hatFertig = false;
        for (j = 0; j < info.gaeste.length; j++) if (info.gaeste[j].erledigt) hatFertig = true;
        function mackeKurz(p, art) {
          if (p.eig === "workaholic") return "2 Gäste";
          if (p.eig === "ueberstunden") return hatFertig && art === "voll" ? "Überstunden +15 %" : "";
          if (p.eig === "kalt") return g.qualitaet === "vip" ? "VIP +20 %" : (g.qualitaet === "schlecht" ? "Laufkunde −15 %" : "");
          if (p.eig === "sparfuchs") return art === "voll" && !(g.produktName && g.produktDa) ? "ohne Produkt +10 %" : "";
          if (p.eig === "philosoph") return art === "voll" ? "+1 Stammpunkt" : "";
          if (p.eig === "talent") return art === "voll" ? "+16 %" : (art === "teil" ? "+9 %" : "");
          if (p.eig === "star") return art === "voll" ? "+13 %" : (art === "teil" ? "+9 %" : "");
          if (p.eig === "azubi") return art === "voll" ? "−16 %" : (art === "teil" ? "−12 %" : "");
          if (p.eig === "drama") return art === "voll" ? "+6 %" : (art === "kein" ? "−17 %" : "");
          if (p.eig === "pech") return "15 % Ausrutscher";
          return "";
        }
        function nachStunde(a, b) { return (b.p.stunde || 0) - (a.p.stunde || 0); }
        passend.sort(nachStunde); halb.sort(nachStunde); andere.sort(nachStunde);
        teile.push('<div class="abend-chars">');
        if (passend.length) {
          teile.push('<div class="abend-chars-label">Passt:</div><div class="abend-chips">');
          for (j = 0; j < passend.length; j++) teile.push(abendCharBtn(passend[j].p, i, "voll", passend[j].d.text, mackeKurz(passend[j].p, "voll")));
          teile.push('</div>');
        }
        if (halb.length) {
          var zeigenH = halb.slice(0, 5);
          teile.push('<div class="abend-chars-label">Halb passend (1 von 2 Wünschen):' + (halb.length > zeigenH.length ? ' +' + (halb.length - zeigenH.length) + ' weitere' : '') + '</div><div class="abend-chips">');
          for (j = 0; j < zeigenH.length; j++) teile.push(abendCharBtn(zeigenH[j].p, i, "teil", zeigenH[j].d.text, mackeKurz(zeigenH[j].p, "teil")));
          teile.push('</div>');
        }
        if (andere.length) {
          var zeigen = andere.slice(0, 4);
          teile.push('<div class="abend-chars-label">Zur Not:</div><div class="abend-chips">');
          for (j = 0; j < zeigen.length; j++) teile.push(abendCharBtn(zeigen[j].p, i, "kein", "", mackeKurz(zeigen[j].p, "kein")));
          teile.push('</div>');
        }
        if (!passend.length && !halb.length && !andere.length) teile.push('<p class="abend-leer">Niemand frei – alle im Dreh oder schon dran.</p>');
        teile.push('</div>');
        teile.push('<div class="wd-optionen"><button type="button" class="wd-opt abend-skip" data-abend-weg="' + i + '">Vorbeigehen lassen</button></div>');
      }
      teile.push('</article>');
    }
    if (info.fertig) {
      teile.push('<div class="wd-optionen"><button type="button" class="wd-opt haupt" data-abend-neu="1">' +
        (info.warte > 0 ? 'Nächste Runde in ' + info.warte + ' s' : 'Nächste Runde starten') + '</button></div>');
    } else {
      teile.push('<p class="abend-tipp">Pro Abend arbeitet jede Person einmal. Jede passende Bedienung in Folge bringt Stimmung (+12 %, bis +36 %). VIPs mit zwei Wünschen zahlen nur bei voller Passung den vollen Satz.</p>');
    }
    if (info.programm && info.programm.length) {
      var pr = [];
      for (var pi = 0; pi < info.programm.length; pi++) pr.push(info.programm[pi].name + ': ' + info.programm[pi].text);
      teile.push('<p class="abend-tipp abend-programm">Hausprogramm – ' + esc(pr.join(' · ')) + '</p>');
    }
    return teile.join("");
  }

  function panelHtml() {
    if (dialog) {
      if (dialog.gast) return gastDialogHtml();
      var d = DIALOGE[dialog.knoten];
      if (!d) { dialog = null; return ""; }
      var dFig = d.figur || dialog.figurId;
      var name = figurName(dFig);
      var fig = FIGUREN[dFig];
      var reaktion = fig && fig.reaktionen && fig.reaktionen[fig.beziehung || "neutral"] ? fig.reaktionen[fig.beziehung || "neutral"] : "";
      var opts = d.optionen || [];
      var dAvatar = (dFig === "ruby" && window.RG && RG.portrait) ? '<span class="wd-avatar" aria-hidden="true">' + RG.portrait("ruby", "ruby", "w") + '</span>' : '';
      var html = '<div class="wd-kopf"><div class="wd-wer">' + dAvatar + '<span class="wd-name">' + esc(name) + '</span></div>' +
        '<button type="button" class="wd-zu" data-welt-zu="1">‹ Zurück</button></div>' +
        '<p class="wd-text">' + esc(d.text) + '</p>';
      if (reaktion && !dialog.hinweis) html += '<p class="welt-hinweis">' + esc(reaktion) + '</p>';
      if (dialog.hinweis) html += '<p class="wd-hinweis">' + esc(dialog.hinweis) + '</p>';
      html += '<div class="wd-optionen">';
      for (var i = 0; i < opts.length; i++) {
        var o = opts[i];
        if (!o) continue;
        var ok = bedarfOk(o.bedarf);
        if (!ok && (o.verbergen || (o.bedarf && o.bedarf.nichtFlag))) continue;
        var cls = "wd-opt" + (o.kauf ? " kauf" : "") + (o.haupt ? " haupt" : "") + (!ok ? " gesperrt" : "");
        html += '<button type="button" class="' + cls + '" data-dialog-option="' + i + '"' + (ok ? "" : " disabled") + '>' +
          esc(o.text) + (!ok ? ' <small>fehlt: ' + esc(bedarfText(o.bedarf)) + '</small>' : '') + '</button>';
      }
      html += '</div>';
      return html;
    }
    if (panel && panel.art === "vermittlung") return vermittlungHtml();
    if (panel && panel.art === "fotostudio-auswahl") return auswahlHtml();
    if (panel && panel.art === "studio") return studioHtml();
    if (panel && panel.art === "toilette") return toiletteMenuHtml();
    if (panel && panel.art === "anwerbung") return anwerbungHtml();
    if (panel && panel.art === "gaeste") return gaesteHtml();
    if (panel && panel.art === "abend") return abendPanelHtml();
    if (panel) {
      var html2 = '<div class="wd-kopf"><span class="wd-name">' + esc(panel.titel || "Interaktion") + '</span>' +
        '<button type="button" class="wd-zu" data-welt-zu="1">‹ Zurück</button></div>' +
        '<p class="wd-text">' + esc(panel.text || "") + '</p>';
      if (invHinweis && panel.art === "hotspot") html2 += '<p class="wd-hinweis">' + esc(invHinweis) + '</p>';
      if (panel.aktionen && panel.aktionen.length) {
        html2 += '<div class="wd-optionen">';
        for (var j = 0; j < panel.aktionen.length; j++) {
          var a = panel.aktionen[j];
          if (a.einmal && flag(a.einmal)) continue;
          var ok2 = bedarfOk(a.bedarf);
          var arbeitInfo = "", arbeitAus = !ok2;
          if (a.typ === "arbeit" && bruecke && bruecke.strassenAktionLage) {
            var lageA = bruecke.strassenAktionLage();
            var artA = a.art === "extra" ? "extra" : "hand";
            arbeitInfo = '<small data-welt-arbeit-info="' + artA + '">' + esc(arbeitStatusText(lageA, artA)) + '</small>';
            if (arbeitGesperrt(lageA, artA)) arbeitAus = true;
          }
          var cls2 = "wd-opt" + (a.typ === "kauf" || a.typ === "kondome" ? " kauf" : "") + (a.haupt ? " haupt" : "") + (arbeitAus ? " gesperrt" : "");
          html2 += '<button type="button" class="' + cls2 + '" data-hotspot-aktion="' + j + '"' + (arbeitAus ? " disabled" : "") + '>' +
            esc(wert(a.text, sJetzt())) + (!ok2 ? ' <small>fehlt: ' + esc(bedarfText(a.bedarf)) + '</small>' : arbeitInfo) + '</button>';
        }
        html2 += '</div>';
      }
      return html2;
    }
    return "";
  }

  function aktionenDerSzene() {
    var sz = SZENEN[aktuellerOrt()];
    var roh = sz ? wert(sz.aktionen, sJetzt()) : [];
    var liste = Array.isArray(roh) ? roh.slice() : [];
    var abend = bruecke && bruecke.abendAktion ? bruecke.abendAktion() : null;
    if (abend && abend.text) liste.unshift({ typ: "abend", text: "🍸 " + abend.text });
    return liste;
  }

  function fuehreAktionAus(a) {
    if (!a) return;
    if (a.typ === "abend") { oeffneAbend(); return; }
    if (a.typ === "hotspot") { oeffneHotspot(a.hotspot); return; }
    if (a.typ === "anwerben") { oeffneAnwerbung(a.ort, a.wahl || ""); return; }
    if (a.typ === "gaeste") { oeffneGaeste(a.ort); return; }
    if (a.typ === "ortPanel") {
      schliessePanel();
      if (bruecke && bruecke.ortPanel) bruecke.ortPanel(a.bereich, a.unter || "", a.titel || "");
      return;
    }
    if (a.typ === "archiv") {
      schliessePanel();
      if (bruecke && bruecke.archiv) bruecke.archiv(a.unter || "zahlen");
      return;
    }
    var r = ausfuehren(a);
    if (r && r.text && (a.typ === "kondome" || a.typ === "kauf")) invHinweis = r.text;
    render();
  }

  function aktionenHtml(sz, s, invCount) {
    var roh = aktionenDerSzene(), teile = [];
    for (var i = 0; i < roh.length; i++) {
      var a = roh[i];
      if (!a || !a.text || (a.einmal && flag(a.einmal))) continue;
      teile.push('<button type="button" class="welt-aktion' + (a.typ === 'abend' ? ' welt-aktion-abend' : '') +
        '" data-welt-aktion="' + i + '">' + esc(a.text) + '</button>');
    }
    if (invCount > 0 || invOffen) {
      teile.push('<button type="button" class="welt-aktion welt-aktion-inv" data-welt-inv="1" aria-expanded="' + (invOffen ? 'true' : 'false') + '">Tasche <b data-welt-inv-anzahl="1">' + invCount + '</b></button>');
    }
    if (!teile.length) return "";
    return '<div class="welt-aktionen" role="group" aria-label="Aktionen am Schauplatz">' + teile.join("") + '</div>';
  }

  function render() {
    if (!host) return;
    var w = welt();
    var szeneId = SZENEN[w.szene] ? w.szene : "rotlichtviertel";
    if (w.szene !== szeneId) w.szene = szeneId;
    var sz = SZENEN[szeneId];
    host.classList.toggle("welt-cafe", szeneId === "cafe");
    var s = sJetzt();
    var hotspots = [], figuren = [];
    var hliste = sz.hotspots || [];
    for (var i = 0; i < hliste.length; i++) hotspots.push(hotspotHtml(hliste[i], s));
    if (sz.figurenErlaubt) {
      var gaeste = besucherFiguren(szeneId);
      for (var fg = 0; fg < gaeste.length; fg++) {
        var ghtml = gastHtml(gaeste[fg]);
        if (ghtml) figuren.push(ghtml);
      }
      figuren.push(anwerbeFigurenHtml(sz));
      figuren.push(mitarbeiterinnenHtml(sz, s));
    }
    var bild = sz.bild ? '<img class="welt-bild" src="' + esc(sz.bild) + '" alt="" draggable="false">' : '';
    var panelContent = panelHtml();
    var invCount = itemAnzahl("kondome");
    var invIds = Object.keys(w.inventar || {});
    for (var k = 0; k < invIds.length; k++) invCount += Math.max(0, Math.floor(zahl(w.inventar[invIds[k]], 0)));
    var flaeche = sz.bildBreite && sz.bildHoehe ? sz.bildBreite / sz.bildHoehe : 1.5;

    host.innerHTML =
      '<div class="welt-buehne' + (sz.bild ? ' mit-bild' : '') + (flaeche < 1 ? ' bild-hoch' : '') + (flaeche > 1.5 ? ' bild-breit' : '') + (flaeche > 3.2 ? ' bild-panorama' : '') + '" data-welt-buehne="1">' +
        '<div class="welt-hintergrund ' + esc(sz.bild ? 'bild-rahmen' : (sz.platzhalter || '')) + '">' +
          (sz.bild ? '' : '<span class="welt-platzhalter-tag">' + esc(sz.name) + '</span>') +
        '</div>' +
        '<div class="welt-bildflaeche' + (sz.bild ? ' mit-bild' : '') + '" data-welt-bildflaeche="1">' +
          bild +
          ambienteHtml(sz) +
          '<div class="welt-hotspots">' + hotspots.join("") + '</div>' +
          '<div class="welt-figuren">' + figuren.join("") + '</div>' +
          '<span class="welt-ort-tag">' + esc(sz.name) + '</span>' +
        '</div>' +
        pfeileHtml(sz) +
      '</div>' +
      aktionenHtml(sz, s, invCount) +
      '<div class="welt-dialog" id="weltDialog"' + (panelContent ? '' : ' hidden') + '>' + panelContent + '</div>' +
      (invOffen ? inventarInhalt() : '');
    if (panelContent) {
      var dlg = host.querySelector("#weltDialog");
      if (dlg) dlg.hidden = false;
    }
    passeBildflaeche();
  }

  function passeBildflaeche() {
    if (!host) return;
    var stage = host.querySelector("[data-welt-buehne]");
    var flaeche = host.querySelector("[data-welt-bildflaeche]");
    var sz = SZENEN[aktuellerOrt()];
    if (!stage || !flaeche || !sz) return;
    if (!sz.bild) {
      flaeche.style.width = "100%";
      flaeche.style.height = "100%";
      return;
    }
    var sw = stage.clientWidth;
    if (sw < 10) return;
    var iw = Math.max(1, zahl(sz.bildBreite, 1));
    var ih = Math.max(1, zahl(sz.bildHoehe, 1));
    var verhaeltnis = iw / ih;
    var innenBreite = verhaeltnis > 1.5 && sw >= 640 ? sw - 104 : sw;
    var maxHoehe = Math.round(window.innerHeight * (sw < 640 ? 0.58 : 0.64));
    var zielHoehe = Math.round(innenBreite / verhaeltnis);
    zielHoehe = Math.max(sw < 640 ? 170 : 210, Math.min(maxHoehe, zielHoehe));
    stage.style.height = zielHoehe + "px";
    var sh = zielHoehe;
    var fit = Math.min(innenBreite / iw, sh / ih);
    flaeche.style.width = Math.max(1, Math.round(iw * fit)) + "px";
    flaeche.style.height = Math.max(1, Math.round(ih * fit)) + "px";
  }

  function aktualisieren() {
    if (!host) return;
    var s = sJetzt();
    var w = s.welt || welt();
    if (w.szene !== aktuellerOrt()) { render(); return; }
    var geldEl = host.querySelector("[data-welt-geld]");
    if (geldEl) geldEl.textContent = geldText(s.geld);
    var inv = host.querySelector("[data-welt-inv-anzahl]");
    if (inv) {
      var n = itemAnzahl("kondome");
      var ids = Object.keys(w.inventar || {});
      for (var i = 0; i < ids.length; i++) n += Math.max(0, Math.floor(zahl(w.inventar[ids[i]], 0)));
      if (inv.textContent !== String(n)) inv.textContent = String(n);
    }
    var st = host.querySelector("[data-welt-status]");
    if (st) st.innerHTML = statusHtml();
    var bh = host.querySelector("[data-welt-buehne]");
    if (bh) bh.classList.toggle("debug", !!debug);
    var dbg = host.querySelector("[data-welt-debug]");
    if (dbg) { dbg.classList.toggle("aktiv", !!debug); dbg.setAttribute("aria-pressed", debug ? "true" : "false"); dbg.textContent = "Hotspots " + (debug ? "an" : "aus"); }
    var awGeld = host.querySelector("[data-anwerbe-geld]");
    if (awGeld) awGeld.textContent = geldText(s.geld);
    var abBtn = host.querySelector(".welt-aktion-abend");
    if (abBtn && bruecke && bruecke.abendAktion) {
      var abAkt = bruecke.abendAktion();
      if (abAkt && abAkt.text) {
        var abTxt = "🍸 " + abAkt.text;
        if (abBtn.textContent !== abTxt) abBtn.textContent = abTxt;
      }
    }
    var abNeu = host.querySelector("[data-abend-neu]");
    if (abNeu && bruecke && bruecke.abendAktion) {
      var abLage = bruecke.abendAktion();
      var abNeuTxt = abLage && abLage.modus === "pause" ? "Nächste Runde in " + abLage.rest + " s" : "Nächste Runde starten";
      if (abNeu.textContent !== abNeuTxt) abNeu.textContent = abNeuTxt;
    }
    aktualisiereVermittlung();
    aktualisiereStudioUndKlo();
  }

  /* ---------------------------------------------------------------- Binden */
  function gedrueckt(ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest("button, [data-welt-gehe]") : null;
    if (!el || el.disabled) return;
    var aktIdx = el.getAttribute("data-welt-aktion");
    if (aktIdx !== null) {
      var aktListe = aktionenDerSzene();
      fuehreAktionAus(aktListe[parseInt(aktIdx, 10)]);
      return;
    }
    var abendB = el.getAttribute("data-abend-bedienen");
    if (abendB) {
      var abTeile = String(abendB).split("|");
      var abr = bruecke && bruecke.abendBedienen ? bruecke.abendBedienen(parseInt(abTeile[0], 10), abTeile[1]) : null;
      if (abr && abr.ok) toast(abr.text, abr.match ? "gut" : "");
      else if (abr && abr.text) toast(abr.text, "");
      render();
      return;
    }
    var abendW = el.getAttribute("data-abend-weg");
    if (abendW !== null) {
      if (bruecke && bruecke.abendVerstreichen) bruecke.abendVerstreichen(parseInt(abendW, 10));
      render();
      return;
    }
    if (el.hasAttribute("data-abend-neu")) { oeffneAbend(); return; }
    var anwerbeFigur = el.getAttribute("data-anwerben-figur");
    if (anwerbeFigur) { oeffneAnwerbung("party", anwerbeFigur); return; }
    var ziel = el.getAttribute("data-welt-gehe");
    if (ziel) { schliessePanel(); gehe(ziel); return; }
    var verw = el.getAttribute("data-welt-verwaltung");
    if (verw) {
      schliessePanel();
      if (bruecke.verwaltung) bruecke.verwaltung(verw);
      return;
    }
    if (el.hasAttribute("data-welt-debug")) {
      var w = welt();
      debug = !debug;
      w.debug = debug;
      if (bruecke.speichern) bruecke.speichern();
      render();
      return;
    }
    if (el.hasAttribute("data-welt-zu")) { schliessePanel(); invHinweis = ""; render(); return; }
    var vermId = el.getAttribute("data-vermittlung");
    if (vermId) { vermitteln(vermId); return; }
    var studioJob = el.getAttribute("data-welt-studio");
    if (studioJob) { oeffneStudio(studioJob); return; }
    var menueId = el.getAttribute("data-welt-menue");
    if (menueId === "toilette") { oeffneToiletteMenue(); return; }
    var anwerbeOrt = el.getAttribute("data-welt-anwerben");
    if (anwerbeOrt) { oeffneAnwerbung(anwerbeOrt); return; }
    var anwerbeWahl = el.getAttribute("data-anwerbe-wahl");
    if (anwerbeWahl) {
      if (panel && panel.art === "anwerbung") { panel.wahl = anwerbeWahl; panel.hinweis = ""; render(); }
      return;
    }
    if (el.hasAttribute("data-anwerbe-neu")) {
      if (panel && panel.art === "anwerbung") {
        panel.ausser = panel.aktuell || "";
        panel.aktuell = "";
        panel.wahl = ""; panel.hinweis = "";
        render();
      }
      return;
    }
    var anwerbeId = el.getAttribute("data-anwerbe-hire");
    if (anwerbeId) {
      var awOrt = panel && panel.ort === "party" ? "party" : "cafe";
      var aw = bruecke && bruecke.anwerben ? bruecke.anwerben(anwerbeId, awOrt) : { ok: false, grund: "unbekannt" };
      var awText = "";
      if (aw && aw.ok) awText = aw.text || (aw.name + " ist jetzt im Team.");
      else if (aw && aw.grund === "geld") awText = "Zu wenig Geld: Es fehlen " + geldText(aw.preis - sJetzt().geld) + ". " + (aw.name || "Die Kandidatin") + " bleibt verfügbar.";
      else if (aw && aw.grund === "eingestellt") awText = (aw.name || "Sie") + " ist bereits im Team.";
      else awText = "Das hat nicht geklappt. Die Kandidatin bleibt verfügbar.";
      if (panel && panel.art === "anwerbung") {
        panel.hinweis = awText;
        if (aw && aw.ok) {
          panel.wahl = "";
          if (awOrt === "party") { panel.ausser = anwerbeId; panel.aktuell = ""; }
        }
      }
      if (!aw || !aw.ok) toast(awText, "");
      render();
      return;
    }
    var studioStart = el.getAttribute("data-welt-studio-start");
    if (studioStart) {
      var stTeile = studioStart.split("|");
      var sr = bruecke && bruecke.studioStarten ? bruecke.studioStarten(stTeile[0], stTeile[1]) : { ok: false, text: "Das geht gerade nicht." };
      var srText = sr && sr.ok ? (sr.text || "") : ((sr && (sr.spruch || sr.text)) || "Das geht gerade nicht.");
      if (panel && panel.art === "studio") panel.hinweis = srText;
      if (!sr || !sr.ok) toast(srText, "");
      render();
      return;
    }
    var arbeitArt = el.getAttribute("data-welt-arbeit");
    if (arbeitArt) {
      var aArt = arbeitArt === "extra" ? "extra" : "hand";
      var ar = bruecke && bruecke.strassenArbeit ? bruecke.strassenArbeit(aArt) : { ok: false, grund: "unbekannt" };
      var arText = "";
      if (ar && ar.ok) {
        arText = (aArt === "extra" ? "Zusatzgeschäft angeboten" : "Handjob angeboten") + " · +" + geldText(ar.betrag) + ".";
        toast(arText, "gut");
      } else if (ar && ar.grund === "warte") {
        arText = "Noch nicht bereit – in " + ar.rest + " s wieder.";
      } else if (ar && ar.grund === "keine-kondome") {
        arText = "Ohne Kondom läuft das Zusatzgeschäft nicht. Hol dir Nachschub im Sexshop.";
      } else {
        arText = "Das geht gerade nicht.";
      }
      if (panel && panel.art === "toilette") panel.hinweis = arText;
      render();
      return;
    }
    if (el.hasAttribute("data-welt-panel-zu")) { invOffen = false; invWahl = ""; kombiA = ""; invHinweis = ""; render(); return; }
    if (el.hasAttribute("data-welt-inv")) { invOffen = !invOffen; if (!invOffen) { invWahl = ""; kombiA = ""; } invHinweis = ""; render(); return; }
    var itemId = el.getAttribute("data-welt-item");
    if (itemId) {
      if (kombiA) {
        if (kombiA === itemId) { kombiA = ""; invHinweis = "Kombinieren abgebrochen."; render(); return; }
        kombiniere(kombiA, itemId);
        return;
      }
      invWahl = invWahl === itemId ? "" : itemId;
      invHinweis = "";
      render();
      return;
    }
    var kombi = el.getAttribute("data-welt-kombi");
    if (kombi) {
      kombiA = kombiA === kombi ? "" : kombi;
      invWahl = kombi;
      invHinweis = kombiA ? "Wähle jetzt das zweite Teil im Inventar." : "Kombinieren abgebrochen.";
      render();
      return;
    }
    var verk = el.getAttribute("data-welt-verkauf");
    if (verk) { verkaufen(verk); return; }
    if (el.hasAttribute("data-welt-item-zu")) { invWahl = ""; kombiA = ""; invHinweis = ""; render(); return; }
    var hotspotId = el.getAttribute("data-hotspot");
    if (hotspotId) { oeffneHotspot(hotspotId); return; }
    var mitId = el.getAttribute("data-mitarbeiterin");
    if (mitId) { oeffneMitarbeiterin(mitId); return; }
    var gastId = el.getAttribute("data-gast");
    if (gastId) { oeffneGast(gastId); return; }
    var figId = el.getAttribute("data-figur");
    if (figId && FIGUREN[figId]) {
      var f = FIGUREN[figId];
      if (f.bedarf && !bedarfOk(f.bedarf)) { oeffneMeldung(f.name, "Noch nicht verfügbar: " + bedarfText(f.bedarf) + "."); render(); return; }
      starteDialog(f.dialog, figId);
      return;
    }
    var aktIdx = el.getAttribute("data-hotspot-aktion");
    if (aktIdx !== null && panel && panel.aktionen) {
      var a = panel.aktionen[parseInt(aktIdx, 10)];
      if (!a) return;
      var res = ausfuehren(a);
      if (res && res.text) invHinweis = res.text;
      if (res && res.ok && (a.typ === "gehe" || a.typ === "verwaltung" || a.typ === "info" || a.typ === "dialog" || a.typ === "gast" || a.typ === "studio" || a.typ === "menue" || a.typ === "ortPanel" || a.typ === "archiv" || a.typ === "gaeste" || a.typ === "hotspot")) return;
      if (res && res.ok && panel && panel.art === "hotspot") {
        /* Hotspot bleibt offen, damit man mehrere Dinge tun kann. */
        if (a.typ === "kauf" || a.typ === "kondome" || a.typ === "finde" || a.typ === "kaufGebaeude") {
          var s = sJetzt();
          var h = hotspotFinden(aktuellerOrt(), panel.hotspotId);
          if (h) {
            panel.text = wert(h.beschreibung, s);
            panel.aktionen = hotspotAktionen(h, s);
            if (h.bedarf && !bedarfOk(h.bedarf)) { panel.text += " Noch gesperrt: " + bedarfText(h.bedarf) + "."; panel.aktionen = []; }
          }
        }
        if (res.ok && a.typ !== "kauf" && a.typ !== "kondome" && a.typ !== "finde") { /* Meldung bleibt */ }
      }
      render();
      return;
    }
    var optIdx = el.getAttribute("data-dialog-option");
    if (optIdx !== null && dialog) {
      var d = DIALOGE[dialog.knoten];
      var o = d && d.optionen ? d.optionen[parseInt(optIdx, 10)] : null;
      if (!o) return;
      if (o.bedarf && !bedarfOk(o.bedarf)) { dialog.hinweis = "Es fehlt: " + bedarfText(o.bedarf) + "."; render(); return; }
      if (o.einmal && flag(o.einmal)) { dialog.hinweis = "Das ist längst erledigt."; render(); return; }
      var ok = true, hinweis = "";
      if (o.gibt) itemGeben(o.gibt, 1);
      if (o.nimmt) itemNehmen(o.nimmt, 1);
      if (o.flag) setzeFlag(o.flag);
      if (o.einmal) setzeFlag(o.einmal);
      if (o.aktion) {
        var rr = ausfuehren(o.aktion);
        ok = rr.ok;
        hinweis = rr.text || "";
        if (!ok) { dialog.hinweis = hinweis || "Das geht gerade nicht."; render(); return; }
      }
      if (ok && (o.gibt || o.nimmt || o.flag)) bruecke.speichern();
      if (o.ende) { schliessePanel(); invHinweis = hinweis; render(); return; }
      if (o.weiter) { zeigeKnoten(o.weiter); return; }
      if (hinweis) { dialog.hinweis = hinweis; bruecke.speichern(); render(); return; }
      render();
      return;
    }
  }

  function taste(ev) {
    if (ev.key !== "Escape") return;
    if (dialog || panel) { schliessePanel(); render(); }
    else if (invOffen) { invOffen = false; invWahl = ""; kombiA = ""; invHinweis = ""; render(); }
  }

  var gebunden = false;
  function binde() {
    if (gebunden) return;
    gebunden = true;
    host.addEventListener("click", gedrueckt);
    document.addEventListener("keydown", taste);
    window.addEventListener("resize", function () { if (host) passeBildflaeche(); });
  }

  /* --------------------------------------------------------------- Montage */
  function montieren(el, b) {
    if (!el || !b) return { ok: false };
    host = el;
    bruecke = b;
    debug = !!(b.stand && b.stand().welt && b.stand().welt.debug);
    binde();
    var w = welt();
    if (typeof location !== "undefined" && /[?&]weltdebug=1\b/.test(location.search)) {
      debug = true;
      w.debug = true;
    }
    if (w.szene !== aktuellerOrt()) w.szene = aktuellerOrt();
    render();
    return { ok: true };
  }

  function neuLaden() {
    schliessePanel();
    invOffen = false;
    invWahl = "";
    kombiA = "";
    invHinweis = "";
    debug = !!(sJetzt().welt && sJetzt().welt.debug);
    render();
  }

  window.RLWelt = Object.freeze({
    montieren: montieren,
    neuLaden: neuLaden,
    aktualisieren: aktualisieren,
    render: render,
    gehe: gehe,
    debugUmschalten: function () {
      debug = !debug;
      var w = welt();
      w.debug = debug;
      if (bruecke && bruecke.speichern) bruecke.speichern();
      render();
      return debug;
    },
    szene: function () { return SZENEN[aktuellerOrt()]; },
    szenen: function () { return Object.keys(SZENEN); },
    figuren: function () { return FIGUREN; },
    gegenstaende: function () { return GEGENSTAENDE; },
    vermittlungAngebote: function () { return VERMITTLUNG; },
    vermitteln: vermitteln,
    besucher: function () { return BESUCHER; },
    besucherJetzt: function (ort) { return besucherGastDefs(ort || aktuellerOrt()).map(function (d) { return d.id; }); },
    stand: function () { return welt(); }
  });
})();

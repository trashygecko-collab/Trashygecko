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
  var dialog = null;           /* { figurId, knoten, hinweis } */
  var invOffen = false;
  var invWahl = "";
  var kombiA = "";
  var invHinweis = "";
  var zuletztGeoeffnet = "";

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
      '<button type="button" class="wd-zu" data-welt-zu="1">Schließen</button></div>');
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
      id: "rotlichtviertel", name: "Rotlichtviertel", art: "strasse",
      platzhalter: "platzhalter-strasse-rot", bild: "bilder/neon-nacht-im-urbanen-shopviertel.png",
      /* Quelldatei 1536×1024: Straßenzeile oben (0–505 px), darunter drei Detailtafeln. */
      bildBreite: 1536, bildHoehe: 505, bildAusschnitt: "oben",
      beschreibung: "Dreckige Fassaden, flackerndes Neon und der Geruch von altem Frittierfett. Hier beginnt dein Aufstieg.",
      nachbarn: { links: null, rechts: "bahnhofsviertel" },
      pfeile: { rechts: "Bahnhof" },
      hotspots: [
        { id: "sexshop", art: "tuer", x: 68.5, y: 18, w: 14, h: 43, name: "Sexshop",
          beschreibung: "Bernds Laden: Neonherz im Schaufenster, Kondome und mehr hinter der Theke.",
          aktionen: [
            { text: "Sexshop betreten", typ: "gehe", ziel: "sexshop" },
            { text: "Schaufenster ansehen", typ: "info", antwort: "Zwischen Klebeband und Staub hängt ein handgemaltes Schild: „WIRKT WUNDER“. Der Rest ist Schaufensterdekoration mit sehr klarer Absicht." }
          ] },
        { id: "cafe", art: "tuer", x: 30.5, y: 17, w: 17, h: 44, name: "Café",
          beschreibung: "Das Café Lila: Samt, Champagner und Rubys Kontakte in die gehobene Szene.",
          aktionen: [
            { text: "Café betreten", typ: "gehe", ziel: "cafe" },
            { text: "Durchs Fenster schauen", typ: "info", antwort: "An einem Tisch sitzt ein Mann im Anzug mit Aktentasche. Er rührt seit zehn Minuten in einem leeren Kaffeebecher." }
          ] },
        { id: "hotel", art: "tuer", x: 82.5, y: 14, w: 9.5, h: 47, name: "Hotel",
          beschreibung: "Alte Zimmerpreise, ein Schlüsselbrett und eine Rezeption, die schon bessere Jahre gesehen hat.",
          aktionen: [
            { text: "Hotel betreten", typ: "gehe", ziel: "hotel" },
            { text: "Leuchtschild beäugen", typ: "info", antwort: "Das „HOTEL“-Schild flackert. Ein Buchstabe fehlt, aber der Portier sagt, das sei Absicht." }
          ] },
        { id: "unterkunft", art: "ort", x: 2.5, y: 16, w: 27.5, h: 45, kurz: "Unterkunft",
          name: function (s) {
            var g = bruecke.gebaeudeName ? bruecke.gebaeudeName() : "Straße";
            return bruecke.gebaeudeIndex && bruecke.gebaeudeIndex() < 0 ? "Kleine Unterkunft" : g;
          },
          beschreibung: function (s) {
            return bruecke.gebaeudeIndex && bruecke.gebaeudeIndex() < 0
              ? "Ein zugemauertes Eckhaus mit Schild „Privat zu vermieten – 150 €“. Noch gehört es dir nicht."
              : "Hier liegt dein Betrieb. Kümmere dich im Haus-Tab um Zimmer, Betten und Ausbau.";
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
        { id: "immobilie", art: "ort", x: 47.5, y: 12, w: 20.5, h: 49, name: "Leere Immobilie · Zu verkaufen", kurz: "Immobilie",
          beschreibung: "Ein heruntergekommenes Haus mit schiefem Verkaufsschild. Gerd steht davor und tut so, als wäre es ein Palast.",
          aktionen: [
            { text: "Verkaufsschild lesen", typ: "info", antwort: "„Beste Lage! Nur leichte Gebrauchsspuren.“ Darunter klebt ein Zettel: „Schimmel gegen Aufpreis.“" },
            { text: "Immobilien ansehen", typ: "verwaltung", ziel: "immobilien" }
          ] },
        { id: "laterne", art: "person", x: 86, y: 62, w: 14, h: 26, name: "Straßenlaterne", kurz: "Laterne", labelUnten: true,
          beschreibung: "Unter der roten Laterne kann direkt Geld verdient werden – Handarbeit oder Zusatzgeschäft.",
          aktionen: [
            { text: "Handarbeit starten", typ: "arbeit", art: "hand" },
            { text: "Zusatzgeschäft starten (braucht Kondom)", typ: "arbeit", art: "extra", bedarf: { item: "kondome" } },
            { text: "Laterne ansehen", typ: "info", antwort: "Das Licht summt wie ein alter Kühlschrank. Ein Kaugummi klebt am Pfosten, darunter steht „Feste Preise“." }
          ] },
        { id: "hauseingang", art: "ort", x: 44, y: 62, w: 12, h: 26, name: "Büro & Hauseingang", kurz: "Büro",
          beschreibung: "Eine schiefe Tür, zwei Mülltonnen und ein Hinterhof. Gleich hinter dem Eingang liegt das Büro.",
          aktionen: [
            { text: "Büro betreten", typ: "gehe", ziel: "buero" },
            { text: "Hinterhof betreten", typ: "info", antwort: "Zwischen Mülltonnen steht ein Klappstuhl. Jemand hat „Chefbüro“ mit Kreide auf die Wand geschrieben." },
            { text: "Klingelschilder lesen", typ: "info", antwort: "„1. OG: Omi“, „2. OG: Opi“, „Dachboden: nicht klingeln“. Der Rest ist mit Klebeband überklebt." }
          ] }
      ],
      figuren: ["roxy", "gerd"]
    },
    buero: {
      id: "buero", name: "Büro", art: "innen",
      eyebrow: "Büro · Verwaltung",
      platzhalter: "platzhalter-buero", bild: "bilder/buero-innen.png",
      bildBreite: 826, bildHoehe: 941, figurenMarker: true, figurenStill: true, hotspotsStill: true,
      beschreibung: "Das Büro mit Schreibtisch, PC, Kaffeetasse, Kalender und der Sekretärin an ihrem Arbeitsplatz.",
      nachbarn: { links: "rotlichtviertel", rechts: null },
      pfeile: { links: "Rotlicht" },
      hotspots: [
        { id: "pc", art: "gegenstand", x: 57.5, y: 41, w: 25.5, h: 20, name: "PC · Verwaltung",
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
      id: "bahnhofsviertel", name: "Bahnhofsviertel", art: "strasse",
      platzhalter: "platzhalter-strasse-bahn", bild: "bilder/strasse-bahnhofsviertel.png",
      bildBreite: 1774, bildHoehe: 887, figurenMarker: true,
      beschreibung: "Züge, Kioske, Neonlicht und Leute, die alle woanders hinwollen. Auch hier gibt es Kunden und Geschichten.",
      nachbarn: { links: "rotlichtviertel", rechts: null },
      pfeile: { links: "Rotlicht" },
      hotspots: [
        { id: "bahnhof", art: "tuer", x: 33, y: 55, w: 14, h: 38, name: "Bahnhof",
          beschreibung: "Bahnhofshalle mit Fahrplan, Bank und Zugang zur Bahnhofstoilette.",
          aktionen: [
            { text: "Bahnhof betreten", typ: "gehe", ziel: "bahnhof" },
            { text: "Bahnhofsuhr prüfen", typ: "info", antwort: "Die Uhr über dem Eingang zeigt 23:47. Der Zug hat Verspätung – laut Aushang älter als die Station." }
          ] },
        { id: "kiosk", art: "ware", x: 1, y: 55, w: 16, h: 40, name: "Kiosk",
          beschreibung: "Ein Kiosk mit leuchtender Klappe: Bier, Snacks, Zigaretten und Batterien.",
          aktionen: [
            { text: "Batterien kaufen · 3 €", typ: "kauf", item: "batterien" },
            { text: "Energy-Dose kaufen · 2 €", typ: "kauf", item: "energy" },
            { text: "Zeitungsschlagzeile lesen", typ: "info", antwort: "„Stadtrat verspricht neue Laternen.“ Daneben ein Foto von drei Laternen, von denen eine nur gemalt ist." }
          ] },
        { id: "spielhalle", art: "tuer", x: 55, y: 58, w: 12, h: 34, name: "Spielhalle",
          beschreibung: "Neonreklame, blinkende Automaten und Sitzgelegenheiten mit Klebeflecken.",
          aktionen: [
            { text: "Spielhalle betreten", typ: "gehe", ziel: "spielhalle" },
            { text: "Neon draußen beobachten", typ: "info", antwort: "Das Schild blinkt in drei Farben. Zwei davon heißen „aus“ und „fast aus“." }
          ] },
        { id: "unterfuehrung", art: "ort", x: 70, y: 60, w: 15, h: 34, name: "Unterführung", kurz: "Tunnel",
          beschreibung: "Ein dunkler Durchgang unter den Gleisen. Hier verliert man Münzen, Zeit oder beides.",
          aktionen: [
            { text: "Boden absuchen", typ: "finde", item: "muenze", flag: "muenze_gefunden",
              bedarf: { nichtFlag: "muenze_gefunden" }, textBeiFlag: "Hier liegt nur noch ein alter Kaugummi." },
            { text: "Durch die Unterführung gehen", typ: "info", antwort: "Die Wand ist voller Schmierereien. Eine sagt: „Exception in thread main“. Der Rest ist piepsegal." }
          ] },
        { id: "lagerhalle", art: "tuer", x: 88, y: 58, w: 12, h: 34, name: "Lagerhalle",
          beschreibung: "Alte Regale, Kisten, Maschinen und eine Nische, die seit Jahren verschlossen ist.",
          aktionen: [
            { text: "Lagerhalle betreten", typ: "gehe", ziel: "lagerhalle" },
            { text: "Türschloss prüfen", typ: "info", antwort: "Das Schloss ist verrostet, die Tür klemmt. Drinnen hört man ein leises Kratzen – oder das ist nur der Wind." }
          ] }
      ],
      figuren: ["petrov", "penny"]
    },
    sexshop: {
      id: "sexshop", name: "Sexshop", art: "innen",
      platzhalter: "platzhalter-laden", bild: "bilder/innen-sexshop.png",
      bildBreite: 488, bildHoehe: 488, figurenMarker: true,
      beschreibung: "Bernds Laden. Neonherz, volle Regale, Verkaufstheke und ein Schild, das Kondome, Gleitgel und mehr verspricht.",
      nachbarn: { links: "rotlichtviertel", rechts: null },
      pfeile: { links: "Rotlicht" },
      hotspots: [
        { id: "regale", art: "ware", x: 7, y: 15, w: 28, h: 38, name: "Regale mit Waren", kurz: "Regale",
          beschreibung: "Regale voller bunter Dosen, Tuben und Päckchen. Daneben hängt das Schild „Kondome, Gleitgel und mehr…“.",
          aktionen: [
            { text: "Regale bestaunen", typ: "info", antwort: "Von „Diskret verpackt“ bis „Wirkt Wunder“: Die Beschriftungen sind mit Edding korrigiert, die Fantasie ist kostenlos." },
            { text: "Preisschilder prüfen", typ: "info", antwort: "Die Preise sind mit Edding korrigiert. Zwei Nullen wurden einfach drangehängt." }
          ] },
        { id: "plakat", art: "gegenstand", x: 74, y: 20, w: 24, h: 28, name: "Hinweisschild", kurz: "Schild", labelUnten: true,
          beschreibung: "Ein rosafarbenes Schild mit Herz und Lippenstift-Mund: „Kondome, Gleitgel und mehr…“.",
          aktionen: [
            { text: "Schild lesen", typ: "info", antwort: "„Kondome, Gleitgel und mehr…“ – darunter ein Lippenstiftkuss. Sehr dezent ist anders." }
          ] },
        { id: "theke", art: "ort", x: 8, y: 62, w: 76, h: 26, name: "Verkaufstheke", kurz: "Theke",
          beschreibung: "Die abgewetzte Theke mit Kaffeebechern, Kartons und einem kleinen Schild: „Diskret verpackt!“.",
          aktionen: [
            { text: "Viererpack Kondome kaufen · 5 €", typ: "kondome" },
            { text: "Bernd ansprechen", typ: "dialog", dialog: "bernd_start" }
          ] },
        { id: "muelleimer", art: "gegenstand", x: 77, y: 84, w: 19, h: 15, name: "Mülleimer", kurz: "Müll",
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
      platzhalter: "platzhalter-cafe", bild: "bilder/innen-cafe.png",
      bildBreite: 488, bildHoehe: 488, figurenMarker: true,
      beschreibung: "Samt, Messing und Champagner-Laune: Im Café Lila führt Luna die Theke, Herr Schmitt brütet über Zahlen – und Ruby vermittelt die feine Gesellschaft.",
      nachbarn: { links: "rotlichtviertel", rechts: null },
      pfeile: { links: "Rotlicht" },
      hotspots: [
        { id: "tische", art: "mobiliar", x: 2, y: 63, w: 22, h: 30, name: "Tische und Stühle", kurz: "Tische",
          beschreibung: "Unaufgeräumte Tische mit alten Zeitungen, klebrigen Marmeladengläsern und Fliegen – selbst hier bleibt der Dreck nicht draußen.",
          aktionen: [
            { text: "Tisch abräumen (scherzhaft)", typ: "info", antwort: "Unter der Zeitung liegt eine Rechnung von 1997. Sie ist noch offen – wie die Wunde am Tischbein." },
            { text: "Alte Zeitung lesen", typ: "info", antwort: "Titelseite: „Lokalpolitiker verspricht saubere Straßen.“ Jemand hat mit Kugelschreiber „lol“ danebengeschrieben." }
          ] },
        { id: "cafe_theke", art: "ort", x: 58, y: 17, w: 26, h: 28, name: "Theke", kurz: "Theke",
          beschreibung: "Hinter der Theke dampft eine Kaffeemaschine, die mehr zischt als kocht. An der Wand hängt die Preisliste in Kreide.",
          aktionen: [
            { text: "Kaffee mitnehmen · 3 €", typ: "kauf", item: "kaffee" },
            { text: "Luna ansprechen", typ: "dialog", dialog: "luna_start" }
          ] },
        { id: "cafe_fenster", art: "ort", x: 78, y: 44, w: 19, h: 40, name: "Fensterplatz", kurz: "Fenster",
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
      platzhalter: "platzhalter-hotel", bild: "",
      beschreibung: "Empfangstresen, altes Telefon, Schlüsselbrett und Zimmerpreise von vorgestern.",
      nachbarn: { links: "rotlichtviertel", rechts: null },
      pfeile: { links: "Rotlicht" },
      hotspots: [
        { id: "empfang", art: "ort", x: 46, y: 50, w: 27, h: 24, name: "Empfangstresen",
          beschreibung: "Der Tresen ist abgewetzt, die Klingel klemmt und hinter ihm wartet Frau Hempel.",
          aktionen: [
            { text: "Frau Hempel ansprechen", typ: "dialog", dialog: "hempel_start" }
          ] },
        { id: "schluesselbrett", art: "gegenstand", x: 79, y: 20, w: 15, h: 30, name: "Schlüsselbrett", kurz: "Schlüssel",
          beschreibung: "Ein Brett voller Haken. Nur der Haken für Zimmer 13 ist leer – und mit Kreide umkreist.",
          aktionen: [
            { text: "Haken für Zimmer 13 prüfen", typ: "info", antwort: "Ein leerer Haken, darunter steht in Kreide: „13 – Schlüssel verschollen“. Jemand hat ein trauriges Gesicht danebengemalt." }
          ] },
        { id: "telefon", art: "gegenstand", x: 51, y: 36, w: 9, h: 15, name: "Altes Telefon", kurz: "Telefon",
          beschreibung: "Ein Wählscheibentelefon mit Schnur, die schon bessere Tage kannte.",
          aktionen: [
            { text: "Hörer abnehmen", typ: "info", antwort: "Am anderen Ende rauscht es. Dann sagt eine Stimme: „Zimmer 13 ist nicht buchbar.“ Klick." }
          ] },
        { id: "zimmerpreise", art: "gegenstand", x: 11, y: 26, w: 16, h: 24, name: "Alte Zimmerpreise", kurz: "Preise",
          beschreibung: "Eine vergilbte Preisliste: „Stunde 12 Mark, Übernachtung 20 Mark, Frühstück: Vertrauen“.",
          aktionen: [
            { text: "Preisliste lesen", typ: "info", antwort: "Ganz unten steht handschriftlich: „Ab 3 Stunden Rabatt. Ab 4 Stunden redet niemand mehr darüber.“" }
          ] }
      ],
      figuren: ["hempel"]
    },
    bahnhof: {
      id: "bahnhof", name: "Bahnhof", art: "innen",
      platzhalter: "platzhalter-bahnhof", bild: "bilder/bahnhof-innen.png",
      bildBreite: 826, bildHoehe: 941, figurenMarker: true, figurenStill: true, hotspotsStill: true,
      beschreibung: "Bahnhofshalle mit Abfahrtstafel, McDonald's, Sitzbank, wartenden Leuten und der Toilettentür.",
      nachbarn: { links: "bahnhofsviertel", rechts: null },
      pfeile: { links: "Viertel" },
      hotspots: [
        { id: "bahnhof_wc", art: "tuer", x: 70, y: 28, w: 28, h: 54, name: "Toilettentür", kurz: "WC", labelDarunter: true,
          beschreibung: "Die Toilettentür steht offen. Der Weg führt in die bestehende Bahnhofstoilette.",
          aktionen: [
            { text: "Toilette betreten", typ: "gehe", ziel: "toilette" }
          ] }
      ],
      figuren: ["petrov"]
    },
    toilette: {
      id: "toilette", name: "Bahnhofstoilette", art: "innen",
      platzhalter: "platzhalter-toilette", bild: "",
      beschreibung: "Klapprige Kabinen, Waschbecken, Spiegel und Wandbeschriftungen, die niemand schöner findet als der Verfasser.",
      nachbarn: { links: "bahnhof", rechts: null },
      pfeile: { links: "Bahnhof" },
      wandtext: [
        { text: "KEIN PAPIER · KEIN FRIEDEN", x: 33, y: 12, rot: -3 },
        { text: "OPI WAR HIER", x: 50, y: 54, rot: 2 },
        { text: "HIER STAND DEIN EX", x: 8, y: 72, rot: -2 }
      ],
      hotspots: [
        { id: "waschbecken", art: "mobiliar", x: 8, y: 46, w: 18, h: 22, name: "Waschbecken",
          beschreibung: "Ein tropfender Wasserhahn und ein Seifenspender, der nur Luft spuckt.",
          aktionen: [
            { text: "Hahn aufdrehen", typ: "info", antwort: "Der Hahn röchelt, spuckt dreimal und zieht sich beleidigt zurück." }
          ] },
        { id: "spiegel", art: "gegenstand", x: 10, y: 20, w: 15, h: 24, name: "Spiegel",
          beschreibung: "Ein angeknackster Spiegel mit Aufkleber: „Objekte im Spiegel können hässlicher sein als sie aussehen.“",
          aktionen: [
            { text: "In den Spiegel schauen", typ: "info", antwort: "Du siehst müde aus, aber entschlossen. Der Spiegel sieht schlimmer aus als du – und du hast nichts dagegen." }
          ] },
        { id: "kabinen", art: "tuer", x: 58, y: 28, w: 34, h: 43, name: "Klokabinen",
          beschreibung: "Drei Türen, zwei kaputte Schlösser und eine Kabine, die verdächtig ruhig ist.",
          aktionen: [
            { text: "Erste Kabine öffnen", typ: "info", antwort: "Leer. Bis auf einen Zettel: „Bitte nicht die Spülung drücken, sie ist sensibel.“" },
            { text: "Zweite Kabine öffnen", typ: "info", antwort: "Die Tür klemmt. Aus der Ritze dringt ein Plätschern – oder ein sehr langsames Tropfkonzert." },
            { text: "Dritte Kabine klopfen", typ: "info", antwort: "Keine Antwort. Trotzdem sagt eine Stimme aus dem Nichts: „Besetzt!“" }
          ] }
      ],
      figuren: []
    },
    spielhalle: {
      id: "spielhalle", name: "Spielhalle", art: "innen",
      platzhalter: "platzhalter-spielhalle", bild: "",
      beschreibung: "Alte Automaten, Neonreklame, blinkende Displays und Sitzgelegenheiten, die schon viel gesehen haben.",
      nachbarn: { links: "bahnhofsviertel", rechts: null },
      pfeile: { links: "Bahnhofsviertel" },
      hotspots: [
        { id: "automaten", art: "gegenstand", x: 8, y: 32, w: 35, h: 38, name: "Spielautomaten",
          beschreibung: "Eine Reihe Automaten mit blinkenden Displays und Aufkleber: „Gewinnquote: gefühlt“.",
          aktionen: [
            { text: "Automaten beobachten", typ: "info", antwort: "Die Walzen drehen sich kurz, bleiben auf drei Kirschen stehen und zeigen dann „Fast!“ – ein philosophischer Automat." },
            { text: "Münzschlitz prüfen", typ: "info", antwort: "Im Schlitz steckt ein Kaugummi. Der Automat wirkt dadurch nicht weniger gierig." }
          ] },
        { id: "spielhalle_sitz", art: "mobiliar", x: 57, y: 64, w: 22, h: 18, name: "Sitzgelegenheit",
          beschreibung: "Ein abgewetzter Stuhl mit Klebeflecken und Blick auf alle Automaten.",
          aktionen: [
            { text: "Hinsetzen", typ: "info", antwort: "Der Stuhl quietscht, gibt nach und summt leise. Du entscheidest dich, ihn nicht zu fragen, warum." }
          ] },
        { id: "neon", art: "gegenstand", x: 74, y: 12, w: 20, h: 23, name: "Neonreklame",
          beschreibung: "Ein Neonschild mit der Aufschrift „GLÜCK“ – das „Ü“ flackert und ist manchmal nur ein Strich.",
          aktionen: [
            { text: "Neon beobachten", typ: "info", antwort: "Mal heißt es „GLÜCK“, mal „GLICK“, mal „GLÜC“. Der Elektriker sagt, das sei Stimmung." }
          ] }
      ],
      figuren: ["manni"]
    },
    lagerhalle: {
      id: "lagerhalle", name: "Lagerhalle", art: "innen",
      platzhalter: "platzhalter-lager", bild: "",
      beschreibung: "Alte Regale, Kisten und Paletten, eine kaputte Lampe, Maschinen und eine Ratte mit eigenem Terminkalender.",
      nachbarn: { links: "bahnhofsviertel", rechts: null },
      pfeile: { links: "Bahnhofsviertel" },
      hotspots: [
        { id: "lager_regale", art: "mobiliar", x: 5, y: 27, w: 24, h: 43, name: "Alte Lagerregale",
          beschreibung: "Metallregale voller Kisten, Dosen und Dinge, die niemand mehr vermisst.",
          aktionen: [
            { text: "Regale durchsuchen", typ: "info", antwort: "Zwischen zwei Kisten liegt ein alter Kalender von 1998. Der Dezember ist komplett durchgestrichen." }
          ] },
        { id: "lager_kisten", art: "gegenstand", x: 34, y: 60, w: 22, h: 25, name: "Kisten und Paletten", kurz: "Kisten",
          beschreibung: "Eine Kiste steht offen, daneben stapeln sich Paletten mit Staubschicht.",
          aktionen: [
            { text: "Offene Kiste durchsuchen", typ: "finde", item: "taschenlampe", flag: "kiste_durchsucht",
              bedarf: { nichtFlag: "kiste_durchsucht" }, textBeiFlag: "Die Kiste ist leer – bis auf Krümel und ein schlechtes Gewissen." },
            { text: "Paletten zählen", typ: "info", antwort: "Sieben Paletten. Auf der obersten sitzt eine Taube und tut so, als würde sie mieten." }
          ] },
        { id: "lager_maschinen", art: "gegenstand", x: 72, y: 30, w: 20, h: 33, name: "Alte Maschinen",
          beschreibung: "Verstaubte Maschinen mit Schildern wie „Nicht anfassen“ und „Doch, aber dann wehe“.",
          aktionen: [
            { text: "Maschine inspizieren", typ: "info", antwort: "Auf einer steht „Modell 4 – funktioniert fast“. Der Startknopf fehlt, dafür ist ein Zettel mit „Start“ darauf geklebt." }
          ] },
        { id: "lager_nische", art: "tuer", x: 86, y: 46, w: 12, h: 34, name: "Verschlossene Nische", kurz: "Nische",
          beschreibung: "Eine schmale Nische hinter einem Vorhang aus Plastikplanen. Ohne Licht sieht man hier gar nichts.",
          bedarf: { item: "taschenlampe-an" },
          aktionen: [
            { text: "Nische öffnen", typ: "finde", item: "schluessel", flag: "nische_offen",
              bedarf: { nichtFlag: "nische_offen" }, textBeiFlag: "Die Nische ist leer. Nur der Staub hat sich einen neuen Platz gesucht." }
          ] }
      ],
      figuren: ["opi"],
      ambiente: ["ratte"]
    }
  };

  /* ---------------------------------------------------------------- Figuren */
  var FIGUREN = {
    roxy: {
      name: "Roxy", szene: "rotlichtviertel", x: 26, y: 43, w: 11.5, h: 48, farbe: "#e8397f",
      erscheinung: "Rotes Kleid, Leopardenmuster, Zigarettenhalter wie ein Zepter, Blick wie eine Preisliste.",
      beschreibung: "Kennt die Laterne, die Preise und jede Ausrede der Kundschaft. Arbeitet selbst auf der Straße.",
      dialog: "roxy_start", reaktionen: { neutral: "Sie mustert dich von oben bis unten.", freundlich: "Sie nickt dir zu.", misstrauisch: "Sie hebt eine Augenbraue." },
      aufgaben: ["Straßenarbeit", "Kundenhinweise"], beziehung: "neutral", bedarf: null
    },
    gerd: {
      name: "Gerd", szene: "rotlichtviertel", x: 60, y: 43, w: 11.5, h: 48, farbe: "#7c5cff",
      erscheinung: "Zu großer Mantel, Toupet zu hoch, Aktenkoffer mit Aufkleber „Diskret“.",
      beschreibung: "Zwielichtiger Immobilienvermittler. Steht vor der leeren Immobilie und wartet auf einen Dummen mit Geld.",
      dialog: "gerd_start", reaktionen: { neutral: "Er reibt sich die Hände.", freundlich: "Er grinst wie ein Rabatt.", misstrauisch: "Er schaut zur Seite." },
      aufgaben: ["Immobilienhinweis"], beziehung: "neutral", bedarf: null
    },
    bernd: {
      name: "Bernd", szene: "sexshop", x: 29, y: 26, w: 24, h: 35, farbe: "#f2a51a",
      erscheinung: "Weißes Tanktop, kräftige Arme, gelangweilter Blick hinter der Verkaufstheke.",
      beschreibung: "Betreibt den Sexshop. Verkauft Kondome und Waren, träumt aber davon, dass du den Laden übernimmst.",
      dialog: "bernd_start", reaktionen: { neutral: "Er putzt die Theke, obwohl sie sauber ist.", freundlich: "Er zwinkert.", misstrauisch: "Er versteckt eine Kiste unter der Theke." },
      aufgaben: ["Kondome", "Ladenübernahme"], beziehung: "neutral", bedarf: null
    },
    luna: {
      name: "Luna", szene: "cafe", x: 16, y: 32, w: 24, h: 48, farbe: "#5a8a7a",
      erscheinung: "Fleckige Schürze, Bleistift hinter dem Ohr, Lächeln wie mit Edding aufgemalt.",
      beschreibung: "Führt das Café Lila. Kennt jeden Gast und jeden Klatsch, der zwischen zwei Kaffeetassen passt.",
      dialog: "luna_start", reaktionen: { neutral: "Sie wischt einen Tisch, der schon sauber ist.", freundlich: "Sie hebt die Kaffeekanne.", misstrauisch: "Sie verschränkt die Arme." },
      aufgaben: ["Kaffee", "Botengang zu Herrn Petrov"], beziehung: "neutral", bedarf: null
    },
    schmitt: {
      name: "Herr Schmitt", szene: "cafe", x: 62, y: 70, w: 9, h: 26, farbe: "#17b3a3",
      erscheinung: "Anzug mit Fischgrätmuster, Aktentasche auf dem Schoß, Krawatte wie ein Fragezeichen.",
      beschreibung: "Ein Geschäftsmann, der zwischen Kuchen und Kaffeebechern völlig fehl am Platz wirkt.",
      dialog: "schmitt_start", reaktionen: { neutral: "Er rührt in einem leeren Becher.", freundlich: "Er richtet seine Krawatte.", misstrauisch: "Er klappt die Aktentasche zu." },
      aufgaben: ["Zahlenberatung (humorvoll)"], beziehung: "neutral", bedarf: null
    },
    ruby: {
      name: "Ruby", zusatz: "Vermittlung", szene: "cafe", x: 35, y: 34, w: 24, h: 44, farbe: "#c0392b", grafik: "ruby",
      erscheinung: "Rote Haare, rotes Kleid mit hellem Pelzkragen, Wimpern wie Preislisten und ein Blick, der Chancen sortiert.",
      beschreibung: "Stammgast im Café Lila und Vermittlerin für die gehobene Szene. Sie kennt Models, Begleitungen, zahlungskräftige Geschäftskunden, private Partys und exklusive Veranstaltungen.",
      dialog: "ruby_start", reaktionen: { neutral: "Sie winkt dich an ihren Tisch.", freundlich: "Sie hebt ihr Champagnerglas.", misstrauisch: "Sie mustert deinen Aufzug." },
      aufgaben: ["Vermittlung an die gehobene Szene"], beziehung: "neutral", bedarf: null
    },
    hempel: {
      name: "Frau Hempel", szene: "hotel", x: 33, y: 34, w: 10, h: 42, farbe: "#b97745",
      erscheinung: "Alte Rezeptionistin mit Lesebrille auf der Nase, Strickjacke und Schlüsselbund am Gürtel.",
      beschreibung: "Kennt das Hotel seit dreißig Jahren. Weiß, welche Zimmer es gibt – und welches offiziell nicht existiert.",
      dialog: "hempel_start", reaktionen: { neutral: "Sie blättert in einem Gästebuch von 1989.", freundlich: "Sie schiebt dir eine Tasse Tee rüber.", misstrauisch: "Sie mustert deine Schuhe." },
      aufgaben: ["Zimmer 13"], beziehung: "neutral", bedarf: null
    },
    sekretaerin: {
      name: "Sekretärin", szene: "buero", x: 13, y: 17, w: 38, h: 78, farbe: "#e8397f",
      erscheinung: "Blonde Sekretärin im pinken Top, am Schreibtisch sitzend, den Kopf auf die Hand gestützt.",
      beschreibung: "Die Sekretärin des Büros. Sie hat den Schreibtisch und den PC im Blick.",
      dialog: "sekretaerin_start", reaktionen: { neutral: "Sie sieht vom Schreibtisch auf.", freundlich: "Sie lächelt kurz.", misstrauisch: "Sie hebt eine Augenbraue." },
      aufgaben: [], beziehung: "neutral", bedarf: null
    },
    petrov: {
      name: "Herr Petrov", szene: "bahnhof", x: 1, y: 55, w: 45, h: 44, farbe: "#4b6b3a",
      erscheinung: "Sitzender Mann mit Kappe, grüner Jacke und Bierflasche auf der Bank.",
      beschreibung: "Reisender mit drei Stunden Verspätung, leerem Magen und einer Schwäche für Glücksmünzen.",
      dialog: "petrov_start", reaktionen: { neutral: "Er schaut auf die Anzeigetafel.", freundlich: "Er lächelt schwach.", misstrauisch: "Er hält seine Flasche fester." },
      aufgaben: ["Kaffee", "Glücksmünze"], beziehung: "neutral", bedarf: null
    },
    penny: {
      name: "Penny", szene: "bahnhofsviertel", x: 86.5, y: 29, w: 10, h: 27, farbe: "#ff7fae",
      erscheinung: "Bunte Jacke, Münzbeutel am Gürtel, misstrauischer Blick auf jede Hand mit Kleingeld.",
      beschreibung: "Sammelt verlorene Münzen rund um die Unterführung und kennt jede Abkürzung im Viertel.",
      dialog: "penny_start", reaktionen: { neutral: "Sie klimpert mit Münzen.", freundlich: "Sie zwinkert.", misstrauisch: "Sie hält ihren Beutel zu." },
      aufgaben: ["Hinweis auf die Unterführung"], beziehung: "neutral", bedarf: null
    },
    manni: {
      name: "Manni", szene: "spielhalle", x: 46, y: 45, w: 9, h: 37, farbe: "#7ef0d0",
      erscheinung: "Hemd mit Energie-Drink-Flecken, Münzrolle in der Hand, Blick klebt an den Automaten.",
      beschreibung: "Betreiber der Spielhalle. Hat schon jeden Automaten gesehen, aber noch keinen gewinnen sehen.",
      dialog: "manni_start", reaktionen: { neutral: "Er lauscht dem Blinken.", freundlich: "Er klopft einem Automaten aufs Blech.", misstrauisch: "Er verdeckt die Kasse." },
      aufgaben: ["Automatenhinweis"], beziehung: "neutral", bedarf: null
    },
    opi: {
      name: "Opi", szene: "lagerhalle", x: 58, y: 55, w: 9, h: 34, farbe: "#b9f1e8",
      erscheinung: "Schlosserkappe, Kopfpflaster, riesiger Schlüsselring und eine Taschenlampe am Gürtel – ohne Batterien.",
      beschreibung: "Bewacht die Lagerhalle seit dreißig Jahren. Seine Alarmanlage hat ihn schon zweimal ausgesperrt.",
      dialog: "opi_start", reaktionen: { neutral: "Er pfeift durch die Zähne.", freundlich: "Er hebt den Schraubenschlüssel.", misstrauisch: "Er rückt seine Kappe zurecht." },
      aufgaben: ["Hinweis auf die Nische"], beziehung: "neutral", bedarf: null
    }
  };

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
      text: "Frag nicht nach dem Preis, frag nach der Anzahlung! Aber im Ernst: Erst musst du dir die kleine private Unterkunft leisten. Alles Weitere steht im Haus-Tab unter Immobilien.",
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
      text: "Irgendwann gehört der Laden dir – aber erst brauchst du ein Büro und genug Kleingeld. Die Bedingungen stehen im Haus-Tab unter Sexshop.",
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
  function figurenImSzene(szeneId) {
    var out = [], s = sJetzt();
    for (var id in FIGUREN) {
      var f = FIGUREN[id];
      if (f.szene !== szeneId) continue;
      if (f.verfuegbar !== undefined) {
        var ok = typeof f.verfuegbar === "function" ? f.verfuegbar(s) : !!f.verfuegbar;
        if (!ok) continue;
      }
      if (f.bedarf && !bedarfOk(f.bedarf)) continue;
      out.push({ id: id, figur: f });
    }
    return out;
  }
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
    if (typ === "vermittlung") { oeffneVermittlung(); return { ok: true, text: "" }; }
    if (typ === "info") { oeffneMeldung(aktion.titel || "Notiz", aktion.antwort || aktion.text || "", []); render(); return { ok: true, text: "" }; }
    if (typ === "verwaltung") {
      schliessePanel();
      if (bruecke.verwaltung) bruecke.verwaltung(aktion.ziel || "haus");
      return { ok: true, text: "" };
    }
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

  function figurHtml(id, f, marker) {
    var bild = "";
    if (f.grafik && window.RG && RG.figur) {
      try { bild = '<span class="wf-bild wf-rg" aria-hidden="true">' + RG.figur(f.grafik, id) + '</span>'; } catch (e) { bild = ""; }
    }
    if (!bild && !marker) bild = '<span class="wf-bild" aria-hidden="true"><i class="wf-kopf"></i><i class="wf-koerper"></i></span>';
    var anzeige = f.name + (f.zusatz ? " · " + f.zusatz : "");
    return '<button type="button" class="welt-figur' + (marker ? ' figur-marker' : '') + (f.grafik ? ' figur-grafik' : '') + '" data-figur="' + esc(id) + '" style="left:' + f.x + '%;top:' + f.y +
      '%;width:' + f.w + '%;height:' + f.h + '%;--fig-farbe:' + esc(f.farbe || "#e8397f") + '" aria-label="' +
      esc(anzeige + ": " + f.erscheinung) + '">' + bild +
      '<span class="wf-name">' + esc(anzeige) + '</span>' +
      '<span class="welt-debugkoord">' + esc(id) + ' · ' + f.x + ',' + f.y + ' · ' + f.w + '×' + f.h + '</span></button>';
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
      '</b><button type="button" class="wd-zu" data-welt-panel-zu="1">Schließen</button></div>');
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
        teile.push('<button type="button" class="welt-knopf" data-welt-item-zu="1">Schließen</button>');
      }
      teile.push('</div></div>');
    }
    teile.push('</div>');
    return teile.join("");
  }

  function panelHtml() {
    if (dialog) {
      var d = DIALOGE[dialog.knoten];
      if (!d) { dialog = null; return ""; }
      var dFig = d.figur || dialog.figurId;
      var name = figurName(dFig);
      var fig = FIGUREN[dFig];
      var reaktion = fig && fig.reaktionen && fig.reaktionen[fig.beziehung || "neutral"] ? fig.reaktionen[fig.beziehung || "neutral"] : "";
      var opts = d.optionen || [];
      var dAvatar = (dFig === "ruby" && window.RG && RG.portrait) ? '<span class="wd-avatar" aria-hidden="true">' + RG.portrait("ruby", "ruby", "w") + '</span>' : '';
      var html = '<div class="wd-kopf"><div class="wd-wer">' + dAvatar + '<span class="wd-name">' + esc(name) + '</span></div>' +
        '<button type="button" class="wd-zu" data-welt-zu="1">Schließen</button></div>' +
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
    if (panel) {
      var html2 = '<div class="wd-kopf"><span class="wd-name">' + esc(panel.titel || "Interaktion") + '</span>' +
        '<button type="button" class="wd-zu" data-welt-zu="1">Schließen</button></div>' +
        '<p class="wd-text">' + esc(panel.text || "") + '</p>';
      if (invHinweis && panel.art === "hotspot") html2 += '<p class="wd-hinweis">' + esc(invHinweis) + '</p>';
      if (panel.aktionen && panel.aktionen.length) {
        html2 += '<div class="wd-optionen">';
        for (var j = 0; j < panel.aktionen.length; j++) {
          var a = panel.aktionen[j];
          if (a.einmal && flag(a.einmal)) continue;
          var ok2 = bedarfOk(a.bedarf);
          var cls2 = "wd-opt" + (a.typ === "kauf" || a.typ === "kondome" ? " kauf" : "") + (a.haupt ? " haupt" : "") + (!ok2 ? " gesperrt" : "");
          html2 += '<button type="button" class="' + cls2 + '" data-hotspot-aktion="' + j + '"' + (ok2 ? "" : " disabled") + '>' +
            esc(wert(a.text, sJetzt())) + (!ok2 ? ' <small>fehlt: ' + esc(bedarfText(a.bedarf)) + '</small>' : '') + '</button>';
        }
        html2 += '</div>';
      }
      return html2;
    }
    return "";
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
    for (var i = 0; i < sz.hotspots.length; i++) hotspots.push(hotspotHtml(sz.hotspots[i], s));
    var figs = figurenImSzene(szeneId);
    for (var f = 0; f < figs.length; f++) figuren.push(figurHtml(figs[f].id, figs[f].figur, !!sz.figurenMarker));
    var bild = sz.bild ? '<img class="welt-bild" src="' + esc(sz.bild) + '" alt="" draggable="false">' : '';
    var panelContent = panelHtml();
    var invCount = itemAnzahl("kondome");
    var invIds = Object.keys(w.inventar || {});
    for (var k = 0; k < invIds.length; k++) invCount += Math.max(0, Math.floor(zahl(w.inventar[invIds[k]], 0)));

    host.innerHTML =
      '<div class="welt-kopf">' +
        '<div class="welt-titel"><span class="welt-eyebrow">' + esc(sz.eyebrow || (sz.art === "strasse" ? "Straße" : "Innenraum")) + '</span>' +
          '<h2>' + esc(sz.name) + '</h2></div>' +
        '<div class="welt-kopf-rechts">' +
          '<span class="welt-chip">Bargeld <b data-welt-geld="1">' + esc(geldText(s.geld)) + '</b></span>' +
          '<button type="button" class="welt-knopf' + (debug ? ' aktiv' : '') + '" data-welt-debug="1" aria-pressed="' + (debug ? 'true' : 'false') + '">Hotspots ' + (debug ? 'an' : 'aus') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="welt-buehne' + (debug ? ' debug' : '') + (sz.bild ? ' mit-bild' : '') + (sz.bild && sz.bildBreite / sz.bildHoehe < 1 ? ' bild-hoch' : '') + (sz.bild && sz.bildBreite / sz.bildHoehe > 1.5 ? ' bild-breit' : '') + (sz.bildAusschnitt ? ' bild-' + esc(sz.bildAusschnitt) : '') + (sz.figurenStill ? ' figuren-still' : '') + (sz.hotspotsStill ? ' hotspots-still' : '') + '" data-welt-buehne="1">' +
        '<div class="welt-hintergrund ' + esc(sz.bild ? 'bild-rahmen' : (sz.platzhalter || '')) + '">' +
          (sz.bild ? '' : '<span class="welt-platzhalter-tag">Platzhalter · ' + esc(sz.name) + '</span>') +
        '</div>' +
        '<div class="welt-bildflaeche' + (sz.bild ? ' mit-bild' : '') + '" data-welt-bildflaeche="1">' +
          bild +
          ambienteHtml(sz) +
          '<div class="welt-hotspots">' + hotspots.join("") + '</div>' +
          '<div class="welt-figuren">' + figuren.join("") + '</div>' +
        '</div>' +
        pfeileHtml(sz) +
      '</div>' +
      '<div class="welt-dialog" id="weltDialog"' + (panelContent ? '' : ' hidden') + '>' + panelContent + '</div>' +
      '<div class="welt-leiste">' +
        '<button type="button" class="welt-inv-knopf" data-welt-inv="1" aria-expanded="' + (invOffen ? 'true' : 'false') + '">Inventar <b data-welt-inv-anzahl="1">' + invCount + '</b></button>' +
        '<span class="welt-hinweis" data-welt-hinweis="1">' + (invHinweis && !panel && !dialog ? esc(invHinweis) : 'Klicke auf Personen, Türen und Gegenstände.') + '</span>' +
        '<div class="welt-status" data-welt-status="1">' + statusHtml() + '</div>' +
      '</div>' +
      (invOffen ? inventarInhalt() : '');
    if (invOffen && invWahl && GEGENSTAENDE[invWahl] && GEGENSTAENDE[invWahl].bestand) {
      /* Kondome bleiben ein bestehender Vorrat; kein zweites Inventar. */
    }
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
    var sw = stage.clientWidth, sh = stage.clientHeight;
    if (sw < 10 || sh < 10) return;
    var iw = Math.max(1, zahl(sz.bildBreite, 1));
    var ih = Math.max(1, zahl(sz.bildHoehe, 1));
    if (iw / ih > 1.5 && sw >= 640) sw -= 104;
    var fit = Math.min(sw / iw, sh / ih);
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
    aktualisiereVermittlung();
  }

  /* ---------------------------------------------------------------- Binden */
  function gedrueckt(ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest("button, [data-welt-gehe]") : null;
    if (!el || el.disabled) return;
    var ziel = el.getAttribute("data-welt-gehe");
    if (ziel) { schliessePanel(); gehe(ziel); return; }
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
      if (res && res.ok && (a.typ === "gehe" || a.typ === "verwaltung" || a.typ === "info" || a.typ === "dialog")) return;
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
    stand: function () { return welt(); }
  });
})();

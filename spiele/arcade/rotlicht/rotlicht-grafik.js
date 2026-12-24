/* =====================================================================
   Rotlicht – Grafikbibliothek (Grafikstufe 7)

   Zweck: handgezeichnete, wiedererkennbare Figuren für Straße,
   Bordell, Laden, Schwarzmarkt, Studio und Aktionszentrale.
   Alles sind reine SVG-Formen, lokal in dieser Datei. Keine Bilder,
   keine externen Quellen, keine Animationen.

   Stufe 7: Gesichter mit Iris, Lidern, Brauen, Nasenflügeln, Lippen,
   Falten und Make-up; Körper mit Kragen, Knöpfen, Falten und Mustern;
   anonyme Figuren streuen deterministisch über mehrere Erscheinungen.

   Farben laufen über die vorhandenen CSS-Variablen (--pink, --gold,
   --flaeche, --bg2 …). Dadurch passen sich alle Szenen den drei
   Designs normal / maedchen / buben an, ohne eigene Farbkopien.

   Aufbau: Bausteine (Kopf, Figur, Szene) -> Kompositionen.
   Später ersetzbar: gleiche Funktionsnamen, gleiche Rückgabe (HTML).
   ===================================================================== */
(function (global) {
  "use strict";

  var SKIN = ["#f0c9a6", "#e0b189", "#c99465", "#a9744a", "#7d5233"];
  var HAAR = ["#2b1b12", "#5c3a22", "#8a5a2f", "#c9a25a", "#8d8d95", "#7a2f3a"];
  /* Kleidungsfarben für gewöhnliche Figuren: jeder Charakter bekommt
     über seine ID eine eigene Kombination aus Frisur und Farbe. */
  var KLEID = ["#8a4a6a", "#4a6a8a", "#6a8a4a", "#8a6a3a", "#6a4a8a", "#3a6a6a", "#8a5a4a", "#5a5a8a"];

  var P = {
    pink: "var(--pink,#ff3d8a)",
    gold: "var(--gold,#ffcf5c)",
    goldTief: "var(--gold-tief,#e0a52e)",
    ink: "var(--ink,#ffeaf3)",
    muted: "var(--muted,#c68dab)",
    flaeche: "var(--flaeche,rgba(38,10,26,.9))",
    flaecheHell: "var(--flaeche-hell,rgba(58,14,38,.92))",
    bg: "var(--bg,#0d0309)",
    bg2: "var(--bg2,#1a0713)",
    rand: "var(--rand,rgba(255,61,138,.3))",
    gut: "var(--gut,#7ef0b0)",
    schlecht: "var(--schlecht,#ff7b7b)",
    dunkel: "#1a0e16"
  };

  function zahl(v, ersatz) {
    var n = Number(v);
    return isFinite(n) ? n : (ersatz || 0);
  }

  /* Streuwert aus einer ID: gleiche Figur sieht immer gleich aus. */
  function streu(id) {
    var s = String(id || "gast"), x = 0;
    for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) % 9973;
    return x;
  }

  /* ------------------------------------------------------------ Figuren
     art: spieler, gast, omi, opi, bernd, rico, biker, crew, kunde, chef
     Jede Art hat eigene Kleidung, Haare und Accessoires, damit die
     Silhouetten auch klein unterscheidbar bleiben. */
  var ART = {
    spieler: { kleid: P.pink, haar: 0, kette: true },
    gast:    { kleid: P.muted, haar: -1 },
    kunde:   { kleid: "#5a5470", haar: -1, mantel: true },
    omi:     { kleid: "#8d6a86", haar: 2, schuerze: true, gebueckt: true, frisur: "#b9b6c4", besen: true },
    opi:     { kleid: "#4d5a68", haar: 4, bart: "#c9c6d2", kappe: "#3a4652", weste: true, pflaster: true },
    bernd:   { kleid: "#3f6b4f", haar: 0, kappe: "#2f4a38", bart: "#6b4a2f", bauch: true, schuerze: "#d9d3c4" },
    rico:    { kleid: "#7a2f5a", haar: 5, brille: true, kette: P.gold, offen: true },
    biker:   { kleid: "#2f3a48", haar: 0, weste: true, patch: true, bart: "#3a2a20" },
    crew:    { kleid: "#4a4f66", haar: 0, kappe: "#2a2d3d", kopfhoerer: true },
    chef:    { kleid: "#2b2230", haar: 1, kette: P.gold, weste: true, brille: true },
    mieterin:{ kleid: "#8a4a6a", haar: 1 },
    personal: { kleid: "#8a4a6a", haar: -1, schuerze: true, ausweis: true },
    veranstalter: { kleid: "#3a3a46", haar: -1, kette: P.gold, ausweis: true },
    filmstar:{ kleid: P.gold, haar: 3, kette: P.gold }
  };

  /* Feste Personen: [Frisur, Haarfarbe, Hautton, Kleidung, Zusatz].
     Damit sieht jede Figur unabhängig von der Streuung immer gleich aus. */
  /* Feste Personen. Jede Zeile ist eine eigene Erscheinung:
     h  Frisur (0 kurz, 1 lang, 2 Dutt, 3 Zöpfe, 4 Geheimratsecken, 5 Tolle,
        6 Irokese, 7 Topfhaarschnitt, 8 Dauerwelle, 9 Glatze mit Resthaar,
        10 Afro, 11 Pferdeschwanz)
     f  Haarfarbe, s Hautton (Index in SKIN), k Kleidung
     x  Requisiten und Eigenheiten (Platzliste, siehe kopf/gFigur)
     fm Gesichtsform (0 oval, 1 lang, 2 eckig, 3 Herz, 4 schweres Kinn, 5 rund)
     bd Körperbau (0 normal, 1 dick, 2 dünn, 3 breit, 4 klein, 5 kurvig)
     ps Haltung (0 steht, 1 Hand in der Hüfte, 2 Arme verschränkt,
        3 stolz, 4 Hände in den Taschen, 5 gebeugt/fertig)
     md Mund (0 neutral, 1 Grinsen, 2 Schmollmund, 3 schief, 4 offen,
        5 volle Lippen) */
  var PERSONEN = {
    /* --- die 39 Gesichter des Hauses ---------------------------------- */
    mia:      {h:11,f:"#8a5a2f",s:1,k:"#e08aa8",x:"kaffee weit sommersprossen",fm:0,bd:4,ps:4,md:1},
    robby:    {h:0, f:"#5c3a22",s:2,k:"#4a6a8a",x:"kappe schnauzer werkzeug pflaster",fm:4,bd:3,ps:0,md:3},
    luna:     {h:1, f:"#1f1f24",s:0,k:"#3a2230",x:"muede goth schminke ohrringe zigarette",fm:1,bd:2,ps:5,md:2},
    kalle:    {h:4, f:"#2b1b12",s:3,k:"#2f3a48",x:"kette tattoo pflaster zorn",fm:2,bd:3,ps:2,md:0},
    roxy:     {h:2, f:"#e8d38a",s:1,k:"#b03a6a",x:"leopard wimpern muttermal schminke",fm:3,bd:5,ps:1,md:5},
    sina:     {h:2, f:"#3a2a1a",s:2,k:"#7a8a6a",x:"schuerze ohrringe muede",fm:0,bd:5,ps:0,md:0},
    bella:    {h:7, f:"#4a2a1a",s:1,k:"#4a4f66",x:"kopfhoerer brille zorn ausweis",fm:1,bd:0,ps:1,md:0},
    amir:     {h:0, f:"#2b1b12",s:3,k:"#5a4a3a",x:"kappe sonnenbrille schnauzer ausweis",fm:4,bd:0,ps:4,md:1},
    nina:     {h:11,f:"#2b1b12",s:2,k:"#8a2f4a",x:"kopfhoerer schminke ohrringe",fm:3,bd:5,ps:1,md:5},
    kessler:  {h:2, f:"#8d8d95",s:0,k:"#40506b",x:"brille zorn ausweis falten ohrringe",fm:2,bd:2,ps:2,md:3},
    marco:    {h:5, f:"#2b1b12",s:2,k:"#6a4a8a",x:"fliege weste schnauzer schuettler",fm:0,bd:0,ps:3,md:1},
    yara:     {h:8, f:"#1f1f24",s:0,k:"#3a2230",x:"wimpern goth schminke peitsche korsett",fm:2,bd:5,ps:3,md:5},
    stella:   {h:11,f:"#d8b45a",s:1,k:"#c92a63",x:"handy schminke zorn",fm:3,bd:3,ps:1,md:1},
    brandt:   {h:5, f:"#5c3a22",s:1,k:"#40506b",x:"brille ziegenbart krawatte aktentasche",fm:1,bd:0,ps:3,md:1},
    lola:     {h:10,f:"#d8b45a",s:1,k:"#c92a63",x:"feder wimpern schminke",fm:3,bd:5,ps:3,md:5},
    carla:    {h:7, f:"#7a4a2a",s:1,k:"#2f3a48",x:"kopfhoerer zorn ausweis",fm:2,bd:2,ps:2,md:3},
    tarik:    {h:9, f:"#2b1b12",s:4,k:"#2f3a48",x:"vollbart narbe ohrringe",fm:2,bd:3,ps:2,md:0},
    gloria:   {h:6, f:"#c9a25a",s:0,k:"#8a6a3a",x:"sonnenbrille leopard zigarette pelz",fm:3,bd:2,ps:1,md:3},
    vivien:   {h:10,f:"#d8b45a",s:1,k:"#8a2f4a",x:"pelz schminke ohrringe glas",fm:3,bd:5,ps:1,md:5},
    gerd:     {h:9, f:"#8d8d95",s:2,k:"#8a6a3a",x:"zigarre kette schweiss schlabber goldzahn falten",fm:4,bd:1,ps:3,md:1},
    sven:     {h:4, f:"#5c3a22",s:1,k:"#3a3a46",x:"barett schal kamera",fm:1,bd:2,ps:5,md:2},
    family:   {h:4, f:"#2b1b12",s:0,k:"#3a3a46",x:"sonnenbrille krawatte aktentasche ohrringe",fm:0,bd:0,ps:2,md:0},
    rouge:    {h:2, f:"#c9c6d2",s:0,k:"#7a2f3a",x:"pelz zigarette krone schminke falten",fm:3,bd:5,ps:3,md:5},
    omi:      {h:2, f:"#c9c6d2",s:0,k:"#8d6a86",x:"schuerze besen brille muttermal falten",fm:4,bd:4,ps:5,md:2},
    opi:      {h:4, f:"#c9c6d2",s:0,k:"#4d5a68",x:"kappe schnauzer stock pflaster falten",fm:4,bd:2,ps:5,md:3},
    kevin:    {h:0, f:"#b57a4a",s:1,k:"#4a6a8a",x:"kappe pickel ausweis hochwasser",fm:0,bd:2,ps:4,md:4},
    paule:    {h:0, f:"#5c3a22",s:2,k:"#6a8a4a",x:"pflaster kleeblatt schweiss mono",fm:4,bd:2,ps:0,md:4},
    hilde:    {h:2, f:"#a2643a",s:1,k:"#7a5a8a",x:"muede kaffee ausweis falten",fm:4,bd:0,ps:5,md:2},
    bo:       {h:5, f:"#2b1b12",s:2,k:"#3a6a6a",x:"schweiss krawatte muede",fm:1,bd:2,ps:5,md:4},
    desiree:  {h:10,f:"#7a2f3a",s:2,k:"#c92a63",x:"schal schminke wimpern muede",fm:3,bd:0,ps:1,md:4},
    nele:     {h:11,f:"#d8b45a",s:0,k:"#6a8a4a",x:"weit hoch sommersprossen",fm:0,bd:0,ps:0,md:4},
    knuth:    {h:4, f:"#8d8d95",s:0,k:"#6a6a3a",x:"brille muenze zorn falten",fm:1,bd:2,ps:3,md:2},
    werner:   {h:4, f:"#8d8d95",s:1,k:"#3f6b8a",x:"aluhut schnauzer telefon falten",fm:2,bd:0,ps:2,md:3},
    juergen:  {h:4, f:"#5c3a22",s:2,k:"#2f3a48",x:"vollbart flasche",fm:4,bd:1,ps:5,md:4},
    enzo:     {h:5, f:"#1f1f24",s:1,k:"#7a2f5a",x:"offen kette rose zwinkern",fm:0,bd:0,ps:3,md:1},
    rico:     {h:5, f:"#1f1f24",s:1,k:"#7a2f5a",x:"sonnenbrille pelz kette handy",fm:3,bd:2,ps:1,md:1},
    kalt:     {h:7, f:"#e8e8f0",s:0,k:"#e8e8f0",x:"sonnenbrille schminke aktentasche",fm:2,bd:2,ps:2,md:3},
    jeanluc:  {h:5, f:"#6a4a2a",s:3,k:"#d8b45a",x:"sonnenbrille halstuch koffer kette",fm:3,bd:0,ps:3,md:1},
    winkel:   {h:4, f:"#8d8d95",s:0,k:"#3a3a46",x:"kittel stethoskop ziegenbart brille aktentasche",fm:1,bd:0,ps:3,md:1},

    /* --- die 11 Stammcrew-Mitglieder ohne bisheriges Porträt ---------- */
    ruby:     {h:1, f:"#c0392b",s:1,k:"#b03a6a",x:"pelz muttermal wimpern schminke",fm:3,bd:5,ps:1,md:5},
    bea:      {h:11,f:"#2b1b12",s:2,k:"#4a6a8a",x:"pfeife ausweis zorn",fm:2,bd:3,ps:3,md:0},
    krueger:  {h:2, f:"#8d8d95",s:0,k:"#6a5a4a",x:"brille akten zorn falten ohrringe",fm:4,bd:2,ps:2,md:3},
    ali:      {h:4, f:"#2b1b12",s:4,k:"#2f3a48",x:"kappe sonnenbrille schnauzer handschuhe",fm:4,bd:0,ps:4,md:0},
    bohne:    {h:9, f:"#8d8d95",s:1,k:"#3a3a46",x:"brille fliege aktentasche",fm:2,bd:1,ps:5,md:1},
    steffi:   {h:7, f:"#d8b45a",s:1,k:"#c92a63",x:"kopfhoerer handy schminke",fm:3,bd:0,ps:1,md:1},
    conny:    {h:10,f:"#7a4a2a",s:1,k:"#8a4a6a",x:"brille schminke akten ohrringe",fm:1,bd:5,ps:3,md:3},
    glanz:    {h:4, f:"#c9c6d2",s:0,k:"#c9c6d2",x:"sonnenbrille glitzer mikrofon",fm:0,bd:2,ps:3,md:1},
    guenther: {h:4, f:"#c9c6d2",s:1,k:"#e8e4dc",x:"sonnenbrille zigarre kette schweiss schlabber",fm:5,bd:1,ps:3,md:4},
    concierge:{h:5, f:"#2b1b12",s:1,k:"#e8e8f0",x:"fliege handschuhe tablett",fm:1,bd:2,ps:2,md:1},
    filz:     {h:5, f:"#5c3a22",s:2,k:"#3a3a46",x:"krawatte glas zigarre zylinder",fm:2,bd:0,ps:3,md:1},

    /* --- der Mann am Grill ------------------------------------------- */
    bernd:    {h:4, f:"#6b4a2f",s:2,k:"#3f6b4f",x:"kappe schnauzer schuerze schweiss spatel falten",fm:4,bd:1,ps:3,md:1}
  };

  function artDaten(art, id, g) {
    var bekannt = !!ART[art];
    var a = ART[art] || ART.gast;
    var s = streu(id);
    var cfg = {};
    if (!bekannt || art === "gast") cfg.kleid = KLEID[s % KLEID.length];
    for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) cfg[k] = a[k];
    var person = PERSONEN[id];
    if (person) {
      cfg.haar = person.h;
      cfg.haarFarbe = person.f;
      cfg.skin = SKIN[person.s];
      cfg.kleid = person.k;
      cfg.form = person.fm || 0;
      cfg.body = person.bd || 0;
      cfg.pose = person.ps || 0;
      cfg.mund = person.md || 0;
      cfg.extra = person.x || "";
      cfg.seed = s;
      cfg.auge = AUGEN[id] || ["#5f7a5a", "#6a5a3a", "#4a6a8a", "#7a5a3a"][s % 4];
      if (id === "omi" || id === "winkel" || id === "krueger" || id === "knuth" || id === "kessler") cfg.brilleRund = true;
      var extra = cfg.extra;
      if (hat(extra, "kappe") && !cfg.kappe) cfg.kappe = "#2a2d3d";
      if (hat(extra, "schuerze") && !cfg.schuerze) cfg.schuerze = "#d9d3c4";
      if (hat(extra, "kette") && !cfg.kette) cfg.kette = P.gold;
      if (hat(extra, "brille")) cfg.brille = true;
      if (hat(extra, "kopfhoerer")) cfg.kopfhoerer = true;
      if (hat(extra, "pflaster")) cfg.pflaster = true;
      if (hat(extra, "ausweis")) cfg.ausweis = true;
      if (hat(extra, "offen")) cfg.offen = true;
      if (hat(extra, "weste")) cfg.weste = true;
      if (hat(extra, "bart")) cfg.bart = cfg.haarFarbe;
      return cfg;
    }

    /* Anonyme Figuren: dieselbe ID ergibt immer dieselbe Person, aber
       verschiedene IDs sind wirklich verschiedene Erscheinungen. */
    cfg.skin = SKIN[s % SKIN.length];
    cfg.haarFarbe = cfg.frisur || HAAR[(s + art.length * 3) % HAAR.length];
    cfg.seed = s;
    cfg.variante = s % 4;
    cfg.muster = s % 4;
    cfg.auge = ["#4a5a3a", "#6a5a3a", "#4a6a8a", "#7a5a3a", "#5a5a6a", "#5f7a5a"][(s >> 5) % 6];
    var weiblich = art === "mieterin" || art === "personal" || g === "w" || (g !== "m" && (s % 3) === 0);
    var formen = [0, 1, 2, 3, 4, 5];
    var koerper = [0, 1, 2, 3, 4, 5];
    var posen = [0, 1, 2, 3, 4, 5];
    var muender = [0, 1, 2, 3, 4, 5];
    if (art === "biker") {
      formen = [2, 4, 0, 5]; koerper = [3, 1, 0, 2]; posen = [0, 1, 2, 4]; muender = [0, 1, 3, 4];
    } else if (art === "crew") {
      formen = [0, 1, 2, 5]; koerper = [0, 2, 3, 1]; posen = [0, 1, 4, 2]; muender = [0, 1, 3, 5];
    } else if (art === "veranstalter") {
      formen = [0, 1, 2, 4]; koerper = [1, 0, 3, 2]; posen = [3, 0, 1, 2]; muender = [1, 0, 3, 5];
    } else if (art === "kunde") {
      formen = [0, 1, 4, 5, 2]; koerper = [0, 1, 2, 4, 5]; posen = [0, 4, 2, 1, 5]; muender = [0, 1, 2, 4, 3];
    } else if (art === "personal" || art === "mieterin") {
      formen = [0, 3, 5, 2, 1]; koerper = [0, 2, 5, 1, 4]; posen = [0, 1, 4, 2, 5]; muender = [0, 1, 2, 5, 3];
    }
    cfg.form = formen[s % formen.length];
    cfg.body = koerper[(s >> 2) % koerper.length];
    cfg.pose = posen[(s >> 4) % posen.length];
    cfg.mund = muender[(s >> 6) % muender.length];

    if (cfg.haar < 0) {
      if (weiblich) cfg.haar = [1, 1, 2, 3, 8, 11][s % 6];
      else cfg.haar = [0, 0, 5, 4, 9, 7][(s >> 3) % 6];
    } else if (weiblich && cfg.haar < 2) {
      cfg.haar = [1, 2, 3, 11][s % 4];
    }
    if (!weiblich && (s % 9) === 0) cfg.bart = cfg.haarFarbe;
    if (weiblich) cfg.bart = null;

    var gesicht = ["pickel", "falten", "sommersprossen", "schminke", "ohrringe", "narbe", "pflaster", "muede", "zorn", "weit", "zwinkern", "mono", "hakennase", "stupsnase", "kartoffelnase", "brechnase", "muttermal", "schweiss"];
    var klamotten = ["krawatte", "fliege", "schal", "kette", "handschuhe", "hochwasser", "ausweis", "tattoo", "zigarette", "pfeife", "glas"];
    var ex = [];
    function nimm(wahl) {
      var hals = wahl === "krawatte" || wahl === "fliege" || wahl === "schal";
      if (hals && (ex.indexOf("krawatte") >= 0 || ex.indexOf("fliege") >= 0 || ex.indexOf("schal") >= 0)) return;
      if (ex.indexOf(wahl) < 0) ex.push(wahl);
    }
    if (art === "biker") { nimm((s % 2) ? "kappe" : "sonnenbrille"); nimm("bart"); nimm("tattoo"); nimm(["flasche", "werkzeug", "zigarette", "handschuhe"][s % 4]); }
    if (art === "crew") { nimm("kopfhoerer"); nimm((s % 2) ? "ausweis" : "pflaster"); nimm("kappe"); nimm(["kamera", "mikrofon", "tablett", "handy"][s % 4]); }
    if (art === "veranstalter") { nimm((s % 2) ? "krawatte" : "fliege"); nimm("ausweis"); nimm("kette"); nimm(["mikrofon", "tablett", "handy"][s % 3]); }
    if (art === "kunde") { nimm((s % 3) ? "krawatte" : "schal"); nimm("mantel"); nimm(["koffer", "aktentasche", "handy", "glas"][s % 4]); }
    if (art === "personal") { nimm("schuerze"); nimm("ausweis"); nimm("ohrringe"); nimm(["tablett", "kaffee", "handschuhe"][s % 3]); }
    if (art === "mieterin") { nimm("schuerze"); nimm("ohrringe"); nimm(["muenze", "handy", "kaffee"][s % 3]); }
    for (var gi = 0; gi < 2; gi++) nimm(gesicht[(s + gi * 7) % gesicht.length]);
    nimm(klamotten[(s >> 3) % klamotten.length]);
    if ((s % 3) === 0) nimm(klamotten[(s >> 5) % klamotten.length]);
    cfg.extra = ex.join(" ");
    if (hat(cfg.extra, "kappe") && !cfg.kappe) cfg.kappe = ["#2a2d3d", "#3a3a46", "#4a3a2a"][s % 3];
    if (hat(cfg.extra, "schuerze") && !cfg.schuerze) cfg.schuerze = ["#d9d3c4", "#c9b8a0", "#e8e4dc"][s % 3];
    if (hat(cfg.extra, "kette") && !cfg.kette) cfg.kette = P.gold;
    if (hat(cfg.extra, "pflaster")) cfg.pflaster = true;
    if (hat(cfg.extra, "brille")) cfg.brille = true;
    if (hat(cfg.extra, "kopfhoerer")) cfg.kopfhoerer = true;
    if (hat(cfg.extra, "ausweis")) cfg.ausweis = true;
    if (hat(cfg.extra, "offen")) cfg.offen = true;
    if (hat(cfg.extra, "weste")) cfg.weste = true;
    if (art === "gast" || art === "kunde" || art === "personal" || art === "veranstalter" || art === "mieterin") {
      cfg.kleid = KLEID[(s + (art === "kunde" ? 2 : art === "veranstalter" ? 4 : 0)) % KLEID.length];
    }
    return cfg;
  }

  function hat(s, t) {
    return String(s || "").indexOf(t) >= 0;
  }

  function elli(x0, y0, rx0, ry0, fill, op, rot) {
    return "<ellipse cx='" + x0 + "' cy='" + y0 + "' rx='" + rx0 + "' ry='" + ry0 + "' fill='" + fill + "'" +
      (op == null ? "" : " opacity='" + op + "'") +
      (rot ? " transform='rotate(" + rot + " " + x0 + " " + y0 + ")'" : "") + "/>";
  }

  /* Augenfarbe je festem Gesicht; anonyme Figuren bekommen sie aus der ID. */
  var AUGEN = {
    roxy: "#5f8a62", luna: "#8a8a92", gerd: "#4a3826", omi: "#6a8a9a",
    winkel: "#5a7a6a", bernd: "#5a442a", mia: "#6a7a4a", robby: "#4a5a6a",
    kalle: "#3a4a5a", sina: "#5a6a4a", bella: "#4a5a6a", amir: "#4a3a2a",
    nina: "#6a4a3a", kessler: "#5a6a7a", marco: "#4a5a4a", yara: "#3a2a3a",
    stella: "#5a7a6a", brandt: "#4a5a6a", lola: "#6a5a2a", carla: "#4a5a6a",
    tarik: "#3a2a1a", gloria: "#5a7a6a", vivien: "#5a4a3a", sven: "#4a5a6a",
    family: "#4a4a5a", rouge: "#5a6a7a", opi: "#5a6a7a", kevin: "#4a6a8a",
    paule: "#4a5a3a", hilde: "#5a6a7a", bo: "#4a5a5a", desiree: "#5a4a3a",
    nele: "#5a7a5a", knuth: "#4a5a6a", werner: "#4a5a5a", juergen: "#4a3a2a",
    enzo: "#3a2a1a", rico: "#3a2a1a", kalt: "#6a7a8a", jeanluc: "#5a4a2a",
    ruby: "#5a6a4a", bea: "#3a4a3a", krueger: "#5a6a6a", ali: "#3a2a1a",
    bohne: "#4a5a6a", steffi: "#5a7a6a", conny: "#5a4a3a", glanz: "#5a6a7a",
    guenther: "#4a5a5a", concierge: "#4a4a3a", filz: "#4a3a2a"
  };

  function kopf(cfg, cx, cy, r) {
    var fm = cfg.form || 0;
    var FX = [1, 0.86, 0.98, 1.03, 1.0, 1.08];
    var FY = [1, 1.08, 1, 0.98, 0.96, 0.94];
    var rx = r * (FX[fm] || 1), ry = r * (FY[fm] || 1);
    var hf = cfg.haarFarbe || "#5c3a22", sk = cfg.skin || "#e0b189";
    var ex = cfg.extra || "", h = cfg.haar == null ? 0 : cfg.haar;
    var seed = cfg.seed || 0;
    var dk = P.dunkel;
    var t = [];
    var i, x, y, w;

    var jw = [0.62, 0.5, 0.7, 0.46, 0.8, 0.68][fm] || 0.62;
    var chin = [0.1, 0.18, 0.06, 0.22, 0.02, 0.1][fm] || 0.1;

    function ell(x0, y0, rx0, ry0, fill, op, rot) {
      return "<ellipse cx='" + x0 + "' cy='" + y0 + "' rx='" + rx0 + "' ry='" + ry0 + "' fill='" + fill + "'" +
        (op == null ? "" : " opacity='" + op + "'") +
        (rot ? " transform='rotate(" + rot + " " + x0 + " " + y0 + ")'" : "") + "/>";
    }
    function pfad(d, fill, stroke, sw, op) {
      return "<path d='" + d + "' fill='" + (fill || "none") + "'" +
        (stroke ? " stroke='" + stroke + "' stroke-width='" + sw + "' stroke-linecap='round' stroke-linejoin='round'" : "") +
        (op == null ? "" : " opacity='" + op + "'") + "/>";
    }
    function linie(d, col, sw, op) {
      return "<path d='" + d + "' fill='none' stroke='" + col + "' stroke-width='" + sw +
        "' stroke-linecap='round' stroke-linejoin='round'" + (op == null ? "" : " opacity='" + op + "'") + "/>";
    }

    /* Haare hinter dem Kopf: breite Masse, Strähnen, kein Rechteck-Helm. */
    if (h === 1) {
      t.push(pfad("M" + (cx - rx * 0.98) + "," + (cy - ry * 0.55) +
        " C" + (cx - rx * 1.28) + "," + (cy - ry * 0.05) + " " + (cx - rx * 1.18) + "," + (cy + ry * 0.82) +
        " " + (cx - rx * 0.92) + "," + (cy + ry * 1.22) +
        " L" + (cx - rx * 0.62) + "," + (cy + ry * 1.02) + " L" + (cx - rx * 0.72) + "," + (cy - ry * 0.18) + " Z", hf));
      t.push(pfad("M" + (cx + rx * 0.98) + "," + (cy - ry * 0.55) +
        " C" + (cx + rx * 1.28) + "," + (cy - ry * 0.05) + " " + (cx + rx * 1.18) + "," + (cy + ry * 0.82) +
        " " + (cx + rx * 0.92) + "," + (cy + ry * 1.22) +
        " L" + (cx + rx * 0.62) + "," + (cy + ry * 1.02) + " L" + (cx + rx * 0.72) + "," + (cy - ry * 0.18) + " Z", hf));
      t.push(linie("M" + (cx - rx * 1.06) + "," + (cy + ry * 0.2) + " Q" + (cx - rx * 1.12) + "," + (cy + ry * 0.72) +
        " " + (cx - rx * 0.88) + "," + (cy + ry * 1.02), "#fff", r * 0.035, 0.14));
      t.push(linie("M" + (cx + rx * 1.06) + "," + (cy + ry * 0.2) + " Q" + (cx + rx * 1.12) + "," + (cy + ry * 0.72) +
        " " + (cx + rx * 0.88) + "," + (cy + ry * 1.02), "#fff", r * 0.035, 0.14));
    } else if (h === 2) {
      t.push(ell(cx + rx * 0.04, cy - ry * 1.08, rx * 0.5, ry * 0.34, hf));
      t.push(ell(cx + rx * 0.02, cy - ry * 1.2, rx * 0.34, ry * 0.2, hf));
      t.push(linie("M" + (cx - rx * 0.3) + "," + (cy - ry * 1.2) + " Q" + cx + "," + (cy - ry * 1.4) +
        " " + (cx + rx * 0.3) + "," + (cy - ry * 1.22), "#fff", r * 0.035, 0.16));
    } else if (h === 3) {
      t.push(pfad("M" + (cx - rx * 1.02) + "," + (cy - ry * 0.4) + " Q" + (cx - rx * 1.22) + "," + (cy + ry * 0.8) +
        " " + (cx - rx * 0.96) + "," + (cy + ry * 1.5) + " L" + (cx - rx * 0.64) + "," + (cy + ry * 1.34) +
        " Q" + (cx - rx * 0.72) + "," + (cy + ry * 0.6) + " " + (cx - rx * 0.7) + "," + (cy - ry * 0.3) + " Z", hf));
      t.push(pfad("M" + (cx + rx * 1.02) + "," + (cy - ry * 0.4) + " Q" + (cx + rx * 1.22) + "," + (cy + ry * 0.8) +
        " " + (cx + rx * 0.96) + "," + (cy + ry * 1.5) + " L" + (cx + rx * 0.64) + "," + (cy + ry * 1.34) +
        " Q" + (cx + rx * 0.72) + "," + (cy + ry * 0.6) + " " + (cx + rx * 0.7) + "," + (cy - ry * 0.3) + " Z", hf));
      for (i = 0; i < 4; i++) {
        t.push(ell(cx - rx * 0.82, cy + ry * (0.35 + i * 0.28), rx * 0.18, ry * 0.14, hf));
        t.push(ell(cx + rx * 0.82, cy + ry * (0.35 + i * 0.28), rx * 0.18, ry * 0.14, hf));
      }
    } else if (h === 8) {
      var wk = [[-0.78, -0.82], [-0.28, -1.02], [0.28, -1.02], [0.78, -0.82], [-0.94, -0.32], [0.94, -0.32], [-0.72, 0.4], [0.72, 0.4]];
      for (i = 0; i < wk.length; i++) t.push(ell(cx + rx * wk[i][0], cy + ry * wk[i][1], r * 0.3, r * 0.34, hf));
    } else if (h === 10) {
      t.push(ell(cx, cy - ry * 0.18, rx * 1.24, ry * 1.02, hf));
      t.push(ell(cx - rx * 0.92, cy + ry * 0.12, rx * 0.36, ry * 0.5, hf));
      t.push(ell(cx + rx * 0.92, cy + ry * 0.12, rx * 0.36, ry * 0.5, hf));
    } else if (h === 11) {
      t.push(pfad("M" + (cx + rx * 0.86) + "," + (cy - ry * 0.72) +
        " C" + (cx + rx * 1.55) + "," + (cy - ry * 0.5) + " " + (cx + rx * 1.52) + "," + (cy + ry * 0.8) +
        " " + (cx + rx * 1.02) + "," + (cy + ry * 1.02) +
        " Q" + (cx + rx * 0.86) + "," + (cy + ry * 0.56) + " " + (cx + rx * 0.86) + "," + (cy - ry * 0.1) + " Z", hf));
      t.push(linie("M" + (cx + rx * 1.2) + "," + (cy - ry * 0.34) + " Q" + (cx + rx * 1.34) + "," + (cy + ry * 0.28) +
        " " + (cx + rx * 1.02) + "," + (cy + ry * 0.84), "#fff", r * 0.04, 0.15));
    }

    /* Ohren mit Helix und Läppchen. */
    var earY = cy + ry * 0.12;
    t.push(pfad("M" + (cx - rx * 0.93) + "," + (earY - r * 0.12) +
      " C" + (cx - rx * 1.18) + "," + (earY - r * 0.2) + " " + (cx - rx * 1.2) + "," + (earY + r * 0.18) +
      " " + (cx - rx * 1.02) + "," + (earY + r * 0.26) +
      " Q" + (cx - rx * 0.92) + "," + (earY + r * 0.3) + " " + (cx - rx * 0.88) + "," + (earY + r * 0.12) + " Z", sk, dk, r * 0.035, 0.55));
    t.push(pfad("M" + (cx + rx * 0.93) + "," + (earY - r * 0.12) +
      " C" + (cx + rx * 1.18) + "," + (earY - r * 0.2) + " " + (cx + rx * 1.2) + "," + (earY + r * 0.18) +
      " " + (cx + rx * 1.02) + "," + (earY + r * 0.26) +
      " Q" + (cx + rx * 0.92) + "," + (earY + r * 0.3) + " " + (cx + rx * 0.88) + "," + (earY + r * 0.12) + " Z", sk, dk, r * 0.035, 0.55));
    t.push(linie("M" + (cx - rx * 1.03) + "," + (earY - r * 0.04) + " Q" + (cx - rx * 1.08) + "," + (earY + r * 0.08) +
      " " + (cx - rx * 0.98) + "," + (earY + r * 0.12), "#8a4a3a", r * 0.025, 0.4));
    t.push(linie("M" + (cx + rx * 1.03) + "," + (earY - r * 0.04) + " Q" + (cx + rx * 1.08) + "," + (earY + r * 0.08) +
      " " + (cx + rx * 0.98) + "," + (earY + r * 0.12), "#8a4a3a", r * 0.025, 0.4));

    /* Kopf: Kiefer, Wangen, Kinn – kein perfektes Oval. */
    var hp = "M" + (cx - rx) + "," + (cy - ry * 0.12) +
      " C" + (cx - rx) + "," + (cy - ry * 0.82) + " " + (cx - rx * 0.52) + "," + (cy - ry * 1.04) + " " + cx + "," + (cy - ry * 1.04) +
      " C" + (cx + rx * 0.52) + "," + (cy - ry * 1.04) + " " + (cx + rx) + "," + (cy - ry * 0.82) + " " + (cx + rx) + "," + (cy - ry * 0.12) +
      " C" + (cx + rx) + "," + (cy + ry * 0.32) + " " + (cx + rx * 0.8) + "," + (cy + ry * 0.62) + " " + (cx + rx * jw) + "," + (cy + ry * 0.9) +
      " C" + (cx + rx * 0.36) + "," + (cy + ry * (1.0 + chin)) + " " + (cx - rx * 0.36) + "," + (cy + ry * (1.0 + chin)) + " " + (cx - rx * jw) + "," + (cy + ry * 0.9) +
      " C" + (cx - rx * 0.8) + "," + (cy + ry * 0.62) + " " + (cx - rx) + "," + (cy + ry * 0.32) + " " + (cx - rx) + "," + (cy - ry * 0.12) + " Z";
    t.push(pfad(hp, sk, dk, r * 0.045, 0.6));

    /* Wangen und Kinn: weiche Schatten, warme Lichter. */
    t.push(ell(cx - rx * 0.62, cy + ry * 0.28, rx * 0.24, ry * 0.2, "#b06a4e", 0.12));
    t.push(ell(cx + rx * 0.62, cy + ry * 0.28, rx * 0.24, ry * 0.2, "#b06a4e", 0.12));
    t.push(ell(cx, cy + ry * 0.92, rx * 0.34, ry * 0.1, "#7a3a2a", 0.1));
    t.push(ell(cx - rx * 0.28, cy - ry * 0.68, rx * 0.3, ry * 0.16, "#fff", 0.1));
    if (r > 12) {
      for (i = 0; i < 3; i++) {
        t.push(linie("M" + (cx - rx * 0.82) + "," + (cy + ry * (0.42 + i * 0.09)) + " l" + (r * 0.22) + "," + (r * 0.04) +
          " M" + (cx + rx * 0.66) + "," + (cy + ry * (0.38 + i * 0.09)) + " l" + (r * 0.18) + "," + (-r * 0.03), dk, r * 0.018, 0.11));
      }
    }

    /* Vorderhaar: Ansatz, Strähnen, kein geschlossener Helm. */
    if (h === 0) {
      t.push(pfad("M" + (cx - rx * 0.98) + "," + (cy - ry * 0.42) +
        " C" + (cx - rx * 0.94) + "," + (cy - ry * 1.02) + " " + (cx - rx * 0.3) + "," + (cy - ry * 1.18) + " " + (cx + rx * 0.1) + "," + (cy - ry * 1.14) +
        " C" + (cx + rx * 0.62) + "," + (cy - ry * 1.1) + " " + (cx + rx * 0.98) + "," + (cy - ry * 0.84) + " " + (cx + rx * 0.98) + "," + (cy - ry * 0.34) +
        " C" + (cx + rx * 0.6) + "," + (cy - ry * 0.58) + " " + (cx + rx * 0.25) + "," + (cy - ry * 0.66) + " " + (cx - rx * 0.05) + "," + (cy - ry * 0.64) +
        " C" + (cx - rx * 0.4) + "," + (cy - ry * 0.62) + " " + (cx - rx * 0.72) + "," + (cy - ry * 0.55) + " " + (cx - rx * 0.98) + "," + (cy - ry * 0.42) + " Z", hf));
      t.push(linie("M" + (cx - rx * 0.62) + "," + (cy - ry * 0.88) + " Q" + (cx - rx * 0.2) + "," + (cy - ry * 1.06) +
        " " + (cx + rx * 0.3) + "," + (cy - ry * 0.98), "#fff", r * 0.045, 0.16));
    } else if (h === 1) {
      t.push(pfad("M" + (cx - rx * 0.98) + "," + (cy - ry * 0.35) +
        " C" + (cx - rx * 0.94) + "," + (cy - ry * 1.0) + " " + (cx - rx * 0.2) + "," + (cy - ry * 1.16) + " " + (cx + rx * 0.34) + "," + (cy - ry * 1.06) +
        " C" + (cx + rx * 0.82) + "," + (cy - ry * 0.98) + " " + (cx + rx * 0.98) + "," + (cy - ry * 0.7) + " " + (cx + rx * 0.94) + "," + (cy - ry * 0.3) +
        " C" + (cx + rx * 0.62) + "," + (cy - ry * 0.52) + " " + (cx + rx * 0.42) + "," + (cy - ry * 0.62) + " " + (cx + rx * 0.18) + "," + (cy - ry * 0.58) +
        " C" + (cx - rx * 0.08) + "," + (cy - ry * 0.5) + " " + (cx - rx * 0.4) + "," + (cy - ry * 0.52) + " " + (cx - rx * 0.98) + "," + (cy - ry * 0.35) + " Z", hf));
      t.push(pfad("M" + (cx + rx * 0.16) + "," + (cy - ry * 0.62) +
        " C" + (cx - rx * 0.12) + "," + (cy - ry * 0.38) + " " + (cx - rx * 0.52) + "," + (cy - ry * 0.3) + " " + (cx - rx * 0.86) + "," + (cy - ry * 0.34) +
        " C" + (cx - rx * 0.58) + "," + (cy - ry * 0.68) + " " + (cx - rx * 0.2) + "," + (cy - ry * 0.86) + " " + (cx + rx * 0.16) + "," + (cy - ry * 0.62) + " Z", hf));
      t.push(linie("M" + (cx + rx * 0.42) + "," + (cy - ry * 1.02) + " Q" + (cx + rx * 0.08) + "," + (cy - ry * 0.92) +
        " " + (cx - rx * 0.22) + "," + (cy - ry * 0.72), "#fff", r * 0.045, 0.16));
    } else if (h === 2) {
      t.push(pfad("M" + (cx - rx * 0.98) + "," + (cy - ry * 0.36) +
        " C" + (cx - rx * 0.94) + "," + (cy - ry * 0.98) + " " + (cx - rx * 0.3) + "," + (cy - ry * 1.16) + " " + (cx + rx * 0.26) + "," + (cy - ry * 1.1) +
        " C" + (cx + rx * 0.78) + "," + (cy - ry * 1.02) + " " + (cx + rx * 0.98) + "," + (cy - ry * 0.7) + " " + (cx + rx * 0.94) + "," + (cy - ry * 0.3) +
        " C" + (cx + rx * 0.62) + "," + (cy - ry * 0.54) + " " + (cx + rx * 0.3) + "," + (cy - ry * 0.62) + " " + (cx + rx * 0.08) + "," + (cy - ry * 0.6) +
        " C" + (cx - rx * 0.3) + "," + (cy - ry * 0.58) + " " + (cx - rx * 0.7) + "," + (cy - ry * 0.5) + " " + (cx - rx * 0.98) + "," + (cy - ry * 0.36) + " Z", hf));
      t.push(linie("M" + (cx - rx * 0.7) + "," + (cy - ry * 0.92) + " Q" + (cx - rx * 0.24) + "," + (cy - ry * 1.08) +
        " " + (cx + rx * 0.22) + "," + (cy - ry * 1.0), "#fff", r * 0.045, 0.15));
    } else if (h === 3) {
      t.push(pfad("M" + (cx - rx * 0.96) + "," + (cy - ry * 0.34) +
        " C" + (cx - rx * 0.92) + "," + (cy - ry * 1.0) + " " + (cx - rx * 0.3) + "," + (cy - ry * 1.14) + " " + (cx + rx * 0.1) + "," + (cy - ry * 1.1) +
        " C" + (cx + rx * 0.6) + "," + (cy - ry * 1.04) + " " + (cx + rx * 0.96) + "," + (cy - ry * 0.76) + " " + (cx + rx * 0.94) + "," + (cy - ry * 0.3) +
        " C" + (cx + rx * 0.5) + "," + (cy - ry * 0.4) + " " + (cx + rx * 0.1) + "," + (cy - ry * 0.9) + " " + (cx + rx * 0.02) + "," + (cy - ry * 0.28) +
        " C" + (cx - rx * 0.1) + "," + (cy - ry * 0.1) + " " + (cx - rx * 0.5) + "," + (cy - ry * 0.2) + " " + (cx - rx * 0.96) + "," + (cy - ry * 0.34) + " Z", hf));
    } else if (h === 4) {
      t.push(pfad("M" + (cx - rx * 1.0) + "," + (cy - ry * 0.52) +
        " C" + (cx - rx * 1.0) + "," + (cy - ry * 0.84) + " " + (cx - rx * 0.8) + "," + (cy - ry * 0.92) + " " + (cx - rx * 0.64) + "," + (cy - ry * 0.86) +
        " C" + (cx - rx * 0.56) + "," + (cy - ry * 1.0) + " " + (cx - rx * 0.36) + "," + (cy - ry * 1.04) + " " + (cx - rx * 0.12) + "," + (cy - ry * 1.0) +
        " C" + (cx + rx * 0.2) + "," + (cy - ry * 1.08) + " " + (cx + rx * 0.56) + "," + (cy - ry * 0.98) + " " + (cx + rx * 0.6) + "," + (cy - ry * 0.86) +
        " C" + (cx + rx * 0.8) + "," + (cy - ry * 0.92) + " " + (cx + rx * 1.0) + "," + (cy - ry * 0.82) + " " + (cx + rx * 1.0) + "," + (cy - ry * 0.5) +
        " C" + (cx + rx * 0.7) + "," + (cy - ry * 0.7) + " " + (cx + rx * 0.4) + "," + (cy - ry * 0.76) + " " + (cx + rx * 0.08) + "," + (cy - ry * 0.7) +
        " C" + (cx - rx * 0.2) + "," + (cy - ry * 0.66) + " " + (cx - rx * 0.62) + "," + (cy - ry * 0.56) + " " + (cx - rx * 1.0) + "," + (cy - ry * 0.52) + " Z", hf, dk, r * 0.03, 0.85));
      t.push(linie("M" + (cx - rx * 0.62) + "," + (cy - ry * 0.84) + " Q" + (cx - rx * 0.2) + "," + (cy - ry * 1.02) +
        " " + (cx + rx * 0.2) + "," + (cy - ry * 0.94), "#fff", r * 0.04, 0.14));
    } else if (h === 5) {
      t.push(pfad("M" + (cx - rx * 1.0) + "," + (cy - ry * 0.18) +
        " C" + (cx - rx * 0.96) + "," + (cy - ry * 0.9) + " " + (cx - rx * 0.5) + "," + (cy - ry * 1.2) + " " + (cx - rx * 0.06) + "," + (cy - ry * 1.24) +
        " C" + (cx + rx * 0.5) + "," + (cy - ry * 1.3) + " " + (cx + rx * 0.96) + "," + (cy - ry * 0.94) + " " + (cx + rx * 0.98) + "," + (cy - ry * 0.12) +
        " C" + (cx + rx * 0.5) + "," + (cy - ry * 0.4) + " " + (cx + rx * 0.1) + "," + (cy - ry * 0.46) + " " + (cx - rx * 0.24) + "," + (cy - ry * 0.4) +
        " C" + (cx - rx * 0.5) + "," + (cy - ry * 0.36) + " " + (cx - rx * 0.8) + "," + (cy - ry * 0.24) + " " + (cx - rx * 1.0) + "," + (cy - ry * 0.18) + " Z", hf));
      t.push(linie("M" + (cx - rx * 0.48) + "," + (cy - ry * 1.02) + " Q" + (cx - rx * 0.08) + "," + (cy - ry * 1.2) +
        " " + (cx + rx * 0.3) + "," + (cy - ry * 1.06), "#fff", r * 0.05, 0.18));
    } else if (h === 6) {
      t.push(pfad("M" + (cx - rx * 0.22) + "," + (cy - ry * 0.64) +
        " L" + (cx - rx * 0.34) + "," + (cy - ry * 1.42) + " L" + (cx - rx * 0.08) + "," + (cy - ry * 1.26) +
        " L" + (cx + rx * 0.12) + "," + (cy - ry * 1.62) + " L" + (cx + rx * 0.3) + "," + (cy - ry * 1.2) +
        " L" + (cx + rx * 0.42) + "," + (cy - ry * 0.6) + " Z", hf));
      t.push(linie("M" + (cx - rx * 0.12) + "," + (cy - ry * 1.2) + " L" + (cx + rx * 0.1) + "," + (cy - ry * 1.44), "#fff", r * 0.035, 0.18));
    } else if (h === 7) {
      t.push(pfad("M" + (cx - rx * 1.02) + "," + (cy - ry * 0.18) +
        " C" + (cx - rx * 0.98) + "," + (cy - ry * 1.06) + " " + (cx - rx * 0.2) + "," + (cy - ry * 1.24) + " " + cx + "," + (cy - ry * 1.16) +
        " C" + (cx + rx * 0.4) + "," + (cy - ry * 1.16) + " " + (cx + rx * 0.98) + "," + (cy - ry * 1.0) + " " + (cx + rx * 1.02) + "," + (cy - ry * 0.18) +
        " L" + (cx + rx * 0.92) + "," + (cy - ry * 0.26) + " C" + (cx + rx * 0.4) + "," + (cy - ry * 0.46) + " " + (cx - rx * 0.46) + "," + (cy - ry * 0.46) +
        " " + (cx - rx * 0.92) + "," + (cy - ry * 0.26) + " Z", hf));
      t.push(linie("M" + (cx - rx * 0.6) + "," + (cy - ry * 0.9) + " Q" + (cx - rx * 0.1) + "," + (cy - ry * 1.1) +
        " " + (cx + rx * 0.44) + "," + (cy - ry * 0.98), "#fff", r * 0.045, 0.14));
    } else if (h === 8) {
      for (i = 0; i < 5; i++) t.push(ell(cx + rx * (-0.72 + i * 0.36), cy - ry * (0.9 + (i % 2) * 0.1), r * 0.28, r * 0.3, hf));
    } else if (h === 9) {
      t.push(linie("M" + (cx - rx * 0.42) + "," + (cy - ry * 0.92) + " Q" + (cx - rx * 0.08) + "," + (cy - ry * 1.1) +
        " " + (cx + rx * 0.4) + "," + (cy - ry * 0.9), hf, r * 0.06, 0.9));
      t.push(linie("M" + (cx - rx * 0.28) + "," + (cy - ry * 0.98) + " Q" + (cx + rx * 0.02) + "," + (cy - ry * 1.04) +
        " " + (cx + rx * 0.26) + "," + (cy - ry * 0.92), hf, r * 0.04, 0.8));
      t.push(ell(cx - rx * 0.3, cy - ry * 0.58, rx * 0.3, ry * 0.14, "#fff", 0.16));
    } else if (h === 10) {
      t.push(pfad("M" + (cx - rx * 0.92) + "," + (cy - ry * 0.44) +
        " C" + (cx - rx * 0.9) + "," + (cy - ry * 1.12) + " " + (cx - rx * 0.2) + "," + (cy - ry * 1.3) + " " + (cx + rx * 0.16) + "," + (cy - ry * 1.1) +
        " C" + (cx + rx * 0.72) + "," + (cy - ry * 0.94) + " " + (cx + rx * 0.94) + "," + (cy - ry * 0.52) + " " + (cx + rx * 0.9) + "," + (cy - ry * 0.3) +
        " C" + (cx + rx * 0.52) + "," + (cy - ry * 0.48) + " " + (cx + rx * 0.1) + "," + (cy - ry * 0.54) + " " + (cx - rx * 0.2) + "," + (cy - ry * 0.48) +
        " C" + (cx - rx * 0.52) + "," + (cy - ry * 0.42) + " " + (cx - rx * 0.76) + "," + (cy - ry * 0.4) + " " + (cx - rx * 0.92) + "," + (cy - ry * 0.44) + " Z", hf));
    } else if (h === 11) {
      t.push(pfad("M" + (cx - rx * 0.98) + "," + (cy - ry * 0.34) +
        " C" + (cx - rx * 0.94) + "," + (cy - ry * 1.0) + " " + (cx - rx * 0.2) + "," + (cy - ry * 1.18) + " " + (cx + rx * 0.28) + "," + (cy - ry * 1.08) +
        " C" + (cx + rx * 0.78) + "," + (cy - ry * 1.0) + " " + (cx + rx * 0.98) + "," + (cy - ry * 0.68) + " " + (cx + rx * 0.94) + "," + (cy - ry * 0.28) +
        " C" + (cx + rx * 0.56) + "," + (cy - ry * 0.48) + " " + (cx + rx * 0.26) + "," + (cy - ry * 0.7) + " " + (cx + rx * 0.02) + "," + (cy - ry * 0.58) +
        " C" + (cx - rx * 0.26) + "," + (cy - ry * 0.46) + " " + (cx - rx * 0.64) + "," + (cy - ry * 0.44) + " " + (cx - rx * 0.98) + "," + (cy - ry * 0.34) + " Z", hf));
      t.push(linie("M" + (cx + rx * 0.3) + "," + (cy - ry * 1.0) + " Q" + (cx - rx * 0.02) + "," + (cy - ry * 0.82) +
        " " + (cx - rx * 0.34) + "," + (cy - ry * 0.64), "#fff", r * 0.045, 0.16));
    }

    /* Augen: Socket, Lid, Iris, Pupille, Glanz. */
    var ey = cy + ry * 0.06;
    var bx = rx * 0.38;
    var ew = rx * 0.3, eh = ry * 0.17;
    var iris = cfg.auge || ["#5f7a5a", "#6a5a3a", "#4a6a8a", "#7a5a3a", "#5a5a6a"][seed % 5];
    var gaze = (((seed >> 3) % 5) - 2) * r * 0.012;
    var lid = hat(ex, "muede") ? 0.48 : (hat(ex, "weit") ? 0.12 : (hat(ex, "zorn") ? 0.28 : 0.22));

    function auge(side) {
      var ax = cx + side * bx;
      var o = "";
      if (hat(ex, "goth")) o += ell(ax, ey, ew * 0.85, eh * 1.35, "#2a1020", 0.32);
      o += ell(ax, ey + eh * 0.65, ew * 0.62, eh * 1.05, "#7a4a5a", 0.08);
      o += "<path d='M" + (ax - ew) + "," + ey + " Q" + ax + "," + (ey - eh) + " " + (ax + ew) + "," + ey +
        " Q" + ax + "," + (ey + eh * 0.82) + " " + (ax - ew) + "," + ey + " Z' fill='#f7ebdc'/>";
      o += ell(ax + gaze, ey - eh * 0.04, eh * 0.72, eh * 0.82, iris);
      o += ell(ax + gaze, ey - eh * 0.04, eh * 0.34, eh * 0.44, "#120a0a");
      o += ell(ax + gaze - eh * 0.24, ey - eh * 0.34, eh * 0.16, eh * 0.18, "#fff", 0.9);
      o += ell(ax + gaze + eh * 0.28, ey + eh * 0.22, eh * 0.08, eh * 0.1, "#fff", 0.5);
      o += linie("M" + (ax - ew * 0.96) + "," + (ey - eh * 0.02) + " Q" + ax + "," + (ey - eh * 1.02) +
        " " + (ax + ew * 0.96) + "," + (ey - eh * 0.04), dk, r * 0.035, 0.9);
      o += linie("M" + (ax - ew * 0.84) + "," + (ey + eh * 0.42) + " Q" + ax + "," + (ey + eh * 0.78) +
        " " + (ax + ew * 0.82) + "," + (ey + eh * 0.38), "#8a4a3a", r * 0.022, 0.4);
      if (lid > 0.2) {
        o += "<path d='M" + (ax - ew * 0.98) + "," + (ey - eh * 0.04) + " Q" + ax + "," + (ey - eh * 1.05) +
          " " + (ax + ew * 0.98) + "," + (ey - eh * 0.04) + " Q" + ax + "," + (ey - eh * (1.05 - lid)) +
          " " + (ax - ew * 0.98) + "," + (ey - eh * 0.04) + " Z' fill='" + sk + "' opacity='.92'/>";
        o += linie("M" + (ax - ew * 0.95) + "," + (ey - eh * 0.04) + " Q" + ax + "," + (ey - eh * (1.05 - lid)) +
          " " + (ax + ew * 0.95) + "," + (ey - eh * 0.04), dk, r * 0.03, 0.85);
      }
      if (hat(ex, "muede") || hat(ex, "falten")) {
        o += linie("M" + (ax - ew * 0.78) + "," + (ey + eh * 0.66) + " Q" + ax + "," + (ey + eh * 1.08) +
          " " + (ax + ew * 0.78) + "," + (ey + eh * 0.62), "#7a4a5a", r * 0.025, 0.5);
        o += linie("M" + (ax - ew * 0.66) + "," + (ey + eh * 0.86) + " Q" + ax + "," + (ey + eh * 1.2) +
          " " + (ax + ew * 0.64) + "," + (ey + eh * 0.82), "#8a5a5a", r * 0.018, 0.3);
      }
      if (hat(ex, "wimpern")) {
        for (var li = 0; li < 3; li++) {
          o += linie("M" + (ax + side * ew * 0.82) + "," + (ey - eh * (0.32 - li * 0.18)) + " l" + (side * r * (0.09 + li * 0.01)) +
            "," + (-r * (0.08 - li * 0.02)), dk, r * 0.022, 0.9);
        }
      }
      return o;
    }
    t.push(auge(-1));
    t.push(auge(1));
    if (hat(ex, "zwinkern")) {
      t.push(pfad("M" + (cx + bx - ew) + "," + ey + " Q" + (cx + bx) + "," + (ey - eh * 0.9) +
        " " + (cx + bx + ew) + "," + ey, "none", dk, r * 0.045, 0.95));
      t.push(linie("M" + (cx + bx + ew * 0.8) + "," + (ey + eh * 0.1) + " l" + (r * 0.08) + "," + (r * 0.03), dk, r * 0.022, 0.9));
    }
    if (hat(ex, "mono") && !hat(ex, "sonnenbrille") && !cfg.brille) {
      t.push("<circle cx='" + (cx + bx) + "' cy='" + ey + "' r='" + (ew * 1.08) + "' fill='#fff' opacity='.05' stroke='#7a4a1a'" +
        " stroke-width='" + (r * 0.075) + "'/>");
      t.push("<circle cx='" + (cx + bx) + "' cy='" + ey + "' r='" + (ew * 1.03) + "' fill='none' stroke='" + P.gold +
        "' stroke-width='" + (r * 0.035) + "'/>");
      t.push(linie("M" + (cx + bx + ew * 1.02) + "," + (ey + eh * 0.95) + " q" + (r * 0.08) + "," + (r * 0.24) + " " + (r * 0.28) + "," + (r * 0.42), P.gold, r * 0.03, 0.9));
      t.push(linie("M" + (cx + bx - ew * 0.45) + "," + (ey - eh * 0.65) + " l" + (ew * 0.3) + "," + (eh * 0.3), "#fff", r * 0.025, 0.45));
    }

    /* Brauen: eigene Form, nicht gespiegelt. */
    var by = ey - eh * 2.0;
    function braue(side, hoch) {
      var x0 = cx + side * (bx - ew * 0.72), x1 = cx + side * (bx + ew * 0.78);
      var y0 = by + (side < 0 ? 0 : r * 0.015), y1 = by + (side < 0 ? r * 0.02 : 0);
      var top = by - r * (hat(ex, "zorn") ? 0.03 : 0.1) - hoch;
      if (hat(ex, "zorn")) {
        top = by + r * 0.02;
        if (side < 0) { y0 = by + r * 0.08; y1 = by - r * 0.02; }
        else { y0 = by - r * 0.02; y1 = by + r * 0.08; }
      }
      return pfad("M" + x0 + "," + y0 + " Q" + ((x0 + x1) / 2) + "," + top + " " + x1 + "," + y1,
        "none", hf, r * (hat(ex, "falten") ? 0.13 : 0.1), 0.92);
    }
    t.push(braue(-1, 0));
    t.push(braue(1, r * (hat(ex, "hoch") ? 0.06 : 0.01)));
    if (r > 11) {
      t.push(linie("M" + (cx - bx - ew * 0.6) + "," + (by - r * 0.03) + " Q" + (cx - bx) + "," + (by - r * 0.09) +
        " " + (cx - bx + ew * 0.62) + "," + (by - r * 0.03), "#fff", r * 0.025, 0.25));
    }

    /* Nase: Rücken, Spitze, Flügel, Nasenlöcher. */
    var ny = cy + ry * 0.2;
    var nTip = ny + r * 0.18;
    var nW = r * (hat(ex, "brechnase") ? 0.17 : (hat(ex, "kartoffelnase") ? 0.15 : 0.12));
    var nShift = hat(ex, "hakennase") ? r * 0.06 : 0;
    t.push(linie("M" + (cx + nShift * 0.2) + "," + (ny - r * 0.12) + " Q" + (cx + nShift) + "," + (ny + r * 0.06) +
      " " + (cx + nShift) + "," + nTip, "#8a4a3a", r * 0.05, 0.35));
    t.push(ell(cx + nShift, nTip, nW, r * 0.09, sk, 0.95));
    t.push(linie("M" + (cx - nW * 0.9) + "," + (nTip + r * 0.02) + " Q" + (cx + nShift) + "," + (nTip + r * 0.08) +
      " " + (cx + nW * 0.9) + "," + (nTip + r * 0.02), dk, r * 0.03, 0.55));
    t.push(ell(cx - nW * 0.48, nTip + r * 0.01, r * 0.025, r * 0.018, dk, 0.7));
    t.push(ell(cx + nW * 0.48, nTip + r * 0.01, r * 0.025, r * 0.018, dk, 0.7));
    t.push(ell(cx - nW * 0.3, nTip - r * 0.04, r * 0.05, r * 0.025, "#fff", 0.22));

    /* Mund: Lippen, Zähne, Mundwinkel, Kinnfalte. */
    var my = cy + ry * 0.56;
    var mw = rx * 0.29;
    var lip = hat(ex, "schminke") ? "#a82a4a" : "#9a3a4a";
    var md = cfg.mund || 0;
    if (md === 1) {
      t.push(pfad("M" + (cx - mw) + "," + my + " Q" + cx + "," + (my - ry * 0.06) + " " + (cx + mw) + "," + my +
        " Q" + cx + "," + (my + ry * 0.24) + " " + (cx - mw) + "," + my + " Z", lip));
      t.push(pfad("M" + (cx - mw * 0.86) + "," + (my + ry * 0.015) + " Q" + cx + "," + (my + ry * 0.11) +
        " " + (cx + mw * 0.86) + "," + (my + ry * 0.015) + " Q" + cx + "," + (my + ry * 0.19) +
        " " + (cx - mw * 0.86) + "," + (my + ry * 0.015) + " Z", "#3a1420"));
      t.push(pfad("M" + (cx - mw * 0.7) + "," + (my + ry * 0.035) + " Q" + cx + "," + (my + ry * 0.09) +
        " " + (cx + mw * 0.7) + "," + (my + ry * 0.035) + " L" + (cx + mw * 0.6) + "," + (my + ry * 0.11) +
        " Q" + cx + "," + (my + ry * 0.14) + " " + (cx - mw * 0.6) + "," + (my + ry * 0.11) + " Z", "#f2e6d2"));
      if (hat(ex, "goldzahn")) t.push(pfad("M" + (cx + mw * 0.12) + "," + (my + ry * 0.04) + " l" + (mw * 0.2) + ",0 l0," + (ry * 0.06) +
        " l" + (-mw * 0.2) + ",0 Z", P.gold));
      t.push(linie("M" + (cx - mw * 0.92) + "," + (my + ry * 0.1) + " Q" + (cx - mw * 0.7) + "," + (my + ry * 0.18) +
        " " + (cx - mw * 0.46) + "," + (my + ry * 0.14), "#7a2a3a", r * 0.018, 0.5));
      t.push(linie("M" + (cx + mw * 0.92) + "," + (my + ry * 0.1) + " Q" + (cx + mw * 0.7) + "," + (my + ry * 0.18) +
        " " + (cx + mw * 0.46) + "," + (my + ry * 0.14), "#7a2a3a", r * 0.018, 0.5));
    } else if (md === 2) {
      t.push(pfad("M" + (cx - mw * 0.8) + "," + (my - ry * 0.02) + " Q" + (cx - mw * 0.4) + "," + (my - ry * 0.1) +
        " " + cx + "," + (my - ry * 0.04) + " Q" + (cx + mw * 0.4) + "," + (my - ry * 0.1) +
        " " + (cx + mw * 0.8) + "," + (my - ry * 0.02) + " Q" + cx + "," + (my + ry * 0.12) +
        " " + (cx - mw * 0.8) + "," + (my - ry * 0.02) + " Z", lip));
      t.push(ell(cx, my + ry * 0.03, mw * 0.28, ry * 0.035, "#e88aa0", 0.35));
    } else if (md === 3) {
      t.push(pfad("M" + (cx - mw) + "," + (my - ry * 0.03) + " Q" + (cx - mw * 0.2) + "," + (my - ry * 0.1) +
        " " + (cx + mw * 0.2) + "," + (my - ry * 0.02) + " Q" + (cx + mw * 0.62) + "," + (my + ry * 0.02) +
        " " + (cx + mw) + "," + (my + ry * 0.09) + " Q" + cx + "," + (my + ry * 0.14) +
        " " + (cx - mw) + "," + (my - ry * 0.03) + " Z", lip));
      t.push(linie("M" + (cx - mw * 0.7) + "," + (my + ry * 0.01) + " Q" + cx + "," + (my + ry * 0.08) +
        " " + (cx + mw * 0.5) + "," + (my + ry * 0.02), "#4a1020", r * 0.025, 0.6));
    } else if (md === 4) {
      t.push(pfad("M" + (cx - mw * 0.72) + "," + (my - ry * 0.03) + " Q" + cx + "," + (my - ry * 0.13) +
        " " + (cx + mw * 0.72) + "," + (my - ry * 0.03) + " Q" + cx + "," + (my + ry * 0.24) +
        " " + (cx - mw * 0.72) + "," + (my - ry * 0.03) + " Z", lip));
      t.push(ell(cx, my + ry * 0.055, mw * 0.56, ry * 0.12, "#3a1420"));
      t.push(pfad("M" + (cx - mw * 0.46) + "," + (my - ry * 0.02) + " Q" + cx + "," + (my - ry * 0.07) +
        " " + (cx + mw * 0.46) + "," + (my - ry * 0.02) + " L" + (cx + mw * 0.43) + "," + (my + ry * 0.035) +
        " L" + (cx + mw * 0.22) + "," + (my + ry * 0.02) + " L" + (cx + mw * 0.18) + "," + (my + ry * 0.06) +
        " L" + (cx - mw * 0.06) + "," + (my + ry * 0.025) + " L" + (cx - mw * 0.1) + "," + (my + ry * 0.06) +
        " L" + (cx - mw * 0.42) + "," + (my + ry * 0.03) + " Z", "#f2e6d2"));
      t.push(linie("M" + (cx + mw * 0.02) + "," + (my - ry * 0.02) + " l" + (r * 0.02) + "," + (ry * 0.07), "#8a5a3a", r * 0.018, 0.55));
      t.push(ell(cx, my + ry * 0.12, mw * 0.3, ry * 0.035, "#a84a5a", 0.7));
    } else if (md === 5) {
      t.push(pfad("M" + (cx - mw) + "," + my + " Q" + (cx - mw * 0.5) + "," + (my - ry * 0.14) + " " + cx + "," + (my - ry * 0.05) +
        " Q" + (cx + mw * 0.5) + "," + (my - ry * 0.14) + " " + (cx + mw) + "," + my +
        " Q" + cx + "," + (my + ry * 0.22) + " " + (cx - mw) + "," + my + " Z", lip));
      t.push(linie("M" + (cx - mw * 0.86) + "," + my + " Q" + cx + "," + (my - ry * 0.05) +
        " " + (cx + mw * 0.86) + "," + my, "#5a1628", r * 0.03, 0.6));
      t.push(ell(cx - mw * 0.22, my + ry * 0.07, mw * 0.22, ry * 0.035, "#ffb0c0", 0.4));
    } else {
      t.push(pfad("M" + (cx - mw) + "," + my + " Q" + cx + "," + (my - ry * 0.06) + " " + (cx + mw) + "," + my +
        " Q" + cx + "," + (my + ry * 0.12) + " " + (cx - mw) + "," + my + " Z", lip));
      t.push(linie("M" + (cx - mw * 0.9) + "," + my + " Q" + cx + "," + (my + ry * 0.04) +
        " " + (cx + mw * 0.9) + "," + my, "#4a1020", r * 0.025, 0.6));
    }
    if (r > 11) {
      t.push(linie("M" + (cx - mw * 0.32) + "," + (my - ry * 0.24) + " Q" + cx + "," + (my - ry * 0.27) +
        " " + (cx + mw * 0.32) + "," + (my - ry * 0.24), "#8a4a3a", r * 0.02, 0.35));
      t.push(linie("M" + (cx - mw * 0.3) + "," + (my + ry * 0.28) + " Q" + cx + "," + (my + ry * 0.32) +
        " " + (cx + mw * 0.3) + "," + (my + ry * 0.28), "#8a4a3a", r * 0.02, 0.3));
    }

    /* Bart: Schnauzer, Ziegenbart, Vollbart – mit Strähnen. */
    if (cfg.bart || hat(ex, "schnauzer")) {
      var bc = cfg.bart || hf;
      t.push(pfad("M" + (cx - mw * 1.15) + "," + (my - ry * 0.02) +
        " Q" + (cx - mw * 0.6) + "," + (my - ry * 0.14) + " " + cx + "," + (my - ry * 0.04) +
        " Q" + (cx + mw * 0.6) + "," + (my - ry * 0.14) + " " + (cx + mw * 1.15) + "," + (my - ry * 0.02) +
        " Q" + (cx + mw * 0.5) + "," + (my + ry * 0.08) + " " + cx + "," + (my + ry * 0.05) +
        " Q" + (cx - mw * 0.5) + "," + (my + ry * 0.08) + " " + (cx - mw * 1.15) + "," + (my - ry * 0.02) + " Z", bc));
      t.push(linie("M" + (cx - mw * 0.8) + "," + (my - ry * 0.01) + " Q" + (cx - mw * 0.3) + "," + (my + ry * 0.03) +
        " " + (cx + mw * 0.1) + "," + (my + ry * 0.01), "#fff", r * 0.022, 0.18));
    }
    if (hat(ex, "ziegenbart")) {
      t.push(pfad("M" + (cx - mw * 0.3) + "," + (my + ry * 0.15) + " Q" + (cx - mw * 0.38) + "," + (my + ry * 0.3) +
        " " + cx + "," + (my + ry * 0.48) + " Q" + (cx + mw * 0.38) + "," + (my + ry * 0.3) +
        " " + (cx + mw * 0.3) + "," + (my + ry * 0.15) + " Q" + cx + "," + (my + ry * 0.2) +
        " " + (cx - mw * 0.3) + "," + (my + ry * 0.15) + " Z", hf));
      t.push(linie("M" + (cx - mw * 0.16) + "," + (my + ry * 0.23) + " Q" + cx + "," + (my + ry * 0.3) +
        " " + (cx + mw * 0.12) + "," + (my + ry * 0.23), "#fff", r * 0.02, 0.15));
    }
    if (hat(ex, "vollbart")) {
      t.push(pfad("M" + (cx - rx * 0.72) + "," + (cy + ry * 0.26) +
        " C" + (cx - rx * 0.86) + "," + (cy + ry * 0.9) + " " + (cx - rx * 0.4) + "," + (cy + ry * 1.18) +
        " " + cx + "," + (cy + ry * 1.2) +
        " C" + (cx + rx * 0.4) + "," + (cy + ry * 1.18) + " " + (cx + rx * 0.86) + "," + (cy + ry * 0.9) +
        " " + (cx + rx * 0.72) + "," + (cy + ry * 0.26) +
        " C" + (cx + rx * 0.38) + "," + (cy + ry * 0.58) + " " + (cx - rx * 0.38) + "," + (cy + ry * 0.58) +
        " " + (cx - rx * 0.72) + "," + (cy + ry * 0.26) + " Z", hf, null, 0, 0.92));
      for (i = 0; i < 5; i++) {
        t.push(linie("M" + (cx - rx * 0.4 + i * rx * 0.2) + "," + (cy + ry * 0.5) + " Q" + (cx - rx * 0.34 + i * rx * 0.2) +
          "," + (cy + ry * 0.9) + " " + (cx - rx * 0.28 + i * rx * 0.2) + "," + (cy + ry * 1.08), "#fff", r * 0.02, 0.12));
      }
    }

    /* Brillen: runde Gläser für Omi/Winkel, eckige für den Rest. */
    if (hat(ex, "sonnenbrille")) {
      t.push(pfad("M" + (cx - rx * 0.82) + "," + (ey - ry * 0.16) + " Q" + (cx - rx * 0.4) + "," + (ey - ry * 0.24) +
        " " + (cx - rx * 0.08) + "," + (ey - ry * 0.12) + " L" + (cx - rx * 0.12) + "," + (ey + ry * 0.16) +
        " Q" + (cx - rx * 0.48) + "," + (ey + ry * 0.24) + " " + (cx - rx * 0.82) + "," + (ey + ry * 0.1) + " Z", "#120b12", dk, r * 0.035, 0.95));
      t.push(pfad("M" + (cx + rx * 0.82) + "," + (ey - ry * 0.16) + " Q" + (cx + rx * 0.4) + "," + (ey - ry * 0.24) +
        " " + (cx + rx * 0.08) + "," + (ey - ry * 0.12) + " L" + (cx + rx * 0.12) + "," + (ey + ry * 0.16) +
        " Q" + (cx + rx * 0.48) + "," + (ey + ry * 0.24) + " " + (cx + rx * 0.82) + "," + (ey + ry * 0.1) + " Z", "#120b12", dk, r * 0.035, 0.95));
      t.push(linie("M" + (cx - rx * 0.12) + "," + (ey - ry * 0.02) + " Q" + cx + "," + (ey - ry * 0.1) +
        " " + (cx + rx * 0.12) + "," + (ey - ry * 0.02), dk, r * 0.04, 0.9));
      t.push(linie("M" + (cx - rx * 0.7) + "," + (ey - ry * 0.1) + " l" + (rx * 0.24) + "," + (ry * 0.16), "#fff", r * 0.025, 0.18));
    } else if (cfg.brille) {
      var rund = cfg.brilleRund;
      if (rund) {
        t.push("<circle cx='" + (cx - bx) + "' cy='" + ey + "' r='" + (ew * 1.02) + "' fill='none' stroke='" + dk +
          "' stroke-width='" + (r * 0.055) + "' opacity='.9'/>");
        t.push("<circle cx='" + (cx + bx) + "' cy='" + ey + "' r='" + (ew * 1.02) + "' fill='none' stroke='" + dk +
          "' stroke-width='" + (r * 0.055) + "' opacity='.9'/>");
      } else {
        t.push("<rect x='" + (cx - bx - ew) + "' y='" + (ey - eh * 1.25) + "' width='" + (ew * 2) + "' height='" + (eh * 2.5) +
          "' rx='" + (r * 0.05) + "' fill='none' stroke='" + dk + "' stroke-width='" + (r * 0.05) + "' opacity='.9'/>");
        t.push("<rect x='" + (cx + bx - ew) + "' y='" + (ey - eh * 1.25) + "' width='" + (ew * 2) + "' height='" + (eh * 2.5) +
          "' rx='" + (r * 0.05) + "' fill='none' stroke='" + dk + "' stroke-width='" + (r * 0.05) + "' opacity='.9'/>");
      }
      t.push(linie("M" + (cx - bx + ew * 0.95) + "," + (ey - eh * 0.15) + " Q" + cx + "," + (ey - eh * 0.35) +
        " " + (cx + bx - ew * 0.95) + "," + (ey - eh * 0.15), dk, r * 0.04, 0.8));
      t.push(linie("M" + (cx - bx - ew * 1.0) + "," + (ey - eh * 0.2) + " l" + (-rx * 0.2) + "," + (-ry * 0.08), dk, r * 0.03, 0.7));
      t.push(linie("M" + (cx + bx + ew * 1.0) + "," + (ey - eh * 0.2) + " l" + (rx * 0.2) + "," + (-ry * 0.08), dk, r * 0.03, 0.7));
      t.push(linie("M" + (cx - bx - ew * 0.62) + "," + (ey - eh * 0.8) + " l" + (ew * 0.45) + "," + (eh * 0.5), "#fff", r * 0.025, 0.28));
    }

    /* Kopfbedeckungen. */
    if (cfg.kappe) {
      t.push(pfad("M" + (cx - rx * 1.02) + "," + (cy - ry * 0.66) +
        " C" + (cx - rx * 0.98) + "," + (cy - ry * 1.16) + " " + (cx - rx * 0.3) + "," + (cy - ry * 1.3) + " " + cx + "," + (cy - ry * 1.3) +
        " C" + (cx + rx * 0.42) + "," + (cy - ry * 1.3) + " " + (cx + rx * 0.98) + "," + (cy - ry * 1.1) + " " + (cx + rx * 1.02) + "," + (cy - ry * 0.66) + " Z", cfg.kappe));
      t.push(pfad("M" + (cx - rx * 1.1) + "," + (cy - ry * 0.66) + " Q" + cx + "," + (cy - ry * 0.5) +
        " " + (cx + rx * 1.1) + "," + (cy - ry * 0.66) + " L" + (cx + rx * 1.02) + "," + (cy - ry * 0.5) +
        " Q" + cx + "," + (cy - ry * 0.36) + " " + (cx - rx * 1.02) + "," + (cy - ry * 0.5) + " Z", cfg.kappe, dk, r * 0.03, 0.9));
      t.push(linie("M" + (cx - rx * 0.52) + "," + (cy - ry * 1.02) + " Q" + (cx - rx * 0.1) + "," + (cy - ry * 1.18) +
        " " + (cx + rx * 0.34) + "," + (cy - ry * 1.04), "#fff", r * 0.035, 0.16));
    }
    if (hat(ex, "barett")) {
      t.push(pfad("M" + (cx - rx * 1.1) + "," + (cy - ry * 0.96) + " Q" + cx + "," + (cy - ry * 1.42) +
        " " + (cx + rx * 1.12) + "," + (cy - ry * 0.9) + " Q" + cx + "," + (cy - ry * 0.66) +
        " " + (cx - rx * 1.1) + "," + (cy - ry * 0.96) + " Z", "#3a2a3a", dk, r * 0.03, 0.95));
      t.push("<rect x='" + (cx + rx * 0.04) + "' y='" + (cy - ry * 1.5) + "' width='" + (r * 0.1) + "' height='" + (ry * 0.2) +
        "' fill='#2a1a2a'/>");
    }
    if (hat(ex, "aluhut")) {
      t.push(pfad("M" + (cx - rx * 0.95) + "," + (cy - ry * 0.82) + " L" + cx + "," + (cy - ry * 1.8) +
        " L" + (cx + rx * 0.95) + "," + (cy - ry * 0.82) + " Z", "#c9ced6", "#8d939c", r * 0.03, 0.95));
      t.push(linie("M" + (cx - rx * 0.4) + "," + (cy - ry * 1.3) + " l" + (rx * 0.3) + "," + (ry * 0.12) +
        " l" + (rx * 0.2) + "," + (-ry * 0.16), "#8d939c", r * 0.025, 0.8));
    }
    if (hat(ex, "krone")) {
      t.push(pfad("M" + (cx - rx * 0.72) + "," + (cy - ry * 0.84) + " L" + (cx - rx * 0.6) + "," + (cy - ry * 1.44) +
        " L" + (cx - rx * 0.18) + "," + (cy - ry * 1.04) + " L" + cx + "," + (cy - ry * 1.56) +
        " L" + (cx + rx * 0.18) + "," + (cy - ry * 1.04) + " L" + (cx + rx * 0.6) + "," + (cy - ry * 1.44) +
        " L" + (cx + rx * 0.72) + "," + (cy - ry * 0.84) + " Z", P.gold, "#8a5a1a", r * 0.025, 1));
      t.push(ell(cx, cy - ry * 1.28, r * 0.08, r * 0.08, P.pink));
    }
    if (hat(ex, "zylinder")) {
      t.push(ell(cx, cy - ry * 0.78, rx * 0.98, ry * 0.13, "#17121b", dk, r * 0.025));
      t.push(pfad("M" + (cx - rx * 0.58) + "," + (cy - ry * 0.82) + " L" + (cx - rx * 0.54) + "," + (cy - ry * 1.72) +
        " Q" + cx + "," + (cy - ry * 1.84) + " " + (cx + rx * 0.54) + "," + (cy - ry * 1.72) +
        " L" + (cx + rx * 0.58) + "," + (cy - ry * 0.82) + " Z", "#352c3e", "#7a6a82", r * 0.03, 0.98));
      t.push("<rect x='" + (cx - rx * 0.57) + "' y='" + (cy - ry * 1.3) + "' width='" + (rx * 1.14) + "' height='" + (ry * 0.13) +
        "' fill='" + P.pink + "'/>");
    }
    if (hat(ex, "feder")) {
      for (i = 0; i < 5; i++) {
        t.push(ell(cx + (i - 2) * r * 0.1, cy - ry * 1.28, r * 0.12, r * 0.5, (i % 2 ? P.gold : P.pink), 0.95, -50 + i * 25));
      }
      t.push("<rect x='" + (cx - rx * 0.8) + "' y='" + (cy - ry * 0.92) + "' width='" + (rx * 1.6) + "' height='" + (ry * 0.14) +
        "' rx='" + (rx * 0.06) + "' fill='" + P.gold + "'/>");
    }
    if (cfg.kopfhoerer) {
      t.push(pfad("M" + (cx - rx * 1.04) + "," + (cy - ry * 0.38) + " Q" + cx + "," + (cy - ry * 1.42) +
        " " + (cx + rx * 1.04) + "," + (cy - ry * 0.38), "none", P.gold, r * 0.09, 0.95));
      t.push(ell(cx - rx * 1.08, cy - ry * 0.08, r * 0.15, r * 0.24, P.gold));
      t.push(ell(cx + rx * 1.08, cy - ry * 0.08, r * 0.15, r * 0.24, P.gold));
    }

    /* Falten, Pickel, Schminke, Schweiß, Pflaster, Narbe. */
    if (hat(ex, "falten")) {
      t.push(linie("M" + (cx - rx * 0.52) + "," + (cy - ry * 0.42) + " Q" + (cx - rx * 0.2) + "," + (cy - ry * 0.48) +
        " " + (cx + rx * 0.18) + "," + (cy - ry * 0.44), dk, r * 0.02, 0.3));
      t.push(linie("M" + (cx - rx * 0.6) + "," + (cy + ry * 0.3) + " Q" + (cx - rx * 0.68) + "," + (cy + ry * 0.55) +
        " " + (cx - rx * 0.52) + "," + (cy + ry * 0.72), dk, r * 0.022, 0.3));
      t.push(linie("M" + (cx + rx * 0.6) + "," + (cy + ry * 0.3) + " Q" + (cx + rx * 0.68) + "," + (cy + ry * 0.55) +
        " " + (cx + rx * 0.52) + "," + (cy + ry * 0.72), dk, r * 0.022, 0.3));
    }
    if (hat(ex, "schminke")) {
      t.push(ell(cx - rx * 0.6, cy + ry * 0.32, rx * 0.2, ry * 0.12, "#d05a78", 0.2));
      t.push(ell(cx + rx * 0.6, cy + ry * 0.32, rx * 0.2, ry * 0.12, "#d05a78", 0.2));
      if (r > 11) t.push(linie("M" + (cx - rx * 0.78) + "," + (ey - eh * 1.6) + " Q" + (cx - rx * 0.5) + "," + (ey - eh * 1.9) +
        " " + (cx - rx * 0.2) + "," + (ey - eh * 1.55), "#d05a78", r * 0.03, 0.35));
    }
    if (hat(ex, "ohrringe")) {
      t.push(pfad("M" + (cx - rx * 0.98) + "," + (earY + r * 0.12) + " l-2,0" , "none", P.gold, r * 0.05, 0.9));
      t.push("<circle cx='" + (cx - rx * 1.02) + "' cy='" + (earY + r * 0.28) + "' r='" + (r * 0.09) +
        "' fill='none' stroke='" + P.gold + "' stroke-width='" + (r * 0.035) + "'/>");
      t.push("<circle cx='" + (cx + rx * 1.02) + "' cy='" + (earY + r * 0.28) + "' r='" + (r * 0.09) +
        "' fill='none' stroke='" + P.gold + "' stroke-width='" + (r * 0.035) + "'/>");
    }
    if (hat(ex, "muttermal")) {
      t.push(ell(cx + rx * 0.56, cy + ry * 0.3, r * 0.045, r * 0.04, "#3a1a20", 0.95));
    }
    if (hat(ex, "schweiss")) {
      t.push(pfad("M" + (cx - rx * 0.7) + "," + (cy - ry * 0.5) + " Q" + (cx - rx * 0.58) + "," + (cy - ry * 0.32) +
        " " + (cx - rx * 0.7) + "," + (cy - ry * 0.2) + " Q" + (cx - rx * 0.82) + "," + (cy - ry * 0.32) +
        " " + (cx - rx * 0.7) + "," + (cy - ry * 0.5) + " Z", "#8ad4ff", "#3a6a7a", r * 0.025, 0.9));
    }
    if (hat(ex, "pickel")) {
      t.push(ell(cx - rx * 0.5, cy + ry * 0.34, r * 0.045, r * 0.04, "#e05a5a", 0.95));
      t.push(ell(cx + rx * 0.2, cy + ry * 0.46, r * 0.04, r * 0.035, "#e05a5a", 0.9));
      t.push(ell(cx + rx * 0.62, cy - ry * 0.02, r * 0.032, r * 0.03, "#e05a5a", 0.9));
      t.push(ell(cx - rx * 0.5, cy + ry * 0.33, r * 0.018, r * 0.015, "#fff", 0.7));
    }
    if (hat(ex, "sommersprossen")) {
      for (i = 0; i < 7; i++) {
        t.push(ell(cx + (i - 3) * rx * 0.12, cy + ry * (0.3 + (i % 2) * 0.05), r * 0.018, r * 0.015, "#a05a3a", 0.6));
      }
    }
    if (hat(ex, "narbe")) {
      t.push(linie("M" + (cx - rx * 0.52) + "," + (cy - ry * 0.4) + " L" + (cx - rx * 0.36) + "," + (cy - ry * 0.04), "#8a4a4a", r * 0.045, 0.8));
      t.push(linie("M" + (cx - rx * 0.46) + "," + (cy - ry * 0.33) + " l" + (r * 0.03) + "," + (-r * 0.02), "#e8b0a0", r * 0.02, 0.7));
    }
    if (cfg.pflaster) {
      t.push("<g transform='rotate(-14 " + cx + " " + (cy - r * 0.55) + ")'>" +
        "<rect x='" + (cx - rx * 0.28) + "' y='" + (cy - r * 0.6) + "' width='" + (r * 0.64) + "' height='" + (r * 0.2) +
        "' rx='1' fill='#e8d6b8'/><rect x='" + (cx - r * 0.02) + "' y='" + (cy - r * 0.68) + "' width='" + (r * 0.17) + "' height='" + (r * 0.36) +
        "' fill='#e8d6b8'/></g>");
    }
    if (hat(ex, "zigarette") || hat(ex, "zigarre")) {
      var dick = hat(ex, "zigarre");
      var zig = dick ? r * 0.09 : r * 0.045;
      t.push("<g transform='rotate(-12 " + (cx + rx * 0.24) + " " + my + ")'>" +
        "<rect x='" + (cx + rx * 0.24) + "' y='" + (my - zig) + "' width='" + (rx * 0.62) + "' height='" + (zig * 2) +
        "' rx='" + (zig * 0.4) + "' fill='" + (dick ? "#5a3a24" : "#f4ead8") + "'/>" +
        "<rect x='" + (cx + rx * 0.78) + "' y='" + (my - zig) + "' width='" + (rx * 0.12) + "' height='" + (zig * 2) +
        "' fill='#ff7a3a'/></g>");
      t.push(linie("M" + (cx + rx * 0.96) + "," + (my - r * 0.04) + " q" + (r * 0.16) + "," + (-r * 0.2) +
        " 0," + (-r * 0.4) + " q" + (-r * 0.1) + "," + (-r * 0.16) + " " + (r * 0.04) + "," + (-r * 0.28), "#b0a8b0", r * 0.045, 0.45));
    }
    return t.join("");
  }

  /* Figur im 40×64-Raster, ohne umgebendes SVG. */
  /* Figur im 40×64-Raster. Körperbau, Haltung und Requisiten kommen aus
     derselben Tabelle wie das Porträt, damit beide Ansichten zusammenpassen. */
  function gFigur(art, id) {
    var c = artDaten(art, id, "n");
    var bd = c.body || 0;
    var D = [
      [8.2, 15.5, 15, 9.0, 7.6, 9.4],
      [8.4, 15.2, 13.4, 11.8, 10.4, 12.4],
      [8.0, 14.9, 15.6, 6.2, 6.0, 7.2],
      [8.3, 14.7, 14.2, 12.0, 10.0, 11.8],
      [8.5, 17.4, 15, 7.2, 7.4, 8.2],
      [8.2, 15.7, 14.2, 8.2, 7.3, 12.2]
    ][bd] || [8.2, 15.5, 15, 9.0, 7.6, 9.4];
    var hr = D[0], hy = D[1], leg = D[2], sw = D[3], waist = D[4], hip = D[5];
    var pose = c.pose || 0;
    var spread = pose === 2 ? 2 : (pose === 3 ? 1.1 : 0);
    var lean = pose === 5 ? 1.3 : 0;
    var legY = 44, footY = legY + leg;
    var t = [];
    var i;
    var ex = c.extra || "";
    var kleid = c.kleid;
    var sleeve = hat(ex, "kittel") ? "#efeadd" : kleid;
    var hosen = pose === 4 ? "#3a2a34" : "#2a1a22";
    var lw = bd === 2 ? 3.5 : (bd === 3 ? 5.2 : 4.6);

    if (hat(ex, "besen")) {
      t.push("<rect x='2' y='28' width='2.4' height='32' rx='1.2' fill='#6b4a3a' transform='rotate(-8 3 45)'/>");
      t.push("<path d='M0,57 l9,3 l3,5 l-11,-2 z' fill='" + P.goldTief + "'/>");
      t.push("<path d='M1,62 l9,3' stroke='" + P.gold + "' stroke-width='1'/>");
    }

    /* Beine und Schuhe: Knie, Säume, Sohlen und ein sicherer Stand. */
    var lb = hat(ex, "hochwasser") ? leg - 3 : leg;
    var legOff = bd === 3 ? 4.9 : (bd === 2 ? 3.4 : (bd === 1 ? 4.1 : 4.6));
    var lx = 20 - legOff - spread, rx0 = 20 + legOff - lw + spread;
    t.push("<path d='M" + lx + "," + legY + " L" + (lx + lw) + "," + legY + " L" + (lx + lw - 0.3) + "," + (legY + lb) +
      " L" + (lx + 0.1) + "," + (legY + lb) + " Z' fill='" + hosen + "'/>");
    t.push("<path d='M" + rx0 + "," + legY + " L" + (rx0 + lw) + "," + legY + " L" + (rx0 + lw - 0.1) + "," + (legY + lb) +
      " L" + (rx0 + 0.3) + "," + (legY + lb) + " Z' fill='" + hosen + "'/>");
    t.push("<path d='M" + (lx + 1) + "," + (legY + 3) + " Q" + (lx + 0.6) + "," + (legY + 8) + " " + (lx + 1.4) + "," + (legY + 11) +
      " M" + (rx0 + lw - 1) + "," + (legY + 3) + " Q" + (rx0 + lw - 0.6) + "," + (legY + 8) + " " + (rx0 + lw - 1.4) + "," + (legY + 11) + "'" +
      " stroke='#fff' stroke-width='.4' fill='none' opacity='.12'/>");
    if (hat(ex, "hochwasser")) {
      t.push("<rect x='" + lx + "' y='" + (legY + lb - 2.4) + "' width='" + lw + "' height='2.6' fill='#e8e4dc'/>");
      t.push("<rect x='" + rx0 + "' y='" + (legY + lb - 2.4) + "' width='" + lw + "' height='2.6' fill='#e8e4dc'/>");
    }
    t.push("<path d='M" + (lx - 2.2) + "," + (legY + lb) + " L" + (lx + lw + 0.8) + "," + (legY + lb) + " L" + (lx + lw + 1.2) + "," + (legY + lb + 3.6) +
      " Q" + (lx + lw * 0.5) + "," + (legY + lb + 4.4) + " " + (lx - 1.4) + "," + (legY + lb + 3.2) + " Z' fill='#150c12'/>");
    t.push("<path d='M" + (rx0 - 0.8) + "," + (legY + lb) + " L" + (rx0 + lw + 2.2) + "," + (legY + lb) + " L" + (rx0 + lw + 1.4) + "," + (legY + lb + 3.2) +
      " Q" + (rx0 + lw * 0.5) + "," + (legY + lb + 4.4) + " " + (rx0 - 1.2) + "," + (legY + lb + 3.6) + " Z' fill='#150c12'/>");
    t.push("<path d='M" + (lx - 1.6) + "," + (legY + lb + 3.6) + " Q" + (lx + lw * 0.45) + "," + (legY + lb + 4.1) + " " + (lx + lw + 0.8) + "," + (legY + lb + 3.5) +
      " M" + (rx0 - 0.8) + "," + (legY + lb + 3.5) + " Q" + (rx0 + lw * 0.55) + "," + (legY + lb + 4.1) + " " + (rx0 + lw + 1.8) + "," + (legY + lb + 3.6) + "'" +
      " stroke='#8a7a6a' stroke-width='.5' fill='none' opacity='.45'/>");

    /* Rumpf: Schultern, Taille und Hüften als eine Silhouette. */
    var shW = sw, taW = waist, hiW = hip;
    if (bd === 1) hiW = hip + 0.8;
    if (bd === 2) { taW = waist - 0.3; hiW = hip + 0.2; }
    if (bd === 5) { taW = waist - 0.5; hiW = hip + 0.6; }
    t.push("<path d='M" + (20 - shW) + ",28 Q" + (20 - shW * 0.88) + ",26.1 " + (20 - shW * 0.46) + ",25.8 L" +
      (20 + shW * 0.46) + ",25.8 Q" + (20 + shW * 0.88) + ",26.1 " + (20 + shW) + ",28 L" +
      (20 + hiW) + ",44.4 Q20,48.2 " + (20 - hiW) + ",44.4 Z' fill='" + kleid + "' stroke='#1a0e16' stroke-width='.5' opacity='.92'/>");
    t.push("<path d='M" + (20 - shW * 0.2) + ",26 L" + (20 - taW * 0.62) + ",35 L" + (20 - hiW * 0.72) + ",44 L" +
      (20 - shW) + ",44 L" + (20 - shW) + ",28 Q" + (20 - shW * 0.8) + ",26.4 " + (20 - shW * 0.2) + ",26 Z' fill='#000' opacity='.1'/>");
    t.push("<path d='M" + (20 + shW * 0.2) + ",26 L" + (20 + taW * 0.62) + ",35 L" + (20 + hiW * 0.72) + ",44 L" +
      (20 + shW) + ",44 L" + (20 + shW) + ",28 Q" + (20 + shW * 0.8) + ",26.4 " + (20 + shW * 0.2) + ",26 Z' fill='#000' opacity='.08'/>");
    t.push(elli(16.8, 33, 3.6, 5.2, "#fff", 0.08));
    if (bd === 1) {
      t.push("<path d='M" + (20 - hip - 1.2) + ",37 Q20,31 " + (20 + hip + 1.2) + ",37 L" + (20 + hip + 0.8) + ",44 Q20,48 " +
        (20 - hip - 0.8) + ",44 Z' fill='" + kleid + "'/>");
      t.push("<path d='M" + (20 - hip * 0.72) + ",32 Q" + (20 - hip * 0.8) + ",38 " + (20 - hip * 0.55) + ",43" +
        " M" + (20 + hip * 0.72) + ",32 Q" + (20 + hip * 0.8) + ",38 " + (20 + hip * 0.55) + ",43'" +
        " stroke='#1a0e16' stroke-width='.55' fill='none' opacity='.28'/>");
      t.push("<path d='M16.2,42.8 q3.8,1.8 7.6,0' stroke='#1a0e16' stroke-width='.65' fill='none' opacity='.4'/>");
      t.push("<circle cx='20' cy='39.4' r='.55' fill='#1a0e16' opacity='.35'/>");
    }
    if (bd === 5) {
      t.push("<path d='M" + (20 - shW) + ",28 Q" + (20 - shW * 0.86) + ",26.2 " + (20 - shW * 0.44) + ",25.9 L" +
        (20 - taW * 0.62) + ",33 L" + (20 - hiW * 0.82) + ",39 Q" + (20 - hiW) + ",42 " + (20 - hiW) + ",45" +
        " L" + (20 - shW) + ",45 Z' fill='#000' opacity='.09'/>");
      t.push("<path d='M" + (20 - taW * 0.9) + ",39 Q20,37.2 " + (20 + taW * 0.9) + ",39" +
        " M" + (20 - hip * 0.9) + ",42 Q20,40.2 " + (20 + hip * 0.9) + ",42'" +
        " stroke='#1a0e16' stroke-width='.5' fill='none' opacity='.22'/>");
    }

    /* Kragen, Knöpfe, Falten, Gürtel und Stoffmuster. */
    var hemd = hat(ex, "kittel") ? "#efeadd" : (hat(ex, "krawatte") || hat(ex, "fliege") ? "#e8e4dc" : null);
    if (hemd) {
      t.push("<path d='M" + (20 - 4.2) + ",25.8 L20,32 L" + (20 + 4.2) + ",25.8 L" + (20 + 2.4) + ",25.3 L20,29.2 L" +
        (20 - 2.4) + ",25.3 Z' fill='" + hemd + "'/>");
      t.push("<path d='M20,29.2 L" + (20 - 2.5) + ",32 L20,35 L" + (20 + 2.5) + ",32 Z' fill='#000' opacity='.07'/>");
    } else if (!c.offen) {
      t.push("<path d='M" + (20 - 3.4) + ",25.9 Q20,31.2 " + (20 + 3.4) + ",25.9 L" + (20 + 2.2) + ",25.4 Q20,29 " +
        (20 - 2.2) + ",25.4 Z' fill='" + c.skin + "'/>");
      t.push("<path d='M" + (20 - 3.8) + ",25.8 L" + (20 - 1.4) + ",28.2 L" + (20 - 3.0) + ",29.8 Z" +
        " M" + (20 + 3.8) + ",25.8 L" + (20 + 1.4) + ",28.2 L" + (20 + 3.0) + ",29.8 Z' fill='#fff' opacity='.1'/>");
    }
    if (!hat(ex, "krawatte") && !hat(ex, "fliege") && !hat(ex, "schal") && !c.offen) {
      for (var kn = 0; kn < 3; kn++) {
        t.push("<circle cx='20' cy='" + (33.2 + kn * 4.2) + "' r='.62' fill='" + (c.kette ? P.gold : "#1a0e16") + "' opacity='.65'/>");
      }
    }
    t.push("<path d='M" + (20 - shW * 0.92) + ",31 Q" + (20 - shW * 0.7) + ",35 " + (20 - hiW * 0.82) + ",42" +
      " M" + (20 + shW * 0.92) + ",31 Q" + (20 + shW * 0.7) + ",35 " + (20 + hiW * 0.82) + ",42" +
      " M" + (20 - hiW * 0.74) + ",42 Q20,43.4 " + (20 + hiW * 0.74) + ",42'" +
      " stroke='#1a0e16' stroke-width='.55' fill='none' opacity='.22'/>");
    t.push("<path d='M" + (20 - shW * 0.7) + ",29 Q" + (20 - shW * 0.5) + ",33 " + (20 - taW * 0.5) + ",40" +
      " M" + (20 + shW * 0.7) + ",29 Q" + (20 + shW * 0.5) + ",33 " + (20 + taW * 0.5) + ",40'" +
      " stroke='#fff' stroke-width='.45' fill='none' opacity='.1'/>");
    if (!c.schuerze && !hat(ex, "kittel")) {
      t.push("<path d='M" + (20 - hiW * 0.92) + ",44.1 Q20,45.2 " + (20 + hiW * 0.92) + ",44.1' stroke='#1a0e16' stroke-width='1' fill='none' opacity='.38'/>");
      t.push("<rect x='18.8' y='43.5' width='2.4' height='2.2' rx='.3' fill='" + P.goldTief + "' opacity='.85'/>");
    }
    if (c.muster && !hat(ex, "kittel")) {
      if (c.muster === 1) for (i = 0; i < 3; i++) t.push("<path d='M" + (15 + i * 5) + ",27 L" + (14 + i * 5.4) + ",44' stroke='#fff' stroke-width='.7' opacity='.12'/>");
      if (c.muster === 2) for (i = 0; i < 8; i++) t.push("<circle cx='" + (13 + (i * 7) % 15) + "' cy='" + (29 + (i * 5) % 14) + "' r='.55' fill='#fff' opacity='.2'/>");
      if (c.muster === 3) {
        for (i = 0; i < 3; i++) t.push("<path d='M12," + (31 + i * 4) + " L28," + (34 + i * 4) + " M16," + (27 + i * 5) + " L13," + (43 + i * 1) + "' stroke='#1a0e16' stroke-width='.5' opacity='.18'/>");
      }
    }
    if (hat(ex, "schlabber")) {
      t.push(elli(15.8, 36.5, 2.3, 1.7, "#5a3a2a", 0.35, -18));
      t.push(elli(24.0, 41.5, 1.6, 2.2, "#5a3a2a", 0.28, 12));
      t.push(elli(18.4, 43.2, 1.2, 1.0, "#3a2a1a", 0.25));
    }
    if (hat(ex, "mantel")) {
      t.push("<path d='M" + (20 - hiW * 0.78) + ",44 L" + (20 - hiW * 0.6) + ",39 M" + (20 + hiW * 0.78) + ",44 L" +
        (20 + hiW * 0.6) + ",39' stroke='#1a0e16' stroke-width='.7' opacity='.3'/>");
    }

    if (c.offen) {
      t.push("<rect x='17.5' y='28' width='5' height='17' fill='" + c.skin + "'/>");
      t.push("<rect x='10.5' y='27' width='6.2' height='20' fill='" + kleid + "'/>");
      t.push("<rect x='23.3' y='27' width='6.2' height='20' fill='" + kleid + "'/>");
    }
    if (hat(ex, "korsett")) {
      t.push("<path d='M13.5,31 h13 l1,14 h-15 z' fill='#24101c'/>");
      for (var ki = 0; ki < 4; ki++) {
        t.push("<path d='M15," + (33 + ki * 2.6) + " l10," + (-1.2) + "' stroke='" + P.pink + "' stroke-width='.55'/>");
      }
    }
    if (hat(ex, "kittel")) {
      t.push("<path d='M11,27 h6 l2,20 h-8 z' fill='#efeadd'/>");
      t.push("<path d='M29,27 h-6 l-2,20 h8 z' fill='#efeadd'/>");
      t.push("<path d='M20,27 l-3,4 l3,3 l3,-3 z' fill='#d8d2c4'/>");
      t.push("<circle cx='20' cy='36' r='.6' fill='#8a8478'/>");
      t.push("<circle cx='20' cy='40' r='.6' fill='#8a8478'/>");
    }
    if (hat(ex, "schlabber")) {
      t.push("<path d='M" + (20 - sw - 2) + ",28 L" + (20 - sw - 2) + ",45' stroke='#1a0e16' stroke-width='1' opacity='.4'/>");
      t.push("<path d='M" + (20 + sw + 2) + ",28 L" + (20 + sw + 2) + ",45' stroke='#1a0e16' stroke-width='1' opacity='.4'/>");
      t.push("<path d='M13,45 h14' stroke='#1a0e16' stroke-width='.7' opacity='.4'/>");
    }
    if (c.schuerze) {
      t.push("<path d='M14,30 h12 l1.6,16.5 q-7.6,3 -15.2,0 z' fill='" + (c.schuerze === true ? "#d9d3c4" : c.schuerze) + "'/>");
      t.push("<path d='M17,30 l3,5 l3,-5' stroke='#8a8478' stroke-width='.6' fill='none' opacity='.6'/>");
      if (c.id === "bernd" || id === "bernd") {
        t.push("<text x='20' y='40' text-anchor='middle' font-size='2.6' font-family='monospace' fill='#5a4a3a'>GRILL</text>");
      }
    }
    if (c.weste) {
      t.push("<path d='M11,27 h7 l-1.5,20 h-6 z' fill='#20242e'/>");
      t.push("<path d='M29,27 h-7 l1.5,20 h6 z' fill='#20242e'/>");
    }
    if (hat(ex, "leopard")) {
      for (var li = 0; li < 12; li++) {
        var lx0 = 11.5 + (li * 7) % 17, ly0 = 29.5 + (li * 5) % 16;
        t.push("<ellipse cx='" + lx0 + "' cy='" + ly0 + "' rx='.62' ry='.42' fill='#3a1a20' opacity='.7'/>");
        t.push("<ellipse cx='" + (lx0 + .22) + "' cy='" + (ly0 + .05) + "' rx='.22' ry='.14' fill='" + P.goldTief + "' opacity='.65'/>");
      }
    }
    if (hat(ex, "glitzer")) {
      for (var gi = 0; gi < 6; gi++) {
        t.push("<path d='M" + (12 + (gi * 9) % 17) + "," + (30 + (gi * 7) % 14) + " l1,2 l2,1 l-2,1 l-1,2 l-1,-2 l-2,-1 l2,-1 z' fill='" + P.gold + "' opacity='.8'/>");
      }
    }
    if (hat(ex, "krawatte")) {
      t.push("<path d='M20,27.2 l-1.3,2 l1.3,1.4 l1.3,-1.4 z' fill='#8a1f3a'/>");
      t.push("<path d='M20,30.8 l-1.7,2.4 l1.2,6.2 l.5,.8 l.5,-.8 l1.2,-6.2 z' fill='#8a1f3a'/>");
      t.push("<path d='M19.2,33 l1.6,4.2' stroke='#d05a78' stroke-width='.35' opacity='.5'/>");
    }
    if (hat(ex, "fliege")) {
      t.push("<path d='M20,29 l-4,-2 l0,4 z M20,29 l4,-2 l0,4 z' fill='#1a0e16'/>");
      t.push("<circle cx='20' cy='29' r='1.2' fill='#1a0e16'/>");
    }
    if (hat(ex, "halstuch")) {
      t.push("<circle cx='20' cy='29' r='3.2' fill='#c92a63'/>");
      t.push("<path d='M19,31 l1,6 l2,-5 z' fill='#c92a63'/>");
    }
    if (hat(ex, "schal")) {
      t.push("<path d='M15,27 q5,4 10,0 l0,3 q-5,3 -10,0 z' fill='#c9a25a'/>");
      t.push("<path d='M24,29 l1,9 l-3,0 l-1,-8 z' fill='#c9a25a'/>");
    }
    if (c.kette) {
      t.push("<path d='M16,27 q4,5 8,0' stroke='" + c.kette + "' stroke-width='1.4' fill='none'/>");
      t.push("<circle cx='20' cy='32' r='1.1' fill='" + c.kette + "'/>");
    }
    if (c.ausweis) {
      t.push("<rect x='22.5' y='32' width='4.6' height='6' rx='1' fill='" + P.ink + "'/>");
      t.push("<rect x='23.3' y='33.4' width='3' height='1.2' fill='" + P.pink + "'/>");
    }
    if (c.patch) {
      t.push("<rect x='23.5' y='31' width='4' height='3.4' rx='.8' fill='" + P.gold + "'/>");
    }
    if (hat(ex, "stethoskop")) {
      t.push("<path d='M16,27 q-2,10 4,10 q6,0 4,-10' stroke='#2a2a30' stroke-width='1.2' fill='none'/>");
      t.push("<circle cx='24' cy='37' r='1.8' fill='#8a8a92'/>");
      t.push("<circle cx='24' cy='37' r='1' fill='#2a2a30'/>");
    }

    /* Arme und Hände, je nach Haltung */
    var A = {
      0: [[8, 36, 7, 46], [32, 36, 33, 46]],
      1: [[8, 36, 7, 46], [32, 36, 26, 39.5]],
      2: [[17, 35, 24.5, 37.5], [23, 36, 15.5, 38.5]],
      3: [[6, 36, 10.5, 40], [34, 36, 29.5, 40]],
      4: [[7.5, 38, 8, 44.5], [32.5, 38, 32, 44.5]],
      5: [[11, 37, 12, 43], [29, 37, 28, 43]]
    }[pose] || [[8, 36, 7, 46], [32, 36, 33, 46]];
    var st = bd === 3 ? 4.2 : (bd === 2 ? 3.2 : 3.7);
    t.push("<path d='M" + (20 - sw + 1) + ",29 L" + A[0][0] + "," + A[0][1] + " L" + A[0][2] + "," + A[0][3] +
      "' stroke='" + sleeve + "' stroke-width='" + st + "' fill='none' stroke-linecap='round' stroke-linejoin='round'/>");
    t.push("<path d='M" + (20 + sw - 1) + ",29 L" + A[1][0] + "," + A[1][1] + " L" + A[1][2] + "," + A[1][3] +
      "' stroke='" + sleeve + "' stroke-width='" + st + "' fill='none' stroke-linecap='round' stroke-linejoin='round'/>");
    var handL = [A[0][2], A[0][3]], handR = [A[1][2], A[1][3]];
    var hFill = hat(ex, "handschuhe") ? "#f0ece4" : (pose === 2 ? sleeve : c.skin);
    t.push("<path d='M" + (handL[0] - 1.9) + "," + (handL[1] - 1.1) + " Q" + (handL[0] - 2.5) + "," + (handL[1] + 1.3) + " " + (handL[0] - 0.7) + "," + (handL[1] + 2.1) +
      " Q" + (handL[0] + 1.7) + "," + (handL[1] + 1.8) + " " + (handL[0] + 1.8) + "," + (handL[1] - 0.2) +
      " Q" + (handL[0] + 0.7) + "," + (handL[1] - 2.0) + " " + (handL[0] - 0.7) + "," + (handL[1] - 1.9) + " Z' fill='" + hFill + "'/>");
    t.push("<path d='M" + (handR[0] + 1.9) + "," + (handR[1] - 1.1) + " Q" + (handR[0] + 2.5) + "," + (handR[1] + 1.3) + " " + (handR[0] + 0.7) + "," + (handR[1] + 2.1) +
      " Q" + (handR[0] - 1.7) + "," + (handR[1] + 1.8) + " " + (handR[0] - 1.8) + "," + (handR[1] - 0.2) +
      " Q" + (handR[0] - 0.7) + "," + (handR[1] - 2.0) + " " + (handR[0] + 0.7) + "," + (handR[1] - 1.9) + " Z' fill='" + hFill + "'/>");
    t.push("<path d='M" + (handL[0] - 1.2) + "," + (handL[1] + 0.4) + " l1.4,0.8 M" + (handR[0] + 1.2) + "," + (handR[1] + 0.4) + " l-1.4,0.8' stroke='#1a0e16' stroke-width='.35' opacity='.4'/>");
    t.push("<path d='M" + (handL[0] - 0.4) + "," + (handL[1] - 0.2) + " l1.2,-0.5 M" + (handR[0] + 1.2) + "," + (handR[1] - 0.2) + " l-1.2,-0.5' stroke='#1a0e16' stroke-width='.3' opacity='.3'/>");
    if (pose === 2) {
      t.push("<path d='M11,33.5 L25,37.2 M29,33.8 L15,38.1' stroke='#1a0e16' stroke-width='.8' opacity='.35' fill='none'/>");
    }
    if (!hat(ex, "handschuhe")) {
      t.push("<path d='M" + (A[0][0] - 0.8) + "," + (A[0][1] + 1.7) + " q1.8,1 3.2,0.2 M" + (A[1][0] + 0.8) + "," + (A[1][1] + 1.7) + " q-1.8,1 -3.2,0.2' stroke='#1a0e16' stroke-width='.45' opacity='.25' fill='none'/>");
    } else {
      t.push("<path d='M" + (A[0][0] - 1) + "," + (A[0][1] + 1.4) + " h4 M" + (A[1][0] - 3) + "," + (A[1][1] + 1.4) + " h4' stroke='#c9c6d2' stroke-width='.6' opacity='.8'/>");
    }
    if (hat(ex, "tattoo")) {
      t.push("<path d='M9,34 l3,2 M8,37 l3,2 M9,40 l2,1' stroke='#1a2a3a' stroke-width='.8'/>");
    }
    if (hat(ex, "pelz")) {
      for (var pi = 0; pi < 5; pi++) {
        t.push("<circle cx='" + (11 + pi * 4.5) + "' cy='" + (27.5 + (pi % 2) * 1.2) + "' r='2.4' fill='#d8c8b8'/>");
      }
      t.push("<circle cx='" + (handL[0]) + "' cy='" + (handL[1] - 1) + "' r='2.6' fill='#d8c8b8'/>");
      t.push("<circle cx='" + (handR[0]) + "' cy='" + (handR[1] - 1) + "' r='2.6' fill='#d8c8b8'/>");
    }

    /* Hals und Kopf */
    t.push("<path d='M" + (18.4 + lean * 0.5) + "," + (hy + hr - 2) + " L" + (21.8 + lean * 0.5) + "," + (hy + hr - 2) +
      " L" + (22.5 + lean * 0.5) + "," + (hy + hr + 3.2) + " Q" + (20 + lean * 0.5) + "," + (hy + hr + 4.2) + " " +
      (17.5 + lean * 0.5) + "," + (hy + hr + 3.2) + " Z' fill='" + c.skin + "'/>");
    t.push("<path d='M" + (18.4 + lean * 0.5) + "," + (hy + hr - 1.8) + " L" + (20 + lean * 0.5) + "," + (hy + hr - 1.8) +
      " L" + (19.8 + lean * 0.5) + "," + (hy + hr + 3.4) + " L" + (17.5 + lean * 0.5) + "," + (hy + hr + 3.2) + " Z' fill='#000' opacity='.12'/>");
    t.push(elli(20 + lean * 0.5, hy + hr + 1.8, 2.8, 1.7, "#000", 0.1));
    t.push(kopf(c, 20 + lean * 0.6, hy + (c.gebueckt ? 1.8 : 0), hr));

    /* Requisiten in den Händen */
    var hx = handR[0], hyy = handR[1];
    if (hat(ex, "kaffee")) {
      t.push("<rect x='" + (hx + 1) + "' y='" + (hyy - 2.5) + "' width='4.2' height='4.4' rx='.7' fill='#e8e4dc'/>");
      t.push("<path d='M" + (hx + 5) + "," + (hyy - 1.2) + " q2,0 1.4,1.8 q-.6,1 -1.4,.6' stroke='#e8e4dc' stroke-width='.8' fill='none'/>");
      t.push("<path d='M" + (hx + 2) + "," + (hyy - 3.4) + " q1,-1.6 0,-3 M" + (hx + 3.4) + "," + (hyy - 3.4) + " q1,-1.6 0,-3' stroke='#c9c6d2' stroke-width='.5' fill='none' opacity='.7'/>");
    }
    if (hat(ex, "koffer")) {
      t.push("<rect x='" + (hx + 1) + "' y='" + (hyy - 2) + "' width='6' height='8.5' rx='.8' fill='#7a5a3a'/>");
      t.push("<path d='M" + (hx + 3) + "," + (hyy - 2) + " v-1.4 h2 v1.4' stroke='#3a2a1a' stroke-width='.7' fill='none'/>");
      t.push("<rect x='" + (hx + 1) + "' y='" + (hyy + 1.5) + "' width='6' height='.7' fill='#3a2a1a'/>");
    }
    if (hat(ex, "akten")) {
      t.push("<rect x='" + (hx + .5) + "' y='" + (hyy - 2) + "' width='6' height='5.2' rx='.4' fill='#c9a25a'/>");
      t.push("<path d='M" + (hx + 1.2) + "," + (hyy - .6) + " h4.4 M" + (hx + 1.2) + "," + (hyy + .8) + " h3.2' stroke='#5a3a1a' stroke-width='.4'/>");
    }
    if (hat(ex, "telefon")) {
      t.push("<rect x='" + (hx + .5) + "' y='" + (hyy - 2) + "' width='5.5' height='4.4' rx='.8' fill='#2a2a30'/>");
      t.push("<circle cx='" + (hx + 3.2) + "' cy='" + (hyy + .2) + "' r='1.4' fill='#8a8a92'/>");
      t.push("<path d='M" + (hx + .5) + "," + (hyy - 2) + " q2.5,-2 5,0' stroke='#1a0e16' stroke-width='1' fill='none'/>");
    }
    if (hat(ex, "aktentasche")) {
      t.push("<rect x='" + (hx + 1) + "' y='" + (hyy - 1.5) + "' width='6' height='5' rx='.7' fill='#4a3020'/>");
      t.push("<path d='M" + (hx + 2.5) + "," + (hyy - 1.5) + " q1.5,-2 3,0' stroke='#2a1a10' stroke-width='.7' fill='none'/>");
    }
    if (hat(ex, "handy")) {
      t.push("<rect x='" + (hx + 1) + "' y='" + (hyy - 3) + "' width='2.4' height='4.4' rx='.4' fill='#1a0e16' stroke='" + P.gold + "' stroke-width='.3'/>");
      t.push("<rect x='" + (hx + 1.5) + "' y='" + (hyy - 2.4) + "' width='1.4' height='2.6' fill='#8ad4ff'/>");
    }
    if (hat(ex, "glas")) {
      t.push("<path d='M" + hx + "," + (hyy - 4) + " h3 l-.4,3.4 h-2.2 z' fill='#f4ead8' opacity='.75'/>");
      t.push("<path d='M" + (hx + 1.5) + "," + (hyy - .6) + " v4 M" + (hx - .5) + "," + (hyy + 3.6) + " h4' stroke='#d8d2c4' stroke-width='.6'/>");
    }
    if (hat(ex, "flasche")) {
      t.push("<path d='M" + (hx + 1) + "," + (hyy - 5) + " h2 v2 l1,1.4 v4 h-4 v-4 l1,-1.4 z' fill='#3a6a4a'/>");
      t.push("<rect x='" + (hx + 1.5) + "' y='" + (hyy - 6) + "' width='1' height='1.2' fill='#8a6a3a'/>");
    }
    if (hat(ex, "pfeife")) {
      t.push("<circle cx='20' cy='31' r='1.4' fill='" + P.gold + "'/>");
      t.push("<path d='M20,32 q1,4 -2,6' stroke='" + P.gold + "' stroke-width='.6' fill='none'/>");
    }
    if (hat(ex, "tablett")) {
      t.push("<ellipse cx='" + (hx + 1) + "' cy='" + (hyy - 1) + "' rx='4.5' ry='1.2' fill='#c9c6d2'/>");
      t.push("<path d='M" + (hx + 1) + "," + (hyy - 5) + " h2 l-.3,2.8 h-1.4 z' fill='#f4ead8' opacity='.8'/>");
    }
    if (hat(ex, "mikrofon")) {
      t.push("<rect x='" + (hx + 1.5) + "' y='" + (hyy - 2) + "' width='1.4' height='5' rx='.6' fill='#2a2a30'/>");
      t.push("<circle cx='" + (hx + 2.2) + "' cy='" + (hyy - 3.2) + "' r='2' fill='#4a4a52'/>");
    }
    if (hat(ex, "kamera")) {
      t.push("<path d='M15,29 q5,4 10,0' stroke='#2a2a30' stroke-width='.8' fill='none'/>");
      t.push("<rect x='" + (hx - 1) + "' y='" + (hyy + 1.5) + "' width='6' height='4' rx='.6' fill='#2a2a30'/>");
      t.push("<circle cx='" + (hx + 3.5) + "' cy='" + (hyy + 3.5) + "' r='1.5' fill='#8ad4ff'/>");
    }
    if (hat(ex, "spatel")) {
      t.push("<path d='M" + hx + "," + (hyy + 1) + " l1.4,7' stroke='#8a8a92' stroke-width='.8'/>");
      t.push("<rect x='" + (hx - 1) + "' y='" + (hyy + 7) + "' width='4' height='2.4' rx='.5' fill='#c9c6d2'/>");
    }
    if (hat(ex, "muenze")) {
      t.push("<circle cx='" + (hx + 1) + "' cy='" + (hyy - 1.5) + "' r='2' fill='" + P.gold + "' stroke='" + P.goldTief + "' stroke-width='.5'/>");
      t.push("<path d='M" + (hx + 1) + "," + (hyy - 2.5) + " v2' stroke='" + P.goldTief + "' stroke-width='.5'/>");
    }
    if (hat(ex, "kleeblatt")) {
      t.push("<circle cx='" + (hx + .6) + "' cy='" + (hyy - 3) + "' r='1.2' fill='#4a9a4a'/>");
      t.push("<circle cx='" + (hx + 2.4) + "' cy='" + (hyy - 3) + "' r='1.2' fill='#4a9a4a'/>");
      t.push("<circle cx='" + (hx + 1.5) + "' cy='" + (hyy - 4.4) + "' r='1.2' fill='#4a9a4a'/>");
      t.push("<path d='M" + (hx + 1.5) + "," + (hyy - 2.4) + " v3' stroke='#3a7a3a' stroke-width='.6'/>");
    }
    if (hat(ex, "rose")) {
      t.push("<path d='M" + (hx + 1) + "," + (hyy - 2) + " v5' stroke='#3a7a3a' stroke-width='.7'/>");
      t.push("<circle cx='" + (hx + 1) + "' cy='" + (hyy - 3.4) + "' r='1.6' fill='#c92a4a'/>");
      t.push("<path d='M" + (hx + 1) + "," + (hyy) + " q2,1 2,2' stroke='#3a7a3a' stroke-width='.6' fill='none'/>");
    }
    if (hat(ex, "schuettler")) {
      t.push("<path d='M" + (hx + .5) + "," + (hyy - 4) + " h3.6 l-.5,6 h-2.6 z' fill='#c9c6d2'/>");
      t.push("<rect x='" + (hx + .8) + "' y='" + (hyy - 5.4) + "' width='3' height='1.5' rx='.4' fill='#8a8a92'/>");
    }
    if (hat(ex, "werkzeug")) {
      t.push("<path d='M" + (hx + 1) + "," + (hyy + 1) + " l1,6' stroke='#c9c6d2' stroke-width='1.2'/>");
      t.push("<path d='M" + (hx - .4) + "," + (hyy + 7) + " q1.4,-2 3.6,0' stroke='#c9c6d2' stroke-width='1.2' fill='none'/>");
    }
    if (hat(ex, "peitsche")) {
      t.push("<path d='M" + (hx - 1) + "," + (hyy - 1) + " q12,10 4,20 q-3,4 -6,2' stroke='#1a0e16' stroke-width='1.1' fill='none'/>");
      t.push("<rect x='" + (hx - 2) + "' y='" + (hyy - 3) + "' width='2' height='4' rx='.6' fill='#4a3020'/>");
    }
    if (hat(ex, "stock")) {
      t.push("<path d='M" + (hx + 1) + "," + (hyy) + " v" + (63 - hyy) + "' stroke='#6b4a3a' stroke-width='1.3'/>");
      t.push("<path d='M" + (hx) + "," + (hyy - .5) + " q2,-2 3,0' stroke='#6b4a3a' stroke-width='1.3' fill='none'/>");
    }

    return "<g>" + t.join("") + "</g>";
  }

  function platziere(art, id, x, y, s) {
    return "<g transform='translate(" + x + "," + y + ") scale(" + (s || 1) + ")'>" + gFigur(art, id) + "</g>";
  }

  function figur(art, id) {
    return "<svg class='rg-fig' viewBox='0 0 40 64' role='img' aria-hidden='true'>" + gFigur(art || "gast", id) + "</svg>";
  }

  /* Brustbild für Karten: gleiche Frisur, gleiche Accessoires. */
  /* Brustbild für Karten: dieselbe Gesichtsform, Frisur, Haltung und
     dieselben Requisiten wie die ganze Figur. */
  function portrait(art, id, g) {
    var c = artDaten(art, id, g);
    var bd = c.body || 0;
    var SH = [26, 31, 21, 33, 23, 29][bd] || 26;
    var ex = c.extra || "";
    var t = [];
    t.push("<rect x='0' y='0' width='64' height='64' fill='" + P.flaeche + "'/>");
    t.push("<circle cx='32' cy='33' r='29' fill='" + P.flaecheHell + "' opacity='.55'/>");
    t.push("<path d='M" + (32 - SH) + ",64 Q" + (32 - SH) + ",53 " + (32 - 12) + ",50 L" + (32 + 12) + ",50 Q" +
      (32 + SH) + ",53 " + (32 + SH) + ",64 Z' fill='" + (hat(ex, "kittel") ? "#efeadd" : c.kleid) + "'/>");
    t.push("<path d='M" + (32 - SH) + ",64 Q" + (32 - SH) + ",53 " + (32 - 20) + ",50 L" + (32 - 13) + ",50 L" +
      (32 - 14) + ",64 Z' fill='#000' opacity='.12'/>");
    t.push("<path d='M" + (32 + SH) + ",64 Q" + (32 + SH) + ",53 " + (32 + 20) + ",50 L" + (32 + 13) + ",50 L" +
      (32 + 14) + ",64 Z' fill='#000' opacity='.1'/>");
    t.push(elli(25, 57, 5.2, 8, "#fff", 0.07));

    /* Hemd, Kragen, Knöpfe und Stofffalten im Brustbild. */
    var phemd = hat(ex, "kittel") ? "#efeadd" : (hat(ex, "krawatte") || hat(ex, "fliege") ? "#e8e4dc" : null);
    if (phemd) {
      t.push("<path d='M25,50 L32,61 L39,50 L36,49 L32,55 L28,49 Z' fill='" + phemd + "'/>");
      t.push("<path d='M32,55 L27,64 L37,64 Z' fill='#000' opacity='.06'/>");
    } else if (!c.offen) {
      t.push("<path d='M27,50 Q32,59 37,50 L35,49 Q32,54 29,49 Z' fill='" + c.skin + "'/>");
    }
    if (!hat(ex, "krawatte") && !hat(ex, "fliege") && !hat(ex, "schal") && !c.offen) {
      for (var pkn = 0; pkn < 2; pkn++) t.push("<circle cx='32' cy='" + (57 + pkn * 5) + "' r='.9' fill='" + (c.kette ? P.gold : "#1a0e16") + "' opacity='.6'/>");
    }
    t.push("<path d='M" + (32 - SH * 0.72) + ",52 Q" + (32 - SH * 0.5) + ",57 " + (32 - SH * 0.42) + ",63" +
      " M" + (32 + SH * 0.72) + ",52 Q" + (32 + SH * 0.5) + ",57 " + (32 + SH * 0.42) + ",63" +
      " M24,60 Q32,62 40,60' stroke='#1a0e16' stroke-width='.6' fill='none' opacity='.2'/>");
    t.push("<path d='M24,53 q3,6 3,11 M40,53 q-3,6 -3,11' stroke='#fff' stroke-width='.55' fill='none' opacity='.12'/>");
    if (c.muster && !hat(ex, "kittel")) {
      if (c.muster === 1) for (var pmi = 0; pmi < 3; pmi++) t.push("<path d='M" + (20 + pmi * 6) + ",50 L" + (18 + pmi * 6.4) + ",64' stroke='#fff' stroke-width='.8' opacity='.1'/>");
      if (c.muster === 2) for (var pmi = 0; pmi < 8; pmi++) t.push("<circle cx='" + (16 + (pmi * 9) % 32) + "' cy='" + (53 + (pmi * 5) % 10) + "' r='.65' fill='#fff' opacity='.18'/>");
      if (c.muster === 3) for (var pmi = 0; pmi < 3; pmi++) t.push("<path d='M12," + (55 + pmi * 3) + " L52," + (58 + pmi * 3) + " M20," + (50 + pmi * 4) + " L14," + (64) + "' stroke='#1a0e16' stroke-width='.55' opacity='.16'/>");
    }
    if (hat(ex, "schlabber")) {
      t.push(elli(24, 55, 3.2, 2.2, "#5a3a2a", 0.35, -18));
      t.push(elli(38, 61, 2.2, 3, "#5a3a2a", 0.28, 12));
    }
    if (hat(ex, "mantel")) {
      t.push("<path d='M22,64 L24,56 M42,64 L40,56' stroke='#1a0e16' stroke-width='.8' opacity='.28'/>");
    }

    if (hat(ex, "kittel")) {
      t.push("<path d='M24,50 L20,64 L28,64 L30,52 Z' fill='#d8d2c4'/>");
      t.push("<path d='M40,50 L44,64 L36,64 L34,52 Z' fill='#d8d2c4'/>");
      t.push("<circle cx='32' cy='57' r='1' fill='#8a8478'/>");
    }
    if (hat(ex, "korsett")) {
      t.push("<path d='M23,51 h18 l-1,13 h-16 z' fill='#24101c'/>");
      for (var ki = 0; ki < 4; ki++) {
        t.push("<path d='M25," + (54 + ki * 2.2) + " l14," + (-1) + "' stroke='" + P.pink + "' stroke-width='.6'/>");
      }
    }
    if (c.schuerze) {
      t.push("<path d='M25,51 h14 l2,13 h-18 z' fill='" + (c.schuerze === true ? "#d9d3c4" : c.schuerze) + "'/>");
      t.push("<path d='M28,51 l4,5 l4,-5' stroke='#8a8478' stroke-width='.7' fill='none' opacity='.6'/>");
    }
    if (c.weste) {
      t.push("<path d='M8,64 q2,-11 14,-13 l-2,13 z' fill='#20242e'/>");
      t.push("<path d='M56,64 q-2,-11 -14,-13 l2,13 z' fill='#20242e'/>");
    }
    if (hat(ex, "leopard")) {
      for (var li = 0; li < 18; li++) {
        var plx = 10 + (li * 11) % 45, ply = 51.5 + (li * 7) % 12;
        t.push("<ellipse cx='" + plx + "' cy='" + ply + "' rx='.95' ry='.62' fill='#3a1a20' opacity='.7'/>");
        t.push("<ellipse cx='" + (plx + .3) + "' cy='" + (ply + .08) + "' rx='.34' ry='.2' fill='" + P.goldTief + "' opacity='.65'/>");
      }
    }
    if (hat(ex, "glitzer")) {
      for (var gi = 0; gi < 8; gi++) {
        t.push("<path d='M" + (10 + (gi * 13) % 45) + "," + (51 + (gi * 5) % 12) + " l1.4,2.6 l2.6,1.4 l-2.6,1.4 l-1.4,2.6 l-1.4,-2.6 l-2.6,-1.4 l2.6,-1.4 z' fill='" + P.gold + "' opacity='.85'/>");
      }
    }
    if (hat(ex, "pelz")) {
      for (var pi = 0; pi < 9; pi++) {
        t.push("<circle cx='" + (9 + pi * 5.8) + "' cy='" + (50 + (pi % 2) * 2) + "' r='3.2' fill='#d8c8b8'/>");
      }
    }
    if (hat(ex, "krawatte")) {
      t.push("<path d='M32,48.2 l-2,2.8 l2,2 l2,-2 z' fill='#8a1f3a'/>");
      t.push("<path d='M32,53 l-2.6,3.4 l1.8,7.6 l.8,1.2 l.8,-1.2 l1.8,-7.6 z' fill='#8a1f3a'/>");
      t.push("<path d='M30.8,56 l2.4,6' stroke='#d05a78' stroke-width='.55' opacity='.5'/>");
    }
    if (hat(ex, "fliege")) {
      t.push("<path d='M32,52 l-6,-3 l0,6 z M32,52 l6,-3 l0,6 z' fill='#1a0e16'/>");
      t.push("<circle cx='32' cy='52' r='1.8' fill='#1a0e16'/>");
    }
    if (hat(ex, "halstuch")) {
      t.push("<circle cx='32' cy='52' r='4.6' fill='#c92a63'/>");
      t.push("<path d='M30,55 l2,7 l3,-6 z' fill='#c92a63'/>");
    }
    if (hat(ex, "schal")) {
      t.push("<path d='M24,49 q8,6 16,0 l0,4 q-8,5 -16,0 z' fill='#c9a25a'/>");
      t.push("<path d='M38,51 l2,12 l-5,0 l-1,-11 z' fill='#c9a25a'/>");
    }
    if (c.kette) {
      t.push("<path d='M24,50 q8,8 16,0' stroke='" + c.kette + "' stroke-width='2' fill='none'/>");
      t.push("<circle cx='32' cy='57' r='1.6' fill='" + c.kette + "'/>");
    }
    if (hat(ex, "stethoskop")) {
      t.push("<path d='M22,49 q-3,12 6,12 q9,0 6,-12' stroke='#2a2a30' stroke-width='1.8' fill='none'/>");
      t.push("<circle cx='34' cy='61' r='2.6' fill='#8a8a92'/>");
      t.push("<circle cx='34' cy='61' r='1.4' fill='#2a2a30'/>");
    }
    if (c.ausweis) {
      t.push("<rect x='38' y='56' width='7' height='8' rx='1' fill='" + P.ink + "'/>");
      t.push("<rect x='39' y='58' width='5' height='1.6' fill='" + P.pink + "'/>");
    }
    t.push("<path d='M27,40 L37,40 L38.2,50 Q32,53 25.8,50 Z' fill='" + c.skin + "'/>");
    t.push("<path d='M27,40 L32,40 L31.8,49 Q28.4,50 27,48.4 Z' fill='#000' opacity='.12'/>");
    t.push("<path d='M27,40 Q32,44.6 37,40 L37,44 Q32,48 27,44 Z' fill='#000' opacity='.1'/>");
    t.push(kopf(c, 32, 29, 15.2));
    return "<svg class='rg-portrait' viewBox='0 0 64 64' role='img' aria-hidden='true'>" + t.join("") + "</svg>";
  }

  /* ------------------------------------------------------------- Szenen */
  function rahmen(inner) {
    return "<svg class='rg-svg' viewBox='0 0 320 150' role='img' aria-hidden='true' preserveAspectRatio='xMidYMid meet'>" + inner + "</svg>";
  }

  /* --- Dreck, Rost und Protz: kleine Bausteine für alle Szenen --------- */
  function fleck(x, y, r, farbe, o) {
    return "<circle cx='" + x + "' cy='" + y + "' r='" + r + "' fill='" + farbe + "' opacity='" + (o || ".16") + "'/>";
  }
  function risse(x, y, s) {
    return "<path d='M" + x + "," + y + " l" + (4 * s) + "," + (3 * s) + " l" + (-3 * s) + "," + (4 * s) +
      " l" + (5 * s) + "," + (2 * s) + "' stroke='" + P.dunkel + "' stroke-width='1' fill='none' opacity='.4'/>";
  }
  function graffiti(x, y) {
    return "<path d='M" + x + "," + y + " q6,-7 12,0 q6,7 12,0' stroke='" + P.pink + "' stroke-width='2' fill='none' opacity='.55'/>" +
      "<path d='M" + (x + 3) + "," + (y + 7) + " l15,-4' stroke='" + P.gold + "' stroke-width='1.6' fill='none' opacity='.5'/>";
  }
  function neonRohr(x, y, w, farbe, kaputt) {
    var t2 = "<rect x='" + x + "' y='" + y + "' width='" + (w + 4) + "' height='6' rx='3' fill='" + farbe + "' opacity='.18'/>";
    t2 += "<rect x='" + x + "' y='" + (y + 1) + "' width='" + Math.round(w * (kaputt ? 0.42 : 1)) + "' height='3' rx='1.5' fill='" + farbe + "' opacity='" + (kaputt ? ".5" : ".95") + "'/>";
    if (!kaputt) t2 += "<rect x='" + (x + 2) + "' y='" + (y + 3) + "' width='" + Math.max(4, w - 6) + "' height='2' rx='1' fill='" + P.ink + "' opacity='.5'/>";
    else t2 += "<rect x='" + (x + Math.round(w * 0.55)) + "' y='" + (y + 1) + "' width='" + Math.round(w * 0.2) + "' height='3' fill='" + farbe + "' opacity='.28'/>";
    return t2;
  }
  function muell(x, y) {
    var s2 = "<rect x='" + x + "' y='" + (y - 14) + "' width='16' height='16' rx='5' fill='" + P.muted + "' opacity='.55'/>";
    s2 += "<rect x='" + (x + 14) + "' y='" + (y - 11) + "' width='13' height='13' rx='4' fill='" + P.goldTief + "' opacity='.45'/>";
    s2 += "<rect x='" + (x + 6) + "' y='" + (y - 20) + "' width='4' height='8' rx='1' fill='" + P.gut + "' opacity='.5'/>";
    s2 += "<rect x='" + (x - 4) + "' y='" + (y - 3) + "' width='34' height='3' rx='1.5' fill='" + P.dunkel + "' opacity='.35'/>";
    return s2;
  }
  function prunkEcke(x, y) {
    return "<rect x='" + x + "' y='" + y + "' width='4' height='30' fill='" + P.gold + "' opacity='.8'/>" +
      "<circle cx='" + (x + 2) + "' cy='" + (y - 3) + "' r='3' fill='" + P.gold + "'/>";
  }

  function schrift(x, y, txt, groesse, farbe, dreh, gewicht) {
    return "<text x='" + x + "' y='" + y + "' text-anchor='middle' font-family='system-ui,sans-serif' font-size='" +
      (groesse || 6) + "' font-weight='" + (gewicht || 700) + "' fill='" + (farbe || P.dunkel) + "'" +
      (dreh ? " transform='rotate(" + dreh + " " + x + " " + y + ")'" : "") + ">" + txt + "</text>";
  }
  function zeitung(x, y, dreh) {
    return "<g transform='rotate(" + (dreh || 0) + " " + x + " " + y + ")'>" +
      "<rect x='" + x + "' y='" + y + "' width='16' height='11' fill='" + P.flaecheHell + "' stroke='" + P.muted + "' stroke-width='.6' opacity='.85'/>" +
      "<rect x='" + (x + 2) + "' y='" + (y + 2) + "' width='12' height='1.3' fill='" + P.muted + "' opacity='.6'/>" +
      "<rect x='" + (x + 2) + "' y='" + (y + 4.8) + "' width='9' height='1' fill='" + P.muted + "' opacity='.45'/>" +
      "<rect x='" + (x + 2) + "' y='" + (y + 6.8) + "' width='11' height='1' fill='" + P.muted + "' opacity='.45'/>" +
      "</g>";
  }
  function kippen(x, y) {
    var o = "";
    for (var i = 0; i < 5; i++) {
      var kx = x + (i * 7) % 26, ky = y + (i * 5) % 9;
      o += "<rect x='" + kx + "' y='" + ky + "' width='4' height='1.4' rx='.7' fill='" + P.ink +
        "' opacity='.5' transform='rotate(" + (i * 23 % 60 - 30) + " " + kx + " " + ky + ")'/>";
      o += "<circle cx='" + (kx + 4.4) + "' cy='" + (ky + .7) + "' r='.7' fill='" + P.schlecht + "' opacity='.55'/>";
    }
    return o;
  }
  function kabel(x, y) {
    return "<path d='M" + x + "," + y + " q10,8 20,2 q10,-6 18,4 q6,8 16,2' stroke='" + P.dunkel +
      "' stroke-width='2' fill='none' opacity='.6'/>";
  }
  function kiste(x, y, w, h, farbe) {
    return "<rect x='" + x + "' y='" + (y - h) + "' width='" + w + "' height='" + h + "' rx='1' fill='" +
      (farbe || P.goldTief) + "' opacity='.75'/>" +
      "<rect x='" + (x + w / 2 - 1) + "' y='" + (y - h) + "' width='2' height='" + h + "' fill='" + P.dunkel + "' opacity='.3'/>";
  }
  function pflaster(x, y) {
    return "<path d='M" + x + "," + y + " l9,-3 l12,4 l-2,5 l-14,2 z' fill='" + P.dunkel + "' opacity='.22'/>" +
      "<path d='M" + (x + 3) + "," + (y + 3) + " l8,2 l-3,4' stroke='" + P.muted + "' stroke-width='.8' fill='none' opacity='.5'/>";
  }

  /* Verkaufsstand: erst Bretterbude mit schiefem Schirm, dann Kiosk. */
  function verkaufsstand(st) {
    var t = [];
    if (st === 0) {
      t.push("<rect x='232' y='96' width='48' height='4' rx='1' fill='" + P.goldTief + "' opacity='.7'/>");
      t.push("<rect x='236' y='100' width='3' height='10' fill='" + P.dunkel + "' opacity='.6'/>");
      t.push("<rect x='273' y='100' width='3' height='10' fill='" + P.dunkel + "' opacity='.6'/>");
      t.push(kiste(238, 96, 12, 9, P.muted));
      t.push("<g transform='rotate(12 256 62)'><rect x='255' y='60' width='3' height='40' fill='" + P.muted + "'/>" +
        "<path d='M228,58 q28,-14 56,0 q-6,8 -28,8 q-22,0 -28,-8 z' fill='" + P.pink + "' opacity='.55'/>" +
        "<path d='M232,58 l8,-2 l-3,8 z' fill='" + P.goldTief + "' opacity='.5'/></g>");
      t.push(schrift(256, 106, "ALLES 1EURO", 6, P.ink, -2));
      t.push(schrift(256, 92, "RAMPE", 5, P.pink, 4));
    } else if (st === 1) {
      t.push("<rect x='234' y='94' width='44' height='5' rx='1' fill='" + P.goldTief + "' opacity='.8'/>");
      t.push("<rect x='238' y='99' width='3' height='11' fill='" + P.dunkel + "' opacity='.6'/>");
      t.push("<rect x='271' y='99' width='3' height='11' fill='" + P.dunkel + "' opacity='.6'/>");
      t.push("<rect x='256' y='64' width='3' height='30' fill='" + P.muted + "'/>");
      t.push("<path d='M236,64 q20,-9 40,0 q-4,6 -20,6 q-16,0 -20,-6 z' fill='" + P.pink + "' opacity='.7'/>");
      t.push(schrift(256, 91, "KIOSK", 6, P.dunkel));
    } else {
      t.push("<rect x='232' y='88' width='52' height='22' rx='2' fill='" + P.flaecheHell + "' stroke='" + P.gold + "'/>");
      t.push("<rect x='232' y='88' width='52' height='4' fill='" + P.gold + "' opacity='.9'/>");
      t.push(schrift(258, 101, "24H", 7, P.gold));
      t.push(neonRohr(238, 78, 40, P.pink, false));
    }
    return t.join("");
  }

  /* Gag 1: Riesiges Podest, winziges Produkt, daneben die prahlerische Packung. */
  function schwindel(x, y) {
    var t2 = "";
    t2 += "<rect x='" + x + "' y='" + (y - 5) + "' width='40' height='5' rx='1' fill='" + P.goldTief + "'/>";
    t2 += "<rect x='" + (x + 5) + "' y='" + (y - 9) + "' width='30' height='4' fill='" + P.gold + "' opacity='.8'/>";
    t2 += "<rect x='" + (x + 12) + "' y='" + (y - 25) + "' width='8' height='16' fill='" + P.gold + "'/>";
    t2 += "<rect x='" + (x + 9) + "' y='" + (y - 28) + "' width='14' height='3' rx='1' fill='" + P.gold + "'/>";
    /* Sternenkranz, damit das Nichts wie ein Wunder aussieht */
    t2 += "<circle cx='" + (x + 16) + "' cy='" + (y - 38) + "' r='8' fill='" + P.gold + "' opacity='.18'/>";
    for (var i = 0; i < 6; i++) {
      var a = i * 1.05;
      t2 += "<rect x='" + (x + 16 + Math.cos(a) * 9 - 0.6) + "' y='" + (y - 38 + Math.sin(a) * 9 - 0.6) +
        "' width='1.2' height='1.2' fill='" + P.gold + "'/>";
    }
    /* Das eigentliche Produkt: ein Flakon von der Groesse eines Daumens */
    t2 += "<rect x='" + (x + 14) + "' y='" + (y - 34) + "' width='4' height='6' rx='1' fill='" + P.pink + "'/>";
    t2 += "<rect x='" + (x + 15) + "' y='" + (y - 36) + "' width='2' height='2' fill='" + P.ink + "'/>";
    /* Die Packung: riesig, schraeg, vollmundig */
    t2 += "<g transform='rotate(-7 " + (x + 32) + " " + (y - 12) + ")'>" +
      "<rect x='" + (x + 24) + "' y='" + (y - 28) + "' width='16' height='28' rx='1' fill='" + P.pink + "'/>" +
      "<rect x='" + (x + 24) + "' y='" + (y - 28) + "' width='16' height='5' fill='" + P.gold + "'/>" +
      schrift(x + 32, y - 14, "XXL", 5, P.ink) + "</g>";
    /* Und daneben das erbaermliche Original: flach, schief, halb leer */
    t2 += "<rect x='" + (x + 2) + "' y='" + (y - 5) + "' width='5' height='5' rx='1' fill='" + P.muted + "' transform='rotate(9 " + (x + 4) + " " + (y - 3) + ")'/>";
    t2 += "<path d='M" + (x + 9) + "," + (y - 3) + " l8,-2 l1,4 l-8,1 z' fill='" + P.flaecheHell + "'/>";
    return t2;
  }
  /* Gag 2: gefegte Spur und der Dreck, der prompt wieder da ist. */
  function kehrspur(x, y, w) {
    return "<path d='M" + x + "," + y + " q" + Math.round(w / 2) + ",-4 " + w + ",0' stroke='" + P.flaecheHell +
      "' stroke-width='3' fill='none' opacity='.55' stroke-linecap='round'/>" +
      "<path d='M" + x + "," + (y + 3) + " q" + Math.round(w / 2) + ",-3 " + w + ",0' stroke='" + P.pink +
      "' stroke-width='.8' fill='none' opacity='.35'/>";
  }
  function dreckshaufen(x, y) {
    return "<path d='M" + x + "," + y + " q4,-7 9,-5 q6,-3 9,5 z' fill='" + P.dunkel + "' opacity='.55'/>" +
      "<circle cx='" + (x + 5) + "' cy='" + (y - 6) + "' r='1.4' fill='" + P.muted + "' opacity='.7'/>" +
      "<circle cx='" + (x + 12) + "' cy='" + (y - 8) + "' r='1.1' fill='" + P.goldTief + "' opacity='.6'/>" +
      "<path d='M" + (x + 3) + "," + (y - 4) + " l3,-2' stroke='" + P.ink + "' stroke-width='.8' opacity='.4'/>";
  }
  function funken(x, y) {
    return "<path d='M" + x + "," + y + " l-4,-7 M" + x + "," + y + " l5,-8 M" + x + "," + y + " l-8,-3' stroke='" +
      P.gold + "' stroke-width='1' opacity='.8'/>" +
      "<circle cx='" + x + "' cy='" + y + "' r='1.6' fill='" + P.ink + "'/>";
  }
  function sternBoden(x, y) {
    return "<ellipse cx='" + x + "' cy='" + y + "' rx='13' ry='4' fill='" + P.gold + "' opacity='.35'/>" +
      "<path d='M" + x + "," + (y - 9) + " l2.6,5.4 6,.7 -4.4,4.1 1.1,5.9 -5.3,-2.9 -5.3,2.9 1.1,-5.9 -4.4,-4.1 6,-.7 z' fill='" + P.gold + "' opacity='.85'/>";
  }

  function strasse(stufe) {
    var st = Math.max(0, Math.min(2, Math.round(zahl(stufe, 0))));
    var t = [];
    t.push("<rect x='0' y='0' width='320' height='92' fill='" + P.bg2 + "'/>");
    t.push("<circle cx='272' cy='26' r='11' fill='" + P.gold + "' opacity='" + (st === 0 ? ".55" : ".85") + "'/>");
    t.push("<rect x='0' y='92' width='320' height='18' fill='" + P.flaecheHell + "' stroke='" + P.rand + "' stroke-width='1.5'/>");
    t.push("<rect x='0' y='110' width='320' height='40' fill='" + P.bg + "'/>");
    for (var i = 0; i < 6; i++) t.push("<rect x='" + (10 + i * 54) + "' y='128' width='26' height='4' rx='2' fill='" + P.muted + "' opacity='.5'/>");

    /* Hausfassade rechts */
    t.push("<rect x='258' y='30' width='62' height='80' fill='" + P.flaeche + "' stroke='" + P.rand + "' stroke-width='1.5'/>");
    t.push("<rect x='258' y='30' width='62' height='6' fill='" + P.pink + "' opacity='" + (st === 0 ? ".3" : ".6") + "'/>");
    t.push("<rect x='286' y='58' width='18' height='52' fill='" + P.bg2 + "'/>");
    t.push("<circle cx='290' cy='84' r='1.6' fill='" + P.gold + "'/>");

    if (st === 0) {
      /* Abgeplatzter Putz, Risse, Schmiererei */
      t.push("<path d='M262,34 l10,4 l-4,12 l-8,-3 z' fill='" + P.flaecheHell + "' opacity='.9'/>");
      t.push("<path d='M296,44 l12,-3 l2,10 l-11,4 z' fill='" + P.flaecheHell + "' opacity='.8'/>");
      t.push("<path d='M264,70 l7,9 l-3,14' stroke='" + P.dunkel + "' stroke-width='1.6' fill='none' opacity='.35'/>");
      t.push(fleck(300, 100, 6, P.dunkel, ".25"));
      t.push(graffiti(262, 44));
      t.push(neonRohr(284, 38, 22, P.pink, true));
      /* Strassenraum: Flickwerk, Papier, Kippen, Pfuetze */
      t.push(pflaster(24, 96) + pflaster(64, 104) + pflaster(168, 98));
      t.push("<ellipse cx='198' cy='105' rx='15' ry='3.4' fill='" + P.muted + "' opacity='.25'/>");
      t.push("<ellipse cx='112' cy='94' rx='6' ry='2' fill='" + P.dunkel + "' opacity='.3'/>");
      t.push(zeitung(126, 104, -9) + zeitung(208, 100, 7) + zeitung(58, 100, 4));
      t.push(kippen(92, 106));
      t.push(muell(278, 110));
      t.push(verkaufsstand(0));
      /* Schiefe Laterne */
      t.push("<path d='M46,110 l-9,-76' stroke='" + P.muted + "' stroke-width='4' stroke-linecap='round'/>");
      t.push("<path d='M37,34 l-9,-1' stroke='" + P.muted + "' stroke-width='3' stroke-linecap='round'/>");
      t.push("<circle cx='27' cy='31' r='8' fill='" + P.gold + "' opacity='.4'/>");
      t.push("<circle cx='27' cy='31' r='3.4' fill='" + P.bg2 + "' opacity='.5'/>");
      t.push("<circle cx='27' cy='42' r='5' fill='" + P.gold + "' opacity='.1'/>");
    } else if (st === 1) {
      t.push(graffiti(262, 44));
      t.push(neonRohr(284, 38, 22, P.pink, false));
      t.push(zeitung(120, 104, -4));
      t.push(muell(278, 110));
      t.push(verkaufsstand(1));
      t.push("<rect x='42' y='34' width='4' height='76' rx='2' fill='" + P.muted + "'/>");
      t.push("<rect x='34' y='32' width='20' height='4' rx='2' fill='" + P.muted + "'/>");
      t.push("<circle cx='44' cy='27' r='9' fill='" + P.gold + "' opacity='.85'/>");
      t.push("<circle cx='44' cy='27' r='4' fill='" + P.bg2 + "' opacity='.45'/>");
    } else {
      t.push(prunkEcke(262, 34) + prunkEcke(302, 34));
      t.push("<rect x='280' y='66' width='28' height='44' fill='" + P.pink + "' opacity='.2'/>");
      t.push(neonRohr(272, 38, 40, P.gold, false));
      t.push("<rect x='258' y='105' width='48' height='5' fill='" + P.pink + "' opacity='.55'/>");
      t.push("<rect x='264' y='92' width='3' height='18' fill='" + P.gold + "'/>");
      t.push("<circle cx='265.5' cy='91' r='2.4' fill='" + P.gold + "'/>");
      t.push("<rect x='296' y='92' width='3' height='18' fill='" + P.gold + "'/>");
      t.push("<circle cx='297.5' cy='91' r='2.4' fill='" + P.gold + "'/>");
      t.push("<path d='M267,98 q15,8 30,0' stroke='" + P.pink + "' stroke-width='2' fill='none' opacity='.8'/>");
      /* Lichterkette von der Laterne zum Haus: der Aufstieg ist sichtbar */
      t.push("<path d='M44,30 q106,20 214,4' stroke='" + P.muted + "' stroke-width='.8' fill='none' opacity='.7'/>");
      for (var lk = 1; lk < 9; lk++) {
        var lx2 = 44 + lk * 26, ly2 = 30 + (lk * 2) - (lk * lk * 0.26);
        t.push("<circle cx='" + lx2 + "' cy='" + Math.round(ly2 + 2) + "' r='2' fill='" + P.gold + "' opacity='.9'/>");
      }
      t.push(verkaufsstand(2));
      t.push("<rect x='42' y='34' width='4' height='76' rx='2' fill='" + P.gold + "'/>");
      t.push("<rect x='34' y='32' width='20' height='4' rx='2' fill='" + P.gold + "'/>");
      t.push("<circle cx='44' cy='27' r='9' fill='" + P.gold + "' opacity='.95'/>");
    }

    t.push(platziere("spieler", "du", 74, 43, 1.05));
    t.push(platziere("gast", "g1", 118, 49, 0.95));
    t.push(platziere("gast", "g2", 152, 46, 1));
    t.push(platziere("mieterin", "g3", 196, 49, 0.95));
    if (st === 0) {
      t.push(platziere("omi", "omi", 10, 84, 0.4));
      t.push(kehrspur(26, 108, 20));
      t.push(dreckshaufen(0, 110));
      t.push("<path d='M3,102 q3,-3 6,0' stroke='" + P.muted + "' stroke-width='.8' fill='none' opacity='.5'/>");
    }
    t.push("<rect x='0' y='146' width='320' height='4' fill='" + P.pink + "' opacity='.25'/>");
    return rahmen(t.join(""));
  }

  function bordell(stufe) {
    var st = Math.max(0, Math.min(3, Math.round(zahl(stufe, 1))));
    var t = [];
    t.push("<rect x='0' y='0' width='320' height='150' fill='" + P.bg2 + "'/>");
    var x0 = [96, 40, 20, 12][st], x1 = [224, 280, 300, 308][st], top = [64, 44, 30, 18][st];
    var mitte = (x0 + x1) / 2;
    t.push("<rect x='" + x0 + "' y='" + top + "' width='" + (x1 - x0) + "' height='" + (140 - top) +
      "' fill='" + P.flaeche + "' stroke='" + P.rand + "' stroke-width='1.5'/>");
    if (st === 0) {
      t.push(fleck(x0 + 22, top + 30, 9, P.dunkel, ".2") + fleck(x1 - 30, top + 44, 12, P.dunkel, ".16"));
      t.push("<rect x='" + (x0 + 8) + "' y='" + (top + 8) + "' width='2' height='34' fill='" + P.dunkel + "' opacity='.18'/>");
      t.push(graffiti(x0 + 10, top + 20));
      t.push("<rect x='" + (x1 - 26) + "' y='" + (top + 40) + "' width='20' height='4' rx='1' fill='" + P.goldTief + "' opacity='.55' transform='rotate(-9 " + (x1 - 16) + " " + (top + 42) + ")'/>");
      t.push(muell(x0 - 2, 139));
    } else if (st === 1) {
      t.push(fleck(x0 + 30, top + 34, 8, P.dunkel, ".14"));
      t.push(muell(x0 - 4, 139));
    } else {
      t.push(prunkEcke(mitte - 52, 108) + prunkEcke(mitte + 46, 108));
      t.push("<rect x='" + (mitte - 22) + "' y='134' width='44' height='6' fill='" + P.pink +"' opacity='.45'/>");
      var ny = Math.max(2, top - 38);
      t.push("<rect x='" + (mitte - 14) + "' y='" + (ny + 6) + "' width='2' height='" + (top - ny - 6) + "' fill='" + P.muted + "' opacity='.7'/>");
      t.push("<rect x='" + (mitte + 12) + "' y='" + (ny + 6) + "' width='2' height='" + (top - ny - 6) + "' fill='" + P.muted + "' opacity='.7'/>");
      t.push(neonRohr(mitte - 22, ny, 44, P.gold, false));
    }
    if (st === 0) {
      t.push("<path d='M" + (x0 + 4) + "," + (top + 12) + " l11,5 l-3,14 l-9,-4 z' fill='" + P.flaecheHell + "' opacity='.95'/>");
      t.push("<path d='M" + (x1 - 24) + "," + (top + 22) + " l13,-4 l3,10 l-12,4 z' fill='" + P.flaecheHell + "' opacity='.85'/>");
      t.push("<path d='M" + (x0 + 16) + "," + (top + 40) + " l6,12 l-4,18' stroke='" + P.dunkel + "' stroke-width='1.6' fill='none' opacity='.35'/>");
      /* Schild haengt an einem Nagel, eine Ecke ist abgebrochen. */
      t.push("<g transform='rotate(-13 " + (mitte - 22) + " " + (top + 4) + ")'>" +
        "<rect x='" + (mitte - 34) + "' y='" + (top - 2) + "' width='52' height='15' rx='2' fill='" + P.pink + "' opacity='.65'/>" +
        "<path d='M" + (mitte + 18) + "," + (top - 2) + " l8,4 l-8,11 z' fill='" + P.dunkel + "' opacity='.9'/>" +
        schrift(mitte - 8, top + 9, "BORD", 8, P.dunkel) + "</g>");
      t.push("<circle cx='" + (mitte - 32) + "' cy='" + (top + 2) + "' r='1.4' fill='" + P.gold + "'/>");
      t.push("<path d='M" + (mitte + 22) + "," + (top + 2) + " q8,10 -2,18' stroke='" + P.muted + "' stroke-width='1' fill='none' opacity='.6'/>");
      t.push(kiste(x1 - 34, 139, 20, 14, P.muted));
      t.push("<rect x='" + (x0 + 2) + "' y='128' width='12' height='11' rx='2' fill='" + P.goldTief + "' opacity='.5'/>");
    }
    if (st === 3) {
      /* Kuppel, Saeulen, Marquise, roter Teppich, Putte */
      t.push("<path d='M" + (mitte - 44) + ",18 q44,-34 88,0 z' fill='" + P.gold + "' opacity='.55'/>");
      t.push("<path d='M" + (mitte - 44) + ",18 q44,-34 88,0' stroke='" + P.gold + "' stroke-width='2' fill='none'/>");
      t.push("<rect x='" + (mitte - 2) + "' y='3' width='4' height='9' fill='" + P.gold + "'/>");
      t.push("<circle cx='" + mitte + "' cy='5' r='3' fill='" + P.gold + "'/>");
      t.push("<rect x='" + (x0 + 6) + "' y='44' width='9' height='92' fill='" + P.gold + "' opacity='.75'/>");
      t.push("<rect x='" + (x1 - 15) + "' y='44' width='9' height='92' fill='" + P.gold + "' opacity='.75'/>");
      t.push("<rect x='" + (x0 + 3) + "' y='40' width='15' height='6' rx='2' fill='" + P.gold + "'/>");
      t.push("<rect x='" + (x1 - 18) + "' y='40' width='15' height='6' rx='2' fill='" + P.gold + "'/>");
      for (var lb = 0; lb < 9; lb++) t.push("<circle cx='" + (mitte - 32 + lb * 8) + "' cy='23' r='1.6' fill='" + P.gold + "'/>");
      t.push("<rect x='" + (mitte - 20) + "' y='126' width='40' height='6' fill='" + P.pink + "' opacity='.4'/>");
      t.push("<rect x='" + (x0 + 24) + "' y='110' width='16' height='22' rx='2' fill='" + P.goldTief + "' opacity='.7'/>");
      t.push("<circle cx='" + (x0 + 32) + "' cy='104' r='4' fill='" + P.gold + "'/>");
      t.push("<path d='M" + (x0 + 28) + ",102 q-5,-6 -8,-2 q6,-1 8,4' fill='" + P.gold + "' opacity='.7'/>");
      t.push("<path d='M" + (x0 + 36) + ",102 q5,-6 8,-2 q-6,-1 -8,4' fill='" + P.gold + "' opacity='.7'/>");
      t.push("<rect x='" + (x1 - 40) + "' y='96' width='14' height='30' rx='2' fill='" + P.gold + "' opacity='.5'/>");
      t.push("<circle cx='" + (x1 - 33) + "' cy='90' r='5' fill='" + P.pink + "' opacity='.8'/>");
      /* Macken im Protz: Riss in der Saeule, abgeplatzte Vergoldung, Eimer */
      t.push("<path d='M" + (x0 + 9) + ",58 l3,7 l-2,6 l4,5 l-2,9 l3,6' stroke='" + P.dunkel +
        "' stroke-width='1.6' fill='none' opacity='.55'/>");
      t.push("<path d='M" + (x1 - 12) + ",52 l-3,9 l3,5 l-2,8' stroke='" + P.dunkel +
        "' stroke-width='1.2' fill='none' opacity='.45'/>");
      t.push("<path d='M" + (x1 - 13) + ",66 l5,-1 l1,5 l-5,1 z' fill='" + P.flaecheHell + "' opacity='.8'/>");
      t.push("<rect x='" + (x1 - 26) + "' y='122' width='13' height='16' rx='2' fill='" + P.muted + "' opacity='.7'/>");
      t.push("<path d='M" + (x1 - 25) + ",122 q6,-4 11,0' stroke='" + P.muted + "' stroke-width='1.6' fill='none'/>");
      t.push("<path d='M" + (x1 - 24) + ",126 l9,0' stroke='" + P.dunkel + "' stroke-width='1' opacity='.4'/>");
      /* Sektpyramide mit einem gesprungenen Glas und Pfuetze */
      t.push("<rect x='244' y='118' width='26' height='4' fill='" + P.gold + "' opacity='.5'/>");
      t.push("<rect x='248' y='122' width='3' height='16' fill='" + P.goldTief + "' opacity='.6'/>");
      t.push("<rect x='264' y='122' width='3' height='16' fill='" + P.goldTief + "' opacity='.6'/>");
      t.push("<path d='M249,116 l3,0 l-1.5,4 z M253,116 l3,0 l-1.5,4 z M257,116 l3,0 l-1.5,4 z' fill='" + P.ink + "' opacity='.75'/>");
      t.push("<path d='M251,111 l3,0 l-1.5,3 z M255,111 l3,0 l-1.5,3 z' fill='" + P.ink + "' opacity='.75'/>");
      t.push("<path d='M253,106 l3,0 l-1.5,3 z' fill='" + P.ink + "' opacity='.75'/>");
      t.push("<path d='M262,115 l4,0 l-2,3 z' fill='" + P.pink + "' opacity='.75' transform='rotate(30 264 116)'/>");
      t.push("<ellipse cx='266' cy='119' rx='5' ry='1.4' fill='" + P.ink + "' opacity='.35'/>");
      t.push("<rect x='" + (x1 - 40) + "' y='96' width='14' height='30' rx='2' fill='" + P.gold + "' opacity='.5'/>");
      t.push("<circle cx='" + (x1 - 33) + "' cy='90' r='5' fill='" + P.pink + "' opacity='.8'/>");
    }
    if (st === 2) {
      t.push("<path d='M" + (x0 - 8) + ",21 L" + mitte + ",4 L" + (x1 + 8) + ",21 z' fill='" + P.pink + "' opacity='.35' stroke='" + P.gold + "' stroke-width='1'/>");
      t.push("<rect x='" + (mitte - 58) + "' y='11' width='13' height='11' rx='1' fill='" + P.flaecheHell + "' stroke='" + P.muted + "'/>");
      t.push("<rect x='" + (mitte - 56) + "' y='13' width='9' height='7' fill='" + P.gold + "' opacity='.7'/>");
      t.push("<rect x='" + (mitte + 45) + "' y='11' width='13' height='11' rx='1' fill='" + P.flaecheHell + "' stroke='" + P.muted + "'/>");
      t.push("<rect x='" + (mitte + 47) + "' y='13' width='9' height='7' fill='" + P.gold + "' opacity='.7'/>");
    }
    t.push("<rect x='" + (x0 - 6) + "' y='" + (top - 9) + "' width='" + (x1 - x0 + 12) +
      "' height='10' rx='3' fill='" + P.pink + "' opacity='.65'/>");

    if (st === 3) {
      t.push("<rect x='" + (mitte - 34) + "' y='19' width='68' height='15' rx='3' fill='" + P.pink + "'/>");
      t.push("<rect x='" + (mitte - 34) + "' y='19' width='68' height='4' fill='" + P.gold + "' opacity='.8'/>");
      t.push(schrift(mitte, 30, "LUST", 9, P.dunkel));
    }
    if (st > 0) {
      var sy = Math.max(2, top - 27);
      t.push("<rect x='" + (mitte - 30) + "' y='" + sy + "' width='60' height='15' rx='3' fill='" + P.pink + "'/>");
      t.push("<text x='" + mitte + "' y='" + (sy + 11) + "' text-anchor='middle' font-family='system-ui,sans-serif' font-size='10' font-weight='700' fill='" + P.dunkel + "'>BORDELL</text>");
    }

    /* Fenster mit Bett: kleine Bude eines, mittleres Haus drei, großes sechs. */
    var wl = [[106, 78, 34, 36]];
    if (st === 1) wl = [[50, 58, 60, 42], [130, 58, 60, 42], [210, 58, 60, 42]];
    if (st === 2) wl = [[44, 58, 56, 42], [132, 58, 56, 42], [220, 58, 56, 42]];
    if (st === 3) wl = [[36, 34, 52, 34], [112, 34, 52, 34], [188, 34, 52, 34],
                       [36, 74, 52, 32], [188, 74, 52, 32]];
    for (var i = 0; i < wl.length; i++) {
      var x = wl[i][0], y = wl[i][1], w = wl[i][2], h = wl[i][3];
      t.push("<rect x='" + x + "' y='" + y + "' width='" + w + "' height='" + h + "' rx='4' fill='" + P.bg2 + "' stroke='" + P.rand + "' stroke-width='1.5'/>");
      t.push("<rect x='" + (x + 4) + "' y='" + (y + h - 16) + "' width='" + Math.round(w * 0.46) + "' height='11' rx='2' fill='" + P.goldTief + "' opacity='.75'/>");
      t.push("<rect x='" + (x + 6) + "' y='" + (y + h - 20) + "' width='8' height='4' rx='1.5' fill='" + P.ink + "' opacity='.8'/>");
      if (st === 0) {
        /* Milchiges Glas, Sprung, zugeklebtes Papier */
        t.push("<rect x='" + x + "' y='" + y + "' width='" + w + "' height='" + h + "' rx='4' fill='" + P.muted + "' opacity='.16'/>");
        t.push("<path d='M" + (x + 6) + "," + (y + 6) + " l" + Math.round(w * 0.4) + "," + Math.round(h * 0.5) +
          " l" + (-Math.round(w * 0.18)) + "," + Math.round(h * 0.4) + "' stroke='" + P.ink + "' stroke-width='.8' fill='none' opacity='.45'/>");
        t.push("<rect x='" + (x + w - 16) + "' y='" + (y + 5) + "' width='11' height='13' fill='" + P.flaecheHell +
          "' opacity='.85' transform='rotate(8 " + (x + w - 10) + " " + (y + 11) + ")'/>");
      }
      if (st === 3) {
        /* Vorhaenge und Fensterkreuz */
        t.push("<rect x='" + x + "' y='" + y + "' width='6' height='" + h + "' fill='" + P.pink + "' opacity='.55'/>");
        t.push("<rect x='" + (x + w - 6) + "' y='" + y + "' width='6' height='" + h + "' fill='" + P.pink + "' opacity='.55'/>");
        t.push("<rect x='" + (x + Math.round(w / 2) - 1) + "' y='" + y + "' width='2' height='" + h + "' fill='" + P.gold + "' opacity='.5'/>");
      }
      if (i < 2) {
        /* Figuren stehen im Fenster auf dem Boden, Kopf bleibt im Rahmen. */
        t.push(platziere("personal", "b" + i, x + Math.round(w / 2) - 15, y + h - 24.3, 0.38));
        t.push(platziere("kunde", "k" + i, x + Math.round(w / 2), y + h - 24.3, 0.38));
      }
    }

    /* Eingang, Omi und Vordach */
    var dw = st === 0 ? 26 : (st === 3 ? 46 : 36);
    t.push("<rect x='" + (mitte - dw / 2) + "' y='" + (st === 0 ? 104 : (st === 3 ? 100 : 102)) +
      "' width='" + dw + "' height='" + (st === 0 ? 36 : (st === 3 ? 40 : 38)) +
      "' rx='2' fill='" + P.bg2 + "' stroke='" + P.gold + "'/>");
    if (st >= 2) {
      t.push("<rect x='" + (mitte - dw / 2 - 8) + "' y='" + (st === 3 ? 90 : 96) + "' width='" + (dw + 16) +
        "' height='6' rx='2' fill='" + P.gold + "' opacity='.7'/>");
    }
    t.push("<circle cx='" + (mitte + dw / 2 - 5) + "' cy='" + (st === 0 ? 122 : 120) + "' r='2' fill='" + P.gold + "'/>");
    if (st > 0) {
      t.push(platziere("omi", "omi", mitte - 20, st === 3 ? 112 : 114, 0.4));
      t.push(kehrspur(mitte + 2, st === 3 ? 111 : 113, 16));
      t.push(dreckshaufen(mitte - 36, st === 3 ? 112 : 114));
    }
    if (st > 0 && st < 3) {
      /* Bernds Grillmeister-Urkunde: sein ganzer Stolz, schief aufgehaengt. */
      var gx = x0 + 8, gy = top + 16;
      t.push("<g transform='translate(" + gx + "," + gy + ")'>" +
        "<rect width='18' height='23' rx='1' fill='" + P.gold + "'/>" +
        "<rect x='2' y='2' width='14' height='19' fill='" + P.flaecheHell + "'/>" +
        "<circle cx='9' cy='9' r='4.4' fill='#e0b189'/>" +
        "<rect x='4.3' y='4' width='9.4' height='3' rx='1' fill='#2f4a38'/>" +
        "<rect x='4.8' y='11' width='8.4' height='1.2' rx='.6' fill='#6b4a2f'/>" +
        "<path d='M3.4,21 q5.6,-6 11.2,0 z' fill='#d9d3c4'/>" +
        "<path d='M6.5,8.5 h5' stroke='#3a2a20' stroke-width='.7'/></g>");
      t.push(schrift(gx + 9, gy + 27, "GRILLMEISTER", 3.4, P.gold));
    }
    return rahmen(t.join(""));
  }

  function zimmer(variante) {
    var v = Math.abs(Math.round(zahl(variante, 0))) % 3;
    var t = [];
    t.push("<rect x='0' y='0' width='320' height='150' fill='" + P.flaecheHell + "'/>");
    t.push("<rect x='0' y='0' width='320' height='6' fill='" + P.pink + "' opacity='.35'/>");
    t.push("<rect x='0' y='122' width='320' height='28' fill='" + P.bg + "' stroke='" + P.rand + "' stroke-width='1.5'/>");
    if (v === 0) {
      /* Fleckige Tapete, abblätternde Bahnen, Schimmel in der Ecke */
      t.push(fleck(300, 40, 12, P.dunkel, ".2") + fleck(24, 96, 9, P.dunkel, ".18") + fleck(210, 30, 7, P.dunkel, ".14"));
      t.push("<path d='M8,30 q6,26 0,52 q-3,22 2,38' stroke='" + P.dunkel + "' stroke-width='2' fill='none' opacity='.18'/>");
      t.push(risse(120, 34, 1.2));
      t.push(fleck(250, 118, 14, P.dunkel, ".16"));
    }

    if (v === 0) {
      t.push("<rect x='28' y='96' width='150' height='26' rx='4' fill='" + P.goldTief + "'/>");
      t.push("<rect x='28' y='78' width='14' height='44' rx='4' fill='" + P.flaeche + "'/>");
      t.push("<rect x='38' y='84' width='52' height='14' rx='5' fill='" + P.ink + "' opacity='.85'/>");
      t.push("<rect x='88' y='88' width='86' height='14' rx='5' fill='" + P.pink + "' opacity='.55'/>");
      t.push("<path d='M92,100 q22,6 44,0 q20,4 34,-1' stroke='" + P.dunkel + "' stroke-width='1.5' fill='none' opacity='.3'/>");
      t.push("<path d='M120,104 l3,-7 l4,7 l3,-7' stroke='" + P.muted + "' stroke-width='1.2' fill='none'/>");
      t.push(fleck(128, 94, 7, P.dunkel, ".2"));
      t.push("<rect x='206' y='126' width='34' height='5' rx='2' fill='" + P.goldTief + "' opacity='.6'/>");
      t.push("<rect x='206' y='88' width='30' height='34' rx='3' fill='" + P.flaeche + "'/>");
      t.push("<rect x='216' y='70' width='10' height='18' fill='" + P.muted + "'/>");
      t.push("<path d='M208,70 h26 l-6,-10 h-14 z' fill='" + P.gold + "'/>");
    } else if (v === 1) {
      /* Spiegel und Kommode statt Bett */
      t.push("<rect x='34' y='58' width='58' height='64' rx='26' fill='" + P.flaeche + "' stroke='" + P.gold + "' stroke-width='2'/>");
      t.push("<rect x='42' y='66' width='42' height='48' rx='20' fill='" + P.bg2 + "' opacity='.85'/>");
      t.push("<rect x='56' y='122' width='14' height='5' rx='2' fill='" + P.gold + "'/>");
      t.push("<rect x='150' y='92' width='104' height='30' rx='3' fill='" + P.goldTief + "' opacity='.6'/>");
      t.push("<rect x='158' y='76' width='6' height='16' fill='" + P.pink + "' opacity='.8'/>");
      t.push("<rect x='170' y='80' width='6' height='12' fill='" + P.gold + "' opacity='.8'/>");
      t.push("<rect x='182' y='78' width='6' height='14' fill='" + P.muted + "' opacity='.8'/>");
    } else {
      /* Sofa, Tisch und Barregal */
      t.push("<rect x='30' y='92' width='112' height='26' rx='6' fill='" + P.pink + "' opacity='.45'/>");
      t.push("<rect x='38' y='84' width='96' height='12' rx='5' fill='" + P.flaeche + "'/>");
      t.push("<rect x='160' y='102' width='52' height='8' rx='3' fill='" + P.goldTief + "'/>");
      t.push("<rect x='178' y='110' width='6' height='12' fill='" + P.muted + "'/>");
      t.push("<rect x='188' y='88' width='40' height='14' rx='2' fill='" + P.flaeche + "'/>");
      t.push("<rect x='188' y='70' width='40' height='4' fill='" + P.muted + "'/>");
      t.push("<rect x='244' y='56' width='58' height='66' rx='2' fill='" + P.flaeche + "' stroke='" + P.muted + "' stroke-width='1.5'/>");
      t.push("<rect x='252' y='86' width='42' height='3' fill='" + P.muted + "'/>");
      t.push("<rect x='256' y='70' width='6' height='14' rx='1.5' fill='" + P.pink + "'/>");
      t.push("<rect x='268' y='74' width='6' height='10' rx='1.5' fill='" + P.gold + "'/>");
      t.push("<rect x='280' y='64' width='6' height='20' rx='1.5' fill='" + P.muted + "'/>");
    }

    if (v === 0) {
      t.push("<path d='M182,122 q6,-12 16,-8 q10,4 8,8 z' fill='" + P.muted + "' opacity='.55'/>");
      t.push("<path d='M184,120 q8,-6 18,-4' stroke='" + P.dunkel + "' stroke-width='1' fill='none' opacity='.35'/>");
      t.push("<rect x='252' y='112' width='13' height='10' rx='2' fill='" + P.goldTief + "' opacity='.5'/>");
      t.push("<path d='M254,112 v-5 a4,4 0 0 1 9,0 v5' stroke='" + P.muted + "' stroke-width='1' fill='none'/>");
      t.push("<path d='M236,0 v18' stroke='" + P.muted + "' stroke-width='.8' opacity='.5'/>");
      t.push("<rect x='230' y='18' width='13' height='14' fill='" + P.ink + "' opacity='.35'/>");
      t.push("<path d='M226,110 l10,0 l-4,12 l-8,0 z' fill='" + P.goldTief + "' opacity='.55'/>");
      t.push("<path d='M226,110 l-6,-6' stroke='" + P.goldTief + "' stroke-width='2' opacity='.6'/>");
    }
    if (v === 2) {
      t.push("<rect x='214' y='76' width='14' height='18' rx='2' fill='" + P.gold + "' opacity='.55'/>");
      t.push("<circle cx='221' cy='70' r='5' fill='" + P.gold + "' opacity='.85'/>");
      t.push("<path d='M216,68 q-5,-6 -8,-2 q6,-1 8,4' fill='" + P.gold + "' opacity='.7'/>");
      t.push("<path d='M226,68 q5,-6 8,-2 q-6,-1 -8,4' fill='" + P.gold + "' opacity='.7'/>");
      t.push("<path d='M232,14 q6,-7 12,0 q6,7 12,0' stroke='" + P.pink + "' stroke-width='2' fill='none' opacity='.6'/>");
    }
    if (v === 1) {
      t.push("<path d='M96,122 l68,0 l-6,-9 l-56,0 z' fill='" + P.pink + "' opacity='.3'/>");
      t.push("<path d='M100,120 l58,0' stroke='" + P.gold + "' stroke-width='1' opacity='.4'/>");
      t.push("<path d='M44,70 l14,10 l-8,12' stroke='" + P.ink + "' stroke-width='.9' fill='none' opacity='.6'/>");
      t.push("<path d='M64,64 l-6,14' stroke='" + P.ink + "' stroke-width='.8' fill='none' opacity='.4'/>");
      t.push("<rect x='206' y='104' width='16' height='4' rx='2' fill='" + P.goldTief + "' opacity='.7'/>");
      t.push("<rect x='208' y='108' width='3' height='14' fill='" + P.goldTief + "' opacity='.6'/>");
      t.push("<rect x='218' y='108' width='3' height='14' fill='" + P.goldTief + "' opacity='.6'/>");
      t.push("<rect x='232' y='86' width='30' height='22' rx='2' fill='" + P.flaeche + "' stroke='" + P.muted + "' stroke-width='1'/>");
      t.push("<rect x='236' y='90' width='22' height='3' fill='" + P.muted + "' opacity='.5'/>");
    }
    /* Personen stehen in jeder Variante auf dem Boden (Fußlinie 122). */
    t.push(platziere("personal", "z1", 4, 84, 0.6));
    t.push(platziere("kunde", "z2", 130, 84, 0.6));

    if (v === 0) {
      t.push("<g transform='rotate(-7 264 51)'><rect x='242' y='34' width='44' height='34' rx='2' fill='" + P.bg2 + "' stroke='" + P.gold + "'/>" +
        "<circle cx='264' cy='51' r='9' fill='" + P.pink + "' opacity='.5'/></g>");
    } else if (v === 2) {
      t.push("<rect x='236' y='26' width='56' height='46' rx='3' fill='" + P.gold + "' opacity='.35'/>");
      t.push("<rect x='241' y='31' width='46' height='36' rx='2' fill='" + P.bg2 + "'/>");
      t.push("<circle cx='264' cy='46' r='9' fill='" + P.pink + "' opacity='.5'/>");
      t.push("<circle cx='240' cy='14' r='6' fill='" + P.gold + "' opacity='.8'/>");
      t.push("<path d='M226,14 h28 M240,0 v28 M230,4 l20,20 M250,4 l-20,20' stroke='" + P.gold + "' stroke-width='1' opacity='.4'/>");
      t.push("<rect x='196' y='70' width='5' height='16' rx='1' fill='" + P.gold + "' opacity='.85'/>");
      t.push("<rect x='206' y='74' width='5' height='12' rx='1' fill='" + P.pink + "' opacity='.85'/>");
    }
    t.push("<rect x='292' y='66' width='22' height='56' rx='2' fill='" + P.bg2 + "' stroke='" + P.muted + "' stroke-width='1.5'/>");
    t.push("<circle cx='297' cy='94' r='1.8' fill='" + P.gold + "'/>");
    return rahmen(t.join(""));
  }

  function laden(stufe) {
    var st = Math.max(0, Math.min(2, Math.round(zahl(stufe, 1))));
    var t = [];
    var x0 = [36, 14, 10][st], x1 = [284, 306, 312][st];
    t.push("<rect x='0' y='0' width='320' height='150' fill='" + P.bg2 + "'/>");
    t.push("<rect x='" + x0 + "' y='24' width='" + (x1 - x0) + "' height='116' fill='" + P.flaeche + "' stroke='" + P.rand + "' stroke-width='1.5'/>");
    t.push("<rect x='" + x0 + "' y='24' width='" + (x1 - x0) + "' height='9' fill='" + P.gold + "' opacity='.75'/>");

    /* Markise waechst mit dem Laden */
    var n = [5, 8, 10][st], bw = (x1 - x0 - 8) / n;
    for (var i = 0; i < n; i++) {
      t.push("<rect x='" + (x0 + 4 + i * bw + 0.5) + "' y='40' width='" + (bw - 1) + "' height='10' fill='" +
        (i % 2 ? P.pink : P.ink) + "' opacity='" + (i % 2 ? ".8" : ".55") + "'/>");
    }
    if (st === 2) t.push("<rect x='" + (x0 + 4) + "' y='52' width='" + (x1 - x0 - 8) + "' height='3' rx='1.5' fill='" + P.pink + "' opacity='.8'/>");
    if (st === 0) {
      t.push(fleck(x0 + 26, 76, 9, P.dunkel, ".18") + fleck(x1 - 30, 100, 11, P.dunkel, ".14"));
      t.push(graffiti(x0 + 14, 66));
      t.push("<rect x='" + (x0 + 6) + "' y='21' width='96' height='8' rx='2' fill='" + P.pink +
        "' opacity='.55' transform='rotate(-5 " + (x0 + 54) + " 25)'/>");
      t.push(muell(x0 - 8, 138));
      t.push(neonRohr(x0 + 110, 55, 34, P.pink, true));
    }

    /* Schaufenster: zwei, drei oder vier Regalreihen */
    var wx = x0 + 10, ww = [140, 152, 178][st], rex = wx + 6, rw = ww - 12, rows = st === 0 ? 2 : (st === 2 ? 4 : 3);
    t.push("<rect x='" + wx + "' y='58' width='" + ww + "' height='58' rx='2' fill='" + P.bg2 + "' stroke='" + P.rand + "' stroke-width='1.5'/>");
    if (st === 0) {
      /* Fragwuerdiges Plakat, an die Scheibe geklebt */
      t.push("<rect x='" + (wx + 6) + "' y='62' width='30' height='38' rx='1' fill='" + P.ink + "' opacity='.9' transform='rotate(-4 " + (wx + 21) + " 81)'/>");
      t.push("<path d='M" + (wx + 10) + ",66 l22,0 l-11,16 z' fill='" + P.pink + "' opacity='.85' transform='rotate(-4 " + (wx + 21) + " 81)'/>");
      t.push(schrift(wx + 21, 88, "WIRKT", 5, P.dunkel, -4));
      t.push(schrift(wx + 21, 95, "WUNDER", 5, P.pink, -4));
      /* Ueberquellende Ware: Kisten davor, Flaschen auf dem Rahmen */
      t.push(kiste(wx - 6, 120, 16, 12, P.muted));
      t.push(kiste(wx + 9, 120, 12, 8, P.goldTief));
      t.push("<rect x='" + (wx - 2) + "' y='114' width='4' height='6' rx='1' fill='" + P.gold + "'/>");
      t.push("<rect x='" + (wx + 4) + "' y='112' width='4' height='8' rx='1' fill='" + P.pink + "'/>");
      t.push("<circle cx='" + (wx + 18) + "' cy='116' r='3' fill='" + P.muted + "'/>");
      t.push("<rect x='" + (wx + ww - 30) + "' y='56' width='5' height='4' rx='1' fill='" + P.pink + "'/>");
      t.push("<rect x='" + (wx + ww - 22) + "' y='55' width='5' height='5' rx='1' fill='" + P.gold + "'/>");
      t.push("<rect x='" + (wx + ww - 14) + "' y='56' width='5' height='4' rx='1' fill='" + P.muted + "'/>");
    }
    if (st === 2) {
      /* Neonname ueber dem Schaufenster */
      t.push("<rect x='" + (wx + 8) + "' y='52' width='92' height='14' rx='2' fill='" + P.bg2 + "' stroke='" + P.gold + "'/>");
      t.push(schrift(wx + 54, 62, "SEXSHOP", 9, P.gold));
      t.push("<circle cx='" + (wx + 4) + "' cy='59' r='2' fill='" + P.pink + "'/>");
      t.push("<circle cx='" + (wx + 104) + "' cy='59' r='2' fill='" + P.pink + "'/>");
    }

    for (var r = 0; r < rows; r++) {
      var y = 76 + r * 13;
      t.push("<rect x='" + rex + "' y='" + y + "' width='" + rw + "' height='3' fill='" + P.muted + "' opacity='.6'/>");
      for (var q = 0; q < 7; q++) {
        var px = rex + 4 + q * Math.round((rw - 10) / 7);
        var farbe = [P.pink, P.gold, P.muted][(q + r) % 3];
        if ((q + r) % 3 === 0) t.push("<rect x='" + px + "' y='" + (y - 8) + "' width='6' height='8' rx='1.5' fill='" + farbe + "'/>");
        else if ((q + r) % 3 === 1) t.push("<circle cx='" + (px + 3) + "' cy='" + (y - 4) + "' r='3.5' fill='" + farbe + "'/>");
        else t.push("<rect x='" + px + "' y='" + (y - 6) + "' width='9' height='6' rx='1' fill='" + farbe + "'/>");
      }
    }

    if (st === 2) {
      t.push(neonRohr(wx - 2, 54, 54, P.gold, false));
      t.push("<rect x='" + (wx + ww - 82) + "' y='102' width='22' height='18' rx='2' fill='" + P.goldTief + "' opacity='.75'/>");
      t.push("<rect x='" + (wx + ww - 78) + "' y='94' width='8' height='8' rx='2' fill='" + P.gold + "' opacity='.9'/>");
    }

    /* Gag: Bernds Verkaufswunder – Podest, Flakon, Riesenumverpackung. */
    t.push(schwindel(wx + ww - 48, 116));
    /* Bernd hinter der Theke (Fuesse 150) */
    var bx = wx + Math.round(ww / 2) - 20;
    t.push(platziere("bernd", "bernd", bx, 89, 0.95));
    t.push("<rect x='" + wx + "' y='120' width='" + ww + "' height='14' rx='3' fill='" + P.flaecheHell + "' stroke='" + P.rand + "' stroke-width='1.5'/>");
    t.push("<rect x='" + wx + "' y='120' width='" + ww + "' height='4' fill='" + P.gold + "' opacity='.5'/>");
    t.push("<rect x='" + (wx + ww - 44) + "' y='106' width='20' height='12' rx='2' fill='" + P.dunkel + "'/>");
    t.push("<rect x='" + (wx + ww - 40) + "' y='108' width='12' height='4' rx='1' fill='" + P.gut + "' opacity='.7'/>");

    /* Bernds Schreibtisch quillt ueber: Papier, Kaffee, Telefon, Kartons */
    t.push("<rect x='" + (wx + 4) + "' y='112' width='26' height='3' fill='" + P.ink + "' opacity='.75' transform='rotate(-3 " + (wx + 17) + " 113)'/>");
    t.push("<rect x='" + (wx + 6) + "' y='107' width='22' height='3' fill='" + P.ink + "' opacity='.6' transform='rotate(4 " + (wx + 17) + " 108)'/>");
    t.push("<rect x='" + (wx + 34) + "' y='110' width='9' height='11' rx='1.5' fill='" + P.ink + "' opacity='.8'/>");
    t.push("<rect x='" + (wx + 36) + "' y='106' width='6' height='4' rx='1' fill='" + P.pink + "' opacity='.8'/>");
    t.push("<rect x='" + (wx + 36) + "' y='112' width='12' height='8' rx='2' fill='" + P.dunkel + "'/>");
    t.push("<rect x='" + (wx + 39) + "' y='109' width='6' height='4' rx='1' fill='" + P.gut + "' opacity='.7'/>");
    t.push("<rect x='" + (wx + 14) + "' y='101' width='11' height='11' fill='" + P.flaecheHell + "' stroke='" + P.muted + "' stroke-width='.8'/>");
    t.push("<rect x='" + (wx + 14) + "' y='101' width='11' height='3' fill='" + P.muted + "' opacity='.7'/>");
    t.push(kiste(x0 + 2, 150, 18, 13, P.muted));
    t.push(kiste(x0 + 16, 150, 10, 8, P.goldTief));
    /* Lagerraum erst ab Stufe 1 */
    if (st > 0) {
      t.push("<rect x='" + (x1 - 58) + "' y='58' width='48' height='70' rx='2' fill='" + P.bg2 + "' stroke='" + P.muted + "' stroke-width='1.5'/>");
      t.push("<circle cx='" + (x1 - 18) + "' cy='94' r='2' fill='" + P.gold + "'/>");
      t.push(platziere("kunde", "lk", x1 - 102, 104, 0.72));
    }
    if (st === 2) {
      t.push("<rect x='" + (x1 - 34) + "' y='46' width='18' height='6' rx='3' fill='" + P.gold + "' opacity='.55'/>");
    }
    /* Jean-Lucs Lippenstift am Tresen: diskreter ging es nicht. */
    t.push("<path d='M" + (wx + 7) + ",128 q2.2,-1.6 4.4,0 q-2.2,2.2 -4.4,0 z' fill='#c92a5a' opacity='.8'/>");
    t.push("<path d='M" + (wx + 8.2) + ",130.4 q1.8,-.8 3.4,0' stroke='#c92a5a' stroke-width='.7' fill='none' opacity='.7'/>");
    t.push(schrift(wx + 18, 131, "J-L", 4, P.muted));
    return rahmen(t.join(""));
  }

  function schwarz(offen) {
    var t = [];
    t.push("<rect x='0' y='0' width='320' height='150' fill='" + P.bg + "'/>");
    t.push("<rect x='0' y='20' width='320' height='110' fill='" + P.flaeche + "' opacity='.65' stroke='" + P.rand + "' stroke-width='1.5'/>");
    /* Kellerstufen */
    for (var i = 0; i < 5; i++) t.push("<rect x='" + (12 + i * 13) + "' y='" + (96 - i * 8) + "' width='13' height='" + (8 + i * 8) + "' fill='" + P.flaecheHell + "'/>");
    t.push("<rect x='0' y='128' width='320' height='22' fill='" + P.bg + "'/>");
    /* Theke mit Geheimfach */
    t.push("<rect x='112' y='96' width='150' height='30' rx='3' fill='" + P.goldTief + "' opacity='.55'/>");
    t.push("<rect x='112' y='96' width='150' height='5' fill='" + P.gold + "' opacity='.5'/>");
    t.push("<rect x='150' y='106' width='54' height='16' rx='2' fill='" + (offen ? P.dunkel : P.bg) + "' stroke='" + (offen ? P.gold : P.muted) + "' stroke-dasharray='4 3'/>");
    /* Verdecktes Lager */
    t.push("<rect x='212' y='52' width='44' height='40' rx='2' fill='" + P.flaecheHell + "' stroke='" + P.muted + "' stroke-width='1.5'/>");
    t.push("<rect x='220' y='62' width='28' height='4' fill='" + P.muted + "' opacity='.5'/>");
    t.push("<rect x='220' y='74' width='28' height='4' fill='" + P.muted + "' opacity='.5'/>");
    t.push("<rect x='264' y='64' width='24' height='28' rx='6' fill='" + P.pink + "' opacity='.35'/>");
    t.push("<rect x='270' y='56' width='12' height='10' rx='2' fill='" + P.pink + "' opacity='.45'/>");
    /* Spinnweben und Kabel: hier putzt niemand */
    t.push("<path d='M0,20 l26,0 M0,20 l0,22 M0,20 l20,18' stroke='" + P.muted + "' stroke-width='.8' opacity='.3' fill='none'/>");
    t.push("<path d='M320,20 l-24,0 M320,20 l0,20' stroke='" + P.muted + "' stroke-width='.8' opacity='.25' fill='none'/>");
    t.push("<path d='M40,96 q18,10 6,24 q-8,10 8,16' stroke='" + P.dunkel + "' stroke-width='2' fill='none' opacity='.35'/>");
    t.push("<path d='M210,96 q-8,12 4,18' stroke='" + P.dunkel + "' stroke-width='2' fill='none' opacity='.3'/>");

    /* 30 Jahre Unordnung: Kisten, Dosen, Staub, Spinne */
    t.push(kiste(6, 128, 20, 16, P.muted));
    t.push(kiste(24, 128, 14, 11, P.goldTief));
    t.push("<rect x='6' y='104' width='18' height='8' rx='1' fill='" + P.goldTief + "' opacity='.55'/>");
    t.push("<rect x='9' y='100' width='16' height='7' rx='2' fill='" + P.pink + "' opacity='.4'/>");
    t.push("<rect x='34' y='122' width='7' height='8' rx='1' fill='" + P.muted + "' opacity='.8'/>");
    t.push("<rect x='30' y='118' width='7' height='8' rx='1' fill='" + P.gold + "' opacity='.5'/>");
    t.push("<path d='M96,60 q10,14 24,10' stroke='" + P.muted + "' stroke-width='.7' fill='none' opacity='.35'/>");
    t.push("<path d='M100,64 q8,10 18,8' stroke='" + P.muted + "' stroke-width='.7' fill='none' opacity='.3'/>");
    t.push("<circle cx='118' cy='70' r='1.6' fill='" + P.dunkel + "' opacity='.8'/>");
    t.push("<path d='M118,70 l-3,-2 M118,70 l3,-2 M118,70 l-3,2 M118,70 l3,2' stroke='" + P.dunkel + "' stroke-width='.5' opacity='.7'/>");
    t.push("<rect x='262' y='96' width='18' height='8' rx='1' fill='" + P.muted + "' opacity='.45'/>");
    t.push("<rect x='266' y='90' width='10' height='7' rx='1' fill='" + P.goldTief + "' opacity='.5'/>");
    /* Schiefes Lagerschild */
    t.push("<g transform='rotate(-8 286 62)'><rect x='270' y='56' width='32' height='12' rx='2' fill='" + P.muted + "' opacity='.6'/>" +
      schrift(286, 64, "LAGER", 6, P.dunkel) + "</g>");

    /* Sicherheitsanlage */
    t.push("<rect x='24' y='40' width='34' height='26' rx='2' fill='" + P.flaecheHell + "' stroke='" + P.muted + "' stroke-width='1.5'/>");
    t.push("<circle cx='41' cy='50' r='4' fill='" + (offen ? P.gut : P.schlecht) + "'/>");
    t.push("<rect x='33' y='58' width='16' height='3' fill='" + P.muted + "' opacity='.7'/>");
    t.push("<path d='M34,44 l4,4 l-2,5 l5,3' stroke='" + P.muted + "' stroke-width='1' fill='none' opacity='.6'/>");
    t.push("<circle cx='52' cy='56' r='2.4' fill='" + P.dunkel + "' opacity='.35'/>");
    t.push("<rect x='56' y='52' width='6' height='8' rx='1' fill='" + P.goldTief + "' opacity='.7'/>");
    t.push("<path d='M59,52 v-3 a2,2 0 0 1 4,0 v3' stroke='" + P.muted + "' stroke-width='1.2' fill='none'/>");
    t.push("<rect x='60' y='36' width='18' height='10' rx='3' fill='" + P.muted + "' opacity='.7'/>");
    t.push("<path d='M69,46 l0,8' stroke='" + P.muted + "' stroke-width='2'/>");
    /* Opis Werk: Funken, Schwelstelle, abgerissene Kabel, verbogene Buegel */
    t.push("<ellipse cx='30' cy='65' rx='8' ry='3' fill='" + P.dunkel + "' opacity='.55'/>");
    t.push(funken(57, 41));
    t.push("<path d='M39,66 q-4,14 2,22 q5,8 -1,14' stroke='" + P.muted + "' stroke-width='1.6' fill='none' opacity='.8'/>");
    t.push("<path d='M45,66 q6,10 3,16' stroke='" + P.schlecht + "' stroke-width='1.2' fill='none' opacity='.7'/>");
    t.push("<path d='M50,60 l6,4 l-3,6' stroke='" + P.muted + "' stroke-width='1.4' fill='none' opacity='.8'/>");
    t.push("<circle cx='" + 62 + "' cy='48' r='1.2' fill='" + P.gold + "'/>");
    t.push("<circle cx='" + 78 + "' cy='44' r='1' fill='" + P.gold + "' opacity='.8'/>");
    t.push("<path d='M63,62 l5,0 l-2,5' stroke='" + P.muted + "' stroke-width='1' fill='none' opacity='.7'/>");
    t.push("<rect x='84' y='116' width='9' height='3' rx='1.5' fill='" + P.muted + "' opacity='.7' transform='rotate(24 88 118)'/>");
    if (!offen) {
      t.push("<rect x='140' y='40' width='34' height='26' rx='4' fill='none' stroke='" + P.schlecht + "' stroke-width='2'/>");
      t.push("<path d='M148,40 v-8 a9,9 0 0 1 18,0 v8' stroke='" + P.schlecht + "' stroke-width='2' fill='none'/>");
    }
    /* Opi steht vor seiner eigenen Alarmanlage –natuerlich ausgesperrt. */
    t.push(platziere("opi", "opi", 62, 100.1, 0.78));
    t.push(platziere("bernd", "bernd", 174, 89, 0.95));
    return rahmen(t.join(""));
  }

  function studio(stufe) {
    var st = Math.max(0, Math.min(2, Math.round(zahl(stufe, 1))));
    var t = [];
    t.push("<rect x='0' y='0' width='320' height='150' fill='" + P.bg2 + "'/>");
    var x0 = [30, 12, 8][st], x1 = [290, 308, 312][st], top = [30, 22, 18][st];
    t.push("<rect x='" + x0 + "' y='" + top + "' width='" + (x1 - x0) + "' height='" + (140 - top) + "' fill='" + P.flaeche + "' stroke='" + P.rand + "' stroke-width='1.5'/>");

    if (st > 0) {
      t.push("<rect x='" + x0 + "' y='" + (top - 8) + "' width='150' height='12' rx='2' fill='" + P.pink + "'/>");
      t.push("<text x='" + (x0 + 75) + "' y='" + (top + 1) + "' text-anchor='middle' font-family='system-ui,sans-serif' font-size='9' font-weight='700' fill='" + P.dunkel + "'>ROSA PICTURES</text>");
    } else {
      t.push("<rect x='" + x0 + "' y='" + (top - 8) + "' width='" + (x1 - x0) + "' height='8' rx='2' fill='" + P.pink + "' opacity='.5'/>");
    }

    /* Set-Wand, Sofa, Teppich */
    t.push("<rect x='28' y='44' width='180' height='70' fill='" + P.flaecheHell + "' stroke='" + P.rand + "' stroke-width='1.5'/>");
    t.push("<rect x='28' y='44' width='180' height='6' fill='" + P.pink + "' opacity='.4'/>");
    t.push("<rect x='70' y='88' width='72' height='22' rx='5' fill='" + P.goldTief + "' opacity='.6'/>");
    t.push("<rect x='70' y='82' width='72' height='10' rx='4' fill='" + P.muted + "' opacity='.55'/>");
    t.push("<rect x='40' y='116' width='160' height='8' rx='3' fill='" + P.pink + "' opacity='.25'/>");
    if (st === 2) {
      t.push("<rect x='44' y='52' width='148' height='52' rx='2' fill='none' stroke='" + P.gold + "' opacity='.55' stroke-dasharray='5 4'/>");
    }

    if (st === 0) {
      /* Riccos Weltstar-Kulisse: drei Sperrholzplatten, Klebeband, nackte Birne */
      t.push("<g transform='rotate(-4 56 100)'><rect x='28' y='56' width='58' height='82' fill='" + P.goldTief + "' opacity='.5'/></g>");
      t.push("<g transform='rotate(3 126 100)'><rect x='96' y='54' width='58' height='84' fill='" + P.goldTief + "' opacity='.4'/></g>");
      t.push("<g transform='rotate(-2 192 100)'><rect x='162' y='58' width='52' height='80' fill='" + P.goldTief + "' opacity='.45'/></g>");
      t.push("<path d='M34,58 l48,10' stroke='" + P.ink + "' stroke-width='3' opacity='.45'/>");
      t.push("<path d='M100,56 l50,8' stroke='" + P.ink + "' stroke-width='3' opacity='.4'/>");
      t.push("<circle cx='150' cy='28' r='5' fill='" + P.gold + "'/>");
      t.push("<path d='M150,23 v-12' stroke='" + P.muted + "' stroke-width='1'/>");
    }
    if (st === 2) {
      t.push("<rect x='168' y='48' width='34' height='13' rx='2' fill='" + P.bg2 + "' stroke='" + P.gold + "'/>");
      t.push(schrift(185, 57, "SET 12", 6, P.gold));
      /* Uebertriebene Produktion: Kronleuchter, Goldkante, Kran */
      t.push("<circle cx='118' cy='16' r='7' fill='" + P.gold + "' opacity='.85'/>");
      t.push("<path d='M104,16 h28 M118,3 v26 M108,6 l20,20 M128,6 l-20,20' stroke='" + P.gold + "' stroke-width='1' opacity='.45'/>");
      t.push("<rect x='28' y='108' width='180' height='4' fill='" + P.gold + "' opacity='.5'/>");
      t.push("<path d='M250,44 l-34,22' stroke='" + P.muted + "' stroke-width='3'/>");
      t.push("<rect x='206' y='60' width='12' height='9' rx='2' fill='" + P.dunkel + "'/>");
      t.push("<rect x='44' y='96' width='14' height='20' rx='2' fill='" + P.gold + "' opacity='.6'/>");
      t.push("<circle cx='51' cy='90' r='5' fill='" + P.gold + "' opacity='.75'/>");
    }

    if (st === 0) {
      /* Kabelsalat, Klebeband, Putzlampe, aufgeklebtes Schild */
      t.push(kabel(60, 112) + kabel(150, 126));
      t.push("<path d='M212,88 q10,16 2,28' stroke='" + P.dunkel + "' stroke-width='2' fill='none' opacity='.6'/>");
      t.push("<rect x='292' y='64' width='10' height='3' fill='" + P.dunkel + "'/>");
      t.push("<circle cx='304' cy='66' r='5' fill='" + P.gold + "'/>");
      t.push("<path d='M304,70 l-8,26 h16 z' fill='" + P.gold + "' opacity='.16'/>");
      t.push("<rect x='92' y='40' width='34' height='11' fill='" + P.ink + "' opacity='.85' transform='rotate(-3 109 45)'/>");
      t.push(schrift(109, 48, "SET 1", 6, P.dunkel, -3));
      t.push("<path d='M150,132 l5,-3 l5,3 l0,-4 l-10,0 z' fill='" + P.gold + "' opacity='.7'/>");
      t.push("<path d='M118,132 l4,-2 l4,2 l-2,-3 l-4,0 z' fill='" + P.pink + "' opacity='.7'/>");
      /* Gag: Ricos Walk of Fame – ein Stern im Sperrholzboden, zwei Blitzlichter, ein roter Fetzen */
      t.push("<rect x='236' y='138' width='54' height='6' rx='1' fill='" + P.pink + "' opacity='.6'/>");
      t.push("<path d='M236,138 l6,0 l-2,6 z' fill='" + P.pink + "' opacity='.5'/>");
      t.push(sternBoden(298, 137));
      t.push("<circle cx='22' cy='94' r='3.4' fill='" + P.ink + "' opacity='.9'/>");
      t.push("<path d='M22,94 l-6,-6 M22,94 l7,-5 M22,94 l-7,4 M22,94 l6,6' stroke='" + P.ink + "' stroke-width='1' opacity='.7'/>");
      t.push("<rect x='14' y='98' width='12' height='8' rx='2' fill='" + P.dunkel + "'/>");
      t.push("<circle cx='246' cy='60' r='3' fill='" + P.ink + "' opacity='.85'/>");
      t.push("<path d='M246,60 l-5,-5 M246,60 l6,-4 M246,60 l-6,3 M246,60 l5,5' stroke='" + P.ink + "' stroke-width='1' opacity='.6'/>");
      t.push("<rect x='262' y='120' width='22' height='16' rx='2' fill='" + P.flaecheHell + "' stroke='" + P.muted + "'/>");
      t.push("<rect x='266' y='112' width='14' height='8' rx='1' fill='" + P.dunkel + "'/>");
    }
    if (st === 1) {
      /* Aufstieg: Papierrolle als Kulisse, Galgenmikro, Regiestuhl, Pokal */
      t.push("<rect x='36' y='52' width='14' height='62' rx='3' fill='" + P.ink + "' opacity='.5'/>");
      t.push("<path d='M50,52 q10,0 10,10 v42' stroke='" + P.ink + "' stroke-width='3' fill='none' opacity='.45'/>");
      t.push("<rect x='150' y='40' width='3' height='30' fill='" + P.muted + "'/>");
      t.push("<path d='M152,40 q14,4 6,14' stroke='" + P.muted + "' stroke-width='2' fill='none'/>");
      t.push("<rect x='" + (152 + 2) + "' y='54' width='9' height='6' rx='3' fill='" + P.dunkel + "'/>");
      t.push("<path d='M262,96 l10,-8 l10,8' stroke='" + P.goldTief + "' stroke-width='2' fill='none' opacity='.7'/>");
      t.push("<rect x='266' y='96' width='12' height='14' rx='2' fill='" + P.goldTief + "' opacity='.55'/>");
      t.push("<rect x='270' y='104' width='3' height='12' fill='" + P.dunkel + "' opacity='.5'/>");
      t.push("<circle cx='196' cy='58' r='4' fill='" + P.gold + "' opacity='.8'/>");
      t.push("<rect x='192' y='62' width='8' height='4' fill='" + P.goldTief + "' opacity='.7'/>");
      t.push("<rect x='186' y='66' width='20' height='3' fill='" + P.goldTief + "' opacity='.6'/>");
    }
    /* Kamera auf Stativ */
    t.push("<rect x='210' y='78' width='28' height='18' rx='3' fill='" + P.dunkel + "'/>");
    t.push("<circle cx='238' cy='87' r='7' fill='" + P.dunkel + "' stroke='" + P.muted + "'/>");
    t.push("<path d='M217,96 l-10,30 M231,96 l10,30 M224,96 l0,30' stroke='" + P.muted + "' stroke-width='2'/>");
    t.push("<circle cx='224' cy='72' r='4' fill='" + P.schlecht + "' opacity='.8'/>");

    /* Ein, zwei oder drei Scheinwerfer */
    var lichter = [[60, 38], [60, 38], [60, 38], [176, 38], [176, 38], [118, 34]];
    for (var i = 0; i < (st + 1) * 2; i += 2) {
      var lx = lichter[i][0], ly = lichter[i][1];
      t.push("<circle cx='" + lx + "' cy='" + ly + "' r='8' fill='" + P.gold + "'/>");
      t.push("<path d='M" + lx + "," + (ly + 8) + " l-14,44 h28 z' fill='" + P.gold + "' opacity='.18'/>");
    }

    /* Darsteller, Crew und Regie, Fuesse auf 140 */
    t.push(platziere("filmstar", "star", 84, 79, 0.95));
    if (st === 0) {
      t.push(platziere("rico", "rico", 244, 85.6, 0.85));
      t.push(platziere("crew", "crew", 148, 82, 0.9));
    } else {
      t.push(platziere("personal", "partner", 126, 82, 0.9));
      t.push(platziere("crew", "crew", 176, 82, 0.9));
      t.push(platziere("rico", "rico", 250, 86, 0.85));
    }
    if (st === 2) {
      t.push("<rect x='288' y='112' width='28' height='20' rx='2' fill='" + P.flaecheHell + "' stroke='" + P.muted + "'/>");
      t.push("<rect x='292' y='100' width='16' height='12' rx='2' fill='" + P.dunkel + "'/>");
      t.push("<rect x='292' y='100' width='16' height='4' fill='" + P.gold + "'/>");
    }
    return rahmen(t.join(""));
  }

  function zeichen(art) {
    if (art === "einfluss") {
      return "<g><circle cx='6' cy='10' r='4' fill='none' stroke='" + P.gold + "' stroke-width='2'/>" +
        "<rect x='9' y='9' width='9' height='2' fill='" + P.gold + "'/>" +
        "<rect x='15' y='11' width='2' height='3' fill='" + P.gold + "'/></g>";
    }
    if (art === "schrecken") {
      return "<g><path d='M1,10 q9,-9 18,0 q-9,9 -18,0 z' fill='none' stroke='" + P.schlecht + "' stroke-width='2'/>" +
        "<circle cx='10' cy='10' r='3' fill='" + P.schlecht + "'/></g>";
    }
    return "<g><path d='M10,1 l2.6,5.6 6.1,.7 -4.5,4.2 1.2,6 -5.4,-3 -5.4,3 1.2,-6 -4.5,-4.2 6.1,-.7 z' fill='" + P.pink + "'/></g>";
  }

  function wareBild(inner) {
    return "<svg class='rg-ware' viewBox='0 0 32 32' aria-hidden='true'>" + inner + "</svg>";
  }

  /* Symbole fuer das normale Sortiment (nach Regal) */
  function produkt(art) {
    if (art === "spielzeug") {
      return wareBild("<rect x='7' y='12' width='11' height='13' rx='5.5' fill='" + P.pink + "'/>" +
        "<rect x='17' y='12' width='6' height='13' rx='3' fill='" + P.gold + "'/>" +
        "<circle cx='25' cy='18' r='4' fill='none' stroke='" + P.gold + "' stroke-width='2'/>");
    }
    if (art === "dessous") {
      return wareBild("<path d='M16,5 l8,7 h-16 z' fill='none' stroke='" + P.gold + "' stroke-width='2'/>" +
        "<rect x='9' y='13' width='14' height='14' rx='4' fill='" + P.pink + "'/>" +
        "<rect x='12' y='17' width='8' height='2' fill='" + P.ink + "' opacity='.6'/>");
    }
    if (art === "pflege") {
      return wareBild("<rect x='11' y='9' width='10' height='17' rx='4' fill='" + P.muted + "'/>" +
        "<rect x='11' y='6' width='10' height='4' rx='2' fill='" + P.gold + "'/>" +
        "<rect x='13' y='13' width='3' height='8' rx='1.5' fill='" + P.ink + "' opacity='.5'/>");
    }
    if (art === "flasche") {
      return wareBild("<rect x='14' y='5' width='4' height='4' fill='" + P.muted + "'/>" +
        "<rect x='11' y='9' width='10' height='18' rx='3' fill='" + P.pink + "'/>" +
        "<rect x='13' y='13' width='3' height='7' rx='1.5' fill='" + P.ink + "' opacity='.55'/>");
    }
    return wareBild("<rect x='7' y='10' width='18' height='16' rx='2' fill='" + P.goldTief + "'/>" +
      "<rect x='7' y='10' width='18' height='4' fill='" + P.gold + "'/>" +
      "<rect x='15' y='10' width='2' height='16' fill='" + P.dunkel + "' opacity='.35'/>");
  }

  /* Eigene Produktbilder fuer das Sortiment (72er-Raster, dicker Comic-Strich).
     Jede Ware hat ihr eigenes Motiv; gleiche Regal-Symbole gibt es nur noch
     als Rueckfall fuer unbekannte IDs. */
  var PRODUKT_BILDER = {
    "vib-mini": "<rect x='27' y='25' width='18' height='36' rx='9' fill='#ff8fb8'/><rect x='27' y='25' width='7' height='36' rx='3.5' fill='#ffc2d9' stroke='none'/><rect x='29' y='14' width='14' height='11' rx='4' fill='#ffd23f'/><path d='M22 30 l-5 -4 M22 38 l-6 0 M22 46 l-5 4' fill='none'/><circle cx='36' cy='18' r='1.4' fill='#2b1233' stroke='none'/><path d='M49 18 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z' fill='#ffd23f' stroke-width='2'/>",
    "vib-pro": "<rect x='25' y='22' width='22' height='40' rx='11' fill='#e8397f'/><rect x='29' y='30' width='14' height='4' rx='2' fill='#ffd23f'/><rect x='29' y='38' width='14' height='4' rx='2' fill='#ffd23f'/><circle cx='36' cy='50' r='4' fill='#fff'/><path d='M51 12 l-6 12 h6 l-4 12' fill='none' stroke='#f2a51a' stroke-width='3'/><path d='M17 30 l-5 -3 M17 40 l-6 0 M17 50 l-5 3' fill='none'/>",
    "vib-samt": "<path d='M31 20 C42 20 44 34 43 46 C42 58 38 64 31 64 C24 64 20 56 20 45 C20 33 23 20 31 20 Z' fill='#7c5cff'/><rect x='27' y='12' width='8' height='9' rx='3' fill='#ffd23f'/><path d='M21 28 q10 6 21 0' fill='none' stroke='#ffd23f'/><path d='M26 30 q4 20 0 30' fill='none' stroke='#e9e1ff' stroke-width='2'/><path d='M52 12 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z' fill='#ffd23f' stroke-width='2'/><circle cx='54' cy='34' r='2' fill='#ff8fb8' stroke='none'/>",
    "vib-fern": "<rect x='18' y='26' width='16' height='36' rx='8' fill='#ff8fb8'/><rect x='21' y='18' width='10' height='9' rx='3' fill='#ffd23f'/><rect x='43' y='30' width='20' height='30' rx='5' fill='#17b3a3'/><circle cx='53' cy='41' r='4' fill='#fff'/><rect x='47' y='49' width='12' height='4' rx='2' fill='#fff'/><path d='M52 16 q6 6 0 12 M58 12 q11 10 0 20' fill='none' stroke='#7c5cff' stroke-width='2.4'/><path d='M26 23 v-4' fill='none'/>",
    "dildo-nachbar": "<path d='M36 12 C44 12 46 22 44 32 C42 42 44 52 41 60 C39 66 31 66 29 60 C26 52 28 42 26 32 C24 22 28 12 36 12 Z' fill='#ffb3c7'/><circle cx='31' cy='22' r='4.5' fill='#fff' stroke-width='2.2'/><circle cx='41' cy='22' r='4.5' fill='#fff' stroke-width='2.2'/><path d='M35 22 h2' fill='none'/><path d='M32 31 q4 3 8 0' fill='none' stroke-width='2.2'/><rect x='50' y='36' width='14' height='17' rx='2' fill='#fff3d6' transform='rotate(8 57 44)'/><path d='M53 41 h8 M53 45 h8 M53 49 h6' fill='none' stroke-width='1.8'/>",
    "dildo-einhorn": "<path d='M27 26 C27 18 35 16 38 24 L42 62 C40 67 31 67 29 62 Z' fill='#fff'/><path d='M33 22 l4 -14 4 14 z' fill='#ffd23f'/><path d='M24 30 q-8 4 -6 12 M48 30 q8 4 6 12' fill='none' stroke='#ff8fb8' stroke-width='4'/><path d='M25 38 q-7 4 -5 10' fill='none' stroke='#7c5cff' stroke-width='3'/><path d='M47 38 q7 4 5 10' fill='none' stroke='#17b3a3' stroke-width='3'/><circle cx='35' cy='29' r='1.8' fill='#2b1233' stroke='none'/><path d='M52 20 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z' fill='#ffd23f' stroke-width='2'/>",
    "dildo-glas": "<path d='M30 14 C38 14 40 22 40 32 L44 58 C44 65 28 65 28 58 L32 32 C32 22 24 14 30 14 Z' fill='#b9f1e8' fill-opacity='.85'/><path d='M34 22 L34 56' fill='none' stroke='#fff' stroke-width='3'/><path d='M52 16 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3 z' fill='#8bd3ff' stroke-width='2'/><path d='M16 48 h10 M18 43 v10' fill='none' stroke='#2a8fc0' stroke-width='2'/>",
    "dildo-doppel": "<path d='M22 20 C30 20 32 30 36 38 C40 30 42 20 50 20 C58 20 58 34 50 42 C44 48 44 58 36 58 C28 58 28 48 22 42 C14 34 14 20 22 20 Z' fill='#ff8fb8'/><path d='M36 38 v20' fill='none' stroke='#fff' stroke-width='2'/><circle cx='23' cy='27' r='3' fill='#ffd23f' stroke='none'/><circle cx='49' cy='27' r='3' fill='#17b3a3' stroke='none'/><path d='M20 54 q16 8 32 0' fill='none' stroke='#ffd23f' stroke-width='2.5'/>",
    "paar-wuerfel": "<rect x='10' y='24' width='28' height='28' rx='6' fill='#fff' transform='rotate(-8 24 38)'/><circle cx='19' cy='32' r='2.4' fill='#e8397f' stroke='none'/><circle cx='28' cy='44' r='2.4' fill='#e8397f' stroke='none'/><circle cx='23' cy='38' r='2.4' fill='#e8397f' stroke='none'/><rect x='36' y='26' width='26' height='26' rx='6' fill='#ffd23f' transform='rotate(10 49 39)'/><circle cx='43' cy='34' r='2.2' fill='#2b1233' stroke='none'/><circle cx='55' cy='44' r='2.2' fill='#2b1233' stroke='none'/><path d='M48 13 c2 -4 8 -3 8 2 c0 4 -8 8 -8 8 s-8 -4 -8 -8 c0 -5 6 -6 8 -2 z' fill='#e8397f' stroke-width='2'/>",
    "paar-duo": "<rect x='10' y='24' width='16' height='32' rx='8' fill='#e8397f'/><rect x='14' y='17' width='8' height='8' rx='3' fill='#ffd23f'/><rect x='46' y='24' width='16' height='32' rx='8' fill='#17b3a3'/><rect x='50' y='17' width='8' height='8' rx='3' fill='#ffd23f'/><path d='M28 34 q8 -8 16 0' fill='none' stroke='#7c5cff' stroke-width='3'/><rect x='26' y='44' width='20' height='12' rx='3' fill='#fff'/><circle cx='33' cy='50' r='2' fill='#e8397f' stroke='none'/><circle cx='40' cy='50' r='2' fill='#17b3a3' stroke='none'/>",
    "paar-app": "<rect x='22' y='10' width='28' height='50' rx='7' fill='#2b1233'/><rect x='26' y='17' width='20' height='32' rx='3' fill='#b9f1e8'/><path d='M36 28 c2 -4 8 -3 8 2 c0 4 -8 8 -8 8 s-8 -4 -8 -8 c0 -5 6 -6 8 -2 z' fill='#e8397f' stroke='none'/><circle cx='36' cy='55' r='2.4' fill='#fff' stroke='none'/><path d='M55 22 q7 8 0 16 M61 18 q11 12 0 24' fill='none' stroke='#7c5cff' stroke-width='2.4'/>",
    "paar-ring": "<circle cx='36' cy='38' r='18' fill='none' stroke='#7c5cff' stroke-width='9'/><circle cx='36' cy='38' r='18' fill='none' stroke='#b9a7ff' stroke-width='3'/><rect x='31' y='14' width='10' height='9' rx='3' fill='#ffd23f'/><path d='M12 38 h8 l4 -7 5 14 4 -7 h17' fill='none' stroke='#e8397f' stroke-width='3'/>",
    "bdsm-seil": "<path d='M22 18 C38 8 58 20 54 36 C50 52 28 56 20 44 C14 34 22 24 34 26 C46 28 44 44 32 44' fill='none' stroke='#d99a45' stroke-width='7'/><path d='M22 18 C38 8 58 20 54 36 C50 52 28 56 20 44 C14 34 22 24 34 26 C46 28 44 44 32 44' fill='none' stroke='#ffe27a' stroke-width='2'/><circle cx='33' cy='45' r='6' fill='#ffe27a'/><path d='M33 51 l-5 12 M33 51 l6 11' fill='none'/>",
    "bdsm-samt": "<rect x='12' y='22' width='48' height='34' rx='7' fill='#7c5cff'/><path d='M12 31 h48' fill='none'/><rect x='32' y='24' width='8' height='14' rx='2' fill='#ffd23f'/><path d='M20 12 q12 6 4 14 q14 -2 22 4' fill='none' stroke='#e8397f' stroke-width='5'/><path d='M26 44 c2 -4 8 -3 8 2 c0 4 -8 8 -8 8 s-8 -4 -8 -8 c0 -5 6 -6 8 -2 z' fill='#fff' stroke-width='2'/>",
    "bdsm-paddle": "<rect x='12' y='14' width='30' height='38' rx='9' fill='#e8397f' transform='rotate(-18 27 33)'/><circle cx='24' cy='28' r='3' fill='#fff' stroke='none'/><circle cx='32' cy='38' r='3' fill='#fff' stroke='none'/><path d='M40 44 l18 14' stroke-width='8'/><path d='M40 44 l18 14' stroke='#b86e0a' stroke-width='4'/><path d='M14 58 l6 2 M18 54 l5 2' fill='none' stroke='#e8397f' stroke-width='2.5'/>",
    "bdsm-wachs": "<rect x='23' y='28' width='26' height='30' rx='6' fill='#ffe27a'/><path d='M23 36 q13 8 26 0 v10 q-13 6 -26 0 z' fill='#ff8fb8' stroke='none'/><path d='M36 28 C28 22 36 16 36 10 C44 18 42 24 36 28 Z' fill='#f2a51a'/><path d='M16 26 v-6 M15 23 h4 M13 30 h4' fill='none' stroke='#2a8fc0' stroke-width='2'/><circle cx='36' cy='46' r='4' fill='#fff' stroke-width='2'/>",
    "hand-pluesch": "<circle cx='22' cy='36' r='12' fill='#ff8fb8'/><circle cx='22' cy='36' r='6' fill='#fff'/><circle cx='50' cy='36' r='12' fill='#ff8fb8'/><circle cx='50' cy='36' r='6' fill='#fff'/><path d='M32 36 h8' stroke-width='4'/><circle cx='22' cy='25' r='4' fill='#ffc2d9'/><circle cx='50' cy='25' r='4' fill='#ffc2d9'/><path d='M34 22 q2 -4 4 0 q2 -4 4 0' fill='none' stroke='#e8397f' stroke-width='2'/>",
    "hand-leder": "<path d='M8 28 Q36 16 64 28 Q58 48 36 48 Q14 48 8 28 Z' fill='#2b1233'/><path d='M18 30 q6 5 12 0 M42 30 q6 5 12 0' fill='none' stroke='#ff8fb8' stroke-width='2.5'/><path d='M36 20 l16 -8' fill='none' stroke='#ffd23f' stroke-width='2.5'/>",
    "hand-manschetten": "<rect x='10' y='26' width='20' height='24' rx='7' fill='#7c5cff'/><rect x='42' y='26' width='20' height='24' rx='7' fill='#7c5cff'/><rect x='15' y='34' width='10' height='8' rx='2' fill='#ffd23f'/><rect x='47' y='34' width='10' height='8' rx='2' fill='#ffd23f'/><path d='M30 38 h12' fill='none' stroke-width='4'/><circle cx='36' cy='38' r='5' fill='#fff'/><path d='M20 18 v8 M52 18 v8' fill='none'/>",
    "hand-halsband": "<path d='M14 28 Q36 46 58 28' fill='none' stroke='#7c5cff' stroke-width='10'/><path d='M14 28 Q36 46 58 28' fill='none' stroke='#b9a7ff' stroke-width='3'/><circle cx='36' cy='45' r='8' fill='none' stroke='#ffd23f' stroke-width='3'/><path d='M36 53 c2 -4 8 -3 8 2 c0 4 -8 8 -8 8 s-8 -4 -8 -8 c0 -5 6 -6 8 -2 z' fill='#e8397f' stroke-width='2'/>",
    "massage-stab": "<circle cx='24' cy='34' r='13' fill='#17b3a3'/><circle cx='24' cy='34' r='7' fill='#fff'/><rect x='32' y='30' width='30' height='9' rx='4.5' fill='#ffe27a'/><rect x='38' y='32' width='8' height='5' rx='2' fill='#e8397f'/><path d='M54 48 q12 8 4 16' fill='none' stroke='#2b1233' stroke-width='3'/><path d='M10 22 l-4 -4 M10 46 l-4 4 M38 22 l4 -4' fill='none' stroke='#7c5cff' stroke-width='2.4'/>",
    "massage-knet": "<rect x='12' y='24' width='48' height='28' rx='10' fill='#7c5cff'/><circle cx='26' cy='38' r='8' fill='#ffd23f'/><circle cx='46' cy='38' r='8' fill='#ff8fb8'/><path d='M20 38 q6 -5 12 0 M40 38 q6 -5 12 0' fill='none' stroke-width='2.2'/><path d='M24 18 v6 M48 18 v6' fill='none' stroke-width='6'/><path d='M8 34 l4 2 M8 42 l4 -2 M64 34 l-4 2 M64 42 l-4 -2' fill='none' stroke='#17b3a3' stroke-width='2.5'/>",
    "massage-oel": "<rect x='25' y='26' width='22' height='32' rx='7' fill='#f2a51a'/><rect x='29' y='16' width='14' height='10' rx='3' fill='#ffe27a'/><rect x='30' y='35' width='12' height='14' rx='3' fill='#fff3d6'/><path d='M36 35 c4 6 4 10 0 12 c-4 -2 -4 -6 0 -12 z' fill='#e8397f' stroke-width='2'/><path d='M52 20 q8 8 2 18 q-4 -10 -2 -18 z' fill='#b9f1e8'/><path d='M50 42 q10 6 6 15' fill='none' stroke='#17b3a3' stroke-width='2.5'/>",
    "massage-kerze": "<rect x='21' y='28' width='30' height='30' rx='8' fill='#ffd23f'/><path d='M21 36 q15 8 30 0 v10 q-15 6 -30 0 z' fill='#fff3d6' stroke='none'/><path d='M36 28 C30 22 36 16 36 10 C42 16 42 22 36 28 Z' fill='#e8397f'/><path d='M36 40 c5 7 5 12 0 15 c-5 -3 -5 -8 0 -15 z' fill='#f2a51a' stroke-width='2'/><circle cx='16' cy='24' r='2' fill='#17b3a3' stroke='none'/><circle cx='55' cy='20' r='2.5' fill='#e8397f' stroke='none'/>",
    "kostuem-buero": "<path d='M14 30 l-2 -16 14 10 q10 -4 20 0 l14 -10 -2 16' fill='#2b1233'/><path d='M22 26 q14 -6 28 0' fill='none' stroke='#7c5cff' stroke-width='3'/><circle cx='28' cy='38' r='7' fill='none' stroke='#ffd23f' stroke-width='3'/><circle cx='46' cy='38' r='7' fill='none' stroke='#ffd23f' stroke-width='3'/><path d='M35 38 h4' fill='none' stroke='#ffd23f' stroke-width='3'/><path d='M22 54 h28 M28 54 l8 10 8 -10' fill='none' stroke='#e8397f' stroke-width='4'/>",
    "dessous-feierabend": "<path d='M36 8 v8 M22 20 l14 -4 14 4' fill='none' stroke='#2b1233' stroke-width='2.5'/><path d='M16 28 q10 4 20 0 q10 4 20 0 l-4 16 q-8 6 -16 -4 q-8 10 -16 4 z' fill='#e8397f'/><path d='M22 50 q14 8 28 0 l-4 12 q-10 4 -20 0 z' fill='#ff8fb8'/><path d='M16 34 q20 6 40 0' fill='none' stroke='#fff' stroke-width='2' stroke-dasharray='3 3'/>",
    "kostuem-krank": "<path d='M14 28 l6 -14 h32 l6 14 z' fill='#fff'/><path d='M22 22 q14 -6 28 0' fill='none' stroke='#ffd23f' stroke-width='2'/><rect x='32' y='20' width='8' height='14' rx='1.5' fill='#cf3148' stroke='none'/><rect x='29' y='23' width='14' height='8' rx='1.5' fill='#cf3148' stroke='none'/><path d='M18 44 q0 16 18 16 q18 0 18 -16' fill='none' stroke='#2b1233' stroke-width='3'/><circle cx='36' cy='60' r='5' fill='#b9f1e8'/><path d='M52 36 v10' fill='none' stroke='#17b3a3' stroke-width='4'/>",
    "kostuem-dominatrix": "<path d='M18 24 h24 l6 14 -8 24 h-20 l-8 -24 z' fill='#2b1233'/><path d='M24 24 l6 12 6 -12 M24 48 h20' fill='none' stroke='#ff8fb8' stroke-width='2.5'/><path d='M28 40 q8 4 10 0' fill='none' stroke='#ffd23f' stroke-width='2.5'/><path d='M52 16 q8 14 2 30 q-4 8 -8 12' fill='none' stroke='#7c5cff' stroke-width='3.5'/><path d='M44 58 l8 4 M46 62 l-4 3' fill='none' stroke='#e8397f' stroke-width='3'/>",
    "kostuem-vorhang": "<path d='M20 14 h32 v10 q-8 6 -10 18 l8 22 h-28 l8 -22 q-2 -12 -10 -18 z' fill='#cf3148'/><path d='M28 14 q8 12 16 0' fill='none' stroke='#ffd23f' stroke-width='3'/><path d='M36 42 v22' fill='none' stroke='#ff8fb8' stroke-width='2' stroke-dasharray='3 3'/><path d='M8 12 q10 10 6 40' fill='none' stroke='#f2a51a' stroke-width='3'/><circle cx='58' cy='20' r='5' fill='#ffd23f'/>",
    "kostuem-schulbank": "<rect x='10' y='30' width='52' height='10' rx='3' fill='#d99a45'/><path d='M18 40 v18 M54 40 v18' fill='none' stroke-width='4'/><rect x='26' y='20' width='16' height='12' rx='2' fill='#fff3d6' transform='rotate(-6 34 26)'/><circle cx='52' cy='22' r='7' fill='#cf3148'/><path d='M52 15 q2 -5 7 -5' fill='none' stroke='#1c8c58' stroke-width='2.5'/><path d='M34 42 l6 6 -6 6 -6 -6 z' fill='#7c5cff' stroke-width='2'/>",
    "rollen-chef": "<path d='M28 10 l8 6 8 -6 -3 18 5 24 -10 8 -10 -8 5 -24 z' fill='#7c5cff'/><path d='M28 36 h16' fill='none' stroke='#ffd23f' stroke-width='2.5'/><circle cx='16' cy='34' r='6' fill='none' stroke='#ffd23f' stroke-width='3'/><circle cx='24' cy='34' r='6' fill='none' stroke='#ffd23f' stroke-width='3'/><rect x='46' y='38' width='16' height='18' rx='4' fill='#fff'/><path d='M62 42 q7 3 0 10' fill='none' stroke-width='2.5'/>",
    "fetisch-kiste": "<rect x='10' y='28' width='52' height='28' rx='5' fill='#7c5cff'/><path d='M10 36 q26 -14 52 0' fill='#b9a7ff'/><path d='M22 26 v30 M50 26 v30' fill='none' stroke='#ffd23f' stroke-width='4'/><rect x='32' y='36' width='8' height='10' rx='2' fill='#ffd23f'/><path d='M36 41 v4' fill='none'/>",
    "fetisch-maske": "<path d='M8 28 Q36 12 64 28 Q58 50 36 50 Q14 50 8 28 Z' fill='#7c5cff'/><path d='M18 32 q7 -5 13 0 M41 32 q7 -5 13 0' fill='none' stroke='#fff' stroke-width='2.5'/><path d='M18 22 l-6 -8 M54 22 l6 -8' fill='none' stroke='#ffd23f' stroke-width='3'/><circle cx='56' cy='16' r='3' fill='#ff8fb8' stroke='none'/><circle cx='15' cy='46' r='2.5' fill='#ffd23f' stroke='none'/>",
    "fetisch-harness": "<circle cx='36' cy='36' r='22' fill='none' stroke='#2b1233' stroke-width='5'/><path d='M36 14 v44 M14 36 h44' fill='none' stroke='#e8397f' stroke-width='5'/><circle cx='36' cy='36' r='8' fill='#ffd23f'/><path d='M20 16 l8 8 M52 16 l-8 8 M20 56 l8 -8 M52 56 l-8 -8' fill='none' stroke='#7c5cff' stroke-width='5'/>",
    "scherz-vibrator": "<rect x='18' y='38' width='36' height='22' rx='5' fill='#ffd23f'/><path d='M24 38 q4 -12 8 0 q4 -12 8 0 q4 -12 8 0' fill='none' stroke='#2b1233' stroke-width='3'/><circle cx='36' cy='24' r='11' fill='#ff8fb8'/><circle cx='32' cy='22' r='2' fill='#2b1233' stroke='none'/><circle cx='40' cy='22' r='2' fill='#2b1233' stroke='none'/><path d='M30 28 q6 6 12 0' fill='none' stroke-width='2.5'/><path d='M54 16 l4 -3 M56 24 l5 0 M12 18 l-4 -3' fill='none' stroke='#7c5cff' stroke-width='2.5'/>",
    "party-fragen": "<rect x='14' y='20' width='28' height='38' rx='4' fill='#fff' transform='rotate(-8 28 39)'/><rect x='28' y='16' width='28' height='38' rx='4' fill='#ffd23f' transform='rotate(7 42 35)'/><path d='M40 28 q4 -8 9 -2 q4 5 -4 10 q-2 2 -2 5' fill='none' stroke='#2b1233' stroke-width='3'/><circle cx='43' cy='46' r='2' fill='#2b1233' stroke='none'/><path d='M19 30 h10 M18 36 h8' fill='none' stroke='#e8397f' stroke-width='2.5'/><path d='M12 12 l4 4 M58 12 l-4 4' fill='none' stroke='#7c5cff' stroke-width='2.5'/>",
    "scherz-ente": "<path d='M18 42 q-4 -12 10 -14 q4 -12 16 -8 q12 2 12 14 q10 2 8 12 q-2 8 -14 8 h-22 q-12 0 -10 -12 z' fill='#ffd23f'/><circle cx='40' cy='26' r='2.5' fill='#2b1233' stroke='none'/><path d='M50 30 l12 3 -12 4 z' fill='#f2a51a'/><path d='M26 42 q8 6 16 0' fill='none' stroke='#e8397f' stroke-width='2.5'/><path d='M12 22 l-5 -3 M14 16 l-4 -5 M64 22 l5 -3' fill='none' stroke='#17b3a3' stroke-width='2.5'/>",
    "scherz-set": "<rect x='16' y='30' width='40' height='28' rx='4' fill='#7c5cff'/><rect x='16' y='30' width='40' height='8' fill='#ffd23f'/><path d='M36 30 v28' fill='none' stroke='#e8397f' stroke-width='5'/><path d='M34 30 q-12 -12 4 -14 q12 0 4 8' fill='none' stroke='#1c8c58' stroke-width='4'/><circle cx='45' cy='23' r='2' fill='#2b1233' stroke='none'/><path d='M8 20 l5 2 M64 18 l-5 2' fill='none' stroke='#e8397f' stroke-width='2.5'/>",
    "laden-treue": "<rect x='10' y='20' width='52' height='34' rx='6' fill='#fff' transform='rotate(-4 36 37)'/><path d='M18 30 h12 M18 38 h8' fill='none' stroke='#7c5cff' stroke-width='2.5'/><g fill='#e8397f' stroke='none'><circle cx='40' cy='31' r='3'/><circle cx='50' cy='31' r='3'/><circle cx='40' cy='42' r='3'/><circle cx='50' cy='42' r='3'/></g><circle cx='52' cy='52' r='8' fill='#ffd23f'/><path d='M49 52 l2 2 4 -5' fill='none' stroke-width='2.5'/>",
    "gleit-samt": "<rect x='25' y='24' width='22' height='34' rx='8' fill='#ff8fb8'/><rect x='29' y='14' width='14' height='11' rx='3' fill='#ffd23f'/><rect x='28' y='34' width='16' height='14' rx='5' fill='#fff'/><circle cx='36' cy='42' r='3' fill='#e8397f' stroke='none'/><circle cx='31' cy='38' r='1.6' fill='#e8397f' stroke='none'/><circle cx='36' cy='36' r='1.6' fill='#e8397f' stroke='none'/><circle cx='41' cy='38' r='1.6' fill='#e8397f' stroke='none'/><path d='M52 18 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z' fill='#ffe27a' stroke-width='2'/>",
    "gleit-warm": "<rect x='25' y='24' width='22' height='34' rx='8' fill='#f2a51a'/><rect x='29' y='14' width='14' height='11' rx='3' fill='#cf3148'/><path d='M36 32 c4 6 4 10 0 12 c-4 -2 -4 -6 0 -12 z' fill='#fff3d6' stroke-width='2'/><path d='M22 24 q-4 -6 0 -10 M50 24 q4 -6 0 -10' fill='none' stroke='#cf3148' stroke-width='2.5'/><path d='M16 40 h-4 M56 40 h4' fill='none' stroke='#ffd23f' stroke-width='2.5'/>",
    "gleit-premium": "<rect x='24' y='24' width='24' height='34' rx='8' fill='#ffd23f'/><rect x='28' y='14' width='16' height='11' rx='3' fill='#b86e0a'/><path d='M36 34 l7 8 -7 10 -7 -10 z' fill='#fff' stroke-width='2'/><path d='M36 39 v8' fill='none' stroke='#8bd3ff' stroke-width='2'/><path d='M54 16 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z' fill='#fff' stroke-width='2'/>",
    "gleit-nacht": "<rect x='24' y='24' width='24' height='34' rx='8' fill='#5a49c7'/><rect x='28' y='14' width='16' height='11' rx='3' fill='#ffd23f'/><path d='M42 34 a8 8 0 1 0 4 12 a7 7 0 0 1 -4 -12 z' fill='#ffe27a' stroke='none'/><circle cx='31' cy='48' r='1.6' fill='#fff' stroke='none'/><circle cx='52' cy='26' r='1.8' fill='#8bd3ff' stroke='none'/><circle cx='16' cy='22' r='2' fill='#ff8fb8' stroke='none'/>",
    "pflege-gel": "<rect x='24' y='26' width='24' height='32' rx='6' fill='#17b3a3'/><rect x='32' y='14' width='8' height='12' fill='#b9f1e8'/><path d='M32 14 h14 v5' fill='none' stroke='#2b1233' stroke-width='5'/><rect x='28' y='36' width='16' height='12' rx='3' fill='#fff'/><circle cx='36' cy='42' r='4' fill='#ffd23f' stroke-width='2'/><circle cx='54' cy='16' r='6' fill='#ffe27a'/><path d='M54 10 v12 M48 16 h12' fill='none' stroke='#fff' stroke-width='1.8'/><circle cx='16' cy='28' r='3' fill='#b9f1e8'/><circle cx='58' cy='48' r='2.5' fill='#b9f1e8'/>",
    "pflege-oel": "<rect x='24' y='24' width='24' height='34' rx='8' fill='#2b8a4a'/><rect x='29' y='13' width='14' height='12' rx='3' fill='#ffd23f'/><path d='M36 32 c8 10 8 18 0 22 c-8 -4 -8 -12 0 -22 z' fill='#b9f1e8' stroke-width='2'/><path d='M54 14 q10 8 2 22 q-6 -12 -2 -22 z' fill='#8bd3ff' stroke-width='2'/><path d='M16 48 q6 -10 14 -4' fill='none' stroke='#2b8a4a' stroke-width='2.5'/>",
    "pflege-spray": "<rect x='25' y='26' width='22' height='32' rx='6' fill='#8bd3ff'/><rect x='31' y='18' width='10' height='10' rx='2' fill='#fff'/><path d='M31 18 h-7 v5 h7' fill='#e8397f'/><path d='M19 20 l-7 -4 M19 24 h-8 M20 28 l-7 4' fill='none' stroke='#17b3a3' stroke-width='2.5'/><rect x='29' y='34' width='14' height='14' rx='4' fill='#fff'/><path d='M36 37 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z' fill='#ffd23f' stroke-width='1.8'/>",
    "pflege-clean": "<rect x='22' y='24' width='28' height='36' rx='5' fill='#fff'/><rect x='28' y='16' width='16' height='9' rx='3' fill='#2480bd'/><path d='M44 16 h8 v5' fill='none' stroke-width='5'/><rect x='27' y='32' width='18' height='16' rx='4' fill='#dcf1ff'/><path d='M36 34 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z' fill='#2480bd' stroke='none'/><path d='M54 26 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z' fill='#b9f1e8' stroke-width='2'/>",
    "laden-handtuch": "<rect x='16' y='20' width='40' height='16' rx='5' fill='#17b3a3'/><rect x='22' y='34' width='26' height='24' rx='3' fill='#fff'/><path d='M30 34 v20 M40 34 v18' fill='none' stroke='#b9f1e8' stroke-width='2'/><path d='M28 52 q8 4 16 0' fill='none' stroke='#7c5cff' stroke-width='2'/><path d='M10 26 l5 2 M62 24 l-5 3' fill='none' stroke='#b9f1e8' stroke-width='2.5'/>",
    "laden-kerze": "<rect x='22' y='26' width='28' height='34' rx='7' fill='#ffe27a'/><path d='M22 34 q14 8 28 0 v10 q-14 6 -28 0 z' fill='#fff' stroke='none'/><path d='M36 26 C29 20 36 14 36 8 C43 14 43 20 36 26 Z' fill='#f2a51a'/><text x='36' y='49' text-anchor='middle' font-size='16' font-weight='900' fill='#b86e0a' stroke='none' font-family='Trebuchet MS, sans-serif'>3</text><path d='M52 20 q8 -2 6 8 q-2 6 -8 2' fill='#ff8fb8' stroke-width='2'/>",
    "luxus-mass": "<path d='M12 44 C6 22 28 10 44 18 C58 26 56 48 38 50 C24 52 18 40 28 34 C38 28 46 36 42 44' fill='none' stroke='#ffd23f' stroke-width='8'/><path d='M12 44 C6 22 28 10 44 18 C58 26 56 48 38 50 C24 52 18 40 28 34 C38 28 46 36 42 44' fill='none' stroke='#b86e0a' stroke-width='2' stroke-dasharray='2 6'/><path d='M54 48 l7 8 -7 8 -7 -8 z' fill='#8bd3ff' stroke-width='2'/><circle cx='52' cy='16' r='4' fill='#e8397f'/>",
    "luxus-etui": "<rect x='12' y='26' width='48' height='28' rx='7' fill='#2b1233'/><path d='M12 36 h48' fill='none' stroke='#ffd23f' stroke-width='2.5'/><rect x='32' y='30' width='8' height='12' rx='2' fill='#ffd23f'/><path d='M12 26 q24 -12 48 0' fill='#7c5cff'/><path d='M48 18 v10' fill='none' stroke='#e8397f' stroke-width='2'/>",
    "luxus-obsidian": "<path d='M36 8 L56 24 L48 58 L24 58 L16 24 Z' fill='#2b1233'/><path d='M36 8 L36 58 M16 24 L56 24 M24 58 L36 38 L48 58' fill='none' stroke='#7c5cff' stroke-width='2.5'/><path d='M20 20 l4 -8 6 6' fill='none' stroke='#e8397f' stroke-width='2.5'/><rect x='43' y='42' width='12' height='10' rx='2' fill='#ffd23f'/><text x='49' y='50' text-anchor='middle' font-size='9' font-weight='900' fill='#2b1233' stroke='none' font-family='Trebuchet MS, sans-serif'>1</text>",
    "luxus-gold": "<rect x='24' y='26' width='18' height='34' rx='9' fill='#ffd23f'/><rect x='27' y='14' width='12' height='12' rx='4' fill='#b86e0a'/><circle cx='33' cy='40' r='4' fill='#fff'/><circle cx='55' cy='48' r='8' fill='#f2a51a'/><path d='M55 42 v12 M52 45 h6 M52 51 h6' fill='none' stroke='#b86e0a' stroke-width='2'/><path d='M52 18 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z' fill='#fff' stroke-width='2'/>",
    "laden-verpackung": "<rect x='16' y='28' width='40' height='30' rx='5' fill='#7c5cff'/><path d='M36 28 v30' fill='none' stroke='#ffd23f' stroke-width='6'/><path d='M16 28 h40 v8 h-40 z' fill='#ffd23f'/><path d='M36 28 q-14 -14 -2 -16 q8 0 2 10 q6 -10 14 -8 q10 6 -14 14' fill='#e8397f' stroke-width='2.5'/><circle cx='36' cy='44' r='5' fill='#fff'/><text x='36' y='48' text-anchor='middle' font-size='10' font-weight='900' fill='#2b1233' stroke='none' font-family='Trebuchet MS, sans-serif'>?</text>",
    "laden-spot": "<path d='M28 18 L48 10 L56 26 L36 34 Z' fill='#f2a51a'/><path d='M24 20 L54 8' fill='none' stroke='#2b1233' stroke-width='3'/><path d='M36 34 L18 60 H58 Z' fill='#ffe27a' fill-opacity='.65' stroke='none'/><rect x='32' y='40' width='12' height='16' rx='4' fill='#e8397f'/><path d='M28 40 l-4 -4 M44 40 l4 -4' fill='none' stroke='#ffd23f' stroke-width='2.5'/>",
    "laden-theke": "<rect x='10' y='40' width='52' height='20' rx='4' fill='#a86b3a'/><rect x='8' y='34' width='56' height='9' rx='4' fill='#d99a45'/><path d='M22 34 v-8 q6 -8 12 0 v8' fill='none' stroke='#e8397f' stroke-width='5'/><circle cx='28' cy='22' r='5' fill='#ff8fb8'/><path d='M48 34 q-6 -10 4 -14 q10 4 4 14 z' fill='#17b3a3'/><path d='M52 20 q4 -6 8 -4' fill='none' stroke='#1c8c58' stroke-width='2.5'/><path d='M44 50 h14' fill='none' stroke='#ffd23f' stroke-width='2.5'/>",
    "requisite-samtkoffer": "<rect x='10' y='26' width='52' height='30' rx='6' fill='#7c5cff'/><path d='M26 26 v-8 h20 v8' fill='none' stroke='#ffd23f' stroke-width='4'/><path d='M10 36 h52' fill='none' stroke='#2b1233' stroke-width='2.5'/><rect x='20' y='32' width='8' height='8' rx='2' fill='#ffd23f'/><rect x='44' y='32' width='8' height='8' rx='2' fill='#ffd23f'/><rect x='28' y='46' width='16' height='5' rx='2' fill='#2b1233' stroke='none'/>",
    "laden-probier": "<rect x='12' y='24' width='48' height='34' rx='7' fill='#fff'/><path d='M12 34 h48' fill='none' stroke='#e8397f' stroke-width='4'/><rect x='20' y='40' width='10' height='12' rx='4' fill='#ff8fb8'/><circle cx='48' cy='46' r='7' fill='#17b3a3'/><circle cx='48' cy='46' r='3' fill='#fff'/><path d='M36 24 q-6 -12 4 -14 q8 0 4 10' fill='none' stroke='#ffd23f' stroke-width='3'/>"
  };
  var REGAL_BILDER = {
    gleit: "<rect x='25' y='24' width='22' height='34' rx='8' fill='#ff8fb8'/><rect x='29' y='14' width='14' height='11' rx='3' fill='#ffd23f'/><path d='M36 34 c4 6 4 10 0 12 c-4 -2 -4 -6 0 -12 z' fill='#fff'/>",
    spielzeug: "<rect x='16' y='30' width='30' height='12' rx='6' fill='#17b3a3'/><circle cx='50' cy='36' r='10' fill='#ff8fb8'/><circle cx='50' cy='36' r='4' fill='#fff'/><path d='M22 22 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z' fill='#ffd23f'/>",
    dessous: "<path d='M20 14 h32 v12 q-8 6 -16 0 q-8 6 -16 0 z' fill='#ff8fb8'/><path d='M24 40 h24 l-4 16 h-16 z' fill='#e8397f'/><path d='M30 16 q6 8 12 0' fill='none' stroke='#ffd23f' stroke-width='2.5'/>",
    pflege: "<rect x='23' y='24' width='26' height='34' rx='6' fill='#ffd23f'/><rect x='28' y='14' width='16' height='11' rx='3' fill='#17b3a3'/><circle cx='36' cy='42' r='7' fill='#fff'/><path d='M36 37 v10 M31 42 h10' fill='none' stroke='#17b3a3' stroke-width='2.5'/>"
  };
  function grosseWare(inner) {
    return "<svg class='rg-ware rg-produktbild' viewBox='0 0 72 72' aria-hidden='true' focusable='false'>" +
      "<g stroke='#2b1233' stroke-width='2.8' stroke-linecap='round' stroke-linejoin='round'>" + inner + "</g></svg>";
  }
  function sortimentBild(id) {
    var inner = PRODUKT_BILDER[id] || "<rect x='16' y='26' width='40' height='30' rx='5' fill='#ffd23f'/><path d='M36 26 v30 M16 34 h40' fill='none' stroke='#e8397f' stroke-width='4'/>";
    return grosseWare(inner);
  }
  function regalBild(id) {
    return grosseWare(REGAL_BILDER[id] || PRODUKT_BILDER["gleit-samt"]);
  }

  /* Symbole fuer die Schwarzmarktware (nach Kategorie) */
  function schwarzWare(art) {
    if (art === "Potenzmittel") {
      return wareBild("<rect x='5' y='9' width='22' height='14' rx='3' fill='" + P.ink + "'/>" +
        "<circle cx='11' cy='16' r='3' fill='" + P.pink + "'/><circle cx='16' cy='16' r='3' fill='" + P.pink + "'/>" +
        "<circle cx='21' cy='16' r='3' fill='" + P.pink + "'/>");
    }
    if (art === "Sammlerstück") {
      return wareBild("<rect x='7' y='13' width='18' height='13' rx='2' fill='" + P.muted + "'/>" +
        "<path d='M7,13 l-3,-7 h10 l-3,7 z' fill='" + P.gold + "' opacity='.8'/>" +
        "<rect x='7' y='18' width='18' height='2' fill='" + P.dunkel + "' opacity='.3'/>");
    }
    if (art === "Wachmacher") {
      return wareBild("<path d='M13,4 h6 v5 l3,4 v13 h-12 v-13 l3,-4 z' fill='" + P.gold + "'/>" +
        "<rect x='12' y='16' width='8' height='8' fill='" + P.schlecht + "' opacity='.7'/>");
    }
    if (art === "Konzentration") {
      return wareBild("<rect x='7' y='12' width='18' height='9' rx='4.5' fill='" + P.pink + "'/>" +
        "<rect x='7' y='12' width='9' height='9' rx='4.5' fill='" + P.gold + "'/>");
    }
    if (art === "Wunderpillen") {
      return wareBild("<rect x='9' y='12' width='12' height='10' rx='4' fill='" + P.ink + "'/>" +
        "<path d='M21,14 h3 a4,4 0 0 1 0,8 h-3' fill='none' stroke='" + P.gold + "' stroke-width='2'/>" +
        "<rect x='7' y='24' width='19' height='3' rx='1.5' fill='" + P.gold + "'/>");
    }
    return wareBild("<rect x='5' y='12' width='22' height='14' rx='3' fill='" + P.goldTief + "'/>" +
      "<rect x='13' y='8' width='6' height='5' rx='2' fill='none' stroke='" + P.gold + "' stroke-width='2'/>" +
      "<rect x='5' y='17' width='22' height='3' fill='" + P.dunkel + "' opacity='.3'/>");
  }

  function zentrale() {
    var t = [];
    t.push("<rect x='0' y='0' width='320' height='150' fill='" + P.bg2 + "'/>");
    t.push("<rect x='10' y='26' width='300' height='112' fill='" + P.flaeche + "' stroke='" + P.rand + "' stroke-width='1.5'/>");

    /* Einfluss, Schrecken, Ruf */
    t.push("<g transform='translate(20,24)'>" + zeichen("einfluss") + "</g>");
    t.push("<g transform='translate(46,24)'>" + zeichen("schrecken") + "</g>");
    t.push("<g transform='translate(72,24)'>" + zeichen("ruf") + "</g>");

    /* Bikertreffen: Figuren zuerst, der Tisch verdeckt die Beine. */
    t.push(platziere("biker", "b1", 26, 87, 0.8));
    t.push(platziere("biker", "b2", 58, 87, 0.8));
    t.push(platziere("chef", "chef", 88, 87, 0.8));
    t.push("<rect x='16' y='118' width='104' height='20' rx='3' fill='" + P.goldTief + "' opacity='.55'/>");
    t.push("<rect x='24' y='120' width='58' height='14' rx='2' fill='" + P.flaecheHell + "'/>");
    t.push("<path d='M28,132 l9,-7 7,4 10,-8 9,6' stroke='" + P.pink + "' stroke-width='2' fill='none'/>");
    t.push("<rect x='86' y='108' width='4' height='10' rx='1' fill='" + P.goldTief + "' opacity='.85'/>");
    t.push("<rect x='93' y='110' width='4' height='8' rx='1' fill='" + P.gut + "' opacity='.7'/>");
    t.push("<circle cx='104' cy='116' r='4' fill='" + P.flaecheHell + "' stroke='" + P.muted + "' stroke-width='1'/>");

    /* Kleine Buehne */
    t.push("<rect x='126' y='132' width='64' height='6' rx='2' fill='" + P.pink + "' opacity='.6'/>");
    t.push(platziere("filmstar", "star2", 138, 94, 0.6));
    t.push(platziere("veranstalter", "gast2", 168, 100, 0.5));

    /* Presseecke */
    t.push(platziere("crew", "presse", 208, 100, 0.6));
    t.push("<rect x='204' y='120' width='64' height='18' rx='3' fill='" + P.flaecheHell + "' stroke='" + P.rand + "' stroke-width='1.5'/>");
    t.push("<rect x='240' y='104' width='4' height='16' fill='" + P.muted + "'/>");
    t.push("<rect x='234' y='96' width='16' height='10' rx='4' fill='" + P.muted + "'/>");
    t.push("<rect x='232' y='99' width='20' height='2' fill='" + P.ink + "' opacity='.45' transform='rotate(-6 242 100)'/>");

    /* Sicherheit */
    t.push("<rect x='284' y='40' width='22' height='20' rx='2' fill='" + P.flaecheHell + "' stroke='" + P.muted + "' stroke-width='1.5'/>");
    t.push("<circle cx='295' cy='50' r='4' fill='" + P.gut + "'/>");
    t.push(platziere("opi", "opi", 274, 100, 0.6));

    t.push("<rect x='0' y='138' width='320' height='12' fill='" + P.bg + "'/>");
    return rahmen(t.join(""));
  }

  global.RG = {
    figur: figur,
    portrait: portrait,
    strasse: strasse,
    bordell: bordell,
    zimmer: zimmer,
    laden: laden,
    schwarz: schwarz,
    studio: studio,
    zentrale: zentrale,
    zeichen: zeichen,
    produkt: produkt,
    sortimentBild: sortimentBild,
    regalBild: regalBild,
    schwarzWare: schwarzWare
  };
})(window);

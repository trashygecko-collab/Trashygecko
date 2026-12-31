/* ===========================================================================
   ZENTRALER GRAFIKSTIL

   Eine Wahl, alle Spiele. Der Stil gehört dem Spieler, nicht dem Raum:
   er liegt ausschließlich im localStorage dieses Browsers (Schlüssel
   "tg-stil") und wird von keinem Server, keiner Raumkonfiguration und
   keiner Admin-Einstellung überschrieben.

   Drei Werte, überall dieselben:
     klassisch · maedchen · buben

   Ein Spiel liest ihn so:
       <script src="/spiele/stil.js"></script>
       var stil = TGStil.hole();          // "klassisch" | "maedchen" | "buben"

   Hat ein Spiel eigene Namen für die Ansichten (z. B. "normal" oder
   "jungs"), bildet es sie einmal ab:
       var stil = TGStil.lokal({ klassisch: "normal", maedchen: "maedchen", buben: "buben" });

   Ein Spiel ohne Alternativen braucht nichts zu tun und bleibt klassisch.

   Die zentrale Auswahl steht auf der Connector-Seite und auf den
   Spielstartseiten. Dort füllt dieses Skript jede Stelle
       <div data-tg-stil></div>
   mit den drei Knöpfen (Connector) und jede Stelle
       <div data-tg-start-stil></div>
   mit einer Startseiten-Auswahl (Klassisch · Mädchen · Buben) und hält
   sie mit der gespeicherten Wahl synchron.
   =========================================================================== */
(function () {
  "use strict";

  var SCHLUESSEL = "tg-stil";
  var WERTE = ["klassisch", "maedchen", "buben"];
  var TEXTE = { klassisch: "Klassisch", maedchen: "Mädchen", buben: "Buben" };
  var zuletztAngewendet = null;

  function gueltig(wert) {
    return WERTE.indexOf(wert) >= 0 ? wert : "klassisch";
  }

  /* Die persönliche Wahl. Unbekanntes oder fehlender Speicher heißt klassisch. */
  function hole() {
    try { return gueltig(localStorage.getItem(SCHLUESSEL)); } catch (e) { return "klassisch"; }
  }

  /* Dieselbe Wahl im Vokabular eines Spiels. */
  function lokal(abbild) {
    var wert = hole();
    if (!abbild) return wert;
    return abbild[wert] || "klassisch";
  }

  function zeigeKnopfZustand(gruppe, wert) {
    var knoepfe = gruppe.querySelectorAll("button[data-stil]");
    for (var i = 0; i < knoepfe.length; i++) {
      var an = knoepfe[i].dataset.stil === wert;
      knoepfe[i].classList.toggle("aktiv", an);
      knoepfe[i].setAttribute("aria-pressed", an ? "true" : "false");
    }
  }

  function anwenden(wert) {
    zuletztAngewendet = wert;
    document.documentElement.dataset.stil = wert;
    /* Natives Erscheinungsbild mitführen: Auswahlfelder, Kontrollkästchen und
       Bildlaufleisten zeichnet der Browser sonst nach dem Betriebssystem.
       Im System-Dunkelmodus würden so schwarze Felder auf den hellen
       Mädchen- und Klassisch-Flächen entstehen. */
    document.documentElement.style.colorScheme = wert === "buben" ? "dark" : "light";
    var gruppen = document.querySelectorAll("[data-tg-stil],[data-tg-start-stil]");
    for (var i = 0; i < gruppen.length; i++) zeigeKnopfZustand(gruppen[i], wert);
  }

  /* Wahl setzen: speichern, anzeigen, alle offenen Seiten und Spiele rufen. */
  function setze(wert) {
    wert = gueltig(wert);
    try { localStorage.setItem(SCHLUESSEL, wert); } catch (e) { /* ohne Speicher gilt die Wahl für diese Seite */ }
    anwenden(wert);
    window.dispatchEvent(new CustomEvent("tg-stil", { detail: wert }));
    return wert;
  }

  /* Ein Spiel meldet sich hier an und wird bei einer neuen Wahl neu gezeichnet. */
  function beiWechsel(cb) {
    if (typeof cb !== "function") return;
    window.addEventListener("tg-stil", function (e) { cb(e.detail); });
    window.addEventListener("storage", function (e) {
      if (e.key !== SCHLUESSEL) return;
      var wert = hole();
      anwenden(wert);
      cb(wert);
    });
  }

  /* --- Mädchen am PC ---------------------------------------------------
     Am Handy ist die kräftige Rosafläche richtig: sie füllt wenig Raum und
     gibt der Seite ihren Ton. Auf großen Bildschirmen wird dieselbe Fläche
     sonst zur Leuchtwand. Deshalb liegt dort ein ruhiger Verlauf aus Rosé,
     Altrosa und Weiß unter einer sehr leisen Herzkulisse – gleiche
     Farbfamilie, deutlich weniger Leuchtkraft. Nur Anzeige: keine Regel,
     kein Spielstand, und unter 641 px ändert sich nichts. */
  /* Ein Verlauf für die ganze Fläche: html und body tragen denselben, damit
     auch der Bereich unter einem kurzen body (leere Fläche am PC) im Ton
     bleibt und keine Kante entsteht. */
  var HERZKULISSE =
        "background-image:url(data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27264%27%20height%3D%27264%27%20viewBox%3D%270%200%20264%20264%27%3E%3Cg%20fill%3D%27%23b0476d%27%3E%3Cg%20transform%3D%27translate%2846%2050%29%20rotate%28-16%29%20scale%281.05%29%27%20fill-opacity%3D%270.048%27%3E%3Cpath%20d%3D%27M12%2021C7%2017.2%202%2013.6%202%208.9%202%205.6%204.5%203.2%207.7%203.2c1.8%200%203.3.9%204.3%202.4%201-1.5%202.5-2.4%204.3-2.4C19.5%203.2%2022%205.6%2022%208.9c0%204.7-5%208.3-10%2012.1z%27%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%27translate%28178%2034%29%20rotate%2811%29%20scale%280.6%29%27%20fill-opacity%3D%270.038%27%3E%3Cpath%20d%3D%27M12%2021C7%2017.2%202%2013.6%202%208.9%202%205.6%204.5%203.2%207.7%203.2c1.8%200%203.3.9%204.3%202.4%201-1.5%202.5-2.4%204.3-2.4C19.5%203.2%2022%205.6%2022%208.9c0%204.7-5%208.3-10%2012.1z%27%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%27translate%28210%20152%29%20rotate%287%29%20scale%280.9%29%27%20fill-opacity%3D%270.034%27%3E%3Cpath%20d%3D%27M12%2021C7%2017.2%202%2013.6%202%208.9%202%205.6%204.5%203.2%207.7%203.2c1.8%200%203.3.9%204.3%202.4%201-1.5%202.5-2.4%204.3-2.4C19.5%203.2%2022%205.6%2022%208.9c0%204.7-5%208.3-10%2012.1z%27%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%27translate%2892%20190%29%20rotate%28-12%29%20scale%280.52%29%27%20fill-opacity%3D%270.042%27%3E%3Cpath%20d%3D%27M12%2021C7%2017.2%202%2013.6%202%208.9%202%205.6%204.5%203.2%207.7%203.2c1.8%200%203.3.9%204.3%202.4%201-1.5%202.5-2.4%204.3-2.4C19.5%203.2%2022%205.6%2022%208.9c0%204.7-5%208.3-10%2012.1z%27%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%27translate%2834%20236%29%20rotate%2813%29%20scale%280.72%29%27%20fill-opacity%3D%270.036%27%3E%3Cpath%20d%3D%27M12%2021C7%2017.2%202%2013.6%202%208.9%202%205.6%204.5%203.2%207.7%203.2c1.8%200%203.3.9%204.3%202.4%201-1.5%202.5-2.4%204.3-2.4C19.5%203.2%2022%205.6%2022%208.9c0%204.7-5%208.3-10%2012.1z%27%2F%3E%3C%2Fg%3E%3C%2Fg%3E%3C%2Fsvg%3E)," +
      "radial-gradient(1100px 760px at 50% -18%,rgba(255,255,255,.92),rgba(255,255,255,0) 62%)," +
      "radial-gradient(720px 540px at 92% 6%,rgba(255,205,227,.45),rgba(255,205,227,0) 72%)," +
      "radial-gradient(700px 600px at 4% 94%,rgba(200,124,158,.26),rgba(200,124,158,0) 74%)," +
      "linear-gradient(155deg,#fdf8fa 0%,#fae9f0 32%,#f4d7e2 66%,#eec9d7 100%);" +
    "background-repeat:repeat,no-repeat,no-repeat,no-repeat,no-repeat;" +
    "background-size:264px 264px,auto,auto,auto,cover;" +
    "background-position:0 0,0 0,0 0,0 0,0 0;" +
    "background-attachment:fixed;" +
    "background-color:#f6e4ec";

  var MAEDCHEN_PC =
    "@media (min-width: 641px) {" +
      'html[data-stil="maedchen"]{' + HERZKULISSE + "}" +
      'html[data-stil="maedchen"] body{' + HERZKULISSE + "}" +
      'html[data-stil="maedchen"] ::selection{background:#f6c3d7;color:#3a0f24}' +
      'html[data-stil="maedchen"] a:focus-visible,' +
      'html[data-stil="maedchen"] button:focus-visible,' +
      'html[data-stil="maedchen"] input:focus-visible,' +
      'html[data-stil="maedchen"] select:focus-visible,' +
      'html[data-stil="maedchen"] summary:focus-visible{outline:2px solid #a11e57;outline-offset:2px}' +
    "}";

  function schmuck() {
    if (document.getElementById("tg-maedchen-pc")) return;
    var st = document.createElement("style");
    st.id = "tg-maedchen-pc";
    st.textContent = MAEDCHEN_PC;
    document.head.appendChild(st);
  }

  /* --- Drei Designwelten fuer die Stilwahl -------------------------------
     Jeder Knopf zeigt immer seine eigene Welt, unabhaengig davon, welche
     gerade gewaehlt ist:
       Klassisch: dunkelgruenes Email mit Goldrahmen, goldener Schrift,
                  kleinem Gold-Diamanten und dezentem Glanz.
       Maedchen:  Rosa-Lila-Verlauf mit Perlmutt-Rand, kleinem Herz und
                  sanftem Lichtschein.
       Buben:     gebuerstetes dunkles Metall mit Stahlumrandung, roter
                  LED und roter Unterkante.
     Der gewaehlte Knopf bekommt zusaetzlich einen passenden Ring und ein
     kleines Haekchen. Die Regeln sind absichtlich sehr spezifisch und mit
     !important gesetzt, damit aeltere Seiten-Regeln die gemeinsame Wahl
     nicht umfaerben; sie gelten im Connector wie auf jeder Startseite. */
  function wahlCss() {
    var basis = "position:relative;display:inline-flex;align-items:center;justify-content:center;" +
      "gap:6px;min-height:42px;padding:7px 8px;border-radius:10px;margin:0;cursor:pointer;" +
      "font-family:inherit;font-weight:700;font-size:var(--tg-knopf-klein, 13.5px);line-height:1.15;" +
      "letter-spacing:.02em;text-align:center;white-space:normal;text-transform:none;" +
      "transform:none;appearance:none;-webkit-appearance:none;opacity:1;filter:none;" +
      "transition:transform .1s ease,filter .14s ease,box-shadow .14s ease;";
    /* Der Zusatz (z. B. :hover, ::before, [aria-pressed="true"]::after) kommt
       an JEDEN der beiden Selektoren, sonst wuerde er nur den letzten treffen
       und der erste (Connector) den Schmuck direkt auf den Knopf legen. */
    function s(wert, zusatz) {
      var z = zusatz || "";
      return 'html body .tg-stil button[data-stil="' + wert + '"]' + z +
        ', html body .tg-start-stil .tg-start-stil__knoepfe button[data-stil="' + wert + '"]' + z;
    }
    function akt(wert, zusatz) {
      var z = zusatz || "";
      return 'html body .tg-stil button[data-stil="' + wert + '"][aria-pressed="true"]' + z + ", " +
        'html body .tg-stil button[data-stil="' + wert + '"].aktiv' + z + ", " +
        'html body .tg-start-stil .tg-start-stil__knoepfe button[data-stil="' + wert + '"][aria-pressed="true"]' + z + ", " +
        'html body .tg-start-stil .tg-start-stil__knoepfe button[data-stil="' + wert + '"].aktiv' + z;
    }
    var alle = s("klassisch") + "," + s("maedchen") + "," + s("buben");
    var alleFokus = s("klassisch", ":focus-visible") + "," + s("maedchen", ":focus-visible") + "," + s("buben", ":focus-visible");
    var css = "";
    css += alle + "{" + basis + "}";
    css += alleFokus + "{outline:2px solid currentColor!important;outline-offset:2px!important}";
    css += s("klassisch", "::before") + "{content:\"\u25c6\";font-size:.68em;line-height:1;color:#f0d9a2;text-shadow:0 1px 0 #000000a6;flex:0 0 auto}" +
      s("maedchen", "::before") + "{content:\"\u2665\";font-size:.82em;line-height:1;color:#9a56b8;text-shadow:0 1px 0 #ffffffcc;flex:0 0 auto}" +
      s("buben", "::before") + "{content:\"\";width:7px;height:7px;border-radius:50%;flex:0 0 auto;background:#ff4a52;" +
      "box-shadow:0 0 5px #ff4a5266,inset 0 1px 0 #ffd0d2}";
    /* Klassisch: dunkelgruenes Email, Goldrahmen, goldene Schrift. */
    css += s("klassisch") + "{border:1px solid #d6b56a!important;color:#f3dca4!important;text-shadow:0 1px 0 #000000b3;" +
      "background:radial-gradient(120% 84% at 50% -14%,#ffffff22 0%,#ffffff00 54%)," +
      "linear-gradient(180deg,#23594a 0%,#164234 46%,#0d2e24 100%)!important;" +
      "box-shadow:inset 0 1px 0 #f7e7bd66,inset 0 0 0 1px #e8cd8e24,inset 0 -3px 6px #04140f99," +
      "0 2px 3px #00000080,0 4px 10px -3px #0000008c!important}";
    css += s("klassisch", ":hover") + "{border-color:#f0d9a2!important;color:#fff3cf!important;" +
      "background:radial-gradient(120% 84% at 50% -14%,#ffffff30 0%,#ffffff00 54%)," +
      "linear-gradient(180deg,#2c6a58 0%,#1b5141 46%,#10372b 100%)!important;" +
      "box-shadow:inset 0 1px 0 #fff3cf80,inset 0 0 0 1px #e8cd8e33,inset 0 -3px 6px #04140f99," +
      "0 2px 4px #00000080,0 6px 12px -3px #000000a6!important}";
    css += s("klassisch", ":active") + "{transform:translateY(1px)!important;filter:brightness(.92)!important;" +
      "box-shadow:inset 0 3px 7px #04140fb3,inset 0 -1px 0 #e8cd8e26!important}";
    css += akt("klassisch") + "{border-color:#fff3cf!important;color:#fff6dd!important;" +
      "background:radial-gradient(120% 84% at 50% -14%,#ffffff3d 0%,#ffffff00 54%)," +
      "linear-gradient(180deg,#357563 0%,#225c4a 46%,#143f31 100%)!important;" +
      "box-shadow:inset 0 1px 0 #fff3cf8c,inset 0 0 0 1px #f0d9a24d,inset 0 -3px 6px #04140f99," +
      "0 0 0 2px #e8cd8e,0 0 0 4px #082018,0 5px 12px -2px #000000a6!important}";
    /* Maedchen: Rosa-Lila-Verlauf, Perlmuttoptik, feine Verzierungen. */
    css += s("maedchen") + "{border:1px solid #fdf3fb!important;color:#3a1648!important;text-shadow:0 1px 0 #ffffffcc;" +
      "background:radial-gradient(120% 90% at 50% -12%,#ffffffb3 0%,#ffffff00 54%)," +
      "linear-gradient(135deg,#f9e3f6 0%,#efc6ee 34%,#d3a4e4 68%,#ae7fd0 100%)!important;" +
      "box-shadow:inset 0 1px 0 #ffffff,inset 0 0 0 1px #ffffff80,inset 0 -3px 6px #7c4a9559," +
      "0 1px 2px #5e2a6b33,0 4px 10px -3px #7c4a954d!important}";
    css += s("maedchen", ":hover") + "{border-color:#ffffff!important;color:#31123f!important;" +
      "background:radial-gradient(120% 90% at 50% -12%,#ffffffd9 0%,#ffffff00 54%)," +
      "linear-gradient(135deg,#fcebf9 0%,#f3d0f2 34%,#dab0ea 68%,#b98ad9 100%)!important;" +
      "box-shadow:inset 0 1px 0 #ffffff,inset 0 0 0 1px #ffffff99,inset 0 -3px 6px #7c4a9566," +
      "0 2px 3px #5e2a6b33,0 6px 12px -3px #7c4a9559!important}";
    css += s("maedchen", ":active") + "{transform:translateY(1px)!important;filter:brightness(.97)!important;" +
      "box-shadow:inset 0 3px 7px #6a3a8580,inset 0 -1px 0 #ffffff99!important}";
    css += akt("maedchen") + "{border-color:#8a4fb0!important;color:#2f103c!important;" +
      "background:radial-gradient(120% 90% at 50% -12%,#ffffffd9 0%,#ffffff00 54%)," +
      "linear-gradient(135deg,#fbe9f8 0%,#f1c9f0 32%,#d6a7e8 66%,#ab76d3 100%)!important;" +
      "box-shadow:inset 0 1px 0 #ffffff,inset 0 0 0 1px #ffffff99,inset 0 -3px 6px #7c4a9566," +
      "0 0 0 2px #8a4fb0,0 0 0 4px #fdf6fd,0 5px 12px -2px #7c4a9566!important}";
    /* Buben: gebuerstetes dunkles Metall, Stahlumrandung, rote Akzente. */
    css += s("buben") + "{border:1px solid #808a96!important;color:#f0f2f4!important;text-shadow:0 1px 0 #000000cc;" +
      "background:radial-gradient(120% 70% at 50% -20%,#ffffff1f 0%,#ffffff00 56%)," +
      "repeating-linear-gradient(90deg,#ffffff0a 0 1px,#0000 1px 3px)," +
      "linear-gradient(180deg,#50575f 0%,#333941 26%,#20242a 58%,#2a2f36 82%,#171a1e 100%)!important;" +
      "box-shadow:inset 0 1px 0 #ffffff4d,inset 0 -1px 0 #000000cc,inset 0 -3px 0 #b3242c," +
      "0 2px 5px #000000a6,0 0 0 1px #00000066!important}";
    css += s("buben", ":hover") + "{border-color:#c9343c!important;color:#ffffff!important;" +
      "background:radial-gradient(120% 70% at 50% -20%,#ffffff33 0%,#ffffff00 56%)," +
      "repeating-linear-gradient(90deg,#ffffff12 0 1px,#0000 1px 3px)," +
      "linear-gradient(180deg,#616973 0%,#414852 26%,#2a2f36 58%,#343a42 82%,#1d2025 100%)!important;" +
      "box-shadow:inset 0 1px 0 #ffffff61,inset 0 -1px 0 #000000cc,inset 0 -3px 0 #e5484f," +
      "0 3px 7px #000000b3,0 0 0 1px #e5484f4d!important}";
    css += s("buben", ":active") + "{transform:translateY(1px)!important;filter:brightness(.94)!important;" +
      "box-shadow:inset 0 2px 8px #000000cc,inset 0 -2px 0 #8f1a20!important}";
    css += akt("buben") + "{border-color:#ff6a70!important;color:#ffffff!important;" +
      "background:radial-gradient(120% 70% at 50% -20%,#ffffff3d 0%,#ffffff00 56%)," +
      "repeating-linear-gradient(90deg,#ffffff14 0 1px,#0000 1px 3px)," +
      "linear-gradient(180deg,#646c77 0%,#434a54 26%,#2b3038 58%,#363c45 82%,#1e2227 100%)!important;" +
      "box-shadow:inset 0 1px 0 #ffffff70,inset 0 -1px 0 #000000cc,inset 0 -3px 0 #ff3b44," +
      "0 0 0 2px #e5484f,0 0 0 4px #0c0e11,0 5px 12px -2px #000000b3!important}";
    /* Haekchen nur am gewaehlten Knopf, in der Farbe seiner Welt. */
    css += akt("klassisch", "::after") + "," + akt("maedchen", "::after") + "," + akt("buben", "::after") + "{" +
      "position:absolute;top:-7px;right:-5px;width:17px;height:17px;border-radius:50%;" +
      "display:flex;align-items:center;justify-content:center;content:\"\u2713\";" +
      "font-size:10px;font-weight:700;line-height:1;letter-spacing:0;text-shadow:none;pointer-events:none}";
    css += akt("klassisch", "::after") + "{background:#e8cd8e;color:#0b241d;border:1px solid #fff3cf;box-shadow:0 1px 3px #00000080}" +
      akt("maedchen", "::after") + "{background:#7c3a93;color:#ffffff;border:1px solid #ffffff;box-shadow:0 1px 3px #5e2a6b66}" +
      akt("buben", "::after") + "{background:#e5484f;color:#ffffff;border:1px solid #ffd0d2;box-shadow:0 1px 3px #000000a6}";
    /* Enge Bildschirme: drei Spalten bleiben, Schrift und Polster schrumpfen. */
    css += "@media (max-width:560px){" +
      "html body .tg-start-stil .tg-start-stil__knoepfe{gap:6px!important}" +
      "html body .tg-start-stil .tg-start-stil__knoepfe button[data-stil]{" +
      "font-size:13px!important;padding:6px 4px!important;min-height:46px!important;gap:5px!important}" +
      "html body .tg-stil button[data-stil]{" +
      "font-size:13px!important;padding:7px 5px!important;min-height:42px!important;gap:5px!important}" +
      "}" +
      "@media (max-width:350px){" +
      "html body .tg-start-stil .tg-start-stil__knoepfe button[data-stil],html body .tg-stil button[data-stil]{" +
      "font-size:12px!important;letter-spacing:0!important;gap:4px!important}" +
      "}";
    return css;
  }

  function style() {
    if (document.getElementById("tg-stil-css")) return;
    var css = document.createElement("style");
    css.id = "tg-stil-css";
    css.textContent =
      ".tg-stil{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;align-items:stretch;" +
      "width:100%;margin:0;padding:0;font-size:var(--tg-knopf-klein, 13.5px);color:inherit;box-sizing:border-box}" +
      ".tg-stil .tg-titel{grid-column:1/-1;display:block;opacity:.78;letter-spacing:.12em;" +
      "text-transform:uppercase;text-align:center;font-size:var(--tg-marke, 12px);font-weight:700;margin:0 0 1px}" +
      wahlCss();
    document.head.appendChild(css);
  }

  /* Baut die Startseiten-Auswahl in jede vorbereitete Stelle. Sie nutzt
     dieselbe gespeicherte Wahl wie der Connector und setzt sie über TGStil.
     Damit gilt die Wahl auch in Online-Partien für jeden Teilnehmer. */
  function startStyle() {
    if (document.getElementById("tg-start-stil-css")) return;
    var css = document.createElement("style");
    css.id = "tg-start-stil-css";
    css.textContent =
      ".tg-start-stil{display:flex;flex-direction:column;gap:7px;box-sizing:border-box;" +
      "width:100%;max-width:100%;margin:0 0 12px;padding:10px 12px;border:1px solid rgba(127,127,127,.42);" +
      "border-radius:14px;background:linear-gradient(180deg,rgba(127,127,127,.11),rgba(127,127,127,.04));" +
      "box-shadow:inset 0 1px 0 rgba(255,255,255,.06);" +
      "color:inherit;text-align:left;font-family:inherit;font-size:var(--tg-knopf-klein, 13.5px);line-height:1.2;flex:none}" +
      ".tg-start-stil[data-tg-start-schmal]{max-width:420px;margin-left:auto;margin-right:auto}" +
      ".tg-start-stil__titel{display:block;font-size:var(--tg-marke, 12px);font-weight:700;letter-spacing:.12em;" +
      "text-transform:uppercase;opacity:.82;margin:0;text-align:center}" +
      "html body .tg-start-stil .tg-start-stil__titel{font-size:var(--tg-marke, 12px)!important;letter-spacing:.12em!important}" +
      ".tg-start-stil__knoepfe{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;width:100%;align-items:stretch}" +
      wahlCss() +
      "@media (max-width:420px){.tg-start-stil{padding:9px 10px;gap:6px}" +
      "html body .tg-start-stil .tg-start-stil__titel{font-size:var(--tg-marke, 11px)!important}}";
    document.head.appendChild(css);
  }

  function startSteuerung(ziel) {
    if (!ziel || ziel.dataset.tgStartBereit === "1") return ziel;
    startStyle();
    ziel.classList.add("tg-start-stil");
    ziel.setAttribute("role", "group");
    ziel.setAttribute("aria-label", "Grafikstil");

    var vorhandeneReihe = ziel.querySelector(".tg-start-stil__knoepfe");
    if (vorhandeneReihe) {
      var vorhandeneKnoepfe = vorhandeneReihe.querySelectorAll("button[data-stil]");
      for (var v = 0; v < vorhandeneKnoepfe.length; v++) {
        (function (knopf) {
          knopf.addEventListener("click", function () { setze(knopf.dataset.stil); });
        })(vorhandeneKnoepfe[v]);
      }
      ziel.dataset.tgStartBereit = "1";
      zeigeKnopfZustand(ziel, hole());
      return ziel;
    }

    ziel.innerHTML = "";

    var titel = document.createElement("span");
    titel.className = "tg-start-stil__titel";
    titel.textContent = "Grafikstil wählen";
    ziel.appendChild(titel);

    var reihe = document.createElement("div");
    reihe.className = "tg-start-stil__knoepfe";
    WERTE.forEach(function (wert) {
      var knopf = document.createElement("button");
      knopf.type = "button";
      knopf.dataset.stil = wert;
      knopf.textContent = TEXTE[wert];
      knopf.addEventListener("click", function () { setze(wert); });
      reihe.appendChild(knopf);
    });
    ziel.appendChild(reihe);
    ziel.dataset.tgStartBereit = "1";
    zeigeKnopfZustand(ziel, hole());
    return ziel;
  }

  /* Baut die drei Knöpfe in jede vorbereitete Stelle. */
  function steuerung(ziel) {
    if (!ziel) return null;
    style();
    ziel.classList.add("tg-stil");
    ziel.setAttribute("role", "group");
    ziel.setAttribute("aria-label", "Grafikstil");
    ziel.innerHTML = "";

    var titel = document.createElement("span");
    titel.className = "tg-titel";
    titel.textContent = "Grafikstil";
    ziel.appendChild(titel);

    WERTE.forEach(function (wert) {
      var knopf = document.createElement("button");
      knopf.type = "button";
      knopf.dataset.stil = wert;
      knopf.textContent = TEXTE[wert];
      knopf.title = "Gilt für alle Spiele – nur für dich";
      knopf.addEventListener("click", function () { setze(wert); });
      ziel.appendChild(knopf);
    });

    zeigeKnopfZustand(ziel, hole());
    return ziel;
  }

  function montiere() {
    var stellen = document.querySelectorAll("[data-tg-stil]");
    for (var i = 0; i < stellen.length; i++) steuerung(stellen[i]);
    var startStellen = document.querySelectorAll("[data-tg-start-stil]");
    for (var j = 0; j < startStellen.length; j++) startSteuerung(startStellen[j]);
  }

  /* Die Regeln der Startseiten-Auswahl stehen sofort bereit, damit eine
     bereits im HTML stehende Auswahl schon beim ersten Zeichnen gleich aussieht. */
  startStyle();

  window.TGStil = {
    schluessel: SCHLUESSEL,
    werte: WERTE.slice(),
    hole: hole,
    lokal: lokal,
    setze: setze,
    beiWechsel: beiWechsel,
    steuerung: steuerung,
    startSteuerung: startSteuerung
  };

  /* Einmal vor dem Spielaufbau anwenden. Nach DOMContentLoaded nur dann
     erneut, wenn das Spiel die Ansicht nicht selbst gesetzt hat: Eine eigene
     Stilwahl beim Initialisieren hat Vorrang und darf nicht von der
     gespeicherten Vorgabe überschrieben werden. Die Knöpfe holen ihren
     Zustand in montiere(). */
  anwenden(hole());
  function nachAufbau() {
    montiere();
    schmuck();
    var jetzt = document.documentElement.dataset.stil;
    if (!jetzt || jetzt === zuletztAngewendet) {
      anwenden(hole());
    } else {
      document.documentElement.style.colorScheme = jetzt === "buben" ? "dark" : "light";
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", nachAufbau);
  } else {
    nachAufbau();
  }
  window.addEventListener("storage", function (e) {
    if (e.key === SCHLUESSEL) anwenden(hole());
  });
})();

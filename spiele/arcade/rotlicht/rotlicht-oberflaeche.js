/* ===========================================================================
   ROTLICHT – Oberfläche

   Zeichnet den Spielstand, nimmt Berührung und Maus, baut die Kulisse und
   speichert im Browser. Alle Wirtschaftsregeln stehen in rotlicht-kern.js.
   =========================================================================== */
(function () {
  "use strict";

  var RL = window.RLKern;
  if (!RL) return;

  /* Klänge über die gemeinsame Soundsteuerung (sound.js). Ohne TGSound,
     bei Stummschaltung oder vor der ersten Bedienung bleibt das Spiel still. */
  var Klang=(function(){
    var letzte={};
    var geste=false;
    try{["pointerdown","keydown","touchstart"].forEach(function(t){addEventListener(t,function(){geste=true;},{once:true,capture:true,passive:true});});}catch(e){}
    function bereit(){
      try{return geste&&typeof TGSound!=="undefined"&&TGSound&&typeof TGSound.spielen==="function"&&(typeof TGSound.an!=="function"||TGSound.an());}catch(e){return false;}
    }
    function spiele(name,abstand){
      if(!bereit())return false;
      var jetzt=performance.now(),m=abstand==null?55:abstand;
      if(letzte[name]!=null&&jetzt-letzte[name]<m)return false;
      letzte[name]=jetzt;
      try{return TGSound.spielen("arcade-"+name)!==false;}catch(e){return false;}
    }
    return {spiele:spiele};
  })();

  var SCHLUESSEL = "tg-rotlicht-1";
  /* Sechs Bereiche. Ausbau ist ein Unterbereich des Hauses, das Archiv
     liegt als Schublade darüber. Die alten Reiternamen bleiben als Alias. */
  var BEREICHE = {
    welt: { name: "Welt", unter: [] },
    haus: { name: "Haus", unter: [["haus", "Haus"]] },
    sexshop: { name: "Sexshop", unter: [["sortiment", "Sortiment"], ["theke", "Kasse"], ["lager", "Grundware & Sets"]] },
    rosa: { name: "ROSA Pictures", unter: [["dreh", "Dreh"], ["requisiten", "Requisiten"], ["archiv", "Archiv"], ["studio", "Studio"]] },
    schwarz: { name: "Schwarzmarkt", unter: [["ware", "Ware"], ["sicherheit", "Sicherheit"]] },
    szene: { name: "Szene", unter: [["lage", "Lage"], ["aktionen", "Aktionen"]] },
    personal: { name: "Personal", unter: [["personal", "Personal"]] }
  };
  var ARCHIV_TABS = [["chronik", "Chronik"], ["entscheidungen", "Entscheidungen"], ["erfolge", "Erfolge"], ["zahlen", "Zahlen"]];
  var TAB_ZU_BEREICH = { welt: "welt", laden: "sexshop", film: "rosa", ausbau: "haus", erfolge: "archiv", chronik: "archiv",
    zimmer: "haus", betrieb: "haus", beziehungen: "haus", auftraege: "haus", leute: "personal", stammcrew: "personal" };
  var TAB_ZU_ZIEL = { ausbau: "haus-ausbau", zimmer: "haus-grundriss", betrieb: "haus-grundriss",
    auftraege: "haus-auftraege", beziehungen: "haus-nebeninfos", leute: "personal-team", stammcrew: "personal-stammcrew" };
  var untertab = { welt: "", haus: "haus", sexshop: "sortiment", rosa: "dreh", schwarz: "ware", szene: "lage", personal: "personal" };
  var FEST = 1; /* Bernd ist immer da. Ob er will oder nicht. */
  /* Schublade für die Aktionen eines Schauplatzes. Sie ist nur offen, wenn
     der Spieler eine Aktion gewählt hat; der Schauplatz bleibt darüber sichtbar. */
  var sheetOffen = false, sheetBereich = "", sheetUnter = "", sheetTitel = "";

  /* Vor der Übernahme ist der Sexshop ein Einkauf, kein Geschäft. */
  function unterBereiche(name) {
    if (name === "welt") return [];
    if (name === "sexshop" && s && !RL.sexshopBesitz(s)) return [["theke", "Einkauf"]];
    return BEREICHE[name] ? BEREICHE[name].unter : [];
  }

  /* Kulisse je Stufe: Schild, Hausbreite/-höhe, Etagen, Leute auf der Straße */
  var SZENEN = [
    { schild: "24/7", b: "26%", h: "34%", etagen: 1, leute: 1 },
    { schild: "ZIMMER", b: "29%", h: "37%", etagen: 1, leute: 2 },
    { schild: "STUDIO", b: "33%", h: "41%", etagen: 2, leute: 3 },
    { schild: "HAUS ROSA", b: "37%", h: "45%", etagen: 3, leute: 4 },
    { schild: "ETABLISSEMENT", b: "41%", h: "49%", etagen: 4, leute: 5 },
    { schild: "ROTLICHT", b: "45%", h: "53%", etagen: 5, leute: 6 },
    { schild: "MAISON ROUGE", b: "49%", h: "57%", etagen: 6, leute: 7 },
    { schild: "STUNDENHOTEL", b: "52%", h: "61%", etagen: 7, leute: 8 },
    { schild: "GRAND HOTEL", b: "55%", h: "65%", etagen: 8, leute: 9 },
    { schild: "IMPERIUM", b: "58%", h: "68%", etagen: 9, leute: 10 }
  ];

  var s = null;
  var gestartet = false;
  var pausiert = false;
  var stilVonAussen = false;
  var tab = "welt";
  var archivOffen = false;
  var archivTab = "chronik";
  var uiOffen = {};
  var uiScroll = {};
  var personalMarktSort = "standard";
  var teamFilter = "alle";
  var teamSort = "standard";
  var teamKategorie = "alle";
  var marktKategorie = "alle";
  var marktLimit = 9;
  var raumPicker = "";
  var raeumeAlle = false;
  var hausRaumDialog = "";
  var hausRaumFokus = null;
  var ladenKategorie = "alle";
  var ladenAnsicht = "alle";       /* alle | lager | fehlt | angebot */
  var ladenLimit = 12;
  var letzterLeitfaden = "";
  var e = {};
  var letzteAnsicht = { tab: "", stand: "" };
  var letzterSpruch = "";
  var letzterSpruchZeit = 0;

  /* --------------------------------------------------------------- Start */
  function start() {
    e = {
      leitfaden: document.getElementById("leitfaden"),
      geld: document.getElementById("geld"),
      proStunde: document.getElementById("proStunde"),
      szene: document.getElementById("szene"),
      haus: document.getElementById("haus"),
      schild: document.getElementById("schild"),
      fassade: document.getElementById("fassade"),
      volk: document.getElementById("volk"),
      skyline: document.getElementById("skyline"),
      sterne: document.getElementById("sterne"),
      kopfGebaeude: document.getElementById("kopfGebaeude"),
      aktionHand: document.getElementById("aktionHand"),
      aktionExtra: document.getElementById("aktionExtra"),
      betragHand: document.getElementById("betragHand"),
      betragExtra: document.getElementById("betragExtra"),
      statusHand: document.getElementById("statusHand"),
      statusHandText: document.getElementById("statusHandText"),
      statusExtra: document.getElementById("statusExtra"),
      statusExtraText: document.getElementById("statusExtraText"),
      balkenHand: document.getElementById("balkenHand"),
      balkenExtra: document.getElementById("balkenExtra"),
      kondome: document.getElementById("kondome"),
      reiter: document.getElementById("reiter"),
      inhalt: document.getElementById("inhalt"),
      flieger: document.getElementById("flieger"),
      toasts: document.getElementById("toasts"),
      schleier: document.getElementById("berichtSchleier"),
      berichtZeit: document.getElementById("berichtZeit"),
      berichtSumme: document.getElementById("berichtSumme"),
      berichtHinweis: document.getElementById("berichtHinweis"),
      berichtKnopf: document.getElementById("berichtKnopf"),
      hausRaumSchleier: document.getElementById("hausRaumSchleier"),
      hausRaumBox: document.getElementById("hausRaumDialog"),
      hausRaumInhalt: document.getElementById("hausRaumInhalt"),
      neuAnfangen: document.getElementById("neuAnfangen"),
      startSchleier: document.getElementById("startSchleier"),
      startStufe: document.getElementById("startStufe"),
      startText: document.getElementById("startText"),
      startGeld: document.getElementById("startGeld"),
      startPersonal: document.getElementById("startPersonal"),
      startLos: document.getElementById("startLos"),
      startNeu: document.getElementById("startNeu"),
      startStil: document.getElementById("startStil"),
      berndSpruch: document.getElementById("berndSpruch"),
      berndLaune: document.getElementById("berndLaune"),
      berndLauneBalken: document.getElementById("berndLauneBalken"),
      kopfRuf: document.getElementById("kopfRuf"),
      buehneBlock: document.getElementById("buehneBlock"),
      ladenBuehneBlock: document.getElementById("ladenBuehneBlock"),
      weltBlock: document.getElementById("weltBlock"),
      ortSheet: document.getElementById("ortSheet"),
      ortSheetTitel: document.getElementById("ortSheetTitel"),
      ortSheetInhalt: document.getElementById("ortSheetInhalt") || document.getElementById("inhalt"),
      ortZurueck: document.getElementById("ortZurueck"),
      ortSchleier: document.getElementById("ortSchleier"),
      orteKnopf: document.getElementById("orteKnopf"),
      tagebuchKnopf: document.getElementById("tagebuchKnopf"),
      orteMenue: document.getElementById("orteMenue"),
      orteSchleier: document.getElementById("orteSchleier"),
      orteListe: document.getElementById("orteListe"),
      untertabs: document.getElementById("untertabs"),
      archiv: document.getElementById("archiv"),
      archivInhalt: document.getElementById("archivInhalt"),
      archivTabs: document.getElementById("archivTabs"),
      archivSchleier: document.getElementById("archivSchleier"),
      archivKnopf: document.getElementById("archivKnopf"),
      archivZu: document.getElementById("archivZu")
    };

    s = lade();
    if (window.TGStil) TGStil.beiWechsel(function (w) { stilGemalt(w); });

    baueSterne();
    baueSzene();
    binde();
    if (e.weltBlock && window.RLWelt) window.RLWelt.montieren(e.weltBlock, weltBruecke());
    bindeOrte();
    regaleAktualisieren();
    berndAktualisieren(Date.now());
    zeigeBereich("welt");
    zeichneKopf();
    zeichneAktionen();
    stilGemalt(window.TGStil ? TGStil.hole() : "klassisch");
    startAnzeigen();

    setInterval(takt, 250);
    setInterval(speichern, 5000);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) speichern();
      else { takt(); if (gestartet) pruefeBericht(); }
    });
    window.addEventListener("pagehide", speichern);
    /* Android friert Seiten ein oder beendet sie ohne beforeunload. Der
       regelmäßige Takt und visibilitychange sind die Hauptsicherung; diese
       beiden Ereignisse sind nur ein zusätzlicher letzter Anlauf. */
    document.addEventListener("freeze", speichern);
    window.addEventListener("beforeunload", speichern);
    /* Aus dem Back-Forward-Cache zurück: Der Takt lief währenddessen nicht.
       Einmal abrechnen und den geladenen Stand weiterführen. */
    window.addEventListener("pageshow", function () { takt(); });
  }

  /* ------------------------------------------------------------- Speichern */
  function lade() {
    var roh = null;
    try { roh = localStorage.getItem(SCHLUESSEL); } catch (fehler) { roh = null; }
    var st = RL.laden(roh);
    /* Pause gibt es nicht mehr; alte Spielstände laufen normal weiter. */
    st.pausiert = false;
    st.letzte = Date.now();
    RL.abrechnen(st, Date.now());
    return st;
  }

  function speichern() {
    if (!s) return;
    try { localStorage.setItem(SCHLUESSEL, RL.speicherText(s)); } catch (fehler) { /* privater Modus */ }
  }

  /* --------------------------------------------------------------- Takt */
  function takt() {
    var jetzt = Date.now();
    if (!gestartet || pausiert) return;
    RL.abrechnen(s, jetzt);

    /* Aufträge laufen in derselben Schleife wie die Wirtschaft. Ein Verfall
       wird nur gemeldet; es gibt keine Abzüge und keinen verlorenen Einsatz. */
    var auftragLage = RL.auftraegePruefen(s, jetzt);
    if (auftragLage.erledigt.length || auftragLage.verfallen.length) {
      for (var ai = 0; ai < auftragLage.erledigt.length; ai++) {
        toast("Auftrag erledigt: „" + auftragLage.erledigt[ai].titel + "“ · " +
          auftragLage.erledigt[ai].belohnungText, "gold");
      }
      for (ai = 0; ai < auftragLage.verfallen.length; ai++) {
        toast("Auftrag verfallen: „" + auftragLage.verfallen[ai].titel +
          "“. Keine Strafe, keine Nachzahlung – nur ein leerer Stuhl.", "");
      }
      speichern();
      neuZeichnen();
    }

    var studioFertig = RL.studioPruefen(s, jetzt);
    if (studioFertig.length) {
      for (var sfi = 0; sfi < studioFertig.length; sfi++) {
        toast(studioFertig[sfi].name + " abgeschlossen: " + (studioFertig[sfi].castName || "Mitarbeiterin") +
          " · +" + RL.formatGeld(studioFertig[sfi].ertrag), "gold");
      }
      speichern();
      zeichneAktionen(jetzt);
      neuZeichnen();
    }

    var neueErfolge = RL.erfolgePruefen(s, jetzt);
    if (neueErfolge.length) {
      for (var i = 0; i < neueErfolge.length; i++) {
        toast("Erfolg – die Kasse jubelt: " + neueErfolge[i].name + " · +" + Math.round(neueErfolge[i].bonus * 100) + " % Einnahmen", "gold");
      }
      neuZeichnen();
    }

    var ereignis = RL.ereignis(s, jetzt);
    if (ereignis) {
      /* Pop-ups nur für Chefsachen und die seltenen Ausreißer. Alles andere
         landet in der Chronik – der Zähler am Reiter sagt, dass etwas da ist. */
      if (ereignis.entscheidung) toast("Chefsache: " + ereignis.text + " – entscheide im Tagebuch.", "gold");
      else if (ereignis.selten) toast(ereignis.text, "gold");
      else if (ereignis.art === "schwarz") toast(ereignis.text, "");
      else if (ereignis.art === "szene") toast(ereignis.text, "");
      if (archivOffen || tab === "sexshop") neuZeichnen();
    }
    RL.meldung(s, jetzt);

    zeichneKopf();
    zeichneAktionen(jetzt);
    zeichneKaufbarkeit();
    filmTakt(jetzt);
    regaleAktualisieren();
    ladenTakt(jetzt);
    berndAktualisieren(jetzt);
    pruefeBericht();
  }

  function zeichneKopf() {
    e.geld.textContent = RL.formatGeld(s.geld);
    e.proStunde.textContent = RL.formatGeld(RL.werte(s).proStunde) + "/h";
    if (e.kopfRuf)     e.kopfRuf.textContent = RL.firmenRuf(s);
    zeichneChef();
    aktualisiereReiter();
    aktualisiereLeitfaden();
    aktualisiereReiterPunkte();
    if (window.RLWelt && window.RLWelt.aktualisieren) window.RLWelt.aktualisieren();
  }

  /* Im Kopf steht das Gebäude, nicht ein künstlicher Fortschrittswert. Der
     Unternehmensstatus ergibt sich aus dem, was tatsächlich aufgebaut ist. */
  function zeichneChef() {
    var info = RL.chefInfo(s);
    if (e.kopfGebaeude) e.kopfGebaeude.textContent = RL.gebaeudeAktuell(s).kurz;
    if (!e.inhalt) return;
    var karte = e.inhalt.querySelector("[data-karriere]");
    if (!karte) return;
    var name = karte.querySelector("[data-chef-name]");
    var balken = karte.querySelector("[data-chef-balken]");
    var faehig = karte.querySelector("[data-chef-faehig]");
    var fehlt = karte.querySelector("[data-chef-fehlt]");
    if (name) name.textContent = info.name;
    if (faehig) faehig.textContent = info.faehig + ": " + info.effekt;
    if (info.naechste) {
      if (balken) balken.style.transform = "scaleX(" + info.naechste.anteil.toFixed(3) + ")";
      if (fehlt) fehlt.textContent = info.naechste.frei
        ? "Nächster Status: " + info.naechste.name + " – erreicht, sobald der Betrieb es hergibt."
        : "Nächster Status: " + info.naechste.name + " · es fehlt: " + info.naechste.fehlt.join(" · ") + ".";
    } else {
      if (balken) balken.style.transform = "scaleX(1)";
      if (fehlt) fehlt.textContent = "König der Nacht. Mehr Status gibt es nicht, nur mehr Nacht.";
    }
  }

  /* Kleiner Zähler am Chronik-Reiter: ungelesene Meldungen, bei einer offenen
     Chefsache ein Ausrufezeichen. Kostet nur ein Attribut, kein Neuzeichnen. */
  function aktualisiereReiter() {
    if (!s) return;
    var text = "";
    if (s.entscheidung) text = "!";
    else {
      var n = Math.max(0, Math.round(zahl(s.chronikNeu, 0)));
      text = n > 9 ? "9+" : (n > 0 ? String(n) : "");
    }
    var ziele = [e.archivKnopf, e.tagebuchKnopf];
    for (var z = 0; z < ziele.length; z++) {
      var knopf = ziele[z];
      if (!knopf) continue;
      var span = knopf.querySelector(".zahl-reiter");
      if (!text) {
        if (span && span.parentNode) span.parentNode.removeChild(span);
        continue;
      }
      if (!span) {
        span = document.createElement("span");
        span.className = "zahl-reiter";
        knopf.appendChild(span);
      }
      span.classList.toggle("wichtig", text === "!");
      if (span.textContent !== text) span.textContent = text;
    }
  }

  function zeichneAktionen(jetzt) {
    if (!jetzt) jetzt = Date.now();
    var w = RL.werte(s);
    zeichneAktion({
      art: "hand", knoten: e.aktionHand, status: e.statusHand, text: e.statusHandText,
      balken: e.balkenHand, betrag: e.betragHand, jetzt: jetzt, cd: w.cooldownHand * 1000
    });
    zeichneAktion({
      art: "extra", knoten: e.aktionExtra, status: e.statusExtra, text: e.statusExtraText,
      balken: e.balkenExtra, betrag: e.betragExtra, jetzt: jetzt, cd: w.cooldownExtra * 1000
    });
    e.kondome.textContent = RL.formatZahl(s.kondome);
    e.aktionExtra.classList.toggle("verbraucht", s.kondome < 1);
  }

  function zeichneAktion(a) {
    var rest = Math.max(0, (s.bereit[a.art] || 0) - a.jetzt);
    var bereit = rest <= 0;
    var anteil = bereit ? 0 : Math.min(1, rest / Math.max(1, a.cd));
    a.balken.style.transform = "scaleX(" + anteil.toFixed(3) + ")";
    a.knoten.classList.toggle("bereit", bereit);
    a.status.classList.toggle("frei", bereit);
    a.status.classList.toggle("wartet", !bereit);
    a.betrag.textContent = RL.formatGeld(RL.aktionsBetrag(s, a.art));
    if (bereit) {
      if (a.art === "extra" && s.kondome < 1) a.text.textContent = "Kondom fehlt – erst nachkaufen";
      else a.text.textContent = "Bereit";
    } else {
      a.text.textContent = "Bereit in " + Math.ceil(rest / 1000) + " s";
    }
  }

  function zeichneKaufbarkeit() {
    var knoepfe = e.inhalt.querySelectorAll("[data-kosten]");
    for (var i = 0; i < knoepfe.length; i++) {
      var kosten = parseFloat(knoepfe[i].getAttribute("data-kosten"));
      var reicht = isFinite(kosten) ? s.geld + 1e-9 >= kosten : true;
      knoepfe[i].classList.toggle("zu-teuer", !reicht);
    }
  }

  /* --------------------------------------------------------------- Reiter */
  function binde() {
    e.reiter.addEventListener("click", function (ev) {
      var archiv = ev.target.closest("#archivKnopf");
      if (archiv) { zeigeArchiv(!archivOffen); return; }
      var knopf = ev.target.closest("button[data-bereich]");
      if (knopf) zeigeBereich(knopf.getAttribute("data-bereich"));
    });

    if (e.untertabs) e.untertabs.addEventListener("click", function (ev) {
      var knopf = ev.target.closest("button[data-untertab]");
      if (knopf) zeigeUntertab(knopf.getAttribute("data-untertab"));
    });

    if (e.archivTabs) e.archivTabs.addEventListener("click", function (ev) {
      var knopf = ev.target.closest("button[data-archiv-tab]");
      if (!knopf) return;
      archivTab = knopf.getAttribute("data-archiv-tab");
      if (archivTab === "chronik") s.chronikNeu = 0;
      archivSichtbar();
      zeichneKopf();
    });
    if (e.archivZu) e.archivZu.addEventListener("click", function () { zeigeArchiv(false); });
    if (e.archivSchleier) e.archivSchleier.addEventListener("click", function () { zeigeArchiv(false); });

    if (e.inhalt) e.inhalt.addEventListener("toggle", function (ev) {
      var d = ev.target;
      if (!d || !d.getAttribute) return;
      var key = d.getAttribute("data-akte");
      if (key) uiOffen[key] = !!d.open;
    }, true);

    e.aktionHand.addEventListener("click", function (ev) { tueKlick("hand", ev); });
    e.aktionExtra.addEventListener("click", function (ev) { tueKlick("extra", ev); });
    e.neuAnfangen.addEventListener("click", neuAnfangen);
    e.startLos.addEventListener("click", function () { spielStarten(); });
    e.startNeu.addEventListener("click", function () {
      neuReset();
      startAnzeigen();
      toast("Neue Straße, neues Glück. Und neue Ausreden.", "gold");
    });
    e.berichtKnopf.addEventListener("click", function () {
      e.schleier.hidden = true;
      s.bericht = null;
      speichern();
    });
    if (e.hausRaumSchleier) {
      e.hausRaumSchleier.addEventListener("click", function (ev) {
        if (ev.target === e.hausRaumSchleier) { hausRaumSchliessen(); return; }
        var knopf = ev.target.closest("button");
        if (!knopf || knopf.disabled) return;
        if (knopf.hasAttribute("data-haus-raum-zu")) { hausRaumSchliessen(); return; }
        var ziel = knopf.getAttribute("data-haus-raum-ziel");
        if (ziel) {
          hausRaumSchliessen();
          ortPanelOeffnen("haus", "zimmer");
          var zielEl = document.getElementById(ziel);
          if (zielEl && zielEl.scrollIntoView) zielEl.scrollIntoView({ block: "start" });
          return;
        }
        var raumId = knopf.getAttribute("data-haus-raum-kaufen");
        if (raumId) {
          var rk = RL.hausRaumKaufen(s, raumId, Date.now());
          if (!rk.ok) {
            if (rk.grund === "geld") toast("Zu wenig Geld: Es fehlen " + RL.formatGeld(rk.preis - s.geld) + ".", "");
            else if (rk.grund === "bedingung") toast("Es fehlt noch: " + (rk.fehlt || []).join(" · ") + ".", "");
            else if (rk.grund !== "frei") toast("Der Raum lässt sich gerade nicht freischalten.", "");
            hausRaumDialogZeichnen();
            return;
          }
          toast(rk.name + " freigeschaltet · −" + RL.formatGeld(rk.preis), "gold");
          hausRaumSchliessen();
          speichern(); zeichneKopf(); neuZeichnen();
          var neuKnopf = e.inhalt ? e.inhalt.querySelector("[data-haus-raum='" + raumId + "']") : null;
          if (neuKnopf && neuKnopf.focus) { try { neuKnopf.focus({ preventScroll: true }); } catch (fokusFehler) { neuKnopf.focus(); } }
        }
      });
    }
    document.addEventListener("keydown", function (ev) {
      if ((ev.key === "Escape" || ev.key === "Esc") && hausRaumDialog) { ev.preventDefault(); hausRaumSchliessen(); }
    });

    e.inhalt.addEventListener("change", function (ev) {
      var feld = ev.target.closest("select");
      if (!feld) return;
      if (feld.hasAttribute("data-personal-sort")) { personalMarktSort = feld.value; marktLimit = 9; neuZeichnen(); }
      else if (feld.hasAttribute("data-personal-kategorie")) { marktKategorie = feld.value; marktLimit = 9; neuZeichnen(); }
      else if (feld.hasAttribute("data-team-sort")) { teamSort = feld.value; neuZeichnen(); }
      else if (feld.hasAttribute("data-team-kategorie")) { teamKategorie = feld.value; neuZeichnen(); }
    });

    function klickBehandeln(ev) {
      var knopf = ev.target.closest("button");
      if (!knopf || knopf.disabled) return;
      var hausRaumId = knopf.getAttribute("data-haus-raum");
      if (hausRaumId) { hausRaumOeffnen(hausRaumId); return; }
      var gehe = knopf.getAttribute("data-gehe");
      if (gehe) {
        if (gehe === "personal") {
          var tf = knopf.getAttribute("data-team-filter");
          if (tf) teamFilter = tf;
        }
        var zielId = knopf.getAttribute("data-ziel");
        if (gehe === "haus") {
          ortPanelOeffnen("haus", zielId === "haus-ausbau" ? "ausbau" : zielId === "haus-auftraege" ? "auftraege" : zielId === "haus-nebeninfos" ? "beziehungen" : "zimmer");
        } else if (gehe === "personal") {
          ortPanelOeffnen("personal", zielId === "personal-markt" ? "markt" : zielId === "personal-stammcrew" ? "stammcrew" : "team");
        } else {
          zeigeBereich(gehe);
        }
        if (zielId) {
          var zielEl = document.getElementById(zielId);
          if (zielEl && zielEl.scrollIntoView) zielEl.scrollIntoView({ block: "start" });
        }
        return;
      }
      var tFilter = knopf.getAttribute("data-team-filter");
      if (tFilter) {
        if (tFilter !== teamFilter) {
          teamFilter = tFilter;
          neuZeichnen();
        }
        return;
      }
      if (knopf.hasAttribute("data-mehr-markt")) {
        marktLimit += 9;
        neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-raeume-mehr")) {
        raeumeAlle = true;
        neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-raeume-weniger")) {
        raeumeAlle = false;
        neuZeichnen();
        return;
      }
      var raumOeffnen = knopf.getAttribute("data-raum-oeffnen");
      if (raumOeffnen !== null) {
        raumPicker = raumPicker === raumOeffnen ? "" : raumOeffnen;
        neuZeichnen();
        var rk = e.inhalt.querySelector("[data-raum-karte='" + raumOeffnen + "']");
        if (rk && rk.scrollIntoView) rk.scrollIntoView({ block: "nearest" });
        return;
      }
      if (knopf.hasAttribute("data-raum-zu")) {
        raumPicker = "";
        neuZeichnen();
        return;
      }
      var raumZiel = knopf.getAttribute("data-char-raum");
      if (raumZiel) {
        var rTeile = raumZiel.split("|");
        var rPerson = rTeile[0], rRaum = rTeile[1];
        var rZw = RL.charakterZuweisen(s, rPerson, true, Date.now(), rRaum);
        if (!rZw.ok) { kaufFehler(rZw); return; }
        var rName = RL.raumName ? RL.raumName(rZw.raum || rRaum) : rRaum;
        toast(rZw.name + " zieht in " + (rName || rRaum) + " – " + RL.formatGeld(rZw.ertrag) + "/h", "gold");
        raumPicker = "";
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-kondome-kaufen")) {
        kaufeKondome();
        return;
      }
      if (knopf.hasAttribute("data-sexshop-kaufen")) {
        var rsx = RL.berndBefoerdern(s, Date.now());
        if (!rsx.ok) {
          toast(rsx.grund === "geld" ? "Die Kasse gibt nicht mehr her: " + RL.formatGeld(rsx.preis)
            : rsx.grund === "bedingung" ? "Es fehlt noch: " + (rsx.fehlt || []).join(" · ")
            : "Der Laden ist schon übernommen.", "");
          return;
        }
        toast("Sexshop übernommen: Bernd leitet den Laden. Ab jetzt laufen Einkauf, Lager und Verkauf über deine Kasse.", "gold");
        untertab.sexshop = "sortiment";
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var gebaeudeKauf = knopf.getAttribute("data-gebaeude");
      if (gebaeudeKauf) {
        var rgb = RL.gebaeudeKaufen(s, Date.now(), gebaeudeKauf);
        if (!rgb.ok) { kaufFehler(rgb); return; }
        toast("Neues Gebäude bezogen: " + rgb.name + " · " + rgb.maxRaeume + " Räume Platz · −" + RL.formatGeld(rgb.preis), "gold");
        baueSzene(); speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var anlageKauf = knopf.getAttribute("data-anlage");
      if (anlageKauf) {
        var ra = RL.anlageKaufen(s, anlageKauf, Date.now());
        if (!ra.ok) { kaufFehler(ra); return; }
        var ad = RL.anlageDef(anlageKauf);
        toast(ad.name + " eingerichtet · −" + RL.formatGeld(ra.preis) + ". " + ad.wirkung, "gold");
        baueSzene(); speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var auftragAnnehmenId = knopf.getAttribute("data-auftrag-annehmen");
      if (auftragAnnehmenId) {
        var raa = RL.auftragAnnehmen(s, auftragAnnehmenId, Date.now());
        if (!raa.ok) {
          toast(raa.grund === "voll"
            ? "Mehr als drei laufende Aufträge nimmt selbst Bernd nicht an. Erst einen zurücklegen."
            : "Der Auftrag ist weg – wie die letzte Ausrede.", "");
          return;
        }
        toast("Auftrag angenommen: „" + raa.auftrag.titel + "“ · " + raa.auftrag.geber +
          " nickt. Das ist selten ein gutes Zeichen.", "gold");
        speichern(); neuZeichnen();
        return;
      }
      var auftragAblehnenId = knopf.getAttribute("data-auftrag-ablehnen");
      if (auftragAblehnenId) {
        var ral = RL.auftragAblehnen(s, auftragAblehnenId, Date.now());
        if (!ral.ok) { toast("Der Auftrag ist schon vom Tisch.", ""); return; }
        toast("Abgelehnt: „" + ral.auftrag.titel + "“. Keine Strafe, keine Szene, nur ein neuer Stapel Papier.", "");
        speichern(); neuZeichnen();
        return;
      }
      var auftragWechselnId = knopf.getAttribute("data-auftrag-wechseln");
      if (auftragWechselnId) {
        var raw = RL.auftragWechseln(s, auftragWechselnId, Date.now());
        if (!raw.ok) { toast("Es liegt gerade kein anderer Auftrag auf dem Tisch. Morgen vielleicht.", ""); return; }
        toast("Neuer Auftrag auf dem Tisch: „" + raw.auftrag.titel + "“ · " + raw.auftrag.geber + " tut so, als wäre nichts gewesen.", "gold");
        speichern(); neuZeichnen();
        return;
      }
      var auftragAbbrechenId = knopf.getAttribute("data-auftrag-abbrechen");
      if (auftragAbbrechenId) {
        var rab = RL.auftragAbbrechen(s, auftragAbbrechenId, Date.now());
        if (!rab.ok) { toast("Dieser Auftrag läuft nicht mehr.", ""); return; }
        toast("Zurückgelegt: „" + rab.auftrag.titel + "“. Kein Verlust, keine Strafe – nur ein offener Reißverschluss.", "");
        speichern(); neuZeichnen();
        return;
      }
      var entIndex = knopf.getAttribute("data-entscheidung");
      if (entIndex !== null) {
        var re = RL.entscheidungWaehlen(s, parseInt(entIndex, 10), Date.now());
        if (!re || !re.ok) {
          toast(re && re.grund === "geld"
            ? "Die Kasse gibt nicht mehr her: " + RL.formatGeld(re.preis)
            : "Diese Chefsache ist erledigt. Die nächste kommt bestimmt.", "");
          return;
        }
        toast(re.text, "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-film-start")) {
        var castFeld = e.inhalt.querySelector("[data-film-cast]");
        var crewFeld = e.inhalt.querySelector("[data-film-crew]");
        var rf = RL.filmStarten(s, Date.now(), castFeld ? castFeld.value : "",
          knopf.getAttribute("data-film-start"), crewFeld ? crewFeld.value : "");
        if (!rf.ok) { filmFehler(rf); return; }
        toast("Drehstart: „" + rf.produktion.titel + "“ (" + rf.genre + ") · " + RL.formatDauer(rf.dauer) +
          " · Qualität " + rf.qualitaet + "/100 · " + rf.requisiten + " Requisiten · " +
          rf.cast + " vor der Kamera" + (rf.crew ? " · " + rf.crew + " an der Kamera" : "") +
          (rf.verbraucht.length ? " · " + rf.verbraucht.length + " Verbrauchsgut nachbestellen" : "") +
          " · −" + RL.formatGeld(rf.preis), "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var filmKauf = knopf.getAttribute("data-film-kauf");
      if (filmKauf) {
        var rk = RL.filmRequisiteKaufen(s, filmKauf, Date.now());
        if (!rk.ok) { filmFehler(rk); return; }
        toast("Requisite im Regal: " + rk.name + " · −" + RL.formatGeld(rk.preis), "gut");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var filmVerkauf = knopf.getAttribute("data-film-verkaufen");
      if (filmVerkauf) {
        var rv = RL.filmVerkaufen(s, filmVerkauf, Date.now());
        if (!rv.ok) { filmFehler(rv); return; }
        toast("Rechte verkauft: " + RL.formatGeld(rv.betrag) + ". " + rv.spruch, "gut");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var filmLizenz = knopf.getAttribute("data-film-lizenzieren");
      if (filmLizenz) {
        var rl = RL.filmLizenzieren(s, filmLizenz, Date.now());
        if (!rl.ok) { filmFehler(rl); return; }
        toast("Lizenz vergeben: " + RL.formatGeld(rl.stunde) + "/h. " + rl.spruch, "gut");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var katFilter = knopf.getAttribute("data-kat-filter");
      if (katFilter !== null) {
        if (katFilter !== ladenKategorie) { ladenKategorie = katFilter; ladenLimit = 12; neuZeichnen(); }
        return;
      }
      var ansicht = knopf.getAttribute("data-laden-ansicht");
      if (ansicht) {
        if (ansicht !== ladenAnsicht) { ladenAnsicht = ansicht; ladenLimit = 12; neuZeichnen(); }
        return;
      }
      if (knopf.hasAttribute("data-laden-mehr")) {
        ladenLimit += 12;
        neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-laden-reset")) {
        ladenKategorie = "alle";
        ladenAnsicht = "alle";
        ladenLimit = 12;
        neuZeichnen();
        return;
      }
      var produktZeigen = knopf.getAttribute("data-produkt-zeigen");
      if (produktZeigen) {
        zeigeProduktImSortiment(produktZeigen);
        return;
      }
      var unterGehe = knopf.getAttribute("data-untertab-gehe");
      if (unterGehe) {
        if (sheetOffen && (sheetBereich === "sexshop" || sheetBereich === "rosa" || sheetBereich === "szene")) {
          sheetUnter = unterGehe;
          untertab[sheetBereich] = unterGehe;
        }
        if (knopf.hasAttribute("data-ansicht-ziel")) {
          ladenAnsicht = knopf.getAttribute("data-ansicht-ziel");
          ladenKategorie = "alle";
          ladenLimit = 12;
        }
        untertab.sexshop = unterGehe;
        neuZeichnen();
        if (knopf.hasAttribute("data-zum-wunsch")) {
          var wunschZiel = e.inhalt && e.inhalt.querySelector("#wunschKarte");
          if (wunschZiel && wunschZiel.scrollIntoView) wunschZiel.scrollIntoView({ block: "center" });
        }
        return;
      }
      if (knopf.hasAttribute("data-fach-kaufen")) {
        var rfk = RL.fachKaufen(s, Date.now());
        if (!rfk.ok) { kaufFehler(rfk); return; }
        toast("Lagerfach gekauft: +" + rfk.plaetze + " Fächer · jetzt " + rfk.fachMax + " Fächer (" +
          rfk.lagerbestand + " belegt, " + rfk.fachFrei + " frei) · −" + RL.formatGeld(rfk.preis), "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-wunsch-kaufen")) {
        if (!s.wunsch) return;
        var wunschListe = RL.wunschProdukte(s.wunsch), wunschIds = [];
        for (var wi = 0; wi < wunschListe.length; wi++) wunschIds.push(wunschListe[wi].id);
        var rwk = produkteKaufen(wunschIds, Date.now());
        if (!rwk.ok) { toast(kaufProblemText(rwk), ""); neuZeichnen(); return; }
        if (rwk.anzahl > 0) {
          toast(rwk.anzahl + (rwk.anzahl === 1 ? " Produkt" : " Produkte") + " für den Wunsch ins Lager gelegt · −" +
            RL.formatGeld(rwk.preis) + (rwk.namen.length ? " · " + rwk.namen[0] : ""), "gut");
          speichern(); regaleAktualisieren(); zeichneKopf(); neuZeichnen();
        }
        return;
      }
      var setKaufId = knopf.getAttribute("data-set-kaufen");
      if (setKaufId) {
        var setKauf = RL.setDef(setKaufId);
        if (!setKauf) return;
        var rsk = produkteKaufen(setKauf.teile, Date.now());
        if (!rsk.ok) { toast(kaufProblemText(rsk), ""); neuZeichnen(); return; }
        if (rsk.anzahl > 0) {
          toast(rsk.anzahl + (rsk.anzahl === 1 ? " Teil" : " Teile") + " für „" + setKauf.name + "“ ins Lager gelegt · −" +
            RL.formatGeld(rsk.preis), "gut");
          speichern(); regaleAktualisieren(); zeichneKopf(); neuZeichnen();
        }
        return;
      }
      var wunschAktion = knopf.getAttribute("data-wunsch");
      if (wunschAktion) {
        if (wunschAktion === "bedienen") {
          var rw = RL.wunschBedienen(s, Date.now());
          if (!rw.ok) {
            toast(rw.grund === "ausverkauft"
              ? "Fehlt im Lager: " + (rw.fehlt || [rw.name || "der Artikel"]).join(" + ") +
                ". Erst kaufen, dann kann Bernd wieder glänzen."
              : "Der Wunsch ist weg – wie die letzte Ausrede.", "");
            neuZeichnen();
            return;
          }
          toast("Wunsch erfüllt – verkauft: " + rw.produkt + " · +" + RL.formatGeld(rw.preis) +
            (rw.set ? " · Set " + rw.set : "") +
            (rw.match && rw.match.bonus > 0 ? " · Match " + rw.match.text : "") +
            (rw.stammNeu && rw.stammNeu.length ? " · Stammkunde: " +
              rw.stammNeu.map(function (k) { return k.name; }).join(", ") : "") +
            (rw.bonus > 0 ? " · +" + Math.round(rw.bonus * 100) + " % Bonus" : ""), "gold");
        } else {
          var ra = RL.wunschAblehnen(s, Date.now());
          if (!ra.ok) { neuZeichnen(); return; }
          toast("Wunsch abgewimmelt: " + ra.produkt + ". Der Kunde schaut trotzdem noch kurz – vielleicht auf die Dessous.", "");
        }
        speichern(); regaleAktualisieren(); zeichneKopf(); neuZeichnen();
        return;
      }
      var szeneId = knopf.getAttribute("data-szene-aktion");
      if (szeneId) {
        var rzs = RL.szeneAktion(s, szeneId, Date.now());
        if (!rzs.ok) {
          toast(rzs.grund === "geld" ? "Die Kasse gibt nicht mehr her: " + RL.formatGeld(rzs.preis)
            : rzs.grund === "warte" ? "Das läuft noch. In " + rzs.rest + " s wieder."
            : rzs.grund === "bedingung" ? "Es fehlt noch: " + (rzs.fehlt || []).join(" · ")
            : "Das geht gerade nicht.", "");
          return;
        }
        toast(rzs.name + ": " + rzs.text, rzs.ausgang && (rzs.ausgang.ruf || 0) < 0 ? "" : "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var schwarzKaufId = knopf.getAttribute("data-schwarz-kauf");
      if (schwarzKaufId) {
        var rsk = RL.schwarzKaufen(s, schwarzKaufId, Date.now());
        if (!rsk.ok) {
          toast(rsk.grund === "geld" ? "Die Kasse gibt nicht mehr her: " + RL.formatGeld(rsk.preis)
            : rsk.grund === "platz" ? "Kein Platz mehr im Fach – erst eine Sorte leerlaufen lassen."
            : rsk.grund === "lieferung" ? "Die Lieferung ist unterwegs (" + rsk.rest + " s). Der Lieferant lässt sich Zeit."
            : rsk.grund === "voll" ? "Mehr passt nicht ins Versteck."
            : "Der Lieferant schweigt.", "");
          return;
        }
        toast(rsk.name + " liegt jetzt unter der Theke (" + rsk.bestand + " / " + rsk.max +
          ") · −" + RL.formatGeld(rsk.preis), "gut");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-schwarz-frei")) {
        var rsf = RL.schwarzFreischalten(s, Date.now());
        if (!rsf.ok) {
          toast(rsf.grund === "geld" ? "Die Kasse gibt nicht mehr her: " + RL.formatGeld(rsf.preis)
            : "Es fehlt noch: " + (rsf.fehlt || []).join(" · "), "");
          return;
        }
        toast("Das Fach ist eingerichtet (−" + RL.formatGeld(rsf.preis) + "). Es ist schief, es ist klein, es ist deins.", "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-schwarz-ausbau")) {
        var rsa = RL.schwarzAusbauen(s, Date.now());
        if (!rsa.ok) {
          toast(rsa.grund === "geld" ? "Die Kasse gibt nicht mehr her: " + RL.formatGeld(rsa.preis)
            : "Weiter geht es nicht. Tiefer als der Keller geht nur noch die Stadt.", "");
          return;
        }
        toast(rsa.name + " · −" + RL.formatGeld(rsa.preis) + ". Bernd hat beim Bohren geholfen.", "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-schwarz-alarm")) {
        var rsl = RL.schwarzAlarmKaufen(s, Date.now());
        if (!rsl.ok) {
          toast(rsl.grund === "geld" ? "Die Kasse gibt nicht mehr her: " + RL.formatGeld(rsl.preis)
            : "Mehr Sicherheit geht nicht. Opi hat schon zweimal gefragt, ob er darf.", "");
          return;
        }
        toast("Sicherheitstechnik ausgebaut auf " + rsl.stufe +
          (rsl.gratis ? " – Opi hat sie gebaut und sich dabei selbst ausgesperrt." :
            " · −" + RL.formatGeld(rsl.preis) + ". Sie piept bei jedem, nur nicht bei Opi."), "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var produktId = knopf.getAttribute("data-produkt");
      if (produktId) {
        var rp = RL.sortimentKaufen(s, produktId, 1, Date.now());
        if (!rp.ok) { kaufFehler(rp); neuZeichnen(); return; }
        var wunschBereit = s.wunsch && !RL.wunschFehlt(s, s.wunsch).length;
        toast(rp.anzahl + " × " + rp.name + " ins Lager gelegt · −" + RL.formatGeld(rp.preis) +
          " · " + rp.bestand + " von max. " + rp.max + " Stück" +
          (wunschBereit ? " · Sonderwunsch jetzt erfüllbar" : ""), wunschBereit ? "gold" : "gut");
        speichern(); regaleAktualisieren(); zeichneKopf(); neuZeichnen();
        return;
      }
      var lagerId = knopf.getAttribute("data-lager");
      if (lagerId) {
        var rl = RL.lagerKaufen(s, lagerId, Date.now());
        if (!rl.ok) { kaufFehler(rl); return; }
        toast(rl.anzahl + " × " + rl.name + " nachgefüllt – Bernd kann wieder an etwas anderes denken · −" + RL.formatGeld(rl.preis), "gut");
        speichern(); regaleAktualisieren(); zeichneKopf(); neuZeichnen();
        return;
      }
      var charZimmer = knopf.getAttribute("data-char-zimmer");
      var charStrasse = knopf.getAttribute("data-char-strasse");
      if (charZimmer || charStrasse) {
        var rz = RL.charakterZuweisen(s, charZimmer || charStrasse, !!charZimmer, Date.now());
        if (!rz.ok) { kaufFehler(rz); return; }
        var rzRaum = rz.raum && RL.raumName ? RL.raumName(rz.raum) : "";
        toast(rz.name + (rz.haus ? " zieht in " + (rzRaum || "ein Zimmer") + " – " : " arbeitet wieder auf der Straße – ") +
          RL.formatGeld(rz.ertrag) + "/h" +
          (!rz.haus && rz.aufgefuellt ? " · " + rz.aufgefuellt + " Person zieht ins frei gewordene Bett" : ""),
          rz.haus ? "gold" : "");
        raumPicker = "";
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var charTausch = knopf.getAttribute("data-char-tausch");
      if (charTausch) {
        var rt = RL.charakterEinstellenMitTausch(s, charTausch, Date.now());
        if (!rt.ok) { kaufFehler(rt); return; }
        teamFilter = "alle";
        toast(rt.name + " ist an Bord – " + (rt.ersetzt ? rt.ersetzt.name + " arbeitet jetzt auf der Straße" : (rt.imHaus ? "eigenes Bett" : "erstmal Straße")) +
          " · −" + RL.formatGeld(rt.preis), "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        springeZuCharakter(charTausch);
        return;
      }
      var charHire = knopf.getAttribute("data-char-hire");
      if (charHire) {
        var rh = RL.charakterEinstellen(s, charHire, Date.now());
        if (!rh.ok) { kaufFehler(rh); return; }
        var rhRaum = rh.imHaus ? (RL.raumVonCharakter ? RL.raumName(RL.raumVonCharakter(s, charHire)) : "") : "";
        teamFilter = "alle";
        toast(rh.name + " ist an Bord – " + (rh.imHaus ? "eigenes Bett in " + (rhRaum || "einem Zimmer") : "erstmal Straße") +
          " · " + RL.formatGeld(rh.stunde) + "/h Ertrag, " + RL.formatGeld(rh.gage) +
          "/h Gage · −" + RL.formatGeld(rh.preis), "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        springeZuCharakter(charHire);
        return;
      }
      var karriereId = knopf.getAttribute("data-char-karriere");
      if (karriereId) {
        var rka = RL.karriereBefoerdern(s, karriereId, Date.now());
        if (!rka.ok) { toast(karriereFehler(rka), ""); return; }
        toast(rka.name + " ist jetzt " + rka.rangName + " · " + RL.formatGeld(rka.stunde) +
          "/h · Gage " + RL.formatGeld(rka.gage) + "/h · −" + RL.formatGeld(rka.preis), "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var rollenId = knopf.getAttribute("data-char-rolle");
      if (rollenId) {
        var rro = RL.rolleUebernehmen(s, rollenId, Date.now());
        if (!rro.ok) { toast(karriereFehler(rro), ""); return; }
        toast(rro.name + " ist jetzt " + rro.rolle + " · −" + RL.formatGeld(rro.kosten) +
          ". " + rro.spruch, "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var charLevel = knopf.getAttribute("data-char-level");
      if (charLevel) {
        var rcl = RL.charakterLevelKaufen(s, charLevel, Date.now());
        if (!rcl.ok) { kaufFehler(rcl); return; }
        toast(RL.charakterDef(charLevel).name + " ist jetzt Level " + rcl.level + " – " +
          RL.formatGeld(rcl.stunde) + "/h · −" + RL.formatGeld(rcl.preis), "gold");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var charUp = knopf.getAttribute("data-char-up");
      if (charUp) {
        var teileUp = charUp.split(":");
        var rcu = RL.charakterUpgradeKaufen(s, teileUp[0], teileUp[1], Date.now());
        if (!rcu.ok) { kaufFehler(rcu); return; }
        toast(rcu.name + " für " + RL.charakterDef(teileUp[0]).name + " gebucht – jetzt " +
          RL.formatGeld(rcu.stunde) + "/h · −" + RL.formatGeld(rcu.preis), "gut");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-zimmer")) {
        var rzimmer = RL.zimmerKaufen(s, Date.now());
        if (!rzimmer.ok) { kaufFehler(rzimmer); return; }
        toast("Zimmer " + rzimmer.zimmer + " eröffnet – " + rzimmer.plaetze +
          " Betten, ein Flur voller Hoffnung" +
          (rzimmer.aufgefuellt ? " · " + rzimmer.aufgefuellt + " Person zieht ein" : "") +
          " · −" + RL.formatGeld(rzimmer.preis), "gold");
        baueSzene(); speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var levelId = knopf.getAttribute("data-personal-level");
      if (levelId) {
        var rlvl = RL.personalLevelKaufen(s, levelId, Date.now());
        if (!rlvl.ok) { kaufFehler(rlvl); return; }
        var lp = RL.personalDef(levelId);
        toast(lp.name + " ist jetzt Level " + rlvl.level +
          (rlvl.koepfe > 1 ? " für " + rlvl.koepfe + " Köpfe" : "") + " – " +
          RL.formatGeld(rlvl.stunde) + "/h je Kopf · −" + RL.formatGeld(rlvl.preis), "gold");
        speichern(); zeichneKopf(); zeichneAktionen(Date.now()); neuZeichnen();
        return;
      }
      var personalUpgrade = knopf.getAttribute("data-personal-upgrade");
      if (personalUpgrade) {
        var teileUpgrade = personalUpgrade.split(":");
        var rpUpgrade = RL.personalUpgradeKaufen(s, teileUpgrade[0], teileUpgrade[1], Date.now());
        if (!rpUpgrade.ok) { kaufFehler(rpUpgrade); return; }
        var upPerson = RL.personalDef(teileUpgrade[0]);
        toast(rpUpgrade.name + " für " + upPerson.name +
          (rpUpgrade.koepfe > 1 ? " (" + rpUpgrade.koepfe + " Köpfe)" : "") + " gebucht – " +
          RL.formatGeld(rpUpgrade.stunde) + "/h je Kopf · −" + RL.formatGeld(rpUpgrade.preis), "gut");
        speichern(); zeichneKopf(); zeichneAktionen(Date.now()); neuZeichnen();
        return;
      }
      var person = knopf.getAttribute("data-personal");
      if (person) {
        var anzahl = knopf.getAttribute("data-anzahl");
        var p = RL.personalDef(person);
        var n = anzahl === "max" ? RL.maxPersonal(s, p) : parseInt(anzahl, 10) || 1;
        if (n < 1) { toast("Die Kasse ist gerade zu leer – vielleicht erst jemanden glücklich machen.", ""); return; }
        var r = RL.personalKaufen(s, person, n, Date.now());
        if (!r.ok) { kaufFehler(r); return; }
        toast(n + " × " + p.name + " an Bord – frisches Personal, frischer Wind" +
          (r.einarbeitung > 0 ? " · inkl. " + n + " × " + RL.formatGeld(r.einarbeitung) + " Einarbeitung" : "") +
          " · −" + RL.formatGeld(r.preis), "gut");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      var upgrade = knopf.getAttribute("data-upgrade");
      if (upgrade) {
        var ru = RL.upgradeKaufen(s, upgrade, Date.now());
        if (!ru.ok) { kaufFehler(ru); return; }
        toast(RL.upgradeDef(upgrade).name + " steht – die Rechnung kommt ohne Kuss · −" + RL.formatGeld(ru.preis), "gut");
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-stufe")) {
        var rs = RL.stufeKaufen(s, Date.now());
        if (!rs.ok) { kaufFehler(rs); return; }
        toast("Neues Gebäude bezogen: " + rs.name, "gold");
        baueSzene();
        speichern(); zeichneKopf(); neuZeichnen();
        return;
      }
      if (knopf.hasAttribute("data-standort")) {
        var rz = RL.standortKaufen(s, Date.now());
        if (!rz.ok) { kaufFehler(rz); return; }
        toast("Standort " + rz.standorte + " eröffnet – ein Bett mehr, 5 % mehr Einnahmen" +
          (rz.aufgefuellt ? " · " + rz.aufgefuellt + " Person zieht ein" : "") +
          " · −" + RL.formatGeld(rz.preis), "gut");
        baueSzene(); speichern(); zeichneKopf(); neuZeichnen();
      }
    }
    e.inhalt.addEventListener("click", klickBehandeln);
    if (e.archivInhalt) e.archivInhalt.addEventListener("click", klickBehandeln);
    if (e.leitfaden) e.leitfaden.addEventListener("click", klickBehandeln);
  }

  function kaufFehler(r) {
    if (!r) return;
    if (r.grund === "geld") toast("Die Kasse gibt nicht mehr her: " + RL.formatGeld(r.preis), "");
    else if (r.grund === "bedingung") toast("Es fehlt noch: " + (r.fehlt || []).join(" · ") + ".", "");
    else if (r.grund === "max-raeume") toast("Kein Bauplatz frei (" + r.max + " Räume belegt). " +
      (r.naechste ? "Dafür brauchst du ein größeres Gebäude: " + r.naechste + "." : "Baue erst einen Funktionsraum oder kaufe ein größeres Gebäude."), "");
    else if (r.grund === "gesperrt") toast("Dafür fehlt eine Voraussetzung.", "");
    else if (r.grund === "max") toast("Weiter geht es nicht – du bist oben. Genieß die Aussicht.", "gold");
    else if (r.grund === "kein-personal") toast("Erst einstellen – ohne Crew gibt es niemanden zum Ausbilden.", "");
    else if (r.grund === "zimmer") toast(r.plaetze !== undefined
      ? "Kein Bett frei (" + r.plaetze + " belegt). Erst ein Zimmer anbauen – " + RL.formatGeld(r.preis) + "."
      : "Kein freies Zimmer. Erst ein Zimmer bauen oder ein größeres Gebäude kaufen.", "");
    else if (r.grund === "raum-belegt") toast("Dieser Raum ist schon belegt. Wähle einen freien Platz im Grundriss.", "");
    else if (r.grund === "raum") toast("Diesen Raum gibt es nicht mehr – der Grundriss wurde geändert.", "");
    else if (r.grund === "eingestellt") toast(r.name + " arbeitet schon hier. Doppelt gibt es nicht.", "");
    else if (r.grund === "kein-besser") toast((r.alt || "Die schwächste Kraft") + " verdient bereits mehr als " + (r.name || "die Neue") + " – ein Tausch bringt nichts.", "");
    else if (r.grund === "level") toast("Dafür fehlt Level " + r.ab + " bei diesem Mitarbeiter.", "");
    else if (r.grund === "gekauft") toast("Hast du schon. Doppelt hält nicht besser.", "");
    else if (r.grund === "voll") toast("Regal voll – Bernd passt selbst kaum noch rein.", "");
    else if (r.grund === "bestand-voll") toast("Sorte voll: maximal " + r.max + " Stück. Erst über einen Sonderwunsch verkaufen, dann nachbestellen.", "");
    else if (r.grund === "fach") toast("Alle Lagerfächer sind belegt (" + (r.fachBelegt !== undefined ? r.fachBelegt : RL.fachBelegt(s)) +
      " von " + (r.fachMax !== undefined ? r.fachMax : RL.fachMax(s)) + "). Kaufe im Sortiment ein Lagerfach dazu oder erfülle einen Sonderwunsch.", "");
    else if (r.grund === "kein-besitz") toast("Der Sexshop muss zuerst übernommen werden.", "");
    else if (r.grund === "lieferung") toast("Nächste Lieferung in " + RL.formatDauer(r.rest) + " – der Lieferant hat noch andere Kunden.", "");
  }

  function neuZeichnen() {
    if (archivOffen) {
      e.archivInhalt.innerHTML = baueArchivInhalt();
      archivSichtbar();
    }
    if (sheetOffen) {
      ortPanelZeichnen();
      return;
    }
    if (tab !== "welt") zeigeBereich(tab, true);
    else if (window.RLWelt && window.RLWelt.render) window.RLWelt.render();
  }

  /* Nach dem Einstellen direkt zur neuen Karte unter „Eigene Leute“.
     Das ist reine Navigation; die Karte selbst bleibt unverändert. */
  function springeZuCharakter(id) {
    if (!id || !e.inhalt) return;
    var karten = e.inhalt.querySelectorAll("[data-char-karte]"), karte = null;
    for (var i = 0; i < karten.length; i++) {
      if (karten[i].getAttribute("data-char-karte") === id) { karte = karten[i]; break; }
    }
    if (!karte) return;
    karte.classList.add("char-neu");
    if (karte.scrollIntoView) karte.scrollIntoView({ block: "center", behavior: "smooth" });
    setTimeout(function () { karte.classList.remove("char-neu"); }, 2600);
  }

  function baueHausBereich() {
    return baueHaus();
  }

  function baueSchwarzBereich() {
    return baueSchwarzmarkt(Date.now());
  }

  function baueArchivInhalt() {
    return baueChronik() + baueErfolge();
  }

  /* Alle Bereiche werden aus den bestehenden Bauern erzeugt; die Abschnitte
     tragen data-ux-sec und werden nur ein- und ausgeblendet. Nichts wird
     dabei aus dem DOM entfernt, also laufen Taktfunktionen weiter. */
  function baueBereich(name) {
    if (name === "haus") return baueHausBereich();
    if (name === "sexshop") return baueLaden();
    if (name === "rosa") return baueFilm();
    if (name === "schwarz") return baueSchwarzBereich();
    if (name === "szene") return baueSzeneTab();
    return bauePersonal();
  }

  function sichtbarMachen(el, sichtbar) {
    if (el) el.hidden = !sichtbar;
  }

  function panelTitel(bereich, unter) {
    var t = {
      haus: { zimmer: "Zimmer & Belegung", ausbau: "Immobilien & Ausbau", ausstattung: "Ausstattung", auftraege: "Aufträge", beziehungen: "Beziehungen" },
      personal: { team: "Team & Karteikarten", markt: "Personalmarkt", stammcrew: "Stammcrew" },
      sexshop: { sortiment: "Sortiment", theke: "Kasse", lager: "Lager" },
      rosa: { dreh: "Filmauftrag", requisiten: "Requisiten", archiv: "Filmarchiv", studio: "Studioausstattung" },
      schwarz: { ware: "Unter der Theke", sicherheit: "Sicherheit" },
      szene: { lage: "Kontakte & Einfluss", aktionen: "Aktionen", all: "Kontakte & Einfluss" },
      stammkunden: { "": "Stammgäste" }
    };
    return (t[bereich] && t[bereich][unter]) || "Details";
  }

  /* Baut nur den gewählten Abschnitt eines Schauplatzes in die Schublade.
     Die vorhandenen Bauern bleiben unverändert; die übrigen Abschnitte werden
     lediglich ausgeblendet. */
  function ortPanelOeffnen(bereich, unter) {
    if (bereich === "archiv") { zeigeArchiv(true, unter || "zahlen"); return; }
    if (bereich === "welt") { ortSheetSchliessen(); if (window.RLWelt) window.RLWelt.render(); return; }
    if (!BEREICHE[bereich] && bereich !== "stammkunden") bereich = "haus";
    if (hausRaumDialog && bereich !== "haus") hausRaumSchliessen();
    sheetBereich = bereich;
    sheetUnter = unter || "";
    if (bereich === "haus") sheetUnter = sheetUnter || "zimmer";
    else if (bereich === "personal") sheetUnter = sheetUnter || "team";
    else if (bereich === "szene") sheetUnter = sheetUnter || "all";
    else if (bereich !== "stammkunden") {
      var liste = unterBereiche(bereich), gueltig = false, i0;
      for (i0 = 0; i0 < liste.length; i0++) if (liste[i0][0] === sheetUnter) gueltig = true;
      if (!gueltig) sheetUnter = liste.length ? liste[0][0] : "";
      untertab[bereich] = sheetUnter;
    }
    sheetTitel = panelTitel(bereich, sheetUnter);
    tab = bereich === "stammkunden" ? "haus" : bereich;
    if (e.weltBlock) e.weltBlock.hidden = false;
    sheetOffen = true;
    ortPanelZeichnen();
    if (e.ortSheetTitel) e.ortSheetTitel.textContent = sheetTitel;
    if (e.ortSheet) {
      e.ortSheet.hidden = false;
      e.ortSheet.scrollTop = 0;
      if (e.ortSheet.scrollTo) e.ortSheet.scrollTo(0, 0);
    }
    if (e.ortSchleier) e.ortSchleier.hidden = false;
    if (e.untertabs) e.untertabs.hidden = true;
    document.body.classList.add("ort-offen");
    if (window.RLWelt && window.RLWelt.aktualisieren) window.RLWelt.aktualisieren();
  }

  function ortPanelZeichnen() {
    if (!sheetOffen || !e.inhalt) return;
    var bereich = sheetBereich, unter = sheetUnter, html = "", i;
    if (bereich === "stammkunden") {
      html = "<div class='stamm-panel'>" + baueStammkunden() + "</div>";
      e.inhalt.innerHTML = html;
      return;
    }
    if (bereich === "sexshop" || bereich === "rosa" || bereich === "schwarz" || bereich === "szene") {
      unter = untertab[bereich] || unter;
      sheetUnter = unter;
    }
    if (bereich === "haus") html = baueHaus();
    else if (bereich === "personal") html = bauePersonal();
    else if (bereich === "sexshop") html = baueLaden();
    else if (bereich === "rosa") html = baueFilm();
    else if (bereich === "schwarz") html = baueSchwarzBereich();
    else if (bereich === "szene") html = baueSzeneTab();
    else html = baueHaus();
    e.inhalt.innerHTML = html;
    akteWiederherstellen();

    if (bereich === "haus") {
      var secG = document.getElementById("haus-grundriss"), secA = document.getElementById("haus-ausbau");
      var secAu = document.getElementById("haus-auftraege"), secB = document.getElementById("haus-nebeninfos");
      var hero = e.inhalt.querySelector(".haus-hero"), ansicht = e.inhalt.querySelector(".haus-ansicht"), sprung = e.inhalt.querySelector(".haus-sprung");
      sichtbarMachen(hero, false); sichtbarMachen(ansicht, false); sichtbarMachen(sprung, false);
      sichtbarMachen(secG, unter === "zimmer");
      sichtbarMachen(secA, unter === "ausbau" || unter === "ausstattung");
      sichtbarMachen(secAu, unter === "auftraege");
      sichtbarMachen(secB, unter === "beziehungen");
      if (secA && (unter === "ausstattung")) {
        var buehne = secA.querySelector(".ausbau-buehne"), pfad = secA.querySelector(".stufen-pfad"), titel = secA.querySelector(".unter-titel");
        sichtbarMachen(buehne, false); sichtbarMachen(pfad, false); sichtbarMachen(titel, false);
        var koepfe = secA.querySelectorAll(".sektions-kopf");
        for (i = 0; i < koepfe.length; i++) koepfe[i].hidden = !koepfe[i].classList.contains("unter-kopf");
      } else if (secA) {
        var uKopf = secA.querySelector(".sektions-kopf.unter-kopf");
        sichtbarMachen(uKopf, false);
        var uKarten = secA.querySelectorAll(".upgrade-karten, details.bereich-klapp");
        for (i = 0; i < uKarten.length; i++) uKarten[i].hidden = true;
      }
      if (secAu) { var dAu = secAu.querySelector("details"); if (dAu) dAu.open = true; }
      if (secB) {
        var dB = secB.querySelector("details"); if (dB) dB.open = true;
        var grid = secB.querySelector(".haus-neben-grid");
        if (grid && grid.children.length > 1) grid.children[0].hidden = true;
      }
    } else if (bereich === "personal") {
      var pTeam = document.getElementById("personal-team"), pMarkt = document.getElementById("personal-markt"), pStamm = document.getElementById("personal-stammcrew");
      sichtbarMachen(pTeam, unter === "team"); sichtbarMachen(pMarkt, unter === "markt"); sichtbarMachen(pStamm, unter === "stammcrew");
      var pBlocks = e.inhalt.querySelectorAll(".personal-hero, .personal-callout");
      for (i = 0; i < pBlocks.length; i++) pBlocks[i].hidden = true;
    } else if (bereich === "sexshop" || bereich === "rosa" || bereich === "schwarz" || bereich === "szene") {
      var secs = e.inhalt.querySelectorAll(".ux-sec");
      var treffer = false;
      for (i = 0; i < secs.length; i++) {
        var sig = secs[i].getAttribute("data-ux-sec");
        if (sig === unter) treffer = true;
      }
      for (i = 0; i < secs.length; i++) {
        var sig2 = secs[i].getAttribute("data-ux-sec");
        secs[i].hidden = treffer && sig2 !== unter && sig2 !== "lage" && sig2 !== "aktionen" ? true : (treffer && unter === "all" ? false : (treffer && sig2 !== unter));
      }
      if (unter === "all") { for (i = 0; i < secs.length; i++) secs[i].hidden = false; }
    }
    ortPanelAktualisieren();
    zeichneKaufbarkeit();
  }

  function ortPanelAktualisieren() {
    if (!sheetOffen) return;
    var neu = panelTitel(sheetBereich, sheetUnter);
    if (neu !== sheetTitel) { sheetTitel = neu; if (e.ortSheetTitel) e.ortSheetTitel.textContent = neu; }
  }

  function ortSheetSchliessen() {
    if (hausRaumDialog) hausRaumSchliessen();
    sheetOffen = false;
    if (e.ortSheet) e.ortSheet.hidden = true;
    if (e.ortSchleier) e.ortSchleier.hidden = true;
    if (e.inhalt) e.inhalt.innerHTML = "";
    document.body.classList.remove("ort-offen");
    tab = "welt";
    if (e.untertabs) e.untertabs.hidden = true;
    if (window.RLWelt && window.RLWelt.render) window.RLWelt.render();
  }

  function orteGehe(szeneId) {
    orteMenueSchliessen();
    if (sheetOffen) ortSheetSchliessen();
    if (archivOffen) zeigeArchiv(false);
    if (window.RLWelt && window.RLWelt.gehe) window.RLWelt.gehe(szeneId);
  }

  function orteMenueSchliessen() {
    if (e.orteMenue) e.orteMenue.hidden = true;
    if (e.orteSchleier) e.orteSchleier.hidden = true;
    if (e.orteKnopf) e.orteKnopf.setAttribute("aria-expanded", "false");
  }

  function orteZeichnen() {
    if (!e.orteListe) return;
    var hatHaus = RL.gebaeudeIndex(s) >= 0;
    var orte = [
      { id: "rotlichtviertel", text: "Straße" },
      { id: "strasse3", text: "Straße 3 · Freies Pflaster" },
      { id: "bahnhofsviertel", text: "Bahnhofsviertel" }
    ];
    if (hatHaus) { orte.push({ id: "bordell", text: "Bordell" }); orte.push({ id: "personalraum", text: "Personalraum" }); }
    if (RL.anlageGebaut(s, "buero")) orte.push({ id: "buero", text: "Büro" });
    if (RL.anlageGebaut(s, "fotostudio")) orte.push({ id: "fotostudio", text: "Fotostudio" });
    if (RL.anlageGebaut(s, "filmstudio")) orte.push({ id: "filmstudio", text: "Filmstudio" });
    orte.push({ id: "sexshop", text: "Sexshop" });
    orte.push({ id: "1euroshop", text: "1-Euro-Shop" });
    var teile = [];
    for (var i = 0; i < orte.length; i++) {
      teile.push('<button type="button" class="ort-chip" data-ort-gehe="' + esc(orte[i].id) + '">' + esc(orte[i].text) + '</button>');
    }
    e.orteListe.innerHTML = teile.join("");
  }

  function orteMenueOeffnen() {
    var offen = e.orteMenue ? !e.orteMenue.hidden : false;
    if (offen || !e.orteMenue) { orteMenueSchliessen(); return; }
    orteZeichnen();
    e.orteMenue.hidden = false;
    if (e.orteSchleier) e.orteSchleier.hidden = false;
    if (e.orteKnopf) e.orteKnopf.setAttribute("aria-expanded", "true");
  }

  function bindeOrte() {
    if (e.tagebuchKnopf) e.tagebuchKnopf.addEventListener("click", function () {
      if (archivOffen) { zeigeArchiv(false); return; }
      orteMenueSchliessen();
      zeigeArchiv(true, s.entscheidung ? "entscheidungen" : "chronik");
    });
    if (e.orteKnopf) e.orteKnopf.addEventListener("click", function () { orteMenueOeffnen(); });
    var orteZu = document.getElementById("orteZu");
    if (orteZu) orteZu.addEventListener("click", orteMenueSchliessen);
    if (e.orteSchleier) e.orteSchleier.addEventListener("click", orteMenueSchliessen);
    if (e.orteListe) e.orteListe.addEventListener("click", function (ev) {
      var k = ev.target.closest("button[data-ort-gehe]");
      if (k) orteGehe(k.getAttribute("data-ort-gehe"));
    });
    if (e.ortZurueck) e.ortZurueck.addEventListener("click", function () { ortSheetSchliessen(); });
    if (e.ortSchleier) e.ortSchleier.addEventListener("click", function () { ortSheetSchliessen(); });
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Escape" && ev.key !== "Esc") return;
      if (hausRaumDialog) return;
      if (sheetOffen) { ev.preventDefault(); ortSheetSchliessen(); }
      else if (archivOffen) { ev.preventDefault(); zeigeArchiv(false); }
      else if (e.orteMenue && !e.orteMenue.hidden) { ev.preventDefault(); orteMenueSchliessen(); }
    });
  }

  function zeigeBereich(name, ohneScroll) {
    if (name === "welt") {
      if (sheetOffen) ortSheetSchliessen(); else if (window.RLWelt && window.RLWelt.render) window.RLWelt.render();
      return;
    }
    if (TAB_ZU_BEREICH[name]) name = TAB_ZU_BEREICH[name];
    if (name === "archiv") { zeigeArchiv(true, "zahlen"); return; }
    if (name === "haus") ortPanelOeffnen("haus", "zimmer");
    else if (name === "personal") ortPanelOeffnen("personal", "team");
    else if (name === "sexshop") ortPanelOeffnen("sexshop", "sortiment");
    else if (name === "rosa") ortPanelOeffnen("rosa", "dreh");
    else if (name === "schwarz") ortPanelOeffnen("schwarz", "ware");
    else if (name === "szene") ortPanelOeffnen("szene", "all");
    else ortPanelOeffnen("haus", "zimmer");
  }

  /* Aufgeklappte Akten ueberleben den Bereichswechsel, ohne im Spielstand zu landen. */
  function akteWiederherstellen() {
    var akten = e.inhalt.querySelectorAll("details[data-akte]");
    for (var i = 0; i < akten.length; i++) {
      var key = akten[i].getAttribute("data-akte");
      if (key && uiOffen[key]) akten[i].open = true;
    }
  }

  function untertabsZeichnen() {
    if (!e.untertabs) return;
    var liste = unterBereiche(tab), teile = [];
    e.untertabs.hidden = liste.length <= 1;
    for (var i = 0; i < liste.length; i++) {
      teile.push("<button type='button' data-untertab='" + liste[i][0] + "'" +
        (untertab[tab] === liste[i][0] ? " class='aktiv'" : "") + ">" + esc(liste[i][1]) + "</button>");
    }
    e.untertabs.innerHTML = teile.join("");
  }

  function zeigeUntertab(id, still) {
    if (!BEREICHE[tab] || tab === "welt") return;
    if (tab === "sexshop") {
      if (id === "sets" || id === "grundware") id = "lager";
      if (id === "waren") id = "sortiment";
    }
    var liste = unterBereiche(tab), gueltig = false, i;
    for (i = 0; i < liste.length; i++) if (liste[i][0] === id) gueltig = true;
    if (!gueltig) { id = liste[0][0]; gueltig = true; }
    if (!still && id !== untertab[tab]) uiScroll[tab + "/" + untertab[tab]] = window.scrollY;
    untertab[tab] = id;

    var secs = e.inhalt.querySelectorAll(".ux-sec");
    for (i = 0; i < secs.length; i++) {
      var sig = secs[i].getAttribute("data-ux-sec");
      secs[i].hidden = gueltig && sig && sig !== id;
    }
    if (e.untertabs) {
      var knoepfe = e.untertabs.querySelectorAll("button[data-untertab]");
      for (i = 0; i < knoepfe.length; i++) {
        knoepfe[i].classList.toggle("aktiv", knoepfe[i].getAttribute("data-untertab") === id);
      }
    }
    if (!still) window.scrollTo(0, uiScroll[tab + "/" + id] || 0);
  }

  function zeigeArchiv(offen, unter) {
    archivOffen = !!offen;
    if (unter) archivTab = unter;
    if (offen && sheetOffen) ortSheetSchliessen();
    if (e.tagebuchKnopf) e.tagebuchKnopf.setAttribute("aria-expanded", offen ? "true" : "false");
    if (!offen) {
      if (e.archiv) e.archiv.hidden = true;
      if (e.archivSchleier) e.archivSchleier.hidden = true;
      return;
    }
    if (archivTab === "chronik") s.chronikNeu = 0;
    e.archivInhalt.innerHTML = baueArchivInhalt();
    archivSichtbar();
    e.archiv.hidden = false;
    e.archivSchleier.hidden = false;
    zeichneKopf();
  }

  function archivSichtbar() {
    if (!e.archiv || !e.archivTabs) return;
    var secs = e.archiv.querySelectorAll(".ux-sec");
    for (var i = 0; i < secs.length; i++) {
      var sig = secs[i].getAttribute("data-ux-sec");
      secs[i].hidden = sig && sig !== archivTab;
    }
    var knoepfe = e.archivTabs.querySelectorAll("button[data-archiv-tab]");
    for (i = 0; i < knoepfe.length; i++) {
      knoepfe[i].classList.toggle("aktiv", knoepfe[i].getAttribute("data-archiv-tab") === archivTab);
    }
  }

  /* Alte Schnittstelle: Prüfskripte und Aufrufe mit den bisherigen Namen. */
  function zeigeTab(name, ohneScroll) {
    if (name === "chronik" || name === "erfolge" || name === "archiv" || name === "entscheidungen" || name === "zahlen") {
      zeigeArchiv(true, name);
      return;
    }
    if (name === "ausbau") { ortPanelOeffnen("haus", "ausbau"); return; }
    if (name === "zimmer" || name === "betrieb") { ortPanelOeffnen("haus", "zimmer"); return; }
    if (name === "auftraege") { ortPanelOeffnen("haus", "auftraege"); return; }
    if (name === "beziehungen") { ortPanelOeffnen("haus", "beziehungen"); return; }
    if (name === "leute") { ortPanelOeffnen("personal", "team"); return; }
    if (name === "stammcrew") { ortPanelOeffnen("personal", "stammcrew"); return; }
    if (name === "laden") { ortPanelOeffnen("sexshop", "sortiment"); return; }
    if (name === "film") { ortPanelOeffnen("rosa", "dreh"); return; }
    zeigeBereich(name, ohneScroll);
  }

  /* ------------------------------------------------- Neue Spielübersicht */
  var KATEGORIEN = [["service", "Service & Empfang"], ["film", "Film & Bühne"],
    ["technik", "Technik & Sicherheit"], ["management", "Management & Recht"]];

  function charKategorie(def) {
    var rolle = String(def && def.rolle || "");
    if (/Film|Darsteller|Showgirl|Studio|Produzent|Regie|Kamera/i.test(rolle)) return "film";
    if (/Sicherheit|Türsteher|Chauffeur|Hausmeister|Haustechnik|Technik|Einkauf/i.test(rolle)) return "technik";
    if (/Buchhaltung|Anwalt|Marketing|PR-Agentur|^PR$|Immobilien|Vermögens|Concierge|Lobbyist|Verhandl|Leitung|Manager|Direktor|Chef/i.test(rolle)) return "management";
    return "service";
  }

  function kategorieName(id) {
    for (var i = 0; i < KATEGORIEN.length; i++) if (KATEGORIEN[i][0] === id) return KATEGORIEN[i][1];
    return "Service & Empfang";
  }

  function kategorieOptionen(wert) {
    var t = ["<option value='alle'" + (wert === "alle" ? " selected" : "") + ">Alle Bereiche</option>"];
    for (var i = 0; i < KATEGORIEN.length; i++) {
      t.push("<option value='" + KATEGORIEN[i][0] + "'" + (wert === KATEGORIEN[i][0] ? " selected" : "") + ">" + KATEGORIEN[i][1] + "</option>");
    }
    return t.join("");
  }

  function charStatusArt(e) {
    return e.imDreh ? "dreh" : (e.imHaus ? "haus" : "strasse");
  }

  function teamNetto(e) {
    return e.imDreh ? -e.gage : e.ertrag - e.gage;
  }

  function portraitHtmlFuer(def, extraKlasse) {
    var portrait = RL.portraitFuer ? RL.portraitFuer(s, def.id) : "";
    var inhalt = portrait
      ? "<img class='p-foto' src='" + esc(portrait) + "' width='128' height='168' alt='' loading='lazy' decoding='async'>"
      : (window.RG ? RG.portrait(def.id, def.id, def.g) : esc(def.av));
    return "<span class='p-avatar " + (extraKlasse || "") + "' aria-hidden='true'>" + inhalt + "</span>";
  }

  function raumBezeichnung(id) {
    if (!id) return "";
    if (RL.raumName) return RL.raumName(id);
    if (id.indexOf("zimmer-") === 0) return "Zimmer " + id.slice(7);
    if (id.indexOf("standort-") === 0) return "Zusatzstandort " + id.slice(9);
    return "";
  }

  function leitfadenDaten() {
    var w = RL.werte(s);
    var zimmer = Math.max(0, Math.round(zahl(s.zimmer, 0)));
    var kap = Math.max(0, Math.round(zahl(w.kapazitaet, 0)));
    var belegt = Math.round(zahl(w.belegt, 0));
    var frei = Math.max(0, kap - belegt);
    var liste = RL.charakterListe(s), street = 0, i;
    for (i = 0; i < liste.length; i++) {
      if (!liste[i].imDreh && !liste[i].imHaus) street++;
    }
    var markt = RL.charakterMarkt(s), verfuegbar = [];
    for (i = 0; i < markt.length; i++) if (!markt[i].hired && markt[i].frei) verfuegbar.push(markt[i]);
    verfuegbar.sort(function (a, b) { return a.preis - b.preis; });
    var g = RL.gebaeudeAktuell(s), naechste = RL.gebaeudeNaechste(s);
    var zk = RL.zimmerKosten(s), stk = RL.standortKosten(s);
    var bauplaetze = RL.freieBauplaetze(s);
    var d = { text: "", btnAttr: "", btnText: "", zweiteAttr: "", zweiteText: "" };
    function knopf(attr, kosten, text) { d.btnAttr = attr + " data-kosten='" + kosten + "'"; d.btnText = text; }
    function gehe(ziel, zielId, text) { d.btnAttr = "data-gehe='" + ziel + "' data-ziel='" + zielId + "'"; d.btnText = text; }
    if (RL.gebaeudeIndex(s) < 0 && naechste) {
      d.text = "Noch hast du keine eigene Adresse. Arbeite auf der Straße, bis die " + esc(naechste.name) + " für " + RL.formatGeld(naechste.kosten) + " drin ist – dann wird aus der Straßenecke ein Zimmer.";
      if (s.geld >= naechste.kosten) knopf("data-gebaeude='" + naechste.id + "'", naechste.kosten, esc(naechste.name) + " kaufen · " + RL.formatGeld(naechste.kosten));
      else gehe("haus", "haus-ausbau", "Immobilien ansehen");
      return d;
    }
    if (RL.gebaeudeIndex(s) >= 0 && zimmer === 0 && bauplaetze > 0) {
      if (s.geld >= zk) {
        d.text = "Richte das erste Zimmer in deiner " + esc(g.name) + " ein. Darin wohnt und arbeitet dein erstes Teammitglied.";
        knopf("data-zimmer='1'", zk, "Erstes Zimmer bauen · " + RL.formatGeld(zk));
      } else {
        d.text = "Für das erste Zimmer in deiner " + esc(g.name) + " fehlen noch " + RL.formatGeld(Math.max(0, zk - s.geld)) + ". Bis dahin bringt die Straße das Startgeld.";
        gehe("haus", "haus-grundriss", "Grundriss ansehen");
      }
      return d;
    }
    if (!liste.length && verfuegbar.length) {
      d.text = (s.geld >= verfuegbar[0].preis && frei > 0 ? "Stelle dein erstes Teammitglied ein: " : "Dein erstes Teammitglied wartet im Personalmarkt: ") + esc(verfuegbar[0].def.name) + (s.geld >= verfuegbar[0].preis && frei > 0 ? " wartet im Personalmarkt." : " für " + RL.formatGeld(verfuegbar[0].preis) + ".");
      gehe("personal", "personal-markt", "Zum Personalmarkt");
    } else if (frei === 0 && street > 0) {
      d.text = "Alle " + kap + " Betten sind belegt. Das nächste Zimmer schafft Platz für eine weitere Person.";
      if (bauplaetze > 0 && s.geld >= zk) knopf("data-zimmer='1'", zk, "Zimmer bauen · " + RL.formatGeld(zk));
      else gehe("haus", "haus-grundriss", "Grundriss ansehen");
    } else if (zimmer < g.maxRaeume && bauplaetze > 0 && s.geld >= zk) {
      d.text = (zimmer === 0 ? "Ein Zimmer bringt Platz für dein Team und volle Einnahmen." : "Ein weiteres Zimmer bringt mehr Platz und volle Einnahmen.") + " In " + esc(g.name) + " sind noch " + bauplaetze + " Bauplätze frei.";
      knopf("data-zimmer='1'", zk, "Zimmer bauen · " + RL.formatGeld(zk));
    } else if (!RL.anlageGebaut(s, "buero") && RL.gebaeudeBietet(s, "buero") && s.geld >= RL.anlageDef("buero").kosten && bauplaetze > 0) {
      d.text = "Richte ein Büro ein: erst dann kannst du Bernd den Sexshop abkaufen und Verwaltungspersonal einstellen.";
      knopf("data-anlage='buero'", RL.anlageDef("buero").kosten, "Büro einrichten · " + RL.formatGeld(RL.anlageDef("buero").kosten));
    } else if (naechste && (bauplaetze === 0 || s.geld >= naechste.kosten)) {
      d.text = (bauplaetze === 0 ? "In " + esc(g.name) + " ist kein Bauplatz mehr frei. " : "") +
        "Nächstes Gebäude: " + esc(naechste.name) + " mit " + naechste.maxRaeume + " Räumen und neuem Einkommensfaktor ×" + naechste.faktor + ".";
      if (s.geld >= naechste.kosten) knopf("data-gebaeude='" + naechste.id + "'", naechste.kosten, "" + esc(naechste.name) + " kaufen · " + RL.formatGeld(naechste.kosten));
      else gehe("haus", "haus-ausbau", "Immobilien ansehen");
    } else if (!RL.anlageGebaut(s, "buero") && s.geld >= 500) {
      d.text = "Sichere dir ein Büro, sobald du ein Geschäftshaus hast: es öffnet Verwaltung, Sekretariat und den Sexshop.";
      gehe("haus", "haus-ausbau", "Immobilien ansehen");
    } else if (frei > 0 && street > 0) {
      d.text = frei + (frei === 1 ? " freies Bett" : " freie Betten") + ", " + street + " auf der Straße – hol dein Personal ins Haus für den vollen Verdienst.";
      gehe("haus", "haus-grundriss", "Zimmer besetzen");
    } else if (naechste) {
      d.text = "Spare auf " + esc(naechste.name) + ": es fehlen noch " + RL.formatGeld(Math.max(0, naechste.kosten - s.geld)) + ".";
      gehe("haus", "haus-ausbau", "Immobilien ansehen");
    } else {
      d.text = "Höchstes Gebäude erreicht – baue Funktionsräume, Zimmer und Ausstattung weiter aus.";
      gehe("haus", "haus-ausbau", "Zum Ausbau");
    }
    return d;
  }

  function aktualisiereLeitfaden() {
    if (!e.leitfaden || !s) return;
    var d = leitfadenDaten();
    var sig = d.text + "|" + d.btnAttr + "|" + d.btnText;
    if (sig === letzterLeitfaden) return;
    letzterLeitfaden = sig;
    e.leitfaden.innerHTML = "<span class='leit-badge'>Nächster Schritt</span>" +
      "<div class='leit-text'>" + d.text + "</div>" +
      (d.btnText ? "<button type='button' class='knopf kauf klein leit-knopf' " + d.btnAttr + ">" + d.btnText + "</button>" : "");
  }

  function aktualisiereReiterPunkte() {
    if (!s || !e.reiter) return;
    var w = RL.werte(s), zimmer = Math.max(0, Math.round(zahl(s.zimmer, 0)));
    var frei = Math.max(0, Math.round(zahl(w.kapazitaet, 0)) - Math.round(zahl(w.belegt, 0)));
    var liste = RL.charakterListe(s), street = 0, i;
    for (i = 0; i < liste.length; i++) if (!liste[i].imDreh && !liste[i].imHaus) street++;
    var markt = RL.charakterMarkt(s), hireBar = false;
    for (i = 0; i < markt.length; i++) if (!markt[i].hired && markt[i].frei && markt[i].preis <= s.geld) hireBar = true;
    var naechste = RL.gebaeudeNaechste(s);
    var hausPunkt = (RL.freieBauplaetze(s) > 0 && s.geld >= RL.zimmerKosten(s) && frei === 0) ||
      (RL.gebaeudeBietet(s, "buero") && !RL.anlageGebaut(s, "buero") && s.geld >= 500 && RL.freieBauplaetze(s) > 0) ||
      (!!naechste && s.geld >= naechste.kosten) ||
      (RL.anlageGebaut(s, "buero") && s.geld >= RL.standortKosten(s));
    var personalPunkt = (frei > 0 && street > 0) || hireBar;
    var bH = e.reiter.querySelector("button[data-bereich='haus']");
    var bP = e.reiter.querySelector("button[data-bereich='personal']");
    if (bH) { if (hausPunkt) bH.setAttribute("data-punkt", "1"); else bH.removeAttribute("data-punkt"); }
    if (bP) { if (personalPunkt) bP.setAttribute("data-punkt", "1"); else bP.removeAttribute("data-punkt"); }
  }

  function teamSortieren(liste) {
    var out = liste.slice(), sort = teamSort || "standard";
    if (sort === "name") out.sort(function (a, b) { return a.def.name < b.def.name ? -1 : 1; });
    else if (sort === "stufe") out.sort(function (a, b) { return b.def.stufe - a.def.stufe || (a.def.name < b.def.name ? -1 : 1); });
    else if (sort === "level") out.sort(function (a, b) { return b.level - a.level || (a.def.name < b.def.name ? -1 : 1); });
    else if (sort === "verdienst") out.sort(function (a, b) { return b.ertrag - a.ertrag || (a.def.name < b.def.name ? -1 : 1); });
    else if (sort === "netto") out.sort(function (a, b) { return teamNetto(b) - teamNetto(a) || (a.def.name < b.def.name ? -1 : 1); });
    return out;
  }

  function teamGefiltert(liste) {
    var out = [], i, e;
    for (i = 0; i < liste.length; i++) {
      e = liste[i];
      if (teamKategorie !== "alle" && charKategorie(e.def) !== teamKategorie) continue;
      if (teamFilter !== "alle" && charStatusArt(e) !== teamFilter) continue;
      out.push(e);
    }
    return teamSortieren(out);
  }

  function entwicklungHtml(e) {
    var def = e.def, id = def.id, teile = [], i;
    var ki = RL.karriereInfo(s, id);
    if (ki && ki.naechste) {
      if (ki.naechste.frei) {
        teile.push("<div class='char-zeile karriere'><span>Nächster Rang: <b>" + esc(ki.naechste.name) +
          "</b></span><button class='knopf klein kauf' data-char-karriere='" + id + "' data-kosten='" +
          ki.naechste.kosten + "'>Befördern · " + RL.formatGeld(ki.naechste.kosten) + "</button></div>");
      } else if (!ki.naechste.erlaubt) {
        teile.push("<div class='char-zeile karriere'><span>Kein weiterer Aufstieg: keine Führungspersönlichkeit.</span></div>");
      } else {
        teile.push("<div class='char-zeile karriere'><span>Nächster Rang: <b>" + esc(ki.naechste.name) + "</b> · " +
          esc(ki.naechste.fehlt.join(" · ")) + "</span></div>");
      }
    }
    var ri = RL.rolleInfo(s, id);
    if (ri) {
      if (ri.aktiv) {
        teile.push("<div class='char-zeile karriere'><span><b class='p-rolle'>" + esc(ri.name) + "</b> · " +
          esc(ri.effekt || "") + "</span></div>");
      } else if (ri.frei) {
        teile.push("<div class='char-zeile karriere'><span>Sonderrolle: <b>" + esc(ri.name) +
          "</b></span><button class='knopf klein kauf' data-char-rolle='" + id + "' data-kosten='" + ri.kosten +
          "'>" + esc(ri.name) + " · " + RL.formatGeld(ri.kosten) + "</button></div>");
      } else {
        teile.push("<div class='char-zeile karriere'><span>Sonderrolle: <b>" + esc(ri.name) + "</b> · " +
          esc(ri.fehlt.join(" · ")) + "</span></div>");
      }
    }
    var lvlKosten = RL.charakterLevelKosten(s, id);
    teile.push("<div class='char-zeile'><span>Level <b>" + e.level + " / " + RL.CHARAKTERE_MAX +
      "</b> · Spezialität wirkt ab Level 2</span>");
    if (e.level >= RL.CHARAKTERE_MAX) teile.push("<em class='p-up-aktiv'>MAX</em>");
    else teile.push("<button class='knopf klein kauf' data-char-level='" + id + "' data-kosten='" + lvlKosten +
      "'>Level " + (e.level + 1) + " · " + RL.formatGeld(lvlKosten) + "</button>");
    teile.push("</div>");
    teile.push("<div class='char-ups'>");
    for (i = 0; i < RL.CHARAKTER_UPGRADES.length; i++) {
      var up = RL.CHARAKTER_UPGRADES[i];
      var aktiv = RL.charakterUpgradeGekauft(s, id, up.id);
      var ok = e.level >= up.ab;
      var kosten = RL.charakterUpgradeKosten(s, id, up.id);
      teile.push("<div class='char-up" + (aktiv ? " aktiv" : "") + (!aktiv && !ok ? " gesperrt" : "") + "'>" +
        "<b>" + esc(up.name) + "</b><small>ab Level " + up.ab + " · " + esc(up.text) + "</small>");
      if (aktiv) teile.push("<em class='p-up-aktiv'>AKTIV</em>");
      else if (!ok) teile.push("<em class='p-up-gesperrt'>Level " + up.ab + " fehlt</em>");
      else teile.push("<button class='knopf klein kauf' data-char-up='" + id + ":" + up.id + "' data-kosten='" +
        kosten + "'>" + RL.formatGeld(kosten) + "</button>");
      teile.push("</div>");
    }
    teile.push("</div>");
    return teile.join("");
  }

  function charTeamKarte(e, frei, freiRaumName) {
    var def = e.def, id = def.id, lvl = e.level;
    var eigDef = RL.eigenschaftDef(def);
    var art = charStatusArt(e);
    var raumName = e.imHaus ? (raumBezeichnung(e.raum) || "Im Zimmer") : "";
    var statusText = art === "dreh" ? ("Im " + charakterBeschaeftigungName(id)) : (art === "haus" ? raumName : "Auf der Straße");
    var netto = teamNetto(e);
    var drehRest = e.imDreh ? charakterDrehRest(id) : 0;
    var strasseSatz = Math.round(e.stunde * RL.STRASSE_ANTEIL * 100) / 100;
    var teile = [];
    teile.push("<article class='karte char-karte team-karte status-" + art +
      "' data-char-karte='" + esc(id) + "'>");
    teile.push("<div class='team-kopf'>" + portraitHtmlFuer(def, "p-avatar-gross") +
      "<div class='p-ident'><div class='k-name'>" + esc(def.name) +
      (e.rang > 0 ? " <span class='p-rang'>" + esc(e.rangName) + "</span>" : "") + "</div>" +
      "<span class='k-rolle'>" + esc(def.rolle) + " · " + esc(kategorieName(charKategorie(def))) + "</span>" +
      "<span class='char-tag'>Gäste: " + esc(RL.charakterTagText(def)) + "</span>" +
      "<div class='char-badges'><span class='p-level'>LV " + lvl + "</span>" +
      (e.rolle ? "<span class='p-rolle-pill'>" + esc(e.rolle) + "</span>" : "") +
      (def.eigName ? "<span class='eig-pill'>" + esc(def.eigName) + "</span>" : "") + "</div></div>" +
      "<span class='status-pill status-" + art + "'>" + esc(statusText) + "</span></div>");
    teile.push("<div class='char-kennzahlen'>" +
      "<div><span>Zimmer</span><b>" + RL.formatGeld(e.stunde) + "/h</b></div>" +
      "<div><span>Straße</span><b>" + RL.formatGeld(strasseSatz) + "/h</b></div>" +
      "<div><span>Gage</span><b>−" + RL.formatGeld(e.gage) + "/h</b></div>" +
      "<div><span>Netto</span><b class='" + (netto < 0 ? "minus" : "plus") + "'>" +
      (netto < 0 ? "−" : "+") + RL.formatGeld(Math.abs(netto)) + "/h</b></div></div>");
    if (def.eigName) {
      teile.push("<div class='char-eig-kurz'><b>" + esc(def.eigName) + "</b><span>" +
        esc(RL.eigenschaftText(def)) + "</span></div>");
    }
    if (e.imDreh) {
      teile.push("<div class='k-sperre char-hinweis-linie'>Im " + esc(charakterBeschaeftigungName(id)) + " · noch <b data-char-dreh-rest='" + esc(id) +
        "'>" + RL.formatDauer(drehRest / 1000) + "</b> · vorübergehend nicht verfügbar" +
        (e.imHaus ? " · Bett bleibt reserviert" : "") + "</div>");
    } else if (e.imHaus) {
      teile.push("<div class='char-hinweis-linie gut'>Arbeitet in <b>" + esc(raumName) +
        "</b> · voller Satz 100 %</div>");
    } else if (frei > 0) {
      teile.push("<div class='char-hinweis-linie gut'>Ein Bett ist frei: <b>" + esc(freiRaumName || "Zimmer") +
        "</b> · hier einziehen für +" + RL.formatGeld(e.stunde - e.ertrag) + "/h</div>");
    } else {
      teile.push("<div class='char-hinweis-linie'>Kein Bett frei (" + Math.round(zahl(RL.werte(s).kapazitaet, 0)) +
        " Plätze belegt). Nächstes Zimmer: " + RL.formatGeld(RL.zimmerKosten(s)) + ".</div>");
    }
    teile.push("<div class='k-kauf char-aktionen'>");
    if (e.imDreh) {
      teile.push("<button class='knopf klein' type='button' disabled>Beschäftigt · nicht verfügbar</button>");
    } else if (e.imHaus) {
      teile.push("<button class='knopf' type='button' data-char-strasse='" + id +
        "'>Aus dem Zimmer entfernen · auf die Straße</button>");
      teile.push("<small class='char-aktion-hinweis'>Danach Straßensatz: −" + RL.formatGeld(e.stunde - strasseSatz) + "/h</small>");
    } else if (frei > 0) {
      teile.push("<button class='knopf kauf' type='button' data-char-zimmer='" + id + "'>In " +
        esc(freiRaumName || "Zimmer") + " holen · +" + RL.formatGeld(e.stunde - e.ertrag) + "/h</button>");
    } else {
      teile.push("<button class='knopf' type='button' disabled>Kein Bett frei</button>");
      teile.push("<button class='knopf klein' type='button' data-gehe='haus' data-ziel='haus-grundriss'>Zum Grundriss</button>");
    }
    teile.push("</div>");
    teile.push("<details class='akte' data-akte='char:" + esc(id) + "'><summary>Personalakte · Eigenschaften, Entwicklung &amp; Werte</summary>");
    teile.push("<p class='k-text'>" + esc(def.text) + "</p>");
    if (def.eigName) {
      teile.push("<div class='char-eig'><b>" + esc(def.eigName) + "</b><span>" + esc(RL.eigenschaftText(def)) + "</span></div>");
      if (eigDef && eigDef.nachteil) teile.push("<p class='char-macke'>" + esc(eigDef.nachteil) + "</p>");
      if (def.zitat) teile.push("<p class='char-zitat'>„" + esc(def.zitat) + "“</p>");
    }
    teile.push("<div class='char-daten'>" +
      "<span>Zimmer <b>" + RL.formatGeld(e.stunde) + "/h</b></span>" +
      "<span>Straße <b>" + RL.formatGeld(strasseSatz) + "/h</b></span>" +
      "<span>Gage <b>" + RL.formatGeld(e.gage) + "/h</b></span>" +
      "<span>Filmtalent <b>" + RL.filmTalentWert(def, lvl, RL.filmErfahrung(s, id), e.rang || 0) + "</b></span>" +
      "<span>Spezialität <b>" + esc(def.artName) + "</b></span></div>");
    teile.push(entwicklungHtml(e));
    teile.push("</details></article>");
    return teile.join("");
  }

  function charMarktKarte(e, freiBettName, tausch) {
    var def = e.def, id = def.id;
    var gesperrt = !e.hired && e.fehlt && e.fehlt.length > 0;
    var tauschMoeglich = !gesperrt && !freiBettName && tausch && e.stunde > tausch.stunde;
    var eigDef = RL.eigenschaftDef(def);
    var mw = marktWert(e);
    var strasseSatz = Math.round(zahl(e.stunde, 0) * RL.STRASSE_ANTEIL * 100) / 100;
    var bereichName = e.bereich ? RL.anlageDef(e.bereich).name : "";
    var teile = [];
    teile.push("<article class='karte char-karte markt-karte" + (gesperrt ? " gesperrt" : "") + "' data-char-karte='" + esc(id) + "'>");
    teile.push("<div class='team-kopf'>" + portraitHtmlFuer(def, "p-avatar-gross") +
      "<div class='p-ident'><div class='k-name'>" + esc(def.name) + "</div>" +
      "<span class='k-rolle'>" + esc(def.rolle) + " · " + esc(kategorieName(charKategorie(def))) + "</span>" +
      "<span class='char-tag'>Gäste: " + esc(RL.charakterTagText(def)) + "</span>" +
      "<div class='char-badges'>" +
      (bereichName ? "<span class='stufe-pill'>" + esc(bereichName) + "</span>" : "") +
      (def.eigName ? "<span class='eig-pill'>" + esc(def.eigName) + "</span>" : "") + "</div></div>" +
      "<span class='preis-pill'>" + RL.formatGeld(e.preis) + "</span></div>");
    teile.push("<div class='char-kennzahlen'>" +
      "<div><span>Zimmer</span><b>" + RL.formatGeld(e.stunde) + "/h</b></div>" +
      "<div><span>Straße</span><b>" + RL.formatGeld(strasseSatz) + "/h</b></div>" +
      "<div><span>Gage</span><b>−" + RL.formatGeld(e.gage) + "/h</b></div>" +
      "<div><span>Netto Zimmer</span><b class='plus'>+" + RL.formatGeld(mw.netto) + "/h</b></div></div>");
    if (def.eigName) {
      teile.push("<div class='char-eig-kurz'><b>" + esc(def.eigName) + "</b><span>" +
        esc(RL.eigenschaftText(def)) + "</span></div>");
    }
    teile.push("<div class='markt-meta'><span>Filmtalent <b>" + mw.film + "</b></span>" +
      "<span>Amortisation <b>" + (isFinite(mw.amort) ? RL.formatDauer(mw.amort * 3600) : "—") + "</b></span></div>");
    if (gesperrt) {
      teile.push("<div class='k-sperre'><b>Noch gesperrt:</b> " + esc(e.fehlt.join(" · ")) + "</div>");
      teile.push("<div class='k-kauf'><button class='knopf kauf gross' type='button' disabled>Gesperrt</button></div>");
    } else {
      var einstieg = freiBettName
        ? "Zimmer frei: zieht direkt in " + esc(freiBettName) + " ein."
        : (tauschMoeglich ? "Kein Bett frei: " + esc(tausch.name) + " wechselt auf die Straße, die Neue übernimmt das Bett."
          : "Kein Bett frei: arbeitet zuerst auf der Straße.");
      teile.push("<div class='markt-einstieg'>" + einstieg + "</div>");
      if (tauschMoeglich) {
        teile.push("<div class='k-kauf'><button class='knopf kauf gross' type='button' data-char-tausch='" + id +
          "' data-kosten='" + e.preis + "'>Tauschen gegen " + esc(tausch.name) + " · " + RL.formatGeld(e.preis) + "</button>" +
          "<button class='knopf klein' type='button' data-char-hire='" + id + "' data-kosten='" + e.preis +
          "'>Nur auf die Straße einstellen · " + RL.formatGeld(e.preis) + "</button></div>");
      } else {
        teile.push("<div class='k-kauf'><button class='knopf kauf gross' type='button' data-char-hire='" + id +
          "' data-kosten='" + e.preis + "'>Einstellen · " + RL.formatGeld(e.preis) + "</button></div>");
      }
    }
    teile.push("<details class='akte' data-akte='char:" + esc(id) + "'><summary>Personalakte · Beschreibung &amp; Eigenschaften</summary>");
    teile.push("<p class='k-text'>" + esc(def.text) + "</p>");
    if (def.eigName) {
      teile.push("<div class='char-eig'><b>" + esc(def.eigName) + "</b><span>" + esc(RL.eigenschaftText(def)) + "</span></div>");
      if (eigDef && eigDef.nachteil) teile.push("<p class='char-macke'>" + esc(eigDef.nachteil) + "</p>");
      if (def.zitat) teile.push("<p class='char-zitat'>„" + esc(def.zitat) + "“</p>");
    }
    teile.push("<div class='char-daten'>" +
      "<span>Zimmer <b>" + RL.formatGeld(e.stunde) + "/h</b></span>" +
      "<span>Straße <b>" + RL.formatGeld(strasseSatz) + "/h</b></span>" +
      "<span>Gage <b>" + RL.formatGeld(e.gage) + "/h</b></span>" +
      "<span>Filmtalent <b>" + mw.film + "</b></span>" +
      "<span>Spezialität <b>" + esc(def.artName) + "</b></span></div>");
    teile.push("</details></article>");
    return teile.join("");
  }

  function raumPickerHtml(room, liste) {
    var kandidaten = [], i, e;
    for (i = 0; i < liste.length; i++) {
      e = liste[i];
      if (e.imDreh) continue;
      if (e.imHaus && e.raum === room.id) continue;
      kandidaten.push(e);
    }
    var teile = ["<div class='raum-picker'>"];
    teile.push("<div class='raum-picker-kopf'><b>Wer zieht in " + esc(room.name) + "?</b>" +
      "<button class='knopf klein' type='button' data-raum-zu='1'>Abbrechen</button></div>");
    if (!liste.length) {
      teile.push("<p class='raum-picker-leer'>Noch niemand eingestellt. Stelle zuerst im Personalmarkt jemanden ein.</p>");
      teile.push("<button class='knopf kauf klein' type='button' data-gehe='personal' data-ziel='personal-markt'>Zum Personalmarkt</button>");
    } else if (!kandidaten.length) {
      teile.push("<p class='raum-picker-leer'>Alle Mitarbeiter sind gerade beschäftigt oder schon in diesem Raum.</p>");
    } else {
      teile.push("<div class='raum-kandidaten'>");
      for (i = 0; i < kandidaten.length; i++) {
        e = kandidaten[i];
        var akt = e.imHaus ? (raumBezeichnung(e.raum) || "anderem Zimmer") : "Straße";
        var gewinn = e.imHaus ? 0 : e.stunde - e.ertrag;
        teile.push("<button type='button' class='raum-kandidat' data-char-raum='" + esc(e.def.id) + "|" + esc(room.id) + "'>" +
          portraitHtmlFuer(e.def, "p-avatar-mini") +
          "<span class='rk-text'><b>" + esc(e.def.name) + "</b><small>" + esc(e.def.rolle) + " · aktuell " + esc(akt) + "</small></span>" +
          "<span class='rk-ziel'>" + (e.imHaus ? "Wechseln" : "Einziehen · +" + RL.formatGeld(gewinn) + "/h") + "</span></button>");
      }
      teile.push("</div>");
    }
    teile.push("</div>");
    return teile.join("");
  }

  function hausAusstattungNamen() {
    var namen = [];
    for (var i = 0; i < RL.UPGRADES.length; i++) {
      var u = RL.UPGRADES[i];
      if (s.upgrades[u.id] && u.art !== "studio") namen.push(u.name);
    }
    return namen;
  }

  function raumKarte(room, occupant, liste, ausstattung) {
    var istZimmer = room.art === "zimmer";
    var teile = [];
    var zustand = occupant ? (occupant.imDreh ? "dreh" : "belegt") : "frei";
    teile.push("<article class='raum-karte comic-panel zustand-" + zustand + "' data-raum-karte='" + esc(room.id) + "' id='raum-" + esc(room.id) + "'>");
    teile.push("<div class='raum-kopf'><span class='raum-label'>" + (istZimmer ? "ZIMMER " + room.nr : "ZUSATZSTANDORT " + room.nr) + "</span>" +
      "<span class='raum-status status-" + zustand + "'>" + (zustand === "belegt" ? "BELEGT" : (zustand === "dreh" ? "IM DREH" : "FREI")) + "</span></div>");
    teile.push("<div class='raum-funktion'><b>" + (istZimmer ? "Eigenes Arbeitszimmer" : "Außenstelle") + "</b><span>" +
      (istZimmer ? "1 Bett · voller Satz 100 %" : "1 Bett · +5 % Einnahmen für alle") + "</span></div>");
    if (occupant) {
      var def = occupant.def, id = def.id;
      var drehRest = occupant.imDreh ? charakterDrehRest(id) : 0;
      var netto = occupant.imDreh ? -occupant.gage : occupant.stunde - occupant.gage;
      teile.push("<div class='raum-person'>" + portraitHtmlFuer(def, "p-avatar-raum") +
        "<div class='raum-person-text'><b>" + esc(def.name) + "</b><span>" + esc(def.rolle) + " · LV " + occupant.level + "</span>" +
        "<em class='" + (netto < 0 ? "minus" : "plus") + "'>" + (occupant.imDreh ? "Im Dreh · Gage −" : "Netto +") +
        RL.formatGeld(Math.abs(netto)) + "/h</em></div></div>");
      teile.push("<div class='raum-werte'><span>Zimmer <b>" + RL.formatGeld(occupant.stunde) + "/h</b></span>" +
        "<span>Straße <b>" + RL.formatGeld(Math.round(occupant.stunde * RL.STRASSE_ANTEIL * 100) / 100) + "/h</b></span>" +
        "<span>Gage <b>" + RL.formatGeld(occupant.gage) + "/h</b></span></div>");
      if (occupant.imDreh) {
        teile.push("<div class='raum-dreh'>Im " + esc(charakterBeschaeftigungName(id)) + " · noch <b data-char-dreh-rest='" + esc(id) + "'>" +
          RL.formatDauer(drehRest / 1000) + "</b> · das Bett bleibt reserviert.</div>");
      } else {
        teile.push("<div class='k-kauf raum-aktion'><button class='knopf klein' type='button' data-char-strasse='" + id +
          "'>Aus dem Zimmer entfernen</button></div>");
      }
    } else {
      teile.push("<div class='raum-person raum-leer'><span class='raum-frei-symbol' aria-hidden='true'>🛏️</span>" +
        "<div class='raum-person-text'><b>Freies Bett</b><span>Wartet auf Personal aus deinem Team.</span></div></div>");
      teile.push("<div class='k-kauf raum-aktion'><button class='knopf kauf' type='button' data-raum-oeffnen='" + esc(room.id) +
        "'>Person einziehen lassen</button></div>");
      if (raumPicker === room.id) teile.push(raumPickerHtml(room, liste));
    }
    var chips = [];
    var anzeige = ausstattung.slice(0, 3);
    if (!anzeige.length) chips.push("<span class='ausstattung-chip basis'>Basis-Ausstattung</span>");
    else for (var a = 0; a < anzeige.length; a++) chips.push("<span class='ausstattung-chip'>" + esc(anzeige[a]) + "</span>");
    if (ausstattung.length > 3) chips.push("<span class='ausstattung-chip mehr'>+" + (ausstattung.length - 3) + " weitere</span>");
    teile.push("<div class='raum-ausstattung'><span>Haus-Ausstattung</span><div class='chips'>" + chips.join("") + "</div></div>");
    teile.push("</article>");
    return teile.join("");
  }

  function hausRaumOeffnen(id) {
    if (!RL.hausRaumDef || !RL.hausRaumDef(id)) return;
    hausRaumDialog = id;
    hausRaumFokus = document.activeElement;
    hausRaumDialogZeichnen();
  }

  function hausRaumSchliessen() {
    hausRaumDialog = "";
    if (e.hausRaumSchleier) e.hausRaumSchleier.hidden = true;
    var ziel = hausRaumFokus;
    hausRaumFokus = null;
    if (ziel && document.body.contains(ziel) && ziel.focus) {
      try { ziel.focus({ preventScroll: true }); } catch (fokusFehler) { ziel.focus(); }
    }
  }

  function hausRaumDialogZeichnen() {
    if (!e.hausRaumInhalt || !e.hausRaumSchleier) return;
    var def = RL.hausRaumDef ? RL.hausRaumDef(hausRaumDialog) : null;
    if (!def) { hausRaumSchliessen(); return; }
    var frei = RL.hausRaumFrei(s, def.id);
    var html = "";
    if (frei) {
      html += "<p class='hr-marke frei'>FREIGESCHALTET</p><h2 id='hausRaumTitel'>" + esc(def.name) + "</h2>" +
        "<p class='hr-text'>" + esc(def.text || "") + "</p>" +
        (def.effekt ? "<p class='hr-effekt'><b>Im Gästeabend:</b> " + esc(def.effekt) + "</p>" : "");
      if (def.id === "zimmer-1") html += "<button type='button' class='knopf kauf' data-haus-raum-ziel='raum-zimmer-1'>Zum Zimmer im Grundriss</button>";
      else if (def.id === "buero") html += "<button type='button' class='knopf kauf' data-haus-raum-ziel='anlage-buero'>Zum Büro im Grundriss</button>";
      html += "<button type='button' class='knopf klein' data-haus-raum-zu='1'>Schließen</button>";
    } else {
      var fehlt = RL.hausRaumFehlt(s, def.id);
      var zuWenig = s.geld + 1e-9 < def.kosten;
      html += "<p class='hr-marke gesperrt'>GESPERRT</p><h2 id='hausRaumTitel'>" + esc(def.name) + "</h2>" +
        "<p class='hr-text'>" + esc(def.text || "") + "</p>" +
        (def.effekt ? "<p class='hr-effekt'><b>Im Gästeabend:</b> " + esc(def.effekt) + "</p>" : "") +
        "<p class='hr-kosten'><span>Kosten</span><b>" + RL.formatGeld(def.kosten) + "</b></p>";
      if (fehlt.length) html += "<p class='hr-fehlt'><b>Es fehlt noch:</b> " + esc(fehlt.join(" · ")) + "</p>";
      if (zuWenig) html += "<p class='hr-fehlt'>In der Kasse fehlen <b>" + RL.formatGeld(def.kosten - s.geld) + "</b>.</p>";
      html += "<button type='button' class='knopf kauf' data-haus-raum-kaufen='" + esc(def.id) + "'" + ((fehlt.length || zuWenig) ? " disabled" : "") + ">Freischalten · " + RL.formatGeld(def.kosten) + "</button>" +
        "<button type='button' class='knopf klein' data-haus-raum-zu='1'>Schließen</button>";
    }
    e.hausRaumInhalt.innerHTML = html;
    e.hausRaumSchleier.hidden = false;
    if (e.hausRaumBox && e.hausRaumBox.focus) {
      try { e.hausRaumBox.focus({ preventScroll: true }); } catch (fokusFehler) { e.hausRaumBox.focus(); }
      setTimeout(function () {
        if (hausRaumDialog && e.hausRaumBox && document.activeElement !== e.hausRaumBox) {
          try { e.hausRaumBox.focus({ preventScroll: true }); } catch (fokusFehler2) { e.hausRaumBox.focus(); }
        }
      }, 0);
    }
  }

  function baueHaus() {
    var w = RL.werte(s);
    var zimmer = Math.max(0, Math.round(zahl(s.zimmer, 0)));
    var standorte = Math.max(0, Math.round(zahl(s.standorte, 0)));
    var kap = Math.max(0, Math.round(zahl(w.kapazitaet, 0)));
    var belegt = Math.max(0, Math.round(zahl(w.belegt, 0)));
    var frei = Math.max(0, kap - belegt);
    var liste = RL.charakterListe(s);
    var raeume = RL.raumListe ? RL.raumListe(s) : [];
    var belegung = {}, i;
    for (i = 0; i < liste.length; i++) if (liste[i].imHaus && liste[i].raum) belegung[liste[i].raum] = liste[i];
    var street = 0;
    for (i = 0; i < liste.length; i++) if (!liste[i].imDreh && !liste[i].imHaus) street++;
    var geb = RL.gebaeudeAktuell(s);
    var naechste = RL.gebaeudeNaechste(s);
    var zk = RL.zimmerKosten(s), stk = RL.standortKosten(s);
    var maxR = RL.maxRaeume(s), bauplaetze = RL.freieBauplaetze(s), anlagenN = RL.anlagenAnzahl(s);
    var ausstattung = hausAusstattungNamen();
    var bild = geb.bild;
    var eigenesHaus = RL.gebaeudeIndex(s) >= 0;
    var teile = [];
    teile.push("<div class='ux-sec' data-ux-sec='haus'>");

    /* Hausansicht: breiter Querschnitt als Innenansicht des eigenen Hauses.
       Die Raumflächen liegen prozentgenau über dem Bild; gesperrte Räume
       tragen eine Überlagerung, freigeschaltete nur eine unsichtbare Fläche. */
    if (eigenesHaus) {
      var raumTeile = [];
      var bildRaeume = RL.HAUS_RAEUME || [];
      for (var hr = 0; hr < bildRaeume.length; hr++) {
        var rd = bildRaeume[hr], rbox = rd.bereich;
        var rfrei = RL.hausRaumFrei(s, rd.id);
        var rstyle = "left:" + rbox.x + "%;top:" + rbox.y + "%;width:" + rbox.w + "%;height:" + rbox.h + "%";
        if (rfrei) {
          raumTeile.push("<button type='button' class='haus-raum frei' data-haus-raum='" + esc(rd.id) + "' style='" + rstyle + "' aria-label='" + esc(rd.name + " – freigeschaltet") + "'></button>");
        } else {
          raumTeile.push("<button type='button' class='haus-raum gesperrt' data-haus-raum='" + esc(rd.id) + "' style='" + rstyle + "' aria-label='" + esc(rd.name + " – gesperrt") + "'>" +
            "<span class='haus-raum-schloss' aria-hidden='true'>🔒</span><span class='haus-raum-name'>" + esc(rd.name) + "</span><span class='haus-raum-hinweis'>Noch gesperrt</span></button>");
        }
      }
      teile.push("<figure class='haus-ansicht'><div class='haus-ansicht-buehne'><img class='haus-ansicht-bild' src='bilder/haus-querschnitt.png' width='1672' height='941' decoding='async' alt='Querschnitt des Hauses: Dachgeschoss mit Schlafzimmer, mittlere Etage mit drei Räumen, Erdgeschoss mit drei Räumen'>" +
        "<div class='haus-raeume' role='group' aria-label='Räume im Haus'>" + raumTeile.join("") + "</div></div></figure>");
    }

    /* Gebäudeübersicht */
    teile.push("<section class='haus-hero comic-panel" + (eigenesHaus ? " ohne-bild" : "") + "'>");
    teile.push("<div class='haus-hero-text'><span class='eyebrow'>DEIN BETRIEB</span><h1>" + esc(geb.name) + "</h1>" +
      "<div class='stufen-marke'><b>" + maxR + " Räume</b><span>Einnahmen ×" + zahlKurz(geb.faktor) + " · " +
      (bauplaetze > 0 ? bauplaetze + " Bauplätze frei" : "alle Bauplätze belegt") + "</span></div>" +
      "<p>" + esc(geb.text) + "</p>");
    teile.push("<div class='haus-zahlen'>" +
      "<div><span>Zimmer</span><b>" + zimmer + " / " + maxR + "</b></div>" +
      "<div><span>Funktionsräume</span><b>" + anlagenN + "</b></div>" +
      "<div><span>Betten belegt</span><b>" + belegt + " / " + kap + "</b></div>" +
      "<div><span>Einnahmen</span><b>" + RL.formatGeld(w.proStunde) + "/h</b></div></div>");
    if (frei > 0 && street > 0) {
      teile.push("<div class='haus-callout'><span><b>" + frei + (frei === 1 ? " Bett" : " Betten") + " frei</b> · " + street +
        " Personen arbeiten auf der Straße. Hol sie ins Haus für den vollen Satz.</span>" +
        "<button type='button' class='knopf kauf klein' data-gehe='personal' data-team-filter='strasse'>Zur Straßen-Crew</button></div>");
    } else if (bauplaetze === 0 && naechste) {
      teile.push("<div class='haus-callout ruhig'><span><b>Alle " + maxR + " Bauplätze in " + esc(geb.name) + " sind belegt.</b> " +
        "Mehr Platz gibt es nur in einem größeren Gebäude: " + esc(naechste.name) + ".</span>" +
        "<button type='button' class='knopf kauf klein' data-gehe='haus' data-ziel='haus-ausbau'>Immobilien ansehen</button></div>");
    } else if (bauplaetze > 0 && frei === 0 && s.geld >= zk) {
      teile.push("<div class='haus-callout ruhig'><span><b>Alle " + kap + " Betten belegt.</b> Das nächste Zimmer schafft Platz für +1 Person.</span>" +
        "<button type='button' class='knopf kauf klein' data-zimmer='1' data-kosten='" + zk + "'>Zimmer · " + RL.formatGeld(zk) + "</button></div>");
    }
    teile.push("<div class='haus-sprung'><a href='#haus-grundriss'>Grundriss &amp; Räume</a><a href='#haus-ausbau'>Immobilien &amp; Ausbau</a><a href='#haus-auftraege'>Aufträge</a></div></div>");
    if (!eigenesHaus) {
      teile.push("<div class='haus-hero-bild'><div class='haus-bildrahmen'>" +
        (window.RG ? (zimmer < 1 && !anlagenN ? RG.strasse(0) : RG.bordell(bild)) : "") + "</div>" +
        "<span class='haus-bild-badge'>" + esc(geb.kurz) + " · " + esc(geb.maxRaeume + " Räume") + "</span></div>");
    }
    teile.push("</section>");

    /* Grundriss & Räume */
    teile.push("<section id='haus-grundriss' class='haus-sektion'>");
    teile.push("<div class='sektions-kopf'><div><span class='eyebrow'>GRUNDRISS</span><h2>Räume &amp; Belegung</h2></div>" +
      "<div class='sektions-summe'><b>" + belegt + " / " + kap + "</b> belegt · <b>" + frei + "</b> frei · <b>" + bauplaetze + "</b> Bauplätze frei</div></div>");
    teile.push("<div class='belegungs-balken'><i style='width:" + Math.min(100, Math.round(belegt / Math.max(1, kap) * 100)) + "%'></i></div>");
    if (!raeume.length && !anlagenN) {
      teile.push("<article class='karte raum-leer-karte'><span class='raum-frei-symbol' aria-hidden='true'>🏠</span>" +
        "<div><h3>Noch kein Zimmer</h3><p>Mit dem ersten Zimmer bekommst du einen eigenen Arbeitsplatz und ein Bett für Personal.</p>" +
        "<button type='button' class='knopf kauf' data-zimmer='1' data-kosten='" + zk + "'>Erstes Zimmer bauen · " + RL.formatGeld(zk) + "</button></div></article>");
    } else {
      var sichtbar = raeume, versteckt = 0;
      if (!raeumeAlle && raeume.length > 6) { versteckt = raeume.length - 6; sichtbar = raeume.slice(0, 6); }
      var zimmerR = [], standortR = [];
      for (i = 0; i < sichtbar.length; i++) (sichtbar[i].art === "zimmer" ? zimmerR : standortR).push(sichtbar[i]);
      function raumGruppe(titel, hinweis, listeR) {
        if (!listeR.length) return "";
        var t = ["<div class='raum-gruppe'><h3>" + titel + " <span>" + hinweis + "</span></h3><div class='raum-grid'>"];
        for (var j = 0; j < listeR.length; j++) t.push(raumKarte(listeR[j], belegung[listeR[j].id] || null, liste, ausstattung));
        t.push("</div></div>");
        return t.join("");
      }
      teile.push(raumGruppe("Zimmer", zimmerR.length + " eigene Arbeitszimmer", zimmerR));
      teile.push(raumGruppe("Zusatzstandorte", standortR.length + " Außenstellen mit je +5 % Einnahmen", standortR));
      if (versteckt > 0) {
        teile.push("<div class='mehr-zeile'><button type='button' class='knopf klein' data-raeume-mehr='1'>Alle " + raeume.length + " Räume anzeigen (+" + versteckt + ")</button></div>");
      } else if (raeume.length > 6) {
        teile.push("<div class='mehr-zeile'><button type='button' class='knopf klein' data-raeume-weniger='1'>Weniger Räume anzeigen</button></div>");
      }
    }

    /* Funktionsräume: echte Räume im Grundriss, keine unsichtbaren Menüs. */
    teile.push("<div class='raum-gruppe anlagen-gruppe'><h3>Funktionsräume <span>" + anlagenN +
      " / " + RL.ANLAGEN.length + " eingerichtet · " + bauplaetze + " Bauplätze frei</span></h3><div class='raum-grid'>");
    for (i = 0; i < RL.ANLAGEN.length; i++) {
      var an = RL.ANLAGEN[i], gebaut = RL.anlageGebaut(s, an.id), bietet = RL.gebaeudeBietet(s, an.id);
      if (gebaut) {
        teile.push("<article class='karte anlage-karte fertig' id='anlage-" + esc(an.id) + "'><div class='k-kopf'><div><div class='k-name'>" + an.icon + " " + esc(an.name) +
          "</div><span class='k-rolle'>" + esc(an.wirkung) + "</span></div><span class='k-badge'>EINGERICHTET</span></div>" +
          "<p class='k-text'>" + esc(an.text) + "</p></article>");
      } else if (!bietet) {
        var bMit = RL.gebaeudeNaechsteMit(s, an.id);
        teile.push("<article class='karte anlage-karte gesperrt' id='anlage-" + esc(an.id) + "'><div class='k-kopf'><div><div class='k-name'>" + an.icon + " " + esc(an.name) +
          "</div><span class='k-rolle'>" + esc(an.wirkung) + "</span></div><span class='k-badge aus'>GEBÄUDE FEHLT</span></div>" +
          "<p class='k-text'>" + esc(an.text) + "</p><div class='k-sperre'>Dafür braucht dein Betrieb ein passendes Gebäude" +
          (bMit ? ": " + esc(bMit.name) + "." : ".") + "</div></article>");
      } else {
        var anFehlt = RL.anlageFehlt(s, an.id), anOffen = !anFehlt.length;
        teile.push("<article class='karte anlage-karte" + (anOffen ? "" : " gesperrt") + "' id='anlage-" + esc(an.id) + "'><div class='k-kopf'><div><div class='k-name'>" + an.icon + " " + esc(an.name) +
          "</div><span class='k-rolle'>" + esc(an.wirkung) + "</span></div><span class='k-badge" + (anOffen ? "" : " aus") + "'>" +
          (anOffen ? RL.formatGeld(an.kosten) : "GESPERRT") + "</span></div>" +
          "<p class='k-text'>" + esc(an.text) + "</p>");
        if (anOffen) teile.push("<div class='k-kauf'><button type='button' class='knopf kauf' data-anlage='" + an.id +
          "' data-kosten='" + an.kosten + "'>" + esc(an.name) + " einrichten · " + RL.formatGeld(an.kosten) + "</button></div>");
        else teile.push("<div class='k-sperre'>Es fehlt noch: " + esc(anFehlt.join(" · ")) + ".</div>");
        teile.push("</article>");
      }
    }
    teile.push("</div></div>");

    teile.push("<div class='bau-optionen'>");
    teile.push("<article class='karte bau-karte'><span class='bau-symbol' aria-hidden='true'>🛏️</span><div class='bau-text'>" +
      "<span class='eyebrow'>NÄCHSTES ZIMMER</span><h3>Zimmer " + (zimmer + 1) + " bauen</h3>" +
      "<p>+1 Bett im Haus. Wer hier wohnt, verdient den vollen Satz statt 35 % auf der Straße.</p>" +
      "<div class='bau-meta'><span>Kosten <b>" + RL.formatGeld(zk) + "</b></span><span>Platz <b>" + bauplaetze + " Bauplätze frei</b></span></div>" +
      "<small class='bau-hinweis'>" + (bauplaetze > 0 ? "Voraussetzung: ein freier Bauplatz in " + esc(geb.name) + "."
        : "Kein Bauplatz mehr frei in " + esc(geb.name) + " – dafür brauchst du ein größeres Gebäude.") + "</small></div>" +
      (bauplaetze > 0 ? "<button type='button' class='knopf kauf' data-zimmer='1' data-kosten='" + zk + "'>Zimmer bauen · " + RL.formatGeld(zk) + "</button>"
        : "<button type='button' class='knopf' disabled>Kein Bauplatz frei</button>") + "</article>");
    teile.push("<article class='karte bau-karte'><span class='bau-symbol' aria-hidden='true'>🏙️</span><div class='bau-text'>" +
      "<span class='eyebrow'>NÄCHSTER ZUSATZSTANDORT</span><h3>Außenstelle " + (standorte + 1) + " eröffnen</h3>" +
      "<p>+1 Bett und dauerhaft +5 % Einnahmen für dein ganzes Haus (aktuell ×" + zahlKurz(w.standortFaktor) + ").</p>" +
      "<div class='bau-meta'><span>Kosten <b>" + RL.formatGeld(stk) + "</b></span><span>Platz <b>+1 Bett</b></span></div>" +
      "<small class='bau-hinweis'>Voraussetzung: ein eingerichtetes Büro.</small></div>" +
      (RL.anlageGebaut(s, "buero") ?
        "<button type='button' class='knopf kauf' data-standort='1' data-kosten='" + stk + "'>Standort eröffnen · " + RL.formatGeld(stk) + "</button>" :
        "<button type='button' class='knopf' disabled>Büro nötig</button>") + "</article>");
    teile.push("</div></section>");

    /* Immobilien & Ausbau */
    teile.push("<section id='haus-ausbau' class='haus-sektion'>");
    teile.push("<div class='sektions-kopf'><div><span class='eyebrow'>IMMOBILIEN</span><h2>So wächst dein Betrieb</h2></div>" +
      "<div class='sektions-summe'><b>" + esc(geb.kurz) + "</b> · ×" + zahlKurz(geb.faktor) + " · " + maxR + " Räume" +
      (geb.programm ? " · Hausprogramm: " + esc(geb.programm) : "") + "</div></div>");
    teile.push("<div class='ausbau-buehne comic-panel'>");
    if (naechste) {
      var fehlen = Math.max(0, naechste.kosten - s.geld);
      var anteil = Math.min(1, s.geld / Math.max(1, naechste.kosten));
      var neueBereiche = [];
      for (i = 0; i < naechste.bereiche.length; i++) {
        if (geb.bereiche.indexOf(naechste.bereiche[i]) < 0) neueBereiche.push(RL.anlageDef(naechste.bereiche[i]).name);
      }
      teile.push("<div class='ausbau-text'><span class='eyebrow'>NÄCHSTES GEBÄUDE</span>" +
        "<h3>" + esc(naechste.name) + "</h3><p>" + esc(naechste.text) + "</p>" +
        "<div class='ausbau-vorteile'><span class='vorteil'>Einnahmen <b>×" + naechste.faktor + "</b> statt ×" + zahlKurz(geb.faktor) +
        " <em>(+" + Math.round((naechste.faktor / geb.faktor - 1) * 100) + " %)</em></span>" +
        "<span class='vorteil'>Platz für <b>" + naechste.maxRaeume + " Räume</b> statt " + geb.maxRaeume + "</span>" +
        "<span class='vorteil'>Neu nutzbar: <b>" + esc(neueBereiche.length ? neueBereiche.join(", ") : "größere Räume und Ausstattung") + "</b></span>" +
        (naechste.programm ? "<span class='vorteil hausprogramm'>Hausprogramm: <b>" + esc(naechste.programm) + "</b> – " + esc(naechste.programmText) + "</span>" : "") + "</div>" +
        "<div class='ausbau-preis'><span>Kaufpreis</span><b>" + RL.formatGeld(naechste.kosten) + "</b></div>" +
        "<div class='ausbau-balken'><i style='width:" + Math.round(anteil * 100) + "%'></i></div>" +
        "<small class='ausbau-hinweis'>" + (fehlen <= 0 ? "Die Kasse reicht – das Gebäude ist bezahlbar." : "Es fehlen noch " + RL.formatGeld(fehlen) + " in der Kasse.") +
        " Voraussetzung: nur der Kaufpreis.</small>" +
        "<button type='button' class='knopf kauf gross' data-gebaeude='" + naechste.id + "' data-kosten='" + naechste.kosten + "'>" + esc(naechste.name) + " kaufen · " + RL.formatGeld(naechste.kosten) + "</button></div>");
      teile.push("<div class='ausbau-vorschau'><span class='vorschau-badge'>Vorschau · " + esc(naechste.kurz) + "</span>" +
        "<div class='ausbau-bild'>" + (window.RG ? RG.bordell(naechste.bild) : "") + "</div>" +
        "<small>Nach dem Kauf wechselt die Fassade auf der Bühne und im Grundriss entstehen neue Bauplätze.</small></div>");
    } else {
      teile.push("<div class='ausbau-text'><span class='eyebrow'>HÖCHSTES GEBÄUDE ERREICHT</span><h3>Internationales Luxusimperium</h3>" +
        "<p>Mehr Gebäude gibt es nicht. Jetzt wachsen nur noch Funktionsräume, Zimmer, Zusatzstandorte und Ausstattung.</p></div>");
    }
    teile.push("</div>");
    teile.push("<h3 class='unter-titel'>Gebäudeentwicklung</h3><div class='stufen-pfad'>");
    var gIdx = RL.gebaeudeIndex(s);
    for (i = 0; i < RL.GEBAEUDE.length; i++) {
      var st = RL.GEBAEUDE[i], erreicht = i <= gIdx, aktuell = i === gIdx;
      var naechsteKlasse = naechste && i === gIdx + 1 ? " naechste" : "";
      teile.push("<div class='stufe-tile" + (erreicht ? " erreicht" : "") + (aktuell ? " aktuell" : "") + naechsteKlasse + "'>" +
        "<span class='stufe-nr'>" + (erreicht ? "✓" : i + 1) + "</span><div><b>" + esc(st.name) + "</b><small>" +
        (aktuell ? "Du stehst hier · " + st.maxRaeume + " Räume · ×" + zahlKurz(st.faktor)
          : (erreicht ? "erreicht · " + st.maxRaeume + " Räume · ×" + zahlKurz(st.faktor)
            : st.maxRaeume + " Räume · ×" + zahlKurz(st.faktor) + " · " + RL.formatGeld(st.kosten))) +
        "</small></div></div>");
    }
    teile.push("</div>");

    var offen = [], gesperrt = [], gekauft = [];
    for (i = 0; i < RL.UPGRADES.length; i++) {
      var u = RL.UPGRADES[i];
      if (s.upgrades[u.id]) gekauft.push(u);
      else {
        var uFehlt = RL.upgradeFehlt(s, u);
        if (uFehlt.length) { u._fehlt = uFehlt; gesperrt.push(u); }
        else offen.push(u);
      }
    }
    function nachPreis(a, b) { return a.preis - b.preis; }
    offen.sort(nachPreis); gekauft.sort(nachPreis); gesperrt.sort(nachPreis);
    function upgradeBild(u) {
      if (!window.RG) return "";
      try {
        if (u.art === "studio") return RG.studio();
        if (u.art === "lager") return RG.produkt("dessous");
        if (u.art === "fach") return RG.produkt("pflege");
        if (u.art === "verkauf") return RG.produkt("spielzeug");
        return RG.produkt((u.id && u.id.length % 2) ? "dessous" : "spielzeug");
      } catch (fehler) { return ""; }
    }
    function upgradeKarte(u, modus) {
      var t = ["<article class='karte upgrade-karte" + (modus === "gekauft" ? " fertig" : (modus === "gesperrt" ? " gesperrt" : "")) + "'>"];
      var ub = upgradeBild(u);
      if (ub) t.push("<span class='upgrade-bild' aria-hidden='true'>" + ub + "</span>");
      t.push("<div class='k-kopf'><div><div class='k-name'>" + esc(u.name) + "</div><span class='k-rolle'>" + esc(wirkungText(u)) + "</span></div>" +
        "<span class='k-badge" + (modus === "gekauft" ? "" : " aus") + "'>" + (modus === "gekauft" ? "✓ AKTIV" : (modus === "gesperrt" ? "GESPERRT" : "VERFÜGBAR")) + "</span></div>");
      t.push("<p class='k-text'>" + esc(u.text) + "</p>");
      if (modus === "offen") t.push("<div class='k-kauf'><button type='button' class='knopf kauf' data-upgrade='" + u.id + "' data-kosten='" + u.preis + "'>Kaufen · " + RL.formatGeld(u.preis) + "</button></div>");
      else if (modus === "gesperrt") t.push("<div class='k-sperre'>Es fehlt noch: " + esc((u._fehlt || RL.upgradeFehlt(s, u)).join(" · ")) + ".</div>");
      else t.push("<div class='k-werte'><span>Wirkt dauerhaft</span><span><b>aktiv</b></span></div>");
      t.push("</article>");
      return t.join("");
    }
    teile.push("<div class='sektions-kopf unter-kopf'><div><span class='eyebrow'>AUSSTATTUNG</span><h2>Verbesserungen</h2></div>" +
      "<div class='sektions-summe'><b>" + gekauft.length + "</b> gekauft · <b>" + offen.length + "</b> jetzt verfügbar</div></div>");
    if (offen.length) {
      teile.push("<div class='karten upgrade-karten'>");
      for (i = 0; i < offen.length; i++) teile.push(upgradeKarte(offen[i], "offen"));
      teile.push("</div>");
    } else {
      teile.push("<p class='film-leer'>Alles aktuell Verfügbare ist gekauft. Die nächsten Verbesserungen kommen mit neuen Räumen, Gebäuden oder dem Sexshop.</p>");
    }
    if (gesperrt.length) {
      teile.push("<details class='bereich-klapp'><summary>Noch gesperrt · " + gesperrt.length + " <span>Voraussetzungen ansehen</span></summary><div class='karten upgrade-karten klapp-inhalt'>");
      for (i = 0; i < gesperrt.length; i++) teile.push(upgradeKarte(gesperrt[i], "gesperrt"));
      teile.push("</div></details>");
    }
    if (gekauft.length) {
      teile.push("<details class='bereich-klapp'><summary>Bereits gekauft · " + gekauft.length + " <span>wirken dauerhaft</span></summary><div class='karten upgrade-karten klapp-inhalt'>");
      for (i = 0; i < gekauft.length; i++) teile.push(upgradeKarte(gekauft[i], "gekauft"));
      teile.push("</div></details>");
    }
    teile.push("</section>");

    /* Aufträge & Nebeninfos */
    var auftragInfo = RL.auftraegeInfo(s, Date.now());
    var auftragOffen = auftragInfo.aktiv.length > 0 ? " open" : "";
    teile.push("<section id='haus-auftraege' class='haus-sektion'><details class='bereich-klapp haus-klapp'" + auftragOffen + ">" +
      "<summary>Aufträge &amp; dreckige Deals <span>" + auftragInfo.aktiv.length + " laufend · " + auftragInfo.angebote.length + " Angebote</span></summary>" +
      "<div class='klapp-inhalt'>" + baueAuftraege() + "</div></details></section>");
    var bez = RL.beziehungen(s);
    var stammInfo = RL.stammkundenInfo(s);
    teile.push("<section id='haus-nebeninfos' class='haus-sektion'><details class='bereich-klapp haus-klapp'><summary>Stammgäste &amp; Beziehungen <span>" +
      stammInfo.anzahl + " Stammgäste · " + bez.length + " Paarungen</span></summary><div class='klapp-inhalt haus-neben-grid'>" +
      "<div>" + baueStammkunden() + "</div><div>");
    if (!bez.length) teile.push("<div class='abschnitt'><h2>Zwischenmenschliches</h2><span>noch keine bekannten Paarungen</span></div><p class='film-leer'>Noch keine bekannten Paarungen. Das Haus redet trotzdem – bisher nur über Bernds Kaffeebecher.</p>");
    else {
      teile.push("<div class='abschnitt'><h2>Zwischenmenschliches</h2><span>" + bez.length + " bekämpfte und geliebte Paare</span></div><div class='bez-liste'>");
      for (i = 0; i < bez.length; i++) teile.push("<article class='bez-paar " + esc(bez[i].ton) + "'><b>" + esc(bez[i].name) + "</b><span>" + esc(bez[i].text) + "</span><em>" +
        (bez[i].ton === "warm" ? "Zusammen im Haus: +1 % Einnahmen · im selben Gästeabend: eingespielt (+12 %)" : "Zusammen im Haus: +1,5 % Einnahmen · im selben Gästeabend: Reiberei (−28 %)") + "</em></article>");
      teile.push("</div>");
    }
    teile.push("</div></div></details></section>");
    teile.push("</div>");
    return teile.join("");
  }

  function bauePersonal() {
    var w = RL.werte(s);
    var markt = RL.charakterMarkt(s);
    var liste = RL.charakterListe(s);
    var belegt = Math.max(0, Math.round(zahl(w.belegt, 0)));
    var kap = Math.max(0, Math.round(zahl(w.kapazitaet, 0)));
    var frei = Math.max(0, kap - belegt);
    var i;
    var street = 0, hausN = 0, drehN = 0, waiting = 0;
    for (i = 0; i < liste.length; i++) {
      var art = charStatusArt(liste[i]);
      if (art === "haus") hausN++; else if (art === "strasse") street++; else drehN++;
      if (!liste[i].imDreh && liste[i].wartet) waiting++;
    }
    var kapFreiRaum = RL.raumName(RL.freierRaum(s));
    var marktGesamt = 0, marktFrei = 0;
    for (i = 0; i < markt.length; i++) if (!markt[i].hired) { marktGesamt++; if (markt[i].frei) marktFrei++; }
    var tauschKandidat = RL.charakterTauschKandidat ? RL.charakterTauschKandidat(s) : null;
    var nettoTeam = w.charakterLohn - w.gehaltStunde;
    var teile = [];
    teile.push("<div class='ux-sec' data-ux-sec='personal'>");
    teile.push("<section class='personal-hero comic-panel'><div class='hero-text'><span class='eyebrow'>PERSONAL</span>" +
      "<h1>Dein Team</h1><p>Einstellen, einsetzen, fördern. Jede Person hat Porträt, Stärken und eine Macke – hier behältst du den Überblick.</p></div>" +
      "<div class='hero-zahlen'>" +
      "<div><span>Eingestellt</span><b>" + liste.length + "</b></div>" +
      "<div><span>Im Haus</span><b>" + hausN + "</b></div>" +
      "<div><span>Auf der Straße</span><b>" + street + "</b></div>" +
      "<div><span>Im Einsatz</span><b>" + drehN + "</b></div>" +
      "<div><span>Freie Betten</span><b>" + frei + "</b></div>" +
      "<div><span>Team netto</span><b class='" + (nettoTeam < 0 ? "minus" : "plus") + "'>" + (nettoTeam < 0 ? "−" : "+") + RL.formatGeld(Math.abs(nettoTeam)) + "/h</b></div></div></section>");
    if (frei > 0 && street > 0) {
      teile.push("<div class='personal-callout'><span><b>" + frei + (frei === 1 ? " freies Bett" : " freie Betten") + ":</b> " + street +
        " Personen arbeiten auf der Straße. Im Grundriss kannst du sie direkt in einen Raum holen.</span>" +
        "<button type='button' class='knopf kauf klein' data-gehe='haus' data-ziel='haus-grundriss'>Zum Grundriss</button></div>");
    } else if (frei === 0 && waiting > 0) {
      teile.push("<div class='personal-callout'><span><b>" + waiting + (waiting === 1 ? " Person wartet" : " Personen warten") + " auf ein Bett.</b> " +
        "Das nächste Zimmer kostet " + RL.formatGeld(RL.zimmerKosten(s)) + ".</span>" +
        "<button type='button' class='knopf kauf klein' data-zimmer='1' data-kosten='" + RL.zimmerKosten(s) + "'>Zimmer bauen · " + RL.formatGeld(RL.zimmerKosten(s)) + "</button></div>");
    }

    /* Team */
    teile.push("<section id='personal-team' class='personal-sektion'>");
    teile.push("<div class='sektions-kopf'><div><span class='eyebrow'>MEIN TEAM</span><h2>Im Einsatz</h2></div>" +
      "<div class='sektions-summe'><b>" + liste.length + "</b> eingestellt · <b>" + hausN + "</b> im Haus · <b>" + street + "</b> Straße</div></div>");
    if (!liste.length) {
      teile.push("<article class='karte leer-karte'><span class='leer-symbol' aria-hidden='true'>👋</span><div><h3>Noch niemand eingestellt</h3>" +
        "<p>Im Personalmarkt warten Charaktere mit Porträt, Fähigkeiten und Macke. Der erste Klick auf „Einstellen“ holt sie an Bord.</p>" +
        "<a class='knopf kauf' href='#personal-markt'>Zum Personalmarkt</a></div></article>");
    } else {
      teile.push("<div class='filter-zeile'><div class='chips-filter' role='group' aria-label='Team filtern'>");
      var tFilter = [["alle", "Alle", liste.length], ["haus", "Im Haus", hausN], ["strasse", "Straße", street], ["dreh", "Filmstudio", drehN]];
      for (i = 0; i < tFilter.length; i++) {
        teile.push("<button type='button' class='filter-chip" + (teamFilter === tFilter[i][0] ? " aktiv" : "") + "' data-team-filter='" + tFilter[i][0] +
          "' aria-pressed='" + (teamFilter === tFilter[i][0] ? "true" : "false") + "'>" + tFilter[i][1] + " · " + tFilter[i][2] + "</button>");
      }
      teile.push("</div><div class='auswahl-zeile'>");
      teile.push("<select data-team-kategorie aria-label='Team nach Bereich filtern'>" + kategorieOptionen(teamKategorie) + "</select>");
      teile.push("<select data-team-sort aria-label='Team sortieren'>" +
        "<option value='standard'" + (teamSort === "standard" ? " selected" : "") + ">Sortierung: Standard</option>" +
        "<option value='name'" + (teamSort === "name" ? " selected" : "") + ">Name</option>" +
        "<option value='stufe'" + (teamSort === "stufe" ? " selected" : "") + ">Gebäude</option>" +
        "<option value='level'" + (teamSort === "level" ? " selected" : "") + ">Level</option>" +
        "<option value='verdienst'" + (teamSort === "verdienst" ? " selected" : "") + ">Verdienst</option>" +
        "<option value='netto'" + (teamSort === "netto" ? " selected" : "") + ">Netto je Stunde</option>" +
        "</select></div></div>");
      var teamListe = teamGefiltert(liste);
      if (!teamListe.length) {
        teile.push("<p class='film-leer'>Keine Person passt zu diesem Filter. <button type='button' class='knopf klein' data-team-filter='alle'>Filter zurücksetzen</button></p>");
      } else {
        teile.push("<div class='karten char-karten team-karten'>");
        for (i = 0; i < teamListe.length; i++) teile.push(charTeamKarte(teamListe[i], frei, kapFreiRaum));
        teile.push("</div>");
      }
    }
    teile.push("</section>");

    /* Markt */
    teile.push("<section id='personal-markt' class='personal-sektion'>");
    teile.push("<div class='sektions-kopf'><div><span class='eyebrow'>PERSONALMARKT</span><h2>Leute einstellen</h2></div>" +
      "<div class='sektions-summe'><b>" + marktFrei + "</b> verfügbar" +
      (marktGesamt > marktFrei ? " · <b>" + (marktGesamt - marktFrei) + "</b> gesperrt" : "") + "</div></div>");
    teile.push("<p class='markt-hinweis'>" + (frei > 0
      ? "<b>" + frei + (frei === 1 ? " Zimmer ist frei:" : " Zimmer sind frei:") + "</b> Neue Leute ziehen direkt in " + esc(kapFreiRaum || "ein Zimmer") + " ein."
      : (tauschKandidat
        ? "<b>Kein Bett frei:</b> Eine stärkere Neue kann " + esc(tauschKandidat.name) + " direkt auf die Straße ablösen."
        : "<b>Kein Bett frei:</b> Neue Leute arbeiten zuerst auf der Straße und ziehen später in ein Zimmer, sobald eines frei ist.")) +
      " Jede Gebäudestufe und jeder eingerichtete Bereich öffnet neue Leute." +
      (marktGesamt > marktFrei ? " Gesperrte Karten zeigen, was fehlt." : "") + "</p>");
    /* Kategorien zählen nur offene, nicht eingestellte Charaktere. */
    var offenM = [];
    for (i = 0; i < markt.length; i++) {
      if (markt[i].hired) continue;
      if (marktKategorie !== "alle" && charKategorie(markt[i].def) !== marktKategorie) continue;
      offenM.push(markt[i]);
    }
    offenM = sortiereMarkt(offenM);
    var leerMarkt = marktKategorie !== "alle"
      ? "Keine Person in diesem Bereich gefunden. Wähle einen anderen Bereich."
      : "Alle Charaktere sind bereits eingestellt. Dein Team ist komplett.";
    teile.push("<div class='filter-zeile'><div class='auswahl-zeile'>");
    teile.push("<select data-personal-kategorie aria-label='Personalmarkt nach Bereich filtern'>" + kategorieOptionen(marktKategorie) + "</select>");
    teile.push("<select data-personal-sort aria-label='Personalmarkt sortieren'>" +
      "<option value='standard'" + (personalMarktSort === "standard" ? " selected" : "") + ">Sortierung: Standard</option>" +
      "<option value='netto'" + (personalMarktSort === "netto" ? " selected" : "") + ">Netto/h</option>" +
      "<option value='amort'" + (personalMarktSort === "amort" ? " selected" : "") + ">Amortisation</option>" +
      "<option value='film'" + (personalMarktSort === "film" ? " selected" : "") + ">Filmtalent</option>" +
      "<option value='preis'" + (personalMarktSort === "preis" ? " selected" : "") + ">Preis</option>" +
      "</select></div></div>");
    teile.push("<p class='markt-hinweis klein'>Netto und Amortisation rechnen mit dem Zimmer-Satz. Filter und Sortierung ändern nur die Anzeige – keine Werte.</p>");
    function marktGrid(listeM, hinweisBett) {
      if (!listeM.length) return "";
      var t = ["<div class='karten char-karten markt-karten'>"];
      var ende = Math.min(listeM.length, marktLimit);
      for (var k = 0; k < ende; k++) t.push(charMarktKarte(listeM[k], hinweisBett, tauschKandidat));
      t.push("</div>");
      return t.join("");
    }
    function mehrKnopf() {
      var rest = Math.max(0, offenM.length - marktLimit);
      if (rest <= 0) return "";
      return "<div class='mehr-zeile'><button type='button' class='knopf klein' data-mehr-markt='1'>Weitere anzeigen · noch " + rest + "</button></div>";
    }
    if (offenM.length) {
      teile.push(marktGrid(offenM, kapFreiRaum));
      teile.push(mehrKnopf());
    } else {
      teile.push("<p class='film-leer'>" + leerMarkt + "</p>");
    }
    teile.push("</section>");

    teile.push("<section id='personal-stammcrew' class='personal-sektion'>");
    teile.push(baueStammcrew());
    teile.push("</section>");
    teile.push("</div>");
    return teile.join("");
  }

  /* --------------------------------------------------------------- Personal */
  /* Grafikstreifen: Bild plus zwei Sätze. Reine Anzeige, keine Werte. */
  function rgStreifen(svg, titel, text) {
    if (!svg) return "";
    return "<div class='rg-strip'><div class='rg-bild'>" + svg + "</div>" +
      "<div class='rg-text'><b>" + esc(titel) + "</b>" + esc(text) + "</div></div>";
  }

  function marktWert(e) {
    var netto = Math.max(0, zahl(e.stunde, 0) - zahl(e.gage, 0));
    return {
      netto: netto,
      amort: netto > 0 ? zahl(e.preis, 0) / netto : Infinity,
      film: RL.filmTalentWert(e.def, 1, RL.filmErfahrung(s, e.def.id), 0),
      preis: zahl(e.preis, 0)
    };
  }

  function sortiereMarkt(liste) {
    var sort = personalMarktSort || "standard";
    if (sort === "standard") return liste.slice();
    return liste.slice().sort(function (a, b) {
      var wa = marktWert(a), wb = marktWert(b), v = 0;
      if (sort === "netto") v = wb.netto - wa.netto;
      else if (sort === "amort") v = wa.amort - wb.amort;
      else if (sort === "film") v = wb.film - wa.film;
      else if (sort === "preis") v = wa.preis - wb.preis;
      if (v) return v;
      if (wa.netto !== wb.netto) return wb.netto - wa.netto;
      return a.def.name < b.def.name ? -1 : 1;
    });
  }

  function charakterDrehRest(id, jetzt) {
    var t = zahl(jetzt, Date.now()), rest = 0;
    if (s && s.film && Array.isArray(s.film.produktionen)) {
      for (var i = 0; i < s.film.produktionen.length; i++) {
        var p = s.film.produktionen[i];
        if (p && (p.cast === id || p.crew === id)) { rest = Math.max(0, zahl(p.ende, 0) - t); break; }
      }
    }
    var auftrag = RL.charakterStudioAuftrag ? RL.charakterStudioAuftrag(s, id) : null;
    if (auftrag) rest = Math.max(rest, Math.max(0, zahl(auftrag.ende, 0) - t));
    return rest;
  }

  /* Wo eine beschäftigte Person gerade arbeitet: Filmstudio (ROSA-Dreh) oder
     der Ort ihres Studioauftrags (Fotostudio / Filmstudio). */
  function charakterBeschaeftigungName(id) {
    var a = RL.charakterStudioAuftrag ? RL.charakterStudioAuftrag(s, id) : null;
    return a && a.ort ? a.ort : "Filmstudio";
  }

  function baueStammcrew() {
    var teile = [], i, hat = false, anzahl = 0;
    for (i = 0; i < RL.PERSONAL.length; i++) {
      var p = RL.PERSONAL[i], n = Math.round(zahl(s.personal[p.id], 0));
      anzahl += n;
      if (n < 1) continue;
      if (!hat) {
        hat = true;
        teile.push("<details class='stamm-alt'><summary>Stammcrew aus alter Zeit " +
          "<span>vor dem Umbau gekauft · bleibt, verdient und lernt weiter</span></summary><div class='karten'>");
      }
      var lvl = RL.personalLevelWert(s, p.id);
      var kosten = RL.personalLevelKosten(s, p) * n;
      teile.push("<article class='karte'>");
      teile.push("<div class='k-kopf'><div><div class='k-name'>" + esc(p.name) + " ×" + n + "</div>" +
        "<span class='k-rolle'>" + esc(p.rolle) + " · Level " + lvl + " · " +
        RL.formatGeld(RL.personalStunde(s, p)) + "/h je Kopf</span></div>" +
        "<span class='k-badge'>ALTBESTAND</span></div>");
      if (lvl < RL.LEVEL_MAX && kosten > 0) {
        teile.push("<div class='k-kauf'><button class='knopf klein kauf' data-personal-level='" + p.id +
          "' data-kosten='" + kosten + "'>Level " + (lvl + 1) + " für alle " + n + " · " +
          RL.formatGeld(kosten) + "</button></div>");
      }
      teile.push("</article>");
    }
    if (hat) teile.push("</div></details>");
    var kopf = "<div class='abschnitt'><h2>Stammcrew</h2><span>" + anzahl +
      " Leute · eigener Altbestand außerhalb des Charakterbestands · bleibt, verdient und lernt weiter</span></div>";
    if (!hat) return kopf + "<p class='film-leer'>Keine Stammcrew aus alter Zeit. " +
      "Neue Leute stellst du oben im Personalmarkt ein.</p>";
    return kopf + teile.join("");
  }

  function baueStammkunden() {
    var info = RL.stammkundenInfo(s);
    var prozent = info.bedarf ? Math.round(info.punkte / info.bedarf * 100) : 0;
    var teile = [];
    if (info.anzahl < 1) {
      return "<div class='abschnitt'><h2>Stammgäste</h2><span>noch keine</span></div>" +
        "<p class='stamm-leer'>Noch kein Stammgast. Der erste kommt von allein, sobald du Wünsche erfüllst.</p>";
    }
    teile.push("<div class='abschnitt'><h2>Stammgäste</h2><span>" + info.anzahl + " / " + info.max +
      " · +" + esc(info.textWunsch) + " Wunscherlös · +" + esc(info.textEinnahmen) + " Einnahmen</span></div>");
    teile.push("<article class='karte stamm-karte'>");
    teile.push("<div class='stamm-kopf'><div><b>" +
      (info.voll ? "Das Stammpublikum ist komplett" : "Nächster Stammkunde: " + esc(info.naechsterName || "—")) +
      "</b><small>" + (info.voll ? "Mehr geht nicht – jetzt zählt nur noch, sie zu halten."
        : "Noch " + info.rest + " Stammpunkt" + (info.rest === 1 ? "" : "e") + " bis zum nächsten Stammkunden.") +
      "</small></div><span class='k-badge'>" + (info.voll ? "MAX" : info.punkte + " / " + info.bedarf) + "</span></div>");
    teile.push("<div class='stamm-balken'><i style='width:" + prozent + "%'></i></div>");
    teile.push("<details class='akte'><summary>Wie Stammgäste funktionieren</summary>" +
      "<p class='stamm-hinweis'>Jeder erfüllte Wunsch gibt 1 Stammpunkt, seltene Wünsche und Sets 2. " +
      "Ein Wunsch aus der Lieblingskategorie gibt 1 Extra-Punkt. Jeder Stammgast bringt dauerhaft " +
      "+" + esc(info.textWunsch) + " Wunscherlös und +" + esc(info.textEinnahmen) + " Einnahmen.</p></details>");
    if (info.liste.length) {
      teile.push("<div class='stamm-chips'>");
      for (var i = 0; i < info.liste.length; i++) {
        var k = info.liste[i];
        teile.push("<span class='stamm-chip'><b>" + esc(k.name) + "</b><small>" +
          (k.kategorie ? esc(k.kategorie) : "ohne feste Vorliebe") + " · " + k.besuche +
          (k.besuche === 1 ? " Wunsch" : " Wünsche") + "</small></span>");
      }
      teile.push("</div>");
    } else {
      teile.push("<div class='leer'>Noch kein Stammgast. Erfülle Wünsche, dann kommt der erste von ganz allein – mit Vorliebe.</div>");
    }
    teile.push("</article>");
    return teile.join("");
  }

  function zahl(x, ersatz) {
    return (typeof x === "number" && isFinite(x)) ? x : (ersatz || 0);
  }

  /* ------------------------------------------------------------ Laden & Lager */
  function produktKategorien() {
    var kats = [];
    for (var i = 0; i < RL.SORTIMENT_KATEGORIEN.length; i++) kats.push(RL.SORTIMENT_KATEGORIEN[i]);
    return kats;
  }

  function produkteDerKategorie(kat) {
    var liste = [];
    for (var i = 0; i < RL.SORTIMENT.length; i++) if (RL.SORTIMENT[i].kategorie === kat) liste.push(RL.SORTIMENT[i]);
    return liste;
  }

  function setNamenFuer(p) {
    var namen = [];
    for (var i = 0; i < RL.SETS.length; i++) if (RL.SETS[i].teile.indexOf(p.id) >= 0) namen.push(RL.SETS[i].name);
    return namen;
  }

  function nachfrageText(wert) {
    return wert >= 3 ? "hoch" : (wert >= 2 ? "mittel" : "niedrig");
  }

  /* ----------------------------------------------------- Sortiment & Einkauf */
  function attr(text) {
    return esc(text).replace(/'/g, "&#39;");
  }

  var KAT_FARBEN = {
    "Vibratoren": ["#ffe1ee", "#e8397f"],
    "Dildos & Spezialmodelle": ["#e3f5ff", "#2480bd"],
    "Paarspielzeug": ["#fff1c9", "#c07a00"],
    "BDSM & Fesselzubehör": ["#efe3ff", "#7c46d9"],
    "Handschellen & Leder": ["#ffe7d6", "#c25a1e"],
    "Massage & Massagestifte": ["#d9f7ee", "#0f9a86"],
    "Kostüme & Dessous": ["#ffe0f2", "#c22d74"],
    "Fetisch & Rollenspiel": ["#e7e0ff", "#5a49c7"],
    "Scherzartikel": ["#fff3b8", "#b57a00"],
    "Gleitmittel": ["#dcf1ff", "#2480bd"],
    "Pflege & Hygiene": ["#def7dc", "#2b8a4a"],
    "Sonderanfertigungen & Luxus": ["#fff0c4", "#b86e0a"]
  };
  var KAT_TEXTE = {
    "Vibratoren": "Summt, brummt, überzeugt – von diskret bis Dauerbetrieb.",
    "Dildos & Spezialmodelle": "Form follows Fun. Mit Glitzer, Glas und Doppelauftritt.",
    "Paarspielzeug": "Für zwei, die sich noch mögen – oder es gerade herausfinden.",
    "BDSM & Fesselzubehör": "Sicher, samtig, abgesprochen. Anleitung liegt bei.",
    "Handschellen & Leder": "Festhalten mit Stil – weich, schnell offen, ganz freiwillig.",
    "Massage & Massagestifte": "Erst entspannen, dann weiterplanen. Offiziell Rücken.",
    "Kostüme & Dessous": "Rolle rückwärts, Auftritt vorwärts. Der Flur ist jetzt Bühne.",
    "Fetisch & Rollenspiel": "Klare Regeln, große Gesten, samtige Ausstattung.",
    "Scherzartikel": "Lachen ist die beste Ausrede – und manchmal ein Zusatzverkauf.",
    "Gleitmittel": "Damit nichts quietscht – außer Bernd vor Freude.",
    "Pflege & Hygiene": "Sauber, weich, diskret. Riecht besser als die Ausrede danach.",
    "Sonderanfertigungen & Luxus": "Handarbeit, Goldrand, Geheimfach. Teuer, aber sehr überzeugend."
  };

  function katAnzeige(kat) {
    return kat === "Sonderanfertigungen & Luxus" ? "Sonderartikel & Luxus" : kat;
  }

  function katStil(kat) {
    var f = KAT_FARBEN[kat] || ["#fff3d6", "#b86e0a"];
    return "style='--kat-bg:" + f[0] + ";--kat-akzent:" + f[1] + "'";
  }

  function produktKurz(p) {
    var text = RL.effektKurz(p) || "Sammlerstück";
    return text.replace(/ auf Wünsche:.*$/, " auf Wünsche");
  }

  /* --------------------------------------------------- Einkauf & Kapazität */
  function fehlendeProdukte(ids) {
    var liste = [], gesehen = {};
    for (var i = 0; i < ids.length; i++) {
      var p = RL.sortimentDef(ids[i]);
      if (!p || gesehen[p.id]) continue;
      gesehen[p.id] = true;
      if (RL.produktBestand(s, p.id) > 0) continue;
      liste.push(p);
    }
    return liste;
  }

  function kaufSummeFuer(liste, jetzt) {
    var summe = 0;
    for (var i = 0; i < liste.length; i++) summe += RL.sortimentKaufPreis(liste[i].id, jetzt, s.stufe, s);
    return Math.round(summe * 100) / 100;
  }

  function kaufProblemText(r) {
    if (!r) return "Das geht gerade nicht.";
    if (r.grund === "geld") return "Die Kasse reicht nicht: Es fehlen " + RL.formatGeld(Math.max(0, r.preis - s.geld)) + ".";
    if (r.grund === "fach") return (r.fehlt === 1 ? "Es fehlt 1 Lagerfach." : "Es fehlen " + (r.fehlt || 1) + " Lagerfächer.") +
      " Kaufe zuerst ein Lagerfach dazu.";
    if (r.grund === "lieferung") return "Die Lieferung von " + (r.name || "dieser Ware") + " dauert noch " + RL.formatDauer(r.rest) + ".";
    return "Das geht gerade nicht.";
  }

  /* Mehrere fehlende Produkte (Wunsch oder Set) auf einmal kaufen. Prüft
     vorher Preis, Lagerfächer und Lieferzeiten, damit nichts halb gekauft wird. */
  function produkteKaufen(ids, jetzt) {
    var liste = fehlendeProdukte(ids);
    if (!liste.length) return { ok: true, anzahl: 0, preis: 0, namen: [], schonDa: true };
    var frei = RL.fachFrei(s);
    if (frei < liste.length) return { ok: false, grund: "fach", fehlt: liste.length - frei, anzahl: liste.length };
    for (var i = 0; i < liste.length; i++) {
      var p = liste[i];
      var lieferEnde = s.lieferungen && s.lieferungen[p.id] ? s.lieferungen[p.id] : 0;
      var rest = Math.max(0, Math.ceil((lieferEnde - jetzt) / 1000));
      if (rest > 0) return { ok: false, grund: "lieferung", rest: rest, name: p.name };
    }
    var summe = kaufSummeFuer(liste, jetzt);
    if (s.geld + 1e-9 < summe) return { ok: false, grund: "geld", preis: summe };
    var namen = [], ausgegeben = 0, stueck = 0;
    for (i = 0; i < liste.length; i++) {
      var r = RL.sortimentKaufen(s, liste[i].id, 1, jetzt);
      if (!r.ok) return { ok: false, grund: r.grund, fehlt: 1, name: r.name || liste[i].name,
        preis: r.preis, rest: r.rest, max: r.max };
      namen.push(r.name);
      ausgegeben += r.preis;
      stueck += r.anzahl;
    }
    return { ok: true, anzahl: stueck, preis: ausgegeben, namen: namen };
  }

  function zeigeProduktImSortiment(id) {
    var p = RL.sortimentDef(id);
    if (!p) return;
    ladenKategorie = p.kategorie;
    ladenAnsicht = "alle";
    ladenLimit = 12;
    neuZeichnen();
    var karte = e.inhalt && e.inhalt.querySelector("[data-produkt-karte='" + id + "']");
    if (karte && karte.scrollIntoView) karte.scrollIntoView({ block: "center" });
  }

  function baueKundenwunsch(jetzt) {
    if (!s.wunsch) return "";
    var liste = RL.wunschProdukte(s.wunsch);
    if (!liste.length) return "";
    jetzt = zahl(jetzt, Date.now());
    var p = liste[0];
    var set = s.wunsch.set ? RL.setDef(s.wunsch.set) : null;
    var preis = RL.wunschPreis(s, s.wunsch, jetzt);
    var fehlt = RL.wunschFehlt(s, s.wunsch);
    var ids = [];
    for (var a = 0; a < liste.length; a++) ids.push(liste[a].id);
    var fehlende = fehlendeProdukte(ids);
    var kaufSumme = kaufSummeFuer(fehlende, jetzt);
    var frei = RL.fachFrei(s);
    var fachPreis = RL.fachKosten(s);
    var kats = RL.wunschKategorien(s.wunsch);
    var stamm = RL.stammkundenInfo(s);
    var teile = [];
    teile.push("<article class='karte wunsch-karte neu" + (set ? " sammel" : "") + "' id='wunschKarte' data-wunsch-karte='1'>");
    teile.push("<div class='wk-kopf'><div class='wk-titel'><span class='wk-marke'>" +
      (set ? "SAMMELBESTELLUNG" : "SONDERWUNSCH") + "</span><h3>" +
      (set ? "Set „" + esc(set.name) + "“" : esc(p.name)) + "</h3>" +
      "<span class='wk-rolle'>" + esc(kats.join(" · ")) + "</span></div>" +
      "<span class='k-badge wunsch-selten'>" + (set ? "2 TEILE" : (p.selten ? "SELTEN" : "VERKAUF")) + "</span></div>");
    teile.push("<p class='wk-quote'>„" + esc(set ? set.wunschText : p.wunsch) + "“</p>");
    if (set) teile.push("<p class='wk-paket-hinweis'>Beide Teile werden zusammen verkauft: ein Paket, ein Preis.</p>");
    teile.push("<div class='wunsch-paket'>");
    for (var i = 0; i < liste.length; i++) {
      var teil = liste[i];
      var bestand = RL.produktBestand(s, teil.id);
      var lieferEnde = s.lieferungen && s.lieferungen[teil.id] ? s.lieferungen[teil.id] : 0;
      var lieferRest = Math.max(0, Math.ceil((lieferEnde - jetzt) / 1000));
      var status = bestand > 0 ? "Im Lager: " + bestand + " Stück" :
        (lieferRest > 0 ? "Fehlt · Lieferung in " + RL.formatDauer(lieferRest) : "Fehlt im Lager");
      teile.push("<div class='wk-teil " + (bestand > 0 ? "da" : "fehlt") + "'>" +
        (window.RG ? "<span class='wk-bild'>" + RG.sortimentBild(teil.id) + "</span>" : "") +
        "<div class='wk-teil-text'><b>" + esc(teil.name) + "</b><span>" + status + "</span></div></div>");
    }
    teile.push("</div>");
    teile.push("<div class='wk-summe'><div class='wk-preis'><span>" + (set ? "Verkaufserlös (Paket)" : "Verkaufserlös") +
      "</span><b>+" + RL.formatGeld(preis.gesamt) + "</b><small>1 " + (set ? "Paket" : "Stück") +
      " aus dem Lager verkaufen · Verkaufswert " + RL.formatGeld(preis.basis) +
      (preis.bonus > 0 ? " + Bonus " + RL.personalProzentText(preis.bonus) : "") + "</small></div><div class='wk-aktion'>");
    if (!fehlt.length) {
      teile.push("<button class='knopf kauf' data-wunsch='bedienen'>Wunsch erfüllen · +" + RL.formatGeld(preis.gesamt) + "</button>");
    } else if (frei < fehlende.length) {
      teile.push("<button class='knopf kauf' data-fach-kaufen='1' data-kosten='" + fachPreis + "'>" +
        "Lagerfach kaufen · " + RL.formatGeld(fachPreis) + "</button>");
      teile.push("<small class='wk-schritt'>" +
        (fehlende.length - frei === 1 ? "Es fehlt 1 Fach für den Wunsch." : "Es fehlen " + (fehlende.length - frei) + " Fächer für den Wunsch.") +
        " Ein Fach bringt " + RL.FACH_AUSBAU_PLAETZE + " Plätze.</small>");
    } else {
      teile.push("<button class='knopf kauf' data-wunsch-kaufen='1' data-kosten='" + kaufSumme + "'>" +
        "Fehlendes kaufen &amp; einlagern · " + RL.formatGeld(kaufSumme) + "</button>");
      teile.push("<small class='wk-schritt'>Erst fehlende Ware kaufen, danach erscheint „Wunsch erfüllen“.</small>");
    }
    teile.push("<button class='knopf klein' data-wunsch='ablehnen'>Ablehnen</button>");
    teile.push("</div></div>");
    teile.push("<details class='wk-mehr' data-akte='wunsch:" + esc(s.wunsch.id) +
      (s.wunsch.partnerId ? ":" + esc(s.wunsch.partnerId) : "") + "'><summary>Warum dieser Preis? Bonusquellen &amp; Stammgäste</summary>");
    if (preis.match.eintraege.length) {
      teile.push("<div class='wunsch-match'>Wunsch-Match: " + esc(preis.match.text) +
        (preis.match.gekappt ? " · gedeckelt" : "") + "</div>");
    } else {
      teile.push("<div class='wunsch-match leer'>Kein passender Mitarbeitertyp im Dienst – kein Match-Bonus.</div>");
    }
    teile.push("<div class='wunsch-stamm'>Stammkunden <b>" + stamm.anzahl + " von " + stamm.max + "</b>" +
      (stamm.anzahl ? " · +" + esc(stamm.textWunsch) + " Wunsch" : " · noch kein Stammbonus") + " · " +
      (stamm.voll ? "Maximum erreicht" : "nächster in " + stamm.rest + " Stammpunkt" + (stamm.rest === 1 ? "" : "en")) + "</div>");
    if (preis.bonus > 0) {
      var q = preis.quellen;
      teile.push("<div class='wunsch-quellen'>");
      teile.push("<div class='wunsch-quellen-kopf'>Wunschbonus <b>+" + RL.personalProzentText(preis.bonus) + "</b>" +
        (q.gekappt ? " <i>gedeckelt, roh +" + RL.personalProzentText(q.roh) + "</i>" : "") + "</div>");
      teile.push("<span class='wunsch-quelle'>Personal <b>+" + RL.personalProzentText(q.personal) + "</b></span>");
      teile.push("<span class='wunsch-quelle'>Produkte &amp; Sets <b>+" + RL.personalProzentText(q.produkte) + "</b></span>");
      teile.push("<span class='wunsch-quelle'>Match <b>+" + RL.personalProzentText(q.match) + "</b></span>");
      teile.push("<span class='wunsch-quelle'>Stammkunden <b>+" + RL.personalProzentText(q.stamm) + "</b></span>");
      teile.push("</div>");
    }
    teile.push("<p class='wk-bernd'>Bernd: „" + esc(p.kommentar) + "“</p>");
    teile.push("</details></article>");
    return teile.join("");
  }

  function baueTagesangebot(jetzt) {
    var ids = RL.tagesAngebotIds(jetzt, s.stufe);
    var ende = RL.tagesAngebotEnde(jetzt);
    var teile = [];
    for (var i = 0; i < ids.length; i++) {
      var p = RL.sortimentDef(ids[i]);
      if (!p) continue;
      var preis = RL.sortimentKaufPreis(p.id, jetzt, s.stufe, s);
      teile.push("<button type='button' class='angebot-item' data-produkt-zeigen='" + attr(p.id) + "'>" +
        (window.RG ? "<span class='angebot-bild'>" + RG.sortimentBild(p.id) + "</span>" : "") +
        "<span class='angebot-text'><b>" + esc(p.name) + "</b><small><s>" + RL.formatGeld(p.einkauf) + "</s> " +
        RL.formatGeld(preis) + " Einkauf · Verkauf " + RL.formatGeld(p.verkauf) + "</small></span></button>");
    }
    return "<div class='angebot-leiste'><div class='angebot-kopf'><span class='angebot-tag'>TAGESANGEBOT · −20 % EINKAUF</span>" +
      "<span class='angebot-rest'>endet in <b data-angebot-rest='" + ende + "'>" +
      RL.formatDauer(Math.max(0, (ende - jetzt) / 1000)) + "</b></span></div>" +
      "<div class='angebot-liste'>" + teile.join("") + "</div>" +
      "<small class='angebot-hinweis'>Tippe auf ein Angebot, um es im Sortiment zu zeigen. Der Rabatt gilt nur für den Einkauf.</small></div>";
  }

  function baueBonusPanel(w, jetzt) {
    var pb = w.produktBoni;
    var teile = [];
    teile.push("<section class='bonus-panel'>");
    teile.push("<div class='bonus-kopf'><div><span class='bonus-eyebrow'>PRODUKTBONI</span>" +
      "<h3>Dein Sortiment wirkt</h3><p>" +
      (pb.anzahl ? pb.anzahl + (pb.anzahl === 1 ? " Produkt" : " Produkte") + " aktiv" +
        (pb.sets.length ? " · " + pb.sets.length + (pb.sets.length === 1 ? " Set" : " Sets") + " komplett" : "") +
        " – Boni laufen, solange Vorrat im Lager ist." :
        "Noch kein Produkt im Lager. Kaufe im Sortiment ein Produkt, dann laufen seine Boni, solange der Vorrat reicht.") +
      "</p></div></div>");
    var stats = [];
    function zahlText(x) { return String(Math.round(x * 10) / 10).replace(".", ","); }
    if (pb.einnahme > 0) stats.push(bonusWert("Einnahmen", "+" + Math.round(pb.einnahme * 100) + " %", "dauerhaft"));
    if (pb.aktion > 0) stats.push(bonusWert("Aktionen", "+" + Math.round(pb.aktion * 100) + " %", "Handarbeit & Zusatz"));
    if (pb.wunsch > 0) stats.push(bonusWert("Wünsche", "+" + Math.round(pb.wunsch * 100) + " %", "passende Artikel"));
    if (pb.trinkgeld > 0) stats.push(bonusWert("Trinkgeld", "+" + Math.round(pb.trinkgeld * 100) + " %", "auf Wünsche"));
    if (pb.laune > 0) stats.push(bonusWert("Laune", "+" + zahlText(pb.laune), "pro Aktion"));
    if (pb.kunden > 0) stats.push(bonusWert("Kundenzufriedenheit", "+" + zahlText(pb.kunden), "pro Wunsch"));
    if (pb.paar > 0) stats.push(bonusWert("Paar-Chance", "+" + Math.round(pb.paar * 100) + " %", "auf Wünsche"));
    if (pb.selten > 0) stats.push(bonusWert("Selten-Chance", "+" + Math.round(pb.selten * 100) + " %", "auf Wünsche"));
    if (pb.zusatz > 0) stats.push(bonusWert("Zusatzverkauf", Math.round(pb.zusatz * 100) + " %", "Chance"));
    if (pb.event > 0) stats.push(bonusWert("Ereignisgeld", "+" + Math.round(pb.event * 100) + " %", "bei Ereignissen"));
    if (stats.length) teile.push("<div class='bonus-grid'>" + stats.join("") + "</div>");
    if (pb.cooldown > 0 || pb.cooldownHand > 0 || pb.cooldownExtra > 0) {
      teile.push("<div class='bonus-zeiten'>" +
        "<span>Abklingzeit Handarbeit <b>" + RL.formatDauer(w.cooldownBasis) + " → " + RL.formatDauer(w.cooldownHand) + "</b>" +
        (w.cooldownErsparnisHand > 0 ? "<em>−" + RL.formatDauer(w.cooldownErsparnisHand) + "</em>" : "") + "</span>" +
        "<span>Abklingzeit Zusatzgeschäft <b>" + RL.formatDauer(w.cooldownBasis) + " → " + RL.formatDauer(w.cooldownExtra) + "</b>" +
        (w.cooldownErsparnisExtra > 0 ? "<em>−" + RL.formatDauer(w.cooldownErsparnisExtra) + "</em>" : "") + "</span></div>");
    }
    if (pb.produkte.length) {
      teile.push("<div class='bonus-chips'>");
      for (var i = 0; i < pb.produkte.length; i++) {
        var eintrag = pb.produkte[i];
        var rest = Math.max(0, (eintrag.neuheitBis - jetzt) / 1000);
        teile.push("<span class='bonus-chip" + (rest > 0 ? " neuheit" : "") + "'>" +
          esc(eintrag.def.name) + " <small>" + esc(RL.effektKurz(eintrag.def)) + "</small>" +
          (rest > 0 ? "<em>×2 noch <i data-neuheit-rest='" + eintrag.neuheitBis + "'>" +
            RL.formatDauer(rest) + "</i></em>" : "") + "</span>");
      }
      teile.push("</div>");
    }
    if (pb.sets.length) {
      teile.push("<div class='bonus-sets'><span>Komplette Sets:</span>");
      for (i = 0; i < pb.sets.length; i++) teile.push("<b>" + esc(pb.sets[i].def.name) + "</b>");
      teile.push("</div>");
    }
    teile.push("</section>");
    return teile.join("");
  }

  function bonusWert(name, wert, note) {
    return "<div class='bonus-stat'><span>" + name + "</span><b>" + wert + "</b><em>" + note + "</em></div>";
  }

  function baueProdukt(p, jetzt) {
    var bestand = RL.produktBestand(s, p.id);
    var max = RL.produktMax(p);
    var preis = RL.sortimentKaufPreis(p.id, jetzt, s.stufe, s);
    var angebot = RL.istTagesAngebot(p.id, jetzt, s.stufe);
    var lieferEnde = s.lieferungen && s.lieferungen[p.id] ? s.lieferungen[p.id] : 0;
    var lieferRest = Math.max(0, Math.ceil((lieferEnde - jetzt) / 1000));
    var neuEnde = s.neuheitBis && s.neuheitBis[p.id] ? s.neuheitBis[p.id] : 0;
    var neuRest = Math.max(0, Math.ceil((neuEnde - jetzt) / 1000));
    var aktiv = bestand > 0;
    var voll = bestand >= max;
    var belegt = RL.fachBelegt(s);
    var lagerMax = RL.fachMax(s);
    var lagerVoll = RL.fachFrei(s) < 1;
    var fachPreis = RL.fachKosten(s);
    var gewinn = Math.max(0, p.verkauf - preis);
    var status;
    if (voll) status = "Sorte voll (" + bestand + " von " + max + ") · erst über Sonderwunsch verkaufen";
    else if (lieferRest > 0) status = "Nächste Lieferung in <b data-liefer-rest='" + lieferEnde + "'>" + RL.formatDauer(lieferRest) + "</b>";
    else if (neuRest > 0) status = "Neuheit: Boni ×2 noch <b data-neuheit-rest='" + neuEnde + "'>" + RL.formatDauer(neuRest) + "</b>";
    else if (lagerVoll) status = "Lager voll (" + belegt + " von " + lagerMax + " Fächern) · ein neues Fach schafft " + RL.FACH_AUSBAU_PLAETZE + " Plätze";
    else if (aktiv) status = "Aktiv im Sortiment · Boni laufen";
    else status = "Noch nicht im Sortiment";
    var teile = [];
    teile.push("<article class='karte pk-karte" + (aktiv ? " aktiv" : "") + "' " +
      katStil(p.kategorie) + " data-produkt-karte='" + esc(p.id) + "' data-produkt-bestand='" + bestand + "' data-produkt-max='" + max + "'>");
    teile.push("<div class='pk-bild' title='Bernd: „" + attr(p.kommentar) + "“'>");
    teile.push(window.RG ? "<span class='pk-icon'>" + RG.sortimentBild(p.id) + "</span>" : "");
    teile.push("<span class='pk-flaggen'>");
    if (p.selten) teile.push("<span class='pk-flagge selten'>SELTEN</span>");
    if (angebot) teile.push("<span class='pk-flagge angebot'>−20 % EINKAUF</span>");
    teile.push("</span>");
    teile.push("<span class='pk-lager" + (voll ? " voll" : (aktiv ? "" : " leer")) + "' title='Lagerbestand: " +
      bestand + " Stück von höchstens " + max + "'>" + bestand + " Stück</span></div>");
    teile.push("<span class='pk-kat'>" + esc(katAnzeige(p.kategorie)) + "</span>");
    teile.push("<h3 class='pk-name' title='" + attr(p.name) + "'>" + esc(p.name) + "</h3>");
    teile.push("<div class='pk-effekt'>" + esc(produktKurz(p)) + "</div>");
    teile.push("<div class='pk-preise'>");
    teile.push("<div class='pk-preis-spalte'><span>Einkauf</span><b>" +
      (angebot ? "<s>" + RL.formatGeld(p.einkauf) + "</s> " : "") + RL.formatGeld(preis) + "</b></div>");
    teile.push("<div class='pk-preis-spalte verkauf'><span>Verkauf</span><b>" + RL.formatGeld(p.verkauf) + "</b></div>");
    teile.push("</div>");
    teile.push("<div class='pk-gewinn'>Gewinn je Stück <b>+" + RL.formatGeld(gewinn) + "</b> · Nachfrage <b>" +
      nachfrageText(p.nachfrage) + "</b></div>");
    teile.push("<div class='pk-bestand'><div class='pk-balken'><i style='width:" +
      Math.round(Math.min(max, bestand) / max * 100) + "%'></i></div>" +
      "<div class='pk-bestand-text'><span>Lagerbestand <b>" + bestand + " Stück</b> · belegt <b>" + bestand + " " +
      (bestand === 1 ? "Fach" : "Fächer") + "</b></span><span>max. " + max + " pro Sorte</span></div></div>");
    teile.push("<div class='pk-status'>" + status + "</div>");
    teile.push("<div class='pk-fuss'>");
    if (voll) {
      teile.push("<button class='knopf pk-btn' disabled>Sorte voll (" + bestand + " von " + max + ")</button>");
      teile.push("<span class='pk-hinweis'>Erst über einen Sonderwunsch 1 Stück verkaufen.</span>");
    } else if (lieferRest > 0) {
      teile.push("<button class='knopf pk-btn' disabled>Lieferung läuft</button>");
    } else if (lagerVoll) {
      teile.push("<button class='knopf kauf pk-btn' data-fach-kaufen='1' data-kosten='" + fachPreis + "'>" +
        "Lagerfach kaufen · " + RL.formatGeld(fachPreis) + "</button>");
      teile.push("<span class='pk-hinweis'>+" + RL.FACH_AUSBAU_PLAETZE + " Fächer · danach dieses Produkt kaufen.</span>");
    } else {
      teile.push("<button class='knopf kauf pk-btn' data-produkt='" + esc(p.id) + "' data-kosten='" + preis + "'>" +
        (bestand > 0 ? "Nachbestellen" : "Kaufen") + " · " + RL.formatGeld(preis) + "</button>");
      if (!aktiv) teile.push("<span class='pk-hinweis'>Kaufen legt 1 Stück ins Lager.</span>");
    }
    teile.push("</div></article>");
    return teile.join("");
  }

  function baueSets(jetzt) {
    var teile = ["<div class='abschnitt'><h2>Set-Kombinationen</h2><span>Beide Teile im Lager = Set-Bonus aktiv</span></div>"];
    teile.push("<p class='lager-tipp'>Jedes Set besteht aus zwei Produkten. Sind beide im Lager, läuft der Set-Bonus zusätzlich. Fehlende Teile kannst du hier direkt in einem Schritt kaufen.</p>");
    teile.push("<div class='set-grid neu'>");
    var frei = RL.fachFrei(s);
    var fachPreis = RL.fachKosten(s);
    for (var i = 0; i < RL.SETS.length; i++) {
      var set = RL.SETS[i];
      var aktiv = RL.setAktiv(s, set);
      var fehlende = fehlendeProdukte(set.teile);
      var fehlt = [];
      for (var k = 0; k < fehlende.length; k++) fehlt.push(fehlende[k].name);
      var kaufSumme = kaufSummeFuer(fehlende, jetzt);
      teile.push("<article class='set-karte neu" + (aktiv ? " aktiv" : "") + "' data-set-karte='" + esc(set.id) + "'>");
      teile.push("<div class='set-bilder'>");
      for (k = 0; k < set.teile.length; k++) {
        if (k > 0) teile.push("<span class='set-plus' aria-hidden='true'>+</span>");
        if (window.RG) teile.push("<span class='set-bild'>" + RG.sortimentBild(set.teile[k]) + "</span>");
      }
      teile.push("</div>");
      teile.push("<div class='set-kopf'><b>" + esc(set.name) + "</b><span>" +
        (aktiv ? "AKTIV" : "unvollständig") + "</span></div>");
      teile.push("<p class='set-text'>" + esc(set.text) + "</p>");
      teile.push("<div class='set-teile neu'>");
      for (k = 0; k < set.teile.length; k++) {
        var da = RL.produktBestand(s, set.teile[k]) > 0;
        var x = RL.sortimentDef(set.teile[k]);
        teile.push("<span class='set-teil " + (da ? "da" : "fehlt") + "'>" + (da ? "✓ " : "○ ") +
          esc(x ? x.name : set.teile[k]) + (da ? " · im Lager" : " · fehlt") + "</span>");
      }
      teile.push("</div>");
      var wunschBonus = set.wunschBonus + (set.effekt && set.effekt.wunsch ? set.effekt.wunsch : 0);
      teile.push("<div class='set-wirkung'>" + esc(RL.setWirkungText(set)) +
        " · Wunsch-Bonus +" + Math.round(wunschBonus * 100) + " %</div>");
      if (aktiv) {
        teile.push("<div class='set-aktiv-hinweis'>Beide Teile im Lager – der Bonus läuft.</div>");
      } else if (fehlt.length) {
        if (frei < fehlende.length) {
          var setFachFehlt = fehlende.length - frei;
          teile.push("<div class='set-fehlt'>Fehlt: " + esc(fehlt.join(" + ")) + " · " +
            (setFachFehlt === 1 ? "1 Fach zu wenig." : setFachFehlt + " Fächer zu wenig.") + "</div>");
          teile.push("<button class='knopf kauf' data-fach-kaufen='1' data-kosten='" + fachPreis + "'>Lagerfach kaufen · " + RL.formatGeld(fachPreis) + "</button>");
        } else {
          teile.push("<div class='set-fehlt'>Fehlt: " + esc(fehlt.join(" + ")) + "</div>");
          teile.push("<button class='knopf kauf' data-set-kaufen='" + esc(set.id) + "' data-kosten='" + kaufSumme + "'>Fehlende Teile kaufen · " + RL.formatGeld(kaufSumme) + "</button>");
        }
      }
      teile.push("</article>");
    }
    teile.push("</div>");
    return teile.join("");
  }

  function baueSortiment(jetzt) {
    var w = RL.werte(s);
    if (ladenKategorie !== "alle" && !KAT_FARBEN[ladenKategorie]) ladenKategorie = "alle";
    var aktiv = RL.sortimentAktiv(s);
    var lagerBelegt = RL.fachBelegt(s);
    var lagerMax = RL.fachMax(s);
    var lagerFrei = RL.fachFrei(s);
    var fachPreis = RL.fachKosten(s);
    var nachMax = lagerMax + RL.FACH_AUSBAU_PLAETZE;
    var nachFrei = Math.max(0, nachMax - lagerBelegt);
    var angebotIds = RL.tagesAngebotIds(jetzt, s.stufe);
    var basis = ladenKategorie === "alle" ? RL.SORTIMENT : produkteDerKategorie(ladenKategorie);
    var nLager = 0, nAngebot = 0;
    for (var c = 0; c < basis.length; c++) {
      if (RL.produktBestand(s, basis[c].id) > 0) nLager++;
      if (angebotIds.indexOf(basis[c].id) >= 0) nAngebot++;
    }
    var nFehlt = basis.length - nLager;
    var gefiltert = [];
    for (var q = 0; q < basis.length; q++) {
      var pq = basis[q];
      var hat = RL.produktBestand(s, pq.id) > 0;
      if (ladenAnsicht === "lager" && !hat) continue;
      if (ladenAnsicht === "fehlt" && hat) continue;
      if (ladenAnsicht === "angebot" && angebotIds.indexOf(pq.id) < 0) continue;
      gefiltert.push(pq);
    }
    if (ladenLimit < 12) ladenLimit = 12;
    var sichtbar = gefiltert.slice(0, ladenLimit);
    var teile = [];
    teile.push("<section class='lagerfach-panel' data-lagerfach-panel data-lager-max='" + lagerMax +
      "' data-lager-belegt='" + lagerBelegt + "' data-lager-frei='" + lagerFrei + "'>");
    teile.push("<div class='lagerfach-info'><span class='eyebrow'>LAGERFÄCHER</span>" +
      "<h3>" + lagerBelegt + " von " + lagerMax + " Fächern belegt · " + lagerFrei + " frei</h3>" +
      "<div class='lager-balken lagerfach-balken'><i style='width:" +
      Math.round(Math.min(lagerMax, lagerBelegt) / Math.max(1, lagerMax) * 100) + "%'></i></div>" +
      "<p><b>1 Fach = 1 Produktstück.</b> Zusätzlich gilt pro Sorte ein eigenes Limit: normal 4 Stück, seltene Ware 2 Stück. " +
      "Alle freien Fächer können von jedem Produkt genutzt werden.</p>");
    if (lagerFrei < 1) {
      teile.push("<p class='lagerfach-hinweis voll'>Alle Fächer sind belegt. Kaufe ein Lagerfach dazu oder erfülle einen Sonderwunsch – " +
        "dabei verkaufst du 1 Stück aus dem Lager und schaffst wieder Platz.</p>");
    }
    if (lagerBelegt > lagerMax) {
      teile.push("<p class='lagerfach-hinweis voll'>Überbestand aus einem alten Spielstand: " + lagerBelegt + " Stück bei " + lagerMax +
        " Fächern. Der Bestand bleibt erhalten; nach Verkäufen kannst du wieder nachkaufen.</p>");
    }
    teile.push("</div><div class='lagerfach-kauf'><span class='lagerfach-plus'>Nächstes Lagerfach: <b>+" + RL.FACH_AUSBAU_PLAETZE + " Fächer</b></span>" +
      "<button type='button' class='knopf kauf' data-fach-kaufen='1' data-kosten='" + fachPreis + "'>" +
      "Lagerfach kaufen · " + RL.formatGeld(fachPreis) + "</button>" +
      "<small>Danach: <b>" + nachMax + " Fächer</b> · " + nachFrei + " frei</small>" +
      "<small class='lagerfach-vitrine'>Größere Erweiterung: Beleuchtete Produktvitrine mit +16 Fächern im Haus-Ausbau.</small></div></section>");

    teile.push("<section class='shop-hero comic-panel'><div class='shop-hero-text'><span class='eyebrow'>SEXSHOP ROSA · DEIN LADEN</span>" +
      "<h2>Was darf’s heute sein?</h2><p>Produkt kaufen, ins Lager legen, verkaufen: Laufkundschaft zahlt laufend Umsatz. " +
      "Ein Sonderwunsch verkauft 1 Stück aus deinem Lager zum höheren Wunschpreis.</p></div>" +
      "<div class='shop-hero-zahlen hero-zahlen'>" +
      "<div><span>Ladenumsatz</span><b>" + RL.formatGeld(w.ladenStunde) + "/h</b><small>automatisch durch Laufkundschaft</small></div>" +
      "<div><span>Lagerbestand</span><b>" + lagerBelegt + " Stück</b><small>in " + aktiv + (aktiv === 1 ? " Produkt" : " Produkten") + "</small></div>" +
      "<div><span>Freie Fächer</span><b>" + lagerFrei + " von " + lagerMax + "</b><small>Lagerkapazität: " + lagerMax + " Fächer</small></div>" +
      "<div><span>Aktive Produkte</span><b>" + aktiv + " von " + RL.SORTIMENT.length + "</b><small>Boni laufen, solange Vorrat da ist</small></div></div></section>");

    teile.push(baueTagesangebot(jetzt));
    teile.push(baueKundenwunsch(jetzt));

    var kats = produktKategorien();
    teile.push("<section class='shop-regal'>");
    teile.push("<div class='regal-kopf'><div><span class='eyebrow'>PRODUKTE</span><h2>" +
      (ladenKategorie === "alle" ? "Produktsortiment" : esc(katAnzeige(ladenKategorie))) + "</h2><p>" +
      (ladenKategorie === "alle" ? "Wähle eine Kategorie oder filtere nach Bestand. Jede Karte zeigt Einkauf, Verkauf, Gewinn und Lagerplatz." :
        esc(KAT_TEXTE[ladenKategorie] || "")) +
      "</p></div><span class='regal-anzahl'>" + Math.min(ladenLimit, gefiltert.length) + " von " + gefiltert.length +
      " Produkten</span></div>");
    teile.push("<div class='shop-ansichten' role='group' aria-label='Produktansicht'>");
    teile.push("<button type='button' class='shop-ansicht" + (ladenAnsicht === "alle" ? " aktiv" : "") +
      "' data-laden-ansicht='alle'>Alle <b>" + basis.length + "</b></button>");
    teile.push("<button type='button' class='shop-ansicht" + (ladenAnsicht === "lager" ? " aktiv" : "") +
      "' data-laden-ansicht='lager'>Im Lager <b>" + nLager + "</b></button>");
    teile.push("<button type='button' class='shop-ansicht" + (ladenAnsicht === "fehlt" ? " aktiv" : "") +
      "' data-laden-ansicht='fehlt'>Fehlt <b>" + nFehlt + "</b></button>");
    teile.push("<button type='button' class='shop-ansicht" + (ladenAnsicht === "angebot" ? " aktiv" : "") +
      "' data-laden-ansicht='angebot'>Im Angebot <b>" + nAngebot + "</b></button>");
    teile.push("</div>");
    teile.push("<div class='shop-kats' role='group' aria-label='Produktkategorien'>");
    teile.push("<button type='button' class='shop-kat" + (ladenKategorie === "alle" ? " aktiv" : "") +
      "' data-kat-filter='alle'>Alle Kategorien <b>" + RL.SORTIMENT.length + "</b></button>");
    for (var k = 0; k < kats.length; k++) {
      var kat = kats[k];
      var anzahl = produkteDerKategorie(kat).length;
      if (!anzahl) continue;
      var farbe = KAT_FARBEN[kat] || ["#fff3d6", "#b86e0a"];
      teile.push("<button type='button' class='shop-kat" + (ladenKategorie === kat ? " aktiv" : "") +
        (kat === "Sonderanfertigungen & Luxus" ? " sonder" : "") + "' style='--kat-akzent:" + farbe[1] +
        ";--kat-bg:" + farbe[0] + "' data-kat-filter='" + attr(kat) + "'><i aria-hidden='true'></i>" +
        esc(katAnzeige(kat)) + " <b>" + anzahl + "</b></button>");
    }
    teile.push("</div>");
    if (!gefiltert.length) {
      teile.push("<div class='laden-leer'><p>Keine Produkte in dieser Auswahl.</p>" +
        "<button type='button' class='knopf klein' data-laden-reset='1'>Alle Produkte zeigen</button></div>");
    } else {
      teile.push("<div class='pk-grid'>");
      for (var i = 0; i < sichtbar.length; i++) teile.push(baueProdukt(sichtbar[i], jetzt));
      teile.push("</div>");
      if (gefiltert.length > ladenLimit) {
        teile.push("<div class='laden-mehr'><button type='button' class='knopf klein' data-laden-mehr='1'>Weitere " +
          Math.min(12, gefiltert.length - ladenLimit) + " Produkte anzeigen (" + ladenLimit + " von " + gefiltert.length + ")</button></div>");
      }
    }
    teile.push("</section>");
    return teile.join("");
  }

  function baueGrundware(w) {
    var teile = [];
    var maxLager = RL.lagerMax(s);
    var bonusGesamt = String(Math.round((w.lagerFaktor - 1) * 1000) / 10).replace(".", ",");
    teile.push("<div class='abschnitt'><h2>Grundware</h2><span>" + RL.lagerAnzahl(s) + " von " +
      (RL.LAGER.length * maxLager) + " Einheiten · Einnahmenbonus +" + bonusGesamt + " %</span></div>");
    teile.push("<p class='lager-tipp'>Grundware ist der Vorrat für Laufkundschaft und belegt <b>keine</b> Produkt-Lagerfächer. " +
      "Jedes der vier Grundregale bringt bis zu +3 % Einnahmen (voll ab 4 Einheiten). Produktboni laufen separat über dein Sortiment.</p>");
    teile.push("<div class='karten'>");
    for (var i = 0; i < RL.LAGER.length; i++) {
      var def = RL.LAGER[i];
      var menge = Math.round(zahl(s.lager && s.lager[def.id], 0));
      var bonus = RL.lagerBonus(menge);
      var bonusProzent = String(Math.round(bonus * 1000) / 10).replace(".", ",");
      var kaufMenge = Math.min(def.paket, maxLager - menge);
      var preis = RL.lagerKosten(s, def.id, menge);
      var packText = kaufMenge < def.paket ? "Rest auffüllen (" + kaufMenge + ")" : def.paket + "er-Pack";
      teile.push("<article class='karte lager-karte neu'>");
      teile.push("<div class='lager-oben'>" + (window.RG ? "<span class='lager-bild'>" + RG.regalBild(def.id) + "</span>" : "") +
        "<div class='lager-text'><div class='k-name'>" + esc(def.name) + "</div>" +
        "<span class='k-rolle'>" + esc(def.text) + "</span></div>" +
        "<span class='k-badge'>" + menge + " von " + maxLager + "</span></div>");
      teile.push("<div class='lager-balken'><i style='width:" + Math.round(menge / maxLager * 100) + "%'></i></div>");
      teile.push("<div class='k-werte'><span>" + esc(def.rolle) + " im Grundregal</span><span>Bonus <b>+" +
        bonusProzent + " %</b> von max. +3 %</span></div>");
      if (menge >= maxLager) {
        teile.push("<div class='k-sperre'>Grundregal voll (" + maxLager + " von " + maxLager + " Einheiten).</div>");
      } else {
        teile.push("<div class='k-kauf'><button class='knopf kauf' data-lager='" + def.id +
          "' data-kosten='" + preis + "'>" + packText + " · " + RL.formatGeld(preis) + "</button></div>");
      }
      teile.push("</article>");
    }
    teile.push("</div>");
    return teile.join("");
  }

  /* Die Ladenkasse zeigt nur, was der Spieler für den Verkauf braucht. */
  function baueLadenkasse(w, jetzt) {
    var aktiv = RL.sortimentAktiv(s);
    var offen = RL.SORTIMENT.length - aktiv;
    var teile = [];
    teile.push("<section class='karte laden-kasse'>");
    teile.push("<div class='laden-kopf'><div><span class='laden-auge'>SEXSHOP ROSA</span>" +
      "<h3>" + (RL.berndLeiter(s) ? "Dein Laden" : "Bernds Laden") + "</h3><p>Laufkundschaft kauft automatisch: " +
      "Der Ladenumsatz hängt an Marge, Nachfrage und Bestand deiner Produkte. Sonderwünsche verkaufen zusätzlich " +
      "1 Stück aus dem Lager zum Wunschpreis.</p></div>" +
      "<span class='k-badge'>" + aktiv + (aktiv === 1 ? " aktives Produkt" : " aktive Produkte") + "</span></div>");
    teile.push("<div class='film-daten einkunft-zeile'>" +
      "<span>Ladenumsatz <b>" + RL.formatGeld(w.ladenStunde) + "/h</b></span>" +
      "<span>Warenwert im Lager <b>" + RL.formatGeld(w.ladenWert) + "</b></span>" +
      "<span>Ladeneinnahmen bisher <b>" + RL.formatGeld(zahl(s.ladenEinnahmen, 0)) + "</b></span>" +
      "<span>Über Sonderwünsche verkauft <b>" + w.verkauft + " Stück</b></span>" +
      (w.verkaufFaktor > 1.0001 ? "<span>Ladenbonus aus Ausbau <b>+" + Math.round((w.verkaufFaktor - 1) * 100) + " %</b></span>" : "") +
      "</div>");
    if (offen > 0) {
      teile.push("<div class='laden-bestell ruhig'><div><b>" + offen + " Produkte fehlen noch im Sortiment</b>" +
        "<small>Kaufe sie im Sortiment gezielt nach – dort siehst du Einkauf, Verkauf und Gewinn je Stück.</small></div>" +
        "<button type='button' class='knopf klein' data-untertab-gehe='sortiment' data-ansicht-ziel='fehlt'>Fehlende ansehen</button></div>");
    } else {
      teile.push("<div class='laden-bestell ruhig'><div><b>Alle Produkte sind im Sortiment</b>" +
        "<small>Bernd hat nichts zu bestellen und tut so, als wäre das eine Leistung.</small></div></div>");
    }
    teile.push("</section>");
    return teile.join("");
  }

  /* ------------------------------------------------------- Schwarzmarkt
     Ein Kasten, kein eigener Reiter: Fachgröße, Umsatz, Risiko, Sorten. */
  function baueSchwarzmarkt(jetzt) {
    var info = RL.schwarzInfo(s);
    var teile = [];
    teile.push("<div class='abschnitt'><h2>Unter der Theke</h2><span>" +
      (info.offen ? esc(info.name) + " · " + info.belegt + " / " + info.plaetze +
        " Sorten · " + RL.formatGeld(info.umsatz) + "/h · Risiko " +
        Math.round(info.risiko * 100) + " %"
        : "verschlossen · braucht Sexshop, Büro, Ruf und Ware im Laden") + "</span></div>");

    if (!info.offen) {
      if (window.RG) teile.push(rgStreifen(RG.schwarz(false), "Ein Fach, das es nicht gibt",
        "Noch zu. Bernd nennt es Inventur, Omi nennt es Grund zur Rede, der Rest nennt es Privatsache."));
      teile.push("<article class='karte schwarz-karte zu'><div class='k-kopf'><div>" +
        "<div class='k-name'>Geheimes Fach unter der Theke</div>" +
        "<span class='k-rolle'>Ein Fach, das es offiziell nicht gibt. Bernd nennt es „Inventur“, Omi nennt es „Grund zur Rede“.</span>" +
        "</div><span class='k-badge aus'>VERSCHLOSSEN</span></div>");
      if (info.fehlt.length) {
        teile.push("<p class='schwarz-fehlt'>Es fehlt noch: <b>" + esc(info.fehlt.join(" · ")) + "</b></p>");
      } else {
        teile.push("<p class='schwarz-text'>Alles beisammen. Ein Scharnier, ein Vorhang und ein Bernd, der nicht fragt – " +
          "mehr braucht ein Fach nicht, das es nicht gibt.</p>");
        teile.push("<div class='k-kauf'><button class='knopf kauf' data-schwarz-frei='1' data-kosten='" +
          info.einrichtung + "'>Fach einrichten · " + RL.formatGeld(info.einrichtung) + "</button></div>");
      }
      teile.push("</article>");
      return "<div class='ux-sec' data-ux-sec='ware'>" + teile.join("") + "</div>" +
        "<div class='ux-sec' data-ux-sec='sicherheit'><p class='lager-tipp'>Noch kein Fach – " +
        "Sicherheitstechnik gibt es erst, wenn es etwas zu sichern gibt.</p></div>";
    }

    teile.push("<div class='ux-sec' data-ux-sec='ware'>");
    if (window.RG) teile.push(rgStreifen(RG.schwarz(true), "Fach, Lager, Keller",
      "Geheimfach unter der Theke, Kisten im Dunkeln, ein Keller mit Stufen und eine Anlage, die piept."));
    teile.push("<article class='karte schwarz-karte'><div class='k-kopf'><div>" +
      "<div class='k-name'>" + esc(info.name) + "</div>" +
      "<span class='k-rolle'>" + esc(info.text) + "</span></div>" +
      "<span class='k-badge'>" + info.belegt + " / " + info.plaetze + "</span></div>");
    teile.push("<div class='schwarz-daten'>" +
      wert("Umsatz", RL.formatGeld(info.umsatz) + "/h") +
      wert("Risiko", Math.round(info.risiko * 100) + " %") +
      wert("je Sorte", info.lager + " Einheiten") +
      wert("eingenommen", RL.formatGeld(info.einnahmen)) +
      wert("Sicherheit", info.alarm + " / 2") +
      "</div>");
    teile.push("<p class='schwarz-omi'>" + esc(info.omi) + "</p>");
    teile.push("</article>");
    teile.push("</div>");
    teile.push("<div class='ux-sec' data-ux-sec='sicherheit'>");
    teile.push("<div class='abschnitt'><h2>Sicherheit & Ausbau</h2><span>Alarmanlage, Ausbau, Risiko</span></div>");
    teile.push("<div class='schwarz-knoepfe'>");
    if (info.naechste) {
      teile.push("<button class='knopf klein kauf' data-schwarz-ausbau='1' data-kosten='" +
        info.naechste.kosten + "'>" + esc(info.naechste.name) + " · " +
        RL.formatGeld(info.naechste.kosten) + "</button>");
    }
    if (info.alarm < 2) {
      teile.push("<button class='knopf klein" + (info.alarmGratis ? "" : " kauf") +
        "' data-schwarz-alarm='1' data-kosten='" + info.alarmKosten + "'>Sicherheitstechnik " +
        (info.alarm + 1) + " · " + (info.alarmGratis ? "Opi baut sie gratis" : RL.formatGeld(info.alarmKosten)) +
        "</button>");
    }
    teile.push("</div>");
    teile.push("</div>");
    teile.push("<div class='ux-sec' data-ux-sec='ware'>");
    teile.push("<article class='karte schwarz-karte'>");

    for (var i = 0; i < RL.SCHWARZ.length; i++) {
      var p = RL.SCHWARZ[i];
      var bestand = RL.schwarzBestand(s, p.id);
      var gesperrt = p.ab && info.stufe < p.ab;
      var rest = RL.schwarzLieferRest(s, p.id, jetzt);
      var ekPreis = RL.schwarzEinkaufPreis(s, p.id);
      teile.push("<div class='schwarz-post" + (bestand > 0 ? " da" : "") + (gesperrt ? " gesperrt" : "") + "'>" +
        "<div class='sp-kopf'>" + (window.RG ? "<span class='sp-bild'>" + RG.schwarzWare(p.kategorie) + "</span>" : "") +
        "<b>" + esc(p.name) + "</b><span>" + esc(p.kategorie) + "</span>" +
        "<em>" + bestand + " / " + info.lager + "</em></div>" +
        "<p class='sp-text'>" + esc(p.text) + "</p>" +
        "<div class='sp-fuss'><span>Einkauf " + RL.formatGeld(ekPreis) + " · Verkauf " +
        RL.formatGeld(p.verkauf) + " · Risiko " + Math.round(p.risiko * 100) + " %</span>");
      if (gesperrt) {
        teile.push("<em class='sp-hinweis'>erst mit " + (p.ab >= 3 ? "Keller" : "verstecktem Lager") + "</em>");
      } else if (rest > 0) {
        teile.push("<em class='sp-hinweis'>Lieferung in " + rest + " s</em>");
      } else {
        teile.push("<button class='knopf klein kauf' data-schwarz-kauf='" + p.id +
          "' data-kosten='" + ekPreis + "'>Nachbestellen · " + RL.formatGeld(ekPreis) + "</button>");
      }
      teile.push("</div></div>");
    }
    teile.push("<p class='lager-tipp'>Alles hier ist fiktiv: Wundermittel, Wachmacher, Geheimkoffer. " +
      "Echte Potenzmittel wie Viagra gibt es nur in der Apotheke auf Rezept – hier gibt es höchstens die leere Schachtel. " +
      "Der Umsatz läuft über dieselbe Kasse wie der Laden, der Bestand über ein eigenes Versteck, und das Risiko über deinen Ruf.</p>");
    teile.push("</article>");
    teile.push("</div>");
    return teile.join("");
  }

  /* Vor der Übernahme ist der Sexshop ein Laden von Bernd: Einkauf und ein
     klares Übernahmeziel. Die Regalwirtschaft erscheint erst danach. */
  function baueSexshopVorBesitz() {
    var info = RL.berndInfo(s);
    var teile = ["<div class='ux-sec' data-ux-sec='theke'>"];
    teile.push("<div class='abschnitt'><h2>Bernds Sexshop</h2><span>Einkauf · Übernahme später</span></div>");
    teile.push("<div class='shop-front'>" +
      (window.RG ? RG.portrait("bernd", "bernd") : "<span>B</span>") +
      "<div><b>Bernd</b><p>„" + esc(letzterSpruch || "Chef, das Sortiment gehört noch mir. Du kaufst, ich rede.") +
      "“</p><p>Kondome für deine Arbeit bekommst du hier. Regale, Lager und Kasse werden erst deine, wenn du den Laden übernimmst.</p></div></div>");
    teile.push("<div class='shop-kauf'><span>Kondome für die eigene Arbeit · Vorrat <b>" +
      RL.formatZahl(s.kondome) + "</b></span><span class='welt-hinweis'>Nachschub gibt es im Sexshop (Menü „Orte“): Bernd ansprechen oder „Kondome kaufen“. Der Viererpack kostet weiterhin 5 €.</span></div>");
    teile.push("<article class='karte shop-uebernahme'><div class='k-kopf'><div>" +
      "<div class='k-name'>Sexshop übernehmen</div>" +
      "<span class='k-rolle'>Bernd bleibt hinter der Theke, aber ab dann führt er deine Kasse.</span></div>" +
      "<span class='k-badge'>" + RL.formatGeld(info.kosten || 0) + "</span></div>");
    teile.push("<p>Danach schaltest du Einkauf, Lager, Sortiment und Verkauf frei. Der Laden wirft erst dann eigenen Umsatz ab; vorher ist er nur Bernds Geschäft.</p>");
    if (info.frei) {
      teile.push("<button type='button' class='knopf kauf' data-sexshop-kaufen='1' data-kosten='" +
        info.kosten + "'>Übernehmen · " + RL.formatGeld(info.kosten) + "</button>");
    } else {
      teile.push("<div class='k-sperre'>Es fehlt noch: " + esc((info.fehlt || []).join(" · ")) + "</div>");
    }
    teile.push("</article></div>");
    return teile.join("");
  }

  function baueLaden() {
    var jetzt = Date.now();
    if (!RL.sexshopBesitz(s)) return baueSexshopVorBesitz();
    var w = RL.werte(s);
    letzterLadenTag = Math.floor(jetzt / 86400000);
    var laune = Math.round(zahl(s.laune, 72));
    var kunden = Math.round(zahl(s.kundenzufriedenheit, 68));
    var teile = [];

    teile.push("<div class='ux-sec' data-ux-sec='sortiment'>");
    teile.push("<div class='shop-kauf'><span>Kondome für die eigene Arbeit · Vorrat <b>" +
      RL.formatZahl(s.kondome) + "</b></span><span class='welt-hinweis'>Nachschub im Sexshop (Menü „Orte“): Viererpack 5 €.</span></div>");
    teile.push(baueSortiment(jetzt));
    teile.push("</div>");

    teile.push("<div class='ux-sec' data-ux-sec='theke'>");
    if (s.wunsch) {
      var wset = s.wunsch.set ? RL.setDef(s.wunsch.set) : null;
      var wp = RL.wunschPreis(s, s.wunsch, jetzt);
      teile.push("<div class='shop-wunsch-zeiger'><span>" +
        (wset ? "Eine Sammelbestellung („" + esc(wset.name) + "“) wartet im Sortiment: 1 Paket verkaufen bringt +" + RL.formatGeld(wp.gesamt) + "."
          : "Ein Sonderwunsch wartet im Sortiment: 1 Stück verkaufen bringt +" + RL.formatGeld(wp.gesamt) + ".") +
        "</span><button type='button' class='knopf klein' data-untertab-gehe='sortiment' data-zum-wunsch='1'>Zum Wunsch</button></div>");
    }
    teile.push(baueLadenkasse(w, jetzt));
    if (window.RG) teile.push(rgStreifen(RG.laden(Math.min(2, Math.max(0, zahl(s.standorte, 1) - 1))), "Laden und Lager",
      "Theke, Regale, Bernd. Das Schild am Lager sagt „Inventur“, die Kisten sagen etwas anderes."));
    teile.push("<div class='abschnitt'><h2>Deine Produktboni</h2><span>" +
      RL.sortimentAktiv(s) + " aktive Produkte · " + RL.sortimentAnzahl(s) + " Stück im Lager</span></div>");
    teile.push(baueBonusPanel(w, jetzt));

    teile.push("<div class='bernd-karte'>");
    teile.push("<div class='bernd-portrait'>" + (window.RG ? RG.portrait("bernd", "bernd") : "<span>B</span>") + "<b>BERND</b></div>");
    teile.push("<div class='bernd-inhalt'><div class='bernd-name'>Bernd <small>" +
      (RL.berndLeiter(s) ? "Leiter des Sexshops · führt deine Kasse · hat schon alles gesehen" :
        "Lager & Verkauf · fest angestellt · hat schon alles gesehen") + "</small></div>");
    teile.push("<p class='bernd-zitat'>„" + esc(letzterSpruch) + "“</p>");
    teile.push("<div class='bernd-werte'>");
    teile.push("<div class='bernd-wert'><span>Laune</span><i class='mini-balken'><b style='width:" + laune + "%'></b></i><em>" + laune + " %</em></div>");
    teile.push("<div class='bernd-wert'><span>Kunden</span><i class='mini-balken'><b style='width:" + kunden + "%'></b></i><em>" + kunden + " %</em></div>");
    teile.push("</div></div></div>");
    teile.push("<p class='lager-tipp'>So läuft's: Produkt kaufen → Boni laufen, solange Vorrat da ist → Ladenumsatz läuft automatisch → " +
      "Sonderwunsch verkauft 1 Stück mit Bonus. Nach dem Kauf sind Boni 3 Minuten doppelt so stark. Seltene Ware hat Lieferzeit; " +
      "Tagesangebote wechseln um Mitternacht.</p>");
    teile.push("</div>");

    teile.push("<div class='ux-sec' data-ux-sec='lager'>");
    teile.push(baueSets(jetzt));
    teile.push(baueGrundware(w));
    teile.push("</div>");
    return teile.join("");
  }

  function ladenTakt(jetzt) {
    if (tab !== "sexshop" || !e.inhalt) { letzterLadenTag = null; return; }
    var tag = Math.floor(jetzt / 86400000);
    if (letzterLadenTag !== null && tag !== letzterLadenTag) {
      letzterLadenTag = tag;
      neuZeichnen();
      return;
    }
    letzterLadenTag = tag;
    var wechsel = false;
    var knoten = e.inhalt.querySelectorAll("[data-liefer-rest], [data-neuheit-rest], [data-angebot-rest]");
    for (var i = 0; i < knoten.length; i++) {
      var ende = parseFloat(knoten[i].getAttribute("data-liefer-rest") ||
        knoten[i].getAttribute("data-neuheit-rest") || knoten[i].getAttribute("data-angebot-rest"));
      if (!isFinite(ende)) continue;
      var rest = Math.max(0, Math.ceil((ende - jetzt) / 1000));
      if (rest <= 0) {
        wechsel = true;
        knoten[i].textContent = "vorbei";
      } else {
        knoten[i].textContent = RL.formatDauer(rest);
      }
    }
    if (wechsel) neuZeichnen();
  }

  /* ------------------------------------------------------------- Aufträge
     Drei Angebote liegen immer auf dem Tisch. Annehmen verschiebt eine Karte
     nach „läuft“, Ablehnen und Wechseln tauschen nur das Angebot. Fristen und
     Fortschritt kommen aus dem Kern; hier wird nichts doppelt gerechnet. */
  function baueAuftraege() {
    var jetzt = Date.now();
    var info = RL.auftraegeInfo(s, jetzt);
    var teile = [];
    teile.push("<div class='abschnitt'><h2>Aufträge & dreckige Deals</h2><span>" +
      info.aktiv.length + " / " + info.maxAktiv + " laufend · " + info.angebote.length +
      " Angebote · " + info.erledigt.length + " zuletzt erledigt</span></div>");
    teile.push("<p class='lager-tipp'>Zwei bis drei Angebote liegen immer auf dem Tisch. " +
      "Annehmen, ablehnen oder wechseln kostet nichts; ein abgelehnter oder verfallener Auftrag " +
      "bestraft dich nicht. Die Fristen laufen in Spielstunden – 24 Stunden sind 24 echte Minuten. " +
      "Bezahlt wird aus der normalen Kasse, nicht aus einer zweiten Währung.</p>");

    if (info.aktiv.length) {
      teile.push("<div class='abschnitt'><h2>Läuft gerade</h2><span>Frist im Blick behalten · " +
        "zurücklegen ist jederzeit ohne Strafe möglich</span></div>");
      teile.push("<div class='karten auftrag-karten'>");
      for (var i = 0; i < info.aktiv.length; i++) teile.push(baueAuftragKarte(info.aktiv[i], true));
      teile.push("</div>");
    } else {
      teile.push("<p class='auftrag-leer'>Noch kein Auftrag angenommen. Die Angebote unten warten schon – " +
        "und einer davon riecht nach Ärger.</p>");
    }

    teile.push("<div class='abschnitt'><h2>Angebote auf dem Tisch</h2><span>" +
      (info.aktiv.length >= info.maxAktiv ? "alle Plätze belegt – erst einen Auftrag zurücklegen" :
        "annehmen, ablehnen oder gegen einen neuen tauschen") + "</span></div>");
    teile.push("<div class='karten auftrag-karten'>");
    for (var j = 0; j < info.angebote.length; j++) {
      teile.push(baueAuftragKarte(info.angebote[j], false, info.aktiv.length >= info.maxAktiv));
    }
    teile.push("</div>");

    if (info.erledigt.length || info.trophaeen.length) {
      teile.push("<div class='abschnitt'><h2>Erledigt & eingerahmt</h2><span>" +
        "keine Punkte, keine Rangliste – nur Beweise</span></div>");
      if (info.erledigt.length) {
        teile.push("<ul class='auftrag-historie'>");
        for (var k = 0; k < info.erledigt.length; k++) {
          var e = info.erledigt[k];
          teile.push("<li><b>" + esc(e.titel) + "</b><span>" + esc(e.geber) + " · " +
            esc(e.belohnungText || "ohne Beleg") + "</span></li>");
        }
        teile.push("</ul>");
      }
      if (info.trophaeen.length) {
        teile.push("<p class='auftrag-trophaeen'><b>Trophäen:</b> " +
          info.trophaeen.map(esc).join(" · ") + "</p>");
      }
    }
    return teile.join("");
  }

  function baueAuftragKarte(a, istAktiv, voll) {
    var teile = [];
    teile.push("<article class='karte auftrag-karte" + (istAktiv ? " laeuft" : "") + "'>");
    teile.push("<div class='k-kopf'><div><div class='k-name'>" + esc(a.titel) + "</div>" +
      "<span class='k-rolle'>" + esc(a.geber) + "</span></div>" +
      "<span class='k-badge" + (istAktiv ? "" : " aus") + "'>" +
      (istAktiv ? "läuft" : "Angebot") + "</span></div>");
    teile.push("<p class='k-text'>" + esc(a.text) + "</p>");
    teile.push("<div class='k-werte auftrag-ziel'><span>Ziel</span><span><b>" +
      esc(a.zielText) + "</b></span></div>");
    if (istAktiv) {
      teile.push("<div class='auftrag-fortschritt'><i style='width:" + a.pct + "%'></i></div>");
      teile.push("<div class='k-werte'><span>" + esc(a.fortschrittText) + "</span><span>noch " +
        esc(a.restText) + "</span></div>");
    } else {
      teile.push("<div class='k-werte'><span>Frist nach Annahme</span><span><b>" +
        esc(a.fristText) + "</b></span></div>");
    }
    teile.push("<div class='k-werte auftrag-belohnung'><span>Belohnung</span><span><b>" +
      esc(a.belohnungText) + "</b></span></div>");
    teile.push("<div class='k-kauf auftrag-knoepfe'>");
    if (istAktiv) {
      teile.push("<button class='knopf klein' type='button' data-auftrag-abbrechen='" +
        esc(a.id) + "'>Zurücklegen · ohne Strafe</button>");
    } else {
      teile.push("<button class='knopf klein kauf' type='button' data-auftrag-annehmen='" +
        esc(a.id) + "'" + (voll ? " disabled" : "") + ">Annehmen</button>");
      teile.push("<button class='knopf klein' type='button' data-auftrag-ablehnen='" +
        esc(a.id) + "'>Ablehnen</button>");
      teile.push("<button class='knopf klein' type='button' data-auftrag-wechseln='" +
        esc(a.id) + "'>Wechseln</button>");
    }
    teile.push("</div></article>");
    return teile.join("");
  }

  function wirkungText(u) {
    if (u.art === "einnahme") return "+" + Math.round((u.faktor - 1) * 100) + " % Einnahmen";
    if (u.art === "tempo") return "−" + Math.round((1 - u.faktor) * 100) + " % Wartezeit";
    if (u.art === "lager") return "+" + u.plaetze + " Plätze je Grundregal";
    if (u.art === "fach") return "+" + u.plaetze + " Lagerfächer";
    if (u.art === "verkauf") return "+" + Math.round((u.faktor - 1) * 100) + " % Ladenumsatz";
    if (u.art === "studio") return filmStudioText(u);
    return "+" + Math.round((u.faktor - 1) * 100) + " % Offline-Ertrag · +" + u.stunden + " h";
  }

  /* ------------------------------------------------------------- Szene
     Drei Werte übereinander, darunter eine Zeile je Aktion. Kein Kasten-
     Friedhof: alles, was läuft, steht als schmale Liste da. */
  function baueKarriere() {
    var info = RL.chefInfo(s);
    var anteil = info.naechste ? info.naechste.anteil : 1;
    var text = info.naechste
      ? (info.naechste.frei ? "Nächster Status: " + info.naechste.name + " – erreicht, sobald der Betrieb es hergibt."
        : "Nächster Status: " + info.naechste.name + " · es fehlt: " + info.naechste.fehlt.join(" · ") + ".")
      : "König der Nacht. Mehr Rang gibt es nicht, nur mehr Nacht.";
    return "<article class='karte karriere-karte' data-karriere>" +
      "<div class='karriere-kopf'><span>UNTERNEHMENSSTATUS</span><b data-chef-name>" + esc(info.name) +
      "</b><em>automatisch</em></div>" +
      "<div class='karriere-balken'><b data-chef-balken style='transform:scaleX(" + anteil.toFixed(3) + ")'></b></div>" +
      "<p data-chef-faehig>" + esc(info.faehig + ": " + info.effekt) + "</p>" +
      "<p data-chef-fehlt>" + esc(text) + "</p>" +
      "</article>";
  }

  function baueSzeneTab() {
    var jetzt = Date.now();
    var info = RL.szeneInfo(s, jetzt);
    var teile = [];
    teile.push("<div class='ux-sec' data-ux-sec='lage'>");
    teile.push(baueKarriere());
    var stufen = ["keine", "geduldet", "präsent", "überall"];
    teile.push("<div class='abschnitt'><h2>Szene & Einfluss</h2><span>" +
      info.kontakte + " / 5 Kontakte · Biker-Gang " + esc(stufen[info.biker] || "keine") +
      " · Kritiker " + (info.kritiker === 1 ? "Verbündeter" : info.kritiker === -1 ? "Gegner" : "neutral") +
      "</span></div>");

    teile.push("<div class='karte szene-werte'>");
    teile.push(szeneBalken("Firmenruf", info.ruf, "Kunden, Partner, Öffentlichkeit", "ruf"));
    teile.push(szeneBalken("Einfluss", info.einfluss, "Kontakte, Verbündete, Türen", "einfluss"));
    teile.push(szeneBalken("Schrecken", info.schrecken, "wirkt – und kostet Kunden", "schrecken"));
    teile.push("</div>");

    if (window.RG) teile.push(rgStreifen(RG.zentrale(), "Die Aktionszentrale",
      "Bikertisch, kleine Bühne, Presseecke, Sicherheitskasten. Drei Symbole für das, was hier zählt."));

    if (info.buffs.length) {
      var bl = [];
      for (var b = 0; b < info.buffs.length; b++) {
        bl.push(esc(info.buffs[b].name) + " noch " +
          Math.max(1, Math.ceil((zahl(info.buffs[b].bis, jetzt) - jetzt) / 60000)) + " min");
      }
      teile.push("<p class='szene-laufend'>Läuft gerade: " + bl.join(" · ") + "</p>");
    }

    teile.push("</div>");
    teile.push("<div class='ux-sec' data-ux-sec='aktionen'>");
    teile.push("<div class='abschnitt'><h2>Aktionszentrale</h2><span>" +
      RL.SZENE_AKTIONEN.length + " Aktionen · jede kostet Geld, keine gelingt immer</span></div>");
    for (var i = 0; i < info.liste.length; i++) {
      var eintrag = info.liste[i], def = eintrag.def;
      teile.push("<div class='szene-aktion" + (eintrag.frei ? "" : " gesperrt") + "'>");
      teile.push("<div class='sa-kopf'><b>" + esc(def.name) + "</b><span>" + esc(def.gruppe) +
        "</span><em>" + RL.formatGeld(eintrag.kosten) + "</em></div>");
      teile.push("<p class='sa-text'>" + esc(def.text) + "</p>");
      teile.push("<div class='sa-fuss'><span>");
      if (eintrag.rest > 0) teile.push("läuft noch · " + eintrag.rest + " s");
      else if (eintrag.fehlt.length) teile.push("fehlt: " + esc(eintrag.fehlt.join(" · ")));
      else teile.push("Risiko: Ausgang offen");
      teile.push("</span>");
      if (eintrag.frei) {
        teile.push("<button class='knopf klein kauf' data-szene-aktion='" + def.id +
          "' data-kosten='" + eintrag.kosten + "'>Starten · " +
          RL.formatGeld(eintrag.kosten) + "</button>");
      }
      teile.push("</div></div>");
    }
    teile.push("<p class='lager-tipp'>Alles hier ist Satire mit abstrakten Folgen: keine Anleitung, keine echten Methoden. " +
      "Einfluss öffnet Aktionen und senkt den Schwarzmarkt-Einkauf (2 % je Kontakt), Schrecken hebt den Schwarzmarkt-Umsatz " +
      "und senkt das Risiko, kostet aber Kunden. Vorteile laufen nach Minuten ab.</p>");
    teile.push("</div>");
    return teile.join("");
  }

  function szeneBalken(name, wert, text, art) {
    return "<div class='szene-wert " + art + "'><div class='sw-kopf'><b>" + esc(name) + "</b>" +
      "<span>" + esc(text) + "</span><em>" + Math.round(wert) + " / 100</em></div>" +
      "<i class='sw-balken'><b style='width:" + Math.max(0, Math.min(100, wert)) + "%'></b></i></div>";
  }

  /* ---------------------------------------------------------------- Erfolge */
  function baueErfolge() {
    var teile = ["<div class='ux-sec' data-ux-sec='erfolge'>"];
    var hat = 0;
    for (var i = 0; i < RL.ERFOLGE.length; i++) if (s.erfolge[RL.ERFOLGE[i].id]) hat++;
    teile.push("<div class='abschnitt'><h2>Erfolge & feuchte Hände</h2><span>" + hat + " von " +
      RL.ERFOLGE.length + " · jeder Erfolg macht die Kasse feuchter</span></div>");
    teile.push("<div class='erfolge'>");
    for (i = 0; i < RL.ERFOLGE.length; i++) {
      var a = RL.ERFOLGE[i];
      var geschafft = !!s.erfolge[a.id];
      teile.push("<div class='erfolg" + (geschafft ? " hat" : "") + "'>" +
        "<span class='medaille'>" + (geschafft ? "★" : "☆") + "</span>" +
        "<div><div class='e-name'>" + a.name + "</div>" +
        "<div class='e-text'>" + a.text + "</div>" +
        "<div class='e-bonus'>" + (geschafft ? "geschafft" : "offen") + " · +" +
        Math.round(a.bonus * 100) + " % Einnahmen</div></div></div>");
    }
    teile.push("</div>");
    teile.push("</div>");
    return teile.join("");
  }

  /* ---------------------------------------------------------------- Chronik */
  function baueChronik() {
    var w = RL.werte(s);
    var teile = ["<div class='ux-sec' data-ux-sec='zahlen'>", "<div class='werte-liste'>"];
    teile.push(wert("Kriegskasse", RL.formatGeld(s.geld)));
    teile.push(wert("Umsatz je Stunde", RL.formatGeld(w.proStunde)));
    teile.push(wert("Gesamterlös", RL.formatGeld(s.gesamtEinnahmen)));
    teile.push(wert("Investitionen", RL.formatGeld(s.gesamtAusgaben)));
    teile.push(wert("Personal", RL.anzahlPersonal(s) + FEST));
    teile.push(wert("Laune im Team", Math.round(zahl(s.laune, 72)) + " %"));
    teile.push(wert("Kundenzufriedenheit", Math.round(zahl(s.kundenzufriedenheit, 68)) + " %"));
    teile.push(wert("Ware im Regal", RL.lagerAnzahl(s) + " Einheiten"));
    teile.push(wert("Produkte aktiv", RL.sortimentAktiv(s) + " / " + RL.SORTIMENT.length));
    teile.push(wert("Produkteinheiten", RL.sortimentAnzahl(s)));
    teile.push(wert("Produktboni", "+" + Math.round(w.produktBoni.einnahme * 100) + " % Einnahmen"));
    teile.push(wert("Regalbonus", "+" + Math.round((w.lagerFaktor - 1) * 100) + " %"));
    teile.push(wert("Standorte", s.standorte));
    teile.push(wert("Geschäftsfaktor", "×" + zahlKurz(w.gesamtFaktor)));
    teile.push(wert("Schichtzeit", RL.formatDauer(s.gespielt)));
    teile.push(wert("Eigene Handgriffe", RL.formatZahl(s.klicks)));
    teile.push(wert("Handarbeit bereit", RL.formatDauer(w.cooldownHand)));
    teile.push(wert("Zusatzgeschäft bereit", RL.formatDauer(w.cooldownExtra)));
    teile.push("</div>");
    teile.push("</div>");
    teile.push("<div class='ux-sec' data-ux-sec='entscheidungen'>");

    var ent = RL.entscheidungAktiv(s);
    if (ent) {
      teile.push("<article class='karte entscheidung'>");
      teile.push("<div class='k-kopf'><div><div class='k-name'>Chefsache · " + esc(ent.frage) + "</div>" +
        "<span class='k-rolle'>Eine Entscheidung, die keiner für dich trifft. Auch nicht Bernd.</span></div>" +
        "<span class='k-badge'>OFFEN</span></div>");
      teile.push("<p class='entscheidung-text'>" + esc(ent.text) + "</p>");
      for (var ei = 0; ei < ent.optionen.length; ei++) {
        var op = ent.optionen[ei];
        teile.push("<div class='entscheidung-option'>" +
          "<button class='knopf kauf' data-entscheidung='" + ei + "' data-kosten='" + op.kosten + "'>" +
          esc(op.text) + (op.kosten ? " · " + RL.formatGeld(op.kosten) : "") + "</button>" +
          "<small>Danach: " + esc(op.folge) + "</small></div>");
      }
      teile.push("</article>");
    } else {
      teile.push("<p class='film-leer'>Keine offene Chefsache. Der nächste Anruf kommt bestimmt – " +
        "bis dahin regiert Bernd allein.</p>");
    }
    teile.push("</div>");
    teile.push("<div class='ux-sec' data-ux-sec='chronik'>");

    teile.push("<div class='abschnitt'><h2>Chronik & Gerüchte</h2><span>Meldungen, Ereignisse, " +
      "Chefsachen – die letzten feuchten Momente</span></div>");
    if (!s.chronik || !s.chronik.length) {
      teile.push("<div class='leer'>Noch nichts passiert. Die Straße wartet – und die Kundschaft auch.</div>");
    } else {
      var marken = { meldung: "Meldung", chef: "Chefsache", film: "Film", bordell: "Haus",
        laden: "Laden", personal: "Personal" };
      teile.push("<ul class='chronik'>");
      for (var ci = 0; ci < s.chronik.length; ci++) {
        var z = s.chronik[ci];
        var marke = marken[z.art] || "";
        teile.push("<li" + (z.art ? " class='art-" + esc(z.art) + "'" : "") + "><time>" + uhrzeit(z.t) +
          "</time><span>" + (marke ? "<b class='chronik-art'>" + marke + "</b>" : "") +
          z.text + "</span></li>");
      }
      teile.push("</ul>");
    }
    teile.push("</div>");
    return teile.join("");
  }

  /* --------------------------------------------------------- ROSA Pictures */
  function filmZeitpunkt(t) {
    try {
      return new Date(t).toLocaleString("de-DE", {
        day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
        timeZone: "Europe/Berlin"
      });
    } catch (fehler) {
      return "—";
    }
  }

  function filmRufWort(ruf) {
    if (ruf >= 90) return "Kultstatus";
    if (ruf >= 75) return "angesehen";
    if (ruf >= 60) return "solide";
    if (ruf >= 45) return "unauffällig";
    if (ruf >= 30) return "angeschlagen";
    return "Ruf ruiniert";
  }

  function filmFehler(r) {
    if (!r) return;
    if (r.grund === "geld") toast("Die Kasse gibt nicht mehr her: " + RL.formatGeld(r.preis), "");
    else if (r.grund === "laeuft") toast("Es läuft schon ein Dreh. Bernd kann nicht zweimal gleichzeitig Kaffee holen.", "");
    else if (r.grund === "requisite") toast(r.spruch || "Ohne Requisite kein Dreh – erst im eigenen Laden einkaufen.", "");
    else if (r.grund === "cast") toast(r.spruch || "Kein Darsteller frei – erst Personal einstellen.", "");
    else if (r.grund === "crew") toast(r.spruch || "Diese Kraft ist schon im Dreh oder nicht eingestellt.", "");
    else if (r.grund === "genre") toast("„" + (r.name || "Diese Produktion") +
      "“ gibt es erst ab Ruf " + r.rufAb + " – aktuell " + RL.firmenRuf(s) + ".", "");
    else if (r.grund === "studio") toast("Für den Dreh fehlt noch: " + (r.fehlt || []).join(" · ") + ".", "");
    else if (r.grund === "vergeben") toast("Der Film ist schon verwertet. Ein zweites Mal zahlt niemand.", "");
    else if (r.grund === "bestand-voll") toast("Das Regal ist voll (" + r.bestand + " / " + r.max + "). Erst verkaufen, dann nachkaufen.", "");
    else if (r.grund === "fach") {
      var regalName = { gleit: "Gleitmittel", spielzeug: "Spielzeug", dessous: "Dessous", pflege: "Pflege" }[r.regal] || r.regal;
      toast("Kein Fach frei im Regal „" + regalName + "“ – erst Platz schaffen.", "");
    }
    else if (r.grund === "lieferung") toast("Lieferung unterwegs, noch " + RL.formatDauer(r.rest) + ".", "");
    else toast("Das kennt der Laden nicht. Bernd zuckt mit den Schultern.", "");
  }

  /* Was eine Person an Qualität mitbringt: Talent, Level und Filmerfahrung. */
  function filmTalentWert(fc) {
    return RL.filmTalentWert(fc.def, fc.level, RL.filmErfahrung(s, fc.def.id), fc.rang || 0);
  }

  /* Warum eine Beförderung nicht geht – in einem Satz, ohne Amtston. */
  function karriereFehler(r) {
    if (!r) return "Das ging nicht.";
    if (r.grund === "geld") return "Die Kasse gibt nicht mehr her: " + RL.formatGeld(r.preis);
    if (r.grund === "fuehrung") return (r.name || "Diese Person") +
      " ist keine Führungspersönlichkeit. Bleibt Spezialist – und weiß es.";
    if (r.grund === "bedingung") return "Es fehlt noch: " + (r.fehlt || []).join(" · ");
    if (r.grund === "max") return "Weiter geht es nicht. Eine Legende ist eine Legende.";
    if (r.grund === "aktiv") return "Diese Rolle ist schon vergeben.";
    return "Das ging nicht.";
  }

  function filmStudioText(u) {
    var teile = [];
    if (u.qualitaet) teile.push("+" + u.qualitaet + " Qualität");
    if (u.einnahme) teile.push("+" + Math.round((u.einnahme - 1) * 100) + " % Lizenz");
    if (u.dauer) teile.push("−" + Math.round((1 - u.dauer) * 100) + " % Drehzeit");
    if (u.kosten) teile.push("+" + Math.round((u.kosten - 1) * 100) + " % Kosten");
    return teile.join(" · ");
  }

  function baueFilm() {
    if (!s.film) s.film = { ruf: RL.FILM_RUF_START, produktionen: [], archiv: [] };
    var jetzt = Date.now();
    var ruf = RL.filmRuf(s);
    var rufBonus = RL.filmRufBonus(s);
    var studio = RL.filmStudio(s);
    var liste = RL.filmRequisitenListe(s, jetzt);
    var anzahl = RL.filmRequisitenAnzahl(s);
    var wert = RL.filmRequisitenWert(s);
    var laufen = s.film.produktionen;
    var archiv = s.film.archiv;
    var stunde = RL.filmEinnahmenStunde(s);
    var werbewelle = RL.filmSchubFaktor(s, jetzt);
    var verdient = RL.filmGesamtEinnahmen(s);
    var lizenzen = RL.filmLizenzAnzahl(s);
    var teile = [], i;
    var bereit = RL.filmBereitInfo(s);
    if (!bereit.bereit) {
      var gJetzt = RL.gebaeudeAktuell(s);
      return "<div class='ux-sec' data-ux-sec='dreh'><div class='abschnitt'><h2>ROSA PICTURES</h2><span>gesperrt · Studio und Technik fehlen</span></div>" +
        "<article class='karte film-lock'><div class='k-kopf'><div><div class='k-name'>ROSA Pictures braucht ein Studio</div>" +
        "<span class='k-rolle'>Ohne Fotostudio, Filmstudio und die passende Technik gibt es keine Produktionen.</span></div>" +
        "<span class='k-badge aus'>GESPERRT</span></div>" +
        (window.RG ? rgStreifen(RG.studio(0), "ROSA Pictures", "Noch steht hier kein Set. Kein Licht, keine Kamera, keine Aufnahme.") : "") +
        "<p class='k-text'>Dein Betrieb ist " + esc(gJetzt.name) + ". Für Fotoshootings und Filme brauchst du echte Räume: erst ein Fotostudio, später ein Filmstudio, dazu Kamera und Licht.</p>" +
        "<div class='k-sperre'>Es fehlt noch: <b>" + esc(bereit.fehlt.join(" · ")) + "</b></div>" +
        "<p class='lager-tipp'>" + (bereit.hinweis ? esc(bereit.hinweis) + " " : "") +
        "Räume und Ausstattung richtest du im Bordell unter „Zimmer & Belegung“ und im Büro unter „Verwaltung“ ein.</p>" +
        "<div class='k-kauf'><button type='button' class='knopf kauf' data-gehe='haus' data-ziel='haus-grundriss'>Zum Grundriss</button>" +
        "<button type='button' class='knopf klein' data-gehe='haus' data-ziel='haus-ausbau'>Ausstattung ansehen</button></div></article></div>";
    }
    teile.push("<div class='ux-sec' data-ux-sec='dreh'>");
    var crew = RL.charakterListe(s), freiCast = [];
    for (i = 0; i < crew.length; i++) if (!crew[i].imDreh) freiCast.push(crew[i]);

    teile.push("<div class='abschnitt'><h2>ROSA PICTURES · Filmproduktion</h2><span>" +
      archiv.length + " Film" + (archiv.length === 1 ? "" : "e") + " im Archiv · " +
      lizenzen + " Lizenz" + (lizenzen === 1 ? "" : "en") + " · " + RL.formatGeld(stunde) +
      "/h" + (werbewelle > 1 ? " (Werbewelle ×" + (Math.round(werbewelle * 100) / 100) + ")" : "") +
      " · <b data-film-summe>" + RL.formatGeld(verdient) + "</b> verdient</span></div>");
    if (window.RG) teile.push(rgStreifen(RG.studio((laufen.length ? 1 : 0) + (archiv.length ? 1 : 0)), "ROSA Pictures",
      "Set, Kamera, zwei Scheinwerfer und Leute, die „noch einmal mit Gefühl“ hören wollen."));
    teile.push("<div class='film-kopf'><b>ROSA PICTURES</b><span>„" + esc(RL.filmSpruch("fertig")) +
      "“</span></div>");

    /* ------ Firmenruf ------ */
    teile.push("<section class='karte film-ruf'>");
    teile.push("<div class='k-kopf'><div><div class='k-name'>Firmenruf · " + filmRufWort(ruf) + "</div>" +
      "<span class='k-rolle'>Gute Filme heben ihn, schlechte drücken ihn. Jeder volle Zehner über oder unter 50 " +
      "verschiebt die Qualität neuer Drehs um einen Punkt (" + (rufBonus >= 0 ? "+" : "") + rufBonus + ").</span></div>" +
      "<span class='k-badge'>" + ruf + " / 100</span></div>");
    teile.push("<div class='film-balken'><i style='transform:scaleX(" + (ruf / 100).toFixed(3) + ")'></i></div>");
    teile.push("</section>");

    /* ------ Laufender Dreh ------ */
    if (laufen.length) {
      var p = laufen[0];
      var anteil = Math.max(0, Math.min(1, (jetzt - p.start) / Math.max(1, p.ende - p.start)));
      teile.push("<article class='karte film-lauf'>");
      teile.push("<div class='k-kopf'><div><div class='k-name'>" + esc(p.titel) + "</div>" +
        "<span class='k-rolle'>" + esc(p.genre) + " · Qualität " + p.qualitaet + " / 100 · " +
        p.requisiten.length + " Requisite" + (p.requisiten.length === 1 ? "" : "n") +
        " am Set" + (p.castName ? " · " + esc(p.castName) + " vor der Kamera" : "") +
        (p.verbraucht && p.verbraucht.length ? " · " + p.verbraucht.length + " Verbrauchsgut" : "") +
        "</span></div><span class='k-badge'>DREH</span></div>");
      teile.push("<div class='film-balken'><i data-film-balken='0' style='transform:scaleX(" +
        anteil.toFixed(3) + ")'>" + "</i></div>");
      teile.push("<div class='film-zeile'><span>noch <b data-film-rest='0'>" +
        RL.formatDauer(Math.max(0, (p.ende - jetzt) / 1000)) + "</b></span>" +
        "<span>Der Laden läuft weiter, der Dreh auch.</span></div>");
      teile.push("</article>");
    }

    /* ------ Besetzung ------ */
    teile.push("<div class='abschnitt'><h2>Besetzung</h2><span>Talent, Level und Filmerfahrung " +
      "bestimmen die Qualität · wer dreht, verdient kein Bordellgeld</span></div>");
    teile.push("<article class='karte film-start'>");
    if (freiCast.length) {
      teile.push("<label class='film-cast'>Darsteller <select data-film-cast>" +
        "<option value=''>Automatisch – bestes Filmtalent</option>");
      for (i = 0; i < freiCast.length; i++) {
        var fc = freiCast[i];
        teile.push("<option value='" + fc.def.id + "'>" + esc(fc.def.name) + " · LV " + fc.level +
          " · +" + filmTalentWert(fc) + " Qualität · " + RL.formatGeld(fc.gage) + "/h Gage</option>");
      }
      teile.push("</select></label>");
      teile.push("<label class='film-cast'>Kamera &amp; Schnitt <select data-film-crew>" +
        "<option value=''>Niemand – Bernd hält die Kamera schief</option>");
      for (i = 0; i < freiCast.length; i++) {
        var fcr = freiCast[i];
        teile.push("<option value='" + fcr.def.id + "'>" + esc(fcr.def.name) + " · LV " + fcr.level +
          " · +" + Math.round(filmTalentWert(fcr) * 0.4) + " Qualität</option>");
      }
      teile.push("</select></label>");
      teile.push("<div class='film-daten'><span>Erfahrung <b>zählt je Film</b></span>" +
        "<span>Im Dreh <b>kein Bordellumsatz</b></span>" +
        "<span>Danach <b>automatisch zurück</b></span></div>");
    } else {
      teile.push("<div class='k-sperre'>Kein Darsteller frei. Erst Personal einstellen – " +
        "die Kamera allein spielt nicht.</div>");
    }
    teile.push("</article>");

    /* ------ Produktionsarten ------ */
    var genres = RL.filmGenres(s);
    teile.push("<div class='abschnitt'><h2>Produktionsarten</h2><span>" +
      "Studio: +" + studio.qualitaet + " Qualität · ×" +
      (Math.round(studio.einnahme * 100) / 100) + " Lizenz · " +
      "bessere Genres ab Ruf</span></div>");
    teile.push("<div class='karten film-genres'>");
    for (i = 0; i < genres.length; i++) {
      var g = genres[i].def;
      var frei = genres[i].frei;
      var qb = RL.filmQualitaetBereich(s, g.id);
      teile.push("<article class='karte film-genre" + (frei ? "" : " gesperrt") + "'>");
      teile.push("<div class='k-kopf'><div><div class='k-name'>" + esc(g.name) + "</div>" +
        "<span class='k-rolle'>" + esc(g.genre) + "</span></div>" +
        "<span class='k-badge" + (frei ? "" : " aus") + "'>" +
        (frei ? RL.formatGeld(genres[i].kosten) : "RUF " + g.rufAb) + "</span></div>");
      teile.push("<p class='k-text'>" + esc(g.text) + "</p>");
      teile.push("<div class='film-daten'>" +
        "<span>Kosten <b>" + RL.formatGeld(genres[i].kosten) + "</b></span>" +
        "<span>Dauer <b>" + RL.formatDauer(genres[i].dauer) + "</b></span>" +
        "<span>Qualität <b>" + qb.min + "–" + qb.max + "</b></span>" +
        "<span>Lizenz <b>×" + (g.faktor.toString().replace(".", ",")) + "</b></span></div>");
      if (!frei) {
        teile.push("<div class='k-sperre'>Erst ab Ruf " + g.rufAb + " – aktuell " + RL.firmenRuf(s) + ".</div>");
      } else if (anzahl < 1) {
        teile.push("<div class='k-sperre'>Mindestens eine Requisite aus dem eigenen Laden.</div>");
      } else if (laufen.length) {
        teile.push("<div class='k-sperre'>Es läuft schon ein Dreh – erst abdrehen lassen.</div>");
      } else {
        teile.push("<div class='k-kauf'><button class='knopf kauf' data-film-start='" + g.id +
          "' data-kosten='" + genres[i].kosten + "'>Dreh starten · " +
          RL.formatGeld(genres[i].kosten) + "</button></div>");
      }
      teile.push("</article>");
    }
    teile.push("</div>");

    teile.push("</div>");
    teile.push("<div class='ux-sec' data-ux-sec='studio'>");

    /* ------ Studioausbau ------ */
    teile.push("<div class='abschnitt'><h2>Studioausbau</h2><span>Kamera, Licht, Kulisse, Schnitt, Werbung · " +
      "jede Verbesserung verändert Qualität, Dauer oder Lizenz</span></div>");
    teile.push("<div class='karten film-studio'>");
    for (i = 0; i < RL.UPGRADES.length; i++) {
      var su = RL.UPGRADES[i];
      if (su.art !== "studio") continue;
      var suGekauft = !!s.upgrades[su.id];
      var suFehlt = RL.upgradeFehlt(s, su);
      var suGesperrt = suFehlt.length > 0;
      teile.push("<article class='karte" + (suGekauft ? " fertig" : (suGesperrt ? " gesperrt" : "")) + "'>");
      teile.push("<div class='k-kopf'><div><div class='k-name'>" + esc(su.name) + "</div>" +
        "<span class='k-rolle'>" + esc(filmStudioText(su)) + "</span></div>" +
        "<span class='k-badge" + (suGekauft ? "" : " aus") + "'>" +
        (suGekauft ? "✓" : suGesperrt ? "GESPERRT" : "neu") + "</span></div>");
      teile.push("<p class='k-text'>" + esc(su.text) + "</p>");
      if (!suGekauft && !suGesperrt) {
        teile.push("<div class='k-kauf'><button class='knopf kauf' data-upgrade='" + su.id +
          "' data-kosten='" + su.preis + "'>Kaufen · " + RL.formatGeld(su.preis) + "</button></div>");
      } else if (suGekauft) {
        teile.push("<div class='k-werte'><span>Im Studio</span><span><b>aktiv</b></span></div>");
      } else {
        teile.push("<div class='k-sperre'>Es fehlt noch: " + esc(suFehlt.join(" · ")) + ".</div>");
      }
      teile.push("</article>");
    }
    teile.push("</div>");

    teile.push("</div>");
    teile.push("<div class='ux-sec' data-ux-sec='requisiten'>");

    /* ------ Requisiten ------ */
    teile.push("<div class='abschnitt'><h2>Requisiten aus dem eigenen Laden</h2><span>" +
      anzahl + " / " + liste.length + " vorhanden · +" + wert + " Qualität · mindestens eine nötig</span></div>");
    teile.push("<div class='karten film-req-karten'>");
    for (i = 0; i < liste.length; i++) {
      var r = liste[i], art = r.artikel;
      teile.push("<article class='karte film-req" + (r.vorhanden ? " da" : "") + "'>");
      teile.push("<div class='k-kopf'><div><div class='k-name'>" + esc(r.def.rolle) + "</div>" +
        "<span class='k-rolle'>" + esc(art ? art.name : r.def.id) + "</span></div>" +
        "<span class='k-badge" + (r.vorhanden ? "" : " aus") + "'>" +
        (r.quelle === "lager" ? "IM LAGER" : r.vorhanden ? "IM REGAL" : "FEHLT") + "</span></div>");
      teile.push("<p class='k-text'>" + esc(r.def.satz) + "</p>");
      teile.push("<div class='film-daten'><span>Regal <b>" + r.bestand + "</b></span>" +
        (r.lagerId ? "<span>Lager <b>" + r.lagerBestand + "</b></span>" : "") +
        "<span>Qualität <b>+" + r.def.wert + "</b></span>" +
        (r.def.verbrauch ? "<span>Verbrauch <b>1 Dreh</b></span>" : "<span>Bleibt <b>im Bestand</b></span>") +
        (art ? "<span>Einkauf <b>" + RL.formatGeld(r.preis) + "</b></span>" : "") + "</div>");
      if (!r.vorhanden && art) {
        teile.push("<div class='k-kauf'><button class='knopf kauf' data-film-kauf='" + r.def.id +
          "' data-kosten='" + r.preis + "'>Im Laden kaufen · " + RL.formatGeld(r.preis) + "</button></div>");
      }
      teile.push("</article>");
    }
    teile.push("</div>");

    teile.push("</div>");
    teile.push("<div class='ux-sec' data-ux-sec='archiv'>");

    /* ------ Archiv ------ */
    teile.push("<div class='abschnitt'><h2>Filmarchiv</h2><span>" + archiv.length +
      " Film" + (archiv.length === 1 ? "" : "e") + " · " + RL.formatGeld(stunde) + "/h aus Lizenzen</span></div>");
    if (!archiv.length) {
      teile.push("<p class='film-leer'>Noch kein Film im Kasten. Erst Requisiten besorgen, dann drehen – " +
        "danach entscheidet die Kasse, ob es Kunst war.</p>");
    } else {
      teile.push("<div class='film-liste'>");
      for (i = 0; i < archiv.length; i++) {
        var f = archiv[i];
        var offen = !f.modus;
        teile.push("<article class='karte film-archiv'>");
        teile.push("<div class='k-kopf'><div><div class='k-name'>" + esc(f.titel) + "</div>" +
          "<span class='k-rolle'>" + esc(f.genre || "") +
          (f.castName ? " · mit " + esc(f.castName) : "") +
          (f.crewName ? " · Kamera " + esc(f.crewName) : "") +
          " · fertig " + filmZeitpunkt(f.fertig) + "</span></div>" +
          "<span class='k-badge" + (offen ? " aus" : "") + "'>" +
          (f.modus === "verkauft" ? "VERKAUFT" :
            f.modus === "lizenz" ? RL.formatGeld(RL.filmErtrag(f, s)) + "/h" : "OFFEN") + "</span></div>");
        teile.push("<div class='film-daten'>" +
          "<span>Qualität <b>" + f.qualitaet + " / 100</b></span>" +
          "<span>Rufwirkung <b>" + (f.ruf >= 0 ? "+" : "") + f.ruf + "</b></span>" +
          "<span>Kosten <b>" + RL.formatGeld(f.kosten) + "</b></span>" +
          "<span>Verdient <b data-film-verdient='" + i + "'>" + RL.formatGeld(f.gesamt) + "</b></span></div>");
        if (f.kritik) teile.push("<p class='film-kritik'>" + esc(f.kritik) + "</p>");
        teile.push("<div class='film-zeile'>");
        if (offen) {
          teile.push("<span class='film-status fertig'>noch nicht verwertet</span>");
          teile.push("<button class='knopf klein kauf' data-film-verkaufen='" + esc(f.id) + "'>Rechte verkaufen · " +
            RL.formatGeld(RL.filmVerkaufswert(f, s)) + "</button>");
          teile.push("<button class='knopf klein' data-film-lizenzieren='" + esc(f.id) + "'>Lizenzieren · " +
            RL.formatGeld(RL.filmLizenzWert(f, s)) + "/h</button>");
        } else if (f.modus === "verkauft") {
          teile.push("<span class='film-status laeuft'>Rechte verkauft am " + filmZeitpunkt(f.verkauft) +
            " · einmalig " + RL.formatGeld(f.erloes) + "</span>");
        } else {
          teile.push("<span class='film-status laeuft'>lizenziert seit " + filmZeitpunkt(f.lizenziert) +
            " · " + RL.formatGeld(f.stunde) + "/h</span>");
          teile.push("<button class='knopf klein' data-film-verkaufen='" + esc(f.id) + "'>Rechte verkaufen · " +
            RL.formatGeld(RL.filmVerkaufswert(f, s)) + "</button>");
        }
        teile.push("</div></article>");
      }
      teile.push("</div>");
    }

    teile.push("</div>");
    return teile.join("");
  }

  function filmTakt(jetzt) {
    if (!s || !s.film) return;
    var neu = RL.filmPruefen(s, jetzt);
    if (neu.length) {
      for (var i = 0; i < neu.length; i++) {
        toast("Film fertig: „" + neu[i].titel + "“ · Qualität " + neu[i].qualitaet + "/100 · Ruf " +
          (neu[i].ruf >= 0 ? "+" : "") + neu[i].ruf + ". " + RL.filmSpruch("fertig"), "gold");
      }
      speichern();
      zeichneKopf();
      if (tab === "rosa" || tab === "personal" || tab === "haus") neuZeichnen();
      return;
    }
    if (tab === "personal" || tab === "haus") {
      var drehKnoten = e.inhalt.querySelectorAll("[data-char-dreh-rest]");
      for (var d = 0; d < drehKnoten.length; d++) {
        var restId = drehKnoten[d].getAttribute("data-char-dreh-rest");
        drehKnoten[d].textContent = RL.formatDauer(Math.max(0, charakterDrehRest(restId, jetzt)) / 1000);
      }
    }
    if (tab !== "rosa") return;
    var p = s.film.produktionen[0];
    if (p) {
      var anteil = Math.max(0, Math.min(1, (jetzt - p.start) / Math.max(1, p.ende - p.start)));
      var balken = e.inhalt.querySelector("[data-film-balken='0']");
      if (balken) balken.style.transform = "scaleX(" + anteil.toFixed(3) + ")";
      var rest = e.inhalt.querySelector("[data-film-rest='0']");
      if (rest) rest.textContent = RL.formatDauer(Math.max(0, (p.ende - jetzt) / 1000));
    }
    var summe = e.inhalt.querySelector("[data-film-summe]");
    if (summe) summe.textContent = RL.formatGeld(RL.filmGesamtEinnahmen(s));
    for (var j = 0; j < s.film.archiv.length; j++) {
      var f = s.film.archiv[j];
      if (!f || !f.modus) continue;
      var knoten = e.inhalt.querySelector("[data-film-verdient='" + j + "']");
      if (knoten) knoten.textContent = RL.formatGeld(f.gesamt);
    }
  }

  function esc(text) {
    return String(text).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  var REGAL_KLASSE = {
    gleit: "p-flasche",
    spielzeug: "p-toy",
    dessous: "p-dessous",
    pflege: "p-tiegel"
  };
  var letzterRegalStand = "";
  var letzterLadenTag = null;

  function regaleAktualisieren() {
    if (!s || !RL.LAGER) return;
    var signatur = "";
    for (var i = 0; i < RL.LAGER.length; i++) {
      signatur += RL.LAGER[i].id + ":" + Math.round(zahl(s.lager && s.lager[RL.LAGER[i].id], 0)) + ";";
    }
    signatur += "max:" + RL.lagerMax(s) + ";";
    if (signatur === letzterRegalStand) return;
    letzterRegalStand = signatur;

    var regale = document.querySelectorAll("[data-regal]");
    for (var j = 0; j < regale.length; j++) {
      var regal = regale[j];
      var id = regal.getAttribute("data-regal");
      if (!REGAL_KLASSE[id]) continue;
      var menge = Math.max(0, Math.min(RL.lagerMax(s), Math.round(zahl(s.lager && s.lager[id], 0))));
      var anzahl = menge < 1 ? 0 : Math.min(4, Math.ceil(menge / 3));
      var waren = regal.querySelector(".regal-waren");
      var stuecke = [];
      for (var k = 0; k < anzahl; k++) stuecke.push("<i class='" + REGAL_KLASSE[id] + "'></i>");
      if (waren) waren.innerHTML = stuecke.join("");
      regal.classList.toggle("leer", menge < 1);
      regal.classList.toggle("knapp", menge > 0 && menge <= 4);
      var stand = regal.querySelector(".regal-stand");
      if (stand) stand.textContent = menge < 1 ? "leer" : menge + " / " + RL.lagerMax(s);
    }
  }

  function berndAktualisieren(jetzt) {
    if (!s) return;
    if (!letzterSpruch || jetzt - letzterSpruchZeit > 12000) {
      letzterSpruch = RL.berndSpruch(s, letzterSpruch);
      if (e.berndSpruch) e.berndSpruch.textContent = letzterSpruch;
      letzterSpruchZeit = jetzt;
      var zitate = document.querySelectorAll(".bernd-zitat, .bernd-mini-zitat");
      for (var i = 0; i < zitate.length; i++) zitate[i].textContent = "„" + letzterSpruch + "“";
    }
    if (e.berndLaune) e.berndLaune.textContent = Math.round(zahl(s.laune, 72)) + " %";
    if (e.berndLauneBalken) e.berndLauneBalken.style.width = Math.round(zahl(s.laune, 72)) + "%";
  }

  function wert(name, inhalt) {
    return "<div class='wert'><span>" + name + "</span><b>" + inhalt + "</b></div>";
  }

  function uhrzeit(t) {
    try {
      return new Date(t).toLocaleTimeString("de-DE", {
        hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin"
      });
    } catch (fehler) {
      return "—";
    }
  }

  function zahlKurz(x) {
    if (!isFinite(x)) return "∞";
    if (x < 1000) return (Math.round(x * 10) / 10).toString().replace(".", ",");
    return RL.formatGeld(x).replace(" €", "");
  }

  /* --------------------------------------------------------------- Aktionen */
  function weltBruecke() {
    return {
      stand: function () { return s; },
      speichern: speichern,
      toast: toast,
      formatGeld: RL.formatGeld,
      formatDauer: RL.formatDauer,
      gebaeudeIndex: function () { return RL.gebaeudeIndex(s); },
      gebaeudeName: function () { return RL.gebaeudeAktuell(s).name; },
      /* Mitarbeiterinnen, die laut Personalverwaltung auf der Straße arbeiten
         (nicht im Haus, nicht im Filmstudio). Platznummer = Reihenfolge der
         Frauen in CHARAKTERE, damit jede ihren festen Platz auf Straße 4 hat. */
      strassenMitarbeiterinnen: function () {
        var liste = RL.charakterListe(s), out = [], idx = {}, n = 0, i;
        for (i = 0; i < RL.CHARAKTERE.length; i++) {
          if (RL.CHARAKTERE[i].g === "w") idx[RL.CHARAKTERE[i].id] = n++;
        }
        for (i = 0; i < liste.length; i++) {
          var e = liste[i];
          if (e.def.g !== "w" || e.imHaus || e.imDreh) continue;
          out.push({
            id: e.def.id, name: e.def.name, rolle: e.def.rolle, text: e.def.text,
            artName: e.def.artName || "", level: e.level, rangName: e.rangName || "",
            platz: typeof idx[e.def.id] === "number" ? idx[e.def.id] : out.length,
            wartet: !!e.wartet, portrait: RL.portraitFuer(s, e.def.id)
          });
        }
        return out;
      },
      status: function () {
        var w = RL.werte(s);
        return {
          gebaeude: RL.gebaeudeAktuell(s).kurz,
          zimmer: Math.max(0, Math.round(zahl(s.zimmer, 0))),
          betten: Math.max(0, Math.round(zahl(w.kapazitaet, 0))),
          belegt: Math.max(0, Math.round(zahl(w.belegt, 0))),
          personal: Math.max(0, Math.round(zahl(w.mitarbeiter, 0))) + (RL.gebaeudeIndex(s) >= 0 ? FEST : 0),
          ruf: RL.firmenRuf(s)
        };
      },
      kopf: function () {
        zeichneKopf();
        zeichneAktionen(Date.now());
        if (tab === "haus" || tab === "personal" || tab === "sexshop") neuZeichnen();
      },
      bezahlen: function (betrag) {
        betrag = Math.max(0, Number(betrag) || 0);
        if (s.geld + 1e-9 < betrag) return { ok: false, grund: "geld", preis: betrag };
        RL.abrechnen(s, Date.now());
        if (s.geld + 1e-9 < betrag) return { ok: false, grund: "geld", preis: betrag };
        s.geld -= betrag;
        s.gesamtAusgaben = zahl(s.gesamtAusgaben, 0) + betrag;
        speichern();
        zeichneKopf();
        zeichneAktionen(Date.now());
        return { ok: true, preis: betrag };
      },
      einnahme: function (betrag) {
        betrag = Math.max(0, Number(betrag) || 0);
        RL.abrechnen(s, Date.now());
        s.geld += betrag;
        s.gesamtEinnahmen = zahl(s.gesamtEinnahmen, 0) + betrag;
        speichern();
        zeichneKopf();
        zeichneAktionen(Date.now());
        return { ok: true, betrag: betrag };
      },
      strassenArbeit: function (art) {
        if (!gestartet) return { ok: false, grund: "laeuft-nicht" };
        return tueKlick(art === "extra" ? "extra" : "hand", null);
      },
      /* Lage der bestehenden Straßenarbeit (Handjob/Zusatzgeschäft) für das
         Aktionsmenü im Bahnhofsklo: gleiche Abklingzeit, gleicher Betrag. */
      strassenAktionLage: function () {
        var jetzt = Date.now(), w = RL.werte(s);
        function rest(art) { return Math.max(0, Math.ceil((zahl(s.bereit && s.bereit[art], 0) - jetzt) / 1000)); }
        return {
          hand: { betrag: RL.aktionsBetrag(s, "hand"), rest: rest("hand"), cd: w.cooldownHand },
          extra: { betrag: RL.aktionsBetrag(s, "extra"), rest: rest("extra"), cd: w.cooldownExtra },
          kondome: Math.max(0, Math.floor(zahl(s.kondome, 0))), jetzt: jetzt
        };
      },
      /* Studioauftraege: Auftragsdaten, Ertrag und Personalstand für die
         Szenen Fotostudio und Filmstudio. */
      studioInfo: function () {
        var jetzt = Date.now(), liste = RL.charakterListe(s), frauen = [], i;
        for (i = 0; i < liste.length; i++) {
          var e = liste[i];
          if (e.def.g !== "w") continue;
          var auftrag = RL.charakterStudioAuftrag(s, e.def.id), film = null;
          if (e.imDreh && !auftrag && s.film && Array.isArray(s.film.produktionen)) {
            for (var k = 0; k < s.film.produktionen.length; k++) {
              var fp = s.film.produktionen[k];
              if (fp && (fp.cast === e.def.id || fp.crew === e.def.id)) { film = fp; break; }
            }
          }
          frauen.push({
            id: e.def.id, name: e.def.name, rolle: e.def.rolle, level: e.level,
            imHaus: !!e.imHaus, beschaeftigt: !!e.imDreh,
            art: auftrag ? auftrag.art : (film ? "film" : ""),
            beschaeftigung: auftrag ? auftrag.name : (film ? "Film-Dreh" : ""),
            rest: auftrag ? Math.max(0, Math.ceil((zahl(auftrag.ende, 0) - jetzt) / 1000))
              : (film ? Math.max(0, Math.ceil((zahl(film.ende, 0) - jetzt) / 1000)) : 0)
          });
        }
        var auftraege = [], aktiv = RL.studioAuftraegeListe(s);
        for (i = 0; i < aktiv.length; i++) {
          var a = aktiv[i];
          auftraege.push({ id: a.id, art: a.art, name: a.name, ort: a.ort, cast: a.cast,
            castName: a.castName, start: a.start, ende: a.ende, dauer: a.dauer, ertrag: a.ertrag });
        }
        var defs = {};
        for (var did in RL.STUDIO_AUFTRAEGE) {
          if (!Object.prototype.hasOwnProperty.call(RL.STUDIO_AUFTRAEGE, did)) continue;
          var d = RL.STUDIO_AUFTRAEGE[did];
          defs[did] = { id: d.id, name: d.name, ort: d.ort, text: d.text, dauer: d.dauer,
            stunden: d.stunden, ertrag: RL.studioAuftragErtrag(s, did) };
        }
        return { frauen: frauen, auftraege: auftraege, defs: defs, jetzt: jetzt };
      },
      studioStarten: function (castId, art) {
        if (!gestartet) return { ok: false, grund: "laeuft-nicht" };
        var r = RL.studioAuftragStarten(s, Date.now(), castId, art);
        if (r.ok) {
          toast(r.text, "gold");
          speichern();
          zeichneKopf();
          zeichneAktionen(Date.now());
          if (tab !== "welt") neuZeichnen();
        }
        return r;
      },
      /* Kandidatinnen fuer Café und Rotlichtviertel: Daten kommen aus dem
         bestehenden Personalbestand (CHARAKTERE), Anzeige mit Porträt,
         Eigenschaften und Anwerbungskosten. */
      anwerbeInfo: function (ort, fixId, ausser) {
        var o = ort === "party" ? "party" : "cafe";
        var defs = [];
        if (o === "party" && fixId) {
          var fixDef = RL.charakterDef(fixId);
          if (fixDef && fixDef.g === "w" && !RL.charakterHired(s, fixId)) defs = [fixDef];
        }
        if (!defs.length) defs = RL.charakterAnwerbeKandidaten(s, o, ausser || "");
        var kandidaten = [], i;
        for (i = 0; i < defs.length; i++) {
          var def = defs[i], eigDef = RL.eigenschaftDef(def);
          kandidaten.push({
            id: def.id, name: def.name, rolle: def.rolle, text: def.text,
            portrait: RL.portraitFuer(s, def.id),
            eigName: def.eigName || (eigDef ? eigDef.name : ""),
            eigText: RL.eigenschaftText(def),
            eigNachteil: eigDef && eigDef.nachteil ? eigDef.nachteil : "",
            zitat: def.zitat || "",
            artName: def.artName || "",
            preis: def.preis, gage: def.gage, stunde: def.stunde,
            strasse: Math.round(def.stunde * RL.STRASSE_ANTEIL * 100) / 100,
            film: RL.filmTalentWert(def, 1, 0, 0), level: 1,
            bezahlbar: s.geld + 1e-9 >= def.preis
          });
        }
        var pool = RL.charakterAnwerbePool(s);
        return { ort: o, kandidaten: kandidaten, verfuegbar: pool.length, geld: s.geld, jetzt: Date.now() };
      },
      anwerben: function (id, ort) {
        if (!gestartet) return { ok: false, grund: "laeuft-nicht" };
        var o = ort === "party" ? "party" : "cafe";
        var r = RL.charakterAnwerben(s, id, o, Date.now());
        if (r && r.ok) {
          var raum = r.imHaus ? RL.raumName(RL.raumVonCharakter(s, id)) : "";
          r.text = r.name + " ist jetzt im Team – " + (r.imHaus ? "eigenes Bett in " + (raum || "einem Zimmer") : "erstmal Straße") +
            " · " + RL.formatGeld(r.stunde) + "/h Ertrag · −" + RL.formatGeld(r.preis);
          toast(r.text, "gold");
          speichern();
          zeichneKopf();
          zeichneAktionen(Date.now());
          if (tab === "haus" || tab === "personal" || tab === "sexshop") neuZeichnen();
        }
        return r;
      },
      kondomeKaufen: function () {
        var r = RL.kondomeKaufen(s, 1, Date.now());
        if (!r.ok) return r;
        toast("Vier Kondome für Sicherheit und Spaß · −" + RL.formatGeld(r.preis), "gut");
        zeichneAktionen(Date.now());
        if (tab === "sexshop") neuZeichnen();
        zeichneKopf();
        speichern();
        return r;
      },
      auftragAnnehmen: function () {
        var info = RL.auftraegeInfo(s, Date.now());
        if (!info.angebote.length) return { ok: false, grund: "keiner" };
        var r = RL.auftragAnnehmen(s, info.angebote[0].id, Date.now());
        if (!r.ok) return r;
        toast("Auftrag angenommen: „" + r.auftrag.titel + "“ · " + r.auftrag.geber + " nickt. Das ist selten ein gutes Zeichen.", "gold");
        speichern();
        zeichneKopf();
        return r;
      },
      kaufGebaeude: function (id) {
        if (!gestartet) return { ok: false, grund: "laeuft-nicht" };
        var r = RL.gebaeudeKaufen(s, Date.now(), id || "");
        if (r.ok) {
          baueSzene();
          speichern();
          zeichneKopf();
          zeichneAktionen(Date.now());
          if (tab === "haus" || tab === "personal") neuZeichnen();
        }
        return r;
      },
      verwaltung: function (ziel) {
        if (ziel === "auftraege") ortPanelOeffnen("haus", "auftraege");
        else if (ziel === "immobilien") ortPanelOeffnen("haus", "ausbau");
        else if (ziel === "zimmer") ortPanelOeffnen("haus", "zimmer");
        else if (ziel === "sexshop") ortPanelOeffnen("sexshop", "sortiment");
        else if (ziel === "personal") ortPanelOeffnen("personal", "team");
        else ortPanelOeffnen("haus", "zimmer");
      },
      ortPanel: function (bereich, unter) { ortPanelOeffnen(bereich, unter || ""); },
      archiv: function (unter) { zeigeArchiv(true, unter || "zahlen"); },
      abendAktion: function () { return RL.abendAktion(s); },
      abendInfo: function () { return RL.abendInfo(s, Date.now()); },
      abendRunde: function () {
        if (!gestartet) return { ok: false, text: "Das Spiel läuft noch nicht." };
        var a = RL.abendAktion(s);
        if (!a) return { ok: false, text: "Für einen Gästeabend fehlen Zimmer und Personal." };
        var r = { ok: true };
        if (a.modus === "start" || a.modus === "weiter") r = RL.abendStarten(s, Date.now());
        else if (a.modus === "pause") r = { ok: false, grund: "pause", rest: a.rest, text: "Die nächsten Gäste kommen in " + a.rest + " s." };
        if (r && r.ok) { speichern(); zeichneKopf(); zeichneAktionen(Date.now()); }
        return r;
      },
      abendBedienen: function (gastIndex, charId) {
        if (!gestartet) return { ok: false, text: "Das Spiel läuft noch nicht." };
        var r = RL.abendBedienen(s, gastIndex, charId, Date.now());
        if (r && r.ok) { speichern(); zeichneKopf(); zeichneAktionen(Date.now()); }
        return r;
      },
      abendVerstreichen: function (gastIndex) {
        if (!gestartet) return { ok: false };
        var r = RL.abendVerstreichen(s, gastIndex, Date.now());
        if (r && r.ok) { speichern(); zeichneKopf(); zeichneAktionen(Date.now()); }
        return r;
      },
      anlageGebaut: function (id) { return RL.anlageGebaut(s, id); },
      anwerbePool: function () {
        var pool = RL.charakterAnwerbePool(s), out = [];
        for (var i = 0; i < pool.length; i++) {
          var def = pool[i];
          out.push({ id: def.id, name: def.name, rolle: def.rolle, portrait: RL.portraitFuer(s, def.id) });
        }
        return out;
      },
    };
  }

  function tueKlick(art, ev) {
    var r = RL.klick(s, art, Date.now());
    if (!r.ok) {
      if (r.grund === "keine-kondome") {
        toast("Ohne Kondom läuft hier gar nichts – außer der Fantasie. Vier Stück für 5 €.", "");
        e.aktionExtra.classList.add("verbraucht");
      } else if (r.grund === "warte") {
        toast("Erst mal durchatmen – in " + r.rest + " s.", "");
      }
      return r;
    }
    Klang.spiele("kasse", 160);
    var x = 200, y = 300;
    if (ev && typeof ev.clientX === "number" && (ev.clientX || ev.clientY)) {
      x = ev.clientX; y = ev.clientY;
    } else {
      var b = (art === "hand" ? e.aktionHand : e.aktionExtra).getBoundingClientRect();
      x = b.left + b.width / 2; y = b.top + b.height / 2;
    }
    flieger(x, y, "+" + RL.formatGeld(r.betrag));
    if (r.zusatz > 0) toast("Zusatzverkauf aus dem Produktregal: +" + RL.formatGeld(r.zusatz), "gut");
    e.geld.classList.remove("puls");
    void e.geld.offsetWidth;
    e.geld.classList.add("puls");
    setTimeout(function () { e.geld.classList.remove("puls"); }, 160);
    zeichneKopf();
    zeichneAktionen(Date.now());
    if (tab === "haus" || tab === "personal") neuZeichnen();
    speichern();
    return r;
  }

  function kaufeKondome() {
    var r = RL.kondomeKaufen(s, 1, Date.now());
    if (!r.ok) { kaufFehler(r); return; }
    toast("Vier Kondome für Sicherheit und Spaß · −" + RL.formatGeld(r.preis), "gut");
    zeichneAktionen(Date.now());
    if (tab === "sexshop") neuZeichnen();
    speichern();
  }

  var neuArm = 0;
  function neuReset() {
    try { localStorage.removeItem(SCHLUESSEL); } catch (fehler) { /* egal */ }
    s = RL.neuerStand(Date.now());
    letzterSpruch = "";
    letzterRegalStand = "";
    letzterLadenTag = null;
    personalMarktSort = "standard";
    teamFilter = "alle";
    teamSort = "standard";
    teamKategorie = "alle";
    marktKategorie = "alle";
    marktLimit = 9;
    raumPicker = "";
    raeumeAlle = false;
    letzterLeitfaden = "";
    baueSzene();
    regaleAktualisieren();
    berndAktualisieren(Date.now());
    zeigeBereich("welt");
    if (window.RLWelt) window.RLWelt.neuLaden();
    zeichneKopf();
    zeichneAktionen();
    speichern();
    if (!gestartet) startWerte();
  }

  function neuAnfangen() {
    if (Date.now() - neuArm > 4000) {
      neuArm = Date.now();
      e.neuAnfangen.textContent = "Wirklich? Nochmal draufdrücken";
      setTimeout(function () {
        if (Date.now() - neuArm >= 4000) e.neuAnfangen.textContent = "Neu anfangen";
      }, 4200);
      return;
    }
    neuArm = 0;
    e.neuAnfangen.textContent = "Neu anfangen";
    neuReset();
    toast("Neue Straße, neues Glück. Und neue Ausreden.", "gold");
  }

  /* ------------------------------------------------------------- Rückkehr */
  function pruefeBericht() {
    if (!s || !s.bericht) return;
    Klang.spiele("kasse", 300);
    var b = s.bericht;
    e.berichtZeit.textContent = "Du warst " + RL.formatDauer(b.sek) + " weg – die Betten waren nicht kalt.";
    e.berichtSumme.textContent = "+" + RL.formatGeld(b.geld);
    var hinweis = "Das Personal hat ohne dich weitergearbeitet – und ohne zu fragen, ob es Spaß gemacht hat.";
    if (b.gekappt) hinweis = "Mehr als " + RL.werte(s).offlineStunden + " Stunden werden nicht vergütet – danach ist erst mal Pause.";
    else if (b.bonus > 1) hinweis += " Dank Buchhaltung " + Math.round((b.bonus - 1) * 100) + " % mehr – diskret verbucht.";
    e.berichtHinweis.textContent = hinweis;
    e.schleier.hidden = false;
    s.bericht = null;
  }

  /* --------------------------------------------------------------- Kulisse */
  function baueSterne() {
    var stueck = [];
    for (var i = 0; i < 26; i++) {
      var x = (i * 37 + 11) % 97;
      var y = (i * 53 + 7) % 52;
      stueck.push("<i class='stern' style='left:" + x + "%;top:" + y + "%;animation-delay:" +
        ((i % 7) * 0.6).toFixed(1) + "s'></i>");
    }
    e.sterne.innerHTML = stueck.join("");
  }

  function baueSzene() {
    var gi = RL.gebaeudeIndex(s), geb = RL.gebaeudeAktuell(s);
    var d = SZENEN[Math.min(SZENEN.length, Math.max(1, gi + 1)) - 1];
    var zimmer = Math.max(0, Math.round(zahl(s.zimmer, 0)));
    var gebaut = zimmer + RL.anlagenAnzahl(s); /* Jeder gebaute Raum bekommt ein Fenster. */
    var maxR = RL.maxRaeume(s);
    e.szene.setAttribute("data-s", geb.stufe);
    /* Das kleine Haus ist von Anfang an sichtbar; mit jedem Raum und Gebäude wächst es. */
    e.haus.hidden = gebaut < 1;
    e.haus.setAttribute("aria-hidden", gebaut < 1 ? "true" : "false");
    if (gebaut < 1) {
      e.schild.textContent = "";
      e.fassade.innerHTML = "";
    } else {
      var etagen = Math.min(5, Math.max(1, Math.ceil(gebaut / 3)));
      e.haus.style.setProperty("--b", Math.min(58, 18 + maxR * 2) + "%");
      e.haus.style.setProperty("--h", Math.min(65, 24 + maxR * 2) + "%");
      e.schild.textContent = d.schild;
      var reihen = [];
      for (var et = 0; et < etagen; et++) {
        var zellen = [], proReihe = Math.min(3, gebaut - et * 3);
        for (var f = 0; f < proReihe; f++) {
          var nr = et * 3 + f;
          var klasse = "fenster";
          if (nr % 5 === 0) klasse += " aus";
          else if (nr % 4 === 1) klasse += " rot";
          zellen.push("<i class='" + klasse + "' style='animation-delay:" + (nr * 0.41).toFixed(2) + "s'></i>");
        }
        reihen.push("<div class='reihe'>" + zellen.join("") + "</div>");
      }
      e.fassade.innerHTML = reihen.join("");
    }

    var hoch = [];
    for (var i = 0; i < 9; i++) {
      var h = 22 + ((i * 17 + s.stufe * 11) % 34) + s.stufe * 3;
      var lichter = "";
      for (var k = 0; k < Math.max(1, Math.round(h / 22)); k++) lichter += "<i></i>";
      hoch.push("<div class='sk' style='height:" + h + "px'>" + lichter + "</div>");
    }
    e.skyline.innerHTML = hoch.join("");

    var leute = [];
    var anzahl = Math.min(6, Math.max(1, Math.round(d.leute / 2)));
    for (i = 0; i < anzahl; i++) {
      leute.push("<span class='mensch' style='animation-delay:" + (i * 0.7).toFixed(1) + "s'></span>");
    }
    e.volk.innerHTML = leute.join("");
  }

  /* --------------------------------------------------------------- Anzeigen */
  function flieger(x, y, text) {
    var span = document.createElement("span");
    span.className = "flug";
    span.textContent = text;
    span.style.left = Math.round(x) + "px";
    span.style.top = Math.round(y) + "px";
    e.flieger.appendChild(span);
    setTimeout(function () {
      if (span.parentNode) span.parentNode.removeChild(span);
    }, 1050);
  }

  function toast(text, art) {
    if (art && text) {
      var t = String(text);
      if (/^Erfolg|freigeschaltet|^Neues Gebäude bezogen|^Sexshop übernommen/.test(t)) Klang.spiele("level", 500);
      else if (/verkauft|^Wunsch erfüllt|^Lizenz vergeben|^Zusatzverkauf/.test(t)) Klang.spiele("kasse", 200);
      else if (/^Auftrag|^Neuer Auftrag|^Chefsache|^Drehstart|^Neue Straße/.test(t)) Klang.spiele("ereignis", 500);
      else if (t.indexOf("−") >= 0 || /gekauft|bezogen|eingerichtet|gebucht|an Bord|zieht in|ist jetzt|liegt jetzt unter der Theke|Sicherheitstechnik ausgebaut|ins Lager gelegt|nachgefüllt|steht –|eröffnet/.test(t)) Klang.spiele("kauf", 200);
      else Klang.spiele("ereignis", 450);
    }
    var div = document.createElement("div");
    div.className = "toast" + (art ? " " + art : "");
    div.textContent = text;
    e.toasts.appendChild(div);
    while (e.toasts.children.length > 3) e.toasts.removeChild(e.toasts.firstChild);
    setTimeout(function () {
      if (div.parentNode) div.parentNode.removeChild(div);
    }, 3800);
  }

  /* ------------------------------------------------------- Start und Pause */
  function startWerte() {
    if (!s || !e.startStufe) return;
    var w = RL.werte(s);
    var zimmer = Math.max(0, Math.round(zahl(s.zimmer, 0)));
    var geb = RL.gebaeudeAktuell(s);
    var idx = RL.gebaeudeIndex(s);
    e.startStufe.textContent = derStartGebaeudeText(geb, zimmer);
    if (e.startText) {
      if (idx < 0) e.startText.textContent = "Du beginnst ganz unten: kein eigenes Gebäude, keine Zimmer, kein Personal und nur 5 € in der Tasche. Verdiene dir zuerst mit Straßenarbeit und Kunden dein erstes Geld – die kleine private Unterkunft kostet 150 €. Ein einzelnes Zimmer ist noch lange kein Bordell.";
      else if (idx > 0) e.startText.textContent = "Dein Betrieb läuft weiter: " + geb.name + " mit " + zimmer + " Zimmern. Räume, Ausstattung und Personal findest du im Menü „Orte“.";
      else e.startText.textContent = "Deine kleine private Unterkunft steht. Jetzt kannst du im Bordell Zimmer und Betten einrichten – ein einzelnes Zimmer ist noch kein vollständiges Bordell.";
    }
    e.startGeld.textContent = RL.formatGeld(s.geld);
    e.startPersonal.textContent = RL.formatZahl(w.mitarbeiter + (idx >= 0 ? FEST : 0));
  }

  function derStartGebaeudeText(geb, zimmer) {
    if (RL.gebaeudeIndex(s) < 0) return "Straße · kein Gebäude · 0 Zimmer";
    return geb.name + " · " + zimmer + " Zimmer";
  }

  function startAnzeigen() {
    gestartet = false;
    pausiert = false;
    if (e.startSchleier) e.startSchleier.hidden = false;
    document.body.classList.remove("pausiert");
    startWerte();
  }

  function stilGemalt(wert) {
    var farbe = wert === "maedchen" ? "#fff1dc" : (wert === "buben" ? "#e9f8f4" : "#fff1dc");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", farbe);
    if (s) { baueSzene(); zeichneKopf(); }
    if (!gestartet) startWerte();
  }

  function spielStarten(konfig) {
    if (gestartet) return { ok: false, grund: "laeuft" };
    gestartet = true;
    pausiert = false;
    s.pausiert = false;
    s.letzte = Date.now();
    if (e.startSchleier) e.startSchleier.hidden = true;
    pruefeBericht();
    speichern();
    return { ok: true, gestartet: true, stil: apiStil(), stufe: s.stufe, gebaeude: RL.gebaeudeAktuell(s).id, geld: s.geld };
  }

  function spielPause() {
    return { ok: false, grund: "pause-entfernt" };
  }

  function spielWeiter() {
    return { ok: true, pausiert: false };
  }

  function spielStop() {
    if (gestartet) {
      RL.abrechnen(s, Date.now());
      s.letzte = Date.now();
      s.pausiert = false;
      speichern();
    }
    startAnzeigen();
    return { ok: true, startbildschirm: true, stufe: s.stufe, geld: s.geld };
  }

  function apiStilIntern(wert) { return wert === "normal" ? "klassisch" : wert; }
  function apiStil() {
    var wert = document.documentElement.dataset.stil || "klassisch";
    return wert === "klassisch" ? "normal" : wert;
  }

  function stilSetzen(wert) {
    if (["normal", "klassisch", "maedchen", "buben"].indexOf(wert) < 0) return { ok: false, grund: "stil" };
    var intern = apiStilIntern(wert);
    if (window.TGStil) TGStil.setze(intern);
    else { document.documentElement.dataset.stil = intern; stilGemalt(intern); }
    return { ok: true, stil: apiStil() };
  }

  function zustandsBild() {
    var w = RL.werte(s);
    return {
      laeuft: gestartet,
      pausiert: false,
      startbildschirm: !gestartet,
      geld: s.geld,
      proStunde: w.proStunde,
      stufe: s.stufe,
      stufeName: RL.gebaeudeAktuell(s).name,
      gebaeude: RL.gebaeudeAktuell(s).id,
      gebaeudeName: RL.gebaeudeAktuell(s).name,
      maxRaeume: RL.maxRaeume(s),
      freieBauplaetze: RL.freieBauplaetze(s),
      anlagen: s.anlagen || {},
      personal: w.mitarbeiter + (RL.gebaeudeIndex(s) >= 0 ? FEST : 0),
      upgrades: RL.anzahlUpgrades(s),
      erfolge: Object.keys(s.erfolge).length,
      kondome: s.kondome,
      lager: RL.lagerAnzahl(s),
      sortiment: RL.sortimentAnzahl(s),
      produkteAktiv: RL.sortimentAktiv(s),
      wunsch: s.wunsch ? s.wunsch.id : null,
      laune: s.laune,
      kundenzufriedenheit: s.kundenzufriedenheit,
      klicks: s.klicks,
      gespielt: s.gespielt,
      stil: apiStil(),
      stilWahl: !stilVonAussen
    };
  }

  function aktion(name, daten) {
    if (!name) return { ok: false, grund: "aktion" };
    if (name === "start") return spielStarten(daten || {});
    if (name === "pause") return spielPause();
    if (name === "weiter" || name === "resume" || name === "fortsetzen") return spielWeiter();
    if (name === "startseite" || name === "stop") return spielStop();
    if (name === "neu") { neuReset(); return { ok: true, neu: true, startbildschirm: !gestartet }; }
    if (name === "stil") {
      if (!daten || !daten.stil) return { ok: false, grund: "stil" };
      return stilSetzen(daten.stil);
    }
    if (!gestartet || pausiert) return { ok: false, grund: "laeuft-nicht" };

    daten = daten || {};
    if (name === "klick" || name === "hand" || name === "extra") {
      var art = name === "klick" ? (daten.art || "hand") : name;
      if (art !== "hand" && art !== "extra") return { ok: false, grund: "art" };
      var rk = tueKlick(art, null);
      if (!rk || !rk.ok) return rk || { ok: false, grund: "klick" };
      return { ok: true, betrag: rk.betrag, geld: s.geld, art: art };
    }
    if (name === "kondome") { kaufeKondome(); return { ok: true, kondome: s.kondome, geld: s.geld }; }
    if (name === "personal") {
      if (!daten.id) return { ok: false, grund: "personal" };
      var p = RL.personalDef(daten.id);
      if (!p) return { ok: false, grund: "personal" };
      var n = daten.anzahl === "max" ? RL.maxPersonal(s, p) : Math.max(1, parseInt(daten.anzahl, 10) || 1);
      var rp = RL.personalKaufen(s, daten.id, n, Date.now());
      if (!rp.ok) return rp;
      speichern(); zeichneKopf(); neuZeichnen();
      return { ok: true, personal: s.personal[daten.id] || 0, preis: rp.preis, geld: s.geld };
    }
    if (name === "upgrade") {
      if (!daten.id) return { ok: false, grund: "upgrade" };
      var ru = RL.upgradeKaufen(s, daten.id, Date.now());
      if (!ru.ok) return ru;
      speichern(); zeichneKopf(); neuZeichnen();
      return { ok: true, geld: s.geld, preis: ru.preis };
    }
    if (name === "stufe" || name === "gebaeude") {
      var rs = RL.gebaeudeKaufen(s, Date.now(), daten.id || "");
      if (!rs.ok) return rs;
      baueSzene(); speichern(); zeichneKopf(); neuZeichnen();
      return { ok: true, stufe: s.stufe, gebaeude: RL.gebaeudeAktuell(s).id, name: rs.name, preis: rs.preis, geld: s.geld };
    }
    if (name === "anlage") {
      if (!daten.id) return { ok: false, grund: "anlage" };
      var ran = RL.anlageKaufen(s, daten.id, Date.now());
      if (!ran.ok) return ran;
      baueSzene(); speichern(); zeichneKopf(); neuZeichnen();
      return { ok: true, anlage: daten.id, preis: ran.preis, geld: s.geld };
    }
    if (name === "standort") {
      var rz = RL.standortKaufen(s, Date.now());
      if (!rz.ok) return rz;
      speichern(); zeichneKopf(); neuZeichnen();
      return { ok: true, standorte: rz.standorte, preis: rz.preis, geld: s.geld };
    }
    return { ok: false, grund: "aktion" };
  }

  function baueSchnittstelle() {
    window.Rotlicht = Object.freeze({
      version: "2.0.0",
      bereit: true,
      whenReady: function () { return Promise.resolve(zustandsBild()); },
      einstellungen: function () {
        return {
          stile: ["normal", "maedchen", "buben"],
          stil: apiStil(),
          stilWahl: !stilVonAussen,
          stufe: s.stufe,
          gebaeude: RL.gebaeudeAktuell(s).id,
          gebaeudeName: RL.gebaeudeAktuell(s).name,
          stufen: RL.GEBAEUDE.length,
          personal: RL.PERSONAL.length
        };
      },
      zustand: zustandsBild,
      start: function (konfig) {
        konfig = konfig || {};
        for (var k in konfig) {
          if (k !== "stil" && k !== "online") return { ok: false, grund: "konfig" };
        }
        if (konfig.stil !== undefined) {
          var rs = stilSetzen(konfig.stil);
          if (!rs.ok) return rs;
          stilVonAussen = true;
          if (e.startStil) e.startStil.hidden = true;
          if (!gestartet && konfig.online === undefined) {
            startWerte();
            return { ok: true, gestartet: false, startbildschirm: true, stil: rs.stil, grund: "stil" };
          }
          if (!gestartet) {
            var rb = spielStarten();
            rb.stil = rs.stil;
            return rb;
          }
          return { ok: true, gestartet: true, stil: rs.stil };
        }
        return spielStarten();
      },
      aktion: aktion,
      stop: spielStop,
      pause: spielPause,
      resume: spielWeiter
    });
    window.dispatchEvent(new CustomEvent("rotlicht:bereit", { detail: { version: "2.0.0" } }));
  }

  /* ------------------------------------------------------------ Prüfhaken */
  window.RLSpiel = {
    stand: function () { return s; },
    werte: function () { return RL.werte(s); },
    takt: takt,
    klick: tueKlick,
    kaufePersonal: function (id, n) { var r = RL.personalKaufen(s, id, n || 1, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    kaufeUpgrade: function (id) { var r = RL.upgradeKaufen(s, id, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    kaufeProdukt: function (id, n) { var r = RL.sortimentKaufen(s, id, n || 1, Date.now()); speichern(); regaleAktualisieren(); zeichneKopf(); neuZeichnen(); return r; },
    kaufeStufe: function () { var r = RL.stufeKaufen(s, Date.now()); if (r.ok) baueSzene(); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    kaufeGebaeude: function (id) { var r = RL.gebaeudeKaufen(s, Date.now(), id || ""); if (r.ok) baueSzene(); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    kaufeAnlage: function (id) { var r = RL.anlageKaufen(s, id, Date.now()); if (r.ok) baueSzene(); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    kaufeStandort: function () { var r = RL.standortKaufen(s, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    filmStarten: function (castId, genreId, crewId) { var r = RL.filmStarten(s, Date.now(), castId || "", genreId || "", crewId || ""); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    studioStarten: function (castId, art) { var r = RL.studioAuftragStarten(s, Date.now(), castId, art); if (r.ok) { speichern(); zeichneKopf(); neuZeichnen(); } return r; },
    studioFertig: function (zeit) { var r = RL.studioPruefen(s, zeit || Date.now()); if (r.length) { speichern(); zeichneKopf(); neuZeichnen(); } return r; },
    einstellen: function (id) { var r = RL.charakterEinstellen(s, id, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    zuweisen: function (id, haus) { var r = RL.charakterZuweisen(s, id, haus, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    zuweisenRaum: function (id, raum) { var r = RL.charakterZuweisen(s, id, true, Date.now(), raum); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    raeume: function () { return RL.raumListe(s); },
    charakterLevel: function (id) { var r = RL.charakterLevelKaufen(s, id, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    charakterUpgrade: function (id, up) { var r = RL.charakterUpgradeKaufen(s, id, up, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    zimmer: function () { var r = RL.zimmerKaufen(s, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    markt: function () { return RL.charakterMarkt(s); },
    filmKaufen: function (id) { var r = RL.filmRequisiteKaufen(s, id, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    filmVerkaufen: function (id) { var r = RL.filmVerkaufen(s, id, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    filmLizenzieren: function (id) { var r = RL.filmLizenzieren(s, id, Date.now()); speichern(); zeichneKopf(); neuZeichnen(); return r; },
    filmPruefen: function (zeit) { var r = RL.filmPruefen(s, zeit || Date.now()); if (r.length) { speichern(); zeichneKopf(); neuZeichnen(); } return r; },
    setzeGeld: function (n) { s.geld = Math.max(0, Number(n) || 0); zeichneKopf(); neuZeichnen(); },
    zeigeTab: zeigeTab,
    speichern: speichern,
    standort: function () { return location.origin + location.pathname; }
  };

  start();
  baueSchnittstelle();
})();

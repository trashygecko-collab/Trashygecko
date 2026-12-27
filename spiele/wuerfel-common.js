/* Gemeinsame Bausteine für die drei Würfelspiele (Schlangen und Leitern, Pig,
   Gänsespiel): Würfelbild, Wurf-Animation, Farben und der Zugriff auf den
   Connector. Die Regeln selbst stehen in den jeweiligen Spielseiten. */
window.WG = (() => {
  "use strict";

  // Farben für bis zu vier Mitspieler – gedeckt, aber gut unterscheidbar.
  const FARBEN = ["#e8cd8e", "#7fb98a", "#d98878", "#8aa9d6"];
  const FARBNAMEN = ["Gold", "Grün", "Rot", "Blau"];

  function stilName() {
    return document.documentElement.dataset.stil || document.body.dataset.stil || "klassisch";
  }

  function farbeFuerStil() {
    return window.TGWuerfel ? TGWuerfel.stilFarbe(stilName()) : "Elfenbein";
  }

  function wertZahl(wert) {
    const n = Number(wert);
    return Number.isInteger(n) && n >= 0 && n <= 6 ? n : 0;
  }

  function wuerfelEl(wert) {
    const d = document.createElement("span");
    d.className = "wuerfel";
    d.dataset.wg = "1";
    d.dataset.wert = String(wert || 0);
    const c = document.createElement("canvas");
    c.className = "tg-w6";
    d.appendChild(c);
    if (window.TGWuerfel) TGWuerfel.aktualisieren(c, wertZahl(wert), farbeFuerStil(), 0);
    return d;
  }

  function setzeWuerfel(d, wert) {
    d.dataset.wert = String(wert || 0);
    const c = d.querySelector("canvas.tg-w6");
    if (c && window.TGWuerfel) TGWuerfel.aktualisieren(c, wertZahl(wert), farbeFuerStil(), 0);
  }

  function farbenAktualisieren() {
    if (!window.TGWuerfel) return;
    const farbe = farbeFuerStil();
    document.querySelectorAll('.wuerfel[data-wg="1"] canvas.tg-w6').forEach((c, i) => {
      TGWuerfel.aktualisieren(c, wertZahl(c.dataset.augen), farbe, i);
    });
  }
  if (window.TGStil && typeof TGStil.beiWechsel === "function") TGStil.beiWechsel(farbenAktualisieren);

  const warte = (ms) => new Promise((r) => setTimeout(r, ms));

  // Zeigt kurz wirbelnde Augenzahlen und dann das Ergebnis.
  async function wuerfeln(d, ziel, dauer) {
    const lauf = dauer || 620;
    const ende = Date.now() + lauf;
    d.classList.add("rollt");
    while (Date.now() < ende) {
      setzeWuerfel(d, 1 + Math.floor(Math.random() * 6));
      await warte(70);
    }
    setzeWuerfel(d, ziel);
    d.classList.remove("rollt");
    d.classList.add("fertig");
    setTimeout(() => d.classList.remove("fertig"), 320);
  }

  // Connector-Anbindung: dieselben Rufe wie in den anderen Spielen.
  function netz({ pfad, room, id, melde }) {
    let busy = false;
    const fehler = (text) => { if (melde) melde(text); return { ok: false, game: null, fehler: text }; };

    async function ruf(aktion, koerper) {
      const url = pfad + "?room=" + encodeURIComponent(room) +
        (aktion ? "&action=" + encodeURIComponent(aktion) : "&id=" + encodeURIComponent(id));
      const r = await fetch(url, aktion ? {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({ id }, koerper || {}))
      } : { cache: "no-store" });
      if (!r.ok) throw new Error((await r.text()).trim() || "Aktion fehlgeschlagen.");
      return (await r.json()).game || null;
    }

    async function hole() {
      if (busy) return { ok: false, game: null };
      busy = true;
      try {
        return { ok: true, game: await ruf(null) };
      } catch (e) {
        return fehler(e.message);
      } finally {
        busy = false;
      }
    }

    async function schicke(aktion, koerper) {
      // Läuft gerade eine Abfrage, wird der Klick nicht verworfen, sondern
      // nachgeholt, sobald der Platz frei ist.
      for (let i = 0; i < 60 && busy; i++) await warte(50);
      if (busy) return fehler("Der Server antwortet nicht – bitte noch einmal tippen.");
      busy = true;
      try {
        return { ok: true, game: await ruf(aktion, koerper) };
      } catch (e) {
        return fehler(e.message);
      } finally {
        busy = false;
      }
    }

    return { hole, schicke };
  }

  // Lebenszeichen für eine Online-Partie: hält den Platz im Raum und die
  // Partie am Leben. Ohne das beendet der Raum eine Runde nach 90 s Stille
  // („Verbindung weg") und wirft den Platz nach 150 s ganz weg. Ein Tab im
  // Hintergrund meldet sich als versteckt, damit ein eingefrorener Tab die
  // Partie nicht verliert. Gibt ein Versprechen zurück, das nach dem ersten
  // Lebenszeichen erfüllt ist – die Spielseite darf erst danach fragen.
  function leben({ room, id, name, takt = 2500, presenceTakt = 30000 }) {
    const da = async () => {
      try {
        await fetch("/api/presence", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ room, id, name: name || "", active: true })
        });
      } catch (e) { /* schwaches WLAN: der nächste Takt versucht es neu */ }
    };
    const seite = async () => {
      try {
        await fetch("/api/imspiel?room=" + encodeURIComponent(room) +
          "&id=" + encodeURIComponent(id) +
          (document.visibilityState === "hidden" ? "&seite=versteckt" : ""), { cache: "no-store" });
      } catch (e) { /* schwaches WLAN: der nächste Takt versucht es neu */ }
    };
    const bereit = (async () => { await da(); await seite(); })();
    setInterval(da, presenceTakt);
    // netz.js fragt /api/imspiel auf denselben Seiten schon im selben Takt
    // (2,5 s). Ein zweiter Lauf wäre derselbe Ruf doppelt, deshalb gibt es
    // hier nur einen Takt: entweder netz.js oder dieser.
    if (!window.TGNetzTaktLaeuft) setInterval(seite, takt);
    document.addEventListener("visibilitychange", seite);
    return bereit;
  }

  // Ein kleines Feld mit Figur in Spielerfarbe.
  function figur(farbe, name) {
    const f = document.createElement("span");
    f.className = "figur";
    f.style.setProperty("--farbe", FARBEN[farbe % FARBEN.length]);
    f.title = name || "";
    return f;
  }

  return { wuerfelEl, setzeWuerfel, wuerfeln, warte, netz, leben, figur, FARBEN, FARBNAMEN };
})();

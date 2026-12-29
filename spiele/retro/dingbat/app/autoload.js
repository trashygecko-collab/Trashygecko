// Connector-Hilfe für Dingbat (nicht Teil von Dingbat selbst).
// Aufruf: /spiele/retro/dingbat/app/index.html?rom=<kennung>&datei=spiel.gba
//         &room=TG-…&id=<spieler>&name=<anzeigename>
// Die Kennung kommt von /api/dingbat/roms; sie zeigt auch in ein ZIP.
(() => {
  const q = new URLSearchParams(location.search);
  const rom = q.get("rom");
  const datei = q.get("datei") || "";
  const raum = (q.get("room") || "").trim().toUpperCase();
  const spieler = (q.get("id") || "").trim();
  const imConnector = location.pathname.indexOf("/dingbat/") >= 0;

  if (rom) {
    // Der Anzeigename darf fehlen; wichtig ist nur die Endung, weil der Kern
    // daran GB, GBC oder GBA erkennt.
    let name = datei;
    if (!/\.(gb|gbc|gba|cgb|sgb)$/i.test(name)) {
      name = (q.get("name") || "").replace(/[^\w.\- ]/g, "");
      if (!/\.(gb|gbc|gba)$/i.test(name)) name = "spiel.gba";
    }
    // Die ROMs gibt der Connector nur an Spieler im Raum heraus: Raum,
    // Kennung und Token gehören deshalb an den Abruf. Das Token bleibt aus
    // der Adresse der Seite heraus und kommt aus demselben Speicher wie beim
    // Verbinden.
    let api = (imConnector ? "/api/dingbat/rom/" : "/api/rom/") + encodeURIComponent(rom);
    if (imConnector) {
      let token = "";
      try { token = localStorage.getItem("tg-token:" + raum + ":" + spieler) || ""; } catch {}
      api += "?" + new URLSearchParams({ room: raum, id: spieler, token }).toString();
    }

    fetch(api)
      .then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.arrayBuffer();
      })
      .then((buf) => {
        const file = new File([buf], name, { type: "application/octet-stream" });
        const start = Date.now();
        const timer = setInterval(() => {
          if (typeof window.dingbatTakeFile === "function" && typeof Module !== "undefined") {
            clearInterval(timer);
            window.dingbatTakeFile([file]);
            if (raum && spieler && q.get("modus") === "online") linkSpäterStarten();
          } else if (Date.now() - start > 60000) {
            clearInterval(timer);
            console.error("autoload: dingbatTakeFile nicht bereit");
          }
        }, 150);
      })
      .catch((e) => console.error("autoload: " + e.message));
  }

  // Link-Kabel im Connector-Raum: Sobald das ROM wirklich läuft, das
  // Verbindungsfenster öffnen und „Connect“ drücken. Beide Spieler im selben
  // Raum tun das; der Raum ist der Code, getippt wird nichts.
  function linkSpäterStarten() {
    const warten = setInterval(() => {
      if (typeof currentRomName === "undefined" || !currentRomName) return;
      clearInterval(warten);
      setTimeout(() => {
        try {
          if (typeof openNetConnect !== "function") return;
          Promise.resolve(openNetConnect(true)).then(() => {
            setTimeout(() => {
              const knopf = document.getElementById("net-join-go");
              if (knopf && !knopf.disabled) knopf.click();
            }, 350);
          });
        } catch (e) {
          console.warn("autoload: Link-Kabel nicht gestartet: " + e.message);
        }
      }, 900);
    }, 200);
    setTimeout(() => clearInterval(warten), 30000);
  }

  // Zurück zur Spieleliste; Raum und Spieler bleiben erhalten.
  const back = document.createElement("a");
  const ziel = new URL(imConnector ? "/spiele/retro/dingbat/" : "/", location.href);
  if (raum) ziel.searchParams.set("room", raum);
  if (spieler) ziel.searchParams.set("id", spieler);
  if (q.get("name")) ziel.searchParams.set("name", q.get("name"));
  back.href = ziel.pathname + ziel.search;
  const klein = innerWidth < 600 || innerHeight < 520;
  back.textContent = klein ? "←" : "← Spiele";
  back.setAttribute("aria-label", "Zurück zur Spieleliste");
  back.style.cssText = klein
    ? "position:fixed;left:4px;top:50%;transform:translateY(-50%);z-index:99999;" +
      "width:26px;height:34px;line-height:34px;text-align:center;border-radius:6px;" +
      "background:rgba(0,0,0,.45);color:#dfe6ee;font:15px system-ui,sans-serif;text-decoration:none;opacity:.5"
    : "position:fixed;left:8px;bottom:8px;z-index:99999;padding:6px 10px;border-radius:8px;" +
      "background:rgba(0,0,0,.55);color:#dfe6ee;font:13px system-ui,sans-serif;" +
      "text-decoration:none;opacity:.55";
  back.addEventListener("pointerenter", () => (back.style.opacity = "1"));
  back.addEventListener("pointerleave", () => (back.style.opacity = klein ? ".5" : ".55"));
  back.addEventListener("click", (event) => {
    if (q.get("modus") === "online" && parent !== window) {
      event.preventDefault();
      parent.postMessage({tg:"dingbat", art:"verlassen"},location.origin);
    }
    // Ein laufendes Link-Kabel sauber trennen, bevor die Seite verlassen wird.
    try { if (typeof netDismissModal === "function") netDismissModal(); } catch {}
  });
  addEventListener("DOMContentLoaded", () => document.body.append(back));
})();

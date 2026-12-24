// Eintrag „Retro-Spiele“ im Connector. Die Seite wird nicht umgebaut: Der
// Knopf hängt sich unten links an die Seite und öffnet im vorhandenen Rahmen
// (spielOeffnen) die Dingbat-Spieleliste. Raum und Kennung kommen vom
// Connector; damit teilen beide Spieler denselben Raum fürs Link-Kabel.
(() => {
  function bauen() {
    if (document.getElementById("tg-retro-knopf")) return;
    const knopf = document.createElement("button");
    knopf.id = "tg-retro-knopf";
    knopf.type = "button";
    knopf.textContent = "Retro-Spiele";
    knopf.title = "Game Boy und GBA im Connector-Raum spielen";
    knopf.style.cssText = [
      "margin:0 0 0 10px", "padding:5px 10px", "border:1px solid #2c3140",
      "border-radius:999px", "background:#1c1f28", "color:#7ad1a5",
      "font:600 12px system-ui,sans-serif", "cursor:pointer", "display:none",
    ].join(";");
    knopf.addEventListener("click", () => {
      try {
        const raum = String(typeof activeRoom !== "undefined" ? activeRoom : "").trim();
        const ich = String(typeof sessionID !== "undefined" ? sessionID : "").trim();
        if (!raum || !ich || typeof spielOeffnen !== "function") return;
        const p = new URLSearchParams({ room: raum, id: ich });
        if (typeof playerName === "function") p.set("name", playerName());
        spielOeffnen("Retro (GB/GBA)", "/spiele/retro/dingbat/index.html?" + p.toString(), {
          mehrspieler: true, gameId: "dingbat", pfad: "/spiele/retro/dingbat/index.html", modus: "", art: ""
        });
      } catch (e) {
        console.warn("Retro-Knopf: " + e.message);
      }
    });
    const kopf = document.querySelector("header.links-kopf");
    if (kopf && kopf.querySelector("h1")) kopf.querySelector("h1").insertAdjacentElement("afterend", knopf);
    else document.body.append(knopf);
  }

  // Nur zeigen, wenn ein Raum und eine Kennung da sind (sonst gäbe es kein
  // Link-Kabel und keinen Platz am Server).
  function pflegen() {
    bauen();
    const k = document.getElementById("tg-retro-knopf");
    if (!k) return;
    let da = false;
    try {
      da = !!(String(activeRoom || "").trim() && String(sessionID || "").trim());
    } catch (e) {}
    k.style.display = da ? "block" : "none";
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", pflegen);
  }
  setInterval(pflegen, 2000);
  setTimeout(pflegen, 800);
})();

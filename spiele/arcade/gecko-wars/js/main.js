/*
 * GECKO WARS - Bootstrap
 * Keine externen Abhaengigkeiten, keine Serverannahme.
 */
(function () {
  'use strict';
  var GW = window.GeckoWars;
  if (!GW || !GW.UI) return;

  function boot() {
    if (GW.UI.initialized) return;
    GW.UI.init();
    if (GW.API && GW.API._markReady) GW.API._markReady();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();

/* Google Analytics 4 para todo koa-hub.com (HUB, eSports y Wellness cargan este
   mismo archivo). Solo hay que pegar aquí el ID de medición (G-XXXXXXXXXX).
   Vacío = no carga nada. Fuera de koa-hub.com (local, workers.dev) tampoco.
   XHOCK no lo usa: ya mide con Google Tag Manager. */
(function () {
  var ID = "G-0LHFS700J9";

  if (!/^G-[A-Z0-9]+$/.test(ID) || !/^(www\.)?koa-hub\.com$/.test(location.hostname)) { return; }
  /* Respeta a quien rechazó la medición en el aviso de cookies de XHOCK (mismo dominio). */
  try { if (localStorage.getItem("koa_analytics_consent") === "denied") { return; } } catch (e) {}

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  window.gtag("config", ID, { allow_google_signals: false, allow_ad_personalization_signals: false });

  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
  document.head.appendChild(s);
})();

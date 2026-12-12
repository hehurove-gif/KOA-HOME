/* Google Analytics 4 y aviso de cookies de koa-hub.com. HUB, eSports y Wellness
   cargan este mismo archivo; XHOCK tiene el suyo y comparte la clave de elección.
   Analytics NO se carga hasta que la persona acepta.
   ID vacío = no hace nada. Fuera de koa-hub.com (local, workers.dev) tampoco. */
(function () {
  var ID = "G-0LHFS700J9";
  var KEY = "koa_analytics_consent";

  if (!/^G-[A-Z0-9]+$/.test(ID) || !/^(www\.)?koa-hub\.com$/.test(location.hostname)) { return; }

  var TEXTOS = {
    es: ["Usamos cookies de Google Analytics para medir visitas. Solo se activan si aceptas.", "Aceptar", "Rechazar", "Preferencias de cookies"],
    en: ["We use Google Analytics cookies to measure visits. They are only enabled if you accept.", "Accept", "Reject", "Cookie settings"],
    ja: ["アクセス解析のためにGoogle AnalyticsのCookieを使用します。同意した場合のみ有効になります。", "同意する", "拒否する", "Cookie設定"]
  };
  var cargado = false;

  function eleccion() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function cargar() {
    if (cargado) { return; }
    cargado = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", ID, { allow_google_signals: false, allow_ad_personalization_signals: false });

    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
    document.head.appendChild(s);
  }

  /* Wellness pide el consentimiento con su consent.js y solo entonces carga este archivo. */
  if (window.KOAConsent) {
    if (eleccion() !== "denied") { cargar(); }
    return;
  }

  function estilos() {
    if (document.getElementById("koa-consent-css")) { return; }
    var css = document.createElement("style");
    css.id = "koa-consent-css";
    css.textContent =
      ".koa-consent{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:560px;margin:0 auto;" +
      "background:#050503;color:#fff;border:1px solid #fff;border-radius:12px;padding:16px;font:14px/1.5 system-ui,sans-serif;" +
      "box-shadow:0 8px 32px rgba(0,0,0,.4)}" +
      ".koa-consent p{margin:0 0 12px;color:#fff}" +
      ".koa-consent__fila{display:flex;gap:8px;flex-wrap:wrap}" +
      ".koa-consent button{flex:1 1 140px;min-height:44px;border-radius:8px;border:2px solid #fff;background:transparent;color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer}" +
      ".koa-consent button:focus-visible{outline:3px solid #e20714;outline-offset:2px}";
    document.head.appendChild(css);
  }

  function textos() {
    var idioma = (document.documentElement.lang || "es").slice(0, 2);
    return TEXTOS[idioma] || TEXTOS.es;
  }

  function decidir(valor) {
    try { localStorage.setItem(KEY, valor); } catch (e) { /* sin almacenamiento: se pregunta de nuevo */ }
    var aviso = document.getElementById("koa-consent");
    if (aviso) { aviso.remove(); }
    if (valor === "granted") { cargar(); }
    else if (cargado) { location.reload(); } /* lo ya cargado solo se quita recargando */
  }

  function mostrar() {
    if (document.getElementById("koa-consent")) { return; }
    estilos();
    var t = textos();
    var aviso = document.createElement("div");
    aviso.id = "koa-consent";
    aviso.className = "koa-consent";
    aviso.setAttribute("role", "dialog");
    aviso.setAttribute("aria-label", t[3]);
    var p = document.createElement("p");
    p.textContent = t[0];
    var fila = document.createElement("div");
    fila.className = "koa-consent__fila";
    [["granted", t[1]], ["denied", t[2]]].forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-consent-valor", o[0]);
      b.textContent = o[1];
      b.addEventListener("click", function () { decidir(o[0]); });
      fila.appendChild(b);
    });
    aviso.appendChild(p);
    aviso.appendChild(fila);
    document.body.appendChild(aviso);
  }

  /* Botón "Preferencias de cookies" del pie, para cambiar la elección. */
  document.addEventListener("click", function (evento) {
    if (evento.target.closest && evento.target.closest("[data-cookie-settings]")) { mostrar(); }
  });

  var previa = eleccion();
  if (previa === "granted") { cargar(); }
  else if (previa !== "denied") { mostrar(); }
})();

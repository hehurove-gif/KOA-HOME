"use strict";

/**
 * Pruebas de la landing KOA HUB (Fases 1 a 12).
 *
 * Uso (con el sitio corriendo, por ejemplo `npx wrangler dev --port 8794`):
 *   BASE_URL=http://localhost:8794/ NODE_PATH=$(npm root -g) node tests/run.js
 *
 * Requiere Playwright instalado aparte (no es dependencia del proyecto para no
 * alargar el build de Workers Builds). Plan de pruebas: docs/PLAN_DE_PRUEBAS.md
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { chromium } = require("playwright");

const BASE = (process.env.BASE_URL || "http://localhost:8794/").replace(/\/?$/, "/");
const ORIGIN = new URL(BASE).origin;
const ROOT = path.join(__dirname, "..", "public");

const resultados = [];

function norm(texto) {
  return String(texto).replace(/\s+/g, " ").trim();
}

function cargarDiccionario() {
  const contexto = { window: {} };
  vm.createContext(contexto);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "js", "i18n.js"), "utf8"), contexto);
  return contexto.window.KOA_I18N;
}

async function prueba(id, nombre, fn) {
  /* SOLO=F3-1,F9-2 repite únicamente esas pruebas (para depurar). Sin SOLO corre todas. */
  if (process.env.SOLO && !process.env.SOLO.split(",").includes(id)) return;
  try {
    const detalle = await fn();
    resultados.push({ id, nombre, ok: true, detalle: detalle || "" });
  } catch (error) {
    resultados.push({ id, nombre, ok: false, detalle: error.message });
  }
}

function afirmar(condicion, mensaje) {
  if (!condicion) {
    throw new Error(mensaje);
  }
}

async function nuevaPagina(browser, opciones, inicial) {
  const contexto = await browser.newContext(
    Object.assign({ viewport: { width: 1440, height: 900 }, locale: "es-MX" }, opciones || {})
  );
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on("pageerror", (e) => errores.push(e.message));

  if (inicial) {
    await pagina.addInitScript((datos) => {
      try {
        /* Solo en la primera carga: así se comprueba la persistencia al recargar. */
        if (!sessionStorage.getItem("__koa_init")) {
          Object.keys(datos).forEach((k) => localStorage.setItem(k, datos[k]));
          sessionStorage.setItem("__koa_init", "1");
        }
      } catch (e) {
        /* sin almacenamiento */
      }
    }, inicial);
  }

  await pagina.goto(BASE, { waitUntil: "load" });
  await pagina.waitForTimeout(400);
  return { contexto, pagina, errores };
}

(async () => {
  const dic = cargarDiccionario();
  const browser = await chromium.launch();

  /* ============================ FASE 1 ============================ */

  await prueba("P1", "Carga sin errores de JS (oscuro, claro, móvil)", async () => {
    for (const [vp, esquema] of [
      [{ width: 1440, height: 900 }, "dark"],
      [{ width: 1440, height: 900 }, "light"],
      [{ width: 390, height: 844 }, "dark"]
    ]) {
      const { contexto, errores } = await nuevaPagina(browser, { viewport: vp, colorScheme: esquema });
      afirmar(errores.length === 0, "pageerror: " + errores.join(" | "));
      await contexto.close();
    }
  });

  await prueba("P2", "Sin scroll horizontal en 1440, 820 y 390 px (es, en, ja)", async () => {
    for (const ancho of [1440, 820, 390]) {
      for (const lang of ["es", "en", "ja"]) {
        const { contexto, pagina } = await nuevaPagina(
          browser,
          { viewport: { width: ancho, height: 900 } },
          { "koa-lang": lang }
        );
        const m = await pagina.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        afirmar(m[0] === m[1], `${ancho}px/${lang}: scrollWidth ${m[0]} ≠ ${m[1]}`);
        await contexto.close();
      }
    }
  });

  await prueba("P3", "JS genera 3 tarjetas en #fuerzas-lista", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const n = await pagina.locator("#fuerzas-lista .unit-card").count();
    afirmar(n === 3, "tarjetas: " + n);
    await contexto.close();
  });

  await prueba("P4", "Un solo h1 y todas las imágenes con alt", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const r = await pagina.evaluate(() => [
      document.querySelectorAll("h1").length,
      [...document.images].filter((i) => !i.hasAttribute("alt")).length,
      [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length
    ]);
    afirmar(r[0] === 1 && r[1] === 0 && r[2] === 0, JSON.stringify(r));
    await contexto.close();
  });

  await prueba("P5", "El tema persiste tras recargar y cambia el logo", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { colorScheme: "dark" }, { "koa-lang": "es" });
    await pagina.click("#theme-toggle");
    const t1 = await pagina.getAttribute("html", "data-theme");
    await pagina.reload();
    await pagina.waitForTimeout(300);
    const t2 = await pagina.getAttribute("html", "data-theme");
    const logo = await pagina.getAttribute(".site-header .brand__logo", "src");
    afirmar(t1 === "light" && t2 === "light", `${t1}/${t2}`);
    afirmar(/negro/.test(logo), "logo: " + logo);
    await contexto.close();
  });

  await prueba("P6", "Todas las anclas internas existen", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const faltan = await pagina.evaluate(() =>
      [...new Set([...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href")))]
        .filter((h) => h.length > 1 && !document.querySelector(h))
    );
    afirmar(faltan.length === 0, "faltan: " + faltan.join(","));
    await contexto.close();
  });

  await prueba("P7", "Enlaces externos con noopener; eSPORTS → /esports/ (mismo dominio); sin vercel", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const r = await pagina.evaluate(() => ({
      malos: [...document.querySelectorAll("a[target=_blank]")].filter((a) => !/noopener/.test(a.rel)).length,
      esports: [...document.querySelectorAll("a")].filter((a) => a.getAttribute("href") === "/esports/").length,
      vercel: document.documentElement.outerHTML.includes("vercel")
    }));
    afirmar(r.malos === 0 && r.esports >= 2 && !r.vercel, JSON.stringify(r));
    await contexto.close();
  });

  await prueba("P8", "prefers-reduced-motion: sin giro automático (parte de 0°)", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { reducedMotion: "reduce" });
    const r = await pagina.evaluate(() => [
      document.querySelectorAll(".reveal").length,
      getComputedStyle(document.querySelector(".orbit")).getPropertyValue("--orbit-spin").trim()
    ]);
    afirmar(Math.abs(parseFloat(r[1])) < 1, JSON.stringify(r));
    await contexto.close();
  });

  await prueba("P9", "Sin JS se ve el <noscript> con 3 fuerzas", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { javaScriptEnabled: false });
    const r = [await pagina.locator(".noscript").isVisible(), await pagina.locator(".noscript__unit").count()];
    afirmar(r[0] && r[1] === 3, JSON.stringify(r));
    await contexto.close();
  });

  await prueba("P12", "Rutas: /, css, js, logos = 200; inexistente = 404; PDFs no publicados", async () => {
    const pedir = async (ruta) => (await fetch(ORIGIN + ruta)).status;
    const ok = await Promise.all(
      ["/", "/css/styles.css", "/js/main.js", "/js/i18n.js",
        "/vendor/bootstrap/bootstrap-grid.min.css", "/assets/brand/koa-logo-blanco.png"].map(pedir)
    );
    afirmar(ok.every((c) => c === 200), "códigos: " + ok.join(","));
    afirmar((await pedir("/nope")) === 404, "404 esperado");
    afirmar((await pedir("/assets/docs/koa-dex.pdf")) === 404, "PDF público");
  });

  await prueba("P13", "Encabezados de seguridad y caché", async () => {
    const r = await fetch(ORIGIN + "/");
    const h = (n) => r.headers.get(n);
    afirmar(h("x-content-type-options") === "nosniff" && h("x-frame-options") === "SAMEORIGIN" &&
      h("referrer-policy") && h("permissions-policy"), "faltan encabezados");
    const logo = await fetch(ORIGIN + "/assets/brand/koa-logo-blanco.png");
    afirmar(/max-age=3600/.test(logo.headers.get("cache-control") || ""), "cache de assets");
  });

  /* ============================ FASE 2 ============================ */

  await prueba("F2-1", "Bootstrap cargado: .container, .row y columnas funcionan", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const r = await pagina.evaluate(() => {
      const hojas = [...document.styleSheets].map((s) => s.href || "").filter((h) => /bootstrap/.test(h));
      const fila = getComputedStyle(document.querySelector(".hero__grid")).display;
      const c7 = document.querySelector(".hero__content").getBoundingClientRect().width;
      const c5 = document.querySelector(".hero__visual").getBoundingClientRect().width;
      return { hojas: hojas.length, fila, ratio: +(c7 / c5).toFixed(2) };
    });
    afirmar(r.hojas === 2, "hojas bootstrap: " + r.hojas);
    afirmar(r.fila === "flex", "row no es flex: " + r.fila);
    afirmar(r.ratio > 1.2 && r.ratio < 1.6, "proporción 7/5 esperada, fue " + r.ratio);
    await contexto.close();
  });

  await prueba("F2-2", "Grid responsive: 3 columnas ≥992 px y 1 columna en móvil (fuerzas, pilares, valores 5/1)", async () => {
    const cols = async (vp, sel) => {
      const { contexto, pagina } = await nuevaPagina(browser, { viewport: vp });
      const n = await pagina.evaluate((s) => new Set([...document.querySelectorAll(s)].map((e) => Math.round(e.getBoundingClientRect().left))).size, sel);
      await contexto.close();
      return n;
    };
    const d = [await cols({ width: 1440, height: 900 }, "#fuerzas-lista > .col"), await cols({ width: 1440, height: 900 }, ".pillar:first-child > *"), await cols({ width: 1440, height: 900 }, ".values > .col")];
    const m = [await cols({ width: 390, height: 844 }, "#fuerzas-lista > .col"), await cols({ width: 390, height: 844 }, ".pillar:first-child > *"), await cols({ width: 390, height: 844 }, ".values > .col")];
    afirmar(d.join() === "3,3,5", "escritorio " + d.join());
    afirmar(m.join() === "1,1,1", "móvil " + m.join());
  });

  await prueba("F2-3", "Diccionario completo: mismas claves en es/en/ja y todas las del HTML existen", async () => {
    const claves = Object.keys(dic.es);
    for (const l of ["en", "ja"]) {
      const faltan = claves.filter((k) => !(k in dic[l]));
      const sobran = Object.keys(dic[l]).filter((k) => !(k in dic.es));
      afirmar(faltan.length === 0 && sobran.length === 0, `${l}: faltan ${faltan} sobran ${sobran}`);
      const vacias = claves.filter((k) => !norm(dic[l][k]));
      afirmar(vacias.length === 0, `${l} vacías: ${vacias}`);
    }
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const usadas = new Set();
    for (const m of html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) usadas.add(m[1]);
    for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) m[1].split(";").forEach((p) => usadas.add(p.split(":")[1].trim()));
    const js = fs.readFileSync(path.join(ROOT, "js", "main.js"), "utf8");
    for (const m of js.matchAll(/"((?:[a-z]+\.){1,2}[a-zA-Z0-9]+)"/g)) if (m[1] in dic.es) usadas.add(m[1]);
    const huerfanas = [...usadas].filter((k) => !(k in dic.es));
    afirmar(huerfanas.length === 0, "claves sin diccionario: " + huerfanas);
    return `${claves.length} claves × 3 idiomas; ${usadas.size} usadas`;
  });

  await prueba("F2-4", "El español del HTML (sin JS) coincide con el diccionario es", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { javaScriptEnabled: false });
    const difs = await pagina.evaluate(() =>
      [...document.querySelectorAll("[data-i18n]")].map((e) => [e.getAttribute("data-i18n"), e.textContent])
    );
    const malos = difs.filter(([k, v]) => norm(v) !== norm(dic.es[k])).map(([k]) => k);
    afirmar(malos.length === 0, "difieren: " + [...new Set(malos)].join(", "));
    await contexto.close();
    return difs.length + " elementos";
  });

  await prueba("F2-5", "Selector de idioma: cambia textos, html[lang], título, aria-pressed y persiste", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, {}, { "koa-lang": "es" });
    for (const lang of ["en", "ja", "es"]) {
      await pagina.click(`.lang-switch__btn[data-lang="${lang}"]`);
      await pagina.waitForTimeout(100);
      const r = await pagina.evaluate((l) => ({
        lang: document.documentElement.lang,
        titulo: document.title,
        pressed: document.querySelector(`.lang-switch__btn[data-lang="${l}"]`).getAttribute("aria-pressed"),
        otros: [...document.querySelectorAll(".lang-switch__btn")].filter((b) => b.getAttribute("aria-pressed") === "true").length,
        h2: document.querySelector("#ecosistema-titulo").textContent,
        cards: [...document.querySelectorAll(".unit-card__desc")].map((e) => e.textContent),
        aria: document.querySelector(".unit-card__cta").getAttribute("aria-label"),
        crudos: [...document.querySelectorAll("[data-i18n]")].filter((e) => /^[a-z0-9]+(\.[a-zA-Z0-9]+)+$/.test(e.textContent.trim())).length
      }), lang);
      afirmar(r.lang === lang && r.pressed === "true" && r.otros === 1, `${lang}: ${JSON.stringify(r)}`);
      afirmar(r.titulo === dic[lang]["meta.title"], `${lang}: título`);
      afirmar(r.h2 === dic[lang]["eco.title"], `${lang}: h2 ${r.h2}`);
      afirmar(r.cards[0] === dic[lang]["unit.esports.desc"], `${lang}: tarjeta generada por JS no traducida`);
      afirmar(r.aria === dic[lang]["unit.exploreAria"].replace("{name}", "KOA eSPORTS"), `${lang}: aria ${r.aria}`);
      afirmar(r.crudos === 0, `${lang}: claves visibles`);
    }
    await pagina.click('.lang-switch__btn[data-lang="ja"]');
    await pagina.reload();
    await pagina.waitForTimeout(300);
    const guardado = await pagina.evaluate(() => document.documentElement.lang);
    afirmar(guardado === "ja", "no persistió: " + guardado);
    await contexto.close();
  });

  await prueba("F2-6", "El HTML trae las frases de marca en inglés con lang=en y la de SPORTS sigue al idioma", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, {}, { "koa-lang": "ja" });
    const r = await pagina.evaluate(() => ({
      marca: [...document.querySelectorAll('em[lang="en"], p[lang="en"]')].map((e) => e.textContent.trim()),
      sports: document.querySelector('[data-i18n="claim.sports"]').lang
    }));
    afirmar(r.marca.includes("Play. Compete. Belong.") && r.marca.includes("Become More of You."), JSON.stringify(r));
    afirmar(r.sports === "ja", "lang de claim.sports: " + r.sports);
    await contexto.close();
  });

  await prueba("F2-7", "Favicon cambia con el tema (oscuro ↔ claro) y persiste al recargar", async () => {
    const href = (p) => p.evaluate(() => [...document.querySelectorAll('link[rel="icon"]')].map((l) => l.getAttribute("href")));
    const { contexto, pagina } = await nuevaPagina(browser, { colorScheme: "dark" }, { "koa-theme": "dark" });
    let h = await href(pagina);
    afirmar(h.length === 3 && h.every((x) => /favicon-dark-/.test(x)), "oscuro: " + h);
    await pagina.click("#theme-toggle");
    h = await href(pagina);
    afirmar(h.length === 3 && h.every((x) => /favicon-(32|192|512)\.png$/.test(x)), "claro: " + h);
    await pagina.reload();
    h = await href(pagina);
    afirmar(h.every((x) => /favicon-(32|192|512)\.png$/.test(x)), "persistencia: " + h);
    for (const f of ["32", "192", "512"]) {
      for (const v of ["", "dark-"]) {
        const c = (await fetch(`${ORIGIN}/assets/brand/favicon-${v}${f}.png`)).status;
        afirmar(c === 200, `favicon ${v}${f}: ${c}`);
      }
    }
    await contexto.close();
  });

  await prueba("F2-8", "Órbita: el scroll hace girar etiquetas y esfera (bajar suma, subir resta)", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: 1440, height: 1400 } });
    const spin = () => pagina.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".orbit")).getPropertyValue("--orbit-spin")));
    await pagina.waitForTimeout(600);
    // fijar la deriva: medir la diferencia respecto a un periodo sin scroll
    const a0 = await spin();
    await pagina.waitForTimeout(500);
    const a1 = await spin();
    const deriva = Math.abs(a1 - a0);
    await pagina.mouse.wheel(0, 300);
    await pagina.waitForTimeout(900);
    const b = await spin();
    const bajar = b - a1;
    await pagina.mouse.wheel(0, -300);
    await pagina.waitForTimeout(900);
    const c = await spin();
    const subir = c - b;
    afirmar(bajar > 80, `bajar 300 px giró solo ${bajar.toFixed(1)}° (deriva ${deriva.toFixed(1)}°)`);
    afirmar(subir < bajar - 80, `subir no revirtió: ${subir.toFixed(1)}°`);
    await contexto.close();
    return `bajar 300 px = +${bajar.toFixed(0)}°, subir 300 px = ${subir.toFixed(0)}°`;
  });

  await prueba("F2-9", "Móvil 390 px: idioma y tema visibles y tocables, sin desbordar", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: 390, height: 844 } });
    const r = await pagina.evaluate(() => {
      const caja = (s) => document.querySelector(s).getBoundingClientRect();
      const l = caja(".lang-switch"), t = caja("#theme-toggle");
      return { l: [l.left, l.right, l.height], t: [t.left, t.right, t.height], w: innerWidth };
    });
    afirmar(r.l[0] >= 0 && r.l[1] <= r.w && r.t[0] >= 0 && r.t[1] <= r.w, JSON.stringify(r));
    afirmar(r.l[1] <= r.t[0] + 1, "el selector de idioma se solapa con el botón de tema");
    await pagina.click('.lang-switch__btn[data-lang="en"]');
    afirmar((await pagina.evaluate(() => document.documentElement.lang)) === "en", "no cambió en móvil");
    await contexto.close();
  });

  await prueba("F2-10", "Japonés: usa fuente CJK de respaldo y no recorta títulos", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, {}, { "koa-lang": "ja" });
    const r = await pagina.evaluate(() => ({
      fuente: getComputedStyle(document.body).fontFamily,
      recortados: [...document.querySelectorAll("h1,h2,h3")].filter((e) => e.scrollWidth > e.clientWidth + 1).length
    }));
    afirmar(/Noto Sans JP/.test(r.fuente) && r.recortados === 0, JSON.stringify(r));
    await contexto.close();
  });

  /* ============================ FASE 3 ============================ */

  await prueba("F3-1", "Pie: 4 redes con logo (Instagram, WhatsApp, TikTok, Discord), enlaces seguros e imágenes cargadas (es, en, ja)", async () => {
    for (const lang of ["es", "en", "ja"]) {
      const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: 1440, height: 900 } }, { "koa-lang": lang });
      await pagina.locator(".koa-footer__social").scrollIntoViewIfNeeded();
      await pagina.waitForTimeout(500);
      const r = await pagina.evaluate(() => ({
        filas: [...document.querySelectorAll(".koa-footer__social-row")].map((a) => ({
          href: a.getAttribute("href"),
          rel: a.rel,
          texto: a.textContent.trim(),
          aria: a.getAttribute("aria-label"),
          ok: [...a.querySelectorAll("img")].every((i) => i.complete && i.naturalWidth > 0)
        })),
        titulo: document.querySelector(".koa-footer__heading").textContent.trim(),
        tarjetasViejas: document.querySelectorAll(".footer__sites, .footer__logo-card, .site-footer").length,
        crudos: [...document.querySelectorAll(".koa-footer *")].filter((e) => e.children.length === 0 && /^[a-z0-9]+(\.[a-zA-Z0-9]+)+$/.test(e.textContent.trim())).length
      }));
      afirmar(r.filas.map((f) => f.texto).join() === "Instagram,WhatsApp,TikTok,Discord", lang + ": " + r.filas.map((f) => f.texto));
      afirmar(r.filas.every((f) => f.ok && /noopener/.test(f.rel) && /^https:\/\//.test(f.href)), lang + ": imagen o enlace");
      afirmar(r.filas[3].href === "https://discord.gg/rsghdX4Vf", lang + ": Discord");
      afirmar(r.filas.every((f) => f.aria && !/^ch\./.test(f.aria)), lang + ": aria-label");
      afirmar(r.titulo === dic[lang]["footer.contact.h"], lang + ": título " + r.titulo);
      afirmar(r.tarjetasViejas === 0 && r.crudos === 0, lang + ": " + JSON.stringify({ v: r.tarjetasViejas, c: r.crudos }));
      await contexto.close();
    }
  });

  await prueba("F3-2", "Azulejo de red: 34 px, esquinas cortadas, icono de 22 px (igual que el sitio de eSPORTS)", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const r = await pagina.evaluate(() => {
      const t = document.querySelector(".koa-footer__social .koa-footer__tile"), i = t.querySelector("img");
      const rt = t.getBoundingClientRect(), ri = i.getBoundingClientRect();
      return { w: Math.round(rt.width), h: Math.round(rt.height), icono: Math.round(ri.width), clip: getComputedStyle(t).clipPath !== "none" };
    });
    afirmar(r.w === 34 && r.h === 34 && r.icono <= 22 && r.clip, JSON.stringify(r));
    await contexto.close();
  });

  await prueba("F3-3", "Pie en móvil 390 px: sin desbordar y la palabra HUB en una sola línea", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: 390, height: 844 } });
    const r = await pagina.evaluate(() => ({
      palabra: Math.round(document.querySelector(".site-header .brand__word").getBoundingClientRect().height),
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth
    }));
    afirmar(r.sw === r.cw && r.palabra < 40, JSON.stringify(r));
    await contexto.close();
  });

  await prueba("F3-5", "Caché: HTML/CSS/JS se revalidan y las versiones (?v=) de CSS y JS están al día", async () => {
    const css = await fetch(ORIGIN + "/css/styles.css");
    const js = await fetch(ORIGIN + "/js/main.js");
    afirmar(/must-revalidate/.test(css.headers.get("cache-control") || "") && /must-revalidate/.test(js.headers.get("cache-control") || ""), "css/js deben revalidarse");
    const html = await (await fetch(BASE)).text();
    const versiones = [...html.matchAll(/(?:styles\.css|main\.js|i18n\.js)\?v=([0-9a-z]+)/g)].map((m) => m[1]);
    afirmar(versiones.length === 3 && new Set(versiones).size === 1, "versiones: " + versiones);
  });

  await prueba("F3-4", "Cabecera móvil en japonés: la palabra HUB no se parte en letras", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: 390, height: 844 } }, { "koa-lang": "ja" });
    const h = await pagina.evaluate(() => Math.round(document.querySelector(".site-header .brand__word").getBoundingClientRect().height));
    afirmar(h < 40, "alto de HUB: " + h);
    await contexto.close();
  });

  await prueba("F4-1", "Escritorio: el hero no retiene el scroll y la órbita gira al bajar y al revés al subir", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: 1440, height: 900 } });
    const leer = () => pagina.evaluate(() => ({ hero: Math.round(document.querySelector(".hero").getBoundingClientRect().height), spin: parseFloat(document.querySelector(".orbit").style.getPropertyValue("--orbit-spin")) }));
    const a = await leer();
    afirmar(a.hero < 1100, "el hero no debe alargarse artificialmente: " + a.hero);
    await pagina.evaluate(() => window.scrollTo(0, 300));
    await pagina.waitForTimeout(900);
    const b = await leer();
    afirmar(b.spin - a.spin > 100, "debe girar al bajar: " + a.spin + " → " + b.spin);
    await pagina.evaluate(() => window.scrollTo(0, 0));
    await pagina.waitForTimeout(900);
    const c = await leer();
    afirmar(c.spin < b.spin - 100, "debe girar al revés al subir: " + b.spin + " → " + c.spin);
    await contexto.close();
  });

  await prueba("F4-4", "Los bloques entran con el scroll (reversible, sin JS por cada scroll) y quedan visibles", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: 1440, height: 900 } });
    const info = await pagina.evaluate(() => ({ nativo: CSS.supports("animation-timeline: view()"), y: Math.round(document.querySelector(".unit-card").getBoundingClientRect().top + window.scrollY) }));
    const op = () => pagina.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".unit-card")).opacity));
    await pagina.evaluate(() => window.scrollTo(0, 0));
    await pagina.waitForTimeout(300);
    const a = await op();
    await pagina.evaluate((y) => window.scrollTo(0, y - 450), info.y);
    await pagina.waitForTimeout(600);
    const b = await op();
    afirmar(a < 0.2 && b > 0.95, "opacidad: " + [a, b]);
    if (info.nativo) {
      await pagina.evaluate((y) => window.scrollTo(0, y - 885), info.y);
      await pagina.waitForTimeout(400);
      const c = await op();
      afirmar(c < 0.9, "debe revertirse al subir: " + c);
    }
    const sinJs = await pagina.evaluate(() => performance.getEntriesByType("measure").length);
    await pagina.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await pagina.waitForTimeout(600);
    const bajos = await pagina.evaluate(() => [...document.querySelectorAll(".reveal")].filter((e) => parseFloat(getComputedStyle(e).opacity) < 0.99 && e.getBoundingClientRect().top < window.innerHeight * 0.6 && e.getBoundingClientRect().bottom > 0).length);
    afirmar(bajos === 0, "bloques a medio abrir: " + bajos);
    await contexto.close();
  });

  await prueba("F4-2", "La cinta de palabras avanza al bajar y regresa al subir", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: 1440, height: 900 } });
    const x = () => pagina.evaluate(() => new DOMMatrixReadOnly(getComputedStyle(document.querySelector(".marquee__track")).transform).m41);
    const a = await x();
    await pagina.evaluate(() => window.scrollTo(0, 400));
    await pagina.waitForTimeout(1200);
    const b = await x();
    afirmar(b < a - 150, "debe moverse a la izquierda al bajar: " + a + " → " + b);
    await pagina.evaluate(() => window.scrollTo(0, 0));
    await pagina.waitForTimeout(1200);
    const c = await x();
    afirmar(c > b + 150, "debe regresar al subir: " + b + " → " + c);
    afirmar(await pagina.evaluate(() => getComputedStyle(document.querySelector(".marquee__track")).animationName === "none"), "sin animación CSS cuando hay JS");
    await contexto.close();
  });

  await prueba("F4-3", "Con movimiento reducido, órbita y cinta siguen girando con el scroll pero no solas", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const leer = () => pagina.evaluate(() => ({ spin: parseFloat(document.querySelector(".orbit").style.getPropertyValue("--orbit-spin")) || 0, x: new DOMMatrixReadOnly(getComputedStyle(document.querySelector(".marquee__track")).transform).m41 }));
    const a = await leer();
    await pagina.waitForTimeout(1500);
    const quieto = await leer();
    afirmar(Math.abs(quieto.spin - a.spin) < 1 && Math.abs(quieto.x - a.x) < 1, "no debe moverse solo");
    await pagina.evaluate(() => window.scrollTo(0, 400));
    await pagina.waitForTimeout(1200);
    const b = await leer();
    afirmar(b.spin - a.spin > 100, "la órbita debe girar con el scroll: " + a.spin + " → " + b.spin);
    afirmar(b.x < a.x - 150, "la cinta debe avanzar con el scroll: " + a.x + " → " + b.x);
    await contexto.close();
  });

  /* ===================== FASE 5 (dominio: raíz + /esports) ===================== */
  /* Requiere los dos Workers juntos:
     npx wrangler dev -c wrangler.jsonc -c ../koa-esports/wrangler.toml --port 8794 */

  const sinSeguir = (ruta) => fetch(ORIGIN + ruta, { redirect: "manual" });

  await prueba("F5-1", "La landing responde en la raíz (/) y /home/… redirige 301 a la raíz", async () => {
    const raiz = await fetch(ORIGIN + "/");
    const html = await raiz.text();
    afirmar(raiz.status === 200 && /KOA HUB/.test(html) && /rel="canonical" href="https:\/\/koa-hub\.com\/"/.test(html), "raíz: " + raiz.status);
    for (const [de, a] of [["/home", "/"], ["/home/", "/"], ["/home/css/styles.css", "/css/styles.css"], ["/home/#contacto", "/"]]) {
      const r = await sinSeguir(de);
      const destino = new URL(r.headers.get("location") || "", ORIGIN).pathname;
      afirmar(r.status === 301 && destino === a, `${de}: ${r.status} → ${destino}`);
    }
  });

  await prueba("F5-2", "/esports (y variantes de mayúsculas) sin barra redirige 301 a /esports/ conservando ?consulta", async () => {
    for (const ruta of ["/esports", "/eSports", "/ESPORTS", "/eSPORTS", "/Esports"]) {
      const r = await sinSeguir(ruta + "?x=1");
      const u = new URL(r.headers.get("location") || "", ORIGIN);
      afirmar(r.status === 301 && u.pathname === "/esports/" && u.search === "?x=1", `${ruta}: ${r.status} → ${u.pathname}${u.search}`);
    }
  });

  await prueba("F5-3", "/esports/ sirve el sitio de eSports (no la landing) con sus css, js, datos y assets", async () => {
    const r = await fetch(ORIGIN + "/esports/");
    const html = await r.text();
    afirmar(r.status === 200 && /id="view-home"/.test(html) && !/KOA HUB/.test(html.slice(0, 2000)), "html: " + r.status);
    const rutas = ["/esports/css/style.css", "/esports/js/router.js", "/esports/data/players.json",
      "/esports/assets/images/logo/koa-logo.png", "/eSports/js/main.js"];
    const c = await Promise.all(rutas.map(async (x) => (await fetch(ORIGIN + x)).status));
    afirmar(c.every((s) => s === 200), rutas.map((x, i) => x + "=" + c[i]).join(", "));
    const json = await (await fetch(ORIGIN + "/esports/data/players.json")).json();
    afirmar(Array.isArray(json) && json.length > 0, "players.json no es una lista");
  });

  await prueba("F5-4", "/esports/api/torneos llega al backend de eSports (JSON, nunca la landing)", async () => {
    const r = await fetch(ORIGIN + "/esports/api/torneos");
    const tipo = r.headers.get("content-type") || "";
    /* 200 con red; 503 sin credenciales; 502 con credenciales pero sin salida a Start.gg (entornos sin red). */
    afirmar([200, 502, 503].includes(r.status) && /json/.test(tipo), `${r.status} ${tipo}`);
  });

  await prueba("F5-5", "Desde la landing, el enlace de eSPORTS abre /esports/ y el sitio carga sin errores", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const [nueva] = await Promise.all([
      contexto.waitForEvent("page"),
      pagina.click('#rama-esports a[href="/esports/"], a.branch__link[href="/esports/"]')
    ]);
    const errores = [];
    nueva.on("pageerror", (e) => errores.push(e.message));
    await nueva.waitForLoadState("load");
    await nueva.waitForTimeout(800);
    const r = await nueva.evaluate(() => ({
      ruta: location.pathname,
      vista: !!document.querySelector("#view-home.is-active, #view-home:not([hidden])"),
      css: getComputedStyle(document.body).fontFamily,
      rotas: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute("src")).map((i) => i.getAttribute("src"))
    }));
    afirmar(r.ruta === "/esports/" && r.vista && errores.length === 0 && r.rotas.length === 0, JSON.stringify({ ...r, errores }));
    await contexto.close();
  });

  await prueba("F5-6", "El Worker no reclama /tickets ni otras rutas: no devuelve la landing ni eSports", async () => {
    for (const ruta of ["/tickets/", "/tickets", "/api/torneos"]) {
      const r = await fetch(ORIGIN + ruta);
      const html = await r.text();
      afirmar(!/KOA HUB/.test(html) && !/id="view-home"/.test(html), `${ruta}: ${r.status} sirvió una página de KOA`);
    }
  });

  /* ===================== FASE 6 (eSports con dirección koa-hub.com/esports/) ===================== */

  await prueba("F6-1", "/esports/ declara canonical, og:url, og:image y twitter:image en https://koa-hub.com/esports/", async () => {
    const html = await (await fetch(ORIGIN + "/esports/")).text();
    const meta = (attr, nombre) => (html.match(new RegExp(`<meta ${attr}="${nombre}" content="([^"]+)"`)) || [])[1];
    const canon = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
    const r = { canon, og: meta("property", "og:url"), img: meta("property", "og:image"), tw: meta("name", "twitter:image") };
    afirmar(r.canon === "https://koa-hub.com/esports/" && r.og === r.canon && r.img.startsWith(r.canon) && r.tw === r.img &&
      !/esports\.koa-hub\.com/.test(html), JSON.stringify(r));
    const ruta = new URL(r.img).pathname;
    afirmar((await fetch(ORIGIN + ruta)).status === 200, "og:image no existe en " + ruta);
  });

  await prueba("F6-2", "robots.txt de la raíz apunta a los dos sitemaps y ambos son XML con su dirección canónica", async () => {
    const robots = await (await fetch(ORIGIN + "/robots.txt")).text();
    afirmar(/^Sitemap: https:\/\/koa-hub\.com\/sitemap\.xml$/m.test(robots) &&
      /^Sitemap: https:\/\/koa-hub\.com\/esports\/sitemap\.xml$/m.test(robots), robots);
    for (const [ruta, loc] of [["/sitemap.xml", "https://koa-hub.com/"], ["/esports/sitemap.xml", "https://koa-hub.com/esports/"]]) {
      const r = await fetch(ORIGIN + ruta);
      const xml = await r.text();
      afirmar(r.status === 200 && /^<\?xml/.test(xml) && xml.includes(`<loc>${loc}</loc>`), `${ruta}: ${r.status}`);
    }
  });

  await prueba("F6-3", "Ningún archivo publicado de la landing menciona esports.koa-hub.com ni /home/", async () => {
    const malos = [];
    const recorrer = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) return e.name === "vendor" || e.name === "assets" ? null : recorrer(f);
      const t = fs.readFileSync(f, "utf8");
      if (/esports\.koa-hub\.com|koa-hub\.com\/home/.test(t)) malos.push(path.relative(ROOT, f));
    });
    recorrer(ROOT);
    afirmar(malos.length === 0, malos.join(", "));
  });

  /* ===================== FASE 7 (XHOCK retirado de la landing) ===================== */

  await prueba("F7-1", "La landing no enlaza /tickets ni menciona KOA SPORTS (HTML, JS, diccionario es/en/ja)", async () => {
    const malos = [];
    for (const f of ["index.html", "js/main.js", "js/i18n.js"]) {
      const t = fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/<!--[\s\S]*?-->/g, "");
      if (/\/tickets|KOA[ -]SPORTS|>SPORTS</i.test(t)) malos.push(f);
    }
    afirmar(malos.length === 0, malos.join(", "));
    afirmar((await fetch(ORIGIN + "/assets/brand/sitio-xhock.png")).status === 404, "sitio-xhock.png sigue publicado");
  });

  await prueba("F7-2", "En la página (es, en, ja) no hay enlaces a /tickets ni listas vacías en el pie", async () => {
    for (const idioma of ["es", "en", "ja"]) {
      const { contexto, pagina } = await nuevaPagina(browser);
      await pagina.evaluate((l) => { try { localStorage.setItem("koa-lang", l); } catch (e) {} }, idioma);
      await pagina.reload({ waitUntil: "load" });
      const r = await pagina.evaluate(() => ({
        tickets: [...document.querySelectorAll("a[href]")].filter((a) => /tickets/i.test(a.getAttribute("href"))).length,
        texto: /KOA SPORTS/i.test(document.body.innerText),
        vacias: [...document.querySelectorAll(".koa-footer ul")].filter((u) => !u.children.length).length
      }));
      afirmar(r.tickets === 0 && !r.texto && r.vacias === 0, idioma + ": " + JSON.stringify(r));
      await contexto.close();
    }
  });

  /* ===================== FASE 8 (recorrido de la esfera con el scroll) ===================== */

  const esperarOrbe = (pagina) => pagina.waitForTimeout(1400);
  const irA = async (pagina, js, arg) => { await pagina.evaluate(js, arg); await esperarOrbe(pagina); };
  const estadoOrbe = (pagina) => pagina.evaluate(() => {
    const o = document.querySelector(".orbit");
    const r = o.getBoundingClientRect();
    const core = o.querySelector(".orbit__core").getBoundingClientRect();
    const caja = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width }; };
    return {
      enEscenario: !!o.closest(".orb-stage"),
      x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width,
      core: { x: core.left + core.width / 2, y: core.top + core.height / 2, w: core.width },
      rama: o.getAttribute("data-orb-rama"),
      ancho: document.documentElement.clientWidth, alto: innerHeight,
      hero: caja(document.querySelector(".orb-slot--hero")),
      contacto: caja(document.querySelector(".orb-slot--contact")),
      ramas: [...document.querySelectorAll(".orb-slot--branch")].map(caja)
    };
  });
  const cerca = (a, b, tol) => Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol && Math.abs(a.w - b.w) <= tol;

  await prueba("F8-1", "Escritorio: la esfera pasa a la capa fija y arranca exactamente en su lugar del hero", async () => {
    const { contexto, pagina, errores } = await nuevaPagina(browser);
    const e = await estadoOrbe(pagina);
    afirmar(e.enEscenario && e.hero && cerca(e, e.hero, 3), JSON.stringify({ orbe: [e.x, e.y, e.w], hueco: e.hero }));
    const capas = await pagina.evaluate(() => [getComputedStyle(document.querySelector(".orb-stage")).position,
      getComputedStyle(document.querySelector(".orb-stage")).pointerEvents]);
    afirmar(capas[0] === "fixed" && capas[1] === "none" && errores.length === 0, capas.join(",") + " " + errores.join(";"));
    await contexto.close();
  });

  await prueba("F8-2", "Asoma por la derecha en Ecosistema y por la izquierda en Fuerzas, detrás de las tarjetas", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    await irA(pagina, () => { const r = document.querySelector("#ecosistema .pillars").getBoundingClientRect(); scrollTo(0, r.top + scrollY + r.height / 2 - innerHeight / 2); });
    let e = await estadoOrbe(pagina);
    afirmar(e.x > e.ancho * 0.85 && e.w > 450, "ecosistema: " + JSON.stringify([e.x, e.w]));
    const tapa = await pagina.evaluate(() => { const c = document.querySelector(".pillar--wellness").getBoundingClientRect();
      const el = document.elementFromPoint(c.right - 20, c.top + c.height / 2); return !!(el && el.closest(".pillar")); });
    afirmar(tapa, "la tarjeta WELLNESS no queda encima de la esfera");
    await irA(pagina, () => { const r = document.getElementById("fuerzas-lista").getBoundingClientRect(); scrollTo(0, r.top + scrollY + r.height / 2 - innerHeight / 2); });
    e = await estadoOrbe(pagina);
    afirmar(e.x < e.ancho * 0.15 && e.w > 450, "fuerzas: " + JSON.stringify([e.x, e.w]));
    await contexto.close();
  });

  await prueba("F8-3", "En cada fuerza se posa en su columna, con su rama arriba, resaltada y las otras atenuadas", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const ids = ["detalle-esports", "detalle-sports", "detalle-wellness"];
    for (let i = 0; i < 3; i++) {
      await irA(pagina, (id) => { const r = document.getElementById(id).getBoundingClientRect(); scrollTo(0, r.top + scrollY - 150); }, ids[i]);
      await pagina.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect(); scrollTo(0, r.top + scrollY - 150); }, ids[i]);
      await esperarOrbe(pagina);
      const e = await estadoOrbe(pagina);
      afirmar(e.rama === String(i + 1) && e.ramas[i] && cerca(e, e.ramas[i], 4), ids[i] + ": " + JSON.stringify({ rama: e.rama, orbe: [e.x, e.y, e.w], hueco: e.ramas[i] }));
      const t = await pagina.evaluate((n) => {
        const o = document.querySelector(".orbit");
        const core = o.querySelector(".orbit__core").getBoundingClientRect();
        const tags = [1, 2, 3].map((k) => o.querySelector(".orbit__orbit--" + k + " .orbit__tag"));
        const activo = tags[n].getBoundingClientRect();
        const op = (el) => +getComputedStyle(el.parentElement).opacity;
        return {
          arriba: activo.top + activo.height / 2 < core.top,
          centrado: Math.abs(activo.left + activo.width / 2 - (core.left + core.width / 2)) < core.width * 0.2,
          borde: getComputedStyle(tags[n]).borderTopColor,
          punto: getComputedStyle(tags[n], "::before").backgroundColor,
          opActivo: op(tags[n]),
          opOtras: tags.filter((_, k) => k !== n).map(op),
          letra: parseFloat(getComputedStyle(tags[n]).fontSize) * tags[n].getBoundingClientRect().height / tags[n].offsetHeight
        };
      }, i);
      afirmar(t.arriba && t.centrado && t.borde === t.punto && t.opActivo > 0.95 && t.opOtras.every((v) => v < 0.6) && t.letra >= 9,
        ids[i] + ": " + JSON.stringify(t));
    }
    await contexto.close();
  });

  await prueba("F8-4", "Termina junto a «KOA es tu casa» y al volver arriba regresa al hero sin rama activa", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    await irA(pagina, () => scrollTo(0, document.getElementById("contacto").getBoundingClientRect().top + scrollY - 100));
    let e = await estadoOrbe(pagina);
    afirmar(e.contacto && cerca(e, e.contacto, 4) && !e.rama, "contacto: " + JSON.stringify({ orbe: [e.x, e.y, e.w], hueco: e.contacto, rama: e.rama }));
    await irA(pagina, () => scrollTo(0, 0));
    e = await estadoOrbe(pagina);
    afirmar(cerca(e, e.hero, 3) && !e.rama, "regreso: " + JSON.stringify({ orbe: [e.x, e.y, e.w], hueco: e.hero }));
    await contexto.close();
  });

  await prueba("F8-5", "Recorriendo toda la página nunca tapa enlaces, botones ni títulos (siempre debajo del contenido)", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const alto = await pagina.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const malos = [];
    for (let y = 0; y <= alto; y += 450) {
      await pagina.evaluate((v) => scrollTo(0, v), y);
      await pagina.waitForTimeout(250);
      const m = await pagina.evaluate(() => {
        const fuera = [];
        document.querySelectorAll("main a, main button, main h2, main h3").forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width < 2 || r.bottom < 80 || r.top > innerHeight - 2) return;
          const x = r.left + r.width / 2, yy = Math.max(r.top, 80) + Math.min(r.height, innerHeight - Math.max(r.top, 80)) / 2;
          const arriba = document.elementFromPoint(x, yy);
          if (arriba && arriba.closest(".orb-stage")) fuera.push(el.tagName + ":" + (el.textContent || "").trim().slice(0, 24));
        });
        return fuera;
      });
      m.forEach((t) => malos.push(y + " " + t));
    }
    afirmar(malos.length === 0, malos.slice(0, 6).join(" | "));
    await contexto.close();
  });

  await prueba("F8-6", "Al viajar entre paradas, el núcleo no se detiene sobre títulos (sale de la pantalla)", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const alto = await pagina.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const malos = [];
    for (let y = 0; y <= alto; y += 160) {
      await pagina.evaluate((v) => scrollTo(0, v), y);
      await pagina.waitForTimeout(700);
      const m = await pagina.evaluate(() => {
        const c = document.querySelector(".orbit__core").getBoundingClientRect();
        const rad = c.width / 2, cx = c.left + rad, cy = c.top + rad;
        /* Cuenta solo si el título está en pantalla, el núcleo lo toca y, al
           ocultar el título, lo que queda detrás en ese punto es la esfera
           (si una tarjeta la tapa, no se ve y no cuenta). */
        return [...document.querySelectorAll(".section__title, .philosophy__title, .contact__title, .branch__name, .cta__title")]
          .filter((t) => {
            const r = t.getBoundingClientRect();
            if (!r.width || r.bottom < 80 || r.top > innerHeight) return false;
            const px = Math.min(Math.max(cx, r.left), r.right), py = Math.min(Math.max(cy, r.top, 80), r.bottom, innerHeight - 1);
            if ((px - cx) ** 2 + (py - cy) ** 2 > rad * rad * 0.5) return false;
            t.style.visibility = "hidden";
            const atras = document.elementFromPoint(px, py);
            t.style.visibility = "";
            return !!(atras && atras.closest(".orb-stage"));
          })
          .map((t) => t.textContent.trim().slice(0, 20));
      });
      m.forEach((t) => malos.push(y + " " + t));
    }
    afirmar(malos.length === 0, malos.slice(0, 6).join(" | "));
    await contexto.close();
  });

  await prueba("F8-7", "Móvil (390 px) y movimiento reducido: la esfera se queda quieta en el hero, sin capa ni huecos", async () => {
    for (const [nombre, op] of [["móvil", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
      ["reducido", { reducedMotion: "reduce" }]]) {
      const { contexto, pagina } = await nuevaPagina(browser, op);
      await pagina.evaluate(() => scrollTo(0, document.getElementById("detalle-sports").getBoundingClientRect().top + scrollY));
      await pagina.waitForTimeout(500);
      const r = await pagina.evaluate(() => ({
        capa: !!document.querySelector(".orb-stage"), huecos: document.querySelectorAll(".orb-slot").length,
        enHero: !!document.querySelector(".hero__visual > .orbit"), rama: document.querySelector(".orbit").getAttribute("data-orb-rama")
      }));
      afirmar(!r.capa && r.huecos === 0 && r.enHero && !r.rama, nombre + ": " + JSON.stringify(r));
      await contexto.close();
    }
  });

  await prueba("F8-8", "Al pasar de escritorio a ventana angosta la esfera vuelve al hero (y regresa al ampliar)", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    await pagina.setViewportSize({ width: 800, height: 900 });
    await pagina.waitForTimeout(300);
    const angosta = await pagina.evaluate(() => [!!document.querySelector(".orb-stage"), !!document.querySelector(".hero__visual > .orbit")]);
    await pagina.setViewportSize({ width: 1440, height: 900 });
    await pagina.waitForTimeout(1400);
    const e = await estadoOrbe(pagina);
    afirmar(!angosta[0] && angosta[1] && e.enEscenario && cerca(e, e.hero, 3), JSON.stringify({ angosta, orbe: [e.x, e.y, e.w], hueco: e.hero }));
    await contexto.close();
  });

  /* ---------------- Fase 9: conectores del pie ---------------- */

  const enIdioma = async (pagina, idioma) => {
    await pagina.evaluate((l) => { try { localStorage.setItem("koa-lang", l); } catch (e) {} }, idioma);
    await pagina.reload({ waitUntil: "load" });
    await pagina.waitForTimeout(250);
  };

  await prueba("F9-1", "El pie enlaza los sitios KOA: HUB (aquí), eSPORTS → /esports/, XHOCK → /Xhock/, WELLNESS → /wellness/", async () => {
    const { contexto, pagina, errores } = await nuevaPagina(browser);
    await pagina.locator(".koa-footer").scrollIntoViewIfNeeded();
    const r = await pagina.evaluate(() => [...document.querySelectorAll(".koa-footer__site")].map((a) => ({
      sitio: a.dataset.site, href: a.getAttribute("href"), actual: a.getAttribute("aria-current"),
      nombre: a.querySelector(".koa-footer__site-name").textContent.trim(),
      pista: a.querySelector(".koa-footer__site-hint").textContent.trim(), flecha: a.querySelector(".koa-footer__site-arrow").getAttribute("aria-hidden")
    })));
    afirmar(r.length === 4, "se esperaban 4 conectores: " + r.length);
    const por = Object.fromEntries(r.map((x) => [x.sitio, x]));
    afirmar(por.esports.href === "https://koa-hub.com/esports/" && por.wellness.href === "https://koa-hub.com/wellness/" && por.sports.href === "https://koa-hub.com/Xhock/", JSON.stringify(r));
    afirmar(por.hub.actual === "page" && r.filter((x) => x.actual).length === 1, "HUB debe marcarse como página actual");
    afirmar(r.every((x) => x.pista.length > 8 && x.flecha === "true" && /^KOA /.test(x.nombre)), "nombre/pista/flecha: " + JSON.stringify(r));
    afirmar(errores.length === 0, "errores de JS: " + errores.join("; "));
    await contexto.close();
  });

  await prueba("F9-2", "Los conectores de eSPORTS y XHOCK del pie abren en la misma pestaña (sin target) y apuntan al dominio KOA", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const r = await pagina.evaluate(() => ["esports", "sports"].map((k) => { const a = document.querySelector(".koa-footer__site--" + k); return { href: a.href, target: a.getAttribute("target") }; }));
    afirmar(r[0].href === "https://koa-hub.com/esports/" && r[1].href === "https://koa-hub.com/Xhock/" && r.every((x) => !x.target), JSON.stringify(r));
    await contexto.close();
  });

  await prueba("F9-4", "Las descripciones del pie están traducidas (es, en, ja) y sin desbordes a 1440 y 390 px", async () => {
    const vistos = new Set();
    for (const idioma of ["es", "en", "ja"]) {
      for (const ancho of [1440, 390]) {
        const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: ancho, height: 900 } });
        await enIdioma(pagina, idioma);
        const r = await pagina.evaluate(() => ({
          pistas: [...document.querySelectorAll(".koa-footer__site-hint")].map((e) => e.textContent.trim()),
          desborde: document.documentElement.scrollWidth > document.documentElement.clientWidth
        }));
        afirmar(!r.desborde, `${idioma}/${ancho}: desborde horizontal`);
        afirmar(r.pistas.every((t) => t && !/^site\./.test(t)), `${idioma}: clave sin traducir ${JSON.stringify(r.pistas)}`);
        if (ancho === 1440) vistos.add(r.pistas.join("|"));
        await contexto.close();
      }
    }
    afirmar(vistos.size === 3, "los tres idiomas deben diferir");
  });

  await prueba("F9-5", "Con teclado el foco es visible en los conectores del pie y respeta «reducir movimiento»", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    await pagina.focus(".koa-footer__site--wellness");
    const normal = await pagina.evaluate(() => { const c = getComputedStyle(document.querySelector(".koa-footer__site--wellness")); return { transform: c.transform, fondo: c.backgroundColor }; });
    afirmar(normal.transform !== "none", "sin cambio visible al enfocar: " + JSON.stringify(normal));
    await contexto.close();
    const rm = await nuevaPagina(browser, { reducedMotion: "reduce" });
    await rm.pagina.focus(".koa-footer__site--wellness");
    const quieto = await rm.pagina.evaluate(() => getComputedStyle(document.querySelector(".koa-footer__site--wellness")).transform);
    afirmar(quieto === "none", "con movimiento reducido no debe desplazarse: " + quieto);
    await rm.contexto.close();
  });

  await prueba("F9-6", "WELLNESS tiene enlace a /wellness/ en su tarjeta y en su rama (rel seguro, traducido)", async () => {
    for (const idioma of ["es", "en", "ja"]) {
      const { contexto, pagina } = await nuevaPagina(browser);
      await enIdioma(pagina, idioma);
      const r = await pagina.evaluate(() => [".unit-card__external[href='/wellness/']", ".branch__link[href='/wellness/']"].map((sel) => {
        const a = document.querySelector(sel);
        return a && { rel: a.rel, target: a.target, aria: a.getAttribute("aria-label"), texto: a.innerText.trim() };
      }));
      afirmar(r.every((x) => x && /noopener/.test(x.rel) && x.target === "_blank" && x.aria && x.texto), idioma + ": " + JSON.stringify(r));
      afirmar(r.every((x) => !/^link\./.test(x.texto) && !/^link\./.test(x.aria)), idioma + ": clave sin traducir");
      await contexto.close();
    }
  });

  /* ---------------- Fase 10: menú «Sitios» del nav ---------------- */

  const estadoMenu = (pagina) => pagina.evaluate(() => {
    const m = document.getElementById("nav-sitios");
    const b = document.getElementById("nav-sitios-btn");
    const r = m.getBoundingClientRect();
    return { abierto: b.getAttribute("aria-expanded"), oculto: m.hidden, visible: r.width > 0 && r.height > 0, izq: Math.round(r.left), der: Math.round(r.right), arriba: Math.round(r.top), abajo: Math.round(r.bottom), ancho: innerWidth };
  });

  await prueba("F10-1", "El nav tiene el botón «Sitios» cerrado al inicio, con los tres enlaces correctos dentro", async () => {
    const { contexto, pagina, errores } = await nuevaPagina(browser);
    const r = await pagina.evaluate(() => ({
      btn: document.getElementById("nav-sitios-btn").getAttribute("aria-controls"),
      popup: document.getElementById("nav-sitios-btn").getAttribute("aria-haspopup"),
      enlaces: [...document.querySelectorAll("#nav-sitios a")].map((a) => [a.querySelector(".site-nav__sub-name").textContent.trim(), a.getAttribute("href")]),
      pistas: [...document.querySelectorAll("#nav-sitios .site-nav__sub-hint")].map((e) => e.textContent.trim().length > 8)
    }));
    const e = await estadoMenu(pagina);
    afirmar(r.btn === "nav-sitios" && r.popup === "true", JSON.stringify(r));
    afirmar(JSON.stringify(r.enlaces.map((x) => x.slice(0, 2))) === JSON.stringify([["KOA eSPORTS", "/esports/"], ["KOA XHOCK", "/Xhock/"], ["KOA WELLNESS", "/wellness/"]]) && r.pistas.every(Boolean), JSON.stringify(r.enlaces));
    afirmar(e.abierto === "false" && e.oculto && !e.visible, "debe iniciar cerrado: " + JSON.stringify(e));
    afirmar(errores.length === 0, errores.join("; "));
    await contexto.close();
  });

  await prueba("F10-2", "Se abre con clic y se cierra con clic fuera, con Escape (devuelve el foco) y al salir con Tab", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    await pagina.click("#nav-sitios-btn");
    let e = await estadoMenu(pagina);
    afirmar(e.abierto === "true" && !e.oculto && e.visible, "abrir: " + JSON.stringify(e));
    await pagina.click("#nav-sitios-btn");
    e = await estadoMenu(pagina);
    afirmar(e.abierto === "false" && e.oculto, "cerrar con el botón: " + JSON.stringify(e));
    await pagina.click("#nav-sitios-btn");
    await pagina.mouse.click(300, 600);
    e = await estadoMenu(pagina);
    afirmar(e.oculto, "clic fuera: " + JSON.stringify(e));
    await pagina.click("#nav-sitios-btn");
    await pagina.keyboard.press("Tab");
    const dentro = await pagina.evaluate(() => document.activeElement.closest("#nav-sitios") !== null);
    await pagina.keyboard.press("Escape");
    const tras = await pagina.evaluate(() => ({ foco: document.activeElement.id, oculto: document.getElementById("nav-sitios").hidden }));
    afirmar(dentro && tras.foco === "nav-sitios-btn" && tras.oculto, "Escape: " + JSON.stringify({ dentro, tras }));
    await pagina.click("#nav-sitios-btn");
    for (let i = 0; i < 5; i++) await pagina.keyboard.press("Tab");
    afirmar((await estadoMenu(pagina)).oculto, "al tabular fuera debe cerrarse");
    await contexto.close();
  });

  await prueba("F10-3", "Elegir eSPORTS abre /esports/ en la misma pestaña; elegir XHOCK navega a /Xhock/", async () => {
    let { contexto, pagina } = await nuevaPagina(browser);
    await pagina.click("#nav-sitios-btn");
    await Promise.all([pagina.waitForURL(/\/esports\/$/), pagina.click("#nav-sitios a[href='/esports/']")]);
    afirmar(/esports/i.test(await pagina.title()), "título: " + (await pagina.title()));
    await contexto.close();
    ({ contexto, pagina } = await nuevaPagina(browser));
    await pagina.click("#nav-sitios-btn");
    await Promise.all([pagina.waitForURL(/\/Xhock\/$/), pagina.click("#nav-sitios a[href='/Xhock/']")]);
    await contexto.close();
  });

  await prueba("F10-4", "En es, en y ja el menú está traducido y cabe en pantalla (1440, 960 y 390 px) sin desbordes", async () => {
    const etiquetas = new Set();
    for (const idioma of ["es", "en", "ja"]) {
      for (const ancho of [1440, 960, 390]) {
        const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: ancho, height: 900 } });
        await enIdioma(pagina, idioma);
        await pagina.click("#nav-sitios-btn");
        const e = await estadoMenu(pagina);
        const t = await pagina.evaluate(() => ({ boton: document.querySelector("#nav-sitios-btn span").textContent.trim(), pistas: [...document.querySelectorAll("#nav-sitios .site-nav__sub-hint")].map((x) => x.textContent.trim()), desborde: document.documentElement.scrollWidth > document.documentElement.clientWidth }));
        afirmar(e.izq >= 0 && e.der <= e.ancho, `${idioma}/${ancho}: el menú se sale de la pantalla ${JSON.stringify(e)}`);
        afirmar(!t.desborde, `${idioma}/${ancho}: desborde horizontal`);
        afirmar(t.boton && !/^nav\./.test(t.boton) && t.pistas.every((x) => x && !/^site\./.test(x)), `${idioma}: clave sin traducir ${JSON.stringify(t)}`);
        if (ancho === 1440) etiquetas.add(t.boton);
        await contexto.close();
      }
    }
    afirmar(etiquetas.size === 3, "tres idiomas distintos: " + [...etiquetas]);
  });

  await prueba("F10-5", "Abierto, el menú queda por encima de todo (cabecera, esfera, secciones) y se puede pulsar, en oscuro y en claro", async () => {
    for (const tema of ["dark", "light"]) {
      for (const [ancho, alto] of [[1440, 900], [390, 844]]) {
        const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: ancho, height: alto } }, { "koa-theme": tema });
        await pagina.evaluate(() => scrollTo(0, 2600));
        await pagina.waitForTimeout(700);
        await pagina.click("#nav-sitios-btn");
        const r = await pagina.evaluate(() => [...document.querySelectorAll("#nav-sitios a")].map((a) => {
          const b = a.getBoundingClientRect();
          const el = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          return { ok: !!el && a.contains(el), vis: b.bottom <= innerHeight && b.top >= 0 };
        }));
        afirmar(r.every((x) => x.ok && x.vis), `${tema}/${ancho}: ${JSON.stringify(r)}`);
        await contexto.close();
      }
    }
  });

  /* ---------------- Fase 11: esqueletos de carga ---------------- */
  const SECCIONES_SKEL = ["inicio", "ecosistema", "fuerzas", "fuerzas-detalle", "filosofia", "explora", "contacto", "sentido", "manifiesto"];

  async function conMainLento(contexto, ms) {
    await contexto.route("**/js/main.js*", (r) => setTimeout(() => r.continue().catch(() => {}), ms));
  }

  await prueba("F11-1", "Con JS y mientras carga: esqueleto en las 9 secciones (el pie compartido pinta sin esqueleto), aria-hidden, main con aria-busy", async () => {
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await conMainLento(contexto, 2500);
    const pagina = await contexto.newPage();
    await pagina.goto(BASE, { waitUntil: "commit" });
    await pagina.waitForSelector(".skel", { state: "attached" });
    await pagina.waitForTimeout(600);
    const r = await pagina.evaluate((ids) => ({
      activo: document.documentElement.classList.contains("skel-on"),
      busy: document.getElementById("contenido").getAttribute("aria-busy"),
      secciones: ids.map((id) => { const e = document.querySelector("#" + id + " > .skel"); return !!e && e.getAttribute("aria-hidden") === "true" && getComputedStyle(e).visibility === "visible"; }),
      pie: !!document.querySelector("footer .skel[aria-hidden='true'], .koa-footer"),
      pointer: getComputedStyle(document.querySelector(".skel")).pointerEvents,
    }), SECCIONES_SKEL);
    afirmar(r.activo && r.busy === "true", JSON.stringify(r));
    afirmar(r.secciones.every(Boolean) && r.pie, JSON.stringify(r));
    afirmar(r.pointer === "none", "el esqueleto no debe capturar clics");
    await contexto.close();
  });

  await prueba("F11-2", "Al terminar de cargar se quitan los esqueletos, desaparece aria-busy y las tarjetas generadas están", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    await pagina.goto(BASE, { waitUntil: "load" });
    await pagina.waitForTimeout(500);
    const r = await pagina.evaluate(() => ({
      activo: document.documentElement.classList.contains("skel-on"),
      busy: document.getElementById("contenido").hasAttribute("aria-busy"),
      visibles: [...document.querySelectorAll(".skel")].filter((e) => getComputedStyle(e).visibility !== "hidden").length,
      tarjetas: document.querySelectorAll("#fuerzas-lista .unit-card").length,
    }));
    afirmar(!r.activo && !r.busy && r.visibles === 0 && r.tarjetas === 3, JSON.stringify(r));
    await contexto.close();
  });

  await prueba("F11-3", "Sin JavaScript el contenido queda visible y no hay esqueletos", async () => {
    const { contexto, pagina } = await nuevaPagina(browser, { javaScriptEnabled: false });
    await pagina.goto(BASE, { waitUntil: "load" });
    const r = await pagina.evaluate(() => ({
      visibles: [...document.querySelectorAll(".skel")].filter((e) => getComputedStyle(e).visibility !== "hidden" || getComputedStyle(e).opacity !== "0").length,
      busy: document.getElementById("contenido").hasAttribute("aria-busy"),
      titulo: document.querySelector("#inicio-titulo").getBoundingClientRect().height > 0,
    }));
    afirmar(r.visibles === 0 && !r.busy && r.titulo, JSON.stringify(r));
    await contexto.close();
  });

  await prueba("F11-4", "Tope de seguridad: si main.js nunca llega, los esqueletos se quitan solos a los ~4 s", async () => {
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await conMainLento(contexto, 9000);
    const pagina = await contexto.newPage();
    await pagina.goto(BASE, { waitUntil: "commit" });
    await pagina.waitForTimeout(1500);
    afirmar(await pagina.evaluate(() => document.documentElement.classList.contains("skel-on")), "debería seguir activo a 1.5 s");
    await pagina.waitForTimeout(3300);
    const r = await pagina.evaluate(() => ({ activo: document.documentElement.classList.contains("skel-on"), busy: document.getElementById("contenido").hasAttribute("aria-busy") }));
    afirmar(!r.activo && !r.busy, "a ~4.8 s ya debía haberse quitado " + JSON.stringify(r));
    await contexto.close();
  });

  await prueba("F11-5", "prefers-reduced-motion: bloque estático, sin animación de brillo", async () => {
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await conMainLento(contexto, 2000);
    const pagina = await contexto.newPage();
    await pagina.goto(BASE, { waitUntil: "commit" });
    await pagina.waitForSelector(".skel", { state: "attached" });
    await pagina.waitForTimeout(500);
    const r = await pagina.evaluate(() => { const e = getComputedStyle(document.querySelector(".skel"), "::after"); return { anim: e.animationName, disp: e.display, vis: getComputedStyle(document.querySelector(".skel")).visibility }; });
    afirmar(r.vis === "visible" && (r.anim === "none" || r.disp === "none"), JSON.stringify(r));
    await contexto.close();
    const c2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
    await conMainLento(c2, 2000);
    const p2 = await c2.newPage();
    await p2.goto(BASE, { waitUntil: "commit" });
    await p2.waitForSelector(".skel", { state: "attached" });
    await p2.waitForTimeout(400);
    const a = await p2.evaluate(() => getComputedStyle(document.querySelector(".skel"), "::after").animationName);
    afirmar(a === "skel-barrido", "con movimiento normal debe animar con skel-barrido: " + a);
    await c2.close();
  });

  await prueba("F11-6", "La capa cubre exactamente su sección y quitarla no mueve nada (CLS 0, 1440/390, oscuro y claro)", async () => {
    for (const tema of ["dark", "light"]) {
      for (const ancho of [1440, 390]) {
        const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width: ancho, height: 900 } }, { "koa-theme": tema });
        await pagina.goto(BASE, { waitUntil: "load" });
        await pagina.waitForTimeout(800);
        /* Con el esqueleto reactivado a mano, sus cajas deben coincidir con las de la sección. */
        const r = await pagina.evaluate((ids) => {
          document.documentElement.classList.add("skel-on");
          const antes = document.documentElement.scrollHeight;
          const cajas = ids.map((id) => { const s = document.getElementById(id).getBoundingClientRect(); const k = document.querySelector("#" + id + " > .skel").getBoundingClientRect(); return Math.abs(s.height - k.height) <= 2 && Math.abs(s.top - k.top) <= 2; });
          const desborde = document.documentElement.scrollWidth > document.documentElement.clientWidth;
          document.documentElement.classList.remove("skel-on");
          return { cajas, igual: antes === document.documentElement.scrollHeight, desborde };
        }, SECCIONES_SKEL);
        afirmar(r.cajas.every(Boolean) && r.igual && !r.desborde, `${tema}/${ancho}: ${JSON.stringify(r)}`);
        await contexto.close();
      }
    }
    /* CLS real durante la carga con el esqueleto activo (excluye cambios de las tarjetas ocultas bajo la capa). */
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await contexto.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); });
    const pagina = await contexto.newPage();
    await pagina.goto(BASE, { waitUntil: "load" });
    await pagina.waitForTimeout(1500);
    const cls = await pagina.evaluate(() => window.__cls);
    afirmar(cls < 0.1, "CLS durante la carga: " + cls);
    await contexto.close();
    return "CLS carga=" + cls.toFixed(4);
  });

  await prueba("F11-7", "Cada esqueleto usa la paleta del sitio (tokens) en oscuro y en claro, y el contenido bajo la capa sigue accesible", async () => {
    for (const tema of ["dark", "light"]) {
      const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await contexto.addInitScript((t) => localStorage.setItem("koa-theme", t), tema);
      await conMainLento(contexto, 1500);
      const pagina = await contexto.newPage();
      await pagina.goto(BASE, { waitUntil: "commit" });
      await pagina.waitForSelector(".skel .sk", { state: "attached" });
      await pagina.waitForTimeout(400);
      const r = await pagina.evaluate(() => {
        const v = (n) => { const d = document.createElement("i"); d.style.background = "var(" + n + ")"; document.body.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; };
        return { bloque: getComputedStyle(document.querySelector("#inicio .sk")).backgroundColor, soft: v("--surface-soft"), fondo: getComputedStyle(document.querySelector("#inicio > .skel")).backgroundColor, bg: v("--bg"), h1: document.getElementById("inicio-titulo").textContent.trim() };
      });
      afirmar(r.bloque === r.soft && r.fondo === r.bg && r.h1.includes("KOA"), tema + " " + JSON.stringify(r));
      await contexto.close();
    }
  });

  await prueba("F12-1", "Cabeceras HSTS y política de contenidos; la política no bloquea nada al usar la página", async () => {
    const respuesta = await fetch(BASE);
    afirmar(/max-age=\d+/.test(respuesta.headers.get("strict-transport-security") || ""), "sin HSTS");
    afirmar(/frame-ancestors 'self'/.test(respuesta.headers.get("content-security-policy") || ""), "sin CSP");
    const contexto = await browser.newContext();
    const pagina = await contexto.newPage();
    const bloqueos = [];
    pagina.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) bloqueos.push(m.text()); });
    await pagina.goto(BASE, { waitUntil: "load" });
    await pagina.waitForTimeout(800);
    afirmar(await pagina.evaluate(() => !document.documentElement.classList.contains("skel-on")), "los scripts no corrieron");
    afirmar(bloqueos.length === 0, bloqueos.join(" | "));
    await contexto.close();
  });

  await prueba("F12-2", "/esports sin barra redirige (301) con HSTS", async () => {
    const r = await fetch(ORIGIN + "/esports", { redirect: "manual" });
    afirmar(r.status === 301 && /\/esports\/$/.test(r.headers.get("location")), r.status + " " + r.headers.get("location"));
    afirmar(!!r.headers.get("strict-transport-security"), "sin HSTS");
  });

  await prueba("F12-3", "llms.txt publicado", async () => {
    const r = await fetch(BASE + "llms.txt");
    afirmar(r.status === 200 && (await r.text()).startsWith("# KOA HUB"), String(r.status));
  });

  await prueba("F12-4", "Móvil 390 px: ningún enlace o botón visible mide menos de 24 px", async () => {
    const contexto = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const pagina = await contexto.newPage();
    await pagina.goto(BASE, { waitUntil: "load" });
    await pagina.waitForTimeout(800);
    const chicos = await pagina.evaluate(() => [...document.querySelectorAll("a[href], button")]
      .map((e) => { const r = e.getBoundingClientRect(); return { n: e.textContent.trim().slice(0, 20), c: e.className, w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter((o) => o.w > 0 && (o.w < 24 || o.h < 24) && !/skip/.test(o.c)));
    afirmar(chicos.length === 0, JSON.stringify(chicos));
    await contexto.close();
  });

  await prueba("F13-1", "robots.txt no bloquea a Google y lista los sitemaps de HUB, eSports y XHOCK", async () => {
    const robots = await (await fetch(ORIGIN + "/robots.txt")).text();
    afirmar(/^User-agent: \*\nAllow: \/$/m.test(robots) && !/^Disallow:/m.test(robots), robots);
    for (const s of ["", "esports/", "Xhock/"]) afirmar(robots.includes("Sitemap: https://koa-hub.com/" + s + "sitemap.xml"), "falta " + s);
    const mapa = await (await fetch(ORIGIN + "/sitemap.xml")).text();
    afirmar(mapa.includes("<loc>https://koa-hub.com/wellness/</loc>"), "sitemap sin wellness");
  });

  await prueba("F13-2", "analytics.js: carga solo en koa-hub.com y solo tras aceptar", async () => {
    const fuente = fs.readFileSync(path.join(ROOT, "js", "analytics.js"), "utf8");
    const correr = (id, hostname, eleccion, wellness) => {
      const cargados = [];
      const nodo = () => ({ setAttribute() {}, addEventListener() {}, appendChild() {} });
      const ctx = { window: wellness ? { KOAConsent: {} } : {}, Date, location: { hostname }, localStorage: { getItem: () => eleccion },
        document: { documentElement: { lang: "es" }, createElement: nodo, getElementById: () => null, addEventListener() {},
          head: { appendChild: (s) => s.src && cargados.push(s.src) }, body: { appendChild: (n) => cargados.push(n.id) } } };
      vm.createContext(ctx);
      vm.runInContext(fuente.replace(/var ID = "[^"]*";/, `var ID = "${id}";`), ctx);
      return cargados.join();
    };
    const gtag = "https://www.googletagmanager.com/gtag/js?id=G-PRUEBA123";
    afirmar(correr("G-PRUEBA123", "koa-hub.com", null) === "koa-consent", "sin elección debe solo mostrar el aviso");
    afirmar(correr("G-PRUEBA123", "koa-hub.com", "granted") === gtag, "no cargó tras aceptar");
    afirmar(correr("G-PRUEBA123", "koa-hub.com", "denied") === "", "ignoró el rechazo");
    afirmar(correr("G-PRUEBA123", "koa-hub.com", null, true) === gtag, "Wellness: no debe repetir el aviso");
    afirmar(correr("", "koa-hub.com", null) === "", "actuó sin ID");
    afirmar(correr("G-PRUEBA123", "localhost", null) === "", "actuó fuera del dominio");
  });

  await prueba("F13-3", "La política de contenidos permite Google Analytics", async () => {
    const csp = (await fetch(BASE)).headers.get("content-security-policy") || "";
    afirmar(/script-src[^;]*googletagmanager/.test(csp) && /connect-src[^;]*google-analytics/.test(csp), csp);
  });

  await prueba("F18-1", "SEO: etiquetas para compartir y JSON-LD que liga KOA con KOA eSports", async () => {
    const html = await (await fetch(BASE)).text();
    for (const n of ["og:title", "og:url", "og:image", "twitter:card"]) afirmar(html.includes('"' + n + '" content="'), "falta " + n);
    const grafo = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
    afirmar(grafo[0].subOrganization["@id"] === "https://koa-hub.com/esports/#organization", "sin liga a eSports");
    const imagen = await fetch(BASE + new URL(grafo[0].logo).pathname.slice(1));
    afirmar(imagen.status === 200, "logo " + imagen.status);
  });

  await prueba("F14-1", "Anti AI slop: sin antetítulos, numeración, flechas ni puntos medios (es, en, ja)", async () => {
    const { contexto, pagina, errores } = await nuevaPagina(browser);
    for (const lang of ["es", "en", "ja"]) {
      await pagina.click(`.lang-switch__btn[data-lang="${lang}"]`);
      const r = await pagina.evaluate(() => ({
        sobran: document.querySelectorAll(".eyebrow, .pillar__index, .value__index, .branch__index, .unit-card__index, .marquee__dot").length,
        signos: (document.querySelector(".site-header").textContent + document.getElementById("contenido").innerText).match(/[↗→·]|0\d \//g)
      }));
      afirmar(r.sobran === 0 && !r.signos, lang + ": " + JSON.stringify(r));
    }
    afirmar(errores.length === 0, errores.join("; "));
    await contexto.close();
  });

  await prueba("F14-2", "Anti AI slop: cada titular usa un solo color", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const mal = await pagina.evaluate(() => [...document.querySelectorAll("main h1, main h2")]
      .filter((h) => [...h.querySelectorAll("*")].some((e) => getComputedStyle(e).color !== getComputedStyle(h).color))
      .map((h) => h.textContent.trim()));
    afirmar(mal.length === 0, mal.join("; "));
    await contexto.close();
  });

  await prueba("F15-1", "Anti AI slop: pilares y valores sin caja; sin bordes izquierdos de color en el contenido", async () => {
    const { contexto, pagina } = await nuevaPagina(browser);
    const r = await pagina.evaluate(() => ({
      cajas: [...document.querySelectorAll(".pillar, .value")].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderTopWidth) || parseFloat(c.borderLeftWidth) || c.backgroundColor !== "rgba(0, 0, 0, 0)" || c.boxShadow !== "none"; }).length,
      bordes: [...document.querySelectorAll("header *, main *")].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) >= 2 && !parseFloat(c.borderRightWidth); }).map((e) => e.className)
    }));
    afirmar(r.cajas === 0 && r.bordes.length === 0, JSON.stringify(r));
    await contexto.close();
  });

  await prueba("F16-1", "Contenido nuevo (significado, qué entrena cada fuerza, qué diseñamos, manifiesto, promesa) traducido en es, en y ja", async () => {
    const { contexto, pagina, errores } = await nuevaPagina(browser);
    const vistos = [];
    for (const lang of ["es", "en", "ja"]) {
      await pagina.click(`.lang-switch__btn[data-lang="${lang}"]`);
      const r = await pagina.evaluate(() => [...document.querySelectorAll("#sentido [data-i18n], #ecosistema [data-i18n], #manifiesto [data-i18n], #explora [data-i18n]")].map((e) => e.textContent.trim()));
      afirmar(r.length >= 20 && r.every((x) => x && !/^[a-z]+\.[a-z0-9]+$/.test(x)), lang + ": " + JSON.stringify(r));
      vistos.push(r.join("|"));
    }
    afirmar(new Set(vistos).size === 3, "algún idioma no cambió");
    afirmar(await pagina.locator('#explora a[href^="https://chat.whatsapp.com/"]').count() === 1, "sin enlace a WhatsApp");
    afirmar(errores.length === 0, errores.join("; "));
    await contexto.close();
  });

  await prueba("F16-2", "Sin scroll horizontal a 375 px en los tres idiomas", async () => {
    const contexto = await browser.newContext({ viewport: { width: 375, height: 800 } });
    const pagina = await contexto.newPage();
    await pagina.goto(BASE, { waitUntil: "load" });
    for (const lang of ["es", "en", "ja"]) {
      await pagina.click(`.lang-switch__btn[data-lang="${lang}"]`);
      const sobra = await pagina.evaluate(() => [...document.querySelectorAll("#sentido *, #ecosistema *, #manifiesto *, #explora .cta *")].filter((e) => !e.closest(".skel") && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && getComputedStyle(e).overflow === "visible" && e.getBoundingClientRect().right > 376).map((e) => e.className));
      afirmar(sobra.length === 0 && await pagina.evaluate(() => document.documentElement.scrollWidth <= 375), lang + ": " + JSON.stringify(sobra));
    }
    await contexto.close();
  });

  await prueba("F16-3", "Cada nombre de fuerza cabe en su columna sin encimarse (992, 1280 y 390 px)", async () => {
    for (const width of [992, 1280, 390]) {
      const { contexto, pagina } = await nuevaPagina(browser, { viewport: { width, height: 800 } });
      const mal = await pagina.evaluate(() => [...document.querySelectorAll(".pillar__title")].filter((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width > e.clientWidth - parseFloat(getComputedStyle(e).paddingLeft) - parseFloat(getComputedStyle(e).paddingRight) + 1; }).map((e) => e.textContent));
      afirmar(mal.length === 0, width + ": " + mal);
      await contexto.close();
    }
  });

  await prueba("F17-1", "Efectos: tachado y marcador se dibujan al entrar en pantalla y el texto queda legible", async () => {
    const { contexto, pagina, errores } = await nuevaPagina(browser);
    const estado = () => pagina.evaluate(() => [...document.querySelectorAll("[data-fx]")].map((e) => e.classList.contains("fx-espera")));
    afirmar((await estado()).join() === "true,true", "deben esperar: " + await estado());
    for (const sel of ['[data-fx="tachar"]', '[data-fx="marcador"]']) {
      await pagina.locator(sel).evaluate((e) => e.scrollIntoView({ block: "center" }));
      await pagina.waitForTimeout(1600);
    }
    afirmar((await estado()).join() === "false,false", "no se activaron: " + await estado());
    afirmar(await pagina.locator(".meaning__shift strong").evaluate((e) => getComputedStyle(e).opacity) === "1", "la frase nueva no se ve");
    afirmar(errores.length === 0, errores.join("; "));
    await contexto.close();
  });

  await prueba("F17-2", "Con «reducir movimiento» no hay espera: ya tachado, subrayado y visible", async () => {
    const contexto = await browser.newContext({ reducedMotion: "reduce" });
    const pagina = await contexto.newPage();
    await pagina.goto(BASE, { waitUntil: "load" });
    await pagina.waitForTimeout(500);
    const r = await pagina.evaluate(() => ({ espera: document.querySelectorAll(".fx-espera").length, linea: getComputedStyle(document.querySelector('[data-fx="tachar"]')).textDecorationLine }));
    afirmar(r.espera === 0 && r.linea === "line-through", JSON.stringify(r));
    await contexto.close();
  });

  await browser.close();

  const ancho = Math.max(...resultados.map((r) => r.id.length));
  resultados.forEach((r) =>
    console.log(`${r.ok ? "PASA " : "FALLA"}  ${r.id.padEnd(ancho)}  ${r.nombre}${r.detalle ? "  →  " + r.detalle : ""}`)
  );
  const fallas = resultados.filter((r) => !r.ok).length;
  console.log(`\n${resultados.length - fallas}/${resultados.length} pruebas pasan`);
  process.exit(fallas ? 1 : 0);
})();

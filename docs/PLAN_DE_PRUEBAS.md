# Plan de pruebas — landing KOA HUB

Se ejecuta con `tests/run.js` (Playwright + Chromium) contra el Worker en local:

```bash
# Desde la Fase 5 se levantan los dos Workers juntos (landing + eSports):
(cd ../koa-esports && node scripts/build.js)
(cd ../koa-esports && npx --prefix ../koa-home wrangler dev --port 8795 &)   # eSports (genera dist/ solo)
npx wrangler dev --port 8794 &                                             # landing; el binding ESPORTS se conecta solo
BASE_URL=http://localhost:8794/ NODE_PATH=$(npm root -g) node tests/run.js
```

Regla del proyecto: al terminar una fase se corre primero el plan de la fase anterior (sin cambiarlo) y luego el de la fase nueva.

## Fase 1 (sin cambios de criterio)
| ID | Prueba | Resultado 22-nov-2026 |
|----|--------|-----------------------|
| P1 | Carga sin errores de JS (oscuro, claro, móvil) | Pasa |
| P2 | Sin scroll horizontal en 1440, 820 y 390 px (ahora en es, en y ja) | Pasa |
| P3 | JS genera 3 tarjetas de fuerzas | Pasa |
| P4 | Un solo `h1`; todas las imágenes con `alt` y sin rotas | Pasa |
| P5 | El tema persiste al recargar y cambia el logo | Pasa |
| P6 | Todas las anclas internas existen | Pasa |
| P7 | Enlaces externos con `noopener`; eSPORTS → `/esports/` (antes esports.koa-hub.com; cambia con la Fase 5); sin `vercel` | Pasa |
| P8 | `prefers-reduced-motion` desactiva revelado y giro | Pasa |
| P9 | Sin JS se ve el `<noscript>` con 3 fuerzas | Pasa |
| P10 | Lighthouse móvil | Pendiente (requiere red) |
| P11 | Contenido ↔ KOA-dex | Parcial: ver `ANALISIS_LANDING.md` (hallazgos 1 y 2 siguen abiertos) |
| P12 | Rutas del Worker (200/404) y PDFs no publicados (desde la Fase 5, en la raíz en vez de `/home/`) | Pasa |
| P13 | Encabezados de seguridad y caché | Pasa |

## Fase 2 (Bootstrap, idiomas, órbita, favicon)
| ID | Prueba | Resultado |
|----|--------|-----------|
| F2-1 | Bootstrap (grid + utilidades) cargado; `.row` es flex; hero en proporción 7/5 | Pasa |
| F2-2 | Grid responsive: 3/3/5 columnas en escritorio y 1/1/1 en móvil (fuerzas, pilares, valores) | Pasa |
| F2-3 | Diccionario completo: 130 claves × es/en/ja, sin claves huérfanas ni vacías | Pasa |
| F2-4 | El español del HTML (sin JS) coincide con el diccionario | Pasa |
| F2-5 | Selector de idioma: textos, `html[lang]`, título, `aria-pressed`, tarjetas generadas por JS y persistencia | Pasa |
| F2-6 | Frases de marca en inglés con `lang="en"`; la de SPORTS sigue al idioma | Pasa |
| F2-7 | El favicon cambia con el tema y persiste al recargar; los 6 archivos existen | Pasa |
| F2-8 | La órbita gira con el scroll: bajar 300 px ≈ +140°, subir 300 px ≈ −130° | Pasa |
| F2-9 | Móvil 390 px: idioma y tema visibles, sin solaparse ni desbordar | Pasa |
| F2-10 | Japonés: fuente CJK de respaldo y títulos sin recortar | Pasa |

## Fase 3 (redes con logo en el pie, estilo sitio eSPORTS)
| ID | Prueba | Resultado |
|----|--------|-----------|
| F3-1 | Lista "Síguenos" con Instagram, WhatsApp, TikTok y Discord (enlaces, `noopener`, textos es/en/ja, sin tarjetas antiguas ni claves sin traducir) | Pasa |
| F3-2 | Cada fila: recuadro de 34 px con esquinas cortadas e icono de 22 px | Pasa |
| F3-3 | Móvil 390 px: sin desbordar, "HUB" en una sola línea | Pasa |
| F3-4 | Cabecera móvil en japonés: "HUB" no se parte en letras | Pasa |
| F3-5 | Caché: CSS/JS con revalidación y misma versión `?v=` en HTML | Pasa |

Orden de ejecución al cerrar la Fase 3: Fase 1, Fase 2 y Fase 3 (26/26).

## Fase 4 (órbita fija con giro por scroll)
| ID | Prueba | Resultado |
|----|--------|-----------|
| F4-1 | Escritorio 1440×900: el hero no retiene el scroll (sin tramo fijo); la órbita gira al bajar y al revés al subir | Pasa |
| F4-2 | La cinta de palabras avanza al bajar, regresa al subir y no usa la animación CSS cuando hay JS | Pasa |
| F4-3 | Con "reducir movimiento": órbita y cinta no se mueven solas, pero sí con el scroll | Pasa |
| F4-4 | Los bloques entran ligados al scroll (`--enter` sube al bajar y baja al subir) y al final quedan visibles | Pasa |

Orden de ejecución al cerrar la Fase 4: Fases 1, 2, 3 y 4 (30/30).

## No cubierto
- Lighthouse / rendimiento y comprobación de que los destinos externos responden (sin red en el entorno).
- Safari y Firefox. En particular, Safari actualiza el favicon de forma menos fiable que Chrome/Firefox.
- Revisión de la traducción al japonés por una persona nativa.

## Fase 5 (dominio: landing en `koa-hub.com/` y eSports en `koa-hub.com/esports/`)
Las pruebas de las fases 1–4 no cambian de criterio; solo se ajustaron las rutas (`/home/…` → `/…`) y el destino del enlace de eSPORTS (P7).

| ID | Prueba | Resultado 29-nov-2026 |
|----|--------|-----------------------|
| F5-1 | La landing responde en `/` con `canonical` `https://koa-hub.com/`; `/home`, `/home/` y `/home/…` redirigen 301 a la raíz | Pasa |
| F5-2 | `/esports`, `/eSports`, `/ESPORTS`, `/eSPORTS`, `/Esports` sin barra → 301 a `/esports/` conservando `?consulta` | Pasa |
| F5-3 | `/esports/` sirve el sitio de eSports (no la landing) con css, js, `players.json` y assets | Pasa |
| F5-4 | `/esports/api/torneos` llega al backend de eSports (JSON; 503 en local sin secretos) | Pasa |
| F5-5 | Clic en el enlace de eSPORTS de la landing abre `/esports/`; carga sin errores de JS ni imágenes rotas | Pasa |
| F5-6 | El Worker no reclama `/tickets` ni `/api/torneos` de la raíz | Pasa |

Orden de ejecución al cerrar la Fase 5: Fases 1–4 y luego Fase 5 (36/36).

## Fase 6 (eSports con dirección `koa-hub.com/esports/`; robots y sitemaps)
| ID | Prueba | Resultado 29-nov-2026 |
|----|--------|-----------------------|
| F6-1 | `/esports/` declara `canonical`, `og:url`, `og:image` y `twitter:image` en `https://koa-hub.com/esports/` y la imagen existe | Pasa |
| F6-2 | `robots.txt` de la raíz apunta a `/sitemap.xml` y `/esports/sitemap.xml`; los dos son XML con su dirección canónica | Pasa |
| F6-3 | Ningún archivo publicado de la landing menciona `esports.koa-hub.com` ni `koa-hub.com/home` | Pasa |

Orden al cerrar la Fase 6: Fases 1–5 y luego Fase 6 (39/39), más `npm test` en KOA-eSPORTS (186/186).

**Ojo al probar:** `npm test` de KOA-eSPORTS borra y regenera `dist/`. Si `wrangler dev` está corriendo, `/esports/` queda en 404 hasta volver a ejecutar `node scripts/build.js` y reiniciar `wrangler dev`. Corre las pruebas de eSports **antes** de levantar el servidor, o reconstruye después.

## Fase 7 (XHOCK retirado de la landing)
| ID | Prueba | Resultado 29-nov-2026 |
|----|--------|-----------------------|
| F7-1 | `index.html`, `main.js` e `i18n.js` no enlazan ni mencionan XHOCK ni `/tickets` (fuera de comentarios); `sitio-xhock.png` ya no se publica | Pasa |
| F7-2 | En la página (es, en, ja) no hay enlaces a `/tickets`, ni el texto XHOCK, ni listas vacías en el pie | Pasa |

Desde la Fase 7 los dos Workers se levantan en procesos separados (ver arriba): `wrangler dev -c … -c …` ejecuta el `[build]` de eSports desde la carpeta equivocada.

## Fase 8 (recorrido de la esfera KOA con el scroll)
Solo en escritorio (≥ 992 px) y sin «reducir movimiento». La esfera vive en una capa fija encima de los fondos y debajo de los contenedores.

| ID | Prueba | Resultado 30-nov-2026 |
|----|--------|-----------------------|
| F8-1 | La esfera pasa a la capa fija (`position: fixed`, sin eventos de puntero) y arranca exactamente sobre su hueco del hero (±3 px) | Pasa |
| F8-2 | Asoma grande por la derecha en Ecosistema y por la izquierda en Fuerzas; la tarjeta WELLNESS queda encima de ella | Pasa |
| F8-3 | En eSPORTS, SPORTS y WELLNESS se posa en la columna izquierda (±4 px), su rama queda arriba y centrada, resaltada con su color, las otras dos atenuadas y la etiqueta legible (≥ 9 px) | Pasa |
| F8-4 | Termina junto a «KOA es tu casa»; al volver arriba regresa al hero sin rama activa | Pasa |
| F8-5 | Recorriendo toda la página nunca queda encima de enlaces, botones ni títulos | Pasa |
| F8-6 | Mientras viaja entre paradas, el núcleo no se ve detrás de ningún título (sale de la pantalla o lo tapa una tarjeta) | Pasa |
| F8-7 | En móvil (390 px) y con movimiento reducido se queda quieta en el hero, sin capa ni huecos | Pasa |
| F8-8 | Al angostar la ventana vuelve al hero y al ampliarla regresa a la capa en su lugar | Pasa |

Orden al cerrar la Fase 8: Fases 1–7 y luego Fase 8 (49/49).

## Fase 9 (conectores del pie: cada fuerza enlaza a su página)
Pie «Fuerzas y disciplinas»: eSPORTS → `/esports/`, WELLNESS → `/wellness/`, SPORTS → su sección (`#detalle-sports`) mientras no exista su sitio. WELLNESS también enlaza desde su tarjeta y su rama. Para repetir solo algunas pruebas: `SOLO=F9-1,F9-2 … node tests/run.js`.

| ID | Prueba | Resultado 1-dic-2026 |
|----|--------|----------------------|
| F9-1 | Tres enlaces en el pie con href correcto, nombre, descripción y flecha oculta a lectores de pantalla; el ancla de SPORTS existe | Pasa |
| F9-2 | Clic en eSPORTS del pie abre `/esports/` en la misma pestaña, con imágenes cargadas | Pasa |
| F9-3 | Clic en SPORTS lleva a su sección sin recargar | Pasa |
| F9-4 | Descripciones traducidas en es/en/ja, distintas entre sí, sin desborde horizontal a 1440 y 390 px | Pasa |
| F9-5 | El foco con teclado se ve y con «reducir movimiento» no hay desplazamiento | Pasa |
| F9-6 | WELLNESS: enlace en tarjeta y rama con `rel` seguro y traducido | Pasa |

Ajustes de pruebas previas por esta fase: F3-1 sigue exigiendo que no existan las tarjetas viejas `.footer__sites` (la lista nueva usa `.footer__ecosystem`); F5-4 acepta también 502 cuando el Worker de eSports tiene credenciales de Start.gg pero el entorno no tiene salida a internet.
Nota: `/wellness/` no se puede probar en local (lo atiende el Worker `koa-wellness` por ruta de la zona); solo se verifica el enlace.

Orden al cerrar la Fase 9: Fases 1–8 (49/49) y luego Fase 9 (6/6): 55/55.

## Fase 10 (menú «Sitios» del nav hacia las demás fuerzas)
Botón «Sitios» en la barra superior con menú accesible (`aria-expanded`, `aria-controls`, Escape, clic fuera, cierre al salir con Tab): eSPORTS → `/esports/`, SPORTS → `#detalle-sports`, WELLNESS → `/wellness/`. En móvil (≤960 px) el menú ocupa el ancho del nav. Repetir solo estas: `SOLO=F10-1,F10-2,F10-3,F10-4,F10-5 … node tests/run.js`.

| ID | Prueba | Resultado 1-dic-2026 |
|----|--------|----------------------|
| F10-1 | Menú cerrado por defecto; tres enlaces con href correcto | Pasa |
| F10-2 | Abre/cierra con botón, Escape (devuelve foco) y Tab fuera | Pasa |
| F10-3 | Clic en eSPORTS navega; clic en SPORTS va al ancla y cierra el menú | Pasa |
| F10-4 | Textos en es/en/ja y el menú cabe en 1440, 960 y 390 px | Pasa |
| F10-5 | Enlaces clicables (`elementFromPoint`) en tema oscuro y claro, 1440 y 390 px | Pasa |

Orden al cerrar la Fase 10: Fases 1–9 y luego Fase 10: 60/60.

## Fase 11 (esqueletos de carga)
Capas `.skel` (CSS puro, `aria-hidden`) dentro de hero, ecosistema, fuerzas, fuerzas a fondo, filosofía, explora, contacto y pie. Solo existen con JS (`html.skel-on` lo pone un script del `<head>`); `main` lleva `aria-busy` mientras carga. Se quitan en `load` o a los 4 s. Brillo: un solo barrido con `transform`; con «reducir movimiento» queda estático. Son capas absolutas sobre la sección (CLS 0). Repetir solo estas: `SOLO=F11-1,…,F11-7 … node tests/run.js`.

| ID | Prueba | Resultado 2-dic-2026 |
|----|--------|----------------------|
| F11-1 | Cargando: esqueleto en las 7 secciones y el pie, `aria-hidden`, `aria-busy` en main, sin capturar clics | Pasa |
| F11-2 | Tras `load`: sin esqueletos ni `aria-busy`; tarjetas generadas presentes | Pasa |
| F11-3 | Sin JavaScript: contenido visible y sin esqueletos | Pasa |
| F11-4 | Tope de seguridad: sin main.js, se quitan a ~4 s | Pasa |
| F11-5 | `prefers-reduced-motion`: sin animación; con movimiento normal anima | Pasa |
| F11-6 | La capa coincide con su sección (±2 px de borde), quitarla no cambia la altura, sin desborde (1440/390, oscuro/claro); CLS de carga 0.0007 | Pasa |
| F11-7 | Colores = tokens del sitio (`--surface-soft`, `--bg`) en oscuro y claro | Pasa |

Orden al cerrar la Fase 11: Fases 1–10 y luego Fase 11: 67 pruebas, 60 pasan. Las 7 que fallan (F5-3, F5-4, F5-5, F6-1, F6-2, F9-2, F10-3) dependen de `/esports/`, que devuelve 503 en local porque no existe el Service Binding del Worker de eSports; fallan igual sin los cambios de esta fase (verificado con `git stash`).

## Fase 12 (KOA SPORTS → KOA XHOCK)

Se repite `tests/run.js` completo. F7-1/F7-2 ahora exigen que no quede «KOA SPORTS» ni `/tickets`; F9-1, F9-3, F10-1 y F10-3 esperan el enlace a `/Xhock/`. Los nombres internos de CSS/JS (`sports`) y el ancla `#detalle-sports` se conservan. Falta comprobar en producción que `/Xhock/` abre desde el HUB.

## Fase 12 (diagnóstico Wakaris)
| ID | Prueba |
|----|--------|
| F12-1 | HSTS y política de contenidos presentes, sin bloquear nada |
| F12-2 | /esports → 301 a /esports/ con HSTS |
| F12-3 | llms.txt publicado |
| F12-4 | Móvil: ningún enlace o botón visible menor de 24 px |

## Fase 13 (indexación y Google Analytics)
| ID | Prueba |
|----|--------|
| F13-1 | robots.txt sin `Disallow`, con los sitemaps de HUB, eSports y XHOCK; /wellness/ en el sitemap |
| F13-2 | analytics.js carga solo con ID, en koa-hub.com y sin rechazo previo |
| F13-3 | CSP permite Google Analytics |

Pendiente en producción: pegar el ID en `public/js/analytics.js` y ver la visita en Analytics → Tiempo real.

## Aviso de cookies (HUB y eSPORTS)

| Prueba | Esperado |
|---|---|
| CK-1 primera visita | Sale el aviso y no se pide nada a Google |
| CK-2 Aceptar | Se cierra, carga gtag.js y la elección se recuerda al recargar |
| CK-3 Rechazar | No carga Google, tampoco al recargar |
| CK-4 «Preferencias de cookies» en el pie | Vuelve a abrir el aviso |
| CK-5 móvil 390 px | El aviso cabe en la pantalla, sin scroll horizontal |
| F13-2 (tests/run.js) | Solo koa-hub.com, solo tras aceptar, sin aviso doble en Wellness |

## Anti AI slop (13-dic-2026)

Skill instalada en `.claude/skills/anti-ai-slop/`. Detector: `python3 .claude/skills/anti-ai-slop/scripts/detectar.py public`.

| ID | Prueba |
|----|--------|
| F14-1 | Sin antetítulos, numeración, flechas ni puntos medios en cabecera y contenido (es, en, ja) |
| F14-2 | Cada titular usa un solo color |
| F15-1 | Pilares y valores sin caja; sin bordes izquierdos de color |

Se mantiene a propósito (la marca o el cliente lo pidió): animaciones al bajar, esqueletos, esfera y marquesina; "Transforma. Supera. Conecta."; frases literales del KOA-dex; datos de torneos y comida, que publica el sitio de eSPORTS; tarjetas de las tres fuerzas. El pie compartido (`public/shared/`) no se tocó.

## Fase 16: contenido nuevo desde el KOA-dex

| ID | Prueba |
|----|--------|
| F16-1 | Significado, qué entrena cada fuerza, qué diseñamos, manifiesto y promesa, en es, en y ja; botón al WhatsApp |
| F16-2 | Sin scroll horizontal a 375 px |

Las historias personales de los fundadores (KOA-dex) no se publican sin que ellos lo pidan.

| F16-3 | Los nombres de las fuerzas no se enciman (992, 1280, 390 px) |

## Fase 17: dos efectos de texto

| ID | Prueba |
|----|--------|
| F17-1 | Tachado y marcatextos se dibujan una vez al verse |
| F17-2 | Con «reducir movimiento», texto quieto y completo |

## Fase 18: datos para buscadores

| ID | Prueba |
|----|--------|
| F18-1 | Open Graph, Twitter y JSON-LD (KOA y KOA eSports) con logo accesible |

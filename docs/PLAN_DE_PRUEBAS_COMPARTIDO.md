# Plan de pruebas — footer y animaciones de scroll compartidos (HUB, eSPORTS, XHOCK, WELLNESS)

Fuente única: `public/shared/` en este repo (`koa-footer.{css,js}`, `koa-scroll.{css,js}`, `img/`).
Se copia a los demás sitios con `scripts/sync-shared.sh <carpeta-de-repos> [dir-esports]`
(eSPORTS: `assets/koa-shared/`, Wellness: `public/koa-shared/`, XHOCK: `src/assets/koa-shared/`).

Ejecución: `python3 tests/shared.py [fase1|fase2|todo]` (Playwright; levanta un servidor estático por sitio,
sin red externa). XHOCK se prueba sobre `_site` (`XHOCK_STATUS=open node scripts/build.mjs`).
Variables: `KOA_ROOT` (carpeta con KOA-HOME, KOA-Wellness, KOA-XHOCK), `KOA_ESPORTS` (carpeta de koa-esports).

## Fase 1 — Footer compartido con conexiones y logos
| ID | Qué se comprueba |
|----|------------------|
| F1-*-1 | Un solo `footer[data-koa-footer]` por página |
| F1-*-2 | Enlaza a los otros 3 sitios KOA con las URLs absolutas de koa-hub.com |
| F1-*-3 | Marca su propio sitio con `aria-current="page"` |
| F1-*-4 | Los logos (redes y sitios) cargan |
| F1-*-5 | 4 redes y crédito «Developed by Hetor» (hetor.dev) |
| F1-*-6 | Sin errores de consola ni recursos compartidos rotos |
| F1-*-7 | Sin desborde horizontal a 390 px |
| F1-*-8 | Fondo oscuro propio (no depende de las variables de cada sitio) |
| F1-iguales | El marcado es idéntico en los 4 sitios |
| F1-legal-* | eSPORTS conserva el aviso de cookies; XHOCK conserva privacidad, términos y «Cookie settings» en sus 5 páginas |
| F1-en / F1-ja | El footer sigue `<html lang>` (es/en/ja) |
| F1-nojs | Sin JavaScript quedan los 4 enlaces de respaldo |

## Fase 2 — Animaciones de scroll
| ID | Qué se comprueba |
|----|------------------|
| F2-*-1 | Módulo activo (`html.koa-scroll-on`) y barra de progreso creada |
| F2-*-2 | El footer, bajo el pliegue, espera al scroll (opacity 0) |
| F2-*-3 | Tras recorrer la página todo `[data-koa-reveal]` apareció |
| F2-*-4 | El footer queda 100 % visible |
| F2-*-5 / 6 | La barra llega a scaleX≈1 abajo y vuelve a 0 arriba (reversible) |
| F2-*-7 | Sin errores de JS |
| F2-*-8 | Con «reducir movimiento» no se oculta ni anima nada |
| F2-nojs-* | Sin JS ningún bloque queda oculto |
| F2-wellness-agenda | La agenda de Wellness y su CTA tienen aparición |
| F2-hub-lang | El footer re-pintado al cambiar de idioma no queda oculto |

Páginas cubiertas: HUB, eSPORTS, Wellness, y las 5 de XHOCK (index, tickets, success, terms, privacy).
Fase 2 también corre la Fase 1 como regresión (`todo`).

## Suites propias de cada repo (regresión)
- KOA-HOME: `BASE_URL=http://localhost:8794/ NODE_PATH=$(npm root -g) node tests/run.js` (con `npx wrangler dev --port 8794`).
- eSPORTS: `npm test` · Wellness: `npm test` · XHOCK: `npm test`, `npm run test:animations|skeletons|i18n`.
Nota: en entornos sin acceso a Google Fonts, la prueba C25 de Wellness (fuente de títulos) falla por la red, no por el código.

# Dominio koa-hub.com — cómo queda y cómo activarlo

| URL | Qué sirve | Quién la atiende |
|-----|-----------|------------------|
| `https://koa-hub.com/` | Landing KOA HUB | Worker **koa-home** (este repo, `public/`) |
| `https://koa-hub.com/home/…` | Redirección 301 a la raíz (enlaces viejos) | koa-home (`public/_redirects`) |
| `https://koa-hub.com/esports/` | Sitio KOA eSPORTS (incluye `/esports/api/torneos`) | koa-home → Worker **koa-esports** por Service Binding `ESPORTS` |
| `https://koa-hub.com/tickets/` | KOA XHOCK (hosting actual del cliente) | **No pasa por koa-home**: ruta excluida (ver paso 3) |

## Cómo funciona

- `wrangler.jsonc` publica `public/` como assets y declara `services: ESPORTS → koa-esports`.
- `src/index.js` solo corre para `/esports…` (`run_worker_first`): `/esports` sin barra → 301 a `/esports/`; el resto se le pasa tal cual al Worker koa-esports, que quita el prefijo (`src/worker.js` de KOA-eSPORTS).
- Ventaja del Service Binding: el sitio completo (raíz + `/esports/`) ya funciona en `koa-home.<cuenta>.workers.dev`, antes de tocar el DNS. Así se puede revisar todo antes del cambio.

## Pasos para activarlo (requiere acceso a la zona koa-hub.com)

Hoy `koa-hub.com` lo sirve el hosting del cliente (en la raíz y en `/tickets/` se ve XHOCK) y la zona **no está en la cuenta de Cloudflare de los Workers** (por eso falló antes la ruta en Workers Builds).

1. **Zona en Cloudflare.** Agregar `koa-hub.com` como zona en la misma cuenta que tiene los Workers `koa-home` y `koa-esports` (o pedir al cliente acceso a la cuenta donde ya esté) y cambiar los nameservers en el registrador. Conservar los registros DNS actuales del cliente: el de `koa-hub.com` (raíz) debe quedar **con proxy (nube naranja)**, porque `/tickets/` lo sigue sirviendo ese origen.
2. **Ruta de la landing.** En *Workers & Pages → koa-home → Settings → Domains & Routes → Add → Route*: `koa-hub.com/*`. (O descomentar `routes` en `wrangler.jsonc`.) Se usa **ruta**, no *Custom Domain*: un Custom Domain se queda con todas las rutas y `/tickets/` dejaría de llegar al origen del cliente.
3. **Excluir XHOCK.** En la zona → *Workers Routes → Add route*: `koa-hub.com/tickets*` con **Worker: None**. La ruta más específica gana, así que `/tickets/` va directo al origen actual. Si XHOCK usa otras rutas en la raíz (imágenes, `/api/…` del hosting), agregar también esas exclusiones.
4. **Comprobar** (en este orden): `koa-hub.com/` muestra la landing; `koa-hub.com/home/` redirige a `/`; `koa-hub.com/esports` → `/esports/` y se ven torneos (variables `STARTGG_TOKEN`/`STARTGG_OWNER_ID` en koa-esports); `koa-hub.com/tickets/` sigue mostrando XHOCK.
5. **esports.koa-hub.com (Vercel).** Cuando `/esports/` funcione, decidir si el subdominio se retira o redirige a `https://koa-hub.com/esports/` (regla de redirección en la zona). Después se puede quitar el proyecto de Vercel.

## Qué no se pudo comprobar aquí
El cambio de DNS, la emisión del certificado y las rutas reales en la zona (no hay acceso a la zona). En local (`wrangler dev` con los dos Workers) pasan las 36 pruebas de `docs/PLAN_DE_PRUEBAS.md`.

# Dominio koa-hub.com — cómo queda y cómo activarlo

| URL | Qué sirve | Quién la atiende |
|-----|-----------|------------------|
| `https://koa-hub.com/` | Landing KOA HUB | Worker **koa-home** (este repo, `public/`) |
| `https://koa-hub.com/home/…` | Redirección 301 a la raíz (enlaces viejos) | koa-home (`public/_redirects`) |
| `https://koa-hub.com/esports/` | Sitio KOA eSPORTS (incluye `/esports/api/torneos`) | koa-home → Worker **koa-esports** por Service Binding `ESPORTS` |
| `https://koa-hub.com/tickets/` | Se retira (29-nov-2026: el cliente confirmó que ya no cumple ninguna función) | — |

## Cómo funciona

- `wrangler.jsonc` publica `public/` como assets y declara `services: ESPORTS → koa-esports`.
- `src/index.js` solo corre para `/esports…` (`run_worker_first`): `/esports` sin barra → 301 a `/esports/`; el resto se le pasa tal cual al Worker koa-esports, que quita el prefijo (`src/worker.js` de KOA-eSPORTS).
- Ventaja del Service Binding: el sitio completo (raíz + `/esports/`) ya funciona en `koa-home.<cuenta>.workers.dev`, antes de tocar el DNS. Así se puede revisar todo antes del cambio.

## Pasos para activarlo

La zona `koa-hub.com` está en la cuenta de Cloudflare del cliente (con acceso como colaborador desde el 29-nov-2026). Un Worker solo puede tomar un dominio de **su misma cuenta**, y el Service Binding también exige que `koa-home` y `koa-esports` estén en la misma cuenta.

1. **Workers en la cuenta del dominio.** En el selector de cuentas, entrar a la cuenta que tiene `koa-hub.com`. Si ahí no están `koa-home` y `koa-esports`: *Workers & Pages → Create → Import a repository*, primero **KOA-eSPORTS** con el nombre exacto `koa-esports` (comando de build `node scripts/build.js`, deploy `npx wrangler deploy`; variables `STARTGG_TOKEN` y `STARTGG_OWNER_ID`) y después **KOA-home** con el nombre `koa-home` (deploy `npx wrangler deploy`). El nombre importa: el binding busca `koa-esports`.
2. **Revisar el DNS.** *Account home → koa-hub.com → DNS → Records*. Anotar (o exportar) los registros actuales. Borrar los registros **A, AAAA o CNAME** de `koa-hub.com` (nombre `@`) que apuntan al hosting viejo: el Custom Domain no se puede crear con un CNAME en ese nombre. **No tocar** MX, TXT (SPF, DKIM, verificación de Google, etc.) ni otros subdominios.
3. **Custom Domain.** *Workers & Pages → koa-home → Settings → Domains & Routes → Add → Custom Domain*: `koa-hub.com`. Cloudflare crea el registro DNS y el certificado. Como `/tickets` ya no se conserva, no hace falta ruta ni exclusión.
4. **www (opcional).** Si se quiere `www.koa-hub.com`: agregar también `www.koa-hub.com` como Custom Domain de koa-home, o una *Redirect Rule* de `www` → `https://koa-hub.com`.
5. **Comprobar** (en este orden): `koa-hub.com/` muestra la landing; `koa-hub.com/home/` redirige a `/`; `koa-hub.com/esports` → `/esports/` con torneos y jugadores.
6. **esports.koa-hub.com (Vercel).** Cuando `/esports/` funcione, redirigir el subdominio a `https://koa-hub.com/esports/` (Redirect Rule) o retirarlo; después se puede quitar el proyecto de Vercel.

## Qué no se pudo comprobar aquí
El cambio de DNS, la emisión del certificado y las rutas reales en la zona (no hay acceso a la zona). En local (`wrangler dev` con los dos Workers) pasan las 39 pruebas de `docs/PLAN_DE_PRUEBAS.md`.

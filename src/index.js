/* ==========================================================================
   KOA HUB — Worker de koa-hub.com (puerta de entrada del dominio)

   • /                → la landing KOA HUB (assets de public/, sin pasar por aquí).
   • /esports…        → el Worker koa-esports por Service Binding (ESPORTS).
                        Acepta /esports, /eSports, /eSPORTS, /ESPORTS, /Esports…
                        (el Worker de eSports quita el prefijo y también atiende
                        /esports/api/torneos).
   • /esports sin «/» → 301 a /esports/ para que las rutas relativas del sitio
                        de eSports (css/, js/, assets/) resuelvan dentro de la carpeta.

   Este código solo corre para las rutas de run_worker_first (wrangler.jsonc);
   todo lo demás lo sirven los assets directamente. /tickets no se reclama aquí:
   en Cloudflare se excluye con una ruta sin Worker (ver docs/DOMINIO.md).
   ========================================================================== */

const ESPORTS = /^\/esports(\/.*)?$/i;

/** true si la ruta pertenece al sitio de eSports. */
export function esRutaEsports(pathname) {
  return ESPORTS.test(pathname);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = ESPORTS.exec(url.pathname);

    if (!m) return env.ASSETS.fetch(request);

    /* /esports (o /eSports…) sin barra final → /esports/ conservando ?consulta. */
    if (!m[1]) {
      url.pathname = '/esports/';
      return new Response(null, {
        status: 301,
        headers: { Location: url.toString(), 'Strict-Transport-Security': 'max-age=15552000' },
      });
    }

    if (!env.ESPORTS) {
      return new Response('KOA eSPORTS no está disponible en este momento.', {
        status: 502,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    return env.ESPORTS.fetch(request);
  },
};

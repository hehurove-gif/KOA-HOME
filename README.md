# KOA HUB — Transforma. Supera. Conecta.

Landing principal de KOA HUB, que reúne KOA eSPORTS, KOA XHOCK y KOA WELLNESS. Cloudflare sirve los archivos estáticos desde `public/`; el Worker reenvía las rutas de eSports al servicio `koa-esports` y admite sus variantes de mayúsculas/minúsculas.

## Desarrollo y despliegue

Requiere Node.js y npm:

```bash
npm install
npm run dev
npm run deploy
```

La configuración del dominio y del servicio enlazado está en `wrangler.jsonc`. Consulta [Dominio](docs/DOMINIO.md), [Paleta](docs/PALETA.md), [análisis de la landing](docs/ANALISIS_LANDING.md) y los [planes de pruebas](docs/PLAN_DE_PRUEBAS.md) y [pruebas compartidas](docs/PLAN_DE_PRUEBAS_COMPARTIDO.md).

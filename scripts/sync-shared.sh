#!/usr/bin/env bash
# Copia los archivos compartidos (footer, aparición al scroll y logos) de KOA-HOME/public/shared
# a los otros sitios KOA. Fuente única: edita SOLO public/shared/ y vuelve a correr esto.
# Uso: scripts/sync-shared.sh <carpeta-que-contiene-los-repos> [esports-dir]
set -euo pipefail
SRC="$(cd "$(dirname "$0")/../public/shared" && pwd)"
ROOT="${1:-..}"
ES="${2:-$ROOT/koa-esports}"
copy() { mkdir -p "$1"; cp -r "$SRC"/. "$1"/; echo "→ $1"; }
copy "$ES/assets/koa-shared"
# eSPORTS conserva su footer propio: no lleva el footer compartido
rm -f "$ES/assets/koa-shared/koa-footer.js" "$ES/assets/koa-shared/koa-footer.css"
copy "$ROOT/KOA-Wellness/public/koa-shared"
copy "$ROOT/KOA-XHOCK/src/assets/koa-shared"

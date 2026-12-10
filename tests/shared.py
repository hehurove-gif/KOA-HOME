#!/usr/bin/env python3
"""Pruebas de los componentes compartidos de KOA (footer y aparición al scroll) en los 4 sitios.
Plan: docs/PLAN_DE_PRUEBAS_COMPARTIDO.md
Uso:  python3 tests/shared.py [fase1|fase2|todo]      (por defecto: todo)
Variables: KOA_ROOT (carpeta con los repos, def. /home/claude/working), KOA_ESPORTS (def. /home/claude/koa-esports)
Levanta servidores estáticos locales por sitio (los enlaces entre sitios son absolutos a koa-hub.com y no se siguen)."""
import http.server, os, socketserver, sys, threading, re, functools
from playwright.sync_api import sync_playwright

ROOT = os.environ.get("KOA_ROOT", "/home/claude/working")
SITES = {
    "hub":      dict(dir=f"{ROOT}/KOA-HOME/public", page="/index.html", cur="hub"),
    "esports":  dict(dir=os.environ.get("KOA_ESPORTS", "/home/claude/koa-esports"), page="/index.html", cur="esports"),
    "wellness": dict(dir=f"{ROOT}/KOA-Wellness/public", page="/index.html", cur="wellness"),
    "sports":   dict(dir=f"{ROOT}/KOA-XHOCK/_site", page="/index.html", cur="sports"),
}
EXTRA_XHOCK = ["/tickets.html", "/success.html", "/terms.html", "/privacy.html"]
res = []
def check(id_, name, ok, detail=""):
    res.append((id_, name, bool(ok), detail)); print(("PASS" if ok else "FAIL"), id_, name, ("— " + str(detail)) if (detail and not ok) else "")

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve(d, port):
    h = functools.partial(Q, directory=d)
    socketserver.TCPServer.allow_reuse_address = True
    s = socketserver.TCPServer(("127.0.0.1", 0), h)  # puerto libre elegido por el sistema
    threading.Thread(target=s.serve_forever, daemon=True).start(); return s

def open_page(br, port, path, w=1280, h=900, reduced=False, lang=None):
    ctx = br.new_context(locale="es-MX", viewport=dict(width=w, height=h), reduced_motion="reduce" if reduced else "no-preference")
    pg = ctx.new_page(); errs = []; bad = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text and "status of 404" not in m.text else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 and "shared" in r.url else None)
    pg.route(re.compile(r"^https?://(?!127\.0\.0\.1).*"), lambda r: r.abort())  # sin red externa
    pg.goto(f"http://127.0.0.1:{port}{path}", wait_until="load")
    if lang: pg.evaluate("l=>document.documentElement.setAttribute('lang',l)", lang)
    return ctx, pg, errs, bad

def fase1(br, ports):
    sigs = {}
    for k, s in SITES.items():
        if k == "esports": continue  # eSPORTS conserva su footer propio
        ctx, pg, errs, bad = open_page(br, ports[k], s["page"])
        pg.wait_for_selector("footer[data-koa-ready]", timeout=5000)
        pg.locator("footer[data-koa-footer]").scroll_into_view_if_needed(); pg.wait_for_timeout(600)
        ok = pg.evaluate("""()=>{const f=document.querySelector('footer[data-koa-footer]');
          return {n:document.querySelectorAll('footer[data-koa-footer]').length, sites:[...f.querySelectorAll('.koa-footer__site')].map(a=>[a.dataset.site,a.getAttribute('href'),a.getAttribute('aria-current')||'']),
          logos:[...f.querySelectorAll('img')].map(i=>[i.src.split('/').pop(), i.complete&&i.naturalWidth>0]),
          social:[...f.querySelectorAll('.koa-footer__social-row')].map(a=>a.href), credit:f.querySelector('.koa-footer__credit a')?.href}}""")
        check(f"F1-{k}-1", f"{k}: un solo footer compartido", ok["n"] == 1)
        want = {"hub": "https://koa-hub.com/", "esports": "https://koa-hub.com/esports/", "sports": "https://koa-hub.com/Xhock/", "wellness": "https://koa-hub.com/wellness/"}
        got = {d: h for d, h, c in ok["sites"]}
        others = {d: h for d, h in want.items() if d != s["cur"]}
        check(f"F1-{k}-2", f"{k}: enlaza a los otros 3 sitios KOA", all(got.get(d) == h for d, h in others.items()), got)
        check(f"F1-{k}-3", f"{k}: marca su propio sitio con aria-current", [d for d, h, c in ok["sites"] if c == "page"] == [s["cur"]], ok["sites"])
        check(f"F1-{k}-4", f"{k}: los 8 logos cargan", len(ok["logos"]) >= 9 and all(x[1] for x in ok["logos"]), [x for x in ok["logos"] if not x[1]])
        check(f"F1-{k}-5", f"{k}: redes (4) y crédito Hetor", len(ok["social"]) == 4 and ok["credit"] == "https://hetor.dev/", ok)
        check(f"F1-{k}-6", f"{k}: sin errores de consola ni recursos locales rotos", not errs and not bad, (errs[:2], bad[:2]))
        pg.evaluate("document.documentElement.setAttribute('lang','es')"); pg.wait_for_timeout(250)
        sig = pg.evaluate("""()=>{const f=document.querySelector('footer[data-koa-footer]');const c=f.cloneNode(true);
          c.querySelectorAll('.koa-footer__legal,.koa-footer__legal-slot').forEach(e=>e.remove());
          c.querySelectorAll('[aria-current]').forEach(e=>{e.removeAttribute('aria-current')});
          c.querySelectorAll('.koa-footer__site').forEach(a=>{a.setAttribute('href','x');a.querySelector('.koa-footer__site-hint').textContent='';a.querySelector('.koa-footer__site-arrow').textContent=''});
          c.querySelectorAll('img').forEach(i=>i.setAttribute('src',i.src.split('/').pop()));
          c.removeAttribute('data-current');c.querySelectorAll('*').forEach(e=>{e.removeAttribute('data-sk-watched');if(e.getAttribute('class')==='')e.removeAttribute('class')});return c.innerHTML}""")
        sigs[k] = sig
        check(f"F1-{k}-7", f"{k}: sin desborde horizontal a 390px",
              (lambda r: r)(open_page(br, ports[k], s["page"], w=390)[1].evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth+1")))
        css = pg.evaluate("getComputedStyle(document.querySelector('footer[data-koa-footer]')).backgroundColor")
        check(f"F1-{k}-8", f"{k}: footer con fondo oscuro propio", css == "rgb(10, 10, 8)", css)
        ctx.close()
    import difflib
    base = sigs["hub"]; d = {k: next((x for x in difflib.ndiff([base], [v]) if x[0] in "+-"), "")[:0] or (base != v) for k, v in sigs.items()}
    if len(set(sigs.values())) != 1:
        for k, v in sigs.items():
            if v != base:
                i = next(i for i in range(min(len(v), len(base))) if v[i] != base[i]); print("DIFF", k, "hub:", base[max(0,i-60):i+80], "| otro:", v[max(0,i-60):i+80])
    check("F1-iguales", "los 4 footers tienen el mismo marcado", len(set(sigs.values())) == 1)
    # Legales conservados
    ctx, pg, *_ = open_page(br, ports["esports"], "/index.html")
    t = pg.inner_text("footer")
    check("F1-es-propio", "eSPORTS conserva su footer propio (con Ecosistema KOA, cookies y Hetor)", "Ecosistema KOA" in t and "cookies de Google Analytics" in t and "Hetor" in t and pg.locator("footer[data-koa-footer]").count() == 0)
    ctx.close()
    for p in ["/index.html"] + EXTRA_XHOCK:
        ctx, pg, errs, bad = open_page(br, ports["sports"], p); pg.wait_for_selector("footer[data-koa-ready]")
        t = pg.inner_text("footer")
        check(f"F1-legal-xh{p}", f"XHOCK {p}: privacidad y términos en el footer", "Privacy Policy" in t and "Terms" in t and not errs, errs[:2])
        if p == "/index.html":
            check("F1-cookies", "XHOCK conserva 'Cookie settings'", pg.locator("footer [data-cookie-settings]").count() == 1)
        ctx.close()
    ctx, pg, *_ = open_page(br, ports["hub"], "/index.html", lang="en"); pg.wait_for_selector("footer[data-koa-ready]"); pg.wait_for_timeout(200)
    check("F1-en", "el footer sigue el idioma de <html lang> (en)", "follow us" in pg.inner_text("footer").lower(), pg.inner_text("footer")[:80]); ctx.close()
    ctx, pg, *_ = open_page(br, ports["hub"], "/index.html", lang="ja"); pg.wait_for_timeout(200)
    check("F1-ja", "idioma ja", "フォローする" in pg.inner_text("footer")); ctx.close()
    # sin JS: enlaces de respaldo
    ctx = br.new_context(java_script_enabled=False); pg = ctx.new_page(); pg.route(re.compile(r"^https?://(?!127\.0\.0\.1).*"), lambda r: r.abort())
    pg.goto(f"http://127.0.0.1:{ports['hub']}/index.html")
    check("F1-nojs", "sin JS el footer deja los 4 enlaces", pg.locator("footer[data-koa-footer] a[href^='https://koa-hub.com']").count() >= 4); ctx.close()

def scroll_all(pg):
    h = pg.evaluate("document.documentElement.scrollHeight")
    y = 0
    while y < h:
        pg.evaluate("y=>window.scrollTo(0,y)", y); pg.wait_for_timeout(120); y += 350
        h = pg.evaluate("document.documentElement.scrollHeight")
    pg.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)"); pg.wait_for_timeout(900)

def fase2(br, ports):
    pages = [(k, s["page"]) for k, s in SITES.items()] + [("sports", p) for p in EXTRA_XHOCK]
    for k, path in pages:
        tag = f"{k}{path if path != '/index.html' else ''}"
        ctx, pg, errs, bad = open_page(br, ports[k], path)
        own = k == "esports"  # eSPORTS conserva su footer propio: solo se prueba el módulo de scroll
        pg.wait_for_selector("footer.site-footer" if own else "footer[data-koa-ready]"); pg.wait_for_timeout(300)
        check(f"F2-{tag}-1", f"{tag}: módulo de scroll activo y barra de progreso creada",
              pg.evaluate("document.documentElement.classList.contains('koa-scroll-on') && !!document.querySelector('.koa-progress')"))
        FB = ".site-footer [data-koa-reveal]" if own else ".koa-footer__brand,.koa-footer__grid>div,.koa-footer__grid>nav,.koa-footer__bottom"
        if True:
            st = pg.evaluate("""()=>{const b=document.querySelector('.site-footer [data-koa-reveal], .koa-footer__brand');const r=b.getBoundingClientRect();
              return {op:getComputedStyle(b).opacity, below:r.top>innerHeight}}""")
            if st["below"]: check(f"F2-{tag}-2", f"{tag}: el footer espera al scroll (opacity 0)", st["op"] == "0", st)
        scroll_all(pg)
        left = pg.evaluate("[...document.querySelectorAll('[data-koa-reveal]:not(.koa-in)')].map(e=>e.tagName+'.'+e.className).slice(0,5)")
        check(f"F2-{tag}-3", f"{tag}: tras recorrer la página todo [data-koa-reveal] apareció", not left, left)
        if True:
            ops = pg.evaluate("sel=>[...document.querySelectorAll(sel)].map(e=>getComputedStyle(e).opacity)", FB)
            check(f"F2-{tag}-4", f"{tag}: el footer quedó 100% visible", ops and all(o == "1" for o in ops), ops)
        sc = pg.evaluate("(()=>{const m=getComputedStyle(document.querySelector('.koa-progress')).transform;return m==='none'?1:parseFloat(m.split('(')[1])})()")
        check(f"F2-{tag}-5", f"{tag}: la barra de progreso llega al final (scaleX≈1)", abs(sc - 1) < 0.02, sc)
        pg.evaluate("window.scrollTo(0,0)"); pg.wait_for_timeout(400)
        sc0 = pg.evaluate("(()=>{const m=getComputedStyle(document.querySelector('.koa-progress')).transform;return m==='none'?0:parseFloat(m.split('(')[1])})()")
        check(f"F2-{tag}-6", f"{tag}: la barra vuelve a 0 arriba (reversible)", sc0 < 0.02, sc0)
        check(f"F2-{tag}-7", f"{tag}: sin errores de JS", not errs, errs[:2])
        ctx.close()
        # reducir movimiento
        ctx, pg, *_ = open_page(br, ports[k], path, reduced=True); pg.wait_for_selector("footer.site-footer" if own else "footer[data-koa-ready]"); pg.wait_for_timeout(200)
        r = pg.evaluate("""()=>({on:document.documentElement.classList.contains('koa-scroll-on'),
            op:[...document.querySelectorAll('.koa-footer__brand,.koa-footer__bottom,footer.site-footer')].map(e=>getComputedStyle(e).opacity)})""")
        check(f"F2-{tag}-8", f"{tag}: con 'reducir movimiento' no se oculta ni anima nada", (not r["on"]) and all(o == "1" for o in r["op"]), r)
        ctx.close()
    # sin JS: nada oculto
    for k in SITES:
        if k == "esports": continue
        ctx = br.new_context(java_script_enabled=False); pg = ctx.new_page(); pg.route(re.compile(r"^https?://(?!127\.0\.0\.1).*"), lambda r: r.abort())
        pg.goto(f"http://127.0.0.1:{ports[k]}{SITES[k]['page']}")
        n = pg.evaluate("[...document.querySelectorAll('[data-koa-reveal]')].filter(e=>getComputedStyle(e).opacity==='0').length")
        check(f"F2-nojs-{k}", f"{k}: sin JS ningún bloque [data-koa-reveal] queda oculto", n == 0, n); ctx.close()
    # Wellness: la agenda anima
    ctx, pg, *_ = open_page(br, ports["wellness"], "/index.html"); pg.wait_for_selector("footer[data-koa-ready]")
    n = pg.evaluate("document.querySelectorAll('#agenda [data-koa-reveal]').length")
    check("F2-wellness-agenda", "Wellness: la agenda y su CTA tienen aparición al scroll", n == 3, n); ctx.close()
    # idioma: tras cambiar de idioma el footer re-pintado no queda oculto
    ctx, pg, *_ = open_page(br, ports["hub"], "/index.html"); pg.wait_for_selector("footer[data-koa-ready]")
    pg.evaluate("document.documentElement.setAttribute('lang','en')"); pg.wait_for_timeout(300); scroll_all(pg)
    ops = pg.evaluate("[...document.querySelectorAll('.koa-footer__brand,.koa-footer__grid>div,.koa-footer__grid>nav,.koa-footer__bottom')].map(e=>getComputedStyle(e).opacity)")
    check("F2-hub-lang", "HUB: el footer re-pintado al cambiar de idioma sigue visible", all(o == "1" for o in ops), ops); ctx.close()

if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "todo"
    srv = {k: serve(SITES[k]["dir"], 0) for k in SITES}
    ports = {k: srv[k].server_address[1] for k in SITES}
    with sync_playwright() as p:
        br = p.chromium.launch()
        if which in ("fase1", "todo"): fase1(br, ports)
        if which in ("fase2", "todo"): fase2(br, ports)
        br.close()
    bad = [r for r in res if not r[2]]
    print(f"\n{len(res)-len(bad)}/{len(res)} pruebas OK"); sys.exit(1 if bad else 0)

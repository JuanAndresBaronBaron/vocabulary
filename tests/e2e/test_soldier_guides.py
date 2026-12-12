"""Las guías del examen del modo Soldado (guia-examen.html y guia-supervisor.html): cargan sin errores en móvil y
escritorio, sin desbordar a lo ancho, todas sus imágenes existen, los enlaces internos llevan a secciones que existen
y la Zona Soldado enlaza las dos. Van en LAZY de sw.js."""
from __future__ import annotations

import re

import common as C
import test_soldier_mode as T

PAGES = ["guia-examen.html", "guia-supervisor.html"]


def test_guides_load_clean():
    for kind in ("phone", "desk"):
        for pg in PAGES:
            page = C.new_page(kind, now=None)
            try:
                page.goto(C.base_url(page) + "/" + pg, wait_until="load")
                page.evaluate("async () => { document.querySelectorAll('img').forEach(i => { i.loading = 'eager'; }); await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))); }")
                bad = page.evaluate("() => [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src'))")
                assert not bad, (pg, bad)
                assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), (pg, kind, "desborda")
                missing = page.evaluate("() => [...document.querySelectorAll('a[href^=\"#\"]')].map(a => a.getAttribute('href').slice(1)).filter(id => !document.getElementById(id))")
                assert not missing, (pg, missing)
                assert not C.errors(page), C.errors(page)
            finally:
                page.context.close()


def test_guides_are_lazy_and_linked_from_soldier_zone():
    sw = (C.ROOT / "sw.js").read_text(encoding="utf-8")
    ver = re.search(r"const VERSION = (\d+);", sw).group(1)
    lazy = sw.split("const LAZY = [", 1)[1].split("];", 1)[0]
    for f in PAGES + ["guia.css"]:
        assert f'"{f}"' in lazy, f
    for pg in PAGES:
        assert f"guia.css?v={ver}" in (C.ROOT / pg).read_text(encoding="utf-8"), pg
    page = T._page()
    try:
        C.seed(page, T._exam_keys(), "#/soldado")
        hrefs = page.eval_on_selector_all("#sd-guides a", "els => els.map(e => e.getAttribute('href'))")
        assert hrefs == PAGES, hrefs
    finally:
        page.context.close()

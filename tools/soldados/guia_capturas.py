"""Capturas reales de la app para las guías del examen (guia-examen.html y guia-supervisor.html).

    python3 tools/soldados/guia_capturas.py            # escribe img/soldados/guia/*.webp

Usa el servidor y el navegador de las pruebas (tests/e2e/common.py) y la Hoja de mentira de
tests/e2e/test_soldier_mode.py, con preguntas de ejemplo con aspecto real. Los datos son de ejemplo (nombre inventado,
«Batallón de ejemplo»). Rehacerlas cuando cambie el aspecto de la Zona Soldado o del examen."""
from __future__ import annotations

import io
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tests" / "e2e"))

import common as C  # noqa: E402
import test_soldier_mode as T  # noqa: E402
from PIL import Image  # noqa: E402

OUT = ROOT / "img" / "soldados" / "guia"
UNIT = "Batallón de ejemplo"
PROF = {"nombre": "Carlos Andrés Rodríguez Peña", "cedula": "1012345678", "grado": "Soldado profesional"}

# preguntas de ejemplo (las de verdad salen del banco cifrado de la Hoja; aquí solo cuenta el aspecto). Las de A1, que
# son las que salen en las capturas, llevan jerga militar, como los videos y beneficios.html
GRAM = {
    "A1": ("Private Parra ___ on guard duty.", ["is", "are", "am"]),
    "A2": ("We ___ to Cartagena last year.", ["go", "went", "gone"]),
    "B1": ("If it rains, we ___ at the base.", ["stayed", "will stay", "would stayed"]),
    "B2": ("The bridge ___ by the engineers before dawn.", ["had been repaired", "has repairing", "was repair"]),
    "C1": ("Hardly ___ the order when the radio failed.", ["we had received", "had we received", "we received"]),
    "C2": ("Were the convoy ___ earlier, the losses might have been avoided.", ["to have left", "leaving", "left"]),
}
VOC = {
    "A1": [("cuartel", ["barracks", "trench", "helmet", "rifle"], ["/ˈbær.əks/", "/trentʃ/", "/ˈhel.mɪt/", "/ˈraɪ.fəl/"])],
    "A2": [("carretera", ["road", "bridge", "river", "field"], ["/rəʊd/", "/brɪdʒ/", "/ˈrɪv.ə/", "/fiːld/"])],
    "B1": [("advertencia", ["warning", "reward", "border", "harbour"], ["/ˈwɔː.nɪŋ/", "/rɪˈwɔːd/", "/ˈbɔː.də/", "/ˈhɑː.bə/"])],
    "B2": [("suministros", ["supplies", "surveys", "suspects", "sources"], ["/səˈplaɪz/", "/ˈsɜː.veɪz/", "/ˈsʌs.pekts/", "/ˈsɔː.sɪz/"])],
    "C1": [("despliegue", ["deployment", "employment", "enjoyment", "endowment"], ["/dɪˈplɔɪ.mənt/", "/ɪmˈplɔɪ.mənt/", "/ɪnˈdʒɔɪ.mənt/", "/ɪnˈdaʊ.mənt/"])],
    "C2": [("tregua", ["truce", "truss", "trace", "trust"], ["/truːs/", "/trʌs/", "/treɪs/", "/trʌst/"])],
}


def _qs():
    """36 preguntas como las manda la Hoja (sin respuestas): por nivel 3 de gramática y 3 de vocabulario. La buena
    es la opción 1 para que la Hoja de mentira califique igual que en las pruebas."""
    out = []
    for lv in T.LV:
        s, o = GRAM[lv]
        for n in range(3):
            oo = list(o)
            oo[0], oo[1] = oo[1], oo[0]
            out.append({"k": "g", "lv": lv, "s": s, "o": oo})
        es, w, ipa = VOC[lv][0]
        for n in range(3):
            ww, ii = list(w), list(ipa)
            ww[0], ww[1], ii[0], ii[1] = ww[1], ww[0], ii[1], ii[0]
            out.append({"k": "v", "lv": lv, "es": es, "o": ww, "ipa": ii})
    return out


class Sheet(T._Sheet):
    def __call__(self, route):
        req = route.request
        if req.method == "POST":
            d = json.loads(req.post_data)
            if d.get("action") == "start" and d.get("clave") == "GOODKE" and not any(a["ced"] == d["cedula"] and a["lang"] == d["idioma"] for a in self.att.values()):
                self.used.add("GOODKE")
                i = "VC-7K3QH-M9XPA"
                self.att[i] = {"ced": d["cedula"], "lang": d["idioma"]}
                self.posts.append(d)
                return route.fulfill(status=200, content_type="application/json",
                                     body=json.dumps({"ok": True, "id": i, "left": 30 * 60e3, "qs": _qs()}))
        return super().__call__(route)


def _save(page, name, sel=None, clip_h=None, last_h=None):
    """Captura del teléfono (390 px de ancho, ×2) a webp."""
    C.settle(page, 400)
    page.evaluate("() => { const t = document.querySelector('.toast, #toast'); if (t) t.remove(); }")
    if sel:
        png = page.locator(sel).screenshot(animations="disabled")
    else:
        png = page.screenshot(full_page=False, animations="disabled")
    im = Image.open(io.BytesIO(png)).convert("RGB")
    if clip_h:
        im = im.crop((0, 0, im.width, min(im.height, clip_h * 2)))
    if last_h:
        im = im.crop((0, max(0, im.height - last_h * 2), im.width, im.height))
    OUT.mkdir(parents=True, exist_ok=True)
    im.save(OUT / f"{name}.webp", "WEBP", quality=82, method=6)
    print(name, im.size)


def _page(fake):
    page = T._page(fake=fake)
    page.context.route("**/data/soldados/codes.json", lambda r: r.fulfill(
        status=200, content_type="application/json",
        body=json.dumps({"v": 1, "salt": T.SALT, "iter": T.ITER, "codes": {T._h(T.GOOD): UNIT}})))
    return page


def _open(page, keys, hash):
    C.seed(page, keys, "#/")
    page.evaluate("() => sessionStorage.setItem('vocab:site', 'soldados')")
    page.goto(C.base_url(page) + "/?sitio=soldados#/" + hash, wait_until="domcontentloaded")
    C.settle(page, 600)


def _keys(lessons=10, prof=True, ex=None):
    s = {"c": T.GOOD, "u": UNIT, "at": 1}
    if prof:
        s["p"] = dict(PROF)
    if ex:
        s["ex"] = ex
    return T._keys(soldier=s, lessons=lessons)


def _top(page):
    page.evaluate("() => window.scrollTo(0, 0)")


def main():
    fake = Sheet()
    page = _page(fake)
    try:
        # 1. sin el modo: el código de unidad
        C.seed(page, T._keys(), "#/")
        page.evaluate("() => sessionStorage.setItem('vocab:site', 'soldados')")
        page.goto(C.base_url(page) + "/?sitio=soldados#/soldado?c=ABCDE23456", wait_until="domcontentloaded")
        C.settle(page, 600)
        _save(page, "01-codigo", clip_h=560)

        # 2. faltan lecciones
        _open(page, _keys(lessons=6), "soldado")
        _save(page, "02-faltan-lecciones", '[data-lang-card="english"]')
        # 3. faltan datos y el formulario
        _open(page, _keys(prof=False), "soldado")
        _save(page, "03-datos", "#sd-ph + .card")
        # 4. listo: Zona Soldado
        _open(page, _keys(), "soldado")
        _top(page)
        _save(page, "04-zona-soldado", clip_h=520)
        # 5. antes de empezar, con la clave
        page.click('[data-ask="english"]')
        page.fill('.sd-rules [data-key]', "7HQ4KM")
        page.evaluate("() => document.activeElement && document.activeElement.blur()")
        _save(page, "05-antes-de-empezar", '[data-lang-card="english"]')
        # 6. clave ya usada
        page.fill('.sd-rules [data-key]', "USED00")
        page.click('[data-go="english"]')
        page.wait_for_function("document.querySelector('.sd-rules [data-msg]').textContent.includes('ya se usó')")
        page.evaluate("() => document.activeElement && document.activeElement.blur()")
        _save(page, "06-clave-usada", '.sd-rules', last_h=200)
        # 7. el examen
        page.fill('.sd-rules [data-key]', "GOODKE")
        page.click('[data-go="english"]')
        page.wait_for_selector("#sd-exam")
        _save(page, "07-pregunta-gramatica-jerga", clip_h=470)
        for i in range(3):
            page.wait_for_function(f"() => JSON.parse(localStorage.getItem('soldier')).cur.ans.length === {i}")
            page.click('#sd-exam [data-o="1"]')
        page.wait_for_function("() => JSON.parse(localStorage.getItem('soldier')).cur.ans.length === 3")
        page.clock.fast_forward(4 * 60 * 1000 + 12000)
        C.settle(page, 1200)
        _save(page, "08-pregunta-vocabulario-jerga", clip_h=600)
        # el resto: bien hasta B1, en B2 la mitad
        for i in range(3, 36):
            page.wait_for_function(f"() => (JSON.parse(localStorage.getItem('soldier')).cur || {{ans: []}}).ans.length === {i} && !!document.querySelector('#sd-exam [data-o]')")
            page.click(f'#sd-exam [data-o="{1 if i < 18 or (18 <= i < 24 and i % 6 < 3) else 0}"]')
            if i == 20:
                page.clock.fast_forward(14 * 60 * 1000)
        page.wait_for_selector("#sd-review")
        # vuelve a la 30 sin contestarla para que la revisión enseñe una en gris
        page.click('#sd-review [data-p="29"]')
        page.wait_for_selector("#sd-exam")
        page.evaluate("""() => { const s = JSON.parse(localStorage.getItem('soldier')); s.cur.ans[29] = null; s.cur.pos = s.cur.qs.length;
          localStorage.setItem('soldier', JSON.stringify(s)); }""")
        C.goto(page, "#/soldado/examen", reload=True)
        page.wait_for_selector("#sd-review")
        _save(page, "08b-revision", clip_h=760)
        page.click('#sd-review [data-p="29"]')
        page.wait_for_selector("#sd-exam")
        page.click('#sd-exam [data-o="0"]')
        page.wait_for_selector("#sd-review")
        page.click("#sd-submit")
        page.wait_for_selector("#sd-res", timeout=8000)
        _save(page, "09-resultado", clip_h=760)
        # 10. el certificado (la imagen JPEG que va dentro del PDF)
        e = T._rec(page)["ex"]["english"][0]
        b64 = page.evaluate("""async id => { const e = vocabSoldier.exams('english').find(x => x.id === id);
          const b = await vocabSoldier.certPdf('english', e); const u = new Uint8Array(await b.arrayBuffer());
          let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }""", e["id"])
        import base64
        pdf = base64.b64decode(b64)
        m = re.search(rb"/DCTDecode /Length (\d+) >>\nstream\n", pdf)
        jpg = pdf[m.end(): m.end() + int(m.group(1))]
        im = Image.open(io.BytesIO(jpg)).convert("RGB")
        im.thumbnail((1400, 1400))
        im.save(OUT / "10-certificado.webp", "WEBP", quality=84, method=6)
        print("10-certificado", im.size)
        # 11. la tarjeta después del examen
        C.goto(page, "#/soldado")
        _save(page, "11-despues", '[data-lang-card="english"]')
        verify = page.evaluate("id => vocabSoldier.verifyUrl('english', vocabSoldier.exams('english').find(x => x.id === id))", e["id"])
    finally:
        page.context.close()

    # 12. sin internet: el examen terminado espera para entregarse
    fake = Sheet()
    page = _page(fake)
    try:
        _open(page, _keys(), "soldado")
        T._begin(page, "GOODKE")
        page.wait_for_selector("#sd-exam")
        for i in range(5):
            page.wait_for_function(f"() => JSON.parse(localStorage.getItem('soldier')).cur.ans.length === {i}")
            page.click('#sd-exam [data-o="1"]')
        fake.down = True
        page.clock.fast_forward(31 * 60 * 1000)
        page.wait_for_selector("#sd-pending", timeout=10000)
        _save(page, "12-sin-internet", clip_h=520)
    finally:
        page.context.close()

    # 13. la página del QR
    page = C.new_page("phone", soldier=None)
    try:
        cfg = json.loads((ROOT / "data" / "soldados" / "config.json").read_text(encoding="utf-8"))
        cfg["sheetUrl"] = T.SHEET
        page.context.route("**/data/soldados/config.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(cfg)))
        found = {"ok": True, "found": True, "nombre": PROF["nombre"], "cedula": "•••5678", "grado": PROF["grado"], "unidad": UNIT,
                 "idioma": "Inglés", "nivel": "B1", "fecha": re.search(r"[?&]d=([\d-]+)", verify).group(1), "estado": "Válido"}
        page.context.route(T.SHEET + "*", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(found)))
        page.goto(C.base_url(page) + "/verificar.html?" + verify.split("?", 1)[1], wait_until="domcontentloaded")
        page.wait_for_function("document.getElementById('state').textContent.includes('válido')")
        _save(page, "13-verificar", clip_h=640)
        page.goto(C.base_url(page) + "/verificar.html", wait_until="domcontentloaded")
        page.fill("#code", "vc-7k3qh-m9xpa")
        C.settle(page, 300)
        _save(page, "14-verificar-numero", clip_h=420)
    finally:
        page.context.close()
    C.close_all()


if __name__ == "__main__":
    main()

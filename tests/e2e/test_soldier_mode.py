"""El modo Soldado y la certificación (js/soldier.js, data/soldados/, verificar.html).

- Sin código: ni danés en el menú (y un "lang" danés guardado vuelve al inglés), ni jergas ni deportes de combate en la
  hoja de temas, ni la sección de juegos de soldados (tampoco por enlace directo); #/soldado pide el código.
- ?sitio=soldados: colores y fila «¿Eres soldado?» en Hoy, sin abrir nada.
- El código (de una lista de prueba, mismo PBKDF2 que tools/soldados/codes.py): uno malo se rechaza; uno bueno, tras la
  Puerta, abre el danés y lo de soldados. Uno quitado de la lista apaga el modo al arrancar.
- El examen lo pone y lo califica la Hoja (aquí, una Hoja de mentira en Python: _Sheet): lecciones y datos que pide la
  app, clave del supervisor (mala, usada), preguntas sin respuestas, nota de la Hoja, un solo intento, certificado PDF,
  entrega al acabarse el tiempo y entrega pendiente sin conexión. El script de verdad se prueba en
  tests/soldados/apps_script_test.js."""
from __future__ import annotations

import hashlib
import json

import common as C

SALT, ITER = "test-salt", 1000
GOOD, OTHER = "ABCDE-23456", "ZZZZZ-99999"
SHEET = "https://sheet.example.test/exec"
LV = ["A1", "A2", "B1", "B2", "C1", "C2"]


def _h(code):
    n = "".join(c for c in code.upper() if c.isalnum())
    return hashlib.pbkdf2_hmac("sha256", n.encode(), SALT.encode(), ITER, 32).hex()


class _Sheet:
    """La app web de la Hoja, de mentira: clave GOODKE (una vez) y USED00 (ya usada); 36 preguntas cuya respuesta buena
    es siempre la opción 1; califica como el Apps Script (4 de 6 por nivel, seguidos desde A1)."""

    def __init__(self):
        self.posts, self.used, self.att, self.down = [], {"USED00"}, {}, False

    def __call__(self, route):
        req = route.request
        if req.method != "POST":
            return route.fulfill(status=200, content_type="application/json", body='{"ok":true,"found":false}')
        if self.down:
            return route.abort()
        d = json.loads(req.post_data)
        self.posts.append(d)
        out = {"ok": False, "why": "accion"}
        if d["action"] == "start":
            if any(a["ced"] == d["cedula"] and a["lang"] == d["idioma"] for a in self.att.values()):
                out = {"ok": False, "why": "wait", "next": 1e13}
            elif d["clave"] in self.used:
                out = {"ok": False, "why": "usada"}
            elif d["clave"] != "GOODKE":
                out = {"ok": False, "why": "clave"}
            else:
                self.used.add(d["clave"])
                i = f"VC-TEST{len(self.att)}-ABCDE"
                self.att[i] = {"ced": d["cedula"], "lang": d["idioma"]}
                qs = [{"k": "g", "lv": lv, "s": f"I ___ {lv}-{n}.", "o": ["is", "am", "are"]} if n < 3 else
                      {"k": "v", "lv": lv, "es": f"palabra {lv}{n}", "o": ["w0", "w1", "w2", "w3"], "ipa": ["/a/", "/b/", "/c/", "/d/"]}
                      for lv in LV for n in range(6)]
                out = {"ok": True, "id": i, "left": 30 * 60e3, "qs": qs}
        elif d["action"] == "submit":
            det = {lv: [0, 6] for lv in LV}
            for k, a in enumerate(d["ans"]):
                if a == 1:
                    det[LV[k // 6]][0] += 1
            lv = ""
            for x in LV:
                if det[x][0] >= 4:
                    lv = x
                else:
                    break
            out = {"ok": True, "id": d["id"], "lv": lv, "right": sum(v[0] for v in det.values()), "tot": 36, "det": det,
                   "estado": "Válido", "n": 1, "at": 1773219600000}
        route.fulfill(status=200, content_type="application/json", body=json.dumps(out))


def _page(codes=(GOOD,), sheet=SHEET, fake=None, **kw):
    """Página sin el atajo de las pruebas: el modo lo decide la partida. codes.json y config.json de prueba; la Hoja
    es fake (un _Sheet)."""
    page = C.new_page("phone", soldier=None, **kw)
    body = json.dumps({"v": 1, "salt": SALT, "iter": ITER, "codes": {_h(c): "Batallón de prueba" for c in codes}})
    page.context.route("**/data/soldados/codes.json", lambda r: r.fulfill(status=200, content_type="application/json", body=body))
    cfg = json.loads((C.ROOT / "data" / "soldados" / "config.json").read_text(encoding="utf-8"))
    cfg["sheetUrl"] = sheet
    page.context.route("**/data/soldados/config.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(cfg)))
    page.context.route(SHEET + "*", fake or _Sheet())
    return page


def _keys(soldier=None, lang="english", lessons=0, topic=None):
    k = C.seed_data()
    k["lang"] = lang
    if topic:
        k["games:topic"] = topic
    if soldier is not None:
        k["soldier"] = soldier
    if lessons:
        k["map:english"] = {f"L{i}": 3 for i in range(lessons)}
    return k


def _exam_keys(lessons=10, prof=True):
    s = {"c": GOOD, "u": "Batallón de prueba", "at": 1}
    if prof:
        s["p"] = {"nombre": "Juan Pérez Gómez", "cedula": "1012345678", "grado": "Soldado profesional"}
    return _keys(soldier=s, lessons=lessons)


def _gate_open(page):
    page.evaluate("() => sessionStorage.setItem('vocab:gate', String(Date.now() + 4 * 60e3))")


def _rec(page):
    return json.loads(C.storage(page).get("soldier") or "{}")


def _begin(page, key="GOODKE"):
    page.click('[data-ask="english"]')
    page.fill('.sd-rules [data-key]', key)
    page.click('[data-go="english"]')


def test_without_code_soldier_things_do_not_exist():
    page = _page()
    try:
        C.seed(page, _keys(lang="dansk", topic="militar"))
        assert page.evaluate("lang") == "english", "un danés guardado vuelve al inglés sin el modo Soldado"
        page.evaluate("renderLangs()")
        langs = page.eval_on_selector_all("#lang-m [data-lang]", "els => els.map(e => e.dataset.lang)")
        assert "dansk" not in langs and "english" in langs, langs
        C.goto(page, "#/juegos")
        assert not page.query_selector('.gm-grp[data-sec="soldados"]'), "sin código no hay sección de soldados"
        assert page.evaluate("document.querySelectorAll('#gm-cards .gm-card[data-g=\"soldados\"], #gm-cards .gm-card[data-g=\"cuartel\"]').length") == 0
        C.goto(page, "#/juegos/cuartel")
        assert C.current_hash(page) == "juegos", C.current_hash(page)
        C.goto(page, "#/soldado")
        assert page.query_selector("#sd-code"), "#/soldado pide el código"
        assert not page.query_selector('#app [data-slot="soldado"]')
        assert not C.errors(page), C.errors(page)
    finally:
        page.context.close()


def test_topic_sheet_hides_jargons_without_code():
    page = _page()
    try:
        C.seed(page, _keys(), "#/juegos")
        page.evaluate("vocabGames.openTopics()")
        page.wait_for_selector("#gm-tp-s[open]")
        txt = page.inner_text("#gm-tp-s")
        assert "Jergas de oficios" not in txt and "Deportes de combate" not in txt and "Muay Thai" not in txt, txt[:400]
        assert "Animales" in txt
    finally:
        page.context.close()


def test_site_soldados_changes_look_only():
    page = _page()
    try:
        C.seed(page, _keys())
        page.goto(C.base_url(page) + "/?sitio=soldados#/", wait_until="domcontentloaded")
        C.settle(page, 800)
        assert page.evaluate("document.documentElement.dataset.site") == "soldados"
        assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--brand-fill').trim().toLowerCase()") == "#1d6b63"
        assert page.query_selector('#app [data-slot="soldado"]'), "fila «¿Eres soldado?» en Hoy"
        assert "Eres soldado" in page.inner_text('#app [data-slot="soldado"]')
        assert page.evaluate("soldierOn()") is False
        assert not C.errors(page), C.errors(page)
    finally:
        page.context.close()


def test_activation_with_unit_code():
    page = _page()
    try:
        C.seed(page, _keys(), "#/soldado")
        _gate_open(page)
        page.fill("#sd-code", OTHER)
        page.click("#sd-go")
        page.wait_for_function("document.getElementById('sd-msg').textContent.includes('no es válido')")
        assert page.evaluate("soldierOn()") is False
        page.fill("#sd-code", GOOD.lower().replace("-", ""))
        assert page.input_value("#sd-code") == GOOD
        page.click("#sd-go")
        page.wait_for_selector("#sd-main", timeout=8000)
        r = _rec(page)
        assert r["c"] == GOOD and r["u"] == "Batallón de prueba" and "off" not in r, r
        langs = page.eval_on_selector_all("#lang-m [data-lang]", "els => els.map(e => e.dataset.lang)")
        assert "dansk" in langs, langs
        assert "soldier" in C.export(page)["keys"], "va con la partida (Google Drive)"
        C.goto(page, "#/juegos")
        assert page.query_selector('.gm-grp[data-sec="soldados"]')
        C.goto(page, "#/")
        assert page.query_selector('#app [data-slot="soldado"]')
        assert not C.errors(page), C.errors(page)
    finally:
        page.context.close()


def test_activation_link_prefills_code():
    page = _page()
    try:
        C.seed(page, _keys(), "#/soldado?c=" + GOOD.replace("-", ""))
        assert page.input_value("#sd-code") == GOOD
    finally:
        page.context.close()


def test_revoked_code_switches_off():
    page = _page(codes=(GOOD,))
    try:
        C.seed(page, _keys(soldier={"c": OTHER, "u": "Vieja", "at": 1}, lang="dansk"))
        # (el código se comprueba 1,5 s después de arrancar)
        page.wait_for_function("() => soldierOn() === false", timeout=8000)
        page.wait_for_function("() => lang === 'english'", timeout=4000)
        assert _rec(page)["off"] == "revoked"
    finally:
        page.context.close()


def test_exam_needs_lessons_and_profile():
    page = _page()
    try:
        C.seed(page, _exam_keys(lessons=4), "#/soldado")
        card = page.inner_text('[data-lang-card="english"]')
        assert "6 lecciones más" in card, card
        assert not page.query_selector('[data-ask="english"]')
        C.seed(page, _exam_keys(lessons=12, prof=False), "#/soldado")
        assert "Completa tus datos" in page.inner_text('[data-lang-card="english"]')
        page.fill("#sd-nm", "Andrés Felipe Ruiz")
        page.fill("#sd-cc", "10.123.456x")
        assert page.input_value("#sd-cc") == "10123456"
        page.select_option("#sd-gr", "Cabo tercero")
        page.wait_for_selector('[data-ask="english"]')
        assert _rec(page)["p"] == {"nombre": "Andrés Felipe Ruiz", "cedula": "10123456", "grado": "Cabo tercero"}
    finally:
        page.context.close()


def test_no_sheet_no_exam():
    page = _page(sheet="")
    try:
        C.seed(page, _exam_keys(), "#/soldado")
        assert "active su registro" in page.inner_text('[data-lang-card="english"]')
        assert not page.query_selector('[data-ask="english"]')
    finally:
        page.context.close()


def test_exam_supervisor_key_level_and_pdf():
    fake = _Sheet()
    page = _page(fake=fake)
    try:
        C.seed(page, _exam_keys(), "#/soldado")
        _begin(page, "NOPE00")
        page.wait_for_function("document.querySelector('.sd-rules [data-msg]').textContent.includes('no existe')")
        page.fill('.sd-rules [data-key]', "used00")
        assert page.input_value('.sd-rules [data-key]') == "USED00"
        page.click('[data-go="english"]')
        page.wait_for_function("document.querySelector('.sd-rules [data-msg]').textContent.includes('ya se usó')")
        assert "cur" not in _rec(page)
        page.fill('.sd-rules [data-key]', "GOODKE")
        page.click('[data-go="english"]')
        page.wait_for_selector("#sd-exam")
        cur = _rec(page)["cur"]
        assert len(cur["qs"]) == 36 and all("a" not in q for q in cur["qs"]), "las respuestas no llegan al aparato"
        st = fake.posts[-1]
        assert st["action"] == "start" and st["cedula"] == "1012345678" and st["idioma"] == "en" and st["unidad"] == "Batallón de prueba", st
        # bien hasta B1; en B2 solo 3 de 6
        for i in range(36):
            page.wait_for_function(f"() => (JSON.parse(localStorage.getItem('soldier')).cur || {{ans: []}}).ans.length === {i} && !!document.querySelector('#sd-exam [data-o]')")
            page.click(f'#sd-exam [data-o="{1 if i < 18 or (18 <= i < 24 and i % 6 < 3) else 0}"]')
            if i == 1:   # volver atrás, cambiar la segunda y dejarla como estaba: no se entrega nada aún
                page.click('#sd-exam [data-nav="prev"]')
                page.wait_for_selector('#sd-exam [data-o="1"].sel')
                page.click('#sd-exam [data-o="2"]')
                page.wait_for_function("() => JSON.parse(localStorage.getItem('soldier')).cur.ans[1] === 2")
                page.click('#sd-exam [data-nav="prev"]')
                page.click('#sd-exam [data-o="1"]')
                page.wait_for_function("() => JSON.parse(localStorage.getItem('soldier')).cur.ans[1] === 1 && !!document.querySelector('#sd-exam [data-nav=\"prev\"]:not([disabled])')")
                assert "Pregunta 3 de 36" in page.inner_text("#sd-exam")
        # tras la última sale la revisión; no se entrega hasta pulsar «Entregar examen»
        page.wait_for_selector("#sd-review")
        assert page.locator("#sd-review .sd-gn.on").count() == 36 and fake.posts[-1]["action"] == "start"
        page.click("#sd-submit")
        page.wait_for_selector("#sd-res", timeout=8000)
        sub = fake.posts[-1]
        assert sub["action"] == "submit" and sub["id"] == cur["id"] and len(sub["ans"]) == 36, sub
        assert "B1" in page.inner_text("#sd-res")
        r = _rec(page)
        e = r["ex"]["english"][0]
        assert "cur" not in r and e["lv"] == "B1" and e["ok"] == 21 and e["estado"] == "Válido", e
        C.goto(page, "#/soldado")
        card = page.inner_text('[data-lang-card="english"]')
        assert "próximo examen se abre" in card and not page.query_selector('[data-ask="english"]'), card
        info = page.evaluate("""async id => { const e = vocabSoldier.exams('english').find(x => x.id === id);
          const b = await vocabSoldier.certPdf('english', e); const t = new TextDecoder('latin1').decode(new Uint8Array(await b.arrayBuffer()));
          return {size: b.size, head: t.slice(0, 8), tail: t.slice(-6), img: t.includes('/DCTDecode'), url: vocabSoldier.verifyUrl('english', e)}; }""", e["id"])
        assert info["head"].startswith("%PDF-1.4") and info["tail"].strip().endswith("%%EOF") and info["img"] and info["size"] > 30000, info
        assert "verificar.html?id=" + e["id"] in info["url"] and "n=B1" in info["url"], info["url"]
        assert not C.errors(page), C.errors(page)
    finally:
        page.context.close()


def test_sheet_says_wait():
    fake = _Sheet()
    fake.att["VC-OLD"] = {"ced": "1012345678", "lang": "en"}
    page = _page(fake=fake)
    try:
        C.seed(page, _exam_keys(), "#/soldado")
        _begin(page)
        page.wait_for_function("document.querySelector('.sd-rules [data-msg]').textContent.includes('un intento cada mes')")
        assert _rec(page)["wait"]["english"] == 1e13
    finally:
        page.context.close()


def test_time_runs_out_and_offline_delivery_waits():
    fake = _Sheet()
    page = _page(fake=fake)
    try:
        C.seed(page, _exam_keys(), "#/soldado")
        _begin(page)
        page.wait_for_selector("#sd-exam")
        for i in range(3):
            page.wait_for_function(f"() => JSON.parse(localStorage.getItem('soldier')).cur.ans.length === {i}")
            page.click('#sd-exam [data-o="1"]')
        C.goto(page, "#/")
        fake.down = True
        page.clock.fast_forward(31 * 60 * 1000)
        C.goto(page, "#/soldado")
        page.wait_for_function("() => { const c = JSON.parse(localStorage.getItem('soldier')).cur; return c && c.done > 0; }", timeout=8000)
        page.wait_for_function("() => document.querySelector('[data-lang-card=\"english\"]') && document.querySelector('[data-lang-card=\"english\"]').textContent.includes('falta entregarlo')", timeout=8000)
        fake.down = False
        page.click('[data-send]')
        page.wait_for_selector("#sd-res", timeout=8000)
        r = _rec(page)
        assert "cur" not in r and r["ex"]["english"][0]["ok"] == 3 and fake.posts[-1]["ans"] == [1, 1, 1], fake.posts[-1]
    finally:
        page.context.close()


def test_exam_review_shows_unanswered_and_waits():
    fake = _Sheet()
    page = _page(fake=fake)
    try:
        C.seed(page, _exam_keys(), "#/soldado")
        _begin(page)
        page.wait_for_selector("#sd-exam")
        page.click('#sd-exam [data-o="1"]')
        page.wait_for_function("() => JSON.parse(localStorage.getItem('soldier')).cur.ans.length === 1")
        page.click('#sd-exam [data-nav="next"]')   # se salta la 2
        page.wait_for_function("() => document.querySelector('#sd-exam').textContent.includes('Pregunta 3 de 36')")
        page.click('#sd-exam [data-nav="rev"]')
        page.wait_for_selector("#sd-review")
        assert "faltan 35 preguntas" in page.inner_text("#sd-review") and page.locator("#sd-review .sd-gn.on").count() == 1
        page.click('#sd-review [data-p="1"]')
        page.wait_for_function("() => document.querySelector('#sd-exam').textContent.includes('Pregunta 2 de 36')")
        page.click('#sd-exam [data-o="0"]')
        page.wait_for_function("() => document.querySelector('#sd-exam').textContent.includes('Pregunta 3 de 36')")
        assert fake.posts[-1]["action"] == "start"
        page.click('#sd-exam [data-nav="rev"]')
        page.click("#sd-submit")
        page.wait_for_selector("#sd-res", timeout=8000)
        sub = fake.posts[-1]
        assert sub["action"] == "submit" and sub["ans"] == [1, 0], sub
    finally:
        page.context.close()


def test_verify_page_by_typed_number():
    page = C.new_page("phone", soldier=None)
    page.context.route("**/data/soldados/config.json", lambda r: r.fulfill(status=200, content_type="application/json", body='{"sheetUrl": "https://sheet.example/exec"}'))
    page.context.route("https://sheet.example/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"},
        body=json.dumps({"found": "VC-ABCDE-23456" in r.request.url, "nombre": "Guiorgi Parra Puerta", "cedula": "****5678", "nivel": "B1", "idioma": "Inglés", "fecha": "2026-03-11", "estado": "Válido"})))
    try:
        page.goto(C.base_url(page) + "/verificar.html", wait_until="domcontentloaded")
        assert page.is_visible("#code") and not page.is_visible("#state")
        page.fill("#code", "vc abcde 23456")
        page.click("#ask button")
        page.wait_for_function("() => document.getElementById('state').textContent.includes('válido')")
        assert page.input_value("#code") == "VC-ABCDE-23456" and "Guiorgi Parra Puerta" in page.inner_text("#data")
        page.fill("#code", "VC-ZZZZZ-99999")
        page.click("#ask button")
        page.wait_for_function("() => document.getElementById('state').textContent.includes('no está en el registro')")
    finally:
        page.context.close()


def test_verify_page_without_sheet():
    page = C.new_page("phone", soldier=None)
    page.context.route("**/data/soldados/config.json", lambda r: r.fulfill(status=200, content_type="application/json", body='{"sheetUrl": ""}'))
    try:
        page.goto(C.base_url(page) + "/verificar.html?id=VC-ABCDE-23456&n=B1&l=en&d=2026-03-11", wait_until="domcontentloaded")
        page.wait_for_function("() => !document.getElementById('state').textContent.includes('Comprobando')")
        assert "no está configurada" in page.inner_text("#state")
        assert "Inglés" in page.inner_text("#data") and "B1" in page.inner_text("#data")
    finally:
        page.context.close()


def test_save_merge_keeps_every_exam():
    page = C.new_page("phone")
    try:
        C.seed(page)
        out = page.evaluate("""() => {
          const a = {c: 'X', p: {nombre: 'A'}, ex: {english: [{id: 'VC-1', at: 1, sent: 0}]}, cur: {lang: 'français', id: 'VC-3', at: 5}};
          const b = {c: 'X', ex: {english: [{id: 'VC-1', at: 1, sent: 9}, {id: 'VC-2', at: 3}], 'français': [{id: 'VC-3', at: 5}]}};
          const m = vocabSave.merge({soldier: JSON.stringify(a)}, {soldier: JSON.stringify(b)});
          return JSON.parse(m.soldier); }""")
        assert [x["id"] for x in out["ex"]["english"]] == ["VC-1", "VC-2"] and out["ex"]["english"][0]["sent"] == 9, out
        assert "cur" not in out, "un examen que ya está corregido en el otro aparato no sigue a medias"
    finally:
        page.context.close()

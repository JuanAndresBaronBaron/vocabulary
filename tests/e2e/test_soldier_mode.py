"""El modo Soldado y la certificación (js/soldier.js, data/soldados/, verificar.html).

- Sin código: ni danés en el menú (y un "lang" danés guardado vuelve al inglés), ni jergas ni deportes de combate en la
  hoja de temas, ni la sección de juegos de soldados (tampoco por enlace directo); #/soldado pide el código.
- ?sitio=soldados: colores y fila «¿Eres soldado?» en Hoy, sin abrir nada.
- El código (de una lista de prueba, mismo PBKDF2 que tools/soldados/codes.py): uno malo se rechaza; uno bueno, tras la
  Puerta, abre el danés y lo de soldados. Uno quitado de la lista apaga el modo al arrancar.
- El examen: lecciones y datos que piden, un solo intento (luego espera 30 días), nivel por niveles aprobados seguidos,
  envío a la Hoja (POST capturado), certificado PDF y examen que se corrige solo al acabarse el tiempo."""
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


def _page(codes=(GOOD,), sheet=SHEET, posts=None, **kw):
    """Página sin el atajo de las pruebas: el modo lo decide la partida. codes.json y config.json de prueba; los POST a
    la Hoja se guardan en posts."""
    page = C.new_page("phone", soldier=None, **kw)
    body = json.dumps({"v": 1, "salt": SALT, "iter": ITER, "codes": {_h(c): "Batallón de prueba" for c in codes}})
    page.context.route("**/data/soldados/codes.json", lambda r: r.fulfill(status=200, content_type="application/json", body=body))
    cfg = json.loads((C.ROOT / "data" / "soldados" / "config.json").read_text(encoding="utf-8"))
    cfg["sheetUrl"] = sheet
    page.context.route("**/data/soldados/config.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(cfg)))

    def _sheet(r):
        if posts is not None and r.request.method == "POST":
            posts.append(json.loads(r.request.post_data))
        r.fulfill(status=200, content_type="application/json", body='{"ok":true}')
    page.context.route(SHEET + "*", _sheet)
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


def _gate_open(page):
    page.evaluate("() => sessionStorage.setItem('vocab:gate', String(Date.now() + 4 * 60e3))")


def _rec(page):
    return json.loads(C.storage(page).get("soldier") or "{}")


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


def _exam_keys(lessons=10, prof=True):
    s = {"c": GOOD, "u": "Batallón de prueba", "at": 1}
    if prof:
        s["p"] = {"nombre": "Juan Pérez Gómez", "cedula": "1012345678", "grado": "Soldado profesional"}
    return _keys(soldier=s, lessons=lessons)


def test_exam_needs_lessons_and_profile():
    page = _page()
    try:
        C.seed(page, _exam_keys(lessons=4), "#/soldado")
        card = page.inner_text('[data-lang-card="english"]')
        assert "6 lecciones más" in card, card
        assert not page.query_selector('[data-ask="english"]')
        C.seed(page, _exam_keys(lessons=12, prof=False), "#/soldado")
        assert "Completa tus datos" in page.inner_text('[data-lang-card="english"]')
        page.fill("#sd-nm", "Ana María Ruiz")
        page.fill("#sd-cc", "10.123.456x")
        assert page.input_value("#sd-cc") == "10123456"
        page.select_option("#sd-gr", "Cabo tercero")
        page.wait_for_selector('[data-ask="english"]')
        assert _rec(page)["p"] == {"nombre": "Ana María Ruiz", "cedula": "10123456", "grado": "Cabo tercero"}
    finally:
        page.context.close()


def test_exam_one_attempt_level_sheet_and_pdf():
    posts = []
    page = _page(posts=posts)
    try:
        C.seed(page, _exam_keys(), "#/soldado")
        page.click('[data-ask="english"]')
        page.click('[data-go="english"]')
        page.wait_for_selector("#sd-exam")
        cur = _rec(page)["cur"]
        assert len(cur["qs"]) == 36 and [q["lv"] for q in cur["qs"]] == [lv for lv in LV for _ in range(6)]
        assert all(0 <= q["a"] < len(q["o"]) for q in cur["qs"])
        # B1: todo bien hasta B1; en B2 solo 3 de 6 (no llega a 4)
        for i, q in enumerate(cur["qs"]):
            good = LV.index(q["lv"]) <= 2 or (q["lv"] == "B2" and i % 6 < 3)
            pick = q["a"] if good else (q["a"] + 1) % len(q["o"])
            page.wait_for_function(f"() => (JSON.parse(localStorage.getItem('soldier')).cur || {{ans: []}}).ans.length === {i} && !!document.querySelector('#sd-exam [data-o]')")
            page.click(f'#sd-exam [data-o="{pick}"]')
        page.wait_for_selector("#sd-res", timeout=8000)
        assert "B1" in page.inner_text("#sd-big") if page.query_selector("#sd-big") else "B1" in page.inner_text("#sd-res")
        r = _rec(page)
        e = r["ex"]["english"][0]
        assert "cur" not in r and e["lv"] == "B1" and e["ok"] == 21 and e["tot"] == 36, e
        page.wait_for_function("() => (JSON.parse(localStorage.getItem('soldier')).ex.english[0].sent || 0) > 0", timeout=8000)
        assert posts and posts[0]["id"] == e["id"] and posts[0]["nivel"] == "B1" and posts[0]["cedula"] == "1012345678", posts
        assert posts[0]["idioma"] == "Inglés" and posts[0]["unidad"] == "Batallón de prueba"
        # un solo intento: el siguiente, en 30 días
        C.goto(page, "#/soldado")
        card = page.inner_text('[data-lang-card="english"]')
        assert "próximo examen se abre" in card and not page.query_selector('[data-ask="english"]'), card
        assert page.evaluate("vocabSoldier.canTake('english', {days: 30, minLessons: 10, moreLessons: 5}).why") == "wait"
        # el certificado
        info = page.evaluate("""async id => { const e = vocabSoldier.exams('english').find(x => x.id === id);
          const b = await vocabSoldier.certPdf('english', e); const t = new TextDecoder('latin1').decode(new Uint8Array(await b.arrayBuffer()));
          return {size: b.size, head: t.slice(0, 8), tail: t.slice(-6), img: t.includes('/DCTDecode'), url: vocabSoldier.verifyUrl('english', e)}; }""", e["id"])
        assert info["head"].startswith("%PDF-1.4") and info["tail"].strip().endswith("%%EOF") and info["img"] and info["size"] > 30000, info
        assert "verificar.html?id=" + e["id"] in info["url"] and "n=B1" in info["url"] and "l=en" in info["url"], info["url"]
        assert not C.errors(page), C.errors(page)
    finally:
        page.context.close()


def test_exam_time_runs_out_and_is_graded():
    page = _page()
    try:
        C.seed(page, _exam_keys(), "#/soldado")
        page.click('[data-ask="english"]')
        page.click('[data-go="english"]')
        page.wait_for_selector("#sd-exam")
        cur = _rec(page)["cur"]
        for i in range(3):
            page.wait_for_function(f"() => JSON.parse(localStorage.getItem('soldier')).cur.ans.length === {i}")
            page.click(f'#sd-exam [data-o="{cur["qs"][i]["a"]}"]')
        C.goto(page, "#/")
        page.clock.fast_forward(31 * 60 * 1000)
        C.goto(page, "#/soldado")
        page.wait_for_function("() => { const s = JSON.parse(localStorage.getItem('soldier')); return !s.cur && s.ex && s.ex.english && s.ex.english.length === 1; }", timeout=8000)
        e = _rec(page)["ex"]["english"][0]
        assert e["ok"] == 3 and e["lv"] == "", e
    finally:
        page.context.close()


def test_verify_page_without_sheet():
    page = C.new_page("phone", soldier=None)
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

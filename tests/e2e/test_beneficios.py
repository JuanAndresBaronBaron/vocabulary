"""La página pública «Beneficios de ser soldado» (beneficios.html) y sus enlaces desde #/soldado.

- Carga sin errores en el celular (claro y oscuro), con el escudo, las dos pestañas y las fuentes.
- Las pestañas cambian el panel; la calculadora sigue el Decreto 1794 de 2000 (prima de antigüedad 6,5 % cumplido el
  segundo año, tope 58,5 %) y la bonificación de orden público (25 %).
- Nada se sale de lo ancho en 360 px.
- #/soldado (sin código y con él) lleva a la página."""
from __future__ import annotations

import common as C

BASE = 2451267


def _cop(n):
    return "$" + f"{round(n):,}".replace(",", ".")


def _open(page, w=390):
    page.set_viewport_size({"width": w, "height": 800})
    page.goto(C.base_url(page) + "/beneficios.html", wait_until="load")
    page.wait_for_function("() => document.getElementById('o-mes').textContent.length > 0")


def test_page_loads_and_tabs():
    for scheme in ("light", "dark"):
        page = C.new_page("phone", soldier=None)
        page.emulate_media(color_scheme=scheme)
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errs.append(m.text))
        try:
            _open(page)
            assert page.evaluate("() => document.querySelector('.hero img').naturalWidth") > 0
            assert page.is_visible("#p-reg") and not page.is_visible("#p-pro")
            assert "1.750.905" in page.inner_text("#p-reg")
            page.click("#t-pro")
            assert page.is_visible("#p-pro") and not page.is_visible("#p-reg")
            assert _cop(BASE) in page.inner_text("#p-pro")
            assert page.locator("#fuentes li").count() >= 9
            assert not errs, errs
        finally:
            page.context.close()


def test_calculator():
    page = C.new_page("phone", soldier=None)
    page.emulate_media(reduced_motion="reduce")   # sin animar los números
    try:
        _open(page)
        def at(y, op=False):
            page.eval_on_selector("#yrs", f"(e) => {{ e.value = {y}; e.dispatchEvent(new Event('input')); }}")
            if page.is_checked("#op") != op:
                page.click("#op")
            return page.inner_text("#o-mes"), page.inner_text("#o-ant")
        assert at(0) == (_cop(BASE), "Aún no")
        assert at(1)[1] == "Aún no"
        assert at(2) == (_cop(BASE * 1.065), "6,5\u00a0%")
        assert at(10)[1] == "58,5\u00a0%" and at(20)[1] == "58,5\u00a0%"
        got = at(3, True)[0]
        assert got == _cop(BASE * (1 + .13 + .25)), got
        assert page.locator("#tl li.on").count() == 3   # 0, 1 y 2 años
    finally:
        page.context.close()


def test_fits_small_phone():
    page = C.new_page("phone", soldier=None)
    try:
        _open(page, 360)
        for t in ("#t-reg", "#t-pro"):
            page.click(t)
            over = page.evaluate("() => document.documentElement.scrollWidth - innerWidth")
            assert over <= 0, (t, over)
    finally:
        page.context.close()


def test_video_and_recorded_greetings():
    """El video de los beneficios (video/beneficios-soldado.mp4, con su portada) está en la página y no se baja hasta
    pulsar. Los saludos de «Políglota certificado» suenan con el mp3 grabado de cada idioma
    (audio/soldados/saludo-<idioma>.mp3); si el mp3 no suena, los dice la voz del navegador."""
    page = C.new_page("phone", soldier=None)
    page.add_init_script("""
      window.__played = []; window.__tts = [];
      HTMLMediaElement.prototype.play = function(){
        window.__played.push(this.getAttribute("src"));
        return window.__failAudio ? Promise.reject(new Error("sin audio")) : Promise.resolve();
      };
      if(window.speechSynthesis){
        Object.defineProperty(speechSynthesis, "speak", {configurable: true, writable: true, value: u => { window.__tts.push([u.lang, u.text]); }});
        Object.defineProperty(speechSynthesis, "cancel", {configurable: true, writable: true, value: () => {}});
      }
    """)
    try:
        _open(page)
        src, poster, preload = page.eval_on_selector("#video video", "e => [e.getAttribute('src'), e.getAttribute('poster'), e.preload]")
        assert src.startswith("video/beneficios-soldado.mp4") and poster.startswith("video/beneficios-soldado.webp") and preload == "none", (src, poster, preload)
        for u in (src, poster, "audio/soldados/saludo-en.mp3", "audio/soldados/saludo-fr.mp3", "audio/soldados/saludo-da.mp3"):
            st = page.evaluate("u => fetch(u, {method: 'HEAD'}).then(r => r.status)", u)
            assert st == 200, (u, st)
        assert page.evaluate("() => window.__played") == []          # al cargar no suena nada
        page.click('.lang[data-l="fr"]')
        assert page.evaluate("() => window.__played") == ["audio/soldados/saludo-fr.mp3"]
        assert "Bonjour" in page.inner_text("#hello") and page.evaluate("() => window.__tts") == []
        page.evaluate("() => { window.__failAudio = true; }")
        page.click('.lang[data-l="da"]')
        page.wait_for_function("() => window.__tts.length === 1")
        lang, text = page.evaluate("() => window.__tts[0]")
        assert lang == "da-DK" and text.startswith("Godmorgen"), (lang, text)
        over = page.evaluate("() => document.documentElement.scrollWidth - innerWidth")
        assert over <= 0, over
    finally:
        page.context.close()


def test_links_from_soldier_zone():
    page = C.new_page("phone", soldier=None)
    try:
        C.goto(page, "#/soldado")
        page.wait_for_selector("#sd-act")
        assert page.locator('#sd-act a[href="beneficios.html"]').count() == 1
    finally:
        page.context.close()
    page = C.new_page("phone")
    try:
        C.goto(page, "#/soldado")
        page.wait_for_selector("#sd-main")
        assert page.locator('#sd-main a[href="beneficios.html"]').count() == 1
    finally:
        page.context.close()

"""Captura del examen para beneficios.html: la misma que hace guia_capturas.py, pero con una palabra de la jerga
militar («cuartel») en la pregunta de vocabulario.

    python3 tools/soldados/beneficios_captura.py       # escribe img/soldados/beneficios-pregunta.webp"""
from __future__ import annotations

import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import guia_capturas as G  # noqa: E402

G.VOC["A1"] = [("cuartel", ["barracks", "trench", "helmet", "rifle"], ["/ˈbær.əks/", "/trentʃ/", "/ˈhel.mɪt/", "/ˈraɪ.fəl/"])]

if __name__ == "__main__":
    tmp = Path(tempfile.mkdtemp())
    G.OUT = tmp
    G.main()
    shutil.copy(tmp / "08-pregunta-vocabulario-jerga.webp", G.ROOT / "img" / "soldados" / "beneficios-pregunta.webp")
    print("img/soldados/beneficios-pregunta.webp")

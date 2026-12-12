"""Build the vocabulary bank of the soldier certification exam (data/soldados/bank-<ab>.json).

For every CEFR level (A1-C2) and language it takes 60 words from the word lists (data/w*.json and data/a*.json),
with a fixed seed so the bank only changes when this script changes. Run from the repository root:

    python3 tools/soldados/build_bank.py
"""
import glob
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LANGS = {"english": "en", "français": "fr", "dansk": "da"}
LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]
PER_LEVEL = 60

rows = []
for f in sorted(glob.glob(str(ROOT / "data" / "[wa][0-9]*.json"))):
    doc = json.loads(Path(f).read_text(encoding="utf-8"))
    for r in doc.get("rows", []):
        if r.get("level") in LEVELS and r.get("es") and isinstance(r.get("l"), dict):
            rows.append(r)

for lang, ab in LANGS.items():
    out = {"v": 1, "lang": lang}
    for lv in LEVELS:
        seen, pool = set(), []
        for r in rows:
            x = r["l"].get(lang) or {}
            w, es = (x.get("word") or "").strip(), r["es"].strip()
            if r["level"] != lv or not w or len(w) > 40 or es.lower() in seen:
                continue
            seen.add(es.lower())
            pool.append({"es": es, "w": w, "ipa": x.get("ipa") or ""})
        random.Random(f"{ab}-{lv}").shuffle(pool)
        out[lv] = pool[:PER_LEVEL]
    (ROOT / "data" / "soldados" / f"bank-{ab}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(ab, {lv: len(out[lv]) for lv in LEVELS})

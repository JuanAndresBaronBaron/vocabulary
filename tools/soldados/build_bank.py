"""Build the encrypted question bank of the soldier certification exam (data/soldados/bank.enc).

The exam is set and marked by the Army's Google Sheet (tools/soldados/apps-script.gs), so the answers must not be
readable in this public repository. For each language and CEFR level (A1-C2) the bank holds the grammar questions of
data/grammar_<ab>.json ("g") and 60 words of that level from the word lists ("v"). It is encrypted with a passphrase
that only the Army gets (it goes into CLAVE_BANCO in the Apps Script): SHA-256 of the passphrase is the key, the
keystream is HMAC-SHA256(key, nonce + 4-byte counter) and HMAC-SHA256(key, "tag" + nonce + ciphertext) is appended.

    BANK_KEY='the passphrase' python3 tools/soldados/build_bank.py
"""
import base64
import glob
import hashlib
import hmac
import json
import os
import random
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LANGS = {"english": "en", "français": "fr", "dansk": "da"}
LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]
PER_LEVEL = 60


def encrypt(data: bytes, passphrase: str) -> str:
    key = hashlib.sha256(passphrase.encode()).digest()
    nonce = os.urandom(16)
    stream = b"".join(hmac.new(key, nonce + struct.pack(">I", i), hashlib.sha256).digest() for i in range((len(data) + 31) // 32))
    ct = bytes(a ^ b for a, b in zip(data, stream))
    tag = hmac.new(key, b"tag" + nonce + ct, hashlib.sha256).digest()
    return base64.b64encode(nonce + ct + tag).decode()


def decrypt(b64: str, passphrase: str) -> bytes:
    raw = base64.b64decode(b64)
    key = hashlib.sha256(passphrase.encode()).digest()
    nonce, ct, tag = raw[:16], raw[16:-32], raw[-32:]
    if not hmac.compare_digest(tag, hmac.new(key, b"tag" + nonce + ct, hashlib.sha256).digest()):
        raise ValueError("wrong passphrase")
    stream = b"".join(hmac.new(key, nonce + struct.pack(">I", i), hashlib.sha256).digest() for i in range((len(ct) + 31) // 32))
    return bytes(a ^ b for a, b in zip(ct, stream))


def build() -> dict:
    rows = []
    for f in sorted(glob.glob(str(ROOT / "data" / "[wa][0-9]*.json"))):
        doc = json.loads(Path(f).read_text(encoding="utf-8"))
        rows += [r for r in doc.get("rows", []) if r.get("level") in LEVELS and r.get("es") and isinstance(r.get("l"), dict)]
    out = {"v": 1}
    for lang, ab in LANGS.items():
        gram = json.loads((ROOT / "data" / f"grammar_{ab}.json").read_text(encoding="utf-8"))
        out[ab] = {}
        for lv in LEVELS:
            g = [{"s": q["s"], "o": q["o"], "a": q["a"]} for t in gram.get(lv, []) for q in t.get("q", [])
                 if isinstance(q.get("s"), str) and isinstance(q.get("o"), list) and 0 <= q.get("a", -1) < len(q["o"])]
            seen, v = set(), []
            for r in rows:
                x = r["l"].get(lang) or {}
                w, es = (x.get("word") or "").strip(), r["es"].strip()
                if r["level"] != lv or not w or len(w) > 40 or es.lower() in seen:
                    continue
                seen.add(es.lower())
                v.append({"es": es, "w": w, "ipa": x.get("ipa") or ""})
            random.Random(f"{ab}-{lv}").shuffle(v)
            out[ab][lv] = {"g": g, "v": v[:PER_LEVEL]}
    return out


if __name__ == "__main__":
    key = os.environ.get("BANK_KEY")
    if not key:
        raise SystemExit("BANK_KEY is required")
    bank = build()
    enc = encrypt(json.dumps(bank, ensure_ascii=False, separators=(",", ":")).encode(), key)
    (ROOT / "data" / "soldados" / "bank.enc").write_text(enc + "\n", encoding="utf-8")
    assert json.loads(decrypt(enc, key))["en"]["A1"]["g"]
    print({ab: {lv: (len(bank[ab][lv]["g"]), len(bank[ab][lv]["v"])) for lv in LEVELS} for ab in LANGS.values()}, len(enc))

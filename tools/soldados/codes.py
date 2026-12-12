"""Create unit codes for Soldier mode and add their hashes to data/soldados/codes.json.

Only the hashes go into the repository (it is public); the codes themselves are printed once and must be kept
privately and handed to each unit. A code is 10 characters (XXXXX-XXXXX, 50 bits) and its hash is PBKDF2-SHA256 with
the salt and iterations stored in codes.json, so the list cannot be reversed by trying codes quickly.

    python3 tools/soldados/codes.py --unit "Batallón de prueba" --n 3      # new codes for a unit
    python3 tools/soldados/codes.py --revoke <hash-prefix>                 # switch a code off (it stops working)
    python3 tools/soldados/codes.py --list
"""
import argparse
import hashlib
import json
import secrets
from pathlib import Path

FILE = Path(__file__).resolve().parents[2] / "data" / "soldados" / "codes.json"
ALPHA = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"   # no 0/O, 1/I


def norm(code):
    return "".join(c for c in code.upper() if c.isalnum())


def digest(code, salt, iters):
    return hashlib.pbkdf2_hmac("sha256", norm(code).encode(), salt.encode(), iters, 32).hex()


def load():
    if FILE.exists():
        return json.loads(FILE.read_text(encoding="utf-8"))
    return {"v": 1, "salt": secrets.token_hex(16), "iter": 100000, "codes": {}}


def save(d):
    FILE.parent.mkdir(parents=True, exist_ok=True)
    FILE.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--unit")
    ap.add_argument("--n", type=int, default=1)
    ap.add_argument("--revoke")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    d = load()
    if a.list:
        for h, u in d["codes"].items():
            print(h[:12], u)
        return
    if a.revoke:
        hits = [h for h in d["codes"] if h.startswith(a.revoke)]
        if len(hits) != 1:
            raise SystemExit(f"{len(hits)} codes start with {a.revoke}")
        print("revoked:", hits[0][:12], d["codes"].pop(hits[0]))
        save(d)
        return
    if not a.unit:
        raise SystemExit("--unit is required")
    for _ in range(a.n):
        raw = "".join(secrets.choice(ALPHA) for _ in range(10))
        code = raw[:5] + "-" + raw[5:]
        d["codes"][digest(code, d["salt"], d["iter"])] = a.unit
        print(code, "\t", a.unit)
    save(d)


if __name__ == "__main__":
    main()

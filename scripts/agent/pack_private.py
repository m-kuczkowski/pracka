#!/usr/bin/env python3
"""Pakuje prywatną część przekazania (.data) do ZIP-a na inny komputer: pack_private.py [--with-cvs]
Zawiera cały stan panelu (.data/review) i CV niewysłanych ofert; z --with-cvs także wysłane.
Bez .env (kluczy) i bez zrzutów ekranu. ZIP zawiera dane osobowe: nie dodawaj go do repozytorium."""
import datetime, sys, zipfile
from common import DATA, cv_table, load

if set(sys.argv[1:]) - {"--with-cvs"}:
    sys.exit(__doc__)

SKIP = ("proof/", "handover/", "work/", "review/.lock", "demo.json", "tools/fast", "review-service.log")
KEEP_WORK = ("work/sentlog.txt", "work/meta_all.json")
items = [load(f) for f in (DATA / "review").glob("*/offer.json")]
sent = {x["offerId"] for x in items if (x.get("reservation") or {}).get("state") == "sent"}
unsent = {name for oid, name in cv_table().items() if oid not in sent}
out = DATA / "handover" / f"pracka-prywatne-{datetime.date.today()}.zip"
out.parent.mkdir(exist_ok=True)
n = 0
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(DATA.rglob("*")):
        r = f.relative_to(DATA).as_posix()
        if not f.is_file() or f.name == ".DS_Store" or "__pycache__" in r or f.name.startswith(".env"):
            continue
        if r.startswith(SKIP) and r not in KEEP_WORK:
            continue
        # bez --with-cvs: tylko dokumenty szwajcarskie, listy i źródła partii (spec, meta)
        source = r.startswith(("cv/ch/", "cv/List")) or f.name in unsent or (r.startswith("cv/build/") and f.suffix in (".json", ".txt"))
        if r.startswith("cv/") and not source and "--with-cvs" not in sys.argv:
            continue
        if r.startswith("review/") and f.name != "offer.json" and f.parent.name in sent and "--with-cvs" not in sys.argv:
            continue
        z.write(f, ".data/" + r)
        n += 1
out.chmod(0o600)
print(n, "plików,", out.stat().st_size // 1024, "KB →", out)

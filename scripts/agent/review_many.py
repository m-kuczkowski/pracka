#!/usr/bin/env python3
"""To samo polecenie review dla wielu ofert naraz:
  review_many.py reserve|release|ack|start|sent|unclear <ID> [<ID>…]
ID można podać bez „OF-”. Udane `sent` trafia do .data/work/sentlog.txt (kolejność = numeracja w Aplikacjach)."""
import datetime, sys
from concurrent.futures import ThreadPoolExecutor
from common import SENTLOG, full_id, review

ALLOWED = ("reserve", "release", "ack", "start", "sent", "unclear")
if len(sys.argv) < 3 or sys.argv[1] not in ALLOWED:
    sys.exit(__doc__)
cmd, ids = sys.argv[1], [full_id(x) for x in sys.argv[2:]]
with ThreadPoolExecutor(6) as pool:
    results = list(pool.map(lambda i: review(cmd, i), ids))
bad = 0
for i, r in zip(ids, results):
    good = r.get("ok") is True and (cmd != "start" or r.get("state") == "sending")
    bad += not good
    print(i, "OK" if good else "ODMOWA", r.get("state") or r.get("reason") or r.get("error") or "")
    if cmd == "sent" and good:
        SENTLOG.parent.mkdir(parents=True, exist_ok=True)
        with SENTLOG.open("a", encoding="utf8") as f:
            f.write(f"{i} {datetime.datetime.now():%Y-%m-%d %H:%M}\n")
sys.exit(1 if bad else 0)

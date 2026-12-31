#!/usr/bin/env python3
"""Po wysyłce: applied_rows.py <Znalezione.json> <Aplikacje.json> <folder> [--answers odpowiedzi.json] [--blocked blokady.json] <ID> [<ID>…]

Tworzy: aplikacje.tsv (nowe wiersze zakładki „Aplikacje”, kolumny A–W), zmiany.json (status w „Znalezione oferty”)
i dopisuje wysyłki do prywatnego rejestru .data/sent-applications.md. Nie zapisuje niczego w arkuszu.
odpowiedzi.json: {"OF-…": {"answers": "co wpisano w formularzu", "proof": "potwierdzenie portalu i e-mail", "portal": "pracuj.pl"}}
blokady.json (niewysłane oferty tej partii): {"OF-…": "CZEKA NA ODPOWIEDZI w panelu. "} → dopisek na początku kolumny R"""
import datetime, hashlib, sys
from pathlib import Path
from urllib.parse import urlparse
from common import CV, REGISTRY, by_id, cv_table, full_id, load, quote, save

a = sys.argv[1:]
extra = {}
if "--answers" in a:
    k = a.index("--answers")
    extra = load(a[k + 1])
    del a[k:k + 2]
blocked = {}
if "--blocked" in a:
    k = a.index("--blocked")
    blocked = load(a[k + 1])
    del a[k:k + 2]
if len(a) < 4:
    sys.exit(__doc__)
offers, applied, folder, ids = by_id(load(a[0])), load(a[1]), Path(a[2]), [full_id(x) for x in a[3:]]
today = datetime.date.today()
prefix = f"APL-{today:%Y%m%d}-"
number = max([int(v["A"][-3:]) for v in applied.values() if str(v.get("A", "")).startswith(prefix)] or [0])
done = {v.get("S") for v in applied.values()}
registry, table = REGISTRY.read_text(encoding="utf8"), cv_table()
rows, log, changes = [], [], {}
for i in ids:
    if i in done:
        sys.exit(f"{i} jest już w zakładce Aplikacje")
    v, cv, x = offers[i][1], table[i], extra.get(i, {})
    number += 1
    link = v.get("G") or ""
    portal = x.get("portal") or urlparse(link).netloc.removeprefix("www.")
    answers, proof = x.get("answers", "dane standardowe z banku odpowiedzi"), x.get("proof", "potwierdzenie portalu")
    r = dict(A=f"{prefix}{number:03d}", B=v.get("C"), C=v.get("D"), D=v.get("E"), E=v.get("F"), F=today, G=f"{cv} (v1, zatwierdzone)",
             I=link, J=portal, K=v.get("I"), L=v.get("H"), N="Wysłano", O=today, P=today + datetime.timedelta(7), Q=answers,
             R=v.get("N"), S=i, W=proof)
    rows.append("\t".join(quote(str(r.get(c) or "")) for c in "ABCDEFGHIJKLMNOPQRSTUVW"))
    if i not in registry:
        sha = hashlib.sha256((CV / cv).read_bytes()).hexdigest()[:8]
        log.append(f"| {today} | {i} | {v.get('D')} – {v.get('C')} | {portal} | v1 – `cv/{cv}` (sha256 {sha}…) | {answers} | {proof} |".replace("\n", " "))
    note = v.get("R") or ""
    note = note.split(f"CV: {cv}. ")[-1]  # usuwa też dopiski „CZEKA NA …” sprzed wysyłki
    changes[i] = {"L": "Zaaplikowano", "M": today.isoformat(), "R": f"CV: {cv}. {note}"}
for i, text in blocked.items():
    if i in changes:
        sys.exit(f"{i} jest jednocześnie wysłana i zablokowana")
    note = offers[i][1].get("R") or ""
    if not note.startswith(text.strip()):
        changes[i] = {"M": today.isoformat(), "R": text.strip() + " " + note}
folder.mkdir(parents=True, exist_ok=True)
(folder / "aplikacje.tsv").write_text("\n".join(rows), encoding="utf8")
save(folder / "zmiany.json", changes)
REGISTRY.write_text(registry.rstrip("\n") + "\n" + "".join(x + "\n" for x in log), encoding="utf8")
print(f"Aplikacje: wklej {folder / 'aplikacje.tsv'} od A{max(map(int, applied)) + 1} ({len(rows)} wierszy); rejestr: +{len(log)}")

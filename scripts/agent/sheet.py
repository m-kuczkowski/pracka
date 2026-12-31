#!/usr/bin/env python3
"""Odczyt, porównanie i przygotowanie edycji arkusza (bez zapisu do arkusza).

  sheet.py read  <plik.xlsx|latest> "<zakładka>" <wynik.json>   eksport → JSON (klucz = numer wiersza)
  sheet.py diff  <przed.json> <po.json>                         wszystkie różnice komórka po komórce
  sheet.py plan  <arkusz.json> <zmiany.json> <folder>           bloki TSV do wklejenia + adres komórki
  sheet.py check <przed.json> <po.json> <zmiany.json>           OK tylko, gdy zmieniło się dokładnie to, co miało
  sheet.py check-new <przed.json> <po.json> <nowe-z-id.json>    to samo dla wierszy z new_rows.py

zmiany.json: {"OF-20260101-001": {"L": "Zaaplikowano", "M": "2026-01-02"}}
"""
import datetime, glob, os, re, sys, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from common import by_id, iso, load, quote, save

N = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RID = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


def latest():
    """Najnowszy xlsx zapisany przez konektor Google Drive w Claude Code."""
    f = glob.glob(str(Path.home() / ".claude/projects/*/*/tool-results/*.xlsx"))
    if not f:
        sys.exit("Brak pliku xlsx w tool-results. Podaj ścieżkę eksportu.")
    return max(f, key=os.path.getmtime)


def read(path, tab):
    path = latest() if path == "latest" else path
    print("eksport:", path, "z", datetime.datetime.fromtimestamp(os.path.getmtime(path)).strftime("%d.%m %H:%M"))
    z = zipfile.ZipFile(path)
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        shared = ["".join(t.text or "" for t in s.iter(N + "t")) for s in ET.fromstring(z.read("xl/sharedStrings.xml"))]
    rel = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    tabs = {s.get("name"): rel[s.get(RID)] for s in ET.fromstring(z.read("xl/workbook.xml")).iter(N + "sheet")}
    if tab not in tabs:
        sys.exit(f"Brak zakładki {tab}. Dostępne: {', '.join(tabs)}")
    p = tabs[tab].lstrip("/")
    out = {}
    for row in ET.fromstring(z.read(p if p.startswith("xl/") else "xl/" + p)).iter(N + "row"):
        d = {}
        for c in row.iter(N + "c"):
            v, t = c.find(N + "v"), c.get("t")
            if t == "inlineStr":
                x = "".join(q.text or "" for q in c.iter(N + "t"))
            else:
                x = None if v is None else shared[int(v.text)] if t == "s" else v.text
            if x:
                d[re.match("[A-Z]+", c.get("r"))[0]] = x
        if d:
            out[row.get("r")] = d
    return out


def diff(a, b):
    for r in sorted(set(a) | set(b), key=int):
        for c in sorted(set(a.get(r, {})) | set(b.get(r, {})), key=lambda c: (len(c), c)):
            x, y = a.get(r, {}).get(c) or "", b.get(r, {}).get(c) or ""
            if x != y:
                yield r, c, x, y


def plan(sheet, changes, folder):
    """Łączy zmiany w prostokąty: te same sąsiednie kolumny i kolejne wiersze."""
    ids, cells = by_id(sheet), {}
    for i, cols in changes.items():
        if i not in ids:
            sys.exit(f"Brak {i} w arkuszu")
        for run in re.findall(r"[A-Z]+", "".join(sorted(cols))):
            part = [run[0]]
            for c in run[1:] + "\0":
                if c != "\0" and ord(c) == ord(part[-1]) + 1:
                    part.append(c)
                    continue
                cells.setdefault("".join(part), {})[ids[i][0]] = [str(cols[k]) for k in part]
                part = [c]
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("wklej-*.tsv"):
        old.unlink()
    n = 0
    for cols, rows in sorted(cells.items()):
        block = []
        for r in sorted(rows) + [None]:
            if block and r != block[-1] + 1 if r is not None else block:
                n += 1
                f = folder / f"wklej-{n:02d}-{cols[0]}{block[0]}.tsv"
                f.write_text("\n".join("\t".join(quote(x) for x in rows[k]) for k in block), encoding="utf8")
                print(f"{cols[0]}{block[0]}:{cols[-1]}{block[-1]}\t{f}")
                block = []
            if r is not None:
                block.append(r)


def check(before, after, changes, new=False):
    ids = by_id(after if new else before)
    missing = [i for i in changes if i not in ids]
    if missing:
        print("Brak w arkuszu:", ", ".join(missing))
        return False
    want = {(str(ids[i][0]), c): str(v) for i, cols in changes.items() for c, v in cols.items()}
    bad = [f"{r}{c}: niespodziewana zmiana {x[:40]!r} → {y[:60]!r}" for r, c, x, y in diff(before, after) if (r, c) not in want]
    for (r, c), v in want.items():
        got = after.get(r, {}).get(c) or ""
        if iso(got) != v and got != v:
            bad.append(f"{r}{c}: jest {got[:60]!r}, miało być {v[:60]!r}")
    print("\n".join(bad) if bad else f"OK: {len(want)} komórek zgodnych, nic innego się nie zmieniło")
    return not bad


if __name__ == "__main__":
    try:
        cmd, a = sys.argv[1], sys.argv[2:]
        if cmd == "read":
            rows = read(a[0], a[1])
            save(a[2], rows)
            print(len(rows), "wierszy →", a[2])
        elif cmd == "diff":
            for r, c, x, y in diff(load(a[0]), load(a[1])):
                print(r, c, x[:45], "→", y[:70])
        elif cmd == "plan":
            plan(load(a[0]), load(a[1]), a[2])
        elif cmd == "check":
            sys.exit(0 if check(load(a[0]), load(a[1]), load(a[2])) else 1)
        elif cmd == "check-new":
            sys.exit(0 if check(load(a[0]), load(a[1]), {v["A"]: v for v in load(a[2])}, True) else 1)
        else:
            sys.exit(__doc__)
    except IndexError:
        sys.exit(__doc__)

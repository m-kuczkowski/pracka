"""Wspólne ścieżki i funkcje. Dane prywatne są tylko w .data/ (poza repozytorium)."""
import datetime, json, os, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(os.environ.get("PRACKA_DATA", ROOT / ".data"))
WORK = DATA / "work"
CV = DATA / "cv"
GUIDE = DATA / "form-guide.md"
REGISTRY = DATA / "sent-applications.md"
SENTLOG = WORK / "sentlog.txt"
META = WORK / "meta_all.json"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36"


def load(path):
    return json.loads(Path(path).read_text(encoding="utf8"))


def save(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=1), encoding="utf8")


def form_data():
    """Dane do formularzy: .data/form-data.json (wzór: docs/handover/szablony/nowa-osoba/form-data.json)."""
    return load(DATA / "form-data.json")


def person():
    d = form_data()
    return f"{d['firstName']} {d['lastName']}"


def cv_name(short):
    return f"CV {person()} - {short}.pdf"


def review(*args):
    """Wywołuje `npm run review -- …` i zwraca JSON."""
    p = subprocess.run(["npm", "run", "-s", "review", "--", *args], capture_output=True, text=True, cwd=ROOT)
    try:
        return json.loads(p.stdout)
    except ValueError:
        return {"ok": False, "error": (p.stdout + p.stderr).strip()[:300]}


def full_id(x):
    """20261228-107 → OF-20261228-107"""
    return x if x.startswith(("OF-", "CH-", "TEST")) else "OF-" + x


def by_id(rows):
    """Eksport arkusza (numer wiersza → kolumny) → ID → (numer wiersza, kolumny)."""
    return {v["A"]: (int(k), v) for k, v in rows.items() if v.get("A")}


def iso(value):
    """Liczba seryjna daty z arkusza (np. 46384.0) → 2026-12-28; inne wartości bez zmian."""
    if re.fullmatch(r"\d{5}(\.0)?", str(value or "")):
        return (datetime.date(1899, 12, 30) + datetime.timedelta(int(float(value)))).isoformat()
    return "" if value is None else str(value)


def quote(s):
    """Komórka TSV do wklejenia w Arkuszach Google."""
    return '"' + s.replace('"', '""') + '"' if re.search(r'[\n\t"]', s) else s


def cv_table_add(oid, company, name):
    """Dopisuje CV do tabeli „CV do ofert” (albo podmienia wiersz tej oferty)."""
    lines = GUIDE.read_text(encoding="utf8").splitlines()
    row = f"| {oid} | {company.replace('|', '/')} | {name} |  |"
    same = [i for i, x in enumerate(lines) if x.startswith(f"| {oid} |")]
    if same:
        lines[same[-1]] = row
    else:
        at = next(i for i, x in enumerate(lines) if x.startswith("## CV do ofert"))
        end = next((i for i in range(at + 1, len(lines)) if lines[i].startswith("## ")), len(lines))
        last = max(i for i in range(at, end) if lines[i].startswith("|") or i == at)
        lines.insert(last + 1, row)
    GUIDE.write_text("\n".join(lines) + "\n", encoding="utf8")


def cv_table():
    """ID oferty → plik CV z tabeli „CV do ofert” w form-guide.md."""
    out = {}
    for line in GUIDE.read_text(encoding="utf8").splitlines():
        c = [x.strip() for x in line.split("|")]
        if len(c) > 4 and re.match(r"(OF|CH)-", c[1]):
            out[c[1]] = c[3]
    return out

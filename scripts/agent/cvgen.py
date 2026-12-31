"""CV i list motywacyjny z faktów w .data/candidate/cv.json (wzór: docs/handover/szablony/nowa-osoba/cv.json).
Używany przez cv_build.py i cv_letter.py. Układ jest wspólny, fakty należą do jednej osoby."""
import base64, html, os, re, shutil, subprocess, tempfile
from pathlib import Path
from common import DATA, load

FACTS = DATA / "candidate" / "cv.json"
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
LABELS = {
    "pl": ("Profil", "Kluczowe kompetencje", "Doświadczenie zawodowe", "Edukacja", "Projekty", "Języki",
           "Umiejętności techniczne", "Umiejętności miękkie", "Zainteresowania"),
    "en": ("Profile", "Key skills", "Work experience", "Education", "Projects", "Languages",
           "Technical skills", "Soft skills", "Interests"),
    "de": ("Profil", "Kernkompetenzen", "Berufserfahrung", "Ausbildung", "Projekte", "Sprachen",
           "Technische Kenntnisse", "Persönliche Stärken", "Interessen"),
}
CSS = """@page{size:A4;margin:11mm 13mm}
body{font-family:"Helvetica Neue",Arial,sans-serif;font-size:9.2pt;color:#222;line-height:1.32;margin:0}
header{display:flex;gap:16px;align-items:center;border-bottom:2px solid #2f5d73;padding-bottom:10px;margin-bottom:10px}
header img{width:84px;height:105px;object-fit:cover;border-radius:4px}
h1{font-size:21pt;margin:0 0 3px;letter-spacing:1px;color:#1f3f4f;text-transform:uppercase}
.target{font-size:10.5pt;color:#2f5d73;font-weight:600;margin-bottom:4px}.contact{color:#444}
h2{break-after:avoid;font-size:10.5pt;text-transform:uppercase;letter-spacing:1px;color:#2f5d73;border-bottom:1px solid #c9d6dc;margin:9px 0 4px;padding-bottom:2px}
p{margin:0}ul{margin:2px 0 0;padding-left:15px}li{margin:1px 0}
.job{margin-bottom:6px;break-inside:avoid}.jh{display:flex;justify-content:space-between;gap:12px}
.jt{font-weight:700;text-transform:uppercase;font-size:9.4pt}.jd{color:#555;white-space:nowrap}.jo{color:#2f5d73;font-style:italic}
.keys{columns:2;column-gap:18px}.consent{font-size:7.4pt;color:#666;margin-top:12px}"""
LETTER_CSS = """@page{size:A4;margin:22mm 22mm}
body{font-family:"Helvetica Neue",Arial,sans-serif;font-size:10.6pt;color:#222;line-height:1.5;margin:0}
.from{border-bottom:2px solid #2f5d73;padding-bottom:8px;margin-bottom:18px}.from b{font-size:15pt;color:#1f3f4f}
.date{text-align:right;margin:0 0 14px}.subject{font-weight:700;color:#1f3f4f;margin:18px 0 12px}p{margin:0 0 10px}"""
e = html.escape


def facts(lang):
    """Fakty w jednym języku, z danymi wspólnymi (imię, kontakt, zdjęcie)."""
    d = load(FACTS)
    if lang not in d["languages"]:
        raise SystemExit(f"cv.json nie ma wersji językowej „{lang}”. Dostępne: {', '.join(d['languages'])}")
    return {**d, **d["languages"][lang], "lang": lang}


def letters():
    """Litera → ID pracy: litery ze wszystkich wersji językowych muszą być takie same."""
    return {j["id"]: j["id"] for j in next(iter(load(FACTS)["languages"].values()))["jobs"]}


def _photo(f):
    p = DATA / "candidate" / f["photo"] if f.get("photo") else None
    if not p:
        return ""
    kind = "png" if p.suffix.lower() == ".png" else "jpeg"
    return f'<img src="data:image/{kind};base64,{base64.b64encode(p.read_bytes()).decode()}" alt="">'


def _entry(x, bullets=()):
    lis = "".join(f"<li>{e(b)}</li>" for b in bullets)
    place = " | ".join(e(x[k]) for k in ("org", "city") if x.get(k))
    return (f'<div class="job"><div class="jh"><span class="jt">{e(x["title"])}</span><span class="jd">{e(x.get("dates", ""))}</span></div>'
            + (f'<div class="jo">{place}</div>' if place else "") + (f"<p>{e(x['text'])}</p>" if x.get("text") else "")
            + (f"<ul>{lis}</ul>" if lis else "") + "</div>")


def contact(f):
    return " · ".join(e(x) for x in (f["email"], f["phone"], f["city"], *f.get("contactExtra", [])) if x)


def cv_html(v, lang):
    f, L = facts(lang), LABELS[lang]
    jobs = []
    for j in f["jobs"]:
        pick = v["bullets"].get(j["id"], [])
        bad = [i for i in pick if i >= len(j["bullets"])]
        if bad:
            raise SystemExit(f"Praca {j['id']} ({j['org']}) nie ma punktów {bad}; jest ich {len(j['bullets'])}, numeracja od 0")
        jobs.append(_entry(j, [j["bullets"][i] for i in pick]))
    ul = lambda items, cls="": f'<ul class="{cls}">' + "".join(f"<li>{e(x)}</li>" for x in items) + "</ul>"
    body = [(L[0], f"<p>{e(v['profile'])}</p>"), (L[1], ul(v["key"], "keys")), (L[2], "".join(jobs)),
            (L[3], "".join(map(_entry, f.get("education", [])))), (L[4], "".join(map(_entry, f.get("projects", [])))),
            (L[5], f"<p>{e(f['langs'])}</p>" if f.get("langs") else ""),
            (L[6], "".join(f"<div><b>{e(a)}:</b> {e(b)}</div>" for a, b in f.get("skills", []))),
            (L[7], ul(f["soft"]) if f.get("soft") else ""), (L[8], f"<p>{e(f['interests'])}</p>" if f.get("interests") else "")]
    return (f'<!DOCTYPE html><html lang="{lang}"><head><meta charset="utf-8"><title>CV {e(f["name"])}</title><style>{CSS}</style></head><body>'
            f'<header>{_photo(f)}<div><h1>{e(f["name"])}</h1><div class="target">{e(v["target"])}</div><div class="contact">{contact(f)}</div></div></header>'
            + "".join(f"<h2>{h}</h2>{x}" for h, x in body if x)
            + (f'<p class="consent">{e(f["consent"])}</p>' if f.get("consent") else "") + "</body></html>")


def letter_html(v):
    f = facts(v["lang"])
    paras = "".join(f"<p>{e(x)}</p>" for x in v["body"])
    return (f'<!DOCTYPE html><html lang="{v["lang"]}"><head><meta charset="utf-8"><title>{e(v["subject"])}</title><style>{LETTER_CSS}</style></head><body>'
            f'<div class="from"><b>{e(f["name"])}</b><br>{contact(f)}</div><p class="date">{e(v["date"])}</p>'
            f'<p>{"<br>".join(e(x) for x in v["to"])}</p><p class="subject">{e(v["subject"])}</p><p>{e(v["salutation"])}</p>{paras}'
            f'<p>{e(v["closing"])}<br>{e(f["name"])}</p></body></html>')


def pdf(source, out):
    """HTML → PDF w Chrome; zwraca liczbę stron (0 = plik nie powstał)."""
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    for _ in range(2):  # Chrome czasem nie kończy pracy; druga próba wystarcza
        out.unlink(missing_ok=True)
        profile = tempfile.mkdtemp()
        try:
            subprocess.run([CHROME, "--headless=new", "--disable-gpu", f"--user-data-dir={profile}", "--no-pdf-header-footer",
                            f"--print-to-pdf={out}", f"file://{Path(source).resolve()}"], capture_output=True, timeout=30)
        except subprocess.TimeoutExpired:
            pass
        finally:
            shutil.rmtree(profile, ignore_errors=True)
        if out.exists() and b"%%EOF" in out.read_bytes()[-64:]:
            break
    return max([int(x) for x in re.findall(rb"/Count (\d+)", out.read_bytes())] or [0]) if out.exists() else 0

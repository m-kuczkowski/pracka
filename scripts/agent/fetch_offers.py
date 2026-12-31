#!/usr/bin/env python3
"""Pobiera treść ogłoszeń spoza pracuj.pl: fetch_offers.py <oferty.txt> <folder>
Linia oferty.txt: <ID> <adres>. Zna API Workable, Workday i Ashby. pracuj.pl sprawdzaj w Chrome (js/pracuj-details.js)."""
import html, json, re, sys, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from common import UA

H = {"User-Agent": UA, "Accept": "text/html,application/json;q=0.9,*/*;q=0.8", "Accept-Language": "pl,en;q=0.8"}


def get(url):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers=H), timeout=20)
        return r.status, r.geturl(), r.read().decode("utf8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, url, e.read().decode("utf8", "replace")[:3000]
    except Exception as e:
        return 0, url, str(e)


def text(t):
    t = re.sub(r"<(script|style|noscript)\b.*?</\1>", "", t, flags=re.S)
    return re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t]+", " ", html.unescape(re.sub(r"<[^>]+>", "\n", t))))


def job(line):
    i, url = line.split(None, 1)
    url = url.strip()
    if "pracuj.pl" in url:
        return print(i, "pracuj.pl → sprawdź w Chrome")
    api = url
    if m := re.search(r"workable\.com/([^/]+)/j/(\w+)", url):
        api = f"https://apply.workable.com/api/v2/accounts/{m[1]}/jobs/{m[2]}"
    if m := re.search(r"https://([^.]+)\.(wd\d+)\.myworkdayjobs\.com/([^/]+)/(job/.*)", url):
        api = f"https://{m[1]}.{m[2]}.myworkdayjobs.com/wday/cxs/{m[1]}/{m[3]}/{m[4]}"
    m = re.search(r"ashbyhq\.com/([^/]+)/([\w-]+)", url)
    status, final, body = get(f"https://api.ashbyhq.com/posting-api/job-board/{m[1]}?includeCompensation=true" if m else api)
    if m:
        try:
            hit = [x for x in json.loads(body)["jobs"] if x["id"] == m[2]]
            body = json.dumps(hit[0], ensure_ascii=False) if hit else "NOT LISTED"
        except (ValueError, KeyError):
            pass
    t = text(body.replace("\\n", "\n").replace("\\u003c", "<").replace("\\u003e", ">"))
    (OUT / f"{i}.txt").write_text(f"{status} {final}\n{t}", encoding="utf8")
    end = re.search(r'validThrough"\s*:\s*"([^"]+)', body)
    flags = re.findall(r"(?i)nieaktualn\w*|wygas\w*|zakończon\w*|archiwaln\w*|no longer \w+|expired|not found|NOT LISTED", t)[:4]
    print(i, status, len(t), end[1] if end else "", flags or "")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    OUT = Path(sys.argv[2])
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(job, [l for l in Path(sys.argv[1]).read_text(encoding="utf8").splitlines() if l.strip()]))

#!/usr/bin/env python3
"""
Minerve Globe — data pipeline.

Builds public/data/{funds,investors,countries}.json from two open, CC BY 4.0 sources:

  Funds      → https://github.com/fundraisingfox/data  (firms.csv, 18k investment firms)
  Investors  → https://vclist.org/data                 (investors.json, curated directory)
  Geocoding  → lutangar/cities.json (172k cities) + lukes ISO-3166 country table

Run:  python3 scripts/build-data.py   (writes public/data/*.json)
"""
import csv, datetime, io, json, os, pickle, unicodedata, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "data")
CACHE = os.path.join(ROOT, ".cache")
os.makedirs(OUT, exist_ok=True)
os.makedirs(CACHE, exist_ok=True)

def fetch(url, fn):
    p = os.path.join(CACHE, fn)
    if os.path.exists(p) and os.path.getsize(p) > 1000:
        return open(p, "rb").read()
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (minerve-globe data builder)"})
    b = urllib.request.urlopen(req, timeout=180).read()
    open(p, "wb").write(b)
    return b

def fold(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return "".join(c for c in s if c.isalnum() or c == " ").strip()

FIRMS = fetch("https://raw.githubusercontent.com/fundraisingfox/data/main/firms.csv", "firms.csv").decode("utf-8", "replace")
VCLIST = json.loads(fetch("https://vclist.org/data/investors.json", "vclist.json"))
CITIES = json.loads(fetch("https://raw.githubusercontent.com/lutangar/cities.json/master/cities.json", "cities.json"))
COUNTRIES = json.loads(fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json", "countries.json"))

cc2name = {c["alpha-2"].upper(): c["name"] for c in COUNTRIES}
NAME_OVERRIDE = {
    "Netherlands, Kingdom of the": "Netherlands", "United States of America": "United States",
    "United Kingdom of Great Britain and Northern Ireland": "United Kingdom", "Korea, Republic of": "South Korea",
    "Taiwan, Province of China": "Taiwan", "Russian Federation": "Russia", "Viet Nam": "Vietnam",
    "Iran, Islamic Republic of": "Iran", "Venezuela, Bolivarian Republic of": "Venezuela",
    "Tanzania, United Republic of": "Tanzania", "Moldova, Republic of": "Moldova", "Syrian Arab Republic": "Syria",
    "Türkiye": "Turkey", "Czechia": "Czech Republic", "Hong Kong": "Hong Kong", "Macao": "Macao",
}
for k, v in NAME_OVERRIDE.items():
    cc2name = {cc: (v if n == k else n) for cc, n in cc2name.items()}
name2cc = {v.lower(): k for k, v in cc2name.items()}
name2cc.update({"usa": "US", "us": "US", "uk": "GB", "united kingdom": "GB", "south korea": "KR", "russia": "RU", "uae": "AE"})

# ---- geocoder -------------------------------------------------------------
fold_idx = {}
for c in CITIES:
    nm, cc = fold(c.get("name")), (c.get("country") or "").upper()
    try:
        lat, lon = float(c["lat"]), float(c["lng"])
    except Exception:
        continue
    fold_idx.setdefault((nm, cc), (lat, lon))
    fold_idx.setdefault((nm, None), (lat, lon))
MANUAL = {"silicon valley": (37.39, -122.08), "grand cayman": (19.30, -81.38), "cayman islands": (19.30, -81.38),
          "british virgin islands": (18.42, -64.62), "new york": (40.7128, -74.0060)}
ALIAS = {"new york": "new york city", "nyc": "new york city", "milano": "milan", "munchen": "munich",
         "bangalore": "bengaluru", "washington dc": "washington", "kiev": "kyiv"}

def norm_cc(v):
    v = (v or "").strip()
    if not v:
        return None
    if len(v) == 2:
        return v.upper()
    return name2cc.get(v.lower())

def geocode(city, cc):
    if not city:
        return None
    nm = fold(city)
    if nm in MANUAL:
        return MANUAL[nm]
    for cand in filter(None, [fold(ALIAS.get(nm, "")), nm]):
        for key in [(cand, cc), (cand, None)]:
            if key in fold_idx:
                return fold_idx[key]
    return None

def split_list(s):
    return [x.strip() for x in s.split(";") if x.strip()] if s else []

def num(x):
    try:
        return float(x)
    except Exception:
        return None

# ---- funds ----------------------------------------------------------------
funds = []
for r in csv.DictReader(io.StringIO(FIRMS)):
    cc = norm_cc(r.get("hq_country"))
    city = (r.get("hq_city") or "").strip()
    ll = geocode(city, cc)
    if not ll:
        continue
    funds.append({"n": r["name"].strip(), "t": r.get("firm_type") or "", "c": cc or "", "ci": city,
                  "y": r.get("founded_year") or "", "la": round(ll[0], 4), "lo": round(ll[1], 4),
                  "st": split_list(r.get("stages")), "se": split_list(r.get("sectors"))[:6],
                  "cmin": num(r.get("check_min_usd")), "cmax": num(r.get("check_max_usd")),
                  "pc": num(r.get("portfolio_count")) or 0, "ex": num(r.get("exit_count")) or 0,
                  "led": num(r.get("led_rounds")) or 0, "d": r.get("domain") or ""})

# ---- investors ------------------------------------------------------------
investors = []
for r in VCLIST["investors"]:
    cc = norm_cc(r.get("hq_country"))
    city = (r.get("hq_city") or "").strip()
    ll = geocode(city, cc)
    if not ll:
        continue
    investors.append({"n": r["name"].strip(), "t": r.get("type") or "", "c": cc or "", "ci": city,
                      "la": round(ll[0], 4), "lo": round(ll[1], 4), "st": r.get("stages") or [],
                      "se": (r.get("sectors") or [])[:6], "rg": r.get("regions") or [],
                      "cmin": r.get("check_min_usd"), "cmax": r.get("check_max_usd"),
                      "aum": r.get("aum_usd"), "fs": r.get("fund_size_usd"), "fn": r.get("fund_name") or "",
                      "y": r.get("founded") or "", "pf": (r.get("portfolio") or [])[:8],
                      "pt": [p.split("(")[0].strip() for p in (r.get("partners") or [])][:6],
                      "w": r.get("website") or "", "desc": (r.get("description") or "")[:280]})

def dump(name, obj):
    with open(os.path.join(OUT, name), "w") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{name}: {len(obj)} rows")

dump("funds.json", funds)
dump("investors.json", investors)
dump("countries.json", cc2name)
dump("meta.json", {
    "generated": datetime.date.today().isoformat(),
    "funds": len(funds), "investors": len(investors),
    "sources": [
        {"layer": "funds", "name": "fundraisingfox/data — firms.csv",
         "url": "https://github.com/fundraisingfox/data", "license": "CC BY 4.0"},
        {"layer": "investors", "name": "vclist.org — investors.json",
         "url": "https://vclist.org/data", "license": "CC BY 4.0"},
    ],
})

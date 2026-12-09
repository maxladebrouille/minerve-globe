#!/usr/bin/env python3
"""
Minerve Globe — rounds pipeline (Phase 1).

Adds dated funding rounds on top of the firm/investor directory:

  EU rounds      → https://funding.tech.eu/api/v1/rounds   (CC BY 4.0, keyless)
                   company (name, city, country), date, stage, amount EUR,
                   investors[] per round, cited source  → mappable + co-investable
  World rounds   → https://github.com/fundraisingfox/data  rounds.csv  (CC BY 4.0)
                   145k company rounds (date, stage, amount USD) → world insights
  Geocoding      → lutangar/cities.json + lukes ISO-3166 (same as build-data.py)

Outputs (public/data/):
  startups.json       EU companies, geocoded, with last round + investors
  coinvest.json       top co-investment fund pairs (EU)
  rounds-stats.json   world rounds aggregated by year / stage (from fundraisingfox)

Run:  python3 scripts/build-rounds.py
"""
import csv, datetime, io, json, os, time, unicodedata, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "data")
CACHE = os.path.join(ROOT, ".cache")
os.makedirs(OUT, exist_ok=True)
os.makedirs(CACHE, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (minerve-globe rounds builder)"}


def fetch(url, fn, min_size=1000):
    p = os.path.join(CACHE, fn)
    if os.path.exists(p) and os.path.getsize(p) > min_size:
        return open(p, "rb").read()
    b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180).read()
    open(p, "wb").write(b)
    return b


TEDIR = os.path.join(CACHE, "te")
os.makedirs(TEDIR, exist_ok=True)


def te_page(idx, after):
    """One page of funding.tech.eu rounds, cached on disk so a re-run resumes."""
    p = os.path.join(TEDIR, f"{idx:05d}.json")
    if os.path.exists(p) and os.path.getsize(p) > 50:
        return json.load(open(p))
    url = "https://funding.tech.eu/api/v1/rounds?limit=200" + (f"&after={after}" if after else "")
    for attempt in range(6):
        try:
            req = urllib.request.Request(url, headers=UA)
            body = urllib.request.urlopen(req, timeout=90).read().decode()
            json.loads(body)  # sanity
            open(p, "w").write(body)
            time.sleep(1.0)  # pace only live fetches
            return json.loads(body)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                if attempt >= 1:  # quota exhausted — stop, keep what we have
                    raise RuntimeError(f"429 quota on page {idx}")
                wait = max(int(e.headers.get("Retry-After") or 0), 45)
                print(f"  429 on page {idx} — backoff {wait}s")
                time.sleep(wait)
            else:
                time.sleep(2 * (attempt + 1))
        except Exception:
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"page {idx} failed after retries")


def fold(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return "".join(c for c in s if c.isalnum() or c == " ").strip()


# ---- geo gazetteer (same approach as build-data.py) ------------------------
CITIES = json.loads(fetch("https://raw.githubusercontent.com/lutangar/cities.json/master/cities.json", "cities.json"))
CC2NAME = json.load(open(os.path.join(OUT, "countries.json")))
NAME_OVERRIDE = {"Netherlands, Kingdom of the": "Netherlands", "United States of America": "United States",
                 "United Kingdom of Great Britain and Northern Ireland": "United Kingdom",
                 "Korea, Republic of": "South Korea", "Taiwan, Province of China": "Taiwan",
                 "Russian Federation": "Russia", "Viet Nam": "Vietnam", "Türkiye": "Turkey",
                 "Czechia": "Czech Republic", "Iran, Islamic Republic of": "Iran"}
cc2name = dict(CC2NAME)
for k, v in NAME_OVERRIDE.items():
    cc2name = {cc: (v if n == k else n) for cc, n in cc2name.items()}
name2cc = {v.lower(): k for k, v in cc2name.items()}
fold_idx = {}
for c in CITIES:
    nm, cc = fold(c.get("name")), (c.get("country") or "").upper()
    try:
        lat, lon = float(c["lat"]), float(c["lng"])
    except Exception:
        continue
    fold_idx.setdefault((nm, cc), (lat, lon))
    fold_idx.setdefault((nm, None), (lat, lon))
MANUAL = {"silicon valley": (37.39, -122.08), "london": (51.5074, -0.1278)}
ALIAS = {"new york": "new york city", "nyc": "new york city", "milano": "milan", "munchen": "munich",
         "bangalore": "bengaluru", "washington dc": "washington", "kiev": "kyiv"}


def norm_cc(v):
    v = (v or "").strip()
    if not v:
        return None
    return v.upper() if len(v) == 2 else name2cc.get(v.lower())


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


def slug(s):
    return "".join(ch if ch.isalnum() else "-" for ch in (s or "").lower()).strip("-")


# ---- EU rounds (funding.tech.eu) -------------------------------------------
print("· funding.tech.eu — paging rounds…")
rounds_eu, cursor, pages = [], None, 0
partial = False
while True:
    try:
        b = te_page(pages, cursor)
    except RuntimeError as e:
        partial = True
        print(f"  stop paging — {e}; publishing what is cached")
        break
    rounds_eu.extend(b.get("data", []))
    cursor = b.get("nextCursor")
    pages += 1
    if pages % 25 == 0:
        print(f"  … {len(rounds_eu)} rounds ({pages} pages)")
    if not cursor or not b.get("data"):
        break
print(f"  total EU rounds: {len(rounds_eu)}")

comp, coin = {}, {}
skipped = 0
for r in rounds_eu:
    co = r.get("company") or {}
    cc = norm_cc(co.get("country"))
    city = co.get("city") or ""
    ll = geocode(city, cc)
    if not ll:
        skipped += 1
        continue
    key = co.get("id") or slug(co.get("name"))
    e = comp.setdefault(key, {"n": co.get("name"), "c": cc or "", "ci": city,
                              "lo": round(ll[1], 4), "la": round(ll[0], 4),
                              "se": [s for s in (co.get("sectors") or [])][:4],
                              "y": str(co.get("founded") or "")[:4], "r": 0, "tot": 0, "last": None, "inv": {}})
    e["r"] += 1
    amt = r.get("amountEur") or 0
    e["tot"] += amt
    d = r.get("date") or ""
    if not e["last"] or d > e["last"]["d"]:
        e["last"] = {"d": d, "st": r.get("stage") or "", "amt": amt, "inv": (r.get("investors") or [])[:6]}
    for iv in (r.get("investors") or []):
        iv = iv.strip()
        if iv and not any(ch.isdigit() for ch in iv):
            e["inv"][iv] = e["inv"].get(iv, 0) + 1
    # co-investment edges (organisation investors only)
    invs = sorted({i.strip() for i in (r.get("investors") or []) if i and i.strip() and not any(ch.isdigit() for ch in i)})[:8]
    for i in range(len(invs)):
        for j in range(i + 1, len(invs)):
            kk = (invs[i], invs[j]) if invs[i] < invs[j] else (invs[j], invs[i])
            coin[kk] = coin.get(kk, 0) + 1

startups = []
for e in comp.values():
    e["inv"] = sorted(e["inv"], key=lambda k: -e["inv"][k])[:6]
    startups.append(e)
startups.sort(key=lambda x: -(x["last"]["amt"] if x["last"] else 0))
print(f"  EU startups geocoded: {len(startups)} (skipped {skipped} without a resolvable city)")

coinvest = sorted(([a, b, n] for (a, b), n in coin.items() if n >= 2), key=lambda x: -x[2])[:300]
print(f"  co-investment pairs (≥2 shared deals): {len(coinvest)}")


# ---- World rounds (fundraisingfox) → insights ------------------------------
print("· fundraisingfox — rounds.csv…")
ff = list(csv.DictReader(io.StringIO(fetch(
    "https://raw.githubusercontent.com/fundraisingfox/data/main/rounds.csv", "ff_rounds.csv").decode("utf-8", "replace"))))
by_year, by_stage, by_basis = {}, {}, {}
tot_usd = 0.0
for r in ff:
    y = (r.get("announced_on") or "")[:4]
    a = 0.0
    try:
        a = float(r.get("amount_usd") or 0)
    except Exception:
        a = 0.0
    tot_usd += a
    if y:
        s = by_year.setdefault(y, {"rounds": 0, "amount": 0, "disclosed": 0})
        s["rounds"] += 1
        s["amount"] += a
        s["disclosed"] += 1 if r.get("amount_usd") else 0
    st = r.get("stage") or "Undisclosed"
    by_stage[st] = by_stage.get(st, 0) + 1
    bs = r.get("basis") or "?"
    by_basis[bs] = by_basis.get(bs, 0) + 1
rounds_stats = {"generated": datetime.date.today().isoformat(),
                "source": "fundraisingfox/data rounds.csv (CC BY 4.0)",
                "rounds": len(ff), "companies": len({r["company_slug"] for r in ff}),
                "totalUsd": round(tot_usd), "byYear": by_year, "byStage": by_stage, "byBasis": by_basis}
print(f"  world rounds: {len(ff)} · by year {min(by_year)}–{max(by_year)}")


def dump(name, obj):
    with open(os.path.join(OUT, name), "w") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{name}: {os.path.getsize(os.path.join(OUT, name))//1024} KB")


dump("startups.json", startups)
dump("coinvest.json", coinvest)
dump("rounds-stats.json", rounds_stats)

# ---- meta ------------------------------------------------------------------
meta = json.load(open(os.path.join(OUT, "meta.json")))
meta["generated"] = datetime.date.today().isoformat()
meta["startups"] = len(startups)
meta["rounds_eu"] = len(rounds_eu)
meta["rounds_eu_partial"] = partial
meta["rounds_world"] = len(ff)
meta["sources"] = meta.get("sources", []) + [
    {"layer": "rounds-eu", "name": "Tech.eu Funding Explorer",
     "url": "https://funding.tech.eu", "license": "CC BY 4.0"},
    {"layer": "rounds-world", "name": "fundraisingfox/data — rounds.csv",
     "url": "https://github.com/fundraisingfox/data", "license": "CC BY 4.0"},
]
# de-dup sources by url
seen, src = set(), []
for s in meta["sources"]:
    if s["url"] not in seen:
        seen.add(s["url"]); src.append(s)
meta["sources"] = src
json.dump(meta, open(os.path.join(OUT, "meta.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("meta.json updated:", {k: meta[k] for k in ("generated", "funds", "investors", "startups", "rounds_eu", "rounds_world")})

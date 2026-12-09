# Minerve Globe

**Every venture fund and investor, on one living globe.**

A YC-Globe-style map of the venture world — for capital, not startups. A MapLibre GL
globe (v5 globe projection) plots every fund and every investor as a point, clustered,
filterable and clickable. Styled in Minerve's « matière » DA: deep-green field, a single
cream accent, Hanken Grotesk / JetBrains Mono.

- **Funds** — 13,525 mapped, in 136 countries
- **Investors** — 1,417 mapped
- **Startups** — 22,040 mapped (Europe + UK), each with its last round, amount and investors
- Toggle **Funds ↔ Investors ↔ Startups**, filter by type, headquarters, stage, sector, ticket, and search by name.
- **Database** tab — the current filtered view as a browseable table (same filters, click a row for the card, Export CSV).
- Startups layer: filter by **raised in the last 12 months**.
- **Verified** date + source on every card; **Export CSV** of the current view.

Cadrage et décisions produit (CDC §9.3) : [`CADRAGE.md`](./CADRAGE.md).

## Stack

Vite + vanilla JS + [`maplibre-gl`](https://maplibre.org) v5 (globe projection). Basemap
tiles from [OpenFreeMap](https://openfreemap.org) (no API key), restyled inline to the
Minerve palette. No framework, no server.

## Develop / build

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # -> dist/  (static)
npm run preview
```

## Data

Two open datasets, both **CC BY 4.0** (attribution required):

| Layer | Source | Rows |
|---|---|---|
| Funds | [fundraisingfox/data](https://github.com/fundraisingfox/data) `firms.csv` | 18,056 firms → 13,525 with a geocodable HQ city |
| Investors | [vclist.org/data](https://vclist.org/data) | 1,423 investors → 1,417 geocoded |
| Startups (EU) | [Tech.eu Funding Explorer](https://funding.tech.eu) API | 52,755 rounds → 22,040 companies geocoded, with per-round investors |
| World rounds → insights | [fundraisingfox/data](https://github.com/fundraisingfox/data) `rounds.csv` | 145,784 company rounds (date, stage, amount) |

HQ cities are geocoded offline against [`lutangar/cities.json`](https://github.com/lutangar/cities.json)
(172k cities) with ISO-3166 country codes. Rebuild the payloads with:

```bash
python3 scripts/build-data.py     # -> public/data/{funds,investors,countries}.json
python3 scripts/build-rounds.py   # -> public/data/{startups,coinvest,rounds-stats}.json
```

Tile data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors,
served by OpenFreeMap. Map rendering by MapLibre.

> Firms without a resolvable HQ city (4,078) are not plotted; the 136-country figure
> counts both layers.

## Layout

```
index.html            shell (header, hero, filters, legend, detail card)
src/style.css         Minerve DA tokens + UI
src/main.js           map, layers, clustering, filters, detail card, idle spin
public/data/*.json    generated payloads
public/brand/*        sigma mark
scripts/build-data.py data pipeline
```

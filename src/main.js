import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const $ = (s, r = document) => r.querySelector(s);

/* ------------------------------------------------------------------ vocab */
const TYPE_LABEL = {
  vc: 'Venture', pe: 'Private Equity', cvc: 'Corporate VC', family_office: 'Family Office',
  accelerator: 'Accelerator', impact: 'Impact', institutional: 'Institutional',
  angel_network: 'Angel Network', angel: 'Angel', 'angel-network': 'Angel Network',
  other: 'Other', crossover: 'Crossover', foundation: 'Foundation', fund_of_funds: 'Fund of Funds',
  govt_fund: 'Government', grant_agency: 'Grant Agency', growth: 'Growth', lender: 'Lender',
  platform: 'Platform', venture_studio: 'Venture Studio', incubator: 'Incubator',
  'micro-vc': 'Micro-VC', studio: 'Studio',
};
const slug = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const cap = (s) => (s || '').replace(/\b\w/g, (c) => c.toUpperCase());
const typeLabel = (t) => (t ? TYPE_LABEL[t] || cap(t.replace(/[_-]/g, ' ')) : '—');

const STAGE_MAP = {
  seed: 'Seed', preseed: 'Pre-Seed', 'pre-seed': 'Pre-Seed', 'series-a': 'Series A',
  'series-a2': 'Series A', 'series-b': 'Series B', 'series-b2': 'Series B', 'series-c': 'Series C',
  'series-c-plus': 'Series C', 'series-d': 'Series D', growth: 'Growth', venture: 'Venture',
  'pre-ipo': 'Pre-IPO', early: 'Early', late: 'Late', 'sector-agnostic': 'Sector Agnostic',
};
const canonStage = (s) => slug(s) || 'other';
const stageLabel = (s) => STAGE_MAP[slug(s)] || cap(s || '');

const fmtMoney = (v) => {
  if (v == null || v === '' || isNaN(v)) return null;
  v = Number(v);
  if (!v) return '$0';
  if (v >= 1e9) return '$' + +(v / 1e9).toFixed(v >= 1e10 ? 0 : 1) + 'B';
  if (v >= 1e6) return '$' + +(v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M';
  if (v >= 1e3) return '$' + Math.round(v / 1e3) + 'k';
  return '$' + v;
};

const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00Z');
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

const fmtEur = (v) => {
  if (v == null || v === '' || isNaN(v) || !Number(v)) return null;
  v = Number(v);
  if (v >= 1e9) return '€' + +(v / 1e9).toFixed(v >= 1e10 ? 0 : 1) + 'B';
  if (v >= 1e6) return '€' + +(v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M';
  if (v >= 1e3) return '€' + Math.round(v / 1e3) + 'k';
  return '€' + v;
};

/* ------------------------------------------------------------------ style */
const MAP_STYLE = {
  version: 8,
  name: 'Minerve',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { ofm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#0b1614' } },
    {
      id: 'landcover', type: 'fill', source: 'ofm', 'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass', 'scrub', 'farmland', 'snow', 'ice']]],
      paint: { 'fill-color': '#16241f', 'fill-opacity': 0.5 },
    },
    { id: 'water', type: 'fill', source: 'ofm', 'source-layer': 'water', paint: { 'fill-color': '#0a1514' } },
    {
      id: 'coast', type: 'line', source: 'ofm', 'source-layer': 'water',
      paint: { 'line-color': 'rgba(247,245,239,0.09)', 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 6, 1] },
    },
    {
      id: 'country', type: 'line', source: 'ofm', 'source-layer': 'boundary',
      filter: ['==', ['get', 'admin_level'], 2],
      paint: { 'line-color': 'rgba(247,245,239,0.15)', 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 4, 1, 8, 1.6] },
    },
    {
      id: 'place-country', type: 'symbol', source: 'ofm', 'source-layer': 'place',
      filter: ['==', ['get', 'class'], 'country'],
      layout: {
        'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 1, 9, 4, 12], 'text-transform': 'uppercase',
        'text-letter-spacing': 0.22, 'text-max-width': 6,
      },
      paint: { 'text-color': 'rgba(247,245,239,0.32)', 'text-halo-color': 'rgba(10,21,20,0.7)', 'text-halo-width': 1 },
    },
    {
      id: 'place-city', type: 'symbol', source: 'ofm', 'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
      layout: {
        'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10, 9, 13], 'text-max-width': 7,
        'text-offset': [0, 0.35], 'text-anchor': 'top',
      },
      paint: { 'text-color': 'rgba(247,245,239,0.5)', 'text-halo-color': 'rgba(10,21,20,0.8)', 'text-halo-width': 1 },
    },
  ],
};

/* ------------------------------------------------------------------ state */
let active = 'funds';
let view = 'globe';
const DATA = { funds: [], investors: [], startups: [] };
let COUNTRY = {};
let current = [];
const F = { q: '', type: '', country: '', stage: '', sector: '', ticket: '', raised12: false };
let map;
let META = {};

const TICKETS = [
  ['', 'Any ticket'],
  ['0-250k', 'Up to $250k', 0, 250000],
  ['250k-1m', '$250k – $1M', 250000, 1000000],
  ['1m-5m', '$1M – $5M', 1000000, 5000000],
  ['5m-20m', '$5M – $20M', 5000000, 20000000],
  ['20m+', '$20M+', 20000000, Infinity],
];

const pass = (d) => {
  if (F.q && !(d.n || '').toLowerCase().includes(F.q)) return false;
  if (F.country && d.c !== F.country) return false;
  if (active === 'startups') {
    if (F.sector && !(d.se || []).some((s) => slug(s) === F.sector)) return false;
    if (F.stage && !(d.last && canonStage(d.last.st) === F.stage)) return false;
    if (F.raised12) {
      const cutoff = Date.now() - 365 * 864e5;
      if (!d.last || !d.last.d || new Date(d.last.d + 'T00:00:00Z').getTime() < cutoff) return false;
    }
    return true;
  }
  if (F.type && d.t !== F.type) return false;
  if (F.stage && !(d.st || []).some((s) => canonStage(s) === F.stage)) return false;
  if (F.sector && !(d.se || []).some((s) => slug(s) === F.sector)) return false;
  if (F.ticket) {
    const t = TICKETS.find((x) => x[0] === F.ticket);
    if (t) {
      const lo = d.cmin != null && d.cmin !== '' ? Number(d.cmin) : null;
      const hi = d.cmax != null && d.cmax !== '' ? Number(d.cmax) : null;
      if (lo == null && hi == null) return false;
      const a = lo == null ? 0 : lo, b = hi == null ? Infinity : hi;
      if (!(a <= t[3] && b >= t[2])) return false;
    }
  }
  return true;
};

const fc = (arr) => ({
  type: 'FeatureCollection',
  features: arr.map((d, i) => ({
    type: 'Feature',
    properties: { i, n: d.n, t: d.t || '', c: d.c || '' },
    geometry: { type: 'Point', coordinates: [d.lo, d.la] },
  })),
});

/* ------------------------------------------------------------------ map */
function initMap() {
  map = new maplibregl.Map({
    container: 'map', style: MAP_STYLE, center: [8, 24], zoom: 1.8, minZoom: 0.6, maxZoom: 12,
    attributionControl: false, dragRotate: false,
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  window.__map = map; // debug handle

  map.on('load', () => {
    try { map.setProjection({ type: 'globe' }); } catch (e) { /* older build */ }
    map.addSource('pts', {
      type: 'geojson', data: fc([]), cluster: true, clusterRadius: 46, clusterMaxZoom: 5, clusterMinPoints: 2,
    });
    map.addLayer({
      id: 'pt-halo', type: 'circle', source: 'pts', filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 4, 5, 10, 10, 26],
        'circle-color': '#FBE7CE', 'circle-opacity': 0.12, 'circle-blur': 1,
      },
    });
    map.addLayer({
      id: 'pt', type: 'circle', source: 'pts', filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.3, 4, 2.6, 8, 4.2, 12, 7],
        'circle-color': '#FBE7CE', 'circle-opacity': 0.92,
        'circle-stroke-color': 'rgba(10,21,20,0.55)', 'circle-stroke-width': 0.4,
      },
    });
    map.addLayer({
      id: 'cl', type: 'circle', source: 'pts', filter: ['has', 'point_count'],
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 12, 3, 18, 6, 26],
        'circle-color': 'rgba(251,231,206,0.10)', 'circle-stroke-color': '#FBE7CE', 'circle-stroke-width': 1.2,
      },
    });
    map.addLayer({
      id: 'cl-n', type: 'symbol', source: 'pts', filter: ['has', 'point_count'],
      layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 11.5 },
      paint: { 'text-color': '#FBE7CE' },
    });

    wire();
    refresh();
    spin();
  });
}

const popup = () => {
  if (!map._mvnPopup) {
    map._mvnPopup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
  }
  return map._mvnPopup;
};

function wire() {
  map.on('click', 'pt', (e) => openCard(current[e.features[0].properties.i]));
  map.on('mouseenter', 'pt', (e) => {
    map.getCanvas().style.cursor = 'pointer';
    const p = e.features[0].properties;
    popup().setLngLat(e.features[0].geometry.coordinates).setHTML(`<b>${p.n}</b>`).addTo(map);
  });
  map.on('mouseleave', 'pt', () => { map.getCanvas().style.cursor = ''; popup().remove(); });
  map.on('click', 'cl', (e) => {
    const f = map.queryRenderedFeatures(e.point, { layers: ['cl'] })[0];
    if (!f) return;
    map.getSource('pts').getClusterExpansionZoom(f.properties.cluster_id)
      .then((z) => map.easeTo({ center: f.geometry.coordinates, zoom: z + 0.2 }));
  });
  map.on('mouseenter', 'cl', () => { map.getCanvas().style.cursor = 'zoom-in'; });
  map.on('mouseleave', 'cl', () => { map.getCanvas().style.cursor = ''; });
  map.on('click', (e) => {
    const hits = map.queryRenderedFeatures(e.point, { layers: ['pt', 'cl'] });
    if (!hits.length) closeCard();
  });
}

function refresh() {
  current = DATA[active].filter(pass);
  const src = map && map.getSource('pts');
  if (src) src.setData(fc(current));
  $('#count').textContent = current.length.toLocaleString('en-US');
  $('#count-lbl').textContent = active;
  if (view === 'db') renderDB();
}

/* ------------------------------------------------------------------ export */
function hostOf(url) {
  if (!url) return '';
  try { return new URL(/^https?:/.test(url) ? url : 'https://' + url).hostname.replace(/^www\./, ''); }
  catch (e) { return ''; }
}
// CSV columns per layer — the column picker toggles which ones get exported.
const CSV_COLS = {
  funds: [
    ['n', 'Name', (d) => d.n], ['t', 'Type', (d) => d.t], ['c', 'Country', (d) => d.c], ['ci', 'City', (d) => d.ci],
    ['y', 'Founded', (d) => d.y], ['st', 'Stages', (d) => d.st], ['se', 'Sectors', (d) => d.se],
    ['cmin', 'Check min (USD)', (d) => d.cmin], ['cmax', 'Check max (USD)', (d) => d.cmax], ['pc', 'Portfolio', (d) => d.pc],
    ['ex', 'Exits', (d) => d.ex], ['led', 'Led rounds', (d) => d.led], ['d', 'Domain', (d) => d.d],
  ],
  investors: [
    ['n', 'Name', (d) => d.n], ['t', 'Type', (d) => d.t], ['c', 'Country', (d) => d.c], ['ci', 'City', (d) => d.ci],
    ['y', 'Founded', (d) => d.y], ['st', 'Stages', (d) => d.st], ['se', 'Sectors', (d) => d.se],
    ['aum', 'AUM (USD)', (d) => d.aum], ['fs', 'Fund size (USD)', (d) => d.fs], ['fn', 'Fund', (d) => d.fn],
    ['pf', 'Portfolio', (d) => d.pf], ['pt', 'Partners', (d) => d.pt], ['w', 'Website', (d) => d.w],
  ],
  startups: [
    ['n', 'Name', (d) => d.n], ['c', 'Country', (d) => d.c], ['ci', 'City', (d) => d.ci], ['se', 'Sectors', (d) => d.se],
    ['ls', 'Last round', (d) => d.last && d.last.st], ['la', 'Raised (EUR)', (d) => d.last && d.last.amt],
    ['ld', 'Last date', (d) => d.last && d.last.d], ['tot', 'Total raised (EUR)', (d) => d.tot],
    ['r', 'Rounds', (d) => d.r], ['inv', 'Investors', (d) => (d.last && d.last.inv) || d.inv],
  ],
};
const csvSel = {
  funds: new Set(CSV_COLS.funds.map((c) => c[0])),
  investors: new Set(CSV_COLS.investors.map((c) => c[0])),
  startups: new Set(CSV_COLS.startups.map((c) => c[0])),
};
const esc = (v) => {
  if (v == null) return '';
  const s = Array.isArray(v) ? v.join('; ') : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
function renderColsMenu() {
  const el = $('#db-cols-menu'); if (!el) return;
  el.innerHTML = CSV_COLS[active].map((c) =>
    `<label class="col-opt"><input type="checkbox" data-col="${c[0]}"${csvSel[active].has(c[0]) ? ' checked' : ''}><span>${html(c[1])}</span></label>`).join('');
}
function toCSV() {
  const cs = CSV_COLS[active].filter((c) => csvSel[active].has(c[0]));
  const today = new Date().toISOString().slice(0, 10);
  const out = [cs.map((c) => c[1]).concat(['Verified', 'Export date']).join(',')];
  for (const d of current) out.push(cs.map((c) => esc(c[2](d))).concat([META.generated || '', today]).join(','));
  return out.join('\r\n');
}

function exportCSV() {
  const blob = new Blob([toCSV()], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `minerve-globe-${active}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
window.__toCSV = toCSV; // debug/test handle (mirrors window.__map)

/* ------------------------------------------------------------------ database */
// Columns of the browseable table — mirrors the CSV view but human-readable.
const COLS = {
  funds: [
    ['Company', (d) => d.n],
    ['Type', (d) => typeLabel(d.t)],
    ['Headquarters', (d) => [d.ci, COUNTRY[d.c] || d.c].filter(Boolean).join(', ')],
    ['Founded', (d) => d.y],
    ['Stages', (d) => (d.st || []).map(stageLabel).join(', ')],
    ['Sectors', (d) => (d.se || []).map(cap).join(', ')],
    ['Check', (d) => (d.cmin || d.cmax ? `${fmtMoney(d.cmin) || '—'}–${fmtMoney(d.cmax) || '—'}` : '')],
    ['Portfolio', (d) => (d.pc ? d.pc.toLocaleString('en-US') : '')],
    ['Exits', (d) => (d.ex ? d.ex.toLocaleString('en-US') : '')],
    ['Website', (d) => d.d],
  ],
  investors: [
    ['Investor', (d) => d.n],
    ['Type', (d) => typeLabel(d.t)],
    ['Headquarters', (d) => [d.ci, COUNTRY[d.c] || d.c].filter(Boolean).join(', ')],
    ['AUM', (d) => fmtMoney(d.aum)],
    ['Fund', (d) => [d.fn, fmtMoney(d.fs)].filter(Boolean).join(' · ')],
    ['Stages', (d) => (d.st || []).map(stageLabel).join(', ')],
    ['Sectors', (d) => (d.se || []).map(cap).join(', ')],
    ['Portfolio', (d) => (d.pf || []).join(', ')],
    ['Partners', (d) => (d.pt || []).join(', ')],
    ['Website', (d) => d.w],
  ],
  startups: [
    ['Company', (d) => d.n],
    ['Headquarters', (d) => [d.ci, COUNTRY[d.c] || d.c].filter(Boolean).join(', ')],
    ['Sectors', (d) => (d.se || []).map(cap).join(', ')],
    ['Last round', (d) => (d.last && d.last.st ? stageLabel(d.last.st) : '')],
    ['Raised', (d) => fmtEur(d.last && d.last.amt)],
    ['Date', (d) => fmtDate(d.last && d.last.d)],
    ['Total raised', (d) => fmtEur(d.tot)],
    ['Rounds', (d) => (d.r ? String(d.r) : '')],
    ['Investors', (d) => ((d.last && d.last.inv) || d.inv || []).join(', ')],
  ],
};
const DB_MAX = 500; // ponytail: DOM render cap — narrow the search or Export CSV for the full set
const html = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function logoHtml(d) {
  const host = active === 'funds' ? (d.d || '') : active === 'investors' ? hostOf(d.w) : '';
  const mono = String(d.n || '?').replace(/[^A-Za-z0-9]/g, '').charAt(0).toUpperCase() || '?';
  const img = host
    ? `<img loading="lazy" alt="" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" onerror="this.remove()">`
    : '';
  return `<span class="db-logo" aria-hidden="true">${html(mono)}${img}</span>`;
}

function renderDB() {
  if (view !== 'db') return;
  const cols = COLS[active] || [];
  $('#db-head').innerHTML = '<tr>' + cols.map((c) => `<th>${c[0]}</th>`).join('') + '</tr>';
  const shown = current.slice(0, DB_MAX);
  let rows = shown.map((d, i) =>
    `<tr data-i="${i}">` + cols.map((c, j) => (j === 0
      ? `<td class="c-name">${logoHtml(d)}${html(c[1](d))}</td>`
      : `<td>${html(c[1](d))}</td>`)).join('') + '</tr>').join('');
  if (current.length > shown.length) {
    rows += `<tr class="db-more"><td colspan="${cols.length}">Showing ${shown.length.toLocaleString('en-US')} of ${current.length.toLocaleString('en-US')} · narrow the search, or Export CSV for all</td></tr>`;
  }
  $('#db-body').innerHTML = rows;
  $('#db-count').textContent = current.length.toLocaleString('en-US');
  $('#db-label').textContent = active;
}

function setView(v) {
  if (v === view) return;
  view = v;
  document.querySelectorAll('#view .seg-btn').forEach((b) => {
    const on = b.dataset.view === v;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const isDB = v === 'db';
  $('#db').hidden = !isDB;
  $('.hero').hidden = isDB;
  $('.legend').hidden = isDB;
  $('#map').style.visibility = isDB ? 'hidden' : 'visible';
  closeCard();
  if (isDB) refresh();
}

/* ------------------------------------------------------------------ filters */
function buildFilters() {
  const arr = DATA[active] || [];
  const isStartup = active === 'startups';
  $('#fg-type').hidden = isStartup;
  $('#fg-ticket').hidden = isStartup;
  $('#fg-raised').hidden = !isStartup;

  if (isStartup) {
    $('#f-type').innerHTML = '';
    $('#f-ticket').innerHTML = '';
  } else {
    const tCount = {};
    arr.forEach((d) => { if (d.t) tCount[d.t] = (tCount[d.t] || 0) + 1; });
    const types = Object.entries(tCount).sort((a, b) => b[1] - a[1]).slice(0, 6);
    $('#f-type').innerHTML =
      `<button class="chip${F.type === '' ? ' on' : ''}" data-type="">All</button>` +
      types.map(([t]) => `<button class="chip${F.type === t ? ' on' : ''}" data-type="${t}">${typeLabel(t)}</button>`).join('');
    $('#f-ticket').innerHTML =
      TICKETS.map(([v, l]) => `<option value="${v}"${F.ticket === v ? ' selected' : ''}>${l}</option>`).join('');
  }

  const cCount = {};
  arr.forEach((d) => { if (d.c) cCount[d.c] = (cCount[d.c] || 0) + 1; });
  const countries = Object.entries(cCount).sort((a, b) => b[1] - a[1]).slice(0, 30);
  $('#f-country').innerHTML =
    `<option value="">All countries</option>` +
    countries.map(([c, n]) => `<option value="${c}"${F.country === c ? ' selected' : ''}>${COUNTRY[c] || c} · ${n}</option>`).join('');

  const sCount = {};
  arr.forEach((d) => {
    const sts = isStartup ? (d.last && d.last.st ? [d.last.st] : []) : (d.st || []);
    sts.forEach((s) => { const k = canonStage(s); sCount[k] = (sCount[k] || 0) + 1; });
  });
  const stages = Object.entries(sCount).sort((a, b) => b[1] - a[1]).slice(0, 6);
  $('#f-stage').innerHTML =
    stages.map(([s]) => `<button class="chip${F.stage === s ? ' on' : ''}" data-stage="${s}">${stageLabel(s)}</button>`).join('');

  const secMap = {};
  arr.forEach((d) => (d.se || []).forEach((s) => {
    const k = slug(s);
    if (!secMap[k]) secMap[k] = { label: s, n: 0 };
    secMap[k].n++;
  }));
  const sectors = Object.entries(secMap).sort((a, b) => b[1].n - a[1].n).slice(0, 10);
  $('#f-sector').innerHTML =
    sectors.map(([k, v]) => `<button class="chip${F.sector === k ? ' on' : ''}" data-sector="${k}">${cap(v.label)}</button>`).join('');
}

function bindUI() {
  $('#f-type').addEventListener('click', (e) => {
    const b = e.target.closest('[data-type]'); if (!b) return;
    F.type = b.dataset.type; buildFilters(); refresh();
  });
  $('#f-stage').addEventListener('click', (e) => {
    const b = e.target.closest('[data-stage]'); if (!b) return;
    F.stage = F.stage === b.dataset.stage ? '' : b.dataset.stage; buildFilters(); refresh();
  });
  $('#f-sector').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sector]'); if (!b) return;
    F.sector = F.sector === b.dataset.sector ? '' : b.dataset.sector; buildFilters(); refresh();
  });
  $('#f-ticket').addEventListener('change', (e) => { F.ticket = e.target.value; refresh(); });
  $('#f-raised').addEventListener('change', (e) => { F.raised12 = e.target.checked; refresh(); });
  $('#f-country').addEventListener('change', (e) => { F.country = e.target.value; refresh(); });
  let t;
  $('#q').addEventListener('input', (e) => {
    clearTimeout(t);
    t = setTimeout(() => { F.q = e.target.value.trim().toLowerCase(); refresh(); }, 120);
  });
  $('#reset').addEventListener('click', () => {
    F.q = ''; F.type = ''; F.country = ''; F.stage = ''; F.sector = ''; F.ticket = ''; F.raised12 = false;
    $('#q').value = ''; $('#f-raised').checked = false; buildFilters(); refresh();
  });
  $('#export').addEventListener('click', exportCSV);
  $('#db-export').addEventListener('click', exportCSV);
  $('#db-body').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-i]');
    if (tr) openCard(current[Number(tr.dataset.i)]);
  });
  $('#db-cols-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    const m = $('#db-cols-menu'); if (!m) return;
    renderColsMenu();
    m.hidden = !m.hidden;
  });
  $('#db-cols-menu').addEventListener('click', (e) => {
    const box = e.target.closest('input[data-col]'); if (!box) return;
    const s = csvSel[active];
    if (box.checked) s.add(box.dataset.col); else s.delete(box.dataset.col);
  });
  document.addEventListener('click', (e) => {
    const m = $('#db-cols-menu');
    if (m && !m.hidden && !e.target.closest('.db-actions')) m.hidden = true;
  });
  $('#seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-layer]'); if (!b) return;
    setLayer(b.dataset.layer);
  });
  $('#view').addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]'); if (!b) return;
    setView(b.dataset.view);
  });
}

function setLayer(kind) {
  if (kind === active) return;
  active = kind;
  document.querySelectorAll('.seg-btn').forEach((b) => {
    const on = b.dataset.layer === kind;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  F.q = ''; F.type = ''; F.country = ''; F.stage = ''; F.sector = ''; F.ticket = ''; F.raised12 = false;
  $('#q').value = ''; $('#f-raised').checked = false;
  $('#q').placeholder = `Search ${kind}…`;
  $('#leg-label').textContent = kind;
  $('#panel').hidden = false;
  closeCard();
  if (kind === 'startups' && !DATA.startups.length) {
    $('#count').textContent = '…';
    fetch('/data/startups.json').then((r) => r.json())
      .then((d) => { DATA.startups = d; buildFilters(); refresh(); stats(); })
      .catch((e) => { console.error('startups load failed', e); });
    return;
  }
  buildFilters();
  refresh();
}

/* ------------------------------------------------------------------ card */
function closeCard() { const c = $('#card'); if (c) c.hidden = true; }

function openCard(d) {
  if (!d) return;
  const kind = active === 'funds' ? 'Fund' : active === 'investors' ? 'Investor' : 'Startup';
  const row = (k, v) => (v ? `<div class="kv"><div class="kv-k">${k}</div><div class="kv-v">${v}</div></div>` : '');
  const stages = (d.st || []).map(stageLabel).join(', ');
  const sectors = (d.se || []).map(cap).join(', ');
  const country = COUNTRY[d.c] || d.c || '';
  let body = '';
  if (active === 'funds') {
    if (d.cmin || d.cmax) body += row('Check', `${fmtMoney(d.cmin) || '—'} – ${fmtMoney(d.cmax) || '—'}`);
    body += row('Thesis', stages || '—');
    body += row('Sectors', sectors);
    body += row('Founded', d.y);
    body += row('Portfolio', d.pc ? d.pc.toLocaleString('en-US') + ' companies' : '');
    body += row('Exits', d.ex ? d.ex.toLocaleString('en-US') : '');
    body += row('Led rounds', d.led ? d.led.toLocaleString('en-US') : '');
  } else if (active === 'investors') {
    body += row('AUM', fmtMoney(d.aum));
    body += row('Fund', d.fn ? `${d.fn}${d.fs ? ' · ' + fmtMoney(d.fs) : ''}` : fmtMoney(d.fs));
    body += row('Stages', stages);
    body += row('Sectors', sectors);
    body += row('Founded', d.y);
    body += row('Portfolio', (d.pf || []).join(', '));
    body += row('Partners', (d.pt || []).join(', '));
    body += row('Notes', d.desc);
  } else {
    const last = d.last || {};
    body += row('Sectors', sectors);
    body += row('Last round', last.st ? stageLabel(last.st) : '');
    body += row('Raised', fmtEur(last.amt));
    body += row('Date', fmtDate(last.d));
    body += row('Total raised', fmtEur(d.tot));
    body += row('Rounds', d.r ? String(d.r) : '');
    body += row('Investors', (last.inv || d.inv || []).join(', '));
  }
  const link = d.w
    ? `<a class="card-link" href="${d.w}" target="_blank" rel="noopener">Website ↗</a>`
    : d.d
      ? `<a class="card-link" href="https://${d.d}" target="_blank" rel="noopener">${d.d} ↗</a>`
      : '';
  const srcName = active === 'funds' ? 'fundraisingfox/data' : active === 'investors' ? 'vclist.org' : 'Tech.eu Funding Explorer';
  const sub = typeLabel(d.t);
  $('#card').innerHTML = `
    <div class="card-head">
      <div>
        <div class="card-kind">${kind}${sub && sub !== '—' ? ' · ' + sub : ''}</div>
        <div class="card-name">${d.n}</div>
        <div class="card-city">${[d.ci, country].filter(Boolean).join(' · ')}</div>
      </div>
      <button class="card-x" id="card-x" aria-label="Close">×</button>
    </div>
    <div class="card-body">${body}${link}
      <div class="card-src">Verified ${fmtDate(META.generated)} · Source: ${srcName} (CC BY 4.0)</div>
    </div>`;
  $('#card').hidden = false;
  $('#card-x').onclick = closeCard;
}

/* ------------------------------------------------------------------ spin */
let spinOn = true;
function spin() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let last = performance.now();
  const step = (now) => {
    const dt = now - last; last = now;
    if (spinOn && view === 'globe' && !document.hidden) {
      const d = Math.min(dt, 64); // clamp so a slow frame never stalls the spin
      const c = map.getCenter();
      map.setCenter([c.lng + (d / 1000) * 2.4, c.lat]);
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  map.on('mousedown', () => { spinOn = false; });
  map.on('touchstart', () => { spinOn = false; });
  map.on('wheel', () => { spinOn = false; });
}

/* ------------------------------------------------------------------ boot */
function stats() {
  const cset = new Set([...DATA.funds.map((d) => d.c), ...DATA.investors.map((d) => d.c)]);
  cset.delete('');
  let html = `
    <div class="stat"><b>${DATA.funds.length.toLocaleString('en-US')}</b><span>Funds</span></div>
    <div class="stat"><b>${DATA.investors.length.toLocaleString('en-US')}</b><span>Investors</span></div>
    <div class="stat"><b>${cset.size}</b><span>Countries</span></div>`;
  if (DATA.startups.length) {
    html += `<div class="stat"><b>${DATA.startups.length.toLocaleString('en-US')}</b><span>Startups</span></div>`;
  }
  $('#stats').innerHTML = html;
}

async function boot() {
  try {
    const [f, i, c, m] = await Promise.all([
      fetch('/data/funds.json').then((r) => r.json()),
      fetch('/data/investors.json').then((r) => r.json()),
      fetch('/data/countries.json').then((r) => r.json()),
      fetch('/data/meta.json').then((r) => r.json()),
    ]);
    DATA.funds = f; DATA.investors = i; COUNTRY = c; META = m;
  } catch (e) {
    console.error('data load failed', e);
  }
  $('#credits').innerHTML =
    `Sources: <a href="https://github.com/fundraisingfox/data" target="_blank" rel="noopener">fundraisingfox</a> · ` +
    `<a href="https://vclist.org" target="_blank" rel="noopener">vclist.org</a> (CC BY 4.0) · ` +
    `verified ${fmtDate(META.generated)} · ` +
    `Tiles <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · ` +
    `© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · ` +
    `<a href="https://maplibre.org" target="_blank" rel="noopener">MapLibre</a>`;
  $('#db-verified').textContent = fmtDate(META.generated);
  stats();
  initMap();
  bindUI();
  buildFilters();
  refresh(); // populate count + current view without waiting for map tiles (§Database works offline)
}

boot();

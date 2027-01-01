/* --------------------------------------------------------------------- map */
let MAP = null, MAP_DATA = null, MAP_MARKERS = [], MAP_READY = false, MAP_REGIONS = null;

function countryByCode(code) {
  // the base map file labels Taiwan CN-TW; the country row is TW
  const c = code === 'CN-TW' ? 'TW' : code;
  return state.world ? state.world.countries.find((x) => x.code === c) : null;
}
function countryById(id) { return state.world ? state.world.countries.find((c) => c.id === id) : null; }
function colourFor(code) {
  let h = 0;
  for (const ch of (code || 'XX')) h = (h * 41 + ch.charCodeAt(0) * 7) % 360;
  // MapLibre's colour parser wants the comma form; the space-separated CSS syntax it rejects
  // silently, which paints every country transparent and leaves a blank map
  return `hsl(${h}, 34%, 30%)`;
}

let WORLD_LOADING = null;
async function loadWorld() {
  if (WORLD_LOADING) return WORLD_LOADING;
  WORLD_LOADING = (async () => {
    try {
      state.world = await rpc('view_world');
      if (MAP && MAP_READY) paintCountries();
      // render first: it rewrites #view, and a map built into the old container would be
      // thrown away with it, which is the map that draws once and then vanishes
      render();
    } catch (e) { fail(e); } finally { WORLD_LOADING = null; }
  })();
  return WORLD_LOADING;
}

function mapShell() {
  return `<div class="mapwrap">
    <div id="map"></div>
    <div class="map-search"><input id="map-q" type="search" placeholder="ابحث عن دولة…" autocomplete="off"><div id="map-q-list" class="q-list"></div></div>
    <div class="map-hud">
      <button class="map-btn" data-action="map-zoom" data-id="in">+</button>
      <button class="map-btn" data-action="map-zoom" data-id="out">−</button>
      <button class="map-btn" data-action="map-world">◎</button>
    </div>
    <div id="map-sheet" class="map-sheet"></div>
  </div>`;
}

function viewMap() {
  // the geography is a static file: draw it now and let the server's colours and
  // names arrive on top. Waiting for view_world before building the map held the
  // whole first paint for sixteen seconds.
  if (!MAP) initMap();
  if (!state.world) loadWorld();
  setTimeout(() => { renderSheet(); wireSearch(); }, 0);
  return mapShell();
}

function wireSearch() {
  const inp = document.getElementById('map-q');
  const list = document.getElementById('map-q-list');
  if (!inp || !list) return;
  inp.addEventListener('input', () => {
    const q = inp.value.trim();
    if (!q || !state.world) { list.innerHTML = ''; list.classList.remove('open'); return; }
    const hits = state.world.countries.filter((c) => c.name_ar.includes(q)).slice(0, 8);
    list.innerHTML = hits.map((c) => `<button class="q-hit" data-country="${c.id}"><img src="https://flagcdn.com/${c.code.toLowerCase()}.svg" style="height:13px;width:auto" alt=""><span>${esc(c.name_ar)}</span></button>`).join('');
    list.classList.toggle('open', hits.length > 0);
    list.querySelectorAll('.q-hit').forEach((b) => b.addEventListener('click', () => {
      const cid = b.dataset.country;
      inp.value = '';
      list.innerHTML = '';
      list.classList.remove('open');
      selectCountry(cid);
    }));
  });
}

async function initMap() {
  if (typeof maplibregl === 'undefined') return;
  if (MAP) {
    const live = document.getElementById('map');
    if (live && MAP.getContainer() === live) return;
    try { MAP.remove(); } catch (e) { /* already gone */ }
    MAP = null; MAP_READY = false;
  }
  // build now, colour when the world arrives: a blank frame is worse than a map that fills in
  if (!state.world) loadWorld();
  const el = document.getElementById('map');
  if (!el) return;
  // the base file is a convenience, not a dependency: if it fails the app still boots
  // and the map shows an empty frame instead of hanging
  try {
    const res = await fetch('data/world.json?v=3');
    MAP_DATA = res.ok ? await res.json() : { type: 'FeatureCollection', features: [] };
  } catch (e) { MAP_DATA = { type: 'FeatureCollection', features: [] }; }
  // extra polygons kept in a second file: some countries carry no usable ISO code in the
  // source dataset (France, Norway, Kosovo) or are too small for the simplified base file.
  try {
    const extra = await fetch('data/world-extra.json?v=1');
    if (extra.ok) {
      const more = await extra.json();
      for (const f of more.features || []) MAP_DATA.features.push(f);
    }
  } catch (e) { console.warn('world-extra unavailable', e); }
  for (const f of MAP_DATA.features) {
    const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates];
    let total = 0, bestA = -1, bestC = null;
    for (const poly of polys) {
      const ring = poly[0];
      if (!ring || ring.length < 4) continue;
      let a = 0, cx = 0, cy = 0;
      for (let i = 0; i < ring.length - 1; i++) {
        const x0 = ring[i][0], y0 = ring[i][1], x1 = ring[i + 1][0], y1 = ring[i + 1][1];
        const cr = x0 * y1 - x1 * y0;
        a += cr; cx += (x0 + x1) * cr; cy += (y0 + y1) * cr;
      }
      a = a / 2;
      const abs = Math.abs(a);
      total += abs;
      if (abs > bestA && abs > 0) { bestA = abs; bestC = [cx / (6 * a), cy / (6 * a)]; }
    }
    if (!bestC) {
      const ring = (polys[0] || [[]])[0] || [[0, 0]];
      let sx = 0, sy = 0;
      for (const q of ring) { sx += q[0]; sy += q[1]; }
      bestC = [sx / (ring.length || 1), sy / (ring.length || 1)];
    }
    f.properties.cx = bestC[0]; f.properties.cy = bestC[1];
    f.properties.area = total;
  }
  MAP = new maplibregl.Map({
    container: 'map',
    style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#071320' } }] },
    center: [26, 20], zoom: 1.2, minZoom: 0.7, maxZoom: 6, attributionControl: false, dragRotate: false
  });
  window.__MAP = MAP;
  // the shell can be re-rendered while the map is being built, which leaves the canvas in a
  // container that is no longer in the document: that is the map that draws and then vanishes
  if (document.getElementById('map') !== MAP.getContainer()) {
    try { MAP.remove(); } catch (e) { /* already gone */ }
    MAP = null; MAP_READY = false; window.__MAP = null;
    if (!window.__MAP_RETRY) { window.__MAP_RETRY = 1; return initMap(); }
    return;
  }
  MAP.on('load', () => {
    MAP_READY = true;
    // the world data and the map finish in either order. When the map wins the race the
    // source below is added with no colours on it and nothing repaints, so every country
    // stays transparent until something else happens: this keeps trying for a while.
    const settle = setInterval(() => {
      if (state.world && MAP && MAP.getSource('countries')) paintCountries();
    }, 250);
    setTimeout(() => clearInterval(settle), 20000);
    MAP.addSource('graticule', { type: 'geojson', data: graticule() });
    MAP.addLayer({ id: 'grat', type: 'line', source: 'graticule', paint: { 'line-color': '#ffffff', 'line-opacity': 0.05, 'line-width': 0.5 } });
    MAP.addSource('countries', { type: 'geojson', data: coloured() });
    MAP.addLayer({ id: 'countries-fill', type: 'fill', source: 'countries', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.85 } });
    MAP.addLayer({ id: 'countries-line', type: 'line', source: 'countries', paint: { 'line-color': '#ffffff', 'line-opacity': 0.18, 'line-width': 0.6 } });
    MAP.addSource('regions', { type: 'geojson', data: emptyFC() });
    MAP.addLayer({ id: 'regions-fill', type: 'fill', source: 'regions', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.92 } });
    MAP.addLayer({ id: 'regions-line', type: 'line', source: 'regions', paint: { 'line-color': '#0b1016', 'line-opacity': 0.5, 'line-width': 0.8 } });
    MAP.on('click', 'countries-fill', (e) => {
      const iso = e.features[0].properties.iso;
      const c = countryByCode(iso);
      if (c) selectCountry(c.id);
    });
    MAP.on('click', 'regions-fill', (e) => {
      const code = e.features[0].properties.code;
      if (code) { state.selection.region = code; renderSheet(); }
    });
    MAP.on('moveend', refreshMarkers);
    refreshMarkers();
  });
  return MAP;
}

function emptyFC() { return { type: 'FeatureCollection', features: [] }; }

function graticule() {
  const feats = [];
  for (let lon = -180; lon <= 180; lon += 20) feats.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[lon, -60], [lon, 80]] } });
  for (let lat = -60; lat <= 80; lat += 20) feats.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[-180, lat], [180, lat]] } });
  return { type: 'FeatureCollection', features: feats };
}

function coloured() {
  const fc = JSON.parse(JSON.stringify(MAP_DATA));
  for (const f of fc.features) {
    const c = countryByCode(f.properties.iso);
    f.properties.color = colourFor(f.properties.iso);
    f.properties.mine = !!(c && c.is_mine);
    f.properties.name_ar = c ? c.name_ar : f.properties.name;
    if (c && c.is_faction) { f.properties.color = '#3a3f47'; }
  }
  return fc;
}

function paintCountries() {
  if (!MAP || !MAP.getSource('countries')) return;
  MAP.getSource('countries').setData(coloured());
  refreshMarkers();
}

function refreshMarkers() {
  if (!MAP || !MAP_READY || !state.world) return;
  for (const m of MAP_MARKERS) m.remove();
  MAP_MARKERS = [];
  const b = MAP.getBounds();
  const z = MAP.getZoom();
  const minArea = z > 3 ? 0 : z > 2 ? 0.35 : z > 1.4 ? 1.2 : 3.2;
  const cand = MAP_DATA.features
    .filter((f) => {
      const p = f.properties;
      const c = countryByCode(p.iso);
      return c && !c.is_faction && b.contains([p.cx, p.cy]) && (p.area || 0) >= minArea;
    })
    .sort((a, z2) => (z2.properties.area || 0) - (a.properties.area || 0));
  const placed = [];
  for (const f of cand) {
    if (MAP_MARKERS.length >= 14) break;
    const p = MAP.project([f.properties.cx, f.properties.cy]);
    if (placed.some((q) => Math.abs(q.x - p.x) < 62 && Math.abs(q.y - p.y) < 22)) continue;
    placed.push(p);
    const c = countryByCode(f.properties.iso);
    const el = document.createElement('button');
    el.className = 'map-label';
    el.innerHTML = '<img src="https://flagcdn.com/' + f.properties.iso.toLowerCase() + '.svg" style="height:12px;width:auto" alt=""><span>' + esc(c.name_ar) + '</span>';
    el.addEventListener('click', () => selectCountry(c.id));
    MAP_MARKERS.push(new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([f.properties.cx, f.properties.cy]).addTo(MAP));
  }
  const own = state.world.mine ? state.world.countries.find((c) => c.id === state.world.mine) : null;
  const r0 = (state.world && state.world.my_regions) ? state.world.my_regions.find((r) => r.mine) : null;
  if (own && r0) {
    const el = document.createElement('button');
    el.className = 'map-label mine';
    el.innerHTML = '<span>' + esc(own.name_ar) + '</span>';
    el.addEventListener('click', () => selectCountry(own.id));
    MAP_MARKERS.push(new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([r0.y, r0.x]).addTo(MAP));
  }
}

async function selectCountry(id) {
  const c = countryById(id);
  if (!c) return;
  state.selection.country = id;
  state.selection.region = null;
  renderSheet(true);
  try { state.countryMap = await rpc('view_country_map', { p_country: id }); } catch (e) { fail(e); return; }
  fitCountry(c.code);
  loadRegionShapes(c);
  renderSheet();
}

function fitCountry(code) {
  const f = MAP_DATA.features.find((x) => x.properties.iso === code);
  if (!f || !MAP) return;
  const b = new maplibregl.LngLatBounds();
  const walk = (a) => { if (typeof a[0] === 'number') b.extend(a); else a.forEach(walk); };
  walk(f.geometry.coordinates);
  MAP.fitBounds(b, { padding: 24, maxZoom: 4.2, duration: 700 });
}

async function loadRegionShapes(c) {
  const f = MAP_DATA.features.find((x) => x.properties.iso === c.code);
  const iso3 = f && f.properties.iso3;
  if (!iso3) return;
  try {
    const meta = await (await fetch('https://www.geoboundaries.org/api/current/gbOpen/' + iso3 + '/ADM1/')).json();
    const gj = await (await fetch(meta.simplifiedGeometryGeoJSON)).json();
    const regions = (state.countryMap ? state.countryMap.regions : []).filter((r) => r.x != null && r.y != null);
    const used = {};
    const fc = { type: 'FeatureCollection', features: [] };
    for (const feat of gj.features) {
      const g = feat.geometry;
      if (!g) continue;
      const ring = g.type === 'Polygon' ? g.coordinates[0] : g.coordinates[0][0];
      if (!ring || !ring.length) continue;
      let sx = 0, sy = 0;
      for (const q of ring) { sx += q[0]; sy += q[1]; }
      const cx = sx / ring.length, cy = sy / ring.length;
      let best = null, bestD = 9e9;
      for (const r of regions) {
        const d = (r.x - cy) * (r.x - cy) + (r.y - cx) * (r.y - cx);
        if (d < bestD) { bestD = d; best = r; }
      }
      if (!best || bestD > 6) continue;
      if (used[best.id]) continue;
      used[best.id] = 1;
      let hh = 0;
      for (const ch of (best.code || 'x')) hh = (hh * 31 + ch.charCodeAt(0)) % 360;
      // MapLibre rejects the space-separated CSS colour syntax and paints nothing, so the
      // region fills must use the comma form or every region on the map stays invisible
      const l = 24 + (hh % 12);
      const col = best.mine ? `hsl(38, 36%, ${l}%)` : `hsl(${(hueOf(c.code) + hh % 18 - 9 + 360) % 360}, 32%, ${l}%)`;
      fc.features.push({ type: 'Feature', properties: { code: best.id, color: col, name: best.name_ar }, geometry: g });
    }
    if (MAP && MAP.getSource('regions')) MAP.getSource('regions').setData(fc);
  } catch (e) { console.warn('region shapes unavailable', e && e.message); }
}

function hueOf(code) {
  let h = 0;
  for (const ch of (code || 'XX')) h = (h * 41 + ch.charCodeAt(0) * 7) % 360;
  return h;
}

function norm(s) { return (s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

function renderSheet(scroll) {
  const el = document.getElementById('map-sheet');
  if (!el) return;
  const m = state.countryMap;
  if (!m) { el.innerHTML = ''; el.classList.remove('open'); return; }
  const c = m.country;
  const regions = m.regions;
  const sel = regions.find((r) => r.id === state.selection.region);
  const rows = regions.slice(0, 40).map((r) => `
    <button class="reg-row ${r.id === state.selection.region ? 'sel' : ''}" data-action="pick-region" data-id="${r.id}">
      <span class="dot" style="background:${r.mine ? '#c8a25c' : colourFor(c.code)}"></span>
      <span class="rn">${esc(r.name_ar)}</span>
      ${r.battle ? '<span class="rbadge battle">معركة</span>' : ''}
      ${r.resistance != null ? `<span class="rbadge">${num(r.resistance)}</span>` : ''}
    </button>`).join('');
  el.innerHTML = `
    <div class="sheet-head">
      <img class="flag" src="https://flagcdn.com/${c.code.toLowerCase()}.svg" style="height:20px;width:auto" alt="">
      <div>
        <div class="sn">${esc(c.name_ar)}</div>
        <div class="sm">${num(regions.length)} منطقة · ${num(c.population)} نسمة · ${num(c.treasury)}</div>
      </div>
      <button class="sheet-x" data-action="close-country">✕</button>
    </div>
    ${sel ? `<div class="sheet-detail">
      <div class="kv-grid">
        <div class="kv"><div class="k">السيطرة</div><div class="v">${esc(sel.controller_name || '')}</div></div>
        <div class="kv"><div class="k">التضاريس</div><div class="v">${terrain(sel.terrain)}</div></div>
        <div class="kv"><div class="k">البنية التحتية</div><div class="v">${num(sel.infrastructure)}</div></div>
        <div class="kv"><div class="k">الدفاع</div><div class="v">${num(sel.defense_level)}</div></div>
      </div>
      ${regionResBlock(sel)}
      <div class="actions"><button class="small-btn" data-action="deploy-here" data-id="${sel.id}">انشر وحدة</button>
      ${sel.mine ? '' : (sel.adjacent_mine && sel.adjacent_mine.length
        ? `<button class="small-btn" data-action="attack-target" data-id="${sel.id}">اهجم على هذه المنطقة</button>`
        : '<span class="tag warn">لا تجاور أي منطقة لك</span>')}</div>
    </div>` : ''}
    <div class="reg-list">${rows}</div>`;
  el.classList.add('open');
  if (scroll) el.scrollTop = 0;
}
function terrain(t) {
  return ({ plain: 'سهل', mountain: 'جبل', forest: 'غابة', desert: 'صحراء', coast: 'ساحل', urban: 'حضر' })[t] || t;
}

function battlesCard(d) {
  if (!d.battles.length) return '<div class="card"><h2>المعارك</h2><p class="empty">لا معارك بعد.</p></div>';
  return `<div class="card"><h2>المعارك</h2><div class="list">${d.battles.map((b) => `
    <div class="item">
      <div class="title">${esc(b.region_name)}</div>
      <div class="sub">${esc(b.attacker_name)} ضد ${esc(b.defender_name)}</div>
      <div class="row"><span class="label">قوة المهاجم</span><span class="value">${num(b.attacker_strength)}</span></div>
      <div class="row"><span class="label">قوة المدافع</span><span class="value">${num(b.defender_strength)}</span></div>
      <div class="row"><span class="label">${b.status === 'active' ? 'الوقت المتبقي' : 'النتيجة'}</span>
        <span class="value">${b.status === 'active' ? minutesLeft(b.ends_at) : (b.winner ? esc(b.winner === d.me.country_id ? 'انتصار' : 'خسارة') : 'انتهت')}</span></div>
      <div class="sub">الجولات: ${num(b.rounds)}</div>
      ${b.status === 'active' && b.my_side === 'attacker' ? `<div class="actions"><button class="small-btn" data-action="assault" data-id="${b.id}">هجوم إضافي</button></div>` : ''}
    </div>`).join('')}</div></div>`;
}

/* what the selected region yields, and the button that takes it */
function regionResBlock(sel) {
  const cached = (state.regionRes || {})[sel.id];
  if (!cached) { loadRegionRes(sel.id); return ''; }
  const list = cached.resources || [];
  if (!list.length) return '';
  return `<div class="kv-grid" style="margin-top:8px;">
      ${list.slice(0, 2).map((r) => `<div class="kv"><div class="k">${esc(r.name_ar)}</div><div class="v">${num(r.yield)}<span style="font-size:10px;color:var(--muted)"> · ${num(cached.stamina_cost)} طاقة</span></div></div>`).join('')}
    </div>
    <div class="actions">${list.slice(0, 2).map((r) => `<button class="small-btn" data-action="gather" data-id="${sel.id}" data-res="${r.code}">اجمع ${esc(r.name_ar)}</button>`).join('')}</div>`;
}

async function loadRegionRes(id) {
  state.regionRes = state.regionRes || {};
  try {
    state.regionRes[id] = await rpc('view_region_resources', { p_region: id });
  } catch (e) {
    state.regionRes[id] = { resources: [] };
  }
  renderSheet();
}

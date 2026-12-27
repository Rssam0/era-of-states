/* عصر الحرب — client.
   The browser sends intent and renders server state. It never decides a
   price, a wage, a vote, damage or production. Every number on screen
   comes from a security-definer function on the server. */

const CFG = window.WARERA_CONFIG || { url: '', key: '', mode: 'live' };
const API = CFG.url ? CFG.url.replace(/\/$/, '') : '';
const KEY = CFG.key || '';

const el = (id) => document.getElementById(id);
const nf = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 });
const df = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
const dfTime = new Intl.DateTimeFormat('ar-EG', { hour: '2-digit', minute: '2-digit' });

const state = { token: null, me: null, data: null, tab: 'map', busy: false, selection: {}, world: null, countryMap: null, continent: 'الكل' };

/* ---------------------------------------------------------------- transport */
async function api(path, options = {}) {
  const headers = Object.assign({ apikey: KEY, 'Content-Type': 'application/json' }, options.headers || {});
  // only a real session JWT goes in Authorization. The publishable key is
  // sent in apikey alone: GoTrue rejects it as a bearer ("Invalid API key").
  if (state.token && state.token.startsWith('eyJ')) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(`${API}${path}`, Object.assign({}, options, { headers }));
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch (e) { body = text; }
  if (!res.ok) {
    const msg = (body && (body.message || body.error_description || body.msg || body.error)) || `HTTP ${res.status}`;
    // an expired anonymous session must not strand the player on the entry screen
    if ((res.status === 401 || res.status === 403) && /jwt expired|invalid jwt|token is expired/i.test(msg) && !options._retried) {
      localStorage.removeItem('warera_token');
      localStorage.removeItem('warera_refresh');
      state.token = null;
      await signIn();
      return api(path, Object.assign({}, options, { _retried: true }));
    }
    throw new Error(msg);
  }
  return body;
}

async function signIn() {
  if (CFG.mode === 'dev') {
    const demo = new URLSearchParams(location.search).get('demo');
    if (demo) { state.token = demo; return demo; }
  }
  if (state.token) return state.token;
  const saved = localStorage.getItem('warera_token');
  if (saved && saved.startsWith('eyJ')) { state.token = saved; return saved; }
  localStorage.removeItem('warera_token');
  const body = await api('/auth/v1/signup', { method: 'POST', body: '{}' });
  if (!body || !body.access_token) {
    throw new Error('sign_in_failed: ' + JSON.stringify(body).slice(0, 120));
  }
  state.token = body.access_token;
  localStorage.setItem('warera_token', state.token);
  if (body.refresh_token) localStorage.setItem('warera_refresh', body.refresh_token);
  return state.token;
}

async function rpc(fn, args = {}) {
  const body = await api(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) });
  return body;
}

function key() { return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()); }

/* ------------------------------------------------------------------ helpers */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function num(v) { return v == null ? '—' : nf.format(Math.round(Number(v))); }
function dec(v) { return v == null ? '—' : nf2.format(Number(v)); }
function date(v) { return v ? df.format(new Date(v)) : '—'; }
function time(v) { return v ? dfTime.format(new Date(v)) : '—'; }
function pct(v) { return v == null ? '—' : nf2.format(Number(v) * 100) + '٪'; }
function minutesLeft(v) {
  if (!v) return '—';
  const ms = new Date(v).getTime() - Date.now();
  if (ms <= 0) return 'انتهى';
  const m = Math.floor(ms / 60000);
  return `${nf.format(m)} دقيقة`;
}
function toast(msg, bad = false) {
  const t = el('toast');
  t.textContent = msg;
  t.className = 'toast' + (bad ? ' bad' : '');
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, 4200);
}
function fail(e) {
  const map = {
    not_authenticated: 'الجلسة منتهية. أعد الدخول.',
    no_player: 'لا يوجد حساب بعد.',
    username_taken: 'الاسم مستخدم.',
    bad_username: 'الاسم غير صالح.',
    insufficient_funds: 'الرصيد لا يكفي.',
    not_your_company: 'هذه الشركة ليست لك.',
    company_limit_reached: 'وصلت إلى الحد الأقصى للشركات.',
    employee_slot_full: 'الشركة مكتملة الموظفين.',
    not_enough_stored: 'المخزون لا يكفي.',
    not_enough_inventory: 'لا تملك هذه الكمية.',
    region_not_yours: 'المنطقة ليست تحت سيطرتك.',
    not_your_territory: 'المنطقة ليست لك.',
    regions_not_adjacent: 'المنطقتان غير متجاورتين.',
    must_attack_from_your_territory: 'يجب أن تشنّ الهجوم من منطقة تحت سيطرتك.',
    target_not_adjacent: 'الهدف لا يجاور منطقة الانطلاق.',
    no_units: 'لا توجد وحدات.',
    battle_exists: 'هناك معركة جارية على هذه المنطقة.',
    not_in_region: 'الوحدة ليست في هذه المنطقة.',
    invalid_amount: 'المبلغ غير صالح.',
    not_enough_money: 'الرصيد لا يكفي.',
    no_company: 'لا تملك شركة.',
    already_in_party: 'أنت عضو في حزب بالفعل.',
    not_in_party: 'لست عضواً في حزب.',
    already_voted: 'صوّتت مسبقاً.',
    no_such_item: 'هذا العنصر غير موجود.',
    already_owned: 'تملك هذا العنصر.',
    not_owned: 'لا تملك هذا العنصر.',
    proposal_not_open: 'الاقتراح مغلق.',
    cannot_act: 'لا تملك صلاحية هذا الإجراء.',
    occupation_active: 'هذه المنطقة محتلة بالفعل.',
    not_occupied: 'هذه المنطقة ليست محتلة.',
    key_reused: 'تم تنفيذ هذا الأمر سابقاً.',
    battle_already_running: 'هناك معركة جارية على هذه المنطقة.',
    no_units_in_region: 'لا توجد وحدات في منطقة الانطلاق.',
    already_yours: 'المنطقة تحت سيطرتك بالفعل.',
    not_authorized: 'لا تملك الصلاحية.',
    not_president: 'هذا الأمر للرئيس.',
    not_a_citizen: 'لست مواطناً في هذه الدولة.',
    citizenship_cooldown: 'لم يمض وقت كافٍ على تغيير الجنسية.',
    resistance_too_low: 'المقاومة أقل من حد الانتفاضة.',
    uprising_already_running: 'هناك انتفاضة جارية.',
    amount_too_small: 'المبلغ صغير جداً.',
    not_in_battle: 'لست مشاركاً في هذه المعركة.',
    battle_not_active: 'المعركة انتهت.',
    below_min_wage: 'الأجر أقل من الحد الأدنى.',
    listing_closed: 'العرض مغلق.',
    contract_limit_reached: 'وصلت إلى حد العقود.',
    not_a_congress_member: 'هذا التصويت لأعضاء الكونغرس.',
    outside_voting_window: 'التصويت مغلق.',
    election_not_open: 'لا يوجد اقتراع مفتوح.',
    citizenship_too_recent: 'تحتاج ١٤ يوماً من الجنسية.',
    party_name_taken: 'اسم الحزب مستخدم.',
    bad_party_name: 'اسم الحزب غير صالح.',
    already_owned: 'تملك هذا العنصر.',
    not_owned: 'لا تملك هذا العنصر.',
    unit_limit_reached: 'وصلت إلى حد الوحدات.',
    bad_count: 'العدد غير صالح.',
    bad_quantity: 'الكمية غير صالحة.',
    bad_price: 'السعر غير صالح.',
    mission_not_complete: 'المهمة لم تكتمل.',
    not_your_unit: 'هذه الوحدة ليست لك.',
    same_country: 'الدولة نفسها.',
    unknown_country: 'دولة غير معروفة.',
    proposal_closed: 'الاقتراح مغلق.'
  };
  const raw = String(e && e.message || e);
  const code = Object.keys(map).find((k) => raw.includes(k));
  toast(code ? map[code] : `تعذر تنفيذ الأمر: ${raw.slice(0, 120)}`, true);
}

/* -------------------------------------------------------------------- entry */
async function boot() {
  el('enter-btn').addEventListener('click', enter);
  el('logout').addEventListener('click', logout);
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  el('view').addEventListener('click', onAction);

  try {
    const pub = await rpc('view_public');
    renderTeaser(pub);
  } catch (e) {
    console.error('view_public failed', e);
    const box = el('world-teaser');
    if (box) box.innerHTML = `<div class="kv"><div class="k">تعذر تحميل حالة العالم</div><div class="v" style="font-size:11px;">${esc(e.message)}</div></div>`;
  }

  try {
    await signIn();
    const data = await rpc('view_state');
    state.data = data;
    showGame();
  } catch (e) {
    if (!String(e.message).includes('no_player') && !String(e.message).includes('not_authenticated')) {
      console.warn(e);
    }
    showEntry();
  }
}

function renderTeaser(pub) {
  const box = el('world-teaser');
  if (!box) return;
  box.innerHTML = `
    <div class="kv"><div class="k">الدول</div><div class="v">${num(pub.countries.length)}</div></div>
    <div class="kv"><div class="k">المناطق</div><div class="v">${num(pub.regions.length)}</div></div>
    <div class="kv"><div class="k">الموارد</div><div class="v">${num(pub.resources.length)}</div></div>
    <div class="kv"><div class="k">القادة</div><div class="v">${num(pub.players)}</div></div>`;
}

function showEntry() {
  el('screen-entry').hidden = false;
  el('screen-game').hidden = true;
  el('tabs').hidden = true;
  el('logout').hidden = true;
}

async function enter() {
  const name = el('username').value.trim();
  const err = el('entry-error');
  err.hidden = true;
  if (name.length < 2) { err.textContent = 'اكتب اسماً من حرفين على الأقل.'; err.hidden = false; return; }
  try {
    await signIn();
    await rpc('cmd_register', { p_username: name });
    const data = await rpc('view_state');
    state.data = data;
    showGame();
  } catch (e) { fail(e); }
}

function logout() {
  localStorage.removeItem('warera_token');
  localStorage.removeItem('warera_refresh');
  state.token = null;
  state.data = null;
  showEntry();
}

function showGame() {
  el('screen-entry').hidden = true;
  el('screen-game').hidden = false;
  el('tabs').hidden = false;
  el('logout').hidden = false;
  render();
}

/* ------------------------------------------------------------------ refresh */
async function refresh() {
  if (!state.token || state.busy) return;
  try {
    state.data = await rpc('view_state');
    render();
  } catch (e) {
    if (String(e.message).includes('no_player')) showEntry();
  }
}

async function act(fn, args, okMsg) {
  if (state.busy) return;
  state.busy = true;
  document.querySelectorAll('button').forEach((b) => { b.dataset.wasDisabled = b.disabled; });
  try {
    await rpc(fn, args);
    if (okMsg) toast(okMsg);
    state.busy = false;
    await refresh();
  } catch (e) {
    state.busy = false;
    fail(e);
  }
}

/* -------------------------------------------------------------------- shell */
function setTab(tab) {
  state.tab = tab;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  render();
}

function render() {
  const d = state.data;
  if (!d) return;
  el('clock').textContent = time(d.server_time);
  el('status-strip').innerHTML = strip(d);
  const views = { map: viewMap, company: viewCompany, market: viewMarket, army: viewArmy, politics: viewPolitics, diplomacy: viewDiplomacy, missions: viewMissions, profile: viewProfile };
  el('view').innerHTML = (views[state.tab] || viewMap)(d);
  if (state.tab === 'map') {
    const wrap = document.querySelector('.mapwrap');
    if (MAP && wrap && !wrap.contains(MAP.getContainer())) {
      wrap.insertBefore(MAP.getContainer(), wrap.firstChild);
      setTimeout(() => MAP.resize(), 30);
    } else if (MAP && wrap) {
      setTimeout(() => MAP.resize(), 30);
    }
  }
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
}

function bar(label, value, max, cls) {
  const pct = Math.max(0, Math.min(100, Math.round((value / (max || 1)) * 100)));
  return `<div class="hbar"><span class="hl">${label}</span><span class="ht"><i class="${cls}" style="width:${pct}%"></i></span><span class="hv">${num(value)}</span></div>`;
}

function strip(d) {
  const c = d.company;
  const st = (d.me && d.me.stats) || {};
  return `<div class="hud-bars">
    ${bar('صحة', st.health || 0, 100, 'hp')}
    ${bar('طاقة', st.energy || 0, 100, 'en')}
    ${bar('جوع', st.hunger || 0, 100, 'hg')}
    ${bar('معنويات', st.morale || 0, 100, 'mo')}
  </div>` + `
    <span class="chip">المستوى <b>${num(d.me.level)}</b></span>
    <span class="chip">الرصيد <b>${num(d.me.wallet)}</b></span>
    <span class="chip">${esc(d.me.country_name || '')}</span>
    ${c ? `<span class="chip">خزينة الشركة <b>${num(c.treasury)}</b></span>` : ''}
    <span class="chip">آخر ساعة محسوبة <b>${time(d.ticks.last_hourly)}</b></span>`;
}

/* --------------------------------------------------------------------- map */
let MAP = null, MAP_DATA = null, MAP_MARKERS = [], MAP_READY = false, MAP_REGIONS = null;

function countryByCode(code) { return state.world ? state.world.countries.find((c) => c.code === code) : null; }
function countryById(id) { return state.world ? state.world.countries.find((c) => c.id === id) : null; }
function colourFor(code) {
  let h = 0;
  for (const ch of (code || 'XX')) h = (h * 41 + ch.charCodeAt(0) * 7) % 360;
  return `hsl(${h} 34% 30%)`;
}

async function loadWorld() {
  try {
    state.world = await rpc('view_world');
    if (MAP && MAP_READY) paintCountries();
    if (!MAP) initMap();
    render();
  } catch (e) { fail(e); }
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
  if (!state.world) { loadWorld(); }
  else if (!MAP) initMap();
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
    list.innerHTML = hits.map((c) => `<button class="q-hit" data-country="${c.id}"><img src="https://flagcdn.com/w20/${c.code.toLowerCase()}.png" alt=""><span>${esc(c.name_ar)}</span></button>`).join('');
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
  if (MAP || typeof maplibregl === 'undefined') return;
  if (!state.world) { loadWorld(); return; }
  const el = document.getElementById('map');
  if (!el) return;
  const res = await fetch('data/world.json?v=3');
  MAP_DATA = await res.json();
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
  MAP.on('load', () => {
    MAP_READY = true;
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
    el.innerHTML = '<img src="https://flagcdn.com/w20/' + f.properties.iso.toLowerCase() + '.png" alt=""><span>' + esc(c.name_ar) + '</span>';
    el.addEventListener('click', () => selectCountry(c.id));
    MAP_MARKERS.push(new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([f.properties.cx, f.properties.cy]).addTo(MAP));
  }
  const own = state.world.mine ? state.world.countries.find((c) => c.id === state.world.mine) : null;
  const r0 = state.data && state.data.world ? state.data.world.regions.find((r) => r.mine) : null;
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
      const col = best.mine ? 'hsl(38 36% ' + (24 + (hh % 12)) + '%)' : 'hsl(' + ((hueOf(c.code) + hh % 18 - 9 + 360) % 360) + ' 32% ' + (24 + (hh % 12)) + '%)';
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
      <img class="flag" src="https://flagcdn.com/w40/${c.code.toLowerCase()}.png" alt="">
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

/* ----------------------------------------------------------------- company */
function viewCompany(d) {
  const c = d.company;
  if (!c) {
    const regions = d.world.regions.filter((r) => r.mine);
    return `<div class="card">
      <h2>أنشئ شركتك</h2>
      <label for="cname">اسم الشركة</label>
      <input id="cname" type="text" maxlength="40" placeholder="مثال: مناجم الغرب">
      <div class="form-grid">
        <div>
          <label for="cproduct">المنتج</label>
          <select id="cproduct">
            ${d.market.resources.map((r) => `<option value="${r.code}">${esc(r.name_ar)} — ${num(r.base_price)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label for="cregion">المنطقة</label>
          <select id="cregion">${regions.map((r) => `<option value="${r.id}">${esc(r.name_ar)}</option>`).join('')}</select>
        </div>
      </div>
      <button class="primary-btn" data-action="create-company">أنشئ الشركة (رسوم ${num(d.ticks.config.company_creation_fee)})</button>
    </div>`;
  }

  const p = c.preview || {};
  const emp = c.employees[0];
  return `
    <div class="card">
      <h2>${esc(c.name_ar)}</h2>
      <div class="sub" style="color:var(--muted); font-size:12px;">${esc(c.product_name)} — ${esc(c.region_name)}</div>
      <div class="kv-grid" style="margin-top:10px;">
        <div class="kv"><div class="k">خزينة الشركة</div><div class="v">${num(c.treasury)}</div></div>
        <div class="kv"><div class="k">أجر الساعة</div><div class="v">${num(p.wage_bill)}</div></div>
        <div class="kv"><div class="k">الإنتاج المتوقع/ساعة</div><div class="v">${num(p.output_per_hour)}</div></div>
        <div class="kv"><div class="k">المخزون</div><div class="v">${num(c.storage.reduce((s, x) => s + Number(x.quantity), 0))} / ${num(c.storage_capacity)}</div></div>
      </div>
      ${c.arrears > 0 ? `<p class="error">تأخرت الأجور ${num(c.arrears)} ساعة. الإنتاج متوقف حتى تموّل الخزينة.</p>` : ''}
    </div>

    <div class="card">
      <h2>الموظف</h2>
      ${emp ? `
        <div class="item">
          <div class="title">${esc(emp.name_ar)} — ${num(emp.age)} سنة</div>
          <div class="sub">الإنتاج ${num(emp.production)} · المسؤولية ${num(emp.responsibility)} · الحظ ${num(emp.luck)}</div>
          <div class="sub">السعادة ${num(emp.happiness)}٪ · الأجر ${num(emp.wage)} · التخصص ${num(emp.specialization_days)} يوم</div>
          <div class="bar"><span style="width:${Math.min(100, Number(emp.happiness))}%"></span></div>
          <div class="actions">
            <input id="wage-input" type="number" min="5" value="${emp.wage}" style="max-width:120px;">
            <button class="small-btn" data-action="set-wage" data-id="${emp.id}">تعديل الأجر</button>
          </div>
        </div>` : `<p class="empty">لا موظفين. كل شركة تحتاج عاملاً واحداً على الأقل.</p>
        <button class="small-btn" data-action="hire">وظّف عاملاً (${num(d.ticks.config.employee_hiring_fee)})</button>`}
    </div>

    <div class="card">
      <h2>العمليات</h2>
      <div class="form-grid">
        <div class="full">
          <label for="fund-amount">تمويل خزينة الشركة</label>
          <input id="fund-amount" type="number" min="1" value="500">
        </div>
      </div>
      <div class="actions" style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
        <button class="small-btn" data-action="fund">حوّل إلى الشركة</button>
        <button class="small-btn" data-action="withdraw">اسحب إلى رصيدك</button>
        <button class="small-btn" data-action="upgrade-storage">وسّع المخزن (${num(d.ticks.config.storage_upgrade_cost)})</button>
      </div>
    </div>

    <div class="card">
      <h2>المخزون والمدخلات</h2>
      ${c.storage.length ? c.storage.map((s) => `<div class="row"><span class="label">${esc(s.name_ar)}</span><span class="value">${dec(s.quantity)}</span></div>`).join('') : '<p class="empty">المخزن فارغ.</p>'}
      ${(p.inputs || []).length ? `<h3>المدخلات المطلوبة لكل ساعة</h3>${p.inputs.map((i) => `<div class="row"><span class="label">${esc(i.name)}</span><span class="value">${dec(i.needed_per_hour)} (لديك ${dec(i.have)})</span></div>`).join('')}` : '<p class="hint">هذا المنتج لا يحتاج مدخلات.</p>'}
      <div class="actions" style="margin-top:10px;">
        <button class="small-btn" data-action="collect">اجمع الإنتاج إلى مخزونك</button>
      </div>
    </div>

    <div class="card">
      <h2>سوق العمل</h2>
      <p class="hint">اعرض وظيفة أو اطلب مديراً. الأجر يدفع كل ساعة من خزينة الشركة.</p>
      <div class="form-grid">
        <div><label for="job-wage">أجر الوظيفة</label><input id="job-wage" type="number" min="5" value="30"></div>
        <div><label for="mgr-salary">راتب المدير</label><input id="mgr-salary" type="number" min="0" value="40"></div>
      </div>
      <div class="actions" style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
        <button class="small-btn" data-action="post-job">انشر وظيفة</button>
        <button class="small-btn" data-action="post-manager">اطلب مديراً</button>
      </div>
      ${d.jobs.listings.length ? `<h3>وظائف معروضة</h3>${d.jobs.listings.map((l) => `<div class="row"><span class="label">${esc(l.company)}</span><span class="value">${num(l.wage)}</span><button class="small-btn" data-action="apply-job" data-id="${l.id}">تقدّم</button></div>`).join('')}` : ''}
      ${d.jobs.manager_listings.length ? `<h3>عروض إدارة</h3>${d.jobs.manager_listings.map((l) => `<div class="row"><span class="label">${esc(l.company)}</span><span class="value">${num(l.salary)}</span><button class="small-btn" data-action="take-manager" data-id="${l.id}">اقبل</button></div>`).join('')}` : ''}
    </div>`;
}

/* ------------------------------------------------------------------ market */
function viewMarket(d) {
  const rows = d.market.resources.map((r) => `
    <div class="item">
      <div class="title">${r.icon || ''} ${esc(r.name_ar)}</div>
      <div class="sub">أساس ${num(r.base_price)} · أعلى طلب ${num(r.best_bid)} · أقل عرض ${num(r.best_ask)} · آخر صفقة ${num(r.last_price)}</div>
      <div class="sub">لديك ${dec(r.held)}</div>
      <div class="actions">
        <input class="qty-in" data-res="${r.code}" type="number" min="1" placeholder="كمية" style="max-width:90px;">
        <input class="price-in" data-res="${r.code}" type="number" min="1" placeholder="سعر" style="max-width:90px;" value="${r.best_ask || r.base_price}">
        <button class="small-btn" data-action="buy" data-id="${r.code}">شراء</button>
        <button class="small-btn" data-action="sell" data-id="${r.code}">بيع</button>
      </div>
    </div>`).join('');

  return `
    <div class="card">
      <h2>السوق</h2>
      <p class="hint">عمولة السوق ${pct(d.ticks.config.market_fee)} تذهب لخزينة الدولة. الطلبات تُنفَّذ فوراً عند التوافق.</p>
      <div class="list">${rows}</div>
    </div>
    <div class="card">
      <h2>أوامري المفتوحة</h2>
      ${d.market.my_orders.length ? d.market.my_orders.map((o) => `
        <div class="row">
          <span class="label">${o.side === 'buy' ? 'شراء' : 'بيع'} ${esc(o.name_ar)} بسعر ${num(o.price)} · متبقٍ ${dec(o.remaining)}</span>
          <button class="small-btn danger-btn" data-action="cancel-order" data-id="${o.id}">إلغاء</button>
        </div>`).join('') : '<p class="empty">لا أوامر مفتوحة.</p>'}
    </div>
    <div class="card">
      <h2>آخر الصفقات</h2>
      ${d.market.fills.length ? d.market.fills.map((f) => `<div class="row"><span class="label">${f.side === 'buy' ? 'شراء' : 'بيع'} ${esc(f.name_ar)} · ${dec(f.quantity)}</span><span class="value">${num(f.price)}</span></div>`).join('') : '<p class="empty">لا صفقات بعد.</p>'}
    </div>`;
}

/* -------------------------------------------------------------------- army */
function viewArmy(d) {
  const units = d.army.units;
  return `
    <div class="card">
      <h2>الجيش</h2>
      <p class="hint">الوحدات تُشترى في العاصمة، وتُنشر في منطقة تملكها، ثم تهجم على منطقة مجاورة.</p>
      <div class="list">
        ${d.army.types.map((t) => `
          <div class="item">
            <div class="title">${esc(t.name_ar)}</div>
            <div class="sub">هجوم ${num(t.attack)} · دفاع ${num(t.defense)} · صحة ${num(t.health)} · السعر ${num(t.cost)}</div>
            <div class="actions">
              <input class="qty-in" data-unit="${t.code}" type="number" min="1" max="20" value="1" style="max-width:80px;">
              <button class="small-btn" data-action="buy-unit" data-id="${t.code}">اشترِ</button>
            </div>
          </div>`).join('')}
      </div>
    </div>
    <div class="card">
      <h2>وحداتي (${num(units.length)}/${num(d.army.max_units)})</h2>
      ${units.length ? units.map((u) => `
        <div class="item">
          <div class="title">${esc(u.name_ar)}</div>
          <div class="sub">${esc(u.region_name)} · الصحة ${num(u.health)} · المعنويات ${num(u.morale)} · الإمداد ${num(u.supply)}</div>
          <div class="actions">
            <select class="region-pick" data-unit="${u.id}">
              ${d.world.regions.filter((r) => r.mine).map((r) => `<option value="${r.id}">${esc(r.name_ar)}</option>`).join('')}
            </select>
            <button class="small-btn" data-action="deploy-unit" data-id="${u.id}">انشر</button>
          </div>
        </div>`).join('') : '<p class="empty">لا وحدات. اشترِ وحدة مشاة أولاً.</p>'}
    </div>
    ${battlesCard(d)}`;
}

/* ----------------------------------------------------------------- politics */
function viewPolitics(d) {
  const p = d.politics;
  const election = p.elections[0];
  return `
    <div class="card">
      <h2>السياسة — ${esc(d.me.country_name || '')}</h2>
      <div class="kv-grid">
        <div class="kv"><div class="k">نظام الحكم</div><div class="v">${govType(d.me.government_type)}</div></div>
        <div class="kv"><div class="k">مقاعد حزبي</div><div class="v">${num(p.my_seats)}</div></div>
      </div>
      <h3>الرئيس والوزراء</h3>
      ${p.officials.length ? p.officials.map((o) => `<div class="row"><span class="label">${office(o.office_code)}${o.department ? ' — ' + esc(o.department) : ''}</span><span class="value">${esc(o.name)}</span></div>`).join('') : '<p class="empty">لا مناصب مشغولة بعد.</p>'}
    </div>

    <div class="card">
      <h2>الأحزاب</h2>
      ${p.parties.length ? p.parties.map((x) => `<div class="row"><span class="label">${esc(x.name)} — ${esc(x.leader || '')} · ${num(x.members)} عضو</span><span class="value">${num(x.seats)} مقعد</span><button class="small-btn" data-action="join-party" data-id="${x.id}">انضم</button></div>`).join('') : '<p class="empty">لا أحزاب بعد.</p>'}
      <div class="form-grid" style="margin-top:10px;">
        <div class="full"><label for="party-name">اسم الحزب الجديد</label><input id="party-name" type="text" maxlength="40" placeholder="مثال: حزب النهضة"></div>
      </div>
      <button class="small-btn" style="margin-top:8px;" data-action="register-party">أسّس حزباً</button>
    </div>

    ${p.elections.length ? p.elections.map((election) => `
    <div class="card">
      <h2>${election.election_type === 'congress' ? 'انتخابات الكونغرس' : 'انتخابات الرئاسة'} — الجولة ${num(election.round)}</h2>
      <div class="sub" style="color:var(--muted);font-size:12px;">ينتهي ${date(election.ends_at)} · ${election.my_vote ? 'صوّتت' : 'لم تصوّت'}</div>
      ${election.candidates.length ? election.candidates.map((c) => `
        <div class="row">
          <span class="label">${esc(c.name)}${c.party ? ' — ' + esc(c.party) : ''}</span>
          <span class="value">${num(c.votes)}</span>
          ${election.status === 'open' && !election.my_vote ? `<button class="small-btn" data-action="vote" data-id="${c.id}" data-election="${election.id}">صوّت</button>` : ''}
        </div>`).join('') : '<p class="empty">لا مرشحين.</p>'}
      <div class="actions">
        ${election.my_candidacy ? '<span class="tag good">أنت مرشح</span>' : `<button class="small-btn" data-action="candidacy" data-id="${election.id}">ترشّح</button>`}
      </div>
    </div>`).join('') : '<div class="card"><h2>الاقتراع</h2><p class="empty">لا اقتراع مفتوح الآن.</p></div>'}

    <div class="card">
      <h2>مقاعد الكونغرس</h2>
      ${p.congress.length ? p.congress.map((c) => `<div class="row"><span class="label">${esc(c.party)}</span><span class="value">${num(c.seats)}</span></div>`).join('') : '<p class="empty">لم يُنتخب كونغرس بعد.</p>'}
    </div>

    <div class="card">
      <h2>الاقتراحات</h2>
      ${p.proposals.length ? p.proposals.map((x) => `
        <div class="item">
          <div class="title">${proposalTitle(x)}</div>
          <div class="sub">نعم ${num(x.yes)} · لا ${num(x.no)} · العتبة ${pct(x.threshold)} · يغلق ${date(x.closes_at)}</div>
          ${x.my_vote ? `<div class="sub">تصويتك: ${voteWord(x.my_vote)}</div>` : `<div class="actions">
            <button class="small-btn" data-action="vote-proposal" data-id="${x.id}" data-vote="yes">نعم</button>
            <button class="small-btn" data-action="vote-proposal" data-id="${x.id}" data-vote="no">لا</button>
          </div>`}
        </div>`).join('') : '<p class="empty">لا اقتراحات جارية.</p>'}
      ${p.can_propose ? `
        <h3>اقتراح جديد</h3>
        <div class="form-grid">
          <div><label for="tax-type">الضريبة</label>
            <select id="tax-type">
              <option value="income">الدخل</option>
              <option value="company_production">إنتاج الشركات</option>
              <option value="market">السوق</option>
              <option value="import">الاستيراد</option>
            </select>
          </div>
          <div><label for="tax-rate">النسبة ٪</label><input id="tax-rate" type="number" min="0" max="50" value="5"></div>
          <div class="full"><label for="gov-type">أو تغيير نظام الحكم</label>
            <select id="gov-type">
              <option value="">— لا تغيير —</option>
              <option value="republic">جمهورية</option>
              <option value="parliamentary">برلماني</option>
              <option value="monarchy">ملكي</option>
              <option value="military">عسكري</option>
              <option value="federation">فدرالي</option>
            </select>
          </div>
        </div>
        <button class="small-btn" style="margin-top:8px;" data-action="propose">قدّم الاقتراح</button>` : '<p class="hint">تقديم الاقتراحات لأعضاء الكونغرس والرئيس.</p>'}
    </div>`;
}

function govType(t) {
  return ({ republic: 'جمهورية', parliamentary: 'برلماني', monarchy: 'ملكي', military: 'عسكري', federation: 'فدرالي' })[t] || t;
}
function office(o) {
  return ({ president: 'الرئيس', vice_president: 'نائب الرئيس', minister: 'وزير', congress_member: 'عضو كونغرس', military_leader: 'قائد عسكري' })[o] || o;
}
function voteWord(v) { return ({ yes: 'نعم', no: 'لا', abstain: 'ممتنع' })[v] || v; }
function proposalTitle(p) {
  if (p.proposal_type === 'tax') return `اقتراح ضريبة ${p.proposal.tax_type} بنسبة ${pct(p.proposal.rate)}`;
  if (p.proposal_type === 'government_type') return `تغيير نظام الحكم إلى ${govType(p.proposal.government_type)}`;
  return `اقتراح ${p.proposal_type}`;
}

/* --------------------------------------------------------------- diplomacy */
function viewDiplomacy(d) {
  const dip = d.diplomacy;
  const others = ((state.world && state.world.countries) || []).filter((c) => c.id !== d.me.country_id);
  return `
    <div class="card">
      <h2>الدبلوماسية</h2>
      ${dip.can_act ? '' : '<p class="hint">التحرك الدبلوماسي للرئيس أو الوزراء المصرح لهم.</p>'}
      <h3>علاقات قائمة</h3>
      ${dip.relations.length ? dip.relations.map((r) => `<div class="row"><span class="label">${relation(r.type)} — ${esc(r.a)} / ${esc(r.b)}</span><span class="value">${r.ends_at ? date(r.ends_at) : '—'}</span><button class="small-btn danger-btn" data-action="break-relation" data-id="${r.id}">فسخ</button></div>`).join('') : '<p class="empty">لا علاقات.</p>'}
      <h3>عروض معلّقة</h3>
      ${dip.proposals.length ? dip.proposals.map((p) => `
        <div class="item">
          <div class="title">${relation(p.proposal.type)}</div>
          <div class="sub">من ${esc(p.from)} إلى ${esc(p.to)} · ${p.status}</div>
          ${p.incoming ? `<div class="actions">
            <button class="small-btn" data-action="respond-diplomacy" data-id="${p.id}" data-accept="1">قبول</button>
            <button class="small-btn danger-btn" data-action="respond-diplomacy" data-id="${p.id}" data-accept="0">رفض</button>
          </div>` : ''}
        </div>`).join('') : '<p class="empty">لا عروض معلّقة.</p>'}
    </div>
    <div class="card">
      <h2>عرض جديد</h2>
      <div class="form-grid">
        <div><label for="dip-country">الدولة</label>
          <select id="dip-country">${others.map((c) => `<option value="${c.id}">${esc(c.name_ar)}</option>`).join('')}</select>
        </div>
        <div><label for="dip-type">النوع</label>
          <select id="dip-type">
            <option value="ceasefire">هدنة</option>
            <option value="non_aggression">عدم اعتداء</option>
            <option value="trade">اتفاق تجاري</option>
            <option value="alliance">تحالف</option>
            <option value="mutual_defense">دفاع مشترك</option>
            <option value="sworn_enemy">عدو لدود</option>
          </select>
        </div>
      </div>
      <button class="small-btn" style="margin-top:8px;" data-action="propose-diplomacy">أرسل العرض</button>
    </div>
    <div class="card">
      <h2>الاحتلال والمقاومة</h2>
      ${d.occupations.length ? d.occupations.map((o) => `
        <div class="item">
          <div class="title">${esc(o.region_name)}</div>
          <div class="sub">المحتلة: ${esc(o.occupier)} · الأصلية: ${esc(o.original)}</div>
          <div class="sub">المقاومة ${num(o.resistance)}٪</div>
          <div class="bar"><span style="width:${Number(o.resistance)}%"></span></div>
          ${o.uprising ? `<div class="sub">انتفاضة جارية تنتهي ${date(o.uprising.ends_at)}</div>` : `
          <div class="actions">
            <input id="resist-amount" type="number" min="50" value="200" style="max-width:110px;">
            <button class="small-btn" data-action="support-resistance" data-id="${o.id}">ادعم المقاومة</button>
            <button class="small-btn" data-action="start-uprising" data-id="${o.id}">أعلن انتفاضة</button>
          </div>`}
        </div>`).join('') : '<p class="empty">لا مناطق محتلة.</p>'}
    </div>`;
}

function relation(t) {
  return ({ alliance: 'تحالف', non_aggression: 'عدم اعتداء', mutual_defense: 'دفاع مشترك', trade: 'اتفاق تجاري', sworn_enemy: 'عدو لدود', war: 'حرب', ceasefire: 'هدنة' })[t] || t;
}

/* ---------------------------------------------------------------- missions */
function viewMissions(d) {
  const block = (list, title) => `
    <div class="card">
      <h2>${title}</h2>
      ${list.length ? list.map((m) => `
        <div class="item">
          <div class="title">${esc(m.title)}</div>
          <div class="sub">${esc(m.description)}</div>
          <div class="bar"><span style="width:${Math.min(100, (m.progress / m.target) * 100)}%"></span></div>
          <div class="sub">${num(m.progress)} / ${num(m.target)} · ${num(m.reward_xp)} خبرة</div>
          ${m.status === 'completed' ? `<div class="actions"><button class="small-btn" data-action="claim-mission" data-id="${m.id}">استلم المكافأة</button></div>` : ''}
          ${m.status === 'claimed' ? '<div class="sub ok">تم الاستلام</div>' : ''}
        </div>`).join('') : '<p class="empty">لا مهام.</p>'}
    </div>`;
  return block(d.missions.daily, 'المهام اليومية') + block(d.missions.weekly, 'المهام الأسبوعية');
}

/* ----------------------------------------------------------------- profile */
function viewProfile(d) {
  const me = d.me;
  const xpForLevel = Number(me.xp) - Number(me.xp_this_level);
  const xpNeed = Number(me.xp_next_level);
  const pctDone = xpNeed > 0 ? Math.min(100, (xpForLevel / xpNeed) * 100) : 0;
  return `
    <div class="card">
      <h2>${esc(me.username)}</h2>
      <div class="sub">${esc(me.country_name || '')} · ${govType(me.government_type)}</div>
      <div class="bar"><span style="width:${pctDone}%"></span></div>
      <div class="sub">المستوى ${num(me.level)} · ${num(me.xp)} خبرة · المتبقي للمستوى التالي ${num(Math.max(0, xpNeed - xpForLevel))}</div>
      <div class="kv-grid" style="margin-top:10px;">
        <div class="kv"><div class="k">الرصيد</div><div class="v">${num(me.wallet)}</div></div>
        <div class="kv"><div class="k">الجنسية منذ</div><div class="v" style="font-size:12px;">${date(me.citizenship_since)}</div></div>
      </div>
    </div>

    <div class="card">
      <h2>السجل المالي</h2>
      ${d.ledger.length ? d.ledger.map((l) => `<div class="row"><span class="label">${ledgerLabel(l.reference_type)} · ${l.wallet === 'player' ? 'شخصي' : 'شركة'}</span><span class="value" style="color:${Number(l.amount) >= 0 ? '#9fd3ad' : '#f0a6a2'}">${num(l.amount)}</span></div>`).join('') : '<p class="empty">لا حركات.</p>'}
    </div>

    <div class="card">
      <h2>المتجر التجميلي</h2>
      <p class="hint">تجميلي فقط: لا يمنح أي ميزة في الاقتصاد أو القتال.</p>
      ${d.cosmetics.items.map((c) => `
        <div class="row">
          <span class="label">${esc(c.name_ar)}</span>
          <span class="value">${num(c.price)}</span>
          ${d.cosmetics.owned.includes(c.code)
            ? `<button class="small-btn" data-action="equip-cosmetic" data-id="${c.code}">${me.equipped[c.category] === c.code ? 'مفعّل' : 'تفعيل'}</button>`
            : `<button class="small-btn" data-action="buy-cosmetic" data-id="${c.code}">شراء</button>`}
        </div>`).join('')}
    </div>

    <div class="card">
      <h2>الترتيب</h2>
      ${d.rankings.map((r, i) => `<div class="row"><span class="label">${num(i + 1)}. ${esc(r.name)}</span><span class="value">${num(r.level)}</span></div>`).join('')}
    </div>`;
}

function ledgerLabel(t) {
  return ({
    registration: 'رصيد البداية', company_fee: 'رسوم شركة', company_funding: 'تمويل شركة',
    company_withdrawal: 'سحب من الشركة', wages: 'أجور', hiring_fee: 'رسوم توظيف',
    unit_purchase: 'شراء وحدات', production_tax: 'ضريبة إنتاج', market_fill: 'صفقة سوق',
    market_escrow: 'حجز أمر', market_refund: 'استرداد', market_cancel: 'إلغاء أمر',
    market_expiry: 'انتهاء أمر', mission_reward: 'مكافأة مهمة', cosmetic: 'شراء تجميلي',
    resistance_support: 'دعم المقاومة', citizenship: 'جنسية', storage_upgrade: 'توسيع مخزن'
  })[t] || t;
}

/* ------------------------------------------------------------------ actions */
function readInput(sel) {
  const n = document.querySelector(sel);
  return n ? n.value : null;
}

async function onAction(ev) {
  const btn = ev.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  const k = key();
  const d = state.data;

  try {
    switch (action) {
      case 'pick-region':
        state.selection.region = id;
        renderSheet();
        return;
      case 'map-zoom':
        if (MAP) MAP[('zoom' + (id === 'in' ? 'In' : 'Out'))]({ duration: 300 });
        return;
      case 'map-world':
        if (MAP) { MAP.flyTo({ center: [26, 20], zoom: 1.2, duration: 600 }); }
        state.selection.country = null; state.countryMap = null;
        if (MAP && MAP.getSource('regions')) { MAP.getSource('regions').setData(emptyFC()); }
        renderSheet();
        return;
      case 'close-country':
        state.selection.country = null; state.countryMap = null; state.selection.region = null;
        if (MAP && MAP.getSource('regions')) { MAP.getSource('regions').setData(emptyFC()); }
        renderSheet();
        return;
      case 'create-company':
        return act('cmd_create_company', {
          p_name: readInput('#cname') || 'شركة',
          p_region: readInput('#cregion'),
          p_product: readInput('#cproduct'),
          p_key: k
        }, 'أُنشئت الشركة');
      case 'hire':
        return act('cmd_hire_employee', { p_company: d.company.id, p_key: k }, 'تم التوظيف');
      case 'set-wage':
        return act('cmd_set_wage', { p_company: d.company.id, p_employee: id, p_wage: Number(readInput('#wage-input')), p_key: k }, 'تم تعديل الأجر');
      case 'fund':
        return act('cmd_fund_company', { p_company: d.company.id, p_amount: Number(readInput('#fund-amount')), p_key: k }, 'تم التمويل');
      case 'withdraw':
        return act('cmd_withdraw_company', { p_company: d.company.id, p_amount: Number(readInput('#fund-amount')), p_key: k }, 'تم السحب');
      case 'upgrade-storage':
        return act('cmd_upgrade_storage', { p_company: d.company.id, p_key: k }, 'تم توسيع المخزن');
      case 'collect':
        return act('cmd_collect_production', {
          p_company: d.company.id,
          p_resource: d.company.product_code,
          p_qty: Number((d.company.storage.find((s) => s.code === d.company.product_code) || {}).quantity || 0),
          p_key: k
        }, 'تم الجمع');
      case 'buy': {
        const qty = Number(document.querySelector(`.qty-in[data-res="${id}"]`).value);
        const price = Number(document.querySelector(`.price-in[data-res="${id}"]`).value);
        return act('cmd_place_order', { p_resource: id, p_side: 'buy', p_price: price, p_qty: qty, p_key: k }, 'تم إرسال أمر الشراء');
      }
      case 'sell': {
        const qty = Number(document.querySelector(`.qty-in[data-res="${id}"]`).value);
        const price = Number(document.querySelector(`.price-in[data-res="${id}"]`).value);
        return act('cmd_place_order', { p_resource: id, p_side: 'sell', p_price: price, p_qty: qty, p_key: k }, 'تم إرسال أمر البيع');
      }
      case 'cancel-order':
        return act('cmd_cancel_order', { p_order: id, p_key: k }, 'أُلغي الأمر');
      case 'buy-unit': {
        const count = Number(document.querySelector(`.qty-in[data-unit="${id}"]`).value || 1);
        return act('cmd_buy_unit', { p_unit_type: id, p_count: count, p_key: k }, 'تم الشراء');
      }
      case 'deploy-unit': {
        const region = document.querySelector(`.region-pick[data-unit="${id}"]`).value;
        return act('cmd_deploy_unit', { p_unit: id, p_region: region, p_key: k }, 'تم النشر');
      }
      case 'deploy-here': {
        const unit = d.army.units[0];
        if (!unit) return toast('لا وحدات لديك.', true);
        return act('cmd_deploy_unit', { p_unit: unit.id, p_region: id, p_key: k }, 'تم النشر');
      }
      case 'attack-target': {
        const reg = (state.countryMap ? state.countryMap.regions : []).find((r) => r.id === id);
        const from = reg && reg.adjacent_mine && reg.adjacent_mine[0];
        if (!from) return toast('لا توجد منطقة لك تجاور الهدف');
        const k = 'attack:' + from + ':' + id;
        return act('cmd_attack_region', { p_from_region: from, p_target_region: id, p_key: k }, 'بدأت المعركة');
      }
      case 'attack-from': {
        const target = d.world.regions.find((r) => !r.mine);
        if (!target) return toast('لا هدف متاح.', true);
        return act('cmd_attack_region', { p_from_region: id, p_target_region: target.id, p_key: k }, 'بدأت المعركة');
      }
      case 'assault':
        return act('cmd_battle_assault', { p_battle: id, p_key: k }, 'هجوم مسجّل');
      case 'register-party':
        return act('cmd_register_party', { p_name: readInput('#party-name') || 'حزب', p_key: k }, 'تأسس الحزب');
      case 'join-party':
        return act('cmd_join_party', { p_party: id, p_key: k }, 'انضممت');
      case 'candidacy': {
        const party = d.politics.my_party ? d.politics.my_party.id : null;
        return act('cmd_file_candidacy', { p_election: id, p_party: party, p_key: k }, 'تم الترشح');
      }
      case 'vote':
        return act('cmd_vote', { p_election: btn.dataset.election, p_candidate: id, p_key: k }, 'تم التصويت');
      case 'vote-proposal':
        return act('cmd_vote_proposal', { p_proposal: id, p_vote: btn.dataset.vote, p_key: k }, 'تم التصويت');
      case 'propose': {
        const gov = readInput('#gov-type');
        if (gov) return act('cmd_propose', { p_type: 'government_type', p_payload: { government_type: gov }, p_key: k }, 'تم تقديم الاقتراح');
        return act('cmd_propose', {
          p_type: 'tax',
          p_payload: { tax_type: readInput('#tax-type'), rate: Number(readInput('#tax-rate')) / 100 },
          p_key: k
        }, 'تم تقديم الاقتراح');
      }
      case 'propose-diplomacy':
        return act('cmd_propose_diplomacy', { p_receiver: readInput('#dip-country'), p_type: readInput('#dip-type'), p_key: k }, 'أُرسل العرض');
      case 'respond-diplomacy':
        return act('cmd_respond_diplomacy', { p_proposal: id, p_accept: btn.dataset.accept === '1', p_key: k }, 'تم');
      case 'break-relation':
        return act('cmd_break_relation', { p_relation: id, p_key: k }, 'تم الفسخ');
      case 'support-resistance':
        return act('cmd_support_resistance', { p_occupation: id, p_amount: Number(readInput('#resist-amount')), p_key: k }, 'تم الدعم');
      case 'start-uprising':
        return act('cmd_start_uprising', { p_occupation: id, p_key: k }, 'بدأت الانتفاضة');
      case 'claim-mission':
        return act('cmd_claim_mission', { p_mission: id, p_key: k }, 'تم استلام المكافأة');
      case 'buy-cosmetic':
        return act('cmd_buy_cosmetic', { p_code: id, p_key: k }, 'تم الشراء');
      case 'equip-cosmetic':
        return act('cmd_equip_cosmetic', { p_code: id, p_key: k }, 'تم التفعيل');
      case 'post-job':
        return act('cmd_post_job', { p_company: d.company.id, p_wage: Number(readInput('#job-wage')), p_slots: 1, p_key: k }, 'نُشرت الوظيفة');
      case 'post-manager':
        return act('cmd_post_manager_listing', { p_company: d.company.id, p_salary: Number(readInput('#mgr-salary')), p_key: k }, 'نُشر طلب المدير');
      case 'apply-job':
        return act('cmd_apply_job', { p_listing: id, p_key: k }, 'تقدّمت للوظيفة');
      case 'take-manager':
        return act('cmd_take_manager_job', { p_listing: id, p_key: k }, 'قبلت الإدارة');
      default:
        return;
    }
  } catch (e) { fail(e); }
}

/* --------------------------------------------------------------------- boot */
boot().catch((e) => {
  console.error('boot failed', e);
  const err = el('entry-error');
  if (err) { err.textContent = 'تعذر بدء اللعبة: ' + e.message; err.hidden = false; }
});
setInterval(() => { if (state.token && state.data) refresh(); }, 20000);

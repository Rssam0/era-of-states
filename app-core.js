'use strict';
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
      showEntry();
      throw new Error('session_expired');
    }
    throw new Error(msg);
  }
  return body;
}

async function signIn() {
  // a saved session is reused; otherwise the player signs in with email and password
  if (state.token) return state.token;
  const saved = localStorage.getItem('warera_token');
  if (saved && saved.startsWith('eyJ')) { state.token = saved; return saved; }
  throw new Error('not_authenticated');
}

function saveSession(body) {
  state.token = body.access_token;
  localStorage.setItem('warera_token', state.token);
  if (body.refresh_token) localStorage.setItem('warera_refresh', body.refresh_token);
}

async function authCall(path, payload) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch (e) { body = text; }
  if (!res.ok) {
    throw new Error((body && (body.msg || body.error_description || body.error || body.message)) || `HTTP ${res.status}`);
  }
  return body;
}

async function signUpEmail(email, password) {
  const body = await authCall('/auth/v1/signup', { email, password });
  if (body && body.access_token) saveSession(body);
  return body;
}

async function signInEmail(email, password) {
  const body = await authCall('/auth/v1/token?grant_type=password', { email, password });
  if (!body || !body.access_token) throw new Error('sign_in_failed');
  saveSession(body);
  return body;
}

async function afterAuth() {
  try {
    const data = await rpc('view_state');
    state.data = data;
    showGame();
  } catch (e) {
    if (String(e.message).includes('no_player') || String(e.message).includes('not_authenticated')) {
      showCharacter();
    } else { fail(e); }
  }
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
  el('signin-btn').addEventListener('click', doSignIn);
  el('signup-btn').addEventListener('click', doSignUp);
  el('claim-btn').addEventListener('click', claimCharacter);
  el('logout').addEventListener('click', logout);
  document.querySelectorAll('#tabs button, #rail button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  el('view').addEventListener('click', onAction);
  document.addEventListener('click', (ev) => {
    if (ev.target.closest && ev.target.closest('.avatar-chip')) setTab('profile');
  });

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
  el('rail').hidden = true;
  el('logout').hidden = true;
  if (el('auth-card')) el('auth-card').hidden = false;
  if (el('character-card')) el('character-card').hidden = true;
}
function showCharacter() {
  el('screen-entry').hidden = false;
  el('screen-game').hidden = true;
  el('tabs').hidden = true;
  el('rail').hidden = true;
  el('logout').hidden = false;
  el('auth-card').hidden = true;
  el('character-card').hidden = false;
}


async function enter() {
  const name = el('username').value.trim();
  const err = el('entry-error');
  err.hidden = true;
  if (name.length < 2) { err.textContent = 'اكتب اسماً من حرفين على الأقل.'; err.hidden = false; return; }
  try {
    await rpc('cmd_register', { p_username: name });
    await afterAuth();
  } catch (e) { fail(e); }
}

async function claimCharacter() {
  const name = el('claim-name').value.trim();
  const code = el('claim-code').value.trim();
  const err = el('entry-error');
  err.hidden = true;
  if (!name || !code) { err.textContent = 'اكتب اسم القائد ورمز الاستعادة.'; err.hidden = false; return; }
  try {
    await rpc('cmd_claim_player', { p_username: name, p_code: code });
    await afterAuth();
  } catch (e) { fail(e); }
}

async function doSignIn() {
  const login = el('email').value.trim();
  const password = el('password').value;
  const err = el('entry-error');
  err.hidden = true;
  if (!login || !password) {
    err.textContent = 'اكتب بريدك أو اسم قائدك، وكلمة المرور.';
    err.hidden = false;
    return;
  }
  try {
    // a commander name is resolved to its account by the server, and only after
    // the password checks out; an email is used as typed
    let email = login;
    if (!login.includes('@')) {
      const res = await rpc('resolve_login_email', { p_login: login, p_password: password });
      if (!res || !res.email) {
        err.textContent = (res && res.error === 'too_many_attempts')
          ? 'محاولات دخول كثيرة. انتظر ربع ساعة ثم أعد المحاولة.'
          : 'تعذر الدخول: الاسم أو كلمة المرور غير صحيحة.';
        err.hidden = false;
        return;
      }
      email = res.email;
    }
    await signInEmail(email, password);
    await afterAuth();
  } catch (e) {
    err.textContent = 'تعذر الدخول: ' + e.message;
    err.hidden = false;
  }
}

async function doSignUp() {
  const email = el('email').value.trim();
  const password = el('password').value;
  const err = el('entry-error');
  err.hidden = true;
  if (!email.includes('@')) {
    err.textContent = 'إنشاء حساب يحتاج بريداً إلكترونياً.';
    err.hidden = false;
    return;
  }
  try {
    const body = await signUpEmail(email, password);
    if (body && body.access_token) { await afterAuth(); }
    else { err.textContent = 'أرسلنا رسالة تأكيد إلى بريدك. أكّدها ثم ادخل.'; err.hidden = false; }
  } catch (e) {
    err.textContent = 'تعذر إنشاء الحساب: ' + e.message;
    err.hidden = false;
  }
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
  el('rail').hidden = false;
  el('logout').hidden = false;
  render();
  onboardSync().then(() => onboardRender(state.data));
}

/* ------------------------------------------------------------------ refresh */
async function refresh() {
  if (!state.token || state.busy) return;
  try {
    state.data = await rpc('view_state');
    try { state.rank = await rpc('view_my_rank'); } catch (e) { state.rank = null; }
    await onboardSync();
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
  document.querySelectorAll('#tabs button, #rail button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  render();
}

function render() {
  const d = state.data;
  if (!d) return;
  el('clock').textContent = time(d.server_time);
  el('status-strip').innerHTML = strip(d);
  const views = { map: viewMap, inventory: viewInventory, company: viewCompany, market: viewMarket, army: viewArmy, battles: viewBattles, politics: viewPolitics, party: viewParty, diplomacy: viewDiplomacy, missions: viewMissions, profile: viewProfile, shop: viewShop, news: viewNews, ranks: viewRanks, feed: viewFeed };
  el('view').innerHTML = (views[state.tab] || viewMap)(d);
  el('view').classList.toggle('with-rail', state.tab !== 'map');
  if (state.tab === 'map') {
    const wrap = document.querySelector('.mapwrap');
    if (MAP && wrap && !wrap.contains(MAP.getContainer())) {
      wrap.insertBefore(MAP.getContainer(), wrap.firstChild);
      setTimeout(() => MAP.resize(), 30);
    } else if (MAP && wrap) {
      setTimeout(() => MAP.resize(), 30);
    }
  }
  document.querySelectorAll('#tabs button, #rail button').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
  if (typeof onboardRender === 'function') onboardRender(state.data);
}

function bar(label, value, max, cls) {
  const pct = Math.max(0, Math.min(100, Math.round((value / (max || 1)) * 100)));
  return `<div class="hbar"><span class="hl">${label}</span><span class="ht"><i class="${cls}" style="width:${pct}%"></i></span><span class="hv">${num(value)}</span></div>`;
}

function avatarChip(me) {
  const lo = Number(me.xp_this_level || 0);
  const hi = Number(me.xp_for_next || 0);
  const span = Math.max(1, hi - lo);
  const prog = Math.max(0, Math.min(1, (Number(me.xp || 0) - lo) / span));
  const C = 2 * Math.PI * 17;
  const initial = String(me.username || '؟').trim().charAt(0) || '؟';
  return `<button class="avatar-chip" type="button" aria-label="ملفك، المستوى ${num(me.level)}">
      <span class="av-ring">
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <circle class="track" cx="20" cy="20" r="17"></circle>
          <circle class="prog" cx="20" cy="20" r="17" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - prog)).toFixed(1)}"></circle>
        </svg>
        <span class="av-face">${esc(initial)}</span>
      </span>
      <span class="av-level">${num(me.level)}</span>
    </button>`;
}

function icon(name) {
  const paths = {
    level: '<path d="M6 14l6-6 6 6"/><path d="M6 19l6-6 6 6"/>',
    coin: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    flag: '<path d="M6 21V4"/><path d="M6 5h10l-2 3 2 3H6"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    safe: '<path d="M4 9h16v10H4z"/><path d="M8 9V6h8v3"/><circle cx="12" cy="14" r="2"/>'
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || ''}</svg>`;
}

function strip(d) {
  const c = d.company;
  const st = (d.me && d.me.stats) || {};
  return `<div class="hud-bars">
    ${bar('صحة', st.health || 0, 100, 'hp')}
    ${bar('طاقة', st.energy || 0, 100, 'en')}
    ${bar('جوع', st.hunger || 0, 100, 'hg')}
  </div>` + `
    ${avatarChip(d.me)}
    <span class="chip">${icon('coin')}الرصيد <b>${num(d.me.wallet)}</b></span>
    <span class="chip">${icon('flag')}${esc(d.me.country_name || '')}</span>
    ${c ? `<span class="chip">${icon('safe')}خزينة الشركة <b>${num(c.treasury)}</b></span>` : ''}
    <span class="chip">${icon('clock')}آخر ساعة محسوبة <b>${time(d.ticks.last_hourly)}</b></span>`;
}

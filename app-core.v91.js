'use strict';
/* عصر الحرب — client.
   The browser sends intent and renders server state. It never decides a
   price, a wage, a vote, damage or production. Every number on screen
   comes from a security-definer function on the server. */

const CFG = window.WARERA_CONFIG || { url: '', key: '', mode: 'live' };
const API = CFG.url ? CFG.url.replace(/\/$/, '') : '';
const KEY = CFG.key || '';

const el = (id) => document.getElementById(id);
const AR = 'ar-EG-u-nu-arab';  // Arabic-Indic digits everywhere, no Western numerals
const nf = new Intl.NumberFormat(AR, { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat(AR, { maximumFractionDigits: 2 });
const df = new Intl.DateTimeFormat(AR, { dateStyle: 'medium', timeStyle: 'short' });
const dfTime = new Intl.DateTimeFormat(AR, { hour: '2-digit', minute: '2-digit' });

const state = { token: null, me: null, data: null, tab: 'map', busy: false, selection: {}, world: null, countryMap: null, continent: 'الكل', combat: null, myBattles: null, joinable: null };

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
      delCookie('warera_token');
      delCookie('warera_refresh');
      state.token = null;
      showEntry();
      throw new Error('session_expired');
    }
    throw new Error(msg);
  }
  return body;
}

/* the session lives in a cookie so a reload, a closed tab and a reopened browser
   all come back signed in; only logging out ends it */
function setCookie(name, value, days) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${days * 86400}; SameSite=Lax${secure}`;
}
function getCookie(name) {
  const hit = document.cookie.split('; ').find((c) => c.startsWith(name + '='));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
}
function delCookie(name) {
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}
function tokenExpired(tok) {
  try {
    const payload = JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !payload.exp || payload.exp * 1000 < Date.now() + 30000;
  } catch (e) { return true; }
}
async function refreshSession() {
  const refresh = getCookie('warera_refresh');
  if (!refresh) return null;
  try {
    const res = await fetch(`${API}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: JSON.stringify({ refresh_token: refresh })
    });
    if (!res.ok) return null;
    const body = await res.json();
    if (!body.access_token) return null;
    saveSession(body);
    return body.access_token;
  } catch (e) { return null; }
}
async function restoreSession() {
  const saved = getCookie('warera_token');
  if (saved && saved.startsWith('eyJ') && !tokenExpired(saved)) { state.token = saved; return saved; }
  const fresh = await refreshSession();
  if (fresh) { state.token = fresh; return fresh; }
  delCookie('warera_token');
  delCookie('warera_refresh');
  state.token = null;
  return null;
}

async function signIn() {
  // a saved session is reused; otherwise the player signs in with email and password
  if (state.token) return state.token;
  const restored = await restoreSession();
  if (restored) return restored;
  throw new Error('not_authenticated');
}

function saveSession(body) {
  state.token = body.access_token;
  setCookie('warera_token', body.access_token, 30);
  if (body.refresh_token) setCookie('warera_refresh', body.refresh_token, 30);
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
function cleanNum(txt) { return String(txt).replace(/\u061C/g, ''); }
function num(v) { return v == null ? '—' : cleanNum(nf.format(Math.round(Number(v)))); }
function dec(v) { return v == null ? '—' : cleanNum(nf2.format(Number(v))); }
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
    cooldown: 'فترة انتظار بعد الفسخ: لا يمكن عقد اتفاق جديد مع هذه الدولة قبل انتهائها.',
    relation_exists: 'هذا الاتفاق قائم بالفعل مع هذه الدولة.',
    proposal_pending: 'هناك عرض مطابق ينتظر الرد.',
    relation_not_active: 'هذا الاتفاق غير قائم.',
    not_your_relation: 'هذا الاتفاق ليس لدولتك.',
    not_your_country: 'هذه الأرض ليست أرض دولتك.',
    occupation_not_active: 'لا احتلال قائم على هذه المنطقة.',
    not_your_occupation: 'هذه المنطقة ليست تحت احتلال دولتك.',
    not_party_officer: 'هذا الإجراء لزعيم الحزب أو ضباطه.',
    not_your_employee: 'هذا العامل ليس في شركتك.',
    upgrade_maxed: 'هذه الترقية بلغت أعلى مستوى.',
    event_not_open: 'هذا الحدث لم يعد مفتوحاً.',
    order_not_pending: 'هذا الأمر لم يعد معلّقاً.',
    not_your_unit: 'هذه الوحدة ليست لك.',
    bad_option: 'خيار غير صالح.',
    unknown_upgrade: 'ترقية غير معروفة.',
    training_maxed: 'بلغ التدريب حده الأقصى.',
    application_pending: 'طلبك ما زال معلّقاً.',
    application_not_pending: 'هذا الطلب لم يعد معلّقاً.',
    not_a_member: 'هذا اللاعب ليس في حزبك.',
    party_not_found: 'الحزب غير موجود.',
    cannot_kick_self: 'لا يمكنك إزالة نفسك.',
    cannot_kick_leader: 'لا يمكن إزالة زعيم الحزب.',
    bad_party_role: 'رتبة غير صالحة.',
    no_crate: 'لا تملك صندوقاً من هذا النوع.',
    unknown_crate: 'نوع صندوق غير معروف.',
    unknown_cosmetic: 'هذا المظهر غير موجود.',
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
function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout:' + (label || 'request'))), ms))
  ]);
}

async function boot() {
  el('enter-btn').addEventListener('click', enter);
  el('signin-btn').addEventListener('click', doSignIn);
  el('signup-btn').addEventListener('click', doSignUp);
  el('claim-btn').addEventListener('click', claimCharacter);
  if (el('logout')) el('logout').addEventListener('click', logout);
  document.querySelectorAll('#tabs button, #rail button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  decorateNav(el('rail'));
  decorateNav(el('tabs'));
  wireTips();
  el('view').addEventListener('click', onAction);
  document.addEventListener('click', (ev) => {
    if (ev.target.closest && ev.target.closest('.avatar-chip')) setTab('profile');
  });

  // a returning commander waits on a line of text, not on the login form: putting the
  // form up first is what made every reload look like a logout
  if (getCookie('warera_token') || getCookie('warera_refresh')) {
    if (el('boot-wait')) el('boot-wait').hidden = false;
  } else {
    showEntry();
  }

  // the teaser belongs to the entry screen and must never delay a signed-in player
  withTimeout(rpc('view_public'), 12000, 'view_public').then((pub) => renderTeaser(pub)).catch((e) => {
    console.error('view_public failed', e);
    const box = el('world-teaser');
    if (box) box.innerHTML = `<div class="kv"><div class="k">تعذر تحميل حالة العالم</div><div class="v" style="font-size:11px;">${esc(e.message)}</div></div>`;
  });

  try {
    await withTimeout(signIn(), 12000, 'signIn');
    const data = await withTimeout(rpc('view_state'), 15000, 'view_state');
    state.data = data;
    const startTab = location.hash ? location.hash.slice(1) : '';
    if (startTab) state.tab = startTab;
    showGame();
    // the side panels are their own server calls; they no longer hold up the first
    // paint, and the screen is redrawn once when they land
    loadSide().then(() => { try { if (state.data) render(); } catch (err) { console.warn(err); } }).catch(() => {});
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
  if (el('boot-wait')) el('boot-wait').hidden = true;
  el('screen-entry').hidden = false;
  el('screen-game').hidden = true;
  el('tabs').hidden = true;
  el('rail').hidden = true;
  if (el('logout')) el('logout').hidden = true;
  if (el('hud')) el('hud').hidden = true;
  if (el('auth-card')) el('auth-card').hidden = false;
  if (el('character-card')) el('character-card').hidden = true;
}
function showCharacter() {
  el('screen-entry').hidden = false;
  el('screen-game').hidden = true;
  el('tabs').hidden = true;
  el('rail').hidden = true;
  if (el('logout')) el('logout').hidden = false;
  if (el('hud')) el('hud').hidden = true;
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
  delCookie('warera_token');
  delCookie('warera_refresh');
  localStorage.removeItem('warera_token');
  localStorage.removeItem('warera_refresh');
  state.token = null;
  state.data = null;
  showEntry();
}

function showGame() {
  if (el('boot-wait')) el('boot-wait').hidden = true;
  el('screen-entry').hidden = true;
  el('screen-game').hidden = false;
  el('tabs').hidden = false;
  el('rail').hidden = false;
  if (el('logout')) el('logout').hidden = false;
  render();
  onboardSync().then(() => onboardRender(state.data));
}

/* ------------------------------------------------------------------ refresh */
async function loadSide() {
  // twenty-two independent server calls that used to run one after another: nine
  // seconds of a stalled first screen. They run together now and land in about the
  // time of the slowest one. Each keeps its own catch, so one failure still leaves
  // the other panels filled.
  const jobs = [
    ['rank', () => rpc('view_my_rank')],
    ['arsenal', () => rpc('view_my_arsenal')],
    ['skills', () => rpc('view_my_skills')],
    ['hourly', () => rpc('view_my_hourly_income')],
    ['combat', () => rpc('view_my_combat')],
    ['myBattles', () => rpc('view_my_battles')],
    ['joinable', () => rpc('view_battle_joinable')],
    ['treasury', () => rpc('view_my_country_treasury')],
    ['myUnit', () => rpc('view_my_unit_group')],
    ['world', () => rpc('view_world')],
    ['battleOrders', () => rpc('view_my_battle_orders')],
    ['resistance', () => rpc('view_resistance')],
    ['dip', () => rpc('view_my_diplomacy')],
    ['party', () => rpc('view_my_party')],
    ['shop', () => rpc('view_shop')],
    ['feed', () => rpc('view_feed')],
    ['achievements', () => rpc('view_my_achievements')],
    ['unitOrders', () => rpc('view_my_unit_orders')],
    ['ministries', () => rpc('view_ministries')]
  ];
  const cid = state.data && state.data.company && state.data.company.id;
  if (cid) {
    jobs.push(['crew', () => rpc('view_company_crew', { p_company: cid })]);
    jobs.push(['upgrades', () => rpc('view_company_upgrades', { p_company: cid })]);
    jobs.push(['employeeEvents', () => rpc('view_my_employee_events')]);
  } else {
    state.crew = null; state.upgrades = null; state.employeeEvents = null;
  }
  await Promise.all(jobs.map(async (job) => {
    try { state[job[0]] = await job[1](); } catch (e) { state[job[0]] = null; }
  }));
}

async function refresh() {
  if (!state.token || state.busy) return;
  try {
    state.data = await rpc('view_state');
    await loadSide();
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
function setTab(tab, opts) {
  const same = state.tab === tab;
  state.tab = tab;
  document.querySelectorAll('#tabs button, #rail button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  render();
  // keep the browser history in step so the phone's back gesture leaves a tab
  const fromHistory = opts && opts.fromHistory;
  if (!fromHistory && !same) {
    const hash = '#' + tab;
    if (location.hash !== hash) history.pushState({ tab }, '', hash);
  }
}

window.addEventListener('popstate', (ev) => {
  const tab = (ev.state && ev.state.tab) || (location.hash ? location.hash.slice(1) : 'map');
  setTab(tab, { fromHistory: true });
});

function render() {
  const d = state.data;
  if (!d) return;
  if (el('clock')) el('clock').textContent = time(d.server_time);
  if (el('hud')) { el('hud').hidden = false; el('hud').innerHTML = hud(d); decorate(el('hud')); }
  const stripEl = el('status-strip');
  if (stripEl) {
    stripEl.innerHTML = strip(d);
    stripEl.style.display = stripEl.innerHTML.trim() ? '' : 'none';
  }
  const views = { map: viewMap, inventory: viewInventory, company: viewCompany, market: viewMarket, army: viewArmy, battles: viewBattles, politics: viewPolitics, party: viewParty, diplomacy: viewDiplomacy, missions: viewMissions, profile: viewProfile, shop: viewShop, news: viewNews, feed: viewFeed };
  el('view').innerHTML = (views[state.tab] || viewMap)(d);
  el('view').classList.toggle('with-rail', state.tab !== 'map');
  decorate(el('view'));
  decorate(el('status-strip'));
  if (state.tab === 'map') {
    const wrap = document.querySelector('.mapwrap');
    if (MAP && wrap && !wrap.contains(MAP.getContainer())) {
      wrap.insertBefore(MAP.getContainer(), wrap.firstChild);
      setTimeout(() => MAP.resize(), 30);
    } else if (MAP && wrap) {
      setTimeout(() => MAP.resize(), 30);
    } else if (!MAP && wrap && typeof initMap === 'function') {
      // the shell is in the document now: build the map here, not before the DOM existed
      setTimeout(() => { if (!MAP) initMap(); }, 0);
    }
  }
  document.querySelectorAll('#tabs button, #rail button').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
  if (typeof onboardRender === 'function') onboardRender(state.data);
}

function bar(label, value, max, cls) {
  const pct = Math.max(0, Math.min(100, Math.round((value / (max || 1)) * 100)));
  const statIcon = { 'صحة': 'heart', 'طاقة': 'bolt', 'جوع': 'wheat' }[label] || '';
  return `<div class="hbar"><span class="hl">${statIcon ? icon(statIcon) : ''}${label}</span><span class="ht"><i class="${cls}" style="width:${pct}%"></i></span><span class="hv">${num(value)}</span></div>`;
}

function avatarChip(me) {
  const lo = Number(me.xp_this_level || 0);
  const hi = Number(me.xp_for_next || 0);
  const span = Math.max(1, hi - lo);
  const prog = Math.max(0, Math.min(1, (Number(me.xp || 0) - lo) / span));
  const C = 2 * Math.PI * 17;
  const initial = String(me.username || '؟').trim().charAt(0) || '؟';
  return `<button class="avatar-chip" type="button" data-tip="level" aria-label="ملفك، المستوى ${num(me.level)}">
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

const ICON_PATHS = {
  level: '<path d="M6 14l6-6 6 6"/><path d="M6 19l6-6 6 6"/>',
  map: '<path d="M9 4l6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>',
  // a stack of coins, not a single ring: the balance reads as money at a glance
  coin: '<ellipse cx="12" cy="16.6" rx="7.2" ry="3"/><path d="M4.8 12.6v3.4c0 1.7 3.2 3 7.2 3s7.2-1.3 7.2-3v-3.4"/><ellipse cx="12" cy="12.6" rx="7.2" ry="3"/><path d="M4.8 8.6V12c0 1.7 3.2 3 7.2 3s7.2-1.3 7.2-3V8.6"/><ellipse cx="12" cy="8.6" rx="7.2" ry="3"/><path d="M12 6.4v1.6"/>',
  flag: '<path d="M6 21V4"/><path d="M6 5h10l-2 3 2 3H6"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  safe: '<path d="M4 9h16v10H4z"/><path d="M8 9V6h8v3"/><circle cx="12" cy="14" r="2"/>',
  heart: '<path d="M12 20s-7-4.4-7-9a4 4 0 017-2.6A4 4 0 0119 11c0 4.6-7 9-7 9z"/>',
  bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  wheat: '<path d="M12 21V9"/><path d="M12 9c0-3 2-5 4-5 0 3-2 5-4 5z"/><path d="M12 9c0-3-2-5-4-5 0 3 2 5 4 5z"/><path d="M12 15c0-3 2-5 4-5 0 3-2 5-4 5z"/><path d="M12 15c0-3-2-5-4-5 0 3 2 5 4 5z"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 016 0v2"/>',
  news: '<path d="M4 5h12v14H4z"/><path d="M16 9h4v8a2 2 0 01-2 2h-2z"/><path d="M7 9h6M7 12h6M7 15h4"/>',
  bank: '<path d="M4 20h16"/><path d="M5 20V10l7-5 7 5v10"/><path d="M9 20v-6h6v6"/>',
  party: '<path d="M6 21V4"/><path d="M6 5h11l-2 4 2 4H6"/>',
  trophy: '<path d="M8 4h8v4a4 4 0 01-8 0z"/><path d="M8 6H5v2a3 3 0 003 3"/><path d="M16 6h3v2a3 3 0 01-3 3"/><path d="M12 12v4"/><path d="M9 20h6l-1-4h-4z"/>',
  calendar: '<path d="M4 6h16v14H4z"/><path d="M4 10h16"/><path d="M8 3v4M16 3v4"/>',
  feed: '<path d="M5 6h14M5 12h14M5 18h9"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 17V11"/><path d="M13 17V7"/><path d="M18 17v-4"/>',
  cart: '<path d="M3 5h3l2 10h9l2-7H7"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  tag: '<path d="M12 3H5v7l9 9 7-7z"/><circle cx="8.5" cy="6.5" r="1.2"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0112 0"/><path d="M16 6a3 3 0 010 6"/><path d="M17 20a6 6 0 00-2-4.5"/>',
  check: '<path d="M5 13l4 4 10-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  gavel: '<path d="M4 20h8"/><path d="M9 15l6-6"/><path d="M12 4l4 4"/><path d="M15 7l4 4"/><path d="M10 10l4 4"/>',
  vote: '<path d="M5 14l3 6h8l3-6"/><path d="M8 14h8V9H8z"/><path d="M10 6h4v3h-4z"/>',
  megaphone: '<path d="M4 10v4l10 4V6z"/><path d="M14 8h4a2 2 0 010 4h-4"/><path d="M6 15v4"/>',
  sword: '<path d="M18 4l-9 9"/><path d="M14 4h4v4"/><path d="M7 13l4 4"/><path d="M4 17l3 3"/>',
  shield: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>',
  star: '<path d="M12 4l2.4 5 5.6.8-4 4 1 5.6-5-2.8-5 2.8 1-5.6-4-4 5.6-.8z"/>',
  up: '<path d="M12 19V6"/><path d="M6 12l6-6 6 6"/>',
  down: '<path d="M12 5v13"/><path d="M6 12l6 6 6-6"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4"/><path d="M12 12v8"/>',
  hand: '<path d="M8 12V6a1.6 1.6 0 013.2 0v5"/><path d="M11.2 11V5a1.6 1.6 0 013.2 0v6"/><path d="M14.4 11V7a1.6 1.6 0 013.2 0v8a6 6 0 01-6 6h-1a5 5 0 01-4.5-2.8L4 14.5a1.7 1.7 0 012.7-2l1.3 1.5"/>',
  hammer: '<path d="M4 20l7-7"/><path d="M11 6l4-2 5 5-2 4z"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h4"/>',
  truck: '<path d="M3 7h10v9H3z"/><path d="M13 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>'
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}

// gold line icons on buttons and stat labels, only where the word has an obvious picture
const LABEL_ICONS = [
  [/^صحة/, 'heart'], [/^طاقة/, 'bolt'], [/^جوع/, 'wheat'],
  [/^شراء|^اشترِ/, 'cart'], [/^بيع/, 'tag'], [/^إلغاء/, 'x'],
  [/^انضم|^وظّف|^تقدّم|^اقبل|^اطلب/, 'users'], [/^حوّل|^اسحب|^اجمع/, 'coin'],
  [/^وسّع/, 'box'], [/^أنشئ|^أسّس/, 'hammer'], [/^صوّت/, 'vote'],
  [/^ترشّح|^قدّم الاقتراح/, 'gavel'], [/^نعم/, 'check'], [/^لا$/, 'x'],
  [/^انشر/, 'megaphone'], [/^أرسل العرض|^فسخ|^رفض/, 'doc'],
  [/^أعلن/, 'flag'], [/^ادعم/, 'hand'], [/^استلم/, 'star'],
  [/^التقدّم/, 'chart'], [/^المتجر/, 'bag'], [/^الأخبار/, 'news'],
  [/^الدولة/, 'bank'], [/^الحزب/, 'party'], [/^التصنيفات/, 'trophy'],
  [/^الأحداث/, 'calendar'], [/^الموجز/, 'feed'],
  [/^المخزون/, 'box'], [/^الوحدة/, 'shield'], [/^المعارك/, 'sword'],
  [/^السوق/, 'chart'], [/^الشركات/, 'bank']
];


const NAV_TIPS = {
  'التقدّم': 'profile', 'المتجر': 'shop', 'الأخبار': 'news', 'الدولة': 'countrytab',
  'الحزب': 'party', 'الأحداث': 'missions', 'الموجز': 'feed',
  'المخزون': 'inventory', 'الوحدة': 'army', 'المعارك': 'battles', 'السوق': 'market',
  'الشركات': 'company', 'الخريطة': 'map'
};

function decorateNav(root) {
  if (!root) return;
  root.querySelectorAll('button').forEach((b) => {
    const label = (b.dataset.label || b.textContent || '').trim();
    const key = NAV_TIPS[label];
    if (!key) return;
    b.dataset.label = label;
    b.dataset.tip = key;
    if (!b.querySelector('svg')) b.insertAdjacentHTML('afterbegin', icon(key));
    const emoji = b.querySelector('b');
    if (emoji) emoji.remove();
    const span = b.querySelector('span');
    if (span) span.classList.add('lbl');
  });
}

function decorate(root) {
  if (!root) return;
  root.querySelectorAll('button').forEach((b) => {
    if (b.dataset.iconDone || b.querySelector('svg')) return;
    const t = (b.textContent || '').trim();
    const hit = LABEL_ICONS.find(([re]) => re.test(t));
    b.dataset.iconDone = '1';
    if (hit) b.insertAdjacentHTML('afterbegin', icon(hit[1]));
  });
}


const TIPS = {
  health: ['الصحة', 'الحد ١٠٠، وتعود ٥ كل ساعة. تُستهلك في المعارك.'],
  energy: ['الطاقة', 'الحد ١٠٠، وتتجدد ١٠ كل ساعة. كل هجوم على منطقة يكلّف ١٠. إذا نزل الجوع تحت ٣٠ يصير التجدد ٥ فقط.'],
  hunger: ['الجوع', 'الحد ١٠٠، وينقص ٥ كل ساعة. تحت ٣٠ ينخفض تجدد الطاقة إلى النصف.'],
  balance: ['الرصيد', 'مالك الشخصي: يأتي من الأجور والبيع والإنتاج، ويُصرف على الشراء والأجور والرسوم.'],
  country: ['الدولة', 'الدولة التي تحمل جنسيتها: تدفع ضرائبها وتصوّت في انتخاباتها وتخدم في جيشها.'],
  tick: ['الدورة الساعية', 'كل ساعة يحسب الخادم الإنتاج والأجور والضرائب. الوقت هو آخر دورة نُفذت، والرقم الأخضر ما وصل إليك فيها.'],
  level: ['المستوى', 'يرتفع بالخبرة. الحلقة حول الصورة تُظهر تقدّمك إلى المستوى التالي.'],
  xp: ['الخبرة', 'تُجمع من المهام اليومية والأسبوعية، وهي وحدها التي ترفع مستواك.'],
  map: ['الخريطة', 'خريطة العالم: اضغط أي دولة أو منطقة لتراها، وأسهم الخريطة للتنقل.'],
  profile: ['التقدّم', 'ملفك: رتبتك العسكرية ومستواك وأموالك وما تملكه.'],
  shop: ['المتجر', 'مظاهر تجميلية فقط، لا تعطي أفضلية في اللعب.'],
  news: ['الأخبار', 'آخر ما يجري في العالم.'],
  countrytab: ['الدولة', 'نظام الحكم والرئيس والانتخابات والضرائب.'],
  party: ['الحزب', 'الأحزاب ومقاعدها، والانضمام أو التأسيس.'],
  missions: ['الأحداث', 'المهام اليومية والأسبوعية ومكافآتها.'],
  feed: ['الموجز', 'سجل ما حدث في العالم.'],
  inventory: ['المخزون', 'الموارد التي تملكها في مخزنك.'],
  army: ['الوحدة', 'وحدتك العسكرية وحالتها وموقعها.'],
  battles: ['المعارك', 'المعارك الجارية والمنتهية.'],
  market: ['السوق', 'بيع وشراء الموارد بين القادة.'],
  company: ['الشركات', 'شركتك وعمالها وإنتاجها وخزينتها.']
};

function showTip(target) {
  const key = target.dataset.tip;
  const t = TIPS[key];
  if (!t) return;
  let tip = document.getElementById('tip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'tip';
    tip.className = 'tip';
    tip.hidden = true;
    document.body.appendChild(tip);
  }
  tip.innerHTML = `<b>${esc(t[0])}</b><span>${esc(t[1])}</span>`;
  tip.hidden = false;
  const r = target.getBoundingClientRect();
  const w = Math.min(240, Math.max(160, window.innerWidth - 24));
  tip.style.maxWidth = w + 'px';
  const left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2));
  const top = r.bottom + 8 + 90 > window.innerHeight ? Math.max(8, r.top - 96) : r.bottom + 8;
  tip.style.left = left + 'px';
  tip.style.top = top + 'px';
  tip.style.width = w + 'px';
}

function hideTip() {
  const tip = document.getElementById('tip');
  if (tip) tip.hidden = true;
}

function wireTips() {
  let timer = null;
  let fired = false;
  document.addEventListener('pointerdown', (ev) => {
    const target = ev.target.closest && ev.target.closest('[data-tip]');
    if (!target) return;
    fired = false;
    clearTimeout(timer);
    timer = setTimeout(() => { fired = true; showTip(target); }, 450);
  }, { passive: true });
  ['pointerup', 'pointercancel', 'pointerleave', 'scroll'].forEach((name) => {
    document.addEventListener(name, () => { clearTimeout(timer); setTimeout(hideTip, 2600); }, { passive: true });
  });
  document.addEventListener('click', (ev) => {
    if (fired) { ev.preventDefault(); ev.stopPropagation(); fired = false; }
    hideTip();
  }, true);
}

function countryFlag(d, id) {
  const list = (d.world && d.world.countries) || [];
  const c = list.find((x) => x.id === id);
  if (!c) return '';
  // the 20px PNG was a raster stretched into a 20x14 box, so a 1:2 flag like Sudan's was
  // cropped and blurred on a phone. The SVG keeps its own proportions and stays sharp at
  // any device pixel ratio; width:auto means nothing is stretched, it is letterboxed.
  return `<img class="flag-sm" src="https://flagcdn.com/${String(c.code).toLowerCase()}.svg" style="height:14px;width:auto" alt="${esc(c.name_ar || '')}">`;
}

function hud(d) {
  const me = d.me || {};
  const st = me.stats || {};
  const max = d.stats_max || { health: 100, energy: 100, hunger: 100 };
  const cost = d.stat_costs || {};
  return `${avatarChip(me)}
    <span class="chip" data-tip="balance">${icon('coin')}<b>${num(me.wallet)}</b></span>
    <span class="chip" data-tip="country">${countryFlag(d, me.country_id)}</span>
    ${statChip('health', st.health, max.health)}
    ${statChip('energy', st.energy, max.energy, cost.attack)}
    ${statChip('hunger', st.hunger, max.hunger)}
    ${statChip('stamina', st.stamina, max.stamina, cost.work)}`;
}

// a resource reads as current over maximum, with a bar filled to that ratio, so the
// player can see how many actions he has left instead of a bare figure
function statChip(kind, value, max, actionCost) {
  const iconFor = { health: 'heart', energy: 'bolt', hunger: 'wheat', stamina: 'shield' };
  const v = Math.max(0, Number(value || 0));
  const m = Math.max(1, Number(max || 100));
  const filled = Math.min(100, (v / m) * 100);
  const full = v >= m;
  const price = Number(actionCost || 0);
  return `<span class="chip stat stat-${kind}${full ? ' full' : ''}" data-tip="${kind}">${icon(iconFor[kind])}<b>${num(v)}/${num(m)}</b><span class="bar-mini" aria-hidden="true"><span style="width:${filled}%"></span></span>${price > 0 ? `<em class="cost">−${num(price)}</em>` : ''}</span>`;
}

function strip(d) {
  // the owner asked for both chips above the map to go, so the map starts higher:
  // the hourly-cycle chip and the company-treasury chip. The strip element is hidden
  // by the caller when it has nothing in it, so it takes no height.
  return '';
}

/* سوق المرتزقة: يعرض العقود من view_mercenary_market وينضم/ينهي عبر
   cmd_enlist_mercenary و cmd_close_mercenary_contract. كل رقم من الخادم. */
(function () {
  const MARK = 'الوحدة العسكرية';
  let data = null;
  let loading = false;
  let note = '';

  function contractRow(c) {
    const status = c.enlisted
      ? '<span class="sub">منضم</span>'
      : (c.own_country
        ? '<span class="sub">دولتك لا تُرسل مرتزقة إلى نفسها</span>'
        : `<button class="small-btn" data-merc-enlist="${esc(c.id)}">انضم · ${num(c.wage)}</button>`);
    return `<div class="item">
      <div class="label" style="font-weight:600;">${esc(c.country_name)}</div>
      <div class="sub">الأجر ${num(c.wage)} عن كل معركة · ${num(c.battles)} معركة</div>
      <div class="actions">${status}</div>
    </div>`;
  }

  function myRow(e) {
    return `<div class="item">
      <div class="label" style="font-weight:600;">${esc(e.country_name)}</div>
      <div class="sub">بقيت ${num(e.battles_left)} من ${num(e.battles_fought + e.battles_left)} معركة · الأجر ${num(e.wage)}</div>
      <div class="actions"><button class="small-btn" data-merc-close="${esc(e.id)}">إنهاء العقد</button></div>
    </div>`;
  }

  function body() {
    if (!data) return `<div class="card" data-merc-card="1"><h2>سوق المرتزقة</h2><p class="sub">جارٍ التحميل…</p></div>`;
    const cs = data.contracts || [];
    const mine = data.my_enlistments || [];
    return `<div class="card" data-merc-card="1">
      <h2>سوق المرتزقة</h2>
      <p class="hint">الدول تنشر عقوداً بأجر لكل معركة. الانضمام لا يكلّفك شيئاً: تُدفع لك أجرة عن كل معركة تخوضها باسم الدولة المتعاقدة.</p>
      ${note ? `<p class="bad">${esc(note)}</p>` : ''}
      <h3 class="sec">العقود المتاحة</h3>
      <div class="list">${cs.length ? cs.map(contractRow).join('') : '<div class="item"><div class="sub">لا عقود منشورة الآن.</div></div>'}</div>
      <h3 class="sec">عقودي</h3>
      <div class="list">${mine.length ? mine.map(myRow).join('') : '<div class="item"><div class="sub">لا عقد لك.</div></div>'}</div>
    </div>`;
  }

  function paint() {
    const box = document.querySelector('[data-merc-card]');
    if (box) box.outerHTML = body();
  }

  async function load() {
    if (loading) return;
    loading = true;
    try { data = await rpc('view_mercenary_market'); }
    catch (e) { data = { contracts: [], my_enlistments: [] }; note = (e && e.message) ? String(e.message) : 'تعذّر تحميل السوق'; }
    loading = false;
    paint();
  }

  function inject() {
    const view = document.getElementById('view');
    if (!view) return;
    let host = null;
    for (const el of view.querySelectorAll('.card')) {
      if (el.textContent.indexOf(MARK) !== -1) { host = el; break; }
    }
    if (!host) return;
    if (document.querySelector('[data-merc-card]')) { if (!data && !loading) load(); return; }
    host.insertAdjacentHTML('afterend', body());
    if (!data) load();
  }

  async function run(fn, args, okMsg) {
    try {
      await rpc(fn, args);
      toast(okMsg);
      note = '';
    } catch (e) {
      note = (e && e.message) ? String(e.message) : 'تعذّر تنفيذ الطلب';
      toast(note, true);
    }
    data = null;
    await refresh();
    await load();
  }

  document.addEventListener('click', (ev) => {
    const en = ev.target.closest && ev.target.closest('[data-merc-enlist]');
    const cl = ev.target.closest && ev.target.closest('[data-merc-close]');
    if (!en && !cl) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (en) {
      en.disabled = true;
      run('cmd_enlist_mercenary', { p_contract: en.getAttribute('data-merc-enlist'), p_key: key() }, 'تم الانضمام إلى العقد');
    } else {
      cl.disabled = true;
      run('cmd_close_mercenary_contract', { p_contract: cl.getAttribute('data-merc-close'), p_key: key() }, 'تم إنهاء العقد');
    }
  }, true);

  new MutationObserver(inject).observe(document.body, { childList: true, subtree: true });
})();

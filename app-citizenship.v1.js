/* الجنسية: بطاقة في الملف الشخصي تقرأ كل أرقامها من الخادم (view_my_citizenship)
   وتغيّر الدولة عبر cmd_choose_citizenship. لا حساب في المتصفح. */
(function () {
  const MARK = 'تقدّمك';
  let data = null;
  let loading = false;
  let failNote = '';

  function cardBody(c) {
    if (!c) return `<div class="card" data-cit-card="1"><h3>الجنسية</h3><p class="muted">جارٍ التحميل…</p></div>`;
    const cur = c.current ? esc(c.current.name_ar) : 'بلا جنسية';
    const since = c.current && c.current.since ? `منذ ${date(c.current.since)}` : '';
    const ready = c.can_change
      ? 'يمكنك تغيير جنسيتك الآن.'
      : `لا يمكن التغيير قبل ${date(c.ready_at)} (مهلة ${num(c.cooldown_days)} أيام بين كل تغييرين).`;
    const afford = c.can_afford ? '' : ` رصيدك ${num(c.balance)} ولا يكفي.`;
    const list = (c.countries || []).filter((x) => !x.current).slice(0, 12).map((x) => `
      <button class="btn ghost cit-row" data-cit="${esc(x.id)}">
        <span>${esc(x.name_ar)}</span>
        <em class="muted">${num(x.population)} نسمة</em>
      </button>`).join('');
    return `<div class="card" data-cit-card="1">
      <h3>الجنسية</h3>
      <p>${cur} ${since}</p>
      <p class="muted">تغيير الجنسية يكلّف ${num(c.cost)} من رصيدك (${num(c.balance)} لديك)، ويُنهي مناصبك وعضويتك الحزبية في دولتك السابقة، ويسري بعد ${num(c.cooldown_days)} أيام بين كل تغييرين.</p>
      <p class="${c.can_change ? '' : 'muted'}">${ready}${afford}</p>
      ${failNote ? `<p class="bad">${esc(failNote)}</p>` : ''}
      ${c.can_change ? `<div class="cit-list">${list}</div>
      <p class="muted">اضغط الدولة مرة للاختيار ومرة للتأكيد.</p>` : ''}
    </div>`;
  }

  function paint() {
    const box = document.querySelector('[data-cit-card]');
    if (box) box.outerHTML = cardBody(data);
  }

  async function load() {
    if (loading) return;
    loading = true;
    try { data = await rpc('view_my_citizenship'); }
    catch (e) { data = null; failNote = e && e.message ? String(e.message) : 'تعذّر تحميل الجنسية'; }
    loading = false;
    paint();
  }

  function inject() {
    const view = document.getElementById('view');
    if (!view) return;
    const cards = view.querySelectorAll('.card');
    let profile = null;
    for (const el of cards) { if (el.textContent.indexOf(MARK) !== -1) { profile = el; break; } }
    if (!profile) return;
    if (document.querySelector('[data-cit-card]')) { if (!data && !loading) load(); return; }
    profile.insertAdjacentHTML('afterend', cardBody(data));
    if (!data) load();
  }

  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest && ev.target.closest('[data-cit]');
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (b.dataset.confirm !== '1') {
      document.querySelectorAll('[data-cit]').forEach((x) => { x.dataset.confirm = ''; x.textContent = x.textContent.replace(' — تأكيد؟', ''); });
      b.dataset.confirm = '1';
      b.insertAdjacentHTML('beforeend', ' — تأكيد؟');
      return;
    }
    const id = b.getAttribute('data-cit');
    b.disabled = true;
    try {
      await rpc('cmd_choose_citizenship', { p_country: id, p_key: key() });
      toast('تم تغيير الجنسية');
      failNote = '';
      data = null;
      await refresh();
      await load();
    } catch (e) {
      failNote = (e && e.message) ? String(e.message) : 'تعذّر التغيير';
      toast(failNote, true);
      b.disabled = false;
    }
  }, true);

  new MutationObserver(inject).observe(document.body, { childList: true, subtree: true });
})();

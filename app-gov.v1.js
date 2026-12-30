/* الحكومة: وزارات بألقاب وصلاحيات، ومن يشغل كل وزارة — كل شيء من view_government. */
(function () {
  const MARK = 'السياسة';
  let data = null, loading = false, note = '';

  const PERM_AR = {
    set_tax: 'ضبط الضرائب', set_market_tax: 'ضريبة السوق', set_recruit: 'التجنيد',
    set_orders: 'أوامر القتال', set_interior: 'الداخلية', manage_resistance: 'المقاومة',
    diplomacy: 'الدبلوماسية', announce_government: 'الإعلانات الحكومية'
  };

  function body() {
    if (!data) return `<div class="card" data-gov-card="1"><h2>الحكومة</h2><p class="sub">جارٍ التحميل…</p></div>`;
    const mins = data.ministries || [];
    const pres = data.president;
    const mine = (data.my_permissions || []).map((p) => `<span class="chip">${esc(PERM_AR[p] || p)}</span>`).join('');
    return `<div class="card" data-gov-card="1">
      <h2>الحكومة</h2>
      <p class="hint">لكل وزارة لقبها وصلاحياتها، والصلاحية تُفحص على الخادم عند كل أمر لا في الشاشة. رئيس الدولة يملك كل الصلاحيات.</p>
      ${note ? `<p class="bad">${esc(note)}</p>` : ''}
      <div class="row"><span class="label">رئيس الدولة</span><span class="value">${pres ? 'مُعيَّن' : 'شاغر'}</span></div>
      <div class="list" style="margin-top:8px;">
        ${mins.map((m) => `
          <div class="item">
            <div class="title">${esc(m.title)} ${m.is_me ? '<span class="tag good">أنت</span>' : ''}</div>
            <div class="sub">${m.holder ? 'مُعيَّن' : 'شاغرة'} · الصلاحيات: ${(m.permissions || []).map((p) => esc(PERM_AR[p] || p)).join(' · ')}</div>
          </div>`).join('')}
      </div>
      <h3 class="sec">صلاحياتك</h3>
      <div class="chip-row">${mine || '<span class="chip">لا صلاحيات حكومية</span>'}</div>
    </div>`;
  }

  function paint() { const b = document.querySelector('[data-gov-card]'); if (b) b.outerHTML = body(); }

  async function load() {
    if (loading) return;
    loading = true;
    try { data = await rpc('view_government'); }
    catch (e) { data = { ministries: [], my_permissions: [] }; note = (e && e.message) ? String(e.message) : 'تعذّر تحميل الحكومة'; }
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
    if (document.querySelector('[data-gov-card]')) { if (!data && !loading) load(); return; }
    host.insertAdjacentHTML('afterend', body());
    if (!data) load();
  }

  new MutationObserver(inject).observe(document.body, { childList: true, subtree: true });
})();

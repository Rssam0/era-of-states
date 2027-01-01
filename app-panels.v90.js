/* an occupied region is a region you hold but do not own: say so, and say how restless it is */
function regionLabel(r) {
  if (!r) return '';
  return r.occupied
    ? `${esc(r.name_ar)} — محتلة · مقاومة ${num(r.resistance || 0)}`
    : esc(r.name_ar);
}

/* ----------------------------------------------------------------- company */
function viewCompany(d) {
  const c = d.company;
  if (!c) {
    const regions = (state.world && state.world.my_regions) || [];
    return `
    <p class="purpose">شركتك: ما تنتجه، ومن يعمل فيها، وكم تجمع من الإنتاج.</p><div class="card">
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
          <select id="cregion">${regions.map((r) => `<option value="${r.id}">${regionLabel(r)}</option>`).join('')}</select>
        </div>
      </div>
      <button class="primary-btn" data-action="create-company">أنشئ الشركة (رسوم ${num(d.ticks.config.company_creation_fee)})</button>
    </div>
    ${jobBoardCard(d)}`;
  }

  const p = c.preview || {};
  const emp = c.employees[0];
  const crewEmp = ((state.crew || {}).employees || [])[0];
  return `
    <div class="card">
      <h2>${esc(c.name_ar)}</h2>
      <div class="sub" style="color:var(--muted); font-size:12px;">${esc(c.product_name)} — ${esc(c.region_name)}</div>
      <div class="kv-grid" style="margin-top:10px;">
        <div class="kv"><div class="k">خزينة الشركة</div><div class="v">${num(c.treasury)}</div></div>
        <div class="kv"><div class="k">أجر الساعة</div><div class="v">${num(p.wage_bill)}</div></div>
        <div class="kv"><div class="k">الإنتاج المتوقع/ساعة</div><div class="v">${num(p.output_per_hour)}</div></div>
        <div class="kv"><div class="k">مهارة الإنتاج</div><div class="v">${num(p.production_skill_value)} · ×${dec(p.production_skill_bonus)}</div></div>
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
          ${crewEmp ? `<div class="sub">الطبع ${esc(crewEmp.trait_name || '—')} · التخصص ${num(crewEmp.spec_days)} يوم (+${pct(crewEmp.spec_bonus)})</div>` : ''}
          <div class="bar"><span style="width:${Math.min(100, Number(emp.happiness))}%"></span></div>
          <div class="actions">
            <input id="wage-input" type="number" min="5" value="${emp.wage}" style="max-width:120px;">
            <button class="small-btn" data-action="set-wage" data-id="${emp.id}">تعديل الأجر</button>
            ${crewEmp && crewEmp.can_train ? `<button class="small-btn" data-action="train-employee" data-id="${emp.id}">درّب (${num((state.crew || {}).training_cost)})</button>` : ''}
          </div>
        </div>` : `<p class="empty">لا موظفين. كل شركة تحتاج عاملاً واحداً على الأقل.</p>
        <button class="small-btn" data-action="hire">وظّف عاملاً (${num(d.ticks.config.employee_hiring_fee)})</button>`}
    </div>

    <div class="card">
      <h2>أحداث الموظفين</h2>
      ${((state.employeeEvents || {}).events || []).length ? ((state.employeeEvents || {}).events || []).map((e) => `<div class="row"><span class="label">${esc(e.employee)} · ${esc(e.title)}</span><span class="value">${(e.options || []).map((o) => `<button class="small-btn" data-action="resolve-employee-event" data-id="${e.id}" data-option="${o.code}">${esc(o.label)}</button>`).join(' ')}</span></div>`).join('') : '<p class="empty">لا أحداث تنتظر ردك.</p>'}
    </div>

    <div class="card">
      <h2>ترقيات الشركة</h2>
      ${((state.upgrades || {}).tracks || []).map((t) => `<div class="row"><span class="label">${esc(t.name_ar)} · المستوى ${num(t.level)}/${num((state.upgrades || {}).max_level)}</span><span class="value">${Number(t.level) >= Number((state.upgrades || {}).max_level) ? 'أعلى مستوى' : `<button class="small-btn" data-action="company-upgrade" data-id="${t.code}">ترقية (${num(t.next_cost)})</button>`}</span></div>`).join('') || '<p class="empty">لا ترقيات متاحة.</p>'}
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
      <h2>انشر وظيفة</h2>
      <p class="hint">اعرض وظيفة أو اطلب مديراً. الأجر يدفع كل ساعة من خزينة الشركة.</p>
      <div class="form-grid">
        <div><label for="job-wage">أجر الوظيفة</label><input id="job-wage" type="number" min="5" value="30"></div>
        <div><label for="mgr-salary">راتب المدير</label><input id="mgr-salary" type="number" min="0" value="40"></div>
      </div>
      <div class="actions" style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
        <button class="small-btn" data-action="post-job">انشر وظيفة</button>
        <button class="small-btn" data-action="post-manager">اطلب مديراً</button>
      </div>
      ${d.jobs.manager_listings.length ? `<h3>عروض إدارة</h3>${d.jobs.manager_listings.map((l) => `<div class="row"><span class="label">${esc(l.company)}</span><span class="value">${num(l.salary)}</span><button class="small-btn" data-action="take-manager" data-id="${l.id}">اقبل</button></div>`).join('')}` : ''}
    </div>
    ${jobBoardCard(d)}`;
}

/* the job market belongs to everyone, not only to owners */
function jobBoardCard(d) {
  const j = d.jobs || {};
  const mine = new Set((j.my_listings || []).map((l) => l.id));
  const listings = j.listings || [];
  const apps = j.applications || [];
  const contracts = j.my_contracts || [];
  const received = j.received || [];
  const labels = { pending: 'بالانتظار', accepted: 'مقبول', rejected: 'مرفوض', withdrawn: 'مسحوب' };
  return `<div class="card">
    <h2>سوق العمل</h2>
    <p class="hint">الشركات تنشر وظائف بأجر معلن، والقائد يتقدّم. الأجر يدفع كل ساعة من خزينة الشركة.</p>
    <h3>وظائف معروضة</h3>
    ${listings.length ? listings.map((l) => `<div class="row">
      <span class="label">${esc(l.company)} — أجر ${num(l.wage)} · ${num(l.slots)} مقعد</span>
      <span class="value">${mine.has(l.id) ? '<span class="tag">وظيفتك</span>' : `<button class="small-btn" data-action="apply-job" data-id="${l.id}">تقدّم</button>`}</span>
    </div>`).join('') : '<p class="empty">لا وظائف معروضة الآن.</p>'}
    ${received.length ? `<h3>تقديمات على وظائفك</h3>${received.map((a) => `<div class="row">
      <span class="label">${esc(a.applicant || '—')} · المستوى ${num(a.level)} · أجر ${num(a.wage)}</span>
      <span class="value"><button class="small-btn" data-action="accept-application" data-id="${a.id}">وظّف</button>
      <button class="small-btn danger-btn" data-action="reject-application" data-id="${a.id}">ارفض</button></span>
    </div>`).join('')}` : ''}
    ${apps.length ? `<h3>تقديماتك</h3>${apps.map((a) => `<div class="row"><span class="label">${esc(a.company || '')}</span><span class="value">${labels[a.status] || esc(a.status)}</span></div>`).join('')}` : ''}
    ${contracts.length ? `<h3>عقودك</h3>${contracts.map((c) => `<div class="row"><span class="label">${esc(c.company || '')} · أجر ${num(c.wage)}</span><span class="value">${date(c.end_at)}</span></div>`).join('')}` : ''}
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
        ${r.code === 'food' ? `<button class="small-btn" data-action="eat" data-id="1">كُل ١ (+${num((d.stat_costs || {}).hunger_per_food || 5)} جوع)</button>
        <button class="small-btn" data-action="eat" data-id="5">كُل ٥</button>` : ''}
      </div>
    </div>`).join('');

  return `
    <p class="purpose">السوق: اشترِ ما تحتاجه وبع ما تنتجه. كل صفقة يمرّرها الخادم.</p>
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

/* unit marks as small illustrations: filled shapes, three tones each, sitting on
   their own badge so the eye lands on them before the numbers.
   infantry reads as a person standing with a rifle, armour as a hull with a
   turret and tracks. */
const UNIT_ART = {
  infantry: `
    <ellipse cx="16" cy="28.4" rx="8.5" ry="1.7" fill="#0d1116" opacity=".55"/>
    <path d="M12.2 19.5h3.2v8.4h-3.2z" fill="#33402f"/>
    <path d="M16.6 19.5h3.2v8.4h-3.2z" fill="#3f4d38"/>
    <path d="M10.8 12h10.4l1.4 8.6H9.6z" fill="#5c7048"/>
    <path d="M10.8 12h4.2l-.9 8.6H9.6z" fill="#738d59"/>
    <path d="M9.6 13.2l-2.2 6 2.6.7 2-6z" fill="#4d6040"/>
    <path d="M22.2 13.2l2 5.2-2.6.8-2-5.4z" fill="#5c7048"/>
    <circle cx="16" cy="9" r="3" fill="#c9a678"/>
    <path d="M12.3 8.4a3.7 3.7 0 0 1 7.4 0z" fill="#3b4a33"/>
    <path d="M11.7 8.4h8.6v1.3h-8.6z" fill="#2c3827"/>
    <path d="M6.6 17.6l12.2-3.4.7 2.2-12.2 3.4z" fill="#8a6a3a"/>
    <path d="M18.4 13.9l3.6-1 .6 2-3.6 1z" fill="#c8a25c"/>`,
  armor: `
    <ellipse cx="16" cy="28.2" rx="12.5" ry="2" fill="#0d1116" opacity=".55"/>
    <rect x="3" y="21" width="26" height="6.4" rx="3.2" fill="#232a31"/>
    <circle cx="8" cy="24.2" r="1.7" fill="#3f4c58"/>
    <circle cx="13" cy="24.2" r="1.7" fill="#3f4c58"/>
    <circle cx="19" cy="24.2" r="1.7" fill="#3f4c58"/>
    <circle cx="24" cy="24.2" r="1.7" fill="#3f4c58"/>
    <path d="M3.6 15h24.8l1 6.4H2.6z" fill="#4f6242"/>
    <path d="M3.6 15h10.6l-.7 6.4H2.6z" fill="#64794f"/>
    <path d="M10.6 8.8h11.6l1.8 6.4H9.4z" fill="#5c7048"/>
    <path d="M10.6 8.8h5.4l-1.2 6.4h-4z" fill="#748d5a"/>
    <rect x="21.4" y="10.2" width="9.2" height="2.6" rx="1.3" fill="#a8853f"/>
    <rect x="21.4" y="10.2" width="9.2" height="1.1" rx=".5" fill="#e0c089"/>`,
  artillery: `
    <ellipse cx="16" cy="28" rx="11" ry="1.9" fill="#0d1116" opacity=".55"/>
    <circle cx="9" cy="23.4" r="4.4" fill="#232a31"/>
    <circle cx="9" cy="23.4" r="1.9" fill="#3f4c58"/>
    <circle cx="21.6" cy="23.4" r="3.4" fill="#232a31"/>
    <circle cx="21.6" cy="23.4" r="1.5" fill="#3f4c58"/>
    <path d="M8 18.6l3.4-8h8.2l2 8z" fill="#55693f"/>
    <path d="M8 18.6l3.4-8h3.4l-2 8z" fill="#6b8352"/>
    <rect x="17" y="7.2" width="13" height="3" rx="1.5" transform="rotate(-24 17 7.2)" fill="#a8853f"/>
    <rect x="17" y="7.2" width="13" height="1.2" rx=".6" transform="rotate(-24 17 7.2)" fill="#e0c089"/>`,
  naval: `
    <ellipse cx="16" cy="27.6" rx="12" ry="2" fill="#0d1116" opacity=".55"/>
    <path d="M3.4 20.4h25.2l-3.4 6.2H6.8z" fill="#3f4f5e"/>
    <path d="M3.4 20.4h12l-1.6 6.2H6.8z" fill="#556a7c"/>
    <path d="M11 12.4h10l1.4 8H9.6z" fill="#4f6242"/>
    <path d="M11 12.4h4.6l-.8 8H9.6z" fill="#64794f"/>
    <rect x="15.2" y="6.4" width="1.8" height="6.4" fill="#a8853f"/>
    <path d="M17.4 6.8l5 2.6-5 2.6z" fill="#c8a25c"/>`,
  aircraft: `
    <ellipse cx="16" cy="28" rx="10" ry="1.7" fill="#0d1116" opacity=".55"/>
    <path d="M15.2 5.2l3.4 9.4 9 4.2v2.4l-9-1.6-1.6 6.2 3 2v1.8l-4.2-1.2-4.2 1.2v-1.8l3-2-1.6-6.2-9 1.6v-2.4l9-4.2z" fill="#5c7048"/>
    <path d="M15.2 5.2l3.4 9.4 9 4.2v2.4l-9-1.6-1.6 6.2 3 2v1.8l-4.2-1.2z" fill="#3f4f3a"/>`
};

function unitIcon(code) {
  const art = UNIT_ART[code] || UNIT_ART.infantry;
  return `<span style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:12px;background:#1c232b;border:1px solid #313b47;box-shadow:inset 0 1px 0 rgba(200,162,92,.10);flex:0 0 auto;">
    <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">${art}</svg>
  </span>`;
}

/* -------------------------------------------------------------------- army */

/* weapon art: a silhouette drawn from the weapon's own shape */
const WEAPON_PATHS = {
  knife:  'M8 22 L30 6 L34 10 L14 26 Z M10 24 L6 28 L8 30 L12 26 Z',
  pistol: 'M10 10 h26 v6 h-6 l-2 4 h-4 l-2 -4 h-6 z M30 16 h6 v3 h-6 z M14 16 h6 v10 h-4 z',
  rifle:  'M4 16 h40 v5 h-40 z M44 14 h10 v4 h-10 z M16 21 h8 v6 h-8 z M26 21 h6 v3 h-6 z M10 21 l-4 6 h4 z',
  sniper: 'M2 17 h48 v4 h-48 z M50 15 h12 v3 h-12 z M18 21 h6 v6 h-6 z M24 13 h12 v3 h-12 z M34 9 h4 v4 h-4 z',
  tank:   'M6 20 h40 v8 h-40 z M12 14 h22 v6 h-22 z M46 18 h12 v4 h-12 z M14 28 h6 v3 h-6 z M32 28 h6 v3 h-6 z',
  plane:  'M4 17 h44 v4 h-44 z M20 10 h10 v6 h-10 z M20 22 h10 v6 h-10 z M48 15 h10 v8 h-10 z M10 13 h6 v3 h-6 z'
};

function weaponArt(code) {
  const path = WEAPON_PATHS[code] || WEAPON_PATHS.rifle;
  return `<svg class="wart" viewBox="0 0 64 34" aria-hidden="true">
    <path d="${path}" fill="#2c333c" stroke="#c8a25c" stroke-width="1.2" stroke-linejoin="round"></path>
  </svg>`;
}


function viewSkills() {
  const sk = state.skills;
  if (!sk) return '';
  const rows = sk.skills || [];
  const econ = rows.filter((x) => x.kind === 'economic');
  const war = rows.filter((x) => x.kind === 'war');
  const row = (x) => `
    <div class="item">
      <div class="title">${esc(x.name_ar)} <span class="sub">المستوى ${num(x.level)} من ${num(x.max_level)}</span></div>
      <div class="sub">${esc(x.description_ar)}</div>
      <div class="sub">الآن ${num(x.value)}${esc(x.unit_ar || '')}${x.next_value != null ? ` · التالي ${num(x.next_value)}${esc(x.unit_ar || '')}` : ' · أعلى مستوى'}</div>
      <div class="actions">
        ${x.locked
          ? `<span class="sub">يُفتح عند المستوى ${num(x.unlock_level)}</span>`
          : (x.next_cost == null
            ? '<span class="sub">مكتمل</span>'
            : `<button class="small-btn" data-action="skill-upgrade" data-id="${x.code}" ${x.affordable ? '' : 'disabled'}>ارفع · ${num(x.next_cost)} نقطة</button>`)}
      </div>
    </div>`;
  return `<div class="card">
    <h2>المهارات</h2>
    <div class="sub">نقاطك: ${num(sk.points)} من ${num(sk.points_earned)} · تُصرف ${num(sk.points_spent)} · كل مستوى لاعب يمنحك ٤ نقاط</div>
    <h3 class="sec">اقتصادية</h3>
    <div class="list">${econ.map(row).join('')}</div>
    <h3 class="sec">حربية</h3>
    <div class="list">${war.map(row).join('')}</div>
  </div>`;
}

function combatStats() {
  const c = state.combat;
  if (!c) return '';
  const w = c.weapon;
  return `<div class="card">
    <h2>القتال</h2>
    <p class="hint">كل رقم هنا من الخادم: الصحة في المعركة من مهارة الصحة، والضرر من الهجوم والسلاح والذخيرة والرتبة.</p>
    <div class="kv-grid">
      <div class="kv"><div class="k">الصحة في المعركة</div><div class="v">${num(c.health)}</div></div>
      <div class="kv"><div class="k">الهجوم</div><div class="v">${num(c.attack)}</div></div>
      <div class="kv"><div class="k">الدقة</div><div class="v">${num(c.precision)}٪</div></div>
      <div class="kv"><div class="k">فرصة الحرج</div><div class="v">${num(c.crit_chance)}٪</div></div>
      <div class="kv"><div class="k">الدرع</div><div class="v">${num(c.armor)}</div></div>
      <div class="kv"><div class="k">المراوغة</div><div class="v">${num(c.dodge)}٪</div></div>
    </div>
    <div class="sub">${w
      ? `في يدك: ${esc(w.name_ar)} · الحالة ${num(w.condition)}٪ · ${c.loaded ? `مذخّر ${esc(ammoName(c.ammo_code))} (${num(c.ammo)})` : 'بلا ذخيرة، فالضربة ٤٠ فقط بلا حرج'}`
      : 'لا سلاح في يدك، فالضربة ٤٠ فقط.'}</div>
  </div>`;
}

function ammoName(code) {
  return ({ light_ammo: 'ذخيرة خفيفة', ammo: 'ذخيرة', heavy_ammo: 'ذخيرة ثقيلة' })[code] || '';
}

function viewWeapons() {
  const a = state.combat || {};
  const weapons = a.weapons || [];
  const ammo = (state.arsenal && state.arsenal.ammo) || [];
  const crates = a.crates || {};
  const ammoLine = ammo.length
    ? ammo.map((x) => `${esc(x.name_ar)} ${num(x.quantity)}`).join(' · ')
    : 'لا ذخيرة في المخزن';
  return `<div class="card">
    <h2>الأسلحة (${num(weapons.length)})</h2>
    <p class="hint">كل سلاح له حالة تنقص مع كل ضربة. السلاح المنكسر يبقى في مخزونك خردةً، ولا يُستخدم حتى تجهّز غيره.</p>
    <div class="sub">الذخيرة: ${ammoLine}</div>
    ${weapons.length ? `<div class="list">
      ${weapons.map((w) => `
        <div class="item">
          <div class="wart-wrap">${weaponArt(w.code)}</div>
          <div class="title">${esc(w.name_ar)} ${w.equipped ? '<span class="tag good">في يدك</span>' : ''} ${w.broken ? '<span class="tag bad">منكسر</span>' : ''}</div>
          <div class="sub">ضرر ${num(w.damage_min)}–${num(w.damage_max)} · حرج ${num(w.crit_min)}–${num(w.crit_max)}٪ · الحالة ${num(w.condition)}٪${w.ammo_code ? ' · يحتاج ' + esc(ammoName(w.ammo_code)) : ' · لا يحتاج ذخيرة'}</div>
          ${(!w.equipped && !w.broken && w.condition > 0)
            ? `<div class="actions"><button class="small-btn" data-action="equip-weapon" data-id="${w.id}">جهّزه</button></div>` : ''}
        </div>`).join('')}
    </div>` : '<p class="empty">لا سلاح بعد. الأسلحة تأتي من الصناديق والغنائم.</p>'}
    <h3>الصناديق</h3>
    <div class="row"><span class="label">صناديق عادية</span><span class="value">${num(crates.crate || 0)}</span>
      ${Number(crates.crate || 0) > 0 ? `<button class="small-btn" data-action="open-crate" data-id="crate">افتح</button>` : ''}</div>
    <div class="row"><span class="label">صناديق نخبوية</span><span class="value">${num(crates.elite_crate || 0)}</span>
      ${Number(crates.elite_crate || 0) > 0 ? `<button class="small-btn" data-action="open-crate" data-id="elite_crate">افتح</button>` : ''}</div>
    <p class="hint">الصندوق يفتح على سلاح باحتمال ٣٠٪، وإلا فرصاص خردة.</p>
  </div>`;
}

/* ------------------------------------------------------- resistance card */
function resistanceCard() {
  const r = state.resistance;
  if (!r) return '';
  const owner = r.as_owner || [];
  const occ = r.as_occupier || [];
  if (!owner.length && !occ.length) return '';
  return `
    <div class="card">
      <h2>المقاومة والاحتلال</h2>
      ${owner.length ? `
        <p class="hint">أرضك المحتلة. المقاومة ترتفع كل يوم، وعند ${num(r.threshold)} تستطيع إعلان الانتفاضة بميليشيا من أهلها.</p>
        <div class="list">
          ${owner.map((o) => `
            <div class="item">
              <div class="label" style="font-weight:600;">${esc(o.region_name)}</div>
              <div class="sub">المحتل ${esc(o.occupier_name)} · المقاومة ${num(o.resistance)}/${num(r.threshold)} · +${num(o.gain)} يوميًا · الميليشيا ${num(o.militia)} · الكلفة ${num(o.cost)}</div>
              <div class="actions" style="margin-top:6px;">
                <button class="small-btn" data-action="declare-uprising" data-id="${o.occupation_id}" ${o.can_declare ? '' : 'disabled'}>أعلن الانتفاضة</button>
              </div>
            </div>`).join('')}
        </div>` : ''}
      ${occ.length ? `
        <p class="hint">أرض تحتلّها. الحامية تكلّفك كل يوم، والقمع يكلّفك مرة ويُنزل المقاومة.</p>
        <div class="list">
          ${occ.map((o) => `
            <div class="item">
              <div class="label" style="font-weight:600;">${esc(o.region_name)}</div>
              <div class="sub">صاحبها ${esc(o.owner_name)} · المقاومة ${num(o.resistance)} · كلفة الحامية ${num(o.hold_cost)} يوميًا${Number(o.hold_multiplier) > 1 ? ' (×' + dec(o.hold_multiplier) + ' بعد انتفاضة فاشلة)' : ''}</div>
              <div class="actions" style="margin-top:6px;">
                <button class="small-btn" data-action="suppress-resistance" data-id="${o.occupation_id}">اقمع (${num(o.suppress_cost)})</button>
              </div>
            </div>`).join('')}
        </div>` : ''}
    </div>`;
}

function viewArmy(d) {
  const units = d.army.units;
return `<div class="mu-screen">
    <div class="card">
      <h2>الوحدة العسكرية</h2>
      <p class="hint">الوحدات تُشترى في العاصمة، وتُنشر في منطقة تملكها، ثم تهجم على منطقة مجاورة.</p>
      <div class="list">
        ${d.army.types.map((t) => `
          <div class="item" style="display:flex;gap:10px;align-items:center;">
            ${unitIcon(t.code)}
            <div style="flex:1;min-width:0;">
              <div class="label" style="font-weight:600;margin-bottom:2px;">${esc(t.name_ar)}</div>
              <div class="sub">هجوم ${num(t.attack)} · دفاع ${num(t.defense)} · صحة ${num(t.health)} · السعر ${num(t.cost)}</div>
              <div class="actions" style="margin-top:6px;">
                <input class="qty-in" data-unit="${t.code}" type="number" min="1" max="20" value="1" style="max-width:80px;">
                <button class="small-btn" data-action="buy-unit" data-id="${t.code}">اشترِ</button>
              </div>
            </div>
          </div>`).join('')}
      </div>
    </div>
    ${combatStats()}
    ${viewWeapons()}
    ${mercenaryCard()}
    <div class="card">
      <h2>وحداتي (${num(units.length)}/${num(d.army.max_units)})</h2>
      ${units.length ? units.map((u) => `
        <div class="item" style="display:flex;gap:10px;align-items:center;">
          ${unitIcon(u.unit_type || u.type || 'infantry')}
          <div style="flex:1;min-width:0;">
            <div class="label" style="font-weight:600;margin-bottom:2px;">${esc(u.name_ar || '')}</div>
            <div class="sub">${esc(u.region_name)} · الصحة ${num(u.health)} · المعنويات ${num(u.morale)} · الإمداد ${num(u.supply)}</div>
            <div class="actions" style="margin-top:6px;">
              <select class="region-pick" data-unit="${u.id}">
                ${((state.world && state.world.my_regions) || []).filter((r) => r.mine).map((r) => `<option value="${r.id}">${regionLabel(r)}</option>`).join('')}
              </select>
              <button class="small-btn" data-action="deploy-unit" data-id="${u.id}">انشر</button>
            </div>
          </div>
        </div>`).join('') : '<p class="empty">لا وحدات. اشترِ وحدة مشاة أولاً.</p>'}
    </div>
    ${resistanceCard()}
    ${unitGroupCard(d)}
    ${battlesCard(d)}
    </div>`;
}

/* ----------------------------------------------------------------- politics */
/* ------------------------------------------------------- cabinet emblems */
const PORTFOLIO_ART = {
  finance: `<path d="M6.5 11.2 L21 7.4 L23.2 13.2 L8.7 17 Z" fill="#6f9e6a" stroke="#1a1f26" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M10.4 14.6 L26 10.6 L28 18.8 L12.4 22.8 Z" fill="#8fc98a" stroke="#1a1f26" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M18.4 19.4 v-5.2 l3.2 5.2 v-5.2" fill="none" stroke="#1a1f26" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
    <ellipse cx="9" cy="25" rx="5.4" ry="2.3" fill="#b8913f" stroke="#1a1f26" stroke-width="1.2"/>
    <ellipse cx="9" cy="22.9" rx="5.4" ry="2.3" fill="#d9ab52" stroke="#1a1f26" stroke-width="1.2"/>
    <ellipse cx="9" cy="20.8" rx="5.4" ry="2.3" fill="#eec872" stroke="#1a1f26" stroke-width="1.2"/>`,
  defence: `<path d="M16 5l9 3.4v7.2c0 5.2-3.6 8.6-9 10.4-5.4-1.8-9-5.2-9-10.4V8.4z" fill="#5c7048"/><path d="M16 5l9 3.4v7.2c0 5.2-3.6 8.6-9 10.4z" fill="#3f4f38"/><path d="M16 10.6l1.7 3.6 3.9.5-2.9 2.7.8 3.9-3.5-2-3.5 2 .8-3.9-2.9-2.7 3.9-.5z" fill="#e0c089"/>`,
  interior: `<rect x="6" y="12" width="20" height="13" rx="1.6" fill="#4f5f6e"/><path d="M6 12h20v4H6z" fill="#66798a"/><path d="M16 5l10 6.2H6z" fill="#8a6a3a"/><rect x="10.5" y="17" width="3" height="8" fill="#1c232b"/><rect x="18.5" y="17" width="3" height="8" fill="#1c232b"/>`,
  trade: `<circle cx="16" cy="8.4" r="4.6" fill="#eec872" stroke="#1a1f26" stroke-width="1.3"/>
    <path d="M16 6.2v4.4M14.4 7.4h3.2" stroke="#1a1f26" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M6.4 22.6 L14.2 17.4" stroke="#1a1f26" stroke-width="7.6" stroke-linecap="round"/>
    <path d="M25.6 22.6 L17.8 17.4" stroke="#1a1f26" stroke-width="7.6" stroke-linecap="round"/>
    <path d="M6.4 22.6 L14.2 17.4" stroke="#d9a35c" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M25.6 22.6 L17.8 17.4" stroke="#e8bd76" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M12.6 16.2 l2.2 2.6" stroke="#1a1f26" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M19.4 16.2 l-2.2 2.6" stroke="#1a1f26" stroke-width="1.2" stroke-linecap="round"/>`
};
function portfolioBadge(code) {
  const art = PORTFOLIO_ART[code] || PORTFOLIO_ART.finance;
  return `<span style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:12px;background:#1c232b;border:1px solid #313b47;box-shadow:inset 0 1px 0 rgba(200,162,92,.10);flex:0 0 auto;">
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">${art}</svg></span>`;
}

/* ------------------------------------------------------------ the cabinet */
/* the holder of a portfolio acts from here, inside the band the server enforces */
function ministerControls(pf) {
  if (pf.portfolio === 'finance') {
    return `<div class="actions" style="margin-top:6px;flex-wrap:wrap;">
      <label style="font-size:11px;color:var(--muted);">الدخل ٪</label>
      <input class="tax-in" data-tax="income" type="number" min="0" max="100" step="1" value="0" style="max-width:64px;">
      <label style="font-size:11px;color:var(--muted);">الإنتاج ٪</label>
      <input class="tax-in" data-tax="company_production" type="number" min="0" max="100" step="1" value="0" style="max-width:64px;">
      <button class="small-btn" data-action="minister-tax">طبّق</button>
    </div>`;
  }
  if (pf.portfolio === 'trade') {
    return `<div class="actions" style="margin-top:6px;flex-wrap:wrap;">
      <label style="font-size:11px;color:var(--muted);">رسم السوق ٪</label>
      <input class="tax-in" data-tax="market" type="number" min="0" max="100" step="1" value="0" style="max-width:64px;">
      <button class="small-btn" data-action="minister-tax">طبّق</button>
    </div>`;
  }
  if (pf.portfolio === 'interior') {
    return `<div class="actions" style="margin-top:6px;flex-wrap:wrap;">
      <label style="font-size:11px;color:var(--muted);">معدل المقاومة</label>
      <input id="int-rate" type="number" min="-3" max="3" step="1" value="${Number((state.ministries.policies || {}).interior_resistance_rate || 0)}" style="max-width:64px;">
      <label style="font-size:11px;color:var(--muted);">كلفة القمع ×</label>
      <input id="int-supp" type="number" min="0.5" max="1.5" step="0.1" value="${Number((state.ministries.policies || {}).interior_suppress_modifier || 1)}" style="max-width:64px;">
      <button class="small-btn" data-action="minister-interior">طبّق</button>
    </div>`;
  }
  if (pf.portfolio === 'defence') {
    return `<div class="actions" style="margin-top:6px;flex-wrap:wrap;">
      <label style="font-size:11px;color:var(--muted);">كلفة التجنيد ×</label>
      <input id="def-mod" type="number" min="0.5" max="1.2" step="0.1" value="${Number((state.ministries.policies || {}).recruit_cost_modifier || 1)}" style="max-width:64px;">
      <button class="small-btn" data-action="minister-recruit">طبّق</button>
    </div>`;
  }
  return '';
}

function pfFact(label, value) {
  return `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;line-height:1.7;border-bottom:1px solid rgba(255,255,255,.05);"><span style="color:var(--muted);">${esc(label)}</span><span style="font-variant-numeric:tabular-nums;">${esc(value)}</span></div>`;
}

function cabinetCard() {
  const m = state.ministries;
  if (!m) return '';
  const policies = m.policies || {};
  const taxes = m.taxes || {};
  const citizens = m.citizens || [];
  return `
    <div class="card">
      <h2>مجلس الوزراء</h2>
      <p class="hint">الرئيس يعيّن، والوزير يشترط أن يكون مواطنًا، والرئيس لا يوزّر نفسه. كل حقيبة تحرّك رقمًا في اللعبة، وكل تغيير يُسجّل باسم صاحبه.</p>
      ${m.portfolios.map((pf) => `
        <div class="item" style="display:flex;gap:10px;align-items:flex-start;">
          ${portfolioBadge(pf.portfolio)}
          <div style="flex:1;min-width:0;">
            <div class="label" style="font-weight:600;">${esc(pf.name_ar)}</div>
            <div class="sub">${pf.minister_name ? esc(pf.minister_name) : 'شاغرة'}</div>
            ${pf.last_change ? `<div class="sub" style="font-size:11px;color:var(--muted);">آخر تغيير: ${esc(pf.last_change.by || '')} · ${date(pf.last_change.at)}</div>` : ''}
            <div style="margin-top:6px;">
              ${pf.portfolio === 'finance' ? `
                ${pfFact('ضريبة الدخل', dec((taxes.income || 0) * 100) + '٪')}
                ${pfFact('إنتاج الشركات', dec((taxes.company_production || 0) * 100) + '٪')}
                ${pfFact('سقف الحكومة', dec(pf.tax_ceiling * 100) + '٪')}` : ''}
              ${pf.portfolio === 'trade' ? `
                ${pfFact('رسم السوق', dec((taxes.market || 0) * 100) + '٪')}
                ${pfFact('سقف الحكومة', dec(pf.tax_ceiling * 100) + '٪')}` : ''}
              ${pf.portfolio === 'interior' ? `
                ${pfFact('معدل المقاومة', Number(policies.interior_resistance_rate || 0) === 0 ? 'بلا تغيير' : num(policies.interior_resistance_rate) + ' يوميًا')}
                ${pfFact('كلفة القمع', '×' + dec(policies.interior_suppress_modifier || 1))}` : ''}
              ${pf.portfolio === 'defence' ? `
                ${pfFact('كلفة التجنيد', '×' + dec(policies.recruit_cost_modifier || 1))}` : ''}
            </div>
            ${(pf.minister_id && (state.data && state.data.me && state.data.me.id) === pf.minister_id) ? ministerControls(pf) : ''}
            ${m.is_president ? `
              <div class="actions" style="margin-top:6px;">
                <select class="minister-pick" data-pf="${pf.portfolio}">
                  ${citizens.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
                </select>
                <button class="small-btn" data-action="appoint-minister" data-id="${pf.portfolio}">عيّن</button>
              </div>` : ''}
          </div>
        </div>`).join('')}
    </div>`;
}

function viewPolitics(d) {
  const p = d.politics;
  const election = p.elections[0];
  return `
    <p class="purpose">دولة مواطنتك: من يحكمها، ومتى الانتخابات، وما تدفعه من ضرائب.</p>
    <div class="card">
      <h2>السياسة ${countryFlag(d, d.me.country_id)}</h2>
      <div class="kv-grid">
        <div class="kv"><div class="k">نظام الحكم</div><div class="v">${govType(d.me.government_type)}</div></div>
        <div class="kv"><div class="k">مقاعد حزبي</div><div class="v">${num(p.my_seats)}</div></div>
      </div>
      <h3>الرئيس والوزراء</h3>
      ${p.officials.length ? p.officials.map((o) => `<div class="row"><span class="label">${office(o.office_code)}${o.department ? ' — ' + esc(o.department) : ''}</span><span class="value">${esc(o.name)}</span></div>`).join('') : '<p class="empty">لا مناصب مشغولة بعد.</p>'}
    </div>
    ${cabinetCard()}

    <div class="card">
      <h2>خزينة الدولة</h2>
      <p class="hint">خزينة الدولة تدفع رواتب المرتزقة وتكاليف الأوامر. التمويل من مالك أنت، بمبلغ تختاره.</p>
      <div class="kv-grid">
        <div class="kv"><div class="k">الخزينة</div><div class="v">${num((state.treasury || {}).treasury)}</div></div>
        <div class="kv"><div class="k">رصيدك</div><div class="v">${num((state.treasury || {}).wallet)}</div></div>
      </div>
      ${(state.treasury || {}).can_fund ? `
      <div class="actions" style="display:flex; gap:8px; margin-top:10px;">
        <input id="treasury-amount" type="number" min="1" value="10000" style="max-width:140px;">
        <button class="small-btn" data-action="fund-treasury">موّل الخزينة</button>
      </div>` : '<p class="hint">التمويل لمن يشغل منصباً في الدولة.</p>'}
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
  const dip = state.dip || {};
  const rel = dip.relations || [];
  const incoming = dip.incoming || [];
  const outgoing = dip.outgoing || [];
  const cooldowns = (dip.cooldowns || []).filter((c) => Number(c.days_left) > 0);
  const others = ((state.world && state.world.countries) || []).filter((c) => c.id !== d.me.country_id);
  return `
    <p class="purpose">اتفاقات دولتك مع الدول الأخرى: عرض يُرسل، وقبول من الطرف الآخر، وفسخ يوقف الاتفاق ويترك فترة انتظار قبل أي اتفاق جديد معها.</p>
    <div class="card">
      <h2>الدبلوماسية</h2>
      ${dip.can_act ? '' : '<p class="hint">التحرك الدبلوماسي للرئيس أو وزير الخارجية.</p>'}
      <div class="row"><span class="label">السمعة الدبلوماسية</span><span class="value">${num(dip.reputation == null ? 0 : dip.reputation)}</span></div>
      <h3>اتفاقات قائمة</h3>
      ${rel.length ? rel.map((r) => `<div class="row"><span class="label">${relation(r.type)} — ${esc(r.other)} · بقي ${num(r.days_left)} يوم</span><span class="value">${r.ends_at ? date(r.ends_at) : '—'}</span>${dip.can_act ? `<button class="small-btn danger-btn" data-action="break-relation" data-id="${r.id}">فسخ</button>` : ''}</div>`).join('') : '<p class="empty">لا اتفاقات قائمة.</p>'}
      ${cooldowns.length ? `<h3>فترة انتظار</h3>` + cooldowns.map((c) => `<div class="row"><span class="label">${esc(c.country)} · بعد فسخ</span><span class="value">بقي ${num(c.days_left)} من ${num(dip.cooldown_days)} يوم</span></div>`).join('') : ''}
      <h3>عروض تنتظر ردّك</h3>
      ${incoming.length ? incoming.map((p) => `
        <div class="row"><span class="label">${relation(p.type)} من ${esc(p.from)} · تنتهي بعد ${num(p.days_left)} يوم</span>
          <span class="value">
            <button class="small-btn" data-action="respond-diplomacy" data-id="${p.id}" data-accept="1">قبول</button>
            <button class="small-btn danger-btn" data-action="respond-diplomacy" data-id="${p.id}" data-accept="0">رفض</button>
          </span></div>`).join('') : '<p class="empty">لا عروض واردة.</p>'}
      ${outgoing.length ? `<h3>عروض أرسلتها</h3>` + outgoing.map((p) => `<div class="row"><span class="label">${relation(p.type)} إلى ${esc(p.to)}</span><span class="value">بانتظار الرد</span></div>`).join('') : ''}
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
      ${occupationRows(d)}
    </div>`;
}

function occupationRows(d) {
  const res = state.resistance || {};
  const asOccupier = res.as_occupier || [];
  const asOwner = res.as_owner || [];
  const block = (o, mine) => `
    <div class="row"><span class="label">${esc(o.region_name)} · المقاومة ${num(o.resistance)}٪</span>
      <span class="value">${mine
        ? `<button class="small-btn" data-action="suppress-resistance" data-id="${o.occupation_id}">اقمع (${num(o.suppress_cost)})</button>`
        : `<input id="resist-amount" type="number" min="50" value="200" style="max-width:96px;">
           <button class="small-btn" data-action="support-resistance" data-id="${o.occupation_id}">ادعم</button>
           <button class="small-btn" data-action="declare-uprising" data-id="${o.occupation_id}" ${o.can_declare ? '' : 'disabled'}>انتفاضة</button>`}</span></div>`;
  return `${asOccupier.length ? `<h3>أراضٍ تحتلها دولتك</h3>` + asOccupier.map((o) => block(o, true)).join('') : ''}
    ${asOwner.length ? `<h3>أراضٍ محتلة من دولتك</h3>` + asOwner.map((o) => block(o, false)).join('') : ''}
    ${(!asOccupier.length && !asOwner.length) ? '<p class="empty">لا احتلال.</p>' : ''}`;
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
  return block(d.missions.daily, 'المهام اليومية') + block(d.missions.weekly, 'المهام الأسبوعية') + block(d.missions.monthly || [], 'المهام الشهرية');
}

/* ----------------------------------------------------------------- profile */
/* ------------------------------------------------------------ passport card
   A citizen identity card: paper on the dark interface, Arabic first, with the
   machine-readable zone printed underneath and an entry stamp over the corner. */
const AR2LAT = {ا:'A',أ:'A',إ:'A',آ:'A',ب:'B',ت:'T',ث:'TH',ج:'J',ح:'H',خ:'KH',د:'D',ذ:'DH',ر:'R',ز:'Z',
  س:'S',ش:'SH',ص:'S',ض:'D',ط:'T',ظ:'DH',ع:'A',غ:'GH',ف:'F',ق:'Q',ك:'K',ل:'L',م:'M',ن:'N',ه:'H',و:'W',
  ي:'Y',ى:'A',ة:'A',ء:"",ئ:'Y',ؤ:'W',' ':' '};
const NAME_LATIN = {
  'محمد':'MOHAMMED','حميد':'HAMID','أحمد':'AHMED','احمد':'AHMED','علي':'ALI','عمر':'OMAR','خالد':'KHALED',
  'يوسف':'YOUSIF','إبراهيم':'IBRAHIM','ابراهيم':'IBRAHIM','عبدالله':'ABDULLAH','عبد':'ABDUL','الرحمن':'RAHMAN',
  'حسن':'HASSAN','حسين':'HUSSEIN','مصطفى':'MUSTAFA','سارة':'SARA','فاطمة':'FATIMA','مريم':'MARYAM',
  'عثمان':'OTHMAN','بشير':'BASHIR','الطيب':'ELTAYEB','النيل':'ELNILE','نور':'NOUR','سلمى':'SALMA'
};
function toLatin(name) {
  const src = String(name || '').trim();
  if (!/[\u0600-\u06FF]/.test(src)) return src.toUpperCase();
  return src.split(/\s+/).filter(Boolean)
    .map((w) => NAME_LATIN[w] || w.split('').map((ch) => (AR2LAT[ch] != null ? AR2LAT[ch] : ch)).join('').toUpperCase())
    .join(' ');
}
function mrzPad(str, len) { return (String(str) + '<'.repeat(len)).slice(0, len); }
function mrzCheck(str) {
  const w = [7, 3, 1];
  let sum = 0;
  String(str).toUpperCase().split('').forEach((c, i) => {
    const v = /[0-9]/.test(c) ? Number(c) : /[A-Z]/.test(c) ? c.charCodeAt(0) - 55 : 0;
    sum += v * w[i % 3];
  });
  return String(sum % 10);
}
function portraitArt() {
  return `<svg viewBox="0 0 96 120" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="96" height="120" fill="#cfc7b3"/>
    <rect width="96" height="120" fill="url(#pgrad)"/>
    <defs><linearGradient id="pgrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ded7c4"/><stop offset="1" stop-color="#bdb4a0"/></linearGradient></defs>
    <path d="M8 120c0-20 14-30 40-30s40 10 40 30z" fill="#2f3a44"/>
    <path d="M8 120c0-20 14-30 40-30v30z" fill="#3c4954"/>
    <path d="M40 84h16v14c0 4-3 6-8 6s-8-2-8-6z" fill="#b58a5f"/>
    <ellipse cx="48" cy="62" rx="19" ry="23" fill="#c99a68"/>
    <path d="M29 62c0-14 8-24 19-24s19 10 19 24c0-8-6-12-19-12s-19 4-19 12z" fill="#3a2f26"/>
    <path d="M29 58c0-12 9-20 19-20s19 8 19 20c-4-6-10-9-19-9s-15 3-19 9z" fill="#4a3b2e"/>
    <ellipse cx="40" cy="62" rx="2.6" ry="2.2" fill="#2a2420"/>
    <ellipse cx="56" cy="62" rx="2.6" ry="2.2" fill="#2a2420"/>
    <path d="M43 74c2 2 8 2 10 0" stroke="#8d6642" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M33 56c2-2 6-3 8-2M55 54c2-1 6 0 8 2" stroke="#3a2f26" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M40 96l8 10 8-10 6 24H34z" fill="#e8e2d2"/>
    <path d="M44 99h8l-4 6z" fill="#8a6a3a"/>
  </svg>`;
}
function ppRow(label, value) {
  return `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;line-height:1.55;border-bottom:1px solid rgba(60,50,30,.12);">
    <span style="opacity:.62;font-size:8.5px;white-space:nowrap;">${esc(label)}</span>
    <span style="font-weight:600;font-size:10px;">${esc(value)}</span></div>`;
}

/* the profile picture: shrunk in the browser so the row stays small, stored by the server */
function downscaleImage(file, size) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad_image')); };
    img.src = url;
  });
}

function docDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return new Intl.DateTimeFormat('ar-EG-u-nu-arab', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
}

function passportCard(d) {
  const me = d.me || {};
  const country = me.country_name || 'السودان';
  const officeAr = { president: 'رئيس الجمهورية', vice_president: 'نائب الرئيس', minister: 'وزير',
                      congress_member: 'عضو كونغرس', military_leader: 'قائد عسكري' }[me.office] || null;
  const joined = me.joined_at ? new Date(me.joined_at) : null;
  const expires = me.expires_at ? new Date(me.expires_at) : null;
  const docNo = me.doc_no || 'SDN-00000000';
  const docDigits = docNo.replace(/[^A-Z0-9]/g, '').replace(/^SDN/, '');
  const latin = toLatin(me.username || '');
  const parts = latin.split(/\s+/).filter(Boolean);
  const surname = parts.length > 1 ? parts[parts.length - 1] : (parts[0] || '');
  const given = parts.length > 1 ? parts.slice(0, -1).join('<') : '';
  const line1 = mrzPad('IDSDN' + surname + '<<' + given, 44);
  const birth = me.birth_date ? new Date(me.birth_date) : null;
  const birthField = birth
    ? String(birth.getFullYear()).slice(2) + String(birth.getMonth() + 1).padStart(2, '0') + String(birth.getDate()).padStart(2, '0')
    : '<<<<<<';
  const expField = expires
    ? String(expires.getFullYear()).slice(2) + String(expires.getMonth() + 1).padStart(2, '0') + String(expires.getDate()).padStart(2, '0')
    : '<<<<<<';
  const line2 = mrzPad(docDigits + mrzCheck(docDigits) + 'SDN' + birthField + mrzCheck(birthField)
    + expField + mrzCheck(expField) + 'CITIZEN', 44);
  const stampDate = joined ? new Intl.DateTimeFormat('ar-EG-u-nu-arab', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(joined) : '—';
  return `
  <div style="position:relative;border-radius:14px;padding:11px 11px 9px;margin:0 0 14px;
       background:linear-gradient(150deg,#efe9da 0%,#e4dcc9 45%,#d8cfba 100%);
       box-shadow:0 8px 20px rgba(0,0,0,.45), inset 0 0 0 1px rgba(60,50,30,.25), inset 0 0 26px rgba(120,100,60,.18);
       color:#23262b;overflow:hidden;" dir="rtl">
    <div style="position:absolute;inset:0;pointer-events:none;opacity:.45;
         background:repeating-linear-gradient(115deg, rgba(255,255,255,.5) 0 1px, rgba(0,0,0,0) 1px 7px);"></div>
    <div style="position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;
         border-bottom:1px solid rgba(60,50,30,.35);padding-bottom:5px;">
      <div>
        <div style="font-size:13px;font-weight:700;letter-spacing:.3px;">${esc(country)}</div>
        <div style="font-size:8.5px;letter-spacing:1.3px;opacity:.7;">CITIZEN PASSPORT · جواز مواطن</div>
      </div>
      <div style="font-size:8.5px;letter-spacing:1px;opacity:.62;text-align:left;">${esc(docNo)}</div>
    </div>
    <div style="position:relative;display:flex;gap:11px;margin-top:9px;">
      <div style="position:relative;flex:0 0 92px;">
        <div style="position:relative;width:92px;height:114px;border:1px solid rgba(60,50,30,.55);border-radius:3px;overflow:hidden;
             background:#cfc7b3;box-shadow:inset 0 0 0 3px rgba(239,233,218,.9), 0 1px 3px rgba(0,0,0,.2);">
          ${me.avatar
            ? `<img src="${esc(me.avatar)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;">`
            : `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#6b6355;">
                 <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M4 20a8 8 0 0 1 16 0z" fill="none" stroke="#6b6355" stroke-width="1.4"/><circle cx="12" cy="8" r="3.6" fill="none" stroke="#6b6355" stroke-width="1.4"/></svg>
                 <button data-action="pick-avatar" style="border:1px solid rgba(60,50,30,.45);background:transparent;color:#4a4437;font-size:8px;border-radius:4px;padding:2px 5px;">أضف صورتك</button>
               </div>`}
        </div>
        <input id="avatar-input" type="file" accept="image/*" style="display:none;">
        <div style="position:absolute;left:-20px;bottom:-13px;transform:rotate(-9deg);pointer-events:none;
             filter:blur(.25px);mix-blend-mode:multiply;">
          <div style="border:2.5px solid #1d3f6e;border-radius:6px;padding:3px 6px;color:#1d3f6e;opacity:.86;
               font-size:8px;line-height:1.3;letter-spacing:.5px;text-align:center;
               background:radial-gradient(circle at 30% 20%, rgba(29,63,110,.16), rgba(29,63,110,0) 60%),
                          radial-gradient(circle at 70% 80%, rgba(29,63,110,.20), rgba(29,63,110,0) 55%);
               box-shadow:inset 0 0 0 1px rgba(29,63,110,.30);">
            <div style="font-weight:700;font-size:8.5px;">دخول · ENTRY</div>
            <div>${stampDate}</div>
            <div>بوابة ٧</div>
          </div>
          <div style="position:absolute;inset:0;transform:rotate(1.6deg);border:1px solid rgba(29,63,110,.35);
               border-radius:6px;opacity:.5;"></div>
        </div>
      </div>
      <div style="flex:1;min-width:0;">
        <div style="font-size:8px;letter-spacing:.9px;opacity:.6;">الاسم / NAME</div>
        <div style="font-size:22px;font-weight:700;line-height:1.2;letter-spacing:.5px;margin-bottom:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(me.username || '')}</div>
        <div style="display:grid;grid-template-columns:1fr;gap:3px;font-size:10px;">
          <div><span style="opacity:.6;font-size:8px;">الجنسية</span><br>${countryFlag(d, me.country_id)} ${esc(country)}</div>
          <div><span style="opacity:.6;font-size:8px;">اللغة</span><br>العربية</div>
        </div>
      </div>
    </div>
    <div style="position:relative;margin-top:9px;border-top:1px dashed rgba(60,50,30,.35);padding-top:5px;font-size:10px;">
      ${ppRow('رقم الوثيقة', docNo)}
      ${ppRow('تاريخ الانتهاء', docDate(expires))}
      ${ppRow('الحزب', me.party || 'بلا حزب')}
      ${ppRow('المنصب', officeAr || 'مواطن')}
      ${ppRow('المستوى', num(me.level))}
      ${ppRow('تاريخ الانضمام', docDate(joined))}
    </div>
    <div dir="ltr" style="position:relative;margin-top:8px;border-top:1px solid rgba(60,50,30,.35);padding-top:5px;
         font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:7px;line-height:1.55;letter-spacing:.35px;
         color:#23262b;opacity:.85;white-space:pre;overflow:visible;text-shadow:0 0 .3px rgba(0,0,0,.45);">
${esc(line1)}
${esc(line2)}
    </div>
  </div>`;
}

/* ------------------------------------------------------------- account state */
/* one account per person: the server records the signal, a shared signal raises a flag
   a human reviews, and the player can always see his own state and appeal it. */
let ACC_LOADING = null;
async function loadAccountFlags() {
  if (ACC_LOADING) return ACC_LOADING;
  ACC_LOADING = (async () => {
    try { state.accountFlags = await rpc('view_account_flags'); render(); }
    catch (e) { /* a missing flag row is not an error worth a toast */ }
    finally { ACC_LOADING = null; }
  })();
  return ACC_LOADING;
}

function accountCard() {
  if (state.accountFlags === undefined) { loadAccountFlags(); return ''; }
  const f = state.accountFlags || {};
  const pending = f.appeal_status === 'pending';
  return `
    <div class="card">
      <h2>حالة الحساب</h2>
      ${f.banned ? `<p class="error">الحساب محجوب${f.ban_reason ? ': ' + esc(f.ban_reason) : ''}. تستطيع الاستئناف أدناه.</p>` : '<p class="hint">الحساب سليم.</p>'}
      ${Number(f.shared_signals || 0) > 0 ? `<p class="hint">سُجّل دخول هذا الحساب من عنوان شبكة يستخدمه ${num(f.shared_signals)} حساب آخر. هذا لا يحجب شيئاً: يُسجَّل للمراجعة فقط، لأن العنوان قد يكون شبكة بيت أو عمل يشترك فيها أكثر من شخص.</p>` : '<p class="hint">لم يُسجَّل أي اشتراك في عنوان الشبكة.</p>'}
      ${pending ? `<p class="hint">استئنافك قيد المراجعة${f.appeal_at ? ' منذ ' + date(f.appeal_at) : ''}.</p>` : `
        <label for="appeal-text" style="font-size:11px;color:var(--muted);">استئناف</label>
        <textarea id="appeal-text" rows="3" maxlength="2000" placeholder="اشرح حالتك إن كان الحساب محجوباً أو رُصد اشتراك"></textarea>
        <button class="small-btn" data-action="appeal" style="margin-top:8px;">أرسل الاستئناف</button>`}
    </div>`;
}

function viewProfile(d) {
  const me = d.me;
  const xpForLevel = Number(me.xp) - Number(me.xp_this_level);
  const xpNeed = Number(me.xp_next_level);
  const pctDone = xpNeed > 0 ? Math.min(100, (xpForLevel / xpNeed) * 100) : 0;
  return `
    <p class="purpose">ملفك: مستواك وخبرتك وأموالك وما تملكه.</p>
    ${state.rank ? `<div class="card">
      <h2>الرتبة العسكرية</h2>
      <div class="kv"><div class="k">الرتبة</div><div class="v">${esc(state.rank.name_ar)}${state.rank.class_ar && state.rank.class_ar !== state.rank.name_ar ? ` <span class="sub">(${esc(state.rank.class_ar)})</span>` : ''}</div></div>
      <div class="kv"><div class="k">مكافأة الضرر</div><div class="v">+${dec(state.rank.damage_bonus)}٪</div></div>
      <div class="kv"><div class="k">إجمالي ضررك</div><div class="v">${num(Math.round(state.rank.lifetime_damage))}</div></div>
      ${state.rank.next_name_ar ? `<div class="kv"><div class="k">الرتبة التالية</div><div class="v">${esc(state.rank.next_name_ar)} عند ${num(Math.round(state.rank.next_at))}</div></div>` : '<p class="hint">أعلى رتبة.</p>'}
    </div>` : ''}
    <p class="purpose">مهام يومية وأسبوعية تمنحك خبرة ومالاً عند إتمامها.</p>
    ${passportCard(d)}
    <div class="card">
      <h2>تقدّمك</h2>
      <div class="bar"><span style="width:${pctDone}%"></span></div>
      <div class="sub">خبرتك ${num(me.xp)} · بقي ${num(Math.max(0, xpNeed - xpForLevel))} حتى المستوى ${num(Number(me.level) + 1)}</div>
      <div class="kv-grid" style="margin-top:10px;">
        <div class="kv"><div class="k">الرصيد</div><div class="v">${num(me.wallet)}</div></div>
        <div class="kv"><div class="k">الجنسية منذ</div><div class="v" style="font-size:12px;">${date(me.citizenship_since)}</div></div>
      </div>
    </div>

    <div class="card">
      <h2>الإنجازات <span class="tag good">${num((state.achievements || {}).unlocked || 0)}/${num((state.achievements || {}).total || 0)}</span></h2>
      ${((state.achievements || {}).items || []).length ? ((state.achievements || {}).items || []).map((a) => `<div class="row"><span class="label">${esc(a.name_ar)}${a.unlocked ? '' : ' · ' + num(a.progress) + '/' + num(a.threshold)}</span><span class="value">${a.unlocked ? '<span class="tag good">مُنجز</span>' : num(a.xp_reward) + ' خبرة'}</span></div>`).join('') : '<p class="empty">لا إنجازات بعد.</p>'}
    </div>

    ${viewSkills()}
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
      <h3>العضوية المميزة</h3>
      <p class="hint">ترفع الخبرة التي تكسبها. لا تعطي قوة ولا مالاً.</p>
      <div class="kv-grid">
        <div class="kv"><div class="k">الحالة</div><div class="v">${(d.cosmetics.premium || {}).active ? 'مفعّلة' : 'غير مفعّلة'}</div></div>
        <div class="kv"><div class="k">حتى</div><div class="v">${(d.cosmetics.premium || {}).until ? date(d.cosmetics.premium.until) : '—'}</div></div>
        <div class="kv"><div class="k">السعر</div><div class="v">${num((d.cosmetics.premium || {}).price)} · ${num((d.cosmetics.premium || {}).days)} يوماً</div></div>
        <div class="kv"><div class="k">الميزة</div><div class="v">+${num(10)}٪ خبرة</div></div>
      </div>
      <button class="small-btn" style="margin-top:8px;" data-action="buy-premium">${(d.cosmetics.premium || {}).active ? 'مدّد العضوية' : 'اشترِ العضوية'}</button>
    </div>

    ${accountCard()}
    <div class="card">
      <h2>الحساب</h2>
      <p class="hint">الخروج يمسح جلستك من هذا الجهاز فقط. لا يحذف حسابك ولا ما تملكه في اللعبة.</p>
      <button class="small-btn" data-action="logout">خروج من الحساب</button>
    </div>
    <p class="disclaimer">الحدود والمساحات في هذه الخريطة مبسطة لأغراض اللعب، ولا تمثل موقفاً سياسياً.</p>`;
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



/* --------------------------------------------------------------- mercenaries */
function mercenaryCard() {
  const m = (state.joinable && state.joinable.mercenary) || {};
  const contracts = m.contracts || [];
  const mine = m.my_enlistments || [];
  return `<div class="card">
    <h2>المرتزقة</h2>
    <p class="hint">عقد من دولة تحارب، وأجره يدفعه خزانة تلك الدولة عند انضمامك إلى معركة لها. لا يُعرض عقد دولتك عليك.</p>
    ${mine.length ? `<h3>عقودك الجارية</h3>${mine.map((e) => `
      <div class="row"><span class="label">${esc(e.country_name)} · أجر ${num(e.wage)}</span>
        <span class="value">متبقٍ ${num(e.battles_left)} معركة</span></div>`).join('')}` : ''}
    <h3>عقود معروضة</h3>
    ${contracts.length ? contracts.map((c) => `
      <div class="item">
        <div class="title">${esc(c.country_name)}</div>
        <div class="sub">أجر ${num(c.wage)} عن المعركة · ${num(c.battles)} معركة</div>
        <div class="actions">
          ${c.own_country ? '<span class="tag">دولتك</span>'
            : (c.enlisted ? '<span class="tag good">متعاقد</span>'
              : `<button class="small-btn" data-action="enlist-mercenary" data-id="${c.id}">تعاقد</button>`)}
        </div>
      </div>`).join('') : '<p class="empty">لا عقود معروضة الآن.</p>'}
    <h3>اعرض عقداً لدولتك</h3>
    <p class="hint">لصاحب صلاحية الأوامر العسكرية: أنت تدفع الأجر من خزينة الدولة عند انضمام المرتزق إلى معركة.</p>
    <div class="form-grid">
      <div><label for="merc-wage">الأجر عن المعركة</label><input id="merc-wage" type="number" min="100" value="1000"></div>
      <div><label for="merc-battles">عدد المعارك</label><input id="merc-battles" type="number" min="1" max="10" value="3"></div>
    </div>
    <div class="actions" style="margin-top:8px;"><button class="small-btn" data-action="post-mercenary">انشر العقد</button></div>
  </div>`;
}

/* ------------------------------------------------------- military unit group */
function priorityLabel(x) {
  return ({ low: 'منخفضة', medium: 'متوسطة', high: 'عالية' })[x] || (x || '');
}

/* ============================================================
   UNIT SCREEN ICONS
   ============================================================ */

function muIcon(name) {
  const icons = {
    shield: '<path d="M12 2 20 5v6c0 5-3.5 8-8 11-4.5-3-8-6-8-11V5z"/><path d="m8 12 2.5 2.5L16 9"/>',

    stats: '<path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 6-7"/>',

    fighters: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2z"/><path d="M16 5a3 3 0 0 1 0 6"/><path d="M18 14a5 5 0 0 1 3 5v1"/>',

    treasury: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M3 9h2M19 9h2M3 15h2M19 15h2"/>',

    papers: '<path d="M7 3h10l4 4v14H7z"/><path d="M17 3v5h4M10 12h8M10 16h8"/>',

    recruit: '<circle cx="12" cy="8" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/><path d="M19 8h4M21 6v4"/>',

    crown: '<path d="m2 8 5 4 5-8 5 8 5-4-2 11H4z"/><path d="M5 22h14"/>',

    coin: '<circle cx="12" cy="12" r="9"/><path d="M16 9c-1-1-2-1-4-1-2 0-3 1-3 2s1 2 3 2 3 1 3 2-1 2-3 2-3 0-4-1M12 6v12"/>',

    heart: '<path d="M20.8 8.8c0 5.5-8.8 10.2-8.8 10.2S3.2 14.3 3.2 8.8A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6z"/>',

    army: '<path d="M3 21h18M6 21V10l6-5 6 5v11"/><path d="M10 21v-6h4v6M12 5V2M9 3h6"/>',

    attack: '<path d="M14 3 5 14h7l-1 7 9-11h-7z"/>',

    paper: '<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h4"/>',

    invite: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M19 8v6M16 11h6"/>',

    leave: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',

    location: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>'
  };

  return `<svg viewBox="0 0 24 24" aria-hidden="true">
    ${icons[name] || icons.shield}
  </svg>`;
}

/* ============================================================
   UNIT GROUP SCREEN
   ============================================================ */

function unitGroupCard(d) {
  const g = state.myUnit || {};
  const unit = g.unit;

  /* No existing unit */
  if (!unit) {
    const list = g.units || [];

    return `
      <div class="mu-screen">
        <section class="mu-panel">

          <header class="mu-identity">

            <div class="mu-identity-top">
              <div class="mu-crest-wrap">

                <div class="mu-crest">
                  ${muIcon('shield')}
                </div>

                <div class="mu-identity-text">
                  <div class="mu-kicker">
                    القيادة العسكرية
                  </div>

                  <div class="mu-title">
                    لا وحدة لك بعد
                  </div>

                  <div class="mu-identity-subtitle">
                    تأسيس والانضمام إلى الوحدات
                  </div>
                </div>

              </div>
            </div>

            <div class="mu-banner"></div>

            <div class="mu-meta">
              <div class="mu-meta-item">
                <div class="mu-meta-label">الوحدات القائمة</div>
                <div class="mu-meta-value">${num(list.length)}</div>
              </div>
            </div>

            <nav class="mu-shortcuts">
              <a class="mu-shortcut" href="#mu-units">
                ${muIcon('army')}
                <span>الوحدات</span>
              </a>
              <a class="mu-shortcut" href="#mu-create">
                ${muIcon('shield')}
                <span>التأسيس</span>
              </a>
            </nav>

          </header>

          <div id="mu-units" class="mu-section">
            <span class="mu-section-title">
              <span class="mu-section-icon">${muIcon('army')}</span>
              الوحدات القائمة
            </span>
            <span class="mu-section-count">${num(list.length)}</span>
          </div>

          ${list.length ? `
            <div class="mu-unit-list">
              ${list.map((x) => `
                <div class="mu-unit-option">

                  <div class="mu-member-mark">
                    ${muIcon('shield')}
                  </div>

                  <div class="mu-unit-option-info">
                    <div class="mu-unit-option-name">
                      ${esc(x.name)}
                    </div>

                    <div class="mu-unit-option-country">
                      ${esc(x.country_name || '')}
                      · ${num(x.members)} عضو
                    </div>
                  </div>

                  <button
                    class="small-btn"
                    data-action="join-unit"
                    data-id="${x.id}">
                    انضم
                  </button>

                </div>
              `).join('')}
            </div>
          ` : `
            <div class="mu-unit-empty">
              لا توجد وحدات عسكرية قائمة حالياً.
            </div>
          `}

          <div id="mu-create" class="mu-section">
            <span class="mu-section-title">
              <span class="mu-section-icon">${muIcon('shield')}</span>
              تأسيس وحدة عسكرية
            </span>
          </div>

          <div class="mu-resource">
            <div class="mu-field">
              <label for="unit-name">اسم الوحدة</label>
              <input
                id="unit-name"
                type="text"
                maxlength="40"
                placeholder="مثال: كتيبة النيل">
            </div>

            <div class="mu-actions">
              <button
                class="mu-action primary wide"
                data-action="create-unit">
                ${muIcon('shield')}
                أنشئ وحدة
              </button>
            </div>
          </div>

        </section>
      </div>
    `;
  }

  /* Unit information */
  const paper = (g.inventory || [])
    .filter((i) => i.code === 'paper')
    .reduce((a, i) => a + Number(i.quantity || 0), 0);

  const members = g.members || [];

  const officers = members.filter(
    (m) => m.rank_code && m.rank_code !== 'member'
  ).length;

  return `
    <div class="mu-screen">

      <section class="mu-panel">

        <!-- IDENTITY AND CREST -->

        <header class="mu-identity">

          <div class="mu-identity-top">

            <div class="mu-crest-wrap">

              <div class="mu-crest">
                ${muIcon('shield')}
              </div>

              <div class="mu-identity-text">

                <div class="mu-kicker">
                  الوحدة العسكرية
                </div>

                <div class="mu-title-line">

                  <h2 class="mu-title">
                    ${esc(unit.name)}
                  </h2>

                  ${unit.is_commander ? `
                    <span class="mu-commander-badge">
                      ${muIcon('crown')}
                      أنت القائد
                    </span>
                  ` : ''}

                </div>

                <div class="mu-identity-subtitle">
                  القيادة والتنظيم العسكري
                </div>

              </div>

            </div>

          </div>

          <div class="mu-banner"></div>

          <!-- FOUR METADATA FIELDS -->

          <div class="mu-meta">

            <div class="mu-meta-item">
              <div class="mu-meta-label">الأعضاء</div>
              <div class="mu-meta-value">
                ${num(members.length)}
              </div>
            </div>

            <div class="mu-meta-item">
              <div class="mu-meta-label">القادة</div>
              <div class="mu-meta-value">
                ${num(officers)}
              </div>
            </div>

            <div class="mu-meta-item">
              <div class="mu-meta-label">الدولة</div>
              <div class="mu-meta-value">
                ${esc(unit.country_name || '-')}
              </div>
            </div>

            <div class="mu-meta-item">
              <div class="mu-meta-label">القائد</div>
              <div class="mu-meta-value">
                ${esc(unit.commander || '-')}
              </div>
            </div>

          </div>

          <!-- ICON NAVIGATION -->

          <nav class="mu-shortcuts" aria-label="أقسام الوحدة">

            <a class="mu-shortcut" href="#mu-statistics">
              ${muIcon('stats')}
              <span>الإحصاءات</span>
            </a>

            <a class="mu-shortcut" href="#mu-members">
              ${muIcon('fighters')}
              <span>المقاتلون</span>
            </a>

            <a class="mu-shortcut" href="#mu-treasury">
              ${muIcon('treasury')}
              <span>الخزينة</span>
            </a>

            <a class="mu-shortcut" href="#mu-papers">
              ${muIcon('papers')}
              <span>الأوراق</span>
            </a>

          </nav>

        </header>

        <!-- STATISTICS -->

        <div id="mu-statistics" class="mu-section">

          <span class="mu-section-title">
            <span class="mu-section-icon">
              ${muIcon('stats')}
            </span>
            الإحصاءات
          </span>

          <span class="mu-section-count">
            ${num(7)} مؤشرات
          </span>

        </div>

        <div class="mu-stats">

          <div class="mu-stat">
            <div class="mu-stat-top">
              <span class="mu-stat-label">خزينة الوحدة</span>
              <span class="mu-stat-icon">
                ${muIcon('coin')}
              </span>
            </div>

            <div class="mu-stat-value accent">
              ${num(unit.treasury || 0)}
              <span class="mu-stat-unit">NHR</span>
            </div>
          </div>

          <div class="mu-stat">
            <div class="mu-stat-top">
              <span class="mu-stat-label">المقاتلون</span>
              <span class="mu-stat-icon">
                ${muIcon('fighters')}
              </span>
            </div>

            <div class="mu-stat-value">
              ${num(members.length)}
            </div>
          </div>

          <div class="mu-stat">
            <div class="mu-stat-top">
              <span class="mu-stat-label">الوحدات</span>
              <span class="mu-stat-icon">
                ${muIcon('army')}
              </span>
            </div>

            <div class="mu-stat-value">
              ${num(unit.unit_count || 0)}
            </div>
          </div>

          <div class="mu-stat">
            <div class="mu-stat-top">
              <span class="mu-stat-label">الصحة</span>
              <span class="mu-stat-icon">
                ${muIcon('heart')}
              </span>
            </div>

            <div class="mu-stat-value">
              ${num(unit.health || 0)}
            </div>
          </div>

          <div class="mu-stat">
            <div class="mu-stat-top">
              <span class="mu-stat-label">الهجوم</span>
              <span class="mu-stat-icon">
                ${muIcon('attack')}
              </span>
            </div>

            <div class="mu-stat-value">
              ${num(unit.attack || 0)}
            </div>
          </div>

          <div class="mu-stat">
            <div class="mu-stat-top">
              <span class="mu-stat-label">تكلفة الإعادة</span>
              <span class="mu-stat-icon">
                ${muIcon('coin')}
              </span>
            </div>

            <div class="mu-stat-value">
              ${num(unit.field_cost || 0)}
            </div>
          </div>

          <div class="mu-stat">
            <div class="mu-stat-top">
              <span class="mu-stat-label">أوراق الوحدة</span>
              <span class="mu-stat-icon">
                ${muIcon('paper')}
              </span>
            </div>

            <div class="mu-stat-value">
              ${num(paper)}
            </div>
          </div>

        </div>

        <!-- MEMBER ROSTER -->

        <div id="mu-members" class="mu-section">

          <span class="mu-section-title">
            <span class="mu-section-icon">
              ${muIcon('fighters')}
            </span>
            المقاتلون
          </span>

          <span class="mu-section-count">
            ${num(members.length)} عضو
          </span>

        </div>

        <div class="mu-roster">

          <div class="mu-roster-head">
            <span>أعضاء الوحدة</span>
            <span>${num(members.length)} مقاتل</span>
          </div>

          ${members.length ? members.map((m) => `
            <div class="mu-member">

              <div class="mu-member-mark">
                ${muIcon('shield')}
              </div>

              <div class="mu-member-info">

                <div class="mu-member-name">
                  ${esc(m.name || '')}
                </div>

                <div class="mu-member-rank">
                  ${esc(
                    m.rank ||
                    (m.role === 'commander' ? 'القائد' : 'عضو')
                  )}
                </div>

              </div>

              ${unit.is_commander &&
                m.player_id !== unit.commander_id ? `

                <div class="mu-member-actions">

                  <button
                    class="small-btn"
                    data-action="unit-promote"
                    data-id="${m.player_id}"
                    data-rank="officer">
                    ضابط
                  </button>

                  <button
                    class="small-btn"
                    data-action="unit-promote"
                    data-id="${m.player_id}"
                    data-rank="deputy">
                    نائب
                  </button>

                  <button
                    class="small-btn mu-remove"
                    data-action="unit-remove"
                    data-id="${m.player_id}">
                    إزالة
                  </button>

                </div>

              ` : ''}

            </div>
          `).join('') : `
            <div class="mu-empty">
              لا يوجد مقاتلون في الوحدة.
            </div>
          `}

        </div>

        <!-- TREASURY -->

        <div id="mu-treasury" class="mu-section">

          <span class="mu-section-title">
            <span class="mu-section-icon">
              ${muIcon('treasury')}
            </span>
            الخزينة
          </span>

          <span class="mu-section-count">
            ${num(unit.treasury || 0)} NHR
          </span>

        </div>

        <div class="mu-resource">

          <div class="mu-field">

            <label for="unit-money">
              مبلغ الإيداع
            </label>

            <input
              id="unit-money"
              type="number"
              min="1"
              value="100">

          </div>

          <div class="mu-actions">

            <button
              class="mu-action primary"
              data-action="unit-donate">
              ${muIcon('coin')}
              أودع في الخزينة
            </button>

            ${unit.is_commander ? `
              <button
                class="mu-action"
                data-action="unit-fund-order">
                ${muIcon('attack')}
                حوّل إلى أمر قتال
              </button>
            ` : ''}

          </div>

        </div>

        <!-- UNIT PAPERS -->

        <div id="mu-papers" class="mu-section">

          <span class="mu-section-title">
            <span class="mu-section-icon">
              ${muIcon('papers')}
            </span>
            أوراق الوحدة
          </span>

          <span class="mu-section-count">
            ${num(paper)} ورقة
          </span>

        </div>

        <div class="mu-resource">

          <div class="mu-field">

            <label for="unit-paper">
              عدد الأوراق
            </label>

            <input
              id="unit-paper"
              type="number"
              min="1"
              value="10">

          </div>

          <div class="mu-actions">

            <button
              class="mu-action primary"
              data-action="fund-unit">
              ${muIcon('papers')}
              موّل الوحدة بأوراق
            </button>

            <button
              class="mu-action danger"
              data-action="leave-unit">
              ${muIcon('leave')}
              اترك الوحدة
            </button>

          </div>

        </div>

        <!-- COMMANDER ONLY -->

        ${unit.is_commander ? `

          <!-- INVITATION -->

          <div class="mu-section">

            <span class="mu-section-title">
              <span class="mu-section-icon">
                ${muIcon('invite')}
              </span>
              ادعُ عضواً
            </span>

          </div>

          <div class="mu-resource">

            <div class="mu-field">

              <label for="unit-invite-name">
                اسم اللاعب
              </label>

              <input
                id="unit-invite-name"
                type="text"
                placeholder="اسم اللاعب">

            </div>

            <div class="mu-actions">

              <button
                class="mu-action primary wide"
                data-action="unit-invite">
                ${muIcon('invite')}
                ادعُ عضواً
              </button>

            </div>

          </div>

          <!-- RECRUITMENT -->

          <div class="mu-section">

            <span class="mu-section-title">
              <span class="mu-section-icon">
                ${muIcon('recruit')}
              </span>
              جند لوحدتك
            </span>

          </div>

          <div class="mu-resource">

            <div class="mu-field">

              <label>نوع الوحدة</label>

              <select class="recruit-type">

                ${((d && d.army && d.army.types) || [])
                  .map((t) => `
                    <option value="${t.code}">
                      ${esc(t.name_ar)} - ${num(t.cost)}
                    </option>
                  `).join('')}

              </select>

            </div>

            <div class="mu-field">

              <label for="recruit-count">
                عدد الوحدات
              </label>

              <input
                id="recruit-count"
                type="number"
                min="1"
                max="20"
                value="5">

            </div>

            <div class="mu-field">

              <label>منطقة التجنيد</label>

              <select class="recruit-region">

                ${((g.regions) || []).map((r) => `
                  <option value="${r.id}">
                    ${esc(r.name_ar)}
                  </option>
                `).join('')}

              </select>

            </div>

            <div class="mu-actions">

              <button
                class="mu-action primary wide"
                data-action="recruit-unit">
                ${muIcon('recruit')}
                جند
              </button>

            </div>

          </div>

        ` : ''}

      </section>

    </div>
  `;
}

function ordersCard() {
  const o = state.battleOrders || {};
  const cfg = o.config || {};
  const bs = o.battles || [];
  if (!bs.length) return '';
  return `<div class="card">
    <h2>أوامر المعركة</h2>
    <p class="hint">الأمر يرفع ضرر طرفك مدة ${num(cfg.window_minutes || 30)} دقيقة، ويكلّف أوراقاً من خزينة الدولة أو من أوراق وحدتك. يراه قادة الطرف الآخر.</p>
    ${bs.map((b) => `
      <div class="item">
        <div class="title">${esc(b.region_name)} — ${b.my_side === 'attacker' ? 'مهاجم' : 'مدافع'}</div>
        ${(b.orders || []).length
          ? (b.orders || []).map((x) => `<div class="sub">${x.side === 'attacker' ? 'المهاجم' : 'المدافع'} · ${x.scope === 'country' ? 'أمر الدولة' : 'أمر وحدة' + (x.unit_name ? ' ' + esc(x.unit_name) : '')} · ${priorityLabel(x.priority)} · +${num(Math.round(Number(x.bonus) * 100))}٪ · ${esc(x.issuer || '')} · حتى ${date(x.expires_at)}${Number(x.damage_extra || 0) > 0 ? ` · أضاف ${num(x.damage_extra)} ضرراً` : ''}</div>`).join('')
          : '<div class="sub">لا أوامر بعد.</div>'}
        ${b.can_issue ? `<div class="actions" style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
          <select class="order-priority" data-battle="${b.battle_id}">
            <option value="low">منخفضة (+${num(5)}٪ · ${num(5)} أوراق)</option>
            <option value="medium" selected>متوسطة (+${num(10)}٪ · ${num(10)} أوراق)</option>
            <option value="high">عالية (+${num(15)}٪ · ${num(20)} ورقة)</option>
          </select>
          <select class="order-scope" data-battle="${b.battle_id}">
            <option value="country">أمر الدولة (خزينة ${num(b.country_paper)})</option>
            ${b.my_unit ? `<option value="unit">أمر وحدتي (${num(b.unit_paper)} ورقة)</option>` : ''}
          </select>
          <button class="small-btn" data-action="issue-order" data-id="${b.battle_id}">أصدر الأمر</button>
        </div>` : '<p class="hint">إصدار الأوامر للقائد أو الرئيس أو وزير الدفاع.</p>'}
      </div>`).join('')}
  </div>`;
}

/* --------------------------------------------------------------- inventory */
function viewInventory(d) {
  const items = d.inventory || [];
  const cards = items.map((i) => `
    <div class="item-card">
      <div class="item-qty">${num(i.quantity)}</div>
      <div class="item-name">${esc(i.name_ar || i.code)}</div>
      ${Number(i.locked) > 0 ? `<div class="item-locked">محتجز ${num(i.locked)}</div>` : ''}
    </div>`).join('');
  return `
    <h2>المخزون</h2>
    <p class="hint">ما تملكه من مواد. كل مادة هنا يعرضها الخادم من مخزونك الحقيقي.</p>
    ${items.length ? `<div class="item-grid">${cards}</div>` : '<p class="empty">لا شيء في المخزون.</p>'}
    <div class="card muted">
      <div class="kv"><div class="k">المواد المختلفة</div><div class="v">${num(items.length)}</div></div>
      <div class="kv"><div class="k">إجمالي الوحدات</div><div class="v">${num(items.reduce((a, i) => a + Number(i.quantity || 0), 0))}</div></div>
    </div>`;
}

/* ----------------------------------------------------------------- battles */
function viewBattles(d) {
  const bs = d.battles || [];
  const rows = bs.map((b) => `
    <div class="card">
      <div class="row"><span class="label">${esc(b.region_name || '')}</span><span class="value">${esc(statusLabel(b.status))}</span></div>
      <div class="sub">${esc(b.attacker_name || '')} ضد ${esc(b.defender_name || '')}</div>
      <div class="row"><span class="label">قوة المهاجم</span><span class="value">${num(Math.round(b.attacker_strength || 0))}</span></div>
      <div class="row"><span class="label">قوة المدافع</span><span class="value">${num(Math.round(b.defender_strength || 0))}</span></div>
      <div class="sub">${b.starts_at ? 'تبدأ ' + date(b.starts_at) : ''} ${b.ends_at ? '· تنتهي ' + date(b.ends_at) : ''}</div>
    </div>`).join('');
  const mine = ((state.myBattles && state.myBattles.battles) || []);
  const myCard = mine.length ? `<div class="card">
    <h2>معركتي</h2>
    <p class="hint">حالك في المعركة: صحتك، وضرباتك، وما أصبته وتلقّيته. يبقى ظاهراً بعد نهاية المعركة. كل رقم من الخادم.</p>
    ${mine.map((b) => `
      <div class="item">
        <div class="title">${esc(b.region_name)} — ${b.side === 'attacker' ? 'مهاجم' : 'مدافع'} ${b.status === 'active' ? '<span class="tag good">جارية</span>' : '<span class="tag">منتهية</span>'}</div>
        <div class="sub">صحتك ${num(b.health)} من ${num(b.max_health)}</div>
        <div class="row"><span class="label">الجولة</span><span class="value">${num(b.current_round)} من ${num(b.max_rounds)}</span></div>
        <div class="row"><span class="label">نقاط الجولة (مهاجم : مدافع)</span><span class="value">${num(b.points_attacker)} : ${num(b.points_defender)}</span></div>
        <div class="bar"><span style="width:${Math.max(0, Math.min(100, Math.round((Math.max(Number(b.points_attacker)||0, Number(b.points_defender)||0) / Math.max(1, Number(b.points_to_win_round)||300)) * 100)))}%"></span></div>
        <div class="row"><span class="label">جولات محسومة</span><span class="value">${num(b.rounds_won_attacker)} : ${num(b.rounds_won_defender)} · الفوز بـ${num(b.rounds_to_win)}</span></div>
        <div class="bar"><span style="width:${Math.max(0, Math.min(100, Math.round((Number(b.health) / Math.max(1, Number(b.max_health))) * 100)))}%"></span></div>
        <div class="kv-grid" style="margin-top:8px;">
          <div class="kv"><div class="k">أصبته</div><div class="v">${num(b.damage_dealt)}</div></div>
          <div class="kv"><div class="k">تلقّيته</div><div class="v">${num(b.damage_taken)}</div></div>
          <div class="kv"><div class="k">ضربات</div><div class="v">${num(b.hits)}</div></div>
          <div class="kv"><div class="k">حرجة</div><div class="v">${num(b.crits)}</div></div>
          <div class="kv"><div class="k">ذخيرة صُرفت</div><div class="v">${num(b.ammo_used)}</div></div>
          <div class="kv"><div class="k">صناديق</div><div class="v">${num(b.crates)}</div></div>
        </div>
        <div class="sub">قوة المهاجم ${num(b.attacker_strength)} · قوة المدافع ${num(b.defender_strength)} · ${b.status === 'active' ? 'تنتهي ' + date(b.ends_at) : 'انتهت ' + date(b.ends_at)}</div>
      </div>`).join('')}
  </div>` : '';
  const orderUnits = (d.army && d.army.units) || [];
  const orderRegions = (state.world && state.world.my_regions) || [];
  const pendingOrders = (state.unitOrders && state.unitOrders.orders) || [];
  const unitOrdersCard = `<div class="card">
    <h2>أوامر الوحدات</h2>
    <p class="hint">أمر مؤجل لوحدة: تُنقل إلى منطقة تملكها دولتك في الوقت الذي تحدده، حتى لو كنت خارج اللعبة.</p>
    ${pendingOrders.length ? pendingOrders.map((o) => `<div class="row"><span class="label">${esc(o.region_name || '')} · ${date(o.execute_at)}</span><span class="value"><button class="small-btn danger-btn" data-action="cancel-unit-order" data-id="${o.id}">ألغِ</button></span></div>`).join('') : '<p class="empty">لا أوامر مؤجلة.</p>'}
    ${orderUnits.length && orderRegions.length ? `<div class="form-grid" style="margin-top:10px;">
      <div><label for="order-unit">الوحدة</label><select id="order-unit">${orderUnits.map((u) => `<option value="${u.id}">${esc(u.name_ar || u.unit_type || '')}</option>`).join('')}</select></div>
      <div><label for="order-region">المنطقة</label><select id="order-region">${orderRegions.map((r) => `<option value="${r.id}">${esc(r.name_ar)}</option>`).join('')}</select></div>
      <div><label for="order-minutes">بعد كم دقيقة</label><input id="order-minutes" type="number" min="1" max="1440" value="60"></div>
    </div>
    <button class="small-btn" style="margin-top:8px;" data-action="schedule-unit-order">جدول الأمر</button>` : ''}
  </div>`;
  const jn = (state.joinable && state.joinable.battles) || [];
  const joinCard = jn.length ? `<div class="card">
    <h2>معارك تستطيع الانضمام إليها</h2>
    <p class="hint">تقف مع دولتك في أي معركة تخوضها، بوحداتك وسلاحك وذخيرتك. الدولة تأخذ المنطقة إذا انتصر طرفها.</p>
    ${jn.map((b) => `
      <div class="item">
        <div class="title">${esc(b.region_name)}</div>
        <div class="sub">${esc(b.attacker_name)} ضد ${esc(b.defender_name)} · تنتهي ${date(b.ends_at)}</div>
        <div class="sub">تقف ${b.side === 'attacker' ? 'مع المهاجم' : 'مع المدافع'}</div>
        <div class="actions">
          ${b.already_in ? '<span class="tag good">أنت فيها</span>'
            : `<button class="small-btn" data-action="join-battle" data-id="${b.id}">انضم للمعركة</button>`}
        </div>
      </div>`).join('')}
  </div>` : '';
  return `
    ${joinCard}
    ${unitOrdersCard}
    ${ordersCard()}
    ${myCard}
    <p class="purpose">المعارك الجارية والمنتهية على المناطق، وقوة كل طرف.</p>
    <h2>المعارك</h2>
    <div class="chip-row">
      <span class="chip">الجارية <b>${num(bs.filter((b) => b.status === 'active').length)}</b></span>
      <span class="chip">المنتهية <b>${num(bs.filter((b) => b.status !== 'active').length)}</b></span>
    </div>
    ${bs.length ? rows : '<p class="empty">لا معارك بعد.</p>'}
    <div class="card muted">
      <p class="hint">تبويبات اللعبة الأصلية: النشطة · السجل · المزادات · العقود. المزادات والعقود غير مبنية بعد.</p>
    </div>`;
}

function statusLabel(s) {
  return ({ active: 'جارية', resolved: 'منتهية', pending: 'بالانتظار', cancelled: 'ملغاة' })[s] || (s || '');
}

/* --------------------------------------------------------------- placeholders */
function notBuilt(title, tabs) {
  return `
    <h2>${esc(title)}</h2>
    <div class="card muted">
      <p class="hint">هذه الشاشة غير مبنية بعد. تبويباتها في اللعبة الأصلية: ${tabs.map((t) => `<b>${esc(t)}</b>`).join(' · ')}.</p>
    </div>`;
}
const PARTY_ROLE = { leader: 'زعيم الحزب', officer: 'ضابط الحزب', member: 'عضو' };

function viewParty(d) {
  const pt = state.party || {};
  const party = pt.party;
  const role = pt.role || 'none';
  if (!party) {
    return `
      <p class="purpose">الحزب يجمع مواطني دولتك تحت راية واحدة، ويقاسم مقاعد الكونغرس بحسب أصوات الناخبين.</p>
      <div class="card">
        <h2>الحزب</h2>
        <p class="empty">لست في حزب.</p>
        <h3>أحزاب دولتك</h3>
        ${(pt.parties || []).length ? (pt.parties || []).map((x) => `<div class="row"><span class="label">${esc(x.name)} — ${esc(x.leader || '')} · ${num(x.members)} عضو</span><span class="value">${num(x.seats)} مقعد</span>${x.applied ? '<span class="tag">طلبك معلّق</span>' : `<button class="small-btn" data-action="party-apply" data-id="${x.id}">اطلب الانضمام</button>`}</div>`).join('') : '<p class="empty">لا أحزاب بعد.</p>'}
      </div>
      <div class="card">
        <h2>أسّس حزباً</h2>
        <div class="form-grid"><div class="full"><label for="party-name">اسم الحزب</label><input id="party-name" type="text" maxlength="40" placeholder="مثال: حزب النهضة"></div></div>
        <button class="small-btn" style="margin-top:8px;" data-action="register-party">أسّس</button>
      </div>`;
  }
  const members = pt.members || [];
  const apps = pt.applications || [];
  return `
    <p class="purpose">حزبك: الأعضاء ورتبهم، وخزينة الحزب، والطلبات التي تنتظر قرارك.</p>
    <div class="card">
      <h2>${esc(party.name)} <span class="tag good">${PARTY_ROLE[role] || ''}</span></h2>
      <div class="row"><span class="label">زعيم الحزب</span><span class="value">${esc(party.leader || '')}</span></div>
      <div class="row"><span class="label">المقاعد في الكونغرس</span><span class="value">${num(party.seats)}</span></div>
      <div class="row"><span class="label">الأعضاء</span><span class="value">${num(party.members)}</span></div>
      <div class="row"><span class="label">خزينة الحزب</span><span class="value">${num(party.treasury)}</span></div>
    </div>
    <div class="card">
      <h2>الأعضاء</h2>
      ${members.length ? members.map((m) => `<div class="row"><span class="label">${esc(m.name || '')} — ${PARTY_ROLE[m.role] || ''}</span><span class="value">${role === 'leader' && m.role !== 'leader' ? `<button class="small-btn" data-action="party-promote" data-id="${m.player_id}" data-role="officer">ضابط</button><button class="small-btn danger-btn" data-action="party-kick" data-id="${m.player_id}">إزالة</button>` : ''}</span></div>`).join('') : '<p class="empty">لا أعضاء.</p>'}
      <button class="small-btn danger-btn" style="margin-top:8px;" data-action="leave-party">اترك الحزب</button>
    </div>
    ${pt.can_manage ? `<div class="card">
      <h2>طلبات الانضمام</h2>
      ${apps.length ? apps.map((a) => `<div class="row"><span class="label">${esc(a.name || '')}</span><span class="value"><button class="small-btn" data-action="party-approve" data-id="${a.id}">اقبل</button><button class="small-btn danger-btn" data-action="party-reject" data-id="${a.id}">ارفض</button></span></div>`).join('') : '<p class="empty">لا طلبات.</p>'}
    </div>` : ''}
    <div class="card">
      <h2>خزينة الحزب</h2>
      <div class="row"><span class="label">الرصيد</span><span class="value">${num(party.treasury)}</span></div>
      <div class="actions" style="display:flex; gap:8px; margin-top:8px;">
        <input id="party-amount" type="number" min="1" value="100" style="max-width:120px;">
        <button class="small-btn" data-action="party-deposit">أودع</button>
        ${pt.can_manage ? '<button class="small-btn" data-action="party-withdraw">اسحب</button>' : ''}
      </div>
    </div>`;
}

function viewShop() {
  const s = state.shop || {};
  const prem = s.premium || {};
  const CAT = { badge: 'شارة', company_skin: 'طلاء شركة', frame: 'إطار', map_theme: 'خريطة', nameplate: 'لوحة اسم' };
  return `
    <p class="purpose">المتجر مظهري فقط: لا يبيع سلاحاً ولا قوة، بل شارات وإطارات وطلاءات ووقت عضوية.</p>
    <div class="card">
      <h2>العضوية</h2>
      <div class="row"><span class="label">الحالة</span><span class="value">${prem.active ? 'مفعّلة حتى ' + date(prem.until) : 'غير مفعّلة'}</span></div>
      <div class="row"><span class="label">السعر</span><span class="value">${num(prem.price)} · ${num(prem.days)} يوم</span></div>
      <div class="row"><span class="label">ميزة الخبرة</span><span class="value">+${pct(prem.xp_bonus || 0)}</span></div>
      <button class="small-btn" style="margin-top:8px;" data-action="buy-premium">اشترِ العضوية</button>
    </div>
    <div class="card">
      <h2>المظاهر</h2>
      ${(s.cosmetics || []).length ? (s.cosmetics || []).map((c) => `<div class="row"><span class="label">${esc(c.name_ar)} · ${CAT[c.category] || esc(c.category)}</span><span class="value">${num(c.price)}${c.owned ? (c.equipped ? ' · <span class="tag good">مفعّل</span>' : ' · <button class="small-btn" data-action="equip-cosmetic" data-id="' + c.code + '">فعّل</button>') : ` · <button class="small-btn" data-action="buy-cosmetic" data-id="${c.code}">اشترِ</button>`}</span></div>`).join('') : '<p class="empty">لا مظاهر.</p>'}
    </div>
    <div class="card">
      <h2>الصناديق</h2>
      ${(s.crates || []).length ? (s.crates || []).map((c) => `<div class="row"><span class="label">${c.kind === 'elite_crate' ? 'صندوق نخبة' : 'صندوق'} · ${num(c.quantity)}</span><span class="value"><button class="small-btn" data-action="open-crate" data-id="${c.kind}">افتح</button></span></div>`).join('') : '<p class="empty">لا صناديق.</p>'}
    </div>`;
}
/* ------------------------------------------------------------ announcements */
/* four scopes, each with its own audience. The list here is whatever the server says this
   player may read; the publish form offers only the scopes the server says he may use. */
let ANN_LOADING = null;
async function loadAnnouncements() {
  if (ANN_LOADING) return ANN_LOADING;
  ANN_LOADING = (async () => {
    try {
      state.announcements = await rpc('view_announcements');
      render();
    } catch (e) { fail(e); } finally { ANN_LOADING = null; }
  })();
  return ANN_LOADING;
}

const ANN_SCOPE = { government: 'حكومي', ministry: 'وزاري', party: 'حزبي', unit: 'عسكري' };
const ANN_OFFICE = {
  president: 'الرئيس', vice_president: 'نائب الرئيس',
  party_leader: 'زعيم الحزب', unit_commander: 'قائد الوحدة',
};

function announceOfficeLabel(a) {
  if (a.author_office && a.author_office.startsWith('minister:')) return 'وزير ' + a.author_office.split(':')[1];
  return ANN_OFFICE[a.author_office] || a.author_office || '';
}

function viewNews(d) {
  if (!state.announcements) loadAnnouncements();
  const list = state.announcements || [];
  const r = d.announce_rights || {};
  const scopes = [];
  if (r.government) scopes.push(['government', 'حكومي — لكل مواطني الدولة']);
  if (r.ministry) scopes.push(['ministry', 'وزاري — لكل مواطني الدولة']);
  if (r.party) scopes.push(['party', 'حزبي — لأعضاء حزبك فقط']);
  if (r.unit) scopes.push(['unit', 'عسكري — لأعضاء وحدتك فقط']);

  const publish = scopes.length ? `
    <div class="card">
      <h2>إعلان جديد</h2>
      <p class="hint">الجمهور يفرضه الخادم بحسب منصبك، لا الواجهة. الإعلان يُختم بمنصبك وقت النشر ويبقى في الأرشيف.</p>
      <label for="ann-scope" style="font-size:11px;color:var(--muted);">النطاق</label>
      <select id="ann-scope" style="width:100%;margin:4px 0 8px;">
        ${scopes.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}
      </select>
      <input id="ann-title" type="text" maxlength="120" placeholder="العنوان" style="width:100%;margin-bottom:8px;">
      <textarea id="ann-body" rows="4" maxlength="4000" placeholder="نص الإعلان" style="width:100%;margin-bottom:8px;"></textarea>
      <button class="small-btn" data-action="announce">انشر</button>
    </div>` : '';

  return `
    <p class="purpose">الإعلانات: ما يصدر من الحكومة والوزارات والأحزاب والوحدات، وما يحق لك أن تنشره.</p>
    ${publish}
    <div class="card">
      <h2>الأرشيف</h2>
      ${list.length ? list.map((a) => `
        <div class="item">
          <div class="title">${esc(a.title)} <span class="sub" style="color:#e3b154;">· ${esc(ANN_SCOPE[a.scope] || a.scope)}</span></div>
          <div class="sub">${esc(a.author_name || '')} · ${esc(announceOfficeLabel(a))}${a.party_name ? ' · ' + esc(a.party_name) : ''}${a.unit_name ? ' · ' + esc(a.unit_name) : ''}${a.country_name ? ' · ' + esc(a.country_name) : ''}</div>
          <div class="sub">${date(a.created_at)}</div>
          <p style="margin:6px 0 0;line-height:1.8;">${esc(a.body)}</p>
        </div>`).join('') : '<p class="empty">لا إعلانات بعد.</p>'}
    </div>`;
}
function viewFeed() {
  const f = state.feed || {};
  const events = f.events || [];
  return `
    <p class="purpose">سجل ما جرى حولك: معاركك، وأسواقك، وحزبك، ودولتك، وأرضك. الأحدث أولاً.</p>
    <div class="card">
      <h2>الموجز</h2>
      ${events.length ? events.map((e) => `<div class="row"><span class="label">${esc(e.title)}${e.detail ? ' · ' + esc(e.detail) : ''}</span><span class="value">${date(e.at)}</span></div>`).join('') : '<p class="empty">لا شيء في الموجز بعد. أول معركة أو صفقة أو قرار حكومي يخصك سيظهر هنا.</p>'}
      ${f.has_more ? '<button class="small-btn" style="margin-top:8px;" data-action="feed-more">المزيد</button>' : ''}
    </div>`;
}

/* عصر الحرب — first-run path.
   Five real actions in order, each one the real server call. No fake results: every step is
   checked against what the server says the player actually owns. One tap skips it, and a
   player who has already done these things never sees it. */

let ONB = null;
let ONB_REGIONS = null, ONB_COUNTRY = null;

async function onboardEnsureRegions(d) {
  const cid = d && d.me && d.me.country_id;
  if (!cid) return;
  if (ONB_COUNTRY === cid && ONB_REGIONS && ONB_REGIONS.length) return;
  try {
    if (state.world && state.world.my_regions && state.world.my_regions.length) {
      ONB_REGIONS = state.world.my_regions.filter((r) => r.mine);
      ONB_COUNTRY = cid;
      return;
    }
    const cm = await rpc('view_country_map', { p_country: cid });
    ONB_REGIONS = (cm.regions || []).filter((r) => r.mine);
    ONB_COUNTRY = cid;
  } catch (e) { ONB_REGIONS = []; ONB_COUNTRY = cid; }
}

function onboardKey() { return 'onb-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8); }

function onboardCurrentStep() {
  if (!ONB) return null;
  if (ONB.completed || ONB.skipped) return null;
  if (!ONB.country_chosen) return 'country';
  if (!ONB.has_company) return 'company';
  if (!ONB.has_production) return 'production';
  if (!ONB.has_order) return 'sale';
  if (!ONB.has_unit) return 'unit';
  return 'finish';
}

async function onboardSync() {
  if (!state.token) return;
  try { ONB = await rpc('view_onboarding'); } catch (e) { ONB = null; }
  if (ONB && !ONB.completed && !ONB.skipped && !ONB.has_company) await onboardEnsureRegions(state.data);
}

async function onboardMark(step) {
  try { ONB = await rpc('cmd_onboard', { p_step: step, p_key: onboardKey() }); } catch (e) { fail(e); }
}

function onboardRender(d) {
  const box = el('onboard');
  if (!box) return;
  const step = onboardCurrentStep();
  const active = !!step;
  box.hidden = !active;
  if (el('tabs')) el('tabs').hidden = active;
  if (el('rail')) el('rail').hidden = active;
  if (!active) return;

  const order = { country: 1, company: 2, production: 3, sale: 4, unit: 5, finish: 6 };
  const line = {
    country: 'اختر الدولة التي تريد أن تكون مواطناً فيها. تستطيع تغييرها لاحقاً.',
    company: 'أسّس شركتك الأولى. الحبوب أرخص منتج وأسرع بداية.',
    production: 'اجمع أول إنتاج من شركتك. كل ساعة تنتج الشركة نقاطاً تتحول إلى مواد.',
    sale: 'اعرض وحدة واحدة للبيع في السوق. هذا أول دخل لك.',
    unit: 'اشترِ وحدة عسكرية واحدة لتحمي ما بنيته.',
    finish: 'انتهى الدليل. كل شيء مفتوح الآن.'
  }[step];

  let controls = '';
  if (step === 'country') {
    const list = ((state.world && state.world.countries) || []).filter((c) => !c.is_faction);
    const cur = (d && d.me && d.me.country_id) || '';
    controls = `
      <select id="onb-country">${list.map((c) => `<option value="${c.id}" ${c.id === cur ? 'selected' : ''}>${esc(c.name_ar)}</option>`).join('')}</select>
      <button class="primary-btn" data-onb="country">هذه دولتي</button>`;
  } else if (step === 'company') {
    const regions = (ONB_REGIONS || []);
    const cap = regions.find((r) => r.is_capital) || regions[0];
    controls = `
      <input id="onb-cname" type="text" maxlength="24" value="شركتي الأولى">
      <select id="onb-region">${regions.map((r) => `<option value="${r.id}" ${cap && r.id === cap.id ? 'selected' : ''}>${esc(r.name_ar)}</option>`).join('')}</select>
      <select id="onb-product">${((d.market && d.market.resources) || []).filter((r) => r.code === 'grain' || r.code === 'iron').map((r) => `<option value="${r.code}">${esc(r.name_ar)}</option>`).join('')}</select>
      <button class="primary-btn" data-onb="company">أسّس الشركة</button>`;
  } else if (step === 'production') {
    const c = d.company;
    controls = c
      ? `<div class="sub">${esc(c.name_ar)} · ${esc(c.product_name || c.product_code)}</div>
         <button class="primary-btn" data-onb="production">اجمع الإنتاج</button>`
      : `<button class="primary-btn" data-onb="reload">تحديث</button>`;
  } else if (step === 'sale') {
    const c = d.company;
    const res = ((d.market && d.market.resources) || []).find((r) => c && r.code === c.product_code);
    const price = 100; // a whole number large enough that the market fee is never zero
    controls = `
      <div class="sub">${esc((res && res.name_ar) || '')} · السعر المقترح ${num(price)}</div>
      <button class="primary-btn" data-onb="sale" data-price="${price}" data-code="${res ? res.code : ''}">اعرض للبيع</button>`;
  } else if (step === 'unit') {
    const types = (d.army && d.army.types) || [];
    const cheapest = types.slice().sort((a, b) => Number(a.cost) - Number(b.cost))[0];
    controls = cheapest
      ? `<div class="sub">${esc(cheapest.name_ar)} · التكلفة ${num(cheapest.cost)}</div>
         <button class="primary-btn" data-onb="unit" data-type="${cheapest.code}">اشترِ وحدة</button>`
      : `<button class="primary-btn" data-onb="reload">تحديث</button>`;
  } else if (step === 'finish') {
    controls = `<button class="primary-btn" data-onb="finish">ابدأ اللعب</button>`;
  }

  box.innerHTML = `
    <div class="onb-head">
      <span class="onb-step">${num(order[step])} / ٦</span>
      <button class="onb-skip" data-onb="skip">تخطي الدليل</button>
    </div>
    <p class="onb-line">${esc(line)}</p>
    <div class="onb-controls">${controls}</div>`;
}

async function onboardAction(btn) {
  const what = btn.dataset.onb;
  const d = state.data;
  try {
    if (what === 'skip') { await onboardMark('skipped'); }
    else if (what === 'finish') { await onboardMark('completed'); }
    else if (what === 'reload') { /* just re-render below */ }
    else if (what === 'country') {
      const id = el('onb-country').value;
      await rpc('cmd_choose_citizenship', { p_country: id, p_key: onboardKey() });
      await onboardMark('country');
    } else if (what === 'company') {
      const name = el('onb-cname').value.trim() || 'شركتي الأولى';
      const region = el('onb-region').value;
      const product = el('onb-product').value;
      await rpc('cmd_create_company', { p_name: name, p_region: region, p_product: product, p_key: onboardKey() });
    } else if (what === 'production') {
      const c = d.company;
      await rpc('cmd_collect_production', { p_company: c.id, p_resource: c.product_code, p_qty: 1, p_key: onboardKey() });
    } else if (what === 'sale') {
      const c = d.company;
      await rpc('cmd_place_order', { p_resource: btn.dataset.code || c.product_code, p_side: 'sell', p_price: Number(btn.dataset.price), p_qty: 1, p_key: onboardKey() });
    } else if (what === 'unit') {
      await rpc('cmd_buy_unit', { p_unit_type: btn.dataset.type, p_count: 1, p_key: onboardKey() });
    }
  } catch (e) { fail(e); }
  await refresh();
}

document.addEventListener('click', (ev) => {
  const btn = ev.target.closest && ev.target.closest('[data-onb]');
  if (!btn) return;
  ev.preventDefault();
  onboardAction(btn);
});

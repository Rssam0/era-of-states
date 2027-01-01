
/* ------------------------------------------------- pre-battle ammunition check */
const READY_WARN = {
  no_weapon: 'لا سلاح في يدك: الضربة ستكون ٤٠ فقط بلا حرج.',
  no_ammo: 'سلاحك بلا ذخيرة: الضربة ستكون ٤٠ فقط بلا حرج.',
  weapon_worn: 'حالة سلاحك على وشك الانتهاء.',
  low_health: 'صحتك منخفضة.'
};
const READY_BLOCK = {
  regions_not_adjacent: 'المنطقتان غير متجاورتين.',
  already_yours: 'المنطقة لك بالفعل.',
  must_attack_from_your_territory: 'يجب أن تهجم من منطقة تسيطر عليها دولتك.',
  battle_already_running: 'هناك معركة جارية على هذه المنطقة.',
  no_units_in_region: 'لا وحدات لك في منطقة الهجوم.',
  unknown_region: 'منطقة غير معروفة.'
};

function closeBattleCheck() {
  const n = el('battle-check');
  if (n) n.remove();
}

/* the sheet only displays what the server returned: readiness, damage range, warnings */
function showBattleCheck(r, from, target) {
  closeBattleCheck();
  if (!r || !r.from_region) { toast('تعذر فحص المعركة', true); return; }
  const w = r.weapon;
  const p = r.per_hit || {};
  const warn = (r.warnings || []).map((x) => `<li>${esc(READY_WARN[x] || x)}</li>`).join('');
  const block = (r.blocks || []).map((x) => `<li>${esc(READY_BLOCK[x] || x)}</li>`).join('');
  const div = document.createElement('div');
  div.id = 'battle-check';
  div.className = 'checker';
  div.innerHTML = `<div class="checker-box">
    <h2>قبل الهجوم</h2>
    <div class="sub">${esc(r.from_region.name_ar)} ← ${esc(r.target_region.name_ar)}</div>
    <div class="kv-grid" style="margin-top:10px;">
      <div class="kv"><div class="k">السلاح</div><div class="v">${w ? esc(w.name_ar) : 'بلا سلاح'}</div></div>
      <div class="kv"><div class="k">الذخيرة</div><div class="v">${r.loaded ? num(r.ammo) : 'لا شيء'}</div></div>
      <div class="kv"><div class="k">ضربات متاحة</div><div class="v">${num(r.hits_left)}</div></div>
      <div class="kv"><div class="k">صحتك</div><div class="v">${num(r.health)}</div></div>
      <div class="kv"><div class="k">ضرر الضربة</div><div class="v">${num(p.min_damage)}–${num(p.max_damage)}</div></div>
      <div class="kv"><div class="k">فرصة الإصابة</div><div class="v">${num(p.hit_chance)}٪</div></div>
    </div>
    ${warn ? `<ul class="warn-list">${warn}</ul>` : ''}
    ${block ? `<ul class="block-list">${block}</ul>` : ''}
    <div class="checker-actions">
      <button class="ghost-btn" data-action="close-check">رجوع</button>
      ${r.can_attack ? `<button class="primary-btn" data-action="attack-confirm" data-id="${target}" data-from="${from}">${(r.warnings || []).length ? 'اهجم مع ذلك' : 'اهجم'}</button>` : ''}
    </div>
  </div>`;
  // the app handles clicks on #view, so the sheet lives inside it
  (document.getElementById('view') || document.body).appendChild(div);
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
      case 'logout':
        // moved off the top bar: signing out now lives on the profile screen
        if (typeof logout === 'function') logout();
        return;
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
      case 'accept-application':
        return act('cmd_accept_application', { p_application: id, p_key: k }, 'تم التوظيف');
      case 'reject-application':
        return act('cmd_reject_application', { p_application: id, p_key: k }, 'رُفض التقديم');
      case 'recruit-unit': {
        const ty = document.querySelector('.recruit-type');
        const rg = document.querySelector('.recruit-region');
        return act('cmd_recruit_for_unit', {
          p_group: state.myUnit.unit.id,
          p_unit_type: ty ? ty.value : 'infantry',
          p_count: Number(readInput('#recruit-count')),
          p_region: rg ? rg.value : null,
          p_key: k
        }, 'تم التجنيد');
      }
      case 'create-unit':
        return act('cmd_create_unit_group', { p_name: readInput('#unit-name') || 'وحدة', p_key: k }, 'أُنشئت الوحدة');
      case 'join-unit':
        return act('cmd_join_unit_group', { p_group: id, p_key: k }, 'انضممت إلى الوحدة');
      case 'leave-unit':
        return act('cmd_leave_unit_group', { p_group: state.myUnit.unit.id, p_key: k }, 'تركت الوحدة');
      case 'fund-unit':
        return act('cmd_fund_unit_group', {
          p_group: state.myUnit.unit.id, p_resource: 'paper',
          p_quantity: Number(readInput('#unit-paper')), p_key: k
        }, 'موّلت الوحدة');
      case 'unit-donate':
        return act('cmd_unit_donate', {
          p_group: state.myUnit.unit.id,
          p_amount: Number(readInput('#unit-money')) || 1, p_key: k
        }, 'أُودع في خزينة الوحدة');
      case 'unit-fund-order':
        return act('cmd_unit_fund_order', {
          p_group: state.myUnit.unit.id,
          p_amount: Number(readInput('#unit-money')) || 1, p_key: k
        }, 'حُوّل من خزينة الوحدة إلى أمر قتال');
      case 'unit-invite':
        return act('cmd_unit_invite_name', {
          p_group: state.myUnit.unit.id,
          p_name: readInput('#unit-invite-name') || '', p_key: k
        }, 'دُعي العضو');
      case 'unit-promote':
        return act('cmd_unit_promote', {
          p_group: state.myUnit.unit.id, p_player: id,
          p_rank: btn.dataset.rank || 'officer', p_key: k
        }, 'تغيّرت الرتبة');
      case 'unit-remove':
        return act('cmd_unit_remove', {
          p_group: state.myUnit.unit.id, p_player: id, p_key: k
        }, 'أُزيل العضو');
      case 'issue-order': {
        const pri = document.querySelector(`.order-priority[data-battle="${id}"]`);
        const sc = document.querySelector(`.order-scope[data-battle="${id}"]`);
        const row = ((state.battleOrders || {}).battles || []).find((x) => x.battle_id === id) || {};
        const scope = sc ? sc.value : 'country';
        return act('cmd_issue_battle_order', {
          p_battle: id, p_side: row.my_side || 'attacker',
          p_priority: pri ? pri.value : 'medium',
          p_group: scope === 'unit' ? (state.myUnit && state.myUnit.unit ? state.myUnit.unit.id : null) : null,
          p_key: k
        }, 'صدر الأمر');
      }
      case 'skill-upgrade':
        return act('cmd_skill_upgrade', { p_skill: id }, 'ارتفعت المهارة');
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
      case 'appeal': {
        const text = ((document.getElementById('appeal-text') || {}).value || '').trim();
        if (!text) { toast('اكتب نص الاستئناف'); return; }
        await act('cmd_appeal', { p_text: text, p_key: k }, 'أُرسل الاستئناف');
        state.accountFlags = undefined;
        loadAccountFlags();
        return;
      }
      case 'announce': {
        const rights = (d && d.announce_rights) || {};
        const scope = (document.getElementById('ann-scope') || {}).value;
        const title = ((document.getElementById('ann-title') || {}).value || '').trim();
        const body = ((document.getElementById('ann-body') || {}).value || '').trim();
        if (!title || !body) { toast('العنوان والنص مطلوبان'); return; }
        const target = scope === 'party' ? rights.party : scope === 'unit' ? rights.unit : null;
        const portfolio = scope === 'ministry' ? rights.ministry : null;
        await act('cmd_announce', { p_scope: scope, p_target: target, p_portfolio: portfolio, p_title: title, p_body: body, p_key: k }, 'نُشر الإعلان');
        state.announcements = null;
        loadAnnouncements();
        return;
      }
      case 'eat':
        return act('cmd_eat', { p_quantity: Number(id || 1), p_key: k }, 'أكلت');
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
      case 'pick-avatar': {
        const inp = document.querySelector('#avatar-input');
        if (!inp) return;
        inp.onchange = async () => {
          const f = inp.files && inp.files[0];
          if (!f) return;
          try {
            const data = await downscaleImage(f, 200);
            await act('cmd_set_avatar', { p_image: data, p_key: 'avatar:' + Date.now() }, 'حُفظت صورتك');
          } catch (e) { toast('لم تُقرأ الصورة', true); }
        };
        inp.click();
        return;
      }
      case 'minister-tax': {
        const boxes = [...document.querySelectorAll('.tax-in')];
        let last = null;
        for (const b of boxes) {
          const pct = Number(b.value);
          if (!Number.isFinite(pct)) return toast('أدخل رقمًا صحيحًا', true);
          last = await act('cmd_minister_set_tax', { p_tax_type: b.dataset.tax, p_rate: pct / 100, p_key: k + ':' + b.dataset.tax }, null);
        }
        toast('طُبّقت الضريبة');
        return last;
      }
      case 'minister-interior':
        return act('cmd_minister_set_interior', {
          p_resistance_rate: Number(document.querySelector('#int-rate').value),
          p_suppress_modifier: Number(document.querySelector('#int-supp').value),
          p_key: k
        }, 'طُبّقت سياسة الداخلية');
      case 'minister-recruit':
        return act('cmd_minister_set_recruit', {
          p_modifier: Number(document.querySelector('#def-mod').value), p_key: k
        }, 'طُبّق معامل التجنيد');
      case 'appoint-minister': {
        const sel = document.querySelector(`.minister-pick[data-pf="${id}"]`);
        if (!sel || !sel.value) return toast('لا مواطنين لتعيينهم', true);
        return act('cmd_appoint_minister', { p_player: sel.value, p_department: id, p_key: k }, 'تم التعيين');
      }
      case 'declare-uprising':
        return act('cmd_declare_uprising', { p_occupation: id, p_key: k }, 'أُعلنت الانتفاضة');
      case 'suppress-resistance':
        return act('cmd_suppress_resistance', { p_occupation: id, p_key: k }, 'قُمعت المقاومة');
      case 'deploy-here': {
        const unit = d.army.units[0];
        if (!unit) return toast('لا وحدات لديك.', true);
        return act('cmd_deploy_unit', { p_unit: unit.id, p_region: id, p_key: k }, 'تم النشر');
      }
      case 'attack-target': {
        const reg = (state.countryMap ? state.countryMap.regions : []).find((r) => r.id === id);
        const from = reg && reg.adjacent_mine && reg.adjacent_mine[0];
        if (!from) return toast('لا توجد منطقة لك تجاور الهدف');
        const ready = await rpc('view_battle_ready', { p_from_region: from, p_target_region: id });
        return showBattleCheck(ready, from, id);
      }
      case 'close-check':
        return closeBattleCheck();
      case 'attack-confirm': {
        const from = btn.dataset.from;
        closeBattleCheck();
        // a retry inside the same minute is the same attack; a later one is a new battle
        const bucket = Math.floor(Date.now() / 60000);
        return act('cmd_attack_region', { p_from_region: from, p_target_region: id, p_key: 'attack:' + from + ':' + id + ':' + bucket }, 'بدأت المعركة');
      }
      case 'fund-treasury':
        return act('cmd_fund_treasury', { p_amount: Number(readInput('#treasury-amount')), p_key: k }, 'مُوّلت الخزينة');
      case 'join-battle':
        return act('cmd_battle_join', { p_battle: id, p_key: k }, 'انضممت إلى المعركة');
      case 'enlist-mercenary':
        return act('cmd_enlist_mercenary', { p_contract: id, p_key: k }, 'تم التعاقد');
      case 'post-mercenary':
        return act('cmd_post_mercenary_contract', {
          p_wage: Number(readInput('#merc-wage')),
          p_battles: Number(readInput('#merc-battles')),
          p_key: k
        }, 'نُشر العقد');
      case 'equip-weapon':
        return act('cmd_equip_weapon', { p_weapon: id, p_key: k }, 'جُهّز السلاح');
      case 'open-crate':
        return act('cmd_open_crate', { p_kind: id, p_key: k }, 'فُتح الصندوق');
      case 'attack-from': {
        const target = ((state.world && state.world.my_regions) || []).find((r) => !r.mine);
        if (!target) return toast('لا هدف متاح.', true);
        return act('cmd_attack_region', { p_from_region: id, p_target_region: target.id, p_key: k }, 'بدأت المعركة');
      }
      case 'assault':
        return act('cmd_battle_assault', { p_battle: id, p_key: k }, 'هجوم مسجّل');
      case 'register-party':
        return act('cmd_register_party', { p_name: readInput('#party-name') || 'حزب', p_key: k }, 'تأسس الحزب');
      case 'join-party':
        return act('cmd_join_party', { p_party: id, p_key: k }, 'انضممت');
      case 'gather':
        return act('cmd_gather', { p_region: id, p_resource: btn.dataset.res, p_key: k }, 'جمعت المورد');
      case 'schedule-unit-order':
        return act('cmd_schedule_unit_order', { p_unit: readInput('#order-unit'), p_region: readInput('#order-region'), p_minutes: Number(readInput('#order-minutes')), p_key: k }, 'جُدول الأمر');
      case 'cancel-unit-order':
        return act('cmd_cancel_unit_order', { p_order: id, p_key: k }, 'أُلغي الأمر');
      case 'resolve-employee-event':
        return act('cmd_resolve_employee_event', { p_event: id, p_option: btn.dataset.option, p_key: k }, 'تم الرد');
      case 'company-upgrade':
        return act('cmd_company_upgrade', { p_company: d.company.id, p_code: id, p_key: k }, 'تمت الترقية');
      case 'train-employee':
        return act('cmd_train_employee', { p_employee: id, p_key: k }, 'جرى التدريب');
      case 'feed-more':
        return feedMore(btn);
      case 'party-apply':
        return act('cmd_party_apply', { p_party: id, p_key: k }, 'أُرسل طلب الانضمام');
      case 'party-approve':
        return act('cmd_party_approve', { p_application: id, p_key: k }, 'قُبل الطلب');
      case 'party-reject':
        return act('cmd_party_reject', { p_application: id, p_key: k }, 'رُفض الطلب');
      case 'party-kick':
        return act('cmd_party_kick', { p_player: id, p_key: k }, 'أُزيل العضو');
      case 'party-promote':
        return act('cmd_party_promote', { p_player: id, p_role: btn.dataset.role || 'officer', p_key: k }, 'تغيّرت الرتبة');
      case 'party-deposit':
        return act('cmd_party_deposit', { p_amount: Number(readInput('#party-amount')), p_key: k }, 'أُودع المبلغ');
      case 'party-withdraw':
        return act('cmd_party_withdraw', { p_amount: Number(readInput('#party-amount')), p_key: k }, 'سُحب المبلغ');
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
        return act('cmd_declare_uprising', { p_occupation: id, p_key: k }, 'بدأت الانتفاضة');
      case 'claim-mission':
        return act('cmd_claim_mission', { p_mission: id, p_key: k }, 'تم استلام المكافأة');
      case 'buy-premium':
        return act('cmd_buy_premium', { p_key: k }, 'تم تفعيل العضوية');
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

async function feedMore(btn) {
  const f = state.feed || {};
  if (!f.next_before) return;
  btn.disabled = true;
  try {
    const page = await rpc('view_feed', { p_before: f.next_before, p_limit: 20 });
    state.feed = {
      events: [...(f.events || []), ...(page.events || [])],
      next_before: page.next_before,
      has_more: page.has_more
    };
    render();
  } catch (e) { fail(e); btn.disabled = false; }
}

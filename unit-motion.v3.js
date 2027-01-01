/* Motion layer for the unit screen. Reads the rendered DOM; changes no game logic. */
(() => {
  const view = document.getElementById('view');
  if (!view) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const OUT = 'cubic-bezier(.2,.8,.2,1)';
  const STAMP = 'cubic-bezier(.3,1.5,.5,1)';
  const last = new Map();      // values from the previous render
  const closed = new Set();    // collapsed sections
  let open = false;
  let tab = 'mu-power';
  let mute = false;            // true while this layer is writing to the DOM it observes

  const play = (el, frames, ms, extra = {}) =>
    (el && !calm.matches) ? el.animate(frames, { duration: ms, easing: OUT, ...extra }) : null;

  const toNumber = (s) => Number(s
    .replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c))
    .replace(/[^0-9-]/g, ''));

  const enter = (el, delay, y = 10) =>
    play(el, [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }],
      240, { delay, fill: 'backwards' });

  const stripe = (card, ms, delay = 0) => {
    if (card.matches('.atk, .hp')) {
      play(card, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
        ms, { delay, fill: 'backwards', pseudoElement: '::after' });
    }
  };

  function roll(card, b, before, after) {
    const diff = toNumber(after) - toNumber(before);
    const dir = diff < 0 ? -1 : 1;
    const inNew = document.createElement('span');
    const outOld = document.createElement('span');
    inNew.textContent = after;
    outOld.textContent = before;
    inNew.style.display = 'block';
    outOld.style.cssText = 'position:absolute;inset:0';
    b.style.position = 'relative';
    b.style.overflow = 'hidden';
    b.replaceChildren(inNew, outOld);
    play(outOld, [{ transform: 'none', opacity: 1 }, { transform: `translateY(${-100 * dir}%)`, opacity: 0 }],
      320, { fill: 'forwards' });
    const a = play(inNew, [{ transform: `translateY(${100 * dir}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 320);
    if (a) a.onfinish = () => { b.textContent = after; };
    else b.textContent = after;

    if (!diff) return;
    const chip = document.createElement('em');
    chip.className = `mu-delta ${diff > 0 ? 'up' : 'down'}`;
    chip.dir = 'ltr';
    const size = Math.abs(diff);
    chip.textContent = (diff > 0 ? '+' : '−') + (typeof num === 'function' ? num(size) : size);
    card.appendChild(chip);
    const c = play(chip, [
      { opacity: 0, transform: 'translateY(8px) scale(.8)' },
      { opacity: 1, transform: 'none', offset: .2 },
      { opacity: 1, transform: 'none', offset: .7 },
      { opacity: 0, transform: 'translateY(-6px)' }], 1300);
    if (c) c.onfinish = () => chip.remove();
    else chip.remove();

    if (diff < 0) {
      play(card, [0, -5, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260);
    } else {
      play(card, [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], 260);
    }
    stripe(card, 320);
  }

  function select(mu, id, animate) {
    const nav = mu.querySelector('.mu-nav');
    const btn = nav && nav.querySelector(`[data-mu-jump="${id}"]`);
    if (!btn) return;
    let ink = nav.querySelector('.mu-ink');
    if (!ink) {
      ink = document.createElement('i');
      ink.className = 'mu-ink';
      nav.appendChild(ink);
    }
    const from = ink.style.transform || `translateX(${btn.offsetLeft}px)`;
    const to = `translateX(${btn.offsetLeft}px)`;
    ink.style.width = `${btn.offsetWidth}px`;
    ink.style.transform = to;
    if (animate) play(ink, [{ transform: from }, { transform: to }], 220);
    nav.querySelectorAll('button').forEach((x) => x.classList.toggle('mu-cur', x === btn));
    tab = id;
  }

  function toggle(head, force) {
    const body = head.nextElementSibling;
    if (!body) return;
    const key = head.dataset.muKey;
    const show = force ?? closed.has(key);
    head.setAttribute('aria-expanded', show);
    body.getAnimations().forEach((a) => a.cancel());
    if (show) {
      closed.delete(key);
      body.hidden = false;
      enter(body, 0, -8);
      return;
    }
    closed.add(key);
    const a = play(body, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }],
      130, { easing: 'ease-in', fill: 'forwards' });
    const hide = () => { body.hidden = true; };
    if (a) a.onfinish = hide;
    else hide();
  }

  function render() {
    // the layer writes to the same tree it watches: without this guard a roll's own
    // spans fed the observer back, and the card re-rolled every digit, so a value of
    // 300 turned into a runaway 1320 -> 150 -> 15 -> ... chain
    if (mute) return;
    mute = true;
    setTimeout(() => { mute = false; }, 0);
    const mu = view.querySelector('.mu');
    if (!mu) { open = false; return; }
    const fresh = !open;
    open = true;

    mu.querySelectorAll('.mu-h').forEach((h, i) => {
      h.dataset.muKey = h.parentElement.id || `head-${i}`;
      h.setAttribute('role', 'button');
      h.tabIndex = 0;
      const shut = closed.has(h.dataset.muKey);
      h.setAttribute('aria-expanded', !shut);
      if (shut && h.nextElementSibling) h.nextElementSibling.hidden = true;
    });
    select(mu, tab, false);

    const unit = mu.querySelector('.mu-name')?.textContent || '';
    mu.querySelectorAll('.mu-card').forEach((card, i) => {
      // the painted icon is a span too and it comes first, so a plain :scope > span
      // matched the icon and every card shared one empty label: the whole row rolled
      // from the neighbouring card's number. Skip the icon span.
      const label = card.querySelector(':scope > span:not(.gi)') || card.querySelector(':scope > span');
      const b = card.querySelector(':scope > b');
      if (!label || !b) return;
      // and the key must be unique per card: the section id plus the label, not the
      // unit name plus a label that could repeat across sections
      const section = card.closest('.mu-sec');
      const key = `${unit}|${section ? section.id : 'x'}|${label.textContent}`;
      const now = b.textContent.trim();
      const before = last.get(key);
      last.set(key, now);
      if (before !== undefined && before !== now) roll(card, b, before, now);
      else if (fresh) stripe(card, 500, 200 + i * 40);
    });

    if (!fresh) return;        // a refresh must not replay the entrance
    mu.querySelectorAll('.mu-cover, .mu-meta > div, .mu-nav, #mu-power .mu-card')
      .forEach((el, i) => enter(el, i * 30));
    play(mu.querySelector('.mu-crest'), [
      { opacity: 0, transform: 'scale(1.5)' },
      { opacity: 1, transform: 'scale(1)' }], 380, { delay: 120, easing: STAMP, fill: 'backwards' });
  }

  function onTap(e) {
    const mu = e.target.closest('.mu');
    if (!mu) return;
    const jump = e.target.closest('[data-mu-jump]');
    const head = e.target.closest('.mu-h');
    const action = e.target.closest('button[data-action]');
    const tile = e.target.closest('[data-mu-pick]');
    if (jump) {
      const id = jump.dataset.muJump;
      const h = mu.querySelector(`#${id} .mu-h`);
      select(mu, id, true);
      if (h && closed.has(id)) toggle(h, true);
      play(h, [{ opacity: .35 }, { opacity: 0 }], 500, { pseudoElement: '::after' });
    } else if (head) {
      toggle(head);
    } else if (tile) {
      play(tile, [{ transform: 'scale(.92)' }, { transform: 'scale(1)' }], 220, { easing: STAMP });
    } else if (action) {
      action.classList.add('mu-wait');
      setTimeout(() => action.classList.remove('mu-wait'), 8000);
    }
  }

  document.addEventListener('click', onTap);
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.mu-h')) {
      e.preventDefault();
      toggle(e.target);
    }
  });
  new MutationObserver(render).observe(view, { childList: true });
  render();
})();

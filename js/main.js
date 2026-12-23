/* 1. photos that melt into each other 2. the restaurant list 3. swipe and names on the phone 4. booking bar and sheet 5. preview notes
   6. booking bar under the menu 7. date, time and guests stay chosen on the next page 8. gallery.
   Without JavaScript the page shows the city photo and a plain booking form. */
(function () {
  var root = document.documentElement, $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  root.classList.add('dn-js');
  var data = JSON.parse($('#dn-data').textContent), rtl = root.dir === 'rtl';
  var stage = $('[data-dn-stage]'), photos = $('[data-dn-photos]'), welcome = $('[data-dn-welcome]'), scene = $('[data-dn-scene]');
  var tall = window.matchMedia('(max-width: 56.24em) and (orientation: portrait)'), wide = window.matchMedia('(min-width: 56.25em)'), still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var select = $('[data-dn-restaurant]'), pick = $('[data-dn-pick]'), list = $('[data-dn-list]'), options = $$('[data-dn-option]'), names = $$('[data-dn-go]');
  var fixed = data.fixed; /* on an outlet page: its own place in the list. The photo stays, only the booking follows the choice. */
  var shown = fixed, chosen = fixed, ticket = 0, cache = {};

  /* 1. Photos */
  function load(i) {
    var id = i < 0 ? 'city' : data.list[i].id, key = id + (tall.matches ? '-t' : '');
    if (!cache[key]) {
      var img = new Image();
      img.alt = '';
      if (tall.matches) img.src = data.img + id + '-t.webp';
      else { img.sizes = '100vw'; img.srcset = data.img + id + '-m.webp 1440w, ' + data.img + id + '.webp 2400w'; img.src = data.img + id + '.webp'; }
      cache[key] = img.decode().then(function () { return img; }, function () { delete cache[key]; return null; });
    }
    return cache[key];
  }
  function show(i, x) {
    if (i === shown || fixed >= 0) return;
    shown = i;
    var mine = ++ticket, r = data.list[i];
    stage.classList.toggle('is-scene', i >= 0);
    welcome.hidden = i >= 0; scene.hidden = true;
    if (r) {
      $('[data-dn-name]').textContent = r.name; $('[data-dn-line]').textContent = r.line;
      $('[data-dn-food]').textContent = r.food; $('[data-dn-hours]').textContent = r.hours;
      var more = $('[data-dn-details]'); more.href = r.url || '#restaurants'; more.toggleAttribute('data-dn-later', !r.url);
      scene.hidden = false;
    }
    names.forEach(function (n) {
      var on = +n.dataset.dnGo === i; n.setAttribute('aria-pressed', on);
      if (on && !wide.matches) { var strip = n.parentNode, a = n.getBoundingClientRect(), b = strip.getBoundingClientRect(); strip.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: still.matches ? 'auto' : 'smooth' }); }
    });
    load(i).then(function (img) {
      if (!img || mine !== ticket) return;
      var layer = document.createElement('div');
      layer.className = 'dn-photo is-melting';
      layer.style.setProperty('--dn-x', x || (rtl ? '70%' : '30%'));
      layer.appendChild(img.cloneNode());
      photos.appendChild(layer);
      while (photos.children.length > 3) photos.firstElementChild.remove();
      var done = function () { layer.classList.remove('is-melting'); while (layer.previousElementSibling) layer.previousElementSibling.remove(); };
      if (still.matches) done(); else layer.addEventListener('animationend', function (e) { if (e.target === layer) done(); });
    });
    [i + 1, i - 1].forEach(function (n) { if (n >= 0 && n < data.list.length) load(n); });
  }
  function choose(i, x) {
    chosen = i;
    select.value = i < 0 ? '' : String(i);
    pick.textContent = i < 0 ? data.choose : data.list[i].name;
    options.forEach(function (o, n) { o.setAttribute('aria-selected', n === i); });
    if (i >= 0) error('');
    show(i, x);
  }
  select.addEventListener('change', function () { choose(select.value === '' ? -1 : +select.value); });

  /* 2. The list on the photo: arrows, letters, Enter and Escape work, and a pointer over a name shows its room */
  var active = -1, typed = '', typing;
  pick.hidden = false;
  function layout() { var inPanel = !wide.matches; select.hidden = !inPanel; pick.hidden = inPanel; $('#dn-r').htmlFor = inPanel ? 'dn-restaurant' : 'dn-pick'; if (inPanel) close(false); }
  function point(i) {
    active = i;
    options.forEach(function (o, n) { o.classList.toggle('is-active', n === i); });
    if (i >= 0) pick.setAttribute('aria-activedescendant', options[i].id); else pick.removeAttribute('aria-activedescendant');
    show(i < 0 ? chosen : i, rtl ? '82%' : '18%');
  }
  function open() { error(''); list.hidden = false; pick.setAttribute('aria-expanded', 'true'); stage.classList.add('is-picking'); if (fixed < 0 && !stage.classList.contains('is-past')) data.list.forEach(function (r, i) { load(i); }); point(chosen); }
  function close(keep) {
    if (list.hidden) return;
    list.hidden = true; pick.setAttribute('aria-expanded', 'false'); stage.classList.remove('is-picking');
    if (keep && active >= 0) choose(active); else show(chosen);
    pick.removeAttribute('aria-activedescendant');
  }
  pick.addEventListener('click', function () { if (list.hidden) open(); else close(false); });
  pick.addEventListener('blur', function () { close(false); });
  pick.addEventListener('keydown', function (e) {
    var last = options.length - 1, k = e.key;
    if (list.hidden) { if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); open(); if (active < 0) point(k === 'ArrowDown' ? 0 : last); } return; }
    if (k === 'ArrowDown') point(Math.min(active + 1, last));
    else if (k === 'ArrowUp') point(active < 0 ? last : Math.max(active - 1, 0));
    else if (k === 'Home') point(0);
    else if (k === 'End') point(last);
    else if (k === 'Enter' || k === ' ') close(true);
    else if (k === 'Escape') close(false);
    else if (k === 'Tab') { close(true); return; }
    else if (k.length === 1) {
      window.clearTimeout(typing); typed += k.toLowerCase(); typing = window.setTimeout(function () { typed = ''; }, 700);
      var hit = data.list.findIndex(function (r) { return r.name.toLowerCase().indexOf(typed) === 0; }); if (hit >= 0) point(hit);
    } else return;
    e.preventDefault();
  });
  list.addEventListener('pointerdown', function (e) { e.preventDefault(); });
  options.forEach(function (o, i) {
    o.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && active !== i) point(i); });
    o.addEventListener('click', function () { active = i; close(true); });
  });

  /* 3. Phone: tap a name or swipe the photo */
  names.forEach(function (n) {
    var go = function () { choose(+n.dataset.dnGo, '50%'); }, down = null;
    n.addEventListener('click', go);
    /* The browser can swallow the click of a tap that follows a swipe, so a touch counts by itself. Sliding the strip cancels it. */
    n.addEventListener('pointerdown', function (e) { down = e.pointerType === 'touch' ? e.clientX : null; });
    n.addEventListener('pointercancel', function () { down = null; });
    n.addEventListener('pointerup', function (e) { if (down !== null && Math.abs(e.clientX - down) < 10) go(); down = null; });
  });
  var from = null;
  stage.addEventListener('pointerdown', function (e) { from = fixed >= 0 || e.pointerType === 'mouse' || e.target.closest('.dn-strip, .dn-booking') ? null : e; });
  stage.addEventListener('pointerup', function (e) {
    if (!from) return;
    var dx = e.clientX - from.clientX, dy = e.clientY - from.clientY; from = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    var next = chosen + ((dx < 0) !== rtl ? 1 : -1);
    if (next >= -1 && next < data.list.length) choose(next, dx < 0 ? '85%' : '15%');
  });

  /* 4. Booking: a shortcut to the restaurant's own booking page. Nothing is sent or stored. */
  var bar = $('[data-dn-booking]'), form = bar.querySelector('form'), panel = $('[data-dn-panel]'), date = $('[data-dn-date]'), out = $('[data-dn-error]');
  function error(text, field) {
    out.textContent = text;
    [pick, select, date].forEach(function (f) { if (f === field) { f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', out.id); } else { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); } });
  }
  function today() { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  function dateText() {
    var now = today(); date.min = now;
    $('[data-dn-shown]').textContent = !date.value || date.value === now ? data.today : new Date(date.value + 'T12:00').toLocaleDateString(root.lang === 'ar' ? 'ar-AE-u-nu-latn' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  date.value = today(); dateText();
  date.addEventListener('input', function () { dateText(); error(''); });
  date.addEventListener('click', function () { try { date.showPicker(); } catch (e) {} });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if ($('[data-dn-guests]').value !== 'many' && chosen < 0) { var field = wide.matches ? pick : select; error(form.dataset.dnNeedRestaurant, field); field.focus(); return; }
    if (date.value && date.value < today()) { error(form.dataset.dnNeedDate, date); date.focus(); return; }
    error(''); toast('book');
  });
  $$('[data-dn-open]').forEach(function (a) { a.addEventListener('click', function (e) {
    e.preventDefault();
    if (chosen >= 0) { toast('book'); return; } /* the restaurant is known: straight to its booking page */
    if (wide.matches) { pick.focus({ preventScroll: true }); open(); return; }
    panel.appendChild(form); panel.showModal();
  }); });
  $$('[data-dn-book]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); toast('book'); }); });
  $('[data-dn-close]').addEventListener('click', function () { panel.close(); });
  panel.addEventListener('click', function (e) { if (e.target === panel) panel.close(); });
  panel.addEventListener('close', function () { bar.appendChild(form); error(''); toast(''); });
  wide.addEventListener('change', function () { if (panel.open) panel.close(); layout(); });
  tall.addEventListener('change', function () { if (fixed >= 0) return; var i = shown; shown = null; show(i); });
  layout();

  /* 5. Links without a page yet say so */
  var note = $('[data-dn-toast]'), timer;
  function toast(kind) {
    window.clearTimeout(timer);
    (panel.open ? panel : document.body).appendChild(note);
    note.textContent = kind ? note.dataset[kind] : '';
    if (kind) timer = window.setTimeout(function () { note.textContent = ''; }, 7000);
  }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-dn-later]')) { e.preventDefault(); toast('later'); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toast(''); });

  /* 6. The bar leaves the photo and stays under the menu (wide screens only; the phone has its fixed button) */
  var head = $('.dn-header'), waiting = false;
  function follow() {
    waiting = false;
    var past = wide.matches && stage.getBoundingClientRect().bottom < head.offsetHeight + 92;
    if (past !== stage.classList.contains('is-past')) { if (!past) close(false); stage.classList.toggle('is-past', past); }
  }
  window.addEventListener('scroll', function () { if (!waiting) { waiting = true; window.requestAnimationFrame(follow); } }, { passive: true });
  window.addEventListener('resize', follow);
  follow();

  /* 7. The choices travel in the link itself, nothing is stored */
  var time = $('#dn-time'), guests = $('[data-dn-guests]'), asked = new URLSearchParams(window.location.search);
  if (/^\d{4}-\d\d-\d\d$/.test(asked.get('date') || '') && asked.get('date') >= today()) { date.value = asked.get('date'); dateText(); }
  [[time, 'time'], [guests, 'guests']].forEach(function (p) { var v = asked.get(p[1]); if (v && [].some.call(p[0].options, function (o) { return o.value === v; })) p[0].value = v; });
  if (fixed < 0 && data.list[asked.get('r')]) choose(+asked.get('r'));
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-dn-keep]'); if (!a || a.hasAttribute('data-dn-later')) return;
    var q = new URLSearchParams();
    if (date.value && date.value !== today()) q.set('date', date.value);
    if (time.value) q.set('time', time.value);
    if (guests.value !== '2') q.set('guests', guests.value);
    if (a.dataset.dnKeep === 'all' && fixed < 0 && chosen >= 0) q.set('r', chosen);
    q = q.toString(); a.href = a.getAttribute('href').split('?')[0] + (q ? '?' + q : '');
  });

  /* 8. Gallery: swipe, arrow keys or the two buttons */
  var track = $('[data-dn-track]');
  if (track) {
    var items = [].slice.call(track.children), back = $('[data-dn-prev]'), next = $('[data-dn-next]'), at = 0;
    var gap = function (i) { var a = items[i].getBoundingClientRect(), b = track.getBoundingClientRect(), pad = parseFloat(getComputedStyle(track).paddingInlineStart); return rtl ? a.right - b.right + pad : a.left - b.left - pad; };
    var mark = function () {
      var end = Math.abs(track.scrollLeft) > track.scrollWidth - track.clientWidth - 4;
      at = end ? items.length - 1 : items.reduce(function (best, x, i) { return Math.abs(gap(i)) < Math.abs(gap(best)) ? i : best; }, 0);
      $('[data-dn-count]').textContent = at + 1; back.setAttribute('aria-disabled', at === 0); next.setAttribute('aria-disabled', at === items.length - 1);
    };
    var turn = function (i) { if (i >= 0 && i < items.length) track.scrollBy({ left: gap(i), behavior: still.matches ? 'auto' : 'smooth' }); };
    back.addEventListener('click', function () { turn(at - 1); });
    next.addEventListener('click', function () { turn(at + 1); });
    track.addEventListener('scroll', function () { window.requestAnimationFrame(mark); }, { passive: true });
    $('[data-dn-move]').hidden = false; mark();
  }

  if (fixed < 0) window.addEventListener('load', function () { (window.requestIdleCallback || window.setTimeout)(function () { load(0); load(1); }); });
})();

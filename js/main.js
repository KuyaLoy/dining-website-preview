/* 1. photos that melt into each other 2. the restaurant list 3. swipe and names on the phone 4. booking bar and sheet 5. preview notes
   6. booking bar under the menu 7. date, time and guests stay chosen on the next page 8. gallery 9. contact form.
   Without JavaScript the page shows the city photo and a plain booking form. */
(function () {
  var root = document.documentElement, $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  root.classList.add('dn-js');
  var data = JSON.parse($('#dn-data').textContent), rtl = root.dir === 'rtl';
  var stage = $('[data-dn-stage]'), photos = $('[data-dn-photos]'), welcome = $('[data-dn-welcome]'), scene = $('[data-dn-scene]');
  var tall = window.matchMedia('(max-width: 56.24em) and (orientation: portrait)'), wide = window.matchMedia('(min-width: 56.25em)'), still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var select = $('[data-dn-restaurant]'), pick = $('[data-dn-pick]'), list = $('[data-dn-list]'), options = $$('[data-dn-option]'), names = $$('[data-dn-go]');
  var fixed = data.fixed; /* on an outlet page: its own place in the list */
  var hold = data.hold; /* every page but the main one: the photo stays, only the booking follows the choice */
  var shown = fixed, chosen = fixed, ticket = 0, cache = {}, way = 1;
  var time = $('#dn-time'), guests = $('[data-dn-guests]'), asked = new URLSearchParams(window.location.search);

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
    if (i === shown || hold) return;
    way = i >= shown ? 1 : -1; shown = i;
    var mine = ++ticket, r = data.list[i], said = false;
    /* the words change together with the photo; on a very slow line they do not wait longer than three seconds */
    var words = function () {
      if (said || mine !== ticket) return;
      said = true;
      stage.classList.toggle('is-scene', i >= 0);
      welcome.hidden = i >= 0; scene.hidden = true;
      if (!r) return;
      var name = $('[data-dn-name]'); name.textContent = r.logo ? '' : r.name;
      if (r.logo) { var logo = new Image(+r.logoWidth, 100); logo.className = 'dn-mark'; logo.alt = r.name; logo.src = data.img + 'logos/' + r.logo; name.appendChild(logo); }
      $('[data-dn-line]').textContent = r.line; $('[data-dn-food]').textContent = r.food; $('[data-dn-hours]').textContent = r.hours;
      $('[data-dn-details]').href = r.url;
      scene.hidden = false;
    };
    window.setTimeout(words, 3000);
    names.forEach(function (n) {
      var on = +n.dataset.dnGo === i; n.setAttribute('aria-pressed', on);
      if (on && !wide.matches) { var strip = n.parentNode, a = n.getBoundingClientRect(), b = strip.getBoundingClientRect(); strip.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: still.matches ? 'auto' : 'smooth' }); }
    });
    load(i).then(function (img) {
      window.setTimeout(words, img && !still.matches ? 500 : 0); /* the melt needs half a second before the new room can be seen */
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
    /* first the photo that was asked for, then the next one in the same direction, then the one on the other side */
    var near = function (n) { return n >= -1 && n < data.list.length && mine === ticket ? load(n) : Promise.resolve(); };
    load(i).then(function () { return near(i + way); }).then(function () { return near(i - way); });
  }
  function choose(i, x) {
    chosen = i;
    select.value = i < 0 ? '' : String(i);
    pick.textContent = i < 0 ? data.choose : data.list[i].name;
    options.forEach(function (o, n) { o.setAttribute('aria-selected', n === i); });
    if (i >= 0) error('');
    hours(); openDay();
    show(i, x);
  }
  /* The time list holds only the hours of the chosen restaurant, up to half an hour before it closes */
  function hours() {
    var r = data.list[chosen] || { open: '07:00', close: '01:00' }, mins = function (x) { return +x.slice(0, 2) * 60 + +x.slice(3); }, from = mins(r.open), end = mins(r.close), keep = time.value;
    if (end <= from) end += 1440;
    time.length = 1;
    for (var m = from; m < end; m += 30) time.add(new Option(('0' + Math.floor(m / 60) % 24).slice(-2) + ':' + (m % 60 ? '30' : '00')));
    time.value = keep; if (time.selectedIndex < 0) time.selectedIndex = 0;
  }
  function openDay() {
    var r = data.list[chosen], day = new Date((date.value || today()) + 'T12:00').getDay();
    if (!r || guests.value === 'many' || r.off.indexOf(day) < 0) return true;
    error(form.dataset.dnNeedOpen.replace('{name}', r.name), date); return false;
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
  function open() { error(''); list.hidden = false; pick.setAttribute('aria-expanded', 'true'); stage.classList.add('is-picking'); if (!hold && !stage.classList.contains('is-past')) data.list.forEach(function (r, i) { load(i); }); point(chosen); }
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
  stage.addEventListener('pointerdown', function (e) { from = hold || (e.pointerType === 'mouse' && (wide.matches || e.button)) || e.target.closest('.dn-strip, .dn-booking') ? null : e; });
  stage.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') swiped(e); });
  window.addEventListener('pointerup', function (e) { if (e.pointerType === 'mouse') swiped(e); }); /* a mouse may be let go outside the photo */
  stage.addEventListener('dragstart', function (e) { if (from) e.preventDefault(); });
  if (!hold) stage.classList.add('is-swipe');
  function swiped(e) {
    if (!from) return;
    var dx = e.clientX - from.clientX, dy = e.clientY - from.clientY; from = null;
    if (e.pointerType === 'mouse' && Math.abs(dx) + Math.abs(dy) > 6) noClick();
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    var next = chosen + ((dx < 0) !== rtl ? 1 : -1);
    if (next >= -1 && next < data.list.length) choose(next, dx < 0 ? '85%' : '15%');
  }
  /* A narrow window with a mouse: the strip and the gallery can be dragged sideways. A finger already does this by itself. */
  function noClick() {
    var stop = function (e) { e.preventDefault(); e.stopPropagation(); };
    window.addEventListener('click', stop, true); window.setTimeout(function () { window.removeEventListener('click', stop, true); }, 50);
  }
  function drag(el, done) {
    var on = false, moving = false, x = 0, start = 0;
    el.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button || wide.matches) return; on = true; moving = false; x = e.clientX; start = el.scrollLeft; });
    window.addEventListener('pointermove', function (e) {
      if (!on || e.pointerType !== 'mouse') return;
      if (!moving && Math.abs(e.clientX - x) < 7) return;
      if (!moving) { moving = true; el.classList.add('is-dragging'); }
      el.scrollLeft = start - (e.clientX - x);
    });
    var end = function (e) {
      if (!on || e.pointerType !== 'mouse') return;
      on = false; if (!moving) return;
      noClick(); if (done) done(e.clientX - x); else el.classList.remove('is-dragging');
    };
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }
  if ($('[data-dn-strip]')) drag($('[data-dn-strip]'));

  /* 4. Booking: a shortcut to the restaurant's own booking page. Nothing is sent or stored. */
  var group; /* set on the contact page */
  var bar = $('[data-dn-booking]'), form = bar.querySelector('form'), panel = $('[data-dn-panel]'), date = $('[data-dn-date]'), out = $('[data-dn-error]');
  function error(text, field) {
    out.textContent = text;
    [pick, select, date].forEach(function (f) { if (f === field) { f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', out.id); } else { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); } });
  }
  function iso(d) { return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  function today() { return iso(new Date()); }
  function dayText(v) { return new Date(v + 'T12:00').toLocaleDateString(root.lang === 'ar' ? 'ar-AE-u-nu-latn' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
  function dateText() {
    var now = today(); date.min = now;
    $('[data-dn-shown]').textContent = !date.value || date.value === now ? data.today : dayText(date.value);
  }
  date.value = today(); dateText();
  date.addEventListener('input', function () { dateText(); error(''); openDay(); });
  guests.addEventListener('change', function () { error(''); openDay(); });
  date.addEventListener('click', function () { try { date.showPicker(); } catch (e) {} });
  form.addEventListener('submit', function (e) { e.preventDefault(); go(); });
  function go() {
    var many = guests.value === 'many'; /* large groups: the events team */
    if (!many && chosen < 0) { var field = wide.matches ? pick : select; error(form.dataset.dnNeedRestaurant, field); field.focus(); return; }
    if (date.value && date.value < today()) { error(form.dataset.dnNeedDate, date); date.focus(); return; }
    if (!openDay()) { date.focus(); return; }
    error('');
    if (!many) { toast('book'); return; }
    if (group) { if (panel.open) panel.close(); group(true); return; }
    var q = choices(); q.set('date', date.value || today()); if (chosen >= 0) q.set('r', chosen);
    window.location.href = 'contact.html?' + q + '#inquiry';
  }
  /* Every Book button: on the phone the sheet opens, filled in and still open to change. On a wide screen the bar is always in sight, so it goes straight on. */
  function ask(i, a) {
    if (i >= 0) choose(i);
    if (a && a.dataset.dnDays) { /* an offer with its own days: the next one that fits, unless the chosen day does */
      var d = new Date(today() + 'T12:00'), days = a.dataset.dnDays.split(',').map(Number);
      while (days.indexOf(d.getDay()) < 0) d.setDate(d.getDate() + 1);
      if (!date.value || days.indexOf(new Date(date.value + 'T12:00').getDay()) < 0) { date.value = iso(d); dateText(); error(''); }
    }
    if (a && a.dataset.dnTime && !(time.value >= a.dataset.dnTime && time.value < a.dataset.dnUntil)) time.value = a.dataset.dnTime; /* and its hour */
    if (!wide.matches) { panel.appendChild(form); panel.showModal(); return; }
    if (chosen >= 0) go(); else { pick.focus({ preventScroll: true }); open(); }
  }
  $$('[data-dn-open]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); ask(-1); }); });
  $$('[data-dn-book]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); ask(+a.dataset.dnBook, a); }); });
  $('[data-dn-close]').addEventListener('click', function () { panel.close(); });
  panel.addEventListener('click', function (e) { if (e.target === panel) panel.close(); });
  panel.addEventListener('close', function () { bar.appendChild(form); error(''); toast(''); });
  wide.addEventListener('change', function () { if (panel.open) panel.close(); layout(); });
  tall.addEventListener('change', function () { if (hold) return; var i = shown; shown = null; show(i); });
  layout();

  /* 5. Preview note: the booking link, the map and the small pages come later */
  $$('[data-dn-note]').forEach(function (b) { b.addEventListener('click', function () { toast(b.dataset.dnNote); }); });
  var note = $('[data-dn-toast]'), timer;
  function toast(kind) {
    window.clearTimeout(timer);
    (panel.open ? panel : document.body).appendChild(note);
    note.textContent = kind ? note.dataset[kind] : '';
    if (kind) timer = window.setTimeout(function () { note.textContent = ''; }, 7000);
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toast(''); });

  /* 6. The bar leaves the photo and stays under the menu (wide screens only; the phone has its fixed button) */
  var head = $('.dn-header'), waiting = false;
  function follow() {
    waiting = false;
    var past = wide.matches && (stage.hasAttribute('data-dn-low') || stage.getBoundingClientRect().bottom < head.offsetHeight + 92);
    if (past !== stage.classList.contains('is-past')) { if (!past) close(false); stage.classList.toggle('is-past', past); }
  }
  window.addEventListener('scroll', function () { if (!waiting) { waiting = true; window.requestAnimationFrame(follow); } }, { passive: true });
  window.addEventListener('resize', follow);
  follow();

  /* 7. The choices travel in the link itself, nothing is stored */
  if (/^\d{4}-\d\d-\d\d$/.test(asked.get('date') || '') && asked.get('date') >= today()) { date.value = asked.get('date'); dateText(); }
  if (fixed < 0 && data.list[asked.get('r')]) choose(+asked.get('r'));
  [[time, 'time'], [guests, 'guests']].forEach(function (p) { var v = asked.get(p[1]); if (v && [].some.call(p[0].options, function (o) { return o.value === v; })) p[0].value = v; });
  error(''); openDay();
  function choices() {
    var q = new URLSearchParams();
    if (date.value && date.value !== today()) q.set('date', date.value);
    if (time.value) q.set('time', time.value);
    if (guests.value !== '2') q.set('guests', guests.value);
    return q;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-dn-keep]'); if (!a) return;
    var q = choices(), to = a.getAttribute('href').split('#');
    if (a.dataset.dnOwn === undefined) a.dataset.dnOwn = to[0].split('?')[1] || '';
    new URLSearchParams(a.dataset.dnOwn).forEach(function (v, k) { q.set(k, v); }); /* what the link itself asks for wins */
    if (a.dataset.dnKeep === 'all' && fixed < 0 && chosen >= 0) q.set('r', chosen);
    q = q.toString(); a.href = to[0].split('?')[0] + (q ? '?' + q : '') + (to[1] ? '#' + to[1] : '');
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
    /* let go: on to the photo in the direction of the drag; the snapping waits until it is there */
    var first = 0, rest;
    track.addEventListener('pointerdown', function () { mark(); first = at; });
    drag(track, function (d) {
      var to = Math.abs(d) < 45 ? first : first + ((d < 0) !== rtl ? 1 : -1);
      mark(); if (Math.abs(at - first) > 1) to = at;
      turn(Math.max(0, Math.min(items.length - 1, to)));
      window.clearTimeout(rest); rest = window.setTimeout(function () { track.classList.remove('is-dragging'); }, still.matches ? 0 : 700);
    });
    track.addEventListener('scroll', function () { window.requestAnimationFrame(mark); }, { passive: true });
    $('[data-dn-move]').hidden = false; mark();
  }

  /* 9. Contact form: checks the fields and says that nothing is sent */
  var inquiry = $('[data-dn-inquiry]');
  if (inquiry) {
    var needed = [].slice.call(inquiry.querySelectorAll('[data-need]')), who = $('#dn-ask-to');
    var message = $('#dn-ask-text'), last = '';
    /* nine or more: the events team, with what is known already in the message. Words somebody wrote are never lost. */
    group = function (here) {
      var w = data.group, r = data.list[chosen], lines = [];
      if (r) lines.push(w.restaurant + ': ' + r.name);
      if (here || asked.has('date')) lines.push(w.date + ': ' + dayText(date.value || today()));
      if (time.value) lines.push(w.time + ': ' + time.value);
      var text = lines.concat(w.count + ': ').join('\n'), own = (last ? message.value.replace(last, '') : message.value).trim();
      who.value = 'events'; $('[data-dn-why]').textContent = w.why;
      message.value = (own ? own + '\n\n' : '') + text; last = text;
      needed.forEach(function (f) { if (f.hasAttribute('aria-invalid')) check(f); });
      if (here) { $('#inquiry').scrollIntoView(); message.focus({ preventScroll: true }); message.setSelectionRange(message.value.length, message.value.length); }
    };
    if (data.list[asked.get('r')]) who.value = asked.get('r');
    var check = function (f) {
      var text = !f.value.trim() ? f.dataset.need : f.validity.valid ? '' : f.dataset.bad || f.dataset.need, line = document.getElementById(f.id + '-error');
      line.textContent = text;
      if (text) { f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', line.id); } else { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); }
      return !text;
    };
    if (asked.get('guests') === 'many') group();
    needed.forEach(function (f) { f.addEventListener('input', function () { if (f.hasAttribute('aria-invalid')) check(f); }); });
    inquiry.addEventListener('submit', function (e) {
      e.preventDefault();
      var wrong = needed.filter(function (f) { return !check(f); }), line = $('[data-dn-inquiry-note]');
      if (!line.dataset.first) line.dataset.first = line.textContent;
      line.textContent = wrong.length ? line.dataset.first : inquiry.dataset.done;
      if (wrong[0]) wrong[0].focus();
    });
  }

  if (!hold) window.addEventListener('load', function () { (window.requestIdleCallback || window.setTimeout)(function () { load(0).then(function () { load(1); }); }); });
})();

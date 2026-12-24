/* 1. photos that melt into each other 2. the restaurant list 3. swipe and names on the phone 4. booking bar and sheet 5. preview notes
   6. one slim bar after the first screen, and the filter 7. date, time and guests stay chosen on the next page 8. gallery 9. contact form.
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
  var offer = null, wish = ''; /* the offer being booked; the day the guest chose, empty until then */
  var hour = ''; /* the hour the guest chose; an hour that came with an offer goes when the offer goes */
  var below = false, own = false; /* Offers page: its photo is out of sight; the guest has chosen something in the bar or on a card */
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
    if (offer && offer.i !== i) setOffer(null);
    var had = time.value; openDay(true); lost(had);
    turns(i); show(i, x);
  }
  /* The time list holds only the tables of the chosen restaurant (its setting "tables"). Today: from half an hour ahead, Dubai time. An offer: its own hours. */
  function mins(x) { return +x.slice(0, 2) * 60 + +x.slice(3); }
  /* an hour after midnight belongs to the evening before, so its calendar day is the next one */
  function after(x) { return mins(x) < mins(data.list[chosen] ? data.list[chosen].open : data.times[0]); }
  function visit() { var d = date.value || today(); return time.value && after(time.value) ? addDay(d) : d; }
  function free(day, o) {
    var r = data.list[chosen], wd = weekday(day), soon = day === today() ? now().minutes + 30 : 0;
    if ((r && r.off.indexOf(wd) >= 0) || (o && o.days && o.days.indexOf(wd) < 0) || (o && o.last && day > o.last)) return [];
    return (r ? r.times : data.times).filter(function (x) {
      var m = mins(x) + (after(x) ? 1440 : 0);
      return m >= soon && (!o || !o.time || (m >= mins(o.time) && (!o.until || m < Math.max(mins(o.until), mins(o.time) + 1))));
    });
  }
  /* an hour that was chosen stays when the new day has it */
  function again(x) { if (x && [].some.call(time.options, function (o) { return o.value === x; })) time.value = x; clock(); }
  /* the guest's own hour is not in the new list: say so, unless there is already a line about the day */
  function lost(had) {
    var r = data.list[chosen];
    if (r && !offer && had && had === hour && !time.value && !out.textContent) error(form.dataset.dnNoHour.replace('{name}', r.name).replace('{time}', had), time);
  }
  function hours() {
    var keep = time.value, day = date.value || today(), late;
    time.replaceChildren(time.options[0]);
    free(day, offer).forEach(function (x) {
      if (after(x) && !late) { late = document.createElement('optgroup'); late.label = data.night + dayText(addDay(day)); time.appendChild(late); }
      (late || time).appendChild(new Option(x));
    });
    time.value = keep; if (time.selectedIndex < 0) time.selectedIndex = 0;
    clock();
  }
  /* an hour after midnight: the label says so, and the form holds the right calendar day for the booking link */
  function clock() {
    $('[data-dn-t]').textContent = time.value && after(time.value) ? data.nextDay : data.time;
    form.dataset.visit = visit() + (time.value ? 'T' + time.value : '');
  }
  /* fresh: the restaurant or the offer has just changed. Then the search starts again at the guest's own day, or at today: a day the page filled in for the last choice never stays. */
  function openDay(fresh) {
    var had = time.value;
    if (fresh) { date.value = wish || today(); dateText(); hours(); }
    var r = data.list[chosen], day = date.value || today(), form_ = form.dataset, wd = weekday(day);
    if (guests.value === 'many' || day < today()) return true;
    if (free(day, offer).length) return true;
    var closed = !!r && r.off.indexOf(wd) >= 0, next = nextDay(offer, day);
    var full = day === today() && !closed && !(offer && ((offer.days && offer.days.indexOf(wd) < 0) || (offer.last && day > offer.last)));
    var say = function (text) { return text.replace('{name}', offer ? offer.name : r ? r.name : '').replace('{when}', offer ? offer.when : ''); };
    if (offer && (!next || (!fresh && !full))) { error(say(next ? form_.dnOnlyFor : form_.dnEnded), date); return false; }
    if (!offer && closed && wish) { error(say(form_.dnNeedOpen), date); return false; }
    /* the next day that fits, said in one line; only an offer's own first day needs no line */
    date.value = next; dateText(); hours(); again(had);
    error(offer && fresh && !wish ? '' : say(offer ? form_.dnMovedOffer : closed ? form_.dnMovedClosed : r ? form_.dnMoved : form_.dnMovedAll).replace('{day}', dayText(next)));
    return 'moved';
  }
  function nextDay(o, from) { for (var d = from || today(), n = 0; n < 15; n++, d = addDay(d)) if (free(d, o).length) return d; return ''; }
  /* An offer in the bar and in the sheet: its name, its days and hours, and a button that says so */
  function setOffer(o) {
    if (offer && time.value !== hour) time.selectedIndex = 0;
    offer = o;
    $('[data-dn-r]').hidden = !!o; $('[data-dn-offer]').hidden = !o; $('[data-dn-offer]').textContent = o ? o.name : '';
    $('#dn-panel-title').textContent = o ? o.name : data.book;
    date.max = o && o.last || '';
    label(); error(''); openDay(true);
    if (o && !time.value && time.options[1]) time.selectedIndex = 1;
    clock();
  }
  function label() { $$('[data-dn-send]').forEach(function (b) { b.textContent = offer ? data.bookOffer : data.book; }); }
  /* The Offers page: while its photo is in sight the bar (on the phone the fixed button) books that dinner. Further down it books any table,
     unless the guest has chosen something. Back at the photo it is the dinner again. The number of guests always stays. */
  function place() {
    if (!data.offer || panel.open) return;
    if (!below) lead();
    else if (!own) { choose(-1); time.selectedIndex = 0; clock(); error(''); }
  }
  function lead() { var o = data.offer; choose(o.i); setOffer({ i: o.i, name: o.name, when: o.when, days: o.days.split(',').map(Number), time: o.time, until: o.until, last: o.last }); }
  select.addEventListener('change', function () { own = true; choose(select.value === '' ? -1 : +select.value); });
  /* On a wide screen: one restaurant back or on, once a room is open */
  function turns(i) { var t = $('[data-dn-turns]'); if (!t) return; t.hidden = i < 0; $$('[data-dn-turn]').forEach(function (b) { var n = i + +b.dataset.dnTurn; b.setAttribute('aria-disabled', n < 0 || n >= data.list.length); }); }
  $$('[data-dn-turn]').forEach(function (b) { b.addEventListener('click', function () { var n = chosen + +b.dataset.dnTurn; if (n >= 0 && n < data.list.length) choose(n, '50%'); }); });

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
    if (keep && active >= 0) { own = true; if (offer) setOffer(null); choose(active); } else show(chosen);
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
    /* on a wide screen a line about the day stands right under the day */
    var home = text && wide.matches && field !== pick && field !== select ? date.parentNode : form;
    if (out.parentNode !== home) home.appendChild(out);
    out.textContent = text;
    [pick, select, date].forEach(function (f) { if (f === field) { f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', out.id); } else { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); } });
  }
  /* day and time in Dubai, wherever the guest is: four hours ahead of UTC, all year */
  function now() { var d = new Date(Date.now() + 144e5); return { day: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() }; }
  function today() { return now().day; }
  function weekday(v) { return new Date(v + 'T12:00Z').getUTCDay(); }
  function addDay(v) { return new Date(+new Date(v + 'T12:00Z') + 864e5).toISOString().slice(0, 10); }
  function dayText(v) { return new Date(v + 'T12:00').toLocaleDateString(root.lang === 'ar' ? 'ar-AE-u-nu-latn' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
  function dateText() {
    var first = today(); date.min = first;
    $('[data-dn-shown]').textContent = !date.value || date.value === first ? data.today : dayText(date.value);
  }
  date.value = today(); dateText();
  date.addEventListener('input', function () { own = true; wish = date.value; dateText(); error(''); var had = time.value; hours(); openDay(); lost(had); });
  time.addEventListener('change', function () { own = true; hour = time.value; clock(); });
  guests.addEventListener('change', function () { error(''); openDay(); });
  date.addEventListener('click', calendar);
  /* The page rests while the calendar is open: a click beside it closes the calendar and never lands on a link under it */
  var resting = false, mouse = window.matchMedia('(hover: hover) and (pointer: fine)');
  function calendar() { try { date.showPicker(); resting = wide.matches && mouse.matches; } catch (e) {} }
  function isOpen() { try { return date.matches(':open'); } catch (e) { return true; } } /* an older browser cannot tell: then until the next click or key */
  window.addEventListener('pointermove', function () { if (resting) resting = isOpen(); }, true);
  window.addEventListener('pointerdown', function (e) { if (resting && !form.contains(e.target)) window.addEventListener('pointerup', noClick, { once: true, capture: true }); resting = false; }, true);
  window.addEventListener('keydown', function () { resting = false; }, true);
  date.addEventListener('change', function () { resting = false; });
  form.addEventListener('submit', function (e) { e.preventDefault(); go(); });
  function go() {
    var many = guests.value === 'many'; /* large groups: the events team */
    if (!many && chosen < 0) { var field = wide.matches ? pick : select; error(form.dataset.dnNeedRestaurant, field); field.focus(); return; }
    if (date.value && date.value < today()) { error(form.dataset.dnNeedDate, date); date.focus(); return; }
    hours(); if (openDay() !== true) { date.focus(); return; }
    error('');
    if (!many) { toast('book'); return; }
    if (group) { if (panel.open) panel.close(); group(true); return; }
    var q = choices(); q.set('date', date.value || today()); if (chosen >= 0) q.set('r', chosen); if (offer) q.set('offer', offer.name);
    window.location.href = 'contact.html?' + q + '#inquiry';
  }
  /* Every Book button fills in the restaurant (and the offer) and asks for the day: in the sheet on the phone, in the bar on a wide screen. Only the green button goes on. */
  function ask(i, a) {
    var had = hour;
    if (a && a.dataset.dnTitle) {
      own = true; choose(i);
      setOffer({ i: i, name: a.dataset.dnTitle, when: a.dataset.dnWhen, days: a.dataset.dnDays ? a.dataset.dnDays.split(',').map(Number) : null, time: a.dataset.dnTime, until: a.dataset.dnUntil });
    } else if (i >= 0) { if (offer) setOffer(null); choose(i); }
    again(had);
    if (!wide.matches) { panel.appendChild(form); panel.showModal(); return; }
    if (chosen < 0) { pick.focus({ preventScroll: true }); open(); return; }
    follow(); /* the bar must be in its place before the day gets the focus */
    form.classList.remove('is-filled'); void form.offsetWidth; form.classList.add('is-filled'); /* the filled-in restaurant lights up once */
    date.focus({ preventScroll: true }); if (!out.textContent) calendar(); /* a line under the day is read first */
  }
  $$('[data-dn-open]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); if (offer && a.dataset.dnOpen !== 'keep') { if (data.offer) choose(-1); else setOffer(null); } ask(-1); }); });
  $$('[data-dn-book]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); ask(+a.dataset.dnBook, a); }); });
  $('[data-dn-close]').addEventListener('click', function () { panel.close(); });
  panel.addEventListener('click', function (e) { if (e.target === panel) panel.close(); });
  panel.addEventListener('close', function () { bar.appendChild(form); toast(''); if (data.offer) { own = false; place(); } else if (offer) setOffer(null); error(''); });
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

  /* 6. Wide screens: after the first screen one slim bar stays (logo and booking). The menu comes back above it when the page goes up. */
  var head = $('.dn-header'), waiting = false, lastY = window.scrollY, quiet = 0;
  function up(on) { root.classList.toggle('dn-up', on); }
  function follow() {
    waiting = false;
    var y = window.scrollY, edge = wide.matches || data.offer ? stage.getBoundingClientRect().bottom : 0, past = wide.matches && edge < head.offsetHeight + 92, low = wide.matches ? past : edge < 140;
    if (past !== stage.classList.contains('is-past')) { if (!past) close(false); stage.classList.toggle('is-past', past); root.classList.toggle('dn-past', past); up(false); }
    else if (past && Math.abs(y - lastY) > 6) up(y < lastY && performance.now() > quiet);
    if (Math.abs(y - lastY) > 6) lastY = y;
    if (data.offer && low !== below && !panel.open) {
      below = low;
      if (!low) { own = false; hour = ''; if (wish > data.offer.last || (wish && data.offer.days.split(',').indexOf('' + weekday(wish)) < 0)) wish = ''; } /* a day for another offer does not fit the dinner */
      place();
    }
  }
  /* a jump inside the page or a step with the Tab key is not the reader going up */
  function hush() { quiet = performance.now() + 500; }
  document.addEventListener('click', function (e) { if (e.target.closest('a[href*="#"]')) hush(); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Tab') hush(); }, true);
  head.addEventListener('focusin', function () { if (stage.classList.contains('is-past')) up(true); });
  window.addEventListener('scroll', function () { if (!waiting) { waiting = true; window.requestAnimationFrame(follow); } }, { passive: true });
  window.addEventListener('resize', follow);
  follow();

  /* 7. The choices travel in the link itself, nothing is stored */
  if (/^\d{4}-\d\d-\d\d$/.test(asked.get('date') || '') && asked.get('date') >= today()) { date.value = wish = asked.get('date'); dateText(); }
  if (fixed < 0 && data.list[asked.get('r')]) choose(+asked.get('r'));
  if (data.offer) place(); else hours();
  [[time, 'time'], [guests, 'guests']].forEach(function (p) { var v = asked.get(p[1]); if (v && [].some.call(p[0].options, function (o) { return o.value === v; })) p[0].value = v; });
  hour = data.offer ? '' : time.value; clock();
  if (!data.offer) { error(''); openDay(); }
  turns(chosen);
  function choices() {
    var q = new URLSearchParams();
    if (wish && wish !== today()) q.set('date', wish); /* a day the page filled in itself stays here */
    if (time.value && !offer) q.set('time', time.value);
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

  /* The filter under "Nine restaurants": words from the page, tags from each tile. Without script all nine show. */
  var filter = $('[data-dn-filter]');
  if (filter) {
    var tiles = $$('[data-dn-tags]'), tagged = $$('[data-dn-tag]'), found = $('[data-dn-found]');
    filter.hidden = false;
    tagged.forEach(function (b) { b.addEventListener('click', function () {
      var tag = b.dataset.dnTag, n = 0;
      tagged.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      tiles.forEach(function (li) { var on = !tag || (' ' + li.dataset.dnTags + ' ').indexOf(' ' + tag + ' ') >= 0; li.hidden = !on; if (on) n++; });
      var ul = $('[data-dn-tiles]'); ul.classList.toggle('is-filtered', !!tag); ul.classList.toggle('is-thirds', !!tag && n % 3 === 0);
      found.textContent = n + ' ' + (n === 1 ? found.dataset.one : found.dataset.many);
    }); });
  }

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
      if (here || asked.has('date')) lines.push(w.date + ': ' + dayText(visit()));
      if (time.value) lines.push(w.time + ': ' + time.value);
      if (!here && asked.get('offer')) lines.push(w.offer + ': ' + asked.get('offer').slice(0, 80));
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

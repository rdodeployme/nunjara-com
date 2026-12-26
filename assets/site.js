// Nunjara Recycling: site behaviour. Plain JavaScript, no dependencies except signature_pad on the booking page.
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  // Set data-preview="1" on <html> while the site is a preview: forms validate but nothing is sent.
  var PREVIEW = root.getAttribute('data-preview') === '1';
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var qs = new URLSearchParams(location.search);

  /* Header */
  var head = $('.head'), burger = $('.burger');
  function onHead() { head.classList.toggle('solid', scrollY > 40); }
  onHead(); addEventListener('scroll', onHead, { passive: true });
  function menu(open) {
    head.classList.toggle('open', open); root.classList.toggle('menu-open', open);
    head.style.setProperty('--top', head.getBoundingClientRect().bottom + 'px');
    burger.setAttribute('aria-expanded', open);
    doc.body.style.overflow = open ? 'hidden' : '';
  }
  burger.addEventListener('click', function () { menu(!head.classList.contains('open')); });
  $$('.nav a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && head.classList.contains('open')) { menu(false); burger.focus(); } });
  matchMedia('(min-width:1081px)').addEventListener('change', function () { menu(false); });

  /* Opening sequence: the scroll position picks the frame */
  var seq = $('.seq');
  if (seq && !still) {
    var canvas = $('canvas', seq), ctx = canvas.getContext('2d'), stage = $('.stage', seq);
    var portrait = matchMedia('(max-width:760px) and (orientation:portrait)'), phone = matchMedia('(max-height:500px), (max-width:760px)').matches;
    // Phones held sideways use every third wide frame, which keeps the download close to the upright set
    function pick() { var s = !portrait.matches && phone ? 3 : 1, n = +seq.dataset[portrait.matches ? 'm' : 'd']; return { dir: portrait.matches ? 'm' : 'd', step: s, n: Math.ceil(n / s) }; }
    var set = pick(), frames = [], beats = $$('.beat', seq), gauge = $('.gauge i', seq);
    var target = 0, shown = 0, last = -1, raf = 0;
    seq.classList.add('on');
    function size() {
      var r = Math.min(devicePixelRatio || 1, phone ? 2 : 1.5), w = Math.round(stage.clientWidth * r), h = Math.round(stage.clientHeight * r);
      if (w === canvas.width && h === canvas.height) return; // the address bar sliding away also fires resize
      canvas.width = w; canvas.height = h; last = -1; kick();
    }
    function nearest(i) { for (var d = 0; d < set.n; d++) { if (frames[i - d] && frames[i - d].ok) return i - d; if (frames[i + d] && frames[i + d].ok) return i + d; } return -1; }
    function draw(i) {
      var k = nearest(i); if (k < 0 || k === last) return; last = k;
      var im = frames[k], s = Math.max(canvas.width / im.naturalWidth, canvas.height / im.naturalHeight);
      var w = im.naturalWidth * s, h = im.naturalHeight * s;
      ctx.drawImage(im, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    }
    // [fade in start, in end, out start, out end] as a share of the scroll
    var win = [[-1, -1, .1, .18], [.2, .27, .46, .55], [.72, .82, 2, 2]];
    function paint(p) {
      draw(Math.round(clamp(p / .92, 0, 1) * (set.n - 1)));
      beats.forEach(function (b, i) {
        var w = win[i], o = Math.min(clamp((p - w[0]) / (w[1] - w[0] || 1), 0, 1), 1 - clamp((p - w[2]) / (w[3] - w[2] || 1), 0, 1));
        if (i === 0 && p <= w[2]) o = 1;
        b.style.opacity = o; b.style.visibility = o > .02 ? 'visible' : 'hidden';
        b.style.transform = 'translateY(' + ((p < w[1] ? 1 : -1) * (1 - o) * 36) + 'px)';
      });
      gauge.style.transform = 'scaleY(' + p + ')';
    }
    function tick() {
      raf = 0; shown += (target - shown) * .16;
      if (Math.abs(target - shown) < .0006) shown = target;
      paint(shown); if (shown !== target) kick();
    }
    function kick() { if (!raf) raf = requestAnimationFrame(tick); }
    function read() { target = clamp(-seq.getBoundingClientRect().top / (seq.offsetHeight - stage.offsetHeight), 0, 1); kick(); }
    function load(i) {
      if (frames[i]) return Promise.resolve();
      return new Promise(function (res) {
        var mine = frames, im = frames[i] = new Image(); im.decoding = 'async';
        im.onload = function () { im.ok = true; if (mine === frames && Math.abs(i - shown * (set.n - 1)) < 9) { last = -1; kick(); } res(); };
        im.onerror = res; im.src = 'assets/seq/' + set.dir + '/' + ('00' + (i * set.step + 1)).slice(-3) + '.webp';
      });
    }
    // Coarse first, so scrolling early still has frames to show, then fill the gaps
    function start() {
      var order = [], mine = frames;
      [16, 8, 4, 2, 1].forEach(function (st) { for (var i = 0; i < set.n; i += st) if (order.indexOf(i) < 0) order.push(i); });
      load(0).then(function () { if (mine !== frames) return; shown = target; last = -1; paint(shown); for (var k = 0; k < 6; k++) (function next() { if (mine !== frames) return; var i = order.shift(); if (i !== undefined) load(i).then(next); })(); });
    }
    start();
    portrait.addEventListener('change', function () { set = pick(); frames = []; last = -1; start(); });
    addEventListener('scroll', read, { passive: true }); addEventListener('resize', function () { size(); read(); });
    size(); read(); paint(target);
  }

  /* Films: play only while visible, never on reduced motion or data saver */
  $$('video[data-src]').forEach(function (v) {
    if (still || (navigator.connection && navigator.connection.saveData)) return;
    v.addEventListener('playing', function () { v.classList.add('live'); }); // stays hidden if the phone blocks autoplay
    new IntersectionObserver(function (e) {
      if (e[0].isIntersecting) { if (!v.src) v.src = matchMedia('(max-width:900px)').matches ? v.dataset.src.replace('.mp4', '-m.mp4') : v.dataset.src; var p = v.play(); if (p) p.catch(function () {}); } else if (v.src) v.pause();
    }, { rootMargin: '200px' }).observe(v);
  });

  /* Material strip */
  $$('.strip a').forEach(function (a, i, all) {
    function on() { all.forEach(function (b) { b.classList.toggle('on', a === b); }); }
    a.addEventListener('mouseenter', on); a.addEventListener('focus', on);
  });

  /* Phone action bar: appears once the page's own opening buttons have scrolled away */
  var dock = $('.dock');
  if (dock) {
    var first = $('.seq,.film.top'), typing = false;
    var readDock = function () { var on = !typing && first.getBoundingClientRect().bottom < innerHeight * .4; dock.classList.toggle('show', on); };
    addEventListener('scroll', readDock, { passive: true }); readDock();
    doc.addEventListener('focusin', function (e) { typing = e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea'); readDock(); });
    doc.addEventListener('focusout', function () { typing = false; readDock(); });
  }

  /* Load trail */
  var trail = $$('.steps li');
  if (trail.length) {
    var media = $$('.trail-media > *');
    var show = function (n) {
      trail.forEach(function (li, i) { li.classList.toggle('on', i === n); });
      media.forEach(function (m) { m.classList.toggle('on', m.id === trail[n].dataset.show); });
    };
    var stacked = matchMedia('(max-width:900px) and (min-height:501px)');
    var readTrail = function () {
      var line = stacked.matches ? $('.trail-media').getBoundingClientRect().bottom + 70 : innerHeight * .5, n = 0;
      trail.forEach(function (li, i) { if (li.getBoundingClientRect().top < line) n = i; });
      show(n);
    };
    addEventListener('scroll', readTrail, { passive: true }); readTrail();
  }

  /* Load checker */
  var ck = $('.checker');
  if (ck) {
    var pages = $$('.ck', ck);
    var go = function (n) { pages.forEach(function (p, i) { p.classList.toggle('on', i === n); }); $$('.status', ck).forEach(function (s) { s.textContent = ''; }); var h = $('h3', pages[n]); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } if (ck.getBoundingClientRect().top < 0) ck.scrollIntoView({ block: 'start' }); };
    var picked = function () { return $$('[name=ck_mat]:checked', ck).map(function (i) { return i.value; }); };
    var ans = function (n) { var r = $('[name=' + n + ']:checked', ck); return r && r.value; };
    var Q = { ck_asb: 'asbestos', ck_rpw: 'reportable priority waste', ck_wass: 'waste acid sulphate soil' };
    var SOIL = ['Fill soil', 'Soil with rock or vegetation'];
    ck.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-to2')) {
        if (!picked().length) { $('.status', pages[0]).textContent = 'Pick at least one.'; return; }
        go(1);
      } else if (b.hasAttribute('data-to3')) {
        var miss = ['ck_asb', 'ck_rpw', 'ck_wass', 'ck_mix', 'ck_heavy'].filter(function (n) { return !ans(n); });
        if (miss.length) { $('.status', pages[1]).textContent = 'Answer every question.'; return; }
        $('[data-verdict]', ck).innerHTML = verdict(); go(2);
      } else if (b.hasAttribute('data-back')) go(0);
      else if (b.hasAttribute('data-again')) { $$('input', ck).forEach(function (i) { i.checked = false; }); go(0); }
    });
    var verdict = function () {
      var m = picked(), other = m.indexOf('other') > -1, ok = m.filter(function (x) { return x !== 'other'; });
      var yes = Object.keys(Q).filter(function (k) { return ans(k) === 'Yes'; }), un = Object.keys(Q).filter(function (k) { return ans(k) === 'Not sure'; });
      var call = '<a class="btn" href="tel:+61464000999">Call 0464 000 999</a>';
      function box(c, h, p, a) { return '<div class="verdict ' + c + '"><h3>' + h + '</h3>' + p + '</div><div class="acts">' + a + '</div>'; }
      if (yes.length) return box('no', 'We can’t take this load', '<p>Nunjara can’t accept material containing ' + yes.map(function (k) { return Q[k]; }).join(' or ') + '. It needs to go to a facility licensed for it.</p>', '<a class="btn line" href="contact.html">Contact us</a>');
      if (!ok.length) return box('no', 'That’s not one of our materials', '<p>We take clean fill, green waste, timber, and bricks, concrete and rubble. General rubbish needs to go to a transfer station or landfill.</p>', '<a class="btn line" href="what-we-take.html">See what we take</a>');
      var notes = [];
      if (ans('ck_heavy') === 'No') notes.push('The site takes heavy vehicles only. Utes, cars and light trailers can’t come in.');
      if (un.length) notes.push('Get a waste classification before booking. You weren’t sure about ' + un.map(function (k) { return Q[k]; }).join(' or ') + '.');
      if (ans('ck_mix') !== 'No' || other) notes.push('Sort the general rubbish out first. Mixed skip loads can’t be tipped here.');
      if (notes.length) return box('', 'Not yet. Sort this first', '<ul>' + notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul><p>Not sure how? Talk to us before you load the truck.</p>', call + '<a class="btn line" href="contact.html">Send an enquiry</a>');
      var soil = ok.filter(function (x) { return SOIL.indexOf(x) > -1; }), rest = ok.filter(function (x) { return SOIL.indexOf(x) < 0; });
      var p = new URLSearchParams({ type: soil.length ? 'soil' : 'load', m: (soil.length ? soil : rest).join('|') });
      var txt = '<p>' + esc(ok.join(', ')) + ': this is the kind of load we take, subject to inspection at the weighbridge.</p>';
      if (soil.length && rest.length) txt += '<p>Soil needs a signed declaration. Book the ' + esc(rest.join(' and ').toLowerCase()) + ' as a separate load.</p>';
      var a = '<a class="btn" href="book.html?' + p + '">' + (soil.length ? 'Declare this soil' : 'Book this load') + '</a>';
      if (soil.length && rest.length) a += '<a class="btn line" href="book.html?' + new URLSearchParams({ type: 'load', m: rest.join('|') }) + '">Book the other load</a>';
      return box('yes', 'Yes, this looks like one for us', txt, a);
    };
  }

  /* Soil volume calculator */
  var calc = $('.calc');
  if (calc) {
    var area = $('#c-area'), depth = $('#c-depth');
    var sum = function () {
      var a = Math.max(0, parseFloat(area.value) || 0), v = a * depth.value / 1000, t = v >= 100 ? Math.round(v) : Math.round(v * 10) / 10;
      $('#c-depth-out').textContent = depth.value + ' mm';
      $('#c-vol').textContent = t.toLocaleString('en-AU');
      calc.style.setProperty('--h', clamp(18 + depth.value / 300 * 82, 18, 100) + '%');
      $('#c-use').href = 'contact.html?' + new URLSearchParams({ topic: 'soil', qty: t + ' m³ (' + a + ' m² at ' + depth.value + ' mm)' });
    };
    area.addEventListener('input', sum); depth.addEventListener('input', sum); sum();
  }

  /* Forms */
  function bads(scope) {
    var first = null;
    $$('.bad-f,.yn.err', scope).forEach(function (n) { n.classList.remove('bad-f', 'err'); });
    $$('[required]', scope).forEach(function (el) {
      if (el.disabled) return; var ok = true, mark = el;
      if (el.type === 'radio') { ok = !!$('input[name="' + el.name + '"]:checked', scope); mark = el.closest('.yn'); if (!ok) mark.classList.add('err'); }
      else if (el.type === 'checkbox') { ok = el.checked; mark = el.closest('.confirm'); if (!ok) mark.classList.add('bad-f'); }
      else { ok = el.checkValidity() && el.value.trim() !== ''; if (!ok) el.classList.add('bad-f'); }
      el.setAttribute('aria-invalid', !ok); if (!ok && !first) first = el;
    });
    $$('[data-one]', scope).forEach(function (g) { if (!$('input:checked', g)) { $$('.opt', g).forEach(function (o) { o.classList.add('bad-f'); }); first = first || $('input', g); } });
    return first;
  }
  function say(el, t, bad) { el.textContent = t; el.className = 'status' + (bad ? ' bad' : ''); }
  function see(el) { el.focus({ preventScroll: true }); (el.closest('.fld,.yn,.confirm,.opts') || el).scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); }
  function send(form) {
    if (PREVIEW) return new Promise(function (r) { setTimeout(function () { r({ reference: null }); }, 500); });
    return fetch(form.getAttribute('action'), { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); }).then(function (d) { if (!d.ok) throw new Error(d.error || 'failed'); return d; });
  }
  function finish(form, data) {
    var d = $('#' + form.dataset.done); form.hidden = true; d.classList.add('show');
    $('.ref', d).textContent = data.reference ? 'Reference ' + data.reference : 'Preview only. The form is complete and valid, but nothing was sent.';
    var h = $('h2', d); h.tabIndex = -1; h.focus({ preventScroll: true }); d.scrollIntoView({ block: 'center' });
  }
  var FAIL = 'It didn’t send. Try again, or call 0464 000 999.';
  $$('form[data-simple]').forEach(function (f) {
    var st = $('.status', f), btn = $('button[type=submit]', f);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var b = bads(f);
      if (b) { say(st, 'Fill in the marked fields.', true); see(b); return; }
      btn.disabled = true; say(st, 'Sending…');
      send(f).then(function (d) { finish(f, d); }).catch(function () { btn.disabled = false; say(st, FAIL, true); });
    });
  });
  $$('input[type=date][data-future]').forEach(function (i) { i.min = today(); });
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  /* Contact: pre-select the topic from the link that was followed */
  var topic = $('#e-intent');
  if (topic) {
    var T = { soil: 'Buy screened soil or other product', hire: 'Hire crushing or screening for a project', load: 'Tip a load' };
    if (T[qs.get('topic')]) topic.value = T[qs.get('topic')];
    if (qs.get('qty')) $('#e-qty').value = qs.get('qty');
    if (qs.get('product')) $('#e-msg').value = 'Product: ' + qs.get('product') + '\n';
    if (qs.has('topic') && !location.hash) setTimeout(function () { $('#enquiry').scrollIntoView(); }, 60);
  }

  /* Booking page: soil declaration or load booking */
  var tabs = $$('.tabs a');
  if (tabs.length) {
    var openTab = function (id) {
      tabs.forEach(function (t) { var on = t.hash === '#' + id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(t.hash).hidden = !on; });
      if (id === 'soil') dispatchEvent(new Event('sigsize'));
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function (e) { e.preventDefault(); openTab(t.hash.slice(1)); history.replaceState(null, '', t.hash); });
      t.addEventListener('keydown', function (e) { if (/Arrow(Left|Right)/.test(e.key)) { var n = tabs[1 - i]; n.click(); n.focus(); } if (e.key === ' ') { e.preventDefault(); t.click(); } });
    });
    var want = qs.get('type') || location.hash.slice(1);
    openTab(want === 'load' ? 'load' : 'soil');
    addEventListener('hashchange', function () { var h = location.hash.slice(1); if (h === 'soil' || h === 'load') { openTab(h); $('.tabs').scrollIntoView(); } });
    var pre = (qs.get('m') || '').split('|');
    $$('#load input[name="materials[]"]').forEach(function (c) { if (pre.indexOf(c.value) > -1) c.checked = true; });
    if (want) setTimeout(function () { $('.tabs').scrollIntoView(); }, 60);
  }

  /* Soil declaration, six steps */
  var wiz = $('.wiz');
  if (wiz) {
    var KEY = 'nunjara-declaration-v1', sets = $$('fieldset', wiz), bar = $('.bar'), at = 0, far = 0;
    var back = $('[data-back]', wiz), next = $('[data-next]', wiz), sub = $('[type=submit]', wiz), st = $('.wiz-nav .status', wiz), cv = $('.sig canvas'), pad;
    var HARD = ['reportable_priority_waste', 'contains_asbestos', 'acid_sulphate_soil'];
    sets.forEach(function (s, i) { var li = doc.createElement('li'), b = doc.createElement('button'); b.type = 'button'; b.textContent = s.dataset.name; b.onclick = function () { if (i <= far) step(i); }; li.appendChild(b); bar.appendChild(li); });
    var count = doc.createElement('p'); count.className = 'step-n'; count.setAttribute('aria-hidden', 'true'); bar.after(count);
    pad = new window.SignaturePad(cv, { penColor: '#2b1a0e' });
    var fit = function () {
      if (!cv.offsetWidth) return; var r = Math.max(devicePixelRatio || 1, 1), d = pad.toData();
      if (cv.width === Math.round(cv.offsetWidth * r)) return;
      cv.width = Math.round(cv.offsetWidth * r); cv.height = Math.round(cv.offsetHeight * r); cv.getContext('2d').scale(r, r); pad.clear(); if (d.length) pad.fromData(d);
    };
    addEventListener('resize', fit); addEventListener('sigsize', fit);
    pad.addEventListener('beginStroke', function () { $('.sig').classList.remove('bad-f'); say(st, ''); });
    $('#sig-clear').onclick = function () { pad.clear(); };
    var step = function (i, quiet) {
      at = i; far = Math.max(far, i);
      sets.forEach(function (s, k) { s.classList.toggle('on', k === i); });
      $$('li', bar).forEach(function (li, k) { li.className = k === i ? 'now' : k <= far ? 'past' : ''; $('button', li).disabled = k > far; if (k === i) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
      count.textContent = 'Step ' + (i + 1) + ' of ' + sets.length + ': ' + sets[i].dataset.name;
      back.hidden = !i; next.hidden = i === sets.length - 1; sub.hidden = !next.hidden; say(st, '');
      if (sets[i].contains(cv)) fit();
      if (sets[i].hasAttribute('data-review')) review();
      if (!quiet) { bar.scrollIntoView({ block: 'start' }); var l = $('legend', sets[i]); l.tabIndex = -1; l.focus({ preventScroll: true }); }
    };
    var hard = function () {
      var hit = HARD.filter(function (n) { var r = $('[name=' + n + ']:checked', wiz); var y = r && r.value === 'Yes'; $('[name=' + n + ']', wiz).closest('.yn').classList.toggle('stop', !!y); return y; });
      $('.stopbox').classList.toggle('show', hit.length > 0); return hit.length;
    };
    var valid = function (i) {
      var s = sets[i], b = bads(s), a = $('[name=start_date]', s), z = $('[name=end_date]', s);
      if (!b && a && z.value < a.value) { z.classList.add('bad-f'); say(st, 'The end date is before the start date.', true); see(z); return false; }
      if (!b && $('[name=contains_asbestos]', s) && hard()) { say(st, 'We can’t accept this material.', true); return false; }
      if (!b && s.contains(cv) && pad.isEmpty()) { $('.sig').classList.add('bad-f'); say(st, 'Sign in the box.', true); return false; }
      if (b) { say(st, 'Fill in the marked fields.', true); see(b); return false; }
      return true;
    };
    next.onclick = function () { if (valid(at)) { save(); step(at + 1); } };
    back.onclick = function () { step(at - 1); };
    var fields = function (r) { return $$('input,select,textarea', r || wiz).filter(function (e) { return e.name && e.name !== 'website' && e.type !== 'hidden'; }); };
    var save = function () { if (wiz.hidden) return; var d = {}; fields().forEach(function (e) { d[e.type === 'radio' || e.type === 'checkbox' ? e.id : e.name] = e.type === 'radio' || e.type === 'checkbox' ? e.checked : e.value; }); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (x) {} };
    var restore = function () { var d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (x) {} if (!d) return false; fields().forEach(function (e) { if (e.type === 'radio' || e.type === 'checkbox') e.checked = !!d[e.id]; else if (d[e.name]) e.value = d[e.name]; }); return Object.keys(d).some(function (k) { return k !== 'sig_date' && d[k]; }); };
    var wipe = function () { try { localStorage.removeItem(KEY); } catch (x) {} };
    wiz.addEventListener('change', function () { hard(); save(); }); wiz.addEventListener('input', save);
    var review = function () {
      $('.rev').innerHTML = sets.slice(0, -1).map(function (s, i) {
        var seen = {}, rows = fields(s).map(function (e) {
          if (e.name.indexOf('mat_') === 0) { if (seen.mat) return ''; seen.mat = 1; return row('Material', $$('[name^=mat_]:checked', s).map(function (c) { return c.dataset.label; }).join(', ')); }
          if (seen[e.name]) return ''; seen[e.name] = 1;
          if (e.type === 'radio') { var c = $('[name=' + e.name + ']:checked', s); return row(e.closest('.yn').dataset.q, c && c.value); }
          if (e.type === 'checkbox') return row('Declaration', e.checked ? 'Agreed' : 'Not agreed');
          return row($('label[for="' + e.id + '"]', wiz).firstChild.textContent, e.type === 'date' ? e.value.split('-').reverse().join('/') : e.value);
        }).join('');
        if (s.contains(cv)) rows += '<dt>Signature</dt><dd><img alt="Your signature" style="max-height:70px" src="' + cv.toDataURL() + '"></dd>';
        return '<h3>' + s.dataset.name + ' <button type="button" class="text-btn no-print" data-edit="' + i + '">Edit</button></h3><dl>' + rows + '</dl>';
      }).join('');
      function row(k, v) { return '<dt>' + esc(k.trim()) + '</dt><dd>' + esc(v || 'Not given') + '</dd>'; }
    };
    $('.rev').onclick = function (e) { var b = e.target.closest('[data-edit]'); if (b) step(+b.dataset.edit); };
    var had = restore();
    if (had) $('.saved').classList.add('show');
    $('[data-fresh]').onclick = function () { wipe(); wiz.reset(); pad.clear(); $('.saved').classList.remove('show'); $('[name=sig_date]', wiz).value = today(); hard(); far = 0; step(0); };
    if (qs.get('type') === 'soil') { var mm = qs.get('m') || ''; if (mm.indexOf('Fill soil') > -1) $('#mat_fill_soil').checked = true; }
    if (!$('[name=sig_date]', wiz).value) $('[name=sig_date]', wiz).value = today();
    step(0, true);
    wiz.addEventListener('submit', function (e) {
      e.preventDefault();
      if (at < sets.length - 1) { next.click(); return; } // the keyboard's Go key moves on a step
      for (var i = 0; i < sets.length - 1; i++) { if (!valid(i)) { step(i); valid(i); return; } }
      sub.disabled = true; say(st, 'Submitting…'); $('[name=sig_image]', wiz).value = cv.toDataURL('image/png');
      send(wiz).then(function (d) { review(); wipe(); $('.saved').classList.remove('show'); bar.hidden = count.hidden = true; finish(wiz, d); }).catch(function () { sub.disabled = false; say(st, FAIL, true); });
    });
    $('[data-print]').onclick = function () {
      wiz.hidden = false; wiz.classList.add('all'); doc.body.classList.add('printing'); print();
      wiz.hidden = true; wiz.classList.remove('all'); doc.body.classList.remove('printing');
    };
  }
})();

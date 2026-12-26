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
    var first = $('.seq,.film.top,.slabs'), typing = false;
    var readDock = function () { var on = !typing && first.getBoundingClientRect().bottom < innerHeight * .4; dock.classList.toggle('show', on); };
    addEventListener('scroll', readDock, { passive: true }); readDock();
    doc.addEventListener('focusin', function (e) { typing = e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea'); readDock(); });
    doc.addEventListener('focusout', function () { typing = false; readDock(); });
  }

  /* Load trail: the picture follows the step and the docket fills in as the load moves through */
  function follow(items, line, show) {
    var now = -1;
    var read = function () { var y = line(), n = 0; items.forEach(function (el, i) { if (el.getBoundingClientRect().top < y) n = i; }); if (n !== now) show(now = n); };
    addEventListener('scroll', read, { passive: true }); addEventListener('resize', read); read();
  }
  var stacked = matchMedia('(max-width:900px) and (min-height:501px)');
  var trail = $$('.steps li');
  if (trail.length) {
    var media = $$('.trail-media > figure'), dk = $('.dk');
    follow(trail, function () { return stacked.matches ? $('.trail-media').getBoundingClientRect().bottom + 120 : innerHeight * .55; }, function (n) {
      trail.forEach(function (li, i) { li.classList.toggle('on', i === n); });
      media.forEach(function (m) { m.classList.toggle('on', m.id === trail[n].dataset.show); });
      $$('[data-s]', dk).forEach(function (d) { d.classList.toggle('done', +d.dataset.s <= n); d.classList.toggle('now', +d.dataset.s === n); });
      dk.classList.toggle('locked', n === trail.length - 1); $('.mapzoom').classList.toggle('in', n >= 3);
    });
  }

  /* Plant hire: the photo moves to the machine being described */
  var plant = $$('.plant .services > div');
  if (plant.length) follow(plant, function () { return stacked.matches ? $('.plant-pic').getBoundingClientRect().bottom + 90 : innerHeight * .55; }, function (n) {
    plant.forEach(function (d, i) { d.classList.toggle('on', i === n); });
    var d = plant[n].dataset; $$('.plant-pic img').forEach(function (im) { var on = im.classList.contains('p-' + d.p); im.classList.toggle('on', on); if (on) { im.style.transformOrigin = d.o; im.style.transform = 'scale(' + d.z + ')'; } });
  });

  /* Load to product: a steel screen passes through the photo. Raw material above it, finished product below. */
  var turn = $('.turn-track');
  if (turn && !still) (function () {
    var tstage = $('.turn-stage'), tp = $$('.turn-pair', turn), off = doc.createElement('canvas'), gl = off.getContext('webgl', { alpha: false, antialias: false });
    // Drawn off screen, then copied to a plain canvas: some browsers clip a live WebGL layer under a sticky header
    var cvs = doc.createElement('canvas'), c2 = cvs.getContext('2d', { alpha: false });
    if (!gl) return;
    var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    var FS = [
      'precision highp float;uniform sampler2D A,B;uniform vec2 R,IA,IB;uniform float L,M;',
      'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
      'float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(vec2(i,7.)),h(vec2(i+1.,7.)),f);}',
      'vec2 cov(vec2 p,vec2 I){float s=max(R.x/I.x,R.y/I.y);return (p-R*.5)/(I*s)+.5;}',
      'vec3 ta(vec2 p){return texture2D(A,cov(p,IA)).rgb;}vec3 tb(vec2 p){return texture2D(B,cov(p,IB)).rgb;}',
      'void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);float U=min(R.y,R.x*1.6);float ln=L;',
      // dropping in a new load: a ragged edge of lumps instead of steel
      ' if(M<.5)ln+=(n1(p.x/U*9.)+.5*n1(p.x/U*31.)-.75)*U*.12;',
      ' float d=(p.y-ln)/U;vec3 c;',
      ' if(d<0.){c=ta(p);c*=mix(.72,1.,smoothstep(0.,.16,-d));}else{',
      '  c=tb(p)*mix(.3,1.,smoothstep(0.,.42,d));',
      '  for(int k=0;k<3;k++){float s=U*(k==0?.030:k==1?.018:.011),rng=k==0?.13:k==1?.3:.52;float fk=float(k);',
      '   vec2 q=vec2(p.x+fk*13.,p.y-L*(1.6+fk*.35));q.y+=h(vec2(floor(q.x/s),fk))*s*9.;vec2 g=floor(q/s);float r=h(g+fk*17.);',
      '   vec2 o=vec2(h(g+3.1),h(g+9.7))*.44+.28;float rad=(.16+.26*h(g+5.3))*(1.-.35*fk/2.);',
      '   vec2 e=q/s-g-o;float ang=h(g+1.9)*3.14;e=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*e;e.y*=1.35;',
      '   float keep=step(pow(clamp(d/rng,0.,1.),.55),r)*step(d,rng);float m=keep*smoothstep(rad,rad*.72,length(e));',
      '   vec2 src=vec2((g.x+o.x)*s-fk*13.,ln-U*(.04+.2*h(g+21.)))+e*s*.9;c=mix(c,ta(src)*(1.08-e.y/rad*.45),m);}}',
      // the screen deck seen side-on: round wires with one wire weaving between them
      ' if(M>.5){float w=U*.062,x=p.x/w,y=(p.y-L)/w;c*=mix(1.,.45,smoothstep(1.1,.0,abs(y-.25)));',
      '  float wy=cos(3.14159*x)*.3,sl=-sin(3.14159*x)*.94;float dw=(y-wy)/sqrt(1.+sl*sl);float fx=fract(x+.5)-.5;float dc=length(vec2(fx,y));',
      '  vec3 st=vec3(.62,.50,.39);float tw=.115;if(abs(dw)<tw){float z=sqrt(1.-dw*dw/(tw*tw));c=st*(.16+.55*z+.75*pow(max(0.,z*.8-dw/tw*.6),6.));}',
      '  if(dc<.185){float z=sqrt(1.-dc*dc/.0343);c=st*(.12+.42*z+.85*pow(max(0.,dot(vec3(fx,y,0.)/.185,vec3(-.35,-.62,0.))+z*.7),7.));}}',
      ' float v=smoothstep(1.,.35,length((p/R-.5)*vec2(1.1,1.2)));gl_FragColor=vec4(c*mix(.52,.86,v),1.);}'].join('\n');
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    var pr, un = {};
    try {
      pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      ['A', 'B', 'R', 'IA', 'IB', 'L', 'M'].forEach(function (k) { un[k] = gl.getUniformLocation(pr, k); });
    } catch (x) { return; }
    var N = tp.length, px = matchMedia('(max-width:820px),(max-height:500px)').matches ? 800 : 1120, raf2 = 0, ready = false;
    function tex(name) {
      return new Promise(function (ok, no) {
        var im = new Image(); im.onerror = no; im.onload = function () {
          try {
            var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
            [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
            ok({ t: t, w: im.naturalWidth, h: im.naturalHeight });
          } catch (x) { no(x); }
        };
        im.src = 'assets/img/' + name + '-' + px + '.webp';
      });
    }
    function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
    var sets = [];
    function draw2() {
      raf2 = 0; if (!ready) return;
      var H = tstage.offsetHeight, W = tstage.clientWidth, box = turn.getBoundingClientRect();
      if (box.bottom < -50 || box.top > innerHeight + 50) return;
      var r = Math.min(devicePixelRatio || 1, 1.5), cw = Math.round(W * r), ch = Math.round(H * r);
      if (cvs.width !== cw || cvs.height !== ch) { off.width = cvs.width = cw; off.height = cvs.height = ch; gl.viewport(0, 0, cw, ch); }
      var g = clamp(-box.top / (turn.offsetHeight - H), 0, 1) * (N - .22), i = Math.min(N - 1, Math.floor(g)), t = g - i;
      var over = .09, l, up = 1, a = i, z = i; // l runs from below the frame (all raw) to above it (all product)
      if (t < .78 || i === N - 1) l = 1 + over - ease((t - .1) / .5) * (1 + 2 * over);
      else { up = 0; a = i + 1; l = -over + ease((t - .78) / .22) * (1 + 2 * over); }
      var y = l * H;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sets[a][0].t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sets[z][1].t);
      gl.uniform1i(un.A, 0); gl.uniform1i(un.B, 1); gl.uniform2f(un.R, cw, ch); gl.uniform2f(un.IA, sets[a][0].w, sets[a][0].h); gl.uniform2f(un.IB, sets[z][1].w, sets[z][1].h);
      gl.uniform1f(un.L, y * r); gl.uniform1f(un.M, up); gl.drawArrays(gl.TRIANGLES, 0, 3); c2.drawImage(off, 0, 0);
      tp.forEach(function (p, k) {
        $('.t-in', p).style.clipPath = k === a ? 'inset(0 0 ' + Math.max(0, H - y) + 'px 0)' : 'inset(0 0 100% 0)';
        $('.t-out', p).style.clipPath = k === z ? 'inset(' + Math.max(0, y) + 'px 0 0 0)' : 'inset(100% 0 0 0)';
        p.classList.toggle('act', k === z && l < .45);
      });
    }
    function ask() { if (!raf2) raf2 = requestAnimationFrame(draw2); }
    new IntersectionObserver(function (e, ob) {
      if (!e[0].isIntersecting) return; ob.disconnect();
      Promise.all(tp.map(function (p) { return Promise.all([tex(p.dataset.in), tex(p.dataset.out)]); })).then(function (s) {
        // Switch before the reader arrives, and hold their place if they're already past it
        var after = turn.getBoundingClientRect().bottom < 0, h0 = root.scrollHeight;
        sets = s; ready = true; tstage.insertBefore(cvs, tstage.firstChild); turn.classList.add('on'); turn.style.setProperty('--n', N);
        if (after) scrollBy({ top: root.scrollHeight - h0, behavior: 'instant' });
        draw2(); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
      }).catch(function () {}); // the plain before-and-after pictures stay
    }, { rootMargin: '250% 0px' }).observe(turn);
    off.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; turn.classList.remove('on'); cvs.remove(); tp.forEach(function (p) { $('.t-in', p).style.clipPath = $('.t-out', p).style.clipPath = ''; }); });
  })();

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
      var call = '<a class="btn" href="tel:+61464000999">Call 0464 000 999</a><a class="btn line" href="tel:+61418524602">Call 0418 524 602</a>';
      function box(c, h, p, a) { return '<div class="verdict ' + c + '"><h3>' + h + '</h3>' + p + '</div><div class="acts">' + a + '</div>'; }
      if (yes.length) return box('no', 'We can’t take this load', '<p>Nunjara can’t accept material containing ' + yes.map(function (k) { return Q[k]; }).join(' or ') + '. It needs to go to a facility licensed for it.</p>', '<a class="btn line" href="contact.html">Contact us</a>');
      if (!ok.length) return box('no', 'That’s not one of our materials', '<p>We take clean fill, green waste, timber, and bricks, concrete and rubble. General rubbish needs to go to a transfer station or landfill.</p>', '<a class="btn line" href="what-we-take.html">See what we take</a>');
      var notes = [];
      if (ans('ck_heavy') === 'No') notes.push('The site takes heavy vehicles only. Utes, cars and light trailers can’t come in.');
      if (un.length) notes.push('Get a waste classification before booking. You weren’t sure about ' + un.map(function (k) { return Q[k]; }).join(' or ') + '.');
      if (ans('ck_mix') !== 'No' || other) notes.push('Sort the general rubbish out first. Mixed skip loads can’t be tipped here.');
      if (notes.length) return box('', 'Not yet. Sort this first', '<ul>' + notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul><p>Not sure how? Talk to us before you load the truck.</p>', call + '<a class="btn line" href="contact.html">Send an enquiry</a>');
      var soil = ok.filter(function (x) { return SOIL.indexOf(x) > -1; }), rest = ok.filter(function (x) { return SOIL.indexOf(x) < 0; });
      var link = function (type, m) { return 'book.html?' + new URLSearchParams({ type: type, m: m }); };
      var many = rest.length + (soil.length ? 1 : 0) > 1, names = ok.map(function (x) { return x.toLowerCase(); }), last = names.pop(), txt = '<p>We take ' + esc((names.length ? names.join(', ') + ' and ' : '') + last) + ', subject to inspection at the weighbridge.</p>';
      if (many) txt += '<p>Keep each material in its own load, and book each one as a separate load.</p>';
      if (soil.length) txt += '<p>Soil needs a signed declaration first.</p>';
      var a = soil.length ? '<a class="btn" href="' + link('soil', soil.join('|')) + '">Declare this soil</a>' : '';
      rest.forEach(function (m, i) { a += '<a class="btn' + (soil.length || i ? ' line' : '') + '" href="' + link('load', m) + '">Book ' + (many ? esc(m === 'Bricks, concrete and rubble' ? 'rubble' : m.toLowerCase()) : 'this load') + '</a>'; });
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
      var side = Math.sqrt(a), w = clamp(70 + Math.log(1 + a) * 21, 70, 270);
      calc.style.setProperty('--w', w + 'px'); calc.style.setProperty('--h', (8 + depth.value / 300 * 92) + 'px');
      $('#c-side').textContent = a ? 'About ' + (side >= 10 ? Math.round(side) : Math.round(side * 10) / 10) + ' m by ' + (side >= 10 ? Math.round(side) : Math.round(side * 10) / 10) + ' m if it’s square' : '';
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
  var FAIL = 'It didn’t send. Try again, or call 0464 000 999 or 0418 524 602.';
  /* Booking: the site is shut on Sundays and Saturday afternoons */
  var day = $('#l-date'), slot = $('#l-time');
  function hours() {
    var d = day.value ? new Date(day.value + 'T12:00').getDay() : -1;
    day.setCustomValidity(d === 0 ? 'We’re closed on Sundays. Pick another day.' : '');
    slot.setCustomValidity(d === 6 && /^Afternoon/.test(slot.value) ? 'We close at 12pm on Saturdays. Pick a morning or a weekday.' : '');
  }
  if (day) [day, slot].forEach(function (e) { e.addEventListener('change', hours); });
  /* Site rules: share sheet on phones, copied link elsewhere */
  var share = $('[data-share]');
  if (share) share.addEventListener('click', function () {
    var url = location.href.split(/[?#]/)[0] + '#rules', note = $('[data-share-note]');
    var copy = function () { return navigator.clipboard.writeText(url).then(function () { note.textContent = 'Link copied. Paste it into a message to your driver.'; }); };
    var show = function () { note.textContent = 'Copy this link: ' + url; };
    if (navigator.share && matchMedia('(pointer:coarse)').matches) navigator.share({ title: 'Nunjara Recycling site rules', url: url }).catch(function () {});
    else if (navigator.clipboard) copy().catch(show); else show();
  });
  $$('form[data-simple]').forEach(function (f) {
    var st = $('.status', f), btn = $('button[type=submit]', f);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var b = bads(f);
      if (b) { say(st, b.validity.customError ? b.validationMessage : 'Fill in the marked fields.', true); see(b); return; }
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

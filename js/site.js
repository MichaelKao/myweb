/* 瓦比艾 vibeaico — site behaviour.
   Rule: nothing here is needed to SEE content. Motion is scrubbed by scroll position (deterministic),
   so fast wheel scrolling can never land on a half-revealed, blank section. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mqDesk = matchMedia('(min-width: 901px)');
  var mqHover = matchMedia('(hover: hover) and (pointer: fine)');
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };

  /* ---------- video: lazy sources, play only while visible, one at a time per viewport ---------- */
  function setSources(v) {
    if (v.dataset.loaded) return;
    var base = v.dataset.src;
    if (v.dataset.srcM && !mqDesk.matches) { base = v.dataset.srcM; if (v.dataset.posterM) { v.poster = v.dataset.posterM; var vp = v.previousElementSibling; if (vp && vp.classList.contains('vp')) vp.src = v.dataset.posterM; } }
    v.addEventListener('playing', function () { v.classList.add('playing'); });
    if (!base) return;
    v.dataset.loaded = '1';
    if (!v.poster && v.dataset.poster) v.poster = v.dataset.poster;
    [['webm', 'video/webm'], ['mp4', 'video/mp4']].forEach(function (t) {
      var s = d.createElement('source'); s.src = base + '.' + t[0]; s.type = t[1]; v.appendChild(s);
    });
    v.preload = 'auto';
    v.load();
  }
  function tryPlay(v) { if (reduce) return; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  var vids = $$('video[data-src]');
  if ('IntersectionObserver' in window) {
    var near = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { setSources(e.target); near.unobserve(e.target); } });
    }, { rootMargin: '900px 0px' });
    var vis = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting && e.intersectionRatio >= 0.3) { setSources(v); tryPlay(v); }
        else if (!v.paused) v.pause();
      });
    }, { threshold: [0, 0.3, 0.6] });
    vids.forEach(function (v) { near.observe(v); vis.observe(v); });
  } else { vids.forEach(setSources); }

  /* ---------- header: colour follows the section under it; progress counter ---------- */
  var top = $('#top'), prog = $('[data-progress]');
  var zones = $$('.f3, .f5, .film').map(function (el) { return [el, 'on-dark']; }).concat([[$('#contact'), 'on-red']]);
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = 32, mode = '';
      for (var i = 0; i < zones.length; i++) { var r = zones[i][0].getBoundingClientRect(); if (r.top <= y && r.bottom > y) { mode = zones[i][1]; break; } }
      top.classList.toggle('on-dark', mode === 'on-dark');
      top.classList.toggle('on-red', mode === 'on-red');
      var max = root.scrollHeight - innerHeight;
      if (prog) prog.textContent = String(Math.round(Math.min(1, scrollY / (max || 1)) * 100)).padStart(3, '0');
      heroWeights();
    });
  }
  addEventListener('scroll', onScroll, { passive: true });

  /* ---------- hero: variable weight reacts to scroll and (desktop) the pointer ---------- */
  var glyphs = $$('.hz-c i'), hero = $('#hero'), px = -1e4, py = -1e4;
  function heroWeights() {
    if (reduce || !glyphs.length) return;
    var hr = hero.getBoundingClientRect();
    if (hr.bottom < 0) return;
    var s = Math.min(1, Math.max(0, -hr.top / (hr.height * 0.8)));
    glyphs.forEach(function (g) {
      var r = g.getBoundingClientRect();
      var dist = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
      var near = Math.max(0, 1 - dist / 180);
      var w = 900 - s * 500 - near * 400;
      g.style.setProperty('--w', Math.max(400, Math.round(w)));
    });
  }
  // latin line set to the exact visible width of the CJK block (one wordmark, not two stacked titles)
  var hz = $('.hz'), heIn = $('.he-in');
  function fitWordmark() {
    if (!hz || !heIn) return;
    // compare the visible ink of the glyphs, not the boxes: canvas TextMetrics gives the actual bounds
    var cj = $$('.hz-c i', hz), first = cj[0], last = cj[cj.length - 1];
    var cs = getComputedStyle(first), ls = getComputedStyle(heIn);
    var cv = fitWordmark.cv || (fitWordmark.cv = d.createElement('canvas').getContext('2d'));
    cv.font = '900 ' + cs.fontSize + ' VibeHero, "Noto Sans TC"';
    var m1 = cv.measureText(first.textContent), m2 = cv.measureText(last.textContent);
    var inkL = first.getBoundingClientRect().left - m1.actualBoundingBoxLeft;
    var inkR = last.getBoundingClientRect().left + m2.actualBoundingBoxRight;
    var fs = parseFloat(ls.fontSize);
    cv.font = '700 ' + fs + 'px "Space Grotesk"';
    if ('letterSpacing' in cv) cv.letterSpacing = ls.letterSpacing;
    var ml = cv.measureText(heIn.textContent);
    var latinInk = ml.actualBoundingBoxLeft + ml.actualBoundingBoxRight;
    // Safari's canvas has no letterSpacing: add the tracking by hand
    if (!('letterSpacing' in cv)) latinInk += (heIn.textContent.length - 1) * (parseFloat(ls.letterSpacing) || 0);
    if (!latinInk || inkR <= inkL) return;
    var nfs = fs * (inkR - inkL) / latinInk;
    heIn.style.setProperty('--he-fs', nfs.toFixed(2) + 'px');
    // align the latin ink's left edge with the CJK ink's left edge
    cv.font = '700 ' + nfs + 'px "Space Grotesk"';
    var ml2 = cv.measureText(heIn.textContent);
    var boxL = heIn.parentNode.getBoundingClientRect().left;
    heIn.style.marginLeft = ((inkL - boxL) - (-ml2.actualBoundingBoxLeft)).toFixed(2) + 'px';
  }
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitWordmark); else addEventListener('load', fitWordmark);
  // webfont CSS loads asynchronously: refit whenever more faces finish loading
  // CJK subsets keep arriving while the visitor scrolls; a full ScrollTrigger.refresh() each time
  // re-pins the stage mid-scroll (CLS 1+). Refresh only when the page height really changed, after scrolling stops.
  var fontH = 0, fontT = 0;
  if (d.fonts && d.fonts.addEventListener) d.fonts.addEventListener('loadingdone', function () {
    fitWordmark();
    clearTimeout(fontT);
    fontT = setTimeout(function () {
      var h = d.documentElement.scrollHeight;
      if (window.ScrollTrigger && Math.abs(h - fontH) > 2) { fontH = h; ScrollTrigger.refresh(true); }
    }, 250);
  });
  addEventListener('load', fitWordmark);
  var rsT = 0; addEventListener('resize', function () { clearTimeout(rsT); rsT = setTimeout(fitWordmark, 120); });
  if (!reduce && mqHover.matches) {
    hero.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; onScroll(); });
    hero.addEventListener('pointerleave', function () { px = py = -1e4; onScroll(); });
  }

  /* ---------- works wall: filters, only-live, first 24 then "show all" ---------- */
  var wall = $('[data-wall]'), tiles = $$('.tile'), fbtns = $$('.wall-sec .filters button');
  var liveOnly = $('[data-live-only]'), shown = $('[data-shown]'), more = $('[data-more]'), curF = 'all';
  var FIRST = 24;
  function applyWall() {
    var n = 0, lo = liveOnly && liveOnly.checked;
    tiles.forEach(function (t) {
      var ok = (curF === 'all' || t.dataset.cat === curF) && (!lo || t.dataset.live === '1');
      t.hidden = !ok; if (ok) n++;
    });
    fbtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.f === curF)); });
    if (shown) shown.textContent = n;
    var filtered = curF !== 'all' || lo;
    if (filtered) wall.classList.add('all');
    if (more) more.hidden = wall.classList.contains('all');
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }
  if (wall) {
    tiles.forEach(function (t, i) { if (i >= FIRST) t.classList.add('over'); });
    if (tiles.length > FIRST && more) more.hidden = false;
    fbtns.forEach(function (b) { b.addEventListener('click', function () { curF = b.dataset.f; applyWall(); }); });
    if (liveOnly) liveOnly.addEventListener('change', function () { applyWall(); if (window.__ahead) document.querySelectorAll('.t-img').forEach(function (im) { window.__ahead.observe(im); }); });
    if (more) more.addEventListener('click', function () { wall.classList.add('all'); more.hidden = true; if (window.ScrollTrigger) ScrollTrigger.refresh(); });
  }
  $$('[data-filter]').forEach(function (a) {
    a.addEventListener('click', function () {
      var map = { brand: 'brand', shop: 'shop', system: 'system' };
      curF = map[a.dataset.filter] || 'all'; applyWall();
    });
  });

  /* ---------- no grey boxes on fast scroll: once the page has loaded, fetch wall/reel covers ahead of time ---------- */
  function warm(list) { list.forEach(function (im) { if (im.loading === 'lazy') im.loading = 'eager'; }); }
  // fetch each image ~2.5 screens before it arrives (not everything at once: phones pay for bytes)
  if ('IntersectionObserver' in window) {
    var ahead = new IntersectionObserver(function (es) {
      es.forEach(function (x) { if (x.isIntersecting) { warm([x.target]); ahead.unobserve(x.target); } });
    }, { rootMargin: '0px 0px 2200px 0px' });
    window.__ahead = ahead;
    addEventListener('load', function () {
      // featured scenes, reel and products are short and always scrolled through: fetch them right after load
      // (fast wheel scrolling must never land on an empty frame); the 82-tile wall loads ahead of the scroll
      setTimeout(function () { warm($$('img[loading="lazy"]').filter(function (im) { return !im.closest('.wall'); })); }, 300);
      $$('.wall img[loading="lazy"]').forEach(function (im) { if (!im.closest('.tile.over')) ahead.observe(im); });
    });
    if (more) more.addEventListener('click', function () { $$('.tile.over .t-img').forEach(function (im) { ahead.observe(im); }); });
    fbtns.forEach(function (b) { b.addEventListener('click', function () { $$('.t-img').forEach(function (im) { ahead.observe(im); }); }); });
  }

  /* ---------- wall hover: long screenshot pans inside the frame (desktop only, loaded on demand) ---------- */
  if (!reduce && mqHover.matches) {
    tiles.forEach(function (t) {
      if (!t.dataset.strip) return;
      var fr = $('.t-frame', t), timer = 0, over = false;
      function go() {
        var img = $('.t-strip', fr);
        if (!img) {
          img = d.createElement('img'); img.className = 't-strip'; img.alt = ''; img.decoding = 'async';
          img.width = 640; img.height = Number(t.dataset.sh || 1440);
          img.addEventListener('load', function () { if (over) pan(img); });
          img.src = t.dataset.strip; fr.appendChild(img);
          if (img.complete) pan(img);
        } else pan(img);
      }
      function pan(img) {
        var fh = fr.offsetHeight, ih = img.offsetHeight;
        var dist = Math.min(ih - fh, fh * 1.5);
        if (dist <= 0) return;
        t.classList.add('panning');
        img.style.transform = 'translateY(' + (-dist).toFixed(0) + 'px)';
      }
      t.addEventListener('mouseenter', function () { over = true; clearTimeout(timer); timer = setTimeout(go, 180); });
      t.addEventListener('mouseleave', function () {
        over = false; clearTimeout(timer); t.classList.remove('panning');
        var img = $('.t-strip', fr); if (img) img.style.transform = 'translateY(0)';
      });
    });
  }

  /* ---------- before / after ---------- */
  $$('[data-ba]').forEach(function (ba) {
    var input = $('.ba-range', ba);
    var set = function () { ba.style.setProperty('--p', input.value + '%'); };
    input.addEventListener('input', set); set();
  });

  /* ---------- GSAP: scrubbed, position-based motion ---------- */
  function initMotion() {
    if (reduce || !window.gsap || !window.ScrollTrigger) { root.classList.remove('anim'); return; }
    gsap.registerPlugin(ScrollTrigger);
    window.__motionReady = true;
    var mm = gsap.matchMedia();

    // F1: the frame opens from an inset rectangle to full bleed; the hero mark's two corners ride its edges, then step aside
    function f1Theatre(s0, st) {
      var stage = $('.f1-stage'), fr = $('[data-f1]'), k1 = $('.f1-k.k1'), k2 = $('.f1-k.k2');
      var o = { t: 0 };
      function draw() {
        var t = Math.min(1, o.t / 0.62), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        var sc = s0 + (1 - s0) * e;
        fr.style.transform = 'scale(' + sc.toFixed(4) + ')';
        fr.style.borderRadius = (6 * (1 - e) / sc).toFixed(2) + 'px';
        var sr = stage.getBoundingClientRect(), r = fr.getBoundingClientRect(), k = k1.getBoundingClientRect().width || 64, g = 10;
        var L = r.left - sr.left, R = r.right - sr.left, T = r.top - sr.top, B = r.bottom - sr.top;
        var op = t < .8 ? 1 : Math.max(0, 1 - (t - .8) / .2);
        k1.style.transform = 'translate(' + (L - g) + 'px,' + (B - k + g) + 'px)';
        k2.style.transform = 'translate(' + (R - k + g) + 'px,' + (T - g) + 'px)';
        k1.style.opacity = k2.style.opacity = op;
      }
      draw();
      return gsap.to(o, { t: 1, ease: 'none', onUpdate: draw, onRefresh: draw, scrollTrigger: st });
    }

    // headings drift into place; always visible, finished by the time they reach 72% of the viewport
    $$('[data-rise]').forEach(function (el) {
      gsap.fromTo(el, { x: -34 }, { x: 0, ease: 'none', scrollTrigger: { trigger: el, start: 'top 100%', end: 'top 72%', scrub: true } });
    });

    // phone strips scroll inside their frames with the page
    $$('img[data-strip]').forEach(function (img) {
      var scr = img.parentNode;
      gsap.fromTo(img, { y: 0 }, {
        y: function () { return -Math.max(0, Math.min(img.offsetHeight - scr.offsetHeight, scr.offsetHeight * 2.2)); }, ease: 'none',
        scrollTrigger: { trigger: scr, start: 'top 90%', end: 'bottom 10%', scrub: true, invalidateOnRefresh: true }
      });
    });

    mm.add('(min-width: 901px)', function () {
      // the stage holds via CSS position:sticky inside .f1-pin (no GSAP pin: a fixed pin re-lays out the stage = CLS 1.0+)
      f1Theatre(0.66, { trigger: '.f1-pin', start: 'top top', end: '+=90%', scrub: true });
      // hero name drifts apart on exit
      gsap.to('.he-in', { xPercent: -6, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.hz', { xPercent: 4, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
      // layered devices separate a little
      gsap.fromTo('.f2-phone', { y: 80 }, { y: -30, ease: 'none', scrollTrigger: { trigger: '.f2-devices', start: 'top bottom', end: 'bottom top', scrub: true } });
      gsap.fromTo('.f5-screen', { y: 60 }, { y: -20, ease: 'none', scrollTrigger: { trigger: '.f5-screen', start: 'top bottom', end: 'bottom top', scrub: true } });
      gsap.fromTo('.contact-mark', { rotate: -8, scale: .8 }, { rotate: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '#contact', start: 'top bottom', end: 'top 20%', scrub: true } });
      // reel: pinned horizontal travel; long screenshots drift inside each frame
      var track = $('[data-reel-track]'), pinEl = $('[data-reel]');
      if (track && pinEl) {
        var dist = function () { return Math.max(0, track.scrollWidth - innerWidth); };
        var reelN = document.querySelector('[data-reel-n]'), nItems = track.querySelectorAll('.reel-item').length;
        var tl = gsap.to(track, { x: function () { return -dist(); }, ease: 'none',
          onUpdate: function () { if (reelN) reelN.textContent = String(Math.min(nItems, 1 + Math.floor(this.progress() * nItems))).padStart(2, '0'); },
          scrollTrigger: { trigger: pinEl, start: 'center center', end: function () { return '+=' + dist(); }, scrub: true, pin: true, anticipatePin: 1, invalidateOnRefresh: true } });
        $$('[data-reel-img]', track).forEach(function (img) {
          var fr = img.parentNode;
          gsap.to(img, { y: function () { return -Math.max(0, Math.min(img.offsetHeight - fr.offsetHeight, fr.offsetHeight * 1.2)); }, ease: 'none',
            scrollTrigger: { trigger: fr, containerAnimation: tl, start: 'left right', end: 'right left', scrub: true, invalidateOnRefresh: true } });
        });
      }
    });
    mm.add('(max-width: 900px)', function () {
      f1Theatre(0.82, { trigger: '.f1-stage', start: 'top 95%', end: 'top 15%', scrub: true });
    });

    // production sheet: red progress line + stamp lands at the end
    var line = $('[data-progress-line]');
    if (line) gsap.fromTo(line, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.sheet', start: 'top 60%', end: 'bottom 80%', scrub: true } });
    var st = $('[data-stamp]');
    if (st) gsap.fromTo(st, { scale: 2.1, rotate: -32, opacity: .2 }, { scale: 1, rotate: -12, opacity: 1, ease: 'power2.in', scrollTrigger: { trigger: '.steps li:last-child', start: 'top 95%', end: 'bottom 85%', scrub: true } });

    addEventListener('load', function () { ScrollTrigger.refresh(); });
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', initMotion); else initMotion();
  onScroll();
})();

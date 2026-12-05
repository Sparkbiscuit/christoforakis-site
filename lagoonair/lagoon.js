// Lagoon Air's page: the title's intro (the jet along its contrail, the split-flap tiles), the departures board,
// the hour keys, the working cockpit keys and the logbook stamp. Timings are the game's (docs/style-guide.md, "Title
// screen"): the jet takes 2.4 s, eased out; tiles start 0.8 s in, each flips for 0.72 s with a new letter every 0.068 s,
// and the last lands at 2.56 s. A tap skips it. With Reduce Motion on, everything is already in place.
(function () {
  'use strict';
  var root = document.documentElement;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var LOWER = 'abcdefghijklmnopqrstuvwxyz';
  var DIGITS = '0123456789';

  // ---------- Split-flap tiles ----------

  function buildFlaps(el) {
    var text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.textContent = '';
    var tiles = [];
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      var t = document.createElement('span');
      t.setAttribute('aria-hidden', 'true');
      if (ch === ' ') {
        t.className = 'flap flap--space';
      } else {
        t.className = 'flap';
        t.textContent = ch;
        tiles.push({ el: t, ch: ch });
      }
      el.appendChild(t);
    }
    return tiles;
  }

  function poolFor(ch) {
    if (UPPER.indexOf(ch) >= 0) return UPPER;
    if (LOWER.indexOf(ch) >= 0) return LOWER;
    if (DIGITS.indexOf(ch) >= 0) return DIGITS;
    return UPPER;
  }

  // Flips each tile through letters for `run` ms, starting `start + i * stagger` ms from now. Returns a skip function.
  function flip(tiles, start, stagger, run) {
    var timers = [];
    tiles.forEach(function (tile, i) {
      var pool = poolFor(tile.ch);
      tile.el.textContent = pool[(Math.random() * pool.length) | 0];
      timers.push(setTimeout(function () {
        tile.el.classList.add('is-flipping');
        var steps = Math.round(run / 68);
        var n = 0;
        var iv = setInterval(function () {
          n++;
          if (n >= steps) {
            clearInterval(iv);
            tile.el.textContent = tile.ch;
            tile.el.classList.remove('is-flipping');
          } else {
            tile.el.textContent = pool[(Math.random() * pool.length) | 0];
          }
        }, 68);
        timers.push(iv);
      }, start + i * stagger));
    });
    return function skip() {
      timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
      tiles.forEach(function (tile) { tile.el.textContent = tile.ch; tile.el.classList.remove('is-flipping'); });
    };
  }

  // ---------- The title ----------

  var heroTiles = buildFlaps(document.getElementById('hero-flaps'));
  var jet = document.getElementById('jet');
  var trail = document.getElementById('trail');
  var S = { x: 60, y: 248 }, END = { x: 850, y: 124 }, E = { x: END.x, y: END.y };
  var poster = document.querySelector('.poster');
  var progress = 1;

  // The poster is drawn with "slice", so a tall phone screen sees only the middle of it. The jet keeps the
  // artboard's flight line but stops where its nose still fits on screen.
  function fitEnd() {
    var r = poster.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var scale = Math.max(r.width / 1870, r.height / 1094);
    var right = 605 + r.width / scale / 2;
    var x = Math.min(END.x, right - 215);
    E.x = x;
    E.y = S.y + (END.y - S.y) * (x - S.x) / (END.x - S.x);
  }
  fitEnd();

  function placeJet(p) {
    progress = p;
    var x = S.x + (E.x - S.x) * p, y = S.y + (E.y - S.y) * p;
    jet.setAttribute('transform', 'translate(' + x.toFixed(2) + ',' + y.toFixed(2) + ') rotate(-7) scale(0.62)');
    trail.setAttribute('x2', (x + 4).toFixed(2));
    trail.setAttribute('y2', (y + 2).toFixed(2));
  }

  if (!still && root.classList.contains('intro')) {
    var t0 = null, done = false, raf = 0;
    var tilesStart = 800, run = 720, lastStart = 2560 - run;
    var stagger = heroTiles.length > 1 ? (lastStart - tilesStart) / (heroTiles.length - 1) : 0;
    var skipTiles = flip(heroTiles, tilesStart, stagger, run);
    placeJet(0);
    root.classList.remove('intro');

    var step = function (now) {
      if (t0 === null) t0 = now;
      var k = Math.min(1, (now - t0) / 2400);
      placeJet(1 - Math.pow(1 - k, 3));
      if (k < 1 && !done) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    var finish = function () {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      placeJet(1);
      skipTiles();
    };
    document.querySelector('.hero').addEventListener('pointerdown', function (e) {
      if (!e.target.closest('a')) finish();
    });
    // A hidden tab would otherwise wake to a half-played intro.
    document.addEventListener('visibilitychange', function () { if (document.hidden) finish(); });
  } else {
    placeJet(1);
    root.classList.remove('intro');
  }
  addEventListener('resize', function () { fitEnd(); if (progress >= 1) placeJet(1); });

  // ---------- The departures board ----------

  var rows = Array.prototype.map.call(document.querySelectorAll('.flaps--board'), buildFlaps);
  var board = document.getElementById('board');
  if (!still && board && 'IntersectionObserver' in window) {
    var played = false;
    new IntersectionObserver(function (entries, obs) {
      if (played || !entries[0].isIntersecting) return;
      played = true;
      obs.disconnect();
      rows.forEach(function (tiles, r) { flip(tiles, r * 140, 45, 720); });
    }, { threshold: 0.5 }).observe(board);
  }

  // ---------- The hour keys ----------

  var hourKeys = document.querySelectorAll('.hour-keys .key');
  var hourImgs = document.querySelectorAll('.hours-frame .hour');
  Array.prototype.forEach.call(hourKeys, function (key) {
    key.addEventListener('click', function () {
      var h = key.getAttribute('data-hour');
      Array.prototype.forEach.call(hourKeys, function (k) {
        var on = k === key;
        k.classList.toggle('key--on', on);
        k.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      Array.prototype.forEach.call(hourImgs, function (img) {
        img.classList.toggle('is-on', img.getAttribute('data-hour') === h);
      });
    });
  });

  // ---------- The cockpit keys ----------

  var gearKey = document.getElementById('gear-key');
  var lamp = document.getElementById('lamp');
  var gearText = document.getElementById('gear-text');
  var flapsKey = document.getElementById('flaps-key');
  var flapSteps = flapsKey ? flapsKey.querySelectorAll('.flap-steps b') : [];
  var flapsSr = document.getElementById('flaps-sr');
  var kt = document.getElementById('kt');
  var gearDown = true, gearTimer = 0, flaps = 0, speed = 138, speedRaf = 0;
  var FLAP_NAMES = ['Up', '1', '2', 'Full'];
  var FLAP_SPEED = [138, 131, 124, 116];

  function setGear(down) {
    gearDown = down;
    gearKey.classList.toggle('key--on', down);
    gearKey.setAttribute('aria-pressed', down ? 'true' : 'false');
    clearTimeout(gearTimer);
    var finish = function () {
      lamp.setAttribute('data-state', down ? 'down' : 'up');
      gearText.textContent = down ? 'Gear down' : 'Gear up';
    };
    if (still) { finish(); return; }
    lamp.setAttribute('data-state', 'moving');
    gearText.textContent = 'Gear moving';
    gearTimer = setTimeout(finish, 1400);
  }

  function easeSpeed(target) {
    cancelAnimationFrame(speedRaf);
    if (still) { speed = target; kt.firstChild.nodeValue = String(target); return; }
    var tick = function () {
      speed += (target - speed) * 0.08;
      if (Math.abs(target - speed) < 0.5) speed = target;
      kt.firstChild.nodeValue = String(Math.round(speed));
      if (speed !== target) speedRaf = requestAnimationFrame(tick);
    };
    speedRaf = requestAnimationFrame(tick);
  }

  function setFlaps(n) {
    flaps = n;
    Array.prototype.forEach.call(flapSteps, function (b, i) { b.classList.toggle('is-on', i === n); });
    if (flapsSr) flapsSr.textContent = 'Flaps ' + FLAP_NAMES[n];
    easeSpeed(FLAP_SPEED[n]);
  }

  if (gearKey && flapsKey) {
    gearKey.addEventListener('click', function () { setGear(!gearDown); });
    flapsKey.addEventListener('click', function () { setFlaps((flaps + 1) % 4); });
    Array.prototype.forEach.call(flapSteps, function (b, i) { b.classList.toggle('is-on', i === 0); });
  }

  // ---------- The logbook stamp ----------

  var stamp = document.getElementById('stamp');
  if (!still && stamp && 'IntersectionObserver' in window) {
    root.classList.add('js-stamp');
    new IntersectionObserver(function (entries, obs) {
      if (!entries[0].isIntersecting) return;
      obs.disconnect();
      setTimeout(function () { stamp.classList.add('is-landed'); }, 250);
    }, { threshold: 0.9 }).observe(stamp);
  }
})();

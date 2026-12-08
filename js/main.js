/* ──────────────────────────────────────────────────────────────
   A Day in the Painting
   · a darkroom intro develops the first plate, then the day runs in two seconds
   · reels: a plate at the back, loose prints and paper cut-outs on top;
     scroll cuts the plate (flash, settle, shutter) and deals the prints
   · prints float, tilt toward the cursor, can be dragged and thrown, shove each
     other, and open into the scene while the old scene drops back as a print
   · the hour turns with a light leak and a clock bell; motes drift through it all
   · every sound comes from js/sound.js and is off until the visitor turns it on
   ────────────────────────────────────────────────────────────── */
(() => {
  'use strict';

  const root = document.documentElement;
  // Full or calm motion was decided in <head> before anything painted (see index.html). Calm means the
  // computer asks for less motion (Windows "Animation effects" off, "Adjust for best performance",
  // Remote Desktop, iOS Reduce Motion) and the visitor hasn't chosen otherwise; the Motion switch changes it.
  const reduceMotion = root.classList.contains('calm');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const S = window.PaintingSound;
  // weak computers: lighter effects (forced with ?lite in the address, for testing)
  let lite = /[?&]lite\b/.test(location.search);
  if (lite) root.classList.add('lite');

  gsap.registerPlugin(ScrollTrigger, SplitText, Draggable, InertiaPlugin, ScrambleTextPlugin, CustomEase);
  CustomEase.create('paint', '0.22, 1, 0.36, 1'); // the one easing curve, same as --ease in CSS
  const EASE = 'paint';

  const PLATES = Object.fromEntries(window.PLATES.map((p) => [p.id, p]));
  const CUTOUTS = window.CUTOUTS || {};
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease3 = (t) => 1 - Math.pow(1 - t, 3);
  const damp = (k, dt) => 1 - Math.pow(1 - k, dt * 60); // frame-rate independent smoothing
  const pad = (n) => String(n).padStart(2, '0');
  const printUrl = (id) => `assets/plates/${id}-print.webp`;
  // prints show at a few hundred pixels: most screens only need the small file
  const printSrcset = (id) => `assets/plates/${id}-print-sm.webp 560w, ${printUrl(id)} ${PLATES[id].print[0]}w`;
  const peekUrl = (id) => `assets/plates/${id}-print-sm.webp`;

  /* ── scenes ────────────────────────────────────────────────
     base:   the plate at the back, cut by scroll. page = whole open book, close = in on the plate
     prints: x, y = centre in % of the stage · w = width in vw · r = tilt · d = depth (higher = nearer)
     cuts:   paper cut-outs, same fields; rise = climbs with scroll
     href:   a print that links out (to a PDF) instead of opening into the scene        */
  const IV_PORTFOLIO = 'assets/Intelligent_Vision_Event_Portfolio.pdf';
  const SCENES = {
    hero: {
      base: [['dawn-wave', 'page'], ['noon-lilies', 'close', [0.15, 0.2]], ['dusk-moon', 'close'], ['night-moon', 'close', [-0.2, 0]],
             ['dawn-atkins', 'close', [0, -0.1]], ['dusk-wheat', 'close', [0.2, 0.1]], ['noon-pond', 'close', [0, 0.15]], ['dawn-wave', 'close']],
      // the first page shows the work itself; each print opens its case study
      prints: [
        { id: 'noon-mayon', x: 66, y: 25, w: 14, r: -4, d: 0.8, href: 'projects/mayon-radar-watch/', label: 'Read the Mayon Radar Watch case study', hint: 'View project' },
        { id: 'noon-firstpr', x: 84, y: 48, w: 19, r: 4, d: 1.1, href: 'projects/firstpr/', label: 'Read the FirstPR case study', hint: 'View project' },
        { id: 'work-nominee', x: 14, y: 27, w: 11, r: 3, d: 0.9, href: 'projects/mayon-radar-watch/#s1', label: 'See the NASA Space Apps results', hint: 'See the awards' },
      ],
      cuts: [{ id: 'cut-moon', x: 40, y: 13, w: 6, r: 0, d: 0.4 }],
    },
    about: {
      base: [['dawn-cliff', 'page'], ['dawn-atkins', 'close'], ['dawn-wave', 'close', [0.2, 0.15]]],
      prints: [
        { id: 'dawn-wave', x: 70, y: 24, w: 18, r: 4, d: 0.8 },
        { id: 'dawn-algae', x: 86, y: 50, w: 12, r: -6, d: 1.2 },
        { id: 'dawn-fern', x: 58, y: 54, w: 17, r: -3, d: 1.0 },
      ],
      cuts: [{ id: 'cut-leaf', x: 98, y: 18, w: 20, r: -20, d: 1.8 }, { id: 'cut-algae', x: 6, y: 34, w: 14, r: 12, d: 1.4 }],
    },
    work: {
      base: [['noon-lilies', 'close'], ['noon-pond', 'page'], ['noon-wheat', 'close', [0.2, 0]]],
      prints: [
        { id: 'noon-pond', x: 72, y: 22, w: 17, r: -4, d: 0.9 },
        { id: 'noon-beach', x: 86, y: 50, w: 18, r: 5, d: 1.3 },
        { id: 'noon-wheat', x: 60, y: 52, w: 15, r: 2, d: 0.7 },
      ],
      cuts: [{ id: 'cut-fern', x: 4, y: 20, w: 14, r: 22, d: 1.5 }],
    },
    experience: {
      // the Intelligent Vision prints link out to the event portfolio instead of opening into the scene
      base: [['dusk-wheat', 'page'], ['dusk-iv-pubmat-am', 'close'], ['dusk-iv-session1', 'close'], ['dusk-iv-session2', 'close'], ['dusk-iv-turnout', 'close']],
      prints: [
        { id: 'dusk-iv-ortiz', x: 70, y: 24, w: 19, r: 3, d: 1.0, href: IV_PORTFOLIO, newTab: true, label: 'Open the Intelligent Vision event portfolio in a new tab', hint: 'Event portfolio ↗' },
        { id: 'dusk-iv-rodriguez', x: 86, y: 52, w: 15, r: -5, d: 1.3, href: IV_PORTFOLIO, newTab: true, label: 'Open the Intelligent Vision event portfolio in a new tab', hint: 'Event portfolio ↗' },
        { id: 'dusk-iv-pubmat-pm', x: 58, y: 54, w: 15, r: -2, d: 0.7, href: IV_PORTFOLIO, newTab: true, label: 'Open the Intelligent Vision event portfolio in a new tab', hint: 'Event portfolio ↗' },
      ],
      cuts: [{ id: 'cut-moon', x: 22, y: 20, w: 7, r: 0, d: 0.5, rise: true }],
    },
    contact: {
      base: [['night-nocturne', 'close'], ['night-litho', 'page'], ['night-moon', 'close']],
      prints: [
        { id: 'night-moon', x: 72, y: 26, w: 20, r: -3, d: 1.0 },
        { id: 'night-litho', x: 86, y: 54, w: 14, r: 5, d: 1.3 },
        { id: 'dusk-moon', x: 60, y: 56, w: 11, r: -4, d: 0.8 },
      ],
      cuts: [{ id: 'cut-moon', x: 30, y: 30, w: 10, r: 0, d: 0.5, rise: true }],
    },
  };

  /* the table at each hour. --ink-3 is checked to reach 4.5:1 on --bg */
  const PHASES = {
    dawn:  { '--bg': '#3d4650', '--ink-2': '#b8c0c8', '--ink-3': '#afb7bf' },
    noon:  { '--bg': '#4a3f30', '--ink-2': '#c9bfae', '--ink-3': '#b8af9f' },
    dusk:  { '--bg': '#2a1912', '--ink-2': '#c9b3a4', '--ink-3': '#9c8578' },
    night: { '--bg': '#0b0d13', '--ink-2': '#a9afbe', '--ink-3': '#7c8396' },
  };
  const LEAK = { dawn: 'rgb(255 214 170)', noon: 'rgb(255 206 128)', dusk: 'rgb(255 122 60)', night: 'rgb(120 150 255)' };
  const MOTES = {
    //       colour             count  size       rise   blink
    dawn:  { rgb: [214, 232, 255], n: 26, size: [5, 13], rise: 0.22, blink: 0 },
    noon:  { rgb: [255, 228, 168], n: 34, size: [4, 10], rise: 0.12, blink: 0 },
    dusk:  { rgb: [255, 186, 120], n: 40, size: [4, 12], rise: 0.45, blink: 0.3 },
    night: { rgb: [206, 222, 255], n: 56, size: [5, 16], rise: 0.1, blink: 1 },
  };
  const HOURS = [5.67, 7.0, 15.5, 19.33, 23.0]; // at the top of each chapter

  /* ── state ─────────────────────────────────────────────── */
  let vw = innerWidth, vh = innerHeight, wh = innerHeight; // vh = stage height (svh), wh = window
  // on-screen width of a print or cut-out, in vw (phones get bigger ones)
  const layerWidth = (s, isPrint) => (vw < 720 ? Math.min(s.w * 2.3, isPrint ? 46 : 40) : s.w);
  let time = 0, scrollVel = 0, flutter = 0, lastScrollY = scrollY, scrollDelta = 0;
  let phaseNow = 'dawn', hovered = null, zTop = 10;
  // look-ahead loading waits until the intro has finished, so it never competes with the first screen
  // (declared up here: scenes near the top ask to load while they are still being built)
  let introDone = false;
  const waiting = [];
  const pointer = { x: vw / 2, y: wh / 2, nx: 0, ny: 0, sx: 0, sy: 0, active: false };
  let burst = () => {};

  /* ── smooth scroll ─────────────────────────────────────── */
  let lenis = null;
  if (!reduceMotion) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const scrollToY = (target, duration = 1.6) => {
    if (lenis) lenis.scrollTo(target, { duration, easing: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) });
    else window.scrollTo(0, typeof target === 'number' ? target : target.getBoundingClientRect().top + scrollY);
  };
  document.querySelectorAll('[data-scroll-to]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const target = id === '#top' ? 0 : document.querySelector(id);
      if (target === null) return;
      e.preventDefault();
      S.page();
      whip('x');
      scrollToY(target);
    });
    a.addEventListener('pointerenter', () => S.tick());
  });
  // placeholder links ("#") must not throw the visitor back to the top
  document.querySelectorAll('a[href="#"]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
  document.querySelector('[data-again]')?.addEventListener('click', () => { S.page(); whip('y'); scrollToY(0, 3.6); });

  /* ── pointer (mouse and pen only; touch scrolls) ───────── */
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
    pointer.nx = e.clientX / vw - 0.5; pointer.ny = e.clientY / wh - 0.5;
  }, { passive: true });
  const pointerGone = () => { pointer.active = false; pointer.nx = pointer.ny = 0; };
  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) pointerGone(); });
  addEventListener('blur', pointerGone);

  /* ── the camera over the back plate ────────────────────── */
  const MAX_SCALE = 1.5; // past this the print gets mushy
  function frame(p, kind, nudge, t, ox = 0, oy = 0, kick = 0, zoom = 1) {
    const [W, H] = p.canvas, [pw, ph] = p.size;
    const cover = Math.max(vw / W, vh / H) * 1.03; // a little spare so the plate can lean
    let s = cover, fx = (p.focus[0] / 100) * W, fy = (p.focus[1] / 100) * H;
    if (kind === 'close') {
      s = Math.min(MAX_SCALE, Math.max(cover, Math.max(vw / pw, vh / ph) * 0.98));
      if (nudge) { fx += nudge[0] * pw; fy += nudge[1] * ph; }
    }
    s *= (1 + 0.06 * t + 0.014 * kick) * zoom;
    fy -= 0.03 * ph * t;
    let x = vw / 2 - fx * s + ox, y = vh * 0.46 - fy * s + oy;
    x = Math.min(0, Math.max(vw - W * s, x));
    y = Math.min(0, Math.max(vh - H * s, y));
    return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
  }

  function plateNode(id, { small = false, eager = false } = {}) {
    const p = PLATES[id];
    const div = document.createElement('div');
    div.className = 'plate';
    div.style.width = p.canvas[0] + 'px';
    div.style.height = p.canvas[1] + 'px';
    const img = new Image(p.canvas[0], p.canvas[1]);
    img.decoding = 'async';
    img.alt = '';
    const url = `assets/plates/${id}${small ? '-sm' : ''}.webp`;
    // Plates are 450 KB each. Browsers start "lazy" images up to ~2,500px early, which on this short
    // page meant every section downloading on arrival, so off-screen plates get no address until warm().
    if (eager) img.src = url; else img.dataset.src = url;
    div.appendChild(img);
    return div;
  }

  const overlay = (parent, cls) => { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; };

  /* ── build scenes ──────────────────────────────────────── */
  const scenes = [];

  document.querySelectorAll('[data-reel]').forEach((el) => {
    const name = el.dataset.reel;
    const cfg = SCENES[name];
    const stage = el.querySelector('.reel__stage');
    const holder = el.querySelector('.reel__plates');
    const layersEl = document.createElement('div');
    layersEl.className = 'reel__layers';
    holder.after(layersEl);
    el.style.setProperty('--frames', cfg.base.length + 1);

    const isHero = name === 'hero';
    const scene = {
      el, name, cfg, stage, layersEl, isHero,
      progress: 0, active: isHero, baseIndex: -1, baseT: 0, kick: 0, crash: 0, push: 0, pull: 0,
      override: null, opening: false, pendingClose: false, lastBase: '',
      count: el.querySelector('.reel__count'), cap: el.querySelector('.reel__cap'),
      time: el.querySelector('.reel__time'),
      nodes: [], layers: [],
    };

    // the intro's quick cuts use the small plates: they are on screen for a blink
    scene.nodes = cfg.base.map(([id], i) => {
      const small = isHero && i > 0 && i < cfg.base.length - 1;
      const div = plateNode(id, { small, eager: isHero }); // other scenes load as they approach (warm), not on arrival
      holder.appendChild(div);
      return div;
    });
    scene.dim = overlay(holder, 'reel__dim');
    scene.memory = overlay(holder, 'memory');
    if (isHero) scene.develop = overlay(holder, 'reel__develop');
    // focusing a print must never scroll the clipped stage sideways (older browsers without overflow: clip)
    stage.addEventListener('scroll', () => { stage.scrollLeft = 0; stage.scrollTop = 0; });
    scene.flash = document.createElement('div');
    scene.flash.className = 'reel__flash';
    layersEl.after(scene.flash);

    const make = (spec, kind, i) => {
      const isPrint = kind === 'print';
      const node = document.createElement(isPrint ? 'button' : 'div');
      node.className = isPrint ? 'layer print' : 'layer cut';
      const img = new Image();
      img.decoding = 'async';
      img.loading = isHero ? 'eager' : 'lazy';
      img.draggable = false;
      img.alt = '';
      img.sizes = layerWidth(spec, isPrint) + 'vw'; // before srcset, so the browser picks the small file from the start
      if (isPrint) {
        const p = PLATES[spec.id];
        img.srcset = printSrcset(spec.id);
        img.src = printUrl(spec.id);
        img.width = p.print[0]; img.height = p.print[1];
        node.type = 'button';
        node.tabIndex = -1; // focusable only once it is on the table
        node.setAttribute('aria-label', spec.href ? `${p.title.replace(/\.$/, '')}. ${spec.label}` : `Open ${p.title}, ${p.by}, ${p.year}`);
      } else {
        const c = CUTOUTS[spec.id];
        img.srcset = `assets/plates/${spec.id}-sm.webp 450w, assets/plates/${spec.id}.webp ${Math.max(...c.size)}w`;
        img.src = `assets/plates/${spec.id}.webp`;
        img.width = c.size[0]; img.height = c.size[1];
        node.setAttribute('aria-hidden', 'true');
      }
      node.appendChild(img);
      layersEl.appendChild(node);
      const L = {
        node, img, spec, kind, i, scene, id: spec.id, isPrint,
        enter: 0, entered: 0, enterAt: 0.04 + i * 0.09 + (isPrint ? 0 : 0.02),
        drag: { x: 0, y: 0 }, push: { x: 0, y: 0 }, hoverPush: { x: 0, y: 0 },
        cur: { x: 0, y: vh * 0.8, r: spec.r, s: 1, tx: 0, ty: 0, skew: 0 },
        tiltT: { x: 0, y: 0 }, swing: 0, lift: 0, ghost: false,
        hover: false, dragging: false, interactive: false,
        ph: Math.random() * Math.PI * 2, lastT: '', lastO: '',
      };
      node.style.zIndex = isPrint ? 4 + i : 2;
      if (isPrint) wirePrint(L);
      return L;
    };
    cfg.cuts.forEach((c, i) => scene.layers.push(make(c, 'cut', i)));
    cfg.prints.forEach((p, i) => scene.layers.push(make(p, 'print', i)));

    scene.showBase = (i, t, silent = false) => {
      if (i !== scene.baseIndex) {
        const prev = scene.baseIndex;
        if (prev >= 0) scene.nodes[prev].classList.remove('is-on');
        scene.nodes[i].classList.add('is-on');
        scene.baseIndex = i;
        scene.lastBase = '';
        if (scene.override) { if (scene.opening) scene.pendingClose = true; else closeMemory(scene); }
        caption(scene, cfg.base[i][0], i, !silent && prev >= 0);
        if (!silent && prev >= 0) cutFx(scene);
      }
      scene.baseT = t;
    };
    scene.showBase(0, 0, true);
    scenes.push(scene);

    if (!isHero) {
      ScrollTrigger.create({
        trigger: el, start: 'top top', end: 'bottom bottom',
        onEnter: () => { if (!reduceMotion) scene.crash = 1; },
        onUpdate: ({ progress }) => {
          scene.progress = progress;
          const n = cfg.base.length;
          const f = Math.min(n - 0.0001, progress * n);
          scene.showBase(Math.floor(f), f - Math.floor(f));
        },
      });
    }
    // only scenes on screen do any work; prints elsewhere leave the tab order
    ScrollTrigger.create({
      trigger: el, start: 'top bottom', end: 'bottom top',
      onToggle: ({ isActive }) => {
        scene.active = isActive;
        sharpen(scene, isActive);
        if (!isActive) scene.layers.forEach((L) => setInteractive(L, false));
      },
    });
    // fetch a scene's pictures a little before it arrives, so no cut lands on an empty frame:
    // its first plate a screen ahead, the rest (and its prints) once it starts to come into view
    ScrollTrigger.create({ trigger: el, start: 'top bottom+=200%', once: true, onEnter: () => warm(scene, 1) });
    ScrollTrigger.create({ trigger: el, start: 'top bottom+=100%', once: true, onEnter: () => warm(scene) });
  });

  function warm(scene, count = Infinity) {
    if (!introDone) { waiting.push([scene, count]); return; }
    scene.nodes.slice(0, count).forEach((n) => {
      const img = n.firstChild;
      const url = img.dataset.src;
      if (!url) return;
      delete img.dataset.src;
      // progressive: the small plate first (a quarter of the bytes, there almost at once); the full one
      // follows only while the scene is on screen (sharpen), so a cut never lands on an empty frame
      const small = url.replace(/(-sm)?\.webp$/, '-sm.webp');
      img.fetchPriority = 'low'; // look-ahead must never slow the scene on screen
      img.src = small;
      if (small !== url) img.dataset.full = url;
    });
    if (count === Infinity) scene.layers.forEach((L) => { L.img.loading = 'eager'; });
    if (scene.active) sharpen(scene);
  }

  // full-size plates download only for the scene on screen, and stop if it's scrolled away first,
  // so a slow connection spends itself on what's coming rather than what's gone
  function sharpen(scene, on = true) {
    scene.nodes.forEach((n) => {
      const img = n.firstChild;
      if (!on) { if (img._full) { img._full.src = ''; img._full = null; } return; }
      const url = img.dataset.full;
      if (!url || img._full) return;
      const full = new Image();
      img._full = full;
      full.src = url;
      full.decode().then(() => { if (img._full === full) { img.src = url; delete img.dataset.full; img._full = null; } }, () => {});
    });
  }

  function caption(scene, id, i, animate) {
    const p = PLATES[id];
    const text = `Plate ${p.plate}. ${p.title}, ${p.by}, ${p.year}`;
    scene.count.textContent = pad(i + 1);
    if (animate && !reduceMotion) {
      gsap.to(scene.cap, { duration: 0.7, ease: 'none', overwrite: true, scrambleText: { text, chars: 'lowerCase', speed: 1.2 } });
    } else {
      gsap.killTweensOf(scene.cap);
      scene.cap.textContent = text;
    }
  }

  // a cut: a soft flash, a small jolt in the frame, a shutter
  function cutFx(scene) {
    S.shutter();
    if (reduceMotion) return;
    scene.kick = 1;
    gsap.fromTo(scene.flash, { opacity: 0.14 }, { opacity: 0, duration: 0.45, ease: 'power2.out', overwrite: true });
  }

  /* ── layer placement ───────────────────────────────────── */
  const mobile = () => vw < 720;
  function place(L) {
    const s = L.spec, m = mobile();
    const w = layerWidth(s, L.isPrint);
    L.node.style.width = w + 'vw';
    L.img.sizes = w + 'vw';
    L.node.style.left = (m ? 50 + (s.x - 50) * 0.85 : s.x) + '%';
    L.node.style.top = (m ? 6 + s.y * 0.72 : s.y) + '%';
    L.hidden = m && L.isPrint && L.i > 2;
    L.node.hidden = L.hidden;
  }

  function setInteractive(L, on) {
    if (!L.isPrint || L.interactive === on) return;
    L.interactive = on;
    L.node.style.pointerEvents = on ? 'auto' : 'none';
    L.node.tabIndex = on ? 0 : -1;
  }

  function target(L) {
    const { scene, spec } = L;
    const p = scene.progress;
    const sign = L.i % 2 ? 1 : -1;
    const cut = !L.isPrint;
    let enter = L.enter;
    if (!scene.isHero) enter = ease3(clamp((p - L.enterAt) / 0.14)); // calm mode uses this as a plain fade
    L.entered = enter;
    const since = reduceMotion ? 0 : Math.max(0, p - L.enterAt);
    let x = 0, y = 0, r = spec.r, s = 1;
    if (!reduceMotion) {
      // dealt in from below with a spin
      y += (1 - enter) * vh * 0.8;
      r += (1 - enter) * 18 * sign;
      // nearer layers slide past faster
      y -= since * spec.d * vh * 0.2;
      if (spec.rise) y -= p * vh * 0.12;
      if (cut) r += p * spec.d * 14 * sign;
      // paper breathing in a draught; cut-outs float like leaves on water
      const a = cut ? 1 : 0.35;
      x += Math.cos(time * 0.5 + L.ph) * 6 * a * spec.d;
      y += Math.sin(time * 0.7 + L.ph) * 7 * a * spec.d;
      r += Math.sin(time * 0.43 + L.ph) * (cut ? 2.2 : 0.6);
      // lean away from the cursor, more for nearer layers
      x += -pointer.sx * spec.d * 36;
      y += -pointer.sy * spec.d * 22;
    }
    x += L.drag.x + L.push.x + L.hoverPush.x;
    y += L.drag.y + L.push.y + L.hoverPush.y;
    r += L.swing;
    if (L.hover) { s = 1.05; r *= 0.35; }
    if (L.dragging) { s = 1.08; r = spec.r * 0.2 + L.swing; }
    s += L.lift * 0.1;
    r *= 1 - L.lift;
    const arc = reduceMotion || lite || cut ? 0 : (1 - enter) * 70 * sign;
    return { x, y, r, s, arc, o: L.ghost ? 0 : clamp(enter * 1.6), skew: reduceMotion || cut ? 0 : flutter * 4 * spec.d };
  }

  function renderLayer(L, dt) {
    const t = target(L), c = L.cur;
    const k = L.dragging || reduceMotion ? 1 : damp(0.14, dt);
    c.x += (t.x - c.x) * k; c.y += (t.y - c.y) * k; c.r += (t.r - c.r) * k;
    c.s += (t.s - c.s) * damp(0.2, dt);
    c.tx += (L.tiltT.x - c.tx) * damp(0.12, dt);
    c.ty += (L.tiltT.y + t.arc - c.ty) * damp(0.12, dt);
    c.skew += (t.skew - c.skew) * damp(0.1, dt);
    L.swing *= 1 - damp(0.06, dt);
    // a flat transform is much cheaper to composite: only pay for 3D while a print is actually tilted
    const tilted = L.isPrint && (Math.abs(c.tx) > 0.05 || Math.abs(c.ty) > 0.05);
    const tilt = tilted ? ` perspective(900px) rotateX(${c.tx.toFixed(2)}deg) rotateY(${c.ty.toFixed(2)}deg)` : '';
    const skew = Math.abs(c.skew) > 0.02 ? ` skewY(${c.skew.toFixed(2)}deg)` : '';
    const tr = `translate3d(calc(-50% + ${c.x.toFixed(1)}px), calc(-50% + ${c.y.toFixed(1)}px), 0)${tilt} rotate(${c.r.toFixed(2)}deg)${skew} scale(${c.s.toFixed(3)})`;
    if (tr !== L.lastT) { L.node.style.transform = tr; L.lastT = tr; }
    const o = t.o.toFixed(3);
    if (o !== L.lastO) {
      L.node.style.opacity = o;
      const shown = t.o > 0.002; // fully transparent layers stop being drawn at all
      if (shown !== L.shown) { L.node.style.visibility = shown ? '' : 'hidden'; L.shown = shown; }
      L.lastO = o;
    }
    setInteractive(L, t.o > 0.6 && !L.hidden && !L.ghost && L.scene.active);
  }

  function renderScene(scene, dt) {
    scene.kick *= 1 - damp(0.16, dt);
    scene.crash *= 1 - damp(0.085, dt); // fast at first, then settles: the shape of a crash zoom
    const lean = reduceMotion ? 0 : 1;
    // handheld: the plate was photographed by hand, so it breathes a couple of pixels, never more
    const hand = reduceMotion || lite ? 0 : 1;
    const hx = hand * (Math.sin(time * 0.31) * 2.2 + Math.sin(time * 0.73 + 1.3) * 1.1);
    const hy = hand * (Math.cos(time * 0.27) * 1.8 + Math.sin(time * 0.61 + 0.4) * 0.9);
    const ox = -pointer.sx * 12 * lean + hx, oy = -pointer.sy * 9 * lean + scene.kick * 10 + hy;
    const zoom = 1 + 0.16 * scene.crash + 0.14 * scene.push; // crash zoom out on arrival, dolly push while a print opens
    const [id, kind, nudge] = scene.cfg.base[scene.baseIndex];
    const tr = frame(PLATES[id], kind, nudge, reduceMotion ? 0 : scene.baseT, ox, oy, scene.kick, zoom);
    if (tr !== scene.lastBase) { scene.nodes[scene.baseIndex].style.transform = tr; scene.lastBase = tr; }
    if (scene.override) scene.override.node.style.transform = frame(PLATES[scene.override.id], 'close', null, 0, ox, oy, 0, 1 + 0.12 * scene.pull);
    for (const L of scene.layers) if (!L.hidden) renderLayer(L, dt);
  }

  /* ── prints: hover, tilt, drag, throw, shove, open ─────── */
  const centre = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };
  let lastShoveSound = 0;

  function shove(L, strength, store, audible = false) {
    const a = centre(L.node);
    const st = L.scene.stage.getBoundingClientRect();
    let moved = 0;
    for (const B of L.scene.layers) {
      if (B === L || !B.isPrint || B.hidden) continue;
      const b = centre(B.node);
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const min = (Math.max(a.w, a.h) + Math.max(b.w, b.h)) * 0.45;
      if (dist < min) {
        const f = (min - dist) * strength * (1 + (1 - dist / min)); // the deeper the overlap, the harder the shove
        // push, but never off the table: the centre stays inside the stage with most of the print showing
        const mx = b.w * 0.4, my = b.h * 0.4;
        const px = clamp((dx / dist) * f, st.left + mx - b.x, st.right - mx - b.x);
        const py = clamp((dy / dist) * f, st.top + my - b.y, st.bottom - my - b.y);
        B[store].x += Math.min(Math.abs((dx / dist) * f), Math.abs(px)) * Math.sign(px);
        B[store].y += Math.min(Math.abs((dy / dist) * f), Math.abs(py)) * Math.sign(py);
        B.swing = clamp(B.swing + (dx > 0 ? 1 : -1) * f * 0.15, -10, 10);
        moved = Math.max(moved, f);
      }
    }
    if (audible && moved > 3 && performance.now() - lastShoveSound > 220) { lastShoveSound = performance.now(); S.rustle(0.4); }
  }

  function boundsFor(L) {
    const r = L.node.getBoundingClientRect(), s = L.scene.stage.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const m = Math.min(r.width, r.height) * 0.35; // keep at least a corner on the table
    return {
      minX: L.drag.x - (cx - s.left) + m, maxX: L.drag.x + (s.right - cx) - m,
      minY: L.drag.y - (cy - s.top) + m, maxY: L.drag.y + (s.bottom - cy) - m,
    };
  }

  let lastDragOpen = 0;
  const hintFor = (L) => (L.spec.href && L.id === L.spec.id ? L.spec.hint || 'View project' : 'Open or drag');
  function wirePrint(L) {
    const n = L.node;
    n.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch' || !L.interactive) return;
      L.hover = true; hovered = L;
      n.style.zIndex = ++zTop;
      shove(L, 0.35, 'hoverPush');
      S.rustle(0.55);
      setHint(hintFor(L));
    });
    n.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || reduceMotion || lite) return;
      const r = n.getBoundingClientRect();
      const u = clamp((e.clientX - r.left) / r.width), v = clamp((e.clientY - r.top) / r.height);
      L.tiltT.x = (0.5 - v) * 12;
      L.tiltT.y = (u - 0.5) * 14;
      n.style.setProperty('--sx', (u * 100).toFixed(1) + '%');
      n.style.setProperty('--sy', (v * 100).toFixed(1) + '%');
    });
    n.addEventListener('pointerleave', () => {
      L.hover = false; L.tiltT.x = L.tiltT.y = 0;
      if (hovered === L) hovered = null;
      if (!L.dragging) hideHint();
      L.scene.layers.forEach((B) => gsap.to(B.hoverPush, { x: 0, y: 0, duration: 0.7, ease: EASE, overwrite: true }));
    });

    // mouse and pen: drag and throw. touch keeps the page scrolling; a tap still opens
    if (finePointer) {
      const proxy = document.createElement('div');
      const follow = (d) => {
        const dx = d.x - L.drag.x, dy = d.y - L.drag.y;
        L.drag.x = d.x; L.drag.y = d.y;
        L.swing = clamp(L.swing + dx * 0.22, -18, 18);
        S.slideUpdate(Math.hypot(dx, dy));
        shove(L, 0.3, 'push', true);
      };
      Draggable.create(proxy, {
        trigger: n, type: 'x,y', inertia: true, dragClickables: true, minimumMovement: 5, allowContextMenu: true,
        onPress() {
          gsap.set(proxy, { x: L.drag.x, y: L.drag.y });
          this.update();
          this.applyBounds(boundsFor(L));
          n.style.zIndex = ++zTop;
        },
        onDragStart() { L.dragging = true; n.classList.add('is-dragging'); S.rustle(0.8); S.slideStart(); setHint('Let go'); },
        onDrag() { follow(this); },
        onThrowUpdate() { follow(this); },
        onDragEnd() {
          L.dragging = false; n.classList.remove('is-dragging'); S.slideStop();
          if (L.hover) setHint(hintFor(L)); else hideHint();
          if (!this.isThrowing) S.tap(0.7);
        },
        onThrowComplete() { S.tap(0.5); },
        onClick() { lastDragOpen = performance.now(); openMemory(L); },
      });
    }
    // keyboard (detail 0) and touch open through the native click
    n.addEventListener('click', (e) => {
      if (finePointer && (e.detail !== 0 || performance.now() - lastDragOpen < 600)) return;
      openMemory(L);
    });
  }

  // A print opens into the scene. What was in the scene drops back onto the table as the print.
  function openMemory(L) {
    const scene = L.scene;
    if (scene.opening || !L.interactive) return;
    // Intelligent Vision prints link out to the event portfolio instead of opening into the scene
    if (L.spec.href && L.id === L.spec.id) {
      if (L.spec.newTab) window.open(L.spec.href, '_blank', 'noopener');
      else flyInto(L);
      return;
    }
    scene.opening = true;
    hideHint();
    const fromId = scene.override ? scene.override.id : scene.cfg.base[scene.baseIndex][0];
    new Image().src = printUrl(fromId); // have the returning print ready when it lands
    const p = PLATES[L.id];
    const sign = L.i % 2 ? 1 : -1;
    S.rustle(1);

    gsap.timeline()
      .to(L, { lift: 1, duration: reduceMotion ? 0 : 0.24, ease: EASE })   // it lifts off the table
      .add(() => {
        const stageR = scene.stage.getBoundingClientRect();
        const r = L.node.getBoundingClientRect();
        const div = plateNode(L.id, { eager: true });
        div.style.transform = frame(p, 'close', null, 0);
        const old = scene.override;
        scene.memory.appendChild(div);
        scene.override = { id: L.id, node: div };
        caption(scene, L.id, scene.baseIndex, true);
        L.ghost = true;
        burst(L.node);
        S.whoosh();
        gsap.delayedCall(0.5, () => S.chime(2));
        const inset = (t, rr, b, l, rad) => `inset(${t}px ${rr}px ${b}px ${l}px round ${rad}px)`;
        gsap.fromTo(scene.dim, { opacity: 0 }, { opacity: 0.6, duration: 0.55, ease: 'power2.in' });
        if (!reduceMotion) {
          gsap.fromTo(scene, { push: 0 }, { push: 1, duration: 1.0, ease: 'power2.inOut', overwrite: 'auto' });
          gsap.fromTo(scene, { pull: 1 }, { pull: 0, duration: 1.0, ease: 'power2.out', overwrite: 'auto' });
        }
        const landed = () => {
          if (old) old.node.remove();
          div.style.clipPath = '';
          scene.push = 0; scene.pull = 0;
          gsap.set(scene.dim, { opacity: 0 });
          // the print now holds the scene you just left, and falls back onto the table
          const fp = PLATES[fromId];
          L.id = fromId;
          L.img.srcset = printSrcset(fromId);
          L.img.src = printUrl(fromId);
          L.img.width = fp.print[0]; L.img.height = fp.print[1];
          L.node.setAttribute('aria-label', `Open ${fp.title}, ${fp.by}, ${fp.year}`);
          L.lift = 0;
          L.ghost = false;
          if (!reduceMotion) { L.cur.s = 1.35; L.cur.r += 24 * sign; L.cur.y -= 90; }
          gsap.delayedCall(0.3, () => S.tap(0.8));
          scene.opening = false;
          if (scene.pendingClose) { scene.pendingClose = false; closeMemory(scene); }
        };
        if (reduceMotion) {
          gsap.fromTo(div, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: 'power1.out', onComplete: landed });
        } else {
          gsap.fromTo(div,
            { clipPath: inset(r.top - stageR.top, stageR.right - r.right, stageR.bottom - r.bottom, r.left - stageR.left, 4) },
            { clipPath: inset(0, 0, 0, 0, 0), duration: 1.0, ease: 'power3.inOut', onComplete: landed });
        }
      });
  }

  // Crash zoom into the work: a copy of the print rushes at the camera until it fills the screen,
  // then its case study opens. Coming back with the Back button finds the page as it was.
  function flyInto(L) {
    const href = L.spec.href;
    if (reduceMotion) { location.href = href; return; }
    const scene = L.scene;
    scene.opening = true;
    hideHint();
    S.whoosh();
    const r = L.node.getBoundingClientRect();
    const fly = document.createElement('img');
    fly.className = 'fly';
    fly.src = L.img.currentSrc || L.img.src;
    fly.alt = '';
    Object.assign(fly.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    const veil = document.createElement('div');
    veil.className = 'fly-veil';
    document.body.append(fly, veil);
    L.ghost = true;
    const s = Math.max(innerWidth / r.width, innerHeight / r.height) * 1.1;
    gsap.timeline({ onComplete: () => { location.href = href; } })
      .to(fly, { x: innerWidth / 2 - (r.left + r.width / 2), y: innerHeight / 2 - (r.top + r.height / 2), scale: s, duration: 0.75, ease: 'power4.in' })
      .to(veil, { opacity: 1, duration: 0.25, ease: 'power1.in' }, '-=0.22');
  }
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return; // back from a case study: put the table back as it was
    document.querySelectorAll('.fly, .fly-veil').forEach((n) => n.remove());
    scenes.forEach((sc) => { sc.opening = false; sc.layers.forEach((L) => { L.ghost = false; L.lift = 0; }); });
  });

  // Whip pan: a fast streak across the screen as the page jumps (vertical for the crane back to dawn)
  const whipEl = document.createElement('div');
  whipEl.className = 'whip';
  whipEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(whipEl);
  function whip(dir = 'x') {
    if (reduceMotion) return;
    whipEl.dataset.dir = dir;
    const across = dir === 'x' ? ['xPercent', 'yPercent'] : ['yPercent', 'xPercent'];
    gsap.timeline()
      .fromTo(whipEl, { [across[0]]: dir === 'x' ? -55 : 55, [across[1]]: 0 }, { [across[0]]: dir === 'x' ? 55 : -55, duration: 0.6, ease: 'power3.inOut' }, 0)
      .fromTo(whipEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.18, ease: 'power1.out' }, 0)
      .to(whipEl, { autoAlpha: 0, duration: 0.32, ease: 'power1.in' }, 0.28);
  }

  function closeMemory(scene) {
    const o = scene.override;
    if (!o) return;
    scene.override = null;
    gsap.to(o.node, { opacity: 0, duration: reduceMotion ? 0.6 : 0.4, onComplete: () => o.node.remove() });
  }

  /* ── cursor hint ───────────────────────────────────────── */
  const hintEl = document.querySelector('.hint');
  const hintText = hintEl.querySelector('.hint__text');
  let setHint = () => {}, hideHint = () => {};
  if (finePointer && !reduceMotion) {
    const hx = gsap.quickTo(hintEl, 'x', { duration: 0.35, ease: EASE });
    const hy = gsap.quickTo(hintEl, 'y', { duration: 0.35, ease: EASE });
    addEventListener('pointermove', (e) => { hx(e.clientX + 18); hy(e.clientY + 20); }, { passive: true });
    setHint = (text) => {
      if (hintText.textContent !== text) hintText.textContent = text;
      gsap.to(hintEl, { autoAlpha: 1, scale: 1, duration: 0.25, ease: EASE, overwrite: 'auto' });
    };
    hideHint = () => gsap.to(hintEl, { autoAlpha: 0, scale: 0.9, duration: 0.2, ease: EASE, overwrite: 'auto' });
  }

  /* ── words: blurred to sharp; paragraphs rise line by line ─ */
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  function revealWords(el, delay = 0) {
    if (reduceMotion || el._revealed) return;
    el._revealed = true;
    fontsReady.then(() => wordsIn(el, delay));
  }
  function wordsIn(el, delay) {
    const split = SplitText.create(el, { type: 'words', aria: 'none' });
    gsap.set(el, { opacity: 1 });
    gsap.from(split.words, {
      opacity: 0, filter: lite ? 'none' : 'blur(10px)', y: 14, duration: 1.1, ease: EASE, stagger: 0.06, delay,
      onComplete: () => gsap.set(split.words, { clearProps: 'filter,transform' }),
    });
  }
  function revealLines(el, { delay = 0, onScroll = true } = {}) {
    if (reduceMotion || el._revealed) return;
    el._revealed = true;
    gsap.set(el, { opacity: 1 });
    SplitText.create(el, {
      type: 'lines', mask: 'lines', autoSplit: true, aria: 'none',
      onSplit: (self) => gsap.from(self.lines, {
        yPercent: 105, duration: 1.1, ease: EASE, stagger: 0.09, delay,
        scrollTrigger: onScroll ? { trigger: el, start: 'top 88%', once: true } : undefined,
      }),
    });
  }
  function scrambleIn(el) {
    if (!el || reduceMotion) return;
    const text = el.textContent;
    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3 });
    gsap.to(el, { duration: 1.1, ease: 'none', scrambleText: { text, chars: '0123456789:', revealDelay: 0.2, speed: 0.8 } });
  }

  if (!reduceMotion) {
    scenes.filter((s) => !s.isHero).forEach((scene) => {
      const title = scene.el.querySelector('[data-reveal="words"]');
      ScrollTrigger.create({
        trigger: scene.el, start: 'top 20%', once: true,
        onEnter: () => { scrambleIn(scene.time); revealWords(title, 0.1); },
      });
    });
    document.querySelectorAll('[data-reveal="lines"]').forEach((el) => { if (!el.closest('.reel--hero')) revealLines(el); });

    // lists: the rules draw across, then each row rises
    document.querySelectorAll('[data-rows]').forEach((list) => {
      const rows = [...list.children];
      gsap.set(rows, { opacity: 0, y: 24, '--rule': 0 });
      ScrollTrigger.create({
        trigger: list, start: 'top 85%', once: true,
        onEnter: () => {
          gsap.to(list, { '--rule': 1, duration: 1.2, ease: EASE });
          gsap.to(rows, { opacity: 1, y: 0, '--rule': 1, duration: 1, ease: EASE, stagger: 0.09, delay: 0.15, clearProps: 'transform' });
        },
      });
    });
  }

  /* ── the day begins: darkroom, then the hero's cuts ─────── */
  const hero = scenes.find((s) => s.isHero);
  const lastHero = hero.cfg.base.length - 1;

  function settleHero() {
    introDone = true;
    waiting.splice(0).forEach(([scene, count]) => warm(scene, count));
    ScrollTrigger.create({
      trigger: hero.el, start: 'top top', end: 'bottom bottom',
      onUpdate: ({ progress }) => { hero.progress = progress; hero.showBase(lastHero, progress); },
    });
    hero.layers.forEach((L, i) => gsap.to(L, {
      enter: 1, duration: reduceMotion ? 0.8 : 1.2, ease: EASE, delay: reduceMotion ? i * 0.08 : 0.1 + i * 0.13,
      onStart: () => { if (L.isPrint) S.rustle(0.5); },
    }));
    revealWords(hero.el.querySelector('[data-reveal="words"]'), 0.1);
    revealLines(hero.el.querySelector('[data-reveal="lines"]'), { delay: 0.45, onScroll: false });
  }

  function runDay() {
    const loaded = (i) => { const img = hero.nodes[i].firstChild; return img.complete && img.naturalWidth > 0; };
    const tl = gsap.timeline({ onComplete: settleHero });
    hero.cfg.base.forEach((_, i) => tl.call(() => {
      if (i === 0 || i === lastHero || loaded(i)) hero.showBase(i, 0, i === 0); // never cut to an empty frame
    }, null, i === 0 ? 0 : 1.5 + (i - 1) * 0.34));
  }

  function darkroom() {
    const el = document.createElement('div');
    el.className = 'darkroom';
    el.setAttribute('role', 'status');
    el.innerHTML = '<p>Developing plates</p><span class="darkroom__bar"><i></i></span><p class="darkroom__count">0 / 0</p>';
    document.body.appendChild(el);
    lenis?.stop();
    const bar = el.querySelector('i'), count = el.querySelector('.darkroom__count');
    const imgs = [...new Set(hero.nodes.map((n) => n.firstChild))];
    let done = 0;
    count.textContent = `0 / ${imgs.length}`;
    const tick = () => {
      done++;
      count.textContent = `${done} / ${imgs.length}`;
      gsap.to(bar, { scaleX: done / imgs.length, duration: 0.4, ease: EASE });
    };
    const each = imgs.map((img) =>
      (img.complete ? Promise.resolve() : new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }))
        .then(() => img.decode?.().catch(() => {}))
        .then(tick)
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    // Only the first picture is needed to begin; the quick cuts get a short head start, and any that
    // still aren't in are skipped. Never more than ~3.5s in the dark, even on a slow connection.
    const enough = each[0].then(() => Promise.race([Promise.all(each), wait(1200)]));
    return Promise.all([Promise.race([enough, wait(3500)]), wait(700)]).then(() => new Promise((resolve) => {
      gsap.set(hero.develop, { opacity: 1 });
      gsap.set(el, { clipPath: 'inset(0% 0% 0% 0%)' });
      gsap.timeline({ onComplete: () => { el.remove(); lenis?.start(); } })
        .to(el.children, { opacity: 0, y: -8, duration: 0.4, stagger: 0.05, ease: EASE })
        .to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.0, ease: 'power3.inOut' }, '-=0.1')
        .add(resolve, '-=0.5')
        .to(hero.develop, { opacity: 0, duration: 1.4, ease: 'power2.out' }, '-=0.6')
        .from('.topbar', { opacity: 0, y: -12, duration: 0.8, ease: EASE, clearProps: 'all' }, '-=1.2'); // a leftover transform would trap the fixed phone menu inside the bar
    }));
  }

  // set when the Motion switch reloads the page: come back to the same spot, without the intro again
  const resumeY = (() => {
    try { const v = sessionStorage.getItem('painting-resume'); sessionStorage.removeItem('painting-resume'); return v === null ? null : +v; } catch { return null; }
  })();
  if (reduceMotion || resumeY !== null) {
    hero.showBase(lastHero, 0, true);
    settleHero();
  } else {
    darkroom().then(runDay);
  }

  document.querySelectorAll('.body').forEach((body) => ScrollTrigger.create({
    trigger: body, start: 'top 55%', end: 'bottom 45%', toggleClass: { targets: root, className: 'reading' },
  }));

  /* ── the hour: table colour, light leak, clock, sound bed ─ */
  const chapters = [...document.querySelectorAll('.chapter')];
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const leakEl = document.querySelector('.leak');
  function setPhase(phase) {
    if (phase === phaseNow) return;
    phaseNow = phase;
    gsap.to(root, { ...PHASES[phase], duration: reduceMotion ? 0 : 1.2, ease: EASE, overwrite: 'auto' });
    themeMeta.setAttribute('content', PHASES[phase]['--bg']);
    S.setPhase(phase);
    if (!reduceMotion) {
      root.style.setProperty('--leak', LEAK[phase]);
      gsap.timeline()
        .fromTo(leakEl, { xPercent: -30 }, { xPercent: 30, duration: 1.9, ease: 'none' }, 0)
        .fromTo(leakEl, { autoAlpha: 0 }, { autoAlpha: 0.5, duration: 0.6, ease: 'power1.out' }, 0)
        .to(leakEl, { autoAlpha: 0, duration: 1.2, ease: 'power1.in' }, 0.7);
    }
  }
  chapters.forEach((ch) => {
    ScrollTrigger.create({
      trigger: ch, start: 'top 50%', end: 'bottom 50%',
      onToggle: ({ isActive }) => {
        if (isActive) setPhase(ch.dataset.phase);
        const link = ch.id && document.querySelector(`[data-nav="${ch.id}"]`);
        if (link) isActive ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current');
      },
    });
  });

  const clockTime = document.querySelector('.clock__time');
  const handH = document.querySelector('.clock__h'), handM = document.querySelector('.clock__m');
  let tops = [];
  function tickClock(y) {
    let i = 0;
    while (i < tops.length - 1 && y >= tops[i + 1]) i++;
    const span = (tops[i + 1] ?? document.documentElement.scrollHeight - wh) - tops[i] || 1;
    const k = clamp((y - tops[i]) / span);
    const h = HOURS[i] + ((HOURS[i + 1] ?? 23.9) - HOURS[i]) * k;
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    const text = `${pad(hh)}:${pad(mm)}`;
    if (clockTime.textContent !== text) clockTime.textContent = text;
    handH.setAttribute('transform', `rotate(${((h % 12) * 30).toFixed(1)} 10 10)`);
    handM.setAttribute('transform', `rotate(${((h % 1) * 360).toFixed(1)} 10 10)`);
  }

  /* ── film grain: generated once; shifts and thickens with scroll speed ── */
  const grain = document.querySelector('.grain');
  (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d'); const d = ctx.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.random() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
    }
    ctx.putImageData(d, 0, 0);
    grain.style.backgroundImage = `url(${c.toDataURL()})`;
  })();
  let lastGrain = 0;
  function grainStep() {
    const now = performance.now();
    if (reduceMotion || lite || Math.abs(scrollDelta) < 0.5 || now - lastGrain < 80) return;
    lastGrain = now;
    grain.style.transform = `translate3d(${(Math.random() * 64) | 0}px, ${(Math.random() * 64) | 0}px, 0)`;
    grain.style.opacity = (0.09 + Math.min(0.05, Math.abs(scrollVel) / 60000)).toFixed(3);
  }

  /* ── motes of light ────────────────────────────────────── */
  const motes = document.querySelector('.motes');
  let drawMotes = () => {};
  let sizeMotes = () => {};
  const clearMotes = () => { if (motes) { motes.getContext('2d').clearRect(0, 0, motes.width, motes.height); motes.style.display = 'none'; } };
  if (motes && !reduceMotion && !lite) {
    const ctx = motes.getContext('2d');
    const dpr = 0.6; // soft glows: drawn small and stretched, about a third of the pixels to fill each frame
    const sprites = {};
    for (const [k, { rgb: [r, g, b] }] of Object.entries(MOTES)) {
      const s = document.createElement('canvas'); s.width = s.height = 32;
      const c = s.getContext('2d'); const grd = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.18, `rgba(${r},${g},${b},.9)`);
      grd.addColorStop(0.5, `rgba(${r},${g},${b},.18)`); grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
      c.fillStyle = grd; c.fillRect(0, 0, 32, 32); sprites[k] = s;
    }
    const MAX = vw < 720 ? 28 : 60;
    const spawn = (m, where) => {
      const cfg = MOTES[phaseNow];
      m.x = Math.random() * vw;
      m.y = where === 'any' ? Math.random() * wh : where === 'top' ? -20 : wh + 20;
      m.vx = (Math.random() - 0.5) * 0.2; m.vy = -(0.1 + Math.random() * 0.3);
      m.size = cfg.size[0] + Math.random() * (cfg.size[1] - cfg.size[0]);
      m.z = 0.15 + Math.random() * 0.5; // depth: how much it moves with the page
      m.ph = Math.random() * 6.28; m.f = 0.6 + Math.random() * 1.6;
      m.a = m.a ?? 0;
      return m;
    };
    const ps = Array.from({ length: MAX }, () => spawn({}, 'any'));
    const extra = [];
    sizeMotes = () => { motes.width = Math.round(vw * dpr); motes.height = Math.round(wh * dpr); };
    sizeMotes();
    burst = (node) => {
      const c = centre(node);
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * 6.28, sp = 0.6 + Math.random() * 2;
        extra.push({ x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.5, size: 6 + Math.random() * 10, ph: Math.random() * 6.28, f: 2, life: 1, fade: 0.011 });
      }
      S.sparkle();
    };
    drawMotes = (dt) => {
      const cfg = MOTES[phaseNow];
      const want = Math.min(MAX, Math.round(cfg.n * (vw < 720 ? 0.5 : 1)));
      const f = dt * 60;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, wh);
      ctx.globalCompositeOperation = 'lighter';
      const sprite = sprites[phaseNow];
      const tgt = hovered && !hovered.hidden ? centre(hovered.node) : pointer.active ? { x: pointer.x, y: pointer.y } : null;
      const reach = hovered ? 360 : 200;
      const draw = (m, alpha) => {
        if (alpha < 0.01) return;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, m.x - m.size / 2, m.y - m.size / 2, m.size, m.size);
      };
      for (let i = 0; i < ps.length; i++) {
        const m = ps[i];
        m.a += ((i < want ? 1 : 0) - m.a) * damp(0.03, dt);
        // a slow flow field, so they wander together like dust in a sunbeam
        m.vx += Math.sin(m.y * 0.006 + time * 0.35 + m.ph) * 0.01 * f;
        m.vy += Math.cos(m.x * 0.005 - time * 0.25 + m.ph) * 0.006 * f - cfg.rise * 0.02 * f;
        if (tgt) {
          const dx = tgt.x - m.x, dy = tgt.y - m.y, d = Math.hypot(dx, dy);
          if (d < reach && d > 1) {
            const k = (1 - d / reach) * (hovered ? 0.05 : 0.02) * f;
            m.vx += (dx / d) * k + (-dy / d) * k * 0.8; // drawn in, and a little around
            m.vy += (dy / d) * k + (dx / d) * k * 0.8;
          }
        }
        const drag = Math.pow(0.97, f);
        m.vx *= drag; m.vy *= drag;
        m.x += m.vx * f; m.y += m.vy * f - scrollDelta * m.z;
        if (m.y < -40) spawn(m, 'bottom');
        else if (m.y > wh + 40) spawn(m, 'top');
        if (m.x < -40) m.x = vw + 30; else if (m.x > vw + 40) m.x = -30;
        let tw = 0.45 + 0.55 * Math.sin(time * 2 * m.f + m.ph);
        if (cfg.blink) tw *= 1 - cfg.blink * clamp(0.5 - Math.sin(time * m.f * 0.8 + m.ph) * 1.5); // fireflies
        draw(m, Math.max(0, tw) * m.a * 0.85);
      }
      for (let i = extra.length - 1; i >= 0; i--) {
        const m = extra[i];
        const drag = Math.pow(0.96, f);
        m.vx *= drag; m.vy = m.vy * drag - 0.01 * f; m.x += m.vx * f; m.y += m.vy * f; m.life -= m.fade * f;
        if (m.life <= 0) extra.splice(i, 1);
        else draw(m, (0.5 + 0.5 * Math.sin(time * 6 + m.ph)) * m.life);
      }
    };
  }

  /* ── one loop for everything that moves every frame ────── */
  // If frames stay slow for a few seconds (an old or busy PC, no graphics acceleration), drop the
  // costliest effects once — motes, moving grain, tilt, blurred text — rather than stutter all the way down.
  let slowMs = 0;
  const watchFrom = performance.now() + 5000; // ignore the intro, when pictures are still decoding
  function goLite() {
    lite = true;
    root.classList.add('lite');
    drawMotes = () => {};
    clearMotes();
    console.info('[painting] this computer is drawing slowly, so the lighter effects are on');
  }
  gsap.ticker.add((t, deltaMs) => {
    const dt = Math.min(deltaMs || 16, 64) / 1000;
    time = t;
    if (!lite && !reduceMotion && deltaMs < 250 && !document.hidden && performance.now() > watchFrom) {
      slowMs = deltaMs > 45 ? slowMs + deltaMs : Math.max(0, slowMs - deltaMs * 2); // under ~22 fps counts as slow
      if (slowMs > 3000) goLite();
    }
    const kp = damp(0.08, dt);
    pointer.sx += (pointer.nx - pointer.sx) * kp;
    pointer.sy += (pointer.ny - pointer.sy) * kp;
    const y = scrollY;
    scrollDelta = y - lastScrollY;
    lastScrollY = y;
    scrollVel += (scrollDelta / dt - scrollVel) * damp(0.12, dt);
    flutter = clamp(scrollVel / 2500, -1, 1);
    if (scrollDelta) { tickClock(y); grainStep(); }
    for (const scene of scenes) if (scene.active) renderScene(scene, dt);
    drawMotes(dt);
  });

  /* ── work index: numbers shuffle, a print peeks out ────── */
  const peek = document.querySelector('.peek');
  if (peek && finePointer && !reduceMotion) {
    const pimg = peek.querySelector('img');
    gsap.set(peek, { yPercent: -50, rotation: -3 });
    const qx = gsap.quickTo(peek, 'x', { duration: 0.5, ease: EASE });
    const qy = gsap.quickTo(peek, 'y', { duration: 0.5, ease: EASE });
    const qr = gsap.quickTo(peek, 'rotation', { duration: 0.6, ease: EASE });
    const list = document.querySelector('.index');
    // x is the card's centre, y its top edge; keep the whole card inside the window, even on the last rows
    const peekX = (cx) => Math.min(Math.max(cx + 28, peek.offsetWidth / 2 + 12), innerWidth - peek.offsetWidth / 2 - 12);
    const peekY = (cy) => Math.min(Math.max(cy, 12), innerHeight - peek.offsetHeight - 12);
    let lastX = 0;
    list.addEventListener('pointermove', (e) => {
      qx(peekX(e.clientX)); qy(peekY(e.clientY));
      qr(clamp((e.clientX - lastX) * 0.6, -12, 12) - 3);
      lastX = e.clientX;
    });
    pimg.addEventListener('load', () => qy(peekY(gsap.getProperty(peek, 'y'))));
    // the nearest data-preview wins, so a row's description can show its own plate (the PDF)
    list.addEventListener('pointerover', (e) => {
      const el = e.target.closest('[data-preview]');
      if (el && pimg.getAttribute('src') !== peekUrl(el.dataset.preview)) {
        pimg.src = peekUrl(el.dataset.preview);
        gsap.fromTo(pimg, { scale: 1.15 }, { scale: 1, duration: 0.6, ease: EASE });
      }
    });
    list.addEventListener('pointerenter', () => {
      list.querySelectorAll('[data-preview]').forEach((el) => { new Image().src = peekUrl(el.dataset.preview); });
    }, { once: true });
    document.querySelectorAll('.index__row').forEach((row) => {
      const no = row.querySelector('.index__no');
      row.addEventListener('pointerenter', (e) => {
        if (!gsap.getProperty(peek, 'opacity')) { gsap.set(peek, { x: peekX(e.clientX), y: peekY(e.clientY) }); lastX = e.clientX; }
        gsap.to(peek, { autoAlpha: 1, scale: 1, duration: 0.3, ease: EASE, overwrite: 'auto' });
        gsap.to(no, { duration: 0.5, ease: 'none', overwrite: true, scrambleText: { text: no.textContent, chars: '0123456789', speed: 1 } });
        S.tick(); S.rustle(0.3);
      });
    });
    list.addEventListener('pointerleave', () => gsap.to(peek, { autoAlpha: 0, scale: 0.94, duration: 0.25, ease: EASE, overwrite: 'auto' }));
  }

  /* ── contact: the address ripples when you reach for it ── */
  const mail = document.querySelector('.mail');
  if (mail && !reduceMotion) {
    fontsReady.then(() => {
      const split = SplitText.create(mail, { type: 'words,chars', aria: 'none' });
      mail.addEventListener('pointerenter', () => {
        gsap.to(split.chars, { keyframes: { y: [0, -7, 0] }, duration: 0.55, ease: 'sine.inOut', stagger: 0.018, overwrite: true });
        S.chime(1);
      });
    });
  }
  document.querySelectorAll('.socials a, .again').forEach((a) => a.addEventListener('pointerenter', () => S.tick()));

  /* ── motion switch: full or calm ───────────────────────────
     Many PCs ask websites for less motion without their owner knowing. Calm mode respects that;
     the switch (and a one-time note on those PCs) lets anyone bring the full day back.          */
  const MOTION_KEY = 'painting-motion';
  function setMotion(mode) {
    let saved = false;
    try { localStorage.setItem(MOTION_KEY, mode); sessionStorage.setItem('painting-resume', String(Math.round(scrollY))); saved = true; } catch { /* private mode */ }
    if ((mode === 'calm') === reduceMotion) return; // already in that mode
    const go = () => {
      if (saved) location.reload();
      else { const u = new URL(location.href); u.searchParams.set('motion', mode); location.replace(u); } // no storage: carry it in the address
    };
    gsap.to(document.body, { opacity: 0, duration: 0.25, ease: 'power1.in', onComplete: go });
  }
  const motionBtn = document.querySelector('.motion');
  if (motionBtn) {
    motionBtn.hidden = false;
    motionBtn.setAttribute('aria-pressed', String(!reduceMotion));
    motionBtn.querySelector('.motion__label').textContent = reduceMotion ? 'Calm motion' : 'Full motion';
    motionBtn.title = reduceMotion ? 'Turn on full motion' : 'Switch to calm motion';
    motionBtn.addEventListener('click', () => { S.tick(); setMotion(reduceMotion ? 'full' : 'calm'); });
  }
  if (root.dataset.motionSource === 'os') {
    const note = document.createElement('aside');
    note.className = 'motion-note';
    note.setAttribute('aria-label', 'Motion');
    note.innerHTML = '<p>Your computer is set to reduce motion, so the painting moves gently.</p>'
      + '<div class="motion-note__actions"><button type="button" data-mode="full">Turn on full motion</button><button type="button" data-mode="calm">Keep it calm</button></div>';
    document.body.appendChild(note);
    note.addEventListener('click', (e) => {
      const mode = e.target.closest('[data-mode]')?.dataset.mode;
      if (!mode) return;
      if (mode === 'calm') { setMotion('calm'); gsap.to(note, { autoAlpha: 0, duration: 0.3, onComplete: () => note.remove() }); }
      else setMotion('full');
    });
    gsap.fromTo(note, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, delay: 1.2 });
  }

  /* ── sound switch ──────────────────────────────────────── */
  const soundBtn = document.querySelector('.sound');
  S.doorbell(); // the shop bell as you walk in
  if (S.supported && soundBtn) {
    soundBtn.hidden = false;
    const label = soundBtn.querySelector('.sound__label');
    const show = (on) => { soundBtn.setAttribute('aria-pressed', String(on)); label.textContent = on ? 'Sound on' : 'Sound off'; };
    S.onChange(show);
    soundBtn.addEventListener('click', () => S.toggle());
    // "m" mutes and unmutes, unless someone is typing
    addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() !== 'm' || e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
      S.toggle();
    });
    // browsers only allow sound after a gesture: if it was on last visit, it comes back on the first one
    // (the sound switch and "m" toggle on their own, so they don't count)
    if (S.remembered()) S.afterGesture(() => { if (!S.on) S.enable(); }, (e) => soundBtn.contains(e.target) || (e.key && e.key.toLowerCase() === 'm'));
  }

  /* ── credits ───────────────────────────────────────────── */
  const credits = document.querySelector('.credits__list');
  if (credits) {
    window.PLATES.forEach((p) => {
      const li = document.createElement('li');
      li.textContent = `${p.title}, ${p.by}, ${p.year} (${p.source})`;
      credits.appendChild(li);
    });
    const count = document.querySelector('.credits__count');
    if (count) count.textContent = window.PLATES.length;
  }
  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();

  /* ── sizing ────────────────────────────────────────────── */
  function measure() {
    vw = innerWidth; wh = innerHeight;
    vh = scenes[0].stage.clientHeight || wh; // the stage is 100svh; frame the plate for that, not the window
    tops = chapters.map((c) => c.offsetTop);
    scenes.forEach((s) => { s.lastBase = ''; s.layers.forEach(place); });
    sizeMotes();
  }
  measure();
  tickClock(scrollY);
  ScrollTrigger.addEventListener('refresh', () => { measure(); tickClock(scrollY); });
  if (resumeY) {
    requestAnimationFrame(() => {
      if (lenis) lenis.scrollTo(resumeY, { immediate: true, force: true }); else window.scrollTo(0, resumeY);
      ScrollTrigger.update();
    });
  }
  let lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => {
    // ignore the phone's URL bar sliding in and out
    if (innerWidth !== lastW || Math.abs(innerHeight - lastH) > 120) {
      lastW = innerWidth; lastH = innerHeight;
      ScrollTrigger.refresh();
    } else {
      wh = innerHeight; sizeMotes();
    }
  });

  window.__paintingReady = true; // the safety net in <head> stands down
})();

/* ──────────────────────────────────────────────────────────────
   A Day in the Painting
   · reels: a plate at the back, loose prints and paper cut-outs on top
   · scroll cuts the back plate and deals the prints; they drift at
     different depths, lean toward the cursor and shove each other
   · click a print and it opens into the scene; the old scene becomes a print
   · motes of light drift through everything and gather where you look
   ────────────────────────────────────────────────────────────── */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!reduceMotion) root.classList.add('js-motion');
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const PLATES = Object.fromEntries(window.PLATES.map((p) => [p.id, p]));
  const CUTOUTS = window.CUTOUTS || {};
  const EASE = 'power3.out';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease3 = (t) => 1 - Math.pow(1 - t, 3);
  const pad = (n) => String(n).padStart(2, '0');

  /* ── scenes ────────────────────────────────────────────────
     base:   the plate at the back, cut by scroll. page = whole open book, close = in on the plate
     prints: x, y = centre in % of the stage · w = width in vw · r = tilt · d = depth (higher = nearer, moves more)
     cuts:   paper cut-outs, same fields                                                       */
  const IV_PORTFOLIO = 'assets/Intelligent_Vision_Event_Portfolio.pdf';
  const SCENES = {
    hero: {
      base: [['dawn-wave', 'page'], ['noon-lilies', 'close', [0.15, 0.2]], ['dusk-moon', 'close'], ['night-moon', 'close', [-0.2, 0]],
             ['dawn-atkins', 'close', [0, -0.1]], ['dusk-wheat', 'close', [0.2, 0.1]], ['noon-pond', 'close', [0, 0.15]], ['dawn-wave', 'close']],
      prints: [
        { id: 'noon-lilies', x: 66, y: 22, w: 19, r: -5, d: 0.7 },
        { id: 'dusk-wheat', x: 84, y: 44, w: 17, r: 4, d: 1.0 },
        { id: 'night-nocturne', x: 62, y: 56, w: 14, r: -2, d: 1.3 },
        { id: 'dawn-atkins', x: 14, y: 26, w: 11, r: 3, d: 0.9 },
      ],
      cuts: [{ id: 'cut-fern', x: 96, y: 74, w: 15, r: -14, d: 1.7 }, { id: 'cut-moon', x: 40, y: 13, w: 6, r: 0, d: 0.4 }],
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
        { id: 'dusk-iv-ortiz', x: 70, y: 24, w: 19, r: 3, d: 1.0, href: IV_PORTFOLIO },
        { id: 'dusk-iv-rodriguez', x: 86, y: 52, w: 15, r: -5, d: 1.3, href: IV_PORTFOLIO },
        { id: 'dusk-iv-pubmat-pm', x: 58, y: 54, w: 15, r: -2, d: 0.7, href: IV_PORTFOLIO },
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

  const PHASES = {
    dawn:  { '--bg': '#3d4650', '--ink-2': '#b8c0c8', '--ink-3': '#8f99a4' },
    noon:  { '--bg': '#4a3f30', '--ink-2': '#c9bfae', '--ink-3': '#a09583' },
    dusk:  { '--bg': '#2a1912', '--ink-2': '#c9b3a4', '--ink-3': '#9c8578' },
    night: { '--bg': '#0b0d13', '--ink-2': '#a9afbe', '--ink-3': '#7c8396' },
  };
  const MOTE_RGB = { dawn: [214, 232, 255], noon: [255, 228, 168], dusk: [255, 196, 132], night: [206, 222, 255] };
  const HOURS = [5.67, 7.0, 15.5, 19.33, 23.0];

  /* ── smooth scroll ─────────────────────────────────────── */
  let lenis = null;
  if (!reduceMotion) {
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  document.querySelectorAll('[data-scroll-to]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const target = id === '#top' ? 0 : document.querySelector(id);
      if (target === null) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { duration: 1.6 });
      else window.scrollTo(0, target === 0 ? 0 : target.getBoundingClientRect().top + scrollY);
    })
  );

  /* ── pointer, shared by every layer ────────────────────── */
  const pointer = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, active: false };
  addEventListener('pointermove', (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
    pointer.nx = e.clientX / innerWidth - 0.5; pointer.ny = e.clientY / innerHeight - 0.5;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.active = false; pointer.nx = pointer.ny = 0; });

  /* ── framing the back plate ────────────────────────────── */
  let vw = innerWidth, vh = innerHeight;
  const mobile = () => vw < 720;
  const MAX_SCALE = 1.5;

  function frame(p, kind, nudge, t, ox = 0, oy = 0) {
    const [W, H] = p.canvas, [pw, ph] = p.size;
    const cover = Math.max(vw / W, vh / H) * 1.03;  // a little spare so the plate can lean
    let s = cover, fx = (p.focus[0] / 100) * W, fy = (p.focus[1] / 100) * H;
    if (kind === 'close') {
      s = Math.min(MAX_SCALE, Math.max(cover, Math.max(vw / pw, vh / ph) * 0.98));
      if (nudge) { fx += nudge[0] * pw; fy += nudge[1] * ph; }
    }
    s *= 1 + 0.06 * t;
    fy -= 0.03 * ph * t;
    let x = vw / 2 - fx * s + ox, y = vh * 0.46 - fy * s + oy;
    x = Math.min(0, Math.max(vw - W * s, x));
    y = Math.min(0, Math.max(vh - H * s, y));
    return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
  }

  function plateImg(id, eager) {
    const p = PLATES[id];
    const img = new Image(p.canvas[0], p.canvas[1]);
    img.decoding = 'async';
    img.loading = eager ? 'eager' : 'lazy';
    img.alt = '';
    img.sizes = '(max-aspect-ratio: 1/1) 300vw, 150vw';
    img.srcset = `assets/plates/${id}-sm.webp 1200w, assets/plates/${id}.webp 2400w`;
    img.src = `assets/plates/${id}.webp`;
    return img;
  }

  /* ── build scenes ──────────────────────────────────────── */
  const scenes = [];
  let zTop = 10;

  document.querySelectorAll('[data-reel]').forEach((el) => {
    const name = el.dataset.reel;
    const cfg = SCENES[name];
    const stage = el.querySelector('.reel__stage');
    const holder = el.querySelector('.reel__plates');
    const layersEl = document.createElement('div');
    layersEl.className = 'reel__layers';
    holder.after(layersEl);
    el.style.setProperty('--frames', cfg.base.length + 1);

    const scene = {
      el, name, cfg, stage, layersEl,
      progress: 0, active: name === 'hero', baseIndex: -1, baseT: 0, override: null,
      count: el.querySelector('.reel__count'), cap: el.querySelector('.reel__cap'),
      nodes: [], layers: [],
    };

    // back plates
    scene.nodes = cfg.base.map(([id], i) => {
      const div = document.createElement('div');
      div.className = 'plate';
      const p = PLATES[id];
      div.style.width = p.canvas[0] + 'px'; div.style.height = p.canvas[1] + 'px';
      div.appendChild(plateImg(id, name === 'hero' || i === 0));
      holder.appendChild(div);
      return div;
    });

    // memory overlay: a print opening into the scene
    const memory = document.createElement('div');
    memory.className = 'memory';
    holder.appendChild(memory);
    scene.memory = memory;

    // prints and cut-outs
    const mk = (spec, kind, i) => {
      const isPrint = kind === 'print';
      const node = document.createElement(isPrint ? 'button' : 'div');
      node.className = isPrint ? 'layer print' : 'layer cut';
      const img = new Image();
      img.decoding = 'async';
      img.loading = name === 'hero' ? 'eager' : 'lazy';
      img.draggable = false;
      if (isPrint) {
        const p = PLATES[spec.id];
        img.src = `assets/plates/${spec.id}-print.webp`;
        img.alt = '';
        img.width = p.print[0]; img.height = p.print[1];
        node.type = 'button';
        node.setAttribute('aria-label', spec.href ? `${p.title.replace(/\.$/, '')}. Open the Intelligent Vision event portfolio in a new tab` : `Open ${p.title}, ${p.by}, ${p.year}`);
      } else {
        const c = CUTOUTS[spec.id];
        img.src = `assets/plates/${spec.id}.webp`;
        img.alt = '';
        img.width = c.size[0]; img.height = c.size[1];
        node.setAttribute('aria-hidden', 'true');
      }
      node.appendChild(img);
      layersEl.appendChild(node);
      const L = {
        node, img, spec, kind, i, scene, id: spec.id,
        enter: 0, enterAt: 0.04 + i * 0.09 + (isPrint ? 0 : 0.02),
        drag: { x: 0, y: 0 }, push: { x: 0, y: 0 }, hoverPush: { x: 0, y: 0 },
        cur: { x: 0, y: 0, r: spec.r, s: 1 }, hover: false, z: isPrint ? 4 + i : 2,
      };
      node.style.zIndex = L.z;
      if (isPrint) wirePrint(L);
      return L;
    };
    cfg.cuts.forEach((c, i) => scene.layers.push(mk(c, 'cut', i)));
    cfg.prints.forEach((p, i) => scene.layers.push(mk(p, 'print', i)));

    scene.showBase = (i, t) => {
      if (i !== scene.baseIndex) {
        if (scene.baseIndex >= 0) scene.nodes[scene.baseIndex].classList.remove('is-on');
        scene.nodes[i].classList.add('is-on');
        scene.baseIndex = i;
        if (scene.override) closeMemory(scene);
        caption(scene, cfg.base[i][0], i);
      }
      scene.baseT = t;
    };
    scene.showBase(0, 0);
    scenes.push(scene);

    if (name !== 'hero') {
      ScrollTrigger.create({
        trigger: el, start: 'top top', end: 'bottom bottom',
        onUpdate: ({ progress }) => {
          scene.progress = progress;
          const n = cfg.base.length;
          const f = Math.min(n - 0.0001, progress * n);
          scene.showBase(Math.floor(f), f - Math.floor(f));
        },
      });
    }
    // only animate scenes that are on screen
    ScrollTrigger.create({ trigger: el, start: 'top bottom', end: 'bottom top', onToggle: ({ isActive }) => (scene.active = isActive) });
  });

  function caption(scene, id, i) {
    const p = PLATES[id];
    scene.count.textContent = pad(i + 1);
    scene.cap.textContent = `Plate ${p.plate}. ${p.title}, ${p.by}, ${p.year}`;
  }

  /* ── layer placement ───────────────────────────────────── */
  function place(L) {
    const s = L.spec, m = mobile();
    const w = m ? Math.min(s.w * 2.3, L.kind === 'print' ? 46 : 40) : s.w;
    const x = m ? 50 + (s.x - 50) * 0.85 : s.x;
    const y = m ? 6 + s.y * 0.72 : s.y;
    L.node.style.width = w + 'vw';
    L.node.style.left = x + '%';
    L.node.style.top = y + '%';
    L.hidden = m && L.kind === 'print' && L.i > 2;
    L.node.hidden = L.hidden;
  }

  function targetFor(L) {
    const { scene, spec } = L;
    const p = scene.progress;
    const sign = L.i % 2 ? 1 : -1;
    // entering: dealt in from below with a spin
    let enter = L.enter;
    if (scene.name !== 'hero') enter = ease3(clamp((p - L.enterAt) / 0.14));
    const since = Math.max(0, p - L.enterAt);
    let x = 0, y = 0, r = spec.r, sc = 1;
    y += (1 - enter) * vh * 0.8;
    r += (1 - enter) * 18 * sign;
    // drift: nearer layers slide past faster
    y -= since * spec.d * vh * 0.2;
    if (spec.rise) y -= p * vh * 0.12;
    if (L.kind === 'cut') r += p * spec.d * 14 * sign;
    // lean toward the cursor, more for nearer layers
    if (!reduceMotion) { x += -pointer.nx * spec.d * 28; y += -pointer.ny * spec.d * 18; }
    x += L.drag.x + L.push.x + L.hoverPush.x;
    y += L.drag.y + L.push.y + L.hoverPush.y;
    if (L.hover) { sc = 1.05; r *= 0.4; }
    if (L.dragging) { sc = 1.07; r *= 0.2; }
    return { x, y, r, s: sc, o: clamp(enter * 1.6) };
  }

  /* ── the frame loop: only scenes on screen do any work ─── */
  gsap.ticker.add(() => {
    for (const scene of scenes) {
      if (!scene.active) continue;
      const [id, kind, nudge] = scene.cfg.base[scene.baseIndex];
      const lean = reduceMotion ? 0 : 1;
      scene.nodes[scene.baseIndex].style.transform = frame(PLATES[id], kind, nudge, reduceMotion ? 0 : scene.baseT, -pointer.nx * 10 * lean, -pointer.ny * 8 * lean);
      if (scene.override) {
        const o = scene.override;
        o.node.style.transform = frame(PLATES[o.id], 'close', null, 0, -pointer.nx * 10 * lean, -pointer.ny * 8 * lean);
      }
      for (const L of scene.layers) {
        if (L.hidden) continue;
        const t = targetFor(L);
        const k = L.dragging || reduceMotion ? 1 : 0.14;
        const c = L.cur;
        c.x += (t.x - c.x) * k; c.y += (t.y - c.y) * k; c.r += (t.r - c.r) * k; c.s += (t.s - c.s) * 0.2;
        L.node.style.transform = `translate3d(calc(-50% + ${c.x.toFixed(1)}px), calc(-50% + ${c.y.toFixed(1)}px), 0) rotate(${c.r.toFixed(2)}deg) scale(${c.s.toFixed(3)})`;
        L.node.style.opacity = t.o.toFixed(3);
      }
    }
  });

  /* ── prints: hover, drag, shove, open ──────────────────── */
  const centre = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };

  function shove(L, strength, store) {
    const a = centre(L.node);
    for (const B of L.scene.layers) {
      if (B === L || B.kind !== 'print' || B.hidden) continue;
      const b = centre(B.node);
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const min = (Math.max(a.w, a.h) + Math.max(b.w, b.h)) * 0.42;
      if (dist < min) {
        const f = (min - dist) * strength;
        B[store].x += (dx / dist) * f; B[store].y += (dy / dist) * f;
      }
    }
  }

  let hovered = null;
  function wirePrint(L) {
    const n = L.node;
    n.addEventListener('pointerenter', () => {
      L.hover = true; hovered = L;
      n.style.zIndex = ++zTop;
      shove(L, 0.35, 'hoverPush');
    });
    n.addEventListener('pointerleave', () => {
      L.hover = false; if (hovered === L) hovered = null;
      L.scene.layers.forEach((B) => gsap.to(B.hoverPush, { x: 0, y: 0, duration: 0.6, ease: EASE }));
    });

    let start = null, moved = 0;
    n.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button !== 0) return; // touch scrolls; a tap still opens
      start = { x: e.clientX, y: e.clientY, dx: L.drag.x, dy: L.drag.y };
      moved = 0;
      n.setPointerCapture(e.pointerId);
    });
    n.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      moved = Math.max(moved, Math.hypot(dx, dy));
      if (moved < 4) return;
      L.dragging = true; n.classList.add('is-dragging');
      L.drag.x = start.dx + dx; L.drag.y = start.dy + dy;
      shove(L, 0.18, 'push');
    });
    const end = () => {
      if (!start) return;
      start = null;
      if (L.dragging) { L.dragging = false; n.classList.remove('is-dragging'); n.dataset.dragged = '1'; }
    };
    n.addEventListener('pointerup', end);
    n.addEventListener('pointercancel', end);
    n.addEventListener('click', (e) => {
      if (n.dataset.dragged) { delete n.dataset.dragged; e.preventDefault(); return; }
      if (L.spec.href && L.id === L.spec.id) { window.open(L.spec.href, '_blank', 'noopener'); return; }
      openMemory(L);
    });
  }

  // A print opens into the scene. What was in the scene becomes the print.
  function openMemory(L) {
    const scene = L.scene;
    if (scene.opening) return;
    scene.opening = true;
    const stageR = scene.stage.getBoundingClientRect();
    const r = L.node.getBoundingClientRect();
    const fromId = scene.override ? scene.override.id : scene.cfg.base[scene.baseIndex][0];

    const div = document.createElement('div');
    div.className = 'plate is-on';
    const p = PLATES[L.id];
    div.style.width = p.canvas[0] + 'px'; div.style.height = p.canvas[1] + 'px';
    div.appendChild(plateImg(L.id, true));
    div.style.transform = frame(p, 'close', null, 0);
    const old = scene.override;
    scene.memory.appendChild(div);
    scene.override = { id: L.id, node: div };
    caption(scene, L.id, scene.baseIndex);

    const inset = (t, rr, b, l) => `inset(${t}px ${rr}px ${b}px ${l}px round 4px)`;
    const from = inset(r.top - stageR.top, stageR.right - r.right, stageR.bottom - r.bottom, r.left - stageR.left);
    gsap.set(L.node, { visibility: 'hidden' });
    gsap.fromTo(div, { clipPath: from }, {
      clipPath: inset(0, 0, 0, 0), duration: reduceMotion ? 0 : 0.9, ease: 'power3.inOut',
      onComplete: () => {
        if (old) old.node.remove();
        div.style.clipPath = '';
        // the print now holds the scene you just left
        L.id = fromId;
        L.img.src = `assets/plates/${fromId}-print.webp`;
        const fp = PLATES[fromId];
        L.img.width = fp.print[0]; L.img.height = fp.print[1];
        L.node.setAttribute('aria-label', `Open ${fp.title}, ${fp.by}, ${fp.year}`);
        gsap.set(L.node, { visibility: 'visible' });
        L.cur.s = 0.6; L.cur.r += 20;
        burst(L.node);
        scene.opening = false;
      },
    });
  }
  function closeMemory(scene) {
    const o = scene.override;
    scene.override = null;
    gsap.to(o.node, { opacity: 0, duration: 0.4, onComplete: () => o.node.remove() });
  }

  /* ── hero: a day in two seconds, then the prints are dealt ─ */
  const hero = scenes.find((s) => s.name === 'hero');
  function settleHero() {
    ScrollTrigger.create({
      trigger: hero.el, start: 'top top', end: 'bottom bottom',
      onUpdate: ({ progress }) => { hero.progress = progress; hero.showBase(hero.cfg.base.length - 1, progress); },
    });
    hero.layers.forEach((L, i) => gsap.to(L, { enter: 1, duration: reduceMotion ? 0 : 1.1, ease: EASE, delay: reduceMotion ? 0 : 0.15 + i * 0.12 }));
    reveal(document.querySelectorAll('.reel--hero [data-reveal]'), 0.1);
  }
  if (reduceMotion) {
    hero.showBase(hero.cfg.base.length - 1, 0);
    settleHero();
  } else {
    let started = false;
    const start = () => {
      if (started) return; started = true;
      const tl = gsap.timeline({ onComplete: settleHero });
      hero.cfg.base.forEach((_, i) => tl.call(() => hero.showBase(i, 0), null, i === 0 ? 0 : 0.9 + (i - 1) * 0.34));
    };
    const first = hero.nodes[0].querySelector('img');
    first.complete ? start() : first.addEventListener('load', start, { once: true });
    setTimeout(start, 2500);
  }

  /* ── words: blurred to sharp, a word at a time ─────────── */
  function reveal(els, delay = 0) {
    if (reduceMotion) return;
    els.forEach((el) => {
      if (el._revealed) return;
      el._revealed = true;
      const split = SplitText.create(el, { type: 'words' });
      gsap.set(el, { visibility: 'visible' });
      gsap.from(split.words, {
        opacity: 0, filter: 'blur(8px)', y: 8, duration: 0.9, ease: EASE, stagger: 0.05, delay,
        onComplete: () => gsap.set(split.words, { clearProps: 'filter' }),
      });
    });
  }
  if (!reduceMotion) {
    document.querySelectorAll('[data-reveal]').forEach((el) => {
      if (el.closest('.reel--hero')) return;
      const reel = el.closest('.reel');
      ScrollTrigger.create({ trigger: reel || el, start: reel ? 'top 40%' : 'top 85%', once: true, onEnter: () => reveal([el]) });
    });
  }

  /* ── the hour: table colour, clock, browser chrome ─────── */
  const chapters = [...document.querySelectorAll('.chapter')];
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  let phaseNow = 'dawn';
  function setPhase(phase) {
    if (phase === phaseNow) return;
    phaseNow = phase;
    gsap.to(root, { ...PHASES[phase], duration: reduceMotion ? 0 : 1.2, ease: EASE, overwrite: 'auto' });
    themeMeta.setAttribute('content', PHASES[phase]['--bg']);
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
    const span = (tops[i + 1] ?? document.documentElement.scrollHeight - vh) - tops[i] || 1;
    const k = clamp((y - tops[i]) / span);
    const h = HOURS[i] + ((HOURS[i + 1] ?? 23.9) - HOURS[i]) * k;
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    clockTime.textContent = `${pad(hh)}:${pad(mm)}`;
    handH.setAttribute('transform', `rotate(${(h % 12) * 30} 10 10)`);
    handM.setAttribute('transform', `rotate(${(h % 1) * 360} 10 10)`);
  }

  /* ── film grain: generated once, shifts only while scrolling ── */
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
  function jitterGrain() {
    const now = performance.now();
    if (reduceMotion || now - lastGrain < 80) return;
    lastGrain = now;
    grain.style.transform = `translate3d(${(Math.random() * 64) | 0}px, ${(Math.random() * 64) | 0}px, 0)`;
  }

  /* ── motes of light ────────────────────────────────────── */
  const motes = document.querySelector('.motes');
  let burst = () => {};
  if (motes && !reduceMotion) {
    const ctx = motes.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const sprites = {};
    for (const [k, [r, g, b]] of Object.entries(MOTE_RGB)) {
      const s = document.createElement('canvas'); s.width = s.height = 32;
      const c = s.getContext('2d'); const grd = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      grd.addColorStop(0, `rgba(255,255,255,1)`); grd.addColorStop(0.18, `rgba(${r},${g},${b},.9)`);
      grd.addColorStop(0.5, `rgba(${r},${g},${b},.18)`); grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
      c.fillStyle = grd; c.fillRect(0, 0, 32, 32); sprites[k] = s;
    }
    const N = vw < 720 ? 22 : 48;
    const spawn = (m, anywhere) => {
      m.x = Math.random() * vw; m.y = anywhere ? Math.random() * vh : vh + 20;
      m.vx = (Math.random() - 0.5) * 0.2; m.vy = -(0.15 + Math.random() * 0.35);
      m.size = 6 + Math.random() * 14; m.ph = Math.random() * 6.28; m.life = 1;
      return m;
    };
    const ps = Array.from({ length: N }, () => spawn({}, true));
    const extra = [];
    const resize = () => { motes.width = vw * dpr; motes.height = vh * dpr; };
    resize();
    addEventListener('resize', resize);
    burst = (node) => {
      const c = centre(node);
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * 6.28, sp = 0.6 + Math.random() * 1.8;
        extra.push({ x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.4, size: 6 + Math.random() * 10, ph: Math.random() * 6.28, life: 1, fade: 0.012 });
      }
    };
    let t = 0;
    gsap.ticker.add(() => {
      t += 0.016;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
      ctx.globalCompositeOperation = 'lighter';
      const sprite = sprites[phaseNow];
      const target = hovered && !hovered.hidden ? centre(hovered.node) : pointer.active ? { x: pointer.x, y: pointer.y } : null;
      const draw = (m) => {
        const tw = 0.45 + 0.55 * Math.sin(t * 2 + m.ph);
        ctx.globalAlpha = Math.max(0, tw * m.life * 0.85);
        ctx.drawImage(sprite, m.x - m.size / 2, m.y - m.size / 2, m.size, m.size);
      };
      for (const m of ps) {
        m.vx += Math.sin(t * 0.7 + m.ph) * 0.004;
        if (target) {
          const dx = target.x - m.x, dy = target.y - m.y, d = Math.hypot(dx, dy);
          const reach = hovered ? 360 : 200;
          if (d < reach && d > 1) {
            const f = (1 - d / reach) * (hovered ? 0.05 : 0.02);
            m.vx += (dx / d) * f + (-dy / d) * f * 0.8;   // drawn in, and a little around
            m.vy += (dy / d) * f + (dx / d) * f * 0.8;
          }
        }
        m.vx *= 0.97; m.vy = m.vy * 0.97 - 0.006;
        m.x += m.vx; m.y += m.vy;
        if (m.y < -30 || m.x < -40 || m.x > vw + 40) spawn(m, false);
        draw(m);
      }
      for (let i = extra.length - 1; i >= 0; i--) {
        const m = extra[i];
        m.vx *= 0.96; m.vy = m.vy * 0.96 - 0.01; m.x += m.vx; m.y += m.vy; m.life -= m.fade;
        if (m.life <= 0) extra.splice(i, 1); else draw(m);
      }
    });
  }

  const onScroll = () => { tickClock(scrollY); jitterGrain(); };
  if (lenis) lenis.on('scroll', onScroll); else addEventListener('scroll', onScroll, { passive: true });

  /* ── work index: the plate peeks out under the cursor ──── */
  const peek = document.querySelector('.peek');
  if (peek && finePointer) {
    const pimg = peek.querySelector('img');
    const qx = gsap.quickTo(peek, 'x', { duration: 0.5, ease: EASE });
    const qy = gsap.quickTo(peek, 'y', { duration: 0.5, ease: EASE });
    const list = document.querySelector('.index');
    // x is the card's centre, y its top edge; keep the whole card inside the window, even on the last rows
    const peekX = (cx) => Math.min(Math.max(cx + 24, peek.offsetWidth / 2 + 12), innerWidth - peek.offsetWidth / 2 - 12);
    const peekY = (cy) => Math.min(Math.max(cy, 12), innerHeight - peek.offsetHeight - 12);
    list.addEventListener('pointermove', (e) => { qx(peekX(e.clientX)); qy(peekY(e.clientY)); });
    pimg.addEventListener('load', () => qy(peekY(gsap.getProperty(peek, 'y'))));
    // the nearest data-preview wins, so a row's description can show its own plate (the PDF)
    const plateSrc = (id) => `assets/plates/${id}-print.webp`;
    list.addEventListener('pointerover', (e) => {
      const el = e.target.closest('[data-preview]');
      if (el && pimg.getAttribute('src') !== plateSrc(el.dataset.preview)) pimg.src = plateSrc(el.dataset.preview);
    });
    list.addEventListener('pointerenter', () => {
      list.querySelectorAll('[data-preview]').forEach((el) => { new Image().src = plateSrc(el.dataset.preview); });
    }, { once: true });
    document.querySelectorAll('.index__row').forEach((row) => {
      row.addEventListener('pointerenter', (e) => {
        gsap.set(peek, { x: peekX(e.clientX), y: peekY(e.clientY) });
        gsap.to(peek, { opacity: 1, scale: 1, rotate: -3, duration: 0.3, ease: EASE, overwrite: 'auto' });
      });
    });
    list.addEventListener('pointerleave', () => gsap.to(peek, { opacity: 0, scale: 0.96, duration: 0.2, ease: EASE, overwrite: 'auto' }));
  }

  /* ── credits ───────────────────────────────────────────── */
  const credits = document.querySelector('.credits__list');
  if (credits) credits.textContent = window.PLATES.map((p) => `${p.title}, ${p.by}, ${p.year} (${p.source})`).join('; ');
  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();

  /* ── sizing ────────────────────────────────────────────── */
  function measure() {
    vw = innerWidth; vh = innerHeight;
    tops = chapters.map((c) => c.offsetTop);
    scenes.forEach((s) => s.layers.forEach(place));
  }
  measure();
  tickClock(scrollY);
  ScrollTrigger.addEventListener('refresh', () => { measure(); tickClock(scrollY); });
  let lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => {
    if (innerWidth !== lastW || Math.abs(innerHeight - lastH) > 120) {
      lastW = innerWidth; lastH = innerHeight; ScrollTrigger.refresh();
    }
  });
})();

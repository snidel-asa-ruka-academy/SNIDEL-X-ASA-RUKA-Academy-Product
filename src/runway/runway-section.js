import {
  FEEL_CONFIGS,
  clamp,
  computeBodyCount,
  computeClassicPose,
  computeHeroAnchor,
  computeModelHeight,
  computeRingPose,
  computeRingRank,
  computeUnit,
  detectFeetOffsetFromPixels,
  findMatchingVariant,
  isOffscreen,
  isOptionValueAvailable,
  mod,
  shortestDelta,
  stepClassicBody,
  stepRingSpring,
  wrapN,
} from './runway-math.js';
import { updateCatalog } from './catalog.js';

const SHEET_TOKEN_NAMES = [
  '--rw-panel',
  '--rw-text',
  '--rw-muted',
  '--rw-line',
  '--rw-accent',
  '--rw-on-accent',
  '--rw-btn-bg',
  '--rw-btn-fg',
  '--rw-btn-radius',
  '--rw-pill-radius',
  '--rw-bar-r',
  '--rw-thumb-radius',
  '--rw-pt-size',
  '--rw-price',
  '--rw-opt',
  '--rw-ease',
  '--rw-ease-sheet',
  '--rw-ease-spring',
];

let sharedBag = null;

export function setRunwayBag(bag) {
  sharedBag = bag;
}

class RunwaySection extends HTMLElement {
  /**
   * Accepts the SNIDEL catalog payload from the host app (React).
   * Keeps the `{ source, looks, items }` contract and is a safe no-op when
   * the payload is missing or malformed.
   */
  setCatalog(nextCatalog) {
    if (!nextCatalog || typeof nextCatalog !== 'object') return null;
    return updateCatalog(nextCatalog);
  }

  connectedCallback() {
    if (this._inited) return;
    this._inited = true;
    this._disposed = false;
    this._listeners = [];

    // A previous mount may have appended cloned bodies: drop them so a
    // remount (React swapping EditionId) never duplicates the queue.
    this.querySelectorAll('[data-rw-clone]').forEach((el) => el.remove());

    this._reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this._finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    this._designMode = Boolean(window.Shopify && window.Shopify.designMode);
    if (this._designMode) {
      this.classList.add('rw--design');
    }

    // Core DOM refs
    this._stage = this.querySelector('[data-rw-stage]');
    this._actorsEl = this.querySelector('[data-rw-actors]');
    this._heroesEl = this.querySelector('[data-rw-heroes]');
    this._cursorEl = this.querySelector('[data-rw-cursor]');
    this._liveEl = this.querySelector('[data-rw-live]');
    this._piecesEl = this.querySelector('[data-rw-pieces]');
    this._panelEl = this.querySelector('.rw__panel');
    this._autoBtn = this.querySelector('[data-rw-auto]');
    this._lbEl = this.querySelector('[data-rw-lb]');
    this._lbStage = this.querySelector('[data-rw-lb-stage]');
    this._lbKicker = this.querySelector('[data-rw-lb-kicker]');
    this._lbName = this.querySelector('[data-rw-lb-name]');

    this._heroes = Array.from(this.querySelectorAll('[data-rw-hero]'));
    this._panels = Array.from(this.querySelectorAll('[data-rw-panel]'));
    this._ticks = Array.from(this.querySelectorAll('[data-rw-tick]'));

    this._n = this._heroes.length;
    this._N = computeBodyCount(this._n);

    // Config attributes
    const feelKey = this.dataset.feel || 'balanced';
    const feel = FEEL_CONFIGS[feelKey] || FEEL_CONFIGS.balanced;
    this._K = feel.K;
    this._C = 2 * Math.sqrt(this._K);
    this._lag = feel.lag;
    this._depthBlur = this.dataset.blur !== 'false';
    this._desktopStyle = this.dataset.style || 'ring';
    this._mobileStyle = this.dataset.mstyle || 'classic';
    this._fitDesktop = this.dataset.fit !== 'false';
    this._mHeightMode = this.dataset.mheightMode || 'custom';
    this._mHeightVh = Number(this.dataset.mheightVh || 109);
    this._autoplayEnabled = this.dataset.autoplay === 'true';
    this._speed = Math.max(1000, Number(this.dataset.speed || 5000));
    this._msgChoose = this.dataset.msgChoose || 'Pick a size for: [items]';
    this._msgError = this.dataset.msgError || 'Couldn’t add to bag. Please try again.';
    this._msgSoldout = this.dataset.msgSoldout || 'Sold out';

    // Clone original queue bodies so N = n * ceil(8 / n) = 12
    const origBodies = Array.from(this.querySelectorAll('[data-rw-model]'));
    for (let a = origBodies.length; a < this._N; a++) {
      const src = origBodies[a % this._n];
      const clone = src.cloneNode(true);
      clone.setAttribute('data-rw-clone', '');
      clone.dataset.index = String(a % this._n);
      const img = clone.querySelector('img');
      if (img) {
        img.loading = 'lazy';
      }
      this._actorsEl.appendChild(clone);
    }

    const allBodyEls = Array.from(this.querySelectorAll('[data-rw-model]'));
    this._bodies = allBodyEls.map((el, a) => ({
      a,
      lookIndex: a % this._n,
      el,
      hit: el.querySelector('[data-rw-go]'),
      w: 0,
      lastBlur: '',
      // Classic per-body spring state
      x: 0,
      v: 0,
      g: 0,
      from: 0,
      tripping: false,
      lastGoal: null,
    }));

    // Decode all model images
    this._initModelImages();
    this._detectAllFeet();

    // State
    this._isMobile = window.innerWidth <= 749;
    this._mode = this._isMobile ? this._mobileStyle : this._desktopStyle;
    this._W = 0;
    this._H = 0;
    this._unit = 200;
    this._fs = 1.08;
    this._latchedW = window.innerWidth;
    this._latchedVh = window.innerHeight;

    const startOffset = this._reducedMotion.matches ? 0 : 1.15;
    this._index = 0;
    this._target = 0;
    this._cur = -startOffset;
    this._vel = 0;
    this._still = startOffset === 0;
    this._initClassicBodies(startOffset);

    this._visible = true;
    this._revealed = false;
    this._rafId = null;
    this._lastTime = 0;

    // Autoplay state
    this._playing = false;
    this._autoTimer = null;
    this._panelHover = false;
    this._engaged = false;

    // Interaction state
    this._dragging = false;
    this._drag = null;
    this._suppressClickUntil = 0;
    this._wheelAcc = 0;
    this._wheelLockUntil = 0;

    // Lightbox state
    this._zoomed = false;
    this._lbCleanupTimer = null;

    // Mobile sheet host
    this._sheetHost = null;
    this._openSheetCard = null;
    this._pickerOriginMap = new WeakMap();

    // Custom cursor state
    this._cursorActive = false;
    this._cursorX = 0;
    this._cursorY = 0;
    this._cursorTx = 0;
    this._cursorTy = 0;
    this._cursorRaf = null;
    this._initCursor();

    // Initialize pickers/variants on all cards
    this._initAllPickers();

    // Intro reveal setup
    this.classList.add('rw--js');
    if (this._reducedMotion.matches) {
      this.classList.add('is-revealed');
      this._revealed = true;
    }

    // Measure & initial silent index setup
    this._measure();
    this._setStill(this._still);
    this._setIndex(0, true);
    this._renderAll();

    // Observers & listeners
    this._bindEvents();

    // Start entrance & autoplay
    if (!this._reducedMotion.matches && startOffset > 0) {
      this._setStill(false);
      this._kick();
    } else {
      this._setStill(true);
      this._renderAll();
    }

    if (this._autoplayEnabled && !this._reducedMotion.matches && !this._designMode) {
      this._play(true);
    }
  }

  disconnectedCallback() {
    this._disposed = true;

    // Stop every animation frame before tearing anything else down.
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (this._cursorRaf) {
      cancelAnimationFrame(this._cursorRaf);
      this._cursorRaf = null;
    }
    if (this._revealRaf) {
      cancelAnimationFrame(this._revealRaf);
      this._revealRaf = null;
    }

    // Timers
    if (this._autoTimer) {
      clearTimeout(this._autoTimer);
      this._autoTimer = null;
    }
    if (this._resizeTimer) {
      clearTimeout(this._resizeTimer);
      this._resizeTimer = null;
    }
    if (this._lbCleanupTimer) {
      clearTimeout(this._lbCleanupTimer);
      this._lbCleanupTimer = null;
    }

    // Observers
    if (this._visObserver) {
      this._visObserver.disconnect();
      this._visObserver = null;
    }
    if (this._revealObserver) {
      this._revealObserver.disconnect();
      this._revealObserver = null;
    }
    if (this._stageResizeObserver) {
      this._stageResizeObserver.disconnect();
      this._stageResizeObserver = null;
    }

    // Window / document listeners
    if (this._onWindowResize) {
      window.removeEventListener('resize', this._onWindowResize);
      this._onWindowResize = null;
    }
    if (this._onDocVisibility) {
      document.removeEventListener('visibilitychange', this._onDocVisibility);
      this._onDocVisibility = null;
    }
    if (this._onShopifySelect) {
      document.removeEventListener('shopify:block:select', this._onShopifySelect);
      this._onShopifySelect = null;
    }

    // Element-scoped listeners (stage / panel / section)
    this._unbindElementListeners();

    // Autoplay state
    this._playing = false;
    this._visible = false;
    this._engaged = false;
    this._panelHover = false;
    this._dragging = false;
    this._drag = null;

    // Mobile sheet host lives on <body>: it must be removed with the section.
    this._dockAllSheets();
    if (this._sheetHostCleanup) {
      this._sheetHostCleanup();
    }
    if (this._sheetHost) {
      this._sheetHost.remove();
      this._sheetHost = null;
    }
    this._openSheetCard = null;

    // Allow a clean remount (React remounting the element on edition change).
    this._inited = false;
  }

  /* ------------------------------------------------------------------------
     Image Decoding & Feet Detection
     ------------------------------------------------------------------------ */

  _initModelImages() {
    const imgs = this.querySelectorAll('[data-model-image]');
    imgs.forEach((img) => {
      const mark = () => img.classList.add('is-decoded');
      if (img.complete && img.naturalWidth > 0) {
        mark();
        if (typeof img.decode === 'function') {
          img.decode().then(() => {}, () => {});
        }
        return;
      }
      const onLoad = () => {
        if (this._disposed) return;
        mark();
        if (typeof img.decode === 'function') {
          img.decode().then(() => {}, () => {});
        }
      };
      this._listen(img, 'load', onLoad, { once: true });
      if (img.complete && img.naturalWidth > 0) {
        mark();
      }
    });
  }

  _detectAllFeet() {
    this._heroes.forEach((hero, lookIndex) => {
      const probeUrl = hero.dataset.probe;
      if (!probeUrl) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        if (this._disposed) return;
        try {
          if (!img.naturalWidth || !img.naturalHeight) return;
          const w = 48;
          const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, w, h);
          const pixels = ctx.getImageData(0, 0, w, h).data;
          const offset = detectFeetOffsetFromPixels(pixels, w, h);
          const val = offset.toFixed(4);
          hero.style.setProperty('--rw-foot', val);
          this._bodies.forEach((b) => {
            if (b.lookIndex === lookIndex) {
              b.el.style.setProperty('--rw-foot', val);
            }
          });
        } catch {
          // Tainted canvas silently keeps offset 0
        }
      };
      img.src = probeUrl;
    });
  }

  /* ------------------------------------------------------------------------
     Classic Body Initialization
     ------------------------------------------------------------------------ */

  _initClassicBodies(startOffset) {
    this._bodies.forEach((b) => {
      const goal = wrapN(b.a - this._target, this._N);
      b.x = goal + startOffset;
      b.g = goal + startOffset;
      b.v = 0;
      b.from = b.x;
      b.tripping = false;
      b.lastGoal = goal;
    });
  }

  /* ------------------------------------------------------------------------
     Measurement & Resize
     ------------------------------------------------------------------------ */

  _measureHeaderHeight() {
    const selectors = [
      '.shopify-section-group-header-group',
      '#shopify-section-header',
      '#shopify-section-announcement-bar',
    ];
    const seen = new Set();
    let total = 0;
    for (const sel of selectors) {
      document.querySelectorAll(sel).forEach((el) => {
        if (seen.has(el) || el.contains(this)) return;
        seen.add(el);
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return;
        const rect = el.getBoundingClientRect();
        if (rect.height > 0) total += rect.height;
      });
    }
    return total;
  }

  _measure() {
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const prevMobile = this._isMobile;
    this._isMobile = winW <= 749;
    this._mode = this._isMobile ? this._mobileStyle : this._desktopStyle;

    // Latch vh on mobile to ignore URL-bar resizes unless width changed or |ΔH| >= 160
    if (winW !== this._latchedW || Math.abs(winH - this._latchedVh) >= 160) {
      this._latchedW = winW;
      this._latchedVh = winH;
    }

    if (prevMobile && !this._isMobile) {
      this._dockAllSheets();
    }

    // Frame height
    let frameH;
    if (!this._isMobile) {
      if (this._fitDesktop) {
        const headerH = this._measureHeaderHeight();
        frameH = Math.max(380, Math.round(winH - headerH));
      } else {
        frameH = Math.max(380, winH);
      }
    } else if (this._mHeightMode === 'custom') {
      const pct = clamp(this._mHeightVh, 50, 120);
      frameH = Math.round((this._latchedVh * pct) / 100);
    } else {
      frameH = this._latchedVh;
    }
    this.style.setProperty('--rw-frame-h', `${frameH}px`);

    // Stage geometry
    const rect = this._stage.getBoundingClientRect();
    this._W = rect.width;
    this._H = rect.height;

    const anchor = computeHeroAnchor(this._mode, this._W, this._isMobile);
    this._fs = anchor.fs;
    const modelH = computeModelHeight(this._mode, this._H, this._isMobile);
    this._unit = computeUnit(this._mode, this._W, this._isMobile);

    this._stage.style.setProperty('--rw-model-h', `${modelH}px`);
    this._stage.style.setProperty('--rw-hx', `${anchor.hx}px`);
    this._stage.style.setProperty('--rw-hy', `${anchor.hy}px`);
    this._stage.style.setProperty('--rw-fs', String(this._fs));

    if (this._W > 0) {
      const axPct = ((anchor.hx / this._W) * 100).toFixed(2);
      this.style.setProperty('--rw-ax', `${axPct}%`);
    }

    // Measure body widths
    const fallbackW = modelH * 0.5625;
    this._bodies.forEach((b) => {
      b.w = b.el.offsetWidth || fallbackW;
    });

    // If mode switched across 749/750 boundary, sync positions cleanly
    if (prevMobile !== this._isMobile) {
      if (this._mode === 'classic') {
        this._initClassicBodies(0);
      } else {
        this._cur = this._target;
        this._vel = 0;
      }
      this._setStill(true);
      this._updateBodyAccessibility();
    }

    if (this._zoomed) {
      this._sizeLightboxModel();
    }

    this._renderAll();
  }

  /* ------------------------------------------------------------------------
     Rendering & Spring Loop
     ------------------------------------------------------------------------ */

  _put(body, x, bottom, scale, opacity, blur, z) {
    let op = opacity;
    if (isOffscreen(x, body.w, scale, this._W)) {
      op = 0;
    }

    const el = body.el;
    el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
    el.style.opacity = op.toFixed(3);
    el.style.zIndex = String(z);
    el.style.visibility = op < 0.01 ? 'hidden' : 'visible';
    el.style.pointerEvents = op < 0.5 ? 'none' : 'auto';

    const blurStr = op < 0.01 || blur <= 0.05 ? '' : `blur(${blur.toFixed(1)}px)`;
    if (body.lastBlur !== blurStr) {
      body.lastBlur = blurStr;
      el.style.filter = blurStr;
    }
  }

  _renderAll() {
    if (this._W <= 0 || this._H <= 0) return;

    if (this._mode === 'ring') {
      for (let i = 0; i < this._bodies.length; i++) {
        const b = this._bodies[i];
        const pose = computeRingPose(
          b.a,
          this._cur,
          this._N,
          this._W,
          this._H,
          this._isMobile,
          this._fs,
          this._still,
          this._depthBlur
        );
        this._put(b, pose.x, pose.bottom, pose.scale, pose.opacity, pose.blur, pose.z);
      }
      return;
    }

    // Classic mode
    for (let i = 0; i < this._bodies.length; i++) {
      const b = this._bodies[i];
      const goal = wrapN(b.a - this._target, this._N);
      const pose = computeClassicPose(
        b.x,
        b.from,
        goal,
        b.tripping,
        this._W,
        this._isMobile,
        this._still,
        this._depthBlur
      );
      this._put(b, pose.x, pose.bottom, pose.scale, pose.opacity, pose.blur, pose.z);
    }
  }

  _setStill(val) {
    if (this._still === val && this.classList.contains('rw--still') === val) return;
    this._still = val;
    this.classList.toggle('rw--still', val);
  }

  _kick() {
    if (this._disposed || this._rafId || !this._visible || document.hidden) return;
    this._lastTime = 0;
    this._rafId = requestAnimationFrame(this._tick);
  }

  _tick = (now) => {
    this._rafId = null;
    if (this._disposed || !this._visible || document.hidden) return;

    const dt = this._lastTime ? Math.min(0.034, (now - this._lastTime) / 1000) : 1 / 60;
    this._lastTime = now;

    if (this._reducedMotion.matches) {
      this._cur = this._target;
      this._vel = 0;
      this._bodies.forEach((b) => {
        const goal = wrapN(b.a - this._target, this._N);
        b.x = goal;
        b.g = goal;
        b.v = 0;
        b.tripping = false;
        b.lastGoal = goal;
      });
      this._setStill(!this._dragging);
      this._renderAll();
      if (this._dragging) {
        this._rafId = requestAnimationFrame(this._tick);
      }
      return;
    }

    let allSettled = true;

    if (this._mode === 'ring') {
      const next = stepRingSpring(this._cur, this._vel, this._target, dt, this._K, this._C);
      this._cur = next.cur;
      this._vel = next.vel;
      allSettled = next.settled;
    } else {
      for (let i = 0; i < this._bodies.length; i++) {
        const b = this._bodies[i];
        const goal = wrapN(b.a - this._target, this._N);
        const res = stepClassicBody(
          b,
          goal,
          dt,
          this._dragging,
          this._K,
          this._C,
          this._lag,
          this._N
        );
        b.x = res.x;
        b.v = res.v;
        b.g = res.g;
        b.from = res.from;
        b.tripping = res.tripping;
        b.lastGoal = res.lastGoal;
        if (!res.settled) allSettled = false;
      }
    }

    if (allSettled && !this._dragging) {
      this._setStill(true);
      this._renderAll();
      return;
    }

    this._setStill(false);
    this._renderAll();
    this._rafId = requestAnimationFrame(this._tick);
  };

  /* ------------------------------------------------------------------------
     Index, Navigation & Autoplay
     ------------------------------------------------------------------------ */

  _updateBodyAccessibility() {
    this._bodies.forEach((b) => {
      const k =
        this._mode === 'ring'
          ? computeRingRank(b.a, this._target, this._N)
          : Math.round(wrapN(b.a - Math.round(this._target), this._N));

      const interactive =
        this._mode === 'ring'
          ? k !== 0 && Math.abs(k) <= 2
          : k !== 0 && k <= 3;

      if (interactive) {
        b.el.removeAttribute('aria-hidden');
        if (b.hit) {
          b.hit.tabIndex = 0;
          b.hit.setAttribute('aria-hidden', 'false');
        }
      } else {
        b.el.setAttribute('aria-hidden', 'true');
        if (b.hit) {
          b.hit.tabIndex = -1;
          b.hit.setAttribute('aria-hidden', 'true');
        }
      }
    });
  }

  _setIndex(newIndex, silent = false) {
    const i = mod(newIndex, this._n);
    const prev = this._index;
    const changed = i !== prev;
    this._index = i;
    this._kick();
    this._updateBodyAccessibility();

    if (!changed && !silent) return;

    if (!silent) {
      if (this._zoomed) this._closeLightbox();
      if (this._isMobile) this._dockAllSheets();
    }

    const progress = ((i + 1) / this._n).toFixed(3);
    this.style.setProperty('--rw-progress', progress);

    // Toggle heroes
    this._heroes.forEach((hero, idx) => {
      const isOn = idx === i;
      const was = !silent && idx === prev && prev !== i;
      hero.classList.toggle('is-on', isOn);
      hero.classList.toggle('was', was);
      hero.setAttribute('aria-hidden', isOn ? 'false' : 'true');
      const zoomBtn = hero.querySelector('[data-rw-zoom]');
      if (zoomBtn) {
        zoomBtn.tabIndex = isOn ? 0 : -1;
      }
      if (isOn) {
        hero.querySelectorAll('[data-model-image]').forEach((img) => {
          if (img.complete && img.naturalWidth > 0) {
            img.classList.add('is-decoded');
          }
        });
      }
    });

    // Sweep
    if (!silent && !this._reducedMotion.matches) {
      this._stage.classList.remove('is-sweep');
      void this._stage.offsetWidth;
      this._stage.classList.add('is-sweep');
    }

    // Live region announcement
    const activeHero = this._heroes[i];
    if (!silent && this._liveEl && activeHero) {
      this._liveEl.textContent = activeHero.dataset.label || '';
    }

    // Ticks
    this._ticks.forEach((tick, idx) => {
      tick.setAttribute('aria-current', idx === i ? 'true' : 'false');
      tick.classList.toggle('is-past', idx < i);
    });

    // Panels
    this._panels.forEach((panel, idx) => {
      panel.hidden = idx !== i;
      if (!silent) {
        panel.classList.remove('is-in');
      }
    });

    const activePanel = this._panels[i];
    if (activePanel && !silent) {
      void activePanel.offsetWidth;
      activePanel.classList.add('is-in');
    }

    // Pieces label
    if (this._piecesEl && activePanel) {
      const tpl = activePanel.querySelector('template[data-rw-pieces-text]');
      const text = tpl ? tpl.content.textContent.trim() : '';
      this._piecesEl.textContent = text;
      if (!silent) {
        this._piecesEl.classList.remove('is-swap');
        void this._piecesEl.offsetWidth;
        this._piecesEl.classList.add('is-swap');
      }
    }

    this._clearHot();
    if (this._playing) {
      this._restartAutoplayCycle();
    }
  }

  _moveTo(T) {
    this._target = T;
    this._setStill(false);
    this._setIndex(mod(Math.round(T), this._n), false);
    this._kick();
  }

  _next() {
    this._moveTo(Math.round(this._target) + 1);
  }

  _prev() {
    this._moveTo(Math.round(this._target) - 1);
  }

  _go(i) {
    const d = shortestDelta(this._index, i, this._n);
    this._moveTo(Math.round(this._target) + d);
  }

  _play(on) {
    this._playing = Boolean(on);
    this.classList.toggle('is-playing', this._playing);
    if (this._autoBtn) {
      this._autoBtn.classList.toggle('is-playing', this._playing);
      this._autoBtn.setAttribute('aria-pressed', this._playing ? 'true' : 'false');
    }
    if (this._autoTimer) {
      clearTimeout(this._autoTimer);
      this._autoTimer = null;
    }
    this._ticks.forEach((t) => t.classList.remove('is-run'));

    if (this._playing) {
      this._restartAutoplayCycle();
    }
  }

  _restartAutoplayCycle() {
    if (this._autoTimer) {
      clearTimeout(this._autoTimer);
      this._autoTimer = null;
    }
    this._ticks.forEach((t) => t.classList.remove('is-run'));
    const curTick = this._ticks[this._index];
    if (curTick && this._playing) {
      void curTick.offsetWidth;
      curTick.classList.add('is-run');
    }
    if (!this._playing) return;
    this._autoTimer = setTimeout(() => {
      this._autoTimer = null;
      if (this._disposed) return;
      if (
        this._playing &&
        this._visible &&
        !this._dragging &&
        !document.hidden &&
        !this._panelHover &&
        !this._zoomed &&
        !this._engaged
      ) {
        this._next();
      } else if (this._playing) {
        this._restartAutoplayCycle();
      }
    }, this._speed);
  }

  _engage() {
    this._engaged = true;
    if (this._playing) {
      this._play(false);
    }
  }

  /* ------------------------------------------------------------------------
     Custom Cursor
     ------------------------------------------------------------------------ */

  _initCursor() {
    if (!this._cursorEl) return;
    if (!this._finePointer.matches) {
      this._cursorEl.remove();
      this._cursorEl = null;
      return;
    }
    this.classList.add('rw--cursor');
  }

  _updateCursorHover(target) {
    if (!this._cursorEl) return;
    if (this._dragging) {
      this._cursorEl.classList.remove('is-view', 'is-link');
      return;
    }
    const overZoom = Boolean(target && target.closest && target.closest('[data-rw-zoom]'));
    const overLink = Boolean(
      target && target.closest && target.closest('.rw__pin, [data-rw-go]')
    );
    this._cursorEl.classList.toggle('is-view', overZoom);
    this._cursorEl.classList.toggle('is-link', !overZoom && overLink);
  }

  _tickCursor = () => {
    this._cursorRaf = null;
    if (this._disposed || !this._cursorEl || !this._cursorActive) return;

    const factor = this._reducedMotion.matches ? 1 : 0.18;
    this._cursorX += (this._cursorTx - this._cursorX) * factor;
    this._cursorY += (this._cursorTy - this._cursorY) * factor;
    this._cursorEl.style.transform = `translate3d(${this._cursorX.toFixed(1)}px, ${this._cursorY.toFixed(1)}px, 0)`;

    const dist = Math.hypot(this._cursorTx - this._cursorX, this._cursorTy - this._cursorY);
    if (dist >= 0.2) {
      this._cursorRaf = requestAnimationFrame(this._tickCursor);
    }
  };

  /* ------------------------------------------------------------------------
     Hot Linking & Scrolling
     ------------------------------------------------------------------------ */

  _clearHot() {
    this.querySelectorAll('.is-hot').forEach((el) => el.classList.remove('is-hot'));
  }

  _hot(pinNum, shouldScroll = false) {
    this._clearHot();
    const n = String(pinNum);
    const pinContainer = this._zoomed ? this._lbStage : this._heroes[this._index];
    if (pinContainer) {
      const pin = pinContainer.querySelector(`[data-rw-pin="${n}"]`);
      if (pin) pin.classList.add('is-hot');
    }
    const panel = this._panels[this._index];
    if (!panel) return;
    const card = panel.querySelector(`[data-rw-card="${n}"]`);
    if (card) {
      card.classList.add('is-hot');
      if (shouldScroll) {
        this._revealCard(card, panel);
      }
    }
  }

  _revealCard(card, panel) {
    const list = panel.querySelector('.rw__items');
    const behavior = this._reducedMotion.matches ? 'auto' : 'smooth';
    if (list && list.scrollWidth > list.clientWidth + 2) {
      const cardRect = card.getBoundingClientRect();
      const listRect = list.getBoundingClientRect();
      list.scrollTo({
        left: list.scrollLeft + (cardRect.left - listRect.left) - 20,
        behavior,
      });
      return;
    }
    if (list && list.scrollHeight > list.clientHeight + 2) {
      list.scrollTo({
        top: Math.max(0, card.offsetTop - list.offsetTop - 12),
        behavior,
      });
      return;
    }
    const rect = card.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight - 140) {
      window.scrollBy({
        top: rect.top - 0.3 * window.innerHeight,
        behavior,
      });
    }
  }

  /* ------------------------------------------------------------------------
     Pickers, Size Sheet & Bag Actions
     ------------------------------------------------------------------------ */

  _initAllPickers() {
    this.querySelectorAll('[data-rw-card]').forEach((card) => {
      const picker = card.querySelector('[data-rw-picker]');
      if (!picker) return;
      this._pickerOriginMap.set(picker, card);
      this._syncPicker(card, picker, false);
    });
  }

  _getCardPicker(card) {
    let picker = card.querySelector('[data-rw-picker]');
    if (!picker && this._sheetHost) {
      const addBtn = card.querySelector('[data-rw-add]');
      const ctrlId = addBtn && addBtn.getAttribute('aria-controls');
      if (ctrlId) {
        picker = this._sheetHost.querySelector(`#${CSS.escape(ctrlId)}`);
      }
    }
    return picker;
  }

  _parseVariants(picker) {
    if (picker._variantsCache) return picker._variantsCache;
    const script = picker.querySelector('script[data-rw-variants]');
    if (!script) return [];
    try {
      picker._variantsCache = JSON.parse(script.textContent || '[]');
    } catch {
      picker._variantsCache = [];
    }
    return picker._variantsCache;
  }

  _syncPicker(card, picker, isUserChange) {
    const variants = this._parseVariants(picker);
    const fieldsets = Array.from(picker.querySelectorAll('.rw__opt'));
    const currentValues = fieldsets.map((fs) => {
      const checked = fs.querySelector('input[type="radio"]:checked');
      return checked ? checked.value : null;
    });

    fieldsets.forEach((fs, optIdx) => {
      fs.querySelectorAll('.rw__pill').forEach((pill) => {
        const input = pill.querySelector('input[type="radio"]');
        if (!input) return;
        const avail = isOptionValueAvailable(variants, currentValues, optIdx, input.value);
        pill.classList.toggle('is-unavailable', !avail);
      });
    });

    const match = findMatchingVariant(variants, currentValues);
    const confirmBtn = picker.querySelector('[data-rw-confirm]');
    const confirmLabel = picker.querySelector('[data-rw-confirm-label]');

    if (match && match.a) {
      card.dataset.selected = String(match.id);
      if (confirmBtn) confirmBtn.disabled = false;
      if (confirmLabel) confirmLabel.textContent = confirmLabel.dataset.add || 'Add to bag';
    } else {
      delete card.dataset.selected;
      if (confirmBtn) confirmBtn.disabled = true;
      if (confirmLabel) confirmLabel.textContent = this._msgSoldout;
    }

    if (isUserChange) {
      card.dataset.touched = '1';
    }
  }

  _ensureSheetHost() {
    if (this._sheetHost) return this._sheetHost;
    const host = document.createElement('div');
    host.className = 'rw-sheet-host';

    const scrim = document.createElement('button');
    scrim.type = 'button';
    scrim.className = 'rw__pick-scrim';
    scrim.setAttribute('data-rw-pick-close', '');
    scrim.tabIndex = -1;
    scrim.setAttribute('aria-hidden', 'true');
    host.appendChild(scrim);

    const onClick = (ev) => this._handleClick(ev);
    const onChange = (ev) => {
      this._engage();
      this._handleOptionChange(ev);
    };
    const onKeyDown = (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this._closeOpenSheet(true);
      }
    };

    host.addEventListener('click', onClick);
    host.addEventListener('change', onChange);
    host.addEventListener('keydown', onKeyDown);

    // The host is removed on disconnect, so its listeners die with it, but
    // detach them explicitly to be safe against any pending event dispatch.
    this._sheetHostCleanup = () => {
      host.removeEventListener('click', onClick);
      host.removeEventListener('change', onChange);
      host.removeEventListener('keydown', onKeyDown);
      this._sheetHostCleanup = null;
    };

    document.body.appendChild(host);
    this._sheetHost = host;
    return host;
  }

  _copyTokensToHost(host) {
    const cs = getComputedStyle(this);
    SHEET_TOKEN_NAMES.forEach((name) => {
      const val = cs.getPropertyValue(name);
      if (val) host.style.setProperty(name, val.trim());
    });
    host.style.fontFamily = cs.fontFamily;
    host.style.color = cs.color;
  }

  _openPicker(card) {
    if (card.classList.contains('is-added') || card.classList.contains('is-loading')) return;
    const picker = this._getCardPicker(card);
    if (!picker) return;
    const addBtn = card.querySelector('[data-rw-add]');

    if (this._isMobile) {
      // Only one sheet open at a time on phones
      if (this._openSheetCard && this._openSheetCard !== card) {
        this._closePicker(this._openSheetCard, false);
      }
      const host = this._ensureSheetHost();
      this._copyTokensToHost(host);
      picker.hidden = false;
      host.appendChild(picker);
      void host.offsetWidth;
      host.classList.add('is-open');
      this._openSheetCard = card;
      this.classList.add('rw--picking');
    } else {
      picker.hidden = false;
      const panel = card.closest('[data-rw-panel]');
      if (panel) this._revealCard(card, panel);
    }

    card.classList.add('is-picking');
    if (addBtn) addBtn.setAttribute('aria-expanded', 'true');

    const checked = picker.querySelector('input[type="radio"]:checked') ||
      picker.querySelector('input[type="radio"]');
    if (checked) {
      checked.focus({ preventScroll: true });
    }
  }

  _closePicker(card, returnFocus = false) {
    const picker = this._getCardPicker(card);
    const addBtn = card.querySelector('[data-rw-add]');

    if (picker) {
      picker.hidden = true;
      if (picker.parentElement !== card) {
        card.appendChild(picker);
      }
    }

    card.classList.remove('is-picking');
    if (addBtn && !card.classList.contains('is-added')) {
      addBtn.setAttribute('aria-expanded', 'false');
    }

    if (this._openSheetCard === card) {
      this._openSheetCard = null;
      this.classList.remove('rw--picking');
      if (this._sheetHost) {
        this._sheetHost.classList.remove('is-open');
      }
    }

    if (returnFocus && addBtn) {
      addBtn.focus({ preventScroll: true });
    }
  }

  _closeOpenSheet(returnFocus = false) {
    if (this._openSheetCard) {
      this._closePicker(this._openSheetCard, returnFocus);
      return true;
    }
    return false;
  }

  _dockAllSheets() {
    if (this._openSheetCard) {
      this._closePicker(this._openSheetCard, false);
    }
    if (this._sheetHost) {
      this._sheetHost.querySelectorAll('[data-rw-picker]').forEach((picker) => {
        const origin = this._pickerOriginMap.get(picker);
        picker.hidden = true;
        if (origin) {
          origin.appendChild(picker);
          origin.classList.remove('is-picking');
          const addBtn = origin.querySelector('[data-rw-add]');
          if (addBtn && !origin.classList.contains('is-added')) {
            addBtn.setAttribute('aria-expanded', 'false');
          }
        }
      });
      this._sheetHost.classList.remove('is-open');
    }
    this.classList.remove('rw--picking');
  }

  _markCardAdded(card) {
    card.classList.remove('is-loading');
    card.classList.add('is-added');
    this._closePicker(card, false);

    const addBtn = card.querySelector('[data-rw-add]');
    if (addBtn) {
      const addedLabel = addBtn.dataset.addedLabel || 'Added to bag';
      addBtn.setAttribute('aria-label', addedLabel);
      addBtn.removeAttribute('aria-expanded');
    }

    if (
      this._isMobile &&
      !this._reducedMotion.matches &&
      typeof navigator.vibrate === 'function'
    ) {
      try {
        navigator.vibrate(12);
      } catch {
        // Ignore vibrate errors
      }
    }

    const panel = card.closest('[data-rw-panel]');
    if (panel) {
      this._checkPanelComplete(panel);
    }
  }

  _checkPanelComplete(panel) {
    const cards = Array.from(panel.querySelectorAll('[data-rw-card]'));
    if (cards.length < 2) return;
    const allAdded = cards.every((c) => c.classList.contains('is-added'));
    if (allAdded) {
      panel.classList.add('is-complete');
      const msg = panel.querySelector('[data-rw-msg]');
      if (msg) msg.textContent = '';
    }
  }

  async _confirmCard(card) {
    if (card.classList.contains('is-added') || card.classList.contains('is-loading')) return;
    const picker = this._getCardPicker(card);
    if (picker) {
      this._syncPicker(card, picker, true);
    }
    card.dataset.touched = '1';

    const variantId = Number(card.dataset.selected);
    const panel = card.closest('[data-rw-panel]');
    const msgEl = panel && panel.querySelector('[data-rw-msg]');
    if (msgEl) msgEl.textContent = '';

    if (!Number.isSafeInteger(variantId)) {
      if (msgEl) msgEl.textContent = this._msgError;
      return;
    }

    card.classList.add('is-loading');
    try {
      if (!sharedBag) throw new Error('Bag unavailable');
      await sharedBag.add([{ id: variantId, quantity: 1 }]);
      this._markCardAdded(card);
    } catch {
      card.classList.remove('is-loading');
      if (msgEl) msgEl.textContent = this._msgError;
    }
  }

  async _addFullLook(panel) {
    if (!panel) return;
    if (panel.classList.contains('is-complete')) {
      const ids = Array.from(panel.querySelectorAll('[data-rw-card]'))
        .map((c) => Number(c.dataset.selected || c.dataset.variantId))
        .filter((id) => Number.isSafeInteger(id));
      const targetUrl =
        sharedBag && typeof sharedBag.buildStoreImportUrl === 'function'
          ? sharedBag.buildStoreImportUrl(ids)
          : 'https://snidel-store-web.vercel.app/shop';
      const opened = window.open(targetUrl, '_blank', 'noopener,noreferrer');
      if (!opened) {
        window.location.href = targetUrl;
      }
      return;
    }
    const cta = panel.querySelector('[data-rw-all]');
    if (!cta || cta.classList.contains('is-loading')) return;

    const msgEl = panel.querySelector('[data-rw-msg]');
    if (msgEl) msgEl.textContent = '';

    const cards = Array.from(panel.querySelectorAll('[data-rw-card]')).filter(
      (c) => !c.classList.contains('is-added') && !c.classList.contains('is-soldout')
    );

    const ready = [];
    const pending = [];

    for (const card of cards) {
      const directId = card.dataset.variantId ? Number(card.dataset.variantId) : null;
      const selectedId = card.dataset.selected ? Number(card.dataset.selected) : null;
      if (Number.isSafeInteger(directId)) {
        ready.push({ card, id: directId });
      } else if (card.dataset.touched === '1' && Number.isSafeInteger(selectedId)) {
        ready.push({ card, id: selectedId });
      } else {
        pending.push(card);
      }
    }

    if (ready.length > 0) {
      cta.classList.add('is-loading');
      ready.forEach(({ card }) => card.classList.add('is-loading'));
      try {
        if (!sharedBag) throw new Error('Bag unavailable');
        await sharedBag.add(ready.map(({ id }) => ({ id, quantity: 1 })));
        ready.forEach(({ card }) => this._markCardAdded(card));
      } catch {
        ready.forEach(({ card }) => card.classList.remove('is-loading'));
        if (msgEl) msgEl.textContent = this._msgError;
      } finally {
        cta.classList.remove('is-loading');
      }
    }

    if (pending.length > 0) {
      if (this._isMobile) {
        this._openPicker(pending[0]);
      } else {
        pending.forEach((card) => this._openPicker(card));
      }
      this._revealCard(pending[0], panel);
      const names = pending.map((c) => c.dataset.title || '').filter(Boolean).join(', ');
      if (msgEl) {
        msgEl.textContent = this._msgChoose.replace('[items]', names);
      }
    }
  }

  /* ------------------------------------------------------------------------
     Lightbox ("View look" popup) with FLIP grow/shrink
     ------------------------------------------------------------------------ */

  _sizeLightboxModel() {
    if (!this._lbStage) return;
    const model = this._lbStage.querySelector('.rw__lb-model');
    if (!model) return;
    const rect = this._lbStage.getBoundingClientRect();
    const h = Math.max(160, Math.min(rect.height, rect.width / 0.5625));
    model.style.setProperty('--rw-model-h', `${Math.round(h)}px`);
    const img = model.querySelector('img');
    if (img) {
      img.sizes = `${Math.round(h * 0.5625)}px`;
    }
  }

  _openLightbox() {
    if (this._zoomed || !this._lbEl || !this._lbStage) return;
    if (this._lbCleanupTimer) {
      clearTimeout(this._lbCleanupTimer);
      this._lbCleanupTimer = null;
    }

    this._engage();
    this._clearHot();

    const hero = this._heroes[this._index];
    if (!hero) return;
    const srcFigure = hero.querySelector('.rw__figure');
    const srcShadow = hero.querySelector('.rw__shadow');
    if (!srcFigure) return;

    const aRect = srcFigure.getBoundingClientRect();

    this._lbStage.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'rw__lb-model';

    const footVal = hero.style.getPropertyValue('--rw-foot');
    if (footVal) wrapper.style.setProperty('--rw-foot', footVal);

    if (srcShadow) {
      wrapper.appendChild(srcShadow.cloneNode(true));
    }

    const figClone = srcFigure.cloneNode(true);
    const zoomBtn = figClone.querySelector('[data-rw-zoom]');
    if (zoomBtn) zoomBtn.remove();

    figClone.querySelectorAll('[data-rw-pin]').forEach((pin) => {
      pin.tabIndex = 0;
    });

    figClone.querySelectorAll('img').forEach((img) => {
      img.loading = 'eager';
      img.classList.add('is-decoded');
    });

    wrapper.appendChild(figClone);
    this._lbStage.appendChild(wrapper);

    // Kicker & name
    const word = this._lbEl.dataset.word || 'Look';
    const padded = String(this._index + 1).padStart(2, '0');
    if (this._lbKicker) this._lbKicker.textContent = `${word} ${padded}`;
    if (this._lbName) this._lbName.textContent = hero.dataset.name || '';

    this._sizeLightboxModel();

    this._zoomed = true;
    this.classList.add('rw--zoom');
    this._lbEl.setAttribute('aria-hidden', 'false');

    if (!this._reducedMotion.matches && aRect.height > 0) {
      const bRect = figClone.getBoundingClientRect();
      if (bRect.height > 0) {
        const dx = aRect.left - bRect.left;
        const dy = aRect.bottom - bRect.bottom;
        const scale = aRect.height / bRect.height;

        wrapper.style.transformOrigin = '0 100%';
        wrapper.style.transition = 'none';
        wrapper.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
        void wrapper.offsetWidth;
        wrapper.style.transition = '';
        wrapper.style.transform = '';
      }
    }

    const closeBtn = this._lbEl.querySelector('[data-rw-zoom-close]');
    if (closeBtn) {
      closeBtn.focus({ preventScroll: true });
    }
  }

  _closeLightbox() {
    if (!this._zoomed || !this._lbEl || !this._lbStage) return;
    const focusInside = this._lbEl.contains(document.activeElement);

    const wrapper = this._lbStage.querySelector('.rw__lb-model');
    const hero = this._heroes[this._index];
    const srcFigure = hero && hero.querySelector('.rw__figure');

    if (!this._reducedMotion.matches && wrapper && srcFigure) {
      const aRect = srcFigure.getBoundingClientRect();
      const bRect = wrapper.querySelector('.rw__figure')?.getBoundingClientRect();
      if (aRect.height > 0 && bRect && bRect.height > 0) {
        const dx = aRect.left - bRect.left;
        const dy = aRect.bottom - bRect.bottom;
        const scale = aRect.height / bRect.height;
        wrapper.style.transformOrigin = '0 100%';
        wrapper.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
      }
    }

    this._zoomed = false;
    this.classList.remove('rw--zoom');
    this._lbEl.setAttribute('aria-hidden', 'true');
    this._clearHot();

    const delay = this._reducedMotion.matches ? 0 : 950;
    if (this._lbCleanupTimer) clearTimeout(this._lbCleanupTimer);
    this._lbCleanupTimer = setTimeout(() => {
      this._lbCleanupTimer = null;
      if (this._disposed) return;
      if (!this._zoomed && this._lbStage) {
        this._lbStage.innerHTML = '';
      }
    }, delay);

    if (focusInside && this._stage) {
      this._stage.focus({ preventScroll: true });
    }
  }

  /* ------------------------------------------------------------------------
     Event Binding & Handlers
     ------------------------------------------------------------------------ */

  /**
   * Registers a DOM listener and remembers it so `disconnectedCallback()` can
   * detach every single one of them (no orphan handlers after a remount).
   */
  _listen(target, type, handler, options) {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(type, handler, options);
    if (!this._listeners) this._listeners = [];
    this._listeners.push({ target, type, handler, options });
  }

  _unbindElementListeners() {
    if (!this._listeners) return;
    for (const { target, type, handler, options } of this._listeners) {
      try {
        target.removeEventListener(type, handler, options);
      } catch {
        // Ignore removal errors on detached nodes
      }
    }
    this._listeners = [];
  }

  _bindEvents() {
    // Visibility observer (gates rAF & autoplay)
    this._visObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        this._visible = Boolean(entry && entry.isIntersecting);
        if (this._visible) {
          this._kick();
        }
      },
      { threshold: 0 }
    );
    this._visObserver.observe(this);

    // Intro reveal observer
    if (!this._revealed) {
      this._revealObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            this._revealObserver.disconnect();
            this._revealObserver = null;
            this._revealRaf = requestAnimationFrame(() => {
              this._revealRaf = requestAnimationFrame(() => {
                this._revealRaf = null;
                if (this._disposed) return;
                this._revealed = true;
                this.classList.add('is-revealed');
              });
            });
          }
        },
        { threshold: 0, rootMargin: '0px 0px -22% 0px' }
      );
      this._revealObserver.observe(this);
    }

    // ResizeObserver on stage + debounced window resize
    this._stageResizeObserver = new ResizeObserver(() => {
      this._measure();
    });
    this._stageResizeObserver.observe(this._stage);

    this._onWindowResize = () => {
      if (this._disposed) return;
      if (this._resizeTimer) clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => {
        this._resizeTimer = null;
        if (this._disposed) return;
        this._measure();
      }, 120);
    };
    window.addEventListener('resize', this._onWindowResize, { passive: true });

    this._onDocVisibility = () => {
      if (!document.hidden && this._visible) {
        this._kick();
      }
    };
    document.addEventListener('visibilitychange', this._onDocVisibility);

    // Shopify editor hook
    this._onShopifySelect = (ev) => {
      const idx = this._heroes.findIndex((h) => h.contains(ev.target));
      if (idx >= 0) this._go(idx);
    };
    document.addEventListener('shopify:block:select', this._onShopifySelect);

    // Stage pointer drag / swipe
    this._listen(this._stage, 'pointerdown', (ev) => this._onPointerDown(ev));
    this._listen(this._stage, 'pointermove', (ev) => this._onPointerMove(ev));
    this._listen(this._stage, 'pointerup', (ev) => this._onPointerEnd(ev));
    this._listen(this._stage, 'pointercancel', (ev) => this._onPointerEnd(ev));

    // Custom cursor leave
    this._listen(this._stage, 'pointerleave', () => {
      if (!this._cursorEl) return;
      this._cursorActive = false;
      this._cursorEl.classList.remove('is-on', 'is-link', 'is-view');
    });

    // Suppress click for 60ms after drag
    this._listen(
      this._stage,
      'click',
      (ev) => {
        if (performance.now() < this._suppressClickUntil) {
          ev.preventDefault();
          ev.stopPropagation();
        }
      },
      true
    );

    // Horizontal trackpad wheel
    this._listen(
      this._stage,
      'wheel',
      (ev) => {
        if (this._zoomed) return;
        if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return;
        ev.preventDefault();
        const now = performance.now();
        if (now < this._wheelLockUntil) return;
        this._wheelAcc += ev.deltaX;
        if (Math.abs(this._wheelAcc) > 45) {
          if (this._wheelAcc > 0) this._next();
          else this._prev();
          this._wheelAcc = 0;
          this._wheelLockUntil = now + 520;
        }
      },
      { passive: false }
    );

    // Keyboard navigation on stage & Escape anywhere in section
    this._listen(this._stage, 'keydown', (ev) => {
      if (this._zoomed) return;
      if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        this._next();
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        this._prev();
      }
    });

    this._listen(this, 'keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (this._closeOpenSheet(true)) {
          ev.preventDefault();
        } else if (this._zoomed) {
          ev.preventDefault();
          this._closeLightbox();
        }
      }
    });

    // Panel hover pauses autoplay advance
    if (this._panelEl) {
      this._listen(this._panelEl, 'pointerenter', (ev) => {
        if (ev.pointerType !== 'mouse') return;
        this._panelHover = true;
      });
      this._listen(this._panelEl, 'pointerleave', (ev) => {
        if (ev.pointerType !== 'mouse') return;
        this._panelHover = false;
        if (this._playing) this._restartAutoplayCycle();
      });

      // Row hover hot-linking
      this._listen(this._panelEl, 'pointerover', (ev) => {
        if (ev.pointerType !== 'mouse') return;
        const card = ev.target.closest('[data-rw-card]');
        if (card) {
          this._hot(card.dataset.rwCard, false);
        }
      });
      this._listen(this._panelEl, 'pointerout', (ev) => {
        if (ev.pointerType !== 'mouse') return;
        const card = ev.target.closest('[data-rw-card]');
        if (card && !card.contains(ev.relatedTarget)) {
          this._clearHot();
        }
      });

      // Engage on interactive clicks inside panel
      this._listen(this._panelEl, 'click', (ev) => {
        if (ev.target.closest('button, a, input, select, label')) {
          this._engage();
        }
      });

      // Option change inside panel
      this._listen(this._panelEl, 'change', (ev) => {
        this._engage();
        this._handleOptionChange(ev);
      });
    }

    // Delegated clicks on section
    this._listen(this, 'click', (ev) => this._handleClick(ev));
  }

  _onPointerDown(ev) {
    if (this._zoomed) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;

    this._drag = {
      id: ev.pointerId,
      type: ev.pointerType,
      sx: ev.clientX,
      sy: ev.clientY,
      dx: 0,
      t: this._target,
      active: false,
      abandoned: false,
      samples: [{ x: ev.clientX, time: performance.now() }],
    };
  }

  _onPointerMove(ev) {
    // Update custom cursor on mouse move
    if (this._cursorEl && ev.pointerType === 'mouse') {
      const rect = this._stage.getBoundingClientRect();
      this._cursorTx = ev.clientX - rect.left;
      this._cursorTy = ev.clientY - rect.top;
      if (!this._cursorActive) {
        this._cursorActive = true;
        this._cursorX = this._cursorTx;
        this._cursorY = this._cursorTy;
        this._cursorEl.style.transform = `translate3d(${this._cursorX.toFixed(1)}px, ${this._cursorY.toFixed(1)}px, 0)`;
        this._cursorEl.classList.add('is-on');
      }
      this._updateCursorHover(ev.target);
      if (!this._cursorRaf) {
        this._cursorRaf = requestAnimationFrame(this._tickCursor);
      }
    }

    const d = this._drag;
    if (!d || d.id !== ev.pointerId || d.abandoned) return;

    if (ev.pointerType === 'mouse' && (ev.buttons & 1) === 0) {
      this._onPointerEnd(ev);
      return;
    }

    const dx = ev.clientX - d.sx;
    const dy = ev.clientY - d.sy;
    d.dx = dx;

    if (!d.active) {
      if (Math.abs(dy) > 10 && Math.abs(dx) <= 1.2 * Math.abs(dy)) {
        d.abandoned = true;
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        d.active = true;
        this._dragging = true;
        this.classList.add('is-dragging');
        this._setStill(false);
        this._updateCursorHover(null);
        try {
          this._stage.setPointerCapture(ev.pointerId);
        } catch {
          // Ignore capture errors
        }
      } else {
        return;
      }
    }

    const now = performance.now();
    d.samples.push({ x: ev.clientX, time: now });
    if (d.samples.length > 6) d.samples.shift();

    this._target = d.t - dx / this._unit;
    this._kick();
  }

  _onPointerEnd(ev) {
    const d = this._drag;
    if (!d || d.id !== ev.pointerId) return;
    this._drag = null;

    if (!d.active) return;

    this._dragging = false;
    this.classList.remove('is-dragging');
    this._suppressClickUntil = performance.now() + 60;
    this._updateCursorHover(ev.target);

    try {
      if (this._stage.hasPointerCapture(ev.pointerId)) {
        this._stage.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const dt = Math.max(1, last.time - first.time);
    const vx = (last.x - first.x) / dt; // px/ms
    const sign = -1;
    const from = Math.round(d.t);

    if (this._isMobile) {
      if (Math.abs(d.dx) > 30 || Math.abs(vx) > 0.3) {
        const dir = d.dx > 0 ? 1 : -1;
        this._moveTo(from + sign * dir);
      } else {
        this._moveTo(from);
      }
      return;
    }

    // Desktop momentum
    let i = Math.round(this._target + (sign * vx * 160) / this._unit);
    if (i === from && Math.abs(vx) > 0.3) {
      i = from + sign * (vx > 0 ? 1 : -1);
    }
    i = clamp(i, from - 2, from + 2);
    this._moveTo(i);
  }

  _handleOptionChange(ev) {
    const input = ev.target.closest('input[data-rw-option]');
    if (!input) return;
    const picker = input.closest('[data-rw-picker]');
    if (!picker) return;
    const card = this._pickerOriginMap.get(picker) || picker.closest('[data-rw-card]');
    if (!card) return;
    this._syncPicker(card, picker, true);
  }

  _handleClick(ev) {
    const target = ev.target;
    if (!(target instanceof Element)) return;

    // 1. pick-close
    if (target.closest('[data-rw-pick-close]')) {
      this._closeOpenSheet(true);
      return;
    }

    // 2. popup close button
    if (target.closest('[data-rw-zoom-close]')) {
      this._closeLightbox();
      return;
    }

    // 3. click on popup backdrop or popup stage (beside model)
    if (this._zoomed && (target === this._lbEl || target === this._lbStage)) {
      this._closeLightbox();
      return;
    }

    // 4. [data-rw-zoom] opens popup
    if (target.closest('[data-rw-zoom]')) {
      this._openLightbox();
      return;
    }

    // 5. next
    if (target.closest('[data-rw-next]')) {
      this._next();
      return;
    }

    // 6. prev
    if (target.closest('[data-rw-prev]')) {
      this._prev();
      return;
    }

    // 7. tick: go(i)
    const tickBtn = target.closest('[data-rw-tick]');
    if (tickBtn) {
      const idx = Number(tickBtn.dataset.rwTick);
      if (Number.isInteger(idx)) this._go(idx);
      return;
    }

    // 8. autoplay toggle
    if (target.closest('[data-rw-auto]')) {
      if (!this._playing) {
        this._engaged = false;
      }
      this._play(!this._playing);
      return;
    }

    // 9. pin: engage, then hot(n, scroll=true)
    const pinBtn = target.closest('[data-rw-pin]');
    if (pinBtn) {
      this._engage();
      this._hot(pinBtn.dataset.rwPin, true);
      return;
    }

    // 10. queue body [data-rw-go]
    const goBtn = target.closest('[data-rw-go]');
    if (goBtn) {
      const bodyEl = goBtn.closest('[data-rw-model]');
      const bodyObj = this._bodies.find((b) => b.el === bodyEl);
      if (bodyObj) {
        const k =
          this._mode === 'ring'
            ? computeRingRank(bodyObj.a, this._target, this._N)
            : Math.round(wrapN(bodyObj.a - Math.round(this._target), this._N));
        if (k === 0) {
          this._openLightbox();
        } else if (Math.abs(k) < this._n) {
          this._moveTo(Math.round(this._target) + k);
        }
      }
      return;
    }

    // 11. size confirm
    const confirmBtn = target.closest('[data-rw-confirm]');
    if (confirmBtn) {
      const picker = confirmBtn.closest('[data-rw-picker]');
      const card =
        (picker && this._pickerOriginMap.get(picker)) ||
        confirmBtn.closest('[data-rw-card]');
      if (card) this._confirmCard(card);
      return;
    }

    // 12. plus button
    const addBtn = target.closest('[data-rw-add]');
    if (addBtn) {
      const card = addBtn.closest('[data-rw-card]');
      if (!card || card.classList.contains('is-added') || card.classList.contains('is-loading')) {
        return;
      }
      if (card.classList.contains('is-picking')) {
        this._closePicker(card, false);
      } else {
        this._openPicker(card);
      }
      return;
    }

    // 13. add full look
    const allBtn = target.closest('[data-rw-all]');
    if (allBtn) {
      const panel = allBtn.closest('[data-rw-panel]');
      this._addFullLook(panel);
    }
  }
}

export function registerRunwaySection() {
  if (!customElements.get('runway-section')) {
    customElements.define('runway-section', RunwaySection);
  }
}

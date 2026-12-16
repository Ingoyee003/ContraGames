/* ContraGames Web Gaming Platform — Auto Device Detection, Router & Unity WebGL Loader */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('cg:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('cg:' + k, JSON.stringify(v)); } catch {} }
  };

  const GENRES = [
    { name: 'Action', hue: 12 },
    { name: 'Racing', hue: 24 },
    { name: 'Shooter', hue: 235 },
    { name: 'Arcade', hue: 162 },
    { name: 'Runner', hue: 192 },
    { name: 'Puzzle', hue: 274 },
    { name: 'Sports', hue: 142 },
    { name: 'Strategy', hue: 215 },
    { name: 'Casual', hue: 325 },
    { name: 'Multiplayer', hue: 46 }
  ];

  const HEART_SVG = '<svg viewBox="0 0 24 24"><path d="M12 20.5S3.5 15 3.5 8.9A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8.5 1.9C20.5 15 12 20.5 12 20.5Z"/></svg>';
  const ADSENSE_CLIENT = 'ca-pub-5555588461149380';
  const AD_SLOTS = { banner: '', card: '' };
  const app = $('#app');

  function adUnitMarkup({ kind = 'banner', format = 'auto', slot = '', label = '' } = {}) {
    const isSide = kind === 'side-card';
    const isCard = kind === 'card' || isSide;
    const slotAttr = slot ? ` data-ad-slot="${esc(slot)}"` : '';
    const cls = isSide ? 'ad-shell ad-card ad-side' : isCard ? 'ad-shell ad-card' : 'ad-shell ad-banner';
    const dim = label || (isSide ? 'Sidebar Card · Auto' : isCard ? '300×250 Display Card' : 'Responsive Ad Banner');
    const title = isCard ? 'Ad Card Slot' : 'Ad Banner Slot';
    const note = slot
      ? `Slot #${esc(slot)} · Live ads load on contragames.online`
      : 'AdSense Auto Ads active · Paste optional manual slot ID in AD_SLOTS';
    return `
      <aside class="${cls}" aria-label="Advertisement">
        <div class="ad-head">
          <span class="ad-label">Advertisement</span>
          <span class="ad-dim">${esc(dim)}</span>
        </div>
        <div class="ad-stage">
          <ins class="adsbygoogle"
            style="display:block"
            data-ad-client="${ADSENSE_CLIENT}"${slotAttr}
            data-ad-format="${esc(format)}"
            data-full-width-responsive="true"></ins>
          <div class="ad-placeholder" aria-hidden="true">
            <strong>${title}</strong>
            <span>${note}</span>
          </div>
        </div>
      </aside>`;
  }

  function initAds(root = document) {
    root.querySelectorAll('ins.adsbygoogle').forEach(ins => {
      if (ins.dataset.cgInit || !ins.dataset.adSlot) return;
      ins.dataset.cgInit = '1';
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
    });
  }

  let MANIFEST = [];
  let DRAFTS = store.get('drafts', []);
  let favs = new Set(store.get('favs', []));
  let likes = new Set(store.get('likes', []));
  let recent = store.get('recent', []);

  const state = {
    view: 'home',
    q: '',
    cat: 'all',
    orient: 'any',
    deviceFilter: 'auto',
    sort: 'featured'
  };

  function detectDevice() {
    const coarse = matchMedia('(pointer: coarse)').matches;
    const uaMobile = (navigator.userAgentData && typeof navigator.userAgentData.mobile === 'boolean')
      ? navigator.userAgentData.mobile
      : /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);
    return (uaMobile || (coarse && window.innerWidth <= 1024) || window.innerWidth <= 760) ? 'mobile' : 'desktop';
  }

  let CURRENT_DEVICE = detectDevice();
  function syncDevice(rerender = false) {
    const next = detectDevice();
    const changed = next !== CURRENT_DEVICE;
    CURRENT_DEVICE = next;
    document.documentElement.dataset.device = CURRENT_DEVICE;
    const dp = $('#device-pill');
    if (dp) dp.textContent = CURRENT_DEVICE === 'mobile' ? 'Mobile' : 'Web';
    if (changed && rerender && !location.hash.startsWith('#play-')) route();
  }

  const PREVIEW_TEMPLATE = prep({
    id: 'preview-stage',
    isPreview: true,
    title: 'Unity WebGL Player Stage',
    engine: 'unity-webgl',
    status: 'live',
    cats: ['Action', 'Arcade'],
    tags: ['unity', 'webgl', 'sandbox'],
    devices: ['desktop', 'mobile'],
    orientation: 'portrait',
    input: 'touch',
    src: 'games/_template-unity-webgl/index.html',
    desc: 'Interactive preview of the ContraGames Unity WebGL iframe container with automatic Web/Mobile environment detection.',
    controlsDesktop: 'Keyboard and mouse inputs are forwarded directly to your Unity WebGL build.',
    controlsMobile: 'Touch, swipe, and virtual stick inputs are forwarded directly to your Unity WebGL build.',
    controls: 'Automatically switches guidance between Web keyboard/mouse and Mobile touch.',
    added: '2026-12-07',
    hue: [224, 278]
  });

  function prep(g) {
    const copy = { ...g };
    copy.cats = Array.isArray(copy.cats) && copy.cats.length ? copy.cats : [copy.cat || 'Action'];
    copy.tags = Array.isArray(copy.tags) ? copy.tags : [];
    copy.orientation = copy.orientation || 'landscape';
    copy.devices = Array.isArray(copy.devices) && copy.devices.length ? copy.devices : ['desktop', 'mobile'];
    copy.input = copy.input || 'touch';
    copy.status = copy.status || (copy.src ? 'live' : 'coming-soon');
    copy.engine = copy.engine || 'unity-webgl';
    copy.rating = Number(copy.rating) || 95;
    copy.plays = Number(copy.plays) || 0;
    copy.hue = Array.isArray(copy.hue) && copy.hue.length === 2 ? copy.hue : [hash(copy.id) % 360, (hash(copy.id) + 56) % 360];
    copy._t = norm(copy.title);
    copy._s = norm([copy.title, copy.cats.join(' '), copy.tags.join(' '), copy.engine].join(' '));
    copy._d = copy.added ? Date.parse(copy.added) || 0 : 0;
    return copy;
  }

  function allEntries() {
    const map = new Map();
    MANIFEST.forEach(item => { if (item && item.id) map.set(item.id, prep(item)); });
    DRAFTS.forEach(item => { if (item && item.id) map.set(item.id, prep({ ...item, isDraft: true })); });
    return [...map.values()];
  }

  const liveGames = () => allEntries().filter(g => g.status === 'live' && g.src);
  const upcomingGames = () => allEntries().filter(g => g.status !== 'live' || !g.src);
  const findById = id => (id === PREVIEW_TEMPLATE.id ? PREVIEW_TEMPLATE : allEntries().find(g => g.id === id) || null);

  function toast(msg) {
    const stack = $('#toast-stack');
    const item = document.createElement('div');
    item.className = 'toast';
    item.textContent = msg;
    stack.appendChild(item);
    setTimeout(() => item.remove(), 2400);
  }

  function validFavIds() {
    if (!MANIFEST.length) return [...favs];
    const valid = new Set(liveGames().map(g => g.id));
    return [...favs].filter(id => valid.has(id));
  }

  function pruneSavedState() {
    if (!MANIFEST.length) return;
    const valid = new Set(liveGames().map(g => g.id));
    const cleanFavs = [...favs].filter(id => valid.has(id));
    if (cleanFavs.length !== favs.size) {
      favs = new Set(cleanFavs);
      store.set('favs', cleanFavs);
    }
    const cleanRecent = recent.filter(id => valid.has(id));
    if (cleanRecent.length !== recent.length) {
      recent = cleanRecent;
      store.set('recent', cleanRecent);
    }
  }

  function syncBadges() {
    const n = MANIFEST.length ? validFavIds().length : 0;
    const sideBadge = $('#saved-count');
    if (sideBadge) sideBadge.textContent = n;
    const topBadge = $('#top-saved-count');
    if (topBadge) {
      topBadge.textContent = n;
      topBadge.hidden = n === 0;
    }
    const dockBadge = $('#dock-saved-count');
    if (dockBadge) {
      dockBadge.textContent = n;
      dockBadge.hidden = n === 0;
    }
    const savedPill = $('#saved-count-pill');
    if (savedPill) savedPill.textContent = `${n} ${n === 1 ? 'game' : 'games'}`;
    const clearBtn = $('#clear-saved-btn');
    if (clearBtn) clearBtn.hidden = n === 0;
  }

  function syncFavButtons(id) {
    const isFav = favs.has(id);
    $$('.fav-btn').forEach(btn => {
      if (btn.dataset.id === id) btn.setAttribute('aria-pressed', String(isFav));
    });
    const playFav = $('#fav-btn');
    if (playFav && playFav.dataset.id === id) {
      playFav.setAttribute('aria-pressed', String(isFav));
      playFav.textContent = isFav ? 'Saved' : 'Save';
    }
  }

  function toggleFav(id) {
    const adding = !favs.has(id);
    if (adding) { favs.add(id); toast('Saved to Favorites'); }
    else { favs.delete(id); toast('Removed from Saved'); }
    store.set('favs', [...favs]);
    syncBadges();
    syncFavButtons(id);

    if (state.view === 'saved' && $('#grid')) {
      if (!adding) {
        const card = $(`#grid .card[data-id="${CSS.escape(id)}"]`);
        if (card) {
          card.classList.add('card--leaving');
          setTimeout(() => {
            if (state.view === 'saved' && $('#grid')) paintCatalog();
          }, 190);
        } else {
          paintCatalog();
        }
      } else {
        paintCatalog();
      }
    }
  }

  function coverMarkup(g) {
    const inner = g.thumb
      ? `<img src="${esc(g.thumb)}" alt="${esc(g.title)}" loading="lazy" decoding="async">`
      : `<span class="init">${esc(g.title.slice(0, 2).toUpperCase())}</span>`;
    return `
      <div class="cover" style="--h1:${g.hue[0]};--h2:${g.hue[1]}">
        ${inner}
        <span class="play-hover"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 3.2v9.6a.7.7 0 0 0 1.07.6l7.8-4.8a.7.7 0 0 0 0-1.2l-7.8-4.8A.7.7 0 0 0 4 3.2Z"/></svg>Play</span>
      </div>`;
  }

  function cardEl(g, compact = false) {
    const card = document.createElement('article');
    const size = compact ? 'sm' : (g.size === 'lg' ? 'lg' : (g.size === 'wide' ? 'wide' : 'sm'));
    card.className = `card card--${size}`;
    card.dataset.id = g.id;
    card.style.setProperty('--h1', g.hue[0]);
    card.style.setProperty('--h2', g.hue[1]);
    card.innerHTML = `
      <a class="card-link" href="#play-${esc(g.id)}">
        ${coverMarkup(g)}
        <div class="card-meta">
          <h3>${esc(g.title)}</h3>
          <span>${esc(g.cats[0])}</span>
        </div>
      </a>
      <button class="fav-btn" data-id="${esc(g.id)}" type="button" aria-label="Favorite ${esc(g.title)}" aria-pressed="${favs.has(g.id)}">${HEART_SVG}</button>`;
    card.querySelector('.fav-btn').addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      toggleFav(g.id);
    });
    const triggerWarm = () => warmGame(g);
    card.addEventListener('pointerenter', triggerWarm, { once: true });
    card.addEventListener('touchstart', triggerWarm, { passive: true, once: true });
    card.addEventListener('focusin', triggerWarm, { once: true });
    return card;
  }

  const PREWARM_PRIORITY = ['crash', 'bottle-flip', 'bull-ride', 'knife-hit', 'ball-sort-up', 'bubble-pop', 'hole-arena', 'egg-drop', 'geometry-dash', 'hydraulic-press', 'pegrush', 'coin-flip', 'drop-stack', 'flappy-bird', 'dice', 'hi-lo', 'minegrid', 'fruit-ninja'];
  let prewarmAbort = null;
  let prewarmTimer = null;

  function canPrewarm() {
    const c = navigator.connection;
    if (c && (c.saveData || c.effectiveType === '2g' || c.effectiveType === 'slow-2g')) return false;
    return Boolean(window.ContraWebGL && typeof DecompressionStream === 'function');
  }

  function pausePrewarm() {
    if (prewarmTimer) { clearTimeout(prewarmTimer); prewarmTimer = null; }
    if (prewarmAbort) { prewarmAbort.abort(); prewarmAbort = null; }
  }

  function warmGame(g) {
    if (!g || g.status !== 'live' || !g.src || !canPrewarm()) return;
    if (!prewarmAbort || prewarmAbort.signal.aborted) prewarmAbort = new AbortController();
    window.ContraWebGL.prewarm(g.src, { signal: prewarmAbort.signal });
  }

  function scheduleIdleWarm() {
    pausePrewarm();
    if (!canPrewarm() || !MANIFEST.length || location.hash.startsWith('#play-')) return;
    prewarmTimer = setTimeout(async () => {
      if (location.hash.startsWith('#play-')) return;
      const ctrl = new AbortController();
      prewarmAbort = ctrl;
      const queueIds = [...new Set([...recent, ...PREWARM_PRIORITY])];
      for (const id of queueIds) {
        if (ctrl.signal.aborted || location.hash.startsWith('#play-')) break;
        const g = findById(id);
        if (g && g.status === 'live' && g.src) {
          await window.ContraWebGL.prewarm(g.src, { signal: ctrl.signal });
        }
      }
    }, 150);
  }

  function genreCounts(pool) {
    const counts = Object.fromEntries(GENRES.map(g => [g.name, 0]));
    pool.forEach(item => item.cats.forEach(c => { counts[c] = (counts[c] || 0) + 1; }));
    return counts;
  }

  function filterList(pool) {
    const toks = norm(state.q).split(/\s+/).filter(Boolean);
    let out = pool.filter(g => {
      if (state.view === 'saved' && !favs.has(g.id)) return false;
      if (state.cat !== 'all' && !g.cats.includes(state.cat)) return false;
      if (state.orient !== 'any' && g.orientation !== state.orient) return false;
      const devTarget = state.deviceFilter === 'auto' ? CURRENT_DEVICE : state.deviceFilter;
      if (devTarget !== 'all' && !g.devices.includes(devTarget)) return false;
      return true;
    });
    if (toks.length) {
      out = out.filter(g => toks.every(t => g._s.includes(t)));
    }
    const sortMode = state.view === 'trending' ? 'plays' : (state.view === 'new' ? 'new' : state.sort);
    if (sortMode === 'az') out.sort((a, b) => a._t.localeCompare(b._t));
    else if (sortMode === 'new') out.sort((a, b) => b._d - a._d);
    else if (sortMode === 'plays') out.sort((a, b) => b.plays - a.plays);
    else if (sortMode === 'top') out.sort((a, b) => b.rating - a.rating);
    else out.sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.plays - a.plays);
    return out;
  }

  function syncSidebar() {
    $$('[data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === state.view && state.cat === 'all'));
    $$('[data-dock]').forEach(b => b.classList.toggle('active', b.dataset.dock === state.view));

    const counts = genreCounts(allEntries());
    const sideCats = $('#side-cats');
    sideCats.innerHTML = '';
    Object.entries(counts).filter(([, n]) => n > 0).forEach(([cat, n]) => {
      const btn = document.createElement('button');
      btn.className = 'side-link' + (state.cat === cat ? ' active' : '');
      btn.type = 'button';
      btn.innerHTML = `<span>${esc(cat)}</span><em class="side-badge">${n}</em>`;
      btn.addEventListener('click', () => {
        state.view = 'home';
        state.cat = state.cat === cat ? 'all' : cat;
        closeMobileNav();
        location.hash = 'home';
        renderHome();
      });
      sideCats.appendChild(btn);
    });
  }

  /* ---------- Home / Discover View ---------- */
  function renderHome() {
    syncSidebar();
    const recentItems = recent.map(findById).filter(g => g && !g.isPreview && g.status === 'live').slice(0, 6);
    const counts = genreCounts(allEntries());

    const titleMap = {
      home: state.q ? `Search: "${state.q}"` : (state.cat === 'all' ? 'Games' : state.cat),
      trending: 'Popular Games',
      saved: 'Saved Games'
    };
    const showRecent = state.view === 'home' && !state.q && state.cat === 'all' && recentItems.length > 0;

    app.innerHTML = `
      ${showRecent ? `
      <section class="recent-wrap" aria-label="Continue Playing">
        <div class="section-head"><h2>Continue Playing</h2></div>
        <div class="grid compact" id="recent-grid"></div>
      </section>` : ''}

      <nav class="rail" id="rail" aria-label="Categories"></nav>

      ${adUnitMarkup({ kind: 'banner', format: 'horizontal', slot: AD_SLOTS.banner, label: 'Top Ad Banner · Responsive' })}

      <div class="section-head">
        <div class="head-left">
          <h2>${esc(titleMap[state.view] || 'Games')}</h2>
          ${state.view === 'saved' ? `<span class="count-pill" id="saved-count-pill">${MANIFEST.length ? validFavIds().length : 0} ${(MANIFEST.length ? validFavIds().length : 0) === 1 ? 'game' : 'games'}</span>` : ''}
        </div>
        <div class="filters">
          ${state.view === 'saved' ? `<button class="btn-secondary btn-compact" id="clear-saved-btn" type="button" ${(MANIFEST.length ? validFavIds().length : 0) === 0 ? 'hidden' : ''}>Clear All</button>` : ''}
          <select id="f-sort" aria-label="Sort games">
            <option value="featured">Featured</option>
            <option value="plays">Most Played</option>
            <option value="az">A to Z</option>
          </select>
        </div>
      </div>

      <div class="grid mosaic" id="grid"></div>

      <section class="ad-band" aria-label="Sponsored">
        ${adUnitMarkup({ kind: 'banner', format: 'horizontal', slot: AD_SLOTS.banner })}
        ${adUnitMarkup({ kind: 'card', format: 'rectangle', slot: AD_SLOTS.card })}
      </section>
    `;

    if (showRecent) {
      const rg = $('#recent-grid');
      recentItems.forEach(g => rg.appendChild(cardEl(g, true)));
    }

    const rail = $('#rail');
    const railItems = [['all', 'All', allEntries().length], ...GENRES.filter(g => (counts[g.name] || 0) > 0).map(g => [g.name, g.name, counts[g.name]])];
    railItems.forEach(([key, label, n]) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.type = 'button';
      b.setAttribute('aria-pressed', String(state.cat === key));
      b.innerHTML = `${esc(label)} <small>${n}</small>`;
      b.addEventListener('click', () => { state.cat = key; renderHome(); });
      rail.appendChild(b);
    });

    const fs = $('#f-sort');
    fs.value = state.sort;
    fs.addEventListener('change', e => { state.sort = e.target.value; paintCatalog(); });

    if ($('#clear-saved-btn')) {
      $('#clear-saved-btn').addEventListener('click', () => {
        const removed = [...favs];
        favs.clear();
        store.set('favs', []);
        syncBadges();
        removed.forEach(syncFavButtons);
        paintCatalog();
        toast('Cleared Saved Games');
      });
    }

    paintCatalog();
    initAds(app);
  }

  function paintCatalog() {
    const grid = $('#grid');
    if (!grid) return;
    const pool = state.view === 'saved' ? allEntries() : liveGames();
    const list = filterList(pool);
    grid.innerHTML = '';

    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-box">
          <h3>${state.view === 'saved' ? 'No Saved Games Yet' : 'No Matching Games'}</h3>
          <p>${state.view === 'saved'
            ? 'Tap the heart on any game card to save it here.'
            : 'Try clearing your search or switching genres.'}</p>
          <div class="empty-actions">
            <button class="btn-primary" id="reset-filters" type="button">Show All Games</button>
          </div>
        </div>`;
      if ($('#reset-filters')) {
        $('#reset-filters').addEventListener('click', () => {
          state.view = 'home'; state.q = ''; state.cat = 'all'; state.orient = 'any';
          $('#q').value = ''; $('#q-clear').hidden = true;
          location.hash = 'home';
          renderHome();
        });
      }
    } else {
      const isCompactGrid = Boolean(state.q || state.cat !== 'all' || state.view === 'saved' || state.sort === 'az');
      grid.classList.toggle('mosaic', !isCompactGrid);
      const frag = document.createDocumentFragment();
      list.forEach(g => frag.appendChild(cardEl(g, isCompactGrid)));
      grid.appendChild(frag);
    }
  }

  /* ---------- Game Player & Detail Page ---------- */
  function renderGame(g) {
    pausePrewarm();
    syncSidebar();
    const isLive = g.status === 'live' && !!g.src;
    if (isLive && !g.isPreview) {
      recent = [g.id, ...recent.filter(id => id !== g.id)].slice(0, 10);
      store.set('recent', recent);
      g.plays += 1;
    }

    const related = allEntries().filter(x => x.id !== g.id).slice(0, 6);
    let compactFrame = g.orientation === 'portrait' && CURRENT_DEVICE === 'desktop';
    const activeControls = CURRENT_DEVICE === 'mobile'
      ? (g.controlsMobile || g.controls || 'Touch and swipe controls.')
      : (g.controlsDesktop || g.controls || 'Keyboard and mouse controls.');

    app.innerHTML = `
      <div class="play-layout">
        <section>
          <div class="crumbs">
            <a href="#home">Games</a>
            <span>/</span>
            <span>${esc(g.cats[0])}</span>
            <span>/</span>
            <span>${esc(g.title)}</span>
          </div>
          <div class="play-title-row">
            <h1>${esc(g.title)}</h1>
            <div class="play-badges">
              <span class="badge-tag">${esc(g.cats[0])}</span>
              <span class="badge-tag">${g.orientation === 'portrait' ? '9:16' : '16:9'}</span>
            </div>
          </div>

          <div class="stage-shell${compactFrame ? ' phone-bezel' : ''}" id="stage"></div>

          <div class="stage-bar">
            <div class="stage-bar-group">
              <button class="btn-secondary" id="fs-btn" type="button">Fullscreen</button>
              <button class="btn-secondary" id="reload-btn" type="button">Reload</button>
              ${CURRENT_DEVICE === 'desktop' ? `<button class="btn-secondary" id="frame-btn" type="button" aria-pressed="${compactFrame}">Compact Frame</button>` : ''}
            </div>
            <div class="stage-bar-group">
              <button class="btn-secondary" id="like-btn" type="button" aria-pressed="${likes.has(g.id)}">Upvote · ${g.rating}%</button>
              <button class="btn-secondary" id="fav-btn" data-id="${esc(g.id)}" type="button" aria-pressed="${favs.has(g.id)}">${favs.has(g.id) ? 'Saved' : 'Save'}</button>
              <button class="btn-secondary" id="share-btn" type="button">Share</button>
            </div>
          </div>

          <div class="info-panel">
            <p>${esc(g.desc || 'Play instantly in your browser with zero downloads.')}</p>
            <div class="controls-line"><b>${CURRENT_DEVICE === 'mobile' ? 'Touch Controls:' : 'Web Controls:'}</b> ${esc(activeControls)}</div>
          </div>

          ${adUnitMarkup({ kind: 'banner', format: 'horizontal', slot: AD_SLOTS.banner })}
        </section>

        <aside class="play-side">
          <div class="side-box">
            <h3>More Games</h3>
            <div class="mini-list">
              ${related.map(s => `
                <a class="mini-game-row" href="#play-${esc(s.id)}">
                  <div class="mini-thumb" style="--h1:${s.hue[0]};--h2:${s.hue[1]}">${s.thumb ? `<img src="${esc(s.thumb)}" alt="" loading="lazy">` : esc(s.title.slice(0, 2).toUpperCase())}</div>
                  <div>
                    <strong>${esc(s.title)}</strong>
                    <span>${esc(s.cats[0])}</span>
                  </div>
                </a>`).join('')}
            </div>
          </div>
          ${adUnitMarkup({ kind: 'card', format: 'rectangle', slot: AD_SLOTS.card })}
        </aside>
      </div>
    `;

    const stage = $('#stage');

    function mountStage() {
      stage.innerHTML = '';
      if (isLive) {
        const boot = document.createElement('div');
        boot.className = 'stage-boot';
        boot.innerHTML = `
          ${g.thumb ? `<img class="stage-boot-bg" src="${esc(g.thumb)}" alt="" aria-hidden="true">` : ''}
          <div class="stage-boot-pill">
            <span class="stage-boot-dot" aria-hidden="true"></span>
            <strong>Launching ${esc(g.title)}…</strong>
          </div>`;

        const iframe = document.createElement('iframe');
        const sep = g.src.includes('?') ? '&' : '?';
        iframe.src = `${g.src}${sep}device=${CURRENT_DEVICE}`;
        iframe.title = g.title;
        iframe.allow = 'fullscreen; gamepad; autoplay; gyroscope; accelerometer';
        iframe.addEventListener('load', () => {
          boot.classList.add('done');
          setTimeout(() => boot.remove(), 220);
          try { iframe.contentWindow.postMessage({ type: 'cg-device', device: CURRENT_DEVICE }, '*'); } catch {}
        });
        stage.append(iframe, boot);
        return;
      }
      stage.innerHTML = `
        <div class="stage-placeholder">
          <span class="mini-tag soon">UNITY WEBGL · PENDING UPLOAD</span>
          <h2>${esc(g.title)}</h2>
          <p>This slot is ready for your Unity WebGL export. Upload the build folder to <code>games/${esc(g.id)}/</code> and set <code>"status": "live"</code> in <code>games.json</code>.</p>
          <div class="empty-actions">
            <a class="btn-primary" href="#studio">Attach Build in Studio</a>
            <a class="btn-secondary" href="#play-preview-stage">Test Container Stage</a>
          </div>
        </div>`;
    }

    function toggleFullscreen() {
      if (document.fullscreenElement === stage) { document.exitFullscreen().catch(() => {}); return; }
      if (stage.classList.contains('theater-fs')) {
        stage.classList.remove('theater-fs');
        const ex = $('#fs-exit'); if (ex) ex.remove();
        return;
      }
      if (stage.requestFullscreen) stage.requestFullscreen().catch(enterTheaterFS);
      else enterTheaterFS();
    }

    function enterTheaterFS() {
      stage.classList.add('theater-fs');
      const exitBtn = document.createElement('button');
      exitBtn.id = 'fs-exit'; exitBtn.className = 'fs-exit'; exitBtn.type = 'button';
      exitBtn.textContent = 'Exit Fullscreen';
      exitBtn.addEventListener('click', toggleFullscreen);
      document.body.appendChild(exitBtn);
    }

    $('#reload-btn').addEventListener('click', () => { mountStage(); toast('Player reloaded'); });
    $('#fs-btn').addEventListener('click', toggleFullscreen);
    if ($('#frame-btn')) {
      $('#frame-btn').addEventListener('click', e => {
        compactFrame = !compactFrame;
        stage.classList.toggle('phone-bezel', compactFrame);
        e.currentTarget.setAttribute('aria-pressed', String(compactFrame));
      });
    }
    $('#like-btn').addEventListener('click', e => {
      if (likes.has(g.id)) likes.delete(g.id); else likes.add(g.id);
      store.set('likes', [...likes]);
      e.currentTarget.setAttribute('aria-pressed', String(likes.has(g.id)));
      e.currentTarget.textContent = `Upvote · ${Math.min(99, g.rating + (likes.has(g.id) ? 1 : 0))}%`;
    });
    $('#fav-btn').addEventListener('click', e => {
      toggleFav(g.id);
      const on = favs.has(g.id);
      e.currentTarget.setAttribute('aria-pressed', String(on));
      e.currentTarget.textContent = on ? 'Saved' : 'Save';
    });
    $('#share-btn').addEventListener('click', () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(location.href).then(() => toast('Game link copied!')).catch(() => toast('Copy URL from address bar'));
      }
    });

    mountStage();
    initAds(app);
  }

  /* ---------- Creator Studio Page (#studio) ---------- */
  function renderStudio() {
    syncSidebar();
    const genreOpts = GENRES.map(g => `<option value="${esc(g.name)}">${esc(g.name)}</option>`).join('');

    app.innerHTML = `
      <div class="studio-page">
        <section class="studio-hero">
          <span class="badge-tag accent">CREATOR STUDIO · UNITY WEBGL</span>
          <h1>Upload &amp; Publish Your Unity WebGL Games</h1>
          <p>ContraGames hosts your Unity WebGL exports so players can launch them directly in their browser on any device with zero downloads.</p>
        </section>

        <section class="studio-steps">
          <div class="studio-step">
            <b>1. Export Unity WebGL</b>
            <p>In Unity: <code>File &rarr; Build Settings &rarr; WebGL</code>. Pick <code>Gzip</code> compression + <em>Decompression Fallback</em>, then export into <code>games/&lt;slug&gt;/</code>.</p>
          </div>
          <div class="studio-step">
            <b>2. Register in <code>games.json</code></b>
            <p>Use the form below to generate or preview entries, then save the updated <code>games.json</code> into the project root.</p>
          </div>
          <div class="studio-step">
            <b>3. Deploy on Vercel</b>
            <p>Push to GitHub and deploy to Vercel. <code>vercel.json</code> already configures <code>.wasm</code>, <code>.gz</code>, and <code>.br</code> headers.</p>
          </div>
        </section>

        <section class="studio-grid">
          <form class="studio-card" id="studio-form">
            <h2>Register a Game Entry</h2>
            <div class="form-row">
              <label>Game Title <input id="st-title" type="text" value="Shadow Strike" required></label>
              <label>Folder Slug / ID <input id="st-id" type="text" value="shadow-strike" required></label>
            </div>
            <div class="form-row">
              <label>Primary Genre <select id="st-cat">${genreOpts}</select></label>
              <label>Screen Orientation
                <select id="st-orient">
                  <option value="landscape">Landscape (16:9)</option>
                  <option value="portrait">Portrait (9:16)</option>
                </select>
              </label>
            </div>
            <div class="form-row">
              <label>Status
                <select id="st-status">
                  <option value="live">Live (Playable WebGL Build)</option>
                  <option value="coming-soon">Coming Soon (Upcoming Slot)</option>
                </select>
              </label>
              <label>Input Style
                <select id="st-input">
                  <option value="touch">Touch Drag / Virtual Stick</option>
                  <option value="swipe">Swipe</option>
                  <option value="one-tap">One-Tap</option>
                </select>
              </label>
            </div>
            <label>WebGL Entry Path (<code>src</code>) <input id="st-src" type="text" value="games/shadow-strike/index.html"></label>
            <label>Thumbnail Image Path (optional) <input id="st-thumb" type="text" placeholder="games/shadow-strike/thumb.jpg"></label>
            <label>Description <textarea id="st-desc" rows="2">Built in Unity WebGL for instant play in any browser.</textarea></label>
            <label>Controls Guide <input id="st-ctrl" type="text" value="Keyboard/mouse on Web; touch controls on Mobile."></label>
            <div class="studio-actions">
              <button class="btn-primary" id="st-add-draft" type="button">Add Local Preview Card</button>
              <button class="btn-secondary" id="st-test-stage" type="button">Test Player Stage</button>
              <button class="btn-secondary" id="st-clear-drafts" type="button">Clear Local Drafts (${DRAFTS.length})</button>
            </div>
          </form>

          <div class="studio-card">
            <h3>Generated <code>games.json</code></h3>
            <pre class="studio-code" id="st-json"></pre>
            <div class="studio-actions">
              <button class="btn-primary" id="st-copy" type="button">Copy games.json</button>
              <button class="btn-secondary" id="st-download" type="button">Download games.json</button>
            </div>
          </div>
        </section>
      </div>
    `;

    function buildEntry() {
      const id = ($('#st-id').value || 'my-game').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      return {
        id,
        title: ($('#st-title').value || 'My Unity Game').trim(),
        engine: 'unity-webgl',
        status: $('#st-status').value,
        cats: [$('#st-cat').value],
        tags: ['unity', 'webgl', $('#st-orient').value],
        orientation: $('#st-orient').value,
        input: $('#st-input').value,
        src: $('#st-src').value.trim(),
        thumb: $('#st-thumb').value.trim() || undefined,
        desc: $('#st-desc').value.trim(),
        controls: $('#st-ctrl').value.trim(),
        added: new Date().toISOString().slice(0, 10)
      };
    }

    function paintJSON() {
      const entry = buildEntry();
      const base = MANIFEST.filter(m => m && m.id !== entry.id);
      $('#st-json').textContent = JSON.stringify([...base, entry], null, 2);
    }

    $$('#studio-form input, #studio-form select, #studio-form textarea').forEach(el => {
      el.addEventListener('input', paintJSON);
      el.addEventListener('change', paintJSON);
    });
    $('#st-title').addEventListener('input', () => {
      const slug = norm($('#st-title').value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-game';
      $('#st-id').value = slug;
      $('#st-src').value = `games/${slug}/index.html`;
      paintJSON();
    });

    $('#st-add-draft').addEventListener('click', () => {
      const item = buildEntry();
      DRAFTS = [...DRAFTS.filter(d => d.id !== item.id), item];
      store.set('drafts', DRAFTS);
      toast(`Added "${item.title}" to local preview`);
      location.hash = 'home';
    });
    $('#st-test-stage').addEventListener('click', () => {
      location.hash = 'play-preview-stage';
    });
    $('#st-clear-drafts').addEventListener('click', () => {
      DRAFTS = [];
      store.set('drafts', []);
      toast('Cleared local draft games');
      renderStudio();
    });
    $('#st-copy').addEventListener('click', () => {
      const txt = $('#st-json').textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => toast('Copied games.json!')).catch(() => toast('Copy from preview box'));
      }
    });
    $('#st-download').addEventListener('click', () => {
      const blob = new Blob([$('#st-json').textContent], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'games.json';
      a.click();
      URL.revokeObjectURL(a.href);
      toast('Downloaded games.json');
    });

    paintJSON();
  }

  /* ---------- Search, Drawer & Theme ---------- */
  const qInput = $('#q'), qClear = $('#q-clear'), qDrop = $('#q-dropdown');
  let qTimer = null;

  function updateDropdown() {
    const val = norm(qInput.value.trim());
    qClear.hidden = !qInput.value;
    if (!val) { qDrop.hidden = true; qDrop.innerHTML = ''; return; }
    const hits = allEntries().map(prep).filter(g => g._t.includes(val) || g._s.includes(val)).slice(0, 6);
    if (!hits.length) { qDrop.hidden = true; return; }
    qDrop.hidden = false;
    qDrop.innerHTML = hits.map(g => `
      <a class="q-item" href="#play-${esc(g.id)}">
        <span class="q-dot" style="background:linear-gradient(135deg,hsl(${g.hue[0]} 80% 50%),hsl(${g.hue[1]} 80% 34%))">${g.thumb ? `<img src="${esc(g.thumb)}" alt="">` : esc(g.title.charAt(0))}</span>
        <div><strong>${esc(g.title)}</strong><span>${esc(g.cats[0])} · ${g.status === 'live' ? 'Live' : 'Upcoming'}</span></div>
      </a>`).join('');
  }

  qInput.addEventListener('input', () => {
    updateDropdown();
    clearTimeout(qTimer);
    qTimer = setTimeout(() => {
      state.q = qInput.value.trim();
      if ($('#grid')) paintCatalog();
      else if (state.q) { state.view = 'home'; location.hash = 'home'; renderHome(); }
    }, 120);
  });
  qClear.addEventListener('click', () => {
    qInput.value = ''; state.q = ''; qClear.hidden = true; qDrop.hidden = true;
    if ($('#grid')) paintCatalog();
  });
  document.addEventListener('click', e => { if (!e.target.closest('.search-wrap')) qDrop.hidden = true; });
  addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); qInput.focus(); }
    else if (e.key === 'Escape') { qDrop.hidden = true; closeMobileNav(); }
  });

  const sidebar = $('#sidebar'), scrim = $('#scrim'), navToggle = $('#nav-toggle');
  function closeMobileNav() { sidebar.classList.remove('open'); scrim.hidden = true; navToggle.setAttribute('aria-expanded', 'false'); }
  navToggle.addEventListener('click', () => {
    const open = !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', open);
    scrim.hidden = !open;
    navToggle.setAttribute('aria-expanded', String(open));
  });
  scrim.addEventListener('click', closeMobileNav);

  $$('[data-nav]').forEach(btn => btn.addEventListener('click', () => {
    const target = btn.dataset.nav;
    closeMobileNav();
    if (target === 'studio') { location.hash = 'studio'; return; }
    state.view = target; state.cat = 'all';
    location.hash = target;
    renderHome();
  }));
  $$('[data-orient]').forEach(btn => btn.addEventListener('click', () => {
    state.view = 'home';
    state.orient = state.orient === btn.dataset.orient ? 'any' : btn.dataset.orient;
    closeMobileNav();
    location.hash = 'home';
    renderHome();
  }));
  $$('[data-dock]').forEach(btn => btn.addEventListener('click', () => {
    const d = btn.dataset.dock;
    if (d === 'search') { window.scrollTo({ top: 0, behavior: 'smooth' }); qInput.focus(); return; }
    if (d === 'studio') { location.hash = 'studio'; return; }
    state.view = d; state.cat = 'all';
    location.hash = d;
    renderHome();
  }));

  const rootEl = document.documentElement, themeBtn = $('#theme-btn');
  function applyTheme(t) {
    rootEl.dataset.theme = t;
    themeBtn.dataset.themeEff = t;
    themeBtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t === 'dark' ? '#050c17' : '#e7f2fb';
    store.set('theme', t);
  }
  applyTheme(store.get('theme', 'dark'));
  themeBtn.addEventListener('click', () => applyTheme(rootEl.dataset.theme === 'dark' ? 'light' : 'dark'));

  function syncFromStorage() {
    favs = new Set(store.get('favs', []));
    pruneSavedState();
    syncBadges();
    allEntries().forEach(g => syncFavButtons(g.id));
    if (state.view === 'saved' && $('#grid')) paintCatalog();
  }

  addEventListener('storage', e => {
    if (e.key === 'cg:favs') syncFromStorage();
  });
  addEventListener('focus', syncFromStorage);

  /* ---------- About, Privacy Policy, Terms & Contact Pages ---------- */
  const INFO_PAGES = {
    about: {
      eyebrow: 'CONTRA GAMES · CONTRADOX',
      title: 'About ContraGames',
      lead: 'ContraGames (contragames.online) is an instant-play browser gaming platform operated by Contradox, delivering lightweight WebGL arcade, puzzle, racing, and skill games directly on desktop and mobile with zero app installs.',
      sections: [
        {
          h: 'Built for Instant Browser Play',
          p: 'Every game on ContraGames runs directly in your browser using HTML5 and WebGL with adaptive desktop keyboard/mouse controls and mobile touch controls.'
        },
        {
          h: 'Operated by Contradox',
          p: 'ContraGames is designed, maintained, and published by Contradox. For partnerships, game inquiries, or support, visit <a href="https://contradox.tech" target="_blank" rel="noopener noreferrer">contradox.tech</a> or reach out via our <a href="#contact">Contact page</a>.'
        }
      ]
    },
    privacy: {
      eyebrow: 'LEGAL · CONTRAGAMES.ONLINE',
      title: 'Privacy Policy',
      lead: 'Last updated: December 15, 2026. This Privacy Policy explains how ContraGames (operated by Contradox) handles browser storage, analytics, and third-party advertising on contragames.online.',
      sections: [
        {
          h: '1. Local Browser Storage & Game Cache',
          p: 'ContraGames does not require account registration or store personal profiles on our servers. Preferences such as Saved games, Continue Playing history, upvotes, and Light/Dark theme are saved locally in your browser (localStorage), and game assets may be cached in browser storage (CacheStorage / Service Worker) to make reloads faster.'
        },
        {
          h: '2. Google AdSense & Advertising Cookies',
          p: 'We use Google AdSense (publisher ca-pub-5555588461149380) to display advertisements. Third-party vendors, including Google, use cookies to serve ads based on a user\'s prior visits to this website or other websites. Google\'s use of advertising cookies enables it and its partners to serve ads based on your visit to contragames.online and/or other sites on the Internet.'
        },
        {
          h: '3. Opting Out of Personalized Advertising',
          p: 'You may opt out of personalized advertising by visiting <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">Google Ads Settings</a> or review how Google uses data at <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer">Google Advertising Policies</a>.'
        },
        {
          h: '4. Server & CDN Logs & Contact',
          p: 'Our hosting and content delivery providers process standard technical request metadata (such as IP address and browser user-agent) solely for security and content delivery. For privacy questions, email <a href="mailto:contradox.tech@gmail.com">contradox.tech@gmail.com</a>.'
        }
      ]
    },
    terms: {
      eyebrow: 'LEGAL · CONTRAGAMES.ONLINE',
      title: 'Terms of Use',
      lead: 'Last updated: December 15, 2026. By accessing and playing games on contragames.online, you agree to these Terms of Use.',
      sections: [
        {
          h: '1. Platform Use',
          p: 'Games on ContraGames are provided free of charge for personal, non-commercial entertainment. Automated scraping, abusive traffic, or attempts to interfere with platform infrastructure or advertising delivery are prohibited.'
        },
        {
          h: '2. Intellectual Property',
          p: 'All ContraGames branding, web design, and Contradox game titles remain the property of Contradox and their respective creators. No license is granted to redistribute or mirror the hosted game builds.'
        },
        {
          h: '3. Disclaimer',
          p: 'The website and games are provided "as is" without warranties of uninterrupted availability or compatibility across every device or browser.'
        },
        {
          h: '4. Contact',
          p: 'Questions regarding these terms may be sent to <a href="mailto:contradox.tech@gmail.com">contradox.tech@gmail.com</a> or via <a href="https://contradox.tech" target="_blank" rel="noopener noreferrer">contradox.tech</a>.'
        }
      ]
    },
    contact: {
      eyebrow: 'CONTRADOX · OFFICIAL CHANNELS',
      title: 'Contact Contradox',
      lead: 'Have feedback, bug reports, business inquiries, or game publishing requests for ContraGames? Reach the Contradox team directly through any of our official channels below.',
      cards: [
        {
          label: 'Website',
          value: 'contradox.tech',
          href: 'https://contradox.tech',
          external: true
        },
        {
          label: 'Email',
          value: 'contradox.tech@gmail.com',
          href: 'mailto:contradox.tech@gmail.com',
          external: false
        },
        {
          label: 'LinkedIn',
          value: 'linkedin.com/company/contradox',
          href: 'https://www.linkedin.com/company/contradox',
          external: true
        },
        {
          label: 'Facebook',
          value: 'Contradox on Facebook',
          href: 'https://www.facebook.com/profile.php?id=61575763058845&rdid=earWLVgBex51E7Cg&share_url=https%3A%2F%2Fwww.facebook.com%2Fshare%2F1Hzu9ZY71p%2F#',
          external: true
        }
      ]
    }
  };

  function renderInfoPage(slug) {
    pausePrewarm();
    state.view = slug;
    syncSidebar();
    const page = INFO_PAGES[slug];
    if (!page) { renderHome(); return; }

    app.innerHTML = `
      <div class="info-page">
        <div class="crumbs">
          <a href="#home">Games</a>
          <span>/</span>
          <span>${esc(page.title)}</span>
        </div>

        <section class="info-hero">
          <span class="badge-tag accent">${esc(page.eyebrow)}</span>
          <h1>${esc(page.title)}</h1>
          <p>${esc(page.lead)}</p>
        </section>

        ${page.cards ? `
          <div class="contact-grid">
            ${page.cards.map(c => `
              <a class="contact-card" href="${esc(c.href)}"${c.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>
                <span class="contact-label">${esc(c.label)}</span>
                <strong>${esc(c.value)}</strong>
              </a>`).join('')}
          </div>` : ''}

        ${page.sections ? `
          <div class="legal-stack">
            ${page.sections.map(s => `
              <article class="legal-card">
                <h2>${esc(s.h)}</h2>
                <p>${s.p}</p>
              </article>`).join('')}
          </div>` : ''}

        <div class="info-foot-nav">
          <a class="btn-secondary" href="#home">Back to All Games</a>
          <a class="btn-secondary" href="#about">About</a>
          <a class="btn-secondary" href="#privacy">Privacy Policy</a>
          <a class="btn-secondary" href="#terms">Terms</a>
          <a class="btn-secondary" href="#contact">Contact</a>
        </div>
      </div>
    `;
  }

  /* ---------- Router & Boot ---------- */
  function route() {
    qDrop.hidden = true;
    const ex = $('#fs-exit'); if (ex) ex.remove();
    const h = location.hash.slice(1);
    if (h === 'studio') {
      state.view = 'studio';
      renderStudio();
    } else if (INFO_PAGES[h]) {
      renderInfoPage(h);
    } else if (h.startsWith('play-')) {
      const g = findById(h.slice(5));
      if (g) renderGame(g);
      else renderHome();
    } else {
      if (['home', 'trending', 'new', 'saved'].includes(h)) state.view = h;
      else if (!h) state.view = 'home';
      renderHome();
    }
    window.scrollTo(0, 0);
  }
  addEventListener('hashchange', route);

  syncDevice(false);
  let rTimer = null;
  addEventListener('resize', () => { clearTimeout(rTimer); rTimer = setTimeout(() => syncDevice(true), 120); });
  const ptrMQ = matchMedia('(pointer: coarse)');
  if (ptrMQ.addEventListener) ptrMQ.addEventListener('change', () => syncDevice(true));

  const sideAd = $('#side-ad');
  if (sideAd) {
    sideAd.innerHTML = adUnitMarkup({ kind: 'side-card', format: 'rectangle', slot: AD_SLOTS.card, label: 'Sidebar Ad Card' });
    initAds(sideAd);
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  syncBadges();
  route();

  (async () => {
    try {
      const res = await fetch('games.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const entries = await res.json();
      if (!Array.isArray(entries)) return;
      MANIFEST = entries;
      pruneSavedState();
      syncBadges();
      route();
      scheduleIdleWarm();
    } catch {}
  })();
})();

/* ContraGames Universal WebGL Compressed Loader + Hedged CDN + Instant Prewarm Cache */
window.ContraWebGL = (function () {
  const CACHE_NAME = 'cg-webgl-v1';
  const CDN_PREFIX = 'https://cdn.jsdelivr.net/gh/Ingoyee003/ContraGames@main';
  const HEDGE_DELAY_MS = 280;
  const HEADER_TIMEOUT_MS = 8000;
  const CHUNK_TIMEOUT_MS = 25000;
  const ASSET_TYPES = {
    framework: 'application/javascript',
    data: 'application/octet-stream',
    wasm: 'application/wasm'
  };

  const inFlightPrewarms = new Map();

  function renderPixelRatio() {
    const device = new URLSearchParams(location.search).get('device');
    const mobile = device === 'mobile' || (device !== 'desktop' && matchMedia('(pointer: coarse)').matches);
    return Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
  }

  function isLocalOrigin() {
    const h = location.hostname;
    return location.protocol !== 'https:' || h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0';
  }

  function toCdnUrl(originUrl) {
    if (isLocalOrigin() || originUrl.origin !== location.origin) return null;
    const idx = originUrl.pathname.indexOf('/games/');
    if (idx === -1 || !/\/games\/[a-z0-9-]+\/Build\//i.test(originUrl.pathname)) return null;
    const repoPath = originUrl.pathname.slice(idx);
    return CDN_PREFIX + repoPath + originUrl.search;
  }

  async function fetchOk(url, signal) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), HEADER_TIMEOUT_MS);
    const onAbort = () => ctrl.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    try {
      const response = await fetch(url, { signal: ctrl.signal, mode: 'cors' });
      if (!response.ok || !response.body) {
        throw new Error('HTTP ' + response.status + ' loading ' + url);
      }
      return response.body;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  function fetchPartStream(path, version, baseHref, outerSignal) {
    const originUrl = new URL(path, baseHref);
    if (version) originUrl.searchParams.set('v', version);
    const cdnUrl = toCdnUrl(originUrl);

    if (!cdnUrl) {
      return fetchOk(originUrl.href, outerSignal);
    }

    // Hostinger's proxy/hcdn responds with headers fast enough to beat a timer,
    // then throttles throughput & runs JS challenges, so use jsDelivr CDN first there
    // with same-origin as automatic fallback.
    const host = location.hostname.toLowerCase();
    if (host === 'contragames.online' || host === 'www.contragames.online') {
      return fetchOk(cdnUrl, outerSignal).catch(err => {
        if (outerSignal?.aborted) throw err;
        return fetchOk(originUrl.href, outerSignal);
      });
    }

    return new Promise((resolve, reject) => {
      if (outerSignal?.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }

      const originCtrl = new AbortController();
      const cdnCtrl = new AbortController();
      let settled = false;
      let hedgeTimer = null;
      let cdnStarted = false;
      let failures = 0;
      let lastErr = null;
      const totalSources = 2;

      const onOuterAbort = () => {
        if (hedgeTimer) clearTimeout(hedgeTimer);
        originCtrl.abort();
        cdnCtrl.abort();
        if (!settled) {
          settled = true;
          reject(new DOMException('Aborted', 'AbortError'));
        }
      };
      outerSignal?.addEventListener('abort', onOuterAbort, { once: true });

      const finish = (stream, loserCtrl) => {
        if (settled) {
          stream.cancel().catch(() => {});
          return;
        }
        settled = true;
        if (hedgeTimer) clearTimeout(hedgeTimer);
        outerSignal?.removeEventListener('abort', onOuterAbort);
        loserCtrl.abort();
        resolve(stream);
      };

      const fail = err => {
        lastErr = err;
        failures++;
        if (err && err.name !== 'AbortError' && !cdnStarted) {
          if (hedgeTimer) clearTimeout(hedgeTimer);
          startCdn();
        }
        if (failures >= totalSources && !settled) {
          settled = true;
          outerSignal?.removeEventListener('abort', onOuterAbort);
          reject(lastErr || new Error('Failed to load ' + path));
        }
      };

      const startCdn = () => {
        if (cdnStarted || settled || outerSignal?.aborted) return;
        cdnStarted = true;
        fetchOk(cdnUrl, cdnCtrl.signal).then(s => finish(s, originCtrl), fail);
      };

      fetchOk(originUrl.href, originCtrl.signal).then(s => finish(s, cdnCtrl), fail);
      hedgeTimer = setTimeout(startCdn, HEDGE_DELAY_MS);
    });
  }

  function readWithTimeout(reader) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Network stream stalled')), CHUNK_TIMEOUT_MS);
      reader.read().then(
        res => { clearTimeout(t); resolve(res); },
        err => { clearTimeout(t); reject(err); }
      );
    });
  }

  function readPartsSequential(urls, version, baseHref, signal, onBytes) {
    let index = 0;
    let reader = null;
    let streamPromise = fetchPartStream(urls[0], version, baseHref, signal);

    return new ReadableStream({
      async pull(controller) {
        while (index < urls.length) {
          if (!reader) {
            const body = await streamPromise;
            reader = body.getReader();
          }
          const { done, value } = await readWithTimeout(reader);
          if (!done) {
            if (onBytes) onBytes(value.byteLength);
            controller.enqueue(value);
            return;
          }
          reader.releaseLock();
          reader = null;
          index++;
          if (index < urls.length) {
            streamPromise = fetchPartStream(urls[index], version, baseHref, signal);
          }
        }
        controller.close();
      },
      cancel(reason) {
        return reader?.cancel(reason);
      }
    });
  }

  function cacheKeyFor(spec, baseHref) {
    const keyUrl = new URL(spec.urls[0], baseHref);
    if (spec.hash) keyUrl.searchParams.set('h', spec.hash);
    return keyUrl.href;
  }

  async function loadAsset(spec, mime, cache, baseHref, signal, onBytes) {
    const key = cacheKeyFor(spec, baseHref);
    if (cache) {
      try {
        const hit = await cache.match(key);
        if (hit) {
          const blob = await hit.blob();
          if (blob && blob.size > 0) {
            if (onBytes) onBytes(spec.size || 1);
            return blob.type === mime ? blob : new Blob([blob], { type: mime });
          }
          await cache.delete(key);
        }
      } catch {}
    }

    const encodedStream = readPartsSequential(spec.urls, spec.hash, baseHref, signal, onBytes);
    const decodedStream = encodedStream.pipeThrough(new DecompressionStream('gzip'));
    const rawBlob = await new Response(decodedStream, { headers: { 'Content-Type': mime } }).blob();
    const typedBlob = rawBlob.type === mime ? rawBlob : new Blob([rawBlob], { type: mime });

    if (cache && typedBlob.size > 0) {
      cache.put(key, new Response(typedBlob, { headers: { 'Content-Type': mime } })).catch(() => {});
    }
    return typedBlob;
  }

  async function openCache() {
    try { return await caches.open(CACHE_NAME); } catch { return null; }
  }

  async function isCached(manifest, baseHref) {
    if (!manifest) return false;
    const cache = await openCache();
    if (!cache) return false;
    try {
      const checks = await Promise.all(
        Object.keys(ASSET_TYPES).map(async name => {
          const spec = manifest[name];
          if (!spec || !spec.urls || !spec.urls.length) return false;
          const hit = await cache.match(cacheKeyFor(spec, baseHref));
          return Boolean(hit);
        })
      );
      return checks.every(Boolean);
    } catch {
      return false;
    }
  }

  async function loadBuild(manifest, onProgress, baseHref) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('Update your browser to play this game. Gzip streaming is required.');
    }

    const resolvedBase = baseHref || location.href;
    const cache = await openCache();
    const names = Object.keys(ASSET_TYPES);
    const totalBytes = names.reduce((size, name) => size + (manifest[name].size || 0), 0) || 1;
    const abort = new AbortController();
    let loaded = 0;
    let percent = 0;

    const tick = delta => {
      loaded += delta;
      const next = Math.min(84, Math.floor(loaded * 85 / totalBytes));
      if (next > percent) {
        percent = next;
        onProgress?.(percent / 100);
      }
    };

    let blobs;
    try {
      blobs = await Promise.all(
        names.map(name => loadAsset(manifest[name], ASSET_TYPES[name], cache, resolvedBase, abort.signal, tick))
      );
    } catch (error) {
      abort.abort();
      throw error;
    }

    onProgress?.(0.85);
    const [frameworkUrl, dataUrl, codeUrl] = blobs.map(blob => URL.createObjectURL(blob));
    return {
      frameworkUrl,
      dataUrl,
      codeUrl,
      revoke() {
        URL.revokeObjectURL(frameworkUrl);
        URL.revokeObjectURL(dataUrl);
        URL.revokeObjectURL(codeUrl);
      }
    };
  }

  async function launch(canvas, config, onProgress, manifest) {
    const urls = await loadBuild(manifest, onProgress, location.href);
    const patched = {
      ...config,
      devicePixelRatio: Math.min(config.devicePixelRatio ?? Infinity, renderPixelRatio()),
      frameworkUrl: urls.frameworkUrl,
      dataUrl: urls.dataUrl,
      codeUrl: urls.codeUrl,
      showBanner(message, type) {
        if (type === 'warning') console.warn('[WebGL]', message);
        else config.showBanner?.(message, type);
      }
    };
    try {
      return await window.createUnityInstance(canvas, patched, progress => {
        onProgress?.(0.85 + progress * 0.15);
      });
    } finally {
      urls.revoke();
    }
  }

  function extractManifest(html) {
    const m = html.match(/(?:window\.__CG_MANIFEST|var\s+manifest)\s*=\s*(\{[\s\S]*?\});/);
    if (!m) return null;
    try { return JSON.parse(m[1]); } catch { return null; }
  }

  function extractLoaderPath(html) {
    const m = html.match(/(['"])([^'"\s]*\.loader\.js)\1/);
    if (!m) return null;
    const p = m[2];
    if (p.startsWith('Build/')) return p;
    return 'Build/' + p.replace(/^\/+/, '');
  }

  async function prewarm(gamePageUrl, opts = {}) {
    if (typeof DecompressionStream !== 'function') return false;
    const absGameUrl = new URL(gamePageUrl, location.href).href;
    const existing = inFlightPrewarms.get(absGameUrl);
    if (existing) return existing;

    const signal = opts.signal;
    const task = (async () => {
      const res = await fetch(absGameUrl, { signal, cache: 'default' });
      if (!res.ok) return false;
      const html = await res.text();
      const loaderRel = extractLoaderPath(html);
      if (loaderRel) {
        fetch(new URL(loaderRel, absGameUrl).href, { signal, cache: 'default' }).catch(() => {});
      }
      const manifest = extractManifest(html);
      if (!manifest) return false;
      if (await isCached(manifest, absGameUrl)) return true;

      const cache = await openCache();
      if (!cache) return false;

      // Hover/focus prewarm fetches tiny shell + loader (~45KB) and optionally full build when <16MB.
      const totalBytes = Object.keys(ASSET_TYPES).reduce((s, n) => s + (manifest[n]?.size || 0), 0);
      if (opts.shellOnly || totalBytes > 16 * 1024 * 1024) return true;

      for (const name of Object.keys(ASSET_TYPES)) {
        if (signal?.aborted) return false;
        const spec = manifest[name];
        if (!spec) continue;
        await loadAsset(spec, ASSET_TYPES[name], cache, absGameUrl, signal);
      }
      return true;
    })().catch(() => false).finally(() => {
      inFlightPrewarms.delete(absGameUrl);
    });

    inFlightPrewarms.set(absGameUrl, task);
    return task;
  }

  return { launch, loadBuild, prewarm, isCached, renderPixelRatio };
})();

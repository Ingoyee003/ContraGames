/* ContraGames Universal WebGL Compressed Loader + Browser Cache API
   - Fetches .cgz (gzip) chunks in parallel with live byte progress
   - Streams through native DecompressionStream('gzip')
   - Caches decompressed payloads in Browser Cache API (cg-webgl-v1) for instant repeat loads
   - Serves Blob URLs with exact MIME types (application/wasm -> zero MIME warnings!) */
window.ContraWebGL = (function () {
  const CACHE_NAME = 'cg-webgl-v1';

  async function fetchOne(url, onBytes) {
    const res = await fetch(url, { cache: 'default' });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' loading ' + url);
    if (!res.body || !res.body.getReader) {
      const buf = new Uint8Array(await res.arrayBuffer());
      if (onBytes) onBytes(buf.byteLength);
      return buf;
    }
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
      if (onBytes) onBytes(value.byteLength);
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) { out.set(c, offset); offset += c.byteLength; }
    return out;
  }

  async function gunzipBytes(gzBytes) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('This browser does not support gzip DecompressionStream.');
    }
    const ds = new DecompressionStream('gzip');
    const stream = new Blob([gzBytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function loadAsset(spec, onProgress) {
    const baseKey = new URL(spec.urls[0], location.href).href;
    const cacheKey = spec.hash ? baseKey + '?h=' + spec.hash : baseKey;
    let cache = null;
    try { cache = await caches.open(CACHE_NAME); } catch {}

    if (cache) {
      try {
        const hit = await cache.match(cacheKey);
        if (hit) {
          const buf = await hit.arrayBuffer();
          if (onProgress) onProgress(spec.size || 1);
          return URL.createObjectURL(new Blob([buf], { type: spec.mime }));
        }
      } catch {}
    }

    const parts = await Promise.all(spec.urls.map(u => fetchOne(u, onProgress)));
    let combined;
    if (parts.length === 1) {
      combined = parts[0];
    } else {
      const len = parts.reduce((s, p) => s + p.byteLength, 0);
      combined = new Uint8Array(len);
      let off = 0;
      for (const p of parts) { combined.set(p, off); off += p.byteLength; }
    }

    const raw = await gunzipBytes(combined);
    if (cache) {
      try {
        await cache.put(cacheKey, new Response(raw, { headers: { 'Content-Type': spec.mime } }));
      } catch {}
    }
    return URL.createObjectURL(new Blob([raw], { type: spec.mime }));
  }

  async function loadBuild(manifest, onProgress) {
    const totalBytes = (manifest.framework.size || 0) + (manifest.data.size || 0) + (manifest.wasm.size || 0) || 1;
    let loaded = 0;
    const tick = (delta) => {
      loaded += delta;
      if (onProgress) onProgress(Math.min(0.85, (loaded / totalBytes) * 0.85));
    };

    const [frameworkUrl, dataUrl, codeUrl] = await Promise.all([
      loadAsset({ urls: manifest.framework.urls, mime: 'application/javascript', size: manifest.framework.size, hash: manifest.framework.hash }, tick),
      loadAsset({ urls: manifest.data.urls, mime: 'application/octet-stream', size: manifest.data.size, hash: manifest.data.hash }, tick),
      loadAsset({ urls: manifest.wasm.urls, mime: 'application/wasm', size: manifest.wasm.size, hash: manifest.wasm.hash }, tick)
    ]);

    return {
      frameworkUrl,
      dataUrl,
      codeUrl,
      revoke() {
        try { URL.revokeObjectURL(frameworkUrl); } catch {}
        try { URL.revokeObjectURL(dataUrl); } catch {}
        try { URL.revokeObjectURL(codeUrl); } catch {}
      }
    };
  }

  async function launch(canvas, config, onProgress, manifest) {
    const urls = await loadBuild(manifest, onProgress);
    const patched = Object.assign({}, config, {
      frameworkUrl: urls.frameworkUrl,
      dataUrl: urls.dataUrl,
      codeUrl: urls.codeUrl
    });
    const origBanner = patched.showBanner;
    patched.showBanner = function (msg, type) {
      if (type === 'warning') {
        console.warn('[WebGL]', msg);
        return;
      }
      if (typeof origBanner === 'function') origBanner(msg, type);
    };

    try {
      const instance = await window.createUnityInstance(canvas, patched, function (p) {
        if (onProgress) onProgress(0.85 + p * 0.15);
      });
      urls.revoke();
      return instance;
    } catch (err) {
      urls.revoke();
      throw err;
    }
  }

  return { loadBuild, launch };
})();

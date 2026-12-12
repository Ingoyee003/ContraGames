/* ContraGames Unity WebGL loader for raw gzip builds on static hosts. */
window.ContraWebGL = (function () {
  const cacheName = 'cg-webgl-v1';
  const assetTypes = {
    framework: 'application/javascript',
    data: 'application/octet-stream',
    wasm: 'application/wasm'
  };

  function renderPixelRatio() {
    const device = new URLSearchParams(location.search).get('device');
    const mobile = device === 'mobile' || (device !== 'desktop' && matchMedia('(pointer: coarse)').matches);
    return Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
  }

  async function fetchPart(path, version, signal) {
    const url = new URL(path, location.href);
    if (version) url.searchParams.set('v', version);
    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error('HTTP ' + response.status + ' loading ' + path);
    }
    if (!response.body) throw new Error('Empty response loading ' + path);
    return response.body;
  }

  function readParts(streams, onBytes) {
    let index = 0;
    let reader;
    return new ReadableStream({
      async pull(controller) {
        while (index < streams.length) {
          reader ??= streams[index].getReader();
          const { done, value } = await reader.read();
          if (!done) {
            onBytes(value.byteLength);
            controller.enqueue(value);
            return;
          }
          reader.releaseLock();
          reader = undefined;
          index++;
        }
        controller.close();
      },
      cancel(reason) {
        return reader?.cancel(reason);
      }
    });
  }

  async function loadAsset(spec, mime, cache, signal, onBytes) {
    const cacheKey = new URL(spec.urls[0], location.href);
    if (spec.hash) cacheKey.searchParams.set('h', spec.hash);
    if (cache) {
      try {
        const hit = await cache.match(cacheKey);
        if (hit) {
          const blob = await hit.blob();
          onBytes(spec.size || 1);
          return blob;
        }
      } catch {}
    }

    const parts = await Promise.all(spec.urls.map(path => fetchPart(path, spec.hash, signal)));
    const decoded = readParts(parts, onBytes).pipeThrough(new DecompressionStream('gzip'));
    const blob = await new Response(decoded, { headers: { 'Content-Type': mime } }).blob();
    if (cache) cache.put(cacheKey, new Response(blob)).catch(() => {});
    return blob;
  }

  async function loadBuild(manifest, onProgress) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('Update your browser to play this game. Gzip streaming is required.');
    }

    let cache;
    try { cache = await caches.open(cacheName); } catch {}

    const names = Object.keys(assetTypes);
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
      blobs = await Promise.all(names.map(name => loadAsset(manifest[name], assetTypes[name], cache, abort.signal, tick)));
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
    const urls = await loadBuild(manifest, onProgress);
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

  return { launch, loadBuild, renderPixelRatio };
})();

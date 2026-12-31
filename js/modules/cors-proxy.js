(function (global) {
  const PROXIES = [
    url => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url),
    url => 'https://corsproxy.io/?url=' + encodeURIComponent(url),
    url => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(url)
  ];

  function toProxyUrl(url, index) {
    if (!url || !/^https?:\/\//i.test(url)) return url;
    const fn = PROXIES[index || 0];
    return fn ? fn(url) : url;
  }

  function fetchWithTimeout(url, options, timeoutMs) {
    if (typeof AbortController === 'undefined') return fetch(url, options);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const externalSignal = options && options.signal;
    const abort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else externalSignal.addEventListener('abort', abort, { once: true });
    }
    const opts = Object.assign({}, options || {}, { signal: controller.signal });
    return fetch(url, opts).finally(() => {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', abort);
    });
  }

  async function fetchWithProxy(url, options, timeoutMs) {
    const ms = timeoutMs || 7000;
    const isHttp = /^https?:\/\//i.test(url);
    let directResponse = null;
    let directError = null;
    if (isHttp) {
      try {
        directResponse = await fetchWithTimeout(url, options, Math.min(ms, 3000));
        if (directResponse.ok) return { res: directResponse, url, proxied: false };
      } catch (e) {
        directError = e;
      }
      if (options && options.signal && options.signal.aborted) throw directError;
      for (let i = 0; i < PROXIES.length; i++) {
        try {
          const res = await fetchWithTimeout(PROXIES[i](url), options, ms);
          if (res.ok) return { res, url, proxied: true };
        } catch (e) {
          if (options && options.signal && options.signal.aborted) throw e;
        }
      }
      if (directResponse) return { res: directResponse, url, proxied: false };
      if (directError) throw directError;
    }
    const res = await fetchWithTimeout(url, options, ms);
    return { res, url, proxied: false };
  }

  function injectBase(html, url) {
    const base = String(url || '').replace(/[^/]*$/, '');
    if (!base) return html;
    const safeBase = base.replace(/[&"<>]/g, ch => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }[ch]));
    const baseTag = '<base href="' + safeBase + '">';
    if (/<base\b[^>]*>/i.test(html)) return html;
    if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, m => m + baseTag);
    if (/^\s*<!doctype\b[^>]*>/i.test(html)) return html.replace(/^(\s*<!doctype\b[^>]*>)/i, '$1' + baseTag);
    return baseTag + html;
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.corsProxy = {
    PROXIES,
    toProxyUrl,
    fetchWithProxy,
    injectBase
  };
})(window);

/* Where JAM's services live: the one place that says so.
   JAM's AI chat and voice are answered by server.py. When the pages and server.py are on the same address (python server.py on
   one computer) nothing is needed here. When the pages are on a static host, name the backend for that host below.
   No key, token or voice id belongs in this file or anywhere else in the pages: they stay on the server.

   The demo access code is not a key. It is a short word the owner gives to the people who may use the AI and the voice, so the
   public cannot spend the owner's credit. It reaches a page once, in the address after "#code=", and is kept in this browser. */
(() => {
  const BACKENDS = {
    'ali-usama-gaber.github.io': '',          // set to the Render address, e.g. 'https://jamjoom-hcp-portal-api.onrender.com'
  };
  const KEY = 'jjDemoCode', local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  let api = BACKENDS[location.hostname] || '', code = '';
  try {
    if (local) api = localStorage.getItem('jjBackend') || '';                        // for testing a separate backend on this computer
    const take = () => { const m = location.hash.match(/(?:^#|&)code=([^&]+)/); if (!m) return false; localStorage.setItem(KEY, decodeURIComponent(m[1])); history.replaceState(null, '', location.pathname + location.search); return true; };
    take();
    code = localStorage.getItem(KEY) || '';
    addEventListener('hashchange', () => { try { if (take()) location.reload(); } catch (e) {} });   // the code link opened on a page that is already open
  } catch (e) {}
  api = api.replace(/\/+$/, '');
  window.JJ_BACKEND = {
    api, remote: !!api,
    url: path => api + path,
    headers: h => Object.assign({}, h || {}, code ? { 'X-Demo-Code': code } : {}),
    get code() { return code; },
    setCode(c) { code = String(c || '').trim(); try { if (code) localStorage.setItem(KEY, code); else localStorage.removeItem(KEY); } catch (e) {} },
    check() { return fetch(api + '/api/access', { headers: this.headers() }).then(r => r.ok ? r.json() : null).then(j => (j && j.access) || 'unknown').catch(() => 'unreachable'); },
  };
})();

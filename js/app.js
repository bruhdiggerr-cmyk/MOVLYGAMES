const LS = { get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } },
                 set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
    const phrases = ["welcome to movlygames!", "huge game library", "better than nexora", "very fast"];
    const typingEl = document.getElementById('typing');
    let pi = 0, ci = 0, deleting = false;
    function tick() {
      const word = phrases[pi];
      ci += deleting ? -1 : 1;
      typingEl.textContent = word.slice(0, ci);
      let delay = deleting ? 40 : 90;
      if (!deleting && ci === word.length) { deleting = true; delay = 1400; }
      else if (deleting && ci === 0) { deleting = false; pi = (pi + 1) % phrases.length; delay = 400; }
      setTimeout(tick, delay);
    }
    tick();

    const GN = {
      json: [
        "https://cdn.jsdelivr.net/gh/RoccosTacis/assets@main/zones.json",
        "https://raw.githubusercontent.com/RoccosTacis/assets/main/zones.json",
        "https://rawcdn.githack.com/RoccosTacis/assets/main/zones.json"
      ],
      html: "https://cdn.jsdelivr.net/gh/Rocky11234321/html@main",
      cover: "https://raw.githubusercontent.com/Rocky11234321/covers/main"
    };
    const GN_BLOCKED = /https?:\/\/cdn\.jsdelivr\.net\/gh\/(gn-math|tty67hlt6jf6|genizy)\/([^\/@"'\s]+)(?:@([^\/"'\s]+))?\//g;

    async function loadGn() {
      let data = null;
      for (const url of GN.json) {
        try {
          const opts = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(8000) } : {};
          const res = await fetch(url, opts);
          if (res.ok) { data = await res.json(); break; }
        } catch (e) {}
      }
      if (!data) return [];
      const rows = Array.isArray(data)
        ? data
        : (data.zones || data.games || data.items || Object.values(data).find(Array.isArray) || []);
      const fill = x => String(x || "").replace("{HTML_URL}", GN.html).replace("{COVER_URL}", GN.cover);
      return rows.map(z => {
        const title = String(z.name || z.title || "").trim();
        const url = fill(z.url || z.link);
        const img = fill(z.cover || z.image || z.thumb);
        if (!title || title.startsWith("[!]") || !/^https?:\/\//i.test(url) || /discord\.(gg|com)|mailto:/i.test(url)) return null;
        return { title, file: url, lib: "gn", thumb: /^https?:\/\//i.test(img) ? img : "" };
      }).filter(Boolean);
    }

    function gnCandidates(url) {
      const pages = /\.(html?|php)([?#]|$)/i.test(url)
        ? [url]
        : url.endsWith("/") ? [url + "index.html"] : [url + "/index.html", url + ".html", url];
      const raw = u => {
        const m = /^https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)@([^/]+)\/(.*)$/.exec(u);
        return m ? "https://raw.githubusercontent.com/" + m[1] + "/" + m[2] + "/" + m[3] + "/" + m[4] : null;
      };
      return pages.flatMap(u => [u, raw(u)]).filter(Boolean);
    }
    function gnClean(html) {
      return html.replace(GN_BLOCKED, (m, user, repo, ref) =>
        "https://rawcdn.githack.com/" + user + "/" + repo + "/" + (ref && ref !== "latest" ? ref : "main") + "/");
    }

    const gridEl = document.getElementById('grid');
    const statusEl = document.getElementById('status');
    const homeBtn = document.getElementById('homeBtn');
    const gamesBtn = document.getElementById('gamesBtn');
    const player = document.getElementById('player');
    let gamesLoaded = false;

    let current = null;
    async function openGame(g) {
      const old = document.getElementById('fpsErr'); if (old) old.remove();
      for (const u of gnCandidates(g.file)) {
        try {
          const res = await fetch(u);
          if (!res.ok) continue;
          const rawHtml = await res.text();
          const html = gnClean(rawHtml);
          const base = u.replace(/[^/]*$/, "");
          current = { title: g.title, url: u, doc: '<base href="' + base + '">' + html };
          const f = document.createElement('iframe');
          f.allow = "fullscreen; autoplay; gamepad";
          f.allowFullscreen = true;
          if (html === rawHtml && /^https:\/\//i.test(u)) f.src = u;
          else f.srcdoc = current.doc;
          f.onload = () => { try { f.contentWindow.document.addEventListener('keydown', panicHandler); } catch (e) {} };
          frameBox.replaceChildren(f);
          document.getElementById('winTitle').textContent = g.title;
          player.classList.add('show');
          document.body.classList.add('playing');
          c.style.display = 'none';
          ring.style.display = 'none';
          startPlayTimer(g.title);
          startFpsWatch(g);
          pushRecent(g.title);
          return;
        } catch (e) {}
      }
      showError(g);
    }

    const FPS_MIN = 5, FPS_GRACE_MS = 6000, FPS_STRIKES = 3;
    let fpsRaf = null;
    function stopFpsWatch() {
      if (fpsRaf) cancelAnimationFrame(fpsRaf);
      fpsRaf = null;
    }
    function startFpsWatch(g) {
      stopFpsWatch();
      const startedAt = performance.now();
      let winStart = startedAt, frames = 0, strikes = 0;
      const loop = now => {
        if (!player.classList.contains('show')) { fpsRaf = null; return; }
        if (document.hidden) {
          winStart = now; frames = 0; strikes = 0;
        } else {
          frames++;
          if (now - winStart >= 1000) {
            const fps = frames * 1000 / (now - winStart);
            winStart = now; frames = 0;
            if (now - startedAt > FPS_GRACE_MS) {
              strikes = fps < FPS_MIN ? strikes + 1 : 0;
              if (strikes >= FPS_STRIKES) { fpsRaf = null; fpsCrash(g); return; }
            }
          }
        }
        fpsRaf = requestAnimationFrame(loop);
      };
      fpsRaf = requestAnimationFrame(loop);
    }
    function fpsCrash(g) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      stopPlayTimer();
      current = null;
      const ov = document.createElement('div');
      ov.id = 'fpsErr';
      const card = document.createElement('div');
      card.className = 'card';
      const p = document.createElement('p');
      p.textContent = "uh oh we've ran into an error running your game! try again later";
      const r = document.createElement('button');
      r.className = 'pill primary'; r.type = 'button'; r.textContent = 'Try again';
      r.onclick = () => openGame(g);
      const bk = document.createElement('button');
      bk.className = 'pill'; bk.type = 'button'; bk.textContent = 'Back';
      bk.onclick = () => document.getElementById('closeGame').click();
      card.append(p, r, bk);
      ov.append(card);
      frameBox.replaceChildren();
      player.append(ov);
    }

    const lowSpec = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4);
    const LAG_FPS = lowSpec ? 30 : 20, LAG_STRIKES = 5, LAG_GRACE_MS = 5000;
    function applyLite(on) { document.body.classList.toggle('lite', !!on); }
    applyLite(LS.get('lite', '0') === '1');
    toggleBtn('liteToggle', 'lite', 'Performance mode', applyLite);
    function showPerfToast() {
      if (document.getElementById('perfToast')) return;
      const t = document.createElement('div');
      t.id = 'perfToast';
      t.className = 'card';
      const narrow = window.matchMedia('(max-width: 720px)').matches;
      t.style.cssText = 'position:fixed;z-index:9500;pointer-events:auto;width:340px;max-width:calc(100vw - 32px);right:' + (narrow ? '16px' : '110px') + ';bottom:' + (narrow ? '90px' : '24px') + ';';
      const p = document.createElement('p');
      p.textContent = 'Looks like your device is lagging. Want Movlygames to optimize things for a smoother experience?';
      const yes = document.createElement('button');
      yes.className = 'pill primary'; yes.type = 'button'; yes.textContent = 'Yes, optimize';
      const no = document.createElement('button');
      no.className = 'pill'; no.type = 'button'; no.textContent = 'No thanks';
      const done = on => {
        LS.set('perfAsked', '1');
        if (on) {
          LS.set('lite', '1');
          applyLite(true);
          const b = document.getElementById('liteToggle');
          if (b) { b.textContent = 'Performance mode: on'; b.classList.add('on'); }
        }
        t.classList.add('out');
        setTimeout(() => t.remove(), 250);
      };
      yes.onclick = () => done(true);
      no.onclick = () => done(false);
      t.append(p, yes, no);
      document.body.appendChild(t);
    }
    if (LS.get('perfAsked', '0') !== '1' && LS.get('lite', '0') !== '1') {
      const t0 = performance.now();
      let ws = t0, fr = 0, bad = 0;
      const lagLoop = now => {
        if (LS.get('perfAsked', '0') === '1') return;
        if (document.hidden) { ws = now; fr = 0; bad = 0; }
        else {
          fr++;
          if (now - ws >= 1000) {
            const fps = fr * 1000 / (now - ws);
            ws = now; fr = 0;
            if (now - t0 > LAG_GRACE_MS) {
              bad = fps < LAG_FPS ? bad + 1 : 0;
              if (bad >= LAG_STRIKES) { showPerfToast(); return; }
            }
          }
        }
        requestAnimationFrame(lagLoop);
      };
      requestAnimationFrame(lagLoop);
    }

    const LOG_API = 'https://api.github.com/repos/bruhdiggerr-cmyk/MOVLYGAMES/commits?per_page=20';
    const LOG_TTL = 5 * 60 * 1000;
    async function fetchLogs() {
      let cached = null;
      try { cached = JSON.parse(LS.get('logsCache3', 'null')); } catch (e) {}
      if (cached && Date.now() - cached.t < LOG_TTL) return cached.data;
      try {
        const res = await fetch(LOG_API, { headers: { Accept: 'application/vnd.github+json' } });
        if (!res.ok) throw new Error(res.status);
        const raw = await res.json();
        const data = raw.map(x => {
          const au = x.author, co = x.committer;
          const login = (au && au.login) || (co && co.login && co.login !== 'web-flow' ? co.login : '');
          const name = login || (x.commit.author && x.commit.author.name) || 'unknown';
          const av = [];
          if (au && au.avatar_url) av.push(au.avatar_url);
          if (co && co.login !== 'web-flow' && co.avatar_url) av.push(co.avatar_url);
          if (login) av.push('https://github.com/' + encodeURIComponent(login) + '.png?size=80');
          const nm = x.commit.author && x.commit.author.name;
          if (nm && /^[A-Za-z0-9-]+$/.test(nm)) av.push('https://github.com/' + nm + '.png?size=80');
          return {
            user: name,
            avatars: av,
            msg: String(x.commit.message || '').split('\n')[0].trim() || '(no summary)',
            date: x.commit.author && x.commit.author.date
          };
        });
        LS.set('logsCache3', JSON.stringify({ t: Date.now(), data }));
        return data;
      } catch (e) {
        if (cached) return cached.data;
        throw e;
      }
    }
    function timeAgo(iso) {
      const sec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
      if (sec < 60) return 'just now';
      if (sec < 3600) return Math.floor(sec / 60) + ' min ago';
      if (sec < 86400) { const n = Math.floor(sec / 3600); return n + ' hour' + (n > 1 ? 's' : '') + ' ago'; }
      if (sec < 2592000) { const n = Math.floor(sec / 86400); return n + ' day' + (n > 1 ? 's' : '') + ' ago'; }
      return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    }
    function closeLogs() {
      const o = document.getElementById('logsOv');
      if (o) o.remove();
      document.removeEventListener('keydown', logsEsc);
    }
    function logsEsc(e) { if (e.key === 'Escape') closeLogs(); }
    async function openLogs() {
      if (document.getElementById('logsOv')) return;
      const ov = document.createElement('div');
      ov.id = 'logsOv';
      ov.style.cssText = 'position:fixed;inset:0;z-index:8000;display:flex;align-items:center;justify-content:center;background:rgba(8,14,15,0.6);';
      const card = document.createElement('div');
      card.className = 'card logs-card';
      const head = document.createElement('div');
      head.className = 'logs-head';
      const title = document.createElement('span');
      title.textContent = 'Update logs';
      const x = document.createElement('button');
      x.className = 'pill'; x.type = 'button'; x.textContent = 'Close';
      x.onclick = closeLogs;
      head.append(title, x);
      const list = document.createElement('div');
      list.className = 'logs-list';
      list.textContent = 'Loading...';
      card.append(head, list);
      ov.append(card);
      ov.addEventListener('click', e => { if (e.target === ov) closeLogs(); });
      document.body.appendChild(ov);
      document.addEventListener('keydown', logsEsc);
      try {
        const data = await fetchLogs();
        list.textContent = '';
        if (!data.length) list.textContent = 'No updates yet.';
        data.forEach(d => {
          const it = document.createElement('div');
          it.className = 'log-item';
          const av = document.createElement('div');
          av.className = 'log-av';
          const initial = document.createElement('span');
          initial.textContent = (d.user[0] || '?').toUpperCase();
          av.appendChild(initial);
          const tryAvatar = i => {
            if (!d.avatars || i >= d.avatars.length) return;
            const img = new Image();
            img.alt = '';
            img.referrerPolicy = 'no-referrer';
            img.onload = () => { av.textContent = ''; av.appendChild(img); };
            img.onerror = () => tryAvatar(i + 1);
            img.src = d.avatars[i];
          };
          tryAvatar(0);
          const body = document.createElement('div');
          body.className = 'log-body';
          const m = document.createElement('div');
          m.className = 'log-msg';
          m.textContent = d.msg;
          const meta = document.createElement('div');
          meta.className = 'log-meta';
          const who = document.createElement('b');
          who.textContent = d.user;
          meta.append(who, document.createTextNode(d.date ? ' \u2022 ' + timeAgo(d.date) : ''));
          body.append(m, meta);
          it.append(av, body);
          list.appendChild(it);
        });
      } catch (e) {
        list.textContent = "Couldn't load the update logs right now. Try again in a bit.";
      }
    }
    document.getElementById('logsBtn').onclick = openLogs;
    function showError(g) {
      current = null;
      const d = document.createElement('div');
      d.className = 'err';
      d.innerHTML = '<p>This game would not load.</p>';
      const r = document.createElement('button'); r.className = 'pill primary'; r.type = 'button'; r.textContent = 'Retry';
      r.onclick = () => openGame(g);
      const n = document.createElement('button'); n.className = 'pill'; n.type = 'button'; n.textContent = 'Open in new tab';
      n.onclick = () => window.open(g.file, '_blank', 'noopener');
      d.append(r, n);
      frameBox.replaceChildren(d);
      document.getElementById('winTitle').textContent = g.title;
      player.classList.add('show');
      document.body.classList.add('playing');
      c.style.display = 'none';
      ring.style.display = 'none';
    }
    const frameBox = document.getElementById('frameBox');
    document.getElementById('closeGame').onclick = () => {
      const old = document.getElementById('fpsErr'); if (old) old.remove();
      stopPlayTimer();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      player.classList.remove('show');
      document.body.classList.remove('playing');
      frameBox.replaceChildren();
      current = null;
    };
    document.getElementById('fsGame').onclick = () => {
      const f = frameBox.querySelector('iframe');
      if (f && f.requestFullscreen) f.requestFullscreen();
    };
    document.getElementById('blankGame').onclick = () => {
      if (!current) return;
      const w = window.open('about:blank', '_blank');
      if (!w) { alert('Your browser blocked the pop-up. Allow pop-ups for this site, then try again.'); return; }
      const f = w.document.createElement('iframe');
      f.srcdoc = current.doc;
      blankShell(w, f);
      document.getElementById('closeGame').click();
    };

    const FAVORITES = ["gladihoppers"];
    const rowsEl = document.getElementById('rows');
    const favsEl = document.getElementById('favs'), favsGrid = document.getElementById('favsGrid');
    const recentEl = document.getElementById('recent'), recentGrid = document.getElementById('recentGrid');
    const mineEl = document.getElementById('mine'), mineGrid = document.getElementById('mineGrid');
    const searchEl = document.getElementById('search');
    let allGames = [];
    const jget = k => { try { return JSON.parse(LS.get(k, '[]')); } catch (e) { return []; } };
    const jset = (k, v) => LS.set(k, JSON.stringify(v));

    function toggleStar(title) {
      let list = jget('starred');
      list = list.includes(title) ? list.filter(t => t !== title) : [title, ...list];
      jset('starred', list);
      document.querySelectorAll('.star').forEach(b => {
        const on = list.includes(b.dataset.t);
        b.classList.toggle('on', on);
        b.textContent = on ? '\u2605' : '\u2606';
      });
      renderRows();
    }
    function pushRecent(title) {
      jset('recent', [title, ...jget('recent').filter(t => t !== title)].slice(0, 8));
      renderRows();
    }
    function card(g) {
      const a = document.createElement('div');
      a.className = 'game';
      a.dataset.n = g.title.toLowerCase();
      a.onclick = () => g.file && openGame(g);
      const t = document.createElement('img');
      t.className = 'thumb';
      t.loading = 'lazy';
      t.decoding = 'async';
      t.alt = '';
      t.onerror = () => { t.style.opacity = '0'; };
      if (g.thumb) t.src = g.thumb;
      const n = document.createElement('div');
      n.className = 'name';
      n.textContent = g.title;
      const st = document.createElement('button');
      const on = jget('starred').includes(g.title);
      st.className = 'star' + (on ? ' on' : '');
      st.type = 'button';
      st.dataset.t = g.title;
      st.title = 'Favorite';
      st.textContent = on ? '\u2605' : '\u2606';
      st.onclick = e => { e.stopPropagation(); toggleStar(g.title); };
      const gSec = getGamePlaySec(g.title);
      if (gSec >= 60) {
        const b = document.createElement('span');
        b.className = 'time-badge';
        b.textContent = formatDuration(gSec);
        a.append(t, b, n, st);
      } else {
        a.append(t, n, st);
      }
      return a;
    }
    function fill(el, list) {
      const frag = document.createDocumentFragment();
      list.forEach(g => frag.appendChild(card(g)));
      el.replaceChildren(frag);
    }
    function renderRows() {
      const byTitle = new Map(allGames.map(g => [g.title, g]));
      const rec = jget('recent').map(t => byTitle.get(t)).filter(Boolean);
      const mine = jget('starred').map(t => byTitle.get(t)).filter(Boolean);
      const favs = allGames.filter(g => FAVORITES.some(f => g.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes(f)));
      fill(recentGrid, rec); recentEl.style.display = rec.length ? 'block' : 'none';
      fill(mineGrid, mine); mineEl.style.display = mine.length ? 'block' : 'none';
      fill(favsGrid, favs); favsEl.style.display = favs.length ? 'block' : 'none';
      renderContinuePlaying(byTitle);
    }
    function applyFilter() {
      const q = searchEl.value.trim().toLowerCase();
      let n = 0;
      for (const el of gridEl.children) {
        const hit = !q || el.dataset.n.includes(q);
        el.style.display = hit ? '' : 'none';
        if (hit) n++;
      }
      rowsEl.style.display = q ? 'none' : '';
      statusEl.textContent = q ? n + ' found' : allGames.length + ' games';
    }
    searchEl.addEventListener('input', applyFilter);
    let sortAZ = LS.get('sortAZ', '0') === '1';
    const sortBtn = document.getElementById('sortBtn');
    function render(list) {
      if (list) allGames = list;
      const shown = sortAZ ? [...allGames].sort((x, y) => x.title.localeCompare(y.title)) : allGames;
      fill(gridEl, shown);
      sortBtn.textContent = 'A-Z: ' + (sortAZ ? 'on' : 'off');
      renderRows();
      applyFilter();
    }
    sortBtn.onclick = () => { sortAZ = !sortAZ; LS.set('sortAZ', sortAZ ? '1' : '0'); render(); };
    document.getElementById('randBtn').onclick = () => {
      const pool = allGames.filter(g => g.file);
      if (pool.length) openGame(pool[Math.floor(Math.random() * pool.length)]);
    };
    async function loadGames() {
      if (gamesLoaded) return;
      statusEl.textContent = "Loading games...";
      const list = await loadGn();
      if (list.length) {
        gamesLoaded = true;
        render(list);
      } else {
        statusEl.textContent = "Couldn't load the game library.";
      }
    }

    const LOGO = id => 'https://ssl.gstatic.com/images/branding/product/2x/' + id + '_2020q4_48dp.png';
    const LOGOS = { classroom: 'classroom', docs: 'docs', drive: 'drive', slides: 'slides', gmail: 'gmail' };
    const fav = d => 'https://www.google.com/s2/favicons?domain=' + d + '&sz=64';
    const THEMES = [
      { id: 'teal', name: 'Teal', sw: '#0d7b57', bg: '#141e1f', pn: '#1c2a2b' },
      { id: 'movly', name: 'Movly Special', sw: '#00bcd4', bg: '#eefcff', pn: '#ffffff' },
      { id: 'obsidian', name: 'Obsidian', sw: '#6d28d9', bg: '#07050b', pn: '#140d22' },
      { id: 'ocean', name: 'Ocean', sw: '#2f80ed', bg: '#0b1626', pn: '#122238' },
      { id: 'crimson', name: 'Crimson', sw: '#dc2626', bg: '#120808', pn: '#1f0f10' },
      { id: 'sunset', name: 'Sunset', sw: '#f97316', bg: '#150e08', pn: '#241811' },
      { id: 'rose', name: 'Rose', sw: '#ec4899', bg: '#180b12', pn: '#271420' },
      { id: 'lime', name: 'Lime', sw: '#84cc16', bg: '#0e1408', pn: '#18210f' },
      { id: 'gold', name: 'Gold', sw: '#eab308', bg: '#14110a', pn: '#211c10' },
      { id: 'graphite', name: 'Graphite', sw: '#9ca3af', bg: '#121212', pn: '#1d1d1d' },
      { id: 'snow', name: 'Snow', sw: '#4f46e5', bg: '#f3f4f6', pn: '#ffffff' }
    ];
    const CLOAKS = [
      { id: 'none', name: 'None' },
      { id: 'classroom', name: 'Google Classroom', title: 'Classroom', domain: 'classroom.google.com' },
      { id: 'docs', name: 'Google Docs', title: 'Google Docs', domain: 'docs.google.com' },
      { id: 'drive', name: 'Google Drive', title: 'My Drive - Google Drive', domain: 'drive.google.com' },
      { id: 'slides', name: 'Google Slides', title: 'Google Slides', domain: 'slides.google.com' },
      { id: 'gmail', name: 'Gmail', title: 'Inbox - Gmail', domain: 'mail.google.com' },
      { id: 'google', name: 'Google', title: 'Google', domain: 'google.com' },
      { id: 'custom', name: 'Custom' }
    ];
    const origTitle = document.title;
    const origIcon = (document.querySelector('link[rel~="icon"]') || {}).href || '';
    function setIcon(href, isCloak) {
      document.querySelectorAll('link[rel*="icon"]').forEach(el => el.remove());
      if (!href) return;
      const l = document.createElement('link');
      l.rel = 'icon';
      if (isCloak) l.dataset.cloak = '1';
      l.href = href;
      document.head.appendChild(l);
    }
    function normalizeIconUrl(val) {
      const v = String(val || '').trim();
      if (!v) return '';
      if (/^(https?:|data:|blob:|\/)/i.test(v)) return v;
      if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(v)) return fav(v);
      return 'https://' + v;
    }
    function applyCloak(id) {
      const c = CLOAKS.find(x => x.id === id) || CLOAKS[0];
      if (c.id === 'custom') {
        document.title = LS.get('cTitle', '') || origTitle;
        const customIcon = normalizeIconUrl(LS.get('cIcon', ''));
        setIcon(customIcon || origIcon, !!customIcon);
      } else if (c.id === 'none') {
        document.title = origTitle;
        setIcon(origIcon, false);
      } else {
        document.title = c.title || origTitle;
        const primary = LOGOS[c.id] ? LOGO(LOGOS[c.id]) : fav(c.domain);
        setIcon(primary, true);
      }
      LS.set('cloak', c.id);
      document.querySelectorAll('#cloakOpts .tile').forEach(b => b.classList.toggle('on', b.dataset.id === c.id));
    }
    function applyTheme(id) {
      const t = THEMES.find(x => x.id === id) || THEMES[0];
      document.documentElement.setAttribute('data-theme', t.id);
      LS.set('theme', t.id);
      document.querySelectorAll('#themeOpts .theme').forEach(b => b.classList.toggle('on', b.dataset.id === t.id));
    }
    THEMES.forEach(t => {
      const b = document.createElement('button');
      b.className = 'theme'; b.type = 'button'; b.dataset.id = t.id;
      b.innerHTML = '<span class="prev" style="background:' + t.bg + '"><span class="pbar" style="background:' + t.pn + '"></span><span class="pdot" style="background:' + t.sw + '"></span></span><span>' + t.name + '</span>';
      b.onclick = () => applyTheme(t.id);
      document.getElementById('themeOpts').appendChild(b);
    });
    CLOAKS.forEach(c => {
      const b = document.createElement('button');
      b.className = 'tile'; b.type = 'button'; b.dataset.id = c.id;
      const src = (c.id === 'none' || c.id === 'custom') ? '' : (LOGOS[c.id] ? LOGO(LOGOS[c.id]) : fav(c.domain));
      b.innerHTML = (src ? '<img alt="" src="' + src + '">' : '<span class="noimg"></span>') + '<span>' + c.name + '</span>';
      const im = b.querySelector('img');
      if (im && c.domain) im.onerror = () => { im.onerror = null; im.src = fav(c.domain); };
      b.onclick = () => applyCloak(c.id);
      document.getElementById('cloakOpts').appendChild(b);
    });
    if (LS.get('themeV', '') !== '2') {
      if (LS.get('theme', 'teal') === 'teal') LS.set('theme', 'graphite');
      LS.set('themeV', '2');
    }
    applyTheme(LS.get('theme', 'graphite'));
    applyCloak(LS.get('cloak', 'none'));

    const FONTS = [
      { id: 'poppins', name: 'Poppins', css: '"Poppins", system-ui, sans-serif', gf: 'Poppins:wght@400;500;600' },
      { id: 'inter', name: 'Inter', css: '"Inter", system-ui, sans-serif', gf: 'Inter:wght@400;500;600' },
      { id: 'nunito', name: 'Nunito', css: '"Nunito", system-ui, sans-serif', gf: 'Nunito:wght@400;600;700' },
      { id: 'roboto-mono', name: 'Roboto Mono', css: '"Roboto Mono", ui-monospace, monospace', gf: 'Roboto+Mono:wght@400;500;600' },
      { id: 'comic', name: 'Comic Neue', css: '"Comic Neue", "Comic Sans MS", cursive', gf: 'Comic+Neue:wght@400;700' },
      { id: 'pixel', name: 'Pixel', css: '"Press Start 2P", monospace', gf: 'Press+Start+2P' },
      { id: 'serif', name: 'Playfair', css: '"Playfair Display", Georgia, serif', gf: 'Playfair+Display:wght@400;600' },
      { id: 'system', name: 'System', css: 'system-ui, -apple-system, "Segoe UI", sans-serif', gf: '' }
    ];
    const loadedFonts = new Set(['poppins']);
    function loadFonts(list) {
      const fams = list.filter(f => f.gf && !loadedFonts.has(f.id));
      if (!fams.length) return;
      fams.forEach(f => loadedFonts.add(f.id));
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?' + fams.map(f => 'family=' + f.gf).join('&') + '&display=swap';
      document.head.appendChild(l);
    }
    function applyFont(id) {
      const f = FONTS.find(x => x.id === id) || FONTS[0];
      loadFonts([f]);
      document.documentElement.style.setProperty('--font', f.css);
      LS.set('font', f.id);
      document.querySelectorAll('#fontOpts .tile').forEach(b => b.classList.toggle('on', b.dataset.id === f.id));
    }
    FONTS.forEach(f => {
      const b = document.createElement('button');
      b.className = 'tile'; b.type = 'button'; b.dataset.id = f.id;
      b.innerHTML = '<span class="font-aa" style="font-family:' + f.css.replace(/"/g, "'") + '">Aa</span><span>' + f.name + '</span>';
      b.onclick = () => applyFont(f.id);
      document.getElementById('fontOpts').appendChild(b);
    });
    applyFont(LS.get('font', 'poppins'));
    document.getElementById('settingsBtn').addEventListener('click', () => loadFonts(FONTS));

    function goAway() {
      const url = 'https://classroom.google.com';
      try { window.top.location.href = url; } catch (e) { location.href = url; }
    }
    function blankShell(w, frame) {
      const d = w.document;
      d.title = document.title;
      const ic = document.querySelector('link[rel~="icon"]');
      if (ic && ic.href) {
        const l = d.createElement('link');
        l.rel = 'icon';
        l.href = ic.href;
        d.head.appendChild(l);
      }
      d.documentElement.style.cssText = 'margin:0;height:100%;background:#000';
      d.body.style.cssText = 'margin:0;height:100%;background:#000;overflow:hidden';
      frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0';
      frame.allow = 'fullscreen; autoplay; gamepad';
      frame.setAttribute('allowfullscreen', '');
      d.body.appendChild(frame);
    }
    function openBlank(silent) {
      const w = window.open('about:blank', '_blank');
      if (!w) {
        if (!silent) alert('Your browser blocked the pop-up. Allow pop-ups for this site, then try again.');
        return false;
      }
      const f = w.document.createElement('iframe');
      f.src = location.href.split('#')[0];
      blankShell(w, f);
      window.removeEventListener('beforeunload', leaveHandler);
      location.replace('https://classroom.google.com');
      return true;
    }
    document.getElementById('blankBtn').onclick = () => openBlank(false);
    const leaveBtn = document.getElementById('leaveWarn');
    let leaveOn = LS.get('leave', '0') === '1';
    const leaveHandler = e => { e.preventDefault(); e.returnValue = ''; };
    function applyLeave() {
      leaveBtn.textContent = 'Confirm before closing: ' + (leaveOn ? 'on' : 'off');
      leaveBtn.classList.toggle('on', leaveOn);
      if (leaveOn) window.addEventListener('beforeunload', leaveHandler);
      else window.removeEventListener('beforeunload', leaveHandler);
    }
    leaveBtn.onclick = () => { leaveOn = !leaveOn; LS.set('leave', leaveOn ? '1' : '0'); applyLeave(); };
    applyLeave();

    const panicInput = document.getElementById('panicKey');
    const panicSaveBtn = document.getElementById('panicSave');
    let panicKey = LS.get('panic', '`');
    panicInput.value = panicKey;
    panicSaveBtn.onclick = () => {
      if (panicInput.value) {
        panicKey = panicInput.value;
        LS.set('panic', panicKey);
        panicSaveBtn.textContent = 'Saved';
        setTimeout(() => { panicSaveBtn.textContent = 'Save'; }, 1200);
      }
    };

    const appsBtn = document.getElementById('appsBtn');
    const linksBtn = document.getElementById('linksBtn');
    const settingsBtn = document.getElementById('settingsBtn');
    const creditsBtn = document.getElementById('creditsBtn');
    function show(view) {
      ['games', 'apps', 'links', 'settings', 'credits'].forEach(v => document.body.classList.toggle('view-' + v, view === v));
      homeBtn.classList.toggle('active', view === 'home');
      gamesBtn.classList.toggle('active', view === 'games');
      appsBtn.classList.toggle('active', view === 'apps');
      linksBtn.classList.toggle('active', view === 'links');
      settingsBtn.classList.toggle('active', view === 'settings');
      creditsBtn.classList.toggle('active', view === 'credits');
      if (view === 'games') loadGames();
    }
    homeBtn.onclick = () => show('home');
    gamesBtn.onclick = () => show('games');
    appsBtn.onclick = () => show('apps');
    linksBtn.onclick = () => show('links');
    settingsBtn.onclick = () => show('settings');
    creditsBtn.onclick = () => show('credits');

    const tour = document.getElementById('tour');
    const hint = document.getElementById('hint');
    const spot = document.getElementById('spot');
    const hintText = document.getElementById('hintText');
    const gotit = document.getElementById('gotit');
    const STEPS = [
      { target: '.sidebar', pad: 6, side: 'left', text: "This is the sidebar. Everything on the site is one click away from here." },
      { target: '#homeBtn', pad: 8, side: 'left', view: 'home', text: "Home takes you back to the start screen." },
      { target: '#gamesBtn', pad: 8, side: 'left', view: 'games', text: "The gamepad opens the library. Pick any game and it plays in a window you can make fullscreen or pop into about:blank." },
      { target: '#games', pad: 0, side: 'page', view: 'games', text: "Search for a game up top, or scroll through the whole list. Click a card to play." },
      { target: '#appsBtn', pad: 8, side: 'left', view: 'apps', text: "Apps lives here. It's empty for now." },
      { target: '#linksBtn', pad: 8, side: 'left', view: 'links', text: "Link Finder lives here. Check back soon!" },
      { target: '#settingsBtn', pad: 8, side: 'left', view: 'settings', text: "Settings is where you pick a theme, disguise the tab as Google Classroom, and set a panic key." },
      { target: '#settings', pad: 0, side: 'page', view: 'settings', text: "Try a theme or a tab disguise now. Your choices are saved." },
      { target: '#creditsBtn', pad: 8, side: 'left', view: 'credits', text: "Credits shows who made the site." }
    ];
    let step = 0;
    const hintStep = document.getElementById('hintStep');
    const skipTour = document.getElementById('skipTour');
    function placeStep() {
      const st = STEPS[step];
      if (st.view) show(st.view);
      const el = document.querySelector(st.target);
      const r = el.getBoundingClientRect();
      spot.style.top = (r.top - st.pad) + 'px';
      spot.style.left = (r.left - st.pad) + 'px';
      spot.style.width = (r.width + st.pad * 2) + 'px';
      spot.style.height = (r.height + st.pad * 2) + 'px';
      spot.style.borderRadius = st.target === '.sidebar' ? '46px' : (st.side === 'page' ? '20px' : '16px');
      hintStep.textContent = (step + 1) + ' of ' + STEPS.length;
      hintText.textContent = st.text;
      gotit.textContent = step === STEPS.length - 1 ? 'Done' : 'Next';
      hint.style.top = hint.style.left = hint.style.right = hint.style.bottom = hint.style.transform = '';
      if (st.side === 'page') {
        hint.classList.add('nowarrow');
        hint.style.left = '50%';
        hint.style.bottom = '36px';
        hint.style.transform = 'translateX(-50%)';
      } else {
        hint.classList.remove('nowarrow');
        hint.style.right = (innerWidth - r.left + st.pad + 8) + 'px';
        hint.style.top = (r.top + r.height / 2) + 'px';
        hint.style.transform = 'translateY(-50%)';
      }
      hint.classList.remove('show'); void hint.offsetWidth; hint.classList.add('show');
    }
    function endTour() {
      hint.classList.remove('show');
      spot.classList.remove('show');
      show('home');
    }
    document.getElementById('tourYes').onclick = () => {
      tour.classList.add('hide');
      step = 0;
      spot.classList.add('show');
      placeStep();
    };
    document.getElementById('tourNo').onclick = () => tour.classList.add('hide');
    gotit.onclick = () => {
      if (step >= STEPS.length - 1) return endTour();
      step++;
      placeStep();
    };
    skipTour.onclick = endTour;

    let SIZE = 28; const HOTSPOT_X = 0.16, HOTSPOT_Y = 0.11;
    const c = document.getElementById('cursor');
    const ring = document.getElementById('cursorRing');
    const INTERACTIVE_SEL = 'a, button, input, .game, .sug-item, .opt, .theme, .tile';
    let mx = -100, my = -100, rx = -100, ry = -100, rafId = 0;

    function tickRing() {
      rx += (mx - rx) * 0.22;
      ry += (my - ry) * 0.22;
      const rw = ring.offsetWidth || 32;
      ring.style.transform = `translate(${rx - rw / 2}px, ${ry - rw / 2}px)`;
      if (Math.abs(mx - rx) > 0.2 || Math.abs(my - ry) > 0.2) {
        rafId = requestAnimationFrame(tickRing);
      } else {
        rafId = 0;
      }
    }

    document.addEventListener('mousemove', e => {
      if (document.body.classList.contains('playing')) return;
      mx = e.clientX; my = e.clientY;
      if (rx < 0) { rx = mx; ry = my; }
      c.style.display = 'block';
      ring.style.display = 'block';
      const isHover = !!(e.target && e.target.closest && e.target.closest(INTERACTIVE_SEL));
      c.classList.toggle('hover', isHover);
      ring.classList.toggle('hover', isHover);
      c.style.transform = `translate(${mx - SIZE * HOTSPOT_X}px, ${my - SIZE * HOTSPOT_Y}px)${c.classList.contains('down') ? ' scale(0.88)' : ''}`;
      if (!rafId) rafId = requestAnimationFrame(tickRing);
    });
    document.addEventListener('mousedown', () => { c.classList.add('down'); ring.classList.add('down'); });
    document.addEventListener('mouseup', () => { c.classList.remove('down'); ring.classList.remove('down'); });
    document.addEventListener('mouseleave', () => {
      c.style.display = 'none'; ring.style.display = 'none';
      c.classList.remove('down', 'hover'); ring.classList.remove('down', 'hover');
    });

    function panicHandler(e) {
      if (e.target && e.target.tagName === 'INPUT') return;
      if (e.key !== panicKey) return;
      if (LS.get('panicMode', 'redirect') === 'fake') document.body.classList.toggle('fake');
      else goAway();
    }
    document.addEventListener('keydown', panicHandler);
    document.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') {
        if (e.key === 'Escape') e.target.blur();
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        if (document.body.classList.contains('view-games')) searchEl.focus();
        else { show('home'); homeSearchEl.focus(); }
      }
      else if (e.key === 'Escape') {
        if (document.body.classList.contains('fake')) document.body.classList.remove('fake');
        else if (player.classList.contains('show') && !document.fullscreenElement) document.getElementById('closeGame').click();
      }
    });

    function toggleBtn(id, key, label, cb) {
      const b = document.getElementById(id);
      let on = LS.get(key, '0') === '1';
      const paint = () => { b.textContent = label + ': ' + (on ? 'on' : 'off'); b.classList.toggle('on', on); };
      b.onclick = () => { on = !on; LS.set(key, on ? '1' : '0'); paint(); cb && cb(on); };
      paint();
      return () => on;
    }
    const autoBlankOn = toggleBtn('autoBlank', 'autoblank', 'Auto about:blank');
    if (autoBlankOn() && window.top === window && !window.opener) {
      const once = () => {
        if (openBlank(true)) {
          document.removeEventListener('click', once);
          document.removeEventListener('keydown', once);
        }
      };
      document.addEventListener('click', once);
      document.addEventListener('keydown', once);
    }
    const panicModeBtn = document.getElementById('panicMode');
    const paintPanic = () => { panicModeBtn.textContent = 'Action: ' + (LS.get('panicMode', 'redirect') === 'fake' ? 'fake page' : 'redirect'); };
    panicModeBtn.onclick = () => { LS.set('panicMode', LS.get('panicMode', 'redirect') === 'fake' ? 'redirect' : 'fake'); paintPanic(); };
    paintPanic();
    document.getElementById('fakePreview').onclick = () => document.body.classList.add('fake');
    document.getElementById('fake').onclick = () => document.body.classList.remove('fake');

    document.getElementById('cTitle').value = LS.get('cTitle', '');
    document.getElementById('cIcon').value = LS.get('cIcon', '');
    const cApplyBtn = document.getElementById('cApply');
    cApplyBtn.onclick = () => {
      LS.set('cTitle', document.getElementById('cTitle').value.trim());
      LS.set('cIcon', document.getElementById('cIcon').value.trim());
      applyCloak('custom');
      cApplyBtn.textContent = 'Applied';
      setTimeout(() => { cApplyBtn.textContent = 'Apply custom'; }, 1200);
    };

    const curOn = () => LS.get('cursorOff', '0') !== '1';
    const curBtn = document.getElementById('curToggle');
    function applyCursor() {
      document.body.classList.toggle('nocur', !curOn());
      curBtn.textContent = 'Custom cursor: ' + (curOn() ? 'on' : 'off');
      curBtn.classList.toggle('on', curOn());
    }
    curBtn.onclick = () => { LS.set('cursorOff', curOn() ? '1' : '0'); applyCursor(); };
    applyCursor();
    const SIZES = [['small', 22], ['medium', 28], ['large', 36]];
    const sizeBtn = document.getElementById('curSize');
    function applySize() {
      const cur = SIZES.find(x => x[0] === LS.get('csize', 'medium')) || SIZES[1];
      SIZE = cur[1];
      c.style.width = c.style.height = SIZE + 'px';
      sizeBtn.textContent = 'Cursor size: ' + cur[0];
    }
    sizeBtn.onclick = () => {
      const i = SIZES.findIndex(x => x[0] === LS.get('csize', 'medium'));
      LS.set('csize', SIZES[(i + 1) % SIZES.length][0]);
      applySize();
    };
    applySize();

    if (LS.get('tourDone', '0') === '1') tour.classList.add('hide');
    ['tourYes', 'tourNo'].forEach(id => document.getElementById(id).addEventListener('click', () => LS.set('tourDone', '1')));
    document.getElementById('tourAgain').onclick = () => { show('home'); tour.classList.remove('hide'); };
    document.getElementById('resetAll').onclick = () => {
      if (!confirm('Reset all settings, favorites and recent games?')) return;
      try { localStorage.clear(); } catch (e) {}
      location.reload();
    };

    const timePlayedValEl = document.getElementById('timePlayedVal');
    let activeGameTitle = null;
    let playInterval = null;

    function getTotalPlaySec() {
      return Math.max(0, parseInt(LS.get('totalPlaySec', '0'), 10) || 0);
    }
    function getGamePlayMap() {
      try { return JSON.parse(LS.get('gamePlaySec', '{}')) || {}; } catch (e) { return {}; }
    }
    function getGamePlaySec(title) {
      return Math.max(0, parseInt(getGamePlayMap()[title], 10) || 0);
    }
    function formatDuration(sec) {
      if (sec < 60) return sec + 's';
      const mins = Math.floor(sec / 60);
      if (mins < 60) return mins + 'm';
      const hrs = Math.floor(mins / 60);
      const remM = mins % 60;
      return remM ? hrs + 'h ' + remM + 'm' : hrs + 'h';
    }
    function updateTimePlayedUI() {
      timePlayedValEl.textContent = formatDuration(getTotalPlaySec());
    }
    function startPlayTimer(title) {
      stopPlayTimer();
      activeGameTitle = title;
      playInterval = setInterval(() => {
        if (document.hidden || !player.classList.contains('show')) return;
        const nextTotal = getTotalPlaySec() + 1;
        LS.set('totalPlaySec', String(nextTotal));
        if (activeGameTitle) {
          const map = getGamePlayMap();
          map[activeGameTitle] = (parseInt(map[activeGameTitle], 10) || 0) + 1;
          LS.set('gamePlaySec', JSON.stringify(map));
        }
        updateTimePlayedUI();
      }, 1000);
    }
    function stopPlayTimer() {
      stopFpsWatch();
      if (playInterval) {
        clearInterval(playInterval);
        playInterval = null;
      }
      activeGameTitle = null;
      renderRows();
    }
    window.addEventListener('beforeunload', stopPlayTimer);
    updateTimePlayedUI();

    const continueGrid = document.getElementById('continueGrid');
    const continueEmpty = document.getElementById('continueEmpty');
    const continueCount = document.getElementById('continueCount');
    function renderContinuePlaying(byTitle) {
      if (!byTitle) byTitle = new Map(allGames.map(g => [g.title, g]));
      const rec = jget('recent').map(t => byTitle.get(t)).filter(Boolean);
      if (rec.length) {
        fill(continueGrid, rec);
        continueGrid.style.display = 'grid';
        continueEmpty.style.display = 'none';
        continueCount.textContent = rec.length + (rec.length === 1 ? ' game' : ' games');
      } else {
        continueGrid.replaceChildren();
        continueGrid.style.display = 'none';
        continueEmpty.style.display = 'block';
        continueCount.textContent = '';
      }
    }

    const homeSearchWrap = document.getElementById('homeSearchWrap');
    const homeSearchEl = document.getElementById('homeSearch');
    const homeSearchClear = document.getElementById('homeSearchClear');
    const homeSuggestions = document.getElementById('homeSuggestions');
    let sugIndex = -1;
    let currentMatches = [];

    function escapeHtml(str) {
      return str.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }
    function highlightMatch(title, query) {
      const idx = title.toLowerCase().indexOf(query.toLowerCase());
      if (idx === -1 || !query) return escapeHtml(title);
      return escapeHtml(title.slice(0, idx))
        + '<mark>' + escapeHtml(title.slice(idx, idx + query.length)) + '</mark>'
        + escapeHtml(title.slice(idx + query.length));
    }
    function closeSuggestions() {
      homeSearchWrap.classList.remove('open');
      sugIndex = -1;
    }
    function renderSuggestions() {
      const q = homeSearchEl.value.trim();
      homeSearchClear.style.display = q ? 'block' : 'none';
      if (!q) {
        closeSuggestions();
        return;
      }
      const ql = q.toLowerCase();

      const starts = [];
      const contains = [];
      for (const g of allGames) {
        const tl = g.title.toLowerCase();
        if (tl.startsWith(ql)) starts.push(g);
        else if (tl.includes(ql)) contains.push(g);
      }
      currentMatches = [...starts, ...contains].slice(0, 8);
      sugIndex = -1;

      if (!allGames.length) {
        homeSuggestions.innerHTML = '<div class="sug-empty">Loading game library...</div>';
        homeSearchWrap.classList.add('open');
        return;
      }
      if (!currentMatches.length) {
        homeSuggestions.innerHTML = '<div class="sug-empty">No games matching "' + escapeHtml(q) + '"</div>';
        homeSearchWrap.classList.add('open');
        return;
      }
      const frag = document.createDocumentFragment();
      currentMatches.forEach((g) => {
        const item = document.createElement('div');
        item.className = 'sug-item';
        item.setAttribute('role', 'option');
        const img = document.createElement('img');
        img.className = 'sug-icon';
        img.alt = '';
        img.onerror = () => { img.style.opacity = '0'; };
        if (g.thumb) img.src = g.thumb;
        const name = document.createElement('div');
        name.className = 'sug-name';
        name.innerHTML = highlightMatch(g.title, q);
        const hintEl = document.createElement('div');
        hintEl.className = 'sug-hint';
        const played = getGamePlaySec(g.title);
        hintEl.textContent = played >= 60 ? formatDuration(played) + ' played' : 'Play';
        item.append(img, name, hintEl);
        item.onmousedown = e => {
          e.preventDefault();
          closeSuggestions();
          openGame(g);
        };
        frag.appendChild(item);
      });
      homeSuggestions.replaceChildren(frag);
      homeSearchWrap.classList.add('open');
    }
    function updateActiveSug() {
      const items = homeSuggestions.querySelectorAll('.sug-item');
      items.forEach((el, i) => el.classList.toggle('active', i === sugIndex));
    }

    homeSearchEl.addEventListener('input', () => {
      if (!gamesLoaded) loadGames().then(renderSuggestions);
      renderSuggestions();
    });
    homeSearchEl.addEventListener('focus', () => {
      if (!gamesLoaded) loadGames().then(renderSuggestions);
      if (homeSearchEl.value.trim()) renderSuggestions();
    });
    homeSearchEl.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') {
        if (!currentMatches.length) return;
        e.preventDefault();
        sugIndex = (sugIndex + 1) % currentMatches.length;
        updateActiveSug();
      } else if (e.key === 'ArrowUp') {
        if (!currentMatches.length) return;
        e.preventDefault();
        sugIndex = (sugIndex - 1 + currentMatches.length) % currentMatches.length;
        updateActiveSug();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (sugIndex >= 0 && currentMatches[sugIndex]) {
          const picked = currentMatches[sugIndex];
          closeSuggestions();
          openGame(picked);
        } else if (currentMatches.length) {
          const picked = currentMatches[0];
          closeSuggestions();
          openGame(picked);
        } else if (homeSearchEl.value.trim()) {
          searchEl.value = homeSearchEl.value.trim();
          closeSuggestions();
          show('games');
          applyFilter();
        }
      } else if (e.key === 'Escape') {
        closeSuggestions();
        homeSearchEl.blur();
      }
    });
    homeSearchClear.onclick = () => {
      homeSearchEl.value = '';
      closeSuggestions();
      homeSearchEl.focus();
    };
    document.addEventListener('click', e => {
      if (!homeSearchWrap.contains(e.target)) closeSuggestions();
    });

    loadGames();

    const RAW = 'https://raw.githubusercontent.com/bruhdiggerr-cmyk/MOVLYGAMES/main/';
    const announceEl = document.getElementById('announceText');
    const seen = {};

    async function getRaw(name) {
      try {
        const res = await fetch(RAW + name + '?t=' + Date.now(), { cache: 'no-store' });
        return res.ok ? await res.text() : null;
      } catch (e) { return null; }
    }

    function applyLiveCss(css) {
      let s = document.getElementById('liveStyle');
      if (!s) { s = document.createElement('style'); s.id = 'liveStyle'; document.head.appendChild(s); }
      s.textContent = css;
      document.querySelectorAll('link[rel="stylesheet"]').forEach(l => {
        if ((l.getAttribute('href') || '').includes('style.css')) l.disabled = true;
      });
    }

    async function syncRepo() {
      const [css, ann, html] = await Promise.all([
        getRaw('style.css'), getRaw('announcements.txt'), getRaw('index.html')
      ]);
      if (css && css !== seen.css) {
        if (seen.css !== undefined) applyLiveCss(css);
        seen.css = css;
      }
      if (ann && ann.trim() && ann !== seen.ann) {
        seen.ann = ann;
        if (announceEl) announceEl.textContent = ann.trim();
      }
      if (html) {
        if (seen.html !== undefined && html !== seen.html && !player.classList.contains('show')) {
          location.reload();
        }
        seen.html = html;
      }
    }
    syncRepo();
    setInterval(() => { if (!document.hidden) syncRepo(); }, 30000);

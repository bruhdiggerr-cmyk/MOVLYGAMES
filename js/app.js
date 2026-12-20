// Paste the deployed Google Apps Script /exec URL here when it is ready.
const FEEDBACK_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxXp7KYt_41gLZmMahDrgPXmzZ_SU-Ugp6nb1dU32dg086vtnxVxb_Vzeih_mf9nwl1FA/exec';

const LS = { get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } },
                 set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
    const { fetchWithProxy, injectBase } = window.MovlyModules.corsProxy;
    const { loadGn, gnCandidates, gnClean } = window.MovlyModules.gameCatalog;

    const gridEl = document.getElementById('grid');
    const statusEl = document.getElementById('status');
    const gamesBtn = document.getElementById('gamesBtn');
    const dashboardTimePlayed = document.getElementById('dashboardTimePlayed');
    const dashboardTopGame = document.getElementById('dashboardTopGame');
    const dashboardContinue = document.getElementById('dashboardContinue');
    const player = document.getElementById('player');
    let gamesLoaded = false;
    let gamesLoadAttempted = false;
    let gamesLoadPromise = null;

    let current = null;
    const feedbackTrigger = document.getElementById('feedbackTrigger');
    async function openGame(g) {
      current = null;
      feedbackTrigger.hidden = true;
      for (const u of gnCandidates(g.file)) {
        try {
          const { res } = await fetchWithProxy(u);
          if (!res.ok) continue;
          const rawHtml = await res.text();
          const html = gnClean(rawHtml);
          const docHtml = injectBase(html, u);
          current = { title: g.title, url: u, doc: docHtml };
          feedbackTrigger.hidden = false;
          const f = document.createElement('iframe');
          f.allow = "fullscreen; autoplay; gamepad";
          f.srcdoc = current.doc;
          f.onload = () => { try { f.contentWindow.document.addEventListener('keydown', panicHandler); } catch (e) {} };
          frameBox.replaceChildren(f);
          document.getElementById('winTitle').textContent = g.title;
          player.classList.add('show');
          document.body.classList.add('playing');
          startPlayTimer(g.title);
          pushRecent(g.title);
          return;
        } catch (e) {}
      }
      showError(g);
    }
    function showError(g) {
      current = null;
      feedbackTrigger.hidden = true;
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
    }
    const frameBox = document.getElementById('frameBox');
    document.getElementById('closeGame').onclick = () => {
      stopPlayTimer();
      if (document.fullscreenElement) document.exitFullscreen();
      player.classList.remove('show');
      document.body.classList.remove('playing');
      frameBox.replaceChildren();
      current = null;
      feedbackTrigger.hidden = true;
    };
    document.getElementById('fsGame').onclick = () => {
      const f = frameBox.querySelector('iframe');
      if (f && f.requestFullscreen) f.requestFullscreen();
    };
    document.getElementById('blankGame').onclick = () => {
      if (!current) return;
      const w = window.open('about:blank', '_blank');
      if (!w) return;
      w.document.title = document.title;
      w.document.body.style.cssText = 'margin:0;background:#000';
      const f = w.document.createElement('iframe');
      f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0';
      f.allow = 'fullscreen; autoplay; gamepad';
      f.srcdoc = current.doc;
      w.document.body.appendChild(f);
      document.getElementById('closeGame').click();
    };

    const FAVORITES = ["gladihoppers"];
    const rowsEl = document.getElementById('rows');
    const favsEl = document.getElementById('favs'), favsGrid = document.getElementById('favsGrid');
    const recentEl = document.getElementById('recent'), recentGrid = document.getElementById('recentGrid');
    const mineEl = document.getElementById('mine'), mineGrid = document.getElementById('mineGrid');
    const libraryRecentGrid = document.getElementById('libraryRecentGrid');
    const libraryMineGrid = document.getElementById('libraryMineGrid');
    const libraryMineViewAll = document.getElementById('libraryMineViewAll');
    const LIBRARY_FAVORITES_PREVIEW_LIMIT = 16;
    let libraryMineExpanded = false;
    const searchEl = document.getElementById('search');
    let allGames = [];
    const jget = k => { try { const v = JSON.parse(LS.get(k, '[]')); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
    const jset = (k, v) => LS.set(k, JSON.stringify(v));

    function toggleStar(title) {
      let list = jget('starred');
      list = list.includes(title) ? list.filter(t => t !== title) : [title, ...list];
      jset('starred', list);
      document.querySelectorAll('.star').forEach(b => {
        const on = list.includes(b.dataset.t);
        setFavoriteButtonState(b, on);
      });
      renderRows();
    }
    function setFavoriteButtonState(button, on) {
      const label = on ? 'Remove from favorites' : 'Add to favorites';
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-label', label);
      button.title = label;
    }
    function pushRecent(title) {
      jset('recent', [title, ...jget('recent').filter(t => t !== title)].slice(0, 16));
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
      if (g.thumb) t.src = g.thumb;
      const n = document.createElement('div');
      n.className = 'name';
      n.textContent = g.title;
      const st = document.createElement('button');
      const on = jget('starred').includes(g.title);
      st.className = 'star';
      st.type = 'button';
      st.dataset.t = g.title;
      setFavoriteButtonState(st, on);
      const starIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      starIcon.setAttribute('viewBox', '0 0 24 24');
      starIcon.setAttribute('aria-hidden', 'true');
      const starPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      starPath.setAttribute('d', 'M12 3.5 14.6 8.8 20.4 9.6 16.2 13.7 17.2 19.5 12 16.8 6.8 19.5 7.8 13.7 3.6 9.6 9.4 8.8 12 3.5Z');
      starIcon.appendChild(starPath);
      st.appendChild(starIcon);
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
    function getRecentGame() {
      const recentTitle = jget('recent')[0];
      if (!recentTitle) return null;
      const normalizedTitle = String(recentTitle).toLowerCase().replace(/[^a-z0-9]/g, '');
      return allGames.find(game =>
        game.title === recentTitle ||
        game.title.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedTitle
      ) || null;
    }
    function updateDashboardPanel() {
      dashboardTimePlayed.textContent = document.getElementById('timePlayedVal').textContent;
      dashboardTopGame.textContent = document.getElementById('topGameTitle').textContent;
      const recentTitle = jget('recent')[0];
      const recentGame = getRecentGame();
      dashboardContinue.disabled = !recentGame || !recentGame.file;
      dashboardContinue.textContent = recentGame
        ? 'Continue ' + recentGame.title
        : recentTitle
          ? gamesLoadAttempted && !gamesLoadPromise ? 'Recent game unavailable' : 'Loading recent game...'
          : 'No recent games yet';
    }
    function snapGridToNearestRow() {
      const currentTop = gridEl.scrollTop;
      const scrollPaddingTop = parseFloat(getComputedStyle(gridEl).scrollPaddingTop) || 0;
      const gridTop = gridEl.getBoundingClientRect().top + gridEl.clientTop;
      let nearestTop = currentTop;
      let nearestDistance = Infinity;

      for (const game of gridEl.children) {
        if (game.style.display === 'none') continue;
        const rowTop = currentTop + game.getBoundingClientRect().top - gridTop - scrollPaddingTop;
        const distance = Math.abs(rowTop - currentTop);
        if (distance < nearestDistance) {
          nearestTop = rowTop;
          nearestDistance = distance;
        }
      }

      gridEl.scrollTo({
        top: Math.max(0, nearestTop),
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      });
    }
    let middleButtonHeld = false;
    let middleScrollIdleTimer = 0;
    function finishMiddleScroll() {
      if (middleButtonHeld) return;
      window.clearTimeout(middleScrollIdleTimer);
      middleScrollIdleTimer = 0;
      if (!gridEl.classList.contains('middle-autoscrolling')) return;
      gridEl.classList.remove('middle-autoscrolling');
      snapGridToNearestRow();
    }
    function scheduleMiddleSnap() {
      window.clearTimeout(middleScrollIdleTimer);
      if (!middleButtonHeld && gridEl.classList.contains('middle-autoscrolling')) {
        middleScrollIdleTimer = window.setTimeout(finishMiddleScroll, 350);
      }
    }
    function beginMiddleScroll() {
      window.clearTimeout(middleScrollIdleTimer);
      middleScrollIdleTimer = 0;
      middleButtonHeld = true;
      gridEl.classList.add('middle-autoscrolling');
    }
    document.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' && event.button === 1 && gridEl.contains(event.target)) {
        beginMiddleScroll();
      }
    });
    document.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || !(event.buttons & 4)) return;
      const rect = gridEl.getBoundingClientRect();
      if (event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom) {
        beginMiddleScroll();
      }
    });
    document.addEventListener('pointerup', event => {
      if (event.pointerType !== 'mouse' || event.button !== 1) return;
      middleButtonHeld = false;
      scheduleMiddleSnap();
    });
    document.addEventListener('pointercancel', event => {
      if (event.pointerType !== 'mouse' || !middleButtonHeld) return;
      middleButtonHeld = false;
      scheduleMiddleSnap();
    });
    gridEl.addEventListener('scroll', scheduleMiddleSnap, { passive: true });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !gridEl.classList.contains('middle-autoscrolling')) return;
      middleButtonHeld = false;
      finishMiddleScroll();
    });
    function renderRows() {
      const byTitle = new Map(allGames.map(g => [g.title, g]));
      const rec = jget('recent').map(t => byTitle.get(t)).filter(Boolean);
      const mine = jget('starred').map(t => byTitle.get(t)).filter(Boolean);
      const favs = allGames.filter(g => FAVORITES.some(f => g.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes(f)));
      fill(recentGrid, rec.slice(0, 5)); recentEl.style.display = rec.length ? 'block' : 'none';
      fill(mineGrid, mine); mineEl.style.display = mine.length && !searchEl.value.trim() ? 'block' : 'none';
      fill(favsGrid, favs); favsEl.style.display = favs.length ? 'block' : 'none';
      fill(libraryRecentGrid, rec);
      if (mine.length <= LIBRARY_FAVORITES_PREVIEW_LIMIT) libraryMineExpanded = false;
      fill(libraryMineGrid, libraryMineExpanded ? mine : mine.slice(0, LIBRARY_FAVORITES_PREVIEW_LIMIT));
      libraryMineViewAll.hidden = mine.length <= LIBRARY_FAVORITES_PREVIEW_LIMIT;
      libraryMineViewAll.textContent = libraryMineExpanded ? 'Show less' : 'View all';
      libraryMineViewAll.setAttribute('aria-expanded', String(libraryMineExpanded));
      document.getElementById('libraryRecentEmpty').style.display = rec.length ? 'none' : 'flex';
      document.getElementById('libraryMineEmpty').style.display = mine.length ? 'none' : 'flex';
      renderContinuePlaying(byTitle);
      updateDashboardPanel();
    }
    libraryMineViewAll.addEventListener('click', () => {
      libraryMineExpanded = !libraryMineExpanded;
      renderRows();
    });
    function applyFilter() {
      const q = searchEl.value.trim().toLowerCase();
      let n = 0;
      for (const el of gridEl.children) {
        const hit = !q || el.dataset.n.includes(q);
        el.style.display = hit ? '' : 'none';
        if (hit) n++;
      }
      rowsEl.style.display = q ? 'none' : '';
      mineEl.style.display = q || !mineGrid.children.length ? 'none' : 'block';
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
      if (gamesLoadPromise) return gamesLoadPromise;
      gamesLoadAttempted = true;
      const retryGamesBtn = document.getElementById('retryGames');
      retryGamesBtn.hidden = true;
      statusEl.textContent = "Loading games...";
      gamesLoadPromise = (async () => {
        try {
          const list = await loadGn();
          if (list.length) {
            render(list);
            gamesLoaded = true;
          } else {
            statusEl.textContent = "Couldn't load the game library.";
            retryGamesBtn.hidden = false;
          }
        } catch (error) {
          console.error('Failed to load game assets:', error);
          statusEl.textContent = "Couldn't load the game library.";
          retryGamesBtn.hidden = false;
        }
      })();
      try {
        await gamesLoadPromise;
      } finally {
        gamesLoadPromise = null;
      }
    }
    document.getElementById('retryGames').onclick = () => loadGames();

    const { applyCloak } = window.MovlyModules.initThemeSettings(LS);

    function openBlank() {
      const w = window.open('about:blank', '_blank');
      if (!w) return;
      const f = w.document.createElement('iframe');
      f.src = location.href;
      f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0';
      w.document.title = document.title;
      w.document.body.style.margin = '0';
      w.document.body.appendChild(f);
      location.replace('https://classroom.google.com');
    }
    document.getElementById('blankBtn').onclick = openBlank;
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
    let panicKey = LS.get('panic', '`');
    panicInput.value = panicKey;
    document.getElementById('panicSave').onclick = () => {
      if (panicInput.value) { panicKey = panicInput.value; LS.set('panic', panicKey); }
    };

    const appsBtn = document.getElementById('appsBtn');
    const partnersBtn = document.getElementById('partnersBtn');
    const settingsBtn = document.getElementById('settingsBtn');
    const dashboardBtn = document.getElementById('dashboardBtn');
    const dashboardPanel = document.getElementById('dashboardPanel');
    const homeBtn = document.getElementById('homeBtn');
    const homeProfileShortcut = document.getElementById('homeProfileShortcut');
    const homeLibraryShortcut = document.getElementById('homeLibraryShortcut');
    const siteUtilityDropdowns = Array.from(document.querySelectorAll('.site-utility-dropdown'));
    const newsBtn = document.getElementById('newsBtn');
    const announceBox = document.getElementById('announceBox');
    const announcementDialog = document.getElementById('announcementModal');
    const announcementClose = document.getElementById('announcementClose');
    const appLauncher = document.getElementById('appLauncher');
    const appWindow = document.getElementById('appWindow');
    const appWindowBar = document.getElementById('appWindowBar');
    const appFrame = document.getElementById('foqoFrame');
    const appMinimize = document.getElementById('appMinimize');
    const appClose = document.getElementById('appClose');
    const appsSection = document.getElementById('apps');
    async function loadAppFrame(frame) {
      const targetUrl = frame.dataset.src;
      if (!targetUrl) return;
      try {
        const { res } = await fetchWithProxy(targetUrl);
        if (res.ok) {
          const rawHtml = await res.text();
          frame.removeAttribute('src');
          frame.srcdoc = injectBase(rawHtml, targetUrl);
          return;
        }
      } catch (e) {}
      frame.removeAttribute('srcdoc');
      frame.src = targetUrl;
    }
    appLauncher.onclick = () => {
      if (!appFrame.hasAttribute('srcdoc') && !appFrame.hasAttribute('src')) loadAppFrame(appFrame);
      appWindow.hidden = false;
      appWindow.classList.remove('collapsed');
      appMinimize.setAttribute('aria-expanded', 'true');
      appMinimize.setAttribute('aria-label', 'Minimize Foqo window');
    };
    appMinimize.onclick = () => {
      const collapsed = appWindow.classList.toggle('collapsed');
      appMinimize.setAttribute('aria-expanded', String(!collapsed));
      appMinimize.setAttribute('aria-label', collapsed ? 'Restore Foqo window' : 'Minimize Foqo window');
    };
    function closeFoqo() {
      appWindow.hidden = true;
      appWindow.classList.remove('collapsed');
      appFrame.removeAttribute('src');
      appFrame.removeAttribute('srcdoc');
      appWindow.style.left = '';
      appWindow.style.top = '';
      appMinimize.setAttribute('aria-expanded', 'true');
      appMinimize.setAttribute('aria-label', 'Minimize Foqo window');
    }
    appClose.onclick = closeFoqo;
    let appDrag = null;
    appWindowBar.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const sectionRect = appsSection.getBoundingClientRect();
      const windowRect = appWindow.getBoundingClientRect();
      appDrag = {
        pointerId: e.pointerId,
        sectionRect,
        offsetX: e.clientX - windowRect.left,
        offsetY: e.clientY - windowRect.top,
        width: windowRect.width,
        height: windowRect.height
      };
      appWindowBar.setPointerCapture(e.pointerId);
      appWindow.style.left = (windowRect.left - sectionRect.left) + 'px';
      appWindow.style.top = (windowRect.top - sectionRect.top) + 'px';
    });
    appWindowBar.addEventListener('pointermove', e => {
      if (!appDrag || appDrag.pointerId !== e.pointerId) return;
      const maxLeft = Math.max(0, appDrag.sectionRect.width - appDrag.width);
      const maxTop = Math.max(0, appDrag.sectionRect.height - appDrag.height);
      const left = Math.min(maxLeft, Math.max(0, e.clientX - appDrag.sectionRect.left - appDrag.offsetX));
      const top = Math.min(maxTop, Math.max(0, e.clientY - appDrag.sectionRect.top - appDrag.offsetY));
      appWindow.style.left = left + 'px';
      appWindow.style.top = top + 'px';
    });
    function stopAppDrag(e) {
      if (!appDrag || appDrag.pointerId !== e.pointerId) return;
      appWindowBar.releasePointerCapture(e.pointerId);
      appDrag = null;
    }
    appWindowBar.addEventListener('pointerup', stopAppDrag);
    appWindowBar.addEventListener('pointercancel', stopAppDrag);
    let profileController = {
      isSignedIn: () => false,
      openDropdown: () => {},
      closeDropdown: () => {},
      prepareProfileExit: () => true
    };
    function closeDashboard(restoreFocus = false) {
      dashboardPanel.hidden = true;
      dashboardBtn.classList.remove('active');
      dashboardBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus) dashboardBtn.focus();
    }
    function toggleDashboard() {
      const open = dashboardPanel.hidden;
      dashboardPanel.hidden = !open;
      dashboardBtn.classList.toggle('active', open);
      dashboardBtn.setAttribute('aria-expanded', String(open));
      if (!open) return;
      siteUtilityDropdowns.forEach(menu => { menu.open = false; });
      profileController.closeDropdown();
      updateDashboardPanel();
      if (jget('recent').length && !gamesLoaded) loadGames().then(updateDashboardPanel);
    }
    function show(view) {
      if (view === 'credits' && !profileController.isSignedIn()) {
        profileController.openDropdown();
        return;
      }
      if (view !== 'credits' && document.body.classList.contains('view-credits') && !profileController.prepareProfileExit()) return;
      closeDashboard();
      siteUtilityDropdowns.forEach(menu => { menu.open = false; });
      profileController.closeDropdown();
      if (view !== 'apps') closeFoqo();
      if (view !== 'games' && gridEl.classList.contains('middle-autoscrolling')) {
        middleButtonHeld = false;
        finishMiddleScroll();
      }
      ['logs', 'games', 'library', 'apps', 'partners', 'settings', 'credits'].forEach(v => document.body.classList.toggle('view-' + v, view === v));
      homeBtn.classList.toggle('active', view === 'home');
      newsBtn.classList.toggle('active', view === 'logs');
      gamesBtn.classList.toggle('active', view === 'games');
      homeLibraryShortcut.classList.toggle('active', view === 'library');
      appsBtn.classList.toggle('active', view === 'apps');
      partnersBtn.classList.toggle('active', view === 'partners');
      settingsBtn.classList.toggle('active', view === 'settings');
      homeProfileShortcut.classList.toggle('active', view === 'credits');
      if (view === 'games' || view === 'library') loadGames();
      if (view === 'logs') loadLogs();
    }
    gamesBtn.onclick = () => show('games');
    appsBtn.onclick = () => show('apps');
    partnersBtn.onclick = () => show('partners');
    settingsBtn.onclick = () => show('settings');
    dashboardBtn.onclick = toggleDashboard;
    document.getElementById('dashboardClose').onclick = () => closeDashboard(true);
    dashboardContinue.onclick = () => {
      const recentGame = getRecentGame();
      if (!recentGame || !recentGame.file) {
        updateDashboardPanel();
        return;
      }
      closeDashboard();
      openGame(recentGame);
    };
    document.getElementById('dashboardOpenGames').onclick = () => show('games');
    document.getElementById('dashboardOpenLibrary').onclick = () => show('library');
    document.addEventListener('pointerdown', event => {
      if (dashboardPanel.hidden || !(event.target instanceof Node)) return;
      if (!dashboardPanel.contains(event.target) && !dashboardBtn.contains(event.target)) closeDashboard();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !dashboardPanel.hidden) closeDashboard(true);
    });
    homeBtn.onclick = () => show('home');
    homeLibraryShortcut.onclick = () => show('library');
    siteUtilityDropdowns.forEach(menu => menu.querySelector('summary').addEventListener('click', () => {
      if (!menu.open) {
        closeDashboard();
        siteUtilityDropdowns.forEach(otherMenu => {
          if (otherMenu !== menu) otherMenu.open = false;
        });
      }
    }));

    profileController = window.MovlyModules.initProfile({
      onOpenProfileTab: () => show('credits'),
      onSignOut: () => {
        if (document.body.classList.contains('view-credits')) show('home');
      }
    });

    const island = newsBtn.closest('.sidebar');
    const islandViews = [homeBtn, newsBtn, gamesBtn, appsBtn, partnersBtn, settingsBtn];
    island.addEventListener('wheel', e => {
      if (!e.deltaY) return;
      e.preventDefault();
      const currentIndex = islandViews.findIndex(button => button.classList.contains('active'));
      const startIndex = currentIndex < 0 ? 0 : currentIndex;
      const nextIndex = (startIndex + Math.sign(e.deltaY) + islandViews.length) % islandViews.length;
      islandViews[nextIndex].click();
    }, { passive: false });
    const openAnnouncements = () => {
      if (!announcementDialog.open) announcementDialog.showModal();
    };
    announceBox.onclick = openAnnouncements;
    announceBox.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openAnnouncements();
      }
    };
    const LOG_API = 'https://api.github.com/repos/bruhdiggerr-cmyk/MOVLYGAMES/commits?per_page=20';
    const LOG_TTL = 5 * 60 * 1000;
    async function fetchLogs() {
      let cached = null;
      try { cached = JSON.parse(LS.get('logsCache3', 'null')); } catch (e) {}
      if (cached && Array.isArray(cached.data) && Date.now() - cached.t < LOG_TTL) return cached.data;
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
        if (cached && Array.isArray(cached.data)) return cached.data;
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
    const logsListEl = document.getElementById('logsList');
    let logsLoaded = false;
    let logsLoadPromise = null;
    async function loadLogs() {
      if (logsLoaded) return;
      if (logsLoadPromise) return logsLoadPromise;
      logsListEl.textContent = 'Loading...';
      logsLoadPromise = (async () => {
        try {
          const data = await fetchLogs();
          logsListEl.textContent = '';
          if (!data.length) {
            logsListEl.textContent = 'No updates yet.';
          } else {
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
              logsListEl.appendChild(it);
            });
          }
          logsLoaded = true;
        } catch (e) {
          logsListEl.textContent = "Couldn't load the update logs right now. Try again in a bit.";
        } finally {
          logsLoadPromise = null;
        }
      })();
      return logsLoadPromise;
    }
    newsBtn.onclick = () => show('logs');
    announcementClose.onclick = () => announcementDialog.close();
    announcementDialog.addEventListener('click', e => {
      if (e.target === announcementDialog) announcementDialog.close();
    });

    window.MovlyModules.initFeedback({
      trigger: feedbackTrigger,
      getCurrentGame: () => current,
      webAppUrl: FEEDBACK_WEB_APP_URL
    });

    const tour = document.getElementById('tour');
    const hint = document.getElementById('hint');
    const spot = document.getElementById('spot');
    const hintText = document.getElementById('hintText');
    const gotit = document.getElementById('gotit');
    const STEPS = [
      { target: '.sidebar', pad: 6, side: 'left', text: "This is the sidebar. GitHub Update Logs, games, apps, and settings are one click away." },
      { target: '#homeBtn', pad: 8, side: 'left', view: 'home', text: "Home is your homepage for announcements, play stats, and recently played games." },
      { target: '#newsBtn', pad: 8, side: 'left', view: 'logs', text: "GitHub Update Logs opens the latest commits and changes made to the site." },
      { target: '#gamesBtn', pad: 8, side: 'left', view: 'games', text: "Games opens the full catalog. Pick any game to play it in a window, fullscreen, or about:blank." },
      { target: '#homeLibraryShortcut', pad: 6, side: 'below-left', view: 'library', text: "Favorites opens Your Library, keeping your recently played and favorite games together." },
      { target: '#appsBtn', pad: 8, side: 'left', view: 'apps', text: "Apps lets you launch tools like Foqo right inside the site." },
      { target: '#settingsBtn', pad: 8, side: 'left', view: 'settings', text: "Settings is where you pick a theme, disguise the tab, and set a panic key." },
      { target: '#homeProfileShortcut', pad: 6, side: 'below-left', view: 'home', text: "Account opens the sign-in dropdown. Sign in or create an account with email and password to unlock your Profile tab." }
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
      } else if (st.side === 'below-left') {
        hint.classList.add('nowarrow');
        hint.style.left = Math.max(16, r.left - st.pad) + 'px';
        hint.style.top = (r.bottom + st.pad + 12) + 'px';
      } else if (st.side === 'below-right') {
        hint.classList.add('nowarrow');
        hint.style.right = Math.max(16, innerWidth - r.right - st.pad) + 'px';
        hint.style.top = (r.bottom + st.pad + 12) + 'px';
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

    let fakeCloakBefore = null;
    function showFakePage() {
      if (document.body.classList.contains('fake')) return;
      fakeCloakBefore = LS.get('cloak', 'none');
      applyCloak('classroom', false);
      document.body.classList.add('fake');
    }
    function hideFakePage() {
      if (!document.body.classList.contains('fake')) return;
      document.body.classList.remove('fake');
      const cloakToRestore = fakeCloakBefore ?? LS.get('cloak', 'none');
      fakeCloakBefore = null;
      applyCloak(cloakToRestore);
    }
    function isEditableTarget(target) {
      if (!target) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
    }
    function panicHandler(e) {
      if (isEditableTarget(e.target)) return;
      if (e.key !== panicKey) return;
      if (document.body.classList.contains('fake')) hideFakePage();
      else if (LS.get('panicMode', 'redirect') === 'fake') showFakePage();
      else location.href = 'https://classroom.google.com';
    }
    document.addEventListener('keydown', panicHandler);
    document.addEventListener('keydown', e => {
      if (isEditableTarget(e.target)) {
        if (e.key === 'Escape') e.target.blur();
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        if (document.body.classList.contains('view-games')) searchEl.focus();
        else { show('home'); homeSearchEl.focus(); }
      }
      else if (e.key === 'Escape') {
        if (announcementDialog.open) announcementDialog.close();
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
    function applyLite(on) { document.body.classList.toggle('lite', !!on); }
    applyLite(LS.get('lite', '0') === '1');
    toggleBtn('liteToggle', 'lite', 'Performance mode', applyLite);
    const lowSpec = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4);
    const LAG_FPS = lowSpec ? 30 : 20, LAG_STRIKES = 5, LAG_GRACE_MS = 5000;
    function showPerfToast() {
      if (document.getElementById('perfToast')) return;
      const t = document.createElement('div');
      t.id = 'perfToast';
      t.className = 'card';
      const narrow = window.matchMedia('(max-width: 720px)').matches;
      t.style.cssText = 'position:fixed;z-index:9500;pointer-events:auto;width:340px;max-width:calc(100vw - 32px);padding:16px 18px;border:1px solid var(--line);border-radius:16px;background:var(--panel);color:var(--text);box-shadow:0 12px 34px rgba(0,0,0,0.35);right:' + (narrow ? '16px' : '110px') + ';bottom:' + (narrow ? '90px' : '24px') + ';';
      const p = document.createElement('p');
      p.style.cssText = 'margin:0 0 12px;font-size:14px;line-height:1.45;';
      p.textContent = 'Looks like your device is lagging. Want Movlygames to optimize things for a smoother experience?';
      const btns = document.createElement('div');
      btns.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;';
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
        t.remove();
      };
      yes.onclick = () => done(true);
      no.onclick = () => done(false);
      btns.append(no, yes);
      t.append(p, btns);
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
            if (now - t0 > LAG_GRACE_MS && fps < LAG_FPS) {
              if (++bad >= LAG_STRIKES) { showPerfToast(); return; }
            } else bad = 0;
          }
        }
        requestAnimationFrame(lagLoop);
      };
      requestAnimationFrame(lagLoop);
    }
    const autoBlankOn = toggleBtn('autoBlank', 'autoblank', 'Auto about:blank');
    if (autoBlankOn() && window.top === window) {
      const once = () => { document.removeEventListener('pointerdown', once); document.removeEventListener('keydown', once); openBlank(); };
      document.addEventListener('pointerdown', once);
      document.addEventListener('keydown', once);
    }
    const panicModeBtn = document.getElementById('panicMode');
    const paintPanic = () => { panicModeBtn.textContent = 'Action: ' + (LS.get('panicMode', 'redirect') === 'fake' ? 'fake page' : 'redirect'); };
    panicModeBtn.onclick = () => { LS.set('panicMode', LS.get('panicMode', 'redirect') === 'fake' ? 'redirect' : 'fake'); paintPanic(); };
    paintPanic();
    document.getElementById('fakePreview').onclick = showFakePage;

    document.getElementById('cTitle').value = LS.get('cTitle', '');
    document.getElementById('cIcon').value = LS.get('cIcon', '');
    document.getElementById('cApply').onclick = () => {
      LS.set('cTitle', document.getElementById('cTitle').value.trim());
      LS.set('cIcon', document.getElementById('cIcon').value.trim());
      applyCloak('custom');
    };

    const curOn = () => false;
    const curBtn = document.getElementById('curToggle');
    function applyCursor() {
      LS.set('cursorOff', '1');
      document.body.classList.toggle('nocur', !curOn());
      curBtn.textContent = 'Custom cursor: ' + (curOn() ? 'on' : 'off');
      curBtn.classList.toggle('on', curOn());
      curBtn.disabled = true;
    }
    curBtn.onclick = null;
    applyCursor();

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
      try { const v = JSON.parse(LS.get('gamePlaySec', '{}')); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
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
    const topGameCard = document.getElementById('topGameCard');
    const topGameThumb = document.getElementById('topGameThumb');
    const topGameTitle = document.getElementById('topGameTitle');
    const topGameSub = document.getElementById('topGameSub');
    let topGame = null;
    topGameCard.onclick = () => {
      if (topGame) openGame(topGame);
    };
    function renderContinuePlaying(byTitle) {
      if (!byTitle) byTitle = new Map(allGames.map(g => [g.title, g]));
      const byNormalizedTitle = new Map(allGames.map(g => [
        g.title.toLowerCase().replace(/[^a-z0-9]/g, ''),
        g
      ]));
      const rec = jget('recent').map(title =>
        byTitle.get(title) || byNormalizedTitle.get(String(title).toLowerCase().replace(/[^a-z0-9]/g, ''))
      ).filter(Boolean);
      const playMap = getGamePlayMap();
      topGame = allGames.reduce((best, game) => {
        const seconds = Math.max(0, parseInt(playMap[game.title], 10) || 0);
        const bestSeconds = best ? Math.max(0, parseInt(playMap[best.title], 10) || 0) : 0;
        return seconds > bestSeconds ? game : best;
      }, null) || rec[0] || null;
      const topGameSeconds = topGame ? getGamePlaySec(topGame.title) : 0;
      topGameCard.disabled = !topGame || !topGame.file;
      topGameCard.setAttribute('aria-label', topGame ? 'Play ' + topGame.title : 'Your top game');
      topGameTitle.textContent = topGame ? topGame.title : 'Play a game to see it here';
      topGameSub.textContent = topGameSeconds
        ? 'Played for ' + formatDuration(topGameSeconds)
        : topGame ? 'Recently played' : 'Your most-played game will show up here.';
      if (topGame && topGame.thumb) topGameThumb.src = topGame.thumb;
      else topGameThumb.removeAttribute('src');

      const games = rec.slice(0, 5);
      if (games.length) {
        fill(continueGrid, games);
        continueGrid.style.display = 'grid';
        continueEmpty.style.display = 'none';
        continueCount.textContent = games.length + (games.length === 1 ? ' game' : ' games');
      } else {
        continueGrid.replaceChildren();
        continueGrid.style.display = 'none';
        continueEmpty.style.display = 'grid';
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
      currentMatches.forEach((g, idx) => {
        const item = document.createElement('div');
        item.className = 'sug-item';
        item.setAttribute('role', 'option');
        const img = document.createElement('img');
        img.className = 'sug-icon';
        img.alt = '';
        if (g.thumb) img.src = g.thumb;
        const name = document.createElement('div');
        name.className = 'sug-name';
        name.innerHTML = highlightMatch(g.title, q);
        const hint = document.createElement('div');
        hint.className = 'sug-hint';
        const played = getGamePlaySec(g.title);
        hint.textContent = played >= 60 ? formatDuration(played) + ' played' : 'Play';
        item.append(img, name, hint);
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

    const REPO_API = 'https://api.github.com/repos/bruhdiggerr-cmyk/MOVLYGAMES/contents/';
    const PUBLIC_INDEX_FILE = 'public/index.html';
    const PUBLIC_CSS_FILES = [
      'public/css/theme-tokens.css',
      'public/css/base.css',
      'public/css/background-effects.css',
      'public/css/profile.css',
      'public/css/game-player.css',
      'public/css/feedback.css'
    ];
    const PUBLIC_SCRIPT_FILES = [
      'public/js/modules/cors-proxy.js',
      'public/js/modules/game-catalog.js',
      'public/js/modules/theme-settings.js',
      'public/js/modules/feedback.js',
      'public/js/modules/announcements.js',
      'public/js/modules/profile.js',
      'public/js/app.js'
    ];
    const PUBLIC_CONTENT_FILES = [...PUBLIC_CSS_FILES, ...PUBLIC_SCRIPT_FILES, PUBLIC_INDEX_FILE];
    const LIVE_PAGE_FILES = [PUBLIC_INDEX_FILE, ...PUBLIC_SCRIPT_FILES];
    const PUBLIC_ANNOUNCEMENT_FILE = 'public/announcements.md';
    const ANNOUNCE_RAW = [
      'https://raw.githubusercontent.com/bruhdiggerr-cmyk/MOVLYGAMES/main/public/announcements.md',
      'https://raw.githubusercontent.com/bruhdiggerr-cmyk/MOVLYGAMES/master/public/announcements.md'
    ];
    const { renderAnnouncement } = window.MovlyModules.initAnnouncements();
    function decodeB64(b64) {
      const bin = atob(b64.replace(/\s+/g, ''));
      const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    }
    async function fetchRepoFile(name, branch) {
      const res = await fetch(REPO_API + name + '?ref=' + branch, { cache: 'no-cache' });
      if (!res.ok) return null;
      const data = await res.json();
      return data && data.content ? decodeB64(data.content) : null;
    }
    function applyLiveCss(cssText) {
      let s = document.getElementById('liveStyle');
      if (!s) {
        s = document.createElement('style');
        s.id = 'liveStyle';
        document.head.appendChild(s);
      }
      s.textContent = cssText;
      document.querySelectorAll('link[data-app-stylesheet]').forEach(link => { link.disabled = true; });
    }
    async function applyLivePage(branch) {
      const [htmlText, ...resources] = await Promise.all([
        fetchRepoFile(PUBLIC_INDEX_FILE, branch),
        ...PUBLIC_CSS_FILES.map(file => fetchRepoFile(file, branch)),
        ...PUBLIC_SCRIPT_FILES.map(file => fetchRepoFile(file, branch))
      ]);
      if (!htmlText || resources.some(resource => resource === null)) return false;
      let out = htmlText;
      const cssTexts = resources.slice(0, PUBLIC_CSS_FILES.length);
      const scriptTexts = resources.slice(PUBLIC_CSS_FILES.length);
      PUBLIC_CSS_FILES.forEach((file, index) => {
        const cssText = cssTexts[index];
        if (!cssText) return;
        const href = file.replace(/^public\//, '');
        const safeHref = href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const linkPattern = new RegExp(`<link\\b[^>]*href=["']${safeHref}["'][^>]*>`, 'i');
        out = out.replace(linkPattern, () => '<style>' + cssText.replace(/<\/style/gi, '<\\/style') + '</style>');
      });
      PUBLIC_SCRIPT_FILES.forEach((file, index) => {
        const scriptText = scriptTexts[index];
        if (!scriptText) return;
        const src = file.replace(/^public\//, '');
        const safeSrc = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const scriptPattern = new RegExp(`<script\\b[^>]*src=["']${safeSrc}["'][^>]*><\\/script>`, 'i');
        out = out.replace(
          scriptPattern,
          () => '<script>' + scriptText.replace(/<\/script/gi, '<\\/script') + '<\/script>'
        );
      });
      document.open();
      document.write(out);
      document.close();
      return true;
    }
    let syncBusy = false;
    let lastAnnounce = '';
    let repoBranch = 'main';
    let knownShas = null;
    async function syncRepo() {
      if (syncBusy) return;
      syncBusy = true;
      const el = document.getElementById('announceText');
      try {
        let localAnnouncement = false;
        try {
          const res = await fetch('announcements.md?t=' + Date.now(), { cache: 'no-store' });
          if (res.ok) {
            const text = (await res.text()).trim();
            if (text) {
              localAnnouncement = true;
              if (text !== lastAnnounce) {
                lastAnnounce = text;
                renderAnnouncement(text);
              }
            }
          }
        } catch (e) {}
        let files = null;
        for (const br of [repoBranch, repoBranch === 'main' ? 'master' : 'main']) {
          try {
            const [rootResponse, publicResponse] = await Promise.all([
              fetch(REPO_API + '?ref=' + br, { cache: 'no-cache' }),
              fetch(REPO_API + 'public?ref=' + br, { cache: 'no-cache' })
            ]);
            if (!rootResponse.ok) continue;
            const rootFiles = await rootResponse.json();
            if (!Array.isArray(rootFiles)) continue;
            const publicFiles = publicResponse.ok ? await publicResponse.json() : [];
            repoBranch = br;
            files = new Map([...rootFiles, ...(Array.isArray(publicFiles) ? publicFiles : [])]
              .map(file => [file.path || file.name, file.sha]));
            break;
          } catch (e) {}
        }
        if (files) {
          if (!knownShas) {
            knownShas = Object.fromEntries(
              [...PUBLIC_CONTENT_FILES, PUBLIC_ANNOUNCEMENT_FILE]
                .map(path => [path, files.get(path) || ''])
            );
            const text = localAnnouncement ? null : await fetchRepoFile(PUBLIC_ANNOUNCEMENT_FILE, repoBranch);
            if (text && text.trim()) {
              lastAnnounce = text.trim();
              renderAnnouncement(lastAnnounce);
            }
            return;
          }
          const pageChanged = LIVE_PAGE_FILES.some(path => {
            const nextSha = files.get(path) || '';
            return nextSha && nextSha !== knownShas[path];
          });
          if (pageChanged) {
            if (!player.classList.contains('show')) {
              if (await applyLivePage(repoBranch)) {
                LIVE_PAGE_FILES.forEach(path => { knownShas[path] = files.get(path) || ''; });
                PUBLIC_CSS_FILES.forEach(path => { knownShas[path] = files.get(path) || ''; });
                return;
              }
            }
          }
          const stylesChanged = PUBLIC_CSS_FILES.some(path => {
            const nextSha = files.get(path) || '';
            return nextSha && nextSha !== knownShas[path];
          });
          if (stylesChanged) {
            const stylesheets = await Promise.all(PUBLIC_CSS_FILES.map(path => fetchRepoFile(path, repoBranch)));
            if (stylesheets.every(stylesheet => stylesheet !== null)) {
              applyLiveCss(stylesheets.join('\n'));
              PUBLIC_CSS_FILES.forEach(path => { knownShas[path] = files.get(path) || ''; });
            }
          }
          const nextAnnouncement = files.get(PUBLIC_ANNOUNCEMENT_FILE) || '';
          if (!localAnnouncement && nextAnnouncement && nextAnnouncement !== knownShas[PUBLIC_ANNOUNCEMENT_FILE]) {
            const text = await fetchRepoFile(PUBLIC_ANNOUNCEMENT_FILE, repoBranch);
            if (text && text.trim() && text.trim() !== lastAnnounce) {
              knownShas[PUBLIC_ANNOUNCEMENT_FILE] = nextAnnouncement;
              lastAnnounce = text.trim();
              renderAnnouncement(lastAnnounce);
            }
          }
          return;
        }
        if (!localAnnouncement) {
          for (const base of ANNOUNCE_RAW) {
            try {
              const res = await fetch(base + '?t=' + Date.now(), { cache: 'no-store' });
              if (res.ok) {
                const text = (await res.text()).trim();
                if (text && text !== lastAnnounce) {
                  lastAnnounce = text;
                  renderAnnouncement(lastAnnounce);
                }
                if (text) return;
              }
            } catch (e) {}
          }
        }
        if (!lastAnnounce && el) {
          lastAnnounce = '# Welcome to Movlygames!\nThe best place for UBG & Web Apps!';
          renderAnnouncement(lastAnnounce);
        }
      } finally {
        syncBusy = false;
      }
    }
    syncRepo().then(() => {
      setInterval(() => {
        if (!document.hidden) syncRepo();
      }, 300000);
    });

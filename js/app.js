// Paste the deployed Google Apps Script /exec URL here when it is ready.
const FEEDBACK_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxXp7KYt_41gLZmMahDrgPXmzZ_SU-Ugp6nb1dU32dg086vtnxVxb_Vzeih_mf9nwl1FA/exec';

const LS = { get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } },
                 set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
    const { fetchWithProxy, injectBase } = window.MovlyModules.corsProxy;
    const { loadGn, gnCandidates, gnClean } = window.MovlyModules.gameCatalog;

    async function loadVersionInfo() {
      const versionLabel = document.getElementById('siteVersionLabel');
      const currentVersion = document.getElementById('siteCurrentVersion');
      const versionHistory = document.getElementById('siteVersionHistory');

      try {
        const response = await fetch('version.json', { cache: 'no-cache' });
        if (!response.ok) throw new Error('version.json returned HTTP ' + response.status + '.');
        const data = await response.json();
        const validUpdates = data && Array.isArray(data.updates) && data.updates.every(update =>
          update && typeof update.version === 'string' && typeof update.description === 'string'
        );
        if (!data || typeof data.version !== 'string' || !data.version.trim() || !validUpdates) {
          throw new Error('version.json must include a version and an updates array with version and description fields.');
        }

        versionLabel.textContent = data.version;
        currentVersion.textContent = data.version;
        const entries = data.updates.map(update => {
          const entry = document.createElement('div');
          entry.className = 'site-update-entry';
          const version = document.createElement('strong');
          version.textContent = update.version;
          const description = document.createElement('span');
          description.textContent = update.description;
          entry.append(version, description);
          return entry;
        });
        versionHistory.replaceChildren(...entries);
      } catch (error) {
        console.error('Failed to load version data from version.json:', error);
        versionLabel.textContent = 'Unavailable';
        currentVersion.textContent = 'Unavailable';
        versionHistory.textContent = 'Version information could not be loaded.';
      }
    }

    loadVersionInfo();

    document.addEventListener('dragstart', event => {
      if (event.target instanceof HTMLImageElement) event.preventDefault();
    });

    const gridEl = document.getElementById('grid');
    const statusEl = document.getElementById('status');
    const gamesBtn = document.getElementById('gamesBtn');
    const dashboardContinue = document.getElementById('dashboardContinue');
    const player = document.getElementById('player');
    const frameBox = document.getElementById('frameBox');
    const feedbackTrigger = document.getElementById('feedbackTrigger');
    const gameState = { current: null };
    const gamePlayer = window.MovlyModules.initGamePlayer({
      fetchWithProxy,
      gnCandidates,
      gnClean,
      injectBase,
      frameBox,
      player,
      feedbackTrigger,
      winTitle: document.getElementById('winTitle'),
      state: gameState,
      onGameStarted: title => {
        startPlayTimer(title);
        pushRecent(title);
      },
      onGameOpenedInTab: title => pushRecent(title),
      getOpenMode: () => ({
        target: LS.get('openIn', 'preview'),
        destination: LS.get('openInDestination', 'normal')
      }),
      stopPlayTimer,
      panicHandler
    });
    const openGame = gamePlayer.openGame;
    let gamesLoaded = false;
    let gamesLoadAttempted = false;
    let gamesLoadPromise = null;

    const FAVORITES = ["gladihoppers"];
    const rowsEl = document.getElementById('rows');
    const favsEl = document.getElementById('favs'), favsGrid = document.getElementById('favsGrid');
    const recentEl = document.getElementById('recent'), recentGrid = document.getElementById('recentGrid');
    const mineEl = document.getElementById('mine'), mineGrid = document.getElementById('mineGrid');
    const libraryRecentGrid = document.getElementById('libraryRecentGrid');
    const libraryMineGrid = document.getElementById('libraryMineGrid');
    const libraryMineViewAll = document.getElementById('libraryMineViewAll');
    const LIBRARY_RECENT_LIMIT = 16;
    const LIBRARY_FAVORITES_PREVIEW_LIMIT = 16;
    let libraryMineExpanded = false;
    const searchEl = document.getElementById('search');
    let allGames = [];
    let appAssets = [];
    let loadedAssets = [];
    const playableAssets = () => allGames.concat(appAssets);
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
    function card(g, starredTitles, playMap) {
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
      const on = starredTitles.has(g.title);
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
      const gSec = getGamePlaySec(g.title, playMap);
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
    function fill(el, list, starredTitles, playMap) {
      if (!starredTitles) starredTitles = new Set(jget('starred'));
      if (!playMap) playMap = getGamePlayMap();
      const frag = document.createDocumentFragment();
      list.forEach(g => frag.appendChild(card(g, starredTitles, playMap)));
      el.replaceChildren(frag);
    }
    function getRecentGame() {
      const recentTitle = jget('recent')[0];
      if (!recentTitle) return null;
      const normalizedTitle = String(recentTitle).toLowerCase().replace(/[^a-z0-9]/g, '');
      return playableAssets().find(game =>
        game.title === recentTitle ||
        game.title.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedTitle
      ) || null;
    }
    function updateDashboardPanel() {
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
      const byTitle = new Map(playableAssets().map(g => [g.title, g]));
      const rec = jget('recent').map(t => byTitle.get(t)).filter(Boolean);
      const mine = jget('starred').map(t => byTitle.get(t)).filter(Boolean);
      const starredTitles = new Set(jget('starred'));
      const playMap = getGamePlayMap();
      const favs = allGames.filter(g => FAVORITES.some(f => g.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes(f)));
      fill(recentGrid, rec.slice(0, 5), starredTitles, playMap); recentEl.style.display = rec.length ? 'block' : 'none';
      fill(mineGrid, mine, starredTitles, playMap); mineEl.style.display = mine.length && !searchEl.value.trim() ? 'block' : 'none';
      fill(favsGrid, favs, starredTitles, playMap); favsEl.style.display = favs.length ? 'block' : 'none';
      fill(libraryRecentGrid, rec.slice(0, LIBRARY_RECENT_LIMIT), starredTitles, playMap);
      if (mine.length <= LIBRARY_FAVORITES_PREVIEW_LIMIT) libraryMineExpanded = false;
      fill(libraryMineGrid, libraryMineExpanded ? mine : mine.slice(0, LIBRARY_FAVORITES_PREVIEW_LIMIT), starredTitles, playMap);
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
    function renderApps() {
      const appsPage = document.getElementById('apps');
      if (!appsPage) return;
      let grid = appsPage.querySelector('.apps-grid');
      if (!grid) {
        grid = document.createElement('div');
        grid.className = 'apps-grid';
        appsPage.appendChild(grid);
      }
      grid.querySelectorAll('[data-filtered-app]').forEach(el => el.remove());
      const starredTitles = new Set(jget('starred'));
      const playMap = getGamePlayMap();
      appAssets.forEach(asset => {
        const el = card(asset, starredTitles, playMap);
        el.dataset.filteredApp = '';
        el.style.gridColumn = 'span 2';
        el.style.cursor = 'pointer';
        grid.appendChild(el);
      });
    }
    // Loads filter.js if index.html has no script tag for it, then reads the rules.
    async function loadAssetFilter() {
      if (!window.MovlyModules.assetFilter) {
        await new Promise(resolve => {
          const script = document.createElement('script');
          script.src = 'js/modules/filter.js';
          script.onload = resolve;
          script.onerror = () => { console.warn('Could not load ' + script.src); script.remove(); resolve(); };
          document.head.appendChild(script);
        });
      }
      const assetFilter = window.MovlyModules.assetFilter;
      if (assetFilter) await assetFilter.load();
    }
    async function loadGames() {
      if (gamesLoaded) return;
      if (gamesLoadPromise) return gamesLoadPromise;
      gamesLoadAttempted = true;
      const retryGamesBtn = document.getElementById('retryGames');
      retryGamesBtn.hidden = true;
      statusEl.textContent = "Loading games...";
      gamesLoadPromise = (async () => {
        try {
          const [list] = await Promise.all([loadGn(), loadAssetFilter()]);
          if (list.length) {
            loadedAssets = list;
            const assetFilter = window.MovlyModules.assetFilter;
            const sorted = assetFilter ? assetFilter.sortAssets(list) : { games: list, apps: [] };
            appAssets = sorted.apps;
            renderApps();
            render(sorted.games);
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
    const announcementsBtn = document.getElementById('announcementsBtn');
    const announceBox = document.getElementById('announceBox');
    const announcementDialog = document.getElementById('announcementModal');
    const announcementClose = document.getElementById('announcementClose');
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
      if (view !== 'games' && gridEl.classList.contains('middle-autoscrolling')) {
        middleButtonHeld = false;
        finishMiddleScroll();
      }
      ['announcements', 'games', 'library', 'apps', 'partners', 'settings', 'credits'].forEach(v => document.body.classList.toggle('view-' + v, view === v));
      homeBtn.classList.toggle('active', view === 'home');
      announcementsBtn.classList.toggle('active', view === 'announcements');
      gamesBtn.classList.toggle('active', view === 'games');
      homeLibraryShortcut.classList.toggle('active', view === 'library');
      appsBtn.classList.toggle('active', view === 'apps');
      partnersBtn.classList.toggle('active', view === 'partners');
      settingsBtn.classList.toggle('active', view === 'settings');
      homeProfileShortcut.classList.toggle('active', view === 'credits');
      if (view === 'games' || view === 'library' || view === 'apps') loadGames();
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
    document.addEventListener('pointerdown', event => {
      if (!(event.target instanceof Node)) return;
      siteUtilityDropdowns.forEach(menu => {
        if (menu.open && !menu.contains(event.target)) menu.open = false;
      });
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

    const island = announcementsBtn.closest('.sidebar');
    const islandViews = [homeBtn, announcementsBtn, gamesBtn, appsBtn, partnersBtn, settingsBtn];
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
    announcementsBtn.onclick = () => show('announcements');
    announcementClose.onclick = () => announcementDialog.close();
    announcementDialog.addEventListener('click', e => {
      if (e.target === announcementDialog) announcementDialog.close();
    });
    window.MovlyModules.initTutorial(show, LS);

    window.MovlyModules.initFeedback({
      trigger: feedbackTrigger,
      getCurrentGame: () => gameState.current,
      webAppUrl: FEEDBACK_WEB_APP_URL
    });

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
      const paint = () => {
        b.textContent = label + ': ' + (on ? 'on' : 'off');
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      };
      b.onclick = () => { on = !on; LS.set(key, on ? '1' : '0'); paint(); cb && cb(on); };
      paint();
      return () => on;
    }
    const settingsModal = document.getElementById('settingsModal');
    const settingsModalTitle = document.getElementById('settingsModalTitle');
    const settingsModalSections = Array.from(settingsModal.querySelectorAll('[data-settings-content]'));
    const settingsModalButtons = Array.from(document.querySelectorAll('[data-settings-panel]'));
    let settingsModalTrigger = null;
    function openSettingsModal(button) {
      const section = settingsModalSections.find(item => item.dataset.settingsContent === button.dataset.settingsPanel);
      if (!section) return;
      settingsModalSections.forEach(item => { item.hidden = item !== section; });
      settingsModalTitle.textContent = section.dataset.settingsTitle;
      settingsModalTrigger = button;
      button.setAttribute('aria-expanded', 'true');
      settingsModal.showModal();
    }
    settingsModalButtons.forEach(button => button.addEventListener('click', () => openSettingsModal(button)));
    document.getElementById('settingsModalClose').onclick = () => settingsModal.close();
    settingsModal.addEventListener('click', event => {
      if (event.target === settingsModal) settingsModal.close();
    });
    settingsModal.addEventListener('close', () => {
      settingsModalButtons.forEach(button => button.setAttribute('aria-expanded', 'false'));
      if (settingsModalTrigger && settingsModalTrigger.isConnected) settingsModalTrigger.focus();
      settingsModalTrigger = null;
    });

    const openInTarget = document.getElementById('openInTarget');
    const openInDestination = document.getElementById('openInDestination');
    const openInDestinationWrap = document.getElementById('openInDestinationWrap');
    openInTarget.value = ['preview', 'new-tab'].includes(LS.get('openIn', 'preview'))
      ? LS.get('openIn', 'preview')
      : 'preview';
    openInDestination.value = ['about:blank', 'blob', 'normal'].includes(LS.get('openInDestination', 'normal'))
      ? LS.get('openInDestination', 'normal')
      : 'normal';
    function saveOpenInSettings() {
      LS.set('openIn', openInTarget.value);
      LS.set('openInDestination', openInDestination.value);
      openInDestinationWrap.hidden = openInTarget.value !== 'new-tab';
    }
    openInTarget.addEventListener('change', saveOpenInSettings);
    openInDestination.addEventListener('change', saveOpenInSettings);
    saveOpenInSettings();

    const debugModeToggle = document.getElementById('debugModeToggle');
    let debugMode = LS.get('debugMode', '0') === '1';
    function paintDebugMode() {
      debugModeToggle.textContent = 'Debug mode: ' + (debugMode ? 'on' : 'off');
      debugModeToggle.classList.toggle('on', debugMode);
      debugModeToggle.setAttribute('aria-pressed', String(debugMode));
    }
    debugModeToggle.onclick = () => {
      debugMode = !debugMode;
      LS.set('debugMode', debugMode ? '1' : '0');
      paintDebugMode();
      location.reload();
    };
    paintDebugMode();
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
    function getGamePlaySec(title, playMap = getGamePlayMap()) {
      return Math.max(0, parseInt(playMap[title], 10) || 0);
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
      const wasPlaying = Boolean(playInterval || activeGameTitle);
      if (playInterval) {
        clearInterval(playInterval);
        playInterval = null;
      }
      activeGameTitle = null;
      if (wasPlaying) renderRows();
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
      if (!byTitle) byTitle = new Map(playableAssets().map(g => [g.title, g]));
      const byNormalizedTitle = new Map(playableAssets().map(g => [
        g.title.toLowerCase().replace(/[^a-z0-9]/g, ''),
        g
      ]));
      const rec = jget('recent').map(title =>
        byTitle.get(title) || byNormalizedTitle.get(String(title).toLowerCase().replace(/[^a-z0-9]/g, ''))
      ).filter(Boolean);
      const playMap = getGamePlayMap();
      topGame = playableAssets().reduce((best, game) => {
        const seconds = Math.max(0, parseInt(playMap[game.title], 10) || 0);
        const bestSeconds = best ? Math.max(0, parseInt(playMap[best.title], 10) || 0) : 0;
        return seconds > bestSeconds ? game : best;
      }, null) || rec[0] || null;
      const topGameSeconds = topGame ? Math.max(0, parseInt(playMap[topGame.title], 10) || 0) : 0;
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
      for (const g of playableAssets()) {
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

    // Asset inspector: type "debugplz!" anywhere outside a text box.
    const DEBUG_WORD = 'debugplz!';
    let debugTyped = '';
    let assetInspector = null;

    function assetRecords() {
      const assetFilter = window.MovlyModules.assetFilter;
      return loadedAssets.map(asset => {
        const rule = assetFilter ? assetFilter.findRule(asset) : null;
        const page = !rule ? 'games' : rule.action === 'apps' ? 'apps' : 'hidden';
        return Object.assign({ page }, asset.meta, { name: asset.title, url: asset.file, cover: asset.thumb });
      });
    }

    function openAssetInspector() {
      const records = assetRecords();
      const keys = [...new Set(records.flatMap(Object.keys))];
      const first = ['page', 'id', 'name', 'author', 'special', 'featured'];
      const columns = first.filter(k => keys.includes(k)).concat(keys.filter(k => !first.includes(k)));
      const show = value => value === undefined || value === null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
      const make = (tag, css, text) => {
        const el = document.createElement(tag);
        if (css) el.style.cssText = css;
        if (text !== undefined) el.textContent = text;
        return el;
      };

      const dialog = make('dialog', 'width:96vw;max-width:96vw;height:90vh;padding:16px;border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--text);font:12px ui-monospace,monospace;');
      const layout = make('div', 'display:flex;flex-direction:column;gap:10px;height:100%;');
      const bar = make('div', 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;');
      const count = make('span', 'margin-right:auto;');
      const search = make('input', 'flex:1 1 240px;padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text);font:inherit;');
      search.type = 'text';
      search.placeholder = 'Search any field, e.g. tools, apps, gn-math';
      const copy = make('button', '', 'Copy JSON');
      const close = make('button', '', 'Close');
      copy.className = close.className = 'pill';
      copy.type = close.type = 'button';
      bar.append(count, search, copy, close);

      const scroller = make('div', 'flex:1;min-height:0;overflow:auto;');
      const table = make('table', 'border-collapse:collapse;white-space:nowrap;user-select:text;');
      const head = make('tr');
      columns.forEach(k => head.appendChild(make('th', 'position:sticky;top:0;background:var(--panel);text-align:left;padding:6px 10px;border-bottom:1px solid var(--line);', k)));
      const body = make('tbody');
      const thead = make('thead');
      thead.appendChild(head);
      table.append(thead, body);
      scroller.appendChild(table);

      let visible = records;
      function paint() {
        const q = search.value.trim().toLowerCase();
        visible = records.filter(r => !q || columns.some(k => show(r[k]).toLowerCase().includes(q)));
        const rows = document.createDocumentFragment();
        visible.forEach(record => {
          const row = make('tr');
          columns.forEach(k => {
            const cell = make('td', 'padding:4px 10px;border-bottom:1px solid var(--line);max-width:340px;overflow:hidden;text-overflow:ellipsis;', show(record[k]));
            cell.title = show(record[k]);
            row.appendChild(cell);
          });
          rows.appendChild(row);
        });
        body.replaceChildren(rows);
        const assetFilter = window.MovlyModules.assetFilter;
        count.textContent = records.length
          ? visible.length + ' of ' + records.length + ' assets, ' + (assetFilter ? assetFilter.getStatus() : 'filter.js not loaded')
          : 'No assets loaded yet. Close this and try again in a moment.';
      }

      search.oninput = paint;
      copy.onclick = async () => {
        const json = JSON.stringify(visible, null, 2);
        try {
          await navigator.clipboard.writeText(json);
          copy.textContent = 'Copied';
        } catch (e) {
          console.log(json);
          copy.textContent = 'Printed to console';
        }
      };
      close.onclick = () => dialog.close();
      dialog.addEventListener('keydown', e => e.stopPropagation());
      dialog.addEventListener('close', () => { dialog.remove(); assetInspector = null; });

      layout.append(bar, scroller);
      dialog.appendChild(layout);
      document.body.appendChild(dialog);
      assetInspector = dialog;
      paint();
      dialog.showModal();
      console.table(records);
    }

    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || isEditableTarget(e.target)) return;
      debugTyped = (debugTyped + e.key.toLowerCase()).slice(-DEBUG_WORD.length);
      if (debugTyped !== DEBUG_WORD) return;
      debugTyped = '';
      e.preventDefault(); // keeps the "!" out of the inspector's search box
      if (assetInspector) assetInspector.close();
      else loadGames().then(openAssetInspector);
    });

    
    loadGames();

    const { renderAnnouncement } = window.MovlyModules.initAnnouncements();
    window.MovlyModules.initLiveSiteSync({
      renderAnnouncement,
      isDebugMode: () => LS.get('debugMode', '0') === '1',
      isGameOpen: () => player.classList.contains('show')
    });

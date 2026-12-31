(function (global) {
  function initGamePlayer({
    fetchWithProxy,
    gnCandidates,
    gnClean,
    injectBase,
    frameBox,
    player,
    feedbackTrigger,
    winTitle,
    state,
    onGameStarted,
    onGameOpenedInTab,
    stopPlayTimer,
    panicHandler,
    getOpenMode
  }) {
    let loadId = 0;
    let loadController = null;

    function showLoadingInTab(tab, title) {
      tab.document.title = title;
      tab.document.body.style.cssText = 'margin:0;background:#000;color:#fff;font:16px system-ui;padding:24px';
      tab.document.body.textContent = 'Loading game...';
    }

    function renderInTab(tab, destination, title, docHtml) {
      if (destination === 'about:blank') {
        tab.document.title = title;
        tab.document.body.style.cssText = 'margin:0;background:#000';
        const frame = tab.document.createElement('iframe');
        frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0';
        frame.allow = 'fullscreen; autoplay; gamepad';
        frame.srcdoc = docHtml;
        tab.document.body.replaceChildren(frame);
        return;
      }

      const blobUrl = URL.createObjectURL(new Blob([docHtml], { type: 'text/html' }));
      tab.addEventListener('load', () => URL.revokeObjectURL(blobUrl), { once: true });
      tab.location.replace(blobUrl);
    }

    function isCurrentLoad(requestId, tab) {
      if (requestId === loadId) return true;
      if (tab && !tab.closed) tab.close();
      return false;
    }

    async function openGame(game) {
      if (loadController) loadController.abort();
      loadController = null;
      const currentLoadId = ++loadId;
      const mode = getOpenMode();
      const destination = ['about:blank', 'blob', 'normal'].includes(mode.destination)
        ? mode.destination
        : 'normal';
      const openInNewTab = mode.target === 'new-tab';
      let newTab = null;
      if (openInNewTab) {
        newTab = window.open('about:blank', '_blank');
        if (!newTab) {
          stopPlayTimer();
          showError(game, 'Your browser blocked the new tab. Allow pop-ups and retry.');
          return;
        }
        newTab.opener = null;
        if (document.fullscreenElement) document.exitFullscreen();
        player.classList.remove('show');
        document.body.classList.remove('playing');
        frameBox.replaceChildren();
        if (destination === 'normal') {
          newTab.location.replace(game.file);
          state.current = { title: game.title, url: game.file, doc: null };
          feedbackTrigger.hidden = true;
          stopPlayTimer();
          onGameOpenedInTab(game.title);
          return;
        }
        showLoadingInTab(newTab, game.title);
      }
      const controller = typeof AbortController === 'undefined' ? null : new AbortController();
      loadController = controller;
      stopPlayTimer();
      state.current = { title: game.title, url: game.file, doc: null };
      feedbackTrigger.hidden = true;
      if (!newTab) {
        winTitle.textContent = game.title;
        const loading = document.createElement('div');
        loading.className = 'err';
        loading.textContent = 'Loading game...';
        frameBox.replaceChildren(loading);
        player.classList.add('show');
        document.body.classList.add('playing');
      }

      for (const url of gnCandidates(game.file)) {
        if (!isCurrentLoad(currentLoadId, newTab)) return;
        try {
          const options = controller ? { signal: controller.signal } : undefined;
          const { res } = await fetchWithProxy(url, options, 4000);
          if (!isCurrentLoad(currentLoadId, newTab)) return;
          if (!res.ok) continue;
          const rawHtml = await res.text();
          if (!isCurrentLoad(currentLoadId, newTab)) return;
          const html = gnClean(rawHtml);
          const docHtml = injectBase(html, url);
          state.current = { title: game.title, url, doc: docHtml };
          if (newTab) {
            try {
              renderInTab(newTab, destination, game.title, docHtml);
            } catch (error) {
              console.error('Failed to open game in a new tab:', error);
              newTab.close();
              showError(game, 'Could not open the game in the selected new-tab mode.');
              return;
            }
            loadController = null;
            onGameOpenedInTab(game.title);
            return;
          }
          feedbackTrigger.hidden = false;
          const frame = document.createElement('iframe');
          frame.allow = 'fullscreen; autoplay; gamepad';
          frame.srcdoc = state.current.doc;
          frame.onload = () => {
            try { frame.contentWindow.document.addEventListener('keydown', panicHandler); } catch (e) {}
          };
          frameBox.replaceChildren(frame);
          onGameStarted(game.title);
          return;
        } catch (error) {
          if (controller && controller.signal.aborted) {
            if (newTab && !newTab.closed) newTab.close();
            return;
          }
        }
      }

      if (currentLoadId === loadId) {
        loadController = null;
        if (newTab && !newTab.closed) newTab.close();
        showError(game, openInNewTab
          ? 'This game could not be loaded for the selected new-tab mode.'
          : 'This game would not load.');
      }
    }

    function showError(game, description) {
      state.current = null;
      feedbackTrigger.hidden = true;
      const message = document.createElement('div');
      message.className = 'err';
      const detail = document.createElement('p');
      detail.textContent = description;
      const retry = document.createElement('button');
      retry.className = 'pill primary';
      retry.type = 'button';
      retry.textContent = 'Retry';
      retry.onclick = () => openGame(game);
      const openInTab = document.createElement('button');
      openInTab.className = 'pill';
      openInTab.type = 'button';
      openInTab.textContent = 'Open in new tab';
      openInTab.onclick = () => window.open(game.file, '_blank', 'noopener');
      message.append(detail, retry, openInTab);
      frameBox.replaceChildren(message);
      winTitle.textContent = game.title;
      player.classList.add('show');
      document.body.classList.add('playing');
    }

    function closeGame() {
      loadId++;
      if (loadController) loadController.abort();
      loadController = null;
      stopPlayTimer();
      if (document.fullscreenElement) document.exitFullscreen();
      player.classList.remove('show');
      document.body.classList.remove('playing');
      frameBox.replaceChildren();
      state.current = null;
      feedbackTrigger.hidden = true;
    }

    document.getElementById('closeGame').onclick = closeGame;
    document.getElementById('fsGame').onclick = () => {
      const frame = frameBox.querySelector('iframe');
      if (frame && frame.requestFullscreen) frame.requestFullscreen();
    };
    document.getElementById('blankGame').onclick = () => {
      const current = state.current;
      if (!current || !current.url) return;
      const win = window.open('about:blank', '_blank');
      if (!win) return;
      win.document.title = document.title;
      win.document.body.style.cssText = 'margin:0;background:#000';
      const frame = win.document.createElement('iframe');
      frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0';
      frame.allow = 'fullscreen; autoplay; gamepad';
      if (current.doc) frame.srcdoc = current.doc;
      else frame.src = current.url;
      win.document.body.appendChild(frame);
      win.opener = null;
      closeGame();
    };

    return { openGame };
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.initGamePlayer = initGamePlayer;
})(window);

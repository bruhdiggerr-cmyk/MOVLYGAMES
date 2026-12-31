(function (global) {
  const REPO_API = 'https://api.github.com/repos/bruhdiggerr-cmyk/MOVLYGAMES/contents/';
  const INDEX_FILE = 'public/index.html';
  const CSS_FILES = [
    'public/css/theme-tokens.css',
    'public/css/base.css',
    'public/css/background-effects.css',
    'public/css/profile.css',
    'public/css/game-player.css',
    'public/css/feedback.css'
  ];
  const SCRIPT_FILES = [
    'public/js/modules/cors-proxy.js',
    'public/js/modules/game-catalog.js',
    'public/js/modules/filter.js',
    'public/js/modules/theme-settings.js',
    'public/js/modules/feedback.js',
    'public/js/modules/announcements.js',
    'public/js/modules/auth.js',
    'public/js/modules/profile.js',
    'public/js/modules/game-player.js',
    'public/js/modules/tutorial.js',
    'public/js/modules/live-site-sync.js',
    'public/js/app.js'
  ];
  const LIVE_FILES = [INDEX_FILE, ...SCRIPT_FILES];
  const ANNOUNCEMENT_FILE = 'public/announcements.md';
  const ANNOUNCEMENT_FALLBACKS = [
    'https://raw.githubusercontent.com/bruhdiggerr-cmyk/MOVLYGAMES/main/public/announcements.md',
    'https://raw.githubusercontent.com/bruhdiggerr-cmyk/MOVLYGAMES/master/public/announcements.md'
  ];

  function initLiveSiteSync({ renderAnnouncement, isDebugMode, isGameOpen }) {
    let syncBusy = false;
    let lastAnnouncement = '';
    let branch = 'main';
    let knownShas = null;

    function decodeBase64(value) {
      const binary = atob(value.replace(/\s+/g, ''));
      const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    }

    async function fetchRepoFile(path, ref) {
      const response = await fetch(REPO_API + path + '?ref=' + ref, { cache: 'no-cache' });
      if (!response.ok) return null;
      const data = await response.json();
      return data && data.content ? decodeBase64(data.content) : null;
    }

    function applyLiveCss(cssText) {
      let liveStyle = document.getElementById('liveStyle');
      if (!liveStyle) {
        liveStyle = document.createElement('style');
        liveStyle.id = 'liveStyle';
        document.head.appendChild(liveStyle);
      }
      liveStyle.textContent = cssText;
      document.querySelectorAll('link[data-app-stylesheet]').forEach(link => { link.disabled = true; });
    }

    async function applyLivePage(ref) {
      const [htmlText, ...resources] = await Promise.all([
        fetchRepoFile(INDEX_FILE, ref),
        ...CSS_FILES.map(path => fetchRepoFile(path, ref)),
        ...SCRIPT_FILES.map(path => fetchRepoFile(path, ref))
      ]);
      if (!htmlText || resources.some(resource => resource === null)) return false;
      let output = htmlText;
      const styles = resources.slice(0, CSS_FILES.length);
      const scripts = resources.slice(CSS_FILES.length);

      CSS_FILES.forEach((path, index) => {
        const href = path.replace(/^public\//, '');
        const escapedHref = href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const linkPattern = new RegExp(`<link\\b[^>]*href=["']${escapedHref}["'][^>]*>`, 'i');
        output = output.replace(linkPattern, () => '<style>' + styles[index].replace(/<\/style/gi, '<\\/style') + '</style>');
      });
      SCRIPT_FILES.forEach((path, index) => {
        const src = path.replace(/^public\//, '');
        const escapedSrc = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const scriptPattern = new RegExp(`<script\\b[^>]*src=["']${escapedSrc}["'][^>]*><\\/script>`, 'i');
        output = output.replace(
          scriptPattern,
          () => '<script>' + scripts[index].replace(/<\/script/gi, '<\\/script') + '<\/script>'
        );
      });
      document.open();
      document.write(output);
      document.close();
      return true;
    }

    async function fetchLocalAnnouncement() {
      try {
        const response = await fetch('announcements.md?t=' + Date.now(), { cache: 'no-store' });
        if (!response.ok) return false;
        const text = (await response.text()).trim();
        if (!text) return false;
        if (text !== lastAnnouncement) {
          lastAnnouncement = text;
          renderAnnouncement(text);
        }
        return true;
      } catch (error) {
        return false;
      }
    }

    async function syncRepo() {
      if (syncBusy) return;
      syncBusy = true;
      try {
        const hasLocalAnnouncement = await fetchLocalAnnouncement();
        if (isDebugMode()) {
          if (!hasLocalAnnouncement && !lastAnnouncement) {
            lastAnnouncement = '# Welcome to Movlygames!\nThe best place for UBG & Web Apps!';
            renderAnnouncement(lastAnnouncement);
          }
          return;
        }
        let files = null;
        for (const ref of [branch, branch === 'main' ? 'master' : 'main']) {
          try {
            const [rootResponse, publicResponse] = await Promise.all([
              fetch(REPO_API + '?ref=' + ref, { cache: 'no-cache' }),
              fetch(REPO_API + 'public?ref=' + ref, { cache: 'no-cache' })
            ]);
            if (!rootResponse.ok) continue;
            const rootFiles = await rootResponse.json();
            if (!Array.isArray(rootFiles)) continue;
            const publicFiles = publicResponse.ok ? await publicResponse.json() : [];
            branch = ref;
            files = new Map([...rootFiles, ...(Array.isArray(publicFiles) ? publicFiles : [])]
              .map(file => [file.path || file.name, file.sha]));
            break;
          } catch (error) {}
        }
        if (files) {
          if (!knownShas) {
            knownShas = Object.fromEntries([...CSS_FILES, ...SCRIPT_FILES, INDEX_FILE, ANNOUNCEMENT_FILE]
              .map(path => [path, files.get(path) || '']));
            if (!hasLocalAnnouncement) {
              const text = await fetchRepoFile(ANNOUNCEMENT_FILE, branch);
              if (text && text.trim()) {
                lastAnnouncement = text.trim();
                renderAnnouncement(lastAnnouncement);
              }
            }
            return;
          }
          const pageChanged = LIVE_FILES.some(path => {
            const nextSha = files.get(path) || '';
            return nextSha && nextSha !== knownShas[path];
          });
          if (pageChanged && !isGameOpen()) {
            if (await applyLivePage(branch)) {
              LIVE_FILES.forEach(path => { knownShas[path] = files.get(path) || ''; });
              CSS_FILES.forEach(path => { knownShas[path] = files.get(path) || ''; });
              return;
            }
          }
          const stylesChanged = CSS_FILES.some(path => {
            const nextSha = files.get(path) || '';
            return nextSha && nextSha !== knownShas[path];
          });
          if (stylesChanged) {
            const styles = await Promise.all(CSS_FILES.map(path => fetchRepoFile(path, branch)));
            if (styles.every(style => style !== null)) {
              applyLiveCss(styles.join('\n'));
              CSS_FILES.forEach(path => { knownShas[path] = files.get(path) || ''; });
            }
          }
          const nextAnnouncement = files.get(ANNOUNCEMENT_FILE) || '';
          if (!hasLocalAnnouncement && nextAnnouncement && nextAnnouncement !== knownShas[ANNOUNCEMENT_FILE]) {
            const text = await fetchRepoFile(ANNOUNCEMENT_FILE, branch);
            if (text && text.trim() && text.trim() !== lastAnnouncement) {
              knownShas[ANNOUNCEMENT_FILE] = nextAnnouncement;
              lastAnnouncement = text.trim();
              renderAnnouncement(lastAnnouncement);
            }
          }
          return;
        }

        if (!hasLocalAnnouncement) {
          for (const url of ANNOUNCEMENT_FALLBACKS) {
            try {
              const response = await fetch(url + '?t=' + Date.now(), { cache: 'no-store' });
              if (!response.ok) continue;
              const text = (await response.text()).trim();
              if (text && text !== lastAnnouncement) {
                lastAnnouncement = text;
                renderAnnouncement(lastAnnouncement);
              }
              if (text) return;
            } catch (error) {}
          }
        }
        if (!lastAnnouncement) {
          lastAnnouncement = '# Welcome to Movlygames!\nThe best place for UBG & Web Apps!';
          renderAnnouncement(lastAnnouncement);
        }
      } finally {
        syncBusy = false;
      }
    }

    function reportSyncError(error) {
      console.error('Live site sync failed:', error);
    }

    syncRepo().catch(reportSyncError).then(() => {
      if (isDebugMode()) return;
      setInterval(() => {
        if (!document.hidden) syncRepo().catch(reportSyncError);
      }, 300000);
    });
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.initLiveSiteSync = initLiveSiteSync;
})(window);

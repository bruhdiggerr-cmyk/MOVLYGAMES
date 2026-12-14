(function (global) {
  const LOGO = id => 'https://ssl.gstatic.com/images/branding/product/2x/' + id + '_2020q4_48dp.png';
  const LOGOS = { classroom: 'classroom', docs: 'docs', drive: 'drive', slides: 'slides', gmail: 'gmail' };
  const fav = domain => 'https://www.google.com/s2/favicons?domain=' + domain + '&sz=64';
  const THEMES = [
    { id: 'teal', name: 'Teal', sw: '#28d7a2', bg: '#0d1719', pn: '#1a292c' },
    { id: 'movly', name: 'Movly Special', sw: '#009db5', bg: '#e9f8fb', pn: '#ffffff' },
    { id: 'obsidian', name: 'Obsidian', sw: '#a78bfa', bg: '#0b0712', pn: '#1b1229' },
    { id: 'ocean', name: 'Ocean', sw: '#63adff', bg: '#081522', pn: '#142a40' },
    { id: 'crimson', name: 'Crimson', sw: '#ff6578', bg: '#16090d', pn: '#2a151b' },
    { id: 'sunset', name: 'Sunset', sw: '#ff9b52', bg: '#191009', pn: '#2d1d12' },
    { id: 'rose', name: 'Rose', sw: '#ff78b8', bg: '#180b14', pn: '#2c1725' },
    { id: 'lime', name: 'Lime', sw: '#a3e635', bg: '#101708', pn: '#202e13' },
    { id: 'gold', name: 'Gold', sw: '#f5c84b', bg: '#171208', pn: '#2b2311' },
    { id: 'graphite', name: 'Graphite', sw: '#c4d2e3', bg: '#111418', pn: '#222830' },
    { id: 'snow', name: 'Snow', sw: '#5146e5', bg: '#edf1f8', pn: '#ffffff' }
  ];
  const DEFAULT_THEME = 'ocean';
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

  function initThemeSettings(LS) {
    const origTitle = document.title;
    const origIcon = document.querySelector('link[rel~="icon"]')?.href
      || new URL('assets/favicon.svg', document.baseURI).href;
    function setIcon(href) {
      let icon = document.querySelector('link[rel~="icon"]');
      if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.appendChild(icon); }
      icon.href = href;
      if (/\.svg(?:[?#]|$)/i.test(href)) icon.type = 'image/svg+xml';
      else icon.removeAttribute('type');
    }
    function applyCloak(id, persist = true) {
      const cloak = CLOAKS.find(item => item.id === id) || CLOAKS[0];
      if (cloak.id === 'custom') {
        document.title = LS.get('cTitle', '') || origTitle;
        setIcon(LS.get('cIcon', '') || origIcon);
      } else {
        document.title = cloak.title || origTitle;
        setIcon(cloak.domain ? (LOGOS[cloak.id] ? LOGO(LOGOS[cloak.id]) : fav(cloak.domain)) : origIcon);
      }
      if (persist) LS.set('cloak', cloak.id);
      document.querySelectorAll('#cloakOpts .tile').forEach(button => button.classList.toggle('on', button.dataset.id === cloak.id));
    }
    function applyTheme(id) {
      const theme = THEMES.find(item => item.id === id) || THEMES.find(item => item.id === DEFAULT_THEME);
      if (theme.id === 'teal') document.documentElement.removeAttribute('data-theme');
      else document.documentElement.setAttribute('data-theme', theme.id);
      LS.set('theme', theme.id);
      document.querySelectorAll('#themeOpts .theme').forEach(button => button.classList.toggle('on', button.dataset.id === theme.id));
    }
    THEMES.forEach(theme => {
      const button = document.createElement('button');
      button.className = 'theme';
      button.type = 'button';
      button.dataset.id = theme.id;
      const previewStyle = 'background:' + theme.bg;
      button.innerHTML = '<span class="prev" style="' + previewStyle + '"><span class="pbar" style="background:' + theme.pn + '"></span><span class="pdot" style="background:' + theme.sw + '"></span></span><span>' + theme.name + '</span>';
      button.onclick = () => applyTheme(theme.id);
      document.getElementById('themeOpts').appendChild(button);
    });
    CLOAKS.forEach(cloak => {
      const button = document.createElement('button');
      button.className = 'tile';
      button.type = 'button';
      button.dataset.id = cloak.id;
      const src = cloak.id === 'none' ? '' : (LOGOS[cloak.id] ? LOGO(LOGOS[cloak.id]) : fav(cloak.domain));
      button.innerHTML = (src ? '<img alt="" src="' + src + '">' : '<span class="noimg"></span>') + '<span>' + cloak.name + '</span>';
      const image = button.querySelector('img');
      if (image && cloak.domain) image.onerror = () => { image.onerror = null; image.src = fav(cloak.domain); };
      button.onclick = () => applyCloak(cloak.id);
      document.getElementById('cloakOpts').appendChild(button);
    });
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
    const fontOptsEl = document.getElementById('fontOpts');
    if (fontOptsEl) {
      FONTS.forEach(f => {
        const b = document.createElement('button');
        b.className = 'tile';
        b.type = 'button';
        b.dataset.id = f.id;
        b.innerHTML = '<span class="font-aa" style="font-family:' + f.css.replace(/"/g, "'") + '">Aa</span><span>' + f.name + '</span>';
        b.onclick = () => applyFont(f.id);
        fontOptsEl.appendChild(b);
      });
      applyFont(LS.get('font', 'poppins'));
      const settingsBtnEl = document.getElementById('settingsBtn');
      if (settingsBtnEl) settingsBtnEl.addEventListener('click', () => loadFonts(FONTS));
    }
    applyTheme(LS.get('theme', DEFAULT_THEME));
    applyCloak(LS.get('cloak', 'none'));
    return { applyCloak };
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.initThemeSettings = initThemeSettings;
})(window);

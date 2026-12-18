(function () {
  const ERROR_MESSAGE = 'uh oh seems like there was an error in movlygames code! please be patient while our dev team fixes the error';
  function showMovlyErrorPopup() {
    let overlay = document.getElementById('movlyErrorOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'movlyErrorOverlay';
      overlay.setAttribute('role', 'alertdialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-live', 'assertive');
      const card = document.createElement('div');
      card.className = 'movly-error-card';
      const p = document.createElement('p');
      p.textContent = ERROR_MESSAGE;
      card.appendChild(p);
      overlay.appendChild(card);
      document.body.prepend(overlay);
    }
    Array.from(document.body.children).forEach(el => {
      if (el !== overlay) el.style.setProperty('display', 'none', 'important');
    });
    document.documentElement.style.setProperty('overflow', 'hidden', 'important');
    document.body.style.setProperty('overflow', 'hidden', 'important');
    overlay.style.setProperty('display', 'flex', 'important');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', showMovlyErrorPopup);
  } else {
    showMovlyErrorPopup();
  }
})();

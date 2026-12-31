(function (global) {
  function initTutorial(show, LS) {
    const tour = document.getElementById('tour');
    const hint = document.getElementById('hint');
    const spot = document.getElementById('spot');
    const hintText = document.getElementById('hintText');
    const nextButton = document.getElementById('gotit');
    const steps = [
      { target: '.sidebar', pad: 6, side: 'left', text: 'This is the sidebar. Announcements, games, apps, and settings are one click away.' },
      { target: '#homeBtn', pad: 8, side: 'left', view: 'home', text: 'Home is your homepage for announcements, play stats, and recently played games.' },
      { target: '#announcementsBtn', pad: 8, side: 'left', view: 'announcements', text: 'Announcements shares the latest news and updates for Movlygames.' },
      { target: '#gamesBtn', pad: 8, side: 'left', view: 'games', text: 'Games opens the full catalog. Pick any game to play it in a window, fullscreen, or about:blank.' },
      { target: '#homeLibraryShortcut', pad: 6, side: 'below-left', view: 'library', text: 'Favorites opens Your Library, keeping your recently played and favorite games together.' },
      { target: '#appsBtn', pad: 8, side: 'left', view: 'apps', text: 'Apps is empty for now.' },
      { target: '#settingsBtn', pad: 8, side: 'left', view: 'settings', text: 'Settings is where you pick a theme, disguise the tab, and set a panic key.' },
      { target: '#homeProfileShortcut', pad: 6, side: 'below-left', view: 'home', text: 'Account opens the sign-in dropdown. Sign in or create an account with email and password to unlock your Profile tab.' }
    ];
    let step = 0;
    const stepLabel = document.getElementById('hintStep');
    const skipButton = document.getElementById('skipTour');

    function placeStep() {
      const currentStep = steps[step];
      if (currentStep.view) show(currentStep.view);
      const target = document.querySelector(currentStep.target);
      const rect = target.getBoundingClientRect();
      spot.style.top = (rect.top - currentStep.pad) + 'px';
      spot.style.left = (rect.left - currentStep.pad) + 'px';
      spot.style.width = (rect.width + currentStep.pad * 2) + 'px';
      spot.style.height = (rect.height + currentStep.pad * 2) + 'px';
      spot.style.borderRadius = currentStep.target === '.sidebar' ? '46px' : (currentStep.side === 'page' ? '20px' : '16px');
      stepLabel.textContent = (step + 1) + ' of ' + steps.length;
      hintText.textContent = currentStep.text;
      nextButton.textContent = step === steps.length - 1 ? 'Done' : 'Next';
      hint.style.top = hint.style.left = hint.style.right = hint.style.bottom = hint.style.transform = '';
      if (currentStep.side === 'page') {
        hint.classList.add('nowarrow');
        hint.style.left = '50%';
        hint.style.bottom = '36px';
        hint.style.transform = 'translateX(-50%)';
      } else if (currentStep.side === 'below-left') {
        hint.classList.add('nowarrow');
        hint.style.left = Math.max(16, rect.left - currentStep.pad) + 'px';
        hint.style.top = (rect.bottom + currentStep.pad + 12) + 'px';
      } else if (currentStep.side === 'below-right') {
        hint.classList.add('nowarrow');
        hint.style.right = Math.max(16, innerWidth - rect.right - currentStep.pad) + 'px';
        hint.style.top = (rect.bottom + currentStep.pad + 12) + 'px';
      } else {
        hint.classList.remove('nowarrow');
        hint.style.right = (innerWidth - rect.left + currentStep.pad + 8) + 'px';
        hint.style.top = (rect.top + rect.height / 2) + 'px';
        hint.style.transform = 'translateY(-50%)';
      }
      hint.classList.remove('show');
      void hint.offsetWidth;
      hint.classList.add('show');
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
    nextButton.onclick = () => {
      if (step >= steps.length - 1) return endTour();
      step++;
      placeStep();
    };
    skipButton.onclick = endTour;
    if (LS.get('tourDone', '0') === '1') tour.classList.add('hide');
    ['tourYes', 'tourNo'].forEach(id =>
      document.getElementById(id).addEventListener('click', () => LS.set('tourDone', '1'))
    );
    document.getElementById('tourAgain').onclick = () => {
      show('home');
      tour.classList.remove('hide');
    };
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.initTutorial = initTutorial;
})(window);

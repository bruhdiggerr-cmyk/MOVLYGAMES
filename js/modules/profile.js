(function (global) {
  function initProfile({ onOpenProfileTab, onSignOut } = {}) {
    const auth = global.MovlyModules && global.MovlyModules.auth;

    const profileMenuWrap = document.getElementById('profileMenuWrap');
    const profileShortcut = document.getElementById('homeProfileShortcut');
    const profileIcon = document.getElementById('homeProfileIcon');
    const profileBadge = document.getElementById('homeProfileBadge');
    const profileDropdown = document.getElementById('profileDropdown');

    const authLoggedOutPanel = document.getElementById('authLoggedOutPanel');
    const authLoggedInPanel = document.getElementById('authLoggedInPanel');
    const authHeading = document.getElementById('authHeading');
    const authSubheading = document.getElementById('authSubheading');
    const authForm = document.getElementById('authForm');
    const authDisplayNameField = document.getElementById('authDisplayNameField');
    const authDisplayNameInput = document.getElementById('authDisplayName');
    const authEmailInput = document.getElementById('authEmail');
    const authPasswordInput = document.getElementById('authPassword');
    const authTurnstileBox = document.getElementById('authTurnstileBox');
    const authSubmitBtn = document.getElementById('authSubmitBtn');
    const authModeToggle = document.getElementById('authModeToggle');
    const authStatus = document.getElementById('authStatus');

    const dropdownAvatarInitials = document.getElementById('dropdownAvatarInitials');
    const dropdownAvatarImage = document.getElementById('dropdownAvatarImage');
    const dropdownName = document.getElementById('dropdownName');
    const dropdownEmail = document.getElementById('dropdownEmail');
    const openProfileTabBtn = document.getElementById('openProfileTabBtn');
    const authSignOutBtn = document.getElementById('authSignOutBtn');

    const profileForm = document.getElementById('profileForm');
    const profileView = document.getElementById('profileView');
    const profileEditButton = document.getElementById('profileEditBtn');
    const profileNameInput = document.getElementById('profileDisplayName');
    const profileBioInput = document.getElementById('profileBio');
    const profileNamePreview = document.getElementById('profileNamePreview');
    const profileEmailPreview = document.getElementById('profileEmailPreview');
    const profileBioPreview = document.getElementById('profileBioPreview');
    const profileAvatarImage = document.getElementById('profileAvatarImage');
    const profileAvatarInitials = document.getElementById('profileAvatarInitials');
    const profileAvatarEditImage = document.getElementById('profileAvatarEditImage');
    const profileAvatarEditInitials = document.getElementById('profileAvatarEditInitials');
    const profileAvatarFile = document.getElementById('profileAvatarFile');
    const profileAvatarRemoveButton = document.getElementById('profileAvatarRemoveBtn');
    const profileStatus = document.getElementById('profileStatus');

    const defaultProfile = { displayName: 'Player', bio: '', avatarData: '', email: '' };
    let savedProfile = { ...defaultProfile };
    let draftAvatarData = '';
    let isCreateMode = false;
    let captchaToken = '';
    let turnstileWidgetId = null;
    let turnstileLoading = false;

    function getTurnstileKey() {
      return auth && auth.AUTH_CONFIG && auth.AUTH_CONFIG.turnstileSiteKey
        ? auth.AUTH_CONFIG.turnstileSiteKey.trim()
        : '';
    }
    function renderTurnstile() {
      const sitekey = getTurnstileKey();
      if (!sitekey || !authTurnstileBox) return;
      authTurnstileBox.hidden = false;
      if (turnstileWidgetId !== null) return;
      if (global.turnstile && typeof global.turnstile.render === 'function') {
        turnstileWidgetId = global.turnstile.render(authTurnstileBox, {
          sitekey,
          theme: 'auto',
          callback: token => { captchaToken = token; },
          'expired-callback': () => { captchaToken = ''; },
          'error-callback': () => { captchaToken = ''; }
        });
        return;
      }
      if (turnstileLoading) return;
      turnstileLoading = true;
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        turnstileLoading = false;
        if (!profileDropdown.hidden) renderTurnstile();
      };
      script.onerror = () => { turnstileLoading = false; };
      document.head.appendChild(script);
    }
    function resetTurnstile() {
      captchaToken = '';
      if (turnstileWidgetId !== null && global.turnstile && typeof global.turnstile.reset === 'function') {
        try { global.turnstile.reset(turnstileWidgetId); } catch (e) {}
      }
    }

    function isSignedIn() {
      return Boolean(auth && auth.getSession());
    }

    function openDropdown() {
      profileDropdown.hidden = false;
      profileShortcut.setAttribute('aria-expanded', 'true');
      if (isSignedIn()) {
        openProfileTabBtn.focus();
      } else {
        renderTurnstile();
        authEmailInput.focus();
      }
    }

    function closeDropdown() {
      if (profileDropdown.hidden) return;
      profileDropdown.hidden = true;
      profileShortcut.setAttribute('aria-expanded', 'false');
      authStatus.textContent = '';
    }

    function setAuthMode(createMode) {
      isCreateMode = createMode;
      authHeading.textContent = createMode ? 'Create account' : 'Sign in';
      authSubheading.textContent = createMode
        ? 'Create an account with your email and password.'
        : 'Use your email and password to sync your profile.';
      authDisplayNameField.hidden = !createMode;
      authPasswordInput.autocomplete = createMode ? 'new-password' : 'current-password';
      authSubmitBtn.textContent = createMode ? 'Create account' : 'Sign in';
      authModeToggle.textContent = createMode
        ? 'Already have an account? Sign in'
        : 'Need an account? Create one';
      authStatus.textContent = '';
    }

    function updateProfilePreview() {
      const name = profileNameInput.value.trim();
      profileNamePreview.textContent = name || 'Your name';
      const initials = name ? name.charAt(0).toUpperCase() : '?';
      profileAvatarInitials.textContent = initials;
      profileAvatarEditInitials.textContent = initials;
      [profileAvatarImage, profileAvatarEditImage].forEach(image => {
        if (draftAvatarData) {
          image.src = draftAvatarData;
          image.hidden = false;
        } else {
          image.removeAttribute('src');
          image.hidden = true;
        }
      });
      profileAvatarInitials.hidden = Boolean(draftAvatarData);
      profileAvatarEditInitials.hidden = Boolean(draftAvatarData);
      profileAvatarRemoveButton.hidden = !draftAvatarData;
    }

    function applyProfile(profile) {
      savedProfile = {
        displayName: (profile.displayName || 'Player').slice(0, 32),
        bio: (profile.bio || '').slice(0, 160),
        avatarData: profile.avatarData || '',
        email: profile.email || ''
      };
      draftAvatarData = savedProfile.avatarData;
      profileNameInput.value = savedProfile.displayName;
      profileBioInput.value = savedProfile.bio;
      profileEmailPreview.textContent = savedProfile.email || 'Signed-in account';
      updateProfilePreview();
      profileBioPreview.textContent = savedProfile.bio || 'No bio added yet.';
    }

    function syncAuthUI() {
      const session = auth ? auth.getSession() : null;
      const signedIn = Boolean(session && session.user);
      authLoggedOutPanel.hidden = signedIn;
      authLoggedInPanel.hidden = !signedIn;
      if (signedIn) {
        const user = session.user;
        const name = user.displayName || user.email || 'Player';
        const initial = name.charAt(0).toUpperCase();
        profileIcon.hidden = true;
        profileBadge.hidden = false;
        profileBadge.textContent = initial;
        profileShortcut.title = name;
        profileShortcut.setAttribute('aria-label', 'Account menu for ' + name);

        dropdownName.textContent = name;
        dropdownEmail.textContent = user.email || '';
        dropdownAvatarInitials.textContent = initial;
        if (user.avatarData) {
          dropdownAvatarImage.src = user.avatarData;
          dropdownAvatarImage.hidden = false;
          dropdownAvatarInitials.hidden = true;
        } else {
          dropdownAvatarImage.removeAttribute('src');
          dropdownAvatarImage.hidden = true;
          dropdownAvatarInitials.hidden = false;
        }
        applyProfile(user);
      } else {
        profileIcon.hidden = false;
        profileBadge.hidden = true;
        profileBadge.textContent = '';
        profileShortcut.title = 'Account';
        profileShortcut.setAttribute('aria-label', 'Account');
        applyProfile(defaultProfile);
      }
    }

    function isProfileDirty() {
      return profileNameInput.value.trim() !== savedProfile.displayName ||
        profileBioInput.value.trim() !== savedProfile.bio ||
        draftAvatarData !== savedProfile.avatarData;
    }

    function readProfileAvatar(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read the selected image.'));
        reader.onload = () => {
          const image = new Image();
          image.onerror = () => reject(new Error('The selected file is not a readable image.'));
          image.onload = () => {
            try {
              const maxDimension = 512;
              const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
              canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
              const context = canvas.getContext('2d');
              if (!context) throw new Error('Image processing is unavailable in this browser.');
              context.drawImage(image, 0, 0, canvas.width, canvas.height);
              const webpData = canvas.toDataURL('image/webp', 0.82);
              resolve(webpData.startsWith('data:image/webp;base64,') ? webpData : canvas.toDataURL('image/png'));
            } catch (error) {
              reject(error);
            }
          };
          image.src = String(reader.result);
        };
        reader.readAsDataURL(file);
      });
    }

    function setProfileEditing(editing, focus = true) {
      profileForm.hidden = !editing;
      profileView.hidden = editing;
      profileEditButton.setAttribute('aria-expanded', String(editing));
      if (focus) (editing ? profileNameInput : profileEditButton).focus();
    }

    function discardProfileEdits() {
      applyProfile(savedProfile);
      setProfileEditing(false, false);
      profileStatus.textContent = '';
    }

    profileShortcut.addEventListener('click', event => {
      event.stopPropagation();
      if (profileDropdown.hidden) openDropdown();
      else closeDropdown();
    });

    document.addEventListener('click', event => {
      if (!profileMenuWrap.contains(event.target)) closeDropdown();
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !profileDropdown.hidden) {
        closeDropdown();
        profileShortcut.focus();
      }
    });

    authModeToggle.addEventListener('click', () => setAuthMode(!isCreateMode));

    authForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!auth) return;
      const email = authEmailInput.value.trim();
      const password = authPasswordInput.value;
      const displayName = authDisplayNameInput.value.trim();
      if (!email || !password) return;

      if (getTurnstileKey() && !captchaToken) {
        authStatus.textContent = 'Please complete the captcha check.';
        return;
      }
      authSubmitBtn.disabled = true;
      authStatus.textContent = isCreateMode ? 'Creating account...' : 'Signing in...';
      try {
        if (isCreateMode) {
          await auth.signUp({ email, password, displayName, captchaToken });
        } else {
          await auth.signIn({ email, password, captchaToken });
        }
        authPasswordInput.value = '';
        authStatus.textContent = '';
        syncAuthUI();
      } catch (error) {
        authStatus.textContent = error.message || 'Authentication failed.';
      } finally {
        resetTurnstile();
        authSubmitBtn.disabled = false;
      }
    });

    openProfileTabBtn.addEventListener('click', () => {
      closeDropdown();
      if (onOpenProfileTab) onOpenProfileTab();
    });

    authSignOutBtn.addEventListener('click', async () => {
      if (auth) await auth.signOut();
      closeDropdown();
      discardProfileEdits();
      syncAuthUI();
      if (onSignOut) onSignOut();
    });

    profileEditButton.addEventListener('click', () => {
      profileStatus.textContent = '';
      setProfileEditing(true);
    });
    profileForm.addEventListener('input', updateProfilePreview);
    profileAvatarFile.addEventListener('change', async () => {
      const file = profileAvatarFile.files && profileAvatarFile.files[0];
      if (!file) return;
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        profileStatus.textContent = 'Choose a PNG, JPG, or WebP image.';
        profileAvatarFile.value = '';
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        profileStatus.textContent = 'Choose an image smaller than 5 MB.';
        profileAvatarFile.value = '';
        return;
      }
      try {
        draftAvatarData = await readProfileAvatar(file);
        updateProfilePreview();
        profileStatus.textContent = 'Image ready. Save your profile to keep it.';
      } catch (error) {
        console.error('Failed to process the profile image:', error);
        profileStatus.textContent = error.message || 'Could not process the profile image.';
      } finally {
        profileAvatarFile.value = '';
      }
    });
    profileAvatarRemoveButton.addEventListener('click', () => {
      draftAvatarData = '';
      updateProfilePreview();
      profileStatus.textContent = 'Image removed. Save your profile to keep the change.';
    });
    profileForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!isSignedIn()) {
        profileStatus.textContent = 'Please sign in first.';
        return;
      }
      const profile = {
        displayName: profileNameInput.value.trim(),
        bio: profileBioInput.value.trim(),
        avatarData: draftAvatarData
      };
      if (!profile.displayName) {
        profileStatus.textContent = 'Please enter a display name.';
        profileNameInput.focus();
        return;
      }
      const saveBtn = profileForm.querySelector('.profile-save-button');
      if (saveBtn) saveBtn.disabled = true;
      profileStatus.textContent = 'Saving profile...';
      try {
        const updated = await auth.saveProfile(profile);
        applyProfile(updated);
        syncAuthUI();
        profileStatus.textContent = 'Profile saved to your account.';
        setProfileEditing(false);
      } catch (error) {
        console.error('Failed to save the profile:', error);
        profileStatus.textContent = error.message || 'Could not save your profile.';
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    });

    document.getElementById('profileCancelBtn').onclick = () => {
      if (isProfileDirty() && !window.confirm('Discard your unsaved profile changes?')) return;
      discardProfileEdits();
      profileEditButton.focus();
    };

    document.getElementById('profileResetBtn').onclick = async () => {
      if (!isSignedIn()) return;
      if (isProfileDirty() && !window.confirm('Reset your profile and discard your unsaved changes?')) return;
      try {
        profileAvatarFile.value = '';
        const session = auth.getSession();
        const fallbackName = (session && session.user && session.user.email)
          ? session.user.email.split('@')[0].slice(0, 32)
          : 'Player';
        const updated = await auth.saveProfile({ displayName: fallbackName, bio: '', avatarData: '' });
        applyProfile(updated);
        syncAuthUI();
        profileStatus.textContent = 'Profile reset to its default.';
        setProfileEditing(false);
      } catch (error) {
        console.error('Failed to reset the profile:', error);
        profileStatus.textContent = error.message || 'Could not reset your profile.';
      }
    };

    window.addEventListener('beforeunload', event => {
      if (profileForm.hidden || !isProfileDirty()) return;
      event.preventDefault();
      event.returnValue = '';
    });

    setAuthMode(false);
    syncAuthUI();
    if (auth && auth.getSession()) {
      auth.fetchProfile().then(syncAuthUI).catch(() => {});
    }

    return {
      isSignedIn,
      openDropdown,
      closeDropdown,
      prepareProfileExit: () => {
        if (profileForm.hidden) return true;
        if (isProfileDirty() && !window.confirm('Discard your unsaved profile changes and leave this page?')) return false;
        discardProfileEdits();
        return true;
      }
    };
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.initProfile = initProfile;
})(window);

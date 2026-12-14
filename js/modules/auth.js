(function (global) {
  const AUTH_CONFIG = {
    provider: 'supabase',
    supabaseUrl: 'https://dopzjlfdtykcsjvkulaj.supabase.co',
    supabaseAnonKey: 'sb_publishable_OHSAB48yQgLLQEIs8HCPJg_qk5SO8Uz',
    turnstileSiteKey: '0x4AAAAAAGvVE9z-drbZRTYk',
    firebaseApiKey: ''
  };

  const SESSION_KEY = 'movlyAuthSession';
  const listeners = new Set();

  function getStoredSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.accessToken && parsed.user ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function setStoredSession(session) {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
    listeners.forEach(cb => {
      try { cb(session); } catch (e) {}
    });
  }

  function isConfigured() {
    if (AUTH_CONFIG.provider === 'firebase') {
      return Boolean(AUTH_CONFIG.firebaseApiKey.trim());
    }
    return Boolean(AUTH_CONFIG.supabaseUrl.trim() && AUTH_CONFIG.supabaseAnonKey.trim());
  }

  function ensureConfigured() {
    if (!isConfigured()) {
      throw new Error('Add your Supabase API key in js/modules/auth.js to enable accounts.');
    }
  }

  function supabaseBase() {
    return AUTH_CONFIG.supabaseUrl.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  }

  function supabaseHeaders(accessToken) {
    const key = AUTH_CONFIG.supabaseAnonKey.trim();
    const headers = {
      'Content-Type': 'application/json',
      apikey: key
    };
    if (accessToken) {
      headers.Authorization = 'Bearer ' + accessToken;
    } else if (!key.startsWith('sb_publishable_')) {
      headers.Authorization = 'Bearer ' + key;
    }
    return headers;
  }

  async function parseJsonSafe(res) {
    try { return await res.json(); } catch (e) { return null; }
  }

  function extractError(data, fallback) {
    if (!data) return fallback;
    return data.error_description || data.msg || data.message || (data.error && data.error.message) || fallback;
  }

  async function refreshSession() {
    const session = getStoredSession();
    if (!session || !session.refreshToken || !isConfigured() || session.provider !== 'supabase') {
      return null;
    }
    const res = await fetch(supabaseBase() + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: supabaseHeaders(),
      body: JSON.stringify({ refresh_token: session.refreshToken })
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !data.access_token) {
      setStoredSession(null);
      return null;
    }
    const nextSession = {
      ...session,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || session.refreshToken
    };
    setStoredSession(nextSession);
    return nextSession;
  }

  async function signUp({ email, password, displayName, captchaToken }) {
    ensureConfigured();
    const cleanEmail = String(email || '').trim();
    const cleanName = String(displayName || '').trim() || cleanEmail.split('@')[0] || 'Player';

    if (AUTH_CONFIG.provider === 'firebase') {
      const key = AUTH_CONFIG.firebaseApiKey.trim();
      const res = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password, returnSecureToken: true })
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(extractError(data, 'Could not create account.'));
      await fetch('https://identitytoolkit.googleapis.com/v1/accounts:update?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: data.idToken, displayName: cleanName, returnSecureToken: false })
      });
      const session = {
        provider: 'firebase',
        accessToken: data.idToken,
        refreshToken: data.refreshToken || '',
        user: { id: data.localId, email: data.email || cleanEmail, displayName: cleanName, bio: '', avatarData: '' }
      };
      setStoredSession(session);
      return session;
    }

    const payload = {
      email: cleanEmail,
      password,
      data: { display_name: cleanName }
    };
    if (captchaToken) payload.gotrue_meta_security = { captcha_token: captchaToken };

    const res = await fetch(supabaseBase() + '/auth/v1/signup', {
      method: 'POST',
      headers: supabaseHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(extractError(data, 'Could not create account.'));
    if (!data || !data.access_token) {
      throw new Error('Account created! Check your email to confirm your address, then sign in.');
    }
    const user = data.user || {};
    const session = {
      provider: 'supabase',
      accessToken: data.access_token,
      refreshToken: data.refresh_token || '',
      user: {
        id: user.id || '',
        email: user.email || cleanEmail,
        displayName: cleanName,
        bio: '',
        avatarData: ''
      }
    };
    setStoredSession(session);
    return session;
  }

  async function signIn({ email, password, captchaToken }) {
    ensureConfigured();
    const cleanEmail = String(email || '').trim();

    if (AUTH_CONFIG.provider === 'firebase') {
      const key = AUTH_CONFIG.firebaseApiKey.trim();
      const res = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password, returnSecureToken: true })
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(extractError(data, 'Invalid email or password.'));
      const session = {
        provider: 'firebase',
        accessToken: data.idToken,
        refreshToken: data.refreshToken || '',
        user: {
          id: data.localId,
          email: data.email || cleanEmail,
          displayName: data.displayName || cleanEmail.split('@')[0] || 'Player',
          bio: '',
          avatarData: ''
        }
      };
      setStoredSession(session);
      return session;
    }

    const payload = { email: cleanEmail, password };
    if (captchaToken) payload.gotrue_meta_security = { captcha_token: captchaToken };

    const res = await fetch(supabaseBase() + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: supabaseHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !data.access_token) {
      throw new Error(extractError(data, 'Invalid email or password.'));
    }
    const user = data.user || {};
    const meta = user.user_metadata || {};
    const session = {
      provider: 'supabase',
      accessToken: data.access_token,
      refreshToken: data.refresh_token || '',
      user: {
        id: user.id || '',
        email: user.email || cleanEmail,
        displayName: meta.display_name || cleanEmail.split('@')[0] || 'Player',
        bio: '',
        avatarData: ''
      }
    };
    setStoredSession(session);
    try {
      await fetchProfile();
    } catch (e) {}
    return getStoredSession();
  }

  async function fetchProfile() {
    let session = getStoredSession();
    if (!session) return null;
    if (!isConfigured() || session.provider !== 'supabase') return session.user;

    const url = supabaseBase() + '/rest/v1/profiles?id=eq.' + encodeURIComponent(session.user.id) + '&select=display_name,bio,avatar_data';
    let res = await fetch(url, { headers: supabaseHeaders(session.accessToken) });
    if (res.status === 401) {
      session = await refreshSession();
      if (!session) return null;
      res = await fetch(url, { headers: supabaseHeaders(session.accessToken) });
    }
    if (!res.ok) return session.user;
    const rows = await parseJsonSafe(res);
    if (Array.isArray(rows) && rows[0]) {
      const row = rows[0];
      session.user = {
        ...session.user,
        displayName: row.display_name || session.user.displayName,
        bio: row.bio || '',
        avatarData: row.avatar_data || ''
      };
      setStoredSession(session);
    }
    return session.user;
  }

  async function saveProfile({ displayName, bio, avatarData }) {
    let session = getStoredSession();
    if (!session) throw new Error('Please sign in first.');
    ensureConfigured();

    const cleanName = String(displayName || '').trim().slice(0, 32);
    const cleanBio = String(bio || '').trim().slice(0, 160);
    const cleanAvatar = String(avatarData || '');

    if (session.provider === 'firebase') {
      const key = AUTH_CONFIG.firebaseApiKey.trim();
      const res = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:update?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: session.accessToken, displayName: cleanName, returnSecureToken: true })
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(extractError(data, 'Could not update profile.'));
      session.accessToken = data.idToken || session.accessToken;
      session.user = { ...session.user, displayName: cleanName, bio: cleanBio, avatarData: cleanAvatar };
      setStoredSession(session);
      return session.user;
    }

    const doSave = token => fetch(supabaseBase() + '/rest/v1/profiles?on_conflict=id', {
      method: 'POST',
      headers: {
        ...supabaseHeaders(token),
        Prefer: 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify({
        id: session.user.id,
        email: session.user.email,
        display_name: cleanName,
        bio: cleanBio,
        avatar_data: cleanAvatar,
        updated_at: new Date().toISOString()
      })
    });

    let res = await doSave(session.accessToken);
    if (res.status === 401) {
      session = await refreshSession();
      if (!session) throw new Error('Your session expired. Please sign in again.');
      res = await doSave(session.accessToken);
    }
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(extractError(data, 'Could not save profile to your account.'));
    session.user = { ...session.user, displayName: cleanName, bio: cleanBio, avatarData: cleanAvatar };
    setStoredSession(session);
    return session.user;
  }

  async function signOut() {
    const session = getStoredSession();
    if (session && isConfigured() && session.provider === 'supabase') {
      try {
        await fetch(supabaseBase() + '/auth/v1/logout', {
          method: 'POST',
          headers: supabaseHeaders(session.accessToken)
        });
      } catch (e) {}
    }
    setStoredSession(null);
  }

  function onAuthChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.auth = {
    AUTH_CONFIG,
    isConfigured,
    getSession: getStoredSession,
    signUp,
    signIn,
    signOut,
    fetchProfile,
    saveProfile,
    onAuthChange
  };
})(window);

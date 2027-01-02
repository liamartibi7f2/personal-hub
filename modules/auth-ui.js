/* ============================================================
   HUB.OS — modules/auth-ui.js
   Cyberpunk Authentication UI — Firebase login/register,
   1-hour inactivity auto-logout, admin badge detection.
   ============================================================ */
(function () {
  'use strict';

  // ── Config ──
  const ADMIN_EMAIL   = 'admin@hubos.com'; // Change this later
  const INACTIVITY_MS = 60 * 60 * 1000;     // 1 hour
  let _inactivityTimer = null;
  let _authModalEl    = null;
  let _currentUser    = null;
  let _authMode = 'login';
  let _authBusy = false;

  // ── Initialise on DOM ready ──
  document.addEventListener('DOMContentLoaded', function () {
    // Local study mode still works if the external auth SDK couldn't load.
    if (typeof firebase === 'undefined' || typeof firebase.auth !== 'function') return;
    _buildModal();
    _injectLoginButton();
    _injectPasswordSettings();
    _updateSidebarStatus();
    _startInactivityWatch();
    _listenAuthChanges();
  });

  // ── Build the auth modal and append to body ──
  function _buildModal() {
    var div = document.createElement('div');
    div.id = 'auth-modal';
    div.className = 'cyber-auth-overlay';
    div.innerHTML =
      '<div class="cyber-auth-box glass">' +
        '<button class="cyber-auth-close" id="auth-close" aria-label="Close">✕</button>' +
        '<div class="cyber-auth-header">' +
          '<div class="cyber-auth-lock">' +
            '<svg width="28" height="28" viewBox="0 0 24 24" fill="none">' +
              '<rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.5"/>' +
              '<path d="M8 11V7a4 4 0 018 0v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' +
              '<circle cx="12" cy="16" r="1.5" fill="currentColor"/>' +
            '</svg>' +
          '</div>' +
          '<h3 class="cyber-auth-title">SECURE ACCESS</h3>' +
          '<p class="cyber-auth-sub">Authenticate to enable cloud sync</p>' +
        '</div>' +
        '<form class="cyber-auth-form" id="auth-form" novalidate>' +
          '<div class="cyber-field">' +
            '<input type="email" id="auth-email" class="cyber-input" required spellcheck="false" autocomplete="email">' +
            '<label for="auth-email" class="cyber-label">EMAIL</label>' +
            '<div class="cyber-input-line"></div>' +
          '</div>' +
          '<div class="cyber-field">' +
            '<input type="password" id="auth-password" class="cyber-input" required autocomplete="current-password">' +
            '<label for="auth-password" class="cyber-label">PASSWORD</label>' +
            '<div class="cyber-input-line"></div>' +
          '</div>' +
          '<div class="cyber-field" id="auth-confirm-field" hidden>' +
            '<input type="password" id="auth-confirm-password" class="cyber-input" autocomplete="new-password">' +
            '<label for="auth-confirm-password" class="cyber-label">CONFIRM PASSWORD</label>' +
            '<div class="cyber-input-line"></div>' +
          '</div>' +
          '<div class="cyber-auth-error" id="auth-error" role="status" aria-live="polite"></div>' +
          '<div class="cyber-auth-btns">' +
            '<button type="submit" class="cyber-btn cyber-btn-primary" id="auth-submit">' +
              '<span class="cyber-btn-text">LOGIN</span>' +
              '<span class="cyber-btn-glitch"></span>' +
            '</button>' +
            '<button type="button" class="cyber-btn cyber-btn-secondary" id="auth-toggle-mode">' +
              '<span class="cyber-btn-text">CREATE ACCOUNT</span>' +
            '</button>' +
          '</div>' +
          '<button type="button" class="cyber-btn cyber-btn-secondary" id="auth-reset">Forgot password?</button>' +
          '<div class="cyber-auth-divider" id="auth-divider">' +
            '<span class="cyber-auth-divider-line"></span>' +
            '<span class="cyber-auth-divider-text">OR</span>' +
            '<span class="cyber-auth-divider-line"></span>' +
          '</div>' +
          '<button type="button" class="cyber-btn cyber-btn-google" id="btn-google-login">' +
            '<svg class="cyber-google-icon" width="18" height="18" viewBox="0 0 48 48" fill="none">' +
              '<path d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" fill="#FFC107"/>' +
              '<path d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" fill="#FF3D00"/>' +
              '<path d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0124 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" fill="#4CAF50"/>' +
              '<path d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 01-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" fill="#1976D2"/>' +
            '</svg>' +
            '<span class="cyber-btn-text">Continue with Google</span>' +
          '</button>' +
        '</form>' +
      '</div>';
    document.body.appendChild(div);
    _authModalEl = div;
    var style = document.createElement('style');
    style.textContent = '#auth-modal [hidden], #hub-password-settings[hidden] { display:none !important; }';
    document.head.appendChild(style);

    // ── Bind modal events ──
    document.getElementById('auth-close').addEventListener('click', _closeModal);
    div.addEventListener('click', function (e) {
      if (e.target === div) _closeModal();
    });
    document.getElementById('auth-form').addEventListener('submit', _handleSubmit);
    document.getElementById('auth-toggle-mode').addEventListener('click', _toggleMode);
    document.getElementById('auth-reset').addEventListener('click', _handleReset);
    document.getElementById('btn-google-login').addEventListener('click', _handleGoogleLogin);
  }

  // ── Inject login button into sidebar-footer ──
  function _injectLoginButton() {
    var footer = document.querySelector('.sidebar-footer');
    if (!footer) return;

    var btn = document.createElement('button');
    btn.id = 'btn-auth-login';
    btn.className = 'cyber-login-btn';
    btn.setAttribute('title', 'Cloud Login');
    btn.setAttribute('aria-label', 'Cloud Login');
    btn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" class="cyber-login-icon">' +
        '<path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M13 12H3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (_currentUser) {
        _logout();
      } else {
        _openModal();
      }
    });

    // Insert before the theme toggle
    var themeBtn = document.getElementById('btn-theme-toggle');
    if (themeBtn) {
      footer.insertBefore(btn, themeBtn);
    } else {
      footer.appendChild(btn);
    }

    // Also inject a mobile-friendly badge into nav-list
    _injectMobileAuthBadge();
  }

  function _injectMobileAuthBadge() {
    var navList = document.getElementById('nav-list');
    if (!navList) return;

    var btn = document.createElement('button');
    btn.id = 'btn-auth-login-mobile';
    btn.className = 'cyber-login-btn-mobile nav-item';
    btn.setAttribute('title', 'Cloud Login');
    btn.setAttribute('aria-label', 'Cloud Login');
    btn.innerHTML =
      '<span class="nav-icon">' +
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none">' +
          '<path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M13 12H3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg>' +
      '</span>' +
      '<span>Cloud</span>';
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (_currentUser) {
        _logout();
      } else {
        _openModal();
      }
    });

    // Insert before the settings btn (which is the last child)
    var settingsBtn = document.getElementById('btn-backup-open');
    if (settingsBtn) {
      navList.insertBefore(btn, settingsBtn);
    } else {
      navList.appendChild(btn);
    }
  }

  // ── Modal open / close ──
  function _el(id) { return document.getElementById(id); }
  function _hasProvider(user, id) {
    return !!(user && Array.isArray(user.providerData) && user.providerData.some(function (p) { return p.providerId === id; }));
  }
  function _canLink(user) {
    return !!(user && user.email && user.emailVerified && _hasProvider(user, 'google.com') && !_hasProvider(user, 'password'));
  }
  function _injectPasswordSettings() {
    var body = document.querySelector('#backup-overlay .backup-modal-body');
    if (!body) return;
    var section = document.createElement('div');
    section.id = 'hub-password-settings';
    section.className = 'backup-section';
    section.hidden = true;
    section.innerHTML = '<h4 class="backup-section-title">Account security</h4>' +
      '<p class="backup-section-desc">Use the same Hub OS account with Google or a separate Hub OS password. No new account is created.</p>' +
      '<button type="button" class="backup-action-btn" id="hub-set-password">Set Hub OS password</button>';
    body.insertBefore(section, body.firstChild);
    _el('hub-set-password').addEventListener('click', function () {
      var user = firebase.auth().currentUser;
      if (!_canLink(user)) return;
      var close = _el('btn-backup-close');
      if (close) close.click();
      _openModal('link');
    });
    _refreshPasswordSettings(firebase.auth().currentUser);
  }
  function _refreshPasswordSettings(user) {
    var section = _el('hub-password-settings');
    if (section) section.hidden = !_canLink(user);
  }
  function _setMode(mode) {
    _authMode = mode;
    var link = mode === 'link';
    var register = mode === 'register';
    var email = _el('auth-email');
    var password = _el('auth-password');
    email.readOnly = link;
    password.autocomplete = link || register ? 'new-password' : 'current-password';
    _el('auth-confirm-field').hidden = !link;
    _el('auth-confirm-password').value = '';
    _el('auth-toggle-mode').hidden = link;
    _el('auth-reset').hidden = register || link;
    _el('auth-divider').hidden = link;
    _el('btn-google-login').hidden = link;
    _el('auth-submit').querySelector('.cyber-btn-text').textContent =
      link ? 'LINK PASSWORD' : register ? 'REGISTER' : 'LOGIN';
    _el('auth-toggle-mode').querySelector('.cyber-btn-text').textContent =
      register ? 'ALREADY HAVE AN ACCOUNT' : 'CREATE ACCOUNT';
    _authModalEl.querySelector('.cyber-auth-title').textContent = link ? 'SET HUB OS PASSWORD' : 'SECURE ACCESS';
    _authModalEl.querySelector('.cyber-auth-sub').textContent = link
      ? 'Create a separate Hub OS password for this verified Google account. Google sign-in remains available.'
      : 'Authenticate to enable cloud sync';
    _el('auth-error').textContent = '';
  }
  function _setBusy(busy, action) {
    _authBusy = busy;
    ['auth-submit','auth-toggle-mode','auth-reset','btn-google-login','auth-email','auth-password','auth-confirm-password'].forEach(function (id) {
      _el(id).disabled = busy;
    });
    _el('auth-submit').querySelector('.cyber-btn-text').textContent = busy && action === 'submit'
      ? 'AUTHENTICATING...' : _authMode === 'link' ? 'LINK PASSWORD' : _authMode === 'register' ? 'REGISTER' : 'LOGIN';
    _el('btn-google-login').querySelector('.cyber-btn-text').textContent = busy && action === 'google'
      ? 'CONNECTING...' : 'Continue with Google';
  }
  function _openModal(mode) {
    if (!_authModalEl || _authBusy) return;
    var link = mode === 'link';
    var user = firebase.auth().currentUser;
    if (link && !_canLink(user)) return;
    _setMode(link ? 'link' : 'login');
    _el('auth-email').value = link ? user.email : '';
    _el('auth-password').value = '';
    _setBusy(false);
    _authModalEl.classList.add('cyber-auth-overlay--visible');
    setTimeout(function () { _el(link ? 'auth-password' : 'auth-email').focus(); }, 200);
  }
  function _closeModal() {
    if (!_authModalEl || _authBusy) return;
    _authModalEl.classList.remove('cyber-auth-overlay--visible');
    _el('auth-password').value = '';
    _el('auth-confirm-password').value = '';
  }
  function _toggleMode() {
    if (_authBusy || _authMode === 'link') return;
    _setMode(_authMode === 'register' ? 'login' : 'register');
    _el('auth-password').value = '';
  }
  function _errorMessage(err) {
    switch (err && err.code) {
      case 'auth/invalid-email': return 'Enter a valid email address.';
      case 'auth/operation-not-allowed': return 'Email/password sign-in is disabled in Firebase. The project owner needs to enable it.';
      case 'auth/invalid-login-credentials':
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found': return 'Email or password is incorrect. If you use Google, sign in with Google, then use Settings > Set Hub OS password. Otherwise use Forgot password.';
      case 'auth/email-already-in-use':
      case 'auth/credential-already-in-use':
      case 'auth/account-exists-with-different-credential': return 'This sign-in method is already associated with an account. Use the original login method; accounts were not merged.';
      case 'auth/provider-already-linked': return 'A password is already linked. Use Forgot password to reset it.';
      case 'auth/weak-password': return 'Choose a stronger password that meets the configured password policy.';
      case 'auth/too-many-requests': return 'Too many attempts. Wait before trying again.';
      case 'auth/network-request-failed': return 'Connection failed. Check your internet and retry.';
      case 'auth/popup-blocked': return 'Allow the Google sign-in popup and try again.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request': return 'Google verification cancelled. No password was changed.';
      case 'auth/user-mismatch':
      case 'auth/requires-recent-login': return 'Verify the same Google account again before linking a password.';
      default: return 'Authentication failed. Try again or use your original sign-in method.';
    }
  }
  function _validEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
  async function _handleSubmit(e) {
    e.preventDefault();
    if (_authBusy) return;
    var email = _el('auth-email').value.trim();
    var password = _el('auth-password').value;
    var errorEl = _el('auth-error');
    errorEl.textContent = '';
    if (!_validEmail(email)) { errorEl.textContent = 'Enter a valid email address.'; return; }
    if (!password) { errorEl.textContent = 'Enter your password.'; return; }
    if (_authMode !== 'login' && password.length < 6) {
      errorEl.textContent = 'Password must be at least 6 characters.'; return;
    }
    if (_authMode === 'link' && password !== _el('auth-confirm-password').value) {
      errorEl.textContent = 'Passwords do not match.'; return;
    }
    var mode = _authMode;
    _setBusy(true, 'submit');
    try {
      var auth = firebase.auth();
      if (mode === 'link') {
        var user = auth.currentUser;
        if (!_canLink(user) || user.email !== email) throw { code: 'auth/user-mismatch' };
        var uid = user.uid;
        // Verify ownership first; never create a new UID or merge accounts.
        await user.reauthenticateWithPopup(new firebase.auth.GoogleAuthProvider());
        if (auth.currentUser && auth.currentUser.uid === uid && _canLink(auth.currentUser)) {
          await auth.currentUser.linkWithCredential(firebase.auth.EmailAuthProvider.credential(user.email, password));
        } else {
          throw { code: 'auth/user-mismatch' };
        }
        _refreshPasswordSettings(auth.currentUser);
        _el('auth-password').value = '';
        _el('auth-confirm-password').value = '';
        errorEl.textContent = 'Password linked. You can still sign in with Google.';
        return;
      }
      if (mode === 'register') await auth.createUserWithEmailAndPassword(email, password);
      else await auth.signInWithEmailAndPassword(email, password);
      try { localStorage.removeItem('hub_notes'); } catch (_) {}
      window.location.reload();
    } catch (err) {
      errorEl.textContent = _errorMessage(err);
    } finally {
      _setBusy(false);
    }
  }
  async function _handleReset() {
    if (_authBusy || _authMode !== 'login') return;
    var email = _el('auth-email').value.trim();
    var errorEl = _el('auth-error');
    if (!_validEmail(email)) { errorEl.textContent = 'Enter your email address first.'; return; }
    _setBusy(true, 'reset');
    try {
      await firebase.auth().sendPasswordResetEmail(email);
      errorEl.textContent = 'If a password account exists, check your email for a reset link. Google users can set a Hub OS password after signing in.';
    } catch (err) {
      errorEl.textContent = err && err.code === 'auth/user-not-found'
        ? 'If a password account exists, check your email for a reset link.'
        : _errorMessage(err);
    } finally {
      _setBusy(false);
    }
  }
  async function _handleGoogleLogin() {
    if (_authBusy || _authMode === 'link') return;
    var errorEl = _el('auth-error');
    errorEl.textContent = '';
    _setBusy(true, 'google');
    try {
      await HubDB.loginWithGoogle();
      try { localStorage.removeItem('hub_notes'); } catch (_) {}
      window.location.reload();
    } catch (err) {
      if (err && err.code !== 'auth/popup-closed-by-user') errorEl.textContent = _errorMessage(err);
    } finally {
      _setBusy(false);
    }
  }

  // ── Logout ──
  function _logout() {
    // 0) IMMEDIATELY reset Load Guard on all data modules before signOut.
    //    This prevents any pending auto-save timer from writing stale or
    //    empty data to Firestore during the logout process.
    _resetAllModulesOnLogout();

    // 1) Clear all local Hub caches so no stale data remains visible
    try { localStorage.removeItem('hub_notes'); } catch (_) {}
    try { localStorage.removeItem('hub_flashcards'); } catch (_) {}
    try { localStorage.removeItem('quiz_decks'); } catch (_) {}
    try { localStorage.removeItem('hub_quiz_scores'); } catch (_) {}
    try { localStorage.removeItem('hub_focus_data'); } catch (_) {}
    try { localStorage.removeItem('hub_focus_playlist'); } catch (_) {}
    try { localStorage.removeItem('flashcard_data'); } catch (_) {}
    try { localStorage.removeItem('hub_flashcard_reviewed'); } catch (_) {}
    try { localStorage.removeItem('pomodoro_state'); } catch (_) {}
    try { localStorage.removeItem('hub_pomodoro_data'); } catch (_) {}
    try { localStorage.removeItem('hub_pomodoro_settings'); } catch (_) {}
    try { localStorage.removeItem('hub_pomodoro_sessions'); } catch (_) {}
    try { localStorage.removeItem('hub_pomodoro_ref'); } catch (_) {}
    try { localStorage.removeItem('hub_pomodoro_stats'); } catch (_) {}
    // CashFlow data — legacy keys (pre-account-scoping)
    try { localStorage.removeItem('hub_cashflow'); } catch (_) {}
    try { localStorage.removeItem('hubos_networth_offset'); } catch (_) {}
    try { localStorage.removeItem('hubos_savings_balance'); } catch (_) {}
    // CashFlow data — account-scoped keys (old pattern)
    var _logoutUser = window.HubAuth && window.HubAuth.getCurrentUser ? window.HubAuth.getCurrentUser() : 'admin';
    try { localStorage.removeItem('hub_cf_' + _logoutUser + '_cashflow'); } catch (_) {}
    try { localStorage.removeItem('hub_cf_' + _logoutUser + '_networth_offset'); } catch (_) {}
    try { localStorage.removeItem('hub_cf_' + _logoutUser + '_savings_balance'); } catch (_) {}
    try { localStorage.removeItem('hubos_active_user'); } catch (_) {}
    // CashFlow data — cloud-first fallback keys (HubDB)
    try { localStorage.removeItem('hub_cf_cloud_data'); } catch (_) {}
    try { localStorage.removeItem('hub_cf_cloud_offset'); } catch (_) {}
    try { localStorage.removeItem('hub_cf_cloud_savings'); } catch (_) {}

    // 2) Sign out of Firebase — await the promise, THEN reload
    //    This prevents the race where the page reloads while auth
    //    is still in a half-signed-out state.
    firebase.auth().signOut()
      .then(function () {
        window.location.reload();
      })
      .catch(function (err) {
        console.warn('[AuthUI] signOut error:', err.message);
        // Even if signOut fails, force a reload to reset state
        window.location.reload();
      });
  }

  /**
   * Safely reset all module Load Guards on logout so no ghost saves
   * can fire during the Firebase signOut → page reload window.
   */
  function _resetAllModulesOnLogout() {
    // Notes module — has the Load Guard (_isNotesDataLoaded)
    if (typeof notesModule !== 'undefined' && typeof notesModule.clearData === 'function') {
      notesModule.clearData();
    }
    // CashFlow module — purge sensitive financial DOM data immediately
    if (typeof cashflowModule !== 'undefined' && typeof cashflowModule.purgeUI === 'function') {
      cashflowModule.purgeUI();
    }
  }

  // ── Set hubos_active_user after successful login ──
  function _setCurrentUserKey() {
    if (!_currentUser) return;
    var username = _currentUser.email || 'admin';
    try {
      localStorage.setItem('hubos_active_user', username.toLowerCase().trim());
    } catch (_) {}
  }

  /**
   * Re-initialize CashFlow module so the DOM is hydrated
   * with the newly scoped account data after login.
   */
  function _reinitCashFlowIfNeeded() {
    if (typeof cashflowModule !== 'undefined' && typeof cashflowModule.reinit === 'function') {
      cashflowModule.reinit();
    }
  }

  // ── Listen to Firebase auth state ──
  function _listenAuthChanges() {
    firebase.auth().onAuthStateChanged(function (user) {
      _currentUser = user;
      _refreshPasswordSettings(user);
      _updateSidebarStatus();

      var loginBtn    = document.getElementById('btn-auth-login');
      var mobileBtn   = document.getElementById('btn-auth-login-mobile');

      if (user) {
        var isAdmin = user.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
        var label   = isAdmin ? 'ADMIN' : (user.email || 'CLOUD');
        var tooltip = 'Logged in as ' + user.email + (isAdmin ? ' [SYSTEM ADMIN]' : '');

        if (loginBtn) {
          loginBtn.setAttribute('title', tooltip);
          loginBtn.innerHTML =
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" class="cyber-login-icon">' +
              '<path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
              '<circle cx="12" cy="7" r="4" stroke="currentColor" stroke-width="2"/>' +
            '</svg>' +
            '<span class="cyber-login-label">' + label + '</span>';
          loginBtn.classList.add('cyber-login-btn--active');
          if (isAdmin) loginBtn.classList.add('cyber-login-btn--admin');
          else loginBtn.classList.remove('cyber-login-btn--admin');
        }
        if (mobileBtn) {
          mobileBtn.setAttribute('title', tooltip);
          mobileBtn.innerHTML =
            '<span class="nav-icon">' +
              '<svg width="20" height="20" viewBox="0 0 24 24" fill="none">' +
                '<path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
                '<circle cx="12" cy="7" r="4" stroke="currentColor" stroke-width="2"/>' +
              '</svg>' +
            '</span>' +
            '<span>' + label + '</span>';
          mobileBtn.classList.add('cyber-login-btn--active');
        }

        // Show admin badge if applicable
        _toggleAdminBadge(isAdmin);
        _resetInactivityTimer();

        // ── Account scoping: persist username + re-init modules ──
        _setCurrentUserKey();
        _reinitCashFlowIfNeeded();

        // ── Refresh dashboard stats from Firestore ──
        if (typeof dashboardModule !== 'undefined' && dashboardModule.refreshFromCloud) {
          dashboardModule.refreshFromCloud(user.uid);
        }

      } else {
        // Reset dashboard to empty state on logout
        if (typeof dashboardModule !== 'undefined' && dashboardModule.refreshFromCloud) {
          dashboardModule.refreshFromCloud(null);
        }

        // Restore default login button
        if (loginBtn) {
          loginBtn.setAttribute('title', 'Cloud Login');
          loginBtn.innerHTML =
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" class="cyber-login-icon">' +
              '<path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M13 12H3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
            '</svg>';
          loginBtn.classList.remove('cyber-login-btn--active', 'cyber-login-btn--admin');
        }
        if (mobileBtn) {
          mobileBtn.innerHTML =
            '<span class="nav-icon">' +
              '<svg width="20" height="20" viewBox="0 0 24 24" fill="none">' +
                '<path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M13 12H3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
              '</svg>' +
            '</span>' +
            '<span>Cloud</span>';
          mobileBtn.classList.remove('cyber-login-btn--active');
        }

        _toggleAdminBadge(false);
        _clearInactivityTimer();
      }
    });
  }

  // ── Admin badge ──
  function _toggleAdminBadge(show) {
    var existing = document.getElementById('cyber-admin-badge');
    if (show && !existing) {
      var badge = document.createElement('div');
      badge.id = 'cyber-admin-badge';
      badge.className = 'cyber-admin-badge';
      badge.innerHTML =
        '<span class="cyber-admin-badge-dot"></span>' +
        '<span class="cyber-admin-badge-text">[SYSTEM ADMIN] ACCESS GRANTED</span>';
      // Insert at the bottom of the sidebar, above the footer
      var sidebar = document.getElementById('sidebar');
      var footer  = document.querySelector('.sidebar-footer');
      if (sidebar && footer) {
        sidebar.insertBefore(badge, footer);
      }
    } else if (!show && existing) {
      existing.remove();
    }
  }

  // ── Update sidebar status dot + label ──
  function _updateSidebarStatus() {
    var label = document.querySelector('.status-label');
    var dot   = document.querySelector('.status-dot');
    if (!label || !dot) return;

    var isAuthed = !!(firebase.auth().currentUser);

    // Dot colour
    dot.classList.remove('status-dot--online', 'status-dot--offline');
    dot.classList.add(isAuthed ? 'status-dot--online' : 'status-dot--offline');

    // Label
    label.textContent = isAuthed ? 'Cloud Sync' : 'Offline';

    // Status-indicator container
    var indicator = label.closest('.status-indicator');
    if (indicator) {
      indicator.classList.toggle('status-indicator--auth', isAuthed);
      indicator.setAttribute('title', isAuthed ? 'Authenticated' : 'Offline');
    }
  }

  // ── Inactivity Watch ──
  function _startInactivityWatch() {
    var events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    function onActivity() {
      if (_currentUser) _resetInactivityTimer();
    }
    events.forEach(function (evt) {
      document.addEventListener(evt, onActivity, { passive: true });
    });
  }

  function _resetInactivityTimer() {
    _clearInactivityTimer();
    _inactivityTimer = setTimeout(function () {
      if (_currentUser) {
        _logout();
      }
    }, INACTIVITY_MS);
  }

  function _clearInactivityTimer() {
    if (_inactivityTimer) {
      clearTimeout(_inactivityTimer);
      _inactivityTimer = null;
    }
  }

  // ── Expose a minimal API for other modules ──
  window.HubAuth = {
    isLoggedIn:     function () { return !!_currentUser; },
    getUser:        function () { return _currentUser; },
    getCurrentUser: function () {
      // Case-insensitive: always lowercase + trimmed
      try {
        var raw = localStorage.getItem('hubos_active_user') || (_currentUser && _currentUser.email ? _currentUser.email : 'admin');
        return String(raw).toLowerCase().trim();
      } catch (_) {
        return 'admin';
      }
    },
    logout:     _logout,
    openModal:  _openModal
  };

})();

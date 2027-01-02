/* ============================================================
   HUB.OS — database.js
   Firebase Firestore adapter with localStorage fallback.
   Uses the Adapter Pattern: UI modules call HubDB.* and never
   touch Firebase or localStorage directly.
   ============================================================ */

const HubDB = (function () {
  'use strict';

  const firebaseConfig = {
    apiKey: 'AIzaSyA-OzyenFKXldv5p5WxFAIJ6dM4ZVucrGU',
    authDomain: 'financial-performaces.firebaseapp.com',
    projectId: 'financial-performaces',
    storageBucket: 'financial-performaces.firebasestorage.app',
    messagingSenderId: '383668604427',
    appId: '1:383668604427:web:b20664ddd1d8f63522c10e',
    measurementId: 'G-MC56TNVCZ3'
  };

  // ── Private state ──
  const LOCAL_KEY = 'hub_notes';
  let _app       = null;
  let _db        = null;
  let _auth      = null;
  let _user      = null;
  let _ready     = false;
  let _initError = null;
  const _authListeners = [];      // onAuthChange subscribers
  let _authFired = false;
  const _tmSubs = [];             // live Time Management subscribers
  let _tmWatch = null;            // { uid, unsub } — Firestore listener of the signed-in account
  const _cfSubs = [];             // live CashFlow subscribers
  let _cfWatch = null;            // { uid, unsubData, unsubMeta }

  // ── Global debounce utility (shared by all modules) ──
  window.HubDebounce = (function () {
    const timers = {};
    return {
      call: function (key, fn, delay) {
        if (timers[key]) clearTimeout(timers[key]);
        timers[key] = setTimeout(function () {
          delete timers[key];
          fn();
        }, delay || 400);
      },
      cancel: function (key) {
        if (timers[key]) {
          clearTimeout(timers[key]);
          delete timers[key];
        }
      },
      flush: function (key) {
        const t = timers[key];
        if (t) { clearTimeout(t); delete timers[key]; }
      }
    };
  })();

  // ── Initialisation ──

  try {
    _app = firebase.initializeApp(firebaseConfig);
    _db  = firebase.firestore(_app);
    _auth = firebase.auth(_app);

    // Modern Firestore persistence via settings.cache (replaces deprecated enableMultiTabIndexedDbPersistence)
    try {
      _db.settings({
        cache: { 'PERSISTENCE': 'MULTI_TAB' }
      });
    } catch (cacheErr) {
      // Older SDK versions throw on unknown settings — persistence falls back to browser default
      if (cacheErr.message && cacheErr.message.indexOf('cache') !== -1) {
        // SDK doesn't support settings.cache yet — try the older enablePersistence as fallback
        _db.enablePersistence({ synchronizeTabs: true }).catch(function (pErr) {
          if (pErr.code !== 'failed-precondition' && pErr.code !== 'unimplemented') {
            console.warn('[HubDB] Persistence error:', pErr);
          }
        });
      }
    }

    // Track auth state — resolve a pending promise on first fire
    _auth._authReady = new Promise(function (resolve) {
      _auth.onAuthStateChanged(function (user) {
        var prevUid = _user ? _user.uid : null;
        _user = user;
        _ready = true;
        if (user && _db) {
          _db.collection('userDirectory').doc(user.uid).set({
            email: user.email || '',
            displayName: user.displayName || '',
            lastLogin: firebase.firestore.FieldValue.serverTimestamp()
          }, { merge: true }).catch(function () {});
        }
        resolve();
        _notifyAuth(prevUid);
      });
    });
  } catch (err) {
    _initError = err;
    console.warn('[HubDB] Firebase init failed, falling back to localStorage:', err.message);
  }

  // ── Auth change notifications ──

  function _notifyAuth(prevUid) {
    var uid = _user ? _user.uid : null;
    var initial = !_authFired;
    _authFired = true;
    _tmRewatch();
    _cfRewatch();
    _authListeners.slice().forEach(function (fn) {
      try { fn({ uid: uid, prevUid: prevUid, initial: initial, loggedIn: !!uid }); }
      catch (e) { console.warn('[HubDB] auth listener failed:', e); }
    });
  }

  /**
   * Subscribe to sign-in / sign-out / account switches.
   * fn({ uid, prevUid, initial, loggedIn }) — uid is null when signed out.
   * If auth has already settled, fn is called once (async) with the current state.
   * @returns {Function} unsubscribe
   */
  function onAuthChange(fn) {
    if (typeof fn !== 'function') return function () {};
    _authListeners.push(fn);
    if (_ready) {
      setTimeout(function () {
        var uid = _user ? _user.uid : null;
        try { fn({ uid: uid, prevUid: uid, initial: true, loggedIn: !!uid }); } catch (_) {}
      }, 0);
    }
    return function () {
      var i = _authListeners.indexOf(fn);
      if (i > -1) _authListeners.splice(i, 1);
    };
  }

  // ── Helpers ──

  /**
   * Wait for Firebase auth to settle before any read/write.
   * If Firebase never initialised, resolves immediately (localStorage path).
   */
  async function _ensureReady() {
    if (!_app) return; // never initialised → localStorage only
    // Don't wait more than 3s for Firebase auth to initialise
    try {
      await Promise.race([
        _auth._authReady,
        new Promise(function (r) { setTimeout(r, 3000); })
      ]);
    } catch (_) {}
  }

  function _isOnline() {
    return _ready && _user && navigator.onLine !== false;
  }

  function _userRef() {
    if (!_isOnline()) return null;
    return _db.collection('users').doc(_user.uid);
  }

  /**
   * Dedicated Firestore reference for the notes subcollection.
   * Uses: users/{userId}/notes_store/data
   * This completely isolates notes data from all other modules
   * (Quiz, Flashcards, Pomodoro, Focus, etc.) so they can never collide.
   */
  function _notesDocRef() {
    if (!_isOnline()) return null;
    return _db.collection('users').doc(_user.uid).collection('notes_store').doc('data');
  }

  // ── Public API ──

  // Timeout helper: rejects after ms if the promise doesn't settle
  function _timeout(ms) {
    return new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error('timeout')); }, ms);
    });
  }

  /**
   * Save notes workspace data.
   * Strictly prioritizes Firestore when logged in and online.
   * Only falls back to localStorage when the user is genuinely
   * not logged in or the browser reports offline.
   * @param {Object} data - The full notes workspace object
   */
  async function saveNotesData(data) {
    await _ensureReady();

    // Logged in + online → Firestore subcollection only. No silent fallback.
    if (_isOnline()) {
      try {
        await Promise.race([
          _notesDocRef()
            .set({ workspace: data })
            .catch(function (err) {
              console.error('[HubDB] Firebase Write Failed:', err);
              throw err;
            }),
          _timeout(2500)
        ]);
        // Also mirror to localStorage so Export All Data captures the latest notes.
        // Without this, the backup file would miss notes saved exclusively to Firestore.
        try {
          localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
        } catch (_) {}
        return; // success — exit early
      } catch (err) {
        // Log detailed error so the user can see Firestore Security Rules issues
        console.error('[HubDB] Firestore set() for notes_store failed:', err.message || err);
        // Do NOT fall through to localStorage — the user expects cloud sync.
        // If we silently save to localStorage here, Browser B will still
        // read empty cloud data and overwrite everything.
        return;
      }
    }

    // Not logged in OR browser says offline → localStorage fallback
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
    } catch (quotaErr) {
      console.error('[HubDB] localStorage quota exceeded');
    }
  }

  /**
   * Load notes workspace data.
   * If logged in and online → Firestore (fallback to localStorage if empty).
   * Otherwise → localStorage.
   * If cloud data is empty (no workspace yet), initializes a proper default
   * structure and persists it back to the cloud so subsequent logins
   * from other browsers don't overwrite with nothing.
   * @returns {Object|null} The parsed notes workspace, or null if none found
   */
  async function loadNotesData() {
    // Fast-path: if browser says offline, skip auth wait + Firestore entirely
    if (navigator.onLine === false) {
      try {
        const raw = localStorage.getItem(LOCAL_KEY);
        if (raw) return JSON.parse(raw);
      } catch (_) {}
      return null;
    }
    await _ensureReady();
    // Try Firestore subcollection first when online (with 2.5s timeout)
    if (_isOnline()) {
      try {
        const doc = await Promise.race([
          _notesDocRef().get(),
          _timeout(2500)
        ]);
        if (doc.exists) {
          const cloudData = doc.data().workspace;
          if (cloudData && cloudData.folders && cloudData.folders.length > 0) {
            // Merge any localStorage changes the user made while offline
            try {
              const localRaw = localStorage.getItem(LOCAL_KEY);
              if (localRaw) {
                _mergeLocalIntoCloud(cloudData, JSON.parse(localRaw));
                // Only save back if local merge actually changed something
                _notesDocRef().set({ workspace: cloudData }).catch(function () {});
              }
            } catch (_) {}
            try { localStorage.removeItem(LOCAL_KEY); } catch (_) {}
            // Mirror to localStorage so "Export All Data" always captures the latest
            // notes workspace, even immediately after a page reload.
            try {
              localStorage.setItem(LOCAL_KEY, JSON.stringify(cloudData));
            } catch (_) {}
            return cloudData;
          }
          // Cloud doc exists but has no workspace yet — return null,
          // NOT a default. The workspace is created only when the user
          // explicitly clicks "Add Folder" / "Add Note" in the UI.
          return null;
        }

        // No user document at all (first login) — return null.
        // NEVER auto-create + auto-save a default workspace.
        return null;
      } catch (err) {
        console.warn('[HubDB] Firestore load failed for notes_store, trying localStorage:', err.message);
      }
    }

    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  // ──────────────────────────────────────────────
  //  IndexedDB Wrapper — local failsafe cache for
  //  high-value mutable data (CashFlow transactions).
  //  Survives browser restores, tab crashes, and
  //  localStorage eviction (5MB cap).
  // ──────────────────────────────────────────────

  const _idb = (function () {
    const DB_NAME    = 'hubos_cache';
    const DB_VERSION = 1;

    /** Open (or create) the database and the "cashflow" store. */
    function _open() {
      return new Promise(function (resolve, reject) {
        if (!window.indexedDB) {
          return reject(new Error('IndexedDB not available'));
        }
        var req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains('cashflow')) {
            db.createObjectStore('cashflow');
          }
          if (!db.objectStoreNames.contains('cashflowMeta')) {
            db.createObjectStore('cashflowMeta');
          }
        };
        req.onsuccess  = function (e) { resolve(e.target.result); };
        req.onerror    = function (e) { reject(e.target.error); };
      });
    }

    var _dbPromise = null;
    function _getDB() {
      if (!_dbPromise) _dbPromise = _open();
      return _dbPromise;
    }

    /**
     * Store a value under the given key (read-write transaction).
     * Returns a promise that resolves when the write commits.
     */
    async function _set(storeName, key, value) {
      try {
        var db = await _getDB();
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).put(value, key);
          tx.oncomplete = function () { resolve(); };
          tx.onerror    = function (e) { reject(e.target.error); };
          tx.onabort    = function (e) { reject(e.target.error); };
        });
      } catch (_) {}
    }

    /**
     * Retrieve a value by key (read-only).
     * Returns the stored value or undefined.
     */
    async function get(storeName, key) {
      try {
        var db = await _getDB();
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(storeName, 'readonly');
          var req = tx.objectStore(storeName).get(key);
          req.onsuccess = function () { resolve(req.result); };
          tx.onerror    = function (e) { reject(e.target.error); };
        });
      } catch (_) { return undefined; }
    }

    /**
     * Delete a key (read-write).
     */
    async function del(storeName, key) {
      try {
        var db = await _getDB();
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).delete(key);
          tx.oncomplete = function () { resolve(); };
          tx.onerror    = function (e) { reject(e.target.error); };
        });
      } catch (_) {}
    }

    return {
      /** Cache CashFlow transaction data to IndexedDB. */
      cacheCFData:     function (data) { return _set('cashflow',     'cf_data', data);  },
      /** Load CashFlow transaction data from IndexedDB cache. */
      loadCFData:      function ()      { return get('cashflow',      'cf_data');        },
      /** Cache CashFlow meta (offset + savings) to IndexedDB. */
      cacheCFMeta:     function (meta)  { return _set('cashflowMeta','cf_meta', meta);  },
      /** Load CashFlow meta from IndexedDB cache. */
      loadCFMeta:      function ()      { return get('cashflowMeta',  'cf_meta');        },
      /** Clear CashFlow cache (used when cloud write succeeds and we want a clean slate). */
      clearCFCache:    function ()      {
        return Promise.all([
          del('cashflow', 'cf_data'),
          del('cashflowMeta', 'cf_meta')
        ]).catch(function () {});
      }
    };
  })();

  // ──────────────────────────────────────────────
  //  CashFlow data (subcollection-based, same pattern as Notes)
  // ──────────────────────────────────────────────

  const CF_LOCAL_KEY       = 'hub_cf_cloud_data';
  const CF_LOCAL_OFFSET    = 'hub_cf_cloud_offset';
  const CF_LOCAL_SAVINGS   = 'hub_cf_cloud_savings';

  function _cfDataDocRefFor(uid) {
    return _db.collection('users').doc(uid).collection('cashflow').doc('data');
  }

  function _cfMetaDocRefFor(uid) {
    return _db.collection('users').doc(uid).collection('cashflow').doc('meta');
  }

  function _cfDataDocRef() {
    if (!_isOnline()) return null;
    return _cfDataDocRefFor(_user.uid);
  }

  function _cfMetaDocRef() {
    if (!_isOnline()) return null;
    return _cfMetaDocRefFor(_user.uid);
  }

  /** Extract CashFlow payload from either Zoom flat schema or legacy wrapped `{ payload }` schema. */
  function _cfExtractData(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (Array.isArray(raw.transactions)) return raw;
    if (raw.payload && typeof raw.payload === 'object' && Array.isArray(raw.payload.transactions)) return raw.payload;
    return null;
  }

  function _cfNormalizeMeta(meta) {
    meta = (meta && typeof meta === 'object') ? meta : {};
    return {
      netWorthOffset: Number(meta.netWorthOffset) || 0,
      savingsBalance: Number(meta.savingsBalance) || 0,
      initBank: Number(meta.initBank) || 0,
      initCash: Number(meta.initCash) || 0,
      budgets: (meta.budgets && typeof meta.budgets === 'object') ? meta.budgets : {},
      budgetPlans: (meta.budgetPlans && typeof meta.budgetPlans === 'object') ? meta.budgetPlans : {},
      dailyLimits: (meta.dailyLimits && typeof meta.dailyLimits === 'object') ? meta.dailyLimits : {}
    };
  }

  /**
   * ═══ DUAL-WRITE: IndexedDB first, THEN Firestore (cloud) ═══
   *
   * Save CashFlow data (transactions + balances).
   * ALWAYS caches to IndexedDB first — this is the write-once,
   * survive-everything failsafe. Then attempts Firestore.
   *
   * @param {Object} data — { transactions: [], balanceSnapshots: [], startingBalance: 0 }
   */
  async function saveCashFlowData(data) {
    // ── STEP 1: IndexedDB cache ALWAYS (survives browser restore, tab crash, offline) ──
    try { await _idb.cacheCFData(data); } catch (_) {}

    // ── STEP 2: localStorage mirror (same legacy key for quick access) ──
    try { localStorage.setItem(CF_LOCAL_KEY, JSON.stringify(data)); } catch (_) {}
    if (data && Array.isArray(data.goals)) {
      try { localStorage.setItem('hub_cf_goals_backup_v1', JSON.stringify(data.goals)); } catch (_) {}
    }

    // ── STEP 3: Firestore (cloud sync — flat schema matching Wallet.OS) ──
    await _ensureReady();
    if (_isOnline()) {
      try {
        var cleanData = JSON.parse(JSON.stringify(data));
        await Promise.race([
          _cfDataDocRef()
            .set(cleanData)
            .catch(function (err) {
              console.error('[HubDB] CashFlow Firestore write failed:', err);
              throw err;
            }),
          _timeout(3000)
        ]);
        // Cloud write validated — IndexedDB is now just a mirror; we're done
        return;
      } catch (err) {
        console.error('[HubDB] CashFlow cloud save failed — data is safe in IndexedDB:', err.message || err);
        return;
      }
    }
  }

  /**
   * ═══ DUAL-WRITE for metadata (netWorthOffset + savingsBalance + initBank + initCash + budgets) ═══
   * Same pattern: IndexedDB first, then Firestore.
   *
   * @param {Object} meta — { netWorthOffset, savingsBalance, initBank, initCash, budgets, budgetPlans, dailyLimits }
   */
  /** Make sure every map-valued meta field exists (older cached copies predate budgetPlans / dailyLimits). */
  function _cfMetaFill(m) {
    if (!m || typeof m !== 'object') return m;
    if (!m.budgets || typeof m.budgets !== 'object') m.budgets = {};
    if (!m.budgetPlans || typeof m.budgetPlans !== 'object') m.budgetPlans = {};
    if (!m.dailyLimits || typeof m.dailyLimits !== 'object') m.dailyLimits = {};
    return m;
  }

  async function saveCashFlowMeta(meta) {
    // ── STEP 1: IndexedDB cache ──
    try { await _idb.cacheCFMeta(meta); } catch (_) {}

    // ── STEP 2: localStorage mirror ──
    try { localStorage.setItem(CF_LOCAL_OFFSET, JSON.stringify(meta)); } catch (_) {}

    // ── STEP 3: Firestore ──
    await _ensureReady();
    if (_isOnline()) {
      try {
        var cleanMeta = JSON.parse(JSON.stringify(_cfNormalizeMeta(meta)));
        await Promise.race([
          _cfMetaDocRef()
            .set(cleanMeta, {
              // mergeFields replaces each listed field WHOLESALE. A plain { merge: true } deep-merges maps,
              // so a deleted budget / month would silently reappear after the next cloud load.
              mergeFields: ['netWorthOffset', 'savingsBalance', 'initBank', 'initCash', 'budgets', 'budgetPlans', 'dailyLimits']
            })
            .catch(function (err) {
              console.error('[HubDB] CashFlow Meta write failed:', err);
              throw err;
            }),
          _timeout(3000)
        ]);
        return;
      } catch (_) { /* IndexedDB already has it */ }
    }
  }

  /**
   * ═══ SAFE LOAD for CashFlow data ═══
   *
   * Priority ladder:
   *   1. Firestore (cloud) — the truth, if reachable
   *   2. IndexedDB — durable local cache (survives tab restore)
   *   3. localStorage — fast fallback for key data
   *
   * CRITICAL RULE: If Firestore fails AND IndexedDB has NO data
   * (first-time login, new device), we return `{ _noCloudData: true }`
   * instead of an empty payload — the consumer (cashflow.js) uses
   * this sentinel to set isOfflineMode and skip all auto-save.
   *
   * @returns {Object|null} — The payload, null if nothing found, or
   *                          { _noCloudData: true } if cloud unreachable
   *                          and no local cache exists.
   */
  async function loadCashFlowData() {
    // STEP 1: Fast offline path — skip auth wait
    if (navigator.onLine === false) {
      try {
        var idbOffline = await _idb.loadCFData();
        if (idbOffline && Array.isArray(idbOffline.transactions)) return idbOffline;
      } catch (_) {}
      // Fall through to localStorage
      try {
        var rawLocalOff = localStorage.getItem(CF_LOCAL_KEY);
        if (rawLocalOff) return JSON.parse(rawLocalOff);
      } catch (_) {}
      // Nothing anywhere — still offline. Let caller decide.
      return null;
    }

    await _ensureReady();

    // STEP 2: Firestore — the source of truth
    if (_isOnline()) {
      try {
        var doc = await Promise.race([
          _cfDataDocRef().get(),
          _timeout(3000)
        ]);
        if (doc && doc.exists) {
          var cloudData = _cfExtractData(doc.data());
          if (cloudData && Array.isArray(cloudData.transactions)) {
            // ═══ CLOUD LOAD SUCCESS: mirror to local caches (Cloud is source of truth) ═══
            try { await _idb.cacheCFData(cloudData); } catch (_) {}
            try { localStorage.setItem(CF_LOCAL_KEY, JSON.stringify(cloudData)); } catch (_) {}
            if (Array.isArray(cloudData.goals)) {
              try { localStorage.setItem('hub_cf_goals_backup_v1', JSON.stringify(cloudData.goals)); } catch (_) {}
            }
            return cloudData;
          }
          // Cloud doc exists but has no valid payload — return null, NOT a fresh default
          return null;
        }
        // Cloud doc doesn't exist → first login. Return null, NOT an auto-created default.
        return null;
      } catch (err) {
        console.warn('[HubDB] CashFlow Cloud load failed:', err.message || err);
        // ═══ FALL THROUGH to IndexedDB ═══
      }
    }

    // STEP 3: IndexedDB fallback (durable, survives tab restore)
    try {
      var idbData = await _idb.loadCFData();
      if (idbData && Array.isArray(idbData.transactions) && idbData.transactions.length > 0) {
        console.log('[HubDB] CashFlow — loaded from IndexedDB cache');
        return idbData;
      }
    } catch (_) {}

    // STEP 4: localStorage fallback
    try {
      var rawLocal = localStorage.getItem(CF_LOCAL_KEY);
      if (rawLocal) {
        var parsed = JSON.parse(rawLocal);
        if (parsed && Array.isArray(parsed.transactions) && parsed.transactions.length > 0) {
          return parsed;
        }
      }
    } catch (_) {}

    // NO DATA FOUND ANYWHERE — return null explicitly.
    // This is the SAFE path: the caller must NOT auto-save empty data.
    return null;
  }

  /**
   * ═══ SAFE LOAD for CashFlow metadata ═══
   *
   * Load netWorthOffset + savingsBalance + initBank + initCash + budgets + budgetPlans + dailyLimits with the same tiered approach:
   * Cloud → IndexedDB → localStorage → defaults.
   *
   * @returns {Object} — { netWorthOffset: 0, savingsBalance: 0, initBank: 0, initCash: 0, budgets: {}, budgetPlans: {}, dailyLimits: {} }
   */
  async function loadCashFlowMeta() {
    var defaults = { netWorthOffset: 0, savingsBalance: 0, initBank: 0, initCash: 0, budgets: {}, budgetPlans: {}, dailyLimits: {} };

    // STEP 1: Offline fast path — check IndexedDB first
    if (navigator.onLine === false) {
      try {
        var idbOffMeta = await _idb.loadCFMeta();
        if (idbOffMeta && typeof idbOffMeta.netWorthOffset !== 'undefined') {
          _cfMetaFill(idbOffMeta);
          return idbOffMeta;
        }
      } catch (_) {}
      try {
        var rawL = localStorage.getItem(CF_LOCAL_OFFSET);
        if (rawL) {
          var parsed = JSON.parse(rawL);
          _cfMetaFill(parsed);
          return parsed;
        }
      } catch (_) {}
      return defaults;
    }

    await _ensureReady();

    // STEP 2: Firestore
    if (_isOnline()) {
      try {
        var doc = await Promise.race([
          _cfMetaDocRef().get(),
          _timeout(3000)
        ]);
        if (doc && doc.exists) {
          var resolved = _cfNormalizeMeta(doc.data());
          try {
            await _idb.cacheCFMeta(resolved);
            localStorage.setItem(CF_LOCAL_OFFSET, JSON.stringify(resolved));
          } catch (_) {}
          return resolved;
        }
        return defaults;
      } catch (err) {
        console.warn('[HubDB] CashFlow Meta load failed:', err.message || err);
      }
    }

    // STEP 3: IndexedDB fallback
    try {
      var idbMeta = await _idb.loadCFMeta();
      if (idbMeta && typeof idbMeta.netWorthOffset !== 'undefined') {
        _cfMetaFill(idbMeta);
        return idbMeta;
      }
    } catch (_) {}

    // STEP 4: localStorage
    try {
      var raw = localStorage.getItem(CF_LOCAL_OFFSET);
      if (raw) {
        var parsed = JSON.parse(raw);
        _cfMetaFill(parsed);
        return parsed;
      }
    } catch (_) {}
    return defaults;
  }

  function _cfStopWatch() {
    if (_cfWatch) {
      try { if (_cfWatch.unsubData) _cfWatch.unsubData(); } catch (_) {}
      try { if (_cfWatch.unsubMeta) _cfWatch.unsubMeta(); } catch (_) {}
    }
    _cfWatch = null;
  }

  /** (Re)attach live Firestore listeners for CashFlow (data + meta) on the signed-in account. */
  function _cfRewatch() {
    var uid = _user ? _user.uid : null;
    if (!uid || !_cfSubs.length || !_db) {
      _cfStopWatch();
      return;
    }
    if (_cfWatch && _cfWatch.uid === uid) return;
    _cfStopWatch();
    var unsubData = _cfDataDocRefFor(uid).onSnapshot(function (snap) {
      if (!snap.exists || (snap.metadata && snap.metadata.hasPendingWrites)) return;
      var d = _cfExtractData(snap.data());
      if (!d) return;
      try { _idb.cacheCFData(d); } catch (_) {}
      try { localStorage.setItem(CF_LOCAL_KEY, JSON.stringify(d)); } catch (_) {}
      if (Array.isArray(d.goals)) {
        try { localStorage.setItem('hub_cf_goals_backup_v1', JSON.stringify(d.goals)); } catch (_) {}
      }
      _cfSubs.slice().forEach(function (fn) {
        try { fn({ type: 'data', uid: uid, data: d }); } catch (e) { console.warn('[HubDB] CashFlow data subscriber failed:', e); }
      });
    }, function (err) {
      console.warn('[HubDB] CashFlow data listener stopped:', err.message || err);
    });
    var unsubMeta = _cfMetaDocRefFor(uid).onSnapshot(function (snap) {
      if (!snap.exists || (snap.metadata && snap.metadata.hasPendingWrites)) return;
      var raw = snap.data();
      if (!raw || typeof raw !== 'object') return;
      var resolved = _cfNormalizeMeta(raw);
      try { _idb.cacheCFMeta(resolved); } catch (_) {}
      try { localStorage.setItem(CF_LOCAL_OFFSET, JSON.stringify(resolved)); } catch (_) {}
      _cfSubs.slice().forEach(function (fn) {
        try { fn({ type: 'meta', uid: uid, meta: resolved }); } catch (e) { console.warn('[HubDB] CashFlow meta subscriber failed:', e); }
      });
    }, function (err) {
      console.warn('[HubDB] CashFlow meta listener stopped:', err.message || err);
    });
    _cfWatch = { uid: uid, unsubData: unsubData, unsubMeta: unsubMeta };
  }

  /**
   * Live updates from other devices / Wallet.OS on the signed-in account.
   * fn({ type: 'data'|'meta', uid, data?, meta? }). Follows account switches automatically.
   * @returns {Function} unsubscribe
   */
  function subscribeCashFlow(fn) {
    if (typeof fn !== 'function') return function () {};
    _cfSubs.push(fn);
    _cfRewatch();
    return function () {
      var i = _cfSubs.indexOf(fn);
      if (i > -1) _cfSubs.splice(i, 1);
      if (!_cfSubs.length) _cfStopWatch();
    };
  }

  /**
   * Merge any notes/folders that exist locally but not in the cloud.
   * This prevents data loss when the user adds notes offline.
   */
  function _mergeLocalIntoCloud(cloud, local) {
    if (!local || !local.folders || !cloud || !cloud.folders) return;
    local.folders.forEach(function (localFolder) {
      const match = cloud.folders.find(function (f) { return f.id === localFolder.id; });
      if (!match) {
        cloud.folders.push(localFolder);
      } else if (localFolder.notes && localFolder.notes.length) {
        localFolder.notes.forEach(function (localNote) {
          if (!localNote) return;
          const noteMatch = match.notes.find(function (n) { return n && n.id === localNote.id; });
          if (!noteMatch) {
            match.notes.push(localNote);
          } else if (!localNote.content || !localNote.content.trim()) {
          } else if (!noteMatch.content || !noteMatch.content.trim()) {
            noteMatch.content = localNote.content;
            if (localNote.title) noteMatch.title = localNote.title;
          }
        });
      }
    });
  }

  /**
   * Sign in with Google popup.
   * @returns {Promise<UserCredential>}
   */
  async function loginWithGoogle() {
    await _ensureReady();
    const provider = new firebase.auth.GoogleAuthProvider();
    return _auth.signInWithPopup(provider);
  }

  /**
   * Get current auth status.
   * @returns {{ loggedIn: boolean, uid: string|null }}
   */
  function getAuthStatus() {
    return {
      loggedIn: !!_user,
      uid: _user ? _user.uid : null
    };
  }

  // ── Quiz Sharing ──

  /**
   * Share a quiz deck to Firestore by generating a unique 6-char code.
   * @param {Object} deckData - The quiz deck data to share
   * @returns {Promise<string>} The generated share code
   */
  async function shareQuizDeck(deckData) {
    await _ensureReady();
    const code = _generateShareCode();
    try {
      if (!_isOnline()) {
        throw new Error('You must be logged in to the Cloud to share a deck.');
      }
      await Promise.race([
        _db.collection('shared_quizzes').doc(code).set(deckData)
          .catch(function (err) {
            console.error('[HubDB] Share Error — Firestore write rejected:', err);
            throw err;
          }),
        _timeout(2500)
      ]);
      return code;
    } catch (err) {
      console.error('[HubDB] Firestore share failed:', err.message || err);
      throw err;
    }
  }

  /**
   * Import a shared quiz deck by its 6-character share code.
   * @param {string} shareCode - The 6-char alphanumeric code
   * @returns {Promise<Object|null>} The quiz deck data, or null if not found
   */
  async function importSharedQuiz(shareCode) {
    const code = (shareCode || '').trim().toUpperCase();
    if (!code || code.length !== 6) throw new Error('Invalid code: must be exactly 6 characters');

    await _ensureReady();
    try {
      if (_ready && navigator.onLine !== false) {
        const doc = await Promise.race([
          _db.collection('shared_quizzes').doc(code).get()
            .catch(function (err) {
              console.error('[HubDB] Import Error — Firestore read rejected (permission denied?):', err);
              throw new Error('Permission denied: Firestore rejected the read. Check security rules.');
            }),
          _timeout(2500)
        ]);
        if (!doc.exists) {
          console.warn('[HubDB] Import Error — code "' + code + '" not found in shared_quizzes');
          throw new Error('Quiz not found: "' + code + '" does not exist.');
        }
        const data = doc.data();
        if (!data || !data.sections || data.sections.length === 0) {
          console.warn('[HubDB] Import Error — document exists but has no quiz data');
          throw new Error('Quiz data is empty or corrupted.');
        }
        return data;
      } else {
        console.warn('[HubDB] Cannot import — browser is offline. Trying localStorage fallback.');
      }
    } catch (err) {
      if (err.message && (err.message.indexOf('Quiz not found') !== -1 ||
          err.message.indexOf('Permission denied') !== -1 ||
          err.message.indexOf('Invalid code') !== -1 ||
          err.message.indexOf('quiz data is empty') !== -1)) {
        throw err;
      }
      console.warn('[HubDB] Firestore import failed:', err.message || err);
    }

    // Offline-only fallback: check localStorage
    try {
      const shared = JSON.parse(localStorage.getItem('hub_shared_quizzes') || '{}');
      const localData = shared[code];
      if (localData) {
        return localData;
      }
      throw new Error('Quiz not found: "' + code + '" does not exist (localStorage fallback also empty).');
    } catch (_) {
      throw new Error('Quiz not found: "' + code + '" does not exist (localStorage fallback also empty).');
    }
  }

  /**
   * Generate a random 6-character alphanumeric code (uppercase letters + digits).
   * Retries up to 5 times if the code already exists in shared_quizzes.
   */
  function _generateShareCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Exclude O,0,I,1 for readability
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  // ── Flashcards ──

  const FLASHCARD_KEY = 'hub_flashcards';

  /**
   * Save flashcards workspace data.
   * Strictly prioritizes Firestore when logged in and online.
   * Only falls back to localStorage when the user is genuinely
   * not logged in or the browser reports offline.
   * @param {Object} data - The full flashcards data object ({ decks: [...] })
   */
  async function saveFlashcardsData(data) {
    await _ensureReady();

    // Logged in + online → Firestore only. No silent fallback.
    if (_isOnline()) {
      try {
        await Promise.race([
          _userRef()
            .set({ flashcardsData: data }, { merge: true })
            .catch(function (err) {
              console.error('[HubDB] Firebase Write Failed:', err);
              throw err;
            }),
          _timeout(2500)
        ]);
        return;
      } catch (err) {
        console.error('[HubDB] Firestore set() failed:', err.message || err);
        return;
      }
    }

    // Not logged in OR browser says offline → localStorage fallback
    try {
      localStorage.setItem(FLASHCARD_KEY, JSON.stringify(data));
    } catch (quotaErr) {
      console.error('[HubDB] localStorage quota exceeded');
    }
  }

  /**
   * Load flashcards workspace data.
   * If logged in and online → Firestore (fallback to localStorage if empty).
   * Otherwise → localStorage.
   * If cloud data is empty (no workspace yet), initializes a default structure
   * and persists it back to the cloud so subsequent logins
   * from other browsers don't overwrite with nothing.
   * @returns {Object|null} The parsed flashcards data, or default structure
   */
  async function loadFlashcardsData() {
    console.log("[HubDB] loadFlashcardsData() called — auth ready:", _ready, "user:", _user ? _user.uid : "null", "online:", navigator.onLine !== false);
    // Fast-path: if browser says offline, skip auth wait + Firestore entirely
    if (navigator.onLine === false) {
      try {
        const raw = localStorage.getItem(FLASHCARD_KEY);
        if (raw) return JSON.parse(raw);
      } catch (_) {}
      return null;
    }
    await _ensureReady();
    // Try Firestore first when online (with 2.5s timeout)
    if (_isOnline()) {
      try {
        const doc = await Promise.race([
          _userRef().get(),
          _timeout(2500)
        ]);
        console.log("[HubDB] loadFlashcardsData — doc.exists:", doc ? doc.exists : "no doc", "user:", _user ? _user.uid : "null");
        if (doc.exists) {
          const cloudData = doc.data().flashcardsData;
          console.log("[HubDB] loadFlashcardsData — cloud flashcardsData:", cloudData ? (cloudData.decks ? cloudData.decks.length + " decks" : "no decks") : "null");
          if (cloudData && cloudData.decks && cloudData.decks.length > 0) {
            // Merge any localStorage changes the user made while offline
            try {
              const localRaw = localStorage.getItem(FLASHCARD_KEY);
              if (localRaw) {
                _mergeLocalFlashcardsIntoCloud(cloudData, JSON.parse(localRaw));
                _userRef().set({ flashcardsData: cloudData }, { merge: true }).catch(function () {});
              }
            } catch (_) {}
            try { localStorage.removeItem(FLASHCARD_KEY); } catch (_) {}
            console.log("[HubDB] loadFlashcardsData — returning cloud data with", cloudData.decks.length, "decks");
            return cloudData;
          }
        }

        let defaultFlashcardData = {
          decks: []
        };

        try {
          const localRaw = localStorage.getItem(FLASHCARD_KEY);
          if (localRaw) {
            const localData = JSON.parse(localRaw);
            if (localData && localData.decks && localData.decks.length > 0) {
              defaultFlashcardData = localData;
            }
          }
        } catch (_) {}

        console.log("[HubDB] loadFlashcardsData — no cloud data found, defaultFlashcardData has", defaultFlashcardData.decks.length, "decks");

        // Persist the default/merged data to Firestore so cloud is never empty
        try {
          await Promise.race([
            _userRef().set({ flashcardsData: defaultFlashcardData }, { merge: true }),
            _timeout(2500)
          ]);
        } catch (_) {}
        try { localStorage.removeItem(FLASHCARD_KEY); } catch (_) {}
        console.log("[HubDB] loadFlashcardsData — returning default/local data with", defaultFlashcardData.decks.length, "decks");
        return defaultFlashcardData;
      } catch (err) {
        console.warn('[HubDB] Firestore load failed, trying localStorage:', err.message);
      }
    }
    console.log("[HubDB] loadFlashcardsData — not online, falling back to localStorage");
    try {
      const raw = localStorage.getItem(FLASHCARD_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  function _mergeLocalFlashcardsIntoCloud(cloud, local) {
    if (!local || !local.decks || !cloud || !cloud.decks) return;
    const cloudIds = {};
    const cloudTitles = {};

    cloud.decks.forEach(function (d) {
      if (d.id) cloudIds[d.id] = true;
      if (d.title) cloudTitles[d.title.toLowerCase().trim()] = true;
    });

    local.decks.forEach(function (localDeck) {
      if (localDeck.id && cloudIds[localDeck.id]) return;

      const titleKey = localDeck.title ? localDeck.title.toLowerCase().trim() : '';
      if (titleKey && cloudTitles[titleKey]) return;

      cloud.decks.push(localDeck);
      cloudIds[localDeck.id] = true;
      cloudTitles[titleKey] = true;
    });

    local.decks.forEach(function (localDeck) {
      const match = cloud.decks.find(function (d) { return d.id === localDeck.id; });
      if (match && localDeck.cards && localDeck.cards.length) {
        localDeck.cards.forEach(function (localCard) {
          if (!localCard) return;
          // Prefer the stable card id; fall back to term for cards created before ids existed
          const cardMatch = match.cards.find(function (c) {
            return c && ((localCard.id && c.id === localCard.id) || c.term === localCard.term);
          });
          if (!cardMatch) {
            match.cards.push(localCard);
          } else if (!localCard.term || !localCard.term.trim()) {
          } else if (!cardMatch.term || !cardMatch.term.trim()) {
            Object.assign(cardMatch, localCard);
          }
        });
      }
    });
  }

  // ── Quiz ──

  const QUIZ_KEY = 'quiz_decks';
  const quizSyncs = new Map();

  function quizCacheKey(uid) { return 'hub_quiz_cache_' + uid; }

  function readQuizCache(uid) {
    const raw = localStorage.getItem(quizCacheKey(uid));
    if (!raw) return null;
    const cache = JSON.parse(raw);
    if (!Array.isArray(cache.decks) || !Array.isArray(cache.pending)) throw new Error('Invalid quiz cache');
    return cache;
  }

  function mergeQuizChanges(decks, changes) {
    const changed = new Set(changes.map(c => c.id));
    return changes.filter(c => c.deck).map(c => c.deck).concat(decks.filter(d => !changed.has(d.id)));
  }

  async function syncQuiz(uid) {
    if (quizSyncs.has(uid)) return quizSyncs.get(uid);
    if (!_isOnline() || _user.uid !== uid) return;
    const ref = _userRef();
    const task = (async () => {
      for (;;) {
        const pending = readQuizCache(uid)?.pending;
        if (!pending?.length || !_isOnline() || _user.uid !== uid) return;
        const committed = await _db.runTransaction(async tx => {
          const doc = await tx.get(ref);
          const base = doc.data()?.quizData?.decks ?? [];
          if (!Array.isArray(base)) throw new Error('Invalid cloud quiz library');
          const decks = mergeQuizChanges(base,pending);
          tx.set(ref,{quizData:{decks}},{merge:true});
          return decks;
        });
        const latest = readQuizCache(uid);
        const acknowledged = new Set(pending.map(c => c.token));
        const remaining = latest.pending.filter(c => !acknowledged.has(c.token));
        localStorage.setItem(quizCacheKey(uid),JSON.stringify({decks:mergeQuizChanges(committed,remaining),pending:remaining}));
      }
    })();
    quizSyncs.set(uid,task);
    try { await task; } finally { quizSyncs.delete(uid); }
  }

  window.addEventListener('online', () => {
    if (_user) syncQuiz(_user.uid).catch(err => console.warn('[Quiz] Pending sync',err));
  });

  async function saveQuizData(data, change, owner) {
    if ((_user?.uid || null) !== owner) throw new Error('Tài khoản đã thay đổi. Hãy mở lại Quiz.');
    if (!owner) {
      localStorage.setItem(QUIZ_KEY,JSON.stringify(data.decks));
      return;
    }
    const cache = readQuizCache(owner) || {decks:[],pending:[]};
    const entry = {...change,token:crypto.randomUUID()};
    cache.pending = [entry,...cache.pending.filter(c => c.id !== change.id)];
    cache.decks = mergeQuizChanges(cache.decks,[entry]);
    localStorage.setItem(quizCacheKey(owner),JSON.stringify(cache));
    if (!_isOnline()) return 'pending';
    try { await Promise.race([syncQuiz(owner),_timeout(2500)]); }
    catch { return 'pending'; }
  }

  async function loadQuizData() {
    await _ensureReady();
    const uid = _user?.uid || null;
    const legacy = localStorage.getItem(QUIZ_KEY);
    const guest = legacy ? JSON.parse(legacy) : [];
    if (!Array.isArray(guest)) throw new Error('Invalid local quiz library');
    if (!uid) {
      if (!guest.length && Object.keys(localStorage).some(key => key.startsWith('hub_quiz_cache_'))) {
        throw new Error('Đăng nhập để mở thư viện đã lưu của tài khoản.');
      }
      return {decks:guest,owner:null,localOnly:true};
    }
    let cache = readQuizCache(uid);
    let remote;
    const ref = _userRef();
    if (ref) {
      try {
        await Promise.race([syncQuiz(uid),_timeout(2500)]);
        const doc = await Promise.race([ref.get({source:'server'}),_timeout(2500)]);
        remote = doc.data()?.quizData?.decks ?? [];
        if (!Array.isArray(remote)) throw new Error('Invalid cloud quiz library');
      } catch (err) {
        remote = undefined;
        console.warn('[Quiz] Using saved library',err);
      }
    }
    if (_user?.uid !== uid) throw new Error('Tài khoản đã thay đổi.');
    cache = readQuizCache(uid) || cache;
    if (!remote && !cache && !guest.length) throw new Error('Chưa tải được thư viện.');
    const pending = cache?.pending || [];
    const decks = mergeQuizChanges(remote || cache?.decks || [],pending);
    // Stage older guest decks in the account cache before retiring the legacy key.
    for (const deck of guest) {
      if (!decks.some(d => d.id === deck.id) && !pending.some(c => c.id === deck.id)) {
        decks.push(deck);
        pending.push({id:deck.id,deck,token:crypto.randomUUID()});
      }
    }
    localStorage.setItem(quizCacheKey(uid),JSON.stringify({decks,pending}));
    if (legacy && localStorage.getItem(QUIZ_KEY) === legacy) localStorage.removeItem(QUIZ_KEY);
    if (pending.length && _isOnline()) syncQuiz(uid).catch(err => console.warn('[Quiz] Pending sync',err));
    return {decks,owner:uid,localOnly:!remote || pending.length>0};
  }


  // Dictation uses the existing owner-only settings collection. Never include media.
  async function dictationSync(uid, change) {
    if (!uid || !_isOnline() || uid !== _user.uid) throw Error('Offline');
    const ref = _userRef().collection('settings').doc('dictation-v1');
    return _db.runTransaction(async tx => {
      const doc = await tx.get(ref);
      if (uid !== _user?.uid) throw Error('Account changed');
      const remote = doc.exists ? doc.data() : null;
      if (!change) return remote;
      if ((remote?.rev || 0) !== change.rev) return { conflict: true, remote };
      const next = { rev: change.rev + 1, text: change.text };
      tx.set(ref, next);
      return next;
    });
  }

  // Append only the requested entry to the latest Notes/Flashcards workspace.
  async function dictationAppend(uid, kind, item) {
    await _ensureReady();
    const cards = kind === 'card';
    const key = cards ? FLASHCARD_KEY : LOCAL_KEY;
    const field = cards ? 'flashcardsData' : 'workspace';
    const group = cards ? 'decks' : 'folders';
    const list = cards ? 'cards' : 'notes';
    function append(data) {
      if (!data) data = { [group]: [] };
      if (!Array.isArray(data[group]) || data[group].some(g => !Array.isArray(g[list]))) throw Error('Check workspace / Kiểm tra dữ liệu');
      let parent = data[group].find(g => g.id === 'dictation_inbox');
      if (!parent) {
        parent = { id: 'dictation_inbox', title: 'Dictation', name: 'Dictation', [list]: [] };
        if (cards) parent.language = 'en';
        data[group].push(parent);
      }
      if (parent[list].some(x => cards ? x.term?.toLowerCase() === item.term.toLowerCase() : x.content === item.content && x.title === item.title)) return null;
      parent[list].push(item);
      return data;
    }
    if ((_user?.uid || null) !== uid) throw Error('Account changed');
    let result;
    if (uid) {
      if (!_isOnline()) throw Error('Reconnect / Cần kết nối mạng');
      const ref = cards ? _userRef() : _notesDocRef();
      result = await _db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (uid !== _user?.uid) throw Error('Account changed');
        const data = append(snap.exists ? snap.data()[field] : null);
        if (data) tx.set(ref, { [field]: data }, {merge: true});
        return data;
      });
    } else result = append(JSON.parse(localStorage.getItem(key) || 'null'));
    if (result && (_user?.uid || null) === uid) localStorage.setItem(key, JSON.stringify(result));
    return !!result;
  }

  // ── Expose public API ──

  // ── Focus Vibe ──

  const FOCUS_KEY = 'hub_focus_data';

  /**
   * Save focus vibe data (playlist, volume, last station, custom links).
   * Strictly prioritizes Firestore when logged in and online.
   * Only falls back to localStorage when the user is genuinely
   * not logged in or the browser reports offline.
   * @param {Object} data - The full focus data object
   */
  async function saveFocusData(data) {
    await _ensureReady();

    // Logged in + online → Firestore only. No silent fallback.
    if (_isOnline()) {
      try {
        await Promise.race([
          _userRef()
            .set({ focusData: data }, { merge: true })
            .catch(function (err) {
              console.error('[HubDB] Firebase Write Failed:', err);
              throw err;
            }),
          _timeout(2500)
        ]);
        return;
      } catch (err) {
        console.error('[HubDB] Firestore set() failed:', err.message || err);
        return;
      }
    }

    // Not logged in OR browser says offline → localStorage fallback
    try {
      localStorage.setItem(FOCUS_KEY, JSON.stringify(data));
    } catch (quotaErr) {
      console.error('[HubDB] localStorage quota exceeded');
    }
  }

  /**
   * Load focus vibe data.
   * If logged in and online → Firestore (fallback to localStorage if empty).
   * Otherwise → localStorage.
   * If cloud data is empty, initializes a default structure
   * and persists it back to the cloud so subsequent logins
   * from other browsers don't overwrite with nothing.
   * @returns {Object} The parsed focus data, or default structure
   */
  async function loadFocusData() {
    // Fast-path: if browser says offline, skip auth wait + Firestore entirely
    if (navigator.onLine === false) {
      try {
        const raw = localStorage.getItem(FOCUS_KEY);
        if (raw) return JSON.parse(raw);
      } catch (_) {}
      return null;
    }
    await _ensureReady();
    if (_isOnline()) {
      try {
        const doc = await Promise.race([
          _userRef().get(),
          _timeout(2500)
        ]);
        if (doc.exists) {
          const cloudData = doc.data().focusData;
          if (cloudData && cloudData.customLinks) {
            try {
              const localRaw = localStorage.getItem(FOCUS_KEY);
              if (localRaw) {
                _mergeLocalFocusIntoCloud(cloudData, JSON.parse(localRaw));
                _userRef().set({ focusData: cloudData }, { merge: true }).catch(function () {});
              }
            } catch (_) {}
            try { localStorage.removeItem(FOCUS_KEY); } catch (_) {}
            return cloudData;
          }
        }

        let defaultFocusData = {
          customLinks: [],
          lastStation: 'lofi',
          volume: 50,
          playlist: []
        };

        try {
          const localRaw = localStorage.getItem(FOCUS_KEY);
          if (localRaw) {
            const localData = JSON.parse(localRaw);
            if (localData && localData.customLinks) {
              defaultFocusData = localData;
            }
          }
        } catch (_) {}

        try {
          const oldPlaylistRaw = localStorage.getItem('hub_focus_playlist');
          if (oldPlaylistRaw) {
            const oldPlaylist = JSON.parse(oldPlaylistRaw);
            if (Array.isArray(oldPlaylist) && oldPlaylist.length > 0 && (!defaultFocusData.playlist || defaultFocusData.playlist.length === 0)) {
              defaultFocusData.playlist = oldPlaylist;
            }
            try { localStorage.removeItem('hub_focus_playlist'); } catch (_) {}
          }
        } catch (_) {}

        try {
          await Promise.race([
            _userRef().set({ focusData: defaultFocusData }, { merge: true }),
            _timeout(2500)
          ]);
        } catch (_) {}
        try { localStorage.removeItem(FOCUS_KEY); } catch (_) {}
        return defaultFocusData;
      } catch (err) {
        console.warn('[HubDB] Firestore load failed, trying localStorage:', err.message);
      }
    }

    try {
      const raw = localStorage.getItem(FOCUS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  /**
   * Merge any local focus changes (customLinks, playlist, volume, etc.)
   * that exist locally but not in the cloud.
   */
  function _mergeLocalFocusIntoCloud(cloud, local) {
    if (!local || !cloud) return;
    // Merge customLinks — add any that don't exist in cloud
    if (local.customLinks && Array.isArray(local.customLinks) && local.customLinks.length > 0) {
      if (!cloud.customLinks) cloud.customLinks = local.customLinks;
      local.customLinks.forEach(function (localLink) {
        if (!cloud.customLinks.some(function (c) { return c === localLink; })) {
          cloud.customLinks.push(localLink);
        }
      });
    }
    // Merge playlist entries — add any custom entries missing from cloud
    if (local.playlist && Array.isArray(local.playlist) && local.playlist.length > 0) {
      if (!cloud.playlist) cloud.playlist = local.playlist;
      local.playlist.forEach(function (localEntry) {
        if (!cloud.playlist.some(function (c) { return c.id === localEntry.id; })) {
          cloud.playlist.push(localEntry);
        }
      });
    }
    // Prefer the most recent volume / lastStation
    if (typeof local.volume === 'number') cloud.volume = local.volume;
    if (local.lastStation) cloud.lastStation = local.lastStation;
  }

  // ── Pomodoro ──

  const POMODORO_KEY = 'hub_pomodoro_data';

  const DEFAULT_POMODORO_DATA = {
    work: 25,
    shortBreak: 5,
    longBreak: 15,
    soundProfile: 'classic',
    autoStartBreaks: false,
    autoStartFocus: false,
    totalFocusMinutes: 0,
    completedSessions: 0,
    dailyHistory: {},
    lastCompletedDate: null
  };

  /**
   * Save pomodoro timer data (settings + stats).
   * Strictly prioritizes Firestore when logged in and online.
   * Only falls back to localStorage when the user is genuinely
   * not logged in or the browser reports offline.
   * @param {Object} data - The pomodoro data object
   */
  async function savePomodoroData(data) {
    await _ensureReady();

    // Logged in + online → Firestore only. No silent fallback.
    if (_isOnline()) {
      try {
        await Promise.race([
          _userRef()
            .set({ pomodoroData: data }, { merge: true })
            .catch(function (err) {
              console.error('[HubDB] Firebase Write Failed:', err);
              throw err;
            }),
          _timeout(2500)
        ]);
        return;
      } catch (err) {
        console.error('[HubDB] Firestore set() failed:', err.message || err);
        return;
      }
    }

    // Not logged in OR browser says offline → localStorage fallback
    try {
      localStorage.setItem(POMODORO_KEY, JSON.stringify(data));
    } catch (quotaErr) {
      console.error('[HubDB] localStorage quota exceeded');
    }
  }

  /**
   * Load pomodoro timer data.
   * If logged in and online → Firestore (fallback to localStorage if empty).
   * Otherwise → localStorage.
   * If cloud data is empty, initializes a default structure
   * and persists it back to the cloud so subsequent logins
   * from other browsers don't overwrite with nothing.
   * @returns {Object} The parsed pomodoro data, or default structure
   */
  async function loadPomodoroData() {
    // Fast-path: if browser says offline, skip auth wait + Firestore entirely
    if (navigator.onLine === false) {
      try {
        const raw = localStorage.getItem(POMODORO_KEY);
        if (raw) return { ...DEFAULT_POMODORO_DATA, ...JSON.parse(raw) };
      } catch (_) {}
      return { ...DEFAULT_POMODORO_DATA };
    }
    await _ensureReady();
    if (_isOnline()) {
      try {
        const doc = await Promise.race([
          _userRef().get(),
          _timeout(2500)
        ]);
        if (doc.exists) {
          const cloudData = doc.data().pomodoroData;
          if (cloudData && (typeof cloudData.totalFocusMinutes === 'number' || cloudData.work)) {
            try {
              const localRaw = localStorage.getItem(POMODORO_KEY);
              if (localRaw) {
                _mergeLocalPomodoroIntoCloud(cloudData, JSON.parse(localRaw));
                _userRef().set({ pomodoroData: cloudData }, { merge: true }).catch(function () {});
              }
            } catch (_) {}
            try { localStorage.removeItem(POMODORO_KEY); } catch (_) {}
            return { ...DEFAULT_POMODORO_DATA, ...cloudData };
          }
        }

        let defaultPomodoroData = { ...DEFAULT_POMODORO_DATA };

        try {
          const localRaw = localStorage.getItem(POMODORO_KEY);
          if (localRaw) {
            const localData = JSON.parse(localRaw);
            if (localData && (typeof localData.totalFocusMinutes === 'number' || localData.work)) {
              defaultPomodoroData = { ...defaultPomodoroData, ...localData };
            }
          }
        } catch (_) {}

        try {
          await Promise.race([
            _userRef().set({ pomodoroData: defaultPomodoroData }, { merge: true }),
            _timeout(2500)
          ]);
        } catch (_) {}
        try { localStorage.removeItem(POMODORO_KEY); } catch (_) {}
        return defaultPomodoroData;
      } catch (err) {
        console.warn('[HubDB] Firestore load failed, trying localStorage:', err.message);
      }
    }

    try {
      const raw = localStorage.getItem(POMODORO_KEY);
      if (raw) return { ...DEFAULT_POMODORO_DATA, ...JSON.parse(raw) };
    } catch (_) {}
    return { ...DEFAULT_POMODORO_DATA };
  }

  function _mergeLocalPomodoroIntoCloud(cloud, local) {
    if (!local || !cloud) return;
    if (typeof local.totalFocusMinutes === 'number') {
      cloud.totalFocusMinutes = Math.max(cloud.totalFocusMinutes || 0, local.totalFocusMinutes);
    }
    if (typeof local.completedSessions === 'number') {
      cloud.completedSessions = Math.max(cloud.completedSessions || 0, local.completedSessions);
    }
    if (local.dailyHistory && typeof local.dailyHistory === 'object') {
      if (!cloud.dailyHistory) cloud.dailyHistory = {};
      Object.keys(local.dailyHistory).forEach(function (dateKey) {
        const localVal = local.dailyHistory[dateKey];
        const cloudVal = cloud.dailyHistory[dateKey] || 0;
        cloud.dailyHistory[dateKey] = Math.max(localVal, cloudVal);
      });
    }
    if (local.lastCompletedDate && (!cloud.lastCompletedDate || local.lastCompletedDate > cloud.lastCompletedDate)) {
      cloud.lastCompletedDate = local.lastCompletedDate;
    }
    if (typeof local.work === 'number') cloud.work = local.work;
    if (typeof local.shortBreak === 'number') cloud.shortBreak = local.shortBreak;
    if (typeof local.longBreak === 'number') cloud.longBreak = local.longBreak;
    if (local.soundProfile) cloud.soundProfile = local.soundProfile;
    if (typeof local.autoStartBreaks === 'boolean') cloud.autoStartBreaks = local.autoStartBreaks;
    if (typeof local.autoStartFocus === 'boolean') cloud.autoStartFocus = local.autoStartFocus;
  }

  // ── Flashcard AI Settings ──

  const FLASHCARD_SETTINGS_KEY = 'hub_flashcard_ai_settings';

  const DEFAULT_FLASHCARD_SETTINGS = {
    schema: [
      { id: 'phonetic', name: 'Phonetic', prompt: 'Provide the IPA phonetic transcription.', isDeletable: false },
      { id: 'synonym', name: 'Synonym', prompt: 'Provide 2-3 common synonyms.', isDeletable: true }
    ],
    systemLanguage: 'en',
    workspaceTheme: 'cyberpunk'
  };

  /**
   * Firestore doc ref for flashcard AI settings.
   * Path: users/{userId}/settings/flashcards
   */
  function _flashcardSettingsDocRef() {
    if (!_isOnline()) return null;
    return _db.collection('users').doc(_user.uid).collection('settings').doc('flashcards');
  }

  /**
   * Save flashcard AI settings (schema) to Firestore.
   * Falls back to localStorage when offline.
   * @param {Object} data - { schema: [...] }
   */
  async function saveFlashcardSettings(data) {
    await _ensureReady();

    if (_isOnline()) {
      try {
        await Promise.race([
          _flashcardSettingsDocRef()
            .set(data)
            .catch(function (err) {
              console.error('[HubDB] Flashcard Settings Write Failed:', err);
              throw err;
            }),
          _timeout(2500)
        ]);
        return;
      } catch (err) {
        console.error('[HubDB] Firestore set() for flashcard settings failed:', err.message || err);
        return;
      }
    }

    // Offline fallback
    try {
      localStorage.setItem(FLASHCARD_SETTINGS_KEY, JSON.stringify(data));
    } catch (quotaErr) {
      console.error('[HubDB] localStorage quota exceeded');
    }
  }

  /**
   * Load flashcard AI settings from Firestore.
   * Falls back to localStorage when offline.
   * If no data exists anywhere, returns the default schema.
   * @returns {Object} { schema: [...] }
   */
  async function loadFlashcardSettings() {
    if (navigator.onLine === false) {
      try {
        const raw = localStorage.getItem(FLASHCARD_SETTINGS_KEY);
        if (raw) return JSON.parse(raw);
      } catch (_) {}
      return { ...DEFAULT_FLASHCARD_SETTINGS, schema: DEFAULT_FLASHCARD_SETTINGS.schema.map(function (s) { return { ...s }; }) };
    }
    await _ensureReady();

    if (_isOnline()) {
      try {
        const doc = await Promise.race([
          _flashcardSettingsDocRef().get(),
          _timeout(2500)
        ]);
        if (doc.exists) {
          const cloudData = doc.data();
          if (cloudData && cloudData.schema && cloudData.schema.length > 0) {
            try { localStorage.removeItem(FLASHCARD_SETTINGS_KEY); } catch (_) {}
            return cloudData;
          }
        }

        try {
          const localRaw = localStorage.getItem(FLASHCARD_SETTINGS_KEY);
          if (localRaw) {
            const localData = JSON.parse(localRaw);
            if (localData && localData.schema && localData.schema.length > 0) {
              _flashcardSettingsDocRef().set(localData).catch(function () {});
              try { localStorage.removeItem(FLASHCARD_SETTINGS_KEY); } catch (_) {}
              return localData;
            }
          }
        } catch (_) {}

        const defaults = {
          ...DEFAULT_FLASHCARD_SETTINGS,
          schema: DEFAULT_FLASHCARD_SETTINGS.schema.map(function (s) { return { ...s }; })
        };
        _flashcardSettingsDocRef().set(defaults).catch(function () {});
        return defaults;
      } catch (err) {
        console.warn('[HubDB] Firestore load failed for flashcard settings, trying localStorage:', err.message);
      }
    }

    try {
      const raw = localStorage.getItem(FLASHCARD_SETTINGS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { ...DEFAULT_FLASHCARD_SETTINGS, schema: DEFAULT_FLASHCARD_SETTINGS.schema.map(function (s) { return { ...s }; }) };
  }

  // ── Flashcard review history (compact daily aggregates) ──

  const FLASHCARD_STATS_KEY = 'hub_flashcard_stats';

  /** Path: users/{userId}/flashcard_store/stats — kept out of the (large) decks document. */
  function _flashcardStatsDocRef() {
    if (!_isOnline()) return null;
    return _db.collection('users').doc(_user.uid).collection('flashcard_store').doc('stats');
  }

  /** Union of two { daily: {...} } histories — per day and per counter the larger value wins. */
  function _mergeFlashcardStats(a, b) {
    var out = { daily: {} };
    [a, b].forEach(function (src) {
      if (!src || !src.daily) return;
      Object.keys(src.daily).forEach(function (day) {
        var from = src.daily[day] || {};
        var to = out.daily[day] || (out.daily[day] = { decks: {} });
        Object.keys(from).forEach(function (k) {
          if (k === 'decks') {
            Object.keys(from.decks || {}).forEach(function (id) {
              var dd = from.decks[id] || {};
              var td = to.decks[id] || (to.decks[id] = {});
              Object.keys(dd).forEach(function (f) { td[f] = Math.max(td[f] || 0, Number(dd[f]) || 0); });
            });
          } else if (typeof from[k] === 'number') {
            to[k] = Math.max(to[k] || 0, from[k]);
          }
        });
      });
    });
    return out;
  }

  // Last known cloud copy of the stats doc (already merged with what this device wrote).
  // Lets us merge-before-write without a Firestore read on every single rating.
  const STATS_BASE_TTL = 30000;           // ms — re-read the cloud copy at most this often
  var _statsCloudBase = null;
  var _statsBaseAt    = 0;
  var _statsBaseUid   = null;

  /**
   * Save the review history.
   * Read-merge-write: the cloud copy is merged in (per day / per counter, larger value wins) BEFORE writing,
   * so a second device can no longer overwrite what the first one recorded.
   * @param {object}  data
   * @param {{force?: boolean}} [opts] force = always re-read the cloud copy first (use at end of a session)
   * @returns {Promise<object|null>} the merged history that now lives in the cloud (null if it could not be synced)
   */
  async function saveFlashcardStats(data, opts) {
    // Always mirror locally first (offline-safe, and merged back in on the next cloud load)
    try { localStorage.setItem(FLASHCARD_STATS_KEY, JSON.stringify(data)); } catch (_) {}

    await _ensureReady();
    if (!_isOnline()) return null;

    try {
      var ref = _flashcardStatsDocRef();
      var uid = _user.uid;
      var stale = !_statsCloudBase || _statsBaseUid !== uid || (Date.now() - _statsBaseAt) > STATS_BASE_TTL;
      if ((opts && opts.force) || stale) {
        // If this read fails we do NOT write: overwriting a cloud copy we could not see is how data gets lost.
        var doc = await Promise.race([ref.get(), _timeout(2500)]);
        _statsCloudBase = (doc && doc.exists && doc.data().payload) || { daily: {} };
        _statsBaseAt  = Date.now();
        _statsBaseUid = uid;
      }
      var merged = _mergeFlashcardStats(_statsCloudBase, data);
      await Promise.race([ref.set({ payload: merged }), _timeout(2500)]);
      _statsCloudBase = merged;
      try { localStorage.setItem(FLASHCARD_STATS_KEY, JSON.stringify(merged)); } catch (_) {}
      return merged;
    } catch (err) {
      _statsCloudBase = null;               // force a fresh read next time
      console.error('[HubDB] Flashcard stats sync failed (kept locally, will merge on next save):', err.message || err);
      return null;
    }
  }

  async function loadFlashcardStats() {
    var local = null;
    try {
      var raw = localStorage.getItem(FLASHCARD_STATS_KEY);
      if (raw) local = JSON.parse(raw);
    } catch (_) {}

    if (navigator.onLine === false) return local || { daily: {} };
    await _ensureReady();

    if (_isOnline()) {
      try {
        var doc = await Promise.race([
          _flashcardStatsDocRef().get(),
          _timeout(2500)
        ]);
        var cloud = (doc && doc.exists && doc.data().payload) || null;
        return _mergeFlashcardStats(cloud, local);
      } catch (err) {
        console.warn('[HubDB] Flashcard stats load failed, using local copy:', err.message || err);
      }
    }
    return local || { daily: {} };
  }

  // ── Time Management (per-account sync, shared schema with Wallet.OS) ──
  //
  // One Firestore doc per account:  users/{uid}/timeManagement/state  →  { schema: 'tm2', json, updatedAt }
  // payload (v2) = { v, timeBlocks, customTags, templates, audio, activeTagId, settingsAt,
  //                  tombs: { blocks, tags, templates }, updatedAt }
  //
  // What keeps accounts apart and devices in step:
  //  • every local copy lives under  hub_tm_data:<uid>  (or :guest) — never one key shared by all accounts
  //  • a save only ever reaches the account that OWNS the data (opts.uid guard), even if the user
  //    switched account while a debounced save was still pending
  //  • cloud writes run in a transaction that MERGES with what is already stored: per item the newest
  //    updatedAt wins and a deletion is a tombstone, so a stale tab / device can no longer overwrite newer data
  //  • an onSnapshot listener hands remote changes to the module while it is open

  const TM_LOCAL_KEY = 'hub_tm_data';            // legacy key shared by every account — read-only, one-time migration
  const TM_TOMB_TTL  = 90 * 24 * 3600 * 1000;    // deletion marks are kept 90 days
  const TM_MAX_BYTES = 900 * 1024;               // keep well under Firestore 1 MiB / rule 940 KB limit

  function _tmKey(uid) { return TM_LOCAL_KEY + ':' + (uid || 'guest'); }
  function _tmReadKey(key) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (_) { return null; }
  }
  function _tmReadLocal(uid) { return _tmReadKey(_tmKey(uid)); }
  function _tmWriteLocal(uid, data) {
    try { localStorage.setItem(_tmKey(uid), JSON.stringify(data)); } catch (_) {}
  }
  function _tmDocRefFor(uid) {
    return _db.collection('users').doc(uid).collection('timeManagement').doc('state');
  }
  function _tmBytes(s) {
    return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : s.length * 2;
  }
  function _tmParseDoc(snap) {
    if (!snap || !snap.exists) return null;
    var d = snap.data();
    if (!d || typeof d !== 'object') return null;
    if (typeof d.json === 'string') {
      try { return JSON.parse(d.json); } catch (_) { return null; }
    }
    if (d.payload && typeof d.payload === 'object') return d.payload;
    return null;
  }

  function _tmBlocksOf(p) {
    if (!p) return [];
    return Array.isArray(p.timeBlocks) ? p.timeBlocks : (Array.isArray(p.blocks) ? p.blocks : []);
  }
  function _tmTs(o) { return (o && Number(o.updatedAt)) || 0; }

  /** Union of two id-keyed lists. Newest updatedAt wins (a wins ties); a tombstone newer than the item removes it. */
  function _tmMergeList(la, lb, ta, tb) {
    var now = Date.now();
    var tombs = {};
    [ta, tb].forEach(function (m) {
      Object.keys(m || {}).forEach(function (id) {
        var t = Number(m[id]) || 0;
        if (t > 0 && now - t <= TM_TOMB_TTL) tombs[id] = Math.max(tombs[id] || 0, t);
      });
    });
    var byId = {}, order = [];
    [la, lb].forEach(function (list) {
      (Array.isArray(list) ? list : []).forEach(function (it) {
        if (!it || it.id === undefined || it.id === null) return;
        var id = String(it.id), cur = byId[id];
        if (!cur) { byId[id] = it; order.push(id); }
        else if (_tmTs(it) > _tmTs(cur)) byId[id] = it;
      });
    });
    var out = [];
    order.forEach(function (id) {
      if (tombs[id] && tombs[id] >= _tmTs(byId[id])) return;   // deleted after its last edit
      out.push(byId[id]);
    });
    return { list: out, tombs: tombs };
  }

  /**
   * Merge two Time Management payloads (either may be null / a legacy v1 payload).
   * `a` wins ties, so call it as merge(newer-or-local, other).
   */
  function mergeTimeManagement(a, b) {
    a = a || {}; b = b || {};
    var ta = a.tombs || {}, tb = b.tombs || {};
    var blocks = _tmMergeList(_tmBlocksOf(a), _tmBlocksOf(b), ta.blocks, tb.blocks);
    var tags   = _tmMergeList(a.customTags, b.customTags, ta.tags, tb.tags);
    var tpls   = _tmMergeList(a.templates, b.templates, ta.templates, tb.templates);
    var sa = Number(a.settingsAt) || 0, sb = Number(b.settingsAt) || 0;
    var win = sb > sa ? b : a, other = win === a ? b : a;
    var out = {
      v: 2,
      timeBlocks: blocks.list,
      customTags: tags.list,
      templates: tpls.list,
      tombs: { blocks: blocks.tombs, tags: tags.tombs, templates: tpls.tombs },
      settingsAt: Math.max(sa, sb),
      updatedAt: Math.max(Number(a.updatedAt) || 0, Number(b.updatedAt) || 0)
    };
    var at = win.activeTagId !== undefined ? win.activeTagId : other.activeTagId;
    if (at !== undefined) out.activeTagId = at;
    var au = win.audio !== undefined ? win.audio : other.audio;
    if (au !== undefined) out.audio = au;
    return out;
  }

  /** A signed-in account never silently inherits what was made while signed out / by an older build. */
  function _tmFindClaimable(uid, current) {
    try { if (localStorage.getItem('hub_tm_claim:' + uid)) return null; } catch (_) {}
    var src = mergeTimeManagement(_tmReadLocal(null), _tmReadKey(TM_LOCAL_KEY));
    var have = {};
    _tmBlocksOf(current).forEach(function (b) { if (b) have[b.id] = true; });
    var gone = (current && current.tombs && current.tombs.blocks) || {};
    var extra = _tmBlocksOf(src).filter(function (b) { return b && b.id !== undefined && !have[b.id] && !gone[b.id]; });
    return extra.length ? { payload: src, count: extra.length } : null;
  }

  /**
   * Call once the user has answered the "import local data?" question.
   * imported=true moves the signed-out / legacy copy away so it cannot be imported into a second account.
   */
  function claimTimeManagementLocal(uid, imported) {
    try { localStorage.setItem('hub_tm_claim:' + uid, '1'); } catch (_) {}
    if (imported) {
      try { localStorage.removeItem(_tmKey(null)); localStorage.removeItem(TM_LOCAL_KEY); } catch (_) {}
    }
  }

  /**
   * Load the Time Management state of whoever is signed in right now.
   * @returns {Promise<{uid:string|null, payload:Object|null, source:string, cloudOk:boolean,
   *                    cloudExists:boolean, dirty:boolean, claimable:Object|null}>}
   *   dirty = local-only edits were merged in and should be pushed to the cloud.
   */
  async function loadTimeManagementState() {
    await _ensureReady();
    var uid = _user ? _user.uid : null;
    var local = _tmReadLocal(uid);
    if (!uid && !local) local = _tmReadKey(TM_LOCAL_KEY);       // data of a signed-out user from before the per-account keys
    var st = { uid: uid, payload: local, source: local ? 'local' : 'none', cloudOk: false, cloudExists: false, dirty: false, claimable: null };

    if (uid && _isOnline()) {
      try {
        var doc = await Promise.race([_tmDocRefFor(uid).get(), _timeout(3000)]);
        st.cloudOk = true;
        var cloud = _tmParseDoc(doc);
        if (cloud && typeof cloud === 'object') {
          st.cloudExists = true;
          st.payload = mergeTimeManagement(cloud, local);          // cloud wins ties; offline edits survive
          st.source = 'cloud';
          st.dirty = !!local && JSON.stringify(st.payload) !== JSON.stringify(mergeTimeManagement(cloud, null));
        } else if (local) {
          st.dirty = true;                                         // this account's own offline copy never reached the cloud
        }
      } catch (err) {
        console.warn('[HubDB] TimeManagement load failed, using this account\'s local copy:', err.message || err);
      }
    }
    if (uid) st.claimable = _tmFindClaimable(uid, st.payload);
    if (st.payload) _tmWriteLocal(uid, st.payload);
    return st;
  }

  /** Backwards-compatible: just the payload. */
  async function loadTimeManagementData() {
    var st = await loadTimeManagementState();
    return st.payload || null;
  }

  /**
   * Save Time Management data.
   * @param {Object} data
   * @param {{uid?: string|null}} [opts] uid = the account that owns `data`. If another account is signed in by the
   *        time the save runs, the data is kept locally for its owner and NOT written to the other account's cloud.
   * @returns {Promise<{synced:boolean}>}
   */
  async function saveTimeManagementData(data, opts) {
    opts = opts || {};
    var owner = opts.uid !== undefined ? opts.uid : (_user ? _user.uid : null);
    _tmWriteLocal(owner, data);                  // synchronous on purpose: survives pagehide
    await _ensureReady();
    var uid = _user ? _user.uid : null;
    if (!uid || uid !== owner || !_isOnline()) return { synced: false };
    try {
      var ref = _tmDocRefFor(uid);
      var merged = null;
      await Promise.race([
        _db.runTransaction(function (tx) {
          return tx.get(ref).then(function (snap) {
            var cloud = _tmParseDoc(snap);
            merged = mergeTimeManagement(data, cloud);       // what we just edited wins ties
            merged.updatedAt = Date.now();
            var json = JSON.stringify(merged);
            if (_tmBytes(json) > TM_MAX_BYTES) {
              var err = new Error('Time Management data exceeds 900KB limit');
              err.code = 'tm/too-big';
              throw err;
            }
            tx.set(ref, { schema: 'tm2', json: json, updatedAt: merged.updatedAt });
          });
        }),
        _timeout(8000)
      ]);
      if (merged) _tmWriteLocal(uid, merged);
      return { synced: true };
    } catch (err) {
      console.error('[HubDB] TimeManagement save failed — kept locally, will merge on next save/load:', err.message || err);
      return { synced: false };
    }
  }

  function _tmStopWatch() {
    if (_tmWatch && _tmWatch.unsub) { try { _tmWatch.unsub(); } catch (_) {} }
    _tmWatch = null;
  }

  /** (Re)attach the live listener to the account that is signed in now. */
  function _tmRewatch() {
    var uid = _user ? _user.uid : null;
    if (_tmWatch && _tmWatch.uid === uid) return;
    _tmStopWatch();
    if (!uid || !_tmSubs.length || !_db) return;
    var unsub = _tmDocRefFor(uid).onSnapshot(function (snap) {
      if (!snap.exists || (snap.metadata && snap.metadata.hasPendingWrites)) return;
      var p = _tmParseDoc(snap);
      if (!p || typeof p !== 'object') return;
      _tmSubs.slice().forEach(function (fn) {
        try { fn(uid, p); } catch (e) { console.warn('[HubDB] TimeManagement subscriber failed:', e); }
      });
    }, function (err) {
      console.warn('[HubDB] TimeManagement listener stopped:', err.message || err);
      _tmWatch = null;
    });
    _tmWatch = { uid: uid, unsub: unsub };
  }

  /**
   * Live updates from other devices of the signed-in account. fn(uid, payload).
   * Follows account switches automatically.
   * @returns {Function} unsubscribe
   */
  function subscribeTimeManagement(fn) {
    if (typeof fn !== 'function') return function () {};
    _tmSubs.push(fn);
    _tmRewatch();
    return function () {
      var i = _tmSubs.indexOf(fn);
      if (i > -1) _tmSubs.splice(i, 1);
      if (!_tmSubs.length) _tmStopWatch();
    };
  }

  // ── Expose public API ──

  return {
    dictationSync, dictationAppend,
    saveNotesData: saveNotesData,
    loadNotesData: loadNotesData,
    saveFlashcardsData: saveFlashcardsData,
    loadFlashcardsData: loadFlashcardsData,
    saveQuizData: saveQuizData,
    loadQuizData: loadQuizData,
    saveFocusData: saveFocusData,
    loadFocusData: loadFocusData,
    saveCashFlowData: saveCashFlowData,
    loadCashFlowData: loadCashFlowData,
    saveCashFlowMeta: saveCashFlowMeta,
    loadCashFlowMeta: loadCashFlowMeta,
    subscribeCashFlow: subscribeCashFlow,
    savePomodoroData: savePomodoroData,
    loadPomodoroData: loadPomodoroData,
    saveFlashcardSettings: saveFlashcardSettings,
    loadFlashcardSettings: loadFlashcardSettings,
    saveFlashcardStats: saveFlashcardStats,
    loadFlashcardStats: loadFlashcardStats,
    saveTimeManagementData: saveTimeManagementData,
    loadTimeManagementData: loadTimeManagementData,
    loadTimeManagementState: loadTimeManagementState,
    subscribeTimeManagement: subscribeTimeManagement,
    mergeTimeManagement: mergeTimeManagement,
    claimTimeManagementLocal: claimTimeManagementLocal,
    onAuthChange: onAuthChange,
    loginWithGoogle: loginWithGoogle,
    getAuthStatus: getAuthStatus,
    waitForReady: _ensureReady,
    shareQuizDeck: shareQuizDeck,
    importSharedQuiz: importSharedQuiz
  };

})();

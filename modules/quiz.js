/* ============================================================
   HUB.OS — modules/quiz.js
   Multiple-Choice Quiz tool with Multi-Deck Management.

   Three UI States:
     1. LIBRARY — browse saved decks, create new, play, delete
     2. EDITOR  — paste raw text + title, parse & save as deck
     3. PLAY    — interactive multiple-choice quiz
     4. VAULT   — history of SUBMITTED attempts (score, right/wrong, date/time)

   Decks are persisted in localStorage under key "quiz_decks".
   The parser (parseQuizText) is exported as a public function.

   Module contract:
     - id: 'quiz'
     - render(container) → injects the quiz UI
     - destroy()        → cleans up state
   ============================================================ */

let quizLanguage = 'en';
try { quizLanguage = localStorage.getItem('hub_system_language') === 'vi' ? 'vi' : 'en'; } catch {}
function qt(en, vi) { return quizLanguage === 'vi' ? vi : en; }

// Imported explanations are part of the deck, never written into personal notes.
function quizNotePlacement(note, testMode, graded, finished) {
  if (typeof note !== 'string' || !note.trim()) return '';
  if (testMode && !finished) return '';
  return graded || finished ? 'feedback' : 'hint';
}

// Review-only permutations: row keys and option identities, not display letters,
// are the stable link to answers, flags, notes, and original attempt data.
function quizReviewPermutation(items, shuffle) {
  const next = shuffle(items);
  if (next.length > 1 && next.every((item, i) => item === items[i])) {
    // Avoid a no-op when the user explicitly presses Shuffle.
    [next[0], next[1]] = [next[1], next[0]];
  }
  return next;
}

function quizReviewShuffleQuestions(rows, shuffle) {
  const groups = new Map();
  rows.forEach((row, i) => {
    if (!groups.has(row.sectionIndex)) groups.set(row.sectionIndex, []);
    groups.get(row.sectionIndex).push(i);
  });
  const next = rows.slice();
  for (const indices of groups.values()) {
    const mixed = quizReviewPermutation(indices.map(i => rows[i]), shuffle);
    indices.forEach((index, i) => { next[index] = mixed[i]; });
  }
  return next;
}

function quizReviewShuffleOptions(rows, selected, shuffle) {
  const mapped = { ...selected };
  const next = rows.map(row => {
    if (row.q.options.length < 2) return row;
    const picked = row.q.options.find(o => o.letter === selected[row.key]);
    const mixed = quizReviewPermutation(row.q.options, shuffle);
    const options = mixed.map((o, i) => ({ ...o, letter: String.fromCharCode(65 + i) }));
    if (picked) mapped[row.key] = options[mixed.indexOf(picked)].letter;
    const result = { ...row, q: { ...row.q, options } };
    // Preserve the existing dynamic localized section label.
    const section = Object.getOwnPropertyDescriptor(row, 'section');
    if (section?.get) Object.defineProperty(result, 'section', section);
    return result;
  });
  return { rows: next, selected: mapped };
}

const quizModule = (function () {
  'use strict';

  // --- Constants ---
  const SCORE_KEY   = 'hub_quiz_scores'; // Total quiz sessions (dashboard stat)
  const HISTORY_KEY = 'hub_quiz_history'; // Attempt vault (submitted attempts only), device-local
  const HISTORY_MAX = 300;                // Max attempts kept
  const HISTORY_DETAIL_MAX = 150;         // Max per-question detail rows kept per attempt

  // --- Private state ---
  let _container    = null;
  let _mode         = 'library';   // 'library' | 'editor' | 'play'
  let _quizData     = null;        // Parsed quiz for current play session: { sections: [...] }
  let _currentDeck  = null;        // The deck object being played (has id, title, sections)
  let _answeredMap  = {};          // key: "sectionIdx-questionIdx" → 'correct'|'incorrect'|'revealed'
  let _selectedMap  = {};          // key: "sectionIdx-questionIdx" → option letter user picked
  let _decks        = null;        // In-memory array of all decks (loaded once from HubDB)
  let editDraft = null;
  let editIndex = 0;
  let _pageUnloading = false;      // Prevents ghost saves during page reload


  // --- Test Mode state ---
  let _testMode         = false;
  let _testTimeLimit    = 45 * 60;   // seconds, default 45 min
  let _testTimerId      = null;

  // --- AI Generator state ---
  let _aiGenerating     = false;

  // --- Shuffle state ---
  let _shuffle          = false;
  let _shuffleAnswers   = false;

  // --- Attempt vault view state ---
  let _histState        = { query: '', mode: 'all', sort: 'newest', deckId: 'all', back: 'library' };

  // ── Ghost save guard ──
  // The moment the browser starts unloading (page reload / tab close),
  // mark _pageUnloading so no async save callback will fire a write.
  window.addEventListener('beforeunload', function () {
    _pageUnloading = true;
  });

  /* ==========================================================
     PRACTICE PROGRESS PERSISTENCE (localStorage)
     ========================================================== */

  const PROGRESS_KEY_PREFIX = 'hub_quiz_progress_';

  /**
   * Get the localStorage key for a specific deck's practice progress.
   * @param {string} deckId
   * @returns {string}
   */
  function _getProgressKey(deckId) {
    return PROGRESS_KEY_PREFIX + deckId;
  }

  /**
   * Load practice progress from localStorage for the given deck.
   * @param {string} deckId
   * @returns {Object|null} Parsed progress object or null if not found/corrupt
   */
  function _loadPracticeProgress(deckId) {
    try {
      const key = _getProgressKey(deckId);
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  /**
   * Clear practice progress from localStorage for the given deck.
   * Called when quiz is completed or user chooses "Start Over".
   * @param {string} deckId
   */
  function _clearPracticeProgress(deckId) {
    try {
      localStorage.removeItem(_getProgressKey(deckId));
    } catch (_) { /* ignore */ }
  }

  /* ==========================================================
     ATTEMPT VAULT STORAGE (localStorage, device-local)
     Only SUBMITTED attempts are ever written here. An attempt that
     is restarted, abandoned or left mid-way leaves no record.
     ========================================================== */

  function _sanitizeAttempt(a) {
    if (!a || typeof a !== 'object' || !a.id) return null;
    const n = v => (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) < 8.64e15) ? Number(v) : 0;
    return {
      id: String(a.id),
      deckId: String(a.deckId || ''),
      deckTitle: String(a.deckTitle || ''),
      mode: a.mode === 'test' ? 'test' : 'practice',
      startedAt: n(a.startedAt),
      submittedAt: n(a.submittedAt),
      durationSec: n(a.durationSec),
      timeLimitSec: n(a.timeLimitSec),
      autoSubmitted: !!a.autoSubmitted,
      total: n(a.total),
      correct: n(a.correct),
      incorrect: n(a.incorrect),
      revealed: n(a.revealed),
      unanswered: n(a.unanswered),
      score: Math.min(10, n(a.score)),
      wrong: Array.isArray(a.wrong) ? a.wrong.filter(w => w && typeof w === 'object') : [],
      detailCut: n(a.detailCut)
    };
  }

  function _loadHistory() {
    let raw = null;
    try {
      raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) throw new Error('not an array');
      return list.map(_sanitizeAttempt).filter(Boolean);
    } catch (_) {
      // Keep a copy of unreadable data so the next save cannot silently destroy it.
      try { if (raw) localStorage.setItem(HISTORY_KEY + '_corrupt', raw); } catch (__) { /* ignore */ }
      return [];
    }
  }

  /**
   * Persist the attempt list. If the device quota is hit, per-question detail of
   * the oldest attempts is dropped first, then the oldest attempts themselves.
   * @returns {'ok'|'trimmed'|'failed'}
   */
  function _saveHistory(list) {
    let items = list.slice(-HISTORY_MAX);
    let trimmed = items.length !== list.length;
    for (;;) {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
        return trimmed ? 'trimmed' : 'ok';
      } catch (_) {
        trimmed = true;
        const heavy = items.findIndex(a => a.wrong.length);
        if (heavy >= 0) {
          const a = items[heavy];
          items[heavy] = { ...a, wrong: [], detailCut: a.incorrect + a.revealed + a.unanswered };
        } else if (items.length > 1) {
          items = items.slice(1);
        } else {
          return 'failed';
        }
      }
    }
  }

  function _addAttempt(record) {
    const list = _loadHistory();
    list.push(record);
    return _saveHistory(list);
  }

  function _removeAttempts(ids) {
    const drop = new Set(ids);
    return _saveHistory(_loadHistory().filter(a => !drop.has(a.id)));
  }

  function _fmtScore(n) {
    return (Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, '');
  }

  function _fmtDateTime(ts, withSeconds) {
    if (!ts) return '—';
    const d = new Date(ts);
    const p = v => String(v).padStart(2, '0');
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' · ' +
      p(d.getHours()) + ':' + p(d.getMinutes()) + (withSeconds ? ':' + p(d.getSeconds()) : '');
  }

  function _fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec));
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), r = sec % 60;
    if (h) return h + 'h ' + String(m).padStart(2, '0') + 'm';
    if (m) return m + 'm ' + String(r).padStart(2, '0') + 's';
    return r + 's';
  }

  // --- Default sample text (shown in the editor textarea) ---
  const DEFAULT_TEXT = `'IELTS Grammar
When we went back to the bookstore, the bookseller _ the book we wanted.
A. sold
*B. had sold
C. sells
D. has sold
Note: The earlier completed sale uses the past perfect.

'Administrative Law - Organizational Hierarchies
According to standard government structures, which entity directly oversees the provincial People's Committees?
A. The National Assembly
*B. The Central Government
C. The Ministry of Justice
D. Local Councils`;

  /* ==========================================================
     RENDER / DESTROY (module contract)
     ========================================================== */

  window.addEventListener('hubLanguageChanged', event => {
    const next = event.detail === 'vi' ? 'vi' : 'en';
    if (quizLanguage === next) return;
    quizLanguage = next;
    if (!_container) return;
    if (!_container.querySelector('.sq-room,.quiz-header-row')) {
      render(_container);
      return;
    }
    if (_mode === 'edit-saved' && editDraft) {
      if (_container.querySelector('#sq-edit-form')?.dataset.saving) return;
      _captureEdit();
    }
    const fields = Array.from(_container.querySelectorAll('input[id],textarea[id],select[id]'))
      .filter(el => el.type !== 'file')
      .map(el => ({id:el.id, value:el.value, checked:el.checked}));
    const settingsOpen = _container.querySelector('.sq-settings')?.open;
    const openModal = _container.querySelector('.ai-modal-overlay[style*="flex"],.hub-quiz-share-overlay[style*="flex"]')?.id;
    const shareCode = _container.querySelector('#hub-quiz-share-code-display')?.textContent;
    const dialog = _container.querySelector('dialog[open]')?.classList.contains('sq-notebook') ? 'notebook'
      : _container.querySelector('dialog[open]') ? 'map' : null;
    _renderApp();
    for (const field of (_mode === 'edit-saved' ? [] : fields)) {
      const el = document.getElementById(field.id);
      if (el && _container.contains(el)) {
        el.value = field.value;
        if (el.type === 'checkbox') el.checked = field.checked;
      }
    }
    if (settingsOpen) _container.querySelector('.sq-settings').open = true;
    if (openModal) document.getElementById(openModal).style.display = 'flex';
    if (shareCode) _container.querySelector('#hub-quiz-share-code-display').textContent = shareCode;
    _container.querySelector('#sq-search')?.dispatchEvent(new Event('input'));
    if (dialog) _container.querySelector('[data-do="'+dialog+'"]')?.click();
  });

  async function render(container) {
    _container = container;
    container.addEventListener('error', _imageLoadFailed, true);

    // 1) Show loading state immediately
    container.innerHTML =
      '<div class="tab-content quiz-app" style="display:flex;align-items:center;justify-content:center;min-height:300px">' +
        '<div class="hub-notes-loading" style="font-family:var(--font-mono);color:var(--text-muted);font-size:0.85rem">' +
          `<span class="hub-notes-loading-dot">●</span> ${qt("Loading decks...", "Đang tải bộ đề...")}` +
        '</div>' +
      '</div>';

    // 2) Await data (async — may hit Firestore)
    const request = ++libraryRequest;
    let data;
    try {
      data = await HubDB.loadQuizData();
      if (!Array.isArray(data.decks)) throw new Error('Invalid quiz library');
    } catch {
      if (_container !== container || request !== libraryRequest) return;
      container.innerHTML = `<div class="quiz-app"><p>${qt("Could not load your quiz library. Check your connection and account, then try again.", "Chưa đọc được thư viện Quiz. Kiểm tra kết nối và tài khoản rồi thử lại.")}</p><button class="btn btn-primary">${qt("Reload library", "Tải lại thư viện")}</button></div>`;
      container.querySelector('button').onclick = () => render(container);
      return;
    }
    if (_container !== container || request !== libraryRequest) return;
    editDraft = null;
    _decks = data.decks;
    libraryOwner = data.owner || null;
    localLibrary = !!data.localOnly;
    if (_container !== container) return;

    _mode = 'library';
    _quizData = null;
    _currentDeck = null;
    _answeredMap = {};
    _selectedMap = {};
    _testMode = false;
    _testTimerId = null;
    _shuffle = false;
    _renderApp();
    checkUrlForSharedQuiz();
  }

  function destroy() {
    _container?.removeEventListener('error', _imageLoadFailed, true);
    _stopTestTimer();
    _destroyHighlighter();
    activeListeners?.abort();
    editDraft = null;
    _decks = null;
    _container = null;
  }

  /* ==========================================================
     MAIN RENDER DISPATCHER
     ========================================================== */

  function _renderApp() {
    if (!_container) return;

    switch (_mode) {
      case 'edit-saved': _renderSavedEditor(); break;
      case 'editor':
        _renderEditorMode();
        break;
      case 'play':
        _renderPlayMode();
        break;
      case 'mode-select':
        _renderModeSelect();
        break;
      case 'history':
        _renderHistoryMode();
        break;
      default:
        _renderLibraryMode();
    }
  }

  /* ==========================================================
     DECK MANAGEMENT (HubDB cloud sync with localStorage fallback)
     ========================================================== */

  /**
   * Load all saved decks from HubDB (Firestore when online,
   * localStorage fallback otherwise). Populates the in-memory
   * `_decks` array used by all CRUD operations in this session.
   */
  let libraryOwner = null;
  let libraryRequest = 0;
  let localLibrary = false;

  function _saveDecks(change) {
    HubDB.saveQuizData({decks:_decks},change,libraryOwner).then(status => {
      if (_container && status === 'pending') _showToast(qt("Saved on this device. Waiting to sync.", "Đã lưu trên thiết bị. Đang chờ đồng bộ."));
    }).catch(() => {
      if (_container) _showToast(qt("Could not save the deck. Check device storage and your account.", "Chưa lưu được bộ đề. Kiểm tra dung lượng thiết bị và tài khoản."));
    });
  }

  /**
   * Add a new deck to the in-memory array and persist.
   * @param {string} title
   * @param {Object} parsed — output of parseQuizText(): { sections, errors }
   * @returns {Object} the newly created deck
   */
  function _addDeck(title, parsed) {
    var deck = {
      id: String(Date.now()),
      title: title.trim(),
      sections: indexSections(parsed.sections),
      createdAt: Date.now()
    };
    _decks.unshift(deck); // Newest first
    _saveDecks({id:deck.id,deck});
    return deck;
  }

  /**
   * Delete a deck by its id from the in-memory array and persist.
   * @param {string} id
   */
  function _deleteDeck(id) {
    _clearPracticeProgress(id);
    try { localStorage.removeItem('hub_quiz_marks_' + id); } catch {}
    _decks = _decks.filter(function (d) { return d.id !== id; });
    _saveDecks({id,deck:null});
  }

  /**
   * Retrieve a single deck by id from the in-memory array.
   * @param {string} id
   * @returns {Object|undefined}
   */
  function _getDeckById(id) {
    return _decks.find(function (d) { return d.id === id; });
  }

  /* ==========================================================
     STATE 1 — DECK LIBRARY
     Grid of glassmorphism cards, one per saved deck.
     ========================================================== */

  function _renderLibraryMode() {
    if (!_container) return;

    var decks = _decks || [];
    var hasDecks = decks.length > 0;
    var historyCount = _loadHistory().length;

    let gridHtml = '';

    if (hasDecks) {
      gridHtml = `
        <div class="deck-grid">
          ${decks.map(deck => {
            const saved = _loadPracticeProgress(deck.id);
            const done = Object.values(saved?.answeredMap || {}).filter(s => s === "correct" || s === "incorrect").length;
            const questionCount = deck.sections.reduce((sum, s) => sum + s.questions.length, 0);
            const sectionCount = deck.sections.length;
            const noteCount = deck.sections.reduce((n,s) => n + s.questions.filter(q => typeof q.explanation === 'string' && q.explanation.trim()).length, 0);
            return `
              <div class="deck-card glass-card" data-deck-id="${_escAttr(deck.id)}">
                <div class="deck-card-top">
                  <h3 class="deck-card-title">${_esc(deck.title)}</h3>
                  <button class="deck-delete-btn" data-action="delete" data-deck-id="${_escAttr(deck.id)}"
                          title="${qt("Delete deck", "Xóa bộ đề")}" aria-label="${qt("Delete ", "Xóa ")}${_escAttr(deck.title)}">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                      <path d="M3 5h10M6 5V3h4v2M5 5v8a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V5"
                            stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                </div>
                <p class="deck-card-meta">
                  ${questionCount} ${qt("questions", "câu")} · ${sectionCount} ${qt("sections", "phần")}
                  &middot; ${noteCount}/${questionCount} ${qt("with Note", "c\u00f3 Note")}
                  ${saved ? `<br>${saved.finished ? qt("Last session", "Phiên gần nhất") : qt("In progress", "Đang học")} · ${done}/${saved.shuffledQuestions?.reduce((n,s) => n+s.questions.length,0) || questionCount} ${qt("questions answered", "câu đã trả lời")}` : ''}
                </p>
                <div class="deck-card-actions">
                  <button class="deck-play-btn" data-action="play" data-deck-id="${_escAttr(deck.id)}">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                      <polygon points="4,2 14,8 4,14"/>
                    </svg>
                    ${saved ? qt("Open saved session", "Mở phiên đã lưu") : qt("Start studying", "Bắt đầu học")}
                  </button>
                  <button type="button" class="hub-quiz-share-btn" data-action="edit" data-deck-id="${_escAttr(deck.id)}" aria-label="${_escAttr(qt('Edit deck: ','Sửa bộ đề: ') + deck.title)}" title="${qt('Edit deck','Sửa bộ đề')}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 10-1 4 4-1 8-8-3-3-8 8Zm6-6 3 3" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg></button>
                  <button class="hub-quiz-share-btn" data-action="share" data-deck-id="${_escAttr(deck.id)}"
                          title="${qt("Share this deck", "Chia sẻ bộ đề")}" aria-label="${qt("Share ", "Chia sẻ ")}${_escAttr(deck.title)}">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                      <path d="M6 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0z" fill="currentColor"/>
                      <path d="M11 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0z" fill="currentColor"/>
                      <path d="M11 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0z" fill="currentColor"/>
                      <path d="M6.5 7l3-2M6.5 9l3 2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                    </svg>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    _container.innerHTML = `
      <div class="tab-content quiz-app quiz-library">
        <div class="quiz-library-masthead">
        <!-- Header row -->
        <div class="quiz-header-row">
          <h2 class="section-header" style="margin-bottom:0;">${qt("Quiz library", "Thư viện Quiz")}</h2>
          <span class="quiz-badge">${hasDecks ? decks.length + qt(decks.length === 1 ? ' deck' : ' decks', ' bộ đề') : qt("Empty", "Trống")}</span>
        </div>

        ${localLibrary ? `<p class="deck-card-meta">${qt("Showing the library saved on this device.", "Đang xem thư viện lưu trên thiết bị.")}</p>` : ''}
        <!-- Create & AI buttons (always visible) -->
        <div class="quiz-library-actions">
          <button class="btn btn-primary deck-create-btn" id="btn-create-deck">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <line x1="9" y1="3" x2="9" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              <line x1="3" y1="9" x2="15" y2="9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            ${qt("Create deck", "Tạo bộ đề")}
          </button>
          <button class="btn btn-secondary deck-ai-btn" id="btn-ai-generate">
            <span class="ai-btn-icon">✨</span> ${qt("AI Generate", "Tạo bằng AI")}
          </button>
          <button class="btn btn-secondary deck-history-btn" id="btn-open-history">
            <span aria-hidden="true">🗂️</span> ${qt("Attempt vault", "Kho đề đã thi")}
            <span class="qh-count-pill" aria-label="${historyCount} ${qt("attempts", "lượt")}">${historyCount}</span>
          </button>
        </div>

        </div>

        ${hasDecks ? `<div class="sq-config"><label>${qt("Find a deck", "Tìm bộ đề")} <input type="search" id="sq-search" placeholder="${qt("Deck name", "Tên bộ đề")}"></label><label><input type="checkbox" id="sq-ongoing"> ${qt("In progress", "Đang học")}</label></div><p hidden id="sq-no-decks">${qt("No matching decks.", "Không tìm thấy bộ đề phù hợp.")}</p>` : ''}
        ${hasDecks ? gridHtml : `
          <!-- Empty state -->
          <div class="empty-state">
            <div class="empty-state-icon">📝</div>
            <h3>${qt("No decks yet", "Chưa có bộ đề")}</h3>
            <p>${qt("Create your first quiz deck by pasting formatted text.", "Dán văn bản theo mẫu để tạo bộ đề đầu tiên.")}</p>
            <button class="btn btn-primary" id="btn-create-first">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <line x1="9" y1="3" x2="9" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                <line x1="3" y1="9" x2="15" y2="9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
              ${qt("Create Your First Deck", "Tạo bộ đề đầu tiên")}
            </button>
          </div>
        `}

        <!-- Import / Join Section -->
        <div class="hub-quiz-import-section glass-card">
          <div class="hub-quiz-import-header">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style="flex-shrink:0;">
              <path d="M9 14V4M5 8l4-4 4 4" stroke="var(--accent-primary)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M3 11v3a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-3" stroke="var(--accent-primary)" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <span class="hub-quiz-import-title">${qt("Import Shared Deck", "Nhập bộ đề được chia sẻ")}</span>
          </div>
          <div class="hub-quiz-import-row">
            <span class="hub-quiz-import-prefix">#</span>
            <input type="text" id="hub-quiz-import-input" class="hub-quiz-import-input"
                   placeholder="${qt("ENTER ACCESS CODE", "NHẬP MÃ CHIA SẺ")}" maxlength="6" spellcheck="false" autocomplete="off">
            <button class="hub-quiz-import-btn" id="hub-quiz-import-btn">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M5 8l2 2 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              ${qt("Import", "Nhập")}
            </button>
          </div>
          <div class="hub-quiz-import-status" id="hub-quiz-import-status"></div>
        </div>

        <!-- Share Modal (hidden by default) -->
        <div class="hub-quiz-share-overlay" id="hub-quiz-share-overlay" style="display:none;">
          <div class="hub-quiz-share-modal glass-card">
            <div class="hub-quiz-share-header">
              <h3 class="hub-quiz-share-title">${qt("Deck Shared", "Đã chia sẻ bộ đề")}</h3>
              <button class="hub-quiz-share-close" id="hub-quiz-share-close" aria-label="${qt("Close", "Đóng")}">&times;</button>
            </div>
            <div class="hub-quiz-share-body">
              <p class="hub-quiz-share-desc">${qt("Share this code or link with others to let them import this deck.", "Gửi mã hoặc liên kết này để người khác nhập bộ đề.")}</p>
              <div class="hub-quiz-share-code-display" id="hub-quiz-share-code-display">------</div>
              <div class="hub-quiz-share-link-row">
                <input type="text" class="hub-quiz-share-link-input" id="hub-quiz-share-link-input" readonly
                       placeholder="https://...">
                <button class="hub-quiz-share-copy-btn" id="hub-quiz-share-copy-btn">
                  ${qt("Copy Link", "Sao chép liên kết")}
                </button>
              </div>
              <div class="hub-quiz-share-feedback" id="hub-quiz-share-feedback"></div>
            </div>
            <div class="hub-quiz-share-footer">
              <button class="btn btn-ghost" id="hub-quiz-share-done">${qt("Done", "Xong")}</button>
            </div>
          </div>
        </div>

        <!-- AI Generator Modal (hidden by default) -->
        <div class="ai-modal-overlay" id="ai-modal-overlay" style="display:none;">
          <div class="ai-modal glass-card">
            <div class="ai-modal-header">
              <h3><span class="ai-modal-icon">✨</span> ${qt("AI Quiz Generator", "Tạo bộ đề bằng AI")}</h3>
              <button class="ai-modal-close" id="btn-ai-close" aria-label="${qt("Close", "Đóng")}">&times;</button>
            </div>
            <div class="ai-modal-body">
              <div class="form-group">
                <label for="ai-deck-title">${qt("Deck Title", "Tên bộ đề")}</label>
                <input type="text" id="ai-deck-title" class="form-group input" placeholder="${qt("e.g., Biology 101, SAT Math...", "VD: Sinh học, Toán SAT...")}" autocomplete="off">
              </div>
              <div class="form-group">
                <label for="ai-quiz-content">${qt("Quiz Content", "Nội dung câu hỏi")}</label>
                <textarea id="ai-quiz-content" class="quiz-textarea glass ai-textarea" placeholder="${qt("Paste your Quiz questions and options here...", "Dán câu hỏi và các lựa chọn vào đây...")}" spellcheck="false"></textarea>
              </div>
              <div class="form-group">
                <label for="ai-quiz-key">${qt("Answer Key", "Đáp án đúng")} <span class="ai-label-hint">${qt("(Optional — leave blank to let AI solve it)", "(Tùy chọn — để trống để AI giải)")}</span></label>
                <textarea id="ai-quiz-key" class="quiz-textarea glass ai-textarea-key" placeholder="${qt("Paste Answer Key here (Optional - Leave blank to let AI solve it)", "Dán đáp án vào đây (có thể để trống)")}" spellcheck="false"></textarea>
              </div>
            </div>
            <div class="ai-modal-footer">
              <span class="ai-footer-hint" id="ai-status-hint">${qt("Powered by Gemini", "Sử dụng Gemini")}</span>
              <div class="ai-modal-actions">
                <button class="btn btn-ghost" id="btn-ai-cancel">${qt("Cancel", "Hủy")}</button>
                <button class="btn btn-primary" id="btn-ai-generate-confirm">
                  <span id="ai-generate-btn-text">${qt("⚡ Generate Quiz", "⚡ Tạo câu hỏi")}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    // --- Bind events ---

    function filterDecks() {
      const query = _container.querySelector('#sq-search').value.trim().toLocaleLowerCase();
      const ongoing = _container.querySelector('#sq-ongoing').checked;
      let visible = 0;
      _container.querySelectorAll('.deck-grid .deck-card').forEach(card => {
        const deck = _getDeckById(card.dataset.deckId);
        const saved = ongoing && _loadPracticeProgress(deck.id);
        const show = deck.title.toLocaleLowerCase().includes(query) && (!ongoing || (saved && !saved.finished));
        card.style.display = show ? '' : 'none';
        if (show) visible++;
      });
      _container.querySelector('#sq-no-decks').hidden = visible > 0;
    }
    _container.querySelector('#sq-search')?.addEventListener('input',filterDecks);
    _container.querySelector('#sq-ongoing')?.addEventListener('change',filterDecks);
    // Create deck buttons (header + empty state)
    const btnCreate = _container.querySelector('#btn-create-deck');
    const btnCreateFirst = _container.querySelector('#btn-create-first');
    if (btnCreate)  btnCreate.addEventListener('click', () => { _mode = 'editor'; _renderApp(); });
    if (btnCreateFirst) btnCreateFirst.addEventListener('click', () => { _mode = 'editor'; _renderApp(); });
    _container.querySelector('#btn-open-history')?.addEventListener('click', () => _openHistory('library', 'all'));

    // Play, Share, and Delete buttons on deck cards (delegated)
    _container.querySelector('.deck-grid')?.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      e.stopPropagation();
      var action = btn.dataset.action;
      var id = btn.dataset.deckId;
      if (action === 'play') _handlePlayDeck(id);
      else if (action === 'edit') _beginDeckEdit(id);
      else if (action === 'share') _handleShareDeck(id);
      else if (action === 'delete') _handleDeleteDeck(id);
    });

    // --- AI Generator events ---
    const btnAI = _container.querySelector('#btn-ai-generate');
    const modalOverlay = _container.querySelector('#ai-modal-overlay');
    const btnAIClose = _container.querySelector('#btn-ai-close');
    const btnAICancel = _container.querySelector('#btn-ai-cancel');
    const btnAIGenerate = _container.querySelector('#btn-ai-generate-confirm');

    if (btnAI && modalOverlay) {
      btnAI.addEventListener('click', () => { modalOverlay.style.display = 'flex'; });
    }
    const hideModal = () => { if (modalOverlay) { modalOverlay.style.display = 'none'; _aiGenerating = false; } };
    if (btnAIClose) btnAIClose.addEventListener('click', hideModal);
    if (btnAICancel) btnAICancel.addEventListener('click', hideModal);
    if (modalOverlay) {
      modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) hideModal(); });
    }
    if (btnAIGenerate) {
      btnAIGenerate.addEventListener('click', () => _handleAIGenerate());
    }

    // --- Import quiz events ---
    const importBtn = _container.querySelector('#hub-quiz-import-btn');
    const importInput = _container.querySelector('#hub-quiz-import-input');
    if (importBtn && importInput) {
      importBtn.addEventListener('click', () => _handleImportQuiz());
      importInput.addEventListener('keydown', (e) => {
        // Auto-uppercase as user types
        if (e.key >= 'a' && e.key <= 'z') {
          setTimeout(() => {
            importInput.value = importInput.value.toUpperCase();
          }, 0);
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          _handleImportQuiz();
        }
      });
    }

    // --- Share modal close events (use _container.query for reliability) ---
    var shareOverlay2 = _container.querySelector('#hub-quiz-share-overlay');
    var shareClose = _container.querySelector('#hub-quiz-share-close');
    var shareDone = _container.querySelector('#hub-quiz-share-done');
    if (shareOverlay2 && shareClose) {
      shareClose.addEventListener('click', function () {
        shareOverlay2.style.display = 'none';
      });
    }
    if (shareOverlay2 && shareDone) {
      shareDone.addEventListener('click', function () {
        shareOverlay2.style.display = 'none';
      });
    }
    if (shareOverlay2) {
      shareOverlay2.addEventListener('click', function (e) {
        if (e.target === shareOverlay2) shareOverlay2.style.display = 'none';
      });
    }

    // --- Copy link button ---
    const copyBtn = _container.querySelector('#hub-quiz-share-copy-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const linkInput = _container.querySelector('#hub-quiz-share-link-input');
        if (!linkInput) return;
        linkInput.select();
        linkInput.setSelectionRange(0, 99999);
        try {
          document.execCommand('copy');
          const fb = _container.querySelector('#hub-quiz-share-feedback');
          if (fb) {
            fb.textContent = qt("✓ Link copied to clipboard!", "✓ Đã sao chép liên kết!");
            fb.style.color = 'var(--success)';
            fb.style.textShadow = '0 0 8px rgba(68, 255, 136, 0.5)';
            setTimeout(() => { if (fb) fb.textContent = ''; }, 3000);
          }
        } catch (_) {}
      });
    }
  }

  /* ==========================================================
     HANDLE PLAY DECK
     ========================================================== */

  function _handlePlayDeck(deckId) {
    const deck = _getDeckById(deckId);
    if (!deck) {
      console.warn('[Quiz] Deck not found:', deckId);
      _renderLibraryMode();
      return;
    }

    _currentDeck = deck;
    _quizData = { sections: indexSections(deck.sections) };
    _mode = 'mode-select';
    _answeredMap = {};
    _selectedMap = {};
    _testMode = false;
    _shuffle = false;
    _renderApp();
    _container.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ==========================================================
     HANDLE DELETE DECK
     ========================================================== */

  function _handleDeleteDeck(deckId) {
    const deck = _getDeckById(deckId);
    if (!deck) return;

    if (!confirm(`${qt("Delete ", "Xóa ")}"${deck.title}"? ${qt("This cannot be undone.", "Thao tác này không thể hoàn tác.")}`)) return;

    _deleteDeck(deckId);
    _renderLibraryMode();
  }

  /* ==========================================================
     STATE 2 — DECK EDITOR
     (Modified from the original input mode — adds title field)
     ========================================================== */

  // Edit an existing deck in place without replacing question/option identities or
  // modifying a saved practice snapshot, notebook, marks, or submitted attempt.
  function _beginDeckEdit(id) {
    const deck = _getDeckById(id);
    if (!deck) return;
    editDraft = JSON.parse(JSON.stringify(deck));
    editIndex = 0; _mode = 'edit-saved'; _renderApp();
  }
  function _draftRows() {
    return editDraft.sections.flatMap(s => s.questions.map(q => ({ section: s.title, q })));
  }
  function _captureEdit() {
    const f = _container?.querySelector('#sq-edit-form');
    if (!f || !editDraft) return;
    const val = id => f.querySelector('#sq-edit-' + id).value;
    const { q } = _draftRows()[editIndex];
    editDraft.title = val('title');
    if (val('prompt') !== plain(q.text)) q.text = val('prompt').replace(/\r?\n/g,'<br />');
    const inputs = f.querySelectorAll('[data-edit-option]');
    const correct = f.querySelectorAll('[data-edit-correct]');
    q.options.forEach((o, i) => {
      if (inputs[i].value !== plain(o.text)) o.text = inputs[i].value.replace(/\r?\n/g,'<br />');
      o.isCorrect = correct[i].checked;
    });
    for (const [key, id] of [['explanation','note'], ['imageUrl','image'], ['imageAlt','alt']]) {
      const value = val(id).trim();
      if (value) q[key] = value; else delete q[key];
    }
  }
  function _renderSavedEditor() {
    if (!editDraft) { _mode = 'library'; return _renderLibraryMode(); }
    const items = _draftRows(), row = items[editIndex];
    if (!row) { editDraft = null; _mode = 'library'; return _renderLibraryMode(); }
    const q = row.q;
    _container.innerHTML = `<div class="tab-content quiz-app"><form class="sq-edit-form glass-card" id="sq-edit-form" novalidate>
      <header class="quiz-header-row"><h2 class="section-header">${qt('Edit deck','Sửa bộ đề')}</h2></header>
      <label>${qt('Deck title','Tên bộ đề')}<input id="sq-edit-title" value="${_escAttr(editDraft.title)}" required></label>
      <label>${qt('Choose a question','Chọn câu để sửa')}<select id="sq-edit-question">${items.map(({section,q: item},i) =>
        `<option value="${i}" ${i === editIndex ? 'selected' : ''}>${i+1}. ${_esc(section)} · ${_esc(plain(item.text).slice(0,64))}</option>`).join('')}</select></label>
      <label>${qt('Question','Câu hỏi')}<textarea id="sq-edit-prompt" rows="3" required>${_esc(plain(q.text))}</textarea></label>
      <fieldset><legend>${qt('Answers · tick the correct option(s)','Đáp án · tích các lựa chọn đúng')}</legend>
      ${q.options.map((o,i) => `<div class="sq-edit-choice"><label><input type="checkbox" data-edit-correct aria-label="${_escAttr(qt('Correct answer ','Đáp án đúng ') + o.letter)}" ${o.isCorrect ? 'checked' : ''}>${_esc(o.letter)}</label>
      <textarea data-edit-option id="sq-edit-option-${i}" rows="1" aria-label="${_escAttr(qt('Answer ','Đáp án ') + o.letter)}" required>${_esc(plain(o.text))}</textarea></div>`).join('')}</fieldset>
      <label>${qt('Image link (HTTPS)','Liên kết ảnh (HTTPS)')}<input id="sq-edit-image" type="url" maxlength="2048" placeholder="https://…" value="${_escAttr(q.imageUrl || '')}"></label>
      <label>${qt('Image description','Mô tả ảnh')}<input id="sq-edit-alt" maxlength="240" value="${_escAttr(q.imageAlt || '')}"></label>
      <button type="button" class="btn btn-ghost" id="sq-edit-remove-image">${qt('Remove image','X\u00f3a \u1ea3nh')}</button>
      <div class="sq-edit-preview">${quizFigureHtml(q)}</div>
      <label>Note · ${qt('explanation','giải thích')}<textarea id="sq-edit-note" rows="3">${_esc(q.explanation || '')}</textarea></label>
      <p>${qt('Changes apply to new sessions. Saved sessions and submitted scores are kept as they were.', 'Thay đổi áp dụng cho lượt học mới. Phiên đang lưu và kết quả đã nộp vẫn giữ nguyên.')}</p>
      <div role="alert" id="sq-edit-error"></div>
      <div class="quiz-actions"><button class="btn btn-primary" type="submit">${qt('Save changes','Lưu thay đổi')}</button>
      <button type="button" class="btn btn-ghost" id="sq-edit-cancel">${qt('Cancel','Hủy')}</button></div></form></div>`;
    const form = _container.querySelector('#sq-edit-form');
    form.querySelector('#sq-edit-question').onchange = e => {
      _captureEdit(); editIndex = Number(e.target.value); _renderSavedEditor(); _container.querySelector('#sq-edit-question').focus();
    };
    form.querySelector('#sq-edit-cancel').onclick = () => { editDraft = null; _mode = 'library'; _renderApp(); };
    function preview() {
      const imageUrl = form.querySelector('#sq-edit-image').value.trim();
      const imageAlt = form.querySelector('#sq-edit-alt').value.trim();
      form.querySelector('.sq-edit-preview').innerHTML = quizFigureHtml({ imageUrl, imageAlt });
    }
    form.querySelector('#sq-edit-remove-image').onclick = () => {
      form.querySelector('#sq-edit-image').value = '';
      form.querySelector('#sq-edit-alt').value = '';
      preview();
    };
    form.querySelector('#sq-edit-image').onchange = preview;
    form.querySelector('#sq-edit-alt').onchange = preview;
    form.onsubmit = async e => {
      e.preventDefault();
      if (form.dataset.saving) return;
      _captureEdit();
      if (!editDraft.title.trim()) { form.querySelector('#sq-edit-error').textContent = qt('Enter a title.','Nhập tên bộ đề.'); form.querySelector('#sq-edit-title').focus(); return; }
      const rows = _draftRows();
      for (let i = 0; i < rows.length; i++) {
        const item = rows[i].q;
        const msg = !plain(item.text).trim() || item.options.some(o => !plain(o.text).trim()) || !item.options.some(o => o.isCorrect)
          ? qt('Enter a question, fill in every answer and tick at least one correct option.', 'Điền câu hỏi, các lựa chọn và tích ít nhất một đáp án đúng.')
          : (item.imageUrl && !quizImageUrl(item.imageUrl)) || (item.imageAlt && (!item.imageUrl || item.imageAlt.length > 240))
          ? qt('Check the HTTPS image link and its optional description. To remove the image, clear both fields.', 'Kiểm tra liên kết HTTPS và mô tả ảnh. Để xóa ảnh, hãy xóa cả hai ô.') : '';
        if (msg) { editIndex = i; _renderSavedEditor(); _container.querySelector('#sq-edit-error').textContent = msg; return; }
      }
      editDraft.title = editDraft.title.trim();
      const saved = editDraft, next = _decks.map(d => d.id === saved.id ? saved : d);
      form.dataset.saving = '1';
      const controls = [...form.querySelectorAll('input,select,textarea,button')];
      controls.forEach(el => { el.disabled = true; });
      try {
        const status = await HubDB.saveQuizData({decks: next}, {id: saved.id, deck: saved}, libraryOwner);
        if (_mode !== 'edit-saved' || editDraft !== saved || !_container) return;
        _decks = next; editDraft = null; _mode = 'library'; _renderApp();
        _showToast(status === 'pending' ? qt('Saved on this device; sync pending.','Đã lưu trên thiết bị; đang chờ đồng bộ.') : qt('Deck updated.','Đã cập nhật bộ đề.'));
      } catch {
        if (!form.isConnected) return;
        form.querySelector('#sq-edit-error').textContent = qt('Not saved. Check storage or your connection, then retry.','Chưa lưu được. Kiểm tra dung lượng hoặc kết nối rồi thử lại.');
        delete form.dataset.saving;
        controls.forEach(el => { el.disabled = false; });
      }
    };
  }

  function _renderEditorMode() {
    if (!_container) return;

    _container.innerHTML = `
      <div class="tab-content quiz-app">
        <!-- Header -->
        <div class="quiz-header-row">
          <button class="btn btn-ghost" id="btn-back-library" style="padding:6px 14px;">
            ${qt("⬅ Back", "⬅ Quay lại")}
          </button>
          <h2 class="section-header" style="margin-bottom:0;">${qt("Create deck", "Tạo bộ đề")}</h2>
          <span class="quiz-badge">${qt("Editor", "Soạn bộ đề")}</span>
        </div>

        <!-- Deck Title Input -->
        <div class="form-group">
          <label for="deck-title-input">${qt("Deck Title", "Tên bộ đề")}</label>
          <input
            type="text"
            id="deck-title-input"
            class="form-group input"
            placeholder="${qt("e.g., IELTS Grammar, History 101, SAT Vocabulary...", "VD: Ngữ pháp IELTS, Lịch sử...")}"
            autocomplete="off"
          >
        </div>

        <!-- Hidden file input (triggered by button in action bar) -->
        <input type="file" id="hub-quiz-file-upload" accept=".txt,.md,.docx" style="display:none;">

        <!-- Info card -->
        <div class="quiz-info glass-card">
          <div class="quiz-info-icon">📋</div>
          <div class="quiz-info-text">
            <p>${qt("Paste your quiz text below using the supported format:", "Dán nội dung theo định dạng sau:")}</p>
            <code>'${qt("Section Title", "Tiêu đề phần")}</code> ${qt("starts a section —", "bắt đầu một phần —")}
            <code>${qt("*B. answer", "*B. đáp án")}</code> ${qt("marks the correct option.", "đánh dấu đáp án đúng.")}
            ${qt("Questions are separated by blank lines.", "Các câu hỏi cách nhau bằng dòng trống.")}
            <p><code>Image: https://example.org/diagram.png</code><br><code>ImageAlt: ${qt("Diagram description", "Mô tả sơ đồ")}</code><br>
            ${qt("Optional: put the image link below its question before A. The image is visible while answering, including in Test. Use a direct public HTTPS image URL; no local paths or attachments.", "Không bắt buộc: đặt liên kết ảnh dưới câu hỏi, trước A. Ảnh hiện ngay khi làm bài, kể cả Kiểm tra. Dùng URL HTTPS trực tiếp của ảnh; không dùng đường dẫn trên máy hay tệp đính kèm.")}</p>
            <p style="margin-top:.35rem;"><code>Note: ${qt("explanation", "gi\u1ea3i th\u00edch")}</code> ${qt("Optional, after the options; may span lines. Open the hint in Practice, or see it after submitting a Test.", "Kh\u00f4ng b\u1eaft bu\u1ed9c, sau c\u00e1c \u0111\u00e1p \u00e1n; c\u00f3 th\u1ec3 vi\u1ebft nhi\u1ec1u d\u00f2ng. M\u1edf g\u1ee3i \u00fd khi luy\u1ec7n t\u1eadp; khi ki\u1ec3m tra, Note ch\u1ec9 hi\u1ec7n sau khi n\u1ed9p.")}</p>
          </div>
        </div>

        <!-- Textarea -->
        <textarea
          class="quiz-textarea glass"
          id="quiz-textarea"
          placeholder="${qt("Paste your quiz text here...", "Dán nội dung bộ đề vào đây...")}"
          spellcheck="false"
        >${_esc(DEFAULT_TEXT)}</textarea>

        <!-- Action buttons -->
        <div class="quiz-actions">
          <button class="btn btn-primary quiz-generate-btn" id="btn-save-deck">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M2 9l4 4 8-8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            ${qt("Save Deck", "Lưu bộ đề")}
          </button>
          <button class="btn btn-ghost" id="sq-preview-images" type="button">${qt('Preview images','Xem trước ảnh')}</button>
          <button class="btn btn-ghost" id="hub-quiz-import-file-btn" type="button">
            ${qt("📂 Import File", "📂 Nhập tệp")}
          </button>
          <button class="btn btn-ghost" id="btn-reset-default">
            ${qt("↺ Load Sample", "↺ Nạp ví dụ")}
          </button>
          <button class="btn btn-ghost" id="btn-cancel-editor">
            ${qt("Cancel", "Hủy")}
          </button>
        </div>

        <section id="sq-image-previews" aria-live="polite"></section>
        <!-- Parse errors will appear here -->
        <div class="quiz-errors" id="quiz-errors" style="display:none;"></div>
      </div>
    `;

    // --- Bind events ---

    // Back to library
    const btnBack = _container.querySelector('#btn-back-library');
    if (btnBack) btnBack.addEventListener('click', () => { _mode = 'library'; _renderApp(); });

    // Cancel
    const btnCancel = _container.querySelector('#btn-cancel-editor');
    if (btnCancel) btnCancel.addEventListener('click', () => { _mode = 'library'; _renderApp(); });

    // Save Deck
    const btnSave = _container.querySelector('#btn-save-deck');
    if (btnSave) btnSave.addEventListener('click', () => _handleSaveDeck());

    _container.querySelector('#sq-preview-images').onclick = () => {
      const parsed = parseQuizText(_container.querySelector('#quiz-textarea').value);
      const preview = _container.querySelector('#sq-image-previews');
      preview.replaceChildren();
      if (parsed.errors.length) { _showErrors(parsed.errors); return; }
      _hideErrors();
      const matches = parsed.sections.flatMap(s => s.questions).map((q,i) => ({q,i})).filter(r => r.q.imageUrl);
      preview.innerHTML = matches.length ? matches.slice(0,10).map(({q,i}) =>
        `<p>${qt('Question','Câu')} ${i+1}: ${_esc(plain(q.text))}</p>${quizFigureHtml(q)}`).join('') +
        (matches.length > 10 ? `<p>${qt('Showing the first 10 images.','Đang hiển thị 10 ảnh đầu tiên.')}</p>` : '')
        : _esc(qt('No question has an Image: line yet.','Chưa có câu nào có dòng Image:.'));
    };

    // Load Sample
    const btnReset = _container.querySelector('#btn-reset-default');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        const ta = _container.querySelector('#quiz-textarea');
        if (ta) ta.value = DEFAULT_TEXT;
      });
    }

    // Keyboard shortcut: Ctrl+Enter to save
    const ta = _container.querySelector('#quiz-textarea');
    if (ta) {
      ta.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          _handleSaveDeck();
        }
      });
    }

    // Focus the title input
    setTimeout(() => {
      const titleInput = _container.querySelector('#deck-title-input');
      if (titleInput) titleInput.focus();
    }, 150);

    // --- Import File Logic ---
    const fileBtn = _container.querySelector('#hub-quiz-import-file-btn');
    const fileInput = _container.querySelector('#hub-quiz-file-upload');

    if (fileBtn && fileInput) {
      fileBtn.addEventListener('click', () => fileInput.click());

      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
          let text = '';
          const ext = file.name.split('.').pop().toLowerCase();

          if (ext === 'txt' || ext === 'md') {
            text = await _readFileAsText(file);
          } else if (ext === 'docx') {
            text = await _readDocxFile(file);
          } else {
            _showErrors([qt("Unsupported file type. Use .txt, .md, or .docx", "Không hỗ trợ loại tệp này. Hãy dùng .txt, .md hoặc .docx")]);
            fileInput.value = '';
            return;
          }

          // Populate textarea
          const ta = _container.querySelector('#quiz-textarea');
          if (ta) ta.value = text;

          // Auto-fill title from filename if empty
          const titleInput = _container.querySelector('#deck-title-input');
          if (titleInput && !titleInput.value.trim()) {
            titleInput.value = file.name.replace(/\.(txt|md|docx)$/i, '');
          }

          _showToast(qt("File imported: ", "Đã nhập tệp: ") + file.name);
        } catch (err) {
          console.error('[Quiz] File import failed:', err);
          _showErrors([qt("Failed to read file: ", "Không thể đọc tệp: ") + err.message]);
        } finally {
          fileInput.value = ''; // Allow re-importing same file
        }
      });
    }
  }

  /* ==========================================================
     HANDLE SAVE DECK — Parse text, validate, persist
     ========================================================== */

  function _handleSaveDeck() {
    if (!_container) return;

    const titleInput = _container.querySelector('#deck-title-input');
    const ta = _container.querySelector('#quiz-textarea');
    if (!titleInput || !ta) return;

    const title = titleInput.value.trim();
    const rawText = ta.value.trim();

    // --- Validation ---
    const errors = [];

    if (!title) {
      errors.push(qt("Please enter a deck title.", "Vui lòng nhập tên bộ đề."));
    }
    if (!rawText) {
      errors.push(qt("Please paste or type some quiz text.", "Vui lòng nhập hoặc dán nội dung câu hỏi."));
    }

    if (errors.length > 0) {
      _showErrors(errors);
      if (!title) {
        titleInput.focus();
        titleInput.style.borderColor = 'var(--danger)';
        setTimeout(() => { titleInput.style.borderColor = ''; }, 2000);
      }
      return;
    }

    // --- Parse ---
    const result = parseQuizText(rawText);

    // Show parse warnings (non-fatal)
    if (result.errors && result.errors.length > 0) {
      _showErrors(result.errors);
      return; // Do not silently save only the valid subset.
    } else {
      _hideErrors();
    }

    // Validate at least one question was parsed
    let totalQuestions = 0;
    (result.sections || []).forEach(function (section) {
      totalQuestions += section.questions.length;
    });
    if (totalQuestions === 0) {
      _showErrors([qt("No valid questions found. Check your formatting and try again.", "Không tìm thấy câu hỏi hợp lệ. Kiểm tra định dạng rồi thử lại.")]);
      return;
    }

    // --- Save to localStorage ---
    _addDeck(title, result);

    // --- Return to library ---
    _mode = 'library';
    _renderApp();
  }

  /* ==========================================================
     STATE 3 — MODE SELECT
     Choose between Practice and Test mode before playing.
     ========================================================== */

  function _renderModeSelect() {
    if (!_container || !_currentDeck) return;

    const deckTitle = _currentDeck.title;
    let totalQuestions = 0;
    (_currentDeck.sections || []).forEach(s => { totalQuestions += s.questions.length; });

    // Check for saved practice progress
    const progressData = _loadPracticeProgress(_currentDeck.id);
    const hasProgress = !!progressData;
    const deckHistoryCount = _loadHistory().filter(a => a.deckId === _currentDeck.id).length;

    _container.innerHTML = `
      <div class="tab-content quiz-app">
        <div class="quiz-header-row">
          <button class="btn btn-ghost" id="btn-back-from-select" style="padding:6px 14px;">${qt("← Back", "← Quay lại")}</button>
          <h2 class="section-header" style="margin-bottom:0;">${_esc(deckTitle)}</h2>
          <span class="quiz-badge">${totalQuestions} ${qt("questions", "câu")}</span>
        </div>

        <div class="qh-deck-link">
          <button class="btn btn-ghost" id="btn-deck-history"><span aria-hidden="true">🗂️</span> ${qt("Attempt history for this deck", "Lịch sử luyện thi của đề này")} (${deckHistoryCount})</button>
        </div>

        <div class="mode-select-container">
          <div class="mode-select-card glass-card" id="mode-practice">
            <div class="mode-select-icon">📝</div>
            <h3>${qt("Practice", "Luyện tập")}</h3>
            <p>${qt("Choose an answer, then select Check answer for feedback. Your session is saved on this device.", "Chọn đáp án rồi nhấn Kiểm tra để xem phản hồi. Phiên được lưu trên thiết bị.")}</p>
            <button class="btn btn-primary" id="btn-start-practice" data-mode="practice">
              ${hasProgress ? (progressData.finished ? qt("View results", "Xem kết quả") : qt("Resume practice", "Tiếp tục luyện tập")) : qt("Start practice", "Bắt đầu luyện tập")}
            </button>
            ${hasProgress ? `
              <button class="btn btn-ghost" id="btn-restart-practice" style="margin-top: 8px; width: 100%;" data-action="restart">
                ${qt("Start over", "Bắt đầu lại")}
              </button>
            ` : ''}
          </div>

          <div class="mode-select-card glass-card" id="mode-test">
            <div class="mode-select-icon">⏱️</div>
            <h3>${qt("Test", "Kiểm tra")}</h3>
            <p>${qt("Change your answers until you submit. Timed tests submit automatically when time runs out.", "Đổi lựa chọn bất cứ lúc nào trước khi nộp. Bài tự nộp khi hết giờ.")}</p>
            <div class="mode-test-time">
              <label for="test-time-input">${qt("Time limit in minutes (0 = unlimited)", "Giới hạn phút (0 = tự do)")}</label>
              <input type="number" id="test-time-input" class="form-group input" value="45" min="0" max="180" step="1">
            </div>
            <button class="btn btn-accent" data-mode="test">${qt("Start test", "Bắt đầu kiểm tra")}</button>
          </div>
        </div>

        <details class="sq-settings"><summary>${qt("New session options", "Tùy chọn cho phiên mới")}</summary>
        <div class="sq-config"><label>${qt("Layout", "Cách hiển thị")} <select id="sq-layout-choice"><option value="single">${qt("One question at a time", "Từng câu")}</option><option value="list">${qt("List", "Danh sách")}</option></select></label>
        <label><input id="sq-instant" type="checkbox"> ${qt("Check answers immediately in practice", "Chấm ngay khi chọn trong luyện tập")}</label></div>
        <div class="mode-shuffle-container glass-card">
          <div class="mode-shuffle-row">
            <div class="mode-shuffle-info">
              <span class="mode-shuffle-icon" aria-hidden="true">🔀</span>
              <div class="mode-shuffle-text">
                <span class="mode-shuffle-label">${qt("Shuffle questions", "Đảo câu hỏi")}</span>
                <span class="mode-shuffle-hint">${qt("Randomize question order within each section", "Thay đổi thứ tự câu trong mỗi phần")}</span>
              </div>
            </div>
            <label class="toggle-switch" title="${qt("Toggle shuffle questions", "Bật/tắt đảo câu hỏi")}">
              <input type="checkbox" id="hub-toggle-shuffle-qs" ${_shuffle ? 'checked' : ''}>
              <span class="toggle-track">
                <span class="toggle-thumb"></span>
              </span>
            </label>
          </div>

          <div class="mode-shuffle-row">
            <div class="mode-shuffle-info">
              <span class="mode-shuffle-icon" aria-hidden="true">🔀</span>
              <div class="mode-shuffle-text">
                <span class="mode-shuffle-label">${qt("Shuffle answers", "Đảo đáp án")}</span>
                <span class="mode-shuffle-hint">${qt("Randomize the answers for each question", "Thay đổi vị trí đáp án trong câu")}</span>
              </div>
            </div>
            <label class="toggle-switch" title="${qt("Toggle shuffle answers", "Bật/tắt đảo đáp án")}">
              <input type="checkbox" id="hub-toggle-shuffle-ans" ${_shuffleAnswers ? 'checked' : ''}>
              <span class="toggle-track">
                <span class="toggle-thumb"></span>
              </span>
            </label>
          </div>

          <!-- Phạm vi câu hỏi — Compact Unified Pill (matches toggle height) -->
          <div class="mode-shuffle-row mode-range-row">
            <div class="mode-shuffle-info">
              <span class="mode-shuffle-icon" aria-hidden="true">📍</span>
              <div class="mode-shuffle-text">
                <span class="mode-shuffle-label">${qt("Question range", "Phạm vi câu hỏi")}</span>
                <span class="mode-shuffle-hint">${qt("Select questions by number", "Chọn câu theo số thứ tự")} (1-${totalQuestions})</span>
              </div>
            </div>
            <div class="mode-range-pill" id="mode-range-pill">
              <input
                type="number"
                id="range-start-input"
                class="mode-range-input"
                placeholder="1"
                min="1"
                max="${totalQuestions}"
                step="1"
                inputmode="numeric"
                aria-label="${qt("Start question number", "Số câu bắt đầu")}"
              >
              <span class="mode-range-separator" aria-hidden="true">${qt("to", "đến")}</span>
              <input
                type="number"
                id="range-end-input"
                class="mode-range-input"
                placeholder="${totalQuestions}"
                min="1"
                max="${totalQuestions}"
                step="1"
                inputmode="numeric"
                aria-label="${qt("End question number", "Số câu kết thúc")}"
              >
            </div>
          </div>
        </div>
        </details>
      </div>
    `;

    // Back button
    const btnBack = _container.querySelector('#btn-back-from-select');
    if (btnBack) btnBack.addEventListener('click', () => { _mode = 'library'; _currentDeck = null; _renderApp(); });
    _container.querySelector('#btn-deck-history')?.addEventListener('click', () => _openHistory('mode-select', _currentDeck.id));

    // Validation helper for custom range
    function _validateAndGetRange() {
      const startInput = _container.querySelector('#range-start-input');
      const endInput = _container.querySelector('#range-end-input');

      const startVal = startInput ? startInput.value.trim() : '';
      const endVal = endInput ? endInput.value.trim() : '';

      // Empty = use full range
      if (!startVal && !endVal) {
        return { valid: true, start: 1, end: totalQuestions };
      }

      const start = parseInt(startVal, 10);
      const end = parseInt(endVal, 10);

      if (isNaN(start) || isNaN(end)) {
        alert(qt("Please enter valid numbers for both Start and End, or leave both blank.", "Nhập số bắt đầu và kết thúc hợp lệ, hoặc để trống cả hai."));
        return { valid: false };
      }

      if (start < 1 || start > totalQuestions) {
        alert(qt("Start question must be between 1 and ", "Số bắt đầu phải nằm trong khoảng từ 1 đến ") + totalQuestions + '.');
        return { valid: false };
      }

      if (end < 1 || end > totalQuestions) {
        alert(qt("End question must be between 1 and ", "Số kết thúc phải nằm trong khoảng từ 1 đến ") + totalQuestions + '.');
        return { valid: false };
      }

      if (start > end) {
        alert(qt("Start question cannot be greater than End question.", "Số bắt đầu phải nhỏ hơn hoặc bằng số kết thúc."));
        return { valid: false };
      }

      return { valid: true, start, end };
    }

    // Practice mode buttons
    const btnStartPractice = _container.querySelector('#btn-start-practice');
    const btnRestartPractice = _container.querySelector('#btn-restart-practice');

    if (btnStartPractice) {
      btnStartPractice.addEventListener('click', () => {
        if (progressData) return _resumePracticeSession(progressData);
        const shuffleQs = _container.querySelector('#hub-toggle-shuffle-qs');
        const shuffleAns = _container.querySelector('#hub-toggle-shuffle-ans');
        _shuffle = shuffleQs ? shuffleQs.checked : false;
        _shuffleAnswers = shuffleAns ? shuffleAns.checked : false;

        // Validate custom range
        const range = _validateAndGetRange();
        if (!range.valid) return;

        // Apply range slicing BEFORE shuffle
        if (range.start !== 1 || range.end !== totalQuestions) {
          _quizData = _sliceQuizData(range.start, range.end);
        }

        if (_shuffle || _shuffleAnswers) _shuffleQuizData();
        _testMode = false;
        _startPlaySession();
      });
    }

    if (btnRestartPractice) {
      btnRestartPractice.addEventListener('click', () => {
        if (!confirm(progressData.finished
          ? qt("Replace your saved practice session?", "Thay thế phiên luyện tập đã lưu?")
          : qt("Start over? Your unfinished session will be discarded and will NOT be saved to the attempt vault because it was not submitted.", "Làm lại từ đầu? Phiên đang làm dở sẽ bị hủy và KHÔNG được lưu vào Kho đề vì chưa nộp bài."))) return;
        const shuffleQs = _container.querySelector('#hub-toggle-shuffle-qs');
        const shuffleAns = _container.querySelector('#hub-toggle-shuffle-ans');
        _shuffle = shuffleQs ? shuffleQs.checked : false;
        _shuffleAnswers = shuffleAns ? shuffleAns.checked : false;

        // Validate custom range
        const range = _validateAndGetRange();
        if (!range.valid) return;

        // Apply range slicing BEFORE shuffle
        if (range.start !== 1 || range.end !== totalQuestions) {
          _quizData = _sliceQuizData(range.start, range.end);
        }

        if (_shuffle || _shuffleAnswers) {
          _shuffleQuizData();
        }
        _testMode = false;
        _startPlaySession();
      });
    }

    // Test mode button
    _container.querySelectorAll('[data-mode="test"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const shuffleQs = _container.querySelector('#hub-toggle-shuffle-qs');
        const shuffleAns = _container.querySelector('#hub-toggle-shuffle-ans');
        _shuffle = shuffleQs ? shuffleQs.checked : false;
        _shuffleAnswers = shuffleAns ? shuffleAns.checked : false;

        // Validate custom range
        const range = _validateAndGetRange();
        if (!range.valid) return;

        // Apply range slicing BEFORE shuffle
        if (range.start !== 1 || range.end !== totalQuestions) {
          _quizData = _sliceQuizData(range.start, range.end);
        }

        if (_shuffle || _shuffleAnswers) {
          _shuffleQuizData();
        }
        const timeInput = _container.querySelector('#test-time-input');
        const minutes = timeInput?.value ? Math.max(0, Math.min(180, Math.round(Number(timeInput.value)))) : 45;
        _testMode = true;
        _testTimeLimit = minutes * 60;
        _startPlaySession();
      });
    });
  }

  /* ==========================================================
     SHUFFLE (Fisher-Yates)
     ========================================================== */

  function _shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function _shuffleQuizData() {
    if (!_quizData) return;

    // Deep-clone the quiz data to avoid mutating the original source
    const clonedSections = _quizData.sections.map(section => ({
      title: section.title,
      questions: section.questions.map(q => ({
        ...q,
        options: q.options.map(opt => ({ ...opt }))
      }))
    }));

    // 1. QUESTION SHUFFLING — strictly gated by _shuffle
    if (_shuffle) {
      clonedSections.forEach(section => {
        section.questions = _shuffleArray(section.questions);
      });
    }
    // If _shuffle is false, clonedSections keeps the original question order

    // 2. OPTION SHUFFLING — strictly gated by _shuffleAnswers
    if (_shuffleAnswers) {
      clonedSections.forEach(section => {
        section.questions.forEach(q => {
          if (q.options.length > 1) {
            q.options = _shuffleArray(q.options);
            // Re-assign letters A, B, C, D based on the NEW order after shuffle
            q.options = q.options.map((opt, idx) => ({
              ...opt,
              letter: String.fromCharCode(65 + idx) // A=65, B=66, C=67, D=68
            }));
          }
        });
      });
    }
    // If _shuffleAnswers is false, options keep their original order and letter assignments

    // 3. COMMIT: replace _quizData.sections with the processed clone
    _quizData = { sections: clonedSections };


  }

  /**
   * Slice quiz data to only include questions within the specified global range.
   * Preserves section boundaries and re-numbers questions within each section.
   * @param {number} startPos - 1-based global start position (inclusive)
   * @param {number} endPos - 1-based global end position (inclusive)
   * @returns {Object} New quizData object with sliced sections
   */
  function _sliceQuizData(startPos, endPos) {
    if (!_quizData) return _quizData;

    // Convert to 0-based indices
    const start = Math.max(0, startPos - 1);
    const end = Math.min(_quizData.sections.reduce((sum, s) => sum + s.questions.length, 0) - 1, endPos - 1);

    if (start > end) return _quizData;

    // Flatten all questions with their section info
    const allQuestions = [];
    _quizData.sections.forEach((section, sectionIdx) => {
      section.questions.forEach((question, questionIdx) => {
        allQuestions.push({
          sectionIdx,
          sectionTitle: section.title,
          questionIdx,
          question
        });
      });
    });

    // Slice the range
    const slicedQuestions = allQuestions.slice(start, end + 1);

    // Group back by section
    const sectionMap = new Map();
    slicedQuestions.forEach(item => {
      if (!sectionMap.has(item.sectionIdx)) {
        sectionMap.set(item.sectionIdx, {
          title: item.sectionTitle,
          questions: []
        });
      }
      sectionMap.get(item.sectionIdx).questions.push(item.question);
    });

    // Rebuild sections array in original order
    const newSections = [];
    const originalSectionIndices = Array.from(sectionMap.keys()).sort((a, b) => a - b);
    originalSectionIndices.forEach(sectionIdx => {
      newSections.push(sectionMap.get(sectionIdx));
    });

    return { sections: newSections };
  }

  let rows = [];
  let current = 0;
  let flags = {};
  let finished = false;
  let listView = false;
  let instantGrade = false;
  let navFilter = 'all';
  const expandedSections = new Set();
  let mappedRow = null;
  let reviewing = null;
  let marks = {};
  let undoMark = null;
  let saveMessage = '';
  let markMessage = '';
  let deadline = 0;
  let attemptStartedAt = 0;   // first start of the current attempt (ms epoch)
  let sessionStart = 0;       // start of the current active stretch (ms epoch)
  let carriedMs = 0;          // active time carried over from earlier stretches (resumed practice)
  let attemptSaveState = '';  // '' | 'ok' | 'trimmed' | 'failed' — result of the vault write for this attempt
  let activeListeners;

  function indexSections(sections, prefix = 'q') {
    return sections.map((section, si) => ({
      ...section,
      questions: section.questions.map((q, qi) => ({
        ...q, studyId: q.studyId || prefix + si + '-' + qi,
        options: q.options.map((o, oi) => ({ ...o, studyId: o.studyId || 'o' + oi }))
      }))
    }));
  }

  const openPracticeHints = new Set(); // visual state only; never affects grading or user notes
  let showMyHighlights = false;
  function setupRoom() {
    expandedSections.clear();
    openPracticeHints.clear();
    mappedRow = null;
    showMyHighlights = false;
    rows = _quizData.sections.flatMap((s, si) => s.questions.map((q, qi) => ({
      q, key: si + '-' + qi, sectionIndex: si, get section() { return s.title || qt("Section ", "Phần ") + (si + 1); }
    })));
    current = 0;
    flags = {};
    reviewing = null;
    navFilter = 'all';
    finished = false;
    // Take layout/instant-check from the mode-select form when it is on screen;
    // when restarting from inside a session keep what the person already chose.
    const layoutChoice = _container.querySelector('#sq-layout-choice');
    if (layoutChoice) listView = layoutChoice.value === 'list';
    const instantChoice = _container.querySelector('#sq-instant');
    if (instantChoice) instantGrade = instantChoice.checked;
    attemptStartedAt = Date.now();
    sessionStart = attemptStartedAt;
    carriedMs = 0;
    attemptSaveState = '';
    undoMark = null;
    markMessage = '';
    saveMessage = '';
    marks = {};
    try { marks = JSON.parse(localStorage.getItem(markKey()) || '{}') || {}; }
    catch { markMessage = () => qt("Could not load highlights from this device.", "Chưa đọc được highlight trên thiết bị."); }
    deadline = Date.now() + _testTimeLimit * 1000;
  }

  function persistPractice() {
    if (_testMode || reviewing) return;
    try {
      localStorage.setItem(_getProgressKey(_currentDeck.id), JSON.stringify({
        shuffledQuestions: _quizData.sections, answeredMap: _answeredMap, selectedMap: _selectedMap,
        shuffleEnabled: _shuffle, shuffleAnswersEnabled: _shuffleAnswers,
        currentIndex: current, flags, finished, listView, instantGrade, savedAt: Date.now(), version: 2,
        startedAt: attemptStartedAt, elapsedMs: carriedMs + (Date.now() - sessionStart)
      }));
      saveMessage = () => qt("Saved on this device", "Đã lưu trên thiết bị");
    } catch { saveMessage = () => qt("Could not save this session on this device", "Chưa lưu được phiên trên thiết bị"); }
  }

  function _startPlaySession() {
    if (!_quizData.sections.some(s => s.questions.length)) return _showToast(qt("This deck has no questions.", "Bộ đề chưa có câu hỏi."));
    setupRoom();
    persistPractice();
    _mode = 'play';
    _renderApp();
  }

  function _resumePracticeSession(data) {
    _shuffle = !!data.shuffleEnabled;
    _shuffleAnswers = !!data.shuffleAnswersEnabled;
    if (data.shuffledQuestions?.length) {
      // Keep old shuffled snapshots intact, including their original answer letters.
      const fallback = 'legacy-' + (data.savedAt || 0) + '-';
      const sections = indexSections(data.shuffledQuestions, fallback);
      if (data.version !== 2) {
        // Recover source identities only for unambiguous matches in a legacy shuffled snapshot.
        const signature = q => JSON.stringify([q.text, q.options.map(o => JSON.stringify([o.text, !!o.isCorrect])).sort()]);
        const byContent = new Map();
        for (const section of _quizData.sections) {
          for (const q of section.questions) {
            const key = signature(q);
            byContent.set(key,byContent.has(key) ? null : q);
          }
        }
        for (const section of sections) {
          for (const q of section.questions) {
            const source = byContent.get(signature(q));
            if (!source) continue;
            q.studyId = source.studyId;
            for (const o of q.options) {
              const matches = source.options.filter(opt => opt.text === o.text && !!opt.isCorrect === !!o.isCorrect);
              o.studyId = matches.length === 1 ? matches[0].studyId : fallback + o.letter;
            }
          }
        }
      }
      _quizData = {sections};
    }
    setupRoom();
    attemptStartedAt = Number(data.startedAt) || Number(data.savedAt) || Date.now();
    carriedMs = Math.max(0, Number(data.elapsedMs) || 0);
    _answeredMap = data.answeredMap || {};
    _selectedMap = data.selectedMap || {};
    current = Math.max(0, Math.min(rows.length - 1, Number(data.currentIndex) || 0));
    flags = data.flags || {};
    listView = !!data.listView;
    instantGrade = !!data.instantGrade;
    finished = !!data.finished;
    _mode = 'play';
    persistPractice();
    _renderApp();
  }

  function _stopTestTimer() {
    clearInterval(_testTimerId);
    _testTimerId = null;
  }

  function tickTimer() {
    if (!_testMode || !_testTimeLimit || finished || _mode !== 'play') return;
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    const clock = _container.querySelector('[data-clock]');
    if (clock) clock.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    if (!left) finishRound(true);
  }

  const statusLabels = { get correct() { return qt("✓ Correct", "✓ Đúng"); }, get incorrect() { return qt("✕ Incorrect", "✕ Sai"); }, get revealed() { return qt("◉ Answer revealed", "◉ Đã xem đáp án"); },
    get unanswered() { return qt("○ Unanswered", "○ Chưa làm"); }, get selected() { return qt("● Selected", "● Đã chọn"); }, get flagged() { return qt("☆ Flag", "☆ Đánh dấu"); } };

  function statusOf(key) {
    if (_answeredMap[key]) return _answeredMap[key];
    return _testMode && _selectedMap[key] ? 'selected' : 'unanswered';
  }

  function counts() {
    const totals = { correct: 0, incorrect: 0, revealed: 0, unanswered: 0, selected: 0 };
    rows.forEach(row => totals[statusOf(row.key)]++);
    return totals;
  }

  function grade(row) {
    const answer = row.q.options.find(o => o.letter === _selectedMap[row.key]);
    if (!answer) return;
    _answeredMap[row.key] = answer.isCorrect ? 'correct' : 'incorrect';
  }

  /**
   * Build the vault record for the attempt being submitted right now.
   * Score is on a 10-point scale: correct / total questions in the attempt * 10.
   * Revealed, unanswered and incorrect questions all count as not correct.
   */
  function _buildAttemptRecord(auto) {
    const t = counts();
    const total = rows.length;
    const now = Date.now();
    const limitSec = _testMode ? _testTimeLimit : 0;
    let elapsed = carriedMs + (now - sessionStart);
    if (limitSec) elapsed = Math.min(elapsed, limitSec * 1000);
    const notCorrect = [];
    rows.forEach((row, i) => {
      const st = statusOf(row.key);
      if (st === 'correct') return;
      const picked = row.q.options.find(o => o.letter === _selectedMap[row.key]);
      notCorrect.push({
        n: i + 1,
        sec: String(row.section || '').slice(0, 120),
        st: st === 'incorrect' || st === 'revealed' ? st : 'unanswered',
        q: plain(row.q.text).slice(0, 500),
        pick: picked ? (picked.letter + '. ' + plain(picked.text)).slice(0, 240) : '',
        ans: row.q.options.filter(o => o.isCorrect).map(o => o.letter + '. ' + plain(o.text)).join(' | ').slice(0, 360)
      });
    });
    return {
      id: 'h' + now.toString(36) + Math.random().toString(36).slice(2, 7),
      deckId: _currentDeck.id,
      deckTitle: _currentDeck.title,
      mode: _testMode ? 'test' : 'practice',
      startedAt: attemptStartedAt,
      submittedAt: now,
      durationSec: Math.round(elapsed / 1000),
      timeLimitSec: limitSec,
      autoSubmitted: !!auto && _testMode,
      total,
      correct: t.correct,
      incorrect: t.incorrect,
      revealed: t.revealed,
      unanswered: t.unanswered + t.selected,
      score: total ? Math.round(t.correct / total * 1000) / 100 : 0,
      wrong: notCorrect.slice(0, HISTORY_DETAIL_MAX),
      detailCut: Math.max(0, notCorrect.length - HISTORY_DETAIL_MAX)
    };
  }

  // `auto` is true when the timer ran out. Review attempts (a re-run of a subset) are never recorded.
  function finishRound(auto) {
    if (finished) return;
    if (_testMode) rows.forEach(grade);
    else rows.forEach(({key}) => { if (!_answeredMap[key]) delete _selectedMap[key]; });
    if (!reviewing) {
      _incrementQuizCount();
      attemptSaveState = _addAttempt(_buildAttemptRecord(auto));
    }
    finished = true;
    _stopTestTimer();
    navFilter = 'all';
    persistPractice();
    _renderPlayMode();
    _container.querySelector('.sq-results')?.focus();
    if (attemptSaveState === 'failed') _showToast(qt("Could not save this attempt to the vault.", "Chưa lưu được lượt này vào Kho đề."));
  }

  function _imageLoadFailed(event) {
    if (!event.target.matches?.('img.sq-question-image')) return;
    const notice = event.target.closest('figure')?.querySelector('.sq-image-failure');
    if (notice) notice.hidden = false;
  }

  function quizFigureHtml(q) {
    const url = quizImageUrl(q.imageUrl);
    if (!url) return '';
    const description = String(q.imageAlt || qt('Question illustration','Hình minh họa của câu hỏi')).slice(0,240);
    return `<figure class="sq-question-figure"><a href="${_escAttr(url)}" target="_blank" rel="noopener noreferrer" aria-label="${_escAttr(qt('Open full-size image in a new tab: ','Xem ảnh gốc trong tab mới: ') + description)}">
      <img class="sq-question-image" referrerpolicy="no-referrer" loading="lazy" decoding="async" src="${_escAttr(url)}" alt="${_escAttr(description)}"></a>
      <p class="sq-image-failure" role="status" hidden>${qt('Image could not load. Open the original or update the link in Edit deck.', 'Kh\u00f4ng t\u1ea3i \u0111\u01b0\u1ee3c \u1ea3nh. H\u00e3y m\u1edf \u1ea3nh g\u1ed1c ho\u1eb7c c\u1eadp nh\u1eadt li\u00ean k\u1ebft trong S\u1eeda b\u1ed9 \u0111\u1ec1.')}</p>
      <figcaption>${_esc(description)} · <a target="_blank" rel="noopener noreferrer" href="${_escAttr(url)}">${qt('Open original','Xem ảnh gốc')}</a></figcaption></figure>`;
  }

  function renderQuestion(row, i) {
    const { q, key } = row;
    const status = statusOf(key);
    const graded = !!_answeredMap[key] || finished;
    const noteView = quizNotePlacement(q.explanation, _testMode, graded, finished);
    const hintOpen = openPracticeHints.has(q.studyId);
    const noteBody = noteView ? fieldHtml(q, 'why', q.explanation) : '';
    const selected = _selectedMap[key];
    const solution = q.options.filter(o => o.isCorrect).map(o => o.letter).join(', ');
    return `<article class="sq-card" id="sq-q-${i}" data-row="${i}" tabindex="-1">
      <header><span>${reviewing?.sectionTitle ? '' : _esc(row.section) + ' \u00b7 '}${qt("Question", "Câu")} ${i + 1}/${rows.length}</span>
      <button data-do="flag" aria-pressed="${!!flags[key]}">${flags[key] ? qt("★ Flagged", "★ Đã đánh dấu") : qt("☆ Flag", "☆ Đánh dấu")}</button></header>
      <h2 data-field="prompt">${fieldHtml(q, 'prompt', q.text)}</h2>
      ${quizFigureHtml(q)}
      ${noteView === 'hint' ? `<div class="sq-imported-hint"><button type="button" data-do="hint" aria-expanded="${hintOpen}" aria-controls="sq-hint-${i}">${hintOpen ? qt("Hide hint (Note)", "\u1ea8n g\u1ee3i \u00fd (Note)") : qt("Show hint (Note)", "Xem g\u1ee3i \u00fd (Note)")}</button>
        <p id="sq-hint-${i}" data-field="why" style="white-space:pre-wrap;overflow-wrap:anywhere" ${hintOpen ? '' : 'hidden'}>${noteBody}</p></div>` : ''}
      <div class="sq-options">${q.options.map(o => {
        const picked = selected === o.letter;
        const field = 'option-' + o.studyId;
        const outcome = graded && o.isCorrect ? 'correct' : graded && picked ? 'incorrect' : '';
        return `<button type="button" class="sq-option ${outcome}" data-do="pick" data-letter="${_escAttr(o.letter)}"
          aria-pressed="${picked}" aria-disabled="${graded}"><b>${_esc(o.letter)}</b>
          <span data-field="${_escAttr(field)}">${fieldHtml(q, field, o.text)}</span>
          <small>${outcome === 'correct' ? qt("✓ Correct", "✓ Đúng") : outcome === 'incorrect' ? qt("✕ Incorrect", "✕ Sai") : picked ? '●' : ''}</small></button>`;
      }).join('')}</div>
      ${graded ? `<section class="sq-feedback" role="status"><strong>${statusLabels[status]}</strong> · ${qt("Answer", "Đáp án")} ${_esc(solution)}
        ${noteView === 'feedback' ? `<p><strong>${qt("Imported note", "Ghi ch\u00fa t\u1eeb \u0111\u1ec1 (Note)")}</strong></p><p data-field="why" style="white-space:pre-wrap;overflow-wrap:anywhere">${noteBody}</p>` : ''}</section>` : ''}
      <details class="sq-note"><summary>${qt("My notes", "Ghi chú của tôi")}${noteFor(q) ? ' •' : ''}</summary>
        <textarea aria-label="${qt("Question note", "Ghi chú cho câu hỏi")}" rows="3" maxlength="4000" data-note>${_esc(noteFor(q))}</textarea>
        </details>
      <footer>
        ${!graded && !_testMode ? `<button data-do="reveal">${qt("Reveal answer", "Xem đáp án")}</button>
        ${instantGrade ? '' : `<button class="sq-primary" data-do="grade" ${selected ? '' : 'disabled'}>${qt("Check answer", "Kiểm tra")}</button>`}` : ''}
        ${!listView && i > 0 ? `<button data-do="prev" aria-keyshortcuts="ArrowLeft" title="${qt('Shortcut: ', 'Ph\u00edm t\u1eaft: ')}\u2190">${qt("Previous question", "Câu trước")}</button>` : ''}
        ${!listView && i < rows.length - 1 ? `<button data-do="next" aria-keyshortcuts="ArrowRight" title="${qt('Shortcut: ', 'Ph\u00edm t\u1eaft: ')}\u2192">${qt("Next question →", "Câu tiếp →")}</button>` : ''}
      </footer></article>`;
  }

  function reviewMatches(row, group) {
    if (group === 'flagged') return !!flags[row.key];
    if (group === 'needs') return !!flags[row.key] || ['incorrect','revealed','unanswered'].includes(statusOf(row.key));
    return group === statusOf(row.key);
  }

  function beginReview(queue, sectionTitle = '') {
    if (reviewing || !queue.length) return false;
    // Save the original practice before switching to an isolated answer map.
    if (!finished) persistPractice();
    reviewing = {
      rows, current, flags, answered: _answeredMap, selected: _selectedMap, test: _testMode,
      finished, navFilter, listView, showMyHighlights, expanded: [...expandedSections],
      sessionStart, pauseStarted: Date.now(), sectionTitle
    };
    rows = queue;
    current = 0;
    flags = {};
    _answeredMap = {};
    _selectedMap = {};
    _testMode = false;
    finished = false;
    navFilter = 'all';
    expandedSections.clear();
    mappedRow = null;
    saveMessage = () => qt("Separate review round", "Lượt ôn riêng");
    return true;
  }

  function restoreReview() {
    if (!reviewing) return false;
    const original = reviewing;
    ({rows, current, flags, finished, navFilter, listView, showMyHighlights} = original);
    _testMode = original.test;
    _answeredMap = original.answered;
    _selectedMap = original.selected;
    sessionStart = original.sessionStart + (Date.now() - original.pauseStarted);
    expandedSections.clear();
    original.expanded.forEach(id => expandedSections.add(id));
    mappedRow = rows[current];
    reviewing = null;
    saveMessage = '';
    return true;
  }

  function reviewReturnLabel() {
    return reviewing?.finished ? qt("Back to first attempt", "Về kết quả lượt đầu") : qt("Resume original practice", "Tiếp tục lượt gốc");
  }

  function reviewHeaderHtml(t, answered, percent) {
    const title = reviewing.sectionTitle || _currentDeck.title;
    const returnLabel = reviewReturnLabel();
    return '<header class="sq-review-head">' +
      '<div class="sq-review-headline"><button type="button" class="sq-review-back" data-do="restore" aria-label="' + _escAttr(returnLabel) + '" title="' + _escAttr(returnLabel) + '"><span aria-hidden="true">\u2039</span> ' + qt("Original", "Lu\u1ee3t g\u1ed1c") + '</button>' +
      '<div class="sq-review-heading"><span class="sq-review-mode">' + qt("Review", "\u00d4n l\u1ea1i") + (reviewing.sectionTitle ? ' / ' + _esc(_currentDeck.title) : '') + '</span><h1>' + _esc(title) + '</h1></div>' +
      '<div class="sq-review-meter"><strong>' + answered + '/' + rows.length + '</strong><span>' + percent + '%</span></div></div>' +
      '<progress class="sq-review-progress" aria-label="' + qt("Review progress", "Ti\u1ebfn tr\u00ecnh \u00f4n") + '" max="' + rows.length + '" value="' + answered + '"></progress>' +
      '<div class="sq-review-detail sq-sub"><span class="sq-review-counts"><span class="sq-review-good">\u2713 ' + t.correct + ' ' + qt("correct", "\u0111\u00fang") + '</span><span class="sq-review-bad">\u00d7 ' + t.incorrect + ' ' + qt("incorrect", "sai") + '</span><span>' + t.revealed + ' ' + qt("revealed", "\u0111\u00e3 xem") + '</span></span>' +
      '<span class="sq-review-status" role="status">' + _esc(markMessage ? markMessage() : '') + '</span></div></header>';
  }

  function reviewFilterHtml() {
    const filters = ['all','unanswered','flagged','incorrect','revealed'];
    return '<label class="sq-review-filter">' + qt("Filter questions", "L\u1ecdc c\u00e2u") + '<select data-filter>' +
      filters.map(f => '<option value="' + f + '" ' + (navFilter === f ? 'selected' : '') + '>' + (statusLabels[f] || qt("All", "T\u1ea5t c\u1ea3")) + '</option>').join('') + '</select></label>';
  }

  function reviewToolsHtml(t) {
    const canShuffleQuestions = new Set(rows.map(row => row.sectionIndex)).size < rows.length;
    const canShuffleAnswers = rows.some(row => row.q.options.length > 1);
    const questionLabel = qt("Shuffle questions", "\u0110\u1ea3o c\u00e2u h\u1ecfi");
    const answerLabel = qt("Shuffle answers", "\u0110\u1ea3o \u0111\u00e1p \u00e1n");
    const layoutLabel = listView ? qt("Single question view", "Xem t\u1eebng c\u00e2u") : qt("List view", "Xem danh s\u00e1ch");
    return '<div class="sq-review-tools">' +
      (!finished ? '<div class="sq-review-shuffle" role="group" aria-label="' + qt("Review shuffle", "\u0110\u1ea3o th\u1ee9 t\u1ef1 l\u01b0\u1ee3t \u00f4n") + '">' +
        '<button type="button" data-do="review-shuffle-questions" ' + (canShuffleQuestions ? '' : 'disabled') + ' aria-label="' + questionLabel + '" title="' + qt("Shuffle questions within each section; keep progress", "\u0110\u1ea3o c\u00e2u trong t\u1eebng m\u1ee5c; gi\u1eef ti\u1ebfn tr\u00ecnh") + '"><span aria-hidden="true"># \u21c4</span> ' + qt("Shuffle Qs", "\u0110\u1ea3o c\u00e2u") + '</button>' +
        '<button type="button" data-do="review-shuffle-answers" ' + (canShuffleAnswers ? '' : 'disabled') + ' aria-label="' + answerLabel + '" title="' + qt("Shuffle choices; keep selected answers", "\u0110\u1ea3o v\u1ecb tr\u00ed \u0111\u00e1p \u00e1n; gi\u1eef l\u1ef1a ch\u1ecdn") + '"><span aria-hidden="true">A \u21c4 D</span> ' + qt("Shuffle A\u2013D", "\u0110\u1ea3o A\u2013D") + '</button></div>' : '') +
      '<button type="button" class="sq-review-layout" data-do="layout" title="' + layoutLabel + '" aria-label="' + layoutLabel + '"><span aria-hidden="true">' + (listView ? '\u25a3' : '\u2630') + '</span> ' + (listView ? qt("Single", "T\u1eebng c\u00e2u") : qt("List", "Danh s\u00e1ch")) + '</button>' +
      '<button type="button" class="sq-map-open" data-do="map" aria-label="' + qt("Question map", "B\u1ea3n \u0111\u1ed3 c\u00e2u h\u1ecfi") + '"><span aria-hidden="true">\u25a6</span> ' + qt("Map", "B\u1ea3n \u0111\u1ed3") + '</button>' +
      '<details class="sq-review-menu"><summary aria-label="' + qt("More review tools", "C\u00f4ng c\u1ee5 \u00f4n t\u1eadp kh\u00e1c") + '" title="' + qt("More review tools", "C\u00f4ng c\u1ee5 \u00f4n t\u1eadp kh\u00e1c") + '"><span aria-hidden="true">\u22ef</span>' +
      (navFilter !== 'all' || showMyHighlights ? '<i class="sq-review-active" aria-hidden="true"></i>' : '') + '</summary><div class="sq-review-menu-panel">' +
      '<button type="button" data-do="ink-mode" aria-pressed="' + showMyHighlights + '">' + (showMyHighlights ? qt("Hide my highlights", "\u1ea8n t\u00f4 m\u00e0u") : qt("Show my highlights", "Hi\u1ec7n t\u00f4 m\u00e0u")) + '</button>' +
      '<button type="button" data-do="notebook">' + qt("Session notebook", "S\u1ed5 tay phi\u00ean h\u1ecdc") + '</button>' +
      (showMyHighlights && undoMark ? '<button type="button" data-do="undo">' + qt("Undo highlight", "Ho\u00e0n t\u00e1c t\u00f4 m\u00e0u") + '</button>' : '') +
      reviewFilterHtml() +
      (!finished && t.unanswered ? '<button class="sq-review-reveal" type="button" data-do="reveal-all">' + qt("Reveal all answers", "Xem to\u00e0n b\u1ed9 \u0111\u00e1p \u00e1n") + '</button>' : '') +
      '</div></details></div>';
  }

  function resultsHtml(t) {
    const answered = t.correct + t.incorrect;
    const accuracy = answered ? Math.round(100 * t.correct / answered) + '%' : qt("No data yet", "Chưa có dữ liệu");
    const groups = [['needs',qt("All questions to review", "Tất cả câu cần củng cố")], ['incorrect',qt("Incorrect answers", "Câu sai")], ['revealed',qt("Revealed answers", "Đã xem đáp án")],
      ['flagged',qt("Flagged", "Đã đánh dấu")], ['unanswered',qt("Unanswered", "Chưa làm")]].filter(([g]) => rows.some(r => reviewMatches(r,g)));
    return `<section class="sq-results" tabindex="-1"><h2>${reviewing ? qt("Review results", "Kết quả lượt ôn") : qt("First attempt results", "Kết quả lượt đầu")}</h2>
      <p><strong>${accuracy}</strong> ${qt("accuracy", "độ chính xác")} · ${t.correct}/${answered} ${qt("answered correctly", "câu tự trả lời đúng")}</p>
      <p>✓ ${t.correct} ${qt("correct", "đúng")} · ✕ ${t.incorrect} ${qt("incorrect", "sai")} · ◉ ${t.revealed} ${qt("revealed", "đã xem")} · ○ ${t.unanswered} ${qt("unanswered", "chưa làm")}</p>
      ${vaultResultHtml(t)}
      ${reviewing ? '' : groups.length ? `<select aria-label="${qt("Questions to review", "Nhóm câu để ôn")}" data-review-group>
        ${groups.map(([g,label]) => `<option value="${g}">${label} (${rows.filter(r => reviewMatches(r,g)).length})</option>`).join('')}</select>
        <button class="sq-primary" data-do="review">${qt("Review", "Ôn lại")}</button>` : ''}</section>`;
  }

  function vaultResultHtml(t) {
    if (reviewing) return '';
    const total = rows.length;
    const score = total ? Math.round(t.correct / total * 1000) / 100 : 0;
    let note;
    if (attemptSaveState === 'failed') {
      note = qt("Could not save this attempt to the vault (device storage is full or blocked).", "Chưa lưu được lượt này vào Kho đề (bộ nhớ thiết bị đầy hoặc bị chặn).");
    } else if (attemptSaveState) {
      note = qt("✓ Saved to the attempt vault.", "✓ Đã lưu vào Kho đề đã thi.") +
        (attemptSaveState === 'trimmed' ? ' ' + qt("Older details were trimmed to free space.", "Chi tiết các lượt cũ đã được rút gọn để giải phóng dung lượng.") : '');
    } else {
      note = qt("Submitted attempts are kept in the attempt vault.", "Các lượt đã nộp được lưu trong Kho đề đã thi.");
    }
    return `<p class="qh-result-score"><strong>${qt("Score", "Điểm")}: ${_fmtScore(score)}/10</strong> · ${t.correct}/${total} ${qt("questions correct", "câu đúng")}</p>
      <div class="qh-vault-note ${attemptSaveState === 'failed' ? 'qh-warn' : ''}"><span>${note}</span>
      <button data-do="open-history">${qt("Open vault", "Mở Kho đề")}</button></div>`;
  }

  function noteFor(q) {
    const note = marks[fieldKey(q,'note')];
    return note?.source === q.text ? note.body : '';
  }

  function notebookHtml() {
    const items = rows.map(({q}, i) => {
      const entries = [['prompt',q.text], ...q.options.map(o => ['option-'+o.studyId,o.text])];
      if (!_testMode || finished) entries.push(['why',q.explanation]);
      const excerpts = entries.flatMap(([field,raw]) => {
        const entry = marks[fieldKey(q,field)];
        if (!entry || entry.text !== plain(raw)) return [];
        return entry.parts.filter(p => Object.hasOwn(inks,p.color)).map(p => {
          const excerpt = _esc(entry.text.slice(p.start,p.end));
          return showMyHighlights ? `<li><mark class="sq-ink sq-${p.color}">${excerpt}</mark></li>` : `<li>${excerpt}</li>`;
        });
      });
      const note = noteFor(q);
      if (!note && !excerpts.length) return '';
      return `<article><button data-do="jump" data-index="${i}">${qt("Open question", "Mở câu")} ${i+1}</button>
        ${excerpts.length ? '<ul>' + excerpts.join('') + '</ul>' : ''}
        ${note ? `<p>${_esc(note)}</p>` : ''}</article>`;
    }).join('');
    return items || `<p>${qt("Select text in a question to highlight it, or open My notes.", "Chọn đoạn văn bản trong một câu để tô màu, hoặc mở Ghi chú của tôi.")}</p>`;
  }

  function navigatorHtml() {
    const filters = ['all','unanswered','flagged', ...(_testMode && !finished ? ['selected'] : ['incorrect','revealed'])];
    const groups = new Map();
    rows.forEach((row, index) => {
      if (!groups.has(row.sectionIndex)) {
        groups.set(row.sectionIndex, { id: row.sectionIndex, title: row.section, first: index, last: index, done: 0, total: 0, buttons: [] });
      }
      const group = groups.get(row.sectionIndex);
      group.last = index;
      const status = statusOf(row.key);
      group.total++;
      if (status === 'correct' || status === 'incorrect' || status === 'selected') group.done++;
      if (navFilter !== 'all' && !reviewMatches(row, navFilter)) return;
      const label = row.section + `, ${qt("question", "câu")} ` + (index + 1) + ', ' + statusLabels[status]
        + (flags[row.key] ? `, ${qt("flagged", "đã đánh dấu")}` : '');
      group.buttons.push(`<button data-do="jump" data-index="${index}" aria-current="${index === current}" aria-label="${_escAttr(label)}">
        ${index + 1}<small>${statusLabels[status].split(' ')[0]}${flags[row.key] ? '★' : ''}</small></button>`);
    });
    const sections = Array.from(groups.values()).filter(group => group.buttons.length).map(group => {
      const range = group.first === group.last ? group.first + 1 : (group.first + 1) + '–' + (group.last + 1);
      const open = expandedSections.has(group.id);
      if (reviewing && groups.size === 1) return '<div class="sq-grid sq-review-grid">' + group.buttons.join('') + '</div>';
      return `<section class="sq-nav-section"><h3><button type="button" data-do="toggle-section" data-section="${group.id}" aria-expanded="${open}">
        <span class="sq-nav-heading">${_esc(group.title)}<span class="sq-nav-count">${qt("Completed", "Đã làm")} ${group.done}/${group.total} ${qt("questions", "câu")}</span></span><small>${qt("Question", "Câu")} ${range}</small></button></h3>
        ${!_testMode && !reviewing ? `<div class="sq-nav-review">
          <progress aria-hidden="true" max="${group.total}" value="${group.done}"></progress>
          <button type="button" data-do="review-section" data-section="${group.id}" aria-label="${_escAttr(qt("Review section: ", "Ôn mục: ") + group.title)}">
            <span aria-hidden="true">↻</span> ${qt("Review section", "Ôn mục")}</button></div>` : ''}
        <div class="sq-grid" ${open ? '' : 'hidden'}>${group.buttons.join('')}</div></section>`;
    }).join('');
    if (reviewing) {
      return '<div class="sq-nav-content">' +
        (navFilter !== 'all' ? '<p class="sq-review-filter-status">' + qt("Filter: ", "L\u1ecdc: ") + _esc(statusLabels[navFilter] || navFilter) + '</p>' : '') +
        '<div class="sq-nav-groups">' + (sections || '<p>' + qt("No matching questions.", "Kh\u00f4ng c\u00f3 c\u00e2u ph\u00f9 h\u1ee3p.") + '</p>') + '</div></div>';
    }
    return `<div class="sq-nav-content"><p class="sq-nav-location">${qt("Viewing", "Đang xem")} <strong>${_esc(rows[current].section)}</strong> · ${qt("Question", "Câu")} ${current + 1}</p>
      <label>${qt("Filter questions", "Lọc câu")} <select data-filter>${filters.map(f => `<option value="${f}" ${navFilter === f ? 'selected' : ''}>
      ${statusLabels[f] || qt("All", "Tất cả")}</option>`).join('')}</select></label>
      <div class="sq-nav-groups">${sections || `<p>${qt("No matching questions.", "Không có câu phù hợp.")}</p>`}</div></div>`;
  }

  function scrollMapToCurrent(map) {
    const pane = map?.querySelector('.sq-nav-groups');
    const cell = pane?.querySelector('[aria-current="true"]');
    if (!cell?.getClientRects().length) return;
    const box = cell.getBoundingClientRect();
    const view = pane.getBoundingClientRect();
    if (box.top < view.top || box.bottom > view.bottom) {
      pane.scrollTop += box.top - view.top - (pane.clientHeight - box.height) / 2;
    }
  }

  function _renderPlayMode() {
    if (mappedRow !== rows[current]) {
      mappedRow = rows[current];
      expandedSections.add(mappedRow.sectionIndex);
    }
    activeListeners?.abort();
    activeListeners = new AbortController();
    const t = counts();
    const answered = t.correct + t.incorrect + t.selected;
    const percent = Math.round(100 * answered / Math.max(rows.length,1));
    _container.innerHTML = `<div class="tab-content sq-room${reviewing ? ' sq-review-compact' : ''}">
      ${reviewing ? reviewHeaderHtml(t, answered, percent) : `<header class="sq-title"><button data-do="${reviewing ? 'restore' : 'back'}">${reviewing ? '← ' + reviewReturnLabel() : qt("← Library", "← Thư viện")}</button><h1>${_esc(_currentDeck.title)}</h1>
      <span>${reviewing ? qt("Review", "Ôn lại") : _testMode ? qt("Test", "Kiểm tra") : qt("Practice", "Luyện tập")}</span></header>
      <section class="sq-hp"><div><strong>ϟ ${qt("Study HP", "HP học tập")}</strong><span>${answered}/${rows.length} ${qt("questions", "câu")} ${_testMode && !finished ? qt("selected", "đã chọn") : qt("answered", "đã trả lời")} · ${percent}%</span></div>
      <progress aria-label="${qt("Quiz progress", "Tiến trình làm bài")}" max="${rows.length}" value="${answered}"></progress>
      <div class="sq-sub"><span>${_testMode && !finished ? (_testTimeLimit ? `${qt("Time left", "Còn lại")} <b data-clock></b>` : qt("No time limit", "Không giới hạn thời gian")) : `✓ ${t.correct} ${qt("correct", "đúng")} · ✕ ${t.incorrect} ${qt("incorrect", "sai")} · ◉ ${t.revealed} ${qt("revealed", "đã xem")}`}</span>
      <span role="status">${_esc(markMessage ? markMessage() : saveMessage ? saveMessage() : "")}</span></div></section>`}
      ${reviewing ? reviewToolsHtml(t) : ''}
      ${finished ? resultsHtml(t) : ''}
      <div class="sq-layout"><section>${reviewing ? '' : `<div class="sq-tools"><button data-do="layout">${listView ? qt("Single question view", "Xem từng câu") : qt("List view", "Xem danh sách")}</button>
      <button data-do="ink-mode" aria-label="${qt("My highlights", "Phần tô màu của tôi")}" aria-pressed="${showMyHighlights}">${showMyHighlights ? qt("Hide my highlights", "Ẩn phần tôi tô màu") : qt("Show my highlights", "Hiện phần tôi tô màu")}</button>
      <button data-do="notebook">${qt("Session notebook", "Sổ tay phiên học")}</button>
      <button class="sq-map-open" data-do="map">${qt("Question map", "Bản đồ câu hỏi")}</button>
      ${showMyHighlights && undoMark ? `<button data-do="undo">${qt("Undo highlight", "Hoàn tác tô màu")}</button>` : ''}</div>`}
      ${listView ? rows.map(renderQuestion).join('') : renderQuestion(rows[current], current)}
      <div class="sq-end">${!reviewing && !finished && !_testMode && t.unanswered ? `<button data-do="reveal-all">${qt("Reveal all answers", "Xem toàn bộ đáp án")}</button>` : ''}
      ${finished && !reviewing ? `<button data-do="retry">${qt("Retry session", "Làm lại phiên")}</button>` : ''}
      ${!finished && !reviewing ? `<button data-do="restart">${qt("Restart attempt", "Làm lại từ đầu")}</button>` : ''}
      ${!finished ? `<button data-do="finish" ${reviewing ? 'class="sq-primary"' : ''}>${reviewing ? qt("Finish review", "Kết thúc lượt ôn") : _testMode ? qt("Submit test", "Nộp bài") : qt("Finish session", "Kết thúc lượt học")}</button>` : ''}
      </div></section>
      <aside class="sq-map"><h2>${qt("Question map", "Bản đồ câu hỏi")}</h2>${navigatorHtml()}</aside></div>
      <dialog class="sq-sheet sq-nav-sheet" aria-label="${qt("Question map", "Bản đồ câu hỏi")}"><header><h2>${qt("Question map", "Bản đồ câu hỏi")}</h2><button data-do="close">${qt("Close", "Đóng")}</button></header>${navigatorHtml()}</dialog>
      <dialog class="sq-sheet sq-notebook" aria-label="${qt("Session notebook", "Sổ tay phiên học")}"><header><h2>${qt("Session notebook", "Sổ tay phiên học")}</h2><button data-do="close">${qt("Close", "Đóng")}</button></header><div></div></dialog></div>`;
    const room = _container.querySelector('.sq-room');
    scrollMapToCurrent(room.querySelector('.sq-map'));
    room.addEventListener('click', roomClick);
    room.addEventListener('input', e => {
      if (!e.target.matches('[data-note]')) return;
      const q = rows[Number(e.target.closest('[data-row]').dataset.row)].q;
      const key = fieldKey(q,'note');
      if (e.target.value.trim()) marks[key] = {source:q.text,body:e.target.value};
      else delete marks[key];
      saveMarks();
      room.querySelector('.sq-sub [role=status]').textContent = markMessage ? markMessage() : qt("Note saved", "Đã lưu ghi chú");
    });
    room.addEventListener('change', e => {
      if (!e.target.matches('[data-filter]')) return;
      navFilter = e.target.value;
      room.querySelectorAll('.sq-map,.sq-nav-sheet').forEach(map => {
        map.querySelector('.sq-nav-content').outerHTML = navigatorHtml();
        scrollMapToCurrent(map);
      });
      if (reviewing) {
        const summary = room.querySelector('.sq-review-menu summary');
        const active = navFilter !== 'all' || showMyHighlights;
        if (active && !summary.querySelector('.sq-review-active')) summary.insertAdjacentHTML('beforeend', '<i class="sq-review-active" aria-hidden="true"></i>');
        else if (!active) summary.querySelector('.sq-review-active')?.remove();
        e.target.focus();
      } else (room.querySelector('.sq-nav-sheet[open] select') || room.querySelector('.sq-map select'))?.focus();
    });
    if (reviewing) {
      const menu = room.querySelector('.sq-review-menu');
      const close = () => { menu.open = false; };
      document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) close(); }, {signal:activeListeners.signal});
      document.addEventListener('keydown', e => {
        if (menu.open && e.key === 'Escape' && !document.querySelector('dialog[open]')) {
          e.preventDefault(); close(); menu.querySelector('summary').focus();
        }
      }, {signal:activeListeners.signal});
    }
    initMarks(room);
    if (_testMode && _testTimeLimit && !finished && !_testTimerId) _testTimerId = setInterval(tickTimer,500);
    tickTimer();
  }

  function handleQuestionShortcut(e, room) {
    const action = e.key === 'ArrowLeft' ? 'prev' : e.key === 'ArrowRight' ? 'next' : '';
    if (!action || e.defaultPrevented || e.repeat || e.isComposing ||
        e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
        _mode !== 'play' || listView || !room.isConnected || !room.getClientRects().length || palette) return;
    if (e.target.closest?.('input,textarea,select,[role="textbox"],[role="combobox"],[role="slider"]') ||
        e.target.isContentEditable || document.querySelector('dialog[open],.backup-overlay--visible') ||
        window.getSelection()?.toString()) return;
    if (!room.contains(e.target) && e.target !== document.body && e.target !== document.documentElement) return;
    const button = room.querySelector(`#sq-q-${current} [data-do="${action}"]`);
    if (!button || button.disabled) return;
    e.preventDefault();
    button.click();
  }

  function roomClick(event) {
    const btn = event.target.closest('[data-do]');
    if (!btn || event.defaultPrevented) return;
    const action = btn.dataset.do;
    const card = btn.closest('[data-row]');
    if (card) current = Number(card.dataset.row);
    const row = rows[current];
    if (!row) return;
    if (_testMode && _testTimeLimit && !finished && Date.now() >= deadline) return finishRound(true);
    if (action === 'pick' && event.detail && window.getSelection()?.toString().trim()) return;
    const dialog = _container.querySelector('dialog');
    const menu = btn.closest('.sq-review-menu');
    if (menu) { menu.querySelector('summary').focus({preventScroll:true}); menu.open = false; }
    switch (action) {
      case 'hint': {
        if (_testMode || finished || _answeredMap[row.key]) return;
        const body = card?.querySelector('[data-field="why"]');
        if (!body) return;
        const open = body.hidden;
        body.hidden = !open;
        if (open) openPracticeHints.add(row.q.studyId);
        else openPracticeHints.delete(row.q.studyId);
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? qt("Hide hint (Note)", "\u1ea8n g\u1ee3i \u00fd (Note)") : qt("Show hint (Note)", "Xem g\u1ee3i \u00fd (Note)");
        return;
      }
      case 'ink-mode':
        // Visibility is presentation-only: never save, clear or regrade an answer here.
        showMyHighlights = !showMyHighlights;
        _renderPlayMode();
        _container.querySelector(reviewing ? '.sq-review-menu summary' : '[data-do="ink-mode"]')?.focus({preventScroll:true});
        return;
      case 'toggle-section': {
        const id = Number(btn.dataset.section);
        const open = !expandedSections.has(id);
        if (open) expandedSections.add(id);
        else expandedSections.delete(id);
        _container.querySelectorAll(`[data-do="toggle-section"][data-section="${id}"]`).forEach(toggle => {
          toggle.setAttribute('aria-expanded', String(open));
          toggle.closest('.sq-nav-section').querySelector('.sq-grid').hidden = !open;
        });
        return;
      }
      case 'map':
        expandedSections.add(row.sectionIndex);
        dialog.querySelector('.sq-nav-content').outerHTML = navigatorHtml();
        dialog.showModal();
        scrollMapToCurrent(dialog);
        return;
      case 'notebook': {
        const notebook = _container.querySelector('.sq-notebook');
        notebook.querySelector('div').innerHTML = notebookHtml();
        notebook.showModal();
        return;
      }
      case 'close': btn.closest('dialog').close(); return;
      case 'back':
        if (_testMode && !finished && !confirm(qt("Leave this test? It has not been submitted, so it will NOT be saved to the attempt vault.", "Thoát bài kiểm tra đang làm? Bài chưa nộp nên sẽ KHÔNG được lưu vào Kho đề."))) return;
        _stopTestTimer(); activeListeners.abort(); _destroyHighlighter();
        _mode = 'library'; _renderApp(); return;
      case 'flag': flags[row.key] = !flags[row.key]; break;
      case 'pick':
        if (finished || _answeredMap[row.key]) return;
        _selectedMap[row.key] = btn.dataset.letter;
        if (instantGrade && !_testMode) grade(row);
        break;
      case 'grade':
        if (_answeredMap[row.key] || !_selectedMap[row.key]) return;
        grade(row); break;
      case 'reveal': _answeredMap[row.key] = 'revealed'; delete _selectedMap[row.key]; break;
      case 'next': current++; break;
      case 'prev': current--; break;
      case 'jump': current = Number(btn.dataset.index); break;
      case 'layout': listView = !listView; break;
      case 'retry':
        if (!confirm(qt("Start a new attempt with the same question range?", "Bắt đầu lượt mới với cùng phạm vi câu hỏi?"))) return;
        _answeredMap = {}; _selectedMap = {};
        return _startPlaySession();
      case 'restart':
        // Restarting mid-attempt discards it: nothing is written to the vault unless the attempt is submitted.
        if (finished || reviewing) return;
        if (!confirm(qt("Restart this attempt? Your current answers will be discarded and this attempt will NOT be saved to the attempt vault because it was not submitted.", "Làm lại từ đầu? Các câu đã chọn sẽ bị hủy và lượt này KHÔNG được lưu vào Kho đề vì chưa nộp bài."))) return;
        _stopTestTimer();
        _answeredMap = {}; _selectedMap = {};
        return _startPlaySession();
      case 'open-history':
        _stopTestTimer(); activeListeners.abort(); _destroyHighlighter();
        _openHistory('library', _currentDeck ? _currentDeck.id : 'all');
        return;
      case 'reveal-all':
        if (!confirm(qt("Reveal all remaining answers and finish the session?", "Xem đáp án cho tất cả câu còn lại và kết thúc phiên?"))) return;
        rows.forEach(({key}) => {
          if (!_answeredMap[key]) { _answeredMap[key] = 'revealed'; delete _selectedMap[key]; }
        });
        return finishRound();
      case 'finish': {
        const pending = counts().unanswered;
        if (pending && !confirm(qt("There are ", "Còn ") + pending + qt(" unanswered questions. Finish this attempt?", " câu chưa làm. Kết thúc lượt này?"))) return;
        return finishRound();
      }
      case 'review': {
        const group = _container.querySelector('[data-review-group]')?.value;
        if (!finished || !beginReview(rows.filter(r => reviewMatches(r, group)))) return;
        break;
      }
      case 'review-section': {
        if (_testMode || reviewing) return;
        const queue = rows.filter(r => r.sectionIndex === Number(btn.dataset.section));
        if (!queue.length || !beginReview(queue, queue[0].section)) return;
        break;
      }
      case 'review-shuffle-questions':
      case 'review-shuffle-answers': {
        if (!reviewing || finished || btn.disabled) return;
        if (action === 'review-shuffle-questions') {
          rows = quizReviewShuffleQuestions(rows, _shuffleArray);
          current = 0;
          navFilter = 'all';
        } else {
          const mixed = quizReviewShuffleOptions(rows, _selectedMap, _shuffleArray);
          rows = mixed.rows;
          _selectedMap = mixed.selected;
        }
        mappedRow = null;
        _renderPlayMode();
        _container.querySelector('[data-do="' + action + '"]')?.focus({preventScroll:true});
        _showToast(action === 'review-shuffle-questions'
          ? qt("Questions shuffled. Progress kept.", "\u0110\u00e3 \u0111\u1ea3o c\u00e2u h\u1ecfi. Gi\u1eef nguy\u00ean ti\u1ebfn tr\u00ecnh.")
          : qt("Answers shuffled. Selections kept.", "\u0110\u00e3 \u0111\u1ea3o \u0111\u00e1p \u00e1n. Gi\u1eef nguy\u00ean l\u1ef1a ch\u1ecdn."));
        return;
      }
      case 'restore':
        if (!restoreReview()) return;
        break;
      case 'undo': undoHighlight(); break;
      default: return;
    }
    persistPractice();
    _renderPlayMode();
    const target = _container.querySelector('#sq-q-' + current);
    if (action === 'pick') target?.querySelector('[aria-pressed="true"].sq-option')?.focus({preventScroll:true});
    else if (['jump','review','review-section','restore'].includes(action)) target?.focus();
    else target?.focus({preventScroll:true});
  }


  /* ==========================================================
     STATE 4 — ATTEMPT VAULT (Kho đề đã luyện thi)
     Lists every submitted attempt: date/time, score, right / wrong /
     revealed / unanswered counts, duration, with per-question detail.
     ========================================================== */

  function _openHistory(back, deckId) {
    _histState = { query: '', mode: 'all', sort: 'newest', deckId: deckId || 'all', back: back || 'library' };
    _mode = 'history';
    _renderApp();
    _container.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function _historyModeLabel(mode) {
    return mode === 'test' ? qt("Test", "Kiểm tra") : qt("Practice", "Luyện tập");
  }

  function _historyFilter(all) {
    const query = _histState.query.trim().toLocaleLowerCase();
    const sorters = {
      newest: (a, b) => b.submittedAt - a.submittedAt,
      oldest: (a, b) => a.submittedAt - b.submittedAt,
      high: (a, b) => b.score - a.score || b.submittedAt - a.submittedAt,
      low: (a, b) => a.score - b.score || b.submittedAt - a.submittedAt
    };
    return all
      .filter(a => (_histState.deckId === 'all' || a.deckId === _histState.deckId)
        && (_histState.mode === 'all' || a.mode === _histState.mode)
        && (!query || a.deckTitle.toLocaleLowerCase().includes(query)))
      .sort(sorters[_histState.sort] || sorters.newest);
  }

  function _historyStatsHtml(list) {
    const n = list.length;
    const practice = list.filter(a => a.mode === 'practice').length;
    const best = n ? Math.max(...list.map(a => a.score)) : 0;
    const avg = n ? list.reduce((sum, a) => sum + a.score, 0) / n : 0;
    const totalQ = list.reduce((sum, a) => sum + a.total, 0);
    const totalC = list.reduce((sum, a) => sum + a.correct, 0);
    const card = (label, value, sub) => `<div class="qh-stat"><span class="qh-stat-label">${label}</span>
      <strong class="qh-stat-value">${value}</strong><span class="qh-stat-sub">${sub}</span></div>`;
    return card(qt("Attempts", "Số lượt"), n, `${practice} ${qt("practice", "luyện tập")} · ${n - practice} ${qt("test", "kiểm tra")}`)
      + card(qt("Average score", "Điểm trung bình"), n ? _fmtScore(avg) + '<small>/10</small>' : '—', qt("10-point scale", "Thang điểm 10"))
      + card(qt("Best score", "Điểm cao nhất"), n ? _fmtScore(best) + '<small>/10</small>' : '—', qt("Among shown attempts", "Trong các lượt đang hiển thị"))
      + card(qt("Overall accuracy", "Độ chính xác chung"), totalQ ? Math.round(100 * totalC / totalQ) + '%' : '—', `${totalC}/${totalQ} ${qt("questions correct", "câu đúng")}`);
  }

  function _attemptCardHtml(a) {
    const total = Math.max(a.total, 1);
    const w = v => (100 * v / total).toFixed(2);
    const accuracy = a.total ? Math.round(100 * a.correct / a.total) : 0;
    const tier = a.score >= 8 ? 'good' : a.score >= 5 ? 'mid' : 'low';
    const canReplay = !!_getDeckById(a.deckId);
    const limit = a.timeLimitSec ? ` / ${Math.round(a.timeLimitSec / 60)} ${qt("min", "phút")}` : '';
    const barLabel = `${a.correct} ${qt("correct", "đúng")}, ${a.incorrect} ${qt("incorrect", "sai")}, ${a.revealed} ${qt("revealed", "đã xem")}, ${a.unanswered} ${qt("unanswered", "chưa làm")}`;
    return `<article class="qh-card qh-${tier}" data-id="${_escAttr(a.id)}">
      <div class="qh-score" role="img" aria-label="${qt("Score", "Điểm")} ${_fmtScore(a.score)} / 10"><b>${_fmtScore(a.score)}</b><small>/10</small></div>
      <div class="qh-main">
        <div class="qh-top">
          <h3 class="qh-title">${_esc(a.deckTitle || '—')}</h3>
          <span class="qh-tag qh-tag-${a.mode}">${_historyModeLabel(a.mode)}</span>
          ${a.autoSubmitted ? `<span class="qh-tag qh-tag-auto">${qt("Auto-submitted", "Hết giờ tự nộp")}</span>` : ''}
        </div>
        <p class="qh-meta"><span>${_fmtDateTime(a.submittedAt)}</span> · <span>⏱ ${_fmtDuration(a.durationSec)}${limit}</span> · <span>${a.total} ${qt("questions", "câu")}</span></p>
        <div class="qh-bar" role="img" aria-label="${_escAttr(barLabel)}"><i class="qh-seg-c" style="width:${w(a.correct)}%"></i><i class="qh-seg-w" style="width:${w(a.incorrect)}%"></i><i class="qh-seg-r" style="width:${w(a.revealed)}%"></i></div>
        <ul class="qh-chips">
          <li class="qh-c-good">✓ ${a.correct} ${qt("correct", "đúng")}</li>
          <li class="qh-c-bad">✕ ${a.incorrect} ${qt("incorrect", "sai")}</li>
          <li class="qh-c-warn">◉ ${a.revealed} ${qt("revealed", "đã xem")}</li>
          <li class="qh-c-mute">○ ${a.unanswered} ${qt("unanswered", "chưa làm")}</li>
          <li class="qh-c-mute">${accuracy}% ${qt("accuracy", "chính xác")}</li>
        </ul>
      </div>
      <div class="qh-actions">
        <button class="qh-btn qh-btn-primary" data-act="detail">${qt("Details", "Chi tiết")}</button>
        <button class="qh-btn" data-act="replay" ${canReplay ? '' : `disabled title="${qt("This deck was deleted", "Bộ đề đã bị xóa")}"`}>${qt("Retake deck", "Làm lại đề")}</button>
        <button class="qh-btn qh-btn-danger" data-act="delete" aria-label="${qt("Delete this attempt", "Xóa lượt này")}">${qt("Delete", "Xóa")}</button>
      </div>
    </article>`;
  }

  function _attemptDetailHtml(a) {
    const nonCorrect = a.incorrect + a.revealed + a.unanswered;
    const labels = {
      incorrect: qt("✕ Incorrect", "✕ Sai"),
      revealed: qt("◉ Answer revealed", "◉ Đã xem đáp án"),
      unanswered: qt("○ Unanswered", "○ Chưa làm")
    };
    const items = a.wrong.map(x => {
      const st = labels[x.st] ? x.st : 'unanswered';
      return `<li class="qh-w qh-w-${st}">
        <div class="qh-w-head"><span>${qt("Question", "Câu")} ${Number(x.n) || ''}${x.sec ? ' · ' + _esc(x.sec) : ''}</span><span>${labels[st]}</span></div>
        <p class="qh-w-q">${_esc(x.q)}</p>
        ${x.pick ? `<p class="qh-w-line qh-w-no"><span>${qt("Your answer", "Bạn chọn")}</span>${_esc(x.pick)}</p>` : ''}
        <p class="qh-w-line qh-w-ok"><span>${qt("Correct answer", "Đáp án đúng")}</span>${_esc(x.ans)}</p></li>`;
    }).join('');
    let note = '';
    if (!nonCorrect) note = qt("Perfect — every question was answered correctly.", "Tuyệt vời — trả lời đúng tất cả các câu.");
    else if (!a.wrong.length) note = qt("Per-question details for this attempt are no longer stored.", "Chi tiết từng câu của lượt này không còn được lưu.");
    else if (a.detailCut) note = qt(`Showing the first ${a.wrong.length} of ${nonCorrect} questions.`, `Chỉ hiển thị ${a.wrong.length}/${nonCorrect} câu đầu tiên.`);
    const tier = a.score >= 8 ? 'good' : a.score >= 5 ? 'mid' : 'low';
    const info = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    return `<div class="qh-dialog-inner">
      <header class="qh-dlg-head"><h2>${qt("Attempt details", "Chi tiết lượt thi")}</h2>
        <button class="qh-btn" data-act="close">${qt("Close", "Đóng")}</button></header>
      <div class="qh-dlg-body">
        <div class="qh-d-summary qh-${tier}">
          <div class="qh-score"><b>${_fmtScore(a.score)}</b><small>/10</small></div>
          <dl class="qh-d-info">
            ${info(qt("Deck", "Bộ đề"), _esc(a.deckTitle || '—'))}
            ${info(qt("Type", "Hình thức"), _historyModeLabel(a.mode) + (a.autoSubmitted ? ' · ' + qt("auto-submitted", "hết giờ tự nộp") : ''))}
            ${info(qt("Started", "Bắt đầu"), _fmtDateTime(a.startedAt, true))}
            ${info(qt("Submitted", "Nộp bài"), _fmtDateTime(a.submittedAt, true))}
            ${info(qt("Time spent", "Thời gian làm"), _fmtDuration(a.durationSec) + (a.timeLimitSec ? ` / ${Math.round(a.timeLimitSec / 60)} ${qt("min", "phút")}` : ''))}
            ${info(qt("Result", "Kết quả"), `✓ ${a.correct} · ✕ ${a.incorrect} · ◉ ${a.revealed} · ○ ${a.unanswered} (${a.total} ${qt("questions", "câu")})`)}
          </dl>
        </div>
        ${nonCorrect ? `<h3 class="qh-d-sub">${qt("Questions not answered correctly", "Các câu chưa đúng")} (${nonCorrect})</h3>` : ''}
        ${note ? `<p class="qh-d-note">${note}</p>` : ''}
        ${items ? `<ol class="qh-wrong">${items}</ol>` : ''}
      </div></div>`;
  }

  function _renderHistoryBody() {
    if (!_container) return;
    const all = _loadHistory();
    const list = _historyFilter(all);
    const q = sel => _container.querySelector(sel);
    q('#qh-badge').textContent = all.length + ' ' + qt('attempts', 'lượt');
    q('#qh-stats').innerHTML = _historyStatsHtml(list);
    const clear = q('#qh-clear');
    clear.textContent = qt('Delete shown attempts', 'Xóa các lượt đang hiển thị') + ' (' + list.length + ')';
    clear.disabled = list.length === 0;
    q('#qh-list').innerHTML = list.length
      ? list.map(_attemptCardHtml).join('')
      : `<div class="empty-state qh-empty"><div class="empty-state-icon">🗂️</div>
          <h3>${all.length ? qt("No attempts match these filters", "Không có lượt nào khớp bộ lọc") : qt("The vault is empty", "Kho đề đang trống")}</h3>
          <p>${all.length ? qt("Change the search or filters to see more.", "Đổi từ khóa hoặc bộ lọc để xem thêm.")
            : qt("Submit a practice session or a test and it will be saved here with its score and date.", "Nộp một bài luyện tập hoặc bài kiểm tra, kết quả sẽ được lưu tại đây cùng điểm số và thời gian.")}</p></div>`;
  }

  function _renderHistoryMode() {
    if (!_container) return;
    const all = _loadHistory();

    // Deck filter options: every deck that has attempts, plus the deck currently filtered on.
    const decks = new Map();
    all.slice().sort((a, b) => a.submittedAt - b.submittedAt).forEach(a => decks.set(a.deckId, a.deckTitle));
    if (_histState.deckId !== 'all' && !decks.has(_histState.deckId)) {
      decks.set(_histState.deckId, (_getDeckById(_histState.deckId) || {}).title || '—');
    }
    const opt = (value, label, current) => `<option value="${_escAttr(value)}" ${value === current ? 'selected' : ''}>${_esc(label)}</option>`;

    _container.innerHTML = `
      <div class="tab-content quiz-app qh-app">
        <div class="quiz-header-row">
          <button class="btn btn-ghost" id="qh-back" style="padding:6px 14px;">${qt("← Back", "← Quay lại")}</button>
          <h2 class="section-header" style="margin-bottom:0;">${qt("Attempt vault", "Kho đề đã luyện thi")}</h2>
          <span class="quiz-badge" id="qh-badge"></span>
        </div>
        <p class="qh-note">${qt("Only submitted attempts are saved. An attempt you restart or leave before submitting is discarded and never appears here. The vault is stored on this device.", "Chỉ những lượt đã nộp bài mới được lưu. Lượt làm lại hoặc thoát giữa chừng khi chưa nộp sẽ bị hủy và không xuất hiện ở đây. Kho được lưu trên thiết bị này.")}</p>
        <div class="qh-stats" id="qh-stats"></div>
        <div class="qh-toolbar">
          <label class="qh-field qh-search"><span>${qt("Search", "Tìm kiếm")}</span>
            <input type="search" id="qh-search" value="${_escAttr(_histState.query)}" placeholder="${qt("Deck name", "Tên bộ đề")}" autocomplete="off"></label>
          <label class="qh-field"><span>${qt("Deck", "Bộ đề")}</span>
            <select id="qh-deck">${opt('all', qt("All decks", "Tất cả bộ đề"), _histState.deckId)}${Array.from(decks, ([id, title]) => opt(id, title, _histState.deckId)).join('')}</select></label>
          <label class="qh-field"><span>${qt("Type", "Hình thức")}</span>
            <select id="qh-mode">${opt('all', qt("All", "Tất cả"), _histState.mode)}${opt('practice', qt("Practice", "Luyện tập"), _histState.mode)}${opt('test', qt("Test", "Kiểm tra"), _histState.mode)}</select></label>
          <label class="qh-field"><span>${qt("Sort by", "Sắp xếp")}</span>
            <select id="qh-sort">${opt('newest', qt("Newest first", "Mới nhất"), _histState.sort)}${opt('oldest', qt("Oldest first", "Cũ nhất"), _histState.sort)}${opt('high', qt("Highest score", "Điểm cao nhất"), _histState.sort)}${opt('low', qt("Lowest score", "Điểm thấp nhất"), _histState.sort)}</select></label>
          <button class="qh-btn qh-btn-danger qh-clear" id="qh-clear" type="button"></button>
        </div>
        <div class="qh-list" id="qh-list"></div>
        <dialog class="qh-dialog" id="qh-dialog" aria-label="${qt("Attempt details", "Chi tiết lượt thi")}"></dialog>
      </div>`;

    _renderHistoryBody();

    const dialog = _container.querySelector('#qh-dialog');
    _container.querySelector('#qh-back').addEventListener('click', () => {
      if (_histState.back === 'mode-select' && _currentDeck && _getDeckById(_currentDeck.id)) {
        _mode = 'mode-select';
      } else {
        _mode = 'library';
        _currentDeck = null;
      }
      _renderApp();
    });
    _container.querySelector('#qh-search').addEventListener('input', e => { _histState.query = e.target.value; _renderHistoryBody(); });
    [['#qh-deck', 'deckId'], ['#qh-mode', 'mode'], ['#qh-sort', 'sort']].forEach(([selector, key]) => {
      _container.querySelector(selector).addEventListener('change', e => { _histState[key] = e.target.value; _renderHistoryBody(); });
    });
    _container.querySelector('#qh-clear').addEventListener('click', () => {
      const shown = _historyFilter(_loadHistory());
      if (!shown.length) return;
      if (!confirm(qt(`Delete ${shown.length} attempt(s) currently shown? This cannot be undone.`, `Xóa ${shown.length} lượt đang hiển thị? Thao tác này không thể hoàn tác.`))) return;
      _removeAttempts(shown.map(a => a.id));
      _renderHistoryMode();
    });
    _container.querySelector('#qh-list').addEventListener('click', e => {
      const btn = e.target.closest('[data-act]');
      const card = e.target.closest('[data-id]');
      if (!btn || !card) return;
      const attempt = _loadHistory().find(a => a.id === card.dataset.id);
      if (!attempt) return _renderHistoryBody();
      if (btn.dataset.act === 'detail') {
        dialog.innerHTML = _attemptDetailHtml(attempt);
        dialog.showModal();
      } else if (btn.dataset.act === 'replay') {
        _handlePlayDeck(attempt.deckId);
      } else if (btn.dataset.act === 'delete') {
        if (!confirm(qt("Delete this attempt from the vault? This cannot be undone.", "Xóa lượt này khỏi Kho đề? Thao tác này không thể hoàn tác."))) return;
        _removeAttempts([attempt.id]);
        _renderHistoryMode();
      }
    });
    dialog.addEventListener('click', e => {
      if (e.target === dialog || e.target.closest('[data-act="close"]')) dialog.close();
    });
  }

  /* ==========================================================
     SHARE & IMPORT HANDLERS
     ========================================================== */

  async function _handleShareDeck(deckId) {
    const deck = _getDeckById(deckId);
    if (!deck) {
      console.warn('[Quiz] _handleShareDeck — deck not found:', deckId);
      return;
    }

    // Build a clean deck object to share (no local id/createdAt)
    const shareData = {
      title: deck.title,
      sections: deck.sections,
      sharedAt: Date.now()
    };

    // Lock share buttons to prevent double-clicks while generating
    var shareBtns = _container ? Array.from(_container.querySelectorAll('[data-action="share"]')) : [];
    shareBtns.forEach(function (btn) { btn.disabled = true; });

    // Find modal elements
    var overlay = document.getElementById('hub-quiz-share-overlay');
    var codeDisplay = document.getElementById('hub-quiz-share-code-display');
    var linkInput = document.getElementById('hub-quiz-share-link-input');
    var feedbackEl = document.getElementById('hub-quiz-share-feedback');

    if (!overlay) {
      console.warn('[Quiz] Share overlay element (#hub-quiz-share-overlay) not found in DOM');
      _showToast(qt("Share modal unavailable — please reload the page.", "Không thể mở cửa sổ chia sẻ. Vui lòng tải lại trang."));
      shareBtns.forEach(function (btn) { btn.disabled = false; });
      return;
    }

    // Show loading state
    if (codeDisplay) codeDisplay.textContent = qt("GENERATING...", "ĐANG TẠO...");
    if (feedbackEl) feedbackEl.textContent = '';

    try {
      var shareCode = await HubDB.shareQuizDeck(shareData);

      // Populate the modal fields
      if (codeDisplay) codeDisplay.textContent = shareCode;
      var shareUrl = window.location.origin + window.location.pathname.replace(/\/+$/, '') + '/?quiz=' + shareCode;
      if (linkInput) {
        linkInput.value = shareUrl;
      }

      // Open the modal
      overlay.style.display = 'flex';

      // Select link text after the DOM has painted
      if (linkInput) {
        setTimeout(function () { linkInput.select(); }, 350);
      }
    } catch (err) {
      console.warn('[Quiz] Share failed:', err);
      if (codeDisplay) codeDisplay.textContent = qt("ERROR", "LỖI");
      // Show error in the visible import-status field
      var importStatus = document.getElementById('hub-quiz-import-status');
      if (importStatus) {
        importStatus.textContent = err.message || qt("Failed to share deck. Check your connection.", "Chưa thể chia sẻ. Hãy kiểm tra kết nối.");
        importStatus.className = 'hub-quiz-import-status hub-quiz-import-status--error';
        setTimeout(function () {
          if (importStatus) importStatus.textContent = '';
        }, 6000);
      }
      if (feedbackEl) {
        feedbackEl.textContent = err.message || qt("Failed to share deck. Check your connection.", "Chưa thể chia sẻ. Hãy kiểm tra kết nối.");
        feedbackEl.style.color = 'var(--danger)';
      }
      _showToast(qt("Share failed: ", "Chia sẻ thất bại: ") + (err.message || qt("Check connection", "Kiểm tra kết nối")));
    } finally {
      // Re-enable share buttons
      shareBtns.forEach(function (btn) { btn.disabled = false; });
    }
  }

  async function _handleImportQuiz() {
    const input = document.getElementById('hub-quiz-import-input');
    const statusEl = document.getElementById('hub-quiz-import-status');
    if (!input || !statusEl) return;

    var code = input.value.trim().toUpperCase();
    if (!code || code.length !== 6) {
      statusEl.textContent = qt("Enter a valid 6-character code", "Nhập mã hợp lệ gồm 6 ký tự");
      statusEl.className = 'hub-quiz-import-status hub-quiz-import-status--error';
      return;
    }

    statusEl.textContent = qt("Importing...", "Đang nhập...");
    statusEl.className = 'hub-quiz-import-status hub-quiz-import-status--loading';

    try {
      var deckData = await HubDB.importSharedQuiz(code);
      if (!deckData) {
        statusEl.textContent = qt("Code not found. Check the code and try again.", "Không tìm thấy mã. Hãy kiểm tra và thử lại.");
        statusEl.className = 'hub-quiz-import-status hub-quiz-import-status--error';
        return;
      }

      // Duplicate check: prevent importing the same deck twice
      var deckTitle = (deckData.title || 'Imported Deck').trim();
      var duplicate = _decks.some(function (d) {
        return d.title.toLowerCase() === deckTitle.toLowerCase();
      });
      if (duplicate) {
        statusEl.textContent = qt("Deck \"", "Bộ đề \"") + deckTitle + `" ${qt("already exists in your library.", "đã có trong thư viện.")}`;
        statusEl.className = 'hub-quiz-import-status hub-quiz-import-status--error';
        return;
      }

      // Add imported deck to local library
      var newDeck = {
        id: String(Date.now()),
        title: deckTitle,
        sections: indexSections(deckData.sections || []),
        createdAt: Date.now(),
        imported: true
      };
      _decks.unshift(newDeck);
      _saveDecks({id:newDeck.id,deck:newDeck});

      statusEl.textContent = qt("✓ Deck imported successfully!", "✓ Đã nhập bộ đề!");
      statusEl.className = 'hub-quiz-import-status hub-quiz-import-status--success';

      // Clear input and re-render library
      input.value = '';
      setTimeout(function () {
        _renderLibraryMode();
        _showToast(qt("Deck \"", "Bộ đề \"") + deckTitle + `"${qt(" imported!", " đã được nhập!")}`);
      }, 800);
    } catch (err) {
      console.error('[Quiz] Import failed:', err.message || err);
      statusEl.textContent = err.message || qt("Network error. Please try again.", "Lỗi kết nối. Vui lòng thử lại.");
      statusEl.className = 'hub-quiz-import-status hub-quiz-import-status--error';
    }
  }

  /* ==========================================================
     TOAST NOTIFICATION
     ========================================================== */

  function _showToast(message) {
    var existing = document.querySelector('.hub-quiz-toast');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }

    var toast = document.createElement('div');
    toast.className = 'hub-quiz-toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    // Trigger animation
    requestAnimationFrame(function () {
      toast.classList.add('hub-quiz-toast--visible');
    });

    setTimeout(function () {
      toast.classList.remove('hub-quiz-toast--visible');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 400);
    }, 3500);
  }

  /* ==========================================================
     URL AUTO-IMPORT
     Check for ?quiz=XXXXXX on page load.
     Retries up to 20 times (10 seconds) until HubDB is ready
     and Firebase auth is resolved.
     ========================================================== */

  function checkUrlForSharedQuiz() {
    var params = new URLSearchParams(window.location.search);
    var code = params.get('quiz');
    if (!code || code.trim().length !== 6) return;

    var cleanCode = code.trim().toUpperCase();
    var attempts = 0;
    var maxAttempts = 20;

    function _tryImport() {
      attempts++;
      // Guard: only proceed if we're on the quiz tab
      if (!_container) {
        if (attempts < maxAttempts) {
          setTimeout(_tryImport, 500);
        }
        return;
      }

      var auth = HubDB.getAuthStatus();

      // Not ready yet — retry until HubDB is initialised or auth settles
      if (!auth && attempts < maxAttempts) {
        setTimeout(_tryImport, 500);
        return;
      }

      // Timeout: give up after maxAttempts
      var proceed = function () {
        _performUrlImport(cleanCode);
      };

      if (attempts >= maxAttempts) {
        proceed();
        return;
      }

      // HubDB ready — proceed
      proceed();
    }

    setTimeout(_tryImport, 300);
  }

  async function _performUrlImport(cleanCode) {
    try {
      var deckData = await HubDB.importSharedQuiz(cleanCode);

      // Duplicate check before adding
      var duplicate = _decks.some(function (d) {
        return d.title.toLowerCase() === (deckData.title || 'Imported Deck').trim().toLowerCase();
      });
      if (duplicate) {
        _showToast(qt("Deck \"", "Bộ đề \"") + (deckData.title || 'Imported Deck').trim() + `" ${qt("already exists in your library.", "đã có trong thư viện.")}`);
        history.replaceState(null, '', window.location.pathname);
        return;
      }

      var newDeck = {
        id: String(Date.now()),
        title: (deckData.title || 'Imported Deck').trim(),
        sections: indexSections(deckData.sections || []),
        createdAt: Date.now(),
        imported: true
      };
      _decks.unshift(newDeck);
      _saveDecks({id:newDeck.id,deck:newDeck});

      history.replaceState(null, '', window.location.pathname);

      if (_container) {
        _renderLibraryMode();
        _showToast(qt("Deck \"", "Bộ đề \"") + newDeck.title + '" imported from shared link!');
      }
    } catch (err) {
      console.error('[Quiz] URL import failed:', err.message || err);
      history.replaceState(null, '', window.location.pathname);
      _showToast(err.message || qt("Failed to import shared quiz.", "Không thể nhập bộ đề được chia sẻ."));
    }
  }

  /* ==========================================================
     HELPER: Get correct option letter for a question
     ========================================================== */

  const inks = { get yellow() { return qt("Main idea", "Ý chính"); }, get cyan() { return qt("Keyword", "Từ khóa"); }, get pink() { return qt("Easy to confuse", "Dễ nhầm"); }, get purple() { return qt("Explore further", "Tìm hiểu thêm"); }, get green() { return qt("Example", "Ví dụ"); } };
  let palette;
  let selectedRange;

  function markKey() { return 'hub_quiz_marks_' + _currentDeck.id; }
  function plain(text) { return String(text || '').replace(/<br\s*\/?\s*>/gi, '\n'); }
  function fieldKey(q, field) { return JSON.stringify([q.studyId, field]); }

  function fieldHtml(q, field, rawText) {
    const text = plain(rawText);
    if (!showMyHighlights) return _esc(text);
    const entry = marks[fieldKey(q,field)];
    if (entry?.text !== text || !Array.isArray(entry.parts)) return _esc(text);
    let at = 0, html = '';
    for (const part of entry.parts) {
      if (!Object.hasOwn(inks,part.color) || part.start < at || part.end > text.length || part.end <= part.start) continue;
      html += _esc(text.slice(at,part.start)) + `<mark class="sq-ink sq-${part.color}" data-start="${Number(part.start)}" data-end="${Number(part.end)}">${_esc(text.slice(part.start,part.end))}</mark>`;
      at = part.end;
    }
    return html + _esc(text.slice(at));
  }

  function saveMarks() {
    try {
      localStorage.setItem(markKey(),JSON.stringify(marks));
      markMessage = '';
    } catch { markMessage = () => qt("Could not save highlights on this device", "Chưa lưu được highlight trên thiết bị"); }
  }

  function undoHighlight() {
    if (!undoMark) return;
    if (undoMark.previous) marks[undoMark.key] = undoMark.previous;
    else delete marks[undoMark.key];
    undoMark = null;
    saveMarks();
  }

  function _destroyHighlighter() {
    palette?.remove();
    palette = null;
    selectedRange = null;
  }

  function applyInk(color) {
    if (!selectedRange) return;
    const {key,text,start,end,field} = selectedRange;
    const previous = marks[key];
    const parts = [];
    for (const p of previous?.text === text ? previous.parts : []) {
      if (p.end <= start || p.start >= end) parts.push(p);
      else {
        if (p.start < start) parts.push({...p,end:start});
        if (p.end > end) parts.push({...p,start:end});
      }
    }
    if (color) parts.push({start,end,color});
    undoMark = {key, previous};
    if (parts.length) marks[key] = {text,parts:parts.sort((a,b) => a.start-b.start)};
    else delete marks[key];
    saveMarks();
    const card = field.closest('[data-row]');
    current = Number(card.dataset.row);
    window.getSelection().removeAllRanges();
    _destroyHighlighter();
    persistPractice();
    _renderPlayMode();
    _container.querySelector('#sq-q-' + current)?.focus({preventScroll:true});
  }

  function openPalette(field,start,end,rect) {
    const q = rows[Number(field.closest('[data-row]').dataset.row)].q;
    selectedRange = {key:fieldKey(q,field.dataset.field), text:field.textContent,start,end,field};
    if (!palette) {
      palette = document.createElement('div');
      palette.className = 'sq-palette';
      palette.setAttribute('role','toolbar');
      palette.setAttribute('aria-label',qt("Highlight selected text", "Tô màu đoạn đã chọn"));
      palette.innerHTML = Object.entries(inks).map(([c,name]) => `<button class="sq-${c}" data-ink="${c}" title="${name}" aria-label="${name}">●</button>`).join('') + `<button data-ink="">${qt("Remove", "Xóa")}</button>`;
      document.body.append(palette);
      palette.onpointerdown = e => e.preventDefault();
      palette.onclick = e => { const b = e.target.closest('button'); if (b) applyInk(b.dataset.ink); };
    }
    const size = palette.getBoundingClientRect();
    palette.style.left = Math.max(4,Math.min(innerWidth-size.width-4,rect.left)) + 'px';
    palette.style.top = Math.max(4,Math.min(innerHeight-size.height-4,rect.top > size.height+8 ? rect.top-size.height-6 : rect.bottom+6)) + 'px';
  }

  function initMarks(room) {
    _destroyHighlighter();
    const options = {signal:activeListeners.signal};
    const fieldOf = node => (node?.nodeType === 1 ? node : node?.parentElement)?.closest('[data-field]');
    let gesture = null;
    room.addEventListener('pointerdown', e => {
      gesture = {button:e.target.closest('[data-do="pick"]'),x:e.clientX,y:e.clientY,
        started:e.timeStamp,touch:e.pointerType !== 'mouse',suppress:false};
    },options);
    room.addEventListener('pointermove', e => {
      if (gesture && Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>9) gesture.suppress=true;
    },options);
    room.addEventListener('pointercancel', () => { if (gesture) gesture.suppress=true; },options);
    room.addEventListener('click', e => {
      if (e.detail && gesture?.button && gesture.button.contains(e.target) &&
          (gesture.suppress || (gesture.touch && e.timeStamp-gesture.started>=450))) e.preventDefault();
      gesture=null;
    },{capture:true,...options});
    function inspect() {
      if (!showMyHighlights) return;
      const selection = window.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed) return;
      const r = selection.getRangeAt(0);
      if (gesture?.button?.contains(r.startContainer)) gesture.suppress=true;
      const field = fieldOf(r.startContainer);
      if (!field || !room.contains(field) || field !== fieldOf(r.endContainer)) { _destroyHighlighter(); return; }
      const before = r.cloneRange();
      before.selectNodeContents(field); before.setEnd(r.startContainer,r.startOffset);
      const start = before.toString().length;
      if (r.toString().trim()) openPalette(field,start,start+r.toString().length,r.getBoundingClientRect());
    }
    document.addEventListener('selectionchange',inspect,options);
    document.addEventListener('pointerdown',e => {
      if (!palette?.contains(e.target)) _destroyHighlighter();
    },options);
    room.addEventListener('click',e => {
      if (!showMyHighlights) return;
      const mark = e.target.closest('mark.sq-ink');
      // On a live answer a tap still picks it; select a range to recolor its text.
      if (mark?.closest('[data-do="pick"][aria-disabled="false"]')) return;
      if (!mark || !fieldOf(mark) || window.getSelection()?.toString()) return;
      e.preventDefault();
      openPalette(fieldOf(mark),Number(mark.dataset.start),Number(mark.dataset.end),mark.getBoundingClientRect());
    },{capture:true,...options});
    document.addEventListener('keydown',e => {
      handleQuestionShortcut(e, room);
      if (e.target.closest?.('input,textarea,select')) return;
      if (e.key === 'Escape' && palette) { _destroyHighlighter(); room.querySelector('.sq-card')?.focus(); }
      if (e.key === 'Tab' && palette && !palette.contains(document.activeElement) && selectedRange) {
        e.preventDefault(); palette.querySelector('button').focus();
      }
    },options);
  }


  /* ==========================================================
     SCORE TRACKING (writes to localStorage for dashboard)
     ========================================================== */

  function _incrementQuizCount() {
    try {
      const count = parseInt(localStorage.getItem(SCORE_KEY) || '0', 10);
      localStorage.setItem(SCORE_KEY, count + 1);
    } catch (_) { /* ignore */ }
  }

  /* ==========================================================
     ERROR / STATUS DISPLAY
     ========================================================== */

  function _showErrors(errors) {
    const el = document.getElementById('quiz-errors');
    if (!el) return;

    el.style.display = 'block';
    el.innerHTML = `
      <div class="quiz-error-toast glass-card">
        <span class="quiz-error-icon">⚠️</span>
        <div class="quiz-error-list">
          ${errors.map(e => `<p>${_esc(e)}</p>`).join('')}
        </div>
      </div>
    `;

    // Auto-hide after 8 seconds
    setTimeout(() => _hideErrors(), 8000);
  }

  function _hideErrors() {
    const el = document.getElementById('quiz-errors');
    if (el) el.style.display = 'none';
  }

  /* ==========================================================
     AI QUIZ GENERATOR — Gemini API integration
     ========================================================== */

  async function _handleAIGenerate() {
    if (_aiGenerating) return;

    const titleInput = document.getElementById('ai-deck-title');
    const contentTA = document.getElementById('ai-quiz-content');
    const keyTA = document.getElementById('ai-quiz-key');
    const statusHint = document.getElementById('ai-status-hint');
    const btnText = document.getElementById('ai-generate-btn-text');

    const title = (titleInput && titleInput.value || '').trim();
    const content = (contentTA && contentTA.value || '').trim();
    const answerKey = (keyTA && keyTA.value || '').trim();

    if (!title) {
      if (titleInput) {
        titleInput.style.borderColor = 'var(--danger)';
        setTimeout(() => { titleInput.style.borderColor = ''; }, 2000);
      }
      return;
    }
    if (!content) {
      if (contentTA) {
        contentTA.style.borderColor = 'var(--danger)';
        setTimeout(() => { contentTA.style.borderColor = ''; }, 2000);
      }
      return;
    }

    // Read API key from localStorage
    const apiKey = (() => {
      try { return localStorage.getItem('hub_gemini_api_key') || ''; } catch (_) { return ''; }
    })();

    if (!apiKey) {
      if (statusHint) statusHint.textContent = qt("❌ No API key found. Set it in Settings & Backup.", "❌ Chưa có khóa API. Hãy thêm khóa trong Cài đặt.");
      return;
    }

    _aiGenerating = true;
    if (statusHint) statusHint.textContent = qt("⏳ Generating quiz with AI...", "⏳ Đang tạo câu hỏi bằng AI...");
    if (btnText) btnText.textContent = qt("⏳ Generating...", "⏳ Đang tạo...");

    const prompt = `You are a quiz parser AI. Given raw quiz text and an optional answer key, produce a structured JSON array.

RULES:
1. Parse each question and its options from the provided content.
2. Options must be labeled A, B, C, D, etc.
3. If the answer key is provided, map the correct letters to each question in order.
4. If the answer key is EMPTY, act as an expert and solve each question to determine the correct answer.
5. Return ONLY a valid JSON array — no markdown fences, no explanatory text.

REQUIRED OUTPUT FORMAT:
[{"text": "Question text here?", "options": [{"letter": "A", "text": "Option text", "isCorrect": true}, {"letter": "B", "text": "Option text", "isCorrect": false}]}]

--- CONTENT ---
${content}
--- END CONTENT ---

--- ANSWER KEY ---
${answerKey || '(empty — solve the questions yourself)'}
--- END ANSWER KEY ---`;

    try {
      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + apiKey,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 8192 }
          })
        }
      );

      if (!response.ok) {
        const err = await response.text();
        throw new Error(qt('API error ', 'Lỗi API ') + response.status + ': ' + err.substring(0, 200));
      }

      const data = await response.json();
      const rawText = data.candidates && data.candidates[0] && data.candidates[0].content &&
        data.candidates[0].content.parts && data.candidates[0].content.parts[0] &&
        data.candidates[0].content.parts[0].text;

      if (!rawText) throw new Error(qt("Empty response from Gemini", "Gemini trả về nội dung trống"));

      // Strip markdown fences if present
      let jsonStr = rawText.trim();
      if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
      }

      const questions = JSON.parse(jsonStr);
      if (!Array.isArray(questions) || questions.length === 0) {
        throw new Error(qt("AI did not return a valid question array", "AI trả về danh sách câu hỏi chưa hợp lệ"));
      }

      // Build a single-section deck from the AI response
      const parsed = { sections: [{ title: title, questions: questions }], errors: [] };
      _addDeck(title, parsed);

      // Hide modal and refresh library
      const overlay = document.getElementById('ai-modal-overlay');
      if (overlay) overlay.style.display = 'none';
      if (contentTA) contentTA.value = '';
      if (keyTA) keyTA.value = '';
      if (titleInput) titleInput.value = '';

      _renderLibraryMode();

    } catch (err) {
      console.warn('[Quiz AI]', err);
      if (statusHint) statusHint.textContent = '❌ ' + (err.message || qt("Generation failed", "Tạo câu hỏi thất bại"));
    } finally {
      _aiGenerating = false;
      if (btnText) btnText.textContent = qt("⚡ Generate Quiz", "⚡ Tạo câu hỏi");
    }
  }

  /* ==========================================================
     FILE READING HELPERS (for Import File feature)
     ========================================================== */

  /**
   * Read a File object as plain text using FileReader.
   * @param {File} file
   * @returns {Promise<string>}
   */
  function _readFileAsText(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function (e) { resolve(e.target.result); };
      reader.onerror = function () { reject(new Error(qt("Failed to read file: ", "Không thể đọc tệp: ") + file.name)); };
      reader.readAsText(file);
    });
  }

  /**
   * Read a .docx File using mammoth.js and extract raw text.
   * Requires mammoth.browser.min.js to be loaded via CDN.
   * @param {File} file
   * @returns {Promise<string>}
   */
  function _readDocxFile(file) {
    return new Promise(function (resolve, reject) {
      if (typeof mammoth === 'undefined') {
        reject(new Error(qt('The document reader could not load. Try again.', 'Chưa tải được công cụ đọc tài liệu. Vui lòng thử lại.')));
        return;
      }

      var reader = new FileReader();
      reader.onload = function (e) {
        mammoth.extractRawText({ arrayBuffer: e.target.result })
          .then(function (result) { resolve(result.value); })
          .catch(function (err) { reject(new Error(qt('Failed to parse .docx: ', 'Không thể đọc nội dung .docx: ') + (err.message || err))); });
      };
      reader.onerror = function () { reject(new Error(qt("Failed to read file: ", "Không thể đọc tệp: ") + file.name)); };
      reader.readAsArrayBuffer(file);
    });
  }

  /* ==========================================================
     UTILITY: HTML escaping
     ========================================================== */

  function _esc(str) {
    if (str == null) return '';
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML;
  }

  /** Escape for HTML attributes (shorter, no quotes) */
  function _escAttr(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // --- Public API (module contract) ---
  return {
    id: 'quiz',
    name: 'Quiz',
    icon: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.5"/>
      <path d="M7 9l2 2 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
    render,
    destroy
  };

})();

/* ==========================================================
   EXPORTED: parseQuizText(rawText)
   Public parser function — can be reused or tested externally.
   Parses the custom quiz text format into a structured object.

   Format rules:
     - 'Title at line start → new section
     - Blank lines separate question blocks
     - Optional Note: after options (multiline until the next question block)
     - *B. text → correct answer marker
     - <br /> tags preserved in question/option text

   Returns: { sections: [...], errors: [...] }
   Each section: { title: string, questions: [...] }
   Each question: { text: string, options: [{ letter, text, isCorrect }] }
   ========================================================== */

// One bounded HTTPS reference per prompt; never fetch or store image bytes in the deck.
function quizImageUrl(value) {
  if (typeof value !== 'string' || value.length > 2048 || !/^https:\/\//i.test(value) || /[\s<>"\\\x00-\x1f\x7f]/.test(value)) return '';
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && u.hostname && !u.username && !u.password ? value : '';
  } catch { return ''; }
}
const QUIZ_IMAGE_RE = /^(Image(?:Alt)?)\s*[:\uff1a]\s*(.*)$/i;

function parseQuizText(rawText) {
  const errors = [];
  const sections = [];

  // Normalize line endings
  const lines = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  // --- Step 1: Split into raw sections by ' leader ---
  const rawSections = [];
  let currentSectionStart = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Detect section header: line starts with ' (single quote)
    if (line.length > 0 && line[0] === "'" && line.trim().length > 1) {
      // Close previous section
      if (currentSectionStart !== null) {
        rawSections.push({
          title: lines[currentSectionStart].slice(1).trim(),
          startLine: currentSectionStart + 1,
          endLine: i - 1
        });
      }
      currentSectionStart = i;
    }
  }

  // Don't miss the last section
  if (currentSectionStart !== null) {
    rawSections.push({
      title: lines[currentSectionStart].slice(1).trim(),
      startLine: currentSectionStart + 1,
      endLine: lines.length - 1
    });
  }

  // If no explicit sections found, treat entire text as one unnamed section
  if (rawSections.length === 0 && rawText.trim().length > 0) {
    rawSections.push({
      title: 'Quiz',
      startLine: 0,
      endLine: lines.length - 1
    });
  }

  // --- Step 2: For each section, extract question blocks ---
  for (const rawSec of rawSections) {
    const section = {
      title: rawSec.title || 'Untitled Section',
      questions: []
    };

    // Collect lines for this section
    const secLines = [];
    for (let i = rawSec.startLine; i <= rawSec.endLine && i < lines.length; i++) {
      secLines.push(lines[i]);
    }

    // Split into question blocks by blank lines
    const blocks = _splitIntoBlocks(secLines);

    for (const block of blocks) {
      if (block.length === 0) continue;

      let question;
      try { question = _parseQuestionBlock(block, section.title); }
      catch (e) { errors.push(section.title + ': ' + (block[0] || '').slice(0, 48) + ' — ' + e.message); continue; }
      if (question) {
        section.questions.push(question);
      } else {
        const preview = block[0] ? block[0].substring(0, 40) : '(empty)';
        errors.push(
          `${qt("Skipped invalid question block in", "Đã bỏ qua câu không hợp lệ trong phần")} "${section.title}": "${preview}..." — ${qt("no correct answer (*) found.", "chưa đánh dấu đáp án đúng bằng *.")}`
        );
        console.warn('[Quiz Parser] Skipped invalid block:', block);
      }
    }

    if (section.questions.length > 0) {
      sections.push(section);
    }
  }

  return { sections, errors };
}

/* ----------------------------------------------------------
   PARSER HELPERS
   ---------------------------------------------------------- */

/**
 * Split an array of lines into blocks separated by blank lines.
 * Consecutive blank lines are treated as a single separator.
 */
const QUIZ_NOTE_RE = /^(?:Note|Explanation|Ghi ch\u00fa)\s*[:\uff1a]\s*(.*)$/iu;
const QUIZ_OPTION_RE = /^(\*?)\s*([A-E])\.\s+(.+)$/;

function _splitIntoBlocks(lines) {
  const blocks = [];
  let currentBlock = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) {
      if (currentBlock.length === 0) continue;
      // A separated Note: still belongs to the previous question.
      let next = i + 1;
      while (next < lines.length && !lines[next].trim()) next++;
      if (next < lines.length && (QUIZ_NOTE_RE.test(lines[next].trim()) || QUIZ_IMAGE_RE.test(lines[next].trim())) &&
          currentBlock.some(value => QUIZ_OPTION_RE.test(value.trim()))) {
        i = next - 1;
        continue;
      }
      blocks.push(currentBlock);
      currentBlock = [];
    } else {
      currentBlock.push(line);
    }
  }
  if (currentBlock.length) blocks.push(currentBlock);
  return blocks;
}

/**
 * Parse a question, correct options, and an optional trailing note.
 * Notes are explanations (not personal session notes or answer options).
 */
function _parseQuestionBlock(lines, sectionTitle) {
  const questionLines = [];
  const options = [];
  const noteLines = [];
  let hasCorrectAnswer = false;
  let imageUrl = '', imageAlt = '', hasAlt = false;
  let inNote = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const media = trimmed.match(QUIZ_IMAGE_RE);
    if (media) {
      const value = media[2].trim();
      if (media[1].toLowerCase() === 'image') {
        if (imageUrl || !quizImageUrl(value)) throw new Error(qt("Use one direct HTTPS Image: link per question (up to 2048 characters, no credentials).","Mỗi câu dùng một dòng Image: chứa liên kết HTTPS trực tiếp (tối đa 2048 ký tự, không kèm thông tin đăng nhập)."));
        imageUrl = value;
      } else {
        if (hasAlt || !value || value.length > 240) throw new Error(qt("Use one ImageAlt: description of 1–240 characters.","Mỗi câu dùng một mô tả ImageAlt: dài 1–240 ký tự."));
        imageAlt = value; hasAlt = true;
      }
      continue;
    }
    if (inNote) {
      noteLines.push(trimmed);
      continue;
    }
    const note = trimmed.match(QUIZ_NOTE_RE);
    if (note && options.length >= 2) {
      inNote = true;
      if (note[1]) noteLines.push(note[1]);
      continue;
    }

    const match = trimmed.match(QUIZ_OPTION_RE);
    if (match) {
      const isCorrect = match[1] === '*';
      if (isCorrect) hasCorrectAnswer = true;
      options.push({ letter: match[2], text: match[3].trim(), isCorrect });
    } else {
      questionLines.push(trimmed);
    }
  }

  if (hasAlt && !imageUrl) throw new Error(qt("ImageAlt: needs an Image: link.","ImageAlt: phải đi cùng liên kết Image:."));
  if (options.length < 2 || !hasCorrectAnswer) return null;

  return {
    text: questionLines.join('<br />'),
    ...(imageUrl ? { imageUrl } : {}), ...(imageAlt ? { imageAlt } : {}),
    options,
    ...(noteLines.length ? { explanation: noteLines.join('\n') } : {})
  };
}

// Auto-register with the app router
if (typeof app !== 'undefined') {
  app.register(quizModule);
}
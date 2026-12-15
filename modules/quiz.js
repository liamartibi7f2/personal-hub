/* ============================================================
   HUB.OS — modules/quiz.js
   Multiple-Choice Quiz tool with Multi-Deck Management.

   Three UI States:
     1. LIBRARY — browse saved decks, create new, play, delete
     2. EDITOR  — paste raw text + title, parse & save as deck
     3. PLAY    — interactive multiple-choice quiz

   Decks are persisted in localStorage under key "quiz_decks".
   The parser (parseQuizText) is exported as a public function.

   Module contract:
     - id: 'quiz'
     - render(container) → injects the quiz UI
     - destroy()        → cleans up state
   ============================================================ */

const quizModule = (function () {
  'use strict';

  // --- Constants ---
  const SCORE_KEY   = 'hub_quiz_scores'; // Total quiz sessions (dashboard stat)

  // --- Private state ---
  let _container    = null;
  let _mode         = 'library';   // 'library' | 'editor' | 'play'
  let _quizData     = null;        // Parsed quiz for current play session: { sections: [...] }
  let _currentDeck  = null;        // The deck object being played (has id, title, sections)
  let _answeredMap  = {};          // key: "sectionIdx-questionIdx" → 'correct'|'incorrect'|'revealed'
  let _selectedMap  = {};          // key: "sectionIdx-questionIdx" → option letter user picked
  let _decks        = null;        // In-memory array of all decks (loaded once from HubDB)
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

  // --- Default sample text (shown in the editor textarea) ---
  const DEFAULT_TEXT = `'IELTS Grammar
When we went back to the bookstore, the bookseller _ the book we wanted.
A. sold
*B. had sold
C. sells
D. has sold

'Administrative Law - Organizational Hierarchies
According to standard government structures, which entity directly oversees the provincial People's Committees?
A. The National Assembly
*B. The Central Government
C. The Ministry of Justice
D. Local Councils`;

  /* ==========================================================
     RENDER / DESTROY (module contract)
     ========================================================== */

  async function render(container) {
    _container = container;

    // 1) Show loading state immediately
    container.innerHTML =
      '<div class="tab-content quiz-app" style="display:flex;align-items:center;justify-content:center;min-height:300px">' +
        '<div class="hub-notes-loading" style="font-family:var(--font-mono);color:var(--text-muted);font-size:0.85rem">' +
          '<span class="hub-notes-loading-dot">●</span> Loading decks...' +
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
      container.innerHTML = '<div class="quiz-app"><p>Chưa đọc được thư viện Quiz. Kiểm tra kết nối và tài khoản rồi thử lại.</p><button class="btn btn-primary">Tải lại thư viện</button></div>';
      container.querySelector('button').onclick = () => render(container);
      return;
    }
    if (_container !== container || request !== libraryRequest) return;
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
    _stopTestTimer();
    _destroyHighlighter();
    activeListeners?.abort();
    _decks = null;
    _container = null;
  }

  /* ==========================================================
     MAIN RENDER DISPATCHER
     ========================================================== */

  function _renderApp() {
    if (!_container) return;

    switch (_mode) {
      case 'editor':
        _renderEditorMode();
        break;
      case 'play':
        _renderPlayMode();
        break;
      case 'mode-select':
        _renderModeSelect();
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
      if (_container && status === 'pending') _showToast('Đã lưu trên thiết bị. Đang chờ đồng bộ.');
    }).catch(() => {
      if (_container) _showToast('Chưa lưu được bộ đề. Kiểm tra dung lượng thiết bị và tài khoản.');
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

    let gridHtml = '';

    if (hasDecks) {
      gridHtml = `
        <div class="deck-grid">
          ${decks.map(deck => {
            const saved = _loadPracticeProgress(deck.id);
            const done = Object.values(saved?.answeredMap || {}).filter(s => s === "correct" || s === "incorrect").length;
            const questionCount = deck.sections.reduce((sum, s) => sum + s.questions.length, 0);
            const sectionCount = deck.sections.length;
            return `
              <div class="deck-card glass-card" data-deck-id="${_escAttr(deck.id)}">
                <div class="deck-card-top">
                  <h3 class="deck-card-title">${_esc(deck.title)}</h3>
                  <button class="deck-delete-btn" data-action="delete" data-deck-id="${_escAttr(deck.id)}"
                          title="Delete deck" aria-label="Delete ${_escAttr(deck.title)}">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                      <path d="M3 5h10M6 5V3h4v2M5 5v8a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V5"
                            stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                </div>
                <p class="deck-card-meta">
                  ${questionCount} câu · ${sectionCount} phần
                  ${saved ? `<br>${saved.finished ? 'Phiên gần nhất' : 'Đang học'} · ${done}/${saved.shuffledQuestions?.reduce((n,s) => n+s.questions.length,0) || questionCount} câu đã trả lời` : ''}
                </p>
                <div class="deck-card-actions">
                  <button class="deck-play-btn" data-action="play" data-deck-id="${_escAttr(deck.id)}">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                      <polygon points="4,2 14,8 4,14"/>
                    </svg>
                    ${saved ? 'Mở phiên đã lưu' : 'Bắt đầu học'}
                  </button>
                  <button class="hub-quiz-share-btn" data-action="share" data-deck-id="${_escAttr(deck.id)}"
                          title="Share this deck" aria-label="Share ${_escAttr(deck.title)}">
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
      <div class="tab-content quiz-app">
        <!-- Header row -->
        <div class="quiz-header-row">
          <h2 class="section-header" style="margin-bottom:0;">Thư viện Quiz</h2>
          <span class="quiz-badge">${hasDecks ? decks.length + ' deck' + (decks.length !== 1 ? 's' : '') : 'Empty'}</span>
        </div>

        ${localLibrary ? '<p class="deck-card-meta">Đang xem thư viện lưu trên thiết bị.</p>' : ''}
        <!-- Create & AI buttons (always visible) -->
        <div class="quiz-library-actions">
          <button class="btn btn-primary deck-create-btn" id="btn-create-deck">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <line x1="9" y1="3" x2="9" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              <line x1="3" y1="9" x2="15" y2="9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            Tạo bộ đề
          </button>
          <button class="btn btn-secondary deck-ai-btn" id="btn-ai-generate">
            <span class="ai-btn-icon">✨</span> AI Generate
          </button>
        </div>

        ${hasDecks ? '<div class="sq-config"><label>Tìm bộ đề <input type="search" id="sq-search" placeholder="Tên bộ đề"></label><label><input type="checkbox" id="sq-ongoing"> Đang học</label></div><p hidden id="sq-no-decks">Không tìm thấy bộ đề phù hợp.</p>' : ''}
        ${hasDecks ? gridHtml : `
          <!-- Empty state -->
          <div class="empty-state">
            <div class="empty-state-icon">📝</div>
            <h3>No decks yet</h3>
            <p>Create your first quiz deck by pasting formatted text.</p>
            <button class="btn btn-primary" id="btn-create-first">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <line x1="9" y1="3" x2="9" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                <line x1="3" y1="9" x2="15" y2="9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
              Create Your First Deck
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
            <span class="hub-quiz-import-title">Import Shared Deck</span>
          </div>
          <div class="hub-quiz-import-row">
            <span class="hub-quiz-import-prefix">#</span>
            <input type="text" id="hub-quiz-import-input" class="hub-quiz-import-input"
                   placeholder="ENTER ACCESS CODE" maxlength="6" spellcheck="false" autocomplete="off">
            <button class="hub-quiz-import-btn" id="hub-quiz-import-btn">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M5 8l2 2 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              Import
            </button>
          </div>
          <div class="hub-quiz-import-status" id="hub-quiz-import-status"></div>
        </div>

        <!-- Share Modal (hidden by default) -->
        <div class="hub-quiz-share-overlay" id="hub-quiz-share-overlay" style="display:none;">
          <div class="hub-quiz-share-modal glass-card">
            <div class="hub-quiz-share-header">
              <h3 class="hub-quiz-share-title">Deck Shared</h3>
              <button class="hub-quiz-share-close" id="hub-quiz-share-close" aria-label="Close">&times;</button>
            </div>
            <div class="hub-quiz-share-body">
              <p class="hub-quiz-share-desc">Share this code or link with others to let them import this deck.</p>
              <div class="hub-quiz-share-code-display" id="hub-quiz-share-code-display">------</div>
              <div class="hub-quiz-share-link-row">
                <input type="text" class="hub-quiz-share-link-input" id="hub-quiz-share-link-input" readonly
                       placeholder="https://...">
                <button class="hub-quiz-share-copy-btn" id="hub-quiz-share-copy-btn">
                  Copy Link
                </button>
              </div>
              <div class="hub-quiz-share-feedback" id="hub-quiz-share-feedback"></div>
            </div>
            <div class="hub-quiz-share-footer">
              <button class="btn btn-ghost" id="hub-quiz-share-done">Done</button>
            </div>
          </div>
        </div>

        <!-- AI Generator Modal (hidden by default) -->
        <div class="ai-modal-overlay" id="ai-modal-overlay" style="display:none;">
          <div class="ai-modal glass-card">
            <div class="ai-modal-header">
              <h3><span class="ai-modal-icon">✨</span> AI Quiz Generator</h3>
              <button class="ai-modal-close" id="btn-ai-close" aria-label="Close">&times;</button>
            </div>
            <div class="ai-modal-body">
              <div class="form-group">
                <label for="ai-deck-title">Deck Title</label>
                <input type="text" id="ai-deck-title" class="form-group input" placeholder="e.g., Biology 101, SAT Math..." autocomplete="off">
              </div>
              <div class="form-group">
                <label for="ai-quiz-content">Quiz Content</label>
                <textarea id="ai-quiz-content" class="quiz-textarea glass ai-textarea" placeholder="Paste your Quiz questions and options here..." spellcheck="false"></textarea>
              </div>
              <div class="form-group">
                <label for="ai-quiz-key">Answer Key <span class="ai-label-hint">(Optional — leave blank to let AI solve it)</span></label>
                <textarea id="ai-quiz-key" class="quiz-textarea glass ai-textarea-key" placeholder="Paste Answer Key here (Optional - Leave blank to let AI solve it)" spellcheck="false"></textarea>
              </div>
            </div>
            <div class="ai-modal-footer">
              <span class="ai-footer-hint" id="ai-status-hint">Powered by Gemini</span>
              <div class="ai-modal-actions">
                <button class="btn btn-ghost" id="btn-ai-cancel">Cancel</button>
                <button class="btn btn-primary" id="btn-ai-generate-confirm">
                  <span id="ai-generate-btn-text">⚡ Generate Quiz</span>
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

    // Play, Share, and Delete buttons on deck cards (delegated)
    _container.querySelector('.deck-grid')?.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      e.stopPropagation();
      var action = btn.dataset.action;
      var id = btn.dataset.deckId;
      if (action === 'play') _handlePlayDeck(id);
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
            fb.textContent = '✓ Link copied to clipboard!';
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

    if (!confirm(`Delete "${deck.title}"? This cannot be undone.`)) return;

    _deleteDeck(deckId);
    _renderLibraryMode();
  }

  /* ==========================================================
     STATE 2 — DECK EDITOR
     (Modified from the original input mode — adds title field)
     ========================================================== */

  function _renderEditorMode() {
    if (!_container) return;

    _container.innerHTML = `
      <div class="tab-content quiz-app">
        <!-- Header -->
        <div class="quiz-header-row">
          <button class="btn btn-ghost" id="btn-back-library" style="padding:6px 14px;">
            ⬅ Back
          </button>
          <h2 class="section-header" style="margin-bottom:0;">Tạo bộ đề</h2>
          <span class="quiz-badge">Editor</span>
        </div>

        <!-- Deck Title Input -->
        <div class="form-group">
          <label for="deck-title-input">Deck Title</label>
          <input
            type="text"
            id="deck-title-input"
            class="form-group input"
            placeholder="e.g., IELTS Grammar, History 101, SAT Vocabulary..."
            autocomplete="off"
          >
        </div>

        <!-- Hidden file input (triggered by button in action bar) -->
        <input type="file" id="hub-quiz-file-upload" accept=".txt,.md,.docx" style="display:none;">

        <!-- Info card -->
        <div class="quiz-info glass-card">
          <div class="quiz-info-icon">📋</div>
          <div class="quiz-info-text">
            <p>Paste your quiz text below using the supported format:</p>
            <code>'Section Title</code> starts a section —
            <code>*B. answer</code> marks the correct option.
            Questions are separated by blank lines.
          </div>
        </div>

        <!-- Textarea -->
        <textarea
          class="quiz-textarea glass"
          id="quiz-textarea"
          placeholder="Paste your quiz text here..."
          spellcheck="false"
        >${_esc(DEFAULT_TEXT)}</textarea>

        <!-- Action buttons -->
        <div class="quiz-actions">
          <button class="btn btn-primary quiz-generate-btn" id="btn-save-deck">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M2 9l4 4 8-8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            Save Deck
          </button>
          <button class="btn btn-ghost" id="hub-quiz-import-file-btn" type="button">
            📂 Import File
          </button>
          <button class="btn btn-ghost" id="btn-reset-default">
            ↺ Load Sample
          </button>
          <button class="btn btn-ghost" id="btn-cancel-editor">
            Cancel
          </button>
        </div>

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
            _showErrors(['Unsupported file type. Use .txt, .md, or .docx']);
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

          _showToast('File imported: ' + file.name);
        } catch (err) {
          console.error('[Quiz] File import failed:', err);
          _showErrors(['Failed to read file: ' + err.message]);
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
      errors.push('Please enter a deck title.');
    }
    if (!rawText) {
      errors.push('Please paste or type some quiz text.');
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
    } else {
      _hideErrors();
    }

    // Validate at least one question was parsed
    let totalQuestions = 0;
    (result.sections || []).forEach(function (section) {
      totalQuestions += section.questions.length;
    });
    if (totalQuestions === 0) {
      _showErrors(['No valid questions found. Check your formatting and try again.']);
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

    _container.innerHTML = `
      <div class="tab-content quiz-app">
        <div class="quiz-header-row">
          <button class="btn btn-ghost" id="btn-back-from-select" style="padding:6px 14px;">← Quay lại</button>
          <h2 class="section-header" style="margin-bottom:0;">${_esc(deckTitle)}</h2>
          <span class="quiz-badge">${totalQuestions} câu</span>
        </div>

        <div class="mode-select-container">
          <div class="mode-select-card glass-card" id="mode-practice">
            <div class="mode-select-icon">📝</div>
            <h3>Luyện tập</h3>
            <p>Chọn đáp án rồi nhấn Kiểm tra để xem phản hồi. Phiên được lưu trên thiết bị.</p>
            <button class="btn btn-primary" id="btn-start-practice" data-mode="practice">
              ${hasProgress ? (progressData.finished ? 'Xem kết quả' : 'Tiếp tục luyện tập') : 'Bắt đầu luyện tập'}
            </button>
            ${hasProgress ? `
              <button class="btn btn-ghost" id="btn-restart-practice" style="margin-top: 8px; width: 100%;" data-action="restart">
                Bắt đầu lại
              </button>
            ` : ''}
          </div>

          <div class="mode-select-card glass-card" id="mode-test">
            <div class="mode-select-icon">⏱️</div>
            <h3>Kiểm tra</h3>
            <p>Đổi lựa chọn bất cứ lúc nào trước khi nộp. Bài tự nộp khi hết giờ.</p>
            <div class="mode-test-time">
              <label for="test-time-input">Giới hạn phút (0 = tự do)</label>
              <input type="number" id="test-time-input" class="form-group input" value="45" min="0" max="180" step="1">
            </div>
            <button class="btn btn-accent" data-mode="test">Bắt đầu kiểm tra</button>
          </div>
        </div>

        <details class="sq-settings"><summary>Tùy chọn cho phiên mới</summary>
        <div class="sq-config"><label>Cách hiển thị <select id="sq-layout-choice"><option value="single">Từng câu</option><option value="list">Danh sách</option></select></label>
        <label><input id="sq-instant" type="checkbox"> Chấm ngay khi chọn trong luyện tập</label></div>
        <div class="mode-shuffle-container glass-card">
          <div class="mode-shuffle-row">
            <div class="mode-shuffle-info">
              <span class="mode-shuffle-icon" aria-hidden="true">🔀</span>
              <div class="mode-shuffle-text">
                <span class="mode-shuffle-label">Đảo câu hỏi</span>
                <span class="mode-shuffle-hint">Thay đổi thứ tự câu trong mỗi phần</span>
              </div>
            </div>
            <label class="toggle-switch" title="Toggle shuffle questions">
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
                <span class="mode-shuffle-label">Đảo đáp án</span>
                <span class="mode-shuffle-hint">Thay đổi vị trí đáp án trong câu</span>
              </div>
            </div>
            <label class="toggle-switch" title="Toggle shuffle answers">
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
                <span class="mode-shuffle-label">Phạm vi câu hỏi</span>
                <span class="mode-shuffle-hint">Chọn câu theo số thứ tự (1-${totalQuestions})</span>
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
                aria-label="Start question number"
              >
              <span class="mode-range-separator" aria-hidden="true">to</span>
              <input
                type="number"
                id="range-end-input"
                class="mode-range-input"
                placeholder="${totalQuestions}"
                min="1"
                max="${totalQuestions}"
                step="1"
                inputmode="numeric"
                aria-label="End question number"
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
        alert('Please enter valid numbers for both Start and End, or leave both blank.');
        return { valid: false };
      }

      if (start < 1 || start > totalQuestions) {
        alert('Start question must be between 1 and ' + totalQuestions + '.');
        return { valid: false };
      }

      if (end < 1 || end > totalQuestions) {
        alert('End question must be between 1 and ' + totalQuestions + '.');
        return { valid: false };
      }

      if (start > end) {
        alert('Start question cannot be greater than End question.');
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
        if (!confirm("Thay thế phiên luyện tập đã lưu?")) return;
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

  let highlightMode = false;
  function setupRoom() {
    expandedSections.clear();
    mappedRow = null;
    highlightMode = false;
    rows = _quizData.sections.flatMap((s, si) => s.questions.map((q, qi) => ({
      q, key: si + '-' + qi, sectionIndex: si, section: s.title || 'Phần ' + (si + 1)
    })));
    current = 0;
    flags = {};
    reviewing = null;
    navFilter = 'all';
    finished = false;
    listView = _container.querySelector('#sq-layout-choice')?.value === 'list';
    instantGrade = !!_container.querySelector('#sq-instant')?.checked;
    undoMark = null;
    markMessage = '';
    saveMessage = '';
    marks = {};
    try { marks = JSON.parse(localStorage.getItem(markKey()) || '{}') || {}; }
    catch { markMessage = 'Chưa đọc được highlight trên thiết bị.'; }
    deadline = Date.now() + _testTimeLimit * 1000;
  }

  function persistPractice() {
    if (_testMode || reviewing) return;
    try {
      localStorage.setItem(_getProgressKey(_currentDeck.id), JSON.stringify({
        shuffledQuestions: _quizData.sections, answeredMap: _answeredMap, selectedMap: _selectedMap,
        shuffleEnabled: _shuffle, shuffleAnswersEnabled: _shuffleAnswers,
        currentIndex: current, flags, finished, listView, instantGrade, savedAt: Date.now(), version: 2
      }));
      saveMessage = 'Đã lưu trên thiết bị';
    } catch { saveMessage = 'Chưa lưu được phiên trên thiết bị'; }
  }

  function _startPlaySession() {
    if (!_quizData.sections.some(s => s.questions.length)) return _showToast('Bộ đề chưa có câu hỏi.');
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
    if (!left) finishRound();
  }

  const statusLabels = { correct: '✓ Đúng', incorrect: '✕ Sai', revealed: '◉ Đã xem đáp án',
    unanswered: '○ Chưa làm', selected: '● Đã chọn', flagged: '☆ Đánh dấu' };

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

  function finishRound() {
    if (finished) return;
    if (_testMode) rows.forEach(grade);
    else rows.forEach(({key}) => { if (!_answeredMap[key]) delete _selectedMap[key]; });
    if (!reviewing) _incrementQuizCount();
    finished = true;
    _stopTestTimer();
    navFilter = 'all';
    persistPractice();
    _renderPlayMode();
    _container.querySelector('.sq-results')?.focus();
  }

  function renderQuestion(row, i) {
    const { q, key } = row;
    const status = statusOf(key);
    const graded = !!_answeredMap[key] || finished;
    const selected = _selectedMap[key];
    const solution = q.options.filter(o => o.isCorrect).map(o => o.letter).join(', ');
    return `<article class="sq-card" id="sq-q-${i}" data-row="${i}" tabindex="-1">
      <header><span>${_esc(row.section)} · Câu ${i + 1}/${rows.length}</span>
      <button data-do="flag" aria-pressed="${!!flags[key]}">${flags[key] ? '★ Đã đánh dấu' : '☆ Đánh dấu'}</button></header>
      <h2 data-field="prompt">${fieldHtml(q, 'prompt', q.text)}</h2>
      <div class="sq-options">${q.options.map(o => {
        const picked = selected === o.letter;
        const field = 'option-' + o.studyId;
        const outcome = graded && o.isCorrect ? 'correct' : graded && picked ? 'incorrect' : '';
        const tag = highlightMode ? "div" : "button";
        return `<${tag} class="sq-option ${outcome}" ${highlightMode ? '' : 'data-do="pick"'} data-letter="${_escAttr(o.letter)}"
          aria-pressed="${picked}" aria-disabled="${graded}"><b>${_esc(o.letter)}</b>
          <span data-field="${_escAttr(field)}">${fieldHtml(q, field, o.text)}</span>
          <small>${outcome === 'correct' ? '✓ Đúng' : outcome === 'incorrect' ? '✕ Sai' : picked ? '●' : ''}</small></${tag}>`;
      }).join('')}</div>
      ${graded ? `<section class="sq-feedback" role="status"><strong>${statusLabels[status]}</strong> · Đáp án ${_esc(solution)}
        ${q.explanation ? `<p data-field="why">${fieldHtml(q, 'why', q.explanation)}</p>` : ''}</section>` : ''}
      <details class="sq-note"><summary>Ghi chú của tôi${noteFor(q) ? ' •' : ''}</summary>
        <textarea aria-label="Ghi chú cho câu hỏi" rows="3" maxlength="4000" data-note>${_esc(noteFor(q))}</textarea>
        </details>
      <footer>
        ${!graded && !_testMode ? `<button data-do="reveal">Xem đáp án</button>
        ${instantGrade ? '' : `<button class="sq-primary" data-do="grade" ${selected ? '' : 'disabled'}>Kiểm tra</button>`}` : ''}
        ${!listView && i > 0 ? '<button data-do="prev">Câu trước</button>' : ''}
        ${!listView && i < rows.length - 1 ? '<button data-do="next">Câu tiếp →</button>' : ''}
      </footer></article>`;
  }

  function reviewMatches(row, group) {
    if (group === 'flagged') return !!flags[row.key];
    if (group === 'needs') return !!flags[row.key] || ['incorrect','revealed','unanswered'].includes(statusOf(row.key));
    return group === statusOf(row.key);
  }

  function resultsHtml(t) {
    const answered = t.correct + t.incorrect;
    const accuracy = answered ? Math.round(100 * t.correct / answered) + '%' : 'Chưa có dữ liệu';
    const groups = [['needs','Tất cả câu cần củng cố'], ['incorrect','Câu sai'], ['revealed','Đã xem đáp án'],
      ['flagged','Đã đánh dấu'], ['unanswered','Chưa làm']].filter(([g]) => rows.some(r => reviewMatches(r,g)));
    return `<section class="sq-results" tabindex="-1"><h2>${reviewing ? 'Kết quả lượt ôn' : 'Kết quả lượt đầu'}</h2>
      <p><strong>${accuracy}</strong> độ chính xác · ${t.correct}/${answered} câu tự trả lời đúng</p>
      <p>✓ ${t.correct} đúng · ✕ ${t.incorrect} sai · ◉ ${t.revealed} đã xem · ○ ${t.unanswered} chưa làm</p>
      ${reviewing ? '<button data-do="restore">Về kết quả lượt đầu</button>' : groups.length ? `<select aria-label="Nhóm câu để ôn" data-review-group>
        ${groups.map(([g,label]) => `<option value="${g}">${label} (${rows.filter(r => reviewMatches(r,g)).length})</option>`).join('')}</select>
        <button class="sq-primary" data-do="review">Ôn lại</button>` : ''}</section>`;
  }

  function noteFor(q) {
    const note = marks[fieldKey(q,'note')];
    return note?.source === q.text ? note.body : '';
  }

  function notebookHtml() {
    const items = rows.map(({q}, i) => {
      const entries = [['prompt',q.text], ...q.options.map(o => ['option-'+o.studyId,o.text])];
      if (finished || _answeredMap[rows[i].key]) entries.push(['why',q.explanation]);
      const excerpts = entries.flatMap(([field,raw]) => {
        const entry = marks[fieldKey(q,field)];
        if (!entry || entry.text !== plain(raw)) return [];
        return entry.parts.filter(p => Object.hasOwn(inks,p.color)).map(p =>
          `<li><mark class="sq-ink sq-${p.color}">${_esc(entry.text.slice(p.start,p.end))}</mark></li>`);
      });
      const note = noteFor(q);
      if (!note && !excerpts.length) return '';
      return `<article><button data-do="jump" data-index="${i}">Mở câu ${i+1}</button>
        ${excerpts.length ? '<ul>' + excerpts.join('') + '</ul>' : ''}
        ${note ? `<p>${_esc(note)}</p>` : ''}</article>`;
    }).join('');
    return items || '<p>Chọn đoạn văn bản trong một câu để tô màu, hoặc mở Ghi chú của tôi.</p>';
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
      const label = row.section + ', câu ' + (index + 1) + ', ' + statusLabels[status]
        + (flags[row.key] ? ', đã đánh dấu' : '');
      group.buttons.push(`<button data-do="jump" data-index="${index}" aria-current="${index === current}" aria-label="${_escAttr(label)}">
        ${index + 1}<small>${statusLabels[status].split(' ')[0]}${flags[row.key] ? '★' : ''}</small></button>`);
    });
    const sections = Array.from(groups.values()).filter(group => group.buttons.length).map(group => {
      const range = group.first === group.last ? group.first + 1 : (group.first + 1) + '–' + (group.last + 1);
      const open = expandedSections.has(group.id);
      return `<section class="sq-nav-section"><h3><button type="button" data-do="toggle-section" data-section="${group.id}" aria-expanded="${open}">
        <span class="sq-nav-heading">${_esc(group.title)}<span class="sq-nav-count">Đã làm ${group.done}/${group.total} câu</span></span><small>Câu ${range}</small></button></h3>
        <div class="sq-grid" ${open ? '' : 'hidden'}>${group.buttons.join('')}</div></section>`;
    }).join('');
    return `<div class="sq-nav-content"><p class="sq-nav-location">Đang xem <strong>${_esc(rows[current].section)}</strong> · Câu ${current + 1}</p>
      <label>Lọc câu <select data-filter>${filters.map(f => `<option value="${f}" ${navFilter === f ? 'selected' : ''}>
      ${statusLabels[f] || 'Tất cả'}</option>`).join('')}</select></label>
      <div class="sq-nav-groups">${sections || '<p>Không có câu phù hợp.</p>'}</div></div>`;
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
    _container.innerHTML = `<div class="tab-content sq-room">
      <header class="sq-title"><button data-do="back">← Thư viện</button><h1>${_esc(_currentDeck.title)}</h1>
      <span>${reviewing ? 'Ôn lại' : _testMode ? 'Kiểm tra' : 'Luyện tập'}</span></header>
      <section class="sq-hp"><div><strong>ϟ Study HP</strong><span>${answered}/${rows.length} câu ${_testMode && !finished ? 'đã chọn' : 'đã trả lời'} · ${percent}%</span></div>
      <progress aria-label="Tiến trình làm bài" max="${rows.length}" value="${answered}"></progress>
      <div class="sq-sub"><span>${_testMode && !finished ? (_testTimeLimit ? 'Còn lại <b data-clock></b>' : 'Không giới hạn thời gian') : `✓ ${t.correct} đúng · ✕ ${t.incorrect} sai · ◉ ${t.revealed} đã xem`}</span>
      <span role="status">${_esc(markMessage || saveMessage)}</span></div></section>
      ${finished ? resultsHtml(t) : ''}
      <div class="sq-layout"><section><div class="sq-tools"><button data-do="layout">${listView ? 'Xem từng câu' : 'Xem danh sách'}</button>
      <button data-do="ink-mode" aria-pressed="${highlightMode}">${highlightMode ? 'Tô chữ đang bật · Tắt' : 'Tô chữ'}</button>
      <button data-do="notebook">Sổ tay phiên học</button>
      <button class="sq-map-open" data-do="map">Bản đồ câu hỏi</button>
      ${undoMark ? '<button data-do="undo">Hoàn tác tô màu</button>' : ''}</div>
      ${listView ? rows.map(renderQuestion).join('') : renderQuestion(rows[current], current)}
      <div class="sq-end">${!finished && !_testMode && t.unanswered ? '<button data-do="reveal-all">Xem toàn bộ đáp án</button>' : ''}
      ${finished && !reviewing ? '<button data-do="retry">Làm lại phiên</button>' : ''}
      ${!finished ? `<button data-do="finish">${_testMode ? 'Nộp bài' : 'Kết thúc lượt học'}</button>` : ''}
      ${reviewing && !finished ? '<button data-do="restore">Về kết quả lượt đầu</button>' : ''}</div></section>
      <aside class="sq-map"><h2>Bản đồ câu hỏi</h2>${navigatorHtml()}</aside></div>
      <dialog class="sq-sheet sq-nav-sheet" aria-label="Bản đồ câu hỏi"><header><h2>Bản đồ câu hỏi</h2><button data-do="close">Đóng</button></header>${navigatorHtml()}</dialog>
      <dialog class="sq-sheet sq-notebook" aria-label="Sổ tay phiên học"><header><h2>Sổ tay phiên học</h2><button data-do="close">Đóng</button></header><div></div></dialog></div>`;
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
      room.querySelector('.sq-sub [role=status]').textContent = markMessage || 'Đã lưu ghi chú';
    });
    room.addEventListener('change', e => {
      if (!e.target.matches('[data-filter]')) return;
      navFilter = e.target.value;
      room.querySelectorAll('.sq-map,.sq-nav-sheet').forEach(map => {
        map.querySelector('.sq-nav-content').outerHTML = navigatorHtml();
        scrollMapToCurrent(map);
      });
      (room.querySelector('.sq-nav-sheet[open] select') || room.querySelector('.sq-map select'))?.focus();
    });
    initMarks(room);
    if (_testMode && _testTimeLimit && !finished && !_testTimerId) _testTimerId = setInterval(tickTimer,500);
    tickTimer();
  }

  function roomClick(event) {
    const btn = event.target.closest('[data-do]');
    if (!btn || event.defaultPrevented) return;
    const action = btn.dataset.do;
    const card = btn.closest('[data-row]');
    if (card) current = Number(card.dataset.row);
    const row = rows[current];
    if (!row) return;
    if (_testMode && _testTimeLimit && !finished && Date.now() >= deadline) return finishRound();
    if (action === 'pick' && event.detail && window.getSelection()?.toString().trim()) return;
    const dialog = _container.querySelector('dialog');
    switch (action) {
      case 'ink-mode': highlightMode = !highlightMode; break;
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
        if (_testMode && !finished && !confirm('Thoát bài kiểm tra đang làm?')) return;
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
        if (!confirm('Bắt đầu lượt mới với cùng phạm vi câu hỏi?')) return;
        _answeredMap = {}; _selectedMap = {};
        return _startPlaySession();
      case 'reveal-all':
        if (!confirm('Xem đáp án cho tất cả câu còn lại và kết thúc phiên?')) return;
        rows.forEach(({key}) => {
          if (!_answeredMap[key]) { _answeredMap[key] = 'revealed'; delete _selectedMap[key]; }
        });
        return finishRound();
      case 'finish': {
        const pending = counts().unanswered;
        if (pending && !confirm('Còn ' + pending + ' câu chưa làm. Kết thúc lượt này?')) return;
        return finishRound();
      }
      case 'review': {
        const group = _container.querySelector('[data-review-group]').value;
        const queue = rows.filter(r => reviewMatches(r, group));
        if (!queue.length) return;
        reviewing = { rows, current, flags, answered: _answeredMap, selected: _selectedMap, test: _testMode };
        rows = queue; flags = {}; _answeredMap = {}; _selectedMap = {}; _testMode = false;
        current = 0; finished = false; navFilter = 'all'; saveMessage = 'Lượt ôn riêng'; break;
      }
      case 'restore': {
        const original = reviewing;
        rows = original.rows; current = original.current; flags = original.flags; _testMode = original.test;
        _answeredMap = original.answered; _selectedMap = original.selected; reviewing = null;
        finished = true; navFilter = 'all'; saveMessage = ''; break;
      }
      case 'undo': undoHighlight(); break;
      default: return;
    }
    persistPractice();
    _renderPlayMode();
    const target = _container.querySelector('#sq-q-' + current);
    if (action === 'pick') target?.querySelector('[aria-pressed="true"].sq-option')?.focus({preventScroll:true});
    else if (action === 'jump') target?.focus();
    else target?.focus({preventScroll:true});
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
      _showToast('Share modal unavailable — please reload the page.');
      shareBtns.forEach(function (btn) { btn.disabled = false; });
      return;
    }

    // Show loading state
    if (codeDisplay) codeDisplay.textContent = 'GENERATING...';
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
      if (codeDisplay) codeDisplay.textContent = 'ERROR';
      // Show error in the visible import-status field
      var importStatus = document.getElementById('hub-quiz-import-status');
      if (importStatus) {
        importStatus.textContent = err.message || 'Failed to share deck. Check your connection.';
        importStatus.className = 'hub-quiz-import-status hub-quiz-import-status--error';
        setTimeout(function () {
          if (importStatus) importStatus.textContent = '';
        }, 6000);
      }
      if (feedbackEl) {
        feedbackEl.textContent = err.message || 'Failed to share deck. Check your connection.';
        feedbackEl.style.color = 'var(--danger)';
      }
      _showToast('Share failed: ' + (err.message || 'Check connection'));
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
      statusEl.textContent = 'Enter a valid 6-character code';
      statusEl.className = 'hub-quiz-import-status hub-quiz-import-status--error';
      return;
    }

    statusEl.textContent = 'Importing...';
    statusEl.className = 'hub-quiz-import-status hub-quiz-import-status--loading';

    try {
      var deckData = await HubDB.importSharedQuiz(code);
      if (!deckData) {
        statusEl.textContent = 'Code not found. Check the code and try again.';
        statusEl.className = 'hub-quiz-import-status hub-quiz-import-status--error';
        return;
      }

      // Duplicate check: prevent importing the same deck twice
      var deckTitle = (deckData.title || 'Imported Deck').trim();
      var duplicate = _decks.some(function (d) {
        return d.title.toLowerCase() === deckTitle.toLowerCase();
      });
      if (duplicate) {
        statusEl.textContent = 'Deck "' + deckTitle + '" already exists in your library.';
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

      statusEl.textContent = '✓ Deck imported successfully!';
      statusEl.className = 'hub-quiz-import-status hub-quiz-import-status--success';

      // Clear input and re-render library
      input.value = '';
      setTimeout(function () {
        _renderLibraryMode();
        _showToast('Deck "' + deckTitle + '" imported!');
      }, 800);
    } catch (err) {
      console.error('[Quiz] Import failed:', err.message || err);
      statusEl.textContent = err.message || 'Network error. Please try again.';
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
        _showToast('Deck "' + (deckData.title || 'Imported Deck').trim() + '" already exists in your library.');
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
        _showToast('Deck "' + newDeck.title + '" imported from shared link!');
      }
    } catch (err) {
      console.error('[Quiz] URL import failed:', err.message || err);
      history.replaceState(null, '', window.location.pathname);
      _showToast(err.message || 'Failed to import shared quiz.');
    }
  }

  /* ==========================================================
     HELPER: Get correct option letter for a question
     ========================================================== */

  const inks = { yellow: 'Ý chính', cyan: 'Từ khóa', pink: 'Dễ nhầm', purple: 'Tìm hiểu thêm', green: 'Ví dụ' };
  let palette;
  let selectedRange;

  function markKey() { return 'hub_quiz_marks_' + _currentDeck.id; }
  function plain(text) { return String(text || '').replace(/<br\s*\/?\s*>/gi, '\n'); }
  function fieldKey(q, field) { return JSON.stringify([q.studyId, field]); }

  function fieldHtml(q, field, rawText) {
    const text = plain(rawText);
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
    } catch { markMessage = 'Chưa lưu được highlight trên thiết bị'; }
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
      palette.setAttribute('aria-label','Tô màu đoạn đã chọn');
      palette.innerHTML = Object.entries(inks).map(([c,name]) => `<button class="sq-${c}" data-ink="${c}" title="${name}" aria-label="${name}">●</button>`).join('') + '<button data-ink="">Xóa</button>';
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
      const mark = e.target.closest('mark');
      if (!mark || !fieldOf(mark) || window.getSelection()?.toString()) return;
      e.preventDefault();
      openPalette(fieldOf(mark),Number(mark.dataset.start),Number(mark.dataset.end),mark.getBoundingClientRect());
    },{capture:true,...options});
    document.addEventListener('keydown',e => {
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
      if (statusHint) statusHint.textContent = '❌ No API key found. Set it in Settings & Backup.';
      return;
    }

    _aiGenerating = true;
    if (statusHint) statusHint.textContent = '⏳ Generating quiz with AI...';
    if (btnText) btnText.textContent = '⏳ Generating...';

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
        throw new Error('API error ' + response.status + ': ' + err.substring(0, 200));
      }

      const data = await response.json();
      const rawText = data.candidates && data.candidates[0] && data.candidates[0].content &&
        data.candidates[0].content.parts && data.candidates[0].content.parts[0] &&
        data.candidates[0].content.parts[0].text;

      if (!rawText) throw new Error('Empty response from Gemini');

      // Strip markdown fences if present
      let jsonStr = rawText.trim();
      if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
      }

      const questions = JSON.parse(jsonStr);
      if (!Array.isArray(questions) || questions.length === 0) {
        throw new Error('AI did not return a valid question array');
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
      if (statusHint) statusHint.textContent = '❌ ' + (err.message || 'Generation failed');
    } finally {
      _aiGenerating = false;
      if (btnText) btnText.textContent = '⚡ Generate Quiz';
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
      reader.onerror = function () { reject(new Error('Failed to read file: ' + file.name)); };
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
        reject(new Error('Mammoth.js library is not loaded. Cannot parse .docx files.'));
        return;
      }

      var reader = new FileReader();
      reader.onload = function (e) {
        mammoth.extractRawText({ arrayBuffer: e.target.result })
          .then(function (result) { resolve(result.value); })
          .catch(function (err) { reject(new Error('Failed to parse .docx: ' + (err.message || err))); });
      };
      reader.onerror = function () { reject(new Error('Failed to read file: ' + file.name)); };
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
     - *B. text → correct answer marker
     - <br /> tags preserved in question/option text

   Returns: { sections: [...], errors: [...] }
   Each section: { title: string, questions: [...] }
   Each question: { text: string, options: [{ letter, text, isCorrect }] }
   ========================================================== */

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

      const question = _parseQuestionBlock(block, section.title);
      if (question) {
        section.questions.push(question);
      } else {
        const preview = block[0] ? block[0].substring(0, 40) : '(empty)';
        errors.push(
          `Skipped invalid question block in "${section.title}": "${preview}..." — no correct answer (*) found.`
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
function _splitIntoBlocks(lines) {
  const blocks = [];
  let currentBlock = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip leading blank lines
    if (currentBlock.length === 0 && line.trim() === '') {
      continue;
    }

    if (line.trim() === '') {
      // Blank line — end current block (if not empty)
      if (currentBlock.length > 0) {
        blocks.push(currentBlock);
      }
      currentBlock = [];
    } else {
      currentBlock.push(line);
    }
  }

  // Don't miss the last block
  if (currentBlock.length > 0) {
    blocks.push(currentBlock);
  }

  return blocks;
}

/**
 * Parse a single question block (array of lines) into a question object.
 * Returns null if the block doesn't have a valid correct answer.
 */
function _parseQuestionBlock(lines, sectionTitle) {
  const questionLines = [];
  const options = [];
  let hasCorrectAnswer = false;

  // Regex: optional *, letter A-E, period, space, then option text
  const optionRe = /^(\*?)\s*([A-E])\.\s+(.+)$/;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === '') continue;

    const match = trimmed.match(optionRe);
    if (match) {
      const isCorrect = match[1] === '*';
      const letter = match[2];
      const text = match[3].trim();

      if (isCorrect) hasCorrectAnswer = true;

      options.push({ letter, text, isCorrect });
    } else {
      // Not an option line → part of the question text
      questionLines.push(trimmed);
    }
  }

  // Must have at least 2 options and a correct answer
  if (options.length < 2 || !hasCorrectAnswer) {
    return null;
  }

  const questionText = questionLines.join('<br />');

  return {
    text: questionText,
    options
  };
}

// Auto-register with the app router
if (typeof app !== 'undefined') {
  app.register(quizModule);
}
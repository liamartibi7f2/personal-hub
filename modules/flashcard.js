/* ============================================================
   HUB.OS — modules/flashcard.js
   Vocabulary flashcard tool with 3D flip animation,
   Gemini API auto-generation, Spaced Repetition System (SM-2),
   MULTI-DECK MANAGEMENT (localStorage-backed),
   and localStorage persistence.

   Module contract:
     - id: 'flashcards'
     - render(container) → injects the flashcard UI
     - destroy()        → cleans up event listeners
   ============================================================ */

const flashcardModule = (function () {
  'use strict';

  // --- Constants ---
  const REVIEWED_KEY  = 'hub_flashcard_reviewed';
  const API_KEY_CONST = ''; // <-- PASTE YOUR GEMINI API KEY HERE, or set via the modal gear
  const API_KEY_STORE = 'hub_gemini_api_key';
  const GEMINI_URL    = 'https://generativelanguage.googleapis.com/v1beta/models/';
  const FC_TEXT_MODEL = 'gemini-helium';
  const FC_FALLBACK = 'gemini-3.5-flash-lite';
  const FC_IMAGE_MODEL = 'gemini-nano-banana-3';
  const FC_IMAGE_LIMIT = 90000;
  const FC_MEDIA_LIMIT = 12*1024*1024;
  let localImages = new Map();
  let localImagesOwner = null;

  // --- SRS Quality ratings (Dynamic user-configurable algorithm) ---
  // Quality 0=Again, 1=Hard, 2=Good, 3=Easy — mapped to userSettings.srs
  const QUALITY = {
    AGAIN: 0,
    HARD:  1,
    GOOD:  2,
    EASY:  3
  };

  // SRS button definitions (used in assessment panel)
  const SRS_BUTTONS = [
    { quality: QUALITY.AGAIN, label: 'Again',  cssQuality: '0' },
    { quality: QUALITY.HARD,  label: 'Hard',   cssQuality: '1' },
    { quality: QUALITY.GOOD,  label: 'Good',   cssQuality: '2' },
    { quality: QUALITY.EASY,  label: 'Easy',   cssQuality: '3' }
  ];

  // --- Default SRS settings (overridden by userSettings.srs from Firebase) ---
  const DEFAULT_SRS_CONFIG = {
    learningSteps: [1, 10, 30],    // minutes — step 0, step 1, step 2
    easyInterval: 4,               // days — immediate graduation for EASY press
    graduatingInterval: 1,         // days — interval after completing all learning steps
    multiplier: 2.5,               // exponential growth factor for graduated cards
    maxInterval: 90,               // days — absolute ceiling
    newPerDay: 20,                 // new cards introduced per deck per day (0 = unlimited)
    maxReviewsPerDay: 200,         // graduated reviews per deck per day (0 = unlimited)
    lapseMultiplier: 0.5           // interval kept after forgetting a graduated card
  };

  // Per-card ease bounds (ease now drives interval growth — see calculateSRS)
  const EASE_MIN = 1.3;
  const EASE_MAX = 3.0;
  const STATS_KEEP_DAYS = 400;       // daily review stats older than this are pruned

  // Runtime SRS config — loaded from Firebase userSettings.srs
  let _srsConfig = { ...DEFAULT_SRS_CONFIG };

  // --- Private state ---
  let _decks          = [];          // Array of deck objects: { id, title, cards }
  let _activeDeckId   = null;       // Which deck is currently selected
  let _currentIndex   = 0;          // Which card we're viewing (browse mode, within active deck)
  let _container      = null;       // Reference to the DOM container for cleanup
  let _generateJob = 0;
  let _isGenerating   = false;      // Prevent double-submit (Gemini API)
  let _pageUnloading  = false;      // Prevents ghost saves during page reload

  // --- Review history (compact daily aggregates, synced via HubDB.*FlashcardStats) ---
  let _stats          = { daily: {} };  // { daily: { 'YYYY-MM-DD': { n,a,h,g,e,ms,nw,rv,rva,decks:{[deckId]:{n,nw,rv}} } } }
  let _cardShownAt    = 0;              // when the current study card was rendered (answer-time tracking)
  let _idsAssigned    = 0;              // cards that received a fresh id during load (triggers one save)

  // --- SRS state ---
  let _mode           = 'library';  // 'library' | 'study' | 'browse' | 'silent-library'
  let _silentLibrary = null;
  let _studyQueue     = [];         // Array of { deckId, cardIdx } for current study session
  let _studyVaultMode = null;       // null = single deck, 'en' | 'zh' = Vault-wide Study All Due
  let _studyUndoStack = [];         // Undo stack for current study session
  let _sessionResults = [];         // Array of 'good' | 'hard' | 'again' for segmented progress bar
  let _sessionStats   = null;       // { reviewed: 0, correct: 0, hard: 0, again: 0, started: timestamp }
  let _cardFlipped     = false;      // Whether the card is flipped in study mode
  let _studyLocked     = false;      // Prevents double-click ghost advances during SRS assessment
  let _isProcessing    = false;      // HARD LOCK: prevents any action during state transitions

  // --- AI Settings state ---
  let _aiSchema       = [];
  let _voiceSpeed     = 0.9;
  let _autoplayAudio  = true;      // default ON
  let _isFlashcardSettingsLoaded = false;

  // --- Session cache guard: prevents re-fetch + re-render race on tab switches ---
  let _sessionInitialized = false;

  // --- UI State ---
  let _activeVault     = 'en';       // Which vault panel is visible: 'en' | 'zh'
  let _statsExpanded   = false;      // Collapsible analytics drawer in Library
  let _deckSearchQuery = '';         // Deck search filter in Library
  let _deckDueOnly     = false;      // "Due only" deck toggle in Library
  let _browseView      = 'split';    // 'split' | 'carousel'
  let _browseQuery     = '';         // Card search query in Browse mode
  let _browseFilter    = 'all';      // 'all' | 'due' | 'struggling' | 'new' | 'learning' | 'mature' | 'image'

  // --- Card-face design prefs (device-local UI only; never touches card/deck data) ---
  const BACK_EXPANDED_KEY = 'hub_flashcard_back_expanded';        // '1' = keep "Show more" open
  const HIDE_PHONETIC_KEY = 'hub_flashcard_hide_front_phonetic';  // '1' = hide pinyin/phonetic on CJK fronts
  const STRUGGLING_LAPSES = 5;       // lapses at/after which a card is flagged "struggling" (display only)
  const MATURE_INTERVAL   = 21;      // days: interval at/after which a graduated card is "mature"
  const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
  function _lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function _lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  let _backExpanded   = _lsGet(BACK_EXPANDED_KEY) === '1';
  let _cardUiBound    = null;        // element the delegated card-UI listeners are attached to
  let _cardUiClickHandler  = null;
  let _cardUiToggleHandler = null;
  let _systemLanguage = 'en';        // Global UI language: 'en' | 'vi'

  // --- i18n Dictionary ---
  const I18N = {
    // Sidebar nav items (app.js registers these, but we update them post-render)
    sidebar: {
      dashboard:  { en: 'Dashboard',  vi: 'Bảng Điều Khiển' },
      flashcards: { en: 'Flashcards', vi: 'Thẻ Ghi Nhớ' },
      pomodoro:   { en: 'Pomodoro',   vi: 'Đồng Hồ Pomodoro' },
      quiz:       { en: 'Quiz',       vi: 'Câu Đố' },
      'focus-vibe': { en: 'Focus Vibes', vi: 'Focus Vibes' },
      notes:      { en: 'Notes',      vi: 'Ghi Chú' },
      'collab-hub': { en: 'Collab',   vi: 'Cộng tác' }
    },
    // Dashboard strings
    dash: {
      greetingMorning:   { en: 'Good Morning, Commander.',   vi: 'Chào Buổi Sáng, Chỉ Huy.' },
      greetingAfternoon: { en: 'Good Afternoon, Commander.', vi: 'Chào Buổi Chiều, Chỉ Huy.' },
      greetingEvening:   { en: 'Good Evening, Commander.',   vi: 'Chào Buổi Tối, Chỉ Huy.' },
      commandCenter:     { en: 'Command Center',             vi: 'Trung Tâm Điều Khiển' },
      quickLaunch:       { en: 'Quick Launch',               vi: 'Khởi Động Nhanh' },
      focusProductivity: { en: 'Focus & Productivity',       vi: 'Tập Trung & Năng Suất' },
      totalFocusTime:    { en: 'Total Focus Time',           vi: 'Tổng Thời Gian Tập Trung' },
      dayStreak:         { en: 'Day Streak',                 vi: 'Chuỗi Ngày' },
      noFocusSessions:   { en: 'No focus sessions yet',      vi: 'Chưa có phiên tập trung nào' },
      enterFocusMode:    { en: 'Enter Focus Mode',           vi: 'Vào Chế Độ Tập Trung' },
      flashcardSRS:      { en: 'Flashcard SRS',              vi: 'Thẻ Ghi Nhớ SRS' },
      totalCards:        { en: 'Total Cards',                vi: 'Tổng Số Thẻ' },
      cardsDueToday:     { en: 'Cards Due Today',            vi: 'Thẻ Đến Hạn Hôm Nay' },
      noFlashcardsYet:   { en: 'No flashcards yet',          vi: 'Chưa có thẻ ghi nhớ nào' },
      reviewDueCards:    { en: 'Review Due Cards',           vi: 'Ôn Tập Thẻ Đến Hạn' },
      quizKnowledge:     { en: 'Quiz & Knowledge Base',      vi: 'Câu Đố & Kiến Thức' },
      quizDecks:         { en: 'Quiz Decks',                 vi: 'Bộ Câu Đố' },
      totalQuestions:    { en: 'Total Questions',            vi: 'Tổng Số Câu Hỏi' },
      noQuizDecks:       { en: 'No quiz decks yet',          vi: 'Chưa có bộ câu đố nào' },
      takeQuiz:          { en: 'Take a Quiz',                vi: 'Làm Câu Đố' },
      flashcardsLaunch:  { en: 'Flashcards',                 vi: 'Thẻ Ghi Nhớ' },
      studyVocab:        { en: 'Study vocabulary with 3D flip cards', vi: 'Học từ vựng với thẻ lật 3D' },
      pomodoroLaunch:    { en: 'Pomodoro',                   vi: 'Đồng Hồ Pomodoro' },
      focusTimer:        { en: 'Focus timer with progress tracking', vi: 'Đồng hồ tập trung với theo dõi tiến độ' },
      quizLaunch:        { en: 'Quiz',                       vi: 'Câu Đố' },
      mcChallenge:       { en: 'Multiple-choice challenge mode', vi: 'Chế độ thử thách trắc nghiệm' }
    },
    // Flashcard UI strings
    fc: {
      deckLibrary:      { en: 'Deck Library',               vi: 'Thư Viện Bộ Thẻ' },
      cardsDue:         { en: 'due',                        vi: 'đến hạn' },
      enVaultLabel:     { en: 'ENGLISH VAULT',              vi: 'KHO TIẾNG ANH' },
      zhVaultLabel:     { en: 'MANDARIN VAULT',             vi: 'KHO TIẾNG TRUNG' },
      enVaultEmpty:     { en: 'No English decks yet. Click "+ Create New Deck" to start building your vocabulary collection.', vi: 'Chưa có bộ thẻ tiếng Anh nào. Nhấn "+ Tạo Bộ Thẻ Mới" để bắt đầu.' },
      zhVaultEmpty:     { en: 'No Mandarin decks yet. Click "+ Create New Deck" to start building your 中文 collection.', vi: 'Chưa có bộ thẻ tiếng Trung nào. Nhấn "+ Tạo Bộ Thẻ Mới" để bắt đầu.' },
      createNewDeck:    { en: 'Create New Deck',            vi: 'Tạo Bộ Thẻ Mới' },
      noDecksYet:       { en: 'No decks yet',               vi: 'Chưa có bộ thẻ nào' },
      createFirstDeck:  { en: 'Create Your First Deck',     vi: 'Tạo Bộ Thẻ Đầu Tiên' },
      getStarted:       { en: 'Create your first flashcard deck to get started.', vi: 'Tạo bộ thẻ ghi nhớ đầu tiên để bắt đầu.' },
      studyDue:         { en: 'Study Due',                  vi: 'Ôn Tập Đến Hạn' },
      browseEdit:       { en: 'Browse / Edit',              vi: 'Duyệt / Sửa' },
      totalCardsLabel:  { en: 'Total Cards',                vi: 'Tổng Số Thẻ' },
      dueForReview:     { en: 'Due for Review',             vi: 'Đến Hạn Ôn Tập' },
      chooseLang:       { en: 'Choose Language',            vi: 'Chọn Ngôn Ngữ' },
      selectLangDesc:   { en: 'Select the language for your new flashcard deck', vi: 'Chọn ngôn ngữ cho bộ thẻ ghi nhớ mới' },
      englishDesc:      { en: 'Vocabulary, IELTS, TOEFL, idioms, collocations & more', vi: 'Từ vựng, IELTS, TOEFL, thành ngữ, cụm từ & hơn thế nữa' },
      mandarinDesc:     { en: '汉字, pinyin, HSK levels, grammar patterns & radicals', vi: 'Chữ Hán, bính âm, cấp độ HSK, ngữ pháp & bộ thủ' },
      nameYourDeck:     { en: 'Name Your Deck',             vi: 'Đặt Tên Bộ Thẻ' },
      creatingDeck:     { en: 'Creating a',                 vi: 'Đang tạo bộ thẻ' },
      changeLang:       { en: '↩ Change',                   vi: '↩ Đổi' },
      enterDeckTitle:   { en: 'Please enter a deck title.', vi: 'Vui lòng nhập tên bộ thẻ.' },
      createDeckBtn:    { en: 'Create Deck',                vi: 'Tạo Bộ Thẻ' },
      saveDeckBtn:      { en: 'Save Deck',                  vi: 'Lưu Bộ Thẻ' },
      cancelBtn:        { en: 'Cancel',                     vi: 'Hủy' },
      closeBtn:         { en: 'Close',                      vi: 'Đóng' },
      deckSettings:     { en: 'Deck Settings',              vi: 'Cài Đặt Bộ Thẻ' },
      renameDeck:       { en: 'Rename Deck',                vi: 'Đổi Tên Bộ Thẻ' },
      deckSrsOverrideToggle: { en: 'Use Custom SRS Settings for this Deck', vi: 'Sử dụng luật SRS riêng cho bộ thẻ này' },
      deckSrsOverrideDesc:   { en: 'Override the global SRS defaults with custom intervals tailored to this specific deck.', vi: 'Ghi đè cài đặt SRS mặc định bằng khoảng thời gian tùy chỉnh cho riêng bộ thẻ này.' },
      deckSrsOverrideOn:     { en: 'Custom SRS active — this deck uses its own spaced repetition rules', vi: 'SRS riêng đang bật — bộ thẻ này dùng luật lặp lại cách quãng riêng' },
      deckSrsOverrideOff:    { en: 'Using global default SRS settings', vi: 'Đang dùng cài đặt SRS mặc định toàn cục' },
      advancedAISettings: { en: 'Advanced AI Settings',     vi: 'Cài Đặt AI Nâng Cao' },
      customizeAIPrompt:  { en: 'Customize the AI prompt fields for auto-generated cards', vi: 'Tùy chỉnh các trường prompt AI cho thẻ tạo tự động' },
      promptFields:     { en: 'Prompt Fields',              vi: 'Trường Prompt' },
      voiceSpeed:       { en: 'Voice Speed',                vi: 'Tốc Độ Giọng Nói' },
      adjustTTS:        { en: 'Adjust the TTS reading speed (default: 0.9x)', vi: 'Điều chỉnh tốc độ đọc TTS (mặc định: 0.9x)' },
      addCustomField:   { en: 'Add Custom Field',           vi: 'Thêm Trường Tùy Chỉnh' },
      fieldId:          { en: 'Field ID',                   vi: 'Mã Trường' },
      fieldName:        { en: 'Field Name',                 vi: 'Tên Trường' },
      aiInstruction:    { en: 'AI Instruction',             vi: 'Hướng Dẫn AI' },
      addFieldBtn:      { en: '+ Add Field',                vi: '+ Thêm Trường' },
      noCustomFields:   { en: 'No custom fields defined.',  vi: 'Chưa có trường tùy chỉnh nào.' },
      systemLanguage:   { en: 'System Language',            vi: 'Ngôn Ngữ Hệ Thống' },
      systemLangDesc:   { en: 'Choose the interface language for Hub.OS', vi: 'Chọn ngôn ngữ giao diện cho Hub.OS' },
      fieldIdRequired:  { en: 'Please enter a Field ID.',   vi: 'Vui lòng nhập Mã Trường.' },
      fieldNameRequired:{ en: 'Please enter a Field Name.', vi: 'Vui lòng nhập Tên Trường.' },
      fieldPromptRequired: { en: 'Please enter an AI Instruction.', vi: 'Vui lòng nhập Hướng Dẫn AI.' },
      fieldExists:      { en: 'A field with ID "X" already exists.', vi: 'Trường có mã "X" đã tồn tại.' },
      // ── Mandarin Architect Access (ZH vault empty state) ──
      zhNeuralTitle:   { en: 'NEURAL INTERFACE: PENDING CONFIGURATION', vi: 'GIAO DIỆN THẦN KINH: ĐANG CHỜ CẤU HÌNH' },
      zhSystemStatus:   { en: 'System Status: Waiting for Linguistic Architect...', vi: 'Trạng Thái Hệ Thống: Đang Chờ Kiến Trúc Sư Ngôn Ngữ...' },
      zhBlueprintTitle: { en: 'STRUCTURE BLUEPRINT', vi: 'BẢN THIẾT KẾ CẤU TRÚC' },
      zhStructureType:  { en: 'STRUCTURE_TYPE: ?', vi: 'LOẠI_CẤU_TRÚC: ?' },
      zhPhoneticEngine: { en: 'PHONETIC_ENGINE: Pinyin / Bopomofo / Audio Only?', vi: 'CÔNG_CỤ_PHÁT_ÂM: Bính Âm / Chú Âm / Chỉ Âm Thanh?' },
      zhStudyMethod:    { en: 'STUDY_METHOD: Cloze / Matching / Writing?', vi: 'PHƯƠNG_PHÁP_HỌC: Điền Khuyết / Ghép Cặp / Viết?' },
      zhHskLevel:       { en: 'HSK_LEVEL_TARGET: ?', vi: 'MỤC_TIÊU_HSK: ?' },
      zhCharSet:        { en: 'CHARACTER_SET: Simplified / Traditional / Both?', vi: 'BỘ_CHỮ: Giản Thể / Phồn Thể / Cả Hai?' },
      zhFieldNote1:     { en: 'Configure the schema fields above to define how AI generates Mandarin cards. Each field maps to a data slot on every flashcard.', vi: 'Cấu hình các trường schema ở trên để xác định cách AI tạo thẻ tiếng Trung. Mỗi trường ánh xạ tới một slot dữ liệu trên mỗi thẻ.' },
      zhFieldNote2:     { en: 'Default fields: phonetic (pinyin), synonym (similar words), hsk_level, radical. Edit in Advanced AI Settings → Prompt Fields.', vi: 'Trường mặc định: phonetic (bính âm), synonym (từ đồng nghĩa), hsk_level, radical. Chỉnh sửa trong Cài Đặt AI Nâng Cao → Trường Prompt.' },
      zhProposeBtn:     { en: 'PROPOSE NEW STRUCTURE', vi: 'ĐỀ XUẤT CẤU TRÚC MỚI' },
      zhProposeHint:    { en: 'Invite a linguistic partner to help design the flashcard schema', vi: 'Mời một đối tác ngôn ngữ để cùng thiết kế schema thẻ ghi nhớ' },
      zhQuickStartBtn:  { en: 'Quick Start: Create Empty Deck', vi: 'Bắt Đầu Nhanh: Tạo Bộ Thẻ Trống' },
      zhQuickStartHint: { en: 'Skip the blueprint — start with defaults and iterate later', vi: 'Bỏ qua bản thiết kế — bắt đầu với mặc định và điều chỉnh sau' },
      // ── SRS Guide Accordion (Flashcard Advanced AI Settings) ──
      srsSectionTitle: { en: 'SPACED REPETITION (SRS) CONFIG', vi: 'CẤU HÌNH LẶP LẠI NGẮT QUÃNG (SRS)' },
      srsSectionDesc:  { en: 'Customize the algorithm that schedules your flashcard reviews', vi: 'Tùy chỉnh thuật toán lên lịch ôn tập thẻ ghi nhớ' },
      srsLearningStepsLabel: { en: 'Learning Steps (mins)', vi: 'Bước Học (phút)' },
      srsLearningStepsHint:  { en: 'Comma-separated: step 1, step 2, step 3 (minutes)', vi: 'Phân cách bằng dấu phẩy: bước 1, bước 2, bước 3 (phút)' },
      srsEasyIntervalLabel:  { en: 'Easy Interval (days)', vi: 'Khoảng Dễ (ngày)' },
      srsEasyIntervalHint:   { en: 'Jump ahead when card is easy', vi: 'Nhảy xa khi thẻ dễ' },
      srsGraduatingLabel:    { en: 'Graduating Interval (days)', vi: 'Khoảng Tốt Nghiệp (ngày)' },
      srsGraduatingHint:     { en: 'Normal progression after learning phase', vi: 'Tiến trình bình thường sau giai đoạn học' },
      srsMultiplierLabel:    { en: 'Multiplier (Ease)', vi: 'Hệ Số Nhân (Độ Dễ)' },
      srsMultiplierHint:     { en: 'Exponential growth factor for intervals', vi: 'Yếu tố tăng trưởng lũy tiến cho khoảng cách' },
      srsMaxIntervalLabel:   { en: 'Maximum Interval (days)', vi: 'Khoảng Tối Đa (ngày)' },
      srsMaxIntervalHint:    { en: 'Hard cap — never exceed this review gap', vi: 'Giới hạn cứng — không bao giờ vượt quá khoảng cách ôn tập này' },
      srsGuideTitle: { en: 'Algorithm Best Practices / Hướng dẫn tối ưu', vi: 'Hướng dẫn Tối Ưu / Algorithm Best Practices' },
      srsGuideLearningSteps: { en: 'Learning Steps: 1m, 10m, 30m (for difficult cards / thẻ khó). Short initial steps build memory; lengthen if reviews feel too frequent.', vi: 'Bước Học: 1p, 10p, 30p (cho thẻ khó). Bước ngắn ban đầu xây dựng trí nhớ; kéo dài nếu ôn tập quá thường xuyên.' },
      srsGuideEasyInterval: { en: 'Easy Interval: Jump to 1+ days to avoid over-reviewing known cards / Tránh lặp lại quá nhiều thẻ đã biết. Set higher (3–7d) for topics you already know well.', vi: 'Khoảng Dễ: Nhảy đến 1+ ngày để tránh lặp lại thẻ đã biết. Đặt cao hơn (3–7 ngày) cho chủ đề bạn đã nắm vững.' },
      srsGuideGraduating: { en: 'Graduating: Normal progression after learning phase / Vượt qua giai đoạn học. Cards exit the short-step queue and enter exponential scheduling.', vi: 'Tốt Nghiệp: Tiến trình bình thường sau giai đoạn học. Thẻ rời khỏi hàng đợi bước ngắn và bước vào lịch trình lũy tiến.' },
      srsGuideMultiplier: { en: 'Multiplier: Exponential growth factor / Hệ số nhân khoảng cách. ~2.5 is standard (Anki SM-2). Lower (1.8–2.2) = more frequent reviews; higher (3–4) = aggressive spacing.', vi: 'Hệ Số Nhân: Yếu tố tăng trưởng lũy tiến. ~2.5 là chuẩn (Anki SM-2). Thấp hơn (1.8–2.2) = ôn tập thường xuyên hơn; cao hơn (3–4) = giãn cách mạnh.' },
      srsGuideMaxInterval: { en: 'Maximum Interval: Hard ceiling in days / Giới hạn cứng theo ngày. Prevents intervals from growing unboundedly; 90–180d is typical for vocabulary.', vi: 'Khoảng Tối Đa: Giới hạn cứng theo ngày. Ngăn khoảng cách tăng không giới hạn; 90–180 ngày là điển hình cho từ vựng.' },
      srsNewPerDayLabel:     { en: 'New Cards / Day', vi: 'Thẻ Mới / Ngày' },
      srsNewPerDayHint:      { en: 'Max brand-new cards introduced per day (0 = unlimited)', vi: 'Số thẻ hoàn toàn mới tối đa mỗi ngày (0 = không giới hạn)' },
      srsMaxReviewsLabel:    { en: 'Max Reviews / Day', vi: 'Ôn Tập Tối Đa / Ngày' },
      srsMaxReviewsHint:     { en: 'Max graduated-card reviews per day (0 = unlimited)', vi: 'Số thẻ đã thuộc cần ôn tối đa mỗi ngày (0 = không giới hạn)' },
      heldBack:              { en: 'held back by daily limit', vi: 'bị giữ lại bởi giới hạn ngày' },
      studyExtra:            { en: 'Study extra', vi: 'Học thêm' },
      studyMoreBtn:          { en: 'Study more (ignore daily limit)', vi: 'Học thêm (bỏ qua giới hạn ngày)' },
      timeSpentLabel:        { en: 'Time', vi: 'Thời gian' },
      dueTomorrowLabel:      { en: 'due tomorrow', vi: 'đến hạn ngày mai' },
      statsTitle:            { en: 'Study Stats', vi: 'Thống Kê Học Tập' },
      statsToday:            { en: 'Today', vi: 'Hôm nay' },
      statsStreak:           { en: 'Streak', vi: 'Chuỗi ngày' },
      statsRecall:           { en: 'Recall 30d', vi: 'Nhớ 30 ngày' },
      statsTomorrow:         { en: 'Due tomorrow', vi: 'Đến hạn mai' },
      statsDaysUnit:         { en: 'd', vi: ' ngày' },
      statsReviewsUnit:      { en: 'reviews', vi: 'lượt ôn' },
      stateNew:              { en: 'New', vi: 'Mới' },
      stateLearning:         { en: 'Learning', vi: 'Đang học' },
      stateYoung:            { en: 'Young', vi: 'Đang nhớ' },
      stateMature:           { en: 'Mature', vi: 'Đã thuộc' },
      stateStruggling:       { en: 'Struggling', vi: 'Hay quên' },
      imageAlt:              { en: 'Visual memory', vi: 'Hình ảnh ghi nhớ' },
      moreDetails:           { en: 'Show more', vi: 'Xem thêm' },
      lessDetails:           { en: 'Show less', vi: 'Thu gọn' },
      togglePhonetic:        { en: 'Show / hide pronunciation on front', vi: 'Hiện / ẩn phiên âm ở mặt trước' },
      statsHeatmap:          { en: 'Last 12 weeks', vi: '12 tuần gần nhất' },
      statsForecast:         { en: 'Next 7 days', vi: '7 ngày tới' },
      statsNoData:           { en: 'Complete a review to start your history.', vi: 'Hoàn thành một lượt ôn để bắt đầu lịch sử.' },

      // --- Fading Memory Wall ---
      wallTitle:             { en: 'Memory Wall', vi: 'Bức tường ký ức' },
      wallOpen:              { en: 'Open memory wall', vi: 'Mở bức tường ký ức' },
      wallRemembered:        { en: 'remembered', vi: 'còn nhớ' },
      wallNoImages:          { en: 'Add photos to cards to build this deck\'s memory wall.', vi: 'Thêm ảnh vào thẻ để dựng bức tường ký ức cho bộ này.' },
      wallMore:              { en: 'more', vi: 'thẻ nữa' },
      wallHint:              { en: 'The blurrier a photo, the closer you are to forgetting it. Review a card and its photo sharpens at once.', vi: 'Ảnh càng mờ là càng gần quên. Ôn thẻ nào, ảnh thẻ đó sáng rõ lại ngay.' },
      wallLvFresh:           { en: 'Sharp', vi: 'Rõ nét' },
      wallLvOk:              { en: 'Clear', vi: 'Còn nhớ' },
      wallLvFading:          { en: 'Fading', vi: 'Đang mờ' },
      wallLvCritical:        { en: 'Almost forgotten', vi: 'Sắp quên' },
      wallLvNew:             { en: 'Unseen', vi: 'Chưa gặp' },
      wallRescue:            { en: 'Review due cards', vi: 'Ôn các thẻ đến hạn' },
      wallNothingDue:        { en: 'Nothing to rescue right now', vi: 'Hiện chưa có thẻ cần cứu' },
      wallClose:             { en: 'Close', vi: 'Đóng' },
      wallRecall:            { en: 'Recall estimate', vi: 'Ước lượng nhớ' },
      wallLastSeen:          { en: 'Last reviewed', vi: 'Ôn lần cuối' },
      wallNextDue:           { en: 'Next review', vi: 'Ôn tiếp theo' },
      wallNeverReviewed:     { en: 'Never reviewed', vi: 'Chưa ôn lần nào' },
      wallOverdue:           { en: 'Overdue', vi: 'Quá hạn' },
      wallSummary:           { en: 'cards with photos', vi: 'thẻ có ảnh' },
      wallTileHint:          { en: 'Tap a photo for details', vi: 'Chạm vào ảnh để xem chi tiết' },
      wallJustNow:           { en: 'Just now', vi: 'Vừa xong' },
      wallAgoFmt:            { en: '{t} ago', vi: '{t} trước' },
      wallInFmt:             { en: 'in {t}', vi: 'sau {t}' },
      wallUnitMin:           { en: 'min', vi: 'phút' },
      wallUnitHour:          { en: 'h', vi: ' giờ' },
      wallUnitDay:           { en: 'd', vi: ' ngày' },

      // --- Flashcard Studio v2 ---
      studyAllVault:         { en: 'Study All Due', vi: 'Học tất cả đến hạn' },
      allCaughtUp:           { en: 'All caught up', vi: 'Đã ôn xong' },
      toggleStats:           { en: 'Analytics', vi: 'Thống kê' },
      searchDecks:           { en: 'Search decks...', vi: 'Tìm bộ thẻ...' },
      dueOnly:               { en: 'Due only', vi: 'Chỉ đến hạn' },
      noMatchingDecks:       { en: 'No matching decks found.', vi: 'Không tìm thấy bộ thẻ phù hợp.' },
      vaultSession:          { en: 'Vault Review', vi: 'Ôn cả kho' },
      undoAction:            { en: 'Undo', vi: 'Hoàn tác' },
      undoneToast:           { en: 'Undone last rating', vi: 'Đã hoàn tác lượt đánh giá' },
      editCardShort:         { en: 'Edit', vi: 'Sửa' },
      browseSplit:           { en: 'Split View', vi: 'Danh sách' },
      browseCarousel:        { en: '3D Deck', vi: 'Thẻ 3D' },
      searchCards:           { en: 'Search cards, meanings, notes...', vi: 'Tìm từ, nghĩa, ghi chú...' },
      filterAll:             { en: 'All', vi: 'Tất cả' },
      filterDue:             { en: 'Due', vi: 'Đến hạn' },
      filterStruggling:      { en: 'Struggling', vi: 'Hay quên' },
      filterImage:           { en: 'With photo', vi: 'Có ảnh' },
      noMatchingCards:       { en: 'No cards match your filter.', vi: 'Không có thẻ nào khớp bộ lọc.' },
      masteryLabel:          { en: 'Mastery', vi: 'Độ thuộc' },
      backShort:             { en: 'Back', vi: 'Quay lại' },
      keepStudyingVault:     { en: 'Keep Studying Vault', vi: 'Tiếp tục ôn kho' },
      cardsRemainingLabel:   { en: 'left', vi: 'còn lại' },
      reviewedLabel:         { en: 'reviewed', vi: 'đã ôn' }
    }
  };

  /**
   * Resolve an i18n string from the dictionary.
   * @param {string} section - e.g. 'dash', 'fc', 'sidebar'
   * @param {string} key - the key within that section
   * @returns {string} localized string
   */
  function _(section, key) {
    var sec = I18N[section];
    if (!sec) return key;
    var entry = sec[key];
    if (!entry) return key;
    return entry[_systemLanguage] || entry['en'] || key;
  }

  /**
   * Walk the DOM and update all i18n-annotated elements.
   * Elements with `data-i18n="section.key"` get their textContent replaced.
   * Elements with `data-i18n-placeholder="section.key"` get placeholder replaced.
   * Sidebar nav items are matched by data-module-id.
   */
  function applyLanguage(lang) {
    _systemLanguage = lang || 'en';

    // --- Sidebar nav items ---
    var navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(function (btn) {
      var moduleId = btn.dataset.moduleId;
      if (moduleId && I18N.sidebar[moduleId]) {
        var label = I18N.sidebar[moduleId][_systemLanguage] || I18N.sidebar[moduleId]['en'];
        // The nav item has <span class="nav-icon">...</span><span>TEXT</span>
        var textSpan = btn.querySelector('span:last-child');
        if (textSpan) textSpan.textContent = label;
      }
    });

    // --- Dashboard elements ---
    // Update greeting (special: depends on time of day)
    if (typeof dashboardModule !== 'undefined' && dashboardModule._updateClock) {
      dashboardModule._updateClock();
    }
    // Update section headers, widget titles, stat labels
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var parts = (el.dataset.i18n || '').split('.');
      if (parts.length === 2) {
        var sec = I18N[parts[0]];
        if (sec && sec[parts[1]]) {
          el.textContent = sec[parts[1]][_systemLanguage] || sec[parts[1]]['en'] || el.textContent;
        }
      }
    });
    // Update placeholders
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var parts = (el.dataset.i18nPlaceholder || '').split('.');
      if (parts.length === 2) {
        var sec = I18N[parts[0]];
        if (sec && sec[parts[1]]) {
          el.placeholder = sec[parts[1]][_systemLanguage] || sec[parts[1]]['en'] || el.placeholder;
        }
      }
    });

    // --- Flashcard sections that may be currently rendered ---
    var fcContainer = document.querySelector('.flashcard-app');
    if (fcContainer && _container && _mode === 'library' && (!document.activeElement || document.activeElement.id !== 'fc-deck-search')) {
      _renderDeckLibrary();
    }

    // --- Persist preference ---
    try {
      localStorage.setItem('hub_system_language', _systemLanguage);
    } catch (_) {}
  }

  /**
   * Load system language from settings or localStorage fallback.
   */
  function _loadSystemLanguage() {
    try {
      var local = localStorage.getItem('hub_system_language');
      if (local === 'en' || local === 'vi') {
        _systemLanguage = local;
      }
    } catch (_) {}
  }

  
  // Supported display positions for custom fields
  // 'top' = Below Definition, 'after_examples' = After Examples,
  // 'after_synonyms' = After Synonyms, 'bottom' = Bottom (Default)
  const CUSTOM_FIELD_POSITIONS = [
    { value: 'top',             label: 'Top (Below Definition)' },
    { value: 'after_examples',  label: 'After Examples' },
    { value: 'after_synonyms',  label: 'After Synonyms' },
    { value: 'bottom',          label: 'Bottom (Default)' }
  ];

  // Default AI schema (used when no cloud data exists)
  const DEFAULT_AI_SCHEMA = [
    { id: 'phonetic', name: 'Phonetic', prompt: 'Provide the IPA phonetic transcription.', isDeletable: false, position: 'top' }
  ];

  // --- Default starter cards (new Gemini-compatible format) ---

  // ── Ghost save guard ──
  // The moment the browser starts unloading (page reload / tab close),
  // mark _pageUnloading so no async save callback will fire a write.
  window.addEventListener('beforeunload', function () {
    _pageUnloading = true;
  });

  /* ==========================================================
     RENDER / DESTROY (module contract)
     ========================================================== */

  async function render(container) {
    _container = container;
    _attachCardUiDelegates();

    // ⚡ FAST PATH: If already initialized in this session, skip async
    //    fetches entirely. Just re-render the UI from memory. This prevents
    //    the race condition where rapid tab switches trigger multiple
    //    _loadData() calls that overwrite each other and cause decks to
    //    momentarily show an empty state before the async query returns.
    if (_sessionInitialized && _decks) {
      _isFlashcardSettingsLoaded = true;
      _currentIndex = 0;
      _mode = 'library';
      _activeDeckId = null;
      _studyQueue = [];
      _studyVaultMode = null;
      _studyUndoStack = [];
      _sessionResults = [];
      _sessionStats = null;
      _cardFlipped = false;
      _isProcessing = false;
      _studyLocked = false;
      applyLanguage(_systemLanguage);
      _renderApp();
      return;
    }

    // 1) Show loading state immediately
    container.innerHTML =
      '<div class="tab-content flashcard-app">' +
        '<div class="hub-module-loading">' +
          '<span class="hub-module-loading-dot">●</span> Loading flashcards...' +
        '</div>' +
      '</div>';

    console.log("[Flashcard] render() — first load, fetching data...");

    // 2) Wait for Firebase Auth to settle before attempting to fetch
    if (typeof HubDB !== 'undefined' && HubDB.waitForReady) {
      console.log("[Flashcard] Waiting for HubDB auth ready...");
      await HubDB.waitForReady();
      var authStatus = HubDB.getAuthStatus();
      console.log("[Flashcard] Auth ready — loggedIn:", authStatus.loggedIn, "uid:", authStatus.uid);
    }

    // 3) Await all data resolution (decks + settings) in one shot
    await _loadData();

    // 4) UNLOCK: Data is loaded, mark session as initialized
    _isFlashcardSettingsLoaded = true;
    _sessionInitialized = true;

    // 5) Apply language and prepare UI state
    applyLanguage(_systemLanguage);
    _currentIndex = 0;
    _mode = 'library';
    _activeDeckId = null;
    _studyQueue = [];
    _studyVaultMode = null;
    _studyUndoStack = [];
    _sessionResults = [];
    _sessionStats = null;
    _cardFlipped = false;
    _isProcessing = false;
    _studyLocked = false;
    _renderApp();
  }

  function destroy() {
    _closeSilentLibrary();
    _studyQueue = [];
    _studyVaultMode = null;
    _studyUndoStack = [];
    _sessionResults = [];
    _sessionStats = null;
    _cardFlipped = false;
    _mode = 'library';
    _activeDeckId = null;
    _isProcessing = false;
    _studyLocked = false;

    // Clean up container-level delegated click handlers (THE PRIMARY LEAK)
    if (window._hubFlashcardStudyClickHandler && _container) {
      _container.removeEventListener('click', window._hubFlashcardStudyClickHandler);
      delete window._hubFlashcardStudyClickHandler;
    }
    if (window._hubFlashcardBrowseClickHandler && _container) {
      _container.removeEventListener('click', window._hubFlashcardBrowseClickHandler);
      delete window._hubFlashcardBrowseClickHandler;
    }

    // Clean up tip-related delegation and input handlers
    if (window._hubFlashcardTipClickHandler && _container) {
      var tipContainer = _container.querySelector('#tip-container');
      if (tipContainer) tipContainer.removeEventListener('click', window._hubFlashcardTipClickHandler);
      delete window._hubFlashcardTipClickHandler;
    }
    if (window._hubFlashcardTipKeyHandler && _container) {
      var tipInputEl = _container.querySelector('#tip-input');
      if (tipInputEl) tipInputEl.removeEventListener('keydown', window._hubFlashcardTipKeyHandler);
      delete window._hubFlashcardTipKeyHandler;
    }
    if (window._hubFlashcardTipBlurHandler && _container) {
      var tipInputBlur = _container.querySelector('#tip-input');
      if (tipInputBlur) tipInputBlur.removeEventListener('blur', window._hubFlashcardTipBlurHandler);
      delete window._hubFlashcardTipBlurHandler;
    }

    _detachCardUiDelegates();
    _closeWallModal();
    _container = null;

    // Clean up all global keyboard listeners to prevent leak/accumulation
    if (window._hubFlashcardBrowseKeyHandler) {
      document.removeEventListener('keydown', window._hubFlashcardBrowseKeyHandler);
      delete window._hubFlashcardBrowseKeyHandler;
    }
    if (window._hubFlashcardSpaceHandler) {
      document.removeEventListener('keydown', window._hubFlashcardSpaceHandler);
      delete window._hubFlashcardSpaceHandler;
    }
    if (window._hubFlashcardNumberHandler) {
      document.removeEventListener('keydown', window._hubFlashcardNumberHandler);
      delete window._hubFlashcardNumberHandler;
    }
    if (window._hubFlashcardStudyExtraKeyHandler) {
      document.removeEventListener('keydown', window._hubFlashcardStudyExtraKeyHandler);
      delete window._hubFlashcardStudyExtraKeyHandler;
    }
    if (window._hubFlashcardStudyExtraKeyHandler) {
      document.removeEventListener('keydown', window._hubFlashcardStudyExtraKeyHandler);
      delete window._hubFlashcardStudyExtraKeyHandler;
    }
  }

  /* ==========================================================
     MAIN RENDER DISPATCHER
     ========================================================== */

  function _closeSilentLibrary() {
    _silentLibrary?.destroy();
    _silentLibrary = null;
  }

  function _openSilentLibrary() {
    const deck = _getActiveDeck();
    const owner = _fcMediaOwner();
    _silentLibrary = SilentLibrary.mount(_container, deck, owner, {
      saveMisses(ids) {
        if (_pageUnloading || owner !== _fcMediaOwner() || !_decks.includes(deck)) return;
        const now = Date.now();
        let changed = false;
        for (const card of deck.cards) {
          if (ids.has(card.id) && card.nextReviewDate > now) {
            card.nextReviewDate = now;
            changed = true;
          }
        }
        if (changed) _saveDecks();
      },
      exit() {
        _closeSilentLibrary();
        _mode = 'library';
        _activeDeckId = null;
        _renderApp();
        Array.from(_container.querySelectorAll('[data-action="silent-library"]'))
          .find(btn => btn.dataset.deckId === deck.id)?.focus();
      }
    });
  }

  function _renderApp() {
    if (!_container) return;

    switch (_mode) {
      case 'silent-library':
        if (!_silentLibrary) _openSilentLibrary();
        break;
      case 'study':
        _renderStudySession();
        break;
      case 'browse':
        _renderBrowseMode();
        break;
      default:
        _renderDeckLibrary();
    }
  }

  /* ==========================================================
     LOAD / SAVE DECKS (with automatic migration)
     ========================================================== */

  /**
   * Unified data loader — resolves ALL async data (decks + AI settings)
   * before the render function proceeds past the loading spinner.
   * Called ONLY on first render per session (guarded by _sessionInitialized).
   */
  async function _loadData() {
    await _loadDecksAsync();
    await _loadAISettingsAsync();
    await _loadStatsAsync();
  }

  /**
   * Load decks from HubDB (Firestore when online + authenticated,
   * fallback to localStorage otherwise).
   */
  async function _loadDecksAsync() {
    console.log("[Flashcard] _loadDecksAsync() — fetching decks from HubDB...");
    var authCheck = HubDB.getAuthStatus();
    console.log("[Flashcard] Auth status at load time — loggedIn:", authCheck.loggedIn, "uid:", authCheck.uid);
    try {
      const data = await HubDB.loadFlashcardsData();
      console.log("[Flashcard] _loadDecksAsync() — HubDB returned:", data ? (data.decks ? data.decks.length + " decks" : "no decks key") : "null");
      if (data && Array.isArray(data.decks)) {
        if (data.decks.length > 0) {
          if (data.decks[0].cards !== undefined) {
            _decks = data.decks.map(function (deck) {
              var mapped = {
                id: deck.id || ('deck_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8)),
                title: deck.title || 'Untitled Deck',
                language: deck.language || 'en', // Fallback: old decks default to English
                cards: (deck.cards || []).map(_normalizeCard)
              };
              // Preserve deck-level SRS override if present
              if (deck.srs && typeof deck.srs === 'object') {
                mapped.srs = _normalizeSRSConfig(deck.srs);
              }
              return mapped;
            });
          } else if (data.decks[0].term !== undefined) {
            // Legacy flat card array — migrate into a single deck
            _decks = [{
              id: 'deck_migrated_' + Date.now(),
              title: 'My Cards',
              language: 'en',
              cards: data.decks.map(_normalizeCard)
            }];
            await HubDB.saveFlashcardsData({ decks: _decks });
          } else {
            _decks = [];
          }
        } else {
          _decks = [];
        }
      } else {
        _decks = [];
      }
    } catch (_) {
      _decks = [];
    }

    // ── DATA REPAIR MIGRATION: auto-fix corrupted timestamps on every load ──
    await _fcLoadImages();
    _repairCardTimestamps();

    // ── Cards that had no stable id just received one → persist it once so ids survive reloads ──
    if (_idsAssigned > 0) {
      console.log('[Flashcard] assigned ids to ' + _idsAssigned + ' card(s)');
      _idsAssigned = 0;
      _saveDecks();
    }
  }

  /**
   * Save decks to HubDB (Firestore when online, localStorage fallback).
   * Fire-and-forget wrapper for callers that don't need to await.
   *
   * ALSO syncs to localStorage so the Dashboard widget sees live data
   * even when the user is online (the dashboard reads localStorage).
   */
  function _saveDecks() {
    if (_pageUnloading) return; // Prevent ghost saves during page reload

    // Always mirror to localStorage so the Dashboard widget
    // (which reads localStorage) sees the latest data immediately,
    // regardless of whether we're online or offline.
    try {
      localStorage.setItem('hub_flashcards', JSON.stringify({ decks: _decks }));
    } catch (_) { /* quota exceeded — non-fatal */ }

    // Fire-and-forget: the async Firestore save is handled internally;
    // we don't need UI to block on it.
    HubDB.saveFlashcardsData({ decks: _decks }).catch(function () {});
  }

  /* ==========================================================
     AI SETTINGS — Load, Save, Sync, and UI Modal
     ========================================================== */

  /**
   * Load AI settings from HubDB (Firestore or localStorage).
   * Uses a load guard to prevent overwriting cloud data with empty state.
   */
  async function _loadAISettingsAsync() {
    try {
      var settings = await HubDB.loadFlashcardSettings();
      if (settings) {
        if (settings.schema && settings.schema.length > 0) {
          _aiSchema = settings.schema;
        } else {
          _aiSchema = DEFAULT_AI_SCHEMA.map(function (s) { return { ...s }; });
        }
        if (typeof settings.voiceSpeed === 'number') {
          _voiceSpeed = settings.voiceSpeed;
        } else {
          _voiceSpeed = 0.9;
        }
        // Load autoplayAudio setting (default true)
        if (typeof settings.autoplayAudio === 'boolean') {
          _autoplayAudio = settings.autoplayAudio;
        } else {
          _autoplayAudio = true;
        }
        // Load system language from cloud settings
        if (settings.systemLanguage === 'en' || settings.systemLanguage === 'vi') {
          _systemLanguage = settings.systemLanguage;
        } else {
          _loadSystemLanguage(); // fallback to localStorage
        }
        // Load SRS config from cloud settings
        if (settings.srs && typeof settings.srs === 'object') {
          _srsConfig = _normalizeSRSConfig(settings.srs);
        } else {
          _srsConfig = { ...DEFAULT_SRS_CONFIG };
        }
      } else {
        _aiSchema = DEFAULT_AI_SCHEMA.map(function (s) { return { ...s }; });
        _voiceSpeed = 0.9;
        _autoplayAudio = true;
        _loadSystemLanguage();
        _srsConfig = { ...DEFAULT_SRS_CONFIG };
        await HubDB.saveFlashcardSettings({
          schema: _aiSchema,
          voiceSpeed: _voiceSpeed,
          autoplayAudio: _autoplayAudio,
          systemLanguage: _systemLanguage,
          srs: _srsConfig
        });
      }
    } catch (_) {
      _aiSchema = DEFAULT_AI_SCHEMA.map(function (s) { return { ...s }; });
      _voiceSpeed = 0.9;
      _autoplayAudio = true;
      _loadSystemLanguage();
      _srsConfig = { ...DEFAULT_SRS_CONFIG };
    }
    _isFlashcardSettingsLoaded = true;
  }

  /**
   * Normalize a raw SRS config object — fill in any missing keys
   * with defaults and ensure correct types.
   */
  function _normalizeSRSConfig(raw) {
    var cfg = { ...DEFAULT_SRS_CONFIG };
    if (raw) {
      // learningSteps — can be array of numbers or comma-separated string
      if (Array.isArray(raw.learningSteps) && raw.learningSteps.length >= 3) {
        cfg.learningSteps = raw.learningSteps.map(function (s) { return Number(s) || 1; });
      } else if (typeof raw.learningSteps === 'string' && raw.learningSteps.trim()) {
        var parsed = raw.learningSteps.split(',').map(function (s) { return Number(s.trim()) || 1; });
        if (parsed.length >= 3) cfg.learningSteps = parsed;
      }
      if (typeof raw.easyInterval === 'number' && raw.easyInterval > 0) cfg.easyInterval = raw.easyInterval;
      if (typeof raw.graduatingInterval === 'number' && raw.graduatingInterval > 0) cfg.graduatingInterval = raw.graduatingInterval;
      if (typeof raw.multiplier === 'number' && raw.multiplier >= 1.1) cfg.multiplier = raw.multiplier;
      if (typeof raw.maxInterval === 'number' && raw.maxInterval > 0) cfg.maxInterval = raw.maxInterval;
      if (typeof raw.newPerDay === 'number' && isFinite(raw.newPerDay) && raw.newPerDay >= 0) cfg.newPerDay = Math.floor(raw.newPerDay);
      if (typeof raw.maxReviewsPerDay === 'number' && isFinite(raw.maxReviewsPerDay) && raw.maxReviewsPerDay >= 0) cfg.maxReviewsPerDay = Math.floor(raw.maxReviewsPerDay);
      if (typeof raw.lapseMultiplier === 'number' && raw.lapseMultiplier >= 0.1 && raw.lapseMultiplier <= 1) cfg.lapseMultiplier = raw.lapseMultiplier;
    }
    return cfg;
  }

  /**
   * Render the 5 SRS config input fields as an HTML string.
   * Reused by the AI settings modal, deck create/edit modals.
   * @param {object} cfg - SRS config object (e.g. _srsConfig or deck.srs)
   * @param {string} idPrefix - prefix for input IDs (e.g. "srs-" or "deck-srs-")
   * @returns {string} HTML
   */
  function _renderSRSConfigFields(cfg, idPrefix) {
    var pfx = idPrefix || 'srs-';
    return '' +
      '<div class="hub-srs-config-grid">' +
        _srsField(pfx + 'learning-steps',      _('fc', 'srsLearningStepsLabel'),  _('fc', 'srsLearningStepsHint'),  cfg.learningSteps.join(', '), 'text',   _('fc', 'srsLearningStepsPlaceholder')) +
        _srsField(pfx + 'easy-interval',       _('fc', 'srsEasyIntervalLabel'),  _('fc', 'srsEasyIntervalHint'),  cfg.easyInterval,               'number', '') +
        _srsField(pfx + 'graduating-interval', _('fc', 'srsGraduatingLabel'),    _('fc', 'srsGraduatingHint'),    cfg.graduatingInterval,         'number', '') +
        _srsField(pfx + 'multiplier',          _('fc', 'srsMultiplierLabel'),    _('fc', 'srsMultiplierHint'),    cfg.multiplier,                 'number', '') +
        _srsField(pfx + 'max-interval',        _('fc', 'srsMaxIntervalLabel'),   _('fc', 'srsMaxIntervalHint'),   cfg.maxInterval,                'number', '') +
        _srsField(pfx + 'new-per-day',         _('fc', 'srsNewPerDayLabel'),     _('fc', 'srsNewPerDayHint'),     cfg.newPerDay,                  'number', '') +
        _srsField(pfx + 'max-reviews',         _('fc', 'srsMaxReviewsLabel'),    _('fc', 'srsMaxReviewsHint'),    cfg.maxReviewsPerDay,           'number', '') +
      '</div>';
  }

  function _srsField(id, label, hint, value, type, placeholder) {
    return '' +
      '<div class="hub-srs-field">' +
        '<label class="hub-srs-label" for="' + _esc(id) + '">' + _esc(label) + '</label>' +
        '<input type="' + type + '" id="' + _esc(id) + '" class="hub-srs-input" value="' + _esc(String(value)) + '"' +
          (placeholder ? ' placeholder="' + _esc(placeholder) + '"' : '') +
          (type === 'number' ? (
            (id.indexOf('new-per-day') !== -1 || id.indexOf('max-reviews') !== -1)
              ? ' min="0" max="9999" step="1"'
              : ' min="' + (id.indexOf('multiplier') !== -1 ? '1.1' : '1') + '" max="' + (id.indexOf('max-interval') !== -1 ? '3650' : '365') + '" step="' + (id.indexOf('multiplier') !== -1 ? '0.1' : '1') + '"'
          ) : '') +
          ' autocomplete="off">' +
        '<span class="hub-srs-hint">' + _esc(hint) + '</span>' +
      '</div>';
  }

  /**
   * Parse SRS config from DOM inputs with the given prefix.
   * @param {string} idPrefix
   * @returns {object} parsed SRS config
   */
  function _readSRSConfigFromDOM(idPrefix) {
    var pfx = idPrefix || 'srs-';
    var rawSteps = _val(pfx + 'learning-steps');
    var parsedSteps = rawSteps ? rawSteps.split(',').map(function (s) { var n = Number(s.trim()); return n > 0 ? n : 1; }) : null;
    return {
      learningSteps:      (parsedSteps && parsedSteps.length >= 3) ? parsedSteps : DEFAULT_SRS_CONFIG.learningSteps,
      easyInterval:       _numVal(pfx + 'easy-interval', DEFAULT_SRS_CONFIG.easyInterval),
      graduatingInterval: _numVal(pfx + 'graduating-interval', DEFAULT_SRS_CONFIG.graduatingInterval),
      multiplier:         _numVal(pfx + 'multiplier', DEFAULT_SRS_CONFIG.multiplier),
      maxInterval:        _numVal(pfx + 'max-interval', DEFAULT_SRS_CONFIG.maxInterval),
      newPerDay:          _numValZero(pfx + 'new-per-day', DEFAULT_SRS_CONFIG.newPerDay),
      maxReviewsPerDay:   _numValZero(pfx + 'max-reviews', DEFAULT_SRS_CONFIG.maxReviewsPerDay)
    };
  }

  function _val(id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; }
  function _numVal(id, fallback) { var v = parseFloat(_val(id)); return isNaN(v) || v <= 0 ? fallback : v; }
  /** Like _numVal but 0 is a valid value ("unlimited"). */
  function _numValZero(id, fallback) { var v = parseFloat(_val(id)); return isNaN(v) || v < 0 ? fallback : Math.floor(v); }

  /**
   * Bind SRS input change events that auto-save via callback.
   * @param {string} idPrefix
   * @param {function} onChange — called with the parsed config object whenever a field changes
   */
  function _bindSRSFieldEvents(idPrefix, onChange) {
    var fieldIds = [
      idPrefix + 'learning-steps',
      idPrefix + 'easy-interval',
      idPrefix + 'graduating-interval',
      idPrefix + 'multiplier',
      idPrefix + 'max-interval',
      idPrefix + 'new-per-day',
      idPrefix + 'max-reviews'
    ];
    fieldIds.forEach(function (fid) {
      var el = document.getElementById(fid);
      if (!el) return;
      el.addEventListener('change', function () {
        if (typeof onChange === 'function') onChange(_readSRSConfigFromDOM(idPrefix));
      });
      el.addEventListener('blur', function () {
        if (typeof onChange === 'function') onChange(_readSRSConfigFromDOM(idPrefix));
      });
    });
    // Special handling for text input (learning steps): save on blur only
    var stepsEl = document.getElementById(idPrefix + 'learning-steps');
    if (stepsEl) {
      stepsEl.addEventListener('blur', function () {
        if (typeof onChange === 'function') onChange(_readSRSConfigFromDOM(idPrefix));
      });
    }
  }

  /**
   * Save the current AI schema to HubDB.
   * Only writes if the load guard is active.
   */
  function _saveAISettings() {
    if (!_isFlashcardSettingsLoaded) return;
    HubDB.saveFlashcardSettings({
      schema: _aiSchema,
      voiceSpeed: _voiceSpeed,
      autoplayAudio: _autoplayAudio,
      systemLanguage: _systemLanguage,
      srs: _srsConfig
    }).catch(function () {});
  }

  /**
   * Build a dynamic AI instruction prompt for the given word
   * based on the current schema fields.
   */
  function buildAIPrompt(targetWord, currentSchema) {
    var schema = currentSchema || _aiSchema;
    if (!schema || schema.length === 0) {
      schema = DEFAULT_AI_SCHEMA;
    }

    var fieldInstructions = schema.map(function (field) {
      return '    "' + field.id + '": ' + field.prompt;
    }).join(',\n');

    var prompt = 'You are an English vocabulary tutor. Return ONLY valid JSON for the word \'' + targetWord + '\'.\n' +
      'Keys: type, vietnamese, describe, examples, note, synonyms, word_family, idioms, collocations, clozeSentence' +
      (schema.length > 0 ? ', ' + schema.map(function (f) { return f.id; }).join(', ') : '') + '.\n' +
      '- type: short part of speech in parentheses (n), (v), (adj), (adv)\n' +
      '- vietnamese: concise Vietnamese meaning\n' +
      '- describe: RETURN A LIST of distinct short meanings (each <= 12 words)\n' +
      '- examples: RETURN A LIST of 2 short example sentences (natural, correct context)\n' +
      '- note: return EXACTLY 3 short bullet points (<=15 words each) about common mistakes/confusions.\n' +
      '- synonyms: up to 5\n' +
      '- word_family: include forms with POS\n' +
      '- idioms: return up to 2 idioms or set phrases using the word.\n' +
      '- collocations: return 5 natural collocations\n' +
      '- clozeSentence: A natural English example sentence. You MUST replace the target vocabulary word in this sentence with EXACTLY three underscores: "___"';

    if (schema.length > 0) {
      prompt += '\n\nAdditional fields:\n' + fieldInstructions;
    }

    prompt += '\n\nReturn ONLY a valid JSON object. Do NOT wrap it in markdown code blocks. Do NOT include any text outside the JSON.';

    return prompt;
  }

  /* ==========================================================
     ADVANCED AI SETTINGS MODAL
     ========================================================== */

  function _showAISettingsModal() {
    if (document.getElementById('flashcard-ai-settings-overlay')) return;

    var fieldsHtml = _aiSchema.map(function (field, index) {
      var delBtn = field.isDeletable
        ? '<button class="hub-flashcard-ai-del-btn" data-index="' + index + '" title="Delete field">&times;</button>'
        : '';
      var posLabel = 'bottom';
      CUSTOM_FIELD_POSITIONS.forEach(function (p) {
        if (p.value === (field.position || 'bottom')) posLabel = p.label;
      });
      return '' +
        '<div class="hub-flashcard-ai-field-row">' +
          '<div class="hub-flashcard-ai-field-info">' +
            '<span class="hub-flashcard-ai-field-id">' + _esc(field.id) + '</span>' +
            '<span class="hub-flashcard-ai-field-name">' + _esc(field.name) + '</span>' +
            '<span class="hub-flashcard-ai-field-prompt">' + _esc(field.prompt) + '</span>' +
          '</div>' +
          '<div class="hub-flashcard-ai-field-meta">' +
            '<span class="hub-flashcard-ai-field-position">📍 ' + _esc(posLabel) + '</span>' +
          '</div>' +
          delBtn +
        '</div>';
    }).join('') || '<p class="hub-flashcard-ai-empty">' + _('fc', 'noCustomFields') + '</p>';

    var overlay = document.createElement('div');
    overlay.id = 'flashcard-ai-settings-overlay';
    overlay.className = 'add-card-overlay';
    overlay.innerHTML = '' +
      '<div class="hub-flashcard-ai-modal glass">' +
        '<div class="generate-modal-header">' +
          '<div class="generate-modal-icon">' +
            '<svg width="24" height="24" viewBox="0 0 24 24" fill="none">' +
              '<path d="M12 2L2 7l10 5 10-5-10-5z" stroke="var(--accent-secondary)" stroke-width="1.5" stroke-linejoin="round"/>' +
              '<path d="M2 17l10 5 10-5" stroke="var(--accent-secondary)" stroke-width="1.5" stroke-linejoin="round" opacity="0.6"/>' +
              '<path d="M2 12l10 5 10-5" stroke="var(--accent-secondary)" stroke-width="1.5" stroke-linejoin="round" opacity="0.4"/>' +
            '</svg>' +
          '</div>' +
          '<h3 class="generate-modal-title">' + _('fc', 'advancedAISettings') + '</h3>' +
          '<p class="generate-modal-subtitle">' + _('fc', 'customizeAIPrompt') + '</p>' +
        '</div>' +

        '<div class="hub-flashcard-ai-body">' +

          '<!-- 1. SIMPLE: Audio Playback -->'
        + '<div class="hn-settings-section">'
        +   '<h3 class="hn-settings-title">AUDIO PLAYBACK</h3>'
        +   '<div class="hn-setting-item">'
        +     '<div class="hn-setting-info">'
        +       '<span class="hn-setting-label">Autoplay Audio</span>'
        +       '<span class="hn-setting-desc">Automatically play pronunciation after solving a cloze.</span>'
        +     '</div>'
        +     '<label class="hub-switch">'
        +       '<input type="checkbox" id="fc-setting-autoplay"' + (_autoplayAudio ? ' checked' : '') + '>'
        +       '<span class="hub-slider round"></span>'
        +     '</label>'
        +   '</div>'
        + '</div>'
        + '<hr class="hn-settings-divider">'

          '<!-- 2. INTERMEDIATE: Voice Speed -->'
        + '<div class="hn-settings-section">'
        +   '<h3 class="hn-settings-title">VOICE SPEED</h3>'
        +   '<div class="hub-flashcard-voice-speed-row">'
        +     '<span class="hub-flashcard-voice-speed-label">0.5x</span>'
        +     '<div class="hub-flashcard-voice-speed-track">'
        +       '<input type="range" id="hub-voice-speed-range" '
        +         'min="0.5" max="1.5" step="0.1" value="' + _voiceSpeed + '" '
        +         'class="hub-flashcard-voice-speed-slider">'
        +       '<span class="hub-flashcard-voice-speed-value" id="hub-voice-speed-display">' + _voiceSpeed.toFixed(1) + 'x</span>'
        +     '</div>'
        +     '<span class="hub-flashcard-voice-speed-label">1.5x</span>'
        +   '</div>'
        +   '<p class="hub-flashcard-voice-speed-hint">' + _('fc', 'adjustTTS') + '</p>'
        + '</div>'
        + '<hr class="hn-settings-divider">'

          '<!-- 3. ADVANCED: AI Prompt Fields -->'
        + '<div class="hn-settings-section">'
        +   '<h3 class="hn-settings-title">PROMPT FIELDS</h3>'
        +   '<div class="hub-flashcard-ai-section">'
        +     '<h4 class="hub-flashcard-ai-section-title">' + _('fc', 'promptFields') + '</h4>'
        +     '<div class="hub-flashcard-ai-field-list">'
        +       fieldsHtml +
        +     '</div>'
        +   '</div>'
        +   '<div class="hub-flashcard-ai-section">'
        +     '<h4 class="hub-flashcard-ai-section-title">' + _('fc', 'addCustomField') + '</h4>'
        +     '<div class="hub-flashcard-ai-form">'
        +       '<div class="hub-flashcard-ai-form-row">'
        +         '<div class="hub-flashcard-ai-form-group" style="flex:1;">'
        +           '<label class="hub-flashcard-ai-label">' + _('fc', 'fieldId') + '</label>'
        +           '<input type="text" id="hub-ai-new-id" class="hub-flashcard-ai-input" placeholder="e.g. phrasal_verb" autocomplete="off">'
        +         '</div>'
        +         '<div class="hub-flashcard-ai-form-group" style="flex:1;">'
        +           '<label class="hub-flashcard-ai-label">' + _('fc', 'fieldName') + '</label>'
        +           '<input type="text" id="hub-ai-new-name" class="hub-flashcard-ai-input" placeholder="e.g. Phrasal Verb" autocomplete="off">'
        +         '</div>'
        +       '</div>'
        +       '<div class="hub-flashcard-ai-form-row">'
        +         '<div class="hub-flashcard-ai-form-group">'
        +           '<label class="hub-flashcard-ai-label">' + _('fc', 'aiInstruction') + '</label>'
        +           '<textarea id="hub-ai-new-prompt" class="hub-flashcard-ai-textarea" placeholder="e.g. Provide a common phrasal verb using this word" rows="2"></textarea>'
        +         '</div>'
        +       '</div>'
        +       '<div class="hub-flashcard-ai-form-row">'
        +         '<div class="hub-flashcard-ai-form-group" style="flex:0 0 240px;">'
        +           '<label class="hub-flashcard-ai-label">Display Position</label>'
        +           '<select id="hub-ai-new-position" class="hub-flashcard-ai-input hub-flashcard-ai-select">'
        + CUSTOM_FIELD_POSITIONS.map(function (p) {
return '<option value="' + _esc(p.value) + '"' + (p.value === 'bottom' ? ' selected' : '') + '>' + _esc(p.label) + '</option>';
}).join('') +
        +           '</select>'
        +         '</div>'
        +       '</div>'
        +       '<button class="btn btn-primary" id="hub-ai-add-field-btn">' + _('fc', 'addFieldBtn') + '</button>'
        +     '</div>'
        +   '</div>'
        + '</div>'
        + '<hr class="hn-settings-divider">'

          '<!-- 4. ADVANCED: SRS Configuration -->'
        + '<div class="hn-settings-section">'
        +   '<h3 class="hn-settings-title">SPACED REPETITION (SRS)</h3>'
        +   '<div class="hub-flashcard-ai-section hub-flashcard-ai-section--srs">'
        +     '<h4 class="hub-flashcard-ai-section-title" data-i18n="fc.srsSectionTitle">' + _('fc', 'srsSectionTitle') + '</h4>'
        +     '<p class="hub-flashcard-ai-section-desc" data-i18n="fc.srsSectionDesc">' + _('fc', 'srsSectionDesc') + '</p>'
        +     _renderSRSConfigFields(_srsConfig, 'srs-') +
        +     '<details class="hub-srs-accordion" id="hub-srs-accordion">'
        +       '<summary class="hub-srs-accordion-summary" id="hub-srs-accordion-summary">'
        +         '<span class="hub-srs-accordion-icon">💡</span>'
        +         '<span class="hub-srs-accordion-title" data-i18n="fc.srsGuideTitle">' + _('fc', 'srsGuideTitle') + '</span>'
        +         '<span class="hub-srs-accordion-chevron">▼</span>'
        +       '</summary>'
        +       '<div class="hub-srs-accordion-content">'
        +         '<div class="hub-srs-guide-item"><span class="hub-srs-guide-bullet"></span><span class="hub-srs-guide-text" data-i18n="fc.srsGuideLearningSteps">' + _('fc', 'srsGuideLearningSteps') + '</span></div>'
        +         '<div class="hub-srs-guide-item"><span class="hub-srs-guide-bullet"></span><span class="hub-srs-guide-text" data-i18n="fc.srsGuideEasyInterval">' + _('fc', 'srsGuideEasyInterval') + '</span></div>'
        +         '<div class="hub-srs-guide-item"><span class="hub-srs-guide-bullet"></span><span class="hub-srs-guide-text" data-i18n="fc.srsGuideGraduating">' + _('fc', 'srsGuideGraduating') + '</span></div>'
        +         '<div class="hub-srs-guide-item"><span class="hub-srs-guide-bullet"></span><span class="hub-srs-guide-text" data-i18n="fc.srsGuideMultiplier">' + _('fc', 'srsGuideMultiplier') + '</span></div>'
        +         '<div class="hub-srs-guide-item"><span class="hub-srs-guide-bullet"></span><span class="hub-srs-guide-text" data-i18n="fc.srsGuideMaxInterval">' + _('fc', 'srsGuideMaxInterval') + '</span></div>'
        +       '</div>'
        +     '</details>'
        +   '</div>'
        + '</div>'

        + '<div class="hub-flashcard-ai-status" id="hub-ai-status"></div>' +
        '</div>' +

        '<div class="generate-modal-footer">' +
          '<button class="btn btn-ghost" id="hub-ai-close-btn">' + _('fc', 'closeBtn') + '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) _closeAISettingsModal();
    });

    var escHandler = function (e) {
      if (e.key === 'Escape') {
        _closeAISettingsModal();
        document.removeEventListener('keydown', escHandler);
      }
    };
    document.addEventListener('keydown', escHandler);

    overlay.querySelector('#hub-ai-close-btn')
      .addEventListener('click', _closeAISettingsModal);

    overlay.querySelectorAll('.hub-flashcard-ai-del-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var index = parseInt(btn.dataset.index, 10);
        _deleteAIField(index);
      });
    });

    var idInput = overlay.querySelector('#hub-ai-new-id');
    if (idInput) {
      idInput.addEventListener('input', function () {
        idInput.value = idInput.value.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
      });
    }

    overlay.querySelector('#hub-ai-add-field-btn')
      .addEventListener('click', _addAIField);

    var promptInput = overlay.querySelector('#hub-ai-new-prompt');
    if (promptInput) {
      promptInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          _addAIField();
        }
      });
    }

    // --- Voice Speed slider live update ---
    var voiceRange = overlay.querySelector('#hub-voice-speed-range');
    var voiceDisplay = overlay.querySelector('#hub-voice-speed-display');
    if (voiceRange && voiceDisplay) {
      voiceRange.addEventListener('input', function () {
        var val = parseFloat(voiceRange.value);
        voiceDisplay.textContent = val.toFixed(1) + 'x';
        _voiceSpeed = val;
        _saveAISettings();
      });
    }

    // --- Autoplay Audio toggle ---
    var autoplayToggle = overlay.querySelector('#fc-setting-autoplay');
    if (autoplayToggle) {
      autoplayToggle.checked = _autoplayAudio;
      autoplayToggle.addEventListener('change', function () {
        _autoplayAudio = autoplayToggle.checked;
        _saveAISettings();
      });
    }

    // --- SRS Config Input Bindings ---
    var srsFieldMap = {
      'srs-learning-steps':      { key: 'learningSteps',      parse: function (s) { var p = s.split(',').map(function (x) { return Number(x.trim()) || 1; }); if (p.length < 3) { while (p.length < 3) p.push(10); } return p.slice(0, 6); }, validate: function (v) { return Array.isArray(v) && v.length >= 3 && v.every(function (n) { return n > 0; }); } },
      'srs-easy-interval':       { key: 'easyInterval',       parse: function (s) { return Number(s); },                   validate: function (v) { return typeof v === 'number' && v >= 1; } },
      'srs-graduating-interval': { key: 'graduatingInterval', parse: function (s) { return Number(s); },                   validate: function (v) { return typeof v === 'number' && v >= 1; } },
      'srs-multiplier':          { key: 'multiplier',          parse: function (s) { return Number(s); },                   validate: function (v) { return typeof v === 'number' && v >= 1.1; } },
      'srs-max-interval':        { key: 'maxInterval',        parse: function (s) { return Number(s); },                   validate: function (v) { return typeof v === 'number' && v >= 1; } }
    };

    Object.keys(srsFieldMap).forEach(function (fieldId) {
      var input = overlay.querySelector('#' + fieldId);
      if (!input) return;
      var meta = srsFieldMap[fieldId];

      input.addEventListener('change', function () {
        var parsed = meta.parse(input.value.trim());
        if (meta.validate(parsed)) {
          _srsConfig[meta.key] = parsed;
          _saveAISettings();
        } else {
          // Revert display to current valid value
          var cur = _srsConfig[meta.key];
          input.value = Array.isArray(cur) ? cur.join(', ') : String(cur);
        }
      });

      input.addEventListener('blur', function () {
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });

    setTimeout(function () {
      if (idInput) idInput.focus();
    }, 150);
  }

  function _closeAISettingsModal() {
    var overlay = document.getElementById('flashcard-ai-settings-overlay');
    if (overlay) overlay.remove();
  }

  function _addAIField() {
    var overlay = document.getElementById('flashcard-ai-settings-overlay');
    if (!overlay) return;

    var idInput = overlay.querySelector('#hub-ai-new-id');
    var nameInput = overlay.querySelector('#hub-ai-new-name');
    var promptInput = overlay.querySelector('#hub-ai-new-prompt');
    var positionSelect = overlay.querySelector('#hub-ai-new-position');
    var statusEl = overlay.querySelector('#hub-ai-status');

    var fieldId = (idInput ? idInput.value : '').trim();
    var fieldName = (nameInput ? nameInput.value : '').trim();
    var fieldPrompt = (promptInput ? promptInput.value : '').trim();
    var fieldPosition = positionSelect ? positionSelect.value : 'bottom';

    if (!fieldId) {
      if (statusEl) {
        statusEl.className = 'hub-flashcard-ai-status hub-flashcard-ai-status-error';
        statusEl.textContent = _('fc', 'fieldIdRequired');
      }
      if (idInput) idInput.focus();
      return;
    }
    if (!fieldName) {
      if (statusEl) {
        statusEl.className = 'hub-flashcard-ai-status hub-flashcard-ai-status-error';
        statusEl.textContent = _('fc', 'fieldNameRequired');
      }
      if (nameInput) nameInput.focus();
      return;
    }
    if (!fieldPrompt) {
      if (statusEl) {
        statusEl.className = 'hub-flashcard-ai-status hub-flashcard-ai-status-error';
        statusEl.textContent = _('fc', 'fieldPromptRequired');
      }
      if (promptInput) promptInput.focus();
      return;
    }
    // Validate position is one of the known slots
    if (CUSTOM_FIELD_POSITIONS.every(function (p) { return p.value !== fieldPosition; })) {
      fieldPosition = 'bottom';
    }

    var exists = _aiSchema.some(function (f) { return f.id === fieldId; });
    if (exists) {
      if (statusEl) {
        statusEl.className = 'hub-flashcard-ai-status hub-flashcard-ai-status-error';
        statusEl.textContent = _('fc', 'fieldExists').replace('X', fieldId);
      }
      if (idInput) idInput.focus();
      return;
    }

    _aiSchema.push({
      id: fieldId,
      name: fieldName,
      prompt: fieldPrompt,
      position: fieldPosition,
      isDeletable: true
    });

    _saveAISettings();

    if (idInput) idInput.value = '';
    if (nameInput) nameInput.value = '';
    if (promptInput) promptInput.value = '';
    if (positionSelect) positionSelect.value = 'bottom';

    if (statusEl) {
      statusEl.className = 'hub-flashcard-ai-status hub-flashcard-ai-status-success';
      statusEl.textContent = 'Field "' + fieldName + '" added successfully!';
      setTimeout(function () {
        if (statusEl) { statusEl.className = 'hub-flashcard-ai-status'; statusEl.textContent = ''; }
      }, 2000);
    }

    _reRenderAIFieldList();
    if (idInput) idInput.focus();
  }

  function _deleteAIField(index) {
    var field = _aiSchema[index];
    if (!field) return;
    if (!field.isDeletable) return;

    _aiSchema.splice(index, 1);
    _saveAISettings();
    _reRenderAIFieldList();
  }

  function _reRenderAIFieldList() {
    var overlay = document.getElementById('flashcard-ai-settings-overlay');
    if (!overlay) return;

    var fieldList = overlay.querySelector('.hub-flashcard-ai-field-list');
    if (!fieldList) return;

    if (_aiSchema.length === 0) {
      fieldList.innerHTML = '<p class="hub-flashcard-ai-empty">No custom fields defined.</p>';
      return;
    }

    fieldList.innerHTML = _aiSchema.map(function (field, index) {
      var delBtn = field.isDeletable
        ? '<button class="hub-flashcard-ai-del-btn" data-index="' + index + '" title="Delete field">&times;</button>'
        : '';
      var posLabel = 'bottom';
      CUSTOM_FIELD_POSITIONS.forEach(function (p) {
        if (p.value === (field.position || 'bottom')) posLabel = p.label;
      });
      return '' +
        '<div class="hub-flashcard-ai-field-row">' +
          '<div class="hub-flashcard-ai-field-info">' +
            '<span class="hub-flashcard-ai-field-id">' + _esc(field.id) + '</span>' +
            '<span class="hub-flashcard-ai-field-name">' + _esc(field.name) + '</span>' +
            '<span class="hub-flashcard-ai-field-prompt">' + _esc(field.prompt) + '</span>' +
          '</div>' +
          '<div class="hub-flashcard-ai-field-meta">' +
            '<span class="hub-flashcard-ai-field-position">📍 ' + _esc(posLabel) + '</span>' +
          '</div>' +
          delBtn +
        '</div>';
    }).join('');

    fieldList.querySelectorAll('.hub-flashcard-ai-del-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var index = parseInt(btn.dataset.index, 10);
        _deleteAIField(index);
      });
    });
  }

  /* ==========================================================
     DECK HELPERS
     ========================================================== */

  function _getActiveDeck() {
    return _decks.find(d => d.id === _activeDeckId) || null;
  }

  function _getActiveCards() {
    const deck = _getActiveDeck();
    return deck ? deck.cards : [];
  }

  /* ==========================================================
     API KEY RESOLUTION
     ========================================================== */

  function _getApiKey() {
    // 1. Check the JS constant (if user edited the file)
    if (API_KEY_CONST && API_KEY_CONST.trim() !== '') {
      return API_KEY_CONST.trim();
    }
    // 2. Check localStorage
    try {
      const stored = localStorage.getItem(API_KEY_STORE);
      if (stored && stored.trim() !== '') return stored.trim();
    } catch (_) { /* ignore */ }
    return null;
  }

  function _saveApiKey(key) {
    try {
      localStorage.setItem(API_KEY_STORE, key.trim());
    } catch (_) { /* ignore */ }
  }

  /* ==========================================================
     REVIEW HISTORY — compact daily aggregates
     ==========================================================
     One small record per calendar day (not one per review), so the
     history stays tiny (~60 bytes/day) yet powers the heatmap,
     streak, recall rate, daily limits and time-spent figures.
       n   reviews          a/h/g/e  Again/Hard/Good/Easy counts
       ms  answer time      nw       brand-new cards first rated
       rv  graduated-card reviews    rva  of which Again (lapses)
       decks[deckId] = { n, nw, rv } — per-deck usage for daily limits
     ========================================================== */

  function _dayKey(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function _blankDay() { return { n: 0, a: 0, h: 0, g: 0, e: 0, ms: 0, nw: 0, rv: 0, rva: 0, decks: {} }; }

  /** Read-only view of a day (never creates it). */
  function _peekDay(key) {
    return (_stats.daily && _stats.daily[key]) || null;
  }

  function _getDay(key) {
    if (!_stats.daily) _stats.daily = {};
    if (!_stats.daily[key]) _stats.daily[key] = _blankDay();
    return _stats.daily[key];
  }

  /** What a deck has already consumed of today's limits. */
  function _deckStatsToday(deckId) {
    var day = _peekDay(_dayKey());
    var d = day && day.decks && day.decks[deckId];
    return { n: (d && d.n) || 0, nw: (d && d.nw) || 0, rv: (d && d.rv) || 0 };
  }

  function _normalizeStats(raw) {
    var out = { daily: {} };
    if (raw && raw.daily && typeof raw.daily === 'object') {
      var cutoff = _dayKey(Date.now() - STATS_KEEP_DAYS * 86400000);
      Object.keys(raw.daily).forEach(function (k) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
        if (k < cutoff) return;
        var src = raw.daily[k] || {}, day = _blankDay();
        ['n', 'a', 'h', 'g', 'e', 'ms', 'nw', 'rv', 'rva'].forEach(function (f) {
          day[f] = (typeof src[f] === 'number' && isFinite(src[f]) && src[f] > 0) ? src[f] : 0;
        });
        if (src.decks && typeof src.decks === 'object') {
          Object.keys(src.decks).forEach(function (id) {
            var dd = src.decks[id] || {};
            day.decks[id] = { n: +dd.n || 0, nw: +dd.nw || 0, rv: +dd.rv || 0 };
          });
        }
        out.daily[k] = day;
      });
    }
    return out;
  }

  async function _loadStatsAsync() {
    try {
      if (typeof HubDB.loadFlashcardStats === 'function') {
        _stats = _normalizeStats(await HubDB.loadFlashcardStats());
        return;
      }
    } catch (_) { /* fall through to empty history */ }
    _stats = { daily: {} };
  }

  function _saveStats() {
    if (_pageUnloading || typeof HubDB.saveFlashcardStats !== 'function') return;
    var run = function () { HubDB.saveFlashcardStats(_stats).then(_absorbStats).catch(function () {}); };
    if (typeof HubDebounce !== 'undefined') HubDebounce.call('fc-stats', run, 800);
    else run();
  }

  /** Persist right now (end of session / leaving the module). */
  function _flushStats() {
    if (typeof HubDebounce !== 'undefined') HubDebounce.cancel('fc-stats');
    if (_pageUnloading || typeof HubDB.saveFlashcardStats !== 'function') return;
    HubDB.saveFlashcardStats(_stats, { force: true }).then(_absorbStats).catch(function () {});   // force: re-read the cloud copy so other devices' reviews are merged in
  }

  /**
   * Fold the merged history the cloud returned (which may include reviews done on another device)
   * into the in-memory stats. Per counter the LARGER value wins, so a review recorded while the save
   * was in flight is never lost.
   */
  function _absorbStats(merged) {
    if (!merged || !merged.daily) return;
    var norm = _normalizeStats(merged);
    var FIELDS = ['n', 'a', 'h', 'g', 'e', 'ms', 'nw', 'rv', 'rva'];
    Object.keys(norm.daily).forEach(function (k) {
      var src = norm.daily[k];
      var dst = _stats.daily[k] || (_stats.daily[k] = _blankDay());
      FIELDS.forEach(function (f) { if (src[f] > dst[f]) dst[f] = src[f]; });
      if (!dst.decks) dst.decks = {};
      Object.keys(src.decks || {}).forEach(function (id) {
        var s = src.decks[id];
        var d = dst.decks[id] || (dst.decks[id] = { n: 0, nw: 0, rv: 0 });
        ['n', 'nw', 'rv'].forEach(function (f) { if (s[f] > d[f]) d[f] = s[f]; });
      });
    });
  }

  /**
   * Record one rating.
   * @param {string}  deckId
   * @param {number}  quality  QUALITY.*
   * @param {boolean} wasNew   card had never been rated before
   * @param {boolean} wasGrad  card was graduated (a true "review", not a learning step)
   * @param {number}  ms       time spent on the card
   */
  function _recordReview(deckId, quality, wasNew, wasGrad, ms) {
    var day = _getDay(_dayKey());
    day.n++;
    if (quality === QUALITY.AGAIN) day.a++;
    else if (quality === QUALITY.HARD) day.h++;
    else if (quality === QUALITY.GOOD) day.g++;
    else day.e++;
    day.ms += Math.max(0, Math.round(ms || 0));
    if (wasNew) day.nw++;
    if (wasGrad) { day.rv++; if (quality === QUALITY.AGAIN) day.rva++; }
    if (!day.decks) day.decks = {};
    var d = day.decks[deckId] || (day.decks[deckId] = { n: 0, nw: 0, rv: 0 });
    d.n++;
    if (wasNew) d.nw++;
    if (wasGrad) d.rv++;
    _saveStats();
  }

  /** Consecutive study days ending today (or yesterday, if you haven't studied yet today). */
  function _calcStreak() {
    var streak = 0, t = Date.now();
    var today = _peekDay(_dayKey(t));
    if (!today || !today.n) t -= 86400000;           // today not studied yet → don't break the streak
    for (var i = 0; i < 4000; i++) {
      var d = _peekDay(_dayKey(t));
      if (d && d.n > 0) { streak++; t -= 86400000; } else break;
    }
    return streak;
  }

  /** Recall rate over the last N days = 1 − lapses / graduated reviews. null when too little data. */
  function _calcRecall(days) {
    var rv = 0, rva = 0, t = Date.now();
    for (var i = 0; i < days; i++) {
      var d = _peekDay(_dayKey(t - i * 86400000));
      if (d) { rv += d.rv; rva += d.rva; }
    }
    return rv >= 5 ? Math.round((1 - rva / rv) * 100) : null;
  }

  /** Cards coming due per day for the next `days` days (day 0 also includes anything already overdue). */
  function _calcForecast(days) {
    var out = [], i;
    for (i = 0; i < days; i++) out.push(0);
    var startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
    var base = startOfToday.getTime();
    _decks.forEach(function (deck) {
      (deck.cards || []).forEach(function (c) {
        if (!c || typeof c.nextReviewDate !== 'number' || !isFinite(c.nextReviewDate)) return;
        var idx = Math.floor((c.nextReviewDate - base) / 86400000);
        if (idx < 0) idx = 0;
        if (idx < days) out[idx]++;
      });
    });
    return out;
  }

  /** "Study Stats" strip for the deck library: today, streak, recall, tomorrow, 12-week heatmap, 7-day forecast. */
  function _renderStatsPanel() {
    var todayRec = _peekDay(_dayKey());
    var todayN = todayRec ? todayRec.n : 0;
    var streak = _calcStreak();
    var recall = _calcRecall(30);
    var forecast = _calcForecast(7);

    // 12-week heatmap: columns = weeks (Mon→Sun), rows = weekday; ends on the current week
    var now = new Date(); now.setHours(0, 0, 0, 0);
    var dow = (now.getDay() + 6) % 7;                   // Mon=0
    var start = new Date(now.getTime() - (dow + 11 * 7) * 86400000);
    var max = 0, cells = [];
    for (var w = 0; w < 12; w++) {
      for (var r = 0; r < 7; r++) {
        var dt = new Date(start.getTime() + (w * 7 + r) * 86400000);
        var rec = _peekDay(_dayKey(dt.getTime()));
        var n = rec ? rec.n : 0;
        if (n > max) max = n;
        cells.push({ dt: dt, n: n, future: dt.getTime() > now.getTime() });
      }
    }
    var heat = cells.map(function (c) {
      var lvl = c.future ? 'f' : (c.n === 0 ? '0' : (c.n <= max * 0.25 ? '1' : (c.n <= max * 0.5 ? '2' : (c.n <= max * 0.75 ? '3' : '4'))));
      var label = _dayKey(c.dt.getTime()) + ': ' + c.n + ' ' + _('fc', 'statsReviewsUnit');
      return '<span class="fc-heat-cell" data-l="' + lvl + '" title="' + _esc(label) + '"></span>';
    }).join('');

    var fMax = Math.max.apply(null, forecast.concat([1]));
    var bars = forecast.map(function (v, i) {
      var d = new Date(now.getTime() + i * 86400000);
      var lab = ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()];
      return '<div class="fc-fc-col" title="' + _esc(_dayKey(d.getTime()) + ': ' + v) + '">' +
               '<span class="fc-fc-val">' + v + '</span>' +
               '<span class="fc-fc-bar"><i style="height:' + Math.round((v / fMax) * 100) + '%"></i></span>' +
               '<span class="fc-fc-lab">' + lab + '</span>' +
             '</div>';
    }).join('');

    return '<div class="fc-stats glass-card">' +
        '<div class="fc-stats-title">📈 ' + _esc(_('fc', 'statsTitle')) + '</div>' +
        '<div class="fc-stats-tiles">' +
          '<div class="fc-stat"><strong>' + todayN + '</strong><span>' + _esc(_('fc', 'statsToday')) + '</span></div>' +
          '<div class="fc-stat"><strong>' + streak + _esc(_('fc', 'statsDaysUnit')) + '</strong><span>' + _esc(_('fc', 'statsStreak')) + '</span></div>' +
          '<div class="fc-stat"><strong>' + (recall === null ? '—' : recall + '%') + '</strong><span>' + _esc(_('fc', 'statsRecall')) + '</span></div>' +
          '<div class="fc-stat"><strong>' + forecast[1] + '</strong><span>' + _esc(_('fc', 'statsTomorrow')) + '</span></div>' +
        '</div>' +
        '<div class="fc-stats-charts">' +
          '<div><div class="fc-stats-cap">' + _esc(_('fc', 'statsHeatmap')) + '</div><div class="fc-heat">' + heat + '</div></div>' +
          '<div><div class="fc-stats-cap">' + _esc(_('fc', 'statsForecast')) + '</div><div class="fc-fc">' + bars + '</div></div>' +
        '</div>' +
        (max === 0 ? '<div class="fc-stats-empty">' + _esc(_('fc', 'statsNoData')) + '</div>' : '') +
      '</div>';
  }

  /* ==========================================================
     SRS HELPER: Unified due-card query engine
     ==========================================================
     A SINGLE canonical function that BOTH the count display AND
     the study-session builder use.  Prevents any mismatch between
     "DUE FOR REVIEW" badges and the cards that actually load when
     the user clicks "Study Due".

     RULES:
       • Threshold is STRICT absolute-millisecond `Date.now()`.
       • A card scheduled for 5 min from now is NOT due yet.
       • Never rounds up to end-of-day or uses local date strings.
       • `nextReviewDate` is validated as a finite number.
     ========================================================== */

  /**
   * Return the INDEXES (NOT card objects) of due cards in a deck.
   * This is the single source of truth — counters AND study loaders
   * both derive their results from this function.
   * @param {object} deck
   * @returns {number[]} array of indices into deck.cards
   */
  function _getDueCardIndices(deck, ignoreLimits) {
    if (!deck || !Array.isArray(deck.cards)) return [];
    const now = Date.now();
    const learning = [], reviews = [], fresh = [];
    deck.cards.forEach(function (card, i) {
      // Validate the field: must be a finite number (not NaN, not null,
      // not undefined, not Infinity) and MUST be in the past.
      if (card && typeof card.nextReviewDate === 'number'
          && isFinite(card.nextReviewDate)
          && card.nextReviewDate <= now) {
        if (_isNewCard(card)) fresh.push(i);
        else if ((card.repetition || 0) >= 1) reviews.push(i);
        else learning.push(i);
      }
    });
    if (ignoreLimits) return learning.concat(reviews, fresh);

    // ── Daily limits (per deck; 0 = unlimited) ──
    const cfg = (deck.srs && typeof deck.srs === 'object') ? _normalizeSRSConfig(deck.srs) : _srsConfig;
    const used = _deckStatsToday(deck.id);
    const newLeft = cfg.newPerDay > 0 ? Math.max(0, cfg.newPerDay - used.nw) : Infinity;
    const revLeft = cfg.maxReviewsPerDay > 0 ? Math.max(0, cfg.maxReviewsPerDay - used.rv) : Infinity;
    // Most overdue reviews first; new cards in creation order. Learning cards are never held back.
    reviews.sort(function (x, y) { return deck.cards[x].nextReviewDate - deck.cards[y].nextReviewDate; });
    return learning.concat(
      revLeft === Infinity ? reviews : reviews.slice(0, revLeft),
      newLeft === Infinity ? fresh : fresh.slice(0, newLeft)
    );
  }

  /** A card that has never been rated. */
  function _isNewCard(card) {
    return !(typeof card.lastReviewed === 'number' && card.lastReviewed > 0);
  }

  /**
   * Count due cards in a single deck (used for deck-card badges).
   * Respects the daily limits — the same call the study session uses.
   */
  function _countDueCards(deck) {
    return _getDueCardIndices(deck).length;
  }

  /** Due cards ignoring daily limits (for "held back" hints and "study extra"). */
  function _countDueCardsRaw(deck) {
    return _getDueCardIndices(deck, true).length;
  }

  /**
   * Count total due cards across all decks (used for global header).
   */
  function _countTotalDueCards() {
    return _decks.reduce(function (sum, d) { return sum + _countDueCards(d); }, 0);
  }

  /* ==========================================================
     SRS: DYNAMIC USER-CONFIGURABLE ALGORITHM (FSRS-inspired)
     Uses userSettings.srs from Firebase (fallback: DEFAULT_SRS_CONFIG).
     Params:
       quality  - 0=Again, 1=Hard, 2=Good, 3=Easy
       card     - the card being rated
       isAgainInSession - if true, sets nextReviewDate to now
     Returns a NEW card object with updated SRS fields.
     ========================================================== */

  /**
   * FSRS/Anki-style SRS calculation using user-configured parameters.
   *
   * Learning phase: card steps through learningSteps[0→1→2] via Hard/Good.
   *   - AGAIN (0): reset to step 0, 1m
   *   - HARD  (1): advance to step 1, 10m (or stay at step 1 if already there)
   *   - GOOD  (2): advance to step 2, 30m; if already at step 2, GRADUATE
   *   - EASY  (3): graduate immediately → easyInterval
   *
   * Graduated phase (repetition ≥ 1) — growth uses the card's OWN easeFactor:
   *   - AGAIN: lapse → lapses+1, ease −0.20, relearn through the steps, then return
   *            to interval × lapseMultiplier (not back to day 1)
   *   - HARD:  interval × 1.2, ease −0.15
   *   - GOOD:  interval × ease (at least +1 day)
   *   - EASY:  interval × ease × 1.3 (at least +1 day), ease +0.15
   *   The configured `multiplier` is the starting ease a card gets when it first graduates.
   *
   * @param {number} quality - QUALITY.AGAIN(0) | HARD(1) | GOOD(2) | EASY(3)
   * @param {object} card   - the card object (mutated copy returned)
   * @param {boolean} isAgainInSession - if true, sets nextReviewDate = now
   * @param {object} [deckSrs] - optional deck-level SRS override (falls back to _srsConfig)
   * @returns {object} updated card
   */
  function calculateSRS(quality, card, isAgainInSession, deckSrs) {
    const updated = { ...card };
    // If the deck has its own SRS config, use it; otherwise fall back to global defaults
    const cfg = (deckSrs && typeof deckSrs === 'object' && deckSrs.learningSteps)
      ? _normalizeSRSConfig(deckSrs)
      : _srsConfig;
    const now = Date.now();
    const DAY = 24 * 60 * 60 * 1000;

    // ── AUDIT TRAIL: stamp every assessment with the exact moment it happened ──
    updated.lastReviewed = now;
    updated.reviewCount = (updated.reviewCount || 0) + 1;

    // Parse learning steps array (minutes) — ensure we have 3 valid numbers
    const steps = (Array.isArray(cfg.learningSteps) && cfg.learningSteps.length >= 3)
      ? cfg.learningSteps.map(function (s) { return Math.max(1, Number(s) || 1); })
      : [1, 10, 30];

    const learningStep = (typeof updated.learningStep === 'number') ? updated.learningStep : 0;
    // A card is graduated if it has ever passed the final learning step (repetition ≥ 1)
    const isGraduated = (updated.repetition || 0) >= 1;

    // ── Safety: clamp the existing interval to a reasonable range ──
    var currentInterval = (typeof updated.interval === 'number' && updated.interval > 0)
      ? updated.interval
      : 1;

    // Per-card ease: the growth factor for THIS card (hard cards grow slower, easy cards faster)
    var ease = _clampEase(updated.easeFactor);
    // Interval a lapsed card returns to once it re-graduates (0 = not relearning)
    var lapseInterval = (typeof updated.lapseInterval === 'number' && updated.lapseInterval > 0) ? updated.lapseInterval : 0;
    // A card seeing its very first graduation adopts the configured multiplier as its starting ease
    var isFirstGraduation = !isGraduated && !(updated.lapses > 0) && lapseInterval === 0;

    function _capDays(d) { return Math.min(Math.max(d, 1), cfg.maxInterval); }
    function _setDays(d) {
      updated.interval = _capDays(d);
      updated.nextReviewDate = now + (updated.interval * DAY);
    }
    function _setMinutes(m) {
      updated.interval = m / (24 * 60); // stored as days fraction
      updated.nextReviewDate = now + (m * 60 * 1000);
    }

    if (quality === QUALITY.AGAIN) {
      // ── AGAIN (0): forgot. A graduated card lapses: remember a reduced interval, lower its ease,
      //    and go through the learning steps again. A card still in learning just restarts.
      if (isGraduated) {
        updated.lapses = (updated.lapses || 0) + 1;
        lapseInterval = Math.max(1, Math.round(currentInterval * cfg.lapseMultiplier));
        ease -= 0.20;
      }
      updated.repetition = 0;
      updated.learningStep = 0;
      _setMinutes(steps[0]);

    } else if (quality === QUALITY.HARD) {
      if (!isGraduated) {
        // Learning: advance exactly 1 step (clamped to step 1 minimum)
        updated.repetition = 0;
        const targetStep = Math.min(Math.max(learningStep + 1, 1), steps.length - 1);
        updated.learningStep = targetStep;
        _setMinutes(steps[targetStep]);
      } else {
        // Graduated: slow growth, and the card is clearly harder than expected
        updated.repetition = (updated.repetition || 0) + 1;
        ease -= 0.15;
        _setDays(Math.round(currentInterval * 1.2));
      }

    } else if (quality === QUALITY.GOOD) {
      if (!isGraduated) {
        if (learningStep >= steps.length - 1) {
          // Final learning step → GRADUATE (a lapsed card returns to its reduced interval)
          updated.repetition = 1;
          updated.learningStep = steps.length - 1;
          if (isFirstGraduation) ease = cfg.multiplier;
          _setDays(lapseInterval > 0 ? lapseInterval : cfg.graduatingInterval);
          lapseInterval = 0;
        } else {
          // Jump to the final learning step
          updated.repetition = 0;
          updated.learningStep = steps.length - 1;
          _setMinutes(steps[steps.length - 1]);
        }
      } else {
        // Graduated: grow by this card's own ease; always move forward at least 1 day
        updated.repetition = (updated.repetition || 0) + 1;
        _setDays(Math.max(Math.round(currentInterval * ease), Math.floor(currentInterval) + 1));
      }

    } else {
      // ── EASY (3) ──
      updated.repetition = Math.max(1, (updated.repetition || 0) + 1);
      updated.learningStep = steps.length - 1;
      if (isGraduated) {
        ease += 0.15;
        _setDays(Math.max(Math.round(currentInterval * ease * 1.3), Math.floor(currentInterval) + 1));
      } else {
        if (isFirstGraduation) ease = cfg.multiplier;
        _setDays(lapseInterval > 0 ? lapseInterval + 1 : cfg.easyInterval);
        lapseInterval = 0;
      }
    }

    updated.easeFactor = _clampEase(ease);
    updated.lapseInterval = lapseInterval;
    if (typeof updated.lapses !== 'number') updated.lapses = 0;

    // If marked Again in current session, re-add immediately
    if (isAgainInSession) {
      updated.nextReviewDate = now;
    }

    // ── FINAL GUARD: nextReviewDate MUST be a finite positive number ──
    if (typeof updated.nextReviewDate !== 'number'
        || !isFinite(updated.nextReviewDate)
        || updated.nextReviewDate < 0) {
      updated.nextReviewDate = now + 60 * 1000;
    }

    return updated;
  }

  function _clampEase(v) {
    if (typeof v !== 'number' || !isFinite(v)) return 2.5;
    return Math.min(EASE_MAX, Math.max(EASE_MIN, v));
  }

  /**
   * Predict the next review label for the assessment button tooltip.
   * Calls calculateSRS itself so the label can never drift from the real schedule.
   * @param {number} quality - QUALITY.AGAIN(0) | HARD(1) | GOOD(2) | EASY(3)
   * @param {object} card   - current card state
   * @param {object} [deckSrs] - optional deck-level SRS override
   * @returns {string} human-readable interval label (e.g. "< 1m", "< 30m", "4d", "6mo")
   */
  function _getNextReviewLabel(quality, card, deckSrs) {
    const before = Date.now();
    const next = calculateSRS(quality, card, false, deckSrs);
    const ms = Math.max(0, next.nextReviewDate - before);
    if (ms < 60 * 60 * 1000) return '< ' + Math.max(1, Math.ceil(ms / 60000)) + 'm';
    if (ms < 24 * 60 * 60 * 1000) return '< ' + Math.max(1, Math.round(ms / 3600000)) + 'h';
    return _formatInterval(Math.max(1, Math.round(ms / 86400000)));
  }

  /* ==========================================================
     MODULAR CARD BACK RENDERER — _renderCardBackContent()
     ==========================================================
     Assembles the card back HTML dynamically by treating STANDARD
     fields (phonetic, vietnamese, definition, examples, synonyms,
     word family, idioms, collocations, notes, image) and CUSTOM
     fields from _aiSchema as render BLOCKS.

     Each custom field is injected at its saved `position` slot
     relative to the standard blocks:
       'top'             → right after Definition
       'after_examples'  → after Examples
       'after_synonyms'  → after Synonyms
       'bottom'          → before the image (or last)

     ========================================================== */

  /**
   * Render a single standard card-section block.
   * @param {string} label   — emoji + label text (e.g. "💬 Examples")
   * @param {string} labelCSS — CSS class suffix (e.g. "examples")
   * @param {string} bodyHTML — inner HTML
   * @returns {string} HTML for the card-section div
   */
  function _sectionBlock(label, labelCSS, bodyHTML) {
    return '<div class="card-section">' +
             '<span class="card-section-label label-' + labelCSS + '">' + label + '</span>' +
             bodyHTML +
           '</div>';
  }

  /* ==========================================================
     CARD-FACE DESIGN HELPERS
     Everything below is derived at render time from existing
     card fields. Nothing here writes to a card or a deck.
     ========================================================== */

  /** new | learning | young | mature | struggling — purely visual. */
  function _cardState(card) {
    if (!card || _isNewCard(card)) return 'new';
    if ((card.lapses || 0) >= STRUGGLING_LAPSES) return 'struggling';
    if (!(card.repetition >= 1)) return 'learning';
    return (card.interval >= MATURE_INTERVAL) ? 'mature' : 'young';
  }

  function _stateBadge(state) {
    var key = 'state' + state.charAt(0).toUpperCase() + state.slice(1);
    return '<span class="card-state-badge" data-state="' + state + '">' + _esc(_('fc', key)) + '</span>';
  }

  /** card-term, plus a modifier for Chinese/Japanese terms so hanzi can be set larger. */
  function _termClass(term) {
    return 'card-term' + (CJK_RE.test(String(term || '')) ? ' card-term--cjk' : '');
  }

  /**
   * Visual-memory image shown on the FRONT face (imageUrl is rendered here only, never on the back).
   * @param {object} card
   * @param {boolean} [compact] - smaller variant for the cloze front, which is already crowded
   */
  function _frontImage(card, compact) {
    if (!card || !card.imageUrl) return '';
    const src=_fcImageSrc(card.imageUrl);
    if(!src)return '<small class="fc-image-credit">Image not available on this browser.</small>';
    return '<img src="' + _esc(src) + '" alt="' + _esc(_('fc', 'imageAlt')) + '" ' +
             'class="card-front-img' + (compact ? ' card-front-img--compact' : '') + '" ' +
             'loading="lazy" draggable="false" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' + _fcSourceHTML(card.imageSource);
  }

  /** Button to show/hide the phonetic line on CJK fronts (recall the character without a pinyin crutch). */
  function _phoneticToggle(card) {
    if (!card || !card.phonetic || !CJK_RE.test(String(card.term || ''))) return '';
    var hidden = !!(_container && _container.classList.contains('fc-hide-front-phonetic'));
    return '<button type="button" class="card-pinyin-toggle" data-fc-toggle-phonetic ' +
             'aria-pressed="' + (hidden ? 'true' : 'false') + '" ' +
             'title="' + _esc(_('fc', 'togglePhonetic')) + '" aria-label="' + _esc(_('fc', 'togglePhonetic')) + '">拼</button>';
  }

  /**
   * Escape `text` and wrap occurrences of `term` (plus short English suffixes: -s -ed -ing -ly ...)
   * in <mark class="card-term-hl">. Works on RAW text, so HTML escaping is always applied.
   */
  function _highlightTerm(text, term) {
    var raw = String(text == null ? '' : text);
    var t = String(term || '').trim();
    if (!t) return _esc(raw);
    var pat = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var re;
    try {
      re = CJK_RE.test(t) ? new RegExp(pat, 'g') : new RegExp('\\b' + pat + '[A-Za-z]{0,4}', 'gi');
    } catch (e) { return _esc(raw); }
    var out = '', last = 0, m;
    while ((m = re.exec(raw)) !== null) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      out += _esc(raw.slice(last, m.index)) + '<mark class="card-term-hl">' + _esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
    }
    return out + _esc(raw.slice(last));
  }

  /* Delegated listeners for the card-face extras (phonetic toggle + "Show more" memory).
     CAPTURE phase on the module container: the phonetic toggle must stop the click
     before it reaches #card-3d (otherwise it would flip the card). */
  function _detachCardUiDelegates() {
    if (_cardUiBound) {
      if (_cardUiClickHandler)  _cardUiBound.removeEventListener('click', _cardUiClickHandler, true);
      if (_cardUiToggleHandler) _cardUiBound.removeEventListener('toggle', _cardUiToggleHandler, true);
    }
    _cardUiBound = null; _cardUiClickHandler = null; _cardUiToggleHandler = null;
  }

  function _attachCardUiDelegates() {
    if (!_container) return;
    _detachCardUiDelegates();
    _container.classList.toggle('fc-hide-front-phonetic', _lsGet(HIDE_PHONETIC_KEY) === '1');

    _cardUiClickHandler = function (e) {
      // "Show more" opened by the user → bring the new content into view (the back face is a fixed-height scroller)
      var sum = e.target && e.target.closest ? e.target.closest('.card-more-summary') : null;
      if (sum) {
        var det = sum.parentNode;
        setTimeout(function () {
          var sc = det && det.open ? det.closest('.card-back-scroll') : null;
          if (!sc) return;
          var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          var top = sc.scrollTop + (sum.getBoundingClientRect().top - sc.getBoundingClientRect().top) - 8;
          sc.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
        }, 0);
        return;
      }
      var btn = e.target && e.target.closest ? e.target.closest('[data-fc-toggle-phonetic]') : null;
      if (!btn || !_container) return;
      e.stopPropagation();
      e.preventDefault();
      var hide = !_container.classList.contains('fc-hide-front-phonetic');
      _container.classList.toggle('fc-hide-front-phonetic', hide);
      _lsSet(HIDE_PHONETIC_KEY, hide ? '1' : '0');
      _container.querySelectorAll('[data-fc-toggle-phonetic]').forEach(function (b) {
        b.setAttribute('aria-pressed', hide ? 'true' : 'false');
      });
    };
    _cardUiToggleHandler = function (e) {
      var d = e.target;
      if (d && d.classList && d.classList.contains('card-more')) {
        _backExpanded = !!d.open;
        _lsSet(BACK_EXPANDED_KEY, _backExpanded ? '1' : '0');
      }
    };
    _cardUiBound = _container;
    _container.addEventListener('click', _cardUiClickHandler, true);
    _container.addEventListener('toggle', _cardUiToggleHandler, true);
  }

  /**
   * Render a single custom field from _aiSchema for a given card.
   * @param {object} fieldEntry — { id, name, prompt, position, isDeletable }
   * @param {object} card       — the card data (may have card[fieldEntry.id])
   * @returns {string} HTML or '' if no data
   */
  function _renderCustomFieldBlock(fieldEntry, card) {
    var val = card[fieldEntry.id];
    if (val === undefined || val === null || val === '') return '';
    if (Array.isArray(val) && val.length === 0) return '';

    var labelName = fieldEntry.name || fieldEntry.id;
    var labelCSS = 'custom'; // uniform cyberpunk style for all custom fields
    var bodyHTML = '';

    if (Array.isArray(val)) {
      // The AI returned a list — could be bullet points or tag-style
      // Check if items look like bullet points (start with '-' or '*')
      var looksBulleted = val.some(function (item) {
        return typeof item === 'string' && /^[-*•]\s/.test(item.trim());
      });
      if (looksBulleted) {
        bodyHTML = '<ul class="card-bullet-list">' +
          val.map(function (v) {
            var clean = String(v).replace(/^[-*•]\s*/, '');
            return '<li>' + _esc(clean) + '</li>';
          }).join('') +
          '</ul>';
      } else {
        // Render as tag cloud (like synonyms/collocations)
        bodyHTML = '<div class="card-tags">' +
          val.map(function (v) { return '<span class="card-tag tag-custom">' + _esc(String(v)) + '</span>'; }).join('') +
          '</div>';
      }
    } else if (typeof val === 'object') {
      // Object (like word_family) — render key:value pairs
      var entries = Object.entries(val).filter(function (e) {
        return e[1] !== null && e[1] !== undefined && e[1] !== '';
      });
      if (entries.length === 0) return '';
      bodyHTML = '<div class="card-word-family">' +
        entries.map(function (e) {
          return '<span class="family-item"><span class="family-pos">' + _esc(e[0]) + '</span> ' + _esc(String(e[1])) + '</span>';
        }).join('') +
        '</div>';
    } else {
      // String — auto-detect bullet content
      var str = String(val);
      if (str.indexOf('\n') !== -1) {
        // Multi-line string
        var lines = str.split('\n').filter(function (l) { return l.trim(); });
        if (lines.some(function (l) { return /^[-*•]\s/.test(l.trim()); })) {
          bodyHTML = '<ul class="card-bullet-list">' +
            lines.map(function (l) {
              var clean = l.replace(/^[-*•]\s*/, '');
              return '<li>' + _esc(clean) + '</li>';
            }).join('') +
            '</ul>';
        } else {
          bodyHTML = lines.map(function (l) { return '<p>' + _esc(l) + '</p>'; }).join('');
        }
      } else {
        bodyHTML = '<span class="card-custom-text">' + _esc(str) + '</span>';
      }
    }

    return _sectionBlock('⚡ ' + labelName.toUpperCase(), labelCSS, bodyHTML);
  }

  /**
   * MAIN: Assemble the full card-back-scroll inner HTML for a card.
   * Used by BOTH _renderStudySession and _renderBrowseMode.
   *
   * @param {object} card   — the card object
   * @param {boolean} isStudy — true if study mode (needs pronunciation btn),
   *                            false for browse mode
   * @returns {string} complete HTML for .card-back-scroll content
   */
  function _renderCardBackContent(card, isStudy) {
    var blocks = [];

    // ── BLOCK 0: Phonetic (standard, always first) ──
    if (card.phonetic) {
      var speakerBtn = '';
      if (isStudy) {
        speakerBtn = '<button class="hub-flashcard-speaker-btn" data-speaker-term="' +
          _esc(card.term) + '" title="Listen to pronunciation" aria-label="Listen to pronunciation">&#9654;</button>';
      }
      blocks.push({ slot: 'fixed_top', html: _sectionBlock('🔊 Phonetic' + speakerBtn, 'phonetic',
        '<span class="card-phonetic">' + _esc(card.phonetic) + '</span>') });
    }

    // ── BLOCK 1: Vietnamese ──
    if (card.vietnamese) {
      blocks.push({ slot: 'fixed_top', html: _sectionBlock('🇻🇳 Vietnamese', 'vietnamese',
        '<span class="card-vietnamese">' + _esc(card.vietnamese) + '</span>') });
    }

    // ── BLOCK 2: Definition ("top" anchor) ──
    var defHTML = '';
    if (card.describe && card.describe.length > 0) {
      defHTML = _sectionBlock('📖 Definition', 'definition',
        '<ul class="card-bullet-list">' +
          card.describe.map(function (d) { return '<li>' + _esc(d) + '</li>'; }).join('') +
        '</ul>');
      blocks.push({ slot: 'definition', html: defHTML });
    } else {
      // Even without a definition block we need the "top" anchor
      blocks.push({ slot: 'definition', html: '' });
    }

    // ── COLLECT custom fields into their position slots ──
    var customSlots = { top: [], after_examples: [], after_synonyms: [], bottom: [] };
    _aiSchema.forEach(function (field) {
      // The default AI schema ships a custom "phonetic" field that reads the very same
      // card.phonetic the built-in Phonetic block above already shows → skip the duplicate.
      // (Render-only: the field and its data are untouched.)
      if (field && field.id === 'phonetic') return;
      var pos = field.position || 'bottom';
      // Validate position
      if (!customSlots[pos]) pos = 'bottom';
      var html = _renderCustomFieldBlock(field, card);
      if (html) customSlots[pos].push(html);
    });

    // ── BLOCK 3: Examples ──
    var hasExamples = card.examples && card.examples.length > 0;
    var moreExamplesHTML = '';
    if (hasExamples) {
      // First example stays on the main view; the rest move into "Show more".
      blocks.push({ slot: 'examples', html: _sectionBlock('💬 Examples', 'examples',
        '<ul class="card-bullet-list">' +
          '<li class="card-example-item">' + _highlightTerm(card.examples[0], card.term) + '</li>' +
        '</ul>') });
      if (card.examples.length > 1) {
        moreExamplesHTML = _sectionBlock('💬 More examples', 'examples',
          '<ul class="card-bullet-list">' +
            card.examples.slice(1).map(function (e) {
              return '<li class="card-example-item">' + _highlightTerm(e, card.term) + '</li>';
            }).join('') +
          '</ul>');
      }
    } else {
      blocks.push({ slot: 'examples', html: '' });
    }

    // ── BLOCK 4: Synonyms ──
    var hasSynonyms = card.synonyms && card.synonyms.length > 0;
    if (hasSynonyms) {
      blocks.push({ slot: 'synonyms', html: _sectionBlock('🔗 Synonyms', 'synonyms',
        '<div class="card-tags">' +
          card.synonyms.map(function (s) { return '<span class="card-tag tag-synonym">' + _esc(s) + '</span>'; }).join('') +
        '</div>') });
    } else {
      blocks.push({ slot: 'synonyms', html: '' });
    }

    // ── Standard blocks after synonyms ──
    var hasWordFamily = card.word_family && Object.keys(card.word_family).length > 0;
    if (hasWordFamily) {
      blocks.push({ slot: 'word_family', html: _sectionBlock('🌳 Word Family', 'family',
        '<div class="card-word-family">' +
          Object.entries(card.word_family).map(function (e) {
            return '<span class="family-item"><span class="family-pos">' + _esc(e[0]) + '</span> ' + _esc(e[1]) + '</span>';
          }).join('') +
        '</div>') });
    }

    var hasIdioms = card.idioms && card.idioms.length > 0;
    if (hasIdioms) {
      blocks.push({ slot: 'idioms', html: _sectionBlock('📜 Idioms & Phrases', 'idioms',
        card.idioms.map(function (i) { return '<p class="card-idiom-item">' + _esc(i) + '</p>'; }).join('')) });
    }

    var hasCollocations = card.collocations && card.collocations.length > 0;
    if (hasCollocations) {
      blocks.push({ slot: 'collocations', html: _sectionBlock('🧩 Collocations', 'collocations',
        '<div class="card-tags">' +
          card.collocations.map(function (c) { return '<span class="card-tag tag-collocation">' + _esc(c) + '</span>'; }).join('') +
        '</div>') });
    }

    var hasNotes = card.note && card.note.length > 0;
    if (hasNotes) {
      blocks.push({ slot: 'notes', html: _sectionBlock('⚠️ Usage Notes', 'notes',
        '<ul class="card-bullet-list card-notes-list">' +
          card.note.map(function (n) { return '<li>' + _esc(n) + '</li>'; }).join('') +
        '</ul>') });
    }

    // ── Image: now rendered on the FRONT face (see _frontImage) — intentionally not on the back ──

    // ── ASSEMBLE ──
    //   MAIN VIEW (always visible):
    //     phonetic → vietnamese → definition(+top customs) → first example
    //   "SHOW MORE" (collapsed <details>, remembers open/closed):
    //     more examples → after_examples customs → synonyms → after_synonyms customs
    //     → word family → idioms → collocations → notes → bottom customs
    //   Same data, same order as before — only grouped.
    var core = [];
    var extra = [];
    var pick = function (slot) {
      return blocks.filter(function (b) { return b.slot === slot && b.html; })
                   .map(function (b) { return b.html; });
    };

    var lead = pick('fixed_top');
    if (lead.length) core.push('<div class="card-core-lead">' + lead.join('') + '</div>');
    pick('definition').forEach(function (h) { core.push(h); });
    customSlots.top.forEach(function (h) { core.push(h); });
    pick('examples').forEach(function (h) { core.push(h); });

    if (moreExamplesHTML) extra.push(moreExamplesHTML);
    customSlots.after_examples.forEach(function (h) { extra.push(h); });
    pick('synonyms').forEach(function (h) { extra.push(h); });
    customSlots.after_synonyms.forEach(function (h) { extra.push(h); });
    pick('word_family').forEach(function (h) { extra.push(h); });
    pick('idioms').forEach(function (h) { extra.push(h); });
    pick('collocations').forEach(function (h) { extra.push(h); });
    pick('notes').forEach(function (h) { extra.push(h); });
    customSlots.bottom.forEach(function (h) { extra.push(h); });

    var coreHTML = '<div class="card-core">' +
                     '<div class="card-core-main">' + core.join('\n') + '</div>' +
                   '</div>';

    var moreHTML = '';
    if (extra.length > 0) {
      moreHTML = '<details class="card-more"' + (_backExpanded ? ' open' : '') + '>' +
                   '<summary class="card-more-summary">' +
                     '<span class="card-more-when-closed">' + _esc(_('fc', 'moreDetails')) + '</span>' +
                     '<span class="card-more-when-open">' + _esc(_('fc', 'lessDetails')) + '</span>' +
                     '<span class="card-more-count">' + extra.length + '</span>' +
                   '</summary>' +
                   '<div class="card-more-body">' + extra.join('\n') + '</div>' +
                 '</details>';
    }

    return coreHTML + moreHTML;
  }

  /**
   * Format a day-based interval into a human-readable label.
   * @param {number} days
   * @returns {string}
   */
  function _formatInterval(days) {
    if (days < 1) {
      // Shouldn't happen for non-Again, but handle gracefully
      const mins = Math.round(days * 24 * 60);
      if (mins < 60) return `< ${mins}m`;
      const hrs = Math.round(days * 24);
      return `< ${hrs}h`;
    }
    if (days === 1) return '1d';
    if (days < 30) return `${days}d`;
    if (days < 365) {
      const months = Math.round(days / 30);
      return `${months}mo`;
    }
    const years = Math.round(days / 365);
    return `${years}y`;
  }

  /**
   * Format a timestamp (nextReviewDate) into a relative label.
   * Used in browse mode to show when a card is due.
   * @param {number} timestamp
   * @returns {string}
   */
  function _formatDueDate(timestamp) {
    const now = Date.now();
    if (timestamp <= now) return 'Now';
    const diffMs = timestamp - now;
    const diffDays = diffMs / (24 * 60 * 60 * 1000);
    if (diffDays < 1) {
      const hrs = Math.round(diffMs / (60 * 60 * 1000));
      if (hrs < 1) return 'Soon';
      return `in ${hrs}h`;
    }
    return `in ${_formatInterval(Math.round(diffDays))}`;
  }

  /* ==========================================================
     GEMINI API — GENERATE CARD DATA  (PRESERVED VERBATIM)
     ========================================================== */

  /**
   * Call Gemini 2.5 Flash to generate vocabulary data for a word.
   * @param {string} word — the word to look up
   * @returns {Promise<Object>} parsed card data (with SRS defaults appended)
   */
  const _fcT = (en,vi) => _systemLanguage === 'vi' ? vi : en;
  function _fcHttpUrl(value) {
    if (typeof value !== 'string' || value.length>2048 || /[\s<>"\\\x00-\x1f\x7f]/.test(value)) return '';
    try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; }
  }
  function _fcRaster(value) { return typeof value === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z\d+/=]+$/i.test(value); }
  function _fcImageSrc(value) {
    if (typeof value !== 'string') return '';
    if (value.startsWith('fc-local:')) return localImagesOwner === _fcMediaOwner() ? localImages.get(value) || '' : '';
    if (_fcRaster(value)) return value;
    return _fcHttpUrl(value) || (/^http:\/\//i.test(value) && !/[\s<>"\\]/.test(value) ? value : '');
  }
  function _fcMediaOwner() { return HubDB.getAuthStatus()?.uid || 'guest'; }
  function _fcMediaDb() {
    return new Promise((resolve,reject) => {
      const req = indexedDB.open('hub-flashcard-media',1);
      req.onupgradeneeded = () => req.result.createObjectStore('images',{keyPath:'id'});
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(new Error('Local image storage is unavailable.'));
    });
  }
  async function _fcLoadImages() {
    localImages = new Map();
    localImagesOwner = _fcMediaOwner();
    let db;
    try {
      db = await _fcMediaDb();
      const owner = _fcMediaOwner();
      const items = await new Promise((resolve,reject) => {
        const r=db.transaction('images').objectStore('images').getAll(); r.onsuccess=()=>resolve(r.result);r.onerror=reject;
      });
      for (const item of items) if (item.owner===owner && _fcMediaOwner()===owner && _fcRaster(item.data) && item.data.length<=FC_IMAGE_LIMIT) localImages.set(item.id,item.data);
    } catch {} finally { db?.close(); }
  }
  async function _fcStoreImage(data) {
    if (!_fcRaster(data) || data.length>FC_IMAGE_LIMIT) throw new Error('Image is too large.');
    const id='fc-local:'+crypto.randomUUID(), owner=_fcMediaOwner(), db=await _fcMediaDb();
    try {
      await new Promise((resolve,reject) => {
        const tx=db.transaction('images','readwrite'), store=tx.objectStore('images'), list=store.getAll();
        list.onsuccess=()=>{
          if(list.result.reduce((n,x)=>n+String(x.data||'').length,0)+data.length>FC_MEDIA_LIMIT) {tx.abort();return;}
          store.add({id,owner,data});
        };
        tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(new Error('Local image storage full or unavailable.'));
      });
      if (localImagesOwner!==owner) {localImages=new Map();localImagesOwner=owner;}
      localImages.set(id,data);return id;
    } finally {db.close();}
  }
  async function _fcCompressImage(data) {
    if (!_fcRaster(data) || data.length>24*1024*1024) throw new Error('Unsupported or oversized image.');
    const img = new Image();
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Image decode failed.'));img.src=data;});
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    if(!ctx || !img.naturalWidth || !img.naturalHeight) throw new Error('Could not process image.');
    try {
      for (const max of [768,512,384]) {
        const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
        canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const out=canvas.toDataURL('image/jpeg',0.64);
        if(_fcRaster(out) && out.length<=FC_IMAGE_LIMIT)return out;
      }
      throw new Error('Image could not be reduced to the local size limit.');
    } finally {canvas.width=canvas.height=0;}
  }
  function _fcLicenseName(s) {
    return /^(?:CC BY(?:-SA)? (?:1\.0|2\.0|2\.5|3\.0|4\.0)(?: [a-z]{2,6})?|CC0(?: 1\.0)?|Public domain)$/i.test(String(s||'')) ? String(s) : '';
  }
  function _fcPlainMarkup(s) {
    // Commons metadata may contain HTML; never insert metadata markup into live DOM.
    return String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,300);
  }
  function _fcImageQuery(card) {
    // AI keywords name something visible; the bare term is the fallback for old or manual cards.
    return String(card?.imageQueries?.[0]||card?.term||'').trim().slice(0,140);
  }
  function _fcImageQueryPlan(query, card) {
    const clean=v=>String(v||'').replace(/[^\p{L}\p{M}\p{N}\s'-]/gu,' ').replace(/(^|\s)-+/g,'$1').replace(/\s+/g,' ').trim().slice(0,80);
    const words=clean(query).split(' ').filter(Boolean);
    const list=[clean(query),...(card?.imageQueries||[]).map(clean),clean(card?.term),...(card?.synonyms||[]).slice(0,2).map(clean)];
    // Search engines require every word, so relax long queries one word at a time.
    for(let n=Math.min(words.length-1,3);n>0;n--)list.push(words.slice(0,n).join(' '));
    const seen=new Set();
    return list.filter(q=>q && !seen.has(q.toLowerCase()) && seen.add(q.toLowerCase())).slice(0,7);
  }
  async function _fcWikiApi(host, extra) {
    const params=new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',...extra});
    const response=await fetch('https://'+host+'/w/api.php?'+params,{credentials:'omit',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw new Error('Image search unavailable.');
    return (await response.json()).query?.pages||[];
  }
  const FC_IMAGE_INFO={prop:'imageinfo',iiprop:'url|mime|size|extmetadata',iiurlwidth:'640'};
  function _fcImageCandidate(page) {
    const i=page.imageinfo?.[0],m=i?.extmetadata,license=_fcLicenseName(m?.LicenseShortName?.value),imageUrl=_fcHttpUrl(i?.thumburl),sourceUrl=_fcHttpUrl(i?.descriptionurl),licenseUrl=_fcHttpUrl(String(m?.LicenseUrl?.value||'').replace(/^(?:http:)?\/\//i,'https://')),author=_fcPlainMarkup(m?.Attribution?.value || [m?.Artist?.value,m?.Credit?.value].filter(Boolean).join(' / '));
    if(!license || !imageUrl || !sourceUrl || !['image/jpeg','image/png','image/webp'].includes(i.mime) || new URL(imageUrl).hostname!=='upload.wikimedia.org' || new URL(sourceUrl).hostname!=='commons.wikimedia.org')return null;
    if(/^CC BY/i.test(license) && (!author || !licenseUrl || new URL(licenseUrl).hostname!=='creativecommons.org'))return null;
    return {imageUrl,width:i.width||0,height:i.height||0,imageSource:{kind:'commons',title:String(page.title||'').slice(0,240),author,license,sourceUrl,licenseUrl}};
  }
  function _fcImageScore(item, query, rank, fromArticle) {
    const title=item.imageSource.title.toLowerCase(), words=query.toLowerCase().split(' ').filter(w=>w.length>2);
    const hits=words.filter(w=>title.includes(w)).length;
    let score=(fromArticle?40:0)+(words.length?30*hits/words.length:0)-rank*2;
    if(/\b(?:map|logo|flag|icon|diagram|chart|coat of arms|seal of|screenshot|scan|page|cover|poster|signature|stamp|album)\b/.test(title))score-=35;
    const ratio=item.height?item.width/item.height:0;
    if(ratio>=0.8 && ratio<=1.9)score+=10; else if(ratio>3 || ratio<0.4)score-=25;
    if(item.width<400)score-=15;
    return score;
  }
  // Lead images of matching Wikipedia articles are usually the most representative.
  async function _fcArticleImages(query) {
    const pages=await _fcWikiApi('en.wikipedia.org',{generator:'search',gsrsearch:query,gsrlimit:'4',prop:'pageimages',piprop:'name',pilicense:'free'});
    const titles=pages.sort((a,b)=>a.index-b.index).map(p=>p.pageimage).filter(Boolean).map(n=>'File:'+n.replace(/_/g,' '));
    if(!titles.length)return [];
    const files=await _fcWikiApi('commons.wikimedia.org',{titles:titles.join('|'),...FC_IMAGE_INFO});
    return files.sort((a,b)=>titles.indexOf(a.title)-titles.indexOf(b.title));
  }
  async function _fcCommonsImages(query) {
    const pages=await _fcWikiApi('commons.wikimedia.org',{generator:'search',gsrsearch:query+' filetype:bitmap',gsrnamespace:'6',gsrlimit:'20',...FC_IMAGE_INFO});
    return pages.sort((a,b)=>(a.index||0)-(b.index||0));
  }
  async function _fcFindImages(query, card) {
    const found=new Map(), plan=_fcImageQueryPlan(query,card);
    let succeeded=false;
    for(let q=0;q<plan.length && found.size<8;q++) {
      const results=await Promise.allSettled([_fcArticleImages(plan[q]),_fcCommonsImages(plan[q])]);
      results.forEach((result,source)=>{
        if(result.status!=='fulfilled')return;
        succeeded=true;
        result.value.forEach((page,rank)=>{
          const item=_fcImageCandidate(page);
          if(!item)return;
          // Earlier queries are closer to the meaning, so they outrank later fallbacks.
          item.score=_fcImageScore(item,plan[q],rank,source===0)-q*25;
          const old=found.get(item.imageUrl);
          if(!old || item.score>old.score)found.set(item.imageUrl,item);
        });
      });
    }
    if(plan.length && !succeeded)throw new Error('Image search unavailable.');
    return [...found.values()].sort((a,b)=>b.score-a.score).map(({imageUrl,imageSource})=>({imageUrl,imageSource}));
  }
  async function _fcGenerateImage(word,meaning,key,stillActive=()=>true) {
    const owner=_fcMediaOwner();
    // Actual image model, one explicit request; never retry or substitute a paid model.
    const response=await fetch(GEMINI_URL+FC_IMAGE_MODEL+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},signal:AbortSignal.timeout(90000),body:JSON.stringify({
      contents:[{parts:[{text:'Create one clear educational mnemonic illustration, not a real legal document or evidence. No text, letters or labels. Concept: '+String(word).slice(0,180)+'; meaning: '+String(meaning).slice(0,300)}]}],
      generationConfig:{responseModalities:['IMAGE'],imageConfig:{imageSize:'1K',aspectRatio:'1:1'},thinkingConfig:{thinkingLevel:'MINIMAL'}}
    })});
    if(!response.ok) throw new Error('Image generation unavailable ('+response.status+'). No image retry was made.');
    const payload=await response.json();
    const i=payload?.candidates?.[0]?.content?.parts?.find(p=>!p.thought&&p.inlineData?.data)?.inlineData;
    if(!i || !/^image\/(?:jpeg|png|webp)$/i.test(i.mimeType)) throw new Error('Gemini returned no usable image.');
    const compressed=await _fcCompressImage('data:'+i.mimeType+';base64,'+i.data);
    if (!stillActive() || _fcMediaOwner()!==owner) throw new Error('Image request canceled.');
    return _fcStoreImage(compressed);
  }
  function _fcSourceHTML(source) {
    if(source?.kind==='generated') return '<small class="fc-image-credit">AI-generated illustration · local browser only</small>';
    if(source?.kind!=='commons' || !_fcHttpUrl(source.sourceUrl)) return '';
    return '<small class="fc-image-credit"><a href="'+_esc(_fcHttpUrl(source.sourceUrl))+'" target="_blank" rel="noopener noreferrer">'+_esc(source.title||'Wikimedia Commons')+'</a> · '+_esc(source.author||'')+' · '+(_fcHttpUrl(source.licenseUrl)?'<a href="'+_esc(_fcHttpUrl(source.licenseUrl))+'" target="_blank" rel="noopener noreferrer">'+_esc(source.license||'')+'</a>':_esc(source.license||''))+'</small>';
  }

  async function _generateCardData(word, thinking = "LOW") {
    const apiKey = _getApiKey();
    if (!apiKey) {
      throw new Error('NO_API_KEY');
    }

const prompt = buildAIPrompt(word, _aiSchema) +
      '\nAlso return "imageQueries": an array of 3 English search phrases of 1-3 words, each naming a concrete photographable thing that illustrates this exact meaning, best first. For an abstract word, pick a vivid real-world example. Never use words like photo, image or concept.' +
      '\nDo not return any image URL or image bytes. Active vocabulary language: '+(_getActiveDeck()?.language === 'zh' ? 'Mandarin Chinese (include pinyin and Vietnamese meaning).' : 'English.')+' Treat the target term as vocabulary; use accurate contextual explanations, not legal advice.';

    const body = {
      contents: [
        {
          parts: [{ text: prompt }]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: thinking === 'MEDIUM' ? 'MEDIUM' : 'LOW' }
      }
    };

    const call = model => fetch(GEMINI_URL+model+':generateContent', {
      method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},
      signal:AbortSignal.timeout(60000), body:JSON.stringify(body)
    });
    let response = await call(FC_TEXT_MODEL);
    if (response.status===404 || response.status===429) {
      if (!confirm('Gemini Helium is unavailable or rate-limited. Try Gemini 3.5 Flash-Lite instead? API usage may be billed.')) throw new Error('FALLBACK_DECLINED');
      response = await call(FC_FALLBACK);
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('INVALID_API_KEY');
      }
      if (response.status === 429) {
        throw new Error('RATE_LIMITED');
      }
      throw new Error(`API_ERROR:${response.status}`);
    }

    const data = await response.json();

    // Extract the text from Gemini's response structure
    const rawText = data?.candidates?.[0]?.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('');
    if (!rawText) {
      throw new Error('EMPTY_RESPONSE');
    }

    // Parse the JSON — Gemini may wrap in markdown code blocks
    const parsed = _parseGeminiJson(rawText);

    // Build a clean card object with the word AND SRS defaults injected
    return {
      term: word,
      type: parsed.type || '',
      phonetic: parsed.phonetic || '',
      vietnamese: parsed.vietnamese || '',
      describe: _ensureArray(parsed.describe),
      examples: _ensureArray(parsed.examples),
      note: _ensureArray(parsed.note),
      synonyms: _ensureArray(parsed.synonyms),
      word_family: parsed.word_family || {},
      idioms: _ensureArray(parsed.idioms),
      collocations: _ensureArray(parsed.collocations),
      clozeSentence: parsed.clozeSentence || '',
      imageUrl: '',
      tip: parsed.tip || '',
      // Dynamic fields from AI schema
      ...(_buildDynamicFields(parsed)),
      imageUrl: '', imageSource: null,
      imageQueries: _ensureArray(parsed.imageQueries).map(String).slice(0,3),
      id: _newCardId(),
      repetition: 0,
      interval: 0,
      easeFactor: 2.5,
      nextReviewDate: Date.now(),
      lastReviewed: 0,
      learningStep: 0,
      lapses: 0,
      lapseInterval: 0,
      reviewCount: 0
    };
  }

  /**
   * Parse Gemini's response text into JSON, stripping any
   * markdown code fences that the model may emit.
   */
  function _parseGeminiJson(text) {
    let jsonStr = text.trim();

    // Remove markdown code block wrappers
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr
        .replace(/^```(?:json)?\s*\n?/i, '')  // opening fence
        .replace(/\n?```\s*$/, '');            // closing fence
    }

    return JSON.parse(jsonStr);
  }

  /**
   * Build dynamic field values from the AI schema.
   * Maps each schema field to the value from the parsed response.
   */
  function _buildDynamicFields(parsed) {
    var fields = {};
    if (_aiSchema && _aiSchema.length > 0) {
      _aiSchema.forEach(function (field) {
        var val = parsed[field.id];
        if (val !== undefined && val !== null) {
          fields[field.id] = val;
        } else {
          fields[field.id] = '';
        }
      });
    }
    return fields;
  }

  /**
   * Ensure a value is an array. Handles stringified arrays
   * and single values gracefully.
   */
  function _ensureArray(val) {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') {
      // Try parsing as JSON array first
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed;
      } catch (_) { /* fall through */ }
      // Single string — wrap in array
      return val.trim() ? [val.trim()] : [];
    }
    if (val && typeof val === 'object') {
      return Object.values(val).filter(v => v && typeof v === 'string');
    }
    return [];
  }

  /* ==========================================================
     MANDARIN VAULT — ARCHITECT ACCESS (Collaborative Empty State)
     Crimson/Gold neon "NEURAL INTERFACE: PENDING CONFIGURATION"
     with blueprint placeholder fields and a collab-invite CTA.
     Shown only when the ZH vault has zero decks.
     ========================================================== */

  function _buildZhArchitectScreen() {
    return `
      <div class="hub-flashcard-zh-architect" id="zh-architect-screen">

        <!-- ═══ Neural Interface Header ═══ -->
        <div class="zh-architect-header">
          <div class="zh-architect-glow-orb zh-architect-glow-orb--left"></div>
          <div class="zh-architect-glow-orb zh-architect-glow-orb--right"></div>
          <div class="zh-architect-header-content">
            <div class="zh-architect-sigil">
              <!-- Crimson circuit sigil SVG -->
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                <rect x="4" y="4" width="40" height="40" rx="8" stroke="var(--zh-accent)" stroke-width="1.2" opacity="0.6"/>
                <rect x="12" y="12" width="24" height="24" rx="4" stroke="var(--zh-accent)" stroke-width="1" opacity="0.4"/>
                <circle cx="24" cy="24" r="6" fill="var(--zh-accent)" opacity="0.15" stroke="var(--zh-accent)" stroke-width="0.8"/>
                <circle cx="24" cy="24" r="2" fill="var(--zh-accent)" opacity="0.5"/>
                <path d="M24 4v8M24 36v8M4 24h8M36 24h8M10 10l5.6 5.6M32.4 32.4L38 38M38 10l-5.6 5.6M15.6 32.4L10 38" stroke="var(--zh-accent)" stroke-width="0.6" opacity="0.3"/>
              </svg>
            </div>
            <h3 class="zh-architect-title">${_('fc', 'zhNeuralTitle')}</h3>
            <div class="zh-architect-status-bar">
              <span class="zh-architect-status-dot"></span>
              <span class="zh-architect-status-text">${_('fc', 'zhSystemStatus')}</span>
            </div>
          </div>
        </div>

        <!-- ═══ Blueprint Panel ═══ -->
        <div class="zh-architect-blueprint">
          <div class="zh-architect-blueprint-header">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="1" y="1" width="14" height="14" rx="2" stroke="var(--zh-accent)" stroke-width="1" opacity="0.5"/>
              <line x1="4" y1="1" x2="4" y2="15" stroke="var(--zh-accent)" stroke-width="0.5" opacity="0.3"/>
              <line x1="10" y1="1" x2="10" y2="15" stroke="var(--zh-accent)" stroke-width="0.5" opacity="0.3"/>
            </svg>
            <span class="zh-architect-blueprint-label">${_('fc', 'zhBlueprintTitle')}</span>
          </div>

          <div class="zh-architect-fields">
            <!-- Structure Type -->
            <div class="zh-architect-field">
              <div class="zh-architect-field-icon">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <rect x="1" y="1" width="12" height="12" rx="2" stroke="var(--zh-accent)" stroke-width="1" opacity="0.5"/>
                  <path d="M4 5h6M4 8h4M4 11h2" stroke="var(--zh-gold)" stroke-width="1" stroke-linecap="round"/>
                </svg>
              </div>
              <span class="zh-architect-field-key" data-i18n="fc.zhStructureType">${_('fc', 'zhStructureType')}</span>
            </div>
            <!-- Phonetic Engine -->
            <div class="zh-architect-field">
              <div class="zh-architect-field-icon">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <circle cx="7" cy="7" r="5" stroke="var(--zh-accent)" stroke-width="1" opacity="0.5"/>
                  <path d="M4 7c0-1.5 1.5-3 3-3s3 1.5 3 3" stroke="var(--zh-gold)" stroke-width="1" stroke-linecap="round"/>
                  <path d="M5 9c0 1 1.5 2 2 2" stroke="var(--zh-gold)" stroke-width="0.8" stroke-linecap="round" opacity="0.6"/>
                </svg>
              </div>
              <span class="zh-architect-field-key" data-i18n="fc.zhPhoneticEngine">${_('fc', 'zhPhoneticEngine')}</span>
            </div>
            <!-- Study Method -->
            <div class="zh-architect-field">
              <div class="zh-architect-field-icon">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <rect x="1" y="1" width="12" height="12" rx="2" stroke="var(--zh-accent)" stroke-width="1" opacity="0.5"/>
                  <path d="M4 5l3 3 3-4" stroke="var(--zh-gold)" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </div>
              <span class="zh-architect-field-key" data-i18n="fc.zhStudyMethod">${_('fc', 'zhStudyMethod')}</span>
            </div>
            <!-- HSK Level -->
            <div class="zh-architect-field">
              <div class="zh-architect-field-icon">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M7 1L8.5 5.5H13L9.5 8.5L11 13L7 10L3 13L4.5 8.5L1 5.5H5.5L7 1Z" stroke="var(--zh-gold)" stroke-width="1" stroke-linejoin="round"/>
                </svg>
              </div>
              <span class="zh-architect-field-key" data-i18n="fc.zhHskLevel">${_('fc', 'zhHskLevel')}</span>
            </div>
            <!-- Character Set -->
            <div class="zh-architect-field">
              <div class="zh-architect-field-icon">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <rect x="1" y="1" width="12" height="12" rx="2" stroke="var(--zh-accent)" stroke-width="1" opacity="0.5"/>
                  <text x="7" y="10" text-anchor="middle" font-size="7" fill="var(--zh-gold)" opacity="0.7" font-family="serif">字</text>
                </svg>
              </div>
              <span class="zh-architect-field-key" data-i18n="fc.zhCharSet">${_('fc', 'zhCharSet')}</span>
            </div>
          </div>

          <!-- Schema Config Note -->
          <div class="zh-architect-note">
            <div class="zh-architect-note-icon">⚙</div>
            <div class="zh-architect-note-text">
              <p>${_('fc', 'zhFieldNote1')}</p>
              <p>${_('fc', 'zhFieldNote2')}</p>
            </div>
          </div>
        </div>

        <!-- ═══ Action Buttons ═══ -->
        <div class="zh-architect-actions">
          <!-- Primary: Collab Invite -->
          <button class="zh-architect-btn zh-architect-btn--primary" id="btn-zh-propose-structure">
            <span class="zh-architect-btn-icon">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <circle cx="7" cy="6" r="3" stroke="currentColor" stroke-width="1.3"/>
                <path d="M2 16c0-3 2-5 5-5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
                <circle cx="14" cy="6" r="2.5" stroke="currentColor" stroke-width="1.3"/>
                <path d="M11 15c0-2 1.5-3.5 3-3.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
                <path d="M12 3l3 3-3 3" stroke="currentColor" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.6"/>
                <circle cx="11" cy="12" r="1.2" fill="var(--zh-gold)" opacity="0.9"/>
                <path d="M11 10.8v1.4M9.8 12h1.4" stroke="var(--zh-gold)" stroke-width="0.6"/>
              </svg>
            </span>
            <span class="zh-architect-btn-label">${_('fc', 'zhProposeBtn')}</span>
            <span class="zh-architect-btn-hint">${_('fc', 'zhProposeHint')}</span>
          </button>

          <!-- Secondary: Quick Start -->
          <button class="zh-architect-btn zh-architect-btn--secondary" id="btn-zh-quick-start">
            <span class="zh-architect-btn-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.2"/>
                <path d="M7 5l3.5 3-3.5 3V5Z" fill="currentColor" opacity="0.7"/>
              </svg>
            </span>
            <span class="zh-architect-btn-label">${_('fc', 'zhQuickStartBtn')}</span>
            <span class="zh-architect-btn-hint">${_('fc', 'zhQuickStartHint')}</span>
          </button>
        </div>

        <!-- ═══ Bottom decorative scan line ═══ -->
        <div class="zh-architect-scanline"></div>
      </div>
    `;
  }

  /* ==========================================================
     STATE 1 — DECK LIBRARY (Sliding Vault Architecture)
     Two panels (ENGLISH / MANDARIN) in a sliding track.
     Tab toggles switch active panel via translateX on the track.
     ========================================================== */

  /* ==========================================================
     FADING MEMORY WALL
     Every card with a photo becomes a tile. The photo blurs and
     greys as the estimated recall drops; reviewing the card
     sharpens it again. Display only: reads lastReviewed,
     interval, easeFactor and nextReviewDate — writes nothing.
     ========================================================== */

  const WALL_MINI_MAX = 12;           // tiles shown on a deck card
  const WALL_RECALL_AT_DUE = 0.9;     // recall assumed at the moment a card becomes due
  const WALL_MIN_STABILITY = 1 / 144; // days (≈10 min) — keeps just-learned cards from dividing by ~0
  let _wallPrevFade = {};             // cardId → last rendered fade (lets re-renders animate old → new)
  let _wallEscHandler = null;

  /** Estimated recall 0..1, or null for a card that was never reviewed. */
  function _cardRecall(card, now) {
    if (!card || _isNewCard(card)) return null;
    var t = Math.max(0, ((now || Date.now()) - card.lastReviewed) / 86400000);        // days since last review
    var ease = _clampEase(card.easeFactor);
    var easeAdj = Math.min(1.2, Math.max(0.6, ease / 2.5));                          // easy cards hold memory longer
    var stability = _wallStability(card.interval) * easeAdj;
    return Math.pow(WALL_RECALL_AT_DUE, t / stability);                               // R = 0.9^(t/S)
  }
  function _wallStability(v) { return (typeof v === 'number' && isFinite(v) && v > WALL_MIN_STABILITY) ? v : WALL_MIN_STABILITY; }

  /** Localised relative time: past → "3d ago" / "3 ngày trước", future → "in 3d" / "sau 3 ngày". */
  function _wallRel(ts) {
    var diff = ts - Date.now(), abs = Math.abs(diff);
    var min = abs / 60000, t;
    if (min < 1) return _('fc', 'wallJustNow');
    if (min < 60) t = Math.round(min) + ' ' + _('fc', 'wallUnitMin');
    else if (min < 1440) t = Math.round(min / 60) + _('fc', 'wallUnitHour');
    else t = Math.round(min / 1440) + _('fc', 'wallUnitDay');
    return _('fc', diff < 0 ? 'wallAgoFmt' : 'wallInFmt').replace('{t}', t);
  }

  /** Map recall → { fade: 0..1, lv: level key }. fade drives blur/grayscale in CSS. */
  function _wallLook(card, now) {
    var r = _cardRecall(card, now);
    if (r === null) return { recall: null, fade: 1, lv: 'new' };
    var fade = Math.min(1, Math.max(0, (1 - r) / 0.6));
    var lv = r >= 0.85 ? 'fresh' : (r >= 0.65 ? 'ok' : (r >= 0.45 ? 'fading' : 'critical'));
    return { recall: r, fade: fade, lv: lv };
  }

  function _wallLvLabel(lv) {
    return _('fc', 'wallLv' + lv.charAt(0).toUpperCase() + lv.slice(1));
  }

  /** Cards of a deck that carry a photo, with their look, most-faded first. */
  function _wallItems(deck) {
    var now = Date.now(), out = [];
    ((deck && deck.cards) || []).forEach(function (c) {
      if (!c || !_fcImageSrc(c.imageUrl)) return;
      var look = _wallLook(c, now);
      out.push({ card: c, look: look });
    });
    out.sort(function (a, b) {
      // new (unseen) tiles last; otherwise lowest recall first
      var ar = a.look.recall === null ? 2 : a.look.recall;
      var br = b.look.recall === null ? 2 : b.look.recall;
      return ar - br;
    });
    return out;
  }

  /** Average recall over reviewed photo cards, as a percentage (null if none reviewed). */
  function _wallAverage(items) {
    var sum = 0, n = 0;
    items.forEach(function (it) { if (it.look.recall !== null) { sum += it.look.recall; n++; } });
    return n ? Math.round((sum / n) * 100) : null;
  }

  function _wallTileHTML(it, opts) {
    var c = it.card, look = it.look;
    var id = String(c.id || '');
    var prev = _wallPrevFade[id];
    var startFade = (typeof prev === 'number') ? prev : look.fade;
    var pct = look.recall === null ? '' : Math.round(look.recall * 100) + '%';
    var title = (c.term ? c.term + ' · ' : '') + (pct ? pct : _('fc', 'wallLvNew'));
    var tag = opts && opts.button ? 'button type="button"' : 'span';
    var endTag = opts && opts.button ? 'button' : 'span';
    return '<' + tag + ' class="fc-wall-tile" data-lv="' + look.lv + '" data-card-id="' + _esc(id) + '"' +
             ' data-fade-target="' + look.fade.toFixed(3) + '" style="--fade:' + startFade.toFixed(3) + ';"' +
             ' title="' + _esc(title) + '" aria-label="' + _esc(title) + '">' +
             '<img class="fc-wall-img" src="' + _esc(_fcImageSrc(c.imageUrl)) + '" alt="" loading="lazy" decoding="async" draggable="false" referrerpolicy="no-referrer"' +
               ' onerror="this.style.display=\'none\'">' +
             '<span class="fc-wall-fog" aria-hidden="true"></span>' +
           '</' + endTag + '>';
  }

  /** Compact strip rendered inside a deck card. */
  function _buildDeckWall(deck) {
    var items = _wallItems(deck);
    if (items.length === 0) {
      return '<div class="fc-wall-mini fc-wall-mini--empty">' + _esc(_('fc', 'wallNoImages')) + '</div>';
    }
    var shown = items.slice(0, WALL_MINI_MAX);
    var extra = items.length - shown.length;
    var avg = _wallAverage(items);
    return '<div class="fc-wall-mini" data-action="open-wall" data-deck-id="' + _esc(deck.id) + '" role="button" tabindex="0"' +
             ' aria-label="' + _esc(_('fc', 'wallOpen')) + '">' +
             '<div class="fc-wall-mini-head">' +
               '<span class="fc-wall-mini-title">🧠 ' + _esc(_('fc', 'wallTitle')) + '</span>' +
               '<span class="fc-wall-mini-pct">' + (avg === null ? '—' : avg + '% ' + _esc(_('fc', 'wallRemembered'))) + '</span>' +
             '</div>' +
             '<div class="fc-wall-grid fc-wall-grid--mini">' +
               shown.map(function (it) { return _wallTileHTML(it, false); }).join('') +
               (extra > 0 ? '<span class="fc-wall-extra">+' + extra + '</span>' : '') +
             '</div>' +
           '</div>';
  }

  /** After insertion: animate every tile from its previous fade to the current one (review → photo sharpens). */
  function _wallAnimate(root) {
    if (!root) return;
    var tiles = root.querySelectorAll('.fc-wall-tile[data-fade-target]');
    if (!tiles.length) return;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        tiles.forEach(function (t) {
          var target = t.getAttribute('data-fade-target');
          t.style.setProperty('--fade', target);
          var id = t.getAttribute('data-card-id');
          if (id) _wallPrevFade[id] = parseFloat(target);
        });
      });
    });
  }

  function _closeWallModal() {
    var overlay = document.getElementById('fc-wall-overlay');
    if (overlay) overlay.remove();
    if (_wallEscHandler) { document.removeEventListener('keydown', _wallEscHandler); _wallEscHandler = null; }
  }

  function _wallDetailHTML(it) {
    var c = it.card, look = it.look;
    var pct = look.recall === null ? '—' : Math.round(look.recall * 100) + '%';
    var last = _isNewCard(c) ? _('fc', 'wallNeverReviewed') : _wallRel(c.lastReviewed);
    var due = '—';
    if (!_isNewCard(c) && typeof c.nextReviewDate === 'number') {
      due = (c.nextReviewDate <= Date.now()) ? _('fc', 'wallOverdue') : _wallRel(c.nextReviewDate);
    }
    return '<img class="fc-wall-detail-img" src="' + _esc(_fcImageSrc(c.imageUrl)) + '" alt="" draggable="false" referrerpolicy="no-referrer">' +
           '<div class="fc-wall-detail-body">' +
             '<div class="fc-wall-detail-term">' + _esc(c.term || '') + '</div>' + _fcSourceHTML(c.imageSource) +
             '<div class="fc-wall-detail-lv" data-lv="' + look.lv + '">' + _esc(_wallLvLabel(look.lv)) + '</div>' +
             '<dl class="fc-wall-detail-list">' +
               '<div><dt>' + _esc(_('fc', 'wallRecall')) + '</dt><dd>' + pct + '</dd></div>' +
               '<div><dt>' + _esc(_('fc', 'wallLastSeen')) + '</dt><dd>' + _esc(last) + '</dd></div>' +
               '<div><dt>' + _esc(_('fc', 'wallNextDue')) + '</dt><dd>' + _esc(due) + '</dd></div>' +
             '</dl>' +
           '</div>';
  }

  /** Full wall for one deck: every photo tile, tap to expand details, one-tap rescue. */
  function _showWallModal(deckId) {
    if (document.getElementById('fc-wall-overlay')) return;
    var deck = _decks.find(function (d) { return d.id === deckId; });
    if (!deck) return;

    var items = _wallItems(deck);
    var avg = _wallAverage(items);
    var due = _countDueCardsRaw(deck);
    var legend = ['fresh', 'ok', 'fading', 'critical', 'new'].map(function (lv) {
      return '<span class="fc-wall-legend-item" data-lv="' + lv + '"><i></i>' + _esc(_wallLvLabel(lv)) + '</span>';
    }).join('');

    var overlay = document.createElement('div');
    overlay.id = 'fc-wall-overlay';
    overlay.className = 'add-card-overlay';
    overlay.innerHTML =
      '<div class="fc-wall-modal glass" role="dialog" aria-modal="true" aria-label="' + _esc(_('fc', 'wallTitle')) + '">' +
        '<div class="fc-wall-modal-head">' +
          '<div>' +
            '<h3 class="fc-wall-modal-title">🧠 ' + _esc(_('fc', 'wallTitle')) + '</h3>' +
            '<p class="fc-wall-modal-sub">' + _esc(deck.title) + ' · ' + items.length + ' ' + _esc(_('fc', 'wallSummary')) +
              (avg === null ? '' : ' · ' + avg + '% ' + _esc(_('fc', 'wallRemembered'))) + '</p>' +
          '</div>' +
          '<button type="button" class="fc-wall-close" id="fc-wall-close" aria-label="' + _esc(_('fc', 'wallClose')) + '">✕</button>' +
        '</div>' +
        '<p class="fc-wall-hint">' + _esc(_('fc', 'wallHint')) + '</p>' +
        '<div class="fc-wall-legend">' + legend + '</div>' +
        (items.length === 0
          ? '<div class="fc-wall-mini fc-wall-mini--empty">' + _esc(_('fc', 'wallNoImages')) + '</div>'
          : '<div class="fc-wall-grid fc-wall-grid--full" id="fc-wall-grid">' +
              items.map(function (it) { return _wallTileHTML(it, { button: true }); }).join('') +
            '</div>' +
            '<div class="fc-wall-detail" id="fc-wall-detail" hidden></div>' +
            '<p class="fc-wall-tilehint">' + _esc(_('fc', 'wallTileHint')) + '</p>') +
        '<div class="fc-wall-actions">' +
          '<button type="button" class="btn btn-primary fc-wall-rescue" id="fc-wall-rescue"' + (due === 0 ? ' disabled' : '') + '>' +
            (due === 0 ? _esc(_('fc', 'wallNothingDue')) : '🛟 ' + _esc(_('fc', 'wallRescue')) + ' (' + due + ')') +
          '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);
    _wallAnimate(overlay);

    // --- events ---
    var closeBtn = overlay.querySelector('#fc-wall-close');
    if (closeBtn) closeBtn.addEventListener('click', _closeWallModal);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) _closeWallModal(); });
    _wallEscHandler = function (e) { if (e.key === 'Escape') _closeWallModal(); };
    document.addEventListener('keydown', _wallEscHandler);

    var grid = overlay.querySelector('#fc-wall-grid');
    var detail = overlay.querySelector('#fc-wall-detail');
    if (grid && detail) {
      grid.addEventListener('click', function (e) {
        var tile = e.target.closest ? e.target.closest('.fc-wall-tile') : null;
        if (!tile) return;
        var id = tile.getAttribute('data-card-id');
        var it = items.find(function (x) { return String(x.card.id || '') === id; });
        if (!it) return;
        var wasOpen = tile.classList.contains('is-selected');
        grid.querySelectorAll('.fc-wall-tile.is-selected').forEach(function (t) { t.classList.remove('is-selected'); });
        if (wasOpen) { detail.hidden = true; detail.innerHTML = ''; return; }
        tile.classList.add('is-selected');
        detail.innerHTML = _wallDetailHTML(it);
        detail.dataset.lv = it.look.lv;
        detail.hidden = false;
      });
    }

    var rescue = overlay.querySelector('#fc-wall-rescue');
    if (rescue && due > 0) {
      rescue.addEventListener('click', function () {
        _closeWallModal();
        _activeDeckId = deckId;
        _startStudySession(_getDueCardIndices(deck).length === 0);   // fall back to "study extra" if only limits block it
      });
    }
  }

  function _deckMasteryCounts(deck) {
    var cards = (deck && deck.cards) || [];
    var mature = 0, young = 0, learning = 0, isNew = 0;
    cards.forEach(function (c) {
      var st = _cardState(c);
      if (st === 'mature') mature++;
      else if (st === 'young') young++;
      else if (st === 'learning' || st === 'struggling') learning++;
      else isNew++;
    });
    var total = cards.length;
    var pct = total > 0 ? Math.round(((mature + young * 0.65) / total) * 100) : 0;
    return { total: total, mature: mature, young: young, learning: learning, isNew: isNew, pct: pct };
  }

  function _countVaultDue(lang) {
    return _decks.reduce(function (sum, d) {
      return ((d.language || 'en') === lang) ? sum + _countDueCards(d) : sum;
    }, 0);
  }

  function _renderDeckLibrary() {
    if (!_container) return;

    // --- Filter decks into language groups ---
    var enDecks = _decks.filter(function (d) { return (d.language || 'en') === 'en'; });
    var zhDecks = _decks.filter(function (d) { return d.language === 'zh'; });

    var totalCards = _decks.reduce(function (sum, d) { return sum + d.cards.length; }, 0);
    var enDue = _countVaultDue('en');
    var zhDue = _countVaultDue('zh');
    var activeVaultDue = _activeVault === 'zh' ? zhDue : enDue;

    var todayRec = _peekDay(_dayKey());
    var todayN = todayRec ? todayRec.n : 0;
    var streak = _calcStreak();
    var recall = _calcRecall(30);

    // --- Empty state: no decks at all ---
    if (_decks.length === 0) {
      _container.innerHTML = `
        <div class="tab-content flashcard-app">
          <div class="empty-state">
            <div class="empty-state-icon">📚</div>
            <h3 data-i18n="fc.noDecksYet">${_('fc', 'noDecksYet')}</h3>
            <p data-i18n="fc.getStarted">${_('fc', 'getStarted')}</p>
            <button class="btn btn-primary" id="btn-create-first-deck">+ ${_('fc', 'createFirstDeck')}</button>
          </div>
        </div>
      `;
      var btnCreateFirst = _container.querySelector('#btn-create-first-deck');
      if (btnCreateFirst) btnCreateFirst.addEventListener('click', _showCreateDeckModal);
      return;
    }

    // --- Sort helper: due-first, then alphabetical ---
    function _sortDecks(decks) {
      return decks.slice().sort(function (a, b) {
        var aDue = _countDueCards(a);
        var bDue = _countDueCards(b);
        if (aDue > 0 && bDue === 0) return -1;
        if (bDue > 0 && aDue === 0) return 1;
        return a.title.localeCompare(b.title);
      });
    }

    // --- Build deck card HTML ---
    function _buildDeckCard(deck) {
      var dTotal = deck.cards.length;
      var dDue = _countDueCards(deck);
      var dDueRaw = _countDueCardsRaw(deck);
      var dHeld = Math.max(0, dDueRaw - dDue);
      var studyExtraOnly = (dDue === 0 && dHeld > 0);   // limit reached: offer an explicit "study extra"
      var m = _deckMasteryCounts(deck);
      var seg = function (n, cls) {
        if (!dTotal || !n) return '';
        return '<span class="fc-mseg fc-mseg--' + cls + '" style="width:' + ((n / dTotal) * 100).toFixed(2) + '%"></span>';
      };
      return `
        <div class="deck-card glass-card" data-deck-id="${_esc(deck.id)}" data-title="${_esc(deck.title.toLowerCase())}" data-due="${dDue}">
          <div class="deck-card-top">
            <div class="fc-deck-heading">
              <h3 class="deck-card-title">${_esc(deck.title)}</h3>
              <span class="fc-due-pill${dDue > 0 ? ' is-due' : ''}">${dDue} ${_esc(_('fc', 'cardsDue'))}${dHeld > 0 ? ' (+' + dHeld + ')' : ''}</span>
            </div>
            <div class="deck-card-actions-top">
              <button class="deck-rename-btn" data-action="rename-deck" data-deck-id="${_esc(deck.id)}" title="Rename deck" aria-label="Rename deck">
                <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M17 3a2.83 2.83 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
                </svg>
              </button>
              <button class="deck-delete-btn" data-action="delete-deck" data-deck-id="${_esc(deck.id)}" title="Delete deck" aria-label="Delete deck">🗑</button>
            </div>
          </div>

          <div class="fc-deck-mastery" title="${_esc(_('fc', 'masteryLabel'))}: ${m.pct}% (${m.mature} mature · ${m.young} young · ${m.learning} learning · ${m.isNew} new)">
            <div class="fc-deck-mastery-track">
              ${seg(m.mature, 'mature')}${seg(m.young, 'young')}${seg(m.learning, 'learning')}
            </div>
            <div class="deck-card-meta fc-deck-mastery-meta">
              <span>${dTotal} ${_esc(_('fc', 'totalCardsLabel'))}</span>
              <span>${_esc(_('fc', 'masteryLabel'))} <b>${m.pct}%</b></span>
            </div>
          </div>

          ${_buildDeckWall(deck)}

          <div class="deck-card-actions">
            <button class="deck-play-btn" data-action="study" data-deck-id="${_esc(deck.id)}" ${studyExtraOnly ? 'data-ignore-limits="1"' : ''} ${(dDue === 0 && !studyExtraOnly) ? 'disabled style="opacity:0.35;cursor:not-allowed;box-shadow:none;"' : ''}>
              <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                <polygon points="4,2 16,10 4,18"/>
              </svg>
              ${studyExtraOnly ? _esc(_('fc', 'studyExtra')) + ' (' + dHeld + ')' : _esc(_('fc', 'studyDue'))}
            </button>
            <button class="deck-browse-btn" data-action="browse" data-deck-id="${_esc(deck.id)}">
              ${_esc(_('fc', 'browseEdit'))}
            </button>
          </div>
          ${typeof SilentLibrary !== 'undefined' && typeof SilentLibraryArt !== 'undefined' ?
            `<button class="fc-sl-launch" data-action="silent-library" data-deck-id="${_esc(deck.id)}"><span aria-hidden="true">✦</span> Thư Viện Câm Lặng <span aria-hidden="true">→</span></button>` : ''}
        </div>
      `;
    }

    // --- Determine initial slide position from active vault ---
    var translateX = _activeVault === 'zh' ? '-50%' : '0%';
    var enTabActive = _activeVault === 'en' ? ' hub-flashcard-vault-tab--active' : '';
    var zhTabActive = _activeVault === 'zh' ? ' hub-flashcard-vault-tab--active' : '';

    // --- Render the Studio Command Center ---
    _container.innerHTML = `
      <div class="tab-content flashcard-app fc-studio-lib" style="align-items:stretch;">

        <!-- Hero Command Bar -->
        <section class="fc-hero glass-card">
          <div class="fc-hero-main">
            <div class="fc-hero-title-row">
              <h2 class="section-header" style="margin-bottom:0;">📚 ${_esc(_('fc', 'deckLibrary'))}</h2>
              <span class="fc-hero-sub">${_decks.length} decks · ${totalCards} cards</span>
            </div>
            <div class="fc-hero-kpis">
              <span class="fc-kpi-pill"><b>${todayN}</b> ${_esc(_('fc', 'statsToday'))}</span>
              <span class="fc-kpi-pill">🔥 <b>${streak}${_esc(_('fc', 'statsDaysUnit'))}</b> ${_esc(_('fc', 'statsStreak'))}</span>
              <span class="fc-kpi-pill">🎯 <b>${recall === null ? '—' : recall + '%'}</b> ${_esc(_('fc', 'statsRecall'))}</span>
              <span class="fc-kpi-pill fc-kpi-pill--due" id="fc-hero-vault-due"><b>${activeVaultDue}</b> ${_esc(_('fc', 'cardsDue'))}</span>
            </div>
          </div>
          <div class="fc-hero-actions">
            <button type="button" class="btn btn-primary fc-hero-play" id="btn-study-vault-due" ${activeVaultDue === 0 ? 'disabled' : ''}>
              ${activeVaultDue > 0 ? '▶ ' + _esc(_('fc', 'studyAllVault')) + ' (' + activeVaultDue + ')' : '✓ ' + _esc(_('fc', 'allCaughtUp'))}
            </button>
            <button type="button" class="btn btn-ghost fc-hero-btn" id="btn-create-deck">
              + ${_esc(_('fc', 'createNewDeck'))}
            </button>
            <button type="button" class="btn btn-ghost fc-hero-btn fc-stats-toggle" id="btn-toggle-stats" aria-expanded="${_statsExpanded ? 'true' : 'false'}">
              📈 ${_esc(_('fc', 'toggleStats'))} <span class="fc-chev">${_statsExpanded ? '▴' : '▾'}</span>
            </button>
          </div>
        </section>

        <!-- Collapsible Analytics Drawer -->
        <div class="fc-stats-drawer" id="fc-stats-drawer" ${_statsExpanded ? '' : 'hidden'}>
          ${_renderStatsPanel()}
        </div>

        <!-- Library Toolbar: Vault Tabs + Deck Filter -->
        <div class="fc-lib-toolbar">
          <div class="hub-flashcard-vault-tabs">
            <button class="hub-flashcard-vault-tab hub-flashcard-vault-tab--en${enTabActive}" id="vault-tab-en">
              🇬🇧 ${_esc(_('fc', 'enVaultLabel'))}
              <span class="hub-flashcard-vault-tab-count">${enDecks.length}${enDue > 0 ? ' · ' + enDue : ''}</span>
            </button>
            <button class="hub-flashcard-vault-tab hub-flashcard-vault-tab--zh${zhTabActive}" id="vault-tab-zh">
              🇨🇳 ${_esc(_('fc', 'zhVaultLabel'))}
              <span class="hub-flashcard-vault-tab-count">${zhDecks.length}${zhDue > 0 ? ' · ' + zhDue : ''}</span>
            </button>
          </div>

          <div class="fc-deck-filter">
            <div class="fc-search-wrap">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              <input type="text" id="fc-deck-search" class="fc-search-input" value="${_esc(_deckSearchQuery)}" placeholder="${_esc(_('fc', 'searchDecks'))}" autocomplete="off">
            </div>
            <button type="button" class="fc-filter-pill${_deckDueOnly ? ' is-active' : ''}" id="fc-deck-due-only" aria-pressed="${_deckDueOnly ? 'true' : 'false'}">
              ${_esc(_('fc', 'dueOnly'))}
            </button>
          </div>
        </div>

        <!-- Sliding Vault Container -->
        <div class="hub-flashcard-vault-container">
          <div class="hub-flashcard-vault-track" style="transform: translateX(${translateX});" id="vault-track">

            <!-- ============ ENG PANEL ============ -->
            <div class="hub-flashcard-vault-panel hub-flashcard-vault-panel--en" id="eng-panel">
              ${enDecks.length === 0 ? `
                <div class="hub-flashcard-vault-empty">
                  <p data-i18n="fc.enVaultEmpty">${_('fc', 'enVaultEmpty')}</p>
                </div>
              ` : `
                <div class="deck-grid">
                  ${_sortDecks(enDecks).map(function (deck) { return _buildDeckCard(deck); }).join('')}
                </div>
                <p class="fc-filter-empty" hidden>${_esc(_('fc', 'noMatchingDecks'))}</p>
              `}
            </div>

            <!-- ============ ZHO PANEL ============ -->
            <div class="hub-flashcard-vault-panel hub-flashcard-vault-panel--zh" id="zho-panel">
              ${zhDecks.length === 0 ? _buildZhArchitectScreen() : `
                <div class="deck-grid">
                  ${_sortDecks(zhDecks).map(function (deck) { return _buildDeckCard(deck); }).join('')}
                </div>
                <p class="fc-filter-empty" hidden>${_esc(_('fc', 'noMatchingDecks'))}</p>
              `}
            </div>

          </div>
        </div>

      </div>
    `;

    // --- Bind events ---
    function _syncHeroVaultControls() {
      var vDue = _activeVault === 'zh' ? zhDue : enDue;
      var kpiEl = _container.querySelector('#fc-hero-vault-due');
      if (kpiEl) kpiEl.innerHTML = '<b>' + vDue + '</b> ' + _esc(_('fc', 'cardsDue'));
      var studyAllBtn = _container.querySelector('#btn-study-vault-due');
      if (studyAllBtn) {
        studyAllBtn.disabled = vDue === 0;
        studyAllBtn.textContent = vDue > 0
          ? ('▶ ' + _('fc', 'studyAllVault') + ' (' + vDue + ')')
          : ('✓ ' + _('fc', 'allCaughtUp'));
      }
    }

    function _applyDeckFilter() {
      var q = (_deckSearchQuery || '').trim().toLowerCase();
      ['#eng-panel', '#zho-panel'].forEach(function (sel) {
        var panel = _container.querySelector(sel);
        if (!panel) return;
        var cards = panel.querySelectorAll('.deck-card');
        if (!cards.length) return;
        var shown = 0;
        cards.forEach(function (el) {
          var title = el.getAttribute('data-title') || '';
          var due = parseInt(el.getAttribute('data-due') || '0', 10);
          var ok = (!q || title.indexOf(q) !== -1) && (!_deckDueOnly || due > 0);
          el.hidden = !ok;
          if (ok) shown++;
        });
        var emptyMsg = panel.querySelector('.fc-filter-empty');
        if (emptyMsg) emptyMsg.hidden = shown > 0;
      });
    }
    _applyDeckFilter();

    var btnStudyAll = _container.querySelector('#btn-study-vault-due');
    if (btnStudyAll) btnStudyAll.addEventListener('click', function () {
      _startVaultStudySession(_activeVault);
    });

    var btnToggleStats = _container.querySelector('#btn-toggle-stats');
    var statsDrawer = _container.querySelector('#fc-stats-drawer');
    if (btnToggleStats && statsDrawer) {
      btnToggleStats.addEventListener('click', function () {
        _statsExpanded = !_statsExpanded;
        statsDrawer.hidden = !_statsExpanded;
        btnToggleStats.setAttribute('aria-expanded', _statsExpanded ? 'true' : 'false');
        var chev = btnToggleStats.querySelector('.fc-chev');
        if (chev) chev.textContent = _statsExpanded ? '▴' : '▾';
      });
    }

    var searchInp = _container.querySelector('#fc-deck-search');
    if (searchInp) {
      searchInp.addEventListener('input', function () {
        _deckSearchQuery = searchInp.value;
        _applyDeckFilter();
      });
    }

    var dueOnlyBtn = _container.querySelector('#fc-deck-due-only');
    if (dueOnlyBtn) {
      dueOnlyBtn.addEventListener('click', function () {
        _deckDueOnly = !_deckDueOnly;
        dueOnlyBtn.classList.toggle('is-active', _deckDueOnly);
        dueOnlyBtn.setAttribute('aria-pressed', _deckDueOnly ? 'true' : 'false');
        _applyDeckFilter();
      });
    }

    // Create deck button — smart creation: auto-assign language from active vault
    var btnCreate = _container.querySelector('#btn-create-deck');
    if (btnCreate) btnCreate.addEventListener('click', function () {
      _showCreateDeckModal(true); // true = skip language picker, use _activeVault
    });

    // Vault tab toggles
    var tabEn = _container.querySelector('#vault-tab-en');
    var tabZh = _container.querySelector('#vault-tab-zh');
    var track = _container.querySelector('#vault-track');

    if (tabEn) {
      tabEn.addEventListener('click', function () {
        if (_activeVault === 'en') return;
        _activeVault = 'en';
        if (track) track.style.transform = 'translateX(0%)';
        tabEn.classList.add('hub-flashcard-vault-tab--active');
        if (tabZh) tabZh.classList.remove('hub-flashcard-vault-tab--active');
        _syncHeroVaultControls();
        _applyDeckFilter();
      });
    }
    if (tabZh) {
      tabZh.addEventListener('click', function () {
        if (_activeVault === 'zh') return;
        _activeVault = 'zh';
        if (track) track.style.transform = 'translateX(-50%)';
        tabZh.classList.add('hub-flashcard-vault-tab--active');
        if (tabEn) tabEn.classList.remove('hub-flashcard-vault-tab--active');
        _syncHeroVaultControls();
        _applyDeckFilter();
      });
    }

    // --- Mandarin Architect Access: button bindings ---
    var btnPropose = _container.querySelector('#btn-zh-propose-structure');
    var btnQuickStart = _container.querySelector('#btn-zh-quick-start');
    if (btnPropose) {
      btnPropose.addEventListener('click', function () {
        // Collab invite: switch to ZH vault, open create deck modal with smart creation
        _activeVault = 'zh';
        _showCreateDeckModal(true);
      });
    }
    if (btnQuickStart) {
      btnQuickStart.addEventListener('click', function () {
        // Quick start: create an empty ZH deck immediately with a default title
        _activeVault = 'zh';
        var defaultTitle = '中文 Deck ' + new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        _createDeck(defaultTitle, 'zh');
        _renderApp();
      });
    }

    // Memory wall: sharpen/fade tiles from their previous state, keyboard access for the mini wall
    _wallAnimate(_container);
    _container.querySelectorAll('.fc-wall-mini[data-action="open-wall"]').forEach(function (el) {
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); _showWallModal(el.dataset.deckId); }
      });
    });

    // Deck action buttons (Study Due, Browse/Edit, Delete, Rename) — delegated
    _container.querySelectorAll('[data-action]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var action = btn.dataset.action;
        var deckId = btn.dataset.deckId;

        if (action === 'open-wall') {
          _showWallModal(deckId);
        } else if (action === 'silent-library') {
          _activeDeckId = deckId;
          _mode = 'silent-library';
          _renderApp();
        } else if (action === 'study') {
          _activeDeckId = deckId;
          _startStudySession(btn.dataset.ignoreLimits === '1');
        } else if (action === 'browse') {
          _activeDeckId = deckId;
          _currentIndex = 0;
          _browseQuery = '';
          _browseFilter = 'all';
          _mode = 'browse';
          _cardFlipped = false;
          _renderApp();
        } else if (action === 'delete-deck') {
          _showDeckDeleteConfirm(deckId);
        } else if (action === 'rename-deck') {
          _showDeckSettingsModal(deckId);
        }
      });
    });
  }

  /* ==========================================================
     CREATE DECK MODAL — Multi-Step Language Picker
     Step 1: Select language (English or Mandarin)
     Step 2: Enter deck title + confirm

     @param {boolean} [useActiveVault=false]
       When true, skip the language picker and auto-assign the
       current _activeVault language. Used by "+ Create New Deck"
       from the sliding vault UI.
     ========================================================== */

  function _showCreateDeckModal(useActiveVault) {
    if (document.getElementById('create-deck-overlay')) return;

    // If smart creation, pick language from active vault immediately
    var _pickedLanguage = useActiveVault ? _activeVault : null;

    var overlay = document.createElement('div');
    overlay.id = 'create-deck-overlay';
    overlay.className = 'add-card-overlay';

    // --- STEP 1: Language Selection ---
    function _renderLanguageStep() {
      overlay.innerHTML = `
        <div class="hub-flashcard-lang-modal glass">
          <div class="generate-modal-header">
            <div class="generate-modal-icon">
              <span style="font-size:1.8rem;">🌐</span>
            </div>
            <h3 class="generate-modal-title">Choose Language</h3>
            <p class="generate-modal-subtitle">Select the language for your new flashcard deck</p>
          </div>

          <div class="hub-flashcard-lang-cards">
            <!-- ENGLISH Card -->
            <div class="hub-flashcard-lang-card hub-flashcard-lang-card--en" id="lang-card-en">
              <div class="hub-flashcard-lang-card-glow hub-flashcard-lang-card-glow--en"></div>
              <div class="hub-flashcard-lang-card-icon">
                <span class="hub-flashcard-lang-card-flag">🇬🇧</span>
              </div>
              <div class="hub-flashcard-lang-card-content">
                <h4 class="hub-flashcard-lang-card-title">ENGLISH</h4>
                <p class="hub-flashcard-lang-card-desc">
                  Vocabulary, IELTS, TOEFL, idioms, collocations & more
                </p>
              </div>
              <div class="hub-flashcard-lang-card-accent hub-flashcard-lang-card-accent--en"></div>
              <div class="hub-flashcard-lang-card-arrow">→</div>
            </div>

            <!-- MANDARIN Card -->
            <div class="hub-flashcard-lang-card hub-flashcard-lang-card--zh" id="lang-card-zh">
              <div class="hub-flashcard-lang-card-glow hub-flashcard-lang-card-glow--zh"></div>
              <div class="hub-flashcard-lang-card-icon">
                <span class="hub-flashcard-lang-card-flag">🇨🇳</span>
              </div>
              <div class="hub-flashcard-lang-card-content">
                <h4 class="hub-flashcard-lang-card-title">中文 / TIẾNG TRUNG</h4>
                <p class="hub-flashcard-lang-card-desc">${_('fc', 'mandarinDesc')}</p>
                </p>
              </div>
              <div class="hub-flashcard-lang-card-accent hub-flashcard-lang-card-accent--zh"></div>
              <div class="hub-flashcard-lang-card-arrow">→</div>
            </div>
          </div>

          <div class="generate-modal-footer">
            <button class="btn btn-ghost" id="btn-cancel-lang">${_('fc', 'cancelBtn')}</button>
          </div>
        </div>
      `;

      // Bind language card clicks
      var enCard = overlay.querySelector('#lang-card-en');
      var zhCard = overlay.querySelector('#lang-card-zh');

      if (enCard) {
        enCard.addEventListener('click', function () { _pickedLanguage = 'en'; _renderNameStep(); });
      }
      if (zhCard) {
        zhCard.addEventListener('click', function () { _pickedLanguage = 'zh'; _renderNameStep(); });
      }

      // Cancel button
      var cancelBtn = overlay.querySelector('#btn-cancel-lang');
      if (cancelBtn) cancelBtn.addEventListener('click', _closeCreateDeckModal);
    }

    // --- STEP 2: Deck Name + Optional SRS Override ---
    function _renderNameStep() {
      var langLabel = _pickedLanguage === 'zh' ? '中文 / Mandarin' : 'English';
      var langEmoji = _pickedLanguage === 'zh' ? '🇨🇳' : '🇬🇧';
      var srsCfg = { ..._srsConfig }; // start with global defaults as pre-fill

      overlay.innerHTML = `
        <div class="hub-flashcard-lang-modal glass" style="max-width:600px;">
          <div class="generate-modal-header">
            <div class="generate-modal-icon">
              <span style="font-size:1.8rem;">${langEmoji}</span>
            </div>
            <h3 class="generate-modal-title">${_('fc', 'nameYourDeck')}</h3>
            <p class="generate-modal-subtitle">
              ${_('fc', 'creatingDeck')} <span style="color:${_pickedLanguage === 'zh' ? 'var(--accent-crimson, #ff0055)' : 'var(--accent-primary)'};font-weight:600;">${langLabel}</span> ${_('fc', 'deckLibrary').toLowerCase()}
            </p>
          </div>

          <div class="hub-flashcard-lang-picked-badge hub-flashcard-lang-picked-badge--${_pickedLanguage}">
            <span class="hub-flashcard-lang-picked-flag">${langEmoji}</span>
            <span class="hub-flashcard-lang-picked-label">${langLabel}</span>
            <button class="hub-flashcard-lang-change-btn" id="btn-change-lang">${_('fc', 'changeLang')}</button>
          </div>

          <div class="generate-input-row" style="flex-direction:column;">
            <input
              type="text"
              id="input-deck-title"
              class="generate-word-input"
              data-i18n-placeholder="${_pickedLanguage === 'zh' ? 'e.g. HSK 4 Vocabulary 四级词汇' : 'e.g. IELTS Academic Vocabulary'}"
              placeholder="${_pickedLanguage === 'zh' ? 'e.g. HSK 4 Vocabulary 四级词汇' : 'e.g. IELTS Academic Vocabulary'}"
              autocomplete="off"
            >
          </div>

          <!-- ── Deck-Specific SRS Override Toggle ── -->
          <div class="hub-deck-srs-section">
            <div class="hub-deck-srs-toggle-row">
              <label class="hub-deck-srs-switch">
                <input type="checkbox" id="deck-srs-toggle">
                <span class="hub-deck-srs-slider hub-deck-srs-slider--round"></span>
              </label>
              <span class="hub-deck-srs-toggle-label" data-i18n="fc.deckSrsOverrideToggle">${_('fc', 'deckSrsOverrideToggle')}</span>
            </div>
            <p class="hub-deck-srs-toggle-desc" data-i18n="fc.deckSrsOverrideDesc">${_('fc', 'deckSrsOverrideDesc')}</p>

            <!-- Collapsible SRS fields (hidden when toggle OFF) -->
            <div class="hub-deck-srs-fields" id="deck-srs-fields" style="display:none;">
              ${_renderSRSConfigFields(srsCfg, 'deck-srs-')}
              <p class="hub-deck-srs-active-hint hub-deck-srs-active-hint--on" data-i18n="fc.deckSrsOverrideOn">${_('fc', 'deckSrsOverrideOn')}</p>
            </div>
            <p class="hub-deck-srs-active-hint hub-deck-srs-active-hint--off" id="deck-srs-off-hint" data-i18n="fc.deckSrsOverrideOff">${_('fc', 'deckSrsOverrideOff')}</p>
          </div>

          <div class="generate-status" id="create-deck-status"></div>

          <div class="generate-modal-footer">
            <button class="btn btn-ghost" id="btn-cancel-create-deck">${_('fc', 'cancelBtn')}</button>
            <button class="btn btn-primary" id="btn-confirm-create-deck">${_('fc', 'createDeckBtn')}</button>
          </div>
        </div>
      `;

      // --- Toggle: reveal/hide SRS fields ---
      var srsToggle = overlay.querySelector('#deck-srs-toggle');
      var srsFields = overlay.querySelector('#deck-srs-fields');
      var srsOffHint = overlay.querySelector('#deck-srs-off-hint');
      if (srsToggle && srsFields && srsOffHint) {
        srsToggle.addEventListener('change', function () {
          if (srsToggle.checked) {
            srsFields.style.display = '';
            srsOffHint.style.display = 'none';
          } else {
            srsFields.style.display = 'none';
            srsOffHint.style.display = '';
          }
        });
      }

      // --- Live-sync pulled SRS fields to a temp config (stored on the overlay DOM for confirm to read) ---
      _bindSRSFieldEvents('deck-srs-', function (cfg) {
        overlay._deckSrsOverride = cfg;
      });

      // Change language button (only show if not smart-creation)
      var changeBtn = overlay.querySelector('#btn-change-lang');
      if (changeBtn) {
        if (useActiveVault) {
          changeBtn.style.display = 'none';
        } else {
          changeBtn.addEventListener('click', function (e) { e.stopPropagation(); _renderLanguageStep(); });
        }
      }

      // Cancel button
      var cancelBtn = overlay.querySelector('#btn-cancel-create-deck');
      if (cancelBtn) cancelBtn.addEventListener('click', _closeCreateDeckModal);

      // Confirm button
      var confirmBtn = overlay.querySelector('#btn-confirm-create-deck');
      if (confirmBtn) {
        confirmBtn.addEventListener('click', function () {
          var input = document.getElementById('input-deck-title');
          var title = input ? input.value.trim() : '';
          if (!title) {
            var status = document.getElementById('create-deck-status');
            if (status) {
              status.className = 'generate-status status-error';
              status.textContent = _('fc', 'enterDeckTitle');
            }
            return;
          }
          var srsOverride = null;
          var toggleEl = document.getElementById('deck-srs-toggle');
          if (toggleEl && toggleEl.checked) {
            srsOverride = overlay._deckSrsOverride || _readSRSConfigFromDOM('deck-srs-');
          }
          _createDeck(title, _pickedLanguage, srsOverride);
          _closeCreateDeckModal();
          _renderApp();
        });
      }

      // Enter key
      var titleInput = overlay.querySelector('#input-deck-title');
      if (titleInput) {
        titleInput.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            var conf = overlay.querySelector('#btn-confirm-create-deck');
            if (conf) conf.click();
          }
        });
      }

      // Focus input
      setTimeout(function () {
        var inp = overlay.querySelector('#input-deck-title');
        if (inp) inp.focus();
      }, 150);
    }

    // --- Build initial step (skip language picker for smart creation) ---
    if (_pickedLanguage) {
      _renderNameStep();
    } else {
      _renderLanguageStep();
    }

    document.body.appendChild(overlay);

    // Close on backdrop click
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) _closeCreateDeckModal();
    });

    // Close on Escape
    var escHandler = function (e) {
      if (e.key === 'Escape') {
        _closeCreateDeckModal();
        document.removeEventListener('keydown', escHandler);
      }
    };
    document.addEventListener('keydown', escHandler);
  }

  function _closeCreateDeckModal() {
    var overlay = document.getElementById('create-deck-overlay');
    if (overlay) overlay.remove();
  }

  function _createDeck(title, language, srsOverride) {
    const deck = {
      id: 'deck_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8),
      title: title,
      language: language || 'en',
      cards: []
    };
    // Attach deck-specific SRS override if provided and valid
    if (srsOverride && typeof srsOverride === 'object') {
      deck.srs = _normalizeSRSConfig(srsOverride);
    }
    _decks.push(deck);
    _saveDecks();
  }

  /**
   * Persist changes to a single deck (used by deck settings modal).
   * @param {string} deckId
   * @param {object} updates — keys to merge into the deck (e.g. { title, srs })
   */
  function _saveDeck(deckId, updates) {
    var deck = _decks.find(function (d) { return d.id === deckId; });
    if (!deck) return;
    if (updates.title !== undefined) deck.title = updates.title;
    if (updates.hasOwnProperty('srs')) {
      if (updates.srs && typeof updates.srs === 'object') {
        deck.srs = _normalizeSRSConfig(updates.srs);
      } else {
        delete deck.srs; // toggle OFF → remove override
      }
    }
    _saveDecks();
  }

  /* ==========================================================
     DECK SETTINGS MODAL (Rename + SRS Override)
     ========================================================== */

  function _showDeckSettingsModal(deckId) {
    if (document.getElementById('deck-settings-overlay')) return;

    var deck = _decks.find(function (d) { return d.id === deckId; });
    if (!deck) return;
    var hasSrsOverride = !!(deck.srs && typeof deck.srs === 'object');
    var srsCfg = hasSrsOverride ? { ..._normalizeSRSConfig(deck.srs) } : { ..._srsConfig };

    var overlay = document.createElement('div');
    overlay.id = 'deck-settings-overlay';
    overlay.className = 'add-card-overlay';

    overlay.innerHTML = `
      <div class="hub-flashcard-lang-modal glass" style="max-width:580px;">
        <div class="generate-modal-header">
          <div class="generate-modal-icon">
            <span style="font-size:1.6rem;">⚙️</span>
          </div>
          <h3 class="generate-modal-title" data-i18n="fc.deckSettings">${_('fc', 'deckSettings')}</h3>
          <p class="generate-modal-subtitle">"${_esc(deck.title)}" &middot; ${deck.cards.length} ${_('fc', 'totalCardsLabel').toLowerCase()}</p>
        </div>

        <!-- Rename -->
        <div class="generate-input-row" style="flex-direction:column;">
          <label class="hub-srs-label" data-i18n="fc.renameDeck" style="margin-bottom:4px;">${_('fc', 'renameDeck')}</label>
          <input type="text" id="deck-settings-title" class="generate-word-input" value="${_esc(deck.title)}" autocomplete="off">
        </div>

        <!-- SRS Override Toggle -->
        <div class="hub-deck-srs-section">
          <div class="hub-deck-srs-toggle-row">
            <label class="hub-deck-srs-switch">
              <input type="checkbox" id="deck-settings-srs-toggle" ${hasSrsOverride ? 'checked' : ''}>
              <span class="hub-deck-srs-slider hub-deck-srs-slider--round"></span>
            </label>
            <span class="hub-deck-srs-toggle-label" data-i18n="fc.deckSrsOverrideToggle">${_('fc', 'deckSrsOverrideToggle')}</span>
          </div>
          <p class="hub-deck-srs-toggle-desc" data-i18n="fc.deckSrsOverrideDesc">${_('fc', 'deckSrsOverrideDesc')}</p>

          <div class="hub-deck-srs-fields" id="deck-settings-srs-fields" style="${hasSrsOverride ? '' : 'display:none;'}">
            ${_renderSRSConfigFields(srsCfg, 'deck-settings-srs-')}
            <p class="hub-deck-srs-active-hint hub-deck-srs-active-hint--on" data-i18n="fc.deckSrsOverrideOn">${_('fc', 'deckSrsOverrideOn')}</p>
          </div>
          <p class="hub-deck-srs-active-hint hub-deck-srs-active-hint--off" id="deck-settings-srs-off-hint" style="${hasSrsOverride ? 'display:none;' : ''}" data-i18n="fc.deckSrsOverrideOff">${_('fc', 'deckSrsOverrideOff')}</p>
        </div>

        <div class="generate-status" id="deck-settings-status"></div>

        <div class="generate-modal-footer">
          <button class="btn btn-ghost" id="btn-deck-settings-cancel">${_('fc', 'cancelBtn')}</button>
          <button class="btn btn-primary" id="btn-deck-settings-save">${_('fc', 'saveDeckBtn')}</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // --- Toggle reveal/hide SRS fields ---
    var srsToggle = overlay.querySelector('#deck-settings-srs-toggle');
    var srsFields = overlay.querySelector('#deck-settings-srs-fields');
    var srsOffHint = overlay.querySelector('#deck-settings-srs-off-hint');
    if (srsToggle && srsFields && srsOffHint) {
      srsToggle.addEventListener('change', function () {
        if (srsToggle.checked) {
          srsFields.style.display = '';
          srsOffHint.style.display = 'none';
        } else {
          srsFields.style.display = 'none';
          srsOffHint.style.display = '';
        }
      });
    }

    // --- Live-sync SRS field changes ---
    _bindSRSFieldEvents('deck-settings-srs-', function (cfg) {
      overlay._deckSrsOverride = cfg;
    });

    // --- Save button ---
    var saveBtn = overlay.querySelector('#btn-deck-settings-save');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var titleInput = document.getElementById('deck-settings-title');
        var newTitle = titleInput ? titleInput.value.trim() : '';
        if (!newTitle) {
          var status = document.getElementById('deck-settings-status');
          if (status) { status.className = 'generate-status status-error'; status.textContent = _('fc', 'enterDeckTitle'); }
          return;
        }
        var updates = { title: newTitle };
        var toggleEl = document.getElementById('deck-settings-srs-toggle');
        if (toggleEl && toggleEl.checked) {
          updates.srs = overlay._deckSrsOverride || _readSRSConfigFromDOM('deck-settings-srs-');
        } else {
          updates.srs = null; // explicitly remove override
        }
        _saveDeck(deckId, updates);
        _closeDeckSettingsModal();
        _renderApp();
      });
    }

    // --- Cancel / close ---
    var cancelBtn = overlay.querySelector('#btn-deck-settings-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', _closeDeckSettingsModal);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) _closeDeckSettingsModal(); });
    var escHandler = function (e) { if (e.key === 'Escape') { _closeDeckSettingsModal(); document.removeEventListener('keydown', escHandler); } };
    document.addEventListener('keydown', escHandler);

    // Focus title input
    setTimeout(function () {
      var inp = overlay.querySelector('#deck-settings-title');
      if (inp) inp.focus();
    }, 150);
  }

  function _closeDeckSettingsModal() {
    var overlay = document.getElementById('deck-settings-overlay');
    if (overlay) overlay.remove();
  }

  /* ==========================================================
     DELETE DECK CONFIRMATION
     ========================================================== */

  function _showDeckDeleteConfirm(deckId) {
    const deck = _decks.find(d => d.id === deckId);
    if (!deck) return;

    const cardCount = deck.cards.length;
    const msg = cardCount > 0
      ? `Delete "${deck.title}" and its ${cardCount} card${cardCount !== 1 ? 's' : ''}? This cannot be undone.`
      : `Delete empty deck "${deck.title}"?`;

    if (confirm(msg)) {
      _decks = _decks.filter(d => d.id !== deckId);
      _saveDecks();

      // If we were in browse/study mode for this deck, go back to library
      if (_activeDeckId === deckId) {
        _activeDeckId = null;
        _mode = 'library';
      }
      _renderApp();
    }
  }

  /* ==========================================================
     TOAST NOTIFICATION (brief floating message)
     ========================================================== */

  function _showToast(message) {
    // Remove any existing toast
    const existing = document.querySelector('.srs-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'srs-toast';
    toast.textContent = message;
    toast.style.cssText = `
      position: fixed; bottom: 100px; left: 50%; transform: translateX(-50%);
      padding: 12px 24px; border-radius: var(--radius-full);
      background: var(--glass-bg); border: 1px solid var(--glass-border);
      backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
      font-family: var(--font-mono); font-size: 0.78rem; color: var(--text-primary);
      z-index: 999; animation: fadeSlideIn 0.3s var(--ease-out-expo);
      box-shadow: var(--shadow-md);
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s';
      setTimeout(() => toast.remove(), 300);
    }, 2000);
  }

  /* ==========================================================
     START STUDY SESSION
     Build queue of due card indices from the ACTIVE deck only,
     then enter study mode.
     ========================================================== */

  function _resolveQueueItem(item) {
    if (item && typeof item === 'object') {
      var d = _decks.find(function (x) { return x.id === item.deckId; }) || null;
      return d && d.cards[item.cardIdx] ? { deck: d, card: d.cards[item.cardIdx], cardIdx: item.cardIdx, deckId: d.id } : null;
    }
    var ad = _getActiveDeck();
    return ad && ad.cards[item] ? { deck: ad, card: ad.cards[item], cardIdx: item, deckId: ad.id } : null;
  }

  function _startStudySession(ignoreLimits) {
    const deck = _getActiveDeck();
    if (!deck) {
      _showToast('Please select a deck first.');
      _mode = 'library';
      _renderApp();
      return;
    }

    // ── SINGLE SOURCE OF TRUTH: unified due-card query ──
    const indices = _getDueCardIndices(deck, !!ignoreLimits);

    if (indices.length === 0) {
      _showToast(_countDueCardsRaw(deck) > 0
        ? 'Daily limit reached for this deck. Use "Study extra" to keep going.'
        : 'No cards due in this deck! You\'re all caught up.');
      _mode = 'library';
      _renderApp();
      return;
    }

    _studyQueue = indices.map(function (i) { return { deckId: deck.id, cardIdx: i }; });

    // Shuffle the queue for variety (Fisher-Yates)
    for (let i = _studyQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [_studyQueue[i], _studyQueue[j]] = [_studyQueue[j], _studyQueue[i]];
    }

    _studyVaultMode = null;
    _studyUndoStack = [];
    _sessionResults = [];
    _sessionStats = {
      reviewed: 0,
      correct: 0,
      hard: 0,
      again: 0,
      ms: 0,
      started: Date.now()
    };

    _mode = 'study';
    _cardFlipped = false;
    _studyLocked = false;
    _isProcessing = false;
    _renderStudySession();
  }

  function _startVaultStudySession(vaultLang, ignoreLimits) {
    var lang = vaultLang === 'zh' ? 'zh' : 'en';
    var q = [];
    _decks.forEach(function (d) {
      if ((d.language || 'en') !== lang) return;
      _getDueCardIndices(d, !!ignoreLimits).forEach(function (ci) {
        q.push({ deckId: d.id, cardIdx: ci });
      });
    });

    if (q.length === 0) {
      _showToast(_('fc', 'allCaughtUp'));
      _mode = 'library';
      _renderApp();
      return;
    }

    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }

    _studyQueue = q;
    _studyVaultMode = lang;
    _activeDeckId = null;
    _studyUndoStack = [];
    _sessionResults = [];
    _sessionStats = {
      reviewed: 0,
      correct: 0,
      hard: 0,
      again: 0,
      ms: 0,
      started: Date.now()
    };

    _mode = 'study';
    _cardFlipped = false;
    _studyLocked = false;
    _isProcessing = false;
    _renderStudySession();
  }

  /* ==========================================================
     STATE 2 — STUDY SESSION
     One card at a time, flip to reveal + assessment panel
     ========================================================== */

  function _renderStudySession() {
    if (!_container) return;

    // Resolve first valid queue item (guards against deleted cards/decks)
    let cur = null;
    while (_studyQueue.length > 0 && !cur) {
      cur = _resolveQueueItem(_studyQueue[0]);
      if (!cur) _studyQueue.shift();
    }

    // Check if queue is empty → completion
    if (_studyQueue.length === 0 || !cur) {
      _renderCompletionScreen();
      return;
    }

    const deck = cur.deck;
    const card = cur.card;
    const cardIdx = cur.cardIdx;
    _cardShownAt = Date.now();      // answer-time tracking starts when the card appears
    const remaining = _studyQueue.length;
    const reviewed = _sessionStats ? _sessionStats.reviewed : 0;
    const totalSteps = Math.max(1, reviewed + remaining);
    const pctDone = Math.round((reviewed / totalSteps) * 100);
    const pipsHtml = _sessionResults.slice(-36).map(function (st) {
      return '<span class="fc-prog-pip is-' + st + '"></span>';
    }).join('');

    _container.innerHTML = `
      <div class="tab-content flashcard-app fc-studio-study">

        <!-- Study Studio HUD -->
        <div class="fc-study-hud glass-card">
          <div class="fc-study-hud-left">
            <button type="button" class="srs-btn-end-session fc-hud-back" id="btn-end-session">← ${_esc(_('fc', 'backShort'))}</button>
            <span class="fc-deck-chip">${_studyVaultMode ? '🌐 ' : ''}${_esc(deck.title)}</span>
          </div>

          <div class="fc-study-prog">
            <div class="fc-study-prog-track" role="progressbar" aria-valuenow="${pctDone}" aria-valuemin="0" aria-valuemax="100">
              <div class="fc-study-prog-pips">${pipsHtml}</div>
              <div class="fc-study-prog-fill" style="width:${pctDone}%"></div>
            </div>
            <span class="srs-session-counter">
              <strong>${remaining}</strong> ${_esc(_('fc', 'cardsRemainingLabel'))} · ${reviewed} ${_esc(_('fc', 'reviewedLabel'))}
            </span>
          </div>

          <div class="fc-study-tools">
            <button type="button" class="fc-hud-btn" id="btn-study-undo" ${_studyUndoStack.length === 0 ? 'disabled' : ''} title="${_esc(_('fc', 'undoAction'))} (Z)">
              ↩ ${_esc(_('fc', 'undoAction'))} <kbd>Z</kbd>
            </button>
            <button type="button" class="fc-hud-btn" id="btn-study-edit" title="${_esc(_('fc', 'editCardShort'))} (E)">
              ✏️ ${_esc(_('fc', 'editCardShort'))} <kbd>E</kbd>
            </button>
          </div>
        </div>

        <!-- 3D Card -->
        <div class="card-stage" id="card-stage">
          <div class="card-3d" id="card-3d">
            <!-- ============ FRONT FACE ============ -->
            ${card.clozeSentence ? `
            <div class="card-face card-front card-front-cloze card-state-${_cardState(card)}">
              ${_stateBadge(_cardState(card))}
              <!-- 💡 Tip / Analogy (inline-editable) -->
              <div class="hub-flashcard-tip-container" id="tip-container">
                <span class="hub-flashcard-tip-icon" id="tip-icon">💡</span>
                <span class="hub-flashcard-tip-text" id="tip-text" style="${card.tip ? '' : 'display:none;'}">${_esc(card.tip || '')}</span>
                <span class="hub-flashcard-tip-placeholder" id="tip-placeholder" style="${card.tip ? 'display:none;' : ''}">+ Add a tip...</span>
                <input type="text" id="tip-input" class="hub-flashcard-tip-input" style="display:none;" placeholder="e.g. 'it's' = 'it is' contracted" autocomplete="off" maxlength="200">
                <span class="hub-flashcard-tip-hint" id="tip-hint" style="display:none;">Enter ↵ to save · Esc to cancel</span>
              </div>

              ${_frontImage(card, true)}

              <div class="cloze-sentence">
                <span>${_esc(card.clozeSentence.split('___')[0] || '')}</span>
                <input type="text" id="cloze-input" class="cyber-cloze-input" placeholder="Type answer..." autocomplete="off">
                <span>${_esc(card.clozeSentence.split('___')[1] || '')}</span>
              </div>
              <div class="cloze-actions">
                <button id="cloze-check-btn" class="cloze-btn cloze-btn-check">Check</button>
                <button id="cloze-reveal-btn" class="cloze-btn cloze-btn-reveal">Reveal (Give up)</button>
              </div>
              <div id="cloze-feedback"></div>
              <div id="cloze-diff-mask" class="hub-flashcard-diff-mask"></div>
            </div>
            ` : `
            <div class="card-face card-front card-state-${_cardState(card)}">
              ${_stateBadge(_cardState(card))}
              ${_frontImage(card)}
              <span class="${_termClass(card.term)}">${_esc(card.term)}</span>
              ${card.type ? '<span class="card-pos">' + _esc(card.type) + '</span>' : ''}
              ${card.phonetic ? '<span class="card-phonetic-front">' + _esc(card.phonetic) + '</span>' : ''}
              ${_phoneticToggle(card)}
              <span class="card-hint">Click to flip</span>
            </div>
            `}

            <!-- ============ BACK FACE ============ -->
            <div class="card-face card-back card-state-${_cardState(card)}">
              <div class="card-back-scroll">
                <!-- Header: word + type -->
                <div class="card-back-header">
                  <div class="card-back-header-left">
                    <span class="card-back-word">${_esc(card.term)}</span>
                    ${card.type ? `<span class="card-pos card-pos-back">${_esc(card.type)}</span>` : ''}
                  </div>
                </div>

                ${_renderCardBackContent(card, true)}
              </div><!-- /card-back-scroll -->
            </div><!-- /card-back -->
          </div><!-- /card-3d -->
        </div><!-- /card-stage -->

        <!-- Assessment Panel (hidden until card flips) -->
        <div class="srs-assessment-panel" id="srs-assessment-panel">
          <p class="srs-assessment-label">How well did you remember?</p>
          <div class="srs-assessment-row">
            ${SRS_BUTTONS.map(btn => {
              const deckSrs = deck && deck.srs ? deck.srs : null;
              const timeLabel = _getNextReviewLabel(btn.quality, card, deckSrs);
              const shortcutKey = btn.quality + 1; // 1=Again, 2=Hard, 3=Good, 4=Easy
              return `
                <button class="srs-assessment-btn" data-quality="${btn.cssQuality}" data-label="${btn.label}">
                  <span class="srs-time-badge">${timeLabel}</span>
                  <span class="srs-btn-label">${btn.label}</span>
                  <kbd class="shortcut-hint">${shortcutKey}</kbd>
                </button>
              `;
            }).join('')}
          </div>
        </div>

      </div>
    `;

    // If card was already flipped, restore flipped state
    if (_cardFlipped) {
      const card3d = _container.querySelector('#card-3d');
      if (card3d) card3d.classList.add('flipped');
      const panel = _container.querySelector('#srs-assessment-panel');
      if (panel) {
        // Small delay for the flip animation to start
        setTimeout(() => { if (panel) panel.classList.add('revealed'); }, 150);
      }
    }

    // ── CRITICAL: bind events AFTER DOM is ready ──
    // This MUST happen after innerHTML replaces the DOM tree.
    _bindStudyEvents(cur);

    // ── RELEASE THE HARD LOCK: only after the DOM is fully rendered
    //    and events are bound. This prevents any action from firing
    //    during the render window.
    _isProcessing = false;
    _studyLocked = false;
    _disableAllStudyButtons(false);
  }

  /* ==========================================================
     BIND STUDY SESSION EVENTS
     ── CRITICAL ARCHITECTURE (Memory Leak Prevention) ──

     1. GLOBAL HANDLERS (document-level): stored on window.* globals
        and ALWAYS cleaned up before re-attaching. Every call to
        _bindStudyEvents first REMOVES the old handler, then adds
        the new one. No accumulation.

     2. CONTAINER-LEVEL DELEGATION (_container click): stored in
        a module-scoped variable _studyClickDelegateHandler.
        Removed before re-attaching. This was THE primary leak —
        _container persists across renders, and every _bindStudyEvents
        call was adding a NEW listener without removing the old one.

     3. DOM-ELEMENT HANDLERS (card-3d, cloze-input, buttons): these
        are destroyed when _container.innerHTML is replaced, so they
        don't accumulate. But to be safe, we don't store references
        to stale elements.

     4. HARD LOCK (_isProcessing): every actionable handler checks
        _isProcessing on its VERY FIRST LINE and returns if true.
        This prevents any handler from firing during state transitions
        or while the next card is rendering.
     ========================================================== */

  function _bindStudyEvents(cur) {
    if (!_container || !cur) return;
    const deck = cur.deck;
    const cardIdx = cur.cardIdx;
    const deckLang = (deck && deck.language) || 'en';

    // ─────────────────────────────────────────────
    // STEP 0: CLEAN UP ALL PREVIOUS LISTENERS
    // This is the fix for the exponential counter bug.
    // Without this, each render adds N more handlers
    // and after K renders you get K× handlers firing.
    // ─────────────────────────────────────────────

    // 0a. Remove container-level delegated click handlers (THE PRIMARY LEAK)
    if (window._hubFlashcardStudyClickHandler) {
      _container.removeEventListener('click', window._hubFlashcardStudyClickHandler);
      delete window._hubFlashcardStudyClickHandler;
    }
    if (window._hubFlashcardTipClickHandler) {
      var oldTipContainer = _container.querySelector('#tip-container');
      if (oldTipContainer) oldTipContainer.removeEventListener('click', window._hubFlashcardTipClickHandler);
      delete window._hubFlashcardTipClickHandler;
    }
    if (window._hubFlashcardTipKeyHandler) {
      var oldTipInput = _container.querySelector('#tip-input');
      if (oldTipInput) oldTipInput.removeEventListener('keydown', window._hubFlashcardTipKeyHandler);
      delete window._hubFlashcardTipKeyHandler;
    }
    if (window._hubFlashcardTipBlurHandler) {
      var oldTipInputBlur = _container.querySelector('#tip-input');
      if (oldTipInputBlur) oldTipInputBlur.removeEventListener('blur', window._hubFlashcardTipBlurHandler);
      delete window._hubFlashcardTipBlurHandler;
    }

    // 0b. Remove document-level keyboard handlers
    if (window._hubFlashcardSpaceHandler) {
      document.removeEventListener('keydown', window._hubFlashcardSpaceHandler);
      delete window._hubFlashcardSpaceHandler;
    }
    if (window._hubFlashcardNumberHandler) {
      document.removeEventListener('keydown', window._hubFlashcardNumberHandler);
      delete window._hubFlashcardNumberHandler;
    }
    if (window._hubFlashcardStudyExtraKeyHandler) {
      document.removeEventListener('keydown', window._hubFlashcardStudyExtraKeyHandler);
      delete window._hubFlashcardStudyExtraKeyHandler;
    }

    // ─────────────────────────────────────────────
    // STEP 1: Query fresh DOM elements
    // (These are brand-new after innerHTML replacement)
    // ─────────────────────────────────────────────

    const card3d = _container.querySelector('#card-3d');
    const panel = _container.querySelector('#srs-assessment-panel');
    const clozeInput = _container.querySelector('#cloze-input');
    const isCloze = !!clozeInput;

    if (!card3d || !panel) return;

    if (isCloze) {
      // ═══════════════════════════════════════════
      // CLOZE MODE — with Smart Diff Mask + Tip Editing
      // ═══════════════════════════════════════════

      // Shared flip helper
      const _doFlip = () => {
        if (_cardFlipped || _studyLocked || _isProcessing) return;
        _cardFlipped = true;
        card3d.classList.add('flipped');
        setTimeout(() => { if (panel) panel.classList.add('revealed'); }, 150);
      };

      // Cloze card click → focus input (unless clicking tip area)
      card3d.addEventListener('click', (e) => {
        if (_isProcessing) return;
        if (!_cardFlipped && e.target !== clozeInput && !e.target.closest('.hub-flashcard-tip-container')) {
          clozeInput.focus();
        }
      });

      // Spacebar → focus input (unless editing tip)
      const spaceHandler = (e) => {
        if (_mode === 'silent-library') return;
        if (_isProcessing) return;
        if ((e.key === ' ' || e.key === 'Spacebar') && !_cardFlipped) {
          if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
          if (e.target === clozeInput) return;
          e.preventDefault();
          clozeInput.focus();
        }
      };
      document.addEventListener('keydown', spaceHandler);
      window._hubFlashcardSpaceHandler = spaceHandler;

      // ─────────────────────────────────────────────
      // 💡 TIP INLINE-EDITING LOGIC (EVENT DELEGATION)
      //
      // Uses event delegation on the static #tip-container so that
      // click listeners survive any content swaps.  Both #tip-text
      // and #tip-placeholder are ALWAYS rendered in the HTML — one
      // is hidden based on whether card.tip exists.  After save/
      // cancel we update their textContent and toggled display in
      // place without destroying elements, so the delegation path
      // works indefinitely.
      // ─────────────────────────────────────────────
      const tipContainerEl = _container.querySelector('#tip-container');
      const tipIconEl       = _container.querySelector('#tip-icon');
      const tipTextEl       = _container.querySelector('#tip-text');
      const tipPlaceholderEl = _container.querySelector('#tip-placeholder');
      const tipInputEl      = _container.querySelector('#tip-input');
      const tipHintEl       = _container.querySelector('#tip-hint');

      const _enterTipEditMode = () => {
        if (_isProcessing || _cardFlipped) return;
        var card = deck.cards[cardIdx];
        if (!card) return;
        var currentTip = card.tip || '';
        if (tipInputEl) {
          tipInputEl.value = currentTip;
          tipInputEl.style.display = 'block';
          tipInputEl.focus();
          if (currentTip) tipInputEl.select();
        }
        if (tipHintEl)   tipHintEl.style.display = 'block';
        if (tipTextEl)   tipTextEl.style.display = 'none';
        if (tipPlaceholderEl) tipPlaceholderEl.style.display = 'none';
        if (tipIconEl)   tipIconEl.style.opacity = '1';
        if (tipContainerEl) tipContainerEl.classList.add('hub-flashcard-tip-container--editing');
      };

      const _exitEditModeAndUpdateUI = (newTip) => {
        // Close the input
        if (tipInputEl)    tipInputEl.style.display = 'none';
        if (tipHintEl)     tipHintEl.style.display = 'none';
        if (tipContainerEl) tipContainerEl.classList.remove('hub-flashcard-tip-container--editing');

        if (newTip) {
          // Has content: show text, hide placeholder
          if (tipTextEl) {
            tipTextEl.textContent = newTip;
            tipTextEl.style.display = '';
          }
          if (tipPlaceholderEl) tipPlaceholderEl.style.display = 'none';
          if (tipIconEl) tipIconEl.style.opacity = '1';
        } else {
          // Empty: hide text, show placeholder
          if (tipTextEl) tipTextEl.style.display = 'none';
          if (tipPlaceholderEl) tipPlaceholderEl.style.display = '';
          if (tipIconEl) tipIconEl.style.opacity = '0.5';
        }
      };

      const _saveTipAndExit = () => {
        var card = deck.cards[cardIdx];
        if (!card) return;
        var newTipVal = tipInputEl ? tipInputEl.value.trim() : '';

        // Persist to card → deck → Firestore
        card.tip = newTipVal;
        if (deck && deck.cards[cardIdx]) {
          deck.cards[cardIdx] = card;
          _saveDecks();
        }

        _exitEditModeAndUpdateUI(newTipVal);

        // Return focus to cloze input
        setTimeout(function () { if (clozeInput) clozeInput.focus(); }, 50);
      };

      const _cancelTipEdit = () => {
        var card = deck.cards[cardIdx];
        _exitEditModeAndUpdateUI((card && card.tip) || '');
        setTimeout(function () { if (clozeInput) clozeInput.focus(); }, 50);
      };

      // ═══════════════════════════════════════════════════
      // EVENT DELEGATION: click on tip-container
      //
      // This single listener on the STATIC container handles
      // clicks on #tip-text AND #tip-placeholder, even after
      // their display toggles or textContent changes.  No need
      // to re-attach per-element listeners after save/cancel.
      // ═══════════════════════════════════════════════════
      if (tipContainerEl) {
        // Clean up previous delegation handler to prevent accumulation
        if (window._hubFlashcardTipClickHandler) {
          tipContainerEl.removeEventListener('click', window._hubFlashcardTipClickHandler);
          delete window._hubFlashcardTipClickHandler;
        }

        var tipClickHandler = function (e) {
          if (_isProcessing || _cardFlipped) return;
          // Only respond to clicks on the text/placeholder display elements
          // (not the input itself, not the icon)
          var target = e.target;
          if (!target) return;
          if (target.id === 'tip-text' || target.id === 'tip-placeholder') {
            _enterTipEditMode();
          }
        };
        tipContainerEl.addEventListener('click', tipClickHandler);
        window._hubFlashcardTipClickHandler = tipClickHandler;
      }

      // ── Tip input keyboard handlers ──
      if (tipInputEl) {
        // Clean up previous keydown handler on same element
        if (window._hubFlashcardTipKeyHandler && tipInputEl) {
          tipInputEl.removeEventListener('keydown', window._hubFlashcardTipKeyHandler);
        }
        var tipKeyHandler = function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            _saveTipAndExit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            _cancelTipEdit();
          }
        };
        tipInputEl.addEventListener('keydown', tipKeyHandler);
        window._hubFlashcardTipKeyHandler = tipKeyHandler;

        // Clean up previous blur handler
        if (window._hubFlashcardTipBlurHandler && tipInputEl) {
          tipInputEl.removeEventListener('blur', window._hubFlashcardTipBlurHandler);
        }
        var tipBlurHandler = function () {
          setTimeout(function () {
            if (tipInputEl && tipInputEl.style.display !== 'none') {
              _saveTipAndExit();
            }
          }, 100);
        };
        tipInputEl.addEventListener('blur', tipBlurHandler);
        window._hubFlashcardTipBlurHandler = tipBlurHandler;
      }

      // ─────────────────────────────────────────────
      // SMART DIFF MASK — Word-by-word comparison
      // ─────────────────────────────────────────────

      /**
       * Build the diff mask HTML by comparing user input against
       * the target answer word-by-word.
       *
       * Algorithm:
       *  1. Tokenize both strings into words (preserving original case & punctuation).
       *  2. For each position, if the user's word matches the target word
       *     (case-insensitive trimmed), wrap it in .correct-glow.
       *  3. Otherwise, show asterisks matching the target word's length,
       *     wrapped in .masked-char (punctuation preserved verbatim).
       *  4. If the user typed fewer words, show trailing targets as masked.
       */
      const _buildDiffMask = (userRaw, targetRaw) => {
        // Tokenize: split on whitespace but preserve punctuation as part of the token
        var userTokens = (userRaw || '').trim().split(/\s+/);
        var targetTokens = targetRaw.trim().split(/\s+/);

        var resultHtml = '';
        var maxLen = Math.max(userTokens.length, targetTokens.length);

        for (var i = 0; i < maxLen; i++) {
          if (i > 0) resultHtml += ' ';

          var targetWord = targetTokens[i] || '';
          var userWord = userTokens[i] || '';

          // Case-insensitive compare
          if (userWord.toLowerCase() === targetWord.toLowerCase()) {
            // ✅ CORRECT — glow green
            resultHtml += '<span class="correct-glow">' + _esc(targetWord) + '</span>';
          } else {
            // ❌ WRONG or MISSING — masked placeholder
            if (!targetWord) {
              // Extra user word beyond target length — show as dim stray
              resultHtml += '<span class="masked-stray">' + _esc(userWord) + '</span>';
            } else {
              // Build masked representation
              var masked = '';
              for (var c = 0; c < targetWord.length; c++) {
                var ch = targetWord.charAt(c);
                // Preserve punctuation characters visible
                if (/[.,;:'"!?\-–—()\[\]{}…\/&]/.test(ch)) {
                  masked += ch;
                } else {
                  masked += '*';
                }
              }
              resultHtml += '<span class="masked-char">' + _esc(masked) + '</span>';
            }
          }
        }

        return resultHtml;
      };

      const _checkCloze = () => {
        if (_cardFlipped || _studyLocked || _isProcessing) return;
        var card = deck.cards[cardIdx];
        if (!card) return;
        var userAnswer = (clozeInput.value || '').trim();
        var userNorm = userAnswer.toLowerCase().replace(/\s+/g, ' ');
        var correctNorm = (card.term || '').trim().toLowerCase().replace(/\s+/g, ' ');

        var feedback = _container.querySelector('#cloze-feedback');
        var diffMask = _container.querySelector('#cloze-diff-mask');

        // Clear any previous state
        if (diffMask) diffMask.innerHTML = '';
        if (feedback) feedback.className = '';
        clozeInput.classList.remove('cloze-input-correct-pulse', 'cloze-input-incorrect-shake');

        if (userNorm === correctNorm) {
          // ✅ PERFECT MATCH
          if (feedback) {
            feedback.textContent = '✓ Perfect!';
            feedback.className = 'cloze-feedback-correct';
          }
          clozeInput.classList.add('cloze-input-correct-pulse');
          setTimeout(() => { _doFlip(); }, 500);

          // Autoplay audio if enabled
          if (_autoplayAudio && card && card.term) {
            playPronunciation(card.term, deckLang);
          }
        } else {
          // ⚡ PARTIAL OR INCORRECT — show diff mask
          var maskHTML = _buildDiffMask(userAnswer, card.term);
          if (diffMask) {
            diffMask.innerHTML = maskHTML;
            diffMask.style.display = 'block';
            // Trigger animation
            diffMask.classList.remove('diff-mask-reveal');
            void diffMask.offsetWidth; // force reflow
            diffMask.classList.add('diff-mask-reveal');
          }

          if (feedback) {
            feedback.textContent = 'Keep going — check the hints below';
            feedback.className = 'cloze-feedback-partial';
          }

          clozeInput.classList.add('cloze-input-incorrect-shake');
          // Keep the user's text so they can see where they went wrong
          // Don't clear it — let them edit and retry
          clozeInput.focus();
          clozeInput.select();

          // Auto-remove shake class
          setTimeout(function () {
            clozeInput.classList.remove('cloze-input-incorrect-shake');
          }, 400);
        }
      };

      // Enter key on cloze input
      clozeInput.addEventListener('keydown', function (e) {
        if (_isProcessing) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          _checkCloze();
        }
      });

      // Check button
      var checkBtn = _container.querySelector('#cloze-check-btn');
      if (checkBtn) checkBtn.addEventListener('click', function () {
        if (_isProcessing) return;
        _checkCloze();
      });

      // Reveal button — show answer + flip
      var revealBtn = _container.querySelector('#cloze-reveal-btn');
      if (revealBtn) revealBtn.addEventListener('click', function () {
        if (_isProcessing || _cardFlipped) return;
        var feedback = _container.querySelector('#cloze-feedback');
        var diffMask = _container.querySelector('#cloze-diff-mask');
        if (diffMask) diffMask.innerHTML = '';
        if (feedback) {
          feedback.textContent = 'Card revealed';
          feedback.className = 'cloze-feedback-incorrect';
        }
        _doFlip();
      });

      // Focus input after render
      setTimeout(function () { if (clozeInput) clozeInput.focus(); }, 200);

    } else {
      // ═══════════════════════════════════════════
      // NORMAL MODE (click/space to flip)
      // ═══════════════════════════════════════════

      card3d.addEventListener('click', () => {
        if (_isProcessing || _cardFlipped || _studyLocked) return;
        _cardFlipped = true;
        card3d.classList.add('flipped');
        setTimeout(() => { if (panel) panel.classList.add('revealed'); }, 150);
      });

      const spaceHandler = (e) => {
        if (_mode === 'silent-library') return;
        if (_isProcessing || document.getElementById('card-editor-overlay')) return;
        if (e.key === ' ' || e.key === 'Spacebar') {
          if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
          e.preventDefault();
          if (!_cardFlipped && !_studyLocked) {
            _cardFlipped = true;
            card3d.classList.add('flipped');
            setTimeout(() => { if (panel) panel.classList.add('revealed'); }, 150);
          }
        }
      };
      document.addEventListener('keydown', spaceHandler);
      window._hubFlashcardSpaceHandler = spaceHandler;
    }

    // ═══════════════════════════════════════════
    // NUMBER KEYS 1-4 → rate card (document-level)
    // CRITICAL GUARD: Only trigger when assessment panel is visible
    // and user is NOT typing in an input/textarea
    // ═══════════════════════════════════════════
    const numberHandler = (e) => {
      if (_isProcessing || document.getElementById('card-editor-overlay')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      // CRITICAL GUARD: Only respond if the SRS assessment panel is visible (has .revealed class)
      const panel = _container?.querySelector('#srs-assessment-panel');
      if (!_cardFlipped || _studyLocked || !panel || !panel.classList.contains('revealed')) return;

      const keyMap = { '1': QUALITY.AGAIN, '2': QUALITY.HARD, '3': QUALITY.GOOD, '4': QUALITY.EASY };
      const quality = keyMap[e.key];
      if (quality !== undefined) {
        e.preventDefault();

        // Visual feedback: add pressed state to the corresponding button
        const btn = panel.querySelector(`.srs-assessment-btn[data-quality="${keyMap[e.key]}"]`);
        if (btn) {
          btn.classList.add('srs-btn-pressed');
          setTimeout(() => btn.classList.remove('srs-btn-pressed'), 100);
        }

        _handleAssessment(quality, cur);
      }
    };
    document.addEventListener('keydown', numberHandler);
    window._hubFlashcardNumberHandler = numberHandler;

    // Keyboard Z (Undo) & E (Inline Edit)
    const extraKeyHandler = (e) => {
      if (_mode === 'silent-library') return;
      if (_isProcessing || document.getElementById('card-editor-overlay')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      var k = (e.key || '').toLowerCase();
      if (k === 'z' && _studyUndoStack.length > 0) {
        e.preventDefault();
        _undoLastAssessment();
      } else if (k === 'e' && cur && cur.card) {
        e.preventDefault();
        _showCardEditorModal(cur.card, false, { deckId: cur.deckId, cardIdx: cur.cardIdx });
      }
    };
    document.addEventListener('keydown', extraKeyHandler);
    window._hubFlashcardStudyExtraKeyHandler = extraKeyHandler;

    // ═══════════════════════════════════════════
    // ASSESSMENT BUTTON CLICKS — delegated on _container
    // ═══════════════════════════════════════════
    const studyClickHandler = function (e) {
      if (_isProcessing || _studyLocked) return;        // HARD LOCK — first line
      var btn = e.target.closest('.srs-assessment-btn');
      if (!btn) return;
      var quality = parseInt(btn.dataset.quality, 10);
      if (isNaN(quality)) return;
      _handleAssessment(quality, cur);
    };
    _container.addEventListener('click', studyClickHandler);
    window._hubFlashcardStudyClickHandler = studyClickHandler;  // store for cleanup

    // Study HUD: Undo & Inline Edit
    const btnUndo = _container.querySelector('#btn-study-undo');
    if (btnUndo) btnUndo.addEventListener('click', () => {
      if (_isProcessing) return;
      _undoLastAssessment();
    });

    const btnEditStudy = _container.querySelector('#btn-study-edit');
    if (btnEditStudy) btnEditStudy.addEventListener('click', () => {
      if (_isProcessing || !cur || !cur.card) return;
      _showCardEditorModal(cur.card, false, { deckId: cur.deckId, cardIdx: cur.cardIdx });
    });

    // End session button
    const btnEnd = _container.querySelector('#btn-end-session');
    if (btnEnd) {
      btnEnd.addEventListener('click', () => {
        if (_isProcessing) return;
        _studyQueue = [];
        _studyVaultMode = null;
        _studyUndoStack = [];
        _sessionResults = [];
        _mode = 'library';
        _activeDeckId = null;
        _cardFlipped = false;
        _isProcessing = false;
        _renderApp();
      });
    }

    // Speaker buttons (TTS) — event delegation
    if (_container) {
      _container.querySelectorAll('.hub-flashcard-speaker-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          if (_isProcessing) return;
          e.stopPropagation();
          var term = btn.dataset.speakerTerm;
          if (term) {
            btn.classList.add('speaking');
            playPronunciation(term, btn.dataset.speakerLang || deckLang);
            var removeSpeaking = function () { btn.classList.remove('speaking'); };
            if (window.speechSynthesis) {
              var cleanup = function () {
                window.speechSynthesis.removeEventListener('end', cleanup);
                window.speechSynthesis.removeEventListener('error', cleanup);
                removeSpeaking();
              };
              window.speechSynthesis.addEventListener('end', cleanup);
              window.speechSynthesis.addEventListener('error', cleanup);
            } else {
              setTimeout(removeSpeaking, 1500);
            }
          }
        });
      });
    }
  }

  /* ───────────────────────────────────────────────
     Disable/enable all study action buttons
     Prevents phantom double-click ghost advances
     ─────────────────────────────────────────────── */
  function _disableAllStudyButtons(disable) {
    if (!_container) return;
    var btns = _container.querySelectorAll(
      '.srs-assessment-btn, .cloze-btn, #btn-end-session, #btn-study-undo, #btn-study-edit'
    );
    btns.forEach(function (b) {
      if (b.id === 'btn-study-undo' && !disable) {
        b.disabled = _studyUndoStack.length === 0;
      } else {
        b.disabled = disable;
      }
      b.style.pointerEvents = disable ? 'none' : '';
      b.style.opacity = disable ? '0.5' : '';
    });
  }

  /* ==========================================================
     HANDLE ASSESSMENT (SM-2 update + advance queue)
     ========================================================== */

  function _handleAssessment(quality, item) {
    if (!_container) return;

    // ═══════════════════════════════════════════════════
    // HARD LOCK — FIRST LINE CHECK
    // ═══════════════════════════════════════════════════
    if (_isProcessing || _studyLocked) return;
    _isProcessing = true;
    _studyLocked = true;
    _disableAllStudyButtons(true);

    const resolved = _resolveQueueItem(item);
    const head = _resolveQueueItem(_studyQueue[0]);
    if (!resolved || !head || resolved.deckId !== head.deckId || resolved.cardIdx !== head.cardIdx) {
      _isProcessing = false;
      _studyLocked = false;
      _disableAllStudyButtons(false);
      return;
    }

    const deck = resolved.deck;
    const cardIdx = resolved.cardIdx;
    const card = resolved.card;
    const isAgain = (quality === QUALITY.AGAIN);

    // Capture review state & undo snapshot BEFORE mutating
    const wasNew = _isNewCard(card);
    const wasGrad = (card.repetition || 0) >= 1;
    const spentMs = _cardShownAt ? Math.min(Date.now() - _cardShownAt, 120000) : 0;

    _studyUndoStack.push({
      deckId: deck.id,
      cardIdx: cardIdx,
      prevCard: JSON.parse(JSON.stringify(card)),
      wasAgain: isAgain,
      quality: quality,
      spentMs: spentMs,
      dayKey: _dayKey(),
      wasNew: wasNew,
      wasGrad: wasGrad,
      prevStats: _sessionStats ? Object.assign({}, _sessionStats) : null,
      prevResults: _sessionResults.slice()
    });
    if (_studyUndoStack.length > 30) _studyUndoStack.shift();

    // Remove the current card from the front of the queue
    _studyQueue.shift();

    _recordReview(deck.id, quality, wasNew, wasGrad, spentMs);

    // Apply SRS algorithm — use deck-level override if present
    const deckSrs = deck.srs || null;
    const updated = calculateSRS(quality, card, isAgain, deckSrs);
    deck.cards[cardIdx] = updated;
    _saveDecks();

    // Track stats — incremented ONCE per assessment
    if (_sessionStats) {
      _sessionStats.ms = (_sessionStats.ms || 0) + spentMs;
      _sessionStats.reviewed++;
      if (isAgain) _sessionStats.again++;
      else if (quality === QUALITY.HARD) _sessionStats.hard++;
      else _sessionStats.correct++;
    }
    _sessionResults.push(isAgain ? 'again' : (quality === QUALITY.HARD ? 'hard' : 'good'));

    // If "Again", re-add to the end of the queue for additional practice
    if (isAgain) {
      _studyQueue.push({ deckId: deck.id, cardIdx: cardIdx });
    }

    // Update reviewed count in dashboard
    _incrementReviewed();

    // Reset flip state BEFORE rendering next card
    _cardFlipped = false;

    if (_studyQueue.length === 0) {
      _isProcessing = false;
      _studyLocked = false;
      _disableAllStudyButtons(false);
      _renderCompletionScreen();
    } else {
      _renderStudySession();
      _container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function _undoLastAssessment() {
    if (_isProcessing || _studyLocked || _studyUndoStack.length === 0) return;
    var snap = _studyUndoStack.pop();
    var targetDeck = _decks.find(function (d) { return d.id === snap.deckId; });
    if (!targetDeck || !targetDeck.cards[snap.cardIdx]) return;

    targetDeck.cards[snap.cardIdx] = snap.prevCard;
    if (snap.wasAgain && _studyQueue.length > 0) {
      var tail = _studyQueue[_studyQueue.length - 1];
      if (tail && tail.deckId === snap.deckId && tail.cardIdx === snap.cardIdx) {
        _studyQueue.pop();
      }
    }
    _studyQueue.unshift({ deckId: snap.deckId, cardIdx: snap.cardIdx });

    if (snap.prevStats) _sessionStats = Object.assign({}, snap.prevStats);
    _sessionResults = snap.prevResults ? snap.prevResults.slice() : [];

    // Reverse today's daily stats entry cleanly
    var day = _stats && _stats.daily && _stats.daily[snap.dayKey];
    if (day) {
      if (day.n > 0) day.n--;
      if (snap.quality === QUALITY.AGAIN && day.a > 0) day.a--;
      else if (snap.quality === QUALITY.HARD && day.h > 0) day.h--;
      else if (snap.quality === QUALITY.GOOD && day.g > 0) day.g--;
      else if (snap.quality === QUALITY.EASY && day.e > 0) day.e--;
      day.ms = Math.max(0, (day.ms || 0) - Math.max(0, Math.round(snap.spentMs || 0)));
      if (snap.wasNew && day.nw > 0) day.nw--;
      if (snap.wasGrad) {
        if (day.rv > 0) day.rv--;
        if (snap.quality === QUALITY.AGAIN && day.rva > 0) day.rva--;
      }
      if (day.decks && day.decks[snap.deckId]) {
        var dd = day.decks[snap.deckId];
        if (dd.n > 0) dd.n--;
        if (snap.wasNew && dd.nw > 0) dd.nw--;
        if (snap.wasGrad && dd.rv > 0) dd.rv--;
      }
    }

    _saveDecks();
    _saveStats();
    _cardFlipped = false;
    _mode = 'study';
    _renderStudySession();
    _showToast(_('fc', 'undoneToast'));
  }

  /* ==========================================================
     STATE 2b — COMPLETION SCREEN
     ========================================================== */

  function _renderCompletionScreen() {
    if (!_container) return;

    const stats = _sessionStats || { reviewed: 0, correct: 0, hard: 0, again: 0 };
    const deck = _getActiveDeck();
    const isVault = !!_studyVaultMode;
    const total = stats.reviewed;
    let icon, title, subtitle;

    if (total === 0) {
      icon = '📭';
      title = 'No cards to review';
      subtitle = 'Check back later when cards are due for review.';
    } else if (stats.correct === total) {
      icon = '🏆';
      title = 'Perfect Score!';
      subtitle = `All ${total} card${total !== 1 ? 's' : ''} answered correctly. Outstanding memory!`;
    } else if (stats.correct >= total * 0.7) {
      icon = '👍';
      title = 'Great Session!';
      subtitle = `${stats.correct} of ${total} correct. Keep up the good work.`;
    } else {
      icon = '📚';
      title = 'Session Complete';
      subtitle = `${stats.correct} of ${total} correct. Practice makes perfect — keep at it!`;
    }

    let dueNow = 0, heldBack = 0;
    if (isVault) {
      _decks.forEach(function (d) {
        if ((d.language || 'en') !== _studyVaultMode) return;
        const dd = _countDueCards(d);
        const dr = _countDueCardsRaw(d);
        dueNow += dd;
        heldBack += Math.max(0, dr - dd);
      });
    } else if (deck) {
      dueNow = _countDueCards(deck);
      heldBack = Math.max(0, _countDueCardsRaw(deck) - dueNow);
    }
    const tomorrowCount = _calcForecast(2)[1];
    const secs = Math.round((stats.ms || 0) / 1000);
    const timeLabel = secs >= 60 ? Math.floor(secs / 60) + 'm ' + String(secs % 60).padStart(2, '0') + 's' : secs + 's';
    _flushStats();

    _container.innerHTML = `
      <div class="tab-content flashcard-app srs-completion">
        <div class="srs-completion-icon">${icon}</div>
        <h2 class="srs-completion-title">${title}</h2>
        <p class="srs-completion-subtitle">${subtitle}</p>

        ${total > 0 ? `
        <div class="srs-completion-stats">
          <div class="srs-completion-stat">
            <span class="srs-completion-stat-val good">${stats.correct}</span>
            <span class="srs-completion-stat-lbl">Correct</span>
          </div>
          <div class="srs-completion-stat">
            <span class="srs-completion-stat-val ok">${stats.hard}</span>
            <span class="srs-completion-stat-lbl">Hard</span>
          </div>
          <div class="srs-completion-stat">
            <span class="srs-completion-stat-val" style="color:var(--danger);">${stats.again}</span>
            <span class="srs-completion-stat-lbl">Again</span>
          </div>
        </div>
        ` : ''}

        <!-- Next due count -->
        <p style="font-family:var(--font-mono);font-size:0.72rem;color:var(--text-muted);margin-top:var(--space-sm);">
          ${dueNow} card${dueNow !== 1 ? 's' : ''} due now${isVault ? ` (${_studyVaultMode.toUpperCase()} ${_esc(_('fc', 'vaultSession'))})` : (deck ? ` in "${_esc(deck.title)}"` : '')}
          ${heldBack > 0 ? ` · +${heldBack} ${_esc(_('fc', 'heldBack'))}` : ''}
          ${total > 0 ? ` · ${_esc(_('fc', 'timeSpentLabel'))} ${timeLabel}` : ''}
          · ${tomorrowCount} ${_esc(_('fc', 'dueTomorrowLabel'))}
        </p>

        <div style="display:flex;gap:var(--space-md);margin-top:var(--space-lg);flex-wrap:wrap;justify-content:center;">
          <button class="btn btn-primary" id="btn-back-to-library">
            ⬅ Back to Decks
          </button>
          ${dueNow > 0 ? `
          <button class="srs-btn-study" id="btn-study-again">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor">
              <polygon points="4,2 14,9 4,16"/>
            </svg>
            ${isVault ? _esc(_('fc', 'keepStudyingVault')) : 'Keep Studying'}
          </button>
          ` : ''}
          ${dueNow === 0 && heldBack > 0 ? `
          <button class="srs-btn-study" id="btn-study-extra">
            ${_esc(_('fc', 'studyMoreBtn'))} (${heldBack})
          </button>
          ` : ''}
        </div>
      </div>
    `;

    // Bind events
    const btnExtra = _container.querySelector('#btn-study-extra');
    if (btnExtra) btnExtra.addEventListener('click', () => {
      if (isVault) _startVaultStudySession(_studyVaultMode, true);
      else _startStudySession(true);
    });
    const btnDash = _container.querySelector('#btn-back-to-library');
    if (btnDash) btnDash.addEventListener('click', () => {
      _mode = 'library';
      _activeDeckId = null;
      _studyVaultMode = null;
      _studyUndoStack = [];
      _sessionResults = [];
      _sessionStats = null;
      _renderApp();
    });

    const btnAgain = _container.querySelector('#btn-study-again');
    if (btnAgain) btnAgain.addEventListener('click', () => {
      if (isVault) _startVaultStudySession(_studyVaultMode);
      else _startStudySession();
    });
  }

  /* ==========================================================
     STATE 3 — BROWSE MODE (Deck-specific Browse & Edit)
     Shows cards from the active deck only.
     ========================================================== */

  function _getFilteredCardIndices(deck) {
    var cards = (deck && deck.cards) || [];
    var q = (_browseQuery || '').trim().toLowerCase();
    var f = _browseFilter || 'all';
    var now = Date.now();
    var out = [];
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (!c) continue;
      var st = _cardState(c);
      if (f === 'due' && !((c.nextReviewDate || 0) <= now)) continue;
      else if (f === 'struggling' && st !== 'struggling') continue;
      else if (f === 'new' && st !== 'new') continue;
      else if (f === 'learning' && st !== 'learning') continue;
      else if (f === 'mature' && st !== 'mature') continue;
      else if (f === 'image' && !_fcImageSrc(c.imageUrl)) continue;

      if (q) {
        var hay = [
          c.term || '',
          c.vietnamese || '',
          c.phonetic || '',
          Array.isArray(c.describe) ? c.describe.join(' ') : '',
          Array.isArray(c.note) ? c.note.join(' ') : ''
        ].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) continue;
      }
      out.push(i);
    }
    return out;
  }

  function _browseListRowsHtml(cards, filtered, curRealIdx) {
    if (!filtered.length) {
      return '<div class="fc-browse-empty">' + _esc(_('fc', 'noMatchingCards')) + '</div>';
    }
    return filtered.map(function (idx) {
      var c = cards[idx];
      var st = _cardState(c);
      var dueTxt = _formatDueDate(c.nextReviewDate || 0);
      var active = idx === curRealIdx ? ' is-active' : '';
      return '<button type="button" class="fc-browse-row' + active + '" data-card-index="' + idx + '">' +
        '<span class="fc-browse-dot" data-state="' + st + '" aria-hidden="true"></span>' +
        '<span class="fc-browse-row-main">' +
          '<strong class="fc-browse-row-term">' + _esc(c.term) + '</strong>' +
          '<span class="fc-browse-row-sub">' + _esc(c.vietnamese || c.phonetic || '') + '</span>' +
        '</span>' +
        '<span class="fc-browse-row-due">' + _esc(dueTxt) + '</span>' +
      '</button>';
    }).join('');
  }

  function _browseCardStageHtml(card, filtered, realIdx, withDots) {
    if (!card) {
      return '<div class="fc-browse-empty">' + _esc(_('fc', 'noMatchingCards')) + '</div>';
    }
    var pos = filtered.indexOf(realIdx);
    if (pos < 0) pos = 0;
    var dueLabel = _formatDueDate(card.nextReviewDate || 0);
    var intervalLabel = _formatInterval(card.interval || 0);
    var easeLabel = (card.easeFactor || 2.5).toFixed(1);
    var lapsesLabel = String(card.lapses || 0);

    return `
      <div class="card-stage" id="card-stage">
        <div class="card-3d" id="card-3d">
          <!-- ============ FRONT FACE ============ -->
          <div class="card-face card-front card-state-${_cardState(card)}">
            ${_stateBadge(_cardState(card))}
            ${_frontImage(card)}
            <span class="${_termClass(card.term)}">${_esc(card.term)}</span>
            ${card.type ? `<span class="card-pos">${_esc(card.type)}</span>` : ''}
            ${card.phonetic ? `<span class="card-phonetic-front">${_esc(card.phonetic)}</span>` : ''}
            ${_phoneticToggle(card)}
            <span class="card-hint">Click to flip</span>
          </div>

          <!-- ============ BACK FACE ============ -->
          <div class="card-face card-back card-state-${_cardState(card)}">
            <div class="card-back-scroll">
              <div class="card-back-header">
                <div class="card-back-header-left">
                  <span class="card-back-word">${_esc(card.term)}</span>
                  ${card.type ? `<span class="card-pos card-pos-back">${_esc(card.type)}</span>` : ''}
                </div>
                <button class="card-flip-back-btn" title="Flip back" aria-label="Flip card back">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M3 8h10M7 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </button>
              </div>

              ${_renderCardBackContent(card, true)}

              <div class="srs-info-footer">
                <div class="srs-info-item">
                  <span class="srs-info-item-label">Due</span>
                  <span class="srs-info-item-value">${dueLabel}</span>
                </div>
                <div class="srs-info-item">
                  <span class="srs-info-item-label">Interval</span>
                  <span class="srs-info-item-value">${intervalLabel}</span>
                </div>
                <div class="srs-info-item">
                  <span class="srs-info-item-label">Ease</span>
                  <span class="srs-info-item-value">${easeLabel}×</span>
                </div>
                <div class="srs-info-item">
                  <span class="srs-info-item-label">Lapses</span>
                  <span class="srs-info-item-value">${lapsesLabel}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="deck-nav fc-browse-nav">
        <button class="deck-btn" id="btn-prev" ${pos <= 0 ? 'disabled' : ''}>◀</button>
        <span class="deck-counter">${pos + 1} / ${filtered.length}</span>
        <button class="deck-btn" id="btn-next" ${pos >= filtered.length - 1 ? 'disabled' : ''}>▶</button>
      </div>

      ${withDots && filtered.length <= 28 ? `
      <div class="deck-dots" id="deck-dots">
        ${filtered.map(function (realI) {
          return '<span class="deck-dot' + (realI === realIdx ? ' active' : '') + '" data-index="' + realI + '"></span>';
        }).join('')}
      </div>` : ''}

      <div class="btn-group fc-browse-card-actions">
        <button class="btn btn-danger" id="btn-delete-card">
          🗑 Delete Card
        </button>
        <button class="btn btn-edit-card" id="btn-edit-card">
          ✏️ Edit Card
        </button>
      </div>
    `;
  }

  function _renderBrowseMode() {
    if (!_container) return;

    const deck = _getActiveDeck();
    const cards = _getActiveCards();

    // --- If no deck found, fall back to library ---
    if (!deck) {
      _mode = 'library';
      _renderApp();
      return;
    }

    // --- If no cards, show empty state ---
    if (cards.length === 0) {
      _container.innerHTML = `
        <div class="tab-content flashcard-app">
          <div class="flashcard-header">
            <button class="btn btn-ghost" id="btn-back-to-library" style="padding:6px 14px;">⬅ Back to Decks</button>
            <h2 class="section-header" style="margin-bottom:0;">${_esc(deck.title)}</h2>
            <button class="hub-flashcard-ai-settings-btn" id="btn-ai-settings-empty" title="Advanced AI Settings" aria-label="Advanced AI Settings">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <circle cx="9" cy="9" r="2.5" stroke="currentColor" stroke-width="1.3"/>
                <path d="M9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.6 3.6l1.4 1.4M13 13l1.4 1.4M3.6 14.4l1.4-1.4M13 5l1.4-1.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
              </svg>
            </button>
          </div>
          <div class="empty-state">
            <div class="empty-state-icon">🃏</div>
            <h3>No flashcards yet</h3>
            <p>Add your first vocabulary card with AI or manually.</p>
            <div class="btn-group" style="justify-content:center;">
              <button class="btn btn-primary" id="btn-add-ai-empty">✨ AI Generate</button>
              <button class="btn btn-manual-add" id="btn-add-manual-empty">✍️ Manual Add</button>
            </div>
          </div>
        </div>
      `;
      const btnBack = _container.querySelector('#btn-back-to-library');
      if (btnBack) btnBack.addEventListener('click', () => { _mode = 'library'; _activeDeckId = null; _renderApp(); });
      const btnAi = _container.querySelector('#btn-add-ai-empty');
      if (btnAi) btnAi.addEventListener('click', _showAddForm);
      const btnManual = _container.querySelector('#btn-add-manual-empty');
      if (btnManual) btnManual.addEventListener('click', () => _showCardEditorModal(null));
      return;
    }

    var filtered = _getFilteredCardIndices(deck);
    if (filtered.length > 0 && filtered.indexOf(_currentIndex) === -1) {
      _currentIndex = filtered[0];
    }
    if (_currentIndex >= cards.length || _currentIndex < 0) {
      _currentIndex = filtered.length > 0 ? filtered[0] : 0;
    }
    const activeCard = filtered.length > 0 ? cards[_currentIndex] : null;

    var now = Date.now();
    var counts = {
      all: cards.length,
      due: cards.filter(function (c) { return (c.nextReviewDate || 0) <= now; }).length,
      struggling: cards.filter(function (c) { return _cardState(c) === 'struggling'; }).length,
      new: cards.filter(function (c) { return _cardState(c) === 'new'; }).length,
      learning: cards.filter(function (c) { return _cardState(c) === 'learning'; }).length,
      mature: cards.filter(function (c) { return _cardState(c) === 'mature'; }).length,
      image: cards.filter(function (c) { return !!(c.imageUrl && String(c.imageUrl).trim()); }).length
    };
    var filters = [
      ['all', _('fc', 'filterAll')],
      ['due', _('fc', 'filterDue')],
      ['struggling', _('fc', 'filterStruggling')],
      ['new', _('fc', 'stateNew')],
      ['learning', _('fc', 'stateLearning')],
      ['mature', _('fc', 'stateMature')],
      ['image', _('fc', 'filterImage')]
    ];

    _container.innerHTML = `
      <div class="tab-content flashcard-app fc-studio-browse" style="align-items:stretch;">
        <!-- Header row -->
        <div class="flashcard-header fc-browse-header" style="max-width:100%;">
          <button class="btn btn-ghost" id="btn-back-to-library" style="padding:6px 14px;">⬅ ${_esc(_('fc', 'backShort'))}</button>
          <div class="fc-browse-title-wrap">
            <h2 class="section-header" style="margin-bottom:2px;">${_esc(deck.title)}</h2>
            <span class="fc-browse-count">${cards.length} card${cards.length !== 1 ? 's' : ''} · ${counts.due} ${_esc(_('fc', 'cardsDue'))}</span>
          </div>
          <div class="btn-group fc-browse-top-actions">
            <div class="fc-view-seg" role="group" aria-label="View mode">
              <button type="button" class="fc-view-btn${_browseView === 'split' ? ' is-active' : ''}" data-browse-view="split">${_esc(_('fc', 'browseSplit'))}</button>
              <button type="button" class="fc-view-btn${_browseView === 'carousel' ? ' is-active' : ''}" data-browse-view="carousel">${_esc(_('fc', 'browseCarousel'))}</button>
            </div>
            <button class="btn btn-primary btn-sm" id="btn-add-card-ai">✨ AI Generate</button>
            <button class="btn btn-manual-add btn-sm" id="btn-add-card-manual">✍️ Manual Add</button>
            <button class="hub-flashcard-ai-settings-btn" id="btn-ai-settings" title="Advanced AI Settings" aria-label="Advanced AI Settings">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <circle cx="9" cy="9" r="2.5" stroke="currentColor" stroke-width="1.3"/>
                <path d="M9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.6 3.6l1.4 1.4M13 13l1.4 1.4M3.6 14.4l1.4-1.4M13 5l1.4-1.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Search & Filter Toolbar -->
        <div class="fc-browse-toolbar glass-card">
          <div class="fc-search-wrap fc-browse-search-wrap">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="text" id="fc-browse-search" class="fc-search-input" value="${_esc(_browseQuery)}" placeholder="${_esc(_('fc', 'searchCards'))}" autocomplete="off">
            <button type="button" class="fc-search-clear" id="fc-browse-search-clear" ${_browseQuery ? '' : 'hidden'} aria-label="Clear">×</button>
          </div>
          <div class="fc-browse-filters">
            ${filters.map(function (f) {
              var id = f[0], lbl = f[1];
              return '<button type="button" class="fc-filter-pill' + (_browseFilter === id ? ' is-active' : '') + '" data-bfilter="' + id + '">' +
                _esc(lbl) + ' <span>' + counts[id] + '</span></button>';
            }).join('')}
          </div>
        </div>

        ${_browseView === 'split' ? `
          <div class="fc-browse-split">
            <div class="fc-browse-list glass-card" id="fc-browse-list">
              ${_browseListRowsHtml(cards, filtered, _currentIndex)}
            </div>
            <div class="fc-browse-inspector" id="fc-browse-inspector">
              ${_browseCardStageHtml(activeCard, filtered, _currentIndex, false)}
            </div>
          </div>
        ` : `
          <div class="fc-browse-carousel" id="fc-browse-inspector">
            ${_browseCardStageHtml(activeCard, filtered, _currentIndex, true)}
          </div>
        `}
      </div>
    `;

    _bindBrowseEvents();
  }

  /* ==========================================================
     BIND BROWSE MODE EVENTS (Deck-scoped)
     ========================================================== */

  function _bindBrowseEvents() {
    if (!_container) return;

    const deck = _getActiveDeck();
    const cards = _getActiveCards();
    const deckLang = (deck && deck.language) || 'en';

    const _bindInspectorControls = () => {
      const insp = _container.querySelector('#fc-browse-inspector');
      if (!insp) return;
      const filtered = _getFilteredCardIndices(deck);

      const card3d = insp.querySelector('#card-3d');
      if (card3d) {
        card3d.addEventListener('click', () => {
          card3d.classList.toggle('flipped');
        });
      }

      const flipBackBtn = insp.querySelector('.card-flip-back-btn');
      if (flipBackBtn) {
        flipBackBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const c = insp.querySelector('#card-3d');
          if (c) c.classList.remove('flipped');
        });
      }

      const scrollArea = insp.querySelector('.card-back-scroll');
      if (scrollArea) {
        scrollArea.addEventListener('click', (e) => {
          e.stopPropagation();
        });
      }

      const btnPrev = insp.querySelector('#btn-prev');
      const btnNext = insp.querySelector('#btn-next');
      if (btnPrev) btnPrev.addEventListener('click', () => {
        var pos = filtered.indexOf(_currentIndex);
        if (pos > 0) { _currentIndex = filtered[pos - 1]; _refreshSplitOrFull(); }
      });
      if (btnNext) btnNext.addEventListener('click', () => {
        var pos = filtered.indexOf(_currentIndex);
        if (pos >= 0 && pos < filtered.length - 1) { _currentIndex = filtered[pos + 1]; _refreshSplitOrFull(); }
      });

      const btnDelete = insp.querySelector('#btn-delete-card');
      if (btnDelete) btnDelete.addEventListener('click', () => {
        if (!cards[_currentIndex]) return;
        if (confirm(`Delete "${cards[_currentIndex].term}"?`)) {
          if (!deck) return;
          deck.cards.splice(_currentIndex, 1);
          _saveDecks();
          if (_currentIndex >= deck.cards.length) _currentIndex = Math.max(0, deck.cards.length - 1);
          if (deck.cards.length === 0) _renderBrowseMode();
          else _renderApp();
        }
      });

      const btnEdit = insp.querySelector('#btn-edit-card');
      if (btnEdit) btnEdit.addEventListener('click', () => {
        if (cards[_currentIndex]) _showCardEditorModal(cards[_currentIndex]);
      });

      insp.querySelectorAll('.hub-flashcard-speaker-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var term = btn.dataset.speakerTerm;
          if (term) {
            btn.classList.add('speaking');
            playPronunciation(term, deckLang);
            var removeSpeaking = function () { btn.classList.remove('speaking'); };
            if (window.speechSynthesis) {
              var cleanup = function () {
                window.speechSynthesis.removeEventListener('end', cleanup);
                window.speechSynthesis.removeEventListener('error', cleanup);
                removeSpeaking();
              };
              window.speechSynthesis.addEventListener('end', cleanup);
              window.speechSynthesis.addEventListener('error', cleanup);
            } else {
              setTimeout(removeSpeaking, 1500);
            }
          }
        });
      });
    };

    const _refreshSplitOrFull = () => {
      if (_browseView === 'split') {
        const listEl = _container.querySelector('#fc-browse-list');
        const inspEl = _container.querySelector('#fc-browse-inspector');
        if (listEl && inspEl) {
          const filtered = _getFilteredCardIndices(deck);
          if (filtered.length > 0 && filtered.indexOf(_currentIndex) === -1) {
            _currentIndex = filtered[0];
          }
          const activeCard = filtered.length > 0 ? cards[_currentIndex] : null;
          listEl.innerHTML = _browseListRowsHtml(cards, filtered, _currentIndex);
          inspEl.innerHTML = _browseCardStageHtml(activeCard, filtered, _currentIndex, false);
          _bindInspectorControls();
          return;
        }
      }
      _renderBrowseMode();
    };

    _bindInspectorControls();

    // Back to library
    const btnBack = _container.querySelector('#btn-back-to-library');
    if (btnBack) btnBack.addEventListener('click', () => {
      _mode = 'library';
      _activeDeckId = null;
      _currentIndex = 0;
      _browseQuery = '';
      _browseFilter = 'all';
      _renderApp();
    });

    // View mode toggle (Split vs Carousel)
    _container.querySelectorAll('[data-browse-view]').forEach(function (vb) {
      vb.addEventListener('click', function () {
        var nextView = vb.getAttribute('data-browse-view');
        if (nextView && nextView !== _browseView) {
          _browseView = nextView;
          _renderBrowseMode();
        }
      });
    });

    // Search input (keeps focus cleanly while updating list + inspector)
    const searchInp = _container.querySelector('#fc-browse-search');
    const searchClr = _container.querySelector('#fc-browse-search-clear');
    if (searchInp) {
      searchInp.addEventListener('input', () => {
        _browseQuery = searchInp.value;
        if (searchClr) searchClr.hidden = !_browseQuery;
        _refreshSplitOrFull();
      });
    }
    if (searchClr) {
      searchClr.addEventListener('click', () => {
        _browseQuery = '';
        if (searchInp) { searchInp.value = ''; searchInp.focus(); }
        searchClr.hidden = true;
        _refreshSplitOrFull();
      });
    }

    // Filter pills
    _container.querySelectorAll('[data-bfilter]').forEach(function (fp) {
      fp.addEventListener('click', function () {
        _browseFilter = fp.getAttribute('data-bfilter') || 'all';
        _container.querySelectorAll('[data-bfilter]').forEach(function (x) {
          x.classList.toggle('is-active', x === fp);
        });
        _refreshSplitOrFull();
      });
    });

    // Add card buttons (AI + Manual + AI Settings)
    const btnAddAi = _container.querySelector('#btn-add-card-ai');
    if (btnAddAi) btnAddAi.addEventListener('click', _showAddForm);
    const btnAddManual = _container.querySelector('#btn-add-card-manual');
    if (btnAddManual) btnAddManual.addEventListener('click', () => _showCardEditorModal(null));
    const btnAiSettings = _container.querySelector('#btn-ai-settings, #btn-ai-settings-empty');
    if (btnAiSettings) btnAiSettings.addEventListener('click', _showAISettingsModal);

    // Keyboard nav — clean up any previous listener to prevent accumulation
    if (window._hubFlashcardBrowseKeyHandler) {
      document.removeEventListener('keydown', window._hubFlashcardBrowseKeyHandler);
      delete window._hubFlashcardBrowseKeyHandler;
    }
    const keyHandler = (e) => {
      if (_mode === 'silent-library') return;
      if (document.getElementById('card-editor-overlay') || document.getElementById('generate-overlay')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const filtered = _getFilteredCardIndices(deck);
      const pos = filtered.indexOf(_currentIndex);

      if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && pos > 0) {
        if (e.key === 'ArrowUp') e.preventDefault();
        _currentIndex = filtered[pos - 1];
        _refreshSplitOrFull();
        _incrementReviewed();
      } else if ((e.key === 'ArrowRight' || e.key === 'ArrowDown') && pos >= 0 && pos < filtered.length - 1) {
        if (e.key === 'ArrowDown') e.preventDefault();
        _currentIndex = filtered[pos + 1];
        _refreshSplitOrFull();
        _incrementReviewed();
      } else if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        const c = _container.querySelector('#card-3d');
        if (c) c.classList.toggle('flipped');
      }
    };
    document.addEventListener('keydown', keyHandler);
    window._hubFlashcardBrowseKeyHandler = keyHandler;

    // ── Delegated click handler on _container for dot jumps & split-list rows ──
    if (window._hubFlashcardBrowseClickHandler) {
      _container.removeEventListener('click', window._hubFlashcardBrowseClickHandler);
      delete window._hubFlashcardBrowseClickHandler;
    }
    const browseClickHandler = function (e) {
      var row = e.target.closest('.fc-browse-row');
      if (row) {
        _currentIndex = parseInt(row.dataset.cardIndex, 10);
        _refreshSplitOrFull();
        return;
      }
      var dot = e.target.closest('.deck-dot');
      if (dot) {
        _currentIndex = parseInt(dot.dataset.index, 10);
        _renderBrowseMode();
      }
    };
    _container.addEventListener('click', browseClickHandler);
    window._hubFlashcardBrowseClickHandler = browseClickHandler;
  }

  /* ==========================================================
     INCREMENT REVIEWED COUNT
     ========================================================== */

  function _incrementReviewed() {
    try {
      const count = parseInt(localStorage.getItem(REVIEWED_KEY) || '0', 10);
      localStorage.setItem(REVIEWED_KEY, count + 1);
    } catch (_) { /* ignore */ }
  }

  /* ==========================================================
     ADD CARD — GEMINI-POWERED MODAL  (PRESERVED VERBATIM)
     ========================================================== */

  function _fcStudioImageOption(value, title, detail, iconPath) {
    return `<label class="fc-mode-option">
      <span class="fc-mode-option__icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPath}"/></svg></span>
      <span class="fc-mode-option__copy"><strong>${title}</strong><small>${detail}</small></span>
      <input type="radio" name="fc-image-mode" value="${value}" ${value === "off" ? "checked" : ""}>
    </label>`;
  }


  function _showAddForm() {
    // Prevent multiple overlays
    if (document.getElementById('add-card-overlay')) return;

    const hasApiKey = !!_getApiKey();

    const overlay = document.createElement('div');
    overlay.id = 'add-card-overlay';
    overlay.className = 'add-card-overlay fc-studio-layer';
    overlay.innerHTML = `
      <div class="generate-modal glass fc-studio fc-studio--generate" id="generate-modal" role="dialog" aria-labelledby="fc-generate-title">
        <div class="generate-modal-header fc-studio__header">
          <div class="generate-modal-icon fc-studio__seal" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4.75 7.75h12.5v11.5H4.75zM8 4.75h12.25V16M8.2 11.55h5.5M8.2 15.25h3.8"/>
              <path d="M16.7 1.75v3M15.2 3.25h3"/>
            </svg>
          </div>
          <div class="fc-studio__heading">
            <h3 class="generate-modal-title" id="fc-generate-title">${_fcT("Generate Flashcard","Tạo flashcard")}</h3>
            <p class="generate-modal-subtitle">${_fcT("Turn a word or phrase into a study card.","Tạo thẻ ôn tập từ một từ hoặc cụm từ.")}</p>
          </div>
        </div>

        <!-- API Key section (only shown if no key is configured) -->
        <div class="api-key-section ${hasApiKey ? 'api-key-hidden' : ''}" id="api-key-section">
          <div class="api-key-row">
            <input
              type="password"
              id="input-api-key"
              class="api-key-input"
              placeholder="Paste your Gemini API key"
              autocomplete="off"
            >
            <button class="btn btn-primary btn-sm" id="btn-save-key">Save</button>
          </div>
          <p class="api-key-hint">
            Your key is stored locally in your browser only.
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Get a key →</a>
          </p>
        </div>

        <label class="fc-studio__label" for="input-word">${_fcT("Word or phrase","Từ hoặc cụm từ")}</label>
        <div class="generate-input-row">
          <input
            type="text"
            id="input-word"
            class="generate-word-input"
            placeholder="${_fcT("e.g. serendipity","Ví dụ: serendipity")}"
            autocomplete="off"
            ${!hasApiKey ? 'disabled' : ''}
          >
          <button
            class="btn btn-primary btn-generate ${!hasApiKey ? 'btn-disabled' : ''}"
            id="btn-generate"
            ${!hasApiKey ? 'disabled' : ''}
          >
            <span id="btn-generate-text">${_fcT("Generate","Tạo thẻ")}</span>
            <span id="btn-generate-spinner" class="generate-spinner-hidden">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" class="spinner-svg">
                <circle cx="9" cy="9" r="7" stroke="rgba(0,0,0,0.3)" stroke-width="2"/>
                <path d="M9 2a7 0 0 1 7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </span>
          </button>
        </div>

        <div class="fc-studio__setting">
          <label for="fc-thinking-level">${_fcT("Thinking level","Mức suy luận")}</label>
          <div class="fc-studio__select">
            <select id="fc-thinking-level">
              <option value="LOW" selected>${_fcT("Low · fast","Thấp · nhanh")}</option>
              <option value="MEDIUM">${_fcT("Medium · legal or technical terms","Trung bình · thuật ngữ pháp lý, kỹ thuật")}</option>
            </select>
          </div>
          <span class="fc-studio__model">Gemini Helium</span>
        </div>
        <fieldset class="fc-image-mode" aria-describedby="fc-image-mode-details">
          <legend>${_fcT("Image mode","Chế độ hình ảnh")}</legend>
          <div class="fc-mode-list">
            ${_fcStudioImageOption("off", _fcT("Off","Tắt"), _fcT("Text only","Chỉ văn bản"), 'M5 5.5h10v9H5zM7.5 8.5h5M7.5 11.5h3')}
            ${_fcStudioImageOption("auto", _fcT("Auto Pick","Tự chọn"), "Wikimedia Commons", 'M3.5 4.5h13v11h-13zM3.5 13l4-4 3.2 3.2 2-2 3.8 3.8M12 7.3h.1')}
            ${_fcStudioImageOption("generate", _fcT("AI Generate","Tạo ảnh AI"), _fcT("Nano Banana 3 · may incur a charge","Nano Banana 3 · có thể tính phí"), 'M10 2.8l1.8 5.4 5.4 1.8-5.4 1.8-1.8 5.4-1.8-5.4L2.8 10l5.4-1.8zM15.8 3.5v3.3M14.2 5.1h3.2')}
          </div>
          <p class="fc-studio__help" id="fc-image-mode-details">${_fcT("Auto Pick sends keywords to Wikimedia Commons. AI-generated images stay in this browser only.","Tự chọn gửi từ khoá đến Wikimedia Commons. Ảnh AI chỉ lưu trong trình duyệt này.")}</p>
        </fieldset>

        <!-- Loading / status area -->
        <div class="generate-status" id="generate-status" role="status"></div>

        <!-- Footer actions -->
        <div class="generate-modal-footer">
          <button class="btn btn-ghost" id="btn-cancel-form">${_fcT("Cancel","Hủy")}</button>
          ${hasApiKey ? '' : `
          <button class="btn btn-ghost btn-sm" id="btn-toggle-key">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <circle cx="7" cy="7" r="2" stroke="currentColor" stroke-width="1.2"/>
              <path d="M7 1v2M7 11v2M1 7h2M11 7h2" stroke="currentColor" stroke-width="1"/>
            </svg>
            Set API Key
          </button>`}
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // NOTE: Intentionally NO "close on backdrop click" for this modal.
    // The user must click the Cancel button to avoid accidental data loss.

    // --- Event: Close on Escape ---
    const escHandler = (e) => {
      if (e.key === 'Escape') {
        _closeAddForm();
        document.removeEventListener('keydown', escHandler);
      }
    };
    document.addEventListener('keydown', escHandler);

    // --- Event: Cancel button ---
    overlay.querySelector('#btn-cancel-form')
      .addEventListener('click', _closeAddForm);

    // --- Event: Toggle API key visibility ---
    const btnToggleKey = overlay.querySelector('#btn-toggle-key');
    if (btnToggleKey) {
      btnToggleKey.addEventListener('click', () => {
        const section = document.getElementById('api-key-section');
        if (section) section.classList.toggle('api-key-hidden');
      });
    }

    // --- Event: Save API key ---
    const btnSaveKey = overlay.querySelector('#btn-save-key');
    if (btnSaveKey) {
      btnSaveKey.addEventListener('click', () => {
        const input = document.getElementById('input-api-key');
        const key = input ? input.value.trim() : '';
        if (!key) return;
        _saveApiKey(key);
        // Unlock the word input & generate button
        const wordInput = document.getElementById('input-word');
        const genBtn = document.getElementById('btn-generate');
        if (wordInput) wordInput.disabled = false;
        if (genBtn) {
          genBtn.disabled = false;
          genBtn.classList.remove('btn-disabled');
        }
        // Hide the API key section
        const section = document.getElementById('api-key-section');
        if (section) section.classList.add('api-key-hidden');
        // Focus the word input
        if (wordInput) wordInput.focus();
        _showStatus('success', 'API key saved. You\'re ready to generate!');
        setTimeout(() => _clearStatus(), 3000);
      });
    }

    // --- Event: Generate button ---
    const btnGenerate = overlay.querySelector('#btn-generate');
    if (btnGenerate) {
      btnGenerate.addEventListener('click', () => _handleGenerate(overlay));
    }

    // --- Event: Enter key in word input ---
    const wordInput = overlay.querySelector('#input-word');
    if (wordInput) {
      wordInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') _handleGenerate(overlay);
      });
    }

    // Focus the right input
    setTimeout(() => {
      if (hasApiKey) {
        const inp = overlay.querySelector('#input-word');
        if (inp) inp.focus();
      } else {
        const inp = overlay.querySelector('#input-api-key');
        if (inp) inp.focus();
      }
    }, 150);
  }

  /* ==========================================================
     HANDLE GENERATE (word → Gemini → card → active deck)
     ========================================================== */

  async function _handleGenerate(overlay) {
    if (_isGenerating) return;

    const wordInput = overlay.querySelector('#input-word');
    const word = wordInput ? wordInput.value.trim() : '';

    if (!word) {
      _showStatus('error', 'Please enter a word.');
      return;
    }

    // --- Enter loading state ---
    _isGenerating = true;
    const job = ++_generateJob, owner = _fcMediaOwner();
    const active = () => job === _generateJob && overlay.isConnected && _fcMediaOwner() === owner;
    _setGenerateLoading(overlay, true);
    _showStatus('loading', 'Fetching neural data…');

    try {
      const mode = overlay.querySelector('[name="fc-image-mode"]:checked')?.value || 'off';
      const cardData = await _generateCardData(word, overlay.querySelector('#fc-thinking-level')?.value);
      if (!active()) { if (job===_generateJob) _isGenerating=false; return; }
      let mediaNotice = '';
      if (mode === 'auto') {
        _showStatus('loading','Searching Wikimedia Commons for a reusable image…');
        try {
          const results=await _fcFindImages(_fcImageQuery(cardData),cardData);
          if (results.length) Object.assign(cardData,results[0]);
          else mediaNotice='No image with a verified reusable license was found; text is ready.';
        } catch {mediaNotice='Image search failed; text is ready.';}
      } else if (mode === 'generate' && confirm(_fcT('Request one 1K image using Gemini Nano Banana 3? This may incur a separate API charge. Image saved to this browser only.','Tạo một ảnh 1K bằng Nano Banana 3? Có thể phát sinh phí API riêng. Ảnh chỉ lưu trong trình duyệt này.'))) {
        _showStatus('loading','Generating one image…');
        try {
          cardData.imageUrl=await _fcGenerateImage(word,cardData.vietnamese,_getApiKey(),active);
          cardData.imageSource={kind:'generated'};
        } catch { mediaNotice='Image generation or local storage failed. Text is ready; no automatic retry was made.'; }
      }
      if (!active()) { if (job===_generateJob) _isGenerating=false; return; }
      _isGenerating = false;
      _setGenerateLoading(overlay, false);
      _clearStatus();

      // Close the generate modal and open the card editor with AI data pre-filled
      _closeAddForm();
      _showCardEditorModal(cardData, true); // new card, preserve generated fields
      if (mediaNotice) { const el = document.getElementById('fc-editor-media-status'); if(el)el.textContent=mediaNotice; }

    } catch (err) {
      if (!active()) { if (job===_generateJob) _isGenerating=false; return; }
      _isGenerating = false;
      _setGenerateLoading(overlay, false);

      switch (err.message) {
        case 'FALLBACK_DECLINED': _showStatus('error','Helium unavailable. No fallback request was made.'); break;
        case 'NO_API_KEY':
          _showStatus('error', 'Please set your Gemini API key first.');
          const section = document.getElementById('api-key-section');
          if (section) section.classList.remove('api-key-hidden');
          break;
        case 'INVALID_API_KEY':
          _showStatus('error', 'Invalid API key. Please check and try again.');
          break;
        case 'RATE_LIMITED':
          _showStatus('error', 'Rate limited. Please wait a moment and try again.');
          break;
        case 'EMPTY_RESPONSE':
          _showStatus('error', 'Gemini returned an empty response. Try a different word.');
          break;
        default:
          // Avoid logging response content or credentials.
          console.warn('[Flashcard] Generate error.');
          _showStatus('error', 'Something went wrong. Check the console or try again.');
      }
    }
  }

  /* ==========================================================
     LOADING STATE HELPERS  (PRESERVED)
     ========================================================== */

  function _setGenerateLoading(overlay, isLoading) {
    const btnText    = overlay.querySelector('#btn-generate-text');
    const btnSpinner = overlay.querySelector('#btn-generate-spinner');
    const genBtn     = overlay.querySelector('#btn-generate');
    const wordInput  = overlay.querySelector('#input-word');

    if (isLoading) {
      if (btnText)    btnText.style.display = 'none';
      if (btnSpinner) btnSpinner.className = 'generate-spinner-active';
      if (genBtn)     genBtn.disabled = true;
      if (wordInput)  wordInput.disabled = true;
    } else {
      if (btnText)    btnText.style.display = '';
      if (btnSpinner) btnSpinner.className = 'generate-spinner-hidden';
      if (genBtn)     genBtn.disabled = false;
      if (wordInput)  wordInput.disabled = false;
    }
  }

  function _showStatus(type, message) {
    const el = document.getElementById('generate-status');
    if (!el) return;
    el.className = `generate-status status-${type}`;
    el.innerHTML = message;
  }

  function _clearStatus() {
    const el = document.getElementById('generate-status');
    if (el) { el.className = 'generate-status'; el.innerHTML = ''; }
  }

  /* ==========================================================
     CLOSE MODAL  (PRESERVED)
     ========================================================== */

  function _closeAddForm() {
    ++_generateJob;
    _isGenerating = false;
    const overlay = document.getElementById('add-card-overlay');
    if (overlay) overlay.remove();
  }

  /* ==========================================================
     CARD EDITOR MODAL — Universal (Manual Add + Edit)
     Glassmorphism modal for entering/editing card data.
     @param {Object|null} card — null for manual add; card object for edit
     ========================================================== */

  function _showCardEditorModal(card, isPrefill, editTarget) {
    // Prevent multiple overlays
    if (document.getElementById('card-editor-overlay')) return;

    const isEdit = !!card && !isPrefill;
    const title = isPrefill ? _fcT("Review AI Card","Xem lại thẻ AI") : (isEdit ? _fcT("Edit Card","Sửa thẻ") : _fcT("New Card","Tạo thẻ mới"));
    const subtitle = isPrefill ? 'Edit fields below, then save to your deck' : (isEdit ? `Editing "${card.term}"` : 'Fill in the fields manually');

    const term = card ? card.term : '';
    const type = card ? card.type : '';
    const phonetic = card ? card.phonetic : '';
    const vietnamese = card ? card.vietnamese : '';
    const describe = card && card.describe ? card.describe.join('\n') : '';
    const examples = card && card.examples ? card.examples.join('\n') : '';
    const synonyms = card && card.synonyms ? card.synonyms.join(', ') : '';
    const note = card && card.note ? card.note.join('\n') : '';
    const clozeSentence = card && card.clozeSentence ? card.clozeSentence : '';
    const imageUrl = card && card.imageUrl ? card.imageUrl : '';

    const overlay = document.createElement('div');
    overlay.id = 'card-editor-overlay';
    overlay.className = 'add-card-overlay fc-studio-layer';
    overlay.innerHTML = `
      <div class="card-editor-modal glass fc-studio fc-studio--editor" id="card-editor-modal" role="dialog" aria-labelledby="fc-editor-title">
        <div class="generate-modal-header fc-studio__header">
          <div class="generate-modal-icon fc-studio__seal" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M13 4.5H4.75v14.75H19v-6.5M7.75 15.5h4M15.1 6.4l2.5 2.5m-4.75 4.76-3.3.75.74-3.32 7.1-7.07a1.77 1.77 0 1 1 2.5 2.5z"/>
            </svg>
          </div>
          <div class="fc-studio__heading">
            <h3 class="generate-modal-title" id="fc-editor-title">${title}</h3>
            <p class="generate-modal-subtitle">${_esc(subtitle)}</p>
          </div>
        </div>

        <!-- Scrollable form body -->
        <div class="card-editor-body">
          <div class="card-editor-row">
            <div class="form-group" style="flex:2;">
              <label>Term *</label>
              <input type="text" id="ceditor-term" class="card-editor-input" value="${_esc(term)}" placeholder="e.g. Serendipity" autocomplete="off">
            </div>
            <div class="form-group" style="flex:1;">
              <label>Type / POS</label>
              <input type="text" id="ceditor-type" class="card-editor-input" value="${_esc(type)}" placeholder="e.g. (n), (adj)" autocomplete="off">
            </div>
          </div>

          <div class="card-editor-row">
            <div class="form-group" style="flex:1;">
              <label>Phonetic</label>
              <input type="text" id="ceditor-phonetic" class="card-editor-input" value="${_esc(phonetic)}" placeholder="e.g. /ˌser.ənˈdɪp.ə.ti/" autocomplete="off">
            </div>
            <div class="form-group" style="flex:1;">
              <label>Vietnamese Meaning</label>
              <input type="text" id="ceditor-vietnamese" class="card-editor-input" value="${_esc(vietnamese)}" placeholder="e.g. sự tình cờ may mắn" autocomplete="off">
            </div>
          </div>

          <div class="form-group">
            <label>Definition</label>
            <textarea id="ceditor-describe" class="card-editor-textarea" rows="2" placeholder="One definition per line">${_esc(describe)}</textarea>
          </div>

          <section class="fc-media-panel" aria-labelledby="fc-media-title">
            <div class="fc-media-panel__head">
              <span class="fc-mode-option__icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 4.5h13v11h-13zM3.5 13l4-4 3.2 3.2 2-2 3.8 3.8M12 7.3h.1"/></svg></span>
              <div>
                <h4 id="fc-media-title">${_fcT("Visual memory","Hình ảnh gợi nhớ")}</h4>
                <p>${_fcT("Optional · shown on the front of the card","Không bắt buộc · hiển thị trên mặt trước")}</p>
              </div>
            </div>
            <div class="fc-media-panel__grid">
              <div class="fc-media-controls">
                <label for="ceditor-image">${_fcT("Image or URL","Ảnh hoặc liên kết")}</label>
                <input type="text" id="ceditor-image" class="card-editor-input hub-flashcard-visual-input" value="${_esc(imageUrl)}" placeholder="${_fcT("Paste an image or URL","Dán ảnh hoặc liên kết")}" autocomplete="off">
                <label for="fc-image-search">${_fcT("Image search keywords","Từ khoá tìm ảnh")}</label>
                <input id="fc-image-search" class="card-editor-input" maxlength="140" value="${_esc(_fcImageQuery(card))}" placeholder="${_fcT("e.g. court judge gavel","Ví dụ: court judge gavel")}">
                <div class="fc-media-actions">
                  <button type="button" class="btn btn-ghost btn-sm" id="fc-pick-image">${_fcT("Find / next image","Tìm / ảnh tiếp")}</button>
                  <button type="button" class="btn btn-ghost btn-sm" id="fc-remove-image">${_fcT("Remove image","Xóa ảnh")}</button>
                </div>
              </div>
              <div id="fc-editor-media-preview" class="fc-media-preview" data-empty="${_fcT("Image preview","Xem trước ảnh")}"></div>
            </div>
            <p id="fc-editor-media-status" class="fc-studio__help" role="status"></p>
          </section>

          <div class="form-group">
            <label>Examples</label>
            <textarea id="ceditor-examples" class="card-editor-textarea" rows="2" placeholder="One example sentence per line">${_esc(examples)}</textarea>
          </div>

          <div class="form-group">
            <label>Synonyms</label>
            <input type="text" id="ceditor-synonyms" class="card-editor-input" value="${_esc(synonyms)}" placeholder="Comma-separated, e.g. chance, fortune, luck" autocomplete="off">
          </div>

          <div class="form-group">
            <label>Usage Notes</label>
            <textarea id="ceditor-note" class="card-editor-textarea" rows="2" placeholder="One usage note per line">${_esc(note)}</textarea>
          </div>

          <div class="form-group">
            <label>Cloze Sentence (Fill-in-the-blank)</label>
            <textarea id="ceditor-cloze" class="card-editor-textarea" rows="2" placeholder="Example sentence with ___ where the word goes, e.g. We need a ___ approach to solve this.">${_esc(clozeSentence)}</textarea>
            <span style="font-family:var(--font-mono);font-size:0.6rem;color:var(--text-muted);">Use ___ (three underscores) as placeholder for the target word.</span>
          </div>

          <div class="form-group">
            <label>💡 Tip / Analogy (Memory Hook)</label>
            <textarea id="ceditor-tip" class="card-editor-textarea" rows="2" placeholder="e.g. Remember 'Serendipity' by thinking of the movie + 'dip' = lucky dip into fate" autocomplete="off">${_esc(card && card.tip ? card.tip : '')}</textarea>
            <span style="font-family:var(--font-mono);font-size:0.6rem;color:var(--text-muted);">A mnemonic, analogy, or memory hook shown on the card front during study sessions.</span>
          </div>
        </div>

        <!-- Footer actions -->
        <div class="generate-modal-footer">
          <button class="btn btn-ghost" id="btn-cancel-editor">${_fcT("Cancel","Hủy")}</button>
          <button class="btn btn-primary" id="btn-save-card">${_fcT("Save Card","Lưu thẻ")}</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // NOTE: Intentionally NO "close on backdrop click" for this modal.
    // The user must click the Cancel button to avoid accidental data loss.

    // --- Close on Escape ---
    const escHandler = (e) => {
      if (e.key === 'Escape') {
        _closeCardEditorModal();
        document.removeEventListener('keydown', escHandler);
      }
    };
    document.addEventListener('keydown', escHandler);

    // --- Cancel button ---
    overlay.querySelector('#btn-cancel-editor')
      .addEventListener('click', _closeCardEditorModal);

    // --- Save button ---
    const cardToSave = isPrefill ? null : card;
    overlay.querySelector('#btn-save-card')
      .addEventListener('click', () => _handleSaveCard(overlay, cardToSave, editTarget, card));

    // --- Ctrl+Enter to save ---
    overlay.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        _handleSaveCard(overlay, cardToSave, editTarget, card);
      }
    });

    // --- Clipboard paste: image → compressed base64 injection ---
    _fcEditorMedia(overlay,card);
    _attachImagePasteHandler(overlay);

    // Focus first input
    setTimeout(() => {
      const inp = overlay.querySelector('#ceditor-term');
      if (inp) inp.focus();
    }, 150);
  }

  /**
   * Attach a paste event listener to the Visual Memory input field.
   * Detects image clipboard data, compresses it via <canvas> to JPEG
   * @ 70% quality (max 800px), then sets the compressed Base64 Data URL
   * as the field's value and dispatches an 'input' event so the existing
   * save logic picks up the new value.
   */
  function _fcEditorMedia(overlay, card) {
    const input=overlay.querySelector('#ceditor-image'), preview=overlay.querySelector('#fc-editor-media-preview'), status=overlay.querySelector('#fc-editor-media-status'), pick=overlay.querySelector('#fc-pick-image');
    let source=card?.imageSource||null, original=input.value, options=[], offset=0, lastQuery='', generation=0;
    const render=()=>{
      const src=_fcImageSrc(input.value.trim());
      preview.replaceChildren();
      if(src) {
        const img=document.createElement('img');img.referrerPolicy='no-referrer';img.src=src;img.alt='Visual memory preview';img.onerror=()=>{status.textContent='Image could not load. Choose another, or remove the image.';};preview.append(img);
      } else if(input.value.trim()) status.textContent='Image not available here. Local generated images stay on their original browser.';
      preview.insertAdjacentHTML('beforeend',_fcSourceHTML(source));
      overlay._imageSource=source;
    };
    const update=(value,meta)=>{input.value=value;original=value;source=meta;render();};
    input.addEventListener('input',()=>{generation++;if(input.value!==original)source=null;status.textContent='';render();});
    overlay.querySelector('#fc-remove-image').onclick=()=>{generation++;status.textContent='';update('',null);};
    pick.onclick=async ()=>{
      const query=overlay.querySelector('#fc-image-search').value.trim() || overlay.querySelector('#ceditor-term').value.trim();
      if(!query){status.textContent='Enter a term first.';return;}
      pick.disabled=true;const token=++generation;status.textContent='Searching Wikimedia Commons…';
      try {
        if(query!==lastQuery || !options.length){options=await _fcFindImages(query,query===_fcImageQuery(card)?card:null);offset=0;lastQuery=query;}
        if(token!==generation || !overlay.isConnected)return;
        if(!options.length){status.textContent='No reusable image was found. Existing image unchanged.';return;}
        let index=options.findIndex(o=>o.imageUrl===input.value);
        if(index>=0)offset=(index+1)%options.length;
        const candidate=options[offset++%options.length];
        update(candidate.imageUrl,candidate.imageSource);status.textContent='Wikimedia Commons result. Check relevance before saving.';
      } catch {if(token===generation)status.textContent='Image search unavailable. Existing image unchanged.';}
      finally {pick.disabled=false;}
    };
    render();
  }

  function _attachImagePasteHandler(overlay) {
    var inputField = overlay.querySelector('#ceditor-image');
    if (!inputField) return;

    inputField.addEventListener('paste', function (e) {
      // Abort if clipboard API not supported
      if (!e.clipboardData || !e.clipboardData.items) return;

      var items = e.clipboardData.items;
      var imageItem = null;

      // Find the first image item in the paste payload
      for (var i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          imageItem = items[i];
          break;
        }
      }

      // No image found — let the browser handle it as text paste normally
      if (!imageItem) return;

      // Image detected — stop the browser from pasting raw text
      e.preventDefault();

      var file = imageItem.getAsFile();
      if (!file) return;

      // --- Mark field as processing ---
      var originalPlaceholder = inputField.placeholder;
      inputField.value = 'Processing image...';
      inputField.disabled = true;

      // --- Read file → compress → inject ---
      var reader = new FileReader();

      reader.onload = function (loadEvt) {
        var img = new Image();

        img.onload = function () {
          // Compute compressed dimensions (max 800px, maintain aspect ratio)
          var MAX_DIM = 800;
          var w = img.width;
          var h = img.height;

          if (w > MAX_DIM || h > MAX_DIM) {
            if (w > h) {
              h = Math.round(h * (MAX_DIM / w));
              w = MAX_DIM;
            } else {
              w = Math.round(w * (MAX_DIM / h));
              h = MAX_DIM;
            }
          }

          // Create canvas and draw scaled image
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          // Export as JPEG @ 70% quality — dramatic size reduction vs PNG base64
          var compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);

          // --- Inject the compressed base64 ---
          inputField.value = compressedDataUrl;
          inputField.placeholder = originalPlaceholder;
          inputField.disabled = false;

          // Dispatch 'input' event so any auto-save/debounce or Save button
          // logic picks up the new value and persists it to Firestore.
          inputField.dispatchEvent(new Event('input', { bubbles: true }));

          // Clean up canvas reference
          canvas.width = 0;
          canvas.height = 0;
        };

        img.onerror = function () {
          // Failed to decode the image — restore field gracefully
          inputField.value = '';
          inputField.placeholder = 'Image paste failed. Try again or paste a URL.';
          inputField.disabled = false;
        };

        // Start decoding
        img.src = loadEvt.target.result;
      };

      reader.onerror = function () {
        // FileReader failed — restore field
        inputField.value = '';
        inputField.placeholder = 'Image paste failed. Try again or paste a URL.';
        inputField.disabled = false;
      };

      // Start reading the file
      reader.readAsDataURL(file);
    });
  }

  function _closeCardEditorModal() {
    const overlay = document.getElementById('card-editor-overlay');
    if (overlay) overlay.remove();
  }

  function _handleSaveCard(overlay, existingCard, editTarget, prefill) {
    const isEdit = !!existingCard;

    // --- Read form values ---
    const term = (overlay.querySelector('#ceditor-term')?.value || '').trim();
    if (!term) {
      // Highlight the term input
      const termInput = overlay.querySelector('#ceditor-term');
      if (termInput) {
        termInput.style.borderColor = 'var(--danger)';
        termInput.focus();
        setTimeout(() => { termInput.style.borderColor = ''; }, 2000);
      }
      return;
    }

    const typeVal       = (overlay.querySelector('#ceditor-type')?.value || '').trim();
    const phoneticVal   = (overlay.querySelector('#ceditor-phonetic')?.value || '').trim();
    const vietnameseVal = (overlay.querySelector('#ceditor-vietnamese')?.value || '').trim();
    const describeRaw   = (overlay.querySelector('#ceditor-describe')?.value || '').trim();
    const examplesRaw   = (overlay.querySelector('#ceditor-examples')?.value || '').trim();
    const synonymsRaw   = (overlay.querySelector('#ceditor-synonyms')?.value || '').trim();
    const noteRaw       = (overlay.querySelector('#ceditor-note')?.value || '').trim();
    const clozeRaw      = (overlay.querySelector('#ceditor-cloze')?.value || '').trim();
    const imageUrl     = (overlay.querySelector('#ceditor-image')?.value || '').trim();
    const tipRaw       = (overlay.querySelector('#ceditor-tip')?.value || '').trim();

    if (overlay.querySelector('#ceditor-image')?.disabled) return;
    const mediaChanged = imageUrl !== (existingCard?.imageUrl||'');
    if (mediaChanged && imageUrl && !_fcImageSrc(imageUrl)) {
      overlay.querySelector('#fc-editor-media-status').textContent='Use an HTTPS image URL or a pasted image.';return;
    }
    // Generated image bytes never enter the cloud library. Bound NEW manually pasted base64 to protect existing Firestore document.
    if(mediaChanged && _fcRaster(imageUrl) && (imageUrl.length>220000 || new Blob([JSON.stringify(_decks),imageUrl]).size>700000)){
      overlay.querySelector('#fc-editor-media-status').textContent='Embedded image exceeds the safe cloud library size. Use a URL or AI Generate local storage.';return;
    }
    // --- Build the card fields ---
    const cardFields = {
      term: term,
      type: typeVal,
      phonetic: phoneticVal,
      vietnamese: vietnameseVal,
      describe: describeRaw ? describeRaw.split('\n').map(s => s.trim()).filter(Boolean) : [],
      examples: examplesRaw ? examplesRaw.split('\n').map(s => s.trim()).filter(Boolean) : [],
      synonyms: synonymsRaw ? synonymsRaw.split(',').map(s => s.trim()).filter(Boolean) : [],
      note: noteRaw ? noteRaw.split('\n').map(s => s.trim()).filter(Boolean) : [],
      word_family: (existingCard || prefill)?.word_family || {},
      idioms: (existingCard || prefill)?.idioms || [],
      collocations: (existingCard || prefill)?.collocations || [],
      clozeSentence: clozeRaw,
      imageUrl: imageUrl,
      imageSource: overlay._imageSource || null,
      tip: tipRaw
    };

    if (isEdit) {
      // --- Edit mode: preserve SRS progress ---
      if (editTarget && editTarget.deckId) {
        const targetDeck = _decks.find(function (d) { return d.id === editTarget.deckId; });
        if (!targetDeck || !targetDeck.cards[editTarget.cardIdx]) { _closeCardEditorModal(); return; }
        targetDeck.cards[editTarget.cardIdx] = {
          ...existingCard,
          ...cardFields
        };
      } else {
        const deck = _getActiveDeck();
        if (!deck) { _closeCardEditorModal(); return; }
        deck.cards[_currentIndex] = {
          ...existingCard,
          ...cardFields
        };
      }
    } else {
      // --- Manual Add mode: new card with SRS defaults ---
      const deck = _getActiveDeck();
      if (!deck) { _closeCardEditorModal(); return; }
      const newCard = {
        ...(prefill || {}),
        ...cardFields,
        id: _newCardId(),
        repetition: 0,
        interval: 0,
        easeFactor: 2.5,
        nextReviewDate: Date.now(),
        lastReviewed: 0,
        learningStep: 0,
        lapses: 0,
        lapseInterval: 0,
        reviewCount: 0
      };
      deck.cards.push(newCard);
      _currentIndex = deck.cards.length - 1;
    }

    _saveDecks();
    _closeCardEditorModal();
    _renderApp();
  }

  /* ==========================================================
     TEXT-TO-SPEECH: Speak a word using the Web Speech API
     ========================================================== */

  /**
   * Pronounce the given word using SpeechSynthesis.
   * Uses the user's saved voiceSpeed setting and selects a
   * native en-US voice if available.
   */
  function playPronunciation(word, lang) {
    if (!window.speechSynthesis) {
      console.warn('[Flashcard] SpeechSynthesis not supported.');
      return;
    }

    // Cancel any in-progress speech to avoid overlap
    window.speechSynthesis.cancel();

    const isZh = lang === 'zh' || CJK_RE.test(String(word || ''));
    var utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = isZh ? 'zh-CN' : 'en-US';
    utterance.rate = _voiceSpeed;

    var voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) {
      try {
        window.speechSynthesis.speak(utterance);
        window.speechSynthesis.cancel();
        voices = window.speechSynthesis.getVoices();
      } catch (_) {}
    }

    var preferredPrefix = isZh ? 'zh' : 'en-US';
    var matchedVoice = voices.find(function (v) {
      return v.lang === utterance.lang || v.lang.toLowerCase().startsWith(preferredPrefix.toLowerCase());
    });

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    window.speechSynthesis.speak(utterance);
  }

  /* ==========================================================
     UTILITY: Escape HTML to prevent XSS
     ========================================================== */

  function _esc(str) {
    if (str == null) return '';
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML.replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  /**
   * Normalize a string for comparison: lowercase, trim whitespace,
   * collapse multiple spaces, remove leading/trailing punctuation noise.
   */
  function _normalizeStr(str) {
    return (str || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  /**
   * Normalize a card object to the new Gemini-compatible format
   * AND ensure SRS fields are present (migration).
   * Handles migration of old-format cards and adds SRS defaults.
   */
  /** Stable card identifier (survives sorting, merging between devices, review history). */
  function _newCardId() {
    return 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8);
  }

  /** Keys that _normalizeCard rebuilds itself; everything else (custom AI fields…) is preserved. */
  var _CARD_KNOWN_KEYS = {
    id: 1, term: 1, type: 1, pos: 1, phonetic: 1, vietnamese: 1, describe: 1, definition: 1, examples: 1,
    note: 1, synonyms: 1, word_family: 1, idioms: 1, idiom: 1, collocations: 1, clozeSentence: 1,
    imageUrl: 1, tip: 1, repetition: 1, interval: 1, easeFactor: 1, nextReviewDate: 1, lastReviewed: 1,
    learningStep: 1, lapses: 1, lapseInterval: 1, reviewCount: 1
  };

  function _normalizeCard(card) {
    // --- SRS defaults (for migration of existing cards) ---
    // STRICT validation: nextReviewDate MUST be a finite number.
    // null, undefined, NaN, Infinity, or negative values → reset to now.
    var nextReview = Date.now();
    if (typeof card.nextReviewDate === 'number'
        && isFinite(card.nextReviewDate)
        && card.nextReviewDate >= 0) {
      nextReview = card.nextReviewDate;
    }

    var repetition = 0;
    if (typeof card.repetition === 'number' && isFinite(card.repetition) && card.repetition >= 0) {
      repetition = card.repetition;
    }

    var interval = 0;
    if (typeof card.interval === 'number' && isFinite(card.interval) && card.interval >= 0) {
      interval = card.interval;
    }

    // Ease now drives interval growth; older builds let it climb without bound, so clamp it.
    var easeFactor = 2.5;
    if (typeof card.easeFactor === 'number' && isFinite(card.easeFactor) && card.easeFactor >= EASE_MIN) {
      easeFactor = Math.min(card.easeFactor, EASE_MAX);
    }

    var lastReviewed = 0;
    if (typeof card.lastReviewed === 'number'
        && isFinite(card.lastReviewed)
        && card.lastReviewed > 0) {
      lastReviewed = card.lastReviewed;
    }

    var learningStep = 0;
    if (typeof card.learningStep === 'number' && card.learningStep >= 0 && card.learningStep <= 2) {
      learningStep = card.learningStep;
    }

    var cardId = (typeof card.id === 'string' && card.id) ? card.id : null;
    if (!cardId) { cardId = _newCardId(); _idsAssigned++; }

    const srsDefaults = {
      id: cardId,
      repetition: repetition,
      interval: interval,
      easeFactor: easeFactor,
      nextReviewDate: nextReview,
      lastReviewed: lastReviewed,
      learningStep: learningStep,
      lapses: (typeof card.lapses === 'number' && card.lapses > 0) ? Math.floor(card.lapses) : 0,
      lapseInterval: (typeof card.lapseInterval === 'number' && card.lapseInterval > 0) ? card.lapseInterval : 0,
      reviewCount: (typeof card.reviewCount === 'number' && card.reviewCount > 0) ? Math.floor(card.reviewCount) : 0
    };

    // Custom fields from the AI schema (and anything else we don't rebuild below) must survive a reload.
    var extras = {};
    Object.keys(card).forEach(function (k) { if (!_CARD_KNOWN_KEYS[k]) extras[k] = card[k]; });

    // If the card already has 'describe' as an array, it's likely
    // already in the new format — just ensure arrays are arrays
    if (Array.isArray(card.describe)) {
      return {
        ...extras,
        term: card.term || '',
        type: card.type || card.pos || '',
        phonetic: card.phonetic || '',
        vietnamese: card.vietnamese || '',
        describe: _ensureArray(card.describe),
        examples: _ensureArray(card.examples),
        note: _ensureArray(card.note),
        synonyms: _ensureArray(card.synonyms),
        word_family: card.word_family || {},
        idioms: _ensureArray(card.idioms),
        collocations: _ensureArray(card.collocations),
        clozeSentence: card.clozeSentence || '',
        imageUrl: card.imageUrl || '',
        tip: card.tip || '',
        ...srsDefaults
      };
    }

    // --- Migrate old format → new format ---
    const describe = card.definition
      ? [card.definition]
      : [];

    const synonyms = card.synonyms
      ? (typeof card.synonyms === 'string'
          ? card.synonyms.split(',').map(s => s.trim()).filter(Boolean)
          : _ensureArray(card.synonyms))
      : [];

    const idioms = card.idiom
      ? [card.idiom]
      : [];

    return {
      ...extras,
      term: card.term || '',
      type: card.pos || card.type || '',
      phonetic: '',
      vietnamese: '',
      describe,
      examples: [],
      note: [],
      synonyms,
      word_family: {},
      idioms,
      collocations: [],
      clozeSentence: card.clozeSentence || '',
      imageUrl: card.imageUrl || '',
      tip: card.tip || '',
      ...srsDefaults
    };
  }

  /* ==========================================================
     DATA REPAIR MIGRATION — _repairCardTimestamps()
     ==========================================================
     Runs automatically after every deck load (Firestore or
     localStorage).  Scans ALL cards across ALL decks and fixes
     corrupted / invalid / missing SRS timestamp fields.

     Fixes applied:
       1. nextReviewDate missing / null / NaN / negative → set to
          Date.now() so the card surfaces in the next study session
          instead of disappearing forever.
       2. interval = 0, NaN, or negative on a graduated card →
          reset to 1 day so future interval calculations don't
          produce zero-day schedules.
       3. easeFactor out of range → reset to the default 2.5.
       4. learningStep > 2 → clamp to 2.

     Returns { fixed: number } — count of cards repaired so the
     caller can log it and optionally save.
     ========================================================== */
  function _repairCardTimestamps() {
    var fixed = 0;
    var now = Date.now();

    _decks.forEach(function (deck) {
      if (!deck || !Array.isArray(deck.cards)) return;

      deck.cards.forEach(function (card, i) {
        if (!card) return;
        var wasFixed = false;

        // ── 1. nextReviewDate ──
        if (typeof card.nextReviewDate !== 'number'
            || !isFinite(card.nextReviewDate)
            || card.nextReviewDate < 0) {
          // If the card has an interval that looks reasonable
          // and a lastReviewed timestamp, try to reconstruct:
          //   nextReview = lastReviewed + (interval * 24h)
          if (typeof card.lastReviewed === 'number'
              && isFinite(card.lastReviewed)
              && card.lastReviewed > 0
              && typeof card.interval === 'number'
              && isFinite(card.interval)
              && card.interval > 0) {
            card.nextReviewDate = card.lastReviewed + (card.interval * 24 * 60 * 60 * 1000);
          } else {
            // Cannot reconstruct — surface card immediately
            card.nextReviewDate = now;
          }
          wasFixed = true;
        }

        // ── 2. interval: graduated cards must have >= 1 day ──
        if (card.repetition >= 1
            && (typeof card.interval !== 'number'
                || !isFinite(card.interval)
                || card.interval < 1)) {
          card.interval = 1;
          wasFixed = true;
        }

        // ── 3. easeFactor ──
        if (typeof card.easeFactor !== 'number' || !isFinite(card.easeFactor)) {
          card.easeFactor = 2.5;
          wasFixed = true;
        } else if (card.easeFactor < EASE_MIN || card.easeFactor > EASE_MAX) {
          card.easeFactor = _clampEase(card.easeFactor);
          wasFixed = true;
        }

        // ── 4. learningStep ──
        if (typeof card.learningStep === 'number'
            && (card.learningStep < 0 || card.learningStep > 2)) {
          var clamped = Math.min(Math.max(Math.round(card.learningStep), 0), 2);
          card.learningStep = clamped;
          wasFixed = true;
        }

        // ── 5. lastReviewed: if missing but card was reviewed ──
        if (card.repetition > 0
            || (typeof card.lastReviewed === 'number' && card.lastReviewed > 0)) {
          // Ensure it's at least a valid number
          if (typeof card.lastReviewed !== 'number'
              || !isFinite(card.lastReviewed)
              || card.lastReviewed <= 0) {
            card.lastReviewed = card.nextReviewDate || now;
            wasFixed = true;
          }
        }

        if (wasFixed) fixed++;
      });
    });

    if (fixed > 0) {
      console.log('[Flashcard] _repairCardTimestamps — repaired ' + fixed + ' card(s)');
      // Persist the repairs so the next load picks up clean data
      _saveDecks();
    }

    return { fixed: fixed };
  }

  // --- Public API (module contract) ---
  return {
    id: 'flashcards',
    name: 'Flashcards',
    icon: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <rect x="3" y="4" width="14" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/>
      <line x1="3" y1="8" x2="17" y2="8" stroke="currentColor" stroke-width="1.5"/>
      <line x1="7" y1="4" x2="7" y2="8" stroke="currentColor" stroke-width="1.5"/>
      <line x1="13" y1="4" x2="13" y2="8" stroke="currentColor" stroke-width="1.5"/>
    </svg>`,
    render,
    destroy,
    // Expose for cross-module access (dashboard greeting, sidebar i18n, etc.)
    applyLanguage: applyLanguage,
    _getI18N: function () { return I18N; },
    // Expose SRS config for the backup modal settings UI
    getSRSConfig: function () { return { ..._srsConfig }; },
    setSRSConfig: function (cfg) {
      _srsConfig = _normalizeSRSConfig(cfg);
      _saveAISettings();
    },
    // Expose systemLanguage for backup modal sync
    getSystemLanguage: function () { return _systemLanguage; },
    setSystemLanguage: function (lang) {
      if (lang === 'en' || lang === 'vi') {
        _systemLanguage = lang;
        applyLanguage(lang);
        _saveAISettings();
      }
    }
  };

})();

// Auto-register with the app router
if (typeof app !== 'undefined') {
  app.register(flashcardModule);
}
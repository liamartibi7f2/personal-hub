/* Focus Vibes: local focus sessions, synthesized ambience, and the Hub music library. */
(function () {
  'use strict';

  const ID = 'focus-vibe';
  const TIMER_KEY = 'hub_focus_studio_v1:';
  const LEGACY_PLAYLIST = 'hub_focus_playlist';
  const DEFAULTS = [
    { id: 'lofi', name: 'Lofi Beats', videoId: 'X4VbdwhkE10', icon: '🎹', tags: ['lofi', 'focus', 'chill'], _default: true },
    { id: 'cyberpunk', name: 'Cyberpunk Ambient', videoId: 'gIWsboTllGA', icon: '🤖', tags: ['cyberpunk', 'focus', 'dark'], _default: true },
    { id: 'rain', name: 'Rain & Thunder', videoId: 'mPZkdNFkNps', icon: '🌧️', tags: ['rain', 'nature', 'relax'], _default: true }
  ];
  const TEXT = {
    title: ['Focus Vibes', 'Focus Vibes'],
    room: ['The focus studio', 'Phòng thu tập trung'],
    intro: ['Pick one thing to do. Give it a quiet place to happen.', 'Chọn một việc. Dành cho nó một khoảng yên.'],
    duration: ['Duration', 'Thời lượng'],
    minutes: ['min', 'phút'],
    ready: ['Ready to focus', 'Sẵn sàng tập trung'],
    running: ['In focus', 'Đang tập trung'],
    paused: ['Paused', 'Đã tạm dừng'],
    done: ['Session complete', 'Đã hoàn thành phiên'],
    clock: ['Time remaining', 'Thời gian còn lại'],
    progress: ['Session progress', 'Tiến độ phiên'],
    goal: ['Intention', 'Mục tiêu'],
    optional: ['optional', 'không bắt buộc'],
    examples: ['e.g. Finish reading chapter 2', 'Ví dụ: Đọc xong chương 2'],
    start: ['Start focus', 'Bắt đầu'],
    pause: ['Pause', 'Tạm dừng'],
    resume: ['Resume', 'Tiếp tục'],
    reset: ['Reset', 'Đặt lại'],
    again: ['Start another session', 'Bắt đầu phiên mới'],
    resetConfirm: ['Reset the current session? It won’t be added to your history.', 'Đặt lại phiên hiện tại? Phiên này sẽ không được lưu vào lịch sử.'],
    sound: ['Soundscape', 'Không gian âm thanh'],
    silent: ['Silence', 'Yên lặng'],
    rain: ['Soft rain', 'Mưa nhẹ'],
    fan: ['Quiet fan', 'Tiếng quạt'],
    brown: ['Brown noise', 'Tiếng ồn nâu'],
    soundHint: ['No downloads. The sound stays on when you move around the Hub.', 'Không cần tải. Âm thanh vẫn phát khi bạn chuyển mục trong Hub.'],
    audioError: ['Sound couldn’t start. Try again in this browser.', 'Chưa phát được âm thanh. Hãy thử lại trong trình duyệt này.'],
    volume: ['Soundscape volume', 'Âm lượng âm thanh nền'],
    playing: ['Playing', 'Đang phát'],
    stop: ['Stop sound', 'Tắt âm thanh'],
    library: ['Music library', 'Thư viện nhạc'],
    libraryHint: ['Save YouTube links and find them again by name or tag.', 'Lưu liên kết YouTube và tìm lại theo tên hoặc thẻ.'],
    search: ['Search tracks…', 'Tìm bản nhạc…'],
    filter: ['Filter by tag', 'Lọc theo thẻ'],
    all: ['All tags', 'Tất cả thẻ'],
    count: ['tracks', 'bản nhạc'],
    loading: ['Loading library…', 'Đang tải thư viện…'],
    empty: ['No tracks match this filter.', 'Không có bản nhạc nào khớp bộ lọc.'],
    emptyLibrary: ['Your shelf is empty. Add a YouTube track to get started.', 'Thư viện đang trống. Thêm một bản nhạc từ YouTube để bắt đầu.'],
    add: ['Add track', 'Thêm nhạc'],
    edit: ['Edit track', 'Sửa bản nhạc'],
    remove: ['Remove track', 'Xóa bản nhạc'],
    removeConfirm: ['Remove this track from your library?', 'Xóa bản nhạc này khỏi thư viện?'],
    preview: ['Open player', 'Mở trình phát'],
    link: ['YouTube link or video ID', 'Liên kết hoặc ID video YouTube'],
    name: ['Track name', 'Tên bản nhạc'],
    emoji: ['Icon', 'Biểu tượng'],
    tags: ['Tags, separated by commas', 'Thẻ, cách nhau bằng dấu phẩy'],
    save: ['Save track', 'Lưu bản nhạc'],
    cancel: ['Cancel', 'Hủy'],
    invalidLink: ['Enter a YouTube link or an 11-character video ID.', 'Nhập liên kết YouTube hoặc ID video gồm 11 ký tự.'],
    history: ['Recent focus', 'Phiên gần đây'],
    localHistory: ['Saved in this browser only.', 'Chỉ lưu trên trình duyệt này.'],
    historyEmpty: ['Your first completed session will appear here.', 'Phiên đầu tiên hoàn thành sẽ xuất hiện ở đây.'],
    unnamed: ['Focus session', 'Phiên tập trung'],
    video: ['YouTube player', 'Trình phát YouTube'],
    prev: ['Previous track', 'Bản trước'],
    next: ['Next track', 'Bản sau'],
    external: ['Open on YouTube ↗', 'Mở trên YouTube ↗'],
    playerHint: ['Press play in the video. If the embed is unavailable, open it on YouTube.', 'Bấm Play trong video. Nếu video không phát được ở đây, mở trực tiếp trên YouTube.'],
    close: ['Close player', 'Đóng trình phát'],
    return: ['Back to Focus Vibes', 'Về Focus Vibes'],
    dock: ['Focus status and sound', 'Trạng thái tập trung và âm thanh']
  };
  const ICON = {
    note: '<path d="M9 18V5l12-2v13M9 17c-2-2-6-.5-6 2.2S9 21 9 18m12-3c-2-2-6-.5-6 2.2S21 19 21 16"/>',
    silent: '<path d="M4 9v6h4l5 4V5L8 9zm12 1 4 4m0-4-4 4"/>',
    rain: '<path d="M6 15a4 4 0 0 1-.7-7.9 5.7 5.7 0 0 1 10.8-.9A4.5 4.5 0 0 1 18 15h-1M8 16l-1 3m6-3-1 4m6-3-1 3"/>',
    fan: '<path d="M3 8h13a3 3 0 1 0-3-3M2 12h17a2 2 0 1 1-2 2M4 16h8a2 2 0 1 1-2 2"/>',
    brown: '<path d="M3 12h3l2-5 3 10 3-12 3 9 2-2h2"/>',
    expand: '<path d="m6 18 12-12M8 6h10v10"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1"/>'
  };
  const STUDIO_ART = `<svg class="fv-engraving" viewBox="0 0 580 360" fill="none" aria-hidden="true" preserveAspectRatio="xMaxYMid slice">
    <g class="fv-engraving-grid" stroke-width="1"><path d="M70 38h510M70 94h510M70 150h510M70 206h510M70 262h510M70 318h510M103 0v360m56-360v360m56-360v360m56-360v360m56-360v360m56-360v360m56-360v360m56-360v360m56-360v360"/></g>
    <g class="fv-engraving-rings" stroke-width="1"><circle cx="435" cy="178" r="145"/><circle cx="435" cy="178" r="129"/><circle cx="435" cy="178" r="113"/><circle cx="435" cy="178" r="97"/><circle cx="435" cy="178" r="81"/><circle cx="435" cy="178" r="65"/><circle cx="435" cy="178" r="49"/><circle cx="435" cy="178" r="33"/><circle cx="435" cy="178" r="17"/></g>
    <path class="fv-engraving-wave" d="M178 178h77l11-9 11 9h29l11-28 10 50 11-22h27l8-17 9 36 14-59 11 84 14-121 12 151 14-108 13 56 13-36h26l8-15 10 29 12-14h59" stroke-width="1.5" stroke-linejoin="round"/>
    <g class="fv-engraving-wave"><circle cx="435" cy="33" r="3" fill="currentColor"/><circle cx="290" cy="178" r="3" fill="currentColor"/><circle cx="435" cy="323" r="3" fill="currentColor"/></g>
    </svg>`;

  const S = {
    root: null, dock: null, uid: null, scope: 'guest', epoch: 0,
    playlist: [], unknownTracks: [], customLinks: [], selectedId: '', volume: 50,
    fetched: false, fetch: null, volumeDirty: false, saves: Promise.resolve(), editId: '',
    tag: '', query: '', video: null, ambient: 'silent', audio: null,
    source: null, sequence: 0, alarm: 0, data: null, lastPhase: ''
  };

  function localGet(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }
  function localJson(key) { try { return JSON.parse(localGet(key)); } catch (_) { return null; } }
  function localSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} }
  function t(key) { return TEXT[key][localGet('hub_system_language') === 'vi' ? 1 : 0]; }
  function icon(type) { return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[type]}</svg>`; }
  function node(tag, className, content) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content != null) el.textContent = content;
    return el;
  }
  function $(selector) { return S.root && S.root.querySelector(selector); }
  function put(el, value) { if (el && el.textContent !== value) el.textContent = value; }
  function clamp(n, low, high) { return Math.min(high, Math.max(low, n)); }
  function clean(str, max) { return typeof str === 'string' ? str.trim().slice(0, max) : ''; }
  function uid() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }

  // Read/write browser-local timers separately from the shared music-library cloud data.
  function timerKey() { return TIMER_KEY + S.scope; }
  function readTimer() {
    const raw = localJson(timerKey()) || {};
    const input = raw.session;
    const session = input && typeof input.id === 'string'
      && ['running', 'paused', 'done'].includes(input.phase)
      && Number.isFinite(input.deadline) && Number.isFinite(input.left)
      && Number.isInteger(input.minutes) && input.minutes >= 1 && input.minutes <= 120
      ? {
          id: input.id, phase: input.phase, deadline: input.deadline,
          left: clamp(input.left, 0, input.minutes * 60000),
          goal: clean(input.goal, 120), minutes: input.minutes
        }
      : null;
    S.data = {
      minutes: Number.isInteger(raw.minutes) && raw.minutes >= 1 && raw.minutes <= 120 ? raw.minutes : 25,
      goal: clean(raw.goal, 120), session: session,
      history: Array.isArray(raw.history) ? raw.history.filter(row =>
        row && typeof row.id === 'string' && Number.isInteger(row.minutes) && row.minutes >= 1 && row.minutes <= 120 &&
        typeof row.goal === 'string' && Number.isFinite(row.ended) && Math.abs(row.ended) <= 8640000000000000
      ).slice(0, 12) : []
    };
  }
  function saveTimer() { localSet(timerKey(), S.data); }
  function remaining(session) {
    if (!session) return S.data.minutes * 60000;
    return session.phase === 'running' ? clamp(session.deadline - Date.now(), 0, session.minutes * 60000) : session.left;
  }
  function reconcile() {
    const session = S.data.session;
    if (!session || session.phase !== 'running' || remaining(session) > 0) return;
    session.phase = 'done';
    session.left = 0;
    if (!S.data.history.some(row => row.id === session.id)) {
      S.data.history = [{ id: session.id, goal: session.goal, minutes: session.minutes, ended: session.deadline }].concat(S.data.history).slice(0, 12);
    }
    saveTimer();
    showHistory();
  }
  function format(ms) {
    const secs = Math.ceil(ms / 1000);
    return String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0');
  }
  function tick() {
    clearTimeout(S.alarm);
    reconcile();
    const session = S.data.session;
    const phase = session ? session.phase : 'ready';
    const left = remaining(session);
    const clock = format(left);
    if (S.root) {
      const consoleEl = $('.fv-console');
      if (consoleEl.dataset.phase !== phase) consoleEl.dataset.phase = phase;
      put($('#fv-clock'), clock);
      put($('#fv-phase'), t(phase));
      const progress = $('#fv-progress');
      const total = (session ? session.minutes : S.data.minutes) * 60000;
      progress.value = 1 - (left / total);
      if (S.lastPhase !== phase) {
        S.lastPhase = phase;
        const locked = phase === 'running' || phase === 'paused';
        const minutes = session ? session.minutes : S.data.minutes;
        const duration = $('#fv-duration');
        duration.value = String(minutes);
        duration.readOnly = locked;
        $('#fv-goal').readOnly = locked;
        S.root.querySelectorAll('[data-minutes]').forEach(btn => {
          btn.setAttribute('aria-pressed', String(Number(btn.dataset.minutes) === minutes));
          btn.disabled = locked;
        });
        put($('#fv-start-label'), t(({ ready: 'start', running: 'pause', paused: 'resume', done: 'again' })[phase]));
        $('#fv-reset').hidden = phase === 'ready';
      }
    }
    syncDock(phase, clock);
    if (phase === 'running' && !document.hidden) {
      S.alarm = setTimeout(tick, Math.max(20, (left % 1000 || 1000) + 12));
    }
  }
  function setDuration(minutes) {
    S.data.minutes = minutes;
    if (S.data.session?.phase === 'done') S.data.session = null;
    $('#fv-duration').value = String(minutes);
    S.root.querySelectorAll('[data-minutes]').forEach(btn => btn.setAttribute('aria-pressed', String(Number(btn.dataset.minutes) === minutes)));
    saveTimer();
    tick();
  }
  function toggleTimer() {
    reconcile();
    const session = S.data.session;
    if (session?.phase === 'running') {
      session.left = remaining(session);
      session.phase = 'paused';
    } else if (session?.phase === 'paused') {
      session.deadline = Date.now() + session.left;
      session.phase = 'running';
    } else {
      const input = $('#fv-duration');
      if (!input.reportValidity()) return;
      const minutes = input.valueAsNumber;
      S.data.minutes = minutes;
      S.data.goal = clean($('#fv-goal').value, 120);
      S.data.session = {
        id: uid(), phase: 'running', minutes: minutes, goal: S.data.goal,
        deadline: Date.now() + minutes * 60000, left: minutes * 60000
      };
    }
    saveTimer();
    tick();
  }
  function resetTimer() {
    const session = S.data.session;
    if (!session) return;
    if (session.phase !== 'done' && !window.confirm(t('resetConfirm'))) return;
    S.data.session = null;
    saveTimer();
    tick();
    $('#fv-start').focus();
  }
  function showHistory() {
    const list = $('#fv-history');
    if (!list) return;
    const locale = localGet('hub_system_language') === 'vi' ? 'vi' : 'en';
    const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    list.replaceChildren();
    if (!S.data.history.length) {
      list.append(node('li', 'fv-empty', t('historyEmpty')));
      return;
    }
    S.data.history.slice(0, 4).forEach(row => {
      const line = node('li', 'fv-history-row');
      const time = node('time', '', date.format(row.ended));
      time.dateTime = new Date(row.ended).toISOString();
      const desc = node('div');
      desc.append(node('strong', '', row.goal || t('unnamed')), time);
      line.append(desc, node('span', 'fv-history-minutes', row.minutes + ' ' + t('minutes')));
      list.append(line);
    });
  }

  // Browser audio never starts on load. Synthesize one loop on explicit user input.
  function makeNoise(context, type) {
    const frames = context.sampleRate * 4;
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const output = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < frames; i += 1) {
      const white = Math.random() * 2 - 1;
      brown = brown * 0.992 + white * 0.055;
      const wave = i / context.sampleRate;
      output[i] = type === 'rain'
        ? white * (0.22 + 0.035 * Math.sin(wave * Math.PI))
        : type === 'fan'
          ? brown * 0.38 + Math.sin(wave * Math.PI * 100) * 0.025 + white * 0.035
          : brown * 0.56;
    }
    const fade = Math.round(context.sampleRate * 0.12);
    for (let i = 0; i < fade; i += 1) {
      output[i] *= i / fade;
      output[frames - 1 - i] *= i / fade;
    }
    return buffer;
  }
  function stopSource() {
    const track = S.source;
    if (!track) return;
    const now = S.audio.currentTime;
    track.gain.gain.cancelScheduledValues(now);
    track.gain.gain.setTargetAtTime(0, now, 0.025);
    track.source.stop(now + 0.15);
    S.source = null;
  }
  function gainValue() { return Math.pow(S.volume / 100, 1.65) * 0.82; }
  async function selectAmbient(type) {
    const generation = ++S.sequence;
    put($('#fv-audio-error'), '');
    if (type === 'silent' || (type === S.ambient && S.source)) {
      stopSource();
      S.ambient = 'silent';
      refreshSound();
      tick();
      const context = S.audio;
      if (context) setTimeout(() => {
        if (S.audio === context && S.sequence === generation && !S.source) context.suspend().catch(() => {});
      }, 180);
      return;
    }
    closeVideo(false);
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error('Web Audio unavailable');
      if (!S.audio) S.audio = new Audio();
      const context = S.audio;
      await context.resume();
      if (generation !== S.sequence) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      const tone = context.createBiquadFilter();
      tone.type = type === 'rain' ? 'bandpass' : 'lowpass';
      tone.frequency.value = ({ rain: 1500, fan: 320, brown: 540 })[type];
      tone.Q.value = type === 'rain' ? 0.45 : 0.65;
      source.buffer = makeNoise(context, type);
      source.loop = true;
      source.connect(tone).connect(gain).connect(context.destination);
      source.onended = () => { source.disconnect(); tone.disconnect(); gain.disconnect(); };
      gain.gain.value = 0;
      stopSource();
      source.start();
      gain.gain.setTargetAtTime(gainValue(), context.currentTime, 0.055);
      S.source = { source, gain };
      S.ambient = type;
      refreshSound();
      tick();
    } catch (_) {
      if (generation === S.sequence) put($('#fv-audio-error'), t('audioError'));
    }
  }
  function setVolume(value) {
    S.volume = Math.round(clamp(value, 0, 100));
    if (S.source) S.source.gain.gain.setTargetAtTime(gainValue(), S.audio.currentTime, 0.035);
    refreshSound();
  }
  function refreshSound() {
    if (!S.root) return;
    S.root.querySelectorAll('[data-ambient]').forEach(btn =>
      btn.setAttribute('aria-pressed', String(btn.dataset.ambient === S.ambient))
    );
    const slider = $('#fv-volume');
    if (Number(slider.value) !== S.volume) slider.value = String(S.volume);
    put($('#fv-volume-value'), S.volume + '%');
  }

  // Music library uses the existing HubDB adapter; never auto-plays a restored selection.
  function videoId(value) {
    const text = clean(value, 2048);
    if (/^[\w-]{11}$/.test(text)) return text;
    try {
      const url = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
      const host = url.hostname.toLowerCase();
      const bits = url.pathname.split('/');
      const result = host === 'youtu.be' ? bits[1] :
        ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com', 'youtube-nocookie.com', 'music.youtube.com'].includes(host)
          ? bits[1] === 'watch' ? url.searchParams.get('v') : ['shorts', 'embed', 'live'].includes(bits[1]) ? bits[2] : null
          : null;
      return /^[\w-]{11}$/.test(result || '') ? result : null;
    } catch (_) { return null; }
  }
  function parseTags(tags) {
    return Array.from(new Set(tags.map(tag => clean(tag, 28).replace(/^#+/, '').trim().toLowerCase()).filter(Boolean))).slice(0, 12);
  }
  function unpack(rows) {
    const known = [];
    const unknown = [];
    const keys = new Set();
    rows.forEach(item => {
      const vid = item && videoId(item.videoId);
      if (!vid || typeof item.id !== 'string' || !item.id || keys.has(item.id)) {
        unknown.push(item);
        return;
      }
      keys.add(item.id);
      known.push({
        ...item, id: item.id, videoId: vid, name: clean(item.name, 120) || vid,
        icon: clean(item.icon, 12) || '♫', tags: Array.isArray(item.tags) ? parseTags(item.tags) : []
      });
    });
    S.playlist = known;
    S.unknownTracks = unknown;
  }
  function fetchLibrary() {
    if (S.fetch) return S.fetch;
    const epoch = S.epoch;
    const cached = localJson(LEGACY_PLAYLIST);
    const request = typeof HubDB === 'undefined' ? Promise.resolve(null) : Promise.resolve().then(() => HubDB.loadFocusData());
    S.fetch = request.catch(() => null).then(data => {
      if (epoch !== S.epoch) return;
      const source = data || localJson('hub_focus_data') || {};
      const rows = Array.isArray(source.playlist) && (source.playlist.length || source.libraryVersion === 2) ? source.playlist
        : Array.isArray(cached) && cached.length ? cached : DEFAULTS;
      unpack(rows);
      S.customLinks = Array.isArray(source.customLinks) ? source.customLinks : [];
      S.selectedId = (S.playlist.find(row => row.id === source.lastStation)
        || S.playlist.find(row => row.videoId === source.lastStation)
        || S.playlist.find(row => row.name === source.lastStation)
        || S.playlist[0])?.id || '';
      if (!S.volumeDirty && Number.isFinite(source.volume)) setVolume(source.volume);
      S.fetched = true;
      if (S.volumeDirty) saveLibrary();
      if (S.root) {
        $('#fv-add').disabled = false;
        refreshLibrary(true);
      }
    });
    return S.fetch;
  }
  function saveLibrary() {
    if (!S.fetched || typeof HubDB === 'undefined') return;
    const epoch = S.epoch;
    const snapshot = {
      libraryVersion: 2, customLinks: S.customLinks, playlist: S.playlist.concat(S.unknownTracks),
      lastStation: S.selectedId, volume: S.volume
    };
    S.saves = S.saves.catch(() => {}).then(() => {
      if (epoch === S.epoch) return HubDB.saveFocusData(snapshot);
    }).catch(() => {});
  }
  function filtered() {
    const needle = S.query.toLocaleLowerCase().trim();
    return S.playlist.filter(row =>
      (!S.tag || row.tags.includes(S.tag)) && (!needle ||
        (row.name + ' ' + row.tags.join(' ')).toLocaleLowerCase().includes(needle))
    );
  }
  function refreshLibrary(tagsChanged) {
    const list = $('#fv-tracks');
    if (!list) return;
    if (tagsChanged) {
      const select = $('#fv-tag');
      const tags = Array.from(new Set(S.playlist.flatMap(row => row.tags))).sort();
      if (S.tag && !tags.includes(S.tag)) S.tag = '';
      const all = node('option', '', t('all'));
      all.value = '';
      select.replaceChildren(all);
      tags.forEach(tag => {
        const option = node('option', '', '#' + tag);
        option.value = tag;
        select.append(option);
      });
      select.value = S.tag;
    }
    const rows = filtered();
    const status = !S.fetched ? t('loading') : rows.length + ' ' + t('count');
    put($('#fv-count'), status);
    list.replaceChildren();
    if (!rows.length) {
      list.append(node('li', 'fv-empty', !S.fetched ? t('loading') : S.playlist.length ? t('empty') : t('emptyLibrary')));
      return;
    }
    rows.forEach(row => {
      const li = node('li', 'fv-track');
      li.dataset.selected = String(S.selectedId === row.id);
      const open = node('button', 'fv-track-open');
      open.type = 'button';
      open.dataset.open = row.id;
      open.setAttribute('aria-label', t('preview') + ': ' + row.name);
      const tile = node('span', 'fv-track-icon', row.icon);
      tile.setAttribute('aria-hidden', 'true');
      const labels = node('span', 'fv-track-labels');
      labels.append(node('strong', '', row.name));
      if (row.tags.length) labels.append(node('small', '', row.tags.map(tag => '#' + tag).join('  ')));
      const play = node('span', 'fv-glyph', '▶');
      play.setAttribute('aria-hidden', 'true');
      open.append(tile, labels, play);
      li.append(open);
      if (!row._default) {
        const edit = node('button', 'fv-btn fv-track-edit', t('edit'));
        edit.type = 'button';
        edit.dataset.edit = row.id;
        edit.setAttribute('aria-label', t('edit') + ': ' + row.name);
        li.append(edit);
      }
      list.append(li);
    });
  }
  function watchUrl(vid) { return 'https://www.youtube.com/watch?v=' + vid; }
  function openVideo(row) {
    if (!S.root || !row || !videoId(row.videoId)) return;
    selectAmbient('silent');
    S.video = row;
    if (S.playlist.some(track => track.id === row.id) && S.selectedId !== row.id) {
      S.selectedId = row.id;
      saveLibrary();
    }
    S.root.querySelectorAll('[data-open]').forEach(btn => { btn.parentElement.dataset.selected = String(btn.dataset.open === S.selectedId); });
    const panel = $('#fv-video');
    panel.hidden = false;
    put($('#fv-video-title'), row.name);
    const embed = node('iframe', 'fv-iframe');
    embed.title = t('video') + ': ' + row.name;
    embed.src = 'https://www.youtube-nocookie.com/embed/' + row.videoId + '?playsinline=1&rel=0';
    embed.referrerPolicy = 'strict-origin-when-cross-origin';
    embed.allow = 'encrypted-media; picture-in-picture; fullscreen';
    embed.allowFullscreen = true;
    $('#fv-video-slot').replaceChildren(embed);
    $('#fv-external').href = watchUrl(row.videoId);
    $('#fv-video-title').focus();
    panel.scrollIntoView({ block: 'nearest' });
  }
  function closeVideo(restoreFocus) {
    if (!S.video) return;
    const id = S.video.id;
    S.video = null;
    if (!S.root) return;
    $('#fv-video-slot').replaceChildren();
    $('#fv-video').hidden = true;
    if (restoreFocus) {
      const target = Array.from(S.root.querySelectorAll('[data-open]')).find(btn => btn.dataset.open === id);
      (target || $('#fv-search')).focus();
    }
  }
  function shiftTrack(delta) {
    const rows = filtered();
    if (!rows.length) return;
    const pos = rows.findIndex(row => row.id === S.selectedId);
    openVideo(rows[pos < 0 ? delta > 0 ? 0 : rows.length - 1 : (pos + delta + rows.length) % rows.length]);
  }
  function editTrack(row) {
    if (!S.fetched) return;
    const dialog = $('#fv-editor');
    const form = $('#fv-form');
    S.editId = row ? row.id : '';
    form.reset();
    form.elements.link.setCustomValidity('');
    form.elements.name.setCustomValidity('');
    put($('#fv-editor-title'), t(row ? 'edit' : 'add'));
    form.elements.link.value = row ? watchUrl(row.videoId) : '';
    form.elements.name.value = row ? row.name : '';
    form.elements.emoji.value = row ? row.icon : '';
    form.elements.tags.value = row ? row.tags.join(', ') : '';
    $('#fv-remove').hidden = !row;
    dialog.showModal();
    form.elements.link.focus();
  }
  function saveTrack(event) {
    event.preventDefault();
    if (!S.fetched) return;
    const form = event.currentTarget;
    const vid = videoId(form.elements.link.value);
    const name = clean(form.elements.name.value, 120);
    if (!vid) {
      form.elements.link.setCustomValidity(t('invalidLink'));
      form.elements.link.reportValidity();
      return;
    }
    if (!name) {
      form.elements.name.setCustomValidity(t('name'));
      form.elements.name.reportValidity();
      return;
    }
    const row = {
      id: S.editId || 'custom_' + uid(), name: name, videoId: vid,
      icon: clean(form.elements.emoji.value, 12) || '♫', tags: parseTags(form.elements.tags.value.split(','))
    };
    if (S.editId) {
      S.playlist = S.playlist.map(item => item.id === row.id && !item._default ? { ...item, ...row } : item);
      if (S.video?.id === row.id) closeVideo(false);
    } else {
      S.playlist = S.playlist.concat(row);
      S.tag = '';
      S.query = '';
      $('#fv-search').value = '';
    }
    saveLibrary();
    $('#fv-editor').close();
    refreshLibrary(true);
    (Array.from(S.root.querySelectorAll('[data-edit]')).find(button => button.dataset.edit === row.id) || $('#fv-add')).focus();
  }
  function deleteTrack() {
    const id = S.editId;
    if (!S.fetched || !S.playlist.some(row => row.id === id && !row._default) || !window.confirm(t('removeConfirm'))) return;
    if (S.video?.id === id) closeVideo(false);
    S.playlist = S.playlist.filter(row => row.id !== id);
    if (S.selectedId === id) S.selectedId = S.playlist[0]?.id || '';
    saveLibrary();
    $('#fv-editor').close();
    refreshLibrary(true);
    $('#fv-add').focus();
  }

  // Rendering: the router owns the page; only the small status dock lives outside it.
  function syncDock(phase, clock) {
    if (!S.dock) return;
    const engaged = phase === 'running' || phase === 'paused' || phase === 'done';
    const audible = S.ambient !== 'silent';
    S.dock.hidden = Boolean(S.root) || (!engaged && !audible);
    put(S.dock.querySelector('[data-dock-time]'), engaged ? clock : '');
    put(S.dock.querySelector('[data-dock-text]'), engaged ? (phase === 'done' ? t('done') : t(phase)) : t(S.ambient));
    const stop = S.dock.querySelector('[data-dock-stop]');
    stop.hidden = !audible;
    stop.setAttribute('aria-label', t('stop'));
    stop.title = t('stop');
    S.dock.setAttribute('aria-label', t('dock'));
    S.dock.querySelector('[data-dock-open]').setAttribute('aria-label', t('return'));
  }

  function render(container) {
    const root = node('section', 'fv-studio');
    root.setAttribute('aria-labelledby', 'fv-title');
    root.lang = localGet('hub_system_language') === 'vi' ? 'vi' : 'en';
    root.innerHTML = `
      <header class="fv-masthead">
        <div>
          <p class="fv-overline"><span class="fv-mast-mark" aria-hidden="true"></span> PERSONAL HUB <span aria-hidden="true">/</span> STUDIO</p>
          <h1 id="fv-title" tabindex="-1">${t('title')}<span aria-hidden="true">.</span></h1>
          <p class="fv-intro">${t('intro')}</p>
        </div>
      </header>
      <div class="fv-session-grid">
        <section class="fv-console" aria-label="${t('room')}" data-phase="ready">
          ${STUDIO_ART}
          <div class="fv-console-inner">
            <div class="fv-console-top">
              <p class="fv-overline"><span class="fv-station-code" aria-hidden="true">01</span> ${t('room')}</p>
              <p class="fv-phase" role="status"><span aria-hidden="true"></span><span id="fv-phase"></span></p>
            </div>
            <div class="fv-clock-group">
              <div id="fv-clock" role="timer" aria-label="${t('clock')}" aria-live="off">25:00</div>
              <progress id="fv-progress" max="1" value="0" aria-label="${t('progress')}"></progress>
            </div>
            <form id="fv-session-form" class="fv-session-form" autocomplete="off">
              <div class="fv-length">
                <label class="fv-field-label" for="fv-duration">${t('duration')}</label>
                <div class="fv-preset-row">
                  <button type="button" class="fv-btn fv-preset" data-minutes="25" aria-pressed="true">25 ${t('minutes')}</button>
                  <button type="button" class="fv-btn fv-preset" data-minutes="50" aria-pressed="false">50 ${t('minutes')}</button>
                  <input id="fv-duration" class="fv-field fv-minutes" type="number" required min="1" max="120" step="1" aria-label="${t('duration')} (${t('minutes')})" inputmode="numeric" value="25">
                </div>
              </div>
              <div class="fv-intention">
                <label class="fv-field-label" for="fv-goal">${t('goal')} <span>· ${t('optional')}</span></label>
                <input id="fv-goal" class="fv-field" type="text" maxlength="120" placeholder="${t('examples')}">
              </div>
              <div class="fv-session-actions">
                <button type="submit" id="fv-start" class="fv-btn fv-primary"><span aria-hidden="true" class="fv-start-glyph"></span><span id="fv-start-label">${t('start')}</span></button>
                <button type="button" id="fv-reset" class="fv-btn fv-reset" hidden>${t('reset')}</button>
              </div>
            </form>
          </div>
        </section>
        <aside class="fv-sounds" aria-labelledby="fv-sound-title">
          <p class="fv-overline"><span class="fv-station-code" aria-hidden="true">02</span> SOUND</p>
          <h2 id="fv-sound-title">${t('sound')}</h2>
          <div class="fv-scenes">
            ${['silent', 'rain', 'fan', 'brown'].map(type => `<button type="button" class="fv-scene" data-ambient="${type}" aria-pressed="false"><span class="fv-scene-icon">${icon(type)}</span><span>${t(type)}</span><i aria-hidden="true"></i></button>`).join('')}
          </div>
          <div class="fv-volume-group">
            <div><label class="fv-field-label" for="fv-volume">${t('volume')}</label><span id="fv-volume-value" aria-hidden="true">50%</span></div>
            <input id="fv-volume" type="range" min="0" max="100" step="1" value="50">
          </div>
          <p class="fv-muted">${t('soundHint')}</p>
          <p class="fv-issue" id="fv-audio-error" role="status"></p>
        </aside>
      </div>

      <section class="fv-video" id="fv-video" aria-labelledby="fv-video-title" hidden>
        <div class="fv-panel-head">
          <div><p class="fv-overline">ON THE DECK <span aria-hidden="true">/</span> YOUTUBE</p><h2 id="fv-video-title" tabindex="-1"></h2></div>
          <button class="fv-btn" id="fv-close-video" type="button">${t('close')}</button>
        </div>
        <div id="fv-video-slot"></div>
        <div class="fv-video-controls">
          <button type="button" class="fv-btn" id="fv-prev">${t('prev')}</button>
          <button type="button" class="fv-btn" id="fv-next">${t('next')}</button>
          <a class="fv-btn" id="fv-external" target="_blank" rel="noopener noreferrer">${t('external')}</a>
        </div>
        <p class="fv-muted">${t('playerHint')}</p>
      </section>

      <div class="fv-lower-grid">
        <section class="fv-shelf" id="fv-library" aria-labelledby="fv-library-title">
          <div class="fv-panel-head">
            <div><p class="fv-overline"><span class="fv-station-code" aria-hidden="true">03</span> LIBRARY</p><h2 id="fv-library-title">${t('library')}</h2></div>
            <button type="button" class="fv-btn fv-accent-outline" id="fv-add" disabled><span aria-hidden="true">+</span> ${t('add')}</button>
          </div>
          <p class="fv-muted">${t('libraryHint')}</p>
          <div class="fv-tools">
            <input id="fv-search" autocomplete="off" class="fv-field" type="search" aria-label="${t('search')}" placeholder="${t('search')}">
            <select id="fv-tag" class="fv-field" aria-label="${t('filter')}"></select>
          </div>
          <p class="fv-count" id="fv-count" aria-live="polite"></p>
          <ul id="fv-tracks" class="fv-tracks"></ul>
        </section>
        <section class="fv-log" aria-labelledby="fv-history-title">
          <div class="fv-panel-head"><div><p class="fv-overline"><span class="fv-station-code" aria-hidden="true">04</span> LOGBOOK</p><h2 id="fv-history-title">${t('history')}</h2></div></div>
          <ul id="fv-history" class="fv-history"></ul>
          <p class="fv-muted">${t('localHistory')}</p>
        </section>
      </div>

      <dialog id="fv-editor" class="fv-editor" aria-labelledby="fv-editor-title">
        <form id="fv-form" autocomplete="off">
          <h2 id="fv-editor-title">${t('add')}</h2>
          <label><span>${t('link')}</span><input class="fv-field" name="link" required maxlength="2048" spellcheck="false" placeholder="https://youtu.be/…"></label>
          <label><span>${t('name')}</span><input class="fv-field" name="name" required maxlength="120"></label>
          <div class="fv-editor-fields">
            <label><span>${t('emoji')}</span><input class="fv-field" name="emoji" maxlength="12" placeholder="♫"></label>
            <label><span>${t('tags')}</span><input class="fv-field" name="tags" maxlength="350" placeholder="lofi, focus"></label>
          </div>
          <div class="fv-editor-actions">
            <button class="fv-btn fv-danger" type="button" id="fv-remove" hidden>${t('remove')}</button>
            <button class="fv-btn" type="button" id="fv-cancel">${t('cancel')}</button>
            <button class="fv-btn fv-primary" type="submit">${t('save')}</button>
          </div>
        </form>
      </dialog>`;

    S.root = root;
    S.lastPhase = '';
    container.replaceChildren(root);
    const session = S.data.session;
    $('#fv-goal').value = session && ['running', 'paused'].includes(session.phase) ? session.goal : S.data.goal;
    $('#fv-search').value = S.query;
    $('#fv-add').disabled = !S.fetched;
    $('#fv-session-form').addEventListener('submit', event => { event.preventDefault(); toggleTimer(); });
    $('#fv-reset').addEventListener('click', resetTimer);
    $('#fv-goal').addEventListener('input', event => {
      S.data.goal = clean(event.target.value, 120);
      saveTimer();
    });
    $('#fv-duration').addEventListener('input', event => {
      if (event.target.validity.valid) setDuration(event.target.valueAsNumber);
    });
    $('#fv-duration').addEventListener('blur', event => {
      if (!event.target.validity.valid) event.target.value = String(S.data.minutes);
    });
    root.querySelectorAll('[data-minutes]').forEach(btn => btn.addEventListener('click', () => setDuration(Number(btn.dataset.minutes))));
    root.querySelectorAll('[data-ambient]').forEach(btn => btn.addEventListener('click', () => selectAmbient(btn.dataset.ambient)));
    $('#fv-volume').addEventListener('input', event => {
      S.volumeDirty = true;
      setVolume(Number(event.target.value));
    });
    $('#fv-volume').addEventListener('change', saveLibrary);
    $('#fv-search').addEventListener('input', event => {
      S.query = event.target.value;
      refreshLibrary(false);
    });
    $('#fv-tag').addEventListener('change', event => {
      S.tag = event.target.value;
      refreshLibrary(false);
    });
    $('#fv-add').addEventListener('click', () => editTrack(null));
    $('#fv-tracks').addEventListener('click', event => {
      const button = event.target.closest('[data-open], [data-edit]');
      if (!button) return;
      const row = S.playlist.find(item => item.id === (button.dataset.open || button.dataset.edit));
      if (!row) return;
      if (button.dataset.open) openVideo(row);
      else editTrack(row);
    });
    $('#fv-form').addEventListener('submit', saveTrack);
    $('#fv-form').addEventListener('input', event => event.target.setCustomValidity(''));
    $('#fv-cancel').addEventListener('click', () => $('#fv-editor').close());
    $('#fv-remove').addEventListener('click', deleteTrack);
    $('#fv-close-video').addEventListener('click', () => closeVideo(true));
    $('#fv-prev').addEventListener('click', () => shiftTrack(-1));
    $('#fv-next').addEventListener('click', () => shiftTrack(1));
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape' && S.video && !$('#fv-editor').open) closeVideo(true);
    });
    refreshSound();
    refreshLibrary(true);
    showHistory();
    tick();
    fetchLibrary();
  }

  function destroy() {
    closeVideo(false);
    S.root = null;
    tick();
  }

  function changeScope(next) {
    if (next === S.uid) return;
    const target = S.root?.parentElement;
    S.epoch += 1;
    S.uid = next;
    S.scope = next ? 'user:' + next : 'guest';
    S.fetch = null;
    S.fetched = false;
    S.volume = 50;
    S.volumeDirty = false;
    S.playlist = [];
    S.customLinks = [];
    S.unknownTracks = [];
    S.tag = S.query = S.selectedId = '';
    closeVideo(false);
    S.root = null;
    readTimer();
    selectAmbient('silent');
    if (target) render(target);
    else tick();
  }

  function initDock() {
    const dock = node('aside', 'fv-dock');
    dock.id = 'fv-dock';
    dock.hidden = true;
    dock.innerHTML = `
      <button class="fv-dock-open" type="button" data-dock-open>${icon('note')}
        <span class="fv-dock-text"><strong>Focus Vibes</strong><small data-dock-text></small></span>
        <span data-dock-time aria-hidden="true"></span>${icon('expand')}
      </button>
      <button class="fv-dock-stop" type="button" data-dock-stop hidden>${icon('stop')}</button>`;
    dock.querySelector('[data-dock-open]').addEventListener('click', () => {
      app.switchTo(ID);
      $('#fv-title')?.focus();
    });
    dock.querySelector('[data-dock-stop]').addEventListener('click', () => selectAmbient('silent'));
    document.body.append(dock);
    S.dock = dock;
  }

  if (typeof HubDB !== 'undefined' && typeof HubDB.getAuthStatus === 'function') {
    S.uid = HubDB.getAuthStatus().uid;
    if (S.uid) S.scope = 'user:' + S.uid;
  }
  readTimer();
  initDock();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) closeVideo(false);
    tick();
  });
  window.addEventListener('storage', event => {
    if (event.key !== timerKey()) return;
    readTimer();
    if (S.root) {
      $('#fv-goal').value = S.data.session?.goal || S.data.goal;
      S.lastPhase = '';
      showHistory();
    }
    tick();
  });
  window.addEventListener('hubLanguageChanged', () => {
    if (S.root) {
      const target = S.root.parentElement;
      closeVideo(false);
      if (target) render(target);
    } else tick();
  });
  if (typeof HubDB !== 'undefined' && typeof HubDB.onAuthChange === 'function') {
    HubDB.onAuthChange(event => changeScope(event.uid || null));
  }

  app.register({ id: ID, name: 'Focus Vibes', icon: '🎧', render: render, destroy: destroy });
  tick();

  // Preserve the legacy cross-module entry points without reviving hidden video playback.
  window.__focusVibe = {
    togglePlay: () => {
      if (S.ambient !== 'silent') return selectAmbient('silent');
      if (S.video && S.root) return closeVideo(true);
      if (!S.root) app.switchTo(ID);
      const row = S.playlist.find(item => item.id === S.selectedId);
      if (row) openVideo(row);
    },
    setVolume: value => {
      if (!Number.isFinite(value)) return;
      S.volumeDirty = true;
      setVolume(value * 100);
      saveLibrary();
    },
    loadVideo: (value, name) => {
      const id = videoId(value);
      if (!id) return;
      if (!S.root) app.switchTo(ID);
      openVideo(S.playlist.find(row => row.videoId === id) || { id: id, videoId: id, name: clean(name, 120) || id });
    },
    playNextTrack: () => {
      if (!S.root) app.switchTo(ID);
      shiftTrack(1);
    },
    getState: () => ({ isPlaying: Boolean(S.source), currentVibe: S.video?.name || (S.ambient === 'silent' ? '' : t(S.ambient)) })
  };
})();

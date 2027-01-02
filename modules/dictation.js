const dictationModule = (() => {
  'use strict';
  const C = DictationCore,
    M = DictationMedia;
  const $ = (q) => root?.querySelector(q),
    esc = (s) =>
      String(s ?? '').replace(
        /[&<>"']/g,
        (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
      );
  const vi = () => localStorage.getItem('hub_system_language') === 'vi',
    t = (a, b) => (vi() ? b : a);
  const paths = {
    wave: 'M2 10v4m4-9v14M10 2v20m4-16v12m4-14v16m4-11v6',
    home: 'M3 10L12 3l9 7v11h-6v-7H9v7H3Z',
    book: 'M3 3h5v18H3zm8 0v18m3-17 4-1 4 17-4 1z',
    replay: 'M4 11a8 8 0 1 1 1 5M4 4v7h7',
    chart: 'M4 20V9m6 11V4m6 16v-8m5 8V6',
    star: 'm12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',
    settings: 'M3 6h5m4 0h9M3 18h10m4 0h4M10 4a2 2 0 1 0 .1 0M15 16a2 2 0 1 0 .1 0',
    plus: 'M12 4v16M4 12h16',
    play: 'M6 3 21 12 6 21Z',
    stop: 'M5 5h14v14H5z',
    prev: 'm14 5-7 7 7 7',
    next: 'm9 5 7 7-7 7',
    mic: 'M9 5a3 3 0 1 1 6 0v7a3 3 0 1 1-6 0zM5 11a7 7 0 1 0 14 0m-7 7v4m-4 0h8',
    close: 'M5 5l14 14M5 19 19 5',
    full: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
    check: 'M4 12l5 5L20 6',
    edit: 'M4 16 17 3l4 4L8 20l-5 1zm11-11 4 4',
    orbit: 'M19 12a7 7 0 1 1-14 0a7 7 0 1 1 14 0M5 12C-6 24 26 10 22 7q-1-1-4 0',
    clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
    spark: 'M12 1q0 11 11 11-11 0-11 11 0-11-11-11 11 0 11-11Z',
    headset: 'M3 14v-3a9 9 0 1 1 18 0v3M3 13h4v8H5a2 2 0 0 1-2-2zm18 0h-4v8h2a2 2 0 0 0 2-2z',
  };
  function icon(id) {
    return `<svg class="dt-icon" viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="${id === 'play' || id === 'stop' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${paths[id]}"/></svg>`;
  }
  const b = (a, label, cls = '', ic = '', title = '') =>
    `<button type="button" data-act="${esc(a)}" class="${cls}" ${title ? `aria-label="${esc(title)}" title="${esc(title)}"` : ''}>${ic ? icon(ic) : ''}${label}</button>`;
  const ib = (a, ic, title, cls = '') => b(a, '', cls, ic, title);
  const options = (pairs, v) =>
    pairs
      .map((p) => {
        const [k, name] = Array.isArray(p) ? p : [p, p];
        return `<option value="${esc(k)}" ${String(v) === String(k) ? 'selected' : ''}>${esc(name)}</option>`;
      })
      .join('');
  const sel = (id, pairs, v, label) =>
    `<label>${label}<select name="${id}">${options(pairs, v)}</select></label>`;
  const fld = (id, label, v = '', attr = '') =>
    `<label>${label}<input name="${id}" value="${esc(v)}" ${attr}></label>`;
  const check = (id, label, on) =>
    `<label class="dt-check"><input type="checkbox" name="${id}" ${on ? 'checked' : ''}>${label}</label>`;
  const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  const tabs = () => [
    ['today', 'home', t('Today', 'Hôm nay')],
    ['library', 'book', t('Library', 'Thư viện')],
    ['review', 'replay', t('Review', 'Ôn tập')],
    ['progress', 'chart', t('Progress', 'Tiến độ')],
    ...(s.settings.game ? [['hangar', 'orbit', t('Hangar', 'Nhà chứa tàu')]] : []),
  ];
  const modes = () => [
    t('Listen', 'Nghe'),
    t('Dictation', 'Nghe chép'),
    t('Read', 'Đọc'),
    'Shadowing',
    t('Roleplay', 'Đổi vai'),
    t('Write', 'Viết'),
  ];
  const goals = () => [
    ['talk', t('Conversation', 'Giao tiếp')],
    ['listen', t('Deep listening', 'Nghe chuyên sâu')],
    ['exam', 'IELTS'],
    ['read', t('Reading & writing', 'Đọc và viết')],
    ['custom', t('Custom', 'Tùy chỉnh')],
  ];
  const flow = () =>
    quick
      ? [0, 3, 4]
      : {
          talk: [0, 1, 2, 3, 4, 5],
          listen: [0, 1, 2, 3],
          exam: [0, 1, 5, 2],
          read: [2, 5, 1],
          custom: s.settings.steps || [0, 1, 2, 3, 4, 5],
        }[s.settings.mode];
  const all = () => [...s.lessons, ...C.samples],
    find = (id) => all().find((l) => l.id === id),
    L = () => find(s.active) || C.samples[0],
    S = () => s.sessions[L().id],
    line = () => L().lines[S().i],
    today = () => C.stats(s),
    due = () => Object.values(s.reviews).filter((r) => r.due <= C.day() && find(r.id)?.lines[r.index]);
  const xp = () => Object.values(s.days).reduce((v, d) => v + d.xp, 0),
    dust = () => Object.values(s.days).reduce((v, d) => v + d.dust, 0) - s.spent;
  const rank = () =>
    ['Cadet', 'Pilot', 'Navigator', 'Captain', 'Admiral'][Math.min(4, Math.floor(xp() / 300))];
  let s,
    root,
    main,
    dialog,
    media,
    uid,
    key,
    tick,
    lifetime = 0,
    page = 'today',
    quick = false,
    focus = false,
    toastTimer,
    filter = {},
    activeAt = 0,
    clock = 0,
    lastSave = 0,
    conflict,
    syncTimer,
    syncing = false,
    revision = 0,
    disableSave = false,
    cloud = '',
    generation = 0;
  let clipURL,
    clipBlob,
    soundPeaks,
    mediaReady = false,
    marked = {},
    showText = false,
    translation = false,
    full = false,
    currentPlay = -1,
    result = null,
    recordStart = 0,
    usedHint = false,
    roleOpen = false,
    clipSaved = false,
    editing = null;
  function msg(text) {
    const el = $('.dt-status');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 4300);
  }
  const storeKey = (account) => 'hub_dictation_' + (account || 'guest');
  function local(k) {
    const a = JSON.parse(localStorage.getItem(k) || 'null');
    return a?.version === 1 ? a : C.initial();
  }
  function persist() {
    if (disableSave || !root) return;
    try {
      localStorage.setItem(key, JSON.stringify(s));
    } catch {
      msg(t('Storage full. Export a backup.', 'Bộ nhớ đầy. Hãy xuất bản sao lưu.'));
    }
  }
  function save() {
    if (disableSave || !root) return;
    s.dirty = true;
    revision++;
    persist();
    if (uid && !conflict) {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(sync, 1300);
    }
  }
  async function sync() {
    if (!uid || !root || disableSave || syncing || conflict) return;
    const life = lifetime,
      syncKey = key;
    syncing = true;
    try {
      const rev = s.rev || 0,
        edits = revision,
        writing = s.dirty;
      const text = writing ? JSON.stringify({ ...s, dirty: false, rev: undefined }) : null;
      if (text && new Blob([text]).size > 970000) throw Error('large');
      const data = await HubDB.dictationSync(uid, writing ? { text, rev } : null);
      if (life !== lifetime) {
        // A route change may unmount the room during a Firestore transaction.
        if (writing && data?.rev) {
          try {
            const copy = local(syncKey);
            if ((copy.rev || 0) === rev) {
              copy.rev = data.rev;
              copy.dirty = JSON.stringify({ ...copy, dirty: false, rev: undefined }) !== text;
              if (root && key === syncKey && s.dirty) {
                s.rev = data.rev;
                persist();
              } else localStorage.setItem(syncKey, JSON.stringify(copy));
            }
          } catch {}
        }
        return;
      }
      if (disableSave) return;
      if (data?.conflict || (!writing && data?.rev > rev && edits !== revision)) {
        conflict = data.remote || data;
        cloud = 'conflict';
        msg(t('Two versions. Check settings.', 'Có hai phiên bản. Xem Cài đặt.'));
      } else if (writing) {
        s.rev = data.rev;
        s.dirty = edits !== revision;
        persist();
        cloud = 'ok';
      } else if (data?.rev > rev) {
        const fresh = JSON.parse(data.text);
        if (valid(fresh)) {
          s = { ...fresh, rev: data.rev, dirty: false };
          persist();
          if (page !== 'practice' && !dialog.open) go(page);
          cloud = 'ok';
        }
      } else cloud = 'ok';
    } catch (e) {
      if (life === lifetime) cloud = e.message === 'large' ? 'large' : 'offline';
    } finally {
      if (life === lifetime) {
        syncing = false;
        if (s.dirty && !conflict && cloud === 'ok') syncTimer = setTimeout(sync, 1800);
        paintCloud();
      }
    }
  }
  function paintCloud() {
    const el = $('[data-act=settings]');
    if (el) el.classList.toggle('dt-alert', ['large', 'conflict', 'offline'].includes(cloud));
  }
  function dashboard() {
    const el = document.getElementById('dct-dashboard');
    if (!el) return;
    let data;
    try {
      data = local(storeKey(HubDB.getAuthStatus().uid));
      if (!valid(data)) return;
    } catch {
      return;
    }
    el.innerHTML =
      icon('wave') +
      `<strong>Dictation</strong><span>${Math.floor(C.stats(data).sec / 60)} / ${Number(data.settings.goal)} min</span><b>${t('Practice', 'Luyện tập')} →</b>`;
  }
  function missions() {
    const d = today();
    return [
      ['listen', 'headset', t('Listen for 5 minutes', 'Nghe trong 5 phút'), Math.floor(d.listen / 60), 5],
      ...(d.swap
        ? [
            [
              'write',
              'edit',
              t('Write for 2 minutes', 'Viết trong 2 phút'),
              Math.floor((d.modes[5] || 0) / 60),
              2,
            ],
          ]
        : [['say', 'mic', t('Reply in 3 turns', 'Tự đáp 3 lượt'), d.spoken, 3]]),
      ['review', 'replay', t('Check 2 sentences', 'Kiểm tra 2 câu'), (d.answers || []).length, 2],
    ];
  }
  function reward(id, amount) {
    const d = today();
    if (d.done.includes(id)) return;
    d.done.push(id);
    d.xp += amount;
  }
  function missionHTML() {
    return missions()
      .map(([id, ic, label, n, target]) => {
        const claimed = today().claimed.includes(id);
        return `<div class="dt-task"><i>${icon(ic)}</i><div><strong>${label}</strong><small>${n} / ${target} · +10 Stardust</small></div>${claimed ? icon('check') : n >= target ? b('claim:' + id, t('Claim', 'Nhận'), 'dt-primary') : ib('mission:' + id, 'next', label, 'dt-flat')}</div>`;
      })
      .join('');
  }
  // Suggested split follows the selected goal. Only active practice advances it.
  let sessionTimes = [0, 0, 0, 0, 0, 0];
  function guide() {
    const step = S().step;
    const weights = quick
      ? [1, 0, 0, 2, 2, 0]
      : {
          talk: [5, 5, 3, 7, 7, 3],
          listen: [10, 10, 4, 6, 0, 0],
          exam: [10, 8, 4, 0, 0, 8],
          read: [0, 5, 10, 0, 0, 15],
          custom: modes().map((_, i) => (flow().includes(i) ? 1 : 0)),
        }[s.settings.mode];
    const target = Math.floor(
      ((quick ? 5 : s.settings.goal) * 60 * weights[step]) / weights.reduce((a, b) => a + b, 0),
    );
    return { target, elapsed: sessionTimes[step] };
  }
  function guideText() {
    const { elapsed, target } = guide();
    return (
      modes()[S().step] +
      ' · ' +
      fmt(elapsed) +
      (target ? ' / ' + fmt(target) : '') +
      (target && elapsed >= target ? ' ✓' : '')
    );
  }
  function accountTime() {
    const now = Date.now(),
      delta = (now - clock) / 1000;
    clock = now;
    if (page !== 'practice' || delta > 3 || delta < 0 || !root || dialog.open || disableSave) return;
    const playing = media.playing || !$('.dt-mine').paused;
    if (!(playing || media.recording || (!document.hidden && now - activeAt < 30000))) return;
    const d = today(),
      before = Math.floor(d.sec / 60);
    d.sec += delta;
    const section = $('.dt-guide');
    sessionTimes[S().step] += delta;
    if (section) {
      const text = guideText();
      if (section.textContent !== text) section.textContent = text;
    }
    if (before < s.settings.goal && d.sec >= s.settings.goal * 60)
      msg(t('Daily goal reached. Keep going if you like!', 'Đã đạt mục tiêu ngày. Bạn có thể học tiếp!'));
    if (quick) {
      quickSeconds += delta;
      const label = $('.dt-quick');
      if (label) label.textContent = fmt(quickSeconds) + ' / 5 min';
      if (quickSeconds - delta < 300 && quickSeconds >= 300) {
        msg(t('Five minutes complete!', 'Đã học được 5 phút!'));
      }
    }
    if (playing) d.listen += delta;
    d.modes[S().step] = (d.modes[S().step] || 0) + delta;
    if (before < Math.floor(d.sec / 60)) reward('min' + before, 2);
    if (now - lastSave > 12000) {
      save();
      lastSave = now;
    }
    const out = $('.dt-counter');
    if (out) out.textContent = fmt(d.sec) + ' / ' + s.settings.goal + ' min';
    if (media.recording) {
      const timer = $('.dt-rec-time');
      if (timer) timer.textContent = fmt((now - recordStart) / 1000);
      if (now - recordStart > 180000) stopRecording();
    }
  }
  function planet(n) {
    return `<span aria-hidden="true" class="dt-world dt-p${Number(n) % 5}"><i></i></span>`;
  }
  function ship(hull = s.hull, color = s.trail, suffix = '') {
    const shade = { ion: '#62defe', solar: '#ffb95d', orchid: '#e889ff' }[hull],
      trail = { cyan: '#69eeff', gold: '#ffae55', pink: '#fa7bda' }[color];
    return `<svg class="dt-ship" viewBox="0 0 260 116" aria-hidden="true">
 <defs><linearGradient id="dt-jet${suffix}"><stop stop-color="${trail}" stop-opacity="0"/><stop offset="1" stop-color="${trail}"/></linearGradient></defs>
 <path d="M0 57L126 47V66Z" fill="url(#dt-jet${suffix})"/><path d="M38 59L125 54V61Z" fill="white"/>
 <path d="M163 56L96 4L135 12L208 49L201 74L131 109L96 111Z" fill="${shade}"/>
 <path d="M155 52L114 19L185 49L178 80L115 99Z" fill="#213963"/>
 <path d="M104 41L146 45L195 36Q230 40 253 57L204 74L116 78Z" fill="#e2edfe"/><path d="M104 41L150 52L251 57L201 75L115 78Z" fill="#7890b6"/>
 <path d="M170 51L194 39L213 42L233 53Z" fill="#183a64"/><path d="M179 50L197 41L215 44Z" fill="${shade}"/>
 <path d="M103 44L139 51L144 72L112 77Z" fill="#203259"/><path d="M107 51L125 55L128 69L111 71Z" fill="${trail}"/>
 <path d="M128 63L189 64L134 95L89 99Z" fill="#d0e0f4"/><path d="M119 76L159 71L133 88L96 94Z" fill="${shade}"/></svg>`;
  }
  function card(l) {
    const p = s.sessions[l.id],
      fav = s.stars.includes(l.id);
    return `<article class="dt-card">${ib('star:' + l.id, 'star', t('Favorite', 'Yêu thích'), fav ? 'dt-fav dt-flat' : 'dt-flat')}<button type="button" class="dt-cover" data-act="start:${esc(l.id)}">${planet(l.art)}<small>${esc(l.topic)} · ${esc(l.level)}</small><strong>${esc(l.title)}</strong><span>${esc(l.accent)} · ${l.lines.length} ${t('lines', 'câu')} ${p?.completed ? '✓' : p ? '· ' + (p.i + 1) + '/' + l.lines.length : ''}</span></button>${l.custom ? `<div class="dt-actions">${b('edit:' + l.id, t('Edit', 'Sửa'), 'dt-flat', 'edit')}${b('delete:' + l.id, t('Remove', 'Xóa'), 'dt-flat')}</div>` : ''}</article>`;
  }
  function header() {
    return `<header class="dt-header"><h1>${icon('wave')}Dictation</h1><div class="dt-actions">${s.settings.game ? b('go:hangar', `${dust()} <span>Stardust</span>`, 'dt-dust dt-flat', 'spark') : ''}${ib('settings', 'settings', t('Settings', 'Cài đặt'))}${b('clip', t('Clip & Learn', 'Cắt & Học'), '', 'headset')}${b('create', t('New lesson', 'Tạo bài'), 'dt-primary', 'plus')}</div></header>
 <nav class="dt-nav">${tabs()
   .map(([id, ic, title]) => b('go:' + id, title, page === id ? 'dt-selected' : '', ic))
   .join('')}</nav>`;
  }
  function overview() {
    const l = L(),
      d = today(),
      g = s.settings.goal,
      n = Math.floor(d.sec / 60),
      v = Math.min(100, (d.sec * 100) / (g * 60)),
      game = s.settings.game;
    return `<section class="dt-hero"><div class="dt-hero-text"><small>${icon('headset')} ${esc(l.level)} · ${esc(goals().find((p) => p[0] === s.settings.mode)?.[1])} · ${esc(l.accent)}</small><h2>${esc(l.title)}</h2><p>${esc(l.prompt || l.topic)}</p><div class="dt-actions">${b(S()?.completed ? 'fresh' : 'start:' + l.id, S()?.completed ? t('Practice again', 'Luyện lại') : S() ? t('Resume', 'Học tiếp') : t('Start lesson', 'Bắt đầu'), 'dt-primary', 'play')}${b('quick', t('Quick 5 min', 'Học nhanh 5′'), 'dt-ghost', 'clock')}</div></div>${game ? `<button type="button" data-act="go:hangar" class="dt-flight" aria-label="Hangar">${ship()}</button>` : ''}</section>
 <div class="dt-columns"><div><div class="dt-between"><h2>${t('Explore lessons', 'Khám phá bài học')}</h2>${b('go:library', t('View all →', 'Xem hết →'), 'dt-flat')}</div><div class="dt-cards">${all()
   .filter((x) => x !== l)
   .slice(0, 3)
   .map(card)
   .join('')}</div>
 <div class="dt-panel dt-launch"><div><h3>${t('Practice a skill', 'Luyện từng kỹ năng')}</h3><small>${esc(l.title)}</small></div><div class="dt-actions">${modes()
   .map((m, i) => b('skill:' + i, m, '', ['headset', 'wave', 'book', 'mic', 'replay', 'edit'][i]))
   .join('')}</div></div></div>
 <aside><div class="dt-panel"><div class="dt-between"><h3>${t('Daily goal', 'Mục tiêu ngày')}</h3>${ib('settings', 'edit', t('Edit goal', 'Đổi mục tiêu'), 'dt-flat')}</div>
 <div class="dt-goal"><div class="dt-ring" style="--pct:${v}%"><b>${Math.round(v)}%</b></div><div><strong>${n} / ${g} min</strong><small>${due().length} ${t('due for review', 'câu đến hạn ôn')}</small>${game ? `<small>${rank()} · ${xp()} XP</small>` : ''}</div></div></div>
 ${game ? `<div class="dt-panel"><div class="dt-between"><h3>${t('Daily missions', 'Nhiệm vụ ngày')}</h3>${ib('swap', 'replay', t('Swap speaking / writing', 'Đổi nói / viết'), 'dt-flat')}</div>${missionHTML()}</div>` : `<div class="dt-panel">${b('go:review', t('Review mistakes', 'Ôn câu sai'), '', 'replay')}</div>`}</aside></div>`;
  }

  function library() {
    const unique = (k) => [...new Set(all().map((l) => l[k]))];
    return `<div class="dt-between"><h2>${t('Lesson library', 'Thư viện bài học')}</h2>${b('create', t('Import', 'Nhập bài'), '', 'plus')}</div><div class="dt-filters">${fld('query', t('Search', 'Tìm bài'), filter.query, 'type="search"')}${[
      ['level', t('Level', 'Trình độ')],
      ['accent', t('Accent', 'Giọng')],
      ['topic', t('Topic', 'Chủ đề')],
      [
        'status',
        t('Status', 'Trạng thái'),
        [
          ['fav', t('Favorites', 'Yêu thích')],
          ['done', t('Completed', 'Hoàn thành')],
          ['new', t('New', 'Chưa học')],
          ['active', t('Active', 'Đang học')],
          ['mine', t('Imported', 'Đã nhập')],
          ['timed', t('Timed', 'Có mốc giờ')],
        ],
      ],
      [
        'length',
        t('Duration', 'Thời lượng'),
        [
          ['short', '< 5 min'],
          ['long', '≥ 5 min'],
        ],
      ],
    ]
      .map(([k, label, a]) => sel(k, [['', t('All', 'Tất cả')], ...(a || unique(k))], filter[k], label))
      .join('')}</div><div class="dt-cards dt-results">${results()}</div>`;
  }
  function results() {
    return (
      all()
        .filter((l) => {
          const p = s.sessions[l.id],
            f = filter,
            duration =
              l.duration ||
              l.lines.at(-1)?.end ||
              l.lines.reduce((v, x) => v + x.text.split(' ').length / 2.5, 0);
          return (
            (!f.query ||
              [l.title, l.topic, ...l.lines.map((x) => x.text)]
                .join(' ')
                .toLowerCase()
                .includes(f.query.toLowerCase())) &&
            ['level', 'topic', 'accent'].every((k) => !f[k] || l[k] === f[k]) &&
            (!f.length || (duration < 300 ? 'short' : 'long') === f.length) &&
            (!f.status ||
              {
                fav: s.stars.includes(l.id),
                done: p?.completed,
                new: !p,
                active: p && !p.completed,
                mine: l.custom,
                timed: l.lines[0].end,
              }[f.status])
          );
        })
        .map(card)
        .join('') || `<p>${t('No matches. Try another filter.', 'Không tìm thấy. Hãy đổi bộ lọc.')}</p>`
    );
  }
  function reviewPage() {
    const labels = {
      extra: t('Extra', 'Thừa'),
      miss: t('Missing', 'Thiếu'),
      replace: t('Substitution', 'Sai từ'),
      pin: t('Saved', 'Đã lưu'),
    };
    const rows = Object.values(s.reviews)
      .filter((r) => find(r.id)?.lines[r.index] && (!filter.error || r.types.includes(filter.error)))
      .sort((a, b) => a.due.localeCompare(b.due));
    return `<div class="dt-between"><h2>${t('Review', 'Ôn tập')} · ${due().length} ${t('due', 'đến hạn')}</h2>${sel('error', [['', t('All', 'Tất cả')], ...Object.entries(labels)], filter.error, t('Filter', 'Lọc'))}</div>
 ${rows.map((r) => `<section class="dt-panel"><small>${esc(find(r.id).title)} · ${esc(r.due)} · ${r.types.map((k) => labels[k]).join(', ')}</small><details><summary>${t('Show sentence', 'Xem câu')} ${r.index + 1}</summary><p>${esc(find(r.id).lines[r.index].text)}</p><s>${esc(r.answer)}</s></details><div class="dt-actions">${b('review:' + r.id + ':' + r.index, t('Try again', 'Luyện lại'), 'dt-primary', 'replay')}${b('forget:' + r.id + ':' + r.index, t('Remove', 'Bỏ khỏi sổ'), 'dt-flat')}</div></section>`).join('') || `<div class="dt-panel"><p>${t('Missed and saved sentences appear here.', 'Các câu sai và câu bạn đánh dấu sẽ xuất hiện ở đây.')}</p>${b('skill:1', t('Practice', 'Luyện nghe chép'), '', 'play')}</div>`}`;
  }
  function progressPage() {
    const range = Number(filter.range || 7),
      days = Array.from({ length: range }, (_, i) => [
        C.day(1 + i - range),
        s.days[C.day(1 + i - range)] || {},
      ]);
    const sum = (k) => days.reduce((a, [, d]) => a + (d[k] || 0), 0);
    const max = Math.max(s.settings.goal * 60, ...days.map(([, d]) => d.sec || 0));
    let streak = 0;
    for (let j = today().sec > 0 ? 0 : -1; s.days[C.day(j)]?.sec > 0; j--) streak++;
    return `<div class="dt-between"><h2>${t('Your progress', 'Tiến độ học')}</h2>${sel('range', [7, 30, 90], range, t('Days', 'Số ngày'))}</div><div class="dt-cards">${[
      [fmt(sum('listen')), t('Listening', 'Đã nghe')],
      [sum('spoken'), t('Replies', 'Lượt tự đáp')],
      [
        sum('checks') ? Math.round(sum('total') / sum('checks')) + '%' : '—',
        t('First try · unaided', 'Lần đầu · tự làm'),
      ],
      [sum('assisted'), t('With help', 'Có gợi ý')],
      [sum('review'), t('Reviewed', 'Đã ôn')],
      [streak, t('Current streak', 'Chuỗi ngày học')],
    ]
      .map(([val, label]) => `<div class="dt-panel"><small>${label}</small><h2>${val}</h2></div>`)
      .join('')}</div>
 <section class="dt-panel"><h3>${t('Time studied', 'Thời gian học')} · ${fmt(sum('sec'))}</h3><div class="dt-bars">${days.map(([k, d]) => `<button type="button" data-act="details:${k}" style="height:${Math.max(3, ((d.sec || 0) / max) * 100)}%" title="${k} · ${fmt(d.sec || 0)}" aria-label="${k}"></button>`).join('')}</div><div class="dt-between"><small>${days[0][0]}</small><small id="dt-detail"></small><small>${C.day()}</small></div>${modes()
   .map(
     (m, j) =>
       `<div class="dt-between"><span>${m}</span><strong>${fmt(days.reduce((a, [, d]) => a + (d.modes?.[j] || 0), 0))}</strong></div>`,
   )
   .join('')}</section>
 <div class="dt-actions">${b('hub:pomodoro', 'Pomodoro', '', 'clock')}${b('hub:time-management', 'Time Management', '', 'chart')}${b('backup', t('Export progress', 'Xuất tiến độ'))}${b('restore', t('Restore', 'Khôi phục'))}</div>`;
  }
  const items = [
    ['hull', 'ion', 'Ion', 0],
    ['hull', 'solar', 'Solar', 20],
    ['hull', 'orchid', 'Orchid', 40],
    ['trail', 'cyan', 'Glacier', 0],
    ['trail', 'gold', 'Aurora', 10],
    ['trail', 'pink', 'Nebula', 30],
  ];
  function hangar() {
    const x = xp();
    return `<section class="dt-hero dt-hangar"><div class="dt-hero-text"><small>${rank()} · ${x} XP</small><h2>${t('Level', 'Cấp')} ${Math.floor(x / 100) + 1}</h2><p>${100 - (x % 100)} XP ${t('to next level', 'đến cấp sau')}</p><progress max="100" value="${x % 100}"></progress></div>${ship()}</section>
 <h2>${t('Star map', 'Bản đồ sao')}</h2><div class="dt-map"><svg class="dt-route" preserveAspectRatio="none" viewBox="0 0 1000 240" aria-hidden="true"><path d="M100 125C175 -6 220 62 300 52S425 210 500 135S625 0 700 52S826 202 900 125" stroke="currentColor" stroke-dasharray="4 7" stroke-width="1.6" fill="none"/></svg>${C.samples.map((l, i) => `<button type="button" data-act="start:${l.id}">${planet(i)}<strong>${esc(l.topic)}</strong><small>${s.sessions[l.id]?.visited ? '✓ ' + t('Visited', 'Đã đến') : t('Explore', 'Khám phá')}</small></button>`).join('')}</div>
 <h2>${t('Collection', 'Bộ sưu tập')} · ${dust()} Stardust</h2>
 <div class="dt-cards">${items.map(([k, id, name, price], i) => `<div class="dt-panel"><div class="dt-preview">${ship(k === 'hull' ? id : s.hull, k === 'trail' ? id : s.trail, '-' + i)}</div><small>${k === 'trail' ? t('Trail', 'Vệt sáng') : t('Ship', 'Tàu')}</small><h3>${name}</h3>${s[k] === id ? `✓ ${t('Equipped', 'Đang dùng')}` : b('equip:' + id, s.owned.includes(id) ? t('Equip', 'Dùng') : t('Buy', 'Mua') + ' · ' + price + ' ✦')}</div>`).join('')}</div>
 <h2>${t('Badges', 'Huy hiệu')}</h2><div class="dt-actions">${[
   [1, t('First flight', 'Chuyến bay đầu')],
   [3, t('Pathfinder', 'Mở đường')],
   [5, t('Star collector', 'Sưu tầm sao')],
 ]
   .map(
     ([n, title]) =>
       `<span>${C.samples.filter((l) => s.sessions[l.id]?.visited).length >= n ? '★' : '☆'} ${title} · ${n}/5</span>`,
   )
   .join('')}</div>`;
  }
  function modal(title, body, submit = '', action = '') {
    dialog.innerHTML = `<form data-form="${action}"><div class="dt-between"><h2>${title}</h2>${ib('close', 'close', t('Close', 'Đóng'))}</div>${body}${submit ? `<button class="dt-primary">${submit}</button>` : ''}</form>`;
    media.stop();
    mine.pause();
    if (media.recording) stopRecording();
    if (!dialog.open) dialog.showModal();
  }
  function settings() {
    const o = s.settings,
      voices = (window.speechSynthesis?.getVoices() || [])
        .filter((v) => v.lang.startsWith('en'))
        .map((v) => v.name);
    const flag = !uid
      ? t('Local profile', 'Hồ sơ trên máy')
      : {
          ok: t('Account sync', 'Đồng bộ tài khoản'),
          offline: t('Offline · local copy', 'Ngoại tuyến · lưu trên máy'),
          large: t('Sync limit reached. Export a copy.', 'Quá dung lượng đồng bộ. Hãy xuất bản sao.'),
          conflict: t('Two versions. Export before choosing.', 'Có hai phiên bản. Hãy xuất trước khi chọn.'),
        }[cloud] || t('Syncing', 'Đang đồng bộ');
    modal(
      t('Practice settings', 'Cài đặt luyện tập'),
      `<div class="dt-two">${fld('goal', t('Daily goal · min', 'Mục tiêu ngày · phút'), o.goal, 'type="number" min="1" max="1440" required')}${sel('mode', goals(), o.mode, t('Focus', 'Mục tiêu'))}</div>
 <div class="dt-actions" id="dt-steps" ${o.mode !== 'custom' ? 'hidden' : ''}>${modes()
   .map((m, i) => check('step' + i, m, (o.steps || [0, 1, 2, 3, 4, 5]).includes(i)))
   .join('')}</div>
 ${fld('threshold', t('Pass score % · 0 free / 100 strict', 'Điểm qua % · 0 tự do / 100 tuyệt đối'), o.threshold, 'required type="number" min="0" max="100"')}
 ${check('caps', t('Match capitalization', 'Chấm chữ hoa'), o.caps)}${check('punct', t('Match punctuation', 'Chấm dấu câu'), o.punct)}${check('exact', t('Exact contractions', 'Phân biệt dạng viết tắt'), o.exact)}
 <div class="dt-two">${['A', 'B'].map((k) => sel('voice' + k, [['', t('Auto', 'Tự động')], ...voices], o['voice' + k], t('Voice', 'Giọng') + ' ' + k)).join('')}</div>
 ${check('game', t('Space map, missions & rewards', 'Bản đồ sao, nhiệm vụ và phần thưởng'), o.game)}${check('reduce', t('Reduce motion', 'Giảm chuyển động'), o.reduce)}
 <small>${flag} · ${t('Files and recordings stay on this device.', 'File và bản ghi chỉ lưu trên thiết bị này.')}</small>
 <div class="dt-actions">${b('backup', t('Export', 'Xuất dữ liệu'))}${b('restore', t('Restore', 'Khôi phục'))}${conflict ? b('remote', t('Use cloud', 'Dùng bản đám mây')) + b('local', t('Keep device', 'Giữ bản trên máy')) : ''}</div><p role="alert"></p>`,
      t('Save settings', 'Lưu cài đặt'),
      'settings',
    );
  }
  // YouTube: phát đúng mốc qua IFrame API, không tải audio/video về.
  let tube = null,
    tubeBox = null,
    tubeTimer = 0,
    ytLoad = null;
  function ytApi() {
    return (ytLoad ??= new Promise((resolve, reject) => {
      if (window.YT?.Player) return resolve(window.YT);
      const fail = () => {
        ytLoad = null;
        tag.remove();
        reject(Error(t('Cannot reach YouTube', 'Không kết nối được YouTube')));
      };
      const tag = document.createElement('script'),
        previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        clearTimeout(timer);
        resolve(window.YT);
      };
      const timer = setTimeout(fail, 12000);
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.onerror = () => {
        clearTimeout(timer);
        fail();
      };
      document.head.append(tag);
    }));
  }
  async function ytOpen(box, id, ended) {
    if (location.protocol === 'file:')
      throw Error(
        t(
          'YouTube cannot play from a file:// page. Open the app through http://localhost or GitHub Pages.',
          'YouTube không phát được khi mở app bằng file://. Hãy mở qua http://localhost hoặc GitHub Pages.',
        ),
      );
    const YT = await ytApi();
    const slot = document.createElement('div');
    box.replaceChildren(slot);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error(t('YouTube did not respond', 'YouTube không phản hồi'))), 12000);
      new YT.Player(slot, {
        host: 'https://www.youtube-nocookie.com',
        videoId: id,
        playerVars: { playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onReady: (e) => {
            clearTimeout(timer);
            resolve(e.target);
          },
          onStateChange: (e) => e.data === 0 && ended?.(),
          onError: () => {
            clearTimeout(timer);
            const err = Error(t('This video cannot be embedded', 'Video này không cho phát nhúng hoặc không tồn tại'));
            reject(err);
            msg(err.message);
          },
        },
      });
    });
  }
  // getCurrentTime còn trả mốc cũ ngay sau seekTo, nên giữ mốc đích đến khi player tới nơi.
  let seek = null;
  function tubeTime() {
    const now = tube.getCurrentTime() || 0;
    if (seek && Math.abs(now - seek.to) > 1 && Date.now() - seek.at < 3000) return seek.to;
    seek = null;
    return now;
  }
  // "deck" là thứ media.play điều khiển: thẻ video của máy hoặc trình phát YouTube.
  const deck = {
    ended: null,
    update: null,
    get currentTime() {
      return tube ? tubeTime() : video.currentTime;
    },
    set currentTime(v) {
      if (!tube) video.currentTime = v;
      else {
        seek = { to: v, at: Date.now() };
        tube.seekTo(v, true);
      }
    },
    get duration() {
      return tube ? tube.getDuration() || NaN : video.duration;
    },
    set playbackRate(v) {
      if (tube) tube.setPlaybackRate(v);
      else video.playbackRate = v;
    },
    set onended(fn) {
      this.ended = fn;
      video.onended = tube ? null : fn;
    },
    set ontimeupdate(fn) {
      this.update = fn;
      video.ontimeupdate = tube ? null : fn;
    },
    set src(v) {
      video.src = v;
    },
    removeAttribute(name) {
      video.removeAttribute(name);
    },
    load() {
      video.load();
    },
    pause() {
      tube?.pauseVideo();
      video.pause();
    },
    play() {
      if (!tube) return video.play();
      tube.playVideo();
      return Promise.resolve();
    },
  };
  const tubed = (l) => !l.file && !l.direct && !l.track && !!youtubeId(l.url) && l.lines.some((r) => r.end != null);
  function tubeClose() {
    clearInterval(tubeTimer);
    tube?.destroy();
    tube = seek = null;
    if (tubeBox) {
      tubeBox.replaceChildren();
      tubeBox.hidden = true;
    }
  }
  async function tubeLoad(l) {
    const ticket = lifetime;
    tubeClose();
    tubeBox.hidden = false;
    const player = await ytOpen(tubeBox, youtubeId(l.url), () => deck.ended?.());
    if (ticket !== lifetime || page !== 'practice' || L() !== l) {
      player.destroy();
      return;
    }
    tube = player;
    mediaReady = true;
    video.hidden = true;
    drawWave();
    tubeTimer = setInterval(() => {
      deck.update?.();
      const time = tubeTime(),
        total = deck.duration;
      if ($('[name=seek]') && total) $('[name=seek]').value = (1000 * time) / total;
      if ($('.dt-elapsed')) $('.dt-elapsed').textContent = fmt(time);
    }, 250);
  }

  // Nhận SRT/VTT hoặc bản chép lời sao chép từ YouTube (mốc "1:05" rồi tới câu).
  function clipParse(raw) {
    if (raw.includes('-->')) return C.parse(raw);
    const rows = [];
    for (const line of raw.split(/\r?\n/)) {
      const m = line.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:\s+(.*))?$/);
      if (m) rows.push({ start: +(m[1] || 0) * 3600 + +m[2] * 60 + +m[3], text: m[4] || '' });
      else if (rows.length && line.trim()) rows.at(-1).text += ' ' + line.trim();
    }
    const full = rows.filter((r) => r.text.trim());
    return full.map((r, i) => ({
      start: r.start,
      end: full[i + 1]?.start > r.start ? Math.min(full[i + 1].start, r.start + 15) : r.start + 5,
      role: 'A',
      text: r.text.trim().slice(0, 1500),
    }));
  }
  // Cắt & Học: chọn đoạn A–B (tối đa 20 phút) của file, lấy phụ đề trong đoạn, tạo bài.
  const CLIP_MAX = 1200;
  let clip = null;
  const clipStamp = (v) => {
    const ms = Math.round(v * 1000),
      two = (n) => String(n).padStart(2, '0');
    return `${two(Math.floor(ms / 3600000))}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)}.${String(ms % 1000).padStart(3, '0')}`;
  };
  function clipper() {
    closeClip();
    clip = { a: 0, b: 0, duration: 0, subs: [] };
    modal(
      t('Clip & Learn', 'Cắt & Học'),
      `${sel('clipsource', [['youtube', t('YouTube link', 'Link YouTube')], ['file', t('File on this device', 'File trên máy')]], 'youtube', t('Source', 'Nguồn'))}
 <div data-from="youtube">${fld('cliplink', t('YouTube link', 'Link YouTube'), '', 'type="url" placeholder="https://www.youtube.com/watch?v=…"')}${b('clipopen', t('Open video', 'Mở video'), '', 'play')}</div>
 <label data-from="file" hidden>${t('Audio or video file', 'File audio hoặc video')}<input type="file" name="clipfile" accept="audio/*,video/*"></label>
 <div class="dt-clip" hidden><div class="dt-cliptube" data-from="youtube"></div><video data-from="file" controls playsinline preload="metadata" hidden></video><svg class="dt-clipwave" viewBox="0 0 960 60" preserveAspectRatio="none" aria-hidden="true"></svg>
 <label>A<input type="range" name="a" min="0" step="0.1" value="0"></label><label>B<input type="range" name="b" min="0" step="0.1" value="0"></label>
 <strong class="dt-cliprange" aria-live="polite"></strong>
 <div class="dt-actions">${b('clipmark:a', t('Set A here', 'Đặt A tại đây'))}${b('clipmark:b', t('Set B here', 'Đặt B tại đây'))}${b('clipplay', t('Preview segment', 'Nghe thử đoạn'), '', 'play')}</div></div>
 <label>${t('Subtitles of the whole file (SRT / VTT)', 'Phụ đề của cả file (SRT / VTT)')}<input type="file" name="clipsubs" accept=".srt,.vtt,.txt"></label>
 <label>${t('Or paste them (YouTube transcript works)', 'Hoặc dán vào đây (dán bản chép lời của YouTube cũng được)')}<textarea name="clipraw" rows="3" maxlength="600000"></textarea></label>
 <label>${t('Lines in this segment · edit before saving', 'Câu trong đoạn · sửa trước khi lưu')}<textarea name="script" rows="7" maxlength="600000"></textarea></label>
 ${fld('title', t('Title', 'Tên bài'), '', 'maxlength="120" required')}<p role="alert"></p>`,
      t('Learn this segment', 'Học đoạn này'),
      'clip',
    );
    dialog.addEventListener('close', closeClip, { once: true });
  }
  function closeClip() {
    clearInterval(clip?.timer);
    clip?.tube?.destroy();
    const box = $('.dt-cliptube');
    box?.replaceChildren();
    if (clip?.url) {
      const v = $('.dt-clip video');
      if (v) {
        v.pause();
        v.removeAttribute('src');
        v.load();
      }
      URL.revokeObjectURL(clip.url);
    }
    clip = null;
  }
  function clipShow() {
    $('[name=a]').value = clip.a;
    $('[name=b]').value = clip.b;
    $('.dt-cliprange').textContent = `${fmt(clip.a)} → ${fmt(clip.b)} · ${fmt(clip.b - clip.a)} / ${fmt(CLIP_MAX)}`;
    const x = (v) => (960 * v) / clip.duration;
    $('.dt-clipwave').innerHTML =
      `<rect x="${x(clip.a)}" width="${x(clip.b - clip.a)}" height="60" fill="currentColor" opacity=".22"/>` +
      (clip.points || [])
        .map((p, i) => `<rect x="${i * 10 + 2}" y="${30 - p * 28}" width="6" height="${Math.max(2, p * 56)}" fill="currentColor"/>`)
        .join('');
  }
  // Giữ 0 <= A < B <= duration và B - A <= 20 phút; đầu đang kéo được ưu tiên.
  function clipSet(end, value) {
    const d = clip.duration,
      v = Math.min(d, Math.max(0, value));
    if (end === 'a') {
      clip.a = Math.min(v, d - 0.5);
      clip.b = Math.max(clip.a + 0.5, Math.min(clip.b, clip.a + CLIP_MAX));
    } else {
      clip.b = Math.max(v, 0.5);
      clip.a = Math.min(clip.b - 0.5, Math.max(clip.a, clip.b - CLIP_MAX));
    }
    clipShow();
  }
  // Lấy các câu có điểm giữa nằm trong đoạn. Mốc vẫn theo file gốc nên không phải cắt file.
  function clipLines() {
    if (!clip?.duration || !clip.subs.length) return;
    $('[name=script]').value = clip.subs
      .filter((r) => (r.start + r.end) / 2 >= clip.a && (r.start + r.end) / 2 < clip.b)
      .map((r) => `${clipStamp(r.start)} --> ${clipStamp(r.end)}\n${r.role}: ${r.text}`)
      .join('\n\n');
  }
  async function clipChange(el) {
    const current = clip,
      file = el.files?.[0],
      alert = dialog.querySelector('[role=alert]');
    if (!current) return;
    alert.textContent = '';
    if (el.name === 'a' || el.name === 'b') {
      clipSet(el.name, +el.value);
      clipLines();
    } else if (el.name === 'clipsource') {
      clipReset();
      for (const n of dialog.querySelectorAll('[data-from]')) n.hidden = n.dataset.from !== el.value;
    } else if ((el.name === 'clipsubs' && file) || (el.name === 'clipraw' && el.value.trim())) {
      try {
        if (file?.size > 600000) throw Error('600 KB max');
        const rows = clipParse(file ? await file.text() : el.value);
        if (!rows.length || !rows.every((r) => r.end))
          throw Error(t('Subtitles need timestamps', 'Phụ đề phải có mốc thời gian'));
        if (current !== clip) return;
        clip.subs = rows;
        clipLines();
      } catch (err) {
        alert.textContent = err.message;
      }
    } else if (el.name === 'clipfile' && file) {
      const v = $('.dt-clip video');
      clipReset();
      current.url = URL.createObjectURL(file);
      current.video = file.type.startsWith('video');
      v.style.height = current.video ? '' : '54px';
      v.onloadedmetadata = async () => {
        if (current !== clip || !isFinite(v.duration) || v.duration < 1) return;
        clipReady(v.duration);
        const url = current.url;
        const graph = await M.peaks(file);
        if (current === clip && url === current.url && graph) {
          clip.points = graph();
          clipShow();
        }
      };
      v.onerror = () => {
        alert.textContent = t('This browser cannot play the file.', 'Trình duyệt không phát được file này.');
      };
      v.src = current.url;
      if (!$('[name=title]').value) $('[name=title]').value = file.name.replace(/\.[^.]+$/, '').slice(0, 120);
    }
  }
  function clipReady(duration) {
    clip.duration = duration;
    clip.a = 0;
    clip.b = Math.min(duration, CLIP_MAX);
    for (const n of ['a', 'b']) $(`[name=${n}]`).max = duration;
    $('.dt-clip').hidden = false;
    clipShow();
    clipLines();
  }
  // Đổi nguồn thì bỏ video cũ; phụ đề đã nhập vẫn giữ.
  function clipReset() {
    const v = $('.dt-clip video');
    clip.tube?.destroy();
    clip.tube = clip.points = null;
    clip.duration = 0;
    clip.videoId = '';
    clearInterval(clip.timer);
    v.pause();
    v.onloadedmetadata = v.onerror = null;
    v.removeAttribute('src');
    v.load();
    if (clip.url) URL.revokeObjectURL(clip.url);
    clip.url = '';
    $('.dt-cliptube').replaceChildren();
    $('.dt-clip').hidden = true;
  }
  async function clipOpen() {
    const current = clip,
      alert = dialog.querySelector('[role=alert]'),
      id = youtubeId($('[name=cliplink]').value.trim());
    alert.textContent = '';
    if (!id) {
      alert.textContent = t('Paste a valid YouTube link', 'Hãy dán link YouTube hợp lệ');
      return;
    }
    clipReset();
    current.videoId = id;
    $('.dt-clip').hidden = false;
    try {
      const player = await ytOpen($('.dt-cliptube'), id);
      if (current !== clip || current.videoId !== id) return player.destroy();
      current.tube = player;
      let tries = 0;
      while (!player.getDuration() && tries++ < 40) await new Promise((r) => setTimeout(r, 250));
      if (current !== clip || current.tube !== player) return;
      if (!player.getDuration()) throw Error(t('Livestreams are not supported', 'Không đọc được độ dài video'));
      clipReady(player.getDuration());
      if (!$('[name=title]').value) $('[name=title]').value = (player.getVideoData?.().title || '').slice(0, 120);
      await clipCaptions(current, id);
    } catch (err) {
      if (current === clip) alert.textContent = err.message;
    }
  }
  // Tự lấy phụ đề: hub_server.py trên máy này trước (không tốn credit), rồi tới Worker.
  const CAPTION_API = (location.port === '8000' ? '.' : 'http://127.0.0.1:8000') + '/api/captions';
  const CAPTION_CLOUD = 'https://captions.kiminonawanogame.workers.dev'; // URL Worker của bạn, ví dụ https://ten-worker.tai-khoan.workers.dev
  async function clipCaptions(current, id) {
    const note = dialog.querySelector('[role=alert]');
    note.textContent = t('Getting subtitles…', 'Đang lấy phụ đề…');
    let reason = '';
    try {
      let rows;
      for (const api of [CAPTION_API, CAPTION_CLOUD].filter(Boolean)) {
        try {
          const res = await fetch(api + '?v=' + id);
          const data = await res.json();
          if (res.ok && data.rows?.length) {
            rows = data.rows;
            break;
          }
          reason = data.error || reason;
        } catch {
          // Không kết nối được nguồn này, thử nguồn tiếp theo.
        }
        if (current !== clip || current.videoId !== id) return;
      }
      if (current !== clip || current.videoId !== id) return;
      if (!rows) throw Error();
      current.subs = rows;
      clipLines();
      note.textContent = '';
    } catch {
      if (current === clip && current.videoId === id) {
        current.subs = [];
        $('[name=script]').value = '';
        note.textContent = t(
          `No automatic subtitles${reason && ` (${reason})`}. Paste them below.`,
          `Không lấy được phụ đề${reason && ` (${reason})`}. Hãy dán tay.`,
        );
      }
    }
  }
  function clipAction(act, end) {
    if (act === 'clipopen') return clipOpen();
    const v = $('.dt-clip video'),
      y = clip?.tube;
    if (!clip?.duration) return;
    if (y) {
      if (act === 'clipmark') {
        clipSet(end, y.getCurrentTime());
        clipLines();
        return;
      }
      const from = Date.now();
      clearInterval(clip.timer);
      y.seekTo(clip.a, true);
      y.playVideo();
      const current = clip;
      clip.timer = setInterval(() => {
        if (clip !== current || !current.tube) return clearInterval(current.timer);
        if (Date.now() - from > 1500 && y.getCurrentTime() >= current.b) {
          y.pauseVideo();
          clearInterval(current.timer);
        }
      }, 250);
      return;
    }
    if (act === 'clipmark') {
      clipSet(end, v.currentTime);
      clipLines();
      return;
    }
    v.currentTime = clip.a;
    v.ontimeupdate = () => {
      if (!clip || v.currentTime >= clip.b) {
        v.pause();
        v.ontimeupdate = null;
      }
    };
    v.play().catch(() => {});
  }
  async function saveClip(f) {
    const life = lifetime,
      file = f.clipfile.files[0],
      title = f.title.value.trim(),
      script = f.script.value.trim();
    const web = f.clipsource.value === 'youtube';
    if (!clip?.duration || (web ? !clip.tube : !file))
      throw Error(t('Open a video or choose a file first', 'Hãy mở video hoặc chọn file trước'));
    if (clip.b - clip.a > CLIP_MAX + 0.05) throw Error(t('Maximum 20 minutes', 'Tối đa 20 phút'));
    const lines = C.parse(script);
    if (!lines.length || !lines.every((r) => r.end))
      throw Error(t('Add timed subtitles for this segment', 'Cần phụ đề có mốc thời gian cho đoạn này'));
    if (lines.some((r) => r.start >= clip.b || r.end <= clip.a || r.end > clip.duration + 1))
      throw Error(t('A line is outside the segment', 'Có câu nằm ngoài đoạn A–B'));
    if (!title) throw Error('Title / Tên bài');
    const id = 'u' + crypto.randomUUID();
    const lesson = {
      id,
      custom: true,
      title,
      topic: 'Personal',
      level: 'B2',
      accent: 'Other',
      art: s.lessons.length % 5,
      script,
      lines,
      url: web ? 'https://www.youtube.com/watch?v=' + clip.videoId : '',
      direct: false,
      file: web ? '' : file.name,
      video: web || clip.video,
    };
    if (!web) await M.asset(key + '/' + id, file);
    if (life !== lifetime) return;
    s.lessons = [lesson, ...s.lessons];
    filter = {};
    save();
    dialog.close();
    go('library');
  }
  function editor(l) {
    editing = l;
    modal(
      l ? t('Edit lesson', 'Sửa bài') : t('Create lesson', 'Tạo bài học'),
      `
 ${fld('title', t('Title', 'Tên bài'), l?.title, 'maxlength="120" required')}
 <div class="dt-two">${fld('topic', t('Topic', 'Chủ đề'), l?.topic || 'Personal', 'maxlength="50"')}${sel('level', ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'], l?.level || 'B2', t('Level', 'Trình độ'))}</div>
 <label>${t('Local audio or video', 'Audio hoặc video trên máy')} ${l?.file ? '· ' + esc(l.file) : ''}<input type="file" name="file" accept="audio/*,video/*"></label>
 ${fld('url', t('Or paste a link', 'Hoặc dán liên kết'), l?.url, 'type="url" placeholder="https://…"')}
 ${check('direct', t('Direct audio / video URL', 'URL trực tiếp đến file audio / video'), l?.direct)}
 <small>${t('Other links open at the source. Paste text for device speech. Prefix turns with A: or B:.', 'Liên kết khác mở ở trang gốc. Dán chữ để máy đọc. Thêm A: hoặc B: trước từng lượt.')}</small>
 <label>${t('Import transcript', 'Nhập phụ đề')}<input name="subs" type="file" accept=".txt,.srt,.vtt"></label>
 <label>${t('Text, SRT or VTT', 'Văn bản, SRT hoặc VTT')}<textarea name="script" rows="6" maxlength="600000" placeholder="A: Are we still on for tonight?&#10;B: Absolutely!">${esc(l?.script || '')}</textarea></label>
 ${sel('accent', ['US', 'GB', 'AU', 'CA', 'IN', 'Other'], l?.accent || 'US', t('Accent', 'Giọng'))}
 <small>${t('Plain text with media? Set A and B in the player, then attach the segment to a line.', 'Có file kèm văn bản thường? Đặt A và B trong trình phát rồi gắn đoạn vào câu.')}</small><p role="alert"></p>`,
      t('Save lesson', 'Lưu bài'),
      'lesson',
    );
  }
  async function importLesson(f) {
    const life = lifetime,
      prev = editing,
      src = f.script.value.trim(),
      url = C.url(f.url.value),
      file = f.file.files[0];
    if (f.url.value && !url) throw Error('HTTP / HTTPS only');
    if (file && url && f.direct.checked) throw Error(t('Choose one media source', 'Chọn một nguồn phát'));
    const id = prev?.id || 'u' + crypto.randomUUID();
    const rows = prev && src === prev.script ? prev.lines : C.parse(src);
    if (!rows.length && !file && !prev?.file && !url) throw Error(t('Add a source', 'Thêm nguồn học'));
    const l = {
      id,
      custom: true,
      title: f.title.value.trim(),
      topic: f.topic.value.trim(),
      level: f.level.value,
      accent: f.accent.value,
      art: prev?.art ?? s.lessons.length % 5,
      script: src,
      lines: rows.length ? rows : [{ role: 'A', text: '' }],
      url,
      direct: !!url && f.direct.checked && !file,
      file: file?.name || (!f.direct.checked && prev?.file) || '',
      video: file ? file.type.startsWith('video') : prev?.video || /\.(webm|mp4|mov)(\?|$)/i.test(url),
    };
    if (!l.title) throw Error('Title / Tên bài');
    const changed = prev && src !== prev.script;
    if (
      changed &&
      !confirm(
        t(
          'Replace transcript and reset sentence history for this lesson?',
          'Thay lời thoại và đặt lại lịch sử từng câu của bài này?',
        ),
      )
    )
      return;
    if (file) await M.asset(key + '/' + id, file);
    if (life !== lifetime) return;
    if (changed) resetLesson(id);
    s.lessons = [l, ...s.lessons.filter((x) => x.id !== id)];
    filter = {};
    save();
    dialog.close();
    go('library');
  }
  function resetLesson(id) {
    delete s.sessions[id];
    for (const k in s.reviews) if (s.reviews[k].id === id) delete s.reviews[k];
  }

  const backed = () =>
    Boolean(L().file || L().direct || tubed(L()) || (L().track && !s.settings.voiceA && !s.settings.voiceB));
  const recordingKey = () => key + '/' + L().id + '/voice/' + S().i;
  const mediaFile = () => key + '/' + L().id;
  function playFeedback(v, n) {
    const bar = $('.dt-playhead');
    if (!bar) return;
    const active = v !== null;
    if (!active && full && currentPlay >= 0 && page === 'practice') {
      full = false;
      currentPlay = -1;
      $('.dt-track .is-current')?.classList.remove('is-current');
      $('.dt-track [data-act="line:' + S().i + '"]')?.classList.add('is-current');
      if ($('.dt-reading')) $('.dt-reading').textContent = line().text;
      if ($('.dt-gloss')) $('.dt-gloss').textContent = line().vi || '';
      if ($('.dt-term'))
        $('.dt-term').textContent = [line().term, line().meaning].filter(Boolean).join(' · ');
      drawWave();
    }
    bar.style.transform = `scaleX(${v || 0})`;
    const btn = $('[data-act=play]');
    if (btn && active !== btn.classList.contains('is-playing')) {
      btn.classList.toggle('is-playing', active);
      btn.innerHTML = icon(active ? 'stop' : 'play');
      btn.setAttribute('aria-label', active ? t('Stop', 'Dừng') : t('Play', 'Phát'));
    }

    if (full && active) {
      let idx = n;
      if (backed() && mediaReady) {
        const time = deck.currentTime;
        const lines = L().lines;
        idx = Math.max(currentPlay, 0);
        if (time < lines[idx].start) idx = 0;
        while (idx + 1 < lines.length && lines[idx + 1].start <= time) idx++;
      }
      if (idx >= 0 && idx !== currentPlay) {
        currentPlay = idx;
        $('.dt-track .is-current')?.classList.remove('is-current');
        const row = $(`[data-act="line:${idx}"]`);
        row?.classList.add('is-current');
        if (row) row.parentElement.scrollTop = row.offsetTop - 70;
        if ([0, 2].includes(S().step) && $('.dt-reading')) {
          $('.dt-reading').textContent = L().lines[idx].text;
          const meaning = $('.dt-gloss');
          if (meaning) meaning.textContent = L().lines[idx].vi || '';
          const phrase = $('.dt-term');
          if (phrase)
            phrase.textContent = [L().lines[idx].term, L().lines[idx].meaning].filter(Boolean).join(' · ');
        }
      }
    }
  }
  function play(which = 'single') {
    if (media.recording) stopRecording();
    $('.dt-mine').pause();
    if ((media.playing || $('[data-act=play]')?.classList.contains('is-playing')) && which === 'single') {
      media.stop();
      return;
    }
    const l = L(),
      p = S(),
      x = line(),
      o = s.settings;
    let rows = [x];
    media.stop();
    full = which === 'all' || which === 'free';
    currentPlay = -1;
    const file = backed() && mediaReady;
    if (full || which === 'free') {
      rows = file ? [{}] : l.lines;
      if (file && soundPeaks)
        $('.dt-wavebox').innerHTML = waveform(soundPeaks()) + '<div class="dt-playhead"></div>';
    }
    if (which === 'role') {
      const partner = l.lines
        .slice(0, p.i)
        .reverse()
        .find((a) => a.role !== p.role);
      if (!partner) {
        msg(t('You start this exchange.', 'Bạn mở đầu cuộc trò chuyện.'));
        return;
      }
      rows = [partner];
    }
    if (file && !full && marked.a != null && marked.b != null && which !== 'role' && which !== 'free') {
      if (marked.b <= marked.a) {
        msg(t('B must come after A.', 'Điểm B cần nằm sau A.'));
        return;
      }
      rows = [{ start: marked.a, end: marked.b }];
    }
    if (file && !full && rows[0].start == null && x.text && which !== 'free') {
      msg(t('Set A–B first. Playing the text instead.', 'Hãy đặt A–B. Đang đọc văn bản.'));
      media.play(rows, { ...o, accent: l.accent });
      return;
    }
    if (!file && !rows[0]?.text) {
      msg(t('Attach a file or text first.', 'Thêm file hoặc lời thoại trước.'));
      return;
    }
    media.play(
      rows,
      {
        ...o,
        accent: l.accent,
        repeat: full || which === 'role' || which === 'free' ? 1 : o.repeat,
        gap: full ? 0 : o.gap,
      },
      file,
    );
  }
  function waveform(values) {
    if (!values) return '<div class="dt-line"></div>';
    return `<svg class="dt-wave" viewBox="0 0 384 54" preserveAspectRatio="none" aria-hidden="true">${values.map((v, i) => `<path stroke="currentColor" stroke-linecap="round" stroke-width="2.5" d="M${2 + i * 4} ${27 - v * 25}v${v * 50 + 0.1}"/>`).join('')}</svg>`;
  }
  function drawWave() {
    const el = $('.dt-wavebox');
    if (!el) return;
    el.innerHTML = waveform(soundPeaks?.(line().start, line().end)) + '<div class="dt-playhead"></div>';
  }
  function youtubeId(link) {
    if (!C.url(link)) return '';
    const u = new URL(link);
    const host = u.hostname.replace(/^(www|m)\./, '');
    const id =
      host === 'youtu.be'
        ? u.pathname.slice(1)
        : ['youtube.com', 'youtube-nocookie.com'].includes(host)
          ? u.searchParams.get('v') || u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1]
          : '';
    return /^[\w-]{11}$/.test(id) ? id : '';
  }
  function player() {
    const o = s.settings,
      l = L(),
      p = S(),
      r = p.step === 4;
    return `<div class="dt-between"><small>${t('Line', 'Câu')} ${p.i + 1} / ${l.lines.length} · ${esc(line().role)} ${line().end != null ? ` · ${fmt(line().start)} – ${fmt(line().end)}` : ''}</small><div class="dt-actions">${l.url ? `<a href="${esc(C.url(l.url))}" target="_blank" rel="noopener noreferrer">${t('Source', 'Nguồn')} ↗</a>` : ''}${ib('pin', 'star', t('Save for review', 'Lưu để ôn'), s.reviews[l.id + ':' + p.i] ? 'dt-fav dt-flat' : 'dt-flat')}</div></div>
 ${youtubeId(l.url) && !tubed(l) ? `<div class="dt-external">${b('embed', t('Open YouTube player', 'Mở trình phát YouTube'), '', 'play')}<small>${t('Use the video controls. The buttons below read your transcript.', 'Dùng nút trong video. Nút bên dưới đọc lời thoại bạn nhập.')}</small></div>` : ''}<div class="dt-wavebox"></div>
 <div class="dt-controls">${ib('prev', 'prev', t('Previous', 'Câu trước'))}${ib('replay', 'replay', t('Replay', 'Nghe lại'))}${ib('play', 'play', t('Play', 'Phát'), 'dt-primary dt-play')}${ib('next', 'next', t('Next', 'Câu sau'))}${!r ? b('all', t('Play all', 'Cả bài'), 'dt-flat') : ''}</div>
 <div class="dt-controls dt-options">${sel(
   'rate',
   [0.5, 0.65, 0.75, 0.85, 1, 1.1, 1.25, 1.5, 1.75, 2].map((k) => [k, k + '×']),
   o.rate,
   t('Speed', 'Tốc độ'),
 )}${sel('repeat', [1, 2, 3, 4, 5, 10], o.repeat, t('Repeat', 'Lặp'))}${sel(
   'gap',
   [0, 1, 2, 3, 5, 8, 10].map((k) => [k, k + 's']),
   o.gap,
   t('Gap', 'Nghỉ'),
 )}</div>
 ${
   backed()
     ? `<details class="dt-media-tools" ${!line().end ? 'open' : ''}><summary>${t('Audio segments', 'Cắt đoạn')} · <span class="dt-elapsed">0:00</span></summary>
 <input type="range" min="0" max="1000" value="0" name="seek" aria-label="Seek">
 <div class="dt-actions">${b('free', t('Full file', 'Phát file'))}${b('a', 'A ' + (marked.a ?? ''))}${b('z', 'B ' + (marked.b ?? ''))}${b('clear', '× A–B')}${!l.track ? b('segment', t('Assign A–B', 'Gắn A–B')) + b('newsegment', t('Add line', 'Thêm câu')) + b('exportFile', t('Download', 'Tải file')) : ''}</div></details>`
     : `<small class="dt-center">${t('Device speech', 'Giọng đọc thiết bị')} · ${esc(l.accent)}</small>`
 }`;
  }
  function comparison(r) {
    if (!r) return '';
    const names = { extra: t('Extra', 'Thừa'), miss: t('Missing', 'Thiếu'), replace: t('Replace', 'Thay') };
    return `<div class="dt-feedback" role="status"><strong>${r.pct}% · ${r.pct >= s.settings.threshold ? t('Passed', 'Đạt') : t('Try again', 'Thử lại')}</strong><div class="dt-diff">${r.diff.map((x) => (x.type === 'ok' ? `<span>${esc(x.word)}</span>` : `<mark class="dt-${x.type}"><small>${names[x.type]}</small>${x.got ? `<s>${esc(x.got)}</s> ` : ''}${esc(x.word)}</mark>`)).join(' ')}</div></div>`;
  }
  function recordingUI() {
    return `<div class="dt-actions">${b('record', t('Record', 'Ghi âm'), 'dt-record', 'mic')}<small class="dt-rec-time"></small>${b('compare', t('Original → Me', 'Gốc → Tôi'), 'dt-compare')}${b('keep', t('Keep take', 'Lưu bản ghi'), 'dt-keep')}${b('download', t('Download', 'Tải về'), 'dt-download')}${b('erase', t('Delete', 'Xóa'), 'dt-erase')}</div><div class="dt-voicewave"></div>`;
  }
  function writing() {
    const p = S();
    return `<h3>${esc(L().prompt || t('Write a response', 'Viết câu trả lời'))}</h3>
 ${sel(
   'writing',
   [
     t('Text message', 'Tin nhắn'),
     t('Rewrite from memory', 'Viết lại từ trí nhớ'),
     t('Paraphrase', 'Diễn đạt lại'),
     t('Summary', 'Tóm tắt'),
     t('Free writing', 'Viết tự do'),
     t('Use a saved phrase', 'Dùng một cụm đã lưu'),
   ].map((a, i) => [i, a]),
   p.task || 0,
   t('Exercise', 'Bài tập'),
 )}
 <textarea name="draft" rows="6" maxlength="12000" placeholder="${t('Write in English…', 'Viết bằng tiếng Anh…')}">${esc(p.drafts[p.task || 0])}</textarea>
 <div class="dt-between"><small id="dt-wordcount"></small>${b('note', t('Save to Notes', 'Lưu vào Notes'), '', 'edit')}</div>
 <p>${t('Did you answer the question, use a new phrase and check the tense?', 'Bạn đã trả lời đúng ý, dùng cụm mới và kiểm tra thì chưa?')}</p>`;
  }
  function exercise() {
    const p = S(),
      x = line(),
      txt = esc(x.text),
      read = `<p lang="en" class="dt-reading">${txt}</p>${translation && x.vi ? `<p class="dt-gloss">${esc(x.vi)}</p>` : ''}`;
    if (!x.text && [1, 2, 4].includes(p.step))
      return `<p>${t('Add a transcript or mark an A–B segment to practice this skill.', 'Thêm lời thoại hoặc gắn đoạn A–B để luyện kỹ năng này.')}</p>${b('edit:' + L().id, t('Add transcript', 'Thêm lời thoại'))}`;
    switch (p.step) {
      case 0:
        return `<h3>${t('Listen for the main idea', 'Nghe và nắm ý chính')}</h3>${showText ? read : ''}${b('text', showText ? t('Hide', 'Ẩn') : t('Show transcript', 'Hiện lời thoại'))}<textarea name="memo" rows="3" maxlength="4000" placeholder="${t('Jot down the main idea…', 'Ghi lại ý chính…')}">${esc(p.memo)}</textarea>`;
      case 1:
        return `<label>${t('Type what you hear', 'Nhập những gì bạn nghe được')}<textarea lang="en" name="answer" rows="3" maxlength="1800" spellcheck="false" autocomplete="off" autocorrect="off" placeholder="${t('Enter to check · Alt + R to replay', 'Enter để kiểm tra · Alt + R để nghe lại')}">${esc(p.answers[p.i])}</textarea></label>
 <div class="dt-actions">${b('hint', t('Hint', 'Gợi ý'))}${b('reveal', t('Reveal', 'Đáp án'))}${b('check', t('Check', 'Kiểm tra'), 'dt-primary', 'check')}</div><div id="dt-feedback">${comparison(result)}</div><small>${t('Target', 'Ngưỡng')} ${s.settings.threshold}% · ${t('First try', 'Lần đầu')} ${p.first[p.i] ?? '—'}</small>`;
      case 2:
        return `${read}${x.term ? `<strong class="dt-term">${esc(x.term)} · ${esc(x.meaning)}</strong>` : ''}<div class="dt-actions">${x.vi ? b('translate', translation ? t('Hide translation', 'Ẩn bản dịch') : t('Translate', 'Bản dịch')) : ''}${b('flash', t('Save phrase', 'Lưu cụm từ'), '', 'book')}${b('speak', t('Read selection', 'Đọc phần chọn'), '', 'headset')}${b('note', t('Transcript → Notes', 'Lời thoại → Notes'))}</div><small>${t('Select words in the sentence, or use the suggested phrase.', 'Bôi đen từ trong câu hoặc dùng cụm từ gợi ý.')}</small>`;
      case 3:
        return `${sel(
          'shadow',
          [
            ['echo', 'Echo'],
            ['shadow', 'Shadowing'],
            ['read', t('Read aloud', 'Đọc thành tiếng')],
            ['blind', 'Blind shadowing'],
          ],
          p.shadow,
          t('Technique', 'Cách luyện'),
        )}${p.shadow !== 'blind' || showText ? read : b('text', t('Reveal', 'Hiện câu'))}<p>${{ echo: t('Listen, then repeat during the gap.', 'Nghe rồi nhắc lại trong khoảng nghỉ.'), read: t('Read at your own pace.', 'Đọc theo nhịp của bạn.'), shadow: t('Speak just behind the speaker. Use headphones to record.', 'Nói bám sau giọng mẫu. Dùng tai nghe khi ghi âm.'), blind: t('Follow the voice without looking at the text.', 'Nói theo khi không nhìn chữ.') }[p.shadow]}</p>${recordingUI()}`;
      case 4: {
        const partner = L()
          .lines.slice(0, p.i)
          .reverse()
          .find((a) => a.role !== p.role);
        return `<div class="dt-between">${sel('role', ['A', 'B'], p.role, t('Your role', 'Vai của bạn'))}${b('partner', t('Listen to partner', 'Nghe bạn thoại'), '', 'headset')}</div>${partner ? `<p>${esc(partner.role)} · ${esc(partner.text)}</p>` : ''}
 <h3>${t('Your turn. Reply in your own words.', 'Đến lượt bạn. Hãy tự trả lời.')}</h3>${recordingUI()}
 <div class="dt-actions">${b('responded', t('I replied', 'Đã trả lời'), 'dt-primary', 'check')}${b('sample', t('Model reply', 'Câu mẫu'))}</div>${roleOpen ? read : ''}<small>${t('Did your answer fit? Try a different reply without reading.', 'Bạn trả lời đúng ý chưa? Thử cách đáp khác mà không nhìn chữ.')}</small>`;
      }
      case 5:
        return writing();
    }
  }
  function room() {
    const l = L(),
      p = S();
    const hide = [0, 1, 4].includes(p.step) || (p.step === 3 && p.shadow === 'blind');
    return `<div class="dt-between dt-roomhead">${ib('go:today', 'prev', t('Home', 'Trang chủ'))}<h2>${esc(l.title)}</h2><small class="dt-counter">${fmt(today().sec)} / ${s.settings.goal} min</small>${ib('settings', 'settings', t('Settings', 'Cài đặt'))}${ib('focus', 'full', t('Focus', 'Tập trung'))}</div>
 <nav class="dt-nav">${modes()
   .map((name, i) => b('step:' + i, name, p.step === i ? 'dt-selected' : ''))
   .join('')}</nav>
 <div class="dt-columns"><section class="dt-panel dt-studio"><small class="dt-guide">${guideText()}</small><div class="dt-screen"></div>${player()}<div class="dt-exercise">${exercise()}</div><div class="dt-take"></div>
 <div class="dt-between dt-bottom">${b('finish', t('Finish', 'Kết thúc'), 'dt-flat')}${quick ? '<small class="dt-quick">' + fmt(quickSeconds) + ' / 5 min</small>' : ''}${b('advance', t('Next activity →', 'Bước kế tiếp →'), 'dt-primary')}</div></section>
 <aside class="dt-panel dt-queue"><div class="dt-between"><h3>${t('Transcript', 'Lời thoại')}</h3><small>${l.lines.length}</small></div><div class="dt-track">${l.lines.map((a, i) => `<button type="button" class="${i === p.i ? 'is-current' : ''}" data-act="line:${i}"><small>${String(i + 1).padStart(2, '0')} · ${esc(a.role)}</small><span>${hide ? (p.first[i] != null ? esc(p.first[i]) + ' · ' : '') + (a.end ? fmt(a.start) : '•••') : esc(a.text)}</span></button>`).join('')}</div>
 ${b('go:review', t('Open review', 'Mở sổ ôn'), 'dt-flat', 'replay')}</aside></div>`;
  }

  let quickSeconds = 0,
    video,
    mine,
    sourceFile,
    compareNext = false,
    selected = '',
    opening = false;
  function clearClip() {
    mine.pause();
    mine.removeAttribute('src');
    mine.hidden = true;
    if (clipURL) URL.revokeObjectURL(clipURL);
    clipURL = null;
    clipBlob = null;
    clipSaved = false;
  }
  function clipUI() {
    for (const cls of ['compare', 'keep', 'download', 'erase']) {
      const el = $('.dt-' + cls);
      if (el) el.hidden = !clipBlob || (cls === 'keep' && clipSaved) || media.recording;
    }
    mine.hidden = !clipBlob || media.recording;
  }
  async function showClip(blob, saved = false) {
    clearClip();
    clipBlob = blob;
    clipSaved = saved;
    clipURL = URL.createObjectURL(blob);
    mine.src = clipURL;
    clipUI();
    const graph = await M.peaks(blob);
    if (graph && clipBlob === blob && $('.dt-voicewave')) $('.dt-voicewave').innerHTML = waveform(graph());
  }
  function stopRecording() {
    media.release();
    const el = $('.dt-record');
    if (el) {
      el.innerHTML = icon('mic') + t('Record', 'Ghi âm');
      el.classList.remove('dt-hot');
    }
  }
  async function record() {
    if (media.recording) {
      stopRecording();
      media.stop();
      return;
    }
    if (opening) return;
    media.stop();
    mine.pause();
    opening = true;
    const id = ++generation;

    try {
      await media.record((blob) => {
        if (id === generation && root) showClip(blob);
      });
      if (id !== generation || !media.recording) return;
      recordStart = Date.now();
      clipUI();
      const el = $('.dt-record');
      el.innerHTML = icon('stop') + t('Stop', 'Dừng');
      el.classList.add('dt-hot');
      if (S().step === 3 && ['shadow', 'blind'].includes(S().shadow)) {
        media.play(
          [line()],
          { ...s.settings, accent: L().accent, repeat: 1 },
          backed() && mediaReady && line().start != null,
        );
      }
    } catch {
      msg(
        t(
          'Allow microphone access on HTTPS or localhost. You can continue without recording.',
          'Cấp quyền micro trên HTTPS hoặc localhost. Bạn vẫn có thể tự nói.',
        ),
      );
    } finally {
      opening = false;
    }
  }
  function leave() {
    generation++;
    compareNext = false;
    selected = '';
    media.clear();
    tubeClose();
    clearClip();
    sourceFile = null;
    soundPeaks = null;
    mediaReady = false;
    marked = {};
    translation = false;
    roleOpen = false;
    showText = false;
    result = null;
    usedHint = false;
    full = false;
  }
  async function loadMedia(l) {
    const ticket = lifetime;
    if (tubed(l)) return tubeLoad(l);
    const file = l.file ? await M.asset(mediaFile()) : l.track || C.url(l.url);
    if (ticket !== lifetime || page !== 'practice' || L() !== l) return;
    if (!file) {
      msg(t('Reattach this file on this device.', 'Cần gắn lại file trên thiết bị này.'));
      return;
    }
    sourceFile = file;
    mediaReady = true;
    media.setSource(file);
    video.hidden = !l.video;
    if (l.file || l.track) {
      if (l.track && location.protocol === 'file:') return;
      const blob = l.track
        ? await fetch(l.track)
            .then((r) => r.blob())
            .catch(() => null)
        : file;
      const graph = await M.peaks(blob);
      if (sourceFile === file) {
        soundPeaks = graph;
        drawWave();
      }
    }
  }
  function renderPage() {
    if (!root) return;
    if (tubeBox && page !== 'practice') {
      tube?.pauseVideo();
      tubeBox.hidden = true;
    } else if (tubeBox && tube) tubeBox.hidden = false;
    if (media.recording) stopRecording();
    root.classList.toggle('dt-lite', !!s.settings.reduce);
    root.classList.toggle('dt-focus', focus && page === 'practice');
    root.classList.toggle('dt-no-game', !s.settings.game);
    if (page === 'practice') {
      media.stop();
      mine.pause();
      compareNext = false;
      main.innerHTML = room();
      $('.dt-screen').append(video);
      $('.dt-take').append(mine);
      video.hidden = !L().video || !mediaReady || !!tube;
      drawWave();
      clipUI();
      if (clipBlob && $('.dt-voicewave')) {
        const blob = clipBlob;
        M.peaks(blob).then((g) => {
          if (g && blob === clipBlob && $('.dt-voicewave')) $('.dt-voicewave').innerHTML = waveform(g());
        });
      }
      const row = $('.dt-track .is-current');
      if (row) row.parentElement.scrollTop = row.offsetTop - 80;
      if (S().step === 5) wordCount();
    } else {
      main.innerHTML =
        header() + { today: overview, library, review: reviewPage, progress: progressPage, hangar }[page]();
    }
    paintCloud();
  }
  function go(target) {
    if (page === 'practice') {
      save();
      leave();
    }
    focus = false;
    page = target === 'hangar' && !s.settings.game ? 'today' : target;
    renderPage();
    window.scrollTo(0, 0);
  }
  function change(step, index) {
    media.stop();
    full = false;
    currentPlay = -1;
    generation++;
    clearClip();
    media.release();
    marked = {};
    usedHint = false;
    roleOpen = false;
    showText = false;
    result = null;
    selected = '';
    const p = S(),
      l = L();
    p.step = step;
    p.i = Math.max(0, Math.min(index, l.lines.length - 1));
    if (step === 4 && l.lines[p.i].role !== p.role) {
      const next = l.lines.findIndex((a, i) => i >= p.i && a.role === p.role);
      p.i =
        next >= 0
          ? next
          : Math.max(
              0,
              l.lines.findIndex((a) => a.role === p.role),
            );
      if (l.lines[p.i].role !== p.role) p.role = l.lines[p.i].role;
    }
    renderPage();
    save();
    if ([3, 4].includes(step)) {
      const ticket = generation;
      M.asset(recordingKey())
        .then((blob) => {
          if (ticket === generation && blob && !clipBlob) showClip(blob, true);
        })
        .catch(() => {});
    }
  }
  function start(id, step, index, isQuick = false) {
    const l = find(id);
    if (!l) return;
    leave();
    sessionTimes.fill(0);
    quickSeconds = 0;
    quick = isQuick;
    page = 'practice';
    focus = false;
    s.active = l.id;
    const p = (s.sessions[id] ??= {
      i: 0,
      step: flow()[0],
      answers: {},
      drafts: {},
      first: {},
      role: 'B',
      shadow: 'echo',
      help: {},
      pass: {},
    });
    if (p.completed) {
      p.completed = false;
      p.i = 0;
      p.step = flow()[0];
      p.answers = {};
      p.help = {};
      p.pass = {};
    }
    if (!flow().includes(p.step) && step == null) p.step = flow()[0];
    activeAt = clock = Date.now();
    change(step ?? p.step, index ?? p.i);
    if (backed()) loadMedia(l).catch(() => msg(t('File unavailable', 'Không mở được file')));
    window.scrollTo(0, 0);
  }
  function grade() {
    const p = S(),
      i = p.i,
      d = today(),
      answer = (p.answers[i] || '').trim();
    if (!line().text || !answer) {
      msg(t('Enter your answer first', 'Hãy nhập câu trả lời'));
      return;
    }
    result = C.score(line().text, answer, s.settings);
    p.firstDay ??= {};
    if (p.firstDay[i] !== C.day()) {
      p.firstDay[i] = C.day();
      p.first[i] = result.pct + '%' + (p.help[i] ? ' *' : '');
      if (p.help[i]) d.assisted++;
      else {
        d.checks++;
        d.total += result.pct;
      }
    }
    d.answers ??= [];
    const attempt = L().id + ':' + i;
    if (!d.answers.includes(attempt)) d.answers.push(attempt);
    const ok = result.pct === 100 && !usedHint;
    if (ok && s.reviews[L().id + ':' + i]?.due <= C.day()) d.review++;
    C.review(
      s,
      L().id,
      i,
      answer,
      ok,
      [...new Set(result.diff.filter((x) => x.type !== 'ok').map((x) => x.type))].concat(
        usedHint ? ['pin'] : [],
      ),
    );
    p.scores ??= {};
    p.scores[i] = result.pct;
    p.pass[i] = result.pct >= s.settings.threshold;
    if (p.pass[i] && !usedHint) reward(L().id + ':' + i, 5);
    save();
    renderPage();
  }
  function allowed() {
    if (
      S().step === 1 &&
      line().text &&
      s.settings.threshold === 100 &&
      (!S().pass[S().i] || S().scores?.[S().i] !== 100)
    ) {
      msg(
        t(
          'Strict mode · get 100% or change the threshold in Settings.',
          'Chế độ nghiêm ngặt · đạt 100% hoặc đổi ngưỡng trong Cài đặt.',
        ),
      );
      return false;
    }
    if (S().step === 1 && line().text && s.settings.threshold && !S().pass[S().i]) {
      if (
        !confirm(t('Below target. Save for review and continue?', 'Chưa đạt ngưỡng. Lưu để ôn và đi tiếp?'))
      )
        return false;
      pin();
    }
    return true;
  }
  function pin() {
    const l = L(),
      i = S().i;
    if (!s.reviews[l.id + ':' + i]) C.review(s, l.id, i, S().answers[i] || '', false, ['pin']);
    save();
    msg(t('Saved for review', 'Đã lưu vào sổ ôn'));
  }
  function finish() {
    media.stop();
    stopRecording();
    const p = S(),
      d = today(),
      l = L();
    p.completed = true;
    p.visited = true;
    reward('finish:' + l.id, 15);
    save();
    modal(
      t('Session complete', 'Hoàn tất buổi học'),
      `<div class="dt-complete">${s.settings.game ? ship() : ''}<h3>${esc(l.title)}</h3><p>${t('Today', 'Hôm nay')} · ${fmt(d.sec)} / ${s.settings.goal} min · ${d.spoken} ${t('replies', 'lượt tự đáp')} ${s.settings.game ? '· ' + d.xp + ' XP' : ''}</p></div>
 <div class="dt-actions">${b('go:today', t('Home', 'Trang chủ'), 'dt-primary')}${b('go:review', t('Review', 'Ôn tập'))}${b('again', t('Restart', 'Học lại'))}</div>`,
    );
  }
  function advance() {
    if (!allowed()) return;
    const order = flow(),
      n = order.indexOf(S().step);
    if (n === order.length - 1) finish();
    else change(order[n + 1], S().i === L().lines.length - 1 ? 0 : S().i);
  }
  function move(direction) {
    const p = S();
    let i = p.i + direction;
    if (p.step === 4) while (L().lines[i] && L().lines[i].role !== p.role) i += direction;
    if (i >= L().lines.length) {
      advance();
      return;
    }
    if (i < 0) {
      msg(t('First line', 'Câu đầu'));
      return;
    }
    if (direction < 0 || allowed()) change(p.step, i);
  }
  function wordCount() {
    const el = $('[name=draft]');
    if (el)
      $('#dt-wordcount').textContent =
        (el.value.match(/\S+/g) || []).length + ' ' + t('words · autosaved', 'từ · tự lưu');
  }
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  function openSegment(add) {
    if (!(marked.a >= 0 && marked.b > marked.a)) {
      msg(t('Choose A then B.', 'Đặt điểm A rồi B.'));
      return;
    }
    modal(
      t('Time this line', 'Gắn mốc thời gian'),
      `${fld('text', t('Transcript', 'Lời thoại'), add ? '' : line().text, 'required maxlength="1500"')}<div class="dt-two">${fld('start', 'A', marked.a, 'required type="number" min="0" step="any"')}${fld('end', 'B', marked.b, 'required type="number" step="any"')}</div>${sel('role', ['A', 'B'], line().role, t('Speaker', 'Người nói'))}<p role="alert"></p>`,
      t('Save', 'Lưu'),
      add ? 'newsegment' : 'segment',
    );
  }
  async function sendToHub(card, term, meaning) {
    const l = L(),
      p = S(),
      stamp = Date.now(),
      id = 'dt_' + crypto.randomUUID();
    const content =
      p.step === 5 ? p.drafts[p.task || 0] : l.lines.map((x) => x.role + ' · ' + x.text).join('\n');
    if (!card && !content?.trim()) throw Error(t('Start writing first', 'Hãy viết trước'));
    const item = card
      ? {
          id,
          term,
          type: '',
          vietnamese: meaning,
          phonetic: '',
          describe: [],
          synonyms: [],
          examples: [line().text],
          note: [l.title],
          nextReviewDate: stamp,
          repetition: 0,
          interval: 0,
          easeFactor: 2.5,
          lastReviewed: 0,
          reviewCount: 0,
          learningStep: 0,
          lapses: 0,
          lapseInterval: 0,
        }
      : {
          id,
          title: l.title,
          content: esc(content).replace(/\n/g, '<br>'),
          folderId: 'dictation_inbox',
          createdAt: stamp,
          updatedAt: stamp,
        };
    const ok = await HubDB.dictationAppend(uid, card ? 'card' : 'note', item);
    msg(
      ok
        ? t('Saved to ', 'Đã lưu vào ') + (card ? 'Flashcards' : 'Notes')
        : t('Already saved', 'Đã lưu trước đó'),
    );
  }
  function updateSettings(f) {
    const o = s.settings,
      steps = modes()
        .map((_, i) => i)
        .filter((i) => f['step' + i].checked);
    if (f.mode.value === 'custom' && !steps.length) throw Error(t('Select a skill', 'Chọn kỹ năng'));
    for (const k of ['game', 'reduce', 'caps', 'punct', 'exact']) o[k] = f[k].checked;
    for (const k of ['goal', 'threshold']) o[k] = +f[k].value;
    for (const k of ['mode', 'voiceA', 'voiceB']) o[k] = f[k].value;
    o.steps = steps;
    if (!o.game && page === 'hangar') page = 'today';
    if (page === 'practice' && !flow().includes(S().step)) change(flow()[0], S().i);
    if (page === 'practice' && L().track && backed() && !mediaReady) loadMedia(L());
  }
  async function submit(e) {
    e.preventDefault();
    const form = e.target,
      f = form.elements,
      btn = form.querySelector('button:not([type=button])');
    if (btn) btn.disabled = true;
    try {
      switch (form.dataset.form) {
        case 'settings':
          updateSettings(f);
          break;
        case 'lesson':
          await importLesson(f);
          return;
        case 'clip':
          await saveClip(f);
          return;
        case 'flash':
          await sendToHub(true, f.term.value.trim(), f.meaning.value.trim());
          break;
        case 'segment':
        case 'newsegment': {
          const start = +f.start.value,
            end = +f.end.value;
          if (!(end > start && end <= deck.duration + 0.05)) throw Error('A < B ≤ ' + fmt(deck.duration));
          const x = { text: f.text.value.trim(), role: f.role.value, start, end };
          if (form.dataset.form === 'segment' || !line().text) {
            L().lines[S().i] = x;
            delete S().pass[S().i];
            delete S().first[S().i];
          } else {
            L().lines.push(x);
            S().i = L().lines.length - 1;
          }
          L().script = L()
            .lines.map((r) => r.role + ': ' + r.text)
            .join('\n');
          marked = {};
          result = null;
          break;
        }
        case 'restore': {
          const data = JSON.parse(await f.copy.files[0].text());
          if (!valid(data)) throw Error(t('Invalid backup', 'Bản sao không hợp lệ'));
          if (!confirm(t('Replace current progress with this backup?', 'Thay tiến độ bằng bản sao này?')))
            return;
          disableSave = false;
          s = { ...data, rev: s.rev || 0 };
          conflict = null;
          go('today');
          break;
        }
      }
      dialog.close();
      save();
      renderPage();
    } catch (err) {
      const el = form.querySelector('[role=alert]');
      if (el) el.textContent = err.message;
      else msg(err.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  function valid(x) {
    const num = (v) => Number.isFinite(v) && v >= 0;
    const index = (n) => Number.isInteger(n) && n >= 0 && n < 6;
    const o = x?.settings;
    if (
      !o ||
      !num(o.threshold) ||
      o.threshold > 100 ||
      !num(o.rate) ||
      !num(o.gap) ||
      !Number.isInteger(o.repeat) ||
      o.repeat < 1 ||
      o.repeat > 10
    )
      return false;
    if (o.mode === 'custom' && (!Array.isArray(o.steps) || !o.steps.length || !o.steps.every(index)))
      return false;
    if (
      !num(x.spent) ||
      !Array.isArray(x.lessons) ||
      !x.lessons.every(
        (l) =>
          l?.custom &&
          !l.track &&
          typeof l.title === 'string' &&
          Array.isArray(l.lines) &&
          l.lines.every((r) => r && (r.start == null || num(r.start)) && (r.end == null || num(r.end))),
      )
    )
      return false;
    if (
      !Object.values(x.days || {}).every(
        (d) =>
          d &&
          ['xp', 'dust', 'sec', 'listen', 'spoken', 'checks', 'assisted', 'total', 'review'].every((k) =>
            num(d[k]),
          ) &&
          Array.isArray(d.done) &&
          Array.isArray(d.claimed) &&
          Object.values(d.modes || {}).every(num),
      )
    )
      return false;
    const lessons = new Map([...C.samples, ...x.lessons].map((l) => [l.id, l]));
    if (
      !Object.entries(x.sessions || {}).every(
        ([k, p]) =>
          p &&
          index(p.step) &&
          Number.isInteger(p.i) &&
          lessons.get(k)?.lines[p.i] &&
          p.answers &&
          p.drafts &&
          p.pass &&
          p.help &&
          p.first &&
          Object.values(p.first).every((v) => /^\d+%( \*)?$/.test(v)),
      )
    )
      return false;
    if (
      !Object.values(x.reviews || {}).every(
        (r) =>
          r &&
          Number.isInteger(r.index) &&
          lessons.get(r.id)?.lines[r.index] &&
          index(r.stage) &&
          Array.isArray(r.types) &&
          typeof r.due === 'string',
      )
    )
      return false;
    return (
      x?.version === 1 &&
      Array.isArray(x.lessons) &&
      x.lessons.every(
        (l) =>
          /^u[\w-]+$/.test(l.id) &&
          l.lines?.length &&
          l.lines.every((r) => typeof r.text === 'string' && ['A', 'B'].includes(r.role)),
      ) &&
      x.settings &&
      Number.isInteger(x.settings.goal) &&
      goals().some((g) => g[0] === x.settings.mode) &&
      x.sessions &&
      x.days &&
      x.reviews &&
      Array.isArray(x.stars) &&
      Array.isArray(x.owned)
    );
  }

  async function click(event) {
    const el = event.target.closest('[data-act]');
    if (!el) return;
    const [a, k, j] = el.dataset.act.split(':'),
      d = today(),
      p = S(),
      l = L();
    activeAt = Date.now();
    compareNext = false;
    try {
      switch (a) {
        case 'go':
          dialog.close();
          go(k);
          return;
        case 'hub':
          app.switchTo(k);
          return;
        case 'close':
          dialog.close();
          return;
        case 'settings':
          settings();
          return;
        case 'embed': {
          const id = youtubeId(l.url);
          if (!id) return;
          media.stop();
          const frame = document.createElement('iframe');
          frame.title = 'YouTube';
          frame.allowFullscreen = true;
          frame.referrerPolicy = 'strict-origin-when-cross-origin';
          frame.src = 'https://www.youtube-nocookie.com/embed/' + id;
          el.replaceWith(frame);
          return;
        }
        case 'create':
          editor();
          return;
        case 'clip':
          clipper();
          return;
        case 'clipopen':
        case 'clipmark':
        case 'clipplay':
          clipAction(a, k);
          return;
        case 'edit':
          editor(find(k));
          return;
        case 'fresh':
          start(l.id, flow()[0], 0);
          return;
        case 'start':
          start(k);
          return;
        case 'skill':
          start(l.id, +k);
          return;
        case 'quick':
          start(l.id, 0, 0, true);
          return;
        case 'again':
          dialog.close();
          start(l.id, flow()[0], 0);
          return;
        case 'mission':
          start(l.id, { listen: 0, say: 4, review: 1, write: 5 }[k]);
          return;
        case 'claim': {
          const m = missions().find((x) => x[0] === k);
          if (!m || m[3] < m[4] || d.claimed.includes(k)) return;
          d.claimed.push(k);
          d.dust += 10;
          reward('mission:' + k, 10);
          msg('+10 Stardust · +10 XP');
          break;
        }
        case 'swap':
          d.swap = !d.swap;
          break;
        case 'equip': {
          const [slot, id, , price] = items.find((x) => x[1] === k);
          if (!s.owned.includes(id)) {
            if (dust() < price) {
              msg(t('Earn more Stardust from missions', 'Hoàn thành nhiệm vụ để nhận Stardust'));
              return;
            }
            s.spent += price;
            s.owned.push(id);
          }
          s[slot] = id;
          break;
        }
        case 'details':
          $('#dt-detail').textContent = k + ' · ' + fmt(s.days[k]?.sec || 0);
          return;
        case 'star':
          s.stars = s.stars.includes(k) ? s.stars.filter((x) => x !== k) : [...s.stars, k];
          break;
        case 'delete': {
          const item = find(k);
          if (
            !item?.custom ||
            !confirm(
              t('Remove this lesson, local file and recordings?', 'Xóa bài, file và bản ghi trên máy?'),
            )
          )
            return;
          s.lessons = s.lessons.filter((x) => x.id !== k);
          s.stars = s.stars.filter((x) => x !== k);
          resetLesson(k);
          if (s.active === k) s.active = null;
          M.asset(key + '/' + k, null).catch(() => {});
          item.lines.forEach((_, i) => M.asset(key + '/' + k + '/voice/' + i, null).catch(() => {}));
          break;
        }
        case 'review':
          start(k, 1, +j);
          pReset();
          return;
        case 'forget':
          delete s.reviews[k + ':' + j];
          break;
        case 'pin':
          pin();
          renderPage();
          return;
        case 'step':
          change(+k, p.i);
          return;
        case 'line':
          if (+k > p.i && !allowed()) return;
          if (p.step === 4) p.role = l.lines[+k].role;
          change(p.step, +k);
          return;
        case 'prev':
        case 'next':
          move(a === 'next' ? 1 : -1);
          return;
        case 'focus':
          focus = !focus;
          root.classList.toggle('dt-focus', focus);
          return;
        case 'advance':
          advance();
          return;
        case 'finish':
          finish();
          return;
        case 'play':
        case 'replay':
        case 'partner':
          if (p.step === 4 && !roleOpen) {
            if (media.playing && a === 'play') media.stop();
            else play('role');
          } else play(a === 'play' ? 'single' : 'repeat');
          return;
        case 'all':
        case 'free':
          play(a);
          return;
        case 'a':
        case 'z':
        case 'clear': {
          if (a === 'clear') marked = {};
          else marked[a === 'a' ? 'a' : 'b'] = +deck.currentTime.toFixed(3);
          $('[data-act=a]').textContent = 'A ' + (marked.a ?? '');
          $('[data-act=z]').textContent = 'B ' + (marked.b ?? '');
          return;
        }
        case 'segment':
        case 'newsegment':
          openSegment(a === 'newsegment');
          return;
        case 'exportFile':
          if (sourceFile instanceof Blob) download(sourceFile, l.file);
          else if (C.url(l.url)) window.open(C.url(l.url), '_blank', 'noopener');
          return;
        case 'text':
          showText = !showText;
          break;
        case 'translate':
          translation = !translation;
          break;
        case 'hint':
        case 'reveal':
          usedHint = p.help[p.i] = true;
          save();
          $('#dt-feedback').textContent =
            a === 'hint'
              ? line()
                  .text.split(' ')
                  .map((w) => w[0] + '·'.repeat(Math.max(0, w.length - 1)))
                  .join(' ')
              : line().text;
          return;
        case 'check':
          grade();
          return;
        case 'flash': {
          const x = line();
          modal(
            t('Add to Flashcards', 'Thêm vào Flashcards'),
            fld('term', t('Phrase', 'Cụm từ'), selected || x.term || x.text, 'required maxlength="500"') +
              fld(
                'meaning',
                t('Meaning', 'Nghĩa'),
                selected && selected !== x.term ? '' : x.meaning || x.vi,
                'maxlength="600"',
              ) +
              `<p>${esc(x.text)}</p><p role="alert"></p>`,
            t('Save', 'Lưu'),
            'flash',
          );
          return;
        }
        case 'speak':
          media.stop();
          full = false;
          media.play([{ text: selected || line().term || line().text, role: 'A' }], {
            ...s.settings,
            accent: l.accent,
            repeat: 1,
          });
          return;
        case 'note':
          await sendToHub(false);
          return;
        case 'record':
          await record();
          return;
        case 'keep':
          if (clipBlob) {
            const current = clipBlob;
            await M.asset(recordingKey(), clipBlob);
            if (current !== clipBlob) return;
            clipSaved = true;
            clipUI();
            msg(t('Saved on this device', 'Đã lưu trên máy'));
          }
          return;
        case 'compare':
          media.stop();
          play('compare');
          compareNext = true;
          return;
        case 'download':
          if (clipBlob)
            download(
              clipBlob,
              l.title +
                '-' +
                (p.i + 1) +
                '.' +
                (clipBlob.type.includes('mp4') ? 'm4a' : clipBlob.type.includes('ogg') ? 'ogg' : 'webm'),
            );
          return;
        case 'erase':
          if (confirm(t('Delete this take?', 'Xóa bản ghi này?'))) {
            await M.asset(recordingKey(), null);
            clearClip();
            clipUI();
            $('.dt-voicewave').innerHTML = '';
          }
          return;
        case 'responded': {
          if (media.recording) stopRecording();
          const id = 'reply:' + l.id + ':' + p.i;
          if (!d.done.includes(id)) {
            d.spoken++;
            reward(id, 5);
          }
          roleOpen = true;
          msg(t('Try another reply or continue.', 'Thử cách trả lời khác hoặc sang câu tiếp.'));
          break;
        }
        case 'sample':
          roleOpen = true;
          renderPage();
          play('compare');
          return;
        case 'backup':
          download(
            new Blob([JSON.stringify(s)], { type: 'application/json' }),
            'Dictation-' + C.day() + '.json',
          );
          return;
        case 'restore':
          modal(
            t('Restore text backup', 'Khôi phục bản sao văn bản'),
            `<input name="copy" type="file" accept=".json" required><p role="alert"></p>`,
            t('Restore', 'Khôi phục'),
            'restore',
          );
          return;
        case 'remote':
        case 'local': {
          if (!conflict || !confirm(t('Keep only the chosen version?', 'Chỉ giữ bản vừa chọn?'))) return;
          if (a === 'remote') {
            const data = JSON.parse(conflict.text);
            if (!valid(data)) throw Error('Invalid data');
            s = data;
          }
          s.rev = conflict.rev;
          conflict = null;
          dialog.close();
          go('today');
          break;
        }
        default:
          return;
      }
      save();
      renderPage();
    } catch (e) {
      msg(e.message);
    }
  }
  function pReset() {
    const p = S();
    p.answers[p.i] = '';
    p.pass[p.i] = false;
    delete p.help[p.i];
    change(1, p.i);
  }
  function input(e) {
    activeAt = Date.now();
    const { name, value } = e.target;
    if (dialog.open) {
      if (name === 'mode') $('#dt-steps').hidden = value !== 'custom';
      return;
    }
    if (page === 'library' || page === 'review' || page === 'progress') {
      filter[name] = value;
      if (page === 'library') $('.dt-results').innerHTML = results();
      else renderPage();
      return;
    }
    if (page !== 'practice') return;
    const p = S();
    switch (name) {
      case 'memo':
        p.memo = value;
        break;
      case 'answer':
        p.answers[p.i] = value;
        p.pass[p.i] = false;
        result = null;
        $('#dt-feedback').textContent = '';
        break;
      case 'draft':
        p.drafts[p.task || 0] = value;
        wordCount();
        break;
      case 'rate':
      case 'repeat':
      case 'gap':
        s.settings[name] = +value;
        deck.playbackRate = s.settings.rate;
        break;
      case 'seek':
        if (isFinite(deck.duration)) deck.currentTime = (value / 1000) * deck.duration;
        return;
      case 'writing':
        p.task = +value;
        renderPage();
        break;
      case 'role':
        p.role = value;
        change(4, 0);
        return;
      case 'shadow':
        p.shadow = value;
        change(3, p.i);
        return;
      default:
        return;
    }
    save();
  }
  function keys(e) {
    if (dialog.open || page !== 'practice' || e.isComposing) return;
    if (e.key === 'Enter' && e.target.name === 'answer' && !e.shiftKey) {
      e.preventDefault();
      $('[data-act=check]')?.click();
    }
    if (e.altKey && e.key.toLowerCase() === 'r') {
      e.preventDefault();
      $('[data-act=replay]')?.click();
    }
    if (e.key === 'Escape' && focus) $('[data-act=focus]').click();
  }
  let holder, events;
  function render(container) {
    holder = container;
    uid = HubDB.getAuthStatus().uid || null;
    key = storeKey(uid);
    disableSave = false;
    syncing = false;
    conflict = null;
    cloud = '';
    revision = 0;
    page = 'today';
    filter = {};
    try {
      s = local(key);
      if (!valid(s)) throw Error();
    } catch {
      s = C.initial();
      disableSave = true;
    }
    root = document.createElement('section');
    root.className = 'dct';
    container.replaceChildren(root);
    root.innerHTML = `<div class="dt-main"></div><dialog></dialog><div hidden role="status" class="dt-status"></div>`;
    dialog = $('dialog');
    main = $('.dt-main');
    video = document.createElement('video');
    video.className = 'dt-video';
    video.playsInline = true;
    video.preload = 'metadata';
    mine = document.createElement('audio');
    mine.controls = true;
    mine.className = 'dt-mine';
    mine.hidden = true;
    tubeBox = document.createElement('div');
    tubeBox.className = 'dt-tube';
    tubeBox.hidden = true;
    root.append(video, mine, tubeBox);
    video.hidden = true;
    media = M.create(
      deck,
      () =>
        msg(
          t(
            'Playback unavailable. Check the source or English voice.',
            'Không phát được. Kiểm tra nguồn hoặc giọng tiếng Anh.',
          ),
        ),
      playFeedback,
      () => {
        if (compareNext && clipBlob) {
          compareNext = false;
          mine.currentTime = 0;
          mine.play().catch(() => msg(t('Press play on the recording', 'Nhấn phát bản ghi')));
        }
      },
    );
    video.ontimeupdate = null;
    video.addEventListener('timeupdate', () => {
      if ($('[name=seek]') && isFinite(video.duration))
        $('[name=seek]').value = (1000 * video.currentTime) / video.duration;
      if ($('.dt-elapsed')) $('.dt-elapsed').textContent = fmt(video.currentTime);
    });
    video.onloadedmetadata = () => {
      if (page === 'practice' && isFinite(video.duration)) L().duration = video.duration;
    };
    video.onerror = () => {
      if (video.getAttribute('src')) {
        mediaReady = false;
        msg(t('Cannot play this file. Try the transcript.', 'Không phát được file. Hãy dùng phần lời.'));
      }
    };
    mine.onplay = () => {
      media.stop();
      if (media.recording) stopRecording();
    };
    events = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
    on(root, 'click', click);
    on(root, 'input', input);
    on(root, 'submit', submit);
    on(root, 'change', async (e) => {
      if (e.target.closest('[data-form=clip]')) return clipChange(e.target);
      if (e.target.name === 'subs' && e.target.files[0]) {
        try {
          if (e.target.files[0].size > 600000) throw Error('600 KB max');
          const text = await e.target.files[0].text();
          C.parse(text);
          $('[name=script]').value = text;
        } catch (err) {
          dialog.querySelector('[role=alert]').textContent = err.message;
        }
      }
    });
    on(document, 'selectionchange', () => {
      const r = window.getSelection();
      if (r?.anchorNode && $('.dt-reading')?.contains(r.anchorNode) && r.toString().trim())
        selected = r.toString().trim().slice(0, 500);
    });
    on(window, 'keydown', keys);
    on(window, 'hubLanguageChanged', renderPage);
    on(window, 'online', sync);
    on(window, 'dictationRestore', () => {
      disableSave = true;
      clearTimeout(syncTimer);
    });
    on(window, 'pagehide', () => {
      if (page === 'practice') {
        save();
        media.stop();
        stopRecording();
      }
    });
    on(document, 'visibilitychange', () => {
      if (document.hidden && page === 'practice') {
        if (media.recording) stopRecording();
        save();
      }
    });
    on(window, 'storage', (e) => {
      if (e.key === key && e.newValue) {
        disableSave = true;
        msg(
          t(
            'Changed in another tab. Export before reloading.',
            'Tab khác vừa thay đổi. Hãy xuất bản sao rồi tải lại.',
          ),
        );
      }
    });
    tick = setInterval(accountTime, 500);
    renderPage();
    if (disableSave) msg(t('Invalid local data. Saving paused.', 'Dữ liệu không hợp lệ. Đã tạm dừng lưu.'));
    else sync();
  }
  function destroy() {
    closeClip();
    if (!root) return;
    if (page === 'practice') save();
    if (s.dirty && !syncing) sync();
    leave();
    events.abort();
    lifetime++;
    clearInterval(tick);
    clearTimeout(toastTimer);
    clearTimeout(syncTimer);
    dialog.close();
    root = null;
    holder = null;
    page = 'today';
  }
  HubDB.onAuthChange(() => {
    if (root && uid !== (HubDB.getAuthStatus().uid || null)) {
      const el = holder;
      destroy();
      render(el);
    }
    dashboard();
  });
  window.addEventListener('hubLanguageChanged', () => queueMicrotask(dashboard));
  document.addEventListener('DOMContentLoaded', dashboard);
  return { id: 'dictation', name: 'Dictation', icon: icon('wave'), render, destroy, dashboard, valid };
})();
app.register(dictationModule);

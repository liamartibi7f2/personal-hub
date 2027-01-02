const DictationCore = (() => {
  const samples = [
    [
      'dinner',
      'A change of plans',
      'Everyday life',
      'B2',
      'US',
      'Ask a friend to move your dinner plans and agree on a new time.',
      [
        [
          "Something's come up. Could we push dinner back half an hour?",
          'Mình có việc đột xuất. Dời bữa tối lại nửa tiếng được không?',
          'push dinner back',
          'dời bữa tối muộn hơn',
        ],
        [
          'Sure. Does seven thirty still work for you?',
          'Được chứ. Bảy rưỡi có tiện cho bạn không?',
          'work for you',
          'tiện cho bạn',
        ],
        [
          "That would be perfect. I'm still stuck at the office.",
          'Tuyệt quá. Mình vẫn đang kẹt ở văn phòng.',
          'stuck at the office',
          'kẹt ở văn phòng',
        ],
        [
          "No worries. I'll call the restaurant and change the booking.",
          'Yên tâm. Mình sẽ gọi nhà hàng đổi giờ đặt bàn.',
          'change the booking',
          'đổi lịch đặt chỗ',
        ],
        [
          "Thanks. I'll make it up to you next time.",
          'Cảm ơn nhé. Lần sau mình sẽ bù cho bạn.',
          'make it up to you',
          'bù đắp cho bạn',
        ],
        [
          'You can start by picking up dessert on your way over.',
          'Thế thì tiện đường qua đây mua món tráng miệng nhé.',
          'on your way over',
          'trên đường qua đây',
        ],
      ],
    ],
    [
      'train',
      'The last train home',
      'Travel',
      'B2',
      'GB',
      'Explain a delay and decide how to get home.',
      [
        ['Have they said anything about the delay yet?', 'Họ đã thông báo gì về việc chậm tàu chưa?'],
        [
          "Apparently there's a signal failure just outside the station.",
          'Nghe nói tín hiệu ngay ngoài ga bị hỏng.',
          'signal failure',
          'sự cố tín hiệu',
        ],
        [
          "If we miss the connection, we'll be stranded here overnight.",
          'Nếu lỡ chuyến tiếp theo, mình sẽ mắc kẹt ở đây qua đêm.',
          'miss the connection',
          'lỡ chuyến nối tiếp',
        ],
        [
          'We could always split a cab from here.',
          'Mình có thể chia tiền đi taxi từ đây.',
          'split a cab',
          'đi chung và chia tiền taxi',
        ],
        ["That's worth considering. How far is it?", 'Cũng đáng cân nhắc đấy. Đi bao xa nhỉ?'],
        ['Roughly twenty miles, depending on the route.', 'Khoảng hai mươi dặm, tùy tuyến đường.'],
      ],
    ],
    [
      'pitch',
      'A second opinion',
      'Work',
      'C1',
      'US',
      'Give constructive feedback on a proposal.',
      [
        [
          'Would you mind taking a look at my proposal before I send it out?',
          'Bạn xem giúp đề xuất trước khi mình gửi được không?',
        ],
        [
          "Of course. Is there anything in particular you're concerned about?",
          'Được chứ. Có gì cụ thể làm bạn lo à?',
          'in particular',
          'cụ thể',
        ],
        [
          "I don't want to come across as overly critical of the existing system.",
          'Mình không muốn tạo ấn tượng quá chỉ trích hệ thống hiện tại.',
          'come across as',
          'tạo ấn tượng là',
        ],
        [
          "Why don't you lead with what's already working?",
          'Sao bạn không mở đầu bằng những điểm đang hiệu quả?',
          'lead with',
          'mở đầu bằng',
        ],
        [
          'Good point. That would put the changes into perspective.',
          'Hay đấy. Như vậy sẽ giúp nhìn nhận thay đổi đúng bối cảnh.',
        ],
        [
          'Exactly. Then you can explain what you would do differently.',
          'Đúng rồi. Sau đó bạn giải thích bạn sẽ làm khác thế nào.',
        ],
      ],
    ],
    [
      'coffee',
      'The usual?',
      'Food',
      'B1',
      'US',
      'Order something new and ask about ingredients.',
      [
        ['Are you having the usual today?', 'Hôm nay bạn vẫn dùng món quen chứ?', 'the usual', 'món quen'],
        [
          'Actually, I feel like trying something different.',
          'Thật ra hôm nay mình muốn thử món mới.',
          'feel like',
          'muốn',
        ],
        ['How about an iced coffee with oat milk?', 'Cà phê đá sữa yến mạch thì sao?'],
        ['That sounds good. Can I get it without any sugar?', 'Nghe được đó. Cho mình không đường nhé?'],
        ['Of course. Is that for here or to go?', 'Dĩ nhiên. Dùng tại đây hay mang đi?'],
        [
          "To go, please. I'm running a bit late.",
          'Mang đi nhé. Mình hơi trễ rồi.',
          'running a bit late',
          'hơi trễ giờ',
        ],
      ],
    ],
    [
      'quiet',
      'Switching off',
      'Culture',
      'B2',
      'GB',
      'Compare how you unwind after a long day.',
      [
        [
          'How do you switch off after work?',
          'Bạn thư giãn thế nào sau giờ làm?',
          'switch off',
          'thư giãn, tạm ngừng nghĩ về việc làm',
        ],
        ['I used to scroll through my phone for hours.', 'Trước đây mình hay lướt điện thoại hàng giờ.'],
        [
          'Did you manage to break the habit?',
          'Bạn bỏ được thói quen đó chưa?',
          'break the habit',
          'bỏ thói quen',
        ],
        [
          'More or less. I leave it in the hallway and go for a walk.',
          'Cũng gần như vậy. Mình để điện thoại ở hành lang và đi dạo.',
        ],
        [
          'I might give that a go this evening.',
          'Tối nay có lẽ mình sẽ thử.',
          'give that a go',
          'thử làm điều đó',
        ],
        [
          'Take the long way round. The river looks amazing at sunset.',
          'Đi đường vòng dài hơn ấy. Sông đẹp lắm lúc hoàng hôn.',
        ],
      ],
    ],
  ].map(([id, title, topic, level, accent, prompt, lines], art) => ({
    id,
    title,
    topic,
    level,
    accent,
    prompt,
    art,
    lines: lines.map(([text, vi, term, meaning], i) => ({
      text,
      vi,
      term,
      meaning,
      role: i % 2 ? 'B' : 'A',
    })),
  }));
  // Local English device voices, one continuous track with cue boundaries.
  const cues = {
    dinner: [0, 4.134, 7.723, 11.542, 15.655, 19.175, 22.203],
    pitch: [0, 3.634, 7.998, 12.006, 14.62, 18.614, 22.593],
    coffee: [0, 2.061, 5.325, 7.969, 11.723, 14.912, 18.546],
  };
  for (const l of samples)
    if (cues[l.id]) {
      l.track = './modules/dictation/' + l.id + '.wav';
      l.lines.forEach((row, i) => {
        row.start = cues[l.id][i];
        row.end = cues[l.id][i + 1];
      });
    }
  function key(date = new Date()) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');
  }
  function day(n = 0) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return key(d);
  }
  function parse(src) {
    const raw = src
      .replace(/^\ufeff/, '')
      .replace(/\r/g, '')
      .trim();
    if (!raw) return [];
    const timed = raw.includes('-->') || /^WEBVTT/.test(raw);
    const stamp = (t) =>
      t
        .replace(',', '.')
        .split(':')
        .reduce((a, b) => a * 60 + Number(b), 0);
    let blocks = timed
      ? raw.split(/\n\s*\n/).filter((b) => b.includes('-->'))
      : raw
          .split(/\n+/)
          .flatMap((b) => (/^\s*(A|B|Speaker [AB]):/i.test(b) ? [b] : b.split(/(?<=[.!?])\s+(?=[A-Z])/)));
    if (!blocks.length || blocks.length > 2000)
      throw Error('Invalid transcript / Phụ đề không hợp lệ (1–2000)');
    let prev = -1;
    return blocks.map((b, i) => {
      let out = {};
      if (timed) {
        const m = b.match(
          /^\s*((?:\d+:)?\d{1,2}:\d{2}(?:[.,]\d+)?)\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}(?:[.,]\d+)?)[^\n]*\n([\s\S]+)/m,
        );
        if (!m || !(stamp(m[2]) > stamp(m[1])) || stamp(m[1]) < prev)
          throw Error('Invalid timestamp / Sai mốc ' + (i + 1));
        out.start = prev = stamp(m[1]);
        out.end = stamp(m[2]);
        b = m[3];
      }
      b = b
        .replace(/<v\s+([AB])>/gi, '$1: ')
        .replace(/<[^>]*>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      const who = b.match(/^(?:Speaker )?([AB]):\s*/i);
      out.role = who ? who[1].toUpperCase() : i % 2 ? 'B' : 'A';
      out.text = b.slice(who?.[0].length || 0).trim();
      if (!out.text || out.text.length > 1500)
        throw Error('Check line / Kiểm tra câu ' + (i + 1) + ' (1–1500)');
      return out;
    });
  }
  const expand = {
    "i'm": 'i am',
    "can't": 'can not',
    cannot: 'can not',
    "won't": 'will not',
    "let's": 'let us',
  };
  function tokens(s, o) {
    s = s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
    if (!o.caps) s = s.toLowerCase();
    const words = s.match(/[\p{L}\p{M}\d]+(?:'[\p{L}]+)*|[^\s]/gu) || [];
    return words
      .filter((w) => o.punct || /[\p{L}\d]/u.test(w))
      .flatMap((w) => {
        if (o.exact) return [w];
        let low = w.toLowerCase(),
          x = Object.hasOwn(expand, low)
            ? expand[low]
            : low
                .replace(/n't$/, ' not')
                .replace(/'ve$/, ' have')
                .replace(/'ll$/, ' will')
                .replace(/'re$/, ' are')
                .replace(/^(it|he|she|that|there|what|who|how|where)'s$/, '$1 is');
        if (low === x) return [w];
        return ((o.caps ? w[0] : x[0]) + x.slice(1)).split(' ');
      });
  }
  // Word-level edit distance with a backtrace. Extra words count once.
  function score(ref, input, o = {}) {
    const a = tokens(ref, o),
      b = tokens(input, o);
    let i = a.length,
      j = b.length;
    if (i * j > 3000000) throw Error('Split long sentences / Hãy chia nhỏ câu');
    const grid = Array.from({ length: i + 1 }, (_, k) => {
      const r = new Uint16Array(j + 1);
      r[0] = k;
      return r;
    });
    for (let k = 0; k <= j; k++) grid[0][k] = k;
    for (let k = 1; k <= i; k++)
      for (let l = 1; l <= j; l++)
        grid[k][l] = Math.min(
          grid[k - 1][l] + 1,
          grid[k][l - 1] + 1,
          grid[k - 1][l - 1] + Number(a[k - 1] !== b[l - 1]),
        );
    const pct =
        grid[i][j] === 0
          ? 100
          : Math.max(0, Math.min(99, Math.round(100 * (1 - grid[i][j] / Math.max(1, i))))),
      diff = [];
    while (i || j) {
      const cost = grid[i][j],
        same = a[i - 1] === b[j - 1];
      if (i && j && cost === grid[i - 1][j - 1] + Number(!same))
        diff.push({ type: same ? 'ok' : 'replace', word: a[--i], got: b[--j] });
      else if (i && cost === grid[i - 1][j] + 1) diff.push({ type: 'miss', word: a[--i] });
      else diff.push({ type: 'extra', got: b[--j] });
    }
    return { pct, diff: diff.reverse() };
  }
  function initial() {
    return {
      version: 1,
      settings: { goal: 30, mode: 'talk', threshold: 85, rate: 1, repeat: 1, gap: 2, game: true },
      lessons: [],
      sessions: {},
      days: {},
      reviews: {},
      stars: [],
      owned: ['ion', 'cyan'],
      hull: 'ion',
      trail: 'cyan',
      spent: 0,
    };
  }
  function stats(s) {
    return (s.days[day()] ??= {
      sec: 0,
      listen: 0,
      spoken: 0,
      checks: 0,
      total: 0,
      assisted: 0,
      review: 0,
      xp: 0,
      dust: 0,
      claimed: [],
      done: [],
      modes: {},
    });
  }
  function review(s, id, index, answer, ok, types = []) {
    const k = id + ':' + index,
      r = s.reviews[k];
    if (!r && ok) return;
    if (ok && r.due > day()) return;
    const stage = ok ? Math.min(5, r.stage + 1) : 0;
    s.reviews[k] = {
      id,
      index,
      stage,
      due: day([0, 1, 3, 7, 14, 30][stage]),
      types: ok ? r.types : types,
      answer: ok ? r.answer : answer,
    };
  }
  function url(s) {
    try {
      const u = new URL(s);
      return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password ? u.href : '';
    } catch {
      return '';
    }
  }
  return { samples, day, key, parse, score, initial, stats, review, url };
})();
if (typeof module !== 'undefined') module.exports = DictationCore;

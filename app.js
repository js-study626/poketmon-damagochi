/* ==========================================================
   포켓 다마고치 · PokéTamagotchi
   알 선택 → 부화 → 진화 → 보관함 → 새 알
   · 상태: localStorage 자동 저장 + JSON 백업/복원
   · 소리: Web Audio API 8비트 효과음 (음소거 토글)
   ========================================================== */
(function () {
  'use strict';

  /* ---------- 0. 데이터 ---------- */
  var DATA = window.POKETAMA_DATA || {};
  var LINES = DATA.lines || {};
  var EGGS = DATA.eggs || {};
  var EGG_ORDER = DATA.eggOrder || [];
  var MAX_HEARTS = DATA.maxHearts || 5;

  var STORAGE_KEY = 'poketama.v1';
  var BACKUP_FORMAT = 'poketama-backup';
  var SAVE_VERSION = 1;

  /* ---------- 1. 유틸 ---------- */
  function byId(id) { return document.getElementById(id); }

  function uid() {
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '-';
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate());
  }
  function escapeAttr(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function toInt(v, def, min, max) {
    var n = parseInt(v, 10);
    if (!isFinite(n)) n = def;
    if (typeof min === 'number' && n < min) n = min;
    if (typeof max === 'number' && n > max) n = max;
    return n;
  }

  /* ---------- 2. 알 SVG (포켓몬고 스타일 점박이 알) ---------- */
  var EGG_ART = {
    grass: [
      '<ellipse cx="36" cy="48" rx="9" ry="12" transform="rotate(-18 36 48)" fill="url(#eggSpot)"/>',
      '<circle cx="80" cy="40" r="7.5" fill="url(#eggSpot)"/>',
      '<ellipse cx="75" cy="84" rx="13" ry="16" transform="rotate(14 75 84)" fill="url(#eggSpot)"/>',
      '<ellipse cx="33" cy="96" rx="10" ry="13" transform="rotate(-12 33 96)" fill="url(#eggSpot)"/>',
      '<circle cx="57" cy="115" r="7" fill="url(#eggSpot)"/>',
      '<circle cx="53" cy="58" r="5" fill="url(#eggSpot)"/>',
      '<ellipse cx="76" cy="39" rx="2.5" ry="3" fill="#fff7c2" fill-opacity=".8"/>',
      '<path d="M32 51 C30 46 33 41 37 39" stroke="#eaffd8" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".75"/>'
    ].join(''),
    fire: [
      '<path d="M39 62 C29 52 33 37 45 29 C45 42 54 46 49 61 C45 69 41 67 39 62Z" fill="url(#eggSpot)"/>',
      '<circle cx="82" cy="42" r="8" fill="url(#eggSpot)"/>',
      '<ellipse cx="76" cy="86" rx="14" ry="17" transform="rotate(14 76 86)" fill="url(#eggSpot)"/>',
      '<path d="M31 106 C21 96 26 82 38 76 C38 88 46 91 41 104 C37 113 33 111 31 106Z" fill="url(#eggSpot)"/>',
      '<circle cx="58" cy="116" r="6.5" fill="url(#eggSpot)"/>',
      '<circle cx="54" cy="56" r="4.5" fill="url(#eggSpot)"/>',
      '<path d="M41 56 C36 50 39 41 45 37 C45 45 50 48 47 57 C45 62 42 61 41 56Z" fill="#ffe7a0" fill-opacity=".85"/>',
      '<circle cx="81" cy="40" r="2.6" fill="#ffe7a0" fill-opacity=".85"/>'
    ].join(''),
    water: [
      '<path d="M36 40 C36 40 27 54 27 61 C27 67 31 71 36 71 C41 71 45 67 45 61 C45 54 36 40 36 40Z" fill="url(#eggSpot)"/>',
      '<circle cx="82" cy="42" r="8" fill="url(#eggSpot)"/>',
      '<ellipse cx="76" cy="88" rx="15" ry="12" transform="rotate(-12 76 88)" fill="url(#eggSpot)"/>',
      '<ellipse cx="34" cy="98" rx="10" ry="12" transform="rotate(10 34 98)" fill="url(#eggSpot)"/>',
      '<circle cx="58" cy="114" r="6.5" fill="url(#eggSpot)"/>',
      '<path d="M53 50 C53 50 48 58 48 62 C48 65 50 67 53 67 C56 67 58 65 58 62 C58 58 53 50 53 50Z" fill="url(#eggSpot)" opacity=".85"/>',
      '<ellipse cx="80" cy="40" rx="2.5" ry="3.2" fill="#e8f8ff" fill-opacity=".85"/>',
      '<path d="M64 99 q4 -4 8 0 t8 0" stroke="#e8f8ff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".75"/>'
    ].join(''),
    electric: [
      '<path d="M76 31 L64 52 L73 52 L64 74 L84 46 L75 46 L84 31 Z" fill="url(#eggSpot)"/>',
      '<path d="M36 80 L28 98 L35 98 L30 114 L44 92 L37 92 L43 80 Z" fill="url(#eggSpot)"/>',
      '<circle cx="34" cy="42" r="6" fill="url(#eggSpot)"/>',
      '<circle cx="86" cy="94" r="7.5" fill="url(#eggSpot)"/>',
      '<ellipse cx="52" cy="112" rx="8" ry="6" fill="url(#eggSpot)"/>',
      '<circle cx="86" cy="28" r="3.2" fill="url(#eggSpot)"/>',
      '<circle cx="33" cy="40" r="1.8" fill="#fffbe0" opacity=".9"/>'
    ].join(''),
    dragon: [
      '<path d="M32 42 L40 30 L48 42 L40 54 Z" fill="url(#eggSpot)"/>',
      '<path d="M72 58 L83 43 L94 58 L83 73 Z" fill="url(#eggSpot)"/>',
      '<path d="M62 96 L74 78 L86 96 L74 114 Z" fill="url(#eggSpot)"/>',
      '<path d="M24 84 L33 71 L42 84 L33 97 Z" fill="url(#eggSpot)"/>',
      '<circle cx="57" cy="42" r="4.5" fill="url(#eggSpot)"/>',
      '<circle cx="52" cy="66" r="3.5" fill="url(#eggSpot)"/>',
      '<path d="M76 60 L83 49 L90 60 L83 70 Z" fill="#efe7ff" fill-opacity=".8"/>',
      '<path d="M67 95 L74 84 L81 95 L74 106 Z" fill="#efe7ff" fill-opacity=".7"/>'
    ].join(''),
    mystery: [
      '<ellipse cx="36" cy="48" rx="9" ry="12" transform="rotate(-18 36 48)" fill="#ff7aa8"/>',
      '<circle cx="80" cy="40" r="7.5" fill="#ffd23f"/>',
      '<ellipse cx="75" cy="84" rx="13" ry="16" transform="rotate(14 75 84)" fill="#5bc0ff"/>',
      '<ellipse cx="33" cy="96" rx="10" ry="13" transform="rotate(-12 33 96)" fill="#7fe08a"/>',
      '<circle cx="57" cy="115" r="7" fill="#b58cff"/>',
      '<circle cx="53" cy="58" r="5" fill="#ffd23f"/>',
      '<circle cx="81" cy="79" r="4" fill="#ffe9f3" fill-opacity=".85"/>',
      '<path d="M55 24 l3.2 6.5 6.5 3.2 -6.5 3.2 -3.2 6.5 -3.2 -6.5 -6.5 -3.2 6.5 -3.2 z" fill="#ffffff" fill-opacity=".9"/>'
    ].join('')
  };

  /* 알 SVG는 화면에 여러 개가 동시에 그려지므로, 그라디언트·클립 id를 인스턴스마다 고유하게 붙여
     (동일 id끼리 서로의 색을 덮어쓰지 않도록) 만든다. */
  var eggSeq = 0;

  function eggSvg(type) {
    var e = EGGS[type] || EGGS.mystery;
    eggSeq += 1;
    var k = 'pt' + eggSeq;
    var idShell = 'eggShell-' + k;
    var idSpot = 'eggSpot-' + k;
    var idClip = 'eggClip-' + k;
    var art = (EGG_ART[e.id] || EGG_ART.mystery).split('url(#eggSpot)').join('url(#' + idSpot + ')');
    return (
      '<svg class="egg-svg egg-svg--' + e.id + '" viewBox="0 0 120 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + escapeAttr(e.name) + '">' +
        '<defs>' +
          '<radialGradient id="' + idShell + '" cx="38%" cy="30%" r="68%">' +
            '<stop offset="0%" stop-color="#fffef9"/><stop offset="55%" stop-color="#f7f3df"/><stop offset="100%" stop-color="#e3dcc0"/>' +
          '</radialGradient>' +
          '<linearGradient id="' + idSpot + '" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="' + e.c1 + '"/><stop offset="100%" stop-color="' + e.c2 + '"/>' +
          '</linearGradient>' +
          '<clipPath id="' + idClip + '"><path d="M60 12C38 12 20 48 20 82c0 28 17 46 40 46s40-18 40-46C100 48 82 12 60 12Z"/></clipPath>' +
        '</defs>' +
        '<ellipse cx="60" cy="129" rx="31" ry="6" fill="#000" fill-opacity="0.1"/>' +
        '<g clip-path="url(#' + idClip + ')">' +
          '<path d="M60 12C38 12 20 48 20 82c0 28 17 46 40 46s40-18 40-46C100 48 82 12 60 12Z" fill="url(#' + idShell + ')"/>' +
          art +
          '<ellipse cx="44" cy="34" rx="8" ry="14" transform="rotate(-24 44 34)" fill="#ffffff" fill-opacity="0.55"/>' +
          '<path d="M20 86c5 24 20 42 40 42s35-18 40-42c-6 18-20 30-40 30s-34-12-40-30Z" fill="#cbbda0" fill-opacity="0.32"/>' +
        '</g>' +
        '<path d="M60 12C38 12 20 48 20 82c0 28 17 46 40 46s40-18 40-46C100 48 82 12 60 12Z" fill="none" stroke="#3c4654" stroke-width="3.5"/>' +
      '</svg>'
    );
  }

  /* ---------- 3. 진화 단계별 케어 메뉴 ---------- */
  var CARE = {
    0: [
      { id: 'wipe', label: '닦아주기', emoji: '🧽', anim: 'anim-wiggle', sound: 'wipe', fx: ['✨', '🫧', '✨'],
        lines: ['뽀득뽀득! 껍질이 반짝반짝해졌어!', '문질문질~ 기분이 좋아 보여!', '이야, 알이 반들반들해졌네!'] },
      { id: 'warm', label: '따뜻하게', emoji: '☀️', anim: 'anim-warm', sound: 'warm', fx: ['🔥', '☀️', '💛'],
        lines: ['따끈따끈~ 알이 포근해졌어!', '후~ 따뜻한 기운이 스며들어!', '알이 살짝 흔들렸어! 기분 좋은가 봐~'] },
      { id: 'read', label: '책 읽어주기', emoji: '📖', anim: 'anim-read', sound: 'read', fx: ['📖', '💭', '⭐'],
        lines: ['옛날 옛적에~ 알이 귀를 기울여요!', '책 속 이야기에 알이 콕콕 반응해!', '다음 이야기도 듣고 싶나 봐!'] },
      { id: 'pat', label: '토닥여주기', emoji: '🤚', anim: 'anim-pat', sound: 'pat', fx: ['💗', '✨', '💕'],
        lines: ['토닥토닥~ 알이 살랑살랑 움직여!', '잘 자란다, 우리 알~', '알이 살짝 기대어 오네?'] }
    ],
    1: [
      { id: 'milk', label: '우유 주기', emoji: '🍼', anim: 'anim-feed', sound: 'feed', fx: ['🍼', '💧', '✨'],
        lines: ['꿀꺽꿀꺽! 우유가 맛있나 봐!', '냠냠~ 배가 불러서 기분 좋아!', '우유 한 모금에 힘이 솟아!'] },
      { id: 'play', label: '놀아주기', emoji: '🧸', anim: 'anim-play', sound: 'play', fx: ['🧸', '⭐', '💫'],
        lines: ['까르륵! 같이 놀아서 신나!', '폴짝폴짝! 공놀이가 재미있어!', '또 놀자고 조르는 중이야~'] },
      { id: 'song', label: '노래 불러주기', emoji: '🎵', anim: 'anim-song', sound: 'song', fx: ['🎵', '🎶', '✨'],
        lines: ['음~ 노래에 맞춰 몸을 흔들어!', '랄랄라~ 기분 좋은 멜로디!', '노래가 끝나니 짝짝짝 박수!'] },
      { id: 'pet', label: '쓰다듬기', emoji: '🤚', anim: 'anim-pat', sound: 'hug', fx: ['💖', '✨', '💗'],
        lines: ['기분 좋아~ 꼬리가 살랑살랑!', '쓰담쓰담, 더 해달라고 보채네!', '행복한 표정이야! 하트가 쑥쑥!'] }
    ],
    2: [
      { id: 'meal', label: '밥 주기', emoji: '🍎', anim: 'anim-feed', sound: 'feed', fx: ['🍎', '😋', '✨'],
        lines: ['냠냠! 냠냠! 맛있게 잘 먹어!', '한 그릇 뚝딱! 쑥쑥 자라라~', '든든해진 것 같아!'] },
      { id: 'play2', label: '놀아주기', emoji: '⚽', anim: 'anim-play', sound: 'play', fx: ['⚽', '💫', '⭐'],
        lines: ['달리기 시합! 아주 빠르다?', '공을 차고 폴짝! 에너지가 넘쳐!', '같이 놀면 항상 즐거워!'] },
      { id: 'train', label: '기술 연습', emoji: '⚡', anim: 'anim-train', sound: 'train', fx: ['⚡', '💥', '✨'],
        lines: ['필살기 연습 중! 멋진 자세야!', '앗차차~ 점점 능숙해지고 있어!', '기술이 한 뼘 더 강해졌어!'] },
      { id: 'bath', label: '목욕시키기', emoji: '🛁', anim: 'anim-bath', sound: 'bath', fx: ['🫧', '🛁', '✨'],
        lines: ['뽀글뽀글 거품 목욕! 깨끗해졌어!', '첨벙첨벙~ 물놀이가 즐거워!', '반짝반짝! 냄새도 좋아졌네~'] }
    ],
    3: [
      { id: 'feast', label: '맛있는 밥', emoji: '🍖', anim: 'anim-feed', sound: 'feed', fx: ['🍖', '😋', '💛'],
        lines: ['냠냠~ 최고급 밥이다!', '으음~ 이 맛! 기분이 좋아!', '배불리 먹고 힘이 펄펄!'] },
      { id: 'play3', label: '함께 놀기', emoji: '🎮', anim: 'anim-play', sound: 'play', fx: ['🎮', '⭐', '💫'],
        lines: ['같이 놀면 언제나 행복해!', '최고의 하루야! 또 놀자!', '너랑 있으면 시간이 빨라!'] },
      { id: 'special', label: '필살기 연습', emoji: '💥', anim: 'anim-train', sound: 'train', fx: ['💥', '⚡', '🌟'],
        lines: ['쾅! 필살기가 완성됐어!', '우와~ 엄청난 기술이야!', '더 강해지고 싶은가 봐!'] },
      { id: 'hug', label: '꼬옥 안아주기', emoji: '🤗', anim: 'anim-hug', sound: 'hug', fx: ['💞', '💖', '✨'],
        lines: ['꼬옥~ 안아주니 행복해!', '우리 {name}가 최고야!', '마음까지 따뜻해지는 기분!'] }
    ]
  };

  var ANIM_CLASSES = [
    'anim-wiggle', 'anim-warm', 'anim-read', 'anim-pat', 'anim-feed',
    'anim-play', 'anim-song', 'anim-train', 'anim-bath', 'anim-hug'
  ];

  /* ---------- 4. 상태 & 저장 ---------- */
  function defaultState() {
    return {
      version: SAVE_VERSION,
      settings: { muted: false },
      current: null,
      box: [],
      stats: { cared: 0, hatched: 0 }
    };
  }

  var state = defaultState();
  var isEvolving = false;
  var evoState = null;
  var selectedEggId = 'fire';
  var lastAutoName = '';
  var toastTimer = null;
  var playAnimTimer = null;

  function sanitizeCareLog(log) {
    var out = [];
    if (!Array.isArray(log)) return out;
    for (var i = 0; i < log.length && out.length < 200; i++) {
      var e = log[i];
      if (!isObj(e)) continue;
      out.push({
        id: typeof e.id === 'string' ? e.id.slice(0, 30) : 'care',
        at: typeof e.at === 'number' && isFinite(e.at) ? e.at : Date.now()
      });
    }
    return out.slice(-200);
  }

  function sanitizeHistory(hist) {
    var out = [];
    if (!Array.isArray(hist)) return out;
    for (var i = 0; i < hist.length && out.length < 20; i++) {
      var h = hist[i];
      if (!isObj(h)) continue;
      out.push({
        stage: toInt(h.stage, 1, 0, 3),
        speciesId: toInt(h.speciesId, 0, 0, 9999),
        speciesName: typeof h.speciesName === 'string' ? h.speciesName.slice(0, 20) : '',
        at: typeof h.at === 'number' && isFinite(h.at) ? h.at : Date.now()
      });
    }
    return out;
  }

  function sanitizePet(p) {
    if (!isObj(p)) return null;
    if (!EGGS[p.eggType]) return null;
    var stage = toInt(p.stage, 0, 0, 3);
    var lineId = typeof p.lineId === 'string' && LINES[p.lineId] ? p.lineId : null;
    if (stage > 0 && !lineId) return null;
    if (stage === 0) lineId = null;
    var name = typeof p.name === 'string' ? p.name.trim().slice(0, 10) : '';
    if (!name) name = '포켓몬';
    return {
      uid: typeof p.uid === 'string' && p.uid ? p.uid.slice(0, 40) : uid(),
      eggType: p.eggType,
      name: name,
      lineId: lineId,
      stage: stage,
      hearts: toInt(p.hearts, 0, 0, MAX_HEARTS),
      cares: toInt(p.cares, 0, 0, 999999),
      careLog: sanitizeCareLog(p.careLog),
      history: sanitizeHistory(p.history),
      createdAt: typeof p.createdAt === 'number' && isFinite(p.createdAt) ? p.createdAt : Date.now(),
      hatchedAt: typeof p.hatchedAt === 'number' && isFinite(p.hatchedAt) ? p.hatchedAt : null,
      storedAt: typeof p.storedAt === 'number' && isFinite(p.storedAt) ? p.storedAt : null,
      graduated: !!p.graduated
    };
  }

  function sanitizeState(raw) {
    if (!isObj(raw)) return null;
    var st = defaultState();
    if (isObj(raw.settings)) st.settings.muted = !!raw.settings.muted;
    st.current = raw.current ? sanitizePet(raw.current) : null;
    if (Array.isArray(raw.box)) {
      for (var i = 0; i < raw.box.length && st.box.length < 200; i++) {
        var pet = sanitizePet(raw.box[i]);
        if (pet) {
          if (!pet.storedAt) pet.storedAt = Date.now();
          st.box.push(pet);
        }
      }
    }
    if (isObj(raw.stats)) {
      st.stats.cared = toInt(raw.stats.cared, 0, 0, 9999999);
      st.stats.hatched = toInt(raw.stats.hatched, 0, 0, 9999999);
    }
    return st;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      return false;
    }
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return sanitizeState(JSON.parse(raw));
    } catch (err) {
      return null;
    }
  }

  /* ---------- 5. 8비트 효과음 (Web Audio API) ---------- */
  var Sound = (function () {
    var ctx = null;

    function ac() {
      if (state.settings.muted) return null;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!ctx) ctx = new AC();
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
        return ctx;
      } catch (err) {
        return null;
      }
    }

    function tone(freq, at, dur, wave, vol, slideTo) {
      var c = ac();
      if (!c) return;
      try {
        var t0 = c.currentTime + at;
        var osc = c.createOscillator();
        var g = c.createGain();
        osc.type = wave || 'square';
        osc.frequency.setValueAtTime(freq, t0);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.09, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
      } catch (err) { /* 오디오 오류는 조용히 무시 */ }
    }

    var DEFS = {
      click: { wave: 'square', vol: 0.06, notes: [[660, 0.05], [880, 0.06]] },
      pop: { wave: 'square', vol: 0.07, notes: [[880, 0.05], [1175, 0.09]] },
      heart: { wave: 'triangle', vol: 0.08, notes: [[988, 0.06], [1319, 0.1]] },
      wipe: { wave: 'square', vol: 0.07, notes: [[880, 0.05], [1175, 0.05], [1568, 0.08]] },
      warm: { wave: 'triangle', vol: 0.1, notes: [[392, 0.12], [494, 0.12], [587, 0.18]] },
      read: { wave: 'triangle', vol: 0.09, notes: [[523, 0.1], [659, 0.1], [784, 0.1], [659, 0.12]] },
      pat: { wave: 'triangle', vol: 0.1, notes: [[196, 0.08], [247, 0.1]] },
      feed: { wave: 'square', vol: 0.07, notes: [[330, 0.07], [262, 0.07], [330, 0.07], [392, 0.1]] },
      play: { wave: 'square', vol: 0.07, notes: [[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.14]] },
      song: { wave: 'triangle', vol: 0.1, notes: [[659, 0.12], [784, 0.12], [880, 0.12], [784, 0.12], [1047, 0.2]] },
      train: { wave: 'sawtooth', vol: 0.06, notes: [[220, 0.06], [440, 0.06], [220, 0.06], [660, 0.12]] },
      bath: { wave: 'sine', vol: 0.11, notes: [[500, 0.06], [700, 0.06], [900, 0.06], [1100, 0.1]] },
      hug: { wave: 'triangle', vol: 0.1, notes: [[523, 0.1], [659, 0.1], [784, 0.16]] },
      evolveStart: { wave: 'square', vol: 0.07, notes: [[392, 0.1], [523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.16], [1568, 0.2]] },
      fanfare: { wave: 'square', vol: 0.08, notes: [[523, 0.09], [523, 0.09], [523, 0.09], [659, 0.12], [523, 0.09], [784, 0.12], [1047, 0.26], [1319, 0.14], [1568, 0.4]] },
      graduate: { wave: 'square', vol: 0.08, notes: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.12], [784, 0.08], [1047, 0.1], [1319, 0.12], [1568, 0.16], [2093, 0.4]] },
      error: { wave: 'square', vol: 0.06, notes: [[220, 0.12], [165, 0.16]] }
    };

    function play(name, delay) {
      var d = DEFS[name];
      if (!d) return;
      var t = delay || 0;
      for (var i = 0; i < d.notes.length; i++) {
        var n = d.notes[i];
        tone(n[0], t, n[1] * 0.92, d.wave, d.vol, n[2]);
        t += n[1];
      }
    }

    return {
      unlock: function () { ac(); },
      play: play
    };
  })();

  /* ---------- 6. 공통 UI ---------- */
  function toast(msg) {
    var el = byId('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2600);
  }

  function showScreen(name) {
    var map = { title: 'screen-title', egg: 'screen-egg', care: 'screen-care' };
    Object.keys(map).forEach(function (k) {
      var el = byId(map[k]);
      if (el) el.classList.toggle('is-active', k === name);
    });
  }

  function openModal(id) { byId(id).hidden = false; }
  function closeModal(id) { byId(id).hidden = true; }

  /* ---------- 7. 포켓몬 헬퍼 ---------- */
  function speciesAt(pet) {
    if (!pet || pet.stage <= 0 || !pet.lineId || !LINES[pet.lineId]) return null;
    var line = LINES[pet.lineId];
    return { dexId: line.dex[pet.stage - 1], name: line.stages[pet.stage - 1] };
  }

  function stageChipText(pet) {
    if (pet.stage <= 0) return '🥚 알';
    var sp = speciesAt(pet);
    var label = pet.stage === 3 ? '최종' : pet.stage + '단계';
    return label + ' · ' + (sp ? sp.name : '???');
  }

  function eggName(pet) {
    return EGGS[pet.eggType] ? EGGS[pet.eggType].name : '알';
  }

  function petVisualHtml(pet) {
    if (pet.stage <= 0) return eggSvg(pet.eggType);
    var sp = speciesAt(pet);
    return '<img class="pet-sprite" id="pet-sprite" alt="' + escapeAttr(sp.name) +
      '" draggable="false" src="assets/sprites/' + sp.dexId + '.gif">';
  }

  function greetLine(pet) {
    if (pet.stage <= 0) {
      return pick(['두근두근! 언제 깨어날까?', '알을 쓰담쓰담 돌봐 주면 부화해!', '안녕! 내 이름은 ' + pet.name + '!']);
    }
    if (pet.stage === 1) return pick([pet.name + '야, 오늘도 잘 부탁해!', '배고파~ 우유 주세요!', '같이 놀자!']);
    if (pet.stage === 2) return pick([pet.name + ', 많이 컸구나!', '기술 연습 할 시간이야!', '오늘도 힘이 넘쳐!']);
    if (pet.hearts >= MAX_HEARTS) return pet.name + ', 정말 멋진 포켓몬이 됐어!';
    return pick(['최강의 ' + pet.name + ' 등장!', '다 컸어요! 그래도 안아주면 좋아!', '함께 놀자, ' + pet.name + '!']);
  }

  /* ---------- 8. 타이틀 화면 ---------- */
  function renderTitle() {
    var cur = state.current;
    var startBtn = byId('btn-start');
    var newBtn = byId('btn-title-new');
    var saveLine = byId('title-save');

    if (cur) {
      startBtn.textContent = '▶ 이어하기';
      newBtn.hidden = false;
      newBtn.textContent = '🥚 새 알 받기';
      var info = cur.name;
      if (cur.stage <= 0) info += ' (' + eggName(cur) + ')';
      else {
        var sp = speciesAt(cur);
        info += ' (' + stageChipText(cur) + ')';
        if (sp && sp.name) info = cur.name + ' · ' + stageChipText(cur);
      }
      saveLine.textContent = '지금 키우는 친구: ' + info +
        (state.box.length ? ' · 📦 보관함 ' + state.box.length + '마리' : '');
    } else if (state.box.length) {
      startBtn.textContent = '▶ Start';
      newBtn.hidden = true;
      saveLine.textContent = '📦 보관함에 포켓몬 ' + state.box.length + '마리가 기다려요! 새 알을 골라 시작해 보세요.';
    } else {
      startBtn.textContent = '▶ Start';
      newBtn.hidden = true;
      saveLine.textContent = '알을 골라 첫 포켓몬을 키워 보세요!';
    }
    byId('title-box-count').textContent = String(state.box.length);
    updateSoundButtons();
  }

  /* ---------- 9. 알 고르기 & 이름 짓기 ---------- */
  function openEggScreen() {
    if (isEvolving) return;
    if (!EGGS[selectedEggId]) selectedEggId = EGG_ORDER[0];
    showScreen('egg');
    byId('input-name').value = '';
    lastAutoName = '';
    renderEggScreen(true);
  }

  function renderEggScreen(resetName) {
    var grid = byId('egg-grid');
    grid.innerHTML = '';

    for (var i = 0; i < EGG_ORDER.length; i++) {
      (function (eid) {
        var e = EGGS[eid];
        var isSel = eid === selectedEggId;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'egg-card' + (isSel ? ' is-selected' : '');
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', isSel ? 'true' : 'false');
        btn.setAttribute('aria-label', e.name + ' 고르기');
        btn.setAttribute('data-egg', eid);
        btn.innerHTML =
          '<span class="egg-card__art">' + eggSvg(eid) + '</span>' +
          '<span class="egg-card__name">' + e.emoji + ' ' + e.name + '</span>';
        btn.addEventListener('click', function () {
          if (selectedEggId === eid) return;
          selectedEggId = eid;
          Sound.play('pop');
          renderEggScreen(false);
        });
        grid.appendChild(btn);
      })(EGG_ORDER[i]);
    }

    var curEgg = EGGS[selectedEggId];
    byId('egg-preview-art').innerHTML = eggSvg(selectedEggId);
    byId('egg-preview-name').textContent = curEgg.emoji + ' ' + curEgg.name;
    byId('egg-preview-desc').textContent = curEgg.desc;

    var chips = byId('name-chips');
    chips.innerHTML = '';
    curEgg.names.slice(0, 4).forEach(function (nm) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'name-chip';
      b.textContent = nm;
      b.addEventListener('click', function () {
        byId('input-name').value = nm;
        Sound.play('click');
      });
      chips.appendChild(b);
    });

    renderEggFacts(curEgg);

    var input = byId('input-name');
    if (resetName || !input.value || input.value === lastAutoName) {
      input.value = curEgg.names[0];
      lastAutoName = curEgg.names[0];
    }

    var note = byId('egg-note');
    if (state.current) {
      note.hidden = false;
      note.textContent = '지금 키우는 ' + state.current.name +
        '은(는) 알을 시작할 때 📦 보관함에 안전하게 보관돼요.';
    } else {
      note.hidden = true;
      note.textContent = '';
    }
  }

  function renderEggFacts(curEgg) {
    var host = byId('egg-facts');
    if (!host) return;
    host.innerHTML = '';

    var title = document.createElement('p');
    title.className = 'egg-facts__title';
    title.textContent = '🥚 이 알에서 만날 수 있는 친구들';
    host.appendChild(title);

    var list = document.createElement('ul');
    list.className = 'egg-facts__list';
    var pool = curEgg.pool || [];
    var shown = pool.slice(0, 8);
    for (var i = 0; i < shown.length; i++) {
      var line = LINES[shown[i]];
      if (!line) continue;
      var li = document.createElement('li');
      li.className = 'egg-facts__item';
      li.innerHTML =
        '<img src="assets/sprites/' + line.dex[0] + '.gif" alt="" draggable="false">' +
        '<span>' + line.stages[0] + '</span>';
      list.appendChild(li);
    }
    host.appendChild(list);

    var more = document.createElement('p');
    more.className = 'egg-facts__more';
    if (curEgg.id === 'mystery') {
      more.textContent = '총 ' + pool.length + '가지 진화 계열 중에서 무작위로 부화해요! 어떤 친구가 나올까요? 두근두근!';
    } else if (pool.length > shown.length) {
      more.textContent = '외 ' + (pool.length - shown.length) + '가지! 알을 깨우면 누가 나올지 알 수 있어요.';
    } else {
      more.textContent = '무엇이 나올지 알을 깨우면 알 수 있어요!';
    }
    host.appendChild(more);
  }

  function startNewEgg(eggType, name) {
    var prevName = null;
    if (state.current) {
      prevName = state.current.name;
      state.current.storedAt = Date.now();
      state.box.unshift(state.current);
    }
    var now = Date.now();
    state.current = {
      uid: uid(),
      eggType: eggType,
      name: name,
      lineId: null,
      stage: 0,
      hearts: 0,
      cares: 0,
      careLog: [],
      history: [],
      createdAt: now,
      hatchedAt: null,
      storedAt: null,
      graduated: false
    };
    saveState();
    Sound.play('pop');
    showScreen('care');
    renderCare(false);
    setSpeech('두근두근! 새 알이 도착했어요. 잘 돌봐주세요!', true);
    if (prevName) toast('📦 ' + prevName + '은(는) 보관함에 안전하게 모셔 뒀어요!');
  }

  /* ---------- 10. 메인 케어 화면 ---------- */
  function setSpeech(text, pop) {
    var bubble = byId('speech');
    byId('speech-text').textContent = text;
    if (pop) {
      bubble.classList.remove('is-pop');
      void bubble.offsetWidth;
      bubble.classList.add('is-pop');
    }
  }

  function renderPetVisual() {
    var cur = state.current;
    var vis = byId('pet-visual');
    vis.innerHTML = petVisualHtml(cur);
    var img = vis.querySelector('img.pet-sprite');
    if (img) {
      img.addEventListener('error', function () {
        img.style.opacity = '0.15';
        img.alt = '스프라이트를 불러오지 못했어요';
      });
    }
  }

  function renderHearts(popIndex) {
    var wrap = byId('hearts');
    wrap.innerHTML = '';
    var cur = state.current;
    var n = cur ? cur.hearts : 0;
    for (var i = 0; i < MAX_HEARTS; i++) {
      var s = document.createElement('span');
      var full = i < n;
      s.className = 'heart' + (full ? ' is-full' : '') + (i === popIndex ? ' is-pop' : '');
      s.textContent = full ? '♥' : '♡';
      wrap.appendChild(s);
    }
    wrap.setAttribute('aria-label', '하트 ' + n + ' / ' + MAX_HEARTS);
  }

  function renderCareButtons() {
    var cur = state.current;
    var list = CARE[cur.stage] || CARE[0];
    var grid = byId('care-grid');
    grid.innerHTML = '';
    for (var i = 0; i < list.length; i++) {
      (function (c) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'care-btn';
        b.setAttribute('data-care', c.id);
        b.setAttribute('aria-label', c.label);
        b.innerHTML =
          '<span class="care-btn__emoji">' + c.emoji + '</span>' +
          '<span class="care-btn__label">' + c.label + '</span>';
        b.addEventListener('click', function () { doCare(c); });
        grid.appendChild(b);
      })(list[i]);
    }
  }

  function lockCare(locked) {
    var btns = document.querySelectorAll('#care-grid .care-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-locked', !!locked);
      btns[i].disabled = !!locked;
    }
    byId('btn-store').disabled = !!locked;
    byId('btn-new-egg-2').disabled = !!locked;
  }

  function renderMeta() {
    var cur = state.current;
    var meta = byId('pet-meta');
    if (cur.stage <= 0) {
      meta.textContent = '🥚 ' + eggName(cur) + ' · 케어 ' + cur.cares + '번 · 하트 ' +
        cur.hearts + '/' + MAX_HEARTS + ' — 가득 채우면 부화!';
    } else if (cur.stage === 3 && cur.hearts >= MAX_HEARTS) {
      meta.textContent = '🎓 다 컸어요! ' + speciesAt(cur).name + ' · 케어 ' + cur.cares + '번';
    } else {
      meta.textContent = speciesAt(cur).name + ' · 케어 ' + cur.cares + '번 · 하트 ' +
        cur.hearts + '/' + MAX_HEARTS;
    }
  }

  function renderCare(greet) {
    var cur = state.current;
    if (!cur) {
      showScreen('title');
      renderTitle();
      return;
    }
    byId('pet-name').textContent = cur.name;
    byId('stage-chip').textContent = stageChipText(cur);
    byId('box-count').textContent = String(state.box.length);
    renderPetVisual();
    renderHearts(-1);
    renderCareButtons();
    renderMeta();
    updateSoundButtons();
    if (greet) setSpeech(greetLine(cur), true);
  }

  function playAnim(anim) {
    var holder = byId('pet-holder');
    for (var i = 0; i < ANIM_CLASSES.length; i++) holder.classList.remove(ANIM_CLASSES[i]);
    void holder.offsetWidth;
    holder.classList.add(anim);
    clearTimeout(playAnimTimer);
    playAnimTimer = setTimeout(function () { holder.classList.remove(anim); }, 1000);
  }

  function spawnFx(emojis, count) {
    var layer = byId('fx-layer');
    if (!layer) return;
    var n = count || 6;
    for (var i = 0; i < n; i++) {
      (function (idx) {
        var s = document.createElement('span');
        s.className = 'fx';
        s.textContent = pick(emojis);
        s.style.left = (18 + Math.random() * 64) + '%';
        s.style.bottom = (24 + Math.random() * 26) + '%';
        s.style.setProperty('--dx', Math.round(Math.random() * 90 - 45) + 'px');
        s.style.setProperty('--dy', Math.round(90 + Math.random() * 90) + 'px');
        s.style.setProperty('--rot', Math.round(Math.random() * 50 - 25) + 'deg');
        s.style.animationDelay = (idx * 45) + 'ms';
        layer.appendChild(s);
        setTimeout(function () {
          if (s.parentNode) s.parentNode.removeChild(s);
        }, 1700);
      })(i);
    }
  }

  /* ---------- 11. 케어 동작 & 진화 ---------- */
  function doCare(care) {
    if (isEvolving) return;
    var cur = state.current;
    if (!cur) return;

    var wasFull = cur.hearts >= MAX_HEARTS;
    var gained = !wasFull;
    if (gained) cur.hearts += 1;
    cur.cares += 1;
    cur.careLog.push({ id: care.id, at: Date.now() });
    if (cur.careLog.length > 200) cur.careLog = cur.careLog.slice(-200);
    state.stats.cared += 1;
    saveState();

    Sound.play(care.sound);
    if (gained) Sound.play('heart', 0.16);
    playAnim(care.anim);
    spawnFx(care.fx, 6);

    var line = pick(care.lines).split('{name}').join(cur.name);
    setSpeech(line, true);

    renderHearts(gained ? cur.hearts - 1 : -1);
    renderMeta();

    if (cur.hearts >= MAX_HEARTS) {
      if (cur.stage < 3) {
        if (gained) {
          isEvolving = true;
          lockCare(true);
          setTimeout(function () { beginEvolution(); }, 760);
        }
      } else if (!cur.graduated) {
        isEvolving = true;
        lockCare(true);
        setTimeout(function () { beginGraduation(); }, 760);
      }
    }
  }

  function beginEvolution() {
    var cur = state.current;
    if (!cur || cur.stage >= 3) {
      isEvolving = false;
      lockCare(false);
      return;
    }
    var prevStage = cur.stage;
    var newStage = prevStage + 1;
    var oldHtml = petVisualHtml(cur);
    var oldName = prevStage <= 0 ? eggName(cur) : speciesAt(cur).name;
    var now = Date.now();

    if (newStage === 1) {
      var pool = (EGGS[cur.eggType] && EGGS[cur.eggType].pool) ? EGGS[cur.eggType].pool : Object.keys(LINES);
      cur.lineId = pick(pool);
      cur.hatchedAt = now;
      state.stats.hatched += 1;
    }
    cur.stage = newStage;
    cur.hearts = 0;
    var sp = speciesAt(cur);
    cur.history.push({ stage: newStage, speciesId: sp.dexId, speciesName: sp.name, at: now });
    if (cur.history.length > 20) cur.history = cur.history.slice(-20);
    saveState();

    var newHtml = petVisualHtml(cur);
    var opts;
    if (newStage === 1) {
      opts = {
        oldHtml: oldHtml,
        newHtml: newHtml,
        kicker: '어라...? 알이 반짝반짝!',
        title: '🎉 부화했어요!',
        sub: '알에서 ' + sp.name + '가 태어났어요!\n이름: ' + cur.name,
        fanfareKey: 'fanfare',
        phaseMs: 1000
      };
    } else if (newStage === 2) {
      opts = {
        oldHtml: oldHtml,
        newHtml: newHtml,
        kicker: '어라...? 몸이 빛나고 있어!',
        title: '🎉 진화했어요!',
        sub: oldName + ' → ' + sp.name + ' 로 진화했어요!',
        fanfareKey: 'fanfare',
        phaseMs: 1000
      };
    } else {
      opts = {
        oldHtml: oldHtml,
        newHtml: newHtml,
        kicker: '어라...? 엄청난 빛이!',
        title: '🎉 최종 진화!',
        sub: oldName + ' → ' + sp.name + '!\n' + cur.name + ', 정말 대단해!',
        fanfareKey: 'graduate',
        phaseMs: 1000
      };
    }

    var finalName = sp.name;
    opts.onDone = function () {
      isEvolving = false;
      lockCare(false);
      renderCare(true);
      setSpeech(pick(['축하해, ' + cur.name + '!', '우와~ 멋지다, ' + finalName + '!', '한 뼘 더 컸어!']), true);
    };
    showEvolutionOverlay(opts);
  }

  function beginGraduation() {
    var cur = state.current;
    if (!cur) {
      isEvolving = false;
      lockCare(false);
      return;
    }
    cur.graduated = true;
    saveState();
    var sp = speciesAt(cur);
    Sound.play('graduate');
    showEvolutionOverlay({
      oldHtml: petVisualHtml(cur),
      newHtml: petVisualHtml(cur),
      kicker: '🎓 축하해요!',
      title: '🎉 다 컸어요!',
      sub: cur.name + ' (' + sp.name + '), 이제 최고의 친구가 됐어요!\n보관함에 소중히 모셔 두거나 계속 놀아 줘도 좋아요.',
      fanfareKey: null,
      phaseMs: 700,
      onDone: function () {
        isEvolving = false;
        lockCare(false);
        renderCare(true);
        setSpeech(cur.name + ', 함께해서 정말 행복했어! 💖', true);
      }
    });
  }

  function spawnConfetti() {
    var layer = byId('evo-confetti');
    layer.innerHTML = '';
    var emojis = ['✨', '⭐', '🎉', '💖', '🌟', '🎊'];
    for (var i = 0; i < 28; i++) {
      var s = document.createElement('span');
      s.textContent = pick(emojis);
      s.style.left = (Math.random() * 100) + '%';
      s.style.animationDuration = (1.9 + Math.random() * 1.8) + 's';
      s.style.animationDelay = (Math.random() * 0.8) + 's';
      s.style.fontSize = (18 + Math.random() * 18) + 'px';
      layer.appendChild(s);
    }
  }

  function showEvolutionOverlay(opts) {
    var overlay = byId('evo-overlay');
    var visual = byId('evo-visual');
    var kicker = byId('evo-kicker');
    var title = byId('evo-title');
    var sub = byId('evo-sub');
    var ok = byId('evo-ok');
    var confetti = byId('evo-confetti');

    evoState = opts;
    overlay.hidden = false;
    overlay.classList.remove('is-phase2');
    overlay.classList.add('is-phase1');
    kicker.textContent = opts.kicker || '어라...?';
    title.textContent = '';
    sub.textContent = '';
    ok.hidden = true;
    confetti.innerHTML = '';
    visual.innerHTML = opts.oldHtml;
    Sound.play('evolveStart');

    setTimeout(function () {
      if (!evoState || evoState !== opts) return;
      overlay.classList.remove('is-phase1');
      overlay.classList.add('is-phase2');
      visual.innerHTML = opts.newHtml;
      kicker.textContent = '✨ 짜잔! ✨';
      title.textContent = opts.title || '';
      sub.textContent = opts.sub || '';
      ok.hidden = false;
      if (opts.fanfareKey) Sound.play(opts.fanfareKey);
      spawnConfetti();
    }, opts.phaseMs || 1000);
  }

  function finishEvolutionOverlay() {
    var overlay = byId('evo-overlay');
    if (overlay.hidden) return;
    overlay.hidden = true;
    overlay.classList.remove('is-phase1', 'is-phase2');
    byId('evo-confetti').innerHTML = '';
    byId('evo-visual').innerHTML = '';
    var done = evoState && evoState.onDone;
    evoState = null;
    if (done) done();
    Sound.play('click');
  }

  /* ---------- 12. 보관함 ---------- */
  function openBox() {
    if (isEvolving) return;
    Sound.play('click');
    renderBox();
    openModal('modal-box');
  }

  function makeStep(text, isNow) {
    var s = document.createElement('span');
    s.className = 'box-card__step' + (isNow ? ' is-now' : '');
    s.textContent = text;
    return s;
  }
  function makeArrow() {
    var a = document.createElement('span');
    a.className = 'box-card__arrow';
    a.textContent = '→';
    return a;
  }

  function buildBoxCard(pet) {
    var card = document.createElement('article');
    card.className = 'box-card';
    card.setAttribute('data-uid', pet.uid);

    var top = document.createElement('div');
    top.className = 'box-card__top';

    var art = document.createElement('div');
    art.className = 'box-card__art';
    if (pet.stage <= 0) {
      art.innerHTML = eggSvg(pet.eggType);
    } else {
      var sp = speciesAt(pet);
      var img = document.createElement('img');
      img.src = 'assets/sprites/' + sp.dexId + '.gif';
      img.alt = sp.name;
      img.draggable = false;
      art.appendChild(img);
    }

    var names = document.createElement('div');
    names.className = 'box-card__names';
    var nm = document.createElement('p');
    nm.className = 'box-card__name';
    nm.textContent = pet.name;
    var st = document.createElement('div');
    st.className = 'box-card__stage';
    st.textContent = stageChipText(pet);
    names.appendChild(nm);
    names.appendChild(st);
    top.appendChild(art);
    top.appendChild(names);
    card.appendChild(top);

    var line = document.createElement('p');
    line.className = 'box-card__line';
    if (pet.stage <= 0) {
      line.textContent = eggName(pet) + ' · 아직 부화 전!';
    } else {
      var fullLine = LINES[pet.lineId];
      if (fullLine) line.textContent = fullLine.label + ' (' + fullLine.stages.join(' → ') + ')';
      else line.textContent = speciesAt(pet).name;
    }
    card.appendChild(line);

    var path = document.createElement('div');
    path.className = 'box-card__path';
    if (pet.stage <= 0) {
      path.appendChild(makeStep('🥚 ' + eggName(pet), true));
    } else {
      path.appendChild(makeStep('🥚 알', false));
      var hist = pet.history || [];
      if (!hist.length) {
        path.appendChild(makeArrow());
        path.appendChild(makeStep(speciesAt(pet).name, true));
      } else {
        for (var i = 0; i < hist.length; i++) {
          path.appendChild(makeArrow());
          path.appendChild(makeStep(hist[i].speciesName, i === hist.length - 1));
        }
      }
    }
    card.appendChild(path);

    var meta = document.createElement('p');
    meta.className = 'box-card__meta';
    var bits = [];
    if (pet.hatchedAt) bits.push('🐣 부화 ' + fmtDate(pet.hatchedAt));
    else bits.push('🥚 받은 날 ' + fmtDate(pet.createdAt));
    if (pet.stage > 0) bits.push('♥ ' + pet.hearts + '/' + MAX_HEARTS);
    bits.push('케어 ' + pet.cares + '번');
    meta.textContent = bits.join(' · ');
    card.appendChild(meta);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--small btn--primary box-card__btn';
    btn.textContent = state.current ? '🔄 꺼내서 놀기' : '▶ 꺼내서 놀기';
    btn.addEventListener('click', function () { takeFromBox(pet.uid); });
    card.appendChild(btn);

    return card;
  }

  function renderBox() {
    var grid = byId('box-grid');
    var empty = byId('box-empty');
    grid.innerHTML = '';
    var items = state.box || [];
    empty.hidden = items.length > 0;
    grid.hidden = items.length === 0;
    for (var i = 0; i < items.length; i++) {
      grid.appendChild(buildBoxCard(items[i]));
    }
  }

  function takeFromBox(uidValue) {
    if (isEvolving) return;
    var idx = -1;
    for (var i = 0; i < state.box.length; i++) {
      if (state.box[i].uid === uidValue) { idx = i; break; }
    }
    if (idx < 0) return;
    var pet = state.box.splice(idx, 1)[0];
    pet.storedAt = null;
    var swappedName = null;
    if (state.current) {
      state.current.storedAt = Date.now();
      swappedName = state.current.name;
      state.box.unshift(state.current);
    }
    state.current = pet;
    saveState();
    closeModal('modal-box');
    Sound.play('pop');
    showScreen('care');
    renderCare(true);
    setSpeech(pet.name + '야, 다시 만나서 반가워!', true);
    if (swappedName) toast('🔄 ' + swappedName + '은(는) 보관함에, ' + pet.name + '은(는) 밖으로!');
    else toast('📦 ' + pet.name + '을(를) 꺼냈어요!');
  }

  function storeCurrent() {
    if (isEvolving) return;
    var cur = state.current;
    if (!cur) return;
    cur.storedAt = Date.now();
    state.box.unshift(cur);
    state.current = null;
    saveState();
    Sound.play('pop');
    toast('📦 ' + cur.name + '을(를) 보관함에 넣었어요!');
    openEggScreen();
  }

  /* ---------- 13. 설정 · 백업 ---------- */
  function updateSoundButtons() {
    var muted = !!state.settings.muted;
    var icon = muted ? '🔇' : '🔊';
    var hudBtn = byId('btn-sound');
    if (hudBtn) hudBtn.textContent = icon;
    var titleBtn = byId('btn-title-sound');
    if (titleBtn) titleBtn.textContent = icon + ' 소리 ' + (muted ? '꺼짐' : '켜짐');
    var sw = byId('set-sound-state');
    if (sw) sw.classList.toggle('is-on', !muted);
    var row = byId('set-sound');
    if (row) row.setAttribute('aria-pressed', muted ? 'false' : 'true');
  }

  function toggleMute() {
    state.settings.muted = !state.settings.muted;
    saveState();
    updateSoundButtons();
    if (!state.settings.muted) Sound.play('pop');
    toast(state.settings.muted ? '🔇 효과음을 껐어요.' : '🔊 효과음을 켰어요.');
  }

  function renderSettings() {
    updateSoundButtons();
    var info = '저장 위치: 이 브라우저(localStorage) · 보관함 ' + state.box.length + '마리' +
      (state.current ? ' · 키우는 중 1마리' : '') + ' · 누적 케어 ' + state.stats.cared + '번';
    byId('set-info').textContent = info;
  }

  function openSettings() {
    if (isEvolving) return;
    Sound.play('click');
    renderSettings();
    openModal('modal-settings');
  }

  function exportBackup() {
    Sound.play('click');
    var payload = {
      format: BACKUP_FORMAT,
      app: 'poketamagotchi',
      version: SAVE_VERSION,
      exportedAt: new Date().toISOString(),
      state: state
    };
    try {
      var json = JSON.stringify(payload, null, 2);
      var blob = new Blob([json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var d = new Date();
      var fname = 'poketama-backup-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) +
        '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + '.json';
      var a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 600);
      toast('⬇️ 백업 파일을 내보냈어요: ' + fname);
    } catch (err) {
      toast('⚠️ 내보내기에 실패했어요.');
    }
  }

  function handleImportFile(ev) {
    var input = ev.target;
    var file = input.files && input.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = null;
      try { parsed = JSON.parse(String(reader.result)); } catch (err) { parsed = null; }
      var raw = parsed && parsed.state ? parsed.state : parsed;
      var st = sanitizeState(raw);
      if (!st) {
        Sound.play('error');
        toast('⚠️ 백업 파일을 읽을 수 없어요. 포켓 다마고치 백업 JSON인지 확인해 줘!');
        input.value = '';
        return;
      }
      var summary = '보관함 ' + st.box.length + '마리' +
        (st.current ? ' · 키우는 중: ' + st.current.name : '') +
        ' · 누적 케어 ' + st.stats.cared + '번';
      var okToApply = window.confirm('이 백업을 불러오면 지금 기록이 대신 적용돼요.\n\n[' + summary + ']\n\n계속할까요?');
      if (!okToApply) { input.value = ''; return; }
      state = st;
      saveState();
      input.value = '';
      closeModal('modal-settings');
      showScreen('title');
      renderTitle();
      updateSoundButtons();
      Sound.play('fanfare');
      toast('⬆️ 백업을 불러왔어요! ' + summary);
    };
    reader.onerror = function () {
      toast('⚠️ 파일을 읽지 못했어요.');
      input.value = '';
    };
    reader.readAsText(file);
  }

  function resetAll() {
    Sound.play('click');
    var okToReset = window.confirm('정말 모든 기록을 지울까요?\n키우던 포켓몬, 보관함, 설정이 전부 사라지고 되돌릴 수 없어요!');
    if (!okToReset) return;
    state = defaultState();
    saveState();
    selectedEggId = EGG_ORDER[0] || 'fire';
    closeModal('modal-settings');
    showScreen('title');
    renderTitle();
    updateSoundButtons();
    toast('🧹 모든 기록을 지웠어요.');
  }

  /* ---------- 14. 이벤트 연결 ---------- */
  function bindEvents() {
    /* 타이틀 */
    byId('btn-start').addEventListener('click', function () {
      Sound.unlock();
      Sound.play('click');
      if (state.current) {
        showScreen('care');
        renderCare(true);
      } else {
        openEggScreen();
      }
    });
    byId('btn-title-new').addEventListener('click', function () {
      Sound.play('click');
      openEggScreen();
    });
    byId('btn-title-box').addEventListener('click', openBox);
    byId('btn-title-sound').addEventListener('click', toggleMute);
    byId('btn-title-settings').addEventListener('click', openSettings);

    /* 알 화면 */
    byId('btn-egg-back').addEventListener('click', function () {
      Sound.play('click');
      if (state.current) {
        showScreen('care');
        renderCare(true);
      } else {
        showScreen('title');
        renderTitle();
      }
    });
    byId('btn-name-dice').addEventListener('click', function () {
      var names = (EGGS[selectedEggId] && EGGS[selectedEggId].names) || [];
      if (!names.length) return;
      var input = byId('input-name');
      var curVal = (input.value || '').trim();
      var pool = names.filter(function (n) { return n !== curVal; });
      var choice = pick(pool.length ? pool : names);
      input.value = choice;
      lastAutoName = choice;
      Sound.play('pop');
    });
    byId('btn-egg-start').addEventListener('click', function () {
      var input = byId('input-name');
      var nm = (input.value || '').trim().slice(0, 10);
      if (!nm) nm = EGGS[selectedEggId].names[0];
      Sound.unlock();
      startNewEgg(selectedEggId, nm);
    });
    byId('input-name').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        byId('btn-egg-start').click();
      }
    });

    /* 케어 화면 HUD */
    byId('btn-box').addEventListener('click', openBox);
    byId('btn-new-egg').addEventListener('click', function () {
      Sound.play('click');
      openEggScreen();
    });
    byId('btn-sound').addEventListener('click', toggleMute);
    byId('btn-settings').addEventListener('click', openSettings);

    /* 케어 화면 하단 */
    byId('btn-store').addEventListener('click', storeCurrent);
    byId('btn-new-egg-2').addEventListener('click', function () {
      Sound.play('click');
      openEggScreen();
    });

    /* 진화 오버레이 */
    byId('evo-ok').addEventListener('click', function (e) {
      e.stopPropagation();
      finishEvolutionOverlay();
    });
    byId('evo-overlay').addEventListener('click', function () {
      if (!byId('evo-ok').hidden) finishEvolutionOverlay();
    });

    /* 모달 닫기 */
    var closeBtns = document.querySelectorAll('[data-close]');
    for (var i = 0; i < closeBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          Sound.play('click');
          closeModal(btn.getAttribute('data-close'));
        });
      })(closeBtns[i]);
    }
    ['modal-box', 'modal-settings'].forEach(function (id) {
      byId(id).addEventListener('click', function (e) {
        if (e.target === byId(id)) closeModal(id);
      });
    });

    /* 설정 */
    byId('set-sound').addEventListener('click', toggleMute);
    byId('btn-export').addEventListener('click', exportBackup);
    byId('btn-import').addEventListener('click', function () {
      Sound.play('click');
      byId('file-import').click();
    });
    byId('file-import').addEventListener('change', handleImportFile);
    byId('btn-reset').addEventListener('click', resetAll);

    /* 키보드 */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!byId('evo-overlay').hidden) {
          if (!byId('evo-ok').hidden) finishEvolutionOverlay();
          return;
        }
        if (!byId('modal-box').hidden) closeModal('modal-box');
        else if (!byId('modal-settings').hidden) closeModal('modal-settings');
      }
    });

    /* 첫 터치에 오디오 잠금 해제 */
    document.addEventListener('pointerdown', function () { Sound.unlock(); }, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') saveState();
    });
  }

  /* ---------- 15. 시작 ---------- */
  function init() {
    var loaded = loadState();
    if (loaded) state = loaded;
    selectedEggId = EGG_ORDER[0] || 'fire';
    bindEvents();
    renderTitle();
    updateSoundButtons();
    showScreen('title');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

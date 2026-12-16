/* ==========================================================
   포켓 다마고치 · PokéTamagotchi  (v2)
   알 선택 → 부화 → 진화 → 보관함 → 새 알
   · 4가지 실시간 상태 게이지(포만감·행복도·청결도·체력) + 성장도(EXP/하트)
   · 시간 경과(온라인 1초 틱 / 오프라인 경과 일부 반영) + 돌발 이벤트
     (배고픔 · 응가 · 심심함 · 졸림/재우기 · 컨디션 저하/치료)
   · 상태·케어에 따른 표정 배지 · 말풍선 · 이펙트 · 전용 모션
   · 단계별 맞춤 메뉴 (알: 온기/닦기/노래/토닥 · 포켓몬: 밥/놀이(가위바위보)/씻기/훈련)
   · localStorage 'poketama.v1' 하위 호환 + JSON 백업/복원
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
  var SAVE_VERSION = 2;
  var EXP_MAX = 100;                 // 단계별 성장도 최대치
  var STAT_FLOOR = 5;                // 게이지 최저선
  var STAT_KEYS = ['fullness', 'happiness', 'clean', 'energy'];
  var STAT_DEF = {
    fullness: { icon: '🍚', label: '포만감', short: '포만', eggLabel: '온기', eggIcon: '☀️', low: 32 },
    happiness: { icon: '💗', label: '행복도', short: '행복', eggLabel: '기분', eggIcon: '🎵', low: 30 },
    clean: { icon: '🫧', label: '청결도', short: '청결', eggLabel: '청결', eggIcon: '🧽', low: 30 },
    energy: { icon: '⚡', label: '체력', short: '체력', eggLabel: '안정', eggIcon: '💛', low: 28 }
  };

  /* ---------- 1. 유틸 ---------- */
  function byId(id) { return document.getElementById(id); }

  function uid() {
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function clamp(n, lo, hi) {
    return n < lo ? lo : (n > hi ? hi : n);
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

  /* ---------- 2. 알 SVG (입체감 있는 점박이 알 + 금 가기 단계) ---------- */
  var EGG_ART = {
    grass: [
      '<ellipse cx="36" cy="48" rx="9" ry="12" transform="rotate(-18 36 48)" fill="url(#eggSpot)"/>',
      '<circle cx="80" cy="40" r="7.5" fill="url(#eggSpot)"/>',
      '<ellipse cx="75" cy="84" rx="13" ry="16" transform="rotate(14 75 84)" fill="url(#eggSpot)"/>',
      '<ellipse cx="33" cy="96" rx="10" ry="13" transform="rotate(-12 33 96)" fill="url(#eggSpot)"/>',
      '<circle cx="57" cy="115" r="7" fill="url(#eggSpot)"/>',
      '<circle cx="53" cy="58" r="5" fill="url(#eggSpot)"/>',
      '<ellipse cx="44" cy="56" rx="2.2" ry="3" fill="#fff7c2" fill-opacity=".85"/>',
      '<ellipse cx="71" cy="78" rx="3" ry="4" fill="#fff7c2" fill-opacity=".55"/>',
      '<path d="M32 51 C30 46 33 41 37 39" stroke="#eaffd8" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".8"/>'
    ].join(''),
    fire: [
      '<path d="M39 62 C29 52 33 37 45 29 C45 42 54 46 49 61 C45 69 41 67 39 62Z" fill="url(#eggSpot)"/>',
      '<circle cx="82" cy="42" r="8" fill="url(#eggSpot)"/>',
      '<ellipse cx="76" cy="86" rx="14" ry="17" transform="rotate(14 76 86)" fill="url(#eggSpot)"/>',
      '<path d="M31 106 C21 96 26 82 38 76 C38 88 46 91 41 104 C37 113 33 111 31 106Z" fill="url(#eggSpot)"/>',
      '<circle cx="58" cy="116" r="6.5" fill="url(#eggSpot)"/>',
      '<circle cx="54" cy="56" r="4.5" fill="url(#eggSpot)"/>',
      '<path d="M41 56 C36 50 39 41 45 37 C45 45 50 48 47 57 C45 62 42 61 41 56Z" fill="#ffe7a0" fill-opacity=".9"/>',
      '<circle cx="81" cy="40" r="2.6" fill="#ffe7a0" fill-opacity=".9"/>',
      '<ellipse cx="70" cy="80" rx="3.2" ry="4.2" fill="#fff2c4" fill-opacity=".55"/>'
    ].join(''),
    water: [
      '<path d="M36 40 C36 40 27 54 27 61 C27 67 31 71 36 71 C41 71 45 67 45 61 C45 54 36 40 36 40Z" fill="url(#eggSpot)"/>',
      '<circle cx="82" cy="42" r="8" fill="url(#eggSpot)"/>',
      '<ellipse cx="76" cy="88" rx="15" ry="12" transform="rotate(-12 76 88)" fill="url(#eggSpot)"/>',
      '<ellipse cx="34" cy="98" rx="10" ry="12" transform="rotate(10 34 98)" fill="url(#eggSpot)"/>',
      '<circle cx="58" cy="114" r="6.5" fill="url(#eggSpot)"/>',
      '<path d="M53 50 C53 50 48 58 48 62 C48 65 50 67 53 67 C56 67 58 65 58 62 C58 58 53 50 53 50Z" fill="url(#eggSpot)" opacity=".9"/>',
      '<ellipse cx="80" cy="40" rx="2.5" ry="3.2" fill="#e8f8ff" fill-opacity=".9"/>',
      '<path d="M64 99 q4 -4 8 0 t8 0" stroke="#e8f8ff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/>'
    ].join(''),
    electric: [
      '<path d="M76 31 L64 52 L73 52 L64 74 L84 46 L75 46 L84 31 Z" fill="url(#eggSpot)"/>',
      '<path d="M36 80 L28 98 L35 98 L30 114 L44 92 L37 92 L43 80 Z" fill="url(#eggSpot)"/>',
      '<circle cx="34" cy="42" r="6" fill="url(#eggSpot)"/>',
      '<circle cx="86" cy="94" r="7.5" fill="url(#eggSpot)"/>',
      '<ellipse cx="52" cy="112" rx="8" ry="6" fill="url(#eggSpot)"/>',
      '<circle cx="86" cy="28" r="3.2" fill="url(#eggSpot)"/>',
      '<circle cx="33" cy="40" r="1.8" fill="#fffbe0" opacity=".95"/>',
      '<path d="M76 31 L70 44 L74 44" stroke="#fffbe0" stroke-width="1.6" fill="none" opacity=".7"/>'
    ].join(''),
    dragon: [
      '<path d="M32 42 L40 30 L48 42 L40 54 Z" fill="url(#eggSpot)"/>',
      '<path d="M72 58 L83 43 L94 58 L83 73 Z" fill="url(#eggSpot)"/>',
      '<path d="M62 96 L74 78 L86 96 L74 114 Z" fill="url(#eggSpot)"/>',
      '<path d="M24 84 L33 71 L42 84 L33 97 Z" fill="url(#eggSpot)"/>',
      '<circle cx="57" cy="42" r="4.5" fill="url(#eggSpot)"/>',
      '<circle cx="52" cy="66" r="3.5" fill="url(#eggSpot)"/>',
      '<path d="M76 60 L83 49 L90 60 L83 70 Z" fill="#efe7ff" fill-opacity=".85"/>',
      '<path d="M67 95 L74 84 L81 95 L74 106 Z" fill="#efe7ff" fill-opacity=".75"/>'
    ].join(''),
    mystery: [
      '<ellipse cx="36" cy="48" rx="9" ry="12" transform="rotate(-18 36 48)" fill="#ff7aa8"/>',
      '<circle cx="80" cy="40" r="7.5" fill="#ffd23f"/>',
      '<ellipse cx="75" cy="84" rx="13" ry="16" transform="rotate(14 75 84)" fill="#5bc0ff"/>',
      '<ellipse cx="33" cy="96" rx="10" ry="13" transform="rotate(-12 33 96)" fill="#7fe08a"/>',
      '<circle cx="57" cy="115" r="7" fill="#b58cff"/>',
      '<circle cx="53" cy="58" r="5" fill="#ffd23f"/>',
      '<circle cx="81" cy="79" r="4" fill="#ffe9f3" fill-opacity=".9"/>',
      '<path d="M55 24 l3.2 6.5 6.5 3.2 -6.5 3.2 -3.2 6.5 -3.2 -6.5 -6.5 -3.2 6.5 -3.2 z" fill="#ffffff" fill-opacity=".95"/>'
    ].join('')
  };

  /* 알 SVG는 화면에 여러 개가 동시에 그려지므로, 그라디언트·클립 id를 인스턴스마다 고유하게 붙인다. */
  var eggSeq = 0;

  function eggSvg(type, crackLevel) {
    var e = EGGS[type] || EGGS.mystery;
    eggSeq += 1;
    var k = 'pt' + eggSeq;
    var idShell = 'eggShell-' + k;
    var idSpot = 'eggSpot-' + k;
    var idClip = 'eggClip-' + k;
    var idGloss = 'eggGloss-' + k;
    var idCrack = 'eggCrack-' + k;
    var art = (EGG_ART[e.id] || EGG_ART.mystery).split('url(#eggSpot)').join('url(#' + idSpot + ')');
    var lvl = crackLevel || 0;
    var cracks = '';
    if (lvl >= 1) {
      cracks +=
        '<path d="M60 15 L54 28 L61 38 L55 50 L62 62 L57 76" fill="none" stroke="url(#' + idCrack + ')" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M60 15 L54 28 L61 38 L55 50 L62 62 L57 76" fill="none" stroke="#ffffff" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" opacity=".55" transform="translate(-1.2 -0.8)"/>';
    }
    if (lvl >= 2) {
      cracks +=
        '<path d="M44 36 L52 44 L45 54 L51 64" fill="none" stroke="url(#' + idCrack + ')" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M78 46 L70 56 L77 64 L69 74 L75 84" fill="none" stroke="url(#' + idCrack + ')" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    if (lvl >= 3) {
      cracks +=
        '<path d="M40 88 L48 96 L42 106" fill="none" stroke="url(#' + idCrack + ')" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M79 94 L72 103 L78 112" fill="none" stroke="url(#' + idCrack + ')" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M54 28 L46 22 L48 14" fill="none" stroke="url(#' + idCrack + ')" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    var sparkles = lvl >= 3
      ? '<path d="M86 26 l2.6 5.2 5.2 2.6 -5.2 2.6 -2.6 5.2 -2.6 -5.2 -5.2 -2.6 5.2 -2.6 z" fill="#ffffff" opacity=".95"/>' +
        '<path d="M30 28 l1.8 3.6 3.6 1.8 -3.6 1.8 -1.8 3.6 -1.8 -3.6 -3.6 -1.8 3.6 -1.8 z" fill="#fff7c2" opacity=".9"/>'
      : (lvl >= 1 ? '<path d="M82 34 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z" fill="#ffffff" opacity=".85"/>' : '');

    return (
      '<svg class="egg-svg egg-svg--' + e.id + '" viewBox="0 0 120 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + escapeAttr(e.name) + '">' +
        '<defs>' +
          '<radialGradient id="' + idShell + '" cx="36%" cy="26%" r="80%">' +
            '<stop offset="0%" stop-color="#ffffff"/>' +
            '<stop offset="26%" stop-color="#fffdf4"/>' +
            '<stop offset="60%" stop-color="#f8f1da"/>' +
            '<stop offset="100%" stop-color="#d8cba2"/>' +
          '</radialGradient>' +
          '<linearGradient id="' + idSpot + '" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="' + e.c1 + '"/><stop offset="100%" stop-color="' + e.c2 + '"/>' +
          '</linearGradient>' +
          '<linearGradient id="' + idGloss + '" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#ffffff" stop-opacity=".9"/>' +
            '<stop offset="50%" stop-color="#ffffff" stop-opacity=".22"/>' +
            '<stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>' +
          '</linearGradient>' +
          '<linearGradient id="' + idCrack + '" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#3c4654"/><stop offset="55%" stop-color="#2a3345"/><stop offset="100%" stop-color="#5c6a82"/>' +
          '</linearGradient>' +
          '<clipPath id="' + idClip + '"><path d="M60 12C38 12 20 48 20 82c0 28 17 46 40 46s40-18 40-46C100 48 82 12 60 12Z"/></clipPath>' +
        '</defs>' +
        '<ellipse cx="60" cy="131" rx="34" ry="6.5" fill="#000" fill-opacity="0.10"/>' +
        '<ellipse cx="60" cy="130" rx="23" ry="4.2" fill="#000" fill-opacity="0.12"/>' +
        '<g clip-path="url(#' + idClip + ')">' +
          '<path d="M60 12C38 12 20 48 20 82c0 28 17 46 40 46s40-18 40-46C100 48 82 12 60 12Z" fill="url(#' + idShell + ')"/>' +
          art +
          /* 아래쪽·오른쪽 입체 음영 */
          '<path d="M20 84c5 26 21 44 40 44s35-18 40-44c-7 19-21 32-40 32s-33-13-40-32Z" fill="#b7a678" fill-opacity=".34"/>' +
          '<ellipse cx="93" cy="86" rx="20" ry="34" fill="#a3926a" fill-opacity=".16"/>' +
          /* 윗면 광택·하이라이트 */
          '<ellipse cx="43" cy="42" rx="15" ry="24" transform="rotate(-24 43 42)" fill="url(#' + idGloss + ')" opacity=".85"/>' +
          '<ellipse cx="39" cy="29" rx="4.2" ry="8" transform="rotate(-24 39 29)" fill="#ffffff" fill-opacity=".92"/>' +
          '<path d="M29 76 C27 60 32 44 43 33" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".5"/>' +
          '<path d="M27 80 C27 54 40 25 59 15" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity=".55"/>' +
          /* 금 가기 */
          cracks +
          sparkles +
        '</g>' +
        '<path d="M60 12C38 12 20 48 20 82c0 28 17 46 40 46s40-18 40-46C100 48 82 12 60 12Z" fill="none" stroke="#3c4654" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M27 86 C29 102 42 118 60 124" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".35"/>' +
      '</svg>'
    );
  }

  /* ---------- 3. 단계별 맞춤 케어 메뉴 ---------- */
  var CARE = {
    0: [
      { id: 'warm', kind: 'egg', stat: 'fullness', label: '온기 주기', emoji: '☀️', anim: 'anim-warm', sound: 'warm', fx: ['🔥', '☀️', '💛'], exp: 17,
        lines: ['따끈따끈~ 알이 포근해졌어!', '후~ 따뜻한 기운이 스며들어!', '알이 살짝 흔들렸어! 기분 좋은가 봐~'],
        fullLines: ['이미 따뜻해~ 다른 것도 해 줄래?'] },
      { id: 'wipe', kind: 'egg', stat: 'clean', label: '닦아주기', emoji: '🧽', anim: 'anim-wiggle', sound: 'wipe', fx: ['✨', '🫧', '✨'], exp: 15,
        lines: ['뽀득뽀득! 껍질이 반짝반짝해졌어!', '문질문질~ 기분이 좋아 보여!', '이야, 알이 반들반들해졌네!'],
        fullLines: ['이미 반짝반짝 깨끗해!'] },
      { id: 'song', kind: 'egg', stat: 'happiness', label: '노래 들려주기', emoji: '🎵', anim: 'anim-song', sound: 'song', fx: ['🎵', '🎶', '✨'], exp: 16,
        lines: ['음~ 노래에 맞춰 알이 살랑살랑!', '랄랄라~ 알 속에서 콕콕 반응해!', '신나는 노래에 알이 흔들흔들!'],
        fullLines: ['노래는 이미 충분히 들려줬어~'] },
      { id: 'pat', kind: 'egg', stat: 'energy', label: '토닥이기', emoji: '🤚', anim: 'anim-pat', sound: 'pat', fx: ['💗', '✨', '💕'], exp: 15,
        lines: ['토닥토닥~ 알이 살랑살랑 움직여!', '잘 자란다, 우리 알~', '알이 살짝 기대어 오네?'],
        fullLines: ['알이 이미 안정되어 있어~'] }
    ],
    1: [
      { id: 'feed', kind: 'feed', label: '우유 주기', emoji: '🍼', anim: 'anim-feed', sound: 'feed', fx: ['🍼', '💧', '✨'],
        lines: ['꿀꺽꿀꺽! 우유가 맛있나 봐!', '냠냠~ 배가 불러서 기분 좋아!', '우유 한 모금에 힘이 솟아!'] },
      { id: 'play', kind: 'play', label: '놀아주기', emoji: '🧸', anim: 'anim-play', sound: 'play', fx: ['🧸', '⭐', '💫'], lines: [] },
      { id: 'bath', kind: 'bath', label: '씻기기', emoji: '🛁', anim: 'anim-bath', sound: 'bath', fx: ['🫧', '🛁', '✨'],
        lines: ['뽀글뽀글 거품 목욕! 깨끗해졌어!', '첨벙첨벙~ 물놀이가 즐거워!', '반짝반짝! 냄새도 좋아졌네~'] },
      { id: 'train', kind: 'train', label: '훈련하기', emoji: '🎯', anim: 'anim-train', sound: 'train', fx: ['⚡', '💥', '✨'],
        lines: ['한 번 더! 점점 능숙해지고 있어!', '집중! 멋진 자세야!', '훈련 성공! 한 뼘 더 강해졌어!'] }
    ],
    2: [
      { id: 'feed', kind: 'feed', label: '밥 주기', emoji: '🍎', anim: 'anim-feed', sound: 'feed', fx: ['🍎', '😋', '✨'],
        lines: ['냠냠! 냠냠! 맛있게 잘 먹어!', '한 그릇 뚝딱! 쑥쑥 자라라~', '든든해진 것 같아!'] },
      { id: 'play', kind: 'play', label: '놀아주기', emoji: '⚽', anim: 'anim-play', sound: 'play', fx: ['⚽', '💫', '⭐'], lines: [] },
      { id: 'bath', kind: 'bath', label: '목욕시키기', emoji: '🛁', anim: 'anim-bath', sound: 'bath', fx: ['🫧', '🛁', '✨'],
        lines: ['뽀글뽀글 거품 목욕! 깨끗해졌어!', '첨벙첨벙~ 물놀이가 즐거워!', '반짝반짝! 냄새도 좋아졌네~'] },
      { id: 'train', kind: 'train', label: '기술 연습', emoji: '⚡', anim: 'anim-train', sound: 'train', fx: ['⚡', '💥', '✨'],
        lines: ['필살기 연습 중! 멋진 자세야!', '앗차차~ 점점 능숙해지고 있어!', '기술이 한 뼘 더 강해졌어!'] }
    ],
    3: [
      { id: 'feed', kind: 'feed', label: '맛있는 밥', emoji: '🍖', anim: 'anim-feed', sound: 'feed', fx: ['🍖', '😋', '💛'],
        lines: ['냠냠~ 최고급 밥이다!', '으음~ 이 맛! 기분이 좋아!', '배불리 먹고 힘이 펄펄!'] },
      { id: 'play', kind: 'play', label: '함께 놀기', emoji: '🎮', anim: 'anim-play', sound: 'play', fx: ['🎮', '⭐', '💫'], lines: [] },
      { id: 'bath', kind: 'bath', label: '씻기기', emoji: '🛁', anim: 'anim-bath', sound: 'bath', fx: ['🫧', '🛁', '✨'],
        lines: ['뽀글뽀글 거품 목욕! 깨끗해졌어!', '첨벙첨벙~ 물놀이가 즐거워!', '반짝반짝! 냄새도 좋아졌네~'] },
      { id: 'train', kind: 'train', label: '필살기 연습', emoji: '💥', anim: 'anim-train', sound: 'train', fx: ['💥', '⚡', '🌟'],
        lines: ['쾅! 필살기가 완성됐어!', '우와~ 엄청난 기술이야!', '더 강해지고 싶은가 봐!'] }
    ]
  };

  var ANIM_CLASSES = [
    'anim-wiggle', 'anim-warm', 'anim-read', 'anim-pat', 'anim-feed',
    'anim-play', 'anim-song', 'anim-train', 'anim-bath', 'anim-hug', 'idle-walk'
  ];

  /* ---------- 4. 상태 & 저장 (v1 하위 호환 마이그레이션) ---------- */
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
  var lastActionAt = 0;
  var lastSpeechAt = 0;
  var animBusyUntil = 0;
  var moodTimer = null;
  var lastCrack = -1;
  var pendingPoopTimer = null;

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

  function sanitizeStats(rawStats, stage, legacyHearts) {
    var dflt = stage <= 0 ? 60 : 72;
    var out = {};
    var src = isObj(rawStats) ? rawStats : {};
    for (var i = 0; i < STAT_KEYS.length; i++) {
      var k = STAT_KEYS[i];
      var v = src[k];
      if (typeof v === 'number' && isFinite(v)) out[k] = clamp(Math.round(v), 0, 100);
      else out[k] = dflt;
    }
    /* 아주 옛날 저장(필드 없음)은 하트가 많을수록 컨디션이 좋았다고 보고 살짝 보정 */
    if (!isObj(rawStats) && legacyHearts > 0) {
      for (var j = 0; j < STAT_KEYS.length; j++) out[STAT_KEYS[j]] = clamp(out[STAT_KEYS[j]] + legacyHearts * 3, 0, 100);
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
    var legacyHearts = toInt(p.hearts, 0, 0, MAX_HEARTS);
    var exp = 0;
    if (typeof p.exp === 'number' && isFinite(p.exp)) exp = clamp(Math.round(p.exp), 0, EXP_MAX);
    else exp = legacyHearts * (EXP_MAX / MAX_HEARTS);
    var graduated = !!p.graduated;
    if (graduated) exp = EXP_MAX;
    var pet = {
      uid: typeof p.uid === 'string' && p.uid ? p.uid.slice(0, 40) : uid(),
      eggType: p.eggType,
      name: name,
      lineId: lineId,
      stage: stage,
      exp: exp,
      hearts: 0,
      cares: toInt(p.cares, 0, 0, 999999),
      careLog: sanitizeCareLog(p.careLog),
      history: sanitizeHistory(p.history),
      createdAt: typeof p.createdAt === 'number' && isFinite(p.createdAt) ? p.createdAt : Date.now(),
      hatchedAt: typeof p.hatchedAt === 'number' && isFinite(p.hatchedAt) ? p.hatchedAt : null,
      storedAt: typeof p.storedAt === 'number' && isFinite(p.storedAt) ? p.storedAt : null,
      graduated: graduated,
      stats: sanitizeStats(p.stats, stage, legacyHearts),
      asleep: stage > 0 && !!p.asleep,
      sick: stage > 0 && !!p.sick,
      poops: stage > 0 ? toInt(p.poops, 0, 0, 3) : 0,
      digest: stage > 0 ? toInt(p.digest, 0, 0, 9) : 0,
      trainCount: stage > 0 ? toInt(p.trainCount, 0, 0, 99999) : 0,
      lastTick: typeof p.lastTick === 'number' && isFinite(p.lastTick) ? p.lastTick : Date.now()
    };
    syncHearts(pet);
    return pet;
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
      sleep: { wave: 'triangle', vol: 0.08, notes: [[392, 0.18], [330, 0.18], [262, 0.28]] },
      wake: { wave: 'triangle', vol: 0.09, notes: [[523, 0.08], [659, 0.08], [784, 0.14]] },
      treat: { wave: 'triangle', vol: 0.1, notes: [[659, 0.08], [784, 0.08], [988, 0.14]] },
      call: { wave: 'square', vol: 0.05, notes: [[880, 0.06], [660, 0.1]] },
      poop: { wave: 'square', vol: 0.05, notes: [[196, 0.06], [165, 0.09]] },
      gameWin: { wave: 'square', vol: 0.07, notes: [[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.16]] },
      gameDraw: { wave: 'triangle', vol: 0.08, notes: [[523, 0.08], [523, 0.08], [392, 0.14]] },
      gameLose: { wave: 'triangle', vol: 0.08, notes: [[392, 0.1], [330, 0.16]] },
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

  function isCareActive() {
    var el = byId('screen-care');
    return !!el && el.classList.contains('is-active');
  }

  function isModalOpen() {
    var list = document.querySelectorAll('.modal');
    for (var i = 0; i < list.length; i++) {
      if (!list[i].hidden) return true;
    }
    var evo = byId('evo-overlay');
    return !!evo && !evo.hidden;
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
    if (pet.stage === 3) return pet.graduated ? '🎓 졸업' : '최종';
    return pet.stage + '단계';
  }

  function stageFullText(pet) {
    if (pet.stage <= 0) return '🥚 알';
    var sp = speciesAt(pet);
    var label = pet.stage === 3 ? (pet.graduated ? '🎓 최종 졸업' : '최종') : pet.stage + '단계';
    return label + ' · ' + (sp ? sp.name : '???');
  }

  function eggName(pet) {
    return EGGS[pet.eggType] ? EGGS[pet.eggType].name : '알';
  }

  function artworkSrc(dexId) { return 'assets/artwork/' + dexId + '.png'; }
  function spriteSrc(dexId) { return 'assets/sprites/' + dexId + '.gif'; }

  /* 고화질 아트워크 로드 실패 시 기존 gif 로 자동 폴백 */
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'IMG' || !t.getAttribute('data-fallback')) return;
    if (t.getAttribute('data-failed') !== '1') {
      t.setAttribute('data-failed', '1');
      t.src = t.getAttribute('data-fallback');
    } else {
      t.style.opacity = '0.15';
    }
  }, true);

  function petVisualHtml(pet, crackLvl) {
    if (pet.stage <= 0) return eggSvg(pet.eggType, crackLvl || 0);
    var sp = speciesAt(pet);
    if (!sp) return '';
    return '<img class="pet-sprite" id="pet-sprite" alt="' + escapeAttr(sp.name) +
      '" draggable="false" data-fallback="' + spriteSrc(sp.dexId) + '" src="' + artworkSrc(sp.dexId) + '">';
  }

  function crackLevel(pet) {
    if (!pet || pet.stage > 0) return 0;
    if (pet.exp >= 90) return 3;
    if (pet.exp >= 70) return 2;
    if (pet.exp >= 45) return 1;
    return 0;
  }

  function syncHearts(pet) {
    pet.hearts = clamp(Math.floor(pet.exp / (EXP_MAX / MAX_HEARTS)), 0, MAX_HEARTS);
  }

  function addExp(pet, n) {
    pet.exp = clamp(pet.exp + n, 0, EXP_MAX);
    syncHearts(pet);
  }

  function stageReq(pet) {
    if (pet.stage <= 0) return { th: 0, train: 0, trainLabel: '', keys: [] };
    /* 1→2: 충분한 돌봄(포만·행복·청결)과 훈련 2회 / 2→최종: 4가지 상태 55↑ + 기술 연습 3회 / 졸업: 4가지 60↑ */
    if (pet.stage === 1) return { th: 50, train: 2, trainLabel: '훈련', keys: ['fullness', 'happiness', 'clean'] };
    if (pet.stage === 2) return { th: 55, train: 3, trainLabel: '기술 연습', keys: STAT_KEYS.slice() };
    return { th: 60, train: 0, trainLabel: '기술 연습', keys: STAT_KEYS.slice() };
  }

  function reqMet(pet) {
    if (pet.stage <= 0) return true;
    var r = stageReq(pet);
    for (var i = 0; i < r.keys.length; i++) {
      if (pet.stats[r.keys[i]] < r.th) return false;
    }
    if ((pet.trainCount || 0) < r.train) return false;
    return true;
  }

  function canEvolve(pet) {
    if (!pet) return false;
    if (pet.stage >= 3 && pet.graduated) return false;
    return pet.exp >= EXP_MAX && reqMet(pet);
  }

  function flagsOf(pet) {
    if (!pet) return {};
    if (pet.stage <= 0) {
      return {
        hungry: pet.stats.fullness < 22,
        bored: pet.stats.happiness < 22,
        sleepy: false,
        dirty: pet.stats.clean < 22,
        sick: false,
        asleep: false
      };
    }
    return {
      hungry: pet.stats.fullness < 30,
      bored: pet.stats.happiness < 30,
      sleepy: pet.stats.energy < 28,
      dirty: pet.stats.clean < 30,
      sick: !!pet.sick,
      asleep: !!pet.asleep
    };
  }

  function greetLine(pet) {
    if (pet.stage <= 0) {
      return pick(['두근두근! 언제 깨어날까?', '알을 쓰담쓰담 돌봐 주면 부화해!', '안녕! 내 이름은 ' + pet.name + '!']);
    }
    if (pet.asleep) return '쿨쿨... 💤';
    if (pet.sick) return '앗~ 몸이 안 좋아... 💊 치료해 줘!';
    if (pet.stats.fullness < 30) return '배고파~ 밥 주세요! 🍚';
    if (pet.stats.clean < 30) return '으~ 냄새난다! 씻겨 줘! 🛁';
    if (pet.stats.energy < 28) return '하아암... 졸려 🥱';
    if (pet.stats.happiness < 30) return '심심해~ 같이 놀아 줘! 🧸';
    if (pet.stage === 3 && pet.graduated) return pet.name + ', 오늘도 함께해 줘서 고마워! 💖';
    if (pet.stats.fullness > 70 && pet.stats.happiness > 70) {
      return pick([pet.name + '야, 오늘 기분 최고야! ✨', '배부르고 신나! 놀아 줄래?']);
    }
    return pick([pet.name + '야, 오늘도 잘 부탁해!', '같이 놀자!', '쓰다듬어 주면 좋아~']);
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
      if (cur.stage <= 0) info += ' (' + eggName(cur) + ' · 부화 ' + Math.floor(cur.exp) + '%)';
      else info += ' (' + stageFullText(cur) + ')';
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
        '<img src="' + artworkSrc(line.dex[0]) + '" data-fallback="' + spriteSrc(line.dex[0]) + '" alt="" draggable="false" loading="lazy">' +
        '<span>' + line.stages[0] + '</span>';
      list.appendChild(li);
    }
    host.appendChild(list);

    var more = document.createElement('p');
    more.className = 'egg-facts__more';
    if (curEgg.id === 'mystery') {
      more.textContent = '총 ' + pool.length + '가지 진화 계열 중에서 무작위로 부화해요! 어떤 친구가 나올까요? 두근두근!';
    } else if (pool.length > shown.length) {
      more.textContent = '외 ' + (pool.length - shown.length) + '가지! 알을 깨우면 누가 나올지 알 수 없어요.';
    } else {
      more.textContent = '무엇이 나올지 알을 깨우면 알 수 있어요!';
    }
    host.appendChild(more);
  }

  function createNewPet(eggType, name) {
    var now = Date.now();
    var pet = {
      uid: uid(),
      eggType: eggType,
      name: name,
      lineId: null,
      stage: 0,
      exp: 0,
      hearts: 0,
      cares: 0,
      careLog: [],
      history: [],
      createdAt: now,
      hatchedAt: null,
      storedAt: null,
      graduated: false,
      stats: { fullness: 60, happiness: 60, clean: 60, energy: 60 },
      asleep: false,
      sick: false,
      poops: 0,
      digest: 0,
      trainCount: 0,
      lastTick: now
    };
    return pet;
  }

  function startNewEgg(eggType, name) {
    var prevName = null;
    if (state.current) {
      prevName = state.current.name;
      state.current.storedAt = Date.now();
      state.current.asleep = false;
      state.box.unshift(state.current);
    }
    state.current = createNewPet(eggType, name);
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
    lastSpeechAt = Date.now();
    if (pop) {
      bubble.classList.remove('is-pop');
      void bubble.offsetWidth;
      bubble.classList.add('is-pop');
    }
  }

  function renderPetVisual() {
    var cur = state.current;
    if (!cur) return;
    var vis = byId('pet-visual');
    vis.innerHTML = petVisualHtml(cur, crackLevel(cur));
    lastCrack = crackLevel(cur);
  }

  function renderHearts(popIndex) {
    var wrap = byId('hearts');
    var cur = state.current;
    var n = cur ? (cur.exp >= EXP_MAX ? MAX_HEARTS : clamp(Math.floor(cur.exp / (EXP_MAX / MAX_HEARTS)), 0, MAX_HEARTS)) : 0;
    if (!cur && wrap.children.length === MAX_HEARTS) return;
    wrap.innerHTML = '';
    for (var i = 0; i < MAX_HEARTS; i++) {
      var s = document.createElement('span');
      var full = i < n;
      s.className = 'heart' + (full ? ' is-full' : '') + (i === popIndex ? ' is-pop' : '');
      s.textContent = full ? '♥' : '♡';
      wrap.appendChild(s);
    }
    wrap.setAttribute('aria-label', '성장 하트 ' + n + ' / ' + MAX_HEARTS);
  }

  function renderStats() {
    var cur = state.current;
    var grid = byId('stats-grid');
    if (!cur) return;
    grid.innerHTML = '';
    var isEgg = cur.stage <= 0;
    for (var i = 0; i < STAT_KEYS.length; i++) {
      var k = STAT_KEYS[i];
      var def = STAT_DEF[k];
      var el = document.createElement('div');
      el.className = 'stat stat--' + k;
      el.setAttribute('data-stat', k);
      el.innerHTML =
        '<span class="stat__icon">' + (isEgg ? def.eggIcon : def.icon) + '</span>' +
        '<div class="stat__main">' +
          '<div class="stat__top"><span class="stat__label">' + (isEgg ? def.eggLabel : def.label) + '</span>' +
          '<span class="stat__val"></span></div>' +
          '<div class="stat__bar"><i class="stat__fill"></i><b class="stat__mark"></b></div>' +
        '</div>';
      grid.appendChild(el);
    }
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
    ['btn-store', 'btn-new-egg-2', 'btn-lamp', 'btn-treat'].forEach(function (id) {
      var el = byId(id);
      if (el) el.disabled = !!locked;
    });
  }

  function renderCare(greet) {
    var cur = state.current;
    if (!cur) {
      showScreen('title');
      renderTitle();
      return;
    }
    byId('pet-name').textContent = cur.name;
    renderPetVisual();
    renderHearts(-1);
    renderStats();
    renderCareButtons();
    updateSoundButtons();
    updateDynamic();
    if (greet) setSpeech(greetLine(cur), true);
    lastActionAt = Date.now();
  }

  function goalChip(ok, text) {
    return '<span class="goal-chip ' + (ok ? 'is-ok' : 'is-no') + '">' + (ok ? '✓ ' : '· ') + text + '</span>';
  }

  function updateGoalHint(cur) {
    var host = byId('goal-hint');
    if (!host) return;
    var parts = [];
    if (cur.stage <= 0) {
      parts.push('<span class="goal-text">🥚 부화까지</span>');
      parts.push(goalChip(cur.exp >= EXP_MAX, '성장도 ' + Math.floor(cur.exp) + '%'));
      parts.push('<span class="goal-chip is-ok">네 가지를 골고루 돌봐 주세요!</span>');
    } else if (cur.stage === 3 && cur.graduated) {
      parts.push('<span class="goal-text">🎓 다 컸어요! 계속 놀아 줘도 좋아요!</span>');
    } else {
      var r = stageReq(cur);
      var label = cur.stage === 3 ? '🎓 졸업 조건' : (cur.stage === 2 ? '✨ 최종 진화 조건' : '✨ 진화 조건');
      parts.push('<span class="goal-text">' + label + '</span>');
      parts.push(goalChip(cur.exp >= EXP_MAX, '성장 ' + Math.floor(cur.exp) + '%'));
      for (var i = 0; i < r.keys.length; i++) {
        var k = r.keys[i];
        var def = STAT_DEF[k];
        parts.push(goalChip(cur.stats[k] >= r.th, def.short + ' ' + r.th + '↑'));
      }
      if (r.train > 0) {
        parts.push(goalChip((cur.trainCount || 0) >= r.train, r.trainLabel + ' ' + Math.min(cur.trainCount || 0, r.train) + '/' + r.train));
      }
    }
    host.innerHTML = parts.join('');
  }

  function updateStatsUI(cur) {
    var grid = byId('stats-grid');
    var isEgg = cur.stage <= 0;
    var r = stageReq(cur);
    var graduated = cur.stage === 3 && cur.graduated;
    for (var i = 0; i < STAT_KEYS.length; i++) {
      var k = STAT_KEYS[i];
      var el = grid.querySelector('.stat[data-stat="' + k + '"]');
      if (!el) continue;
      var v = Math.round(cur.stats[k]);
      var fill = el.querySelector('.stat__fill');
      var val = el.querySelector('.stat__val');
      var mark = el.querySelector('.stat__mark');
      fill.style.width = v + '%';
      val.textContent = String(v);
      el.classList.toggle('is-low', v < STAT_DEF[k].low);
      var hasReq = !isEgg && !graduated && r.th > 0 && r.keys.indexOf(k) !== -1;
      if (hasReq) {
        mark.style.display = 'block';
        mark.style.left = r.th + '%';
      } else {
        mark.style.display = 'none';
      }
    }
  }

  function deriveMood(cur) {
    if (!cur || cur.stage <= 0) return '🥚';
    if (cur.asleep) return '😴';
    if (cur.sick) return '🤒';
    if (cur.stats.clean < 30) return '😖';
    if (cur.stats.fullness < 30) return '😢';
    if (cur.stats.energy < 26) return '🥱';
    if (cur.stats.happiness < 32) return '😐';
    if (cur.stats.fullness >= 70 && cur.stats.happiness >= 70 && cur.stats.clean >= 70 && cur.stats.energy >= 60) return '😊';
    return '🙂';
  }

  function updateMood(cur) {
    var badge = byId('mood-badge');
    if (!badge) return;
    var em = deriveMood(cur || state.current);
    if (badge.textContent !== em) badge.textContent = em;
  }

  function setMood(emoji, ms) {
    var badge = byId('mood-badge');
    if (!badge) return;
    badge.textContent = emoji;
    badge.classList.remove('is-pop');
    void badge.offsetWidth;
    badge.classList.add('is-pop');
    clearTimeout(moodTimer);
    moodTimer = setTimeout(function () {
      moodTimer = null;
      if (isCareActive()) updateMood(state.current);
    }, ms || 2200);
  }

  function renderPoops(cur) {
    var layer = byId('poop-layer');
    if (!layer) return;
    var n = cur.stage > 0 ? (cur.poops || 0) : 0;
    if (layer.getAttribute('data-n') === String(n)) return;
    layer.setAttribute('data-n', String(n));
    layer.innerHTML = '';
    for (var i = 0; i < n; i++) {
      var s = document.createElement('span');
      s.className = 'poop';
      s.textContent = '💩';
      layer.appendChild(s);
    }
  }

  function renderStink(cur) {
    var layer = byId('stink-layer');
    if (!layer) return;
    var show = cur.stage > 0 && cur.stats.clean < 30;
    if (layer.getAttribute('data-show') === String(show)) return;
    layer.setAttribute('data-show', String(show));
    layer.innerHTML = show
      ? '<span class="stink st1">〰</span><span class="stink st2">〰</span><span class="stink st3">〰</span>'
      : '';
  }

  function updateDynamic() {
    var cur = state.current;
    if (!cur) return;
    var isEgg = cur.stage <= 0;
    var flags = flagsOf(cur);

    byId('pet-name').textContent = cur.name;
    byId('stage-chip').textContent = stageChipText(cur);
    byId('box-count').textContent = String(state.box.length);

    renderHearts(-1);
    byId('exp-label').textContent = cur.graduated ? '🎓 졸업!' : ('성장 ' + Math.floor(cur.exp) + '%');

    updateStatsUI(cur);
    updateGoalHint(cur);

    var scr = byId('pet-screen');
    scr.classList.toggle('is-night', !!cur.asleep);
    scr.classList.toggle('is-sick', !isEgg && !!cur.sick);
    scr.classList.toggle('is-dirty', !isEgg && (cur.stats.clean < 30 || (cur.poops || 0) >= 2));
    scr.classList.toggle('is-hungry', flags.hungry);
    scr.classList.toggle('is-sleepy', !isEgg && flags.sleepy && !cur.asleep);
    scr.classList.toggle('is-bored', !isEgg && flags.bored);

    var lamp = byId('btn-lamp');
    lamp.hidden = isEgg;
    lamp.textContent = cur.asleep ? '☀️ 깨우기' : '🌙 재우기';
    lamp.setAttribute('aria-label', cur.asleep ? '깨우기' : '재우기');

    byId('btn-treat').hidden = !(!isEgg && cur.sick);

    var badge = byId('mood-badge');
    badge.hidden = isEgg;
    if (!moodTimer) updateMood(cur);

    renderPoops(cur);
    renderStink(cur);

    byId('care-grid').classList.toggle('is-sleeping', !!cur.asleep);

    var meta = byId('pet-meta');
    if (isEgg) {
      meta.textContent = '🥚 ' + eggName(cur) + ' · 돌봄 ' + cur.cares + '번 · 부화 ' + Math.floor(cur.exp) + '%';
    } else {
      var sp = speciesAt(cur);
      meta.textContent = (sp ? sp.name : '???') + ' · ' + stageChipText(cur) + ' · 돌봄 ' + cur.cares + '번';
    }
  }

  function playAnim(anim) {
    var holder = byId('pet-holder');
    for (var i = 0; i < ANIM_CLASSES.length; i++) holder.classList.remove(ANIM_CLASSES[i]);
    void holder.offsetWidth;
    holder.classList.add(anim);
    animBusyUntil = Date.now() + 1050;
    clearTimeout(playAnimTimer);
    playAnimTimer = setTimeout(function () { holder.classList.remove(anim); }, 1050);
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
        }, 1900);
      })(i);
    }
  }

  /* ---------- 11. 시간 경과 · 게임 로직 ---------- */
  function markCare(cur, id) {
    cur.cares += 1;
    cur.careLog.push({ id: id, at: Date.now() });
    if (cur.careLog.length > 200) cur.careLog = cur.careLog.slice(-200);
    state.stats.cared += 1;
  }

  function addPoop(pet) {
    if (!pet || pet.stage <= 0 || (pet.poops || 0) >= 3) return false;
    pet.poops = (pet.poops || 0) + 1;
    pet.stats.clean = clamp(pet.stats.clean - 8, 0, 100);
    return true;
  }

  function applyElapsed(pet, sec, offline) {
    if (!pet || !(sec > 0)) return;
    var maxSec = offline ? 6 * 3600 : 15;
    var capped = Math.min(sec, maxSec);
    var eff = capped * (offline ? 0.2 : 1);
    var eggFactor = pet.stage <= 0 ? 0.35 : 1;
    var decay = pet.asleep
      ? { fullness: 0.04, happiness: 0.02, clean: 0.02, energy: 0 }
      : {
        fullness: 0.22,
        happiness: 0.16 + (pet.sick ? 0.05 : 0),
        clean: 0.15 + 0.05 * (pet.poops || 0),
        energy: 0.14
      };
    for (var i = 0; i < STAT_KEYS.length; i++) {
      var k = STAT_KEYS[i];
      var curVal = pet.stats[k];
      /* 오프라인일 때는 25 밑으로는 떨어지지 않게 해서 돌아왔을 때 너무 망가지지 않게 한다 */
      var floor = offline ? Math.min(25, curVal) : STAT_FLOOR;
      if (k === 'energy' && pet.asleep) {
        pet.stats.energy = clamp(curVal + 1.8 * eff, 0, 100);
      } else {
        pet.stats[k] = clamp(curVal - decay[k] * eff * eggFactor, floor, 100);
      }
    }

    if (pet.stage > 0 && !pet.asleep) {
      if (!pet.sick && (pet.stats.clean <= 18 || pet.stats.fullness <= 10)) pet.sick = true;
      if (!offline && pet.poops < 3 && pet.stats.fullness > 55 && Math.random() < 0.012 * capped) {
        addPoop(pet);
      }
    }
    pet.lastTick = Date.now();
  }

  function handleFlagChanges(before, after) {
    if (!isCareActive() || isModalOpen() || isEvolving) return;
    var cur = state.current;
    if (!cur) return;
    if (after.sick && !before.sick) {
      setSpeech('앗~ 몸이 안 좋아... 💊 치료해 줘!', true);
      Sound.play('error');
    } else if (after.hungry && !before.hungry) {
      setSpeech(pick(['배고파아~ 밥 주세요! 🍚', '꼬르륵... 배에서 소리가 나!']), true);
      Sound.play('call');
    } else if (after.dirty && !before.dirty) {
      setSpeech(pick(['으~ 냄새난다! 씻겨 줘! 🛁', '몸이 찝찝해~ 씻고 싶어!']), true);
      Sound.play('call');
    } else if (after.sleepy && !before.sleepy) {
      setSpeech(pick(['하아암... 너무 졸려 🥱', '눈이 스르르... 🌙 재워 줄래?']), true);
      Sound.play('call');
    } else if (after.bored && !before.bored) {
      setSpeech(pick(['심심해~ 같이 놀아 줘! 🧸', '따분해~ 놀아 줄 사람 없나?']), true);
      Sound.play('call');
    }
  }

  function gameTick() {
    var cur = state.current;
    if (!cur) return;
    var now = Date.now();
    var dt = (now - (cur.lastTick || now)) / 1000;
    if (dt < 0.4) return;
    var before = flagsOf(cur);
    applyElapsed(cur, dt, dt > 20);
    var after = flagsOf(cur);
    handleFlagChanges(before, after);

    if (cur.asleep && cur.stats.energy >= 99.5) {
      cur.asleep = false;
      if (isCareActive()) {
        setSpeech('☀️ 잘 잤어! 기운이 펄펄~ 이제 놀자!', true);
        setMood('😊');
        Sound.play('wake');
      }
    } else if (cur.asleep && isCareActive() && Math.random() < 0.6) {
      spawnFx(['💤'], 1);
    }
    saveState();
    if (isCareActive()) {
      updateDynamic();
      maybeAutoEvolve();
    }
  }

  function idleChatter() {
    if (!isCareActive() || isModalOpen() || isEvolving) return;
    var cur = state.current;
    if (!cur || cur.asleep) return;
    var now = Date.now();
    if (now - lastActionAt < 3500 || now - lastSpeechAt < 5000) return;
    var line;
    if (cur.stage <= 0) {
      line = pick(['알이 살랑살랑~ 어서 돌봐 줘!', '두근두근... 금이 갈 것 같아!', '안녕! 나를 따뜻하게 해 줄래?']);
    } else if (cur.sick) {
      line = '몸이 안 좋아... 💊 치료해 줘!';
    } else if (cur.stats.fullness < 30) {
      line = '배고파~ 🍚 뭐 좀 먹여 줘!';
    } else if (cur.stats.clean < 30) {
      line = '으~ 냄새나! 씻겨 줘! 🛁';
    } else if (cur.stats.energy < 28) {
      line = '하아암... 졸려 🥱 재워 줘!';
    } else if (cur.stats.happiness < 30) {
      line = '심심해~ 같이 놀아 줘! 🧸';
    } else if (cur.stage === 3 && cur.graduated) {
      line = pick(['함께해 줘서 고마워, ' + cur.name + '!', '오늘도 즐거워! 💖']);
    } else if (cur.stats.fullness >= 70 && cur.stats.happiness >= 70 && cur.stats.clean >= 70 && cur.stats.energy >= 60) {
      line = pick(['오늘 기분 최고야! ✨', '너랑 있으면 즐거워!', '나는 행복한 ' + cur.name + '!']);
    } else if (cur.exp >= EXP_MAX && !reqMet(cur)) {
      line = '성장도는 가득! 상태 게이지를 채우면 진화할 수 있어! ⭐';
    } else {
      line = pick([cur.name + '는 심심해~ 놀아 줄래?', '뭐 하고 놀까?', '쓰다듬어 주면 좋아!']);
    }
    setSpeech(line, true);
  }

  function idleWalkMaybe() {
    if (!isCareActive() || isModalOpen() || isEvolving) return;
    var cur = state.current;
    if (!cur || cur.stage <= 0 || cur.asleep) return;
    if (Date.now() < animBusyUntil) return;
    if (Math.random() < 0.5) {
      var holder = byId('pet-holder');
      holder.classList.remove('idle-walk');
      void holder.offsetWidth;
      holder.classList.add('idle-walk');
      animBusyUntil = Date.now() + 2400;
      setTimeout(function () { holder.classList.remove('idle-walk'); }, 2400);
    }
  }

  /* ---------- 12. 케어 동작 ---------- */
  function doCare(care) {
    if (isEvolving || !care) return;
    var cur = state.current;
    if (!cur) return;
    if (isModalOpen()) return;
    if (cur.stage <= 0) {
      doEggCare(care, cur);
      return;
    }
    if (cur.asleep) {
      toast('쿨쿨~ 자는 중이야. ☀️ 깨우기를 눌러 줘!');
      Sound.play('error');
      return;
    }
    if (care.kind === 'feed') doFeed(cur, care);
    else if (care.kind === 'play') openGame();
    else if (care.kind === 'bath') doBath(cur, care);
    else if (care.kind === 'train') doTrain(cur, care);
  }

  function doEggCare(care, cur) {
    var prevCrack = crackLevel(cur);
    var val = cur.stats[care.stat];
    var isFull = val >= 95;
    var gain = isFull ? 6 : care.exp;
    cur.stats[care.stat] = clamp(val + 22, 0, 100);
    markCare(cur, care.id);
    addExp(cur, gain);
    Sound.play(care.sound);
    playAnim(care.anim);
    spawnFx(care.fx, 6);
    setSpeech(pick(isFull ? care.fullLines : care.lines), true);
    lastActionAt = Date.now();
    saveState();

    var cl = crackLevel(cur);
    if (cl !== prevCrack) {
      renderPetVisual();
      if (cl > prevCrack) {
        Sound.play('heart', 0.15);
        spawnFx(['✨', '💥'], 3);
        toast(cl >= 3 ? '💥 알에 금이 가득! 이제 곧 부화해!' : '🥚 알에 금이 갔어!');
      }
    }
    renderHearts(-1);
    updateDynamic();
    maybeAutoEvolve();
  }

  function doFeed(cur, care) {
    if (cur.stats.fullness >= 95) {
      cur.stats.happiness = clamp(cur.stats.happiness + 3, 0, 100);
      Sound.play('error');
      playAnim('anim-pat');
      setSpeech(pick(['배불러~ 더는 못 먹어!', '꺼억! 배가 빵빵해!', '이미 배가 불러!']), true);
      setMood('😋');
      lastActionAt = Date.now();
      saveState();
      updateDynamic();
      return;
    }
    cur.stats.fullness = clamp(cur.stats.fullness + 30, 0, 100);
    cur.stats.energy = clamp(cur.stats.energy + 4, 0, 100);
    cur.stats.happiness = clamp(cur.stats.happiness + 3, 0, 100);
    markCare(cur, care.id);
    addExp(cur, 10);
    cur.digest = (cur.digest || 0) + 1;
    var madePoop = false;
    if (cur.digest >= 2) {
      cur.digest = 0;
      madePoop = addPoop(cur);
    }
    Sound.play(care.sound);
    playAnim(care.anim);
    spawnFx(care.fx, 6);
    setSpeech(pick(care.lines).split('{name}').join(cur.name), true);
    setMood('😋');
    lastActionAt = Date.now();
    saveState();
    renderHearts(-1);
    updateDynamic();

    if (madePoop) {
      clearTimeout(pendingPoopTimer);
      pendingPoopTimer = setTimeout(function () {
        if (state.current === cur && !cur.asleep && isCareActive()) {
          Sound.play('poop');
          spawnFx(['💩', '💨'], 2);
          setSpeech('응가~ 🧹 씻겨 줄래?', true);
          updateDynamic();
        }
      }, 1100);
    }
    maybeAutoEvolve();
  }

  function doBath(cur, care) {
    if (cur.stats.clean >= 95 && (cur.poops || 0) === 0) {
      Sound.play('error');
      playAnim('anim-pat');
      setSpeech(pick(['이미 반짝반짝 깨끗해!', '더 씻을 필요 없어~ 깨끗해!']), true);
      lastActionAt = Date.now();
      saveState();
      updateDynamic();
      return;
    }
    var hadPoop = (cur.poops || 0) > 0;
    cur.stats.clean = clamp(cur.stats.clean + 45, 0, 100);
    cur.stats.happiness = clamp(cur.stats.happiness + 4, 0, 100);
    cur.poops = 0;
    cur.digest = 0;
    markCare(cur, care.id);
    addExp(cur, 10);
    Sound.play(care.sound);
    playAnim(care.anim);
    spawnFx(hadPoop ? ['🫧', '🧹', '✨'] : care.fx, 6);
    setSpeech(hadPoop
      ? pick(['응가 싹 치우고 뽀득뽀득! 깨끗해졌어!', '까꿍~ 반짝반짝 깨끗해졌다!'])
      : pick(care.lines).split('{name}').join(cur.name), true);
    setMood('😌');
    lastActionAt = Date.now();
    saveState();
    renderHearts(-1);
    updateDynamic();
    maybeAutoEvolve();
  }

  function doTrain(cur, care) {
    if (cur.stats.energy < 14) {
      Sound.play('error');
      setSpeech('너무 졸려서 연습이 안 돼~ 😴 재워 주면 기운이 날 거야!', true);
      setMood('🥱');
      lastActionAt = Date.now();
      updateDynamic();
      return;
    }
    cur.stats.energy = clamp(cur.stats.energy - 8, 0, 100);
    cur.stats.happiness = clamp(cur.stats.happiness + 4, 0, 100);
    cur.trainCount = (cur.trainCount || 0) + 1;
    markCare(cur, care.id);
    addExp(cur, 14);
    Sound.play(care.sound);
    playAnim(care.anim);
    spawnFx(care.fx, 6);
    setSpeech(pick(care.lines), true);
    setMood('😤');
    lastActionAt = Date.now();
    saveState();
    renderHearts(-1);
    updateDynamic();
    maybeAutoEvolve();
  }

  function doTreat() {
    if (isEvolving) return;
    var cur = state.current;
    if (!cur || !cur.sick) return;
    if (isModalOpen()) return;
    cur.sick = false;
    cur.stats.energy = clamp(cur.stats.energy + 18, 0, 100);
    cur.stats.happiness = clamp(cur.stats.happiness + 8, 0, 100);
    cur.stats.clean = clamp(cur.stats.clean + 8, 0, 100);
    markCare(cur, 'treat');
    addExp(cur, 4);
    Sound.play('treat');
    playAnim('anim-hug');
    spawnFx(['💊', '✨', '💛'], 6);
    setSpeech(pick(['💊 약을 먹고 금방 나았어!', '음~ 몸이 가벼워졌어! 고마워!']), true);
    setMood('😊');
    lastActionAt = Date.now();
    saveState();
    renderHearts(-1);
    updateDynamic();
    maybeAutoEvolve();
  }

  function toggleSleep() {
    if (isEvolving) return;
    var cur = state.current;
    if (!cur || cur.stage <= 0) return;
    if (isModalOpen()) return;
    if (cur.asleep) {
      cur.asleep = false;
      Sound.play('wake');
      setSpeech(pick(['☀️ 잘 잤어! 기운이 펄펄~', '으앙~ 잘 잤다! 이제 놀자!']), true);
      setMood('😊');
      lastActionAt = Date.now();
    } else {
      cur.asleep = true;
      Sound.play('sleep');
      setSpeech(pick(['쿨쿨... 💤', '안녕~ 꿈나라로 갈게!']), true);
      lastActionAt = Date.now();
    }
    saveState();
    updateDynamic();
  }

  /* ---------- 13. 미니게임: 가위바위보 ---------- */
  var RPS = {
    rock: { emoji: '✊', label: '바위', beats: 'scissors' },
    scissors: { emoji: '✌️', label: '가위', beats: 'paper' },
    paper: { emoji: '✋', label: '보', beats: 'rock' }
  };
  var game = { open: false, picked: false, result: null, lastLine: '' };

  function openGame() {
    var cur = state.current;
    if (!cur || isEvolving) return;
    if (cur.asleep) {
      toast('쿨쿨~ 자는 중이야. ☀️ 깨우기를 눌러 줘!');
      Sound.play('error');
      return;
    }
    if (cur.stats.energy < 12) {
      Sound.play('error');
      setMood('🥱');
      setSpeech('너무 졸려서 놀 수가 없어~ 💤 재워 주면 기운이 날 거야!', true);
      lastActionAt = Date.now();
      return;
    }
    game.open = true;
    game.picked = false;
    game.result = null;
    game.lastLine = '';
    var sp = speciesAt(cur);
    byId('game-pet').innerHTML = sp
      ? '<img class="pet-sprite" alt="' + escapeAttr(sp.name) + '" draggable="false" data-fallback="' + spriteSrc(sp.dexId) + '" src="' + artworkSrc(sp.dexId) + '">'
      : '';
    byId('game-pet-name').textContent = cur.name;
    byId('game-pet-pick').textContent = '❔';
    byId('game-me').textContent = '❔';
    var res = byId('game-result');
    res.textContent = '가위·바위·보 중 하나를 골라 봐!';
    res.className = 'game-result';
    var picks = document.querySelectorAll('#game-picks .game-pick');
    for (var i = 0; i < picks.length; i++) {
      picks[i].disabled = false;
      picks[i].classList.remove('is-picked');
    }
    byId('game-ok').hidden = true;
    Sound.play('click');
    openModal('modal-game');
  }

  function chooseGamePick(mine) {
    if (!game.open || game.picked) return;
    var cur = state.current;
    if (!cur || !RPS[mine]) return;
    game.picked = true;
    var petPick = pick(['rock', 'scissors', 'paper']);
    var result = mine === petPick ? 'draw' : (RPS[mine].beats === petPick ? 'win' : 'lose');
    game.result = result;

    var picks = document.querySelectorAll('#game-picks .game-pick');
    for (var i = 0; i < picks.length; i++) {
      picks[i].disabled = true;
      if (picks[i].getAttribute('data-pick') === mine) picks[i].classList.add('is-picked');
    }
    byId('game-pet-pick').textContent = RPS[petPick].emoji;
    byId('game-me').textContent = RPS[mine].emoji;

    var reward = result === 'win' ? { exp: 16, hap: 22, en: -4 }
      : (result === 'draw' ? { exp: 10, hap: 14, en: -3 } : { exp: 8, hap: 12, en: -3 });
    cur.stats.happiness = clamp(cur.stats.happiness + reward.hap, 0, 100);
    cur.stats.energy = clamp(cur.stats.energy + reward.en, 0, 100);
    markCare(cur, 'play');
    addExp(cur, reward.exp);
    saveState();

    var res = byId('game-result');
    if (result === 'win') {
      res.className = 'game-result is-win';
      res.textContent = '🎉 내가 이겼다! ' + cur.name + '가 신나서 폴짝폴짝! (행복도 +' + reward.hap + ' · 성장도 +' + reward.exp + ')';
      game.lastLine = pick(['이야~ 내가 이겼다! 신난다! 🎉', '가위바위보 승리! 기분 최고야!']);
      Sound.play('gameWin');
    } else if (result === 'draw') {
      res.className = 'game-result is-draw';
      res.textContent = '🤝 비겼네! 눈치가 비슷한가 봐~ (행복도 +' + reward.hap + ' · 성장도 +' + reward.exp + ')';
      game.lastLine = pick(['비겼네! 다음엔 이길 거야! 🤝', '우리 마음이 통했나 봐~ 비겼어!']);
      Sound.play('gameDraw');
    } else {
      res.className = 'game-result is-lose';
      res.textContent = '😆 ' + cur.name + '가 이겼다! 다음에 다시 도전해 볼까? (행복도 +' + reward.hap + ' · 성장도 +' + reward.exp + ')';
      game.lastLine = pick(['졌다! 다음엔 꼭 이길래! 😆', cur.name + '가 생각보다 강한걸? 다시 한 판!']);
      Sound.play('gameLose');
    }
    byId('game-ok').hidden = false;
    renderHearts(-1);
    updateDynamic();
  }

  function closeGame() {
    if (!game.open) {
      closeModal('modal-game');
      return;
    }
    var picked = game.picked;
    var result = game.result;
    game.open = false;
    game.picked = false;
    closeModal('modal-game');
    Sound.play('click');
    var cur = state.current;
    if (picked && cur) {
      playAnim('anim-play');
      spawnFx(result === 'win' ? ['🎵', '⭐', '💫', '💖'] : ['🎵', '💫', '⭐'], 6);
      setSpeech(game.lastLine || '같이 놀아서 신나!', true);
      setMood(result === 'win' ? '😆' : (result === 'draw' ? '😊' : '😆'), 2600);
      lastActionAt = Date.now();
      updateDynamic();
      maybeAutoEvolve();
    }
  }

  /* ---------- 14. 진화 & 졸업 ---------- */
  function maybeAutoEvolve() {
    var cur = state.current;
    if (!cur || isEvolving) return;
    if (isModalOpen()) return;
    if (!isCareActive()) return;
    if (cur.stage >= 3 && cur.graduated) return;
    if (!canEvolve(cur)) return;
    isEvolving = true;
    lockCare(true);
    setTimeout(function () {
      if (cur.stage >= 3) beginGraduation();
      else beginEvolution();
    }, 700);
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
    var oldHtml = petVisualHtml(cur, crackLevel(cur));
    var oldName = prevStage <= 0 ? eggName(cur) : speciesAt(cur).name;
    var now = Date.now();

    if (newStage === 1) {
      var pool = (EGGS[cur.eggType] && EGGS[cur.eggType].pool) ? EGGS[cur.eggType].pool : Object.keys(LINES);
      cur.lineId = pick(pool);
      cur.hatchedAt = now;
      state.stats.hatched += 1;
    }
    cur.stage = newStage;
    cur.exp = 0;
    cur.hearts = 0;
    cur.trainCount = 0;
    cur.poops = 0;
    cur.digest = 0;
    cur.sick = false;
    cur.asleep = false;
    cur.lastTick = now;
    for (var i = 0; i < STAT_KEYS.length; i++) {
      cur.stats[STAT_KEYS[i]] = clamp(Math.max(cur.stats[STAT_KEYS[i]], 65), 0, 100);
    }
    var sp = speciesAt(cur);
    cur.history.push({ stage: newStage, speciesId: sp.dexId, speciesName: sp.name, at: now });
    if (cur.history.length > 20) cur.history = cur.history.slice(-20);
    saveState();

    var newHtml = petVisualHtml(cur, 0);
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
      lastCrack = -1;
      renderCare(true);
      setSpeech(pick(['축하해, ' + cur.name + '!', '우와~ 멋지다, ' + finalName + '!', '한 뼘 더 컸어!']), true);
      setMood(newStage === 3 ? '🥰' : '😆', 2600);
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
    cur.exp = EXP_MAX;
    syncHearts(cur);
    saveState();
    var sp = speciesAt(cur);
    Sound.play('graduate');
    showEvolutionOverlay({
      oldHtml: petVisualHtml(cur, 0),
      newHtml: petVisualHtml(cur, 0),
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
        setMood('🥰', 2600);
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

  /* ---------- 15. 보관함 ---------- */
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
      img.src = artworkSrc(sp.dexId);
      img.setAttribute('data-fallback', spriteSrc(sp.dexId));
      img.alt = sp.name;
      img.draggable = false;
      img.loading = 'lazy';
      art.appendChild(img);
    }

    var names = document.createElement('div');
    names.className = 'box-card__names';
    var nm = document.createElement('p');
    nm.className = 'box-card__name';
    nm.textContent = pet.name;
    var st = document.createElement('div');
    st.className = 'box-card__stage';
    st.textContent = stageFullText(pet);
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
    pet.lastTick = Date.now();
    var swappedName = null;
    if (state.current) {
      state.current.storedAt = Date.now();
      state.current.asleep = false;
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
    cur.asleep = false;
    state.box.unshift(cur);
    state.current = null;
    saveState();
    Sound.play('pop');
    toast('📦 ' + cur.name + '을(를) 보관함에 넣었어요!');
    openEggScreen();
  }

  /* ---------- 16. 설정 · 백업 ---------- */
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

  /* ---------- 17. 이벤트 연결 ---------- */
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

    /* 무대 위 버튼 */
    byId('btn-lamp').addEventListener('click', toggleSleep);
    byId('btn-treat').addEventListener('click', doTreat);

    /* 케어 화면 하단 */
    byId('btn-store').addEventListener('click', storeCurrent);
    byId('btn-new-egg-2').addEventListener('click', function () {
      Sound.play('click');
      openEggScreen();
    });

    /* 미니게임 */
    var gamePicks = byId('game-picks');
    if (gamePicks) {
      gamePicks.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.game-pick') : null;
        if (!btn) return;
        chooseGamePick(btn.getAttribute('data-pick'));
      });
    }
    byId('game-ok').addEventListener('click', function (e) {
      e.stopPropagation();
      closeGame();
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
          var id = btn.getAttribute('data-close');
          Sound.play('click');
          if (id === 'modal-game') closeGame();
          else closeModal(id);
        });
      })(closeBtns[i]);
    }
    ['modal-box', 'modal-settings', 'modal-game'].forEach(function (id) {
      byId(id).addEventListener('click', function (e) {
        if (e.target !== byId(id)) return;
        if (id === 'modal-game') closeGame();
        else closeModal(id);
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
        if (!byId('modal-game').hidden) closeGame();
        else if (!byId('modal-box').hidden) closeModal('modal-box');
        else if (!byId('modal-settings').hidden) closeModal('modal-settings');
      }
    });

    /* 첫 터치에 오디오 잠금 해제 */
    document.addEventListener('pointerdown', function () { Sound.unlock(); }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      var cur = state.current;
      if (document.visibilityState === 'hidden') {
        if (cur) {
          applyElapsed(cur, (Date.now() - (cur.lastTick || Date.now())) / 1000, false);
          saveState();
        }
        return;
      }
      if (cur) {
        var dt = (Date.now() - (cur.lastTick || Date.now())) / 1000;
        if (dt > 3) {
          applyElapsed(cur, dt, dt > 20);
          if (cur.asleep && cur.stats.energy >= 99.5) cur.asleep = false;
          saveState();
          if (isCareActive()) updateDynamic();
        }
      }
    });
  }

  /* ---------- 18. 시작 ---------- */
  function init() {
    var loaded = loadState();
    if (loaded) state = loaded;
    selectedEggId = EGG_ORDER[0] || 'fire';

    /* 껐다 켠 동안의 시간도 일부 반영 (오프라인 경과) */
    if (state.current) {
      var cur = state.current;
      var dt = (Date.now() - (cur.lastTick || Date.now())) / 1000;
      if (dt > 5) {
        applyElapsed(cur, dt, true);
        if (cur.asleep && cur.stats.energy >= 99.5) cur.asleep = false;
        saveState();
      }
    }

    bindEvents();
    renderTitle();
    updateSoundButtons();
    showScreen('title');

    setInterval(gameTick, 1000);
    setInterval(idleChatter, 6500);
    setInterval(idleWalkMaybe, 3600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

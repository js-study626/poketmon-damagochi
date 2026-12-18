/* ==========================================================
   포켓 다마고치 · PokéTamagotchi  (v4)
   알 선택 → 부화 → 진화 → 보관함 → 새 알
   · 4가지 실시간 상태 게이지(포만감·행복도·청결도·체력) + 성장도(EXP/하트)
   · 시간 경과(온라인 1초 틱 / 오프라인 경과 일부 반영) + 돌발 이벤트
     (배고픔 · 응가 · 심심함 · 체력 저하 · 컨디션 저하/치료)
   · 낮 초원 / 밤(별·달·반딧불이) 초원 자연 배경
   · 상태·케어에 따른 표정 배지 · 말풍선 · 이펙트 · 전용 모션
   · 단계별 맞춤 메뉴 (알: 온기/닦기/노래/토닥 · 포켓몬: 밥/우유 주기(나무열매 받기)/놀아주기(고전 미니게임 2종)/씻기(물대포 팡팡)/운동(줄넘기)/모험하기)
   · 밥/우유 주기 = 🍎 나무열매 받기 바로 실행 (포만감 +18~38 · 성장도 +8~16 · 행복도 +3~8, 체력 감소 없음)
   · 씻기기 = 💦 물대포 팡팡 바로 실행 (청결도 +24~50 · 응가 모두 치우기 · 행복도 +4~10 · 성장도 +8~16)
   · 놀아주기: 좌우 방향 맞추기 · 가위바위보 (2종)
   · 체력 회복: 🏃 운동하기 = 줄넘기 바로 실행
   · 🗺️ 모험하기 = 모험 스네이크 · 포켓볼 버블버블(지우의 로켓단 기지 탈출) 선택
     · 스네이크: 1판 상록숲(420ms/칸) → 2판 회색체육관(340ms/칸) → 3판 로켓단 결전(280ms/칸)
     · 버블버블: 1층 로켓단 창고 → 2층 전기 실험실(수퍼볼) → 3층 옥상 헬기장(보스 냐옹·피카츄 10만볼트·기지 탈출 배지)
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
      { id: 'clean', kind: 'bath', label: '씻기기', emoji: '🛁', anim: 'anim-bath', sound: 'bath', fx: ['🫧', '🛁', '✨'],
        lines: ['뽀글뽀글 거품 목욕! 깨끗해졌어!', '첨벙첨벙~ 물놀이가 즐거워!', '반짝반짝! 냄새도 좋아졌네~'] },
      { id: 'train', kind: 'train', label: '운동하기', emoji: '🏃', anim: 'anim-exercise', sound: 'train', fx: ['💦', '💪', '✨'],
        lines: ['운동 끝! 체력이 펄펄 솟았어!', '후아~ 상쾌해! 힘이 넘쳐!'] },
      { id: 'adventure', kind: 'adventure', label: '모험하기', emoji: '🗺️', anim: 'anim-play', sound: 'play', fx: ['🗺️', '✨', '⭐'], lines: [] }
    ],
    2: [
      { id: 'feed', kind: 'feed', label: '밥 주기', emoji: '🍎', anim: 'anim-feed', sound: 'feed', fx: ['🍎', '😋', '✨'],
        lines: ['냠냠! 냠냠! 맛있게 잘 먹어!', '한 그릇 뚝딱! 쑥쑥 자라라~', '든든해진 것 같아!'] },
      { id: 'play', kind: 'play', label: '놀아주기', emoji: '⚽', anim: 'anim-play', sound: 'play', fx: ['⚽', '💫', '⭐'], lines: [] },
      { id: 'clean', kind: 'bath', label: '목욕시키기', emoji: '🛁', anim: 'anim-bath', sound: 'bath', fx: ['🫧', '🛁', '✨'],
        lines: ['뽀글뽀글 거품 목욕! 깨끗해졌어!', '첨벙첨벙~ 물놀이가 즐거워!', '반짝반짝! 냄새도 좋아졌네~'] },
      { id: 'train', kind: 'train', label: '운동하기', emoji: '🏃', anim: 'anim-exercise', sound: 'train', fx: ['💦', '💪', '✨'],
        lines: ['운동 끝! 체력이 펄펄 솟았어!', '후아~ 상쾌해! 힘이 넘쳐!'] },
      { id: 'adventure', kind: 'adventure', label: '모험하기', emoji: '🗺️', anim: 'anim-play', sound: 'play', fx: ['🗺️', '✨', '⭐'], lines: [] }
    ],
    3: [
      { id: 'feed', kind: 'feed', label: '맛있는 밥', emoji: '🍖', anim: 'anim-feed', sound: 'feed', fx: ['🍖', '😋', '💛'],
        lines: ['냠냠~ 최고급 밥이다!', '으음~ 이 맛! 기분이 좋아!', '배불리 먹고 힘이 펄펄!'] },
      { id: 'play', kind: 'play', label: '함께 놀기', emoji: '🎮', anim: 'anim-play', sound: 'play', fx: ['🎮', '⭐', '💫'], lines: [] },
      { id: 'clean', kind: 'bath', label: '씻기기', emoji: '🛁', anim: 'anim-bath', sound: 'bath', fx: ['🫧', '🛁', '✨'],
        lines: ['뽀글뽀글 거품 목욕! 깨끗해졌어!', '첨벙첨벙~ 물놀이가 즐거워!', '반짝반짝! 냄새도 좋아졌네~'] },
      { id: 'train', kind: 'train', label: '운동하기', emoji: '🏃', anim: 'anim-exercise', sound: 'train', fx: ['💦', '💪', '✨'],
        lines: ['운동 끝! 체력이 펄펄 솟았어!', '후아~ 상쾌해! 힘이 넘쳐!'] },
      { id: 'adventure', kind: 'adventure', label: '모험하기', emoji: '🗺️', anim: 'anim-play', sound: 'play', fx: ['🗺️', '✨', '⭐'], lines: [] }
    ]
  };

  var ANIM_CLASSES = [
    'anim-wiggle', 'anim-warm', 'anim-read', 'anim-pat', 'anim-feed',
    'anim-play', 'anim-song', 'anim-train', 'anim-bath', 'anim-hug', 'anim-exercise', 'idle-walk'
  ];

  /* ---------- 4. 상태 & 저장 (v1 하위 호환 마이그레이션) ---------- */
  function defaultState() {
    return {
      version: SAVE_VERSION,
      settings: { muted: false },
      current: null,
      box: [],
      stats: { cared: 0, hatched: 0, snakeBest: 0, snakeClears: 0, bubbleBest: 0, bubbleClears: 0 }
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

  function sanitizeBadges(raw) {
    var out = [];
    if (!Array.isArray(raw)) return out;
    for (var i = 0; i < raw.length && out.length < 8; i++) {
      var b = raw[i];
      if ((b === 'gray' || b === 'rocket' || b === 'escape') && out.indexOf(b) < 0) out.push(b);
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
      asleep: false, /* v3: 재우기는 없어지고 운동 미니게임으로 체력을 채운다 → 잠든 상태는 항상 해제 */
      sick: stage > 0 && !!p.sick,
      poops: stage > 0 ? toInt(p.poops, 0, 0, 3) : 0,
      digest: stage > 0 ? toInt(p.digest, 0, 0, 9) : 0,
      trainCount: stage > 0 ? toInt(p.trainCount, 0, 0, 99999) : 0,
      badges: sanitizeBadges(p.badges), /* v3.1: 회색배지·로켓단 격퇴 배지 — 옛 저장에는 없으므로 빈 배열 기본값 */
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
      st.stats.snakeBest = toInt(raw.stats.snakeBest, 0, 0, 9999999);
      st.stats.snakeClears = toInt(raw.stats.snakeClears, 0, 0, 9999999);
      st.stats.bubbleBest = toInt(raw.stats.bubbleBest, 0, 0, 9999999);
      st.stats.bubbleClears = toInt(raw.stats.bubbleClears, 0, 0, 9999999);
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
      jump: { wave: 'square', vol: 0.06, notes: [[523, 0.04], [784, 0.07]] },
      perfect: { wave: 'square', vol: 0.07, notes: [[784, 0.05], [988, 0.05], [1319, 0.11]] },
      good: { wave: 'triangle', vol: 0.08, notes: [[659, 0.06], [880, 0.09]] },
      missSfx: { wave: 'sawtooth', vol: 0.05, notes: [[220, 0.08], [165, 0.12]] },
      charge: { wave: 'triangle', vol: 0.09, notes: [[440, 0.08], [554, 0.08], [659, 0.12], [880, 0.2]] },
      snakeEat: { wave: 'square', vol: 0.07, notes: [[784, 0.05], [1047, 0.09]] },
      zap: { wave: 'sawtooth', vol: 0.07, notes: [[1319, 0.04], [880, 0.04], [1568, 0.05], [659, 0.12]] },
      snakeCrash: { wave: 'sawtooth', vol: 0.07, notes: [[330, 0.08], [220, 0.12], [165, 0.2]] },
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

  var BADGE_NAMES = { gray: '회색배지', rocket: '로켓단 격퇴 배지', escape: '기지 탈출 배지' };
  function badgesTextOf(pet) {
    var list = pet && Array.isArray(pet.badges) ? pet.badges : [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      if (BADGE_NAMES[list[i]]) out.push(BADGE_NAMES[list[i]]);
    }
    return out.join(' · ');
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
    /* 1→2: 충분한 돌봄(포만·행복·청결)과 운동 2회 / 2→최종: 4가지 상태 55↑ + 운동 3회 / 졸업: 4가지 60↑ */
    if (pet.stage === 1) return { th: 50, train: 2, trainLabel: '운동', keys: ['fullness', 'happiness', 'clean'] };
    if (pet.stage === 2) return { th: 55, train: 3, trainLabel: '운동', keys: STAT_KEYS.slice() };
    return { th: 60, train: 0, trainLabel: '운동', keys: STAT_KEYS.slice() };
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
        tired: false,
        dirty: pet.stats.clean < 22,
        sick: false
      };
    }
    return {
      hungry: pet.stats.fullness < 30,
      bored: pet.stats.happiness < 30,
      tired: pet.stats.energy < 28,
      dirty: pet.stats.clean < 30,
      sick: !!pet.sick
    };
  }

  function greetLine(pet) {
    if (pet.stage <= 0) {
      return pick(['두근두근! 언제 깨어날까?', '알을 쓰담쓰담 돌봐 주면 부화해!', '안녕! 내 이름은 ' + pet.name + '!']);
    }
    if (pet.sick) return '앗~ 몸이 안 좋아... 💊 치료해 줘!';
    if (pet.stats.fullness < 30) return '배고파~ 밥 주세요! 🍚';
    if (pet.stats.clean < 30) return '으~ 냄새난다! 씻겨 줘! 🛁';
    if (pet.stats.energy < 28) return '체력이 부족해~ 🏃 운동하자!';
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
      badges: [],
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
    grid.classList.toggle('care-grid--five', list.length >= 5);
    for (var i = 0; i < list.length; i++) {
      (function (c) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'care-btn' + (c.kind === 'adventure' ? ' care-btn--adventure' : '');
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
    ['btn-store', 'btn-new-egg-2', 'btn-treat'].forEach(function (id) {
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
    if (cur.sick) return '🤒';
    if (cur.stats.clean < 30) return '😖';
    if (cur.stats.fullness < 30) return '😢';
    if (cur.stats.energy < 26) return '🥵';
    if (cur.stats.happiness < 32) return '😐';
    if (cur.stats.fullness >= 70 && cur.stats.happiness >= 70 && cur.stats.clean >= 70 && cur.stats.energy >= 60) return '😊';
    return '🙂';
  }

  /* 기기 시각 기준 밤(19시~06시)에는 별·달·반딧불이 어린 밤 초원으로 바뀐다 */
  function isNightTime() {
    var h = new Date().getHours();
    return h >= 19 || h < 6;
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
    var nightNow = isNightTime();
    scr.classList.toggle('is-night', nightNow);
    document.body.classList.toggle('is-night-time', nightNow);
    scr.classList.toggle('is-sick', !isEgg && !!cur.sick);
    scr.classList.toggle('is-dirty', !isEgg && (cur.stats.clean < 30 || (cur.poops || 0) >= 2));
    scr.classList.toggle('is-hungry', flags.hungry);
    scr.classList.toggle('is-tired', !isEgg && flags.tired);
    scr.classList.toggle('is-bored', !isEgg && flags.bored);

    byId('btn-treat').hidden = !(!isEgg && cur.sick);

    /* 체력이 부족하면 4번째 버튼(🏃 운동하기)이 반짝이며 체력 충전을 알려 준다 */
    var trainTry = document.querySelector('#care-grid .care-btn[data-care="train"]');
    if (trainTry) trainTry.classList.toggle('is-charge', !isEgg && cur.stats.energy < 45);

    var badge = byId('mood-badge');
    badge.hidden = isEgg;
    if (!moodTimer) updateMood(cur);

    renderPoops(cur);
    renderStink(cur);

    var meta = byId('pet-meta');
    if (isEgg) {
      meta.textContent = '🥚 ' + eggName(cur) + ' · 돌봄 ' + cur.cares + '번 · 부화 ' + Math.floor(cur.exp) + '%';
    } else {
      var sp = speciesAt(cur);
      var badgeText = badgesTextOf(cur);
      meta.textContent = (sp ? sp.name : '???') + ' · ' + stageChipText(cur) + ' · 돌봄 ' + cur.cares + '번' +
        (badgeText ? ' · 🏅 ' + badgeText : '');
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
    var decay = {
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
      pet.stats[k] = clamp(curVal - decay[k] * eff * eggFactor, floor, 100);
    }

    if (pet.stage > 0) {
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
    } else if (after.tired && !before.tired) {
      setSpeech(pick(['기운이 딸려~ 🏃 운동해서 체력을 채우자!', '체력이 부족해! 🏃 운동하기로 기운을 충전!']), true);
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

    saveState();
    if (isCareActive()) {
      updateDynamic();
      maybeAutoEvolve();
    }
  }

  function idleChatter() {
    if (!isCareActive() || isModalOpen() || isEvolving) return;
    var cur = state.current;
    if (!cur) return;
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
      line = '체력이 부족해~ 🏃 운동하기로 기운을 채우자!';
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
    if (!cur || cur.stage <= 0) return;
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
    if (care.kind === 'feed') openCatchGame(care);
    else if (care.kind === 'play') openPlayMenu();
    else if (care.kind === 'bath') openWashGame(care);
    else if (care.kind === 'train') openExercise();
    else if (care.kind === 'adventure') openAdventureMenu();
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

  /* ---------- 13. 미니게임: 선택 · 가위바위보 ---------- */
  var pendingGameReaction = null;

  function finishGameReturn() {
    var cur = state.current;
    var react = pendingGameReaction;
    pendingGameReaction = null;
    if (!react || !cur) {
      if (cur && isCareActive()) updateDynamic();
      return;
    }
    playAnim(react.anim || 'anim-play');
    spawnFx(react.fx || ['🎵', '⭐', '💫'], 6);
    setSpeech(react.line, true);
    setMood(react.mood || '😆', 2600);
    lastActionAt = Date.now();
    updateDynamic();
    maybeAutoEvolve();
  }

  function openPlayMenu() {
    var cur = state.current;
    if (!cur || isEvolving) return;
    if (isModalOpen()) return;
    Sound.play('click');
    openModal('modal-games');
  }

  function closePlayMenu() {
    closeModal('modal-games');
    Sound.play('click');
  }

  var RPS = {
    rock: { emoji: '✊', label: '바위', beats: 'scissors' },
    scissors: { emoji: '✌️', label: '가위', beats: 'paper' },
    paper: { emoji: '✋', label: '보', beats: 'rock' }
  };
  var game = { open: false, picked: false, result: null, lastLine: '' };

  function openGame() {
    if (!byId('modal-games').hidden) closeModal('modal-games');
    var cur = state.current;
    if (!cur || isEvolving) return;
    pendingGameReaction = null;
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

  function petArtHtml() {
    var cur = state.current;
    var sp = speciesAt(cur);
    if (!cur || !sp) return '';
    return '<img class="pet-sprite" alt="' + escapeAttr(sp.name) + '" draggable="false" data-fallback="' +
      spriteSrc(sp.dexId) + '" src="' + artworkSrc(sp.dexId) + '">';
  }

  function flashArena(id, cls) {
    var el = byId(id);
    if (!el) return;
    el.className = 'arcade-flash';
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /* ---------- 13-b. 미니게임: 나무열매 받기 (밥/우유 주기 = 열매 받아 냠냠 먹이기) ---------- */
  var CATCH_TIME = 15;
  var CATCH_BERRIES = ['🍎', '🍓', '🍇', '🍊', '🍒', '🍑', '🍐'];
  var CATCH_HAZARDS = ['🪨', '💣'];
  var catchG = null;
  var catchSeq = 0;
  var catchFeed = null;   /* 밥/우유 주기 버튼으로 열었을 때의 케어 정보 */

  function openCatchGame(care) {
    var cur = state.current;
    if (!cur || isEvolving) return;
    if (cur.stats.fullness >= 95) {
      /* 기존 doFeed와 같은 배부름 안내 — 미니게임을 열지 않는다 */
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
    if (!byId('modal-games').hidden) closeModal('modal-games');
    pendingGameReaction = null;
    catchFeed = care || (CARE[cur.stage] && CARE[cur.stage][0]) || null;
    Sound.play('click');
    byId('catch-pet-img').innerHTML = petArtHtml();
    openModal('modal-catch');
    startCatchGame();
  }

  function startCatchGame() {
    catchSeq += 1;
    clearTimeout(catchG && catchG.faceTimer);
    catchClearHold();
    if (catchG) {
      catchG.running = false;
      cancelAnimationFrame(catchG.raf);
    }
    byId('catch-items').innerHTML = '';
    byId('catch-result').hidden = true;
    byId('catch-face').textContent = '😄';
    var petEl = byId('catch-pet');
    petEl.classList.remove('is-hit', 'is-happy');
    catchG = {
      seq: catchSeq, running: true, finished: false, rewarded: false,
      score: 0, lives: 3, combo: 0, maxCombo: 0,
      timeLeft: CATCH_TIME, last: 0, raf: 0, faceTimer: null,
      items: [], spawnIn: 0.35, spawnGap: 0.55,
      petX: 50, keyLeft: false, keyRight: false, dragId: null
    };
    positionCatchPet();
    updateCatchHud();
    catchG.last = performance.now();
    catchG.raf = requestAnimationFrame(catchFrame);
  }

  function positionCatchPet() {
    var el = byId('catch-pet');
    if (el && catchG) el.style.left = catchG.petX + '%';
  }

  /* 나무열매 받기 좌우 버튼 눌림 상태 초기화 */
  function catchClearHold() {
    var pads = document.querySelectorAll('.arcade-pad.is-on');
    for (var i = 0; i < pads.length; i++) pads[i].classList.remove('is-on');
    if (catchG) { catchG.keyLeft = false; catchG.keyRight = false; }
  }

  function updateCatchHud() {
    if (!catchG) return;
    byId('catch-score').textContent = String(catchG.score);
    var hearts = '';
    for (var i = 0; i < 3; i++) hearts += i < catchG.lives ? '❤️' : '🤍';
    byId('catch-lives').textContent = hearts;
    byId('catch-combo').textContent = '🔥 콤보 ' + catchG.combo;
    byId('catch-timefill').style.width = Math.max(0, (catchG.timeLeft / CATCH_TIME) * 100) + '%';
  }

  function spawnCatchItem() {
    var g = catchG;
    var elapsedRatio = 1 - g.timeLeft / CATCH_TIME;
    var r = Math.random();
    var hazardChance = 0.18 + elapsedRatio * 0.14;
    var kind, emoji;
    if (r < hazardChance) {
      kind = 'hazard';
      emoji = pick(CATCH_HAZARDS);
    } else if (r < hazardChance + 0.1) {
      kind = 'gold';
      emoji = '🌟';
    } else {
      kind = 'berry';
      emoji = pick(CATCH_BERRIES);
    }
    var el = document.createElement('span');
    el.className = 'catch-item catch-item--' + kind;
    el.textContent = emoji;
    var x = 10 + Math.random() * 80;
    el.style.left = x + '%';
    el.style.top = '-8%';
    byId('catch-items').appendChild(el);
    g.items.push({
      el: el, kind: kind, x: x, y: -8,
      vy: (kind === 'gold' ? 34 : 30) + Math.random() * 16 + elapsedRatio * 12
    });
    g.spawnGap = Math.max(0.36, 0.58 - elapsedRatio * 0.18);
  }

  function removeCatchItem(g, idx) {
    var it = g.items[idx];
    if (it && it.el && it.el.parentNode) it.el.parentNode.removeChild(it.el);
    g.items.splice(idx, 1);
  }

  function catchPop(text, x, y, cls) {
    var layer = byId('catch-items');
    var s = document.createElement('span');
    s.className = 'catch-pop ' + (cls || '');
    s.textContent = text;
    s.style.left = x + '%';
    s.style.top = Math.min(86, y) + '%';
    layer.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 680);
  }

  function catchFrame(now) {
    var g = catchG;
    if (!g || !g.running || g.finished) return;
    var dt = Math.min(0.05, Math.max(0.001, (now - g.last) / 1000));
    g.last = now;

    var dir = (g.keyRight ? 1 : 0) - (g.keyLeft ? 1 : 0);
    if (dir !== 0) {
      g.petX = clamp(g.petX + dir * 82 * dt, 10, 90);
      positionCatchPet();
    }

    g.timeLeft -= dt;
    if (g.timeLeft <= 0) {
      g.timeLeft = 0;
      updateCatchHud();
      endCatchGame('time');
      return;
    }

    g.spawnIn -= dt;
    if (g.spawnIn <= 0) {
      spawnCatchItem();
      g.spawnIn = g.spawnGap;
    }

    var CATCH_LINE = 83;
    for (var i = g.items.length - 1; i >= 0; i--) {
      var it = g.items[i];
      it.y += it.vy * dt;
      it.el.style.top = it.y + '%';
      if (it.y >= CATCH_LINE - 6 && it.y <= CATCH_LINE + 7) {
        var near = Math.abs(it.x - g.petX) <= 11;
        if (near) {
          if (it.kind === 'hazard') {
            g.lives -= 1;
            g.combo = 0;
            catchPop('💥', it.x, it.y, 'is-bad');
            flashArena('catch-flash', 'is-bad');
            byId('catch-face').textContent = '😵';
            var petEl = byId('catch-pet');
            petEl.classList.remove('is-hit'); void petEl.offsetWidth; petEl.classList.add('is-hit');
            Sound.play('missSfx');
            clearTimeout(g.faceTimer);
            g.faceTimer = setTimeout(function () {
              if (catchG === g && !g.finished) byId('catch-face').textContent = '😄';
            }, 620);
            removeCatchItem(g, i);
            updateCatchHud();
            if (g.lives <= 0) { endCatchGame('ko'); return; }
            continue;
          }
          var gain = it.kind === 'gold' ? 3 : 1;
          g.combo += 1;
          g.maxCombo = Math.max(g.maxCombo, g.combo);
          if (g.combo > 0 && g.combo % 5 === 0) gain += 1;
          g.score += gain;
          catchPop('+' + gain + (it.kind === 'gold' ? ' ⭐' : ''), it.x, it.y, it.kind === 'gold' ? 'is-gold' : 'is-good');
          byId('catch-face').textContent = it.kind === 'gold' ? '🤩' : '😋';
          var petEl2 = byId('catch-pet');
          petEl2.classList.remove('is-happy'); void petEl2.offsetWidth; petEl2.classList.add('is-happy');
          if (it.kind === 'gold') flashArena('catch-flash', 'is-gold');
          Sound.play(it.kind === 'gold' ? 'heart' : 'pop');
          clearTimeout(g.faceTimer);
          g.faceTimer = setTimeout(function () {
            if (catchG === g && !g.finished) byId('catch-face').textContent = '😄';
          }, 420);
          removeCatchItem(g, i);
          updateCatchHud();
          continue;
        }
      }
      if (it.y > 108) {
        if (it.kind === 'berry') g.combo = 0;
        removeCatchItem(g, i);
      }
    }
    updateCatchHud();
    g.raf = requestAnimationFrame(catchFrame);
  }

  function endCatchGame(reason) {
    var g = catchG;
    if (!g || g.finished) return;
    g.finished = true;
    g.running = false;
    cancelAnimationFrame(g.raf);
    var cur = state.current;
    var score = g.score;
    /* 밥/우유 주기 보상: 받은 열매만큼 포만감·성장도·행복도가 오르고 체력은 깎지 않는다 */
    var full = clamp(18 + score * 2, 18, 38);
    var exp = clamp(8 + Math.floor(score / 2), 8, 16);
    var hap = clamp(3 + Math.floor(score / 3), 3, 8);
    var feed = catchFeed || (cur && CARE[cur.stage] ? CARE[cur.stage][0] : null);
    var madePoop = false;
    if (cur && !g.rewarded) {
      g.rewarded = true;
      cur.stats.fullness = clamp(cur.stats.fullness + full, 0, 100);
      cur.stats.happiness = clamp(cur.stats.happiness + hap, 0, 100);
      cur.digest = (cur.digest || 0) + 1;
      if (cur.digest >= 2) {
        cur.digest = 0;
        madePoop = addPoop(cur);
      }
      markCare(cur, 'feed');
      addExp(cur, exp);
      saveState();
      renderHearts(-1);
      updateDynamic();
    }
    var title;
    if (reason === 'ko') title = '💥 앗! 부딪혀서 그만!';
    else if (score >= 15) title = '🌟 냠냠! 배가 든든해!';
    else if (score >= 8) title = '🎉 열매를 듬뿍 먹었어!';
    else title = '🍎 맛있게 한 입!';
    byId('catch-result-title').textContent = title;
    byId('catch-result-text').textContent = '점수 ' + score + '점! (포만감 +' + full + ' · 성장도 +' + exp + ' · 행복도 +' + hap + ')';
    byId('catch-result').hidden = false;
    var feedLines = feed && feed.lines && feed.lines.length ? feed.lines : ['냠냠! 맛있게 잘 먹어!', '배가 든든해졌어!'];
    var line = madePoop
      ? '냠냠~ 배불러! 🧹 응가가 나왔어, 씻겨 줄래?'
      : pick(feedLines).split('{name}').join(cur ? cur.name : '');
    pendingGameReaction = {
      anim: 'anim-feed', fx: (feed && feed.fx) || ['🍎', '😋', '✨'], mood: '😋',
      line: line
    };
    Sound.play(reason === 'ko' ? 'gameLose' : 'gameWin');
  }

  function closeCatchGame() {
    catchClearHold();
    if (catchG) {
      catchG.running = false;
      cancelAnimationFrame(catchG.raf);
      clearTimeout(catchG.faceTimer);
    }
    catchG = null;
    catchFeed = null;
    byId('catch-items').innerHTML = '';
    byId('catch-result').hidden = true;
    closeModal('modal-catch');
    Sound.play('click');
    finishGameReturn();
  }

  /* ---------- 13-b2. 미니게임: 물대포 팡팡 (씻기기 = 고전 갤러그 슈팅) ---------- */
  var WASH_TIME = 15;
  var WASH_GRIME = ['🦠', '💨', '🟤', '🟫'];
  var washG = null;
  var washSeq = 0;

  function washClearHold() {
    var pads = document.querySelectorAll('.wash-pad.is-on');
    for (var i = 0; i < pads.length; i++) pads[i].classList.remove('is-on');
    if (washG && washG.input) {
      washG.input.left = false;
      washG.input.right = false;
      washG.input.shoot = false;
    }
  }

  function openWashGame(care) {
    var cur = state.current;
    if (!cur || isEvolving) return;
    if (cur.stats.clean >= 95 && (cur.poops || 0) === 0) {
      /* 기존 doBath와 같은 깨끗함 안내 — 미니게임을 열지 않는다 */
      Sound.play('error');
      playAnim('anim-pat');
      setSpeech(pick(['이미 반짝반짝 깨끗해!', '더 씻을 필요 없어~ 깨끗해!']), true);
      lastActionAt = Date.now();
      saveState();
      updateDynamic();
      return;
    }
    pendingGameReaction = null;
    Sound.play('click');
    byId('wash-pet-img').innerHTML = petArtHtml();
    openModal('modal-wash');
    startWashGame();
  }

  function startWashGame() {
    washSeq += 1;
    washClearHold();
    if (washG) {
      washG.running = false;
      cancelAnimationFrame(washG.raf);
      clearTimeout(washG.faceTimer);
    }
    byId('wash-items').innerHTML = '';
    byId('wash-result').hidden = true;
    byId('wash-face').textContent = '😄';
    var petEl = byId('wash-pet');
    petEl.classList.remove('is-hit', 'is-happy');
    washG = {
      seq: washSeq, running: true, finished: false, rewarded: false,
      score: 0, hearts: 3, combo: 0, maxCombo: 0,
      timeLeft: WASH_TIME, last: 0, raf: 0, faceTimer: null,
      items: [], drops: [], spawnIn: 0.4, spawnGap: 0.8,
      petX: 50, twinT: 0, autoT: 0.2, shotCd: 0, dragId: null,
      input: { left: false, right: false, shoot: false }
    };
    positionWashPet();
    updateWashHud();
    washG.last = performance.now();
    washG.raf = requestAnimationFrame(washFrame);
  }

  function positionWashPet() {
    var el = byId('wash-pet');
    if (el && washG) el.style.left = washG.petX + '%';
  }

  function updateWashHud() {
    var g = washG;
    if (!g) return;
    byId('wash-score').textContent = String(g.score);
    var hearts = '';
    for (var i = 0; i < 3; i++) hearts += i < g.hearts ? '❤️' : '🤍';
    byId('wash-hearts').textContent = hearts;
    byId('wash-timefill').style.width = Math.max(0, (g.timeLeft / WASH_TIME) * 100) + '%';
  }

  function spawnWashItem() {
    var g = washG;
    var elapsed = 1 - g.timeLeft / WASH_TIME;
    var r = Math.random();
    var kind, emoji, hp, vy;
    if (r < 0.14) {
      kind = 'soap'; emoji = '🧼'; hp = 1;
      vy = 11 + Math.random() * 4;
    } else if (r < 0.32) {
      kind = 'poop'; emoji = '💩'; hp = 2;
      vy = 10 + Math.random() * 5;
    } else {
      kind = 'grime'; emoji = pick(WASH_GRIME); hp = 1;
      vy = 13 + Math.random() * 7 + elapsed * 5;
    }
    var x = 12 + Math.random() * 76;
    var el = document.createElement('span');
    el.className = 'wash-item wash-item--' + kind;
    el.textContent = emoji;
    el.style.left = x + '%';
    el.style.top = '-8%';
    byId('wash-items').appendChild(el);
    g.items.push({ el: el, kind: kind, emoji: emoji, x: x, y: -8, vy: vy, hp: hp, wobble: Math.random() * Math.PI * 2 });
    g.spawnGap = Math.max(0.56, 0.84 - elapsed * 0.18);
  }

  function removeWashEl(g, arr, idx) {
    var it = arr[idx];
    if (it && it.el && it.el.parentNode) it.el.parentNode.removeChild(it.el);
    arr.splice(idx, 1);
  }

  function washPop(text, x, y, cls) {
    var layer = byId('wash-items');
    var s = document.createElement('span');
    s.className = 'wash-pop ' + (cls || '');
    s.textContent = text;
    s.style.left = x + '%';
    s.style.top = Math.min(86, y) + '%';
    layer.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 680);
  }

  function fireWashDrop(g) {
    var xs = g.twinT > 0 ? [clamp(g.petX - 5.5, 6, 94), clamp(g.petX + 5.5, 6, 94)] : [g.petX];
    for (var i = 0; i < xs.length; i++) {
      var x = xs[i];
      var el = document.createElement('span');
      el.className = 'wash-drop';
      el.textContent = '💧';
      el.style.left = x + '%';
      el.style.top = '78%';
      byId('wash-items').appendChild(el);
      g.drops.push({ el: el, x: x, y: 78, vy: 108 });
    }
  }

  function washHitItem(g, idx, dx, dy) {
    var it = g.items[idx];
    if (!it) return;
    it.hp -= 1;
    if (it.hp > 0) {
      washPop('💦', it.x, it.y, 'is-good');
      if (it.el) { it.el.classList.remove('is-hit'); void it.el.offsetWidth; it.el.classList.add('is-hit'); }
      Sound.play('pop');
      return;
    }
    removeWashEl(g, g.items, idx);
    g.combo += 1;
    g.maxCombo = Math.max(g.maxCombo, g.combo);
    if (it.kind === 'soap') {
      var soapGain = 3 + (g.combo % 5 === 0 ? 1 : 0);
      g.score += soapGain;
      g.twinT = 8;
      washPop('🧼 +' + soapGain + ' · 2줄 물대포!', it.x, it.y, 'is-gold');
      flashArena('wash-flash', 'is-gold');
      Sound.play('heart');
    } else {
      var gain = (it.kind === 'poop' ? 2 : 1) + (g.combo % 5 === 0 ? 1 : 0);
      g.score += gain;
      washPop('🫧 +' + gain, it.x, it.y, it.kind === 'poop' ? 'is-gold' : 'is-good');
      if (it.kind === 'poop') flashArena('wash-flash', 'is-good');
      Sound.play('pop');
      byId('wash-face').textContent = '😆';
      var petEl = byId('wash-pet');
      petEl.classList.remove('is-happy'); void petEl.offsetWidth; petEl.classList.add('is-happy');
      clearTimeout(g.faceTimer);
      g.faceTimer = setTimeout(function () {
        if (washG === g && !g.finished) byId('wash-face').textContent = '😄';
      }, 420);
    }
    updateWashHud();
  }

  function washFrame(now) {
    var g = washG;
    if (!g || !g.running || g.finished) return;
    var dt = Math.min(0.05, Math.max(0.001, (now - g.last) / 1000));
    g.last = now;
    g.timeLeft -= dt;
    if (g.timeLeft <= 0) {
      g.timeLeft = 0;
      updateWashHud();
      endWashGame('time');
      return;
    }
    if (g.twinT > 0) g.twinT = Math.max(0, g.twinT - dt);

    var dir = (g.input.right ? 1 : 0) - (g.input.left ? 1 : 0);
    if (dir !== 0) {
      g.petX = clamp(g.petX + dir * 86 * dt, 8, 92);
      positionWashPet();
    }

    /* 기본 자동 연사 + 💦 버튼(또는 Space)을 꾹 누르면 빠른 연사 */
    g.autoT -= dt;
    if (g.autoT <= 0) { fireWashDrop(g); g.autoT = 0.55; }
    if (g.input.shoot) {
      g.shotCd -= dt;
      if (g.shotCd <= 0) { fireWashDrop(g); g.shotCd = 0.16; }
    } else {
      g.shotCd = 0;
    }

    g.spawnIn -= dt;
    if (g.spawnIn <= 0) { spawnWashItem(); g.spawnIn = g.spawnGap; }

    /* 물방울 위로 이동 + 얼룩/비누와 충돌 */
    for (var i = g.drops.length - 1; i >= 0; i--) {
      var d = g.drops[i];
      d.y -= d.vy * dt;
      if (d.y < -6) { removeWashEl(g, g.drops, i); continue; }
      d.el.style.top = d.y + '%';
      var hitIdx = -1;
      for (var j = g.items.length - 1; j >= 0; j--) {
        var it = g.items[j];
        if (Math.abs(it.x - d.x) <= 9.5 && Math.abs(it.y - d.y) <= 8.5) { hitIdx = j; break; }
      }
      if (hitIdx >= 0) {
        removeWashEl(g, g.drops, i);
        washHitItem(g, hitIdx, d.x, d.y);
        if (g.finished) return;
      }
    }

    /* 얼룩 아래로 이동. 바닥까지 내려오면 하트 -1 (다 잃으면 그때까지 보상) */
    for (var k = g.items.length - 1; k >= 0; k--) {
      var it2 = g.items[k];
      it2.y += it2.vy * dt;
      it2.el.style.top = it2.y + '%';
      if (it2.y >= 88) {
        removeWashEl(g, g.items, k);
        g.hearts -= 1;
        g.combo = 0;
        flashArena('wash-flash', 'is-bad');
        washPop('💦 앗!', it2.x, 82, 'is-bad');
        var pet2 = byId('wash-pet');
        pet2.classList.remove('is-hit'); void pet2.offsetWidth; pet2.classList.add('is-hit');
        Sound.play('missSfx');
        updateWashHud();
        if (g.hearts <= 0) { endWashGame('hurt'); return; }
      }
    }

    updateWashHud();
    g.raf = requestAnimationFrame(washFrame);
  }

  function endWashGame(reason) {
    var g = washG;
    if (!g || g.finished) return;
    g.finished = true;
    g.running = false;
    cancelAnimationFrame(g.raf);
    var cur = state.current;
    var score = g.score;
    var hadPoop = cur ? (cur.poops || 0) > 0 : false;
    /* 씻기기 보상: 점수에 따라 청결도 +24~50 · 응가 모두 치우기 · 행복도 +4~10 · 성장도 +8~16 */
    var cleanGain = clamp(24 + score * 2, 24, 50);
    var hap = clamp(4 + Math.floor(score / 2), 4, 10);
    var exp = clamp(8 + Math.floor(score / 2), 8, 16);
    if (cur && !g.rewarded) {
      g.rewarded = true;
      cur.stats.clean = clamp(cur.stats.clean + cleanGain, 0, 100);
      cur.poops = 0;
      cur.digest = 0;
      cur.stats.happiness = clamp(cur.stats.happiness + hap, 0, 100);
      markCare(cur, 'clean');
      addExp(cur, exp);
      saveState();
      renderHearts(-1);
      updateDynamic();
    }
    var title;
    if (reason === 'hurt') title = '💦 아쉽지만 반짝반짝해졌어!';
    else if (score >= 14) title = '🌟 반짝반짝 대청소 대성공!';
    else if (score >= 7) title = '🎉 거품이 보글보글!';
    else title = '🫧 물대포 첫 발사!';
    byId('wash-result-title').textContent = title;
    byId('wash-result-text').textContent = '씻은 수 ' + score + '개! (청결도 +' + cleanGain + ' · 성장도 +' + exp + ' · 행복도 +' + hap + ')';
    byId('wash-result').hidden = false;
    var lines = hadPoop
      ? ['보글보글! 💩도 싹 치우고 반짝반짝! 🫧', '물대포 팡팡! 💩 싹 치우고 뽀송뽀송! ✨']
      : ['보글보글! 깨끗해진 기분 최고야! 🫧', '반짝반짝! 뽀송뽀송해졌어! ✨'];
    pendingGameReaction = { anim: 'anim-bath', fx: ['🫧', '💦', '✨'], mood: '😌', line: pick(lines) };
    Sound.play(reason === 'hurt' ? 'gameLose' : 'gameWin');
  }

  function closeWashGame() {
    washClearHold();
    if (washG) {
      washG.running = false;
      cancelAnimationFrame(washG.raf);
      clearTimeout(washG.faceTimer);
    }
    washG = null;
    byId('wash-items').innerHTML = '';
    byId('wash-result').hidden = true;
    closeModal('modal-wash');
    Sound.play('click');
    finishGameReturn();
  }

  /* ---------- 13-c. 미니게임: 좌우 방향 맞추기 ---------- */
  var DIR_TIME = 12;
  var dirG = null;
  var dirSeq = 0;

  function openDirectionGame() {
    var cur = state.current;
    if (!cur || isEvolving) return;
    if (!byId('modal-games').hidden) closeModal('modal-games');
    pendingGameReaction = null;
    Sound.play('click');
    byId('dir-pet-img').innerHTML = petArtHtml();
    openModal('modal-direction');
    startDirectionGame();
  }

  function startDirectionGame() {
    dirSeq += 1;
    byId('dir-result').hidden = true;
    byId('dir-feedback').textContent = '';
    byId('dir-feedback').className = 'dir-feedback';
    var pet = byId('dir-pet');
    pet.classList.remove('is-hop');
    pet.style.transform = 'translateX(0px)';
    byId('dir-pet-face').textContent = '😊';
    byId('dir-prompt').textContent = '❔';
    byId('dir-word').textContent = '준비...';
    byId('dir-promptfill').style.width = '100%';
    var arena = byId('dir-arena');
    arena.classList.remove('is-left', 'is-right');
    dirG = {
      seq: dirSeq, running: true, finished: false, rewarded: false,
      score: 0, combo: 0, maxCombo: 0, wrong: 0,
      timeLeft: DIR_TIME, last: 0, raf: 0,
      phase: 'gap', gapLeft: 420, promptLeft: 0, windowMs: 1500,
      dir: null, lastDir: null, sameCount: 0
    };
    updateDirHud();
    dirG.last = performance.now();
    dirG.raf = requestAnimationFrame(dirFrame);
  }

  function updateDirHud() {
    var g = dirG;
    if (!g) return;
    byId('dir-score').textContent = String(g.score);
    byId('dir-combo').textContent = String(g.combo);
    byId('dir-timefill').style.width = Math.max(0, (g.timeLeft / DIR_TIME) * 100) + '%';
  }

  function nextDirectionPrompt() {
    var g = dirG;
    var d = Math.random() < 0.5 ? 'left' : 'right';
    if (d === g.lastDir && g.sameCount >= 2) d = d === 'left' ? 'right' : 'left';
    g.sameCount = d === g.lastDir ? g.sameCount + 1 : 1;
    g.lastDir = d;
    g.dir = d;
    var elapsed = DIR_TIME - g.timeLeft;
    g.windowMs = clamp(1550 - elapsed * 55, 850, 1550);
    g.promptLeft = g.windowMs;
    g.phase = 'ask';
    byId('dir-pet-face').textContent = '😊';
    var arrow = byId('dir-prompt');
    arrow.textContent = d === 'left' ? '⬅️' : '➡️';
    arrow.classList.remove('is-pop'); void arrow.offsetWidth; arrow.classList.add('is-pop');
    byId('dir-word').textContent = d === 'left' ? '왼쪽!' : '오른쪽!';
    var arena = byId('dir-arena');
    arena.classList.toggle('is-left', d === 'left');
    arena.classList.toggle('is-right', d === 'right');
  }

  function showDirFeedback(text, cls) {
    var el = byId('dir-feedback');
    el.textContent = text;
    el.className = 'dir-feedback ' + (cls || '');
    void el.offsetWidth;
    el.classList.add('is-show');
    clearTimeout(showDirFeedback._t);
    showDirFeedback._t = setTimeout(function () { if (el) el.classList.remove('is-show'); }, 620);
  }

  function answerDirection(dir) {
    var g = dirG;
    if (!g || !g.running || g.finished || g.phase !== 'ask') return;
    var pet = byId('dir-pet');
    if (dir === g.dir) {
      g.score += 1;
      g.combo += 1;
      g.maxCombo = Math.max(g.maxCombo, g.combo);
      showDirFeedback(pick(['정확! ⚡', '딱 맞았어! ✨', '굿! 👍']), 'is-good');
      byId('dir-pet-face').textContent = '😆';
      pet.classList.remove('is-hop'); void pet.offsetWidth; pet.classList.add('is-hop');
      pet.style.transform = dir === 'left' ? 'translateX(-64px)' : 'translateX(64px)';
      Sound.play('good');
      g.phase = 'gap';
      g.gapLeft = 170;
    } else {
      g.combo = 0;
      g.wrong += 1;
      showDirFeedback('앗! 반대였어! 😵', 'is-bad');
      byId('dir-pet-face').textContent = '😵';
      pet.classList.remove('is-hop'); void pet.offsetWidth; pet.classList.add('is-hop');
      Sound.play('missSfx');
      g.phase = 'gap';
      g.gapLeft = 340;
    }
    updateDirHud();
  }

  function dirFrame(now) {
    var g = dirG;
    if (!g || !g.running || g.finished) return;
    var dt = Math.min(60, Math.max(1, now - g.last));
    g.last = now;
    g.timeLeft -= dt / 1000;
    if (g.timeLeft <= 0) {
      g.timeLeft = 0;
      updateDirHud();
      endDirectionGame();
      return;
    }
    if (g.phase === 'gap') {
      g.gapLeft -= dt;
      if (g.gapLeft <= 0) nextDirectionPrompt();
    } else {
      g.promptLeft -= dt;
      var pct = clamp(g.promptLeft / g.windowMs, 0, 1);
      byId('dir-promptfill').style.width = (pct * 100) + '%';
      if (g.promptLeft <= 0) {
        g.combo = 0;
        g.wrong += 1;
        showDirFeedback('놓쳤다! 😅', 'is-bad');
        byId('dir-pet-face').textContent = '😅';
        Sound.play('missSfx');
        g.phase = 'gap';
        g.gapLeft = 300;
        updateDirHud();
      }
    }
    g.raf = requestAnimationFrame(dirFrame);
  }

  function endDirectionGame() {
    var g = dirG;
    if (!g || g.finished) return;
    g.finished = true;
    g.running = false;
    cancelAnimationFrame(g.raf);
    var cur = state.current;
    var score = g.score;
    var hap = clamp(8 + score * 2, 8, 26);
    var exp = clamp(6 + score * 2, 6, 22);
    if (cur && !g.rewarded) {
      g.rewarded = true;
      cur.stats.happiness = clamp(cur.stats.happiness + hap, 0, 100);
      cur.stats.energy = clamp(cur.stats.energy - 4, 0, 100);
      markCare(cur, 'play');
      addExp(cur, exp);
      saveState();
      renderHearts(-1);
      updateDynamic();
    }
    var title;
    if (score >= 16) title = '🌟 방향 천재!';
    else if (score >= 10) title = '🎉 멋진 집중력!';
    else if (score >= 5) title = '👍 좋았어!';
    else title = '💪 다음엔 더 잘할 수 있어!';
    byId('dir-result-title').textContent = title;
    byId('dir-result-text').textContent = '정확하게 ' + score + '번! (행복도 +' + hap + ' · 성장도 +' + exp + ')';
    byId('dir-result').hidden = false;
    byId('dir-prompt').textContent = '🎉';
    byId('dir-word').textContent = '끝!';
    byId('dir-promptfill').style.width = '0%';
    pendingGameReaction = {
      anim: 'anim-play', fx: ['🎵', '⭐', '💫'], mood: '😆',
      line: pick(['방향 감각 최고야! 신나!', '정확하게 맞혔어! 다음에 또 하자!'])
    };
    Sound.play('gameWin');
  }

  function closeDirectionGame() {
    if (dirG) {
      dirG.running = false;
      cancelAnimationFrame(dirG.raf);
    }
    dirG = null;
    clearTimeout(showDirFeedback._t);
    byId('dir-result').hidden = true;
    closeModal('modal-direction');
    Sound.play('click');
    finishGameReturn();
  }

  /* ---------- 13-d. 운동하기: 줄넘기 ---------- */
  var EX_TIME = 15;
  var EX_ZONE_LO = 68, EX_ZONE_HI = 94, EX_SWEET_LO = 77, EX_SWEET_HI = 88;
  var exG = null;
  var exSeq = 0;

  function openExercise() {
    var cur = state.current;
    if (!cur || isEvolving) return;
    if (isModalOpen()) return;
    pendingGameReaction = null;
    Sound.play('click');
    byId('ex-pet-img').innerHTML = petArtHtml();
    openModal('modal-exercise');
    startExercise();
  }

  function startExercise() {
    exSeq += 1;
    clearTimeout(showExFeedback._t);
    if (exG) {
      exG.running = false;
      cancelAnimationFrame(exG.raf);
    }
    byId('ex-result').hidden = true;
    byId('ex-fx').innerHTML = '';
    byId('ex-feedback').textContent = '';
    byId('ex-feedback').className = 'ex-feedback';
    var pet = byId('ex-pet');
    pet.classList.remove('is-jump', 'is-stumble');
    exG = {
      seq: exSeq, running: true, finished: false, rewarded: false,
      timeLeft: EX_TIME, last: 0, raf: 0,
      cyclePos: 0, cycleMs: 1300, gauge: 0, jumps: 0,
      combo: 0, maxCombo: 0, cooldown: 0
    };
    byId('ex-marker').style.left = '0%';
    updateExHud();
    exG.last = performance.now();
    exG.raf = requestAnimationFrame(exFrame);
  }

  function updateExHud() {
    var g = exG;
    if (!g) return;
    byId('ex-gauge-num').textContent = String(Math.round(g.gauge));
    byId('ex-count').textContent = String(g.jumps);
    byId('ex-gauge-fill').style.width = g.gauge + '%';
    byId('ex-combo').textContent = '🔥 콤보 ' + g.combo;
    byId('ex-best').textContent = '⭐ 최고 ' + g.maxCombo;
    byId('ex-timefill').style.width = Math.max(0, (g.timeLeft / EX_TIME) * 100) + '%';
  }

  function showExFeedback(text, cls) {
    var el = byId('ex-feedback');
    el.textContent = text;
    el.className = 'ex-feedback ' + (cls || '');
    void el.offsetWidth;
    el.classList.add('is-show');
    clearTimeout(showExFeedback._t);
    showExFeedback._t = setTimeout(function () { if (el) el.classList.remove('is-show'); }, 700);
  }

  function spawnExFx(emojis, count) {
    var layer = byId('ex-fx');
    if (!layer) return;
    for (var i = 0; i < count; i++) {
      (function (idx) {
        var s = document.createElement('span');
        s.className = 'ex-fx__item';
        s.textContent = pick(emojis);
        s.style.left = (38 + Math.random() * 28) + '%';
        s.style.top = (28 + Math.random() * 18) + '%';
        s.style.setProperty('--dx', Math.round(Math.random() * 70 - 35) + 'px');
        s.style.setProperty('--dy', Math.round(-40 - Math.random() * 40) + 'px');
        s.style.animationDelay = (idx * 50) + 'ms';
        layer.appendChild(s);
        setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 950);
      })(i);
    }
  }

  function exMiss(text) {
    var g = exG;
    if (!g || g.finished) return;
    g.combo = 0;
    showExFeedback(text, 'is-miss');
    var pet = byId('ex-pet');
    pet.classList.remove('is-stumble'); void pet.offsetWidth; pet.classList.add('is-stumble');
    Sound.play('missSfx');
    updateExHud();
  }

  function exFrame(now) {
    var g = exG;
    if (!g || !g.running || g.finished) return;
    var dt = Math.min(60, Math.max(1, now - g.last));
    g.last = now;
    g.timeLeft -= dt / 1000;
    if (g.timeLeft <= 0) {
      g.timeLeft = 0;
      updateExHud();
      endExercise();
      return;
    }
    if (g.cooldown > 0) g.cooldown -= dt;
    g.cyclePos += dt / g.cycleMs;
    if (g.cyclePos >= 1) {
      g.cyclePos = 0;
      exMiss('줄에 걸렸다! 😅');
    }
    var pos = g.cyclePos * 100;
    byId('ex-marker').style.left = pos + '%';
    byId('ex-arena').classList.toggle('is-hot', pos >= EX_ZONE_LO && pos <= EX_ZONE_HI);
    updateExHud();
    g.raf = requestAnimationFrame(exFrame);
  }

  function pressExerciseJump() {
    var g = exG;
    if (!g || !g.running || g.finished) return;
    if (g.cooldown > 0) return;
    var pos = g.cyclePos * 100;
    if (pos >= EX_ZONE_LO && pos <= EX_ZONE_HI) {
      var perfect = pos >= EX_SWEET_LO && pos <= EX_SWEET_HI;
      var gain = perfect ? 14 : 10;
      g.gauge = Math.min(100, g.gauge + gain);
      g.jumps += 1;
      g.combo += 1;
      g.maxCombo = Math.max(g.maxCombo, g.combo);
      g.cyclePos = 0;
      g.cycleMs = Math.max(780, g.cycleMs - 22);
      g.cooldown = 150;
      var pet = byId('ex-pet');
      pet.classList.remove('is-jump'); void pet.offsetWidth; pet.classList.add('is-jump');
      showExFeedback(perfect ? '⭐ PERFECT!' : '👍 GOOD!', perfect ? 'is-perfect' : 'is-good');
      spawnExFx(perfect ? ['⭐', '✨'] : ['💦', '✨'], perfect ? 3 : 2);
      flashArena('ex-flash', perfect ? 'is-gold' : 'is-good');
      Sound.play(perfect ? 'perfect' : 'good');
    } else {
      g.combo = 0;
      g.cooldown = 260;
      showExFeedback(pos < EX_ZONE_LO ? '너무 빨라! 😅' : '앗, 늦었어! 😅', 'is-miss');
      var pet2 = byId('ex-pet');
      pet2.classList.remove('is-stumble'); void pet2.offsetWidth; pet2.classList.add('is-stumble');
      Sound.play('missSfx');
    }
    updateExHud();
  }

  function endExercise() {
    var g = exG;
    if (!g || g.finished) return;
    g.finished = true;
    g.running = false;
    cancelAnimationFrame(g.raf);
    byId('ex-arena').classList.remove('is-hot');
    var cur = state.current;
    var ratio = g.gauge / 100;
    var energyGain = Math.round(28 + ratio * 47);
    var hap = Math.round(6 + ratio * 10);
    var exp = Math.round(8 + ratio * 8);
    if (cur && !g.rewarded) {
      g.rewarded = true;
      cur.stats.energy = clamp(cur.stats.energy + energyGain, 0, 100);
      cur.stats.fullness = clamp(cur.stats.fullness - 6, 0, 100);
      cur.stats.happiness = clamp(cur.stats.happiness + hap, 0, 100);
      cur.trainCount = (cur.trainCount || 0) + 1;
      markCare(cur, 'train');
      addExp(cur, exp);
      saveState();
      renderHearts(-1);
      updateDynamic();
    }
    var title;
    if (g.gauge >= 85) title = '🔥 불꽃 줄넘기 달인!';
    else if (g.gauge >= 55) title = '💪 힘이 솟아난다!';
    else if (g.gauge >= 25) title = '🏃 운동 완료!';
    else title = '🏃 운동을 마쳤어!';
    byId('ex-result-title').textContent = title;
    byId('ex-result-text').textContent = '줄넘기 ' + g.jumps + '번 성공! 체력 +' + energyGain +
      ' · 포만감 -6 · 행복 +' + hap + ' · 성장 +' + exp;
    byId('ex-result').hidden = false;
    pendingGameReaction = {
      anim: 'anim-exercise',
      fx: ['💦', '✨', '💪', '⭐'],
      mood: '😆',
      line: pick(['운동 끝! 체력이 펄펄 솟았어! 💪', '후아~ 상쾌해! 힘이 넘쳐! ⚡', '줄넘기 성공! 나 점점 강해지는걸?'])
    };
    Sound.play('charge');
  }

  function closeExercise() {
    if (exG) {
      exG.running = false;
      cancelAnimationFrame(exG.raf);
    }
    exG = null;
    clearTimeout(showExFeedback._t);
    byId('ex-fx').innerHTML = '';
    byId('ex-result').hidden = true;
    byId('ex-arena').classList.remove('is-hot');
    closeModal('modal-exercise');
    Sound.play('click');
    finishGameReturn();
  }

  /* ---------- 13-f. 모험하기 선택 (모험 스네이크 · 포켓볼 버블버블) ---------- */
  function openAdventureMenu() {
    var cur = state.current;
    if (!cur || isEvolving) return;
    if (isModalOpen()) return;
    Sound.play('click');
    openModal('modal-adventure');
  }

  function closeAdventureMenu() {
    closeModal('modal-adventure');
    Sound.play('click');
  }

  /* ---------- 13-g. 운동 미니게임: 모험 스네이크 (3단계 스토리) ----------
     1판 상록숲(동료 5) → 2판 회색체육관(동료 8 · 바위 3 · 황금열매 · 회색배지)
     → 3판 로켓단 결전(동료 10 · 그물 함정 · 피카츄 10만볼트 · 로켓단 격퇴 배지)
     대장(머리) = 지금 키우는 포켓몬, 먹이를 먹으면 1세대 친구가 뒤따라온다. */
  var SNAKE_COLS = 17;
  var SNAKE_ROWS = 12;
  var SNAKE_TRAP_WARN = 0.6;
  var SNAKE_TRAP_LIFE = 4.4;
  var SNAKE_TRAP_TOTAL = SNAKE_TRAP_WARN + 3.8;
  var SNAKE_GOLD_TTL = 5.5;
  var SNAKE_ZAP_TTL = 6.5;
  var SNAKE_DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

  var SNAKE_COMPANIONS = [
    { dexId: 1, name: '이상해씨' }, { dexId: 4, name: '파이리' }, { dexId: 7, name: '꼬부기' },
    { dexId: 25, name: '피카츄' }, { dexId: 12, name: '버터플' }, { dexId: 39, name: '푸린' },
    { dexId: 16, name: '구구' }, { dexId: 10, name: '캐터피' }, { dexId: 35, name: '삐삐' },
    { dexId: 26, name: '라이츄' }, { dexId: 29, name: '니드런♀' }, { dexId: 32, name: '니드런♂' },
    { dexId: 63, name: '캐이시' }, { dexId: 66, name: '알통몬' }, { dexId: 74, name: '꼬마돌' },
    { dexId: 92, name: '고오스' }, { dexId: 172, name: '피츄' }, { dexId: 175, name: '토게피' },
    { dexId: 179, name: '메리프' }, { dexId: 183, name: '마릴' }, { dexId: 220, name: '꾸꾸리' },
    { dexId: 371, name: '아공이' }, { dexId: 252, name: '나무지기' }, { dexId: 152, name: '치코리타' },
    { dexId: 155, name: '브케인' }, { dexId: 158, name: '리아코' }, { dexId: 147, name: '미뇽' },
    { dexId: 113, name: '럭키' }
  ];

  var SNAKE_STAGES = [
    { id: 1, label: '1판', name: '상록숲', goal: 5, stepMs: 420, theme: 'forest',
      intro: '태초마을 출발! 상록숲에서 친구들을 모으자!',
      rocks: [], traps: false, golden: false, zap: false,
      clearEnergy: 6, clearHap: 5, clearExp: 8, badge: null },
    { id: 2, label: '2판', name: '회색체육관', goal: 8, stepMs: 340, theme: 'gym',
      intro: '회색체육관에 도착! 바위를 피해서 친구들을 모으자!',
      rocks: [{ x: 6, y: 2 }, { x: 10, y: 9 }, { x: 13, y: 5 }], traps: false, golden: true, zap: false,
      clearEnergy: 8, clearHap: 6, clearExp: 10, badge: 'gray' },
    { id: 3, label: '3판', name: '로켓단 결전', goal: 10, stepMs: 280, theme: 'rocket',
      intro: '로켓단의 그물 함정을 피해 친구들을 구하자! 피카츄 10만볼트가 도와줄 거야!',
      rocks: [], traps: true, golden: true, zap: true,
      clearEnergy: 12, clearHap: 8, clearExp: 14, badge: 'rocket' }
  ];

  var SNAKE_FOODS = [
    { kind: 'orain', name: '오랭열매' },
    { kind: 'razz', name: '자뭉열매' },
    { kind: 'ball', name: '몬스터볼' }
  ];

  var SNAKE_TAUNTS = [
    '크크, 이 정도로 우리 로켓단을 막겠다고? 나무열매는 우리가 가져간다옹!',
    '냐옹~ 어이쿠, 쿵! 한 번 더 해도 똑같을걸? 야옹!',
    '크크크, 우리 그물 함정에 딱 걸렸다옹! 다음엔 조심하라옹!',
    '그 정도 실력이면 로켓단 화장실 청소 담당이다옹! 크하하!',
    '로켓단은 오늘도 승리! 친구들은 우리가 데려간다옹! 야옹~'
  ];

  var snakeG = null;
  var snakeSeq = 0;
  var snakeImgs = {};

  function snakeImg(dexId) {
    var key = String(dexId);
    if (snakeImgs[key]) return snakeImgs[key];
    var rec = { img: new Image(), ok: false, failed: false };
    rec.img.onload = function () { rec.ok = true; };
    rec.img.onerror = function () {
      if (!rec.failed) {
        rec.failed = true;
        rec.img.src = spriteSrc(dexId);
      }
    };
    rec.img.src = artworkSrc(dexId);
    snakeImgs[key] = rec;
    return rec;
  }

  function preloadSnakeImgs(cur) {
    var sp = speciesAt(cur);
    if (sp) snakeImg(sp.dexId);
    for (var i = 0; i < SNAKE_COMPANIONS.length; i++) snakeImg(SNAKE_COMPANIONS[i].dexId);
    snakeImg(25);
  }

  function openSnakeGame() {
    var cur = state.current;
    if (!cur || isEvolving) return;
    if (!byId('modal-adventure').hidden) closeModal('modal-adventure');
    pendingGameReaction = null;
    Sound.play('click');
    preloadSnakeImgs(cur);
    openModal('modal-snake');
    byId('snake-result-bg').hidden = true;
    startSnakeStage(0, {});
  }

  function startSnakeStage(stageIndex, opts) {
    opts = opts || {};
    var cur = state.current;
    if (!cur) return;
    var st = SNAKE_STAGES[clamp(stageIndex, 0, SNAKE_STAGES.length - 1)];
    if (snakeG) {
      snakeG.running = false;
      cancelAnimationFrame(snakeG.raf);
    }
    snakeSeq += 1;
    var sp = speciesAt(cur);
    var pool = [];
    for (var i = 0; i < SNAKE_COMPANIONS.length; i++) {
      if (!sp || SNAKE_COMPANIONS[i].dexId !== sp.dexId) pool.push(SNAKE_COMPANIONS[i]);
    }
    for (i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    var g = {
      seq: snakeSeq, stageIndex: st.id - 1, stage: st,
      running: false, finished: false, rewarded: false, phase: 'intro',
      segs: [{ x: 4, y: 6 }], prevSegs: [{ x: 4, y: 6 }],
      dir: 'right', dirQueue: [],
      stepAcc: 0, last: 0, raf: 0, time: 0,
      companions: [], score: 0, bonus: 0,
      pool: pool,
      headDex: sp ? sp.dexId : null,
      headName: sp ? sp.name : cur.name,
      rocks: st.rocks.map(function (r) { return { x: r.x, y: r.y }; }),
      food: null, gold: null, zap: null, traps: [],
      goldNext: 4.5 + Math.random() * 2, zapNext: 5 + Math.random() * 2, trapNext: 2.6,
      zapFx: 0, pops: [], geom: null
    };
    snakeG = g;
    g.food = snakeSpawnFood(g);
    byId('snake-result-bg').hidden = true;
    byId('snake-flash').className = 'snake-flash';
    updateSnakeHud(g);
    snakeResize(g);
    if (opts.skipIntro) {
      startSnakeRun();
      return;
    }
    g.phase = 'intro';
    byId('snake-intro-kicker').textContent = st.label + ' · 도전!';
    byId('snake-intro-title').textContent = st.name;
    byId('snake-intro-desc').textContent = st.intro;
    byId('snake-intro-goal').textContent = '🎯 목표: 동료 ' + st.goal + '마리 모으기';
    var tips = [];
    if (st.rocks.length) tips.push('🪨 바위 피하기');
    if (st.golden) tips.push('🌟 황금 나무열매 보너스');
    if (st.traps) tips.push('🕸 로켓단 그물 함정 주의');
    if (st.zap) tips.push('⚡ 피카츄 10만볼트 아이템');
    if ((state.stats.snakeBest || 0) > 0) tips.push('🏆 최고 ' + state.stats.snakeBest + '점');
    byId('snake-intro-tips').textContent = tips.join(' · ');
    byId('snake-intro').hidden = false;
    drawSnake(g, 0);
  }

  function startSnakeRun() {
    var g = snakeG;
    if (!g || g.finished) return;
    byId('snake-intro').hidden = true;
    byId('snake-result-bg').hidden = true;
    g.phase = 'playing';
    g.running = true;
    g.last = performance.now();
    g.stepAcc = 0;
    Sound.play('play');
    g.raf = requestAnimationFrame(snakeFrame);
  }

  function updateSnakeHud(g) {
    if (!g) return;
    byId('snake-stage-chip').textContent = g.stage.label + ' · ' + g.stage.name;
    byId('snake-friends').textContent = String(g.companions.length);
    byId('snake-goal').textContent = String(g.stage.goal);
    byId('snake-score').textContent = String(g.score);
  }

  function snakeInput(dir) {
    var g = snakeG;
    if (!g || g.phase !== 'playing' || g.finished) return;
    if (!SNAKE_DIRS[dir]) return;
    var last = g.dirQueue.length ? g.dirQueue[g.dirQueue.length - 1] : g.dir;
    if (dir === last || snakeIsOpposite(dir, last)) return;
    if (g.dirQueue.length < 2) g.dirQueue.push(dir);
  }

  function snakeIsOpposite(a, b) {
    return (a === 'left' && b === 'right') || (a === 'right' && b === 'left') ||
      (a === 'up' && b === 'down') || (a === 'down' && b === 'up');
  }

  function snakeOnCell(g, x, y) {
    for (var i = 0; i < g.segs.length; i++) {
      if (g.segs[i].x === x && g.segs[i].y === y) return true;
    }
    return false;
  }

  function snakeFreeCell(g, safeFromHead) {
    var used = {};
    function mark(x, y) { used[x + ',' + y] = true; }
    var i;
    for (i = 0; i < g.segs.length; i++) mark(g.segs[i].x, g.segs[i].y);
    for (i = 0; i < g.rocks.length; i++) mark(g.rocks[i].x, g.rocks[i].y);
    if (g.food) mark(g.food.x, g.food.y);
    if (g.gold) mark(g.gold.x, g.gold.y);
    if (g.zap) mark(g.zap.x, g.zap.y);
    for (i = 0; i < g.traps.length; i++) mark(g.traps[i].x, g.traps[i].y);
    var head = g.segs[0];
    if (safeFromHead) {
      var d = SNAKE_DIRS[g.dir] || SNAKE_DIRS.right;
      mark(head.x, head.y);
      mark(head.x + d.x, head.y + d.y);
    }
    var free = [];
    /* 가장자리 벽 칸(0, cols-1, rows-1)에는 절대 스폰하지 않고 안쪽 영역에서만 생성한다 */
    for (var y = 1; y <= SNAKE_ROWS - 2; y++) {
      for (var x = 1; x <= SNAKE_COLS - 2; x++) {
        if (used[x + ',' + y]) continue;
        /* 머리 바로 앞·머리 주변 칸은 함정 스폰 금지 */
        if (safeFromHead && Math.abs(x - head.x) + Math.abs(y - head.y) <= 1) continue;
        free.push({ x: x, y: y });
      }
    }
    if (!free.length) return null;
    return pick(free);
  }

  function snakeSpawnFood(g) {
    var pos = snakeFreeCell(g, false);
    if (!pos) return null;
    var f = pick(SNAKE_FOODS);
    return { x: pos.x, y: pos.y, kind: f.kind, name: f.name };
  }

  function snakeSpawnTrap(g) {
    var pos = snakeFreeCell(g, true);
    if (!pos) return;
    g.traps.push({ x: pos.x, y: pos.y, age: 0, ttl: SNAKE_TRAP_TOTAL, active: false });
  }

  function snakeAddCompanion(g) {
    var comp = g.pool[g.companions.length % g.pool.length];
    g.companions.push(comp);
  }

  function snakePop(g, gx, gy, text, color, ttl) {
    var life = ttl || 0.9;
    g.pops.push({ x: gx + 0.5, y: gy + 0.5, text: text, color: color || '#ffffff', life: life, ttl: life });
  }

  function snakeFlash(cls) {
    var el = byId('snake-flash');
    if (!el) return;
    el.className = 'snake-flash';
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function snakeFrame(now) {
    var g = snakeG;
    if (!g || !g.running || g.finished) return;
    var dt = Math.min(0.05, Math.max(0.001, (now - g.last) / 1000));
    g.last = now;
    g.time += dt;
    snakeUpdate(g, dt);
    if (g.finished) return;
    var stepSec = g.stage.stepMs / 1000;
    g.stepAcc += dt;
    var guard = 0;
    while (g.stepAcc >= stepSec && !g.finished && guard < 3) {
      g.stepAcc -= stepSec;
      snakeStep(g);
      guard++;
    }
    if (g.finished) return;
    var t = clamp(g.stepAcc / stepSec, 0, 1);
    drawSnake(g, t);
    if (g.running) g.raf = requestAnimationFrame(snakeFrame);
  }

  function snakeUpdate(g, dt) {
    var i;
    for (i = g.pops.length - 1; i >= 0; i--) {
      g.pops[i].life -= dt;
      if (g.pops[i].life <= 0) g.pops.splice(i, 1);
    }
    if (g.zapFx > 0) g.zapFx = Math.max(0, g.zapFx - dt);

    if (g.stage.golden) {
      if (g.gold) {
        g.gold.ttl -= dt;
        if (g.gold.ttl <= 0) { g.gold = null; g.goldNext = 6.5 + Math.random() * 3; }
      } else {
        g.goldNext -= dt;
        if (g.goldNext <= 0) {
          var gp = snakeFreeCell(g, false);
          if (gp) g.gold = { x: gp.x, y: gp.y, ttl: SNAKE_GOLD_TTL };
          else g.goldNext = 1.5;
        }
      }
    }

    if (g.stage.zap) {
      if (g.zap) {
        g.zap.ttl -= dt;
        if (g.zap.ttl <= 0) { g.zap = null; g.zapNext = 8.5 + Math.random() * 3.5; }
      } else {
        g.zapNext -= dt;
        if (g.zapNext <= 0) {
          var zp = snakeFreeCell(g, false);
          if (zp) g.zap = { x: zp.x, y: zp.y, ttl: SNAKE_ZAP_TTL };
          else g.zapNext = 1.5;
        }
      }
    }

    if (g.stage.traps) {
      g.trapNext -= dt;
      if (g.trapNext <= 0) {
        if (g.traps.length < 3) {
          var n = (g.traps.length < 2 && Math.random() < 0.5) ? 2 : 1;
          n = Math.min(n, 3 - g.traps.length);
          for (i = 0; i < n; i++) snakeSpawnTrap(g);
        }
        g.trapNext = 3.1 + Math.random() * 1.2;
      }
      for (i = g.traps.length - 1; i >= 0; i--) {
        var tr = g.traps[i];
        tr.age += dt;
        tr.ttl -= dt;
        if (!tr.active && tr.age >= SNAKE_TRAP_WARN) {
          /* 경고 중에 뱀이 그 칸 위에 있으면 함정을 접는다 */
          if (snakeOnCell(g, tr.x, tr.y)) { g.traps.splice(i, 1); continue; }
          tr.active = true;
        }
        if (tr.ttl <= 0) g.traps.splice(i, 1);
      }
    }
  }

  function snakeStep(g) {
    while (g.dirQueue.length) {
      var cand = g.dirQueue.shift();
      if (cand !== g.dir && !snakeIsOpposite(cand, g.dir)) { g.dir = cand; break; }
    }
    var head = g.segs[0];
    var d = SNAKE_DIRS[g.dir];
    var nx = head.x + d.x;
    var ny = head.y + d.y;
    var i;

    if (nx < 0 || ny < 0 || nx >= SNAKE_COLS || ny >= SNAKE_ROWS) { snakeEnd(g, 'wall'); return; }
    for (i = 0; i < g.rocks.length; i++) {
      if (g.rocks[i].x === nx && g.rocks[i].y === ny) { snakeEnd(g, 'rock'); return; }
    }
    for (i = 0; i < g.traps.length; i++) {
      if (g.traps[i].active && g.traps[i].x === nx && g.traps[i].y === ny) { snakeEnd(g, 'trap'); return; }
    }

    var eatFood = !!(g.food && g.food.x === nx && g.food.y === ny);
    var eatGold = !!(g.gold && g.gold.x === nx && g.gold.y === ny);
    var eatZap = !!(g.zap && g.zap.x === nx && g.zap.y === ny);
    var willGrow = eatFood || eatGold;

    var limit = g.segs.length - (willGrow ? 0 : 1);
    for (i = 0; i < limit; i++) {
      if (g.segs[i].x === nx && g.segs[i].y === ny) { snakeEnd(g, 'tail'); return; }
    }

    g.prevSegs = g.segs.map(function (s) { return { x: s.x, y: s.y }; });
    var next = [{ x: nx, y: ny }];
    for (i = 0; i < g.segs.length; i++) next.push({ x: g.segs[i].x, y: g.segs[i].y });
    if (!willGrow) next.pop();
    g.segs = next;

    if (eatZap) {
      g.zap = null;
      g.zapNext = 8.5 + Math.random() * 3.5;
      g.score += 20;
      g.bonus += 20;
      g.zapFx = 0.75;
      g.traps = [];
      snakePop(g, nx, ny, '10만볼트!! ⚡ +20', '#ffe14d', 1.15);
      snakeFlash('is-zap');
      Sound.play('zap');
      updateSnakeHud(g);
    }

    if (eatGold) {
      g.gold = null;
      g.goldNext = 6.5 + Math.random() * 3;
      snakeAddCompanion(g);
      g.score += 30;
      g.bonus += 20;
      snakePop(g, nx, ny, '🌟 황금열매 +30', '#ffe14d', 1.05);
      Sound.play('heart');
      updateSnakeHud(g);
    }

    if (eatFood) {
      var fname = g.food.name;
      g.food = null;
      snakeAddCompanion(g);
      g.score += 10;
      snakePop(g, nx, ny, fname + ' 동료+1', '#ffffff', 0.95);
      Sound.play('snakeEat');
      g.food = snakeSpawnFood(g);
      updateSnakeHud(g);
    }

    if (g.companions.length >= g.stage.goal) snakeEnd(g, 'clear');
  }

  function snakeWinLine(st) {
    var lines = [
      '으악! 저 녀석, 진짜 강하다옹... 오늘도 로켓단은 반짝이며 날아간다~ 야옹!',
      '냐아악~! 이게 무슨 실력이야! 로켓단, 또 반짝하며 날아간다~ 야옹!',
      '잠깐만! 우리가 로켓단인데... 그, 그만두겠다옹! 반짝☆하고 퇴장이다옹!',
      '으아아! 피카츄의 10만볼트보다 무섭다옹! 로켓단은 오늘도 별을 보고 날아간다~'
    ];
    if (st.id === 2) lines.push('으악! 회색배지까지 뺏겼다옹! 로켓단은 반짝이며 도망간다~ 야옹!');
    if (st.id === 3) lines.push('으악! 로켓단 본부가 무너졌다옹...! 오늘도 반짝이며 날아간다~ 야옹! 다시는 안 돌아온다옹!');
    return pick(lines);
  }

  function snakeEnd(g, reason) {
    if (!g || g.finished) return;
    g.finished = true;
    g.running = false;
    g.phase = 'result';
    cancelAnimationFrame(g.raf);
    var st = g.stage;
    var clear = reason === 'clear';
    var cur = state.current;
    var friends = g.companions.length;
    var score = g.score;

    /* 운동하기 보상: 체력 회복(기본 15~30 + 클리어 추가) + 행복도 소폭 + 진화 경험치 보너스 */
    var energyGain = clamp(15 + friends + Math.round(g.bonus * 0.1), 15, 30) + (clear ? st.clearEnergy : 0);
    var hap = clamp(3 + Math.floor(friends * 0.6), 3, 8) + (clear ? st.clearHap : 0);
    var exp = 6 + friends + (clear ? st.clearExp : 0);

    if (cur && !g.rewarded) {
      g.rewarded = true;
      cur.stats.energy = clamp(cur.stats.energy + energyGain, 0, 100);
      cur.stats.fullness = clamp(cur.stats.fullness - 3, 0, 100);
      cur.stats.happiness = clamp(cur.stats.happiness + hap, 0, 100);
      cur.trainCount = (cur.trainCount || 0) + 1;
      markCare(cur, 'train');
      addExp(cur, exp);
      if (clear && st.badge) {
        if (!Array.isArray(cur.badges)) cur.badges = [];
        if (cur.badges.indexOf(st.badge) < 0) cur.badges.push(st.badge);
      }
      if (score > (state.stats.snakeBest || 0)) state.stats.snakeBest = score;
      if (clear && st.id === 3) state.stats.snakeClears = (state.stats.snakeClears || 0) + 1;
      saveState();
      renderHearts(-1);
      updateDynamic();
    }

    var reasons = { wall: '벽에 쿵!', rock: '바위에 부딪혔어!', trap: '로켓단 그물에 걸렸어!', tail: '내 꼬리에 부딪혔어!' };
    var panel = byId('snake-result');
    panel.classList.remove('is-fail', 'is-clear');
    panel.classList.add(clear ? 'is-clear' : 'is-fail');
    var actor = byId('rocket-actor');
    actor.classList.remove('is-taunt', 'is-blastoff');
    void actor.offsetWidth;
    actor.classList.add(clear ? 'is-blastoff' : 'is-taunt');

    byId('rocket-name').textContent = clear ? '로켓단 · 당황' : '로켓단 · 도발';
    byId('rocket-line').textContent = clear ? snakeWinLine(st) : pick(SNAKE_TAUNTS);

    var badgeEl = byId('snake-result-badge');
    if (clear && st.badge) {
      badgeEl.hidden = false;
      badgeEl.innerHTML = '<span class="snake-medal snake-medal--' + st.badge + '">' +
        (st.badge === 'gray' ? '🪨' : '⚡') + '</span><span>' +
        (st.badge === 'gray' ? '회색배지 획득!' : '로켓단 격퇴 배지 획득!') + '</span>';
    } else {
      badgeEl.hidden = true;
      badgeEl.innerHTML = '';
    }

    var title, text;
    if (clear) {
      if (st.id === 3) title = '🏆 로켓단 격퇴! 최종 클리어!';
      else if (st.id === 2) title = '🥈 회색체육관 클리어!';
      else title = '🌳 상록숲 클리어!';
      text = '동료 ' + friends + '마리를 모았어! (점수 ' + score + '점 · 체력 +' + energyGain +
        ' · 행복 +' + hap + ' · 성장 +' + exp + ')';
    } else {
      title = '💥 앗! ' + (reasons[reason] || '여기서 끝!');
      text = '동료 ' + friends + '마리 · 점수 ' + score + '점! 모은 만큼 보상도 챙겼어 (체력 +' + energyGain +
        ' · 행복 +' + hap + ' · 성장 +' + exp + ')';
    }
    byId('snake-result-title').textContent = title;
    byId('snake-result-text').textContent = text;

    var nextBtn = byId('snake-next');
    if (clear && g.stageIndex < SNAKE_STAGES.length - 1) {
      nextBtn.hidden = false;
      nextBtn.textContent = '다음 판 · ' + SNAKE_STAGES[g.stageIndex + 1].name + ' ➡️';
    } else {
      nextBtn.hidden = true;
    }
    byId('snake-retry').hidden = false;
    byId('snake-retry').textContent = '🔄 이 판 다시 도전';
    byId('snake-restart').hidden = g.stageIndex === 0;
    byId('snake-ok').hidden = false;

    byId('snake-result-bg').hidden = false;

    pendingGameReaction = {
      anim: 'anim-exercise',
      fx: clear ? ['⚡', '💪', '✨', '🏅'] : ['💦', '💪', '✨'],
      mood: '😆',
      line: clear
        ? pick(['모험 스네이크 클리어! 체력이 펄펄 솟아! ⚡', '로켓단을 물리쳤어! 정말 멋지다! 🏆', '친구들을 모으고 운동도 완료! 💪'])
        : pick(['모험 스네이크 도전! 다음엔 꼭 이기자! 💪', '체력이 조금 올랐어! 다시 도전해 볼까? ⚡'])
    };

    if (clear) {
      Sound.play('fanfare');
      if (st.badge) Sound.play('heart', 0.35);
    } else {
      snakeFlash('is-crash');
      Sound.play('snakeCrash');
    }
  }

  function closeSnakeGame() {
    if (snakeG) {
      snakeG.running = false;
      cancelAnimationFrame(snakeG.raf);
    }
    snakeG = null;
    byId('snake-result-bg').hidden = true;
    byId('snake-intro').hidden = true;
    closeModal('modal-snake');
    Sound.play('click');
    finishGameReturn();
  }

  /* ---------- 13-h. 모험 스네이크: 캔버스 렌더링 ---------- */
  function snakeRoundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function snakeResize(g) {
    var arena = byId('snake-arena');
    var cv = byId('snake-canvas');
    if (!arena || !cv) return;
    var rect = arena.getBoundingClientRect();
    var w = Math.max(60, Math.round(rect.width));
    var h = Math.max(60, Math.round(rect.height));
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(w * dpr);
    var ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var pad = 6;
    var cell = Math.floor(Math.min((w - pad * 2) / SNAKE_COLS, (h - pad * 2) / SNAKE_ROWS));
    cell = Math.max(8, cell);
    var bw = cell * SNAKE_COLS;
    var bh = cell * SNAKE_ROWS;
    g.geom = {
      w: w, h: h, cell: cell, bw: bw, bh: bh,
      ox: Math.floor((w - bw) / 2), oy: Math.floor((h - bh) / 2), ctx: ctx
    };
  }

  function snakeDrawImg(ctx, dexId, cx, cy, size) {
    if (dexId == null) return;
    var rec = snakeImg(dexId);
    if (rec.ok && rec.img.naturalWidth > 0) {
      ctx.drawImage(rec.img, cx - size / 2, cy - size / 2, size, size);
    } else {
      ctx.fillStyle = '#5a6a88';
      ctx.font = '900 ' + Math.max(9, size * 0.45) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', cx, cy);
    }
  }

  function snakeDrawRock(ctx, cx, cy, r) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.72, r * 0.95, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.95, cy + r * 0.55);
    ctx.lineTo(cx - r * 0.8, cy - r * 0.2);
    ctx.lineTo(cx - r * 0.25, cy - r * 0.82);
    ctx.lineTo(cx + r * 0.45, cy - r * 0.72);
    ctx.lineTo(cx + r * 0.95, cy - r * 0.05);
    ctx.lineTo(cx + r * 0.8, cy + r * 0.6);
    ctx.closePath();
    var grd = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    grd.addColorStop(0, '#c9ced8');
    grd.addColorStop(0.55, '#9aa2b1');
    grd.addColorStop(1, '#6f7888');
    ctx.fillStyle = grd;
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.strokeStyle = '#3d4557';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.5, cy - r * 0.35);
    ctx.lineTo(cx - r * 0.15, cy - r * 0.62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.15, cy + r * 0.1);
    ctx.lineTo(cx + r * 0.45, cy - r * 0.1);
    ctx.stroke();
    ctx.restore();
  }

  function snakeDrawTrap(ctx, cx, cy, c, tr, time) {
    var s = c * 0.86;
    var x = cx - s / 2;
    var y = cy - s / 2;
    ctx.save();
    if (!tr.active) {
      var blink = 0.35 + 0.4 * Math.abs(Math.sin(time * 14));
      snakeRoundRect(ctx, x, y, s, s, c * 0.18);
      ctx.fillStyle = 'rgba(255, 60, 90, ' + blink.toFixed(2) + ')';
      ctx.fill();
      ctx.strokeStyle = '#ffd0d8';
      ctx.lineWidth = Math.max(1.5, c * 0.07);
      ctx.setLineDash([c * 0.16, c * 0.1]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 ' + (c * 0.52) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', cx, cy + c * 0.02);
    } else {
      var pulse = 0.82 + 0.18 * Math.sin(time * 9);
      snakeRoundRect(ctx, x, y, s, s, c * 0.18);
      ctx.fillStyle = 'rgba(225, 29, 72, ' + pulse.toFixed(2) + ')';
      ctx.fill();
      ctx.lineWidth = Math.max(1.8, c * 0.08);
      ctx.strokeStyle = '#ffd0d8';
      ctx.stroke();
      ctx.save();
      snakeRoundRect(ctx, x, y, s, s, c * 0.18);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = Math.max(1.2, c * 0.055);
      var step = c * 0.28;
      for (var d = -s; d <= s * 2; d += step) {
        ctx.beginPath(); ctx.moveTo(x + d, y); ctx.lineTo(x + d + s, y + s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + d, y + s); ctx.lineTo(x + d + s, y); ctx.stroke();
      }
      ctx.restore();
      var ratio = clamp(tr.ttl / SNAKE_TRAP_TOTAL, 0, 1);
      ctx.fillStyle = 'rgba(255,225,77,.95)';
      ctx.fillRect(x + c * 0.1, y + s - c * 0.12, (s - c * 0.2) * ratio, c * 0.07);
    }
    ctx.restore();
  }

  function snakeDrawFood(ctx, cx, cy, r, kind, time, ttl) {
    ctx.save();
    var glow = 0.5 + 0.5 * Math.sin(time * 6);
    if (kind === 'gold') {
      ctx.shadowColor = 'rgba(255, 220, 80, .95)';
      ctx.shadowBlur = r * (0.7 + glow * 0.6);
    }
    if (kind === 'ball') {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, Math.PI * 2); ctx.closePath();
      ctx.fillStyle = '#e84a4a'; ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#26324d';
      ctx.lineWidth = Math.max(2, r * 0.22);
      ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1.8, r * 0.16);
      ctx.strokeStyle = '#26324d'; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.14);
      ctx.strokeStyle = '#26324d'; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
    } else if (kind === 'gold') {
      var gg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.15, cx, cy, r * 1.15);
      gg.addColorStop(0, '#fff7b0');
      gg.addColorStop(0.55, '#ffd23f');
      gg.addColorStop(1, '#e08a2e');
      ctx.beginPath(); ctx.arc(cx, cy + r * 0.05, r, 0, Math.PI * 2);
      ctx.fillStyle = gg; ctx.fill();
      ctx.lineWidth = Math.max(1.6, r * 0.16); ctx.strokeStyle = '#8a5a00'; ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.ellipse(cx + r * 0.35, cy - r * 0.95, r * 0.42, r * 0.2, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = '#58b347'; ctx.fill(); ctx.strokeStyle = '#1e4a1a'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      var sx = cx - r * 0.35, sy = cy - r * 0.25, sr = r * 0.22 * (0.7 + glow * 0.5);
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr); ctx.lineTo(sx + sr * 0.3, sy - sr * 0.3); ctx.lineTo(sx + sr, sy);
      ctx.lineTo(sx + sr * 0.3, sy + sr * 0.3); ctx.lineTo(sx, sy + sr); ctx.lineTo(sx - sr * 0.3, sy + sr * 0.3);
      ctx.lineTo(sx - sr, sy); ctx.lineTo(sx - sr * 0.3, sy - sr * 0.3); ctx.closePath(); ctx.fill();
    } else {
      var c1 = kind === 'orain' ? '#ffc247' : '#5b8def';
      var c2 = kind === 'orain' ? '#ff8a3d' : '#3f5fd6';
      var g1 = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.15, cx, cy, r * 1.15);
      g1.addColorStop(0, kind === 'orain' ? '#fff0c2' : '#d7e4ff');
      g1.addColorStop(0.5, c1);
      g1.addColorStop(1, c2);
      ctx.beginPath(); ctx.arc(cx, cy + r * 0.05, r, 0, Math.PI * 2);
      ctx.fillStyle = g1; ctx.fill();
      ctx.lineWidth = Math.max(1.6, r * 0.16); ctx.strokeStyle = '#26324d'; ctx.stroke();
      if (kind === 'razz') {
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath(); ctx.arc(cx - r * 0.15, cy + r * 0.25, r * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + r * 0.3, cy - r * 0.05, r * 0.11, 0, Math.PI * 2); ctx.fill();
      }
      ctx.beginPath(); ctx.ellipse(cx + r * 0.32, cy - r * 0.92, r * 0.42, r * 0.2, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = '#58b347'; ctx.fill(); ctx.strokeStyle = '#1e4a1a'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx - r * 0.35, cy - r * 0.28, r * 0.2, r * 0.28, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill();
    }
    if (ttl != null) {
      var maxTtl = kind === 'gold' ? SNAKE_GOLD_TTL : SNAKE_ZAP_TTL;
      var frac = clamp(ttl / maxTtl, 0, 1);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = Math.max(1.5, r * 0.14);
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  function snakeDrawZap(ctx, cx, cy, c, time, ttl) {
    var r = c * 0.46;
    ctx.save();
    var pulse = 0.5 + 0.5 * Math.sin(time * 9);
    ctx.shadowColor = 'rgba(255, 225, 60, .95)';
    ctx.shadowBlur = c * (0.45 + pulse * 0.4);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6b0'; ctx.fill();
    ctx.lineWidth = Math.max(2, c * 0.09); ctx.strokeStyle = '#e08a2e'; ctx.stroke();
    ctx.shadowBlur = 0;
    var rec = snakeImg(25);
    if (rec.ok && rec.img.naturalWidth > 0) {
      snakeDrawImg(ctx, 25, cx, cy, r * 1.75);
    } else {
      ctx.fillStyle = '#ffb300';
      ctx.font = '900 ' + (c * 0.62) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⚡', cx, cy);
    }
    ctx.fillStyle = '#ffb300';
    ctx.font = '900 ' + (c * 0.42) + 'px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⚡', cx + r * 0.82, cy - r * 0.72);
    var frac = clamp(ttl / SNAKE_ZAP_TTL, 0, 1);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = Math.max(1.5, c * 0.08);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function snakeDrawBody(ctx, cx, cy, c, comp, idx) {
    var r = c * 0.42;
    ctx.fillStyle = 'rgba(0,0,0,.14)';
    ctx.beginPath(); ctx.arc(cx, cy + r * 0.2, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = idx % 2 ? 'rgba(255,253,244,.95)' : 'rgba(255,243,207,.95)';
    ctx.fill();
    ctx.lineWidth = Math.max(1.8, c * 0.075);
    ctx.strokeStyle = '#26324d';
    ctx.stroke();
    if (comp) snakeDrawImg(ctx, comp.dexId, cx, cy, r * 1.72);
  }

  function snakeDrawHead(ctx, cx, cy, c, g) {
    var r = c * 0.48;
    var bob = Math.sin(g.time * 10) * c * 0.03;
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.78, r * 0.85, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy + bob, r, 0, Math.PI * 2);
    ctx.fillStyle = '#fffdf4'; ctx.fill();
    ctx.lineWidth = Math.max(2, c * 0.09);
    ctx.strokeStyle = '#26324d'; ctx.stroke();
    snakeDrawImg(ctx, g.headDex, cx, cy + bob - r * 0.05, r * 1.65);
    /* 대장 왕관 */
    ctx.save();
    ctx.translate(cx + r * 0.58, cy + bob - r * 1.0);
    ctx.rotate(0.22);
    var cw = r * 0.6;
    var ch = r * 0.5;
    ctx.beginPath();
    ctx.moveTo(-cw, ch * 0.5);
    ctx.lineTo(-cw * 0.95, -ch * 0.45);
    ctx.lineTo(-cw * 0.35, 0);
    ctx.lineTo(0, -ch * 0.7);
    ctx.lineTo(cw * 0.35, 0);
    ctx.lineTo(cw * 0.95, -ch * 0.45);
    ctx.lineTo(cw, ch * 0.5);
    ctx.closePath();
    ctx.fillStyle = '#ffd23f'; ctx.fill();
    ctx.lineWidth = Math.max(1.5, c * 0.06);
    ctx.strokeStyle = '#8a5a00'; ctx.stroke();
    ctx.restore();
  }

  function snakeDrawZapFx(ctx, geo, fx) {
    var alpha = clamp(fx / 0.75, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = '#fff6b0';
    ctx.lineWidth = Math.max(3, geo.cell * 0.16);
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#ffe14d';
    ctx.shadowBlur = 16;
    for (var b = 0; b < 4; b++) {
      var sx = geo.ox + (0.12 + 0.25 * b + Math.random() * 0.1) * geo.bw;
      var x = sx;
      var y = geo.oy + Math.random() * geo.cell;
      ctx.beginPath();
      ctx.moveTo(x, y);
      var steps = 5;
      for (var s = 1; s <= steps; s++) {
        x = sx + (Math.random() * 2 - 1) * geo.cell * 1.3;
        y = geo.oy + (s / steps) * geo.bh;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = alpha * 0.35;
    ctx.fillStyle = '#fff6b0';
    ctx.fillRect(0, 0, geo.w, geo.h);
    ctx.restore();
  }

  function drawSnake(g, t) {
    if (!g || !g.geom) return;
    var geo = g.geom;
    var ctx = geo.ctx;
    var c = geo.cell;
    var ox = geo.ox;
    var oy = geo.oy;
    var st = g.stage;
    var W = geo.w;
    var H = geo.h;
    var x, y;
    ctx.clearRect(0, 0, W, H);

    /* 바깥 배경 */
    ctx.fillStyle = st.theme === 'gym' ? '#6d7686' : (st.theme === 'rocket' ? '#151129' : '#356b2f');
    ctx.fillRect(0, 0, W, H);

    /* 보드 체커와 테마 무늬 */
    var colA = st.theme === 'gym' ? '#d3d8e0' : (st.theme === 'rocket' ? '#322c5c' : '#8ed162');
    var colB = st.theme === 'gym' ? '#bfc5cf' : (st.theme === 'rocket' ? '#2a254f' : '#7cc253');
    var radius = Math.min(14, c * 0.5);
    ctx.save();
    snakeRoundRect(ctx, ox, oy, geo.bw, geo.bh, radius);
    ctx.clip();
    ctx.fillStyle = colB;
    ctx.fillRect(ox, oy, geo.bw, geo.bh);
    for (y = 0; y < SNAKE_ROWS; y++) {
      for (x = 0; x < SNAKE_COLS; x++) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = colA;
          ctx.fillRect(ox + x * c, oy + y * c, c + 0.5, c + 0.5);
        }
      }
    }
    if (st.theme === 'rocket') {
      ctx.fillStyle = 'rgba(225, 29, 72, .3)';
      for (y = 1; y < SNAKE_ROWS; y += 2) {
        for (x = 1; x < SNAKE_COLS; x += 2) {
          ctx.beginPath();
          ctx.arc(ox + (x + 0.5) * c, oy + (y + 0.5) * c, Math.max(1, c * 0.06), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (st.theme === 'forest') {
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      for (y = 0; y < SNAKE_ROWS; y++) {
        for (x = 0; x < SNAKE_COLS; x++) {
          if ((x * 7 + y * 13) % 23 === 0) {
            ctx.beginPath();
            ctx.arc(ox + (x + 0.3) * c, oy + (y + 0.7) * c, Math.max(1, c * 0.09), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else if (st.theme === 'gym') {
      ctx.strokeStyle = 'rgba(38,50,77,.14)';
      ctx.lineWidth = Math.max(1, c * 0.06);
      for (y = 0; y <= SNAKE_ROWS; y += 2) {
        ctx.beginPath(); ctx.moveTo(ox, oy + y * c); ctx.lineTo(ox + geo.bw, oy + y * c); ctx.stroke();
      }
      for (x = 0; x <= SNAKE_COLS; x += 2) {
        ctx.beginPath(); ctx.moveTo(ox + x * c, oy); ctx.lineTo(ox + x * c, oy + geo.bh); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(38,50,77,.2)';
      ctx.beginPath(); ctx.arc(ox + geo.bw / 2, oy + geo.bh / 2, c * 2.2, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ox + geo.bw / 2 - c * 2.2, oy + geo.bh / 2);
      ctx.lineTo(ox + geo.bw / 2 + c * 2.2, oy + geo.bh / 2);
      ctx.stroke();
    }

    /* 장애물 바위 */
    for (var ri = 0; ri < g.rocks.length; ri++) {
      snakeDrawRock(ctx, ox + (g.rocks[ri].x + 0.5) * c, oy + (g.rocks[ri].y + 0.5) * c, c * 0.44);
    }

    /* 로켓단 그물 함정 */
    for (var ti = 0; ti < g.traps.length; ti++) {
      snakeDrawTrap(ctx, ox + (g.traps[ti].x + 0.5) * c, oy + (g.traps[ti].y + 0.5) * c, c, g.traps[ti], g.time);
    }

    /* 먹이 · 황금열매 · 10만볼트 */
    if (g.food) snakeDrawFood(ctx, ox + (g.food.x + 0.5) * c, oy + (g.food.y + 0.5) * c, c * 0.4, g.food.kind, g.time, null);
    if (g.gold) snakeDrawFood(ctx, ox + (g.gold.x + 0.5) * c, oy + (g.gold.y + 0.5) * c, c * 0.42, 'gold', g.time, g.gold.ttl);
    if (g.zap) snakeDrawZap(ctx, ox + (g.zap.x + 0.5) * c, oy + (g.zap.y + 0.5) * c, c, g.time, g.zap.ttl);

    /* 뱀: 꼬리(동료들) → 머리(대장) */
    for (var si = g.segs.length - 1; si >= 1; si--) {
      var to = g.segs[si];
      var from = g.prevSegs[si] || g.prevSegs[g.prevSegs.length - 1] || to;
      var fx = from.x + (to.x - from.x) * t;
      var fy = from.y + (to.y - from.y) * t;
      snakeDrawBody(ctx, ox + (fx + 0.5) * c, oy + (fy + 0.5) * c, c, g.companions[si - 1], si);
    }
    var head = g.segs[0];
    var hfrom = g.prevSegs[0] || head;
    var hx = hfrom.x + (head.x - hfrom.x) * t;
    var hy = hfrom.y + (head.y - hfrom.y) * t;
    snakeDrawHead(ctx, ox + (hx + 0.5) * c, oy + (hy + 0.5) * c, c, g);

    /* 먹이 팝업 */
    for (var pi = 0; pi < g.pops.length; pi++) {
      var p = g.pops[pi];
      var k = 1 - p.life / p.ttl;
      var px = ox + p.x * c;
      var py = oy + (p.y - 0.15 - k * 0.95) * c;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life / (p.ttl * 0.45));
      ctx.font = '900 ' + Math.max(10, c * 0.6) + 'px Pretendard, "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2.5, c * 0.16);
      ctx.strokeStyle = 'rgba(20,26,54,.9)';
      ctx.strokeText(p.text, px, py);
      ctx.fillStyle = p.color || '#ffffff';
      ctx.fillText(p.text, px, py);
      ctx.restore();
    }

    if (g.zapFx > 0) snakeDrawZapFx(ctx, geo, g.zapFx);
    ctx.restore();

    /* 보드 테두리 */
    ctx.lineWidth = 3;
    ctx.strokeStyle = st.theme === 'rocket' ? '#ffd23f' : (st.theme === 'gym' ? '#26324d' : '#1e4a1a');
    snakeRoundRect(ctx, ox + 1.5, oy + 1.5, geo.bw - 3, geo.bh - 3, radius);
    ctx.stroke();
  }

  /* ---------- 13-i. 모험 미니게임: 지우의 포켓볼 버블버블! 로켓단 기지 탈출 ----------
     옆모습 지우가 로켓단 기지 3개 층을 뚫고 갇힌 포켓몬을 구출하는 버블버블 스타일 플랫포머.
     · 1층 로켓단 창고(꼬렛·주뱃) → 2층 전기 실험실(찌리리공·코일 · 수퍼볼)
     → 3층 옥상 헬기장(보스 냐옹 · 부하들 · 피카츄 10만볼트)
     · 포켓볼 방울에 적을 가두고 → 갇힌 방울에 닿으면 톡! 구출 → 전부 구하면 위쪽 EXIT 탈출문이 열린다 */
  var BUBBLE_EXIT_XF = 0.53;
  var BUBBLE_PLATFORMS = [
    { x0: 0.0, x1: 1.0, y: 0.92, ground: true },
    { x0: 0.04, x1: 0.32, y: 0.765 },
    { x0: 0.40, x1: 0.66, y: 0.765 },
    { x0: 0.74, x1: 0.96, y: 0.765 },
    { x0: 0.16, x1: 0.46, y: 0.575 },
    { x0: 0.56, x1: 0.88, y: 0.575 },
    { x0: 0.26, x1: 0.62, y: 0.385 },
    { x0: 0.70, x1: 0.94, y: 0.385 }
  ];

  var BUBBLE_FLOORS = [
    { id: 1, label: '1층', name: '로켓단 창고', theme: 'warehouse',
      clearEnergy: 8, clearHap: 6, clearExp: 10, badge: null,
      enemies: [
        { type: 'rattata', dexId: 19, name: '꼬렛', plat: 1, xf: 0.18, speed: 0.7 },
        { type: 'rattata', dexId: 19, name: '꼬렛', plat: 2, xf: 0.53, speed: 0.72 },
        { type: 'rattata', dexId: 19, name: '꼬렛', plat: 6, xf: 0.40, speed: 0.7 },
        { type: 'zubat', dexId: 41, name: '주뱃', fly: { yf: 0.52, x0f: 0.30, x1f: 0.70, dir: 1 }, speed: 0.72 }
      ],
      items: [] },
    { id: 2, label: '2층', name: '전기 실험실', theme: 'lab',
      clearEnergy: 10, clearHap: 7, clearExp: 12, badge: null,
      enemies: [
        { type: 'voltorb', dexId: 100, name: '찌리리공', plat: 1, xf: 0.14, speed: 0.85 },
        { type: 'voltorb', dexId: 100, name: '찌리리공', plat: 3, xf: 0.84, speed: 0.85 },
        { type: 'voltorb', dexId: 100, name: '찌리리공', plat: 5, xf: 0.65, speed: 0.9 },
        { type: 'magnemite', dexId: 81, name: '코일', fly: { yf: 0.37, x0f: 0.32, x1f: 0.68, dir: -1 }, speed: 0.85 },
        { type: 'magnemite', dexId: 81, name: '코일', fly: { yf: 0.64, x0f: 0.52, x1f: 0.92, dir: 1 }, speed: 0.8 }
      ],
      items: [ { kind: 'superball', xf: 0.29, plat: 4 } ] },
    { id: 3, label: '3층', name: '옥상 헬기장', theme: 'rooftop',
      clearEnergy: 14, clearHap: 9, clearExp: 16, badge: 'escape',
      enemies: [
        { type: 'meowth', dexId: 52, name: '냐옹', plat: 0, xf: 0.36, speed: 1.0, boss: true },
        { type: 'rattata', dexId: 19, name: '꼬렛', plat: 1, xf: 0.16, speed: 0.95 },
        { type: 'zubat', dexId: 41, name: '주뱃', fly: { yf: 0.47, x0f: 0.25, x1f: 0.75, dir: 1 }, speed: 0.9 },
        { type: 'voltorb', dexId: 100, name: '찌리리공', plat: 5, xf: 0.70, speed: 0.95 },
        { type: 'magnemite', dexId: 81, name: '코일', fly: { yf: 0.30, x0f: 0.40, x1f: 0.85, dir: -1 }, speed: 0.9 }
      ],
      items: [ { kind: 'zap', xf: 0.80, plat: 7 } ] }
  ];

  var BUBBLE_TAUNTS = [
    '냐옹~ 포켓볼을 그렇게 던져서야 우리 기지를 탈출할 수 있겠냐옹! 야옹!',
    '크크크, 하트를 다 잃었군! 로켓단 기지에서 쭉~ 쉬어라옹!',
    '우리 부하들이 한 번에 달려들면 지우도 꼼짝 못 한다옹! 냐하하!',
    '이 정도 실력이면 로켓단 헬기장 청소 담당이다옹! 야옹~',
    '아직 멀었구나옹! 다시 도전해 보라옹! 크하하!'
  ];

  function bubbleWinLine(floor) {
    var lines = [
      '으악! 우리 기지가 뚫렸다옹! 로켓단은 오늘도 별을 보고 날아간다~ 야옹!',
      '냐아악~! 지우 녀석, 포켓볼 솜씨가 만만치 않다옹! 반짝하며 퇴장이다옹~',
      '잠깐만! 기지 문이 왜 열린 거냐옹! 이, 이건 반칙이라옹! 야옹~'
    ];
    if (floor && floor.id === 3) lines.push('으악! 옥상 헬기장까지 뚫렸다옹! 로켓단은 반짝하며 날아간다~ 다시는 안 돌아온다옹!');
    return pick(lines);
  }

  var bubbleG = null;
  var bubbleSeq = 0;
  var bubbleBannerTimer = null;

  function bubbleImg(dexId) {
    var rec = snakeImg(dexId);
    return rec;
  }

  function preloadBubbleImgs(cur) {
    var sp = speciesAt(cur);
    if (sp) bubbleImg(sp.dexId);
    bubbleImg(19); bubbleImg(41); bubbleImg(100); bubbleImg(81); bubbleImg(52); bubbleImg(25);
  }

  function bubbleUpdateDims(g) {
    var arena = byId('bubble-arena');
    var cv = byId('bubble-canvas');
    if (!arena || !cv) return;
    var rect = arena.getBoundingClientRect();
    var w = Math.max(200, Math.round(rect.width || 300));
    var h = Math.max(160, Math.round(rect.height || 240));
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    var ctx = cv.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.w = w; g.h = h; g.dpr = dpr; g.ctx = ctx;
    g.plats = BUBBLE_PLATFORMS.map(function (p) {
      return { x0: p.x0 * w, x1: p.x1 * w, y: p.y * h, ground: !!p.ground };
    });
    g.groundY = g.plats[0].y;
    g.enemyBase = clamp(h * 0.15, 26, 52);
    g.ash.h = clamp(h * 0.165, 34, 60);
    g.ash.w = g.ash.h * 0.46;
    var dW = Math.max(w * 0.075, 42);
    var dH = h * 0.17;
    var topPlat = g.plats[6];
    g.exitRect = { x: BUBBLE_EXIT_XF * w, w: dW, h: dH, y: topPlat.y - dH };
  }

  function bubbleResize(g) {
    if (!g) return;
    var oldW = g.w || 1, oldH = g.h || 1;
    bubbleUpdateDims(g);
    if (g.w === oldW && g.h === oldH) return;
    var kx = g.w / oldW, ky = g.h / oldH;
    var a = g.ash;
    a.x *= kx; a.y *= ky; a.vy *= ky;
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      e.x *= kx; e.y *= ky; e.baseY *= ky; e.bx *= kx; e.by *= ky; e.hoverY *= ky;
      e.bounds.x0 *= kx; e.bounds.x1 *= kx;
      e.speed *= ky;
      e.size = g.enemyBase * (e.boss ? 1.4 : 1);
    }
    for (i = 0; i < g.shots.length; i++) {
      var s = g.shots[i]; s.x *= kx; s.y *= ky; s.vx *= kx; s.range *= kx; s.r *= ky;
    }
    for (i = 0; i < g.items.length; i++) {
      var it = g.items[i]; it.x *= kx; it.y *= ky; it.baseY *= ky; it.r *= ky;
    }
    for (i = 0; i < g.pops.length; i++) { g.pops[i].x *= kx; g.pops[i].y *= ky; }
  }

  function bubbleMakeEnemy(g, def, idx) {
    var H = g.h, W = g.w;
    var size = g.enemyBase * (def.boss ? 1.4 : 1);
    var e = {
      def: def, idx: idx, dexId: def.dexId, name: def.name, boss: !!def.boss,
      size: size, state: 'free',
      dir: idx % 2 === 0 ? 1 : -1,
      speed: (def.speed || 1) * H * (def.fly ? 0.20 : (def.boss ? 0.17 : 0.14)),
      phase: idx * 1.7,
      trapT: 0, trapDur: def.boss ? 5.5 : 6.5,
      releaseImmune: 0,
      fly: def.fly || null,
      plat: null, x: 0, y: 0, baseY: 0, bounds: { x0: 0, x1: 0 },
      bx: 0, by: 0, hoverY: 0
    };
    if (def.fly) {
      e.bounds = { x0: def.fly.x0f * W, x1: def.fly.x1f * W };
      e.x = (e.bounds.x0 + e.bounds.x1) * 0.5;
      e.baseY = def.fly.yf * H;
      e.dir = def.fly.dir || 1;
      e.y = e.baseY;
    } else {
      e.plat = g.plats[def.plat || 0];
      e.bounds = { x0: e.plat.x0 + size * 0.5, x1: e.plat.x1 - size * 0.5 };
      if (e.bounds.x1 < e.bounds.x0) { e.bounds.x0 = e.plat.x0; e.bounds.x1 = e.plat.x1; }
      e.x = clamp((def.xf != null ? def.xf : 0.5) * W, e.bounds.x0, e.bounds.x1);
      e.baseY = e.plat.y - size * 0.34;
      e.y = e.baseY;
    }
    e.bx = e.x; e.by = e.y;
    return e;
  }

  function bubblePop(g, x, y, text, color, ttl) {
    var life = ttl || 0.9;
    g.pops.push({ x: x, y: y, text: text, color: color || '#ffffff', life: life, ttl: life });
  }

  function bubbleRing(g, x, y, r, color) {
    g.rings.push({ x: x, y: y, r0: r, life: 0.45, ttl: 0.45, color: color || '#ffffff' });
  }

  function bubbleFlash(cls) {
    var el = byId('bubble-flash');
    if (!el) return;
    el.className = 'bubble-flash';
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function bubbleBanner(text, sticky) {
    var el = byId('bubble-banner');
    if (!el) return;
    clearTimeout(bubbleBannerTimer);
    el.textContent = text;
    el.hidden = false;
    el.classList.remove('is-show');
    void el.offsetWidth;
    el.classList.add('is-show');
    if (!sticky) {
      bubbleBannerTimer = setTimeout(function () {
        var b = byId('bubble-banner');
        if (b) { b.hidden = true; b.classList.remove('is-show'); }
      }, 2300);
    }
  }

  function bubbleBannerHide() {
    clearTimeout(bubbleBannerTimer);
    var el = byId('bubble-banner');
    if (el) { el.hidden = true; el.classList.remove('is-show'); }
  }

  function updateBubbleHud(g) {
    if (!g) return;
    byId('bubble-floor').textContent = g.floor.label + ' · ' + g.floor.name;
    byId('bubble-left').textContent = String(g.remaining);
    var full = clamp(g.hearts, 0, 3);
    var heartsEl = byId('bubble-hearts');
    if (heartsEl) heartsEl.textContent = '❤️'.repeat(full) + '🖤'.repeat(3 - full);
    byId('bubble-score').textContent = String(g.score);
    var pw = byId('bubble-power');
    if (pw) pw.hidden = !g.superBall;
  }

  /* 버블버블 조작 버튼 눌림 상태 초기화 (층 시작·게임 종료·창 전환 시 끊김 방지) */
  function bubbleClearHold() {
    var btns = document.querySelectorAll('.bubble-pad.is-on');
    for (var i = 0; i < btns.length; i++) btns[i].classList.remove('is-on');
    if (bubbleG && bubbleG.input) {
      bubbleG.input.left = false;
      bubbleG.input.right = false;
      bubbleG.input.jump = false;
    }
  }

  function openBubbleGame() {
    var cur = state.current;
    if (!cur || isEvolving) return;
    if (!byId('modal-adventure').hidden) closeModal('modal-adventure');
    pendingGameReaction = null;
    Sound.play('click');
    preloadBubbleImgs(cur);
    openModal('modal-bubble');
    byId('bubble-result-bg').hidden = true;
    startBubbleFloor(0, {});
  }

  function startBubbleFloor(floorIndex, opts) {
    opts = opts || {};
    var cur = state.current;
    if (!cur) return;
    var fi = clamp(floorIndex, 0, BUBBLE_FLOORS.length - 1);
    var floor = BUBBLE_FLOORS[fi];
    bubbleClearHold();
    if (bubbleG) {
      bubbleG.running = false;
      cancelAnimationFrame(bubbleG.raf);
    }
    bubbleSeq += 1;
    byId('bubble-result-bg').hidden = true;
    byId('bubble-flash').className = 'bubble-flash';
    bubbleBannerHide();
    var g = {
      seq: bubbleSeq, floorIndex: fi, floor: floor,
      w: 0, h: 0, dpr: 1, ctx: null, plats: [], groundY: 0, enemyBase: 30, exitRect: null,
      enemies: [], shots: [], items: [], pops: [], rings: [],
      ash: { x: 0, y: 0, vx: 0, vy: 0, w: 20, h: 40, dir: 1, onGround: true, walkPhase: 0, throwT: 0, jumps: 0 },
      hearts: 3, score: 0, remaining: floor.enemies.length,
      time: 0, last: 0, raf: 0, running: false, finished: false, phase: 'playing', rewarded: false,
      exitOpen: false, exitOpenT: 0, superBall: false,
      invuln: 0, zapFx: 0, throwCd: 0,
      input: { left: false, right: false, jump: false }
    };
    bubbleG = g;
    bubbleUpdateDims(g);
    g.ash.x = g.w * 0.11;
    g.ash.y = g.groundY;
    g.ash.dir = 1;
    g.ash.onGround = true;
    for (var i = 0; i < floor.enemies.length; i++) {
      g.enemies.push(bubbleMakeEnemy(g, floor.enemies[i], i));
    }
    for (i = 0; i < floor.items.length; i++) {
      var it = floor.items[i];
      var pl = g.plats[it.plat || 0];
      var r = clamp(g.h * 0.058, 12, 22);
      g.items.push({ kind: it.kind, x: it.xf * g.w, y: pl.y - r * 1.3, r: r, phase: i * 1.9, taken: false, bob: 0 });
    }
    updateBubbleHud(g);
    var bannerText = floor.label + ' · ' + floor.name + ' — ';
    if (floor.id === 1) bannerText += '갇힌 포켓몬을 구출하자!';
    else if (floor.id === 2) bannerText += '수퍼볼을 먹으면 포켓볼이 강해져!';
    else bannerText += '보스 냐옹을 잡고 EXIT로 탈출!';
    bubbleBanner(bannerText, false);
    drawBubble(g, 0);
    g.running = true;
    g.last = performance.now();
    g.raf = requestAnimationFrame(bubbleFrame);
  }

  function bubbleFrame(now) {
    var g = bubbleG;
    if (!g || !g.running || g.finished) return;
    var dt = Math.min(0.05, Math.max(0.001, (now - g.last) / 1000));
    g.last = now;
    g.time += dt;
    bubbleUpdate(g, dt);
    if (g.finished) return;
    drawBubble(g, g.time);
    if (g.running) g.raf = requestAnimationFrame(bubbleFrame);
  }

  function bubbleHitsAsh(g, cx, cy, r) {
    var a = g.ash;
    var hw = a.w * 0.42;
    var top = a.y - a.h * 0.92;
    var bot = a.y - a.h * 0.04;
    var nx = clamp(cx, a.x - hw, a.x + hw);
    var ny = clamp(cy, top, bot);
    var dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  }

  function bubbleThrow() {
    var g = bubbleG;
    if (!g || g.finished || !g.running) return;
    if (g.throwCd > 0) return;
    var a = g.ash;
    a.throwT = 0.22;
    g.throwCd = g.superBall ? 0.34 : 0.46;
    var dir = a.dir;
    var speed = g.w * (g.superBall ? 1.45 : 1.08);
    var range = g.w * (g.superBall ? 0.62 : 0.42);
    var r = a.h * (g.superBall ? 0.085 : 0.075);
    g.shots.push({
      x: a.x + dir * (a.w * 0.55 + r * 0.5),
      y: a.y - a.h * 0.55,
      vx: dir * speed, dir: dir, traveled: 0, range: range, r: r, t: 0, super: g.superBall
    });
    Sound.play('pop');
  }

  function bubbleTrapEnemy(g, e, fromZap) {
    if (!e || e.state !== 'free') return;
    e.state = 'trapped';
    e.trapT = 0;
    e.bx = e.x;
    e.by = e.y;
    e.hoverY = clamp(e.baseY - g.h * 0.11, g.h * 0.13, g.h * 0.80);
    g.score += 10;
    bubblePop(g, e.x, e.y - e.size * 0.4, fromZap ? '갇혔다! ⚡' : '갇혔다!', '#ffe14d', 0.8);
    if (!fromZap) Sound.play('snakeEat');
    updateBubbleHud(g);
  }

  function bubbleCaptureEnemy(g, e) {
    if (!e || e.state !== 'trapped') return;
    e.state = 'caught';
    g.remaining = Math.max(0, g.remaining - 1);
    var pts = e.boss ? 300 : 100;
    g.score += pts;
    bubblePop(g, e.bx, e.by - e.size * 0.3, '톡! 구출 +' + pts, '#ffffff', 1.0);
    bubbleRing(g, e.bx, e.by, e.size * 0.6, '#bfeaff');
    Sound.play('perfect');
    bubbleFlash('is-good');
    updateBubbleHud(g);
    if (g.remaining <= 0 && !g.exitOpen) {
      g.exitOpen = true;
      g.exitOpenT = g.time;
      bubbleBanner('✨ EXIT 탈출문이 열렸어요! 맨 위 문으로 가자! ✨', true);
      Sound.play('charge');
    }
  }

  function bubbleHurtAsh(g, e) {
    g.hearts = Math.max(0, g.hearts - 1);
    g.invuln = 1.6;
    var a = g.ash;
    var away = a.x < e.x ? -1 : 1;
    a.x = clamp(a.x + away * g.w * 0.07, a.w * 0.55, g.w - a.w * 0.55);
    a.vy = -g.h * 0.45;
    a.onGround = false;
    bubblePop(g, a.x, a.y - a.h * 1.05, '앗! 하트 -1', '#ff8aa8', 0.95);
    bubbleFlash('is-bad');
    Sound.play('error');
    updateBubbleHud(g);
    if (g.hearts <= 0) bubbleEnd(g, 'fail');
  }

  function bubbleTakeItem(g, it) {
    if (!it || it.taken) return;
    it.taken = true;
    if (it.kind === 'superball') {
      g.superBall = true;
      g.score += 30;
      bubblePop(g, it.x, it.y - it.r * 1.5, '수퍼볼! 포켓볼 강화 ✨', '#9fd4ff', 1.15);
      Sound.play('charge');
      bubbleFlash('is-gold');
    } else if (it.kind === 'zap') {
      g.score += 50;
      g.zapFx = 0.95;
      bubblePop(g, it.x, it.y - it.r * 1.5, '피카츄 10만볼트!! ⚡', '#ffe14d', 1.25);
      Sound.play('zap');
      bubbleFlash('is-zap');
      for (var i = 0; i < g.enemies.length; i++) {
        if (g.enemies[i].state === 'free') bubbleTrapEnemy(g, g.enemies[i], true);
      }
    }
    updateBubbleHud(g);
  }

  function bubbleUpdate(g, dt) {
    var W = g.w, H = g.h, a = g.ash, i, j;
    if (g.invuln > 0) g.invuln = Math.max(0, g.invuln - dt);
    if (g.zapFx > 0) g.zapFx = Math.max(0, g.zapFx - dt);
    if (g.throwCd > 0) g.throwCd = Math.max(0, g.throwCd - dt);
    if (a.throwT > 0) a.throwT = Math.max(0, a.throwT - dt);
    for (i = g.pops.length - 1; i >= 0; i--) {
      g.pops[i].life -= dt;
      if (g.pops[i].life <= 0) g.pops.splice(i, 1);
    }
    for (i = g.rings.length - 1; i >= 0; i--) {
      g.rings[i].life -= dt;
      if (g.rings[i].life <= 0) g.rings.splice(i, 1);
    }

    /* 지우 좌우 이동 */
    var move = (g.input.right ? 1 : 0) - (g.input.left ? 1 : 0);
    a.vx = 0;
    if (move !== 0) {
      a.dir = move > 0 ? 1 : -1;
      a.vx = move * H * 0.78;
      a.walkPhase += dt * 11;
    } else {
      a.walkPhase = 0;
    }
    a.x = clamp(a.x + a.vx * dt, a.w * 0.55, W - a.w * 0.55);

    /* 발판 지지 · 점프 · 착륙 */
    if (a.onGround) {
      var supported = false;
      for (i = 0; i < g.plats.length; i++) {
        var pp = g.plats[i];
        if (Math.abs(pp.y - a.y) < 1.5 && a.x + a.w * 0.25 >= pp.x0 && a.x - a.w * 0.25 <= pp.x1) { supported = true; break; }
      }
      if (!supported) a.onGround = false;
    }
    if (g.input.jump && a.onGround) {
      a.vy = -H * 1.12;
      a.onGround = false;
      a.jumps = (a.jumps || 0) + 1;
      Sound.play('jump');
    }
    if (!a.onGround) {
      a.vy += H * 2.7 * dt;
      if (a.vy > H * 1.7) a.vy = H * 1.7;
      var prevY = a.y;
      a.y += a.vy * dt;
      if (a.vy >= 0) {
        var land = null;
        for (i = 0; i < g.plats.length; i++) {
          var pl = g.plats[i];
          if (prevY <= pl.y + 0.5 && a.y >= pl.y && a.x + a.w * 0.22 >= pl.x0 && a.x - a.w * 0.22 <= pl.x1) {
            if (!land || pl.y < land.y) land = pl;
          }
        }
        if (land) { a.y = land.y; a.vy = 0; a.onGround = true; }
      }
      if (a.y > H + 40) { a.y = g.groundY; a.vy = 0; a.onGround = true; }
    }

    /* 포켓볼 방울(발사체) */
    for (i = g.shots.length - 1; i >= 0; i--) {
      var s = g.shots[i];
      s.t += dt;
      var stepx = s.vx * dt;
      s.x += stepx;
      s.traveled += Math.abs(stepx);
      if (s.traveled >= s.range || s.x < -20 || s.x > W + 20) { g.shots.splice(i, 1); continue; }
      var hit = null;
      for (j = 0; j < g.enemies.length; j++) {
        var e0 = g.enemies[j];
        if (e0.state !== 'free' || e0.releaseImmune > 0.4) continue;
        if (Math.abs(e0.x - s.x) <= e0.size * 0.42 + s.r * 0.7 && Math.abs(e0.y - s.y) <= e0.size * 0.46 + s.r * 0.7) { hit = e0; break; }
      }
      if (hit) { bubbleTrapEnemy(g, hit, false); g.shots.splice(i, 1); }
    }

    /* 적 포켓몬 */
    for (i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (e.state === 'caught') continue;
      if (e.state === 'trapped') {
        e.trapT += dt;
        e.by += (e.hoverY - e.by) * Math.min(1, dt * 3.2);
        e.bx = e.x + Math.sin(g.time * 1.5 + e.phase) * W * 0.016;
        if (e.trapT >= e.trapDur) {
          e.state = 'free'; e.releaseImmune = 0.9; e.bx = e.x; e.by = e.y;
          bubblePop(g, e.x, e.y - e.size * 0.35, '앗, 풀렸다!', '#ffd0d8', 0.85);
          Sound.play('missSfx');
        } else {
          var br = e.size * 0.72;
          if (bubbleHitsAsh(g, e.bx, e.by + Math.sin(g.time * 2.3 + e.phase) * H * 0.008, br * 0.8)) bubbleCaptureEnemy(g, e);
        }
        continue;
      }
      if (e.releaseImmune > 0) e.releaseImmune = Math.max(0, e.releaseImmune - dt);
      e.x += e.dir * e.speed * dt;
      if (e.x <= e.bounds.x0) { e.x = e.bounds.x0; e.dir = 1; }
      if (e.x >= e.bounds.x1) { e.x = e.bounds.x1; e.dir = -1; }
      if (e.fly) e.y = e.baseY + Math.sin(g.time * 2.6 + e.phase) * H * 0.026;
      else e.y = e.baseY;
      if (g.invuln <= 0 && e.releaseImmune <= 0 && bubbleHitsAsh(g, e.x, e.y, e.size * 0.34)) {
        bubbleHurtAsh(g, e);
        if (g.finished) return;
      }
    }

    /* 아이템 */
    for (i = 0; i < g.items.length; i++) {
      var it = g.items[i];
      if (it.taken) continue;
      it.bob = Math.sin(g.time * 3.2 + it.phase) * H * 0.012;
      if (bubbleHitsAsh(g, it.x, it.y + it.bob, it.r * 0.78)) bubbleTakeItem(g, it);
    }

    /* EXIT 탈출문 */
    if (g.exitOpen && !g.finished) {
      var d = g.exitRect;
      if (a.x >= d.x - d.w * 0.55 && a.x <= d.x + d.w * 0.55 &&
          a.y <= d.y + d.h + 4 && a.y >= d.y + d.h * 0.35) {
        bubbleEnd(g, 'clear');
      }
    }
  }

  function bubbleEnd(g, reason) {
    if (!g || g.finished) return;
    g.finished = true;
    g.running = false;
    g.phase = 'result';
    cancelAnimationFrame(g.raf);
    bubbleBannerHide();
    var floor = g.floor;
    var clear = reason === 'clear';
    var cur = state.current;
    var caught = Math.max(0, floor.enemies.length - g.remaining);
    var score = g.score;

    var energyGain = clamp(4 + caught * 3, 4, 18) + (clear ? floor.clearEnergy : 0);
    var hap = clamp(2 + caught, 2, 8) + (clear ? floor.clearHap : 0);
    var exp = 4 + caught * 2 + (clear ? floor.clearExp : 0);

    if (cur && !g.rewarded) {
      g.rewarded = true;
      cur.stats.energy = clamp(cur.stats.energy + energyGain, 0, 100);
      cur.stats.fullness = clamp(cur.stats.fullness - 3, 0, 100);
      cur.stats.happiness = clamp(cur.stats.happiness + hap, 0, 100);
      cur.trainCount = (cur.trainCount || 0) + 1;
      markCare(cur, 'adventure');
      addExp(cur, exp);
      if (clear && floor.badge === 'escape') {
        if (!Array.isArray(cur.badges)) cur.badges = [];
        if (cur.badges.indexOf('escape') < 0) cur.badges.push('escape');
      }
      if (score > (state.stats.bubbleBest || 0)) state.stats.bubbleBest = score;
      if (clear && floor.id === 3) state.stats.bubbleClears = (state.stats.bubbleClears || 0) + 1;
      saveState();
      renderHearts(-1);
      updateDynamic();
    }

    var panel = byId('bubble-result');
    panel.classList.remove('is-fail', 'is-clear');
    panel.classList.add(clear ? 'is-clear' : 'is-fail');
    var actor = byId('bubble-rocket-actor');
    actor.classList.remove('is-taunt', 'is-blastoff');
    void actor.offsetWidth;
    actor.classList.add(clear ? 'is-blastoff' : 'is-taunt');

    byId('bubble-rocket-name').textContent = clear ? '로켓단 · 당황' : '로켓단 · 도발';
    byId('bubble-rocket-line').textContent = clear ? bubbleWinLine(floor) : pick(BUBBLE_TAUNTS);

    var badgeEl = byId('bubble-result-badge');
    if (clear && floor.badge === 'escape') {
      badgeEl.hidden = false;
      badgeEl.innerHTML = '<span class="snake-medal snake-medal--escape">🚁</span><span>기지 탈출 배지 획득!</span>';
    } else {
      badgeEl.hidden = true;
      badgeEl.innerHTML = '';
    }

    var title, text;
    if (clear) {
      if (floor.id === 3) title = '🏆 로켓단 기지 탈출 성공!!';
      else title = '🏆 ' + floor.label + ' 탈출 성공!';
      text = '포켓몬 ' + caught + '마리 모두 구출! (점수 ' + score + '점 · 체력 +' + energyGain +
        ' · 행복 +' + hap + ' · 성장 +' + exp + ')';
    } else {
      title = '💥 앗! 하트를 다 잃었어!';
      text = '포켓몬 ' + caught + '마리 구출 · 점수 ' + score + '점! 구한 만큼 보상도 챙겼어 (체력 +' + energyGain +
        ' · 행복 +' + hap + ' · 성장 +' + exp + ')';
    }
    byId('bubble-result-title').textContent = title;
    byId('bubble-result-text').textContent = text;

    var nextBtn = byId('bubble-next');
    if (clear && g.floorIndex < BUBBLE_FLOORS.length - 1) {
      nextBtn.hidden = false;
      nextBtn.textContent = '다음 층 · ' + BUBBLE_FLOORS[g.floorIndex + 1].label + ' ' + BUBBLE_FLOORS[g.floorIndex + 1].name + ' ➡️';
    } else {
      nextBtn.hidden = true;
    }
    byId('bubble-retry').hidden = false;
    byId('bubble-retry').textContent = '🔄 이 층 다시 도전';
    byId('bubble-restart').hidden = g.floorIndex === 0;
    byId('bubble-ok').hidden = false;
    byId('bubble-result-bg').hidden = false;

    pendingGameReaction = {
      anim: 'anim-exercise',
      fx: clear ? ['⚡', '💪', '✨', '🏅'] : ['💦', '💪', '✨'],
      mood: '😆',
      line: clear
        ? pick(['기지를 탈출했어! 체력이 펄펄 솟아! ⚡', '포켓몬들을 구출했어! 정말 멋지다! 🏆', 'EXIT 탈출 성공! 나 점점 강해지는걸? 💪'])
        : pick(['버블버블 도전! 다음엔 꼭 탈출하자! 💪', '하트가 다 떨어졌어! 다시 도전해 볼까? ⚡'])
    };

    if (clear) {
      Sound.play('fanfare');
      if (floor.badge) Sound.play('heart', 0.35);
    } else {
      bubbleFlash('is-bad');
      Sound.play('snakeCrash');
    }
  }

  function closeBubbleGame() {
    bubbleClearHold();
    if (bubbleG) {
      bubbleG.running = false;
      cancelAnimationFrame(bubbleG.raf);
    }
    bubbleG = null;
    bubbleBannerHide();
    byId('bubble-result-bg').hidden = true;
    byId('bubble-flash').className = 'bubble-flash';
    closeModal('modal-bubble');
    Sound.play('click');
    finishGameReturn();
  }

  /* ---------- 13-j. 포켓볼 버블버블: 캔버스 그리기 ---------- */
  function bubbleDrawPokeball(ctx, cx, cy, r) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, Math.PI * 2); ctx.closePath();
    ctx.fillStyle = '#e84a4a'; ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#26324d';
    ctx.lineWidth = Math.max(1.2, r * 0.2);
    ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1.2, r * 0.18); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function bubbleDrawBg(ctx, g, t) {
    var W = g.w, H = g.h, th = g.floor.theme, i, y;
    if (th === 'warehouse') {
      var g1 = ctx.createLinearGradient(0, 0, 0, H);
      g1.addColorStop(0, '#20284c'); g1.addColorStop(1, '#3b2e48');
      ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,.055)'; ctx.lineWidth = 1;
      for (y = 0; y < H * 0.92; y += H * 0.075) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      for (i = 0; i < 14; i++) {
        var bx = (i % 4) * W * 0.27 + ((Math.floor(i / 4) % 2) ? W * 0.13 : 0);
        var byy = Math.floor(i / 4) * H * 0.15;
        ctx.fillStyle = 'rgba(255,255,255,.035)';
        ctx.fillRect(bx, byy + H * 0.04, W * 0.11, H * 0.065);
      }
      /* 상자 실루엣 */
      ctx.fillStyle = 'rgba(118,80,48,.42)';
      snakeRoundRect(ctx, W * 0.04, H * 0.60, W * 0.13, H * 0.13, 4); ctx.fill();
      snakeRoundRect(ctx, W * 0.07, H * 0.51, W * 0.09, H * 0.09, 4); ctx.fill();
      ctx.fillStyle = 'rgba(145,100,60,.36)';
      snakeRoundRect(ctx, W * 0.80, H * 0.64, W * 0.14, H * 0.11, 4); ctx.fill();
      snakeRoundRect(ctx, W * 0.84, H * 0.56, W * 0.08, H * 0.08, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,225,160,.22)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(W * 0.045, H * 0.60); ctx.lineTo(W * 0.165, H * 0.73); ctx.moveTo(W * 0.165, H * 0.60); ctx.lineTo(W * 0.045, H * 0.73); ctx.stroke();
      /* 천장 램프 빛 */
      var lg = ctx.createRadialGradient(W * 0.5, 0, 4, W * 0.5, 0, H * 0.55);
      lg.addColorStop(0, 'rgba(255,235,170,.22)'); lg.addColorStop(1, 'rgba(255,235,170,0)');
      ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H * 0.6);
    } else if (th === 'lab') {
      var g2 = ctx.createLinearGradient(0, 0, 0, H);
      g2.addColorStop(0, '#0c2a3a'); g2.addColorStop(1, '#123f52');
      ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(120,230,255,.09)'; ctx.lineWidth = 1;
      for (i = 0; i <= 10; i++) {
        ctx.beginPath(); ctx.moveTo(W * i / 10, 0); ctx.lineTo(W * i / 10, H * 0.92); ctx.stroke();
      }
      for (i = 0; i <= 6; i++) {
        ctx.beginPath(); ctx.moveTo(0, H * 0.92 * i / 6); ctx.lineTo(W, H * 0.92 * i / 6); ctx.stroke();
      }
      /* 실험실 유리관 */
      var tubePulse = 0.55 + 0.25 * Math.sin(t * 2.2);
      for (i = 0; i < 4; i++) {
        var tx = W * (0.08 + i * 0.26);
        ctx.fillStyle = 'rgba(110,230,255,' + (0.10 + (i % 2) * 0.05) + ')'; snakeRoundRect(ctx, tx, H * 0.10, W * 0.07, H * 0.30, W * 0.035); ctx.fill();
        ctx.strokeStyle = 'rgba(150,240,255,' + (0.25 + tubePulse * 0.15) + ')'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = 'rgba(140,255,220,' + (0.35 + tubePulse * 0.25) + ')'; ctx.beginPath(); ctx.arc(tx + W * 0.035, H * 0.16 + (i % 2) * H * 0.05, Math.max(2, W * 0.012), 0, Math.PI * 2); ctx.fill();
      }
      /* 번개 스파크 점 */
      for (i = 0; i < 10; i++) {
        var sx = ((i * 37) % 100) / 100 * W;
        var sy = ((i * 61) % 70) / 100 * H + Math.sin(t * 3 + i) * 4;
        ctx.fillStyle = 'rgba(180,250,255,.25)'; ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      /* 옥상 헬기장: 밤하늘 */
      var g3 = ctx.createLinearGradient(0, 0, 0, H);
      g3.addColorStop(0, '#070c26'); g3.addColorStop(0.62, '#1b2a5c'); g3.addColorStop(1, '#33407a');
      ctx.fillStyle = g3; ctx.fillRect(0, 0, W, H);
      for (i = 0; i < 30; i++) {
        var stx = ((i * 73) % 100) / 100 * W;
        var sty = ((i * 47) % 100) / 100 * H * 0.58;
        var tw = 0.35 + 0.4 * Math.abs(Math.sin(t * 1.6 + i));
        ctx.fillStyle = 'rgba(255,255,255,' + tw.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(stx, sty, (i % 3 === 0 ? 1.8 : 1.1), 0, Math.PI * 2); ctx.fill();
      }
      /* 달 */
      ctx.fillStyle = 'rgba(255,246,208,.9)'; ctx.beginPath(); ctx.arc(W * 0.84, H * 0.17, Math.min(W, H) * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,246,208,.16)'; ctx.beginPath(); ctx.arc(W * 0.84, H * 0.17, Math.min(W, H) * 0.12, 0, Math.PI * 2); ctx.fill();
      /* 도시 스카이라인 */
      ctx.fillStyle = 'rgba(10,16,44,.8)';
      for (i = 0; i < 9; i++) {
        var bw = W * (0.08 + ((i * 13) % 5) * 0.012);
        var bh = H * (0.10 + ((i * 29) % 6) * 0.03);
        ctx.fillRect(W * i / 9 - bw * 0.1, H * 0.92 - bh - H * 0.06, bw, bh + H * 0.06);
      }
      ctx.fillStyle = 'rgba(255,225,120,.45)';
      for (i = 0; i < 18; i++) ctx.fillRect(((i * 41) % 96) / 100 * W, H * (0.62 + ((i * 17) % 22) / 100), 3, 4);
    }
  }

  function bubbleDrawPlatform(ctx, g, p) {
    var th = g.floor.theme;
    var W = g.w, H = g.h;
    var x = p.x0, w = p.x1 - p.x0, y = p.y;
    ctx.save();
    if (p.ground) {
      var h = H - y + 2;
      var grd = ctx.createLinearGradient(0, y, 0, H);
      if (th === 'warehouse') { grd.addColorStop(0, '#8a5f3a'); grd.addColorStop(1, '#4a3020'); }
      else if (th === 'lab') { grd.addColorStop(0, '#4f8599'); grd.addColorStop(1, '#22475a'); }
      else { grd.addColorStop(0, '#4d567a'); grd.addColorStop(1, '#232948'); }
      ctx.fillStyle = grd; ctx.fillRect(x, y, w, h);
      /* 윗면 하이라이트 */
      ctx.fillStyle = th === 'warehouse' ? '#c98d55' : (th === 'lab' ? '#9fe8f5' : '#aab6e0');
      ctx.fillRect(x, y, w, Math.max(3, H * 0.014));
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
      if (th === 'rooftop') {
        /* 헬기장 H 원형 표시 */
        ctx.strokeStyle = 'rgba(255,225,77,.45)'; ctx.lineWidth = Math.max(2, H * 0.01);
        ctx.beginPath(); ctx.ellipse(W * 0.5, y + h * 0.55, W * 0.16, h * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,225,77,.5)'; ctx.font = '900 ' + Math.max(14, H * 0.06) + 'px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', W * 0.5, y + h * 0.55);
      } else if (th === 'lab') {
        ctx.strokeStyle = 'rgba(120,240,255,.25)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, y + h * 0.5); ctx.lineTo(x + w, y + h * 0.5); ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1.5;
        for (var lx = x + W * 0.08; lx < x + w; lx += W * 0.08) {
          ctx.beginPath(); ctx.moveTo(lx, y + 2); ctx.lineTo(lx, H); ctx.stroke();
        }
      }
    } else {
      var ph = Math.max(6, H * 0.032);
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3;
      snakeRoundRect(ctx, x, y, w, ph, ph * 0.5);
      var grd2 = ctx.createLinearGradient(0, y, 0, y + ph);
      if (th === 'warehouse') { grd2.addColorStop(0, '#c98a55'); grd2.addColorStop(1, '#7a4f2c'); }
      else if (th === 'lab') { grd2.addColorStop(0, '#9fe8f5'); grd2.addColorStop(1, '#3f7388'); }
      else { grd2.addColorStop(0, '#aab6e0'); grd2.addColorStop(1, '#4a5279'); }
      ctx.fillStyle = grd2; ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(20,26,54,.55)'; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      snakeRoundRect(ctx, x + ph * 0.35, y + ph * 0.18, w - ph * 0.7, Math.max(1.5, ph * 0.18), ph * 0.09); ctx.fill();
    }
    ctx.restore();
  }

  function bubbleDrawItem(ctx, g, it, t) {
    var cx = it.x, cy = it.y + it.bob, r = it.r;
    ctx.save();
    var pulse = 0.5 + 0.5 * Math.sin(t * 5 + it.phase);
    if (it.kind === 'superball') {
      ctx.shadowColor = 'rgba(90,180,255,.95)'; ctx.shadowBlur = r * (0.8 + pulse * 0.7);
      var gr = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.35, r * 0.1, cx, cy, r * 1.05);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#8fd4ff'); gr.addColorStop(0.8, '#2f8be0'); gr.addColorStop(1, '#1656a8');
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = gr; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1.6, r * 0.14); ctx.strokeStyle = '#26324d'; ctx.stroke();
      ctx.strokeStyle = '#e84a4a'; ctx.lineWidth = Math.max(2, r * 0.2);
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.68, -0.4, 0.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.68, Math.PI - 0.4, Math.PI + 0.4); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.beginPath(); ctx.ellipse(cx - r * 0.35, cy - r * 0.4, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.font = '900 ' + Math.max(10, r * 0.72) + 'px Pretendard, "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = Math.max(2.5, r * 0.28); ctx.strokeStyle = 'rgba(20,26,54,.9)';
      ctx.strokeText('수퍼볼', cx, cy - r * 1.25);
      ctx.fillStyle = '#9fdcff'; ctx.fillText('수퍼볼', cx, cy - r * 1.25);
    } else {
      ctx.shadowColor = 'rgba(255,225,60,.95)'; ctx.shadowBlur = r * (1.0 + pulse * 0.8);
      var gr2 = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * 1.1);
      gr2.addColorStop(0, '#fffbe0'); gr2.addColorStop(0.55, '#ffe14d'); gr2.addColorStop(1, '#ff9f1c');
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.06, 0, Math.PI * 2); ctx.fillStyle = gr2; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1.8, r * 0.14); ctx.strokeStyle = '#8a5a00'; ctx.stroke();
      snakeDrawImg(ctx, 25, cx, cy, r * 1.6);
      var bx = cx + r * 0.82, by = cy - r * 0.84;
      ctx.fillStyle = '#ffb300'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx - r * 0.32, by + r * 0.58); ctx.lineTo(bx - r * 0.06, by + r * 0.58);
      ctx.lineTo(bx - r * 0.24, by + r * 1.12); ctx.lineTo(bx + r * 0.3, by + r * 0.42); ctx.lineTo(bx + r * 0.04, by + r * 0.42);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.font = '900 ' + Math.max(10, r * 0.72) + 'px Pretendard, "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = Math.max(2.5, r * 0.28); ctx.strokeStyle = 'rgba(20,26,54,.9)';
      ctx.strokeText('10만볼트', cx, cy - r * 1.45);
      ctx.fillStyle = '#ffe14d'; ctx.fillText('10만볼트', cx, cy - r * 1.45);
    }
    ctx.restore();
  }

  function bubbleDrawExit(ctx, g, t) {
    if (!g.exitOpen) return;
    var d = g.exitRect;
    var H = g.h;
    var pulse = 0.5 + 0.5 * Math.sin(t * 5);
    ctx.save();
    /* EXIT 표지판 */
    var sw = Math.max(d.w * 1.15, d.w + 12);
    var sh = H * 0.042;
    snakeRoundRect(ctx, d.x - sw / 2, d.y - sh - 3, sw, sh, sh * 0.4);
    ctx.fillStyle = '#1e9e57'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + Math.max(9, sh * 0.72) + 'px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', d.x, d.y - sh / 2 - 2);
    /* 문 */
    ctx.shadowColor = 'rgba(255,225,77,.95)'; ctx.shadowBlur = 16 + pulse * 14;
    snakeRoundRect(ctx, d.x - d.w / 2, d.y, d.w, d.h, d.w * 0.24);
    var gr = ctx.createLinearGradient(0, d.y, 0, d.y + d.h);
    gr.addColorStop(0, '#fff6b0'); gr.addColorStop(0.5, '#ffd23f'); gr.addColorStop(1, '#ff8a3d');
    ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#26324d'; ctx.stroke();
    ctx.shadowBlur = 0;
    snakeRoundRect(ctx, d.x - d.w * 0.32, d.y + d.h * 0.16, d.w * 0.64, d.h * 0.84, d.w * 0.16);
    var g2 = ctx.createLinearGradient(0, d.y + d.h * 0.16, 0, d.y + d.h);
    g2.addColorStop(0, '#6aa4ff'); g2.addColorStop(1, '#1b2a6b');
    ctx.fillStyle = g2; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.stroke();
    /* 반짝이 */
    for (var i = 0; i < 5; i++) {
      var ang = t * 1.6 + i * 1.3;
      var sx = d.x + Math.cos(ang) * d.w * 1.05;
      var sy = d.y + d.h * 0.45 + Math.sin(ang * 1.3) * d.h * 0.62;
      var sr = Math.max(3, H * 0.014) * (0.7 + 0.5 * Math.abs(Math.sin(t * 6 + i * 2)));
      ctx.fillStyle = 'rgba(255,244,170,.95)';
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr); ctx.lineTo(sx + sr * 0.3, sy - sr * 0.3); ctx.lineTo(sx + sr, sy);
      ctx.lineTo(sx + sr * 0.3, sy + sr * 0.3); ctx.lineTo(sx, sy + sr); ctx.lineTo(sx - sr * 0.3, sy + sr * 0.3);
      ctx.lineTo(sx - sr, sy); ctx.lineTo(sx - sr * 0.3, sy - sr * 0.3); ctx.closePath(); ctx.fill();
    }
    /* 화살표 안내 (위에서 아래로 콕콕) */
    var ay = d.y - sh - H * 0.06 + Math.sin(t * 4.5) * H * 0.014;
    ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = '#26324d'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(d.x - d.w * 0.32, ay);
    ctx.lineTo(d.x + d.w * 0.32, ay);
    ctx.lineTo(d.x, ay + H * 0.055);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function bubbleDrawEnemy(ctx, g, e, t) {
    if (e.state === 'caught') return;
    if (e.state === 'trapped') { bubbleDrawTrapBubble(ctx, g, e, t); return; }
    var alpha = 1;
    if (e.releaseImmune > 0) alpha = (Math.floor(e.releaseImmune * 14) % 2 === 0) ? 0.45 : 1;
    var bob = e.fly ? 0 : Math.abs(Math.sin(t * 8 + e.phase)) * e.size * 0.05;
    var cx = e.x, cy = e.y - bob;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (!e.fly) {
      ctx.fillStyle = 'rgba(0,0,0,.2)';
      ctx.beginPath(); ctx.ellipse(e.x, e.baseY + e.size * 0.36, e.size * 0.34, e.size * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (e.boss) {
      ctx.shadowColor = 'rgba(255,93,143,.9)'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(cx, cy, e.size * 0.52, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,93,143,.2)'; ctx.fill();
      ctx.shadowBlur = 0;
    }
    snakeDrawImg(ctx, e.dexId, cx, cy, e.size);
    if (e.boss) {
      ctx.fillStyle = '#e11d48';
      snakeRoundRect(ctx, cx - e.size * 0.34, cy - e.size * 0.78, e.size * 0.68, e.size * 0.26, e.size * 0.13);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 ' + Math.max(8, e.size * 0.19) + 'px Pretendard, "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('BOSS', cx, cy - e.size * 0.645);
    }
    ctx.restore();
  }

  function bubbleDrawTrapBubble(ctx, g, e, t) {
    var r = e.size * 0.72;
    var cx = e.bx, cy = e.by + Math.sin(t * 2.3 + e.phase) * g.h * 0.008;
    ctx.save();
    var gr = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.08, cx, cy, r);
    gr.addColorStop(0, 'rgba(255,255,255,.88)');
    gr.addColorStop(0.5, 'rgba(175,232,255,.42)');
    gr.addColorStop(1, 'rgba(105,190,250,.24)');
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = gr; ctx.fill();
    /* 포켓볼 방울: 윗부분 붉은 틴트 */
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, Math.PI * 2); ctx.closePath();
    ctx.fillStyle = 'rgba(255,93,120,.18)'; ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 0.95;
    snakeDrawImg(ctx, e.dexId, cx, cy, e.size * 0.82);
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(2, r * 0.11); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.95, cy); ctx.lineTo(cx + r * 0.95, cy);
    ctx.lineWidth = Math.max(1.2, r * 0.06); ctx.strokeStyle = 'rgba(38,50,77,.35)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.74, Math.PI * 1.08, Math.PI * 1.42);
    ctx.lineWidth = Math.max(1.6, r * 0.13); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineCap = 'round'; ctx.stroke();
    var frac = clamp(1 - e.trapT / e.trapDur, 0, 1);
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.lineWidth = Math.max(2, r * 0.1); ctx.strokeStyle = frac > 0.35 ? '#ffe14d' : '#ff7a9c'; ctx.stroke();
    ctx.restore();
  }

  function bubbleDrawShot(ctx, s, t) {
    var r = s.r;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(200,240,255,.35)';
    for (var i = 1; i <= 2; i++) {
      ctx.beginPath(); ctx.arc(-s.dir * r * (1.0 + i * 0.75), Math.sin(t * 10 + i) * r * 0.3, r * (0.45 - i * 0.11), 0, Math.PI * 2); ctx.fill();
    }
    var gr = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.08, 0, 0, r);
    gr.addColorStop(0, 'rgba(255,255,255,.92)');
    gr.addColorStop(0.55, 'rgba(180,235,255,.5)');
    gr.addColorStop(1, s.super ? 'rgba(255,225,77,.55)' : 'rgba(105,190,250,.35)');
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = Math.max(1.6, r * 0.14);
    ctx.strokeStyle = s.super ? '#ffe14d' : 'rgba(255,255,255,.95)'; ctx.stroke();
    bubbleDrawPokeball(ctx, 0, 0, r * 0.52);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.74, Math.PI * 1.08, Math.PI * 1.42);
    ctx.lineWidth = Math.max(1.2, r * 0.11); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
  }

  function bubbleDrawAsh(ctx, g) {
    var a = g.ash, t = g.time;
    var s = a.h / 100;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.ellipse(a.x, a.y + 2, a.h * 0.22, a.h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(a.x, a.y);
    if (g.invuln > 0 && Math.floor(g.invuln * 14) % 2 === 0) ctx.globalAlpha = 0.4;
    ctx.scale(a.dir * s, s);

    var walking = a.onGround && Math.abs(a.vx) > 1;
    var swing = walking ? Math.sin(a.walkPhase) : 0;
    var air = !a.onGround;
    var bob = walking ? Math.abs(Math.sin(a.walkPhase)) * 2.2 : Math.sin(t * 3) * 1.2;
    var throwing = a.throwT > 0;

    /* 뒤쪽 팔 */
    ctx.strokeStyle = '#2f6fd6'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -58 + bob); ctx.lineTo(-15 - swing * 6, -40 + bob); ctx.stroke();
    ctx.strokeStyle = '#ffcf9e'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-15 - swing * 6, -40 + bob); ctx.lineTo(-17 - swing * 8, -32 + bob); ctx.stroke();
    ctx.fillStyle = '#ffcf9e'; ctx.beginPath(); ctx.arc(-17 - swing * 8, -31 + bob, 4, 0, Math.PI * 2); ctx.fill();

    /* 다리 */
    if (air) {
      ctx.strokeStyle = '#24345e'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-5, -30 + bob); ctx.lineTo(-11, -18 + bob); ctx.lineTo(-4, -8 + bob); ctx.stroke();
      ctx.strokeStyle = '#2b3d6b';
      ctx.beginPath(); ctx.moveTo(5, -30 + bob); ctx.lineTo(12, -20 + bob); ctx.lineTo(7, -9 + bob); ctx.stroke();
      ctx.fillStyle = '#e84a4a';
      ctx.beginPath(); ctx.ellipse(-2, -6 + bob, 8, 4.5, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(-2, -4 + bob, 7, 2, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e84a4a';
      ctx.beginPath(); ctx.ellipse(9, -7 + bob, 8.5, 4.5, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(9, -5 + bob, 7.5, 2, 0.15, 0, Math.PI * 2); ctx.fill();
    } else {
      var l1 = swing * 9, l2 = -swing * 9;
      ctx.strokeStyle = '#24345e'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-5, -30 + bob); ctx.lineTo(-6 + l1, -4); ctx.stroke();
      ctx.strokeStyle = '#2b3d6b';
      ctx.beginPath(); ctx.moveTo(5, -30 + bob); ctx.lineTo(6 + l2, -4); ctx.stroke();
      var fl = walking ? Math.max(0, Math.sin(a.walkPhase)) * 3 : 0;
      var fr = walking ? Math.max(0, -Math.sin(a.walkPhase)) * 3 : 0;
      ctx.fillStyle = '#e84a4a';
      ctx.beginPath(); ctx.ellipse(-5 + l1 + 2, -2.5 - fl, 9, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(6 + l2 + 2, -2.5 - fr, 9, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(-5 + l1 + 2, -0.8 - fl, 8, 1.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(6 + l2 + 2, -0.8 - fr, 8, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    }

    /* 몸통 (파란 자켓) */
    snakeRoundRect(ctx, -16, -66 + bob, 32, 40, 10);
    ctx.fillStyle = '#2f6fd6'; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#1d3f80'; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-5, -66 + bob); ctx.lineTo(2, -55 + bob); ctx.lineTo(9, -66 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#23242e';
    ctx.beginPath(); ctx.moveTo(0, -64 + bob); ctx.lineTo(3, -57 + bob); ctx.lineTo(6, -64 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-14, -28 + bob); ctx.lineTo(14, -28 + bob); ctx.stroke();
    ctx.strokeStyle = '#1d4ea8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(2, -55 + bob); ctx.lineTo(2, -29 + bob); ctx.stroke();

    /* 뒤통수 머리카락 */
    ctx.fillStyle = '#23242e';
    ctx.beginPath();
    ctx.moveTo(-14, -78 + bob); ctx.lineTo(-19, -84 + bob); ctx.lineTo(-14, -88 + bob);
    ctx.lineTo(-18, -93 + bob); ctx.lineTo(-10, -94 + bob);
    ctx.lineTo(-2, -98 + bob); ctx.lineTo(8, -96 + bob);
    ctx.lineTo(14, -88 + bob); ctx.lineTo(8, -80 + bob);
    ctx.closePath(); ctx.fill();
    /* 얼굴 */
    ctx.fillStyle = '#ffd2a2';
    ctx.beginPath(); ctx.arc(2, -81 + bob, 14.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b47845'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#ffc892';
    ctx.beginPath(); ctx.ellipse(-7, -79 + bob, 3.4, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    /* 눈 */
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(9.5, -82 + bob, 3.6, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b2140';
    ctx.beginPath(); ctx.arc(10.4, -82 + bob, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(11.1, -83 + bob, 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#23242e'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(6, -88.5 + bob); ctx.lineTo(13, -87 + bob); ctx.stroke();
    ctx.strokeStyle = '#9a5a30'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(9.5, -74.5 + bob, 3.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(255,120,120,.35)';
    ctx.beginPath(); ctx.ellipse(10, -74 + bob, 3.4, 2, 0, 0, Math.PI * 2); ctx.fill();

    /* 빨간 모자 */
    ctx.fillStyle = '#e84a4a';
    ctx.beginPath();
    ctx.moveTo(-13, -86 + bob);
    ctx.bezierCurveTo(-15, -101 + bob, -2, -104 + bob, 8, -102 + bob);
    ctx.bezierCurveTo(18, -100 + bob, 21, -91 + bob, 19, -85 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9c2323'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(4, -100 + bob);
    ctx.bezierCurveTo(14, -99 + bob, 19, -92 + bob, 17, -85 + bob);
    ctx.lineTo(5, -85 + bob);
    ctx.bezierCurveTo(4, -91 + bob, 3, -96 + bob, 4, -100 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d63c3c';
    ctx.beginPath();
    ctx.moveTo(10, -86 + bob);
    ctx.quadraticCurveTo(26, -87 + bob, 32, -82 + bob);
    ctx.quadraticCurveTo(25, -79 + bob, 10, -82 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9c2323'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -102 + bob, 2.2, 0, Math.PI * 2); ctx.fill();

    /* 앞팔 (던지기 / 걷기) */
    if (throwing) {
      ctx.strokeStyle = '#2f6fd6'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(8, -58 + bob); ctx.lineTo(20, -58 + bob); ctx.stroke();
      ctx.strokeStyle = '#ffcf9e'; ctx.lineWidth = 6.4;
      ctx.beginPath(); ctx.moveTo(20, -58 + bob); ctx.lineTo(30, -59 + bob); ctx.stroke();
      ctx.fillStyle = '#ffcf9e';
      ctx.beginPath(); ctx.arc(32, -59 + bob, 4.2, 0, Math.PI * 2); ctx.fill();
      if (a.throwT > 0.12) bubbleDrawPokeball(ctx, 35, -59 + bob, 4.6);
    } else {
      ctx.strokeStyle = '#2f6fd6'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(9, -58 + bob); ctx.lineTo(14 + swing * 6, -42 + bob); ctx.stroke();
      ctx.strokeStyle = '#ffcf9e'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(14 + swing * 6, -42 + bob); ctx.lineTo(16 + swing * 8, -34 + bob); ctx.stroke();
      ctx.fillStyle = '#ffcf9e';
      ctx.beginPath(); ctx.arc(16 + swing * 8, -33 + bob, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function bubbleDrawZapFx(ctx, g, fx) {
    var alpha = clamp(fx / 0.95, 0, 1);
    var W = g.w, H = g.h;
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = '#fff6b0';
    ctx.lineWidth = Math.max(3, H * 0.02);
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = 16;
    for (var b = 0; b < 5; b++) {
      var sx = W * (0.12 + 0.18 * b + Math.random() * 0.06);
      var x = sx, y = 0;
      ctx.beginPath(); ctx.moveTo(x, y);
      var steps = 5;
      for (var s = 1; s <= steps; s++) {
        x = sx + (Math.random() * 2 - 1) * W * 0.08;
        y = (s / steps) * H;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = alpha * 0.35;
    ctx.fillStyle = '#fff6b0'; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawBubble(g, t) {
    if (!g || !g.ctx) return;
    var ctx = g.ctx;
    ctx.clearRect(0, 0, g.w, g.h);
    bubbleDrawBg(ctx, g, t);
    var i;
    for (i = 0; i < g.plats.length; i++) bubbleDrawPlatform(ctx, g, g.plats[i]);
    for (i = 0; i < g.items.length; i++) if (!g.items[i].taken) bubbleDrawItem(ctx, g, g.items[i], t);
    bubbleDrawExit(ctx, g, t);
    for (i = 0; i < g.enemies.length; i++) bubbleDrawEnemy(ctx, g, g.enemies[i], t);
    for (i = 0; i < g.shots.length; i++) bubbleDrawShot(ctx, g.shots[i], t);
    bubbleDrawAsh(ctx, g);
    /* 톡! 터지는 링 */
    for (i = 0; i < g.rings.length; i++) {
      var rg = g.rings[i];
      var k = 1 - rg.life / rg.ttl;
      ctx.save();
      ctx.globalAlpha = Math.max(0, rg.life / rg.ttl) * 0.85;
      ctx.strokeStyle = rg.color || '#ffffff';
      ctx.lineWidth = Math.max(2, rg.r0 * 0.22);
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r0 * (0.6 + k * 1.6), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    /* 팝업 텍스트 */
    for (i = 0; i < g.pops.length; i++) {
      var p = g.pops[i];
      var pk = 1 - p.life / p.ttl;
      var px = p.x;
      var py = p.y - pk * g.h * 0.10;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life / (p.ttl * 0.45));
      ctx.font = '900 ' + Math.max(11, g.h * 0.045) + 'px Pretendard, "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(3, g.h * 0.014); ctx.strokeStyle = 'rgba(20,26,54,.9)';
      ctx.strokeText(p.text, px, py);
      ctx.fillStyle = p.color || '#ffffff';
      ctx.fillText(p.text, px, py);
      ctx.restore();
    }
    if (g.zapFx > 0) bubbleDrawZapFx(ctx, g, g.zapFx);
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

    /* 고전 미니게임 선택 → 게임 열기 */
    byId('modal-games').addEventListener('click', function (e) {
      var card = e.target && e.target.closest ? e.target.closest('.minigame-card') : null;
      if (!card) return;
      var mg = card.getAttribute('data-minigame');
      if (mg === 'rps') openGame();
      else if (mg === 'direction') openDirectionGame();
    });

    /* 미니게임 조작 버튼·게임 화면: 길게 눌러도 브라우저 컨텍스트 메뉴·텍스트 선택·드래그 팝업이 뜨지 않게 */
    function lockGameLongPress(el) {
      if (!el) return;
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      el.addEventListener('selectstart', function (e) { e.preventDefault(); });
      el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    }
    ['modal-bubble', 'modal-snake', 'modal-catch', 'modal-wash', 'modal-direction', 'modal-exercise', 'modal-adventure', 'modal-games', 'modal-game'].forEach(function (id) {
      lockGameLongPress(byId(id));
    });
    var gameControlEls = document.querySelectorAll('.bubble-controls, .bubble-pad, .snake-dpad, .snake-dpad__btn, .arcade-controls, .arcade-pad, .arcade-arena, .ex-arena, .wash-controls, .wash-pad, .wash-arena, .game-picks, .game-pick, .minigame-card');
    for (var gi = 0; gi < gameControlEls.length; gi++) lockGameLongPress(gameControlEls[gi]);

    /* 나무열매 받기: 좌우 버튼(꾹 누르기) + 방향키 + 드래그 */
    function bindHoldControl(btn, side) {
      var holdId = null;
      function release(e) {
        if (e && e.pointerId !== undefined && holdId !== null && e.pointerId !== holdId) return;
        holdId = null;
        btn.classList.remove('is-on');
        if (!catchG) return;
        if (side === 'left') catchG.keyLeft = false;
        else catchG.keyRight = false;
      }
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        holdId = e.pointerId;
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        if (!catchG) return;
        if (side === 'left') catchG.keyLeft = true;
        else catchG.keyRight = true;
        btn.classList.add('is-on');
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
        btn.addEventListener(ev, release);
      });
    }
    bindHoldControl(byId('catch-left'), 'left');
    bindHoldControl(byId('catch-right'), 'right');
    var catchArena = byId('catch-arena');
    function catchDragTo(e) {
      if (!catchG) return;
      var r = catchArena.getBoundingClientRect();
      if (!r.width) return;
      catchG.petX = clamp(((e.clientX - r.left) / r.width) * 100, 10, 90);
      positionCatchPet();
    }
    catchArena.addEventListener('pointerdown', function (e) {
      if (!catchG || catchG.finished) return;
      if (e.target && e.target.closest && e.target.closest('.arcade-result')) return;
      catchG.dragId = e.pointerId;
      catchDragTo(e);
      try { catchArena.setPointerCapture(e.pointerId); } catch (err) {}
    });
    catchArena.addEventListener('pointermove', function (e) {
      if (!catchG || catchG.dragId !== e.pointerId) return;
      catchDragTo(e);
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) {
      catchArena.addEventListener(ev, function (e) {
        if (catchG && catchG.dragId === e.pointerId) catchG.dragId = null;
      });
    });
    byId('catch-retry').addEventListener('click', function (e) {
      e.stopPropagation();
      var cur = state.current;
      if (cur && cur.stats.fullness >= 95) {
        Sound.play('error');
        toast('배불러~ 더는 못 먹어!');
        closeCatchGame();
        return;
      }
      startCatchGame();
    });
    byId('catch-ok').addEventListener('click', function (e) { e.stopPropagation(); closeCatchGame(); });

    /* 물대포 팡팡: ◀ ▶ 이동(꾹 누르기) · 💦 물대포 연사(꾹 누르기) · 아레나 드래그 */
    function bindWashHold(btn, key) {
      var holdId = null;
      function release(e) {
        if (e && e.pointerId !== undefined && holdId !== null && e.pointerId !== holdId) return;
        holdId = null;
        btn.classList.remove('is-on');
        if (washG && washG.input) washG.input[key] = false;
      }
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        holdId = e.pointerId;
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        if (!washG || washG.finished) return;
        washG.input[key] = true;
        btn.classList.add('is-on');
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
        btn.addEventListener(ev, release);
      });
    }
    bindWashHold(byId('wash-btn-left'), 'left');
    bindWashHold(byId('wash-btn-right'), 'right');
    bindWashHold(byId('wash-btn-shoot'), 'shoot');
    var washArenaEl = byId('wash-arena');
    function washDragTo(e) {
      if (!washG) return;
      var r = washArenaEl.getBoundingClientRect();
      if (!r.width) return;
      washG.petX = clamp(((e.clientX - r.left) / r.width) * 100, 8, 92);
      positionWashPet();
    }
    washArenaEl.addEventListener('pointerdown', function (e) {
      if (!washG || !washG.running || washG.finished) return;
      if (e.target && e.target.closest && e.target.closest('.arcade-result')) return;
      washG.dragId = e.pointerId;
      washDragTo(e);
      try { washArenaEl.setPointerCapture(e.pointerId); } catch (err) {}
    });
    washArenaEl.addEventListener('pointermove', function (e) {
      if (!washG || washG.dragId !== e.pointerId) return;
      washDragTo(e);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
      washArenaEl.addEventListener(ev, function (e) {
        if (washG && washG.dragId === e.pointerId) washG.dragId = null;
      });
    });
    byId('wash-retry').addEventListener('click', function (e) {
      e.stopPropagation();
      var cur = state.current;
      if (cur && cur.stats.clean >= 95 && (cur.poops || 0) === 0) {
        Sound.play('error');
        toast('이미 반짝반짝 깨끗해!');
        closeWashGame();
        return;
      }
      startWashGame();
    });
    byId('wash-ok').addEventListener('click', function (e) { e.stopPropagation(); closeWashGame(); });

    /* 좌우 방향 맞추기 */
    byId('dir-left').addEventListener('click', function () { answerDirection('left'); });
    byId('dir-right').addEventListener('click', function () { answerDirection('right'); });
    byId('dir-retry').addEventListener('click', function (e) { e.stopPropagation(); startDirectionGame(); });
    byId('dir-ok').addEventListener('click', function (e) { e.stopPropagation(); closeDirectionGame(); });

    /* 줄넘기 운동 */
    byId('ex-jump').addEventListener('click', function () { pressExerciseJump(); });
    byId('ex-retry').addEventListener('click', function (e) { e.stopPropagation(); startExercise(); });
    byId('ex-ok').addEventListener('click', function (e) { e.stopPropagation(); closeExercise(); });

    /* 모험하기 선택 (모험 스네이크 · 포켓볼 버블버블) */
    byId('modal-adventure').addEventListener('click', function (e) {
      var card = e.target && e.target.closest ? e.target.closest('[data-adventure]') : null;
      if (!card) return;
      var which = card.getAttribute('data-adventure');
      closeModal('modal-adventure');
      if (which === 'snake') openSnakeGame();
      else if (which === 'bubble') openBubbleGame();
    });

    /* 모험 스네이크: 십자 버튼 · 스와이프 · 결과 버튼 */
    var snakeDpad = byId('snake-dpad');
    snakeDpad.addEventListener('pointerdown', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-dir]') : null;
      if (!btn) return;
      e.preventDefault();
      snakeInput(btn.getAttribute('data-dir'));
    });
    snakeDpad.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-dir]') : null;
      if (!btn) return;
      if (e.detail === 0) snakeInput(btn.getAttribute('data-dir'));
    });
    var snakeSwipe = null;
    var snakeArenaEl = byId('snake-arena');
    snakeArenaEl.addEventListener('pointerdown', function (e) {
      if (!snakeG || snakeG.phase !== 'playing' || snakeG.finished) return;
      if (e.target && e.target.closest && e.target.closest('.snake-intro')) return;
      snakeSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { snakeArenaEl.setPointerCapture(e.pointerId); } catch (err) {}
    });
    snakeArenaEl.addEventListener('pointermove', function (e) {
      if (!snakeSwipe || snakeSwipe.id !== e.pointerId) return;
      var dx = e.clientX - snakeSwipe.x;
      var dy = e.clientY - snakeSwipe.y;
      var th = 22;
      if (Math.abs(dx) < th && Math.abs(dy) < th) return;
      if (Math.abs(dx) >= Math.abs(dy)) snakeInput(dx > 0 ? 'right' : 'left');
      else snakeInput(dy > 0 ? 'down' : 'up');
      snakeSwipe.x = e.clientX;
      snakeSwipe.y = e.clientY;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
      snakeArenaEl.addEventListener(ev, function (e) {
        if (snakeSwipe && snakeSwipe.id === e.pointerId) snakeSwipe = null;
      });
    });
    byId('snake-start').addEventListener('click', function (e) { e.stopPropagation(); Sound.play('click'); startSnakeRun(); });
    byId('snake-next').addEventListener('click', function (e) {
      e.stopPropagation();
      Sound.play('click');
      startSnakeStage(snakeG ? snakeG.stageIndex + 1 : 0, {});
    });
    byId('snake-retry').addEventListener('click', function (e) {
      e.stopPropagation();
      Sound.play('click');
      startSnakeStage(snakeG ? snakeG.stageIndex : 0, { skipIntro: true });
    });
    byId('snake-restart').addEventListener('click', function (e) {
      e.stopPropagation();
      Sound.play('click');
      startSnakeStage(0, { skipIntro: true });
    });
    byId('snake-ok').addEventListener('click', function (e) { e.stopPropagation(); closeSnakeGame(); });

    /* 포켓볼 버블버블: 터치 버튼(꾹 누르기) · 결과 버튼 */
    function bindBubbleHold(btn, key) {
      var holdId = null;
      function release(e) {
        if (e && e.pointerId !== undefined && holdId !== null && e.pointerId !== holdId) return;
        holdId = null;
        btn.classList.remove('is-on');
        if (bubbleG && bubbleG.input) bubbleG.input[key] = false;
      }
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        holdId = e.pointerId;
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        if (!bubbleG || bubbleG.finished) return;
        bubbleG.input[key] = true;
        btn.classList.add('is-on');
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
        btn.addEventListener(ev, release);
      });
      btn.addEventListener('pointerleave', function (e) {
        /* 마우스로 누르지 않은 채 버튼 밖으로 나간 경우만 정리 (터치 캡처 중에는 계속 유지) */
        if (e.pointerType === 'mouse' && e.buttons === 0) release(e);
      });
    }
    bindBubbleHold(byId('bubble-btn-left'), 'left');
    bindBubbleHold(byId('bubble-btn-right'), 'right');
    bindBubbleHold(byId('bubble-btn-jump'), 'jump');
    byId('bubble-btn-jump').addEventListener('click', function (e) {
      if (e.detail !== 0) return;
      if (!bubbleG || bubbleG.finished) return;
      bubbleG.input.jump = true;
      setTimeout(function () { if (bubbleG) bubbleG.input.jump = false; }, 140);
    });
    byId('bubble-btn-throw').addEventListener('pointerdown', function (e) { e.preventDefault(); bubbleThrow(); });
    byId('bubble-btn-throw').addEventListener('click', function (e) { if (e.detail === 0) bubbleThrow(); });
    byId('bubble-next').addEventListener('click', function (e) {
      e.stopPropagation();
      Sound.play('click');
      startBubbleFloor(bubbleG ? bubbleG.floorIndex + 1 : 0, {});
    });
    byId('bubble-retry').addEventListener('click', function (e) {
      e.stopPropagation();
      Sound.play('click');
      startBubbleFloor(bubbleG ? bubbleG.floorIndex : 0, {});
    });
    byId('bubble-restart').addEventListener('click', function (e) {
      e.stopPropagation();
      Sound.play('click');
      startBubbleFloor(0, {});
    });
    byId('bubble-ok').addEventListener('click', function (e) { e.stopPropagation(); closeBubbleGame(); });

    window.addEventListener('resize', function () {
      if (snakeG && snakeG.geom) {
        snakeResize(snakeG);
        if (snakeG.phase !== 'playing') drawSnake(snakeG, 0);
      }
      if (bubbleG && bubbleG.w) {
        bubbleResize(bubbleG);
        if (!bubbleG.finished) drawBubble(bubbleG, bubbleG.time);
      }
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
          routeModalClose(btn.getAttribute('data-close'));
        });
      })(closeBtns[i]);
    }
    ['modal-box', 'modal-settings', 'modal-game', 'modal-games', 'modal-catch', 'modal-wash', 'modal-direction', 'modal-exercise', 'modal-adventure', 'modal-snake', 'modal-bubble'].forEach(function (id) {
      byId(id).addEventListener('click', function (e) {
        if (e.target !== byId(id)) return;
        routeModalClose(id);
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
        if (!byId('modal-snake').hidden) closeSnakeGame();
        else if (!byId('modal-bubble').hidden) closeBubbleGame();
        else if (!byId('modal-adventure').hidden) closeAdventureMenu();
        else if (!byId('modal-catch').hidden) closeCatchGame();
        else if (!byId('modal-wash').hidden) closeWashGame();
        else if (!byId('modal-direction').hidden) closeDirectionGame();
        else if (!byId('modal-exercise').hidden) closeExercise();
        else if (!byId('modal-game').hidden) closeGame();
        else if (!byId('modal-games').hidden) closePlayMenu();
        else if (!byId('modal-box').hidden) closeModal('modal-box');
        else if (!byId('modal-settings').hidden) closeModal('modal-settings');
        return;
      }
      if (!byId('modal-snake').hidden) {
        var sk = e.key;
        if (sk === 'ArrowUp' || sk === 'w' || sk === 'W') { e.preventDefault(); snakeInput('up'); }
        else if (sk === 'ArrowDown' || sk === 's' || sk === 'S') { e.preventDefault(); snakeInput('down'); }
        else if (sk === 'ArrowLeft' || sk === 'a' || sk === 'A') { e.preventDefault(); snakeInput('left'); }
        else if (sk === 'ArrowRight' || sk === 'd' || sk === 'D') { e.preventDefault(); snakeInput('right'); }
        else if ((sk === ' ' || sk === 'Enter') && snakeG && snakeG.phase === 'intro' && !snakeG.finished) {
          e.preventDefault();
          Sound.play('click');
          startSnakeRun();
        }
        return;
      }
      if (!byId('modal-bubble').hidden) {
        var bk = e.key;
        if (bk === 'ArrowLeft' || bk === 'a' || bk === 'A') {
          e.preventDefault();
          if (bubbleG && !bubbleG.finished) bubbleG.input.left = true;
        } else if (bk === 'ArrowRight' || bk === 'd' || bk === 'D') {
          e.preventDefault();
          if (bubbleG && !bubbleG.finished) bubbleG.input.right = true;
        } else if (bk === 'ArrowUp' || bk === 'w' || bk === 'W' || bk === ' ' || bk === 'Spacebar') {
          e.preventDefault();
          if (bubbleG && !bubbleG.finished) bubbleG.input.jump = true;
        } else if (bk === 'ArrowDown' || bk === 'x' || bk === 'X' || bk === 'z' || bk === 'Z' || bk === 'Enter') {
          e.preventDefault();
          bubbleThrow();
        }
        return;
      }
      if (!byId('modal-catch').hidden) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          if (catchG) catchG.keyLeft = true;
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          if (catchG) catchG.keyRight = true;
        }
        return;
      }
      if (!byId('modal-wash').hidden) {
        var wk = e.key;
        if (wk === 'ArrowLeft' || wk === 'a' || wk === 'A') {
          e.preventDefault();
          if (washG && washG.running && !washG.finished) washG.input.left = true;
        } else if (wk === 'ArrowRight' || wk === 'd' || wk === 'D') {
          e.preventDefault();
          if (washG && washG.running && !washG.finished) washG.input.right = true;
        } else if (wk === ' ' || wk === 'Spacebar' || wk === 'ArrowUp' || wk === 'w' || wk === 'W') {
          e.preventDefault();
          if (washG && washG.running && !washG.finished) washG.input.shoot = true;
        }
        return;
      }
      if (!byId('modal-direction').hidden) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); answerDirection('left'); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); answerDirection('right'); }
        return;
      }
      if (!byId('modal-exercise').hidden) {
        if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp') {
          e.preventDefault();
          pressExerciseJump();
        }
      }
    });
    document.addEventListener('keyup', function (e) {
      if (bubbleG) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') bubbleG.input.left = false;
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') bubbleG.input.right = false;
        else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ' || e.key === 'Spacebar') bubbleG.input.jump = false;
      }
      if (!catchG) {
        if (washG && washG.input) {
          if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') washG.input.left = false;
          else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') washG.input.right = false;
          else if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') washG.input.shoot = false;
        }
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') catchG.keyLeft = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') catchG.keyRight = false;
      if (washG && washG.input) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') washG.input.left = false;
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') washG.input.right = false;
        else if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') washG.input.shoot = false;
      }
    });

    /* 첫 터치에 오디오 잠금 해제 */
    document.addEventListener('pointerdown', function () { Sound.unlock(); }, { passive: true });

    /* 창을 벗어나거나 앱이 가려질 때 눌림 상태가 남지 않게 */
    window.addEventListener('blur', function () {
      bubbleClearHold();
      catchClearHold();
      washClearHold();
    });

    document.addEventListener('visibilitychange', function () {
      var cur = state.current;
      if (document.visibilityState === 'hidden') {
        bubbleClearHold();
        catchClearHold();
        washClearHold();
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
          saveState();
          if (isCareActive()) updateDynamic();
        }
      }
    });
  }

  function routeModalClose(id) {
    if (id === 'modal-game') closeGame();
    else if (id === 'modal-games') closePlayMenu();
    else if (id === 'modal-adventure') closeAdventureMenu();
    else if (id === 'modal-snake') closeSnakeGame();
    else if (id === 'modal-bubble') closeBubbleGame();
    else if (id === 'modal-catch') closeCatchGame();
    else if (id === 'modal-wash') closeWashGame();
    else if (id === 'modal-direction') closeDirectionGame();
    else if (id === 'modal-exercise') closeExercise();
    else {
      Sound.play('click');
      closeModal(id);
    }
  }

  /* 밤하늘 별·반딧불이 생성 (자연 배경) */
  function buildScene() {
    var starsG = byId('scStars');
    if (starsG) {
      var frag = '';
      for (var i = 0; i < 46; i++) {
        var x = (Math.random() * 800).toFixed(1);
        var y = (Math.random() * 292).toFixed(1);
        /* 달 주변은 조금 비워 둔다 */
        var dxm = parseFloat(x) - 608, dym = parseFloat(y) - 94;
        if (Math.sqrt(dxm * dxm + dym * dym) < 62) continue;
        var r = (0.7 + Math.random() * 1.7).toFixed(2);
        var dur = (1.8 + Math.random() * 2.8).toFixed(2);
        var delay = (-Math.random() * 3).toFixed(2);
        frag += '<circle class="sc-star" cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#ffffff" style="animation-duration:' +
          dur + 's;animation-delay:' + delay + 's"/>';
      }
      starsG.innerHTML = frag;
    }
    var ff = byId('fireflies');
    if (ff) {
      var out = '';
      for (var j = 0; j < 16; j++) {
        var left = (6 + Math.random() * 88).toFixed(1);
        var top = (44 + Math.random() * 48).toFixed(1);
        var dur2 = (3.6 + Math.random() * 4.2).toFixed(2);
        var blink = (1.6 + Math.random() * 1.6).toFixed(2);
        var del = (-Math.random() * 5).toFixed(2);
        var dxf = Math.round(Math.random() * 50 - 25);
        var dyf = Math.round(-Math.random() * 30 - 6);
        out += '<span class="firefly" style="left:' + left + '%;top:' + top + '%;--dx:' + dxf + 'px;--dy:' + dyf +
          'px;animation-duration:' + dur2 + 's,' + blink + 's;animation-delay:' + del + 's,' + del + 's"></span>';
      }
      ff.innerHTML = out;
    }
  }

  /* ---------- 18. 시작 ---------- */
  function init() {
    var loaded = loadState();
    if (loaded) state = loaded;
    selectedEggId = EGG_ORDER[0] || 'fire';

    buildScene();

    /* 껐다 켠 동안의 시간도 일부 반영 (오프라인 경과) */
    if (state.current) {
      var cur = state.current;
      var dt = (Date.now() - (cur.lastTick || Date.now())) / 1000;
      if (dt > 5) {
        applyElapsed(cur, dt, true);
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

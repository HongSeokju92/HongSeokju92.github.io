// 럭키 스핀 서바이버 — 슬롯머신 + 서바이벌 픽셀아트 게임
// 외부 라이브러리 없이 HTML5 Canvas 하나로 동작합니다.
'use strict';

// ───────────────────────── 기본 설정 ─────────────────────────
const W = 384, H = 216;              // 게임 내부 해상도(도트 크기 기준)
const GAME_LENGTH = 600;             // 10분 버티면 승리
const MAX_WEAPON_LV = 8;

const screen = document.getElementById('screen');
const sctx = screen.getContext('2d');
const buf = document.createElement('canvas');
buf.width = W; buf.height = H;
const ctx = buf.getContext('2d');
let scale = 3;

function resize() {
  const s = Math.max(1, Math.min(window.innerWidth / W, window.innerHeight / H));
  scale = s >= 2 ? Math.floor(s) : s;
  screen.width = Math.round(W * scale);
  screen.height = Math.round(H * scale);
  screen.style.marginTop = Math.max(0, (window.innerHeight - screen.height) / 2) + 'px';
}
window.addEventListener('resize', resize);
resize();

// ───────────────────────── 도트 그림 ─────────────────────────
const PAL = {
  K: '#1a1c2c', H: '#b13e53', S: '#ffcd75', E: '#1a1c2c', B: '#3b5dc9', L: '#29366f',
  G: '#38b764', g: '#a7f070', P: '#5d275d', p: '#b13e53', W: '#f4f4f4', M: '#94b0c2',
  R: '#b13e53', r: '#ef7d57', O: '#ef7d57', Y: '#ffcd75', N: '#73464c', C: '#41a6f6',
  c: '#73eff7', D: '#333c57', T: '#566c86'
};

function makeSprite(rows, pal = PAL) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || !pal[ch]) continue;
      c.fillStyle = pal[ch];
      c.fillRect(x, y, 1, 1);
    }
  });
  return cv;
}
function whiteVersion(sprite) {
  const cv = document.createElement('canvas');
  cv.width = sprite.width; cv.height = sprite.height;
  const c = cv.getContext('2d');
  c.drawImage(sprite, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

const PLAYER_TOP = [
  '...KKKK...',
  '..KHHHHK..',
  '.KHHHHHHK.',
  'KKKKKKKKKK',
  '.KSSSSSSK.',
  '.KSESSESK.',
  '.KSSSSSSK.',
  '..KBBBBK..',
  '.KBBBBBBK.',
  '.KSBBBBSK.',
];
const SPR = {
  player: [
    makeSprite([...PLAYER_TOP, '..KLKKLK..', '..KK..KK..']),
    makeSprite([...PLAYER_TOP, '.KLK..KLK.', '.KK....KK.']),
  ],
  slime: [
    makeSprite(['...KKKK...', '..KGGGGK..', '.KGgGGGGK.', '.KGGGGGGK.', 'KGGEGGEGGK', 'KGGGGGGGGK', 'KGGGGGGGGK', '.KKKKKKKK.']),
    makeSprite(['..........', '...KKKK...', '.KKGgGGKK.', 'KGGGGGGGGK', 'KGGEGGEGGK', 'KGGGGGGGGK', 'KGGGGGGGGK', 'KKKKKKKKKK']),
  ],
  bat: [
    makeSprite(['KK..K..K..KK', 'KpK.KKKK.KpK', 'KppKPPPPKppK', '.KPPPYPYPPK.', '..KPPPPPPK..', '...KK..KK...']),
    makeSprite(['....K..K....', '...KKKKKK...', '.KKPPPPPPKK.', 'KppPPYPYPPpK', 'KpKPPPPPPKpK', 'KK.KK..KK.KK']),
  ],
  skel: [
    makeSprite(['..KKKKKK..', '.KWWWWWWK.', 'KWWWWWWWWK', 'KWKKWWKKWK', 'KWKrWWKrWK', 'KWWWKKWWWK', '.KWWWWWWK.', '..KWKWKWK.', '..KMMMMK..', '.KMKMMKMK.', '..KM..MK..', '..KK..KK..']),
    makeSprite(['..KKKKKK..', '.KWWWWWWK.', 'KWWWWWWWWK', 'KWKKWWKKWK', 'KWKrWWKrWK', 'KWWWKKWWWK', '.KWWWWWWK.', '..KWKWKWK.', '..KMMMMK..', '.KMKMMKMK.', '.KM....MK.', '.KK....KK.']),
  ],
  gem: makeSprite(['..K..', '.KCK.', 'KCcCK', '.KCK.', '..K..']),
  bigGem: makeSprite(['...K...', '..KcK..', '.KcWcK.', 'KCcWcCK', '.KCcCK.', '..KCK..', '...K...']),
  heartDrop: makeSprite(['.KK.KK.', 'KRrKRRK', 'KRRRRRK', '.KRRRK.', '..KRK..', '...K...']),
  knife: makeSprite(['KMW', 'KMW'].map(r => r)),
};
// 보스 슬라임(빨간색)
const BOSS_PAL = Object.assign({}, PAL, { G: '#b13e53', g: '#ef7d57' });
SPR.boss = [
  makeSprite(['...KKKK...', '..KGGGGK..', '.KGgGGGGK.', '.KGGGGGGK.', 'KGGEGGEGGK', 'KGGGGGGGGK', 'KGGGGGGGGK', '.KKKKKKKK.'], BOSS_PAL),
  makeSprite(['..........', '...KKKK...', '.KKGgGGKK.', 'KGGGGGGGGK', 'KGGEGGEGGK', 'KGGGGGGGGK', 'KGGGGGGGGK', 'KKKKKKKKKK'], BOSS_PAL),
];

// 슬롯 그림(12x12)
const SYMBOLS = {
  dagger: makeSprite([
    '..........KK', '.........KWK', '........KWMK', '.......KWMK.', '......KWMK..', '.....KWMK...',
    '..K.KWMK....', '..KKWMK.....', '...KYK......', '..KNKYK.....', '.KNK.KK.....', 'KKK.........']),
  fire: makeSprite([
    '.....KK.....', '....KOOK....', '...KOOOK.K..', '...KOOOOKOK.', '..KOOYOOOOK.', '..KOYYOOOOK.',
    '.KOOYYYOYOK.', '.KOYYWYYYOK.', '.KOYWWWYYOK.', '.KOYWWWWYOK.', '..KOYYYYOK..', '...KKKKKK...']),
  bolt: makeSprite([
    '......KKKK..', '.....KYYYK..', '....KYYYK...', '...KYYYK....', '..KYYYYKKK..', '..KYYYYYYK..',
    '..KKKYYYK...', '....KYYK....', '...KYYK.....', '...KYK......', '..KYK.......', '..KK........']),
  ring: makeSprite([
    '....KKKK....', '..KKMMMMKK..', '.KMWMMMMMMK.', '.KWMKKKKMMK.', 'KMMK....KMMK', 'KMMK....KMMK',
    'KMMK....KMMK', 'KMMK....KMMK', '.KMMKKKKMMK.', '.KMMMMMMMMK.', '..KKMMMMKK..', '....KKKK....']),
  heart: makeSprite([
    '............', '.KKK....KKK.', 'KRRRK..KRRRK', 'KRWRRKKRRRRK', 'KRWRRRRRRRRK', 'KRRRRRRRRRRK',
    '.KRRRRRRRRK.', '..KRRRRRRK..', '...KRRRRK...', '....KRRK....', '.....KK.....', '............']),
  coin: makeSprite([
    '...KKKKKK...', '..KYYYYYYK..', '.KYWWYYYYOK.', 'KYWYYYYYYYOK', 'KYWYYKKYYYOK', 'KYYYKYYKYYOK',
    'KYYYKYYKYYOK', 'KYYYYKKYYYOK', 'KYYYYYYYYYOK', '.KYYYYYYYOK.', '..KOOOOOOK..', '...KKKKKK...']),
  skull: makeSprite([
    '............', '...KKKKKK...', '..KMMMMMMK..', '.KMMMMMMMMK.', '.KMKKMMKKMK.', '.KMKKMMKKMK.',
    '.KMMMKKMMMK.', '..KMMMMMMK..', '...KMKMKK...', '...KKKKKK...', '............', '............']),
};
const SYMBOL_INFO = {
  dagger: { name: '단검', desc: '가까운 적에게 칼을 던져요', weight: 10 },
  fire:   { name: '불꽃 오라', desc: '몸 주변의 적을 태워요', weight: 9 },
  bolt:   { name: '번개', desc: '화면 속 적에게 벼락이 떨어져요', weight: 8 },
  ring:   { name: '회전 고리', desc: '몸 주위를 도는 쇠고리', weight: 8 },
  heart:  { name: '하트', desc: '최대 체력 증가와 회복', weight: 7 },
  coin:   { name: '행운 동전', desc: '경험치 획득량과 줍는 범위 증가', weight: 7 },
  skull:  { name: '해골', desc: '꽝! 세 개면 저주', weight: 6 },
};
const SYMBOL_KEYS = Object.keys(SYMBOL_INFO);
const WHITE = {};
for (const k of ['slime', 'bat', 'skel', 'boss']) WHITE[k] = SPR[k].map(whiteVersion);

// ───────────────────────── 소리 ─────────────────────────
let audio = null;
function beep(freq, dur = 0.06, type = 'square', vol = 0.05, slide = 0) {
  if (!audio) return;
  const t = audio.currentTime;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function unlockAudio() {
  if (!audio) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}

// ───────────────────────── 입력 ─────────────────────────
const keys = {};
let pressed = {};       // 이번 프레임에 눌린 키
let tapped = false;     // 이번 프레임에 화면을 눌렀는지
let tapPos = null;
const touch = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };

window.addEventListener('keydown', e => {
  unlockAudio();
  if (!keys[e.code]) pressed[e.code] = true;
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (state.mode === 'play') state.mode = 'pause'; });

function toGame(clientX, clientY) {
  const r = screen.getBoundingClientRect();
  return { x: (clientX - r.left) / r.width * W, y: (clientY - r.top) / r.height * H };
}
screen.addEventListener('pointerdown', e => {
  unlockAudio();
  tapped = true;
  tapPos = toGame(e.clientX, e.clientY);
  if (state.mode === 'play' && e.pointerType !== 'mouse' && !touch.active) {
    touch.active = true; touch.id = e.pointerId;
    touch.ox = touch.x = e.clientX; touch.oy = touch.y = e.clientY;
  }
});
window.addEventListener('pointermove', e => {
  if (touch.active && e.pointerId === touch.id) { touch.x = e.clientX; touch.y = e.clientY; }
});
const endTouch = e => { if (e.pointerId === touch.id) touch.active = false; };
window.addEventListener('pointerup', endTouch);
window.addEventListener('pointercancel', endTouch);

function moveInput() {
  let x = 0, y = 0;
  if (keys.ArrowLeft || keys.KeyA) x -= 1;
  if (keys.ArrowRight || keys.KeyD) x += 1;
  if (keys.ArrowUp || keys.KeyW) y -= 1;
  if (keys.ArrowDown || keys.KeyS) y += 1;
  if (touch.active) {
    const dx = touch.x - touch.ox, dy = touch.y - touch.oy;
    const d = Math.hypot(dx, dy);
    if (d > 8) { x = dx / Math.max(d, 40); y = dy / Math.max(d, 40); }
  }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y };
}

// ───────────────────────── 게임 상태 ─────────────────────────
let state;
function newGame() {
  state = {
    mode: 'title',
    time: 0,
    player: { x: 0, y: 0, hp: 100, maxHp: 100, speed: 62, face: 1, hurt: 0, walk: 0, regen: 0 },
    level: 1, xp: 0, xpNeed: 4, kills: 0,
    weapons: { dagger: 1, fire: 0, bolt: 0, ring: 0, heart: 0, coin: 0 },
    timers: { dagger: 0, fire: 0, bolt: 0 },
    enemies: [], shots: [], gems: [], drops: [], fx: [], texts: [],
    spawnT: 0, bossSpawned: {}, ringAngle: 0,
    pendingLevelUps: 0, rerolls: 1, slot: null,
    curse: 0, shake: 0, flash: 0,
    best: Number(localStorage.getItem('lss_best') || 0),
  };
}
newGame();

function weaponStats(w) {
  const L = state.weapons[w];
  switch (w) {
    case 'dagger': return { interval: Math.max(0.28, 0.95 - 0.08 * L), count: 1 + Math.floor(L / 2), dmg: 8 + 3 * L, speed: 170 };
    case 'fire':   return { radius: 20 + 3 * L, dmg: 3 + 1.6 * L, tick: 0.45 };
    case 'bolt':   return { interval: Math.max(0.8, 2.4 - 0.18 * L), count: 1 + Math.floor(L / 3), dmg: 18 + 8 * L, radius: 12 + L };
    case 'ring':   return { count: Math.min(6, L), radius: 26 + L * 1.5, dmg: 6 + 2.5 * L, spin: 2.6 + 0.15 * L };
    case 'coin':   return { pickup: 22 + 9 * L, xpMul: 1 + 0.12 * L };
  }
}
function pickupRange() { return state.weapons.coin ? weaponStats('coin').pickup : 22; }
function xpMul() { return (state.weapons.coin ? weaponStats('coin').xpMul : 1) * (state.curse > 0 ? 1.5 : 1); }

// ───────────────────────── 적 ─────────────────────────
const ENEMY_TYPES = {
  slime: { hp: 14, speed: 26, dmg: 8,  r: 4, xp: 1, spr: 'slime' },
  bat:   { hp: 9,  speed: 48, dmg: 6,  r: 4, xp: 1, spr: 'bat' },
  skel:  { hp: 45, speed: 22, dmg: 14, r: 5, xp: 3, spr: 'skel' },
  boss:  { hp: 900, speed: 20, dmg: 25, r: 13, xp: 40, spr: 'boss', scale: 3 },
};
function spawnEnemy(type, elite = false) {
  const p = state.player;
  const a = Math.random() * Math.PI * 2;
  const d = 230 + Math.random() * 40;
  const t = ENEMY_TYPES[type];
  const hpScale = 1 + state.time / 75 + (state.time / 360) ** 2;
  state.enemies.push({
    type, x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * 0.7,
    hp: t.hp * hpScale * (elite ? 3 : 1), maxHp: t.hp * hpScale * (elite ? 3 : 1),
    speed: t.speed * (elite ? 1.15 : 1) * (0.9 + Math.random() * 0.2) * (1 + state.time / 900),
    dmg: t.dmg * (elite ? 1.5 : 1), r: t.r * (elite ? 1.5 : 1), xp: t.xp * (elite ? 5 : 1),
    scale: (t.scale || 1) * (elite ? 1.5 : 1), elite,
    hit: 0, anim: Math.random() * 10, ringHit: 0, fireHit: 0, kb: { x: 0, y: 0 },
  });
}
function spawnLogic(dt) {
  const t = state.time;
  if (state.enemies.length > 380) return;
  const interval = Math.max(0.1, 0.75 - t / 600);
  state.spawnT -= dt;
  while (state.spawnT <= 0) {
    state.spawnT += interval;
    const batch = 1 + Math.floor(t / 120);
    for (let i = 0; i < batch; i++) {
      const roll = Math.random();
      let type = 'slime';
      if (t > 60 && roll < 0.35) type = 'bat';
      if (t > 170 && roll > 0.82) type = 'skel';
      spawnEnemy(type, t > 240 && Math.random() < 0.02);
    }
  }
  for (const bt of [300, 540]) {
    if (t >= bt && !state.bossSpawned[bt]) {
      state.bossSpawned[bt] = true;
      spawnEnemy('boss');
      addText(state.player.x, state.player.y - 30, '보스 등장!', '#ef7d57', 2);
      beep(110, 0.5, 'sawtooth', 0.08, -60);
    }
  }
}

// ───────────────────────── 효과 ─────────────────────────
function addText(x, y, s, color = '#fff', life = 0.7) { state.texts.push({ x, y, s, color, life, max: life }); }
function burst(x, y, color, n = 6, spd = 50) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = spd * (0.4 + Math.random());
    state.fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.2, color });
  }
}

function damageEnemy(e, dmg, kx = 0, ky = 0) {
  if (e.hp <= 0) return;
  e.hp -= dmg;
  e.hit = 0.1;
  if (e.type !== 'boss') { e.kb.x += kx; e.kb.y += ky; }
  if (dmg >= 1) addText(e.x + (Math.random() - 0.5) * 6, e.y - 8, Math.round(dmg), '#ffffff', 0.45);
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  state.kills++;
  burst(e.x, e.y, e.type === 'skel' ? '#f4f4f4' : e.type === 'bat' ? '#b13e53' : e.type === 'boss' ? '#ef7d57' : '#38b764', e.type === 'boss' ? 30 : 6);
  beep(220 + Math.random() * 60, 0.05, 'square', 0.025, -120);
  if (e.type === 'boss') {
    for (let i = 0; i < 12; i++) state.gems.push({ x: e.x + (Math.random() - 0.5) * 40, y: e.y + (Math.random() - 0.5) * 40, xp: 5, big: true });
    state.drops.push({ x: e.x, y: e.y, kind: 'heart' });
    state.shake = 0.5;
  } else {
    state.gems.push({ x: e.x, y: e.y, xp: e.xp, big: e.xp >= 3 });
    if (Math.random() < 0.012) state.drops.push({ x: e.x, y: e.y, kind: 'heart' });
  }
}

// ───────────────────────── 무기 ─────────────────────────
function nearestEnemies(n) {
  const p = state.player;
  return state.enemies
    .filter(e => e.hp > 0)
    .map(e => ({ e, d: (e.x - p.x) ** 2 + (e.y - p.y) ** 2 }))
    .sort((a, b) => a.d - b.d).slice(0, n).map(o => o.e);
}
function updateWeapons(dt) {
  const p = state.player, W_ = state.weapons;

  // 단검
  if (W_.dagger) {
    const s = weaponStats('dagger');
    state.timers.dagger -= dt;
    if (state.timers.dagger <= 0) {
      const targets = nearestEnemies(1);
      if (targets.length) {
        state.timers.dagger = s.interval;
        const base = Math.atan2(targets[0].y - p.y, targets[0].x - p.x);
        for (let i = 0; i < s.count; i++) {
          const a = base + (i - (s.count - 1) / 2) * 0.18;
          state.shots.push({ x: p.x, y: p.y - 2, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, a, dmg: s.dmg, life: 1.2, pierce: W_.dagger >= 6 ? 2 : 1, hitSet: new Set() });
        }
        beep(880, 0.03, 'square', 0.015, 300);
      }
    }
  }

  // 불꽃 오라
  if (W_.fire) {
    const s = weaponStats('fire');
    state.timers.fire -= dt;
    if (state.timers.fire <= 0) {
      state.timers.fire = s.tick;
      for (const e of state.enemies) {
        if (e.hp > 0 && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (s.radius + e.r) ** 2) damageEnemy(e, s.dmg);
      }
    }
  }

  // 번개
  if (W_.bolt) {
    const s = weaponStats('bolt');
    state.timers.bolt -= dt;
    if (state.timers.bolt <= 0) {
      state.timers.bolt = s.interval;
      const onScreen = state.enemies.filter(e => e.hp > 0 && Math.abs(e.x - p.x) < W / 2 && Math.abs(e.y - p.y) < H / 2);
      for (let i = 0; i < s.count && onScreen.length; i++) {
        const tgt = onScreen.splice(Math.floor(Math.random() * onScreen.length), 1)[0];
        state.fx.push({ kind: 'bolt', x: tgt.x, y: tgt.y, life: 0.25, r: s.radius });
        for (const e of state.enemies) {
          if (e.hp > 0 && (e.x - tgt.x) ** 2 + (e.y - tgt.y) ** 2 < (s.radius + e.r) ** 2) damageEnemy(e, s.dmg);
        }
      }
      if (s.count) beep(1400, 0.12, 'sawtooth', 0.03, -1200);
    }
  }

  // 회전 고리
  if (W_.ring) {
    const s = weaponStats('ring');
    state.ringAngle += s.spin * dt;
    for (let i = 0; i < s.count; i++) {
      const a = state.ringAngle + i * Math.PI * 2 / s.count;
      const rx = p.x + Math.cos(a) * s.radius, ry = p.y + Math.sin(a) * s.radius;
      for (const e of state.enemies) {
        if (e.hp > 0 && e.ringHit <= 0 && (e.x - rx) ** 2 + (e.y - ry) ** 2 < (6 + e.r) ** 2) {
          e.ringHit = 0.4;
          damageEnemy(e, s.dmg, Math.cos(a) * 30, Math.sin(a) * 30);
        }
      }
    }
  }

  // 투사체 이동
  for (const sh of state.shots) {
    sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.life -= dt;
    for (const e of state.enemies) {
      if (e.hp <= 0 || sh.hitSet.has(e)) continue;
      if ((e.x - sh.x) ** 2 + (e.y - sh.y) ** 2 < (e.r + 3) ** 2) {
        sh.hitSet.add(e);
        damageEnemy(e, sh.dmg, sh.vx * 0.15, sh.vy * 0.15);
        sh.pierce--;
        if (sh.pierce <= 0) { sh.life = 0; break; }
      }
    }
  }
  state.shots = state.shots.filter(s => s.life > 0);
}

// ───────────────────────── 슬롯머신 ─────────────────────────
function weightedSymbol() {
  let total = 0;
  for (const k of SYMBOL_KEYS) total += SYMBOL_INFO[k].weight;
  let r = Math.random() * total;
  for (const k of SYMBOL_KEYS) { r -= SYMBOL_INFO[k].weight; if (r <= 0) return k; }
  return 'dagger';
}
function openSlot() {
  state.mode = 'slot';
  state.slot = {
    reels: [0, 1, 2].map(() => ({
      strip: Array.from({ length: 24 }, weightedSymbol),
      pos: Math.random() * 24, speed: 14 + Math.random() * 4, stopped: false, stopping: false, result: null,
    })),
    t: 0, done: false, resultText: null, applyT: 0,
  };
  beep(523, 0.08); beep(659, 0.08);
}
function stopNextReel() {
  const s = state.slot;
  const r = s.reels.find(r => !r.stopped && !r.stopping);
  if (!r) return;
  r.stopping = true;
  r.target = Math.ceil(r.pos) + 2;     // 두 칸 더 굴러간 뒤 멈춤
}
function updateSlot(dt) {
  const s = state.slot;
  s.t += dt;
  if (!s.done) {
    if (pressed.Space || pressed.Enter || tapped) stopNextReel();
    // 너무 오래 기다리면 자동으로 멈춤
    if (s.t > 2.2 + s.reels.filter(r => r.stopped || r.stopping).length * 0.6) stopNextReel();
    for (const r of s.reels) {
      if (r.stopped) continue;
      r.pos += r.speed * dt;
      if (r.stopping && r.pos >= r.target) {
        r.pos = r.target; r.stopped = true;
        r.result = r.strip[((r.target % 24) + 24) % 24];
        beep(330 + s.reels.filter(x => x.stopped).length * 110, 0.1, 'square', 0.05);
      }
    }
    if (s.reels.every(r => r.stopped)) { s.done = true; evaluateSlot(); }
  } else {
    s.applyT += dt;
    if (state.rerolls > 0 && s.canReroll && (pressed.KeyR || (tapped && tapPos && inRerollButton(tapPos)))) {
      state.rerolls--;
      revertSlot();
      openSlot();
      return;
    }
    if (s.applyT > 0.6 && (pressed.Space || pressed.Enter || (tapped && !(tapPos && inRerollButton(tapPos))))) closeSlot();
  }
}
function evaluateSlot() {
  const s = state.slot;
  const counts = {};
  for (const r of s.reels) counts[r.result] = (counts[r.result] || 0) + 1;
  const gains = [];
  let jackpot = null;
  s.snapshot = JSON.stringify({ w: state.weapons, maxHp: state.player.maxHp, hp: state.player.hp, curse: state.curse });
  for (const [k, n] of Object.entries(counts)) {
    if (k === 'skull') {
      if (n === 3) {
        jackpot = 'curse';
        state.curse = 30;
        for (let i = 0; i < 8; i++) spawnEnemy(state.time > 170 ? 'skel' : 'slime', true);
        gains.push('저주! 강한 적 등장, 30초간 경험치 1.5배');
      }
      continue;
    }
    const up = n === 3 ? 3 : n === 2 ? 2 : 1;
    if (n === 3) jackpot = k;
    applyUpgrade(k, up, gains);
  }
  if (!gains.length) gains.push('꽝! 아무 일도 없었어요');
  s.resultText = gains;
  s.jackpot = jackpot;
  s.canReroll = true;
  if (jackpot && jackpot !== 'curse') {
    state.flash = 0.4;
    // 잭팟: 주변 적에게 큰 피해
    const p = state.player;
    for (const e of state.enemies) if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 120 ** 2) damageEnemy(e, 200);
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.15, 'square', 0.06), i * 90));
  } else if (jackpot === 'curse') {
    beep(140, 0.5, 'sawtooth', 0.07, -80);
  } else {
    beep(660, 0.1, 'triangle', 0.06);
  }
}
function revertSlot() {
  const snap = JSON.parse(state.slot.snapshot);
  state.weapons = snap.w; state.player.maxHp = snap.maxHp; state.player.hp = snap.hp; state.curse = snap.curse;
}
function applyUpgrade(k, up, gains) {
  const p = state.player;
  if (k === 'heart') {
    state.weapons.heart = Math.min(MAX_WEAPON_LV, state.weapons.heart + up);
    p.maxHp += 10 * up;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25 * up);
    gains.push(`하트 +${up}: 최대 체력 ${p.maxHp}, 회복`);
    return;
  }
  const before = state.weapons[k];
  const after = Math.min(MAX_WEAPON_LV, before + up);
  state.weapons[k] = after;
  const label = SYMBOL_INFO[k].name;
  if (after === before) {
    p.hp = Math.min(p.maxHp, p.hp + 15 * up);
    gains.push(`${label} 최고 레벨! 대신 체력 회복`);
  } else if (before === 0) {
    gains.push(`새 무기 ${label} 획득! (Lv.${after})`);
  } else {
    gains.push(`${label} Lv.${before} → Lv.${after}`);
  }
}
function closeSlot() {
  state.slot = null;
  state.pendingLevelUps--;
  if (state.pendingLevelUps > 0) openSlot();
  else state.mode = 'play';
}
let rerollBtn = { x: 0, y: 0, w: 0, h: 0 };
function inRerollButton(pt) {
  return pt.x >= rerollBtn.x && pt.x <= rerollBtn.x + rerollBtn.w && pt.y >= rerollBtn.y && pt.y <= rerollBtn.y + rerollBtn.h;
}

// ───────────────────────── 업데이트 ─────────────────────────
function gainXp(n) {
  state.xp += n * xpMul();
  while (state.xp >= state.xpNeed) {
    state.xp -= state.xpNeed;
    state.level++;
    state.xpNeed = Math.floor(4 + state.level * 3 + state.level ** 1.6);
    state.pendingLevelUps++;
    if (state.level % 5 === 0) state.rerolls++;
  }
}

function update(dt) {
  if (state.mode === 'title') {
    if (pressed.Space || pressed.Enter || tapped) { state.mode = 'play'; beep(523, 0.1); }
    return;
  }
  if (state.mode === 'over' || state.mode === 'win') {
    if ((pressed.Space || pressed.Enter || tapped) && state.endT > 1) { newGame(); state.mode = 'play'; }
    state.endT += dt;
    return;
  }
  if (state.mode === 'pause') {
    if (pressed.Escape || pressed.KeyP || pressed.Space || tapped) state.mode = 'play';
    return;
  }
  if (state.mode === 'slot') { updateSlot(dt); updateFx(dt * 0.3); return; }
  if (pressed.Escape || pressed.KeyP) { state.mode = 'pause'; return; }

  state.time += dt;
  const p = state.player;

  // 이동
  const m = moveInput();
  p.x += m.x * p.speed * dt;
  p.y += m.y * p.speed * dt;
  if (m.x) p.face = m.x > 0 ? 1 : -1;
  p.walk = (m.x || m.y) ? p.walk + dt : 0;
  p.hurt = Math.max(0, p.hurt - dt);
  if (state.weapons.heart) p.hp = Math.min(p.maxHp, p.hp + 0.15 * state.weapons.heart * dt);
  state.curse = Math.max(0, state.curse - dt);

  spawnLogic(dt);
  updateWeapons(dt);

  // 적 이동 + 서로 밀어내기(격자)
  const grid = new Map();
  for (const e of state.enemies) {
    const key = ((e.x / 16) | 0) + ',' + ((e.y / 16) | 0);
    let arr = grid.get(key); if (!arr) grid.set(key, arr = []);
    arr.push(e);
  }
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    let vx = dx / d * e.speed, vy = dy / d * e.speed;
    const gx = (e.x / 16) | 0, gy = (e.y / 16) | 0;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const arr = grid.get((gx + ox) + ',' + (gy + oy)); if (!arr) continue;
      for (const o of arr) {
        if (o === e) continue;
        const ddx = e.x - o.x, ddy = e.y - o.y, dd = ddx * ddx + ddy * ddy, min = (e.r + o.r);
        if (dd > 0 && dd < min * min) { const k = (min - Math.sqrt(dd)) * 6; vx += ddx * k; vy += ddy * k; }
      }
    }
    e.x += (vx + e.kb.x) * dt; e.y += (vy + e.kb.y) * dt;
    e.kb.x *= 0.85; e.kb.y *= 0.85;
    e.hit = Math.max(0, e.hit - dt); e.ringHit -= dt; e.anim += dt;
    // 플레이어와 충돌
    if (d < e.r + 4 && p.hurt <= 0) {
      p.hp -= e.dmg;
      p.hurt = 0.5;
      state.shake = 0.15;
      beep(120, 0.12, 'sawtooth', 0.06, -50);
      if (p.hp <= 0) { endGame(false); return; }
    }
    // 너무 멀어진 적은 반대편으로 옮김
    if (d > 420 && e.type !== 'boss') { e.x = p.x - dx * 0.5; e.y = p.y - dy * 0.5; }
  }
  state.enemies = state.enemies.filter(e => e.hp > 0);

  // 보석 줍기
  const pr = pickupRange();
  for (const g of state.gems) {
    const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy);
    if (d < pr || g.pull) { g.pull = true; const s = 160 * dt; g.x += dx / (d || 1) * s; g.y += dy / (d || 1) * s; }
    if (d < 6) { g.taken = true; gainXp(g.xp); beep(1200 + Math.random() * 400, 0.025, 'triangle', 0.02); }
  }
  state.gems = state.gems.filter(g => !g.taken);
  if (state.gems.length > 400) {
    // 너무 많이 쌓인 보석은 하나로 합쳐서 경험치를 잃지 않게 함
    const old = state.gems.splice(0, state.gems.length - 399);
    const sum = old.reduce((a, g) => a + g.xp, 0);
    state.gems.push({ x: old[old.length - 1].x, y: old[old.length - 1].y, xp: sum, big: true });
  }
  for (const dr of state.drops) {
    if (Math.hypot(p.x - dr.x, p.y - dr.y) < 8) {
      dr.taken = true;
      p.hp = Math.min(p.maxHp, p.hp + 30);
      addText(p.x, p.y - 12, '+30', '#ef7d57');
      beep(880, 0.1, 'triangle', 0.05, 400);
    }
  }
  state.drops = state.drops.filter(d => !d.taken);

  updateFx(dt);

  if (state.pendingLevelUps > 0) openSlot();
  if (state.time >= GAME_LENGTH) endGame(true);
}
function updateFx(dt) {
  for (const f of state.fx) { f.life -= dt; if (f.kind === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.9; f.vy *= 0.9; } }
  state.fx = state.fx.filter(f => f.life > 0);
  for (const t of state.texts) { t.life -= dt; t.y -= 18 * dt; }
  state.texts = state.texts.filter(t => t.life > 0);
  state.shake = Math.max(0, state.shake - dt);
  state.flash = Math.max(0, state.flash - dt);
}
function endGame(win) {
  state.mode = win ? 'win' : 'over';
  state.endT = 0;
  const score = Math.floor(state.time);
  if (score > state.best) { state.best = score; localStorage.setItem('lss_best', String(score)); }
  if (win) [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => beep(f, 0.2, 'square', 0.06), i * 120));
  else beep(200, 0.6, 'sawtooth', 0.07, -150);
}

// ───────────────────────── 그리기 ─────────────────────────
function drawGround(cx, cy) {
  ctx.fillStyle = '#257179';
  ctx.fillRect(0, 0, W, H);
  // 바닥 무늬: 좌표로 정해지는 풀/돌 점
  const T = 16;
  const x0 = Math.floor((cx - W / 2) / T) - 1, y0 = Math.floor((cy - H / 2) / T) - 1;
  for (let ty = y0; ty < y0 + H / T + 3; ty++) for (let tx = x0; tx < x0 + W / T + 3; tx++) {
    const h = hash(tx, ty);
    const sx = Math.round(tx * T - cx + W / 2), sy = Math.round(ty * T - cy + H / 2);
    if ((tx + ty) % 2 === 0) { ctx.fillStyle = '#2a7d84'; ctx.fillRect(sx, sy, T, T); }
    if (h < 0.18) { ctx.fillStyle = '#38b764'; ctx.fillRect(sx + (h * 97 % 12), sy + (h * 53 % 12), 1, 2); ctx.fillRect(sx + (h * 97 % 12) + 2, sy + (h * 53 % 12) + 1, 1, 1); }
    else if (h < 0.24) { ctx.fillStyle = '#a7f070'; ctx.fillRect(sx + (h * 211 % 12), sy + (h * 131 % 12), 1, 1); }
    else if (h < 0.27) { ctx.fillStyle = '#566c86'; ctx.fillRect(sx + 5, sy + 6, 3, 2); ctx.fillStyle = '#94b0c2'; ctx.fillRect(sx + 5, sy + 6, 2, 1); }
    else if (h > 0.985) { ctx.fillStyle = '#ffcd75'; ctx.fillRect(sx + 7, sy + 7, 1, 1); ctx.fillStyle = '#ef7d57'; ctx.fillRect(sx + 6, sy + 7, 1, 1); ctx.fillRect(sx + 8, sy + 7, 1, 1); ctx.fillRect(sx + 7, sy + 6, 1, 1); ctx.fillRect(sx + 7, sy + 8, 1, 1); }
  }
}
function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }

function drawSprite(img, x, y, flip = false, s = 1) {
  const w = img.width * s, h = img.height * s;
  const dx = Math.round(x - w / 2), dy = Math.round(y - h / 2);
  if (flip) { ctx.save(); ctx.translate(dx + w, dy); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w, h); ctx.restore(); }
  else ctx.drawImage(img, dx, dy, w, h);
}

function renderWorld() {
  const p = state.player;
  let cx = p.x, cy = p.y;
  if (state.shake > 0) { cx += (Math.random() - 0.5) * 4; cy += (Math.random() - 0.5) * 4; }
  cx = Math.round(cx); cy = Math.round(cy);
  drawGround(cx, cy);
  const sx = x => x - cx + W / 2, sy = y => y - cy + H / 2;

  // 불꽃 오라
  if (state.weapons.fire) {
    const r = weaponStats('fire').radius;
    ctx.save();
    ctx.globalAlpha = 0.18 + 0.05 * Math.sin(state.time * 8);
    ctx.fillStyle = '#ef7d57';
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + state.time * 1.5;
      const rr = r - 2 + Math.sin(state.time * 10 + i) * 2;
      ctx.fillStyle = i % 2 ? '#ffcd75' : '#ef7d57';
      ctx.fillRect(Math.round(sx(p.x) + Math.cos(a) * rr), Math.round(sy(p.y) + Math.sin(a) * rr), 2, 2);
    }
    ctx.restore();
  }

  for (const g of state.gems) drawSprite(g.big ? SPR.bigGem : SPR.gem, sx(g.x), sy(g.y) + Math.sin(state.time * 5 + g.x) * 1);
  for (const d of state.drops) drawSprite(SPR.heartDrop, sx(d.x), sy(d.y) + Math.sin(state.time * 4) * 1.5);

  // 적 + 플레이어(아래쪽이 앞에 오도록 정렬)
  const list = state.enemies.slice();
  list.push({ isPlayer: true, y: p.y });
  list.sort((a, b) => a.y - b.y);
  for (const e of list) {
    if (e.isPlayer) {
      if (p.hurt > 0 && Math.floor(p.hurt * 20) % 2) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(Math.round(sx(p.x)) - 4, Math.round(sy(p.y)) + 5, 8, 2);
      const frame = p.walk > 0 ? Math.floor(p.walk * 8) % 2 : 0;
      drawSprite(SPR.player[frame], sx(p.x), sy(p.y), p.face < 0);
      continue;
    }
    const frames = e.hit > 0 ? WHITE[ENEMY_TYPES[e.type].spr] : SPR[ENEMY_TYPES[e.type].spr];
    const frame = Math.floor(e.anim * (e.type === 'bat' ? 8 : 3)) % 2;
    const bob = e.type === 'bat' ? Math.sin(e.anim * 6) * 2 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(Math.round(sx(e.x) - e.r), Math.round(sy(e.y) + e.r + 1), Math.round(e.r * 2), 2);
    if (e.elite) { ctx.fillStyle = 'rgba(177,62,83,0.5)'; ctx.fillRect(Math.round(sx(e.x) - e.r - 1), Math.round(sy(e.y) + e.r), Math.round(e.r * 2 + 2), 3); }
    drawSprite(frames[frame], sx(e.x), sy(e.y) + bob, e.x > p.x, e.scale);
    if (e.type === 'boss') {
      ctx.fillStyle = '#1a1c2c'; ctx.fillRect(Math.round(sx(e.x)) - 16, Math.round(sy(e.y)) - 18, 32, 4);
      ctx.fillStyle = '#b13e53'; ctx.fillRect(Math.round(sx(e.x)) - 15, Math.round(sy(e.y)) - 17, Math.round(30 * Math.max(0, e.hp / e.maxHp)), 2);
    }
  }

  // 회전 고리
  if (state.weapons.ring) {
    const s = weaponStats('ring');
    for (let i = 0; i < s.count; i++) {
      const a = state.ringAngle + i * Math.PI * 2 / s.count;
      const x = Math.round(sx(p.x + Math.cos(a) * s.radius)), y = Math.round(sy(p.y + Math.sin(a) * s.radius));
      ctx.fillStyle = '#1a1c2c'; ctx.fillRect(x - 3, y - 3, 6, 6);
      ctx.fillStyle = '#94b0c2'; ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = '#f4f4f4'; ctx.fillRect(x - 2, y - 2, 2, 1);
      ctx.fillStyle = '#1a1c2c'; ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  // 단검
  for (const sh of state.shots) {
    const x = sx(sh.x), y = sy(sh.y);
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(sh.a);
    ctx.fillStyle = '#1a1c2c'; ctx.fillRect(-4, -1.5, 9, 3);
    ctx.fillStyle = '#94b0c2'; ctx.fillRect(-1, -0.5, 5, 1);
    ctx.fillStyle = '#f4f4f4'; ctx.fillRect(1, -0.5, 3, 1);
    ctx.fillStyle = '#73464c'; ctx.fillRect(-4, -0.5, 3, 1);
    ctx.restore();
  }

  // 효과
  for (const f of state.fx) {
    if (f.kind === 'spark') { ctx.fillStyle = f.color; ctx.fillRect(Math.round(sx(f.x)), Math.round(sy(f.y)), 1, 1); }
    else if (f.kind === 'bolt') {
      const x = Math.round(sx(f.x)), y = Math.round(sy(f.y));
      ctx.fillStyle = f.life > 0.15 ? '#f4f4f4' : '#ffcd75';
      let bx = x;
      for (let yy = y - 120; yy < y; yy += 6) { const nx = x + (Math.random() - 0.5) * 8; ctx.fillRect(Math.min(bx, nx), yy, Math.abs(nx - bx) + 2, 6); bx = nx; }
      ctx.globalAlpha = f.life * 2;
      ctx.beginPath(); ctx.arc(x, y, f.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  return { sx, sy };
}

// 화면 해상도로 그리는 글자(한글이 깨지지 않도록)
function text(s, x, y, size, color = '#fff', align = 'left', outline = true) {
  const k = scale;
  sctx.font = `bold ${Math.round(size * k)}px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif`;
  sctx.textAlign = align; sctx.textBaseline = 'middle';
  if (outline) { sctx.lineWidth = Math.max(2, k); sctx.strokeStyle = '#1a1c2c'; sctx.strokeText(s, x * k, y * k); }
  sctx.fillStyle = color; sctx.fillText(s, x * k, y * k);
}
function box(x, y, w, h, fill = '#1a1c2c', border = '#f4f4f4') {
  ctx.fillStyle = border; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
}

function fmtTime(t) { t = Math.max(0, Math.floor(t)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; }

function renderHUD(textQueue) {
  const p = state.player;
  // 경험치 막대
  ctx.fillStyle = '#1a1c2c'; ctx.fillRect(0, 0, W, 5);
  ctx.fillStyle = '#41a6f6'; ctx.fillRect(1, 1, Math.round((W - 2) * Math.min(1, state.xp / state.xpNeed)), 3);
  // 체력 막대
  box(6, 10, 60, 6, '#333c57');
  ctx.fillStyle = '#b13e53'; ctx.fillRect(6, 10, Math.round(60 * Math.max(0, p.hp / p.maxHp)), 6);
  ctx.fillStyle = '#ef7d57'; ctx.fillRect(6, 10, Math.round(60 * Math.max(0, p.hp / p.maxHp)), 2);
  // 무기 아이콘
  let ix = 6;
  for (const k of ['dagger', 'fire', 'bolt', 'ring', 'heart', 'coin']) {
    const L = state.weapons[k]; if (!L) continue;
    box(ix, 20, 14, 14, '#333c57', '#566c86');
    ctx.drawImage(SYMBOLS[k], ix + 1, 21);
    const lx = ix;
    textQueue.push(() => text(String(L), lx + 13, 33, 6, '#ffcd75', 'right'));
    ix += 17;
  }
  textQueue.push(() => {
    text(`${Math.ceil(p.hp)}/${p.maxHp}`, 70, 13, 6, '#f4f4f4');
    text(fmtTime(GAME_LENGTH - state.time), W / 2, 13, 10, state.time > GAME_LENGTH - 60 ? '#ffcd75' : '#f4f4f4', 'center');
    text(`Lv.${state.level}`, W - 6, 11, 7, '#73eff7', 'right');
    text(`처치 ${state.kills}`, W - 6, 21, 6, '#f4f4f4', 'right');
    text(`다시돌리기 ${state.rerolls}`, W - 6, 30, 6, '#ffcd75', 'right');
    if (state.curse > 0) text(`저주 ${Math.ceil(state.curse)}초 · 경험치 1.5배`, W / 2, 25, 6, '#ef7d57', 'center');
  });
  // 터치 조이스틱 표시
  if (touch.active) {
    const o = toGame(touch.ox, touch.oy), c = toGame(touch.x, touch.y);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#f4f4f4';
    ctx.beginPath(); ctx.arc(o.x, o.y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.6;
    const dx = c.x - o.x, dy = c.y - o.y, d = Math.hypot(dx, dy), k = d > 12 ? 12 / d : 1;
    ctx.beginPath(); ctx.arc(o.x + dx * k, o.y + dy * k, 6, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function renderSlot(textQueue) {
  const s = state.slot;
  ctx.fillStyle = 'rgba(26,28,44,0.6)'; ctx.fillRect(0, 0, W, H);
  const bx = W / 2 - 80, by = 34, bw = 160, bh = 132;
  // 슬롯머신 몸통
  box(bx, by, bw, bh, '#b13e53', '#1a1c2c');
  ctx.fillStyle = '#ef7d57'; ctx.fillRect(bx, by, bw, 3);
  ctx.fillStyle = '#5d275d'; ctx.fillRect(bx, by + bh - 4, bw, 4);
  // 전구
  for (let i = 0; i < 10; i++) {
    const on = (Math.floor(s.t * 8) + i) % 2 === 0;
    ctx.fillStyle = on ? '#ffcd75' : '#73464c';
    ctx.fillRect(bx + 8 + i * 15, by + 6, 4, 4);
  }
  // 릴
  const rw = 36, rh = 54, gap = 8, rx0 = W / 2 - (rw * 3 + gap * 2) / 2, ry = by + 20;
  s.reels.forEach((r, i) => {
    const rx = rx0 + i * (rw + gap);
    box(rx, ry, rw, rh, '#f4f4f4', '#1a1c2c');
    ctx.save();
    ctx.beginPath(); ctx.rect(rx, ry, rw, rh); ctx.clip();
    const cell = 26;
    const base = Math.floor(r.pos), frac = r.pos - base;
    for (let k = -2; k <= 2; k++) {
      const idx = (((base - k) % 24) + 24) % 24;
      const y = ry + rh / 2 - 12 + (k + frac) * cell;
      ctx.drawImage(SYMBOLS[r.strip[idx]], rx + rw / 2 - 12, Math.round(y), 24, 24);
    }
    ctx.restore();
    // 위아래 그림자
    ctx.fillStyle = 'rgba(26,28,44,0.25)'; ctx.fillRect(rx, ry, rw, 8); ctx.fillRect(rx, ry + rh - 8, rw, 8);
    if (r.stopped && s.done) {
      const counts = s.reels.filter(o => o.result === r.result).length;
      if (counts >= 2 && r.result !== 'skull' && Math.floor(s.t * 6) % 2) {
        ctx.strokeStyle = '#ffcd75'; ctx.lineWidth = 2; ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
      }
    }
  });
  // 가운데 줄
  ctx.fillStyle = '#ffcd75';
  ctx.fillRect(rx0 - 5, ry + rh / 2 - 1, 3, 3);
  ctx.fillRect(rx0 + rw * 3 + gap * 2 + 2, ry + rh / 2 - 1, 3, 3);

  const titleY = by + 13;
  textQueue.push(() => text(s.jackpot && s.jackpot !== 'curse' && s.done ? '★ 잭팟! ★' : '레벨 업! 럭키 스핀', W / 2, titleY - 20, 9, '#ffcd75', 'center'));

  if (!s.done) {
    const left = s.reels.filter(r => !r.stopped && !r.stopping).length;
    textQueue.push(() => text(left ? `스페이스 / 터치로 멈추기 (${3 - left + 1}번째 칸)` : '...', W / 2, by + bh - 22, 7, '#f4f4f4', 'center'));
  } else {
    const lines = s.resultText;
    textQueue.push(() => lines.forEach((l, i) => text(l, W / 2, ry + rh + 12 + i * 10, 7, '#f4f4f4', 'center')));
    // 다시 돌리기 버튼
    if (state.rerolls > 0) {
      rerollBtn = { x: bx + bw / 2 - 40, y: by + bh + 6, w: 80, h: 14 };
      box(rerollBtn.x, rerollBtn.y, rerollBtn.w, rerollBtn.h, '#5d275d', '#ffcd75');
      textQueue.push(() => text(`다시 돌리기 (R) ×${state.rerolls}`, W / 2, rerollBtn.y + 7, 6, '#ffcd75', 'center'));
    } else rerollBtn = { x: -99, y: -99, w: 0, h: 0 };
    if (s.applyT > 0.6) textQueue.push(() => text('스페이스 / 터치로 계속', W / 2, H - 14, 7, Math.floor(s.t * 3) % 2 ? '#f4f4f4' : '#94b0c2', 'center'));
  }
}

function renderTitle(textQueue) {
  ctx.fillStyle = 'rgba(26,28,44,0.55)'; ctx.fillRect(0, 0, W, H);
  // 제목 옆 장식
  const t = performance.now() / 1000;
  ['dagger', 'fire', 'bolt', 'ring', 'heart', 'coin', 'skull'].forEach((k, i) => {
    ctx.drawImage(SYMBOLS[k], W / 2 - 7 * 14 + i * 28 + 1, 92 + Math.round(Math.sin(t * 3 + i) * 3), 24, 24);
  });
  drawSprite(SPR.player[Math.floor(t * 4) % 2], W / 2, 140, false, 2);
  textQueue.push(() => {
    text('럭키 스핀 서바이버', W / 2, 46, 20, '#ffcd75', 'center');
    text('LUCKY SPIN SURVIVOR', W / 2, 68, 8, '#73eff7', 'center');
    text('이동: WASD / 방향키 / 화면 드래그   ·   공격은 자동!', W / 2, 166, 7, '#f4f4f4', 'center');
    text('레벨이 오르면 슬롯을 돌려 무기를 얻어요. 10분을 버티면 승리!', W / 2, 178, 7, '#f4f4f4', 'center');
    text(Math.floor(t * 2) % 2 ? '스페이스 또는 화면을 눌러 시작' : '', W / 2, 196, 8, '#ffcd75', 'center');
    if (state.best) text(`최고 기록 ${fmtTime(state.best)}`, W / 2, 207, 6, '#94b0c2', 'center');
  });
}

function renderEnd(textQueue) {
  ctx.fillStyle = 'rgba(26,28,44,0.7)'; ctx.fillRect(0, 0, W, H);
  const win = state.mode === 'win';
  textQueue.push(() => {
    text(win ? '살아남았다!' : '쓰러졌다...', W / 2, 60, 18, win ? '#ffcd75' : '#ef7d57', 'center');
    text(`버틴 시간 ${fmtTime(state.time)}   ·   레벨 ${state.level}   ·   처치 ${state.kills}`, W / 2, 96, 8, '#f4f4f4', 'center');
    text(`최고 기록 ${fmtTime(state.best)}`, W / 2, 112, 7, '#94b0c2', 'center');
    if (state.endT > 1) text('스페이스 또는 화면을 눌러 다시 시작', W / 2, 150, 8, '#ffcd75', 'center');
  });
}

function renderPause(textQueue) {
  ctx.fillStyle = 'rgba(26,28,44,0.6)'; ctx.fillRect(0, 0, W, H);
  textQueue.push(() => { text('일시정지', W / 2, H / 2 - 8, 14, '#f4f4f4', 'center'); text('스페이스 / 터치로 계속', W / 2, H / 2 + 12, 7, '#94b0c2', 'center'); });
}

function render() {
  const textQueue = [];
  ctx.imageSmoothingEnabled = false;
  renderWorld();
  if (state.mode !== 'title') renderHUD(textQueue);
  if (state.mode === 'slot') renderSlot(textQueue);
  if (state.mode === 'title') renderTitle(textQueue);
  if (state.mode === 'over' || state.mode === 'win') renderEnd(textQueue);
  if (state.mode === 'pause') renderPause(textQueue);
  if (state.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${state.flash})`; ctx.fillRect(0, 0, W, H); }

  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(buf, 0, 0, screen.width, screen.height);
  // 떠오르는 숫자/글자
  if (state.mode !== 'title') {
    const p = state.player;
    for (const t of state.texts) {
      sctx.globalAlpha = Math.min(1, t.life / t.max * 2);
      text(String(t.s), t.x - p.x + W / 2, t.y - p.y + H / 2, t.s.length > 4 ? 9 : 5, t.color, 'center');
    }
    sctx.globalAlpha = 1;
  }
  for (const f of textQueue) f();
}

// ───────────────────────── 메인 루프 ─────────────────────────
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  pressed = {}; tapped = false; tapPos = null;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// 테스트용: 브라우저 콘솔에서 상태 확인
window.__game = { get state() { return state; }, newGame, openSlot, update, keys, setPressed: k => { pressed[k] = true; } };

// 주사위 기사단 v1.0 — 주사위로 병사를 뽑아 성을 지키는 픽셀 게임
// 라이브러리 없이 HTML5 Canvas 하나로 동작합니다.
'use strict';

// ═════════════════════════ 화면 ═════════════════════════
const W = 384, H = 216;
const screen = document.getElementById('screen');
const sctx = screen.getContext('2d');
const buf = document.createElement('canvas');
buf.width = W * 2; buf.height = H * 2;   // 세상은 2배 촘촘하게 그림 (좌표는 384x216 그대로)
const ctx = buf.getContext('2d');
let scale = 3;
function resize() {
  const s = Math.max(1, Math.min(window.innerWidth / W, window.innerHeight / H));
  scale = s >= 2 ? Math.floor(s) : s;
  screen.width = Math.round(W * scale); screen.height = Math.round(H * scale);
  screen.style.marginTop = Math.max(0, (window.innerHeight - screen.height) / 2) + 'px';
}
window.addEventListener('resize', resize); resize();

const rnd = n => Math.floor(Math.random() * n);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ═════════════════════════ 도트 그림 ═════════════════════════
const PAL = {
  K: '#1a1c2c', S: '#ffcd75', E: '#1a1c2c', Y: '#ffcd75', y: '#a05b3a', G: '#38b764', g: '#a7f070',
  B: '#3b5dc9', b: '#41a6f6', M: '#94b0c2', W: '#f4f4f4', R: '#b13e53', r: '#ef7d57', P: '#5d275d',
  p: '#b55088', N: '#73464c', L: '#29366f', c: '#73eff7', D: '#333c57', T: '#566c86', O: '#257179', o: '#1f5e3a',
};
function makeSprite(rows, pal = PAL) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const ch = row[x]; if (ch !== '.' && pal[ch]) { c.fillStyle = pal[ch]; c.fillRect(x, y, 1, 1); } } });
  return cv;
}
const tintCache = new Map();
function tinted(sprite, color) {
  let m = tintCache.get(sprite);
  if (!m) { m = {}; tintCache.set(sprite, m); }
  if (m[color]) return m[color];
  const cv = document.createElement('canvas'); cv.width = sprite.width; cv.height = sprite.height;
  const c = cv.getContext('2d'); c.drawImage(sprite, 0, 0);
  c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, cv.width, cv.height);
  cv.hd = sprite.hd; cv.k = sprite.k; cv.abs = sprite.abs;
  return (m[color] = cv);
}
const pair = (a, b, pal) => [makeSprite(a, pal), makeSprite(b, pal)];

// ── 해상도 2배 도트 만들기: Scale2x로 모서리를 다듬고, 얇은 외곽선과 위밝게·아래어둡게 명암을 넣음 ──
function shadeColor(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (k > 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
}
function hi(src, { outline = true, shade = true, up = 2 } = {}) {
  const w = src.width, h = src.height;
  const d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const at = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return null; const i = (y * w + x) * 4; return d[i + 3] < 128 ? null : '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); };
  const W2 = w * up + 2, H2 = h * up + 2;   // 외곽선 자리 1px
  const g = Array.from({ length: H2 }, () => Array(W2).fill(null));
  if (up === 1) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y + 1][x + 1] = at(x, y); }
  else for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
    const e0 = (C === A && C !== D && A !== B) ? A : P;
    const e1 = (A === B && A !== C && B !== D) ? B : P;
    const e2 = (D === C && D !== B && C !== A) ? C : P;
    const e3 = (B === D && B !== A && D !== C) ? D : P;
    g[y * 2 + 1][x * 2 + 1] = e0; g[y * 2 + 1][x * 2 + 2] = e1; g[y * 2 + 2][x * 2 + 1] = e2; g[y * 2 + 2][x * 2 + 2] = e3;
  }
  const DARK = '#1a1c2c';
  const out = g.map(r => r.slice());
  if (shade) for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const c = g[y][x]; if (!c || c === DARK) continue;
    const up = g[y - 1] ? g[y - 1][x] : null, dn = g[y + 1] ? g[y + 1][x] : null, lf = g[y][x - 1], rt = g[y][x + 1];
    if (!up || up === DARK) out[y][x] = shadeColor(c, 0.22);
    else if (!dn || dn === DARK) out[y][x] = shadeColor(c, -0.25);
    else if (!rt || rt === DARK) out[y][x] = shadeColor(c, -0.12);
    else if (!lf || lf === DARK) out[y][x] = shadeColor(c, 0.1);
  }
  if (outline) for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    if (g[y][x]) continue;
    const n = [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => { const r = g[y + dy]; const c = r && r[x + dx]; return c && c !== DARK; });
    if (n) out[y][x] = DARK;
  }
  const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2;
  const c = cv.getContext('2d');
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (out[y][x]) { c.fillStyle = out[y][x]; c.fillRect(x, y, 1, 1); }
  return cv;
}

// 아군: 오른쪽을 봄. [0]=기본 [1]=공격
const UNIT_SPR = {
  farmer: pair(
    ['...yYYy...', '..YYYYYY..', '...KSSK...', '...SSSE...', '....SS..N.', '...GGGGWN.', '..SGGGG.N.', '...GGGG.N.', '...LL.L.N.', '...L..L...'],
    ['...yYYy...', '..YYYYYY..', '...KSSK...', '...SSSE...', '....SS....', '...GGGGSNW', '..SGGGG..N', '...GGGG...', '...LL.L...', '...L..L...']),
  spear: pair(
    ['....MM...W', '...MMMM..M', '...KSSK..N', '...SSSE..N', '....SS...N', '...BBBBSSN', '..SBBBB..N', '...BBBB..N', '...LL.L..N', '...L..L...'],
    ['....MM......', '...MMMM.....', '...KSSK.....', '...SSSE.....', '....SS......', '...BBBBNNNNMW', '..SBBBB.....', '...BBBB.....', '...LL.L.....', '...L..L.....']),
  archer: pair(
    ['...oGGo...', '..oGGGGo..', '..oKSSKN..', '...SSSEN..', '....SS..N.', '...GGGGS.N', '..SGGGG..N', '...GGGG.N.', '...NN.NN..', '...N..N...'],
    ['...oGGo...', '..oGGGGo..', '..oKSSKN..', '...SSSE.N.', '....SS..WN', '...GGGGSSN', '..SGGGG..N', '...GGGG.N.', '...NN.NN..', '...N..N...']),
  knight: pair(
    ['....RR....', '...MMMR...', '..MMMMMM..', '..MKKKKM..', '..MMMMMM..', '.WMMMMMM.W', 'WBWMMMM..M', 'WBWMMMM..M', '.W.MM.M...', '...M..M...'],
    ['....RR....', '...MMMR...', '..MMMMMM..', '..MKKKKM..', '..MMMMMM..', '.WMMMMMMWW', 'WBWMMMMMMW', 'WBWMMMM...', '.W.MM.M...', '...M..M...']),
  mage: pair(
    ['....P.....', '...PPP..c.', '..PPPPP.N.', '.PPPPPPPN.', '...SSSE.N.', '...PPPPSN.', '..SPpPP.N.', '...PPPP.N.', '..PPPPPPN.', '..PPPPPP..'],
    ['....P.....', '...PPP...c', '..PPPPP.cWc', '.PPPPPPP.N', '...SSSE.N.', '...PPPPSN.', '..SPpPP.N.', '...PPPP.N.', '..PPPPPPN.', '..PPPPPP..']),
};
// 적: 왼쪽을 봄
const GOB = ['..........', '.g..gg..g.', '.ggggggg..', '..gEggEg..', '..ggggggN.', '...NNNN.N.', '..gNNNNgN.', '...NNNN...', '...gg.g...', '...g..g...'];
const GOB2 = ['..........', '.g..gg..g.', '.ggggggg..', '..gEggEg..', '..gggggg..', 'NNNNNN....', '..gNNNNg..', '...NNNN...', '...gg.g...', '...g..g...'];
const ORC = ['....oooo....', '...oooooo...', '..oEooooEo..', '..oooooooo..', '..oWooooWo..', 'N..oooooo...', 'N.NNNNNNNN..', 'NNoNNNNNNo..', 'N..NNNNNN...', 'N..NNNNNN...', '...oo..oo...', '...oo..oo...'];
const ORC2 = ['....oooo....', '...oooooo...', '..oEooooEo..', '..oooooooo..', '..oWooooWo..', '...oooooo...', 'NNNNNNNNNN..', 'N.oNNNNNNo..', '...NNNNNN...', '...NNNNNN...', '...oo..oo...', '...oo..oo...'];
const TROLL_PAL = Object.assign({}, PAL, { o: '#5d275d', N: '#333c57', E: '#ef7d57' });
const DRAGON_A = [
  '..........KK..........',
  '.........KRRK....K....',
  '...KK...KRRRRK..KRK...',
  '..KRRK.KRRRRRRKKRRK...',
  '.KRYRRKRRRRRRRRRRRK...',
  'KRRRRRRRRRRRRRRRRK....',
  'KWKWRRrrrRRRRRRRRRK...',
  '.K.KRRrrrrRRRRRRRRRK..',
  '....KRrrrrRRRRRRRRRRKK',
  '....KRRrrRRRKRRRRRRRRK',
  '.....KRRRRRK.KRRRK.KK.',
  '......KRK.RK..KRK.....',
  '......KK..KK...KK.....',
];
const DRAGON_B = [
  '......................',
  '..........KK..........',
  '...KK....KRRK...KK....',
  '..KRRK..KRRRRK.KRRK...',
  '.KRYRRKKRRRRRRKRRRK...',
  'KRRRRRRRRRRRRRRRRK....',
  'KWKWRRrrrRRRRRRRRRK...',
  '.K.KRRrrrrRRRRRRRRRK..',
  '....KRrrrrRRRRRRRRRRKK',
  '....KRRrrRRRKRRRRRRRRK',
  '.....KRRRRRK.KRRRK.KK.',
  '......KRK.RK..KRK.....',
  '......KK..KK...KK.....',
];
const DRAGON_PAL = Object.assign({}, PAL, { R: '#333c57', r: '#5d275d', Y: '#ef7d57' });
const ENEMY_SPR = {
  goblin: pair(GOB, GOB2),
  wolf: pair(
    ['............', '.MM.........', 'MMMM......M.', 'EMMMMMMMMMM.', 'WMMMMMMMMM..', '.MMMMMMMMM..', '..M.M..M.M..', '..M.M..M.M..'],
    ['............', '.MM.........', 'MMMM......M.', 'EMMMMMMMMMM.', 'WMMMMMMMMM..', '.MMMMMMMMM..', '.M..M.M..M..', 'M...M.M...M.']),
  orc: pair(ORC, ORC2),
  shaman: pair(
    ['.W........', 'WMW.gg....', '.N.ggggg..', '.NgEggEg..', '.Ngggggg..', '.N.pppp...', '.NgppppG..', '.N.pppp...', '.N.gg.g...', '...g..g...'],
    ['rWr.......', 'WrW.gg....', '.N.ggggg..', '.NgEggEg..', '.Ngggggg..', '.N.pppp...', '.NgppppG..', '.N.pppp...', '.N.gg.g...', '...g..g...']),
  shield: pair(
    ['..........', '.g..gg..g.', '.ggggggg..', '..gEggEg..', '.MMgggggg.', 'MWMNNNN...', 'MWMNNNNg..', 'MWMNNNN...', '.MMgg.g...', '...g..g...'],
    ['..........', '.g..gg..g.', '.ggggggg..', '..gEggEg..', 'MMMgggggg.', 'WWMNNNN...', 'WWMNNNNg..', 'MMMNNNN...', '...gg.g...', '...g..g...']),
  bat: pair(
    ['KK..K..K..KK', 'KpK.KKKK.KpK', 'KppKPPPPKppK', '.KPPPYPYPPK.', '..KPPPPPPK..', '...KK..KK...'],
    ['....K..K....', '...KKKKKK...', '.KKPPPPPPKK.', 'KppPPYPYPPpK', 'KpKPPPPPPKpK', 'KK.KK..KK.KK']),
  bomber: pair(
    ['....rY....', '...KKK....', '..KDKKK...', '..KKKKK...', '.g.KKK.g..', '.ggggggg..', '..gEggEg..', '..gggggg..', '...NNNN...', '...gg.g...', '...g..g...'],
    ['....Yr....', '...KKK....', '..KDKKK...', '..KKKKK...', '.g.KKK.g..', '.ggggggg..', '..gEggEg..', '..gggggg..', '...NNNN...', '..g.g.g...', '..g...g...']),
  skel: pair(
    ['..WWWW....', '.WWWWWW...', '.WKWWKW...', '.WWWWWW...', '..WKWK....', '...WWW.M..', '..WMWMWM..', '...WWW.M..', '...W.W....', '..WW.WW...'],
    ['..WWWW....', '.WWWWWW...', '.WKWWKW...', '.WWWWWW...', '..WKWK....', 'MMMWWW....', '..WMWMW...', '...WWW....', '...W.W....', '...W..W...']),
  golem: pair(
    ['...TTTTT....', '..TMMMMMT...', '..TcMMcMT...', '..TMMMMMT...', 'TTTTTTTTTTT.', 'TMMDMMMDMMT.', 'TMMMMMMMMMT.', 'TT.TMMMT.TT.', '...TMMMT....', '...TDTDT....', '..TT...TT...', '..TT...TT...'],
    ['...TTTTT....', '..TMMMMMT...', '..TcMMcMT...', '..TMMMMMT...', '.TTTTTTTTTTT', 'TTMDMMMDMMT.', 'TMMMMMMMMMT.', 'T..TMMMT..T.', '...TMMMT....', '...TDTDT....', '..TT...TT...', '..TT...TT...']),
  troll: pair(ORC, ORC2, TROLL_PAL),
  dragon: pair(DRAGON_A, DRAGON_B, DRAGON_PAL),
};
let CASTLE = makeSprite([
  '..K.K.K........K.K.K..',
  '..KTKTK........KTKTK..',
  '..KTTTK........KTTTK..',
  '..KTMTK........KTMTK..',
  '..KTTTK........KTTTK..',
  'K.KTTTKK.KKKK.KKTTTK.K',
  'KTKTTTKTKTTTTKTKTTTKTK',
  'KTTTTTTTTTTTTTTTTTTTTK',
  'KTMTTTTTMTTTTTMTTTTMTK',
  'KTTTTTTTTTRRTTTTTTTTTK',
  'KTTTMTTTTRYYRTTTTMTTTK',
  'KTTTTTTTTTRRTTTTTTTTTK',
  'KTMTTTTTTTTTTTTTTTMTTK',
  'KTTTTTTTKKKKKKTTTTTTTK',
  'KTTTTTTKNNNNNNKTTTTTTK',
  'KTTMTTTKNyNNyNKTTTMTTK',
  'KTTTTTTKNyNNyNKTTTTTTK',
  'KTTTTTTKNNNYNNKTTTTTTK',
  'KTTTTTTKNNNNNNKTTTTTTK',
  'KKKKKKKKKKKKKKKKKKKKKK',
]);
let BONES = makeSprite(['..........', '..........', '..........', '..........', '..........', '..........', '..........', '.W..WW....', 'WMWWWWW.W.', '.W.WKWKWW.']);
const COIN = makeSprite(['.KKK.', 'KYYrK', 'KYWrK', 'KYYrK', '.KKK.']);
const TREE = makeSprite(['...oo...', '..oGGo..', '.oGgGGo.', 'oGGGGgGo', '.oGGGGo.', 'oGgGGGGo', '.ooGGoo.', '...NN...', '...NN...']);
// 유물 아이콘(10x10)
const RELIC_ICON = {
  die:      makeSprite(['KKKKKKKKKK', 'KWWWWWWWWK', 'KWKWWWWKWK', 'KWWWWWWWWK', 'KWWWKKWWWK', 'KWWWKKWWWK', 'KWWWWWWWWK', 'KWKWWWWKWK', 'KWWWWWWWWK', 'KKKKKKKKKK']),
  reroll:   makeSprite(['...KKKK...', '..KbbbbK..', '.KbK..KbK.', 'KbK....KK.', 'KbK..KKKKK', 'KbK...KbK.', '.KbK...K..', '..KbbbbK..', '...KKKK...', '..........']),
  wall:     makeSprite(['K.K.KK.K.K', 'KTKTKKTKTK', 'KTTTTTTTTK', 'KTMTTTTMTK', 'KTTTTTTTTK', 'KTTMTTMTTK', 'KTTTTTTTTK', 'KTMTTTTMTK', 'KTTTTTTTTK', 'KKKKKKKKKK']),
  forge:    makeSprite(['......KK..', '.....KWMK.', '....KWMK..', '...KWMK...', '..KWMK....', 'KKKMK.....', 'KyKK......', '.KyK......', '..KyK.....', '...KK.....']),
  eye:      makeSprite(['..........', '..KKKKKK..', '.KWWWWWWK.', 'KWWKbbKWWK', 'KWKbKKbKWK', 'KWKbKKbKWK', 'KWWKbbKWWK', '.KWWWWWWK.', '..KKKKKK..', '..........']),
  mana:     makeSprite(['....KK....', '...KccK...', '..KcWccK..', '.KcWccccK.', '.KcccccbK.', 'KcccccbbcK', 'KccccbbbcK', '.KccbbbcK.', '..KKccKK..', '....KK....']),
  coop:     makeSprite(['..KKKKKK..', '.KyYYYYyK.', 'KYYYYYYYYK', '.KKSSSSKK.', '..KSESESK.', '..KSSSSK..', '.KGGGGGGK.', 'KSGGGGGGSK', '.KGGGGGGK.', '..KK..KK..']),
  catapult: makeSprite(['........KK', '.......KMK', '......KyK.', '.....KyK..', '....KyK...', 'KKKKyKKKKK', 'KyyyyyyyyK', 'KKKKKKKKKK', '.KMK..KMK.', '..K....K..']),
  crown:    makeSprite(['..........', 'K...KK...K', 'KYK.KK.KYK', 'KYYKYYKYYK', 'KYYYYYYYYK', 'KYRYYYYRYK', 'KYYYYYYYYK', 'KKKKKKKKKK', '..........', '..........']),
  horn:     makeSprite(['..........', 'KK........', 'KYKK......', 'KYYYKK....', 'KYYYYYKKK.', 'KYYYYYYYYK', 'KYYYYYKKK.', 'KYYYKK....', 'KYKK......', 'KK........']),
  even:     makeSprite(['KKKKKKKKKK', 'KWWWWWWWWK', 'KWKWWWWKWK', 'KWWWWWWWWK', 'KWWWWWWWWK', 'KWWWWWWWWK', 'KWWWWWWWWK', 'KWKWWWWKWK', 'KWWWWWWWWK', 'KKKKKKKKKK']),
  oath:     makeSprite(['..KKKKKK..', '.KMMMMMMK.', 'KMWMMMMMMK', 'KMMMRRMMMK', 'KMMRRRRMMK', 'KMMMRRMMMK', '.KMMMMMMK.', '..KMMMMK..', '...KMMK...', '....KK....']),
};

// 모든 캐릭터·성을 2배 해상도로
// ── 손으로 그린 병사(2배 해상도): 공통 몸에 직업별 모자·옷·무기를 얹음 ──
const BASE_BODY = [
  '........................',
  '........................',
  '........................',
  '.......HHHHHH...........',
  '......HHHHHHHH..........',
  '......HSSSSSSSS.........',
  '......HSSSSSSES.........',
  '......SSSSSSSES.........',
  '.......SSSSSSSS.........',
  '.......SrSSSSSS.........',
  '........SSSSSS..........',
  '.........SSSS...........',
  '.......XXXXXXXX.........',
  '......XXXXXXXXXX........',
  '......XXXXXXXXXXSS......',
  '......SXXXXXXXXX........',
  '.......XXXXXXXX.........',
  '.......BBBBBBBB.........',
  '.......LLLLLLLL.........',
  '.......LLL..LLL.........',
  '.......LLL..LLL.........',
  '......NNNN..NNNN........',
];
function composeUnit(cloth, edits) {
  const g = BASE_BODY.map(r => r.split(''));
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) {
    if (g[y][x] === 'X') g[y][x] = cloth;
    if (g[y][x] === 'H') g[y][x] = 'y';
    if (g[y][x] === 'B') g[y][x] = 'N';
  }
  edits(g, (x, y, ch) => { if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = ch; }, (x, y, str) => { for (let i = 0; i < str.length; i++) if (str[i] !== '.') { const yy = y, xx = x + i; if (yy >= 0 && yy < g.length && xx < g[0].length) g[yy][xx] = str[i]; } });
  return hi(makeSprite(g.map(r => r.join(''))), { up: 1 });
}
function vline(put, x, y0, y1, ch) { for (let y = y0; y <= y1; y++) put(x, y, ch); }
function hline(put, x0, x1, y, ch) { for (let x = x0; x <= x1; x++) put(x, y, ch); }
const HAND = {
  farmer: [0, 1].map(f => composeUnit('G', (g, put, row) => {
    row(7, 2, 'YYYYYY'); row(6, 3, 'YYYYYYYY'); row(3, 4, 'yyyyyyyyyyyyyy'); row(7, 5, 'SSSSSSS');
    row(8, 12, 'W'); row(13, 12, 'W'); row(10, 15, 'Y');
    const dx = f ? 2 : 0, dy = f ? -2 : 0;
    vline(put, 17 + dx, 3 + dy, 21 + dy, 'N');
    put(16 + dx, 0 + dy, 'M'); put(18 + dx, 0 + dy, 'M'); put(16 + dx, 1 + dy, 'M'); put(18 + dx, 1 + dy, 'M'); hline(put, 16 + dx, 18 + dx, 2 + dy, 'M'); put(17 + dx, 1 + dy, 'W');
    if (f) row(16, 14, 'SSS');
  })),
  spear: [0, 1].map(f => composeUnit('B', (g, put, row) => {
    row(8, 2, 'MMMM'); row(7, 3, 'MWMMMM'); row(6, 4, 'MMMMMMMM'); row(6, 5, 'MS'); row(6, 6, 'M'); row(13, 12, 'b'); row(8, 13, 'bbb');
    if (!f) { vline(put, 18, 3, 21, 'N'); put(18, 0, 'W'); put(18, 1, 'M'); put(17, 2, 'M'); put(18, 2, 'M'); put(19, 2, 'M'); }
    else { hline(put, 15, 21, 14, 'N'); put(22, 14, 'M'); put(23, 14, 'W'); put(22, 13, 'M'); put(22, 15, 'M'); row(16, 14, 'SS'); }
  })),
  archer: [0, 1].map(f => composeUnit('G', (g, put, row) => {
    row(7, 2, 'oooo'); row(6, 3, 'oGGGGGo'); row(5, 4, 'oGGGGGGGo'); row(5, 5, 'oG'); row(5, 6, 'oG'); row(5, 7, 'oo'); row(6, 8, 'o');
    row(7, 12, 'NNNNNNNN'); row(14, 13, 'N');
    const bx = f ? 16 : 17;
    put(bx, 8, 'N'); put(bx + 1, 9, 'N'); put(bx + 2, 10, 'N'); vline(put, bx + 2, 11, 17, 'N'); put(bx + 1, 18, 'N'); put(bx, 19, 'N');
    if (!f) vline(put, bx, 9, 18, 'W');
    else { put(13, 14, 'W'); for (let y = 9; y <= 13; y++) put(bx - Math.round((y - 8) * 0.6), y, 'W'); for (let y = 15; y <= 18; y++) put(bx - Math.round((19 - y) * 0.6), y, 'W'); hline(put, 12, 21, 14, 'W'); put(22, 14, 'M'); put(11, 13, 'r'); put(11, 15, 'r'); }
  })),
  knight: [0, 1].map(f => composeUnit('M', (g, put, row) => {
    row(9, 0, 'RR'); row(8, 1, 'RRR'); row(7, 2, 'MMMMMM'); row(6, 3, 'MWMMMMMM'); row(6, 4, 'MWMMMMMMM');
    row(6, 5, 'MMMMMMMMM'); row(6, 6, 'MMMMMMMMM'); row(6, 7, 'MMKKKKKKK'); row(6, 8, 'MMMMMMMMM'); row(7, 9, 'MMMMMMMM'); row(8, 10, 'MMMMMM'); row(9, 11, 'MMMM');
    row(7, 17, 'NNNNNNNN'); row(7, 18, 'MMMMMMMM'); row(7, 19, 'MMM..MMM'); row(7, 20, 'MMM..MMM');
    // 방패(앞)
    row(12, 12, 'BBBBB'); row(12, 13, 'BWYWB'); row(12, 14, 'BYYYB'); row(12, 15, 'BWYWB'); row(12, 16, 'BBBBB'); row(13, 17, 'BBB');
    if (!f) { vline(put, 18, 5, 13, 'W'); vline(put, 19, 6, 13, 'M'); hline(put, 17, 20, 14, 'Y'); put(18, 15, 'N'); put(19, 15, 'N'); }
    else { hline(put, 18, 23, 11, 'W'); hline(put, 18, 23, 12, 'M'); vline(put, 17, 10, 13, 'Y'); put(16, 11, 'N'); put(16, 12, 'N'); }
  })),
  mage: [0, 1].map(f => composeUnit('P', (g, put, row) => {
    row(10, 0, 'P'); row(9, 1, 'PP'); row(9, 2, 'PPP'); row(8, 3, 'PPPP'); row(5, 4, 'ppppppppppp'); row(4, 5, 'PPPPPPPPPPPPP');
    row(6, 6, 'W'); row(7, 10, 'WWWWWWW'); row(8, 11, 'WWWWW'); row(9, 12, 'WWW');
    row(7, 17, 'PPPPPPPP'); row(6, 18, 'PPPPPPPPPP'); row(6, 19, 'PPPPPPPPPP'); row(5, 20, 'PPPPPPPPPPPP'); row(5, 21, 'NNNN..NNNN');
    row(10, 13, 'Y');
    vline(put, 18, 5, 21, 'N');
    if (!f) { put(18, 2, 'c'); put(17, 3, 'c'); put(19, 3, 'c'); put(18, 4, 'c'); put(18, 3, 'W'); }
    else { for (const [x, y] of [[18, 1], [17, 2], [19, 2], [16, 3], [20, 3], [17, 4], [19, 4], [18, 5]]) put(x, y, 'c'); hline(put, 17, 19, 3, 'W'); put(18, 2, 'W'); put(18, 4, 'W'); put(21, 1, 'W'); put(15, 1, 'W'); put(22, 4, 'c'); }
  })),
};
for (const k in HAND) UNIT_SPR[k] = HAND[k];
for (const k in UNIT_SPR) if (!HAND[k]) UNIT_SPR[k] = UNIT_SPR[k].map(sp => hi(sp));
// 손으로 그린 적 (왼쪽을 봄, 1칸 = 화면 1칸)
const HAND_FOES = {
  goblin: [
    ["........................", "........................", "........................", "..........GGGGG.........", "........GGGGGGGGG.......", "gg.....GGGGGGGGGGG....gg", ".gGg..GGGGGGGGGGGGG.gGg.", "..gGGGGgGGGGGGGGGGGGGg..", "...gGGYKGGGYKGGGGGGGg...", "......YKGGGYKGGGGGGG....", ".....GGGGoGGGGGGGGGG....", "......GKWKWKGGGGGGG.....", ".......GGGGGGGGGGG......", ".........GGGGGG.........", "........NyyyyyyyN.......", "..W....GyyyyyyyyyG......", "..M...GGyyyyyyyyyGG.....", "..M..GG.yyyyyyyyy.GG....", "..NGGG..NNNNYNNNN..G....", ".........yyy..yyy.......", ".........GGG..GGG.......", "........KKKK.KKKK......."],
    ["........................", "........................", "........................", "..........GGGGG.........", "........GGGGGGGGG.......", "gg.....GGGGGGGGGGG....gg", ".gGg..GGGGGGGGGGGGG.gGg.", "..gGGGGgGGGGGGGGGGGGGg..", "...gGGYKGGGYKGGGGGGGg...", "......YKGGGYKGGGGGGG....", ".....GGGGoGGGGGGGGGG....", "......GKWKWKGGGGGGG.....", ".......GGGGGGGGGGG......", ".........GGGGGG.........", "........NyyyyyyyN.......", "WMMMNGGGyyyyyyyyyG......", "......GGyyyyyyyyyGG.....", "........yyyyyyyyy.GG....", "........NNNNYNNNN..G....", "........yyy...yyy.......", ".......GGG.....GGG......", "......KKKK.....KKKK....."],
  ],
  shaman: [
    ["........................", "..WWW....r.R.r..........", "..WKW....RrRrR..........", "...W......GGGGG.........", "...N....GGGGGGGGG.......", "gg.N...GGGGGGGGGGG....gg", ".gGN..GGGGGGGGGGGGG.gGg.", "..gNGGGgGGGGGGGGGGGGGg..", "...NGGYKGGGYKGGGGGGGg...", "...N..YKGGGYKGGGGGGG....", "...N.GGGGoGGGGGGGGGG....", "...N..GKWKWKGGGGGGG.....", "...N...GGGGGGGGGGG......", "...N.....GGGGGG.........", "...N....PpppppppP.......", "...NGG.GpppYpppppG......", "...NGGGGpppYpppppGG.....", "...N..G.ppppppppp.GG....", "...N....ppppppppp..G....", "...N...pppppppppp.......", "...N...ppppppppppp......", "...N..PPPPPPPPPPPP......"],
    ["c.c.c...................", ".WWW.....r.R.r..........", ".WcW.....RrRrR..........", "..W.......GGGGG.........", "..N.....GGGGGGGGG.......", "ggN....GGGGGGGGGGG....gg", ".gNg..GGGGGGGGGGGGG.gGg.", "..NGGGGgGGGGGGGGGGGGGg..", "..NgGGYKGGGYKGGGGGGGg...", "..N...YKGGGYKGGGGGGG....", "..N..GGGGoGGGGGGGGGG....", "..N...GKWKWKGGGGGGG.....", "..N....GGGGGGGGGGG......", "..N......GGGGGG.........", "..N.....PpppppppP.......", "..NGG..GpppYpppppG......", "..NGGGGGpppYpppppGG.....", "..N...G.ppppppppp.GG....", "..N.....ppppppppp..G....", "..N....pppppppppp.......", "..N....ppppppppppp......", "..N...PPPPPPPPPPPP......"],
  ],
  shield: [
    ["........................", "........................", ".........MMMMMMM........", "........MMWMMMMMM.......", ".......MMMMMMMMMMM......", "gg.....KKKKKKKKKKK....gg", ".gGg..GGGGGGGGGGGGG.gGg.", "..gGGGGgGGGGGGGGGGGGGg..", "...gGGYKGGGYKGGGGGGGg...", "......YKGGGYKGGGGGGG....", ".....GGGGoGGGGGGGGGG....", "......GKWKWKGGGGGGG.....", "...MMMMGGGGGGGGGGG......", "..MWMMMM.GGGGGG.........", "..MWMMMMNyyyyyyyN.......", "..MWTTMMyyyyyyyyyG......", "..MWTTMMyyyyyyyyyGG.....", "..MWMMMMyyyyyyyyy.GG....", "..MWMMMMNNNNYNNNN..G....", "..MWMMMM.yyy..yyy.......", "...MMMM..GGG..GGG.......", "........KKKK.KKKK......."],
    ["........................", "........................", ".........MMMMMMM........", "........MMWMMMMMM.......", ".......MMMMMMMMMMM......", "gg.....KKKKKKKKKKK....gg", ".gGg..GGGGGGGGGGGGG.gGg.", "..gGGGGgGGGGGGGGGGGGGg..", "...gGGYKGGGYKGGGGGGGg...", "......YKGGGYKGGGGGGG....", ".....GGGGoGGGGGGGGGG....", "......GKWKWKGGGGGGG.....", "..MMMM.GGGGGGGGGGG......", ".MWMMMM..GGGGGG.........", ".MWMMMM.NyyyyyyyN.......", ".MWTTMMGyyyyyyyyyG......", ".MWTTMMGyyyyyyyyyGG.....", ".MWMMMM.yyyyyyyyy.GG....", ".MWMMMM.NNNNYNNNN..G....", ".MWMMM..yyy...yyy.......", "..MMMM.GGG.....GGG......", "......KKKK.....KKKK....."],
  ],
  bomber: [
    ["...........Y............", "..........rN............", "........KKKKK...........", "......KDWKKKKK..........", "......KWKKKKKK..........", ".....GGKKKKKKGG.........", ".....GKKKKKKKKG.........", ".....G.KKKKKK.G.........", ".....G....GGGGG.........", ".....G..GGGGGGGGG.......", "gg...G.GGGGGGGGGGG....gg", ".gGg.GGGGGGGGGGGGGG.gGg.", "..gGGGGgGGGGGGGGGGGGGg..", "...gGGYKGGGYKGGGGGGGg...", "......YKGGGYKGGGGGGG....", ".....GGGGoGGGGGGGGGG....", "......GKWKWKGGGGGGG.....", ".......GGGGGGGGGGG......", ".........GGGGGG.........", "........NyyyyyyyN.......", ".......GyyyyyyyyyG......", "......GGyyyyyyyyyGG.....", "......G.yyyyyyyyy.GG....", "........NNNNYNNNN..G....", ".........yyy..yyy.......", ".........GGG..GGG.......", "........KKKK.KKKK......."],
    ["...........Y............", "..........rN............", "........KKKKK...........", "......KDWKKKKK..........", "......KWKKKKKK..........", "......GGKKKKGG..........", "......GKKKKKKG..........", "......GKKKKKKG..........", "......G...GGGGG.........", "......G.GGGGGGGGG.......", "gg....GGGGGGGGGGGG....gg", ".gGg..GGGGGGGGGGGGG.gGg.", "..gGGGGgGGGGGGGGGGGGGg..", "...gGGYKGGGYKGGGGGGGg...", "......YKGGGYKGGGGGGG....", ".....GGGGoGGGGGGGGGG....", "......GKWKWKGGGGGGG.....", ".......GGGGGGGGGGG......", ".........GGGGGG.........", "........NyyyyyyyN.......", "......GGyyyyyyyyyG......", "......GGyyyyyyyyyGG.....", "........yyyyyyyyy.GG....", "........NNNNYNNNN..G....", "........yyy...yyy.......", ".......GGG.....GGG......", "......KKKK.....KKKK....."],
  ],
  orc: [
    ["..........................", "..........................", "..........oooooo..........", "........ooooooooo.........", ".......ooooooooooo........", "MMM...ooooooooooooo.......", "MWMM.oooooooooooooo.......", "MWMM.oRKooooRKoooooo......", "MMM..ooooooooooooooo......", ".MN.oooooooooooooooo......", "..N.oWoooooWooooooo.......", "..N..WKKKKKWooooooo.......", "..N...ooooooooooo.........", "..N..NNNNNNNNNNNNNN.......", "..NoNNyyyyyyyyyyyyNo......", "..NoNyyyyyyyyyyyyyyNoo....", "..No.yyyyyyyyyyyyyy.oo....", "..No.yyyyyyyyyyyyyy..oo...", "..NoTTTTTTTMTTTTTTTT.oo...", "..No.NNNNNNNNNNNNNN..oo...", ".....NNNNN....NNNNN.......", ".....ooooo....ooooo.......", ".....ooooo....ooooo.......", ".....ooooo....ooooo.......", "....KKKKKK...KKKKKK.......", ".........................."],
    ["..........................", "..........................", "..........oooooo..........", "........ooooooooo.........", ".......ooooooooooo........", "......ooooooooooooo.......", ".....oooooooooooooo.......", ".....oRKooooRKoooooo......", ".....ooooooooooooooo......", "....oooooooooooooooo......", "....oWoooooWooooooo.......", ".....WKKKKKWooooooo.......", "MMM...ooooooooooo.........", "MWMM.NNNNNNNNNNNNNN.......", "MWMMNNyyyyyyyyyyyyNo......", "MMNNNNNNyyyyyyyyyyyNoo....", "..oo.yyyyyyyyyyyyyy.oo....", "..oo.yyyyyyyyyyyyyy..oo...", "..ooTTTTTTTMTTTTTTTT.oo...", "...o.NNNNNNNNNNNNNN..oo...", "....NNNNN......NNNNN......", "...ooooo......ooooo.......", "...ooooo.......ooooo......", "..ooooo........oooo.......", ".KKKKKK.......KKKKK.......", ".........................."],
  ],
  troll: [
    ["..........................", "........W........W........", ".......W..PPPPPP.W........", "yyy.....PPPPPPPPP.........", "yKyy...PPPPPPPPPPP........", "yNyy..PPPPPPPPPPPPP.......", "yyyy.PPPPPPPPPPPPPP.......", "yyyy.PrKPPPPrKPPPPPP......", ".yy..PPPPPPPPPPPPPPP......", "..N.PPPPPPPPPPPPPPPP......", "..N.P.PPPPPWPPPPPPP.......", "..N...KKKKKWPPPPPPP.......", "..N...PPPPPPPPPPP.........", "..N..YYYYYYYYYYYYYY.......", "..NPNNDDDDDDDDDDDDNP......", "..N.....DDDDDDDDDDDNPP....", "..NP.DDDDDDDDDDDDDD.PP....", "..NP.DDDDDDDDDDDDDD..PP...", "..NPTTTTTTTMTTTTTTTT.PP...", "..NP.NNNNNNNNNNNNNN..PP...", ".....NNNNN....NNNNN.......", ".....PPPPP....PPPPP.......", ".....PPPPP....PPPPP.......", ".....PPPPP....PPPPP.......", "....KKKKKK...KKKKKK.......", ".........................."],
    ["..........................", "........W........W........", ".......W..PPPPPP.W........", "........PPPPPPPPP.........", ".......PPPPPPPPPPP........", "......PPPPPPPPPPPPP.......", ".....PPPPPPPPPPPPPP.......", ".....PrKPPPPrKPPPPPP......", ".....PPPPPPPPPPPPPPP......", "....PPPPPPPPPPPPPPPP......", "....P.PPPPPWPPPPPPP.......", ".yy...KKKKKWPPPPPPP.......", "yKyy..PPPPPPPPPPP.........", "yNyy.YYYYYYYYYYYYYY.......", "yyyyNNDDDDDDDDDDDDNP......", "yyNNNNN.DDDDDDDDDDDNPP....", "...P.DDDDDDDDDDDDDD.PP....", "...P.DDDDDDDDDDDDDD..PP...", "...PTTTTTTTMTTTTTTTT.PP...", "...P.NNNNNNNNNNNNNN..PP...", "....NNNNN......NNNNN......", "...PPPPP......PPPPP.......", "...PPPPP.......PPPPP......", "..PPPPP........PPPP.......", ".KKKKKK.......KKKKK.......", ".........................."],
  ],
  skel: [
    ["........................", "........................", "........................", "..........WWWWW.........", ".........WWWWWWW........", "........WWWWWWWWW.......", "........WKKWWKKWW.......", "........WKKWWKKWW.......", "........WWWWKWWWW.......", "......W..WWWWWWW........", "......M..WKWKWKW........", "......M...WWWWW.........", "......M..MWWMWWM........", "......M.WW.WWW.WW.......", "......M.W.WWWWW.W.......", "......M.W..WWW..W.......", "......MWW.WWWWW.W.......", ".....NNN...W.W..........", "..........WM.MW.........", "..........W...W.........", "..........W...W.........", ".........WW...WW........"],
    ["........................", "........................", "........................", "..........WWWWW.........", ".........WWWWWWW........", "........WWWWWWWWW.......", "........WKKWWKKWW.......", "........WKKWWKKWW.......", "........WWWWKWWWW.......", ".........WWWWWWW........", ".........WKWKWKW........", "..........WWWWW.........", ".........MWWMWWM........", ".......N.W.WWW.WW.......", "WMMMMMMWW.WWWWW.W.......", ".......N...WWW..W.......", "..........WWWWW.W.......", "...........W.W..........", ".........WM...MW........", "........W.....W.........", "........W.....W.........", ".......WW.....WW........"],
  ],
  wolf: [
    ["..........................", "..........................", "...T.T....................", "..TMTM....................", "..TMMMT...................", ".TMMMMMT........TTTTT.....", "TKMMRMMMTTTTTTTTMMMMMTT...", "MMMMMMMMMMMMMMMMMMMMMMMTT.", "KWWMMMMMMMMMMMMMMMMMMMM.TT", ".KWWMMMMMMMMMMMMMMMMMMM..T", "..WWWWMMMMMMMMMMMMMMMMT...", "....WWWWWWMMMMMMMMMMMT....", ".....WWWWWMMMTTTTMMMT.....", ".....MMM..MMT....TMM......", "....MMT....MT.....MM......", "...MMT......MT....TMM.....", "..KK.........KK....KK.....", ".........................."],
    ["..........................", "..........................", "...T.T....................", "..TMTM....................", "..TMMMT...................", ".TMMMMMT........TTTTT.....", "TKMMRMMMTTTTTTTTMMMMMTT...", "MMMMMMMMMMMMMMMMMMMMMMMTTT", "KWWMMMMMMMMMMMMMMMMMMMM...", ".KWWMMMMMMMMMMMMMMMMMMM...", "..WWWWMMMMMMMMMMMMMMMMT...", "....WWWWWWMMMMMMMMMMMT....", ".....WWWWWMMMTTTTMMMMT....", "......MMM.MMT...TMMMMT....", ".......MMMMT.....TT.MMT...", "........KK.........KK.....", "..........................", ".........................."],
  ],
  bat: [
    ["..........................", "..PP..................PP..", ".PpP.......P.P.......PpP..", ".PppP.....PPPPP.....PppP..", "PpppPP...PPPPPPP...PPpppP.", "PppppPP.PPrPPPrPP.PPppppP.", "PPpppPPPPPPPPPPPPPPPpppPP.", ".PPPpPPPPPWPPPWPPPPPpPPP..", "...P..PPPPPPPPPPPPP..P....", "........PPPPPPPPP.........", "..........PP.PP...........", "..........................", "..........................", ".........................."],
    ["..........................", "..........................", "..........................", "...........P.P............", "..........PPPPP...........", ".........PPPPPPP..........", "........PPrPPPrPP.........", "...PPPPPPPPPPPPPPPPPPP....", "..PpppPPPPWPPPWPPPPpppP...", ".PppppPPPPPPPPPPPPPpppppP.", "PpppPPP.PPPPPPPPP.PPPpppP.", "PppP.....PP.PP.......PppP.", ".PP...................PP..", ".........................."],
  ],
  golem: [
    ["..........................", "..........................", "........TTTTTTTT..........", ".......TMMMMMMMMT.........", "......TMMMMMMMMMMT........", "......TMcMMMMcMMMT........", "......TMMMMMMMMMMT........", "..TTT.TTMMTTMMMMT..TTT....", ".TMMMTTTTTTTTTTTTTTMMMT...", "TMMMMMMMMMMMMMMMMMMMMMMT..", "TMMGMMMMMMMTMMMMMMMMMGMT..", "TMMGGMMMMMMTMMMMMMMMGGMT..", "TMMMTTMMMMTcTMMMMMMTMMMT..", "TMMMT.TMMMMTMMMMMMT.TMMMT.", "TMMMT.TMMMMMMMMMMMT.TMMMT.", "TTTTT.TTTTTTTTTTTTT.TTTTT.", "TMMMMT.TMMMMMMMMMT.TMMMMT.", "TMMMMT.TMMMMTMMMMT.TMMMMT.", ".TTTT..TMMMT.TMMMT..TTTT..", ".......TMMMT.TMMMT........", "......TMMMMT.TMMMMT.......", "......TMMMMT.TMMMMT.......", "......TTTTTT.TTTTTT.......", "..........................", "..........................", ".........................."],
    ["..........................", "..........................", "........TTTTTTTT..........", ".......TMMMMMMMMT.........", "......TMMMMMMMMMMT........", "......TMcMMMMcMMMT........", "......TMMMMMMMMMMT........", "......TTMMTTMMMMT..TTT....", "....TTTTTTTTTTTTTTTMMMT...", "..TTMMMMMMMMMMMMMMMMMMMT..", "TTMMGMMMMMMTMMMMMMMMMGMT..", "TMMMMMMMMMMTMMMMMMMMGGMT..", "TMMMMMMMMMTcTMMMMMMTMMMT..", "TMMMMTTMMMMTMMMMMMT.TMMMT.", "TTTTT.TMMMMMMMMMMMT.TMMMT.", "TMMMT.TTTTTTTTTTTTT.TTTTT.", ".TTT...TMMMMMMMMMT.TMMMMT.", ".......TMMMMTMMMMT.TMMMMT.", "......TMMMT...TMMMT.TTTT..", ".....TMMMT....TMMMT.......", ".....TMMMT.....TMMMMT.....", "....TMMMMT.....TMMMMT.....", "....TTTTTT.....TTTTTT.....", "..........................", "..........................", ".........................."],
  ],
  dragon: [
    ["................................................", "..........................DD....................", ".........................DLLD.......DD..........", "........................DLLLLD....DDLLD.........", ".......................DLLLLLLD.DDLLLLD.........", "......................DLLLLLLLLDLLLLLLD.........", ".....................DLLDLLLLLLLLLLLLD..........", "....................DLLD.DLLLLLLLLLLD...........", "...................DLD....DLLLLLLLLD............", "..r.r.............DD.......DLLLLLLD.............", "..DDDD.....................DDLLLDD..............", ".DDDDDD...................DDDDDDDDDD............", "DrDDDDDDD...............DDDDDDDDDDDDDD..........", "DDDDDDDDDDD...........DDDDDDDDDDDDDDDDDD........", "WDWDDDDDDDDDDD.....DDDDDDDDDDDDDDDDDDDDDD.......", ".KKKK.DDDDDDDDDDDDDDDDPPPPPPDDDDDDDDDDDDDDD.....", ".WDWDDDDDDDDDDDDDDDDPPPPPPPPPPDDDDDDDDDDDDDDD...", "..DDDDDD...DDDDDDDDPPPPPPPPPPPPDDDDDDDDDDDDDDDD.", "............DDDDDDDPPPPPPPPPPPPDDDDD.......DDDD.", "..............DDDDDDPPPPPPPPPPDDDDDD.........DD.", "...............DDDDDDDDDDDDDDDDDDDD..........D..", "................DDDD.DDDDDDDDD.DDDD.............", "................DDD....DDDD.....DDD.............", "...............DDD.....DDD.....DDD..............", "..............WDW.....WDW.....WDW...............", "................................................", "................................................", "................................................"],
    ["................................................", "................................................", "................................................", "................................................", "................................................", "................................................", "..................DDDDDD..........DDDDD.........", ".................DLLLLLLDDD....DDDLLLLLD........", "................DLLLLLLLLLLDDDDLLLLLLLLD........", "..r.r.............DDLLLLLLLLLLLLLLLLLDD.........", "..DDDD................DDLLLLLLLLLLDD............", ".DDDDDD...................DDDDDDDDDD............", "DrDDDDDDD...............DDDDDDDDDDDDDD..........", "DDDDDDDDDDD...........DDDDDDDDDDDDDDDDDD........", "WDWDDDDDDDDDDD.....DDDDDDDDDDDDDDDDDDDDDD.......", "rrrKK.DDDDDDDDDDDDDDDDPPPPPPDDDDDDDDDDDDDDD.....", ".WDWDDDDDDDDDDDDDDDDPPPPPPPPPPDDDDDDDDDDDDDDD...", "..DDDDDD...DDDDDDDDPPPPPPPPPPPPDDDDDDDDDDDDDDDD.", "............DDDDDDDPPPPPPPPPPPPDDDDD.......DDDD.", "..............DDDDDDPPPPPPPPPPDDDDDD.........DD.", "...............DDDDDDDDDDDDDDDDDDDD..........D..", "................DDDD.DDDDDDDDD.DDDD.............", "................DDD....DDDD.....DDD.............", "...............DDD.....DDD.....DDD..............", "..............WDW.....WDW.....WDW...............", "................................................", "................................................", "................................................"],
  ],
};
for (const k in ENEMY_SPR) ENEMY_SPR[k] = HAND_FOES[k] ? HAND_FOES[k].map(r => hi(makeSprite(r), { up: 1 })) : ENEMY_SPR[k].map(sp => hi(sp));
// ═════════ 2배 해상도 입체 도트 (도형 + 명암으로 그림) ═════════
// ── 절차적 도트 그리기: 도형 + 입체 명암 + 선택적 외곽선 ──
const RAMPS = {
  skin:   ['#5a2f2a', '#d99068', '#f5c49a', '#f5c49a', '#ffe2bf'],
  gob:    ['#173d2b', '#25663a', '#3f9a45', '#76c95a', '#b9ec82'],
  orc:    ['#132b22', '#1d4a33', '#2f6e44', '#4d9554', '#7fbf6a'],
  troll:  ['#24132e', '#3f1f4d', '#61306e', '#874a8f', '#b475b5'],
  steel:  ['#22263a', '#434d6a', '#7483a3', '#aebcd3', '#eaf2ff'],
  iron:   ['#1c1f2e', '#33384f', '#535c78', '#7d87a1', '#a9b3c8'],
  gold:   ['#5c2d10', '#9a5a18', '#d89a2a', '#f6cc4f', '#fff2a6'],
  red:    ['#3d0f1f', '#701c2c', '#a8303a', '#d9534a', '#f58a6e'],
  blue:   ['#141a45', '#22327a', '#3557b5', '#4f85de', '#8cc0f5'],
  green:  ['#0f3024', '#1a5236', '#2b7d45', '#49a957', '#86d36b'],
  purple: ['#1e0f30', '#3a1a55', '#5c2b80', '#8545a8', '#b77bd4'],
  brown:  ['#2a160f', '#4f2a18', '#7a4526', '#a8693a', '#d49a60'],
  wood:   ['#2b1a12', '#55331e', '#80532c', '#a9793d', '#d4a660'],
  leather:['#2a1a14', '#4a2c1e', '#6e4330', '#946049', '#bb8566'],
  straw:  ['#5a3a12', '#946a22', '#c99a35', '#ecc85a', '#fff09a'],
  white:  ['#3a3f5a', '#7a83a0', '#b8c2d6', '#e4ecf5', '#ffffff'],
  bone:   ['#3b3a48', '#77748a', '#b3afbf', '#dedbe6', '#fbf9ff'],
  stone:  ['#222532', '#3e4458', '#62697e', '#8d94a6', '#bcc2cf'],
  dragon: ['#0e0f1c', '#1d2036', '#2f3452', '#474f73', '#6c7699'],
  wing:   ['#160d26', '#2b1747', '#47266b', '#6a3a93', '#9763bf'],
  dark:   ['#0d0e16', '#1a1c2c', '#2c2f45', '#43476a', '#5f648f'],
  black:  ['#08080e', '#14141f', '#22233a', '#33354f', '#4a4d6e'],
  cyan:   ['#0f3a4a', '#1b6a7a', '#2aa6b0', '#5fe0dc', '#c4fff6'],
  pink:   ['#3d1030', '#6e1f50', '#a33a78', '#d363a0', '#f5a3c8'],
  fire:   ['#5a1010', '#a8301a', '#e86a1e', '#ffb02e', '#fff27a'],
};
// 깔끔한 셀 그림체: 점 무늬 없이 2~3단 색, 진한 외곽선
let STYLE = { dither: false, tones: [1, 2, 2, 2, 3], outline: '#1a1c2c' };
const LIGHT = (() => { const v = [-0.55, -0.75, 0.6]; const l = Math.hypot(...v); return v.map(x => x / l); })();
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
class Painter {
  constructor(w, h) { this.w = w; this.h = h; this.mat = new Array(w * h).fill(null); this.lum = new Float32Array(w * h); this.pid = new Int32Array(w * h).fill(-1); this.raw = new Array(w * h).fill(null); this.n = 0; this.flip = false; this.k = 1; }
  _set(x, y, mat, l, id) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; this.mat[i] = mat; this.lum[i] = l; this.pid[i] = id; this.raw[i] = null; }
  // 타원 (볼륨: 구 모양 명암)
  ell(cx, cy, rx, ry, mat, o = {}) {
    const K = this.k; cx *= K; cy *= K; rx *= K; ry *= K;
    const id = this.n++, flat = o.flat || 0, bias = o.bias || 0;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / (rx + 0.01), dy = (y + 0.5 - cy) / (ry + 0.01), d = dx * dx + dy * dy;
      if (d > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - d)); const l = (dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]) * (1 - flat) + flat * 0.6;
      this._set(x, y, mat, l + bias, id);
    }
    return this;
  }
  // 둥근 사각형 (원기둥 명암: 좌우로)
  box(x0, y0, w, h, mat, o = {}) {
    const K = this.k; x0 = Math.round(x0 * K); y0 = Math.round(y0 * K); w = Math.round(w * K); h = Math.round(h * K);
    const id = this.n++, r = (o.r || 0) * K, bias = o.bias || 0;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const cxr = (x < x0 + r) ? x0 + r - x - 0.5 : (x >= x0 + w - r) ? x - (x0 + w - r) + 0.5 : 0;
      const cyr = (y < y0 + r) ? y0 + r - y - 0.5 : (y >= y0 + h - r) ? y - (y0 + h - r) + 0.5 : 0;
      if (r && cxr > 0 && cyr > 0 && cxr * cxr + cyr * cyr > r * r) continue;
      const u = ((x + 0.5 - x0) / w) * 2 - 1, v = ((y + 0.5 - y0) / h) * 2 - 1;
      const nz = Math.sqrt(Math.max(0, 1 - u * u * 0.8));
      const l = u * 0.9 * LIGHT[0] + v * 0.35 * LIGHT[1] + nz * LIGHT[2];
      this._set(x, y, mat, l + bias, id);
    }
    return this;
  }
  // 다각형 (평면 + 위쪽이 밝게)
  poly(pts, mat, o = {}) {
    pts = pts.map(([x, y]) => [x * this.k, y * this.k]);
    const id = this.n++, bias = o.bias || 0;
    const ys = pts.map(p => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    const xs = pts.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
    for (let y = y0; y <= y1; y++) {
      const yy = y + 0.5, cross = [];
      for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= yy && by > yy) || (by <= yy && ay > yy)) cross.push(ax + (yy - ay) / (by - ay) * (bx - ax)); }
      cross.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cross.length; k += 2) for (let x = Math.ceil(cross[k] - 0.5); x <= Math.floor(cross[k + 1] - 0.5); x++) {
        const u = (x - x0) / Math.max(1, x1 - x0) * 2 - 1, v = (y - y0) / Math.max(1, y1 - y0) * 2 - 1;
        this._set(x, y, mat, 0.55 - v * 0.35 - u * 0.2 + bias, id);
      }
    }
    return this;
  }
  // 두꺼운 선 (원기둥 명암)
  line(xa, ya, xb, yb, wdt, mat, o = {}) {
    const K = this.k; xa *= K; ya *= K; xb *= K; yb *= K; wdt *= K;
    const id = this.n++, bias = o.bias || 0, len = Math.hypot(xb - xa, yb - ya) || 1, nx = -(yb - ya) / len, ny = (xb - xa) / len;
    const mnx = Math.min(xa, xb) - wdt, mxx = Math.max(xa, xb) + wdt, mny = Math.min(ya, yb) - wdt, mxy = Math.max(ya, yb) + wdt;
    for (let y = Math.floor(mny); y <= mxy; y++) for (let x = Math.floor(mnx); x <= mxx; x++) {
      const px = x + 0.5 - xa, py = y + 0.5 - ya, t = Math.max(0, Math.min(1, (px * (xb - xa) + py * (yb - ya)) / (len * len)));
      const qx = px - t * (xb - xa), qy = py - t * (yb - ya), d = Math.hypot(qx, qy);
      if (d > wdt / 2) continue;
      const s = (qx * nx + qy * ny) / (wdt / 2 + 0.01), side = s * (nx * LIGHT[0] + ny * LIGHT[1]);
      this._set(x, y, mat, 0.5 + side * 0.6 + bias, id);
    }
    return this;
  }
  px(x, y, color) { if (this.k !== 1) { for (let a = 0; a < this.k; a++) for (let b = 0; b < this.k; b++) { const i = (Math.round(y * this.k) + b) * this.w + Math.round(x * this.k) + a; if (i >= 0 && i < this.w * this.h) { this.raw[i] = color; this.mat[i] = this.mat[i] || '_'; this.pid[i] = this.n; } } this.n++; return this; } x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this; const i = y * this.w + x; this.raw[i] = color; this.mat[i] = this.mat[i] || '_'; this.pid[i] = this.n++; return this; }
  pxs(list, color) { for (const [x, y] of list) this.px(x, y, color); return this; }
  erase(x, y) { x = Math.round(x * this.k); y = Math.round(y * this.k); const i = y * this.w + x; this.mat[i] = null; this.raw[i] = null; return this; }
  render(o = {}) {
    const { w, h } = this, c = canvasOf(w, h), g = c.getContext('2d'), out = new Array(w * h).fill(null);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, m = this.mat[i]; if (!m) continue;
      if (this.raw[i]) { out[i] = this.raw[i]; continue; }
      const R = RAMPS[m]; let l = this.lum[i];
      // 다른 부품과 맞닿은 경계는 한 단계 어둡게 (안쪽 선)
      for (const [dx, dy] of [[0, -1], [-1, 0]]) { const j = (y + dy) * w + x + dx; if (y + dy >= 0 && x + dx >= 0 && this.mat[j] && this.pid[j] > this.pid[i] && this.mat[j] !== m) { l -= 0.35; break; } }
      const t = Math.max(0, Math.min(0.999, (l + 0.35) / 1.25)) * (R.length - 1);
      let k = STYLE.dither ? Math.floor(t) + (t - Math.floor(t) > (BAYER[y & 3][x & 3] + 0.5) / 16 * 0.36 + 0.32 ? 1 : 0) : Math.round(t);
      k = Math.max(0, Math.min(R.length - 1, k));
      if (STYLE.tones) k = STYLE.tones[k];
      out[i] = R[k];
    }
    // 바깥 외곽선 (맞닿은 재료의 가장 어두운 색)
    const ol = out.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (out[i]) continue;
      let best = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (out[j]) { const m = this.mat[j]; best = STYLE.outline || o.outline || (m && RAMPS[m] ? RAMPS[m][0] : '#14141f'); if (dy === 1) break; } }
      if (best) ol[i] = best;
    }
    for (let i = 0; i < w * h; i++) if (ol[i]) { g.fillStyle = ol[i]; g.fillRect(i % w, Math.floor(i / w), 1, 1); }
    if (this.flip) { const c2 = canvasOf(w, h), g2 = c2.getContext('2d'); g2.translate(w, 0); g2.scale(-1, 1); g2.drawImage(c, 0, 0); c2.hd = true; return c2; }
    c.hd = true; return c;
  }
}

// 영웅 5종 (오른쪽을 봄). 네이티브 48x56, 게임에서는 절반 크기로 찍어 2배 촘촘한 도트
function heroBody(p, o) {
  const f = o.f || 0, cl = o.cloth, pants = o.pants || 'brown', boots = o.boots || 'leather';
  const lx = f ? 13 : 16, rx = f ? 27 : 24;
  // 다리·신발
  p.box(lx, 43, 6, 8, pants, { r: 1 }); p.box(rx, 43, 6, 8, pants, { r: 1 });
  p.box(lx - 1, 50, 8, 5, boots, { r: 2 }); p.box(rx, 50, 8, 5, boots, { r: 2 });
  // 뒷팔
  if (!o.noBackArm) { p.ell(13, 36, 3.5, 6, cl, { bias: -0.25 }); p.ell(12.5, 42, 2.8, 2.8, o.skin || 'skin', { bias: -0.2 }); }
  // 몸통
  p.box(13, 29, 19, 16, cl, { r: 5 });
  if (o.belt !== false) p.box(13, 40, 19, 3, 'leather');
  if (o.buckle !== false) p.box(21, 40, 3, 3, 'gold');
  // 머리
  p.ell(23.5, 18.5, 11.5, 11, o.skin || 'skin');
  if (o.ear !== false) p.ell(15, 20, 2.5, 3, o.skin || 'skin', { bias: -0.15 });
  // 눈 (3/4 옆모습)
  if (!o.noEyes) { for (const ex of [25, 31]) { p.px(ex, 19, '#1a1c2c').px(ex, 20, '#1a1c2c').px(ex, 21, '#1a1c2c').px(ex + 1, 20, '#1a1c2c').px(ex + 1, 21, '#1a1c2c').px(ex + 1, 19, '#ffffff'); }
    p.px(33, 24, '#c0604a').px(32, 24, '#c0604a'); p.px(28, 25, '#8a3a32').px(29, 25, '#8a3a32').px(30, 25, '#8a3a32'); }
}
function frontArm(p, cl, x, y, skin = 'skin') { p.ell(x, y, 3.5, 5.5, cl, { bias: 0.1 }); p.ell(x + 1, y + 5.5, 3, 3, skin); }
const HERO = {
  farmer(p, f) {
    heroBody(p, { f, cloth: 'green', pants: 'blue' });
    // 멜빵
    p.box(16, 29, 3, 12, 'blue'); p.box(26, 29, 3, 12, 'blue');
    // 밀짚모자
    p.ell(24, 11, 17, 4, 'straw', { flat: 0.4 }); p.ell(24, 8, 9, 6, 'straw'); p.box(15, 10, 18, 2, 'red');
    // 쇠스랑
    const dx = f ? 6 : 0, dy = f ? -2 : 0;
    if (!f) { p.line(37, 4, 37, 54, 2.2, 'wood'); p.line(33, 4, 41, 4, 2, 'steel'); for (const x of [33, 37, 41]) p.line(x, 4, x, -1, 1.6, 'steel'); frontArm(p, 'green', 33, 36); }
    else { p.line(14, 40, 46, 26, 2.2, 'wood'); p.line(44, 21, 47, 29, 2, 'steel'); p.line(44, 21, 48, 19, 1.6, 'steel'); p.line(46, 25, 48, 24, 1.6, 'steel'); p.line(47, 29, 48, 29, 1.6, 'steel'); frontArm(p, 'green', 34, 33); }
  },
  spear(p, f) {
    heroBody(p, { f, cloth: 'blue', pants: 'brown' });
    p.box(13, 29, 19, 6, 'steel', { r: 3 }); // 어깨 갑옷
    // 투구
    p.ell(23.5, 12, 12, 8, 'steel'); p.box(11, 13, 25, 3, 'iron'); p.line(23, 3, 23, 1, 2, 'red');
    if (!f) { p.line(38, 54, 38, 0, 2.2, 'wood'); p.poly([[35, 3], [38, -3], [41, 3], [38, 6]], 'steel'); frontArm(p, 'blue', 34, 37); }
    else { p.line(8, 38, 44, 38, 2.2, 'wood'); p.poly([[42, 35], [48, 38], [42, 41], [44, 38]], 'steel'); frontArm(p, 'blue', 35, 34); }
  },
  archer(p, f) {
    // 화살통 (등)
    p.box(8, 24, 6, 16, 'leather', { r: 2 }); for (const x of [9, 11, 13]) p.line(x, 24, x - 1, 19, 1.2, 'white');
    heroBody(p, { f, cloth: 'green', pants: 'leather' });
    // 두건
    p.ell(22, 15, 12.5, 11, 'green', { bias: 0.05 }); p.erase(0, 0);
    p.ell(26, 21, 8.5, 7.5, 'skin');
    for (const ex of [27, 32]) { p.px(ex, 20, '#1a1c2c').px(ex, 21, '#1a1c2c').px(ex + 1, 21, '#1a1c2c').px(ex + 1, 20, '#ffffff'); }
    p.px(30, 25, '#8a3a32').px(31, 25, '#8a3a32');
    p.poly([[10, 14], [4, 22], [12, 20]], 'green');
    // 활
    const bx = f ? 39 : 40;
    p.line(bx - 4, 18, bx + 2, 30, 2, 'wood'); p.line(bx + 2, 30, bx - 4, 46, 2, 'wood');
    if (!f) { p.line(bx - 4, 18, bx - 4, 46, 0.9, 'white'); frontArm(p, 'green', 37, 31); }
    else { p.line(bx - 4, 18, 30, 31, 0.9, 'white'); p.line(30, 31, bx - 4, 46, 0.9, 'white'); p.line(28, 31, 47, 31, 1.2, 'wood'); p.poly([[45, 29], [48, 31], [45, 33]], 'steel'); frontArm(p, 'green', 30, 29); }
  },
  knight(p, f) {
    heroBody(p, { f, cloth: 'steel', pants: 'iron', boots: 'iron', noEyes: true, skin: 'steel', ear: false, buckle: false });
    p.box(13, 29, 19, 7, 'steel', { r: 4 });
    // 투구 + 깃털
    p.ell(23.5, 17, 11.5, 11.5, 'steel'); p.box(26, 16, 10, 3, 'black', { bias: -0.6 }); for (const x of [28, 31]) p.box(x, 20, 1, 4, 'black', { bias: -0.6 }); p.box(14, 23, 20, 2, 'iron');
    p.ell(20, 4, 6, 4, 'red'); p.ell(15, 7, 4, 3, 'red', { bias: -0.1 });
    // 방패
    p.poly([[26, 30], [38, 30], [38, 42], [32, 48], [26, 42]], 'blue'); p.poly([[27.5, 31.5], [36.5, 31.5], [36.5, 41], [32, 46], [27.5, 41]], 'blue', { bias: 0.2 });
    p.box(31, 33, 2, 10, 'gold'); p.box(28, 36, 8, 2, 'gold');
    if (!f) { p.line(41, 44, 41, 14, 3, 'white'); p.line(37, 41, 45, 41, 2, 'gold'); p.line(41, 42, 41, 47, 2, 'leather'); p.ell(40, 44, 3, 3, 'iron'); }
    else { p.line(36, 24, 48, 24, 3, 'white'); p.line(36, 20, 36, 28, 2, 'gold'); p.line(31, 24, 35, 24, 2, 'leather'); p.ell(33, 25, 3, 3, 'iron'); }
  },
  mage(p, f) {
    // 로브 (긴 치마)
    p.poly([[12, 32], [34, 32], [38, 55], [8, 55]], 'purple');
    p.box(13, 50, 8, 5, 'leather', { r: 2 });
    heroBody(p, { f, cloth: 'purple', pants: 'purple', boots: 'purple', belt: false, buckle: false });
    p.poly([[12, 40], [34, 40], [38, 55], [8, 55]], 'purple', { bias: 0.1 });
    p.box(13, 39, 21, 2, 'gold');
    // 수염
    p.poly([[22, 24], [36, 24], [33, 33], [28, 38], [24, 32]], 'white');
    // 고깔모자
    p.ell(23, 12, 15, 3.5, 'purple', { flat: 0.3 }); p.poly([[14, 11], [32, 11], [26, -2], [18, -4], [20, 2]], 'purple'); p.box(14, 9, 18, 2, 'gold');
    p.px(22, 4, '#fff2a6').px(26, 7, '#fff2a6');
    // 지팡이
    if (!f) { p.line(40, 54, 40, 6, 2.2, 'wood'); p.ell(40, 4, 3.5, 3.5, 'cyan'); frontArm(p, 'purple', 36, 34); }
    else { p.line(32, 40, 44, 6, 2.2, 'wood'); p.ell(45, 4, 4.5, 4.5, 'cyan'); for (const [x, y] of [[40, 1], [48, 0], [47, 9], [41, 8]]) p.px(x, y, '#c4fff6'); frontArm(p, 'purple', 35, 30); }
  },
};
function makeHero(type, f) { const p = new Painter(48, 56); HERO[type](p, f); return p.render(); }

// 적 (오른쪽 보고 그린 뒤 좌우 뒤집음 → 왼쪽을 봄)
function gobBody(p, f, o = {}) {
  const sk = o.skin || 'gob', cl = o.cloth || 'leather';
  const lx = f ? 13 : 16, rx = f ? 27 : 24;
  p.box(lx, 40, 6, 7, sk, { r: 1 }); p.box(rx, 40, 6, 7, sk, { r: 1 });
  p.ell(lx + 3, 47, 4.5, 2.5, 'dark'); p.ell(rx + 3, 47, 4.5, 2.5, 'dark');
  p.ell(14, 34, 3, 5, sk, { bias: -0.25 });
  p.poly([[14, 28], [31, 28], [33, 42], [12, 42]], cl);
  p.poly([[12, 39], [16, 43], [20, 39], [24, 43], [28, 39], [33, 43], [33, 39], [12, 37]], cl, { bias: -0.15 });
  p.box(13, 36, 20, 2, 'brown');
  // 머리 + 긴 귀
  p.poly([[13, 15], [0, 8], [8, 20]], sk, { bias: -0.1 }); p.poly([[33, 15], [47, 7], [38, 20]], sk);
  p.ell(23.5, 18, 11, 10, sk);
  p.ell(33, 21, 3.5, 3, sk, { bias: 0.15 }); // 코
  for (const ex of [25, 30]) p.px(ex, 16, '#fff27a').px(ex + 1, 16, '#fff27a').px(ex, 17, '#d84a1a').px(ex + 1, 17, '#1a1c2c');
  p.px(24, 14, '#173d2b').px(25, 14, '#173d2b').px(30, 14, '#173d2b').px(31, 14, '#173d2b');
  for (let x = 24; x <= 32; x++) p.px(x, 25, '#2a1020'); p.px(26, 24, '#ffffff').px(30, 24, '#ffffff'); p.px(26, 26, '#ffffff');
}
function gobArm(p, x, y, sk = 'gob') { p.ell(x, y, 3, 4.5, sk, { bias: 0.1 }); p.ell(x + 1, y + 4.5, 2.6, 2.6, sk); }
const FOE = {
  goblin(p, f) {
    gobBody(p, f);
    if (!f) { gobArm(p, 33, 32); p.line(35, 38, 35, 28, 2, 'steel'); p.line(33, 38, 37, 38, 1.4, 'brown'); }
    else { gobArm(p, 35, 30); p.line(38, 35, 47, 35, 2, 'steel'); p.line(37, 33, 37, 37, 1.4, 'brown'); }
  },
  shaman(p, f) {
    gobBody(p, f, { cloth: 'pink' });
    p.poly([[13, 30], [32, 30], [36, 47], [9, 47]], 'pink'); p.box(13, 36, 20, 2, 'gold');
    // 깃털 머리장식 + 뼈 가면
    for (const [x, c] of [[16, 'red'], [20, 'gold'], [24, 'cyan'], [28, 'red']]) p.line(x, 9, x - 2, 1, 2.4, c);
    p.box(14, 8, 18, 3, 'bone');
    const sx = f ? 40 : 38; p.line(sx, 47, sx, 8, 2, 'wood'); p.ell(sx, 6, 4, 3.5, 'bone'); p.px(sx - 1, 6, '#1a1c2c').px(sx + 1, 6, '#1a1c2c');
    if (f) { p.ell(sx, 6, 6, 6, 'cyan', { bias: 0.3 }); p.ell(sx, 6, 4, 3.5, 'bone'); }
    gobArm(p, sx - 3, 27);
  },
  shield(p, f) {
    gobBody(p, f);
    p.ell(23.5, 11, 11.5, 6, 'iron'); p.box(12, 12, 23, 2, 'iron'); p.ell(23.5, 5, 2, 2, 'iron');
    const sx = f ? 34 : 32; p.ell(sx, 34, 8, 11, 'wood'); p.ell(sx, 34, 6, 9, 'wood', { bias: 0.15 }); p.ell(sx, 34, 2.5, 2.5, 'iron'); p.box(sx - 8, 33, 16, 2, 'iron');
  },
  bomber(p, f) {
    // 52 높이: 위로 폭탄
    p.k = 1;
    const off = 6; const q = { ell: (a, b, c, d, m, o) => p.ell(a, b + off, c, d, m, o), box: (a, b, c, d, m, o) => p.box(a, b + off, c, d, m, o), poly: (pts, m, o) => p.poly(pts.map(([x, y]) => [x, y + off]), m, o), line: (a, b, c, d, w, m, o) => p.line(a, b + off, c, d + off, w, m, o), px: (x, y, c) => { p.px(x, y + off, c); return q; } };
    gobBody(q, f);
    const by = f ? 0 : 2; p.ell(24, 7 + by, 8, 7.5, 'black'); p.px(21, 3 + by, '#8a90b8').px(20, 4 + by, '#8a90b8');
    p.line(27, 1 + by, 30, -3 + by, 1.6, 'brown'); p.ell(31, -3 + by + 2, 2, 2, 'fire'); p.ell(31, -3 + by + 2, 1, 1, 'gold', { bias: 0.5 });
    p.line(14, 30, 17, 13 + by, 3, 'gob'); p.line(33, 30, 31, 13 + by, 3, 'gob');
  },
  wolf(p, f) {
    const lg = f ? [[14, 6], [22, -4], [36, 6], [44, -4]] : [[14, -3], [22, 4], [36, -3], [44, 4]];
    p.line(6, 18, 0, 10 + (f ? 2 : 0), 4, 'stone'); // 꼬리
    for (const [x, d] of lg.slice(0, 2)) p.line(x + 2, 24, x + d * 0.5, 34, 3.5, 'stone', { bias: -0.3 });
    p.ell(24, 21, 19, 8, 'stone'); p.ell(26, 25, 14, 4, 'white', { bias: -0.1 });
    for (const [x, d] of lg.slice(2)) p.line(x, 24, x + d * 0.5, 34, 3.5, 'stone');
    for (const [x, d] of lg) p.ell(x + d * 0.5 + 1, 35, 3, 1.6, 'dark');
    p.ell(44, 15, 8, 7, 'stone'); p.poly([[48, 13], [58, 16], [57, 21], [47, 21]], 'stone'); p.poly([[49, 20], [57, 21], [54, 23], [48, 23]], 'white');
    p.poly([[39, 10], [41, 1], [45, 9]], 'stone'); p.poly([[44, 9], [47, 1], [49, 10]], 'stone', { bias: 0.2 });
    p.px(48, 13, '#fff27a').px(49, 13, '#d84a1a').px(48, 14, '#1a1c2c').px(57, 16, '#1a1c2c').px(56, 16, '#1a1c2c');
    if (f) { p.px(53, 21, '#ffffff').px(55, 21, '#ffffff'); }
  },
  bat(p, f) {
    const up = !f;
    if (up) { p.poly([[22, 16], [4, 2], [0, 14], [6, 12], [8, 20], [14, 16], [16, 22]], 'wing'); p.poly([[32, 16], [50, 2], [54, 14], [48, 12], [46, 20], [40, 16], [38, 22]], 'wing', { bias: 0.15 }); }
    else { p.poly([[22, 16], [2, 22], [4, 28], [10, 24], [12, 30], [16, 25], [20, 28]], 'wing'); p.poly([[32, 16], [52, 22], [50, 28], [44, 24], [42, 30], [38, 25], [34, 28]], 'wing', { bias: 0.15 }); }
    p.ell(27, 18, 7, 7, 'purple'); p.poly([[21, 13], [22, 5], [26, 12]], 'purple'); p.poly([[28, 12], [32, 5], [33, 13]], 'purple', { bias: 0.2 });
    p.px(24, 17, '#ff5a3a').px(25, 17, '#ff5a3a').px(29, 17, '#ff5a3a').px(30, 17, '#ff5a3a').px(25, 22, '#ffffff').px(29, 22, '#ffffff');
  },
  orc(p, f, o = {}) {
    const sk = o.skin || 'orc', cl = o.cloth || 'leather';
    const lx = f ? 13 : 17, rx = f ? 33 : 29;
    p.box(lx, 42, 9, 9, sk, { r: 2 }); p.box(rx, 42, 9, 9, sk, { r: 2 });
    p.ell(lx + 4, 52, 6, 3, 'dark'); p.ell(rx + 5, 52, 6, 3, 'dark');
    p.ell(12, 32, 5.5, 8, sk, { bias: -0.25 });
    p.ell(27, 32, 16, 13, sk); // 큰 몸통
    p.poly([[12, 34], [42, 34], [44, 46], [10, 46]], cl);
    p.box(11, 33, 32, 4, 'brown'); p.box(25, 33, 4, 4, o.buckle || 'steel');
    p.poly([[14, 22], [40, 22], [36, 34], [18, 34]], o.armor || 'iron'); // 어깨 갑옷
    p.ell(30, 15, 11, 10, sk);
    p.px(32, 13, o.eye || '#ff3a2a').px(33, 13, o.eye || '#ff3a2a').px(37, 13, o.eye || '#ff3a2a').px(38, 13, o.eye || '#ff3a2a');
    p.box(30, 11, 10, 1, sk, { bias: -0.5 });
    p.poly([[33, 20], [35, 15], [36, 21]], 'bone'); p.poly([[38, 20], [40, 15], [41, 20]], 'bone');
    for (let x = 31; x <= 40; x++) p.px(x, 21, '#14141f');
  },
  orcAxe(p, f) {
    FOE.orc(p, f);
    if (!f) { p.line(46, 46, 44, 8, 2.6, 'wood'); p.poly([[44, 6], [54, 2], [56, 14], [44, 14]], 'steel'); p.ell(43, 32, 5, 5, 'orc'); }
    else { p.line(30, 30, 56, 28, 2.6, 'wood'); p.poly([[52, 28], [56, 18], [62, 30], [56, 40]], 'steel'); p.ell(38, 30, 5, 5, 'orc'); }
  },
  troll(p, f) {
    FOE.orc(p, f, { skin: 'troll', cloth: 'dark', armor: 'leather', buckle: 'gold', eye: '#ffd23a' });
    p.poly([[22, 9], [18, 0], [26, 6]], 'bone'); p.poly([[36, 7], [40, -2], [42, 8]], 'bone');
    if (!f) { p.line(46, 48, 42, 10, 3, 'wood'); p.ell(41, 8, 6, 7, 'wood'); for (const [x, y] of [[37, 5], [44, 3], [46, 10]]) p.ell(x, y, 1.5, 1.5, 'iron'); p.ell(43, 33, 5.5, 5.5, 'troll'); }
    else { p.line(30, 30, 54, 36, 3, 'wood'); p.ell(57, 38, 7, 6, 'wood'); for (const [x, y] of [[54, 33], [61, 36], [58, 43]]) p.ell(x, y, 1.5, 1.5, 'iron'); p.ell(36, 31, 5.5, 5.5, 'troll'); }
  },
  skel(p, f) {
    const lx = f ? 16 : 19, rx = f ? 28 : 25;
    p.line(lx + 1, 36, lx, 48, 2, 'bone'); p.line(rx + 1, 36, rx + 2, 48, 2, 'bone');
    p.ell(lx, 49, 3, 1.5, 'bone'); p.ell(rx + 3, 49, 3, 1.5, 'bone');
    p.line(14, 24, 13, 34, 2, 'bone', { bias: -0.2 });
    p.box(21, 22, 3, 14, 'bone'); for (const y of [24, 27, 30]) p.line(16, y, 29, y, 1.6, 'bone');
    p.ell(22.5, 36, 6, 2.5, 'bone');
    p.ell(23, 12, 10, 9.5, 'bone'); p.box(19, 18, 10, 5, 'bone', { r: 1 });
    p.ell(21, 12, 2.6, 3, 'black', { bias: -0.6 }); p.ell(28, 12, 2.6, 3, 'black', { bias: -0.6 }); p.px(21, 12, '#ff5a3a').px(28, 12, '#ff5a3a');
    p.px(24, 16, '#1a1c2c').px(25, 16, '#1a1c2c'); for (const x of [20, 22, 24, 26]) p.px(x, 20, '#3b3a48');
    if (!f) { p.line(31, 34, 31, 24, 2, 'bone'); p.line(33, 34, 33, 12, 2.4, 'iron'); p.line(30, 32, 36, 32, 1.6, 'brown'); }
    else { p.line(30, 22, 35, 26, 2, 'bone'); p.line(36, 26, 48, 26, 2.4, 'iron'); p.line(36, 23, 36, 29, 1.6, 'brown'); }
  },
  golem(p, f) {
    const lx = f ? 13 : 16, rx = f ? 34 : 31;
    p.box(lx, 40, 10, 12, 'stone', { r: 2 }); p.box(rx, 40, 10, 12, 'stone', { r: 2 });
    p.ell(10, 32, 7, 10, 'stone', { bias: -0.25 });
    p.ell(28, 30, 17, 14, 'stone');
    p.poly([[22, 26], [26, 30], [24, 36]], 'stone', { bias: -0.5 }); p.poly([[33, 34], [37, 30], [36, 40]], 'stone', { bias: -0.5 });
    p.ell(28, 30, 3, 3, 'cyan', { bias: 0.4 });
    p.ell(16, 24, 4, 2.5, 'green'); p.ell(38, 20, 3, 2, 'green');
    p.ell(29, 12, 9, 8, 'stone'); p.box(24, 11, 12, 3, 'black', { bias: -0.6 }); p.px(26, 12, '#73eff7').px(27, 12, '#73eff7').px(32, 12, '#73eff7').px(33, 12, '#73eff7');
    if (!f) p.ell(45, 34, 7, 10, 'stone', { bias: 0.1 }); else p.ell(52, 28, 9, 7, 'stone', { bias: 0.1 });
  },
  dragon(p, f) {
    // 96x56 설계, 머리가 왼쪽 (뒤집지 않음)
    const wing = (dx, dy, bias) => {
      const P = f ? [[50, 24], [62, 12], [92, 24], [84, 30], [76, 26], [70, 32], [62, 28], [54, 30]] : [[50, 24], [60, 6], [84, 2], [80, 14], [74, 12], [68, 21], [62, 17], [56, 26]];
      p.poly(P.map(([x, y]) => [x + dx, y + dy]), 'wing', { bias });
      const e = P[1], t = P[2];
      p.line(P[0][0] + dx, P[0][1] + dy, e[0] + dx, e[1] + dy, 2.5, 'dragon', { bias });
      p.line(e[0] + dx, e[1] + dy, t[0] + dx, t[1] + dy, 1.8, 'dragon', { bias });
      for (const k of [4, 6]) p.line(e[0] + dx, e[1] + dy, P[k][0] + dx, P[k][1] + dy, 1.2, 'dragon', { bias });
    };
    wing(-8, -1, -0.35);
    p.line(70, 34, 86, 30, 7, 'dragon'); p.line(86, 30, 95, 23, 4, 'dragon'); p.poly([[92, 18], [97, 20], [96, 27], [91, 24]], 'red');
    p.line(46, 36, 44, 49, 5, 'dragon', { bias: -0.4 }); p.line(64, 38, 66, 49, 6, 'dragon', { bias: -0.4 });
    p.ell(57, 32, 19, 11, 'dragon');
    p.ell(53, 37, 14, 5, 'purple', { bias: 0.05 }); for (const x of [44, 49, 54, 59]) p.line(x, 34, x, 41, 0.8, 'purple', { bias: -0.4 });
    for (const x of [48, 54, 60, 66, 72]) p.poly([[x - 2, 23], [x, 17], [x + 2, 23]], 'red');
    p.ell(69, 38, 7, 8, 'dragon', { bias: 0.05 }); p.line(69, 42, 72, 50, 5, 'dragon'); p.ell(74, 51, 4.5, 2, 'dragon');
    p.line(46, 38, 43, 50, 5, 'dragon'); p.ell(41, 51, 4.5, 2, 'dragon');
    for (const [x, y] of [[38, 52], [40, 52], [71, 52], [73, 52]]) p.px(x, y, '#f4f4f4');
    p.line(44, 30, 28, 19, 10, 'dragon');
    p.ell(22, 16, 10, 8, 'dragon');
    p.poly([[16, 11], [1, 15], [2, 20], [16, 21]], 'dragon', { bias: 0.1 });
    if (f) { p.poly([[3, 21], [16, 21], [16, 26], [6, 26]], 'dragon', { bias: -0.25 }); p.ell(3, 22, 3, 2.5, 'fire', { bias: 0.5 }); }
    else p.poly([[3, 20], [16, 20], [15, 23], [5, 23]], 'dragon', { bias: -0.25 });
    for (const x of [5, 8, 11]) p.px(x, 20, '#ffffff');
    p.poly([[22, 10], [34, 2], [28, 12]], 'bone'); p.poly([[18, 10], [24, 1], [24, 11]], 'bone', { bias: -0.2 });
    p.ell(16, 14, 2.2, 1.6, 'gold', { bias: 0.4 }); p.px(16, 14, '#1a1c2c'); p.px(3, 16, '#1a1c2c');
    wing(0, 0, 0.05);
  },
};
const FOE_SIZE = { goblin: [48, 50], shaman: [48, 50], shield: [48, 50], bomber: [48, 56], wolf: [60, 38], bat: [56, 32], orc: [64, 56], troll: [66, 58], skel: [50, 52], golem: [60, 54], dragon: [98, 56] };
function makeFoe(type, f, k = 1) {
  const [w, h] = FOE_SIZE[type]; const p = new Painter(w * k, h * k + 2); p.k = k; p.flip = true;
  if (type === 'dragon') p.flip = false; (type === 'orc' ? FOE.orcAxe : FOE[type])(p, f); return p.render();
}
// 성 (네이티브 92x84 → 화면 46x42)
function makeCastle() {
  const p = new Painter(92, 84);
  p.box(14, 34, 64, 50, 'stone', { bias: -0.15 });
  for (let x = 16; x < 76; x += 9) p.box(x, 28, 6, 7, 'stone', { bias: -0.1 });
  for (const tx of [2, 66]) {
    p.box(tx, 18, 24, 66, 'stone', { r: 2 });
    for (let k = 0; k < 4; k++) p.box(tx + k * 6.5, 10, 5, 9, 'stone');
    p.box(tx + 9, 34, 6, 10, 'black', { r: 2, bias: -0.6 }); p.box(tx + 9, 56, 6, 8, 'black', { r: 2, bias: -0.6 });
    p.box(tx, 18, 24, 3, 'iron');
  }
  // 돌 무늬
  for (let y = 24; y < 84; y += 6) for (let x = (y / 6) % 2 ? 2 : 6; x < 90; x += 9) if (!(x > 34 && x < 58 && y > 50)) p.px(x, y, '#3e4458');
  // 문
  p.ell(46, 58, 12, 10, 'iron'); p.box(34, 58, 24, 26, 'iron');
  p.ell(46, 59, 10, 8, 'wood'); p.box(36, 59, 20, 25, 'wood');
  for (const x of [41, 46, 51]) p.line(x, 54, x, 84, 0.8, 'wood', { bias: -0.6 });
  p.box(36, 66, 20, 2, 'iron'); p.box(36, 76, 20, 2, 'iron'); p.px(52, 71, '#f6cc4f').px(53, 71, '#f6cc4f');
  // 문장
  p.poly([[38, 38], [54, 38], [54, 46], [46, 52], [38, 46]], 'red'); p.box(45, 40, 2, 8, 'gold'); p.box(42, 42, 8, 2, 'gold');
  return p.render();
}

const ENEMY_SMALL = {};
for (const k of Object.keys(UNIT_SPR)) if (HERO[k]) UNIT_SPR[k] = [makeHero(k, 0), makeHero(k, 1)];
for (const k of Object.keys(FOE_SIZE)) {
  const big = k === 'troll' || k === 'dragon';
  ENEMY_SPR[k] = [makeFoe(k, 0, big ? 2 : 1), makeFoe(k, 1, big ? 2 : 1)];
  ENEMY_SMALL[k] = big ? [makeFoe(k, 0, 1), makeFoe(k, 1, 1)] : ENEMY_SPR[k];
}
// ═════════ 손그림 도트 v1.4 (영웅 30x30, 적 손그림) ═════════
const PAL2 = {"K": "#1a1c2c", "S": "#ffcd75", "E": "#1a1c2c", "Y": "#ffcd75", "y": "#a05b3a", "G": "#38b764", "g": "#a7f070", "B": "#3b5dc9", "b": "#41a6f6", "M": "#94b0c2", "W": "#f4f4f4", "R": "#b13e53", "r": "#ef7d57", "P": "#5d275d", "p": "#b55088", "N": "#73464c", "L": "#29366f", "c": "#73eff7", "D": "#333c57", "T": "#566c86", "O": "#257179", "o": "#1f5e3a", "a": "#2a3d8f", "e": "#22804a", "f": "#3d1a45", "i": "#d49a5a", "j": "#e8a060", "k": "#5a3a28", "m": "#6a7a98", "q": "#7a2238", "u": "#f0b030", "w": "#d0dcea", "z": "#3a2418", "v": "#8a5a3a", "t": "#c8a0d8", "x": "#4a2a5a", "h": "#e8d098", "n": "#2b2018"};
const H32 = {"farmer": [["..............................", "..............................", ".........iiiiiii..............", "........ihhhhhhhi.............", ".......ihhhhhhhhhi............", "....iiiRRRRRRRRRRRiii.........", "...ihhhhhhhhhhhhhhhhhi....M.M.", "....hhhSSSSSSSSSSShhh.....MMM.", "......kSSSSSSSKSSSKS.......y..", "......kSSSSSSSKSSSKS.......y..", ".....SjSSSSSSSWSSSWS.......y..", ".....SjSSSSSSSSSSSrrS......y..", "......SSSSSSSSSSSSSS.......y..", ".......SSSSSSSNNNSS........y..", "........jSSSSSSSSj.........y..", "..........jSSSSj...........y..", "........GBGGGGGGBGG........y..", ".......GGBGGGGGGBGGG.......y..", "......GGGBGGGGGGBGGGG.....Sy..", "......GeGBGGGYGGBGGGGG...SSy..", "......SeGBGGGGGGBGGGGGGGSSy...", "......SSeBGGGGGGBGGGG......y..", ".......SeBBBBBBBBBG........y..", "........BBBBBBuBBBB........y..", "........BBBBBBBBBBB........y..", "........BBBBB..BBBBB.......y..", "........BBBB....BBBB.......y..", "........aBBB....aBBB.......y..", ".......nnnnn....nnnnn......y..", ".......nnnnn....nnnnnn.....y.."], ["..............................", "..............................", ".........iiiiiii..............", "........ihhhhhhhi.............", ".......ihhhhhhhhhi............", "....iiiRRRRRRRRRRRiii.........", "...ihhhhhhhhhhhhhhhhhi........", "....hhhSSSSSSSSSSShhh.........", "......kSSSSSSSKSSSKS..........", "......kSSSSSSSKSSSKS..........", ".....SjSSSSSSSWSSSWS......M.M.", ".....SjSSSSSSSSSSSrrS.....MMMM", "......SSSSSSSSSSSSSS.....yM...", ".......SSSSSSNNNNNS.....y.....", "........jSSSSSSSSj.....y......", "..........jSSSSj......y.......", "........GBGGGGGGBGG..y........", ".......GGBGGGGGGBGGGy.........", "......GGGBGGGGGGBGGSS.........", "......GeGBGGGYGGBGySSS........", "......SeGBGGGGGGBy............", "......SSeBGGGGGGy.............", ".......SeBBBBBBy..............", "........BBBBBBuBBBB...........", "........BBBBBBBBBBB...........", ".......BBBBB...BBBBB..........", "......BBBB......BBBB..........", "......aBBB......aBBB..........", ".....nnnnn......nnnnn.........", ".....nnnnn......nnnnnn........"]], "spear": [["...........................W..", "...........R..............WMW.", "..........RRR.............MWM.", ".........MMMMMM............y..", ".......MwwMMMMMMM..........y..", "......MwMMMMMMMMMM.........y..", "......MMMMMMMMMMMMM........y..", "......mmmmmmmmmmmmm........y..", "......kSSSSSSSKSSSKS.......y..", "......kSSSSSSSKSSSKS.......y..", ".....SjSSSSSSSWSSSWS.......y..", ".....SjSSSSSSSSSSSrrS......y..", "......SSSSSSSSSSSSSS.......y..", ".......SSSSSSSNNNSS........y..", "........jSSSSSSSSj.........y..", "..........jSSSSj...........y..", "........MMMMMMMMMMM........y..", ".......MwwMMMMMMMMMM.......y..", "......BMMMMMMMMMMMMMB.....Sy..", "......BaBBBBBBBBBBBBBB...SSy..", "......SaBBBBBBBBBBBBBBBBSSy...", "......SSaBBBBBBBBBBBB......y..", ".......SaBBBBBBBBBB........y..", "........vvvvvvuvvvv........y..", "........BBBBBBBBBBB........y..", "........yyyyy..yyyyy.......y..", "........yyyy....yyyy.......y..", "........vyyy....vyyy.......y..", ".......nnnnn....nnnnn......y..", ".......nnnnn....nnnnnn.....y.."], ["..............................", "...........R..................", "..........RRR.................", ".........MMMMMM...............", ".......MwwMMMMMMM.............", "......MwMMMMMMMMMM............", "......MMMMMMMMMMMMM...........", "......mmmmmmmmmmmmm...........", "......kSSSSSSSKSSSKS..........", "......kSSSSSSSKSSSKS..........", ".....SjSSSSSSSWSSSWS..........", ".....SjSSSSSSSSSSSrrS.........", "......SSSSSSSSSSSSSS..........", ".......SSSSSSNNNNNS...........", "........jSSSSSSSSj............", "..........jSSSSj..............", "........MMMMMMMMMMM...........", ".......MwwMMMMMMMMMM.......M..", "......BMMMMMMMMMMMMMBSS....MW.", "..yyyyyyyyyyyyyyyyyySSyyyyMWWW", "......SaBBBBBBBBBBBBSS.....MW.", "......SSaBBBBBBBBBBBB......M..", ".......SaBBBBBBBBBB...........", "........vvvvvvuvvvv...........", "........BBBBBBBBBBB...........", ".......yyyyy...yyyyy..........", "......yyyy......yyyy..........", "......vyyy......vyyy..........", ".....nnnnn......nnnnn.........", ".....nnnnn......nnnnnn........"]], "archer": [["..............................", "..........oooooo..............", "........ooGGGGGGoo............", ".......oGGGGGGGGGGo...........", "......oGGgGGGGGGGGGo..........", ".....oGGgGGGGGGGGGGGo.........", "...WoGGGGGGGGGGGGGGGG...y.....", "..W.oGGGkkkkkkkkkkkkGo..yy....", "..W.oGGkSSSSSSKSSSKSo....y....", "..yyoGGkSSSSSSKSSSKS.....yW...", "..yyoGGSSSSSSSWSSSWS......yW..", "..yy.oGSSSSSSSSSSSrrS.....yW..", "..yy.oGSSSSSSSSSSSS.......yW..", "..yy..oeSSSSSSNNNSS.......yW..", "..yy...eGjSSSSSSSj........yW..", "..yy...eGGGjSSSSj.........yW..", "..yy...GGGGGGGGGGGG.......yW..", "..yy..GGGGGGGGGGGGGG......yW..", "..yy.GGGGGGGGGGGGGGGG....SyW..", "...y.GeGGGGGGGGGGGGGGG..SSyW..", ".....SeGGGGGGGGGGGGGGGGSSyW...", ".....SSeGGGGGGGGGGGG.....yW...", "......SeGGGGGGGGGG......yW....", ".......vvvvvvuvvvvv....yy.....", ".......GGGGGGGGGGGG...y.......", ".......vvvvv..vvvvv...........", ".......vvvv....vvvv...........", ".......zvvv....zvvv...........", "......nnnnn....nnnnn..........", "......nnnnn....nnnnnn........."], ["..............................", "..........oooooo..............", "........ooGGGGGGoo............", ".......oGGGGGGGGGGo...........", "......oGGgGGGGGGGGGo..........", ".....oGGgGGGGGGGGGGGo.........", "...WoGGGGGGGGGGGGGGGG.........", "..W.oGGGkkkkkkkkkkkkGo..y.....", "..W.oGGkSSSSSSKSSSKSo...yy....", "..yyoGGkSSSSSSKSSSKS.....yW...", "..yyoGGSSSSSSSWSSSWS......y.W.", "..yy.oGSSSSSSSSSSSrrS.....y..W", "..yy.oGSSSSSSSSSSSS.......y..W", "..yy..oeSSSSSSNNNSS.......y..W", "..yy...eGjSSSSSSSj........y..W", "..yy...eGGGjSSSSj.........y..W", "..yy...GGGGGGGGGGGG.......y..W", "..yy..GGGGGGGGGGGGGG......y..W", "..yy.GGGGGGGGGGGGGGGGSS...y..W", "...y.GeGGGGGGGGGGGGGSSWWWWyWWM", ".....SeGGGGGGGGGGGGGGGS...y..W", ".....SSeGGGGGGGGGGGG......y..W", "......SeGGGGGGGGGG.......y..W.", ".......vvvvvvuvvvvv.....yy.W..", ".......GGGGGGGGGGGG....y..W...", "......vvvvv...vvvvv....y.W....", ".....vvvv......vvvv...yyW.....", ".....zvvv......zvvv...........", "....nnnnn......nnnnn..........", "....nnnnn......nnnnnn........."]], "knight": [["..........RR..................", ".........RRRR.................", "........RRqRR.................", "........MMMMMMM...............", "......MwwwMMMMMM..............", ".....MwwMMMMMMMMM.............", ".....MwMMMMMMMMMMM............", ".....MMMMMMMMMMMMMM.......W...", ".....MMMMMMMKKKKKKKM.....WwM..", ".....MMMMMMMMMMMMMMM.....WwM..", ".....MMMMMMMMMKMKMKM.....WwM..", ".....mMMMMMMMMKMKMKM.....WwM..", "......mMMMMMMMMMMMMM.....WwM..", ".......mmMMMMMMMMMm......WwM..", "........mmmmmmmmmm.......WwM..", ".......wwwwMMMMMMwww.....WwM..", "......wMMMMMMMMMMMMMw....WwM..", ".....MMMMMMMBBBBBBBB.....WwM..", ".....MwMMMMBWWuuWWWB.....WwM..", ".....MmMMMMBWuuuuWWBMMMwuuuuuu", ".....MmMMMMBuuuuuuuBmMMMMyMM..", ".....MMmMMMBWWuuWWWB....Myy...", "......MmMMMBWWuuWWWB.....y....", ".......mmmmBBWuuWWBB..........", "........MMMMBBBBBB............", "........mMMMM.BBMMM...........", "........MMMM....MMMM..........", "........mMMM....mMMM..........", ".......DDDDD....DDDDD.........", ".......DDDDD....DDDDDD........"], ["..........RR..................", ".........RRRR.................", "........RRqRR.................", "........MMMMMMM...............", "......MwwwMMMMMM..............", ".....MwwMMMMMMMMM.............", ".....MwMMMMMMMMMMM............", ".....MMMMMMMMMMMMMM...........", ".....MMMMMMMKKKKKKKM..........", ".....MMMMMMMMMMMMMMM..........", ".....MMMMMMMMMKMKMKM..........", ".....mMMMMMMMMKMKMKM..........", "......mMMMMMMMMMMMMM.u........", ".......mmMMMMMMMMMm..u........", "........mmmmmmmmmm...uWWWWWWWW", ".......wwwwMMMMMMwwwyuwwwwwwwM", "......wMMMMMMMMMMMMMMuMMMMMMM.", ".....MMMMMMMBBBBBBBB.u........", ".....MwMMMMBWWuuWWWB..........", ".....MmMMMMBWuuuuWWB..........", ".....MmMMMMBuuuuuuuB..........", ".....MMmMMMBWWuuWWWB..........", "......MmMMMBWWuuWWWB..........", ".......mmmmBBWuuWWBB..........", "........MMMMBBBBBB............", ".......mMMMM..BBMMMM..........", "......MMMM......MMMM..........", "......mMMM......mMMM..........", ".....DDDDD......DDDDD.........", ".....DDDDD......DDDDDD........"]], "mage": [["..............P...........c...", ".............PPP.........ccc..", "............PPtPP.......cWcc..", "...........PPPPPP........cc...", "..........PPPtPPPP........y...", ".........PPPPPPPPP........y...", "......uuuuuuuuuuuuuu......y...", "....PPPPPPPPPPPPPPPPPP....y...", "......kSSSSSSSKSSSKS......y...", "......kSSSSSSSKSSSKS......y...", ".....SjSSSSSSSWSSSWS......y...", ".....SjSSSSWWWWWWWWWW.....y...", "......SSSSWWWWWWWWWWW.....y...", ".......SSWWWWWWWWWWW......y...", "........WWWWWWWWWWW.......y...", "........PWWWWWWWWWP.......y...", ".......PPPWWWWWWWPPP......y...", "......PPPPPWWWWWPPPPP....Sy...", "......PfPPPPWWWPPPPPPP..SSy...", ".....SfPPPPPPWPPPPPPPPPPSSy...", ".....SSfPPPPPPPPPPPPP.....y...", "......SfuuuuuuuuuuuuP.....y...", "......PPPPPPPPPPPPPPP.....y...", ".....PPPPPPPPPPPPPPPPP....y...", ".....PfPPPPPPPPPPPPPPP....y...", "....PPfPPPPPPPPPPPPPPPP...y...", "....PPPfPPPPPPPPPPPPPPP...y...", "...PPPPfPPPPPPPPPPPPPPPP..y...", "...xxxxxxxxxxxxxxxxxxxxx..y...", "......nnnnn....nnnnn......y..."], ["..............P..........c.c.c", ".............PPP..........ccc.", "............PPtPP........cWWWc", "...........PPPPPP.........ccc.", "..........PPPtPPPP.......c.yc.", ".........PPPPPPPPP........y...", "......uuuuuuuuuuuuuu.....y....", "....PPPPPPPPPPPPPPPPPP...y....", "......kSSSSSSSKSSSKS....y.....", "......kSSSSSSSKSSSKS....y.....", ".....SjSSSSSSSWSSSWS...y......", ".....SjSSSSWWWWWWWWWW..y......", "......SSSSWWWWWWWWWWW.y.......", ".......SSWWWWWWWWWWW.y........", "........WWWWWWWWWWW.SS........", "........PWWWWWWWWWPSSS........", ".......PPPWWWWWWWPPPS.........", "......PPPPPWWWWWPPPPP.........", "......PfPPPPWWWPPPPPP.........", ".....SfPPPPPPWPPPPPPP.........", ".....SSfPPPPPPPPPPPPP.........", "......SfuuuuuuuuuuuuP.........", "......PPPPPPPPPPPPPPP.........", ".....PPPPPPPPPPPPPPPPP........", ".....PfPPPPPPPPPPPPPPP........", "....PPfPPPPPPPPPPPPPPPP.......", "....PPPfPPPPPPPPPPPPPPP.......", "...PPPPfPPPPPPPPPPPPPPPP......", "...xxxxxxxxxxxxxxxxxxxxx......", "......nnnnn....nnnnn.........."]]};
const F32 = {"goblin": [["............................", "............................", "...........GGGGGG...........", ".........GGGGGGGGGG.........", "gg......GGgGGGGGGGGG......gg", ".gGg...GGgGGGGGGGGGGG...gGg.", "..gGGGGGGGGGGGGGGGGGGGGGGg..", "...eGGGGGGGGGGGGGGGGGGGGe...", ".....GGKYGGGKYGGGGGGGGG.....", "...gGGKYGGGKYGGGGGGGGGG.....", "..gGGGGGGGGGGGGGGGGGGGG.....", "...GGGGGGGGGGGGGGGGGGe......", "....GqWqWqqWGGGGGGGGe.......", ".....GGGGGGGGGGGGGee........", "........eeGGGGGe............", "........yyyyyyyyyy..........", "......GyyyyyyyyyyyyG........", ".W...GGyyyyyyyyyyyyGG.......", ".MW..GGvyyyyyyyyyyyvGG......", ".MWGGG.vvvvvuvvvvvvv.G......", "..zGG...yyyyyyyyyyy..G......", ".......yvyvyvyvyvyvy........", "........GGG.....GGG.........", "........GGG.....GGG.........", ".......nnnn....nnnn.........", ".......nnnn....nnnnn........"], ["............................", "............................", "...........GGGGGG...........", ".........GGGGGGGGGG.........", "gg......GGgGGGGGGGGG......gg", ".gGg...GGgGGGGGGGGGGG...gGg.", "..gGGGGGGGGGGGGGGGGGGGGGGg..", "...eGGGGGGGGGGGGGGGGGGGGe...", ".....GGKYGGGKYGGGGGGGGG.....", "...gGGKYGGGKYGGGGGGGGGG.....", "..gGGGGGGGGGGGGGGGGGGGG.....", "...GGGGGGGGGGGGGGGGGGe......", "....GqWqWqqWGGGGGGGGe.......", ".....GGGGGGGGGGGGGee........", "........eeGGGGGe............", "........yyyyyyyyyy..........", "......GyyyyyyyyyyyyG........", "WMMMzGGyyyyyyyyyyyyGG.......", ".....GGvyyyyyyyyyyyvGG......", ".......vvvvvuvvvvvvv.G......", "........yyyyyyyyyyy..G......", ".......yvyvyvyvyvyvy........", "......GGG.......GGG.........", ".....GGG.........GGG........", "....nnnn.........nnnn.......", "....nnnn.........nnnnn......"]], "shaman": [[".........R.u.c.R............", "..WWW....RuucccR............", "..WKW.....wwwwwGG...........", "...W.....GGGGGGGGGG.........", "gg.y....GGgGGGGGGGGG......gg", ".gGy...GGgGGGGGGGGGGG...gGg.", "..gyGGGGGGGGGGGGGGGGGGGGGg..", "...yGGGGGGGGGGGGGGGGGGGGe...", "...y.GGKYGGGKYGGGGGGGGG.....", "...yGGKYGGGKYGGGGGGGGGG.....", "..gyGGGGGGGGGGGGGGGGGGG.....", "...yGGGGGGGGGGGGGGGGGe......", "...yGqWqWqqWGGGGGGGGe.......", "...y.GGGGGGGGGGGGGee........", "...y....eeGGGGGe............", "...yGG..pppppppppp..........", "...yGGGppppppppppppG........", "...y.GGppppppppppppGG.......", "...y.GGxpppppppppppxGG......", "...yGG.xxxxxuxxxxxxx.G......", "...yG...ppppppppppp..G......", "...y..pppppppppppppp........", "...y.pppppppppppppppp.......", "...y.pppppppppppppppp.......", "...y..nnnnn...nnnnn.........", "...y..nnnnn...nnnnnn........"], ["c.c.c....R.u.c.R............", ".WWW.....RuucccR............", ".WcW......wwwwwGG...........", "c.W.c....GGGGGGGGGG.........", "ggy.....GGgGGGGGGGGG......gg", ".gyg...GGgGGGGGGGGGGG...gGg.", "..yGGGGGGGGGGGGGGGGGGGGGGg..", "..yeGGGGGGGGGGGGGGGGGGGGe...", "..y..GGKYGGGKYGGGGGGGGG.....", "..ygGGKYGGGKYGGGGGGGGGG.....", "..yGGGGGGGGGGGGGGGGGGGG.....", "..yGGGGGGGGGGGGGGGGGGe......", "..y.GqWqWqqWGGGGGGGGe.......", "..y..GGGGGGGGGGGGGee........", "..y.....eeGGGGGe............", "..yGG...pppppppppp..........", "..yGGGGppppppppppppG........", "..y..GGppppppppppppGG.......", "..y..GGxpppppppppppxGG......", "..y.GG.xxxxxuxxxxxxx.G......", "..y.G...ppppppppppp..G......", "..y...pppppppppppppp........", "..y..pppppppppppppppp.......", "..y..pppppppppppppppp.......", "..y...nnnnn...nnnnn.........", "..y...nnnnn...nnnnnn........"]], "shield": [["............................", "..........MMMMMMMM..........", ".........MwwMMMMMMM.........", "........MwMMMMMMMMMM........", "gg......mmmmmmmmmmmm......gg", ".gGg...GGgGGGGGGGGGGG...gGg.", "..gGGGGGGGGGGGGGGGGGGGGGGg..", "...eGGGGGGGGGGGGGGGGGGGGe...", ".....GGKYGGGKYGGGGGGGGG.....", "...gGGKYGGGKYGGGGGGGGGG.....", "..gGGGGGGGGGGGGGGGGGGGG.....", "...GGGGGGGGGGGGGGGGGGe......", "....GqWqWqqWGGGGGGGGe.......", ".....GGGGGGGGGGGGGee........", "...iiii.eeGGGGGe............", "..iyyyyiyyyyyyyyyy..........", ".iyyMMyyiyyyyyyyyyyG........", ".iyMMMMyiyyyyyyyyyyGG.......", ".iyMMMMyiyyyyyyyyyyvGG......", ".iyyMMyyivvvuvvvvvvv.G......", "..iyyyyiyyyyyyyyyyy..G......", "...iiiiyvyvyvyvyvyvy........", "........GGG.....GGG.........", "........GGG.....GGG.........", ".......nnnn....nnnn.........", ".......nnnn....nnnnn........"], ["............................", "..........MMMMMMMM..........", ".........MwwMMMMMMM.........", "........MwMMMMMMMMMM........", "gg......mmmmmmmmmmmm......gg", ".gGg...GGgGGGGGGGGGGG...gGg.", "..gGGGGGGGGGGGGGGGGGGGGGGg..", "...eGGGGGGGGGGGGGGGGGGGGe...", ".....GGKYGGGKYGGGGGGGGG.....", "...gGGKYGGGKYGGGGGGGGGG.....", "..gGGGGGGGGGGGGGGGGGGGG.....", "...GGGGGGGGGGGGGGGGGGe......", "....GqWqWqqWGGGGGGGGe.......", ".....GGGGGGGGGGGGGee........", "..iiii..eeGGGGGe............", ".iyyyyi.yyyyyyyyyy..........", "iyyMMyyiyyyyyyyyyyyG........", "iyMMMMyiyyyyyyyyyyyGG.......", "iyMMMMyiyyyyyyyyyyyvGG......", "iyyMMyyivvvvuvvvvvvv.G......", ".iyyyyi.yyyyyyyyyyy..G......", "..iiii.yvyvyvyvyvyvy........", "......GGG.......GGG.........", ".....GGG.........GGG........", "....nnnn.........nnnn.......", "....nnnn.........nnnnn......"]], "bomber": [["............................", "............Yr..............", ".............N..............", "..........KKKKKK............", ".........KDWKKKKK...........", "........KKWKKKKKKK..........", "........KKKKKKKKKK..........", "........KKKKKKKKKK..........", "......GG.KKKKKKKKGG.........", ".....G...GKKKKKKGGGG........", "gg...G..GGgGGGGGGGGG......gg", ".gGg.G.GGgGGGGGGGGGGG...gGg.", "..gGGGGGGGGGGGGGGGGGGGGGGg..", "...eGGGGGGGGGGGGGGGGGGGGe...", ".....GGKYGGGKYGGGGGGGGG.....", "...gGGKYGGGKYGGGGGGGGGG.....", "..gGGGGGGGGGGGGGGGGGGGG.....", "...GGGGGGGGGGGGGGGGGGe......", "....GqWqWqqWGGGGGGGGe.......", ".....GGGGGGGGGGGGGee........", "........eeGGGGGe............", "........yyyyyyyyyy..........", "......GyyyyyyyyyyyyG........", ".....GGyyyyyyyyyyyyGG.......", ".....GGvyyyyyyyyyyyvGG......", "....GG.vvvvvuvvvvvvv.G......", "....G...yyyyyyyyyyy..G......", ".......yvyvyvyvyvyvy........", "........GGG.....GGG.........", "........GGG.....GGG.........", ".......nnnn....nnnn.........", ".......nnnn....nnnnn........"], ["............Yr..............", ".............N..............", "..........KKKKKK............", ".........KDWKKKKK...........", "........KKWKKKKKKK..........", "........KKKKKKKKKK..........", "........KKKKKKKKKK..........", "......GG.KKKKKKKKGG.........", "..........KKKKKKG...........", ".....G...GGGGGGGGGGG........", "gg...G..GGgGGGGGGGGG......gg", ".gGg.G.GGgGGGGGGGGGGG...gGg.", "..gGGGGGGGGGGGGGGGGGGGGGGg..", "...eGGGGGGGGGGGGGGGGGGGGe...", ".....GGKYGGGKYGGGGGGGGG.....", "...gGGKYGGGKYGGGGGGGGGG.....", "..gGGGGGGGGGGGGGGGGGGGG.....", "...GGGGGGGGGGGGGGGGGGe......", "....GqWqWqqWGGGGGGGGe.......", ".....GGGGGGGGGGGGGee........", "........eeGGGGGe............", "........yyyyyyyyyy..........", "......GyyyyyyyyyyyyG........", ".....GGyyyyyyyyyyyyGG.......", ".....GGvyyyyyyyyyyyvGG......", "....GG.vvvvvuvvvvvvv.G......", "....G...yyyyyyyyyyy..G......", ".......yvyvyvyvyvyvy........", "......GGG.......GGG.........", ".....GGG.........GGG........", "....nnnn.........nnnn.......", "....nnnn.........nnnnn......"]], "wolf": [["..................................", "....M.M...........................", "...MMwMM..........................", "...MwwMM..........................", "..MMMMMMM.........................", ".MMKrMMMMMMMMMMMMMMMMMMMM.......M.", "MMMMMMMMMMMMMMMMMMMMMMMMMMM....MM.", "KWMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM..", ".WWWMMMMMMMMMMMMMMMMMMMMMMMMMm....", "..WWWWMMMMMMMMMMMMMMMMMMMMMMm.....", "....WWWWWWWMMMMMMMMMMMMMMMMm......", "......WWWWWWWMMMMMMMMMMMMMM.......", ".......mMMM..mMMmmmmmmmMMMm.......", ".......MMM...MMM.....mMMM.........", "......MMM.....MMM....MMMM.........", ".....MMM.......MMM....MMM.........", ".....DD.........DD.....DD.........", ".................................."], ["..................................", "....M.M...........................", "...MMwMM..........................", "...MwwMM..........................", "..MMMMMMM.........................", ".MMKrMMMMMMMMMMMMMMMMMMMM.......M.", "MMMMMMMMMMMMMMMMMMMMMMMMMMM....MM.", "KWMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM..", ".WWWMMMMMMMMMMMMMMMMMMMMMMMMMm....", "..WWWWMMMMMMMMMMMMMMMMMMMMMMm.....", "....WWWWWWWMMMMMMMMMMMMMMMMm......", "......WWWWWWWMMMMMMMMMMMMMM.......", ".......mMMM.mMMmmmmmmmMMMm........", "......MMMMMMM......MMMMMM.........", "....MMM...MMM..MMM...MMM..........", "...DD.......DD.DD......DD.........", "..................................", ".................................."]], "bat": [["..............................", ".PP.........P...P.........PP..", "PppP.......PPPPPPP.......PppP.", "PpppPP....PPPPPPPPP....PPpppP.", "PppppPP..PPrrPPPrrPP..PPppppP.", "PPpppPPPPPPPPPPPPPPPPPPPpppPP.", ".PPPpPPPPPPWPPPPWPPPPPPPpPPP..", "...P..PPPPPPPPPPPPPPPP..P.....", ".........PPPPPPPPPP...........", "...........PP..PP.............", ".............................."], ["..............................", "..............................", "............P...P.............", "...........PPPPPPP............", "..........PPrrPPPrrP..........", "....PPPPPPPPPPPPPPPPPPPPPP....", "..PpppPPPPPPWPPPPWPPPPpppP....", ".PppppPPPPPPPPPPPPPPPPpppppP..", "PpppPPP..PPPPPPPPPP..PPPpppP..", "PppP.......PP..PP......PppP...", ".PP.....................PP...."]], "orc": [["..................................", "..........ooooooo.................", ".........oeeeeeeeo................", "MMMM....oeeeeeeeeeo...............", "MWWM...oeeeeeeeeeeeo..............", "MWWM..oeerKeeeerKeeeo.............", "MMM...oeeeeeeeeeeeeeeo............", ".My..oeeeeeeeeeeeeeeeo............", "..y..oeWeeeeeeWeeeeeeo............", "..y..oeWKKKKKKWeeeeeo.............", "..y...oeeeeeeeeeeeeo..............", "..y....ooeeeeeeeeoo...............", "..y...TTTTTTTTTTTTTTT.............", "..y..TwwwTTTTTTTTTTTTT............", "..y.eTTTTTTTTTTTTTTTTTe...........", "..yeeeyyyyyyyyyyyyyyeeee..........", "..yeeeyyyyyyyyyyyyyyyeeee.........", "..yee.yyyyyyyyyyyyyyy.eee.........", ".eeee.yyyyyyyyyyyyyyy..eee........", "..yee.vvvvvvvMvvvvvvv..eee........", "..ye..zzzzzzzzzzzzzzz...ee........", "......zzzzzz...zzzzzz.............", "......eeeee.....eeeee.............", "......eeeee.....eeeee.............", "......eeeee.....eeeee.............", ".....nnnnnn....nnnnnn.............", ".....nnnnnn....nnnnnnn............"], ["..................................", "..........ooooooo.................", ".........oeeeeeeeo................", "........oeeeeeeeeeo...............", ".......oeeeeeeeeeeeo..............", "......oeerKeeeerKeeeo.............", "......oeeeeeeeeeeeeeeo............", ".....oeeeeeeeeeeeeeeeo............", ".....oeWeeeeeeWeeeeeeo............", ".....oeWKKKKKKWeeeeeo.............", "......oeeeeeeeeeeeeo..............", ".......ooeeeeeeeeoo...............", "MMM...TTTTTTTTTTTTTTT.............", "MWWM.TwwwTTTTTTTTTTTTT............", "MWWMeTTTTTTTTTTTTTTTTTe...........", "MMyyyyeeyyyyyyyyyyyyeeee..........", "M....eeeyyyyyyyyyyyyyeeee.........", "......yyyyyyyyyyyyyyy.eee.........", "......yyyyyyyyyyyyyyy..eee........", "......vvvvvvvMvvvvvvv..eee........", "......zzzzzzzzzzzzzzz...ee........", ".....zzzzzz.....zzzzzz............", "....eeeee.......eeeee.............", "...eeeee.........eeeee............", "...eeeee.........eeeee............", "..nnnnnn........nnnnnn............", "..nnnnnn........nnnnnnn..........."]], "troll": [["........W.........W...............", ".......WW.xxxxxxx.WW..............", ".vv......xPPPPPPPx................", "vvvv....xPPPPPPPPPx...............", "vKvv...xPPPPPPPPPPPx..............", "vvvv..xPPuKPPPPuKPPPx.............", "vvKv..xPPPPPPPPPPPPPPx............", ".vv..xPPPPPPPPPPPPPPPx............", "..y..xPWPPPPPPWPPPPPPx............", "..y..xPWKKKKKKWPPPPPx.............", "..y...xPPPPPPPPPPPPx..............", "..y....xxPPPPPPPPxx...............", "..y...vvvvvvvvvvvvvvv.............", "..y..viiivvvvvvvvvvvvv............", "..y.PvvvvvvvvvvvvvvvvvP...........", "..yPPPDDDDDDDDDDDDDDPPPP..........", "..yPPPDDDDDDDDDDDDDDDPPPP.........", "..yPP.DDDDDDDDDDDDDDD.PPP.........", ".PPPP.DDDDDDDDDDDDDDD..PPP........", "..yPP.LLLLLLLMLLLLLLL..PPP........", "..yP..xxxxxxxxxxxxxxx...PP........", "......xxxxxx...xxxxxx.............", "......PPPPP.....PPPPP.............", "......PPPPP.....PPPPP.............", "......PPPPP.....PPPPP.............", ".....nnnnnn....nnnnnn.............", ".....nnnnnn....nnnnnnn............"], ["........W.........W...............", ".......WW.xxxxxxx.WW..............", ".........xPPPPPPPx................", "........xPPPPPPPPPx...............", ".......xPPPPPPPPPPPx..............", "......xPPuKPPPPuKPPPx.............", "......xPPPPPPPPPPPPPPx............", ".....xPPPPPPPPPPPPPPPx............", ".....xPWPPPPPPWPPPPPPx............", ".....xPWKKKKKKWPPPPPx.............", "......xPPPPPPPPPPPPx..............", ".......xxPPPPPPPPxx...............", "......vvvvvvvvvvvvvvv.............", ".vv..viiivvvvvvvvvvvvv............", "vvKvPvvvvvvvvvvvvvvvvvP...........", "vvyyyyPPDDDDDDDDDDDDPPPP..........", "vKvv.PPPDDDDDDDDDDDDDPPPP.........", ".vv...DDDDDDDDDDDDDDD.PPP.........", "......DDDDDDDDDDDDDDD..PPP........", "......LLLLLLLMLLLLLLL..PPP........", "......xxxxxxxxxxxxxxx...PP........", ".....xxxxxx.....xxxxxx............", "....PPPPP.......PPPPP.............", "...PPPPP.........PPPPP............", "...PPPPP.........PPPPP............", "..nnnnnn........nnnnnn............", "..nnnnnn........nnnnnnn..........."]], "skel": [["..........................", "........WWWWWWW...........", ".......WWWWWWWWW..........", "......WWWWWWWWWWW.........", "......WKKWWWKKWWW.........", "......WKrWWWKrWWW.........", "......WWWWWKWWWWW.........", "....W..WWWWWWWWW..........", "....M..WKWKWKWKW..........", "....M...WWWWWWW...........", "....M.....WWW.............", "....M..WWWWWWWWW..........", "....M.W.WWWWWWW.W.........", "....M.W.WW.W.WW.W.........", "....M.W.WWWWWWW.W.........", "....M.W..WW.WW..W.........", "....M.W.WWWWWWW.W.........", "....MWW....W....W.........", "...yyy..WWWWWWW...........", "........WW...WW...........", "........W.....W...........", "........W.....W...........", "........W.....W...........", ".......WW.....WW..........", "......WWW.....WWW........."], ["..........................", "........WWWWWWW...........", ".......WWWWWWWWW..........", "......WWWWWWWWWWW.........", "......WKKWWWKKWWW.........", "......WKrWWWKrWWW.........", "......WWWWWKWWWWW.........", ".......WWWWWWWWW..........", ".......WKWKWKWKW..........", "........WWWWWWW...........", "..........WWW.............", ".......WWWWWWWWW..........", "......y.WWWWWWW.W.........", "WMMMMMyWWW.W.WW.W.........", "......y.WWWWWWW.W.........", ".........WW.WW..W.........", "........WWWWWWW.W.........", "...........W....W.........", "........WWWWWWW...........", ".......WW.....WW..........", "......W.......W...........", "......W.......W...........", ".....W.........W..........", "....WW.........WW.........", "...WWW.........WWW........"]], "golem": [["..................................", "..........TTTTTTTTT...............", ".........TMMMMMMMMMT..............", "........TMwwMMMMMMMMT.............", "........TMcKMMMcKMMMT.............", "........TMMMMMMMMMMMT.............", ".........TMMTTTTMMMT..............", "...TTT....TTTTTTTT......TTT.......", "..TMMMTTTTTTTTTTTTTTTTTTMMMT......", ".TMMMMMMMMMMMMMMMMMMMMMMMMMMT.....", ".TMMGMMMMMMMTMMMMMMMMMMMGGMMT.....", ".TMGGMMMMMMMTMMMMMMMMMMMMGMMT.....", ".TMMMTMMMMMTcTMMMMMMMMMTTMMMT.....", ".TMMMTMMMMMMTMMMMMMMMMMT.TMMMT....", ".TMMMT.TMMMMMMMMMMMMMMT..TMMMT....", ".TTTTT.TTTTTTTTTTTTTTTT..TTTTT....", ".TMMMMT.TMMMMMMMMMMMMT..TMMMMT....", ".TMMMMT.TMMMMTMMMMMMMT..TMMMMT....", "..TTTT..TMMMT..TMMMMT....TTTT.....", "........TMMMT..TMMMMT.............", ".......TMMMMT..TMMMMMT............", ".......TMMMMT..TMMMMMT............", ".......TTTTTT..TTTTTTT............"], ["..................................", "..........TTTTTTTTT...............", ".........TMMMMMMMMMT..............", "........TMwwMMMMMMMMT.............", "........TMcKMMMcKMMMT.............", "........TMMMMMMMMMMMT.............", ".........TMMTTTTMMMT..............", "..........TTTTTTTT......TTT.......", "....TTTTTTTTTTTTTTTTTTTTMMMT......", "TMMMMM..MMMMMMMMMMMMMMMMMMMMT.....", "TMMMMM..MMMMTMMMMMMMMMMMGGMMT.....", "TMMMMM..MMMMTMMMMMMMMMMMMGMMT.....", "TTTTTT..MMMTcTMMMMMMMMMTTMMMT.....", "........MMMMTMMMMMMMMMMT.TMMMT....", "........MMMMMMMMMMMMMMT..TMMMT....", "........TTTTTTTTTTTTTTT..TTTTT....", "........TMMMMMMMMMMMMT..TMMMMT....", "........TMMMMTMMMMMMMT..TMMMMT....", "........TMMMT..TMMMMT....TTTT.....", "........TMMMT..TMMMMT.............", ".......TMMMMT..TMMMMMT............", ".......TMMMMT..TMMMMMT............", ".......TTTTTT..TTTTTTT............"]], "dragon": [["................................................", "..........................DD....................", ".........................DLLD.......DD..........", "........................DLLLLD....DDLLD.........", ".......................DLLLLLLD.DDLLLLD.........", "......................DLLLLLLLLDLLLLLLD.........", ".....................DLLDLLLLLLLLLLLLD..........", "....................DLLD.DLLLLLLLLLLD...........", "...................DLD....DLLLLLLLLD............", "..r.r.............DD.......DLLLLLLD.............", "..DDDD.....................DDLLLDD..............", ".DDDDDD...................DDDDDDDDDD............", "DrDDDDDDD...............DDDDDDDDDDDDDD..........", "DDDDDDDDDDD...........DDDDDDDDDDDDDDDDDD........", "WDWDDDDDDDDDDD.....DDDDDDDDDDDDDDDDDDDDDD.......", ".KKKK.DDDDDDDDDDDDDDDDPPPPPPDDDDDDDDDDDDDDD.....", ".WDWDDDDDDDDDDDDDDDDPPPPPPPPPPDDDDDDDDDDDDDDD...", "..DDDDDD...DDDDDDDDPPPPPPPPPPPPDDDDDDDDDDDDDDDD.", "............DDDDDDDPPPPPPPPPPPPDDDDD.......DDDD.", "..............DDDDDDPPPPPPPPPPDDDDDD.........DD.", "...............DDDDDDDDDDDDDDDDDDDD..........D..", "................DDDD.DDDDDDDDD.DDDD.............", "................DDD....DDDD.....DDD.............", "...............DDD.....DDD.....DDD..............", "..............WDW.....WDW.....WDW...............", "................................................", "................................................", "................................................"], ["................................................", "................................................", "................................................", "................................................", "................................................", "................................................", "..................DDDDDD..........DDDDD.........", ".................DLLLLLLDDD....DDDLLLLLD........", "................DLLLLLLLLLLDDDDLLLLLLLLD........", "..r.r.............DDLLLLLLLLLLLLLLLLLDD.........", "..DDDD................DDLLLLLLLLLLDD............", ".DDDDDD...................DDDDDDDDDD............", "DrDDDDDDD...............DDDDDDDDDDDDDD..........", "DDDDDDDDDDD...........DDDDDDDDDDDDDDDDDD........", "WDWDDDDDDDDDDD.....DDDDDDDDDDDDDDDDDDDDDD.......", "rrrKK.DDDDDDDDDDDDDDDDPPPPPPDDDDDDDDDDDDDDD.....", ".WDWDDDDDDDDDDDDDDDDPPPPPPPPPPDDDDDDDDDDDDDDD...", "..DDDDDD...DDDDDDDDPPPPPPPPPPPPDDDDDDDDDDDDDDDD.", "............DDDDDDDPPPPPPPPPPPPDDDDD.......DDDD.", "..............DDDDDDPPPPPPPPPPDDDDDD.........DD.", "...............DDDDDDDDDDDDDDDDDDDD..........D..", "................DDDD.DDDDDDDDD.DDDD.............", "................DDD....DDDD.....DDD.............", "...............DDD.....DDD.....DDD..............", "..............WDW.....WDW.....WDW...............", "................................................", "................................................", "................................................"]]};
const handSpr = (rows, up = 1) => { const c = hi(makeSprite(rows, PAL2), { up: 1 }); return up === 1 ? c : Object.assign(hi(makeSprite(rows, PAL2), { up: 2 }), { abs: true }); };
for (const k in H32) UNIT_SPR[k] = H32[k].map(r => handSpr(r));
for (const k in F32) {
  const big = k === 'troll' || k === 'dragon';
  ENEMY_SPR[k] = F32[k].map(r => handSpr(r, big ? 2 : 1));
  ENEMY_SMALL[k] = F32[k].map(r => handSpr(r));
}
// 용은 도형으로 그린 그림을 1칸=1칸으로 (손그림과 같은 도트 크기)
ENEMY_SPR.dragon = [0, 1].map(f => { const c = makeFoe('dragon', f, 1); c.hd = false; c.abs = true; return c; });
ENEMY_SMALL.dragon = [0, 1].map(f => { const c = makeFoe('dragon', f, 0.5); c.hd = false; return c; });
const HD2 = {"H":{"farmer":{"p":["1a1c2c","b1c6d3","7d95a4","677b87","a2bbca","94b0c2","f4f4f4","ffdb9b","e0b688","ffcd75","986e40","b79354","b28f51","523236","7f2c3b","c67483","613b40","503135","ba8871","aa8871","734129","634029","703f28","884d31","a05b3a","40291c","715546","5a3a28","d8ae63","ac5a3e","cb6a49","ef7d57","ffd488","6fcb8f","718ad8","288348","38b764","3b5dc9","53c179","185c35","2f9b55","278046","ac7e22","2a4290","865f65","73464c","1d264f","1e2b66","465283","29366f","222d5e","2a3d8f","1c254d","1d2a64","716158","291911","9a797e"],"f":[[50,46,"#################################$$##$$###########################################$%%$$%%$##########################################$&'$$&'$##########################################$()**&'$##########################$$$$$$$$$$######$&)**&'$########################$$++,++,++,+$$####$'&))&'$#######################$,+-./-./-./-,+$####$')&'$########################$/-./-./-./-./0$$####$11$###################$$$$$$+2222222222222233$$$$$45$##################$676676898898898898898896676645$##################$98:98;98<98<98<98<98<98<98:945$###################$$$$$:==<///////////////$$$$45$########################$>?/---------====@0$##$45$########################$>8----------//$*@0$##$45$########################$8/------------$$@0$##$45$########################$/-------------$$@0$##$45$#########################$@------------$$@0$##$45$#########################$0--------------@0$##$45$##########################$@-------------@0$##$45$##########################$0-AA----------@0$##$45$###########################$@BC---------@0$###$45$###########################$0//---------00$###$45$############################$$@-------@0$$####$45$#############################$0-------@0$#####$45$############################$$$D-----@0$$$####$45$##########################$$EFFGGGGGGGGFFE$$##$45$#########################$EEHIIHHHHHHHHIIHEE$#$45$#########################$JHHIIHHKHHHHHIIHLM$#$45$########################$EHHHIIHHGHHHHHIIHHLE$$45$########################$JHHHIIHHHHHHHHIIHHHH++45$########################$LHHHIIHHKHHHHHIIHHHL0045$########################$/LHHNIHH//HHHHINHHLM$$45$#########################$/HHOIHH--HHHHIOHLM$#$45$##########################$JHIIHHGGKHHHIIHLM$#$45$##########################$JHIIHHHHGHHHIILM$##$45$##########################$1111111111111111$##$45$##########################$PQQQQQQQQQQQQQ45$##$45$##########################$RRRRRRRSRRRRRRRR$##$45$##########################$TUUUUUVWXVUUUUVX$##$45$##########################$TUUUUUXY$XUUUUVX$##$45$##########################$T88UVX$Y$$TUUUVX$##$45$##########################$T<<UVX$Y$$TUUUVX$##$45$#########################$$TRRUVX$Y$$VUUUVX$$#$45$########################$ZZ111111$$#$1[[111]]$$45$########################$1155555$####$1155555$$55$#########################$$$$$$$######$$$$$$$##$$#############"],[50,46,"#####################################$$$$$$###########################################$%%%%%%$##########################################$''))''$###########################################$$11$$#######################$$$$$$$$$$############$45$######################$$++,++,++,+$$##########$45$#####################$,+-./-./-./-,+$#########$45$#####################$/-./-./-./-./0$$########$45$###############$$$$$$+2222222222222233$$$$$###$45$##############$6766768988988988988988966766$##$45$##############$98:98;98<98<98<98<98<98<98:9$##$45$###############$$$$$:==<///////////////$$$$###$45$####################$>?/---------====@0$######$45$####################$>8----------//$*@0$######$45$####################$8/------------$$@0$######$45$####################$/-------------$$@0$######$45$#####################$@------------$$@0$######$45$#####################$0--------------@0$######$45$######################$@-------------@0$######$45$######################$0-AA----------@0$######$45$#######################$@BC---------@0$#######$45$#######################$0//---------00$#######$45$########################$$@-------@0$$########$45$#########################$0-------@0$#########$45$########################$$$D-----@0$$$########$45$######################$$EFFGGGGGGGGFFE$$######$45$#####################$EEHIIHHHHHHHHIIHEE$#####$45$#####################$JHHIIHHKHHHHHIIHLM$#####$45$####################$EHHHIIHHGHHHHHIIHHLE$$$$$$45$####################$JHHHIIHHHHHHHHIIHHHH++++++45$####################$LHHHIIHHKHHHHHIIHHHL00000045$####################$/LHHNIHH//HHHHINHHLM$$$$$$45$#####################$/HHOIHH--HHHHIOHLM$#####$45$######################$JHIIHHGGKHHHIIHLM$#####$45$######################$JHIIHHHHGHHHIILM$######$45$######################$1111111111111111$######$45$######################$PQQQQQQQQQQQQQ45$######$45$######################$RRRRRRRSRRRRRRRR$######$45$######################$TUUUUUVWXVUUUUVX$######$45$######################$TUUUUUXY$XUUUUVX$######$45$######################$T88UVX$Y$$TUUUVX$######$55$######################$T<<UVX$Y$$TUUUVX$#######$$######################$$TRRUVX$Y$$VUUUVX$$#############################$ZZ111111$$#$1[[111]]$############################$1155555$####$1155555$#############################$$$$$$$######$$$$$$$#################"]]},"spear":{"p":["1a1c2c","f4f4f4","7d95a4","677b87","b1c6d3","94b0c2","a2bbca","523236","613b40","503135","b79354","ffdb9b","ffcd75","40291c","d8ae63","b28f51","4c576d","6a7a98","ac5a3e","cb6a49","ef7d57","ffd488","6a7e8b","634029","734129","76bef8","ba8871","959ea8","8a5a3a","a05b3a","41a6f6","884d31","703f28","ad7155","2e77b1","ac7e22","865f65","73464c","1d264f","1e2b66","465283","29366f","222d5e","2a3d8f","1c254d","1d2a64","9a797e"],"f":[[50,46,"#####################################$$###############################################$%%$##############################################$%%$##############################################$&'$############################$$$$$$###########$()&($#########################$$(((((($$########$(&))&($#######################$(())))))(($#######$''))''$######################$$*%%)))))&'$$#######$$++$$######################$(()%%)))))))(($#######$,-$#######################$*)))))))))))&'$#######$,-$######################$()))))))))))))&($######$,-$######################$*))............./$#####$,-$######################$*).00000000011112/$####$,-$######################$*)0000000000..$%23$####$,-$######################$&44444444444445544$####$,-$######################$..............$%..$####$,-$#######################$2000000000000$$23$####$,-$#######################$30000000000000023$####$,-$########################$2000000000000023$####$,-$########################$3066000000000023$####$,-$#########################$27800000000023$#####$,-$#########################$3..00000000033$#####$,-$##########################$$2000000023$$######$,-$###########################$3000000023$#######$,-$#########################$$$$90000023$$$######$,-$########################$((((::::;<<<==>$$####$<<$#######################$>)??)))))@AAABBA>>$###$CD$#######################$E<<FFFFFF@AAA<<ACD$###$CD$######################$>AAABBBBBB@AAAAAAAC>$$$$CD$######################$EAAA<<<<<<@AAAAAAAAA////CD$######################$CAAAAAAAAA@AAAAAAAAC3333CD$######################$.CAAAAAAGA@AGAAAAACD$$$$CD$#######################$.AAAAAA<A@A<AAAACD$###$CD$########################$EAAAAAAA@AAAAAACD$###$CD$########################$EAAAAAAA@AAAAACD$####$CD$########################$++++++++++++++++$####$++$########################$HIIIIIIIIIIIII,-$####$,-$########################$JJJJJJJKJJJJJJJJ$####$,-$########################$LMMMMMNOPNMMMMNP$####$,-$########################$LMMMMMPQ$PMMMMNP$####$,-$########################$LMMMNP$Q$$LMMMNP$####$,-$########################$LMMMNP$Q$$LMMMNP$####$,-$#######################$$LMMMNP$Q$$NMMMNP$$###$,-$######################$RR++++++$$#$++++++RR$##$,-$######################$-------$####$-------$##$--$#######################$$$$$$$######$$$$$$$####$$###########"],[50,46,"##########################################################################################################################################################################################################################$$$$$$##########################################$$(((((($$#######################################$(())))))(($#####################################$$*%%)))))&'$$###################################$(()%%)))))))(($##################################$*)))))))))))&'$#################################$()))))))))))))&($################################$*))............./$###############################$*).00000000011112/$##############################$*)0000000000..$%23$##############################$&44444444444445544$##############################$..............$%..$###############################$2000000000000$$23$###############################$30000000000000023$################################$2000000000000023$################################$3066000000000023$#################################$27800000000023$##################################$3..00000000033$###################################$$2000000023$$#####################################$3000000023$####################################$$$$90000023$$$##################################$((((::::;<<<==>$$###############################$>)??)))))@AAABBA>>$############$$################$E<<FFFFFF@AAA<<ACD$###########$(($##############$>AAABBBBBB@AAAAAAAC>$$$$$$$$$$$$&'$$#############$EAAA<<<<<<@AAAAAAAAA////>>>>>>>>))%%$############$CAAAAAAAAA@AAAAAAAAC3333DDDDDDDD))%%$############$.CAAAAAAGA@AGAAAAACD$$$$$$$$$$$$&'$$##############$.AAAAAA<A@A<AAAACD$###########$''$################$EAAAAAAA@AAAAAACD$############$$#################$EAAAAAAA@AAAAACD$################################$++++++++++++++++$################################$HIIIIIIIIIIIII,-$################################$JJJJJJJKJJJJJJJJ$################################$LMMMMMNOPNMMMMNP$################################$LMMMMMPQ$PMMMMNP$################################$LMMMNP$Q$$LMMMNP$################################$LMMMNP$Q$$LMMMNP$###############################$$LMMMNP$Q$$NMMMNP$$#############################$RR++++++$$#$++++++RR$############################$-------$####$-------$#############################$$$$$$$######$$$$$$$#################"]]},"archer":{"p":["1a1c2c","5d8b71","1f5e3a","1a4f31","3e7455","288348","6fcb8f","38b764","154128","164329","b79354","ffdb9b","ffcd75","40291c","d8ae63","f4f4f4","b28f51","9a797e","865f65","613b40","ac5a3e","73464c","cb6a49","ef7d57","503135","ffd488","aa8871","523236","8a5a3a","ac7e22","2f9b55","53c179","185c35","278046","634029","1d264f","1e2b66","465283","29366f","222d5e","2a3d8f","1c254d","1d2a64","b1c6d3","677b87","754c31"],"f":[[50,46,"########################################################################################################################################################################################################################$$$$$$##########################################$$%%%%%%$########################################$%%&&&&&'%$$$####################################$$(&)))))))**%$$#################################$%%))+++++++++)%%$################################$(&++++++++++++',$###############################$%&)++++++++++++)'%$##############################$(&----............/$#############################$(&&&&.0000000011112/$############################$(&)).000000000..$324$############################$'&-+000000000000$$24$############################$,&&-000000000000$$24$#############################$''&000000000000$$24$###$$########################$,,'0000000000000024$##$55$########################$$,2000000000000024$##$675$#########################$4088000000000024$##$3975$#########################$2:;00000000024$###$33<75$########################$4..00000000044$###$33$<75$########################$$2000000024$$####$33$$7<$#########################$4000000024$#####$33$$7<$########################$$$=0000024$$$####$33$$7<$#######################$>55????????555$###$33$$7<$######################$5@99999999999975$##$33$$7<$#####################$*)@)))))))))))997*$#$33$$7<$####################$*++@A++++++++++)99B*$$33$$7<$####################$C++@)+++D+++++++))++//33$$7<$####################$B++@++++)++++++++++B4433$$7<$####################$.B+@++++++++++++++BE$$33$$7<$#####################$.+@++++++++D++++BE$#$33$$7<$######################$C@++++++++)++++BE$#$33$$7<$######################$C@++++++++++++BE$##$33$$7<$######################$F@FFFFFAAFFFFFFF$##$33$$7<$######################$????????????????$##$33$57<$######################$GGGGGGGHGGGGGGGG$##$3357<$#######################$IJJJJJKLMKJJJJKM$##$397<$########################$IJJJJJMN$MJJJJKM$##$77<$#########################$IJJJKM$N$$IJJJKM$##$<<$##########################$IJJJKM$N$$IJJJKM$###$$##########################$$IJJJKM$N$$KJJJKM$$#############################$55??????$$#$??????55$############################$<<<<<<<$####$<<<<<<<$#############################$$$$$$$######$$$$$$$#################"],[50,46,"########################################################################################################################################################################################################################$$$$$$##########################################$$%%%%%%$########################################$%%&&&&&'%$$$####################################$$(&)))))))**%$$#################################$%%))+++++++++)%%$################################$(&++++++++++++',$###############################$%&)++++++++++++)'%$##############################$(&----............/$#############################$(&&&&.0000000011112/$############################$(&)).000000000..$324$############################$'&-+000000000000$$24$############################$,&&-000000000000$$24$#############################$''&000000000000$$24$#$$##########################$,,'0000000000000024$$55$##########################$$,2000000000000024$$<75$###########################$40880000000000023$$<75$###########################$2:;00000000022433$$<75$##########################$4..00000000044$33$#$<75$##########################$$2000000024$$333$##$7<$###########################$4000000024$333$###$7<$##########################$$$=0000024$$33$####$7<$#########################$>55????????5533$####$7<$########################$5@99999999999373$####$7<$#######################$*)@))))))88))3997*$###$7<$######################$*++@A+++++;;+33399B*$$$$7<$$$$$$$$###############$C++@)+++D+))33333333333333333333OO$##############$B++@++++)+++33333333333333333333PP$##############$.B+@++++++88+++3333E$$$$7<$$$$$$$$################$.+@++++++;;D+++33E$###$7<$########################$C@++++++)))+++33$####$7<$########################$C@++++++++++++333$###$7<$########################$F@FFFFFAAFFFFF@Q3$###$7<$########################$????????????????33$#$57<$########################$GGGGGGGHGGGGGGGG33$$57<$#########################$IJJJJJKLMKJJJJJK3$$57<$##########################$IJJJJJMN$MJJJJKM$$57<$###########################$IJJJKM$N$$IJJJKM$$<<$############################$IJJJKM$N$$IJJJKM$#$$############################$$IJJJKM$N$$KJJJKM$$#############################$55??????$$#$??????55$############################$<<<<<<<$####$<<<<<<<$#############################$$$$$$$######$$$$$$$#################"]]},"knight":{"p":["1a1c2c","9f5f6f","c67483","7f2c3b","b13e53","963446","bb596b","7b2b3a","571828","b1c6d3","6a7e8b","94b0c2","a2bbca","f4f4f4","7d95a4","677b87","959ea8","6a7a98","5a6781","4a556a","939fb4","4c576d","dde5ef","2a4290","718ad8","d0dcea","3b5dc9","324faa","b79354","29418c","ffcd75","ffdb9b","b28f51","d8ae63","523236","503135","d6e0ec","634029","ac7e22","9a797e","73464c"],"f":[[50,46,"###################$$$##############################################$%&&$############################################$&'()&$###########################################$*(()+$##########################################$&,,()+$$$######################################$$-......---$$###################################$--//////////--$##################################$011/////////23$$################################$-/11///////////--$###############################$0/11///////////23$###############################$0/11////////////2-$#####$$#######################$0///////////////23$####$11$######################$0/4//4//////////23$####$11$######################$0/.//.//////////23$####$11-$#####################$0///////////////23$####$112-$####################$0///$$$$$$$$$$$$$$$####$1123$####################$2///55555555555567$####$1123$####################$3///...$..$..$..$.$####$1123$#####################$22////$//$//$//$3$####$1123$#####################$33/////////////23$####$1123$######################$$22//////////23$#####$1123$#####################$88999999999999998$####$1123$######################$$$$..........$$$#####$1123$##########################$0//////23$#######$1123$#######################$$$$0/////23$$$$$$$##$1123$######################$:---///////;<<<<<<<$#$1123$#####################$-=/////////;>>>>>>>?<$$1123$#####################$0=/////////>>>1@@1>?A$$1123$####################$-/=/////////>>1BBBB1?A$$1123$$###################$099999999999>>BBBBBB>>CCBB@@CC$##################$2.4.........>>BBBBBB>>DDEBBEDD$##################$@2=/////////>>1BBBB1?A$$FFFF$$####################$@=/////////>>>1BB1>?A$#$GG$#######################$H/////////>>>>;;>>?A$##$$#######################$8999999999/>>>>>>>?A$#############################$IIIIJIIIIII>>>>>?AA$#############################$FFFFFFFFFFFF>>>?A$$##############################$.......9........$################################$0/////2532////23$################################$0/////37$3////23$################################$0///23$7$$0///23$################################$0///23$7$$0///23$###############################$$0///23$7$$2///23$$#############################$KKFFFFFF$$#$FFFFFFKK$############################$GGGGGGG$####$GGGGGGG$#############################$$$$$$$######$$$$$$$#################"],[50,46,"###################$$$##############################################$%&&$############################################$&'()&$###########################################$*(()+$##########################################$&,,()+$$$######################################$$-......---$$###################################$--//////////--$##################################$011/////////23$$################################$-/11///////////--$###############################$0/11///////////23$###############################$0/11////////////2-$##############################$0///////////////23$##############################$0/4//4//////////23$##############################$0/.//.//////////23$##############################$0///////////////23$##############################$0///$$$$$$$$$$$$$$$##############################$2///55555555555567$##############################$3///...$..$..$..$.$###############################$22////$//$//$//$3$###############################$33/////////////23$################################$$22//////////23$####$$##########################$88999999999999998$##$CC$##########################$$$$..........$$$###$ED$$$$$$$$$$$####################$0//////23$####$KBB11111111111$################$$$$0/////23$$$$$$KLBB111111111111$##############$:---///////;<<<<<<LLBB222222222223$#############$-=/////////;>>>>>>>;LBB33333333333$##############$0=/////////>>>1@@1>>;ED$$$$$$$$$$$##############$-/=/////////>>1BBBB1>>ED$########################$099999999999>>BBBBBB>>@@$########################$2.4.........>>BBBBBB>?D$#########################$@2=/////////>>1BBBB1?A$###########################$@=/////////>>>1BB1>?A$############################$H/////////>>>>;;>>?A$###########################$8999999999/>>>>>>>?A$#############################$IIIIJIIIIII>>>>>?AA$#############################$FFFFFFFFFFFF>>>?A$$##############################$.......9........$################################$0/////2532////23$################################$0/////37$3////23$################################$0///23$7$$0///23$################################$0///23$7$$0///23$###############################$$0///23$7$$2///23$$#############################$KKFFFFFF$$#$FFFFFFKK$############################$GGGGGGG$####$GGGGGGG$#############################$$$$$$$######$$$$$$$#################"]]},"mage":{"p":["1a1c2c","8a638a","4f214f","411b41","734573","5d275d","ac7e22","73eff7","421c42","ba8871","f4f4f4","a05b3a","884d31","c981a9","823961","b55088","994473","523236","613b40","503135","b79354","ffcd75","40291c","5a3a28","d8ae63","b28f51","ffd488","ac5a3e","ef7d57","959ea8","b0bbc6","d0dcea","919aa3","ffdb9b","2b1231","583a5f","3d1a45","735a79","33163a","2a1230"],"f":[[50,46,"#####################$$###############################################$%%$#############################################$%&'$#############################################$(&'$############################################$%))&%$############$$#############################$(*)&'$###########$++$##########################$$%),))&%$#########$++++$########################$-%))))))*-$#######$++..++$####################$$$-/*)))))),0-$$$$$##$++..++$###################$11122222222222211111$##$++++$##################$$13******************41$$#$++$##################$%%,,,,,,,,,,,,,,,,,,,,,,%%$$55$##################$''''))))))))))))))))))''''$$67$###################$$$$..888888888888$.88$$$$#$67$######################$.99999999999::;;<=$####$67$######################$=9999999999988$.<=$####$67$#######################$<999999999999$$<=$####$67$#######################$=99999999999999<=$####$67$########################$>9999999999999<=$####$67$########################$>9??9999999999<=$####$67$########################$<9@@999999999<=$#####$67$########################$..A...A...A...$######$67$#########################$B...C...C...$#######$67$#########################$...C...C...D$#######$67$##########################$.C...C...D$$$######$67$########################$$%)...C...C,%%%$$####$67$#######################$%%))))C...),))))%%$###$67$#######################$())))),99)))))))&'$###$67$######################$%)))))))99))))))))&%$$$$67$######################$())))))),,))))))))))EEEE67$######################$&))))))))))))))))))&====67$######################$8&))))))))))))))))&'$$$$67$#######################$8F)))))F)))))F))&'$###$67$########################$G)))))H)))))H))&'$###$67$########################$G)))))H)))))H)&'$####$67$########################$G)))))H)))))H)&'$####$67$#######################$%H)))))H)))))H))&%$###$67$#######################$(H)))))H)))))H))&'$###$67$######################$%)H)))))H)))))H)))&%$##$67$######################$()H)))))H)))))H)))&'$##$67$#####################$%))H)))))H)))))H))))&I$#$67$#####################$())H)))))J&))))H)))))J%$$67$####################$%)))H))))&K'&)))H))))&K'$$67$####################$5555555555$$5555555555$$#$67$#####################$77777777$##$77777777$###$77$######################$$$$$$$$####$$$$$$$$#####$$###########"],[50,46,"#####################$$###############################################$%%$#############################################$%&'$#######$$####$$####$$########################$(&'$######$..$##$++$##$..$######################$%))&%$#####$..$#$++++$#$..$######################$(*)&'$######$$#$$+..+$$#$$#####################$$%),))&%$#######$++....++$######################$-%))))))*-$#####$++......++$##################$$$-/*)))))),0-$$$$$$++......++$#$$##############$11122222222222211111$$++....++$#$++$###########$$13******************41$$$+..+$$##$++$##########$%%,,,,,,,,,,,,,,,,,,,,,,%%$++++$####$$###########$''''))))))))))))))))))''''$$++$###################$$$$..888888888888$.88$$$$#$55$######################$.99999999999::;;<=$####$67$######################$=9999999999988$.<=$####$67$#######################$<999999999999$$<=$####$67$#######################$=99999999999999<=$####$67$########################$>9999999999999<=$####$67$########################$>9??9999999999<=$####$67$########################$<9@@999999999<=$#####$67$########################$..A...A...A...$######$67$#########################$B...C...C...$#######$67$#########################$...C...C...D$#######$67$##########################$.C...C...D$$$######$67$########################$$%)...C...C,%%%$$####$67$#######################$%%))))C...),))))%%$###$67$#######################$())))),99)))))))&'$###$67$######################$%)))))))99))))))))&%$$$$67$######################$())))))),,))))))))))EEEE67$######################$&))))))))))))))))))&====67$######################$8&))))))))))))))))&'$$$$67$#######################$8F)))))F)))))F))&'$###$67$########################$G)))))H)))))H))&'$###$67$########################$G)))))H)))))H)&'$####$67$########################$G)))))H)))))H)&'$####$67$#######################$%H)))))H)))))H))&%$###$67$#######################$(H)))))H)))))H))&'$###$67$######################$%)H)))))H)))))H)))&%$##$67$######################$()H)))))H)))))H)))&'$##$67$#####################$%))H)))))H)))))H))))&I$#$67$#####################$())H)))))J&))))H)))))J%$$67$####################$%)))H))))&K'&)))H))))&K'$$67$####################$5555555555$$5555555555$$#$67$#####################$77777777$##$77777777$###$77$######################$$$$$$$$####$$$$$$$$#####$$###########"]]}},"F":{"goblin":{"p":["1a1c2c","6fcb8f","38b764","bff498","53c179","2f9b55","278046","74a84e","8dcc5f","1e6336","a7f070","288348","78ac50","b79354","ffcd75","ffd488","164329","1f5e3a","f4f4f4","9a797e","734129","ba8871","a05b3a","7d95a4","677b87","ad7155","884d31","703f28","523236","503135","73464c","b28f51","613b40","b1c6d3","865f65"],"f":[[50,46,"##################################################################################################################################################################################################################################################################################################################################$$$$$$$$########################################$$%%%%%%%%$$####################################$$%%&&&&&&&&%%$$################################$$%%&&&&&&&&&&&&%%$$###############$$$###########$%%&&&&&&&&&&&&&&&&%%$#########$$$#$'''$#########$$(&&&&&&&&&&&&&&&&&)*$$#######$'''$$+,,'$$$#####$%%&&&-&&&&&&&&&&&&&&&&%%$###$$$',,+$#$++.%%'$###$$(&&&&/&&&-&&&&&&&&&&&&)*$$#$'%%.++$###$$,)&/'$$$%%&&&&&&&&&/&&&-&&&&&&&&&&%%$'/&)+$$#####$+0&&/%%%&&&00&&&&&&&&&&/&&&-&&&&&&&&%/&&0+$#######$$0)&&&&&&&..&&&&&&&&&&&&&&/&&&-&&&&&&)0$$#########$+0)))))&1$$&&&&&&&1$&&&&&&&&&/&&&&&)0+$###########$$0****12$$&&&&&&12$$&&&&&&&&&&&&&)0$$##############$$$$$32$$&&&&&&22$$&&&&&&&&&&&&)*$###################$$32$&&&&&&&/2$&&&&&&&&&&&&&)*$##################$%%//&&&&44&&&/&&&&&&&&&&&&&&)*$##################$*))&&&&&55&&&&&&&&&&&&&&&&&)*$####################$**&$$66$$66$$&&&&&&&&&&&&&**$#####################$$)$$66$$66$$&&&&&&&&&&&)*$$#######################$**))&&&&&&&&&&&&&&))))**$#########################$$**)&&&&&&&&&-&&)****$$############################$$*&&&&&&&&&/&)*$$$$################################$(&&&&&&&&&)*$$$#################################$7888888888888997$####################$$#########$78::::::::::::::87$##################$66$######$$%8::::::::::::::::8%$$################$66$#####$%%&::::::::::::::::::&%%$###############$;<$####$$(&)::::::::::::::::::))*$$##############$;<$###$%%))*::::::::::::::::::*))%%$#############$;<$##$$(&**$=:::::::::::::::>?$**)*$#############$;<$$$%%)*$$$>:::::::::::::::>?$$$))%$############$@@%%%))**$#$@@@@@@@@11@@@@@@@@$#$*)*$#############$A*****$$###$ABBBBBBCCAABBBBDA$##$**$##############$$$$$$######$888888$$$$888888$###$$###########################$=:::>?$##$=:::>?$################################$//////$##$//////$###############################$$(&&&)*$#$$(&&&)*$##############################$$$$$$$$$$$$$$$$$$$$##############################$$$$$$$$$#$$$$$$$$$################################$$$$$$$###$$$$$$$################"],[50,46,"##################################################################################################################################################################################################################################################################################################################################$$$$$$$$########################################$$%%%%%%%%$$####################################$$%%&&&&&&&&%%$$################################$$%%&&&&&&&&&&&&%%$$###############$$$###########$%%&&&&&&&&&&&&&&&&%%$#########$$$#$'''$#########$$(&&&&&&&&&&&&&&&&&)*$$#######$'''$$+,,'$$$#####$%%&&&-&&&&&&&&&&&&&&&&%%$###$$$',,+$#$++.%%'$###$$(&&&&/&&&-&&&&&&&&&&&&)*$$#$'%%.++$###$$,)&/'$$$%%&&&&&&&&&/&&&-&&&&&&&&&&%%$'/&)+$$#####$+0&&/%%%&&&00&&&&&&&&&&/&&&-&&&&&&&&%/&&0+$#######$$0)&&&&&&&..&&&&&&&&&&&&&&/&&&-&&&&&&)0$$#########$+0)))))&1$$&&&&&&&1$&&&&&&&&&/&&&&&)0+$###########$$0****12$$&&&&&&12$$&&&&&&&&&&&&&)0$$##############$$$$$32$$&&&&&&22$$&&&&&&&&&&&&)*$###################$$32$&&&&&&&/2$&&&&&&&&&&&&&)*$##################$%%//&&&&44&&&/&&&&&&&&&&&&&&)*$##################$*))&&&&&55&&&&&&&&&&&&&&&&&)*$####################$**&$$66$$66$$&&&&&&&&&&&&&**$#####################$$)$$66$$66$$&&&&&&&&&&&)*$$#######################$**))&&&&&&&&&&&&&&))))**$#########################$$**)&&&&&&&&&-&&)****$$############################$$*&&&&&&&&&/&)*$$$$################################$(&&&&&&&&&)*$$$#################################$7888888888888997$################$$$$$$$$$$$$$$$$78::::::::::::::87$##############$66EEEEEE77%%%%%%8::::::::::::::::8%$$############$66<<<<<<AA*))&&&::::::::::::::::::&%%$############$$$$$$$$$$$**)))::::::::::::::::::))*$$######################$$***::::::::::::::::::*))%%$#######################$$$=:::::::::::::::>?$**)*$#########################$=:::::::::::::::>?$$$))%$########################$@@@@@@@@11@@@@@@@@$#$*)*$########################$FBBBBDAACCAADBBBDA$##$**$########################$888888$$$$$$888888$###$$#########################$=::>?$######$?::>?$#############################$%////$########$////%$##########################$$%&&&)*$########$)&&&)%$$#######################$$$$$$$$$$########$$$$$$$$$$######################$$$$$$$$$##########$$$$$$$$$#######################$$$$$$$############$$$$$$$###########"]]},"shaman":{"p":["1a1c2c","f4f4f4","f3a186","c67483","cb6a49","963446","7b2b3a","a7573c","7f2c3b","ef7d57","b13e53","288348","6fcb8f","38b764","613b40","503135","bff498","53c179","2f9b55","278046","74a84e","8dcc5f","1e6336","a7f070","78ac50","73464c","865f65","b79354","ffcd75","ffd488","164329","1f5e3a","8a638a","823961","c981a9","b55088","582d4c","bf6898","994473","7e385f","421c42","411b41","73eff7"],"f":[[50,46,"##########################################################################################################$$$$#########$$##$$##$$##########################$%%%%$#######$&&$$''$$&&$########################$%%%%%%$######$((&$)*$&(+$########################$%%$$%%$######$,(-&..&-(,$#########################$%$$%$########$,--..--,*$#########################$%%%%$#########$////////0$$########################$%%$########$$011111111100$$######################$23$######$$0011111111111100$$###############$$$##$23$#####$00111111111111111100$#########$$$#$444$#$23$####$$51111111111111111167$$#######$444$$8994$$23$###$00111:111111111111111100$###$$$4998$#$88;0023$##$$51111/111:11111111111167$$#$400;88$###$$9<123$$$00111111111/111:111111111100$4/168$$#####$88<==000111<<1111111111/111:111111110/11<8$#######$$8==111111;;11111111111111/111:1111116<$$##########$>=66661?$$1111111?$111111111/111116<8$###########$>=7777?@$$111111?@$$11111111111116<$$############$23$$$$A@$$111111@@$$11111111111167$##############$23$#$$A@$1111111/@$111111111111167$##############$23$$00//1111BB111/1111111111111167$##############$23$$76611111CC1111111111111111167$###############$23$#$771$$%%$$%%$$111111111111177$###############$23$##$$6$$%%$$%%$$1111111111167$$################$23$###$776611111111111111666677$#################$23$####$$776111111111:1167777$$##################$23$######$$7111111111/167$$$$####################$23$########$511111111167$$$######################$23$#######$DEEEEEEEEEEEEFFD$#####################$23$$$####$DEGGGGGGGGGGGGGGED$####################$>=000$##$0EGGGGG??GGGGGGGGGE0$$##################$>=1160$$01GGGGGG@@GGGGGGGGGG100$#################$>=66610016GGGGGG@@GGGGHGGGGG667$$################$>=77761167GGGGGG@@GGGHEGGGGG76600$###############$23$$$7667$IGGGGGEEGGHEGGGGJK$7767$###############$23$##$77$$IGGGGGGHGGEGGGGGJK$$$660$##############$23$###$$#$IGGGGGHEGGGGGGGGJK$#$767$##############$23$#####$FGGGGGHEGGGGGGGGGJK$##$77$##############$23$#####$IGGGGGEGGGGGGGHGGJK$###$$###############$23$####$FGGGGGGGGGGGGGHEGGGJF$###################$23$####$IGGGGGGGGGGGGHEGGGGJK$###################$23$###$$IGGGGGGGGGGGGEGGGGGGJF$##################$23$##$DDLLLLLLLLLLLLLLLLLLLLLL$##################$33$##$MMMMMMMMMMMMMMMMMMMMMMM$####################$$####$$$$$$$$$$$$$$$$$$$$$$$##############"],[50,46,"#$$##$$##$$#######################################$NN$$NN$$NN$######################################$NN$$NN$$NN$#######$$##$$##$$######################$$$%%%%$$$#######$&&$$''$$&&$######################$%%%%%%$########$((&$)*$&(+$######################$%%NN%%$########$,(-&..&-(,$#######################$%NN%$##########$,--..--,*$#######################$%%%%$###########$////////0$$######################$%%$##########$$011111111100$$####################$23$########$$0011111111111100$$###############$$$$23$#######$00111111111111111100$#########$$$#$444423$######$$51111111111111111167$$#######$444$$899;23$#####$00111:111111111111111100$###$$$4998$#$889=24$###$$51111/111:11111111111167$$#$400;88$###$$8==94$$$00111111111/111:111111111100$4/168$$######$>=//000111<<1111111111/111:111111110/11<8$#######$>=11111111;;11111111111111/111:1111116<$$########$>=<666661?$$1111111?$111111111/111116<8$#########$>=8<7777?@$$111111?@$$11111111111116<$$##########$23$$$$$$A@$$111111@@$$11111111111167$############$23$###$$A@$1111111/@$111111111111167$############$23$##$00//1111BB111/1111111111111167$############$23$##$76611111CC1111111111111111167$#############$23$###$771$$%%$$%%$$111111111111177$#############$23$####$$6$$%%$$%%$$1111111111167$$##############$23$#####$776611111111111111666677$###############$23$######$$776111111111:1167777$$################$23$########$$7111111111/167$$$$##################$23$##########$511111111167$$$####################$23$#########$DEEEEEEEEEEEEFFD$###################$23$$$######$DEGGGGGGGGGGGGGGED$##################$>=000$$##$$0EGGGGG??GGGGGGGGGE0$$################$>=11100$$001GGGGGG@@GGGGGGGGGG100$###############$>=6666600116GGGGGG@@GGGGHGGGGG667$$##############$>=7777761167GGGGGG@@GGGHEGGGGG76600$#############$23$$$$$7667$IGGGGGEEGGHEGGGGJK$7767$#############$23$####$77$$IGGGGGGHGGEGGGGGJK$$$660$############$23$#####$$#$IGGGGGHEGGGGGGGGJK$#$767$############$23$#######$FGGGGGHEGGGGGGGGGJK$##$77$############$23$#######$IGGGGGEGGGGGGGHGGJK$###$$#############$23$######$FGGGGGGGGGGGGGHEGGGJF$#################$23$######$IGGGGGGGGGGGGHEGGGGJK$#################$23$#####$$IGGGGGGGGGGGGEGGGGGGJF$################$23$####$DDLLLLLLLLLLLLLLLLLLLLLL$################$33$####$MMMMMMMMMMMMMMMMMMMMMMM$##################$$######$$$$$$$$$$$$$$$$$$$$$$$##############"]]},"shield":{"p":["1a1c2c","b1c6d3","94b0c2","a2bbca","f4f4f4","7d95a4","677b87","bff498","74a84e","8dcc5f","a7f070","6fcb8f","38b764","2f9b55","288348","78ac50","1e6336","b79354","278046","ffcd75","ffd488","164329","1f5e3a","53c179","6a7e8b","566777","9a797e","734129","ba8871","73464c","a05b3a","3d4d60","566c86","884d31","703f28","523236","503135","b28f51","613b40","ad7155","865f65"],"f":[[50,46,"############################################################################################################################################################################################################################$$$$$$$$$$$$####################################$$%%%%%%%%%%%%$$#################################$%%&&&&&&&&&&&&%%$###############################$$'&&((&&&&&&&&&)*$$#############################$%%&&&((&&&&&&&&&&&%%$############################$'&&&&&&&&&&&&&&&&&)*$##############$$$##########$%&&&&&&&&&&&&&&&&&&&)%$########$$$#$+++$#########$$$$$$$$$$$$$$$$$$$$$$$$#######$+++$$,--+$$$######$$$$$$$$$$$$$$$$$$$$$$$$####$$$+--,$#$,,.//+$###$$/0000000000000000000001/$$#$+//.,,$###$$-102+$$$//000000000000000000000000//$+201,$$#####$,3002///0003300000000000000400000000/2003,$#######$$310000000..000000000000002000400000013$$#########$,31111105$$00000005$00000000020000013,$###########$$3666657$$00000057$$000000000000013$$##############$$$$$87$$00000077$$00000000000016$###################$$87$000000027$000000000000016$##################$//2200009900020000000000000016$##################$61000000::0000000000000000016$####################$600$$(($$(($$000000000000066$#################$$$$$;0$$(($$(($$0000000000016$$################$$%%%%%<000100000000000000111166$################$%%&&&&&&<<06100000000040016666$$#################$'((&&&&&&)<$60000000002016$$$$##################$%&((&&&&&&)*$$;00000000016$$$####################$'&((&&&&&=&&>>????????????@@>$###################$'&((&&&&&<&&A?BBBBBBBBBBBBBB?>$##################$'&((CCC&&&&&?BBBBBBBBBBBBBBBB?/$$################$'&((DDDC&&&&BBBBBBBBBBBBBBBBBB0//$###############$'&((DDDD&&&&BBBBBBBBBBBBBBBBBB116$$##############$'&((DDD<&&&&BBBBBBBBBBBBBBBBBB611//$#############$'&((<<<&&&&&BBBBBBBBBBBBBBBBEF$6616$#############$'&((&&&&&&&&BBBBBBBBBBBBBBBBEF$$$11/$############$'&((&&&&&&&&GGGGGGGG55GGGGGGGG$#$616$############$)&((&&&&&&&)HHAAAAAAIIHHAAAAJH$##$66$############$*&((&&&&&&)*$$??????$$$$??????$###$$##############$)((&&&&&)*$#$KBBBEF$##$KBBBEF$###################$**))))))**$#$222222$##$222222$####################$$******$$#$$;00016$#$$;00016$######################$$$$$$##$$$$$$$$$$$$$$$$$$$$##############################$$$$$$$$$#$$$$$$$$$################################$$$$$$$###$$$$$$$################"],[50,46,"############################################################################################################################################################################################################################$$$$$$$$$$$$####################################$$%%%%%%%%%%%%$$#################################$%%&&&&&&&&&&&&%%$###############################$$'&&((&&&&&&&&&)*$$#############################$%%&&&((&&&&&&&&&&&%%$############################$'&&&&&&&&&&&&&&&&&)*$##############$$$##########$%&&&&&&&&&&&&&&&&&&&)%$########$$$#$+++$#########$$$$$$$$$$$$$$$$$$$$$$$$#######$+++$$,--+$$$######$$$$$$$$$$$$$$$$$$$$$$$$####$$$+--,$#$,,.//+$###$$/0000000000000000000001/$$#$+//.,,$###$$-102+$$$//000000000000000000000000//$+201,$$#####$,3002///0003300000000000000400000000/2003,$#######$$310000000..000000000000002000400000013$$#########$,31111105$$00000005$00000000020000013,$###########$$3666657$$00000057$$000000000000013$$##############$$$$$87$$00000077$$00000000000016$###################$$87$000000027$000000000000016$##################$//2200009900020000000000000016$##################$61100000::0000000000000000016$####################$660$$(($$(($$000000000000066$###############$$$$$$$$1$$(($$(($$0000000000016$$##############$$%%%%%%$$661100000000000000111166$##############$%%&&&&&&%%$$66100000000040016666$$###############$'((&&&&&)*$#$$60000000002016$$$$################$%&((&&&&&&)%$##$;00000000016$$$##################$'&((&&&&&&)*$#$>????????????@@>$#################$'&((&&&&&&)*$$>?BBBBBBBBBBBBBB?>$################$'&((CCC&&&&&//?BBBBBBBBBBBBBBBB?/$$##############$'&((DDDC&&&&00BBBBBBBBBBBBBBBBBB0//$#############$'&((DDDD&&&&11BBBBBBBBBBBBBBBBBB116$$############$'&((DDD<&&&&66BBBBBBBBBBBBBBBBBB611//$###########$'&((<<<&&&)*$$KBBBBBBBBBBBBBBBEF$6616$###########$'&((&&&&&&)*$$KBBBBBBBBBBBBBBBEF$$$11/$##########$'&((&&=&&&)*$$GGGGGGGG55GGGGGGGG$#$616$##########$)&((&&<&&)*$#$LAAAAJHHIIHHJAAAJH$##$66$##########$*&((&&&&&)*$#$??????$$$$$$??????$###$$############$)((&&&&)*$##$KBBEF$######$FBBEF$#################$**))))))*$#$/2222$########$2222/$#################$$******$$$/00016$########$10001/$$#################$$$$$$$$$$$$$$$$########$$$$$$$$$$######################$$$$$$$$$##########$$$$$$$$$#######################$$$$$$$############$$$$$$$###########"]]},"bomber":{"p":["1a1c2c","ffdb9b","d8ae63","b28f51","f3a186","523236","ef7d57","613b40","503135","6c7286","f4f4f4","333c57","6fcb8f","38b764","2f9b55","53c179","278046","bff498","74a84e","8dcc5f","a7f070","288348","1e6336","78ac50","b79354","ffcd75","ffd488","164329","1f5e3a","9a797e","734129","ba8871","a05b3a","ad7155","884d31","703f28","73464c","865f65"],"f":[[50,56,"#######################$$###############################################$%%$##############################################$&'$#############################################$())$##########################################$$$(*+,$#########################################$$$$$$$$$$$####################################$$$$$$$$$$$$$$$##################################$$--..$$$$$$$$$$#################################$$$/...$$$$$$$$$$$################################$$$...$$$$$$$$$$$$################################$$$..$$$$$$$$$$$$$###############################$011$$$$$$$$$$$$120$#############################$0111$$$$$$$$$$$$1120$############################$312$$$$$$$$$$$$$$224$############################$31$$$$$$$$$$$$$$$$24$############################$24$$$$$$$$$$$$$$$$24$############################$24$$$$$$$$$$$$$$$024$############################$24$##$$$$$3111110124$############################$24$####$$011111111120$$##########################$24$##$$0011111111111100$$###############$$$######$24$#$00111111111111111100$#########$$$#$555$#####$24$#$31111111111111111124$$#######$555$$6775$$$##$24$$01111111111111111111100$###$$$5776$#$668005$#$310011111111111111111111124$$#$500866$###$$72195$0111111111:1111111111111111100$59126$$#####$6;119011111;;111911111111111111111110911;6$#######$$;211111118811111111111111111111111112;$$#########$6;222221<$$1111111<$111111:111111112;6$###########$$;4444<=$$111111<=$$111119111:1112;$$##############$$$$$>=$$111111==$$11111111191124$###################$$>=$11111119=$111111111111124$##################$00991111??11191111111111111124$##################$42211111@@1111111111111111124$####################$441$$..$$..$$111111111111144$#####################$$2$$..$$..$$1111111111124$$#######################$442211111111111111222244$#########################$$44211111111111124444$$############################$$41111111111124$$$$################################$311111111124$$$#################################$ABBBBBBBBBBBBCCA$###############################$ABDDDDDDDDDDDDDDBA$############################$$0BDDDDDDDDDDDDDDDDB0$$#########################$001DDDDDDDDDDDDDDDDDD100$########################$312DDDDDDDDDDDDDDDDDD224$$######################$0124DDDDDDDDDDDDDDDDDD42200$#####################$224$EDDDDDDDDDDDDDDDFG$4424$#####################$44$$FDDDDDDDDDDDDDDDFG$$$220$#####################$$#$))))))))<<))))))))$#$424$#########################$,HHHHHH'',,HHHH+,$##$44$##########################$BBBBBB$$$$BBBBBB$###$$###########################$EDDDFG$##$EDDDFG$################################$999999$##$999999$###############################$$311124$#$$311124$##############################$$$$$$$$$$$$$$$$$$$$##############################$$$$$$$$$#$$$$$$$$$################################$$$$$$$###$$$$$$$################"],[50,56,"#######################$$###############################################$%%$##############################################$&'$#############################################$())$##########################################$$$(*+,$#########################################$$$$$$$$$$$####################################$$$$$$$$$$$$$$$##################################$$--..$$$$$$$$$$#################################$$$/...$$$$$$$$$$$################################$$$...$$$$$$$$$$$$################################$$$..$$$$$$$$$$$$$################################$3111$$$$$$$$1124$################################$311$$$$$$$$$1124$################################$311$$$$$$$$$$124$################################$31$$$$$$$$$$$$24$################################$31$$$$$$$$$$$$24$################################$31$$$$$$$$$$$1120$###############################$24$$$$$$311111124$$##############################$24$##$$011111111100$$############################$24$#$0011111111111100$$###############$$$########$24$$0111111111111111100$#########$$$#$555$#######$31001111111111111111124$$#######$555$$6775$$$####$3111111111111111111111100$###$$$5776$#$668005$###$3111111111111111111111124$$#$500866$###$$72195$$$01111111:1111111111111111100$59126$$#####$6;119000111;;111911111111111111111110911;6$#######$$;211111118811111111111111111111111112;$$#########$6;222221<$$1111111<$111111:111111112;6$###########$$;4444<=$$111111<=$$111119111:1112;$$##############$$$$$>=$$111111==$$11111111191124$###################$$>=$11111119=$111111111111124$##################$00991111??11191111111111111124$##################$42211111@@1111111111111111124$####################$441$$..$$..$$111111111111144$#####################$$2$$..$$..$$1111111111124$$#######################$442211111111111111222244$#########################$$44211111111111124444$$############################$$41111111111124$$$$################################$311111111124$$$#################################$ABBBBBBBBBBBBCCA$#############################$$$ABDDDDDDDDDDDDDDBA$###########################$000BDDDDDDDDDDDDDDDDB0$$########################$0111DDDDDDDDDDDDDDDDDD100$#######################$4222DDDDDDDDDDDDDDDDDD224$$#######################$444DDDDDDDDDDDDDDDDDD42200$#######################$$$EDDDDDDDDDDDDDDDFG$4424$#########################$EDDDDDDDDDDDDDDDFG$$$220$########################$))))))))<<))))))))$#$424$########################$IHHHH+,,'',,+HHH+,$##$44$########################$BBBBBB$$$$$$BBBBBB$###$$#########################$EDDFG$######$GDDFG$#############################$09999$########$99990$##########################$$011124$########$211120$$#######################$$$$$$$$$$########$$$$$$$$$$######################$$$$$$$$$##########$$$$$$$$$#######################$$$$$$$############$$$$$$$###########"]]},"orc":{"p":["1a1c2c","5d8b71","1f5e3a","1a4f31","154128","3e7455","10331f","b1c6d3","164329","94b0c2","a2bbca","f4f4f4","7d95a4","677b87","7f2c3b","b13e53","523236","503135","613b40","9a797e","73464c","865f65","734129","a05b3a","ad7155","884d31","703f28","8595a7","3d4d60","6a7e8b","3c4b5d","566c86"],"f":[[54,54,"##############################################################################################################################################################################################################################################$$$$$$$$$$##########################################$$%%%%%%%%%%$$######################################$$%%&&&&&&&&&&%%$###################################$$%%&&&&&&&&&&&&'($$#################################$%%&&&&&&&&&&&&&&&&%%$###############################$$)&&&&&&&&&&&&&&&&&'($$##################$$$$#######$%%&&&&&&&&&&&*&&&&&&&&%%$################$++++$$####$$)&&&&&&&*&&&&,&&&&&&&&'($###############$+----++$##$%%&&&*&&&&,&&&&&&&&&&&&&&'%$##############$.-//-01$##$)&&&&,&&&&&&&&&&&&&&&&&*&'($##############$.-//--0+$$%&&&&&&&&&&&&&&&&&&&&&&&,&&'%$#############$.-//--01$$)&22$$&&&&&&&&22$$&&&&&&&&&'($#############$0-//-01$#$)&33$$&&&*&&&&33$$&&&&&&&&&&'%$############$1----01$#$)&,,&&&&&,&&&&,,&&&&&&&&&&&&'($#############$00-01$#$%&&&&&&&&&&&&&&&&&&&&&&*&&&&&'($#############$11004$#$)&&&&&&&&&&&&&&&&&*&&&&,&&&&&'($##############$$145$$%&&&&&&&&&&&&&&&&&&,&&&&&&&&&'($#################$65$$('//&&&&&&&&&&//&&&&&&&&&&&&&'($#################$65$#$(//&&&&&&&&&&//&&&&&&&&&&&&'($##################$65$##$//$$$$$$$$$$//&&&&&&*&&&&''($##################$65$###$/$$$$$$$$$$/&&&&&&&,&&&'(($###################$65$####$)&&&&&&&&&&&&&&&&&&&&'($$####################$65$####$)&&&&&&&&&&&&&&&&&&&'($$$####################$65$##$$74444444444444444444444777$###################$65$$$77888888888888888888888888867$##################$98%%78888::::::::::::::::::::::886%$$################$98&&888::;;;;;;;;;;;;;;;;;;;;;;::84%%$$##############$98&&668;;;;;;;;;;;;;;;;;;;;;;;;;;86'&%%$#############$98&&55:;;;;;;;;;;;;;;;;;;;;;;;;;;:54'&'%$############$98'($$<;;;;;;;;;;;;;;;;;;;;;;;;;=>$$(&'($############$98'($$<;;;;;;;;;;;;;;;;;;;;;;;;;=>$#$'&'%$###########$98'($$<;;;;;;;;;;;;;;;;;;;;;;;;;=>$#$(&'($###########$98'($$<;;;;;;;;;;;;;;;;;;;;;;;;;=>$$#$)&'%$##########$98&&??@@@@@@@@@@@@AA@@@@@@@@@@@@@@??$$)&'($##########$68&'BBCCCCCCCCCCCC--CCCCCCCCCCCCCCBB$$'&'($##########$56'($$4444444444444444444444444444$$#$(''($###########$5($#$9888888888655555568888888865$###$(($#############$$##$98888888865$$$$$$58888888865$####$$##################$9888888865$######$9888888865$########################$,,,,,,,,,,$######$,,,,,,,,,,$########################$)&&&&&&&'($######$)&&&&&&&'($########################$)&*&&&&&'($######$)&&&&&&*'($########################$)&,&&&&&'($######$)&*&&&&,'($########################$)&&&&&&&'($######$)&,&&&&&'($#######################$$)&&&&&&&'($#####$$)&&&&&&&'($######################$$$$$$$$$$$$$$####$$$$$$$$$$$$$$######################$$$$$$$$$$$$$#####$$$$$$$$$$$$$########################$$$$$$$$$$$#######$$$$$$$$$$$############################################################################################################################"],[54,54,"##############################################################################################################################################################################################################################################$$$$$$$$$$##########################################$$%%%%%%%%%%$$######################################$$%%&&&&&&&&&&%%$###################################$$%%&&&&&&&&&&&&'($$#################################$%%&&&&&&&&&&&&&&&&%%$###############################$$)&&&&&&&&&&&&&&&&&'($$#############################$%%&&&&&&&&&&&*&&&&&&&&%%$###########################$$)&&&&&&&*&&&&,&&&&&&&&'($##########################$%%&&&*&&&&,&&&&&&&&&&&&&&'%$#########################$)&&&&,&&&&&&&&&&&&&&&&&*&'($########################$%&&&&&&&&&&&&&&&&&&&&&&&,&&'%$#######################$)&22$$&&&&&&&&22$$&&&&&&&&&'($#######################$)&33$$&&&*&&&&33$$&&&&&&&&&&'%$######################$)&,,&&&&&,&&&&,,&&&&&&&&&&&&'($#####################$%&&&&&&&&&&&&&&&&&&&&&&*&&&&&'($#####################$)&&&&&&&&&&&&&&&&&*&&&&,&&&&&'($####################$%&&&&&&&&&&&&&&&&&&,&&&&&&&&&'($#####################$('//&&&&&&&&&&//&&&&&&&&&&&&&'($######################$(//&&&&&&&&&&//&&&&&&&&&&&&'($########################$//$$$$$$$$$$//&&&&&&*&&&&''($################$$$$#####$/$$$$$$$$$$/&&&&&&&,&&&'(($################$++++$$####$)&&&&&&&&&&&&&&&&&&&&'($$################$+----++$###$)&&&&&&&&&&&&&&&&&&&'($$$################$.-//-01$#$$74444444444444444444444777$###############$.-//--0+$77888888888888888888888888867$##############$.-//----7888:::::::::::::::::::::::886%$$############$0-//---48888;;;;;;;;;;;;;;;;;;;;;;;::84%%$$##########$1000-44866884444;;;;;;;;;;;;;;;;;;;;;86'&%%$##########$111488855888888;;;;;;;;;;;;;;;;;;;;;:54'&'%$##########$$$,,,,$$::::::;;;;;;;;;;;;;;;;;;;;=>$$(&'($############$)&'($$<;;;;;;;;;;;;;;;;;;;;;;;;;=>$#$'&'%$###########$)&'($$<;;;;;;;;;;;;;;;;;;;;;;;;;=>$#$(&'($###########$'&'($$<;;;;;;;;;;;;;;;;;;;;;;;;;=>$$#$)&'%$##########$(&&&??@@@@@@@@@@@@AA@@@@@@@@@@@@@@??$$)&'($###########$'&&BBCCCCCCCCCCCC--CCCCCCCCCCCCCCBB$$'&'($###########$('($$4444444444444444444444444444$$#$(''($############$(($788888886655555555556888888867$##$(($##############$$$9888888655$$$$$$$$$$58888888867$##$$################$788888865$$#########$$9888888855$###################$%,,,,,,,,$##########$%%,,,,,,,,$$###################$%&&&&&&&'($##########$('&&&&&&&'%$###################$)&&&&&*&'($###########$(&&&&&*&&'%$#################$%&&&&&&,'($#############$)&&&&,&&'($#################$)&&&&&&&'($#############$)&&&&&&'($################$$%&&&&&&&'($#############$$)&&&&&'($################$$$$$$$$$$$$$$############$$$$$$$$$$$$################$$$$$$$$$$$$$#############$$$$$$$$$$$##################$$$$$$$$$$$###############$$$$$$$$$############################################################################################################################"]]},"troll":{"p":["1a1c2c","f4f4f4","8a638a","5d275d","ba8871","4f214f","411b41","a05b3a","ad7155","884d31","703f28","734573","311735","73464c","421c42","734129","ac5a3e","ef7d57","523236","613b40","503135","ffdb9b","b79354","ffcd75","d8ae63","865f65","9a797e","242b3e","232a3c","333c57","4f576e","1b2133","6c7286","2b3349","8595a7","3d4d60","6a7e8b","3c4b5d","566c86","94b0c2"],"f":[[54,54,"#############################################################################################################################$$################$$#################################$%%$##############$%%$###############################$%%%$##$$$$$$$$$$##$%%$##############################$%%%$#$$&&&&&&&&&&$$$%%$##################$$$$########$%%$$$&&''''''''''&&$%%$#################$(((($$#######$$$&&'''''''''''')*$$$#################$(++++(($######$&&''''''''''''''''&&$#################$,+$$+-.$#####$$/''''''''''''''''')*$$################$,+$$++-($###$&&''''''''''''''''0'''&&$###############$,+11++-.$##$$/''''''''''''''0''2''')*$###############$,+11++-.$#$&&''''''''''''0''2''''''')&$##############$,+33++-.$#$/'''''''''''''2'''''''''')*$##############$-+++++-.$$&''''''''0''''''''''''''''')&$#############$.+++++-.$$/'44$$'''2''''44$$'''''''0')*$##############$--++-.$#$/'55$$''''''''55$$''''0''2'')&$#############$..-+-.$#$/'22''''''''''22''''''2''''')*$##############$$.-.$#$&'''''''''''''''''''''''''''')*$################$66$#$/))'''''''''''''''''''''''''')*$################$78$$&'**''''''''''''''''''''''''')*$#################$78$$)*$$/'''''''''%%''''''''''''')*$#################$78$$**$$/'''''''''%%'''''''''0'')*$##################$78$#$$#$$$$$$$$$$$%%''''''0''2'))*$##################$78$####$$$$$$$$$$$%''''0''2''')**$###################$78$####$/''''''''''''''2''''')*$$####################$78$####$/''''''''''''''''''')*$$$####################$78$###$9::::::::::::::::::::::999$###################$78$$$$9;;;;;;;;;;;;;;;;;;;;;;;;;<9$##################$=1&&>>66????????????????????????66&$$################$=1**8888@@@@AAAAAAAAAAAAAAAAAAAA?16&&$$##############$78$$$$$$$$$$BAACAAAAAAAAAAAAAAAAA17)'&&$#############$78$####$$$$$BAA?AAAAAAAAAAAAAAAAA?86)')&$############$=7&$##$DDDDDAAAAAAAAAAAAAAAACAAAE@$$*')*$############$=1)&$$DAAAAAAAAAAAAAAAACAAAA?AAAE@$#$)')&$###########$=1)*$$BAAAAAAAAAAAAAAAA?AAAAAAAAE@$#$*')*$###########$=1)*$$BAAAAAAAAAAAAAAAAAAAAAAAAAE@$$#$/')&$##########$=1''FFGGGGGGGGGGGGHHGGGGGGGGGGGGGGFF$$/')*$##########$71')IIJJJJJJJJJJJJKKJJJJJJJJJJJJJJII$$)')*$##########$87)*$$6666666666666666666666666666$$#$*))*$###########$8*$#$=111111111788888871111111178$###$**$#############$$##$=1111111178$$$$$$81111111178$####$$##################$=111111178$######$=111111178$########################$2222222222$######$2222222222$########################$/''''''')*$######$/''''''')*$########################$/''''''')*$######$/''''''')*$########################$/''''''')*$######$/''''''')*$########################$/''''''')*$######$/''''''')*$#######################$$/''''''')*$#####$$/''''''')*$######################$$$$$$$$$$$$$$####$$$$$$$$$$$$$$######################$$$$$$$$$$$$$#####$$$$$$$$$$$$$########################$$$$$$$$$$$#######$$$$$$$$$$$############################################################################################################################"],[54,54,"#############################################################################################################################$$################$$#################################$%%$##############$%%$###############################$%%%$##$$$$$$$$$$##$%%$##############################$%%%$#$$&&&&&&&&&&$$$%%$##############################$%%$$$&&''''''''''&&$%%$###############################$$$&&'''''''''''')*$$$################################$&&''''''''''''''''&&$###############################$$/''''''''''''''''')*$$#############################$&&''''''''''''''''0'''&&$###########################$$/''''''''''''''0''2''')*$##########################$&&''''''''''''0''2''''''')&$#########################$/'''''''''''''2'''''''''')*$########################$&''''''''0''''''''''''''''')&$#######################$/'44$$'''2''''44$$'''''''0')*$#######################$/'55$$''''''''55$$''''0''2'')&$######################$/'22''''''''''22''''''2''''')*$#####################$&'''''''''''''''''''''''''''')*$#####################$/))'''''''''''''''''''''''''')*$####################$&'**''''''''''''''''''''''''')*$#####################$)*$$/'''''''''%%''''''''''''')*$#################$$##$**$$/'''''''''%%'''''''''0'')*$################$$(($$#$$#$$$$$$$$$$$%%''''''0''2'))*$###############$((++(($###$$$$$$$$$$$%''''0''2''')**$################$,$$+-.$###$/''''''''''''''2''''')*$$################$(+$$++-($##$/''''''''''''''''''')*$$$################$,+11++-.$#$9::::::::::::::::::::::999$###############$,+11++-.$$9;;;;;;;;;;;;;;;;;;;;;;;;;<9$##############$,+33++++>>66????????????????????????66&$$############$-++++++611116A@@AAAAAAAAAAAAAAAAAAAA?16&&$$##########$.----661771176$$BAACAAAAAAAAAAAAAAAAA17)'&&$##########$...6811881178$$BAA?AAAAAAAAAAAAAAAAA?86)')&$##########$$$$$22$$????DDAAAAAAAAAAAAAAAACAAAE@$$*')*$##############$)*$$BAAAAAAAAAAAAAAAACAAAA?AAAE@$#$)')&$#############$)*$$BAAAAAAAAAAAAAAAA?AAAAAAAAE@$#$*')*$#############$)*$$BAAAAAAAAAAAAAAAAAAAAAAAAAE@$$#$/')&$############$/'FFGGGGGGGGGGGGHHGGGGGGGGGGGGGGFF$$/')*$############$/'IIJJJJJJJJJJJJKKJJJJJJJJJJJJJJII$$)')*$############$)*$$6666666666666666666666666666$$#$*))*$############$**$>1111111778888888888711111117>$##$**$##############$$$=111111788$$$$$$$$$$8111111117>$##$$################$>11111178$$#########$$=111111188$###################$&22222222$##########$&&22222222$$###################$&''''''')*$##########$*)''''''')&$###################$/''''''')*$###########$*'''''''')&$#################$&''''''')*$#############$/''''''')*$#################$/''''''')*$#############$/'''''')*$################$$&''''''')*$#############$$/''''')*$################$$$$$$$$$$$$$$############$$$$$$$$$$$$################$$$$$$$$$$$$$#############$$$$$$$$$$$##################$$$$$$$$$$$###############$$$$$$$$$############################################################################################################################"]]},"skel":{"p":["1a1c2c","f4f4f4","7d95a4","677b87","b1c6d3","94b0c2","a2bbca","9a797e","523236","613b40","503135"],"f":[[50,46,"##################################################################################################################################################################################################################################################################################################################################$$$$$$$$########################################$$%%%%%%%%$$#####################################$%%%%%%%%%%%%$###################################$$%%%%%%%%%%%%$$#################################$%%%%%%%%%%%%%%%%$################################$%%%%%%%%%%%%%%%%$###############################$%%%%%%%%%%%%%%%%%%$##############################$%%%$$%%%%%%$$%%%%%$##############################$%%$$$$%%%%$$$$%%%%$##############################$%%$$$$%%%%$$$$%%%%$##############################$%%%$$%%%%$%$$%%%%%$##############################$%%%%%%%%$$$%%%%%%%$###########################$$##$%%%%%%%$$%%%%%%%$###########################$%%$#$%%%%%%%%%%%%%%%%$###########################$%%$##$%%%%%%%%%%%%%%$############################$&'$##$%%$$%%$$%%$$%%$############################$&'$###$%$$%%$$%%$$%$#############################$&'$###$%%%%%%%%%%%%$#############################$&'$####$%%%%%%%%%%$##############################$&'$###$(%%%%))%%%%($#############################$&'$##$(%%%%%))%%%%%($############################$&'$#$%%%$$%%%%%%$$%%%$###########################$&'$$%%%$$$%%%%%%$$$%%%$##########################$&'$$%%$$%%%%%%%%%%$$%%$##########################$&'$$%%$$%%%%%%%%%%$$%%$##########################$&'$$%%$#$$%%%%%%$$#$%%$##########################$&'$%%%$#$$%%%%%%$$#$%%$##########################$*)%%%%$$%%%%%%%%%%$$%%$#########################$$*)%%%$#$%%%%%%%%%%$$%%$########################$++,,-.$###$$%%$$%%$$##$$#########################$.....$#####$%%$$%%$###############################$$$$$#####$%%'$$'%%$#######################################$%%'$##$'%%$######################################$%%$####$%%$######################################$%%$####$%%$######################################$%%$####$%%$#####################################$%%%$####$%%%$###################################$%%%%$####$%%%%$##################################$%%%$######$%%%$###################################$$$########$$$#################"],[50,46,"##################################################################################################################################################################################################################################################################################################################################$$$$$$$$########################################$$%%%%%%%%$$#####################################$%%%%%%%%%%%%$###################################$$%%%%%%%%%%%%$$#################################$%%%%%%%%%%%%%%%%$################################$%%%%%%%%%%%%%%%%$###############################$%%%%%%%%%%%%%%%%%%$##############################$%%%$$%%%%%%$$%%%%%$##############################$%%$$$$%%%%$$$$%%%%$##############################$%%$$$$%%%%$$$$%%%%$##############################$%%%$$%%%%$%$$%%%%%$##############################$%%%%%%%%$$$%%%%%%%$###############################$%%%%%%%$$%%%%%%%$################################$%%%%%%%%%%%%%%%%$#################################$%%%%%%%%%%%%%%$##################################$%%$$%%$$%%$$%%$###################################$%$$%%$$%%$$%$####################################$%%%%%%%%%%%%$#####################################$%%%%%%%%%%$#####################################$(%%%%))%%%%($################################$$#$(%%%%%))%%%%%($##############################$++$$%%$$%%%%%%$$%%%$################$$$$$$$$$$$$$$-.$%%%$$%%%%%%$$$%%%$##############$%%((((((((((((%%%%$$%%%%%%%%%%$$%%$##############$%%''''''''''''%%%%$$%%%%%%%%%%$$%%$###############$$$$$$$$$$$$$$-.$$##$$%%%%%%$$#$%%$############################$..$###$$%%%%%%$$#$%%$#############################$$###$%%%%%%%%%%$$%%$##################################$%%%%%%%%%%$$%%$###################################$%%%$$%%%$##$$##################################$$$$%%$$%%$$$$###################################$%%(($$##$$$(%%$#################################$%%%''$####$(%%%$################################$%%%$$$#####$%%%$#################################$%%$########$%%$##################################$%%$########$%%$#################################$%%%$########$%%%$###############################$%%%%$########$%%%%$##############################$%%%$##########$%%%$###############################$$$############$$$#################"]]},"wolf":{"p":["1a1c2c","8595a7","495b71","3c4b5d","6d8096","6a7e8b","566c86","94b0c2","677b87","7d95a4","7f2c3b","b13e53","566777","f4f4f4","3d4d60","a2bbca","b1c6d3"],"f":[[54,38,"###############################################################################################################################################################################################################################$$##$$###############################################$%%$$%%$#############################################$%&'$$&'$#############################################$())%%&)$############################################$%*++**),$############################################$(*++))+-%$$#########################################$%*)++++++)%%$#################$$$$$$$$##############$$(*++++++++&'$$##############$$%%%%%%%%$$###########$%%*)++++++++))%%$$$$$$$$$$$$$$%%********%%$$#########$(*$++++..+++++**%%%%%%%%%%%%%%**))))))))**%%$$######$%*$+++++//+++++))**************))++++++++))**%%$$####$))++++++))++++0++))))))))))))))+++++0++++++))*&%%$$##$-++++++++++++0)++++++++++++++++++++0)++++++++)'&&%%$#$$$111+++++++0)++++++++++++++++++++0)++++++++-,$''&'$##$$$1111+++++)+++++++0++++++++++0++)+++++++0+-,$$$&&%$#$$$1111++++++++++++0)+++++++++0)+++++++++0)+-,$#$'&'$##$$$11111+++++++++0)+++++++++0)+++++++++0)++-,$##$''$####$1111111+++++++)+++++++0++)+++++++0++)+++-2$###$$######$11111111++++++++++++0)+++++++++0)+++++22$#############$$111111111111+++++0)+++++++++0)++++++''$###############$$11111111111++++)++++++++++)+++++22$$#################$11111111111+++++++222222+++++++-''$###################$1111111111-++++22''''''22++++-2$$####################$3+++-,$$$$,++++&'$$$$$$''-++-,$#####################$4+++-,$####$--+2'$######$$2++-,$####################$$3++-2$#####$,,+&'$########$3+-,$###################$44++22$#######$$-)&%$#######$-++-4$##################$3---''$########$,,&'$#######$2-+-,$################$$4-,,2$$##########$$)&%$$######$2-+-4$##############$$$$$$$$##############$$$$$$######$$$$$$##############$$$$$##################$$$$$#######$$$$################$$$####################$$$#########$$########################################################################################################################"],[54,38,"###############################################################################################################################################################################################################################$$##$$###############################################$%%$$%%$#############################################$%&'$$&'$#############################################$())%%&)$############################################$%*++**),$############################################$(*++))+-%$$#########################################$%*)++++++)%%$#################$$$$$$$$##############$$(*++++++++&'$$##############$$%%%%%%%%$$###########$%%*)++++++++))%%$$$$$$$$$$$$$$%%********%%$$#########$(*$++++..+++++**%%%%%%%%%%%%%%**))))))))**%%$$######$%*$+++++//+++++))**************))++++++++))**%%$$$$$#$))++++++))++++0++))))))))))))))+++++0++++++))*&%%%%%$$-++++++++++++0)++++++++++++++++++++0)++++++++)''''''$$$$111+++++++0)++++++++++++++++++++0)++++++++-,$$$$$$##$$$1111+++++)+++++++0++++++++++0++)+++++++0+-,$#######$$$1111++++++++++++0)+++++++++0)+++++++++0)+-,$########$$$11111+++++++++0)+++++++++0)+++++++++0)++-,$##########$1111111+++++++)+++++++0++)+++++++0++)+++-2$###########$11111111++++++++++++0)+++++++++0)+++++22$#############$$111111111111+++++0)+++++++++0)++++++&'$###############$$11111111111++++)++++++++++)++++++2'$#################$11111111111+++++++222222+++++++++&'$##################$$111111111+++++22''''&&2++++++++&'$####################$,+++-,$$3++++''$$$$''*++++-+++&'$#####################$--+-,$$3++22$$####$$&2++-,-++)&%$####################$,,-++44---''$######$''222$,++-&&%$####################$$,-++-,,2$$########$$''$$$3-,)''$######################$$$$$$$$############$$$$$$$$$$$########################$$$$#################$$$$$#############################$$###################$$$####################################################################################################################################################################################################################################"]]},"bat":{"p":["1a1c2c","8a638a","5d275d","4f214f","734573","823961","411b41","b55088","ac5a3e","421c42","ef7d57","994473","f4f4f4","311735","7e385f","c981a9"],"f":[[54,30,"##################################################################################################################$$######################################$$##########$$%%$###################################$$%%$########$%%&'%$#############$$##$$##############$%%&'%$#######$())'*$############$%%$$%%$############$$())'*$######$%&++)'%$##########$%'*$$('%$##########$%%)++'*$######$(&+++'*$$########$$(&&%%&'*$$########$$(&+++'*$#####$%&)+++)&%%$######$%%&&&&&&&&%%$######$%%&)+++)'%$####$(&+++++&'*$$####$$(&&&&&&&&&'*$$####$$(&&+++++'*$###$%&)+++++)&&%%$##$%%&&&&&&&&&&&&%%$##$%%&&)+++++)'%$##$(&+++++++&&'*$##$(&&,,&&&&&&,,&'*$##$(&&&+++++++'*$##$'&-++++++)&&'%$$%&&&..&&&&&&..&&'%$$%&&&)++++++-'*$##$*&&+++++++&&&&%%&&&&--&&&&&&--&&&&%%&&&&+++++++&'*$###$''--+++++&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&+++++--'*$####$**''--+//'&&&&&&&&&00&&&&&&00&&&&&&1&&'//+--''**$#####$$**'&-22*''&&&&&&&00&&&&&&00&&&&&1-''*22-&'**$$########$$*'*$$$**''&&&&&&&&&&&&&&&&&&&1-'**$$$''*$$############$**$##$$**''&&&&&&&&&&&&&&&&'-**$$##$**$###############$$#####$$**''&&&&&''&&&&&''**$$#####$$#########################$$**''&&'**'&&''**$$####################################$$**''*$$*''**$$########################################$$**$##$**$$############################################$$####$$############################################################################################################################################################################################################################################################################################################################################################"],[54,30,"###########################################################################################################################################################################################################################################################################################################################################################$$##$$###############################################$%%$$%%$#############################################$%'*$$('%$###########################################$$(&&%%&'*$$#########################################$%%&&&&&&&&%%$#######################################$$(&&&&&&&&&'*$$#####################################$%%&&&&&&&&&&&&%%$###################################$$(&&,,&&&&&&,,&'*$$##########################$$$$$$$$%%&&&..&&&&&&..&&&%%$$$$$$$$################$$%%%%%%%%&&&&&--&&&&&&--&&&&&%%%%%%%%$$#############$%%&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&%%$###########$$(&))))&&&&&&&&&00&&&&&&00&&&&&&&&&))))'*$##########$%%))++++)&&&&&&&&00&&&&&&00&&&&&&&&)++++))%$$$######$$(&+++++++&&''&&&&&&&&&&&&&&&&&&''&&+++++++)33%$####$%%))++++++-&'**'&&&&&&&&&&&&&&&&'**'&-+++++++++'%$###$(&++++++--''*$$*&&&&&''&&&&&''''*$$*''--+++++++'*$##$%&)++++--****$##$''&&'**'&&''****$##$****--+++++'*$##$*&+++++**$$$$###$**''*$$*''**$$$$####$$$$**+++++'*$###$'-++--$$########$$**$##$**$$############$$--++-*$####$**--**$###########$$####$$###############$**--**$#####$$**$$####################################$$**$$########$$########################################$$##################################################################################################################"]]},"golem":{"p":["1a1c2c","8595a7","566c86","6d8096","6a7e8b","495b71","3c4b5d","94b0c2","566777","73eff7","7890a6","3d4d60","313d4d","7d95a4","45566c","288348","38b764","3a495b","303c4b","677b87","b1c6d3"],"f":[[54,54,"##########################################################################################################################################################################################################################################$$$$$$$$$$$$$$######################################$$%%%%%%%%%%%%%%$$###################################$%%&&&&&&&&&&&&&&%%$#################################$$'&(((((((((((((()*$$###############################$%%((+,++++++++++++((%%$##############################$'&++,(+++++++++++,++)*$#############################$%&(+,(+++++++++++,(++()%$############################$'&++--++++++++--+.++++)*$############################$'&++--++++++++--+.++++)*$############################$'&++((++++++++((+(++++)*$######################$$$$##$'&/++++++++++++++++++/*$###$$$$##############$$%%%%$#$'0&++++++//++++++,++1*$##$$%%%%$$###########$%%&&&)%$$'/0//++//&&//+++,(+//*$$$%%&&&&%%$#########$$'&((((&%%&&2&&//&&&0&&//////&&&%%%&&(((()*$$#######$%%((++++((&&0/0&&&&&0/&&&&&&&&&&&&&&((++,+((%%$######$'&++++++++((((((((((((((((((((((((((++++.+++)*$#####$%&(+++++++++++++++++++++++++++++++++++++,(+++()%$####$'&++++33++++++++++++++//++++++++++++++++(,33++)*$####$'&++++443+++++++++++++&&+++++++++++++++++344++)*$####$'&++++444+++++++++++++&&+++,++++++,+++++3444++)*$####$'&++++(443+++++++++++/&&/++(,+++++(+++++444(++)*$####$'&+++++(///1++++++++/&--&/+,(+++++++++//(((+++)*$####$'&++++++&&*//+++++++&&--&&+(+++++++++/**/+++++()%$###$'&++++++)*$$'+++++++(&//&(++++++++++1*$$'++++++)*$###$'&++++++)*$$'/+++++++(&&(+++++++++++/*$$'/+++++()%$##$'&++++++)*$$'&++++++++((++++++,+,+++)*$$'&++++++)*$##$'&/++++/)*$$)&/++++++++++++++,(+(,+/)*$$'&/++++/)*$##$'0&////&)*$$*)&////////////////////&)*$$'&&////&)*$##$'20&&&&&)*$#$*&&&&&&&&&&&&&&&&&&&&0)*$#$'&&&&&&&)*$##$022(((((()%$#$'&&((((((((((((((((&/0$#$%&((((((&)*$##$5/(++++++()%$$'&(++++++++++++++++()6$$%&(++++++()*$##$/&++++++++)*$$'&++++++++//++++++++)/$$*&++++++++)*$###$)/++++++/*$#$'&+++++++/**/+++++++)*$#$)/++++++/*$####$**//////**$#$'&++++++1*$$'++++,++)*$#$**//////**$#####$$******$$##$'&++++++/*$$'/+++.++)*$##$$******$$########$$$$$$####$'&++++++)*$$'&+++.++)*$####$$$$$$###################$%&(++++++)*$$'&++,(++()%$############################$'&+++++++)*$$'&++(,+++)*$###########################$%&(+++++++)*$$'&+++.+++()%$##########################$'&++++++++)*$$'&++,(++++)*$##########################$)&/++++++/)*$$)&/+(++++/)*$##########################$*))//////))*$$*))//////))*$###########################$**********$##$**********$#############################$$$$$$$$$$####$$$$$$$$$$####################################################################################################################################################################################################################################################################################################################################################"],[54,54,"##########################################################################################################################################################################################################################################$$$$$$$$$$$$$$######################################$$%%%%%%%%%%%%%%$$###################################$%%&&&&&&&&&&&&&&%%$#################################$$'&(((((((((((((()*$$###############################$%%((+,++++++++++++((%%$##############################$'&++,(+++++++++++,++)*$#############################$%&(+,(+++++++++++,(++()%$############################$'&++--++++++++--+.++++)*$############################$'&++--++++++++--+.++++)*$############################$'&++((++++++++((+(++++)*$############################$'&/++++++++++++++++++/*$###$$$$######################$'&&++++++//++++++,++1*$##$$%%%%$$##################$$%&0&//++//&&//+++,(+//*$$$%%&&&&%%$###############$$%%&0/&0&//&&&&&&//////&&&%%%&&(((()*$$############$$%%&&&/0&2&&&&&&&&&&&&&&&&&&&&&((++++((%%$#########$$%%&&((((((((((((((((((((((((((((++,+++++)*$#######$$%%&&((++++++++++++++++++++++++++++++.+++++()%$#####$%%&&((+33++++++++++++//++++++++++++++,(++33++)*$####$%&&((+++44++++++++++++&&++++++++++++++(,+344++)*$####$'&&+++++((++++++++++++&&++++++++++,++++(3444++)*$####$'&(++++,+++++++++++++/&&/+++++++++(+++++444(++)*$####$'&+++++(,+++++++++++/&--&/++++++++++++//(((+++)*$####$'&+++++,(+++++++++++&&--&&+++++++++++/**/+++++()%$###$'&+++++(++1//+++++++(&//&(++++++++++1*$$'++++++)*$###$'&/++++++//*&/+++++++(&&(+++++++++++/*$$'/+++++()%$##$'&&//////*$$'&++++++++((++++++++++++)*$$'&++,+++)*$##$)&&&&&&&)*$$)&/++++++++++++++++++++/)*$$'&/,(++/)*$##$*&(((((()*$$*&&////////////////////&)*$$'&&////&0*$###$)1++++1*$##$)0&&&&&&&&&&&&&&&&&&&&)*$#$'&&&&&&0/*$###$*//////*$##$*2&&((((((((((((((((&)*$#$%&((((((/)*$####$$****$$####$/0(+,++++++++++++++()*$$%&(++++++()*$######$$$$######$'/++.,++11//11++++++)*$$*)++++++++)*$###############$%&(++..+177**77++++++(*$#$*/++++++/*$###############$$'&++,((,/$$$$$$/++++++)%$#$*//////**$##############$%%((++(+//$#####$)/+++++()%$#$******$$###############$'&++++++)*$#####$*&++++++)*$##$$$$$$################$%&(+++++/*$#######$)/++,++(*$$$######################$'&++++++)*$#######$*&++.+++(88%$####################$%&(++++++)*$########$'/+.++++++)%$###################$'(+++++++)*$########$'&,(++++++)*$##################$%&+++++++/)*$########$)&/++++++/)*$##################$*)///////))*$########$*))//////))*$###################$**********$##########$**********$#####################$$$$$$$$$$############$$$$$$$$$$################################################################################################################################################################################################################################################################################################################################################"]]},"dragon":{"p":["1a1c2c","6c7286","333c57","4f576e","1d264f","2b3349","232a3c","29366f","354057","242b3e","222d5e","1c254d","f3a186","cb6a49","a7573c","ac5a3e","1b2133","ef7d57","f4f4f4","421c42","5d275d","582d4c"],"f":[[98,58,"##########################################################################################################################################################################################################################################################$$##############################################################################################$$%%$$###########################################################################################$%%&&%%$###############$$########################################################################$$'&(()*$$############$$%%$$#####################################################################$%%((++((%%$#########$$%%&&%%$###################################################################$$'&++++++)*$$######$$%%&&(()*$##################################################################$%%((++++++((%%$###$$%%&&((++()%$################################################################$$'&++++++++,+)*$##$%%&&((+++++)*$###############################################################$%%((+++++++,(+((%$$%&&((+++++++)*$##############################################################$$'&++++++++,(++++&%%&((+++++++++)*$#############################################################$%%((++++++++(+++++(&&(++++++++++-*$#############################################################$$'&+++--++++++++++++((+++++++++++**$############################################################$%%((++-**-++++++++++++++++++++++--$$############################################################$$'(+...*$$*++++++++++++++++++++++**$############################################################$%%(+.//-$##$--++++++++++++++++++--$$############################################################$$'(..-$$$###$**++++++++++++++++++**$############################$$##$$##########################$%%)//-$#######$$--+++++++++,++++--$$############################$00$$00$########################$%))*$$$#########$*&++++++++,(+++.**$#############################$12$$12$########################$***$#############$'--+++++,(+++--$$##############################$--%%--%$$#######################$$$##############$'&&+++++(++--*$###############################$%&&&&&&&%%$######################################$%&&&--++++--&)*$$$############################$$'&&&&&&&)*$$####################################$$'&&&&&----&&&&&%%%$$#########################$%%&&&&&&&&&&%%$$################################$$%%&&&&&&&&&&&&&&&&&&%%$$#######################$'33&&&&4&&&4&&%%$$############################$$%%&4&&&4&&&4&&&4&&&4&&&&%%$$####################$%&55&&&4-4&4-4&&&%%$$########################$$%%&&4-4&4-4&4-4&4-4&4-4&&&&&%%$$##################$'&--&&&-&-&-&-&&&&&%%$$####################$$%%&&&&-&-&-&-&-&-&-&-&-&-&&&&&&&%%$$################$)&&&&&&&&&&&&&&&&&&&&%%$$$$############$$$$%%&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&%%$###############$6)&&66&&&&4)&&4&&&4&&&&%%%%$$########$$%%%%&&&4&&&4&&&4&&&4&&&4&&&4&&&4&&&4&&&4)*$$###############$6&&66&&&4-4&4-4&4-4&&&&&&&%%$$$$$$$$%%&&&&&&4-4&4-4&4-4&4-4&4-4&4-4&4-4&4-4&4-4&%%$$##############$$$$$$$$$$$'-&-&-&-&&&&&&&&&%%%%%%%%&&&&&&&&7777777777-&-&-&-&-&-&-&-&-&-&-&-&-&&&%%$$############$$$$$$$$$$$'&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&77888888888877&&&&&&&&&&&&&&&&&&&&&&&&&&&&%%$$##########$66&&66&&%%&&&&4)))4&&&4&&&4&&&4&&&4&&&&778888888988888877&&&&&4&&&4&&&4&&&4&&&4&&&4&&%%$$#########$6)&66&&&&&&&4-4*4-4)4-4&4-4&4-4&4-4&7788888888978888888877&&4-4&4-4&4-4&4-4&4-4&4-4&&&%%$$########$*))))))))))-*$$$$-*-&-&-&-&-&-&-&-&8888888889788888888888&&-&-&-&-&-&-)-)-)-)-)-)-&&&&&%%$########$**********$$####$$))&&&&&&&&&&&&&788888898878888888988887&&&&&&&&&&)************))&&&&&)%$########$$$$$$$$$$#######$**)4&&&4&&&4&&&888888978888888889788888&&&&4&&&4)*$$$$$$$$$$$$**))&4&)*$##########################$$4-4)4-4&4-4&&-8888978888888889788888-&&&4-4&4-4$############$$**4-4)*$############################$$-*-&-&-&-&&&8888788888888887888888&&&&-&-&-)-$##############$$-&-)*$##############################$$))&&&&&&&&--888888888888888888--&&&&&&&&)*$#################$')*$################################$**&4&&&4&&&)------------------&4)&&4&&&4)*$#################$))*$#################################$$4-4&4-4&)**)&&&&&&&&&&&&&&&&4-4)4-4&4-4$##################$**$###################################$-&-&-&-)*$$*))&&&&&&&&&&))))-$$*-&-&-)-$###################$$#####################################$'&&&&)*$##$**)&&&&&&&))****$##$*&&&&)*$##########################################################$'&4&&**$###$$*&&&&4&&**$$$$####$'&4&)*$#########################################################$%&4-4*$$######$'&&4-4*$$########$'4-4*$##########################################################$'&-)-*$#######$'&&-)-*$########$%&-)-*$########################################################$$%&&)*$$#######$$'&&)*$$#######$$%&&)*$$########################################################$66)))6$########$66)))6$########$66)))6$##########################################################$66**6$#########$66**6$#########$66**6$############################################################$$$$$###########$$$$$###########$$$$$############################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################"],[98,58,"##############################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################$$$$$$$$$$######################$$$$$$$$########################################################$$%%%%%%%%%%$$##################$$%%%%%%%%$$#####################################################$%%&&&&&&&&&&%%$$$$##########$$$$%%&&&&&&&&%%$###################################################$$'&((((((((((&&%%%%$$######$$%%%%&&(((((((()*$##################################################$%%((++++++++++((&&&&%%$$$$$$%%&&&&((++++++++()%$################################################$%)).+++++++++++++((((&&%%%%%%&&((((+++++++++++)*$#####################$$##$$#####################$**(/.++++++++++++++++((&&&&&&((++++++++++++++-*$#####################$00$$00$#####################$$$$---.....+++++++++++((((((+++++++++++...--**$#####################$12$$12$#########################$**-////.+++++++++++++++++++++++++++//-**$$######################$--%%--%$$########################$$$$$$$---.....+++++++++++++++++---$$$$$#######################$%&&&&&&&%%$##############################$**-////+++++++++++++++--&)*$##########################$$'&&&&&&&)*$$##############################$$$$$$$---------------&&&)*$#########################$%%&&&&&&&&&&%%$$################################$$%&&&&&&&&&&&&&&&&&&&)%$$#######################$'33&&&&4&&&4&&%%$$############################$$%%&4&&&4&&&4&&&4&&&4&&&&%%$$####################$%&55&&&4-4&4-4&&&%%$$########################$$%%&&4-4&4-4&4-4&4-4&4-4&&&&&%%$$##################$'&--&&&-&-&-&-&&&&&%%$$####################$$%%&&&&-&-&-&-&-&-&-&-&-&-&&&&&&&%%$$################$'&&&&&&&&&&&&&&&&&&&&%%$$$$############$$$$%%&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&%%$###############$6&&&66&&&&4)&&4&&&4&&&&%%%%$$########$$%%%%&&&4&&&4&&&4&&&4&&&4&&&4&&&4&&&4&&&4)*$$##############$66&&66&&&4-4&4-4&4-4&&&&&&&%%$$$$$$$$%%&&&&&&4-4&4-4&4-4&4-4&4-4&4-4&4-4&4-4&4-4&%%$$############$213355$$$$$$'-&-&-&-&&&&&&&&&%%%%%%%%&&&&&&&&7777777777-&-&-&-&-&-&-&-&-&-&-&-&-&&&%%$$###########$21555$$$$$$'&&&&&&&&&&&&&&&&&&&&&&&&&&&&&&77888888888877&&&&&&&&&&&&&&&&&&&&&&&&&&&&%%$$##########$66--66&&%%&&&&4)))4&&&4&&&4&&&4&&&4&&&&778888888988888877&&&&&4&&&4&&&4&&&4&&&4&&&4&&%%$$#########$6)&66&&&&&&&4-4*4-4)4-4&4-4&4-4&4-4&7788888888978888888877&&4-4&4-4&4-4&4-4&4-4&4-4&&&%%$$########$*))))))))))-*$$$$-*-&-&-&-&-&-&-&-&8888888889788888888888&&-&-&-&-&-&-)-)-)-)-)-)-&&&&&%%$########$**********$$####$$))&&&&&&&&&&&&&788888898878888888988887&&&&&&&&&&)************))&&&&&)%$########$$$$$$$$$$#######$**)4&&&4&&&4&&&888888978888888889788888&&&&4&&&4)*$$$$$$$$$$$$**))&4&)*$##########################$$4-4)4-4&4-4&&-8888978888888889788888-&&&4-4&4-4$############$$**4-4)*$############################$$-*-&-&-&-&&&8888788888888887888888&&&&-&-&-)-$##############$$-&-)*$##############################$$))&&&&&&&&--888888888888888888--&&&&&&&&)*$#################$')*$################################$**&4&&&4&&&)------------------&4)&&4&&&4)*$#################$))*$#################################$$4-4&4-4&)**)&&&&&&&&&&&&&&&&4-4)4-4&4-4$##################$**$###################################$-&-&-&-)*$$*))&&&&&&&&&&))))-$$*-&-&-)-$###################$$#####################################$'&&&&)*$##$**)&&&&&&&))****$##$*&&&&)*$##########################################################$'&4&&**$###$$*&&&&4&&**$$$$####$'&4&)*$#########################################################$%&4-4*$$######$'&&4-4*$$########$'4-4*$##########################################################$'&-)-*$#######$'&&-)-*$########$%&-)-*$########################################################$$%&&)*$$#######$$'&&)*$$#######$$%&&)*$$########################################################$66)))6$########$66)))6$########$66)))6$##########################################################$66**6$#########$66**6$#########$66**6$############################################################$$$$$###########$$$$$###########$$$$$############################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################################"]]}}};
// ═════════ v1.5: 예전 크기 + 2배 촘촘한 손그림 (그린 뒤 0.5배로 표시) ═════════
const CS2 = Array.from({ length: 92 }, (_, i) => 35 + i).filter(c => c !== 92).map(c => String.fromCharCode(c)).join('');
function hdSprite(pal, [w, h, d], k) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), im = c.createImageData(w, h), rgb = pal.map(p => [parseInt(p.slice(0, 2), 16), parseInt(p.slice(2, 4), 16), parseInt(p.slice(4, 6), 16)]);
  for (let i = 0; i < d.length; i++) { const n = CS2.indexOf(d[i]); if (n <= 0) continue; const [r, g, b] = rgb[n - 1]; im.data[i * 4] = r; im.data[i * 4 + 1] = g; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; }
  c.putImageData(im, 0, 0); cv.hd = true; cv.k = k; if (k >= 1) cv.abs = true; return cv;
}
for (const k in HD2.H) UNIT_SPR[k] = HD2.H[k].f.map(f => hdSprite(HD2.H[k].p, f, 0.5));
for (const k in HD2.F) {
  const big = k === 'troll' || k === 'dragon', e = HD2.F[k];
  ENEMY_SPR[k] = e.f.map(f => hdSprite(e.p, f, big ? 1 : 0.5));
  ENEMY_SMALL[k] = e.f.map(f => hdSprite(e.p, f, big ? 0.5 : 0.5));
}
CASTLE = makeCastle(); BONES = hi(BONES);

// ═════════════════════════ 소리와 음악 ═════════════════════════
let audio = null, master = null, muted = localStorage.getItem('dk_mute') === '1';
function unlockAudio() {
  if (!audio) {
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      master = audio.createGain(); master.gain.value = muted ? 0 : 1; master.connect(audio.destination);
    } catch (e) { audio = null; }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function tone(freq, dur = 0.06, type = 'square', vol = 0.04, slide = 0, when = 0) {
  if (!audio) return;
  const t = audio.currentTime + when, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(dur = 0.15, vol = 0.05, when = 0) {
  if (!audio) return;
  if (!noiseBuf) { const len = audio.sampleRate; noiseBuf = audio.createBuffer(1, len, len); const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; }
  const s = audio.createBufferSource(), g = audio.createGain(), t = audio.currentTime + when;
  s.buffer = noiseBuf; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(g).connect(master); s.start(t, Math.random() * 0.5, dur + 0.02);
}
const SFX = {
  diceTick: () => tone(700 + Math.random() * 300, 0.02, 'square', 0.02),
  diceLand: () => { noise(0.05, 0.06); tone(220, 0.05, 'triangle', 0.05); },
  hold: on => tone(on ? 880 : 440, 0.05, 'square', 0.03),
  combo: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.12, 'square', 0.04, 0, i * 0.07)),
  start: () => { tone(392, 0.1, 'square', 0.04); tone(523, 0.18, 'square', 0.04, 0, 0.12); },
  hit: () => noise(0.04, 0.03),
  arrow: () => tone(1200, 0.03, 'triangle', 0.015, -400),
  magic: () => tone(600, 0.1, 'sine', 0.03, 500),
  die: () => tone(180, 0.08, 'square', 0.03, -100),
  allyDie: () => tone(300, 0.2, 'triangle', 0.04, -200),
  castle: () => { noise(0.25, 0.08); tone(90, 0.25, 'sawtooth', 0.05, -30); },
  boom: () => { noise(0.35, 0.1); tone(70, 0.3, 'sawtooth', 0.06, -30); },
  stomp: () => { noise(0.3, 0.09); tone(55, 0.35, 'square', 0.06, -20); },
  fire: () => { noise(0.5, 0.06); tone(150, 0.5, 'sawtooth', 0.03, 200); },
  win: () => [523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, 'square', 0.04, 0, i * 0.1)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.05, 0, i * 0.2)),
  pick: () => { tone(660, 0.08); tone(990, 0.12, 'square', 0.04, 0, 0.08); },
  heal: () => tone(900, 0.15, 'sine', 0.025, 300),
};
// 아주 짧은 칩튠 배경음악: 준비 / 전투 두 곡을 반복
const MUSIC = {
  calm: { bpm: 96, lead: [64, 0, 67, 0, 69, 67, 64, 0, 62, 0, 64, 0, 60, 0, 0, 0, 64, 0, 67, 0, 69, 71, 72, 0, 71, 69, 67, 0, 64, 0, 0, 0], bass: [48, 48, 55, 55, 45, 45, 52, 52] },
  battle: { bpm: 140, lead: [69, 0, 72, 69, 76, 0, 74, 72, 71, 0, 72, 71, 69, 0, 64, 0, 69, 0, 72, 69, 76, 0, 79, 77, 76, 74, 72, 71, 69, 0, 0, 0], bass: [45, 45, 41, 41, 43, 43, 40, 44] },
};
let musicName = null, musicStep = 0, musicNext = 0;
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function setMusic(name) { if (musicName !== name) { musicName = name; musicStep = 0; if (audio) musicNext = audio.currentTime + 0.05; } }
function musicTick() {
  if (!audio || !musicName || muted) return;
  const m = MUSIC[musicName], step = 60 / m.bpm / 2;
  if (musicNext < audio.currentTime) musicNext = audio.currentTime + 0.05;
  while (musicNext < audio.currentTime + 0.2) {
    const when = musicNext - audio.currentTime;
    const n = m.lead[musicStep % m.lead.length];
    if (n) tone(midi(n), step * 0.9, 'square', 0.012, 0, when);
    if (musicStep % 4 === 0) tone(midi(m.bass[Math.floor(musicStep / 4) % m.bass.length]), step * 3.5, 'triangle', 0.03, 0, when);
    if (musicName === 'battle' && musicStep % 4 === 2) noise(0.03, 0.012, when);
    musicStep++; musicNext += step;
  }
}
function toggleMute() {
  muted = !muted; localStorage.setItem('dk_mute', muted ? '1' : '0');
  if (master) master.gain.value = muted ? 0 : 1;
}

// ═════════════════════════ 입력 ═════════════════════════
let pressed = {}, click = null, mouse = { x: -1, y: -1 };
window.addEventListener('keydown', e => { unlockAudio(); pressed[e.code] = true; if (e.code === 'Space') e.preventDefault(); });
function toGame(cx, cy) { const r = screen.getBoundingClientRect(); return { x: (cx - r.left) / r.width * W, y: (cy - r.top) / r.height * H }; }
screen.addEventListener('pointerdown', e => { unlockAudio(); click = toGame(e.clientX, e.clientY); });
screen.addEventListener('pointermove', e => { mouse = toGame(e.clientX, e.clientY); });
const inRect = (p, r) => p && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

// ═════════════════════════ 규칙 데이터 ═════════════════════════
const FACE_UNIT = { 1: 'farmer', 2: 'spear', 3: 'archer', 4: 'knight', 5: 'mage' };
const UNITS = {
  farmer: { name: '농부',   hp: 24, atk: 4, range: 10, cd: 0.8, speed: 26, skill: '★3: 쓰러져도 한 번 다시 일어남' },
  spear:  { name: '창병',   hp: 30, atk: 6, range: 18, cd: 0.9, speed: 24, skill: '★3: 뒤의 적까지 꿰뚫음' },
  archer: { name: '궁수',   hp: 16, atk: 5, range: 95, cd: 1.0, speed: 20, ranged: true, skill: '★3: 화살 두 발' },
  knight: { name: '기사',   hp: 70, atk: 7, range: 11, cd: 1.0, speed: 22, skill: '★3: 적을 끌어모으고 받는 피해 -40%' },
  mage:   { name: '마법사', hp: 14, atk: 9, range: 80, cd: 1.6, speed: 18, ranged: true, aoe: 16, skill: '★3: 맞은 적이 느려짐' },
};
const STAR_MUL = [0, 1, 1.8, 2.7, 3.7, 5];
const TUNE = { hp: 1, atk: 1 };   // 시뮬레이션용 배율
const DIFFS = [
  { name: '보통',   hp: 0.98, atk: 0.33, castle: 100, elite: 0.12, color: '#a7f070' },
  { name: '어려움', hp: 1.12, atk: 0.38, castle: 80,  elite: 0.22, color: '#ef7d57' },
  { name: '무한',   hp: 0.95, atk: 0.34, castle: 100, elite: 0.15, color: '#73eff7', endless: true },
];
const MANA_BASE = 12;
const manaMax = () => MANA_BASE - 2 * metaLv('mana');
const ENEMIES = {
  goblin: { name: '고블린',      hp: 18, atk: 4, range: 10, cd: 0.9, speed: 22, gold: 1 },
  wolf:   { name: '늑대',        hp: 14, atk: 5, range: 10, cd: 0.6, speed: 42, gold: 1 },
  orc:    { name: '오크',        hp: 65, atk: 9, range: 12, cd: 1.2, speed: 15, gold: 3 },
  shaman: { name: '주술사',      hp: 18, atk: 5, range: 80, cd: 1.6, speed: 15, ranged: true, gold: 2 },
  shield: { name: '방패병',      hp: 30, atk: 5, range: 10, cd: 1.0, speed: 18, gold: 2 },
  bat:    { name: '박쥐',        hp: 12, atk: 4, range: 9,  cd: 0.7, speed: 34, fly: true, gold: 1 },
  bomber: { name: '폭탄 고블린', hp: 16, atk: 0, range: 12, cd: 9,   speed: 26, gold: 2 },
  skel:   { name: '해골 병사',   hp: 26, atk: 6, range: 10, cd: 0.9, speed: 20, gold: 2 },
  golem:  { name: '돌 골렘',     hp: 130, atk: 13, range: 13, cd: 1.7, speed: 10, gold: 6, armor: 5 },
  troll:  { name: '트롤 대장',   hp: 360, atk: 16, range: 20, cd: 1.5, speed: 11, scale: 2, boss: true, gold: 25 },
  dragon: { name: '그림자 용',   hp: 560, atk: 12, range: 24, cd: 1.3, speed: 10, scale: 2, boss: true, fly: true, gold: 0 },
};
const WAVES = [
  { goblin: 6 },
  { goblin: 6, wolf: 3 },
  { goblin: 5, shield: 3, wolf: 3 },
  { goblin: 5, orc: 2, bat: 4 },
  { goblin: 5, shield: 3, troll: 1 },
  { wolf: 5, bomber: 3, skel: 4, shaman: 1 },
  { shield: 4, bat: 5, shaman: 2, golem: 1, skel: 3 },
  { orc: 4, bomber: 4, wolf: 5, shaman: 2, skel: 3 },
  { shield: 5, bat: 5, golem: 2, shaman: 2, bomber: 3 },
  { goblin: 5, orc: 3, skel: 4, shaman: 2, dragon: 1 },
];
const TOTAL_WAVES = WAVES.length;
const endless = () => !!DIFFS[G.diff].endless;
// 무한 모드: 10웨이브 뒤로는 뒤쪽 웨이브를 섞어 점점 많이, 5웨이브마다 보스
function waveDef(w) {
  if (w <= TOTAL_WAVES) return WAVES[w - 1];
  const k = w - TOTAL_WAVES, base = WAVES[5 + ((w * 7) % 5)], out = {};
  for (const [t, n] of Object.entries(base)) if (!ENEMIES[t].boss) out[t] = Math.round(n * (1 + k * 0.12));
  if (w % 5 === 0) { const nb = 1 + Math.floor(k / 20); out[(w / 5) % 2 ? 'troll' : 'dragon'] = nb; }
  if (k >= 4) out.golem = (out.golem || 0) + Math.floor(k / 4);
  return out;
}
// ═════════ 판 밖 성장 (별가루) ═════════
const META = [
  { id: 'wall',     name: '튼튼한 성벽', desc: '성 최대 체력 +10',              cost: [15, 30, 50] },
  { id: 'purse',    name: '넉넉한 주머니', desc: '시작 금화 +10',                cost: [10, 25, 40] },
  { id: 'traits',   name: '특성 연구',   desc: '새 특성 해금 (사냥꾼·행운·광전사)', cost: [20, 35, 50] },
  { id: 'mana',     name: '번개 친화',   desc: '번개 충전에 필요한 처치 -2',     cost: [25, 50] },
  { id: 'recruit',  name: '훈련 교관',   desc: '시작할 때 무작위 병사 ★1 합류',  cost: [40] },
  { id: 'interest', name: '이자 장부',   desc: '금화 이자 최대 5 → 8',          cost: [45] },
  { id: 'dice',     name: '행운의 주사위', desc: '매 웨이브 다시 굴리기 +1',     cost: [90] },
  { id: 'relic',    name: '유물 연구',   desc: '유물 선택지 3개 → 4개',          cost: [100] },
];
let meta = { dust: 0, lv: {} };
try { meta = Object.assign(meta, JSON.parse(localStorage.getItem('dk_meta') || '{}')); } catch (e) {}
const saveMeta = () => localStorage.setItem('dk_meta', JSON.stringify(meta));
const metaLv = id => (meta.lv && meta.lv[id]) || 0;
let metaOpen = false;
function metaRow(i) { return { x: 20, y: 40 + i * 19, w: W - 40, h: 16 }; }
function buyMeta(i) {
  const m = META[i], lv = metaLv(m.id);
  if (lv >= m.cost.length || meta.dust < m.cost[lv]) { tone(150, 0.1, 'sawtooth', 0.03); return; }
  meta.dust -= m.cost[lv]; meta.lv[m.id] = lv + 1; saveMeta();
  tone(880, 0.06); tone(1320, 0.1, 'square', 0.04, 0, 0.06);
}
const ENEMY_TIP = { shield: '방패병: 화살·마법 피해 60% 감소', bat: '박쥐: 뒷줄을 노림', bomber: '폭탄 고블린: 가까이 오면 터짐', shaman: '주술사: 동료를 치료', troll: '트롤 대장: 땅을 내리쳐 밀쳐냄', dragon: '그림자 용: 불을 뿜음', wolf: '늑대: 빠름', orc: '오크: 단단함', skel: '해골 병사: 한 번 다시 일어남', golem: '돌 골렘: 매번 받는 피해 -5' };
const RELICS = [
  { id: 'die',      icon: 'die',      name: '여섯 번째 주사위', desc: '주사위가 하나 늘어나요 (최대 7개)', max: 2 },
  { id: 'reroll',   icon: 'reroll',   name: '행운의 손',       desc: '다시 굴리기 +1번', max: 2 },
  { id: 'wall',     icon: 'wall',     name: '돌 성벽',         desc: '성 최대 체력 +30, 바로 모두 회복', max: 3 },
  { id: 'forge',    icon: 'forge',    name: '대장간',          desc: '농부·창병·기사 공격력 +30%', max: 1 },
  { id: 'eye',      icon: 'eye',      name: '매의 눈',         desc: '궁수·마법사 사거리 +25, 공격력 +20%', max: 1 },
  { id: 'mana',     icon: 'mana',     name: '마나의 샘',       desc: '마법사 폭발 범위 2배', max: 1 },
  { id: 'coop',     icon: 'coop',     name: '농부 조합',       desc: '농부 별 하나당 모든 병사 체력 +8%', max: 1 },
  { id: 'catapult', icon: 'catapult', name: '투석기',          desc: '성에서 3초마다 가장 앞의 적에게 돌', max: 1 },
  { id: 'crown',    icon: 'crown',    name: '왕관 주사위',     desc: '6이 성벽 수리 대신 약한 병사 ★+1', max: 1 },
  { id: 'horn',     icon: 'horn',     name: '돌격 나팔',       desc: '전투 처음 6초간 공격 속도 2배', max: 1 },
  { id: 'even',     icon: 'even',     name: '짝수의 힘',       desc: '주사위 합이 짝수면 그 전투 공격력 +25%', max: 1 },
  { id: 'oath',     icon: 'oath',     name: '기사의 맹세',     desc: '4가 나온 주사위마다 성벽 +4', max: 1 },
];
// 병사 특성: 합류할 때 하나 무작위로 붙음
const TRAITS = [
  { id: 'vamp',    name: '흡혈',   desc: '준 피해의 20%만큼 회복' },
  { id: 'swift',   name: '질풍',   desc: '공격 속도 +25%' },
  { id: 'giant',   name: '거인',   desc: '체력 +40%' },
  { id: 'keen',    name: '예리함', desc: '치명타 확률 +15%' },
  { id: 'guard',   name: '철벽',   desc: '받는 피해 -25%' },
  { id: 'hunter',  name: '사냥꾼', desc: '정예·보스에게 피해 +60%' },
  { id: 'lucky',   name: '행운',   desc: '처치할 때마다 금화 +1' },
  { id: 'berserk', name: '광전사', desc: '체력이 절반 아래면 공격 +60%' },
];
const TRAIT = Object.fromEntries(TRAITS.map(t => [t.id, t]));
// ★3이 되면 두 갈래 중 하나를 고름 (0은 원래 능력)
const BRANCHES = {
  farmer: [{ name: '끈질긴 농부', desc: '쓰러져도 한 번 다시 일어남 (★5는 두 번)' }, { name: '민병대', desc: '공격력 +50%, 공격 속도 +20%' }],
  spear:  [{ name: '돌격 창병', desc: '뒤의 적까지 꿰뚫음' }, { name: '방진 창병', desc: '받는 피해 -35%, 맞힌 적을 크게 밀쳐냄' }],
  archer: [{ name: '속사 궁수', desc: '화살 두 발 (★5는 세 발)' }, { name: '저격수', desc: '사거리 +40, 치명타 확률 +30%, 피해 +30%' }],
  knight: [{ name: '수호 기사', desc: '적을 끌어모으고 받는 피해 -40%' }, { name: '성기사', desc: '3초마다 가까운 아군 체력 12% 회복' }],
  mage:   [{ name: '얼음 마법사', desc: '맞은 적이 느려짐' }, { name: '화염 마법사', desc: '폭발 범위 +60%, 3초간 불타는 피해' }],
};
const br = (a, k) => a.star >= 3 && (a.branch || 0) === k;
const LOCKED_TRAITS = ['hunter', 'lucky', 'berserk'];
function traitPool() { const n = metaLv('traits'); return TRAITS.filter(t => !LOCKED_TRAITS.includes(t.id) || LOCKED_TRAITS.indexOf(t.id) < n); }
function newArmy(type, star) { const p = traitPool(); return { type, star: Math.min(5, star), trait: p[rnd(p.length)].id }; }
function armyLabel(a) { return `${a.branch != null && a.star >= 3 ? BRANCHES[a.type][a.branch].name : UNITS[a.type].name} ★${a.star}`; }
const SHOP_POOL = [
  { id: 'repair',  name: '성 수리',       desc: '성 체력 +35',                 cost: 12, icon: 'wall' },
  { id: 'train',   name: '병사 훈련',     desc: '무작위 병사 ★+1',             cost: 25, icon: 'forge' },
  { id: 'reroll',  name: '주사위 연습',   desc: '다음 웨이브 다시 굴리기 +1',  cost: 10, icon: 'reroll' },
  { id: 'scroll',  name: '번개 두루마리', desc: '번개 최대 충전 +1, 바로 충전', cost: 35, icon: 'bolt' },
  { id: 'relic',   name: '수상한 유물',   desc: '무작위 유물 하나',            cost: 50, icon: 'die' },
  { id: 'merc',    name: '용병 고용',     desc: '없는 병사 하나가 ★2로 합류',  cost: 22, icon: 'coop' },
  { id: 'charm',   name: '특성 부적',     desc: '병사 하나의 특성을 새로 뽑기', cost: 14, icon: 'eye' },
];
RELIC_ICON.bolt = makeSprite(['....KKKK..', '...KYYYK..', '..KYYYK...', '.KYYYKKK..', '.KYYYYYYK.', '..KKKYYK..', '...KYYK...', '..KYYK....', '..KYK.....', '..KK......']);
const LANES = [94, 105, 116];
const CASTLE_X = 4, CASTLE_W = 44, FRONT_LIMIT = 300;

// ═════════════════════════ 게임 상태 ═════════════════════════
let G;
function setDiff(d) {
  G.diff = d; localStorage.setItem('dk_diff', String(d)); G.castleMax = G.castle = DIFFS[d].castle + 10 * metaLv('wall'); G.best = Number(localStorage.getItem('dk_best_' + d) || 0);
  G.gold = 10 * metaLv('purse'); G.maxRerolls = 2 + metaLv('dice'); G.army = [];
  if (metaLv('recruit')) { const ts = Object.keys(UNITS); G.army.push(newArmy(ts[rnd(ts.length)], 1)); }
}
function newRun() {
  G = {
    mode: 'title', wave: 1, castle: 100, castleMax: 100, diff: Number(localStorage.getItem('dk_diff') || 0),
    army: [], relics: {}, nDice: 5, maxRerolls: 2, rerolls: 2, extraRerolls: 0,
    gold: 0, mana: 0, charges: 0, maxCharges: 1, combo: { n: 0, t: 0 }, hitstop: 0, shakeY: 0, shop: null,
    dice: [], rolling: 0,
    units: [], foes: [], shots: [], fx: [], texts: [],
    battleT: 0, speed: 1, buff: 0, banner: null, shake: 0, flash: 0,
    relicChoices: null, deployT: 0, catapultT: 3, stats: { kills: 0 },
    best: 0,
  };
  G.best = Number(localStorage.getItem('dk_best_' + G.diff) || 0);
  makeDice();
}
function makeDice() {
  while (G.dice.length < G.nDice) G.dice.push({ v: 1 + rnd(6), held: false, spin: 0, ang: 0, hop: 0 });
}
newRun();

const has = id => G.relics[id] || 0;

// ── 주사위 ──
function startRollPhase() {
  G.mode = 'roll'; G.rerolls = G.maxRerolls + G.extraRerolls; G.extraRerolls = 0;
  makeDice();
  for (const d of G.dice) d.held = false;
  rollDice(true);
  setMusic('calm');
}
function rollDice(all) {
  for (const d of G.dice) if (all || !d.held) { d.spin = 0.45 + Math.random() * 0.35; d.target = 1 + rnd(6); d.vang = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 8); }
  G.rolling = 0.85;
}
function evaluateDice(values) {
  const counts = {}; for (const v of values) counts[v] = (counts[v] || 0) + 1;
  const uniq = [...new Set(values)].sort((a, b) => a - b);
  let run = 1, bestRun = 1;
  for (let i = 1; i < uniq.length; i++) { run = uniq[i] === uniq[i - 1] + 1 ? run + 1 : 1; bestRun = Math.max(bestRun, run); }
  const groups = Object.values(counts).sort((a, b) => b - a);
  const out = { recruits: [], repair: 0, crown: 0, blessing: false, straight: bestRun >= 5, fullHouse: groups[0] >= 3 && groups[1] >= 2, combos: [], lines: [], atkBuff: 0, oath: 0 };
  for (let f = 1; f <= 5; f++) if (counts[f]) {
    const name = UNITS[FACE_UNIT[f]].name;
    const have = G.army.find(a => a.type === FACE_UNIT[f]);
    const gain = have ? counts[f] - 1 : counts[f];
    if (gain > 0) {
      out.recruits.push({ type: FACE_UNIT[f], star: gain });
      out.lines.push({ t: have ? `${name} ★${have.star} → ★${Math.min(5, have.star + gain)}` : `${name} 합류 ★${Math.min(5, gain)}`, c: have ? '#f4f4f4' : '#a7f070' });
    } else out.lines.push({ t: `${name} 1개: 이미 있어서 짝이 필요`, c: '#566c86' });
  }
  const six = counts[6] || 0;
  if (six) {
    if (has('crown')) { out.crown = six; out.lines.push({ t: `왕관: 약한 병사 ★+${six}`, c: '#ffcd75' }); }
    else { out.repair = six * 8; out.lines.push({ t: `성벽 수리 +${out.repair}`, c: '#ef7d57' }); }
  }
  if (has('oath') && counts[4]) { out.oath = counts[4] * 4; out.lines.push({ t: `기사의 맹세: 성벽 +${out.oath}`, c: '#94b0c2' }); }
  if (six >= 3) { out.blessing = true; out.combos.push('왕의 축복'); out.lines.push({ t: '왕의 축복! 모든 병사 ★+1', c: '#ffcd75' }); }
  if (out.straight) { out.atkBuff += 0.3; out.combos.push('스트레이트'); out.lines.push({ t: '스트레이트! 내 병사 모두 ★+1, 공격력 +30%', c: '#73eff7' }); }
  if (out.fullHouse) { out.combos.push('풀하우스'); out.lines.push({ t: '풀하우스! 두 병사 모두 ★+1 더', c: '#a7f070' }); }
  if (groups[0] >= 5) { out.combos.push('파이브 카드'); out.lines.push({ t: '파이브 카드! 성 체력 모두 회복', c: '#ffcd75' }); }
  const sum = values.reduce((a, b) => a + b, 0);
  if (has('even') && sum % 2 === 0) { out.atkBuff += 0.25; out.lines.push({ t: `합 ${sum} 짝수: 공격력 +25%`, c: '#73eff7' }); }
  return out;
}
function addStars(type, n) {
  const have = G.army.find(a => a.type === type);
  if (have) { have.star = Math.min(5, have.star + n); return have; }
  if (G.army.length < 6) { const a = newArmy(type, n); G.army.push(a); return a; }
  const weakest = G.army.slice().sort((a, b) => a.star - b.star)[0];
  weakest.star = Math.min(5, weakest.star + 1); return weakest;
}
function confirmRoll() {
  const values = G.dice.map(d => d.v);
  const res = evaluateDice(values);
  for (const r of res.recruits) addStars(r.type, r.star);
  if (res.fullHouse) {
    const counts = {}; values.forEach(v => counts[v] = (counts[v] || 0) + 1);
    for (const [v, n] of Object.entries(counts)) if (n >= 2 && FACE_UNIT[v]) addStars(FACE_UNIT[v], 1);
  }
  for (let i = 0; i < res.crown; i++) { const w = G.army.slice().sort((a, b) => a.star - b.star)[0]; if (w) w.star = Math.min(5, w.star + 1); }
  if (res.blessing || res.straight) for (const a of G.army) a.star = Math.min(5, a.star + 1);
  G.castle = Math.min(G.castleMax, G.castle + res.repair + res.oath);
  if (res.combos.includes('파이브 카드')) G.castle = G.castleMax;
  G.buff = res.atkBuff;
  if (res.combos.length) { G.banner = { text: res.combos.join(' + ') + '!', t: 1.6 }; SFX.combo(); }
  if (!nextBranch()) startBattle();
}
// ★3이 되었는데 갈래를 아직 안 고른 병사가 있으면 고르는 화면으로
function nextBranch() {
  const a = G.army.find(x => x.star >= 3 && x.branch == null);
  if (!a) return false;
  G.mode = 'branch'; G.branchUnit = a; return true;
}
function chooseBranch(k) { G.branchUnit.branch = k; G.branchUnit = null; tone(880, 0.06); tone(1320, 0.1, 'square', 0.04, 0, 0.06); if (!nextBranch()) startBattle(); }
function branchCard(i) { return { x: W / 2 - 150 + i * 156, y: 56, w: 144, h: 104 }; }

// ── 전투 ──
function waveList(w) {
  const list = [];
  for (const [t, n] of Object.entries(waveDef(w))) for (let i = 0; i < n; i++) list.push(t);
  const bosses = list.filter(t => ENEMIES[t].boss), rest = list.filter(t => !ENEMIES[t].boss);
  for (let i = rest.length - 1; i > 0; i--) { const j = rnd(i + 1); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return rest.concat(bosses);
}
function unitStats(a) {
  const u = UNITS[a.type], m = STAR_MUL[a.star];
  let atk = u.atk * m, hp = u.hp * m, range = u.range, aoe = u.aoe || 0;
  if (has('forge') && !u.ranged) atk *= 1.3;
  if (has('eye') && u.ranged) { atk *= 1.2; range += 25; }
  if (has('mana') && aoe) aoe *= 2;
  const farmer = G.army.find(x => x.type === 'farmer');
  if (has('coop') && farmer) hp *= 1 + 0.08 * farmer.star;
  if (a.star >= 5) atk *= 1.2;
  let cd = UNITS[a.type].cd;
  if (a.trait === 'giant') hp *= 1.4;
  if (a.trait === 'swift') cd /= 1.25;
  if (br(a, 1) && a.type === 'farmer') { atk *= 1.5; cd /= 1.2; }
  if (br(a, 1) && a.type === 'archer') { range += 40; atk *= 1.3; }
  if (br(a, 1) && a.type === 'mage') aoe *= 1.6;
  return { atk: atk * (1 + G.buff), hp, range, aoe, cd };
}
function startBattle() {
  G.mode = 'battle'; G.battleT = 0; G.units = []; G.foes = []; G.shots = []; G.catapultT = 3;
  const sorted = G.army.slice().sort((a, b) => (UNITS[a.type].ranged ? 1 : 0) - (UNITS[b.type].ranged ? 1 : 0));
  let melee = 0, ranged = 0;
  for (const a of sorted) {
    const u = UNITS[a.type], st = unitStats(a);
    const isR = !!u.ranged, idx = isR ? ranged++ : melee++;
    const home = isR ? 70 - Math.floor(idx / 3) * 12 : 100 - Math.floor(idx / 3) * 12;
    G.units.push({
      side: 0, type: a.type, star: a.star, x: CASTLE_X + 30, y: LANES[(idx + (isR ? 1 : 0)) % 3], homeX: home,
      hp: st.hp, maxHp: st.hp, atk: st.atk, range: st.range, aoe: st.aoe, cd: st.cd, t: 0.3 + Math.random() * 0.4,
      speed: u.speed, ranged: !!u.ranged, anim: 0, hit: 0, slow: 0, revive: a.type === 'farmer' && br(a, 0) ? (a.star >= 5 ? 2 : 1) : 0, kb: 0, walk: 0,
      trait: a.trait, branch: a.branch, healT: 3,
    });
  }
  const D = DIFFS[G.diff], late = Math.max(0, G.wave - TOTAL_WAVES), hpScale = (1 + (G.wave - 1) * D.hp * TUNE.hp) * Math.pow(1.05, late), atkScale = (1 + (G.wave - 1) * D.atk * TUNE.atk) * Math.pow(1.03, late);
  waveList(G.wave).forEach((t, i) => {
    const e = ENEMIES[t];
    const elite = !e.boss && G.wave >= 3 && Math.random() < D.elite;
    const em = elite ? 2.5 : 1;
    G.foes.push({ elite, gold: (e.gold || 0) * (elite ? 3 : 1), armor: e.armor || 0,
      side: 1, type: t, x: W + 14 + i * 16 + Math.random() * 10 + (e.boss ? 40 : 0), y: e.boss ? LANES[1] : LANES[rnd(3)],
      hp: e.hp * hpScale * em, maxHp: e.hp * hpScale * em, atk: e.atk * atkScale * (elite ? 1.4 : 1), range: e.range, cd: e.cd, t: Math.random(),
      speed: e.speed, ranged: !!e.ranged, fly: !!e.fly, boss: !!e.boss, scale: (e.scale || 1) * (elite ? 1.25 : 1), anim: 0, hit: 0, slow: 0, kb: 0, walk: Math.random() * 5,
      skillT: e.boss ? 4 : 3,
    });
  });
  SFX.start(); setMusic('battle');
}
function liveTargetsFor(a) { return (a.side === 0 ? G.foes : G.units).filter(e => e.hp > 0); }
function pickTarget(a) {
  const pool = liveTargetsFor(a);
  if (!pool.length) return null;
  if (a.side === 1) {
    const taunt = pool.find(u => u.type === 'knight' && br(u, 0) && Math.abs(u.x - a.x) < 70);
    if (taunt && !a.fly) return taunt;
    if (a.type === 'bat') { const r = pool.filter(u => u.ranged); if (r.length) return r.sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0]; }
  }
  let best = null, bd = 1e9;
  for (const e of pool) { const d = Math.abs(e.x - a.x) + Math.abs(e.y - a.y) * 0.6; if (d < bd) { bd = d; best = e; } }
  return best;
}
function reach(a, t) { return a.range + 6 + (t.scale || 1) * 6; }
function updateBattle(dt) {
  G.battleT += dt;
  const horn = has('horn') && G.battleT < 6 ? 2 : 1;
  if (has('catapult')) {
    G.catapultT -= dt;
    if (G.catapultT <= 0) {
      const front = G.foes.filter(e => e.hp > 0 && e.x < W - 4).sort((p, q) => p.x - q.x)[0];
      if (front) { G.catapultT = 3; G.shots.push({ kind: 'stone', x: CASTLE_X + 30, y: 70, sx: CASTLE_X + 30, sy: 70, tx: front, side: 0, dmg: 6 + G.wave * 4, t: 0, dur: 0.8, aoe: 14, life: 1 }); tone(200, 0.1, 'square', 0.03, -80); }
    }
  }
  const all = [...G.units, ...G.foes];
  for (const a of all) {
    if (a.down > 0) { a.down -= dt; if (a.down <= 0) { a.hp = a.maxHp * 0.5; a.hit = 0.3; puff(a.x, a.y - 6, '#f4f4f4', 8); tone(250, 0.15, 'square', 0.03, 200); addText(a.x, a.y - 22, '부활!', '#f4f4f4', 6); } continue; }
    if (a.hp <= 0) continue;
    a.anim = Math.max(0, a.anim - dt); a.hit = Math.max(0, a.hit - dt); a.slow = Math.max(0, a.slow - dt);
    a.swing = Math.max(0, (a.swing || 0) - dt); a.hurt = Math.max(0, (a.hurt || 0) - dt);
    if (a.windup > 0) { a.windup -= dt; if (a.windup <= 0) { a.windup = 0; if (a.pend) releaseAttack(a); } if (a.hp <= 0) continue; }
    if (a.kb) { a.x += a.kb * dt; a.kb *= 0.85; if (Math.abs(a.kb) < 2) a.kb = 0; }
    const spd = a.speed * (a.slow > 0 ? 0.5 : 1);
    a.t -= dt * (a.side === 0 ? horn : 1) * (a.slow > 0 ? 0.6 : 1);
    if (a.side === 1 && a.boss) bossSkill(a, dt);
    if (a.burn) { a.burn.t -= dt; a.burn.tick -= dt; if (a.burn.tick <= 0) { a.burn.tick = 0.5; damage(a, a.burn.dps * 0.5, null, true, { noCrit: true }); G.fx.push({ kind: 'flame', x: a.x + (Math.random() - 0.5) * 8, y: a.y - 12, vx: 0, vy: -20, life: 0.4 }); } if (a.burn && a.burn.t <= 0) a.burn = null; if (a.hp <= 0) continue; }
    if (a.side === 0 && a.type === 'knight' && br(a, 1)) {
      a.healT -= dt;
      if (a.healT <= 0) { a.healT = 3; for (const u of G.units) if (u.hp > 0 && Math.abs(u.x - a.x) < 60) { const h = u.maxHp * 0.12; if (u.hp < u.maxHp) { u.hp = Math.min(u.maxHp, u.hp + h); sparkle(u.x, u.y - 10, '#ffcd75'); } } SFX.heal(); }
    }
    if (a.side === 1 && a.type === 'shaman') {
      a.skillT -= dt;
      if (a.skillT <= 0) {
        a.skillT = 3;
        const hurt = G.foes.filter(e => e.hp > 0 && e.hp < e.maxHp && Math.abs(e.x - a.x) < 60).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0];
        if (hurt) { const h = hurt.maxHp * 0.2; hurt.hp = Math.min(hurt.maxHp, hurt.hp + h); addText(hurt.x, hurt.y - 16, '+' + Math.round(h), '#a7f070'); sparkle(hurt.x, hurt.y - 8, '#a7f070'); SFX.heal(); }
      }
    }
    const target = pickTarget(a);
    const dir = a.side === 0 ? 1 : -1;
    if (target && Math.abs(target.x - a.x) <= reach(a, target) && (Math.abs(target.y - a.y) < 30 || a.ranged || a.fly || target.fly || a.boss || target.boss)) {
      if (a.type === 'bomber') { explode(a); continue; }
      if (a.t <= 0) attack(a, target, dir);
    } else if (a.side === 0) {
      if (!target) { a.x += (a.homeX - a.x) * Math.min(1, dt * 2); }
      else {
        let limit = FRONT_LIMIT;
        if (a.ranged) { const front = G.units.filter(u => !u.ranged && u.hp > 0).reduce((m, u) => Math.max(m, u.x), 0); if (front) limit = front - 10; }
        if (a.x < limit) { a.x += spd * dt; a.walk += dt; }
        if (!a.ranged) a.y += clamp(target.y - a.y, -1, 1) * 8 * dt;
      }
    } else {
      a.x -= spd * dt; a.walk += dt;
      if (a.fly && target) a.y += clamp(target.y - a.y, -1, 1) * 12 * dt;
      if (a.x < CASTLE_X + CASTLE_W - 4) {
        const mult = a.boss ? 3 : a.type === 'bomber' ? 4 : 1;
        const dmg = Math.max(4, Math.round((a.atk || 4) * 2.5 * mult));
        G.castle -= dmg; a.hp = 0; a.gone = true;
        addText(CASTLE_X + 22, 60, `-${dmg}`, '#ef7d57', 8);
        G.shake = 0.3; G.flash = 0.15; SFX.castle();
        puff(a.x, a.y - 6, '#94b0c2', 10);
      }
    }
    const mates = a.side === 0 ? G.units : G.foes;
    for (const o of mates) {
      if (o === a || o.hp <= 0 || !!o.fly !== !!a.fly) continue;
      const dx = a.x - o.x, dy = a.y - o.y;
      if (Math.abs(dx) < 10 && Math.abs(dy) < 5) a.x += (dx >= 0 ? 1 : -1) * 14 * dt;
    }
    a.x = Math.max(CASTLE_X + 20, Math.min(W + 140, a.x));
    a.y = clamp(a.y, LANES[0], LANES[2]);
  }
  updateShots(dt);
  G.units = G.units.filter(u => u.hp > 0);
  G.foes = G.foes.filter(u => u.hp > 0 || u.down > 0);
  if (G.castle <= 0) { G.castle = 0; endRun(false); return; }
  if (G.foes.length === 0) {
    G.mode = 'cleared'; G.deployT = 0; SFX.win(); setMusic(null);
    const bonus = 8 + G.wave * 2, interest = Math.min(5 + 3 * metaLv('interest'), Math.floor(G.gold / 10)); G.gold += bonus + interest; G.clearBonus = bonus; G.interest = interest;
  }
}
const WINDUP = 0.08;
function attack(a, target, dir) {
  a.t = a.cd;
  // 준비 동작(뒤로 젖힘) 뒤에 실제 공격이 나감
  a.windup = a.boss ? 0.22 : WINDUP; a.wupMax = a.windup; a.pend = { target, dir };
}
function releaseAttack(a) {
  let { target, dir } = a.pend; a.pend = null;
  a.swing = 0.18; a.anim = 0.18;
  if (!target || target.hp <= 0) { target = pickTarget(a); if (!target || Math.abs(target.x - a.x) > reach(a, target) + 6) { a.t = Math.min(a.t, 0.05); return; } }
  attackFx(a, target, dir);
  if (a.ranged) {
    const magic = a.type === 'mage' || a.type === 'shaman';
    const shots = a.type === 'archer' && br(a, 0) ? (a.star >= 5 ? 3 : 2) : 1;
    for (let i = 0; i < shots; i++) {
      G.shots.push({ kind: magic ? 'orb' : 'arrow', x: a.x + dir * 8, y: a.y - 12 - i * 3, tx: target, side: a.side, dmg: a.atk, aoe: a.aoe, slow: a.type === 'mage' && br(a, 0), burn: a.type === 'mage' && br(a, 1), src: a, life: 2, color: a.side === 0 ? '#73eff7' : '#b55088' });
    }
    magic ? SFX.magic() : SFX.arrow();
  } else {
    a.x += dir * 2;
    damage(target, a.atk, a, false);
    if (a.type === 'spear' && br(a, 1) && target.hp > 0 && !target.boss) target.kb = (target.kb || 0) + dir * 90;
    if (a.type === 'spear' && br(a, 0)) {
      const behind = liveTargetsFor(a).filter(e => e !== target && Math.abs(e.y - target.y) < 8 && (e.x - target.x) * dir > 0 && (e.x - target.x) * dir < 24)[0];
      if (behind) damage(behind, a.atk * 0.7, a, false);
    }
    SFX.hit();
  }
}
// 때리는 임팩트: 휘두른 궤적·찌르기 선·활시위·마법 섬광
function attackFx(a, target, dir) {
  const sc = a.scale || 1, hy = a.y - 9 * sc - (a.fly ? 14 : 0);
  const kind = a.side === 0 ? a.type : (a.ranged ? 'cast' : a.type === 'wolf' || a.type === 'bat' || a.type === 'dragon' ? 'bite' : 'enemy');
  if (kind === 'spear') G.fx.push({ kind: 'thrust', x: a.x + dir * 6, y: hy, len: 18, dir, life: 0.14, max: 0.14, color: '#f4f4f4' });
  else if (kind === 'archer') { G.fx.push({ kind: 'flashpt', x: a.x + dir * 9, y: hy - 2, life: 0.1, max: 0.1, r: 4, color: '#ffcd75' }); }
  else if (kind === 'mage' || kind === 'cast') { G.fx.push({ kind: 'flashpt', x: a.x + dir * 9, y: hy - 6, life: 0.16, max: 0.16, r: 7, color: a.side === 0 ? '#73eff7' : '#b55088' }); G.fx.push({ kind: 'ring', x: a.x + dir * 8, y: hy - 6, r: 0, max: 10, life: 0.25, color: a.side === 0 ? '#73eff7' : '#b55088' }); }
  else if (kind === 'bite') G.fx.push({ kind: 'claw', x: target.x - dir * 4, y: target.y - 9 * (target.scale || 1) - (target.fly ? 14 : 0), dir, life: 0.16, max: 0.16, s: sc });
  else {
    const big = a.type === 'knight' || a.type === 'orc' || a.type === 'golem' || a.boss;
    G.fx.push({ kind: 'slash', x: a.x + dir * (5 + 3 * sc), y: hy, r: (big ? 11 : 8) * sc, dir, life: 0.15, max: 0.15, color: a.side === 0 ? (a.star >= 5 ? '#ffcd75' : '#f4f4f4') : '#ef7d57', w: big ? 3 : 2 });
  }
  if (!a.ranged && !a.fly) for (let i = 0; i < 3; i++) G.fx.push({ kind: 'spark', x: a.x - dir * 3, y: a.y - 1, vx: -dir * (10 + Math.random() * 25), vy: -8 - Math.random() * 12, life: 0.25 + Math.random() * 0.15, color: '#b86f45' });
}
// 맞는 임팩트: 타격 불꽃 + 파편, 몸이 찌그러짐
function hitFx(e, dmg, crit, ranged) {
  const sc = e.scale || 1, fromDir = e.side === 1 ? -1 : 1;
  const x = e.x + fromDir * 4 * sc, y = e.y - 9 * sc - (e.fly ? 14 : 0);
  const pow = Math.min(1, dmg / (e.maxHp * 0.35) + (crit ? 0.5 : 0));
  G.fx.push({ kind: 'burst', x, y, r: 5 + pow * 7 + (crit ? 3 : 0), life: 0.12, max: 0.12, color: crit ? '#ffcd75' : e.side === 0 ? '#ef7d57' : '#f4f4f4', seed: Math.random() * 6.28 });
  const debris = e.side === 0 ? '#b13e53' : e.type === 'skel' ? '#f4f4f4' : e.type === 'golem' ? '#94b0c2' : e.type === 'shield' ? '#94b0c2' : '#38b764';
  const n = 2 + Math.round(pow * 4) + (crit ? 3 : 0);
  for (let i = 0; i < n; i++) G.fx.push({ kind: 'spark', x, y, vx: -fromDir * (20 + Math.random() * 60), vy: -30 - Math.random() * 40, life: 0.3 + Math.random() * 0.25, color: i % 3 ? debris : '#ffcd75' });
  e.hurt = 0.14;
  if (e.side === 0 && dmg >= 10) G.shake = Math.max(G.shake, 0.08);
  if (!ranged && !crit && e.side === 1 && pow > 0.3) G.hitstop = Math.max(G.hitstop, 0.025);
}
function bossSkill(b, dt) {
  b.skillT -= dt;
  if (b.skillT > 0 || b.x > W - 10) return;
  if (b.type === 'troll') {
    b.skillT = 5; b.anim = 0.4;
    G.shake = 0.4; SFX.stomp();
    G.fx.push({ kind: 'ring', x: b.x, y: b.y, r: 0, max: 55, life: 0.4, color: '#a05b3a' });
    for (const u of G.units) if (u.hp > 0 && Math.abs(u.x - b.x) < 55) { damage(u, b.atk * 0.8, b, false); u.kb = -90; }
  } else if (b.type === 'dragon') {
    b.skillT = 4.5; b.anim = 0.6;
    SFX.fire();
    for (let i = 0; i < 30; i++) G.fx.push({ kind: 'flame', x: b.x - 40 - Math.random() * 70, y: b.y - 14 + (Math.random() - 0.5) * 30, vx: -20 - Math.random() * 30, vy: (Math.random() - 0.5) * 20, life: 0.4 + Math.random() * 0.4 });
    for (const u of G.units) if (u.hp > 0 && b.x - u.x < 90 && b.x - u.x > -10) damage(u, b.atk * 1.4, b, true);
  }
}
function damage(e, dmg, src, ranged, opts = {}) {
  if (e.hp <= 0) return;
  let crit = false;
  const critP = 0.12 + (src && src.trait === 'keen' ? 0.15 : 0) + (src && src.side === 0 && src.type === 'archer' && br(src, 1) ? 0.3 : 0);
  if (src && src.side === 0) {
    if (src.trait === 'hunter' && (e.elite || e.boss)) dmg *= 1.6;
    if (src.trait === 'berserk' && src.hp < src.maxHp * 0.5) dmg *= 1.6;
  }
  if (e.side === 1 && !opts.noCrit && Math.random() < critP) { crit = true; dmg *= 2; }
  if (e.type === 'shield' && ranged) dmg *= 0.4;
  if (e.armor) dmg = Math.max(1, dmg - e.armor * (1 + (G.wave - 1) * 0.1));
  if (e.side === 0) {
    if (e.type === 'knight' && br(e, 0)) dmg *= 0.6;
    if (e.type === 'spear' && br(e, 1)) dmg *= 0.65;
    if (e.trait === 'guard') dmg *= 0.75;
  }
  e.hp -= dmg; e.hit = 0.1;
  if (src && src.side === 0 && src.trait === 'vamp' && src.hp > 0) src.hp = Math.min(src.maxHp, src.hp + dmg * 0.2);
  hitFx(e, dmg, crit, ranged);
  if (!e.boss) e.kb = (e.side === 0 ? -1 : 1) * (crit ? 70 : 30);
  const size = 4.5 + Math.min(5, dmg / 25) + (crit ? 3 : 0);
  addText(e.x + (Math.random() - 0.5) * 6, e.y - 18 * (e.scale || 1), Math.round(dmg) + (crit ? '!' : ''), e.side === 0 ? '#ef7d57' : crit ? '#ffcd75' : '#f4f4f4', size);
  if (crit) { G.hitstop = Math.max(G.hitstop, 0.045); puff(e.x, e.y - 8, '#ffcd75', 6); tone(1500, 0.04, 'square', 0.025, -600); }
  if (e.hp <= 0) {
    if (e.side === 0 && e.revive > 0) {
      e.revive--; e.hp = e.maxHp * 0.5; e.hit = 0.5;
      addText(e.x, e.y - 24, '다시 일어남!', '#a7f070', 6); sparkle(e.x, e.y - 8, '#a7f070');
      return;
    }
    if (e.type === 'skel' && !e.revived) { e.revived = true; e.down = 1.6; e.hp = 0; puff(e.x, e.y - 6, '#f4f4f4', 6); SFX.die(); return; }
    if (e.type === 'bomber') { explode(e); return; }
    if (e.side === 1) { if (src && src.trait === 'lucky') { G.gold++; addText(e.x, e.y - 24, '+1', '#ffcd75', 5); } onEnemyKilled(e); }
    else { puff(e.x, e.y - 6, '#f4f4f4', 10); SFX.allyDie(); corpse(e); }
  }
}
function corpse(e) {
  const spr = (e.side === 0 ? UNIT_SPR : ENEMY_SPR)[e.type][0];
  const dir = e.side === 0 ? -1 : 1;
  G.fx.push({ kind: 'corpse', img: spr, x: e.x, y: e.y - (e.fly ? 14 : 0), vx: dir * (40 + Math.random() * 70), vy: -70 - Math.random() * 60, rot: 0, vr: dir * (6 + Math.random() * 8), life: 0.9, s: (spr.hd || spr.abs) ? 1 : (e.scale || 1), ground: e.y });
}
function onEnemyKilled(e) {
  G.stats.kills++; if (e.boss) G.stats.bosses = (G.stats.bosses || 0) + 1;
  puff(e.x, e.y - 6, e.elite ? '#ef7d57' : '#a7f070', e.boss ? 40 : 12);
  SFX.die();
  if (!e.boss) corpse(e);
  // 금화
  const g = e.gold || 0;
  if (g) { G.gold += g; for (let i = 0; i < Math.min(6, g); i++) G.fx.push({ kind: 'coin', x: e.x, y: e.y - 10, t: -i * 0.06, life: 1.2, sx: e.x + (Math.random() - 0.5) * 20, sy: e.y - 20 - Math.random() * 20 }); }
  // 번개 충전
  G.mana += e.boss ? manaMax() : e.elite ? 3 : 1;
  while (G.mana >= manaMax()) { if (G.charges < G.maxCharges) { G.charges++; G.mana -= manaMax(); addText(W / 2, PANEL_Y - 14, '번개 준비!', '#ffcd75', 8); tone(1046, 0.15, 'square', 0.04); } else { G.mana = manaMax(); break; } }
  // 연속 처치
  G.combo.n = G.combo.t > 0 ? G.combo.n + 1 : 1; G.combo.t = 1.3;
  if (G.combo.n >= 3) { G.comboShow = { n: G.combo.n, t: 1 }; if (G.combo.n % 5 === 0) { G.gold += G.combo.n; addText(W / 2, 50, `+${G.combo.n} 금화`, '#ffcd75', 7); } }
  if (e.elite || e.type === 'orc' || e.type === 'golem') { G.hitstop = Math.max(G.hitstop, 0.07); G.shake = Math.max(G.shake, 0.15); }
  if (e.boss) { G.shake = 0.8; G.flash = 0.5; G.hitstop = 0.35; SFX.boom(); setTimeout(SFX.boom, 150); for (let i = 0; i < 4; i++) G.fx.push({ kind: 'ring', x: e.x, y: e.y - 10, r: 0, max: 30 + i * 20, life: 0.4 + i * 0.1, color: i % 2 ? '#ffcd75' : '#ef7d57' }); }
}
function explode(b) {
  if (b.exploded) return;
  b.exploded = true; b.hp = 0; G.stats.kills++; G.gold += b.gold || 0; G.mana = Math.min(G.mana + 1, manaMax());
  const dmg = 22 * (1 + (G.wave - 1) * 0.12);
  G.fx.push({ kind: 'ring', x: b.x, y: b.y - 4, r: 0, max: 24, life: 0.3, color: '#ef7d57' });
  puff(b.x, b.y - 6, '#ef7d57', 18); puff(b.x, b.y - 6, '#ffcd75', 10);
  G.shake = 0.25; SFX.boom();
  for (const u of G.units) if (u.hp > 0 && Math.hypot(u.x - b.x, (u.y - b.y) * 1.5) < 26) damage(u, dmg, b, false);
}
function updateShots(dt) {
  for (const s of G.shots) {
    if (s.kind === 'stone') {
      s.t += dt; const k = Math.min(1, s.t / s.dur);
      const tx = s.tx.x, ty = s.tx.y - 6;
      s.x = s.sx + (tx - s.sx) * k; s.y = s.sy + (ty - s.sy) * k - Math.sin(k * Math.PI) * 50;
      if (k >= 1) {
        for (const e of G.foes) if (e.hp > 0 && Math.abs(e.x - tx) < s.aoe && Math.abs(e.y - s.tx.y) < s.aoe) damage(e, s.dmg, null, false, { noCrit: true });
        puff(tx, ty, '#94b0c2', 8); SFX.hit(); s.life = 0;
      }
      continue;
    }
    s.life -= dt;
    const tx = s.tx.x, ty = s.tx.y - 10 * (s.tx.scale || 1) - (s.tx.fly ? 14 : 0);
    const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy), sp = 170 * dt;
    s.ang = Math.atan2(dy, dx);
    if (d < sp + 2 || s.tx.hp <= 0) {
      if (s.tx.hp > 0) {
        if (s.aoe) {
          const pool = s.side === 0 ? G.foes : G.units;
          for (const e of pool) if (e.hp > 0 && Math.abs(e.x - tx) < s.aoe && Math.abs(e.y - s.tx.y) < s.aoe) { damage(e, s.dmg, s.src, true); if (s.slow) e.slow = 2; if (s.burn && e.hp > 0) e.burn = { t: 3, dps: s.dmg * 0.25, tick: 0.5 }; }
          G.fx.push({ kind: 'ring', x: tx, y: ty, r: 0, max: s.aoe, life: 0.3, color: s.color });
        } else damage(s.tx, s.dmg, s.src, true);
      }
      s.life = 0;
    } else { s.x += dx / d * sp; s.y += dy / d * sp; }
  }
  G.shots = G.shots.filter(s => s.life > 0);
}

// ── 번개 ──
function strike(x) {
  if (G.charges <= 0) return false;
  G.charges--;
  const dmg = 40 + G.wave * 14;
  G.fx.push({ kind: 'bolt', x, life: 0.35, seed: Math.random() * 1000 });
  for (let i = 0; i < 3; i++) G.fx.push({ kind: 'ring', x, y: LANES[1], r: 0, max: 20 + i * 14, life: 0.35 + i * 0.08, color: i ? '#ffcd75' : '#f4f4f4' });
  puff(x, LANES[1] - 6, '#ffcd75', 24); puff(x, LANES[1] - 6, '#f4f4f4', 12);
  G.flash = 0.35; G.shake = 0.5; G.shakeY = 0.4; G.hitstop = 0.09;
  noise(0.5, 0.12); tone(1800, 0.3, 'sawtooth', 0.05, -1600); tone(60, 0.5, 'square', 0.05, -20, 0.05);
  for (const e of G.foes) if (e.hp > 0 && Math.abs(e.x - x) < 30) { damage(e, dmg, null, false, { noCrit: true }); if (e.hp > 0) e.slow = 1.5; }
  return true;
}
function bestStrikeX() {
  let best = null, bc = 0;
  for (const e of G.foes) { if (e.hp <= 0 || e.x > W - 10) continue; const c = G.foes.filter(o => o.hp > 0 && Math.abs(o.x - e.x) < 30).reduce((a, o) => a + (o.boss ? 3 : 1), 0); if (c > bc) { bc = c; best = e.x; } }
  return best;
}

// ── 효과 ──
function addText(x, y, s, color, size = 5) { G.texts.push({ x, y, s: String(s), color, life: 0.7, size }); }
function puff(x, y, color, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 20 + Math.random() * 40; G.fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.3 + Math.random() * 0.3, color }); } }
function sparkle(x, y, color) { for (let i = 0; i < 8; i++) G.fx.push({ kind: 'star', x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, vy: -15, life: 0.5 + Math.random() * 0.3, color }); }

// ── 유물 ──
function offerRelics() {
  const pool = RELICS.filter(r => (G.relics[r.id] || 0) < r.max && !(r.id === 'die' && G.nDice >= 7));
  const pick = [];
  while (pick.length < 3 + metaLv('relic') && pool.length) pick.push(pool.splice(rnd(pool.length), 1)[0]);
  G.relicChoices = pick; G.mode = 'relic'; G.units = []; G.shots = []; setMusic('calm');
}
function takeRelic(r) {
  G.relics[r.id] = (G.relics[r.id] || 0) + 1;
  if (r.id === 'die') G.nDice++;
  if (r.id === 'reroll') G.maxRerolls++;
  if (r.id === 'wall') { G.castleMax += 30; G.castle = G.castleMax; }
  SFX.pick();
  G.relicChoices = null;
  openShop();
}
function openShop() {
  const pool = SHOP_POOL.filter(it => it.id !== 'repair' && !(it.id === 'scroll' && G.maxCharges >= 3) && !(it.id === 'merc' && (G.army.length >= 6 || G.army.length >= 5)));
  const items = [SHOP_POOL[0]];
  while (items.length < 4 && pool.length) items.push(pool.splice(rnd(pool.length), 1)[0]);
  G.shop = items.map(it => ({ ...it, sold: false }));
  G.mode = 'shop';
}
function buy(i) {
  const it = G.shop[i];
  if (!it || it.sold || G.gold < it.cost) { tone(150, 0.1, 'sawtooth', 0.03); return; }
  G.gold -= it.cost; it.sold = true;
  if (it.id === 'repair') G.castle = Math.min(G.castleMax, G.castle + 35);
  if (it.id === 'train') { const c = G.army.filter(a => a.star < 5); if (c.length) c[rnd(c.length)].star++; }
  if (it.id === 'reroll') G.extraRerolls++;
  if (it.id === 'scroll') { G.maxCharges++; G.charges = Math.min(G.maxCharges, G.charges + 1); }
  if (it.id === 'relic') { const pool = RELICS.filter(r => (G.relics[r.id] || 0) < r.max && !(r.id === 'die' && G.nDice >= 7)); if (pool.length) { const r = pool[rnd(pool.length)]; G.relics[r.id] = (G.relics[r.id] || 0) + 1; if (r.id === 'die') G.nDice++; if (r.id === 'reroll') G.maxRerolls++; if (r.id === 'wall') { G.castleMax += 30; G.castle = G.castleMax; } G.banner = { text: r.name + '!', t: 1.4 }; } }
  if (it.id === 'merc') { const missing = Object.keys(UNITS).filter(t => !G.army.find(a => a.type === t)); if (missing.length) if (G.army.length < 6) G.army.push(newArmy(missing[rnd(missing.length)], 2)); }
  if (it.id === 'charm' && G.army.length) { const a = G.army[rnd(G.army.length)]; const old = a.trait; const pool = traitPool().filter(t => t.id !== old); a.trait = pool[rnd(pool.length)].id; G.banner = { text: `${UNITS[a.type].name}: ${TRAIT[a.trait].name}!`, t: 1.4 }; }
  tone(880, 0.06); tone(1320, 0.1, 'square', 0.04, 0, 0.06);
}
function leaveShop() { G.shop = null; G.wave++; startRollPhase(); }
function endRun(win) {
  G.mode = win ? 'win' : 'over'; G.deployT = 0;
  const score = win ? TOTAL_WAVES : G.wave - 1;
  if (score > G.best) { G.best = score; localStorage.setItem('dk_best_' + G.diff, String(score)); G.newBest = true; }
  G.dustGain = Math.round((score * 2 + (G.stats.bosses || 0) * 5 + (win ? 10 : 0)) * (G.diff === 1 ? 1.5 : 1));
  meta.dust += G.dustGain; saveMeta();
  setMusic(null);
  win ? SFX.win() : SFX.lose();
}

// ═════════════════════════ 화면 배치 ═════════════════════════
const PANEL_Y = 130;
function dieSize() { return G.nDice >= 7 ? 21 : G.nDice === 6 ? 24 : 26; }
function dieRect(i) { const s = dieSize(), gap = G.nDice >= 6 ? 5 : 8; return { x: 12 + i * (s + gap), y: PANEL_Y + 18, w: s, h: s }; }
const BTN_REROLL = { x: 12, y: PANEL_Y + 58, w: 92, h: 20 };
const BTN_GO = { x: 110, y: PANEL_Y + 58, w: 78, h: 20 };
const BTN_SPEED = { x: W - 46, y: 18, w: 40, h: 13 };
const BTN_MUTE = { x: W - 18, y: 2, w: 14, h: 12 };
const BTN_PAUSE = { x: W - 35, y: 2, w: 14, h: 12 };
const BTN_HELP = { x: 6, y: 197, w: 64, h: 13 };
const PAUSE_BTNS = [{ x: W / 2 - 60, y: 92, w: 120, h: 20, label: '계속하기 (Esc)' }, { x: W / 2 - 60, y: 118, w: 120, h: 20, label: '게임 방법 (H)' }, { x: W / 2 - 60, y: 144, w: 120, h: 20, label: '처음 화면으로' }];
let paused = false, helpPage = -1, helpFrom = 'title';
document.addEventListener('visibilitychange', () => { if (document.hidden && G && G.mode === 'battle') paused = true; });
function relicCard(i) { const n = (G.relicChoices || []).length; return n >= 4 ? { x: 8 + i * 94, y: 58, w: 86, h: 100 } : { x: 24 + i * 116, y: 58, w: 104, h: 100 }; }
function shopCard(i) { return { x: 14 + i * 92, y: 54, w: 84, h: 92 }; }
const BTN_LEAVE = { x: W / 2 - 60, y: 168, w: 120, h: 20 };
function diffBtn(i) { return { x: W / 2 - 150 + i * 102, y: 176, w: 94, h: 18 }; }
const BTN_META = { x: W - 76, y: 197, w: 70, h: 13 };

// ═════════════════════════ 업데이트 ═════════════════════════
function update(dt) {
  musicTick();
  if (inRect(click, BTN_MUTE) || pressed.KeyM) { toggleMute(); click = null; }
  // 게임 방법 화면
  if (helpPage >= 0) {
    if (pressed.Escape || (helpPage === HELP_PAGES - 1 && (click || pressed.Enter || pressed.Space))) { helpPage = -1; click = null; return; }
    if (click || pressed.Enter || pressed.Space || pressed.ArrowRight) helpPage = Math.min(HELP_PAGES - 1, helpPage + 1);
    if (pressed.ArrowLeft) helpPage = Math.max(0, helpPage - 1);
    return;
  }
  // 일시정지
  const canPause = ['roll', 'battle', 'cleared', 'relic', 'shop'].includes(G.mode);
  if (canPause && (inRect(click, BTN_PAUSE) || pressed.Escape || pressed.KeyP)) { paused = !paused; click = null; pressed = {}; if (paused) tone(440, 0.05, 'square', 0.03); }
  if (paused) {
    if (!canPause) paused = false;
    else {
      if (inRect(click, PAUSE_BTNS[0])) paused = false;
      else if (inRect(click, PAUSE_BTNS[1]) || pressed.KeyH) { helpPage = 0; }
      else if (inRect(click, PAUSE_BTNS[2])) { paused = false; const d = G.diff; newRun(); setDiff(d); setMusic(null); }
      return;
    }
  }
  if (G.mode === 'title' && (inRect(click, BTN_HELP) || pressed.KeyH)) { helpPage = 0; click = null; return; }
  if (metaOpen) {
    if (pressed.Escape || pressed.KeyU || inRect(click, { x: W / 2 - 40, y: 196, w: 80, h: 13 })) { metaOpen = false; return; }
    META.forEach((m, i) => { if (inRect(click, metaRow(i)) || pressed['Digit' + (i + 1)]) buyMeta(i); });
    return;
  }
  if (G.mode === 'title' && (inRect(click, BTN_META) || pressed.KeyU)) { metaOpen = true; click = null; return; }
  G.shake = Math.max(0, G.shake - dt); G.shakeY = Math.max(0, G.shakeY - dt); G.flash = Math.max(0, G.flash - dt);
  G.combo.t = Math.max(0, G.combo.t - dt);
  if (G.comboShow) { G.comboShow.t -= dt; if (G.comboShow.t <= 0) G.comboShow = null; }
  for (const f of G.fx) {
    f.life -= dt;
    if (f.kind === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 60 * dt; }
    if (f.kind === 'flame') { f.x += f.vx * dt; f.y += f.vy * dt; }
    if (f.kind === 'star') f.y += f.vy * dt;
    if (f.kind === 'ring') f.r = f.max * (1 - f.life / 0.4);
    if (f.kind === 'corpse') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 300 * dt; f.rot += f.vr * dt; if (f.y > f.ground) { f.y = f.ground; f.vy *= -0.3; f.vx *= 0.5; f.vr *= 0.5; } }
    if (f.kind === 'coin') { f.t += dt; }
    if (f.kind === 'ring' && f.max < 12) f.r = f.max * (1 - f.life / 0.25);
  }
  G.fx = G.fx.filter(f => f.life > 0);
  for (const t of G.texts) { t.life -= dt; t.y -= 16 * dt; }
  G.texts = G.texts.filter(t => t.life > 0);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }

  switch (G.mode) {
    case 'title':
      for (let i = 0; i < DIFFS.length; i++) if (inRect(click, diffBtn(i)) || pressed['Digit' + (i + 1)]) { setDiff(i); startRollPhase(); return; }
      if (pressed.Space || pressed.Enter) { setDiff(G.diff); startRollPhase(); }
      break;
    case 'over': case 'win':
      G.deployT += dt;
      if (G.deployT > 1.2 && pressed.Escape) { const d = G.diff; newRun(); setDiff(d); }
      else if (G.deployT > 1.2 && (click || pressed.Space || pressed.Enter)) { const d = G.diff; newRun(); setDiff(d); startRollPhase(); }
      break;
    case 'roll': updateRoll(dt); break;
    case 'battle':
      if (inRect(click, BTN_SPEED) || pressed.KeyF) { G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 4 : 1; click = null; }
      if (click && click.y > 40 && click.y < PANEL_Y - 2 && G.charges > 0) strike(click.x);
      else if (pressed.KeyQ && G.charges > 0) { const x = bestStrikeX(); if (x != null) strike(x); }
      if (G.hitstop > 0) { G.hitstop -= dt; break; }
      for (let i = 0; i < G.speed && G.mode === 'battle'; i++) updateBattle(dt);
      break;
    case 'cleared':
      G.deployT += dt;
      for (const u of G.units) { u.x += (u.homeX - u.x) * Math.min(1, dt * 2); u.walk += dt; }
      if (G.deployT > 1.0 && (click || pressed.Space || pressed.Enter)) {
        if (G.wave >= TOTAL_WAVES && !endless()) endRun(true); else offerRelics();
      }
      break;
    case 'branch':
      for (let i = 0; i < 2; i++) if (G.mode === 'branch' && (inRect(click, branchCard(i)) || pressed['Digit' + (i + 1)])) { chooseBranch(i); break; }
      break;
    case 'relic':
      G.relicChoices.forEach((r, i) => { if (G.mode === 'relic' && (inRect(click, relicCard(i)) || pressed['Digit' + (i + 1)])) takeRelic(r); });
      break;
    case 'shop':
      G.shop.forEach((it, i) => { if (inRect(click, shopCard(i)) || pressed['Digit' + (i + 1)]) buy(i); });
      if (inRect(click, BTN_LEAVE) || pressed.Enter || pressed.Space) leaveShop();
      break;
  }
}
function updateRoll(dt) {
  if (G.rolling > 0) {
    G.rolling -= dt;
    for (const d of G.dice) if (d.spin > 0) {
      d.spin -= dt; d.ang += d.vang * dt; d.hop = Math.abs(Math.sin(d.spin * 14)) * 8 * d.spin;
      if (d.spin <= 0) { d.v = d.target; d.ang = 0; d.hop = 0; SFX.diceLand(); }
      else if (Math.random() < dt * 14) { d.v = 1 + rnd(6); SFX.diceTick(); }
    }
    return;
  }
  for (let i = 0; i < G.dice.length; i++) {
    if (inRect(click, dieRect(i)) || pressed['Digit' + (i + 1)]) { G.dice[i].held = !G.dice[i].held; SFX.hold(G.dice[i].held); }
  }
  const canReroll = G.rerolls > 0 && G.dice.some(d => !d.held);
  if ((inRect(click, BTN_REROLL) || pressed.KeyR) && canReroll) { G.rerolls--; rollDice(false); }
  else if (inRect(click, BTN_GO) || pressed.Enter || pressed.Space) confirmRoll();
}

// ═════════════════════════ 그리기 ═════════════════════════
const FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
function text(s, x, y, size, color = '#fff', align = 'left', alpha = 1) {
  const k = scale;
  sctx.globalAlpha = alpha;
  sctx.font = `bold ${Math.round(size * k)}px ${FONT}`;
  sctx.textAlign = align; sctx.textBaseline = 'middle';
  sctx.lineWidth = Math.max(2, k * 0.9); sctx.strokeStyle = '#1a1c2c'; sctx.strokeText(s, x * k, y * k);
  sctx.fillStyle = color; sctx.fillText(s, x * k, y * k);
  sctx.globalAlpha = 1;
}
function box(r, fill, border = '#1a1c2c') { ctx.fillStyle = border; ctx.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2); ctx.fillStyle = fill; ctx.fillRect(r.x, r.y, r.w, r.h); }
function drawSprite(img, x, y, s = 1, alpha = 1) {
  if (img.hd) s *= img.k || 0.5;
  const w = img.width * s, h = img.height * s;
  ctx.globalAlpha = alpha; ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - h), w, h); ctx.globalAlpha = 1;
}
const PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] };
function drawDie(r, v, held, ang = 0, hop = 0) {
  const s = r.w, cx = r.x + s / 2, cy = r.y + s / 2 - (held ? 4 : 0) - hop;
  ctx.fillStyle = 'rgba(26,28,44,0.4)'; ctx.fillRect(Math.round(r.x + 1), Math.round(r.y + s + 1), s, 2);
  ctx.save(); ctx.translate(Math.round(cx), Math.round(cy)); if (ang) ctx.rotate(ang);
  ctx.fillStyle = '#1a1c2c'; ctx.fillRect(-s / 2 - 1, -s / 2 - 1, s + 2, s + 3);
  ctx.fillStyle = held ? '#ffcd75' : '#f4f4f4'; ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.fillStyle = held ? '#ef7d57' : '#94b0c2'; ctx.fillRect(-s / 2, s / 2 - 3, s, 3);
  ctx.fillStyle = v === 6 ? '#b13e53' : '#1a1c2c';
  const p = Math.max(3, Math.round(s / 6.5)), step = (s - 8 - p) / 2;
  for (const [px, py] of PIPS[v]) ctx.fillRect(Math.round(-s / 2 + 4 + px * step), Math.round(-s / 2 + 3 + py * step), p, p);
  ctx.restore();
}

function drawBackground() {
  const grad = ['#41a6f6', '#5ab3f7', '#73c1f8', '#8fd0f8'];
  for (let i = 0; i < 4; i++) { ctx.fillStyle = grad[i]; ctx.fillRect(0, i * 16, W, 16); }
  const now = performance.now() / 1000;
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 83 + now * (3 + i % 3)) % (W + 60)) - 30, cy = 8 + (i % 3) * 13;
    ctx.fillStyle = '#f4f4f4'; ctx.fillRect(Math.round(cx), cy + 3, 24, 5); ctx.fillRect(Math.round(cx) + 5, cy, 13, 4); ctx.fillStyle = '#d6e4ee'; ctx.fillRect(Math.round(cx), cy + 7, 24, 1);
  }
  ctx.fillStyle = '#566c86';
  for (let x = 0; x < W; x += 2) { const h = 20 + Math.sin(x / 31) * 8 + Math.sin(x / 13) * 4; ctx.fillRect(x, 70 - h, 2, h); }
  ctx.fillStyle = '#94b0c2';
  for (let x = 0; x < W; x += 2) { const h = 20 + Math.sin(x / 31) * 8 + Math.sin(x / 13) * 4; if (h > 27) ctx.fillRect(x, 70 - h, 2, 2); }
  ctx.fillStyle = '#257179';
  for (let x = 0; x < W; x += 2) { const h = 10 + Math.sin(x / 17 + 1) * 5 + Math.sin(x / 7) * 2; ctx.fillRect(x, 74 - h, 2, h); }
  for (let i = 0; i < 9; i++) drawSprite(TREE, 60 + i * 38 + (i % 2) * 9, 79 - (i % 3), 1);
  ctx.fillStyle = '#38b764'; ctx.fillRect(0, 76, W, PANEL_Y - 76);
  ctx.fillStyle = '#a05b3a'; ctx.fillRect(0, 88, W, 32);
  ctx.fillStyle = '#b86f45'; for (let x = 0; x < W; x += 11) ctx.fillRect(x + ((x * 7) % 5), 92 + ((x * 13) % 24), 3, 1);
  ctx.fillStyle = '#73464c'; ctx.fillRect(0, 88, W, 1); ctx.fillRect(0, 119, W, 1);
  ctx.fillStyle = '#a7f070'; for (let x = 0; x < W; x += 6) { ctx.fillRect(x + ((x * 3) % 4), 80 + ((x * 11) % 6), 1, 2); ctx.fillRect(x + ((x * 5) % 4), 122 + ((x * 7) % 5), 1, 2); }
  ctx.fillStyle = '#1a1c2c'; ctx.fillRect(0, PANEL_Y - 2, W, 2);
}

function drawBody(b, Q) {
  if (b.down > 0) { drawSprite(BONES, b.x, b.y, 1); return; }
  const spr = b.side === 0 ? UNIT_SPR[b.type] : ENEMY_SPR[b.type];
  let img;
  if (b.side === 0) img = spr[b.anim > 0 ? 1 : 0];
  else img = spr[b.anim > 0 ? 1 : Math.floor((b.walk || 0) * (b.fly ? 8 : 5)) % 2];
  if (b.hit > 0) img = tinted(img, '#ffffff');
  else if (b.slow > 0) img = tinted(img, '#73eff7');
  const ds = (img.hd || img.abs) ? 1 : (b.scale || 1), hs = img.hd ? (img.k || 0.5) : 1;
  const bob = b.fly ? 14 + Math.round(Math.sin(performance.now() / 120 + b.x) * 2) : Math.round(Math.abs(Math.sin((b.walk || 0) * 10)) * 1.5);
  ctx.fillStyle = 'rgba(26,28,44,0.25)';
  ctx.fillRect(Math.round(b.x - 6 * (b.scale || 1)), Math.round(b.y) - 1, Math.round(12 * (b.scale || 1)), 2);
  if (b.elite || (b.side === 0 && b.star >= 5)) {
    const glow = tinted(spr[0], b.elite ? '#b13e53' : '#ffcd75');
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawSprite(glow, b.x + ox, b.y - bob + oy, ds);
    if (b.side === 0 && Math.random() < 0.05) sparkle(b.x, b.y - 12, '#ffcd75');
  }
  // 공격 동작: 준비(뒤로 젖힘) → 내지르기(앞으로 쏠림) / 맞으면 찌그러짐
  const dir = b.side === 0 ? 1 : -1;
  let ox = 0, rot = 0, sx = 1, sy = 1;
  if (b.windup > 0) { const k = 1 - b.windup / (b.wupMax || WINDUP); ox = -dir * Math.round(2 * k); rot = -dir * 0.22 * k; sx = 1 - 0.08 * k; sy = 1 + 0.06 * k; }
  else if (b.swing > 0) { const k = b.swing / 0.18; ox = dir * Math.round(4 * k); rot = dir * 0.28 * k; sx = 1 + 0.12 * k; sy = 1 - 0.08 * k; }
  if (b.hurt > 0) { const k = b.hurt / 0.14; ox += -dir * Math.round(2 * k); sx *= 1 + 0.18 * k; sy *= 1 - 0.14 * k; }
  if (b.fly || b.boss) rot *= 0.4;
  if (ox || rot || sx !== 1 || sy !== 1) {
    const w = img.width * ds * hs, h = img.height * ds * hs;
    ctx.save(); ctx.translate(Math.round(b.x + ox), Math.round(b.y - bob)); ctx.rotate(rot); ctx.scale(sx, sy);
    ctx.drawImage(img, Math.round(-w / 2), -h, w, h); ctx.restore();
  } else drawSprite(img, b.x, b.y - bob, ds);
  const top = b.y - bob - img.height * ds * hs - 3;
  if (b.hp < b.maxHp && !b.boss) {
    const wbar = 14;
    ctx.fillStyle = '#1a1c2c'; ctx.fillRect(Math.round(b.x - wbar / 2) - 1, Math.round(top) - 1, wbar + 2, 4);
    ctx.fillStyle = b.side === 0 ? '#38b764' : '#b13e53';
    ctx.fillRect(Math.round(b.x - wbar / 2), Math.round(top), Math.round(wbar * Math.max(0, b.hp) / b.maxHp), 2);
  }
  if (b.side === 0 && b.star > 1) Q.push(() => text('★' + b.star, b.x, top - 3, 4.5, b.star >= 3 ? '#ffcd75' : '#f4f4f4', 'center'));
}

function render() {
  const Q = [];
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const sh = G.shake > 0 ? Math.round((Math.random() - 0.5) * 8 * Math.min(1, G.shake * 3)) : 0;
  const shy = (G.shake > 0 || G.shakeY > 0) ? Math.round((Math.random() - 0.5) * 6 * Math.min(1, Math.max(G.shake, G.shakeY) * 3)) : 0;
  ctx.save(); ctx.translate(sh, shy);
  drawBackground();
  drawSprite(CASTLE, CASTLE_X + CASTLE_W / 2, 119, 1);
  const hpR = G.castle / G.castleMax;
  if (hpR < 0.6) { ctx.fillStyle = '#1a1c2c'; ctx.fillRect(CASTLE_X + 10, 92, 1, 6); ctx.fillRect(CASTLE_X + 11, 97, 1, 5); ctx.fillRect(CASTLE_X + 12, 101, 2, 1); ctx.fillRect(CASTLE_X + 34, 86, 1, 5); ctx.fillRect(CASTLE_X + 33, 90, 1, 4); }
  if (hpR < 0.3) { ctx.fillStyle = '#1a1c2c'; ctx.fillRect(CASTLE_X + 20, 104, 1, 7); ctx.fillRect(CASTLE_X + 21, 110, 3, 1); ctx.fillRect(CASTLE_X + 6, 108, 4, 1);
    if (Math.random() < 0.3) G.fx.push({ kind: 'spark', x: CASTLE_X + 8 + Math.random() * 30, y: 84, vx: (Math.random() - 0.5) * 6, vy: -20, life: 0.8, color: '#566c86' }); }
  const flagW = Math.round(Math.sin(performance.now() / 150) * 1.5);
  ctx.fillStyle = '#73464c'; ctx.fillRect(CASTLE_X + 7, 70, 1, 13);
  ctx.fillStyle = '#b13e53'; ctx.fillRect(CASTLE_X + 8, 70, 7 + flagW, 4); ctx.fillStyle = '#ffcd75'; ctx.fillRect(CASTLE_X + 10, 71, 2, 2);

  const showPreview = ['roll', 'title'].includes(G.mode);
  if (showPreview) {
    const pv = G.army.map((a, i) => {
      const isR = !!UNITS[a.type].ranged, k = G.army.filter((o, j) => j < i && !!UNITS[o.type].ranged === isR).length;
      const lane = (k + (isR ? 1 : 0)) % 3;
      return { side: 0, type: a.type, star: a.star, x: (isR ? 74 : 118) - Math.floor(k / 3) * 26 - (lane === 1 ? 9 : 0), y: LANES[lane], hp: 1, maxHp: 1, anim: 0, walk: 0, hit: 0, slow: 0 };
    }).sort((a, b) => a.y - b.y);
    for (const b of pv) drawBody(b, Q);
    if (G.mode !== 'title' && (G.wave <= TOTAL_WAVES || endless())) {
      const entries = Object.entries(waveDef(G.wave));
      let x = W - 10;
      entries.slice().reverse().forEach(([t, n], j) => {
        const e = ENEMIES[t];
        const img = ENEMY_SMALL[t][Math.floor(performance.now() / 300 + j) % 2];
        const s = 1, iw = img.width * (img.hd ? (img.k || 0.5) : 1), ih = img.height * (img.hd ? (img.k || 0.5) : 1);
        const y = (e.boss ? LANES[2] : LANES[j % 3]) - (e.fly && !e.boss ? 12 : 0);
        x -= iw / 2;
        drawSprite(img, x, y, s, 0.95);
        const cx = x;
        Q.push(() => text(`×${n}`, cx + 8, y + 4, 5, '#f4f4f4', 'center'));
        if (inRect(mouse, { x: x - iw / 2, y: y - ih, w: iw, h: ih }) && ENEMY_TIP[t]) Q.push(() => text(ENEMY_TIP[t], W / 2, PANEL_Y - 8, 5.5, '#ffcd75', 'center'));
        x -= iw / 2 + 8;
      });
      Q.push(() => text(`다음 적 (웨이브 ${G.wave}) · 마우스를 올리면 설명`, W - 6, 26, 5, '#ffcd75', 'right'));
    }
  }
  const bodies = [...G.units, ...G.foes].sort((a, b) => (a.fly ? 1 : 0) - (b.fly ? 1 : 0) || a.y - b.y);
  for (const b of bodies) drawBody(b, Q);
  for (const b of G.foes) if (b.boss && b.x < W) {
    const r = { x: W / 2 - 80, y: 38, w: 160, h: 5 };
    box(r, '#333c57'); ctx.fillStyle = '#b13e53'; ctx.fillRect(r.x, r.y, Math.round(r.w * Math.max(0, b.hp) / b.maxHp), r.h);
    Q.push(() => text(ENEMIES[b.type].name, W / 2, 32, 6, '#ef7d57', 'center'));
  }
  for (const s of G.shots) {
    if (s.kind === 'orb') { ctx.fillStyle = s.color; ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 4, 4); ctx.fillStyle = '#f4f4f4'; ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 2, 2); }
    else if (s.kind === 'stone') { ctx.fillStyle = '#1a1c2c'; ctx.fillRect(Math.round(s.x) - 3, Math.round(s.y) - 3, 6, 6); ctx.fillStyle = '#94b0c2'; ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 4, 4); }
    else {
      ctx.save(); ctx.translate(Math.round(s.x), Math.round(s.y)); ctx.rotate(s.ang || 0);
      ctx.fillStyle = '#f4f4f4'; ctx.fillRect(-4, 0, 8, 1); ctx.fillStyle = '#a05b3a'; ctx.fillRect(-5, -1, 2, 3); ctx.fillStyle = '#94b0c2'; ctx.fillRect(3, -1, 2, 3);
      ctx.restore();
    }
  }
  for (const f of G.fx) {
    if (f.kind === 'spark') { ctx.fillStyle = f.color; ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2); }
    else if (f.kind === 'star') { ctx.globalAlpha = Math.min(1, f.life * 2); ctx.fillStyle = f.color; ctx.fillRect(Math.round(f.x), Math.round(f.y) - 1, 1, 3); ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y), 3, 1); ctx.globalAlpha = 1; }
    else if (f.kind === 'flame') { ctx.fillStyle = f.life > 0.5 ? '#ffcd75' : f.life > 0.25 ? '#ef7d57' : '#b13e53'; const s = 2 + Math.round(f.life * 6); ctx.fillRect(Math.round(f.x), Math.round(f.y), s, s); }
    else if (f.kind === 'corpse') { ctx.save(); ctx.globalAlpha = Math.min(1, f.life * 2); const hs = f.img.hd ? (f.img.k || 0.5) : 1; ctx.translate(Math.round(f.x), Math.round(f.y - f.img.height * hs)); ctx.rotate(f.rot); const w = f.img.width * f.s * hs, h = f.img.height * f.s * hs; ctx.drawImage(tinted(f.img, '#94b0c2'), -w / 2, -h / 2, w, h); ctx.restore(); }
    else if (f.kind === 'coin') { if (f.t > 0) { const k = Math.min(1, f.t / 0.9), e2 = k * k; const x = f.sx + (90 - f.sx) * e2, y = f.sy + (10 - f.sy) * e2 - Math.sin(k * Math.PI) * 10; ctx.drawImage(COIN, Math.round(x) - 2, Math.round(y) - 2); } }
    else if (f.kind === 'bolt') {
      const k = f.life / 0.35; ctx.fillStyle = k > 0.5 ? '#f4f4f4' : '#ffcd75';
      let bx = f.x; let seed = f.seed;
      for (let y = -10; y < LANES[2]; y += 6) { seed = (seed * 9301 + 49297) % 233280; const nx = f.x + (seed / 233280 - 0.5) * 14; ctx.fillRect(Math.round(Math.min(bx, nx)) - 1, y, Math.round(Math.abs(nx - bx)) + 3, 7); bx = nx; }
      ctx.globalAlpha = k * 0.5; ctx.fillRect(Math.round(f.x) - 14, 0, 28, LANES[2]); ctx.globalAlpha = 1;
    }
    else if (f.kind === 'slash') {
      // 초승달 모양 궤적: 위에서 앞으로 휘두름
      const k = 1 - f.life / f.max, a0 = -1.9, a1 = a0 + 0.6 + k * 2.2;
      ctx.globalAlpha = Math.min(1, f.life / f.max * 2); ctx.strokeStyle = f.color; ctx.lineWidth = f.w;
      ctx.beginPath();
      if (f.dir > 0) ctx.arc(f.x, f.y, f.r, a0, a1); else ctx.arc(f.x, f.y, f.r, Math.PI - a1, Math.PI - a0);
      ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = '#ffcd75'; ctx.beginPath();
      if (f.dir > 0) ctx.arc(f.x, f.y, f.r - 2, a1 - 0.8, a1); else ctx.arc(f.x, f.y, f.r - 2, Math.PI - a1, Math.PI - a1 + 0.8);
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    else if (f.kind === 'thrust') {
      const k = 1 - f.life / f.max, len = Math.round(f.len * Math.min(1, k * 3));
      ctx.globalAlpha = Math.min(1, f.life / f.max * 2); ctx.fillStyle = f.color;
      const x0 = f.dir > 0 ? Math.round(f.x) : Math.round(f.x) - len; ctx.fillRect(x0, Math.round(f.y), len, 1);
      ctx.fillStyle = '#94b0c2'; ctx.fillRect(x0 + (f.dir > 0 ? 0 : 4), Math.round(f.y) - 2, len - 4, 1); ctx.fillRect(x0 + (f.dir > 0 ? 0 : 4), Math.round(f.y) + 2, len - 4, 1);
      ctx.globalAlpha = 1;
    }
    else if (f.kind === 'claw') {
      ctx.globalAlpha = Math.min(1, f.life / f.max * 2); ctx.fillStyle = '#ef7d57';
      const k = 1 - f.life / f.max, L = Math.round(10 * f.s * Math.min(1, k * 2.5));
      for (let i = -1; i <= 1; i++) for (let j = 0; j < L; j++) ctx.fillRect(Math.round(f.x - f.dir * (j - 4) + i * 4), Math.round(f.y - 5 + j), 1, 1);
      ctx.globalAlpha = 1;
    }
    else if (f.kind === 'flashpt') {
      const k = f.life / f.max, r = Math.max(1, Math.round(f.r * k));
      ctx.fillStyle = f.color; ctx.fillRect(Math.round(f.x) - r, Math.round(f.y), r * 2 + 1, 1); ctx.fillRect(Math.round(f.x), Math.round(f.y) - r, 1, r * 2 + 1);
      ctx.fillStyle = '#f4f4f4'; ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y) - 1, 3, 3);
    }
    else if (f.kind === 'burst') {
      // 타격 불꽃: 가운데 흰 덩어리 + 뻗는 선
      const k = 1 - f.life / f.max, r = f.r * (0.5 + k * 0.7), x = Math.round(f.x), y = Math.round(f.y);
      ctx.fillStyle = k < 0.35 ? '#f4f4f4' : f.color;
      const c = Math.max(1, Math.round(3 * (1 - k))); ctx.fillRect(x - c, y - 1, c * 2 + 1, 3); ctx.fillRect(x - 1, y - c, 3, c * 2 + 1);
      ctx.fillStyle = f.color;
      for (let i = 0; i < 6; i++) { const ang = f.seed + i * 1.047; for (let d = Math.round(r * 0.45); d < r; d++) ctx.fillRect(Math.round(x + Math.cos(ang) * d), Math.round(y + Math.sin(ang) * d * 0.8), 1, 1); }
    }
    else if (f.kind === 'ring') { ctx.globalAlpha = Math.max(0, f.life * 2.5); ctx.strokeStyle = f.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(f.x, f.y, Math.max(1, f.r), Math.max(1, f.r * 0.45), 0, 0, 6.28); ctx.stroke(); ctx.globalAlpha = 1; }
  }
  ctx.restore();

  // 위쪽 정보
  const cb = { x: 6, y: 5, w: 76, h: 7 };
  if (G.mode !== 'title') {
  box(cb, '#333c57'); ctx.fillStyle = '#b13e53'; ctx.fillRect(cb.x, cb.y, Math.round(cb.w * G.castle / G.castleMax), cb.h);
  ctx.fillStyle = '#ef7d57'; ctx.fillRect(cb.x, cb.y, Math.round(cb.w * G.castle / G.castleMax), 2);
  let rx = 6;
  const relicRects = [];
  rx = 112;
  for (const r of RELICS) for (let k = 0; k < (G.relics[r.id] || 0); k++) { ctx.drawImage(RELIC_ICON[r.icon], rx, 16); relicRects.push({ r, x: rx, y: 16, w: 10, h: 10 }); rx += 12; }
  for (const rr of relicRects) if (inRect(mouse, rr)) Q.push(() => text(`${rr.r.name}: ${rr.r.desc}`, 6, 32, 5, '#ffcd75'));
  box(BTN_PAUSE, '#333c57', '#94b0c2'); ctx.fillStyle = '#f4f4f4'; ctx.fillRect(BTN_PAUSE.x + 4, BTN_PAUSE.y + 3, 2, 6); ctx.fillRect(BTN_PAUSE.x + 8, BTN_PAUSE.y + 3, 2, 6);
  box(BTN_MUTE, '#333c57', '#94b0c2');
  ctx.fillStyle = muted ? '#566c86' : '#ffcd75'; ctx.fillRect(BTN_MUTE.x + 3, BTN_MUTE.y + 4, 3, 4); ctx.fillRect(BTN_MUTE.x + 6, BTN_MUTE.y + 2, 2, 8);
  if (!muted) ctx.fillRect(BTN_MUTE.x + 10, BTN_MUTE.y + 3, 1, 6); else { ctx.fillStyle = '#b13e53'; ctx.fillRect(BTN_MUTE.x + 9, BTN_MUTE.y + 5, 3, 2); }
  ctx.drawImage(COIN, 86, 15);
  Q.push(() => {
    text(`${G.gold}`, 93, 17.5, 6, '#ffcd75');
    if (G.comboShow) text(`${G.comboShow.n} 연속 처치!`, W - 8, 46, 6 + Math.min(6, G.comboShow.n * 0.5), G.comboShow.n >= 10 ? '#ef7d57' : '#ffcd75', 'right', Math.min(1, G.comboShow.t * 3));
    text(`성 ${Math.ceil(G.castle)}/${G.castleMax}`, 86, 9, 6, '#f4f4f4');
    text(endless() ? `무한 · 웨이브 ${G.wave}` : `웨이브 ${Math.min(G.wave, TOTAL_WAVES)} / ${TOTAL_WAVES}`, W / 2, 9, 9, '#f4f4f4', 'center');
  });
  }

  // 아래 판
  ctx.fillStyle = '#3a2e3f'; ctx.fillRect(0, PANEL_Y, W, H - PANEL_Y);
  ctx.fillStyle = '#4a3a4f'; for (let x = 0; x < W; x += 16) ctx.fillRect(x, PANEL_Y, 15, 1);
  if (G.mode === 'roll') renderRollPanel(Q);
  if (G.mode === 'battle' || G.mode === 'cleared') renderBattlePanel(Q);
  if (G.mode === 'relic') renderRelic(Q);
  if (G.mode === 'branch') renderBranch(Q);
  if (G.mode === 'shop') renderShop(Q);
  if (G.mode === 'title') renderTitle(Q);
  if (G.mode === 'over' || G.mode === 'win') renderEnd(Q);
  if (G.banner && G.mode !== 'branch') {
    const k = Math.min(1, (1.6 - G.banner.t) * 6);
    Q.push(() => text(G.banner.text, W / 2, 56, 7 + 7 * k, '#ffcd75', 'center', Math.min(1, G.banner.t * 2)));
  }
  if (G.flash > 0) { ctx.fillStyle = `rgba(244,244,244,${G.flash})`; ctx.fillRect(0, 0, W, H); }
  const overlay = helpPage >= 0 || paused || metaOpen;
  if (overlay) { Q.length = 0; if (helpPage >= 0) renderHelp(Q); else if (metaOpen) renderMeta(Q); else renderPause(Q); }

  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(buf, 0, 0, screen.width, screen.height);
  if (!overlay) for (const t of G.texts) text(t.s, t.x, t.y, t.size, t.color, 'center', Math.min(1, t.life * 3));
  for (const f of Q) f();
}

function renderRollPanel(Q) {
  for (let i = 0; i < G.dice.length; i++) {
    const r = dieRect(i), d = G.dice[i];
    drawDie(r, d.v, d.held, d.spin > 0 ? d.ang : 0, d.hop);
    if (inRect(mouse, r) && G.rolling <= 0) { ctx.strokeStyle = '#ffcd75'; ctx.lineWidth = 1; ctx.strokeRect(r.x - 2.5, r.y - 2.5 - (d.held ? 4 : 0), r.w + 5, r.h + 5); }
    if (G.rolling <= 0) {
      const u = FACE_UNIT[d.v];
      Q.push(() => text(u ? UNITS[u].name : (has('crown') ? '왕관' : '수리'), r.x + r.w / 2, r.y + r.h + 7, 4.5, d.v === 6 ? '#ef7d57' : d.held ? '#ffcd75' : '#94b0c2', 'center'));
    }
  }
  const canReroll = G.rerolls > 0 && G.dice.some(d => !d.held) && G.rolling <= 0;
  box(BTN_REROLL, canReroll ? '#3b5dc9' : '#333c57', canReroll ? '#f4f4f4' : '#566c86');
  box(BTN_GO, '#b13e53', '#ffcd75');
  const res = evaluateDice(G.dice.map(d => d.v));
  const px = 200, pr = { x: px, y: PANEL_Y + 6, w: W - px - 6, h: H - PANEL_Y - 12 };
  box(pr, '#262036', '#566c86');
  Q.push(() => {
    text('주사위를 눌러 고정하고, 나머지만 다시 굴려요', 12, PANEL_Y + 8, 5, '#ffcd75');
    text(`다시 굴리기 (${G.rerolls})`, BTN_REROLL.x + BTN_REROLL.w / 2, BTN_REROLL.y + 10, 6.5, canReroll ? '#f4f4f4' : '#94b0c2', 'center');
    text('출전!', BTN_GO.x + BTN_GO.w / 2, BTN_GO.y + 10, 8, '#ffcd75', 'center');
    text('숫자키 고정 · R 다시 · Enter 출전 · M 소리', 12, H - 4, 4.2, '#94b0c2');
    text('이번에 얻는 것', px + 6, PANEL_Y + 14, 5.5, '#73eff7');
    if (G.rolling <= 0) res.lines.slice(0, 8).forEach((l, i) => text(l.t, px + 6, PANEL_Y + 24 + i * 8, 5, l.c));
    text('내 병사', px + 100, PANEL_Y + 14, 5.5, '#73eff7');
    if (!G.army.length) text('아직 없음', px + 100, PANEL_Y + 24, 5, '#94b0c2');
    G.army.forEach((a, i) => { text(armyLabel(a), px + 100, PANEL_Y + 24 + i * 8, 5, a.star >= 3 ? '#ffcd75' : '#f4f4f4'); if (a.trait) text(TRAIT[a.trait].name, W - 10, PANEL_Y + 24 + i * 8, 4.5, '#73eff7', 'right'); });
  });
  G.army.forEach((a, i) => {
    const r = { x: px + 98, y: PANEL_Y + 20 + i * 8, w: 80, h: 8 };
    if (inRect(mouse, r)) Q.push(() => text(`${a.star >= 3 && a.branch != null ? BRANCHES[a.type][a.branch].name + ': ' + BRANCHES[a.type][a.branch].desc : UNITS[a.type].name + ' ★3: 두 갈래 중 하나를 고름'}${a.trait ? ' · ' + TRAIT[a.trait].name + ': ' + TRAIT[a.trait].desc : ''}`, W / 2, PANEL_Y - 8, 5.5, '#ffcd75', 'center'));
  });
}
function renderMana(Q, x, y) {
  const r = { x, y, w: 120, h: 8 };
  box(r, '#262036', '#94b0c2');
  ctx.fillStyle = '#41a6f6'; ctx.fillRect(r.x, r.y, Math.round(r.w * G.mana / manaMax()), r.h);
  for (let i = 0; i < G.maxCharges; i++) {
    const on = i < G.charges, bx = r.x + r.w + 6 + i * 14;
    ctx.drawImage(on ? RELIC_ICON.bolt : tinted(RELIC_ICON.bolt, '#566c86'), bx, r.y - 1);
  }
  Q.push(() => text(G.charges > 0 ? '번개 준비! 전장을 누르거나 Q' : '번개 충전 (적을 처치하면 차요)', r.x, r.y - 6, 5, G.charges > 0 ? (Math.floor(performance.now() / 250) % 2 ? '#ffcd75' : '#f4f4f4') : '#94b0c2'));
}
function renderShop(Q) {
  ctx.fillStyle = 'rgba(26,28,44,0.8)'; ctx.fillRect(0, 0, W, H);
  G.shop.forEach((it, i) => {
    const c = shopCard(i), hover = inRect(mouse, c), can = !it.sold && G.gold >= it.cost;
    box(c, it.sold ? '#1a1c2c' : hover ? '#3b3050' : '#262036', it.sold ? '#333c57' : can ? '#ffcd75' : '#566c86');
    const ic = it.sold ? tinted(RELIC_ICON[it.icon], '#333c57') : RELIC_ICON[it.icon];
    ctx.drawImage(ic, Math.round(c.x + c.w / 2 - 12), c.y + 10, 24, 24);
    Q.push(() => {
      text(it.name, c.x + c.w / 2, c.y + 46, 6.5, it.sold ? '#566c86' : '#ffcd75', 'center');
      wrap(it.desc, 12).forEach((ln, k) => text(ln, c.x + c.w / 2, c.y + 58 + k * 8, 5, it.sold ? '#566c86' : '#f4f4f4', 'center'));
      text(it.sold ? '구매함' : `금화 ${it.cost}`, c.x + c.w / 2, c.y + 84, 6, it.sold ? '#566c86' : can ? '#ffcd75' : '#b13e53', 'center');
      text(`${i + 1}`, c.x + 6, c.y + 7, 5, '#94b0c2', 'center');
    });
  });
  box(BTN_LEAVE, '#b13e53', '#ffcd75');
  Q.push(() => {
    text(`상점 · 금화 ${G.gold}`, W / 2, 38, 10, '#ffcd75', 'center');
    text(`다음 웨이브로 ▶`, BTN_LEAVE.x + BTN_LEAVE.w / 2, BTN_LEAVE.y + 10, 7, '#ffcd75', 'center');
  });
}
function renderBattlePanel(Q) {
  if (G.mode === 'battle') {
    box(BTN_SPEED, '#333c57', '#f4f4f4');
    Q.push(() => text(`${G.speed}배속 (F)`, BTN_SPEED.x + BTN_SPEED.w / 2, BTN_SPEED.y + 7, 5, '#ffcd75', 'center'));
  }
  Q.push(() => {
    if (G.mode === 'battle') text(`전투 중 · 남은 적 ${G.foes.length}`, W / 2, PANEL_Y + 14, 8, '#f4f4f4', 'center');
    else {
      text(`웨이브 ${G.wave} 막아냄!`, W / 2, PANEL_Y + 16, 11, '#ffcd75', 'center');
      text(`보상 금화 +${G.clearBonus || 0}${G.interest ? ` · 이자 +${G.interest}` : ''}`, W / 2, PANEL_Y + 30, 6.5, '#ffcd75', 'center');
      if (G.deployT > 1) text(G.wave >= TOTAL_WAVES && !endless() ? '눌러서 마무리' : '눌러서 유물 고르기', W / 2, PANEL_Y + 42, 6.5, '#f4f4f4', 'center');
    }
    if (G.buff && G.mode === 'battle') text(`공격력 +${Math.round(G.buff * 100)}%`, W / 2, PANEL_Y + 27, 6, '#73eff7', 'center');
    G.army.forEach((a, i) => {
      const alive = G.mode !== 'battle' || G.units.some(u => u.type === a.type);
      text(`${armyLabel(a)}${a.trait ? ' · ' + TRAIT[a.trait].name : ''}`, 14 + (i % 3) * 62, PANEL_Y + 60 + Math.floor(i / 3) * 11, 4.5, alive ? (a.star >= 5 ? '#ffcd75' : '#f4f4f4') : '#566c86');
    });
  });
  if (G.mode === 'battle') renderMana(Q, 210, PANEL_Y + 62);
}
function renderRelic(Q) {
  ctx.fillStyle = 'rgba(26,28,44,0.78)'; ctx.fillRect(0, 0, W, H);
  G.relicChoices.forEach((r, i) => {
    const c = relicCard(i), hover = inRect(mouse, c);
    box(c, hover ? '#3b3050' : '#262036', hover ? '#ffcd75' : '#94b0c2');
    ctx.drawImage(RELIC_ICON[r.icon], Math.round(c.x + c.w / 2 - 15), c.y + 12 - (hover ? 2 : 0), 30, 30);
    Q.push(() => {
      text(r.name, c.x + c.w / 2, c.y + 56, 7, '#ffcd75', 'center');
      wrap(r.desc, 16).forEach((ln, k) => text(ln, c.x + c.w / 2, c.y + 70 + k * 9, 5.5, '#f4f4f4', 'center'));
      text(`${i + 1}`, c.x + 8, c.y + 8, 6, '#94b0c2', 'center');
    });
  });
  Q.push(() => text(`웨이브 ${G.wave} 승리! 유물을 하나 고르세요`, W / 2, 40, 10, '#f4f4f4', 'center'));
}
function renderBranch(Q) {
  ctx.fillStyle = 'rgba(26,28,44,0.8)'; ctx.fillRect(0, 0, W, H);
  const a = G.branchUnit; if (!a) return;
  BRANCHES[a.type].forEach((b, i) => {
    const c = branchCard(i), hover = inRect(mouse, c);
    box(c, hover ? '#3b3050' : '#262036', hover ? '#ffcd75' : '#94b0c2');
    drawSprite(UNIT_SPR[a.type][(Math.floor(performance.now() / 350) + i) % 2], c.x + c.w / 2, c.y + 40 - (hover ? 2 : 0), 1);
    Q.push(() => {
      text(b.name, c.x + c.w / 2, c.y + 54, 8, i ? '#ef7d57' : '#73eff7', 'center');
      wrap(b.desc, 22).forEach((ln, k) => text(ln, c.x + c.w / 2, c.y + 70 + k * 9, 5.5, '#f4f4f4', 'center'));
      text(`${i + 1}`, c.x + 8, c.y + 8, 6, '#94b0c2', 'center');
    });
  });
  Q.push(() => {
    text(`${UNITS[a.type].name} ★${a.star}! 갈래를 하나 고르세요`, W / 2, 36, 10, '#ffcd75', 'center');
    text(`${a.trait ? `특성: ${TRAIT[a.trait].name} (${TRAIT[a.trait].desc}) · ` : ''}고른 갈래는 이번 판 동안 유지`, W / 2, 176, 5.5, '#94b0c2', 'center');
  });
}
function wrap(s, n) {
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > n) { if (cur.trim()) lines.push(cur.trim()); cur = w; } else cur += ' ' + w; }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
function renderTitle(Q) {
  ctx.fillStyle = 'rgba(26,28,44,0.55)'; ctx.fillRect(0, 0, W, H);
  const t = performance.now() / 1000;
  for (let i = 0; i < 5; i++) {
    const v = 1 + ((i * 2 + Math.floor(t * 1.5)) % 6);
    drawDie({ x: W / 2 - 84 + i * 34, y: 98, w: 26, h: 26 }, v, i === 2, Math.sin(t * 2 + i) * 0.15, Math.abs(Math.sin(t * 3 + i)) * 4);
  }
  Q.push(() => {
    text('주사위 기사단', W / 2, 44, 22, '#ffcd75', 'center');
    text('DICE KNIGHTS', W / 2, 68, 8, '#73eff7', 'center');
    text('주사위를 굴려 병사를 뽑고, 몰려오는 괴물에게서 성을 지키세요', W / 2, 148, 6.5, '#f4f4f4', 'center');
    text('같은 눈이 많을수록 강한 병사 · 족보 · 유물 · 상점 · 번개 마법', W / 2, 161, 6.5, '#f4f4f4', 'center');
    DIFFS.forEach((d, i) => { const r = diffBtn(i); text(`${i + 1}. ${d.name}${Number(localStorage.getItem('dk_best_' + i) || 0) ? ` (최고 ${localStorage.getItem('dk_best_' + i)})` : ''}`, r.x + r.w / 2, r.y + 9, 6.5, d.color, 'center'); });
    text('난이도를 눌러 시작', W / 2, 206, 5.5, Math.floor(t * 2) % 2 ? '#ffcd75' : '#94b0c2', 'center');
    text('? 게임 방법 (H)', BTN_HELP.x + BTN_HELP.w / 2, BTN_HELP.y + 6.5, 5.5, '#73eff7', 'center');
    text(`✦ 강화소 (U) ${meta.dust}`, BTN_META.x + BTN_META.w / 2, BTN_META.y + 6.5, 5.5, '#ffcd75', 'center');
    text(VERSION, W - 6, 6, 4.5, '#566c86', 'right');
  });
  box(BTN_META, inRect(mouse, BTN_META) ? '#3b3050' : '#262036', '#ffcd75');
  box(BTN_HELP, inRect(mouse, BTN_HELP) ? '#3b3050' : '#262036', '#566c86');
  DIFFS.forEach((d, i) => { const r = diffBtn(i); box(r, inRect(mouse, r) ? '#3b3050' : '#262036', i === G.diff ? '#ffcd75' : '#566c86'); });
}
function renderEnd(Q) {
  ctx.fillStyle = 'rgba(26,28,44,0.72)'; ctx.fillRect(0, 0, W, H);
  const win = G.mode === 'win';
  Q.push(() => {
    text(win ? '성을 지켜냈다!' : '성이 무너졌다...', W / 2, 60, 18, win ? '#ffcd75' : '#ef7d57', 'center');
    text(`난이도 ${DIFFS[G.diff].name}`, W / 2, 78, 6, DIFFS[G.diff].color, 'center');
    text(`${win ? TOTAL_WAVES : G.wave - 1}웨이브 막음 · 처치 ${G.stats.kills} · 최고 ${G.best}웨이브${G.newBest ? ' (새 기록!)' : ''}`, W / 2, 92, 7, '#f4f4f4', 'center');
    text(`별가루 +${G.dustGain || 0} (모은 별가루 ${meta.dust}) · 처음 화면의 강화소에서 사용`, W / 2, 120, 6, '#73eff7', 'center');
    const rel = RELICS.filter(r => G.relics[r.id]).map(r => r.name).join(', ');
    if (rel) text(`유물: ${rel}`, W / 2, 106, 5.5, '#94b0c2', 'center');
    if (G.deployT > 1.2) { text('눌러서 다시 시작', W / 2, 140, 8, '#ffcd75', 'center'); text('Esc: 처음 화면 (난이도 바꾸기)', W / 2, 156, 5.5, '#94b0c2', 'center'); }
  });
}

// ═════════════════════════ 일시정지 · 게임 방법 ═════════════════════════
const VERSION = 'v1.5';
const HELP_PAGES = 3;
function renderMeta(Q) {
  ctx.fillStyle = '#1a1c2c'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#262036'; ctx.fillRect(8, 8, W - 16, H - 16);
  META.forEach((m, i) => {
    const r = metaRow(i), lv = metaLv(m.id), max = lv >= m.cost.length, can = !max && meta.dust >= m.cost[lv];
    box(r, inRect(mouse, r) && can ? '#3b3050' : '#2e2640', max ? '#38b764' : can ? '#ffcd75' : '#566c86');
    for (let k = 0; k < m.cost.length; k++) { ctx.fillStyle = k < lv ? '#ffcd75' : '#333c57'; ctx.fillRect(r.x + r.w - 92 + k * 7, r.y + 5, 5, 5); }
    Q.push(() => {
      text(`${i + 1}. ${m.name}`, r.x + 6, r.y + 8, 6, max ? '#a7f070' : '#f4f4f4');
      text(m.desc, r.x + 92, r.y + 8, 5.5, '#94b0c2');
      text(max ? '완료' : `✦ ${m.cost[lv]}`, r.x + r.w - 6, r.y + 8, 6, max ? '#a7f070' : can ? '#ffcd75' : '#ef7d57', 'right');
    });
  });
  box({ x: W / 2 - 40, y: 196, w: 80, h: 13 }, '#262036', '#94b0c2');
  Q.push(() => {
    text('강화소', 20, 24, 10, '#ffcd75');
    text(`별가루 ✦ ${meta.dust}  ·  판이 끝날 때 막은 웨이브와 보스로 모여요`, W - 20, 24, 5.5, '#73eff7', 'right');
    text('닫기 (Esc)', W / 2, 202.5, 5.5, '#f4f4f4', 'center');
  });
}
function renderPause(Q) {
  ctx.fillStyle = 'rgba(26,28,44,0.78)'; ctx.fillRect(0, 0, W, H);
  for (const b of PAUSE_BTNS) box(b, inRect(mouse, b) ? '#3b3050' : '#262036', '#ffcd75');
  Q.push(() => {
    text('일시정지', W / 2, 66, 14, '#ffcd75', 'center');
    for (const b of PAUSE_BTNS) text(b.label, b.x + b.w / 2, b.y + 10, 6.5, '#f4f4f4', 'center');
  });
}
function renderHelp(Q) {
  ctx.fillStyle = '#1a1c2c'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#262036'; ctx.fillRect(8, 8, W - 16, H - 16);
  const L = [];
  if (helpPage === 0) {
    L.push(['주사위 → 병사', 22, 10, '#ffcd75']);
    const types = ['farmer', 'spear', 'archer', 'knight', 'mage'];
    types.forEach((t, i) => {
      const x = 24 + i * 72, y = 74;
      drawDie({ x: x, y: 32, w: 16, h: 16 }, i + 1, false);
      drawSprite(UNIT_SPR[t][Math.floor(performance.now() / 400 + i) % 2], x + 30, y, 1);
      L.push([UNITS[t].name, 40, 7, '#f4f4f4', x + 21, 'left']);
      L.push([UNITS[t].ranged ? '원거리' : '근접', 86, 5, '#94b0c2', x + 30, 'center']);
      L.push([UNITS[t].skill.replace('★3: ', ''), 96, 4.5, '#a7f070', x + 30, 'center', 66]);
    });
    drawDie({ x: 24, y: 120, w: 18, h: 18 }, 6, false);
    L.push(['6은 성벽 수리 (+8씩)', 127, 6, '#ef7d57', 48]);
    L.push(['처음 보는 병사는 주사위 1개로도 합류해요. 이미 있는 병사는 같은 눈 2개부터 ★이 올라요.', 152, 5.5, '#f4f4f4']);
    L.push(['★3이 되면 두 갈래 중 하나를 골라요(초록 글씨는 첫 번째 갈래). ★5는 전설!', 166, 5.5, '#f4f4f4']);
    L.push(['병사는 합류할 때 특성(흡혈·질풍·거인 등)이 하나 무작위로 붙어요. 상점 부적으로 다시 뽑기', 180, 5.5, '#73eff7']);
  } else if (helpPage === 1) {
    L.push(['족보와 굴리기', 22, 10, '#ffcd75']);
    const rows = [
      ['누른 주사위는 고정, 나머지만 다시 굴려요 (기본 2번). 다 고르면 출전!', '#f4f4f4'],
      ['스트레이트 (1~5 또는 2~6): 내 병사 모두 ★+1, 공격력 +30%', '#73eff7'],
      ['풀하우스 (3개 + 2개): 두 병사 모두 ★+1 더', '#73eff7'],
      ['6 세 개 = 왕의 축복: 모두 ★+1   ·   같은 눈 5개: 성 완전 회복', '#73eff7'],
      ['웨이브를 막으면 유물 3개 중 1개 + 상점. 남긴 금화 10개마다 이자 +1 (최대 5)', '#f4f4f4'],
      ['정예 적(붉은 테두리)은 강하지만 금화를 3배 줘요. 5웨이브·10웨이브는 보스!', '#ef7d57'],
      ['판이 끝나면 별가루가 모여요. 처음 화면의 강화소(U)에서 영구 강화 · 무한 모드는 끝없이!', '#ffcd75'],
    ];
    rows.forEach(([t, c], i) => L.push([t, 44 + i * 22, 6, c]));
  } else {
    L.push(['전투 중 조작', 22, 10, '#ffcd75']);
    const rows = [
      ['병사는 알아서 싸워요. 적을 처치하면 번개가 충전돼요', '#f4f4f4'],
      ['번개: 전장을 누르거나 Q (가장 많이 모인 곳에 자동)', '#ffcd75'],
      ['F 또는 오른쪽 위 버튼: 1·2·4배속', '#f4f4f4'],
      ['Esc 또는 P: 일시정지   ·   M: 소리 끄기', '#f4f4f4'],
      ['숫자키로 주사위·유물·상품 고르기, Enter로 진행', '#94b0c2'],
      ['큰 적은 치명타(노란 숫자)와 번개로 빠르게 잡아요. 행운을 빌어요!', '#a7f070'],
    ];
    rows.forEach(([t, c], i) => L.push([t, 44 + i * 22, 6, c]));
  }
  Q.push(() => {
    for (const [t, y, sz, c, x, al, maxW] of L) {
      if (maxW) { // 짧은 줄로 나누기
        sctx.font = `bold ${Math.round(sz * scale)}px ${FONT}`;
        const words = t.split(' '); let line = '', yy = y;
        for (const w of words) { const tryL = line ? line + ' ' + w : w; if (sctx.measureText(tryL).width / scale > maxW && line) { text(line, x, yy, sz, c, al); line = w; yy += sz + 2; } else line = tryL; }
        if (line) text(line, x, yy, sz, c, al);
      } else text(t, x ?? 22, y, sz, c, al || 'left');
    }
    text(`${helpPage + 1} / ${HELP_PAGES}  ·  ${helpPage < HELP_PAGES - 1 ? '눌러서 다음' : '눌러서 닫기'}  ·  Esc 닫기`, W - 18, 198, 5.5, '#94b0c2', 'right');
  });
}

// ═════════════════════════ 메인 루프 ═════════════════════════
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render();
  pressed = {}; click = null;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__game = { TUNE, waveDef, META, buyMeta, get meta() { return meta; }, chooseBranch, BRANCHES, TRAITS, strike, bestStrikeX, buy, leaveShop, setDiff, get G() { return G; }, update, newRun, startRollPhase, confirmRoll, evaluateDice, takeRelic, offerRelics, RELICS };

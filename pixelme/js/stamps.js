// ─────────────────────────────────────────────
//  PixelMe · 이모티콘용 도트 장식(하트·별·땀 등)과 도트 글씨
// ─────────────────────────────────────────────
const K = "#181425";
const PAL = { K, W: "#ffffff", R: "#ff4d6d", r: "#ff8fa3", Y: "#ffd23f", y: "#fff1a8", B: "#4cc9f0", b: "#a9e8ff", G: "#3ec46d", O: "#ff9f1c", P: "#c77dff", D: "#5a6b86" };

const S = (rows) => rows;
export const STAMPS = {
  heart: S([
    ".KK.KK.",
    "KRrKRRK",
    "KRRRRRK",
    ".KRRRK.",
    "..KRK..",
    "...K...",
  ]),
  bigHeart: S([
    "..KKK...KKK..",
    ".KRrrK.KRRRK.",
    "KRrWRRKRRRRRK",
    "KRrRRRRRRRRRK",
    "KRRRRRRRRRRRK",
    ".KRRRRRRRRRK.",
    "..KRRRRRRRK..",
    "...KRRRRRK...",
    "....KRRRK....",
    ".....KRK.....",
    "......K......",
  ]),
  star: S([
    "...K...",
    "..KYK..",
    "KKKYKKK",
    "KYYyYYK",
    ".KYYYK.",
    "KYK.KYK",
    "KK...KK",
  ]),
  sparkle: S([
    "..W..",
    "..W..",
    "WWYWW",
    "..W..",
    "..W..",
  ]),
  excl: S([
    "KKK",
    "KRK",
    "KRK",
    "KRK",
    "KRK",
    "KKK",
    "KRK",
    "KKK",
  ]),
  question: S([
    ".KKKK.",
    "KBBBBK",
    "KBKKBK",
    "KK.KBK",
    "..KBK.",
    "..KBK.",
    "..KKK.",
    "..KBK.",
    "..KKK.",
  ]),
  sweat: S([
    "..K.",
    ".KbK",
    "KbBK",
    "KBBK",
    ".KK.",
  ]),
  tear: S([
    ".K.",
    "KbK",
    "KBK",
    ".K.",
  ]),
  anger: S([
    ".KK.KK.",
    "KRRKRRK",
    "KRK.KRK",
    ".K...K.",
    "KRK.KRK",
    "KRRKRRK",
    ".KK.KK.",
  ]),
  z: S([
    "KKKKK",
    "KWWWK",
    "KKKWK",
    ".KWK.",
    "KWKKK",
    "KWWWK",
    "KKKKK",
  ]),
  check: S([
    "......KK",
    ".....KGK",
    "KK..KGK.",
    "KGKKGK..",
    ".KGGK...",
    "..KK....",
  ]),
  moon: S([
    "..KKK.",
    ".KYYK.",
    "KYYK..",
    "KYYK..",
    "KYYK..",
    ".KYYK.",
    "..KKK.",
  ]),
  note: S([
    "...KKK",
    "...KPK",
    "...K.K",
    "...K..",
    ".KKK..",
    "KPPK..",
    ".KK...",
  ]),
  dust: S([
    ".WW.",
    "WWWW",
    ".WW.",
  ]),
  blush: S([
    "rr",
  ]),
};

// 낮은 해상도 캔버스(ctx)에 장식 찍기
export function stamp(ctx, name, x, y, { flip = false, alpha = 1 } = {}) {
  const rows = STAMPS[name];
  if (!rows) return;
  ctx.globalAlpha = alpha;
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[flip ? row.length - 1 - i : i];
      if (ch === ".") continue;
      ctx.fillStyle = PAL[ch] || ch;
      ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
    }
  });
  ctx.globalAlpha = 1;
}
export const stampSize = (name) => ({ w: STAMPS[name][0].length, h: STAMPS[name].length });

// ── 도트 글씨: 작은 크기로 그린 뒤 반투명을 없애고 테두리를 둘러 또렷하게 ──
import { GALMURI11_BOLD } from "./font-data.js";
const FONT = '"PixelMeGalmuri", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
let fontReady = null;
// 도트 글꼴(갈무리11) 불러오기. 실패하면 기본 글꼴로 그림
export function loadFont() {
  if (!fontReady) {
    fontReady = (async () => {
      try {
        const f = new FontFace("PixelMeGalmuri", `url(${GALMURI11_BOLD})`);
        document.fonts.add(await f.load());
      } catch (e) { console.warn("도트 글꼴을 못 불러옴", e); }
    })();
  }
  return fontReady;
}
// size 는 12의 배수일 때 가장 또렷함 (갈무리11은 12px 기준 도트 글꼴)
export function pixelText(text, size = 12, fill = "#ffffff", stroke = K, weight = 400) {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  ctx.font = `${weight} ${size}px ${FONT}`;
  const w = Math.ceil(ctx.measureText(text).width) + 4, h = Math.ceil(size * 1.35) + 4;
  c.width = w; c.height = h;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#000";
  ctx.fillText(text, 2, h / 2 + 1);
  const id = ctx.getImageData(0, 0, w, h), d = id.data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = d[i * 4 + 3] >= 110 ? 1 : 0;
  const fc = hexRgb(fill), sc = hexRgb(stroke);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, p = i * 4;
    if (mask[i]) { d[p] = fc[0]; d[p + 1] = fc[1]; d[p + 2] = fc[2]; d[p + 3] = 255; continue; }
    let edge = false;
    for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < w && Y < h && mask[Y * w + X]) { edge = true; break; }
    }
    if (edge && stroke) { d[p] = sc[0]; d[p + 1] = sc[1]; d[p + 2] = sc[2]; d[p + 3] = 255; } else d[p + 3] = 0;
  }
  ctx.putImageData(id, 0, 0);
  return trimCanvas(c);
}

function trimCanvas(c) {
  const ctx = c.getContext("2d"), { width: w, height: h } = c, d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return c;
  const o = document.createElement("canvas");
  o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext("2d").drawImage(c, -x0, -y0);
  return o;
}

export function hexRgb(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); }

// ─────────────────────────────────────────────
//  PixelMe · 도트 한 장으로 애니메이션 만들기
//  몸통(위)과 다리(아래)를 나누고, 다리를 두 쪽으로 갈라
//  들어 올리기 · 앞뒤로 벌리기 · 몸통 눌림으로 걷기를 만듭니다.
// ─────────────────────────────────────────────
import { makeImg, addOutline, flipX, nearestColor } from "./pixel.js";

export const ANIMS = [
  { name: "idle", label: "가만히", duration: 420 },
  { name: "walk_down", label: "정면 걷기", duration: 150 },
  { name: "walk_right", label: "오른쪽 걷기", duration: 140 },
  { name: "walk_left", label: "왼쪽 걷기", duration: 140 },
  { name: "jump", label: "점프", duration: 120 },
];

// base: 외곽선 없는 도트, palette: 색 목록
// opts: { legLine 0~1, legSplit 0~1, outline: [r,g,b] | null, faceLeft }
export function buildFrames(base, palette, opts) {
  const w = base.width, h = base.height;
  const lift = Math.max(1, Math.round(h / 24));
  const stride = Math.max(1, Math.round(h / 18));
  const jumpH = Math.max(2, Math.round(h / 8));
  const padX = stride + 1, padTop = jumpH + 1, padBottom = 1;
  const fw = w + padX * 2, fh = h + padTop + padBottom;

  const src = opts.faceLeft ? flipX(base) : base;
  const legY = Math.min(h - 1, Math.max(1, Math.round(h * opts.legLine)));

  // 다리 가로 범위: 맨 아래쪽(발) 줄들의 불투명 범위. 손처럼 옆에 튀어나온 부분은 몸통에 남김
  const footRows = Math.max(2, Math.round((h - legY) * 0.35));
  let lx0 = w, lx1 = -1;
  for (let y = h - footRows; y < h; y++) for (let x = 0; x < w; x++) {
    if (src.data[(y * w + x) * 4 + 3] > 0) { if (x < lx0) lx0 = x; if (x > lx1) lx1 = x; }
  }
  if (lx1 < 0) { lx0 = 0; lx1 = w - 1; }
  const legX0 = Math.max(0, lx0 - 1), legX1 = Math.min(w - 1, lx1 + 1);
  const splitX = Math.round(lx0 + (lx1 - lx0 + 1) * opts.legSplit);
  const isLegPx = (x, y) => y >= legY && x >= legX0 && x <= legX1;

  // 뒤쪽 다리용 어두운 색 (팔레트 안에서 고름)
  const shadeCache = new Map();
  const shade = (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    if (!shadeCache.has(key)) shadeCache.set(key, palette.length ? nearestColor(palette, r * 0.72, g * 0.72, b * 0.78) : [r * 0.72, g * 0.72, b * 0.78]);
    return shadeCache.get(key);
  };

  // part: "body" | "legA"(왼쪽) | "legB"(오른쪽)
  function drawPart(dst, part, { dx = 0, dy = 0, lift: L = 0, dark = false }) {
    for (let y = 0; y < h; y++) {
      let ty = y;
      if (part !== "body") { if (y < legY + L) continue; ty = y - L; }
      for (let x = 0; x < w; x++) {
        if (part === "body" ? isLegPx(x, y) : !isLegPx(x, y)) continue;
        if (part === "legA" && x >= splitX) continue;
        if (part === "legB" && x < splitX) continue;
        const s = (y * w + x) * 4;
        if (src.data[s + 3] === 0) continue;
        const X = x + padX + dx, Y = ty + padTop + dy;
        if (X < 0 || Y < 0 || X >= fw || Y >= fh) continue;
        const d = (Y * fw + X) * 4;
        let r = src.data[s], g = src.data[s + 1], b = src.data[s + 2];
        if (dark) [r, g, b] = shade(r, g, b);
        dst.data[d] = r; dst.data[d + 1] = g; dst.data[d + 2] = b; dst.data[d + 3] = 255;
      }
    }
  }

  // pose: { body:{dx,dy}, a:{dx,lift,dark}, b:{...}, front:"a"|"b", all:{dy} }
  function frame(pose) {
    const img = makeImg(fw, fh);
    const all = pose.all || { dx: 0, dy: 0 };
    const add = (p) => ({ ...p, dx: (p.dx || 0) + (all.dx || 0), dy: (p.dy || 0) + (all.dy || 0) });
    const backKey = pose.front === "a" ? "b" : "a";
    const order = [backKey, backKey === "a" ? "b" : "a"];
    for (const k of order) drawPart(img, k === "a" ? "legA" : "legB", add(pose[k] || {}));
    drawPart(img, "body", add(pose.body || {}));
    return opts.outline ? addOutline(img, opts.outline) : img;
  }

  const anims = {};
  anims.idle = [
    frame({}),
    frame({ body: { dy: 1 } }),
  ];
  anims.walk_down = [
    frame({ a: { lift } }),
    frame({ body: { dy: 1 } }),
    frame({ b: { lift } }),
    frame({ body: { dy: 1 } }),
  ];
  // 옆 걷기: 왼쪽 반(a)을 먼 다리로 보고 어둡게, 앞뒤로 엇갈림
  const right = [
    frame({ body: { dy: 1 }, a: { dx: stride, dark: true }, b: { dx: -stride }, front: "b" }),
    frame({ a: { dx: 0, dark: true }, b: { dx: 0, lift }, front: "b" }),
    frame({ body: { dy: 1 }, a: { dx: -stride, dark: true }, b: { dx: stride }, front: "b" }),
    frame({ a: { dx: 0, lift, dark: true }, b: { dx: 0 }, front: "b" }),
  ];
  anims.walk_right = right;
  anims.walk_left = right.map(flipX);
  anims.jump = [
    frame({ body: { dy: 1 } }),
    frame({ all: { dy: -jumpH }, a: { lift }, b: { lift } }),
    frame({ all: { dy: -Math.ceil(jumpH / 2) } }),
    frame({ body: { dy: 1 } }),
  ];
  return { fw, fh, anims, legY, splitX, legX0, legX1, padX, padTop };
}

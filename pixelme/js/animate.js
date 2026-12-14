// ─────────────────────────────────────────────
//  PixelMe · 도트 한 장으로 애니메이션 만들기
//  몸통 · 두 팔 · 두 다리로 나눈 뒤, 다리 들기 · 앞뒤로 벌리기 · 팔 흔들기 ·
//  몸통 눌림을 조합해 걷기와 점프를 만듭니다. 뒷모습은 머리를 머리카락 색으로 덮어 만듭니다.
// ─────────────────────────────────────────────
import { makeImg, cloneImg, addOutline, flipX, nearestColor } from "./pixel.js";

export const ANIMS = [
  { name: "idle", label: "가만히", duration: 420 },
  { name: "walk_down", label: "정면 걷기", duration: 150 },
  { name: "walk_up", label: "뒤로 걷기", duration: 150 },
  { name: "walk_right", label: "오른쪽 걷기", duration: 140 },
  { name: "walk_left", label: "왼쪽 걷기", duration: 140 },
  { name: "jump", label: "점프", duration: 120 },
];

const opaque = (img, x, y) => x >= 0 && y >= 0 && x < img.width && y < img.height && img.data[(y * img.width + x) * 4 + 3] > 0;

// base: 외곽선 없는 도트, palette: 색 목록
// opts: { legLine, legSplit, outline:[r,g,b]|null, faceLeft, headFrac(머리 끝 비율), arms(bool), back(bool) }
export function buildFrames(base, palette, opts) {
  const w = base.width, h = base.height;
  const lift = Math.max(1, Math.round(h / 24));
  const stride = Math.max(1, Math.round(h / 18));
  const swing = Math.max(1, Math.round(h / 40));
  const jumpH = Math.max(2, Math.round(h / 8));
  const padX = stride + 1, padTop = jumpH + 1, padBottom = 1;
  const fw = w + padX * 2, fh = h + padTop + padBottom;

  const src = opts.faceLeft ? flipX(base) : base;
  const legY = Math.min(h - 1, Math.max(1, Math.round(h * opts.legLine)));
  const headRows = Math.max(1, Math.round(h * (opts.headFrac ?? 0.3)));

  // 다리 가로 범위: 맨 아래쪽(발) 줄들의 불투명 범위. 손처럼 옆에 튀어나온 부분은 몸통에 남김
  const footRows = Math.max(2, Math.round((h - legY) * 0.35));
  let lx0 = w, lx1 = -1;
  for (let y = h - footRows; y < h; y++) for (let x = 0; x < w; x++) {
    if (opaque(src, x, y)) { if (x < lx0) lx0 = x; if (x > lx1) lx1 = x; }
  }
  if (lx1 < 0) { lx0 = 0; lx1 = w - 1; }
  const legX0 = Math.max(0, lx0 - 1), legX1 = Math.min(w - 1, lx1 + 1);
  const splitX = Math.round(lx0 + (lx1 - lx0 + 1) * opts.legSplit);

  // 팔: 머리 아래 ~ 다리 위쪽까지, 다리 가로 범위 바깥에 있는 칸
  const armY0 = headRows + 1, armY1 = Math.min(h - 1, legY + Math.round((h - legY) * 0.35));
  let armL = 0, armR = 0;
  for (let y = armY0; y <= armY1; y++) for (let x = 0; x < w; x++) {
    if (!opaque(src, x, y)) continue;
    if (x < legX0) armL++; else if (x > legX1) armR++;
  }
  const useArms = opts.arms !== false && armL >= 2 && armR >= 2;

  const partOf = (x, y) => {
    if (y >= legY && x >= legX0 && x <= legX1) return x < splitX ? "legA" : "legB";
    if (useArms && y >= armY0 && y <= armY1) { if (x < legX0) return "armL"; if (x > legX1) return "armR"; }
    return "body";
  };
  const parts = new Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) parts[y * w + x] = partOf(x, y);

  // 뒤쪽 다리·팔용 어두운 색 (팔레트 안에서 고름)
  const shadeCache = new Map();
  const shade = (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    if (!shadeCache.has(key)) shadeCache.set(key, palette.length ? nearestColor(palette, r * 0.72, g * 0.72, b * 0.78) : [r * 0.72, g * 0.72, b * 0.78]);
    return shadeCache.get(key);
  };

  function drawPart(dst, img, part, { dx = 0, dy = 0, lift: L = 0, dark = false }) {
    const isLeg = part === "legA" || part === "legB";
    for (let y = 0; y < h; y++) {
      let ty = y;
      if (isLeg) { if (y < legY + L) continue; ty = y - L; }
      for (let x = 0; x < w; x++) {
        if (parts[y * w + x] !== part) continue;
        const s = (y * w + x) * 4;
        if (img.data[s + 3] === 0) continue;
        const X = x + padX + dx, Y = ty + padTop + dy;
        if (X < 0 || Y < 0 || X >= fw || Y >= fh) continue;
        const d = (Y * fw + X) * 4;
        let r = img.data[s], g = img.data[s + 1], b = img.data[s + 2];
        if (dark) [r, g, b] = shade(r, g, b);
        dst.data[d] = r; dst.data[d + 1] = g; dst.data[d + 2] = b; dst.data[d + 3] = 255;
      }
    }
  }

  // pose: { body, a, b, armL, armR: {dx,dy,lift,dark}, front:"a"|"b", all:{dx,dy} }
  function frame(pose, img = src) {
    const out = makeImg(fw, fh);
    const all = pose.all || {};
    const add = (p) => ({ ...p, dx: (p?.dx || 0) + (all.dx || 0), dy: (p?.dy || 0) + (all.dy || 0) });
    const back = pose.front === "a" ? "b" : "a";
    const order = [back, back === "a" ? "b" : "a"];
    for (const k of order) drawPart(out, img, k === "a" ? "legA" : "legB", add(pose[k]));
    // 몸통 뒤에 있는 팔(어둡게 표시된 팔)은 몸통보다 먼저 그림
    const arms = [["armL", pose.armL], ["armR", pose.armR]];
    for (const [k, p] of arms) if (p?.dark) drawPart(out, img, k, add(p));
    drawPart(out, img, "body", add(pose.body));
    for (const [k, p] of arms) if (!p?.dark) drawPart(out, img, k, add(p));
    return opts.outline ? addOutline(out, opts.outline) : out;
  }

  const sw = useArms ? swing : 0;
  const down1 = { body: { dy: 1 }, armL: { dy: 1 }, armR: { dy: 1 } };
  const anims = {};
  anims.idle = [frame({}), frame(down1)];
  // 정면·뒷면: 다리를 든 쪽과 반대 팔이 살짝 올라감
  const frontWalk = (img) => [
    frame({ a: { lift }, armR: { dy: -sw } }, img),
    frame(down1, img),
    frame({ b: { lift }, armL: { dy: -sw } }, img),
    frame(down1, img),
  ];
  anims.walk_down = frontWalk(src);
  anims.walk_up = frontWalk(opts.back === false ? src : makeBack(src, headRows, palette));
  // 옆 걷기: 왼쪽 반(a)을 먼 다리로 보고 어둡게, 앞뒤로 엇갈림. 팔은 다리와 반대로
  const right = [
    frame({ body: { dy: 1 }, a: { dx: stride, dark: true }, b: { dx: -stride }, front: "b", armL: { dx: -sw, dy: 1, dark: true }, armR: { dx: sw, dy: 1 } }),
    frame({ a: { dark: true }, b: { lift }, front: "b", armL: { dark: true } }),
    frame({ body: { dy: 1 }, a: { dx: -stride, dark: true }, b: { dx: stride }, front: "b", armL: { dx: sw, dy: 1, dark: true }, armR: { dx: -sw, dy: 1 } }),
    frame({ a: { lift, dark: true }, front: "b", armL: { dark: true } }),
  ];
  anims.walk_right = right;
  anims.walk_left = right.map(flipX);
  anims.jump = [
    frame(down1),
    frame({ all: { dy: -jumpH }, a: { lift }, b: { lift }, armL: { dy: -sw }, armR: { dy: -sw } }),
    frame({ all: { dy: -Math.ceil(jumpH / 2) } }),
    frame(down1),
  ];
  return { fw, fh, anims, legY, splitX, legX0, legX1, padX, padTop, useArms, headRows };
}

// ── 뒷모습: 머리 부분을 머리카락 색으로 덮음 (얼굴 → 뒤통수) ──
export function makeBack(img, headRows, palette) {
  const w = img.width, out = cloneImg(img);
  // 머리 맨 위쪽 줄들에서 가장 많이 쓰인 색 = 머리카락 색
  const counts = new Map();
  const top = Math.max(1, Math.round(headRows * 0.35));
  for (let y = 0; y < top; y++) for (let x = 0; x < w; x++) {
    const p = (y * w + x) * 4;
    if (!img.data[p + 3]) continue;
    const k = (img.data[p] << 16) | (img.data[p + 1] << 8) | img.data[p + 2];
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  if (!counts.size) return out;
  let hair = 0, best = -1;
  for (const [k, c] of counts) if (c > best) { best = c; hair = k; }
  const hc = [hair >> 16, (hair >> 8) & 255, hair & 255];
  // 머리카락보다 조금 어두운 색으로 가운데 가르마를 넣음
  const dark = palette.length ? nearestColor(palette, hc[0] * 0.7, hc[1] * 0.7, hc[2] * 0.7) : hc.map((v) => v * 0.7);
  let x0 = w, x1 = -1;
  for (let y = 0; y < headRows; y++) for (let x = 0; x < w; x++) if (img.data[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
  const cx = Math.round((x0 + x1) / 2);
  for (let y = 0; y < headRows; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (!img.data[p + 3]) continue;
      const c = y >= top && y < headRows - 1 && x === cx ? dark : hc;
      out.data[p] = c[0]; out.data[p + 1] = c[1]; out.data[p + 2] = c[2];
    }
  }
  return out;
}

// ─────────────────────────────────────────────
//  PixelMe · 이미지 처리 (DOM 없이 동작하는 순수 함수)
//  이미지는 { width, height, data: Uint8ClampedArray(RGBA) } 형태입니다.
// ─────────────────────────────────────────────

export function makeImg(width, height) {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

export function cloneImg(img) {
  return { width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) };
}

const idx = (img, x, y) => (y * img.width + x) * 4;

// ── 단색 배경 지우기: 테두리에서 시작해 비슷한 색을 투명하게 (flood fill) ──
export function removeFlatBackground(img, tolerance = 40) {
  const { width: w, height: h, data } = img;
  const out = cloneImg(img);
  // 테두리 평균색 대신, 테두리 픽셀마다 이웃과의 차이로 퍼져 나가게 해서 그라데이션 배경에도 버팁니다.
  const seen = new Uint8Array(w * h);
  const stack = [];
  const tol2 = tolerance * tolerance;
  const push = (x, y) => { const p = y * w + x; if (!seen[p]) { seen[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  // 기준색 = 테두리 중앙값에 가까운 색
  const border = [];
  for (const p of stack) border.push([data[p * 4], data[p * 4 + 1], data[p * 4 + 2]]);
  const ref = medianColor(border);
  const dist2 = (p, c) => {
    const dr = data[p * 4] - c[0], dg = data[p * 4 + 1] - c[1], db = data[p * 4 + 2] - c[2];
    return dr * dr + dg * dg + db * db;
  };
  const kept = [];
  for (const p of stack) if (dist2(p, ref) <= tol2 * 2.25) kept.push(p);
  stack.length = 0;
  seen.fill(0);
  for (const p of kept) { seen[p] = 1; stack.push(p); }
  while (stack.length) {
    const p = stack.pop();
    out.data[p * 4 + 3] = 0;
    const x = p % w, y = (p / w) | 0;
    const c = [data[p * 4], data[p * 4 + 1], data[p * 4 + 2]];
    const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (const [nx, ny] of nb) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const q = ny * w + nx;
      if (seen[q]) continue;
      // 이웃끼리 비슷하고, 기준색에서 너무 멀어지지 않으면 배경
      if (dist2(q, c) <= tol2 * 0.35 && dist2(q, ref) <= tol2 * 4) { seen[q] = 1; stack.push(q); }
    }
  }
  return out;
}

function medianColor(list) {
  if (!list.length) return [255, 255, 255];
  const m = (i) => { const v = list.map((c) => c[i]).sort((a, b) => a - b); return v[v.length >> 1]; };
  return [m(0), m(1), m(2)];
}

// ── 불투명 영역 경계 상자 ──
export function alphaBBox(img, threshold = 128) {
  const { width: w, height: h, data } = img;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] >= threshold) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// ── 가장 큰 덩어리만 남기기 (배경 제거 뒤 남은 부스러기 정리) ──
export function keepLargestBlob(img, threshold = 128) {
  const { width: w, height: h, data } = img;
  const label = new Int32Array(w * h).fill(-1);
  let best = -1, bestSize = 0, n = 0;
  const sizes = [];
  for (let s = 0; s < w * h; s++) {
    if (label[s] !== -1 || data[s * 4 + 3] < threshold) continue;
    const stack = [s]; label[s] = n; let size = 0;
    while (stack.length) {
      const p = stack.pop(); size++;
      const x = p % w, y = (p / w) | 0;
      for (const q of [x + 1 < w ? p + 1 : -1, x > 0 ? p - 1 : -1, y + 1 < h ? p + w : -1, y > 0 ? p - w : -1]) {
        if (q >= 0 && label[q] === -1 && data[q * 4 + 3] >= threshold) { label[q] = n; stack.push(q); }
      }
    }
    sizes.push(size);
    if (size > bestSize) { bestSize = size; best = n; }
    n++;
  }
  if (n <= 1) return cloneImg(img);
  const out = cloneImg(img);
  for (let p = 0; p < w * h; p++) {
    const l = label[p];
    // 가장 큰 덩어리의 2% 이상인 조각은 남김 (손에 든 물건, 떨어진 귀 등)
    if (l !== -1 && l !== best && sizes[l] < bestSize * 0.02) out.data[p * 4 + 3] = 0;
  }
  return out;
}

// ── 머리 크게 (치비 비율) : 위쪽 headRatio 부분을 키우고 아래를 줄임 ──
export function chibiRemap(img, bbox, headRatio = 0.3, headScale = 1.0) {
  if (headScale <= 1.001) return { img, bbox };
  const bodyScale = Math.max(0.55, 1 - (headScale - 1) * 0.6);
  const headH = bbox.h * headRatio, bodyH = bbox.h - headH;
  const outHeadH = Math.round(headH * headScale);
  const outBodyH = Math.max(1, Math.round(bodyH * bodyScale));
  const outW = Math.round(bbox.w * Math.max(headScale, 1));
  const outH = outHeadH + outBodyH;
  const out = makeImg(outW, outH);
  const cx = bbox.x + bbox.w / 2;
  for (let y = 0; y < outH; y++) {
    let sy, sx0, scale;
    if (y < outHeadH) { sy = bbox.y + y / headScale; scale = headScale; }
    else { sy = bbox.y + headH + (y - outHeadH) / bodyScale; scale = 1; }
    for (let x = 0; x < outW; x++) {
      sx0 = cx + (x - outW / 2) / scale;
      const sx = Math.floor(sx0), syi = Math.floor(sy);
      if (sx < 0 || syi < 0 || sx >= img.width || syi >= img.height) continue;
      const s = idx(img, sx, syi), d = idx(out, x, y);
      out.data[d] = img.data[s]; out.data[d + 1] = img.data[s + 1];
      out.data[d + 2] = img.data[s + 2]; out.data[d + 3] = img.data[s + 3];
    }
  }
  const nb = alphaBBox(out) || { x: 0, y: 0, w: outW, h: outH };
  // 줄인 뒤 머리 끝이 어디쯤인지 (뒷모습·팔 나누기에 씀)
  const headFrac = Math.max(0.05, Math.min(0.9, (outHeadH - nb.y) / nb.h));
  return { img: out, bbox: nb, headFrac };
}

// ── 축소: 상자 평균 (알파 가중), 알파는 0/255 로 ──
//  detail(0~1): 칸 안에 어두운 선·눈 같은 것이 있으면 그 색 쪽으로 당겨서 뭉개지지 않게 함
export function downscale(img, bbox, outW, outH, alphaCut = 0.5, detail = 0) {
  const out = makeImg(outW, outH);
  const sx = bbox.w / outW, sy = bbox.h / outH;
  for (let oy = 0; oy < outH; oy++) {
    const y0 = bbox.y + oy * sy, y1 = y0 + sy;
    for (let ox = 0; ox < outW; ox++) {
      const x0 = bbox.x + ox * sx, x1 = x0 + sx;
      let r = 0, g = 0, b = 0, a = 0, area = 0;
      const lum = detail > 0 ? [] : null;
      for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
        if (y < 0 || y >= img.height) continue;
        const wy = Math.min(y + 1, y1) - Math.max(y, y0);
        for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
          if (x < 0 || x >= img.width) continue;
          const wx = Math.min(x + 1, x1) - Math.max(x, x0);
          const wgt = wx * wy, p = idx(img, x, y);
          const al = img.data[p + 3] / 255;
          r += img.data[p] * al * wgt; g += img.data[p + 1] * al * wgt; b += img.data[p + 2] * al * wgt;
          a += al * wgt; area += wgt;
          if (lum && al > 0.5) lum.push([0.299 * img.data[p] + 0.587 * img.data[p + 1] + 0.114 * img.data[p + 2], p]);
        }
      }
      const d = idx(out, ox, oy);
      if (area > 0 && a / area >= alphaCut) {
        let R = r / a, G = g / a, B = b / a;
        if (lum && lum.length >= 4) {
          lum.sort((u, v) => u[0] - v[0]);
          const n = Math.max(1, Math.floor(lum.length / 4));
          let dr = 0, dg = 0, db = 0, dl = 0;
          for (let i = 0; i < n; i++) { const q = lum[i][1]; dr += img.data[q]; dg += img.data[q + 1]; db += img.data[q + 2]; dl += lum[i][0]; }
          dr /= n; dg /= n; db /= n; dl /= n;
          const spread = (0.299 * R + 0.587 * G + 0.114 * B) - dl;
          const t = detail * Math.max(0, Math.min(1, (spread - 20) / 45));
          R += (dr - R) * t; G += (dg - G) * t; B += (db - B) * t;
        }
        out.data[d] = R; out.data[d + 1] = G; out.data[d + 2] = B; out.data[d + 3] = 255;
      }
    }
  }
  return out;
}

// ── 채도 · 대비 · 밝기 ──
export function adjust(img, { saturation = 1, contrast = 1, brightness = 0 } = {}) {
  const out = cloneImg(img);
  const d = out.data;
  for (let p = 0; p < d.length; p += 4) {
    if (d[p + 3] === 0) continue;
    let r = d[p], g = d[p + 1], b = d[p + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = l + (r - l) * saturation; g = l + (g - l) * saturation; b = l + (b - l) * saturation;
    r = (r - 128) * contrast + 128 + brightness;
    g = (g - 128) * contrast + 128 + brightness;
    b = (b - 128) * contrast + 128 + brightness;
    d[p] = r; d[p + 1] = g; d[p + 2] = b;
  }
  return out;
}

// ── 색 줄이기: k-means (k-means++ 시작, 시드 고정이라 같은 입력엔 같은 결과) ──
export function quantize(img, k = 16) {
  const px = [];
  const d = img.data;
  for (let p = 0; p < d.length; p += 4) if (d[p + 3] > 0) px.push([d[p], d[p + 1], d[p + 2]]);
  if (!px.length) return { img: cloneImg(img), palette: [] };
  k = Math.max(2, Math.min(k, px.length));
  let seed = 12345;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  // 사람 눈에 맞춘 가중 거리
  const dist = (a, b) => { const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2]; return 2 * dr * dr + 4 * dg * dg + 3 * db * db; };
  const centers = [px[Math.floor(rand() * px.length)].slice()];
  const dmin = new Float64Array(px.length).fill(Infinity);
  while (centers.length < k) {
    const c = centers[centers.length - 1];
    let sum = 0;
    for (let i = 0; i < px.length; i++) { const dd = dist(px[i], c); if (dd < dmin[i]) dmin[i] = dd; sum += dmin[i]; }
    if (sum === 0) break;
    let t = rand() * sum, j = 0;
    for (; j < px.length - 1; j++) { t -= dmin[j]; if (t <= 0) break; }
    centers.push(px[j].slice());
  }
  const assign = new Int32Array(px.length);
  for (let it = 0; it < 12; it++) {
    const acc = centers.map(() => [0, 0, 0, 0]);
    let changed = 0;
    for (let i = 0; i < px.length; i++) {
      let bi = 0, bd = Infinity;
      for (let c = 0; c < centers.length; c++) { const dd = dist(px[i], centers[c]); if (dd < bd) { bd = dd; bi = c; } }
      if (assign[i] !== bi) changed++;
      assign[i] = bi;
      const a = acc[bi]; a[0] += px[i][0]; a[1] += px[i][1]; a[2] += px[i][2]; a[3]++;
    }
    for (let c = 0; c < centers.length; c++) if (acc[c][3]) centers[c] = [acc[c][0] / acc[c][3], acc[c][1] / acc[c][3], acc[c][2] / acc[c][3]];
    if (it > 0 && changed === 0) break;
  }
  const palette = centers.map((c) => c.map((v) => Math.max(0, Math.min(255, Math.round(v)))));
  const out = cloneImg(img);
  let i = 0;
  for (let p = 0; p < d.length; p += 4) {
    if (d[p + 3] === 0) continue;
    const c = palette[assign[i++]];
    out.data[p] = c[0]; out.data[p + 1] = c[1]; out.data[p + 2] = c[2]; out.data[p + 3] = 255;
  }
  return { img: out, palette: dedupePalette(palette) };
}

function dedupePalette(pal) {
  const seen = new Set(), out = [];
  for (const c of pal) { const key = c.join(","); if (!seen.has(key)) { seen.add(key); out.push(c); } }
  return out.sort((a, b) => (0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2]) - (0.299 * b[0] + 0.587 * b[1] + 0.114 * b[2]));
}

export function nearestColor(pal, r, g, b) {
  let best = pal[0], bd = Infinity;
  for (const c of pal) {
    const dr = c[0] - r, dg = c[1] - g, db = c[2] - b;
    const dd = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
    if (dd < bd) { bd = dd; best = c; }
  }
  return best;
}

// ── 도트 정리: 외딴 점 지우기, 한 칸 구멍 메우기 ──
export function cleanup(img) {
  const out = cloneImg(img);
  const { width: w, height: h } = img;
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && img.data[idx(img, x, y) + 3] > 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let n4 = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (op(x + dx, y + dy)) n4++;
      const p = idx(img, x, y);
      if (op(x, y) && n4 === 0) out.data[p + 3] = 0; // 외딴 점
      else if (!op(x, y) && n4 === 4) { // 구멍: 이웃 중 가장 흔한 색으로
        const counts = new Map();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const q = idx(img, x + dx, y + dy), key = (img.data[q] << 16) | (img.data[q + 1] << 8) | img.data[q + 2];
          counts.set(key, (counts.get(key) || 0) + 1);
        }
        let bk = 0, bc = -1;
        for (const [key, c] of counts) if (c > bc) { bc = c; bk = key; }
        out.data[p] = bk >> 16; out.data[p + 1] = (bk >> 8) & 255; out.data[p + 2] = bk & 255; out.data[p + 3] = 255;
      }
    }
  }
  return out;
}

// ── 외곽선: 투명 칸 중 불투명 칸과 맞닿은 곳을 칠함 ──
export function addOutline(img, rgb = [24, 20, 37]) {
  const out = cloneImg(img);
  const { width: w, height: h } = img;
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && img.data[idx(img, x, y) + 3] > 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (op(x, y)) continue;
      if (op(x + 1, y) || op(x - 1, y) || op(x, y + 1) || op(x, y - 1)) {
        const p = idx(out, x, y);
        out.data[p] = rgb[0]; out.data[p + 1] = rgb[1]; out.data[p + 2] = rgb[2]; out.data[p + 3] = 255;
      }
    }
  }
  return out;
}

export function flipX(img) {
  const out = makeImg(img.width, img.height);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const s = idx(img, x, y), d = idx(out, img.width - 1 - x, y);
      for (let c = 0; c < 4; c++) out.data[d + c] = img.data[s + c];
    }
  }
  return out;
}

export function scaleNearest(img, s) {
  if (s === 1) return cloneImg(img);
  const out = makeImg(img.width * s, img.height * s);
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const si = idx(img, (x / s) | 0, (y / s) | 0), di = idx(out, x, y);
      out.data[di] = img.data[si]; out.data[di + 1] = img.data[si + 1];
      out.data[di + 2] = img.data[si + 2]; out.data[di + 3] = img.data[si + 3];
    }
  }
  return out;
}

// ── 사진 → 기본 도트 한 장 ──
//  opts: { height, colors, saturation, contrast, brightness, headScale, headRatio, clean }
export function pixelate(cutout, opts) {
  let bbox = alphaBBox(cutout, 100);
  if (!bbox) return null;
  let src = cutout, headFrac = opts.headRatio ?? 0.3;
  if (opts.headScale > 1.001) ({ img: src, bbox, headFrac } = chibiRemap(cutout, bbox, opts.headRatio ?? 0.3, opts.headScale));
  const outH = Math.max(8, Math.round(opts.height));
  const outW = Math.max(4, Math.min(outH * 2, Math.round(outH * bbox.w / bbox.h)));
  let img = downscale(src, bbox, outW, outH, opts.alphaCut ?? 0.5, opts.detail ?? 0);
  img = adjust(img, opts);
  const q = quantize(img, opts.colors);
  img = q.img;
  let palette = q.palette;
  if (opts.preset && PALETTES[opts.preset]) ({ img, palette } = mapToPreset(img, opts.preset));
  if (opts.clean !== false) img = cleanup(img);
  return { img, palette, headFrac };
}

// ── 레트로 색 모음 ──
const hex = (list) => list.map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
export const PALETTES = {
  gameboy: { label: "게임보이 (4색)", colors: hex(["0f380f", "306230", "8bac0f", "9bbc0f"]), byLuma: true },
  mono: { label: "흑백 (4색)", colors: hex(["1a1a1a", "5c5c5c", "a8a8a8", "f2f2f2"]), byLuma: true },
  pico8: { label: "PICO-8 (16색)", colors: hex(["000000", "1d2b53", "7e2553", "008751", "ab5236", "5f574f", "c2c3c7", "fff1e8", "ff004d", "ffa300", "ffec27", "00e436", "29adff", "83769c", "ff77a8", "ffccaa"]) },
  sweetie16: { label: "Sweetie 16", colors: hex(["1a1c2c", "5d275d", "b13e53", "ef7d57", "ffcd75", "a7f070", "38b764", "257179", "29366f", "3b5dc9", "41a6f6", "73eff7", "f4f4f4", "94b0c2", "566c86", "333c57"]) },
};

export function mapToPreset(img, key) {
  const pre = PALETTES[key], out = cloneImg(img), d = out.data;
  const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  let lo = 255, hi = 0;
  if (pre.byLuma) for (let p = 0; p < d.length; p += 4) if (d[p + 3]) { const l = luma(d[p], d[p + 1], d[p + 2]); if (l < lo) lo = l; if (l > hi) hi = l; }
  const used = new Map();
  for (let p = 0; p < d.length; p += 4) {
    if (!d[p + 3]) continue;
    let c;
    if (pre.byLuma) {
      // 밝기 순서로 나눠 담아서 대비가 살아 있게
      const t = hi > lo ? (luma(d[p], d[p + 1], d[p + 2]) - lo) / (hi - lo) : 0.5;
      c = pre.colors[Math.min(pre.colors.length - 1, Math.floor(t * pre.colors.length))];
    } else c = nearestColor(pre.colors, d[p], d[p + 1], d[p + 2]);
    d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2];
    used.set(c.join(), c);
  }
  return { img: out, palette: pre.colors.map((c) => c.slice()) };
}

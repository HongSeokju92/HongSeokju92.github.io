// ─────────────────────────────────────────────
//  PixelMe · 쓰임새별 결과물
//   - 카톡 프로필 사진 / 프로필 배경
//   - 이모티콘 세트 (360×360, 움직이는 GIF + 멈춘 PNG)
//   - 도트 굿즈 (칼선 스티커, A4 스티커 시트, 아크릴 키링, 폰 배경화면)
//  모든 그림은 낮은 해상도 캔버스에 도트로 그린 뒤 정수 배율로 키웁니다.
// ─────────────────────────────────────────────
import { SCENES } from "./scenes.js";
import { stamp, stampSize, pixelText } from "./stamps.js";

// ── 공통 도우미 ──
export function canvasOf(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
export function imgToCanvas(img) {
  const c = canvasOf(img.width, img.height);
  c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  return c;
}
function upscale(low, s, outW = low.width * s, outH = low.height * s) {
  const c = canvasOf(outW, outH), ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const dx = Math.round((outW - low.width * s) / 2), dy = Math.round((outH - low.height * s) / 2);
  ctx.drawImage(low, dx, dy, low.width * s, low.height * s);
  return c;
}
function tinted(src, color, alpha) {
  const c = canvasOf(src.width, src.height), ctx = c.getContext("2d");
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillRect(0, 0, c.width, c.height);
  return c;
}
// 실루엣을 r칸 넓혀 흰 테두리(칼선 여백) 만들기
export function dieCut(src, r = 2, color = "#ffffff", line = null) {
  const w = src.width + (r + 2) * 2, h = src.height + (r + 2) * 2;
  const sd = src.getContext("2d").getImageData(0, 0, src.width, src.height).data;
  const c = canvasOf(w, h), ctx = c.getContext("2d");
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    if (sd[(y * src.width + x) * 4 + 3] < 128) continue;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r + r) continue;
      mask[(y + dy + r + 2) * w + (x + dx + r + 2)] = 1;
    }
  }
  ctx.fillStyle = color;
  for (let i = 0; i < w * h; i++) if (mask[i]) ctx.fillRect(i % w, (i / w) | 0, 1, 1);
  if (line) {
    ctx.fillStyle = line;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) continue;
      if ((x > 0 && mask[y * w + x - 1]) || (x < w - 1 && mask[y * w + x + 1]) || (y > 0 && mask[(y - 1) * w + x]) || (y < h - 1 && mask[(y + 1) * w + x])) ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.drawImage(src, r + 2, r + 2);
  return c;
}
function trim(c) {
  const ctx = c.getContext("2d"), { width: w, height: h } = c, d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return c;
  const o = canvasOf(x1 - x0 + 1, y1 - y0 + 1);
  o.getContext("2d").drawImage(c, -x0, -y0);
  return o;
}
function shadow(ctx, cx, y, w) {
  ctx.fillStyle = "rgba(0,0,0,.18)";
  const hw = Math.max(2, Math.round(w / 2));
  ctx.fillRect(cx - hw + 1, y, hw * 2 - 2, 1);
  ctx.fillRect(cx - hw + 2, y + 1, hw * 2 - 4, 1);
}

// ch: { frames(buildFrames 결과), canv: {anim: [canvas]} , baseW }
export function makeChar(frames, baseW) {
  const canv = {};
  for (const k of Object.keys(frames.anims)) canv[k] = frames.anims[k].map(imgToCanvas);
  return {
    f: frames, canv, baseW,
    fw: frames.fw, fh: frames.fh,
    // 프레임 안 머리 위치
    headX: frames.padX + baseW / 2,
    headTop: frames.padTop,
    headBottom: frames.padTop + frames.headRows,
    feetY: frames.fh - 1,
  };
}

// ── 카톡 프로필 사진 (정사각) ──
//  opts: { scene, color, framing: "full"|"bust", size, pose: {anim, i} }
export function renderProfile(ch, opts) {
  const size = opts.size || 640;
  const src = ch.canv[opts.pose?.anim || "idle"][opts.pose?.i || 0];
  const bust = opts.framing === "bust";
  const cropH = bust ? Math.min(ch.fh, Math.round(ch.headBottom + (ch.fh - ch.headBottom) * 0.42)) : ch.fh;
  const s = Math.max(1, Math.floor((size * (bust ? 0.8 : 0.66)) / cropH));
  const L = Math.ceil(size / s);
  const low = canvasOf(L, L), ctx = low.getContext("2d");
  const ground = SCENES[opts.scene || "pastel"].draw(ctx, L, L, opts.color);
  const x = Math.round(L / 2 - ch.fw / 2);
  if (bust) {
    ctx.drawImage(src, 0, 0, ch.fw, cropH, x, L - cropH + 1, ch.fw, cropH);
  } else {
    const feet = ground ?? Math.round(L * 0.86);
    shadow(ctx, Math.round(L / 2), feet, ch.baseW * 0.7);
    ctx.drawImage(src, x, feet - ch.feetY);
  }
  return upscale(low, s, size, size);
}

// ── 폰 배경화면 / 카톡 프로필 배경 ──
//  opts: { scene, color, w, h, style: "scene"|"pattern" }
export function renderWallpaper(ch, opts) {
  const W = opts.w, H = opts.h;
  if (opts.style === "pattern") {
    const s = Math.max(2, Math.floor(W / 7 / ch.fw));
    const lw = Math.ceil(W / s), lh = Math.ceil(H / s);
    const low = canvasOf(lw, lh), ctx = low.getContext("2d");
    SCENES[opts.scene || "pastel"].draw(ctx, lw, lh, opts.color);
    const poses = [["idle", 0], ["walk_down", 0], ["jump", 1], ["walk_right", 0], ["walk_left", 2]];
    const gx = Math.round(ch.fw * 1.9), gy = Math.round(ch.fh * 1.35);
    let k = 0;
    for (let y = -ch.fh / 2, row = 0; y < lh; y += gy, row++) {
      for (let x = (row % 2 ? gx / 2 : 0) - ch.fw / 2; x < lw; x += gx) {
        const [a, i] = poses[k++ % poses.length];
        ctx.drawImage(ch.canv[a][i], Math.round(x), Math.round(y));
      }
    }
    return upscale(low, s, W, H);
  }
  const s = Math.max(2, Math.floor((H * 0.3) / ch.fh));
  const lw = Math.ceil(W / s), lh = Math.ceil(H / s);
  const low = canvasOf(lw, lh), ctx = low.getContext("2d");
  const ground = SCENES[opts.scene || "field"].draw(ctx, lw, lh, opts.color);
  const feet = ground ?? Math.round(lh * 0.8);
  shadow(ctx, Math.round(lw / 2), feet, ch.baseW * 0.7);
  ctx.drawImage(ch.canv.idle[0], Math.round(lw / 2 - ch.fw / 2), feet - ch.feetY);
  return upscale(low, s, W, H);
}

// ── 이모티콘 ──
export const EMOTES = [
  { id: "hi", text: "안녕!", fx: "wave" },
  { id: "thanks", text: "고마워", fx: "bowHearts" },
  { id: "love", text: "사랑해", fx: "bigHeart" },
  { id: "good", text: "좋아!", fx: "stars" },
  { id: "lol", text: "ㅋㅋㅋ", fx: "laugh" },
  { id: "omg", text: "헉!", fx: "surprise" },
  { id: "what", text: "응?", fx: "question" },
  { id: "sad", text: "흑흑", fx: "tears" },
  { id: "angry", text: "화나!", fx: "anger" },
  { id: "sleepy", text: "졸려", fx: "zzz" },
  { id: "congrats", text: "축하해!", fx: "confetti" },
  { id: "ok", text: "OK!", fx: "check" },
  { id: "sorry", text: "미안해", fx: "sweat" },
  { id: "go", text: "출발!", fx: "run" },
  { id: "music", text: "신난다", fx: "dance" },
  { id: "night", text: "잘 자", fx: "night" },
];
export const EMOTE_FRAMES = 6;
export const EMOTE_MS = 130;

// 이모티콘 한 칸(낮은 해상도) 그리기. t = 0..5
export function renderEmote(ch, emote, t, { text = emote.text, textColor = "#ffffff", showText = true } = {}) {
  // 캐릭터가 칸을 꽉 채우도록: 360을 나누어떨어지게 하는 크기 중 (캐릭터 + 글자 자리) 이상인 가장 작은 것
  const L = [40, 45, 60, 72, 90, 120, 180, 360].find((n) => n >= ch.fh + 14) || 360;
  const S = 360 / L;
  const low = canvasOf(L, L), ctx = low.getContext("2d");
  const cx = Math.round(L / 2 - ch.fw / 2);
  const feet = L - 3;
  let anim = "idle", fi = t % 2 === 0 ? 0 : (t % 4 === 1 ? 0 : 1), dx = 0, dy = 0, tint = null;
  const hx = cx + ch.headX, hTop = feet - ch.feetY + ch.headTop, hBot = feet - ch.feetY + ch.headBottom;
  const bounce = [0, -1, -2, -1, 0, 0][t];
  const before = [], after = [];
  const at = (name, x, y, o) => after.push(() => stamp(ctx, name, x, y, o));
  switch (emote.fx) {
    case "wave": dy = bounce; at("sparkle", hx + ch.baseW / 2 + 1, hTop - 2 + (t % 3), { alpha: t % 2 ? 1 : 0.5 }); at("sparkle", hx - ch.baseW / 2 - 6, hTop + 4 - (t % 3)); break;
    case "bowHearts": dy = t % 3 === 1 ? 1 : 0; for (let i = 0; i < 3; i++) at("heart", hx - 14 + i * 10, hTop - 1 - ((t * 2 + i * 3) % 6)); break;
    case "bigHeart": { const k = t % 2 ? 0 : 1; at("bigHeart", hx + ch.baseW / 2 - 3 - k, hTop + 2 - k); dy = t % 2 ? -1 : 0; at("heart", hx - ch.baseW / 2 - 7, hTop + 4 - (t % 3)); } break;
    case "stars": dy = bounce; at("star", hx - ch.baseW / 2 - 8, hTop + 2 - (t % 2)); at("star", hx + ch.baseW / 2 + 1, hTop + 6 - ((t + 1) % 2)); at("sparkle", hx + ch.baseW / 2 + 3, hTop - 4, { alpha: t % 2 ? 1 : 0.4 }); break;
    case "laugh": dx = [0, 1, -1, 1, -1, 0][t]; dy = t % 2 ? -1 : 0; break;
    case "surprise": anim = "jump"; fi = [0, 1, 1, 2, 3, 0][t]; at("excl", hx + ch.baseW / 2 + 2, hTop - 6 + (t === 1 || t === 2 ? -2 : 0)); break;
    case "question": at("question", hx + ch.baseW / 2 + 1, hTop - 8 + (t % 2)); dx = t < 3 ? 0 : 1; break;
    case "tears": tint = ["#3a7bd5", 0.18]; for (let i = 0; i < 2; i++) { const yy = hBot - 3 + ((t * 2 + i * 5) % 10); at("tear", hx - 5 + i * 8, yy); } dy = 1; break;
    case "anger": tint = ["#ff3b3b", 0.16]; dx = [0, 1, -1, 1, -1, 0][t]; at("anger", hx + ch.baseW / 2 - 2, hTop - 3, { alpha: t % 2 ? 1 : 0.7 }); break;
    case "zzz": dy = t < 3 ? 0 : 1; for (let i = 0; i < 2; i++) at("z", hx + ch.baseW / 2 + i * 6, hTop - 2 - i * 8 - (t % 3)); break;
    case "confetti": anim = "jump"; fi = [0, 1, 2, 2, 3, 0][t]; {
      const cols = ["#ff4d6d", "#ffd23f", "#4cc9f0", "#3ec46d", "#c77dff"];
      after.push(() => { let s = 77; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 26; i++) { ctx.fillStyle = cols[i % 5]; const x = r() * L, y = (r() * L * 0.75 + t * 4) % (L * 0.8); ctx.fillRect(x | 0, y | 0, r() < 0.5 ? 2 : 1, r() < 0.5 ? 1 : 2); } });
    } break;
    case "check": dy = bounce; at("check", hx + ch.baseW / 2, hTop + 2 - (t % 2)); break;
    case "sweat": dy = t % 3 === 0 ? 0 : 1; at("sweat", hx + ch.baseW / 2 - 3, hTop + 2 + (t % 3)); break;
    case "run": anim = "walk_right"; fi = t % 4; dx = t - 3; for (let i = 0; i < 2; i++) at("dust", cx - 6 - i * 5 + dx, feet - 3 - (t + i) % 2, { alpha: 0.8 }); break;
    case "dance": anim = "walk_down"; fi = t % 4; dx = t % 2 ? 1 : -1; at("note", hx - ch.baseW / 2 - 8, hTop - 4 - (t % 3)); at("note", hx + ch.baseW / 2 + 3, hTop - 1 - ((t + 1) % 3)); break;
    case "night": before.push(() => { ctx.fillStyle = "#23285c"; const r = L * 0.42; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) ctx.fillRect(Math.round(L / 2 + x), Math.round(L * 0.52 + y), 1, 1); stamp(ctx, "moon", L / 2 + r * 0.45, L * 0.52 - r * 0.7); [[-0.5, -0.4], [0.1, -0.75], [-0.75, 0.1]].forEach(([a, b], i) => stamp(ctx, "sparkle", L / 2 + a * r, L * 0.52 + b * r, { alpha: (t + i) % 3 ? 1 : 0.3 })); }); dy = t < 3 ? 0 : 1; break;
  }
  before.forEach((f) => f());
  let src = ch.canv[anim][fi % ch.canv[anim].length];
  if (tint) src = tinted(src, tint[0], tint[1]);
  ctx.drawImage(src, cx + dx, feet - ch.feetY + dy);
  if (["bowHearts", "bigHeart", "tears", "sweat"].includes(emote.fx)) {
    // 볼터치
    stamp(ctx, "blush", hx - ch.baseW * 0.28 + dx, hBot - 2 + dy); stamp(ctx, "blush", hx + ch.baseW * 0.28 - 2 + dx, hBot - 2 + dy);
  }
  after.forEach((f) => f());
  if (showText && text) {
    const tc = pixelText(text, 12, textColor);
    const ty = Math.max(1, Math.min(hTop - tc.height - 4, 3));
    const tx = Math.round(L / 2 - tc.width / 2);
    ctx.drawImage(tc, tx, ty + (emote.fx === "laugh" ? (t % 2) : 0));
  }
  return { low, S };
}

export function emoteFrames(ch, emote, o) {
  return Array.from({ length: EMOTE_FRAMES }, (_, t) => {
    const { low, S } = renderEmote(ch, emote, t, o);
    return upscale(low, S, 360, 360);
  });
}

// ── 굿즈 ──
const DPI = 300;
export const cmToPx = (cm) => Math.round((cm / 2.54) * DPI);

// 칼선 스티커 한 장 (흰 테두리, 바깥은 투명). cm = 긴 변 길이
export function renderSticker(ch, src, cm = 5, line = "#d0d0d8") {
  const cut = trim(dieCut(src, 2, "#ffffff", line));
  const target = cmToPx(cm);
  const s = Math.max(1, Math.floor(target / Math.max(cut.width, cut.height)));
  return upscale(cut, s);
}

// A4 스티커 시트 (210×297mm, 300dpi) — 동작·이모티콘을 칼선 스티커로 배치
export function renderStickerSheet(ch, items) {
  const W = cmToPx(21), H = cmToPx(29.7), margin = cmToPx(1.2), gap = cmToPx(0.5);
  const cols = 3, cellW = Math.floor((W - margin * 2 - gap * (cols - 1)) / cols);
  const c = canvasOf(W, H), ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  const cuts = items.map((src) => trim(dieCut(trim(src), 3, "#ffffff", "#c8c8d0")));
  const rows = Math.ceil(cuts.length / cols);
  const cellH = Math.floor((H - margin * 2 - gap * (rows - 1)) / rows);
  // 모든 칸을 같은 배율로 (캐릭터 크기가 들쭉날쭉하지 않게), 가장 큰 것이 칸에 들어가는 만큼
  const s = Math.max(1, Math.min(...cuts.map((k) => Math.floor(Math.min(cellW / k.width, cellH / k.height)))));
  cuts.forEach((k, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = margin + col * (cellW + gap) + Math.round((cellW - k.width * s) / 2);
    const y = margin + row * (cellH + gap) + Math.round((cellH - k.height * s) / 2);
    ctx.drawImage(k, x, y, k.width * s, k.height * s);
  });
  return c;
}

// 아크릴 키링 (원형 · 둥근 사각, 위에 고리 구멍). cm = 지름
export function renderKeyring(ch, opts) {
  const shape = opts.shape || "circle";
  const L = Math.max(ch.fh + 22, 64);
  const low = canvasOf(L, L), ctx = low.getContext("2d");
  const r = L / 2 - 1, cx = L / 2, cy = L / 2;
  const scene = canvasOf(L, L);
  SCENES[opts.scene || "sky"].draw(scene.getContext("2d"), L, L, opts.color);
  const inside = (x, y) => {
    if (shape === "circle") return (x - cx + 0.5) ** 2 + (y - cy + 0.5) ** 2 <= (r - 3) ** 2;
    const m = 3, rr = 8; const X = Math.min(Math.max(x, m + rr), L - m - rr), Y = Math.min(Math.max(y, m + rr), L - m - rr);
    return (x - X) ** 2 + (y - Y) ** 2 <= rr * rr && x >= m && y >= m && x < L - m && y < L - m;
  };
  const outer = (x, y) => {
    if (shape === "circle") return (x - cx + 0.5) ** 2 + (y - cy + 0.5) ** 2 <= r ** 2;
    const rr = 10; const X = Math.min(Math.max(x, 1 + rr), L - 1 - rr), Y = Math.min(Math.max(y, 1 + rr), L - 1 - rr);
    return (x - X) ** 2 + (y - Y) ** 2 <= rr * rr && x >= 1 && y >= 1 && x < L - 1 && y < L - 1;
  };
  const sd = scene.getContext("2d").getImageData(0, 0, L, L).data;
  const id = ctx.createImageData(L, L), d = id.data;
  const rim = (opts.rim || "#ffffff").match(/\w\w/g).map((h) => parseInt(h, 16));
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const p = (y * L + x) * 4;
    if (inside(x, y)) { d[p] = sd[p]; d[p + 1] = sd[p + 1]; d[p + 2] = sd[p + 2]; d[p + 3] = 255; }
    else if (outer(x, y)) { d[p] = rim[0]; d[p + 1] = rim[1]; d[p + 2] = rim[2]; d[p + 3] = 255; }
  }
  ctx.putImageData(id, 0, 0);
  // 캐릭터: 아래쪽에 붙여서
  const src = ch.canv[opts.pose || "idle"][0];
  ctx.save();
  ctx.beginPath();
  if (shape === "circle") ctx.arc(cx, cy, r - 3, 0, Math.PI * 2); else ctx.rect(3, 3, L - 6, L - 6);
  ctx.clip();
  ctx.drawImage(src, Math.round(L / 2 - ch.fw / 2), L - 5 - ch.feetY);
  ctx.restore();
  // 고리 구멍 표시
  ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(cx) - 2, 2, 4, 4);
  ctx.fillStyle = "#c8c8d0"; ctx.fillRect(Math.round(cx) - 1, 3, 2, 2);
  const target = cmToPx(opts.cm || 5);
  return upscale(low, Math.max(1, Math.floor(target / L)));
}

export const canvasToBlob = (c, type = "image/png") => new Promise((res) => c.toBlob(res, type));

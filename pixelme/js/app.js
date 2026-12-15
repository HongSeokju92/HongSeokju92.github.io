// ─────────────────────────────────────────────
//  PixelMe · 화면
// ─────────────────────────────────────────────
import * as P from "./pixel.js";
import { ANIMS, buildFrames } from "./animate.js";
import { buildSheet, encodeGif } from "./export.js";
import { aiRemoveBackground } from "./bgremove.js";
import { SAMPLE_PNG } from "./sample-data.js";
import { initViews, charChanged, tickViews } from "./views.js";

const $ = (id) => document.getElementById(id);
const WORK_MAX = 900; // 처리용 사진 최대 크기(긴 변)

const state = {
  src: null,          // 처리용 사진 ImageData
  srcBlob: null,
  cut: {},            // 배경 방식별 결과 캐시 { ai, flat, none }
  cutout: null,
  base: null,         // 편집 반영된 도트 (외곽선 없음)
  rawBase: null,
  palette: [],
  edits: new Map(),
  editKey: "",
  undo: [],
  frames: null,
  anim: "walk_right",
  tool: "pen",
  color: null,
  busy: false,
};

// ── 설정 기억 (이 브라우저에만 저장) ──
const SAVE_KEY = "pixelme.settings.v1";
const SAVED_IDS = ["tol", "height", "detail", "colors", "head", "headline", "sat", "con", "bri", "leg", "split", "speed", "outline", "outline-color", "clean", "preset", "arms", "back", "name"];
const SAVED_RADIOS = ["bg", "face", "scale"];
function saveSettings() {
  const o = {};
  for (const id of SAVED_IDS) { const el = $(id); o[id] = el.type === "checkbox" ? el.checked : el.value; }
  for (const n of SAVED_RADIOS) o["r:" + n] = radio(n);
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch {}
}
function loadSettings() {
  let o;
  try { o = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch {}
  if (!o) return;
  for (const id of SAVED_IDS) { const el = $(id); if (!(id in o)) continue; if (el.type === "checkbox") el.checked = !!o[id]; else el.value = o[id]; }
  for (const n of SAVED_RADIOS) { const r = document.querySelector(`input[name=${n}][value="${o["r:" + n]}"]`); if (r) r.checked = true; }
}
loadSettings();
document.addEventListener("change", saveSettings);
document.addEventListener("input", saveSettings);
$("reset-settings").addEventListener("click", () => { try { localStorage.removeItem(SAVE_KEY); } catch {} location.reload(); });

// ── 설정값 ──
const sliders = {
  tol: { el: "tol", fmt: (v) => v },
  height: { el: "height", fmt: (v) => `${v}px` },
  colors: { el: "colors", fmt: (v) => `${v}색` },
  detail: { el: "detail", fmt: (v) => `${Math.round(v * 100)}%` },
  head: { el: "head", fmt: (v) => `×${(+v).toFixed(2)}` },
  headline: { el: "headline", fmt: (v) => `${Math.round(v * 100)}%` },
  sat: { el: "sat", fmt: (v) => `×${(+v).toFixed(2)}` },
  con: { el: "con", fmt: (v) => `×${(+v).toFixed(2)}` },
  bri: { el: "bri", fmt: (v) => (v > 0 ? `+${v}` : v) },
  leg: { el: "leg", fmt: (v) => `${Math.round(v * 100)}%` },
  split: { el: "split", fmt: (v) => `${Math.round(v * 100)}%` },
  speed: { el: "speed", fmt: (v) => `×${(+v).toFixed(1)}` },
};
const val = (k) => +$(sliders[k].el).value;
const radio = (name) => document.querySelector(`input[name=${name}]:checked`).value;
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");

for (const [k, s] of Object.entries(sliders)) {
  const out = $(`${s.el === "tol" ? "tol" : s.el}-out`) || $(`${k}-out`);
  const upd = () => { if (out) out.textContent = s.fmt($(s.el).value); };
  upd();
  $(s.el).addEventListener("input", () => {
    upd();
    if (k === "tol") { delete state.cut.flat; schedule("bg"); }
    else if (["leg", "split"].includes(k)) schedule("anim");
    else if (k === "speed") {}
    else schedule("pixel");
  });
}
for (const id of ["outline", "outline-color"]) $(id).addEventListener("input", () => schedule("anim"));
for (const id of ["clean", "preset"]) $(id).addEventListener("input", () => schedule("pixel"));
for (const id of ["arms", "back"]) $(id).addEventListener("input", () => schedule("anim"));
document.querySelectorAll("input[name=face]").forEach((r) => r.addEventListener("change", () => schedule("anim")));
function updateBgUi() {
  const m = radio("bg");
  $("tol-field").hidden = m !== "flat";
  $("bg-hint").textContent = {
    ai: "처음 한 번 AI 모델(약 40MB)을 받습니다. 그다음부터는 바로 됩니다.",
    flat: "벽이나 하늘처럼 배경이 한 가지 색일 때 빠르고 깔끔해요.",
    none: "이미 배경이 투명한 PNG일 때 고르세요.",
  }[m];
}
updateBgUi();
document.querySelectorAll("input[name=bg]").forEach((r) => r.addEventListener("change", () => { updateBgUi(); schedule("bg"); }));

// ── 작업 순서: bg → pixel → anim (앞 단계가 바뀌면 뒤 단계 다시) ──
let pending = null;
// rAF 대신 setTimeout: 탭이 가려져 있어도 처리가 멈추지 않게
function schedule(stage) {
  const order = { bg: 0, pixel: 1, anim: 2 };
  if (!pending || order[stage] < order[pending]) pending = stage;
  setTimeout(run, 0);
}
async function run() {
  if (!pending || !state.src || state.busy) return;
  const stage = pending; pending = null;
  try {
    if (stage === "bg") { state.busy = true; await runBg(); state.busy = false; }
    if (stage === "bg" || stage === "pixel") runPixel();
    runAnim();
  } catch (e) {
    console.error(e);
    state.busy = false;
  }
  if (pending) setTimeout(run, 0);
}

// ── 1. 사진 ──
$("file").addEventListener("change", (e) => e.target.files[0] && loadFile(e.target.files[0]));
const drop = $("drop");
drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
drop.addEventListener("dragleave", () => drop.classList.remove("over"));
drop.addEventListener("drop", (e) => {
  e.preventDefault(); drop.classList.remove("over");
  const f = [...e.dataTransfer.files].find((f) => f.type.startsWith("image/"));
  if (f) loadFile(f);
});
window.addEventListener("paste", (e) => {
  const f = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
  if (f) loadFile(f);
});
$("cta-pick").addEventListener("click", () => $("file").click());
$("cta-sample").addEventListener("click", () => $("sample").click());
$("sample").addEventListener("click", async () => {
  const blob = await (await fetch(SAMPLE_PNG)).blob();
  document.querySelector("input[name=bg][value=flat]").click();
  loadFile(blob);
});

async function loadFile(blob) {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const s = Math.min(1, WORK_MAX / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
  const c = new OffscreenCanvas(w, h);
  c.getContext("2d").drawImage(bmp, 0, 0, w, h);
  state.src = toImg(c.getContext("2d").getImageData(0, 0, w, h));
  state.srcBlob = await c.convertToBlob({ type: "image/png" });
  state.cut = {};
  state.edits = new Map(); state.undo = []; state.editKey = "";
  $("empty").hidden = true;
  $("result").hidden = false;
  if (window.matchMedia("(max-width: 900px)").matches) $("result").scrollIntoView({ behavior: "smooth" });
  schedule("bg");
}

const toImg = (id) => ({ width: id.width, height: id.height, data: id.data });

// ── 2. 배경 ──
async function runBg() {
  const mode = radio("bg");
  if (!state.cut[mode]) {
    if (mode === "ai") {
      try {
        state.cut.ai = await runAi();
      } catch (e) {
        console.error(e);
        progress(null);
        $("bg-hint").textContent = "AI 배경 지우기가 안 돼서 단색 배경 방식으로 했어요. (" + (e.message || e) + ")";
        state.cut.ai = P.keepLargestBlob(P.removeFlatBackground(state.src, val("tol")));
      }
    } else if (mode === "flat") {
      state.cut.flat = P.keepLargestBlob(P.removeFlatBackground(state.src, val("tol")));
    } else {
      state.cut.none = state.src;
    }
  }
  state.cutout = state.cut[mode];
  drawImg($("cv-cutout"), state.cutout);
}

async function runAi() {
  progress(0, "AI 준비 중…");
  const blob = await aiRemoveBackground(state.srcBlob, (key, cur, total) => {
    if (key.startsWith("fetch:") && total) progress(cur / total, `모델 받는 중 ${Math.round((cur / total) * 100)}%`);
    else if (key.startsWith("compute")) progress(1, "배경 지우는 중…");
  });
  progress(1, "배경 지우는 중…");
  const bmp = await createImageBitmap(blob);
  const c = new OffscreenCanvas(state.src.width, state.src.height);
  c.getContext("2d").drawImage(bmp, 0, 0, state.src.width, state.src.height);
  progress(null);
  return P.keepLargestBlob(toImg(c.getContext("2d").getImageData(0, 0, c.width, c.height)));
}

function progress(ratio, text) {
  $("progress").hidden = ratio === null;
  if (ratio === null) return;
  $("progress-bar").style.width = `${Math.round(ratio * 100)}%`;
  $("progress-text").textContent = text;
}

// ── 3. 도트 ──
function runPixel() {
  const opts = {
    height: val("height"), colors: val("colors"), saturation: val("sat"), contrast: val("con"),
    brightness: val("bri"), headScale: val("head"), headRatio: val("headline"), clean: $("clean").checked,
    preset: $("preset").value, detail: val("detail"),
  };
  const r = P.pixelate(state.cutout, opts);
  if (!r) { state.base = null; return; }
  state.rawBase = r.img;
  state.palette = r.palette;
  state.headFrac = r.headFrac;
  // 모양이 달라지는 설정이 바뀌면 직접 고친 칸은 버림
  const key = [radio("bg"), opts.height, opts.headScale, opts.headRatio, r.img.width].join("|");
  if (key !== state.editKey) { state.edits = new Map(); state.undo = []; state.editKey = key; }
  applyEdits();
  if (!state.color || !state.palette.some((c) => c.join() === state.color.join())) state.color = state.palette[state.palette.length - 1];
  renderPalette();
}

function applyEdits() {
  const b = P.cloneImg(state.rawBase);
  for (const [k, c] of state.edits) {
    const [x, y] = k.split(",").map(Number);
    if (x >= b.width || y >= b.height) continue;
    b.data.set(c, (y * b.width + x) * 4);
  }
  state.base = b;
}

// ── 4. 움직임 ──
function runAnim() {
  if (!state.base) return;
  state.frames = buildFrames(state.base, state.palette, {
    legLine: val("leg"), legSplit: val("split"),
    outline: $("outline").checked ? outlineColor() : null,
    faceLeft: radio("face") === "left",
    headFrac: state.headFrac, arms: $("arms").checked, back: $("back").checked,
  });
  drawEditor();
  buildAnimViews();
  for (const id of ["dl-sheet", "dl-gif", "dl-base"]) $(id).disabled = false;
  $("base-size").textContent = `${state.base.width}×${state.base.height}px · 한 칸 ${state.frames.fw}×${state.frames.fh}px`;
  charChanged();
}

// 레트로 색 모음을 쓰면 외곽선도 그 모음의 가장 어두운 색으로
function outlineColor() {
  if ($("preset").value && state.palette.length) {
    return state.palette.reduce((a, c) => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 < a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11 ? c : a));
  }
  return hexToRgb($("outline-color").value);
}

// ── 도트 편집기 ──
let zoom = 8;
function drawEditor() {
  const b = state.base, f = state.frames, cv = $("cv-base");
  zoom = Math.max(3, Math.floor(Math.min(360 / b.height, 440 / b.width)));
  const img = $("outline").checked ? P.addOutline(padImg(b, 1), outlineColor()) : padImg(b, 1);
  cv.width = img.width * zoom; cv.height = img.height * zoom;
  const ctx = cv.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(toCanvas(img), 0, 0, cv.width, cv.height);
  // 격자
  if (zoom >= 6) {
    ctx.strokeStyle = "rgba(0,0,0,.06)"; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = 0; x <= img.width; x++) { ctx.moveTo(x * zoom + .5, 0); ctx.lineTo(x * zoom + .5, cv.height); }
    for (let y = 0; y <= img.height; y++) { ctx.moveTo(0, y * zoom + .5); ctx.lineTo(cv.width, y * zoom + .5); }
    ctx.stroke();
  }
  // 안내선 (사진이 왼쪽을 보면 시트는 뒤집혀 있으니 원본 기준으로 다시 계산)
  const faceLeft = radio("face") === "left";
  const mx = (x) => (faceLeft ? b.width - x : x);
  const legY = (f.legY + 1) * zoom;
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ff8a3d"; ctx.beginPath(); ctx.moveTo(0, legY); ctx.lineTo(cv.width, legY); ctx.stroke();
  ctx.strokeStyle = "#36b5ff"; ctx.beginPath();
  const sx = (mx(f.splitX) + 1) * zoom;
  ctx.moveTo(sx, legY); ctx.lineTo(sx, cv.height); ctx.stroke();
}

function padImg(img, p) {
  const out = P.makeImg(img.width + p * 2, img.height + p * 2);
  for (let y = 0; y < img.height; y++) out.data.set(img.data.subarray(y * img.width * 4, (y + 1) * img.width * 4), ((y + p) * out.width + p) * 4);
  return out;
}

function renderPalette() {
  const box = $("palette");
  box.innerHTML = "";
  for (const c of state.palette) {
    const b = document.createElement("button");
    b.style.background = rgbToHex(c);
    b.title = rgbToHex(c);
    if (state.color && c.join() === state.color.join()) b.classList.add("on");
    b.onclick = () => { state.color = c; setTool("pen"); renderPalette(); };
    box.appendChild(b);
  }
}

function setTool(t) {
  state.tool = t;
  document.querySelectorAll("#tools [data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === t));
}
document.querySelectorAll("#tools [data-tool]").forEach((b) => b.addEventListener("click", () => setTool(b.dataset.tool)));
$("undo").addEventListener("click", () => {
  if (!state.undo.length) return;
  state.edits = state.undo.pop();
  applyEdits(); runAnim();
});
$("reset-edit").addEventListener("click", () => {
  if (!state.edits.size) return;
  state.undo.push(new Map(state.edits));
  state.edits = new Map(); applyEdits(); runAnim();
});

let painting = false;
const cvBase = $("cv-base");
cvBase.addEventListener("pointerdown", (e) => {
  if (!state.base) return;
  painting = true; cvBase.setPointerCapture(e.pointerId);
  if (state.tool !== "pick") state.undo.push(new Map(state.edits));
  if (state.undo.length > 50) state.undo.shift();
  paintAt(e);
});
cvBase.addEventListener("pointermove", (e) => painting && paintAt(e));
cvBase.addEventListener("pointerup", () => { painting = false; });
function paintAt(e) {
  const r = cvBase.getBoundingClientRect();
  const px = Math.floor(((e.clientX - r.left) / r.width) * cvBase.width / zoom) - 1;
  const py = Math.floor(((e.clientY - r.top) / r.height) * cvBase.height / zoom) - 1;
  const b = state.base;
  if (px < 0 || py < 0 || px >= b.width || py >= b.height) return;
  const i = (py * b.width + px) * 4;
  if (state.tool === "pick") {
    if (b.data[i + 3]) { state.color = [b.data[i], b.data[i + 1], b.data[i + 2]]; renderPalette(); setTool("pen"); }
    painting = false;
    return;
  }
  const c = state.tool === "erase" ? [0, 0, 0, 0] : [...state.color, 255];
  const k = `${px},${py}`;
  const cur = state.edits.get(k);
  if (cur && cur.join() === c.join()) return;
  state.edits.set(k, c);
  applyEdits(); runAnim();
}

// ── 움직임 미리보기 ──
const views = [];
function buildAnimViews() {
  const box = $("anims");
  const f = state.frames;
  const z = Math.max(2, Math.floor(110 / Math.max(f.fw, f.fh)));
  if (box.childElementCount !== ANIMS.length) {
    box.innerHTML = "";
    views.length = 0;
    for (const a of ANIMS) {
      const el = document.createElement("div");
      el.className = "anim";
      const cv = document.createElement("canvas");
      const label = document.createElement("span");
      label.textContent = `${a.label} · ${a.name}`;
      el.append(cv, label);
      el.onclick = () => { state.anim = a.name; markAnim(); };
      box.appendChild(el);
      views.push({ a, cv, el });
    }
  }
  for (const v of views) {
    v.cv.width = f.fw * z; v.cv.height = f.fh * z;
    v.canvases = f.anims[v.a.name].map(toCanvas);
  }
  markAnim();
  game.sprites = Object.fromEntries(ANIMS.map((a) => [a.name, f.anims[a.name].map(toCanvas)]));
}
function markAnim() { for (const v of views) v.el.classList.toggle("on", v.a.name === state.anim); }

function tick(t) {
  const sp = val("speed");
  for (const v of views) {
    if (!v.canvases) continue;
    const i = Math.floor((t * sp) / v.a.duration) % v.canvases.length;
    const ctx = v.cv.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, v.cv.width, v.cv.height);
    ctx.drawImage(v.canvases[i], 0, 0, v.cv.width, v.cv.height);
  }
  game.step(t);
  tickViews(t);
  requestAnimationFrame(tick);
}

// ── 게임처럼 움직여 보기 ──
const game = {
  cv: $("cv-game"), x: 240, y: 120, dir: "walk_down", keys: new Set(), jumpAt: -1, last: 0, sprites: null,
  step(t) {
    const ctx = this.cv.getContext("2d");
    const dt = Math.min(50, t - (this.last || t)); this.last = t;
    drawField(ctx, this.cv.width, this.cv.height);
    if (!this.sprites) return;
    const f = state.frames, Z = Math.max(2, Math.round(110 / f.fh));
    const sp = val("speed"), k = this.keys;
    let vx = (k.has("right") ? 1 : 0) - (k.has("left") ? 1 : 0);
    let vy = (k.has("down") ? 1 : 0) - (k.has("up") ? 1 : 0);
    const moving = vx || vy;
    if (vx > 0) this.dir = "walk_right"; else if (vx < 0) this.dir = "walk_left"; else if (vy < 0) this.dir = "walk_up"; else if (vy > 0) this.dir = "walk_down";
    const speed = 0.07 * sp * dt;
    this.x = Math.max(20, Math.min(this.cv.width - 20, this.x + vx * speed));
    this.y = Math.max(40, Math.min(this.cv.height - 4, this.y + vy * speed));
    let anim = moving ? this.dir : "idle", frame;
    const jumping = this.jumpAt >= 0 && t - this.jumpAt < 4 * 120 / sp;
    if (jumping) { anim = "jump"; frame = Math.floor((t - this.jumpAt) * sp / 120); }
    else { this.jumpAt = -1; frame = Math.floor((t * sp) / ANIMS.find((a) => a.name === anim).duration); }
    const list = this.sprites[anim];
    const img = list[frame % list.length];
    const footY = (f.fh - 1) * Z;
    ctx.fillStyle = "rgba(0,0,0,.18)";
    ctx.beginPath(); ctx.ellipse(this.x, this.y, f.fw * Z * 0.3, Z * 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.imageSmoothingEnabled = false;
    const still = !moving && !jumping && this.dir !== "walk_down" ? this.sprites[this.dir][0] : img;
    ctx.drawImage(still, Math.round(this.x - (f.fw * Z) / 2), Math.round(this.y - footY), f.fw * Z, f.fh * Z);
  },
};
let field = null;
function drawField(ctx, w, h) {
  if (!field) {
    field = document.createElement("canvas"); field.width = w; field.height = h;
    const c = field.getContext("2d");
    c.fillStyle = "#8fd16a"; c.fillRect(0, 0, w, h);
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) { c.fillStyle = r() < 0.5 ? "#7cc25a" : "#a3dd7c"; c.fillRect((r() * w) | 0, (r() * h) | 0, 4, 2); }
    for (let i = 0; i < 18; i++) { c.fillStyle = ["#fff6a8", "#ffb3c7", "#ffffff"][i % 3]; const x = (r() * w) | 0, y = (r() * h) | 0; c.fillRect(x, y, 3, 3); }
    c.fillStyle = "#e9c98f"; c.fillRect(0, h - 46, w, 22);
    c.fillStyle = "#dcb87a"; for (let x = 0; x < w; x += 16) c.fillRect(x + ((x / 16) % 2) * 6, h - 40, 6, 3);
  }
  ctx.drawImage(field, 0, 0);
}
const KEYMAP = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down" };
function gameKeysActive() { return document.activeElement === game.cv || document.activeElement === document.body; }
window.addEventListener("keydown", (e) => {
  if (!gameKeysActive() || !state.frames) return;
  if (KEYMAP[e.key]) { game.keys.add(KEYMAP[e.key]); e.preventDefault(); }
  if (e.key === " ") { if (game.jumpAt < 0) game.jumpAt = performance.now(); e.preventDefault(); }
});
window.addEventListener("keyup", (e) => { if (KEYMAP[e.key]) game.keys.delete(KEYMAP[e.key]); });
game.cv.addEventListener("pointerdown", () => game.cv.focus());
document.querySelectorAll("#pad button").forEach((b) => {
  const k = b.dataset.k;
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); if (k === "jump") { if (game.jumpAt < 0) game.jumpAt = performance.now(); } else game.keys.add(k); });
  for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, () => game.keys.delete(k));
});

// ── 5. 내보내기 ──
const fileName = () => ($("name").value.trim().replace(/[^\w\-가-힣]+/g, "_") || "character");
const scale = () => +radio("scale");

$("dl-sheet").addEventListener("click", async () => {
  const name = fileName();
  const { img, json } = buildSheet(state.frames, ANIMS, scale(), `${name}.png`);
  download(await canvasBlob(toCanvas(img)), `${name}.png`);
  setTimeout(() => download(new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }), `${name}.json`), 300);
});
$("dl-gif").addEventListener("click", () => {
  const a = ANIMS.find((x) => x.name === state.anim);
  const s = Math.max(scale(), 4);
  const frames = state.frames.anims[a.name].map((f) => P.scaleNearest(f, s));
  const gif = encodeGif(frames, a.duration / val("speed"));
  download(new Blob([gif], { type: "image/gif" }), `${fileName()}_${a.name}.gif`);
});
$("dl-base").addEventListener("click", async () => {
  let img = padImg(state.base, 1);
  if ($("outline").checked) img = P.addOutline(img, outlineColor());
  download(await canvasBlob(toCanvas(P.scaleNearest(img, scale()))), `${fileName()}_base.png`);
});

// ── 도우미 ──
function toCanvas(img) {
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  return c;
}
function drawImg(cv, img) {
  cv.width = img.width; cv.height = img.height;
  cv.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
}
const canvasBlob = (c) => new Promise((res) => c.toBlob(res, "image/png"));
function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

requestAnimationFrame(tick);
initViews({ getState: () => state, download, fileName });
// 테스트용
window.__pixelme = { state, loadFile };

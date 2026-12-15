// ─────────────────────────────────────────────
//  PixelMe · 쓰임새 탭 (카톡 프로필 · 이모티콘 · 굿즈)
// ─────────────────────────────────────────────
import { SCENES } from "./scenes.js";
import { loadFont } from "./stamps.js";
import { encodeGif } from "./export.js";
import { makeZip } from "./zip.js";
import * as G from "./products.js";

const $ = (id) => document.getElementById(id);
let getState = null, download = null, fileName = null;
let ch = null, dirty = { profile: true, emote: true, goods: true };
let tab = "char";
const emoteText = {};

// 폰에서는 공유 창(카톡·사진 앱 저장)으로, PC에서는 파일로 받기
async function save(blob, name) {
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
  }
  download(blob, name);
}

export function initViews(opts) {
  ({ getState, download, fileName } = opts);
  loadFont().then(() => { dirty.emote = dirty.goods = true; refresh(); });
  // 탭
  document.querySelectorAll("#tabs button").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
  // 장면 고르기
  buildSceneButtons($("profile-scenes"), "profile-scene", "pastel", () => { dirty.profile = true; refresh(); });
  for (const sel of ["key-scene", "wall-scene"]) {
    const el = $(sel);
    for (const [k, s] of Object.entries(SCENES)) el.add(new Option(`배경: ${s.label}`, k));
  }
  $("key-scene").value = "sky"; $("wall-scene").value = "field";
  const prof = () => { dirty.profile = true; refresh(); };
  $("profile-color").addEventListener("input", prof);
  $("profile-pose").addEventListener("change", prof);
  document.querySelectorAll("input[name=framing]").forEach((r) => r.addEventListener("change", prof));
  $("profile-round").addEventListener("change", () => $("cv-profile").classList.toggle("round", $("profile-round").checked));
  for (const id of ["emote-text", "emote-color"]) $(id).addEventListener("input", () => { dirty.emote = true; refresh(); });
  for (const id of ["sticker-pose", "sticker-cm", "key-shape", "key-scene", "key-cm", "wall-style", "wall-scene", "wall-size"]) $(id).addEventListener("change", () => { dirty.goods = true; refresh(); });

  $("dl-profile").addEventListener("click", async () => save(await G.canvasToBlob(profileCanvas(640)), `${fileName()}_profile_640.png`));
  $("dl-profile-bg").addEventListener("click", async () => {
    const c = G.renderWallpaper(ch, { scene: state.profileScene, color: $("profile-color").value, w: 1080, h: 1920, style: "scene" });
    save(await G.canvasToBlob(c), `${fileName()}_profile_bg_1080x1920.png`);
  });
  $("dl-emotes").addEventListener("click", downloadAllEmotes);
  $("dl-sticker").addEventListener("click", async () => save(await G.canvasToBlob(stickerCanvas()), `${fileName()}_sticker_${$("sticker-cm").value}cm.png`));
  $("dl-sheet-a4").addEventListener("click", async () => {
    const btn = $("dl-sheet-a4"); btn.disabled = true; btn.textContent = "만드는 중…";
    await new Promise((r) => setTimeout(r, 30));
    save(await G.canvasToBlob(G.renderStickerSheet(ch, sheetItems())), `${fileName()}_sticker_sheet_A4.png`);
    btn.disabled = false; btn.textContent = "A4 시트 PNG 받기 (300dpi)";
  });
  $("dl-keyring").addEventListener("click", async () => save(await G.canvasToBlob(keyringCanvas($("key-cm").value)), `${fileName()}_keyring_${$("key-cm").value}cm.png`));
  $("dl-wall").addEventListener("click", async () => save(await G.canvasToBlob(wallCanvas()), `${fileName()}_wallpaper_${$("wall-size").value}.png`));
}

const state = { profileScene: "pastel" };

function buildSceneButtons(box, key, def, onPick) {
  box.innerHTML = "";
  for (const [k, s] of Object.entries(SCENES)) {
    const b = document.createElement("button");
    const c = G.canvasOf(32, 32);
    s.draw(c.getContext("2d"), 32, 32, k === "plain" ? "#ffffff" : undefined);
    b.append(c, document.createTextNode(s.label));
    b.dataset.scene = k;
    if (k === def) b.classList.add("on");
    b.addEventListener("click", () => {
      state.profileScene = k;
      box.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      $("profile-color-field").hidden = !["pastel", "checker", "plain"].includes(k);
      onPick();
    });
    box.appendChild(b);
  }
}

export function showTab(t) {
  tab = t;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  document.querySelectorAll(".tab").forEach((p) => (p.hidden = p.dataset.pane !== t));
  refresh();
}

// 캐릭터가 바뀌면 불림
export function charChanged() {
  const s = getState();
  if (!s.frames) return;
  ch = G.makeChar(s.frames, s.base.width);
  dirty = { profile: true, emote: true, goods: true };
  // 스티커 자세 목록
  const sel = $("sticker-pose");
  if (!sel.options.length) {
    [["idle:0", "가만히"], ["walk_down:0", "정면 걷기"], ["jump:1", "점프"], ["walk_right:0", "오른쪽"], ["walk_left:0", "왼쪽"], ["walk_up:0", "뒷모습"]].forEach(([v, l]) => sel.add(new Option(`자세: ${l}`, v)));
    for (const e of G.EMOTES) sel.add(new Option(`이모티콘: ${e.text}`, `emote:${e.id}`));
  }
  refresh();
}

let timer = null;
function refresh() {
  clearTimeout(timer);
  timer = setTimeout(render, 60);
}

function render() {
  if (!ch) return;
  if (tab === "profile" && dirty.profile) { drawFit($("cv-profile"), profileCanvas(640)); dirty.profile = false; }
  if (tab === "emote" && dirty.emote) { buildEmotes(); dirty.emote = false; }
  if (tab === "goods" && dirty.goods) { drawGoods(); dirty.goods = false; }
}

function drawFit(cv, src) {
  cv.width = src.width; cv.height = src.height;
  const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false; ctx.drawImage(src, 0, 0);
}
// 미리보기는 작게 줄여서 (큰 인쇄용 이미지를 화면에 그대로 두지 않음)
function drawPreview(cv, src, maxSide = 480) {
  const k = Math.min(1, maxSide / Math.max(src.width, src.height));
  cv.width = Math.round(src.width * k); cv.height = Math.round(src.height * k);
  const ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = k < 1; ctx.drawImage(src, 0, 0, cv.width, cv.height);
}

const pose = (v) => { const [anim, i] = v.split(":"); return { anim, i: +i }; };
function profileCanvas(size) {
  return G.renderProfile(ch, {
    scene: state.profileScene, color: $("profile-color").value,
    framing: document.querySelector("input[name=framing]:checked").value,
    pose: pose($("profile-pose").value), size,
  });
}

// ── 이모티콘 ──
let emoteAnim = [];
function emoteOpts(e) {
  return { text: emoteText[e.id] ?? e.text, textColor: $("emote-color").value, showText: $("emote-text").checked };
}
function buildEmotes() {
  const box = $("emotes");
  if (box.childElementCount !== G.EMOTES.length) {
    box.innerHTML = "";
    for (const e of G.EMOTES) {
      const el = document.createElement("div");
      el.className = "emote";
      const cv = document.createElement("canvas");
      cv.title = "눌러서 GIF 받기";
      cv.addEventListener("click", () => downloadEmote(e));
      const inp = document.createElement("input");
      inp.value = emoteText[e.id] ?? e.text; inp.maxLength = 8;
      inp.addEventListener("input", () => { emoteText[e.id] = inp.value; renderEmoteCard(e); });
      el.append(cv, inp);
      box.appendChild(el);
    }
  }
  G.EMOTES.forEach(renderEmoteCard);
}
function renderEmoteCard(e) {
  const i = G.EMOTES.indexOf(e);
  const cv = $("emotes").children[i].querySelector("canvas");
  const frames = Array.from({ length: G.EMOTE_FRAMES }, (_, t) => G.renderEmote(ch, e, t, emoteOpts(e)).low);
  cv.width = frames[0].width; cv.height = frames[0].height;
  emoteAnim[i] = { cv, frames };
}
export function tickViews(t) {
  if (tab !== "emote") return;
  const k = Math.floor(t / G.EMOTE_MS);
  for (const a of emoteAnim) {
    if (!a) continue;
    const ctx = a.cv.getContext("2d");
    ctx.clearRect(0, 0, a.cv.width, a.cv.height);
    ctx.drawImage(a.frames[k % a.frames.length], 0, 0);
  }
}
function canvasToImg(c) { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height); return { width: c.width, height: c.height, data: d.data }; }
function emoteGif(e) {
  const frames = G.emoteFrames(ch, e, emoteOpts(e)).map(canvasToImg);
  return encodeGif(frames, G.EMOTE_MS);
}
function downloadEmote(e) {
  const n = String(G.EMOTES.indexOf(e) + 1).padStart(2, "0");
  save(new Blob([emoteGif(e)], { type: "image/gif" }), `${fileName()}_emoticon_${n}_${e.id}.gif`);
}
async function downloadAllEmotes() {
  const btn = $("dl-emotes"); btn.disabled = true;
  const files = [];
  for (const [i, e] of G.EMOTES.entries()) {
    btn.textContent = `만드는 중… ${i + 1}/${G.EMOTES.length}`;
    await new Promise((r) => setTimeout(r, 0));
    const n = String(i + 1).padStart(2, "0");
    const text = (emoteText[e.id] ?? e.text).replace(/[^\w가-힣ㄱ-ㅎ]+/g, "") || e.id;
    files.push({ name: `움직이는/${n}_${text}.gif`, data: emoteGif(e) });
    const still = G.emoteFrames(ch, e, emoteOpts(e))[0];
    files.push({ name: `멈춘/${n}_${text}.png`, data: new Uint8Array(await (await G.canvasToBlob(still)).arrayBuffer()) });
  }
  download(makeZip(files), `${fileName()}_emoticons.zip`);
  btn.disabled = false; btn.textContent = "전체 받기 (ZIP · GIF 16 + PNG 16)";
}

// ── 굿즈 ──
function poseCanvas(v) {
  if (v.startsWith("emote:")) {
    const e = G.EMOTES.find((x) => x.id === v.slice(6));
    return G.renderEmote(ch, e, 0, emoteOpts(e)).low;
  }
  const p = pose(v);
  return ch.canv[p.anim][p.i];
}
function stickerCanvas() { return G.renderSticker(ch, poseCanvas($("sticker-pose").value), +$("sticker-cm").value); }
function sheetItems() {
  const poses = ["idle:0", "walk_down:0", "jump:1", "walk_right:0", "walk_left:2", "walk_up:0"].map(poseCanvas);
  const emotes = G.EMOTES.map((e) => G.renderEmote(ch, e, 0, emoteOpts(e)).low);
  // 이모티콘 장면은 투명 배경 그대로 칼선을 두름 (밤 장면처럼 배경이 있는 것도 그대로)
  // 밤 장면(배경 원)·꽃가루는 칼선으로 자르기 어려워서 빼고, 이모티콘 14 + 기본 자세 1 = 15칸
  return [...emotes.filter((_, i) => !["night", "confetti"].includes(G.EMOTES[i].fx)), poses[0]].slice(0, 15);
}
function keyringCanvas(cm) { return G.renderKeyring(ch, { shape: $("key-shape").value, scene: $("key-scene").value, cm: +cm }); }
function wallCanvas() {
  const [w, h] = $("wall-size").value.split("x").map(Number);
  return G.renderWallpaper(ch, { scene: $("wall-scene").value, w, h, style: $("wall-style").value, color: "#ffe3ec" });
}
function drawGoods() {
  drawPreview($("cv-sticker"), stickerCanvas(), 440);
  drawPreview($("cv-sheet"), G.renderStickerSheet(ch, sheetItems()), 440);
  drawPreview($("cv-keyring"), keyringCanvas(5), 440);
  drawPreview($("cv-wall"), wallCanvas(), 520);
}

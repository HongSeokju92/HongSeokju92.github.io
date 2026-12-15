// node --test tools/optics/tests
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../lighting-core.js");

function plate(W, H, mat, feature) {
  const n = W * H;
  const s = { W, H, height: new Float32Array(n), albedo: new Float32Array(n).fill(mat.albedo), ks: new Float32Array(n).fill(mat.ks),
    rough: new Float32Array(n).fill(mat.rough), trans: new Float32Array(n).fill(mat.trans || 0), part: new Uint8Array(n).fill(1) };
  const mask = new Uint8Array(n);
  if (feature) feature(s, mask);
  return { s, mask };
}
const GLOSSY = { albedo: 0.08, ks: 0.9, rough: 0.03 };
// 가로 V홈 스크래치 (폭 4px, 경사 45°)
const scratch = (s, m) => { const y0 = s.H >> 1; for (let x = 4; x < s.W - 4; x++) for (let d = -2; d <= 2; d++) { const i = (y0 + d) * s.W + x; s.height[i] = -(2 - Math.abs(d)); m[i] = 1; } };
const mean = (img, idx) => idx.reduce((a, i) => a + img[i], 0) / idx.length;

test("조명 샘플: 입체각 합이 형태에 맞음", () => {
  const dome = L.lightSamples("dome").samples.reduce((a, s) => a + s.w, 0);
  assert.ok(dome > 5 && dome < 2 * Math.PI, dome);
  for (const t of ["coaxial", "ring", "bar", "dome"]) for (const s of L.lightSamples(t, 30).samples) assert.ok(Math.abs(Math.hypot(...s.dir) - 1) < 1e-9);
  // 링 15°는 바닥에 가깝다
  const z = L.lightSamples("ring", 15).samples[1].dir[2];
  assert.ok(Math.abs(z - Math.sin(15 * L.DEG)) < 1e-9);
});

test("평평한 광택면: 동축은 밝고, 저각 링은 어둡다", () => {
  const { s } = plate(40, 40, GLOSSY);
  const c = L.render(s, { type: "coaxial", fieldDeg: 0 });
  const r = L.render(s, { type: "ring", elev: 15, fieldDeg: 0 });
  assert.ok(c[820] > 10 * r[820], `${c[820]} vs ${r[820]}`);
});

test("광택면 스크래치: 동축에서 어둡게, 저각에서 밝게", () => {
  const { s, mask } = plate(48, 48, GLOSSY, scratch);
  const idx = [], bg = [];
  mask.forEach((v, i) => (v ? idx : bg).push(i));
  const c = L.render(s, { type: "coaxial", fieldDeg: 0 });
  const r = L.render(s, { type: "ring", elev: 15, fieldDeg: 0 });
  assert.ok(mean(c, idx) < mean(c, bg) * 0.7, "동축: 스크래치 어두움");
  assert.ok(mean(r, idx) > mean(r, bg) * 3, "저각: 스크래치 밝음");
  const sc = L.contrastScores(c, s, { scratch: mask }, L.autoGain(c));
  assert.ok(sc.scratch.score > 0.5, JSON.stringify(sc));
});

test("돔: 평평한 거울면 가운데에 카메라 구멍이 비침", () => {
  const { s } = plate(61, 61, GLOSSY);
  const img = L.render(s, { type: "dome", fieldDeg: 12 });
  const center = img[30 * 61 + 30], edge = img[30 * 61 + 2];
  assert.ok(center < edge * 0.5, `${center} vs ${edge}`);
});

test("백라이트: 바탕은 밝고, 불투명은 검고, 투명은 비침", () => {
  const { s } = plate(10, 10, { albedo: 0.5, ks: 0, rough: 0.5, trans: 0.9 });
  s.part[0] = 0; s.trans[5] = 0;
  const img = L.render(s, { type: "backlight" });
  assert.equal(img[0], 1);
  assert.equal(img[5], 0);
  assert.ok(Math.abs(img[55] - 0.9) < 1e-6);
});

test("무광면: 동축과 돔 모두 확산 반사로 비슷하게 밝음", () => {
  const { s } = plate(30, 30, { albedo: 0.6, ks: 0.02, rough: 0.5 });
  const c = L.render(s, { type: "coaxial", fieldDeg: 0 })[465];
  const d = L.render(s, { type: "dome", fieldDeg: 0 })[465];
  assert.ok(c > 0 && d > 0);
});

test("동축+돔(CDI): 평평한 거울면도 가운데가 어둡지 않음", () => {
  const { s } = plate(61, 61, GLOSSY);
  const img = L.render(s, { type: "cdi", fieldDeg: 12 });
  const center = img[30 * 61 + 30], edge = img[30 * 61 + 2];
  assert.ok(center > edge * 0.7, `${center} vs ${edge}`);
});

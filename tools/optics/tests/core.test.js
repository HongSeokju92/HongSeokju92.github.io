// node --test tools/optics/tests
const test = require("node:test");
const assert = require("node:assert/strict");
const O = require("../optics-core.js");

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} ${a} != ${b} ±${tol}`);
const base = { pitch: 3.45, w: 2448, h: 2048, f: 25, N: 4, wd: 200, ext: 0, mod: 100, dz: 0,
  lambda: 550, cocPx: 2, ic: 11, light: 1, exposureUs: 1000, gainDb: 0, speed: 0 };

test("얇은 렌즈 공식", () => {
  near(O.imageDistance(25, 200), 28.5714, 1e-3);
  near(O.objectDistance(25, 28.5714), 200, 1e-2);
  near(O.focusTravel(25, 100), 625 / 75, 1e-9);
});

test("배율 · 시야 · 해상도 (2/3\" 5MP, 25mm, WD200)", () => {
  const r = O.compute(base);
  assert.equal(r.focusState, "ok");
  near(r.m, 28.5714 / 200, 1e-5);           // 0.142857
  near(r.sensorW, 8.4456, 1e-4);
  near(r.fovW, 8.4456 / r.m, 1e-6);        // ≈ 59.1mm
  near(r.fovW, 59.12, 0.01);
  near(r.resUm, 3.45 / r.m, 1e-9);         // ≈ 24.15 µm/px
  near(r.Neff, 4 * (1 + r.m), 1e-9);       // 작업 F값 = N(1+m)
});

test("회절: 에어리 원반 = 2.44 λ N_eff", () => {
  const r = O.compute(base);
  near(r.airyImgUm, 2.44 * 0.55 * 4 * (1 + r.m), 1e-9);
  // 에어리가 2px이 되는 F값에서 계산하면 airyPx=2
  const r2 = O.compute({ ...base, N: r.nDiffLimit });
  near(r2.airyPx, 2, 1e-9);
});

test("피사계심도: 근접 근사식 2Nc(1+m)/m² 와 일치", () => {
  const r = O.compute(base);
  const c = 2 * 0.00345;
  const approx = (2 * 4 * c * (1 + r.m)) / (r.m * r.m);
  near(r.dof, approx, approx * 0.01);
  near(r.dof, 3.09, 0.01);
  assert.ok(r.dofNear < 200 && r.dofFar > 200);
});

test("피사계심도: 과초점 이상이면 원점이 무한대", () => {
  const d = O.depthOfField(8, 16, 0.01, 1e5);
  assert.equal(d.far, Infinity);
});

test("초점: 너무 가까우면 익스텐션 필요량을 알려 줌", () => {
  const r = O.compute({ ...base, wd: 60 }); // v=42.86, 렌즈 이동량 8.33
  assert.equal(r.focusState, "too_close");
  near(r.extNeeded, 42.857 - 25 - 8.333, 1e-2);
  // 그만큼 익스텐션을 넣으면 초점이 맞음
  const r2 = O.compute({ ...base, wd: 60, ext: r.extNeeded + 0.01 });
  assert.equal(r2.focusState, "ok");
  near(r2.m, 42.857 / 60, 1e-3);
});

test("초점: 익스텐션이 너무 길면 먼 거리에 못 맞춤", () => {
  const r = O.compute({ ...base, ext: 20 });
  assert.equal(r.focusState, "too_far");
  near(r.wdFar, (45 * 25) / 20, 1e-6);
});

test("디포커스: 피사계심도 경계에서 흐림 ≈ 착란원", () => {
  const r0 = O.compute(base);
  const r = O.compute({ ...base, dz: r0.dofFar - 200 });
  near(r.defocusUm, 2 * 3.45, 0.05);
  const r1 = O.compute({ ...base, dz: r0.dofNear - 200 });
  near(r1.defocusUm, 2 * 3.45, 0.05);
});

test("비네팅: 1.1\" 센서에 2/3\" 렌즈면 모서리 어두움, 익스텐션으로 완화", () => {
  const big = { ...base, w: 4096, h: 3000, ic: 11, wd: 1000 };
  const r = O.compute(big);
  assert.equal(r.coversSensor, false);
  assert.ok(r.cornerIllum < 0.2);
  const ok = O.compute({ ...big, ic: 17.6 });
  assert.ok(ok.cornerIllum > 0.7, ok.cornerIllum);
});

test("밝기: F값 한 스톱(√2) 조이면 신호 절반, 기준 조건에서 50%", () => {
  const inf = { ...base, wd: 1e7 };
  near(O.compute(inf).signal, 0.5, 1e-3);
  const a = O.compute(base).signal, b = O.compute({ ...base, N: 4 * Math.SQRT2 }).signal;
  near(b / a, 0.5, 1e-9);
  near(O.compute({ ...base, gainDb: 6.0206 }).signal / a, 2, 1e-3);
});

test("모션 블러: 속도 × 노출 / 해상도", () => {
  const r = O.compute({ ...base, speed: 100, exposureUs: 500 }); // 0.05mm
  near(r.motionPx, 0.05 / (r.resUm / 1000), 1e-9);
});

test("작동거리 ≤ 초점거리면 계산 안 함", () => {
  assert.equal(O.compute({ ...base, wd: 20 }).valid, false);
});

test("역설계: 50mm 시야에서 10µm 스크래치", () => {
  const d = O.design({ fovW: 50, fovH: 40, defectUm: 10, pxPerDefect: 3, wdMin: 100, wdMax: 400, dofMm: 0, speed: 0, surface: "glossy", defect: "scratch" });
  near(d.needRes, 10 / 3, 1e-9);
  assert.equal(d.needPxW, Math.ceil(50000 / (10 / 3)));
  // 15000px 가로가 필요 → 목록의 단일 센서로는 불가
  assert.equal(d.picks.length, 0);
  assert.equal(d.lighting[0].id, "coaxial");
});

test("역설계: 60×50mm, 100µm 결함 → 추천 구성이 목표 해상도·시야를 만족", () => {
  const g = { fovW: 60, fovH: 50, defectUm: 100, pxPerDefect: 3, wdMin: 150, wdMax: 500, dofMm: 2, speed: 200, surface: "matte", defect: "foreign" };
  const d = O.design(g);
  assert.ok(d.picks.length > 0);
  for (const p of d.picks) {
    const r = p.result;
    assert.equal(r.focusState, "ok");
    assert.ok(r.fovW >= 60 - 1e-6 && r.fovH >= 50 - 1e-6, `fov ${r.fovW}x${r.fovH}`);
    assert.ok(r.resUm <= 100 / 3 + 1e-6);
    near(r.signal, 0.5, 1e-6);
    assert.ok(r.motionPx <= 1.0001);
    if (!p.dofConflict) assert.ok(r.dof >= 2 * 0.95, `dof ${r.dof}`);
  }
  assert.ok(d.picks[0].inRange);
});

test("텔레센트릭: 배율 고정, 피사계심도 = 2cN/m², 디포커스 = dz·m²/N", () => {
  const t = { ...base, tele: true, mag: 0.5, N: 8, wd: 110, ic: 16 };
  const r = O.compute(t);
  near(r.m, 0.5, 1e-12);
  near(r.fovW, 8.4456 / 0.5, 1e-6);
  const c = 2 * 0.00345;
  near(r.dof, (2 * c * 8) / 0.25, 1e-9);
  near(r.Neff, 8, 1e-12);
  // 물체가 움직여도 배율(시야)은 그대로, 경계에서 흐림 = 착란원
  const r2 = O.compute({ ...t, dz: r.dof / 2 });
  near(r2.fovW, r.fovW, 1e-12);
  near(r2.defocusUm, c * 1000, 1e-9);
  assert.ok(r2.inDof);
  assert.ok(r.cornerIllum > 0.99);
});

test("역설계: 치수 측정이면 텔레센트릭 대안도 추천", () => {
  const d = O.design({ fovW: 30, fovH: 24, defectUm: 60, pxPerDefect: 3, wdMin: 50, wdMax: 400, dofMm: 3, speed: 0, surface: "matte", defect: "dimension" });
  assert.ok(d.telePick);
  const r = d.telePick.result;
  assert.ok(r.tele && r.fovW >= 30 - 1e-6 && r.fovH >= 24 - 1e-6);
  assert.ok(r.resUm <= 20 + 1e-6);
  if (!d.telePick.dofConflict) assert.ok(r.dof >= 3 * 0.999, r.dof);
  assert.equal(d.lighting[0].id, "backlight");
});

test("원근 오차: 일반 렌즈 1/WD, 텔레센트릭 0", () => {
  near(O.compute(base).scalePerMm, 1 / 200, 1e-12);
  assert.equal(O.compute({ ...base, tele: true, mag: 0.5, N: 8, wd: 110 }).scalePerMm, 0);
});

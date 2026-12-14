/*
 * 광학 계산 엔진 (얇은 렌즈 모델)
 *  - 브라우저: window.OpticsCore, Node: module.exports
 *  - 길이 단위: 입력·출력 모두 mm (픽셀 크기와 파장만 µm, nm)
 *
 *  모델 가정
 *   · 얇은 렌즈, 동공 배율 1, 조리개는 렌즈 위치
 *   · 렌즈 자체 초점 이동량 = 최단 촬영거리(MOD)에 초점을 맞출 때 늘어나는 상거리
 *   · 익스텐션 튜브(스페이서)는 상거리를 그만큼 늘림
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.OpticsCore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // 자주 쓰는 머신비전 센서 (글로벌 셔터 위주)
  const SENSORS = [
    { id: "imx287", name: "IMX287 · 0.4MP · 1/2.9\"", w: 720, h: 540, pitch: 6.9 },
    { id: "imx273", name: "IMX273 · 1.6MP · 1/2.9\"", w: 1440, h: 1080, pitch: 3.45 },
    { id: "imx252", name: "IMX252 · 3.2MP · 1/1.8\"", w: 2048, h: 1536, pitch: 3.45 },
    { id: "imx264", name: "IMX264 · 5MP · 2/3\"", w: 2448, h: 2048, pitch: 3.45 },
    { id: "imx546", name: "IMX546 · 8.1MP · 2/3\"", w: 2856, h: 2848, pitch: 2.74 },
    { id: "imx255", name: "IMX255 · 8.9MP · 1\"", w: 4096, h: 2160, pitch: 3.45 },
    { id: "imx304", name: "IMX304 · 12MP · 1.1\"", w: 4096, h: 3000, pitch: 3.45 },
    { id: "imx183", name: "IMX183 · 20MP · 1\" (롤링)", w: 5472, h: 3648, pitch: 2.4 },
    { id: "imx541", name: "IMX541 · 20MP · 1.1\"", w: 4512, h: 4512, pitch: 2.74 },
    { id: "imx540", name: "IMX540 · 24.5MP · 1.2\"", w: 5328, h: 4608, pitch: 2.74 },
  ];

  // 렌즈 포맷별 이미지 서클 (무한대 초점 기준, mm)
  const LENS_FORMATS = [
    { id: "1/2", name: "1/2\" 렌즈", ic: 8 },
    { id: "2/3", name: "2/3\" 렌즈", ic: 11 },
    { id: "1", name: "1\" 렌즈", ic: 16 },
    { id: "1.1", name: "1.1\" 렌즈", ic: 17.6 },
    { id: "1.2", name: "1.2\" 렌즈", ic: 19.3 },
    { id: "4/3", name: "4/3\" 렌즈", ic: 22 },
    { id: "ff", name: "35mm 풀프레임 렌즈", ic: 43.3 },
  ];

  const WAVELENGTHS = [
    { id: "blue", name: "청색 470nm", nm: 470, color: "#3d7bff" },
    { id: "white", name: "백색 (550nm 기준)", nm: 550, color: "#ffffff" },
    { id: "red", name: "적색 630nm", nm: 630, color: "#ff4b4b" },
    { id: "ir", name: "적외선 850nm", nm: 850, color: "#b06cff" },
  ];

  const FULL_WELL = 10000; // e- (단순화)
  const READ_NOISE = 3; // e-

  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function smoothstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  /** 얇은 렌즈: 물체거리 u → 상거리 v */
  function imageDistance(f, u) { return (u * f) / (u - f); }
  /** 얇은 렌즈: 상거리 v → 물체거리 u */
  function objectDistance(f, v) { return (v * f) / (v - f); }

  /** 렌즈 자체 초점 이동량 (무한대 → MOD) */
  function focusTravel(f, mod) { return (f * f) / (mod - f); }

  /** 피사계심도 (얇은 렌즈 정확식). u: 초점 맞은 거리, c: 허용 착란원(mm) */
  function depthOfField(f, N, c, u) {
    const k = N * c * (u - f);
    const near = (u * f * f) / (f * f + k);
    const denom = f * f - k;
    const far = denom > 0 ? (u * f * f) / denom : Infinity;
    return { near, far, total: far - near };
  }

  /** 상면 위 반지름 r(mm)에서의 상대 조도 (1 = 중심) */
  function relativeIllumination(r, v, icEff) {
    const theta = Math.atan(r / v);
    const natural = Math.pow(Math.cos(theta), 4);
    const R = icEff / 2;
    const mech = 1 - smoothstep(0.97 * R, 1.1 * R, r);
    return natural * mech;
  }

  /**
   * 전체 계산
   * p = { pitch, w, h, f, N, wd, ext, mod, dz, lambda, cocPx, ic,
   *       light, exposureUs, gainDb, speed }
   */
  function compute(p) {
    const r = { warnings: [] };
    const pitchMm = p.pitch / 1000;
    const lambdaMm = p.lambda / 1e6;
    const sensorW = p.w * pitchMm;
    const sensorH = p.h * pitchMm;
    const sensorDiag = Math.hypot(sensorW, sensorH);
    Object.assign(r, { sensorW, sensorH, sensorDiag });

    if (!(p.wd > p.f * 1.0001)) {
      r.valid = false;
      r.warnings.push({ level: "error", text: "작동거리가 초점거리보다 짧으면 실상이 맺히지 않아요." });
      return r;
    }
    r.valid = true;

    // ── 초점 ──
    const mod = Math.max(p.mod, p.f * 1.05);
    const travel = focusTravel(p.f, mod);
    const vMin = p.f + p.ext;
    const vMax = p.f + p.ext + travel;
    const vNeed = imageDistance(p.f, p.wd);
    const v = clamp(vNeed, vMin, vMax);
    const uFocus = objectDistance(p.f, v);
    const wdNear = objectDistance(p.f, vMax);
    const wdFar = p.ext > 0 ? objectDistance(p.f, vMin) : Infinity;
    let focusState = "ok";
    if (vNeed > vMax + 1e-9) focusState = "too_close";
    else if (vNeed < vMin - 1e-9) focusState = "too_far";
    Object.assign(r, { travel, vMin, vMax, vNeed, v, uFocus, wdNear, wdFar, focusState,
      extNeeded: Math.max(0, vNeed - p.f - travel), extMax: vNeed - p.f });

    if (focusState === "too_close")
      r.warnings.push({ level: "warn", text: `작동거리가 너무 가까워 초점이 안 맞아요. 익스텐션을 ${(vNeed - vMax + p.ext).toFixed(1)}mm 이상으로 늘리거나 작동거리를 ${wdNear.toFixed(0)}mm 이상으로 하세요.` });
    if (focusState === "too_far")
      r.warnings.push({ level: "warn", text: `익스텐션이 길어서 이 거리에 초점이 안 맞아요. 이 구성으로는 작동거리 ${wdFar.toFixed(0)}mm까지만 맞출 수 있어요 (익스텐션 ${Math.max(0, vNeed - p.f).toFixed(1)}mm 이하 필요).` });

    // ── 배율 · 시야 · 해상도 ──
    const m = v / p.wd; // 작동거리 위치 물체의 배율
    const fovW = sensorW / m, fovH = sensorH / m;
    const resUm = p.pitch / m; // 물체 기준 µm/px
    Object.assign(r, { m, fovW, fovH, fovDiag: sensorDiag / m, resUm });

    // ── 조리개 · 회절 ──
    const D = p.f / p.N;
    const Neff = (p.N * v) / p.f; // 작업 F값 = N(1+m)
    const airyImgUm = 2.44 * lambdaMm * Neff * 1000; // 에어리 원반 지름 (센서)
    const airyObjUm = airyImgUm / m;
    const airyPx = airyImgUm / p.pitch;
    const rayleighObjUm = airyObjUm / 2; // 1.22λN 분해능 (물체 기준)
    // 에어리 원반이 2픽셀이 되는 F값 (이보다 조이면 회절이 해상도를 깎음)
    const nDiffLimit = (2 * p.pitch) / (2.44 * p.lambda / 1000 * (v / p.f));
    Object.assign(r, { D, Neff, airyImgUm, airyObjUm, airyPx, rayleighObjUm, nDiffLimit });

    // ── 피사계심도 ──
    const c = p.cocPx * pitchMm;
    const dof = depthOfField(p.f, p.N, c, uFocus);
    Object.assign(r, { coc: c, dofNear: dof.near, dofFar: dof.far, dof: dof.total });

    // ── 물체 위치(작동거리 + 오프셋)의 디포커스 ──
    const uObj = p.wd + (p.dz || 0);
    let defocusUm = 0;
    if (uObj > p.f * 1.0001) {
      const vObj = imageDistance(p.f, uObj);
      defocusUm = (D * Math.abs(v - vObj) / vObj) * 1000;
    } else defocusUm = 1e4;
    const defocusPx = defocusUm / p.pitch;
    const inDof = uObj >= dof.near && uObj <= dof.far;

    // ── 모션 블러 ──
    const tS = p.exposureUs / 1e6;
    const motionMm = (p.speed || 0) * tS;
    const motionPx = motionMm / (resUm / 1000);

    // ── 전체 흐림 (가우시안 근사: 표준편차, 센서 µm) ──
    const sDef = defocusUm / 4; // 균일 원반 → σ≈d/4
    const sAiry = 0.42 * lambdaMm * Neff * 1000; // 에어리 중심부 가우시안 근사
    const sigmaUm = Math.hypot(sDef, sAiry);
    Object.assign(r, { uObj, defocusUm, defocusPx, inDof, motionMm, motionPx,
      sigmaUm, sigmaPx: sigmaUm / p.pitch, sigmaDefUm: sDef, sigmaAiryUm: sAiry });

    // 실제로 구분 가능한 최소 크기 (물체 기준 µm): 픽셀 나이퀴스트 vs 흐림
    const nyquistUm = 2 * resUm;
    const blurLimitUm = (2.355 * sigmaUm) / m; // 흐림 FWHM
    const motionUm = motionMm * 1000;
    const effResUm = Math.max(nyquistUm, Math.hypot(blurLimitUm, motionUm, 0));
    const limitedBy = effResUm === nyquistUm ? "pixel"
      : (motionUm > blurLimitUm ? "motion" : (sDef > sAiry ? "defocus" : "diffraction"));
    Object.assign(r, { nyquistUm, blurLimitUm, effResUm, limitedBy, minDefectUm: Math.max(3 * resUm, effResUm) });

    // ── 비네팅 ──
    const icEff = p.ic * (v / p.f); // 익스텐션을 쓰면 상의 원뿔이 커짐
    const cornerIllum = relativeIllumination(sensorDiag / 2, v, icEff);
    const edgeIllum = relativeIllumination(sensorW / 2, v, icEff);
    Object.assign(r, { icEff, cornerIllum, edgeIllum, coversSensor: icEff >= sensorDiag });
    if (icEff < sensorDiag * 0.98)
      r.warnings.push({ level: "warn", text: `렌즈 이미지 서클(${icEff.toFixed(1)}mm)이 센서 대각선(${sensorDiag.toFixed(1)}mm)보다 작아서 모서리가 어두워져요.` });

    // ── 밝기 · 노출 ──
    // 기준: 조명 100%, 1000µs, 3.45µm, 0dB, 작업 F값 4 → 신호 50%
    const gain = Math.pow(10, (p.gainDb || 0) / 20);
    const raw = 0.5 * (p.light ?? 1) * (p.exposureUs / 1000) * Math.pow(p.pitch / 3.45, 2) * Math.pow(4 / Neff, 2);
    const electrons = Math.min(raw, 1.5) * FULL_WELL;
    const signal = raw * gain; // 1 = 포화
    const noise = (gain * Math.sqrt(Math.min(raw, 1) * FULL_WELL + READ_NOISE * READ_NOISE)) / FULL_WELL;
    const snrDb = 20 * Math.log10(Math.max(1e-9, Math.min(raw, 1) * FULL_WELL) / Math.sqrt(Math.min(raw, 1) * FULL_WELL + READ_NOISE * READ_NOISE));
    Object.assign(r, { gain, rawSignal: raw, signal, noise, electrons, snrDb, saturated: signal > 1 });
    if (signal > 1) r.warnings.push({ level: "warn", text: "밝기가 포화됐어요. 노출 시간·게인·조명을 줄이거나 조리개를 조이세요." });
    else if (signal < 0.12) r.warnings.push({ level: "info", text: "이미지가 많이 어두워요. 노출·조명을 늘리거나 조리개를 여세요 (게인은 노이즈도 같이 키워요)." });

    if (p.N > nDiffLimit * 1.15)
      r.warnings.push({ level: "info", text: `F${p.N} 에서는 회절 흐림(에어리 ${airyPx.toFixed(1)}px)이 픽셀보다 커요. F${nDiffLimit.toFixed(1)} 근처가 해상도 한계예요.` });
    if (!inDof && Math.abs(p.dz || 0) > 0)
      r.warnings.push({ level: "info", text: `물체가 피사계심도 밖에 있어요 (흐림 ${defocusPx.toFixed(1)}px).` });
    if (motionPx > 1)
      r.warnings.push({ level: "info", text: `이동 중 노출로 ${motionPx.toFixed(1)}px 끌림이 생겨요. 노출 시간을 줄이고 그만큼 조명을 밝게 하세요.` });

    return r;
  }

  return { SENSORS, LENS_FORMATS, WAVELENGTHS, imageDistance, objectDistance, focusTravel,
    depthOfField, relativeIllumination, compute, clamp, smoothstep };
});

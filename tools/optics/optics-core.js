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


  // 일반 렌즈 (얇은 렌즈) 기하
  function geomThin(p, r, pitchMm, lambdaMm, sensorW, sensorH, sensorDiag) {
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

    Object.assign(r, { uObj, defocusUm, inDof, icEff: p.ic * (v / p.f), vIllum: v, tele: false });
  }

  // 물체측 텔레센트릭 렌즈: 배율 고정, N = 작업 F값, 초점은 사양 WD
  function geomTele(p, r, pitchMm, lambdaMm, sensorW, sensorH, sensorDiag) {
    const m = p.mag;
    const N = p.N;
    const fovW = sensorW / m, fovH = sensorH / m;
    const resUm = p.pitch / m;
    const c = p.cocPx * pitchMm;
    const half = (c * N) / (m * m); // 착란원 c가 되는 물체 이동량
    const airyImgUm = 2.44 * lambdaMm * N * 1000;
    const nDiffLimit = (2 * p.pitch) / (2.44 * (p.lambda / 1000));
    const dz = p.dz || 0;
    const defocusUm = ((Math.abs(dz) * m * m) / N) * 1000;
    Object.assign(r, {
      tele: true, travel: 0, vMin: 0, vMax: 0, vNeed: 0, v: 0, uFocus: p.wd, wdNear: p.wd, wdFar: p.wd, focusState: "ok",
      extNeeded: 0, extMax: 0, m, fovW, fovH, fovDiag: sensorDiag / m, resUm,
      D: Math.hypot(fovW, fovH) * 1.1, Neff: N, airyImgUm, airyObjUm: airyImgUm / m, airyPx: airyImgUm / p.pitch,
      rayleighObjUm: airyImgUm / m / 2, nDiffLimit,
      coc: c, dofNear: p.wd - half, dofFar: p.wd + half, dof: 2 * half,
      uObj: p.wd + dz, defocusUm, inDof: Math.abs(dz) <= half, icEff: p.ic, vIllum: 1e6,
      frontDia: Math.hypot(fovW, fovH),
    });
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

    if (p.tele) {
      geomTele(p, r, pitchMm, lambdaMm, sensorW, sensorH, sensorDiag);
    } else {
      if (!(p.wd > p.f * 1.0001)) {
        r.valid = false;
        r.warnings.push({ level: "error", text: "작동거리가 초점거리보다 짧으면 실상이 맺히지 않아요." });
        return r;
      }
      geomThin(p, r, pitchMm, lambdaMm, sensorW, sensorH, sensorDiag);
    }
    r.valid = true;
    const { m, resUm, Neff, defocusUm, inDof, airyPx, nDiffLimit } = r;
    const defocusPx = defocusUm / p.pitch;

    // ── 모션 블러 ──
    const tS = p.exposureUs / 1e6;
    const motionMm = (p.speed || 0) * tS;
    const motionPx = motionMm / (resUm / 1000);

    // ── 전체 흐림 (가우시안 근사: 표준편차, 센서 µm) ──
    const sDef = defocusUm / 4; // 균일 원반 → σ≈d/4
    const sAiry = 0.42 * lambdaMm * Neff * 1000; // 에어리 중심부 가우시안 근사
    const sigmaUm = Math.hypot(sDef, sAiry);
    // 높이(거리)가 1mm 바뀔 때 상 크기 변화율: 일반 렌즈는 원근 때문에 ≈ 1/WD, 텔레센트릭은 0
    r.scalePerMm = r.tele ? 0 : 1 / r.uObj;
    Object.assign(r, { defocusPx, motionMm, motionPx,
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
    const icEff = r.icEff;
    const cornerIllum = relativeIllumination(sensorDiag / 2, r.vIllum, icEff);
    const edgeIllum = relativeIllumination(sensorW / 2, r.vIllum, icEff);
    Object.assign(r, { cornerIllum, edgeIllum, coversSensor: icEff >= sensorDiag * 0.98 });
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


  // ─────────────────────────────────────────────
  //  역설계: 목표 → 구성 추천
  // ─────────────────────────────────────────────
  const FOCALS = [6, 8, 12, 16, 25, 35, 50, 75, 100];
  const F_STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
  const defaultMod = (f) => Math.max(100, 4 * f);
  const snapStop = (n) => F_STOPS.find((x) => x >= n - 1e-9) || F_STOPS[F_STOPS.length - 1];

  // 표면 × 결함 → 조명 추천 (순서 = 우선순위)
  const LIGHTING_RULES = {
    glossy: {
      scratch: [["coaxial", "평평한 광택면은 동축 조명을 정반사로 받아 밝게 보이고, 스크래치는 빛을 옆으로 흩어서 어둡게 드러나요 (명시야)."], ["lowangle", "스크래치가 아주 얕으면 낮은 각도 조명(암시야)에서 배경은 어둡고 스크래치 가장자리만 밝게 빛나요."]],
      dent: [["lowangle", "찍힘·눌림은 낮은 각도 조명에서 경사면이 그림자와 반짝임을 만들어 잘 보여요."], ["coaxial", "평면도가 좋은 면이면 동축 조명에서 기울어진 부분이 어둡게 보여요."]],
      foreign: [["coaxial", "광택면 위 이물은 정반사가 깨져서 동축 조명에서 어둡게 보여요."], ["dome", "표면 반사 얼룩을 없애고 이물 색 차이만 보려면 돔 조명."]],
      print: [["cdi", "평평한 광택면 인쇄는 돔만 쓰면 가운데에 카메라 구멍이 비쳐요. 구멍 자리를 동축광으로 채운 동축+돔(CDI)이 가장 균일해요."], ["coaxial", "평평하면 동축 조명도 반사 없이 고르게 비춰요."]],
      engrave: [["lowangle", "각인은 높낮이 차이라 낮은 각도 조명에서 테두리가 선명해져요."], ["coaxial", "레이저 각인처럼 표면 결이 바뀐 경우 동축 조명에서 어둡게 보여요."]],
      dimension: [["backlight", "외곽 치수는 백라이트로 실루엣을 만들면 표면 반사와 상관없이 경계가 가장 안정적이에요."], ["coaxial", "윗면 패턴 치수라면 동축 조명."]],
    },
    matte: {
      scratch: [["lowangle", "무광면 스크래치는 결이 달라져서 낮은 각도 조명에서 밝은 선으로 떠올라요."], ["ring", "깊은 스크래치는 링 조명에서도 그림자로 보여요."]],
      dent: [["lowangle", "낮은 각도 조명이 찍힘 경사면에 그림자를 만들어요."], ["bar", "한 방향 바 조명으로 그림자 방향을 정해 주면 판정이 안정적이에요."]],
      foreign: [["ring", "무광면 이물은 색·밝기 차이로 보이므로 링 조명으로 고르게 비추면 충분해요."], ["lowangle", "얇은 먼지·섬유는 낮은 각도에서 빛나서 더 잘 보여요."]],
      print: [["ring", "무광면 인쇄는 링 조명이나 바 조명으로 고르게 비추면 대비가 좋아요."], ["dome", "굴곡이 있으면 돔 조명."]],
      engrave: [["lowangle", "각인 테두리 그림자를 만들려면 낮은 각도 조명."], ["bar", "한쪽 바 조명으로 그림자를 강조."]],
      dimension: [["backlight", "외곽 치수는 백라이트 실루엣이 가장 정확해요."], ["ring", "윗면 특징 치수라면 링 조명."]],
    },
    transparent: {
      scratch: [["lowangle", "투명체 스크래치는 낮은 각도나 옆에서 비추면 빛이 흩어져 밝은 선으로 보여요 (암시야)."], ["backlight", "백라이트 앞에서는 굴절 때문에 어두운 선으로 보여요."]],
      dent: [["backlight", "투명체의 눌림·기포는 백라이트에서 굴절 차이로 테두리가 보여요."], ["lowangle", "암시야로 경계만 밝게."]],
      foreign: [["backlight", "투명체 안 이물·기포는 백라이트에서 어두운 점으로 가장 잘 보여요."], ["lowangle", "흰 이물은 암시야에서 밝게 빛나요."]],
      print: [["backlight", "투명 필름 인쇄는 백라이트로 투과 대비를 보면 안정적이에요."], ["coaxial", "윗면 인쇄 반사를 볼 때는 동축."]],
      engrave: [["lowangle", "투명체 각인은 낮은 각도에서 빛을 흩어 밝게 보여요."], ["backlight", "깊은 각인은 백라이트에서도 보여요."]],
      dimension: [["backlight", "투명체도 외곽은 백라이트에서 굴절로 경계가 생겨요. 확산판 백라이트를 쓰세요."], ["lowangle", "가장자리를 밝게 띄우는 암시야도 방법."]],
    },
    curved: {
      scratch: [["dome", "곡면 광택면은 방향마다 반사가 달라서 돔 조명으로 반사를 고르게 만든 뒤 스크래치 대비를 봐요."], ["lowangle", "곡률이 작으면 낮은 각도 링 조명."]],
      dent: [["dome", "곡면의 찍힘은 돔 조명에서 반사 왜곡으로 보이지만 대비가 약할 수 있어요. 줄무늬 조명(패턴)도 고려."], ["bar", "곡면을 따라 바 조명 반사선이 휘는 모양으로 찍힘을 볼 수 있어요."]],
      foreign: [["dome", "곡면 위 이물은 돔 조명으로 반사를 없애야 보여요."], ["ring", "무광 곡면이면 링 조명."]],
      print: [["dome", "캔·병 같은 곡면 인쇄는 돔 조명이 표준이에요."], ["bar", "넓은 확산 바 조명 두 개를 양쪽에."]],
      engrave: [["lowangle", "곡면 각인도 낮은 각도 조명으로 테두리를 띄워요."], ["dome", "반사가 심하면 돔."]],
      dimension: [["backlight", "곡면 물체 외곽은 백라이트 실루엣."], ["dome", "윗면 특징은 돔."]],
    },
  };
  const LIGHT_NAMES = { cdi: "동축 + 돔 조명 (CDI)", coaxial: "동축 조명", ring: "링 조명", dome: "돔 조명", bar: "바 조명", backlight: "백라이트", lowangle: "저각도 링 조명 (암시야)" };

  /**
   * goal = { fovW, fovH, defectUm, pxPerDefect, wdMin, wdMax, dofMm, speed,
   *          surface, defect, cocPx, lambda }
   */
  function design(g) {
    const pxPer = g.pxPerDefect || 3;
    const lambda = g.lambda || 550;
    const cocPx = g.cocPx || 2;
    const needRes = g.defectUm / pxPer; // µm/px 이하여야 함
    const needPxW = Math.ceil((g.fovW * 1000) / needRes);
    const needPxH = Math.ceil((g.fovH * 1000) / needRes);
    const steps = [];
    steps.push(`결함 ${g.defectUm}µm 를 ${pxPer}픽셀 이상으로 덮으려면 해상도가 ${needRes.toFixed(2)} µm/px 이하여야 해요.`);
    steps.push(`시야 ${g.fovW}×${g.fovH}mm 를 그 해상도로 담으려면 최소 ${needPxW.toLocaleString()}×${needPxH.toLocaleString()} 픽셀이 필요해요.`);

    const candidates = [];
    for (const s of SENSORS) {
      const sW = (s.w * s.pitch) / 1000, sH = (s.h * s.pitch) / 1000;
      const m = Math.min(sW / g.fovW, sH / g.fovH); // 두 축 모두 시야를 덮는 배율
      const res = s.pitch / m;
      if (res > needRes * 1.0001) continue;
      const diag = Math.hypot(sW, sH);
      const fmt = LENS_FORMATS.find((x) => x.ic >= diag * 0.98) || LENS_FORMATS[LENS_FORMATS.length - 1];
      // 렌즈 고르기
      let best = null;
      for (const f of FOCALS) {
        const wd = (f * (1 + m)) / m; // u = f(1+m)/m
        const v = f * (1 + m);
        const mod = defaultMod(f);
        const travel = focusTravel(f, mod);
        const ext = Math.max(0, v - f - travel);
        const inRange = wd >= g.wdMin && wd <= g.wdMax;
        const target = Math.sqrt(g.wdMin * g.wdMax);
        let score = Math.abs(Math.log(wd / target));
        if (!inRange) score += 5 + Math.abs(Math.log(wd / (wd < g.wdMin ? g.wdMin : g.wdMax))) * 4;
        if (ext > 0) score += 0.6 + ext / f;
        if (f < 8 && m > 0.05) score += 1; // 짧은 렌즈는 왜곡이 큼
        if (!best || score < best.score) best = { f, wd, v, mod, ext: Math.ceil(ext * 2) / 2, inRange, score };
      }
      // 조리개: 피사계심도 vs 회절
      const c = (cocPx * s.pitch) / 1000;
      const nDof = g.dofMm > 0 ? (g.dofMm * m * m) / (2 * c * (1 + m)) : 0;
      const nDiff = (2 * s.pitch) / (2.44 * (lambda / 1000) * (1 + m));
      let N = snapStop(Math.max(2.8, nDof));
      const dofConflict = nDof > nDiff * 1.3;
      // 픽셀 여유 · 비용 점수
      const margin = needRes / res; // 1 이상
      const mp = (s.w * s.h) / 1e6;
      const score = best.score + mp * 0.05 + (margin > 2.5 ? (margin - 2.5) * 0.3 : 0) + (margin < 1.25 ? (1.25 - margin) * 4 : 0) + (dofConflict ? 2 : 0) + (best.inRange ? 0 : 3);
      candidates.push({ sensor: s, m, res, margin, fmt, lens: best, N, nDof, nDiff, dofConflict, score });
    }
    candidates.sort((a, b) => a.score - b.score);
    const picks = candidates.slice(0, 3).map((c) => finishPick(c, g, lambda, cocPx));
    if (!picks.length) steps.push("목록의 센서로는 이 시야와 결함 크기를 한 번에 볼 수 없어요. 시야를 나눠 여러 번 찍거나(여러 대 카메라·이동 촬영), 라인 스캔 카메라를 고려하세요.");
    const rules = (LIGHTING_RULES[g.surface] || LIGHTING_RULES.matte)[g.defect] || LIGHTING_RULES.matte.foreign;
    const lighting = rules.map(([id, why]) => ({ id, name: LIGHT_NAMES[id], why }));
    let wl = null;
    if (picks[0] && picks[0].N > picks[0].nDiff * 0.9) wl = "회절 한계 근처라서 청색(470nm) 조명을 쓰면 에어리 원반이 15% 작아져요.";
    else if (g.defect === "print") wl = "인쇄 색과 반대 색 조명을 쓰면 글자가 더 진하게 보여요 (빨간 글자 → 녹색·청색 조명).";
    else if (g.surface === "transparent") wl = "투명체는 적외선보다 가시광·청색에서 굴절 대비가 더 잘 나와요.";
    const wantTele = g.defect === "dimension" || picks.some((x) => x.dofConflict) || (g.dofMm > 0 && picks.length && picks[0].result.dof < g.dofMm);
    const telePick = wantTele ? designTele(g, needRes, lambda, cocPx) : null;
    return { needRes, needPxW, needPxH, steps, picks, telePick, lighting, wavelengthTip: wl, candidatesCount: candidates.length };
  }


  // 텔레센트릭 대안 (치수 측정, 깊은 피사계심도가 필요할 때)
  const TELE_MAGS = [0.05, 0.08, 0.1, 0.13, 0.16, 0.2, 0.25, 0.3, 0.4, 0.5, 0.75, 1, 1.5, 2, 3, 4];
  const TELE_N = [5.6, 8, 11, 16, 22];
  function designTele(g, needRes, lambda, cocPx) {
    let best = null;
    for (const s of SENSORS) {
      const sW = (s.w * s.pitch) / 1000, sH = (s.h * s.pitch) / 1000;
      const mFit = Math.min(sW / g.fovW, sH / g.fovH);
      const mag = [...TELE_MAGS].reverse().find((x) => x <= mFit * 1.0001);
      if (!mag) continue;
      const res = s.pitch / mag;
      if (res > needRes * 1.0001) continue;
      const c = (cocPx * s.pitch) / 1000;
      const nDof = g.dofMm > 0 ? (g.dofMm * mag * mag) / (2 * c) : 0;
      const N = TELE_N.find((x) => x >= nDof - 1e-9) || TELE_N[TELE_N.length - 1];
      const nDiff = (2 * s.pitch) / (2.44 * (lambda / 1000));
      const front = Math.hypot(sW / mag, sH / mag);
      const margin = needRes / res;
      const score = (s.w * s.h) / 1e6 * 0.05 + (margin < 1.25 ? (1.25 - margin) * 4 : 0) + (margin > 2.5 ? (margin - 2.5) * 0.3 : 0)
        + (N > nDiff * 1.3 ? 2 : 0) + front / 100;
      if (!best || score < best.score) best = { s, mag, res, N, nDof, nDiff, front, margin, score, dofConflict: nDof > nDiff * 1.3 };
    }
    if (!best) return null;
    const wd = best.mag >= 1 ? 65 : best.mag >= 0.3 ? 110 : 180;
    const diag = Math.hypot(best.s.w * best.s.pitch, best.s.h * best.s.pitch) / 1000;
    const fmt = LENS_FORMATS.find((x) => x.ic >= diag * 0.98) || LENS_FORMATS[LENS_FORMATS.length - 1];
    const p = { pitch: best.s.pitch, w: best.s.w, h: best.s.h, f: 50, N: best.N, wd, ext: 0, mod: 100, dz: 0, lambda, cocPx,
      ic: fmt.ic, light: 1, exposureUs: 1000, gainDb: 0, speed: g.speed || 0, tele: true, mag: best.mag };
    let exposureUs = 1000;
    if (g.speed > 0) exposureUs = Math.max(5, Math.floor(((best.res / 1000) / g.speed) * 1e6));
    p.exposureUs = Math.min(exposureUs, 5000);
    const r0 = compute(p);
    p.light = 0.5 / r0.rawSignal;
    const r = compute(p);
    const reasons = [
      `${best.s.name} + 배율 ${best.mag}× 텔레센트릭: 시야 ${r.fovW.toFixed(1)}×${r.fovH.toFixed(1)}mm, ${r.resUm.toFixed(2)} µm/px.`,
      "주광선이 평행해서 물체 높이가 바뀌어도 크기가 그대로예요. 치수 측정 오차(원근 오차)가 없고, 두께가 있는 물체의 옆면이 보이지 않아요.",
      `렌즈 앞 지름이 시야 대각선(${best.front.toFixed(0)}mm)보다 커야 해요${best.front > 100 ? " — 이 정도 크기면 렌즈가 크고 비싸요" : ""}. 작동거리는 렌즈 사양으로 고정 (보통 ${wd}mm 안팎).`,
      g.dofMm > 0
        ? (best.dofConflict ? `피사계심도 ${g.dofMm}mm 에는 작업 F${best.nDof.toFixed(1)} 이 필요한데 회절 한계(F${best.nDiff.toFixed(1)})를 넘어요.` : `피사계심도 ${g.dofMm}mm → 작업 F${best.N} (실제 심도 ${r.dof.toFixed(2)}mm).`)
        : `작업 F${best.N} 기준 피사계심도 ${r.dof.toFixed(2)}mm.`,
      "치수 측정이면 텔레센트릭 백라이트(평행광)와 같이 쓰면 경계가 가장 선명해요.",
    ];
    return { tele: true, sensor: best.s, fmt, mag: best.mag, wd, N: best.N, res: best.res, margin: best.margin, nDiff: best.nDiff, nDof: best.nDof,
      dofConflict: best.dofConflict, inRange: true, exposureUs: p.exposureUs, light: p.light, result: r, params: p, reasons, f: null, ext: 0, mod: 100 };
  }

  function finishPick(c, g, lambda, cocPx) {
    const L = c.lens;
    const p = { pitch: c.sensor.pitch, w: c.sensor.w, h: c.sensor.h, f: L.f, N: c.N, wd: L.wd, ext: L.ext,
      mod: L.mod, dz: 0, lambda, cocPx, ic: c.fmt.ic, light: 1, exposureUs: 1000, gainDb: 0, speed: g.speed || 0 };
    // 노출: 모션 블러 ≤ 1px
    let exposureUs = 1000;
    if (g.speed > 0) exposureUs = Math.max(5, Math.floor(((c.res / 1000) / g.speed) * 1e6));
    exposureUs = Math.min(exposureUs, 5000);
    p.exposureUs = exposureUs;
    // 신호 50%가 되는 조명 세기
    const r0 = compute({ ...p, light: 1 });
    p.light = 0.5 / r0.rawSignal;
    const r = compute(p);
    const reasons = [];
    reasons.push(`${c.sensor.name}: 시야를 ${r.fovW.toFixed(1)}×${r.fovH.toFixed(1)}mm 로 덮으면 ${r.resUm.toFixed(2)} µm/px — 목표(${(g.defectUm / (g.pxPerDefect || 3)).toFixed(2)})보다 ${c.margin.toFixed(2)}배 촘촘해요.`);
    reasons.push(`초점거리 ${L.f}mm 렌즈면 배율 ${c.m.toFixed(3)}× 에서 작동거리 약 ${L.wd.toFixed(0)}mm${L.inRange ? " (허용 범위 안)" : " — 허용 범위를 벗어나요"}${L.ext > 0 ? `, 익스텐션 ${L.ext}mm 필요` : ", 익스텐션 없이 초점 가능"}.`);
    reasons.push(`센서 대각선 ${r.sensorDiag.toFixed(1)}mm 를 덮는 ${c.fmt.name} 이상을 쓰세요.`);
    if (g.dofMm > 0) reasons.push(c.dofConflict
      ? `피사계심도 ${g.dofMm}mm 를 얻으려면 F${c.nDof.toFixed(1)} 이 필요한데, F${c.nDiff.toFixed(1)} 를 넘으면 회절로 해상도가 깎여요. 픽셀이 큰 센서로 배율을 낮추거나 높이 보정(오토포커스·여러 장 촬영)을 고려하세요.`
      : `피사계심도 ${g.dofMm}mm → F${c.nDof.toFixed(1)} 이상 필요, 회절 한계 F${c.nDiff.toFixed(1)} 안이라 F${c.N} 추천 (실제 심도 ${r.dof.toFixed(2)}mm).`);
    else reasons.push(`회절 한계 F${c.nDiff.toFixed(1)} 보다 밝은 F${c.N} 추천 (피사계심도 ${r.dof.toFixed(2)}mm).`);
    if (g.speed > 0) reasons.push(`이동 ${g.speed}mm/s 에서 끌림을 1픽셀 이하로 하려면 노출 ${exposureUs}µs 이하${exposureUs < 100 ? " — 스트로브(순간 점등) 조명을 쓰세요" : ""}.`);
    reasons.push(`이 노출에서 흰 물체가 50% 밝기가 되려면 기준 대비 조명 ${Math.round(p.light * 100)}% 가 필요해요${p.light > 4 ? " — 밝은 조명이나 스트로브 과구동이 필요해요" : ""}.`);
    return { sensor: c.sensor, fmt: c.fmt, f: L.f, wd: L.wd, ext: L.ext, mod: L.mod, N: c.N, m: c.m, res: c.res,
      margin: c.margin, nDiff: c.nDiff, nDof: c.nDof, dofConflict: c.dofConflict, inRange: L.inRange,
      exposureUs, light: p.light, result: r, params: p, reasons };
  }

  return { design, LIGHTING_RULES, LIGHT_NAMES, SENSORS, LENS_FORMATS, WAVELENGTHS, imageDistance, objectDistance, focusTravel,
    depthOfField, relativeIllumination, compute, clamp, smoothstep };
});

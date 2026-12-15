/* 비전 광학 시뮬레이터 — 화면 (계산은 optics-core.js) */
(function () {
  "use strict";
  const O = window.OpticsCore;
  const $ = (s) => document.querySelector(s);

  const F_STOPS = [1.4, 1.8, 2, 2.4, 2.8, 3.5, 4, 4.8, 5.6, 6.7, 8, 9.5, 11, 13, 16, 19, 22, 32];

  const DEFAULTS = {
    sensor: "imx264", pitch: 3.45, w: 2448, h: 2048,
    lensType: "fa", mag: 0.5,
    f: 25, N: 4, lens: "2/3", mod: 100,
    wd: 200, ext: 0, dz: 0,
    wl: "white", cocPx: 2,
    light: 100, exposureUs: 1000, gainDb: 0, speed: 0,
  };
  let S = loadState();

  // ── 슬라이더 정의 ──
  // map: lin | log | list | cubic(±max)
  const CTRL = {
    f: { label: "초점거리", unit: "mm", min: 4, max: 200, map: "log", digits: 1,
      chips: [8, 12, 16, 25, 35, 50, 75, 100],
      tip: "렌즈의 초점거리. 길수록 같은 거리에서 더 좁게(크게) 보이고, 작동거리를 늘려야 같은 시야가 나와요." },
    mag: { label: "광학 배율", unit: "×", min: 0.03, max: 4, map: "log", digits: 3,
      chips: [0.1, 0.25, 0.5, 1, 2],
      tip: "텔레센트릭 렌즈는 배율이 렌즈마다 정해져 있어요 (예: 0.5×). 시야 = 센서 크기 ÷ 배율." },
    N: { label: "조리개 F값", unit: "", map: "list", list: F_STOPS, digits: 1,
      tip: "조리개를 조일수록(F값↑) 피사계심도는 깊어지지만 어두워지고, 회절 때문에 흐려져요. 한 스톱마다 밝기가 절반." },
    mod: { label: "렌즈 최단 촬영거리 (MOD)", unit: "mm", min: 30, max: 3000, map: "log", digits: 0,
      tip: "익스텐션 없이 렌즈 초점 링만으로 맞출 수 있는 가장 가까운 거리. 렌즈 사양서에 나와요. 이보다 가까우면 익스텐션 튜브가 필요해요." },
    wd: { label: "작동거리 (WD)", unit: "mm", min: 10, max: 5000, map: "log", digits: 1,
      tip: "물체에서 렌즈(주점)까지 거리. 가까울수록 배율이 커지고 시야가 좁아져요. 실제 렌즈는 앞면 기준 WD와 조금 차이가 나요." },
    ext: { label: "익스텐션 튜브 · 스페이서", unit: "mm", min: 0, max: 100, map: "lin", step: 0.5, digits: 1,
      chips: [0, 0.5, 1, 2, 5, 10, 20, 40],
      tip: "렌즈와 카메라 사이에 넣어 상거리를 늘려요. 더 가까이 초점을 맞출 수 있어 배율이 커지지만, 먼 곳은 초점이 안 맞고 작업 F값이 커져 어두워져요." },
    dz: { label: "물체 높이 차이 (단차)", unit: "mm", map: "cubic", max: 20, digits: 2,
      tip: "초점은 작동거리에 둔 채 물체만 앞뒤로 옮겨요. 피사계심도를 벗어나면 얼마나 흐려지는지 볼 수 있어요. +는 렌즈에서 멀어지는 방향." },
    cocPx: { label: "허용 착란원", unit: "px", min: 1, max: 5, map: "lin", step: 0.5, digits: 1,
      tip: "이 정도 흐림까지는 '초점이 맞았다'고 보는 기준(픽셀 수). 보통 1~2픽셀. 작게 잡을수록 피사계심도가 얕아져요." },
    light: { label: "조명 세기", unit: "%", min: 1, max: 800, map: "log", digits: 0,
      tip: "물체를 비추는 조명 밝기(상대값). 100%면 F4·1ms·0dB에서 흰 물체가 절반 밝기가 되도록 맞춰 뒀어요." },
    exposureUs: { label: "노출 시간", unit: "µs", min: 5, max: 200000, map: "log", digits: 0,
      chips: [20, 100, 500, 1000, 5000, 20000],
      tip: "길수록 밝아지지만, 물체가 움직이면 그만큼 끌려서(모션 블러) 흐려져요." },
    gainDb: { label: "게인", unit: "dB", min: 0, max: 24, map: "lin", step: 0.5, digits: 1,
      tip: "신호를 전기적으로 키워요. 6dB마다 2배 밝아지지만 노이즈도 같이 커져요. 빛을 늘리는 게 먼저." },
    speed: { label: "물체 이동 속도", unit: "mm/s", map: "cubic0", max: 3000, digits: 1,
      chips: [0, 10, 100, 500, 1000],
      tip: "컨베이어처럼 물체가 움직일 때 속도. 노출 시간 동안 움직인 거리만큼 이미지가 끌려요." },
  };

  // ── 매핑 ──
  const RES = 1000;
  function toSlider(c, v) {
    switch (c.map) {
      case "log": return Math.round((Math.log(v / c.min) / Math.log(c.max / c.min)) * RES);
      case "list": { let bi = 0; c.list.forEach((x, i) => { if (Math.abs(x - v) < Math.abs(c.list[bi] - v)) bi = i; }); return bi; }
      case "cubic": { const t = Math.cbrt(v / c.max); return Math.round(((t + 1) / 2) * RES); }
      case "cubic0": return Math.round(Math.cbrt(v / c.max) * RES);
      default: return Math.round(((v - c.min) / (c.max - c.min)) * RES);
    }
  }
  function fromSlider(c, s) {
    const t = s / RES;
    let v;
    switch (c.map) {
      case "log": v = c.min * Math.pow(c.max / c.min, t); break;
      case "list": return c.list[s];
      case "cubic": { const u = t * 2 - 1; v = c.max * u * u * u; break; }
      case "cubic0": v = c.max * t * t * t; break;
      default: v = c.min + (c.max - c.min) * t; if (c.step) v = Math.round(v / c.step) * c.step;
    }
    return niceRound(v, c.digits);
  }
  function niceRound(v, digits) {
    if (Math.abs(v) >= 100) return Math.round(v);
    const p = Math.pow(10, Math.max(0, digits ?? 2));
    return Math.round(v * p) / p;
  }

  // ── 컨트롤 그리기 ──
  const controlsEl = $("#controls");
  const inputs = {};

  function el(tag, attrs, html) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) { if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (html != null) e.innerHTML = html;
    return e;
  }
  function group(title) {
    const g = el("div", { class: "group" });
    g.appendChild(el("div", { class: "group__title" }, title));
    controlsEl.appendChild(g);
    return g;
  }
  function slider(parent, key) {
    const c = CTRL[key];
    const box = el("div", { class: "ctl" });
    const head = el("div", { class: "ctl__head" });
    head.appendChild(el("div", { class: "ctl__label" }, `${c.label} <span class="q" tabindex="0" data-tip="${c.tip}">?</span>`));
    const val = el("div", { class: "ctl__val" });
    const num = el("input", { type: "number", step: "any" });
    val.appendChild(num);
    val.appendChild(el("span", { class: "ctl__unit" }, c.unit));
    head.appendChild(val);
    box.appendChild(head);
    const rng = el("input", { type: "range", min: 0, max: c.map === "list" ? c.list.length - 1 : RES, step: 1 });
    box.appendChild(rng);
    if (c.chips) {
      const chips = el("div", { class: "chips" });
      c.chips.forEach((x) => {
        const b = el("button", { class: "chip", type: "button" }, String(x));
        b.addEventListener("click", () => set(key, x));
        chips.appendChild(b);
      });
      box.appendChild(chips);
    }
    const sub = el("div", { class: "sub" });
    box.appendChild(sub);
    rng.addEventListener("input", () => set(key, fromSlider(c, +rng.value), "range"));
    num.addEventListener("change", () => { const v = parseFloat(num.value); if (isFinite(v)) set(key, v); });
    parent.appendChild(box);
    inputs[key] = { rng, num, sub, box };
  }
  function select(parent, key, label, options, tip) {
    const box = el("div", { class: "ctl" });
    box.appendChild(el("div", { class: "ctl__label" }, `${label}${tip ? ` <span class="q" tabindex="0" data-tip="${tip}">?</span>` : ""}`));
    const s = el("select");
    options.forEach((o) => s.appendChild(el("option", { value: o.id }, o.name)));
    s.addEventListener("change", () => set(key, s.value));
    box.appendChild(s);
    const sub = el("div", { class: "sub" });
    box.appendChild(sub);
    parent.appendChild(box);
    inputs[key] = { sel: s, sub, box };
    return box;
  }

  function buildControls() {
    let g = group("카메라");
    const sensorOpts = O.SENSORS.map((x) => ({ id: x.id, name: x.name })).concat([{ id: "custom", name: "직접 입력" }]);
    const sb = select(g, "sensor", "센서", sensorOpts, "카메라 센서. 픽셀 크기와 해상도가 시야와 µm/px를 결정해요.");
    const cs = el("div", { class: "custom-sensor" });
    cs.innerHTML = `<label>가로 픽셀<input type="number" id="cs-w" min="16" step="1"></label>
      <label>세로 픽셀<input type="number" id="cs-h" min="16" step="1"></label>
      <label>픽셀 크기 (µm)<input type="number" id="cs-p" min="0.5" step="0.01"></label>`;
    sb.appendChild(cs);
    inputs.custom = cs;
    ["w", "h", "p"].forEach((k) => cs.querySelector("#cs-" + k).addEventListener("change", (e) => {
      const v = parseFloat(e.target.value); if (!(v > 0)) return;
      S.sensor = "custom"; S[k === "p" ? "pitch" : k] = k === "p" ? v : Math.round(v); update();
    }));

    g = group("렌즈");
    select(g, "lensType", "렌즈 종류", [{ id: "fa", name: "일반 FA 렌즈 (고정 초점거리)" }, { id: "tele", name: "물체측 텔레센트릭 렌즈" }],
      "텔레센트릭 렌즈는 주광선이 광축과 평행해서 물체 높이가 바뀌어도 크기(배율)가 변하지 않아요. 치수 측정에 쓰지만, 렌즈 앞 지름이 시야보다 커야 하고 작동거리가 고정이에요.");
    slider(g, "f");
    slider(g, "mag");
    slider(g, "N");
    select(g, "lens", "렌즈 포맷 (이미지 서클)", O.LENS_FORMATS, "렌즈가 선명하게 비출 수 있는 원의 크기. 센서 대각선보다 작으면 모서리가 어두워지고 잘려요.");
    slider(g, "mod");

    g = group("배치");
    slider(g, "wd");
    slider(g, "ext");
    slider(g, "dz");

    g = group("조명 · 노출");
    select(g, "wl", "조명 파장", O.WAVELENGTHS, "파장이 짧을수록 회절 흐림이 작아져서 더 작은 것을 분해할 수 있어요.");
    slider(g, "light");
    slider(g, "exposureUs");
    slider(g, "gainDb");
    slider(g, "speed");

    g = group("판정 기준");
    slider(g, "cocPx");
  }

  function set(key, v, from) {
    if (key === "sensor" && v !== "custom") {
      const s = O.SENSORS.find((x) => x.id === v);
      if (s) Object.assign(S, { w: s.w, h: s.h, pitch: s.pitch });
    }
 if (key === "lensType" && v === "tele" && S.lensType !== "tele") { S.wd = 110; if (S.N < 5.6) S.N = 8; S.dz = 0; }
    S[key] = v;
    if (key === "f" && S.mod < S.f * 1.5) S.mod = Math.round(S.f * 4);
    update(from === "range" ? key : null);
  }

  // ── 상태 저장 ──
  function loadState() {
    let s = { ...DEFAULTS };
    try {
      if (location.hash.length > 2) {
        const q = new URLSearchParams(location.hash.slice(1));
        for (const [k, v] of q) if (k in DEFAULTS) s[k] = typeof DEFAULTS[k] === "number" ? parseFloat(v) : v;
      } else {
        const saved = JSON.parse(localStorage.getItem("opticslab.v1") || "null");
        if (saved) s = { ...s, ...saved };
      }
    } catch (e) { /* 무시 */ }
    return s;
  }
  function saveState() {
    try { localStorage.setItem("opticslab.v1", JSON.stringify(S)); } catch (e) { /* 무시 */ }
  }
  function shareUrl() {
    const q = new URLSearchParams();
    for (const k in DEFAULTS) q.set(k, S[k]);
    return location.href.split("#")[0] + "#" + q.toString();
  }

  // ── 계산 ──
  function params() { return paramsOf(S); }
  function paramsOf(S) {
    const lens = O.LENS_FORMATS.find((x) => x.id === S.lens) || O.LENS_FORMATS[1];
    const wl = O.WAVELENGTHS.find((x) => x.id === S.wl) || O.WAVELENGTHS[1];
    return {
      pitch: S.pitch, w: S.w, h: S.h, f: S.f, N: S.N, wd: S.lensType === "tele" ? S.wd : Math.max(S.wd, S.f * 1.02), ext: S.ext,
      tele: S.lensType === "tele", mag: S.mag,
      mod: S.mod, dz: S.dz, lambda: wl.nm, cocPx: S.cocPx, ic: lens.ic,
      light: S.light / 100, exposureUs: S.exposureUs, gainDb: S.gainDb, speed: S.speed,
    };
  }

  // ── 숫자 표기 ──
  function fmtLen(mm) {
    if (!isFinite(mm)) return "∞";
    const a = Math.abs(mm);
    if (a >= 1000) return (mm / 1000).toFixed(a >= 10000 ? 1 : 2) + " m";
    if (a >= 10) return mm.toFixed(1) + " mm";
    if (a >= 1) return mm.toFixed(2) + " mm";
    if (a >= 0.01) return (mm * 1000).toFixed(a >= 0.1 ? 0 : 1) + " µm";
    return (mm * 1000).toFixed(2) + " µm";
  }
  const fmtUm = (um) => fmtLen(um / 1000);
  const fx = (v, d = 2) => (isFinite(v) ? v.toFixed(d) : "∞");

  // ── 갱신 ──
  let R = null;
  let dirty = true;
  function update(skipRangeKey) {
    // 작동거리 최소값은 초점거리보다 커야 함
    if (S.lensType !== "tele" && S.wd <= S.f * 1.02) S.wd = niceRound(S.f * 1.05, 1);
    R = O.compute(params());
    syncControls(skipRangeKey);
    renderMetrics();
    saveState();
    dirty = true;
  }

  function syncControls(skipRangeKey) {
    for (const key in CTRL) {
      const i = inputs[key]; if (!i) continue;
      const c = CTRL[key];
      if (key !== skipRangeKey) i.rng.value = toSlider(c, S[key]);
      if (document.activeElement !== i.num) i.num.value = S[key];
      if (c.chips) i.box.querySelectorAll(".chip").forEach((b) => b.classList.toggle("is-on", +b.textContent === S[key]));
    }
    inputs.sensor.sel.value = S.sensor;
    inputs.lensType.sel.value = S.lensType;
    const tele = S.lensType === "tele";
    ["f", "mod", "ext"].forEach((k) => (inputs[k].box.style.display = tele ? "none" : ""));
    inputs.mag.box.style.display = tele ? "" : "none";
    inputs.N.box.querySelector(".ctl__label").firstChild.textContent = tele ? "작업 F값 " : "조리개 F값 ";
    inputs.lens.sel.value = S.lens;
    inputs.wl.sel.value = S.wl;
    inputs.custom.style.display = S.sensor === "custom" ? "" : "none";
    inputs.custom.querySelector("#cs-w").value = S.w;
    inputs.custom.querySelector("#cs-h").value = S.h;
    inputs.custom.querySelector("#cs-p").value = S.pitch;
    if (!R || !R.valid) return;
    inputs.sensor.sub.textContent = `${S.w}×${S.h}px · ${S.pitch}µm · 센서 ${fx(R.sensorW)}×${fx(R.sensorH)}mm (대각 ${fx(R.sensorDiag, 1)}mm)`;
    inputs.lens.sub.textContent = `이미지 서클 ${fx(R.icEff, 1)}mm (현재 상거리 기준) · 센서 대각 ${fx(R.sensorDiag, 1)}mm`;
    if (R.tele) {
      inputs.lensType.sub.textContent = `렌즈 앞 지름이 시야 대각선 ${fx(R.frontDia, 1)}mm 보다 커야 해요`;
      inputs.wd.sub.textContent = "텔레센트릭 렌즈는 사양에 적힌 작동거리에서만 초점이 맞아요";
      inputs.N.sub.textContent = `사양서의 작업 F값(Effective F) · 회절 한계 F${fx(R.nDiffLimit, 1)}`;
      inputs.mag.sub.textContent = `시야 ${fmtLen(R.fovW)} × ${fmtLen(R.fovH)}`;
    } else {
      inputs.lensType.sub.textContent = "";
      inputs.mod.sub.textContent = `렌즈 자체 초점 이동량 ${fx(R.travel)}mm`;
      inputs.wd.sub.textContent = `이 구성으로 초점 가능한 범위: ${fmtLen(R.wdNear)} ~ ${fmtLen(R.wdFar)}`;
      inputs.ext.sub.textContent = R.focusState === "too_close" ? `이 작동거리에는 ${fx(R.extNeeded, 1)}mm 이상 필요해요`
        : `상거리 ${fx(R.v)}mm (렌즈 ${fx(S.f, 1)} + 익스텐션 ${fx(S.ext, 1)} + 초점 이동 ${fx(R.v - S.f - S.ext)})`;
      inputs.N.sub.textContent = `작업 F값 ${fx(R.Neff, 1)} · 회절 한계 F${fx(R.nDiffLimit, 1)}`;
    }
    inputs.dz.sub.textContent = `피사계심도 ${fmtLen(R.dofNear - R.uFocus)} ~ +${fmtLen(R.dofFar - R.uFocus)}${R.tele ? " · 배율은 그대로" : ""}`;
    inputs.exposureUs.sub.textContent = S.speed > 0 ? `노출 중 이동 ${fmtLen(R.motionMm)} = ${fx(R.motionPx, 1)}px` : "";
  }

  // ── 결과 패널 ──
  function metric(name, val, note, opts = {}) {
    return `<div class="metric${opts.hero ? " metric--hero" : ""}"><div class="metric__row"><span class="metric__name">${name}</span><span class="metric__val">${val}</span></div>${note ? `<div class="metric__note">${note}</div>` : ""}${opts.meter != null ? `<div class="meter"><i style="width:${Math.max(0, Math.min(100, opts.meter * 100))}%;background:${opts.color || "var(--brand)"}"></i></div>` : ""}</div>`;
  }
  const LIMIT_NAME = { pixel: "픽셀 크기", diffraction: "회절", defocus: "초점 흐림", motion: "모션 블러" };

  function renderMetrics() {
    const wEl = $("#warnings"), mEl = $("#metrics");
    if (!R.valid) { wEl.innerHTML = R.warnings.map((w) => `<div class="warn warn--${w.level}">${w.text}</div>`).join(""); mEl.innerHTML = ""; return; }
    wEl.innerHTML = R.warnings.map((w) => `<div class="warn warn--${w.level}">${w.text}</div>`).join("");
    const sig = R.signal;
    const sigColor = sig > 1 ? "var(--err)" : sig < 0.12 ? "var(--warn)" : "var(--ok)";
    mEl.innerHTML = `
      <div class="metric-group"><div class="metric-group__title">시야 · 배율</div>
        ${metric("시야 (가로 × 세로)", `${fmtLen(R.fovW)} × ${fmtLen(R.fovH)}`, `대각 ${fmtLen(R.fovDiag)}`, { hero: true })}
        ${metric("광학 배율", `${fx(R.m, 4)}×`, R.m >= 1 ? "물체보다 크게 맺혀요 (매크로)" : `물체가 1/${fx(1 / R.m, 1)} 크기로 맺혀요`)}
        ${metric("해상도", `${fx(R.resUm, R.resUm < 10 ? 2 : 1)} µm/px`, `픽셀만 따지면 ${fmtUm(R.nyquistUm)} 선폭까지 (나이퀴스트 2px)`, { hero: true })}
      </div>
      <div class="metric-group"><div class="metric-group__title">선명도</div>
        ${metric("실제로 구분되는 최소 크기", fmtUm(R.effResUm), `지금은 <b>${LIMIT_NAME[R.limitedBy]}</b> 때문에 한계가 정해져요`)}
        ${metric("검출 가능한 결함 (3px 기준)", fmtUm(R.minDefectUm), "결함이 최소 3픽셀은 덮어야 안정적으로 검출")}
        ${metric("피사계심도", fmtLen(R.dof), `${fmtLen(R.dofNear)} ~ ${fmtLen(R.dofFar)} · 착란원 ${fx(R.coc * 1000, 1)}µm`)}
        ${metric("작업 F값", fx(R.Neff, 2), R.tele ? "텔레센트릭 사양값 (배율과 무관하게 고정)" : `N(1+m) — 가까이 찍을수록 커져요 · 조리개 지름 ${fx(R.D)}mm`)}
        ${metric("회절 (에어리 원반)", `${fx(R.airyImgUm, 1)} µm = ${fx(R.airyPx, 1)} px`, `물체 기준 ${fmtUm(R.airyObjUm)} · F${fx(R.nDiffLimit, 1)} 넘게 조이면 회절이 픽셀보다 커짐`, { meter: Math.min(1, R.airyPx / 4), color: R.airyPx > 2 ? "var(--warn)" : "var(--brand)" })}
        ${metric("물체 위치의 흐림", `${fx(R.defocusPx, 1)} px`, R.inDof ? "피사계심도 안 ✓" : "피사계심도 밖")}
        ${metric("높이 1mm 변화 시 크기 오차", R.tele ? "0%" : `${fx(R.scalePerMm * 100, 3)}%`, R.tele ? "텔레센트릭: 높이가 바뀌어도 크기 그대로" : `시야 끝 기준 ${fx((R.scalePerMm * R.fovW / 2 * 1000) / R.resUm, 1)}px 어긋남 — 치수 측정이면 텔레센트릭 고려`)}
        ${S.speed > 0 ? metric("모션 블러", `${fx(R.motionPx, 1)} px`, `노출 중 ${fmtLen(R.motionMm)} 이동`, { meter: Math.min(1, R.motionPx / 5), color: R.motionPx > 1 ? "var(--warn)" : "var(--ok)" }) : ""}
      </div>
      <div class="metric-group"><div class="metric-group__title">밝기</div>
        ${metric("신호 레벨 (흰 물체)", `${Math.round(sig * 100)}%${sig > 1 ? " 포화" : ""}`, `게인 ${fx(R.gain, 2)}배 · 전자 ${Math.round(R.electrons).toLocaleString()}e⁻`, { meter: Math.min(1, sig), color: sigColor })}
        ${metric("신호 대 잡음비", `${fx(R.snrDb, 1)} dB`, "샷 노이즈 기준 (게인은 SNR을 높이지 못해요)")}
        ${metric("모서리 밝기", `${Math.round(R.cornerIllum * 100)}%`, `가로 끝 ${Math.round(R.edgeIllum * 100)}% · ${R.coversSensor ? "이미지 서클이 센서를 덮음" : "이미지 서클 부족"}`, { meter: R.cornerIllum, color: R.cornerIllum < 0.5 ? "var(--warn)" : "var(--ok)" })}
      </div>`;

    const badges = [];
    if (R.focusState === "ok") badges.push(`<span class="badge badge--ok">초점 맞음</span>`);
    else badges.push(`<span class="badge badge--err">${R.focusState === "too_close" ? "너무 가까움 · 초점 불가" : "익스텐션 과다 · 초점 불가"}</span>`);
    if (!R.inDof) badges.push(`<span class="badge badge--warn">피사계심도 밖</span>`);
    if (R.saturated) badges.push(`<span class="badge badge--err">포화</span>`);
    if (!R.coversSensor) badges.push(`<span class="badge badge--warn">비네팅</span>`);
    badges.push(`<span class="badge">${S.w}×${S.h}px</span>`);
    $("#view-badges").innerHTML = badges.join("");
  }

  // ─────────────────────────────────────────────
  //  시험 차트 (물체 좌표 mm)
  // ─────────────────────────────────────────────
  const GROUPS = [];
  (function () {
    // 좌우로 번갈아 놓아서 큰 묶음과 작은 묶음이 겹치지 않게 함
    const widths = [10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002];
    widths.forEach((w, k) => {
      const side = k % 2 === 0 ? 1 : -1;
      GROUPS.push({ w, x: side * 11 * w, y: -side * 1.5 * w });
    });
  })();
  const STAR = { x: 16, y: 15, r: 8, spokes: 36 };

  function labelFor(w) { return w >= 1 ? w + "mm" : Math.round(w * 1000) + "µm"; }

  function textAt(ctx, str, x, y, size, align) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 100, size / 100);
    ctx.font = "600 100px system-ui, sans-serif";
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.fillText(str, 0, 0);
    ctx.restore();
  }

  function drawScene(ctx, s, cx, cy, W, H) {
    // s: px/mm, (cx,cy): 화면 중심의 물체 좌표
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgb(70,70,70)"; // 컨베이어 (어두운 배경)
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(s, 0, 0, s, W / 2 - cx * s, H / 2 - cy * s);
    // 컨베이어 줄무늬
    ctx.fillStyle = "rgb(55,55,55)";
    for (let y = -600; y <= 600; y += 40) ctx.fillRect(-1000, y, 2000, 14);
    // 시험 차트 판 (280 × 200mm)
    ctx.fillStyle = "rgb(230,230,230)";
    ctx.fillRect(-140, -100, 280, 200);
    const viewR = Math.hypot(W, H) / 2 / s;
    const visible = (x, y, r) => Math.hypot(x - cx, y - cy) < viewR + r;
    const ink = "rgb(18,18,18)";
    ctx.fillStyle = ink; ctx.strokeStyle = ink;

    // 지멘스 스타
    if (visible(STAR.x, STAR.y, STAR.r)) {
      const n = STAR.spokes;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 0.5) / n) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(STAR.x, STAR.y);
        ctx.arc(STAR.x, STAR.y, STAR.r, a0, a1); ctx.closePath(); ctx.fill();
      }
      ctx.lineWidth = 0.4; ctx.beginPath(); ctx.arc(STAR.x, STAR.y, STAR.r + 1.5, 0, Math.PI * 2); ctx.stroke();
    }
    // 큰 원형 기준 마크와 문자 (각인 느낌)
    [[-26, -20], [26, -20], [-26, 20]].forEach(([x, y]) => {
      if (!visible(x, y, 6)) return;
      ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2); ctx.fill();
    });
    if (visible(-4, -16, 20)) textAt(ctx, "VISION LAB 0123", -20, -16, 3.2);
    if (visible(-4, 17, 20)) textAt(ctx, "LOT A-1214  ±0.01", -20, 17, 1.6);

    // 막대 묶음 (자기유사 배치: 어떤 시야에서도 해상도 근처 크기가 보임)
    GROUPS.forEach((g) => {
      const w = g.w, L = 5 * w;
      if (!visible(g.x, g.y, 12 * w)) return;
      if (w * s < 0.04 && w * 50 * s < 1) return; // 화면에서 너무 작음
      // 가로 막대 3개
      for (let i = 0; i < 3; i++) ctx.fillRect(g.x - L - w, g.y - 2.5 * w + i * 2 * w, L, w);
      // 세로 막대 3개
      for (let i = 0; i < 3; i++) ctx.fillRect(g.x + w + i * 2 * w, g.y - 2.5 * w, w, L);
      // 스크래치 (막대 폭의 절반 굵기 사선)
      ctx.lineWidth = w * 0.5; ctx.beginPath();
      ctx.moveTo(g.x - L - w, g.y + 4.5 * w); ctx.lineTo(g.x + L + w, g.y + 3.5 * w); ctx.stroke();
      // 점 결함
      ctx.beginPath(); ctx.arc(g.x + 6 * w, g.y - 3.6 * w, w * 0.35, 0, Math.PI * 2); ctx.fill();
      textAt(ctx, labelFor(w), g.x - L - w, g.y - 4.4 * w, 2.2 * w);
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // 흐림 + 모션 + 밝기 + 비네팅 + 노이즈 적용
  const scratch = document.createElement("canvas");
  const scratch2 = document.createElement("canvas");
  function renderView(target, W, H, s, cx, cy, sensorPxPerTargetPx, illumAt) {
    // sensorPxPerTargetPx: 대상 1px이 센서 몇 px인지 (1 = 원본 해상도)
    scratch.width = W; scratch.height = H;
    const sc = scratch.getContext("2d");
    drawScene(sc, s, cx, cy, W, H);

    scratch2.width = W; scratch2.height = H;
    const c2 = scratch2.getContext("2d");
    c2.fillStyle = "rgb(230,230,230)"; c2.fillRect(0, 0, W, H);
    const blurPx = (R.sigmaPx) / sensorPxPerTargetPx;
    const motion = (R.motionPx) / sensorPxPerTargetPx;
    if (blurPx > 0.25) c2.filter = `blur(${blurPx.toFixed(2)}px)`;
    if (motion > 0.6) {
      const n = Math.min(24, Math.ceil(motion * 1.5) + 1);
      for (let i = 0; i < n; i++) {
        c2.globalAlpha = 1 / (i + 1);
        c2.drawImage(scratch, -motion / 2 + (motion * i) / (n - 1), 0);
      }
      c2.globalAlpha = 1;
    } else c2.drawImage(scratch, 0, 0);
    c2.filter = "none";

    const img = c2.getImageData(0, 0, W, H);
    const d = img.data;
    const sig = R.signal;
    // 여러 센서 픽셀이 화면 1px로 합쳐지면 노이즈가 그만큼 줄어듦
    const noiseScale = (R.noise * 255) / Math.max(1, sensorPxPerTargetPx);
    const useNoise = noiseScale > 0.05;
    const gain = sig * 255 / 255; // refl(0..255) → 표시값
    const blackLevel = 2;
    let gi = (Math.random() * GAUSS.length) | 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const ill = illumAt(x, y);
        const lin = d[i] * gain * ill; // 0..255 (포화 전)
        let v = lin + blackLevel;
        if (useNoise) {
          // 샷 노이즈: 밝기의 제곱근에 비례
          v += GAUSS[gi] * noiseScale * Math.sqrt(Math.max(0.02, lin / 255 / Math.max(1e-6, sig)));
          gi = gi + 1 === GAUSS.length ? 0 : gi + 1;
        }
        v = v < 0 ? 0 : v > 255 ? 255 : v;
        d[i] = d[i + 1] = d[i + 2] = v;
      }
    }
    target.width = W; target.height = H;
    target.getContext("2d").putImageData(img, 0, 0);
  }
  // 미리 만든 가우시안 난수표 (매 픽셀 난수 계산을 피함)
  const GAUSS = (function () {
    const n = 1 << 16, a = new Float32Array(n);
    for (let i = 0; i < n; i += 2) {
      let u = 0; while (u === 0) u = Math.random();
      const v = Math.random(), m = Math.sqrt(-2 * Math.log(u));
      a[i] = m * Math.cos(2 * Math.PI * v); a[i + 1] = m * Math.sin(2 * Math.PI * v);
    }
    return a;
  })();

  const cvImg = $("#cv-image"), cvInset = $("#cv-inset"), cvRay = $("#cv-ray");
  const big = document.createElement("canvas");

  function renderImage() {
    const box = cvImg.parentElement;
    // 이미지가 화면 높이의 58%를 넘지 않게 상자 폭을 맞춤
    const avail = box.parentElement.clientWidth;
    const maxH = Math.max(240, window.innerHeight * 0.58);
    box.style.width = Math.round(Math.min(avail, maxH / (S.h / S.w))) + "px";
    const dispW = Math.max(200, box.clientWidth);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const aspect = S.h / S.w;
    if (!R.valid) {
      cvImg.width = dispW; cvImg.height = Math.round(dispW * 0.75);
      const c = cvImg.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, cvImg.width, cvImg.height);
      return;
    }
    // 내부 해상도: 센서보다 크게 그리지 않음 (저해상도 센서는 픽셀이 보이게)
    const maxW = Math.min(960, Math.round(dispW * dpr));
    const W = Math.min(S.w, maxW);
    const H = Math.max(1, Math.round(W * aspect));
    const s = W / R.fovW; // px/mm
    const per = S.w / W; // 대상 1px = 센서 per px
    const halfDiagMm = R.sensorDiag / 2;
    // 비네팅 계산 캐시 (반지름 테이블)
    const tbl = new Float32Array(256);
    for (let i = 0; i < 256; i++) tbl[i] = O.relativeIllumination((i / 255) * halfDiagMm, R.vIllum, R.icEff);
    const colSq = new Float32Array(W), rowSq = new Float32Array(H);
    for (let x = 0; x < W; x++) { const rx = (x + 0.5 - W / 2) / W * R.sensorW; colSq[x] = rx * rx; }
    for (let y = 0; y < H; y++) { const ry = (y + 0.5 - H / 2) / H * R.sensorH; rowSq[y] = ry * ry; }
    const k = 255 / halfDiagMm;
    const fastIllum = (x, y) => { const i = Math.sqrt(colSq[x] + rowSq[y]) * k; return tbl[i > 255 ? 255 : i | 0]; };
    renderView(big, W, H, s, 0, 0, per, fastIllum);
    cvImg.width = W; cvImg.height = H;
    const c = cvImg.getContext("2d");
    c.drawImage(big, 0, 0);
    cvImg.style.imageRendering = per <= 1.01 ? "pixelated" : "auto";

    // 1:1 픽셀 확대: 해상도 한계 근처 막대 묶음을 원래 센서 픽셀로
    const target = GROUPS.reduce((b, g) => (Math.abs(Math.log(g.w * 1000 / (4 * R.resUm))) < Math.abs(Math.log(b.w * 1000 / (4 * R.resUm))) ? g : b), GROUPS[0]);
    const IW = 72, IH = 54;
    const sNative = S.w / R.fovW;
    const icx = target.x + target.w, icy = target.y;
    // 확대 영역이 센서 안에서 어디인지 (비네팅용)
    const offX = icx / R.fovW * R.sensorW, offY = icy / R.fovH * R.sensorH;
    const inIllum = O.relativeIllumination(Math.hypot(offX, offY), R.vIllum, R.icEff);
    renderView(cvInset, IW, IH, sNative, icx, icy, 1, () => inIllum);
    $("#inset-label").textContent = `1:1 픽셀 · ${IW}×${IH}px · ${labelFor(target.w)} 막대`;
    drawProfile(target, sNative, IW, IH);

    // 시야 · 축척
    $("#fov-label").textContent = `시야 ${fmtLen(R.fovW)} × ${fmtLen(R.fovH)}`;
    const dispScale = box.clientWidth / R.fovW; // CSS px/mm
    const want = 120 / dispScale;
    const p10 = Math.pow(10, Math.floor(Math.log10(want)));
    const nice = [1, 2, 5, 10].map((k) => k * p10).reduce((b, v) => (Math.abs(v - want) < Math.abs(b - want) ? v : b));
    $("#scalebar .scalebar__bar").style.width = `${nice * dispScale}px`;
    $("#scalebar span").textContent = fmtLen(nice);
  }

  // 밝기 단면 그래프 + 막대 대비 (마이컬슨)
  function drawProfile(target, sNative, IW, IH) {
    const cv = $("#cv-profile");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const Wc = cv.clientWidth, Hc = cv.clientHeight;
    if (!Wc) return;
    cv.width = Wc * dpr; cv.height = Hc * dpr;
    const c = cv.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, Wc, Hc);
    const row = cvInset.getContext("2d").getImageData(0, Math.floor(IH / 2), IW, 1).data;
    const vals = []; for (let x = 0; x < IW; x++) vals.push(row[x * 4] / 255);
    // 세로 막대 구간
    const x0 = Math.max(0, Math.floor(IW / 2)), x1 = Math.min(IW - 1, Math.ceil(IW / 2 + 5 * target.w * sNative));
    c.fillStyle = "rgba(90,209,255,.08)";
    c.fillRect((x0 / IW) * Wc, 0, ((x1 - x0 + 1) / IW) * Wc, Hc);
    c.strokeStyle = "#243041"; c.lineWidth = 1;
    [0.25, 0.5, 0.75].forEach((v) => { c.beginPath(); c.moveTo(0, Hc - v * (Hc - 6) - 3); c.lineTo(Wc, Hc - v * (Hc - 6) - 3); c.stroke(); });
    const top = Math.max(0.05, Math.max(...vals) * 1.08); // 어두운 이미지도 모양이 보이게 자동 축척
    c.strokeStyle = "#ffd166"; c.lineWidth = 1.5; c.beginPath();
    vals.forEach((v, x) => { const px = ((x + 0.5) / IW) * Wc, py = Hc - (v / top) * (Hc - 6) - 3; x ? c.lineTo(px, py) : c.moveTo(px, py); });
    c.stroke();
    let mn = 1, mx = 0;
    for (let x = x0; x <= x1; x++) { mn = Math.min(mn, vals[x]); mx = Math.max(mx, vals[x]); }
    const contrast = mx + mn > 0 ? (mx - mn) / (mx + mn) : 0;
    const el = $("#profile-c");
    el.textContent = `${labelFor(target.w)} 막대 대비 ${Math.round(contrast * 100)}%`;
    el.style.color = contrast > 0.5 ? "var(--ok)" : contrast > 0.2 ? "var(--warn)" : "var(--err)";
    lastContrast = contrast;
    renderCompare();
  }

  // ─────────────────────────────────────────────
  //  광선 경로 그림
  // ─────────────────────────────────────────────
  // 텔레센트릭 광선 개략도
  function drawTele(c, Wc, Hc) {
    const midY = Hc / 2 + 6;
    const xObj = 50, xFront = Math.round(Wc * 0.5), xStop = Math.round(Wc * 0.7), xS = Wc - 60;
    const ymax = Math.max(R.fovH / 2 * 1.15, R.sensorH / 2);
    const ky = (Hc * 0.36) / ymax;
    const Y = (v) => midY - v * ky;
    c.strokeStyle = "#2b3746"; c.setLineDash([4, 4]); c.lineWidth = 1;
    c.beginPath(); c.moveTo(10, midY); c.lineTo(Wc - 10, midY); c.stroke(); c.setLineDash([]);
    // 피사계심도 띠 (가로 축척: 작동거리 → xFront-xObj)
    const kx = (xFront - xObj) / (S.wd * 1.15);
    const X = (zmm) => xFront - zmm * kx; // zmm: 렌즈에서 물체까지
    const xa = X(R.dofFar), xb = X(R.dofNear);
    c.fillStyle = "rgba(120,220,140,.13)"; c.fillRect(Math.min(xa, xb), Y(ymax * 1.05), Math.max(2, Math.abs(xb - xa)), ymax * 2.1 * ky);
    c.fillStyle = "rgba(120,220,140,.8)"; c.font = "11px system-ui, sans-serif"; c.textAlign = "center";
    c.fillText(`피사계심도 ${fmtLen(R.dof)}`, Math.max(70, (xa + xb) / 2), Y(ymax * 1.05) - 6);
    // 경통
    const fr = (R.frontDia / 2) * ky * 1.05;
    c.fillStyle = "#1a2330"; c.beginPath();
    c.moveTo(xFront, midY - fr); c.lineTo(xStop, midY - fr * 0.35); c.lineTo(xS, midY - fr * 0.35); c.lineTo(xS, midY + fr * 0.35); c.lineTo(xStop, midY + fr * 0.35); c.lineTo(xFront, midY + fr); c.closePath(); c.fill();
    // 앞 렌즈, 조리개, 센서
    c.lineWidth = 1.5; c.strokeStyle = "#7dd3fc"; c.fillStyle = "rgba(125,211,252,.12)";
    c.beginPath(); c.ellipse(xFront, midY, 9, fr, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    const stopR = Math.max(3, fr * 0.06 * (8 / R.Neff));
    c.strokeStyle = "#cbd5e1"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(xStop, midY - fr * 0.35); c.lineTo(xStop, midY - stopR); c.moveTo(xStop, midY + stopR); c.lineTo(xStop, midY + fr * 0.35); c.stroke();
    c.strokeStyle = "#e5e7eb"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(xS, Y(R.sensorH / 2)); c.lineTo(xS, Y(-R.sensorH / 2)); c.stroke();
    // 물체 (작동거리) + 단차 물체
    const xO = X(S.wd);
    c.strokeStyle = "#94a3b8"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(xO, Y(R.fovH / 2)); c.lineTo(xO, Y(-R.fovH / 2)); c.stroke();
    if (Math.abs(S.dz) > 1e-6) {
      const xOa = X(S.wd + S.dz);
      c.setLineDash([3, 3]); c.strokeStyle = "#f59e0b";
      c.beginPath(); c.moveTo(xOa, Y(R.fovH / 2)); c.lineTo(xOa, Y(-R.fovH / 2)); c.stroke(); c.setLineDash([]);
    }
    // 주광선: 광축과 평행 → 조리개 중심 → 센서
    const top = R.fovH / 2;
    const line = (pts, color, w) => { c.strokeStyle = color; c.lineWidth = w || 1.3; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
    line([[xO - 30, Y(top)], [xFront, Y(top)], [xStop, midY], [xS, Y(-R.sensorH / 2)]], "#5ad1ff", 1.6);
    line([[xO - 30, Y(-top)], [xFront, Y(-top)], [xStop, midY], [xS, Y(R.sensorH / 2)]], "#5ad1ff", 1.6);
    line([[xO, Y(top / 2)], [xFront, Y(top / 2)], [xStop, midY], [xS, Y(-R.sensorH / 4)]], "rgba(90,209,255,.5)", 1);
    // 축 위 점의 좁은 광선 다발
    const aF = Math.max(2 / ky, S.wd * (R.m / (2 * R.Neff)));
    line([[xO, midY], [xFront, Y(aF)], [xStop, midY - stopR], [xS, midY]], "#ffd166", 1.2);
    line([[xO, midY], [xFront, Y(-aF)], [xStop, midY + stopR], [xS, midY]], "#ffd166", 1.2);
    c.fillStyle = "#cbd5e1"; c.font = "11.5px system-ui, sans-serif"; c.textAlign = "center";
    c.textAlign = "left"; c.fillText("주광선이 광축과 평행 → 물체가 앞뒤로 움직여도 크기 그대로", 14, 16); c.textAlign = "center";
    c.textAlign = "left"; c.fillText(`앞 렌즈 Ø${fx(R.frontDia, 0)}mm 이상`, xFront + 14, Math.max(34, midY - fr * 0.6)); c.textAlign = "center";
    c.fillText(`조리개 (작업 F${R.Neff})`, xStop, midY + fr * 0.35 + 16);
    c.fillText(`센서 ${fx(R.sensorH)}mm`, xS, Y(R.sensorH / 2) - 8);
    c.fillText(`작동거리 ${fmtLen(S.wd)} · 배율 ${fx(R.m, 3)}×`, (xO + xFront) / 2, Hc - 10);
  }

  function renderRay() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const Wc = cvRay.clientWidth, Hc = cvRay.clientHeight;
    cvRay.width = Wc * dpr; cvRay.height = Hc * dpr;
    const c = cvRay.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, Wc, Hc);
    if (!R.valid) return;
    if (R.tele) { drawTele(c, Wc, Hc); return; }

    const midY = Hc / 2 + 6;
    const xObj = 40, xLens = Math.round(Wc * 0.62), xSensorMax = Wc - 40;
    // 가로 축척: 물체쪽 (WD + 피사계심도 여유), 센서쪽 (상거리)
    const uShow = Math.max(R.dofFar - R.uFocus, R.uObj - S.wd, 0);
    const uSpan = S.wd + Math.min(uShow, S.wd * 0.4);
    const kxO = (xLens - xObj) / uSpan;
    const kxI = (xSensorMax - xLens - 20) / Math.max(R.v, R.vNeed * 1.02);
    const X = (zmm) => (zmm < 0 ? xLens + zmm * kxO : xLens + zmm * kxI); // z: 렌즈 기준, 물체쪽 음수
    // 세로 축척: 시야 반높이, 센서 반높이, 조리개 반지름 중 최대
    const ymax = Math.max(R.fovH / 2, R.sensorH / 2, R.D / 2);
    const ky = (Hc * 0.36) / ymax;
    const Y = (ymm) => midY - ymm * ky;

    // 광축
    c.strokeStyle = "#2b3746"; c.setLineDash([4, 4]); c.lineWidth = 1;
    c.beginPath(); c.moveTo(10, midY); c.lineTo(Wc - 10, midY); c.stroke(); c.setLineDash([]);

    // 피사계심도 띠
    const zNear = -R.dofNear, zFar = -Math.min(R.dofFar, uSpan + 1e9);
    const xa = Math.max(xObj - 30, X(isFinite(R.dofFar) ? -R.dofFar : -uSpan * 2)), xb = X(-R.dofNear);
    c.fillStyle = "rgba(120,220,140,.13)";
    c.fillRect(Math.min(xa, xb), Y(ymax * 1.15), Math.max(2, Math.abs(xb - xa)), (ymax * 2.3) * ky);
    c.fillStyle = "rgba(120,220,140,.8)"; c.font = "11px system-ui, sans-serif"; c.textAlign = "center";
    c.fillText(`피사계심도 ${fmtLen(R.dof)}`, Math.max(70, (xa + xb) / 2), Y(ymax * 1.15) - 6);

    // 렌즈 경통 + 익스텐션 + 카메라
    const barrelR = Math.max(R.D / 2 * 1.6, R.sensorH * 0.75) * ky;
    const xFlange = X(R.v - S.ext - (R.v - S.f - S.ext)); // 렌즈 기본 상거리 위치 (f + 초점이동은 렌즈 안)
    c.fillStyle = "#1a2330"; c.strokeStyle = "#334155";
    c.fillRect(xLens - 14, midY - barrelR, X(S.f + (R.v - S.f - S.ext)) - xLens + 14, barrelR * 2);
    if (S.ext > 0) {
      const x0 = X(R.v - S.ext), x1 = X(R.v);
      c.fillStyle = "rgba(255,138,61,.25)"; c.fillRect(x0, midY - barrelR, x1 - x0, barrelR * 2);
      c.strokeStyle = "#ff8a3d"; c.strokeRect(x0, midY - barrelR, x1 - x0, barrelR * 2);
      c.fillStyle = "#ff8a3d"; c.fillText(`익스텐션 ${fx(S.ext, 1)}mm`, (x0 + x1) / 2, midY + barrelR + 14);
    }
    // 카메라 몸체
    const xS = X(R.v);
    c.fillStyle = "#1a2330"; c.fillRect(xS, midY - barrelR * 1.3, 26, barrelR * 2.6);
    c.strokeStyle = "#334155"; c.strokeRect(xS, midY - barrelR * 1.3, 26, barrelR * 2.6);

    // 조리개
    c.strokeStyle = "#cbd5e1"; c.lineWidth = 3;
    const aT = Y(R.D / 2), aB = Y(-R.D / 2);
    c.beginPath(); c.moveTo(xLens, midY - barrelR); c.lineTo(xLens, aT - 1); c.moveTo(xLens, aB + 1); c.lineTo(xLens, midY + barrelR); c.stroke();
    // 렌즈
    c.lineWidth = 1.5; c.strokeStyle = "#7dd3fc"; c.fillStyle = "rgba(125,211,252,.12)";
    const lensH = Math.max(R.D / 2 * ky * 1.25, 18);
    c.beginPath(); c.ellipse(xLens, midY, 7, lensH, 0, 0, Math.PI * 2); c.fill(); c.stroke();

    // 센서
    c.strokeStyle = "#e5e7eb"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(xS, Y(R.sensorH / 2)); c.lineTo(xS, Y(-R.sensorH / 2)); c.stroke();

    // 물체 (작동거리 위치 = 시야)
    const xO = X(-S.wd);
    c.strokeStyle = "#94a3b8"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(xO, Y(R.fovH / 2)); c.lineTo(xO, Y(-R.fovH / 2)); c.stroke();
    // 실제 물체 위치 (단차)
    const xOa = X(-R.uObj);
    if (Math.abs(S.dz) > 1e-6) {
      c.setLineDash([3, 3]); c.strokeStyle = "#f59e0b";
      c.beginPath(); c.moveTo(xOa, Y(R.fovH / 2 * 0.8)); c.lineTo(xOa, Y(-R.fovH / 2 * 0.8)); c.stroke(); c.setLineDash([]);
    }

    // 광선: 축 위 점 (실제 물체 위치) → 조리개 끝 → 상점
    const vObj = R.uObj > S.f ? O.imageDistance(S.f, R.uObj) : R.v * 3;
    const ray = (yo, zo, yl, color, w) => {
      // 물체점 (zo<0, yo) → 렌즈 (0, yl) → 상점 (vi, yi)
      const ui = -zo;
      const vi = ui > S.f ? O.imageDistance(S.f, ui) : 1e6;
      const yi = -yo * (vi / ui);
      const slope = (yi - yl) / vi;
      const yAtS = yl + slope * R.v;
      c.strokeStyle = color; c.lineWidth = w || 1.2;
      c.beginPath(); c.moveTo(X(zo), Y(yo)); c.lineTo(xLens, Y(yl)); c.lineTo(xS, Y(yAtS)); c.stroke();
      return yAtS;
    };
    c.globalAlpha = 0.9;
    const top = R.fovH / 2;
    ray(top, -R.uObj, R.D / 2, "#5ad1ff");
    ray(top, -R.uObj, -R.D / 2, "#5ad1ff");
    ray(top, -R.uObj, 0, "rgba(90,209,255,.55)", 1);
    ray(0, -R.uObj, R.D / 2, "#ffd166");
    ray(0, -R.uObj, -R.D / 2, "#ffd166");
    c.globalAlpha = 1;
    // 상점 표시 (초점이 센서 앞/뒤)
    const xFocus = X(vObj);
    if (Math.abs(vObj - R.v) * kxI > 2 && xFocus < Wc - 5) {
      c.fillStyle = "#ffd166"; c.beginPath(); c.arc(xFocus, midY, 3, 0, Math.PI * 2); c.fill();
    }

    // 치수 표기
    c.fillStyle = "#cbd5e1"; c.font = "11.5px system-ui, sans-serif"; c.textAlign = "center";
    const dimY = Hc - 14;
    c.strokeStyle = "#475569"; c.lineWidth = 1;
    const dim = (x0, x1, text) => {
      c.beginPath(); c.moveTo(x0, dimY - 10); c.lineTo(x0, dimY - 2); c.moveTo(x1, dimY - 10); c.lineTo(x1, dimY - 2);
      c.moveTo(x0, dimY - 6); c.lineTo(x1, dimY - 6); c.stroke();
      c.fillText(text, (x0 + x1) / 2, dimY + 8);
    };
    dim(xO, xLens, `작동거리 ${fmtLen(S.wd)}`);
    dim(xLens, xS, `상거리 ${fmtLen(R.v)}`);
    c.textAlign = "left"; c.fillStyle = "#94a3b8";
    c.fillText(`시야 ${fmtLen(R.fovH)}`, xO + 6, Y(top) - 6);
    c.textAlign = "right";
    c.fillText(`센서 ${fx(R.sensorH)}mm`, xS - 6, Y(R.sensorH / 2) - 6);
    c.textAlign = "center";
    c.fillText(`F${S.N} · Ø${fx(R.D, 1)}mm`, xLens, Y(R.D / 2) - lensH * 0.2 - 16 < 14 ? 14 : midY - Math.max(lensH, barrelR) - 8);
    // 축척 끊김 표시
    c.strokeStyle = "#475569";
    c.beginPath(); c.moveTo(xLens - 30, midY - 6); c.lineTo(xLens - 24, midY + 6); c.moveTo(xLens - 25, midY - 6); c.lineTo(xLens - 19, midY + 6); c.stroke();
  }

  // ── 구성 A/B 비교 ──
  const SLOTS = {};
  let lastContrast = null;
  try { Object.assign(SLOTS, JSON.parse(localStorage.getItem("opticslab.slots.v1") || "{}")); } catch (e) { /* 무시 */ }
  const CMP_ROWS = [
    ["렌즈", (s, r) => (s.lensType === "tele" ? `텔레 ${s.mag}×` : `${s.f}mm F${s.N}`)],
    ["작동거리", (s, r) => fmtLen(s.wd)],
    ["시야 가로", (s, r) => fmtLen(r.fovW), (r) => r.fovW, 0],
    ["해상도 µm/px", (s, r) => fx(r.resUm, 2), (r) => r.resUm, -1],
    ["최소 결함", (s, r) => fmtUm(r.minDefectUm), (r) => r.minDefectUm, -1],
    ["피사계심도", (s, r) => fmtLen(r.dof), (r) => r.dof, 1],
    ["작업 F값", (s, r) => fx(r.Neff, 1)],
    ["신호 레벨", (s, r) => Math.round(r.signal * 100) + "%"],
    ["모서리 밝기", (s, r) => Math.round(r.cornerIllum * 100) + "%", (r) => r.cornerIllum, 1],
    ["막대 대비", (s, r, k) => (k != null ? Math.round(k * 100) + "%" : "-")],
  ];
  function renderCompare() {
    const cols = [["지금", S, R, lastContrast]];
    ["A", "B"].forEach((k) => { if (SLOTS[k]) cols.push([k, SLOTS[k].S, O.compute(paramsOf(SLOTS[k].S)), SLOTS[k].contrast]); });
    if (cols.length === 1) return;
    const el = $("#compare-table");
    el.className = "";
    el.innerHTML = `<table class="cmp"><tr><th></th>${cols.map(([n]) => `<th>${n === "지금" ? n : `<button data-load="${n}" title="이 구성으로 돌아가기">${n}</button>`}</th>`).join("")}</tr>${CMP_ROWS.map(([name, f, val, dir]) => {
      let best = null;
      if (val && dir) { const vs = cols.map(([, , r]) => (r.valid ? val(r) : NaN)); const b = dir > 0 ? Math.max(...vs) : Math.min(...vs); const allSame = vs.every((v) => Math.abs(v - vs[0]) < 1e-9); best = allSame ? null : vs.map((v) => v === b); }
      return `<tr><td>${name}</td>${cols.map(([, s, r, k], i) => `<td class="${best && best[i] ? "better" : ""}">${r.valid ? f(s, r, k) : "-"}</td>`).join("")}</tr>`;
    }).join("")}</table>`;
    el.querySelectorAll("[data-load]").forEach((b) => b.addEventListener("click", () => { S = { ...DEFAULTS, ...SLOTS[b.dataset.load].S }; update(); toast(`${b.dataset.load} 구성으로 돌아갔어요`); }));
  }
  document.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", () => {
    SLOTS[b.dataset.save] = { S: { ...S }, contrast: lastContrast };
    try { localStorage.setItem("opticslab.slots.v1", JSON.stringify(SLOTS)); } catch (e) { /* 무시 */ }
    renderCompare(); toast(`지금 구성을 ${b.dataset.save}에 저장했어요`);
  }));

  // ── 렌더 루프 ──
  function frame() {
    if (dirty && !document.getElementById("tab-sim").hidden) {
      dirty = false;
      renderImage();
      renderRay();
    }
    requestAnimationFrame(frame);
  }

  // ── 탭 · 버튼 ──
  function showTab(name) {
    document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("is-active", x.dataset.tab === name));
    ["sim", "design", "light", "learn"].forEach((id) => { document.getElementById("tab-" + id).hidden = id !== name; });
    dirty = true;
    window.dispatchEvent(new CustomEvent("optics:tab", { detail: name }));
  }
  document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => showTab(t.dataset.tab)));
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("is-on"); setTimeout(() => t.classList.remove("is-on"), 1800); }
  $("#btn-share").addEventListener("click", async () => {
    const url = shareUrl();
    history.replaceState(null, "", url);
    try { await navigator.clipboard.writeText(url); toast("현재 설정 링크를 복사했어요"); } catch (e) { toast("주소창의 링크를 복사하세요"); }
  });
  $("#btn-reset").addEventListener("click", () => { S = { ...DEFAULTS }; history.replaceState(null, "", location.pathname); update(); toast("기본값으로 돌렸어요"); });
  window.addEventListener("resize", () => { dirty = true; });

  buildControls();
  update();
  requestAnimationFrame(frame);
  window.__optics = { get R() { return R; }, get S() { return S; }, set, showTab, toast,
    apply(o) { Object.assign(S, o); update(); }, fmtLen, fmtUm, DEFAULTS };
})();

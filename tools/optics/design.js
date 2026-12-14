/* 역설계 도우미 화면 */
(function () {
  "use strict";
  const O = window.OpticsCore;
  const A = window.__optics;
  const $ = (s) => document.querySelector(s);
  const fmtLen = A.fmtLen, fmtUm = A.fmtUm;

  const DEF = { fovW: 60, fovH: 50, defectUm: 100, pxPerDefect: 3, surface: "matte", defect: "foreign", wdMin: 150, wdMax: 500, dofMm: 2, speed: 200 };
  const EXAMPLES = [
    { name: "배터리 캔 스크래치", g: { fovW: 40, fovH: 30, defectUm: 50, pxPerDefect: 3, surface: "curved", defect: "scratch", wdMin: 100, wdMax: 400, dofMm: 3, speed: 0 } },
    { name: "PCB 이물", g: { fovW: 30, fovH: 25, defectUm: 30, pxPerDefect: 3, surface: "matte", defect: "foreign", wdMin: 80, wdMax: 300, dofMm: 1, speed: 0 } },
    { name: "유리 기포", g: { fovW: 80, fovH: 60, defectUm: 100, pxPerDefect: 3, surface: "transparent", defect: "foreign", wdMin: 200, wdMax: 600, dofMm: 5, speed: 300 } },
    { name: "라벨 문자 OCR", g: { fovW: 100, fovH: 60, defectUm: 300, pxPerDefect: 4, surface: "glossy", defect: "print", wdMin: 200, wdMax: 800, dofMm: 10, speed: 500 } },
    { name: "금속 각인", g: { fovW: 20, fovH: 15, defectUm: 40, pxPerDefect: 3, surface: "matte", defect: "engrave", wdMin: 60, wdMax: 250, dofMm: 0.5, speed: 0 } },
    { name: "부품 치수 측정", g: { fovW: 30, fovH: 24, defectUm: 30, pxPerDefect: 2, surface: "matte", defect: "dimension", wdMin: 60, wdMax: 300, dofMm: 2, speed: 0 } },
    { name: "50mm에서 10µm", g: { fovW: 50, fovH: 40, defectUm: 10, pxPerDefect: 3, surface: "glossy", defect: "scratch", wdMin: 100, wdMax: 400, dofMm: 0, speed: 0 } },
  ];
  const FIELDS = { fovW: "g-fovW", fovH: "g-fovH", defectUm: "g-defect", pxPerDefect: "g-px", surface: "g-surface", defect: "g-defect-type", wdMin: "g-wdMin", wdMax: "g-wdMax", dofMm: "g-dof", speed: "g-speed" };

  let G = load();
  function load() { try { return { ...DEF, ...(JSON.parse(localStorage.getItem("opticslab.design.v1")) || {}) }; } catch (e) { return { ...DEF }; } }
  function save() { try { localStorage.setItem("opticslab.design.v1", JSON.stringify(G)); } catch (e) { /* 무시 */ } }

  function fill() {
    for (const k in FIELDS) $("#" + FIELDS[k]).value = G[k];
  }
  for (const k in FIELDS) {
    $("#" + FIELDS[k]).addEventListener("change", (e) => {
      const v = e.target.tagName === "SELECT" ? e.target.value : parseFloat(e.target.value);
      if (e.target.tagName !== "SELECT" && !(v >= 0)) return;
      G[k] = v; run();
    });
  }
  const chips = $("#g-defect-chips");
  [5, 10, 20, 50, 100, 200, 500].forEach((v) => {
    const b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.textContent = v + "µm";
    b.addEventListener("click", () => { G.defectUm = v; fill(); run(); });
    chips.appendChild(b);
  });
  const ex = $("#g-examples");
  EXAMPLES.forEach((e) => {
    const b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.textContent = e.name;
    b.addEventListener("click", () => { G = { ...e.g }; fill(); run(); });
    ex.appendChild(b);
  });

  const SIM_FSTOPS = [1.4, 1.8, 2, 2.4, 2.8, 3.5, 4, 4.8, 5.6, 6.7, 8, 9.5, 11, 13, 16, 19, 22, 32];
  let last = null;
  let lastAll = [];

  function openInSim(p) {
    const fmtId = p.fmt.id;
    A.apply({
      sensor: p.sensor.id, pitch: p.sensor.pitch, w: p.sensor.w, h: p.sensor.h,
      lensType: p.tele ? "tele" : "fa", mag: p.tele ? p.mag : A.S.mag,
      f: p.tele ? A.S.f : p.f, N: SIM_FSTOPS.find((x) => x >= p.N - 1e-9) || p.N, lens: fmtId, mod: p.mod,
      wd: Math.round(p.wd * 10) / 10, ext: p.ext, dz: 0, cocPx: 2,
      light: Math.round(p.light * 100), exposureUs: p.exposureUs, gainDb: 0, speed: G.speed || 0,
      wl: p.N > p.nDiff * 0.9 ? "blue" : "white",
    });
    A.showTab("sim");
    window.scrollTo({ top: 0, behavior: "smooth" });
    A.toast("추천 구성을 시뮬레이터에 넣었어요");
  }

  function run() {
    save();
    if (!(G.fovW > 0 && G.fovH > 0 && G.defectUm > 0 && G.wdMax > G.wdMin)) {
      $("#design-out").innerHTML = `<div class="card"><div class="warn warn--error">시야, 결함 크기, 작동거리 범위(최소 &lt; 최대)를 확인하세요.</div></div>`;
      return;
    }
    const d = O.design({ ...G });
    last = d;
    lastAll = d.picks.concat(d.telePick ? [d.telePick] : []);
    const card = (p, title, idx, best) => {
      const r = p.result;
      const warn = [];
      if (!p.inRange) warn.push("작동거리 범위 밖");
      if (p.dofConflict) warn.push("피사계심도 ↔ 회절 충돌");
      if (p.exposureUs < 100) warn.push("스트로브 필요");
      return `<div class="pick${best ? " pick--best" : ""}">
        <div class="pick__head">
          <div><div class="pick__title">${title} · ${p.sensor.name}</div>
            <div class="muted small">${p.sensor.w}×${p.sensor.h}px · ${p.sensor.pitch}µm${warn.length ? " · " + warn.map((w) => `<span class="badge badge--warn">${w}</span>`).join(" ") : ""}</div></div>
          <button class="btn-p" data-open="${idx}">시뮬레이터에서 보기</button>
        </div>
        <div class="spec">
          ${p.tele ? `<div><b>${p.mag}×</b><span>텔레센트릭 배율</span></div>` : `<div><b>${p.f} mm</b><span>렌즈 초점거리</span></div>`}
          <div><b>${p.fmt.name.replace(" 렌즈", "")}</b><span>렌즈 포맷 이상</span></div>
          <div><b>F${p.N}</b><span>${p.tele ? "작업 F값" : "조리개"}</span></div>
          <div><b>${fmtLen(p.wd)}</b><span>작동거리</span></div>
          ${p.tele ? `<div><b>Ø${r.frontDia.toFixed(0)} mm↑</b><span>렌즈 앞 지름</span></div>` : `<div><b>${p.ext > 0 ? p.ext + " mm" : "없음"}</b><span>익스텐션</span></div>`}
          <div><b>${fmtLen(r.fovW)} × ${fmtLen(r.fovH)}</b><span>실제 시야</span></div>
          <div><b>${r.resUm.toFixed(2)} µm/px</b><span>해상도</span></div>
          <div><b>${fmtLen(r.dof)}</b><span>피사계심도</span></div>
          <div><b>${p.exposureUs} µs</b><span>노출 시간</span></div>
        </div>
        <ul class="reasons">${p.reasons.map((x) => `<li>${x}</li>`).join("")}</ul>
      </div>`;
    };
    const all = d.picks.slice();
    if (d.telePick) all.push(d.telePick);
    const picks = d.picks.map((p, i) => card(p, i === 0 ? "추천 1" : `대안 ${i}`, i, i === 0)).join("")
      + (d.telePick ? card(d.telePick, "텔레센트릭 대안", all.length - 1, false) : "");
    const lights = d.lighting.map((l, i) => `<div class="light-item"><span class="rank">${i + 1}</span><div><b>${l.name}</b><div class="muted small" style="font-size:12.8px">${l.why}</div></div></div>`).join("");

    $("#design-out").innerHTML = `
      <div class="card">
        <div class="view__head"><h2>필요한 성능</h2><button class="btn-s" id="copy-design">결과 텍스트 복사</button></div>
        <div class="need">
          <div class="metric metric--hero"><div class="metric__row"><span class="metric__name">목표 해상도</span><span class="metric__val">≤ ${d.needRes.toFixed(2)} µm/px</span></div></div>
          <div class="metric metric--hero"><div class="metric__row"><span class="metric__name">최소 픽셀 수</span><span class="metric__val">${d.needPxW.toLocaleString()} × ${d.needPxH.toLocaleString()}</span></div><div class="metric__note">약 ${((d.needPxW * d.needPxH) / 1e6).toFixed(1)}MP 이상</div></div>
        </div>
        <ol class="steps">${d.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
      </div>
      ${all.length ? `<div class="card"><div class="view__head"><h2>카메라 · 렌즈 추천</h2><span class="muted small">조건을 만족하는 센서 ${d.candidatesCount}종 중 상위 ${d.picks.length}개${d.telePick ? " + 텔레센트릭" : ""}</span></div><div style="display:grid;gap:10px">${picks}</div></div>`
        : `<div class="card"><div class="warn warn--warn">이 조건을 한 장으로 만족하는 센서가 목록에 없어요. 시야를 나눠 여러 번 찍거나, 라인 스캔 카메라(물체가 움직이는 경우), 결함을 덮는 픽셀 수를 줄이는 방법(서브픽셀 처리, 2px)을 검토하세요.</div></div>`}
      <div class="card">
        <div class="view__head"><h2>조명 추천</h2><button class="btn-s" id="to-light">조명 실험실에서 비교</button></div>
        <div class="lights">${lights}</div>
        ${d.wavelengthTip ? `<p class="hint">파장 팁: ${d.wavelengthTip}</p>` : ""}
      </div>
      <p class="hint">렌즈 최단 촬영거리는 일반 FA 렌즈 기준(최소 100mm 또는 초점거리의 4배)으로 가정했어요. 실제 렌즈 사양서의 MOD로 시뮬레이터에서 다시 확인하세요.</p>`;
    $("#design-out").querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => openInSim(lastAll[+b.dataset.open])));
    $("#copy-design").addEventListener("click", async () => {
      const SURF = { glossy: "광택 평면", matte: "무광", transparent: "투명체", curved: "곡면 광택" };
      const DEF = { scratch: "스크래치", dent: "찍힘", foreign: "이물", print: "인쇄", engrave: "각인", dimension: "치수" };
      const lines = [
        `[광학 역설계] 시야 ${G.fovW}×${G.fovH}mm, 최소 결함 ${G.defectUm}µm (${G.pxPerDefect}px), ${SURF[G.surface]} ${DEF[G.defect]}, WD ${G.wdMin}~${G.wdMax}mm, 심도 ${G.dofMm}mm, 속도 ${G.speed}mm/s`,
        `필요 해상도 ≤ ${d.needRes.toFixed(2)} µm/px, 최소 ${d.needPxW}×${d.needPxH}px`,
        ...lastAll.map((p, i) => `${p.tele ? "텔레센트릭" : i === 0 ? "추천 1" : "대안 " + i}: ${p.sensor.name}, ${p.tele ? p.mag + "× 텔레센트릭" : p.f + "mm"} ${p.fmt.name}, F${p.N}, WD ${p.wd.toFixed(0)}mm${p.ext ? ", 익스텐션 " + p.ext + "mm" : ""}, 시야 ${p.result.fovW.toFixed(1)}×${p.result.fovH.toFixed(1)}mm, ${p.result.resUm.toFixed(2)}µm/px, 심도 ${p.result.dof.toFixed(2)}mm, 노출 ${p.exposureUs}µs`),
        `조명: ${d.lighting.map((l) => l.name).join(" > ")}`,
      ];
      try { await navigator.clipboard.writeText(lines.join("\n")); A.toast("결과를 복사했어요"); } catch (e) { A.toast("복사할 수 없어요 (브라우저 권한)"); }
    });
    const tl = $("#to-light");
    if (tl) tl.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("optics:light-preset", { detail: { surface: G.surface, defect: G.defect, light: d.lighting[0].id } }));
      A.showTab("light");
    });
  }

  fill();
  run();
})();

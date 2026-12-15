/* 조명 실험실 화면 */
(function () {
  "use strict";
  const LC = window.LightingCore;
  const A = window.__optics;
  const $ = (s) => document.querySelector(s);

  const W = 320, H = 240;
  const DEFECT_NAMES = { scratch: "스크래치", dent: "찍힘", foreign: "이물", bubble: "기포", print: "인쇄 문자", engrave: "각인" };
  const DEFECT_COLORS = { scratch: "#ff5d73", dent: "#ffb020", foreign: "#3ee08f", bubble: "#9be15d", print: "#5ad1ff", engrave: "#c58bff" };

  // 비교용 조명 6종
  const SETUPS = [
    { id: "coaxial", type: "coaxial", label: "동축" },
    { id: "ring", type: "ring", elev: 60, label: "링 60°" },
    { id: "lowangle", type: "ring", elev: 15, label: "저각 링 15°" },
    { id: "dome", type: "dome", label: "돔" },
    { id: "cdi", type: "cdi", label: "동축+돔" },
    { id: "bar", type: "bar", elev: 30, label: "바 30°" },
    { id: "backlight", type: "backlight", label: "백라이트" },
  ];

  // ── 장면 만들기 도구 ──
  function blank() {
    const n = W * H;
    return { W, H, height: new Float32Array(n), albedo: new Float32Array(n), ks: new Float32Array(n), rough: new Float32Array(n).fill(0.5),
      trans: new Float32Array(n), part: new Uint8Array(n), masks: {} };
  }
  function setMat(s, i, m) {
    if (m.albedo != null) s.albedo[i] = m.albedo;
    if (m.ks != null) s.ks[i] = m.ks;
    if (m.rough != null) s.rough[i] = m.rough;
    if (m.trans != null) s.trans[i] = m.trans;
  }
  function fillPart(s, inside, mat) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (inside(x, y)) { s.part[i] = 1; setMat(s, i, mat); }
    }
  }
  const roundRect = (m, r) => (x, y) => {
    const x0 = m, y0 = m, x1 = W - m, y1 = H - m;
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
    return Math.hypot(x - cx, y - cy) <= r;
  };
  function mask(s, name) { return (s.masks[name] = s.masks[name] || new Uint8Array(W * H)); }

  // 선분 V홈 (스크래치)
  function groove(s, x0, y0, x1, y1, width, depth, mat) {
    const m = mask(s, "scratch");
    const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    const hw = width / 2;
    for (let y = Math.floor(Math.min(y0, y1) - width); y <= Math.max(y0, y1) + width; y++)
      for (let x = Math.floor(Math.min(x0, x1) - width); x <= Math.max(x0, x1) + width; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const t = (x - x0) * ux + (y - y0) * uy;
        if (t < 0 || t > len) continue;
        const d = Math.abs(-(x - x0) * uy + (y - y0) * ux);
        if (d > hw) continue;
        const i = y * W + x;
        if (!s.part[i]) continue;
        // 끝으로 갈수록 얕아짐
        const taper = Math.min(1, t / 12, (len - t) / 12);
        s.height[i] -= depth * (1 - d / hw) * taper;
        if (mat) setMat(s, i, mat);
        m[i] = 1;
      }
  }
  // 가우시안 찍힘 (깊이 +면 들어감)
  function dent(s, cx, cy, r, depth) {
    const m = mask(s, "dent");
    for (let y = Math.floor(cy - 3 * r); y <= cy + 3 * r; y++) for (let x = Math.floor(cx - 3 * r); x <= cx + 3 * r; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x;
      const g = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * r * r));
      s.height[i] -= depth * g;
      if (g > 0.25) m[i] = 1;
    }
  }
  // 작은 돌기 (먼지·이물)
  function bump(s, cx, cy, r, hgt, mat, name) {
    const m = mask(s, name || "foreign");
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const d = Math.hypot(x - cx, y - cy);
      if (d > r) continue;
      const i = y * W + x;
      s.height[i] += hgt * Math.sqrt(Math.max(0, 1 - (d / r) ** 2));
      if (mat) setMat(s, i, mat);
      m[i] = 1;
    }
  }
  // 곡선 머리카락·섬유
  function fiber(s, pts, width, mat) {
    const m = mask(s, "foreign");
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let j = 0; j <= n; j++) {
        const x = x0 + ((x1 - x0) * j) / n, y = y0 + ((y1 - y0) * j) / n;
        for (let yy = Math.floor(y - width); yy <= y + width; yy++) for (let xx = Math.floor(x - width); xx <= x + width; xx++) {
          if (xx < 0 || yy < 0 || xx >= W || yy >= H || Math.hypot(xx - x, yy - y) > width / 2 + 0.3) continue;
          const i = yy * W + xx;
          s.height[i] = Math.max(s.height[i], 0.8); setMat(s, i, mat); m[i] = 1;
        }
      }
    }
  }
  // 글자 마스크 (0..1)
  const tc = document.createElement("canvas"); tc.width = W; tc.height = H;
  function textMask(str, x, y, size, opts = {}) {
    const c = tc.getContext("2d");
    c.clearRect(0, 0, W, H);
    c.fillStyle = "#fff";
    c.font = `${opts.weight || 800} ${size}px ${opts.font || "system-ui, sans-serif"}`;
    c.textBaseline = "middle";
    c.save(); c.translate(x, y); if (opts.rot) c.rotate(opts.rot); c.fillText(str, 0, 0); c.restore();
    const d = c.getImageData(0, 0, W, H).data;
    const a = new Float32Array(W * H);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
    return a;
  }
  function blurArr(a, r, passes) {
    const tmp = new Float32Array(a.length);
    for (let p = 0; p < (passes || 2); p++) {
      for (let y = 0; y < H; y++) { let acc = 0; for (let x = -r; x < W + r; x++) { const xi = Math.min(W - 1, Math.max(0, x)); acc += a[y * W + xi]; if (x - 2 * r - 1 >= -r) acc -= a[y * W + Math.min(W - 1, Math.max(0, x - 2 * r - 1))]; if (x - r >= 0 && x - r < W) tmp[y * W + x - r] = acc / (2 * r + 1); } }
      for (let x = 0; x < W; x++) { let acc = 0; for (let y = -r; y < H + r; y++) { const yi = Math.min(H - 1, Math.max(0, y)); acc += tmp[yi * W + x]; if (y - 2 * r - 1 >= -r) acc -= tmp[Math.min(H - 1, Math.max(0, y - 2 * r - 1)) * W + x]; if (y - r >= 0 && y - r < H) a[(y - r) * W + x] = acc / (2 * r + 1); } }
    }
    return a;
  }
  function printText(s, str, x, y, size, ink) {
    const a = textMask(str, x, y, size);
    const m = mask(s, "print");
    for (let i = 0; i < a.length; i++) if (a[i] > 0.05 && s.part[i]) {
      const t = a[i];
      s.albedo[i] = s.albedo[i] * (1 - t) + ink.albedo * t;
      s.ks[i] = s.ks[i] * (1 - t) + ink.ks * t;
      s.rough[i] = s.rough[i] * (1 - t) + ink.rough * t;
      if (ink.trans != null) s.trans[i] = s.trans[i] * (1 - t) + ink.trans * t;
      if (t > 0.5) m[i] = 1;
    }
  }
  function engraveText(s, str, x, y, size, depth, bottom) {
    const a = blurArr(textMask(str, x, y, size, { weight: 900, font: "ui-monospace, Consolas, monospace" }), 1, 2);
    const m = mask(s, "engrave");
    for (let i = 0; i < a.length; i++) if (a[i] > 0.02 && s.part[i]) {
      s.height[i] -= depth * a[i];
      if (a[i] > 0.6) { setMat(s, i, bottom); m[i] = 1; }
    }
  }

  // ── 대상 5종 ──
  const TARGETS = [
    {
      id: "glossy", name: "금속 광택 판", sub: "평평한 거울면 · 스크래치 · 찍힘 · 먼지 · 인쇄",
      build() {
        const s = blank();
        const metal = { albedo: 0.06, ks: 0.9, rough: 0.035, trans: 0 };
        fillPart(s, roundRect(14, 16), metal);
        groove(s, 50, 78, 175, 52, 4, 2.2);
        dent(s, 236, 82, 9, 2.6);
        [[78, 160], [92, 172], [70, 182], [104, 155]].forEach(([x, y], k) => bump(s, x, y, 2 + (k % 2), 1.2, { albedo: 0.55, ks: 0, rough: 0.6 }));
        printText(s, "LOT 1214", 150, 175, 30, { albedo: 0.02, ks: 0.25, rough: 0.2 });
        return s;
      },
    },
    {
      id: "matte", name: "무광 사출품", sub: "흰 플라스틱 · 긁힘 · 찍힘 · 머리카락 · 인쇄",
      build() {
        const s = blank();
        fillPart(s, roundRect(14, 22), { albedo: 0.62, ks: 0.05, rough: 0.45, trans: 0 });
        // 미세 결 (텍스처)
        for (let i = 0; i < W * H; i++) if (s.part[i]) s.height[i] += (Math.random() - 0.5) * 0.25;
        blurArr(s.height, 1, 1);
        groove(s, 48, 70, 170, 60, 4, 2.0, { albedo: 0.7 });
        dent(s, 240, 78, 10, 3);
        fiber(s, [[70, 150], [85, 160], [100, 158], [118, 170], [130, 185]], 2, { albedo: 0.06, ks: 0.1, rough: 0.3 });
        printText(s, "PP-05", 165, 172, 34, { albedo: 0.04, ks: 0.05, rough: 0.4 });
        return s;
      },
    },
    {
      id: "transparent", name: "투명 유리 · 필름", sub: "기포 · 스크래치 · 이물 · 흰 인쇄",
      build() {
        const s = blank();
        fillPart(s, roundRect(14, 10), { albedo: 0.03, ks: 0.08, rough: 0.015, trans: 0.92 });
        // 기포: 볼록렌즈처럼 높이를 줌
        [[230, 80, 11], [256, 100, 6], [212, 104, 4]].forEach(([x, y, r]) => bump(s, x, y, r, r * 0.9, null, "bubble"));
        groove(s, 45, 70, 160, 92, 4, 2.0);
        bump(s, 92, 168, 4, 1.2, { albedo: 0.25, ks: 0, rough: 0.6, trans: 0 }, "foreign");
        printText(s, "GLASS", 160, 176, 32, { albedo: 0.85, ks: 0.02, rough: 0.5, trans: 0.15 });
        return s;
      },
    },
    {
      id: "engraved", name: "금속 각인", sub: "레이저 · 타각 문자, 반광택 금속",
      build() {
        const s = blank();
        fillPart(s, roundRect(14, 16), { albedo: 0.18, ks: 0.55, rough: 0.12, trans: 0 });
        // 가공 결 (헤어라인)
        for (let y = 0; y < H; y++) { const v = (Math.random() - 0.5) * 0.12; for (let x = 0; x < W; x++) s.height[y * W + x] += v; }
        engraveText(s, "A1214-X", 34, 100, 58, 3, { albedo: 0.12, ks: 0.15, rough: 0.45 });
        groove(s, 60, 180, 250, 170, 3, 1.4);
        return s;
      },
    },
    {
      id: "curved", name: "곡면 캔", sub: "원통 광택면 · 인쇄 · 스크래치 · 찍힘",
      build() {
        const s = blank();
        const x0 = 46, x1 = W - 46, R = (x1 - x0) / 2, cx = (x0 + x1) / 2;
        fillPart(s, (x) => x >= x0 && x <= x1, { albedo: 0.08, ks: 0.85, rough: 0.05, trans: 0 });
        for (let y = 0; y < H; y++) for (let x = x0; x <= x1; x++) {
          const dx = (x - cx) / R;
          s.height[y * W + x] = R * Math.sqrt(Math.max(0, 1 - Math.min(1, dx * dx)));
        }
        printText(s, "COLA", 100, 70, 40, { albedo: 0.5, ks: 0.3, rough: 0.15 });
        groove(s, 90, 150, 200, 168, 4, 2.2);
        dent(s, 205, 200, 9, 3);
        return s;
      },
    },
  ];

  // ── 상태 ──
  let target = TARGETS[0];
  let scene = null;
  let selected = "coaxial";
  const elev = { ring: 60, lowangle: 15, bar: 30 };
  const cache = {}; // key → Float32Array
  let job = 0;

  const setupOf = (id) => {
    const s = SETUPS.find((x) => x.id === id);
    return { ...s, elev: elev[id] ?? s.elev };
  };
  const keyOf = (st) => `${target.id}|${st.id}|${st.elev ?? ""}`;
  function renderSetup(st) {
    const k = keyOf(st);
    if (!cache[k]) cache[k] = LC.render(scene, { type: st.type, elev: st.elev, fieldDeg: 8, stageAlbedo: 0.08 });
    return cache[k];
  }

  // ── 그리기 ──
  function toCanvas(cv, img, gain, marks) {
    cv.width = W; cv.height = H;
    const c = cv.getContext("2d");
    const id = c.createImageData(W, H);
    const d = id.data;
    for (let i = 0; i < W * H; i++) {
      let v = img[i] * gain;
      v = v > 1 ? 1 : v;
      const g = Math.round(Math.pow(v, 1 / 1.25) * 255); // 보기 좋게 약간 감마
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g; d[i * 4 + 3] = 255;
    }
    c.putImageData(id, 0, 0);
    if (marks) {
      c.lineWidth = 1.5;
      for (const k in scene.masks) {
        const m = scene.masks[k];
        let x0 = W, y0 = H, x1 = 0, y1 = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < x0) continue;
        c.strokeStyle = DEFECT_COLORS[k]; c.setLineDash([4, 3]);
        c.strokeRect(x0 - 4.5, y0 - 4.5, x1 - x0 + 9, y1 - y0 + 9);
        c.setLineDash([]); c.fillStyle = DEFECT_COLORS[k]; c.font = "600 10px system-ui, sans-serif";
        c.fillText(DEFECT_NAMES[k], x0 - 4, y0 - 7 < 9 ? y1 + 16 : y0 - 7);
      }
    }
  }
  const gainFor = (img) => ($("#lab-auto").checked ? LC.autoGain(img) : 1.6);

  function buildTargets() {
    const box = $("#lab-targets");
    box.innerHTML = TARGETS.map((t) => `<button class="target" data-t="${t.id}"><b>${t.name}</b><span>${t.sub}</span></button>`).join("");
    box.querySelectorAll(".target").forEach((b) => b.addEventListener("click", () => selectTarget(b.dataset.t)));
    $("#lab-thumbs").innerHTML = SETUPS.map((s) => `<button class="thumb" data-s="${s.id}"><canvas></canvas><div><span class="lbl">${s.label}</span><span class="star"></span></div></button>`).join("");
    $("#lab-thumbs").querySelectorAll(".thumb").forEach((b) => b.addEventListener("click", () => { selected = b.dataset.s; drawSelected(); drawScores(); }));
    $("#lab-angle").addEventListener("input", (e) => {
      elev[selected] = +e.target.value;
      drawSelected(); drawThumb(setupOf(selected)); computeScores(); drawScores();
    });
    $("#lab-marks").addEventListener("change", () => drawSelected());
    $("#lab-auto").addEventListener("change", () => { drawSelected(); SETUPS.forEach((s) => drawThumb(setupOf(s.id))); });
  }

  let scores = {}; // setupId → {defect: score}
  function computeScores() {
    scores = {};
    for (const s of SETUPS) {
      const st = setupOf(s.id);
      const k = keyOf(st);
      if (!cache[k]) continue;
      scores[s.id] = LC.contrastScores(cache[k], scene, scene.masks, LC.autoGain(cache[k]));
    }
  }

  function drawThumb(st) {
    const b = $(`.thumb[data-s="${st.id}"]`);
    const k = keyOf(st);
    if (!cache[k]) return;
    toCanvas(b.querySelector("canvas"), cache[k], gainFor(cache[k]), false);
    b.querySelector(".lbl").textContent = st.type === "ring" || st.type === "bar" ? `${st.type === "ring" ? (st.id === "lowangle" ? "저각 링" : "링") : "바"} ${st.elev}°` : st.label;
  }

  function drawSelected() {
    const st = setupOf(selected);
    document.querySelectorAll(".thumb").forEach((b) => b.classList.toggle("is-on", b.dataset.s === selected));
    const img = renderSetup(st);
    toCanvas($("#lab-big"), img, gainFor(img), $("#lab-marks").checked);
    const L = LC.LIGHTS[st.type];
    $("#lab-title").textContent = `${target.name} · ${st.type === "ring" && st.elev <= 30 ? "저각 링 조명 (암시야)" : L.name}${L.angle ? ` ${st.elev}°` : ""}`;
    const ab = $("#lab-angle-box");
    ab.style.display = L.angle ? "" : "none";
    if (L.angle) { $("#lab-angle").value = st.elev; $("#lab-angle-val").textContent = st.elev + "°"; }
    drawDiagram(st);
    $("#lab-explain").innerHTML = explain(st);
  }

  function drawScores() {
    const box = $("#lab-scores");
    const defects = Object.keys(scene.masks);
    if (!Object.keys(scores).length) { box.innerHTML = `<div class="computing">계산 중…</div>`; return; }
    // 썸네일 별표: 결함 평균 점수 최고
    let bestId = null, best = -1;
    for (const s of SETUPS) { const sc = scores[s.id]; if (!sc) continue; const avg = defects.reduce((a, d) => a + (sc[d]?.score || 0), 0) / defects.length; if (avg > best) { best = avg; bestId = s.id; } }
    document.querySelectorAll(".thumb").forEach((b) => (b.querySelector(".star").textContent = b.dataset.s === bestId ? "★ 종합" : ""));
    box.innerHTML = defects.map((d) => {
      const rows = SETUPS.map((s) => ({ s, v: scores[s.id]?.[d]?.score ?? 0 }));
      const top = Math.max(...rows.map((r) => r.v));
      return `<div class="score-defect" style="color:${DEFECT_COLORS[d]}">${DEFECT_NAMES[d]}</div>
        <table class="score-table">${rows.map((r) => `<tr class="${r.s.id === selected ? "is-sel" : ""}"><td style="white-space:nowrap">${labelOf(r.s.id)}${r.v === top && top > 0.15 ? " ★" : ""}</td><td class="bar"><div class="sbar"><i style="width:${Math.round(r.v * 100)}%;background:${DEFECT_COLORS[d]}"></i></div></td><td style="font-family:var(--mono);text-align:right">${Math.round(r.v * 100)}</td></tr>`).join("")}</table>`;
    }).join("");
  }
  function labelOf(id) {
    const st = setupOf(id);
    if (id === "ring") return `링 ${st.elev}°`;
    if (id === "lowangle") return `저각 링 ${st.elev}°`;
    if (id === "bar") return `바 ${st.elev}°`;
    return st.label;
  }

  // 조명별 설명 (대상에 맞춘 한 줄 추가)
  function explain(st) {
    const base = {
      coaxial: "카메라 축과 같은 방향에서 하프미러로 빛을 내려 보내요. <b>평평한 광택면은 빛을 그대로 카메라로 돌려보내 밝게</b> 보이고, 기울어진 곳(스크래치·찍힘·이물)은 빛을 옆으로 보내서 어둡게 보여요. 명시야(bright field) 조명.",
      ring: "카메라를 둘러싼 링에서 비스듬히 비춰요. 각도가 높으면(60° 이상) 무광 물체를 고르게 밝히고, 광택면에서는 링 모양 반사가 생길 수 있어요.",
      lowangle: "거의 수평에 가까운 각도에서 비춰요. 평평한 면의 정반사는 카메라를 벗어나 <b>바탕은 어둡고</b>, 스크래치·각인·먼지처럼 튀어나오거나 파인 곳만 빛을 카메라 쪽으로 흩어 <b>밝게 빛나요</b>. 암시야(dark field) 조명.",
      dome: "반구 안쪽 전체에서 고르게 확산광을 비춰요. 곡면·요철이 심한 광택면의 반사 얼룩을 없애는 데 강하지만, <b>평평한 거울면에는 꼭대기 카메라 구멍이 비쳐 가운데가 어두워져요</b> (동축+돔 조합으로 보완).",
      cdi: "돔 꼭대기 구멍 자리를 하프미러 동축광으로 채운 조명(CDI)이에요. 모든 방향에서 빛이 고르게 와서 <b>평평한 거울면도 곡면도 반사 얼룩 없이 균일</b>하게 보여요. 대신 표면 요철 정보도 같이 지워져서 얕은 스크래치·찍힘은 약해져요.",
      bar: "한쪽에서만 비춰서 높낮이가 그림자와 하이라이트로 방향성 있게 드러나요. 찍힘·각인처럼 입체 결함을 강조하고, 각도를 바꿔 대비를 조절해요.",
      backlight: "물체 뒤에서 비춰 실루엣을 만들어요. <b>외곽 치수와 구멍 측정에 가장 정확</b>하고, 투명체 안의 이물·기포·스크래치는 빛을 꺾어서 어둡게 보여요. 불투명한 표면의 결함은 보이지 않아요.",
    };
    const id = st.id === "ring" && st.elev <= 30 ? "lowangle" : st.id === "lowangle" && st.elev > 40 ? "ring" : st.id;
    return base[id] || "";
  }

  // 조명 구조 개략도
  function drawDiagram(st) {
    const cv = $("#lab-diagram");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const Wc = cv.clientWidth, Hc = cv.clientHeight;
    cv.width = Wc * dpr; cv.height = Hc * dpr;
    const c = cv.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, Wc, Hc);
    const cx = Wc / 2, surfY = Hc - 40, camY = 26;
    // 물체 표면 (가운데에 파인 결함)
    c.fillStyle = target.id === "transparent" ? "rgba(125,211,252,.25)" : "#556070";
    c.beginPath();
    c.moveTo(cx - 120, surfY); c.lineTo(cx + 10, surfY); c.lineTo(cx + 18, surfY + 7); c.lineTo(cx + 26, surfY); c.lineTo(cx + 120, surfY);
    c.lineTo(cx + 120, surfY + 14); c.lineTo(cx - 120, surfY + 14); c.closePath(); c.fill();
    // 카메라
    c.fillStyle = "#1f2a38"; c.strokeStyle = "#3b4b61";
    c.fillRect(cx - 18, camY - 16, 36, 22); c.strokeRect(cx - 18, camY - 16, 36, 22);
    c.fillRect(cx - 10, camY + 6, 20, 14); c.strokeRect(cx - 10, camY + 6, 20, 14);
    c.fillStyle = "#94a3b8"; c.font = "11px system-ui, sans-serif"; c.textAlign = "center"; c.fillText("카메라", cx + 46, camY);
    const lensY = camY + 20;
    const ray = (x0, y0, x1, y1, color, dash) => { c.strokeStyle = color; c.lineWidth = 1.6; c.setLineDash(dash ? [4, 3] : []); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]); };
    const lightC = "#ffd166", refl = "#5ad1ff", scat = "#ff7a90";
    const flatX = cx - 50, defX = cx + 18;
    c.lineWidth = 3;
    if (st.type === "coaxial") {
      // 하프미러 박스
      const by = lensY + 30;
      c.strokeStyle = "#7dd3fc"; c.strokeRect(cx - 34, by - 18, 68, 36);
      c.beginPath(); c.moveTo(cx - 30, by + 15); c.lineTo(cx + 30, by - 15); c.stroke();
      c.fillStyle = lightC; c.fillRect(cx + 40, by - 16, 8, 32);
      ray(cx + 40, by, cx, by, lightC); ray(cx - 6, by, cx - 6, surfY, lightC); ray(cx + 6, by, defX, surfY + 3, lightC);
      ray(cx - 6, surfY, cx - 6, lensY, refl);
      ray(defX, surfY + 3, defX + 50, surfY - 50, scat, true);
    } else if (st.type === "ring" || st.type === "bar") {
      const a = (st.elev * Math.PI) / 180;
      const dist = 150;
      const lx = Math.cos(a) * dist, ly = Math.sin(a) * dist;
      const sides = st.type === "ring" ? [-1, 1] : [-1];
      sides.forEach((sd) => {
        const px = cx + sd * Math.min(lx, Wc / 2 - 14), py = surfY - Math.min(ly, surfY - 30);
        c.save(); c.translate(px, py); c.rotate(sd * (Math.PI / 2 - a)); c.fillStyle = lightC; c.fillRect(-14, -4, 28, 8); c.restore();
      });
      const sx = cx - Math.min(lx, Wc / 2 - 14), sy = surfY - Math.min(ly, surfY - 30);
      ray(sx, sy, flatX, surfY, lightC);
      // 정반사: 반대쪽으로
      const rx = flatX + (flatX - sx), ry = sy;
      ray(flatX, surfY, rx, ry, refl);
      ray(sx, sy, defX, surfY + 3, lightC);
      ray(defX, surfY + 3, cx + 2, lensY, scat, true);
    } else if (st.type === "dome" || st.type === "cdi") {
      c.strokeStyle = lightC; c.beginPath(); c.arc(cx, surfY, 130, Math.PI + 0.05, Math.PI * 1.5 - 0.09); c.stroke();
      c.beginPath(); c.arc(cx, surfY, 130, Math.PI * 1.5 + 0.09, -0.05); c.stroke();
      for (let k = 0; k < 5; k++) { const t = Math.PI + 0.3 + k * 0.6; const x = cx + Math.cos(t) * 128, y = surfY + Math.sin(t) * 128; ray(x, y, flatX + k * 4, surfY, "rgba(255,209,102,.6)"); }
      ray(flatX, surfY, cx - 4, lensY, refl);
      if (st.type === "cdi") {
        c.strokeStyle = "#7dd3fc"; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 14, lensY + 34); c.lineTo(cx + 14, lensY + 14); c.stroke();
        ray(cx + 40, lensY + 24, cx, lensY + 24, lightC); ray(cx, lensY + 24, cx, surfY, lightC);
        c.fillStyle = "#94a3b8"; c.fillText("하프미러 동축광", cx + 70, lensY + 20);
      } else { c.fillStyle = "#94a3b8"; c.fillText("카메라 구멍", cx, surfY - 136); }
    } else if (st.type === "backlight") {
      c.fillStyle = lightC; c.fillRect(cx - 120, surfY + 20, 240, 8);
      for (let k = -3; k <= 3; k++) ray(cx + k * 30, surfY + 20, cx + k * 30 * 0.3, lensY, k === 1 ? scat : "rgba(255,209,102,.7)", k === 1);
    }
    c.fillStyle = "#94a3b8"; c.textAlign = "left"; c.font = "11px system-ui, sans-serif";
    c.fillText("━ 조명", 8, Hc - 8);
    c.fillStyle = refl; c.fillText("━ 정반사", 60, Hc - 8);
    c.fillStyle = scat; c.fillText("┅ 결함에서 흩어진 빛", 124, Hc - 8);
  }

  // ── 대상 선택 · 점진 렌더 ──
  function selectTarget(id, preferLight) {
    target = TARGETS.find((t) => t.id === id) || TARGETS[0];
    document.querySelectorAll(".target").forEach((b) => b.classList.toggle("is-on", b.dataset.t === target.id));
    scene = target.build();
    if (preferLight) selected = preferLight;
    const my = ++job;
    // 선택된 조명 먼저, 나머지는 한 장씩 (화면이 멈추지 않게)
    drawSelected();
    scores = {}; drawScores();
    const rest = SETUPS.map((s) => setupOf(s.id));
    let i = 0;
    const step = () => {
      if (my !== job) return;
      if (i >= rest.length) { computeScores(); drawScores(); return; }
      renderSetup(rest[i]); drawThumb(rest[i]); i++;
      setTimeout(step, 0);
    };
    setTimeout(step, 0);
  }

  // 역설계에서 넘어올 때
  const SURF_TO_TARGET = { glossy: "glossy", matte: "matte", transparent: "transparent", curved: "curved" };
  window.addEventListener("optics:light-preset", (e) => {
    const d = e.detail;
    const t = d.defect === "engrave" ? "engraved" : SURF_TO_TARGET[d.surface] || "glossy";
    pending = { t, light: d.light };
  });
  let pending = null;
  let started = false;
  window.addEventListener("optics:tab", (e) => {
    if (e.detail !== "light") return;
    if (pending) { const p = pending; pending = null; started = true; selectTarget(p.t, p.light); return; }
    if (!started) { started = true; selectTarget(target.id); }
    else drawSelected();
  });

  buildTargets();
})();

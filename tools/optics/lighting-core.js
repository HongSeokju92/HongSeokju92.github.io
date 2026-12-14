/*
 * 조명 실험실 렌더링 엔진
 *  - 위에서 내려다보는 카메라, 픽셀마다 높이·재질로 밝기를 계산
 *  - 반사 = 확산(램버트) + 정반사(가우시안 로브), 투명체는 백라이트 굴절 편향
 *  - 브라우저: window.LightingCore, Node: module.exports
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LightingCore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DEG = Math.PI / 180;

  const LIGHTS = {
    coaxial: { name: "동축 조명", short: "동축" },
    ring: { name: "링 조명", short: "링", angle: true },
    dome: { name: "돔 조명", short: "돔" },
    cdi: { name: "동축 + 돔 (CDI)", short: "동축+돔" },
    bar: { name: "바 조명 (한쪽)", short: "바", angle: true },
    backlight: { name: "백라이트", short: "백라이트" },
  };

  function unit(zenith, azimuth) {
    const s = Math.sin(zenith);
    return [s * Math.cos(azimuth), s * Math.sin(azimuth), Math.cos(zenith)];
  }

  /**
   * 조명 방향 샘플. dir = 표면에서 광원 쪽 단위벡터, w = 입체각(sr), spread = 샘플 간격(rad)
   * elev: 링·바의 고도각(도, 수평=0, 수직=90)
   */
  function lightSamples(type, elev) {
    const out = [];
    if (type === "coaxial") {
      // 하프미러 + 확산판: 광축 주변 ±12° 안에서 고르게
      const rMax = 12 * DEG, n = 6;
      for (let i = 0; i < n; i++) {
        const z = ((i + 0.5) / n) * rMax;
        const k = Math.max(1, Math.round((2 * Math.PI * z) / (rMax / n)));
        for (let j = 0; j < k; j++) out.push({ dir: unit(z, (j / k) * 2 * Math.PI + i), w: (2 * Math.PI * Math.sin(z) * (rMax / n)) / k });
      }
      return { samples: out, spread: rMax / n };
    }
    if (type === "ring") {
      const z = (90 - elev) * DEG, width = 6 * DEG, k = 48;
      for (let j = 0; j < k; j++) for (const dz of [-width / 2, 0, width / 2])
        out.push({ dir: unit(z + dz, (j / k) * 2 * Math.PI), w: (2 * Math.PI * Math.sin(z) * width) / (k * 3) });
      return { samples: out, spread: Math.max((2 * Math.PI * Math.sin(z)) / k, width / 3) };
    }
    if (type === "bar") {
      const z = (90 - elev) * DEG, half = 25 * DEG, k = 15, width = 6 * DEG;
      for (let j = 0; j < k; j++) for (const dz of [-width / 2, 0, width / 2]) {
        const a = -half + (2 * half * (j + 0.5)) / k;
        out.push({ dir: unit(z + dz, Math.PI + a), w: (2 * half * Math.sin(z) * width) / (k * 3) });
      }
      return { samples: out, spread: Math.max((2 * half * Math.sin(z)) / k, width / 3) };
    }
    if (type === "dome") {
      // 반구 피보나치 샘플, 꼭대기 카메라 구멍(반각 9°)과 바닥 근처 제외
      const N = 400, hole = 9 * DEG, maxZ = 85 * DEG;
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < N; i++) {
        const cz = 1 - (i + 0.5) / N; // 반구에서 균일
        const z = Math.acos(cz);
        if (z < hole || z > maxZ) continue;
        out.push({ dir: unit(z, i * golden), w: (2 * Math.PI) / N });
      }
      return { samples: out, spread: Math.sqrt((2 * Math.PI) / N) * 0.6 };
    }
    if (type === "cdi") {
      // 돔 + 구멍 자리를 동축으로 채움 → 모든 방향에서 고른 빛 (평평한 거울면도 균일)
      const d = lightSamples("dome");
      const hole = 9 * DEG, n = 4;
      for (let i = 0; i < n; i++) {
        const z = ((i + 0.5) / n) * hole;
        const k = Math.max(3, Math.round((2 * Math.PI * z) / (hole / n)));
        for (let j = 0; j < k; j++) d.samples.push({ dir: unit(z, (j / k) * 2 * Math.PI + i), w: (2 * Math.PI * Math.sin(z) * (hole / n)) / k });
      }
      return d;
    }
    return { samples: out, spread: 0 };
  }

  /**
   * 장면: { W, H, height(Float32, px 단위), albedo, ks, rough(rad), trans(0..1), part(Uint8) }
   * opts: { type, elev, fieldDeg(시야 반각, 원근), stageAlbedo }
   * 반환: Float32Array 밝기 (상대값)
   */
  function render(scene, opts) {
    const { W, H, height, albedo, ks, rough, trans, part } = scene;
    const type = opts.type;
    const field = (opts.fieldDeg ?? 8) * DEG;
    const stage = opts.stageAlbedo ?? 0.1;
    const out = new Float32Array(W * H);
    const L = type === "backlight" ? null : lightSamples(type, opts.elev ?? 45);
    const half = Math.max(W, H) / 2;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        // 법선 (중앙 차분)
        const xl = x > 0 ? i - 1 : i, xr = x < W - 1 ? i + 1 : i;
        const yu = y > 0 ? i - W : i, yd = y < H - 1 ? i + W : i;
        const dx = (height[xr] - height[xl]) / (xr - xl || 1);
        const dy = (height[yd] - height[yu]) / ((yd - yu) / W || 1);
        let nx = -dx, ny = -dy, nz = 1;
        const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        // 카메라 방향 (원근: 가장자리일수록 기울어짐)
        let vx = -((x + 0.5 - W / 2) / half) * Math.tan(field), vy = -((y + 0.5 - H / 2) / half) * Math.tan(field), vz = 1;
        const vl = Math.hypot(vx, vy, vz); vx /= vl; vy /= vl; vz /= vl;

        if (type === "backlight") {
          if (!part[i]) { out[i] = 1; continue; }
          const T = trans[i];
          if (T <= 0) { out[i] = 0; continue; }
          // 얇은 프리즘 근사: 편향각 ≈ (n−1)·기울기, 확산 백라이트가 보이는 각도 ±20°
          const tilt = Math.acos(Math.min(1, nz));
          const dev = 0.5 * tilt + (tilt > 41 * DEG ? 1 : 0); // 큰 기울기는 전반사
          out[i] = T * Math.exp(-(dev * dev) / (2 * (20 * DEG) ** 2));
          continue;
        }

        const isPart = part[i];
        const a = isPart ? albedo[i] : stage;
        const kS = isPart ? ks[i] : 0.02;
        const sig = isPart ? rough[i] : 0.6;
        const s2 = sig * sig + L.spread * L.spread;
        const norm = 1 / (2 * Math.PI * s2);
        let diff = 0, spec = 0;
        for (const s of L.samples) {
          const [lx, ly, lz] = s.dir;
          const ndl = nx * lx + ny * ly + nz * lz;
          if (ndl <= 0) continue;
          diff += ndl * s.w;
          // 반사 방향과 카메라 방향 사이 각
          const rx = 2 * ndl * nx - lx, ry = 2 * ndl * ny - ly, rz = 2 * ndl * nz - lz;
          const c = rx * vx + ry * vy + rz * vz;
          if (c < 0.5) continue;
          const ang = Math.acos(Math.min(1, c));
          spec += s.w * Math.exp(-(ang * ang) / (2 * s2));
        }
        // 투명체: 앞면 반사(ks) + 비쳐 보이는 바닥
        const t = isPart ? trans[i] : 0;
        out[i] = (a / Math.PI) * diff * (1 - t) + (stage / Math.PI) * diff * t * 0.8 + kS * spec * norm;
      }
    }
    return out;
  }

  /** 자동 노출: 상위 99.8% 값이 0.92가 되도록 */
  function autoGain(img) {
    const n = img.length, step = Math.max(1, Math.floor(n / 4000));
    const a = [];
    for (let i = 0; i < n; i += step) a.push(img[i]);
    a.sort((p, q) => p - q);
    const hi = a[Math.floor(a.length * 0.998)] || 1;
    return hi > 1e-6 ? 0.92 / hi : 1;
  }

  /**
   * 검출 대비 점수: 결함 영역과 주변 바탕의 차이 ÷ (바탕 흔들림 + 여유)
   * masks: { name: Uint8Array }, ring: 결함 주변 바탕으로 볼 거리(px)
   */
  function contrastScores(img, scene, masks, gain) {
    const { W, H, part } = scene;
    const any = new Uint8Array(W * H);
    for (const k in masks) { const m = masks[k]; for (let i = 0; i < m.length; i++) if (m[i]) any[i] = 1; }
    const res = {};
    for (const k in masks) {
      const m = masks[k];
      // 결함 경계 상자 주변의 바탕만 사용 (조명 불균일 영향 줄이기)
      let x0 = W, y0 = H, x1 = 0, y1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < x0) continue;
      const pad = 12;
      x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
      let bs = 0, bq = 0, bn = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * W + x; if (any[i] || !part[i]) continue;
        const v = Math.min(1, img[i] * gain); bs += v; bq += v * v; bn++;
      }
      const bg = bn ? bs / bn : 0;
      const bgStd = bn ? Math.sqrt(Math.max(0, bq / bn - bg * bg)) : 0;
      let ds = 0, dn = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * W + x; if (!m[i]) continue;
        const v = Math.min(1, img[i] * gain); ds += (v - bg) * (v - bg); dn++;
      }
      const diff = dn ? Math.sqrt(ds / dn) : 0; // 결함이 바탕과 얼마나 다른지 (밝게든 어둡게든)
      const snr = diff / (bgStd + 0.02);
      res[k] = { bg, bgStd, diff, snr, score: 1 - Math.exp(-snr / 4) };
    }
    return res;
  }

  return { LIGHTS, lightSamples, render, autoGain, contrastScores, DEG };
});

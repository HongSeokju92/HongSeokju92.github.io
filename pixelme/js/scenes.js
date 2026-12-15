// ─────────────────────────────────────────────
//  PixelMe · 도트 배경 장면 (낮은 해상도 캔버스에 그린 뒤 확대해서 씁니다)
//  draw(ctx, w, h, color) → 캐릭터가 설 바닥 높이(y) 또는 null(가운데)
// ─────────────────────────────────────────────
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
const px = (ctx, c, x, y, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w, h); };

function bands(ctx, w, h, colors, y0 = 0, y1 = h) {
  const n = colors.length, bh = (y1 - y0) / n;
  colors.forEach((c, i) => px(ctx, c, 0, y0 + Math.floor(i * bh), w, Math.ceil(bh) + 1));
  // 띠 경계를 도트 디더로 부드럽게
  for (let i = 1; i < n; i++) {
    const y = y0 + Math.floor(i * bh);
    for (let x = (i % 2); x < w; x += 2) px(ctx, colors[i - 1], x, y);
  }
}

function cloud(ctx, x, y, s, c = "#ffffff") {
  px(ctx, c, x + s, y, s * 3, s);
  px(ctx, c, x, y + s, s * 6, s);
  px(ctx, c, x + s * 2, y - s, s * 2, s);
}

function heart(ctx, x, y, c) {
  const m = ["01010", "11111", "11111", "01110", "00100"];
  m.forEach((r, j) => [...r].forEach((v, i) => v === "1" && px(ctx, c, x + i, y + j)));
}

export const SCENES = {
  pastel: {
    label: "파스텔",
    draw(ctx, w, h, color = "#ffe3ec") {
      px(ctx, color, 0, 0, w, h);
      const r = rng(3);
      ctx.globalAlpha = 0.35;
      for (let y = 2; y < h; y += 6) for (let x = (y / 6) % 2 ? 1 : 4; x < w; x += 6) px(ctx, "#ffffff", x, y);
      ctx.globalAlpha = 1;
      r();
      return null;
    },
  },
  sky: {
    label: "하늘",
    draw(ctx, w, h) {
      bands(ctx, w, h, ["#5fb4ff", "#7cc4ff", "#9bd3ff", "#bfe3ff"]);
      const r = rng(11), s = Math.max(1, Math.round(w / 64));
      for (let i = 0; i < 4; i++) cloud(ctx, r() * w - 6 * s, r() * h * 0.7 + s, s);
      return null;
    },
  },
  field: {
    label: "들판",
    draw(ctx, w, h) {
      const g = Math.round(h * 0.72);
      bands(ctx, w, g, ["#6ec3ff", "#8ed0ff", "#b3e0ff"]);
      const r = rng(5), s = Math.max(1, Math.round(w / 64));
      for (let i = 0; i < 3; i++) cloud(ctx, r() * w - 6 * s, r() * g * 0.5 + s, s);
      // 먼 언덕
      for (let x = 0; x < w; x++) {
        const hh = Math.round(4 * s + 3 * s * Math.sin(x / (9 * s)) + 2 * s * Math.sin(x / (4 * s) + 1));
        px(ctx, "#7ccf6b", x, g - hh, 1, hh);
      }
      px(ctx, "#5db24f", 0, g, w, h - g);
      for (let i = 0; i < w * (h - g) / 18; i++) px(ctx, r() < 0.5 ? "#4fa043" : "#73c463", r() * w, g + 1 + r() * (h - g), 2, 1);
      for (let i = 0; i < w / 6; i++) px(ctx, ["#fff6a8", "#ffb3c7", "#ffffff"][i % 3], r() * w, g + 2 + r() * (h - g - 3));
      return g + Math.round((h - g) * 0.45);
    },
  },
  night: {
    label: "밤하늘",
    draw(ctx, w, h) {
      bands(ctx, w, h, ["#0e1030", "#161a45", "#1f2558", "#2a326c"]);
      const r = rng(7);
      for (let i = 0; i < w * h / 40; i++) px(ctx, r() < 0.8 ? "#c9d3ff" : "#ffffff", r() * w, r() * h);
      for (let i = 0; i < 4; i++) { const x = r() * w, y = r() * h * 0.7; px(ctx, "#ffffff", x - 1, y, 3, 1); px(ctx, "#ffffff", x, y - 1, 1, 3); }
      const mr = Math.max(3, Math.round(w / 10)), mx = Math.round(w * 0.8), my = Math.round(h * 0.2);
      for (let y = -mr; y <= mr; y++) for (let x = -mr; x <= mr; x++) {
        if (x * x + y * y <= mr * mr && (x - mr / 2) ** 2 + (y + mr / 3) ** 2 > (mr * 0.8) ** 2) px(ctx, "#ffe98a", mx + x, my + y);
      }
      return null;
    },
  },
  sunset: {
    label: "노을",
    draw(ctx, w, h) {
      bands(ctx, w, h, ["#3b2a6b", "#7a3b84", "#c4547a", "#f07c5b", "#ffb15e", "#ffd78a"]);
      const sr = Math.max(4, Math.round(w / 7)), sx = Math.round(w * 0.5), sy = Math.round(h * 0.78);
      for (let y = -sr; y <= sr; y++) for (let x = -sr; x <= sr; x++) if (x * x + y * y <= sr * sr && (sy + y) % 4 !== 0) px(ctx, "#fff1b8", sx + x, sy + y);
      const r = rng(9), s = Math.max(1, Math.round(w / 64));
      for (let i = 0; i < 3; i++) cloud(ctx, r() * w - 6 * s, r() * h * 0.5 + s, s, "#f5a3b5");
      return null;
    },
  },
  sakura: {
    label: "벚꽃",
    draw(ctx, w, h) {
      bands(ctx, w, h, ["#ffe6ef", "#ffd6e6", "#ffc7dd"]);
      const r = rng(13);
      for (let i = 0; i < w * h / 70; i++) {
        const x = r() * w, y = r() * h, c = r() < 0.5 ? "#ff9fc2" : "#ffffff";
        px(ctx, c, x, y, 2, 1); px(ctx, c, x + 1, y + 1);
      }
      return null;
    },
  },
  hearts: {
    label: "하트",
    draw(ctx, w, h) {
      px(ctx, "#ffd1dc", 0, 0, w, h);
      for (let y = 1, row = 0; y < h; y += 9, row++) for (let x = row % 2 ? 1 : 6; x < w; x += 10) heart(ctx, x, y, "#ffb3c6");
      return null;
    },
  },
  checker: {
    label: "체크",
    draw(ctx, w, h, color = "#cfe8ff") {
      px(ctx, "#ffffff", 0, 0, w, h);
      const s = Math.max(2, Math.round(w / 16));
      for (let y = 0; y < h; y += s) for (let x = ((y / s) % 2) * s; x < w; x += s * 2) px(ctx, color, x, y, s, s);
      return null;
    },
  },
  plain: {
    label: "단색",
    draw(ctx, w, h, color = "#ffffff") { px(ctx, color, 0, 0, w, h); return null; },
  },
};

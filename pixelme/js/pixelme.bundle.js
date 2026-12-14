(() => {
  // js/pixel.js
  function makeImg(width, height) {
    return { width, height, data: new Uint8ClampedArray(width * height * 4) };
  }
  function cloneImg(img) {
    return { width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) };
  }
  var idx = (img, x, y) => (y * img.width + x) * 4;
  function removeFlatBackground(img, tolerance = 40) {
    const { width: w, height: h, data } = img;
    const out = cloneImg(img);
    const seen = new Uint8Array(w * h);
    const stack = [];
    const tol2 = tolerance * tolerance;
    const push = (x, y) => {
      const p = y * w + x;
      if (!seen[p]) {
        seen[p] = 1;
        stack.push(p);
      }
    };
    for (let x = 0; x < w; x++) {
      push(x, 0);
      push(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      push(0, y);
      push(w - 1, y);
    }
    const border = [];
    for (const p of stack) border.push([data[p * 4], data[p * 4 + 1], data[p * 4 + 2]]);
    const ref = medianColor(border);
    const dist2 = (p, c) => {
      const dr = data[p * 4] - c[0], dg = data[p * 4 + 1] - c[1], db = data[p * 4 + 2] - c[2];
      return dr * dr + dg * dg + db * db;
    };
    const kept = [];
    for (const p of stack) if (dist2(p, ref) <= tol2 * 2.25) kept.push(p);
    stack.length = 0;
    seen.fill(0);
    for (const p of kept) {
      seen[p] = 1;
      stack.push(p);
    }
    while (stack.length) {
      const p = stack.pop();
      out.data[p * 4 + 3] = 0;
      const x = p % w, y = p / w | 0;
      const c = [data[p * 4], data[p * 4 + 1], data[p * 4 + 2]];
      const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
      for (const [nx, ny] of nb) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (seen[q]) continue;
        if (dist2(q, c) <= tol2 * 0.35 && dist2(q, ref) <= tol2 * 4) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    return out;
  }
  function medianColor(list) {
    if (!list.length) return [255, 255, 255];
    const m = (i) => {
      const v = list.map((c) => c[i]).sort((a, b) => a - b);
      return v[v.length >> 1];
    };
    return [m(0), m(1), m(2)];
  }
  function alphaBBox(img, threshold = 128) {
    const { width: w, height: h, data } = img;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] >= threshold) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  function keepLargestBlob(img, threshold = 128) {
    const { width: w, height: h, data } = img;
    const label = new Int32Array(w * h).fill(-1);
    let best = -1, bestSize = 0, n = 0;
    const sizes = [];
    for (let s = 0; s < w * h; s++) {
      if (label[s] !== -1 || data[s * 4 + 3] < threshold) continue;
      const stack = [s];
      label[s] = n;
      let size = 0;
      while (stack.length) {
        const p = stack.pop();
        size++;
        const x = p % w, y = p / w | 0;
        for (const q of [x + 1 < w ? p + 1 : -1, x > 0 ? p - 1 : -1, y + 1 < h ? p + w : -1, y > 0 ? p - w : -1]) {
          if (q >= 0 && label[q] === -1 && data[q * 4 + 3] >= threshold) {
            label[q] = n;
            stack.push(q);
          }
        }
      }
      sizes.push(size);
      if (size > bestSize) {
        bestSize = size;
        best = n;
      }
      n++;
    }
    if (n <= 1) return cloneImg(img);
    const out = cloneImg(img);
    for (let p = 0; p < w * h; p++) {
      const l = label[p];
      if (l !== -1 && l !== best && sizes[l] < bestSize * 0.02) out.data[p * 4 + 3] = 0;
    }
    return out;
  }
  function chibiRemap(img, bbox, headRatio = 0.3, headScale = 1) {
    if (headScale <= 1.001) return { img, bbox };
    const bodyScale = Math.max(0.55, 1 - (headScale - 1) * 0.6);
    const headH = bbox.h * headRatio, bodyH = bbox.h - headH;
    const outHeadH = Math.round(headH * headScale);
    const outBodyH = Math.max(1, Math.round(bodyH * bodyScale));
    const outW = Math.round(bbox.w * Math.max(headScale, 1));
    const outH = outHeadH + outBodyH;
    const out = makeImg(outW, outH);
    const cx = bbox.x + bbox.w / 2;
    for (let y = 0; y < outH; y++) {
      let sy, sx0, scale2;
      if (y < outHeadH) {
        sy = bbox.y + y / headScale;
        scale2 = headScale;
      } else {
        sy = bbox.y + headH + (y - outHeadH) / bodyScale;
        scale2 = 1;
      }
      for (let x = 0; x < outW; x++) {
        sx0 = cx + (x - outW / 2) / scale2;
        const sx = Math.floor(sx0), syi = Math.floor(sy);
        if (sx < 0 || syi < 0 || sx >= img.width || syi >= img.height) continue;
        const s = idx(img, sx, syi), d = idx(out, x, y);
        out.data[d] = img.data[s];
        out.data[d + 1] = img.data[s + 1];
        out.data[d + 2] = img.data[s + 2];
        out.data[d + 3] = img.data[s + 3];
      }
    }
    const nb = alphaBBox(out) || { x: 0, y: 0, w: outW, h: outH };
    const headFrac = Math.max(0.05, Math.min(0.9, (outHeadH - nb.y) / nb.h));
    return { img: out, bbox: nb, headFrac };
  }
  function downscale(img, bbox, outW, outH, alphaCut = 0.5, detail = 0) {
    const out = makeImg(outW, outH);
    const sx = bbox.w / outW, sy = bbox.h / outH;
    for (let oy = 0; oy < outH; oy++) {
      const y0 = bbox.y + oy * sy, y1 = y0 + sy;
      for (let ox = 0; ox < outW; ox++) {
        const x0 = bbox.x + ox * sx, x1 = x0 + sx;
        let r = 0, g = 0, b = 0, a = 0, area = 0;
        const lum = detail > 0 ? [] : null;
        for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
          if (y < 0 || y >= img.height) continue;
          const wy = Math.min(y + 1, y1) - Math.max(y, y0);
          for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
            if (x < 0 || x >= img.width) continue;
            const wx = Math.min(x + 1, x1) - Math.max(x, x0);
            const wgt = wx * wy, p = idx(img, x, y);
            const al = img.data[p + 3] / 255;
            r += img.data[p] * al * wgt;
            g += img.data[p + 1] * al * wgt;
            b += img.data[p + 2] * al * wgt;
            a += al * wgt;
            area += wgt;
            if (lum && al > 0.5) lum.push([0.299 * img.data[p] + 0.587 * img.data[p + 1] + 0.114 * img.data[p + 2], p]);
          }
        }
        const d = idx(out, ox, oy);
        if (area > 0 && a / area >= alphaCut) {
          let R = r / a, G = g / a, B = b / a;
          if (lum && lum.length >= 4) {
            lum.sort((u, v) => u[0] - v[0]);
            const n = Math.max(1, Math.floor(lum.length / 4));
            let dr = 0, dg = 0, db = 0, dl = 0;
            for (let i = 0; i < n; i++) {
              const q = lum[i][1];
              dr += img.data[q];
              dg += img.data[q + 1];
              db += img.data[q + 2];
              dl += lum[i][0];
            }
            dr /= n;
            dg /= n;
            db /= n;
            dl /= n;
            const spread = 0.299 * R + 0.587 * G + 0.114 * B - dl;
            const t = detail * Math.max(0, Math.min(1, (spread - 20) / 45));
            R += (dr - R) * t;
            G += (dg - G) * t;
            B += (db - B) * t;
          }
          out.data[d] = R;
          out.data[d + 1] = G;
          out.data[d + 2] = B;
          out.data[d + 3] = 255;
        }
      }
    }
    return out;
  }
  function adjust(img, { saturation = 1, contrast = 1, brightness = 0 } = {}) {
    const out = cloneImg(img);
    const d = out.data;
    for (let p = 0; p < d.length; p += 4) {
      if (d[p + 3] === 0) continue;
      let r = d[p], g = d[p + 1], b = d[p + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      r = l + (r - l) * saturation;
      g = l + (g - l) * saturation;
      b = l + (b - l) * saturation;
      r = (r - 128) * contrast + 128 + brightness;
      g = (g - 128) * contrast + 128 + brightness;
      b = (b - 128) * contrast + 128 + brightness;
      d[p] = r;
      d[p + 1] = g;
      d[p + 2] = b;
    }
    return out;
  }
  function quantize(img, k = 16) {
    const px = [];
    const d = img.data;
    for (let p = 0; p < d.length; p += 4) if (d[p + 3] > 0) px.push([d[p], d[p + 1], d[p + 2]]);
    if (!px.length) return { img: cloneImg(img), palette: [] };
    k = Math.max(2, Math.min(k, px.length));
    let seed = 12345;
    const rand = () => (seed = seed * 1103515245 + 12345 & 2147483647) / 2147483647;
    const dist = (a, b) => {
      const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
      return 2 * dr * dr + 4 * dg * dg + 3 * db * db;
    };
    const centers = [px[Math.floor(rand() * px.length)].slice()];
    const dmin = new Float64Array(px.length).fill(Infinity);
    while (centers.length < k) {
      const c = centers[centers.length - 1];
      let sum = 0;
      for (let i2 = 0; i2 < px.length; i2++) {
        const dd = dist(px[i2], c);
        if (dd < dmin[i2]) dmin[i2] = dd;
        sum += dmin[i2];
      }
      if (sum === 0) break;
      let t = rand() * sum, j = 0;
      for (; j < px.length - 1; j++) {
        t -= dmin[j];
        if (t <= 0) break;
      }
      centers.push(px[j].slice());
    }
    const assign = new Int32Array(px.length);
    for (let it = 0; it < 12; it++) {
      const acc = centers.map(() => [0, 0, 0, 0]);
      let changed = 0;
      for (let i2 = 0; i2 < px.length; i2++) {
        let bi = 0, bd = Infinity;
        for (let c = 0; c < centers.length; c++) {
          const dd = dist(px[i2], centers[c]);
          if (dd < bd) {
            bd = dd;
            bi = c;
          }
        }
        if (assign[i2] !== bi) changed++;
        assign[i2] = bi;
        const a = acc[bi];
        a[0] += px[i2][0];
        a[1] += px[i2][1];
        a[2] += px[i2][2];
        a[3]++;
      }
      for (let c = 0; c < centers.length; c++) if (acc[c][3]) centers[c] = [acc[c][0] / acc[c][3], acc[c][1] / acc[c][3], acc[c][2] / acc[c][3]];
      if (it > 0 && changed === 0) break;
    }
    const palette = centers.map((c) => c.map((v) => Math.max(0, Math.min(255, Math.round(v)))));
    const out = cloneImg(img);
    let i = 0;
    for (let p = 0; p < d.length; p += 4) {
      if (d[p + 3] === 0) continue;
      const c = palette[assign[i++]];
      out.data[p] = c[0];
      out.data[p + 1] = c[1];
      out.data[p + 2] = c[2];
      out.data[p + 3] = 255;
    }
    return { img: out, palette: dedupePalette(palette) };
  }
  function dedupePalette(pal) {
    const seen = /* @__PURE__ */ new Set(), out = [];
    for (const c of pal) {
      const key = c.join(",");
      if (!seen.has(key)) {
        seen.add(key);
        out.push(c);
      }
    }
    return out.sort((a, b) => 0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2] - (0.299 * b[0] + 0.587 * b[1] + 0.114 * b[2]));
  }
  function nearestColor(pal, r, g, b) {
    let best = pal[0], bd = Infinity;
    for (const c of pal) {
      const dr = c[0] - r, dg = c[1] - g, db = c[2] - b;
      const dd = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
      if (dd < bd) {
        bd = dd;
        best = c;
      }
    }
    return best;
  }
  function cleanup(img) {
    const out = cloneImg(img);
    const { width: w, height: h } = img;
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && img.data[idx(img, x, y) + 3] > 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let n4 = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (op(x + dx, y + dy)) n4++;
        const p = idx(img, x, y);
        if (op(x, y) && n4 === 0) out.data[p + 3] = 0;
        else if (!op(x, y) && n4 === 4) {
          const counts = /* @__PURE__ */ new Map();
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const q = idx(img, x + dx, y + dy), key = img.data[q] << 16 | img.data[q + 1] << 8 | img.data[q + 2];
            counts.set(key, (counts.get(key) || 0) + 1);
          }
          let bk = 0, bc = -1;
          for (const [key, c] of counts) if (c > bc) {
            bc = c;
            bk = key;
          }
          out.data[p] = bk >> 16;
          out.data[p + 1] = bk >> 8 & 255;
          out.data[p + 2] = bk & 255;
          out.data[p + 3] = 255;
        }
      }
    }
    return out;
  }
  function addOutline(img, rgb = [24, 20, 37]) {
    const out = cloneImg(img);
    const { width: w, height: h } = img;
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && img.data[idx(img, x, y) + 3] > 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (op(x, y)) continue;
        if (op(x + 1, y) || op(x - 1, y) || op(x, y + 1) || op(x, y - 1)) {
          const p = idx(out, x, y);
          out.data[p] = rgb[0];
          out.data[p + 1] = rgb[1];
          out.data[p + 2] = rgb[2];
          out.data[p + 3] = 255;
        }
      }
    }
    return out;
  }
  function flipX(img) {
    const out = makeImg(img.width, img.height);
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        const s = idx(img, x, y), d = idx(out, img.width - 1 - x, y);
        for (let c = 0; c < 4; c++) out.data[d + c] = img.data[s + c];
      }
    }
    return out;
  }
  function scaleNearest(img, s) {
    if (s === 1) return cloneImg(img);
    const out = makeImg(img.width * s, img.height * s);
    for (let y = 0; y < out.height; y++) {
      for (let x = 0; x < out.width; x++) {
        const si = idx(img, x / s | 0, y / s | 0), di = idx(out, x, y);
        out.data[di] = img.data[si];
        out.data[di + 1] = img.data[si + 1];
        out.data[di + 2] = img.data[si + 2];
        out.data[di + 3] = img.data[si + 3];
      }
    }
    return out;
  }
  function pixelate(cutout, opts) {
    let bbox = alphaBBox(cutout, 100);
    if (!bbox) return null;
    let src = cutout, headFrac = opts.headRatio ?? 0.3;
    if (opts.headScale > 1.001) ({ img: src, bbox, headFrac } = chibiRemap(cutout, bbox, opts.headRatio ?? 0.3, opts.headScale));
    const outH = Math.max(8, Math.round(opts.height));
    const outW = Math.max(4, Math.min(outH * 2, Math.round(outH * bbox.w / bbox.h)));
    let img = downscale(src, bbox, outW, outH, opts.alphaCut ?? 0.5, opts.detail ?? 0);
    img = adjust(img, opts);
    const q = quantize(img, opts.colors);
    img = q.img;
    let palette = q.palette;
    if (opts.preset && PALETTES[opts.preset]) ({ img, palette } = mapToPreset(img, opts.preset));
    if (opts.clean !== false) img = cleanup(img);
    return { img, palette, headFrac };
  }
  var hex = (list) => list.map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
  var PALETTES = {
    gameboy: { label: "\uAC8C\uC784\uBCF4\uC774 (4\uC0C9)", colors: hex(["0f380f", "306230", "8bac0f", "9bbc0f"]), byLuma: true },
    mono: { label: "\uD751\uBC31 (4\uC0C9)", colors: hex(["1a1a1a", "5c5c5c", "a8a8a8", "f2f2f2"]), byLuma: true },
    pico8: { label: "PICO-8 (16\uC0C9)", colors: hex(["000000", "1d2b53", "7e2553", "008751", "ab5236", "5f574f", "c2c3c7", "fff1e8", "ff004d", "ffa300", "ffec27", "00e436", "29adff", "83769c", "ff77a8", "ffccaa"]) },
    sweetie16: { label: "Sweetie 16", colors: hex(["1a1c2c", "5d275d", "b13e53", "ef7d57", "ffcd75", "a7f070", "38b764", "257179", "29366f", "3b5dc9", "41a6f6", "73eff7", "f4f4f4", "94b0c2", "566c86", "333c57"]) }
  };
  function mapToPreset(img, key) {
    const pre = PALETTES[key], out = cloneImg(img), d = out.data;
    const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
    let lo = 255, hi = 0;
    if (pre.byLuma) {
      for (let p = 0; p < d.length; p += 4) if (d[p + 3]) {
        const l = luma(d[p], d[p + 1], d[p + 2]);
        if (l < lo) lo = l;
        if (l > hi) hi = l;
      }
    }
    const used = /* @__PURE__ */ new Map();
    for (let p = 0; p < d.length; p += 4) {
      if (!d[p + 3]) continue;
      let c;
      if (pre.byLuma) {
        const t = hi > lo ? (luma(d[p], d[p + 1], d[p + 2]) - lo) / (hi - lo) : 0.5;
        c = pre.colors[Math.min(pre.colors.length - 1, Math.floor(t * pre.colors.length))];
      } else c = nearestColor(pre.colors, d[p], d[p + 1], d[p + 2]);
      d[p] = c[0];
      d[p + 1] = c[1];
      d[p + 2] = c[2];
      used.set(c.join(), c);
    }
    return { img: out, palette: pre.colors.map((c) => c.slice()) };
  }

  // js/animate.js
  var ANIMS = [
    { name: "idle", label: "\uAC00\uB9CC\uD788", duration: 420 },
    { name: "walk_down", label: "\uC815\uBA74 \uAC77\uAE30", duration: 150 },
    { name: "walk_up", label: "\uB4A4\uB85C \uAC77\uAE30", duration: 150 },
    { name: "walk_right", label: "\uC624\uB978\uCABD \uAC77\uAE30", duration: 140 },
    { name: "walk_left", label: "\uC67C\uCABD \uAC77\uAE30", duration: 140 },
    { name: "jump", label: "\uC810\uD504", duration: 120 }
  ];
  var opaque = (img, x, y) => x >= 0 && y >= 0 && x < img.width && y < img.height && img.data[(y * img.width + x) * 4 + 3] > 0;
  function buildFrames(base, palette, opts) {
    const w = base.width, h = base.height;
    const lift = Math.max(1, Math.round(h / 24));
    const stride = Math.max(1, Math.round(h / 18));
    const swing = Math.max(1, Math.round(h / 40));
    const jumpH = Math.max(2, Math.round(h / 8));
    const padX = stride + 1, padTop = jumpH + 1, padBottom = 1;
    const fw = w + padX * 2, fh = h + padTop + padBottom;
    const src = opts.faceLeft ? flipX(base) : base;
    const legY = Math.min(h - 1, Math.max(1, Math.round(h * opts.legLine)));
    const headRows = Math.max(1, Math.round(h * (opts.headFrac ?? 0.3)));
    const footRows = Math.max(2, Math.round((h - legY) * 0.35));
    let lx0 = w, lx1 = -1;
    for (let y = h - footRows; y < h; y++) for (let x = 0; x < w; x++) {
      if (opaque(src, x, y)) {
        if (x < lx0) lx0 = x;
        if (x > lx1) lx1 = x;
      }
    }
    if (lx1 < 0) {
      lx0 = 0;
      lx1 = w - 1;
    }
    const legX0 = Math.max(0, lx0 - 1), legX1 = Math.min(w - 1, lx1 + 1);
    const splitX = Math.round(lx0 + (lx1 - lx0 + 1) * opts.legSplit);
    const armY0 = headRows + 1, armY1 = Math.min(h - 1, legY + Math.round((h - legY) * 0.35));
    let armL = 0, armR = 0;
    for (let y = armY0; y <= armY1; y++) for (let x = 0; x < w; x++) {
      if (!opaque(src, x, y)) continue;
      if (x < legX0) armL++;
      else if (x > legX1) armR++;
    }
    const useArms = opts.arms !== false && armL >= 2 && armR >= 2;
    const partOf = (x, y) => {
      if (y >= legY && x >= legX0 && x <= legX1) return x < splitX ? "legA" : "legB";
      if (useArms && y >= armY0 && y <= armY1) {
        if (x < legX0) return "armL";
        if (x > legX1) return "armR";
      }
      return "body";
    };
    const parts = new Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) parts[y * w + x] = partOf(x, y);
    const shadeCache = /* @__PURE__ */ new Map();
    const shade = (r, g, b) => {
      const key = r << 16 | g << 8 | b;
      if (!shadeCache.has(key)) shadeCache.set(key, palette.length ? nearestColor(palette, r * 0.72, g * 0.72, b * 0.78) : [r * 0.72, g * 0.72, b * 0.78]);
      return shadeCache.get(key);
    };
    function drawPart(dst, img, part, { dx = 0, dy = 0, lift: L = 0, dark = false }) {
      const isLeg = part === "legA" || part === "legB";
      for (let y = 0; y < h; y++) {
        let ty = y;
        if (isLeg) {
          if (y < legY + L) continue;
          ty = y - L;
        }
        for (let x = 0; x < w; x++) {
          if (parts[y * w + x] !== part) continue;
          const s = (y * w + x) * 4;
          if (img.data[s + 3] === 0) continue;
          const X = x + padX + dx, Y = ty + padTop + dy;
          if (X < 0 || Y < 0 || X >= fw || Y >= fh) continue;
          const d = (Y * fw + X) * 4;
          let r = img.data[s], g = img.data[s + 1], b = img.data[s + 2];
          if (dark) [r, g, b] = shade(r, g, b);
          dst.data[d] = r;
          dst.data[d + 1] = g;
          dst.data[d + 2] = b;
          dst.data[d + 3] = 255;
        }
      }
    }
    function frame(pose, img = src) {
      const out = makeImg(fw, fh);
      const all = pose.all || {};
      const add = (p) => ({ ...p, dx: (p?.dx || 0) + (all.dx || 0), dy: (p?.dy || 0) + (all.dy || 0) });
      const back = pose.front === "a" ? "b" : "a";
      const order = [back, back === "a" ? "b" : "a"];
      for (const k of order) drawPart(out, img, k === "a" ? "legA" : "legB", add(pose[k]));
      const arms = [["armL", pose.armL], ["armR", pose.armR]];
      for (const [k, p] of arms) if (p?.dark) drawPart(out, img, k, add(p));
      drawPart(out, img, "body", add(pose.body));
      for (const [k, p] of arms) if (!p?.dark) drawPart(out, img, k, add(p));
      return opts.outline ? addOutline(out, opts.outline) : out;
    }
    const sw = useArms ? swing : 0;
    const down1 = { body: { dy: 1 }, armL: { dy: 1 }, armR: { dy: 1 } };
    const anims = {};
    anims.idle = [frame({}), frame(down1)];
    const frontWalk = (img) => [
      frame({ a: { lift }, armR: { dy: -sw } }, img),
      frame(down1, img),
      frame({ b: { lift }, armL: { dy: -sw } }, img),
      frame(down1, img)
    ];
    anims.walk_down = frontWalk(src);
    anims.walk_up = frontWalk(opts.back === false ? src : makeBack(src, headRows, palette));
    const right = [
      frame({ body: { dy: 1 }, a: { dx: stride, dark: true }, b: { dx: -stride }, front: "b", armL: { dx: -sw, dy: 1, dark: true }, armR: { dx: sw, dy: 1 } }),
      frame({ a: { dark: true }, b: { lift }, front: "b", armL: { dark: true } }),
      frame({ body: { dy: 1 }, a: { dx: -stride, dark: true }, b: { dx: stride }, front: "b", armL: { dx: sw, dy: 1, dark: true }, armR: { dx: -sw, dy: 1 } }),
      frame({ a: { lift, dark: true }, front: "b", armL: { dark: true } })
    ];
    anims.walk_right = right;
    anims.walk_left = right.map(flipX);
    anims.jump = [
      frame(down1),
      frame({ all: { dy: -jumpH }, a: { lift }, b: { lift }, armL: { dy: -sw }, armR: { dy: -sw } }),
      frame({ all: { dy: -Math.ceil(jumpH / 2) } }),
      frame(down1)
    ];
    return { fw, fh, anims, legY, splitX, legX0, legX1, padX, padTop, useArms, headRows };
  }
  function makeBack(img, headRows, palette) {
    const w = img.width, out = cloneImg(img);
    const counts = /* @__PURE__ */ new Map();
    const top = Math.max(1, Math.round(headRows * 0.35));
    for (let y = 0; y < top; y++) for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (!img.data[p + 3]) continue;
      const k = img.data[p] << 16 | img.data[p + 1] << 8 | img.data[p + 2];
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    if (!counts.size) return out;
    let hair = 0, best = -1;
    for (const [k, c] of counts) if (c > best) {
      best = c;
      hair = k;
    }
    const hc = [hair >> 16, hair >> 8 & 255, hair & 255];
    const dark = palette.length ? nearestColor(palette, hc[0] * 0.7, hc[1] * 0.7, hc[2] * 0.7) : hc.map((v) => v * 0.7);
    let x0 = w, x1 = -1;
    for (let y = 0; y < headRows; y++) for (let x = 0; x < w; x++) if (img.data[(y * w + x) * 4 + 3]) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
    }
    const cx = Math.round((x0 + x1) / 2);
    for (let y = 0; y < headRows; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        if (!img.data[p + 3]) continue;
        const c = y >= top && y < headRows - 1 && x === cx ? dark : hc;
        out.data[p] = c[0];
        out.data[p + 1] = c[1];
        out.data[p + 2] = c[2];
      }
    }
    return out;
  }

  // js/export.js
  function buildSheet(result, anims, scale2 = 1, imageName = "character.png") {
    const { fw, fh } = result;
    const cols = Math.max(...anims.map((a) => result.anims[a.name].length));
    const rows = anims.length;
    const sheet = makeImg(fw * cols * scale2, fh * rows * scale2);
    const frames = [];
    const frameTags = [];
    anims.forEach((a, row) => {
      const list = result.anims[a.name];
      const from = frames.length;
      list.forEach((img, col) => {
        const big = scaleNearest(img, scale2);
        blit(sheet, big, col * fw * scale2, row * fh * scale2);
        frames.push({
          filename: `${a.name}_${col}`,
          frame: { x: col * fw * scale2, y: row * fh * scale2, w: fw * scale2, h: fh * scale2 },
          rotated: false,
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: fw * scale2, h: fh * scale2 },
          sourceSize: { w: fw * scale2, h: fh * scale2 },
          duration: a.duration
        });
      });
      frameTags.push({ name: a.name, from, to: frames.length - 1, direction: "forward" });
    });
    const json = {
      frames,
      meta: {
        app: "PixelMe",
        version: "1.0",
        image: imageName,
        format: "RGBA8888",
        size: { w: sheet.width, h: sheet.height },
        scale: String(scale2),
        frameTags,
        // 게임에서 쓰기 편하도록 덧붙인 정보 (Aseprite 형식에는 없는 칸)
        pixelme: {
          frameWidth: fw * scale2,
          frameHeight: fh * scale2,
          columns: cols,
          rows,
          // 발바닥 위치 (프레임 왼쪽 위 기준). 게임에서 기준점(origin)으로 쓰세요.
          footX: Math.round(fw / 2 * scale2),
          footY: (fh - 1) * scale2,
          animations: anims.map((a, i) => ({ name: a.name, row: i, frames: result.anims[a.name].length, frameMs: a.duration }))
        }
      }
    };
    return { img: sheet, json };
  }
  function blit(dst, src, ox, oy) {
    for (let y = 0; y < src.height; y++) {
      const s = y * src.width * 4, d = ((oy + y) * dst.width + ox) * 4;
      dst.data.set(src.data.subarray(s, s + src.width * 4), d);
    }
  }
  function encodeGif(frames, delayMs, bg = null) {
    const w = frames[0].width, h = frames[0].height;
    const colorIndex = /* @__PURE__ */ new Map();
    const palette = bg ? [] : [[0, 0, 0]];
    const keyOf = (r, g, b) => r << 16 | g << 8 | b;
    const indexed = frames.map((f) => {
      const out = new Uint8Array(w * h);
      for (let p = 0; p < w * h; p++) {
        let r = f.data[p * 4], g = f.data[p * 4 + 1], b = f.data[p * 4 + 2];
        if (f.data[p * 4 + 3] < 128) {
          if (!bg) {
            out[p] = 0;
            continue;
          }
          [r, g, b] = bg;
        }
        const k = keyOf(r, g, b);
        let i = colorIndex.get(k);
        if (i === void 0) {
          if (palette.length >= 256) i = nearestIndex(palette, r, g, b, bg ? 0 : 1);
          else {
            i = palette.length;
            palette.push([r, g, b]);
            colorIndex.set(k, i);
          }
        }
        out[p] = i;
      }
      return out;
    });
    let bits = 1;
    while (1 << bits < palette.length) bits++;
    const tableSize = 1 << bits;
    const bytes = [];
    const u8 = (v) => bytes.push(v & 255);
    const u16 = (v) => {
      u8(v);
      u8(v >> 8);
    };
    const str = (s) => {
      for (const ch of s) u8(ch.charCodeAt(0));
    };
    str("GIF89a");
    u16(w);
    u16(h);
    u8(128 | bits - 1 << 4 | bits - 1);
    u8(0);
    u8(0);
    for (let i = 0; i < tableSize; i++) {
      const c = palette[i] || [0, 0, 0];
      u8(c[0]);
      u8(c[1]);
      u8(c[2]);
    }
    u8(33);
    u8(255);
    u8(11);
    str("NETSCAPE2.0");
    u8(3);
    u8(1);
    u16(0);
    u8(0);
    const delay = Math.max(2, Math.round(delayMs / 10));
    for (const ind of indexed) {
      u8(33);
      u8(249);
      u8(4);
      u8(bg ? 4 : 9);
      u16(delay);
      u8(0);
      u8(0);
      u8(44);
      u16(0);
      u16(0);
      u16(w);
      u16(h);
      u8(0);
      const minCode = Math.max(2, bits);
      u8(minCode);
      const data = lzw(ind, minCode);
      for (let i = 0; i < data.length; i += 255) {
        const n = Math.min(255, data.length - i);
        u8(n);
        for (let j = 0; j < n; j++) bytes.push(data[i + j]);
      }
      u8(0);
    }
    u8(59);
    return new Uint8Array(bytes);
  }
  function nearestIndex(pal, r, g, b, start) {
    let bi = start, bd = Infinity;
    for (let i = start; i < pal.length; i++) {
      const c = pal[i], d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2;
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    return bi;
  }
  function lzw(indices, minCode) {
    const clear = 1 << minCode, eoi = clear + 1;
    let size = minCode + 1, next = eoi + 1;
    let dict = /* @__PURE__ */ new Map();
    const out = [];
    let acc = 0, nbits = 0;
    const emit = (code) => {
      acc |= code << nbits;
      nbits += size;
      while (nbits >= 8) {
        out.push(acc & 255);
        acc >>>= 8;
        nbits -= 8;
      }
    };
    emit(clear);
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = prefix * 256 + k;
      const found = dict.get(key);
      if (found !== void 0) {
        prefix = found;
        continue;
      }
      emit(prefix);
      if (next === 4096) {
        emit(clear);
        dict = /* @__PURE__ */ new Map();
        size = minCode + 1;
        next = eoi + 1;
      } else {
        if (next >= 1 << size) size++;
        dict.set(key, next++);
      }
      prefix = k;
    }
    emit(prefix);
    emit(eoi);
    if (nbits > 0) out.push(acc & 255);
    return out;
  }

  // js/bgremove.js
  var LIB_SRC = "vendor/background-removal-1.7.0.min.js";
  var lib = null;
  function loadLib() {
    if (window.PixelMeBG) return Promise.resolve(window.PixelMeBG);
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = LIB_SRC;
      s.onload = () => window.PixelMeBG ? resolve(window.PixelMeBG) : reject(new Error("AI \uBAA8\uB4C8\uC744 \uBABB \uBD88\uB7EC\uC654\uC5B4\uC694"));
      s.onerror = () => reject(new Error("AI \uBAA8\uB4C8 \uD30C\uC77C\uC744 \uBABB \uCC3E\uC558\uC5B4\uC694"));
      document.head.appendChild(s);
    });
  }
  async function aiRemoveBackground(blob, onProgress) {
    if (!lib) lib = await loadLib();
    const config = {
      model: "isnet_quint8",
      output: { format: "image/png" },
      progress: (key, current, total) => onProgress && onProgress(key, current, total)
    };
    if (window.PIXELME_BG_PUBLIC_PATH) config.publicPath = window.PIXELME_BG_PUBLIC_PATH;
    return lib.removeBackground(blob, config);
  }

  // js/sample-data.js
  var SAMPLE_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAZAAAAJYCAIAAADDjiffAAAL5ElEQVR4nO3drXYkxwGAUSln/SQ22JAQ45AQA/s1QgKM/BhGBiF5DRuYhASbhHiB/QQiIkImAZuzO15ZsyNN/31V96I93j2a6urqT9Xt0ej27v7hBqDgT3sPAOBSggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZr/YeAHlffP7Z5f/4x59+WW8kDO/27v5h7zEQ86xCnadfPItgcZEFI/UU8eKjBItzNujUY8rFUwSLP7ZLqk7JFo8JFh/aPVWnZItTgsV7h0rVKdniLcHi5ubAqTolWwjW7BKpOiVbM/NO96nlanXTHDNLscOa1ACXva3WhOywZjRArW5GOQqeRbCmM9J1PtKxcAm3hBMZ+PJ2ezgJO6xZDFyrm9GPjncEawozXM8zHCOCNb55ruR5jnRagjW42a7h2Y53NoI1sjmv3jmPehKCNayZr9uZj31sggVkCNaYbDHMwJAEa0Cu1bfMw3gEazSu0lNmYzCCBWQI1lBsKB4zJyMRrHG4Mp9iZoYhWECGYA3CJuI88zMGwQIyBGsEtg+XMEsDECwgQ7DybBwuZ67qBAvIEKw2W4bnMmNpggVkCFaYzcLLmLcuwQIyBAvIEKwq9zXXMHtRggVkCBaQIVhAhmAleQRzPXNYJFhAhmABGYIFZAgWkCFYPZ4WL8VM5ggWkCFYQIZgARmCBWQIFpAhWECGYAEZt3f3D3uPgWV88uaHvYdwXL+9/nLvIbAAOywgQ7CADMEahPvB88zPGAQLyBAsIEOwgAzBGoEHNJcwSwMQLCBDsIAMwQIyBAvIECwgQ7CAjFd7D4Dj+uyrf7z78y/f/3Owl6PIx8vkrfH2otN2nFqpI1u+nM+ZSXNLyIeeysf5v6q8HGmCxe98tBHLRmTjl6NOsIAMweK9C7czS+16Nn45BiBYQIZgARmCBWQIFu9d+L6npd4etfHLMQDBAjIEi9/56HZm2f3Oxi9HnWDxoTONWCMfG78caX6WMG+9jyof8oef/SxhmmDl+d0KzyJYaW4JgQzBAjIEC8gQLCBDsIAMwcrzv70uZ67qBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBGoG3F13CLA1AsIAMwQIyBAvIEKxBeEBznvkZg2ABGYIFZAgWkCFY4/CY5ilmZhiCBWQIFpAhWECGYA3Fw5rHzMlIBAvIEKzR2FCcMhuDESwgQ7CADMEakPugt8zDeAQLyBCsMdlcmIEhCRaQIVhAhmANa+Z7opmPfWyCBWQI1sjm3GjMedSTEKzBzXb1zna8sxEsIEOwxjfPpmOeI52WYAEZgjWFGbYeMxwjgjWLsa/nsY+OdwQLyBCsiYy6DRn1uHhMsOYy3rU93hFxhmBNZ6QrfKRj4RKCBWQI1ozG2JiMcRQ8i2BNqn6118fPywjWvLrXfHfkXEmwpla88otjZimCNbvW9d8aLYsTLDIVqIyT9QgWNzeFFhx/hGxAsPi/IxfhyGNjS7d39w97j4Fj+eTND3sP4T2p4pQdFh86TiOOMxIOQrD4A0coxRHGwNG4JeScXW4PpYqnCBYft1m2pIrzBItLrZotqeISgsXzLJ4tqeJygsULXVkuneIFBCvg16++2HsIH/f626/P/4M333y3zUiu8en3P+49BM55tfcAGESiR9R5HxaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWR4p/tiEu9HZy/eQ78IOywgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMl7tPYCJvP7266f+6s033205El7GGdzd7d39w95jGMSvX33xh//9zCp/zLo/oEXO4Kff/7jQcKYmWIt5HKxnLfRTsnUQC55BwVqEYC3mNFgvXuinZGtHi59BwVqEh+7LW2StL/h1eC5n8LAEa2HLrlErfnvO4JEJ1pLWWJ1W/JacwYPzDGsxn7z5Yb0v7nnWBlYty2+vv1zvi8/DDmsZq9bqxnfp9a09w2uvkEkI1gK2WYuatZ5t5lazridYQIZgXWvLb5s2WWvYclZtsq4kWECGYF1l+2+YNlnL2n4+bbKuIVhAhmABGYL1cnvt7d0VLmWvmXRX+GKCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYL1cnt9hqRPH13KXjPp00dfTLCADMECMgTrKtvv7d0PLmv7+XQ/eA3BAjIE61pbfsO0vVrDlrNqe3UlwQIyBGsB23zbtL1azzZza3t1PcFaxtprUa3WtvYMq9UiBGsx661ItdrGevOsVksRrCWtsS6t9S05gwcnWAtbdnVa69tzBo9MsJa31Bq11vfiDB7Wq70HMKa3K/XFvxzFQt+dM3hMgrWiFyx6C/1QnMGjEazVvVvBZ9a9VX5kzuBx3N7dP+w9Blb017/9fbPX+s+//3XwYVDnoTuQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZAgWkCFYQIZgARmCBWQIFpAhWECGYAEZggVkCBaQIVhAhmABGYIFZNze3T/sPQau8vlf/rz3ED70039/fvuHI4+NIjssIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CADMECMgQLyBAsIMNvfgYy7LCADMECMgQLyBAsIEOwgAzBAjIEC8gQLCBDsIAMwQIyBAvIECwgQ7CAjP8ByKz2fgjv1HcAAAAASUVORK5CYII=";

  // js/app.js
  var $ = (id) => document.getElementById(id);
  var WORK_MAX = 900;
  var state = {
    src: null,
    // 처리용 사진 ImageData
    srcBlob: null,
    cut: {},
    // 배경 방식별 결과 캐시 { ai, flat, none }
    cutout: null,
    base: null,
    // 편집 반영된 도트 (외곽선 없음)
    rawBase: null,
    palette: [],
    edits: /* @__PURE__ */ new Map(),
    editKey: "",
    undo: [],
    frames: null,
    anim: "walk_right",
    tool: "pen",
    color: null,
    busy: false
  };
  var SAVE_KEY = "pixelme.settings.v1";
  var SAVED_IDS = ["tol", "height", "detail", "colors", "head", "headline", "sat", "con", "bri", "leg", "split", "speed", "outline", "outline-color", "clean", "preset", "arms", "back", "name"];
  var SAVED_RADIOS = ["bg", "face", "scale"];
  function saveSettings() {
    const o = {};
    for (const id of SAVED_IDS) {
      const el = $(id);
      o[id] = el.type === "checkbox" ? el.checked : el.value;
    }
    for (const n of SAVED_RADIOS) o["r:" + n] = radio(n);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(o));
    } catch {
    }
  }
  function loadSettings() {
    let o;
    try {
      o = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    } catch {
    }
    if (!o) return;
    for (const id of SAVED_IDS) {
      const el = $(id);
      if (!(id in o)) continue;
      if (el.type === "checkbox") el.checked = !!o[id];
      else el.value = o[id];
    }
    for (const n of SAVED_RADIOS) {
      const r = document.querySelector(`input[name=${n}][value="${o["r:" + n]}"]`);
      if (r) r.checked = true;
    }
  }
  loadSettings();
  document.addEventListener("change", saveSettings);
  document.addEventListener("input", saveSettings);
  $("reset-settings").addEventListener("click", () => {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
    }
    location.reload();
  });
  var sliders = {
    tol: { el: "tol", fmt: (v) => v },
    height: { el: "height", fmt: (v) => `${v}px` },
    colors: { el: "colors", fmt: (v) => `${v}\uC0C9` },
    detail: { el: "detail", fmt: (v) => `${Math.round(v * 100)}%` },
    head: { el: "head", fmt: (v) => `\xD7${(+v).toFixed(2)}` },
    headline: { el: "headline", fmt: (v) => `${Math.round(v * 100)}%` },
    sat: { el: "sat", fmt: (v) => `\xD7${(+v).toFixed(2)}` },
    con: { el: "con", fmt: (v) => `\xD7${(+v).toFixed(2)}` },
    bri: { el: "bri", fmt: (v) => v > 0 ? `+${v}` : v },
    leg: { el: "leg", fmt: (v) => `${Math.round(v * 100)}%` },
    split: { el: "split", fmt: (v) => `${Math.round(v * 100)}%` },
    speed: { el: "speed", fmt: (v) => `\xD7${(+v).toFixed(1)}` }
  };
  var val = (k) => +$(sliders[k].el).value;
  var radio = (name) => document.querySelector(`input[name=${name}]:checked`).value;
  var hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  var rgbToHex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  for (const [k, s] of Object.entries(sliders)) {
    const out = $(`${s.el === "tol" ? "tol" : s.el}-out`) || $(`${k}-out`);
    const upd = () => {
      if (out) out.textContent = s.fmt($(s.el).value);
    };
    upd();
    $(s.el).addEventListener("input", () => {
      upd();
      if (k === "tol") {
        delete state.cut.flat;
        schedule("bg");
      } else if (["leg", "split"].includes(k)) schedule("anim");
      else if (k === "speed") {
      } else schedule("pixel");
    });
  }
  for (const id of ["outline", "outline-color"]) $(id).addEventListener("input", () => schedule("anim"));
  for (const id of ["clean", "preset"]) $(id).addEventListener("input", () => schedule("pixel"));
  for (const id of ["arms", "back"]) $(id).addEventListener("input", () => schedule("anim"));
  document.querySelectorAll("input[name=face]").forEach((r) => r.addEventListener("change", () => schedule("anim")));
  function updateBgUi() {
    const m = radio("bg");
    $("tol-field").hidden = m !== "flat";
    $("bg-hint").textContent = {
      ai: "\uCC98\uC74C \uD55C \uBC88 AI \uBAA8\uB378(\uC57D 40MB)\uC744 \uBC1B\uC2B5\uB2C8\uB2E4. \uADF8\uB2E4\uC74C\uBD80\uD130\uB294 \uBC14\uB85C \uB429\uB2C8\uB2E4.",
      flat: "\uBCBD\uC774\uB098 \uD558\uB298\uCC98\uB7FC \uBC30\uACBD\uC774 \uD55C \uAC00\uC9C0 \uC0C9\uC77C \uB54C \uBE60\uB974\uACE0 \uAE54\uB054\uD574\uC694.",
      none: "\uC774\uBBF8 \uBC30\uACBD\uC774 \uD22C\uBA85\uD55C PNG\uC77C \uB54C \uACE0\uB974\uC138\uC694."
    }[m];
  }
  updateBgUi();
  document.querySelectorAll("input[name=bg]").forEach((r) => r.addEventListener("change", () => {
    updateBgUi();
    schedule("bg");
  }));
  var pending = null;
  function schedule(stage) {
    const order = { bg: 0, pixel: 1, anim: 2 };
    if (!pending || order[stage] < order[pending]) pending = stage;
    requestAnimationFrame(run);
  }
  async function run() {
    if (!pending || !state.src || state.busy) return;
    const stage = pending;
    pending = null;
    try {
      if (stage === "bg") {
        state.busy = true;
        await runBg();
        state.busy = false;
      }
      if (stage === "bg" || stage === "pixel") runPixel();
      runAnim();
    } catch (e) {
      console.error(e);
      state.busy = false;
    }
    if (pending) requestAnimationFrame(run);
  }
  $("file").addEventListener("change", (e) => e.target.files[0] && loadFile(e.target.files[0]));
  var drop = $("drop");
  drop.addEventListener("dragover", (e) => {
    e.preventDefault();
    drop.classList.add("over");
  });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => {
    e.preventDefault();
    drop.classList.remove("over");
    const f = [...e.dataTransfer.files].find((f2) => f2.type.startsWith("image/"));
    if (f) loadFile(f);
  });
  window.addEventListener("paste", (e) => {
    const f = [...e.clipboardData?.files || []].find((f2) => f2.type.startsWith("image/"));
    if (f) loadFile(f);
  });
  $("sample").addEventListener("click", async () => {
    const blob = await (await fetch(SAMPLE_PNG)).blob();
    document.querySelector("input[name=bg][value=flat]").click();
    loadFile(blob);
  });
  async function loadFile(blob) {
    const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
    const s = Math.min(1, WORK_MAX / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
    const c = new OffscreenCanvas(w, h);
    c.getContext("2d").drawImage(bmp, 0, 0, w, h);
    state.src = toImg(c.getContext("2d").getImageData(0, 0, w, h));
    state.srcBlob = await c.convertToBlob({ type: "image/png" });
    state.cut = {};
    state.edits = /* @__PURE__ */ new Map();
    state.undo = [];
    state.editKey = "";
    $("empty").hidden = true;
    $("result").hidden = false;
    schedule("bg");
  }
  var toImg = (id) => ({ width: id.width, height: id.height, data: id.data });
  async function runBg() {
    const mode = radio("bg");
    if (!state.cut[mode]) {
      if (mode === "ai") {
        try {
          state.cut.ai = await runAi();
        } catch (e) {
          console.error(e);
          progress(null);
          $("bg-hint").textContent = "AI \uBC30\uACBD \uC9C0\uC6B0\uAE30\uAC00 \uC548 \uB3FC\uC11C \uB2E8\uC0C9 \uBC30\uACBD \uBC29\uC2DD\uC73C\uB85C \uD588\uC5B4\uC694. (" + (e.message || e) + ")";
          state.cut.ai = keepLargestBlob(removeFlatBackground(state.src, val("tol")));
        }
      } else if (mode === "flat") {
        state.cut.flat = keepLargestBlob(removeFlatBackground(state.src, val("tol")));
      } else {
        state.cut.none = state.src;
      }
    }
    state.cutout = state.cut[mode];
    drawImg($("cv-cutout"), state.cutout);
  }
  async function runAi() {
    progress(0, "AI \uC900\uBE44 \uC911\u2026");
    const blob = await aiRemoveBackground(state.srcBlob, (key, cur, total) => {
      if (key.startsWith("fetch:") && total) progress(cur / total, `\uBAA8\uB378 \uBC1B\uB294 \uC911 ${Math.round(cur / total * 100)}%`);
      else if (key.startsWith("compute")) progress(1, "\uBC30\uACBD \uC9C0\uC6B0\uB294 \uC911\u2026");
    });
    progress(1, "\uBC30\uACBD \uC9C0\uC6B0\uB294 \uC911\u2026");
    const bmp = await createImageBitmap(blob);
    const c = new OffscreenCanvas(state.src.width, state.src.height);
    c.getContext("2d").drawImage(bmp, 0, 0, state.src.width, state.src.height);
    progress(null);
    return keepLargestBlob(toImg(c.getContext("2d").getImageData(0, 0, c.width, c.height)));
  }
  function progress(ratio, text) {
    $("progress").hidden = ratio === null;
    if (ratio === null) return;
    $("progress-bar").style.width = `${Math.round(ratio * 100)}%`;
    $("progress-text").textContent = text;
  }
  function runPixel() {
    const opts = {
      height: val("height"),
      colors: val("colors"),
      saturation: val("sat"),
      contrast: val("con"),
      brightness: val("bri"),
      headScale: val("head"),
      headRatio: val("headline"),
      clean: $("clean").checked,
      preset: $("preset").value,
      detail: val("detail")
    };
    const r = pixelate(state.cutout, opts);
    if (!r) {
      state.base = null;
      return;
    }
    state.rawBase = r.img;
    state.palette = r.palette;
    state.headFrac = r.headFrac;
    const key = [radio("bg"), opts.height, opts.headScale, opts.headRatio, r.img.width].join("|");
    if (key !== state.editKey) {
      state.edits = /* @__PURE__ */ new Map();
      state.undo = [];
      state.editKey = key;
    }
    applyEdits();
    if (!state.color || !state.palette.some((c) => c.join() === state.color.join())) state.color = state.palette[state.palette.length - 1];
    renderPalette();
  }
  function applyEdits() {
    const b = cloneImg(state.rawBase);
    for (const [k, c] of state.edits) {
      const [x, y] = k.split(",").map(Number);
      if (x >= b.width || y >= b.height) continue;
      b.data.set(c, (y * b.width + x) * 4);
    }
    state.base = b;
  }
  function runAnim() {
    if (!state.base) return;
    state.frames = buildFrames(state.base, state.palette, {
      legLine: val("leg"),
      legSplit: val("split"),
      outline: $("outline").checked ? outlineColor() : null,
      faceLeft: radio("face") === "left",
      headFrac: state.headFrac,
      arms: $("arms").checked,
      back: $("back").checked
    });
    drawEditor();
    buildAnimViews();
    for (const id of ["dl-sheet", "dl-gif", "dl-base"]) $(id).disabled = false;
    $("base-size").textContent = `${state.base.width}\xD7${state.base.height}px \xB7 \uD55C \uCE78 ${state.frames.fw}\xD7${state.frames.fh}px`;
  }
  function outlineColor() {
    if ($("preset").value && state.palette.length) {
      return state.palette.reduce((a, c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 < a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11 ? c : a);
    }
    return hexToRgb($("outline-color").value);
  }
  var zoom = 8;
  function drawEditor() {
    const b = state.base, f = state.frames, cv = $("cv-base");
    zoom = Math.max(3, Math.floor(Math.min(360 / b.height, 440 / b.width)));
    const img = $("outline").checked ? addOutline(padImg(b, 1), outlineColor()) : padImg(b, 1);
    cv.width = img.width * zoom;
    cv.height = img.height * zoom;
    const ctx = cv.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(toCanvas(img), 0, 0, cv.width, cv.height);
    if (zoom >= 6) {
      ctx.strokeStyle = "rgba(0,0,0,.06)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= img.width; x++) {
        ctx.moveTo(x * zoom + 0.5, 0);
        ctx.lineTo(x * zoom + 0.5, cv.height);
      }
      for (let y = 0; y <= img.height; y++) {
        ctx.moveTo(0, y * zoom + 0.5);
        ctx.lineTo(cv.width, y * zoom + 0.5);
      }
      ctx.stroke();
    }
    const faceLeft = radio("face") === "left";
    const mx = (x) => faceLeft ? b.width - x : x;
    const legY = (f.legY + 1) * zoom;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ff8a3d";
    ctx.beginPath();
    ctx.moveTo(0, legY);
    ctx.lineTo(cv.width, legY);
    ctx.stroke();
    ctx.strokeStyle = "#36b5ff";
    ctx.beginPath();
    const sx = (mx(f.splitX) + 1) * zoom;
    ctx.moveTo(sx, legY);
    ctx.lineTo(sx, cv.height);
    ctx.stroke();
  }
  function padImg(img, p) {
    const out = makeImg(img.width + p * 2, img.height + p * 2);
    for (let y = 0; y < img.height; y++) out.data.set(img.data.subarray(y * img.width * 4, (y + 1) * img.width * 4), ((y + p) * out.width + p) * 4);
    return out;
  }
  function renderPalette() {
    const box = $("palette");
    box.innerHTML = "";
    for (const c of state.palette) {
      const b = document.createElement("button");
      b.style.background = rgbToHex(c);
      b.title = rgbToHex(c);
      if (state.color && c.join() === state.color.join()) b.classList.add("on");
      b.onclick = () => {
        state.color = c;
        setTool("pen");
        renderPalette();
      };
      box.appendChild(b);
    }
  }
  function setTool(t) {
    state.tool = t;
    document.querySelectorAll("#tools [data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === t));
  }
  document.querySelectorAll("#tools [data-tool]").forEach((b) => b.addEventListener("click", () => setTool(b.dataset.tool)));
  $("undo").addEventListener("click", () => {
    if (!state.undo.length) return;
    state.edits = state.undo.pop();
    applyEdits();
    runAnim();
  });
  $("reset-edit").addEventListener("click", () => {
    if (!state.edits.size) return;
    state.undo.push(new Map(state.edits));
    state.edits = /* @__PURE__ */ new Map();
    applyEdits();
    runAnim();
  });
  var painting = false;
  var cvBase = $("cv-base");
  cvBase.addEventListener("pointerdown", (e) => {
    if (!state.base) return;
    painting = true;
    cvBase.setPointerCapture(e.pointerId);
    if (state.tool !== "pick") state.undo.push(new Map(state.edits));
    if (state.undo.length > 50) state.undo.shift();
    paintAt(e);
  });
  cvBase.addEventListener("pointermove", (e) => painting && paintAt(e));
  cvBase.addEventListener("pointerup", () => {
    painting = false;
  });
  function paintAt(e) {
    const r = cvBase.getBoundingClientRect();
    const px = Math.floor((e.clientX - r.left) / r.width * cvBase.width / zoom) - 1;
    const py = Math.floor((e.clientY - r.top) / r.height * cvBase.height / zoom) - 1;
    const b = state.base;
    if (px < 0 || py < 0 || px >= b.width || py >= b.height) return;
    const i = (py * b.width + px) * 4;
    if (state.tool === "pick") {
      if (b.data[i + 3]) {
        state.color = [b.data[i], b.data[i + 1], b.data[i + 2]];
        renderPalette();
        setTool("pen");
      }
      painting = false;
      return;
    }
    const c = state.tool === "erase" ? [0, 0, 0, 0] : [...state.color, 255];
    const k = `${px},${py}`;
    const cur = state.edits.get(k);
    if (cur && cur.join() === c.join()) return;
    state.edits.set(k, c);
    applyEdits();
    runAnim();
  }
  var views = [];
  function buildAnimViews() {
    const box = $("anims");
    const f = state.frames;
    const z = Math.max(2, Math.floor(110 / Math.max(f.fw, f.fh)));
    if (box.childElementCount !== ANIMS.length) {
      box.innerHTML = "";
      views.length = 0;
      for (const a of ANIMS) {
        const el = document.createElement("div");
        el.className = "anim";
        const cv = document.createElement("canvas");
        const label = document.createElement("span");
        label.textContent = `${a.label} \xB7 ${a.name}`;
        el.append(cv, label);
        el.onclick = () => {
          state.anim = a.name;
          markAnim();
        };
        box.appendChild(el);
        views.push({ a, cv, el });
      }
    }
    for (const v of views) {
      v.cv.width = f.fw * z;
      v.cv.height = f.fh * z;
      v.canvases = f.anims[v.a.name].map(toCanvas);
    }
    markAnim();
    game.sprites = Object.fromEntries(ANIMS.map((a) => [a.name, f.anims[a.name].map(toCanvas)]));
  }
  function markAnim() {
    for (const v of views) v.el.classList.toggle("on", v.a.name === state.anim);
  }
  function tick(t) {
    const sp = val("speed");
    for (const v of views) {
      if (!v.canvases) continue;
      const i = Math.floor(t * sp / v.a.duration) % v.canvases.length;
      const ctx = v.cv.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, v.cv.width, v.cv.height);
      ctx.drawImage(v.canvases[i], 0, 0, v.cv.width, v.cv.height);
    }
    game.step(t);
    requestAnimationFrame(tick);
  }
  var game = {
    cv: $("cv-game"),
    x: 240,
    y: 120,
    dir: "walk_down",
    keys: /* @__PURE__ */ new Set(),
    jumpAt: -1,
    last: 0,
    sprites: null,
    step(t) {
      const ctx = this.cv.getContext("2d");
      const dt = Math.min(50, t - (this.last || t));
      this.last = t;
      drawField(ctx, this.cv.width, this.cv.height);
      if (!this.sprites) return;
      const f = state.frames, Z = Math.max(2, Math.round(110 / f.fh));
      const sp = val("speed"), k = this.keys;
      let vx = (k.has("right") ? 1 : 0) - (k.has("left") ? 1 : 0);
      let vy = (k.has("down") ? 1 : 0) - (k.has("up") ? 1 : 0);
      const moving = vx || vy;
      if (vx > 0) this.dir = "walk_right";
      else if (vx < 0) this.dir = "walk_left";
      else if (vy < 0) this.dir = "walk_up";
      else if (vy > 0) this.dir = "walk_down";
      const speed = 0.07 * sp * dt;
      this.x = Math.max(20, Math.min(this.cv.width - 20, this.x + vx * speed));
      this.y = Math.max(40, Math.min(this.cv.height - 4, this.y + vy * speed));
      let anim = moving ? this.dir : "idle", frame;
      const jumping = this.jumpAt >= 0 && t - this.jumpAt < 4 * 120 / sp;
      if (jumping) {
        anim = "jump";
        frame = Math.floor((t - this.jumpAt) * sp / 120);
      } else {
        this.jumpAt = -1;
        frame = Math.floor(t * sp / ANIMS.find((a) => a.name === anim).duration);
      }
      const list = this.sprites[anim];
      const img = list[frame % list.length];
      const footY = (f.fh - 1) * Z;
      ctx.fillStyle = "rgba(0,0,0,.18)";
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, f.fw * Z * 0.3, Z * 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.imageSmoothingEnabled = false;
      const still = !moving && !jumping && this.dir !== "walk_down" ? this.sprites[this.dir][0] : img;
      ctx.drawImage(still, Math.round(this.x - f.fw * Z / 2), Math.round(this.y - footY), f.fw * Z, f.fh * Z);
    }
  };
  var field = null;
  function drawField(ctx, w, h) {
    if (!field) {
      field = document.createElement("canvas");
      field.width = w;
      field.height = h;
      const c = field.getContext("2d");
      c.fillStyle = "#8fd16a";
      c.fillRect(0, 0, w, h);
      let s = 7;
      const r = () => (s = s * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 260; i++) {
        c.fillStyle = r() < 0.5 ? "#7cc25a" : "#a3dd7c";
        c.fillRect(r() * w | 0, r() * h | 0, 4, 2);
      }
      for (let i = 0; i < 18; i++) {
        c.fillStyle = ["#fff6a8", "#ffb3c7", "#ffffff"][i % 3];
        const x = r() * w | 0, y = r() * h | 0;
        c.fillRect(x, y, 3, 3);
      }
      c.fillStyle = "#e9c98f";
      c.fillRect(0, h - 46, w, 22);
      c.fillStyle = "#dcb87a";
      for (let x = 0; x < w; x += 16) c.fillRect(x + x / 16 % 2 * 6, h - 40, 6, 3);
    }
    ctx.drawImage(field, 0, 0);
  }
  var KEYMAP = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down" };
  function gameKeysActive() {
    return document.activeElement === game.cv || document.activeElement === document.body;
  }
  window.addEventListener("keydown", (e) => {
    if (!gameKeysActive() || !state.frames) return;
    if (KEYMAP[e.key]) {
      game.keys.add(KEYMAP[e.key]);
      e.preventDefault();
    }
    if (e.key === " ") {
      if (game.jumpAt < 0) game.jumpAt = performance.now();
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (KEYMAP[e.key]) game.keys.delete(KEYMAP[e.key]);
  });
  game.cv.addEventListener("pointerdown", () => game.cv.focus());
  document.querySelectorAll("#pad button").forEach((b) => {
    const k = b.dataset.k;
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (k === "jump") {
        if (game.jumpAt < 0) game.jumpAt = performance.now();
      } else game.keys.add(k);
    });
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, () => game.keys.delete(k));
  });
  var fileName = () => $("name").value.trim().replace(/[^\w\-가-힣]+/g, "_") || "character";
  var scale = () => +radio("scale");
  $("dl-sheet").addEventListener("click", async () => {
    const name = fileName();
    const { img, json } = buildSheet(state.frames, ANIMS, scale(), `${name}.png`);
    download(await canvasBlob(toCanvas(img)), `${name}.png`);
    setTimeout(() => download(new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }), `${name}.json`), 300);
  });
  $("dl-gif").addEventListener("click", () => {
    const a = ANIMS.find((x) => x.name === state.anim);
    const s = Math.max(scale(), 4);
    const frames = state.frames.anims[a.name].map((f) => scaleNearest(f, s));
    const gif = encodeGif(frames, a.duration / val("speed"));
    download(new Blob([gif], { type: "image/gif" }), `${fileName()}_${a.name}.gif`);
  });
  $("dl-base").addEventListener("click", async () => {
    let img = padImg(state.base, 1);
    if ($("outline").checked) img = addOutline(img, outlineColor());
    download(await canvasBlob(toCanvas(scaleNearest(img, scale()))), `${fileName()}_base.png`);
  });
  function toCanvas(img) {
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
    return c;
  }
  function drawImg(cv, img) {
    cv.width = img.width;
    cv.height = img.height;
    cv.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  }
  var canvasBlob = (c) => new Promise((res) => c.toBlob(res, "image/png"));
  function download(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
  }
  requestAnimationFrame(tick);
  window.__pixelme = { state, loadFile };
})();

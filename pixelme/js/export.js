// ─────────────────────────────────────────────
//  PixelMe · 내보내기 (스프라이트 시트 PNG + JSON, GIF)
//  JSON은 Aseprite 형식이라 Phaser(load.aseprite)·Godot·Unity 가져오기 도구에서 바로 씁니다.
// ─────────────────────────────────────────────
import { makeImg, scaleNearest } from "./pixel.js";

// result: buildFrames() 결과, anims: ANIMS 목록(순서·이름·duration), scale: 1·2·4…
export function buildSheet(result, anims, scale = 1, imageName = "character.png") {
  const { fw, fh } = result;
  const cols = Math.max(...anims.map((a) => result.anims[a.name].length));
  const rows = anims.length;
  const sheet = makeImg(fw * cols * scale, fh * rows * scale);
  const frames = [];
  const frameTags = [];
  anims.forEach((a, row) => {
    const list = result.anims[a.name];
    const from = frames.length;
    list.forEach((img, col) => {
      const big = scaleNearest(img, scale);
      blit(sheet, big, col * fw * scale, row * fh * scale);
      frames.push({
        filename: `${a.name}_${col}`,
        frame: { x: col * fw * scale, y: row * fh * scale, w: fw * scale, h: fh * scale },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: fw * scale, h: fh * scale },
        sourceSize: { w: fw * scale, h: fh * scale },
        duration: a.duration,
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
      scale: String(scale),
      frameTags,
      // 게임에서 쓰기 편하도록 덧붙인 정보 (Aseprite 형식에는 없는 칸)
      pixelme: {
        frameWidth: fw * scale,
        frameHeight: fh * scale,
        columns: cols,
        rows,
        // 발바닥 위치 (프레임 왼쪽 위 기준). 게임에서 기준점(origin)으로 쓰세요.
        footX: Math.round((fw / 2) * scale),
        footY: (fh - 1) * scale,
        animations: anims.map((a, i) => ({ name: a.name, row: i, frames: result.anims[a.name].length, frameMs: a.duration })),
      },
    },
  };
  return { img: sheet, json };
}

function blit(dst, src, ox, oy) {
  for (let y = 0; y < src.height; y++) {
    const s = y * src.width * 4, d = ((oy + y) * dst.width + ox) * 4;
    dst.data.set(src.data.subarray(s, s + src.width * 4), d);
  }
}

// ── GIF89a 인코더 (투명 배경, 무한 반복) ──
//  frames: 같은 크기 RGBA 이미지 배열, delayMs: 프레임당 시간, bg: [r,g,b] 이면 투명 대신 배경색
export function encodeGif(frames, delayMs, bg = null) {
  const w = frames[0].width, h = frames[0].height;
  const colorIndex = new Map();
  const palette = bg ? [] : [[0, 0, 0]]; // 0번 = 투명
  const keyOf = (r, g, b) => (r << 16) | (g << 8) | b;
  const indexed = frames.map((f) => {
    const out = new Uint8Array(w * h);
    for (let p = 0; p < w * h; p++) {
      let r = f.data[p * 4], g = f.data[p * 4 + 1], b = f.data[p * 4 + 2];
      if (f.data[p * 4 + 3] < 128) {
        if (!bg) { out[p] = 0; continue; }
        [r, g, b] = bg;
      }
      const k = keyOf(r, g, b);
      let i = colorIndex.get(k);
      if (i === undefined) {
        if (palette.length >= 256) i = nearestIndex(palette, r, g, b, bg ? 0 : 1);
        else { i = palette.length; palette.push([r, g, b]); colorIndex.set(k, i); }
      }
      out[p] = i;
    }
    return out;
  });
  let bits = 1;
  while ((1 << bits) < palette.length) bits++;
  const tableSize = 1 << bits;

  const bytes = [];
  const u8 = (v) => bytes.push(v & 255);
  const u16 = (v) => { u8(v); u8(v >> 8); };
  const str = (s) => { for (const ch of s) u8(ch.charCodeAt(0)); };

  str("GIF89a");
  u16(w); u16(h);
  u8(0x80 | ((bits - 1) << 4) | (bits - 1)); // 전역 색표
  u8(0); u8(0);
  for (let i = 0; i < tableSize; i++) { const c = palette[i] || [0, 0, 0]; u8(c[0]); u8(c[1]); u8(c[2]); }
  // 무한 반복
  u8(0x21); u8(0xff); u8(11); str("NETSCAPE2.0"); u8(3); u8(1); u16(0); u8(0);

  const delay = Math.max(2, Math.round(delayMs / 10));
  for (const ind of indexed) {
    u8(0x21); u8(0xf9); u8(4);
    u8(bg ? 0x04 : 0x09); // 처분 방식 2(지우기) + 투명 사용
    u16(delay); u8(0); u8(0);
    u8(0x2c); u16(0); u16(0); u16(w); u16(h); u8(0);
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
  u8(0x3b);
  return new Uint8Array(bytes);
}

function nearestIndex(pal, r, g, b, start) {
  let bi = start, bd = Infinity;
  for (let i = start; i < pal.length; i++) {
    const c = pal[i], d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2;
    if (d < bd) { bd = d; bi = i; }
  }
  return bi;
}

function lzw(indices, minCode) {
  const clear = 1 << minCode, eoi = clear + 1;
  let size = minCode + 1, next = eoi + 1;
  let dict = new Map();
  const out = [];
  let acc = 0, nbits = 0;
  const emit = (code) => {
    acc |= code << nbits; nbits += size;
    while (nbits >= 8) { out.push(acc & 255); acc >>>= 8; nbits -= 8; }
  };
  emit(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = prefix * 256 + k;
    const found = dict.get(key);
    if (found !== undefined) { prefix = found; continue; }
    emit(prefix);
    if (next === 4096) {
      emit(clear);
      dict = new Map(); size = minCode + 1; next = eoi + 1;
    } else {
      if (next >= (1 << size)) size++;
      dict.set(key, next++);
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (nbits > 0) out.push(acc & 255);
  return out;
}

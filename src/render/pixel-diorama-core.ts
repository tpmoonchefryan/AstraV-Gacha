// @ts-nocheck
/* eslint-disable */
import type { SpriteRoleDna } from "../lib/content-types";

export const PIXEL_W = 144;
export const PIXEL_H = 76;
export const GROUND_Y = 58;

export const AGE_STAGES = [
  { id: "infant", name: "婴幼儿 (0–2岁)", short: "婴幼儿", en: "Infant", desc: "圆润幼童素体 · 连体衣 · 保留发瞳与耳饰特征" },
  { id: "child",  name: "幼年 (3–10岁)",  short: "幼年",   en: "Child",  desc: "小学低年级素体 · 背带裤/日常童装 · 保留发色与头饰" },
  { id: "pre",    name: "未出道少年/少女", short: "未出道", en: "Pre-Debut", desc: "学龄常服素体 · 针织开衫/日常私服 · 未出道相簿专用" },
  { id: "adult",  name: "已出道标准体格",  short: "已出道", en: "Debuted", desc: "男女区分精像素 RPG 素体 · 完整实有衣装与可变发型" }
];

export const POSE_LIST = [
  { id: 0, code: "stand_idle",    name: "伫立直视", en: "Idle" },
  { id: 1, code: "wave_greet",    name: "挥手致意", en: "Wave" },
  { id: 2, code: "sing_mic",      name: "持麦歌唱", en: "Sing" },
  { id: 3, code: "desk_focus",    name: "案前专注", en: "Focus" },
  { id: 4, code: "sit_rest",      name: "静坐小憩", en: "Sit" },
  { id: 5, code: "stride_patrol", name: "迈步巡行", en: "Stride" },
  { id: 6, code: "hold_show",     name: "捧物展示", en: "Showcase" },
  { id: 7, code: "read_write",    name: "执卷记录", en: "Read/Write" },
  { id: 8, code: "play_inst",     name: "器乐演奏", en: "Guitar" },
  { id: 9, code: "cast_pray",     name: "祈愿咏唱", en: "Cast/Pray" }
];

// ============================================================================
// PIXEL BUFFER PRIMITIVES (144 x 76 INTEGER PIXELS + BAYER DITHER + OUTLINE)
// ============================================================================
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  const cl = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${cl(r)}${cl(g)}${cl(b)}`;
}
function mixHex(a, b, t) {
  const [r1, g1, b1] = hexToRgb(a), [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}
function shadeHex(hex, amt) {
  return mixHex(hex, amt < 0 ? "#12101a" : "#fffaf0", Math.abs(amt));
}
function hexNear(a, b, threshold = 28) {
  if (!a || !b) return true;
  const [r1, g1, b1] = hexToRgb(a), [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < threshold;
}

export class PixelSurface {
  w: number;
  h: number;
  buf: (string | null)[];
  constructor(w = PIXEL_W, h = PIXEL_H) {
    this.w = w;
    this.h = h;
    this.buf = new Array(w * h).fill(null);
  }
  px(x, y, col) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !col) return;
    this.buf[y * this.w + x] = col;
  }
  get(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.buf[y * this.w + x];
  }
  blendPx(x, y, col, alpha) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !col) return;
    const cur = this.buf[y * this.w + x];
    this.buf[y * this.w + x] = cur ? mixHex(cur, col, alpha) : col;
  }
  rect(x, y, w, h, col) {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) this.px(x + dx, y + dy, col);
  }
  blendRect(x, y, w, h, col, alpha) {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) this.blendPx(x + dx, y + dy, col, alpha);
  }
  ditherGradY(x, y, w, h, colA, colB) {
    const mid = mixHex(colA, colB, 0.5);
    for (let dy = 0; dy < h; dy++) {
      const t = h <= 1 ? 0 : dy / (h - 1);
      for (let dx = 0; dx < w; dx++) {
        const b = BAYER4[(y + dy) & 3][(x + dx) & 3] / 16;
        let c;
        if (t < 0.5) c = (t * 2 > b) ? mid : colA;
        else c = ((t - 0.5) * 2 > b) ? colB : mid;
        this.px(x + dx, y + dy, c);
      }
    }
  }
  line(x0, y0, x1, y1, col) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      this.px(x0, y0, col);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  circle(cx, cy, r, col, fill = true) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const d2 = dx * dx + dy * dy;
        if (fill ? d2 <= r * r + 1 : Math.abs(Math.sqrt(d2) - r) < 0.65) {
          this.px(cx + dx, cy + dy, col);
        }
      }
    }
  }
  /** Composite another transparent sprite layer onto this surface with automatic 1px hue-shifted outline! */
  blitWithOutline(spriteSurf, ox, oy, outlineCol) {
    const sw = spriteSurf.w, sh = spriteSurf.h;
    // Pass 1: 4-neighbor 1px hue-shifted dark outline
    if (outlineCol) {
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          if (spriteSurf.get(x, y)) continue;
          const adj = spriteSurf.get(x - 1, y) || spriteSurf.get(x + 1, y) || spriteSurf.get(x, y - 1) || spriteSurf.get(x, y + 1);
          if (adj) this.px(ox + x, oy + y, outlineCol);
        }
      }
    }
    // Pass 2: crisp sprite interior pixels
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const c = spriteSurf.get(x, y);
        if (c) this.px(ox + x, oy + y, c);
      }
    }
  }
  drawToCanvas(canvas) {
    if (canvas.width !== this.w) canvas.width = this.w;
    if (canvas.height !== this.h) canvas.height = this.h;
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(this.w, this.h);
    const d = img.data;
    const palette = new Map();
    for (let i = 0; i < this.buf.length; i++) {
      const hex = this.buf[i];
      if (!hex) continue;
      let rgb = palette.get(hex);
      if (!rgb) {
        rgb = hexToRgb(hex);
        palette.set(hex, rgb);
      }
      const [r, g, b] = rgb;
      const o = i * 4;
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  toSVG(className = "w-full h-full block") {
    let rects = "";
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const c = this.buf[y * this.w + x];
        if (!c) { x++; continue; }
        let len = 1;
        while (x + len < this.w && this.buf[y * this.w + x + len] === c) len++;
        rects += `<rect x="${x}" y="${y}" width="${len}" height="1" fill="${c}"/>`;
        x += len;
      }
    }
    return `<svg viewBox="0 0 ${this.w} ${this.h}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" class="${className}">${rects}</svg>`;
  }
}

// ============================================================================
// ALL 48 MICRO-DIORAMA SCENES (SCALED TO CRISP 144 x 76 WITH FINE ARCHITECTURAL DETAIL)
// ============================================================================
export const SCENE_META = [
  { id: 1, code: "nursery", name: "暖阳婴儿房", pool: "universal", sky: ["#fcefd9", "#f5dec0"], gnd: "#e2cda9" },
  { id: 2, code: "home", name: "午后卧室", pool: "universal", sky: ["#d8e6f2", "#f3e9dc"], gnd: "#bfa482" },
  { id: 3, code: "park", name: "街角小公园", pool: "universal", sky: ["#8ec5e8", "#dff0d8"], gnd: "#c9bc9c" },
  { id: 4, code: "courtyard", name: "学园中庭", pool: "universal", sky: ["#66a2b9", "#ebdbac"], gnd: "#d7c9a3" },
  { id: 5, code: "classroom", name: "放课后教室", pool: "universal", sky: ["#f2b885", "#f7dfc2"], gnd: "#c49a6c" },
  { id: 6, code: "rooftop", name: "夕照天台", pool: "universal", sky: ["#4d5686", "#f1b491"], gnd: "#9da39e" },
  { id: 7, code: "library", name: "静谧图书室", pool: "universal", sky: ["#648b94", "#d0cd99"], gnd: "#8f6f52" },
  { id: 8, code: "music_room", name: "器乐练习室", pool: "universal", sky: ["#d6dde6", "#ede4d3"], gnd: "#b88d65" },
  { id: 9, code: "art_room", name: "画室窗畔", pool: "universal", sky: ["#a8cde0", "#f4ecd8"], gnd: "#c2ad90" },
  { id: 10, code: "street", name: "暮色商店街", pool: "universal", sky: ["#3b4c7a", "#e89f71"], gnd: "#7a7d85" },
  { id: 11, code: "train", name: "临海站台", pool: "universal", sky: ["#7fb5d9", "#e6eef2"], gnd: "#b5bcc2" },
  { id: 12, code: "cafe", name: "街角咖啡馆", pool: "universal", sky: ["#5c4338", "#d9be9b"], gnd: "#8c6548" },
  { id: 13, code: "kitchen_cafe", name: "暖光料理台", pool: "universal", sky: ["#f5ead6", "#e8d2b5"], gnd: "#d1bfa7" },
  { id: 14, code: "stream_room", name: "个人直播间", pool: "universal", sky: ["#1e243b", "#39486b"], gnd: "#2c3247" },
  { id: 15, code: "studio", name: "隔音录音棚", pool: "universal", sky: ["#2a3659", "#80a5ac"], gnd: "#464d5c" },
  { id: 16, code: "mocap_studio", name: "动捕摄影棚", pool: "universal", sky: ["#1b222c", "#32404f"], gnd: "#3c4856" },
  { id: 17, code: "stage", name: "星耀主舞台", pool: "universal", sky: ["#171530", "#4a2b63"], gnd: "#2d2442" },
  { id: 18, code: "backstage", name: "后台化妆间", pool: "universal", sky: ["#3c3347", "#73627a"], gnd: "#635566" },
  { id: 19, code: "collab_lounge", name: "联动茶话室", pool: "universal", sky: ["#f0e4d4", "#dec7ad"], gnd: "#a68567" },
  { id: 20, code: "radio_booth", name: "深夜电台室", pool: "universal", sky: ["#192136", "#2f435e"], gnd: "#3a3f52" },
  { id: 21, code: "asmr_room", name: "静夜助眠房", pool: "universal", sky: ["#161829", "#2b2e4a"], gnd: "#38354a" },
  { id: 22, code: "variety_set", name: "综艺演播厅", pool: "universal", sky: ["#244d61", "#5ab1bb"], gnd: "#d9d4c7" },
  { id: 23, code: "beach", name: "晴澜海滨", pool: "universal", sky: ["#5eb5e0", "#b8e6f5"], gnd: "#ebd8ad" },
  { id: 24, code: "sunset_hill", name: "晚霞坡道", pool: "universal", sky: ["#614375", "#f29f6d"], gnd: "#9c8b7e" },
  { id: 25, code: "esports", name: "电竞训练室", pool: "special", sky: ["#111926", "#1f3a52"], gnd: "#26303d" },
  { id: 26, code: "arcade", name: "霓虹街机厅", pool: "special", sky: ["#1c1233", "#4c2266"], gnd: "#2e2540" },
  { id: 27, code: "mahjong_parlor", name: "神域雀庄", pool: "special", sky: ["#263829", "#3f5c43"], gnd: "#6e553b" },
  { id: 28, code: "go_salon", name: "幽篁棋室", pool: "special", sky: ["#7d8c75", "#cfd6c1"], gnd: "#b8a67e" },
  { id: 29, code: "forest_bistro", name: "森林餐馆", pool: "special", sky: ["#24423b", "#5c8c72"], gnd: "#c9b37e" },
  { id: 30, code: "bar_lounge", name: "微醺夜吧台", pool: "special", sky: ["#1f171e", "#4a2c35"], gnd: "#4f362c" },
  { id: 31, code: "shrine", name: "朱鸟居神社", pool: "special", sky: ["#79a8c9", "#e8d5b7"], gnd: "#bfb8a8" },
  { id: 32, code: "bamboo_yard", name: "竹影庭院", pool: "special", sky: ["#4a7062", "#9ec2a8"], gnd: "#a89f85" },
  { id: 33, code: "dojo", name: "正气剑道场", pool: "special", sky: ["#9da8ad", "#ded6c3"], gnd: "#b88e5a" },
  { id: 34, code: "demon_castle", name: "魔界绯月堡", pool: "special", sky: ["#240f26", "#5e1d3b"], gnd: "#382a3b" },
  { id: 35, code: "underworld", name: "冥河彼岸庭", pool: "special", sky: ["#12182b", "#3d2647"], gnd: "#2c2436" },
  { id: 36, code: "royal_hall", name: "王立礼宾厅", pool: "special", sky: ["#3a4e7a", "#d9c596"], gnd: "#dfd5c5" },
  { id: 37, code: "alchemy_lab", name: "秘术炼金工房", pool: "special", sky: ["#25223d", "#524673"], gnd: "#59483b" },
  { id: 38, code: "elf_woods", name: "精灵荧光林", pool: "special", sky: ["#1b3b36", "#4f8f76"], gnd: "#567553" },
  { id: 39, code: "atlantis", name: "深海遗迹宫", pool: "special", sky: ["#0d3559", "#257aa6"], gnd: "#7ab0bd" },
  { id: 40, code: "pirate_deck", name: "乘风海盗船", pool: "special", sky: ["#2e6b9e", "#ebba82"], gnd: "#875f3d" },
  { id: 41, code: "nurse_clinic", name: "暖白保健室", pool: "special", sky: ["#cbe3e8", "#f2f7f7"], gnd: "#dce6e6" },
  { id: 42, code: "lab_clinic", name: "未来研究所", pool: "special", sky: ["#192e3d", "#3f7a8c"], gnd: "#8ca3ad" },
  { id: 43, code: "detective_office", name: "古典侦探社", pool: "special", sky: ["#382b24", "#785c49"], gnd: "#664935" },
  { id: 44, code: "cyber", name: "虚拟数据中枢", pool: "special", sky: ["#0a1426", "#123f5c"], gnd: "#182c42" },
  { id: 45, code: "space", name: "星环观测站", pool: "special", sky: ["#090c1c", "#222b59"], gnd: "#464f6b" },
  { id: 46, code: "arena", name: "热血竞技擂台", pool: "special", sky: ["#2b161c", "#6e2b35"], gnd: "#cfc7bc" },
  { id: 47, code: "gym", name: "元气健身房", pool: "special", sky: ["#7fa6b8", "#dce6eb"], gnd: "#5c6670" },
  { id: 48, code: "camp_woods", name: "星夜露营地", pool: "special", sky: ["#162238", "#354f6b"], gnd: "#546347" }
];

// Scale helper mapping canonical 84x44 layout coordinates cleanly onto 144x76 HD pixel canvas
function createScaledPainter(s) {
  const sx = x => Math.round(x * PIXEL_W / 84);
  const sy = y => Math.round(y * PIXEL_H / 44);
  const sw = w => Math.max(1, Math.round(w * PIXEL_W / 84));
  const sh = h => Math.max(1, Math.round(h * PIXEL_H / 44));
  return {
    px: (x, y, c) => s.rect(sx(x), sy(y), 2, 2, c),
    px1: (x, y, c) => s.px(sx(x), sy(y), c),
    blendPx: (x, y, c, a) => s.blendRect(sx(x), sy(y), 2, 2, c, a),
    rect: (x, y, w, h, c) => s.rect(sx(x), sy(y), sw(w), sh(h), c),
    blendRect: (x, y, w, h, c, a) => s.blendRect(sx(x), sy(y), sw(w), sh(h), c, a),
    ditherGradY: (x, y, w, h, a, b) => s.ditherGradY(sx(x), sy(y), sw(w), sh(h), a, b),
    line: (x0, y0, x1, y1, c) => s.line(sx(x0), sy(y0), sx(x1), sy(y1), c),
    circle: (cx, cy, r, c, f = true) => s.circle(sx(cx), sy(cy), Math.max(1, Math.round(r * PIXEL_W / 84)), c, f),
    raw: s
  };
}

function drawFloorPlanksHD(s, base, dark, y0 = GROUND_Y) {
  s.rect(0, y0, PIXEL_W, PIXEL_H - y0, base);
  s.rect(0, y0, PIXEL_W, 1, dark);
  s.rect(0, y0 + 1, PIXEL_W, 1, shadeHex(base, 0.12));
  for (let y = y0 + 5; y < PIXEL_H; y += 5) s.rect(0, y, PIXEL_W, 1, shadeHex(base, -0.15));
  for (let x = 12; x < PIXEL_W; x += 22) {
    s.rect(x, y0 + 1, 1, 4, dark);
    s.rect(x + 11, y0 + 6, 1, 4, dark);
    s.rect(x + 5, y0 + 11, 1, 4, dark);
  }
}

function drawCheckerFloorHD(s, c1, c2, y0 = GROUND_Y) {
  for (let y = y0; y < PIXEL_H; y++) {
    for (let x = 0; x < PIXEL_W; x++) {
      const alt = ((Math.floor(x / 8) + Math.floor((y - y0) / 5)) % 2) === 0;
      s.px(x, y, alt ? c1 : c2);
    }
  }
  s.rect(0, y0, PIXEL_W, 1, shadeHex(c2, -0.26));
}

function drawWindowHD(p, x, y, w, h, frameCol, glassA, glassB) {
  const s = p.raw;
  const rx = Math.round(x * PIXEL_W / 84), ry = Math.round(y * PIXEL_H / 44);
  const rw = Math.round(w * PIXEL_W / 84), rh = Math.round(h * PIXEL_H / 44);
  s.rect(rx, ry, rw, rh, frameCol);
  s.ditherGradY(rx + 2, ry + 2, rw - 4, rh - 4, glassA, glassB);
  // Diagonal glass shine
  s.blendRect(rx + 4, ry + 3, 2, rh - 6, "#ffffff", 0.25);
  s.rect(rx + Math.floor(rw / 2), ry, 2, rh, frameCol);
  s.rect(rx, ry + Math.floor(rh / 2), rw, 2, frameCol);
  s.rect(rx - 2, ry + rh, rw + 4, 2, shadeHex(frameCol, -0.2));
}

function drawTreeHD(p, cx, baseY, r, trunkCol, leafDark, leafMid, leafHi) {
  p.rect(cx - 1.5, baseY - 10, 3, 10, trunkCol);
  p.circle(cx, baseY - 13, r, leafDark);
  p.circle(cx - 1, baseY - 14, Math.max(2, r - 1), leafMid);
  p.circle(cx - 2, baseY - 15, Math.max(1, r - 2.5), leafHi);
}

function drawStarsHD(s, pts, col = "#fff8dc") {
  for (const [x, y, big] of pts) {
    const rx = Math.round(x * PIXEL_W / 84), ry = Math.round(y * PIXEL_H / 44);
    s.px(rx, ry, col);
    if (big) {
      s.blendPx(rx - 1, ry, col, 0.55); s.blendPx(rx + 1, ry, col, 0.55);
      s.blendPx(rx, ry - 1, col, 0.55); s.blendPx(rx, ry + 1, col, 0.55);
    }
  }
}

export function renderScenePixels(s, sceneCode) {
  const meta = SCENE_META.find(m => m.code === sceneCode) || SCENE_META[28];
  const [skyA, skyB] = meta.sky;
  const gnd = meta.gnd;
  const gndDark = shadeHex(gnd, -0.24);
  const p = createScaledPainter(s);

  // Full 144x76 Bayer-dithered sky + wood/stone floor
  s.ditherGradY(0, 0, PIXEL_W, GROUND_Y, skyA, skyB);
  drawFloorPlanksHD(s, gnd, gndDark);

  switch (meta.code) {
    case "nursery": {
      for (let x = 4; x < PIXEL_W; x += 10) s.blendRect(x, 0, 3, 44, "#ffffff", 0.25);
      p.rect(0, 26, 84, 8, "#ebd7ba"); p.rect(0, 26, 84, 1, "#d1b792");
      p.rect(4, 17, 22, 17, "#b58557"); p.rect(5, 19, 20, 11, "#fff8eb");
      for (let x = 6; x <= 23; x += 3) p.rect(x, 19, 1, 11, "#c99a6b");
      p.rect(5, 27, 20, 4, "#f0b9c8");
      p.line(15, 0, 15, 8, "#c29963"); p.rect(10, 8, 11, 1, "#c29963");
      p.line(11, 9, 11, 12, "#d4b079"); p.px(11, 13, "#f7d45e");
      p.line(19, 9, 19, 13, "#d4b079"); p.rect(18, 13, 2, 2, "#8dc4eb");
      drawWindowHD(p, 58, 6, 18, 16, "#b88a5e", "#a8dcf5", "#fff4d6");
      p.blendRect(54, 22, 18, 12, "#fff7d6", 0.28);
      drawCheckerFloorHD(s, "#f0dfc2", "#e4cfb0");
      break;
    }
    case "home": {
      p.rect(0, 25, 84, 9, "#d9c5aa"); p.rect(0, 25, 84, 1, "#bfa482");
      p.rect(5, 8, 18, 26, "#7d593e"); p.rect(6, 9, 16, 24, "#543b29");
      const bookCols = ["#c9535b", "#5c8eb5", "#76a874", "#e0b65c", "#9c70b5"];
      for (let row = 0; row < 3; row++) {
        const y = 10 + row * 7;
        p.rect(6, y + 5, 16, 1, "#8c6648");
        for (let bx = 7; bx < 21; bx += 2) p.rect(bx, y + (bx % 2), 1.5, 5 - (bx % 2), bookCols[(bx + row) % 5]);
      }
      drawWindowHD(p, 56, 6, 20, 17, "#8c6648", "#8bc4e8", "#f7ecd2");
      p.blendRect(44, 23, 24, 11, "#fff4cf", 0.22);
      p.rect(60, 25, 18, 9, "#966d4b"); p.rect(66, 18, 6, 4, "#f7d472"); p.rect(68, 22, 2, 3, "#543b29");
      break;
    }
    case "park": {
      p.rect(12, 5, 14, 4, "#ffffff"); p.rect(15, 3, 8, 2, "#ffffff"); p.rect(58, 7, 12, 3, "#ffffff");
      p.rect(0, 26, 84, 8, "#72a868"); p.rect(0, 28, 84, 6, "#5c9154");
      drawTreeHD(p, 12, 31, 7, "#6b4a33", "#3d6b3f", "#568c54", "#7db572");
      drawTreeHD(p, 72, 32, 8, "#6b4a33", "#38633b", "#4e824d", "#74ad6b");
      p.rect(24, 15, 16, 1, "#5c6670"); p.line(25, 16, 22, 32, "#5c6670"); p.line(39, 16, 42, 32, "#5c6670");
      p.line(29, 16, 29, 27, "#8b949e"); p.line(35, 16, 35, 27, "#8b949e"); p.rect(28, 27, 8, 2, "#c28751");
      p.rect(51, 25, 15, 3, "#9c6b43"); p.rect(51, 29, 15, 2, "#b57e50"); p.rect(52, 31, 2, 3, "#474d54"); p.rect(63, 31, 2, 3, "#474d54");
      for (const [x, y] of [[18,30],[22,32],[46,31],[68,30]]) p.px(x, y, "#fce868");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#cfc3a6");
      for (let x = 5; x < PIXEL_W; x += 7) s.px(x, GROUND_Y + 3 + (x % 9), "#b0a284");
      break;
    }
    case "courtyard": {
      p.rect(10, 12, 64, 22, "#ebe3d0"); p.rect(8, 8, 68, 5, "#9c4e46"); p.rect(12, 6, 60, 2, "#b55d53");
      for (let wx = 15; wx <= 63; wx += 12) drawWindowHD(p, wx, 15, 8, 9, "#6b594b", "#8cc0d9", "#d9eef5");
      p.circle(42, 10, 2, "#fff8e8"); p.px1(42, 10, "#242424");
      p.rect(0, 28, 28, 6, "#467a52"); p.rect(56, 28, 28, 6, "#467a52");
      for (const x of [6, 14, 22, 62, 70, 78]) p.px(x, 31, "#f28da8");
      drawCheckerFloorHD(s, "#dfd4b4", "#cfc2a0");
      break;
    }
    case "classroom": {
      p.rect(0, 27, 84, 7, "#cfa578");
      p.rect(6, 7, 36, 17, "#7d5336"); p.rect(8, 9, 32, 13, "#2a5242");
      p.rect(11, 12, 12, 1, "#dce8e2"); p.rect(11, 15, 18, 1, "#dce8e2"); p.rect(11, 18, 9, 1, "#f2d68a");
      drawWindowHD(p, 50, 5, 14, 18, "#8c6142", "#f5b87a", "#fce6bc");
      drawWindowHD(p, 66, 5, 14, 18, "#8c6142", "#f5b87a", "#fce6bc");
      p.rect(49, 4, 4, 19, "#faf6ee"); p.rect(53, 8, 2, 12, "#f0e8da");
      p.rect(77, 4, 4, 19, "#faf6ee"); p.rect(75, 10, 2, 10, "#f0e8da");
      p.blendRect(40, 20, 32, 14, "#ffd99c", 0.24);
      for (const dx of [10, 56]) { p.rect(dx, 26, 14, 2, "#a37449"); p.rect(dx + 1, 28, 1, 6, "#5c5c63"); p.rect(dx + 12, 28, 1, 6, "#5c5c63"); }
      break;
    }
    case "rooftop": {
      const blds = [[2,18,8],[11,14,10],[22,20,7],[30,16,11],[43,19,9],[53,12,10],[64,17,8],[73,15,10]];
      for (const [bx, by, bw] of blds) {
        p.rect(bx, by, bw, 34 - by, "#3d3f5c");
        for (let wy = by + 2; wy < 28; wy += 3) for (let wx = bx + 2; wx < bx + bw - 2; wx += 3) p.px1(wx, wy, "#f7d488");
      }
      p.rect(8, 7, 10, 8, "#52586b"); p.rect(7, 6, 12, 2, "#6a7187"); p.line(10, 15, 8, 24, "#3e4252"); p.line(16, 15, 18, 24, "#3e4252");
      p.rect(0, 28, 84, 6, "#7e8582"); p.rect(0, 28, 84, 1, "#aeb5b0"); p.rect(0, 11, 84, 1, "#c9cfcc");
      for (let x = 0; x < PIXEL_W; x += 3) for (let y = 20; y < 48; y += 3) if (((x + y) % 6) === 0) s.blendPx(x, y, "#dfe6e2", 0.52);
      for (let x = 14; x < 84; x += 28) p.rect(x, 11, 2, 18, "#6f7573");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#9da39e"); s.rect(0, GROUND_Y, PIXEL_W, 1, "#6f7573");
      break;
    }
    case "library": {
      s.rect(0, 0, PIXEL_W, GROUND_Y, "#473325");
      const cols = ["#a84048", "#3f6e8f", "#5e8759", "#c99b42", "#7c5896", "#c26c44"];
      for (let shelf = 0; shelf < 4; shelf++) {
        const y = 3 + shelf * 7;
        p.rect(2, y + 5, 80, 2, "#75543b");
        for (let x = 4; x < 80; x += 3) {
          if (x > 30 && x < 54 && shelf < 2) continue;
          p.rect(x, y + (x % 2), 2, 5 - (x % 2), cols[(x + shelf) % cols.length]);
        }
      }
      drawWindowHD(p, 33, 3, 18, 16, "#75543b", "#648b94", "#d0cd99");
      p.rect(56, 25, 22, 9, "#694831"); p.rect(64, 20, 6, 3, "#2b8c5e"); p.rect(66, 23, 2, 2, "#d4b059");
      p.blendRect(58, 23, 18, 5, "#fce8a4", 0.22);
      break;
    }
    case "music_room": {
      for (let x = 0; x < 84; x += 4) p.rect(x, 0, 2, 26, "#c9baa0");
      p.rect(0, 26, 84, 8, "#a68560");
      p.rect(6, 13, 24, 21, "#262124"); p.rect(7, 14, 22, 9, "#383036"); p.rect(8, 23, 20, 3, "#faf8f2");
      for (let kx = 9; kx < 27; kx += 3) p.rect(kx, 23, 1, 2, "#1c191c");
      p.rect(14, 16, 8, 5, "#fffef8"); p.rect(15, 18, 6, 1, "#555");
      p.rect(62, 17, 10, 6, "#2c2e33"); p.rect(63, 18, 8, 4, "#fffef8"); p.rect(66, 23, 2, 11, "#2c2e33");
      break;
    }
    case "art_room": {
      drawWindowHD(p, 8, 4, 24, 20, "#9c8263", "#8ec5e6", "#f4ecd8");
      p.blendRect(10, 24, 26, 10, "#fff8e0", 0.22);
      p.line(62, 10, 56, 34, "#8c613e"); p.line(66, 10, 72, 34, "#8c613e");
      p.rect(56, 12, 16, 14, "#faf6eb"); p.rect(57, 13, 14, 12, "#8dc4db");
      p.rect(57, 20, 14, 5, "#6aa876"); p.circle(61, 16, 2, "#f7d46e");
      p.rect(54, 26, 20, 2, "#8c613e");
      p.rect(10, 25, 10, 9, "#a38d72"); p.rect(12, 20, 5, 5, "#eceae4");
      break;
    }
    case "street": {
      p.rect(4, 10, 32, 24, "#e8e3d8"); p.rect(4, 10, 32, 5, "#2b8a78"); p.rect(4, 13, 32, 2, "#e87e4d");
      p.rect(8, 17, 24, 13, "#fff6db"); p.rect(14, 18, 12, 12, "#bfe3ed");
      p.rect(62, 14, 14, 20, "#cf4646"); p.rect(64, 16, 10, 10, "#eef7fa");
      for (let vx = 65; vx < 73; vx += 2) { p.px1(vx, 18, "#4ba3d9"); p.px1(vx, 22, "#f0c859"); }
      p.rect(65, 29, 8, 3, "#2b2c33");
      p.rect(50, 2, 2, 32, "#383a47"); p.rect(45, 5, 12, 1, "#383a47");
      p.line(0, 7, 50, 5, "#2b2d38"); p.line(52, 5, 83, 8, "#2b2d38");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#5e616b");
      for (let x = 6; x < PIXEL_W; x += 22) s.rect(x, GROUND_Y + 9, 11, 2, "#e8e4d8");
      break;
    }
    case "train": {
      p.rect(0, 22, 84, 12, "#4689b8");
      for (let x = 4; x < 84; x += 9) p.rect(x, 24 + (x % 3) * 2, 4, 1, "#d4f0ff");
      p.rect(0, 4, 84, 4, "#4b5563"); p.rect(0, 8, 84, 1, "#2f3640");
      p.rect(12, 8, 3, 26, "#697380"); p.rect(68, 8, 3, 26, "#697380");
      p.rect(28, 10, 28, 8, "#f5f7fa"); p.rect(28, 14, 28, 2, "#2b8a78");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#b5bcc2"); s.rect(0, GROUND_Y + 3, PIXEL_W, 3, "#e8c443");
      break;
    }
    case "cafe": {
      s.rect(0, 0, PIXEL_W, GROUND_Y, "#594034"); p.rect(0, 22, 84, 12, "#785440");
      for (const lx of [18, 42, 66]) {
        p.line(lx, 0, lx, 8, "#2b201c"); p.rect(lx - 2, 8, 5, 2, "#c99a52"); p.rect(lx - 1, 10, 3, 2, "#ffebb0");
        p.blendRect(lx - 5, 11, 11, 7, "#ffdf91", 0.2);
      }
      p.rect(6, 12, 18, 13, "#262b28"); p.rect(8, 14, 12, 1, "#f2e6cf"); p.rect(8, 17, 10, 1, "#f2c97d"); p.rect(8, 20, 13, 1, "#f2e6cf");
      p.rect(52, 23, 28, 11, "#4a3023"); p.rect(51, 22, 30, 2, "#b58559");
      p.rect(58, 17, 6, 5, "#c97a46"); p.rect(68, 19, 4, 3, "#fff8eb");
      drawCheckerFloorHD(s, "#b89674", "#7d5940");
      break;
    }
    case "kitchen_cafe": {
      for (let y = 0; y < 40; y += 6) { s.rect(0, y, PIXEL_W, 5, "#f7f3eb"); s.rect(0, y + 5, PIXEL_W, 1, "#dfd6c7"); }
      p.rect(8, 6, 30, 1, "#5c4c40");
      for (const px of [13, 22, 31]) { p.line(px, 7, px, 11, "#7d6856"); p.circle(px, 14, 3, "#cc7a43"); p.px(px - 1, 13, "#f7c288"); }
      p.rect(56, 16, 22, 18, "#8c7a6b"); p.rect(59, 20, 16, 10, "#2e241f");
      p.rect(61, 22, 12, 6, "#f5a742"); p.rect(63, 24, 8, 3, "#ffe49e");
      drawCheckerFloorHD(s, "#e6d8c3", "#cfc0a8");
      break;
    }
    case "stream_room": {
      for (let y = 3; y < 24; y += 5) for (let x = 4; x < 80; x += 6) p.rect(x, y, 4, 3, "#27304d");
      for (let x = 0; x < PIXEL_W; x++) s.rect(x, 3, 1, 2, x < 48 ? "#e85d96" : x < 96 ? "#7c6ee6" : "#49c9d9");
      p.rect(8, 26, 68, 8, "#1e2230"); p.rect(8, 25, 68, 2, "#353c52");
      p.rect(12, 13, 20, 12, "#141824"); p.rect(13, 14, 18, 10, "#24476e"); p.rect(15, 16, 8, 5, "#5ce0c8");
      p.rect(52, 13, 18, 12, "#141824"); p.rect(53, 14, 16, 10, "#1d2236");
      for (let cy = 15; cy < 23; cy += 2) p.rect(55, cy, 8 + (cy % 5), 1, cy % 4 === 1 ? "#f28da8" : "#8dd9f2");
      p.circle(36, 14, 4, "#f0f9ff", false);
      break;
    }
    case "studio": {
      for (let x = 4; x < 28; x += 3) p.rect(x, 4, 2, 28, (x % 6 === 0) ? "#6e5642" : "#523f30");
      p.rect(34, 6, 42, 16, "#1f2430"); p.rect(36, 8, 38, 12, "#34495e");
      for (let mx = 39; mx < 70; mx += 4) p.px(mx, 17, mx % 8 === 0 ? "#5ce08b" : "#f2c84b");
      p.rect(24, 16, 1, 18, "#8c96a3"); p.rect(22, 12, 5, 6, "#c7cfd9"); p.rect(23, 13, 3, 4, "#2c313b");
      break;
    }
    case "mocap_studio": {
      p.rect(0, 4, 84, 2, "#465261");
      for (const cx of [12, 30, 54, 72]) { p.rect(cx, 6, 3, 3, "#1a1f26"); p.px1(cx + 1, 7, "#ff3b52"); }
      p.rect(14, 10, 56, 24, "#2d8c5a"); p.rect(14, 10, 56, 1, "#4cb87d");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#313b47");
      for (const fx of [28, 72, 114]) { s.rect(fx - 4, GROUND_Y + 7, 9, 1, "#f2d65e"); s.rect(fx, GROUND_Y + 3, 1, 9, "#f2d65e"); }
      break;
    }
    case "stage": {
      drawStarsHD(s, [[10,6,true],[24,11,false],[42,5,true],[60,10,false],[74,7,true],[18,19,false],[66,18,false]], "#f7e39c");
      for (let y = 0; y < GROUND_Y; y++) {
        s.blendRect(Math.floor(24 + y * 0.55), y, 10, 1, "#62d9f7", 0.22);
        s.blendRect(Math.floor(110 - y * 0.55), y, 10, 1, "#f26da8", 0.22);
      }
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#261e38"); s.rect(0, GROUND_Y, PIXEL_W, 2, "#9a7ee0");
      const glowCols = ["#ff6b9c", "#5ce6d8", "#ffe270", "#a67eff"];
      for (let x = 5; x < PIXEL_W; x += 8) s.rect(x, PIXEL_H - 5 + (x % 2), 3, 3, glowCols[x % 4]);
      break;
    }
    case "backstage": {
      p.rect(8, 6, 30, 18, "#2c2433"); p.rect(11, 9, 24, 12, "#9cb2c7");
      for (let bx = 9; bx <= 36; bx += 4) { p.px(bx, 7, "#fff4b8"); p.px(bx, 22, "#fff4b8"); }
      for (let by = 11; by <= 19; by += 4) { p.px(9, by, "#fff4b8"); p.px(36, by, "#fff4b8"); }
      p.rect(6, 24, 34, 10, "#52435c");
      p.rect(54, 10, 22, 1, "#c7cbd1"); p.rect(54, 10, 1, 24, "#c7cbd1"); p.rect(75, 10, 1, 24, "#c7cbd1");
      p.rect(58, 12, 5, 13, "#d95b7a"); p.rect(65, 12, 6, 14, "#5cb5d9");
      break;
    }
    case "collab_lounge": {
      const flags = ["#e86b7a", "#f2c85b", "#5cb89e", "#6a9ee6"];
      for (let i = 0; i < 10; i++) p.rect(4 + i * 8, 4 + (i % 2), 5, 3, flags[i % 4]);
      p.rect(12, 18, 60, 14, "#b86b5e"); p.rect(14, 24, 56, 8, "#d48577");
      p.rect(10, 21, 5, 12, "#965247"); p.rect(69, 21, 5, 12, "#965247");
      p.rect(26, 30, 32, 4, "#6e4b36"); p.rect(36, 28, 10, 2, "#f5d76e");
      break;
    }
    case "radio_booth": {
      p.rect(8, 5, 22, 7, "#26161c"); p.rect(10, 7, 18, 3, "#e83c4b");
      p.rect(38, 4, 40, 20, "#121829");
      for (const [bx, h] of [[41,14],[48,18],[56,12],[63,16],[70,13]]) {
        p.rect(bx, 24 - h, 6, h, "#232c45"); p.px(bx + 2, 24 - h + 3, "#f7d478"); p.px(bx + 4, 24 - h + 7, "#8dd9f2");
      }
      p.rect(6, 26, 72, 8, "#262b3b");
      for (let fx = 12; fx < 70; fx += 5) { p.rect(fx, 28, 1, 4, "#8a94a8"); p.px(fx, 29 + (fx % 3), "#5ce0b8"); }
      break;
    }
    case "asmr_room": {
      drawStarsHD(s, [[12,6,true],[26,9,false],[42,4,true],[58,8,false],[72,5,true],[18,15,false],[64,14,true]], "#c9b8f7");
      p.rect(20, 24, 2, 10, "#4e4b63"); p.circle(21, 21, 3, "#d6c8c2");
      p.rect(64, 26, 6, 8, "#f0e4d2"); p.rect(66, 22, 2, 4, "#ffcf66"); p.blendRect(61, 19, 12, 10, "#ffcf66", 0.22);
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#38354a"); s.rect(18, GROUND_Y + 4, 108, 10, "#57486e");
      break;
    }
    case "variety_set": {
      s.rect(0, 0, PIXEL_W, GROUND_Y, "#244d61");
      p.rect(6, 6, 18, 18, "#f2b84b"); p.rect(60, 6, 18, 18, "#e8647c");
      p.rect(28, 4, 28, 14, "#1e2633"); p.rect(32, 8, 8, 6, "#5ce0d0"); p.rect(44, 8, 8, 6, "#ffda66");
      for (const bx of [16, 64]) { p.rect(bx, 22, 8, 12, "#f2efe9"); p.rect(bx + 2, 20, 4, 2, "#e83c4b"); }
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#e6e2d8"); s.rect(0, GROUND_Y, PIXEL_W, 2, "#5ab1bb");
      break;
    }
    case "beach": {
      p.rect(0, 20, 84, 14, "#2f8fc4"); p.rect(0, 30, 84, 4, "#7cd2ed");
      for (let x = 2; x < 84; x += 8) p.rect(x, 32 + (x % 2), 5, 1, "#ffffff");
      p.rect(68, 10, 5, 12, "#ffffff"); p.rect(68, 13, 5, 2, "#d94343"); p.rect(68, 17, 5, 2, "#d94343"); p.rect(69, 8, 3, 2, "#fce678");
      p.line(18, 14, 18, 35, "#7d5b3e");
      for (let dx = -9; dx <= 9; dx++) p.rect(18 + dx, 14 + Math.floor(Math.abs(dx) / 3), 1, 3, (Math.floor((dx + 9) / 3) % 2) ? "#ffffff" : "#e85468");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#ebd8ad"); s.rect(0, GROUND_Y, PIXEL_W, 2, "#ffffff");
      break;
    }
    case "sunset_hill": {
      p.circle(64, 16, 6, "#ffd485");
      for (const [bx, by] of [[20,9],[26,12],[33,8]]) { p.px1(bx - 1, by, "#3d284a"); p.px1(bx, by + 1, "#3d284a"); p.px1(bx + 1, by, "#3d284a"); }
      for (let x = 0; x < 84; x++) {
        const ry = 22 + Math.floor(x / 10);
        p.rect(x, ry, 1, 34 - ry, "#6b5d5e");
        if (x % 8 === 0) p.rect(x, ry - 4, 2, 5, "#877778");
      }
      p.line(0, 18, 83, 26, "#a69596");
      break;
    }
    case "esports": {
      s.rect(0, 6, PIXEL_W, 2, "#32e0d4");
      p.rect(8, 8, 22, 13, "#dce8eb"); p.rect(10, 11, 8, 6, "#2c7873"); p.px(13, 13, "#e84a5f"); p.px(16, 15, "#e84a5f");
      p.rect(62, 8, 16, 18, "#182330"); p.rect(63, 9, 14, 16, "#24394d");
      for (const tx of [66, 72]) { p.rect(tx, 12, 3, 4, "#f5d061"); p.rect(tx + 1, 16, 1, 2, "#f5d061"); }
      p.rect(14, 26, 46, 8, "#161d26"); p.rect(14, 26, 46, 1, "#32e0d4");
      p.rect(20, 17, 13, 8, "#0f151c"); p.rect(21, 18, 11, 6, "#2b6e8c");
      p.rect(40, 17, 13, 8, "#0f151c"); p.rect(41, 18, 11, 6, "#8c2b5e");
      break;
    }
    case "arcade": {
      p.rect(28, 3, 28, 6, "#160d26"); p.rect(30, 5, 24, 2, "#ff5ca8");
      for (const cx of [6, 22, 54, 70]) {
        p.rect(cx, 12, 12, 22, "#241942"); p.rect(cx + 1, 13, 10, 2, cx < 40 ? "#5ce6ff" : "#ff6bd6");
        p.rect(cx + 2, 16, 8, 7, "#110d1f"); p.rect(cx + 3, 17, 6, 5, cx % 4 === 0 ? "#4ce6a8" : "#f7d45e");
        p.rect(cx + 2, 24, 8, 2, "#e84a5f");
      }
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#241938");
      for (let x = 6; x < PIXEL_W; x += 14) { s.rect(x, GROUND_Y + 5, 2, 2, "#ff5ca8"); s.rect(x + 7, GROUND_Y + 11, 2, 2, "#5ce6ff"); }
      break;
    }
    case "mahjong_parlor": {
      p.rect(6, 6, 24, 22, "#ede5d2");
      for (let x = 6; x <= 30; x += 6) p.rect(x, 6, 1, 22, "#735840");
      for (let y = 6; y <= 28; y += 7) p.rect(6, y, 24, 1, "#735840");
      p.line(42, 0, 42, 5, "#2b201c"); p.rect(38, 5, 9, 8, "#fff2cc"); p.rect(39, 4, 7, 1, "#2b201c"); p.rect(39, 13, 7, 1, "#2b201c");
      p.rect(50, 22, 28, 12, "#59412d"); p.rect(52, 23, 24, 7, "#1f6e49");
      for (let tx = 55; tx < 73; tx += 3) p.rect(tx, 25, 2, 2, "#faf8f2");
      break;
    }
    case "go_salon": {
      p.rect(10, 5, 16, 20, "#f2eee4"); p.rect(12, 8, 12, 13, "#e3ded0");
      p.line(15, 19, 18, 11, "#38423b"); p.line(20, 19, 21, 12, "#38423b");
      p.rect(54, 24, 20, 10, "#d4a862"); p.rect(55, 25, 18, 6, "#e3ba74");
      for (let gx = 57; gx < 71; gx += 3) p.rect(gx, 25, 1, 6, "#8c6832");
      p.px(59, 27, "#1a1a1a"); p.px(63, 28, "#ffffff"); p.px(66, 26, "#1a1a1a");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#bfb082"); s.rect(0, GROUND_Y, PIXEL_W, 2, "#364f3b"); s.rect(72, GROUND_Y, 3, PIXEL_H - GROUND_Y, "#364f3b");
      break;
    }
    case "forest_bistro": {
      s.rect(0, 0, PIXEL_W, GROUND_Y, "#2d4a40");
      drawWindowHD(p, 8, 6, 20, 16, "#785337", "#5c8c72", "#9ec9a8");
      drawWindowHD(p, 56, 6, 20, 16, "#785337", "#5c8c72", "#9ec9a8");
      for (const vx of [10, 24, 58, 72]) { p.rect(vx, 6, 2, 7, "#3d7a4f"); p.px(vx + 1, 13, "#6eb57c"); }
      p.circle(42, 11, 3, "#ffdf85"); p.blendRect(36, 8, 12, 10, "#ffdf85", 0.22);
      p.rect(10, 25, 64, 9, "#8c6240"); p.rect(8, 24, 68, 2, "#b88a5e");
      p.circle(24, 22, 3, "#d9f2f7", false); p.rect(22, 22, 4, 2, "#97cb68");
      break;
    }
    case "bar_lounge": {
      p.rect(10, 5, 64, 18, "#26181c"); p.blendRect(12, 7, 60, 14, "#f0a646", 0.28);
      const bCols = ["#d9843b", "#6aa86e", "#cf4c5e", "#e8c45e", "#5ca3c9"];
      for (let row = 0; row < 2; row++) {
        const y = 9 + row * 7; p.rect(12, y + 4, 60, 1, "#5c3b2c");
        for (let bx = 15; bx < 68; bx += 5) p.rect(bx, y, 2, 4, bCols[(bx + row) % 5]);
      }
      p.rect(6, 25, 72, 9, "#3d231c"); p.rect(5, 24, 74, 2, "#87533b");
      for (const sx of [16, 64]) { p.rect(sx, 29, 7, 2, "#9c3843"); p.rect(sx + 3, 31, 1, 5, "#c9a659"); }
      break;
    }
    case "shrine": {
      p.rect(0, 24, 84, 10, "#5c7a5c");
      p.rect(24, 11, 36, 3, "#cf382b"); p.rect(22, 9, 40, 2, "#262324"); p.rect(28, 16, 28, 2, "#cf382b");
      p.rect(30, 13, 3, 21, "#cf382b"); p.rect(51, 13, 3, 21, "#cf382b");
      p.rect(10, 22, 6, 12, "#9e9b93"); p.rect(9, 20, 8, 2, "#85827a"); p.rect(12, 23, 2, 3, "#ffe494");
      drawTreeHD(p, 72, 33, 8, "#5c4234", "#d98ca3", "#f2b3c6", "#ffe0eb");
      for (const [px, py] of [[18,14],[36,20],[48,15],[60,24],[25,29]]) p.px(px, py, "#ffcce0");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#bfb8a8"); s.rect(48, GROUND_Y, 48, PIXEL_H - GROUND_Y, "#d4cec0");
      break;
    }
    case "bamboo_yard": {
      for (const bx of [6, 12, 19, 64, 71, 77]) { p.rect(bx, 0, 2, 30, "#3b6e52"); for (let ny = 4; ny < 28; ny += 6) p.rect(bx, ny, 2, 1, "#7cc496"); }
      p.rect(0, 27, 36, 7, "#8c6642"); p.rect(0, 26, 36, 1, "#b58b60");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#d6cfb8");
      for (let y = GROUND_Y + 3; y < PIXEL_H; y += 3) s.rect(0, y, PIXEL_W, 1, "#c2b99f");
      p.circle(64, 38, 3, "#6b6e68");
      break;
    }
    case "dojo": {
      s.rect(0, 0, PIXEL_W, GROUND_Y, "#e6dfd0");
      p.rect(0, 10, 84, 1, "#7d5c3b"); p.rect(0, 25, 84, 9, "#a37b52");
      for (const wx of [6, 58]) drawWindowHD(p, wx, 2, 20, 7, "#7d5c3b", "#b8ccd4", "#eef5f7");
      p.rect(34, 6, 16, 10, "#3b2c20"); p.rect(36, 8, 12, 6, "#f7f3e6"); p.rect(39, 9, 2, 4, "#1c1a18"); p.rect(43, 9, 2, 4, "#1c1a18");
      p.rect(64, 18, 12, 16, "#5c422c"); for (let sy = 20; sy < 30; sy += 3) p.rect(63, sy, 14, 1, "#d9b97e");
      break;
    }
    case "demon_castle": {
      p.circle(42, 13, 10, "#c92a42"); p.circle(40, 11, 8, "#e34960");
      p.rect(4, 12, 16, 22, "#1f1426"); p.line(4, 12, 12, 3, "#1f1426"); p.line(19, 12, 12, 3, "#1f1426");
      p.rect(64, 12, 16, 22, "#1f1426"); p.line(64, 12, 72, 3, "#1f1426"); p.line(79, 12, 72, 3, "#1f1426");
      p.rect(9, 18, 6, 10, "#8f2248"); p.px(12, 21, "#f7d46e"); p.rect(69, 18, 6, 10, "#8f2248"); p.px(72, 21, "#f7d46e");
      for (const [cx, cy] of [[24,18],[60,17],[28,26]]) { p.rect(cx, cy, 2, 4, "#f5ead6"); p.px(cx, cy - 1, "#ffcf54"); }
      drawCheckerFloorHD(s, "#382a3b", "#241929");
      break;
    }
    case "underworld": {
      p.rect(0, 26, 84, 8, "#1e2e4a"); for (let x = 4; x < 84; x += 10) p.rect(x, 29, 5, 1, "#4e78a8");
      p.rect(24, 24, 36, 3, "#3b2e45"); p.rect(28, 22, 28, 2, "#544163");
      for (const [lx, ly] of [[14,14],[30,11],[54,12],[70,15]]) { p.circle(lx, ly, 2, "#5ce0ff"); p.px(lx, ly, "#ffffff"); }
      for (const fx of [6, 12, 18, 66, 72, 78]) { p.rect(fx, 31, 1, 4, "#2a4538"); p.rect(fx - 1, 29, 3, 2, "#e02b43"); }
      break;
    }
    case "royal_hall": {
      s.rect(0, 0, PIXEL_W, GROUND_Y, "#40527a");
      for (const cx of [6, 22, 60, 76]) { p.rect(cx, 2, 5, 32, "#e8e1d3"); p.rect(cx + 3, 2, 2, 32, "#c7bea8"); }
      p.rect(33, 8, 18, 22, "#8c1e34"); p.rect(34, 9, 16, 20, "#a82942"); p.rect(39, 14, 6, 4, "#f5d472");
      p.rect(36, 2, 12, 4, "#f7e39c"); p.rect(38, 6, 8, 2, "#ffffff");
      drawCheckerFloorHD(s, "#ebe4d6", "#d4cab8");
      break;
    }
    case "alchemy_lab": {
      p.rect(6, 7, 24, 20, "#382b24");
      const gems = ["#5ce6c8", "#e85da8", "#f7d45e", "#9a7ee0"];
      for (let i = 0; i < 4; i++) { p.rect(9 + i * 5, 11, 3, 5, gems[i]); p.rect(9 + i * 5, 20, 3, 4, gems[(i + 2) % 4]); }
      p.circle(64, 24, 4, "#5ce6c8"); p.rect(63, 17, 2, 4, "#d6f5ff"); p.line(65, 17, 72, 20, "#d6f5ff"); p.circle(73, 25, 3, "#e85da8");
      break;
    }
    case "elf_woods": {
      p.rect(0, 0, 14, 34, "#2c4031"); p.rect(70, 0, 14, 34, "#2c4031"); p.rect(10, 0, 64, 9, "#244d3b"); p.rect(14, 9, 56, 3, "#366e54");
      drawStarsHD(s, [[22,16,true],[34,22,false],[50,14,true],[62,21,false],[42,26,true]], "#a8ffba");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#4c6b4a");
      for (let x = 10; x < PIXEL_W; x += 20) s.rect(x, GROUND_Y + 5, 9, 5, "#7a857e");
      break;
    }
    case "atlantis": {
      for (let i = 0; i < 4; i++) p.blendRect(10 + i * 20, 0, 6, 34, "#8ce8ff", 0.2);
      p.rect(10, 16, 8, 18, "#9ec2cc"); p.rect(12, 16, 1, 18, "#729ba6"); p.rect(15, 16, 1, 18, "#729ba6");
      p.rect(64, 12, 9, 22, "#9ec2cc"); p.rect(66, 12, 1, 22, "#729ba6"); p.rect(70, 12, 1, 22, "#729ba6");
      p.circle(32, 13, 3, "#f7a8e0"); p.line(31, 16, 31, 20, "#f7a8e0"); p.line(33, 16, 33, 20, "#f7a8e0");
      p.rect(54, 29, 3, 5, "#f0788c"); p.rect(57, 30, 2, 4, "#f7b568");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#8cc4cc");
      break;
    }
    case "pirate_deck": {
      p.rect(0, 22, 84, 12, "#245c8c");
      p.rect(20, 2, 3, 32, "#593b25"); p.rect(8, 5, 28, 16, "#f7f0df"); p.rect(8, 19, 28, 2, "#d9ccb4");
      p.circle(64, 24, 6, "#6e4629", false); p.line(64, 17, 64, 31, "#6e4629"); p.line(57, 24, 71, 24, "#6e4629");
      p.rect(0, 29, 84, 5, "#6e492e"); p.rect(8, 26, 7, 8, "#8c5d38"); p.rect(8, 28, 7, 1, "#3b3d42");
      break;
    }
    case "nurse_clinic": {
      p.rect(6, 4, 22, 26, "#a6d9cf"); for (let x = 8; x < 28; x += 4) p.rect(x, 4, 1, 26, "#88bfb5");
      p.rect(52, 8, 16, 14, "#ffffff"); p.rect(59, 11, 2, 8, "#e04646"); p.rect(56, 14, 8, 2, "#e04646");
      p.rect(72, 10, 8, 14, "#ffffff"); p.rect(74, 13, 4, 1, "#242424"); p.rect(74, 16, 3, 1, "#242424"); p.rect(74, 19, 2, 1, "#242424");
      p.rect(8, 25, 26, 9, "#ffffff"); p.rect(8, 28, 26, 4, "#96c7e8");
      drawCheckerFloorHD(s, "#eef5f5", "#dce8e8");
      break;
    }
    case "lab_clinic": {
      p.rect(10, 6, 16, 28, "#1d384a"); p.rect(12, 8, 12, 24, "#5ce0ff"); p.blendRect(14, 10, 8, 20, "#ffffff", 0.35);
      p.rect(48, 8, 26, 14, "#102330"); p.rect(50, 10, 22, 10, "#1c4a63");
      p.line(52, 17, 58, 13, "#5ce6b8"); p.line(58, 13, 64, 16, "#5ce6b8"); p.line(64, 16, 70, 11, "#5ce6b8");
      drawCheckerFloorHD(s, "#9cb2bc", "#7f96a1");
      break;
    }
    case "detective_office": {
      p.rect(10, 6, 28, 18, "#9c7450");
      p.rect(13, 9, 5, 6, "#f7f1e1"); p.rect(24, 10, 6, 5, "#f7f1e1"); p.rect(18, 17, 6, 5, "#f7f1e1");
      p.line(16, 12, 26, 12, "#cf343e"); p.line(26, 13, 21, 18, "#cf343e");
      p.rect(60, 10, 16, 24, "#4d382a"); p.rect(62, 13, 12, 5, "#634937"); p.rect(62, 21, 12, 5, "#634937");
      s.rect(20, GROUND_Y + 4, 104, 10, "#8c2c38"); s.rect(25, GROUND_Y + 6, 94, 6, "#d9b468");
      break;
    }
    case "cyber": {
      for (let x = 6; x < PIXEL_W; x += 10) for (let y = (x % 11); y < 52; y += 8) s.rect(x, y, 1, 3, "#32f0d4");
      p.line(42, 6, 52, 16, "#5ce6ff"); p.line(52, 16, 42, 26, "#5ce6ff"); p.line(42, 26, 32, 16, "#5ce6ff"); p.line(32, 16, 42, 6, "#5ce6ff");
      p.circle(42, 16, 3, "#ffffff");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#0d1b2b");
      for (let y = GROUND_Y; y < PIXEL_H; y += 5) s.rect(0, y, PIXEL_W, 1, "#2699b5");
      for (let x = 10; x < PIXEL_W; x += 20) s.line(x, GROUND_Y, x + (x - 72) * 0.4, PIXEL_H - 1, "#2699b5");
      break;
    }
    case "space": {
      s.rect(0, 0, PIXEL_W, 48, "#0b0e21");
      drawStarsHD(s, [[8,6,true],[18,14,false],[28,5,false],[52,7,true],[66,12,false],[75,5,true],[40,18,false]], "#fff8e0");
      p.circle(60, 14, 6, "#7b68cc"); p.line(50, 16, 70, 12, "#f5d78c");
      p.rect(0, 26, 84, 8, "#384159"); p.rect(0, 0, 4, 34, "#384159"); p.rect(80, 0, 4, 34, "#384159");
      p.line(12, 22, 24, 15, "#e0ba68"); p.line(18, 19, 15, 34, "#6c768f"); p.line(18, 19, 21, 34, "#6c768f");
      break;
    }
    case "arena": {
      for (const sx of [16, 42, 68]) { p.rect(sx - 3, 3, 6, 3, "#fff4b8"); p.blendRect(sx - 6, 6, 12, 16, "#fff4b8", 0.16); }
      p.rect(6, 15, 4, 19, "#cf343e"); p.rect(74, 15, 4, 19, "#346ec9");
      p.rect(10, 18, 64, 1, "#e84a5f"); p.rect(10, 23, 64, 1, "#ffffff"); p.rect(10, 28, 64, 1, "#4a8ce8");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#dcd6cc"); s.rect(0, GROUND_Y, PIXEL_W, 3, "#b5afa4");
      break;
    }
    case "gym": {
      p.rect(12, 6, 42, 22, "#bdd6e3"); p.line(16, 8, 22, 26, "#e8f5fa"); p.line(36, 8, 42, 26, "#e8f5fa");
      p.rect(60, 7, 16, 7, "#1c2026"); p.rect(62, 9, 12, 3, "#ff5252");
      p.rect(58, 23, 20, 11, "#383e47"); for (const dx of [61, 67, 73]) p.rect(dx, 25, 4, 2, "#1c1f24");
      s.rect(0, GROUND_Y, PIXEL_W, PIXEL_H - GROUND_Y, "#4a525c");
      for (let x = 4; x < PIXEL_W; x += 10) s.px(x, GROUND_Y + 5 + (x % 7), "#6d7785");
      break;
    }
    case "camp_woods": {
      drawStarsHD(s, [[10,5,true],[24,8,false],[44,4,true],[62,7,false],[76,5,true]], "#fff8dc");
      for (const tx of [8, 20, 72]) { p.line(tx, 10, tx - 5, 28, "#1e3830"); p.line(tx, 10, tx + 5, 28, "#1e3830"); p.rect(tx - 4, 18, 9, 10, "#1e3830"); }
      for (let y = 0; y < 14; y++) p.rect(18 - Math.floor(y * 0.7), 20 + y, Math.floor(y * 1.4) + 2, 1, "#e8d6b3");
      p.rect(16, 26, 5, 8, "#382c24");
      p.rect(58, 31, 8, 3, "#6b472d"); p.rect(60, 26, 4, 5, "#ff7b29"); p.rect(61, 24, 2, 4, "#ffe066");
      p.blendRect(54, 22, 16, 12, "#ff9f43", 0.22);
      break;
    }
  }
}

// ============================================================================
// HD-2D LAYERED PIXEL CHARACTER ENGINE (1px HUE-SHIFTED OUTLINE + PER-OUTFIT HAIR)
// Sprite canvas: 48 x 48 centered around x = 24, foot standing at y = 44
// ============================================================================
// ============================================================================
// NON-HUMANOID PIXEL MODELS (lunlun / debiru / shiba / mumei_ghost)
// Sprite canvas: 48 x 48 centered around x = 24, foot/ground at y = 44
// Keeping all pixels inside x: 2..45, y: 2..44 preserves 1px outer outline!
// ============================================================================
function drawNonHumanoidHeldProp(sp, cx, armX, armY, poseId) {
  if (poseId === 1) {
    sp.px(armX + 3, armY - 4, "#ffe270");
    sp.px(armX + 4, armY - 6, "#ffe270");
  } else if (poseId === 2) {
    sp.rect(armX + 2, armY - 5, 3, 3, "#d4dce6");
    sp.rect(armX + 3, armY - 2, 1, 4, "#262830");
    sp.rect(armX + 5, armY - 10, 1, 4, "#ffe270");
    sp.rect(armX + 6, armY - 10, 2, 1, "#ffe270");
  } else if (poseId === 4) {
    sp.rect(cx - 2, 41, 5, 3, "#ffffff");
    sp.rect(cx - 1, 40, 3, 1, "#d9b58c");
  } else if (poseId === 7) {
    sp.rect(cx - 5, 37, 10, 4, "#fffcf5");
    sp.rect(cx, 37, 1, 4, "#8c6240");
  } else if (poseId === 9) {
    sp.px(cx - 11, 22, "#ffe880");
    sp.px(cx + 12, 20, "#8ce8ff");
    sp.px(cx + 10, 15, "#ffe880");
  }
}

function renderNonHumanoidToLayer(sp, bodyForm, role, realOutfit, { ageStage, wearDrawnOutfit, poseId, blink }) {
  const cx = 24;
  const footY = 44;
  const sitShift = poseId === 4 ? 2 : 0;
  const hopShift = poseId === 5 ? -2 : 0;
  const isSmall = ageStage === "infant" || ageStage === "child";
  const oy = (isSmall ? 3 : 0) + sitShift + hopShift;

  if (bodyForm === "lunlun") {
    // vt-0201 ルンルン (仑仑): Floating plump snow-white spirit beast with huge floppy white->lavender ears,
    // glowing flame horns, big starry dark-navy/gold eyes, twisted purple chest ribbon + golden bell & cloud aura!
    const topY = Math.max(4, 15 + oy);
    // 1. Back wispy glowing lavender-white spirit tail/cloud swirling behind body!
    sp.rect(cx - 15, topY + 2, 7, 6, "#e8e3ff");
    sp.rect(cx - 16, topY + 3, 3, 3, "#c4bcf8");
    sp.px(cx - 17, topY + 1, "#a296eb");
    sp.rect(cx + 8, topY + 2, 7, 5, "#e8e3ff");
    sp.rect(cx + 12, topY + 4, 4, 3, "#c4bcf8");
    // Lower swirling spirit cloud beneath floating feet
    sp.rect(cx - 9, topY + 19, 18, 5, "#ded9ff");
    sp.rect(cx - 11, topY + 21, 5, 4, "#bcb3f5");
    sp.rect(cx + 6, topY + 20, 6, 4, "#bcb3f5");
    sp.rect(cx - 6, topY + 23, 12, 2, "#9a90e2");

    // 2. Huge iconic long floppy spirit ears sweeping out to sides with white -> lavender -> periwinkle tips!
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const ey = topY + 4 + i * 2;
        const ex = side < 0 ? cx - 7 - i : cx + 4 + i;
        const col = i < 2 ? "#f8f7ff" : i < 4 ? "#cbc6fa" : "#8982df";
        const hi = i < 2 ? "#ffffff" : i < 4 ? "#e4e0ff" : "#a8a2ee";
        sp.rect(ex, ey, 4, 3, col);
        sp.px(ex + (side < 0 ? 1 : 2), ey, hi);
      }
      const tipX = side < 0 ? cx - 14 : cx + 11;
      sp.rect(tipX, topY + 15, 3, 2, "#746dd4");
    }

    // 3. Plump snow-white torso & stubby periwinkle feet + flipper arms
    const bodyY = topY + 10;
    const bodyH = isSmall ? 10 : 12;
    sp.rect(cx - 5, bodyY, 10, bodyH - 1, "#ffffff");
    sp.rect(cx - 6, bodyY + 2, 12, bodyH - 4, "#ffffff");
    sp.rect(cx - 4, bodyY + 2, 8, bodyH - 5, "#ebeaf9"); // Soft chest fluff
    // Stubby periwinkle feet
    const fy = bodyY + bodyH - 2;
    sp.rect(cx - 5, fy, 3, 3, "#9a9be6");
    sp.px(cx - 4, fy + 1, "#c4c5fa");
    sp.rect(cx + 2, fy, 3, 3, "#9a9be6");
    sp.px(cx + 3, fy + 1, "#c4c5fa");
    // Periwinkle flipper arms
    sp.rect(cx - 9, bodyY + 1, 4, 3, "#9a9be6");
    sp.px(cx - 10, bodyY + 2, "#7e80d4");
    if (poseId === 1) {
      sp.rect(cx + 6, bodyY - 4, 3, 5, "#9a9be6");
      sp.px(cx + 7, bodyY - 5, "#c4c5fa");
    } else {
      sp.rect(cx + 5, bodyY + 1, 4, 3, "#9a9be6");
      sp.px(cx + 9, bodyY + 2, "#7e80d4");
    }

    // 4. Round fluffy snow-white head + cheek tufts!
    sp.rect(cx - 6, topY, 12, 11, "#ffffff");
    sp.rect(cx - 7, topY + 2, 14, 7, "#ffffff");
    sp.px(cx - 8, topY + 6, "#f0effc"); // Fluffy cheek tuft left
    sp.px(cx + 7, topY + 6, "#f0effc"); // Fluffy cheek tuft right
    sp.rect(cx - 5, topY + 10, 10, 1, "#e2e0f5");

    // 5. Twin glowing ice-white to lavender flame spirit horns rising from top of head!
    for (const side of [-1, 1]) {
      const hx = side < 0 ? cx - 6 : cx + 3;
      sp.rect(hx, topY - 2, 3, 3, "#eef4ff");
      sp.rect(hx + (side < 0 ? -1 : 1), topY - 5, 3, 3, "#c4a8f8");
      sp.px(hx + (side < 0 ? -2 : 3), topY - 7, "#9c7ae4");
    }

    // 6. Signature twisted purple chest collar bow + bright GOLDEN BELL!
    sp.rect(cx - 4, bodyY, 8, 2, "#8f62c0");
    sp.rect(cx - 3, bodyY + 2, 2, 2, "#a876d4");
    sp.rect(cx + 1, bodyY + 2, 2, 2, "#a876d4");
    sp.rect(cx - 1, bodyY + 1, 3, 3, "#e4be58");
    sp.px(cx - 1, bodyY + 1, "#fff0a0");
    sp.px(cx, bodyY + 3, "#4a3520");

    // 7. Round periwinkle eyebrows + big starry dark-navy/gold eyes + joyful smile!
    sp.px(cx - 4, topY + 2, "#b4baf2");
    sp.px(cx + 3, topY + 2, "#b4baf2");
    for (const ex of [cx - 5, cx + 2]) {
      if (blink) {
        sp.rect(ex, topY + 5, 3, 1, "#3b385c");
      } else {
        sp.rect(ex, topY + 4, 3, 3, "#2a3250");
        sp.px(ex, topY + 4, "#ffffff"); // Crisp white specular sparkle
        sp.px(ex + 1, topY + 6, "#ffd86b"); // Warm golden pupil glow
        sp.px(ex + 2, topY + 6, "#f4bc44");
      }
    }
    sp.px(cx, topY + 7, "#8c88c4"); // Tiny lavender nose dot
    sp.rect(cx - 1, topY + 8, 2, 1, "#f0889c"); // Cheerful cute smile!
    sp.px(cx, topY + 9, "#e26882");
    drawNonHumanoidHeldProp(sp, cx, cx + 6, bodyY + 1, poseId);
    return sp;
  }

  if (bodyForm === "debiru") {
    // vt-0048 でびでび・でびる: Fuzzy charcoal-grey koala devil with wide cobalt-blue bat wings,
    // curved heart spade tail, wide horizontal side-pointed ears, white runes, amber eyes & 4 iconic outfits!
    const oid = wearDrawnOutfit ? realOutfit.id : "orig";
    const topY = Math.max(4, 15 + oy);
    const bodyY = topY + 10;

    // 1. Wide curved vibrant cobalt-blue bat wings + bone frame + arched tips & tail!
    for (const side of [-1, 1]) {
      const s = side;
      // Upper wing bone arch + white claw tip
      sp.rect(cx + s * 6, bodyY + 1, 5, 1, "#1f2234");
      sp.rect(cx + s * 10, bodyY - 1, 5, 2, "#1f2234");
      sp.px(cx + (s < 0 ? -10 : 9), bodyY - 2, "#f4f2f8"); // Wing claw tip
      // Vibrant cobalt-blue scalloped bat wing membrane
      sp.rect(cx + (s < 0 ? -15 : 6), bodyY + 2, 10, 5, "#4264c4");
      sp.rect(cx + (s < 0 ? -18 : 9), bodyY + 4, 9, 4, "#3450a6");
      sp.rect(cx + (s < 0 ? -19 : 16), bodyY + 2, 3, 4, "#4e74d8");
      sp.px(cx + (s < 0 ? -19 : 18), bodyY + 1, "#3450a6");
      // Scalloped bat-wing lower peaks
      sp.rect(cx + (s < 0 ? -18 : 16), bodyY + 8, 2, 1, "#243478");
      sp.rect(cx + (s < 0 ? -12 : 10), bodyY + 7, 3, 2, "#243478");
      sp.rect(cx + (s < 0 ? -8 : 6), bodyY + 7, 2, 1, "#243478");
    }
    // Curving devil tail ending in cobalt heart spade
    sp.line(cx + 3, bodyY + 10, cx + 8, bodyY + 13, "#262230");
    sp.rect(cx + 8, bodyY + 12, 3, 3, "#4264c4");
    sp.px(cx + 9, bodyY + 14, "#1f2234");

    // 2. Chubby charcoal-grey body + pale fuzzy oval belly + stubby feet & rune paws!
    sp.rect(cx - 5, bodyY, 10, 11, "#4a414c");
    sp.rect(cx - 6, bodyY + 2, 12, 7, "#4a414c");
    sp.rect(cx - 3, bodyY + 2, 6, 7, "#cbc5d2");
    sp.rect(cx - 4, bodyY + 11, 3, 2, "#242029");
    sp.rect(cx + 1, bodyY + 11, 3, 2, "#242029");

    // 3. Per-outfit body clothing (when wearDrawnOutfit)
    if (oid === "winter") {
      // Wine-red tartan winter cloak with fluffy white fur trim & double white snow pom-poms!
      sp.rect(cx - 7, bodyY, 14, 7, "#8a1d32");
      for (let px = cx - 6; px <= cx + 5; px += 3) sp.rect(px, bodyY, 1, 6, "#52101e");
      sp.rect(cx - 7, bodyY + 5, 14, 2, "#f8f6fa"); // Fluffy white cloak hem
      sp.rect(cx - 3, bodyY + 7, 2, 2, "#ffffff");   // Left snow pom-pom
      sp.rect(cx + 1, bodyY + 7, 2, 2, "#ffffff");   // Right snow pom-pom
      sp.px(cx, bodyY + 4, "#e6b85c");               // Gold clasp button
    } else if (oid === "mafia") {
      // Sleek dark pinstripe vest, crimson tie, spotted white-grey fur boa & bright MAGENTA mafia coat!
      sp.rect(cx - 7, bodyY, 4, 11, "#cc1e52");
      sp.rect(cx + 3, bodyY, 4, 11, "#cc1e52");
      sp.rect(cx - 3, bodyY, 6, 9, "#24242c");
      sp.px(cx - 2, bodyY + 3, "#545664"); sp.px(cx + 1, bodyY + 3, "#545664");
      sp.rect(cx - 1, bodyY + 1, 2, 4, "#c92438");   // Crimson tie
      sp.rect(cx - 5, bodyY, 2, 7, "#eceaef"); sp.px(cx - 4, bodyY + 2, "#787682"); sp.px(cx - 5, bodyY + 5, "#787682"); // Fur boa
      sp.rect(cx + 3, bodyY, 2, 7, "#eceaef"); sp.px(cx + 4, bodyY + 3, "#787682"); sp.px(cx + 3, bodyY + 6, "#787682");
    } else if (oid === "pajama") {
      // Pastel blue-and-white striped pajama shirt!
      sp.rect(cx - 6, bodyY, 12, 9, "#5878b8");
      for (let px = cx - 5; px <= cx + 4; px += 3) sp.rect(px, bodyY + 1, 1, 7, "#dce8fa");
      sp.rect(cx - 3, bodyY, 6, 2, "#eef4ff");
      sp.px(cx, bodyY + 3, "#ffe270");
    } else {
      // Orig: Purple crystal diamond pendant on chest!
      sp.rect(cx - 3, bodyY, 6, 1, "#322a35");
      sp.rect(cx - 1, bodyY + 1, 2, 3, "#b496e8");
      sp.px(cx - 1, bodyY + 2, "#efe6ff");
    }

    // 4. Stubby arms/paws + glowing white wrist rune sigils (or diamond ring for mafia!)
    const armCol = oid === "mafia" ? "#cc1e52" : oid === "pajama" ? "#5878b8" : "#4a414c";
    sp.rect(cx - 8, bodyY + 2, 3, 5, armCol);
    sp.px(cx - 7, bodyY + 4, "#f4f2f8"); // Left wrist rune
    if (poseId === 1) {
      sp.rect(cx + 5, bodyY - 3, 3, 5, armCol);
      sp.px(cx + 6, bodyY - 2, "#f4f2f8");
    } else {
      sp.rect(cx + 5, bodyY + 2, 3, 5, armCol);
      sp.px(cx + 6, bodyY + 4, oid === "mafia" ? "#7ce4ff" : "#f4f2f8"); // Sparkling diamond ring / rune!
    }

    // 5. Head, wide horizontal furry ears & winter hood / fedora / nightcap!
    if (oid === "winter") {
      // Wine tartan hood with rounded fluffy white fur trim framing face!
      sp.rect(cx - 11, topY + 2, 22, 6, "#8a1d32");
      sp.rect(cx - 9, topY, 18, 3, "#8a1d32");
      sp.rect(cx - 8, topY + 1, 16, 2, "#f8f6fa");
      sp.rect(cx - 8, topY + 3, 2, 5, "#f8f6fa");
      sp.rect(cx + 6, topY + 3, 2, 5, "#f8f6fa");
    } else {
      // Wide horizontal side-pointed koala-devil ears!
      for (const side of [-1, 1]) {
        const ex = side < 0 ? cx - 12 : cx + 7;
        sp.rect(ex, topY + 2, 5, 4, "#4a414c");
        sp.px(ex + (side < 0 ? -1 : 5), topY + 3, "#322a35");
        sp.rect(ex + 1, topY + 6, 4, 2, "#dcd8e0"); // Fluffy pale ear bottom
      }
    }

    // Charcoal head + pale-grey lower muzzle & forehead diamond rune
    sp.rect(cx - 6, topY + 1, 12, 9, "#4a414c");
    sp.rect(cx - 7, topY + 3, 14, 6, "#4a414c");
    sp.rect(cx - 6, topY + 6, 12, 4, "#dedae2");
    sp.rect(cx - 1, topY + 2, 2, 2, "#f4f2f8"); // Forehead rune!
    sp.px(cx, topY + 1, "#f4f2f8");

    // 6. Glowing amber-orange vertical devil eyes + mafia shades + cute mouth
    for (const ex of [cx - 4, cx + 2]) {
      if (blink) {
        sp.rect(ex, topY + 5, 2, 1, "#1e1a24");
      } else {
        sp.rect(ex, topY + 4, 2, 3, "#1f1b24");
        sp.rect(ex, topY + 4, 2, 2, "#ffad3d");
        sp.px(ex, topY + 5, "#ffe270");
      }
    }
    if (oid === "mafia") {
      sp.blendRect(cx - 5, topY + 3, 4, 4, "#14141c", 0.72);
      sp.blendRect(cx + 1, topY + 3, 4, 4, "#14141c", 0.72);
      sp.rect(cx - 1, topY + 4, 2, 1, "#1f1e26");
    }
    sp.px(cx, topY + 7, "#38303c");
    sp.rect(cx - 2, topY + 8, 4, 1, "#c45260");

    // 7. Curved deep-cobalt horns with white swirl runes + tilted fedora / nightcap!
    for (const side of [-1, 1]) {
      const hx = side < 0 ? cx - 6 : cx + 3;
      sp.rect(hx, topY - 2, 3, 3, "#2a3d82");
      sp.rect(hx + (side < 0 ? -1 : 1), topY - 5, 3, 3, "#1f2e66");
      sp.px(hx + 1, topY - 4, "#f4f6ff"); // White horn swirl rune
    }
    if (oid === "mafia") {
      // Tilted white fedora perched cleanly on viewer's right crown + dark band & purple gem!
      sp.rect(cx - 2, topY - 1, 11, 2, "#f5f4f8");
      sp.rect(cx, topY - 5, 8, 4, "#f5f4f8");
      sp.rect(cx, topY - 2, 8, 1, "#26202c");
      sp.px(cx + 5, topY - 2, "#b496e8");
    } else if (oid === "pajama") {
      // Droopy navy starry nightcap + white pom-pom!
      sp.rect(cx - 5, topY - 2, 10, 3, "#22305c");
      sp.rect(cx - 3, topY - 5, 6, 3, "#2a3c70");
      sp.px(cx - 1, topY - 3, "#ffe270"); sp.px(cx + 2, topY - 1, "#ffe270");
      sp.rect(cx + 3, topY - 4, 3, 2, "#22305c");
      sp.rect(cx + 5, topY - 3, 2, 2, "#ffffff");
    }

    drawNonHumanoidHeldProp(sp, cx, cx + 6, bodyY + 1, poseId);
    return sp;
  }

  if (bodyForm === "shiba") {
    // vt-0055 黒井しば: Authentic 3/4 quadruped Shiba Inu (orig / demon / spring), white Pomeranian, or April Fools tuxedo cat!
    const oid = wearDrawnOutfit ? realOutfit.id : "orig";
    const isPom = oid === "pomeranian";
    const isCat = oid === "cat";
    const coat = isPom ? "#faf7f4" : "#2d303c";
    const coatSh = isPom ? "#ded6cd" : "#1c1e26";
    const white = "#f7f5f2";
    const tan = isPom ? "#efe7df" : isCat ? white : "#d49246";
    const headBaseY = (isSmall ? 18 : 16) + sitShift + hopShift;
    const bodyBaseY = headBaseY + 11;
    const headCx = cx - 3;

    // Demon outfit back wings
    if (oid === "demon") {
      for (const side of [-1, 1]) {
        const wx = side < 0 ? headCx - 11 : cx + 5;
        sp.rect(wx, bodyBaseY - 4, 7, 3, "#9c2230");
        sp.rect(wx + (side < 0 ? 1 : 0), bodyBaseY - 1, 5, 3, "#6b1520");
        sp.px(wx + (side < 0 ? 0 : 6), bodyBaseY - 5, "#241820");
      }
    }

    // 1. Quadruped tail!
    if (isCat) {
      // Sleek upright S-curved tuxedo cat tail
      sp.line(cx + 7, bodyBaseY + 2, cx + 11, bodyBaseY - 2, coat);
      sp.line(cx + 11, bodyBaseY - 2, cx + 12, bodyBaseY - 7, coat);
      sp.px(cx + 12, bodyBaseY - 8, white);
    } else if (isPom) {
      // Fluffy cloud Pomeranian tail
      sp.rect(cx + 6, bodyBaseY - 4, 6, 6, white);
      sp.rect(cx + 7, bodyBaseY - 5, 4, 2, "#ffffff");
      sp.rect(cx + 7, bodyBaseY + 1, 4, 1, coatSh);
    } else {
      // Plump curled Shiba tail (black-charcoal outer + tan/white curled inner!)
      sp.rect(cx + 6, bodyBaseY - 4, 6, 6, coat);
      sp.rect(cx + 7, bodyBaseY - 5, 4, 2, coat);
      sp.rect(cx + 8, bodyBaseY - 2, 3, 3, white);
      sp.px(cx + 7, bodyBaseY + 1, tan);
    }

    // 2. Quadruped body + 4 legs touching ground y = footY (44)!
    const torsoL = cx - 8;
    const torsoW = 16;
    const torsoH = isSmall ? 8 : 10;
    const legTopY = bodyBaseY + torsoH - 2;
    const legLen = Math.max(3, footY - legTopY);
    const stepShift = poseId === 5 ? 1 : 0;

    // Back far legs (darker shade for clear 3/4 depth)
    sp.rect(torsoL + 1, legTopY - 1, 3, legLen + 1, isCat || isPom ? coatSh : tan);
    sp.rect(torsoL + 1, footY - 2, 3, 2, white);
    sp.rect(torsoL + torsoW - 4, legTopY - 1, 3, legLen + 1, coatSh);
    sp.rect(torsoL + torsoW - 4, footY - 2, 3, 2, white);

    // Quadruped torso + white belly + brown spring vest!
    sp.rect(torsoL, bodyBaseY, torsoW, torsoH, coat);
    sp.rect(torsoL + 1, bodyBaseY - 1, torsoW - 3, 2, coat);
    sp.rect(torsoL + 2, bodyBaseY + torsoH - 2, torsoW - 5, 2, white);
    sp.rect(torsoL, bodyBaseY + 1, 6, torsoH - 3, white); // Prominent white chest fluff
    if (isPom) {
      sp.rect(torsoL - 1, bodyBaseY, 8, torsoH - 2, white); // Extra fluffy Pom chest ruff!
    }
    if (oid === "spring") {
      // Crisp white collared shirt + warm brown vest + yellow-orange ribbon tie!
      sp.rect(torsoL, bodyBaseY, torsoW - 2, torsoH - 1, "#6c5044");
      sp.rect(torsoL, bodyBaseY, 5, 5, "#f5f4f8");
      sp.rect(torsoL + 1, bodyBaseY + 2, 2, 4, "#ebd048");
      sp.px(torsoL + 1, bodyBaseY + 5, "#d95038");
    }

    // Front near legs + paws touching footY = 44 (front-left paw lifts cheerfully on poseId === 1!)
    if (poseId === 1) {
      sp.rect(torsoL - 1, bodyBaseY + 2, 3, 3, tan);
      sp.rect(torsoL - 2, bodyBaseY + 1, 2, 2, white);
    } else {
      sp.rect(torsoL + 2 - stepShift, legTopY, 3, legLen, tan);
      sp.rect(torsoL + 2 - stepShift, footY - 2, 3, 2, white);
    }
    sp.rect(torsoL + torsoW - 6 + stepShift, legTopY, 3, legLen, coat);
    sp.rect(torsoL + torsoW - 6 + stepShift, torsoY_clamp(footY - 2), 3, 2, white);

    // 3. Bandana scarf around neck (orig, demon, pomeranian, cat)
    if (oid !== "spring") {
      const bandCol = oid === "pomeranian" ? "#e86854" : "#f5da38";
      const bandStripe = oid === "pomeranian" ? "#b83628" : "#d93e32";
      sp.rect(torsoL - 1, bodyBaseY - 1, 9, 3, bandCol);
      sp.rect(torsoL, bodyBaseY + 2, 5, 2, bandCol);
      sp.rect(torsoL + 1, bodyBaseY, 3, 1, bandStripe);
      sp.px(torsoL + 1, bodyBaseY + 3, bandStripe);
    }

    // 4. Expressive dog/cat head + cheeks + triangular ears + eyebrows + eyes + snout!
    const hx = headCx - 6;
    sp.rect(hx, headBaseY + 1, 13, 10, coat);
    sp.rect(hx + 1, headBaseY, 11, 2, coat);
    sp.rect(hx - 1, headBaseY + 4, 15, 6, coat);
    // White Shiba cheek-muzzle pattern (lower jaw + cheeks + tan brow border!)
    sp.rect(hx, headBaseY + 6, 13, 5, white);
    if (!isPom && !isCat) {
      sp.px(hx + 1, headBaseY + 5, tan);
      sp.px(hx + 11, headBaseY + 5, tan);
      // Iconic Shiba tan/cream round eyebrow dots!
      sp.rect(hx + 2, headBaseY + 2, 2, 1, "#f5eee6");
      sp.rect(hx + 9, headBaseY + 2, 2, 1, "#f5eee6");
    }

    // Triangular ears (small & round for Pom, taller for Shiba/Cat)
    const earH = isPom ? 3 : 4;
    for (const ex of [hx + 1, hx + 9]) {
      sp.rect(ex, headBaseY - earH + 1, 3, earH, coat);
      sp.px(ex + 1, headBaseY - earH, coat);
      sp.rect(ex + 1, headBaseY - earH + 2, 1, Math.max(1, earH - 2), isCat ? "#e89ca8" : white);
    }
    if (oid === "demon") {
      sp.rect(hx + 4, headBaseY - 3, 2, 3, "#7a1c26");
      sp.rect(hx + 7, headBaseY - 3, 2, 3, "#7a1c26");
    }

    // Emerald green eyes (dark glossy for Pom) + spring black sunglasses!
    const eyeCol = isPom ? "#242228" : "#48c454";
    for (const ex of [hx + 2, hx + 8]) {
      if (blink) {
        sp.rect(ex, headBaseY + 5, 3, 1, "#181a22");
      } else {
        sp.rect(ex, headBaseY + 4, 3, 2, eyeCol);
        sp.px(ex, headBaseY + 4, "#ffffff");
        if (!isPom) sp.px(ex + 1, headBaseY + 5, "#b8ff9c");
      }
    }
    if (oid === "spring") {
      sp.rect(hx + 1, headBaseY + 3, 4, 3, "#1c1e26");
      sp.rect(hx + 8, headBaseY + 3, 4, 3, "#1c1e26");
      sp.rect(hx + 5, headBaseY + 4, 3, 1, "#1c1e26");
      sp.px(hx + 2, headBaseY + 4, "#6a7488"); sp.px(hx + 9, headBaseY + 4, "#6a7488");
    }

    // Glossy nose + happy doggy smile & pink tongue!
    sp.rect(headCx - 1, headBaseY + 6, 2, 2, isCat ? "#e8849a" : "#18181f");
    sp.rect(headCx - 2, headBaseY + 8, 4, 1, "#2a2026");
    sp.rect(headCx - 1, headBaseY + 9, 2, 2, "#f29aa8");

    drawNonHumanoidHeldProp(sp, cx, torsoL + torsoW, bodyBaseY, poseId);
    return sp;
  }

  if (bodyForm === "mumei_ghost") {
    // vt-0511 Nanashi Mumei (halloween): Floating white bedsheet ghost + striped owl ear feathers poking out top
    // + tall dark-brown-to-gold oval eyes + pink mouth + glowing Halloween lantern!
    const topY = Math.max(4, 13 + oy);
    // 1. Owl feather ear tufts poking straight out top crown of sheet!
    for (const side of [-1, 1]) {
      const fx = side < 0 ? cx - 4 : cx + 2;
      sp.rect(fx, topY - 4, 2, 5, "#7a5e4d");
      sp.px(fx + (side < 0 ? -1 : 2), topY - 5, "#7a5e4d");
      sp.px(fx, topY - 3, "#d6c2b0");
      sp.px(fx + 1, topY - 1, "#d6c2b0");
    }
    sp.px(cx, topY - 2, "#9c7e6c"); // Small stray hair ahoge at top

    // 2. Smooth domed pure-white bedsheet ghost + soft cool-grey draped vertical folds + scalloped hem!
    sp.rect(cx - 5, topY, 10, 3, "#ffffff");
    sp.rect(cx - 7, topY + 2, 14, 7, "#ffffff");
    sp.rect(cx - 8, topY + 8, 16, 15, "#ffffff");
    sp.rect(cx - 9, topY + 14, 18, 12, "#ffffff");
    // Cool silver-blue shadow folds for crisp cloth depth
    sp.rect(cx - 8, topY + 12, 2, 13, "#dce2ee");
    sp.rect(cx + 6, topY + 12, 2, 13, "#dce2ee");
    sp.rect(cx - 3, topY + 21, 2, 5, "#e6ebf5");
    sp.rect(cx + 2, topY + 22, 2, 4, "#e6ebf5");
    // Wavy scalloped sheet hem hovering above ground!
    for (let hx = cx - 9; hx <= cx + 7; hx += 4) {
      sp.rect(hx, topY + 26, 2, 2, "#dce2ee");
      sp.rect(hx + 2, topY + 25, 2, 2, "#ffffff");
    }

    // 3. Tall vertical brown-to-gold oval eyes & cheerful pink smile!
    for (const ex of [cx - 4, cx + 2]) {
      if (blink) {
        sp.rect(ex, topY + 9, 2, 1, "#5c4033");
      } else {
        sp.rect(ex, topY + 7, 2, 2, "#5c4033");
        sp.rect(ex, topY + 9, 2, 2, "#ffe066");
      }
    }
    sp.rect(cx - 2, topY + 13, 4, 2, "#f08498"); // Happy pink ghost smile!

    // 4. Stubby white ghost sheet arm holding glowing black-iron Halloween lantern!
    sp.rect(cx - 12, topY + 13, 4, 3, "#ffffff");
    sp.px(cx - 13, topY + 15, "#26242c"); // Lantern handle
    sp.rect(cx - 15, topY + 16, 5, 1, "#26242c"); // Lantern cap
    sp.rect(cx - 15, topY + 17, 5, 5, "#26242c");
    sp.rect(cx - 14, topY + 18, 3, 3, "#ffdc68"); // Glowing warm lantern glass!
    sp.px(cx - 13, topY + 19, "#fff6c2");
    sp.rect(cx - 15, topY + 22, 5, 1, "#26242c"); // Lantern base

    // Right stubby sheet arm
    if (poseId === 1) {
      sp.rect(cx + 8, topY + 10, 4, 3, "#ffffff");
    } else {
      sp.rect(cx + 8, topY + 14, 3, 3, "#ffffff");
    }
    drawNonHumanoidHeldProp(sp, cx, cx + 9, topY + 13, poseId);
    return sp;
  }

  return sp;
}

function torsoY_clamp(v) {
  return Math.max(0, Math.min(47, Math.floor(v)));
}

export function renderCharacterToLayer(role, {
  outfitId = "orig",
  ageStage = "adult",
  wearDrawnOutfit = ageStage === "adult",
  poseId = 0,
  blink = false
} = {}) {
  const sp = new PixelSurface(48, 48);
  const realOutfit = role.outfits.find(o => o.id === outfitId) || role.outfits[0];
  const bodyForm = (wearDrawnOutfit && realOutfit?.bodyForm) || role.bodyForm;
  if (bodyForm === "lunlun" || bodyForm === "debiru" || bodyForm === "shiba" || bodyForm === "mumei_ghost") {
    return renderNonHumanoidToLayer(sp, bodyForm, role, realOutfit, { ageStage, wearDrawnOutfit, poseId, blink });
  }

  // Resolve effective hair: outfit.hairOverride overrides role.baseHair cleanly!
  const hair = { ...role.baseHair, ...(wearDrawnOutfit ? realOutfit.hairOverride : {}) };
  let body = realOutfit.body;
  const accessories = wearDrawnOutfit ? (realOutfit.accessories || []) : [];

  // Pre-debut / child / infant casual wear (keeps character's signature hair, eyes & ears!)
  if (!wearDrawnOutfit && ageStage === "infant") {
    body = { style: "onesie", top: role.sex === "m" ? "#9cc9e8" : "#f5c2d1", top2: "#fff8eb", trim: hair.accent || "#f5d472", bottom: role.sex === "m" ? "#9cc9e8" : "#f5c2d1", socks: "#fff8eb", sockStyle: "pair", shoes: "#fff8eb" };
  } else if (!wearDrawnOutfit && ageStage === "child") {
    body = { style: "overalls", top: "#faf6ee", top2: hair.accent || "#5c8eb5", trim: "#f5d472", bottom: "#4d6e96", socks: "#ffffff", sockStyle: "pair", shoes: "#c9535b" };
  } else if (!wearDrawnOutfit && ageStage === "pre") {
    body = { style: "cardigan", top: "#f7f4ec", top2: role.sex === "m" ? "#3b4c6b" : "#5e7568", trim: hair.accent || "#c9404b", bottom: "#323745", socks: "#f5f5f5", sockStyle: "pair", shoes: "#4d382c" };
  }

  const cx = 24;
  const footY = 44;
  const isMale = role.sex === "m";
  const isInfant = ageStage === "infant";
  const isChild = ageStage === "child";
  const isPre = ageStage === "pre";
  const sitShift = poseId === 4 ? 3 : 0;
  const stride = poseId === 5 ? 2 : 0;

  // Stage proportions (significantly richer than v1!)
  const headW = isInfant ? 12 : 14;
  const headH = isInfant ? 10 : 12;
  const torsoW = isInfant ? 8 : isChild ? 10 : (isMale && ageStage === "adult" ? 12 : 10);
  const torsoH = isInfant ? 5 : isChild ? 7 : isPre ? 9 : 11;
  const legH = isInfant ? 3 : isChild ? 6 : isPre ? 8 : (isMale ? 10 : 9);
  const totalH = headH + torsoH + legH;
  const headY = footY - totalH + sitShift;
  const headX = cx - Math.floor(headW / 2);
  const torsoX = cx - Math.floor(torsoW / 2);
  const torsoY = headY + headH;
  const legY = torsoY + torsoH;

  // --------------------------------------------------------------------------
  // LAYER 1: BACK WINGS, HALO & TAIL (UNIVERSAL PARAMETERIZED SPECIES LAYER)
  // --------------------------------------------------------------------------
  const wings = (wearDrawnOutfit && realOutfit.wingsOverride) || role.wings || "none";
  if (wings !== "none") {
    const wc = (wearDrawnOutfit && realOutfit.wingColorOverride) || role.wingColor || (wings === "angel" ? "#f5f7fc" : wings === "fairy" ? "#b8f0ff" : "#2b1d36");
    const wh = shadeHex(wc, 0.25);
    for (const side of [-1, 1]) {
      const wx = side < 0 ? torsoX - 8 : torsoX + torsoW + 1;
      if (wings === "angel" || wings === "fairy") {
        sp.rect(wx + (side < 0 ? 1 : 0), torsoY - 1, 7, 4, wc);
        sp.rect(wx + (side < 0 ? 2 : 0), torsoY + 3, 5, 4, wc);
        sp.rect(wx + (side < 0 ? 3 : 0), torsoY + 7, 3, 2, wh);
      } else {
        // demon / bat wing silhouette
        sp.rect(wx + (side < 0 ? 0 : 1), torsoY - 2, 7, 3, wc);
        sp.rect(wx + (side < 0 ? 1 : 1), torsoY + 1, 5, 4, wc);
        sp.px(wx + (side < 0 ? 0 : 7), torsoY - 3, wc);
      }
    }
  }

  const tailKind = (wearDrawnOutfit && realOutfit.tailOverride) || role.tail || "none";
  if (tailKind === "fox_white_star" || tailKind === "fluffy") {
    const tc = (wearDrawnOutfit && realOutfit.tailColorOverride) || role.tailColor || "#eff3f7";
    const tip = role.tailTipColor || "#ffffff";
    const ty = legY - 2;
    sp.rect(cx + 5, ty - 4, 8, 6, tc);
    sp.rect(cx + 8, ty - 6, 7, 5, tip);
    sp.rect(cx + 6, ty + 1, 7, 2, shadeHex(tc, -0.2));
    if (tailKind === "fox_white_star") {
      sp.px(cx + 11, ty - 4, "#4cc2e0"); sp.px(cx + 10, ty - 3, "#4cc2e0"); sp.px(cx + 12, ty - 3, "#4cc2e0");
    }
  } else if (tailKind === "shark_blue" || tailKind === "shark") {
    const tc = (wearDrawnOutfit && realOutfit.tailColorOverride) || role.tailColor || "#3874bd";
    const ty = legY - 1;
    sp.rect(cx + 5, ty - 2, 7, 4, tc);
    sp.rect(cx + 6, ty + 1, 5, 1, "#dce8f5");
    sp.rect(cx + 11, ty - 5, 3, 4, tc);
    sp.rect(cx + 11, ty + 1, 3, 3, tc);
  } else if (tailKind === "cat_thin" || tailKind === "demon_spade" || tailKind === "dragon") {
    const tc = (wearDrawnOutfit && realOutfit.tailColorOverride) || role.tailColor || hair.main;
    const ty = legY - 1;
    sp.line(cx + 5, ty, cx + 11, ty - 3, tc);
    sp.line(cx + 11, ty - 3, cx + 13, ty - 7, tc);
    if (tailKind === "demon_spade") {
      sp.rect(cx + 12, ty - 9, 3, 3, role.tailTipColor || "#c92b42");
    } else if (tailKind === "dragon") {
      sp.rect(cx + 5, ty - 1, 7, 3, tc);
      sp.rect(cx + 11, ty - 4, 3, 3, role.tailTipColor || tc);
    }
  }

  // Back props behind hair/body (e.g. Joi's slung Type 95 rifle & red plaid scarf tails!)
  if (accessories.includes("joi_rifle_back")) {
    // Slung Type 95 rifle stock peeking above left shoulder & barrel below right hip!
    sp.rect(torsoX - 3, torsoY - 1, 3, 3, "#262830");
    sp.px(torsoX - 2, torsoY - 1, "#484e5c");
    sp.line(torsoX + torsoW, torsoY + torsoH - 4, torsoX + torsoW + 4, torsoY + torsoH + 2, "#24262e");
    sp.line(torsoX + torsoW + 1, torsoY + torsoH - 4, torsoX + torsoW + 5, torsoY + torsoH + 2, "#3a3e4a");
    sp.px(torsoX + torsoW + 4, torsoY + torsoH + 2, "#1a1c22");
  }
  if (accessories.includes("joi_scarf_plaid")) {
    // Trailing crimson-plaid winter scarf ends fluttering behind both shoulders!
    sp.rect(torsoX - 4, torsoY + 1, 3, 5, "#9c1d27");
    sp.px(torsoX - 3, torsoY + 2, "#6b1018"); sp.px(torsoX - 2, torsoY + 4, "#d4444e");
    sp.rect(torsoX + torsoW + 1, torsoY + 1, 4, 7, "#9c1d27");
    sp.rect(torsoX + torsoW + 2, torsoY + 2, 1, 5, "#6b1018");
    sp.px(torsoX + torsoW + 1, torsoY + 3, "#d4444e"); sp.px(torsoX + torsoW + 3, torsoY + 5, "#d4444e");
    sp.rect(torsoX + torsoW + 2, torsoY + 7, 3, 2, "#7d151e");
  }

  // --------------------------------------------------------------------------
  // LAYER 2: BACK HAIR SILHOUETTE (PER-OUTFIT HAIR SUPPORT!)
  // --------------------------------------------------------------------------
  const backLen = isInfant ? 5 : (
    hair.style === "long_straight" || hair.style === "long_wavy" || hair.style === "long_with_braid" || hair.style === "long_male" || hair.style === "joi_long"
      ? torsoH + 10
      : hair.style === "med_bob" || hair.style === "med_messy" || hair.style === "half_up" || hair.style === "half_up_male" || hair.style === "joi_bob"
      ? torsoH + 3
      : 6
  );

  if (hair.style === "joi_bob") {
    // Joi's signature chin-length feathered black-to-rose-crimson bob!
    const bobH = isInfant ? 6 : 11;
    const midCol = mixHex(hair.main, hair.accent, 0.55);
    const tipHi = hair.accentHi || shadeHex(hair.accent, 0.16);
    sp.rect(headX - 2, headY + 3, headW + 4, bobH, hair.sh);
    sp.rect(headX - 1, headY + 3, headW + 2, 5, hair.main);
    sp.rect(headX - 2, headY + 7, headW + 4, 2, midCol);
    sp.rect(headX - 2, headY + 9, headW + 4, 3, hair.accent);
    // Feathered softly flared chin-level rose tips
    sp.rect(headX - 2, headY + 11, 3, 2, hair.accent);
    sp.px(headX - 2, headY + 12, tipHi);
    sp.rect(headX + headW - 1, headY + 11, 3, 2, hair.accent);
    sp.px(headX + headW + 1, headY + 12, tipHi);
    sp.px(headX + 1, headY + 12, midCol);
    sp.px(headX + headW - 2, headY + 12, midCol);
  } else if (hair.style === "joi_long") {
    // Joi's Snow/Winter long sweeping black-to-rose-crimson hair billowing gracefully around coat!
    const fullLen = isInfant ? 6 : isChild ? torsoH + 5 : isPre ? torsoH + 8 : torsoH + 12;
    const midCol = mixHex(hair.main, hair.accent, 0.52);
    const tipHi = hair.accentHi || shadeHex(hair.accent, 0.16);
    // Upper dark back hair hugging shoulders cleanly
    sp.rect(headX - 2, headY + 3, headW + 4, Math.min(fullLen, 10), hair.main);
    sp.rect(headX - 2, headY + 8, headW + 4, Math.max(3, fullLen - 8), hair.sh);
    if (!isInfant) {
      const flare = (isChild || isPre) ? 0 : 1;
      // Smooth plum-rose mid transition
      sp.rect(headX - 2 - flare, headY + 12, headW + 4 + flare * 2, 4, midCol);
      // Graceful tapered rose-crimson lower hair flaring gently below waist
      sp.rect(headX - 2 - flare, headY + 15, headW + 4 + flare * 2, Math.max(4, fullLen - 15), hair.accent);
      if (flare > 0) {
        sp.rect(headX - 4, headY + 19, 2, Math.max(3, fullLen - 20), hair.accent);
        sp.rect(headX + headW + 2, headY + 19, 2, Math.max(3, fullLen - 20), hair.accent);
      }
      sp.rect(headX - 2 - flare, headY + 17, 1, Math.max(3, fullLen - 18), tipHi);
      sp.rect(headX + headW + 1 + flare, headY + 17, 1, Math.max(3, fullLen - 18), tipHi);
      // Wispy pointed rose tips at bottom hem
      sp.px(headX - 2 - flare, headY + fullLen, hair.accent);
      sp.px(headX - 1 - flare, headY + fullLen + 1, tipHi);
      sp.px(headX + headW + 1 + flare, headY + fullLen, hair.accent);
      sp.px(headX + headW + flare, headY + fullLen + 1, tipHi);
    }
  } else if (["long_straight", "long_wavy", "long_with_braid", "long_male", "med_bob", "med_messy", "half_up", "half_up_male"].includes(hair.style)) {
    sp.rect(headX - 2, headY + 3, headW + 4, backLen, hair.sh);
    sp.rect(headX - 1, headY + 3, headW + 2, backLen - 1, hair.main);
    if (hair.style === "long_wavy") {
      // Soft wavy hem
      for (let wy = headY + 8; wy < headY + 3 + backLen; wy += 4) {
        sp.rect(headX - 3, wy, 2, 3, hair.main);
        sp.rect(headX + headW + 1, wy + 1, 2, 3, hair.main);
      }
    }
    if (hair.streakPattern === "inner") {
      // Visible inner colored hair lining along lower inner silhouette
      sp.rect(headX - 1, headY + headH, 3, Math.max(3, backLen - headH + 1), hair.accent);
      sp.rect(headX + headW - 2, headY + headH, 3, Math.max(3, backLen - headH + 1), hair.accent);
    } else if (hair.streakPattern === "tips" || hair.streakPattern === "side_tips") {
      sp.rect(headX - 1, headY + backLen - 2, headW + 2, 4, hair.accent);
    } else if (hair.streakPattern === "gradient") {
      const gy = headY + Math.floor(backLen * 0.55);
      sp.rect(headX - 1, gy, headW + 2, Math.max(3, headY + 2 + backLen - gy), hair.accent);
      sp.rect(headX - 1, gy - 2, headW + 2, 2, mixHex(hair.main, hair.accent, 0.5));
    } else if (hair.streakPattern === "helix" && hair.accent) {
      for (let hy = headY + 7; hy < headY + 2 + backLen; hy += 4) {
        const flip = ((hy - headY) >> 2) % 2 === 0;
        const hx = flip ? headX - 1 : headX + headW - 2;
        sp.rect(hx, hy, 3, 2, hair.accent);
        sp.px(hx + (flip ? 1 : 0), hy + 2, hair.accentHi || shadeHex(hair.accent, 0.16));
      }
    }
  } else if (hair.style === "twin_tails") {
    // Sculpted voluminous twin tails with pinched top tie, gentle flare & tapered tips
    for (const side of [-1, 1]) {
      const tx = side < 0 ? headX - 5 : headX + headW + 1;
      const len = torsoH + 10;
      // Pinched gather near ear
      sp.rect(side < 0 ? headX - 2 : headX + headW, headY + 3, 2, 2, hair.accent);
      // Upper wave (flaring outward)
      sp.rect(tx + (side < 0 ? 1 : 0), headY + 4, 4, 4, hair.main);
      sp.rect(tx + (side < 0 ? 0 : 0), headY + 7, 5, len - 7, hair.main);
      sp.rect(tx + (side < 0 ? 1 : 1), headY + 6, 2, 5, hair.hi);
      sp.rect(tx + (side < 0 ? 0 : 4), headY + 8, 1, len - 8, hair.sh);
      // Tapered organic tip
      sp.rect(tx + (side < 0 ? 1 : 1), headY + len, 3, 2, hair.main);
      sp.rect(tx + (side < 0 ? 2 : 1), headY + len + 2, 2, 2, hair.sh);
      if (hair.streakPattern === "tips") {
        sp.rect(tx + (side < 0 ? 0 : 0), headY + len - 3, 5, 3, hair.accent);
        sp.rect(tx + (side < 0 ? 1 : 1), headY + len, 3, 2, hair.accent);
      }
    }
  } else if (hair.style === "twin_braids") {
    // Tsukino Mito casual twin three-strand braids with red ties!
    for (const side of [-1, 1]) {
      const bx = side < 0 ? headX - 4 : headX + headW + 1;
      for (let seg = 0; seg < 4; seg++) {
        sp.rect(bx + (seg % 2), headY + 6 + seg * 3, 3, 3, seg % 2 === 0 ? hair.main : hair.sh);
      }
      sp.rect(bx, headY + 18, 3, 2, "#d94352");
      sp.rect(bx + 1, headY + 20, 2, 3, hair.main);
    }
  } else if (hair.style === "side_pony_right" || hair.style === "side_pony_left") {
    // Sculpted asymmetrical side ponytail with curved flow & tapered tip!
    const onRightViewer = hair.style === "side_pony_right";
    const px = onRightViewer ? headX + headW : headX - 5;
    sp.rect(onRightViewer ? headX + headW - 1 : headX - 1, headY + 3, 2, 2, hair.accent);
    sp.rect(px + (onRightViewer ? 0 : 1), headY + 4, 4, 4, hair.main);
    sp.rect(px + (onRightViewer ? 1 : -1), headY + 7, 5, torsoH + 4, hair.main);
    sp.rect(px + (onRightViewer ? 2 : 0), headY + 6, 2, 5, hair.hi);
    sp.rect(px + (onRightViewer ? 5 : -1), headY + 8, 1, torsoH + 3, hair.sh);
    sp.rect(px + (onRightViewer ? 2 : 0), headY + torsoH + 11, 3, 2, hair.main);
    sp.rect(px + (onRightViewer ? 3 : 1), headY + torsoH + 13, 2, 2, hair.sh);
  } else if (hair.style === "high_pony") {
    // Clean sweeping high ponytail emerging behind crown WITHOUT blocking pointed ears!
    sp.rect(headX + headW, headY + 1, 4, 3, hair.main);
    sp.rect(headX + headW + 2, headY + 3, 4, 11, hair.main);
    sp.rect(headX + headW + 3, headY + 5, 2, 4, hair.hi);
    sp.rect(headX + headW + 5, headY + 6, 1, 8, hair.sh);
    sp.rect(headX + headW + 3, headY + 14, 2, 3, hair.sh);
  } else if (hair.style === "updo_bun") {
    // Rounded classical New Year updo bun on crown
    sp.rect(cx - 4, headY - 5, 8, 5, hair.main);
    sp.rect(cx - 3, headY - 6, 6, 1, hair.main);
    sp.rect(cx - 2, headY - 4, 4, 2, hair.hi);
  } else if (hair.style === "odango" || hair.style === "cat_buns") {
    // Rounded odango buns OR pointed cat-ear buns on top corners
    for (const side of [-1, 1]) {
      const bx = side < 0 ? headX - 1 : headX + headW - 4;
      if (hair.style === "cat_buns") {
        // Pointed cat-ear shaped hair buns!
        sp.rect(bx, headY - 3, 5, 4, hair.main);
        sp.rect(bx + 1, headY - 5, 3, 2, hair.main);
        sp.px(bx + 2, headY - 6, hair.hi);
        sp.rect(bx + 1, headY - 3, 2, 2, hair.accent);
      } else {
        // Rounded twin odango buns with gold band!
        sp.rect(bx + 1, headY - 4, 3, 4, hair.main);
        sp.rect(bx, headY - 3, 5, 3, hair.main);
        sp.rect(bx + 1, headY - 3, 2, 1, hair.hi);
        sp.rect(bx + 1, headY, 3, 1, "#f5ce6e");
      }
    }
    sp.rect(headX - 1, headY + 4, headW + 2, 9, hair.main);
    if (hair.streakPattern === "inner" || hair.streakPattern === "gradient") {
      sp.rect(headX - 1, headY + 10, 3, 4, hair.accent);
      sp.rect(headX + headW - 2, headY + 10, 3, 4, hair.accent);
    }
  } else if (hair.style === "short_asym") {
    // Hazel's asymmetrical short/mid cut: viewer's LEFT side has a tucked short lock with green inner streak,
    // while viewer's RIGHT side carries the signature single helical spiral drill!
    sp.rect(headX - 1, headY + 4, headW + 2, 10, hair.sh);
    sp.rect(headX, headY + 4, headW, 9, hair.main);
    sp.rect(headX - 2, headY + 6, 3, 7, hair.main);
    sp.rect(headX, headY + 9, 2, 4, hair.accent);
  }

  // Sit stool for poseId === 4
  if (poseId === 4) {
    sp.rect(cx - 8, footY - 6, 16, 3, "#8c6240");
    sp.rect(cx - 7, footY - 3, 2, 3, "#593b24");
    sp.rect(cx + 5, footY - 3, 2, 3, "#593b24");
  }

  // Back sheer swallowtail train for Joi's 2019 Flowers official dress (behind legs!)
  if (body.style === "joi_flowers_dress" && !isInfant) {
    const trainH = Math.min(legH - 2, 6);
    // Viewer's left sheer rose-pink back tail
    sp.rect(torsoX - 3, legY - 1, 4, trainH, "#cc8aa0");
    sp.rect(torsoX - 2, legY - 1, 3, trainH - 1, "#d99eb2");
    sp.px(torsoX - 2, legY + 1, "#fff0f6"); sp.px(torsoX - 1, legY + 3, "#f7d4e2");
    sp.rect(torsoX - 2, legY + trainH - 1, 3, 1, "#b36c84");
    // Viewer's right sheer rose-pink back tail
    sp.rect(torsoX + torsoW - 1, legY - 1, 4, trainH, "#cc8aa0");
    sp.rect(torsoX + torsoW - 1, legY - 1, 3, trainH - 1, "#d99eb2");
    sp.px(torsoX + torsoW + 1, legY + 1, "#fff0f6"); sp.px(torsoX + torsoW, legY + 3, "#f7d4e2");
    sp.rect(torsoX + torsoW - 1, legY + trainH - 1, 3, 1, "#b36c84");
  }

  // --------------------------------------------------------------------------
  // LAYER 3: LEGS, SOCKS (PAIR / KNEE-HIGH / ASYMMETRIC LEG RING / BAREFOOT) & SHOES
  // --------------------------------------------------------------------------
  const isTrousers = isMale || body.style === "onesie" || (body.style === "overalls" && isMale && body.sockStyle !== "knee_high");
  const lLegX = cx - 4 - stride, rLegX = cx + 1 + stride;

  if (isInfant) {
    sp.rect(cx - 4, legY, 3, 3, body.shoes);
    sp.rect(cx + 1, legY, 3, 3, body.shoes);
  } else {
    const drawSingleLeg = (lx, isRightViewer) => {
      if (poseId === 4) {
        // Seated knees
        sp.rect(lx, legY, 3, Math.max(2, legH - 2), isTrousers ? body.bottom : (body.sockStyle === "snow_boots" ? body.socks : role.skin));
        sp.rect(lx, footY - 2, 3, 2, body.shoes);
        return;
      }
      if (body.sockStyle === "barefoot") {
        // Kuzuha barefoot!
        sp.rect(lx, legY, 3, Math.floor(legH * 0.55), body.bottom);
        sp.rect(lx, legY + Math.floor(legH * 0.55), 3, legH - Math.floor(legH * 0.55), role.skin);
        return;
      }
      if (body.sockStyle === "snow_boots") {
        // Joi 2020 Snow: Pure white winter tights + tall chestnut-brown fur-cuff boots with white bunny bow!
        const bootTop = legY + 3;
        sp.rect(lx, legY, 3, bootTop - legY, body.socks || "#f8f4f2");
        sp.px(lx + (isRightViewer ? 2 : 0), legY + 1, "#e6dedc");
        sp.rect(lx, bootTop, 3, 1, "#dfd0bc"); // Cream fold-over cuff
        sp.rect(lx, bootTop + 1, 3, Math.max(2, legY + legH - 2 - bootTop), body.shoes || "#7a5748");
        sp.px(lx + 1, bootTop + 2, "#9c7664"); // Warm boot highlight
        sp.px(lx + 1, legY + legH - 3, "#fbf8f4"); // Tiny bunny bow accent on ankle
        sp.rect(lx, legY + legH - 1, 3, 1, "#4d352c"); // Dark sole
        return;
      }
      if (body.sockStyle === "joi_military_socks") {
        // Joi 2018 Military: Bare thighs + dark translucent charcoal over-the-knee socks + forest-green boots with yellow ribbon laces!
        sp.rect(lx, legY, 3, 2, role.skin);
        sp.rect(lx, legY + 2, 3, Math.max(2, legH - 4), body.socks || "#473f42");
        sp.px(lx + 1, legY + 3, "#5e5458");
        sp.rect(lx, legY + legH - 2, 3, 2, body.shoes || "#35574e");
        sp.rect(lx, legY + legH - 2, 3, 1, "#ebd278"); // Signature yellow ribbon bow laces!
        sp.px(lx + 1, legY + legH - 1, "#203630");
        return;
      }
      if (body.sockStyle === "joi_flowers_socks") {
        // Joi 2019 Flowers: Bare legs + white lacy garter on character's left thigh (viewer's right) + bow ankle socks + black strap sandals!
        sp.rect(lx, legY, 3, legH - 3, role.skin);
        if (isRightViewer) {
          sp.rect(lx, legY + 2, 3, 1, "#ffffff"); // White lacy garter clearly below white petticoat!
          sp.rect(lx, legY + 3, 3, 1, "#8a365a"); // Berry garter ribbon
          sp.px(lx + 3, legY + 3, "#8a365a"); sp.px(lx + 3, legY + 4, "#b8587a"); // Hanging bow tail
        }
        sp.rect(lx, legY + legH - 3, 3, 2, "#faf7fa"); // Ruffled white ankle socks
        sp.px(lx + (isRightViewer ? 2 : 0), legY + legH - 3, "#6c4e66"); // Plum-pink ankle ribbon
        sp.rect(lx, legY + legH - 1, 3, 1, "#261f26"); // Black platform sandal
        sp.px(lx + 1, legY + legH - 2, "#8a365a"); // Berry sandal V-strap
        return;
      }
      if (isTrousers) {
        sp.rect(lx, legY, 3, legH - 2, body.bottom);
        sp.rect(lx, legY + legH - 2, 3, 2, body.shoes);
      } else {
        // Female skirt legs: skin thigh + sockStyle (knee_high / asym_right / pair)
        const sockStart = body.sockStyle === "knee_high"
          ? legY + 2
          : body.sockStyle === "asym_right"
          ? (isRightViewer ? legY + 2 : legY + legH - 4)
          : legY + legH - 4;
        sp.rect(lx, legY, 3, legH - 2, role.skin);
        sp.rect(lx, sockStart, 3, Math.max(1, legY + legH - 2 - sockStart), body.socks);
        if (body.legRing && !isRightViewer) sp.rect(lx, legY + 2, 3, 1, "#262d3b"); // Fubuki leg ring!
        sp.rect(lx, legY + legH - 2, 3, 2, body.shoes);
      }
    };
    drawSingleLeg(lLegX, false);
    drawSingleLeg(rLegX, true);
  }

  // --------------------------------------------------------------------------
  // LAYER 4: TORSO & HIGH-DETAIL REAL OUTFITS
  // --------------------------------------------------------------------------
  sp.rect(torsoX, torsoY, torsoW, torsoH, body.top);

  const drawSkirt = (y, h) => {
    sp.rect(torsoX - 2, y, torsoW + 4, h, body.bottom);
    sp.rect(torsoX - 1, y, torsoW + 2, 1, shadeHex(body.bottom, -0.2));
    // Pleat shading lines
    for (let px = torsoX; px < torsoX + torsoW; px += 3) sp.rect(px, y + 1, 1, h - 1, shadeHex(body.bottom, -0.18));
    if (body.skirtPlaid) {
      sp.rect(torsoX - 2, y + h - 2, torsoW + 4, 1, body.skirtPlaid);
      for (let px = torsoX + 1; px < torsoX + torsoW; px += 3) sp.px(px, y + 2, body.skirtPlaid);
    }
  };

  if (body.style === "vest_tie") {
    // White shirt + V-neck knit vest + tie + pleated skirt (Hazel's real initial outfit!)
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top2); // Knit vest
    sp.rect(cx - 2, torsoY, 4, 3, body.top);            // White shirt V-collar
    sp.rect(cx - 1, torsoY + 1, 2, 5, body.trim);       // Tie
    sp.rect(torsoX, torsoY + torsoH - 5, torsoW, 1, shadeHex(body.top2, -0.22));
    if (!isMale && !isInfant) drawSkirt(torsoY + torsoH - 4, 5);
  } else if (body.style === "naval_coat_dress") {
    // Double-breasted academy/military coat dress + gold buttons + belt + white/green waist sash (Hazel's real Linhai uniform!)
    sp.rect(torsoX - 1, torsoY, torsoW + 2, torsoH + 2, body.top2);
    sp.rect(cx - 3, torsoY, 6, 3, body.top);            // White sailor-style lapel collar
    sp.rect(cx - 1, torsoY + 1, 2, 2, body.collarBow || "#1e2029");
    sp.px(torsoX + 2, torsoY + 4, body.trim); sp.px(torsoX + torsoW - 3, torsoY + 4, body.trim); // Gold double-breasted buttons
    sp.rect(torsoX - 1, torsoY + 6, torsoW + 2, 2, body.beltColor || "#1f222b"); // Waist belt
    sp.rect(torsoX - 2, torsoY + torsoH - 3, torsoW + 4, 5, body.bottom); // Coat dress flare
    sp.rect(torsoX - 2, torsoY + torsoH + 1, torsoW + 4, 1, body.top);    // White hem trim
    sp.rect(cx + 1, torsoY + 6, 3, 5, body.top);        // White waist sash
    if (body.sashCross) sp.px(cx + 2, torsoY + 8, body.sashCross);
  } else if (body.style === "sleeveless_dress" || body.style === "gothic_dress" || body.style === "chinese_dress") {
    // Pure baby-doll sleeveless dress / Gothic Lolita dress / Qipao dress (with automatic contour & sash so solid whites/blacks never flatten!)
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top);
    if (body.style === "gothic_dress") {
      sp.rect(cx - 1, torsoY + 1, 2, 2, body.trim);
      sp.rect(torsoX - 2, torsoY + torsoH - 4, torsoW + 4, 5, body.bottom || body.top);
      sp.rect(torsoX + 1, torsoY + 2, torsoW - 2, 4, body.top2);
      sp.rect(torsoX - 2, torsoY + torsoH, torsoW + 4, 1, body.trim);
    } else if (body.style === "chinese_dress") {
      const qTrim = !hexNear(body.trim, body.top) ? body.trim : "#e8c468";
      const qWaist = !hexNear(body.top2, body.top) ? body.top2 : qTrim;
      const skirtC = body.bottom || body.top;
      sp.rect(cx - 2, torsoY, 4, 1, qTrim); // Mandarin collar rim
      sp.line(torsoX + 2, torsoY + 1, torsoX + torsoW - 2, torsoY + 3, qTrim);
      sp.rect(torsoX, torsoY + 5, torsoW, 1, qWaist);
      sp.rect(torsoX - 1, torsoY + torsoH - 4, torsoW + 2, 6, skirtC);
      sp.rect(torsoX + 1, torsoY + torsoH - 2, 1, 3, shadeHex(skirtC, -0.18));
      sp.rect(torsoX + torsoW - 2, torsoY + torsoH - 2, 1, 3, shadeHex(skirtC, -0.18));
      sp.rect(torsoX - 1, torsoY + torsoH + 1, torsoW + 2, 1, qTrim);
    } else {
      // Upgraded sleeveless_dress: bare shoulder corners, ruffled collar, waist sash & pleated hem!
      if (!isMale && !isInfant) {
        sp.rect(torsoX, torsoY, 2, 2, role.skin);
        sp.rect(torsoX + torsoW - 2, torsoY, 2, 2, role.skin);
      }
      const trimCol = !hexNear(body.trim, body.top) ? body.trim : (!hexNear(body.top2, body.top) ? body.top2 : shadeHex(body.top, -0.22));
      const waistCol = (body.beltColor && !hexNear(body.beltColor, body.top)) ? body.beltColor : trimCol;
      const skirtC = body.bottom || body.top;
      const hemCol = !hexNear(body.top2, skirtC) ? body.top2 : trimCol;
      sp.rect(cx - 2, torsoY, 4, 1, trimCol);
      sp.rect(cx - 1, torsoY + 1, 2, 2, trimCol);
      sp.rect(torsoX + 1, torsoY + 2, 1, 3, shadeHex(body.top, hexNear(body.top, "#ffffff", 45) ? -0.1 : 0.14));
      sp.rect(torsoX, torsoY + 5, torsoW, 1, waistCol);
      sp.rect(torsoX - 2, torsoY + torsoH - 4, torsoW + 4, 5, skirtC);
      for (let px = torsoX; px < torsoX + torsoW; px += 3) {
        sp.rect(px, torsoY + torsoH - 3, 1, 3, shadeHex(skirtC, -0.18));
      }
      sp.rect(torsoX - 2, torsoY + torsoH, torsoW + 4, 1, hemCol);
    }
  } else if (body.style === "swimsuit") {
    // E5: Two-piece ruffled swimsuit with bare shoulders, midriff & swim skirt/bikini bottom!
    const topCol = body.top || "#e65c78";
    const botCol = body.bottom || topCol;
    const trimCol = (!hexNear(body.trim, topCol) ? body.trim : null) || "#ffffff";
    sp.rect(torsoX, torsoY, torsoW, torsoH, role.skin);
    sp.rect(torsoX + 2, torsoY, 1, 2, topCol);
    sp.rect(torsoX + torsoW - 3, torsoY, 1, 2, topCol);
    sp.rect(torsoX, torsoY + 2, torsoW, 3, topCol);
    sp.rect(torsoX, torsoY + 2, torsoW, 1, trimCol);
    sp.px(cx - 1, torsoY + 3, shadeHex(topCol, -0.22));
    sp.px(cx, torsoY + 3, shadeHex(topCol, -0.22));
    sp.rect(torsoX + 1, torsoY + 5, torsoW - 2, 1, role.skinSh);
    sp.rect(torsoX - 1, torsoY + 7, torsoW + 2, torsoH - 6, botCol);
    sp.rect(torsoX - 1, torsoY + 7, torsoW + 2, 1, trimCol);
    sp.px(torsoX - 1, torsoY + 8, trimCol);
    sp.px(torsoX + torsoW, torsoY + 8, trimCol);
  } else if (body.style === "bunny_suit") {
    // E5: Strapless tuxedo corset bunny suit with white choker collar, bow tie & contoured hip cut!
    const suitCol = body.top || "#24222c";
    const suitHi = shadeHex(suitCol, hexNear(suitCol, "#ffffff", 45) ? -0.14 : 0.18);
    const suitSh = shadeHex(suitCol, -0.22);
    const bowCol = (!hexNear(body.trim, suitCol) ? body.trim : null) || "#d9384a";
    const bustBorder = hexNear(suitCol, "#ffffff", 45) ? bowCol : "#ffffff";
    sp.rect(torsoX, torsoY, torsoW, 2, role.skin);
    sp.rect(cx - 2, torsoY, 4, 1, "#ffffff");
    sp.rect(cx - 1, torsoY + 1, 2, 1, bowCol);
    sp.rect(torsoX + 1, torsoY + 2, torsoW - 2, torsoH - 3, suitCol);
    sp.rect(torsoX + 1, torsoY + 2, torsoW - 2, 1, bustBorder);
    sp.rect(torsoX + 2, torsoY + 3, 1, torsoH - 5, suitHi);
    sp.rect(torsoX + torsoW - 3, torsoY + 3, 1, torsoH - 5, suitSh);
    sp.rect(torsoX + 1, torsoY + torsoH - 4, torsoW - 2, 1, suitSh);
    sp.rect(torsoX - 1, torsoY + torsoH - 3, torsoW + 2, 3, suitCol);
    sp.px(torsoX - 1, torsoY + torsoH - 1, role.skin);
    sp.px(torsoX + torsoW, torsoY + torsoH - 1, role.skin);
  } else if (body.style === "hoodie_f") {
    const innerCol = body.top;
    const outerCol = body.top2 || innerCol;
    const sameOuter = hexNear(outerCol, innerCol, 26);
    const zipCol = !hexNear(body.trim, outerCol) ? body.trim : "#eaeef5";
    if (!sameOuter) {
      sp.rect(torsoX, torsoY, torsoW, torsoH - 2, outerCol);
      sp.rect(cx - 2, torsoY, 4, torsoH - 3, innerCol);
      sp.rect(torsoX + 1, torsoY + 1, 1, torsoH - 4, zipCol);
      sp.rect(torsoX + torsoW - 2, torsoY + 1, 1, torsoH - 4, zipCol);
    } else {
      sp.rect(torsoX, torsoY, torsoW, torsoH - 2, outerCol);
      sp.rect(torsoX + 1, torsoY, torsoW - 2, 2, zipCol);
      sp.rect(cx - 2, torsoY + 2, 1, 3, zipCol);
      sp.rect(cx + 1, torsoY + 2, 1, 3, zipCol);
      sp.rect(torsoX + 2, torsoY + torsoH - 5, torsoW - 4, 2, shadeHex(outerCol, -0.18));
    }
    if (!isMale && !isInfant) drawSkirt(torsoY + torsoH - 3, 4);
  } else if (body.style === "tshirt_casual" || body.style === "jacket_m" || body.style === "suit_m" || body.style === "armor_knight") {
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top);
    if (body.style === "suit_m") {
      sp.rect(torsoX, torsoY, torsoW, torsoH, body.top2);
      sp.rect(cx - 2, torsoY, 4, torsoH - 2, body.top);
      sp.rect(cx - 1, torsoY + 1, 2, 5, body.trim);
      sp.px(torsoX + 2, torsoY + 3, shadeHex(body.top2, 0.2));
      sp.px(torsoX + torsoW - 3, torsoY + 3, shadeHex(body.top2, 0.2));
      sp.rect(torsoX, torsoY + torsoH - 3, torsoW, 1, shadeHex(body.top2, -0.22));
    } else if (body.style === "jacket_m") {
      sp.rect(torsoX, torsoY, torsoW, torsoH, body.top2);
      sp.rect(cx - 2, torsoY, 4, torsoH, body.top);
      sp.rect(torsoX, torsoY + torsoH - 1, torsoW, 1, body.trim);
    } else if (body.style === "armor_knight") {
      sp.rect(torsoX - 1, torsoY, torsoW + 2, torsoH, body.top2);
      sp.rect(cx - 2, torsoY + 1, 4, torsoH - 2, body.top);
      sp.rect(torsoX - 1, torsoY + 1, torsoW + 2, 1, body.trim);
      sp.rect(torsoX - 1, torsoY + torsoH - 2, torsoW + 2, 2, body.trim);
    } else {
      sp.rect(torsoX + 1, torsoY + 2, torsoW - 2, 2, body.trim);
      if (!isMale && !isInfant) drawSkirt(torsoY + torsoH - 3, 4);
    }
  } else if (body.style === "blazer" || body.style === "cardigan" || body.style === "jacket_f") {
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top2);
    // Open V-front showing inner shirt
    sp.rect(cx - 2, torsoY, 4, torsoH - 2, body.top);
    sp.rect(cx - 3, torsoY, 6, 2, body.top);
    // Tie / Ribbon
    sp.rect(cx - 1, torsoY + 1, 2, 4, body.trim);
    if (body.tieStar) sp.px(cx - 1, torsoY + 2, body.tieStar); // Hazel's star tie!
    if (body.chestPins) {
      // Tsukino Mito's twin red-white chest hairpins!
      sp.rect(torsoX + 1, torsoY + 3, 2, 1, "#d94352");
      sp.rect(torsoX + 1, torsoY + 4, 2, 1, "#ffffff");
    }
    if (!isMale && !isInfant) drawSkirt(torsoY + torsoH - 4, 5);
  } else if (body.style === "shirt_tie") {
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top);
    sp.rect(cx - 1, torsoY + 1, 2, 5, body.top2);
    sp.px(cx - 1, torsoY + 2, body.trim);
    drawSkirt(torsoY + torsoH - 4, 5);
  } else if (body.style === "cake_dress") {
    // Hazel Cherry Cream Cake dress: fluffy layered cream & pink frills + waist sash & skirt pleats
    const beltC = (body.beltColor && !hexNear(body.beltColor, body.top2)) ? body.beltColor : (!hexNear(body.trim, body.top2) ? body.trim : shadeHex(body.top2, -0.22));
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top2);
    sp.rect(cx - 2, torsoY + 1, 4, 4, body.top);
    sp.rect(cx - 1, torsoY + 2, 2, 2, body.trim);
    sp.rect(torsoX, torsoY + 5, torsoW, 1, beltC);
    sp.rect(torsoX - 3, torsoY + torsoH - 5, torsoW + 6, 6, body.bottom);
    for (let px = torsoX - 1; px < torsoX + torsoW + 2; px += 3) sp.rect(px, torsoY + torsoH - 4, 1, 3, shadeHex(body.bottom, -0.14));
    sp.rect(torsoX - 3, torsoY + torsoH - 2, torsoW + 6, 1, body.top2);
    for (let cx2 = torsoX - 1; cx2 < torsoX + torsoW + 2; cx2 += 3) sp.px(cx2, torsoY + torsoH - 1, body.trim);
  } else if (body.style === "maid") {
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top);
    sp.rect(torsoX + 2, torsoY + 1, torsoW - 4, torsoH, body.top2); // White apron
    sp.rect(torsoX - 2, torsoY + torsoH - 4, torsoW + 4, 5, body.top);
    sp.rect(torsoX - 1, torsoY + torsoH - 4, torsoW + 2, 4, body.top2);
    sp.rect(torsoX - 2, torsoY + torsoH, torsoW + 4, 1, "#ffffff"); // Lace hem
  } else if (body.style === "idol" || body.style === "pirate") {
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top2);
    sp.rect(cx - 2, torsoY, 4, torsoH - 2, body.top);
    sp.rect(torsoX, torsoY + 2, torsoW, 1, body.trim);
    sp.rect(torsoX, torsoY + torsoH - 5, torsoW, 1, body.trim);
    drawSkirt(torsoY + torsoH - 4, 5);
  } else if (body.style === "sailor" || body.style === "sailor_scarf") {
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top);
    sp.rect(torsoX, torsoY, torsoW, 3, body.top2); // Sailor collar
    sp.rect(torsoX, torsoY + 2, torsoW, 1, body.trim);
    sp.rect(cx - 1, torsoY + 3, 2, 3, body.trim); // Scarf / ribbon
    drawSkirt(torsoY + torsoH - 4, 5);
  } else if (body.style === "kimono" || body.style === "kimono_m") {
    sp.rect(torsoX - 1, torsoY, torsoW + 2, torsoH + 4, body.top);
    // Diagonal kimono collar (left over right!)
    sp.line(torsoX + 1, torsoY, cx + 2, torsoY + 4, body.top2);
    sp.line(torsoX + torsoW - 2, torsoY, cx, torsoY + 3, body.top2);
    // Broad Obi sash + gold obijime cord (auto-contrast when top2 equals top!)
    const obiCol = !hexNear(body.top2, body.top, 26) ? body.top2 : (!hexNear(body.trim, body.top, 26) ? body.trim : shadeHex(body.top, -0.26));
    sp.rect(torsoX - 1, torsoY + 5, torsoW + 2, 3, obiCol);
    sp.rect(torsoX - 1, torsoY + 6, torsoW + 2, 1, !hexNear(body.trim, obiCol) ? body.trim : "#f0d484");
  } else if (body.style === "hoodie_m") {
    // Kuzuha-style oversized jersey hoodie: main dark body, collar cowl, drawstring & pocket
    sp.rect(torsoX - 1, torsoY, torsoW + 2, torsoH + 1, body.top);
    sp.rect(torsoX + 1, torsoY, torsoW - 2, 2, body.top2); // White hood collar fold
    sp.rect(cx - 2, torsoY + 2, 1, 3, body.top2); sp.rect(cx + 1, torsoY + 2, 1, 3, body.top2); // Drawstrings
    sp.rect(cx - 1, torsoY + 1, 2, 2, body.trim); // Crimson zip/badge accent
    sp.rect(torsoX + 1, torsoY + torsoH - 3, torsoW - 2, 3, shadeHex(body.top, -0.18)); // Front kangaroo pocket
    sp.rect(torsoX - 1, torsoY + torsoH, torsoW + 2, 1, body.trim);
  } else if (body.style === "shark_hoodie") {
    sp.rect(torsoX - 1, torsoY, torsoW + 2, torsoH + 1, body.top);
    sp.rect(torsoX + 2, torsoY + 1, torsoW - 4, torsoH - 1, body.top2);
    sp.rect(cx - 1, torsoY + 2, 2, 2, body.trim);
    sp.rect(torsoX - 1, torsoY + torsoH - 1, torsoW + 2, 2, body.bottom);
  } else if (body.style === "coat_m") {
    if (!isMale && !isInfant) {
      // E3: Female tailored open coat over inner blouse & pleated skirt!
      const coatCol = body.top2 || body.top;
      const lapelTrim = !hexNear(body.trim, coatCol) ? body.trim : shadeHex(coatCol, 0.2);
      drawSkirt(torsoY + torsoH - 4, 5);
      // Left & right coat lapels/panels framing inner blouse
      sp.rect(torsoX - 1, torsoY, 4, torsoH + 2, coatCol);
      sp.rect(torsoX + torsoW - 3, torsoY, 4, torsoH + 2, coatCol);
      sp.rect(cx - 2, torsoY, 4, 6, body.top);
      sp.rect(cx - 1, torsoY + 1, 2, 3, lapelTrim);
      sp.rect(torsoX + 2, torsoY + 1, 1, torsoH, lapelTrim);
      sp.rect(torsoX + torsoW - 3, torsoY + 1, 1, torsoH, lapelTrim);
      sp.px(torsoX + 1, torsoY + 4, lapelTrim);
      sp.px(torsoX + torsoW - 2, torsoY + 4, lapelTrim);
    } else {
      sp.rect(torsoX - 1, torsoY, torsoW + 2, torsoH + 4, body.top2);
      sp.rect(cx - 2, torsoY, 4, torsoH + 2, body.top);
      sp.rect(torsoX + 1, torsoY + 1, 1, torsoH + 2, body.trim);
      sp.rect(torsoX + torsoW - 2, torsoY + 1, 1, torsoH + 2, body.trim);
    }
  } else if (body.style === "haori_suit_m") {
    // Vox Akuma: White inner suit + black-to-red gradient Edo haori + Onigiri charm!
    sp.rect(torsoX - 1, torsoY, torsoW + 2, torsoH + 3, body.top2);
    sp.rect(torsoX - 1, torsoY + torsoH - 2, torsoW + 2, 5, body.trim); // Red lower gradient of haori!
    sp.rect(cx - 2, torsoY, 4, torsoH + 1, body.top); // White suit center
    sp.rect(cx - 1, torsoY + 1, 2, 4, body.trim); // Red tie
    sp.rect(torsoX - 1, torsoY + 1, 1, torsoH + 1, body.accent2); // Gold trim
    sp.rect(torsoX + torsoW, torsoY + 1, 1, torsoH + 1, body.accent2);
    if (body.onigiri) { sp.rect(torsoX + torsoW - 2, torsoY + 7, 3, 3, "#ffffff"); sp.rect(torsoX + torsoW - 1, torsoY + 9, 2, 1, "#1c1c1c"); }
  } else if (body.style === "apron") {
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top);
    sp.rect(torsoX + 1, torsoY + 2, torsoW - 2, torsoH + 1, body.top2);
    sp.rect(torsoX + 1, torsoY, 1, 2, body.top2); sp.rect(torsoX + torsoW - 2, torsoY, 1, 2, body.top2);
    sp.rect(torsoX + 2, torsoY + 5, torsoW - 4, 1, body.trim);
    drawSkirt(torsoY + torsoH - 3, 4);
  } else if (body.style === "overalls") {
    // E4: Suspender overalls with buttons, pocket seam & skirt/shorts when female or knee_high socks!
    sp.rect(torsoX, torsoY, torsoW, torsoH, body.top);
    const bibCol = body.bottom || body.top2 || "#384664";
    const bibSh = shadeHex(bibCol, -0.18);
    const btnCol = !hexNear(body.trim, bibCol) ? body.trim : "#e8c86a";
    sp.rect(torsoX + 1, torsoY + 3, torsoW - 2, torsoH - 2, bibCol);
    sp.rect(torsoX + 1, torsoY, 2, 3, bibCol); sp.rect(torsoX + torsoW - 3, torsoY, 2, 3, bibCol);
    sp.px(torsoX + 1, torsoY + 3, btnCol); sp.px(torsoX + torsoW - 2, torsoY + 3, btnCol);
    sp.rect(torsoX + 3, torsoY + 5, torsoW - 6, 1, bibSh);
    if (!isMale && !isInfant) {
      drawSkirt(torsoY + torsoH - 4, 5);
    } else if (!isTrousers) {
      sp.rect(cx - 1, torsoY + torsoH - 1, 2, 1, role.skin);
    }
  } else if (body.style === "joi_snow_coat") {
    // Joi 2020 Snow: Oatmeal-camel winter coat + fluffy white shearling lapels/hem + cream cable-knit sweater + brown belt + cocoa mini skirt + red bow clasps!
    const coatCol = body.top2 || "#cbb59a";
    const coatSh = shadeHex(coatCol, -0.15);
    const furCol = "#fbf8f4";
    const sweaterCol = body.top || "#eaded0";
    const skirtCol = body.bottom || "#855e49";
    // Flared open coat outer silhouette
    sp.rect(torsoX - 1, torsoY, torsoW + 2, torsoH + 1, coatCol);
    sp.rect(torsoX - 2, torsoY + 6, torsoW + 4, torsoH - 5, coatCol);
    sp.rect(torsoX - 2, torsoY + 7, 1, torsoH - 6, coatSh);
    sp.rect(torsoX + torsoW + 1, torsoY + 7, 1, torsoH - 6, coatSh);
    // Fluffy white shearling lapels framing inner sweater
    sp.rect(torsoX, torsoY, 2, 4, furCol);
    sp.rect(torsoX + torsoW - 2, torsoY, 2, 4, furCol);
    // Cream cable-knit turtleneck sweater center (including ribbed high collar!)
    sp.rect(cx - 2, torsoY - 1, 4, 7, sweaterCol);
    sp.px(cx - 1, torsoY - 1, "#cfbda8"); sp.px(cx + 1, torsoY - 1, "#cfbda8");
    sp.px(cx - 1, torsoY + 1, "#cfbda8"); sp.px(cx, torsoY + 3, "#cfbda8"); sp.px(cx - 1, torsoY + 4, "#cfbda8");
    // Dark cocoa waist belt across coat waist
    sp.rect(torsoX - 1, torsoY + 5, torsoW + 2, 1, body.beltColor || "#52382c");
    // Cocoa-brown A-line mini skirt visible in center opening
    sp.rect(cx - 2, torsoY + 6, 4, torsoH - 5, skirtCol);
    sp.rect(cx - 3, torsoY + 8, 6, torsoH - 7, skirtCol);
    sp.rect(cx - 2, torsoY + 7, 1, torsoH - 7, "#5c3d2e");
    sp.rect(cx + 1, torsoY + 7, 1, torsoH - 7, "#5c3d2e");
    // Fluffy white shearling bottom hem across coat & skirt bottom!
    sp.rect(torsoX - 2, torsoY + torsoH + 1, torsoW + 4, 1, furCol);
    sp.px(torsoX - 1, torsoY + torsoH, "#ebe2d8"); sp.px(torsoX + torsoW, torsoY + torsoH, "#ebe2d8");
    // Two cute crimson bow toggle clasps on viewer's right lower coat edge!
    sp.rect(torsoX + torsoW - 1, torsoY + 7, 2, 1, "#9c1e2a"); sp.px(torsoX + torsoW, torsoY + 7, "#f5e2d6");
    sp.rect(torsoX + torsoW - 1, torsoY + 9, 2, 1, "#9c1e2a"); sp.px(torsoX + torsoW, torsoY + 9, "#f5e2d6");
  } else if (body.style === "joi_military_romper") {
    // Joi 2018 Military: Tactical forest-green V-neck collared romper shorts + dark inner camisole + diagonal rifle sling + butter-yellow waist bow!
    const green = body.top || "#3f6359";
    const greenHi = "#598074";
    const greenSh = "#28423b";
    sp.rect(torsoX, torsoY, torsoW, 6, green);
    sp.px(torsoX + 1, torsoY + 3, greenHi); sp.px(torsoX + torsoW - 2, torsoY + 2, greenHi);
    sp.rect(torsoX, torsoY + 4, torsoW, 1, greenSh);
    // Open shirt collar & deep V-neck showing fair skin + dark inner camisole
    sp.rect(cx - 2, torsoY, 1, 2, greenHi); sp.rect(cx + 1, torsoY, 1, 2, greenHi);
    sp.rect(cx - 1, torsoY, 2, 2, role.skin);
    sp.rect(cx - 1, torsoY + 2, 2, 2, "#262328");
    // Fitted romper shorts with subtle camo patches & distinct center crotch notch!
    sp.rect(torsoX - 1, torsoY + 6, torsoW + 2, torsoH - 5, green);
    sp.px(torsoX, torsoY + 7, "#5e7d6c"); sp.px(torsoX + torsoW - 2, torsoY + 8, "#5e7d6c");
    sp.rect(torsoX - 1, torsoY + torsoH, torsoW + 2, 1, greenSh);
    sp.rect(cx - 1, torsoY + torsoH, 2, 1, role.skin); // Clean shorts separation notch!
    // Diagonal black tactical rifle strap across chest (leaving V-neck open & crisp!)
    sp.line(torsoX, torsoY, torsoX + torsoW - 1, torsoY + 5, body.sashCross || "#222026");
    // Iconic butter-yellow waist ribbon belt + prominent center butterfly bow + hanging tails!
    const belt = body.beltColor || "#ecd274";
    sp.rect(torsoX - 1, torsoY + 5, torsoW + 2, 1, belt);
    sp.rect(cx - 2, torsoY + 5, 4, 2, "#f5de8a");
    sp.px(cx - 1, torsoY + 6, "#c49e40");
    sp.rect(cx - 1, torsoY + 7, 1, 2, belt);
    sp.rect(cx, torsoY + 7, 1, 2, "#f5de8a");
  } else if (body.style === "joi_flowers_dress") {
    // Joi 2019 Flowers: Halter-neck off-shoulder pleated berry-burgundy dress + large pink chest bow + scalloped black hem + crisp white ruffled petticoat!
    const berry = body.top || "#8c375b";
    const berryHi = "#b04e78";
    const berrySh = "#5c1f3a";
    const bowPink = body.collarBow || "#e69cad";
    // Bare exposed upper shoulders!
    sp.rect(torsoX, torsoY, torsoW, 2, role.skin);
    // Mandarin halter neckband with pale pink piping
    sp.rect(cx - 2, torsoY, 4, 1, berrySh);
    sp.px(cx - 1, torsoY, "#f5ccd6"); sp.px(cx, torsoY, "#f5ccd6");
    // Narrow halter upper bodice widening into flared pleated berry A-line skirt
    sp.rect(torsoX + 1, torsoY + 1, torsoW - 2, 3, berry);
    sp.rect(torsoX, torsoY + 3, torsoW, 3, berry);
    sp.rect(torsoX - 1, torsoY + 5, torsoW + 2, 3, berry);
    sp.rect(torsoX - 2, torsoY + 7, torsoW + 4, torsoH - 7, berry);
    // Soft vertical dress pleats
    sp.rect(torsoX, torsoY + 5, 1, torsoH - 6, berryHi);
    sp.rect(cx, torsoY + 5, 1, torsoH - 6, berryHi);
    sp.rect(torsoX + torsoW - 1, torsoY + 5, 1, torsoH - 6, berrySh);
    sp.rect(torsoX - 1, torsoY + 7, 1, torsoH - 8, berrySh);
    // Iconic large pastel-pink chest ribbon bow with twin hanging tails!
    sp.rect(cx - 2, torsoY + 1, 4, 2, bowPink);
    sp.px(cx - 2, torsoY + 1, "#fad2dc"); sp.px(cx + 1, torsoY + 1, "#fad2dc");
    sp.px(cx - 1, torsoY + 2, "#c26c82");
    sp.rect(cx - 1, torsoY + 3, 1, 2, bowPink);
    sp.rect(cx, torsoY + 3, 1, 2, "#f5bcc9");
    // Delicate pink scallop dots + black hem band + crisp white ruffled petticoat!
    for (let sx = torsoX - 1; sx < torsoX + torsoW + 1; sx += 2) sp.px(sx, torsoY + torsoH - 2, "#e8b5c6");
    sp.rect(torsoX - 2, torsoY + torsoH - 1, torsoW + 4, 1, "#241b24");
    sp.rect(torsoX - 2, torsoY + torsoH, torsoW + 4, 2, "#ffffff");
    for (let px = torsoX - 1; px < torsoX + torsoW + 1; px += 2) sp.px(px, torsoY + torsoH + 1, "#dad2e0");
  }

  // E2: Global overlay for previously ignored sashCross, beltColor & collarBow fields!
  if (!isInfant && wearDrawnOutfit) {
    if (body.sashCross && body.style !== "naval_coat_dress" && body.style !== "joi_military_romper") {
      sp.line(torsoX + 1, torsoY, torsoX + torsoW - 1, torsoY + 6, body.sashCross);
    }
    if (body.beltColor && body.style !== "naval_coat_dress" && body.style !== "joi_snow_coat" && body.style !== "joi_military_romper") {
      if (body.style === "kimono" || body.style === "kimono_m") {
        sp.rect(torsoX - 1, torsoY + 5, torsoW + 2, 2, body.beltColor);
        sp.px(cx, torsoY + 5, !hexNear(body.trim, body.beltColor) ? body.trim : "#f0d484");
      } else {
        sp.rect(torsoX, torsoY + torsoH - 5, torsoW, 1, body.beltColor);
        sp.rect(cx - 1, torsoY + torsoH - 5, 2, 1, shadeHex(body.beltColor, 0.25));
      }
    }
    if (body.collarBow && body.style !== "naval_coat_dress" && body.style !== "joi_flowers_dress") {
      sp.rect(cx - 2, torsoY + 1, 4, 2, body.collarBow);
      sp.px(cx - 1, torsoY + 1, shadeHex(body.collarBow, -0.25));
      sp.px(cx, torsoY + 2, shadeHex(body.collarBow, -0.25));
      sp.px(cx - 1, torsoY + 3, body.collarBow);
      sp.px(cx, torsoY + 3, shadeHex(body.collarBow, 0.15));
    }
  }

  // --------------------------------------------------------------------------
  // LAYER 5: ARMS & ALL 10 POSES + HELD PROPS
  // --------------------------------------------------------------------------
  const armCol = (body.sleeveStyle === "sleeveless" || body.style === "swimsuit" || body.style === "bunny_suit")
    ? role.skin
    : (body.sleeveStyle === "joi_detached_plum")
    ? (body.top2 || "#5c4e66")
    : (body.style === "vest_tie" || body.style === "sailor" || body.style === "shirt_tie" || body.style === "apron" || body.style === "overalls" || body.style === "maid" || body.style === "joi_military_romper")
    ? body.top
    : (body.top2 || body.top);
  const sleeveExtra = body.sleeveStyle === "oversized" ? 2 : 0;
  const lArmX = torsoX - 3, rArmX = torsoX + torsoW;

  if (poseId === 1) {
    // wave_greet
    sp.rect(lArmX, torsoY + 1, 3, Math.max(4, torsoH - 2 + sleeveExtra), armCol);
    if (!sleeveExtra) sp.rect(lArmX, torsoY + torsoH - 1, 3, 2, role.skin);
    if (body.style === "joi_snow_coat") sp.rect(lArmX, torsoY + torsoH - 3, 3, 2, "#fbf8f4");
    sp.rect(rArmX, torsoY - 5, 3, 7, armCol);
    if (body.style === "joi_snow_coat") sp.rect(rArmX, torsoY - 5, 3, 2, "#fbf8f4");
    sp.rect(rArmX, torsoY - 7, 3, 2, role.skin);
    sp.px(rArmX + 4, torsoY - 7, "#ffe270"); sp.px(rArmX + 5, torsoY - 9, "#ffe270");
  } else if (poseId === 2) {
    // sing_mic
    sp.rect(lArmX, torsoY + 1, 3, torsoH - 2, armCol);
    sp.rect(rArmX, torsoY, 3, 5, armCol); sp.rect(rArmX + 1, torsoY - 2, 2, 2, role.skin);
    sp.rect(rArmX + 2, torsoY - 7, 3, 3, "#d4dce6"); sp.rect(rArmX + 3, torsoY - 4, 1, 4, "#262830");
    sp.rect(rArmX + 6, torsoY - 12, 1, 5, "#ffe270"); sp.rect(rArmX + 7, torsoY - 12, 3, 1, "#ffe270"); sp.rect(rArmX + 5, torsoY - 8, 2, 2, "#ffe270");
  } else if (poseId === 3) {
    // desk_focus
    sp.rect(lArmX + 1, torsoY + 2, 3, 5, armCol); sp.rect(rArmX - 1, torsoY + 2, 3, 5, armCol);
    sp.rect(cx - 7, torsoY + 5, 14, 3, "#3c4352"); sp.rect(cx - 6, torsoY + 1, 12, 4, "#5ce0ff");
  } else if (poseId === 4) {
    // sit_rest + warm teacup
    sp.rect(lArmX + 1, torsoY + 2, 3, 5, armCol); sp.rect(rArmX - 1, torsoY + 2, 3, 5, armCol);
    sp.rect(cx - 2, torsoY + 5, 5, 3, "#ffffff"); sp.rect(cx - 1, torsoY + 4, 3, 1, "#d9b58c");
  } else if (poseId === 6) {
    // hold_show: matcha jelly pudding / gift box
    sp.rect(lArmX + 1, torsoY + 2, 3, 5, armCol); sp.rect(rArmX - 1, torsoY + 2, 3, 5, armCol);
    sp.rect(cx - 3, torsoY + 3, 6, 4, "#97d46c"); sp.rect(cx - 4, torsoY + 7, 8, 1, "#f7f3eb"); sp.rect(cx - 1, torsoY + 2, 2, 1, "#e84a5f");
  } else if (poseId === 7) {
    // read_write: open sketchbook + quill
    sp.rect(lArmX, torsoY + 2, 3, 5, armCol); sp.rect(rArmX, torsoY + 2, 3, 5, armCol);
    sp.rect(cx - 6, torsoY + 4, 11, 5, "#fffcf5"); sp.rect(cx - 1, torsoY + 4, 1, 5, "#8c6240");
    sp.line(cx + 3, torsoY + 6, cx + 6, torsoY, "#e6b85c");
  } else if (poseId === 8) {
    // play_inst: diagonal guitar
    sp.rect(lArmX, torsoY + 2, 3, 5, armCol); sp.rect(rArmX, torsoY + 2, 3, 5, armCol);
    sp.line(cx - 8, torsoY, cx + 6, torsoY + 7, "#8c5332");
    sp.circle(cx + 5, torsoY + 7, 3, "#d98245"); sp.px(cx + 5, torsoY + 7, "#241914");
  } else if (poseId === 9) {
    // cast_pray: ceremonial staff / wand + golden sparkles
    sp.rect(lArmX + 1, torsoY + 2, 3, 5, armCol);
    sp.rect(rArmX, torsoY - 3, 3, 6, armCol);
    sp.rect(rArmX + 3, torsoY - 10, 2, 16, "#cfa052");
    sp.rect(rArmX + 2, torsoY - 13, 4, 4, "#ffe880"); sp.rect(rArmX + 3, torsoY - 12, 2, 2, "#ffffff");
    sp.px(cx - 9, torsoY - 4, "#ffe880"); sp.px(cx + 10, torsoY - 1, "#8ce8ff");
  } else {
    // stand_idle / stride_patrol
    sp.rect(lArmX, torsoY + 1 - stride, 3, Math.max(4, torsoH - 2 + sleeveExtra), armCol);
    if (!sleeveExtra) sp.rect(lArmX, torsoY + torsoH - 1 - stride, 3, 2, role.skin);
    sp.rect(rArmX, torsoY + 1 + stride, 3, Math.max(4, torsoH - 2 + sleeveExtra), armCol);
    if (!sleeveExtra) sp.rect(rArmX, torsoY + torsoH - 1 + stride, 3, 2, role.skin);
    if (body.sleeveStyle === "half_off") {
      sp.rect(lArmX + 1, torsoY, 2, 2, role.skin);
      sp.rect(rArmX, torsoY, 2, 2, role.skin);
    } else if (body.sleeveStyle === "rolled_3q") {
      // Joi 2018 Military: Rolled-up 3/4 forest-green sleeves + bare pale forearms!
      sp.rect(lArmX, torsoY + 5 - stride, 3, 1, "#598074");
      sp.rect(lArmX, torsoY + 6 - stride, 3, Math.max(3, torsoH - 5), role.skin);
      sp.rect(rArmX, torsoY + 5 + stride, 3, 1, "#598074");
      sp.rect(rArmX, torsoY + 6 + stride, 3, Math.max(3, torsoH - 5), role.skin);
    } else if (body.sleeveStyle === "joi_detached_plum") {
      // Joi 2019 Flowers: Bare exposed upper shoulders + puffy detached dark-plum sleeves with pink tie & pale floral cuffs!
      sp.rect(lArmX + 1, torsoY + 1 - stride, 2, 2, role.skin);
      sp.rect(rArmX, torsoY + 1 + stride, 2, 2, role.skin);
      sp.px(lArmX, torsoY + 1 - stride, null);
      sp.px(rArmX + 2, torsoY + 1 + stride, null);
      sp.rect(lArmX, torsoY + 3 - stride, 3, 2, "#5c4e66");
      sp.rect(rArmX, torsoY + 3 + stride, 3, 2, "#5c4e66");
      sp.px(lArmX, torsoY + 5 - stride, "#e69cad");
      sp.px(rArmX + 2, torsoY + 5 + stride, "#e69cad");
      sp.rect(lArmX, torsoY + torsoH - 3 - stride, 3, 2, "#7e6e8a");
      sp.px(lArmX + 1, torsoY + torsoH - 2 - stride, "#f7edf2");
      sp.rect(rArmX, torsoY + torsoH - 3 + stride, 3, 2, "#7e6e8a");
      sp.px(rArmX + 1, torsoY + torsoH - 2 + stride, "#f7edf2");
    }
    if (body.style === "naval_coat_dress") {
      // Wide white turn-back cuffs!
      sp.rect(lArmX, torsoY + torsoH - 3 - stride, 3, 2, body.top);
      sp.rect(rArmX, torsoY + torsoH - 3 + stride, 3, 2, body.top);
    } else if (body.style === "joi_snow_coat") {
      // Wide fluffy white shearling fur cuffs on winter coat sleeves!
      sp.rect(lArmX, torsoY + torsoH - 3 - stride, 3, 2, "#fbf8f4");
      sp.rect(rArmX, torsoY + torsoH - 3 + stride, 3, 2, "#fbf8f4");
    } else if (body.style === "bunny_suit" && !isInfant) {
      // Crisp white tuxedo wrist cuffs!
      sp.rect(lArmX, torsoY + torsoH - 3 - stride, 3, 2, "#ffffff");
      sp.px(lArmX + 1, torsoY + torsoH - 2 - stride, "#d0d4e0");
      sp.rect(rArmX, torsoY + torsoH - 3 + stride, 3, 2, "#ffffff");
      sp.px(rArmX + 1, torsoY + torsoH - 2 + stride, "#d0d4e0");
    }
  }
  // Optional left-arm (viewer's right) disciplinary armband!
  if (body.armband && poseId !== 1 && poseId !== 2 && poseId !== 9) {
    sp.rect(rArmX, torsoY + 3 + stride, 3, 3, body.armband);
    sp.px(rArmX + 1, torsoY + 4 + stride, "#f5e3a6");
  }

  // --------------------------------------------------------------------------
  // LAYER 6: EXPRESSIVE 14x12 HEAD, EYES (STAR / HETEROCHROMIA / SHARP / EYEPATCH / MOLE)
  // --------------------------------------------------------------------------
  sp.rect(headX + 1, headY + 1, headW - 2, headH - 1, role.skin);
  sp.rect(headX, headY + 3, headW, headH - 4, role.skin);
  sp.rect(headX + 2, headY + headH - 1, headW - 4, 1, role.skinSh); // Soft chin shadow
  // Neck
  sp.rect(cx - 2, torsoY - 1, 4, 2, role.skinSh);
  // Subtle cheek blush
  sp.blendRect(headX + 1, headY + 8, 2, 1, "#f08496", 0.52);
  sp.blendRect(headX + headW - 3, headY + 8, 2, 1, "#f08496", 0.52);
  // Tear mole (Kuzuha!)
  if (role.mole === "left") sp.px(headX + 2, headY + 9, "#4d3638");

  // Kemono furry cat muzzle & fur cheeks for Lorou (vt-0165)!
  if (bodyForm === "lorou") {
    sp.rect(headX, headY + 3, headW, 4, "#f09c2b"); // Orange fur upper face & brow
    sp.rect(headX, headY + 7, headW, 4, "#f09c2b"); // Orange fur cheeks
    sp.rect(headX + 3, headY + 7, headW - 6, 4, "#fff8f0"); // Soft cream-white cat muzzle
    sp.rect(headX + 4, headY + 11, headW - 8, 1, "#e6d8c3"); // Subtle muzzle chin shadow
    // Delicate cat whiskers extending across cheeks
    sp.px(headX - 1, headY + 8, "#c27d32"); sp.px(headX, headY + 9, "#c27d32");
    sp.px(headX + headW, headY + 8, "#c27d32"); sp.px(headX + headW - 1, headY + 9, "#c27d32");
    // Orange furred cat hands/wrists when sleeves expose skin
    if (poseId !== 3 && poseId !== 4) {
      sp.rect(lArmX, torsoY + torsoH - 2 - stride, 3, 2, "#f09c2b");
      sp.rect(rArmX, torsoY + torsoH - 2 + stride, 3, 2, "#f09c2b");
    }
  }

  // Eyes (3x3 expressive pixel eyes with upper lash, pupil, specular glint / star!)
  const drawEye = (ex, ey, col) => {
    if (blink) {
      sp.rect(ex, ey + 2, 3, 1, role.outline);
      return;
    }
    if (role.eyeshadow) sp.rect(ex, ey - 1, 3, 1, role.eyeshadow);
    sp.rect(ex, ey, 3, 1, role.outline); // Upper lash
    sp.rect(ex, ey + 1, 3, 2, "#ffffff"); // Sclera
    if (role.eyeStyle === "topaz") {
      // Joi's luminous topaz-gold eyes: warm amber upper iris + glowing bright gold lower iris!
      sp.rect(ex + 1, ey + 1, 2, 1, "#b87a24");
      sp.rect(ex + 1, ey + 2, 2, 1, col);
      sp.px(ex + 1, ey + 2, "#fff0a6");
      sp.px(ex + 1, ey + 1, "#ffffff");
    } else {
      sp.rect(ex + 1, ey + 1, 2, 2, col);   // Iris
      sp.px(ex + 1, ey + 1, "#ffffff");     // Specular glint
      if (role.eyeStyle === "star") sp.px(ex + 2, ey + 2, "#fff3a6"); // Suisei starry eye!
    }
  };
  const eyeY = headY + 5;
  drawEye(headX + 2, eyeY, role.eyeL);
  drawEye(headX + headW - 5, eyeY, role.eyeR);

  // Mouth (or cute pink cat nose + w-mouth for Lorou!)
  if (bodyForm === "lorou") {
    sp.px(cx, headY + 8, "#f07c88"); // Pink triangular cat nose
    sp.px(cx - 1, headY + 10, "#c27a6e"); sp.px(cx + 1, headY + 10, "#c27a6e");
  } else if (poseId === 1 || poseId === 2) sp.rect(cx - 1, headY + 10, 2, 1, "#d97a7e");
  else sp.px(cx, headY + 10, "#bd7e78");

  // Marine's RIGHT-EYE EYEPATCH (viewer's LEFT eye = character's right eye!)
  if (accessories.includes("eyepatch_right")) {
    sp.line(headX, headY + 4, headX + 6, headY + 6, "#1f181c");
    sp.rect(headX + 1, eyeY, 4, 3, "#1f181c");
    sp.px(headX + 2, eyeY + 1, "#3b2c36");
  }

  // --------------------------------------------------------------------------
  // LAYER 7: FRONT HAIR, BANGS, SINGLE RIGHT HELICAL DRILL, SIDE BRAID & AHOGE!
  // --------------------------------------------------------------------------
  // Crown dome (supports two_tone_split!)
  if (hair.streakPattern === "two_tone_split" && hair.accent) {
    sp.rect(headX, headY, Math.floor(headW / 2), 4, hair.main);
    sp.rect(headX + Math.floor(headW / 2), headY, Math.ceil(headW / 2), 4, hair.accent);
    sp.rect(headX + 1, headY - 1, Math.floor(headW / 2) - 1, 2, hair.main);
    sp.rect(headX + Math.floor(headW / 2), headY - 1, Math.ceil(headW / 2) - 1, 2, hair.accent);
    sp.rect(headX - 1, headY + 1, Math.floor(headW / 2) + 1, 4, hair.main);
    sp.rect(headX + Math.floor(headW / 2), headY + 1, Math.ceil(headW / 2) + 1, 4, hair.accent);
  } else {
    sp.rect(headX, headY, headW, 4, hair.main);
    sp.rect(headX + 1, headY - 1, headW - 2, 2, hair.main);
    sp.rect(headX - 1, headY + 1, headW + 2, 4, hair.main);
    sp.rect(headX + 2, headY + 1, headW - 4, 1, hair.hi);
    sp.rect(headX + 3, headY, headW - 6, 1, hair.hi);
  }

  // Bangs variations
  if (hair.bangs === "hime") {
    sp.rect(headX + 1, headY + 3, headW - 2, 2, hair.main);
    sp.rect(headX - 1, headY + 4, 2, 7, hair.main);
    sp.rect(headX + headW - 1, headY + 4, 2, 7, hair.main);
  } else if (hair.bangs === "cover_left") {
    // Vox Akuma: long asymmetrical bang covering viewer's right eye (character's left eye)!
    sp.rect(headX + 1, headY + 3, 5, 2, hair.main);
    sp.rect(headX + 7, headY + 3, 7, 6, hair.main);
    sp.rect(headX + 9, headY + 4, 2, 5, hair.accent); // Red streak in bang!
  } else if (hair.bangs === "spiky") {
    for (let bx = headX; bx < headX + headW; bx += 3) sp.rect(bx, headY + 3, 2, 2 + (bx % 2), hair.main);
  } else if (hair.bangs === "joi_m") {
    // Joi's unmistakable M-shaped bangs + face-framing locks with visible black->dusty-rose gradient!
    const midCol = mixHex(hair.main, hair.accent, 0.55);
    const tipHi = hair.accentHi || shadeHex(hair.accent, 0.16);
    // Subtle rose-sheen reflection pixel on dark crown
    sp.px(headX + 3, headY + 2, "#75444e"); sp.px(headX + headW - 4, headY + 2, "#75444e");
    // Left & right arch bangs leaving crisp M-shaped forehead windows over eyes!
    sp.rect(headX + 1, headY + 3, 2, 2, hair.main);
    sp.px(headX + 3, headY + 3, hair.main);
    sp.rect(headX + headW - 3, headY + 3, 2, 2, hair.main);
    sp.px(headX + headW - 4, headY + 3, hair.main);
    // Iconic sharp central M-lock dropping cleanly between her golden eyes!
    sp.rect(cx - 2, headY + 3, 3, 2, hair.main);
    sp.rect(cx - 1, headY + 5, 2, 1, hair.main);
    sp.px(cx - 1, headY + 6, mixHex(hair.main, hair.accent, 0.35));
    // Face-framing side locks with crisp visible black -> plum -> dusty-rose lower gradient!
    for (const sx of [headX - 1, headX + headW - 1]) {
      sp.rect(sx, headY + 4, 2, 3, hair.main);
      sp.rect(sx, headY + 7, 2, 2, midCol);
      sp.rect(sx, headY + 9, 2, 3, hair.accent);
    }
    // Soft inward cheek-framing rose tips
    sp.px(headX, headY + 11, tipHi);
    sp.px(headX + headW - 1, headY + 11, tipHi);
    // For Snow / Long hair: two delicate front rose-crimson tendrils draping onto lapels!
    if (hair.style === "joi_long" && !isInfant) {
      sp.rect(headX + 1, torsoY, 1, 2, midCol);
      sp.rect(headX + 1, torsoY + 2, 1, 5, hair.accent);
      sp.px(headX + 1, torsoY + 7, tipHi);
      sp.rect(headX + headW - 2, torsoY, 1, 2, midCol);
      sp.rect(headX + headW - 2, torsoY + 2, 1, 5, hair.accent);
      sp.px(headX + headW - 2, torsoY + 7, tipHi);
    }
  } else {
    // parted_sweep (like Hazel's angled bangs!)
    sp.rect(headX + 1, headY + 3, 6, 2, hair.main);
    sp.rect(headX + 8, headY + 3, 5, 2, hair.main);
    sp.px(headX + 5, headY + 5, hair.sh);
    sp.rect(headX - 1, headY + 4, 2, 6, hair.main);
    sp.rect(headX + headW - 1, headY + 4, 2, 6, hair.main);
  }

  // Foreground accents stay on the hair when the costume covers the back layer.
  if (hair.accent && (hair.streakPattern === "fringe" || (hair.streakPattern === "helix" && backLen <= 6))) {
    sp.line(cx + 2, headY + 1, cx - 1, headY + 4, hair.accent);
    sp.px(cx + 1, headY + 1, hair.accentHi || hair.accent);
  } else if (hair.accent && hair.streakPattern === "side_tips") {
    for (const x of [headX - 1, headX + headW - 1]) {
      sp.rect(x, headY + 9, 2, 2, hair.accent);
      sp.px(x, headY + 10, hair.accentHi || hair.accent);
    }
  }

  // *** SPIRAL DRILLS (RIGHT / LEFT / BOTH) WITH CONTINUOUS HELICAL RIBBON & ROOT BOW ***
  const drawDrill = (isRightViewer) => {
    const dx = isRightViewer ? headX + headW - 1 : headX - 5;
    const dy = headY + 4;
    if (hair.drillBowColor) {
      // Root ribbon bow (e.g. Hazel's crimson bow at top of right spiral drill!)
      sp.rect(isRightViewer ? dx : dx + 1, dy - 1, 4, 2, hair.drillBowColor);
      sp.px(isRightViewer ? dx + 1 : dx + 2, dy - 1, shadeHex(hair.drillBowColor, 0.35));
    }
    if (isRightViewer) {
      sp.rect(dx, dy + 1, 5, 4, hair.main); sp.rect(dx, dy + 4, 5, 1, hair.sh);
      sp.line(dx, dy + 1, dx + 4, dy + 3, hair.accent); sp.line(dx, dy + 2, dx + 3, dy + 3, hair.accentHi || hair.accent);
      sp.rect(dx, dy + 5, 6, 5, hair.main); sp.rect(dx, dy + 9, 6, 1, hair.sh);
      sp.line(dx, dy + 5, dx + 5, dy + 8, hair.accent); sp.line(dx, dy + 6, dx + 4, dy + 8, hair.accentHi || hair.accent);
      sp.rect(dx + 1, dy + 10, 4, 4, hair.main); sp.rect(dx + 1, dy + 13, 4, 1, hair.sh);
      sp.line(dx + 1, dy + 10, dx + 4, dy + 12, hair.accent);
      sp.rect(dx + 2, dy + 14, 2, 2, hair.sh);
    } else {
      sp.rect(dx + 1, dy + 1, 5, 4, hair.main); sp.rect(dx + 1, dy + 4, 5, 1, hair.sh);
      sp.line(dx + 5, dy + 1, dx + 1, dy + 3, hair.accent);
      sp.rect(dx, dy + 5, 6, 5, hair.main); sp.rect(dx, dy + 9, 6, 1, hair.sh);
      sp.line(dx + 5, dy + 5, dx, dy + 8, hair.accent);
      sp.rect(dx + 1, dy + 10, 4, 4, hair.main); sp.rect(dx + 1, dy + 13, 4, 1, hair.sh);
      sp.rect(dx + 2, dy + 14, 2, 2, hair.sh);
    }
  };
  if (hair.drillSide === "right" || hair.drillSide === "both") drawDrill(true);
  if (hair.drillSide === "left" || hair.drillSide === "both") drawDrill(false);

  // Fubuki's signature left-side front braid (viewer's right)!
  if (hair.style === "long_with_braid") {
    const bx = headX + headW - 1;
    for (let s = 0; s < 5; s++) sp.rect(bx + (s % 2), headY + 7 + s * 3, 2, 3, s % 2 === 0 ? "#ffffff" : "#b2c0d1");
    sp.rect(bx, headY + 21, 3, 2, "#4cc2e0");
  }

  // Ahoge (top hair sprout)
  if (hair.ahoge) {
    sp.rect(cx - 1, headY - 3, 2, 2, hair.main);
    sp.px(cx + 1, headY - 4, hair.hi);
  }

  // --------------------------------------------------------------------------
  // LAYER 8: SPECIES EARS, HORNS, HALO & OUTFIT-SPECIFIC ACCESSORIES / HATS
  // --------------------------------------------------------------------------
  const earKind = (wearDrawnOutfit && realOutfit.earOverride) || role.ear || "none";
  if (earKind !== "none") {
    const ec = (wearDrawnOutfit && realOutfit.earColorOverride) || role.earColor || (earKind === "fox_white" ? "#eff3f7" : hair.main);
    const et = (wearDrawnOutfit && realOutfit.earTipColorOverride) || role.earTipColor || (earKind === "fox_white" ? "#2b3645" : hair.sh);
    const ei = (wearDrawnOutfit && realOutfit.earInnerColorOverride) || role.earInnerColor || "#f5c2cf";
    if (earKind === "fox_white" || earKind === "fox" || earKind === "wolf") {
      for (const ex of [headX - 1, headX + headW - 4]) {
        sp.rect(ex, headY - 5, 5, 5, ec);
        sp.rect(ex + 1, headY - 7, 3, 2, et);
        sp.rect(ex + 1, headY - 4, 3, 3, ei);
      }
    } else if (earKind === "cat") {
      for (const ex of [headX, headX + headW - 4]) {
        sp.rect(ex, headY - 4, 4, 4, ec);
        sp.rect(ex + 1, headY - 5, 2, 1, et);
        sp.rect(ex + 1, headY - 3, 2, 2, ei);
      }
    } else if (earKind === "rabbit") {
      for (const ex of [headX + 1, headX + headW - 4]) {
        sp.rect(ex, headY - 9, 3, 9, ec);
        sp.rect(ex + 1, headY - 7, 1, 6, ei);
      }
    } else if (earKind === "dog") {
      for (const side of [-1, 1]) {
        const ex = side < 0 ? headX - 3 : headX + headW;
        sp.rect(ex, headY + 1, 3, 7, ec);
        sp.rect(ex + (side < 0 ? 0 : 1), headY + 6, 2, 2, et);
      }
    } else if (earKind === "bear" || earKind === "mouse") {
      for (const ex of [headX - 1, headX + headW - 3]) {
        sp.rect(ex, headY - 3, 4, 4, ec);
        sp.rect(ex + 1, headY - 2, 2, 2, ei);
      }
    } else if (earKind === "elf") {
      sp.rect(headX - 3, headY + 5, 3, 2, role.skin); sp.px(headX - 4, headY + 5, role.skin);
      sp.rect(headX + headW, headY + 5, 3, 2, role.skin); sp.px(headX + headW + 3, headY + 5, role.skin);
    }
  }

  const horns = (wearDrawnOutfit && realOutfit.hornsOverride) || role.horns || "none";
  if (horns !== "none") {
    const hc = (wearDrawnOutfit && realOutfit.hornColorOverride) || role.hornColor || "#3b222c";
    if (horns === "small_demon") {
      sp.rect(headX + 1, headY - 4, 2, 3, hc); sp.px(headX + 1, headY - 5, shadeHex(hc, 0.25));
      sp.rect(headX + headW - 3, headY - 4, 2, 3, hc); sp.px(headX + headW - 2, headY - 5, shadeHex(hc, 0.25));
    } else if (horns === "curved_demon" || horns === "dragon") {
      sp.rect(headX - 1, headY - 4, 3, 3, hc); sp.rect(headX - 2, headY - 6, 2, 3, hc);
      sp.rect(headX + headW - 2, headY - 4, 3, 3, hc); sp.rect(headX + headW, headY - 6, 2, 3, hc);
    } else if (horns === "antler") {
      sp.line(headX + 1, headY - 1, headX - 2, headY - 7, hc); sp.px(headX + 1, headY - 5, hc);
      sp.line(headX + headW - 2, headY - 1, headX + headW + 1, headY - 7, hc); sp.px(headX + headW - 2, headY - 5, hc);
    }
  }

  const haloKind = (wearDrawnOutfit && realOutfit.haloOverride) || role.halo || "none";
  if (haloKind && haloKind !== "none") {
    const hal = haloKind === "gold" ? "#ffe37a" : haloKind === "neon" ? "#66f2ff" : "#ffffff";
    sp.rect(cx - 5, headY - 7, 10, 1, hal);
    sp.px(cx - 6, headY - 6, hal); sp.px(cx + 5, headY - 6, hal);
    sp.rect(cx - 5, headY - 5, 10, 1, hal);
  }

  for (const acc of accessories) {
    switch (acc) {
      case "mito_pins":
        // Tsukino Mito's iconic red & white twin hairpins on right bang (viewer's left)!
        sp.rect(headX + 1, headY + 3, 3, 1, "#d93b4b");
        sp.rect(headX + 1, headY + 4, 3, 1, "#ffffff");
        break;
      case "cherry_bow":
        sp.rect(headX - 1, headY - 2, 5, 3, "#fff8f0");
        sp.rect(headX, headY - 1, 3, 2, "#d63e52");
        sp.px(headX + 1, headY - 2, "#7cc96b");
        break;
      case "maid_band":
        sp.rect(headX + 1, headY - 3, headW - 2, 3, "#ffffff");
        sp.rect(headX + 2, headY - 2, headW - 4, 1, "#d6d2c9");
        break;
      case "crown_gold":
        sp.rect(cx - 4, headY - 4, 8, 3, "#f5d472");
        sp.px(cx - 4, headY - 5, "#fff4b8"); sp.px(cx, headY - 6, "#fff4b8"); sp.px(cx + 3, headY - 5, "#fff4b8");
        sp.px(cx, headY - 3, "#d63b54");
        break;
      case "beret_blue": case "beret_dark": case "beret_brown": {
        const bc = acc === "beret_blue" ? "#263e73" : acc === "beret_dark" ? "#3b4052" : "#87533b";
        const bh = acc === "beret_blue" ? "#5298e0" : acc === "beret_dark" ? "#68708a" : "#b57a59";
        sp.rect(headX - 1, headY - 4, headW + 2, 4, bc);
        sp.rect(headX + 1, headY - 5, headW - 2, 2, bh);
        sp.rect(cx, headY - 6, 2, 1, bc);
        if (acc === "beret_blue") sp.rect(headX, headY - 1, headW, 1, "#f7df83");
        break;
      }
      case "pirate_hat":
        // Marine's unmistakable big tricorne captain hat with gold rim & emblem!
        sp.rect(headX - 5, headY - 3, headW + 10, 3, "#751223");
        sp.rect(headX - 2, headY - 7, headW + 4, 4, "#99172b");
        sp.rect(headX - 5, headY - 1, headW + 10, 1, "#f0c456");
        sp.rect(cx - 2, headY - 5, 4, 3, "#f0c456"); sp.rect(cx - 1, headY - 4, 2, 1, "#ffffff");
        break;
      case "shark_hood":
        // Gawr Gura's blue shark hood with dorsal fin, crisp triangular white teeth & eyes!
        sp.rect(headX - 2, headY - 4, headW + 4, 6, "#3874bd");
        sp.rect(headX, headY - 6, headW, 2, "#3874bd");
        sp.rect(cx, headY - 9, 3, 3, "#3874bd"); sp.px(cx + 1, headY - 10, "#5c9ce6"); // Dorsal fin!
        for (let tx = headX - 1; tx < headX + headW; tx += 3) sp.rect(tx, headY + 1, 2, 2, "#ffffff");
        sp.rect(headX + 1, headY - 3, 2, 2, "#1c1f29"); sp.px(headX + 1, headY - 3, "#ffffff");
        sp.rect(headX + headW - 3, headY - 3, 2, 2, "#1c1f29"); sp.px(headX + headW - 3, headY - 3, "#ffffff");
        break;
      case "star_clip":
        sp.rect(headX + headW - 3, headY + 1, 3, 3, "#f7df83"); sp.px(headX + headW - 2, headY + 2, "#ffffff");
        break;
      case "flower_gold": case "flower_red": case "flower_blue": {
        const fc = acc === "flower_gold" ? "#f5d472" : acc === "flower_red" ? "#e84a5f" : "#6cc0e0";
        sp.rect(headX + headW - 3, headY - 2, 4, 4, fc); sp.rect(headX + headW - 2, headY - 1, 2, 2, "#fff8dc");
        break;
      }
      case "ribbon_red":
        sp.rect(headX - 1, headY - 1, 4, 3, "#d93b4f"); sp.px(headX + 1, headY, "#ffffff");
        break;
      case "ribbon_green":
        sp.rect(headX - 1, headY - 1, 4, 3, "#7cc96b"); sp.px(headX + 1, headY, "#ffffff");
        break;
      case "fubuki_ribbon":
        sp.rect(headX + headW - 2, headY - 1, 3, 2, "#4cc2e0");
        break;
      case "bear_clip":
        // Kurumi Noah's cute bear hairpin!
        sp.rect(headX + headW - 3, headY, 4, 3, "#b87a52"); sp.px(headX + headW - 3, headY - 1, "#b87a52"); sp.px(headX + headW, headY - 1, "#b87a52");
        break;
      case "seal_clip":
        // Shirakami Haruka's signature white Yukimochi seal hair ornament!
        sp.rect(headX + headW - 4, headY - 2, 5, 3, "#ffffff"); sp.px(headX + headW - 2, headY - 1, "#1c1c24"); sp.px(headX + headW, headY - 1, "#1c1c24");
        break;
      case "glasses":
        // E1: Thin open-lens frames keeping role eye color & specular glints crisp and visible!
        sp.px(headX + 1, eyeY + 1, "#232632"); sp.px(headX + 1, eyeY + 2, "#232632");
        sp.rect(headX + 2, eyeY + 3, 3, 1, "#3c4252");
        sp.px(headX + 5, eyeY + 2, "#232632");
        sp.rect(headX + 5, eyeY + 1, headW - 10, 1, "#232632");
        sp.px(headX + headW - 6, eyeY + 2, "#232632");
        sp.rect(headX + headW - 5, eyeY + 3, 3, 1, "#3c4252");
        sp.px(headX + headW - 2, eyeY + 1, "#232632"); sp.px(headX + headW - 2, eyeY + 2, "#232632");
        break;
      case "headset":
        sp.rect(headX - 2, headY + 4, 3, 5, "#d93b7e"); sp.rect(headX + headW - 1, headY + 4, 3, 5, "#d93b7e");
        sp.rect(headX, headY - 2, headW, 2, "#2a2638");
        break;
      case "gold_earring":
        sp.rect(headX - 2, headY + 8, 2, 3, "#f0c859");
        break;
      case "red_clip":
        sp.rect(headX + 1, headY + 3, 3, 1, "#d4313f");
        break;
      case "hairpin_blue":
        sp.rect(headX + 1, headY + 2, 3, 1, "#388ae0");
        break;
      case "navy_cap":
        // Military / Naval academy cap with gold peak badge (Hazel's real Linhai uniform!)
        sp.rect(headX - 1, headY - 4, headW + 2, 4, "#223354");
        sp.rect(headX + 1, headY - 6, headW - 2, 2, "#2d436b");
        sp.rect(headX - 2, headY - 1, headW + 4, 1, "#182338");
        sp.rect(cx - 1, headY - 4, 2, 2, "#e0c278");
        break;
      case "clip_left_navy":
        sp.rect(headX + headW - 4, headY + 2, 3, 1, "#2a4069");
        break;
      case "clip_right_navy":
        sp.rect(headX + headW - 5, headY + 2, 4, 1, "#324973");
        break;
      case "cherry_right":
        // Red cherry ornament on right side of Hazel's Cherry Cream Cake hair!
        sp.rect(headX + headW - 4, headY - 1, 3, 3, "#c92b3b");
        sp.px(headX + headW - 3, headY - 2, "#6ab868");
        break;
      case "eyepatch_left":
        sp.line(headX + headW - 6, headY + 6, headX + headW, headY + 4, "#1f181c");
        sp.rect(headX + headW - 5, eyeY, 4, 3, "#1f181c");
        break;
      case "sunglasses":
        sp.rect(headX + 1, eyeY, 5, 3, "#17181f"); sp.rect(headX + headW - 6, eyeY, 5, 3, "#17181f");
        sp.rect(headX + 6, eyeY + 1, 2, 1, "#17181f");
        sp.px(headX + 2, eyeY + 1, "#5c6678"); sp.px(headX + headW - 5, eyeY + 1, "#5c6678");
        break;
      case "top_hat":
        sp.rect(headX - 2, headY - 2, headW + 4, 2, "#222026");
        sp.rect(headX + 2, headY - 8, headW - 4, 6, "#29262e");
        sp.rect(headX + 2, headY - 3, headW - 4, 1, "#c93846");
        break;
      case "witch_hat":
        sp.rect(headX - 3, headY - 2, headW + 6, 2, "#2a1c42");
        sp.rect(headX + 1, headY - 6, headW - 2, 4, "#3d2861");
        sp.rect(headX + 4, headY - 9, 4, 3, "#3d2861");
        sp.rect(headX + 1, headY - 3, headW - 2, 1, "#f2ce6e");
        break;
      case "cap_street":
        sp.rect(headX, headY - 3, headW, 3, body.trim || "#2c313d");
        sp.rect(headX - 2, headY - 1, headW + 2, 1, shadeHex(body.trim || "#2c313d", -0.2));
        break;
      case "scarf":
        sp.rect(torsoX - 1, torsoY - 1, torsoW + 2, 3, body.trim || "#c93b4b");
        sp.rect(torsoX + 1, torsoY + 2, 3, 4, body.trim || "#c93b4b");
        break;
      case "bow_top":
        sp.rect(cx - 4, headY - 3, 8, 3, body.trim || "#d94358");
        sp.rect(cx - 1, headY - 2, 2, 2, "#ffffff");
        break;
      case "joi_bun":
      case "joi_bun_flowers":
      case "joi_bun_snow": {
        // Joi's signature character-left (viewer's right) side bun ("手雷" / 丸子头)!
        const bx = headX + headW - 1;
        const by = headY - 1;
        sp.rect(bx, by, 3, 3, hair.main);
        sp.rect(bx + 1, by - 1, 2, 1, hair.main);
        sp.px(bx + 3, by + 1, hair.sh);
        sp.px(bx + 1, by, hair.hi);
        // Cute tiny loose hair wisp poking under bun
        sp.px(bx + 2, by + 3, hair.sh); sp.px(bx + 3, by + 3, hair.main);
        if (acc === "joi_bun_flowers") {
          // 2019 Flowers: tiny pink plum blossoms at bun front + pink X-hairpin on right bang!
          sp.rect(bx - 1, by + 1, 2, 2, "#e87898");
          sp.px(bx, by + 1, "#ffe8f0");
          sp.px(bx, by, "#f5a4be");
          sp.px(headX + headW - 3, headY + 3, "#e8849e");
          sp.px(headX + headW - 2, headY + 4, "#e8849e");
        } else if (acc === "joi_bun_snow") {
          // 2020 Snow: two crisp white snow pom-pom balls on bun front!
          sp.rect(bx - 1, by + 1, 2, 2, "#ffffff");
          sp.px(bx - 1, by + 2, "#e2d8dc");
          sp.rect(bx, by + 3, 2, 2, "#ffffff");
        }
        break;
      }
      case "joi_headband_beige":
        // 2020 Snow: Delicate warm oatmeal-beige ribbon headband + flat bow perched on crown (NOT a flat cap!)
        sp.rect(headX + 3, headY - 1, headW - 6, 1, "#c7ad8f");
        sp.rect(cx - 3, headY - 2, 2, 2, "#e4d2bc");
        sp.rect(cx + 1, headY - 2, 2, 2, "#e4d2bc");
        sp.rect(cx - 1, headY - 2, 2, 2, "#b59676");
        sp.px(headX + 2, headY, "#b59676"); sp.px(headX + headW - 3, headY, "#b59676");
        break;
      case "earmuffs_cream":
        // 2020 Snow: Fluffy rounded cream-white earmuffs hugging both cheeks snugly!
        sp.rect(headX - 2, headY + 6, 2, 4, "#fbf6ef");
        sp.px(headX - 3, headY + 7, "#fbf6ef"); sp.px(headX - 3, headY + 8, "#fbf6ef");
        sp.rect(headX - 2, headY + 9, 2, 1, "#dcd0c2");
        sp.rect(headX + headW, headY + 6, 2, 4, "#fbf6ef");
        sp.px(headX + headW + 2, headY + 7, "#fbf6ef"); sp.px(headX + headW + 2, headY + 8, "#fbf6ef");
        sp.rect(headX + headW, headY + 9, 2, 1, "#dcd0c2");
        break;
      case "joi_beret_berry":
        // 2019 Flowers: Smooth curved asymmetric wine-berry beret on viewer's LEFT crown + pastel-pink dangling ribbon!
        sp.rect(headX - 2, headY - 2, 10, 3, "#943a5c");
        sp.rect(headX - 1, headY - 3, 8, 2, "#b8587d");
        sp.rect(headX + 1, headY - 4, 5, 1, "#cc6e92");
        sp.rect(headX - 2, headY, 9, 1, "#66213c");
        sp.px(headX - 2, headY + 1, "#7d2c4b");
        sp.rect(headX - 3, headY + 2, 2, 4, "#e69cad");
        sp.px(headX - 3, headY + 3, "#fad0da");
        break;
      case "joi_scarf_plaid":
        // 2020 Snow: Chunky crimson-tartan knit winter scarf wrapping snug around neck!
        sp.rect(torsoX - 2, torsoY - 1, torsoW + 4, 4, "#a81e28");
        sp.rect(torsoX - 1, torsoY, torsoW + 2, 1, "#6b1018");
        sp.rect(torsoX - 1, torsoY + 2, torsoW + 2, 1, "#78131b");
        for (let px = torsoX - 1; px < torsoX + torsoW + 2; px += 3) {
          sp.rect(px, torsoY - 1, 1, 4, "#660e16");
          sp.px(px + 1, torsoY + 1, "#dc4650");
        }
        sp.px(cx - 2, torsoY + 1, "#d94650"); sp.px(cx + 1, torsoY, "#c7323c");
        break;
      case "joi_bunny_bag":
        // 2020 Snow: Signature white crossbody strap + crisp white bunny pouch with upright rabbit ears!
        sp.line(torsoX + torsoW - 2, torsoY + 1, torsoX - 1, torsoY + 6, "#ffffff");
        sp.px(torsoX + torsoW - 3, torsoY + 2, "#e8e0dc");
        // Subtle warm backing behind ears so upright bunny ears stay crisp against coat/hair
        sp.px(torsoX - 3, torsoY + 4, "#9e8264"); sp.px(torsoX - 3, torsoY + 5, "#9e8264");
        // Upright rabbit ears on viewer's left hip
        sp.rect(torsoX - 4, torsoY + 4, 1, 2, "#ffffff");
        sp.rect(torsoX - 2, torsoY + 4, 1, 2, "#ffffff");
        // Plump round white bunny face pouch
        sp.rect(torsoX - 4, torsoY + 6, 4, 4, "#ffffff");
        sp.rect(torsoX - 4, torsoY + 9, 4, 1, "#ded4d0");
        sp.px(torsoX - 3, torsoY + 7, "#5c464a"); sp.px(torsoX - 1, torsoY + 7, "#5c464a"); // Sleeping eyes
        sp.rect(torsoX - 3, torsoY + 10, 2, 1, "#9c1e2a"); // Tiny red bunny bow!
        break;
      case "joi_glasses_round":
        // 2020 Snow (Glasses Ver.): Delicate open-lens warm tortoiseshell/amber round glasses keeping golden eyes crystal clear!
        sp.px(headX + 1, eyeY + 1, "#7a442b");
        sp.px(headX + 1, eyeY + 2, "#7a442b");
        sp.rect(headX + 2, eyeY + 3, 3, 1, "#9c5c38");
        sp.px(headX + 5, eyeY + 2, "#7a442b");
        // Delicate nose bridge
        sp.rect(headX + 5, eyeY + 1, headW - 10, 1, "#a6643c");
        // Right lens rim
        sp.px(headX + headW - 6, eyeY + 2, "#7a442b");
        sp.rect(headX + headW - 5, eyeY + 3, 3, 1, "#9c5c38");
        sp.px(headX + headW - 2, eyeY + 1, "#7a442b");
        sp.px(headX + headW - 2, eyeY + 2, "#7a442b");
        break;
      case "windup_key_gold":
        // Cecilia Immergreen's signature golden clockwork wind-up key!
        sp.rect(cx - 1, headY - 3, 2, 3, "#c4943a");
        sp.rect(cx - 4, headY - 6, 3, 3, "#e8be5a"); sp.px(cx - 3, headY - 5, "#1e2028");
        sp.rect(cx + 1, headY - 6, 3, 3, "#e8be5a"); sp.px(cx + 2, headY - 5, "#1e2028");
        sp.rect(cx - 1, headY - 5, 2, 2, "#ffe388");
        break;
      case "manatee_hat":
        // Ushimi Ichigo's iconic orange-and-white manatee ear cap!
        sp.rect(headX + 1, headY - 3, headW - 2, 3, "#f48c64");
        sp.rect(headX + 3, headY - 4, headW - 6, 2, "#fff8fb");
        sp.rect(headX, headY - 4, 2, 2, "#f48c64");
        sp.rect(headX + headW - 2, headY - 4, 2, 2, "#f48c64");
        sp.px(cx - 2, headY - 2, "#242028"); sp.px(cx + 1, headY - 2, "#242028");
        break;
      case "duck_hat":
        // Xuegao Cheese's yellow duck cap with orange beak!
        sp.rect(headX + 1, headY - 3, headW - 2, 3, "#fce06c");
        sp.rect(headX + 3, headY - 4, headW - 6, 1, "#fff29e");
        sp.rect(cx - 2, headY - 1, 4, 2, "#f07834");
        sp.px(headX + 4, headY - 2, "#1e2028"); sp.px(headX + headW - 5, headY - 2, "#1e2028");
        break;
      case "cat_ear_hood":
        // Nekota Tsuna's painted black cat-ear hoodie crown!
        sp.rect(headX + 1, headY - 1, headW - 2, 2, "#242630");
        for (const ex of [headX, headX + headW - 4]) {
          sp.rect(ex, headY - 4, 4, 4, "#242630");
          sp.rect(ex + 1, headY - 5, 2, 1, "#181a22");
          sp.rect(ex + 1, headY - 3, 2, 2, "#e85878");
        }
        break;
      case "cat_hair_ears":
        // Vestia Zeta's signature cat-ear shaped hair tufts!
        for (const ex of [headX, headX + headW - 4]) {
          sp.rect(ex, headY - 3, 4, 3, hair.main);
          sp.rect(ex + 1, headY - 4, 2, 1, hair.sh);
          sp.px(ex + 1, headY - 2, hair.hi);
        }
        break;
      case "fox_ear_hat":
        // Mysta Rias's signature fox-ear detective cap!
        sp.rect(headX, headY - 2, headW, 2, "#32292d");
        sp.rect(headX - 1, headY - 1, headW + 2, 1, "#1f191c");
        for (const ex of [headX, headX + headW - 4]) {
          sp.rect(ex, headY - 5, 4, 4, "#d96228");
          sp.rect(ex + 1, headY - 6, 2, 1, "#8f3812");
          sp.rect(ex + 1, headY - 4, 2, 2, "#f5eee8");
        }
        break;
      case "bunny_ears_white": case "bunny_ears_black": case "bunny_ears_red": {
        const ec = acc === "bunny_ears_white" ? "#f8f7fa" : acc === "bunny_ears_red" ? "#b8283e" : "#242228";
        const ei = acc === "bunny_ears_black" ? "#e86888" : "#f5b8c8";
        sp.rect(headX + 1, headY - 1, headW - 2, 1, shadeHex(ec, -0.2));
        for (const ex of [headX + 2, headX + headW - 5]) {
          sp.rect(ex, headY - 8, 3, 7, ec);
          sp.rect(ex + 1, headY - 6, 1, 4, ei);
        }
        break;
      }
      case "bear_ear_beanie":
        // Shiranami Ramune's white knit bear-ear beanie!
        sp.rect(headX, headY - 3, headW, 4, "#f2f0ea");
        sp.rect(headX + 1, headY - 4, headW - 2, 1, "#dedbd2");
        for (const ex of [headX, headX + headW - 3]) {
          sp.rect(ex, headY - 5, 3, 3, "#f2f0ea");
          sp.px(ex + 1, headY - 4, "#d8a4b2");
        }
        break;
      case "cat_ear_beret":
        // Komori Met's dark cat-ear beret!
        sp.rect(headX - 1, headY - 3, headW + 2, 3, "#2b2c38");
        for (const ex of [headX, headX + headW - 4]) {
          sp.rect(ex, headY - 5, 4, 3, "#2b2c38");
          sp.px(ex + 1, headY - 4, "#c85874");
        }
        break;
      case "cat_ear_headset":
        // Shinomiya Runa's glowing purple cat-ear gaming headset!
        sp.rect(headX - 2, headY + 4, 3, 5, "#8b5cf6"); sp.rect(headX + headW - 1, headY + 4, 3, 5, "#8b5cf6");
        sp.rect(headX, headY - 2, headW, 2, "#2a2638");
        for (const ex of [headX + 1, headX + headW - 4]) {
          sp.rect(ex, headY - 5, 3, 3, "#2a2638");
          sp.px(ex + 1, headY - 4, "#c4b5fd");
        }
        break;
      case "crown_braid":
        // Hakui Koyori's braided crown headband!
        for (let bx = headX + 2; bx < headX + headW - 2; bx++) {
          sp.px(bx, headY, bx % 2 === 0 ? shadeHex(hair.main, 0.25) : hair.sh);
        }
        break;
      case "detective_hat":
        // Watson Amelia's brown deerstalker hat!
        sp.rect(headX, headY - 4, headW, 4, "#87533b");
        sp.rect(headX + 2, headY - 5, headW - 4, 2, "#b57a59");
        sp.rect(headX - 2, headY - 1, headW + 4, 1, "#633b28");
        break;
      case "side_bun":
        // Hair-colored side bun ornament on viewer's right crown
        sp.rect(headX + headW - 1, headY - 1, 3, 3, hair.main);
        sp.px(headX + headW, headY - 1, hair.hi);
        sp.px(headX + headW - 1, headY + 1, hair.accent || "#d93b4f");
        break;
      case "white_hairclip":
        // Kanae's crisp white left-side hairpin!
        sp.rect(headX + 1, headY + 3, 3, 1, "#f7f6fa");
        break;
      case "goggles_head":
        // Taffy's forehead aviator goggles!
        sp.rect(headX + 1, headY + 1, headW - 2, 1, "#4d382e");
        sp.rect(headX + 2, headY + 1, 4, 2, "#4d382e"); sp.rect(headX + 3, headY + 1, 2, 1, "#6ce0ff");
        sp.rect(headX + headW - 6, headY + 1, 4, 2, "#4d382e"); sp.rect(headX + headW - 5, headY + 1, 2, 1, "#6ce0ff");
        break;
      case "halo_white":
      case "halo_neon": {
        const hal = acc === "halo_neon" ? "#66f2ff" : "#ffffff";
        sp.rect(cx - 5, headY - 7, 10, 1, hal);
        sp.px(cx - 6, headY - 6, hal); sp.px(cx + 5, headY - 6, hal);
        sp.rect(cx - 5, headY - 5, 10, 1, hal);
        break;
      }
      case "beret_white":
        sp.rect(headX - 1, headY - 2, headW + 2, 3, "#f2efe9");
        sp.rect(headX + 1, headY - 4, headW - 3, 2, "#faf8f5");
        sp.rect(headX, headY, headW, 1, "#2a2b35");
        sp.px(cx + 2, headY - 2, "#e0b84c");
        break;
      case "beret_red":
        sp.rect(headX - 1, headY - 2, headW + 2, 3, "#b82432");
        sp.rect(headX + 1, headY - 4, headW - 3, 2, "#d43b48");
        sp.rect(headX, headY, headW, 1, "#5c141d");
        sp.px(headX + 2, headY - 1, "#f2dca4");
        break;
      case "military_cap_white":
        sp.rect(headX + 1, headY - 4, headW - 2, 3, "#f5f6fa");
        sp.rect(headX + 2, headY - 5, headW - 4, 1, "#ffffff");
        sp.rect(headX, headY - 1, headW, 2, "#2a2c38");
        sp.rect(cx - 1, headY - 3, 2, 2, "#e8be4a");
        break;
      case "nun_veil":
        // White wimple headband + long dark nun veil draping down both shoulders
        sp.rect(headX - 1, headY - 2, headW + 2, 2, "#242530");
        sp.rect(headX - 2, headY, headW + 4, 2, "#242530");
        sp.rect(headX, headY + 1, headW, 1, "#f6f7fa");
        sp.rect(headX - 2, headY + 2, 2, 13, "#242530");
        sp.rect(headX + headW, headY + 2, 2, 13, "#242530");
        break;
      case "red_hood":
        // Little Red Riding Hood crimson cloak hood + pale inner lace + gold button pin
        sp.rect(headX - 2, headY - 3, headW + 4, 4, "#c92b36");
        sp.rect(headX, headY - 5, headW, 2, "#c92b36");
        sp.px(headX - 2, headY - 4, "#c92b36"); sp.px(headX + headW + 1, headY - 4, "#c92b36");
        sp.rect(headX - 2, headY + 1, 2, 8, "#a8202a");
        sp.rect(headX + headW, headY + 1, 2, 8, "#a8202a");
        sp.px(headX + headW - 3, headY - 1, "#f5d472");
        break;
      case "dino_hood":
        // Olive-green dinosaur/kaiju hood with side lime-gold horn crests!
        sp.rect(headX - 1, headY - 4, headW + 2, 5, "#606e32");
        sp.rect(headX + 1, headY - 5, headW - 2, 1, "#7c8e42");
        sp.rect(headX - 4, headY - 4, 3, 3, "#a8b84c"); sp.px(headX - 4, headY - 5, "#d8e068");
        sp.rect(headX + headW + 1, headY - 4, 3, 3, "#a8b84c"); sp.px(headX + headW + 3, headY - 5, "#d8e068");
        sp.rect(headX, headY + 1, headW, 1, "#f2f0e6");
        sp.px(cx - 2, headY - 3, "#1e2024"); sp.px(cx + 1, headY - 3, "#1e2024");
        break;
      case "sunglasses_head":
        // Sunglasses perched up on crown/forehead (keeps eyes clearly visible!)
        sp.rect(headX + 2, headY + 1, headW - 4, 1, "#24262e");
        sp.rect(headX + 2, headY + 1, 4, 2, "#14161c");
        sp.rect(headX + headW - 6, headY + 1, 4, 2, "#14161c");
        sp.px(headX + 3, headY + 1, "#626a7a"); sp.px(headX + headW - 5, headY + 1, "#626a7a");
        break;
      case "tanuki_leaf":
        sp.rect(cx - 2, headY - 3, 4, 2, "#4ea846");
        sp.px(cx - 1, headY - 4, "#74cf68");
        sp.px(cx + 2, headY - 2, "#387c32");
        break;
      case "red_bandana":
        sp.rect(headX, headY + 2, headW, 2, "#c92b38");
        sp.rect(headX - 3, headY + 3, 3, 2, "#a8202c");
        sp.px(headX - 3, headY + 5, "#c92b38");
        break;
      case "unicorn_horn":
        sp.rect(cx - 1, headY - 4, 2, 5, "#fff4f8");
        sp.px(cx, headY - 5, "#ffdbe8");
        sp.px(cx - 1, headY - 2, "#f0b4cc"); sp.px(cx, headY - 4, "#f0b4cc");
        break;
      case "axolotl_fins":
        for (const side of [-1, 1]) {
          const fx = side < 0 ? headX - 5 : headX + headW;
          sp.rect(fx, headY + 4, 5, 2, "#e84a7e");
          sp.rect(fx + (side < 0 ? 1 : 0), headY + 6, 4, 2, "#f576a0");
          sp.px(fx + (side < 0 ? -1 : 5), headY + 3, "#ff9cbc");
          sp.px(fx + (side < 0 ? -1 : 5), headY + 6, "#e84a7e");
        }
        break;
      case "wrestler_mask":
        // Keep the 3x3 eye openings (headX+2..headX+4, headY+5..headY+7) and (headX+headW-5..headX+headW-3, headY+5..headY+7) clear
        sp.rect(headX, headY + 1, headW, 4, "#c92434");
        sp.rect(headX, headY + 5, 2, 3, "#c92434");
        sp.rect(headX + headW - 2, headY + 5, 2, 3, "#c92434");
        sp.rect(cx - 1, headY + 5, 2, 3, "#c92434");
        sp.rect(headX + 2, headY + 4, 3, 1, "#f5d472");
        sp.rect(headX + headW - 5, headY + 4, 3, 1, "#f5d472");
        sp.rect(headX + 2, headY + 8, 3, 1, "#f5d472");
        sp.rect(headX + headW - 5, headY + 8, 3, 1, "#f5d472");
        sp.rect(cx - 1, headY + 1, 2, 3, "#f5d472");
        break;
    }
  }

  // Draw Lorou's signature crossed blue+red X hairpin after bangs & accessories so bangs never cover it
  if (bodyForm === "lorou") {
    sp.px(headX + headW - 3, headY + 3, "#2458b8");
    sp.px(headX + headW - 2, headY + 4, "#2458b8");
    sp.px(headX + headW - 2, headY + 3, "#d93b4b");
    sp.px(headX + headW - 3, headY + 4, "#d93b4b");
  }

  return sp;
}

export function renderDiorama({ sceneCode = "forest_bistro", role = null as SpriteRoleDna | null, outfitId = "orig", ageStage = "adult", wearDrawnOutfit = ageStage === "adult", poseId = 0, blink = false } = {}) {
  const s = new PixelSurface(PIXEL_W, PIXEL_H);
  renderScenePixels(s, sceneCode);
  if (role) {
    const cx = Math.floor(PIXEL_W / 2);
    // Ground contact shadow right on y = GROUND_Y
    s.blendRect(cx - 9, GROUND_Y, 18, 3, "#12101a", 0.36);
    s.blendRect(cx - 7, GROUND_Y + 2, 14, 2, "#12101a", 0.2);
    const layer = renderCharacterToLayer(role, { outfitId, ageStage, wearDrawnOutfit, poseId, blink });
    // Align layer foot (y=44) onto GROUND_Y
    s.blitWithOutline(layer, cx - 24, GROUND_Y - 44, role.outline || "#1e1e26");
  }
  return s;
}

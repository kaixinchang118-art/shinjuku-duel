'use strict';
/* 绘图工具：尺寸和缓动、图片加载、速度线、裂纹。 */
const W = 1280, H = 720, GY = 612, STAGE = 2100, TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const hash = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const eOut = k => 1 - (1 - k) ** 3, eIn = k => k ** 3, eIO = k => k * k * (3 - 2 * k), eBack = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const INK = '#0b0a10', PAPER = '#f4f0e4';
const SONG = '"NS","Noto Serif CJK SC","Songti SC","SimSun",serif', BRUSH = '"ZM","STXingkai","KaiTi",cursive';
let RS = 1; // 画面渲染倍率：窗口越大越高，漫画层的线条才锐利

const mkCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

/* ---- 图片 ---- */
const IMG = {};
const FILES = ['k1pull', 'k1push', 'k1void', 'k1voidM', 'c1a', 'c1aM', 'c2a', 'c2f', 'c2m', 'c2s', 't1', 't2', 'i1wake', 'i1void', 'i2tear', 'win1', 'lose1', 'win2', 'lose2', 'cvS', 'cvG', 'inkA', 'inkB', 'splat', 'grain', 'hud', 'st1sky', 'st1town', 'st1road', 'st1rock', 'vsBack', 'vsGojo', 'sel1b', 'sel1f', 'sel2b', 'sel2f', ...['blue', 'redorb', 'red', 'hollow', 'void', 'slash', 'arrow', 'shrine', 'summon'].map(k => 'sp_' + k), 'ar_still', 'ar_storm', 'ar_abyss'];
function loadImages(onStep) {
  let n = 0;
  const paths = { ...Object.fromEntries(FILES.map(k => [k, `assets/img/${k}.webp`])), ...fighterImages };
  const names = Object.keys(paths);
  return Promise.all(names.map(k => new Promise((ok, bad) => {
    const im = new Image(); im.onload = () => { IMG[k] = im; onStep?.(++n / names.length); ok(); }; im.onerror = () => bad(new Error('图片加载失败：' + k)); im.src = paths[k];
  })));
}
/* 铺满矩形；fx/fy 是焦点（0-1），z 是额外放大 */
function cover(c, im, x, y, w, h, fx = .5, fy = .5, z = 1) {
  const s = Math.max(w / im.width, h / im.height) * z, dw = im.width * s, dh = im.height * s;
  const dx = clamp(x + w / 2 - dw * fx, x + w - dw, x), dy = clamp(y + h / 2 - dh * fy, y + h - dh, y); c.drawImage(im, dx, dy, dw, dh); return { x: dx, y: dy, w: dw, h: dh };
}

/* ---- 图形 ---- */
function poly(c, pts) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }
function speedLines(c, cx, cy, r0, n, seed, col, wid = .5, squash = .7) {
  c.fillStyle = col; c.beginPath();
  for (let i = 0; i < n; i++) {
    const h1 = hash(seed + i * 3.1), h2 = hash(seed * 1.7 + i * 7.3), a = (i + h1) * TAU / n, w = TAU / n * wid * (.25 + h2), r = r0 * (.85 + h2 * .9), R = 1700;
    c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * squash); c.lineTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R); c.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R);
  } c.fill();
}
function crack(c, x0, y0, x1, y1, amp, seed, n = 12) { // 折线裂纹，返回点列
  const p = [], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1; for (let i = 0; i <= n; i++) { const t = i / n, o = (hash(seed + i * 1.37) - .5) * amp * (i && i < n ? 1 : .2); p.push([x0 + dx * t - dy / L * o, y0 + dy * t + dx / L * o]); } return p;
}
function strokePts(c, p, col, w) { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'miter'; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); }

function wash(c, col, a = 1, op = 'source-over') { if (a <= 0) return; c.save(); c.setTransform(RS, 0, 0, RS, 0, 0); c.globalCompositeOperation = op; c.globalAlpha = a; c.fillStyle = col; c.fillRect(0, 0, W + 1, H + 1); c.restore(); } // 多铺一个像素：画面宽度取整后，最右一列才不会漏出底下的画面

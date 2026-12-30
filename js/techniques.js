'use strict';
/* 招式的样子。每招有三层：彩色贴图当主体，流体轮廓（flow）给出翻卷撕裂的形状，笔触（Brush）和碎块补上力道。
   坐标是世界坐标，一格就是屏幕一个像素。颜色在 paint.js 的 SKIN 里改。 */
const loopU = (t, i, n, v) => { const T = t * v + i / n; return [T % 1, Math.floor(T)]; }; // 源源不断的一组东西里，第 i 个走到哪了、是第几轮

/* ---- 五条悟 ---- */
/* 苍：蓝色的漩涡，四周的光和碎块打着转往里掉。r 是核心的大小 */
function drawBlue(c, x, y, r, t, seed = 0) {
  if (r < 2) return; const big = r > 30, z = 1 + Math.sin(t * .6 + seed) * .03;
  if (big) {
    const k = new Brush(); flowLoop(c, 'swirl', t * .6 + seed * 3, x, y, r / 50, r / 53, 'blue');
    for (let i = 0; i < 9; i++) { const [u, n] = loopU(t, i, 9, .036), h = hash(i * 3.1 + n * 1.7 + seed), g = hash(i * 5.3 + n * 2.9), a = h * TAU + u * 1.3, R = r * lerp(4.6, 1.5, u ** .7); k.coil(x, y, R, R * lerp(.76, .55, u), a, a + .34 + g * .5, (r * .08 + 2 + g * r * .13) * Math.sin(Math.PI * Math.min(1, u * 1.08 + .04)), i + n * 7, { k: .74, sq: .92, t }); } k.paint(c, 'blue', 1);
    for (let i = 0; i < 7; i++) { const [u, n] = loopU(t, i, 7, .024), h = hash(i * 2.7 + n + seed), a = h * TAU + u * u * 6, R = r * lerp(4.2, .7, u ** .85); shard(c, x + Math.cos(a) * R, y + Math.sin(a) * R * .92, r * (.12 + hash(i + n * 3) * .17) * (1 - u * .55) * Math.min(1, u * 6), a * 2 + t * .1, i + n, 'blue'); }
  }
  spell(c, r > 85 ? 'blueL' : big ? 'blue' : 'blueS', x, y, r * 5.3 * z, 1, .495, .497, t * .15 + seed); if (big) spell(c, 'blue', x, y, r * 2.9 * z, 1, .495, .497, t * .27 + seed + 1);
}
/* 苍吸着地面：碎屑和尘土被扯离地面 */
function drawDrag(c, x, y, r, t) {
  const k = new Brush(); for (let i = 0; i < 8; i++) { const [u, n] = loopU(t, i, 8, .04), h = hash(i * 4.1 + n * 2.3), s = i % 2 ? 1 : -1, x0 = x + s * r * (2.4 + h * 4.6), q = eIn(u); k.sweep(lerp(x0, x, q), lerp(GY + 6, y, q), lerp(x0, x, Math.min(1, q + .24)), lerp(GY + 6, y, Math.min(1, q + .24) ** 1.5), (2 + h * 4) * Math.sin(Math.PI * u), -s * .16, i + n, .3, t); } k.paint(c, 'blue', 1, 1.4);
}
/* 赫：从指尖轰出去，先是一道红色的冲击，随后撕成翻卷的红焰。d 朝向，L 射程 */
function drawRed(c, x, y, d, L, t) {
  const k = eOut(seg(t, -1, 5)), S = L / 330, gone = seg(t, 7, 11), b = new Brush(), ink = new Pen(), m = d > 0 ? 0 : Math.PI;
  for (let i = 0; i < 17; i++) { const h = hash(i * 2.9), g = hash(i * 6.1), a = ((i + .5) / 17 * 2 - 1) * .33 + (h - .5) * .07 - .02, l1 = L * (.78 + g * .5) * eOut(seg(t, h * 2, 6 + h * 3)), l0 = L * 1.14 * eIO(seg(t, 4 + h * 4, 20)); if (l1 < l0 + 20) continue; const C = Math.cos(a) * d, D = Math.sin(a), M = lerp(l0, l1, .55); (i % 3 ? b : ink).path([[x + C * l0, y + D * l0], [x + C * M - D * (g - .5) * 40, y + D * M + (g - .5) * 30], [x + C * l1, y + D * l1]], (3 + g * g * 13) * (1 - seg(t, 8, 22) * .8), .76); }
  ink.draw(c, INK); flow(c, 'jet', (t - 2) / 2.1, x - d * 20, y, d * S * .98, S * .92, 'red'); flow(c, 'jet', (t - 3.5) / 2.1, x - d * 12, y, d * S * .7, -S * .56, ['#8c0a20', '#e6182e', '#ff6a5a', '#ffeae4', '#ffffff']); b.paint(c, 'red', 1); if (gone < 1) spell(c, 'red', x, y, L * 1.2 * lerp(.3, 1, k), d, .168, .6, Math.sin(t * 2.2) * .012, 1 - gone);
  const q = new Brush(); for (let i = 0; i < 3; i++) { const u = seg(t, i * 2.2, 13 + i * 3), R = L * (.5 + .3 * i) * eOut(u); if (u > 0 && u < 1) q.torn(x, y, R, 6 + i, (26 - i * 4) * (1 - u) ** .6, i * 13 + 2, { a0: m - .42, a1: m + .38, t, len: 1.2 }); } q.paint(c, 'red');
  for (let i = 0; i < 16; i++) { const h = hash(i * 7.7), g = hash(i * 3.3), u = seg(t, h * 3, 17 + g * 9), a = (h - .5) * .95, l = L * eOut(u) * (.5 + g * .72); if (u > 0 && u < 1) shard(c, x + Math.cos(a) * l * d, y + Math.sin(a) * l, (6 + g * 15) * (1 - u), i + t * .3, i, 'red'); }
}
/* 赫还没出手：红色的球往外弹着光屑 */
function drawFlare(c, x, y, r, t) {
  if (r < 4) return; const k = new Brush(); for (let i = 0; i < 12; i++) { const [u, n] = loopU(t, i, 12, .062), h = hash(i * 4.1 + n), a = h * TAU - u * .7, q = r * lerp(.42, 1.5, eOut(u)); k.coil(x, y, q, q + r * (.2 + h * .3), a, a - .34, r * .075 * (1 - u) + 1, i + n, { k: .3, t }); } k.paint(c, 'red', 1); spell(c, r > 120 ? 'redorbL' : 'redorb', x, y, r * 2.35 * (1 + Math.sin(t * .8) * .04), 1, .507, .497, -t * .17); if (r > 60) spell(c, 'redorb', x, y, r * 1.3, 1, .507, .497, -t * .3);
}
/* 赫（贴身）：以自己为中心往外炸开。这一层画在人物后面 */
const repelK = t => lerp(.25, 1, eOut(seg(t, 0, 7)));
function drawRepel(c, x, y, t) { const k = repelK(t); blow(c, t / 1.6, x, y, 2.75 * k, 2.45 * k, 'red', .5, GY); }
/* 往外推的冲击：撕碎的弯刃和碎块一层追着一层 */
function drawRepelFront(c, x, y, t, skin = 'red') {
  if (t >= 20) return; const k = new Brush(); for (let i = 0; i < 3; i++) { const u = seg(t, i * 2, 13 + i * 3), R = (170 + i * 105) * eOut(u); if (u > 0 && u < 1) k.torn(x, y, R, 9 + i * 2, (30 - i * 6) * (1 - u) ** .7, i * 17 + 1, { t, sq: .92, len: .85 }); } k.paint(c, skin);
  for (let i = 0; i < 16; i++) { const h = hash(i * 7.7), g = hash(i * 3.3), v = seg(t, 0, 13 + g * 10), a = i * TAU / 16 + h, l = 80 + eOut(v) * (190 + h * 260); if (v < 1) shard(c, x + Math.cos(a) * l, y + Math.sin(a) * l * .85, (6 + g * 15) * (1 - v), i + t * .3, i, skin); }
}
/* 无下限：越靠近越慢的空间。蓝色的波纹一层挤着一层，飞来的碎块停在外面 */
function drawInfinity(c, x, y, t, d, a = 1) {
  const k = new Brush(), z = lerp(1.6, 1, eOut(seg(t, 0, 9))); for (let n = 0; n < 5; n++) { const r = (118 + 116 / 1.75 ** n) * z, s = n % 2 ? -1 : 1, A = n * 1.9 + t * (.022 + n * .012) * s; k.torn(x, y, r, 8 - n, (24 - n * 3.4) * a, n * 21 + 3, { a0: A, a1: A + TAU, sq: 1.12, t, len: .72 }); } k.paint(c, 'blue');
  for (let i = 0; i < 13; i++) { const h = hash(i * 5.3), b = (h - .5) * 2.3 + (d > 0 ? 0 : Math.PI), r = (262 + 44 * hash(i * 2.1) + Math.sin(t * .1 + i) * 3) * z; shard(c, x + Math.cos(b) * r, y + Math.sin(b) * r * 1.05, (5 + h * h * 17) * a * Math.min(1, t / 6), i + t * .012, i, 'blue'); }
}
/* 茈的球 */
function hollowBall(c, x, y, r, t, k = 1, a0 = 0, a1 = TAU) { // a0 到 a1 是电往哪边窜
  if (r < 3) return; const z = 1 + Math.sin(t * .7) * .025; flowLoop(c, 'swirl', t * .7, x, y, r / 72 * k, r / 72 * k, 'vio', { rot: t * .05 }); spell(c, 'ball', x, y, r * 3.3 * z, 1, .5, .5, t * .06); const b = new Brush(), n = t >> 2; b.torn(x, y, r * 1.36, 7, r * .13, 5 + (t >> 1) * .0, { a0: t * .13, a1: t * .13 + TAU, t, len: .8 }); for (let i = 0; i < 4; i++) { const a = lerp(a0, a1, hash(n * 1.3 + i * 4.7)), l = r * (1.5 + hash(n + i * 2.3) * .9); b.bolt(x + Math.cos(a) * r * .75, y + Math.sin(a) * r * .75, x + Math.cos(a) * l, y + Math.sin(a) * l, 3 + r * .05, n + i * 7, .2, 1); } b.paint(c, 'vio', 1);
}
/* 茈：苍和赫绕着转拢 → 叠成一颗 → 弹出去犁开地面 */
function drawHollow(c, e, { FUSE, GO }) {
  const t = e.t, x = e.x, y = GY + e.y, d = e.dir;
  if (t < FUSE) {
    const k = eIn(seg(t, 10, FUSE)), a = -.6 + t * .05 + k * 6, R = 215 * (1 - k), at = (s, b = a, q = R) => [x + Math.cos(b) * q * s * d, y + Math.sin(b) * q * .55 * s];
    for (const s of [-1, 1]) { const p = new Brush(); for (let j = 0; j < 3; j++) { const P = []; for (let i = 0; i <= 14; i++) { const u = i / 14; P.push(at(s, a - (1.7 - j * .35) * (1 - u), (R + j * 15 - 15) * (1 + .05 * Math.sin(u * 9 + j * 2 + t * .3)))); } p.path(P, (19 - j * 6) * seg(t, 8, 20), .8); } p.paint(c, s < 0 ? 'blue' : 'red'); }
    if (t > 22) { const b = new Brush(), n = t >> 2; for (let i = 0; i < 3; i++) b.bolt(...at(-1), ...at(1), 4 + k * 5, n * 3 + i, .3, 1); b.paint(c, 'vio', 1); }
    drawBlue(c, ...at(-1), 44 * eOut(seg(t, 0, 12)), t); drawFlare(c, ...at(1), 100 * eOut(seg(t, 5, 17)), t); return;
  }
  if (e.b) return; const T = t - FUSE;
  if (t < GO) { blow(c, T / 1.7, x, y, 1.75, 1.75, 'vio', 1); const p = new Brush(); for (let i = 0; i < 14; i++) { const [u, n] = loopU(t, i, 14, .055), h = hash(i * 2.7 + n), a = h * TAU + u, q = e.r * lerp(4.4, 1.2, u ** .7); p.coil(x, y, q, q * .72, a, a + .4, 11 * Math.sin(Math.PI * u), i + n, { k: .7, t }); } p.paint(c, 'vio', 1); return hollowBall(c, x, y, e.r, t); }
  const q = new Pen(), p = new Brush(); for (let i = 0; i < 16; i++) { const h = hash((t >> 1) * 1.3 + i * 3.1), o = (i / 15 * 2 - 1) * e.r * 1.25, b = Math.sqrt(Math.max(0, 1.6 - (o / e.r) ** 2)) * e.r * .8, l = 160 + h * 560, w = 4 + (1 - Math.abs(o) / e.r / 1.3) * 12; if (i % 3) p.sweep(x - d * b, y + o, x - d * (b + l), y + o * (1 + h * .2), w, .03 * (h - .5), i, .08, t); else q.line(x - d * b, y + o, x - d * (b + l), y + o * 1.1, w * .8, .06); }
  q.draw(c, INK); p.paint(c, 'vio', 1); for (const s of [-1, 1]) flowLoop(c, 'flame', t / 2 + s * 5, x - d * e.r * .5, y + s * e.r * .52, 1.5 * s, 1.9, 'vio', { rot: -d * Math.PI / 2 }); const z = 1 + (t % 4 < 2 ? .03 : -.03); spell(c, 'hollow', x, y, e.r / .16 * z, d, .755, .525, 0); spell(c, 'ball', x, y, e.r * 2.7, 1, .5, .5, t * .2);
}
/* 引爆：紫色的能量炸开、翻滚，再从中心散掉。画在人物后面，里面的人只剩一圈白边 */
const hollowR = e => 400 * (e.t - e.b < 1 ? .12 : eOut(seg(e.t - e.b, 1, 15))), hollowGone = e => eIO(seg(e.t - e.b, 40, 64));
function drawVanish(c, e) {
  const b = e.t - e.b, x = e.x, y = GY + e.y, k = hollowR(e) / 400, n = b >> 2, B = new Brush(), g = 1 - seg(b, 30, 50);
  c.save(); c.globalAlpha = .5 * seg(b, 0, 5) * (1 - seg(b, 34, 60)); c.fillStyle = '#1c0542'; c.fillRect(x - 1500, -90, 3000, H + 180); c.restore();
  c.save(); c.beginPath(); c.rect(x - 1600, -200, 3200, GY + 206); c.clip(); flow(c, 'burst', b / 2.4, x - 60 * k, y + 20, 3.3 * k, 2.9 * k, 'blue', { rot: 2 }); flow(c, 'burst', b / 2.4, x + 60 * k, y - 10, -3.3 * k, 2.9 * k, 'red', { rot: 1 }); flow(c, 'nova', b / 3.1, x, y, 3 * k, 2.8 * k, 'vio'); flow(c, 'nova', b / 3.1 + 1.5, x, y, -1.9 * k, 1.8 * k, ['#4d10a6', '#9431f0', '#e08aff', '#fff2ff', '#ffffff'], { rot: .9 }); c.restore();
  if (g > 0) { for (let i = 0; i < 6; i++) { const a = hash(n * 1.7 + i * 3.9) * TAU, l = (330 + hash(n + i * 2.1) * 260) * k; B.bolt(x + Math.cos(a) * 60, y + Math.sin(a) * 50, x + Math.cos(a) * l, y + Math.sin(a) * l * .85, 15 * g, n * 5 + i, .17, 3); } B.paint(c, 'vio', 1); }
  { const u = seg(b, 0, 40); if (u < 1) flow(c, 'burst', u * 18, x, GY + 6, 4.6 * eOut(seg(u, 0, .5)), .42, 'vio'); } { const u = seg(b, 4, 26), q = new Brush(); if (u > 0 && u < 1) q.torn(x, y, 470 * eOut(u), 13, 40 * (1 - u) ** .7, 7, { t: b, sq: .86, len: .8 }).paint(c, 'vio'); } for (let i = 0; i < 22; i++) { const h = hash(i * 7.7), m = hash(i * 3.3), v = seg(b, m * 6, 26 + m * 26), a = i * TAU / 22 + h, l = 60 + eOut(v) * (320 + h * 380); if (v > 0 && v < 1) shard(c, x + Math.cos(a) * l, y + Math.sin(a) * l * .8, (10 + m * 24) * (1 - v), i + b * .15, i, 'vio'); }
}

/* 无量空处：信息从四面八方灌进脑子里。n 根光丝打着旋往里收，pull 收紧到一点 */
function flood(c, x, y, t, w, n, seed, pull) {
  const A = new Brush(), B = new Brush(); for (let i = 0; i < n; i++) { const [u, m] = loopU(t, i * 1.618, 1, .021 + .012 * hash(i * 3.7 + seed)), h = hash(seed + i * 9.1 + m * 3.3), g = hash(seed + i * 4.7 + m), a = h * TAU + u * u * 1.5, r = lerp(820, 30, u ** .7) * (1 - pull * .75), W = (3 + g * g * 30) * w * Math.sin(Math.PI * Math.min(1, u * 1.06 + .02)) * (.4 + r / 800); (h > .7 ? B : A).coil(x, y, r, r * lerp(.62, .34, u), a, a + (.05 + g * .13) * (1 + u * 2.2), W, seed + i + m, { k: .8, sq: .8, wob: .012, t }); } A.paint(c, 'void', 1); B.paint(c, 'vio', 1);
}

/* ---- 宿傩 ---- */
/* 解：往前飞的刀口，黑红的碎刃拖在后面 */
function drawBlade(c, x, y, d, r, t) {
  const k = eOut(seg(t, 0, 4)), b = new Brush(), q = new Pen(), n = t >> 1; for (let i = 0; i < 13; i++) { const h = hash(i * 2.3 + n), g = hash(i * 4.9 + n * 3), o = (i / 12 * 2 - 1 + (g - .5) * .2) * r * 1.15 * k, X = 14 + Math.abs(o) * .34 + g * 30, l = 60 + h * h * 300; (i % 2 ? b : q)[i % 2 ? 'sweep' : 'line'](x - d * X + o * .3, y + o, x - d * (X + l) + o * .3, y + o + 4, 2.5 + g * 6, i % 2 ? .02 : .05, i, .06); } q.draw(c, INK, PAPER, 1.2); b.paint(c, 'red', 1);
  gash(c, x - d * 26, y, -1.18 * d + .1, r * 1.35 * k, 25, .33, 3 + (t >> 1) % 3); spell(c, 'slash', x, y, r * 4.2 * k, d, .5, .52, -.62 * d); gash(c, x + d * 10, y, -1.02 * d, r * 1.55 * k, 17, .3, 8 + (t >> 1) % 3);
}
/* 解（多段）：角度、长短都不一样的刀口接连落下，最后一刀劈开 */
function drawLattice(c, e) {
  const y = GY + e.y, d = e.f.dir; (e.L || []).forEach(([a, o, q, l], i) => { const s = i * 3; gash(c, e.x + o, y + q, a, l, 26, seg(e.t, s - 1, s + 17), i * 3.7 + 1); }); const u = seg(e.t, 30, 50); if (u <= 0) return; const k = eOut(seg(u, 0, .2)), z = 1 - seg(u, .5, 1);
  gash(c, e.x, y, -.42 * d, 610, 62, u, 5); spell(c, 'slash', e.x, y, 1000 * k, d, .5, .52, 0, z); gash(c, e.x, y, -.44 * d, 640, 30, u, 9);
}
/* 贴在地上的蛛网：裂口从脚下爬出去，丝线松松垮垮地挂在中间 */
function web(p, x, y, r, k, w, seed, sq = .2) {
  const n = 13, A = i => (i + hash(seed + i) * .75) * TAU / n, at = (a, q) => [x + Math.cos(a) * q, y + Math.sin(a) * q * sq], J = i => r * (.62 + hash(seed + i * 3) * .5); for (let i = 0; i < n; i++) {
    const a = A(i), L = J(i) * k, P = []; for (let m = 0; m <= 7; m++) { const u = m / 7; P.push(at(a + (hash(seed + i * 5 + m) - .5) * .13 * u + Math.sin(u * 4 + i) * .035, L * u)); } p.path(P, w * (.8 + hash(seed + i) * .7), .02);
    for (let j = 1; j < 6; j++) { const h = hash(seed + i * 9 + j), q = r * (j - .3 + h * .5) / 6; if (h < .16 || q > L || q > J((i + 1) % n) * k) continue; const b = i === n - 1 ? A(0) + TAU : A(i + 1), Q = []; for (let m = 0; m <= 6; m++) { const u = m / 6; Q.push(at(lerp(a, b, u), q * (1 + (h - .5) * .12 * u) * (1 - Math.sin(Math.PI * u) * (.1 + h * .12)))); } p.path(Q, w * (.35 + h * .35), .5); }
  } return p;
}
/* 捌·蜘蛛丝：脚下先裂开一张网，再从地里斩上来 */
function drawPillar(c, e) {
  const k = eOut(seg(e.t, 0, 14)), w = 1 - seg(e.t, 28, 42), d = e.f.dir; if (w > 0) web(new Brush(), e.x, GY + 5, 250, k, 13 * w, 3, .24).paint(c, 'red');
  if (e.t > 16) { const u = seg(e.t, 16, 38); flow(c, 'burst', (e.t - 16) / 1.6, e.x, GY + 4, 1.5, .5, 'red'); spell(c, 'slash', e.x, GY - 215, 520 * eOut(seg(u, 0, .2)), d, .5, .52, -1.02 * d, 1 - seg(u, .45, .9)); } [[0, 0, 46, 235, .06], [-44, 2, 22, 180, -.13], [40, 3, 24, 205, .15], [-82, 4, 13, 125, -.26], [80, 5, 14, 145, .28]].forEach(([o, s, m, h, a], i) => gash(c, e.x + o * 1.15, GY + 6 - h * .94, -Math.PI / 2 + a, h, m, seg(e.t, 16 + s, 38 + s), i * 2.9 + 2));
}
/* 十种影法术：影子像烧起来一样从地里往上窜，尖端卷着往前扑。hot 是落地时斩开的刀口 */
function drawSpikes(c, e) {
  const d = Math.sign(e.vx) || 1, S = e.S || [], life = s => { const n = e.t - s.t; return eOut(seg(n, 0, 5)) * (1 - eIO(seg(n, 9, 19))); };
  if (e.hot) { S.forEach((s, j) => { const n = e.t - s.t; gash(c, s.x + s.l * 40, GY + 8 - s.h * .62, -Math.PI / 2 + s.l * .9 + d * .22, s.h * .74, 26, seg(n, -1, 18), j * 3.1 + 1); }); return; }
  const p = new Brush(); S.forEach((s, j) => { const n = e.t - s.t, k = life(s); if (k <= 0) return; for (let i = 0; i < 2; i++) { const h = hash(j * 7 + i * 3.1), H0 = s.h * (1.25 + h * .5) * k, P = [], x0 = s.x + (h - .5) * 84; for (let q = 0; q <= 12; q++) { const u = q / 12; P.push([x0 + d * H0 * (.16 + h * .3) * u * u + s.l * H0 * .5 * u + Math.sin(u * 6 + h * 9 + n * .35) * 13 * u, GY + 14 - H0 * u * (1.06 - .22 * u)]); } p.path(P, (30 + h * 30) * (.4 + k * .6), .02); } }); p.paint(c, 'dark', 0, 2.6);
  S.forEach((s, j) => { const k = life(s); if (k > .02) flowLoop(c, 'flame', e.t / 1.6 + j * 4, s.x + d * 10, GY + 18, (.95 + hash(j * 2.3) * .5) * (j % 2 ? 1 : -1), s.h / 128 * k, 'dark', { rot: d * .2 + s.l * .4 }); });
  S.forEach((s, j) => { const n = e.t - s.t; for (let i = 0; i < 5; i++) { const h = hash(j * 9 + i * 3.3), v = seg(n, i, 13 + h * 7); if (v > 0 && v < 1) shard(c, s.x + (h - .5) * 130 * (1 + v), GY - eOut(v) * (60 + h * 190) + v * v * 90, (4 + h * 12) * (1 - v), i + n * .2, i + j, 'dark'); } });
}
/* 解（四道）：先在地上裂开一道口子，再从天上劈下来 */
function drawBolt(c, e) {
  const t = e.t - e.wait - 5, d = e.dir; if (t < 0) { new Brush().sweep(e.x - 62, GY + 5, e.x + 62, GY + 2, 9 * seg(t, -5, -1), .03, e.wait).paint(c, 'red', 1); return; }
  const u = seg(t + 1, 0, 17), k = eOut(seg(u, 0, .18)); if (u >= 1) return; spell(c, 'slash', e.x - d * 8, GY - 330, 830 * k, d, .5, .52, -.72 * d, 1 - seg(u, .4, .8)); gash(c, e.x, GY - 330, -1.17 * d, 385, 36, u, e.wait + 2); flow(c, 'burst', t / 1.4, e.x - d * 145, GY + 4, 1.1, .5, 'red');
}
/* 灶·开 的炎箭：箭身是火，后面拖着翻卷的火舌 */
function drawArrow(c, x, y, d, L, t, fire = 1) {
  if (fire) { for (const [o, s, z] of [[0, 1, 1.25], [-14, -1, .95], [15, 1, .85]]) flowLoop(c, 'flame', t / 1.7 + o, x - d * L * (.02 + z * .04), y + o, s * .82 * z, L / 175 * z, 'fire', { rot: -d * Math.PI / 2 }); const b = new Brush(); for (let i = 0; i < 9; i++) { const [u, n] = loopU(t, i, 9, .085), h = hash(i * 3.1 + n), o = (h - .5) * 96; b.sweep(x - d * (u * L * .9), y + o * (1 - u * .5), x - d * (u * L * .9 + 50 + h * 90), y + o * (1 - u * .5) + (h - .5) * 14, (3 + h * 5) * Math.sin(Math.PI * u), .1, i + n, .2, t); } b.paint(c, 'fire', 1, 1.4); }
  spell(c, 'arrow', x, y + Math.sin(t * 1.3) * 1.5, L * (1 + Math.sin(t * .9) * .02), d, .84, .5);
}
/* 拉弓：两道弓臂是窜着的火，箭在中间一点点成形 */
function drawBow(c, x, y, d, u, t) {
  const p = new Brush(), q = new Pen(), H0 = 118 * u, pull = 128 * u; for (const s of [-1, 1]) { const P = []; for (let i = 0; i <= 12; i++) { const k = i / 12; P.push([x + d * (22 - 82 * k * k + Math.sin(k * Math.PI) * 18 + Math.sin(k * 9 + t * .5) * 4 * k), y + s * H0 * k]); } p.path(P, 23, .22); q.line(x - d * 60, y + s * H0, x - d * (60 + pull), y, 2.6, .5); } q.draw(c, '#ffdf8e', '#2b0509', 1.4); flowLoop(c, 'flame', t / 2, x + d * 14, y + 26 * u, .62 * u, .8 * u, 'fire'); p.paint(c, 'fire'); for (const s of [-1, 1]) flowLoop(c, 'flame', t / 2 + s * 4, x - d * 58, y + s * H0 * .98 + 12, .34 * u * s, .5 * u, 'fire'); drawArrow(c, x + d * 40, y, d, 330 * u, t, 0);
}
/* 炸开的火：几团红焰先后翻卷着往上窜，烧尽后散成几缕，地上留着小火。
   front 为 0 时画在人物后面，是大团的火；为 1 时画前面的火舌和火星 */
const BLAZE = [[-165, 1.45, -1, 3, 'hell'], [175, 1.6, 1, 4, 'hell'], [-235, 1, 1, 5, 'fire'], [240, 1.1, -1, 4, 'fire'], [-100, 1.6, 1, 2.5, 'fire'], [120, 1.5, -1, 1, 'fire'], [10, 2, 1, 0, 'fire']];
function drawBlaze(c, x, t, z, front) {
  if (t > 44) return; const y = GY + 10; if (!front) {
    const u = seg(t, 0, 20); if (u < 1) flow(c, 'burst', u * 17, x, GY + 6, 3.3 * z * eOut(seg(t, 0, 7)), .3 * z, 'fire'); const b = new Brush(); for (let i = 0; i < 18; i++) { const h = hash(i * 3.9), g = hash(i * 8.3), v = seg(t, 0, 9 + g * 7), a = Math.PI * (1.05 + .9 * (i + h * .7) / 18), l = eOut(v) * (250 + g * 250) * z, m = lerp(.35, 1, eIO(seg(v, .15, 1))) * l; if (v < 1) b.sweep(x + Math.cos(a) * m, y + Math.sin(a) * m * .82, x + Math.cos(a) * l, y + Math.sin(a) * l * .82, (16 + g * 26) * (1 - v * .7), (h - .5) * .3, i, .4, t, .015); } b.paint(c, 'fire');
    if (t < 30) { const k = eOut(seg(t, -1, 7)); blow(c, t / 1.55, x, y - 105 * z, 2.35 * z * k, 2.5 * z * k, 'fire', .9, GY); }
    for (const [o, s, d, at, skin] of BLAZE) { const n = t - at; if (n < 0) continue; const k = eOut(seg(n, 0, 7)); flow(c, 'fire', n / 2.2, x + o * z * (.6 + .4 * k), y, d * s * z * lerp(.6, 1, k), s * z * k * 1.12, skin); } return;
  }
  const w = eOut(seg(t, 2, 8)) * (1 - seg(t, 32, 45)); if (w > 0) for (const [o, s, n] of [[-285, .62, 0], [262, .75, 5], [-170, .46, 9], [160, .5, 3], [-40, .42, 12], [60, .5, 7]]) flowLoop(c, 'flame', t / 2 + n, x + o * z, y + 4, s * z * (n % 2 ? 1 : -1), s * 1.1 * z * w, 'fire');
  for (let i = 0; i < 34; i++) { const h = hash(i * 5.9), g = hash(i * 2.3), u = seg(t, 1 + h * 13, 22 + g * 22); if (u <= 0 || u >= 1) continue; const s = (3 + g * 7) * z * (1 - u), X = x + (h - .5) * 620 * z + Math.sin(t * .2 + i) * 14, Y = y - 60 - eOut(u) * (190 + g * 330) * z; c.fillStyle = SKIN.fire[2 + i % 3]; c.beginPath(); c.moveTo(X, Y - s * 1.7); c.quadraticCurveTo(X + s * .9, Y - s * .3, X + s * .3, Y + s); c.quadraticCurveTo(X - s, Y + s * .3, X, Y - s * 1.7); c.fill(); }
}

/* ---- 出手的瞬间：蓄力、拉弓、踏地。front 为 0 时画在人物后面 ---- */
function drawCast(c, f, front) {
  if (f.state !== 'move') return; const n = f.mf, key = f.id + f.form, d = f.dir, x = f.x, y = GY + f.y, m = f.mname;
  if (!front) { if (key === '1b' && m === 'su' && n >= 9) drawRepel(c, x, y - 176, n - 9); if (key === '1a' && m === 'cut' && n >= 4) { const k = repelK(n - 4); blow(c, (n - 4) / 1.7, x, y - 170, 2.5 * k, 2.3 * k, 'blue', 0, GY); } if (key === '2b' && m === 'su' && n >= 16 && n < 44) web(new Brush(), x, GY + 7, 720, eOut(seg(n, 16, 23)), 17 * (1 - seg(n, 26, 44)), 9, .15).paint(c, 'red'); return; }
  if (m === 'x' && f.id === '1' && n < 12) { const p = new Brush(), u = seg(n, 0, 12), X = x + d * (n < 8 ? 45 : 91), Y = y - (n < 8 ? 251 : 234); for (let i = 0; i < 12; i++) { const h = hash(i * 2.7), a = i * TAU / 12 + h, q = lerp(170, 18, clamp(u * 1.5 - h * .4, 0, 1)); p.coil(X, Y, q + 60 * (1 - u), q, a - .5, a, 9, i, { k: .7, t: n }); } p.paint(c, 'red', 1); drawFlare(c, X, Y, 14 + 34 * u, n); }
  if (key === '2b' && m === 'x' && n >= 8 && n < 26) drawBow(c, x + d * 158, y - 253, d, eOut(seg(n, 8, 22)), n);
  if (key === '1b' && m === 'su' && n >= 9) drawRepelFront(c, x, y - 176, n - 9);
  if (key === '1a' && m === 'su' && n >= 2 && n < 32) drawInfinity(c, x, y - 165, n - 2, d, 1 - seg(n, 26, 32));
  if (key === '1a' && m === 'cut' && n >= 4) drawRepelFront(c, x, y - 170, n - 4, 'blue');
  if (f.id === '2' && m === 'au' && n >= 8) { const p = new Brush(); for (let i = 0; i < 8; i++) { const h = hash(i * 3.3 + (n >> 1)), o = (i - 3.5) * 30; p.sweep(x - d * (40 + h * 60) + o, y - 190 - h * 60, x - d * (110 + h * 120) + o, y - 330 - h * 210, 7 + h * 20, .02, i + n, .22, n, .008); } p.paint(c, 'red'); gash(c, x + d * 46, y - 128, d * 1.1, 190, 26, .3, 3 + (n >> 1) % 4); }
  if (f.id === '2' && m === 'slam') { const z = f.form === 'b' ? 1.35 : 1; web(new Brush(), x, GY + 6, 215 * z, eOut(seg(n, 0, 7)), 11 * (1 - seg(n, 9, 24)), 5, .2).paint(c, 'red', 1); for (const [i, o, a] of [[0, -92, -.5], [1, 88, .55], [2, -34, -.16], [3, 30, .2]]) gash(c, x + o * z, GY - (i < 2 ? 62 : 104) * z, -Math.PI / 2 + a, (i < 2 ? 100 : 140) * z, 22 * z, seg(n, i % 2, 15 + i), i * 3.1 + 4); }
}

/* ---- 式神 ---- */
/* 魔虚罗站在人物后面，从影子里升起来。脚下的影子一直往上窜 */
function drawSummon(c, e) {
  const t = e.t, d = e.f.dir, rise = eOut(seg(t, 0, 26)), out = eIO(seg(t, 116, 142)), k = rise * (1 - out), x = e.x - d * (220 - 85 * seg(t, 24, 32) - 65 * seg(t, 52, 56) - 60 * seg(t, 90, 99)); if (k <= 0) return;
  for (const [o, s, n] of [[-270, 1.5, 0], [-120, 1.9, 5], [60, 2.1, 9], [215, 1.7, 3], [330, 1.1, 7]]) flowLoop(c, 'flame', t / 2.4 + n, x + o * k, GY + 16, s * (n % 2 ? -1 : 1), s * 1.1 * k, 'dark'); flowLoop(c, 'swirl', t / 2, x, GY + 6, 3 * k, .34 * k, 'dark');
  c.save(); c.beginPath(); c.rect(x - 480, -90, 960, GY + 112); c.clip(); spell(c, 'summon', x, GY + 24 + (1 - rise + out) * 560, 590, d, .5, 1); c.restore(); for (const [o, s, n] of [[-205, .8, 2], [150, .95, 8], [285, .7, 11]]) flowLoop(c, 'flame', t / 2 + n, x + o * k, GY + 26, s, s * .8 * k, 'dark');
}

/* ---- 黑闪：命中的一瞬间，街道沉成一片黑，两个人只剩一圈白边，黑色的闪电从拳头前面炸开，里头夹着一丝红 ---- */
const FLASH = { HOLD: 22, OUT: 6 }; // 停多少帧；最后几帧黑幕从中间拉开
const flashing = g => g.bf && g.bf.t < FLASH.HOLD;
function drawFlashBack(c, b) {
  const { HOLD, OUT } = FLASH, t = b.t, open = eIn(seg(t, HOLD - OUT, HOLD)), x0 = CX * PX - 80, y0 = b.y, up = lerp(y0, -90, open), dn = lerp(y0, H + 90, open); c.fillStyle = INK; if (!open) c.fillRect(x0, -90, W + 160, H + 180); else { c.fillRect(x0, -90, W + 160, up + 90); c.fillRect(x0, dn, W + 160, H + 90 - dn); c.fillStyle = PAPER; c.fillRect(x0, up, W + 160, 2.5); c.fillRect(x0, dn - 2.5, W + 160, 2.5); }
  const bolts = new Brush(), red = new Brush(), cuts = new Pen(), bodies = [];
  const k1 = eOut(seg(t + 1, 0, 5)), k0 = eIO(seg(t, HOLD - 9, HOLD)), seed = b.s + (t >> 2) * 7.7;
  const a = (b.dir > 0 ? 0 : Math.PI) - .3 * b.dir + (hash(b.s) - .5) * .24;
  for (const [angle, length, width, s] of [[a, 1080, 78, seed], [a + Math.PI - .16 * b.dir, 900, 57, seed + 31]]) {
    const body = thunder(b.x, b.y, angle, length, width, s, k0, k1);
    bodies.push(body.out);
    // 让红色在折角里断开，几道短笔沿着出拳方向飞出。
    for (let i = 0; i < 17; i++) {
      const h = hash(s + i * 2.7), pos = (i + h) / 18;
      if (pos < k0 || pos > k1) continue;
      const [x, y] = body.at(pos), side = i % 2 ? 1 : -1, R = (1 - pos) * length;
      const dir = angle + side * (.29 + h * .84), l = R * (.12 + .29 * h);
      if (i % 3 === 1) bolts.bolt(x, y, x + Math.cos(dir) * l, y + Math.sin(dir) * l, 10 + 14 * h, s + i, .22, 2);
      const end = Math.min(k1, pos + .045 + .09 * h);
      red.path([body.at(pos), body.at((pos + end) * .5), body.at(end)], (4 + h * 11) * (1 - pos), .3);
      for (let j = 0; j < 3; j++) {
        const d = width * side * (.3 + hash(i + s + j) * .86) * (1 - pos);
        const X = x - Math.sin(angle) * d, Y = y + Math.cos(angle) * d, r = l * (.12 + .16 * j);
        (j ? cuts : red).line(X, Y, X + Math.cos(angle) * r, Y + Math.sin(angle) * r, (3 + h * 6) * (1 - k0), .14);
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    const h = hash(b.s + i * 3.3), dir = a + (i + .6 + h * .5) * TAU / 6;
    const x = Math.cos(dir) * (290 + h * 350), y = Math.sin(dir) * (290 + h * 350);
    bolts.bolt(b.x + x * k0, b.y + y * k0, b.x + x * k1, b.y + y * k1, 14 * (1 - k0), seed + i * 9, .19);
  }
  bolts.draw(c, TINGE.red, PAPER, 1.4);
  hollowShape(c, bodies, 3.4, 2.5, -2.4); cuts.draw(c, PAPER); red.draw(c, TINGE.red);
  const m = t >> 2, i = t < 1 ? 0 : t < 13 ? 1 + m % 2 : t < 16 ? 3 : t < 19 ? 4 : 5, z = .92 + .03 * (t & 1); flow(c, m % 2 ? 'slam1' : 'slam2', i, b.x, b.y, z * b.dir, z * (m % 2 ? -1 : 1), [PAPER, INK, PAPER, INK], { rot: b.dir * -.3 + (m % 2 ? .22 : 0) }); // 炸点垫在两个剪影后面
}
function drawFlashFront(c, b) { // 人和炸点之间窜出来的几丝红
  const t = b.t, n = t >> 2, q = new Brush(), k = 1 - seg(t, FLASH.HOLD - 8, FLASH.HOLD - 2); if (k <= 0) return; for (let j = 0; j < 9; j++) { const h = hash(b.s + n * 3.3 + j * 2.9), g = hash(b.s + n * 7.1 + j * 5.3), A = (b.dir > 0 ? 0 : Math.PI) + (h - .5) * 5, r0 = 60 + g * 130, l = 60 + h * 170; q.sweep(b.x + Math.cos(A) * r0, b.y + Math.sin(A) * r0, b.x + Math.cos(A) * (r0 + l), b.y + Math.sin(A) * (r0 + l), (5 + g * 8) * k, .06, j + n, .3); } q.draw(c, TINGE.red, INK, 1.4);
}

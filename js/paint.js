'use strict';
/* 彩色招式的画笔。招式、领域、变身都用它；标题、选人、结算和打击感仍然是黑白线条（line.js）。
   逐帧轮廓来自 flow.js（流体模拟算出来的火焰和能量），笔触带起伏，不用正圆和直尺线。 */
/* 五层颜色，从最外面的暗边到最里面的亮芯 */
const SKIN = {
  blue: ['#04103c', '#123fc4', '#1f8fff', '#7fe2ff', '#f3feff'],
  red: ['#26040f', '#8c0a20', '#e6182e', '#ff6a5a', '#ffeae4'],
  vio: ['#14022a', '#4d10a6', '#9431f0', '#e08aff', '#fff2ff'],
  fire: ['#2b0509', '#9c0f16', '#e3261b', '#ff7a2a', '#ffdf8e'],
  dark: ['#7438f2', '#0b0713', '#150a26', '#2b1457', '#5a2bb8'],
  void: ['#05061c', '#141a5e', '#3a4fd0', '#8fd4ff', '#ffffff'],
  hell: ['#120206', '#5c0a12', '#b3141a', '#ef4a22', '#ffb35c'],
  dread: ['#8c1822', '#050307', '#12060d', '#26091a', '#4a0f1c']
};

/* ---- 逐帧轮廓 ---- */
const CODE = new Int8Array(128); [...Array(94)].map((_, i) => String.fromCharCode(i + 33)).filter(s => !'"\'\\`'.includes(s)).forEach((s, i) => CODE[s.charCodeAt(0)] = i);
/* 解开一帧，得到五层 Path2D。转得缓的地方连成曲线，转得急的地方留尖 */
function unpack(s) {
  const out = []; let i = 0; const two = () => CODE[s.charCodeAt(i++)] * 90 + CODE[s.charCodeAt(i++)], one = () => (CODE[s.charCodeAt(i++)] - 45) / 2;
  while (i < s.length) {
    const p = new Path2D(); for (let n = two(); n > 0; n--) {
      const m = two(), X = [two() / 2], Y = [two() / 2]; for (let k = 1; k < m; k++) { X.push(X[k - 1] + one()); Y.push(Y[k - 1] + one()); }
      p.moveTo((X[m - 1] + X[0]) / 2, (Y[m - 1] + Y[0]) / 2); for (let k = 0; k < m; k++) { const a = (k + m - 1) % m, b = (k + 1) % m, ux = X[k] - X[a], uy = Y[k] - Y[a], vx = X[b] - X[k], vy = Y[b] - Y[k], mx = (X[k] + X[b]) / 2, my = (Y[k] + Y[b]) / 2; if ((ux * vx + uy * vy) < .2 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) { p.lineTo(X[k], Y[k]); p.lineTo(mx, my); } else p.quadraticCurveTo(X[k], Y[k], mx, my); } p.closePath();
    } out.push(p);
  } return out;
}
const flowLen = name => FLOW[name].d.length, thaw = () => { for (const k in FLOW) FLOW[k].p = FLOW[k].d.map(unpack); }; // 载入时全部解开，一共一百毫秒，打起来就不会顿
/* 画第 n 帧。(x, y) 对准这段动画的发生点，sx、sy 是横竖放大几倍；o.rot 旋转，o.a 透明度，o.from 从第几层画起，o.edge 最外面再描一道边 */
function flow(c, name, n, x, y, sx, sy, skin, o = {}) {
  const F = FLOW[name], i = Math.floor(n), S = SKIN[skin] || skin; if (i < 0 || i >= F.d.length || !sx || !sy || o.a <= 0) return; const P = (F.p ||= [])[i] ||= unpack(F.d[i]);
  c.save(); if (o.a < 1) c.globalAlpha *= o.a; c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale(sx, sy); c.translate(-F.ox, -F.oy); if (o.edge) { c.strokeStyle = o.edge; c.lineJoin = 'round'; c.lineWidth = 5 / Math.abs(sy); c.stroke(P[0]); }
  for (let k = o.from || 0; k < P.length; k++) if (S[k]) { c.fillStyle = S[k]; c.fill(P[k], 'evenodd'); } c.restore();
}
/* 循环播放的那两段（火苗、漩涡） */
const flowLoop = (c, name, n, ...a) => flow(c, name, ((Math.floor(n) % flowLen(name)) + flowLen(name)) % flowLen(name), ...a);

/* ---- 上色的笔触 ---- */
/* 局部反光。按颜色缓存一张柔边光斑，避免每帧在大画布上做模糊。 */
const LIGHTS = new Map();
function bloom(c, x, y, rx, ry, col, a) {
  if (rx <= 0 || ry <= 0 || a <= 0) return;
  let v = LIGHTS.get(col);
  if (!v) {
    const [cv, ctx] = mkCv(128, 128), g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, alpha] of [[0, 'ff'], [.26, '9f'], [.55, '3a'], [.8, '0d'], [1, '00']]) g.addColorStop(r, col + alpha);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128); v = cv; LIGHTS.set(col, v);
  }
  c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha *= a;
  c.drawImage(v, x - rx, y - ry, 2 * rx, 2 * ry); c.restore();
}
class Brush extends Pen {
  /* 从一点扫到另一点：往一侧弯 bend（占长度的比例），再加一点抖动。t 变了形状就跟着飘 */
  sweep(x0, y0, x1, y1, w, bend = .1, seed = 0, k = .35, t = 0, wob = .035) {
    if (w < .1) return this; const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, n = L > 260 ? 14 : L > 90 ? 9 : 6, a = hash(seed) * 9, b = hash(seed + 4.4) * 9, P = [];
    for (let i = 0; i <= n; i++) { const u = i / n, o = bend * 4 * u * (1 - u) + wob * Math.sin(Math.PI * u) * (Math.sin(u * 8 + a + t * .23) + .6 * Math.sin(u * 17 + b - t * .31)); P.push([x0 + dx * u - dy * o, y0 + dy * u + dx * o]); } return this.path(P, w, k);
  }
  /* 从半径 r0 卷到 r1，半径忽大忽小，不是正圆 */
  coil(x, y, r0, r1, a0, a1, w, seed = 0, o = {}) {
    if (w < .1) return this; const { sq = 1, k = .6, t = 0, wob = .06, rot = 0 } = o, n = Math.max(7, Math.ceil(Math.abs(a1 - a0) * 5.5)), p = hash(seed) * 9, q = hash(seed + 7.7) * 9, C = Math.cos(rot), S = Math.sin(rot), P = [];
    for (let i = 0; i <= n; i++) { const u = i / n, a = lerp(a0, a1, u), r = lerp(r0, r1, u) * (1 + wob * (Math.sin(a * 2.3 + p + t * .09) + .55 * Math.sin(a * 5.1 + q - t * .13))), X = Math.cos(a) * r, Y = Math.sin(a) * r * sq; P.push([x + X * C - Y * S, y + X * S + Y * C]); } return this.path(P, w, k);
  }
  /* 电弧。分支顺着主干的折点起笔，甩出去越来越细。 */
  bolt(x0, y0, x1, y1, w, seed, amp = .16, fork = 2) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (w < .1 || L < 3) return this;
    const P = discharge(x0, y0, x1, y1, L * amp, seed, L > 270 ? 3 : 2);
    const A = Math.atan2(y1 - y0, x1 - x0);
    this.path(P, w, .23);
    for (let i = 0; i < fork; i++) {
      const h = hash(seed + i * 5.1), k = Math.floor((P.length - 1) * (.2 + .56 * h));
      const [x, y] = P[k], b = A + (i % 2 ? 1 : -1) * (.31 + h * .56), l = L * (.18 + h * .29);
      this.path(zigzag(x, y, x + Math.cos(b) * l, y + Math.sin(b) * l, l * .18, seed + i + 9, 3), w * .44, -1);
      this.line(x, y, x + Math.cos(b + .26) * l * .57, y + Math.sin(b + .26) * l * .57, w * .31, .17);
    }
    return this;
  }
  /* 撕开的波纹：一圈长短粗细都不一样的弯刃，前后错开，连不成整圆 */
  torn(x, y, r, n, w, seed, o = {}) {
    const { a0 = 0, a1 = TAU, len = 1, ...q } = o, d = (a1 - a0) / n; for (let i = 0; i < n; i++) { const h = hash(seed + i * 3.3), g = hash(seed + i * 7.1), a = a0 + d * (i + h * .9), R = r * (.89 + g * .22), s = (g - .5) * .24; this.coil(x, y, R * (1 - s), R * (1 + s), a, a + d * len * (.55 + h * 1.1), w * (.3 + g * g * 1.25), seed + i, { k: .28 + h * .4, wob: .02, ...q }); } return this;
  }
  /* 五层颜色叠上去；thin 为 1 时只用三层，给细碎的笔画 */
  paint(c, skin, thin = 0, e = 2) {
    if (!this.q.length) return this; const S = SKIN[skin] || skin; for (const [k, m, d] of thin ? [[0, 1, e * .57], [2, 1, 0], [4, .32, 0]] : [[0, 1, e], [1, 1, 0], [2, .74, 0], [3, .42, 0], [4, .19, 0]]) { this.trace(c, d, m); c.fillStyle = S[k]; c.fill(); } return this;
  }
}
/* 一道斩痕：黑的、红的碎刃贴着刀口排开，中间一线白，整条微微带弧。len 半长，w 半宽，u 是进度 0→1：刀尖先冲到头，刀尾再追上去 */
function gash(c, x, y, a, len, w, u, seed) {
  if (u <= 0 || u >= 1) return; const l1 = lerp(-1, 1, eOut(seg(u, 0, .24))), l0 = lerp(-1, .95, eIO(seg(u, .34, 1))), z = w * (1 - seg(u, .34, 1) * .72), bow = (hash(seed) - .5) * .16 * len, Y = s => bow * (1 - s * s), H = i => hash(seed * 1.3 + i * 2.37), deep = new Path2D(), black = new Path2D(), red = new Path2D(), pink = new Path2D(), white = new Path2D();
  const leaf = (p, s0, s1, o, h, m, e = .3) => { // 一片弯刃：两头尖，背厚刃薄，往外翘
    s0 = Math.max(s0, l0); s1 = Math.min(s1, l1); if (s1 - s0 < .02) return; const s = lerp(s0, s1, m), q = lerp(s0, s1, m * .8 + .1); p.moveTo(s0 * len, Y(s0) + o * e); p.quadraticCurveTo(s * len, Y(s) + o - h * 1.5, s1 * len, Y(s1) + o * (e + .75)); p.quadraticCurveTo(q * len, Y(q) + o * .8 + h * .7, s0 * len, Y(s0) + o * e); };
  for (let i = 0; i < 13; i++) { const s = H(i) * 1.5 - .75, l = .14 + H(i + 20) ** 2 * .5, f = 1 - s * s * .75, o = (H(i + 40) - .5) * 2.1 * z * f; leaf(i % 3 ? black : deep, s - l, s + l, o, z * (.13 + H(i + 60) * .3) * f, .25 + H(i + 80) * .35); }
  for (let i = 0; i < 11; i++) { const s = H(i + 100) * 1.4 - .7, l = .1 + H(i + 120) ** 2 * .46, f = 1 - s * s * .75, o = (H(i + 140) - .5) * 1.7 * z * f; leaf(red, s - l, s + l, o, z * (.08 + H(i + 160) * .2) * f, .22 + H(i + 180) * .4); }
  for (let i = 0; i < 12; i++) { const s = H(i + 200) * 1.5 - .75, l = .06 + H(i + 220) ** 2 * .3, o = (i % 2 ? 1 : -1) * z * (.85 + H(i + 240) * 1.35) * (1 - s * s * .5); leaf(i % 4 ? red : black, s - l, s + l, o, Math.max(.7, z * .035), .4, .9); } // 崩开的细丝
  leaf(red, -1, 1, 0, z * .27, .45); leaf(pink, -1, 1, 0, Math.max(1.6, z * .15), .5); leaf(white, -.97, .97, 0, Math.max(1, z * .085), .5);
  c.save(); c.translate(x, y); c.rotate(a); for (const [p, col] of [[deep, '#6d0a1b'], [black, INK], [red, '#e0142a'], [pink, '#ff9d97'], [white, '#ffffff']]) { c.fillStyle = col; c.fill(p); } c.restore();
}
/* 炸开的一团：外面一层，里面再套一层转过角度的，块面里才有纹理。gnd 是地面的高度：地下的部分截掉，换成贴着地面铺开的一层 */
function blow(c, n, x, y, sx, sy, skin, rot = 0, gnd = 0) {
  const S = SKIN[skin] || skin; c.save(); if (gnd) { c.beginPath(); c.rect(x - 1600, -200, 3200, gnd + 206); c.clip(); } flow(c, 'burst', n, x, y, sx, sy, S, { rot }); flow(c, 'burst', n + 1.6, x, y, sx * .7, sy * .7, [S[1], S[2], S[3], S[4], S[4]], { rot: rot + 2.1 }); flow(c, 'burst', n + 3, x, y, sx * .42, sy * .42, [S[2], S[3], S[3], S[4], S[4]], { rot: rot + 4 }); c.restore();
  if (gnd) flow(c, 'burst', n + 1, x, gnd + 2, sx * 1.12, sy * .13, S);
}
/* 碎块：背光面暗，迎光的一面带上招式的颜色 */
function shard(c, x, y, s, r, seed, skin) {
  if (s < 1) return; const S = SKIN[skin] || skin, P = []; for (let i = 0; i < 5; i++) { const a = r + i * TAU / 5 + (hash(seed + i) - .5) * .8, q = s * (.55 + hash(seed + i * 2.7) * .6); P.push([x + Math.cos(a) * q, y + Math.sin(a) * q * .8]); }
  poly(c, P); c.fillStyle = '#17151f'; c.fill(); poly(c, [P[0], P[1], P[2], [x, y]]); c.fillStyle = S[1]; c.fill(); poly(c, [P[1], P[2], [lerp(x, P[2][0], .4), lerp(y, P[2][1], .4)]]); c.fillStyle = S[3]; c.fill();
}
/* 以某一点为锚放一张贴图；ax、ay 是锚点在图上的位置 */
function spell(c, key, x, y, width, dir = 1, ax = .5, ay = .5, rot = 0, a = 1) { if (width <= 1 || a <= 0) return; const im = IMG['sp_' + key], h = width * im.height / im.width; c.save(); if (a < 1) c.globalAlpha *= a; c.translate(x, y); if (rot) c.rotate(rot); c.scale(dir, 1); c.drawImage(im, -width * ax, -h * ay, width, h); c.restore(); }
/* 载入后把贴图缩成实际用到的大小（屏幕像素），打斗时贴上去又快又清楚。blueS 给空中的小颗用，ball 是从茈那张图里单独抠出来的球 */
const SPELLS = { blue: 420, redorb: 260, red: 1000, hollow: 900, void: 1500, slash: 1000, arrow: 560, shrine: 860, summon: 600 };
function buildSpells() {
  const fit = (im, w) => { const s = Math.min(1, w * Math.max(RS, 1) / im.width), [v, x] = mkCv(Math.round(im.width * s), Math.round(im.height * s)); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, v.width, v.height); return v; };
  { const im = IMG.sp_hollow, r = im.width * .16, R = r * 1.65, [v, x] = mkCv(Math.round(R * 2), Math.round(R * 2)); x.drawImage(im, R - im.width * .755, R - im.height * .525); x.globalCompositeOperation = 'destination-in'; const g = x.createRadialGradient(R, R, r * 1.07, R, R, r * 1.24); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, v.width, v.height); IMG.sp_ball = v; }
  IMG.sp_blueL = IMG.sp_blue; IMG.sp_redorbL = IMG.sp_redorb; IMG.sp_hollowL = IMG.sp_hollow; IMG.sp_blueS = fit(IMG.sp_blue, 110); for (const k in SPELLS) IMG['sp_' + k] = fit(IMG['sp_' + k], SPELLS[k]);
}

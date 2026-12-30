'use strict';
/* 大招、领域、变身的动态漫画。全场定格，只播放这里的画面。
   人物都是彩色原画和动画截图；能量、闪电、冲击环是逐帧画好的轮廓（surge.js、flow.js），彩色笔触在 paint.js，六眼的焰尾、眼神高光和领域开眼在 eyes.js。
   每一下重的都由四样东西凑成：镜头冲过去再弹回来、两三帧双色墨线、画面拉出重影、能量炸开。
   五条悟的画面从撕开的洞里进出，宿傩的用刀切开。每段按下面的 LEN（帧）编排，实际播放时长由 config.js 的 cut 决定，会等比缩放。 */
const LEN = { ult: 180, domain: 204, awaken: 264 }, OPEN = 14; // 前 OPEN 帧还看得到街道
const soft = () => Main.g?.reduced ? .3 : 1;
/* 过场把街道全盖住的时候，底下的打斗画面就不用画了 */
const cutHides = u => { const t = u.t * LEN[u.k] / u.dur; return t >= OPEN && t < LEN[u.k] - 24; };

/* ---- 镜头 ---- */
/* hits 里每一项是挨了一下：[哪一帧, 抖多大, 冲近多少, 歪多少]。先猛地过去，再晃着停下；放大的量会把歪和抖露出来的边补上 */
function camera(c, t, hits, x = 640, y = 360) {
  let z = 1, r = 0, j = 0; const s = soft(); for (const [at, n, dz = 0, dr = 0] of hits) { const u = t - at; if (u < 0 || u > 36) continue; const e = Math.exp(-u / 5) * (1 - seg(u, 26, 36)); j += n * s * e; z += dz * e * (.6 + .4 * Math.cos(u * .8)); r += dr * s * e * Math.cos(u * .55); }
  if (z === 1 && !j) return; z += Math.abs(r) * 2.2 + j / 320; c.translate(x + rnd(-j, j), y + rnd(-j, j)); c.rotate(r); c.scale(z, z); c.translate(-x, -y);
}
/* 重影：把已经画好的画面朝 (x, y) 拉开 k 这么远；给了 dx、dy 就改成往一个方向甩。和错开一点的自己叠六次，每次错得更远，等于叠了 64 层，看不出一道一道的；甩开以后空出来的边，用最边上那一行拉长补上 */
const GHOST = [];
function smear(c, k, x = 640, y = 360, dx = 0, dy = 0) {
  const d = Math.abs(dx) + Math.abs(dy); if (k < .005 && d < 4) return; const w = Math.min(640, c.canvas.width >> 1), h = Math.round(w * H / W), z = w / W; if (!GHOST[0] || GHOST[0].width !== w) GHOST.splice(0, 2, ...mkCv(w, h)); const [v, q] = GHOST; q.globalAlpha = 1; q.globalCompositeOperation = 'copy'; q.drawImage(c.canvas, 0, 0, w, h); q.globalCompositeOperation = 'source-over'; q.globalAlpha = .5;
  for (let i = 6; i > 0; i--) { const m = 1 / 2 ** i, s = 1 + k * m, X = dx * m * z, Y = dy * m * z; q.drawImage(v, (x - x * s) * z + X, (y - y * s) * z + Y, w * s, h * s); if (Math.abs(Y) > 1) q.drawImage(v, 0, Y > 0 ? 0 : h - 1, w, 1, 0, Y > 0 ? 0 : h + Y, w, Math.abs(Y)); if (Math.abs(X) > 1) q.drawImage(v, X > 0 ? 0 : w - 1, 0, 1, h, X > 0 ? 0 : w + X, 0, Math.abs(X), h); } c.save(); c.setTransform(RS, 0, 0, RS, 0, 0); c.globalAlpha = Math.min(1, k * 16 + d / 50); c.drawImage(v, 0, 0, W, H); c.restore();
}

/* ---- 背景 ---- */
/* 天幕铺满整屏：旋涡的中心放在 (x, y)，一格像素放大 z 倍 */
function sky(c, k, x = 640, y = 360, z = 4.1) { c.save(); c.imageSmoothingEnabled = false; c.drawImage(IMG['ar_' + k], x - 234 * z, y - 130 * z, 468 * z, 234 * z); c.restore(); }
/* 往外冲或往里收的一把光丝，每根都带弯。v > 0 往外 */
function gust(p, x, y, r0, r1, n, w, t, seed, v = .03, o = {}) {
  const { a0 = 0, a1 = TAU, sq = 1, bend = .1 } = o; for (let i = 0; i < n; i++) { const g = hash(seed + i * 5.3), T = t * Math.abs(v) * (.6 + g * .8) + hash(seed + i * 1.7), u = T % 1, m = Math.floor(T), d = (v > 0 ? u : 1 - u) ** 1.5, a = a0 + (a1 - a0) * hash(seed + i * 3.9 + m * .37), C = Math.cos(a), S = Math.sin(a) * sq, r = lerp(r0, r1, d), L = (r1 - r0) * (.07 + d * .3); p.sweep(x + C * r, y + S * r, x + C * (r + L), y + S * (r + L), w * (.25 + d * g * 1.5) * Math.sin(Math.PI * u) ** .6, (hash(i + m) - .5) * bend * 2, i + m, .35, t, .012); } return p;
}
/* 沉一点的配色，铺满整屏时用，不刺眼 */
const DEEP = { blue: ['#02061c', '#0a2384', '#1558d6', '#3aa4ff', '#a9e8ff'], red: ['#14020a', '#5a0a16', '#a51020', '#e2342c', '#ff9d74'], vio: ['#0b0120', '#31108a', '#6a1fd2', '#a850ff', '#ecc0ff'] };
/* 整屏的能量从 (x, y) 往外冲，中间空着。k 越大，空的地方越大；v < 0 时往里吸 */
function surge(c, x, y, t, skin, k = 1, n = 1, v = .34) { const s = Math.max((Math.max(x, W - x) + 60) / 450, (Math.max(y, H - y) + 60) / 270) * k; flowLoop(c, 'rush' + n, t * v, x, y, s, s, skin); }
/* 屏幕底下窜上来的一排火。lo、hi 是看得见的左右边界，外面的火不画 */
function blazeRow(c, t, k, skin, n = 8, s = 2.4, y = H + 40, o = {}) { const { lo = -90, hi = W + 90 } = o; for (let i = 0; i < n; i++) { const h = hash(i * 3.7), z = s * (.65 + h * .75), x = (i + .5 + (h - .5) * .7) * W / n; if (x + z * 100 < lo || x - z * 100 > hi) continue; flowLoop(c, 'flame', t / 2.4 + i * 4, x, y, z * (i % 2 ? 1 : -1), z * k * 1.08, skin, o); } }

/* ---- 闪电、冲击环、碎石 ---- */
/* 粗闪电从 (x0, y0) 劈到 (x1, y1)：窜出去、炸亮、断开，九帧。q 是劈出来以后过了几帧，w 是粗细 */
const ZAPS = [0, 1, 1, 1, 2, 2, 3, 3, 4];
function zap(c, x0, y0, x1, y1, q, seed, skin = 'blue', w = 1) {
  const n = ZAPS[Math.floor(q)]; if (n === undefined) return;
  const dx = x1 - x0, dy = y1 - y0, s = Math.hypot(dx, dy) / 600, S = SKIN[skin] || skin;
  // 只给粗的地方留亮芯。窄枝逐渐褪成透色，断开后不留一圈黑边。
  const ink = [S[1] + '40', S[2] + 'ab', S[3], S[4], '#ffffff'];
  const reach = (hash(seed + 9) > .5 ? 1 : -1) * (.54 + .16 * w) * s ** .66;
  flow(c, 'zap' + (1 + Math.floor(hash(seed * 1.7 + 3) * 4)), n, x0, y0, s, reach, ink,
    { rot: Math.atan2(dy, dx), a: 1 - seg(q, 4, 9) });
}
/* 从 (x, y) 不停往外窜的粗电。n 是同时有几根，L 是多长，a0 到 a1 是往哪边窜，r 是离中心多远才开始 */
function storm(c, x, y, t, n, L, seed, skin = 'blue', o = {}) {
  const { a0 = 0, a1 = TAU, sq = .78, w = 1, r = 0, gap = 13 } = o; for (let i = 0; i < n; i++) { const T = t + i * gap / n + hash(seed + i) * 2, m = Math.floor(T / gap), h = hash(seed + i * 7.7 + m * 3.3), g = hash(seed + i * 2.9 + m * 5.1), a = lerp(a0, a1, (i * .618 + m * .382 + h * .3) % 1), C = Math.cos(a), S = Math.sin(a) * sq, l = r + L * (.6 + g * .6); zap(c, x + C * r, y + S * r, x + C * l, y + S * l, T - m * gap, i * 3.7 + m * 1.9 + seed, skin, w); }
}
/* 炸开的旋环。q 是炸开后过了几帧，r 是最后有多大，from 是一开始就有几成大（大一点就从脸外面起，不盖脸） */
function blast(c, x, y, q, r, skin, o = {}) { const { sq = 1, rot = 0, len = 20, n = 1, from = .2 } = o; if (q < 0 || q >= len) return; const u = q / len, s = r / 432 * lerp(from, 1, eOut(u)); c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, sq); flow(c, 'wave' + n, 2 + u * 4, 0, 0, s, s, skin, { rot: u * .6 + r }); c.restore(); } // 前两张是实心的，跳过去，一开始就是环
/* 炸飞的碎石，近的往镜头上糊 */
function rubble(c, x, y, q, n, seed, skin, v = 1) { if (q < 0 || q > 40) return; q += 5; for (let i = 0; i < n; i++) { const h = hash(seed + i * 3.1), g = hash(seed + i * 7.7), a = h * TAU, d = (16 + g * g * 46) * v * q * (1 + q * .02), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d * .7 + q * q * .2, s = (6 + g * g * 34) * (.5 + q * .055); if (X > -s && X < W + s && Y > -s && Y < H + s) shard(c, X, Y, s, a + q * (h - .5) * .4, i, skin); } }
/* 浮起来的碎石：近的大而快，远的小而慢 */
function drift(c, q, n, seed, skin) { for (let i = 0; i < n; i++) { const h = hash(seed + i * 3.3), g = hash(seed + i * 6.1), s = 6 + g * g * 34; shard(c, hash(seed + i * 9.7) * W, H + 60 - (q * (.7 + g * 3) + h * 900) % (H + 140), s, i + q * (h - .5) * .07, i, skin); } }
/* 四周往中间扎的彩线，只在挨打的几帧里出现。cols 是 [边, 芯] */
function dart(c, x, y, t, cols, s = 1.05) { flow(c, 'focus', Math.floor(t / 1.5) % 3, x, y, s, s, cols); }
/* 冲击帧：墨线画印成双色，深底亮线；neg 为 1 时底片一样反过来。只出现两三帧，不会整屏发白 */
function strike(c, key, u, v, x, y, w, cols, neg) { const [bg, dark, light] = cols; wash(c, bg); dart(c, x, y, neg * 2, [light, light], 1.1); shot(c, duo(key, dark, light, 0, neg), u, v, x, y, w); }
/* 冲击帧用到的双色印张，载入时先印好（main.js） */
const NIGHT = ['#040826', '#040826', '#3b9cf5'], BLOOD = ['#8f0d18', '#140206', '#ff9a68'], RAGE = ['#140206', '#140206', '#ff5a36'], PRINTS = [['c2m', RAGE[1], RAGE[2], 0, 1], ['c2s', RAGE[1], RAGE[2], 0, 1], ['i1wake', NIGHT[1], NIGHT[2], 0, 1], ['i1wake', NIGHT[1], NIGHT[2], 0, 0], ['i1void', NIGHT[1], NIGHT[2], 0, 1], ['i1void', NIGHT[1], NIGHT[2], 0, 0], ['i2tear', BLOOD[1], BLOOD[2], 0, 1], ['i2tear', BLOOD[1], BLOOD[2], 0, 0]];
/* 长芒沿着出力方向扫过，短芒偏在一侧。 */
function glint(c, x, y, r, skin, rot = 0) {
  if (r < 2) return;
  const S = SKIN[skin] || skin;
  c.save(); c.translate(x, y); c.rotate(rot);
  bloom(c, 0, 0, r * .75, r * .37, S[2], .78);
  bloom(c, 0, 0, r, r * .08, S[3], .92);
  const p = new Brush();
  p.sweep(-r * .9, r * .08, r, -r * .08, r * .036, 0, 0, .48, 0, .003);
  p.sweep(-r * .09, r * .48, r * .07, -r * .4, r * .024, .01, 3, .54, 0, .005);
  p.line(-r * .51, r * .1, r * .21, -.025 * r, .008 * r).draw(c, S[4], S[3], .7);
  c.restore();
}

/* ---- 转场 ---- */
/* 先把 draw 画到另一张画布上，切开、打碎都从那上面取。给了 u（这段过场）就只画一次：退场的画面定在那一刻，不用两幅画一起重画 */
function stash(c, draw, u) { if (!SNAP[0] || SNAP[0].width !== c.canvas.width) { SNAP.splice(0, 2, ...mkCv(c.canvas.width, c.canvas.height)); SNAP.of = 0; } const [v, x] = SNAP; if (u && SNAP.of === u && u.t >= SNAP.t && u.t - SNAP.t < 60) return v; SNAP.of = u; SNAP.t = u?.t; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.setTransform(RS, 0, 0, RS, 0, 0); x.save(); draw(x); x.restore(); return v; }
/* 撕开的洞：边缘忽进忽出，带着尖。绕的方向和 rect 相反，填色时正好挖空 */
function holePath(p, x, y, R, t) { const n = 87; for (let i = n; i >= 0; i--) { const a = i / n * TAU, j = i % n, h = hash(j * 3.1), r = R * (1 + .026 * Math.sin(a * 5 + t * .13) + .02 * Math.sin(a * 13 - t * .19)) + (j % 3 ? 0 : h * h * (16 + R * .13)); p[i === n ? 'moveTo' : 'lineTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } p.closePath(); }
/* 洞口：几层颜色的毛边，外面烧着一圈往外窜的火 */
function rim(c, x, y, R, t, skin = 'blue') {
  const S = SKIN[skin], k = Math.min(1, .25 + R / 320), p = new Path2D(), n = clamp(Math.round(R / 34), 9, 22); for (let i = 0; i < n; i++) { const h = hash(i * 3.7), a = (i + h * .6) / n * TAU + t * .025, X = x + Math.cos(a) * R * .97, Y = y + Math.sin(a) * R * .97, s = clamp(R / 330, .22, 1.5) * (.7 + h * .6); if (X > -200 && X < W + 200 && Y > -200 && Y < H + 200) flowLoop(c, 'flame', t / 1.8 + i * 5, X, Y, s * (i % 2 ? 1 : -1), s * .95, skin, { rot: a + Math.PI / 2 }); }
  holePath(p, x, y, R, t); c.save(); c.lineJoin = 'miter'; c.miterLimit = 4; for (const [i, w] of [[1, 24], [2, 14], [4, 5]]) { c.strokeStyle = S[i]; c.lineWidth = w * k; c.stroke(p); } c.restore();
}
/* draw 画在洞外面，洞里露出底下的画面 */
function iris(c, x, y, R, t, draw, skin) { if (R <= 0) return draw(c); if (R < 1500) { c.save(); c.beginPath(); c.rect(-90, -90, W + 180, H + 180); holePath(c, x, y, R, t); c.clip(); draw(c); c.restore(); rim(c, x, y, R, t, skin); } }
/* 刀口：黑、暗红、亮红、白，一层压一层 */
const EDGE = [[INK, 17], ['#8c0a20', 11], ['#f0303a', 6], ['#fff', 2]], seam = (c, P, cols = EDGE) => cols.forEach(([col, w]) => strokePts(c, P, col, w));
/* 刀切：把整幅画沿 cuts 切成几条，画面顺着刀口错开一点，再上下分开，缝里露出底下的画面。
   cuts 是每一刀到画面中心的距离，k 从 0 到 1。竖着分开，左右两边才不会露出画框 */
function shear(c, ang, cuts, k, draw, u) {
  if (k <= 0) return draw(c); if (k >= 1) return; const v = stash(c, draw, u);
  const C = Math.cos(ang), S = Math.sin(ang), T = Math.abs(S / C) * W / 2 + 30, R = 1900, e = [-R, ...cuts, R], n = e.length - 1, P = (u, d) => [W / 2 + C * u - S * d, H / 2 + S * u + C * d], slip = 26 * eOut(seg(k, 0, .16)), z = 1.05;
  for (let i = 0; i < n; i++) {
    const up = i < n / 2, rank = up ? i : n - 1 - i, far = up ? H / 2 + e[i + 1] / C + T : H / 2 - e[i] / C + T, y = (up ? -1 : 1) * (6 * eOut(seg(k, 0, .1)) + far * eIn(seg(k, .1 + rank * .08, 1))), m = i % 2 ? slip : -slip; c.save(); c.translate(0, y); poly(c, [P(-R, e[i]), P(R, e[i]), P(R, e[i + 1]), P(-R, e[i + 1])]); c.save(); c.clip(); c.drawImage(v, W / 2 * (1 - z) + C * m, H / 2 * (1 - z) + S * m, W * z, H * z); c.restore();
    for (const d of [i ? e[i] : 0, i < n - 1 ? e[i + 1] : 0]) if (d || n === 2) seam(c, [P(-R, d), P(R, d)]); c.restore();
  }
}
/* 整幅画像玻璃一样从 (x, y) 裂开，碎片翻着往镜头上飞，后面露出底下的画面。k 从 0 到 1 */
function shatter(c, x, y, k, draw, skin = 'blue', u) {
  if (k <= 0) return draw(c); if (k >= 1) return; const v = stash(c, draw, u), S = SKIN[skin], N = 11, R = [0, 140, 330, 620, 1600], P = (i, j) => { const m = j % N, a = (m + (hash(m * 5.7) - .5) * .7) / N * TAU + i * .07, r = R[i] * (i < 4 ? .75 + hash(i * 7.3 + m * 3.1) * .5 : 1); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }; c.save(); c.lineJoin = 'round';
  for (let i = 3; i >= 0; i--) for (let j = 0; j < N; j++) {
    const q = i ? [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)] : [[x, y], P(1, j), P(1, j + 1)], X = q.reduce((s, p) => s + p[0], 0) / q.length, Y = q.reduce((s, p) => s + p[1], 0) / q.length, h = hash(i * 11 + j * 2.3), d = Math.hypot(X - x, Y - y) || 1, m = seg(k, .12 + i * .05, .82 + i * .06), e = m * (.3 + .7 * m), far = 4 + (900 + 900 * h) * e; if (m >= 1) continue;
    c.save(); c.translate(X + (X - x) / d * far, Y + (Y - y) / d * far * .8 + 380 * e * e); c.rotate((h - .5) * (.03 + 3 * e)); const z = 1 + e * (.4 + 2 * h * h); c.scale(z, z); c.translate(-X, -Y); poly(c, q); c.save(); c.clip(); c.drawImage(v, (h - .5) * 14, (hash(h * 9) - .5) * 14, W, H); if (h > .62) { c.fillStyle = 'rgba(3,8,38,.45)'; c.fillRect(-90, -90, W + 180, H + 180); } c.restore(); poly(c, q); for (const [col, w] of [[INK, 9], [S[2], 5], [S[4], 2]]) { c.strokeStyle = col; c.lineWidth = w / z; c.stroke(); } c.restore();
  } c.restore();
}
/* 开头：街道沉下去，能量绕着出招的人转起来，镜头冲过去；接着五条悟从身上撕开一个洞，宿傩把整条街切开，后面就是第一个画面 */
const KEEP = [];
function opening(c, g, u, t, next) {
  const f = u.f, d = f.doll, one = f.id === '1', skin = one ? 'blue' : 'red', z = c.canvas, x = clamp(W / 2 + f.x - g.cam, 120, W - 120), y = GY + f.y - 170; if (!KEEP[0] || KEEP[0].width !== z.width) KEEP.splice(0, 2, ...mkCv(z.width, z.height)); KEEP[1].globalCompositeOperation = 'copy'; KEEP[1].drawImage(z, 0, 0);
  const street = c => {
    const m = 1 + .16 * eOut(seg(t, 0, 4)) + .9 * eIn(seg(t, 3, OPEN)); c.save(); camera(c, t, [[0, 14]]); c.translate(x, y); c.scale(m, m); c.translate(-x, -y); c.drawImage(KEEP[0], 0, 0, W, H); wash(c, INK, .78 * seg(t, 0, 4)); surge(c, x, y, t, DEEP[skin], lerp(1.7, .8, eOut(seg(t, 0, 9))), one ? 1 : 2, .5); dart(c, x, y, t, [SKIN[skin][0], SKIN[skin][3]], lerp(1.6, 1.25, seg(t, 0, 5)));
    c.save(); c.imageSmoothingEnabled = false; c.translate((Math.round(d.X) - CX) * PX, Math.round(d.Y) * PX); c.scale(d.dir * PX, PX); c.drawImage(d.render(0, SKIN[skin][3]), -115, -150); c.restore(); c.restore();
  };
  if (t < 5) return street(c); next(c); one ? iris(c, x, y, 1500 * eIn(seg(t, 4, OPEN)), t, street) : shear(c, -.34, [-170, 40, 210], .001 + seg(t, 4, OPEN), street);
}

/* 彩图：图上的点 (u, v) 落在屏幕 (x, y)，宽 w。返回把图上坐标换成屏幕坐标的函数，线条靠它跟住眼睛和指尖；key 是空的就只算不画 */
function film(c, key, u, v, x, y, w) { if (key) shot(c, key, u, v, x, y, w); const h = w * 9 / 16; return p => [x + (p[0] - u) * w, y + (p[1] - v) * h]; }
const SIGN = [.49, .565]; // 结印时指尖的位置
/* 斜着的黑底，给竖排的名字用。x0 是上沿，x1 是下沿，s = -1 压住左边，1 压住右边 */
function slab(c, x0, x1, s) { c.fillStyle = INK; poly(c, [[s * 1500 + 640, -90], [x0, -90], [x1, H + 90], [s * 1500 + 640, H + 90]]); c.fill(); seam(c, [[x0, -90], [x1, H + 90]]); }
/* 名字砸在画面两侧。每边一个字就放大，两个字就竖排 */
function plate(c, q, C) { C.awaken.forEach((s, i) => { const one = [...s].length < 2; brushText(c, s, i ? W - 172 : 172, one ? 330 : 350, one ? 300 : 240, { t: q, at: 14 + i * 16, step: 8, vert: 1, gap: 1.02, halo: C.color }); }); }

/* 茈胀到比屏幕还大：里面是翻卷的紫焰，粗电从中心劈出来 */
function core(c, x, y, r, t) {
  if (r < 6) return; const p = new Path2D(), l = Math.min(r, 760); holePath(p, x, y, r, t); c.save(); c.clip(p); wash(c, '#240659'); surge(c, x, y, t, ['#240659', '#4812a4', '#7d26e6', '#c473ff', '#f4deff'], 1, 1, .6); surge(c, x, y, t + 7, ['#24065900', '#5a18c6', '#9a3cf5', '#dba0ff', '#fff2ff'], 1.9, 2, .7); storm(c, x, y, t, 7, l, 4, 'vio', { w: 1.6, gap: 11 }); glint(c, x, y, Math.min(r * .5, 210) * (1 + Math.sin(t * .9) * .12), 'vio', t * .05); c.restore(); rim(c, x, y, r, t, 'vio');
}
/* 影子像火一样窜。draw 画两遍：先往上错开一点画成一整片紫，再盖上黑的，只有最外面的轮廓露出一道亮边，里面不乱 */
const SHADE = ['#08050e', '#08050e', '#0e0819', '#190d30', '#2a1654']; function shade(c, draw, d = 8) { c.save(); c.translate(0, -d); draw(['#7440f5']); c.restore(); draw(SHADE); }
const SOOT = ['#0a0306', '#0a0306', '#23070d', '#4a0c15', '#8a1620']; // 黑焰
/* 一圈往中间扑的黑焰，火舌全朝着 (x, y)，后面透着红。r 是圈的大小，b 是心跳那一下鼓起来多少 */
function ring(c, x, y, r, t, b = 0) {
  const q = .62, R = r * 1.12, s0 = clamp(r / 420, .3, 1.75); if (r > 4) for (const [n, k, skin, o, edge] of [[10, 1.35, 'hell', 0], [13, 1.05, SOOT, 9]]) for (let i = 0; i < n; i++) { const h = hash(i * 3.7 + o), a = (i + h * .7) / n * TAU, C = Math.cos(a), S = Math.sin(a) * q, s = s0 * (.8 + h * .6) * k; flowLoop(c, 'flame', t / 2 + i * 5 + o, x + C * (R + 60 * s), y + S * (R + 60 * s), s * 1.5 * (i % 2 ? 1 : -1), s * (1.05 + b * .35), skin, { edge, rot: Math.atan2(-S, -C) + Math.PI / 2 }); }
  const p = new Path2D(); c.save(); c.translate(x, y); c.scale(1, q); p.rect(-1600, -1600, 3200, 3200); if (r > 4) holePath(p, 0, 0, R, t); c.fillStyle = INK; c.fill(p); c.restore();
}
/* 法轮：八根辐条、八颗珠子。背着光只看得见黑影，边上勾一圈金 */
function wheel(c, x, y, r, a) {
  const D = (i, R) => [Math.cos(a + i * TAU / 8) * R, Math.sin(a + i * TAU / 8) * R]; c.save(); c.translate(x, y); c.lineCap = 'round';
  for (const [col, e, dx] of [['#5a1a08', 9, 0], ['#e89a35', 4.5, -1.5], ['#0a0407', 0, 1.5]]) {
    c.save(); c.translate(dx, dx); c.strokeStyle = c.fillStyle = col; for (const [R, w] of [[r, .085], [r * .5, .05]]) { c.lineWidth = r * w + e * 2; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); }
    c.lineWidth = r * .055 + e * 2; c.beginPath(); for (let i = 0; i < 8; i++) { c.moveTo(...D(i, r * .1)); c.lineTo(...D(i, r * 1.08)); } c.stroke(); for (let i = 0; i < 8; i++) { const [X, Y] = D(i, r * 1.2); c.beginPath(); c.arc(X, Y, r * .115 + e, 0, TAU); c.fill(); } c.beginPath(); c.arc(0, 0, r * .17 + e, 0, TAU); c.fill(); c.restore();
  } c.restore();
}

const COMIC = {
  /* 茈：左边砸进来苍，右边砸进来赫，两半拉开，两颗球越转越近，撞在一起炸开，再从指尖推出去 */
  '1a': (c, g, u, t) => {
    const X = 640, Y = 356, HIT = 68, OUT = 94, BX = 500, BY = 372;
    const halves = c => [[-1, 'blue', '#030a26', 1, -.4], [1, 'red', '#1c0308', 2, .5]].forEach(([s, k, bg, n, v]) => { c.save(); poly(c, [[s * 1500 + 640, -90], [694, -90], [586, H + 90], [s * 1500 + 640, H + 90]]); c.clip(); wash(c, bg); surge(c, 640 + s * 210, 360, t, DEEP[k], .9, n, v); c.restore(); }); // 苍往里吸，赫往外推
    if (t < OUT) {
      const stop = t < HIT ? t : t < HIT + 4 ? HIT : t - 3, q = stop - HIT, boom = q >= 0, e = eIn(seg(t, 44, HIT)), a = -.5 + t * .02 + e * 7, R = 340 * (1 - e) + 4, at = s => [X + Math.cos(a) * R * 1.05 * s, Y + Math.sin(a) * R * .5 * s]; c.save(); camera(c, t, [[17, 22, .06, -.012], [25, 26, .08, .014], [54, 12, .04], [HIT, 40, .2, .03], [80, 16, .06]]);
      if (!boom) {
        halves(c); if (t > 38) { const r = 1300 * eOut(seg(t, 38, 60)); c.save(); c.beginPath(); holePath(c, X, Y, r, t); c.clip(); wash(c, '#0a0220'); surge(c, X, Y, t, DEEP.vio, 1.4 - e * .4, 1, -.4 - e * .5); c.restore(); if (r < 1250) rim(c, X, Y, r, t, 'vio'); }
        else for (let i = 0; i < 2; i++) zap(c, 694, -60, 586, H + 60, (t + i * 5) % 11, Math.floor((t + i * 5) / 11) + i * 7, 'vio', 1.2);
        if (t > 38) { const k = eBack(seg(t, 38, 47)); storm(c, X, Y, t, 5, 640, 3, 'vio', { r: 120, w: .9 }); drawFlare(c, ...at(1), 236 * k, t); drawBlue(c, ...at(-1), 104 * k, t); if (t > 46) for (let i = 0; i < 3; i++) { const T = t + i * 4, m = Math.floor(T / 12); zap(c, ...at(i % 2 ? 1 : -1), ...at(i % 2 ? -1 : 1), T % 12, m * 3 + i, 'vio', 1.3); } }
        const half = (s, at, key, U, V, w, word, wx, wy, skin) => { // 斜着的半幅画面
          const k = eOut(seg(t, at, at + 5)); if (k <= 0 || t > 50) return; const S = SKIN[skin], P = [[694, -90], [586, H + 90]]; c.save(); c.translate(s * ((1 - k) * 860 + eIn(seg(t, 37, 48)) * 900), 0); c.save(); poly(c, [[s * 1500 + 640, -90], ...P, [s * 1500 + 640, H + 90]]); c.clip(); shot(c, key, U, V, 640 + s * 320, 360, w * (1 + .22 * (1 - eOut(seg(t, at, at + 9)))) + (t - at) * 7); if (s < 0) surge(c, 320, 380, t, skin, 1.25, 1, -.5); else storm(c, 930, 330, t, 4, 520, 6, 'red', { r: 250, w: 1.3 }); c.restore();
          seam(c, P, [[INK, 30], [S[1], 19], [S[2], 11], [S[4], 4]]); brushText(c, word, wx, wy, 250, { t, at: at + 5, halo: S[2], lw: 26 }); c.restore();
        }; half(-1, 12, 'k1pull', .5, .54, 1500, '苍', 178, 540, 'blue'); half(1, 20, 'k1push', .71, .44, 2280, '赫', 1104, 540, 'red');
      } else if (q < 2) { wash(c, '#0b0118'); dart(c, X, Y, q, ['#5a1ab8', '#d79bff'], 1.1); flow(c, 'slam1', 2, X, Y, 2.5, 1.9, ['#7a22e0', '#e6b4ff', '#0b0118', '#0b0118'], { rot: .5 }); }
      else {
        wash(c, '#0a0220'); surge(c, X, Y, t, 'vio', 1, 1, .8); blow(c, q / 1.2, X, Y, 4.8 * eOut(seg(q, 0, 8)), 3.6 * eOut(seg(q, 0, 8)), 'vio', .4); blast(c, X, Y, q - 1, 980, 'vio', { sq: .8 }); blast(c, X, Y, q - 7, 1250, 'vio', { sq: .8, n: 2 }); for (let i = 0; i < 9; i++) { const A = (i + hash(i) * .8) / 9 * TAU, z = q - i % 3 * 4; zap(c, X, Y, X + Math.cos(A) * 860, Y + Math.sin(A) * 620, z % 14, i * 2.3 + Math.floor(z / 14), 'vio', 1.6); } rubble(c, X, Y, q, 20, 5, 'vio');
        hollowBall(c, X, Y, 150 * eOut(seg(q, 0, 7)) + 170 * eIn(seg(q, 6, 14)), t * 1.2, 0); core(c, X, Y, 1500 * eIn(seg(q, 7, 21)), t);
      } c.restore(); smear(c, .3 * Math.max(0, 1 - Math.abs(q - 4) / 4) * (q >= 2), X, Y); return;
    }
    const q = t - OUT, out = eIn(seg(t, 146, 167)); iris(c, BX, BY, 980 * eIO(seg(t, 166, 180)), t, c => {
      c.save(); camera(c, t, [[OUT + 7, 30, .12, -.02], [OUT + 21, 12, .03], [OUT + 32, 20, .06, .012], [146, 14, .04]], BX, BY); wash(c, '#0a0220'); surge(c, BX, BY, t, DEEP.vio, 1, 2, .55 + out); storm(c, BX, BY, t, 5, 900, 8, 'vio', { w: 1.2, r: 60, a0: -.9, a1: 2.6 });
      shot(c, 't1', .58, .481, BX, BY, lerp(1750, 960, eOut(seg(q, 0, 9))) + q * .9); rubble(c, BX, BY, q - 7, 18, 9, 'vio', .8); storm(c, BX, BY, t + 7, 4, 520, 2, 'vio', { w: 1.25, r: 30, gap: 12, a0: -.9, a1: 2.6 }); /* 电不往脸上窜 */ hollowBall(c, BX, BY, 22 + 66 * eOut(seg(q, 6, 44)) + Math.sin(t * .5) * 4 + out * 230, t, 0, -.9, 2.9); core(c, BX, BY, out * 1500, t);
      if (out < .3) { ink(c, 'inkA', 846, 236, 250, 124, INK, eOut(seg(q, 10, 17)), { rot: Math.PI / 2 }); song(c, '虚式', 846, 178, 56, { vert: 1, ls: 14, a: seg(q, 13, 18) }); brushText(c, '茈', 1052, 366, 370, { t: q, at: 25, halo: '#8a2cff', lw: 34 }); } c.restore(); smear(c, .22 * (1 - seg(q, 4, 11)), BX, BY);
    }, 'vio'); if (q < 11) iris(c, X, Y, 1 + 1000 * eIO(seg(q, 0, 11)), t, c => c.drawImage(stash(c, c => { wash(c, '#1d0745'); core(c, X, Y, 1500, t); }, u), 0, 0, W, H), 'vio');
  },
  /* 魔虚罗：影子漫上来，法轮转过一格，式神现身 */
  '2a': (c, g, u, t) => {
    const CUT = 54, LAND = 92, HITS = [0, 1, 2, 3, 4].map(i => [22 + i * 5, 13, .035, (i % 2 ? 1 : -1) * .008]), rise = c => { // 暗红的云眼底下，影子像火一样往上窜，最后把字也吞掉
      c.save(); camera(c, t, [...HITS, [47, 36, .12, .022]]); sky(c, 'abyss', 640, 330 - t * .5, 4.4); surge(c, 640, 330, t, DEEP.red, 1.1, 2, .34); wheel(c, 640, 330, lerp(190, 300, eOut(seg(t, 6, 40))) + t * .4, .39 + Math.PI / 4 * eBack(seg(t, 43, 49))); motes(c, 60, 4, t, { cols: ['#ff5a3c', '#ffb98a', INK], vy: -3.4, s: [3, 9] }); const full = eIn(seg(t, 48, 64)), y = H + 60 - full * (H + 330);
      if (t > 46) { blast(c, 640, 330, t - 47, 760, 'fire', { len: 18 }); dart(c, 640, 330, t, ['#3a0409', '#ff8a4a'], 1.1 + seg(t, 47, 57) * .8); }
      shade(c, S => { for (let i = 0; i < 9; i++) { const h = hash(i * 3.3 + 2), k = eOut(seg(t, 10 + h * 12, 30 + h * 18)); flowLoop(c, 'flame', t / 2 + i * 5, (i + .5 + (h - .5) * .9) * W / 9, y, (1.2 + h) * (i % 2 ? 1 : -1), (2 + hash(i * 7.1) * 1.9) * k, S, { rot: (h - .5) * .34 }); } blazeRow(c, t + 30, eOut(seg(t, 12, 40)), S, 8, 1.6, y); });
      [...'十种影法术'].forEach((ch, i) => brushText(c, ch, 640 + (i - 2) * 204, 318 + (i % 2 ? 26 : -26), 196, { t, at: 16 + i * 5, lw: 24, from: 3, halo: '#c2151c' })); if (full) shade(c, S => { blazeRow(c, t + 7, 1, S, 7, 3, y + 330 * (1 - full)); blazeRow(c, t + 3, 1, S, 6, 2.6, y + 330); c.fillStyle = S[0]; c.fillRect(-90, y + 60, W + 180, H * 2); }, 12); c.restore();
    }; if (t < CUT) return rise(c);
    const q = t - CUT, m = eIO(seg(t, LAND - 11, LAND)), hot = t >= LAND && t < LAND + 3, frame = c => { // 先是站在前面的宿傩，镜头猛地甩上去，才看见身后的那一尊
      const w = lerp(lerp(2900, 2150, eOut(seg(q, 3, 15))) + q * 6, 1240, m) + Math.max(0, t - LAND) * .5, at = [lerp(.445, .52, m), lerp(.53, .31, m), 740, 372, w]; c.save(); camera(c, t, [[62, 28, .08, .016], [LAND, 44, .18, -.028], [107, 14, .04], [115, 14, .04], [123, 16, .05]], 760, 330);
      if (hot) { wash(c, RAGE[0]); dart(c, 800, 260, t, [RAGE[2], RAGE[2]]); shot(c, duo('c2m', RAGE[1], RAGE[2], 0, 1), ...at); } else { sky(c, 'abyss', 800, lerp(120, 300, m), 4.6); surge(c, 800, lerp(200, 270, m), t, DEEP.red, 1, 2, .55); storm(c, 820, lerp(-300, 200, m), t, 5, 700, 6, 'red', { r: 150, w: 1.5 }); motes(c, 40, 8, t, { cols: ['#ff5a3c', '#ffb98a', INK], vy: -3.4, s: [3, 9] }); blast(c, 820, 250, t - LAND - 3, 1400, 'red', { sq: .85, n: 2, len: 24 }); shot(c, 'c2m', ...at); rubble(c, 760, 330, t - LAND - 3, 28, 3, 'red'); }
      shade(c, S => blazeRow(c, t, eOut(seg(q, 4, 26)), S, 8, lerp(1.3, .95, m), H + 30)); const x = lerp(-460, 0, eOut(seg(t, LAND + 3, LAND + 10))); slab(c, x + 338, x + 232, -1); brushText(c, '魔虚罗', 146, 366, 214, { t, at: LAND + 8, step: 8, vert: 1, halo: '#c2151c', lw: 28 }); c.restore();
      smear(c, .24 * (1 - seg(t, LAND + 3, LAND + 9)) * (t >= LAND + 3), 760, 300, 0, 560 * Math.sin(Math.PI * seg(t, LAND - 11, LAND + 1)) ** 2); if (t > 156) gash(c, 640, 360, -.42, 1050, 92, seg(t, 156, 186), 4);
    }; shear(c, -.42, [-150, 130], seg(t, 161, 180), frame); if (q < 14) shear(c, -.42, [-90, 110], .001 + seg(q, 0, 14), rise, u);
  },
  /* 无量空处：黑暗里先睁开六眼，单手结印，星空从指尖撕开 */
  '1b': (c, g, u, t) => {
    const E = SIX.k1void, cam = (k, q) => [lerp(.509, .5, k), lerp(.53, .5, k), 640, lerp(350, 360, k), lerp(2480, 1330, k) + q], WIDE = 44, BURST = 92;
    if (t < WIDE) {
      const q = t - 8, open = eIn(seg(q, 24, 36)); c.save(); camera(c, t, [[12, 14, .04, -.01], [22, 14, .04, .01], [36, 22, .1]]); wash(c, '#02030b'); surge(c, 640, 350, t, ['#02030b', '#050c34', '#0a1f74', '#1846c4', '#3f8cf0'], 1.25, 1, -.34);
      revealEyes(c, cam(0, q * 8), t, open); c.restore(); smear(c, open * .16, 640, 350); return;
    }
    if (t < WIDE + 4) return strike(c, 'i1void', .509, .53, 640, 350, 2300 - (t - WIDE) * 60, NIGHT, t < WIDE + 2 ? 1 : 0);
    if (t >= BURST && t < BURST + 3) return strike(c, 'i1void', .5, .5, 640, 360, 1390, NIGHT, 1); // 炸开之前顿一下
    const q = t - WIDE - 4, k = eIO(seg(q, 0, 16)), v = cam(k, lerp(150, 0, k) + q * .9), R = eOut(seg(t, BURST + 2, BURST + 20)) * 1250, tx = 640 + (SIGN[0] - v[0]) * v[4], ty = v[3] + (SIGN[1] - v[1]) * v[4] * 9 / 16, f = seg(t, 58, BURST), b = t - BURST - 3;
    iris(c, tx, ty, 960 * eIO(seg(t, 189, 204)), t, c => { // 能量都从人身后过，脸和手始终看得清
      c.save(); camera(c, t, [[48, 26, .12, .02], [66, 8, .02], [74, 9, .02], [82, 11, .025], [BURST + 3, 46, .2, .03], [131, 14, .04], [145, 16, .05]], tx, ty); wash(c, '#02030b'); const open = R < 800, at = film(c, open && 'k1void', ...v); // 星空盖满以后，底下就不画了
      if (open) { surge(c, tx, ty, t, 'blue', lerp(1.7, 1, eOut(f)), 1, -.4 - f * .5); storm(c, tx, ty - 60, t, 5, 560, 9, 'blue', { r: 260, w: 1.2 }); film(c, 'k1voidF', ...v); bloom(c, tx, ty, 36 + 44 * f, 60 + 22 * f, SKIN.blue[2], .4 + .36 * f); brushText(c, '领域展开', 150, 360, 150, { t, at: 56, step: 5, vert: 1, gap: 1.04, halo: '#2f6bff' }); }
      if (R > 0) { c.save(); if (open) { c.beginPath(); holePath(c, tx, ty, R, t); c.clip(); } const z = eOut(seg(t, BURST, 150)); sky(c, 'still', 640, 330, 4.9 - z * .6); surge(c, 640, 330, t, ['#0a0b3a00', '#141a5e', '#2c3bbd', '#6fb4ff', '#ffffff'], 1 + z * .8, 1, .7 - z * .3); spell(c, 'void', 640, 330, 3900 - 700 * z + Math.sin(t * .06) * 26, 1, .5, .5); gust(new Brush(), 640, 330, 330, 1150, 60, 22, t, 6, -.02, { bend: .5 }).paint(c, 'void', 1); twinkle(c, 26, t * 2, ['#cfe4ff', '#8fb4ff', '#e2b8ff'], 720);
        blast(c, tx, ty, b, 1000, 'blue', { len: 24 }); blast(c, tx, ty, b - 7, 1300, 'void', { n: 2, len: 24 }); if (b >= 0 && b < 26) for (let i = 0; i < 8; i++) { const A = (i + hash(i) * .8) / 8 * TAU; zap(c, tx, ty, tx + Math.cos(A) * 860, ty + Math.sin(A) * 640, b - i % 3 * 5, i * 2.7, 'blue', 1.6); } film(c, 'k1voidF', ...v); c.restore(); if (open) rim(c, tx, ty, R, t); }
      rubble(c, tx, ty, b, 22, 6, 'void'); glare(c, at, E, t, 1.32 + .36 * f, .6 * (1 - seg(q, 0, 10))); brushText(c, '无量', 168, 350, 240, { t, at: 118, step: 7, vert: 1, gap: 1.02, halo: '#2f6bff' }); brushText(c, '空处', W - 168, 350, 240, { t, at: 132, step: 7, vert: 1, gap: 1.02, halo: '#2f6bff' }); c.restore(); smear(c, Math.max(.22 * (1 - seg(t, 48, 54)), t > BURST ? .34 * (1 - seg(t, BURST + 3, BURST + 11)) : 0), tx, ty);
    }, 'void');
  },
  /* 伏魔御厨子：斩痕铺满，烧着的天被切开，殿宇露出来 */
  '2b': (c, g, u, t) => {
    const A = -.5, cuts = c => {
      c.save(); camera(c, t, [[8, 16, .05], ...[0, 1, 2, 3].map(i => [22 + i * 7, 18 + i * 3, .05, (i % 2 ? 1 : -1) * .012]), [57, 30, .08, .02]]); sky(c, 'storm', 640, 300 + t * .9, 4.5); wash(c, INK, .34); surge(c, 640, 360, t, DEEP.red, 1, 2, .5); blazeRow(c, t, eOut(seg(t, 6, 34)), 'hell', 8, 2.2); motes(c, 70, 6, t, { cols: ['#ff7a3c', '#ffd0a0', '#ee2f2a'], vy: -4.4, s: [3, 9] });
      for (let i = 0; i < 17; i++) gash(c, 640 + (hash(i * 3) - .5) * 900, 360 + (hash(i * 5) - .5) * 520, (i % 2 ? 1 : -1) * (.2 + hash(i) * .8), 720, 34 + hash(i * 7) * 44, seg(t, 7 + i * 2.9, 26 + i * 2.9), i * 1.9);
      [...'领域展开'].forEach((ch, i) => brushText(c, ch, 640 + (i - 1.5) * 262, 360 + (i % 2 ? 30 : -30), 236, { t, at: 16 + i * 7, lw: 30, from: 3, halo: '#e0142a' })); gash(c, 640, 360, A, 1100, 130, seg(t, 57, 82), 4); c.restore();
    }; if (t < 62) return cuts(c);
    const q = t - 62, m = eIO(seg(q, 14, 60)), hot = q >= 6 && q < 9, frame = c => {
      const at = [lerp(.5, .43, m), lerp(.75, .3, m), 500, 380, lerp(1950, 1420, eOut(seg(q, 0, 11))) - m * 110 + q * .8]; c.save(); camera(c, t, [[68, 38, .16, .024], [89, 12, .03], [95, 12, .03], [101, 12, .03], [107, 13, .03], [113, 18, .05, -.01], [130, 12, .03], [147, 12, .03], [164, 12, .03]], 500, 380); sky(c, 'storm', 700, 300, 4.6);
      if (hot) { wash(c, RAGE[0]); shot(c, duo('c2s', RAGE[1], RAGE[2], 0, 1), ...at); } else { surge(c, 700, 300, t, DEEP.red, 1, 2, .55); blazeRow(c, t + 9, 1, 'hell', 7, 3); shot(c, 'c2s', ...at); if (q < 17) dart(c, 500, 380, t, ['#2a0308', '#ff5a36'], 1.02 + eIn(seg(q, 9, 17)) * .7); rubble(c, 500, 380, q - 9, 26, 8, 'red'); }
      blazeRow(c, t, eOut(seg(q, 6, 30)), 'fire', 9, lerp(1.35, .95, m), H + 26); for (let i = 0; i < 3; i++) gash(c, 470 + i * 60, 250 + i * 130, (i % 2 ? .5 : -.45), 640, 58, seg(t, 128 + i * 17, 152 + i * 17), i * 3 + 7); slab(c, 1010, 910, 1); motes(c, 60, 6, t, { cols: ['#ff7a3c', '#ffd0a0', '#ee2f2a'], vy: -3.6, s: [3, 9] });
      brushText(c, '伏魔御厨子', 1122, 360, 146, { t: q, at: 20, step: 6, vert: 1, gap: .97, halo: '#ee2f2a', lw: 22 }); c.restore(); smear(c, .24 * (1 - seg(q, 9, 16)) * (q >= 9), 500, 380); if (t > 180) for (let i = 0; i < 3; i++) gash(c, 640, 360 + (i - 1) * 210, -.3, 1100, 74, seg(t, 180 + i * 2, 208 + i * 2), i * 3 + 2);
    }; shear(c, -.3, [-200, 0, 200], seg(t, 187, 204), frame); if (q < 12) shear(c, A, [0], .001 + seg(q, 0, 12), cuts, u);
  }
};

/* ---- 变身：蓄势 → 睁眼或撕开的一瞬 → 新的样子登场 ---- */
/* 眼罩：一条黑布横在眼前。p 是揪住往下扯了多少，褶子全朝手揪的地方聚；k 是最后一把扯飞的进度 */
function blindfold(c, x, y, tilt, t, p, k) {
  const grip = Math.min(1, p / 130), tr = grip * 2, X = -304;
  const near = v => Math.exp(-(((v - X) / 413) ** 2));
  const up = v => -158 + 1.34 * p * near(v) + 18 * Math.cos(v * .005);
  const low = v => 180 + 1.49 * p * near(v) + 15 * Math.sin(v * .006);
  const seam = (a, b, f, n = 32) => Array.from({ length: n + 1 }, (_, i) => {
    const v = lerp(a, b, i / n); return [v, f(v)];
  });
  c.save(); c.translate(x - k * 1000 + rnd(-tr, tr), y + k * 1150 + rnd(-tr, tr));
  c.rotate(tilt - k * .9); c.scale(1 + k * .9, 1 + k * .9);
  poly(c, [...seam(-1300, 1300, up, 88), ...seam(1300, -1300, low, 88)]);
  c.fillStyle = '#0c0c20'; c.fill(); c.strokeStyle = '#030310'; c.lineWidth = 8; c.stroke();
  c.save(); c.clip();
  // 宽的暗面顺布料受力的方向挤在一起，只给受光的折角勾亮边。
  const fold = (a, b, h, slope, bend, width, tip, color) => {
    const path = seam(a, b, v => {
      const u = (v - a) / (b - a), f = h + slope * u + bend * u * (1 - u);
      return lerp(up(v), low(v), lerp(f, .67, grip * near(v) ** 3 * .85));
    }, 48);
    new Pen().path(path, width, tip).draw(c, color);
  };
  fold(-1100, 900, -.09, .3, .32, 116, .52, '#1c2244');
  fold(-1080, 775, .18, .06, -.6, 56, .62, '#10132a');
  fold(-820, 870, .1, .62, .73, 158, .3, '#050512');
  fold(-200, 1080, .42, -.37, -.55, 88, .52, '#070818');
  fold(-480, 880, .91, -.32, -.57, 60, .72, '#171931');
  fold(-800, 600, .64, .22, .63, 88, .36, '#131632');
  fold(-600, 906, .93, -.16, -.52, 52, .66, '#060614');
  fold(-975, 180, .25, -.19, .1, 12, .4, '#353f6b');
  fold(-90, 810, .27, -.35, -.39, 16, .71, '#303866');
  fold(-730, -240, .67, -.2, .12, 20, .22, '#222849');
  fold(-100, 690, .8, -.42, -.37, 5, .53, '#2d3455');
  fold(-1010, 810, .96, -.03, -.18, 15, .63, '#1e2240');
  c.restore();
  const light = seg(t, 18, 35) * (1 - k), y0 = up(-205);
  bloom(c, -205, y0, 382, 103, SKIN.blue[2], light * .88);
  bloom(c, -205, y0, 199, 42, SKIN.blue[3], light);
  new Pen().path(seam(-874, 370, v => up(v) + 3), 5 + light * 6, .54)
    .path(seam(240, 885, v => up(v) + 5), 4, .83).draw(c, '#638ed5');
  if (light > 0) {
    c.globalAlpha *= light;
    new Pen().path(seam(-535, 108, up), 3 + light * 3, .51)
      .path(seam(-433, -100, v => up(v) + 14), 2, .2).draw(c, SKIN.blue[4]);
    const sparks = new Pen();
    for (let i = 0; i < 14; i++) {
      const h = hash(4.7 * i), u = (t / 17 + h) % 1, v = -237 + (hash(i * 3.1) - .5) * (412 + 306 * u);
      const y = up(v) - u * (55 + 94 * h);
      sparks.line(v, y, v + (v + 200) * .09, y - h * 23, 4 * Math.sin(u * Math.PI), .25);
    }
    sparks.draw(c, SKIN.blue[3]);
  }
  c.restore();
}
const AWAKEN = {
  1: (c, g, u, t, C) => {
    const E = SIX.c1a, TILT = eyeTilt(E), HIT = 48;
    if (t < HIT) { // 揪住眼罩往下扯两把，光从布边上漏出来，第三把扯飞
      const tug = (a, n) => eBack(seg(t, a, a + n)), p = 48 * tug(19, 6) + 84 * tug(30, 6) + 330 * eIn(seg(t, 39, 46)), k = eIn(seg(t, 41, 49)), v = ['c1a', .494, .36, 640, 350, 2150 + t * 3.4 + p * .35]; c.save(); camera(c, t, [[8, 10, .04], [19, 12, .04, .01], [30, 18, .06, -.016], [41, 26, .09, .024]]); const at = film(c, ...v), [mx, my] = at([.494, .349]); surge(c, mx, my, t, 'blue', lerp(1.5, 1, seg(t, 14, 40)), 1, -.5); film(c, 'c1aF', ...v.slice(1)); wash(c, '#22367f', .68 * (1 - k), 'multiply');
      if (t > 30) glare(c, at, E, t, .84 * eOut(seg(t, 30, 45)), k);
      blindfold(c, mx, my, TILT, t, p, k); c.restore(); smear(c, .1 * k, mx, my, -240 * k, 270 * k); return;
    }
    if (t < HIT + 4) {
      const v = [.494, .355, 640, 354, 2480 - (t - HIT) * 40];
      strike(c, 'i1wake', ...v, NIGHT, t < HIT + 2 ? 1 : 0);
      glare(c, film(c, null, ...v), E, t, .36 + .16 * (t - HIT), 1);
      return;
    }
    if (t < 102) { // 瞳光随三次镜头冲击向外抛出
      const q = t - HIT - 4; c.save(); camera(c, t, [[52, 36, .12, .028], [68, 24, .1, -.022], [84, 30, .12, .02]]); const at = film(c, 'c1a', .494, .355, 640, 354, lerp(2560, 2330, eOut(seg(q, 0, 7))) + q * 6), [a, b] = E.map(at), X = (a[0] + b[0]) / 2, Y = (a[1] + b[1]) / 2; vignette(c, .58, 244);
      dart(c, X, Y, t, ['#10307094', '#bcf0ff98'], 1.17 + .12 * Math.sin(q * .24));
      const flash = 1 - eIO(seg(q - Math.min(2, Math.floor(q / 16)) * 16, 0, 12));
      blast(c, X, Y, q - 16, 1300, 'blue', { sq: .74, rot: TILT, len: 22, from: .5 }); blast(c, X, Y, q - 32, 1500, 'blue', { sq: .74, rot: TILT, n: 2, len: 22, from: .5 });
      glare(c, at, E, t, 1.16 + .35 * flash, flash); c.restore(); smear(c, .3 * (1 - seg(q, 0, 6)) + .2 * (q >= 32 ? 1 - seg(q, 32, 38) : 0) + .24 * eIn(seg(q, 43, 50)), X, Y); return;
    }
    const strips = c => { // 三格依次砸进来。光跟着格子一起动，不越过中间的表情。
      const q = t - 102; c.save(); camera(c, t, [[106, 24, .05, .014], [114, 24, .05, -.014], [122, 32, .08, .012], [134, 14, .03]]); sky(c, 'still', 640, 360, 4.6); surge(c, 640, 360, t, 'blue', 1, 1, .8);
      const panels = [[0, -60, 424, -1, ...E[0], 3350], [8, 856, 1340, 1, ...E[1], 3350], [16, 424, 856, -1, .521, .628, 2700]];
      for (const [at, x0, x1, dir, U, V, w] of panels) {
        const dt = q - at, k = eOut(seg(dt, 0, 5)); if (k <= 0) continue;
        const L = x0 < 0 ? 0 : 46, Rr = x1 > W ? 0 : 46, side = x0 < 0 ? -1 : x1 > W ? 1 : 0;
        c.save(); c.translate(0, dir * (1 - k) * 900);
        panel(c, [[x0 + L, -40], [x1 + Rr, -40], [x1 - Rr, H + 40], [x0 - L, H + 40]], () => {
          const X = 640 + side * 434;
          film(c, 'c1a', U, V, X, 360, w * (1 + .3 * (1 - eOut(seg(dt, 0, 10)))) + dt * 9);
          if (side) eyeLight(c, X, 360, side, TILT - side * .36, t, 1.42, .78 * eOut(seg(dt, 0, 6)), 1 - seg(dt, 4, 13));
        }, { gut: 13, lw: 7, col: '#bfe4ff' });
        c.restore();
      }
      c.restore(); smear(c, .1 * eIn(seg(t, 130, 138)));
    }; if (t < 138) return strips(c);
    const q = t - 140, z = lerp(1.7, 1.05, eOut(seg(q, 0, 14))) + q * .0009, [ex, ey] = [640 + (.494 - .5) * W * z, 360 + (.35 - .5) * H * z]; iris(c, ex, ey, 960 * eIO(seg(t, 249, 264)), t, c => { // 整张画面：俯视。能量、冲击环都从他身后过
      c.save(); camera(c, t, [[142, 34, .1, .022], [161, 20, .05], [177, 22, .06]], ex, ey); const v = ['c1a', .5, .5, 640, 360, W * z], at = film(c, ...v); wash(c, '#16308c', .55, 'multiply'); surge(c, ex, ey, t, 'blue', 1, 1, .5); storm(c, ex, ey, t, 4, 760, 11, 'blue', { r: 250, w: 1 }); blast(c, ex, ey, q - 5, 1300, 'blue', { sq: .85, len: 24 }); drift(c, q, 24, 9, 'blue'); rubble(c, ex, ey, q - 2, 18, 4, 'blue'); film(c, 'c1aF', ...v.slice(1));
      glare(c, at, E, t, 1.38 + .12 * Math.sin(q * .09), .56 * (1 - seg(q, 0, 32))); blazeRow(c, t, .8 + .1 * Math.sin(t * .2), 'blue', 9, .95, H + 48); plate(c, q, C); c.restore();
    }); if (t < 166) shatter(c, 640, 360, .001 + seg(t, 138, 166), strips, 'blue', u);
  },
  2: (c, g, u, t, C) => {
    const beats = [20, 40, 55, 67, 76], EAT = 79, HAND = 96, FACE = 114, KING = 138, pulse = c => { // 心跳一下，人闪成黑影，四周的黑焰往中间扑一截；最后整个人炸成一团火
      const last = beats.filter(a => t >= a).at(-1) ?? -99, b = Math.max(0, 1 - (t - last) / 12), n = beats.reduce((s, a) => s + eOut(seg(t, a, a + 9)), 0), hot = t - last < 3, w = 1360 + t * 2.2 + b * 50, X = 660, Y = 376, P = (U, V) => [X + (U - .53) * w, Y + (V - .47) * w * .636]; c.save(); camera(c, t, beats.map((a, i) => [a, 13 + i * 5, .05 + i * .014, (i % 2 ? -1 : 1) * .012]), 700, 330);
      if (hot) { wash(c, '#a50e1a'); dart(c, 700, 330, t, ['#3a0409', INK], 1.05); shot(c, tint('c2f', INK), .53, .47, X, Y, w); }
      else { sky(c, 'abyss', 706, 300, 4.5 + b * .12); surge(c, 700, 330, t, n > 2.5 ? 'hell' : DEEP.red, 1.1 - n * .02, 2, .4 + n * .08); for (const [U, V, s, r] of [[.2, .72, 1.7, -.1], [.27, .7, 1.2, .3], [.13, .7, 1.2, -.4], [.78, .97, 1.35, .15], [.86, .94, .95, .5]]) flowLoop(c, 'flame', t / 1.8 + U * 40, ...P(U, V), s * w / 1400 * (U > .15 ? 1 : -1), s * w / 1400 * (1.1 + b * .4 + n * .07), 'fire', { rot: r }); shot(c, 'c2f', .53, .47, X, Y, w); }
      ring(c, 700, 330, 1080 - n * 58, t, b); const f = t - EAT; if (f >= 0) { const k = eOut(seg(f, 0, 9)); blow(c, 1 + f / 2, 690, 370, 5.6 * k, 4.4 * k, 'fire', .6); surge(c, 690, 370, t, 'fire', 2.2 - k, 2, .9); }
      motes(c, 40, 5, t, { cols: ['#ff7a3c', '#ffd0a0', '#ee2f2a'], vy: -4, s: [3, 9] }); c.restore(); smear(c, .1 * b * (hot ? 0 : 1) + .2 * eIn(seg(f, 4, 13)), 700, 350);
    }; if (t < HAND - 4) return pulse(c);
    if (t < HAND) return strike(c, 'i2tear', .5, .73, 640, 380, 1420 - (t - HAND) * 26, t < HAND - 2 ? RAGE : BLOOD, t < HAND - 2 ? 1 : 0);
    const tear = c => { // 抓过来的手，再猛地甩上去：狂笑的脸
      const q = t - HAND, m = eIO(seg(t, FACE - 8, FACE)), x = lerp(640, 770, m), y = lerp(384, 330, m); c.save(); camera(c, t, [[HAND, 42, .16, -.03], [FACE, 34, .16, .03], [122, 14, .05, -.012], [127, 14, .05, .012], [132, 18, .06, -.014]], x, y); c.translate(640, 360); c.rotate(Math.sin(t * .09) * .016 * seg(t, FACE, FACE + 8)); c.scale(1.03, 1.03); c.translate(-640, -360); sky(c, 'storm', 760, 270, 4.7); wash(c, '#a90e1a', .6); surge(c, x, y, t, 'hell', 1, 2, .75); blazeRow(c, t, 1, ['#3a0409', '#7a0b14', '#c2151c', '#f0452a', '#ff9a4a'], 7, 3.4, H + 60); blast(c, x, y, q, 1250, 'fire', { sq: .85, len: 22 }); storm(c, x, y, t, 5, 900, 3, [INK, INK, '#4a0610', '#e0202c', '#ffb0a0'], { r: 220, w: 1.8 });
      blast(c, x, y, t - FACE, 1500, 'red', { sq: .85, n: 2, len: 24 }); shot(c, 'c2a', lerp(.5, .71, m), lerp(.73, .2, m), x, y, lerp(lerp(1900, 1290, eOut(seg(q, 0, 6))) + q * 3, 1850 + (t - FACE) * 3, m)); rubble(c, x, y, q, 26, 3, 'red'); rubble(c, x, y, t - FACE, 18, 7, 'red'); [122, 127, 132].forEach((a, i) => gash(c, 640, 360 + (i - 1) * 190, -.24 + i * .1, 1100, 92, seg(t, a, a + 24), i * 3 + 1)); c.restore(); smear(c, .3 * (1 - seg(q, 0, 6)) + .22 * (t >= FACE ? 1 - seg(t, FACE, FACE + 6) : 0), x, y, 0, 620 * Math.sin(Math.PI * seg(t, FACE - 8, FACE)) ** 2);
    };
    const king = c => { // 先是腹上那张嘴，星芒一闪，再甩上去看脸
      const q = t - KING, UP = 176, m = eIO(seg(t, UP - 10, UP)), k = eOut(seg(q, 0, 12)), y = lerp(370, 300, m), V = lerp(.735, .262, m), w = lerp(lerp(2500, 1900, k) + q * 2, 1290 + (t - UP) * .55, m); c.save(); camera(c, t, [[KING + 7, 32, .1, .02], [152, 18, .06], [UP, 42, .18, -.026], [188, 14, .04], [196, 14, .04], [204, 14, .04], [212, 16, .05]], 640, y); sky(c, 'storm', 640, 330, 4.5); surge(c, 640, y, t, 'hell', 1, 2, .6); blazeRow(c, t, eOut(seg(q, 0, 20)), 'hell', 7, 3.3); storm(c, 640, 300, t, 5, 820, 6, 'red', { r: 220, w: 1.5 }); blast(c, 640, y, t - UP, 1300, 'fire', { sq: .85, len: 24 });
      shot(c, 't2', .5, V, 640, y, w); const s = seg(t, 150, 163), Z = Math.sin(Math.PI * s) ** .7; if (s > 0 && s < 1) { const Y = y + (.8405 - V) * w * 1.532; glint(c, 640 - .005 * w, Y, 700 * Z, 'red'); glint(c, 640 - .005 * w, Y, 300 * Z, 'red', Math.PI / 4); }
      blazeRow(c, t + 40, eOut(seg(q, 6, 26)), 'fire', 9, lerp(1.2, .82, m), H + 26); rubble(c, 640, y, q - 5, 22, 3, 'red'); rubble(c, 640, y, t - UP, 24, 9, 'red'); drift(c, q, 18, 5, 'red'); motes(c, 60, 5, q, { cols: ['#ffd9a8', '#ff6a3c', '#ee2f2a'], vy: -4, s: [3, 9] }); plate(c, t - UP + 6, C); c.restore(); smear(c, .28 * (t >= UP ? 1 - seg(t, UP, UP + 7) : 0) + .16 * (1 - seg(q, 6, 13)), 640, y, 0, 760 * Math.sin(Math.PI * seg(t, UP - 10, UP)) ** 2); if (t > 240) for (const s of [-1, 1]) gash(c, 640, 360, .5 * s, 1100, 96, seg(t, s < 0 ? 240 : 243, 270), 5 + s);
    };
    if (t < KING - 2) return tear(c); if (t < KING + 14) { king(c); return shear(c, -.14, [-190, 0, 190], .001 + seg(t, KING - 2, KING + 14), tear, u); } shear(c, .5, [-160, 150], seg(t, 247, 264), king);
  }
};

function drawCut(c, g, u) {
  const t = u.t * LEN[u.k] / u.dur, play = c => u.k === 'awaken' ? AWAKEN[u.f.id](c, g, u, t, u.f.C) : COMIC[u.key](c, g, u, t); c.save();
  t < OPEN ? opening(c, g, u, t, play) : play(c);
  c.restore(); if (u.can) { const b = 1 + Math.sin(u.t * .35) * .06; c.save(); ink(c, 'inkA', W / 2, 676, 560, 92, INK, 1); c.translate(W / 2, 674); c.scale(b, b); song(c, u.clash ? '领域对拼' : `按 ${u.foe.ctrl === 'p2' ? '5' : Pad.name('ult')} 展开领域对拼`, 0, 0, 32, { align: 'center', ls: 4, col: '#ffe27a' }); c.restore(); }
}

'use strict';
/* 对战背景：领域对撞后的新宿街道。四层高清漫画画面垫在像素层下面，越远的动得越慢，人和技能仍然是像素。
   放魔虚罗和展开领域时，整片天换成彩色的天幕（见下面的 ARENA），夹在路面后面，路面也染上那边的光。 */
const BG = {};
/* [图, 镜头在正中时的左上角 x, y, 宽, 跟着镜头动的比例]，单位是 1280×720 的画面坐标。图由 tools/build_stage.py 生成，尺寸和它对应 */
const STREET = { sky: ['st1sky', -60, -50, 1480, .05], town: ['st1town', -163, -83, 1606, .3], road: ['st1road', -803, 556, 2886, 1], rock: ['st1rock', -410, 536, 2100, .85] };
const TONE = { still: '#7d88ea', abyss: '#c4605e', storm: '#ea7a50' }; // 领域的光照在路面上的颜色
/* 图层按当前清晰度缩好，每种颜色只做一次，之后按整像素贴 */
function street(n, tone = '') {
  const id = n + tone, old = BG[id]; if (old && old.rs === RS) return old; const im = IMG[STREET[n][0]], w = STREET[n][3] * RS, v = document.createElement('canvas'); v.width = Math.round(w); v.height = Math.round(w * im.height / im.width); const x = v.getContext('2d', { alpha: n !== 'sky' });
  x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, v.width, v.height); if (tone) { x.globalCompositeOperation = 'multiply'; x.fillStyle = tone; x.fillRect(0, 0, v.width, v.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0, v.width, v.height); } v.rs = RS; return BG[id] = v;
}
function drawStreet(c, g) {
  const s = g.cam - STAGE / 2, t = g.t, a = g.arena, k = a ? eOut(seg(a.t, 0, 10)) * (a.out ? 1 - a.out / 16 : 1) : 0, px = v => Math.round(v * RS) / RS, put = (v, n) => { const [, x, y, , f] = STREET[n]; c.drawImage(v, px(x - s * f), px(y), v.width / RS, v.height / RS); };
  c.save(); c.imageSmoothingEnabled = true;
  if (k < 1) { put(street('sky'), 'sky'); blast(c, 680 - s * .05, 455, g.reduced ? 0 : t); put(street('town'), 'town'); motes(c, 26, 7, t, { cols: ['#1c1a24', '#6d6a76', '#f7f5f4'], vx: .5, vy: -.7, s: [2, 6], x0: -40, x1: W + 40 }); }
  if (k > 0) { c.save(); c.globalAlpha = k; c.imageSmoothingEnabled = false; c.drawImage(IMG['ar_' + a.k], -62, -60, 1404, 702); c.imageSmoothingEnabled = true; ARENA[a.k](c, a.t); c.restore(); }
  /* 路面跟着镜头斜切：近处动得快，远处动得慢 */
  const v = street('road'), [, x, y] = STREET.road, D = 300; c.save(); c.transform(1, 0, -s / D, 1, s * GY / D, 0); c.drawImage(v, x - s, y, v.width / RS, v.height / RS); c.restore();
  if (k > 0) { c.save(); c.globalAlpha = k; c.globalCompositeOperation = 'multiply'; c.fillStyle = TONE[a.k]; c.fillRect(-60, y, W + 120, H); c.restore(); }
  put(street('rock'), 'rock'); if (k > 0) { c.globalAlpha = k; put(street('rock', TONE[a.k]), 'rock'); } c.restore();
}
/* 从穹顶往外甩的墨线，一直在动，被楼群挡在后面 */
function blast(c, X, Y, t) {
  for (const [col, n0] of [['#1c1a24', 0], ['#f7f5f4', 40]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 26; i++) { const h = hash(n0 + i * 1.7), q = t * .011 * (.7 + h) + hash(n0 + i * 3.1), n = Math.floor(q), u = q - n, A = -Math.PI * hash(n0 + i * 7.7 + n * 1.3), r = 375 + u * u * 760, L = 14 + u * 120, w = (.8 + hash(n0 + i * 5.3) * 2.6) * Math.sin(Math.PI * u), C = Math.cos(A), S = Math.sin(A), m = r + L * .3; c.moveTo(X + C * r, Y + S * r); c.lineTo(X + C * m - S * w, Y + S * m + C * w); c.lineTo(X + C * (r + L), Y + S * (r + L)); c.lineTo(X + C * m + S * w, Y + S * m - C * w); } c.fill(); }
}

/* ---- 天幕：底是像素画（tools/build_domain.py），上面叠会动的东西。t 从展开那一刻算起 ---- */
const twinkle = (c, n, t, cols, y1 = 470) => { for (let i = 0; i < n; i++) { const [u, m] = loopU(t, i, n, .0065), h = hash(i * 3.7 + m), x = Math.round(hash(i * 7.9 + m * 2.3) * 426) * 3, y = Math.round(h * y1 / 3) * 3, z = Math.round(3.4 * Math.sin(Math.PI * u)); if (z < 1) continue; c.fillStyle = cols[i % cols.length]; c.fillRect(x - z * 3, y, z * 6 + 3, 3); c.fillRect(x, y - z * 3, 3, z * 6 + 3); if (z > 2) { c.fillStyle = '#fff'; c.fillRect(x - 3, y - 3, 9, 9); } } };
const ARENA = {
  /* 无量空处：星云打着旋往黑洞里掉，光被拉成一丝一丝 */
  still(c, t) {
    const X = 640, Y = 330, k = eOut(seg(t, 0, 24)), z = 1 + Math.sin(t * .05) * .014, A = new Brush(), B = new Brush(); flowLoop(c, 'swirl', t / 2.4, X, Y, 5.2 * k, 3.5 * k, 'void', { a: .42 }); spell(c, 'void', X, Y, 1340 * z * k, 1, .5, .5);
    for (let i = 0; i < 26; i++) { const [u, n] = loopU(t, i, 26, .0105), h = hash(i * 3.1 + n), q = hash(i * 6.7 + n * 1.9), a = h * TAU + u * 1.9, r = lerp(860, 185, u ** .62) * k; (q > .7 ? B : A).coil(X, Y, r, r * lerp(.93, .8, u), a, a + .2 + q * .55 * (1.3 - u * .6), (2.5 + q * 11) * Math.sin(Math.PI * Math.min(1, u * 1.04 + .03)), i + n, { sq: .66, k: .72, wob: .02, t }); } B.paint(c, 'vio', 1); A.paint(c, 'void', 1); twinkle(c, 26, t, ['#cfe4ff', '#8fb4ff', '#e2b8ff']);
  },
  /* 伏魔御厨子：殿宇从火里升起来 */
  storm(c, t) {
    const k = eOut(seg(t, 0, 22)); for (const [x, s, n] of [[-590, 2.6, 0], [-385, 2.3, 10], [400, 2.4, 3], [605, 2.7, 12]]) flowLoop(c, 'flame', t / 2.6 + n, 640 + x, 590, s * (n % 2 ? -1 : 1), s * 1.12 * k, 'hell');
    spell(c, 'shrine', 640, 604 + (1 - k) * 470, 860, 1, .5, 1); for (const [x, s, n] of [[-500, 1.2, 5], [445, 1.15, 1], [545, .85, 7], [-645, 1.2, 9], [655, 1.1, 2]]) flowLoop(c, 'flame', t / 2.1 + n, 640 + x, 600, s * (n % 2 ? -1 : 1), s * .95 * k, 'fire');
    motes(c, 54, 6, t, { cols: ['#ff8a2a', '#ffd27a', '#e3261b'], vy: -3.1, vx: .4, s: [3, 9], x0: -40, x1: W + 40 });
  },
  /* 魔虚罗：黑云压下来，云眼里悬着法轮，每砍一刀转一格 */
  abyss(c, t) {
    const k = eOut(seg(t, 0, 22)), a = [44, 68, 110].reduce((s, q) => s + eBack(seg(t, q, q + 12)) * TAU / 8, 0), X = 640, Y = 172; wheel(c, X, Y, 168 * k, a + (1 - k) * 2);
    for (const [x, s, n] of [[-590, 2.4, 0], [-430, 1.9, 6], [-250, 2.2, 10], [-60, 1.7, 3], [130, 2.3, 8], [330, 1.8, 12], [480, 2.5, 4], [620, 2, 9]]) flowLoop(c, 'flame', t / 3 + n, 640 + x, 600, s * (n % 2 ? -1 : 1), s * .92 * k, 'dread'); motes(c, 40, 8, t, { cols: ['#d0283a', '#ff7a4a', '#0b0a10'], vy: -1.5, s: [3, 8], x0: -40, x1: W + 40 });
  }
};
/* 法轮的剪影：八根辐条，八颗珠子 */
function wheel(c, x, y, r, a) {
  if (r < 4) return; const at = (q, m) => [x + Math.cos(q) * r * m, y + Math.sin(q) * r * m]; for (const [col, e] of [['#c63a2c', 5], ['#0a050b', 0]]) { c.fillStyle = c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = r * .1 + e; c.beginPath(); c.arc(x, y, r * .72, 0, TAU); for (let i = 0; i < 8; i++) { const q = a + i * TAU / 8; c.moveTo(...at(q, .1)); c.lineTo(...at(q, .92)); } c.stroke(); c.beginPath(); for (let i = 0; i < 8; i++) { const p = at(a + i * TAU / 8, 1), R = r * .13 + e * .5; c.moveTo(p[0] + R, p[1]); c.arc(...p, R, 0, TAU); } c.moveTo(x + r * .2, y); c.arc(x, y, r * .19 + e * .5, 0, TAU); c.fill(); }
}

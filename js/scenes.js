'use strict';
/* 标题对撞、选人、开场 VS、结算演出 */

/* 黑幕从上下合拢，k 是还开着多少 */
function shutter(c, k) { c.fillStyle = INK; for (const s of [-1, 1]) { const y = H / 2 + s * k * 420; c.fillRect(-90, s < 0 ? -90 : y, W + 180, s < 0 ? y + 90 : H + 90 - y); strokePts(c, [[-90, y], [W + 90, y]], PAPER, 5); } }
/* 画面下方渐暗，给菜单让位 */
const FOOT = new Map();
function foot(c, y, k, a) { const id = [y, k, a].join(), h = H + 60 - y; let v = FOOT.get(id); if (!v || v.rs !== RS) { let x; [v, x] = mkCv(Math.round((W + 120) * RS), Math.round(h * RS)); const G = x.createLinearGradient(0, 0, 0, (H - y) * RS); G.addColorStop(0, '#0b0a1000'); G.addColorStop(k, '#0b0a10' + a); G.addColorStop(1, INK); x.fillStyle = G; x.fillRect(0, 0, v.width, v.height); v.rs = RS; FOOT.set(id, v); } c.drawImage(v, -60, y, W + 120, h); }
/* ---- 封面：针锋相对 ----
   左边一整片黑，宿傩是白线；右边一整片白，五条悟是黑线。两边沿着中缝互相刺出细针，整张画只有眼睛有颜色。
   一轮是：撞上 → 宿傩三刀把中缝推过去 → 五条悟一圈圈弧线推回来 → 绷紧 → 收成一条直线 → 再撞 */
const SEAM = { y: 330, lean: -.139 }, seamX = (X, y) => X + SEAM.lean * (y - SEAM.y); // 中缝在 y=330 处的横坐标是 X，越往下越靠左
/* 白色那半边的轮廓。黑针往右刺，白针往左刺；E 是劲头，0 就是一条干净的直线；push > 0 时黑的一方占上风 */
function seamPath(X, E, push, seed) {
  const p = new Path2D(), N = 72, y0 = -70, y1 = H + 70, m = Math.hypot(1, SEAM.lean), nx = 1 / m, ny = -SEAM.lean / m; p.moveTo(W + 400, y0); p.lineTo(seamX(X, y0), y0);
  if (E > .01) for (let i = 0; i < N; i++) {
    const h = hash(seed + i * 3.3), g = hash(seed + i * 5.9), y = y0 + (y1 - y0) * (i + .5 + (h - .5) * .7) / N, s = hash(seed + i * 9.7) < .5 ? 1 : -1, w = 1.3 + g * 3.4, L = (h ** 4 * 330 * E * Math.exp(-(((y - SEAM.y) / 210) ** 2)) + 26 * g * g * Math.min(E, 1.5)) * Math.max(.15, 1 + push * s) * s, x = seamX(X, y), q = [x + nx * L * .1, y + ny * L * .1];
    p.lineTo(seamX(X, y - w), y - w); p.quadraticCurveTo(...q, x + nx * L, y + ny * L); p.quadraticCurveTo(...q, seamX(X, y + w), y + w);
  }
  p.lineTo(seamX(X, y1), y1); p.lineTo(W + 400, y1); p.closePath(); return p;
}
/* 两张线稿先缩到屏幕上的实际大小，每帧直接贴 */
const COVERED = {}, COVERS = { cvS: [300, 310, 1.13], cvG: [980, 960, 1.13] }; // [脸的中心放在屏幕哪里, 脸在原稿的哪里, 放大多少]
function coverFace(c, k, dx, dy = 0) {
  const [X, u, z] = COVERS[k], im = IMG[k], w = im.width / 2.2 * z, h = im.height / 2.2 * z; let v = COVERED[k]; if (!v || v.rs !== RS) { let q; [v, q] = mkCv(Math.round(w * RS), Math.round(h * RS)); q.imageSmoothingQuality = 'high'; q.drawImage(im, 0, 0, v.width, v.height); v.rs = RS; COVERED[k] = v; }
  const o = k === 'cvS' ? -60 : 360; c.drawImage(v, Math.round((X + (o - u) * z + dx) * RS) / RS, Math.round((330 + (-60 - 316) * z + dy) * RS) / RS, w, h);
}
const Title = {
  EYES: { G: [[910, 403, .85, .36], [1037, 402, 1, 1]], S: [[172, 345, 1.1, .9], [193, 417, .9, .9], [383, 394, .8, .42], [427, 404, .6, .3]] }, // 眼珠在画面上的 [x, y, 大小, 色丝多长]
  t: 0, HIT: 14, LOOP: 420, CUTS: [[96, -.2, 300], [103, .13, 356], [112, -.06, 250]], ARC: 212,
  start() { this.t = 0; },
  tick() {
    // 慢设备上用音乐的播放时间校准封面。跳过的帧只补最后四帧的音效。
    const song = Sound.song, synced = song && Sound.ctx.state === 'running';
    const next = synced ? Math.round((Sound.ctx.currentTime - song.start) * 60) + this.HIT : this.t + 1;
    for (let i = Math.max(this.t + 1, next - 3); i <= next; i++) Sound.title(i);
    this.t = Math.max(this.t, next);
  },
  draw(c) {
    const t = this.t, H0 = this.HIT, q = t < H0 ? -1 : (t - H0) % this.LOOP, soft = Main.g.reduced ? .35 : 1, p = q < 0 ? seg(t, 0, H0) ** 1.7 : 1, seed = t >> 1;
    const cut = eOut(seg(q, 98, 120)) * (1 - eIO(seg(q, 150, 206))), arc = eOut(seg(q, this.ARC, this.ARC + 26)) * (1 - eIO(seg(q, 262, 330))), wind = seg(q, 330, 396), calm = eIO(seg(q, 398, 410)), hit = q < 0 ? 0 : Math.exp(-q / 9);
    const X = q < 0 ? lerp(W + 330, 640, p) : 640 + Math.sin(q * .62) * 34 * hit + (cut - arc) * 62 + Math.sin(q * 1.9) * 2.4 * wind * (1 - calm), E = q < 0 ? 5 : (1 + 2.1 * hit + .5 * (cut + arc) + .7 * wind) * (1 - calm), push = q < 0 ? -.9 : (cut - arc) * .75;
    const back = calm * 16, sx = q < 0 ? (p - 1) * 760 : 26 * hit + cut * 16 - arc * 14 - back, gx = q < 0 ? X - 640 : -26 * hit + cut * 14 - arc * 16 + back, half = seamPath(X, E, push, seed); wash(c, INK); c.save(); const j = 15 * hit * soft; c.translate(rnd(-j, j), rnd(-j, j) * .6); c.fillStyle = PAPER; c.fill(half);
    // 往中缝涌过去的细线：黑的一边是白线，白的一边是黑线
    const pw = new Pen(), pb = new Pen(), m = Math.hypot(1, SEAM.lean), nx = 1 / m, ny = -SEAM.lean / m, n = q < 0 ? 34 : 26; for (let i = 0; i < n * 2 * (1 - calm); i++) { const s = i % 2 ? 1 : -1, h = hash(i * 2.9), g = hash(i * 6.7), u = (t * (.028 + g * .03) + h) % 1, y = hash(i * 4.3 + Math.floor(t * (.028 + g * .03) + h) * 7) * H, far = q < 0 ? 900 : 90 + 190 * hit, d = lerp(far, 6, u * u), L = (q < 0 ? 420 : 34 + g * 70 + 200 * hit) * Math.sin(Math.PI * Math.min(1, u * 1.1)), x = seamX(X, y); (s < 0 ? pw : pb).line(x + s * nx * (d + L), y + s * ny * (d + L), x + s * nx * d, y + s * ny * d, 1.2 + g * 1.8, .7); } pw.draw(c, PAPER); pb.draw(c, INK);
    coverFace(c, 'cvG', gx); coverFace(c, 'cvS', sx);
    // 撞上的那一下，眼里的颜色被甩出来几缕，马上收回去
    const fl = seg(q, 0, 30); if (q >= 0 && fl < 1) for (const [skin, dx, s, E] of [['blue', gx, 1, this.EYES.G], ['red', sx, -1, this.EYES.S]]) { const b = new Brush(); E.forEach(([x, y, z, m], i) => { for (let j = 0; j < 4; j++) { const h = hash(i * 7.3 + j * 2.9), g = hash(i * 3.1 + j * 5.7), u = seg(fl, h * .12, .7 + g * .3); if (u <= 0 || u >= 1) continue; const L = (130 + g * 200) * m, a = -.1 + (h - .5) * .3, l0 = L * eIn(u), l1 = L * eOut(Math.min(1, u * 1.8)), C = Math.cos(a) * s, S = Math.sin(a); b.sweep(x + dx + C * (l0 + 9 * z), y + S * l0 + (j - 1.5) * 4 * z, x + dx + C * (l1 + 9 * z), y + S * l1 + (j - 1.5) * 4 * z, (3 + g * 6) * z * (1 - u * .6), .2 * (h - .5), i + j, .16, 0, .008); } }); b.paint(c, skin, 1); }
    this.name(c, half, t, hit);
    // 斩是直线，无下限是弧线，跨过中缝就换成另一种颜色
    const L = new Pen(); for (const [at, a, y] of this.CUTS) { const k = seg(q, at, at + 5), e = seg(q, at + 5, at + 22); if (k <= 0 || e >= 1) continue; const C = Math.cos(a), S = Math.sin(a), l0 = lerp(-760, 700, eIn(e)), l1 = lerp(-760, 800, eOut(k)); L.line(640 + C * l0, y + S * l0, 640 + C * l1, y + S * l1, 9 * (1 - e) + 1, .6); for (const o of [-15, 11, 26]) L.line(640 + C * (l0 + 120), y + S * l0 + o, 640 + C * (l1 - 160 - o * 6), y + S * l1 + o, 1.6 * (1 - e), .6); }
    if (q >= this.ARC && q < this.ARC + 70) for (let i = 0; i < 6; i++) { const u = seg(q, this.ARC + i * 5, this.ARC + 34 + i * 7); if (u <= 0 || u >= 1) continue; const r = lerp(250, 1000, eOut(u)), w = .82 * (1 - u * .5); L.arc(980, 372, r, Math.PI - w, Math.PI + w, (5.5 - i * .7) * (1 - u) + .8); }
    if (L.q.length) { L.cut(c); c.save(); c.clip(half); L.ink(c); c.restore(); }
    c.restore(); const [at, a] = this.CUTS[2], sl = seg(q, at + 3, at + 22); if (sl > 0 && sl < 1) slices(c, a, [250 - 360], 15 * (1 - eOut(sl)) * soft);
  },
  /* 名字竖着压在中缝上：黑的一边是白字，白的一边是黑字，中缝推到哪，颜色就翻到哪 */
  name(c, half, t, hit) {
    const z = 122, put = (fill, edge, lw) => { c.font = `${z}px ${BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; [...'新宿大战'].forEach((ch, i) => { const q = t - this.HIT - 2 - i * 4; if (q < 0) return; const y = 88 + i * z * 1.09, k = lerp(2.1, 1, eOut(seg(q, 0, 8))) + (t > this.HIT + 40 ? hit * .05 : 0); c.save(); c.translate(seamX(640, y), y); c.scale(k, k); c.strokeStyle = edge; c.lineWidth = lw; c.strokeText(ch, 0, 0); c.fillStyle = fill; c.fillText(ch, 0, 0); c.restore(); }); };
    put(PAPER, INK, 14); c.save(); c.clip(half); put(INK, PAPER, 17); c.restore();
  }
};

/* ---- 领域对撞：选人和第一回合的 VS 共用这张画。五条悟单独抠成一层，镜头一动就和宿傩拉开前后 ---- */
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');
const CAM = [[1560, -40, -40], [1760, -440, -36], [1400, -56, -18]], MUDRA = [.3276, .1411], KING = [.7593, .1184]; // 镜头 [图宽, 左上角 x, y]：推向五条悟 / 推向宿傩 / 两人都在；五条悟指尖、宿傩在图上的位置（按图宽算）
const camAt = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
/* 哪边亮哪边暗：l、r 是左右两边各自的亮度 0-1，暗的一边沉进墨色。只有黑白，不带颜色。
   两边先在小画布上混好，再放大乘到画面上。box 是要处理的范围 */
const LAMP = [], LAMPS = [MUDRA, KING].map(p => [p, ['#f7f4ec', '#f4f0e4', '#cfcabd'], ['#5a5762', '#3d3a45', '#211f28']]);
function clashLight(c, [w, x, y], l, r, [bx, by, bw, bh]) {
  if (!LAMP[0]) LAMP.push(mkCv(192, 108), mkCv(192, 108));
  LAMPS.forEach(([[u, v], on, off], i) => { const q = LAMP[i][1], X = x + w * u, Y = y + w * v, g = q.createRadialGradient(X, Y, 0, X, Y, w * .55); q.setTransform(192 / bw, 0, 0, 108 / bh, 0, 0); q.translate(-bx, -by); q.globalCompositeOperation = 'source-over'; on.forEach((col, n) => g.addColorStop([.18, .55, 1][n], mix(off[n], col, i ? r : l))); q.fillStyle = g; q.fillRect(bx, by, bw, bh); });
  const [[L, m], [v, q]] = LAMP, g = m.createLinearGradient(x + w * .4, y + w * .3, x + w * .6, y + w * .22); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); m.globalCompositeOperation = 'destination-in'; m.fillStyle = g; m.fillRect(bx, by, bw, bh); q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(L, 0, 0);
  c.globalCompositeOperation = 'multiply'; c.drawImage(v, bx, by, bw, bh);
}
/* 两层图先缩到最大用得到的尺寸，镜头推拉时只要轻微缩放，又快又不闪 */
const FIT = {};
function clashLayer(n) { let v = FIT[n]; if (v && v.rs === RS) return v; const im = IMG[n], k = Math.min(1, CAM[1][0] * RS / IMG.vsBack.width); v = document.createElement('canvas'); v.width = Math.round(im.width * k); v.height = Math.round(im.height * k); const x = v.getContext('2d', { alpha: n !== 'vsBack' }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, v.width, v.height); v.rs = RS; return FIT[n] = v; }
function clashPic(c, cam, l, r, dx = 0, dy = 0) {
  const [w, x, y] = cam, k = w / IMG.vsBack.width; c.save(); c.imageSmoothingEnabled = true; for (const [n, X, Y] of [['vsBack', x, y], ['vsGojo', x + dx, y + dy]]) c.drawImage(clashLayer(n), X, Y, IMG[n].width * k, IMG[n].height * k);
  clashLight(c, cam, l, r, [-60, -60, W + 120, H + 120]); c.restore();
}
/* 从指尖一圈圈荡开的弧 */
function ripple(c, x, y, t, a = 1, n = 5) { const p = new Pen(), b = new Pen(); for (let i = 0; i < n; i++) { const u = (t * .008 + i / n) % 1, r = 60 + u ** 1.3 * 1050, A = i * 2.3 + t * .012 * (i % 2 ? 1 : -1); (i === 1 ? b : p).arc(x, y, r, A, A + TAU * .9, (2 + u * 5) * Math.sin(Math.PI * Math.min(1, u * 1.1 + .05)) * a); } p.cut(c, 1.5); b.tinge(c, 'blue'); }
/* ---- 选人：选了谁，背景就推近到谁，另一个人退出画面。刚进来先看到两个人对峙，再推近；换人时，宿傩是三刀把画面斩开，五条悟是一层层弧从指尖荡开，把画面推出去 ----
   两张近景由 tools/build_stage.py 的 near1、near2 裁好，各分成背景 b 和人物 f 两层，四周比屏幕多 40 像素。
   cam 是裁的时候用的镜头，写法和 CAM 一样；at 是光照和推近的中心：五条悟的指尖、宿傩的胸口；b、f 是两层从中心往外的明暗 */
const CLOSEUP = {
  1: { cam: [2150, -121, -44], at: [583, 259], b: ['#e2ddd1', '#a8a39a', '#514e59', '#211f28'], f: ['#fffdf6', '#fbf8ee', '#d8d3c7', '#8e8a92'] },
  2: { cam: [4500, -2600, -318], at: [817, 230], b: ['#e9e4d8', '#d9d4c8', '#8b8791', '#3d3a45'], f: ['#fffdf6', '#f4f0e4', '#a9a5a8', '#4a4654'] }
}, CLOSEUPS = {};
function nearPic(i) {
  let v = CLOSEUPS[i]; if (v && v.rs === RS) return v; v = CLOSEUPS[i] = { rs: RS }; const N = CLOSEUP[i], X = (N.at[0] + 40) * RS, Y = (N.at[1] + 40) * RS;
  for (const n of ['b', 'f']) { const im = IMG['sel' + i + n], [q, x] = mkCv(Math.round((W + 80) * RS), Math.round((H + 80) * RS)), put = () => x.drawImage(im, 0, 0, q.width, q.height), g = x.createRadialGradient(X, Y, 0, X, Y, 900 * RS); x.imageSmoothingQuality = 'high'; put(); N[n].forEach((col, k) => g.addColorStop([.1, .36, .72, 1][k], col)); x.globalCompositeOperation = 'multiply'; x.fillStyle = g; x.fillRect(0, 0, q.width, q.height); if (n === 'f') { x.globalCompositeOperation = 'destination-in'; put(); } v[n] = q; }
  return v;
}
const Select = {
  who: 0, from: 0, t: 0, q: 0, LEN: 40, CUT: [.3, [-190, 20, 200]], // who 为 0 是两个人都在的全景；CUT 是三刀的角度和离画面中心多远
  open() { this.who = this.t = this.q = 0; },
  tick() { this.t++; this.q++; if (this.who !== Main.me && (this.who || this.t > 14)) { this.turn(Main.me); Sound.pick(this.who); } },
  turn(who) { this.old = snap(Main.c); this.from = this.who; this.who = who; this.q = 0; }, // 屏幕上现在的画面就是要被斩开、推走的那一张
  draw(c) { const { who, from, q, LEN } = this; if (who && from && q < LEN) return who === 2 ? this.sever(c, q) : this.push(c, q); if (!who) this.wide(c, CAM[2]); else if (q >= LEN) this.near(c); else this.zoom(c, q); this.dim(c); },
  dim(c) { foot(c, 360, .72, 'e6'); }, // 下方渐暗，给名字和按钮让位。旧画面里已经有一层，换人时只压在新画面上
  /* 全景，按镜头放大 */
  wide(c, [w, x, y]) { const [w0, x0, y0] = CAM[2], z = w / w0; c.save(); c.translate(x - x0 * z, y - y0 * z); c.scale(z, z); still(c, 'vsPic', v => clashPic(v, CAM[2], 1, 1)); c.restore(); },
  /* 选中的人：弧线和刀光都从人物身后过。z 是推近的倍数，停稳时是 1 */
  near(c, z = 1, at = CLOSEUP[this.who].at) {
    const { who, t } = this, v = nearPic(who), [X, Y] = CLOSEUP[who].at, sx = Math.sin(t * .021), sy = Math.sin(t * .034), px = n => Math.round(n * RS) / RS, put = (im, dx, dy) => c.drawImage(im, px(dx) - 40, px(dy) - 40, im.width / RS, im.height / RS);
    c.save(); if (z !== 1) { c.translate(...at); c.scale(z, z); c.translate(-at[0], -at[1]); } put(v.b, -sx * 3, -sy * 2);
    if (who === 1) ripple(c, X, Y, t, 1, 4); else { const p = new Pen(); for (let n = 0; n < 3; n++) { const T = t + n * 29, e = Math.floor(T / 87) * 3 + n; slit(p, 300 + hash(e) * 800, 60 + hash(e * 3) * 300, (e % 2 ? 1 : -1) * (.25 + hash(e * 7) * .5), 520, 12, T % 87 / 26); } p.cut(c); }
    put(v.f, sx * 5, sy * 4); c.restore();
  },
  /* 从全景推近。快到位时，全景淡出，换成那张清楚的近景 */
  zoom(c, q) {
    const to = CLOSEUP[this.who].cam, k = eOut(q / this.LEN), cam = [CAM[2][0] * (to[0] / CAM[2][0]) ** k], z = cam[0] / to[0], [a, b] = [1, 2].map(i => (to[i] / to[0] - CAM[2][i] / CAM[2][0]) / (1 / to[0] - 1 / CAM[2][0])); // 两个镜头里位置不变的那一点，绕着它放大
    cam.push(...[a, b].map((p, i) => p + (to[i + 1] - p) * z)); const o = seg(z, .97, .992); if (o > 0) this.near(c, z, [a, b]); c.save(); c.globalAlpha = 1 - o; if (o < 1) this.wide(c, cam); c.restore();
  },
  /* 斩：三刀划过，画面先错开一点，停一下，再从刀口上下裂开 */
  sever(c, q) {
    if (q > 2) { this.near(c, lerp(1.2, 1, eOut(seg(q, 8, this.LEN)))); this.dim(c); } const [A, D] = this.CUT, C = Math.cos(A), S = Math.sin(A), e = [-1500, ...D, 1500], P = (u, d) => [W / 2 + C * u - S * d, H / 2 + S * u + C * d], z = 1 + .06 * eOut(seg(q, 1, 6));
    for (let i = 0; i < 4; i++) {
      const go = eIn(seg(q, [9, 12, 12, 9][i], [21, 25, 25, 21][i])), m = (i % 2 ? 1 : -1) * eOut(seg(q, 3, 8)) * (12 + i * 5), y = (i < 2 ? -1 : 1) * (eOut(seg(q, 5, 10)) * [10, 4, 4, 10][i] + go * 700); if (go >= 1) continue;
      c.save(); c.translate(C * m, S * m + y); poly(c, [P(-1600, e[i]), P(1600, e[i]), P(1600, e[i + 1]), P(-1600, e[i + 1])]); c.clip(); c.drawImage(this.old, W / 2 * (1 - z), H / 2 * (1 - z), W * z, H * z); if (q > 2) for (const d of [e[i], e[i + 1]]) { strokePts(c, [P(-1600, d), P(1600, d)], INK, 18); strokePts(c, [P(-1600, d), P(1600, d)], PAPER, 6); } c.restore();
    }
    const p = new Pen(); D.forEach((d, i) => slit(p, ...P(0, d), A, 900, 26, (q - [0, 4, 2][i] + 1) / 17)); p.cut(c, 3);
  },
  /* 无下限：七道弧错开着一起往外顶，外面的画面被推开，里面已经是五条悟 */
  push(c, q) {
    const [X, Y] = CLOSEUP[1].at, u = seg(q, 0, 24), r = 1340 * u ** 1.6, z = 1 + .3 * u * u, k = 1 - u * .45, L = []; c.save(); c.translate(X, Y); c.scale(z, z); c.translate(-X, -Y); c.drawImage(this.old, 0, 0, W, H); c.restore();
    for (let i = 0; i < 7; i++) { const h = hash(i * 2.7 + 5), g = hash(i * 6.1 + 5), a = (i + h * .6) * TAU / 7 + q * .02, o = r * (.24 + g * .2); L.push([X + Math.cos(a) * o, Y + Math.sin(a) * o, r * (.5 + h * .2), a, h, g]); }
    c.save(); c.beginPath(); for (const [x, y, R] of L) { c.moveTo(x + R, y); c.arc(x, y, R, 0, TAU); } c.clip(); this.near(c, lerp(1.24, 1, eOut(q / this.LEN))); this.dim(c); c.restore(); if (u >= 1) return;
    const dark = new Pen(), lit = new Pen(), blue = new Pen(); for (const [x, y, R, a, h, g] of L) { dark.arc(x, y, R * 1.01, a - 1.3 - g * .4, a + 1.2 + h * .5, Math.min(54, r * .13) * (.45 + g * .8) * k, { k: .3 + h * .4 }); lit.arc(x, y, R * .955, a - .9 - h * .5, a + .7 + g * .7, Math.min(15, r * .05) * (.5 + h) * k, { k: .35 + g * .3 }); (h > .6 ? blue : dark).arc(x, y, R * (1.12 + g * .16), a - .5 - g * .3, a + .2 + h * .4, 5 * k + 1.5, { dr: R * .06 }); }
    dark.rays(X, Y, r * 1.05, r * 1.05 + 50 + r * .8, 46, 9 * k, 3 + (q >> 1)); dark.ink(c, 2.4); lit.cut(c, 2.4); blue.tinge(c, 'blue');
  }
};

/* VS 两个字压在一个黑底白边的尖角爆点上，刚砸下来时往外迸几道线 */
function versus(c, x, y, t) { const p = new Pen(); sparks(p, x, y, 420, 18, 11, 3, seg(t, 0, 26), { r0: .3 }).cut(c); hollowShape(c, [star(x, y, 205 * eBack(seg(t, 0, 9)), 11, 21.7)], 3.4); song(c, 'VS', x, y + 2, 88, { align: 'center', a: seg(t, 2, 5) }); }
/* ---- 第一回合的 VS：镜头从选中的一方拉开，名字砸下来，画面裂成两半，露出街道 ---- */
const Versus = {
  CUT: 74, END: 96, SEAM: [[770, -60], [510, 780]],
  on: g => g.phase === 'intro' && g.round === 1 && g.pt < Versus.END, covers: g => Versus.on(g) && g.pt < Versus.CUT,
  pic(c, g, t) {
    const i = Main.me - 1, k = eOut(seg(t, 0, 26)), j = 15 * (1 - seg(t, 26, 40)) * (t >= 26); c.save(); c.translate(rnd(-j, j), rnd(-j, j)); if (k < 1) clashPic(c, camAt(CAM[i], CAM[2], k), i ? k : 1, i ? 1 : k, -34 * i * (1 - k)); else still(c, 'vsPic', x => clashPic(x, CAM[2], 1, 1)); foot(c, 330, .8, 'c8');
    for (const f of g.f) { const s = f.id === '1' ? -1 : 1, C = f.C, at = s < 0 ? 6 : 14, X = W / 2 + s * 350, e = eOut(seg(t, at, at + 9)); if (e <= 0) continue; ink(c, s < 0 ? 'inkA' : 'inkB', X, 566, 800, 200, INK, e, { dir: -s }); ink(c, 'inkA', X, 640, 700, 14, C.color, e, { dir: -s }); song(c, C.epithet, X, 474, 28, { align: 'center', ls: 14, out: INK, lw: 9, a: seg(t, at + 6, at + 14) }); brushText(c, C.name, X, 568, 128, { t, at, step: 3, lw: 15, tilt: .03 }); }
    if (t > 24) versus(c, W / 2, 392, t - 24);
    brushText(c, '第一回合', W / 2, 92, 74, { t, at: 30, step: 3, lw: 12 }); c.restore(); if (t < 9) shutter(c, eIO(seg(t, 0, 9)));
  },
  draw(c, g) {
    const t = g.pt; if (t < this.CUT) return this.pic(c, g, t); const [A, B] = this.SEAM, e = eIn(seg(t, this.CUT + 3, this.END)), slip = eOut(seg(t, this.CUT, this.CUT + 6)) * 16; 
    for (const s of [-1, 1]) { const dx = s * (e * 960 + slip * .3), dy = -s * (slip + e * 60); c.save(); c.translate(dx, dy); c.beginPath(); for (const p of [A, B, [s < 0 ? -60 : W + 60, B[1]], [s < 0 ? -60 : W + 60, A[1]]]) c.lineTo(...p); c.closePath(); c.clip(); still(c, 'vsAll', x => this.pic(x, g, this.CUT)); strokePts(c, [A, B], INK, 14); strokePts(c, [A, B], PAPER, 5); c.restore(); }
    slit(new Pen(), W / 2, H / 2, Math.atan2(B[1] - A[1], B[0] - A[0]), 700, 24, (t - this.CUT + 1) / 18).cut(c, 3);
  }
};

/* ---- 结算：先败北，再胜利 ---- */
const Ending = {
  LOSE: 460, shk: 0,
  start(r) { this.r = r; this.t = this.shk = 0; this.phase = 'lose'; this.L = { f: r.lose, C: r.lose.C, txt: r.lose.C.lose }; this.V = { f: r.win, C: r.win.C, txt: r.win.C.win }; },
  skip() { if (this.phase === 'lose' && this.t > 40) { this.t = Math.max(this.t, this.LOSE - 26); return true; } return false; },
  tick() {
    this.t++; if (this.shk > 0) this.shk = Math.max(0, this.shk * .91 - .2); const t = this.t;
    if (this.phase === 'lose') { const at = this.L.f.id === '1' ? [54, 176] : [18, 150]; if (at.includes(t)) this.shk = 24; if (t >= this.LOSE) { this.phase = 'win'; this.t = 0; this.shk = 24; } }
    else { if (t === 34 || t === 48) this.shk = 24; if (t === 150) Main.endMenu(); }
    Sound.ending(this.phase, this.t, (this.phase === 'lose' ? this.L : this.V).f.id);
  },
  BUB: { win1: [[.69, .07, .245, .2]], win2: [[.105, .09, .225, .22], [.755, .075, .2, .15]] },
  bubble(c, r, b, s) { // 台词竖排进原图的空白对话框；空格处换一列，从右往左读
    if (!s) return; const cols = s.split(' '), [x, y, w, h] = b, n = Math.max(...cols.map(q => [...q].length)), z = Math.min(r.h * h / (n * 1.1), r.w * w * .74 / (cols.length * 1.12)); cols.forEach((q, i) => song(c, q, r.x + r.w * (x + w / 2) + ((cols.length - 1) / 2 - i) * z * 1.14, r.y + r.h * (y + h / 2) - n * z * .53, z, { vert: 1, ls: z * .06, col: INK }));
  },
  rows(s) { const a = [...s]; if (a.length <= 8) return [s]; const m = Math.max(...a.map((ch, i) => '，？…！'.includes(ch) && i < a.length - 1 ? i + 1 : 0)) || Math.ceil(a.length / 2); return [a.slice(0, m).join(''), a.slice(m).join('')]; },
  draw(c) { const sh = this.shk; c.save(); c.translate(rnd(-sh, sh), rnd(-sh, sh)); this.phase === 'win' ? this.win(c) : this.L.f.id === '1' ? this.sever(c) : this.fade(c); c.restore(); if (this.phase === 'lose') { const e = eIO(seg(this.t, this.LOSE - 14, this.LOSE)); if (e > 0) shutter(c, 1 - e); else if (this.t > 40) song(c, Pad.on ? '点一下跳过' : 'J 跳过', W - 30, H - 26, Pad.on ? 24 : 15, { align: 'right', a: .55 }); } else if (this.t < 10) shutter(c, eIO(seg(this.t, 0, 10))); }, // 黑幕合拢，再拉开
  verdict(c, x, y, t, C) { splat(c, x, y, 300 * eOut(seg(t, 2, 14)), INK, .8, .85); brushText(c, '败', x, y, 250, { t, from: 3, lw: 26 }); song(c, C.name, x, y + 166, 32, { align: 'center', ls: 8, a: seg(t, 16, 28), out: INK, lw: 12 }); },
  /* 腰斩：一道横线划过，画面沿腰部上下错开 */
  sever(c) {
    const t = this.t, { C, txt } = this.L, q = t - 54, Y = 432, off = q < 0 ? 0 : 10 + eOut(seg(q, 0, 30)) * 86 + q * .12, open = q < 0 ? 0 : 5 + eOut(seg(q, 0, 40)) * 20, z = 1 + t * .0002; wash(c, INK);
    if (t < 22) { new Pen().line(W + 80, Y, W + 80 - (W + 160) * eOut(seg(t, 6, 18)), Y, 7, .12).draw(c, PAPER); return; }
    for (const up of [1, 0]) { c.save(); c.translate(up ? -off : off, up ? -open : open); c.beginPath(); c.rect(-200, up ? -200 : Y, W + 400, up ? Y + 200 : H); c.clip(); c.fillStyle = INK; c.fillRect(-200, -200, W + 400, H + 400); shot(c, duo('lose1', INK, '#d3cec0'), .47, .6, W / 2, Y, 1500 * z); c.restore(); }
    if (q >= 0) { c.fillStyle = INK; c.fillRect(-60, Y - open, W + 120, open * 2); c.fillStyle = PAPER; c.fillRect(-60, Y - open - 2, W + 120, 3); c.fillRect(-60, Y + open - 1, W + 120, 3); if (q < 26) slit(new Pen(), W / 2, Y, 0, 1000, 26, (q + 3) / 29).cut(c, 3); for (let i = 0; i < 26; i++) { const h = hash(i * 1.9), L = Math.max(0, q - h * 90) * (.25 + hash(i) * .9); if (L > 0) { c.fillStyle = INK; const x = hash(i * 4.4) * W, w = 3 + hash(i * 2.2) * 9; poly(c, [[x - w, Y + open - 2], [x + w, Y + open - 2], [x + w * .3, Y + open + L], [x - w * .3, Y + open + L]]); c.fill(); c.beginPath(); c.arc(x, Y + open + L, w * .55, 0, TAU); c.fill(); } } } else { c.fillStyle = PAPER; c.fillRect(-60, Y - 1, W + 120, 2); }
    vignette(c, .72, 340); motes(c, 50, 4, t, { cols: [PAPER, '#a5a29b', INK], vy: 1.1, s: [2, 6] }); if (q > 60) this.verdict(c, 168, 170, q - 60, C);
    if (q > 104) { const k = eOut(seg(q, 104, 118)); ink(c, 'inkA', 560, 620, 1240, 170, INK, k); const n = Math.floor((q - 116) / 5); if (n > 0) brushText(c, [...txt.line].slice(0, n).join(''), 60, 620, 66, { align: 'left', edge: 0, tilt: .02, gap: .94 }); }
  },
  /* 沉默地消散：没有台词，只有旁白 */
  fade(c) {
    const t = this.t, { C, txt } = this.L; wash(c, INK); const cell = (pts, u, v, w, at) => { const k = eOut(seg(t, at, at + 16)); if (k <= 0) return; c.save(); c.translate(0, (1 - k) * 60); c.globalAlpha = k; const [x, y] = [(pts[0][0] + pts[2][0]) / 2, (pts[0][1] + pts[2][1]) / 2]; panel(c, pts, () => { shot(c, duo('lose2', INK, PAPER), u, v, x, y, w * (1 + (t - at) * .00016)); }, { gut: 10, lw: 4 }); c.restore(); };
    cell([[44, 40], [520, 40], [480, 680], [44, 680]], .505, .245, 1340, 16); cell([[552, 40], [1236, 40], [1236, 470], [522, 470]], .475, .775, 1370, 34); motes(c, 150, 5, t, { cols: [INK, '#8b8794', PAPER], vy: -1.1 - t * .002, vx: .7, s: [2, 11] }); vignette(c, .6, 360); if (t > 92) this.verdict(c, 1010, 190, t - 92, C);
    txt.narr.forEach((s, i) => narr(c, s, 540 + i * 70, 548 + i * 86, 36, { t: t - 150 - i * 84, rate: 6 }));
  },
  win(c) {
    const t = this.t, { C, f, txt } = this.V, one = f.id === '1', k = eOut(seg(t, 0, 12)), bg = one ? PAPER : INK, fg = one ? INK : PAPER, p = new Pen(), b = new Pen(); wash(c, bg); stream(p, 430, 340, 420, 1300, 90, 7, t, 6, { v: .02 }); // 五条悟白底黑线、一圈圈弧；宿傩黑底白线、一刀刀直线
    if (one) for (let i = 0; i < 5; i++) { const a = i * 1.9 + t * .006 * (i % 2 ? 1 : -1); (i === 2 ? b : p).arc(430, 340, 560 + i * 96, a, a + TAU * .9, 6 - i * .7); } else for (let i = 0; i < 4; i++) { const T = t + i * 21, n = Math.floor(T / 84) * 4 + i; slit(p, 1000 + (hash(n * 3) - .5) * 460, 330 + (hash(n * 5) - .5) * 520, (n % 2 ? 1 : -1) * (.2 + hash(n) * .7), 520, 9, T % 84 / 30); } p.draw(c, fg); b.draw(c, TINGE.blue);
    const s = lerp(1.7, 1, k), pts = [[150, 26], [780, -14], [712, 700], [82, 672]].map(([x, y]) => [430 + (x - 430) * s, 350 + (y - 350) * s]); panel(c, pts, () => { const r = cover(c, duo('win' + f.id, INK, PAPER), 430 - 356 * s, 350 - 366 * s, 716 * s, 722 * s, .5, one ? .40 : .42, 1 + Math.min(t, 500) * .0002); this.BUB['win' + f.id].forEach((b, i) => t > 26 + (one ? 0 : (1 - i) * 26) && this.bubble(c, r, b, txt.bubbles[i])); }, { gut: 14, lw: 6 });
    brushText(c, '胜', 1010, 212, 330, { t, at: 32, col: fg, edge: bg, lw: 30, from: 3.4, rot: -.05 }); song(c, `${C.epithet}　${C.name}`, 1010, 406, 28, { align: 'center', ls: 8, a: seg(t, 48, 58), col: fg, out: bg, lw: 9 }); let n = 0; this.rows(txt.line).forEach((row, i, R) => { const z = Math.min(76, 480 / [...row].length); brushText(c, row, 1010, 496 + (i - (R.length - 1) / 2) * 84 + 20, z, { t, at: 62 + n * 4, step: 4, lw: 11, tilt: .03, col: fg, edge: bg }); n += [...row].length; });
  }
};

'use strict';
/* 战斗画面：人物先画在低分辨率的透明画布上，再放大 3 倍叠到街道上；招式和火花是高清线条，直接画在人物前后。 */
const [LO, LC] = mkCv(LW, LH); let CX = 0; // CX：镜头左缘（游戏像素）
const gridT = c => c.setTransform(1, 0, 0, 1, OV, OV); // 游戏像素坐标
const RIM = '#f7f5f4'; // 人物外圈的白边，深色衣服不会融进黑楼里
function blitDoll(c, cv, X, Y, dir, dx = 0, dy = 0) { X = Math.round(X) - CX + dx; Y = Math.round(Y) + dy; if (dir > 0) c.drawImage(cv, X - 115, Y - 150); else { c.save(); c.translate(X + 115, Y - 150); c.scale(-1, 1); c.drawImage(cv, 0, 0); c.restore(); } }
/* 黑闪的一瞬间，还有被茈吞进去的时候，人只剩一圈白边 */
const outlined = (g, f) => flashing(g) || g.ents.some(e => e.k === 'hollow' && e.b && Math.hypot(f.x - e.x, f.y - 140 - e.y) < hollowR(e) && hollowGone(e) < .5);
/* 第二形态的残影：越旧横着抽掉的行越多，剩下的颜色不变淡 */
const SLICE = [3, 2, 1].map(k => { const [v, x] = mkCv(230, 200); for (let y = 0; y < 200; y++) if (k === 3 ? y % 4 === 0 : k === 2 ? y % 2 === 0 : y % 4 !== 1) x.fillRect(0, y, 230, 1); return v; });
function thin(q) { const k = Math.min(4, Math.ceil(q.t / q.max * 4)); while (q.k > k) { q.k--; const c = q.cv[1]; c.globalCompositeOperation = 'destination-out'; c.drawImage(SLICE[3 - q.k], 0, 0); } }
function drawFighter(c, g, f) {
  const d = f.doll, sh = quake(f, g), bend = dentAt(f), hot = g.impact, k = 1 + f.y / 900, X = Math.round(d.X) - CX, w = Math.round((f.id === '2' ? 30 : 24) * k * (f.form === 'b' && f.id === '2' ? 1.25 : 1)); if (outlined(g, f)) return blitDoll(c, d.render(INK, PAPER), d.X, d.Y, f.dir, sh);
  c.fillStyle = 'rgba(11,10,16,.55)'; c.fillRect(X - w, 203, w * 2, 3); c.fillRect(X - w + 4, 202, w * 2 - 8, 5); c.fillRect(X - w + 12, 201, w * 2 - 24, 7);
  for (const q of f.ghosts) { if (q.k) thin(q); else c.globalAlpha = Math.ceil(q.t / q.max * 4) / 4; blitDoll(c, q.cv[0], q.X, q.Y, q.dir); } c.globalAlpha = 1;
  const arm = f.state === 'move' && f.move.armor && f.armor > 0 && f.mf <= f.move.armor[1]; const cv = hot && hot.vic === f && hot.t < 6 ? /ink|blue/.test(hot.tone) ? d.render(INK, PAPER) : d.render(PAPER, INK) : f.flash > 0 ? d.render(INK, RIM) : d.render(0, arm && g.t & 2 ? INK : RIM); Math.abs(bend) > .5 ? blitBent(c, cv, d.X, d.Y, f.dir, sh, f.dent, bend) : blitDoll(c, cv, d.X, d.Y, f.dir, sh); // 打中的头两帧涂成剪影；重击时垫在身后的炸点是什么颜色，剪影就反过来
}
/* 出手的人在前。part 为 0 时两个人画在一起；有炸点或拳风要夹在中间时分两次画：1 只画后面的人，2 只画前面的人 */
function drawWorld(g, part = 0) {
  const c = LC, [a, b] = g.f, top = a.state === 'move' && !a.hurtable ? a : b; c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.globalAlpha = 1; c.clearRect(0, 0, LW, LH); CX = Math.round((g.cam - W / 2) / PX); gridT(c); if (part < 2) drawFighter(c, g, top.foe); if (part !== 1) drawFighter(c, g, top);
}
/* 高清线条，坐标是世界坐标。front 为 0 时画人物后面的，为 1 时画前面的 */
function drawLines(c, g, front) {
  const b = flashing(g) && g.bf; c.save(); c.translate(-CX * PX, 0); // 黑闪那一瞬间只留人的轮廓、闪电和场上的招式
  if (!front) { b ? drawFlashBack(c, b) : drawFx(c, g, 0); if (!b) for (const f of g.f) drawCast(c, f, 0); for (const e of g.ents) ENT[e.k].back?.(e, c, g); }
  else { if (!b) for (const f of g.f) drawCast(c, f, 1); for (const e of g.ents) ENT[e.k].draw?.(e, c, g); if (b) drawFlashFront(c, b); else drawFx(c, g, 1); } c.restore();
}
/* 两次逻辑之间的画面：各样东西先挪到中间的位置，画完再放回去。一帧里跳出老远的（瞬移）不补 */
function tween(g, k, draw) {
  const L = [], put = (o, key) => { const v = o[key], u = o['_' + key]; if (u === undefined || u === v || Math.abs(v - u) > 90) return; L.push([o, key, v]); o[key] = lerp(u, v, k); };
  if (k < 1 && !g.cut && !g.clash && g.f) { put(g, 'cam'); put(g, 'zoom'); for (const q of 'xyzr') put(g.view, q); for (const f of g.f) { put(f, 'x'); put(f, 'y'); put(f.doll, 'X'); put(f.doll, 'Y'); } for (const M of [g.ents, g.fx]) for (const e of M) { put(e, 'x'); put(e, 'y'); } }
  draw(); for (const [o, key, v] of L) o[key] = v;
}

/* ---- 血条、招名、回合字：画在高清漫画层 ---- */
/* 头像卡：原画裁出来的脸，整张画好存在 assets/img/hud.webp（tools/build_hud.py）。上排彩色，下排黑白，挨打时闪一下黑白，倒下以后就停在黑白 */
const CARD = { w: 180, h: 150, col: ['1a', '1b', '2a', '2b'] }, CARDS = {};
const fitted = (id, w, h, draw) => { let v = CARDS[id]; if (!v || v.rs !== RS) { let x; [v, x] = mkCv(Math.round(w * RS), Math.round(h * RS)); x.scale(v.width / w, v.height / h); x.imageSmoothingQuality = 'high'; draw(x); v.rs = RS; CARDS[id] = v; } return v; }; // 按屏幕上的实际大小印好，每帧直接贴
const card = (key, mono) => fitted(key + mono, CARD.w, CARD.h, x => { const im = IMG.hud, w = im.width / 4, h = im.height / 2; x.drawImage(im, CARD.col.indexOf(key) * w, mono * h, w, h, 0, 0, CARD.w, CARD.h); });
const GOLD_ = '#ffd76a', NUM = ['一', '二', '三', '四', '五'];
/* 斜条：左右两边镜像，倾斜的角度和头像框一致 */
const LEAN = .185;
function bar(c, x, y, w, h, k, col) { if (k <= 0) return; const s = h * LEAN; c.fillStyle = col; poly(c, [[x + s, y], [x + s + w * k, y], [x + w * k, y + h], [x, y + h]]); c.fill(); }
const HP = [166, 26, 380, 25], ST = [160, 58, 214, 6], EN = [156, 71, 88, 12, 95]; // 血条、体力、能量格：[x, y, 宽, 高]，能量格最后一个数是间隔
/* 不会动的底子：一笔扫过去的墨、几条槽、纸色的细框 */
const hudBase = () => fitted('base', 600, 150, c => {
  ink(c, 'inkA', 344, 62, 560, 128, INK, 1, { a: .94 }); for (const [x, y, w, h, , n = 1, d = 0] of [[...HP, 0], [...ST, 0], [EN[0], EN[1], EN[2], EN[3], 0, 3, EN[4]]]) for (let i = 0; i < n; i++) { const X = x + i * d, e = h > 20 ? 4 : 2.5; bar(c, X - e - .4, y - e, w + e * 2 + .8, h + e * 2, 1, INK); if (h > 20) { bar(c, X - 2.3, y - 2, w + 4.6, h + 4, 1, PAPER); bar(c, X - .8, y - .6, w + 1.6, h + 1.2, 1, INK); } bar(c, X, y, w, h, 1, '#262230'); }
  const [x, y, w, h] = HP; c.save(); poly(c, [[x + h * LEAN, y], [x + h * LEAN + w, y], [x + w, y + h], [x, y + h]]); c.clip(); c.strokeStyle = '#3a3547'; c.lineWidth = 1.2; c.beginPath(); for (let i = -4; i < 80; i++) { c.moveTo(x + i * 6, y + h); c.lineTo(x + i * 6 + 22, y); } c.stroke(); c.restore(); // 血掉光的地方露出排线
});
function drawHud(c, g) {
  if (g.phase === 'intro' && g.pt < 96) return Versus.on(g) ? Versus.draw(c, g) : drawIntro(c, g);
  const top = c.createLinearGradient(0, 0, 0, 130); top.addColorStop(0, 'rgba(11,10,16,.78)'); top.addColorStop(1, 'rgba(11,10,16,0)'); c.fillStyle = top; c.fillRect(0, 0, W, 130);
  for (const f of g.f) {
    const R = f.side, C = f.C, key = f.id + f.form, aw = f.form === 'b', full = f.energy >= MAXE, on = g.t % 24 < 14, al = R ? 'right' : 'left', X = v => R ? W - v : v, ouch = f.flash > 0 || (f.hurtable && f.stop > 0), j = ouch ? (g.t & 1 ? 5 : -5) : 0;
    c.save(); c.translate(j, 0); c.save(); if (R) { c.translate(W, 0); c.scale(-1, 1); }
    if (f.face !== key) { f.swap = f.face ? g.t : -99; f.face = key; } const pop = 1 - seg(g.t - f.swap, 0, 16), hurt = ouch || f.dead || pop > .5, low = f.hp > 0 && f.hp < CFG.hp * .25 && g.t % 30 < 15; c.drawImage(hudBase(), 0, 0, 600, 150);
    { const [x, y, w, h] = HP, k = f.hp / CFG.hp, X = x + w * k; bar(c, x, y, w, h, f.lag / CFG.hp, PAPER); bar(c, x, y, w, h, k, low ? C.light : C.color); bar(c, x, y + h * .62, w, h * .38, k, low ? C.color : C.dark + '88'); bar(c, x + h * LEAN * .72, y + 2, w - 3, 4, k, C.light); c.fillStyle = INK; for (const q of [.25, .5, .75]) bar(c, x + w * q - 1, y, 2, h, 1, INK); if (k > .01) bar(c, X - 4, y, 4, h, 1, '#fff'); }
    bar(c, ...ST, f.st / 100, f.st < 30 ? '#ff9427' : '#cfc9d8');
    for (let i = 0; i < 3; i++) { const k = clamp(f.energy / 100 - i, 0, 1), [x, y, w, h, d] = EN, col = k < 1 ? '#8d7440' : full && on ? '#fff' : GOLD_; bar(c, x + i * d, y, w, h, k, col); if (k >= 1) bar(c, x + i * d + 1, y + 1.5, w - 2, 3, 1, '#fff3c4'); }
    for (let i = 0; i < CFG.roundsToWin; i++) { const x = 532 - i * 27; c.fillStyle = PAPER; poly(c, [[x, 58], [x + 13, 71], [x, 84], [x - 13, 71]]); c.fill(); c.fillStyle = INK; poly(c, [[x, 60.5], [x + 10.5, 71], [x, 81.5], [x - 10.5, 71]]); c.fill(); if (i < f.wins) { c.fillStyle = C.color; poly(c, [[x, 64], [x + 7, 71], [x, 78], [x - 7, 71]]); c.fill(); } }
    c.save(); const z = 1 + pop * .22 + (ouch ? .05 : 0); c.translate(93, 84); c.scale(z, z); c.translate(-93, -84); if (f.dead) c.globalAlpha = .9; c.drawImage(card(key, +hurt), 0, 0, CARD.w, CARD.h); c.restore(); c.restore();
    c.font = `38px ${BRUSH}`; const nw = [...C.name].length * 38; brushText(c, C.name, X(162), 113, 38, { align: al, lw: 8, tilt: 0 }); song(c, C.epithet, X(176 + nw), 115, 18, { align: al, out: INK });
    if (full && (f.ctrl === 'p2' || (f.ctrl === 'p1' && !Pad.on))) { const [J, I] = f.ctrl === 'p2' ? ['1+2', '5'] : ['J+K', 'I']; song(c, aw ? `${I} 领域展开` : `${I} 奥义　${J} 变身`, X(162), 152, 22, { align: al, out: INK, lw: 7, col: on ? GOLD_ : '#fff' }); }
    if (g.deny?.f === f) song(c, g.deny.s, X(162), 152, 20, { align: al, out: INK, lw: 7, a: seg(g.deny.t, 0, 12), col: '#ff9f8a' });
    if (f.show.t > 0 && f.show.n > 1 && !g.pops.some(q => q.s === '黑闪' && X(q.X) < 270)) { // 黑闪两个大字落在这一边时先让开
      const u = f.show, a = seg(u.t, 0, 14), z = 104 + 30 * seg(u.t, 72, 80), n = String(u.n), w = n.length * z * .56, Y = Pad.on ? 206 : 262; c.globalAlpha = a; c.font = `${z}px ${BRUSH}`; c.textAlign = al; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 13; c.strokeText(n, X(44), Y); c.fillStyle = PAPER; c.fillText(n, X(44), Y); song(c, '连击', X(62 + w), Y - 6, 24, { align: al, out: INK, lw: 7 }); song(c, `伤害 ${u.dmg}`, X(62 + w), Y + 24, 18, { align: al, out: INK, lw: 6, col: '#d9d3c4' }); }
    c.restore();
  }
  ink(c, 'inkA', W / 2, 46, 190, 96, INK, 1); const low = g.mode !== 'train' && g.time < 600; song(c, g.mode === 'train' ? '练习' : Math.max(0, Math.ceil(g.time / 60)), W / 2, 45, g.mode === 'train' ? 30 : 52, { align: 'center', col: low && g.t % 30 < 15 ? '#ff5238' : PAPER });
  if (!Pad.on && g.phase === 'fight' && g.f[0].ctrl === 'p1' && (g.round === 1 && g.pt < 540 || g.f[0].fresh > 0 || g.mode === 'train')) { c.fillStyle = 'rgba(11,10,16,.78)'; c.fillRect(0, H - 40, W, 40); const tip = g.f[0].F.tip; song(c, tip ? tip + '　U 招式　W+I 必杀　I 领域（满能量）' : 'A/D 移动　S 防御　J 攻击　K 跳　L 冲刺　U 招式　W+I 必杀　I 奥义（满能量）　J+K 变身（满能量）　Esc 暂停', W / 2, H - 20, 17, { align: 'center', ls: 1 }); }
}
/* 第二回合起的开场：两道笔触从两侧刷进来，名字各占一边，中间留给 VS */
function drawIntro(c, g) {
  const t = g.pt, k = eOut(seg(t, 2, 14)), z = eIn(seg(t, 80, 96)); wash(c, INK, .5 * k * (1 - z));
  for (const f of g.f) { const R = f.side, C = f.C, s = R ? 1 : -1, y = R ? 420 : 300, x = W / 2 + s * (360 + z * 900 + (1 - k) * 700); ink(c, R ? 'inkB' : 'inkA', x, y, 860, 190, INK, 1, { dir: R ? -1 : 1 }); ink(c, 'inkA', x + s * 40, y + 66, 760, 14, C.color, 1, { dir: R ? -1 : 1 }); brushText(c, C.name, x + s * 40, y + 6, 116, { lw: 14, tilt: .03 }); song(c, C.epithet, x + s * 40, y - 82, 28, { align: 'center', ls: 14, out: INK, lw: 9 }); }
  c.save(); c.globalAlpha = 1 - z; brushText(c, `第${NUM[g.round - 1] || g.round}回合`, W / 2, 118, 78, { t, at: 6, step: 3, lw: 12 }); if (t > 14) versus(c, W / 2, 360, t - 14); c.restore();
}
/* 招名竖着弹在出招者身后，破防弹在命中处。left 到 right 是看得见的一段，「看动作」里比较窄 */
function drawPops(c, g, left = 0, right = W) {
  for (const q of g.pops) {
    const t = q.t, out = seg(t, q.max - 10, q.max), k = eOut(seg(t, 0, 7)); c.save(); c.globalAlpha = 1 - out;
    if (!q.f) { const X = clamp(q.x - g.cam + W / 2, 130, W - 130), Y = Math.max(210, q.y - 40); splat(c, X, Y, q.size * 1.5 * k, INK, q.rot * 9, .9); brushText(c, q.s, X, Y, q.size, { t, step: 2, rot: q.rot, gap: .92 }); c.restore(); continue; }
    if (q.s === '黑闪') { const X = clamp(q.x - g.cam + W / 2 + q.dir * 236, left + 90, right - 90) + q.dir * out * 24; q.X = X; brushText(c, q.s, X, 300, 128, { t, step: 3, vert: 1, lw: 22, tilt: .03 }); c.restore(); continue; } // 大字压在拳头后上方，不挡闪电
    const s = [...q.s].filter(ch => ch !== '·'), z = q.big ? 58 : 46, L = s.length * z, X = clamp(q.x - g.cam + W / 2 + q.dir * (150 - 26 * k), left + 56, right - 56) + q.dir * out * 20, Y = clamp(GY + q.y - 175, 170 + L / 2, 560 - L / 2);
    ink(c, 'inkA', X, Y, L + z * 1.9, z * 2.1, INK, k, { rot: Math.PI / 2 }); brushText(c, s.join(''), X, Y, z, { t, step: 1.6, vert: 1, lw: z * .16, from: 1.8, tilt: .03 }); c.restore();
  }
}
/* 领域对拼：两边各是自己的领域，中缝就是进度条，两股力量在缝上撞出一道电 */
const FIELD = {
  1: (c, x, t) => { // 无量空处
    sky(c, 'still', x, 330, 4.2); spell(c, 'void', x, 330, 1560, 1, .5, .5); gust(new Brush(), x, 330, 300, 1050, 30, 20, t, 6, -.022, { bend: .5 }).paint(c, 'void', 1); twinkle(c, 20, t * 2, ['#cfe4ff', '#8fb4ff', '#e2b8ff'], 720); glare(c, film(c, 'k1voidF', .509, .5, x, 356, 1330), SIX.k1void, t, 1.14);
  },
  2: (c, x, t, see) => { // 伏魔御厨子
    // 人物背后的大火只放露得出来的两团
    sky(c, 'storm', x, 330, 4.3); const n = t / 13 | 0, s = x > 640 ? 1 : -1; for (const [d, z, q] of [[330, 3.5, 0], [90, 2.9, 7]]) flowLoop(c, 'flame', t / 2.4 + q, x + s * d, H + 40, z * (q % 2 ? -1 : 1), z * 1.12, 'hell'); shot(c, 't2F', .5, .348, x, 250, 960); for (let i = 0; i < 3; i++) { const m = n - i, h = hash(m * 3.3), y = hash(m * 5.7); gash(c, x + (h - .5) * 620, 90 + y * 500, (m % 2 ? 1 : -1) * (.25 + hash(m) * .7), 620, 30 + h * 26, (t - m * 13) / 40, m % 40); }
    blazeRow(c, t + 40, 1, 'fire', 7, 1.08, H + 46, see); motes(c, 60, 6, t, { cols: ['#ff7a3c', '#ffd0a0', '#ee2f2a'], vy: -3.2, s: [3, 9] });
  }
};
/* 沿两张画的交界处落笔。紫色碎锋咬住分界，电弧从折点向两边甩出去。 */
function clashInk(c, seam, t, hot) {
  const n = t >> 2, edge = new Pen(), core = new Pen(), S = SKIN.vio;
  for (let i = 0; i < seam.length - 1; i++) {
    const [x, y] = seam[i], [X, Y] = seam[i + 1], h = hash(i * 5.7 + n);
    const side = i % 2 ? -1 : 1, w = 9 + 18 * h + 8 * hot;
    const end = seam[Math.min(i + 3, seam.length - 1)];
    edge.path([[x, y], [X + w * side * .45, Y], end], w, .32);
    core.line(x, y, X - side * w * .84, Y + 37 * h, w * .37, .24);
    if (h > .64) core.line(x + side * w, y, X + side * w * 1.4, Y + 53, 3, .27);
  }
  edge.draw(c, S[2], S[0], 2.5);
  strokePts(c, seam, S[3], 8); core.draw(c, S[4]); strokePts(c, seam, S[4], 2);
  for (let i = 0; i < 8; i++) {
    const u = t + i * 3.7, seed = i * 5.1 + Math.floor(u / 12);
    const [x, y] = seam[1 + Math.floor(hash(seed) * (seam.length - 2))];
    const l = (i % 2 ? 1 : -1) * (75 + hash(seed + 6) * 112 + hot * 84);
    zap(c, x, y, x + l, y + (hash(seed + 9) - .5) * 280, u % 12, seed, 'vio', .82);
  }
}
function drawClash(c, g, q) {
  const t = q.t, inn = eOut(seg(t, 0, 16)), on = t > CLASH.ready && !q.win, v = q.v || 0, X = 640 + q.p * 520 + (on ? Math.sin(t * .9) * 6 : 0), hot = Math.min(1, Math.abs(v) * 14 + (q.win ? .5 : 0)), S = zigzag(X + 62, -70, X - 62, H + 70, 34 + hot * 60, q.seed + (t >> 2), 5), sh = g.shk * .7; c.save(); c.translate(rnd(-sh, sh), rnd(-sh, sh)); wash(c, INK);
  g.f.forEach((f, i) => {
    const s = i ? 1 : -1, far = i ? W + 90 : -90, e = f.id === '1' ? 'blue' : 'red'; c.save(); c.translate(s * (1 - inn) * 760, 0); poly(c, [[far, -70], ...S, [far, H + 70]]); c.clip(); FIELD[f.id](c, 640 + s * 332 + (X - 640) * .3, t, i ? { lo: X - 130 - hot * 60 } : { hi: X + 130 + hot * 60 });
    for (let j = 0; j < 4; j++) { const h = hash(j * 3.1 + i * 7), y = (j + .5) * H / 4 + (h - .5) * 50, k = 1.08 + h * .55 + hot * .5; flowLoop(c, 'flame', t / 1.7 + j * 4 + i * 6, X + 62 - 124 * (y + 70) / (H + 140) - s * (32 + hot * 52), y, 1.7 * (j % 2 ? 1 : -1), k, e, { rot: s * Math.PI / 2 }); } // 撞回来的浪
    brushText(c, f.F.moves.i.name, W / 2 + s * 350, 612, 100, { t, at: 22, step: 4, lw: 18, halo: f.C.color }); c.restore();
  });
  if (inn > .9) clashInk(c, S, t, hot);
  if (t < CLASH.ready + 20) brushText(c, '领域对拼', W / 2, 118, 150, { t, at: 10, step: 6, lw: 22, halo: '#a53bff' });
  if (on) { const u = (t - CLASH.ready) / CLASH.mash, me = g.f.filter(f => f.ctrl === 'p1' || f.ctrl === 'p2'); if (me.length) { const z = 1 + (t % 8 < 4 ? .06 : 0); c.save(); c.translate(W / 2, 118); c.scale(z, z); ink(c, 'inkA', 0, 0, me.length > 1 ? 800 : 560, 130, INK); song(c, me.length > 1 ? '1P 连按 J　2P 连按 1' : `连按 ${Pad.name('atk')}`, 0, -2, 46, { align: 'center', ls: 6, col: GOLD_ }); c.restore(); } c.fillStyle = INK; c.fillRect(390, 682, 500, 14); c.strokeStyle = PAPER; c.lineWidth = 2; c.strokeRect(390, 682, 500, 14); c.fillStyle = PAPER; c.fillRect(394 + 246 * u, 686, 492 * (1 - u), 6); } c.restore();
}
/* 开战、击破、时间到：写在街道和人物之间，大字不挡人 */
function drawBanner(c, g) {
  if (!g.banner && g.phase !== 'ko') return; c.save(); c.setTransform(RS, 0, 0, RS, 0, 0);
  if (g.banner) { const t = g.banner.t, o = seg(t, 38, 50); c.save(); c.globalAlpha = 1 - o; ink(c, 'inkA', W / 2, 330, 760, 270, INK, eOut(seg(t, 0, 7))); brushText(c, g.banner.s, W / 2, 330, 220, { t, step: 4 }); c.restore(); }
  if (g.phase === 'ko') { const t = g.pt; if (g.timeup) { ink(c, 'inkA', W / 2, 330, 720, 220, INK, 1); brushText(c, '时间到', W / 2, 330, 170, {}); } else if (t > 4 && t < 116) { c.save(); c.globalAlpha = 1 - seg(t, 100, 116); ink(c, 'inkB', W / 2, 330, 860, 290, INK, eOut(seg(t, 4, 12))); brushText(c, '击破', W / 2, 330, 240, { t: t - 5, step: 7 }); c.restore(); } }
  c.restore();
}
/* 完整的一帧场面：街道、压暗、线条、像素人物、线条。x、y 是镜头抖动，z 是推近 */
function drawScene(c, g, x = 0, y = 0, z = 1) {
  const v = g.view, mid = !flashing(g) && (g.hits.length || g.f.some(f => f.trail.length)), put = () => { c.imageSmoothingEnabled = false; c.drawImage(LO, -OV * PX, -OV * PX, LW * PX, LH * PX); c.imageSmoothingEnabled = true; }; x += v.x; y += v.y; drawWorld(g, mid ? 1 : 0); c.save(); if (z !== 1 || x || y) { c.translate(W / 2 + x, 560 + y); c.scale(z, z); c.translate(-W / 2, -560); }
  if (v.z) { const X = clamp(v.wx - g.cam + W / 2, 160, W - 160), Y = clamp(v.wy, 200, 560); c.translate(X, Y); c.rotate(v.r); c.scale(1 + v.z, 1 + v.z); c.translate(-X, -Y); } drawStreet(c, g); const dark = a => { if (a < .01) return; c.save(); c.globalAlpha = a; c.fillStyle = INK; c.fillRect(-60, -60, W + 120, H + 120); c.restore(); };
  if (g.dim > .01) dark(g.dim); // 茈蓄力时压暗背景
  if (!flashing(g)) dark(g.phase === 'ko' && g.freeze > 0 && g.koCard ? .86 : gloom(g)); // 重击和击破的那一下，街道沉下去
  drawBanner(c, g); drawLines(c, g, 0); const at = draw => { c.save(); c.translate(-CX * PX, 0); draw(); c.restore(); }; if (mid) at(() => { drawBlows(c, g, 1); for (const f of g.f) drawTrail(c, f); }); put(); if (mid) { at(() => drawBlows(c, g, 0)); drawWorld(g, 2); put(); } drawLines(c, g, 1); drawFocus(c, g); c.restore();
}
function renderFight(c, g) {
  if (g.clash) return drawClash(c, g, g.clash);
  const s = g.shk, q = () => Math.round(rnd(-s, s) / PX) * PX; if (Versus.covers(g)) return Versus.draw(c, g); if (g.cut && cutHides(g.cut)) return drawCut(c, g, g.cut); drawScene(c, g, q(), q(), g.zoom < 1.01 ? 1 : g.zoom);
  if (g.cut) return drawCut(c, g, g.cut); drawPops(c, g); drawHud(c, g);
}

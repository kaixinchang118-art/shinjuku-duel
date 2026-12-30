'use strict';
/* 打击感：拳脚打中的那一下。全是黑白漫画的画法——炸开的墨刺、拖在拳脚后面的一把墨、收向落点的集中线，
   再加上停顿、凹进去的身子、被带歪的镜头。墨迹的形状在 hit.js（tools/build_hit.py 生成），轻重都在下面的 BLOW 里调。 */
const BLOW = { // 1 轻 2 中 3 重。size 炸点放大几倍，shake 抖多厉害，kick 镜头顺着力甩出去多远，zoom 推近多少，tilt 歪几度，dent 身子凹进去几格，bits 溅出几滴墨
  1: { size: .72, shake: 3, kick: 11, zoom: 0, tilt: 0, dent: 5, bits: 4 },
  2: { size: .92, shake: 6, kick: 17, zoom: .035, tilt: .5, dent: 7, bits: 7 },
  3: { size: .9, shake: 13, kick: 30, zoom: .11, tilt: 1.6, dent: 10, bits: 12 },
  4: { size: 1.15, shake: 20, kick: 46, zoom: .15, tilt: 2.4, dent: 12, bits: 18 } // 第二形态收尾的那一击
};
const BEAT = { hit: [0, 2, 4, 6, 8, 10], slam: [0, 2, 5, 10, 13, 16, 19] }; // 炸点的每张画从第几帧开始，最后一个数是结束；重击最满的那张多停一会儿
const INKED = { ink: [PAPER, INK, PAPER, INK], cut: [INK, PAPER, INK, PAPER], blue: [INK, '#1d6cf0', '#f1fdff', '#0b2f9e'], red: [INK, '#dd1730', '#14040a', '#ff7466'] }; // 五条悟是黑刺白芯，宿傩是白刺黑芯；第二形态换成蓝和红

/* 每个出手姿势里，拳头或脚尖离脚底锚点多远（朝前、往上为负，单位是游戏像素）。照着图集量出来的 */
const TIP = {
  '1a': { 6: [47, -73], 7: [48, -86], 9: [32, -86], 10: [42, -72], 15: [50, -27], 20: [39, -73], 22: [26, -101], 24: [35, -76], 25: [51, -44], 27: [28, -40] },
  '1b': { 6: [51, -66], 7: [45, -84], 10: [48, -72], 15: [48, -17], 20: [40, -75], 22: [21, -100], 24: [31, -70], 25: [45, -44], 27: [24, -14] },
  '2a': { 6: [46, -62], 7: [43, -82], 9: [47, -68], 10: [38, -75], 15: [44, -33], 20: [38, -64], 22: [20, -91], 24: [29, -59], 25: [46, -36], 27: [27, -10] },
  '2b': { 6: [53, -80], 7: [51, -70], 9: [48, -104], 10: [52, -90], 15: [54, -20], 20: [47, -77], 22: [24, -115], 24: [37, -60], 25: [53, -43], 27: [32, -24] }
};
/* 这一刻拳头或脚尖在世界里的位置 */
function tipOf(f) { const [cell, dx, dy] = fighterPose(f), [u, v] = TIP[f.id + f.form][cell] || [44, -66]; return [f.x + f.dir * (u + dx) * PX, GY + f.y + (v + dy) * PX]; }

/* ---- 拳风和挥腿的弧 ---- 出手的那一帧记下来，之后跟着人走；停顿时也跟着停住 */
const REACH = { 7: ['kick', 0, -50], 22: ['rise', -2, -58], 27: ['fall', -2, -70], 15: ['sweep', 0, -18] }; // [哪种弧, 弧心的位置]；别的姿势都是直着打出去的
function trailStep(f) {
  f.trail = f.trail.filter(q => f.tt - q.start < 8 && q.uid === f.uid); if (f.state !== 'move' || !f.move.hits) return;
  for (const h of f.move.hits) {
    if (h.a !== f.mf || f.trail.some(q => q.uid === f.uid && q.hit === h)) continue; const { frame, dx, dy, key } = f.doll, two = key === '2b' && frame === 7, [u, v] = TIP[key][frame] || [44, -66], [type, cx, cy] = !two && REACH[frame] || ['fist', 0, 0];
    f.trail.push({ type, uid: f.uid, hit: h, start: f.tt, dir: f.dir, hot: f.move.type !== 'n' || f.form === 'b', u: (u + dx) * PX, v: (v + dy) * PX, cx: (cx + dx) * PX, cy: (cy + dy) * PX, s: two ? 1.15 : [9, 10, 25].includes(frame) ? 1.25 : 1, n: f.uid + h.a });
  }
}
const HUE = { 1: 'blue', 2: 'red' };
function drawTrail(c, f) {
  for (const q of f.trail) {
    const n = f.tt - q.start, i = n < 2 ? 1 : n < 5 ? 2 : 3, S = SKIN[HUE[f.id]], skin = q.hot ? [S[0], S[2], S[4]] : INKED[f.tone]; c.save(); c.translate(f.doll.X * PX, f.doll.Y * PX); c.scale(q.dir, 1);
    if (q.type === 'fist') flow(c, q.n % 2 ? 'jab1' : 'jab2', i, q.u + 12 + n * 2, q.v, q.s * 1.05, q.s ** 1.4 * (q.n % 3 ? 1 : -1), skin);
    else { const X = q.u - q.cx, Y = q.v - q.cy, sq = q.type === 'sweep' ? .34 : 1, r = Math.hypot(X, Y / sq) / 200 * 1.1, a = Math.atan2(Y / sq, X), up = q.type === 'fall' ? 1 : -1; c.translate(q.cx, q.cy); c.scale(1, sq); flow(c, q.n % 2 ? 'arc1' : 'arc2', i, 0, 0, r, r * up, skin, { rot: a }); }
    c.restore();
  }
}

/* ---- 炸点 ---- back 为 1 的垫在两个人身后（重击的大炸点，人在它前面变成剪影），别的夹在两人中间，拳头压在上面 */
function drawBlows(c, g, back) {
  for (const h of g.hits) { if (!!h.back !== !!back) continue; let i = 0; while (h.t >= h.beat[i + 1]) i++; const s = h.s * (1 + .02 * (h.t % 2)); c.save(); c.translate(h.x, h.y); c.scale(h.dir, 1); flow(c, h.name, i, 0, 0, s, s * h.v, INKED[h.tone], { rot: h.a }); c.restore(); }
  if (!back) for (const p of g.fx) if (p.k === 'guard') {
    const u = 1 - p.life / p.max, k = new Brush(), r = 75 + 27 * eOut(u);
    c.save(); c.translate(p.x - 84 * p.dir, p.y); c.scale(p.dir, 1);
    k.coil(0, 0, r - 7, r + 4, -1.24 + .66 * u, 1.06 - .31 * u, 17 * (1 - u), 2, { sq: 1.37, wob: .025, k: .61 });
    k.torn(0, 0, r + 19, 6, 7 * (1 - u), 9, { sq: 1.33, a0: -1.15, a1: .93, len: 1.3 });
    p.tone === 'ink' ? k.ink(c, 1.4) : k.cut(c, 1.4); c.restore();
  }
}
/* 重击的一瞬间，街道沉下去，只剩两个人和炸点 */
const gloom = g => { const m = g.impact; return !m ? 0 : m.t < 4 ? .84 : .84 * (1 - eIO(seg(m.t, 4, 13))); };
/* 集中线：四周的墨刺往打中的地方扎，然后往外退干净。画在屏幕坐标上，HUD 下面 */
function drawFocus(c, g) {
  const m = g.impact; if (!m || flashing(g)) return; const t = m.t, x = m.x - g.cam + W / 2, y = m.y, s = Math.max(x, W - x, 640) / 750 * Math.max(1, Math.max(y, H - y) / 450) * lerp(1, 1.85, eIn(seg(t, 3, 15))), on = t < 4 ? [PAPER, INK] : [INK, PAPER]; flow(c, 'focus', (t >> 1) % 3, x, y, s, s, on);
}

/* ---- 人 ---- 挨打的那一截身子顺着力凹进去，停顿时跟着抖，松开时弹回来 */
const quake = (f, g) => { const d = f.dent; if (!f.hurtable || f.stop <= 0) return 0; const k = d ? Math.max(.3, 1 - d.t / (d.n + 1)) * d.a * .55 : 2; return Math.round(k * ((g.t >> 1) & 1 ? 1 : -1)); };
function dentAt(f) { const d = f.dent; if (!d || !f.hurtable) return 0; const u = d.t - d.n; return u <= 0 ? d.a * (1 - .3 * d.t / (d.n + 1)) : d.a * .7 * Math.cos(u * 1.5) * Math.exp(-u * .5); }
/* 一行一行地贴，每行错开的多少看它离挨打的地方多远 */
function blitBent(c, cv, X, Y, dir, dx, d, amp) {
  X = Math.round(X) - CX + dx; Y = Math.round(Y); c.save(); c.translate(X, Y); c.scale(dir, 1); for (let y = 0; y < 200; y += 2) { const o = y - 150 - d.y, k = Math.round(amp * Math.exp(-((o / 19) ** 2)) * d.dir * dir); c.drawImage(cv, 0, y, 230, 2, k - 115, y - 150, 230, 2); } c.restore();
}

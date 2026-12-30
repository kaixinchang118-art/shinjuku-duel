'use strict';
/* 场上飞散的东西：墨点、碎石、扬尘、裂纹、瞬移的残线。黑白的给拳脚，彩色的给招式和变身（见 paint.js）。拳脚打中的那一下在 impact.js */
/* 冲刺和出拳：笔尖先到落点，发力处的几笔聚在一起，尾巴按不同速度脱开。 */
function speedBrush(pen, p, u) {
  const fist = p.k === 'thrust', x0 = fist ? p.x - p.dir * 68 : p.x0;
  const dx = fist ? p.dir * (p.len * 1.25 + 68) : p.x1 - x0, dy = fist ? 0 : p.y1 - p.y;
  const y0 = fist ? p.y : p.y - 146, len = Math.hypot(dx, dy);
  if (len < 6) return;
  const thick = (fist ? 9 : SKIN[p.tone] ? 27 : 15) * (1 - u ** 1.5);
  const curved = p.tone === 'blue' || p.tone === 'ink', bow = Math.min(len * .093, 48) * (curved ? -1 : .36);
  const point = (s, v) => {
    const side = (v * (1 - .65 * s) + bow * 4 * s * (1 - s)) * (dx < 0 ? -1 : 1);
    return [x0 + dx * s - dy / len * side, y0 + dy * s + dx / len * side];
  };
  // 一笔重的，带两簇短飞白。越靠近笔锋越聚拢，尾端的碎线各自脱落。
  for (let i = 0; i < 3; i++) {
    const h = hash(p.s + i * 3.2), v = [0, -41, 74][i] * (fist ? p.h / 180 : 1);
    const w = thick * [1, .24, .43][i], count = fist ? 3 : 7;
    for (let j = 0; j < count; j++) {
      const g = hash(p.s + 6.3 * i + 2.3 * j), r = hash(p.s + 2.6 * i + 1.7 * j);
      const head = eOut(seg(u, h * .04, .22 + g * .16));
      const tail = eIO(seg(u, .1 + g * .15, .56 + .4 * r));
      const a = tail + (j ? .53 * g : .08 * h), b = head * (1 - .13 * i - (j ? .32 * r : 0));
      if ((b - a) * len < 7) continue;
      const pts = [], spread = j ? (j % 2 ? 1 : -1) * w * (.4 + 1.5 * r) : 0;
      for (let n = 0; n <= 14; n++) {
        const s = n / 14, k = lerp(a, b, s);
        const drag = 1 - s * s, curl = Math.sin(s * 5 + i + g) * (fist ? 2 : 9);
        pts.push(point(k, v + curl + (spread + (h - .5) * 30 * i) * drag));
      }
      pen.path(pts, w * (j ? .07 + .12 * g : 1), .43 + .4 * g);
    }
  }
}

/* 瞬移的切口：两笔反向的弯锋包住白芯，闭合时两侧碎光向外逸出。 */
const RIFT = [
  new Path2D('M4 -326 Q-34 -241 -13 -111 L-24 -140 Q-19 -68 5 12 Q-4 -57 6 -105 L14 -69 Q-2 -194 4 -326 M-3 -281 Q31 -204 23 -129 Q20 -208 6 -228 Z'),
  new Path2D('M6 -351 Q-7 -222 -1 -189 L6 -225 Q17 -120 2 -82 L4 -142 Q-10 -59 4 7 Q-32 -103 -14 -223 L-21 -205 Q-11 -279 6 -351'),
  new Path2D('M3 -320 Q-10 -178 6 -93 L-4 -119 L2 -9 Q-14 -118 -9 -161 L-6 -138 Q-15 -167 3 -320')
];
function drawRift(c, p, u) {
  const S = SKIN.blue, k = 1 - u, z = p.w / 26;
  c.save(); c.translate(p.x, p.y - 62 * u); c.scale(hash(p.s) < .5 ? -1 : 1, p.h / 300 * (1 - .37 * u));
  bloom(c, -2, -153, 62 * k, 215, S[2], .76 * k);
  c.save(); c.globalAlpha *= 1 - seg(u, .2, .68); c.scale(z * k ** 1.4, 1);
  RIFT.forEach((path, i) => { c.fillStyle = [S[0], S[2], S[4]][i]; c.fill(path); });
  c.restore();
  const flecks = new Brush();
  for (let i = 0; i < 13; i++) {
    const h = hash(p.s + i * 3.7), side = i % 2 ? -1 : 1;
    const x = side * (13 + (18 + 65 * u) * h) * z, y = -24 - hash(p.s + i * 6.1) * 212;
    flecks.sweep(x - side * h * 9, y + 8, x + side * (4 + 7 * h), y - (i % 4 ? 18 : 96) * k, (2 + 4 * h) * k, side * .11, i);
  }
  flecks.draw(c, S[3], S[1], .85 * k); c.restore();
}

/* front 为 0 时画地裂、墙裂和垫在人物后面的笔触 */
function drawFx(c, g, front) {
  const P = { ink: new Brush(), cut: new Brush(), blue: new Brush(), red: new Brush() }, red = new Pen();
  for (const p of g.fx) {
    const u = 1 - p.life / p.max, k = P[p.tone] || P.cut; if ((['crackle', 'wallcrack', 'dust', 'scar'].includes(p.k) || !!p.back) === !!front || p.k === 'guard') continue;
    switch (p.k) {
      case 'px': { const m = p.m || 1.8, w = p.s * .42 * (1 - u) ** .5 + .5; k.line(p.x - p.vx * m, p.y - p.vy * m, p.x, p.y, w, .7); break; }
      case 'flow': { const z = p.s * lerp(.3, 1, eOut(seg(u * p.max, 0, 6))); if (p.name === 'burst') blow(c, u * p.max / p.rate, p.x, p.y, z, z * p.fy, p.skin, p.rot, p.gnd ? GY : 0); else flow(c, p.name, u * p.max / p.rate, p.x, p.y, z, z * p.fy, p.skin, { rot: p.rot }); break; }
      case 'wave': blast(c, p.x, p.y, u * p.max - p.at, p.r, p.skin, { sq: p.sq, n: p.n, len: p.max - p.at }); break; // 晚 at 帧炸开的旋环
      case 'volt': storm(c, p.x, p.y, p.s + u * p.max, Math.ceil(p.n * (1 - u)), p.r, p.s, p.skin, { a0: -Math.PI * 1.04, a1: Math.PI * .04, r: 70, w: 1.3 }); break; // 从身上往外窜的粗电
      case 'dust': flow(c, 'dust', u * 5, p.x + p.dir * eOut(u) * 26 * p.s, p.y + 4, p.dir * p.s, p.s, INKED.cut); break;
      case 'chip': shard(c, p.x, p.y, p.s * Math.min(1, p.life / 14), p.r, p.n, p.skin); break;
      case 'gash': gash(c, p.x, p.y, p.a, p.len, p.w, u, p.n); break;
      case 'rock': chip(c, p.x, p.y, p.s * .6 * Math.min(1, p.life / 12), p.r, p.s); break;
      case 'ring': k.torn(p.x, p.y, p.r * eOut(u), 6, 17 * (1 - u), p.s, { sq: p.sq, a0: p.s, a1: p.s + TAU, len: .95 }); break;
      case 'warp':
      case 'thrust': speedBrush(k, p, u); break;
      case 'line': slit(k, p.x, p.y, p.a, p.l * .8, p.l > 200 ? 11 : 7, u); break;
      case 'crackle': { const m = Math.min(1, p.life / 16) * 6; for (let i = 0; i < 7; i++) { const d = i / 6 * 2 - 1, q = eOut(Math.min(1, u * 5)); P.ink.path(crack(c, p.x, GY + 2, p.x + d * p.w * .5 * q, GY + 6 + (1 - Math.abs(d)) * 60 * q + hash(p.s + i) * 20, 26, p.s + i, 8), m, 0); } break; }
      case 'wallcrack': { const m = Math.min(1, p.life / 16) * 8, q = eOut(Math.min(1, u * 6)); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + hash(p.s) * 2, L = (120 + hash(p.s + i) * 110) * q * (p.z || 1); P.ink.path(crack(c, p.x, p.y, p.x + Math.cos(a) * L, p.y + Math.sin(a) * L, 40, p.s + i, 7), m, 0); } break; }
      case 'rift': drawRift(c, p, u); break;
      case 'scar': { const m = Math.min(1, p.life / 24), L = p.x1 - p.x, n = Math.max(2, Math.abs(L) / 34 | 0), Q = Array.from({ length: n + 1 }, (_, i) => [p.x + L * i / n, GY + 7 + (hash(p.s + i * 2.7) - .5) * 11]); P.ink.path(Q, 34 * m, .8); red.path(Q, 13 * m * Math.min(1, p.life / 60), .85); for (let i = 0; i < n; i += 2) { const h = hash(p.s + i), [x, y] = Q[i], s = i % 4 ? 1 : -1; P.ink.line(x, y, x + (h - .5) * 60, y + s * (14 + h * 30), 9 * m, 0); } break; } // 拖着人犁出来的沟
      case 'zap': { const q = zigzag(p.x, p.y, p.x + p.vx * 13, p.y + p.vy * 13, 26, p.s + (p.life >> 2), 3); P.ink.path(q, 15 * (1 - u), -1); if (p.red) red.path(q, 3 * (1 - u), -1); break; } // 黑闪打飞之后，还缠在身上的碎电
    }
  }
  P.blue.paint(c, 'blue', 1); P.red.paint(c, 'red', 1); P.ink.ink(c, 1.8); P.cut.cut(c, 1.8); red.draw(c, TINGE.red);
}

'use strict';
/* 第二形态的身法和平A，和第一形态是两套逻辑：
   五条悟靠空间：脚不沾地地滑行；L 是人真的消失、再从另一处出来；平A 每一下都先挪到对手的另一个方位再打。
   宿傩靠蛮力：压着身子狂奔，一步踩裂一块地；L 是撞穿对手的爆冲，人过去了刀光才到；平A 是四臂乱打，抓起来拖着走再砸飞。
   快慢和远近在 moves.js 的 run、step 里调，招式也在 moves.js，姿势在 anim.js。 */
const CEIL = { 1: -262, 2: -212 }; // 人再高就要出画面了
const caught = o => !o.dead && o.inv <= 0 && o.cn > 0 && ['hit', 'launch', 'down'].includes(o.state); // 对手还在连段里
const TRACE = { blue: '#2a7bf2', red: '#b5122a' }; // 残影的颜色

Object.assign(Game.prototype, {
  /* ---- 走 ---- 有加速有惯性，越跑越快，松手还会滑一小段 */
  stride(f, mx) {
    const R = f.F.run, o = f.foe, fwd = mx === f.dir, near = fwd && o.grounded && o.state !== 'down' && Math.abs(o.x - f.x) < 200, one = f.id === '1';
    f.run = !mx || !fwd || near ? 0 : f.run + 1; const top = !mx ? 0 : !fwd ? R.back : near ? R.near : lerp(R.v0, R.v1, eIO(seg(f.run, 4, R.ramp))), want = mx * top, a = !mx ? R.brake : want * f.vx < 0 ? R.acc * 2 : R.acc;
    f.vx += clamp(want - f.vx, -a, a); const v = Math.abs(f.vx), was = f.wph; f.wph += v * (one ? .035 : .028); if (mx && f.state !== 'walk') f.set('walk'); if (!mx && f.state !== 'idle') f.set('idle');
    if (one) { if (v > 11) { if (this.t % 4 === 0) this.ghost(f, 10); if (this.t % 2) this.px(f.x - f.dir * rnd(34, 80), GY - rnd(30, 250), -f.dir * rnd(2, 6), 0, 'blue', 14, rnd(4, 9), 0, 12); } return; }
    if (mx && f.run === 4) { this.puffs(f.x - f.dir * 20, -f.dir, 1); this.shake(5); } // 起跑蹬那一脚
    if (mx && (fwd ? f.run > 4 : 1) && Math.floor(was / 4) !== Math.floor(f.wph / 4)) this.tread(f, v / R.v1);
  },
  /* 宿傩的一步：地面裂开，尘土往后翻 */
  tread(f, k) { const x = f.x + Math.sign(f.vx) * 30; this.shake(1.5 + 3 * k); this.fx.push({ k: 'crackle', x, w: 90 + 110 * k, life: 34, max: 34, s: rnd(99) }); this.puffs(x - Math.sign(f.vx) * 30, -Math.sign(f.vx), .4 + .4 * k); if (k > .7) { this.rock(x - f.dir * rnd(10, 60)); this.ghost(f, 8); } },
  /* 五条悟第二形态脚不沾地，慢慢地上下浮动 */
  hover(f) { const on = f.F.hover && f.grounded && !f.dead && (['idle', 'walk', 'block', 'blink'].includes(f.state) || (f.state === 'move' && f.move.type === 'n' && f.mname !== 'sj')); f.lift = on || f.lift > .4 ? lerp(f.lift, on ? f.F.hover + Math.sin(f.tt * .09) * 1.5 : 0, .2) : 0; },

  /* ---- L ---- */
  step2(f) { const S = f.F.step, m = f.inp.r - f.inp.l; f.ddir = m || f.dir; f.top = f.buf.dash.u; f.st -= S.st; if (!f.grounded) f.adash++; delete f.buf.dash; f.set(S.k); f.vx = f.vy = 0; f.run = f.far = f.halt = f.struck = 0; f.inv = Math.max(f.inv, S.inv); if (S.k === 'blink') f.fold = 1; else { f.armor = 3; f.dir = f.ddir; this.puffs(f.x, -f.ddir, .8, f.y); } return true; },
  /* 五条悟的瞬移：折成一条缝消失，再从另一处展开。朝着对手按就出现在背后，往后按是退开，W+L 出现在对手头顶 */
  stepBlink(f) {
    const n = f.sf, o = f.foe, d = f.ddir, L = this.camL() + 50, R = this.camR() - 50; if (n < 3) { f.fold = n + 1; return; }
    if (n === 3) {
      const x0 = f.x, y0 = f.y, to = (o.x - f.x) * d, hunt = to > 0 && to < 640 && !o.dead && o.state !== 'down'; this.rift(x0, y0, 1); this.ghost(f, 12);
      if (f.top) { f.x = o.x - f.dir * 40; f.y = Math.max(CEIL[1], Math.min(o.y, 0) - 236); } else if (hunt) { f.x = o.x + d * 120; if (f.x > R || f.x < L) f.x = o.x - d * 120; f.y = o.y < -50 ? o.y : 0; } else f.x += d * f.F.step.far;
      f.x = clamp(f.x, L, R); f.dir = o.x >= f.x ? 1 : -1; f.fold = 3; this.rift(f.x, f.y, 1); this.streak(x0, f.x, GY + y0, 'blue', GY + f.y); return;
    }
    f.fold = Math.max(0, 6 - n); if (n >= 5 && this.act(f, { ult: 1, sp: 1, dash: 1, atk: 1, jmp: 1 })) return;
    if (n >= 9) { if (f.grounded) { f.set('idle'); f.run = 12; f.vx = d * 6; } else { f.set('jump'); f.sf = 9; f.vy = -2; f.vx = d * 3; } }
  },
  /* 宿傩的冲撞：蹲一下就弹出去，带霸体，从对手身上撞过去。对手定住一下，红色的刀口才一起裂开 */
  stepRush(f) {
    const n = f.sf, o = f.foe, d = f.ddir, S = f.F.step, up = !f.grounded; if (n < 3) return;
    if (n === 3) { this.shake(10); this.jolt(f.x, GY + f.y - 120, d * 20, 0, 0, 0, 0); if (!up) { this.puffs(f.x - d * 30, -d, 1.4); this.fx.push({ k: 'crackle', x: f.x, w: 260, life: 44, max: 44, s: rnd(99) }); for (let i = 0; i < 4; i++) this.rock(f.x - d * rnd(0, 90)); } this.streak(f.x, f.x + d * 330, GY + f.y, 'red'); }
    if (!f.halt) {
      const dx = (o.x - f.x) * d; if (!f.struck && dx > -30 && dx < S.v + 70 && Math.abs(o.y - f.y) < 200) {
        const r = this.hit(f, o, { d: 20, kb: [0, 0], s: 40, stop: 13, fix: 1, chip: .3 }, { x: f.x, dir: d, ent: 1, hy: o.y - 150 }); if (r === 2) { f.halt = n; f.vx = -d * 9; this.shake(12); return; } // 架住了就撞停
        if (r) { f.struck = 1; f.far = Math.max(f.far, S.far - S.v * 4.5); if (!o.dead) { const y = o.y; o.set(o.grounded ? 'hit' : 'launch'); o.stun = 44; o.y = y; o.vx = o.vy = 0; this.spawn('sever', f, { x: o.x, y: o.y, dir: d }); } }
      }
      f.vx = d * S.v; f.far += S.v; if (up) { f.vy = clamp((o.y - f.y) * .16, -26, 26); f.y = Math.min(-1, f.y + f.vy); } else if (n % 2) this.fx.push({ k: 'crackle', x: f.x, w: 150, life: 30, max: 30, s: rnd(99) }); if (n % 2) this.ghost(f, 11); if (f.far >= S.far) f.halt = n; return;
    }
    f.vx *= .72; const u = n - f.halt; if (!up && u % 2 && Math.abs(f.vx) > 4) this.puffs(f.x + d * 30, d, .7); if (u >= 3 && this.act(f, { ult: 1, sp: 1, dash: 1, atk: 1, jmp: 1 })) return; if (u >= 11) { if (up) { f.set('jump'); f.sf = 9; f.vx = d * 4; f.vy = 0; } else f.set('idle'); }
  },
  /* 第二形态的拳脚多一层颜色：力道从对手背后穿出去。五条悟带着碎电，宿傩每一下都留一道刀口 */
  pierce(att, vic, x, y, lv, a, dir) {
    const rot = dir > 0 ? a : Math.PI - a, big = lv > 2; this.puff('jet', att.hue, vic.x - Math.cos(rot) * 20, y - Math.sin(rot) * 20, [0, .42, .62, .92, 1.3][lv], { rate: big ? 2 : 1.4, rot, back: 1, fy: rnd(.6, .85) * (Math.random() < .5 ? 1 : -1) });
    if (att.id === '2') this.cutFx(x, y, rnd(-1.1, 1.1), [0, 120, 170, 290, 420][lv], [0, 11, 16, 28, 40][lv]); else this.fx.push({ k: 'volt', x, y, n: [0, 1, 2, 4, 6][lv], r: [0, 150, 210, 330, 460][lv], skin: 'blue', back: big ? 1 : 0, life: big ? 16 : 9, max: big ? 16 : 9, s: rnd(99) }); if (big) this.chips(x, y, lv * 4, att.hue);
  },
  rift(x, y, k, back = 0) { this.fx.push({ k: 'rift', x, y: GY + y, h: 300, w: 26 * k, back, life: 13, max: 13, s: rnd(99) }); }, // 瞬移的那条缝

  /* ---- 抓 ---- 被抓住的人，位置和姿势全听抓人的一方。挣脱了、倒下了就返回 0 */
  grab(f, d = 16) { const o = f.foe; if (Math.abs(o.x - f.x) > 210 || Math.abs(o.y - f.y) > 260 || !caught(o)) return 0; const r = this.hit(f, o, { d, kb: [0, 0], s: 60, stop: 7, fix: 1, unb: 1, otg: 1, min: .5 }, { x: f.x, dir: f.dir, ent: 1, hy: o.y - 110 }); if (r !== 1 || o.dead) return 0; o.set('hit'); o.stun = 60; return f.grip = 1; },
  clutch(f, dx, y, pose, turn = -1) { const o = f.foe; if (o.dead || o.inv > 0 || o.state !== 'hit') return f.grip = 0; o.x = clamp(f.x + f.dir * dx, this.camL() + 50, this.camR() - 50); o.y = Math.min(0, y); o.vx = o.vy = 0; o.stun = o.sf + 30; o.dir = f.dir * turn; o.pin = pose; o.pinT = 3; return 1; },
  /* 砸出来的坑：裂纹、碎石、往两边翻的尘土，再贴着地面推出去一圈 */
  crater(x, k, hue) { Sound.fx('crash', Math.min(.62, .43 * k), Sound.pan(this, x)); this.shake(17 * k); this.jolt(x, GY, 0, 24 * k, .05 * k, 0, 4); this.fx.push({ k: 'crackle', x, w: 560 * k, life: 80, max: 80, s: rnd(99) }, { k: 'wave', at: 0, r: 470 * k, n: 1, sq: .2, back: 1, skin: hue, x, y: GY, life: 22, max: 22 }); for (let i = 0; i < 8 * k; i++) this.rock(x + rnd(-190, 190) * k); for (const s of [-1, 1]) { this.puffs(x + s * 50, s, 1.35 * k); this.puffs(x + s * 130 * k, s, .8 * k); } this.chips(x, GY - 20, 8 * k | 0, hue); },
  /* 多出来的一个残影，摆成 cell 那个姿势，站在 (x, y) 朝 dir 打一下 */
  echo(f, cell, x, y, dir, T) { const d = f.echo ||= new Doll(f.id); d.key = f.id + f.form; Object.assign(d, { frame: cell, dx: 0, dy: -4, T: T || null, dir, X: x / PX, Y: (GY + y) / PX }); this.ghost(f, 13, d); }
});

/* ---- 平A 用的几步 ---- */
/* 五条悟：闪到对手的另一侧。side 1 是背后、-1 是身前，y 是离地高度；贴着墙挪不过去就换一侧。fold 越小展开得越快 */
function flit(f, g, side = 1, gap = 114, y = 0, fold = 3) {
  const o = f.foe, L = g.camL() + 50, R = g.camR() - 50, s = Math.sign(o.x - f.x) || f.dir, x0 = f.x, y0 = f.y; let x = o.x + s * side * gap; if (x < L || x > R) x = o.x - s * side * gap; g.ghost(f, 12); f.x = clamp(x, L, R); f.y = clamp(y, CEIL[f.id], 0); f.vx = f.vy = 0; f.trail = []; f.dir = o.x >= f.x ? 1 : -1; f.fold = fold; f.inv = Math.max(f.inv, 5);
  const far = Math.hypot(f.x - x0, f.y - y0); if (far > 90) { g.rift(x0, y0, .6, 1); g.rift(f.x, f.y, .5, 1); } if (far > 330) g.streak(x0, f.x, GY + y0, 'blue', GY + f.y);
}
/* 五条悟起手：对手在 reach 以内就闪到面前，够不着就往前闪一段 */
const reach = (far, y = 0) => (f, g) => { const o = f.foe, dx = Math.abs(o.x - f.x); if (dx < 175 && Math.abs(o.y - f.y) < 90) { f.fold = 1; return; } if (dx < far && !o.dead) return flit(f, g, -1, 114, y && o.y < -60 ? o.y + y : y ? Math.min(f.y, -110) : 0); const x0 = f.x; g.ghost(f, 12); g.rift(x0, f.y, .7); f.x = clamp(x0 + f.dir * 260, g.camL() + 50, g.camR() - 50); f.fold = 3; g.rift(f.x, f.y, .6); g.streak(x0, f.x, GY + f.y, 'blue'); };
const near = f => Math.abs(f.foe.x - f.x) < 260 && !['block', 'bstun'].includes(f.foe.state); // 对手架住了就不绕到背后，防御才有用
const mirror = cell => (f, g) => { const o = f.foe; if (near(f)) g.echo(f, cell, o.x + f.dir * rnd(108, 126), o.y, -f.dir); }; // 残影在对手的另一侧跟着打
const inward = (f, g) => (f.foe.x > g.cam ? 1 : -1) * (f.foe.x > f.x ? 1 : -1); // 站到靠墙的那一边，把人往宽敞的一边打
/* 出手之前一直跟住对手：停在他身前 gx、上方 gy 的地方 */
const cling = (to, gx, gy) => (f, g, n) => { const o = f.foe; if (n > 2 && n <= to && caught(o)) { f.x = clamp(lerp(f.x, o.x - f.dir * gx, .7), g.camL() + 50, g.camR() - 50); f.y = clamp(lerp(f.y, o.y + gy, .7), CEIL[f.id], -1); f.vx = f.vy = 0; return 1; } };
/* 隔空把人拽到掌前，掌心一推轰出去 */
function haul(f, g, n) { const o = f.foe, d = f.dir; f.vx = 0; if (n > 1 && n < 15 && caught(o)) { if (o.state !== 'launch') o.set('launch'); o.vx = o.vy = 0; o.stun = 40; o.x = clamp(lerp(o.x, f.x + d * 172, .2), g.camL() + 50, g.camR() - 50); o.y = Math.min(-1, lerp(o.y, -58, .2)); o.vr = 13; } }

/* 宿傩：一步扑到对手面前，gap 是停下来的距离 */
const lunge = (len, far, gap) => (f, g, n) => {
  const o = f.foe, d = f.dir, to = (o.x - f.x) * d - gap; if (n === 1) { f.pace = to < far ? clamp(to / len, 0, 84) : 26; if (f.pace > 18) { g.puffs(f.x, -d, 1); g.streak(f.x, f.x + d * f.pace * len, GY + f.y, 'red'); g.shake(6); } } if (n > len) { if (n === len + 1 && f.pace > 18) f.vx = d * 5; return; }
  f.vx = d * Math.min(f.pace, to > -gap ? Math.max(0, to) : 99); if (f.pace > 18) { g.ghost(f, 9); if (n === len) g.fx.push({ k: 'crackle', x: f.x + d * 40, w: 220, life: 40, max: 40, s: rnd(99) }); } return 1;
};
/* 宿傩：在空中追上去 */
const soar = (len, far, gap) => (f, g, n) => { const o = f.foe, d = f.dir; if (n > len || o.dead || Math.abs(o.x - f.x) > far) return; f.x = clamp(lerp(f.x, o.x - d * gap, .42), g.camL() + 50, g.camR() - 50); f.y = Math.min(-1, lerp(f.y, Math.min(o.y, -40) + 8, .42)); f.vx = f.vy = 0; if (n % 2) g.ghost(f, 9); if (n === 1 && Math.abs(o.x - f.x) > 150) g.streak(f.x, o.x, GY + f.y, 'red'); return 1; };
const shove = (a, b, gap) => (f, g, n) => { if (n < a || n > b) return; const to = (f.foe.x - f.x) * f.dir - gap; f.vx = f.dir * clamp(to * .5, 0, 15); if (n % 6 === 0) g.puffs(f.x - f.dir * 40, -f.dir, .45); if (n % 3 === 0) g.ghost(f, 7); return 1; }; // 一边打一边往前顶
/* 跳到对手头上，四只拳头一起砸下去，人跟着落地，接 next */
const pounce = next => (f, g, n) => {
  const o = f.foe, d = f.dir; if (n === 2) { f.y = -1; g.puffs(f.x, -d, 1.1); g.fx.push({ k: 'crackle', x: f.x, w: 240, life: 40, max: 40, s: rnd(99) }); } if (n < 10) { if (n > 1) { f.x = clamp(lerp(f.x, o.x - d * 78, .36), g.camL() + 50, g.camR() - 50); f.y = clamp(lerp(f.y, Math.min(o.y, -70) - 60, .34), CEIL[f.id], -1); if (n % 2) g.ghost(f, 9); } f.vx = f.vy = 0; return 1; }
  f.vx = d * 3; f.vy = n < 13 ? 8 : 40; f.y += f.vy; if (n > 12 && n % 2) g.ghost(f, 6); if (f.y >= 0) { f.y = f.vy = 0; f.jumps = f.adash = f.asp = 0; const c = f.conn; g.begin(f, next); f.conn = c; } return 1;
};
/* 扑过去抓住脑袋按在地上，往宽敞的一边拖，拖完抡起来砸出去 */
function drag(f, g, n) {
  const o = f.foe; let d = f.dir; f.y = 0; if (n < 8) { const to = (o.x - f.x) * d - 92; f.vx = d * clamp(to / (8 - n), 0, 80); g.ghost(f, 9); return 1; }
  if (n === 8) { if (!g.grab(f)) { f.mf = 62; f.vx *= .3; return 1; } if ((d > 0 ? STAGE - f.x : f.x) < 860) d = f.dir = -d; g.crater(o.x, .55, 'red'); g.fx.push(f.scar = { k: 'scar', x: f.x + d * 60, y: GY, x1: f.x + d * 60, life: 80, max: 80, s: rnd(99) }); }
  if (f.grip && n <= 38) { f.vx = d * 27; g.clutch(f, 192, 0, [30, 0, n & 2 ? -1 : 0], 1); if (f.scar) { f.scar.x1 = f.x + d * 60; f.scar.life = 80; } g.shk = Math.max(g.shk, 5); const X = f.x + d * 70; if (n % 3 === 0) { g.puffs(X - d * 60, -d, .9); g.rock(X); } for (let i = 0; i < 2; i++) g.px(X, GY - rnd(4, 40), -d * rnd(4, 16), -rnd(2, 13), i ? 'red' : 'cut', rnd(12, 22) | 0, rnd(5, 11), .6, 2.4); if (n % 5 === 2 && f.grip) g.hit(f, o, { d: 7, kb: [0, 0], s: 60, stop: 0, fix: 1, unb: 1, min: .5, mute: 1 }, { x: f.x, dir: d, ent: 1, hy: o.y - 40 }); return 1; }
  if (n < 47) { f.vx *= .6; if (f.grip) { const k = eOut(seg(n, 38, 44)); if (!g.clutch(f, lerp(150, -40, k), lerp(0, -176, k), [29, 0, 0, { r: lerp(-60, -100, k) }], 1)) f.mf = 62; } else f.mf = 62; return 1; }
  if (n === 47 && f.grip) { f.grip = o.pinT = 0; o.x = clamp(f.x + d * 170, g.camL() + 50, g.camR() - 50); o.y = -74; }
}
/* 空中一把抓住，倒提着砸进地里 */
function piledrive(f, g, n) {
  const o = f.foe, d = f.dir; if (n < 6) { if (Math.abs(o.x - f.x) < 460 && !o.dead) { f.x = lerp(f.x, o.x - d * 84, .42); f.y = clamp(lerp(f.y, o.y - 14, .42), -150, -1); g.ghost(f, 9); } f.vx = f.vy = 0; return 1; }
  if (n === 6 && !g.grab(f)) { f.set('jump'); f.sf = 9; f.vy = 2; return 1; }
  if (n < 16) { f.vy = f.vx = 0; f.y = lerp(f.y, -196, .22); if (f.grip) g.clutch(f, 34, f.y - 118, [29, 0, 0, { r: lerp(-40, -110, seg(n, 6, 13)) }]); return 1; }
  f.vx = d * 9; f.vy = 44; f.y += f.vy; if (n % 2) g.ghost(f, 6); if (f.grip) g.clutch(f, 66, Math.min(0, f.y + 40), [29, 0, 0, { r: 158 }]);
  if (f.y >= 0) { f.y = f.vy = f.vx = 0; f.jumps = f.adash = f.asp = 0; f.grip = 0; const c = f.conn; g.begin(f, 'bomb'); f.conn = c; } return 1;
}

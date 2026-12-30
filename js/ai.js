'use strict';
/* 简单和普通的电脑（lv 0 和 1），困难（lv 2）在 hard.js。第二形态从更远的地方就扑上来，用 L 近身、躲招，把人打上天会接着追 */
function think(f, g) {
  if (f.ai.lv > 1) return hunt(f, g);
  const a = f.ai, lv = a.lv, o = f.foe, dx = o.x - f.x, d = Math.abs(dx), I = f.inp, fw = dx > 0 ? 'r' : 'l', bk = dx > 0 ? 'l' : 'r', R = Math.random(), press = (k, u = 0, dn = 0) => { I.u = u; I.d = dn; f.press(k, g.t); };
  const two = !!f.F.run, far = !two ? 210 : f.id === '1' ? 540 : 440, go = (k, dir = fw) => { I[dir] = 1; press(k); }; // far：从多远开始出普攻
  if (a.cd > 0) a.cd--; if (a.guard > 0) { a.guard--; I.d = 1; return; }
  const full = f.energy >= MAXE, calm = ['idle', 'walk'].includes(f.state); // 满能量：常态下多半变身，有时直接放奥义；变身后尽快展开领域
  if (!full) a.hold = 0; const wait = full && f.form === 'b' && o.form === 'b' && o.energy >= 190 && o.energy < MAXE && f.hp > CFG.hp * .2 && ++a.hold < 300; // 对方也变了身、能量快满了：先按住领域等一等，好和它对拼
  if (full && !wait && calm && !o.dead && o.inv <= 0 && R < .03 + lv * .03) { if (f.form === 'b') return press('ult'); if (Math.random() < .35 ? d < 620 : 0) return press('ult'); if (d > 260 || o.hurtable || o.state === 'down') { press('atk'); press('jmp'); } return; }
  if (f.hurtable) { if (f.energy >= 100 && f.energy < 220 && f.cn > 6 && R < .004 + lv * .006) press('dash'); return; }
  if (f.state === 'blink') { if (f.sf === 6 && d < 260 && R < [.4, .65][lv]) press('atk'); return; }
  if (f.state === 'move') { // 连段
    if (!f.conn || f.stop > 0 || R > [.22, .5][lv]) return; const m = f.mname; if (f.conn === 1 && R < .4) return; if (o.dead) return;
    if (two && a.uid !== f.uid) { a.uid = f.uid; a.keep = Math.random() < [.62, .84][lv]; } if (two && !a.keep && f.move.next) return; // 第二形态一套很长，越简单的电脑越容易打断自己
    if (m === 'j2' && R < .16) press('atk', 1); else if (f.move.next) press('atk'); else if (m === 'wj') press('jmp');
    else if (/^(j[4-6]|sj)$/.test(m)) { if (full && !wait && two && R < .4) press('ult'); else if (f.energy >= 100 && f.energy < 190 && R < (two ? .1 : .04)) press('ult', 1); else if (R < .35) press('sp', R < .12 ? 1 : 0); } return;
  }
  if (two && calm && o.state === 'launch' && o.y < -120 && d < 520 && R < [.04, .1][lv]) return press('atk'); // 人还在天上，直接追
  if (o.state === 'down' || o.state === 'getup') { if (d < 240) I[bk] = 1; return; }
  const threat = (o.state === 'move' && o.mf < 14 && d < (o.F.run ? 520 : 330) && o.move.type !== 'x') || (o.state === 'rush' && d < 420) || g.ents.some(e => e.f === o && Math.abs(e.x - f.x) < 260 && Math.sign(e.vx || dx * -1) === Math.sign(f.x - e.x)); if (threat && f.grounded && Math.random() < [.03, .09][lv]) { if (two && f.st > 50 && Math.random() < .4) return go('dash'); a.guard = 14 + rnd(16) | 0; I.d = 1; return; }
  if (!f.grounded) { if (o.y < -60 && d < (two ? 460 : 230) && R < .3) press('atk'); else if (R < .03) press('sp'); I[fw] = 1; return; }
  if (a.cd > 0) { if (a.mv === 1) { I[fw] = 1; if (two && d < far - 30 && d > 220 && R < .07) { a.mv = 0; press('atk'); } } if (a.mv === 2) I[bk] = 1; return; } a.cd = [44, 25][lv] * rnd(.6, 1.4) | 0; const q = Math.random();
  if (f.energy >= 100 && f.energy < 190 && d < 620 && q < (two ? .07 : .025)) return press('ult', 1); // 变身前少用必杀，攒着变身
  if (d < 210) { if (q < .62) press('atk'); else if (q < .72) press('atk', 1); else if (q < .8) press('atk', 0, 1); else if (q < .9) press('sp', 0, q < .85 ? 1 : 0); else if (two && q < .95) go('dash'); else a.mv = 2; return; }
  if (two) { // 跑、扑、L 轮着来
    if (d < far) { if (q < .3) press('atk'); else if (q < .38) press('atk', 1); else if (q < .6) { go('dash'); a.cd = 10; } else if (q < .68) press('sp'); else if (q < .74) press('sp', 1); else if (q < .8) go('jmp'); else a.mv = 1; }
    else if (q < .14) press('sp'); else if (q < .2) press('sp', 1); else if (q < .36) { go('dash'); a.cd = 10; } else { a.mv = 1; a.cd = Math.max(a.cd, 26); } return;
  }
  if (d < 480) { if (q < .32) { go('dash'); a.cd = 8; } else if (q < .42) press('sp'); else if (q < .5) press('sp', 1); else if (q < .6) go('jmp'); else a.mv = 1; } else { if (q < .22) press('sp'); else if (q < .32) press('sp', 1); else if (q < .55) { go('dash'); a.cd = 10; } else a.mv = 1; }
}

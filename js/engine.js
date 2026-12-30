'use strict';
/* 战斗引擎：60 帧定步长。x 世界横坐标；y 高度，0 是地面，负数在空中。 */
const HOLLOW = mkCv(230, 200); // 残影挖空时临时用的画布
const GRAV = .98, MAXE = 300;
/* 只有奥义、领域展开和变身会全场定格、播放动态漫画。时长在 config.js 的 cut 里改 */
const CUTLEN = Object.fromEntries(Object.entries(CFG.cut).map(([k, s]) => [k, Math.round(s * 60)]));
const TEAR = CFG.blackFlash; // 黑闪的数值
const CLASH = { ready: 64, mash: 170, end: 70, step: .052 }; // 领域对拼：亮相 / 连按 / 分胜负（帧），step 是每按一下推进多少

const eye = () => ({ x: 0, y: 0, vx: 0, vy: 0, z: 0, r: 0, wx: STAGE / 2, wy: 360, hold: 0 }); // 镜头被打击带歪的那一下，见 jolt
const charge = (f, n) => { f.energy = Math.min(MAXE, f.energy + n * (f.F.gain || 1)); }; // 涨能量；变身后慢一些，领域才不会一个接一个

class Fighter {
  constructor(id, side, ctrl, lv = 1) { this.id = String(id); this.cfg = CFG.fighters[id]; this.side = side; this.ctrl = ctrl; this.wins = 0; this.inp = { l: 0, r: 0, u: 0, d: 0 }; this.ai = { lv, cd: 30, mv: 0, guard: 0, hold: 0, uid: 0, keep: 1 }; this.energy = CFG.start; this.mash = 0; this.doll = new Doll(this.id); this.reset(); }
  get F() { return CHARS[this.id][this.form]; }
  get C() { return this.cfg; }
  get tone() { return this.id === '1' ? 'ink' : 'cut'; } // 拳脚的线用黑还是白
  get hue() { return this.id === '1' ? 'blue' : 'red'; } // 招式和变身的线用什么颜色
  get grounded() { return this.y >= 0; }
  get hurtable() { return this.state === 'hit' || this.state === 'launch'; }
  reset() {
    Object.assign(this, { form: this.form || 'a', x: STAGE / 2 + (this.side ? 250 : -250), y: 0, vx: 0, vy: 0, dir: this.side ? -1 : 1, hp: CFG.hp, lag: CFG.hp, st: 100, state: 'idle', sf: 0, move: null, mname: '', mf: 0, hitSet: new Set(), conn: 0, stop: 0, stun: 0, inv: 0, armor: 0, edge: 0, cn: 0, cdmg: 0, bounced: 0, wall: 0, jumps: 0, adash: 0, asp: 0, buf: {}, keyT: {}, ghosts: [], flash: 0, uid: 0, dead: 0, hitK: 0, ddir: 1, tt: 0, trail: [], landT: 0, wph: 0, run: 0, lift: 0, fold: 0, far: 0, halt: 0, struck: 0, grip: 0, pin: null, pinT: 0, spin: 0, vr: 0, slam: 0, wear: 0, fresh: 0, awakeT: this.awakeT || 0, tear: 0, bfN: 0, bfT: -999, bfU: 0, show: { n: 0, dmg: 0, t: 0 } }); this.doll.setForm(this.form); // 变了身就一直保留到这一场打完
  }
  press(k, t) { this.mash++; this.buf[k] = { t: 11, u: this.inp.u, d: this.inp.d }; this.keyT[k] = t; }
  set(s) { this.state = s; this.sf = 0; this.move = null; this.tear = 0; this.grip = 0; this.spin = this.vr = 0; }
}

class Game {
  constructor() { this.t = 0; this.ents = []; this.fx = []; this.cam = STAGE / 2; this.shk = 0; this.freeze = 0; this.cut = null; this.arena = null; this.zoom = 1; this.zx = 0; this.slow = 0; this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; this.banner = null; this.uid = 1; this.pops = []; this.dim = 0; this.clash = null; this.impact = null; this.bf = null; this.hits = []; this.view = eye(); this.slowK = 1; this.half = W / 2; }
  start(mode, a, b, lv = 1) {
    this.mode = mode; const c = { ai: ['p1', 'ai'], pvp: ['p1', 'p2'], train: ['p1', 'dummy'] }[mode];
    this.f = [new Fighter(a, 0, c[0], lv), new Fighter(b, 1, c[1], lv)]; this.f[0].foe = this.f[1]; this.f[1].foe = this.f[0]; this.round = 0; this.result = null; this.nextRound();
  }
  nextRound() { this.round++; this.ents = []; this.fx = []; this.pops = []; this.dim = 0; this.clash = null; this.arena = null; this.cut = null; this.freeze = 0; this.slow = 0; this.late = null; this.bf = null; this.impact = null; this.hits = []; this.view = eye(); this.winner = null; this.timeup = 0; this.f.forEach(f => { f.reset(); f.sf = 290; }); this.phase = 'intro'; this.pt = 0; this.time = CFG.roundTime * 60; this.cam = STAGE / 2; this.zoom = 1; this.banner = null; }
  camL() { return this.cam - this.half; } camR() { return this.cam + this.half; } // half 是看得见的半个画面宽，「看动作」里窄一些

  /* ---- 快慢 ---- */
  /* 现在走多快：过场、领域对拼和开场照原速；打斗按 config.js 的 speed；重击和击破之后再慢一小会儿 */
  rate() { return this.cut || this.clash || this.phase === 'intro' ? 1 : CFG.speed * (this.freeze > 0 || this.slow <= 0 ? 1 : this.slowK); }
  drag(n, k) { this.slow = n; this.slowK = k; } // 接下来 n 帧只有 k 倍的速度
  /* 记下这一帧开始前各样东西在哪，画面用它补出中间的位置（render.js 的 tween），放慢以后走动才不会一顿一顿 */
  mark() { const v = this.view; v._x = v.x; v._y = v.y; v._z = v.z; v._r = v.r; this._cam = this.cam; this._zoom = this.zoom; for (const f of this.f) { const d = f.doll; d._X = d.X; d._Y = d.Y; f._x = f.x; f._y = f.y; } for (const L of [this.ents, this.fx]) for (const e of L) { e._x = e.x; e._y = e.y; } }

  /* ---- 打击感：样子和轻重在 impact.js ---- */
  /* lv 分轻中重三档，a 是力的方向（顺着出手的一边是 0，往上是负的），k 是整体大小 */
  smash(att, vic, x, y, lv, a, dir, k = 1) {
    const two = att.form === 'b', tone = two ? att.hue : att.tone, B = BLOW[lv], big = lv > 2, C = Math.cos(a) * dir, S = Math.sin(a); if (two) { k *= 1.14; this.pierce(att, vic, x, y, lv, a, dir); } this.hits.push({ name: big ? pick(['slam1', 'slam2']) : pick(['hit1', 'hit2', 'hit3']), beat: big ? BEAT.slam : BEAT.hit, x, y, a: a + rnd(-.1, .1), dir, v: Math.random() < .5 ? 1 : -1, s: B.size * k * rnd(.94, 1.08), tone, t: 0, back: big }); if (big) this.hits.push({ name: pick(['hit1', 'hit2', 'hit3']), beat: BEAT.hit, x, y, a, dir, v: 1, s: .86 * k, tone, t: 0 });
    vic.dent = { y: (y - GY - vic.y) / PX, dir, a: B.dent * Math.max(.45, Math.abs(Math.cos(a))), t: 0, n: vic.stop }; this.jolt(x, y, C * B.kick * k, S * B.kick * .7 * k, B.zoom * k, B.tilt * dir, vic.stop); this.shake(B.shake * k); for (let i = 0; i < B.bits; i++) this.px(x, y, C * rnd(5, 19) + rnd(-5, 5), S * 12 + rnd(-10, 5), i % 2 ? 'ink' : 'cut', rnd(12, 24) | 0, rnd(5, 11), .6, 2.2);
    if (big) { this.impact = { x, y, t: 0, dir, vic, tone }; if (vic.y > -40) { this.puffs(vic.x, dir, 1.1); for (let i = 0; i < 3; i++) this.rock(vic.x + rnd(-60, 60)); } }
  }
  /* 镜头顺着力甩出去再弹回来；停顿的时候推近、歪着，停顿一过就松开 */
  jolt(x, y, dx, dy, z, r, hold) { const v = this.view, k = this.reduced ? .25 : 1; v.x += dx * k; v.y += dy * k; if (z * k >= v.z) { v.z = z * k; v.r = r * k * Math.PI / 180; v.wx = x; v.wy = y; v.hold = hold; } }
  stepBlow() {
    const v = this.view; v.vx = (v.vx - v.x * .3) * .66; v.vy = (v.vy - v.y * .3) * .66; v.x += v.vx; v.y += v.vy; if (v.hold > 0) v.hold--; else { v.z *= .8; v.r *= .76; if (v.z < .002) v.z = v.r = 0; }
    for (const h of this.hits) h.t++; this.hits = this.hits.filter(h => h.t < h.beat.at(-1)); if (this.impact && ++this.impact.t > 15) this.impact = null; for (const f of this.f) if (f.dent && ++f.dent.t > f.dent.n + 6) f.dent = null;
    if (this.late && --this.late.t <= 0) { this.drag(this.late.n, this.late.k); this.late = null; }
  }
  puffs(x, dir, s = 1, y = 0) { this.fx.push({ k: 'dust', x, y: GY + y, dir, s: s * rnd(.85, 1.15), life: 20, max: 20 }); } // 脚下扬起的烟，往 dir 那边滚

  /* ---- 特效接口 ---- */
  shake(n) { if (this.reduced) n *= .3; this.shk = Math.max(this.shk, n); }
  px(x, y, vx, vy, tone, life = 24, s = 6, g = .4, m) { if (this.fx.length < 420) this.fx.push({ k: 'px', x, y, vx, vy, tone, life, max: life, s, g, m }); } // m 是拖尾长度
  shards(x, y, n, tone) { for (let i = 0; i < n; i++) this.px(x, y, rnd(-14, 14), rnd(-15, 4), tone, rnd(14, 26) | 0, rnd(6, 12), .7, 2.4); }
  rock(x) { this.fx.push({ k: 'rock', x, y: GY, vx: rnd(-3, 3), vy: rnd(-19, -8), r: rnd(TAU), vr: rnd(-.3, .3), life: 44, max: 44, s: rnd(12, 28) }); }
  ring(x, y, tone, r = 80, sq = 1) { this.fx.push({ k: 'ring', x, y, tone, r, sq, life: 15, max: 15, s: rnd(TAU) }); }
  dust(x, n, y = 0) { for (let i = 0; i < n; i++) this.px(x + rnd(-26, 26), GY + y - 3, rnd(-7, 7), rnd(-2.4, -.3), 'cut', rnd(12, 22) | 0, rnd(5, 10), -.02, 4); }
  thrust(f, x, y, len, hh) { this.fx.push({ k: 'thrust', x: f.x + f.dir * (x + 64), y: GY + f.y + y, dir: f.dir, len: len * .52, h: hh, tone: f.tone, life: 9, max: 9, s: rnd(99) }); }
  slashFx(x, y, a, l, tone) { this.fx.push({ k: 'line', x, y, a, l, tone, life: 14, max: 14 }); }
  streak(x0, x1, y, tone, y1 = y) { Sound.fx(tone === 'blue' ? 'zap' : 'dash', .28, Sound.pan(this, x1), 1.25); this.fx.push({ k: 'warp', x0, x1, y, y1, tone, back: 1, life: 14, max: 14, s: rnd(99) }); } // 残线沿实际的位移画在人物后面
  boom(x, y, r, tone, a = rnd(TAU)) { const big = r > 200; this.hits.push({ name: big ? pick(['slam1', 'slam2']) : pick(['hit1', 'hit2', 'hit3']), beat: big ? BEAT.slam : BEAT.hit, x, y, a, dir: 1, v: 1, s: r / (big ? 300 : 150), tone, t: 0, back: 1 }); this.shards(x, y, Math.min(9, r / 30 | 0), tone); } // 不是拳脚打出来的炸点，垫在人后面
  /* 彩色招式炸开的一团：把一段流体轮廓播一遍。s 是放大倍数，rate 是几帧换一张，fy 压扁，back 为 1 时画在人物后面 */
  puff(name, skin, x, y, s, o = {}) { const life = Math.round(flowLen(name) * (o.rate || 2)); this.fx.push({ k: 'flow', name, skin, x, y, s, rate: 2, fy: 1, rot: rnd(TAU), ...o, life, max: life }); }
  chips(x, y, n, skin) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(5, 19), l = rnd(18, 36) | 0; this.fx.push({ k: 'chip', skin, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 5, r: rnd(TAU), vr: rnd(-.3, .3), s: rnd(7, 22), n: rnd(99), life: l, max: l }); } } // 带颜色的碎块
  cutFx(x, y, a, len, w) { this.fx.push({ k: 'gash', x, y, a, len, w, n: rnd(99), life: 16, max: 16 }); }
  sfxWord(x, y, s, size) { this.pops.push({ x, y, s, size, rot: rnd(-.16, .16), t: 0, max: 34 }); }
  callout(f, s, big) { this.pops = this.pops.filter(q => q.f !== f); this.pops.push({ f, s, big, dir: -f.dir, x: f.x, y: f.y, t: 0, max: big ? 58 : 44 }); } // 招名：竖着弹在出招者身后，不打断战斗
  /* 残影。第一形态只留一圈轮廓：先涂成黑底白边，再把中间挖空；第二形态是一整片颜色 */
  ghost(f, life = 12, d = f.doll) {
    if (d === f.doll && !d.cache) return; const two = f.form === 'b', q = f.ghosts.length > (two ? 9 : 6) ? f.ghosts.shift() : {}; q.cv ||= mkCv(230, 200); const [cv, c] = q.cv; if (two) { c.globalCompositeOperation = 'copy'; c.drawImage(d.render(TRACE[f.hue]), 0, 0); f.ghosts.push({ cv: q.cv, X: d.X, Y: d.Y, dir: d.dir, t: life, max: life, k: 4 }); return; } const [v, x] = HOLLOW, S = d.render(INK, PAPER); c.globalCompositeOperation = 'copy'; c.drawImage(S, 0, 0); d.render(INK);
    x.globalCompositeOperation = 'copy'; x.drawImage(S, 0, 0); x.globalCompositeOperation = 'destination-in'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) x.drawImage(S, a, b); c.globalCompositeOperation = 'destination-out'; c.drawImage(v, 0, 0); f.ghosts.push({ cv: q.cv, X: d.X, Y: d.Y, dir: d.dir, t: life, max: life });
  }
  enter(f, k) { this.arena = { k, f, t: 0, out: 0 }; }
  spawn(k, f, o) { this.ents.push({ k, f, foe: f.foe, t: 0, vx: 0, vy: 0, n: 0, cd: 0, y: 0, d: 0, dir: Math.sign(o.vx || 0), ...o }); }

  /* ---- 出招 ---- */
  begin(f, name, free = 0) {
    const m = f.F.moves[name]; if (!m) return; f.set('move'); f.move = m; f.mname = name; f.mf = 0; f.hitSet = new Set(); f.conn = 0; f.uid = this.uid++; f.buf = {}; f.armor = m.armor ? 2 : 0;
    if (m.type === 's' || m.type === 'x') Sound.cast(f);
    if (!/^(slam|stomp|bomb)$/.test(name)) f.dir = f.foe.x >= f.x ? 1 : -1; if (free) return; if (m.cost) f.energy = Math.max(0, f.energy - m.cost); if (m.type === 'u') this.startCut(f, m.domain ? 'domain' : 'ult'); else if (m.name) this.callout(f, m.name, m.type === 'x');
  }
  startCut(f, k, onEnd) { // 全场冻结，只画动态漫画
    this.bf = null; const o = f.foe, can = k === 'domain' && o.form === 'b' && o.energy >= MAXE && !o.dead, dur = CUTLEN[k]; this.freeze = dur; this.pops = []; delete o.buf.ult;
    this.cut = { f, foe: o, t: 0, dur, k, key: f.id + f.form, seed: rnd(99), onEnd, can, clash: 0, at: can && o.ctrl === 'ai' && Math.random() < [.45, .75, .95][o.ai.lv] ? rnd(.3, .7) * dur | 0 : -1 };
  }
  /* ---- 领域对拼：对方也满能量且已变身，就能在演出里按奥义接招 ---- */
  startClash(f) { Sound.fx('blast', .68); const o = f.foe; o.energy = 0; this.f.forEach(q => { q.mash = 0; q.buf = {}; }); this.clash = { by: f, t: 0, p: 0, v: 0, seed: rnd(99) }; this.shake(26); }
  stepClash() {
    const q = this.clash, { ready, mash, end, step } = CLASH; q.t++; const on = q.t > ready && q.t <= ready + mash && !q.win;
    if (on) { this.f.forEach((f, i) => { if (f.ctrl === 'ai' && Math.random() < [.1, .135, .165][f.ai.lv]) f.mash++; q.v += (i ? -1 : 1) * f.mash * step * .34; if (f.mash) { this.shake(7); Sound.fx('hit' + (q.t % 3), .29, i ? .42 : -.42); } }); q.v *= .74; q.p = clamp(q.p + q.v, -1, 1); }
    this.f.forEach(f => { f.mash = 0; f.buf = {}; }); if (!q.win && (Math.abs(q.p) >= 1 || q.t === ready + mash)) { q.win = q.p > 0 ? this.f[0] : q.p < 0 ? this.f[1] : q.by; q.at = q.t; q.p0 = q.p; Sound.fx('break', .75); this.shake(34); }
    if (q.win) { q.p = lerp(q.p0, q.win === this.f[0] ? 1.25 : -1.25, eOut(seg(q.t - q.at, 0, 22))); if (q.t - q.at >= end) { const w = q.win, l = w.foe; this.clash = null; l.set('idle'); l.inv = 0; this.begin(w, 'i', 1); } }
  }
  canAwaken(f) { return f.form === 'a' && f.energy >= MAXE && this.phase === 'fight' && !f.dead && (['idle', 'walk', 'block'].includes(f.state) || (f.state === 'jump' && f.sf <= 10 && !f.jumps) || (f.state === 'move' && f.move.type === 'n' && f.mf <= 12)); }
  awaken(f) {
    f.energy -= CFG.awakenCost * 100; f.buf = {}; f.keyT = {}; f.y = 0; f.vx = f.vy = 0; f.set('idle'); f.inv = 46;
    this.startCut(f, 'awaken', () => {
      f.awakeT = CFG.awakenSeconds * 60; f.hp = Math.min(CFG.hp, f.hp + CFG.hp * .08); f.hitSet = new Set(); f.conn = 0; f.uid = this.uid++;
      this.erupt(f);
      const o = f.foe; if (Math.abs(o.x - f.x) < 440 && !o.dead && o.state !== 'down') this.hit(f, o, { d: 40, kb: [20, -12], s: 36, stop: 8, heavy: 1, unb: 1 }, { x: f.x, dir: Math.sign(o.x - f.x) || 1, ent: 1 });
    }); this.cut.mid = () => { f.form = 'b'; f.fresh = 600; f.set('move'); f.move = ROAR; f.mname = 'roar'; f.mf = 0; f.doll.pose(f); }; // 画面全盖住的时候换好样子，街道一露出来就是第二形态
  }
  /* 变身落地那一下：身后炸开一团，两圈往外推、一圈贴着地面扫出去，粗电往四面窜 */
  erupt(f) {
    Sound.fx('blast', .64, Sound.pan(this, f.x));
    this.shake(38); this.puff('burst', f.hue, f.x, GY - 180, 3.6, { rate: 1.9, back: 1, gnd: 1 }); this.chips(f.x, GY - 170, 26, f.hue); this.fx.push({ k: 'crackle', x: f.x, w: 900, life: 90, max: 90, s: rnd(99) }, { k: 'volt', x: f.x, y: GY - 180, n: 6, r: 640, skin: f.hue, back: 1, life: 56, max: 56, s: rnd(99) }); for (let i = 0; i < 20; i++) this.rock(f.x + rnd(-420, 420));
    for (const [at, r, n, sq, y] of [[0, 760, 1, .8, 180], [8, 1250, 2, .8, 180], [3, 1000, 1, .2, 0]]) this.fx.push({ k: 'wave', at, r, n, sq, back: 1, skin: f.hue, x: f.x, y: GY - y, life: at + 24, max: at + 24 });
  }
  act(f, a) {
    const b = f.buf, up = !f.grounded, E = f.energy;
    if (a.ult && b.ult && !up) { // I 只放奥义（满能量）；W+I 是必杀（1 格）
      const x = b.ult.u; if (E >= (x ? 100 : MAXE)) { this.begin(f, x ? 'x' : 'i'); return true; } this.deny = { f, t: 50, s: x ? '必杀要 1 格能量' : '奥义要攒满能量' }; delete b.ult;
    }
    if (a.sp && b.sp) { if (up) { if (!f.asp) { f.asp = 1; this.begin(f, 'au'); return true; } } else { this.begin(f, b.sp.u ? 'wu' : b.sp.d ? 'su' : 'u'); return true; } }
    if (a.dash && b.dash && f.F.step) { if (f.st >= f.F.step.st && (!up || f.adash < f.F.step.air)) return this.step2(f); } else if (a.dash && b.dash && f.st >= 25 && (!up || !f.adash)) {
      const m = f.inp.r - f.inp.l; f.ddir = m || f.dir; f.st -= 25; if (up) f.adash = 1; f.set('dash'); f.inv = Math.max(f.inv, 7); f.vx = f.ddir * f.F.dash; f.vy = 0; delete b.dash; this.dust(f.x, 4, f.y); this.ghost(f, 14); this.streak(f.x - f.ddir * 200, f.x + f.ddir * 30, GY + f.y, f.tone); return true;
    }
    if (a.atk && b.atk) { const q = b.atk; const o = f.foe; this.begin(f, up || (f.F.run && !q.u && !q.d && o.state === 'launch' && o.y < -120 && Math.abs(o.x - f.x) < 560) ? 'aj1' : q.u ? 'wj' : q.d ? 'sj' : 'j1'); return true; } // 第二形态：对手浮在空中时，按 J 直接追上去
    if (a.jmp && b.jmp && (!up || f.jumps < 1)) {
      if (up) f.jumps++; f.y = Math.min(f.y, -.01); f.vy = CHARS[f.id].jump * (up ? .9 : 1); const m = f.inp.r - f.inp.l; f.vx = m * (f.F.run ? 9.6 : 6.4);
      if (a.chase) { const o = f.foe; f.dir = o.x >= f.x ? 1 : -1; f.vx = clamp((o.x - f.dir * 112 - f.x) / 12, -9, 12); f.vy = clamp(o.vy - 3 + (o.y - f.y) / 13, -24, -7); this.ghost(f, 14); this.ring(f.x, GY + f.y, f.tone, 80, .3); }
      f.set('jump'); Sound.fx('swing', .17, Sound.pan(this, f.x), .8); delete b.jmp; this.dust(f.x, 6, f.y); return true;
    }
    return false;
  }

  /* ---- 命中结算：返回 0 没中 / 1 打中 / 2 被挡 ---- */
  hit(att, vic, h, src) {
    if (vic.inv > 0 || (vic.state === 'down' && !h.otg) || vic.state === 'getup' || vic.dead || this.phase === 'ko' || this.phase === 'over') return 0;
    const two = att.form === 'b', dir = src.dir || (vic.x >= src.x ? 1 : -1), hx = clamp((src.x + vic.x) / 2, vic.x - 50, vic.x + 50), hy = GY + clamp(src.hy ?? vic.y - 170, vic.y - 260, vic.y - 40), m = vic.move, held = Math.max(5, (h.stop ?? 6) * .8 | 0);
    if (vic.state === 'move' && m.counter && vic.mf >= m.counter[0] && vic.mf <= m.counter[1] && !h.unb) {
      vic.x = clamp(src.ent ? vic.x : att.x - att.dir * 110, 60, STAGE - 60); vic.dir = Math.sign(att.x - vic.x) || 1; Sound.fx('parry', .75, Sound.pan(this, hx)); this.begin(vic, 'cut'); vic.inv = 20; att.stop = 18; this.shake(8); return 2;
    }
    const front = src.ent || (src.x - vic.x) * vic.dir >= -20;
    if ((vic.state === 'block' || vic.state === 'bstun') && front && !h.unb) {
      vic.hp = Math.max(1, vic.hp - h.d * (h.chip ?? (two ? .16 : .12))); vic.st -= h.d * .34 + (two && h.d < 20 ? 2 : 5); vic.vx = dir * Math.min(14, Math.abs(h.kb[0]) * .7 + 3); vic.stop = held; if (!src.ent) att.stop = held; charge(vic, h.d * .1 * CFG.gain); charge(att, h.d * .1 * CFG.gain);
      Sound.fx(vic.st <= 0 ? 'break' : 'block', vic.st <= 0 ? .83 : .56, Sound.pan(this, hx), h.heavy ? .86 : 1.06);
      if (vic.st <= 0) { vic.st = 40; vic.set('hit'); vic.stun = 60; vic.vx = dir * 8; this.sfxWord(vic.x, GY - 340, '破防', 90); this.boom(hx, hy, 170, 'cut'); this.shake(16); }
      else { vic.set('bstun'); vic.stun = h.bs || clamp(h.s * .7, 10, 22); this.fx.push({ k: 'guard', x: vic.x + vic.dir * 48, y: GY + vic.y - 170, dir: vic.dir, tone: vic.tone, life: 10, max: 10 }); this.hits.push({ name: pick(['hit1', 'hit2', 'hit3']), beat: BEAT.hit, x: vic.x + vic.dir * 44, y: src.ent ? hy : clamp(tipOf(att)[1], GY + vic.y - 250, GY + vic.y - 60), a: rnd(-.3, .3), dir: -dir, v: 1, s: h.heavy ? .72 : .5, tone: vic.tone, t: 0 }); this.jolt(hx, hy, dir * (h.heavy ? 12 : 6), 0, 0, 0, 0); this.shake(h.heavy ? 8 : 3); if (vic.grounded) this.puffs(vic.x + dir * 20, dir, h.heavy ? .8 : .5); } return 2;
    }
    if (!h.unb && vic.armor > 0 && (vic.state === 'rush' ? !vic.halt : vic.state === 'move' && m.armor && vic.mf >= m.armor[0] && vic.mf <= m.armor[1])) { Sound.fx('block', .52, Sound.pan(this, hx), .78); vic.armor--; vic.hp = Math.max(1, vic.hp - h.d * .5); vic.flash = 6; vic.stop = 6; if (!src.ent) att.stop = 6; this.ring(hx, hy, vic.tone, 120); return 2; }
    const bf = this.countFlash(att, vic, src); if (bf) { h = bf; } const heavy = h.heavy, fist = !src.ent && !bf && att.state === 'move', stop = Math.round((h.stop ?? 6) * (fist && att.move.type === 'n' ? CFG.stop : 1));
    const up0 = !vic.grounded, ky0 = h.kb[1]; if (!vic.hurtable && !(vic.state === 'down' && vic.cn)) { vic.cn = 0; vic.cdmg = 0; vic.bounced = 0; vic.wear = 0; } vic.cn++; vic.wear += two && h.d < 20 ? .4 : 1; // wear 越高，后面的伤害越打折；第二形态的连打每一下算得轻
    const sc = clamp(1 - .05 * (vic.wear - 1), h.min ?? .3, 1), d = Math.round(h.d * sc * vic.F.tough * (att.F.power || 1)); vic.hp -= d; vic.cdmg += d; att.show = { n: vic.cn, dmg: vic.cdmg, t: 80 };
    charge(att, h.d * (att.move?.cost ? .05 : .36) * CFG.gain); charge(vic, d * .28 * CFG.gain);
    vic.flash = 3; vic.stop = stop; if (!src.ent) att.stop = stop; if (!h.fix) vic.dir = -dir; vic.hitK = heavy ? 2 : hy - GY - vic.y > -150 ? 1 : vic.cn < 2 ? 0 : (vic.hitK + 1) % 3; if (src.ent && heavy) this.shake(h.d > 100 ? 20 : 11);
    const lv = h.lv || (heavy ? 3 : h.lift || h.d >= 34 || fist && !up0 && /^(sj|wj)$/.test(att.mname) ? 2 : 1);
    Sound.impact(this, att, vic, lv, src.kind, bf);
    if (bf) this.blackFlash(att, vic, hx, hy); else if (h.mute) {} else if (fist) { // 拳脚：炸点对准拳头脚尖，对手被顶到拳头前面
      const [tx, ty] = tipOf(att), gap = (tx - att.x) * dir + 14 - (vic.x - att.x) * dir; if (gap > 0 && !h.fix) vic.x += dir * Math.min(36, gap);
      this.smash(att, vic, clamp(tx, vic.x - 46, vic.x + 46), clamp(ty, GY + vic.y - (h.lift ? 236 : 262), GY + vic.y - 26), lv, h.spike ? 1.05 : h.lift ? -1.15 : att.mname === 'sj' ? -.25 : rnd(-.16, .1), dir, h.d < 18 ? .84 : 1); if (heavy && att.move.type === 'n') this.late = { t: stop, n: lv > 3 ? 15 : 9, k: lv > 3 ? .4 : .5 };
    } else { this.smash(att, vic, hx, hy, 1, h.lift || ky0 < -14 ? -.9 : rnd(-.3, .3), dir, heavy ? 1.5 : h.stop < 3 ? .7 : 1); if (heavy) this.shards(hx, hy, 5, att.tone); if (att.id === '2') this.slashFx(hx, hy, rnd(-1.2, 1.2), heavy ? 260 : 150, 'cut'); }
    let [kx, ky] = h.kb; const up = !vic.grounded || vic.state === 'launch';
    if (vic.hp <= 0) { vic.hp = 0; if (this.mode === 'train') vic.hp = CFG.hp; else { vic.dead = 1; ky = Math.min(ky, -15); kx = Math.max(kx, 10); this.ko(att, vic); } }
    if (h.fix && !vic.dead) { vic.stun = Math.max(vic.stun, h.s); return 1; } vic.pinT = 0;
    if (ky || up) {
      vic.set('launch'); vic.stun = h.s; vic.vx = dir * kx; vic.vy = ky || -7; if (vic.y >= 0 && vic.vy > 0) vic.vy *= -.7; vic.y = Math.min(vic.y, -1); vic.wall = h.wall || 0; if (h.wall > 1) vic.bounced = 1; vic.slam = h.slam || 0; vic.vr = h.spin || 0;
      if (!att.grounded && !src.ent && !h.spike && !h.lift) { att.vx = clamp(vic.vx + (vic.x - att.x - dir * 116) / 13, -8, 11); att.vy = clamp(vic.vy + 1.4 + (vic.y - att.y) / 15, -11, -2.6); } // 空中打中后跟住对手，连段才接得上
    } else { vic.set('hit'); vic.stun = Math.max(9, h.s * Math.max(.55, 1 - vic.cn * .018)); vic.vx = dir * kx * 1.5; }
    if (vic.wear >= 20 && !h.unb && !vic.dead) { vic.inv = 70; vic.wall = 0; if (vic.state === 'hit') { vic.set('launch'); vic.vy = -9; vic.y = -1; } } // 连段上限：强制落地，防止无限连
    return 1;
  }
  /* ---- 黑闪：普攻连着打中几下（被挡下的不算，挨打或隔太久就重数），最后一下有几率打出来 ----
     打出来时，这一下按整招伤害的倍数算，这一招剩下的几下不再打，攻击方回一格能量。att.sure 不看几率，直接说打不打得出，「看动作」用 */
  countFlash(att, vic, src) {
    vic.bfN = 0; const m = att.move; if (src.ent || m?.type !== 'n' || att.bfU === att.uid) return 0; att.bfN = this.t - att.bfT < 150 ? att.bfN + 1 : 1; att.bfT = this.t; att.bfU = att.uid; if (att.bfN < TEAR.hits) return 0; att.bfN = 0; return att.sure ?? Math.random() < TEAR.chance ? this.flashHit(att) : 0;
  }
  flashHit(att) { const m = att.move; m.hits.forEach((_, i) => att.hitSet.add(i)); return { d: m.hits.reduce((s, q) => s + q.d, 0) * TEAR.power, kb: [25, -12], s: 46, stop: FLASH.HOLD, heavy: 1, wall: 1, min: .7 }; }
  blackFlash(att, vic, x, y) { this.bf = { x, y, t: 0, s: rnd(99), vic, dir: att.dir }; att.tear = 18; vic.dent = { y: (y - GY - vic.y) / PX, dir: att.dir, a: 9, t: 0, n: FLASH.HOLD }; att.energy = Math.min(MAXE, att.energy + 100); this.callout(att, '黑闪', 1); this.shake(20); }
  stepTear(f) { // 打出黑闪后收住这一拳，剩下的动作不做了；可以马上追上去
    if (!f.grounded) { if (this.air(f, .8)) { f.set('idle'); f.landT = 7; return; } } else f.vx *= .84; if (this.act(f, { sp: 1, ult: 1, dash: 1, jmp: 1, chase: 1 })) return; if (--f.tear <= 0) f.set(f.grounded ? 'idle' : 'jump');
  }
  stepFlash() { // 停顿结束后，碎电还缠着飞出去的人
    const b = this.bf; if (!b) return; const n = ++b.t - FLASH.HOLD, v = b.vic; if (this.freeze > 0) for (const q of this.pops) q.t++; if (n >= 0 && n < 20 && n % 2 === 0) this.fx.push({ k: 'zap', x: v.x + rnd(-46, 46), y: GY + v.y - rnd(40, 230), vx: rnd(-9, 9), vy: rnd(-9, 9), red: n % 6 === 0, life: 11, max: 11, s: rnd(99) }); if (n === 0) { Sound.fx('blast', .87, Sound.pan(this, b.x), .89); this.boom(b.x, b.y, 340, 'ink', b.dir > 0 ? 0 : Math.PI); this.shake(14); this.jolt(b.x, b.y, b.dir * 34, 0, 0, 0, 0); this.puffs(v.x, b.dir, 1.2); } if (n > 20) this.bf = null;
  }
  ko(att, vic) {
    const b = this.bf && !this.bf.t; if (b) att.stop = vic.stop = 2; this.phase = 'ko'; this.pt = 0; this.winner = att; this.late = null; this.drag(20, .3); this.shake(34); this.freeze = b ? FLASH.HOLD : 20; this.koCard = 1; // 黑闪收尾：黑幕一拉开人就飞出去
    Sound.music('battle', .14, .06); if (!b) Sound.fx('blast', .68, 0, .78);
    this.shards(vic.x, GY + vic.y - 160, 9, att.tone); if (!b) { this.hits = []; this.smash(att, vic, vic.x, GY + vic.y - 160, 3, -.2, Math.sign(vic.x - att.x) || att.dir, 1.25); }
  }
  strike(e, h, x0, y0, w, hh, max = 1, cd = 9) {
    if (e.cd > 0) { e.cd--; return 0; } if (e.n >= max) return 0; const o = e.foe, hw = 34; if (!(x0 < o.x + hw && x0 + w > o.x - hw && y0 < o.y - 4 && y0 + hh > o.y - 270)) return 0;
    const r = this.hit(e.f, o, h, { x: e.x, dir: h.fix ? 0 : e.dir || 0, ent: 1, kind: e.k, hy: clamp(y0 + hh / 2, o.y - 250, o.y - 60) }); if (r) { e.n++; e.cd = cd; if (e.f.state === 'move') e.f.conn = Math.max(e.f.conn, r === 1 ? 2 : 1); } return r;
  }

  /* ---- 每帧 ---- */
  tick() {
    this.mark(); this.t++; const q = this.slow > 0 && this.freeze <= 0 ? 1 / this.slowK : 1; this.lens = q; if (this.shk > 0) this.shk = Math.max(0, this.shk * .9 ** q - .25 * q); if (this.deny && --this.deny.t <= 0) this.deny = null; this.dim = Math.max(0, this.dim - .05);
    this.stepBlow(); this.stepFlash(); if (this.freeze > 0) {
      this.freeze--; const c = this.cut; if (!c) return; c.t++; Sound.panel(c); if (c.t === c.dur >> 1) c.mid?.(); if (c.can && !c.clash && (c.t === c.at || (c.foe.ctrl !== 'ai' && c.foe.buf.ult))) { c.clash = 1; this.shake(20); }
      if (this.freeze === 0) { this.cut = null; c.onEnd?.(); if (c.clash) this.startClash(c.f); } return;
    }
    if (this.clash) return this.stepClash();
    if (this.slow > 0) this.slow--;
    this.pt++;
    if (this.phase === 'intro') { Sound.intro(this.pt, this.round === 1); if (this.pt === 96) { this.banner = { s: '开战', t: 0 }; this.shake(16); } if (this.pt > 112) { this.phase = 'fight'; this.pt = 0; } }
    else if (this.phase === 'fight' && this.mode !== 'train' && !this.f.some(f => f.state === 'move' && f.move.type === 'u')) { if ((this.time -= 1 / CFG.speed) <= 0) { const [a, b] = this.f; this.phase = 'ko'; this.pt = 40; this.timeup = 1; Sound.music('battle', .14); Sound.fx('stamp', .65); const ra = a.hp, rb = b.hp; this.winner = Math.abs(ra - rb) < 1 ? null : ra > rb ? a : b; } }
    else if (this.phase === 'ko') { if (this.pt === 90 && this.winner && !this.winner.dead) { this.winner.set('win'); this.winner.vx = 0; } if (this.pt === 170) this.endRound(); }
    if (this.banner && ++this.banner.t > 50) this.banner = null;
    for (const f of this.f) { if (f.ctrl === 'ai') { f.inp = { l: 0, r: 0, u: 0, d: 0 }; if (this.phase === 'fight') think(f, this); } this.step(f); if (this.cut) break; }
    this.bodies(); this.stepEnts(); this.stepFx(); this.stepArena(); for (const f of this.f) this.animate(f); this.camera();
    if (this.mode === 'train') { const [p, d] = this.f; p.energy = MAXE; p.hp = Math.min(CFG.hp, p.hp + 5); if (!d.hurtable && d.sf > 50) d.hp = Math.min(CFG.hp, d.hp + 18); }
  }
  endRound() { const w = this.winner; if (w) w.wins++; if (w && w.wins >= CFG.roundsToWin) { this.phase = 'over'; this.result = { win: w, lose: w.foe }; } else { if (!w) this.round--; const keep = this.f.map(f => f.energy); this.nextRound(); this.f.forEach((f, i) => f.energy = Math.min(200, keep[i])); } }
  camera() {
    const [a, b] = this.f, mid = clamp((a.x + b.x) / 2, W / 2 - 60, STAGE - W / 2 + 60), k = v => 1 - (1 - v) ** (this.lens || 1); this.cam = lerp(this.cam, mid, k(.13)); // 慢放的时候镜头照常走
    const z = this.phase === 'ko' && !this.timeup ? 1.32 : 1; // 平时不缩放，像素才整齐
    this.zoom = lerp(this.zoom, z, k(this.phase === 'ko' ? .05 : .07));
  }
  stepArena() { const a = this.arena; if (!a) return; a.t++; const on = a.f.state === 'move' && a.f.move.big; if (!on && !a.out) a.out = 1; if (a.out && ++a.out > 16) this.arena = null; }
  step(f) {
    const o = f.foe, I = f.inp, g = this; if (f.stop <= 0) for (const k in f.buf) if (--f.buf[k].t <= 0) delete f.buf[k];
    if (f.inv > 0) f.inv--; if (f.pinT > 0) f.pinT--; if (f.fresh > 0) f.fresh--; if (f.flash > 0) f.flash--; if (f.show.t > 0) f.show.t--; f.lag += (f.hp - f.lag) * (f.hurtable ? .012 : .09); f.ghosts = f.ghosts.filter(q => --q.t > 0);
    if (!['block', 'bstun', 'dash', 'blink', 'rush'].includes(f.state) && !(o.hurtable && o.cn)) f.st = Math.min(100, f.st + .5);
    if (f.form === 'b') { if (f.F.regen && !f.dead) f.hp = Math.min(CFG.hp, f.hp + f.F.regen * CFG.hp / 1000); if (g.phase === 'fight' && CFG.awakenSeconds && --f.awakeT <= 0 && ['idle', 'walk'].includes(f.state)) { f.form = 'a'; g.puff('burst', f.hue, f.x, GY - 170, 1.2, { back: 1 }); } if (g.t % 5 === 0 && !f.dead) g.px(f.x + rnd(-84, 84), GY + f.y - rnd(10, 210), 0, rnd(-6, -3), f.hue, 24, rnd(7, 17), -.05, 13); } // 变身后，身边不时有光丝往上走
    if (g.phase === 'fight' && !f.dead) charge(f, CFG.idle / 60 / CFG.speed); if (g.canAwaken(f) && f.keyT.atk && f.keyT.jmp && Math.abs(f.keyT.atk - f.keyT.jmp) <= 7 && g.t - Math.max(f.keyT.atk, f.keyT.jmp) <= 8) { g.awaken(f); return; }
    if (f.stop > 0) { f.stop--; return; } f.sf++; if (f.fold > 0 && f.state !== 'blink') f.fold--; f.spin -= f.vr; const lock = g.phase === 'intro' || g.phase === 'over' || (g.phase === 'ko' && g.pt > 30), face = () => { f.dir = o.x >= f.x ? 1 : -1; }; if (lock) f.buf = {};
    const mx = lock ? 0 : I.r - I.l, any = { ult: 1, sp: 1, dash: 1, atk: 1, jmp: 1 };
    switch (f.state) {
      case 'idle': case 'walk': face(); if (!lock && g.act(f, any)) break; if (I.d && !lock) { f.set('block'); f.vx *= f.F.run ? .6 : 0; break; } if (f.F.run) { g.stride(f, mx); break; } f.vx = mx * f.F.walk * (mx === f.dir ? 1 : .82); f.wph += Math.abs(f.vx) * .035; if (mx && f.state !== 'walk') f.set('walk'); if (!mx && f.state !== 'idle') f.set('idle'); break;
      case 'block': face(); f.vx *= .7; if (g.act(f, any)) break; if ((!I.d || lock) && f.sf > 4) f.set('idle'); break;
      case 'bstun': f.vx *= .86; if (f.sf >= f.stun) f.set(I.d ? 'block' : 'idle'); break;
      case 'jump': { const [a, v] = f.F.run ? [1, 11.5] : [.55, 7.6]; f.vx = clamp(f.vx + mx * a, -v, v); } if (g.act(f, { sp: 1, dash: 1, atk: 1, jmp: 1 })) break; g.air(f, 1); break;
      case 'dash': if (f.sf % 3 === 0) g.ghost(f); f.vx = f.ddir * (f.sf < 11 ? f.F.dash : f.F.dash * .45); if (f.sf >= 7 && g.act(f, { ult: 1, sp: 1, atk: 1, jmp: 1 })) break; if (f.sf >= 15) { if (f.grounded) { f.set('idle'); f.vx = 0; } else { f.set('jump'); f.vx = f.ddir * 5; } } break;
      case 'blink': g.stepBlink(f); break;
      case 'rush': g.stepRush(f); break;
      case 'move': g.stepMove(f); break;
      case 'hit': f.vx *= .87; if (f.sf % 5 === 1 && Math.abs(f.vx) > 3.5) g.puffs(f.x - Math.sign(f.vx) * 6, -Math.sign(f.vx), .34 + Math.abs(f.vx) * .02); if (g.burst(f)) break; if (f.sf >= f.stun) { f.set('idle'); f.cn = 0; } break;
      case 'launch': if (g.burst(f)) break; if (Math.hypot(f.vx, f.vy) > 15 && f.sf % 3 === 0) g.ghost(f, 9); g.air(f, .82 + f.wear * .034); if (o.form === 'b' && f.vy < 0 && f.y < -165) f.vy *= .8; break; // 第二形态打上天的时候不让人飞出画面
      case 'down': f.vx *= .82; if (!f.dead && f.sf >= 24) f.set('getup'); break;
      case 'getup': f.vx = 0; if (f.sf >= 15) { f.set('idle'); f.inv = 14; f.cn = 0; } break;
      default: f.vx *= .8;
    }
    f.x += f.vx; if (f.y > 0) f.y = 0;
  }
  burst(f) { // 挨打时按冲刺：花 1 格能量脱身
    if (!f.buf.dash || f.energy < 100 || f.dead || f.sf < 2 || this.arena) return false; const o = f.foe; Sound.fx('arc', .49, Sound.pan(this, f.x), 1.35); f.energy -= 100; this.ghost(f, 18); this.boom(f.x, GY + f.y - 160, 160, f.tone); f.x = clamp(o.x - o.dir * 180, 60, STAGE - 60); f.y = 0; f.vx = f.vy = 0; f.inv = 32; f.cn = 0; f.buf = {}; f.set('idle'); return true;
  }
  air(f, k) {
    f.vy += GRAV * k; f.y += f.vy; const L = this.camL() + 50, R = this.camR() - 50;
    if (f.state === 'launch' && f.wall && (((f.edge < 0 || f.x <= L + 6) && f.vx < -5) || ((f.edge > 0 || f.x >= R - 6) && f.vx > 5))) { const z = f.wall; Sound.fx('crash', z > 1 ? .72 : .54, Sound.pan(this, f.x)); if (z > 1) { f.vx *= -.12; f.vy = -5; f.spin = f.vr = 0; } else { f.vx *= -.4; f.vy = -15; } f.wall = 0; /* 平A 的最后一下（wall: 2）撞进墙里就顺着滑下来，不再弹起 */ f.stop = 7 + 5 * z; this.shake(12 + 7 * z); this.jolt(f.x, GY + f.y - 150, (f.x < this.cam ? -16 : 16) * (.5 + z), 0, .05, 0, 9); if (z > 1) { this.chips(f.x, GY + f.y - 150, 12, f.foe.hue); for (let i = 0; i < 6; i++) this.rock(f.x + rnd(-60, 60)); } this.hits.push({ name: pick(['slam1', 'slam2']), beat: BEAT.slam, x: f.x + (f.x < this.cam ? -40 : 40), y: GY + f.y - 150, a: 0, dir: f.x < this.cam ? 1 : -1, v: 1, s: .4 + .22 * z, tone: 'cut', t: 0, back: 1 }); this.boom(f.x, GY + f.y - 150, 170, 'ink'); this.fx.push({ k: 'wallcrack', x: f.x < this.cam ? L - 46 : R + 46, y: GY + f.y - 150, z: .6 + .4 * z, life: 60, max: 60, s: rnd(99) }); }
    if (f.y >= 0) {
      const v = f.vy; f.y = 0; f.vy = 0; f.jumps = f.adash = f.asp = 0;
      if (f.state === 'launch' && !f.slam) Sound.fx(v > 14.5 ? 'crash' : 'hit5', .36, Sound.pan(this, f.x), .94);
      if (f.state === 'launch') { this.dust(f.x, 8); for (const s of [-1, 1]) this.puffs(f.x + s * 26, s, clamp(v / 17, .5, 1.1)); if (f.slam) { const k = f.slam; f.slam = 0; f.bounced = 1; f.y = -1; f.vy = -15.5; f.vx *= .3; f.stop = 6; this.crater(f.x, k, f.foe.hue); } else if (v > 14.5 && !f.bounced) { f.bounced = 1; f.y = -1; f.vy = -Math.min(14.5, v * .66); f.vx *= .6; f.stop = 4; this.shake(12); this.jolt(f.x, GY, 0, 16, .03, 0, 3); for (let i = 0; i < 4; i++) this.rock(f.x + rnd(-70, 70)); this.ring(f.x, GY, 'cut', 130, .25); this.fx.push({ k: 'crackle', x: f.x, w: 220, life: 40, max: 40, s: rnd(99) }); } else { f.set('down'); } } else if (f.state === 'jump') { f.set('idle'); f.landT = 7; this.dust(f.x, 4); } return true;
    } return false;
  }
  stepMove(f) {
    if (f.tear > 0) return this.stepTear(f); const m = f.move, n = ++f.mf, o = f.foe, u = f.uid; if (m.step && n === 3) f.vx = f.dir * m.step * 1.5; if (m.rise && n === m.rise[0]) { f.vy = m.rise[1]; f.vx = f.dir * 5; f.y = -1; }
    m.ev?.[n]?.(f, this); if (f.uid !== u || f.state !== 'move') return;
    const own = m.run?.(f, this, n); if (f.uid !== u || f.state !== 'move') return; // 第二形态有几招自己管怎么移动，见 second.js
    if (own) {} else if (m.dive) { if (n < 8) { f.vx = 0; f.vy = -2; f.y += f.vy; } else { f.vx = f.dir * 11; f.vy = 26; f.y += f.vy; if (n % 2 === 0) this.ghost(f); if (f.y >= 0) { f.y = 0; f.jumps = f.adash = f.asp = 0; f.vx = 0; const c = f.conn; this.begin(f, m.dive); f.conn = c; return; } } }
    else if (!f.grounded) { if (m.hang && n < (m.hang > 1 ? m.hang : 18)) { f.vy = Math.min(f.vy * .5, .5); f.vx *= .7; } if (m.big || m.inv?.[1] > 40) { f.vx *= .8; if (m.big || n < m.dur - 14) f.vy = 0; else this.air(f, 1); } else if (this.air(f, m.air ? .8 : 1)) { if (m.air) { f.set('idle'); f.landT = 7; return; } if (m.rise) { f.mf = Math.max(f.mf, m.dur - 12); f.vx = 0; } } } else f.vx *= .84;
    if (m.armor && n % 4 === 0 && n < 26) this.ghost(f); if (m.inv && n >= m.inv[0] && n <= m.inv[1]) f.inv = Math.max(f.inv, 1);
    if (m.hits) for (let i = 0; i < m.hits.length; i++) {
      const q = m.hits[i];
      if (n === q.a - 3) Sound.fx('swing', q.heavy ? .36 : .23, Sound.pan(this, f.x), q.heavy ? .84 : 1.12);
      if (n < q.a || n > q.b || f.hitSet.has(i)) continue; const [bx, by, bw, bh] = q.box, x0 = f.dir > 0 ? f.x + bx : f.x - bx - bw, y0 = f.y + by, hw = o.F.half || 36;
      if (x0 < o.x + hw && x0 + bw > o.x - hw && y0 < o.y - 5 && y0 + bh > o.y - (o.state === 'launch' ? 200 : 280)) { const r = this.hit(f, o, q, { x: f.x, dir: f.dir, hy: y0 + bh / 2 }); if (!r) continue; f.hitSet.add(i); f.conn = Math.max(f.conn, r === 1 ? 2 : 1); if (f.uid !== u || f.state !== 'move' || f.tear) return; }
    }
    const b = f.buf; if (f.F.step && m.type === 'n' && n > 3 && b.dash && !f.grip && this.act(f, { dash: 1 })) return; // 第二形态的平A随时能用 L 收招
    if (m.type === 'n' && n >= m.cc) {
      if (m.next && b.atk && (!m.chain || f.conn > 1) && !((b.atk.u || b.atk.d) && !m.air && f.conn)) { this.begin(f, m.next); return; }
      if (f.conn) { const mod = b.atk && (b.atk.u || b.atk.d) && !m.air && f.mname !== 'wj' && f.mname !== 'sj'; if (this.act(f, { sp: 1, ult: 1, dash: 1, jmp: m.jc, chase: 1, atk: mod })) return; }
    } else if (m.type === 's' && m.cc && n >= m.cc && f.conn && this.act(f, { ult: 1, dash: 1 })) return;
    if (n >= m.dur) f.set(f.grounded ? 'idle' : 'jump');
  }
  bodies() {
    const [a, b] = this.f, still = f => f.pinT > 0 || ['dash', 'blink', 'rush', 'down', 'launch'].includes(f.state); if (!still(a) && !still(b) && Math.abs(a.y - b.y) < 150 && !(a.inv && a.state === 'move') && !(b.inv && b.state === 'move')) { const dx = b.x - a.x, ov = 122 - Math.abs(dx); if (ov > 0) { const s = (dx || (a.side ? -1 : 1)) > 0 ? 1 : -1; a.x -= s * ov * .5; b.x += s * ov * .5; } }
    for (const f of this.f) { const x = f.x; f.x = clamp(clamp(x, 60, STAGE - 60), this.camL() + 50, this.camR() - 50); f.edge = Math.sign(x - f.x); } // edge 记下是不是顶到了画面边上
  }
  stepEnts() {
    for (const e of [...this.ents]) { e.t++; ENT[e.k].step(e, this); Sound.projectile(this, e); }
    for (const a of this.ents) for (const b of this.ents) if (a.f !== b.f && a.k === 'blade' && b.k === 'star' && Math.hypot(a.x - b.x, a.y - b.y) < 110) b.die = 1; // 斩波切掉小弹
    this.ents = this.ents.filter(e => !e.die);
  }
  stepFx() { this.pops = this.pops.filter(q => ++q.t < q.max); for (const p of this.fx) { p.life--; if (p.k === 'px' || p.k === 'rock' || p.k === 'chip') { p.x += p.vx; p.y += p.vy; p.vy += p.k === 'px' ? p.g : .7; p.vx *= .96; if (p.vr) p.r += p.vr; if (p.y > GY + 40 && p.vy > 0) { p.y = GY + 40; p.vy *= -.3; } } } this.fx = this.fx.filter(p => p.life > 0); }

  /* 实战与动作预览共用同一套时序。 */
  animate(f) {
    if (f.stop <= 0) f.tt++; this.hover(f);
    f.doll.pose(f);
    if (f.landT > 0) f.landT--;
    trailStep(f);
  }
}
const ROAR = { type: 's', dur: 34, inv: [0, 30] };

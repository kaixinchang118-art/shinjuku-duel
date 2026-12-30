'use strict';
/* 「看动作」页面。用的就是实战的引擎：对面站一个不还手的人，按写好的顺序替玩家按键，打中、击飞、残影都和实战一样。 */
const FORM = { a: '第一形态', b: '第二形态' };
/* 一段表演：gap 两人隔多远，go 每一步调用一次、t 从 1 数起，len 最多演多久（0 就是演到两个人都站稳） */
const act = (go, gap = 300, len = 0) => ({ go, gap, len }), hold = (f, l = 0, r = 0, u = 0, d = 0) => { f.inp = { l, r, u, d }; };
const tap = (f, k, u = 0, d = 0) => { const I = f.inp; f.inp = { ...I, u, d }; f.press(k, f.game.t); f.inp = I; };
/* 一直按 J 往下接。第一形态挑空以后要先跳起来追，第二形态直接按就会追上去；stop 是接到哪一招为止 */
const mash = (f, stop) => {
  if (f.state === 'jump' && f.foe.state === 'launch' && f.vy > -13 && !f.buf.atk) return tap(f, 'atk'); if (f.state !== 'move' || f.conn < 2 || f.mf < f.move.cc - 2 || f.mname === stop) return;
  if (f.mname === 'wj' && !f.F.run) { if (!f.buf.jmp) tap(f, 'jmp'); } else if (f.move.next && !f.buf.atk) tap(f, 'atk');
};
const blow1 = (f, d, kb, o) => f.game.hit(f.foe, f, { d, kb, s: 26, ...o }, { x: f.foe.x, dir: -1, ent: 1, hy: f.y - (o?.hy || 190) }); // 对面打过来一下
function actList(key) { // [按钮名, 表演, 要先放哪种过场]
  const M = CHARS[key[0]][key[1]].moves, F = CHARS[key[0]][key[1]], two = key[1] === 'b', nm = k => M[k].name || M[k].tag, cast = (k, gap = 430, y = 0) => act((f, t) => { if (t === 1) { if (y) { f.y = y; f.set('jump'); } f.game.begin(f, k, 1); } }, gap);
  const L = [['连段 J', act((f, t) => t === 1 ? tap(f, 'atk') : mash(f), two ? 330 : 128)], ['挑空 W+J', act((f, t) => t === 1 && tap(f, 'atk', 1), two ? 300 : 128)], ['空中连段', act((f, t) => t === 1 ? tap(f, 'atk', 1) : mash(f), two ? 300 : 128)], [(M.stomp ? '砸地' : '扫腿') + ' S+J', act((f, t) => t === 1 && tap(f, 'atk', 0, 1), 150)], ['黑闪', act((f, t) => { f.sure = true; t === 1 ? tap(f, 'atk') : mash(f, 'j3'); }, 128)],
    ['走路', act((f, t) => hold(f, t > 84, t < 62), 700, 150)], [Pad.dash(F) + ' L', two ? act((f, t) => { if (t === 1) tap(f, 'dash'); if (t === 48) tap(f, 'dash'); if (t === 96) { hold(f, 1); tap(f, 'dash'); hold(f); } if (t === 124 && key[0] === '1') tap(f, 'dash', 1); }, 420, 176) : act((f, t) => { if (t === 1 || t === 40) { hold(f, t > 1, t === 1); tap(f, 'dash'); hold(f); } }, 640, 74)],
    [nm('u') + ' U', cast('u')], [nm('wu') + ' W+U', cast('wu', M.wu.inv?.[1] < 11 ? 130 : 380)], [nm('su') + ' S+U', M.cut ? act((f, t) => { if (t === 1) f.game.begin(f, 'su', 1); if (t === 14) blow1(f, 20, [5, 0]); }, 150) : cast('su', 220)], [nm('au') + ' 空中U', cast('au', M.slam ? 190 : 340, -190)], [nm('x') + ' W+I', cast('x', 400)], ['奥义 ' + nm('i') + ' I', cast('i', 400), M.i.domain ? 'domain' : 'ult'],
    ['站姿', act((f, t) => { if (t === 1) f.sf = 200; }, 500, 300)], ['二段跳', act((f, t) => (t === 1 || t === 24) && tap(f, 'jmp'), 500)], ['防御', act((f, t) => { hold(f, 0, 0, 0, t < 70); if (t === 24) blow1(f, 40, [8, 0], { heavy: 1 }); }, 200, 92)], ['受击', act((f, t) => { [1, 30, 60].forEach((k, i) => t === k && blow1(f, 10, [4, 0], { hy: 120 + i * 60 })); if (t === 92) blow1(f, 40, [12, -16], { heavy: 1 }); }, 200)], ['胜利', act((f, t) => t === 1 && f.set('win'), 500, 90)]];
  L.push(['变身 J+K', act((f, t) => { if (t === 1) { f.set('move'); f.move = ROAR; f.mname = 'roar'; f.mf = 0; } }, 330), 'awaken']); return L;
}
const IDLE = act(() => {}, 500, 60);
class Demo {
  constructor(id, form = 'a') { this.id = String(id); this.g = new Game(); this.form = form; this.play(IDLE); }
  play(show) {
    const g = this.g; g.start('train', this.id, 3 - this.id); g.phase = 'fight'; g.half = 420; g.t = 0; const [f, o] = g.f, M = STAGE / 2 - 20;
    this.show = show; this.t = this.rest = 0; this.done = false; this.f = f; f.form = this.form; f.doll.setForm(f.form); f.game = g; f.sure = false; const two = f.F.run && show.gap > 600 ? 40 : 0; f.x = M - show.gap / 2 - two; o.x = M + show.gap / 2 + two; g.cam = STAGE / 2; for (const q of g.f) { q.sf = 1; q.dir = q === f ? 1 : -1; g.animate(q); } g.mark();
  }
  tick() {
    const g = this.g, { f, show } = this, o = f.foe; if (this.done) { g.tick(); return; } if (g.freeze <= 0 && f.stop <= 0 || !this.t) show.go(f, ++this.t); g.tick(); const calm = q => q.state === 'idle' && Math.abs(q.vx) < 1;
    this.rest = calm(f) && calm(o) && !g.ents.length && this.t > 4 ? this.rest + 1 : 0; if (show.len ? this.t >= show.len : this.rest > 12 || this.t > 520) { this.done = true; hold(f); if (f.state !== 'idle') { f.set('idle'); f.y = 0; } }
  }
}
const Gallery = {
  key: '1a', act: -1, slow: 0,
  open() { this.pickKey(this.key); },
  pickKey(k) { this.key = k; this.d = new Demo(k[0], k[1]); this.L = actList(k); this.i = 0; this.act = -1; this.ui(); this.run(); },
  pickAct(i) { this.act = i; if (i >= 0) this.i = i; this.ui(); this.run(); },
  /* 奥义和变身先完整播一遍动态漫画，再看场上的动作 */
  run() {
    Sound.clear();
    this.wait = 22; const [, show, k] = this.L[this.i], d = this.d; d.form = this.key[1]; d.play(show); this.cut = null; if (!k) return this.side();
    const f = d.f, form = f.form; if (k === 'awaken') { f.form = 'a'; f.doll.setForm('a'); d.g.animate(f); } this.cut = { f, foe: f.foe, t: 0, dur: CUTLEN[k], k, key: f.id + form, seed: rnd(99), ...(k === 'awaken' && { mid: () => { d.form = 'b'; d.play(show); }, done: () => d.g.erupt(d.f) }) }; this.side();
  },
  side() { $('#show .side').style.visibility = this.cut ? 'hidden' : ''; },
  ui() { const C = CFG.fighters, F = CHARS[this.key[0]][this.key[1]]; $('#g1').innerHTML = ['1a', '1b', '2a', '2b'].map(k => `<button data-gk="${k}" class="${k === this.key ? 'on' : ''}" aria-pressed="${k === this.key}">${C[k[0]].name} · ${FORM[k[1]]}</button>`).join(''); $('#g2').innerHTML = [['全部轮播', -1], ...this.L.map((a, i) => [a[0], i])].map(([s, i]) => `<button data-ga="${i}" class="${i === this.act ? 'on' : ''}" aria-pressed="${i === this.act}">${Pad.keyed(s, F)}</button>`).join(''); },
  rate() { return (this.slow ? .25 : 1) * (this.cut ? 1 : this.d.g.rate()); }, // 和实战一样快；慢放再除以 4
  tick() { const u = this.cut; if (u) { u.t++; Sound.panel(u); if (u.t === u.dur >> 1) u.mid?.(); if (u.t >= u.dur) { this.cut = null; this.side(); u.done?.(); } return; } this.d.tick(); if (this.d.done && --this.wait <= 0) { if (this.act < 0) this.i = (this.i + 1) % this.L.length; else if (this.L[this.i][2]) return; this.run(); } }, // 奥义和变身单独点开时只播一遍，播完站着，再点一次才重播
  draw(c) {
    if (this.cut) { if (!cutHides(this.cut)) drawScene(c, this.d.g); return drawCut(c, this.d.g, this.cut); }
    const g = this.d.g, s = g.shk, q = () => Math.round(rnd(-s, s) / PX) * PX, name = Pad.keyed(this.L[this.i][0], g.f[0].F); c.fillStyle = INK; c.fillRect(0, 0, W, H);
    c.save(); c.beginPath(); c.rect(0, 0, 840, H); c.clip(); c.translate(-222, 0); drawScene(c, g, q(), q()); c.restore();
    ink(c, 'inkA', 420, 66, Math.max(360, [...name].length * 40 + 160), 92, INK); song(c, name, 420, 65, 34, { align: 'center', ls: 4, out: INK, lw: 7 });
    c.save(); c.translate(-222, 0); drawPops(c, g, 222, 1062); c.restore();
  }
};

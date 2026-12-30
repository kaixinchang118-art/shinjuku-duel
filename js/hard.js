'use strict';
/* 困难电脑。血量、伤害、能量、体力都和玩家一样，也要先看见对手出手、过一会儿才反应得过来。它难在四件事：
   一，看得懂飞过来的东西：把场上每样东西往后推三十几帧，冲、跳、瞬移、挡在心里各走一遍，挑不挨打的那条；
   二，抓空当：对手放完远程收不住手，就打过去。远程放得越勤、越是同一招连着放，它看得越快；
   三，打中了照 COMBO 连满，被挡住就压体力、绕背；
   四，挨打会花能量脱身，攒满就变身、开领域。
   反应快慢、看漏的机会、歇多久在 config.js 的 hard 里调。 */
const AHEAD = 36; // 往后推算几帧

/* 按键：哪个键，上，下，往哪推（1 朝对手，-1 背着对手） */
const TAP = { J: ['atk'], wJ: ['atk', 1], sJ: ['atk', 0, 1], U: ['sp'], wU: ['sp', 1], sU: ['sp', 0, 1], L: ['dash', 0, 0, 1], bL: ['dash', 0, 0, -1], K: ['jmp', 0, 0, 1], nK: ['jmp'], bK: ['jmp', 0, 0, -1], X: ['ult', 1], I: ['ult'] };
const lean = (f, s) => { if (s) f.inp[(f.foe.x >= f.x ? s : -s) > 0 ? 'r' : 'l'] = 1; };
const thumb = (f, g, key) => { const [b, u = 0, d = 0, s = 0] = TAP[key]; f.inp.u = u; f.inp.d = d; lean(f, s); f.press(b, g.t); return 1; };

/* 打中以后怎么接。键是打中的那一招，带 / 的是对手背后快到墙时的接法。都是真人也按得出来的长度，不做一套带走 */
const COMBO = {
  '1a': { j1: ['J J J', 'J J wJ K J J J J', 'J wJ K J J J J'], 'j1/': ['J J J', 'J J J L J J J J', 'J J wJ K J J J J'], wu: ['L J J J J', 'L J J wJ K J J J J'], u: ['L J J J J'], cut: ['L J J'], sj: ['L J J J J', ''], wj: ['K J J J J'], aj1: ['J J J'] },
  '2a': { j1: ['J J J', 'J J wJ K J J J J', 'J wJ K J J J J'], 'j1/': ['J J J', 'J J J U', 'J J wJ K J J J J'], u: ['L J J J J', 'L J J wJ K J J J J'], wu: ['L J J J J', ''], su: ['L J J J'], sj: ['', 'U'], wj: ['K J J J J'], aj1: ['J J J'] },
  '1b': { j1: ['J J J J J', 'J J J J J', 'J wJ J J J J J'], wu: ['', 'L J J J J J J'], su: ['L J J J J J J', ''], u: ['J J J J J J', ''], sj: ['', 'J J J J J J'], wj: ['J J J J J'], aj1: ['J J J J'] },
  '2b': { j1: ['J J J J', 'J J J J', 'J wJ J J J J J'], rush: ['J J J J J', ''], wu: ['', 'L J J J J J'], su: ['L J J J J J', ''], u: ['L J J J J J', ''], sj: ['', 'L J J J J J'], wj: ['J J J J J'], aj1: ['J J J J'] }
};
/* 被挡住以后怎么压：继续打、绕到背后、或者换一招磨体力。空的是收手 */
const PRY = {
  '1a': { j1: ['J'], j2: ['J', 'J', 'sJ'], j3: ['J', 'J', 'wU'], j4: ['wU', 'wU', ''], sj: ['', 'wU'], wu: ['bL', ''], u: ['L'] },
  '2a': { j1: ['J'], j2: ['J', 'J', 'sJ'], j3: ['J', 'U'], j4: ['U', 'sU', ''], sj: ['U', ''], u: ['L', ''], su: ['L', 'bL'], wu: ['L'] },
  '1b': { j1: ['J', 'J', 'wU'], j2: ['wU', 'L', 'L', 'sU'], wj: ['wU', 'L'], sj: ['L', 'wU'], u: ['L'], su: ['L', 'bL'], wu: ['L', 'bL'], aj1: ['J'], aj2: ['L'] },
  '2b': { j1: ['J', 'J', 'sJ'], j2: ['sJ', 'L', 'sU'], sj: ['L', 'sU'], wj: ['L', 'sU'], u: ['L'], su: ['L', ''], wu: ['L'], aj1: ['J'], aj2: ['L'] }
};

/* ---- 往后推算 ---- */
/* 每种飞行物走一帧（直接改 e），再说出这一帧打得到哪：[左, 右, 上, 下]。和 moves.js 的 ENT 对得上，那边改了这里也要改 */
const near4 = (x, a, y0, y1) => [x - a, x + a, y0, y1];
const FLY = {
  blade(e) { e.x += e.vx; return e.t <= 52 && near4(e.x, 50, e.y - 90, e.y + 90); },
  orb(e) { const R = e.r, end = e.burst ? 62 : 54; if (e.t > 14) e.vx *= .965; e.x += e.vx; if (e.t > end) return e.burst && e.t === end + 1 && near4(e.x, 210, e.y - 210, e.y + 210); return e.n < e.ticks && Object.assign(near4(e.x, R * 1.4, e.y - R * 1.6, e.y + R * 1.6), { orb: [e.x, e.y, R, e.ticks - e.n, e.burst] }); }, // orb：会把人吸过去，也会一下接一下地打
  star(e, f) { if (e.home && e.t > 7) { const a = Math.atan2(f.y - 150 - e.y, f.x - e.x); e.vx = lerp(e.vx, Math.cos(a) * 21, .14); e.vy = lerp(e.vy, Math.sin(a) * 21, .14); } e.x += e.vx; e.y += e.vy; return e.y < 0 && near4(e.x, 26, e.y - 26, e.y + 26); },
  blast: e => e.t < 12 && e.n < 1 && [e.x - (e.dir > 0 ? 60 : 640), e.x + (e.dir > 0 ? 640 : 60), -380, 0],
  pillar: e => e.t >= 18 && e.t < 34 && e.n < 2 && near4(e.x, 62, -430, 0),
  spikes(e) { e.x += e.vx; return e.t < 30 && e.n < 1 && near4(e.x, 44, -130, 0); },
  lattice(e, f) { if (e.t < 10) e.x = lerp(e.x, f.x, .12); return e.t < 34 && near4(e.x, 300, -380, 0); },
  bolt(e) { const t = e.t - e.wait - 5; return t >= 0 && t < 7 && e.n < 1 && near4(e.x, 72, -700, 0); },
  quake: e => e.t < 9 && e.n < 1 && near4(e.x, 660, -30, 0), // 只打得到地上的人
  arrow(e, f, g) { if (!e.b) { e.x += e.vx; if (Math.abs(e.x - f.x) < 90 || Math.abs(e.x - g.cam) > g.half - 20) e.b = e.t; return near4(e.x, 60, e.y - 60, e.y + 70); } const t = e.t - e.b; return t > 3 && t < 12 && near4(e.x, 270, -430, 0); },
  hollow(e, f, g) { if (e.t < ENT.hollow.GO) return 0; if (!e.b) { e.x += (e.dir || 1) * 46; if (Math.abs(e.x - f.x) < 184 || Math.abs(e.x - g.cam) > g.half - 90) e.b = e.t; return near4(e.x, 150, -430, 0); } return e.t - e.b < 34 && near4(e.x, 400, -720, 0); },
  abyss(e, f) { if (e.t < 22) e.x = lerp(e.x, f.x, .3); return e.t === 30 || e.t === 54 ? near4(e.x, 250, -430, 0) : e.t === 96 && near4(e.x, 330, -720, 0); }
};
/* 对手这一招接下来会放出什么：把招式表里 from 帧以后的事件在假场地上跑一遍，不碰真的 */
function omen(o, from = o.mf, wait = 0) {
  const L = [], ev = o.move.ev; if (!ev || o.move.type === 'n') return L; let at = 0; const shade = Object.create(o), mute = new Proxy({}, { get: (_, k) => k === 'spawn' ? (kind, f, q) => L.push({ k: kind, t: 0, n: 0, vx: 0, vy: 0, y: 0, dir: Math.sign(q.vx || 0), ...q, at }) : k === 'fx' ? [] : () => 0 });
  for (const n in ev) if (+n > from) { at = n - from + wait; ev[n](shade, mute); } return L;
}
/* 往后 AHEAD 帧里，每一帧哪些地方会挨打。R[k] 是 k 帧以后的几个框 */
function foresee(f, g) {
  const o = f.foe, M = f.ai.M, R = Array.from({ length: AHEAD + 1 }, () => []), put = (k, b, from) => { if (b && k > 0 && k <= AHEAD) { b.from = from; R[k].push(b); } }; // from：这个框是哪样东西的
  const run = (e, at) => { e = { ...e }; for (let k = at + 1; k <= AHEAD; k++) { e.t++; put(k, FLY[e.k]?.(e, f, g), e); } };
  for (const e of g.ents) if (e.f === o && !e.die) run(e, 0);
  if (o.state === 'rush' && !o.halt && o.sf > 5) for (let k = 1, x = o.x; k < 12; k++) { x += o.ddir * 46; put(k, [x - (o.ddir > 0 ? 30 : 116), x + (o.ddir > 0 ? 116 : 30), o.y - 200, o.y], o); }
  if (!M.see) return R; const m = o.move, wait = o.stop;
  for (const e of omen(o)) run(e, e.at + wait); if (M.shot && M.far > 2.2 && M.rep > 1) for (const e of omen(o, 0, m.dur - o.mf + wait)) run(e, e.at); // 老放同一招的，算他还会再放一次
  if (m.hits) m.hits.forEach((q, i) => {
    if (o.hitSet.has(i)) return; const [bx, by, bw, bh] = q.box, hunt = o.form === 'b' && (m.type === 'n' || (o.mname === 'wu' && o.id === '1')); // 第二形态的平A和连着瞬移的那招会自己找人，走是走不掉的
    if (o.id + o.form + o.mname === '1awu' && o.mf < 6) { const c = f.x >= o.x ? 1 : -1, X = fence(g, f.x + c * 122); for (let k = q.a - o.mf; k <= Math.min(AHEAD, q.b - o.mf); k++) put(k, [c > 0 ? X - bx - bw : X + bx, c > 0 ? X - bx : X + bx + bw, by, by + bh], q); return; } // 还没闪过来：先算好他会落在我背后哪里
    for (let k = Math.max(1, q.a - o.mf + wait); k <= Math.min(AHEAD, q.b - o.mf + wait); k++) { const n = m.dive ? Math.max(0, k - Math.max(0, 8 - o.mf)) : 0, X = o.x + o.dir * 11 * n, Y = Math.min(0, o.y + 26 * n); put(k, hunt && Math.abs(o.x - f.x) < 580 ? [-1e5, 1e5, Y + by, Y + by + bh] : [o.dir > 0 ? X + bx : X - bx - bw, o.dir > 0 ? X + bx + bw : X - bx, Y + by, Y + by + bh], q); }
  });
  return R;
}
/* 照 way 这么走会怎样：hit 是几帧以后挨打（一直没事就是 99），by 是被什么打的，land 是第几帧走到 way 的第 n 帧（0 是没走到就挨打了）。
   way(p) 说走到第 p 帧时人在哪、怕不怕打：0 怕，1 打不着，2 霸体（只扛得住 way.arm 下）。和 engine.js 一样算：
   霸体每扛一下，人就原地顿 6 帧；苍每帧把人往里吸，隔 7 帧又打一下，所以霸体冲进苍里很难出来 */
function path(f, R, way, n = 99) {
  const w = f.F.half || 36, took = new Map(); let arm = way.arm || 0, rest = 0, p = 0, drag = 0, land = 0;
  for (let k = 1; k <= AHEAD; k++) {
    if (k > rest && ++p === n) land = k; if (!R[k].length) continue; const [X, y, m] = way(p); if (m === 1) continue;
    for (const b of R[k]) {
      if (b.orb) { const [ox, oy, r] = b.orb, dx = ox - X - drag, D = Math.hypot(dx, oy - y + 150); if (D < r * 6) drag += Math.sign(dx) * Math.min(Math.abs(dx), (1 - D / (r * 6)) * r * .1375 + 1.2); }
      const x = X + drag; if (b[0] >= x + w || b[1] <= x - w || b[2] >= y - 4 || b[3] <= y - 270) continue; const q = took.get(b.from); if (q && (q.till > k || q.n < 1)) continue;
      if (m !== 2 || --arm < 0) return { hit: k, by: b.from, land }; took.set(b.from, { till: k + 7, n: b.orb ? (q ? q.n : b.orb[3]) - 1 : 0 }); rest = k + 6;
    }
  } return { hit: 99, by: null, land };
}
const struck = (f, R, way) => path(f, R, way).hit;

/* 各种走法。k 从 1 数起，1 就是按下去的这一帧。s 是往哪边（1 右，-1 左）。无敌和霸体的帧数、跑多远，和 moves.js、second.js 对得上 */
const fence = (g, x) => clamp(clamp(x, 60, STAGE - 60), g.camL() + 50, g.camR() - 50);
const sink = (y, v, k) => Math.min(0, y + v * k + .49 * k * (k + 1)); // 从高度 y、速度 v 落 k 帧
const span = (k, a, b, m = 1) => k >= a && k <= b ? m : 0;
const flank = (f, g, gap) => { const o = f.foe; return fence(g, o.x + (Math.sign(o.x - f.x) || f.dir) * gap); }; // 对手身后 gap 远的地方，负的是身前
const WAY = {
  stay: (f, g) => k => [f.grounded ? f.x : fence(g, f.x + f.vx * k), f.grounded ? 0 : sink(f.y, f.vy, k), k < f.inv ? 1 : 0],
  walk: (f, g, s) => k => [fence(g, f.x + s * (f.F.walk || 9) * k), 0, k < f.inv ? 1 : 0],
  jump: (f, g, s, again = 99) => { const J = CHARS[f.id].jump, v = f.F.run ? 10.8 : 7.4; return k => { let y = sink(Math.min(f.y, -.01), f.grounded ? J : J * .9, Math.min(k, again) - 1); if (k > again) y = sink(y, J * .9, k - again); return [fence(g, f.x + s * v * k), y, k < f.inv ? 1 : 0]; }; },
  L(f, g, s = f.foe.x >= f.x ? 1 : -1) {
    const o = f.foe, S = f.F.step; if (!S) return k => [fence(g, f.x + s * f.F.dash * (Math.min(k, 11) + .45 * clamp(k - 11, 0, 4))), f.y < 0 && k > 15 ? sink(f.y, 0, k - 15) : f.y, span(k, 1, 7)];
    const to = (o.x - f.x) * s; if (S.k === 'blink') { const x = to > 0 && to < 640 ? flank(f, g, 120) : fence(g, f.x + s * S.far); return k => [k < 4 ? f.x : x, 0, span(k, 1, 10)]; }
    const run = to > 0 && to < S.far + 60 ? Math.min(to + 207, 640) : S.far, end = 4 + run / S.v, w = k => [fence(g, f.x + s * Math.min(run, Math.max(0, k - 3) * S.v)), f.y, k < 5 ? 1 : k <= end ? 2 : 0]; w.arm = 3; return w;
  },
  J: (f, g) => { const x = flank(f, g, -115); if (f.form === 'a') return k => [f.x, 0, 0]; if (f.id === '1') return k => [k < 2 ? f.x : x, 0, span(k, 2, 6)]; const w = k => [k < 2 ? f.x : lerp(f.x, x, Math.min(1, (k - 1) / 5)), 0, span(k, 2, 11, 2)]; w.arm = 2; return w; },
  U: f => { const w = k => [f.x, 0, f.id + f.form === '2b' ? span(k, 3, 15, 2) : 0]; w.arm = 2; return w; },
  wU: (f, g) => { const x = flank(f, g, 122), two = f.form === 'b'; return f.id === '1' ? k => [k < 7 ? f.x : x, 0, span(k, 2, two ? 51 : 14)] : k => [f.x, 0, two ? span(k, 2, 11) : 0]; },
  sU: f => { const key = f.id + f.form, w = k => [f.x, 0, key === '1a' ? span(k, 3, 29) : key === '1b' ? span(k, 2, 13) : span(k, 3, key === '2a' ? 21 : 25, 2)]; w.arm = 2; return w; },
  X: f => { const n = f.F.moves.x.inv[1] + 1; return k => [f.x, 0, span(k, 2, n)]; }
};
/* 对手还有几帧动不了，0 是随时能动 */
function busy(o) {
  const m = o.move, u = o.sf; switch (o.state) {
    case 'move': return o.stop + Math.max(0, (o.form === 'b' && m.type === 'n' ? Math.max(4, o.mf + 1) : o.conn && m.cc ? Math.max(m.cc, o.mf + 1) : m.dur) - o.mf);
    case 'dash': return Math.max(0, 7 - u); case 'blink': return Math.max(0, 5 - u); case 'rush': return o.halt ? Math.max(0, 3 - u + o.halt) : 8;
    case 'hit': return o.stop + Math.max(0, o.stun - u); case 'launch': { const a = .98 * (.82 + o.wear * .034); return o.stop + (Math.sqrt(Math.max(0, o.vy * o.vy - 2 * a * o.y)) - o.vy) / a | 0; } default: return 0;
  }
}

/* 对手还有几帧打不着：身上的无敌，加上招式自带的无敌和反击 */
function veil(o) { const m = o.state === 'move' ? o.move : 0, till = q => q && o.mf <= q[1] ? q[1] - o.mf + 1 + o.stop : 0; return Math.max(o.inv, m ? till(m.inv) : 0, m ? till(m.counter) : 0); }

/* ---- 看对手 ---- far 是最近招式放得多勤，每放一次加一点，自己慢慢消下去；rep 是同一招连着放了几次，越重复看得越快；see 是这一招看清了没有 */
function watch(f, g) {
  const a = f.ai, o = f.foe, M = a.M ||= { uid: -1, far: 0, rep: 0, wit: 0, shot: 0, slip: 0, style: 0 }, H = CFG.hard; M.far *= .9975;
  if (o.state === 'move' && o.uid !== M.uid) {
    M.uid = o.uid; M.shot = o.move.type !== 'n' && o.move.type !== 'u'; if (M.shot) { M.rep = M.last === o.mname ? M.rep + 1 : 1; M.far += M.rep > 1 ? 1.2 : .8; M.last = o.mname; M.at = g.t; } const k = M.shot ? M.far : 0; // shot：放的是招式，不是拳脚
    M.wit = Math.max(4, H.react + rnd(-2, 3) - k * 1.3 - (k && Math.min(4, M.rep - 1) * 2.5)); M.slip = Math.random() < H.miss * Math.max(.2, 1 - k * .25); M.style = Math.random();
  }
  M.see = o.state === 'move' && o.mf >= M.wit && !M.slip; return M;
}

/* ---- 连段 ---- 照 a.seq 往下按：能按的时候按下一个，按上了再换后面那个 */
const script = (a, s) => { const L = s ? s.split(' ') : []; if (Math.random() < CFG.hard.miss * 2) L.length = Math.min(L.length, 1 + rnd(3) | 0); a.seq = L.length ? { L, i: 0, at: 0 } : null; }; // 有时候会接漏，打到一半就断了
function chain(f, g) {
  const a = f.ai, o = f.foe, m = f.move, S = f.state, two = f.form === 'b'; if (f.tear > 0) a.seq = null; // 打出黑闪，人飞远了，这一套就到这里
  const q = a.seq; if (!q) return 0; const L = q.L;
  if (q.at) { if (f.uid !== q.u || S !== q.s || f.sf < q.sf) { q.i++; q.at = 0; } else if (g.t - q.at > 16 + (f.stop || 0)) { a.seq = null; return 0; } else { q.sf = f.sf; lean(f, TAP[L[q.i]][3]); return 1; } }
  const k = L[q.i]; if (!k || o.dead || (!o.hurtable && !(o.state === 'down' && o.cn)) || o.inv > 0) { a.seq = null; return 0; }
  if (!((S === 'idle' || S === 'walk' || S === 'jump' || S === 'block') || (S === 'dash' && f.sf >= 6) || (S === 'blink' && f.sf >= 4) || (S === 'rush' && f.halt && f.sf - f.halt >= 2) || (S === 'move' && f.stop <= 0 && f.conn && f.mf >= (m.cc || m.dur) - 1))) return 1;
  const d = Math.abs(o.x - f.x); if (/J$/.test(k) && d > (two ? 600 : f.grounded ? 225 : 250)) { if (two || !f.grounded || S === 'dash' || f.st < 25 || d > 440 || busy(o) < 15) { a.seq = null; return 0; } L.splice(q.i, 0, 'L'); return chain(f, g); } // 够不着：还来得及就补一个冲刺，来不及就算了
  if (k === 'L' && f.st < (f.F.step?.st || 25)) { a.seq = null; return 0; } thumb(f, g, k); q.at = g.t; q.u = f.uid; q.s = S; q.sf = f.sf; return 1;
}
/* 自己正在出招：打中了挑一套接，被挡住了想办法撬开 */
function onward(f, g) {
  const a = f.ai, o = f.foe, two = f.form === 'b', key = f.id + f.form, name = f.state === 'rush' ? 'rush' : f.mname, m = f.move, tag = f.uid * 4 + (f.state === 'rush' ? 3 : f.conn);
  if (f.state === 'move' && f.conn > 1 && o.inv > 8 && !o.hurtable && o.state !== 'down' && f.stop <= 0 && !f.grip && (two && m.type === 'n' ? f.mf > 3 : f.mf >= m.cc) && f.st >= 25) return thumb(f, g, 'bL'); // 对手花能量脱身了：别把这一套打完，先撤开
  if (f.state === 'rush' ? !f.struck : !f.conn) return;
  if (f.state === 'move' && f.conn > 1 && f.energy >= 100 && f.stop <= 0 && f.mf >= m.cc && o.hp <= 120 && o.hurtable && a.hit !== tag) { a.hit = tag; return thumb(f, g, 'X'); } // 差一点就赢：直接用必杀收
  if (a.hit === tag) return; const room = f.dir > 0 ? Math.min(STAGE - 60, g.camR() - 50) - o.x : o.x - Math.max(60, g.camL() + 50);
  if (o.hurtable && (f.conn > 1 || f.state === 'rush')) { a.hit = tag; const T = COMBO[key], L = room < 330 && T[name + '/'] || T[name]; if (L) { script(a, pick(L)); if (name === 'u' && f.id === '2' && f.form === 'a' && Math.abs(o.x - f.x) > 430) script(a, pick(['L L J J J J', 'L U L J J J J'])); chain(f, g); } return; }
  if (f.conn === 1 && f.stop <= 0 && f.mf >= (m.cc || m.dur) - 1) { a.hit = tag; const k = pick(PRY[key][name] || ['']); if (k && !(k === 'L' && !f.F.run && f.st < 40)) thumb(f, g, k); }
}
/* 挨打了：花一格能量脱身。第二形态的一套很疼，早点走；自己快能变身就先忍着 */
function escape(f, g) {
  const a = f.ai, o = f.foe, M = a.M; if (f.cn < (a.cn || 0) || !a.cn) { const p = (o.form === 'b' ? .9 : M.far > 2.2 ? .8 : .5) * (f.form === 'a' && f.energy >= 230 && f.hp > CFG.hp * .25 ? .3 : 1); a.out = Math.random() < p ? 2 + rnd(3.9) | 0 : 99; } a.cn = f.cn;
  if (f.energy >= 100 && !g.arena && f.cn >= a.out && f.stop <= 0 && f.sf >= 2 && (busy(o) >= 6 || f.cn > a.out + 3)) thumb(f, g, 'L');
}

/* ---- 躲 ---- t 是原地不动的话几帧后挨打。每条路走一遍，剩下不挨打的里面挑一条；离得还早就先等等，看有没有更好的时机 */
function evade(f, g, R, t, d, by) {
  const o = f.foe, a = f.ai, M = a.M, E = f.energy, key = f.id + f.form, s = o.x >= f.x ? 1 : -1, up = !f.grounded, B = busy(o), hot = M.shot && (B > 13 || M.far > 2.2), C = [], look = Math.min(AHEAD, t + 14), S = M.style, still = f.state !== 'dash' && f.state !== 'blink', bad = f.st < (o.form === 'b' ? 34 : 24);
  const go = (k, v, way = WAY[k](f, g)) => { const q = path(f, R, way); if (q.hit > look && !(way.arm && q.by?.k === 'orb' && q.hit < 31)) C.push([v + rnd(-.7, .7), k]); }, lung = still && f.st >= (f.F.step?.st || 25);
  if (up) { if (lung && f.adash < (f.F.step?.air || 1)) { go('L', 4); if (!f.F.run) go('bL', 2, WAY.L(f, g, -s)); } if (f.jumps < 1) go('nK', 2.5, WAY.jump(f, g, 0)); }
  else {
    if (key === '1a') { if (hot || B > 13) go('wU', hot ? 6 : 4); if (t > 2 && t < 24) go('sU', (d < 330 ? 4 : 1) + (S > .7 ? 3 : 0)); }
    if (key === '1b') { if (lung) go('L', S > .5 ? 6.5 : 5); if (hot || bad) go('wU', d > 540 ? 7.5 : 5.5); if (d < 555 && B > 5) go('J', 6); if (d < 270) go('sU', 3); }
    if (key === '2a' && d < 240 && t > 2) go('sU', 3.5);
    if (key === '2b') { if (lung && by.burst) go('bL', 8, WAY.L(f, g, -s)); if (d < 565 && t > 1) go('J', 5.5); if (d < 520 && lung) go('L', 6); if (d < 230) go('wU', 4); if (d < 640 && (M.shot || bad) && o.grounded) go('sU', 5); }
    if (E >= 100 && M.shot && d < 640 && f.form === 'a' && (o.hp < 150 || (E < 215 && S < .3))) go('X', 7);
    if (!f.F.run && lung) { go('L', d > 210 ? 4.6 : 4); go('bL', by.burst ? 6 : d < 260 ? 2.4 : 1.4, WAY.L(f, g, -s)); }
    if (still) { go('+', 3, WAY.walk(f, g, s)); go('-', 1, WAY.walk(f, g, -s)); go('K', S < .45 ? 4 : 3, WAY.jump(f, g, s)); go('KK', S < .35 ? 4.6 : 2.6, WAY.jump(f, g, s, 12)); }
  }
  C.sort((x, y) => y[0] - x[0]); const c = C[0]; if (!c && (up || t > 3)) return 0;
  if (c && c[0] >= (t > 9 ? 4 : t > 4 ? 2.4 : bad ? 0 : 1.8)) { const k = c[1]; if (k === '+' || k === '-') { lean(f, k === '+' ? 1 : -1); return 1; } a.again = k === 'KK' ? g.t + 11 : 0; return thumb(f, g, k === 'KK' ? 'K' : k); }
  if (t > 3 || up) return 0; if (by.burst) return thumb(f, g, 'K'); // 最大输出·苍会一直打到体力见底，挡不得：跳起来让它打飞，反而出得来
  if (!bad) { f.inp.d = 1; a.guard = 4; return 1; } return 0;
}
/* 刚挡完一串、刚起身，对手还贴着：一直挡下去体力会见底，用带无敌或霸体的招抢回来 */
function wrest(f, g, d) { const L = { '1a': d < 330 ? ['sU', 'sU', 'wU'] : ['wU'], '2a': f.energy >= 100 && f.energy < 215 ? ['sU', 'sU', 'X'] : ['sU', 'sU', 'bL'], '1b': f.st >= 18 ? ['wU', 'L', d < 270 ? 'sU' : 'L'] : ['wU'], '2b': ['J', 'J', 'J', d < 230 ? 'wU' : 'sU'] }[f.id + f.form]; return thumb(f, g, pick(L)); }

/* 五条悟有两招光看框躲不开，只能记住怎么接，而且越早越好。
   W+U 先瞬移到背后再打，走不开，挡着也会被绕：键是自己的形态加他的形态，值是到他第几帧为止用哪招。
   第二形态的苍又大又吸人，挨上一下就会被下一个接着锁住，体力也挡不起。宿傩变身后可以扑上去一拳、马上用冲撞取消：两下霸体再加三下霸体，正好穿过苍撞到人，离得越远越来得及。
   来不及的话，有一格能量就用必杀打断，没有就向后冲开 */
const TURN = { aa: [[8, 'sU'], [10, 'L']], ba: [[3, 'sJ'], [8, 'sJ sU wU'], [10, 'L']], ab: [[5, 'sU'], [7, 'L']], bb: [[3, 'bL'], [7, 'L']] };
function turn(f, g, d) {
  const o = f.foe, M = f.ai.M, two = f.form === 'b', n = o.mf; if (o.id !== '1' || o.state !== 'move' || !M.see || !f.grounded) return 0; let k;
  if (o.mname === 'wu') { const q = TURN[f.form + o.form].find(q => n <= q[0]); k = q && pick(q[1].split(' ')); }
  else if (o.mname === 'u' && o.form === 'b' && two && d < 575 && f.st >= 25 && n <= 7 + Math.max(0, d - 390) * .06) { if (d > 390 && n < 6) return 1; f.ai.then = 'L'; k = 'J'; }
  else if (o.mname === 'u' && o.form === 'b' && n < 13 && d < 640) {
    const s = o.x >= f.x ? 1 : -1, room = Math.abs(fence(g, f.x - s * 500) - f.x);
    k = f.energy >= 100 && f.energy < 215 && M.rep > 1 && (two || d < 560) ? 'X' : room < 220 ? (d < 540 ? 'J' : 'sU') : d > 520 ? pick(two ? ['sU', 'bL'] : ['K', 'bL']) : 'bL';
  }
  return k && !(k.endsWith('L') && f.st < 25) ? thumb(f, g, k) : 0;
}

/* ---- 抓空当 ---- 对手收不住手，或者人在天上挡不了，够得着、路上又撞不着东西，就打 */
function punish(f, g, R, d) {
  const o = f.foe, M = f.ai.M, E = f.energy, key = f.id + f.form, B = busy(o), air = o.state === 'jump' || o.hurtable, spam = M.shot && M.see && M.far > 2.2 && M.rep > 1 && !o.move.inv && !o.move.counter, C = [], up = !f.grounded, lung = f.state !== 'dash' && f.state !== 'blink' && f.st >= (f.F.step?.st || 25);
  if (o.state === 'down' || o.state === 'getup' || veil(o) > 32 || (o.state === 'move' && !M.see && !o.hurtable) || !(B > 3 || air)) return 0; const V = veil(o);
  const go = (k, v, reach, n, more = 3, safe = n = Math.ceil(n)) => { // n 是第几帧打中他，safe 是撑到第几帧就算放出来了（飞行物放出来以后，自己挨打也不会收回）
    if (d > reach) return; const q = path(f, R, up ? WAY.stay(f, g) : WAY[k](f, g), safe), N = n + q.land - safe; if (!q.land || V >= N || !(B >= N || (air && !o.hurtable) || spam)) return;
    const fair = q.hit > N + more; if (fair || (q.by.k === 'orb' || q.by.k === 'star')) C.push([v + rnd(-1, 1) - (fair ? 0 : 3), k]); // 被苍、星星蹭一下换他吃一套，划得来
  }, cash = E >= 100 && (o.hp < 150 || (spam && E < 215)); // cash：能量该不该现在花在必杀上
  if (up) { if (f.F.run) go('J', 9, 590, 6); else if (d < 205 && o.y < f.y + 255) go('J', 8, 205, 6); }
  else if (key === '1a') { go('J', 10, 200, 6); go('wU', spam ? 9 : 7.5, 1200, 13, 1); if (lung) go('L', 6, 390, 17); if (cash) go('X', 8, 690, 13); }
  else if (key === '2a') { go('J', 10, 200, 5); if (lung) go('L', 7, 400, 16); if (o.y > -200) go('U', 7.5, 900, 11 + Math.max(0, d - 229) / 24 | 0, 0, 11); if (d > 230) go('wU', d > 430 ? 9 : 5, 720, 30, 0, 12); if (cash) go('X', 8.5, 780, 12); }
  else if (key === '1b') { go('J', 10, 555, 6, 9); go('wU', d > 555 ? 9 : 8, 1200, 9); if (lung) go('L', 8, 640, 10, 6); }
  else { go('J', 10, 565, 7, 9); if (lung) go('L', 9, 620, 5 + (Math.max(0, d - 116) / 46 | 0), 9); if (o.grounded) go('sU', 8, 660, 20, 0, 19); go('U', d > 440 ? 7.5 : 3, 737, 17 + 6 * Math.max(0, Math.round((d - 170) / 165)), 0, 13); if (cash) go('X', 11, 1200, 27 + d / 38, 0, 27); }
  if (!C.length) return 0; C.sort((x, y) => y[0] - x[0]); return thumb(f, g, C[0][1]);
}

/* ---- 一步 ---- */
function hunt(f, g) {
  const a = f.ai, o = f.foe, I = f.inp, M = watch(f, g), S = f.state, two = f.form === 'b', dx = o.x - f.x, d = Math.abs(dx), s = dx >= 0 ? 1 : -1; if (o.dead) return;
  if (f.hurtable) { a.seq = null; a.guard = 0; a.sore = 1; return escape(f, g); } a.cn = 0; if (a.sore) { a.sore = 0; if (d < 600 && o.state === 'move') a.guard = 9; }
  if (S === 'bstun') { I.d = 1; a.seq = null; a.guard = 6; a.rise = 1; return; } if (S === 'down' || S === 'getup') { a.seq = null; a.mv = 0; a.rise = 1; return; }
  if (a.then) { const k = a.then; a.then = 0; if (S === 'move') return thumb(f, g, k); } // 上一步定好的取消
  if (S === 'move' || S === 'rush') { if (!chain(f, g)) onward(f, g); return; } if (chain(f, g)) return;
  const calm = S === 'idle' || S === 'walk' || S === 'block', up = !f.grounded; if (!(calm || S === 'jump' || (S === 'dash' && f.sf >= 6) || (S === 'blink' && f.sf >= 4))) return;
  if (a.again && g.t >= a.again) { a.again = 0; if (up && f.jumps < 1) return thumb(f, g, 'K'); }
  if (f.energy < MAXE) a.hold = 0; else if (calm) { // 攒满了：变身，或者开领域。对方也快满了就先等等，好和它对拼
    const wait = two && o.form === 'b' && o.energy >= 190 && o.energy < MAXE && f.hp > CFG.hp * .2 && ++a.hold < 300; if (!wait && Math.random() < .2) { if (two) return thumb(f, g, 'I'); if (d < 560 && o.grounded && Math.random() < .12) return thumb(f, g, 'I'); thumb(f, g, 'J'); return thumb(f, g, 'nK'); }
  }
  const R = foresee(f, g), { hit: t, by } = path(f, R, WAY.stay(f, g)); if (turn(f, g, d) || punish(f, g, R, d) || (t < 99 && evade(f, g, R, t, d, by))) return;
  if (a.rise) { a.rise = 0; if (calm && d < 340 && o.inv < 6 && o.state !== 'down' && o.state !== 'getup' && Math.random() < (f.st < 50 ? .95 : .5)) return wrest(f, g, d); }
  if (a.guard > 0) { a.guard--; if (!up) { I.d = 1; return; } } if (up) return aloft(f, g, d); if (S === 'dash' || S === 'blink') return arrive(f, g, d);
  if (o.state === 'down' || o.state === 'getup' || o.inv > 2) return hover2(f, g, d); roam(f, g, R, d, s, M);
}
/* 人在空中 */
function aloft(f, g, d) {
  const o = f.foe, R = Math.random(); lean(f, 1); if (f.F.run) { if (d < 600 && R < .3) thumb(f, g, 'J'); else if (R < .04) thumb(f, g, 'U'); return; }
  if (d < 195 && f.vy > -9 && R < .4) return thumb(f, g, 'J'); if (f.id === '2' && d > 60 && d < 200 && f.y < -110 && o.grounded && R < .12) return thumb(f, g, 'U'); if (f.id === '1' && d > 150 && d < 460 && f.vy > -4 && R < .06) thumb(f, g, 'U');
}
/* 冲刺、瞬移刚到：接着出手 */
function arrive(f, g, d) { const R = Math.random(), o = f.foe; if (o.inv > 3 || o.state === 'down' || o.state === 'getup') return; if (f.F.run) { if (d < 555) thumb(f, g, R < .8 ? 'J' : f.id === '1' ? 'wU' : 'wJ'); return; } if (d < 200) thumb(f, g, R < .7 ? 'J' : R < .85 ? 'wJ' : 'sJ'); }
/* 对手倒地、刚起身，或者刚花能量脱身：无敌的时候打不着他，他却能动。先架好，卡着无敌结束的那一下出手 */
function hover2(f, g, d) {
  const a = f.ai, o = f.foe, I = f.inp, T = o.state === 'down' ? 24 - o.sf + 29 : o.state === 'getup' ? 15 - o.sf + 14 : o.inv, two = !!f.F.run, want = two ? 300 : 165, n = f.id === '1' ? 6 : two ? 8 : 5, down = o.state === 'down' || o.state === 'getup'; if (T > (a.T || 0)) a.oki = Math.random(); a.T = T;
  const far = d > (o.F.run ? 590 : 330); if (far || (T > 16 && down)) { if (d > want + 30) { lean(f, 1); if (!two && d > want + 230 && f.st > 60) thumb(f, g, 'L'); } else if (d < want - 60) lean(f, -1); return; } // 够不着就不用防，先靠过去
  if (T <= n + 1 && a.oki < .5 && d < (two ? 555 : 200) && o.state !== 'move') return thumb(f, g, 'J'); if (f.id === '1' && T <= 13 && T > 9 && a.oki > .82) return thumb(f, g, 'wU'); I.d = 1; a.guard = a.oki < .5 ? 2 : 14;
}
/* 平常：走过去、冲过去、跳过去、放一招，或者架着等。每拿一次主意，中间都歇一会儿，好让人有机会出手 */
function roam(f, g, R, d, s, M) {
  const a = f.ai, o = f.foe, I = f.inp, two = !!f.F.run, one = f.id === '1', clear = way => struck(f, R, way) > 24, q = Math.random(), shy = !two && o.form === 'b', H = CFG.hard.rest; // shy：对手变身了自己还没有
  if (M.see && veil(o) > 7 && d < 420) { I.d = 1; return; } // 他这会儿打不着，别往上撞
  if (a.cd > 0) { a.cd--; if (a.mv === 1 && clear(WAY.walk(f, g, s)) && d > (two ? 200 : 150)) lean(f, 1); else if (a.mv === 2) lean(f, -1); else if (a.mv === 3) I.d = 1; return; }
  const act = (k, cd = H) => { a.cd = cd * rnd(.6, 1.4) | 0; a.mv = q < .5 ? 0 : 3; return thumb(f, g, k); }, move = (m, n) => { a.mv = m; a.cd = n * rnd(.7, 1.3) | 0; if (m === 1) lean(f, 1); else if (m === 2) lean(f, -1); else if (m === 3) I.d = 1; }, dash = (k, n) => f.st >= 45 && clear(WAY.L(f, g, k === 'L' ? s : -s)) ? act(k, n) : move(1, 8);
  const wary = !one && o.form === 'b' && M.last === 'u' && M.rep > 1 && g.t - M.at < 80; if (wary && q < .5) return d < 620 ? move(2, 8) : move(d > 740 ? 1 : 0, 8); // 他在一个接一个放大苍：别老往里撞，有一半时候退到够不着的地方等
  if (two) {
    if (d < 550) { if (q < .4 && clear(WAY.J(f, g))) return act('J'); if (q < .5) return dash('L', 4); if (q < .55) return act(one ? 'wU' : 'sU'); if (q < .61) return act('U'); if (q < .8) return wary ? move(2, 10) : move(3, H * 1.2); if (q < .9) return move(2, 10); return d > 300 ? move(1, 10) : act('K'); }
    if (wary) return q < .75 && d < 650 ? act('sU') : move(1, 12); if (q < .16) return dash('L', 4); if (q < .28) return act('U'); if (q < .34 && !one && d < 650) return act('sU'); return move(1, 12);
  }
  if (d < 205) { if (q < (o.state === 'block' ? .6 : .46)) return act('J'); if (q < .54) return act('sJ'); if (q < .6) return act('wJ'); if (q < .66) return act('sU'); if (q < .78) return dash('bL', 8); return move(3, H); }
  if (shy && d < 590 && q < .45) return move(3, 16); if (shy && q < .6) return one ? move(2, 12) : act(q < .53 ? 'U' : 'wU');
  if (d < 400) { if (q < .36) return dash('L', 4); if (q < .46 && !one) return act('U'); if (q < .54) return act('K', 4); if (q < .86) return move(1, 10); return move(3, 10); }
  if (!one && q < .2) return act(q < .13 ? 'U' : 'wU'); if (q < .36 && M.far < 1.5) return dash('L', 4); if (q < .41) return act('K', 4); return move(1, 14);
}

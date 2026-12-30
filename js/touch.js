'use strict';
/* 触屏操作：左边摇杆，右边按钮。手机和平板上自动出现；接上键盘，一按键就收起来，再碰屏幕又出来。
   竖着拿的时候整个画面转 90°，把手机横过来就是满屏，锁了自动旋转也能玩。
   位置和大小都以画面高度的 1% 为单位（下面的 u），在 BTN 里改。 */
const Pad = {
  on: matchMedia('(pointer: coarse)').matches, u: 4, tall: false, stick: null, held: new Map(), wake: 0, sign: '',
  /* [字, 圆心离右边, 圆心离下边, 半径] */
  BTN: { atk: ['攻击', 17, 17, 10], jmp: ['跳', 40.5, 10.5, 7.4], dash: ['冲刺', 38.5, 27.5, 7.4], sp: ['招式', 25.5, 39, 7.4], x: ['必杀', 8.8, 39, 7.4], ult: ['奥义', 17, 55.5, 7.8], wake: ['变身', 34.5, 54, 7.8] },
  STICK: [22, 23, 17], // 摇杆底盘：圆心离左边、离下边、半径
  init() {
    const el = this.el = $('#pad'); el.innerHTML = `<div class="zone"><div class="stick"><i></i></div></div><div class="keys">${Object.entries(this.BTN).map(([k, [s, x, y, r]]) => `<b data-k="${k}" style="right:calc(var(--u)*${x - r} + var(--sr));bottom:calc(var(--u)*${y - r} + var(--sb));width:calc(var(--u)*${r * 2});height:calc(var(--u)*${r * 2})">${s}</b>`).join('')}</div>`;
    this.pan = el.querySelector('.stick'); this.knob = el.querySelector('i'); this.keys = Object.fromEntries([...el.querySelectorAll('b')].map(b => [b.dataset.k, b]));
    const q = { passive: false }, on = (t, f) => el.addEventListener(t, e => { e.preventDefault(); f.call(this, e); }, q); on('pointerdown', this.down); on('pointermove', this.move); on('pointerup', this.up); on('pointercancel', this.up); on('touchstart', () => {}); // 吃掉系统默认的长按、双击放大
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !this.on) this.set(true); }, true); for (const t of ['contextmenu', 'gesturestart', 'dblclick']) addEventListener(t, e => this.on && e.preventDefault(), q); this.set(this.on);
  },
  set(on) { this.on = on; document.body.classList.toggle('touch', on); if (!on) this.drop(); Main.fit(); if (Main.scene === 'show') Gallery.ui(); },
  /* 手机竖着拿就转过来；一格的大小按画面高度算，平板上封顶 */
  fit() { const w = innerWidth, h = innerHeight, tall = this.on && h > w; if (tall !== this.tall) { this.tall = tall; this.drop(); } document.body.classList.toggle('tall', tall); this.u = clamp((tall ? w : h) / 100, 2.6, 4.7); this.el?.style.setProperty('--u', this.u + 'px'); },
  /* 屏幕上的点换成画面里的点（竖着拿时画面是转过来的） */
  at(e) { return this.tall ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; },
  hero() { return Main.g?.f?.find(f => f.ctrl === 'p1'); },
  /* 离手指最近的按钮，藏起来的不算。手指比按钮粗，所以判定比画出来的大一圈 */
  hit(x, y, slack) { let best = null, m = slack; for (const k in this.keys) { const b = this.keys[k]; if (b.classList.contains('off')) continue; const r = b.offsetWidth / 2, p = b.offsetParent, d = Math.hypot(x - p.offsetLeft - b.offsetLeft - r, y - p.offsetTop - b.offsetTop - r) / r; if (d < m) { m = d; best = k; } } return best; },
  down(e) {
    const [x, y] = this.at(e); this.el.setPointerCapture?.(e.pointerId); if (e.target.closest('.zone')) { if (this.stick) return; const [sx, sy, r] = this.STICK.map(v => v * this.u), z = this.pan.parentNode, X = this.pan.offsetLeft + z.offsetLeft + this.pan.offsetWidth / 2, Y = this.pan.offsetTop + z.offsetTop + this.pan.offsetHeight / 2, near = Math.hypot(x - X, y - Y) < r * 1.35;
      this.stick = { id: e.pointerId, x: near ? X : x, y: near ? Y : y, X, Y }; return this.steer(x, y); } // 按在底盘上就以底盘为中心，按在别处摇杆跟过来
    const k = this.hit(x, y, 1.45); this.held.set(e.pointerId, k); if (k) this.fire(k); this.light();
  },
  move(e) {
    const [x, y] = this.at(e); if (this.stick?.id === e.pointerId) return this.steer(x, y); if (!this.held.has(e.pointerId)) return; const k = this.hit(x, y, 1.05); if (k && k !== this.held.get(e.pointerId)) { this.held.set(e.pointerId, k); this.fire(k); this.light(); } // 手指直接滑到旁边的按钮也算按下
  },
  up(e) { if (this.stick?.id === e.pointerId) { this.stick = null; this.steer(); } if (this.held.delete(e.pointerId)) this.light(); },
  drop() { this.stick = null; this.held.clear(); this.wake = 0; if (this.el) { this.steer(); this.light(); } },
  light() { const on = new Set(this.held.values()); for (const k in this.keys) this.keys[k].classList.toggle('on', on.has(k)); },
  /* 摇杆：左右各管 60°，上下各管 40°。推得远了底盘跟着走，回头时手指只要拉回一小段 */
  steer(x, y) {
    const s = this.stick, f = this.hero(), I = { l: 0, r: 0, u: 0, d: 0 }, R = this.STICK[2] * this.u; let dx = 0, dy = 0; if (s) {
      dx = x - s.x; dy = y - s.y; const L = Math.hypot(dx, dy), far = L - R * .72; if (far > 0) { s.x += dx / L * far; s.y += dy / L * far; dx *= 1 - far / L; dy *= 1 - far / L; } const D = Math.hypot(dx, dy); if (D > R * .2) { I.l = +(dx < -D * .5); I.r = +(dx > D * .5); I.u = +(dy < -D * .766); I.d = +(dy > D * .766); }
      const m = Math.min(1, R * .62 / (D || 1)); dx *= m; dy *= m; } this.pan.style.transform = s ? `translate(${s.x - s.X}px,${s.y - s.Y}px)` : ''; this.knob.style.transform = `translate(${dx}px,${dy}px)`; this.pan.classList.toggle('on', !!s); this.pan.classList.toggle('dn', !!I.d); if (f) f.inp = I;
  },
  fire(k) {
    const g = Main.g, f = this.hero(); if (!f || Main.scene !== 'fight' || Main.paused) return; if (k === 'wake') { this.wake = 24; return; } const u = f.inp.u; if (k === 'x' || k === 'ult') { f.inp.u = +(k === 'x'); f.press('ult', g.t); f.inp.u = u; } else f.press(k, g.t); f.keyT = {}; // 变身有单独的按钮，攻击接跳不会误触
  },
  tick() { if (this.wake <= 0) return; this.wake--; const g = Main.g, f = this.hero(); if (f && !g.cut && !g.clash && g.freeze <= 0 && g.canAwaken(f)) { this.wake = 0; g.awaken(f); } },
  /* 哪些按钮该出现：奥义和变身攒满能量才亮出来；播过场时全收起来，只有能接招时留下奥义 */
  sync() {
    const g = Main.g, f = this.hero(), c = g.cut, play = this.on && Main.scene === 'fight' && !Main.paused && !g.result, m = !play ? 'none' : !f ? 'none' : g.clash ? 'mash' : c ? (c.can && c.foe === f && !c.clash ? 'can' : 'rest') : g.phase === 'intro' && g.pt < 90 ? 'rest' : 'play', full = !!f && f.energy >= MAXE, one = !!f && f.energy >= 100, a = !!f && f.form === 'a', busy = !!(g.cut || g.clash), sign = [m, full, one, a, f?.id, busy].join();
    if (sign === this.sign) return; this.sign = sign; $('.ps').hidden = busy; this.keys.dash.textContent = this.dash(f?.F); const el = this.el, show = { atk: m === 'play' || m === 'mash', jmp: m === 'play', dash: m === 'play', sp: m === 'play', x: m === 'play', ult: m === 'can' || (m === 'play' && full), wake: m === 'play' && full && a }; el.hidden = m === 'none'; el.dataset.m = m; for (const k in show) { this.keys[k].classList.toggle('off', !show[k]); this.keys[k].classList.toggle('dim', k === 'x' && !one); } if (m === 'none' || m === 'rest') this.drop();
  },
  /* 按键的写法：键盘上写字母，触屏上写按钮的名字 */
  name: k => Pad.on ? Pad.BTN[k][0] : { atk: 'J', ult: 'I' }[k],
  dash: F => F?.step?.name || '冲刺', // 变身以后 L 换了用法，名字跟着换
  keyed: (s, F) => !Pad.on ? s : s.replace('A D', '左右推').replace('J+K', '变身').replace('W+I', '必杀').replace('W+', '↑+').replace('S+', '↓+').replace(/\bJ\b/g, '攻击').replace(/\bU\b/, '招式').replace(/\bI\b/, '奥义').replace(/\bL\b/, Pad.dash(F)).replace(/^(奥义|变身|冲刺|瞬移|冲撞)(.*) \1$/, '$1$2'),
  /* 全屏：安卓上顺便锁成横屏。iPhone 的浏览器不支持，按钮就不出现 */
  canFull: !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
  full() { const d = document, e = d.documentElement; if (d.fullscreenElement || d.webkitFullscreenElement) return (d.exitFullscreen || d.webkitExitFullscreen).call(d); Promise.resolve((e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' })).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); }
};

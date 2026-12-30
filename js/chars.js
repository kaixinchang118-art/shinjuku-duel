'use strict';
/* 动作图集每页 4 × 4，所有格子共享脚底锚点。镜像在最终绘制时处理。 */
const SPRITES = {
  '1a': '1a_五条悟_眼罩',
  '1b': '1b_五条悟_六眼全开',
  '2a': '2a_宿傩_惠皮',
  '2b': '2b_宿傩_四臂真身'
};
const CELL = 144, FOOT_X = 72, FOOT_Y = 124, HIP = 56;
const fighterImages = {};
for (const [key, dir] of Object.entries(SPRITES)) {
  for (const [i, sheet] of ['主动作', '衔接动作'].entries())
    fighterImages[key + i] = '像素人物素材图/' + dir + '/' + sheet + '.png';
}
// 六眼的高光跟随每张施术原画的眼角。坐标相对于单格左上角。载入时直接点在图集上。
const EYES = { 0:[73,33], 4:[78,43], 8:[73,31], 9:[61,32], 10:[76,48], 11:[67,29] };
function bakeEyes() {
  for (const [i, [u, v]] of Object.entries(EYES)) {
    const c = IMG['1b' + (i >> 4)].getContext('2d'), x = (i & 3) * CELL + u, y = ((i >> 2) & 3) * CELL + v;
    c.fillStyle='#2a467f'; c.fillRect(x-1,y-1,3,1);
    c.fillStyle='#00bfff'; c.fillRect(x-1,y,3,1);
    c.fillStyle='#dbffff'; c.fillRect(x,y,1,1);
  }
}
/* 画一格，(x, y) 是脚底。T 是变形，第二形态的动作靠它连起来：
   l 每 100 格高往前倾几格，sx、sy 横竖拉伸，r 绕胯部转多少度（往前翻是正的），w 衣角飘到哪了，wa 飘多大 */
function drawCell(c, key, frame, x, y, T) {
  const page = IMG[key + (frame >> 4)], u = (frame & 3) * CELL, v = ((frame >> 2) & 3) * CELL;
  if (!T) return c.drawImage(page, u, v, CELL, CELL, Math.round(x) - FOOT_X, Math.round(y) - FOOT_Y, CELL, CELL);
  const { l = 0, sx = 1, sy = 1, r = 0, w = 0, wa = 0 } = T;
  c.save(); c.translate(Math.round(x), Math.round(y));
  if (r) { c.translate(0, -HIP); c.rotate(r * Math.PI / 180); c.translate(0, HIP); }
  if (l || sx !== 1 || sy !== 1) c.transform(sx, 0, -l / 100, sy, 0, 0);
  if (!wa) c.drawImage(page, u, v, CELL, CELL, -FOOT_X, -FOOT_Y, CELL, CELL);
  else for (let i = 0; i < CELL; i += 4) { // 越靠身后飘得越厉害
    const k = clamp((96 - i) / 80, 0, 1), d = Math.round(wa * k * k * Math.sin(i * .11 + w));
    c.drawImage(page, u + i, v, 4, CELL, i - FOOT_X, d - FOOT_Y, 4, CELL);
  }
  c.restore();
}
const SHADOW = mkCv(230, 200), POSED = mkCv(230, 200); // 描边、摆姿势时临时用的画布
const RING = [[1,0],[-1,0],[0,1],[0,-1]];
class Doll {
  constructor(id) {
    this.id = String(id);
    [this.cv, this.c] = mkCv(230, 200);
    this.setForm('a');
    this.X = 0; this.Y = GY / PX; this.dir = 1;
  }
  setForm(form) {
    this.key = this.id + form;
    this.frame = 0; this.dx = this.dy = 0; this.T = null;
    this.cache = '';
  }
  pose(f) {
    this.key = f.id + f.form;
    this.X = f.x / PX; this.Y = (GY + f.y) / PX;
    this.dir = f.dir;
    [this.frame, this.dx, this.dy, this.T = null] = fighterPose(f);
  }
  render(flat = 0, rim = 0) {
    const T = this.T, stamp = [this.key, this.frame, this.dx, this.dy, flat, rim, T ? [T.l, T.sx * 9, T.sy * 9, T.r, T.w, T.wa].map(v => Math.round((v || 0) * 20)) : ''].join('/');
    if (stamp === this.cache) return this.cv;
    this.cache = stamp;
    const c = this.c, [v, q] = POSED, [s, k] = SHADOW, w = v.width, h = v.height, ring = p => { for (const [a, b] of RING) p.drawImage(v, a, b); };
    q.clearRect(0, 0, w, h); q.imageSmoothingEnabled = false; drawCell(q, this.key, this.frame, 115 + this.dx, 150 + this.dy, T);
    c.clearRect(0, 0, w, h);
    if (flat) { // 整个人涂成一色，外面再留一圈边
      c.drawImage(v, 0, 0); this.tint(flat); if (!rim) return this.cv;
      k.clearRect(0, 0, w, h); ring(k); this.tint(rim, k);
      c.globalCompositeOperation = 'destination-over'; c.drawImage(s, 0, 0); c.globalCompositeOperation = 'source-over'; return this.cv;
    }
    if (rim) { ring(c); this.tint(rim); }
    c.drawImage(v, 0, 0);
    return this.cv;
  }
  tint(color, c = this.c) {
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color; c.fillRect(0, 0, this.cv.width, this.cv.height);
    c.globalCompositeOperation = 'source-over';
  }
}

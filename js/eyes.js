'use strict';
/* 六眼的光跟着原画的两颗瞳孔走。局部坐标里，朝眼角为正，向上为负。 */
const SIX = { c1a: [[.4115, .374], [.577, .3245]], k1void: [[.4333, .526], [.5844, .5305]] };
const eyeTilt = ([a, b]) => Math.atan2((b[1] - a[1]) * 9 / 16, b[0] - a[0]);

/* 笔锋的四层分开勾，转折处露底，亮部留飞白。三处弯头先后抬起，末梢慢半拍。
   预画一圈，两个眼睛错开播放，慢放、暂停和重播都按过场的帧取形状。 */
function eyeFlame(t) {
  const a = 11 * Math.sin(t), b = 27 * Math.sin(t - 1.8), d = 42 * Math.sin(t - 3.5);
  const paths = [
    new Path2D(`M16 0 Q56 -4 108 ${a-29} Q93 ${a-17} 88 ${a-12}
      C153 ${a-28} 171 ${b-69} 251 ${b-58} Q224 ${b-56} 213 ${b-45}
      C296 ${b-64} 325 ${d+12} 465 ${d-114} C425 ${d-48} 377 ${d-42} 356 ${d-17}
      Q390 ${d-24} 424 ${d-45} C329 ${d+42} 299 ${b-47} 214 ${b-16}
      Q234 ${b-17} 260 ${b-6} C171 ${b-20} 145 ${a+43} 34 4 Q85 12 116 ${a+2} Q50 9 16 0
      M145 ${a-32} Q182 ${b-75} 238 ${b-80} Q202 ${b-72} 145 ${a-32}
      M279 ${b-56} Q355 ${d-34} 388 ${d-77} Q366 ${d-28} 279 ${b-56}`),
    new Path2D(`M13 0 C116 1 152 ${b-49} 220 ${b-52} L195 ${b-41}
      C274 ${b-66} 320 ${d+3} 422 ${d-72} C366 ${d-7} 289 ${b-40} 269 ${b-30}
      L318 ${b-19} C201 ${b-45} 192 ${a+9} 110 ${a+8} L147 ${a-3}
      Q78 14 13 0 M65 -7 Q136 ${a-22} 180 ${b-61} Q145 ${a-13} 65 -7
      M100 ${a+17} C190 ${a+20} 192 ${b-14} 235 ${b-10} C171 ${b+13} 188 ${a+24} 100 ${a+17}`),
    new Path2D(`M8 0 C109 4 147 ${a-18} 182 ${b-33} L169 ${b-22}
      C240 ${b-58} 271 ${b-29} 322 ${d-31} C271 ${b-20} 249 ${b-43} 207 ${b-22}
      L233 ${b-27} C180 ${b-13} 119 ${a+28} 8 0 M96 ${a-8} Q145 ${a-15} 169 ${b-37} Q144 ${a-9} 96 ${a-8}
      M271 ${b-45} C350 ${d-20} 374 ${d-48} 411 ${d-71} Q375 ${d-31} 348 ${d-32}
      L366 ${d-39} Q332 ${d-26} 271 ${b-45}`),
    new Path2D(`M8 -1 Q85 6 137 ${a-9} L115 ${a-1} C174 ${a-13} 193 ${b-44} 261 ${b-36}
      C193 ${b-40} 169 ${a+16} 8 1 M144 ${a+5} Q179 ${a-6} 207 ${b-20} Q179 ${a-1} 144 ${a+5}
      M290 ${b-37} Q345 ${d-26} 383 ${d-51} Q351 ${d-23} 290 ${b-37}`)
  ];
  // 以低分辨率预印蓝光，保留笔触中间的凹口和外沿轮廓。
  const [light, ctx] = mkCv(140, 80);
  ctx.scale(.25, .25); ctx.translate(36, 196);
  ctx.fillStyle = SKIN.blue[2]; ctx.shadowBlur = 8; ctx.shadowColor = SKIN.blue[2];
  ctx.fill(paths[1]); ctx.fill(paths[2]);
  return { paths, light };
}
const EYE_FLAMES = Array.from({ length: 32 }, (_, i) => eyeFlame(i * TAU / 32));

/* 眼角漏出的光。亮丝先甩出去，外焰跟上，散开的火星沿笔势往上飘。 */
function eyeLight(c, x, y, side, tilt, t, scale, reach, flash = 0) {
  if (reach <= 0) return;
  const frame = Math.floor(t + (side > 0 ? 11 : 0)), phase = frame * TAU / EYE_FLAMES.length;
  const flicker = Math.sin(phase * 2 + .7), z = .94 + .09 * flicker, S = SKIN.blue;
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(side * scale, scale);
  c.globalAlpha *= Math.min(1, reach * 2);
  bloom(c, 32, -4, 180, 103, S[2], .62 + flash * .24);
  bloom(c, 61, -3, 202, 32, S[3], .72);
  c.save(); c.rotate((side > 0 ? -.06 : -.16) + .058 * Math.sin(phase - 1));
  c.scale(reach * z, (1.04 + .22 * Math.sin(phase) + flash * .38) * Math.min(1, reach));
  bloom(c, 212, -32, 235, 87, S[2], .43);
  const { paths, light } = EYE_FLAMES[frame % EYE_FLAMES.length];
  c.drawImage(light, -36, -196, 560, 320);
  const cols = [S[1] + '55', S[2] + 'bc', S[3], S[4]];
  paths.forEach((path, i) => { c.fillStyle = cols[i]; c.fill(path); });
  c.save(); c.globalAlpha *= .54 + .25 * flicker; c.rotate(-.24 + .13 * Math.sin(phase - 2));
  c.scale(.78, .56); c.fillStyle = S[3]; c.fill(paths[2]); c.restore();
  const sparks = new Pen(), white = new Pen();
  for (let i = 0; i < 39; i++) {
    const h = hash(i + 4.3 * side), u = (t * (.024 + h * .018) + hash(i * 2.7)) % 1;
    const X = 40 + 423 * u, v = (hash(i * 3.7 + side) - .62) * (88 + u * 215);
    const Y = v - 62 * u * u, size = (1.4 + 5.8 * h * h) * Math.sin(u * Math.PI);
    (i % 3 ? white : sparks).line(X, Y, X + size * (1.1 + 4 * h), Y + size * (v / 45 - 2 * u), size, .24);
  }
  sparks.draw(c, S[2]); white.draw(c, '#e5fcff');
  c.restore();
  // 高光偏向虹膜外沿，中心留给瞳孔。冲击帧才拉出长芒。
  const length = (98 + 315 * flash) * z;
  bloom(c, 17, -4, length * 1.32, 10 + 9 * flash, S[3], .85);
  new Pen().line(-length * .48, 1, length, -8, 2.1 + flash * 4, .44)
    .line(9, 10 + flash * 38, 22 + flash * 22, -24 - flash * 69, 2.3 + flash * 3, .45).draw(c, '#fff');
  c.restore();
}
function glare(c, at, eyes, t, reach = 1, flash = 0) {
  const [a, b] = eyes.map(at), tilt = eyeTilt(eyes), scale = (b[0] - a[0]) / 400;
  eyeLight(c, ...a, -1, tilt, t, scale, reach, flash);
  eyeLight(c, ...b, 1, tilt, t, scale, reach * .91, flash);
}

/* 领域开场：斜扫两笔，在墨缝里露出原画。眼角收紧，外侧的墨分成几束。 */
const EYE_CUT = new Path2D(`
  M-172 37 Q-144 9 -97 -20 L-123 -16 Q-19 -72 136 -97 L105 -86
  Q247 -112 426 -203 L318 -140 L449 -181 L333 -116 L360 -122
  Q276 -64 177 -28 L282 -53 Q126 27 53 37 L101 33 Q4 63 -132 46 L-99 40 Z
  M-65 -50 Q96 -107 271 -157 Q114 -91 -65 -50
  M52 54 Q131 42 210 4 Q125 54 52 54
  M205 -14 Q311 -65 416 -125 Q352 -73 205 -14`);
const EYE_EDGE = new Path2D(`
  M-164 31 Q-48 -77 183 -105 L130 -90 Q-39 -68 -164 31
  M24 -90 Q174 -127 271 -157 Q76 -88 24 -90
  M-112 49 Q74 63 288 -53 Q118 55 -112 49
  M85 53 Q224 12 427 -129 Q314 -37 85 53`);
function revealEyes(c, camera, t, open) {
  const at = film(c, null, ...camera), transform = c.getTransform();
  SIX.k1void.forEach((e, i) => {
    const q = t - 10 - i * 9; if (q <= 0) return;
    const [x, y] = at(e), side = i ? 1 : -1;
    c.save(); c.translate(x, y);
    c.scale(side * (eOut(seg(q, 0, 6)) + open * 12), .014 + eBack(seg(q, 2, 10)) + open * 21);
    c.save(); c.clip(EYE_CUT); c.setTransform(transform); shot(c, 'k1void', ...camera); c.restore();
    c.globalAlpha *= 1 - seg(open, 0, .06); c.fillStyle = SKIN.blue[2]; c.fill(EYE_EDGE);
    c.restore();
  });
  SIX.k1void.forEach((e, i) => {
    const q = t - 14 - i * 9;
    if (q > 0) eyeLight(c, ...at(e), i ? 1 : -1, 0, t, .95, .98 * eOut(seg(q, 0, 8)) + open, 1 - seg(q, 0, 11));
  });
}

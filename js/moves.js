'use strict';
/* 招式表。每个角色两个形态（a 常态 / b 变身），招式各自独立。动作姿势在 anim.js，招式名一一对应。
   dur 总帧；cc 可取消帧；next 连段下一式；step 前冲；hits 判定 [a,b 起止帧; box 相对脚底朝前; d 伤害; kb 击退; s 硬直]；
   type: n 普攻 / s 招式 / x 必杀 / u 奥义。只有奥义会定格播放动态漫画，招式和必杀只弹招名。
   name 是原作的招名，出招时弹在身后；原作没有名字的招式不弹字，用 tag 写作用，只在「看动作」里当按钮名。
   ev 帧事件；inv 无敌；armor 霸体；cost 能量；domain 领域展开（必中，可以对拼）
   第二形态多几样：run 走路的快慢，step 是 L（花多少体力、走多远），power 伤害倍数，tip 是屏幕底下那行按键说明；
   招式里的 run 自己管怎么移动（second.js），chain 是打中了才能接下一式，lv 是这一下多重（1–4） */
const thrust = (x, y, len, h) => (f, g) => g.thrust(f, x, y, len, h);
const n = (dur, cc, next, step, hits, ev, x) => ({ type: 'n', dur, cc, next, step, hits, ev, ...x });
const h = (a, b, box, d, kb, s, o) => ({ a, b, box, d, kb, s, ...o });
const FR = [6, -260, 180, 120], WIDE = [-10, -300, 230, 280], NEAR = [-30, -320, 270, 310], BIG = [-20, -350, 290, 340];

/* 瞬移到对手身侧（side: 1 身后 / -1 身前），留残影 */
function blink(f, g, side = 1, gap = 122, y = 0) {
  g.ghost(f, 16); const o = f.foe, s = Math.sign(o.x - f.x) || f.dir, x0 = f.x, y0 = f.y;
  f.x = clamp(o.x + s * side * gap, g.camL() + 50, g.camR() - 50); f.y = Math.min(0, y); f.vx = f.vy = 0; f.dir = o.x >= f.x ? 1 : -1; g.ghost(f, 10); g.streak(x0, f.x, GY + y0, f.hue, GY + f.y);
}

const CHARS = {
  1: {
    jump: -20.5,
    a: {
      walk: 5, tough: 1, dash: 19,
      list: [['J ×4','四连击'],['W+J','挑空'],['S+J','扫腿'],['U','术式顺转·苍：把对手吸过来'],['W+U','瞬移到身后挑空'],['S+U','无下限：挡下攻击并反击'],['空中 U','苍：向下发射三颗'],['W+I (1格)','术式反转·赫：击退'],['I (满能量)','虚式·茈']],
      moves: {
        j1: n(20, 9, 'j2', 7, [h(5, 8, FR, 24, [5, 0], 18)], { 4: thrust(30, -215, 150, 46) }),
        j2: n(22, 10, 'j3', 7, [h(6, 9, FR, 28, [5.5, 0], 20)], {}),
        j3: n(30, 19, 'j4', 5, [5, 11, 17].map(a => h(a, a + 3, FR, 13, [4, 0], 20, { stop: 4 })), { 4: thrust(30, -240, 150, 36), 10: thrust(30, -190, 160, 36), 16: thrust(30, -215, 180, 44) }),
        j4: n(40, 19, null, 9, [h(11, 16, [0, -270, 230, 160], 52, [17, -8], 32, { stop: 12, heavy: 1, wall: 1 })], { 10: thrust(66, -245, 235, 70) }),
        wj: n(34, 13, null, 7, [h(7, 12, [-10, -330, 190, 310], 42, [2.5, -21], 40, { stop: 9, lift: 1 })], {}, { jc: 1 }),
        sj: n(32, 15, null, 4, [h(9, 13, [0, -80, 220, 80], 36, [5, -9], 30, { stop: 8 })], {}),
        aj1: n(20, 9, 'aj2', 0, [h(5, 9, WIDE, 24, [3, -6], 24)], { 4: thrust(20, -200, 160, 44) }, { air: 1, jc: 1 }),
        aj2: n(20, 9, 'aj3', 0, [h(5, 9, WIDE, 24, [3, -6], 24)], {}, { air: 1, jc: 1 }),
        aj3: n(26, 15, 'aj4', 0, [5, 10, 15].map(a => h(a, a + 3, WIDE, 11, [2.5, -5], 24, { stop: 3 })), {}, { air: 1, jc: 1 }),
        aj4: n(32, 16, null, 0, [h(9, 13, [-20, -290, 230, 320], 42, [7, 21], 32, { stop: 12, heavy: 1, spike: 1 })], {}, { air: 1 }),
        u: { type: 's', name: '术式顺转·苍', dur: 38, cc: 22, ev: { 11: (f, g) => { g.spawn('orb', f, { x: f.x + f.dir * 145, y: -219, vx: f.dir * 9, r: 40, ticks: 4, d: 11 }); } } },
        wu: { type: 's', tag: '瞬移', dur: 38, cc: 22, inv: [0, 13], ev: { 6: (f, g) => blink(f, g, 1) }, hits: [h(12, 16, [-20, -330, 210, 320], 52, [6, -18], 38, { stop: 10, heavy: 1, lift: 1 })] },
        su: { type: 's', name: '无下限', dur: 38, counter: [2, 28] },
        cut: { type: 's', dur: 36, cc: 18, inv: [0, 20], ev: { 5: (f, g) => g.shake(12) }, hits: [h(5, 12, [-120, -330, 460, 330], 76, [16, -12], 40, { stop: 14, heavy: 1, wall: 1 })] },
        au: { type: 's', name: '苍', dur: 32, air: 1, hang: 1, ev: { 10: (f, g) => { for (let i = 0; i < 3; i++) g.spawn('star', f, { x: f.x + f.dir * 60, y: f.y - 170, vx: f.dir * (7 + i * 4), vy: 14 - i * 2 }); f.vx = -f.dir * 4; f.vy = -7; } } },
        x: { type: 'x', name: '术式反转·赫', cost: 100, dur: 58, inv: [0, 18], ev: { 12: (f, g) => { g.spawn('blast', f, { x: f.x + f.dir * 70, y: -200, dir: f.dir }); g.shake(18); f.vx = -f.dir * 7; } } },
        i: { type: 'u', name: '虚式·茈', cost: 300, dur: 156, inv: [0, 146], ev: { 1: (f, g) => { g.spawn('hollow', f, { x: f.x + f.dir * 66, y: -372, dir: f.dir }); } } }
      }
    },
    b: {
      tough: .94, power: 1.22, gain: .85, regen: .06, hover: 6, run: { v0: 8, v1: 14.5, ramp: 20, acc: 2.4, brake: 1.5, back: 9.5, near: 5 }, step: { k: 'blink', name: '瞬移', st: 18, air: 2, inv: 10, far: 450 }, // 滑行、瞬移
      tip: 'A/D 滑行　L 瞬移到背后　后退+L 瞬移拉开　W+L 瞬移到头顶　J ×6 连段　W+J 挑空',
      list: [['A D','离地滑行，越来越快'],['L','朝对手按，瞬移到背后；按住后退再按，瞬移拉开'],['W+L','瞬移到对手头顶'],['J ×6','每一下都闪到另一侧再打，最后吸到掌前轰飞'],['W+J，J ×5','挑空后追到空中连打，再砸落轰飞'],['S+J','前后扫腿'],['U','最大输出·苍：吸住后引爆'],['W+U','瞬移连打'],['S+U','术式反转·赫：震开身边的对手'],['空中 U','苍：五颗自动追踪'],['W+I (1格)','术式反转·赫：伤害更高'],['I (满能量)','领域展开·无量空处']],
      moves: {
        // 平A：每一下都先闪到对手的另一个方位再打，六下一套，最后拽回掌前轰飞
        j1: n(19, 11, 'j2', 0, [h(4, 7, NEAR, 16, [1.5, 0], 24, { stop: 3 }), h(8, 11, NEAR, 21, [2, 0], 28, { stop: 5 })], { 1: reach(560) }),
        j2: n(30, 19, 'j3', 0, [[3, 10, 3], [6, 10, 3], [9, 10, 3], [12, 10, 3], [16, 24, 7]].map(([a, d, q]) => h(a, a + 2, NEAR, d, [d > 20 ? 3 : .8, 0], 26, { stop: q, bs: 7, lv: d > 20 ? 2 : 1 })), { 2: mirror(6), 5: mirror(20), 8: (f, g) => near(f) && flit(f, g, 1, 110, 0, 1), 11: mirror(10), 14: (f, g) => near(f) && flit(f, g, 1, 114, 0, 2) }),
        j3: n(26, 12, 'j4', 0, [h(7, 10, [-20, -360, 260, 350], 37, [4, -19], 46, { stop: 10, lift: 1, lv: 2 })], { 1: (f, g) => flit(f, g, 1, 108) }, { chain: 1 }),
        j4: n(24, 11, 'j5', 0, [h(7, 11, [-30, -340, 290, 360], 43, [25, -5], 42, { stop: 10, heavy: 1, wall: 1, spin: 15 })], { 1: (f, g) => flit(f, g, inward(f, g), 112, f.foe.y + 6, 2) }, { air: 1, hang: 14, chain: 1, run: cling(6, 108, 6) }),
        j5: n(30, 14, 'j6', 0, [h(8, 12, [-60, -330, 270, 400], 49, [4, 31], 44, { stop: 13, heavy: 1, spike: 1, slam: .8, spin: 11 })], { 1: (f, g) => { f.foe.vx *= .5; flit(f, g, 1, 64, f.foe.y - 100, 2); } }, { air: 1, hang: 22, chain: 1, run: cling(7, 58, -100) }),
        j6: n(62, 30, null, 0, [h(14, 17, [-20, -330, 420, 330], 102, [40, -9], 52, { stop: 17, heavy: 1, wall: 2, lv: 4, min: .62, spin: 21, otg: 1 })], { 1: (f, g) => flit(f, g, inward(f, g), 290, 0), 2: (f, g) => g.spawn('pull', f, { x: f.x, y: -205 }), 14: (f, g) => { g.puff('jet', 'blue', f.x + f.dir * 120, GY - 205, 1.5, { rate: 1.9, rot: f.dir > 0 ? 0 : Math.PI, back: 1 }); g.fx.push({ k: 'wave', at: 0, r: 420, n: 2, sq: .9, back: 1, skin: 'blue', x: f.x + f.dir * 170, y: GY - 205, life: 20, max: 20 }); } }, { run: haul }),
        wj: n(32, 13, 'aj1', 0, [h(7, 12, [-20, -380, 240, 370], 43, [2.5, -22], 48, { stop: 11, lift: 1, lv: 2 })], { 1: reach(420) }, { jc: 1 }),
        sj: n(33, 20, null, 0, [h(6, 9, [0, -90, 280, 90], 15, [.5, 0], 28, { stop: 3 }), h(12, 14, [-280, -90, 280, 90], 15, [.5, 0], 28, { stop: 3 }), h(14, 18, [0, -100, 310, 100], 35, [7, -14], 36, { stop: 10, lv: 2 })], { 11: (f, g) => g.echo(f, 15, f.x - f.dir * 40, 0, -f.dir) }),
        aj1: n(19, 9, 'aj2', 0, [h(4, 8, NEAR, 21, [3, -8], 30, { stop: 5 })], { 1: reach(620, 6) }, { air: 1, jc: 1, hang: 12 }),
        aj2: n(19, 9, 'aj3', 0, [h(4, 8, NEAR, 22, [2.5, -11], 30, { stop: 5 })], { 1: (f, g) => flit(f, g, 1, 104, f.foe.y - 4, 2) }, { air: 1, jc: 1, hang: 12, chain: 1 }),
        aj3: n(28, 16, 'aj4', 0, [3, 6, 9, 12].map(a => h(a, a + 2, [-40, -360, 300, 380], a > 11 ? 20 : 10, [1.5, a > 11 ? -9 : -4], 30, { stop: a > 11 ? 6 : 2, lv: a > 11 ? 2 : 1 })), Object.fromEntries([1, 4, 7, 10].map((t, i) => [t, (f, g) => flit(f, g, 1, 104, f.foe.y + [-14, 24, -34, 4][i], 2)])), { air: 1, jc: 1, hang: 18, chain: 1 }),
        aj4: n(32, 15, 'j6', 0, [h(8, 12, [-60, -330, 270, 420], 51, [4, 32], 44, { stop: 14, heavy: 1, spike: 1, slam: 1, spin: 11 })], { 1: (f, g) => flit(f, g, 1, 56, f.foe.y - 100, 2) }, { air: 1, hang: 22, chain: 1, run: cling(7, 52, -100) }),
        u: { type: 's', name: '最大输出·苍', dur: 36, cc: 20, ev: { 10: (f, g) => { g.spawn('orb', f, { x: f.x + f.dir * 166, y: -206, vx: f.dir * 7, r: 74, ticks: 6, d: 11, burst: 1 }); } } },
        wu: { type: 's', tag: '瞬移连打', dur: 58, cc: 46, inv: [0, 50], ev: { 5: (f, g) => blink(f, g, 1), 15: (f, g) => blink(f, g, 1), 25: (f, g) => blink(f, g, 1), 37: (f, g) => blink(f, g, -1, 104, f.foe.y - 90) },
          hits: [h(8, 12, [-40, -330, 240, 330], 18, [1, 0], 34, { stop: 5 }), h(18, 22, [-40, -330, 240, 330], 18, [1, 0], 34, { stop: 5 }), h(28, 32, [-40, -340, 240, 340], 22, [1, -17], 40, { stop: 6 }), h(41, 47, [-40, -340, 280, 460], 48, [8, 22], 34, { stop: 13, heavy: 1, spike: 1 })] },
        su: { type: 's', name: '术式反转·赫', dur: 40, cc: 24, inv: [0, 12], ev: { 10: (f, g) => g.shake(13) }, hits: [h(10, 16, [-280, -360, 560, 360], 70, [19, -10], 36, { stop: 12, heavy: 1, wall: 1 })] },
        au: { type: 's', name: '苍', dur: 34, air: 1, hang: 1, ev: { 10: (f, g) => { for (let i = 0; i < 5; i++) g.spawn('star', f, { x: f.x, y: f.y - 170, vx: Math.cos(i * 1.26) * 13, vy: Math.sin(i * 1.26) * 13, home: 1, d: 14 }); f.vy = -7; } } },
        x: { type: 'x', name: '术式反转·赫', cost: 100, dur: 52, inv: [0, 20], ev: { 12: (f, g) => { g.spawn('blast', f, { x: f.x + f.dir * 70, y: -200, dir: f.dir, big: 1 }); g.shake(22); f.vx = -f.dir * 8; } } },
        i: { type: 'u', name: '无量空处', cost: 300, dur: 190, big: 1, domain: 1, inv: [0, 184], ev: { 1: (f, g) => g.enter(f, 'still'), 6: (f, g) => { g.spawn('still', f, { x: f.x, y: -170 }); } } }
      }
    }
  },
  2: {
    jump: -20,
    a: {
      walk: 5.3, tough: .95, dash: 20,
      list: [['J ×4','四连击'],['W+J','挑空'],['S+J','扫腿'],['U','解：向前飞出'],['W+U','捌·蜘蛛丝：从对手脚下斩起'],['S+U','十种影法术：同时攻击两侧'],['空中 U','捌：向下突进'],['W+I (1格)','解：多段切割'],['I (满能量)','魔虚罗']],
      moves: {
        j1: n(18, 8, 'j2', 8, [h(4, 8, FR, 25, [5, 0], 18)], {}),
        j2: n(20, 9, 'j3', 8, [h(5, 9, FR, 29, [5.5, 0], 20)], {}),
        j3: n(24, 11, 'j4', 9, [h(6, 9, FR, 17, [4, 0], 20, { stop: 4 }), h(10, 13, FR, 17, [4, 0], 22, { stop: 5 })], {}),
        j4: n(40, 19, null, 9, [h(11, 16, [-10, -320, 250, 310], 56, [16, -8], 32, { stop: 13, heavy: 1, wall: 1 })], {}),
        wj: n(33, 13, null, 7, [h(7, 12, [-10, -340, 190, 320], 44, [2.5, -21], 40, { stop: 9, lift: 1 })], {}, { jc: 1 }),
        sj: n(32, 15, null, 5, [h(9, 13, [0, -80, 230, 80], 37, [5, -9], 30, { stop: 8 })], {}),
        aj1: n(18, 8, 'aj2', 0, [h(4, 8, WIDE, 24, [3, -6], 24)], {}, { air: 1, jc: 1 }),
        aj2: n(19, 9, 'aj3', 0, [h(5, 9, WIDE, 25, [3, -6], 24)], {}, { air: 1, jc: 1 }),
        aj3: n(26, 15, 'aj4', 0, [5, 10, 15].map(a => h(a, a + 3, WIDE, 12, [2.5, -5], 24, { stop: 3 })), {}, { air: 1, jc: 1 }),
        aj4: n(32, 16, null, 0, [h(9, 13, [-20, -290, 230, 320], 44, [7, 21], 32, { stop: 12, heavy: 1, spike: 1 })], {}, { air: 1 }),
        u: { type: 's', name: '解', dur: 34, cc: 20, ev: { 10: (f, g) => { g.spawn('blade', f, { x: f.x + f.dir * 145, y: -205, vx: f.dir * 24, r: 105 }); } } },
        wu: { type: 's', name: '捌·蜘蛛丝', dur: 42, cc: 28, ev: { 11: (f, g) => { g.spawn('pillar', f, { x: clamp(f.foe.x + f.foe.vx * 6, f.x - 720, f.x + 720) }); } } },
        su: { type: 's', name: '十种影法术', dur: 46, cc: 30, armor: [2, 20], ev: { 14: (f, g) => { for (const s of [-1, 1]) g.spawn('spikes', f, { x: f.x + s * 60, vx: s * 19 }); g.shake(10); } }, hits: [h(13, 17, [-130, -200, 260, 200], 38, [7, -12], 32, { stop: 8 })] },
        au: { type: 's', name: '捌', dur: 90, air: 1, dive: 'slam', hits: [h(8, 90, [-60, -250, 230, 270], 48, [7, 17], 32, { stop: 10, heavy: 1, spike: 1 })] },
        slam: { type: 's', dur: 24, cc: 10, ev: { 1: (f, g) => { g.shake(12); g.dust(f.x, 16); g.fx.push({ k: 'crackle', x: f.x, w: 260, life: 40, max: 40, s: rnd(99) }); g.chips(f.x, GY - 20, 7, 'red'); } }, hits: [h(1, 4, [-150, -90, 300, 90], 30, [6, -13], 30, { stop: 8 })] },
        x: { type: 'x', name: '解', cost: 100, dur: 66, inv: [0, 20], ev: { 11: (f, g) => { g.spawn('lattice', f, { x: f.x + f.dir * 330, y: -190 }); f.vx = f.dir * 8; } } },
        i: { type: 'u', name: '魔虚罗', cost: 300, dur: 180, big: 1, inv: [0, 174], ev: { 1: (f, g) => g.enter(f, 'abyss'), 14: (f, g) => g.spawn('abyss', f, { x: f.foe.x }) } }
      }
    },
    b: {
      tough: .82, power: 1.28, gain: .85, half: 58, run: { v0: 6.5, v1: 13.5, ramp: 20, acc: 1.7, brake: 1.9, back: 7.6, near: 5 }, step: { k: 'rush', name: '冲撞', st: 25, air: 1, inv: 4, far: 500, v: 46 }, // 狂奔、冲撞
      tip: 'A/D 狂奔　L 冲撞　J ×5 连段　W+J 挑空　S+J 砸地　S 防御　K 跳',
      list: [['A D','压低身子狂奔，踩裂地面'],['L','带霸体撞穿对手，刀光随后裂开'],['J ×5','扑上去四臂乱打，挑起、砸下，再抓住拖行砸飞'],['W+J，J ×5','挑空后追上去连打，抓住砸进地里'],['S+J','砸地，震开两侧'],['U','解：四道依次落下'],['W+U','连打升空'],['S+U','捌·蜘蛛丝：斩击整片地面'],['空中 U','捌：向下突进，落地再斩两侧'],['W+I (1格)','灶·开：命中后爆炸'],['I (满能量)','领域展开·伏魔御厨子']],
      moves: {
        // 平A：扑上去四臂乱打，挑起来追上去砸进地里，再抓住拖着走，最后砸飞
        j1: n(25, 14, 'j2', 0, [h(6, 8, BIG, 20, [2, 0], 26, { stop: 4 }), h(10, 13, BIG, 30, [4, 0], 30, { stop: 8, lv: 2 })], {}, { armor: [1, 10], run: lunge(5, 460, 116) }),
        j2: n(40, 28, 'j3', 0, [4, 7, 10, 13, 16].map(a => h(a, a + 2, BIG, 11, [1.2, 0], 26, { stop: 3, bs: 9 })).concat(h(24, 28, [-20, -360, 330, 350], 38, [6, 0], 34, { stop: 11, lv: 2 })), {}, { armor: [1, 24], run: shove(2, 25, 116) }),
        j3: n(34, 12, 'j4', 8, [h(7, 12, [-20, -420, 270, 410], 43, [2.5, -20], 48, { stop: 12, lift: 1, lv: 2 })], { 7: (f, g) => g.crater(f.x + f.dir * 60, .5, 'red') }, { chain: 1 }),
        j4: n(99, 99, null, 0, [h(10, 15, [-90, -340, 320, 440], 58, [3, 31], 44, { stop: 15, heavy: 1, spike: 1, slam: .8, spin: 9 })], {}, { air: 1, chain: 1, run: pounce('stomp') }),
        stomp: n(30, 9, 'j5', 0, [h(1, 5, [-280, -190, 560, 190], 32, [1.5, -15], 44, { stop: 9, lv: 2, otg: 1, bs: 16 })], { 1: (f, g) => g.crater(f.x + f.dir * 40, 1.1, 'red') }),
        j5: n(94, 58, null, 0, [h(47, 51, [-90, -400, 400, 400], 100, [42, -10], 54, { stop: 18, heavy: 1, wall: 2, lv: 4, min: .62, spin: 23 })], {}, { armor: [1, 46], run: drag }),
        wj: n(34, 13, 'aj1', 0, [h(7, 13, [-20, -420, 260, 410], 47, [2.5, -22], 48, { stop: 12, lift: 1, lv: 2 })], { 7: (f, g) => g.crater(f.x + f.dir * 40, .4, 'red') }, { jc: 1, run: lunge(5, 360, 108) }),
        sj: n(38, 18, null, 0, [h(8, 13, [-340, -170, 680, 170], 55, [4, -18], 40, { stop: 13, lv: 3, bs: 20 })], { 8: (f, g) => { g.crater(f.x + f.dir * 40, 1, 'red'); for (const s of [-1, 1]) g.fx.push({ k: 'gash', x: f.x + s * 190, y: GY - 26, a: -s * .1, len: 200, w: 26, n: rnd(99), life: 16, max: 16 }); } }, { armor: [2, 9] }),
        aj1: n(21, 9, 'aj2', 0, [h(5, 10, BIG, 25, [3, -9], 32, { stop: 7 })], {}, { air: 1, jc: 1, hang: 13, run: soar(4, 560, 96) }),
        aj2: n(21, 9, 'aj3', 0, [h(5, 10, BIG, 27, [2.5, -11], 32, { stop: 7, lv: 2 })], {}, { air: 1, jc: 1, hang: 13, run: soar(4, 300, 96) }),
        aj3: n(30, 18, 'aj4', 0, [6, 9, 12, 15].map(a => h(a, a + 2, [-70, -380, 340, 400], a > 14 ? 22 : 11, [1.5, a > 14 ? -10 : -4], 32, { stop: a > 14 ? 7 : 2, lv: a > 14 ? 2 : 1 })), {}, { air: 1, jc: 1, hang: 20, chain: 1, run: soar(14, 300, 92) }),
        aj4: n(99, 99, null, 0, [], {}, { air: 1, chain: 1, run: piledrive }),
        bomb: n(38, 14, 'j5', 0, [h(1, 5, [-320, -220, 640, 220], 78, [4, -19], 46, { stop: 16, heavy: 1, lv: 4, otg: 1, min: .5, bs: 20 })], { 1: (f, g) => g.crater(f.x + f.dir * 50, 1.6, 'red') }),
        u: { type: 's', name: '解', dur: 44, cc: 30, armor: [2, 14], ev: { 12: (f, g) => { for (let i = 0; i < 4; i++) g.spawn('bolt', f, { x: f.x + f.dir * (170 + i * 165), wait: i * 6, dir: f.dir }); } } },
        wu: { type: 's', tag: '连打升空', dur: 52, cc: 34, inv: [0, 10], rise: [4, -17], hits: [h(7, 10, [-130, -380, 330, 390], 16, [3, -16], 36, { stop: 4 }), h(13, 16, [-130, -380, 330, 390], 16, [3, -12], 36, { stop: 4 }), h(19, 22, [-130, -380, 330, 390], 16, [3, -11], 36, { stop: 4 }), h(25, 30, [-130, -380, 350, 390], 36, [12, -12], 38, { stop: 11, heavy: 1, wall: 1 })] },
        su: { type: 's', name: '捌·蜘蛛丝', dur: 52, cc: 34, armor: [2, 24], ev: { 18: (f, g) => { g.spawn('quake', f, { x: f.x }); g.shake(24); } } },
        au: { type: 's', name: '捌', dur: 90, air: 1, dive: 'slam', hits: [h(8, 90, [-80, -300, 260, 320], 52, [7, 18], 32, { stop: 11, heavy: 1, spike: 1 })] },
        slam: { type: 's', dur: 28, cc: 12, ev: { 1: (f, g) => { g.shake(20); g.dust(f.x, 24); g.fx.push({ k: 'crackle', x: f.x, w: 420, life: 50, max: 50, s: rnd(99) }); g.chips(f.x, GY - 20, 10, 'red'); for (const s of [-1, 1]) g.spawn('spikes', f, { x: f.x + s * 80, vx: s * 21, hot: 1 }); } }, hits: [h(1, 5, [-190, -120, 380, 120], 34, [6, -14], 32, { stop: 9 })] },
        x: { type: 'x', name: '灶·开', cost: 100, dur: 74, inv: [0, 26], ev: { 26: (f, g) => { g.spawn('arrow', f, { x: f.x + f.dir * 162, y: -244, vx: f.dir * 38, dir: f.dir }); g.shake(10); f.vx = -f.dir * 9; } } },
        i: { type: 'u', name: '伏魔御厨子', cost: 300, dur: 194, big: 1, domain: 1, inv: [0, 188], ev: { 1: (f, g) => g.enter(f, 'storm'), 14: (f, g) => g.spawn('storm', f, { x: f.foe.x }) } }
      }
    }
  }
};

/* ---- 飞行物与场地攻击：step 走逻辑，draw 画在人物前面，back 画在人物后面。样子都在 techniques.js ---- */
const ENT = {
  orb: {
    step(e, g) {
      const o = e.foe, dx = e.x - o.x, dy = e.y - (o.y - 150), d = Math.hypot(dx, dy), R = e.r * 6; if (e.t > 14) e.vx *= .965;
      e.x += e.vx; if (d < R && o.inv <= 0 && !o.dead && o.state !== 'down') { const p = (1 - d / R) * (e.r / 40) * 5.5; o.x += Math.sign(dx) * Math.min(Math.abs(dx), p + 1.2); if (o.hurtable) o.y = Math.min(0, o.y + clamp(dy * .06, -7, 7)); }
      g.strike(e, { d: e.d, kb: [0, -4], s: 26, stop: 2, min: .5 }, e.x - e.r * 1.4, e.y - e.r * 1.6, e.r * 2.8, e.r * 3.2, e.ticks, 6);
      if (e.t > (e.burst ? 62 : 54) || (e.burst && e.n >= e.ticks)) { e.die = 1; if (e.burst) { g.puff('burst', 'blue', e.x, GY + e.y, 2.3, { rate: 1.7, gnd: 1 }); g.chips(e.x, GY + e.y, 14, 'blue'); g.shake(16); e.n = 0; e.cd = 0; g.strike(e, { d: 46, kb: [10, -17], s: 38, stop: 12, heavy: 1 }, e.x - 210, e.y - 210, 420, 420); } else { g.puff('burst', 'blue', e.x, GY + e.y, e.r / 42, { rate: 1.5 }); g.chips(e.x, GY + e.y, 6, 'blue'); } }
    },
    back(e, c) { drawDrag(c, e.x, GY + e.y, e.r, e.t); }, draw(e, c) { drawBlue(c, e.x, GY + e.y, e.r * eOut(seg(e.t, 0, 8)) * (1 - .35 * (e.burst ? seg(e.t, 54, 62) : 0)), e.t); }
  },
  star: {
    step(e, g) {
      if (e.home && e.t > 7) { const o = e.foe, a = Math.atan2(o.y - 150 - e.y, o.x - e.x); e.vx = lerp(e.vx, Math.cos(a) * 21, .14); e.vy = lerp(e.vy, Math.sin(a) * 21, .14); } e.x += e.vx; e.y += e.vy;
      if (g.strike(e, { d: e.d || 20, kb: [4, -6], s: 22, stop: 4 }, e.x - 26, e.y - 26, 52, 52) || e.y >= 0 || e.t > 80) { e.die = 1; g.puff('burst', 'blue', e.x, GY + Math.min(0, e.y), .55, { rate: 1.3 }); g.chips(e.x, GY + Math.min(0, e.y), 4, 'blue'); }
    },
    draw(e, c) { const x = e.x, y = GY + e.y, p = new Brush(); for (const [o, k, w] of [[0, 7, 22], [11, 4.6, 9], [-12, 4, 8]]) p.sweep(x - e.vx * k + o, y - e.vy * k - o, x + o * .3, y - o * .3, w, .05, o + e.vx, .86, e.t, .06); p.paint(c, 'blue'); drawBlue(c, x, y, 19, e.t * 1.6, e.vx); }
  },
  blast: {
    step(e, g) { if (e.t < 12) g.strike(e, { d: e.big ? 172 : 150, kb: [27, -10], s: 42, stop: 18, heavy: 1, wall: 1, min: .55 }, e.dir > 0 ? e.x - 60 : e.x - 640, -380, 700, 380); if (e.t > 26) e.die = 1; },
    draw(e, c) { drawRed(c, e.x, GY + e.y, e.dir, e.big ? 820 : 680, e.t); }
  },
  /* 茈：苍与赫各自成形 → 盘旋靠拢 → 叠成一颗 → 弹出去犁开地面 → 引爆 */
  hollow: {
    FUSE: 52, GO: 74,
    step(e, g) {
      const f = e.f, o = e.foe, t = e.t, { FUSE, GO } = this; if (!e.b) g.dim = Math.max(g.dim, .5 * seg(t, 0, 16));
      if (t < GO) { e.x = f.x + f.dir * 66; e.dir = f.dir; e.r = t < FUSE ? 0 : lerp(64, 92, eBack(seg(t, FUSE, FUSE + 14))); if (t === FUSE) { g.chips(e.x, GY + e.y, 12, 'vio'); g.shake(20); } g.shk = Math.max(g.shk, t < FUSE ? 2 : 5); return; }
      if (!e.b) { // 飞行
        if (t === GO) { e.vx = e.dir * 46; g.shake(24); g.puff('burst', 'vio', e.x, GY + e.y, 2, { rate: 1.1, back: 1 }); f.vx = -e.dir * 9; }
        e.x += e.vx; e.y = lerp(e.y, -178, .3); e.r = lerp(e.r, 138, .16); g.shk = Math.max(g.shk, 9); if (t % 2) { g.rock(e.x - e.vx * 1.5); g.fx.push({ k: 'crackle', x: e.x, w: 210, life: 90, max: 90, s: rnd(99) }); }
        const near = Math.abs(o.x - e.x) < e.r + 46 && o.y > -430 && o.inv <= 0 && !o.dead && o.state !== 'down'; if (near || t > GO + 26 || e.x < g.camL() + 90 || e.x > g.camR() - 90) { e.b = t; e.y = -196; e.n = e.cd = 0; g.freeze = 8; if (near) e.x = o.x - e.dir * 24; } return;
      }
      const b = t - e.b; g.dim = Math.max(g.dim, .5 * (1 - seg(b, 34, 62))); if (b === 1) { g.shake(38); g.fx.push({ k: 'crackle', x: e.x, w: 900, life: 110, max: 110, s: rnd(99) }); for (let i = 0; i < 12; i++) g.rock(e.x + rnd(-360, 360)); } if (b < 44) g.shk = Math.max(g.shk, 12 * (1 - b / 60));
      if (b < 32) g.strike(e, { d: 17, kb: [0, -3], s: 30, stop: 1, min: .7, chip: .4 }, e.x - 330, -640, 660, 640, 6, 4); if (b === 32) { e.n = e.cd = 0; g.shake(30); g.strike(e, { d: 196, kb: [22, -16], s: 56, stop: 18, heavy: 1, wall: 1, min: .85, chip: .4 }, e.x - 400, -720, 800, 720); } if (b > 66) e.die = 1;
    },
    back(e, c) { if (e.b) drawVanish(c, e); }, draw(e, c) { if (!e.b) drawHollow(c, e, this); }
  },
  still: { // 无量空处：定身期间逐层展开信息环，最后结算伤害
    step(e, g) {
      const o = e.foe, f = e.f; if (!o.dead && e.t < 142) { o.set('hit'); o.stun = 40; o.vx = 0; o.vy = 0; if (e.t < 20) o.y = lerp(o.y, 0, .3); }
      if (e.t >= 40 && e.t < 118 && (e.t - 40) % 13 === 0) { const i = (e.t - 40) / 13; (e.L ||= []).push([rnd(-1, 1), i]); }
      if (e.t >= 118 && e.t < 140) { f.y = lerp(f.y, 0, .3); } if (e.t === 140) { f.y = 0; g.puff('nova', 'void', o.x, GY - 170, 3, { rate: 1.9, back: 1 }); g.chips(o.x, GY - 170, 16, 'void'); g.shake(30); }
      if (e.t >= 140) g.strike(e, e.n < 6 ? { d: 30, kb: [0, 0], s: 40, stop: 1, min: .7, unb: 1, fix: 1 } : { d: 290, kb: [20, -14], s: 60, stop: 24, heavy: 1, wall: 1, min: .8, unb: 1 }, o.x - 300, o.y - 500, 600, 620, 7, 2);
      if (e.t > 182) e.die = 1;
    },
    /* 无穷的信息从四面八方灌进脑子里，一波比一波密 */
    back(e, c) { const o = e.foe, x = o.x, y = GY + o.y - 152, w = seg(e.t, 30, 60) * (1 - seg(e.t, 138, 150)); if (w > 0) flood(c, x, y, e.t, w, 10 + 4 * (e.L || []).length, 40, eIn(seg(e.t, 115, 140))); },
    draw(e, c) { const o = e.foe, x = o.x, y = GY + o.y - 152, w = seg(e.t, 34, 64) * (1 - seg(e.t, 138, 150)); if (w > 0) flood(c, x, y, e.t, w, 6 + 3 * (e.L || []).length, 7, eIn(seg(e.t, 115, 140))); }
  },
  blade: {
    step(e, g) { e.x += e.vx; if (g.strike(e, { d: 46, kb: [9, 0], s: 26, stop: 9 }, e.x - 50, e.y - 90, 100, 180)) { e.die = 1; g.cutFx(e.x, GY + e.y, rnd(-.6, .6), 230, 30); g.chips(e.x, GY + e.y, 6, 'red'); } if (e.t > 52) e.die = 1; },
    draw(e, c) { drawBlade(c, e.x, GY + e.y, Math.sign(e.vx), e.r, e.t); }
  },
  pillar: {
    step(e, g) { if (e.t === 18) { g.shake(9); g.chips(e.x, GY - 20, 8, 'red'); g.fx.push({ k: 'crackle', x: e.x, w: 200, life: 36, max: 36, s: rnd(99) }); } if (e.t >= 18 && e.t < 34) g.strike(e, { d: 25, kb: [1.5, -19], s: 40, stop: 6, lift: 1 }, e.x - 62, -430, 124, 430, 2, 8); if (e.t > 42) e.die = 1; },
    draw(e, c) { drawPillar(c, e); }
  },
  sever: { // 宿傩撞过去以后：对手定住一下，身上的刀口才一起裂开
    AT: 13, CUTS: [[-.5, -170, 210], [.85, -120, 190], [-1.2, -205, 170], [.2, -150, 260]],
    step(e, g) { const o = e.foe; if (e.t < this.AT) { if (o.hurtable && !o.dead) { o.vx = o.vy = 0; o.stun = o.sf + 30; } e.x = o.x; e.y = o.y; } if (e.t === this.AT) { for (const [a, y, l] of this.CUTS) g.cutFx(e.x + rnd(-14, 14), GY + e.y + y, a * e.dir, l * 1.5, l * .13); g.strike(e, { d: 46, kb: [5, -17], s: 42, stop: 11, heavy: 1, spin: 13, min: .5 }, e.x - 120, e.y - 300, 240, 300); g.chips(e.x, GY + e.y - 150, 10, 'red'); } if (e.t > this.AT + 2) e.die = 1; },
    draw(e, c) { if (e.t >= this.AT) return; const p = new Pen(); this.CUTS.forEach(([a, y, l], i) => { const k = eOut(seg(e.t, 2 + i * 2, 6 + i * 2)); if (k > 0) p.line(e.x - Math.cos(a * e.dir) * l * .8, GY + e.y + y - Math.sin(a * e.dir) * l * .8, e.x + Math.cos(a * e.dir) * l * .8 * (2 * k - 1), GY + e.y + y + Math.sin(a * e.dir) * l * .8 * (2 * k - 1), 7, .6); }); p.draw(c, '#fff4f2', '#b80f26', 1.6); }
  },
  pull: { // 五条悟平A的最后一下：掌前一小团苍，把人拽过来
    step(e, g) { const f = e.f; if (f.mname !== 'j6' || f.mf >= 14) { e.die = 1; return; } e.x = f.x + f.dir * 128; },
    back(e, c) { drawDrag(c, e.x, GY + e.y, 34, e.t * 1.5); }, draw(e, c) { const o = e.foe, k = new Brush(), x = e.x, y = GY + e.y, x1 = o.x, y1 = GY + o.y - 130; for (let i = 0; i < 6; i++) { const [u, n] = loopU(e.t, i, 6, .13), h = hash(i * 3.7 + n), q = eIn(u); k.sweep(lerp(x1, x, q), lerp(y1 + (h - .5) * 210, y, q), lerp(x1, x, Math.min(1, q + .34)), lerp(y1 + (h - .5) * 210, y, Math.min(1, q + .34)), (4 + h * 9) * Math.sin(Math.PI * u), (h - .5) * .5, i + n, .35, e.t); } k.paint(c, 'blue', 1); drawBlue(c, x, y, 31 * eOut(seg(e.t, 0, 7)), e.t); }
  },
  spikes: {
    step(e, g) { e.x += e.vx; if (e.t % 3 === 1 && e.t < 30) { (e.S ||= []).push({ x: e.x, t: e.t, h: rnd(130, 220), l: rnd(-.3, .3) }); g.dust(e.x, 2); } if (e.t < 30) g.strike(e, { d: e.hot ? 40 : 36, kb: [5, -16], s: 34, stop: 8 }, e.x - 44, -130, 88, 130); if (e.t > 46) e.die = 1; },
    draw(e, c) { drawSpikes(c, e); }
  },
  lattice: { // e.L 里是每一刀的角度、左右、上下、半长
    step(e, g) { e.x = clamp(lerp(e.x, e.foe.x, e.t < 10 ? .12 : 0), e.f.x - 520, e.f.x + 520); e.L ||= Array.from({ length: 10 }, (_, i) => [(i % 2 ? 1 : -1) * rnd(.32, 1.15), rnd(-1, 1) * 90 + (i % 5 - 2) * 92, rnd(-120, 90), rnd(230, 420)]); if (e.t < 30 && e.t % 3 === 0) { g.shk = Math.max(g.shk, 6); } g.strike(e, e.t < 32 ? { d: 14, kb: [.5, 0], s: 30, stop: 2, min: .55 } : { d: 74, kb: [18, -12], s: 42, stop: 17, heavy: 1, wall: 1, min: .7 }, e.x - 300, -380, 600, 380, e.t < 32 ? 6 : e.n + (e.fin ? 0 : 1), 4) && e.t >= 32 && (e.fin = 1); if (e.t === 32) { g.chips(e.x, GY + e.y, 14, 'red'); g.shake(18); } if (e.t > 50) e.die = 1; },
    draw(e, c) { drawLattice(c, e); }
  },
  bolt: {
    step(e, g) { const t = e.t - e.wait - 5; if (t === 0) { g.shake(9); g.chips(e.x, GY - 10, 5, 'red'); g.rock(e.x); } if (t >= 0 && t < 7) g.strike(e, { d: 27, kb: [4, -12], s: 32, stop: 5 }, e.x - 72, -700, 144, 700); if (t > 17) e.die = 1; },
    draw(e, c) { drawBolt(c, e); }
  },
  quake: {
    step(e, g) { if (e.t === 1) { g.fx.push({ k: 'crackle', x: e.x, w: 1300, life: 60, max: 60, s: rnd(99) }); for (let i = 0; i < 18; i++) g.rock(e.x + rnd(-620, 620)); } if (e.t < 9 && e.foe.y > -26) g.strike(e, { d: 62, kb: [4, -18], s: 38, stop: 12, heavy: 1 }, e.x - 660, -60, 1320, 60); if (e.t > 30) e.die = 1; },
    draw(e, c) { for (let i = 0; i < 12; i++) { const h = hash(e.x + i * 3.1), l = 70 + h * 120, x = e.x + (i - 5.5) * 112 + (h - .5) * 60; gash(c, x, GY + 8 - l * .9, -Math.PI / 2 + (hash(i * 7.3) - .5) * .9, l, 12 + h * 14, seg(e.t, h * 5, 18 + h * 9), i * 2.3); } }
  },
  arrow: {
    step(e, g) {
      if (!e.b) { e.x += e.vx; const hitR = g.strike(e, { d: 60, kb: [2, -5], s: 40, stop: 10, min: .7 }, e.x - 60, e.y - 60, 120, 130); if (hitR || e.x < g.camL() + 20 || e.x > g.camR() - 20) { e.b = e.t; e.n = 0; e.cd = 0; g.shake(26); } }
      else { const t = e.t - e.b; if (t > 3 && t < 12) g.strike(e, { d: 115, kb: [15, -17], s: 46, stop: 17, heavy: 1, wall: 1, min: .6 }, e.x - 270, -430, 540, 430); if (t > 45) e.die = 1; }
    },
    back(e, c) { if (e.b) drawBlaze(c, e.x, e.t - e.b, 1, 0); }, draw(e, c) { e.b ? drawBlaze(c, e.x, e.t - e.b, 1, 1) : drawArrow(c, e.x, GY + e.y, e.dir, 440, e.t); }
  },
  abyss: { // 召唤魔虚罗，连击后落下重斩。
    step(e, g) {
      const o = e.foe, hold = e.lock && !o.dead; if (hold && e.t < 96) { o.set('hit'); o.stun = 30; o.vx = 0; o.y = lerp(o.y, 0, .25); } if (e.t < 22) e.x = lerp(e.x, o.x, .3);
      if (e.t === 30 || e.t === 54) { e.n = 0; e.cd = 0; g.shake(16); g.chips(o.x, GY - 150, 7, 'red'); if (g.strike(e, { d: 58, kb: [0, 0], s: 40, stop: 8, min: .7, chip: .4, unb: e.lock, fix: 1 }, e.x - 250, -430, 500, 430) === 1) e.lock = 1; }
      if (e.t === 96) { e.n = 0; e.cd = 0; g.shake(32); g.puff('burst', 'red', e.x, GY - 170, 2.9, { rate: 1.6, back: 1, gnd: 1 }); g.chips(e.x, GY - 160, 18, 'red'); for (let i = 0; i < 10; i++) g.rock(e.x + rnd(-320, 320)); g.strike(e, { d: 205, kb: [8, -23], s: 60, stop: 24, heavy: 1, min: .8, chip: .4, unb: e.lock }, e.x - 330, -720, 660, 720); } if (e.t > 142) e.die = 1;
    },
    back(e, c) { drawSummon(c, e); },
    draw(e, c) { const d = e.f.dir; for (const [t, a, L, w] of [[30, .94, 430, 44], [54, -.32, 430, 44], [96, -1, 660, 78]]) { const u = seg(e.t, t - 1, t + 19); if (u <= 0 || u >= 1) continue; spell(c, 'slash', e.x, GY - 203, L * 1.75 * eOut(seg(u, 0, .2)), d, .5, .52, (a + .438) * d, 1 - seg(u, .4, .85)); gash(c, e.x, GY - 203, a * d, L, w, u, t); } } // 三刀和三次命中对上
  },
  storm: {
    step(e, g) {
      const o = e.foe; if (!o.dead && e.t < 116) { o.set('hit'); o.stun = 30; o.vx = 0; o.y = lerp(o.y, 0, .2); o.x += rnd(-4, 4); }
      if (e.t < 104) { (e.L ||= []).push({ x: o.x + rnd(-560, 560), y: rnd(-480, -20), a: rnd(-1.3, 1.3), l: rnd(220, 620), t: e.t }); g.shk = Math.max(g.shk, 8); g.strike(e, { d: 14, kb: [0, 0], s: 30, stop: 0, min: .6, unb: 1, fix: 1 }, o.x - 300, -720, 600, 720, 13, 6); }
      if (e.t === 118) { e.n = 0; e.cd = 0; g.shake(36); e.x = o.x; g.strike(e, { d: 256, kb: [16, -19], s: 60, stop: 24, heavy: 1, wall: 1, min: .8, unb: 1 }, o.x - 600, -720, 1200, 720); } if (e.t > 164) e.die = 1;
    },
    back(e, c) { if (e.t >= 118) drawBlaze(c, e.x, e.t - 118, 1.45, 0); },
    draw(e, c) { const o = e.foe, k = seg(e.t, 100, 118), d = e.f.dir; (e.L || []).forEach((s, i) => { const u = seg(e.t - s.t, -1, 11); if (u > 0 && u < 1) gash(c, s.x, GY + s.y, s.a, s.l, 12 + i % 4 * 9, u, i * 1.7); }); if (e.t >= 100 && e.t < 118) drawArrow(c, lerp(e.f.x + d * 150, o.x, k), GY + lerp(-250, -150, k), d, 460, e.t); if (e.t >= 118) drawBlaze(c, e.x, e.t - 118, 1.45, 1); }
  }
};

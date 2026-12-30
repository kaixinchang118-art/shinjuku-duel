'use strict';
/* Web Audio。音频与画面分开加载，静音、没有声卡或素材加载失败都不阻塞游戏。
   打击、语音和音乐共用一个时钟。暂停时连正在播放的声音也停在原位。 */
const Sound = {
  clips: {}, loading: new Set(), playing: new Set(), scene: 'load', muted: false, unlocked: false,
  init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    } catch { document.querySelectorAll('[data-a=sound]').forEach(b => b.hidden = true); return; }
    const c = this.ctx, limiter = c.createDynamicsCompressor();
    try { this.muted = localStorage.getItem('shinjuku-muted') === '1'; } catch {}
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 1;
    limiter.threshold.value = -5; limiter.knee.value = 4; limiter.ratio.value = 12;
    limiter.attack.value = .002; limiter.release.value = .13;
    this.master.connect(limiter).connect(c.destination);
    this.bed = c.createGain(); this.duck = c.createGain();
    this.bed.connect(this.duck).connect(this.master);
    c.onstatechange = () => {
      if (c.state !== 'running') return;
      this.unlocked = true; this.labels(); this.startMusic();
      if (this.scene === 'select' && Select.who && !this.voice) this.say('pick' + Select.who);
    };
    this.unlocked = c.state === 'running'; this.labels();
    for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
      addEventListener(event, e => {
        if (c.state === 'running' || this.muted || e.code === 'KeyM' || e.target.closest?.('[data-a=sound]')) return;
        this.sync();
      }, true);
    }
    document.addEventListener('visibilitychange', () => this.sync());
    this.load('cues'); this.load('opening');
  },
  load(name) {
    if (!this.ctx || this.loading.has(name)) return;
    this.loading.add(name);
    const s = document.createElement('script');
    s.src = 'assets/audio/' + name + '.js';
    document.head.append(s);
  },
  decode(bank) {
    for (const [name, [duration, data]] of Object.entries(bank)) {
      const bytes = atob(data), arr = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
      this.ctx.decodeAudioData(arr.buffer, buffer => {
        this.clips[name] = { buffer, duration: Math.min(buffer.duration, duration) };
        if (name === this.track) this.startMusic();
        if (this.scene === 'select' && name === 'pick' + Select.who) this.say(name);
      }, () => console.warn('无法解码音频', name));
    }
  },
  labels() {
    document.querySelectorAll('[data-a=sound]').forEach(b => {
      b.textContent = this.muted ? '声音：关' : this.unlocked ? '声音：开' : '开启声音';
      b.setAttribute('aria-pressed', String(!this.muted && this.unlocked));
    });
  },
  sync() {
    const c = this.ctx; if (!c) return;
    if (document.hidden || Main.paused) { if (c.state === 'running') c.suspend().catch(() => {}); }
    else if (c.state !== 'running' && (this.unlocked || !this.muted)) c.resume().catch(() => {});
  },
  toggle() {
    if (!this.ctx) return;
    this.muted = !this.muted && this.unlocked;
    try { localStorage.setItem('shinjuku-muted', this.muted ? '1' : '0'); } catch {}
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, .008);
    if (!this.muted && this.scene === 'title') { Title.start(); this.music(null); this.music('opening', .76); }
    this.labels(); this.sync();
  },

  // 混音。每个声源独立淡出，换角色、重播、跳过结算时不会留下上一段的尾音。
  play(name, volume, pan = 0, rate = 1, music = false, offset = 0, delay = 0) {
    const clip = this.clips[name], c = this.ctx;
    if (!clip || this.scene === 'load' || document.hidden || c.state !== 'running' || (!music && (this.muted || Main.paused))) return;
    const src = c.createBufferSource(), gain = c.createGain(), at = c.currentTime + delay;
    src.buffer = clip.buffer; src.playbackRate.value = rate;
    src.loop = music && name !== 'aftermath'; src.loopEnd = clip.duration;
    src.connect(gain); gain.gain.value = volume;
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner(); p.pan.value = pan; gain.connect(p).connect(this.master);
    } else gain.connect(music ? this.bed : this.master);
    const node = { src, gain, name, start: at - offset, end: at + clip.duration / rate };
    if (!music) this.playing.add(node);
    src.onended = () => { this.playing.delete(node); src.disconnect(); gain.disconnect(); };
    src.start(at, offset % clip.duration);
    return node;
  },
  stop(node, fade = .035) {
    if (!node) return;
    const t = this.ctx.currentTime, g = node.gain.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(0, t, fade / 5);
    node.src.stop(t + fade); this.playing.delete(node);
  },
  clear(keepVoice = false) {
    for (const node of this.playing) if (!keepVoice || node !== this.voice) this.stop(node);
    if (!keepVoice) { this.voice = null; this.nextCall = 0; this.dip(this.duck, 1, 0); }
    this.dip(this.bed, 1, 0);
  },
  dip(bus, amount, seconds) {
    if (!bus) return;
    const g = bus.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(amount, t, .009);
    if (seconds) g.setTargetAtTime(1, t + seconds, .12);
  },
  music(name, volume, fade = .25) {
    if (this.track !== name) { this.stop(this.song, fade); this.song = null; this.track = name; }
    this.level = volume;
    if (this.song) this.song.gain.gain.setTargetAtTime(volume, this.ctx.currentTime, .08);
    else this.startMusic();
  },
  startMusic() {
    if (!this.track || this.song || !this.clips[this.track] || this.ctx.state !== 'running') return;
    // 第一个重拍正好在两张脸撞上的第 14 帧。浏览器等到第一次触摸才允许播放时，从当前画面接入。
    const t = this.scene === 'title' ? (Title.t - Title.HIT) / 60 : 0;
    this.song = this.play(this.track, this.level, 0, 1, true, Math.max(0, t), Math.max(0, -t));
  },
  say(name, minor = false) {
    if (!this.clips[name] || this.muted) return;
    const now = this.ctx.currentTime;
    if (minor && now < this.nextCall) return;
    this.stop(this.voice);
    this.voice = this.play(name, minor ? .86 : 1.12);
    if (!this.voice) return;
    this.nextCall = Math.max(this.voice.end, now + (minor ? 2.4 : 0));
    this.dip(this.duck, minor ? .57 : .31, this.voice.end - now);
  },
  pan(g, x) { return clamp((x - g.cam) / g.half, -1, 1) * .52; },
  fx(name, volume, pan = 0, rate = 1) { this.play(name, volume, pan, rate); },

  // 菜单和漫画分镜只在逻辑帧触发；载入时的试画、插帧都不能出声。
  enter(scene) {
    if (!this.ctx) return;
    const fromSelect = this.scene === 'select' && scene === 'fight';
    this.scene = scene; this.clear(fromSelect);
    if (scene === 'title') { this.music(null); this.music('opening', .76); }
    if (scene === 'select') { this.load('battle'); this.music('opening', .51); this.fx('dash', .29); }
    if (scene === 'show') this.music('opening', .34);
    if (scene === 'fight') {
      this.load('victory'); this.music(null, 0, .58); this.fx('rise', .28, 0, .79);
      if (fromSelect && Select.who !== Main.me) this.say('pick' + Main.me);
    }
    if (scene === 'ending') this.music('aftermath', 1.35);
    this.sync();
  },
  title(t) {
    const q = (t - Title.HIT) % Title.LOOP;
    if (t === 1) this.fx('dash', .36, -.2, 1.25);
    if (q === 0) this.fx('stamp', t === Title.HIT ? .55 : .31);
    for (const [at] of Title.CUTS) if (q === at) this.fx('slash', .34, -.32 + (at - Title.CUTS[0][0]) * .033, 1.25 - (at - Title.CUTS[0][0]) * .023);
    if (q === Title.ARC) this.fx('arc', .42, .32);
    if (q === Title.LOOP - 72) this.fx('rise', .18);
  },
  pick(id) {
    this.clear();
    this.fx(id === 1 ? 'arc' : 'slash', .43, id === 1 ? -.26 : .26);
    this.say('pick' + id);
  },
  intro(t, first) {
    if (t === (first ? 26 : 15)) this.fx('stamp', .63);
    if (t === Versus.CUT) this.fx(first ? 'slash' : 'dash', .55, 0, .86);
    if (t === 96) { this.music('battle', .45); this.fx('blast', .45, 0, 1.32); }
  },
  ending(phase, t, id) {
    if (phase === 'lose') {
      if (t === (id === '1' ? 54 : 18)) this.fx(id === '1' ? 'slash' : 'dash', .46, 0, .74);
      if (t === (id === '1' ? 176 : 150)) this.fx('pulse', .33);
    } else {
      if (!t) { this.music('victory', .65, .09); this.fx('dash', .37); }
      if (t === 34) this.fx('stamp', .42);
      if (t === 44) this.say('win' + id);
    }
  },

  // 按实际命中结算选声。快拳交错用不同的掌击和躯干声，重击让伴奏短暂让位。
  impact(g, att, vic, lv, spell, flash) {
    const pan = this.pan(g, vic.x), i = vic.cn % 3, rate = (att.id === '1' ? 1.03 : .94) + (i - 1) * .045;
    if (flash) { this.dip(this.bed, .06, .52); this.fx('flash', .94, pan); return; }
    if (lv >= 3) {
      this.dip(this.bed, .48, lv > 3 ? .32 : .18);
      this.fx('heavy' + i, lv > 3 ? .92 : .82, pan, rate * (lv > 3 ? .84 : 1));
    } else this.fx('hit' + (i + (lv === 2 ? 3 : 0)), lv === 2 ? .76 : spell ? .42 : .67, pan, rate);
    if (spell && ['pillar', 'bolt', 'abyss'].includes(spell)) return; // 刀落的那一帧已有破空声
    if (spell || att.form === 'b' && lv >= 2) this.fx(att.id === '1' ? 'zap' : 'slash', lv >= 3 ? .4 : .23, pan, rate * 1.22);
  },
  cast(f) {
    const one = f.id === '1', b = f.form === 'b', k = f.mname;
    if (one && (k === 'u' || k === 'au')) this.say('blue', true);
    if (one && (k === 'x' || b && k === 'su')) this.say('red', true);
    if (!one && (k === 'u' || k === 'x')) this.say(b && k === 'x' ? 'fire' : 'cleave', true);
    if (k === 'x' || k === 'su') this.fx('arc', .3, 0, 1.3);
  },
  panel(c) {
    const id = c.f.id, one = id === '1', at = t => c.t === Math.round(t * c.dur / LEN[c.k]);
    if (c.t === 1) {
      this.fx('dash', .37, 0, .8);
      if (c.k === 'domain') this.say('domain' + id);
    }
    if (c.k === 'awaken') {
      if (at(one ? 18 : 60)) this.say('awaken' + id);
      if (at(one ? 48 : 96)) this.fx(one ? 'arc' : 'slash', .47);
      if (at(138)) this.fx('blast', .34);
    } else if (c.k === 'ult') {
      if (at(one ? 21 : 44)) this.say('ult' + id);
      if (at(one ? 68 : 92)) this.fx(one ? 'zap' : 'crash', .42);
    } else if (at(one ? 92 : 68)) this.fx(one ? 'arc' : 'slash', .45);
    if (at(LEN[c.k] - 16)) this.fx('dash', .31);
  },
  projectile(g, e) {
    const t = e.t, k = e.k, pan = this.pan(g, e.x);
    if (t === 1) {
      if (k === 'orb' || k === 'pull' || k === 'still') this.fx('arc', .47, pan, k === 'still' ? .55 : 1);
      if (k === 'star' && !e.home && e.vx === e.dir * 7) this.fx('zap', .38, pan);
      if (k === 'blade' || k === 'lattice') this.fx('slash', .49, pan);
      if (k === 'blast' || k === 'arrow' || k === 'storm') this.fx('blast', .39, pan, 1.25);
      if (k === 'hollow' || k === 'abyss') this.fx('rise', .35, pan);
      if (k === 'quake' || k === 'spikes' && e.vx > 0) this.fx('crash', .46, pan);
    }
    if (k === 'bolt' && t === e.wait + 5 || k === 'pillar' && t === 18 || k === 'abyss' && (t === 30 || t === 54)) this.fx('slash', .38, pan);
    if (k === 'hollow' && t === ENT.hollow.FUSE) this.fx('zap', .57, pan);
    if (k === 'hollow' && t === ENT.hollow.GO || k === 'storm' && t === 100) this.fx('dash', .52, pan);
    if (k === 'still' && t === 80) this.fx('rise', .33, pan);
    if (k === 'storm' && t === 118 || k === 'abyss' && t === 96 || k === 'still' && t === 140 ||
        (k === 'arrow' || k === 'hollow') && e.b === t || k === 'orb' && e.burst && e.die) this.fx('blast', .54, pan);
  }
};

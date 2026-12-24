'use strict';
// TRAILBLAZER - a from-scratch tribute remake. Pure canvas, no dependencies.

const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let W, H, DPR, F, HY, vignette;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  F = H * 0.95; HY = H * 0.36;
  vignette = document.createElement('canvas');
  vignette.width = W; vignette.height = H;
  const v = vignette.getContext('2d');
  const g = v.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, Math.max(W, H) * 0.8);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.65)');
  v.fillStyle = g; v.fillRect(0, 0, W, H);
}
addEventListener('resize', resize); resize();

// ---------- utils ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------- data ----------
const T = { N: 0, H: 1, F: 2, S: 3, J: 4, R: 5, E: 6 };
const TCOL = { 2: [40, 255, 130], 3: [255, 50, 70], 4: [60, 170, 255], 5: [255, 210, 40] };
const THEMES = [
  { a: [70, 40, 130], b: [110, 70, 190], sky: [[8, 4, 28], [80, 20, 100], [255, 110, 90]], sun: [255, 230, 120], sun2: [255, 50, 150], mount: [35, 10, 60], vd: [4, 2, 14], ball: [255, 60, 140] },
  { a: [20, 70, 110], b: [60, 140, 190], sky: [[2, 8, 25], [10, 50, 100], [120, 220, 255]], sun: [230, 255, 255], sun2: [60, 160, 255], mount: [10, 30, 60], vd: [1, 4, 14], ball: [40, 200, 255] },
  { a: [110, 30, 10], b: [170, 70, 20], sky: [[20, 2, 2], [110, 20, 5], [255, 150, 40]], sun: [255, 240, 150], sun2: [255, 60, 0], mount: [50, 8, 4], vd: [14, 2, 0], ball: [255, 140, 30] },
  { a: [20, 80, 30], b: [60, 140, 50], sky: [[2, 12, 6], [20, 70, 30], [190, 255, 90]], sun: [240, 255, 180], sun2: [60, 255, 120], mount: [8, 35, 14], vd: [1, 8, 3], ball: [120, 255, 60] },
  { a: [100, 80, 20], b: [170, 140, 40], sky: [[15, 10, 2], [90, 55, 10], [255, 210, 110]], sun: [255, 255, 210], sun2: [255, 160, 30], mount: [50, 32, 8], vd: [10, 6, 1], ball: [255, 210, 60] },
  { a: [40, 40, 50], b: [110, 110, 125], sky: [[3, 3, 6], [35, 30, 50], [200, 190, 230]], sun: [255, 255, 255], sun2: [170, 120, 255], mount: [18, 16, 28], vd: [3, 3, 6], ball: [200, 140, 255] },
];
const COURSES = [
  { name: 'FIRST ROLL', len: 320, seed: 11, theme: 0, jumps: 8 },
  { name: 'ICE CIRCUIT', len: 380, seed: 23, theme: 1, jumps: 8 },
  { name: 'LAVA RUN', len: 430, seed: 37, theme: 2, jumps: 7 },
  { name: 'TOXIC MAZE', len: 480, seed: 41, theme: 3, jumps: 7 },
  { name: 'GOLDEN MILE', len: 530, seed: 59, theme: 4, jumps: 6 },
  { name: 'GHOST LINE', len: 580, seed: 67, theme: 5, jumps: 6 },
  { name: 'NEON FURY', len: 640, seed: 73, theme: 0, jumps: 5 },
  { name: 'THE GAUNTLET', len: 720, seed: 97, theme: 2, jumps: 5 },
];
COURSES.forEach((c, i) => c.time = Math.round(c.len / (10.5 + i * 0.55) + 8 - i * 0.4));

function genCourse(ci) {
  const c = COURSES[ci], R = rng(c.seed), d = ci, len = c.len, g = [];
  for (let r = 0; r < len + 60; r++) g.push([0, 0, 0, 0, 0]);
  const ri = n => Math.floor(R() * n);
  let safe = 2, prev = 2, trans = 0, k6 = 0;
  const step = () => { // wander the guaranteed-safe lane, with overlap
    if (++k6 % 6 === 0) { prev = safe; safe = clamp(safe + ri(3) - 1, 0, 4); trans = 4; }
    else trans--;
  };
  const prot = l => l === safe || (trans > 0 && l === prev);
  const pats = ['clear', 'holes', 'strip', 'slow', 'holes', 'wall', 'chasm', 'bridge', 'reverse', 'mixed', 'holes', 'bridge'];
  const avail = pats.slice(0, Math.min(pats.length, 5 + d * 1.2 | 0));
  let r = 20;
  while (r < len - 16) {
    const p = avail[ri(avail.length)];
    if (p === 'clear') r += 3 + ri(5);
    else if (p === 'holes') {
      const n = 8 + ri(12), pr = 0.16 + d * 0.035;
      for (let k = 0; k < n; k++, r++) { step(); for (let l = 0; l < 5; l++) if (!prot(l) && R() < pr) g[r][l] = T.H; }
    } else if (p === 'strip') {
      if (R() < 0.4) { g[r] = [2, 2, 2, 2, 2]; r += 3; }
      else { const L = ri(5), n = 6 + ri(8); for (let k = 0; k < n; k++) g[r + k][L] = T.F; r += n; }
    } else if (p === 'slow') {
      const n = 6 + ri(8);
      for (let k = 0; k < n; k++, r++) for (let l = 0; l < 5; l++) if (R() < 0.3 + d * 0.03) g[r][l] = T.S;
    } else if (p === 'wall') {
      const n = 2 + ri(3);
      for (let w = 0; w < n; w++) {
        for (let k = 0; k < 6; k++, r++) step();
        for (let l = 0; l < 5; l++) if (!prot(l) && !(d < 3 && Math.abs(l - safe) === 1)) g[r][l] = T.H;
        r++;
      }
    } else if (p === 'chasm') {
      g[r - 1] = [0, 0, 0, 0, 0];
      g[r] = [4, 4, 4, 4, 4];
      const gap = 2 + (d > 3 ? 1 : 0);
      for (let k = 1; k <= gap; k++) g[r + k] = [1, 1, 1, 1, 1];
      r += gap + 5;
    } else if (p === 'bridge') {
      const n = 10 + ri(10);
      for (let k = 0; k < n; k++, r++) { step(); for (let l = 0; l < 5; l++) if (!prot(l) && !(d < 5 && Math.abs(l - safe) === 1 && R() < 0.6)) g[r][l] = T.H; }
      r += 2;
    } else if (p === 'reverse') {
      g[r] = [5, 5, 5, 5, 5]; r += 2;
      const n = 8 + ri(6);
      for (let k = 0; k < n; k++, r++) { step(); for (let l = 0; l < 5; l++) if (!prot(l) && R() < 0.15) g[r][l] = T.H; }
    } else if (p === 'mixed') {
      const n = 10 + ri(10);
      for (let k = 0; k < n; k++, r++) {
        step();
        for (let l = 0; l < 5; l++) {
          const x = R();
          if (x < 0.12 + d * 0.02 && !prot(l)) g[r][l] = T.H;
          else if (x < 0.22) g[r][l] = T.F;
          else if (x < 0.3) g[r][l] = T.S;
        }
      }
    }
    r += 1 + ri(3);
  }
  for (let k = 0; k < 4; k++) g[len + k] = [6, 6, 6, 6, 6];
  return g;
}

// ---------- persistence ----------
const SAVE = JSON.parse(localStorage.getItem('trailblazer') || '{"unlock":0,"best":{}}');
const save = () => localStorage.setItem('trailblazer', JSON.stringify(SAVE));

// ---------- audio ----------
const AU = {
  ac: null, master: null, musicOn: true, step: 0, next: 0,
  init() {
    if (this.ac) return;
    const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ac.createGain(); this.master.gain.value = 0.5;
    const comp = ac.createDynamicsCompressor(); this.master.connect(comp); comp.connect(ac.destination);
    this.mus = ac.createGain(); this.mus.gain.value = 0.32; this.mus.connect(this.master);
    // rolling noise
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), dt = buf.getChannelData(0);
    for (let i = 0; i < dt.length; i++) dt[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    this.rollF = ac.createBiquadFilter(); this.rollF.type = 'bandpass'; this.rollF.Q.value = 1.2;
    this.rollG = ac.createGain(); this.rollG.gain.value = 0;
    src.connect(this.rollF); this.rollF.connect(this.rollG); this.rollG.connect(this.master); src.start();
    // delay for music
    this.dly = ac.createDelay(); this.dly.delayTime.value = 0.1875;
    const fb = ac.createGain(); fb.gain.value = 0.35; this.dly.connect(fb); fb.connect(this.dly);
    this.dly.connect(this.mus);
    // ---- guitar rig: pre-EQ -> asymmetric tube clip -> cab sim, two takes panned L/R ----
    const mkCurve = (k, asym) => { const c = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = i / 1024 - 1; c[i] = (Math.tanh(k * (x + asym)) - Math.tanh(k * asym)) * 0.85; } return c; };
    const rig = (pan, drive, out) => {
      const inp = ac.createGain();
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
      const mid = ac.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 800; mid.gain.value = 6; mid.Q.value = 0.7;
      const sh1 = ac.createWaveShaper(); sh1.curve = mkCurve(drive, 0.08); sh1.oversample = '4x';
      const sh2 = ac.createWaveShaper(); sh2.curve = mkCurve(3, -0.05); sh2.oversample = '4x';
      const notch = ac.createBiquadFilter(); notch.type = 'peaking'; notch.frequency.value = 420; notch.gain.value = -7; notch.Q.value = 1.2;
      const pres = ac.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 2600; pres.gain.value = 5; pres.Q.value = 1;
      const cab1 = ac.createBiquadFilter(); cab1.type = 'lowpass'; cab1.frequency.value = 5200; cab1.Q.value = 0.9;
      const cab2 = ac.createBiquadFilter(); cab2.type = 'lowpass'; cab2.frequency.value = 7000;
      const thump = ac.createBiquadFilter(); thump.type = 'lowshelf'; thump.frequency.value = 140; thump.gain.value = 4;
      const g = ac.createGain(); g.gain.value = out;
      const pn = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (pn.pan) pn.pan.value = pan;
      inp.connect(hp); hp.connect(mid); mid.connect(sh1); sh1.connect(sh2); sh2.connect(notch); notch.connect(pres); pres.connect(cab1); cab1.connect(cab2); cab2.connect(thump); thump.connect(g); g.connect(pn); pn.connect(this.mus);
      return inp;
    };
    this.gtrL = rig(-0.7, 22, 0.2); this.gtrR = rig(0.7, 20, 0.2);
    this.gtr = this.gtrL; this.gtrF = { frequency: { setValueAtTime() {} } };
    const leadIn = rig(0.1, 14, 0.3);
    this.lead = ac.createGain(); this.lead.connect(leadIn);
    const lsend = ac.createGain(); lsend.gain.value = 0.25; this.lead.connect(lsend); lsend.connect(this.dly);
    // small room reverb for space
    const rv = ac.createConvolver(), rl = ac.sampleRate * 1.6, ir = ac.createBuffer(2, rl, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < rl; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3); }
    rv.buffer = ir; const rg = ac.createGain(); rg.gain.value = 0.18; leadIn.connect(rv); this.dly.connect(rv); rv.connect(rg); rg.connect(this.mus);
    this.dly.delayTime.value = 60 / 170 * 0.75;
    this.next = ac.currentTime + 0.1;
    setInterval(() => this.sched(), 25);
  },
  tone(f, dur, type = 'square', vol = 0.2, f2 = null, when = 0, dest = null) {
    if (!this.ac) return;
    const t = this.ac.currentTime + when, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  roll(level, speed) {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    this.rollG.gain.setTargetAtTime(level * 0.25, t, 0.05);
    this.rollF.frequency.setTargetAtTime(200 + speed * 45, t, 0.05);
  },
  sched() {
    const ac = this.ac;
    while (this.next < ac.currentTime + 0.12) {
      if (this.musicOn) this.playStep(this.step, this.next);
      this.step++; this.next += this.stepDur || 0.14;
    }
  },
  pluck(m, t, dur, vol, dest, det = 0) {
    const ac = this.ac, f = 440 * Math.pow(2, (m - 69) / 12);
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
    const o2 = ac.createOscillator(); o2.type = 'square'; o2.frequency.value = f * 1.002; const g2 = ac.createGain(); g2.gain.value = 0.35; o2.connect(g2);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(vol * 0.6, t + Math.min(0.15, dur)); g.gain.setValueAtTime(vol * 0.6, t + Math.max(0.01, dur - 0.03)); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g2.connect(g); g.connect(dest); [o, o2].forEach(x => { x.start(t); x.stop(t + dur + 0.03); });
  },
  pick(t, dest, vol) {
    const n = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    n.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = 3000; f.Q.value = 0.8;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.012);
    n.connect(f); f.connect(g); g.connect(dest); n.start(t, Math.random()); n.stop(t + 0.02);
  },
  leadNote(m, t, dur, vol, o = {}) {
    const ac = this.ac, f = 440 * Math.pow(2, (m - 69) / 12);
    const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = f;
    const osc2 = ac.createOscillator(); osc2.type = 'sawtooth'; osc2.frequency.value = f; osc2.detune.value = 7;
    const det = ac.createGain(); det.gain.value = 1; det.connect(osc.detune); det.connect(osc2.detune);
    const cst = ac.createConstantSource ? ac.createConstantSource() : null;
    if (cst) {
      cst.connect(det); cst.offset.setValueAtTime(o.bend ? -100 * o.bend : 0, t);
      if (o.bend) cst.offset.setTargetAtTime(0, t + 0.05, 0.06); // bend up into the note
      if (o.bend && dur > 0.6) { cst.offset.setValueAtTime(0, t + dur * 0.7); cst.offset.setTargetAtTime(-100 * o.bend, t + dur * 0.75, 0.08); } // release
      cst.start(t); cst.stop(t + dur + 0.05);
    }
    if (o.vib) { // delayed, widening vibrato
      const v = ac.createOscillator(), vg = ac.createGain(); v.frequency.value = 5.6;
      vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(0, t + Math.min(0.25, dur * 0.4)); vg.gain.linearRampToValueAtTime(28, t + dur);
      v.connect(vg); vg.connect(det); v.start(t); v.stop(t + dur + 0.05);
    }
    const g = ac.createGain(), a = o.tap ? 0.003 : 0.006;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(vol * 0.75, t + Math.min(0.2, dur)); g.gain.setValueAtTime(vol * 0.75, t + Math.max(0.01, dur - 0.03)); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    let out = g;
    if (o.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = o.pan; g.connect(p); out = p; }
    osc.connect(g); osc2.connect(g); out.connect(this.lead);
    [osc, osc2].forEach(x => { x.start(t); x.stop(t + dur + 0.05); });
    if (!o.tap) this.pick(t, this.lead, 0.04); else this.pick(t, this.lead, 0.02);
  },
  buildSong() {
    // Grieg - In the Hall of the Mountain King (public domain), metal arrangement.
    // Notes in eighths: [midi, len]. Roots per half bar.
    const A = [[59,1],[61,1],[62,1],[64,1],[66,1],[62,1],[66,2], [65,1],[61,1],[65,2],[64,1],[60,1],[64,2],
               [59,1],[61,1],[62,1],[64,1],[66,1],[62,1],[66,1],[71,1], [69,1],[66,1],[62,1],[66,1],[69,4]];
    const Ar = [47,47, 49,48, 47,47, 50,42];
    const B = [[66,1],[68,1],[70,1],[71,1],[73,1],[70,1],[73,2], [74,1],[70,1],[74,2],[73,1],[70,1],[73,2],
               [66,1],[68,1],[70,1],[71,1],[73,1],[70,1],[73,1],[78,1], [76,1],[73,1],[70,1],[73,1],[76,4]];
    const Br = [42,42, 50,49, 42,42, 45,42];
    // sections: [phrase, roots, bpm, style]  style: 0 intro, 1 gallop, 2 double-bass, 3 twin-lead finale
    const plan = [[A,Ar,105,0],[A,Ar,118,0],[A,Ar,130,1],[B,Br,138,1],[A,Ar,146,1],[B,Br,154,2],
                  [A,Ar,164,2],[B,Br,174,2],[A,Ar,186,3],[B,Br,196,3],[A,Ar,206,3],[null,[47,47,47,47,47,47,47,47],206,4]];
    const song = [];
    for (const [ph, rt, bpm, st] of plan) {
      const steps = []; for (let k = 0; k < 64; k++) steps.push({ m: 0, len: 0, root: rt[k >> 3], bpm, st, k });
      if (ph) { let pos = 0; for (const [m, l] of ph) { steps[pos].m = m; steps[pos].len = l * 2; pos += l * 2; } }
      song.push(...steps);
    }
    this.song = song; this.loopFrom = 64 * 2;
  },
  playStep(s, t) {
    const ac = this.ac, hz = m => 440 * Math.pow(2, (m - 69) / 12);
    if (!this.song) this.buildSong();
    const idx = s < this.song.length ? s : this.loopFrom + (s - this.song.length) % (this.song.length - this.loopFrom);
    const e = this.song[idx], i = e.k & 15, st = e.st, root = e.root, sx = 60 / e.bpm / 4;
    this.stepDur = sx;
    const voice = (m, dur, vol, bus, type = 'sawtooth', det = 0) => {
      const o = ac.createOscillator(); o.type = type; o.frequency.value = hz(m); o.detune.value = det;
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.setValueAtTime(vol, t + Math.max(0.01, dur - 0.03)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02); return o;
    };
    // rhythm guitar
    const gal = [1, 0, 1, 1];
    let hitG = false, gDur = sx * 0.9;
    if (st === 0) hitG = (e.k & 7) === 0, gDur = sx * 7;
    else if (st === 4) hitG = e.k % 16 === 0, gDur = sx * 15;
    else hitG = gal[i & 3] === 1;
    if (hitG) {
      const muted = gDur < sx * 2;
      [[this.gtrL, 0, -4], [this.gtrR, 0.006 + Math.random() * 0.006, 5]].forEach(([bus, off, det]) => {
        const pm = ac.createBiquadFilter(); pm.type = 'lowpass';
        pm.frequency.setValueAtTime(muted ? 2200 : 6000, t + off); pm.frequency.exponentialRampToValueAtTime(muted ? 500 : 2500, t + off + Math.min(gDur, 0.5));
        pm.connect(bus);
        for (const iv of [0, 7, 12]) this.pluck(root + iv, t + off + iv * 0.0012, gDur, st === 0 ? 0.07 : 0.12, pm, det + (Math.random() - 0.5) * 6);
        this.pick(t + off, pm, muted ? 0.05 : 0.08);
      });
      voice(root - 12, Math.min(gDur, sx * 1.5), 0.32, this.mus, 'triangle');
    }
    // lead
    if (e.m) {
      const m = e.m + (st === 0 ? 0 : 12), dur = e.len * sx;
      if (st === 3 && e.len >= 4) {
        // tapping run: right-hand tap high, pull-offs to fretted notes (triad arpeggio, 16th triplets)
        const tri = [m + 12, m + 7, m + 3 + (e.m === 69 || e.m === 76 ? 1 : 0), m + 7], n = Math.floor(dur / (sx * 2 / 3));
        for (let k = 0; k < n; k++) this.leadNote(tri[k % 4], t + k * sx * 2 / 3, sx * 2 / 3 + 0.02, 0.11, { tap: k % 4 === 0 });
      } else {
        const bend = e.len >= 4 && st >= 1 ? 2 : (e.len === 2 && (e.k % 16) === 6 && st >= 2 ? 1 : 0);
        this.leadNote(m, t, dur, st === 0 ? 0.08 : 0.12, { bend, vib: e.len >= 2 });
        if (st === 3) this.leadNote(m + (e.m % 12 === 11 || e.m % 12 === 6 ? 4 : 3), t + 0.004, dur, 0.07, { bend, vib: e.len >= 2, pan: 0.5 });
      }
    }
    // drums
    const kick = () => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.06);
      g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + 0.1);
    };
    const noise = (hp, vol, dur, type = 'highpass') => {
      const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      n.buffer = this.noiseBuf; f.type = type; f.frequency.value = hp;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(f); f.connect(g); g.connect(this.mus); n.start(t, Math.random()); n.stop(t + dur + 0.02);
    };
    const snare = () => {
      noise(1800, 0.45, 0.16, 'bandpass');
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle';
      o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
      g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + 0.12);
    };
    if (st === 0) { if (i % 8 === 0) kick(); if (e.k >= 48 && e.k % 2 === 0 && idx >= 64) snare(); } // build-up roll
    else if (st === 1) { if (i % 4 === 0 || i % 4 === 3) kick(); if (i === 4 || i === 12) snare(); if (i % 2 === 0) noise(8000, 0.06, 0.05); }
    else if (st === 2 || st === 3) { kick(); if (i === 4 || i === 12) snare(); if (i % 2 === 0) noise(6000, 0.08, 0.08); if (st === 3 && e.k >= 60) snare(); }
    else if (st === 4) { if (e.k % 16 === 0) { kick(); noise(4000, 0.35, 1.5); } }
    if (st > 0 && st < 4 && i === 0 && (e.k & 31) === 0) noise(5000, 0.25, 1.2);
  },
};

// ---------- input ----------
const keys = {}, pressed = {};
addEventListener('keydown', e => {
  AU.init(); if (AU.ac.state === 'suspended') AU.ac.resume();
  if (!keys[e.code]) pressed[e.code] = true;
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => keys[e.code] = false);
const hit = (...c) => c.some(k => pressed[k]);
const held = (...c) => c.some(k => keys[k]);

// ---------- game state ----------
const RAD = 0.36, GRAV = 20, VMAX = 20, VMIN = 3;
let state = 'title', course = 0, grid = genCourse(0), th = THEMES[0];
let ball, cam = { x: 0, y: 1.4, z: -3 }, timeLeft = 0, stateT = 0, shake = 0, selIdx = 0, msg = '', msgT = 0;
const parts = [];
const stars = [], deep = [];
for (let i = 0; i < 220; i++) stars.push({ x: Math.random(), y: Math.random(), s: Math.random() * 1.6 + 0.3, p: Math.random() * 6 });
for (let i = 0; i < 160; i++) deep.push({ x: (Math.random() - 0.5) * 90, y: -3 - Math.random() * 30, z: Math.random() * 90 });
const mountains = [[], []];
{ const R = rng(5); for (let L = 0; L < 2; L++) { let h = 0.5; for (let i = 0; i < 128; i++) { h = clamp(h + (R() - 0.5) * 0.35, 0.1, 1); mountains[L].push(h); } } }

function newBall() { return { x: 0, y: 0, z: 2.5, vy: 0, v: 6, roll: 0, jumps: COURSES[course].jumps, rev: 0, falling: 0, air: false, demo: false }; }
function loadCourse(i, demo = false) {
  course = i; grid = genCourse(i); th = THEMES[COURSES[i].theme];
  ball = newBall(); ball.demo = demo; if (demo) ball.jumps = 99;
  timeLeft = COURSES[i].time; parts.length = 0;
  cam.x = 0; cam.z = ball.z - 3.2;
}
loadCourse(0, true);

const tileAt = (r, l) => (r < 0 || r >= grid.length || l < 0 || l > 4) ? T.H : grid[r][l];

function burst(x, y, z, col, n, sp = 3, life = 0.8) {
  for (let i = 0; i < n; i++) parts.push({ x, y, z, vx: (Math.random() - 0.5) * sp, vy: Math.random() * sp, vz: (Math.random() - 0.3) * sp, col, life, max: life });
}

// ---------- autopilot (demo + finish rollout) ----------
function ai(b) {
  const r0 = Math.floor(b.z), cur = clamp(Math.floor(b.x + 2.5), 0, 4);
  let best = cur, bestC = 1e9;
  for (let l = 0; l < 5; l++) {
    let c = Math.abs(l - cur) * 0.6;
    for (let k = 1; k < 9; k++) { const t = tileAt(r0 + k, l); if (t === T.H) c += (10 - k) * 2; if (t === T.S) c += 0.6; if (t === T.F) c -= 0.4; }
    if (c < bestC) { bestC = c; best = l; }
  }
  const tx = best - 2, dir = Math.abs(tx - b.x) > 0.08 ? Math.sign(tx - b.x) : 0;
  const zr = Math.floor(b.z + 0.15 + b.v * 0.06), lx = Math.floor(b.x + 2.5);
  const ahead = Math.abs(b.x) > 2.3 || tileAt(zr, lx) === T.H;
  return { dir, acc: b.v < 9 ? 1 : 0, brake: b.v > 11 ? 1 : 0, jump: ahead };
}

// ---------- update ----------
function update(dt) {
  stateT += dt; msgT -= dt;
  const b = ball;
  const playing = state === 'play';
  let ctl = { dir: 0, acc: 0, brake: 0, jump: false };
  if (b.demo || state === 'done') ctl = ai(b);
  else if (playing) {
    ctl.dir = (held('ArrowRight', 'KeyD') ? 1 : 0) - (held('ArrowLeft', 'KeyA') ? 1 : 0);
    if (b.rev > 0) ctl.dir = -ctl.dir;
    ctl.acc = held('ArrowUp', 'KeyW'); ctl.brake = held('ArrowDown', 'KeyS'); ctl.jump = hit('Space');
  }
  const moving = playing || state === 'done' || state === 'title' || state === 'select';
  if (moving) {
    if (b.falling > 0) {
      b.falling += dt; b.vy -= GRAV * dt; b.y += b.vy * dt; b.z += b.v * 0.25 * dt;
      if (b.falling > 1.3) respawn(b);
    } else {
      b.rev = Math.max(0, b.rev - dt);
      if (ctl.acc) b.v += 9 * dt;
      if (ctl.brake) b.v -= 14 * dt;
      if (b.v > VMAX) b.v -= 6 * dt;
      b.v = clamp(b.v, VMIN, VMAX + 8);
      b.x += ctl.dir * (5.5 + b.v * 0.08) * dt;
      b.z += b.v * dt;
      b.roll += b.v * dt / RAD;
      if (ctl.jump && !b.air && b.jumps > 0) { b.jumps--; jump(b, 6.5); AU.tone(300, 0.25, 'square', 0.15, 900); }
      if (b.air) {
        b.vy -= GRAV * dt; b.y += b.vy * dt;
        if (b.y <= 0) { b.y = 0; b.air = false; shake = 0.25; burst(b.x, 0, b.z, [255, 255, 255], 10, 2.5, 0.5); AU.tone(120, 0.12, 'triangle', 0.25, 60); }
      }
      if (!b.air) {
        const r = Math.floor(b.z), l = Math.floor(b.x + 2.5), t = (Math.abs(b.x) > 2.5) ? T.H : tileAt(r, l);
        if (t === T.H) { b.falling = 0.001; b.vy = 0; AU.tone(600, 1.0, 'sawtooth', 0.15, 50); }
        else if (t === T.F) { b.v = Math.min(VMAX + 8, b.v + 32 * dt); if (Math.random() < 0.6) burst(b.x, 0.05, b.z, TCOL[2], 1, 2, 0.5); if (Math.random() < 0.15) AU.tone(800 + b.v * 20, 0.06, 'sine', 0.05); }
        else if (t === T.S) { b.v = Math.max(VMIN, b.v - 26 * dt); if (Math.random() < 0.3) burst(b.x, 0.05, b.z, TCOL[3], 1, 1, 0.4); }
        else if (t === T.J) { jump(b, 7.5); burst(b.x, 0, b.z, TCOL[4], 20, 4, 0.7); AU.tone(200, 0.4, 'sine', 0.25, 1200); }
        else if (t === T.R && b.rev < 3.5) { b.rev = 4; flash('CONTROLS REVERSED'); burst(b.x, 0, b.z, TCOL[5], 20, 4, 0.7); AU.tone(900, 0.3, 'square', 0.12, 300); }
      }
    }
    AU.roll(!b.air && !b.falling && (playing || state === 'done') ? 1 : 0, b.v);
    if (playing) {
      timeLeft -= dt;
      if (timeLeft < 10 && Math.floor(timeLeft) !== Math.floor(timeLeft + dt)) AU.tone(1000, 0.08, 'square', 0.1);
      if (timeLeft <= 0) { timeLeft = 0; state = 'timeout'; stateT = 0; AU.tone(400, 1.2, 'sawtooth', 0.2, 60); }
      if (b.z >= COURSES[course].len) finish();
    }
    if (b.demo && b.z > COURSES[course].len + 10) loadCourse((course + 1) % COURSES.length, true);
    if (state === 'done') b.v = Math.max(5, b.v - 4 * dt);
  } else AU.roll(0, 0);

  // camera
  const tz = b.z - 3.2;
  cam.z = b.falling ? lerp(cam.z, tz, 0.02) : tz;
  cam.x = lerp(cam.x, b.x * 0.55, 1 - Math.pow(0.002, dt));
  cam.y = lerp(cam.y, 1.45 + Math.max(0, b.y) * 0.35, 1 - Math.pow(0.01, dt));
  shake = Math.max(0, shake - dt);

  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.vy -= 6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0) { p.y = 0; p.vy *= -0.4; }
  }
  for (const s of deep) { if (s.z - cam.z < 1) { s.z += 90; s.x = cam.x + (Math.random() - 0.5) * 90; } }
}
function jump(b, v) { b.air = true; b.vy = v; b.y = Math.max(b.y, 0.001); }
function flash(m) { msg = m; msgT = 2; }
function respawn(b) {
  let r = Math.floor(b.z) - 3;
  for (; r > 0; r--) {
    let bestL = -1, bd = 9;
    for (let l = 0; l < 5; l++) {
      let ok = true; for (let k = 0; k < 3; k++) if (tileAt(r + k, l) === T.H || tileAt(r + k, l) === T.J) ok = false;
      if (ok && Math.abs(l - 2 - b.x) < bd) { bd = Math.abs(l - 2 - b.x); bestL = l; }
    }
    if (bestL >= 0) { b.x = bestL - 2; break; }
  }
  b.z = r + 0.5; b.y = 0; b.vy = 0; b.air = false; b.falling = 0; b.v = 5; b.rev = 0;
  cam.z = b.z - 3.2;
}
function finish() {
  state = 'done'; stateT = 0;
  const t = Math.round(timeLeft * 100) / 100, key = String(course);
  const prevBest = SAVE.best[key];
  if (prevBest === undefined || t > prevBest) SAVE.best[key] = t;
  SAVE.unlock = Math.max(SAVE.unlock, Math.min(COURSES.length - 1, course + 1)); save();
  burst(ball.x, 0.3, ball.z + 2, [255, 255, 255], 80, 8, 1.5);
  [0, 4, 7, 12].forEach((n, i) => AU.tone(440 * Math.pow(2, n / 12), 0.4, 'square', 0.15, null, i * 0.12));
}

// ---------- rendering ----------
function P(x, y, z) { const s = F / (z - cam.z); return [W / 2 + (x - cam.x) * s, HY + (cam.y - y) * s, s]; }
function quad(a, b, c, d) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); }
function polyG(pts, cx, cz) { ctx.beginPath(); pts.forEach((p, i) => { const q = P(cx + p[0], 0.002, cz + p[1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); }
const GLYPH = {
  2: [[[-0.3, -0.28], [0, 0.02], [0.3, -0.28], [0.3, -0.08], [0, 0.22], [-0.3, -0.08]]],
  3: [[[-0.32, -0.22], [0.32, -0.22], [0.32, -0.08], [-0.32, -0.08]], [[-0.32, 0.08], [0.32, 0.08], [0.32, 0.22], [-0.32, 0.22]]],
  4: [[[0, -0.3], [0.3, 0], [0, 0.3], [-0.3, 0]]],
  5: [[[-0.35, 0], [-0.1, -0.22], [-0.1, 0.22]], [[0.35, 0], [0.1, -0.22], [0.1, 0.22]]],
};
const VIEW = 75;
let time = 0;

function drawSky() {
  const fog = th.sky[2];
  const g = ctx.createLinearGradient(0, 0, 0, HY);
  g.addColorStop(0, rgb(th.sky[0])); g.addColorStop(0.65, rgb(th.sky[1])); g.addColorStop(1, rgb(fog));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HY + 1);
  for (const s of stars) {
    const y = s.y * HY * 0.8; const a = (0.4 + 0.6 * Math.sin(time * 2 + s.p)) * (1 - y / HY);
    ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(((s.x * W - cam.x * 3) % W + W) % W, y, s.s, s.s);
  }
  // sun
  const sx = W / 2 - cam.x * 8, sy = HY - H * 0.05, sr = H * 0.17;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 2.6);
  halo.addColorStop(0, rgb(th.sun2, 0.35)); halo.addColorStop(1, rgb(th.sun2, 0));
  ctx.fillStyle = halo; ctx.fillRect(sx - sr * 3, sy - sr * 3, sr * 6, sr * 6);
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.clip();
  const sg = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
  sg.addColorStop(0, rgb(th.sun)); sg.addColorStop(1, rgb(th.sun2));
  ctx.fillStyle = sg; ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  ctx.fillStyle = g;
  for (let i = 0; i < 7; i++) { const yy = sy + sr * (0.05 + i * 0.14) - (time * 6 % (sr * 0.14)); const h = sr * 0.02 * (i + 1); ctx.fillRect(sx - sr, yy, sr * 2, h); }
  ctx.restore();
  // mountains
  for (let L = 0; L < 2; L++) {
    const m = mountains[L], par = L ? 30 : 15, hh = H * (L ? 0.09 : 0.14), step = W / 40;
    ctx.beginPath(); ctx.moveTo(0, HY + 1);
    const off = cam.x * par + course * 200;
    for (let x = -step; x <= W + step; x += step / 2) {
      const u = (x + off) / step * 0.5, i = Math.floor(u), f = u - i;
      const h = lerp(m[((i % 128) + 128) % 128], m[(((i + 1) % 128) + 128) % 128], f);
      ctx.lineTo(x, HY - h * hh);
    }
    ctx.lineTo(W, HY + 1); ctx.closePath();
    const mc = L ? mix(th.mount, fog, 0.25) : th.mount;
    const mg = ctx.createLinearGradient(0, HY - hh, 0, HY);
    mg.addColorStop(0, rgb(mc)); mg.addColorStop(1, rgb(mix(mc, fog, 0.6)));
    ctx.fillStyle = mg; ctx.fill();
    ctx.strokeStyle = rgb(th.sun2, 0.35 + L * 0.2); ctx.lineWidth = 1.2; ctx.stroke();
  }
  // void below
  const vg = ctx.createLinearGradient(0, HY, 0, H);
  vg.addColorStop(0, rgb(fog)); vg.addColorStop(0.08, rgb(mix(fog, th.vd, 0.7))); vg.addColorStop(0.4, rgb(th.vd)); vg.addColorStop(1, rgb(scale(th.vd, 0.5)));
  ctx.fillStyle = vg; ctx.fillRect(0, HY, W, H - HY);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const s of deep) {
    const dz = s.z - cam.z; if (dz < 1) continue;
    const p = P(s.x, s.y, s.z), a = clamp(1 - dz / 90, 0, 1);
    const r = Math.max(0.6, p[2] * 0.05);
    ctx.fillStyle = rgb(mix(th.sun, [255, 255, 255], 0.5), a * 0.8);
    ctx.fillRect(p[0], p[1], r, r * (1 + ball.v * 0.15));
  }
  ctx.restore();
}

function drawRow(r) {
  const z0 = Math.max(r, cam.z + 0.3), z1 = r + 1;
  if (z1 <= z0) return;
  const dz = z0 - cam.z, fog = Math.pow(clamp(dz / VIEW, 0, 1), 1.4), fogC = th.sky[2];
  const row = grid[r], pulse = 0.6 + 0.4 * Math.sin(time * 6 - r * 0.5);
  const TH = 0.35;
  for (let l = 0; l < 5; l++) {
    const t = row[l];
    const x0 = l - 2.5, x1 = x0 + 1;
    if (t === T.H) { drawHole(r, l, z0, z1, fog, pulse); continue; }
    let base;
    if (t === T.N) base = ((r + l) & 1) ? th.a : th.b;
    else if (t === T.E) base = [230, 230, 240];
    else base = scale(TCOL[t], 0.55 + 0.25 * pulse);
    const top = mix(base, fogC, fog), side = mix(scale(base, 0.35), fogC, fog), grout = mix(scale(base, 0.2), fogC, fog);
    // side faces
    ctx.fillStyle = rgb(side);
    if ((l === 0 || row[l - 1] === T.H) && cam.x > x0) { quad(P(x0, 0, z0), P(x0, 0, z1), P(x0, -TH, z1), P(x0, -TH, z0)); ctx.fill(); }
    if ((l === 4 || row[l + 1] === T.H) && cam.x < x1) { quad(P(x1, 0, z0), P(x1, 0, z1), P(x1, -TH, z1), P(x1, -TH, z0)); ctx.fill(); }
    // top: grout then inset tile
    const a = P(x0, 0, z0), b = P(x1, 0, z0), c = P(x1, 0, z1), d = P(x0, 0, z1);
    ctx.fillStyle = rgb(grout); quad(a, b, c, d); ctx.fill();
    const e = 0.045, zi0 = Math.max(z0, r + e);
    const ia = P(x0 + e, 0, zi0), ib = P(x1 - e, 0, zi0), ic = P(x1 - e, 0, z1 - e), id = P(x0 + e, 0, z1 - e);
    if (t === T.E) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
        const u0 = x0 + i * 0.25, v0 = r + j * 0.5; if (v0 + 0.5 <= z0) continue;
        ctx.fillStyle = rgb(mix((i + j + l * 4) & 1 ? [250, 250, 255] : [20, 20, 30], fogC, fog));
        quad(P(u0, 0, Math.max(v0, z0)), P(u0 + 0.25, 0, Math.max(v0, z0)), P(u0 + 0.25, 0, v0 + 0.5), P(u0, 0, v0 + 0.5)); ctx.fill();
      }
    } else {
      const tg = ctx.createLinearGradient(0, ic[1], 0, ia[1]);
      tg.addColorStop(0, rgb(mix(top, [255, 255, 255], 0.12 * (1 - fog))));
      tg.addColorStop(1, rgb(top));
      ctx.fillStyle = tg; quad(ia, ib, ic, id); ctx.fill();
    }
    // front face
    if (z0 === r && (r === 0 || grid[r - 1][l] === T.H)) {
      ctx.fillStyle = rgb(mix(scale(base, 0.55), fogC, fog)); quad(a, b, P(x1, -TH, z0), P(x0, -TH, z0)); ctx.fill();
    }
    // emissive
    if (TCOL[t] && fog < 0.9) {
      const gc = TCOL[t];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (dz > 0.8 && a[2] > 6) {
        ctx.fillStyle = rgb(mix(gc, [255, 255, 255], 0.6), (1 - fog) * (0.5 + 0.5 * pulse));
        for (const gl of GLYPH[t]) { polyG(gl, l - 2, r + 0.5); ctx.fill(); }
      }
      ctx.fillStyle = rgb(gc, 0.18 * pulse * (1 - fog)); quad(a, b, c, d); ctx.fill();
      ctx.restore();
    }
  }
}

function drawHole(r, l, z0, z1, fog, pulse) {
  if (r >= COURSES[course].len + 50) return;
  const x0 = l - 2.5, x1 = x0 + 1, hc = [255, 40, 30];
  const a = P(x0, 0, z0), b = P(x1, 0, z0), c = P(x1, 0, z1), d = P(x0, 0, z1);
  // pit: dark interior with red glow from below
  const pg = ctx.createLinearGradient(0, c[1], 0, a[1]);
  pg.addColorStop(0, rgb(mix([40, 0, 0], th.sky[2], fog), 0.95)); pg.addColorStop(1, rgb(mix([5, 0, 0], th.sky[2], fog), 0.95));
  ctx.fillStyle = pg; quad(a, b, c, d); ctx.fill();
  // hazard rim
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  quad(a, b, c, d);
  ctx.strokeStyle = rgb(hc, 0.25 * (1 - fog)); ctx.lineWidth = Math.max(2, a[2] * 0.09); ctx.stroke();
  ctx.strokeStyle = rgb([255, 120, 90], (0.6 + 0.4 * pulse) * (1 - fog)); ctx.lineWidth = Math.max(1, a[2] * 0.025); ctx.stroke();
  // warning stripes inside, on the far edge
  if (a[2] > 30) {
    ctx.fillStyle = rgb([255, 120, 40], 0.35 * (1 - fog));
    for (let i = 0; i < 4; i++) { const u = x0 + 0.1 + i * 0.22; quad(P(u, 0, z1 - 0.12), P(u + 0.11, 0, z1 - 0.12), P(u + 0.11, 0, z1 - 0.02), P(u, 0, z1 - 0.02)); ctx.fill(); }
  }
  ctx.restore();
}

function drawBall() {
  const b = ball;
  const dz = b.z - cam.z; if (dz < 0.4) return;
  // shadow
  if (!b.falling) {
    const r = Math.floor(b.z), l = Math.floor(b.x + 2.5);
    if (tileAt(r, l) !== T.H) {
      const p = P(b.x, 0.003, b.z), k = clamp(1 - b.y * 0.25, 0.3, 1);
      ctx.fillStyle = `rgba(0,0,0,${0.55 * k})`;
      ctx.beginPath(); ctx.ellipse(p[0], p[1], RAD * p[2] * k * 1.1, RAD * p[2] * k * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  const p = P(b.x, b.y + RAD, b.z), cx = p[0], cy = p[1], r = RAD * p[2];
  // glow
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const gl = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 2.2);
  gl.addColorStop(0, rgb(th.ball, 0.35)); gl.addColorStop(1, rgb(th.ball, 0));
  ctx.fillStyle = gl; ctx.fillRect(cx - r * 2.5, cy - r * 2.5, r * 5, r * 5);
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.05, cx, cy, r * 1.05);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, '#dfe6f0'); g.addColorStop(0.7, '#6b7488'); g.addColorStop(1, '#141824');
  ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  // rolling meridian stripes
  ctx.lineWidth = r * 0.22; ctx.strokeStyle = rgb(th.ball, 0.9);
  for (let k = 0; k < 6; k++) {
    const phi = -b.roll + k * Math.PI / 3, sp = Math.sin(phi), cp = Math.cos(phi);
    if (sp <= 0) continue;
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * Math.abs(cp), 0, cp > 0 ? Math.PI : 0, cp > 0 ? Math.PI * 2 : Math.PI); ctx.stroke();
  }
  // re-shade over stripes
  const sh = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.2, cx, cy, r);
  sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.75, 'rgba(0,0,10,0.15)'); sh.addColorStop(1, 'rgba(0,0,10,0.6)');
  ctx.fillStyle = sh; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  // environment reflection band (horizon)
  const env = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  env.addColorStop(0.45, 'rgba(0,0,0,0)'); env.addColorStop(0.52, rgb(th.sky[2], 0.35)); env.addColorStop(0.6, rgb(th.vd, 0.25)); env.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = env; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  // specular
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const sp = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.45, 0, cx - r * 0.38, cy - r * 0.45, r * 0.4);
  sp.addColorStop(0, 'rgba(255,255,255,0.95)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgb(mix(th.sun2, [255, 255, 255], 0.3), 0.5); ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.97, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
  ctx.restore();
}

function drawParts() {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of parts) {
    if (p.z - cam.z < 0.4) continue;
    const q = P(p.x, p.y, p.z), a = p.life / p.max, s = Math.max(1, 0.06 * q[2]);
    ctx.fillStyle = rgb(p.col, a); ctx.beginPath(); ctx.arc(q[0], q[1], s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawWorld() {
  drawSky();
  const rs = Math.max(0, Math.floor(cam.z + 0.3)), re = Math.min(grid.length - 1, rs + VIEW);
  const br = Math.floor(ball.z);
  let drawn = false;
  for (let r = re; r >= rs; r--) {
    if (!drawn && r < br && !ball.falling) { drawBall(); drawn = true; }
    if (!drawn && ball.falling && r <= br + 1 && ball.y < 0) { drawBall(); drawn = true; }
    drawRow(r);
  }
  if (!drawn) drawBall();
  drawParts();
  // speed lines
  if (ball.v > 14 && !ball.falling) {
    const k = clamp((ball.v - 14) / 12, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,255,255,${0.25 * k})`; ctx.lineWidth = 1.5;
    for (let i = 0; i < 24; i++) {
      const a = (i * 2.4 + time * 0.7) % (Math.PI * 2), d0 = H * (0.35 + ((time * 3 + i * 0.37) % 1) * 0.6);
      ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * d0, HY + Math.sin(a) * d0); ctx.lineTo(W / 2 + Math.cos(a) * d0 * 1.25, HY + Math.sin(a) * d0 * 1.25); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.drawImage(vignette, 0, 0, W, H);
}

function glowText(txt, x, y, size, col, align = 'center', blur = 18, font = '900') {
  ctx.font = `${font} ${size}px "Segoe UI", "DejaVu Sans", Arial, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.shadowColor = col; ctx.shadowBlur = blur; ctx.fillStyle = col; ctx.fillText(txt, x, y);
  ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillText(txt, x, y);
}
function panel(x, y, w, h) {
  ctx.fillStyle = 'rgba(5,5,20,0.6)'; ctx.strokeStyle = rgb(th.sun2, 0.7); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
}

function drawHUD() {
  const c = COURSES[course], s = H / 900;
  const tcol = timeLeft < 10 && Math.floor(time * 4) % 2 ? '#ff3050' : rgb(th.sun);
  glowText(timeLeft.toFixed(1), 30 * s, 50 * s, 54 * s, tcol, 'left');
  glowText('TIME', 32 * s, 92 * s, 16 * s, rgb(th.sun2), 'left', 8, '700');
  glowText(`${course + 1}. ${c.name}`, W / 2, 40 * s, 26 * s, rgb(th.sun2));
  // jumps
  glowText('JUMPS', W - 30 * s, 92 * s, 16 * s, rgb(TCOL[4]), 'right', 8, '700');
  for (let i = 0; i < c.jumps; i++) {
    ctx.fillStyle = i < ball.jumps ? rgb(TCOL[4]) : 'rgba(255,255,255,0.12)';
    ctx.shadowColor = rgb(TCOL[4]); ctx.shadowBlur = i < ball.jumps ? 12 : 0;
    ctx.beginPath(); ctx.arc(W - (40 + i * 26) * s, 55 * s, 9 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowBlur = 0;
  // speed bar
  const bh = 220 * s, bx = 30 * s, by = H - 60 * s;
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(bx, by - bh, 14 * s, bh);
  const f = clamp(ball.v / (VMAX + 8), 0, 1);
  const sg = ctx.createLinearGradient(0, by, 0, by - bh); sg.addColorStop(0, rgb(TCOL[2])); sg.addColorStop(0.7, rgb(TCOL[5])); sg.addColorStop(1, rgb(TCOL[3]));
  ctx.fillStyle = sg; ctx.shadowColor = rgb(TCOL[2]); ctx.shadowBlur = 10; ctx.fillRect(bx, by - bh * f, 14 * s, bh * f); ctx.shadowBlur = 0;
  glowText('SPEED', bx, by + 22 * s, 14 * s, rgb(TCOL[2]), 'left', 6, '700');
  // progress
  const px = W * 0.25, pw = W * 0.5, py = H - 34 * s, prog = clamp(ball.z / c.len, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(px, py, pw, 6 * s);
  ctx.fillStyle = rgb(th.sun2); ctx.fillRect(px, py, pw * prog, 6 * s);
  ctx.fillStyle = '#fff'; ctx.shadowColor = rgb(th.ball); ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.arc(px + pw * prog, py + 3 * s, 9 * s, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  if (ball.rev > 0 && Math.floor(time * 5) % 2) glowText('REVERSED', W / 2, H * 0.62, 34 * s, rgb(TCOL[5]));
  if (msgT > 0 && !(ball.rev > 0)) glowText(msg, W / 2, H * 0.62, 30 * s, rgb(TCOL[5]));
}

function drawTitle() {
  const s = H / 900;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
  const size = Math.min(150 * s, W / 8.5), y = H * 0.22;
  ctx.font = `900 italic ${size}px "Segoe UI", "DejaVu Sans", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, rgb(th.sun)); g.addColorStop(0.5, rgb(scale(th.sun2, 0.6))); g.addColorStop(1, rgb(th.sun2));
  ctx.shadowColor = rgb(th.sun2); ctx.shadowBlur = 40; ctx.fillStyle = g; ctx.fillText('TRAILBLAZER', W / 2, y);
  ctx.shadowBlur = 0; ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.strokeText('TRAILBLAZER', W / 2, y);
  glowText('A TRIBUTE REMAKE', W / 2, y + size * 0.65, 20 * s, rgb(th.sky[2]), 'center', 10, '700');
  if (Math.floor(time * 2) % 2) glowText('PRESS ENTER', W / 2, H * 0.78, 34 * s, '#ffffff', 'center', 20);
  glowText('ARROWS / WASD  steer & speed     SPACE  jump     P  pause     M  music     ESC  menu', W / 2, H * 0.92, 15 * s, 'rgba(200,200,255,0.9)', 'center', 4, '600');
}

function drawSelect() {
  const s = H / 900;
  ctx.fillStyle = 'rgba(0,0,10,0.45)'; ctx.fillRect(0, 0, W, H);
  glowText('SELECT COURSE', W / 2, H * 0.1, 48 * s, rgb(th.sun2));
  const cw = Math.min(260 * s, W / 4.6), ch = 130 * s, gap = 20 * s, ox = W / 2 - (cw * 4 + gap * 3) / 2, oy = H * 0.22;
  COURSES.forEach((c, i) => {
    const x = ox + (i % 4) * (cw + gap), y = oy + Math.floor(i / 4) * (ch + gap), t = THEMES[c.theme], locked = i > SAVE.unlock, sel = i === selIdx;
    const g = ctx.createLinearGradient(0, y, 0, y + ch); g.addColorStop(0, rgb(scale(t.sky[1], locked ? 0.3 : 1))); g.addColorStop(1, rgb(scale(t.sky[2], locked ? 0.2 : 0.7)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 12); ctx.fill();
    ctx.lineWidth = sel ? 4 : 1.5; ctx.strokeStyle = sel ? '#fff' : rgb(t.sun2, 0.6);
    if (sel) { ctx.shadowColor = rgb(t.sun2); ctx.shadowBlur = 25; }
    ctx.stroke(); ctx.shadowBlur = 0;
    glowText(String(i + 1), x + 22 * s, y + 26 * s, 30 * s, rgb(t.sun), 'center', 10);
    glowText(c.name, x + cw / 2, y + ch * 0.45, 20 * s, '#fff', 'center', 8, '800');
    const b = SAVE.best[i];
    glowText(locked ? 'LOCKED' : (b !== undefined ? `BEST  ${b.toFixed(2)} left` : `${c.time}s  ·  ${c.jumps} jumps`), x + cw / 2, y + ch * 0.76, 14 * s, locked ? '#888' : rgb(t.sun), 'center', 4, '600');
  });
  glowText('ARROWS choose   ENTER start   ESC back', W / 2, H * 0.9, 16 * s, 'rgba(220,220,255,0.9)', 'center', 4, '600');
}

function drawOverlay() {
  const s = H / 900;
  if (state === 'countdown') {
    const n = 3 - Math.floor(stateT);
    const txt = n > 0 ? String(n) : 'GO!';
    const k = 1 + (stateT % 1) * 0.6;
    glowText(txt, W / 2, H * 0.45, 140 * s * k, rgb(th.sun), 'center', 40);
  }
  if (state === 'paused') { panel(W / 2 - 220 * s, H * 0.35, 440 * s, 160 * s); glowText('PAUSED', W / 2, H * 0.35 + 60 * s, 50 * s, rgb(th.sun2)); glowText('P resume   ESC menu', W / 2, H * 0.35 + 120 * s, 16 * s, '#ddd', 'center', 4, '600'); }
  if (state === 'done' && stateT > 0.6) {
    panel(W / 2 - 280 * s, H * 0.3, 560 * s, 260 * s);
    glowText('COURSE COMPLETE', W / 2, H * 0.3 + 55 * s, 42 * s, rgb(th.sun));
    glowText(`TIME LEFT  ${timeLeft.toFixed(2)}`, W / 2, H * 0.3 + 115 * s, 28 * s, '#fff', 'center', 10, '800');
    glowText(`BEST  ${SAVE.best[course].toFixed(2)}`, W / 2, H * 0.3 + 155 * s, 20 * s, rgb(th.sun2), 'center', 8, '700');
    glowText(course < COURSES.length - 1 ? 'ENTER next course   R retry   ESC menu' : 'ALL COURSES CLEARED  ·  ENTER menu', W / 2, H * 0.3 + 215 * s, 16 * s, '#ddd', 'center', 4, '600');
  }
  if (state === 'timeout' && stateT > 0.4) {
    panel(W / 2 - 260 * s, H * 0.32, 520 * s, 200 * s);
    glowText('OUT OF TIME', W / 2, H * 0.32 + 65 * s, 50 * s, '#ff3a5a');
    glowText(`${Math.floor(clamp(ball.z / COURSES[course].len, 0, 1) * 100)}% of the course`, W / 2, H * 0.32 + 120 * s, 20 * s, '#fff', 'center', 6, '700');
    glowText('ENTER / R retry   ESC menu', W / 2, H * 0.32 + 165 * s, 16 * s, '#ddd', 'center', 4, '600');
  }
}

// ---------- state machine ----------
function startCourse(i) { loadCourse(i, false); state = 'countdown'; stateT = 0; AU.tone(440, 0.15, 'square', 0.15); }
function handleInput() {
  if (hit('KeyM')) { AU.init(); AU.musicOn = !AU.musicOn; }
  if (state === 'title') { if (hit('Enter', 'Space')) { state = 'select'; selIdx = Math.min(SAVE.unlock, selIdx); AU.tone(660, 0.1, 'square', 0.12); } }
  else if (state === 'select') {
    const mv = (hit('ArrowRight', 'KeyD') ? 1 : 0) - (hit('ArrowLeft', 'KeyA') ? 1 : 0) + (hit('ArrowDown', 'KeyS') ? 4 : 0) - (hit('ArrowUp', 'KeyW') ? 4 : 0);
    if (mv) { selIdx = clamp(selIdx + mv, 0, COURSES.length - 1); AU.tone(520, 0.06, 'square', 0.1); }
    if (hit('Enter', 'Space') && selIdx <= SAVE.unlock) startCourse(selIdx);
    if (hit('Escape')) state = 'title';
  } else if (state === 'countdown') {
    const n = Math.floor(stateT);
    if (n !== Math.floor(stateT - 1 / 60) && n < 3) AU.tone(440, 0.15, 'square', 0.15);
    if (stateT >= 3) { state = 'play'; stateT = 0; AU.tone(880, 0.3, 'square', 0.18); }
    if (hit('Escape')) toMenu();
  } else if (state === 'play') {
    if (hit('KeyP')) state = 'paused';
    if (hit('Escape')) toMenu();
  } else if (state === 'paused') {
    if (hit('KeyP')) state = 'play';
    if (hit('Escape')) toMenu();
  } else if (state === 'done') {
    if (stateT > 0.6) {
      if (hit('Enter')) { if (course < COURSES.length - 1) startCourse(course + 1); else toMenu(); }
      if (hit('KeyR')) startCourse(course);
      if (hit('Escape')) toMenu();
    }
  } else if (state === 'timeout') {
    if (stateT > 0.4) { if (hit('Enter', 'KeyR')) startCourse(course); if (hit('Escape')) toMenu(); }
  }
}
function toMenu() { state = 'select'; selIdx = course; loadCourse(course, true); }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  handleInput();
  if (state === 'select' || state === 'title') { if (!ball.demo) loadCourse(course, true); }
  update(dt);
  for (const k in pressed) delete pressed[k];
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 16, (Math.random() - 0.5) * shake * 16);
  drawWorld();
  ctx.restore();
  if (state === 'title') drawTitle();
  else if (state === 'select') { th = THEMES[COURSES[selIdx].theme]; drawSelect(); }
  else { drawHUD(); drawOverlay(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

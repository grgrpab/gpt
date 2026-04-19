/* ═══════════════════════════════════════════════════════════════════
   FIVE NIGHTS AT TRILLIUM — game.js (merged with intro.js)
   All core game mechanics + cinematic intro live here.
   Search for // EDIT: comments to find places you can tweak easily.
═══════════════════════════════════════════════════════════════════ */

'use strict';

/* ═══════════════════════════════════════════════════════════════════
   ── SECTION 1: INTRO ENGINE (merged from intro.js) ──────────────
═══════════════════════════════════════════════════════════════════ */

// Polyfill: roundRect
if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, radii) {
    let r = radii;
    if (typeof r === 'number') {
      r = { tl: r, tr: r, br: r, bl: r };
    } else if (Array.isArray(r)) {
      r = { tl: r[0]||0, tr: r[1]||r[0]||0, br: r[2]||r[0]||0, bl: r[3]||r[1]||r[0]||0 };
    } else {
      r = r || {};
      r = { tl: r.tl||0, tr: r.tr||0, br: r.br||0, bl: r.bl||0 };
    }
    const maxX = Math.abs(w) / 2, maxY = Math.abs(h) / 2;
    r.tl = Math.min(r.tl, maxX, maxY);
    r.tr = Math.min(r.tr, maxX, maxY);
    r.br = Math.min(r.br, maxX, maxY);
    r.bl = Math.min(r.bl, maxX, maxY);
    this.beginPath();
    this.moveTo(x + r.tl, y);
    this.lineTo(x + w - r.tr, y);
    this.quadraticCurveTo(x + w, y, x + w, y + r.tr);
    this.lineTo(x + w, y + h - r.br);
    this.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
    this.lineTo(x + r.bl, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - r.bl);
    this.lineTo(x, y + r.tl);
    this.quadraticCurveTo(x, y, x + r.tl, y);
    this.closePath();
    return this;
  };
}

// Polyfill: ellipse
if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.ellipse) {
  CanvasRenderingContext2D.prototype.ellipse = function(x, y, radiusX, radiusY, rotation, startAngle, endAngle, anticlockwise) {
    this.save();
    this.translate(x, y);
    this.rotate(rotation || 0);
    this.scale(radiusX, radiusY);
    this.arc(0, 0, 1, startAngle, endAngle, anticlockwise);
    this.restore();
    return this;
  };
}

/* ── INTRO AUDIO HELPERS ─────────────────────────────────────────── */
let introAudioCtx = null;

function introAudio() {
  if (!introAudioCtx) introAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (introAudioCtx.state === 'suspended') introAudioCtx.resume();
  return introAudioCtx;
}

function hexToRgba(hex, alpha) {
  if (typeof hex !== 'string') return `rgba(255,255,255,${alpha})`;
  const clean = hex.replace('#', '');
  const normalized = clean.length === 3
    ? clean.split('').map(ch => ch + ch).join('')
    : clean;
  if (normalized.length !== 6) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}


// Dance music
let danceLoopNode = null;
function startDanceMusic() {
  const ctx = introAudio();
  if (danceLoopNode) return;

  function makeKick(t) {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.connect(g); g.connect(ctx.destination);
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    g.gain.setValueAtTime(0.8, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.start(t); osc.stop(t + 0.3);
  }
  function makeHat(t) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 8000;
    src.buffer = buf;
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    src.start(t); src.stop(t + 0.1);
  }
  function makeNote(freq, t, dur) {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'square';
    osc.connect(g); g.connect(ctx.destination);
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.02);
    g.gain.linearRampToValueAtTime(0.08, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0.0, t + dur);
    osc.start(t); osc.stop(t + dur + 0.01);
  }

  const bpm = 128, beat = 60 / bpm, barLen = beat * 4;
  const now = ctx.currentTime + 0.1;
  const numBars = 12;
  const chords = [[261,329,392],[220,261,329],[174,220,261],[196,246,294]];

  for (let bar = 0; bar < numBars; bar++) {
    const barStart = now + bar * barLen;
    const chord = chords[bar % chords.length];
    makeKick(barStart);
    makeKick(barStart + beat * 2);
    for (let h = 0; h < 8; h++) makeHat(barStart + h * beat * 0.5);
    chord.forEach(f => makeNote(f, barStart, beat * 0.4));
    chord.forEach(f => makeNote(f, barStart + beat * 2, beat * 0.4));
    makeNote(chord[0] / 2, barStart + beat * 0.5, beat * 0.3);
    makeNote(chord[0] / 2, barStart + beat * 2.5, beat * 0.3);
  }
  danceLoopNode = true; // sentinel
}

function stopDanceMusic() {
  danceLoopNode = null;
}

// Ambient drone
let droneNode = null;
function startDrone() {
  const ctx = introAudio();
  if (droneNode) return;
  const osc = ctx.createOscillator(), g = ctx.createGain(), filt = ctx.createBiquadFilter();
  osc.type = 'sawtooth'; osc.frequency.value = 55;
  filt.type = 'lowpass'; filt.frequency.value = 200;
  g.gain.value = 0.0;
  osc.connect(filt); filt.connect(g); g.connect(ctx.destination);
  osc.start();
  g.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 2.5);
  droneNode = { osc, g };
}
function stopDrone() {
  if (!droneNode) return;
  const ctx = introAudio();
  droneNode.g.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 1.5);
  setTimeout(() => { try { droneNode.osc.stop(); } catch(e){} droneNode = null; }, 2000);
}

function playThud() {
  const ctx = introAudio();
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = 'sine';
  osc.connect(g); g.connect(ctx.destination);
  osc.frequency.setValueAtTime(60, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.2);
  g.gain.setValueAtTime(0.6, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
  osc.start(); osc.stop(ctx.currentTime + 0.5);
}

function playMechanical() {
  const ctx = introAudio();
  for (let i = 0; i < 3; i++) {
    setTimeout(() => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = 80 + Math.random() * 60;
      osc.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.start(); osc.stop(ctx.currentTime + 0.15);
    }, i * 80);
  }
}

function playPhoneRing() {
  const ctx = introAudio();
  function ringBurst(t) {
    [800, 1000].forEach(f => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'square'; osc.frequency.value = f;
      osc.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.15, t);
      g.gain.setValueAtTime(0.0, t + 0.12);
      osc.start(t); osc.stop(t + 0.15);
    });
  }
  const now = ctx.currentTime;
  ringBurst(now); ringBurst(now + 0.15);
  setTimeout(() => { ringBurst(ctx.currentTime); ringBurst(ctx.currentTime + 0.15); }, 900);
  setTimeout(() => { ringBurst(ctx.currentTime); ringBurst(ctx.currentTime + 0.15); }, 1800);
}

function playFlicker() {
  const ctx = introAudio();
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = 'square'; osc.frequency.value = 3000;
  osc.connect(g); g.connect(ctx.destination);
  g.gain.setValueAtTime(0.05, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
  osc.start(); osc.stop(ctx.currentTime + 0.08);
}

/* ── INTRO DRAWING HELPERS ───────────────────────────────────────── */

function drawStudent(ctx, cx, baseY, h, color, mood, t) {
  const bob = mood === 'dance' ? Math.sin(t * 6) * h * 0.04 : 0;
  const armSwing = mood === 'dance' ? Math.sin(t * 6) * 0.6 : 0;
  const legSwing = mood === 'dance' ? Math.sin(t * 6) * 0.3 : 0;
  ctx.save();
  ctx.translate(cx, baseY + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 0, h * 0.18, h * 0.04, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save(); ctx.rotate(legSwing);
  ctx.fillStyle = color;
  ctx.fillRect(-h * 0.08, -h * 0.38, h * 0.07, h * 0.25);
  ctx.restore();
  ctx.save(); ctx.rotate(-legSwing);
  ctx.fillStyle = color;
  ctx.fillRect(h * 0.01, -h * 0.38, h * 0.07, h * 0.25);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-h * 0.14, -h * 0.65, h * 0.28, h * 0.3, h * 0.04);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.save(); ctx.rotate(-armSwing - 0.2);
  ctx.fillStyle = color; ctx.fillRect(-h * 0.22, -h * 0.62, h * 0.08, h * 0.22);
  ctx.restore();
  ctx.save(); ctx.rotate(armSwing + 0.2);
  ctx.fillStyle = color; ctx.fillRect(h * 0.14, -h * 0.62, h * 0.08, h * 0.22);
  ctx.restore();
  ctx.fillStyle = '#f5c9a0';
  ctx.beginPath(); ctx.arc(0, -h * 0.78, h * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#2a1a00';
  ctx.beginPath(); ctx.arc(0, -h * 0.83, h * 0.12, Math.PI, 0); ctx.closePath(); ctx.fill();
  if (mood === 'happy' || mood === 'dance') {
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(-h * 0.05, -h * 0.79, h * 0.03, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(h * 0.05, -h * 0.79, h * 0.03, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -h * 0.74, h * 0.05, 0.2, Math.PI - 0.2); ctx.stroke();
  } else {
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(-h * 0.05, -h * 0.78, h * 0.02, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(h * 0.05, -h * 0.78, h * 0.02, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawPlayerCharacter(ctx, cx, baseY, h, sleepProgress, t) {
  const slump = sleepProgress * h * 0.15;
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.fillStyle = '#4a3a2a';
  ctx.fillRect(-h * 0.12, -h * 0.9 + slump, h * 0.24, h * 0.6);
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(-h * 0.12, -h * 0.9 + slump, h * 0.24, h * 0.08);
  ctx.fillStyle = '#3a5a8a';
  ctx.beginPath();
  ctx.roundRect(-h * 0.15, -h * 0.65 + slump, h * 0.3, h * 0.32, h * 0.03);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#3a5a8a';
  ctx.fillRect(-h * 0.24, -h * 0.42 + slump, h * 0.1, h * 0.18);
  ctx.fillRect(h * 0.14, -h * 0.42 + slump, h * 0.1, h * 0.18);
  const tilt = sleepProgress * 0.5;
  ctx.save();
  ctx.translate(0, -h * 0.72 + slump);
  ctx.rotate(tilt);
  ctx.fillStyle = '#f5c9a0';
  ctx.beginPath(); ctx.arc(0, 0, h * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#1a1000';
  ctx.beginPath(); ctx.arc(0, -h * 0.06, h * 0.13, Math.PI, 0); ctx.closePath(); ctx.fill();
  const eyeOpen = 1 - sleepProgress;
  ctx.fillStyle = '#222';
  if (eyeOpen > 0.1) {
    ctx.beginPath(); ctx.arc(-h * 0.05, 0, h * 0.025 * eyeOpen, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(h * 0.05, 0, h * 0.025 * eyeOpen, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-h * 0.08, h * 0.005); ctx.lineTo(-h * 0.02, h * 0.005); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(h * 0.02, h * 0.005); ctx.lineTo(h * 0.08, h * 0.005); ctx.stroke();
  }
  if (sleepProgress > 0.7) {
    const zAlpha = (sleepProgress - 0.7) / 0.3;
    ctx.fillStyle = `rgba(180,220,255,${zAlpha * 0.8})`;
    ctx.font = `${h * 0.1}px Arial`; ctx.textAlign = 'left';
    const zFloat = Math.sin(t * 1.5) * h * 0.03;
    ctx.fillText('z', h * 0.12, -h * 0.1 + zFloat);
    ctx.font = `${h * 0.07}px Arial`; ctx.fillText('z', h * 0.2, -h * 0.2 + zFloat);
    ctx.font = `${h * 0.05}px Arial`; ctx.fillText('z', h * 0.27, -h * 0.3 + zFloat);
  }
  ctx.restore();
  ctx.restore();
}

function drawPartyGym(ctx, W, H, t, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(0, H * 0.55, W, H * 0.45);
  ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += W / 6) {
    ctx.beginPath(); ctx.moveTo(x, H * 0.55); ctx.lineTo(x, H); ctx.stroke();
  }
  ctx.fillStyle = '#1a1228';
  ctx.fillRect(0, 0, W, H * 0.57);
  const lightColors = ['#ff69b4','#9b59f5','#3498db','#1abc9c','#e74c3c'];
  for (let i = 0; i < 8; i++) {
    const lx = (W / 9) * (i + 0.5) + Math.sin(t * 0.8 + i) * W * 0.01;
    const ly = H * 0.04;
    const col = lightColors[i % lightColors.length];
    const radius = H * 0.25;
    const cone = ctx.createRadialGradient(lx, ly, 0, lx, ly, radius);
    cone.addColorStop(0, hexToRgba(col, 0.8));
    cone.addColorStop(1, 'transparent');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx, ly); ctx.arc(lx, ly, radius, 0.3, Math.PI - 0.3); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#9b59f5';
  ctx.beginPath(); ctx.roundRect(W * 0.25, H * 0.06, W * 0.5, H * 0.07, 6); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${H * 0.04}px Arial`; ctx.textAlign = 'center';
  ctx.fillText('❄ TRILLIUM WINTER DANCE ❄', W / 2, H * 0.11);
  for (let s = 0; s < 12; s++) {
    const sx = (W / 13) * (s + 1);
    const swave = Math.sin(t * 1.2 + s * 0.7) * 12;
    ctx.strokeStyle = lightColors[s % lightColors.length]; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let y = 0; y < H * 0.4; y += 8) {
      const x = sx + Math.sin(t + y * 0.08 + s) * 14 + swave * (y / H);
      y === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const balloonColors = ['#ff69b4','#3498db','#e74c3c','#9b59f5','#1abc9c','#f39c12'];
  for (let b = 0; b < 10; b++) {
    const bx = (W / 11) * (b + 1) + Math.sin(t * 0.4 + b * 1.3) * W * 0.015;
    const by = H * 0.13 + Math.sin(t * 0.6 + b) * H * 0.025;
    const col = balloonColors[b % balloonColors.length];
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(bx, by, H * 0.035, H * 0.045, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.moveTo(bx, by + H * 0.045); ctx.lineTo(bx + Math.sin(t + b) * 8, by + H * 0.14); ctx.stroke();
  }
  const glowGrad = ctx.createRadialGradient(W / 2, H * 0.6, 0, W / 2, H * 0.6, W * 0.4);
  const lightColorsArr = ['#ff69b4','#9b59f5','#3498db','#1abc9c','#e74c3c'];
  const glowIndex = ((Math.floor((Number.isFinite(t) ? t : 0) * 0.8) % lightColorsArr.length) + lightColorsArr.length) % lightColorsArr.length;
  glowGrad.addColorStop(0, hexToRgba(lightColorsArr[glowIndex] || lightColorsArr[0], 0.27));
  glowGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, H * 0.5, W, H * 0.5);
  ctx.restore();
}

function drawEmptyGym(ctx, W, H, t, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#1a1510';
  ctx.fillRect(0, H * 0.55, W, H * 0.45);
  ctx.strokeStyle = '#111008'; ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += W / 6) {
    ctx.beginPath(); ctx.moveTo(x, H * 0.55); ctx.lineTo(x, H); ctx.stroke();
  }
  ctx.fillStyle = '#0c0c18';
  ctx.fillRect(0, 0, W, H * 0.57);
  const flick = Math.random() < 0.015 ? 0.2 : 1;
  const lightGrad = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, H * 0.7);
  lightGrad.addColorStop(0, `rgba(180,200,180,${0.12 * flick})`);
  lightGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = lightGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = alpha * 0.4;
  ctx.fillStyle = '#332244';
  ctx.beginPath(); ctx.roundRect(W * 0.25, H * 0.06, W * 0.5, H * 0.07, 6); ctx.fill();
  ctx.fillStyle = '#554466';
  ctx.font = `bold ${H * 0.04}px Arial`; ctx.textAlign = 'center';
  ctx.fillText('❄ TRILLIUM WINTER DANCE ❄', W / 2, H * 0.11);
  ctx.globalAlpha = alpha;
  for (let s = 0; s < 12; s++) {
    const sx = (W / 13) * (s + 1);
    const swave = Math.sin(t * 0.3 + s * 0.7) * 3;
    ctx.strokeStyle = `rgba(80,60,90,0.5)`; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let y = 0; y < H * 0.4; y += 8) {
      const x = sx + Math.sin(t * 0.2 + y * 0.08 + s) * 5 + swave;
      y === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let b = 0; b < 10; b++) {
    const bx = (W / 11) * (b + 1);
    const by = H * 0.2 + b * H * 0.01;
    const sag = Math.sin(t * 0.15 + b) * H * 0.004;
    ctx.fillStyle = `rgba(60,50,70,0.7)`;
    ctx.beginPath();
    ctx.ellipse(bx, by + sag, H * 0.025, H * 0.02, Math.sin(t * 0.1 + b) * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(80,70,90,0.4)'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(bx, by + H * 0.02 + sag);
    ctx.quadraticCurveTo(bx + 10, by + H * 0.1, bx + Math.sin(b) * 5, by + H * 0.22);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a1a08';
  ctx.fillRect(W * 0.18, H * 0.5, H * 0.06, H * 0.08);
  ctx.fillRect(W * 0.55, H * 0.5, H * 0.06, H * 0.08);
  ctx.save();
  ctx.translate(W * 0.38, H * 0.57); ctx.rotate(1.3);
  ctx.fillStyle = '#221508'; ctx.fillRect(0, 0, H * 0.06, H * 0.08);
  ctx.restore();
  ctx.restore();
}

function drawHallway(ctx, W, H, t) {
  ctx.fillStyle = '#080808'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0d0a08';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W * 0.28, H * 0.25);
  ctx.lineTo(W * 0.28, H * 0.75); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0d0a08';
  ctx.beginPath();
  ctx.moveTo(W, 0); ctx.lineTo(W * 0.72, H * 0.25);
  ctx.lineTo(W * 0.72, H * 0.75); ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0f0c0a';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(W * 0.28, H * 0.75);
  ctx.lineTo(W * 0.72, H * 0.75); ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0a0a0f';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W * 0.28, H * 0.25);
  ctx.lineTo(W * 0.72, H * 0.25); ctx.lineTo(W, 0);
  ctx.closePath(); ctx.fill();
  const lockerW = W * 0.06;
  for (let i = 0; i < 4; i++) {
    const lx = W * 0.03 + i * (lockerW + 2), ly = H * 0.15;
    ctx.fillStyle = '#1a1208'; ctx.fillRect(lx, ly, lockerW, H * 0.55);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1; ctx.strokeRect(lx, ly, lockerW, H * 0.55);
    ctx.fillStyle = '#333';
    ctx.beginPath(); ctx.arc(lx + lockerW / 2, ly + H * 0.27, H * 0.015, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#1a0a22';
  ctx.beginPath(); ctx.roundRect(W * 0.32, H * 0.15, W * 0.08, H * 0.2, 3); ctx.fill();
  ctx.fillStyle = '#33114a';
  ctx.font = `${H * 0.025}px Arial`; ctx.textAlign = 'center';
  ctx.fillText('WINTER', W * 0.36, H * 0.25);
  ctx.fillText('DANCE', W * 0.36, H * 0.3);
  const flick2 = Math.random() < 0.02 ? 0 : 1;
  const bulbGrad = ctx.createRadialGradient(W / 2, H * 0.1, 0, W / 2, H * 0.1, H * 0.6);
  bulbGrad.addColorStop(0, `rgba(200,220,180,${0.08 * flick2})`);
  bulbGrad.addColorStop(0.4, `rgba(180,200,160,${0.04 * flick2})`);
  bulbGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = bulbGrad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#222';
  ctx.fillRect(W / 2 - W * 0.06, H * 0.02, W * 0.12, H * 0.04);
  if (flick2) {
    ctx.fillStyle = '#ccddaa';
    ctx.fillRect(W / 2 - W * 0.05, H * 0.025, W * 0.1, H * 0.025);
  }
  const shadowAlpha = 0.3 + Math.sin(t * 0.7) * 0.15;
  ctx.fillStyle = `rgba(0,0,0,${shadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(W / 2, H * 0.5, W * 0.06, H * 0.15, 0, 0, Math.PI * 2); ctx.fill();
}

function drawOfficeArrival(ctx, W, H, t) {
  ctx.fillStyle = '#0a0a08'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1a1008';
  ctx.fillRect(W * 0.2, H * 0.62, W * 0.6, H * 0.38);
  ctx.strokeStyle = '#2a1a00'; ctx.lineWidth = 3;
  ctx.strokeRect(W * 0.2, H * 0.62, W * 0.6, H * 0.38);
  ctx.fillStyle = '#111';
  ctx.fillRect(W * 0.38, H * 0.35, W * 0.24, H * 0.27);
  ctx.fillStyle = '#0a0f0a';
  ctx.fillRect(W * 0.39, H * 0.36, W * 0.22, H * 0.24);
  const phoneGlow = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(W * 0.55, H * 0.63, W * 0.1, H * 0.06);
  ctx.strokeStyle = `rgba(255,200,100,${phoneGlow * 0.6})`; ctx.lineWidth = 2;
  ctx.strokeRect(W * 0.55, H * 0.63, W * 0.1, H * 0.06);
  const pGrad = ctx.createRadialGradient(W * 0.6, H * 0.66, 0, W * 0.6, H * 0.66, W * 0.12);
  pGrad.addColorStop(0, `rgba(255,180,50,${phoneGlow * 0.15})`);
  pGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = pGrad;
  ctx.fillRect(W * 0.45, H * 0.58, W * 0.3, H * 0.15);
  ctx.fillStyle = '#0d0a06';
  ctx.fillRect(0, 0, W * 0.18, H);
  ctx.fillRect(W * 0.82, 0, W * 0.18, H);
  ctx.fillStyle = '#000';
  ctx.fillRect(W * 0.04, H * 0.1, W * 0.12, H * 0.8);
  ctx.fillRect(W * 0.84, H * 0.1, W * 0.12, H * 0.8);
  if (t > 0) {
    const promptAlpha = Math.min(1, t * 0.5);
    ctx.fillStyle = `rgba(0,0,0,${promptAlpha * 0.6})`;
    ctx.beginPath(); ctx.roundRect(W * 0.42, H * 0.72, W * 0.16, H * 0.06, 4); ctx.fill();
    ctx.fillStyle = `rgba(255,200,100,${promptAlpha})`;
    ctx.font = `${H * 0.025}px Courier New`; ctx.textAlign = 'center';
    ctx.fillText('[ PICK UP PHONE ]', W / 2, H * 0.765);
  }
}

function drawDistantTeacher(ctx, cx, cy, h, presence, t, col) {
  if (presence <= 0) return;
  ctx.save();
  ctx.globalAlpha = presence;
  if (Math.random() < 0.04) { ctx.restore(); return; }
  const bodyW = h * 0.22, bodyH = h * 0.38;
  ctx.fillStyle = col || '#1a0020';
  ctx.strokeStyle = '#440066'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - bodyW / 2, cy - bodyH, bodyW, bodyH, 4);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = col || '#1a0020';
  ctx.beginPath();
  ctx.roundRect(cx - h * 0.1, cy - bodyH - h * 0.2, h * 0.2, h * 0.2, 3);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff0000'; ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(cx - h * 0.04, cy - bodyH - h * 0.12, h * 0.025, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + h * 0.04, cy - bodyH - h * 0.12, h * 0.025, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  if (Math.random() < 0.06) ctx.translate(Math.random() * 4 - 2, Math.random() * 4 - 2);
  ctx.restore();
}

/* ── SUBTITLE SYSTEM ─────────────────────────────────────────────── */
const INTRO_SUBTITLES = [
  [1.0,  3.5,  'Trillium Secondary School'],
  [4.0,  6.5,  'Annual Winter Dance'],
  [10.0, 13.0, 'You decided to rest for a moment...'],
  [17.5, 21.0, '...'],
  [22.0, 25.5, 'Something is wrong.'],
  [28.0, 31.0, 'Everyone is gone.'],
  [36.0, 39.5, 'You need to find somewhere safe.'],
  [48.0, 51.0, 'The office. Get to the office.'],
  [60.0, 64.0, 'A phone is ringing.'],
  [65.5, 70.0, 'Pick it up.'],
];

function drawSubtitle(ctx, W, H, text, alpha) {
  if (alpha <= 0 || !text) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${H * 0.032}px Arial`;
  const metrics = ctx.measureText(text);
  const tw = metrics.width + H * 0.04, th = H * 0.055;
  const tx = W / 2 - tw / 2, ty = H * 0.88;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, 4); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `${H * 0.032}px Arial`; ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, ty + th * 0.68);
  ctx.restore();
}

/* ── MAIN INTRO SEQUENCE CONTROLLER ─────────────────────────────── */
window.runCinematicIntro = function(onComplete) {
  const screen  = document.getElementById('intro-screen');
  const canvas  = document.getElementById('intro-canvas');
  const skipBtn = document.getElementById('btn-skip-intro');

  if (!screen || !canvas) { onComplete(); return; }

  // ── Show intro screen ───────────────────────────────────────────────
  document.querySelectorAll('.screen').forEach(s => {
    s.classList.remove('active');
    s.style.display = 'none';
  });
  screen.classList.add('active');
  screen.style.display = 'flex';

  // ── Canvas: force pixel dimensions to match viewport ────────────────
  // We do NOT rely on CSS sizing — we set width/height attributes directly.
  // The canvas element is position:absolute inset:0 so it fills the screen.
 function syncCanvas() {
  const rect = screen.getBoundingClientRect();

  canvas.width  = rect.width  || window.innerWidth;
  canvas.height = rect.height || window.innerHeight;
}
  // Defer one frame so the browser has actually laid out the flex screen
  requestAnimationFrame(() => {
    syncCanvas();
    window.addEventListener('resize', syncCanvas);
  });

  // ── Skip button ─────────────────────────────────────────────────────
  // Clone to remove any stale listeners
  const newSkip = skipBtn.cloneNode(true);
  skipBtn.parentNode.replaceChild(newSkip, skipBtn);
  newSkip.style.display  = 'none';
  newSkip.style.opacity  = '0';
  newSkip.style.transition = 'opacity 1s';

  const skipTimer = setTimeout(() => {
    newSkip.style.display  = 'block';
    // Force reflow before transition
    void newSkip.offsetWidth;
    newSkip.style.opacity  = '1';
  }, 3000);

  let finished   = false;
  let introRafId = null;
  let thudInterval  = null;
  let mechInterval  = null;

  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(skipTimer);
    window.removeEventListener('resize', syncCanvas);
    cancelAnimationFrame(introRafId);
    stopDanceMusic();
    stopDrone();
    if (thudInterval) { clearInterval(thudInterval); thudInterval = null; }
    if (mechInterval) { clearInterval(mechInterval); mechInterval = null; }
    newSkip.style.display = 'none';
    screen.classList.remove('active');
    screen.style.display = 'none';
    onComplete();
  }

  newSkip.addEventListener('click', finish);

  /* ── TIMELINE (seconds) ──────────────────────────────────────────────
     0–14   Party gym + dancing students
     12–16  Fade to black / sleep
     16–36  Empty gym, unease, teacher appears
     35–47  Hallway
     45–72  Office arrival + phone call
     72     END
  ─────────────────────────────────────────────────────────────────── */
  const TOTAL_DURATION = 72;
  const startWall = performance.now();

  const STUDENTS = [
    { x: 0.18, col: '#e74c3c', mood: 'dance' },
    { x: 0.30, col: '#3498db', mood: 'dance' },
    { x: 0.45, col: '#2ecc71', mood: 'happy' },
    { x: 0.58, col: '#f39c12', mood: 'dance' },
    { x: 0.70, col: '#9b59b6', mood: 'dance' },
    { x: 0.82, col: '#e67e22', mood: 'happy' },
    { x: 0.25, col: '#1abc9c', mood: 'dance' },
    { x: 0.65, col: '#e91e8c', mood: 'dance' },
  ];

  const VOICE_LINES = [
    { t: 57.0, text: '"Hello? Oh, good \u2014 you\'re awake."' },
    { t: 59.5, text: '"Yeah... this is, uh, a bit of a situation."' },
    { t: 62.0, text: '"The school\'s on lockdown. Mrs. Kenney and the Principal..."' },
    { t: 65.0, text: '"...they\'re not acting right. Don\'t let them reach you."' },
    { t: 68.0, text: '"Use the doors. The cameras. And watch your power."' },
    { t: 70.5, text: '"Survive until 6 AM. Good luck."' },
  ];

  let lastVoiceLine    = -1;
  let currentVoiceText = '';
  let voiceTextAlpha   = 0;
  let voiceTextTimer   = 0;
  let musicStarted     = false;
  let droneStarted     = false;
  let crashPlayed      = false;
  let phoneRang        = false;

  function introLoop(now) {
    if (finished) return;
    const elapsed = (now - startWall) / 1000;
    if (elapsed >= TOTAL_DURATION) { finish(); return; }

    // Always keep canvas pixels in sync (handles resize + first-frame layout)
    const vw = screen.offsetWidth  || window.innerWidth  || 800;
    const vh = screen.offsetHeight || window.innerHeight || 600;
    if (canvas.width  !== vw) canvas.width  = vw;
    if (canvas.height !== vh) canvas.height = vh;

    const ctx = canvas.getContext('2d');
    const W   = canvas.width;
    const H   = canvas.height;
    const t   = elapsed;

    // Guard: if canvas is still degenerate, skip drawing this frame
    if (W < 10 || H < 10) {
      introRafId = requestAnimationFrame(introLoop);
      return;
    }

    // ── Audio cues ────────────────────────────────────────────────────
    if (!musicStarted && elapsed >= 0.5)  { musicStarted = true; startDanceMusic(); }
    if (!droneStarted && elapsed >= 16)   { droneStarted = true; startDrone(); }
    if (!crashPlayed  && elapsed >= 31.5) {
      crashPlayed = true;
      playFlicker(); setTimeout(playFlicker, 200); setTimeout(playFlicker, 400);
    }
    if (!thudInterval && elapsed >= 23) thudInterval = setInterval(playThud, 2200);
    if (!mechInterval && elapsed >= 36) mechInterval = setInterval(playMechanical, 4000);
    if (!phoneRang    && elapsed >= 56) {
      phoneRang = true;
      clearInterval(thudInterval); clearInterval(mechInterval);
      thudInterval = mechInterval = null;
      playPhoneRing();
    }

    // ── Voice lines ───────────────────────────────────────────────────
    for (let i = 0; i < VOICE_LINES.length; i++) {
      if (elapsed >= VOICE_LINES[i].t && lastVoiceLine < i) {
        lastVoiceLine    = i;
        currentVoiceText = VOICE_LINES[i].text;
        voiceTextAlpha   = 1;
        voiceTextTimer   = 0;
      }
    }
    if (voiceTextAlpha > 0) {
      voiceTextTimer += 1 / 60;
      if (voiceTextTimer > 2.4) voiceTextAlpha = Math.max(0, voiceTextAlpha - 0.03);
    }

    // ── Clear ─────────────────────────────────────────────────────────
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // ── Phase 1: Party Gym (0–14) ─────────────────────────────────────
    if (elapsed < 14) {
      const fadeIn  = elapsed < 2 ? elapsed / 2 : 1;
      const fadeOut = elapsed > 10 ? 1 - (elapsed - 10) / 4 : 1;
      const partyAlpha = fadeIn * fadeOut;
      drawPartyGym(ctx, W, H, t, partyAlpha);
      STUDENTS.forEach((s, i) => {
        const stAlpha = partyAlpha * Math.min(1, (elapsed - i * 0.3) * 2);
        if (stAlpha <= 0) return;
        ctx.save(); ctx.globalAlpha = Math.max(0, stAlpha);
        drawStudent(ctx, W * s.x, H * 0.56, H * 0.22, s.col, s.mood, t);
        ctx.restore();
      });
      const sleepProg = elapsed > 7 ? Math.min(1, (elapsed - 7) / 5) : 0;
      ctx.save(); ctx.globalAlpha = partyAlpha;
      drawPlayerCharacter(ctx, W * 0.92, H * 0.57, H * 0.24, sleepProg, t);
      ctx.restore();
      if (elapsed > 9) {
        const muffle = (elapsed - 9) / 5;
        ctx.fillStyle = `rgba(0,0,30,${Math.min(0.6, muffle * 0.6)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    // ── Sleep / Fade to black (12–18) ─────────────────────────────────
    if (elapsed >= 12 && elapsed < 18) {
      const blackIn  = elapsed < 14 ? (elapsed - 12) / 2 : 1;
      const blackOut = elapsed > 16 ? 1 - (elapsed - 16) / 2 : 1;
      ctx.fillStyle = `rgba(0,0,0,${blackIn * blackOut})`;
      ctx.fillRect(0, 0, W, H);
      if (elapsed > 13 && elapsed < 17) {
        ctx.fillStyle = `rgba(180,200,255,${0.5 * Math.min(1, (elapsed - 13))})`;
        ctx.font = `${H * 0.04}px Arial`;
        ctx.textAlign = 'center';
        ctx.fillText('z z z . . .', W / 2, H / 2);
      }
    }

    // ── Phase 3: Empty Gym (16–36) ────────────────────────────────────
    if (elapsed >= 16 && elapsed < 36) {
      const fadeIn3  = elapsed < 18 ? (elapsed - 16) / 2 : 1;
      const fadeOut3 = elapsed > 31 ? 1 - (elapsed - 31) / 4 : 1;
      const emptyAlpha = fadeIn3 * fadeOut3;
      drawEmptyGym(ctx, W, H, t, emptyAlpha);
      if (elapsed < 20) {
        const wakeRise = 1 - ((elapsed - 16) / 4);
        ctx.fillStyle = `rgba(0,0,0,${wakeRise * 0.8})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (elapsed >= 23) {
        const teacherPresence = Math.min(1, (elapsed - 23) / 3);
        drawDistantTeacher(ctx, W * 0.85, H * 0.56, H * 0.28,
          teacherPresence * emptyAlpha, t, '#1a0808');
        if (elapsed > 27 && elapsed < 29) {
          drawDistantTeacher(ctx, W * 0.80, H * 0.56, H * 0.28,
            teacherPresence * emptyAlpha * 0.7, t, '#1a0808');
        }
      }
      if (elapsed >= 31) {
        const urgency = (elapsed - 31) / 4;
        if (elapsed >= 31.5 && elapsed < 31.8) {
          ctx.fillStyle = 'rgba(255,255,255,0.15)';
          ctx.fillRect(0, 0, W, H);
        }
        ctx.fillStyle = `rgba(0,0,0,${Math.min(0.85, urgency)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    // ── Phase 6: Hallway (35–47) ──────────────────────────────────────
    if (elapsed >= 35 && elapsed < 47) {
      const fadeIn6  = elapsed < 37 ? (elapsed - 35) / 2 : 1;
      const fadeOut6 = elapsed > 45 ? 1 - (elapsed - 45) / 2 : 1;
      ctx.save(); ctx.globalAlpha = fadeIn6 * fadeOut6;
      drawHallway(ctx, W, H, t);
      if (elapsed > 39) {
        const lurk = 0.4 + 0.3 * Math.sin(t * 0.4);
        drawDistantTeacher(ctx, W / 2, H * 0.51, H * 0.18, lurk, t, '#100018');
      }
      ctx.restore();
    }

    // ── Phase 7: Office Arrival (45–72) ──────────────────────────────
    if (elapsed >= 45) {
      const fadeIn7 = elapsed < 47 ? (elapsed - 45) / 2 : 1;
      ctx.save(); ctx.globalAlpha = fadeIn7;
      drawOfficeArrival(ctx, W, H, elapsed >= 55 ? elapsed - 55 : 0);
      ctx.restore();
    }

    // ── Subtitles ─────────────────────────────────────────────────────
    for (const [s, e, text] of INTRO_SUBTITLES) {
      if (elapsed >= s && elapsed <= e) {
        const fadeInSub  = elapsed < s + 0.5 ? (elapsed - s) / 0.5 : 1;
        const fadeOutSub = elapsed > e - 0.5 ? 1 - (elapsed - (e - 0.5)) / 0.5 : 1;
        drawSubtitle(ctx, W, H, text, fadeInSub * fadeOutSub);
        break;
      }
    }

    // ── Voice line overlay ────────────────────────────────────────────
    if (voiceTextAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = voiceTextAlpha * 0.95;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      const vw2 = W * 0.72, vx = W / 2 - vw2 / 2, vy = H * 0.78;
      ctx.beginPath(); ctx.roundRect(vx, vy, vw2, H * 0.07, 5); ctx.fill();
      ctx.fillStyle = '#ffdd88';
      ctx.font = `${H * 0.028}px Courier New`;
      ctx.textAlign = 'center';
      ctx.fillText(currentVoiceText, W / 2, vy + H * 0.045);
      ctx.restore();
    }

    // ── Fade to black at end ──────────────────────────────────────────
    if (elapsed > 70) {
      const fadeEnd = (elapsed - 70) / 2;
      ctx.fillStyle = `rgba(0,0,0,${Math.min(1, fadeEnd)})`;
      ctx.fillRect(0, 0, W, H);
    }

    introRafId = requestAnimationFrame(introLoop);
  }

  // Kick off the animation loop
  introRafId = requestAnimationFrame(introLoop);
};


/* ═══════════════════════════════════════════════════════════════════
   ── SECTION 2: GAME ENGINE ───────────────────────────────────────
═══════════════════════════════════════════════════════════════════ */

// ─── AUDIO ENGINE ────────────────────────────────────────────────────
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function ensureAudio() {
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playTone(freq, type, duration, vol = 0.3, detune = 0) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  osc.detune.setValueAtTime(detune, audioCtx.currentTime);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// EDIT: All sound effects
const SFX = {
  doorClose: () => { playTone(80, 'sawtooth', 0.4, 0.5); playTone(60, 'square', 0.3, 0.3, -200); },
  doorOpen:  () => { playTone(100, 'sawtooth', 0.3, 0.3); playTone(120, 'sine', 0.2, 0.2, 100); },
  lightOn:   () => playTone(2000, 'sine', 0.08, 0.1),
  lightOff:  () => playTone(1000, 'sine', 0.1, 0.08),
  camSwitch: () => { playTone(600, 'square', 0.05, 0.15); playTone(800, 'square', 0.05, 0.1); },
  powerLow:  () => playTone(55, 'sawtooth', 0.8, 0.6),
  powerOut:  () => { playTone(40, 'sawtooth', 1.5, 0.8); playTone(30, 'square', 2.0, 0.6); },
  win6am:    () => { [400,500,600,800].forEach((f,i) => setTimeout(() => playTone(f, 'sine', 0.5, 0.4), i*150)); },
  movement:  () => playTone(200 + Math.random()*100, 'sawtooth', 0.2, 0.1),
};

function playJumpscare() {
  if (!audioCtx) return;
  for (let i = 0; i < 5; i++) {
    setTimeout(() => {
      const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.5, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let j = 0; j < data.length; j++) data[j] = (Math.random() * 2 - 1) * (1 - j / data.length);
      const src = audioCtx.createBufferSource();
      const gain = audioCtx.createGain();
      src.buffer = buf;
      gain.gain.setValueAtTime(0.9, audioCtx.currentTime);
      src.connect(gain); gain.connect(audioCtx.destination);
      src.start();
    }, i * 60);
  }
}

let ambientNode = null;
function startAmbient() {
  if (!audioCtx || ambientNode) return;
  const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.015;
  const src = audioCtx.createBufferSource();
  const gain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 300;
  gain.gain.value = 0.5;
  src.buffer = buf; src.loop = true;
  src.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination);
  src.start();
  ambientNode = src;
}

// ─── ROOM LAYOUT ─────────────────────────────────────────────────────
// EDIT: Change room names, colours, adjacency here
const ROOMS = {
  r78:      { name: 'R7/8 CLASS',     color: '#1a1200', textColor: '#aa8800', x: 400, y: 80 },
  gym:      { name: 'GYM',            color: '#001a0a', textColor: '#00aa44', x: 150, y: 300 },
  activity: { name: 'ACTIVITY ROOM',  color: '#0a001a', textColor: '#6644cc', x: 650, y: 300 },
  office:   { name: 'OFFICE',         color: '#001020', textColor: '#0088cc', x: 400, y: 400 },
  hallL:    { name: 'HALL LEFT',      color: '#0d0d0d', textColor: '#555',    x: 160, y: 490 },
  hallR:    { name: 'HALL RIGHT',     color: '#0d0d0d', textColor: '#555',    x: 640, y: 490 },
};

// EDIT: Change adjacency to alter how animatronics can move
const ADJACENCY = {
  r78:      ['gym', 'activity', 'office'],
  gym:      ['r78', 'hallL', 'office'],
  activity: ['r78', 'hallR', 'office'],
  office:   ['r78', 'gym', 'activity', 'hallL', 'hallR'],
  hallL:    ['gym', 'office'],
  hallR:    ['activity', 'office'],
};

const AT_DOOR_LEFT  = 'hallL';
const AT_DOOR_RIGHT = 'hallR';

// ─── ANIMATRONICS ────────────────────────────────────────────────────
// EDIT: Change names, start rooms, colours, aggressiveness here
const ANIMATRONIC_DEFS = [
  {
    id: 'kenney',
    name: 'MRS. KENNEY',
    startRoom: 'gym',
    bodyColor: '#2a1a00',
    outlineColor: '#cc8800',
    eyeColor: '#ff4400',
    baseMoveChance: 0.12,
    doorSide: 'left',
  },
  {
    id: 'principal',
    name: 'THE PRINCIPAL',
    startRoom: 'office',
    bodyColor: '#0a001a',
    outlineColor: '#6600cc',
    eyeColor: '#ff00ff',
    baseMoveChance: 0.08,
    doorSide: 'right',
  },
];

// ─── GAME STATE ──────────────────────────────────────────────────────
const STATE = {
  currentNight: 1,
  maxNight: 5,
  running: false,
  gameOver: false,
  won: false,

  // EDIT: nightDuration controls how long a night is in seconds
  nightDuration: 90,
  nightProgress: 0,

  // EDIT: Adjust power drain values
  power: 100,
  powerDrainBase: 0.008,
  powerDoorDrain: 0.025,
  powerLightDrain: 0.018,
  powerCamDrain: 0.010,

  doorLeft: false,
  doorRight: false,
  lightLeft: false,
  lightRight: false,
  camsOpen: false,
  currentCam: 'r78',

  animatronics: {},

  lastMoveTime: 0,
  moveInterval: 4000,

  frameId: null,
  lastTimestamp: 0,
};

// ─── DOM REFS ────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);

const DOM = {
  menuScreen:     $('menu-screen'),
  howtoScreen:    $('howto-screen'),
  introScreen:    $('intro-screen'),
  nightIntro:     $('night-intro'),
  gameScreen:     $('game-screen'),
  gameoverScreen: $('gameover-screen'),
  winScreen:      $('win-screen'),

  officeCanvas:   $('office-canvas'),
  camCanvas:      $('cam-canvas'),
  camPanel:       $('camera-panel'),
  camLabel:       $('cam-label'),

  powerBar:       $('power-bar'),
  powerPct:       $('power-pct'),
  timeDisplay:    $('time-display'),
  nightLabel:     $('night-label'),
  usageDisplay:   $('usage-display'),

  doorLeftStatus:   $('door-left-status'),
  doorRightStatus:  $('door-right-status'),
  lightLeftReveal:  $('light-left-reveal'),
  lightRightReveal: $('light-right-reveal'),
  atDoorLeft:       $('at-door-left'),
  atDoorRight:      $('at-door-right'),

  btnDoorLeft:   $('btn-door-left'),
  btnDoorRight:  $('btn-door-right'),
  btnLightLeft:  $('btn-light-left'),
  btnLightRight: $('btn-light-right'),
  btnOpenCam:    $('btn-open-cam'),
  btnCloseCam:   $('btn-close-cam'),

  jumpscareOverlay: $('jumpscare-overlay'),
  jumpscareCanvas:  $('jumpscare-canvas'),
  flickerOverlay:   $('flicker-overlay'),
};

// ─── SCREEN MANAGER ──────────────────────────────────────────────────
function showScreen(screenEl) {
  document.querySelectorAll('.screen').forEach(s => {
    s.classList.remove('active');
    s.style.display = 'none';
  });
  screenEl.classList.add('active');
  screenEl.style.display = 'flex';
}

// ─── MAIN MENU WIRING ────────────────────────────────────────────────
$('btn-start').addEventListener('click', () => {
  ensureAudio();
  STATE.currentNight = 1;
  // Run cinematic intro (Night 1 only), then go to night splash
  if (typeof window.runCinematicIntro === 'function') {
    window.runCinematicIntro(() => {
      showNightIntro();
    });
  } else {
    showNightIntro();
  }
});

$('btn-howto').addEventListener('click', () => showScreen(DOM.howtoScreen));
$('btn-back').addEventListener('click', () => showScreen(DOM.menuScreen));

$('btn-retry').addEventListener('click', () => {
  ensureAudio();
  showNightIntro();  // retry skips intro
});

$('btn-menu').addEventListener('click', () => showScreen(DOM.menuScreen));

$('btn-next-night').addEventListener('click', () => {
  ensureAudio();
  STATE.currentNight++;
  showNightIntro();  // next night skips intro
});

$('btn-menu-win').addEventListener('click', () => showScreen(DOM.menuScreen));

// ─── NIGHT INTRO ─────────────────────────────────────────────────────
function showNightIntro() {
  $('night-number-display').textContent = `NIGHT ${STATE.currentNight}`;
  showScreen($('night-intro'));
  setTimeout(() => {
    startGame();
  }, 2500); // EDIT: Change how long the night intro shows
}

// ─── GAME INITIALISATION ─────────────────────────────────────────────
function startGame() {
  // Reset state
  STATE.running     = true;
  STATE.gameOver    = false;
  STATE.won         = false;
  STATE.nightProgress = 0;
  STATE.power       = 100;
  STATE.doorLeft    = false;
  STATE.doorRight   = false;
  STATE.lightLeft   = false;
  STATE.lightRight  = false;
  STATE.camsOpen    = false;
  STATE.currentCam  = 'r78';
  STATE.lastMoveTime = performance.now();
  ambientNode = null; // allow ambient to re-start each night

  // EDIT: Movement gets faster each night
  STATE.moveInterval = Math.max(1500, 4500 - (STATE.currentNight - 1) * 600);

  // Init animatronics
  STATE.animatronics = {};
  ANIMATRONIC_DEFS.forEach(def => {
    STATE.animatronics[def.id] = {
      ...def,
      room: def.startRoom,
      active: false,
      activateTime: null,
      attacking: false,
    };
  });

  // EDIT: How many seconds before each animatronic starts moving
  const baseDelay = Math.max(5000, 20000 - (STATE.currentNight - 1) * 4000);
  STATE.animatronics.kenney.activateTime    = performance.now() + baseDelay;
  STATE.animatronics.principal.activateTime = performance.now() + baseDelay + 4000;

  // Reset UI
  updateDoorUI();
  updateLightUI();
  DOM.camPanel.classList.add('hidden');
  DOM.nightLabel.textContent = `NIGHT ${STATE.currentNight}`;
  DOM.atDoorLeft.classList.add('hidden');
  DOM.atDoorRight.classList.add('hidden');
  DOM.gameScreen.classList.remove('power-critical');

  showScreen(DOM.gameScreen);
  drawOffice(); // immediate first draw so screen isn't black

  ensureAudio();
  startAmbient();

  if (STATE.frameId) cancelAnimationFrame(STATE.frameId);
  STATE.lastTimestamp = performance.now();
  STATE.frameId = requestAnimationFrame(gameLoop);
}

// ─── MAIN GAME LOOP ──────────────────────────────────────────────────
function gameLoop(timestamp) {
  if (!STATE.running) return;

  const dt = Math.min((timestamp - STATE.lastTimestamp) / 1000, 0.1);
  STATE.lastTimestamp = timestamp;

  updateTime(dt);
  updatePower(dt);
  updateAnimatronics(timestamp);
  drawOffice();
  if (STATE.camsOpen) drawCamera();

  if (!STATE.gameOver) {
    STATE.frameId = requestAnimationFrame(gameLoop);
  }
}

// ─── TIME UPDATE ─────────────────────────────────────────────────────
const TIME_LABELS = ['12 AM','1 AM','2 AM','3 AM','4 AM','5 AM','6 AM'];

function updateTime(dt) {
  STATE.nightProgress += dt / STATE.nightDuration;
  if (STATE.nightProgress >= 1) {
    triggerWin();
    return;
  }
  const hour = Math.floor(STATE.nightProgress * 6);
  DOM.timeDisplay.textContent = TIME_LABELS[Math.min(hour, 6)];
}

// ─── POWER UPDATE ────────────────────────────────────────────────────
function updatePower(dt) {
  if (STATE.power <= 0) {
    triggerPowerOut();
    return;
  }

  let drain = STATE.powerDrainBase;
  if (STATE.doorLeft)   drain += STATE.powerDoorDrain;
  if (STATE.doorRight)  drain += STATE.powerDoorDrain;
  if (STATE.lightLeft)  drain += STATE.powerLightDrain;
  if (STATE.lightRight) drain += STATE.powerLightDrain;
  if (STATE.camsOpen)   drain += STATE.powerCamDrain;

  // EDIT: Night difficulty multiplier
  drain *= (1 + (STATE.currentNight - 1) * 0.15);

  STATE.power = Math.max(0, STATE.power - drain * dt * 60);

  const pct = Math.max(0, STATE.power);
  DOM.powerBar.style.width = pct + '%';
  DOM.powerPct.textContent = Math.ceil(pct) + '%';

  if (pct > 50) DOM.powerBar.style.background = '#00aa44';
  else if (pct > 25) DOM.powerBar.style.background = '#aaaa00';
  else if (pct > 10) DOM.powerBar.style.background = '#aa5500';
  else {
    DOM.powerBar.style.background = '#cc0000';
    DOM.gameScreen.classList.add('power-critical');
    if (Math.random() < 0.01) SFX.powerLow();
  }

  const usage = (drain / STATE.powerDrainBase).toFixed(1);
  DOM.usageDisplay.textContent = usage + 'x';
}

// ─── ANIMATRONIC AI ──────────────────────────────────────────────────
function updateAnimatronics(timestamp) {
  if (timestamp - STATE.lastMoveTime < STATE.moveInterval) return;
  STATE.lastMoveTime = timestamp;

  for (const [id, anim] of Object.entries(STATE.animatronics)) {
    if (!anim.active) {
      if (timestamp >= anim.activateTime) {
        anim.active = true;
        SFX.movement();
      }
      continue;
    }

    // EDIT: Move chance increases each night
    const moveChance = anim.baseMoveChance + (STATE.currentNight - 1) * 0.08;
    if (Math.random() > moveChance) continue;

    const neighbours = ADJACENCY[anim.room] || [];
    if (neighbours.length === 0) continue;

    const weightedNeighbours = [];
    for (const room of neighbours) {
      const isTowardPlayer = (anim.doorSide === 'left')
        ? ['hallL', 'gym', 'office'].includes(room)
        : ['hallR', 'activity', 'office'].includes(room);
      const weight = isTowardPlayer ? 3 : 1;
      for (let w = 0; w < weight; w++) weightedNeighbours.push(room);
    }

    const nextRoom = weightedNeighbours[Math.floor(Math.random() * weightedNeighbours.length)];
    anim.room = nextRoom;
    SFX.movement();

    const atLeftDoor  = (anim.room === AT_DOOR_LEFT  && anim.doorSide === 'left');
    const atRightDoor = (anim.room === AT_DOOR_RIGHT && anim.doorSide === 'right');

    if (atLeftDoor)       handleAnimatronicAtDoor(anim, 'left');
    else if (atRightDoor) handleAnimatronicAtDoor(anim, 'right');
  }

  const kenneyAtL    = STATE.animatronics.kenney?.room    === AT_DOOR_LEFT;
  const principalAtR = STATE.animatronics.principal?.room === AT_DOOR_RIGHT;

  DOM.atDoorLeft.classList.toggle('hidden', !kenneyAtL);
  DOM.atDoorRight.classList.toggle('hidden', !principalAtR);
}

function handleAnimatronicAtDoor(anim, side) {
  const doorClosed = side === 'left' ? STATE.doorLeft : STATE.doorRight;

  if (doorClosed) {
    // Blocked — push back
    const fallbackRooms = side === 'left' ? ['gym', 'activity'] : ['activity', 'gym'];
    anim.room = fallbackRooms[Math.floor(Math.random() * fallbackRooms.length)];
  } else {
    // Door open — try to enter on next tick
    const delay = STATE.moveInterval * 0.8;
    setTimeout(() => {
      const stillOpen = side === 'left' ? !STATE.doorLeft : !STATE.doorRight;
      if (stillOpen && STATE.running && !STATE.gameOver) {
        triggerJumpscare(anim);
      }
    }, delay);
  }
}

// ─── DOOR & LIGHT CONTROLS ───────────────────────────────────────────
DOM.btnDoorLeft.addEventListener('click', () => {
  ensureAudio();
  STATE.doorLeft = !STATE.doorLeft;
  SFX[STATE.doorLeft ? 'doorClose' : 'doorOpen']();
  updateDoorUI();
});

DOM.btnDoorRight.addEventListener('click', () => {
  ensureAudio();
  STATE.doorRight = !STATE.doorRight;
  SFX[STATE.doorRight ? 'doorClose' : 'doorOpen']();
  updateDoorUI();
});

DOM.btnLightLeft.addEventListener('click', () => {
  ensureAudio();
  STATE.lightLeft = !STATE.lightLeft;
  SFX[STATE.lightLeft ? 'lightOn' : 'lightOff']();
  updateLightUI();
});

DOM.btnLightRight.addEventListener('click', () => {
  ensureAudio();
  STATE.lightRight = !STATE.lightRight;
  SFX[STATE.lightRight ? 'lightOn' : 'lightOff']();
  updateLightUI();
});

function updateDoorUI() {
  DOM.btnDoorLeft.classList.toggle('closed', STATE.doorLeft);
  DOM.btnDoorRight.classList.toggle('closed', STATE.doorRight);
  DOM.btnDoorLeft.textContent  = STATE.doorLeft  ? '🚪 OPEN' : '🚪 DOOR';
  DOM.btnDoorRight.textContent = STATE.doorRight ? '🚪 OPEN' : '🚪 DOOR';
  DOM.doorLeftStatus.textContent  = STATE.doorLeft  ? 'DOOR CLOSED' : 'DOOR OPEN';
  DOM.doorRightStatus.textContent = STATE.doorRight ? 'DOOR CLOSED' : 'DOOR OPEN';
  DOM.doorLeftStatus.classList.toggle('closed-ind', STATE.doorLeft);
  DOM.doorRightStatus.classList.toggle('closed-ind', STATE.doorRight);
}

function updateLightUI() {
  DOM.btnLightLeft.classList.toggle('active', STATE.lightLeft);
  DOM.btnLightRight.classList.toggle('active', STATE.lightRight);
  DOM.lightLeftReveal.classList.toggle('hidden', !STATE.lightLeft);
  DOM.lightRightReveal.classList.toggle('hidden', !STATE.lightRight);
}

// ─── CAMERA CONTROLS ─────────────────────────────────────────────────
DOM.btnOpenCam.addEventListener('click', () => {
  ensureAudio();
  STATE.camsOpen = true;
  DOM.camPanel.classList.remove('hidden');
  SFX.camSwitch();
  drawCamera();
});

DOM.btnCloseCam.addEventListener('click', () => {
  STATE.camsOpen = false;
  DOM.camPanel.classList.add('hidden');
  SFX.camSwitch();
});

document.querySelectorAll('.cam-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    ensureAudio();
    document.querySelectorAll('.cam-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    STATE.currentCam = btn.dataset.cam;
    SFX.camSwitch();
    drawCamera();
  });
});

// ─── CANVAS RENDERING ────────────────────────────────────────────────
function drawOffice() {
  const canvas = DOM.officeCanvas;
  const ctx = canvas.getContext('2d');
  const W = canvas.width  = window.innerWidth;
  const H = canvas.height = window.innerHeight;

  ctx.clearRect(0, 0, W, H);

  // Background
  ctx.fillStyle = '#0a0a08';
  ctx.fillRect(0, 0, W, H);

  // Desk surface
  ctx.fillStyle = '#1a1008';
  ctx.fillRect(W * 0.2, H * 0.62, W * 0.6, H * 0.38);
  ctx.strokeStyle = '#2a1a00'; ctx.lineWidth = 3;
  ctx.strokeRect(W * 0.2, H * 0.62, W * 0.6, H * 0.38);

  // Monitor
  ctx.fillStyle = '#111';
  ctx.fillRect(W * 0.38, H * 0.35, W * 0.24, H * 0.27);
  ctx.fillStyle = '#0a0a20';
  ctx.fillRect(W * 0.39, H * 0.36, W * 0.22, H * 0.24);
  ctx.fillStyle = 'rgba(0,80,0,0.3)';
  ctx.fillRect(W * 0.39, H * 0.36, W * 0.22, H * 0.24);
  ctx.fillStyle = '#004400';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(W * 0.41, H * 0.38 + i * (H * 0.03), W * (0.05 + Math.random() * 0.12), 2);
  }

  // Left wall
  ctx.fillStyle = '#0d0a06';
  ctx.fillRect(0, 0, W * 0.18, H);
  ctx.strokeStyle = '#1a1200'; ctx.lineWidth = 1;
  ctx.strokeRect(0, 0, W * 0.18, H);

  // Right wall
  ctx.fillStyle = '#0d0a06';
  ctx.fillRect(W * 0.82, 0, W * 0.18, H);

  // Doors
  drawDoor(ctx, W * 0.04, H * 0.1, W * 0.12, H * 0.8, STATE.doorLeft,  'left');
  drawDoor(ctx, W * 0.84, H * 0.1, W * 0.12, H * 0.8, STATE.doorRight, 'right');

  // Hallway light glows
  if (STATE.lightLeft) {
    const grd = ctx.createLinearGradient(0, 0, W * 0.25, 0);
    grd.addColorStop(0, 'rgba(255,255,180,0.12)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 50, W * 0.25, H - 50);
  }
  if (STATE.lightRight) {
    const grd = ctx.createLinearGradient(W, 0, W * 0.75, 0);
    grd.addColorStop(0, 'rgba(255,255,180,0.12)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(W * 0.75, 50, W * 0.25, H - 50);
  }

  // Room label
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(W * 0.35, H - 28, W * 0.3, 22);
  ctx.fillStyle = '#334';
  ctx.font = '11px Courier New'; ctx.textAlign = 'center';
  ctx.fillText('R7/8 CLASS — SECURITY POST', W / 2, H - 11);

  // Ceiling fan
  drawFan(ctx, W / 2, H * 0.08);

  // Ambient flicker
  if (Math.random() < 0.005) {
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, 0, W, H);
  }

  // Power-out darkness
  if (STATE.power <= 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(0, 0, W, H);
  }

  drawOfficeAnimatronics(ctx, W, H);
}

function drawDoor(ctx, x, y, w, h, closed, side) {
  ctx.strokeStyle = '#2a1500'; ctx.lineWidth = 4;
  ctx.strokeRect(x, y, w, h);

  if (closed) {
    ctx.fillStyle = '#1a0e00';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#220f00';
      ctx.fillRect(x + 6, y + 10 + i * (h / 3.2), w - 12, h / 3.5);
    }
    ctx.fillStyle = '#555';
    const hx = side === 'left' ? x + w - 8 : x + 4;
    ctx.fillRect(hx, y + h / 2 - 6, 4, 12);
    ctx.fillStyle = '#cc2200';
    ctx.beginPath(); ctx.arc(x + w / 2, y - 5, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#000';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + 2, y + (h / 4) * i);
      ctx.lineTo(x + w - 2, y + (h / 4) * i);
      ctx.stroke();
    }
    ctx.fillStyle = '#00aa22';
    ctx.beginPath(); ctx.arc(x + w / 2, y - 5, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFan(ctx, cx, cy) {
  const t = Date.now() / 600;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.save(); ctx.rotate(t + (Math.PI * 2 / 3) * i);
    ctx.beginPath(); ctx.ellipse(20, 0, 18, 6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#333';
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawOfficeAnimatronics(ctx, W, H) {
  const kenney    = STATE.animatronics.kenney;
  const principal = STATE.animatronics.principal;
  if (kenney    && kenney.room    === AT_DOOR_LEFT  && STATE.lightLeft)
    drawAnimatronicSilhouette(ctx, W * 0.13, H * 0.3, H * 0.5, kenney);
  if (principal && principal.room === AT_DOOR_RIGHT && STATE.lightRight)
    drawAnimatronicSilhouette(ctx, W * 0.87, H * 0.3, H * 0.5, principal);
}

function drawAnimatronicSilhouette(ctx, cx, y, h, anim) {
  const pulse = 0.9 + 0.1 * Math.sin(Date.now() / 200);
  ctx.save();
  ctx.globalAlpha = 0.7 * pulse;
  ctx.fillStyle = anim.bodyColor; ctx.strokeStyle = anim.outlineColor; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - h * 0.12, y + h * 0.25, h * 0.24, h * 0.45, 4);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(cx - h * 0.1, y, h * 0.2, h * 0.22, 3);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = anim.eyeColor; ctx.shadowColor = anim.eyeColor; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.arc(cx - h * 0.04, y + h * 0.1, h * 0.025, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + h * 0.04, y + h * 0.1, h * 0.025, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = anim.outlineColor; ctx.lineWidth = h * 0.06; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - h * 0.12, y + h * 0.3); ctx.lineTo(cx - h * 0.22, y + h * 0.55); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + h * 0.12, y + h * 0.3); ctx.lineTo(cx + h * 0.22, y + h * 0.55); ctx.stroke();
  ctx.restore();
}

// ─── CAMERA RENDERING ────────────────────────────────────────────────
function drawCamera() {
  const canvas = DOM.camCanvas;
  const ctx = canvas.getContext('2d');
  const W = canvas.width  = canvas.clientWidth  || 700;
  const H = canvas.height = canvas.clientHeight || 380;

  const room = ROOMS[STATE.currentCam];
  DOM.camLabel.textContent = `▶ CAM: ${room ? room.name : '???'}`;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = room ? room.color : '#050505';
  ctx.fillRect(0, 0, W, H);

  drawRoomDetail(ctx, STATE.currentCam, W, H, room);

  for (const anim of Object.values(STATE.animatronics)) {
    if (anim.room === STATE.currentCam && anim.active) {
      drawAnimatronicInRoom(ctx, W / 2 + (Math.random() * 20 - 10), H * 0.15, H * 0.7, anim);
    }
  }

  const scanY = ((Date.now() / 30) % H);
  ctx.fillStyle = 'rgba(0,255,0,0.03)';
  ctx.fillRect(0, scanY, W, 2);

  ctx.fillStyle = 'rgba(0,180,0,0.6)';
  ctx.font = '11px Courier New'; ctx.textAlign = 'right';
  ctx.fillText(new Date().toLocaleTimeString(), W - 10, H - 8);
}

function drawRoomDetail(ctx, camId, W, H, room) {
  ctx.strokeStyle = room ? room.textColor : '#333';
  ctx.lineWidth = 1;

  switch (camId) {
    case 'r78':
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) {
          ctx.fillStyle = '#1a1000';
          ctx.fillRect(W * 0.1 + col * W * 0.22, H * 0.3 + row * H * 0.18, W * 0.16, H * 0.12);
          ctx.strokeRect(W * 0.1 + col * W * 0.22, H * 0.3 + row * H * 0.18, W * 0.16, H * 0.12);
        }
      }
      ctx.fillStyle = '#eee8d8'; ctx.fillRect(W * 0.2, H * 0.05, W * 0.6, H * 0.2);
      ctx.strokeStyle = '#555'; ctx.strokeRect(W * 0.2, H * 0.05, W * 0.6, H * 0.2);
      ctx.fillStyle = '#888'; ctx.font = '12px Courier New'; ctx.textAlign = 'center';
      ctx.fillText('TRILLIUM SECONDARY SCHOOL', W / 2, H * 0.15);
      break;

    case 'gym':
      ctx.strokeStyle = '#005500'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W * 0.1, H / 2); ctx.lineTo(W * 0.9, H / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, H * 0.2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#101008';
      for (let i = 0; i < 5; i++) ctx.fillRect(W * 0.05, H * 0.7 + i * 10, W * 0.9, 8);
      ctx.strokeStyle = '#332200'; ctx.lineWidth = 1;
      ctx.strokeRect(W * 0.05, H * 0.7, W * 0.9, 50);
      break;

    case 'activity':
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#100010';
        ctx.fillRect(W * 0.1 + i * W * 0.3, H * 0.35, W * 0.22, H * 0.35);
        ctx.strokeStyle = '#330044';
        ctx.strokeRect(W * 0.1 + i * W * 0.3, H * 0.35, W * 0.22, H * 0.35);
      }
      ctx.fillStyle = '#1a0a00'; ctx.fillRect(W * 0.3, H * 0.05, W * 0.4, H * 0.22);
      ctx.strokeStyle = '#442200'; ctx.strokeRect(W * 0.3, H * 0.05, W * 0.4, H * 0.22);
      break;

    case 'office':
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#0a0a14';
        ctx.fillRect(W * 0.05 + i * W * 0.08, H * 0.3, W * 0.06, H * 0.5);
        ctx.strokeStyle = '#1a1a33';
        ctx.strokeRect(W * 0.05 + i * W * 0.08, H * 0.3, W * 0.06, H * 0.5);
        ctx.fillStyle = '#333';
        ctx.fillRect(W * 0.07 + i * W * 0.08, H * 0.38, W * 0.02, H * 0.06);
      }
      ctx.fillStyle = '#080810'; ctx.fillRect(W * 0.45, H * 0.4, W * 0.5, H * 0.4);
      ctx.strokeStyle = '#222244'; ctx.strokeRect(W * 0.45, H * 0.4, W * 0.5, H * 0.4);
      break;

    case 'hallL':
    case 'hallR':
      ctx.fillStyle = '#0a0800';
      ctx.fillRect(W * 0.25, 0, W * 0.5, H);
      ctx.strokeStyle = '#1a1400'; ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(W * 0.25, H * 0.2 * i);
        ctx.lineTo(W * 0.75, H * 0.2 * i);
        ctx.stroke();
      }
      ctx.fillStyle = '#000';
      ctx.fillRect(W * 0.3, H * 0.1, W * 0.4, H * 0.8);
      break;
  }

  // Room name watermark
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.font = `${H * 0.12}px Courier New`; ctx.textAlign = 'center';
  ctx.fillText(room ? room.name : 'UNKNOWN', W / 2, H * 0.9);
}

function drawAnimatronicInRoom(ctx, cx, y, h, anim) {
  if (Math.random() < 0.1) return; // flicker
  drawAnimatronicSilhouette(ctx, cx, y, h, anim);
}

// ─── JUMPSCARE ───────────────────────────────────────────────────────
let jumpscareActive = false;

function triggerJumpscare(anim) {
  if (jumpscareActive || STATE.gameOver) return;
  jumpscareActive = true;
  STATE.running = false;
  STATE.gameOver = true;

  ensureAudio();
  playJumpscare();

  DOM.jumpscareOverlay.classList.remove('hidden');
  DOM.jumpscareOverlay.style.display = 'flex';

  const canvas = DOM.jumpscareCanvas;
  const ctx = canvas.getContext('2d');
  let frame = 0;
  const totalFrames = 45;

  function animateJumpscare() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
    const W = canvas.width, H = canvas.height;
    const progress = frame / totalFrames;

    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);

    const scale = 0.5 + progress * 2.5;
    const alpha = Math.min(1, progress * 3);
    const shakX = frame < 20 ? (Math.random() - 0.5) * 30 : 0;
    const shakY = frame < 20 ? (Math.random() - 0.5) * 20 : 0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W / 2 + shakX, H / 2 + shakY);
    ctx.scale(scale, scale);

    const h = H * 0.7;
    ctx.fillStyle = anim.bodyColor; ctx.strokeStyle = anim.outlineColor; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-h * 0.2, -h * 0.1, h * 0.4, h * 0.6, 6);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-h * 0.18, -h * 0.45, h * 0.36, h * 0.35, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.2, h * 0.1, h * 0.08 * (0.5 + progress), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ddd';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(i * h * 0.03 - h * 0.01, -h * 0.23, h * 0.02, h * 0.06);
    }
    ctx.fillStyle = anim.eyeColor; ctx.shadowColor = anim.eyeColor;
    ctx.shadowBlur = 20 + 20 * progress;
    for (const ex of [-h * 0.07, h * 0.07]) {
      ctx.beginPath(); ctx.arc(ex, -h * 0.32, h * 0.045, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.strokeStyle = anim.outlineColor; ctx.lineWidth = h * 0.07; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-h * 0.2, 0); ctx.lineTo(-h * (0.35 + progress * 0.5), h * 0.25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(h * 0.2, 0);  ctx.lineTo(h  * (0.35 + progress * 0.5), h * 0.25); ctx.stroke();
    ctx.restore();

    if (frame < 10) {
      ctx.fillStyle = `rgba(180,0,0,${0.3 * (1 - frame / 10)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (frame > 10 && frame < 30) {
      ctx.fillStyle = `rgba(255,255,255,${0.7 * Math.sin((frame - 10) / 20 * Math.PI)})`;
      ctx.font = 'bold 36px Courier New'; ctx.textAlign = 'center';
      ctx.fillText(anim.name, W / 2, H * 0.12);
    }

    frame++;
    if (frame < totalFrames) {
      requestAnimationFrame(animateJumpscare);
    } else {
      setTimeout(() => {
        DOM.jumpscareOverlay.classList.add('hidden');
        DOM.jumpscareOverlay.style.display = '';
        jumpscareActive = false;
        showScreen(DOM.gameoverScreen);
      }, 600);
    }
  }

  requestAnimationFrame(animateJumpscare);
}

// ─── POWER OUT ───────────────────────────────────────────────────────
function triggerPowerOut() {
  if (STATE.gameOver) return;
  STATE.running = false;
  STATE.gameOver = true;

  ensureAudio();
  SFX.powerOut();

  STATE.doorLeft  = false;
  STATE.doorRight = false;

  const officeCanvas = DOM.officeCanvas;
  const ctx = officeCanvas.getContext('2d');
  let alpha = 0;

  function fadeBlack() {
    alpha += 0.03;
    ctx.fillStyle = `rgba(0,0,0,${alpha})`;
    ctx.fillRect(0, 0, officeCanvas.width, officeCanvas.height);
    if (alpha < 1) requestAnimationFrame(fadeBlack);
    else {
      setTimeout(() => {
        const target = STATE.animatronics.principal || STATE.animatronics.kenney;
        if (target) triggerJumpscare(target);
      }, 2000);
    }
  }
  fadeBlack();
}

// ─── WIN CONDITION ───────────────────────────────────────────────────
function triggerWin() {
  if (STATE.gameOver) return;
  STATE.running = false;
  STATE.won     = true;
  STATE.gameOver = true;

  ensureAudio();
  SFX.win6am();

  const isLastNight = STATE.currentNight >= STATE.maxNight;

  $('win-title').textContent = '6 AM!';
  $('win-sub').textContent   = isLastNight
    ? 'You survived all 5 nights. You win!'
    : `Night ${STATE.currentNight} complete.`;
  $('win-night-display').textContent = isLastNight
    ? 'Congratulations — you survived every night at Trillium.'
    : `Night ${STATE.currentNight + 1} will be harder.`;

  $('btn-next-night').style.display = isLastNight ? 'none' : '';

  showScreen(DOM.winScreen);
}

// ─── RESIZE HANDLER ──────────────────────────────────────────────────
window.addEventListener('resize', () => {
  if (STATE.running) {
    drawOffice();
    if (STATE.camsOpen) drawCamera();
  }
});

// ─── KEYBOARD SHORTCUTS ──────────────────────────────────────────────
// EDIT: Change or add keyboard bindings here
document.addEventListener('keydown', e => {
  if (!STATE.running) return;
  ensureAudio();
  switch (e.key.toLowerCase()) {
    case 'a': DOM.btnDoorLeft.click();  break;
    case 'd': DOM.btnDoorRight.click(); break;
    case 'q': DOM.btnLightLeft.click(); break;
    case 'e': DOM.btnLightRight.click(); break;
    case 'c': STATE.camsOpen ? DOM.btnCloseCam.click() : DOM.btnOpenCam.click(); break;
    case '1': document.querySelector('[data-cam="r78"]')?.click();      break;
    case '2': document.querySelector('[data-cam="gym"]')?.click();      break;
    case '3': document.querySelector('[data-cam="activity"]')?.click(); break;
    case '4': document.querySelector('[data-cam="office"]')?.click();   break;
    case '5': document.querySelector('[data-cam="hallL"]')?.click();    break;
    case '6': document.querySelector('[data-cam="hallR"]')?.click();    break;
  }
});

// ─── ENTRY POINT ─────────────────────────────────────────────────────
window.addEventListener('load', () => {
  showScreen(DOM.menuScreen);
});
document.getElementById('btn-start').addEventListener('click', () => {
  runCinematicIntro(() => {
    // continue to night/game
  });
});
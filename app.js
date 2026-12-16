'use strict';
/* ==========================================================================
   استوديو تالي — المحرك
   Canvas design engine: layers, Arabic text, product cutout + scene compositing.
   No build step, no server, no account.
   ========================================================================== */

const cvs = document.getElementById('stage');
const ctx = cvs.getContext('2d');

const SIZES = [
  { id: 'post',   label: 'بوست',   w: 1080, h: 1350 },
  { id: 'story',  label: 'ستوري',  w: 1080, h: 1920 },
  { id: 'square', label: 'مربع',   w: 1080, h: 1080 }
];

const FONTS = [
  { id: 'Cairo',   label: 'القاهرة', weights: [400, 600, 700, 900] },
  { id: 'Tajawal', label: 'تجوّل',   weights: [500, 700, 800] },
  { id: 'Almarai', label: 'المراعي', weights: [400, 700, 800] },
  { id: 'Amiri',   label: 'أميري',   weights: [700] }
];

const state = {
  sizeId: 'post',
  w: 1080,
  h: 1350,
  layers: [],
  sel: null,
  grade: true
};

let UID = 1;
const nid = p => p + '_' + (UID++).toString(36) + Math.random().toString(36).slice(2, 5);

/* ---------------------------------------------------------------- images */
/* registry: id -> {img, w, h, alpha, dataUrl, name} */
const IMGS = new Map();

function registerImage(img, name) {
  const c = document.createElement('canvas');
  const MAX = 1400;
  const sc = Math.min(1, MAX / Math.max(img.width, img.height));
  c.width = Math.round(img.width * sc);
  c.height = Math.round(img.height * sc);
  const cx = c.getContext('2d');
  cx.drawImage(img, 0, 0, c.width, c.height);
  const d = cx.getImageData(0, 0, c.width, c.height).data;
  let alpha = false;
  for (let i = 3; i < d.length; i += 4 * 97) { if (d[i] < 248) { alpha = true; break; } }
  const id = nid('img');
  let dataUrl = '';
  try { dataUrl = c.toDataURL('image/png'); } catch (e) { dataUrl = ''; }
  IMGS.set(id, { img: c, w: c.width, h: c.height, alpha, dataUrl, name: name || 'صورة' });
  return id;
}

function loadImageFromBlob(blob) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(blob);
    const im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); res(im); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('تعذّر قراءة الصورة')); };
    im.src = url;
  });
}

/* --------------------------------------------------------------- scenes */
let NOISE = null;
function noiseCanvas() {
  if (NOISE) return NOISE;
  const s = 180;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const x = c.getContext('2d');
  const d = x.createImageData(s, s);
  for (let i = 0; i < s * s; i++) {
    const v = 190 + Math.random() * 60;
    d.data[i * 4] = v; d.data[i * 4 + 1] = v; d.data[i * 4 + 2] = v;
    d.data[i * 4 + 3] = 12 + Math.random() * 22;
  }
  x.putImageData(d, 0, 0);
  NOISE = c;
  return c;
}

const SCENES = {
  studio: {
    label: 'استوديو فاتح',
    draw(g, w, h) {
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#fdfaf5'); bg.addColorStop(.55, '#f0e9de'); bg.addColorStop(1, '#d9cec0');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const r = g.createRadialGradient(w * .68, h * .16, w * .04, w * .68, h * .16, h * 1.05);
      r.addColorStop(0, 'rgba(255,251,238,.95)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
      g.globalAlpha = .5; g.drawImage(noiseCanvas(), 0, 0, w, h); g.globalAlpha = 1;
    }
  },
  beige: {
    label: 'بيج دافئ',
    draw(g, w, h) {
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#f2e3ce'); bg.addColorStop(.6, '#e6d2b6'); bg.addColorStop(1, '#cdb191');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const r = g.createRadialGradient(w * .78, h * .1, w * .02, w * .78, h * .1, h * .95);
      r.addColorStop(0, 'rgba(255,244,214,.85)'); r.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
      g.globalAlpha = .55; g.drawImage(noiseCanvas(), 0, 0, w, h); g.globalAlpha = 1;
    }
  },
  wood: {
    label: 'خشب',
    draw(g, w, h) {
      const bg = g.createLinearGradient(0, 0, w * .4, h);
      bg.addColorStop(0, '#b98a58'); bg.addColorStop(.5, '#9a6b3e'); bg.addColorStop(1, '#7b5129');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.save();
      for (let i = 1; i < 6; i++) {
        const y = h * i / 6;
        g.strokeStyle = 'rgba(58,33,14,.42)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
        g.strokeStyle = 'rgba(255,225,180,.10)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, y + 3); g.lineTo(w, y + 3); g.stroke();
      }
      for (let i = 0; i < 26; i++) {
        const y = Math.random() * h;
        g.strokeStyle = 'rgba(70,42,18,' + (0.05 + Math.random() * 0.09) + ')';
        g.lineWidth = 1 + Math.random() * 2;
        g.beginPath(); g.moveTo(0, y);
        g.bezierCurveTo(w * .3, y + 14, w * .6, y - 16, w, y + 6);
        g.stroke();
      }
      g.restore();
      const r = g.createRadialGradient(w * .5, -h * .1, w * .1, w * .5, h * .2, h * 1.2);
      r.addColorStop(0, 'rgba(255,226,180,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
      g.globalAlpha = .4; g.drawImage(noiseCanvas(), 0, 0, w, h); g.globalAlpha = 1;
    }
  },
  marble: {
    label: 'رخام',
    draw(g, w, h) {
      g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h);
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, 'rgba(228,226,220,.85)'); bg.addColorStop(.5, 'rgba(250,249,246,.4)');
      bg.addColorStop(1, 'rgba(222,220,214,.9)');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.save();
      for (let i = 0; i < 9; i++) {
        const y = h * (.08 + i * .11) + (Math.random() - .5) * h * .05;
        g.strokeStyle = 'rgba(140,142,148,' + (0.07 + Math.random() * 0.12) + ')';
        g.lineWidth = 1 + Math.random() * 3.5;
        g.beginPath(); g.moveTo(-20, y);
        g.bezierCurveTo(w * .25, y - 60, w * .55, y + 70, w + 20, y - 20);
        g.stroke();
      }
      g.restore();
      const r = g.createRadialGradient(w * .25, h * .12, w * .05, w * .25, h * .12, h);
      r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
      g.globalAlpha = .35; g.drawImage(noiseCanvas(), 0, 0, w, h); g.globalAlpha = 1;
    }
  },
  black: {
    label: 'أسود فاخر',
    draw(g, w, h) {
      const bg = g.createRadialGradient(w * .5, h * .35, w * .05, w * .5, h * .45, Math.max(w, h) * .95);
      bg.addColorStop(0, '#2c2b2d'); bg.addColorStop(.55, '#141415'); bg.addColorStop(1, '#08080a');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const r = g.createRadialGradient(w * .74, h * .06, w * .02, w * .74, h * .06, h * .85);
      r.addColorStop(0, 'rgba(201,162,75,.28)'); r.addColorStop(1, 'rgba(201,162,75,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
      g.globalAlpha = .25; g.drawImage(noiseCanvas(), 0, 0, w, h); g.globalAlpha = 1;
    }
  },
  sun: {
    label: 'شمس جانبية',
    draw(g, w, h) {
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#f8ead4'); bg.addColorStop(.5, '#efdcc0'); bg.addColorStop(1, '#d8c3a5');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.save();
      g.translate(w * .78, -h * .05); g.rotate(.55);
      const beam = g.createLinearGradient(0, 0, 0, h * 1.9);
      beam.addColorStop(0, 'rgba(255,244,214,.75)'); beam.addColorStop(.45, 'rgba(255,238,200,.22)');
      beam.addColorStop(1, 'rgba(255,238,200,0)');
      g.fillStyle = beam; g.fillRect(-w * .35, 0, w * .75, h * 1.9);
      g.restore();
      const sh = g.createLinearGradient(w, h, 0, h * .2);
      sh.addColorStop(0, 'rgba(90,70,45,.20)'); sh.addColorStop(1, 'rgba(90,70,45,0)');
      g.fillStyle = sh; g.fillRect(0, 0, w, h);
      g.globalAlpha = .5; g.drawImage(noiseCanvas(), 0, 0, w, h); g.globalAlpha = 1;
    }
  }
};

/* ------------------------------------------------------- shadow / lighting */
const SHADOW_CACHE = new Map();
const LIT_CACHE = new Map();

function boxBlur(a, w, h, r, passes) {
  const tmp = new Float32Array(a.length);
  for (let p = 0; p < passes; p++) {
    // horizontal
    for (let y = 0; y < h; y++) {
      let sum = 0, n = 0;
      for (let x = -r; x <= r; x++) { const xx = Math.min(w - 1, Math.max(0, x)); sum += a[y * w + xx]; n++; }
      for (let x = 0; x < w; x++) {
        tmp[y * w + x] = sum / n;
        const add = Math.min(w - 1, x + r + 1), sub = Math.max(0, x - r);
        sum += a[y * w + add] - a[y * w + sub];
      }
    }
    // vertical
    for (let x = 0; x < w; x++) {
      let sum = 0, n = 0;
      for (let y = -r; y <= r; y++) { const yy = Math.min(h - 1, Math.max(0, y)); sum += tmp[yy * w + x]; n++; }
      for (let y = 0; y < h; y++) {
        a[y * w + x] = sum / n;
        const add = Math.min(h - 1, y + r + 1), sub = Math.max(0, y - r);
        sum += tmp[add * w + x] - tmp[sub * w + x];
      }
    }
  }
}

function shadowBitmap(imgId) {
  if (SHADOW_CACHE.has(imgId)) return SHADOW_CACHE.get(imgId);
  const rec = IMGS.get(imgId);
  if (!rec || !rec.alpha) { SHADOW_CACHE.set(imgId, null); return null; }
  const SW = 150, SH = Math.max(12, Math.round(SW * rec.h / rec.w));
  const c = document.createElement('canvas');
  c.width = SW; c.height = SH;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(rec.img, 0, 0, SW, SH);
  const id = x.getImageData(0, 0, SW, SH);
  const d = id.data;
  const a = new Float32Array(SW * SH);
  for (let i = 0; i < SW * SH; i++) a[i] = d[i * 4 + 3] / 255;
  boxBlur(a, SW, SH, Math.max(2, Math.round(SW * 0.045)), 3);
  for (let i = 0; i < SW * SH; i++) {
    d[i * 4] = 0; d[i * 4 + 1] = 0; d[i * 4 + 2] = 0;
    d[i * 4 + 3] = Math.min(255, a[i] * 300);
  }
  x.putImageData(id, 0, 0);
  SHADOW_CACHE.set(imgId, c);
  return c;
}

/* product lit by the same warm key light as the scene */
function litBitmap(imgId) {
  if (LIT_CACHE.has(imgId)) return LIT_CACHE.get(imgId);
  const rec = IMGS.get(imgId);
  if (!rec || !rec.alpha) { LIT_CACHE.set(imgId, rec ? rec.img : null); return rec ? rec.img : null; }
  const c = document.createElement('canvas');
  c.width = rec.w; c.height = rec.h;
  const x = c.getContext('2d');
  x.drawImage(rec.img, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, rec.w, rec.h);
  g.addColorStop(0, 'rgba(255,226,178,.55)');
  g.addColorStop(.45, 'rgba(255,255,255,.10)');
  g.addColorStop(1, 'rgba(70,86,120,.42)');
  x.globalAlpha = .55;
  x.fillStyle = g;
  x.fillRect(0, 0, rec.w, rec.h);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-over';
  LIT_CACHE.set(imgId, c);
  return c;
}

/* --------------------------------------------------------------- layers */
function makeBg(preset) {
  return { id: nid('bg'), type: 'bg', preset: preset || 'studio', imgId: null, visible: true, opacity: 1 };
}
function makeImageLayer(imgId, opts) {
  const rec = IMGS.get(imgId);
  const fit = Math.min((state.w * 0.72) / rec.w, (state.h * 0.62) / rec.h);
  return Object.assign({
    id: nid('im'), type: 'image', imgId,
    x: state.w / 2, y: state.h * 0.52, scale: fit, rot: 0,
    opacity: 1, visible: true, light: true,
    shadow: { on: true, op: 0.42, dy: 0.02 }
  }, opts || {});
}
function makeTextLayer(text) {
  return {
    id: nid('tx'), type: 'text', text: text || 'اكتب العنوان هنا',
    x: state.w / 2, y: state.h * 0.16, size: Math.round(state.h * 0.072),
    font: 'Cairo', weight: 900, color: '#ffffff', align: 'center',
    maxW: 0.86, lh: 1.32, rot: 0, opacity: 1, visible: true,
    stroke: 0, strokeColor: '#000000', shadow: true, grad: false, grad2: '#c9a24b', box: false
  };
}
const byId = id => state.layers.find(l => l.id === id);

/* ---------------------------------------------------------------- text */
function textFont(L) {
  const w = L.weight || 700;
  return w + ' ' + Math.round(L.size) + 'px "' + (L.font || 'Cairo') + '", "Cairo", sans-serif';
}

function wrapText(text, maxW) {
  const out = [];
  String(text).split('\n').forEach(par => {
    const words = par.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); return; }
    let cur = '';
    for (const wd of words) {
      const t = cur ? cur + ' ' + wd : wd;
      if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = wd; }
      else cur = t;
    }
    if (cur) out.push(cur);
  });
  return out;
}

function drawText(L) {
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';
  const maxW = Math.max(80, (L.maxW || .86) * state.w);

  // fit the block: wrap first, and if one word is still wider than the box,
  // shrink the type until it fits rather than letting it run off the canvas
  let size = L.size, lines = [], widest = 0;
  for (let pass = 0; pass < 5; pass++) {
    ctx.font = (L.weight || 700) + ' ' + Math.round(size) + 'px "' + (L.font || 'Cairo') + '", "Cairo", sans-serif';
    lines = wrapText(L.text, maxW);
    widest = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
    if (widest <= maxW || widest <= 0) break;
    size = size * Math.max(0.55, (maxW / widest) * 0.97);
  }
  ctx.font = (L.weight || 700) + ' ' + Math.round(size) + 'px "' + (L.font || 'Cairo') + '", "Cairo", sans-serif';

  const lh = size * (L.lh || 1.32);
  const totalH = lines.length * lh;
  ctx.translate(L.x, L.y);
  ctx.rotate(L.rot || 0);
  ctx.globalAlpha = L.opacity == null ? 1 : L.opacity;
  ctx.textAlign = L.align === 'right' ? 'right' : L.align === 'left' ? 'left' : 'center';
  const ax = L.align === 'right' ? maxW / 2 : L.align === 'left' ? -maxW / 2 : 0;

  let fill = L.color;
  if (L.grad) {
    const g = ctx.createLinearGradient(0, -totalH / 2, 0, totalH / 2);
    g.addColorStop(0, L.color);
    g.addColorStop(1, L.grad2 || '#c9a24b');
    fill = g;
  }

  lines.forEach((ln, i) => {
    const y = -totalH / 2 + lh * (i + 0.5);
    if (L.box) {
      const m = ctx.measureText(ln);
      const bw = m.width + size * 0.55, bh = size * 1.42;
      const bx = ctx.textAlign === 'right' ? ax - bw + size * 0.28
        : ctx.textAlign === 'left' ? ax - size * 0.28 : ax - bw / 2;
      ctx.save();
      ctx.fillStyle = 'rgba(10,10,10,.55)';
      roundRect(ctx, bx, y - bh / 2, bw, bh, size * 0.18);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    if (L.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,.5)';
      ctx.shadowBlur = size * 0.28;
      ctx.shadowOffsetY = size * 0.07;
    }
    if (L.stroke) {
      ctx.lineWidth = L.stroke;
      ctx.strokeStyle = L.strokeColor || '#000';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeText(ln, ax, y);
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    }
    ctx.fillStyle = fill;
    ctx.fillText(ln, ax, y);
    ctx.restore();
  });
  ctx.restore();
}

function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/* ---------------------------------------------------------------- render */
function render(chrome) {
  const w = state.w, h = state.h;
  if (cvs.width !== w || cvs.height !== h) { cvs.width = w; cvs.height = h; }
  if (typeof fitCanvas === 'function') fitCanvas();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);

  for (const L of state.layers) {
    if (L.visible === false) continue;
    if (L.type === 'bg') {
      ctx.save();
      ctx.globalAlpha = L.opacity == null ? 1 : L.opacity;
      if (L.imgId && IMGS.has(L.imgId)) {
        drawCover(ctx, IMGS.get(L.imgId).img, w, h);
      } else {
        (SCENES[L.preset] || SCENES.studio).draw(ctx, w, h);
      }
      ctx.restore();
    } else if (L.type === 'image') {
      drawImageLayer(L);
    } else if (L.type === 'text') {
      drawText(L);
    }
  }

  if (state.grade) drawGrade(w, h);
  if (chrome) drawSelection();
}

function drawCover(g, img, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function drawImageLayer(L) {
  const rec = IMGS.get(L.imgId);
  if (!rec) return;
  const w = rec.w * L.scale, h = rec.h * L.scale;
  ctx.save();
  ctx.globalAlpha = L.opacity == null ? 1 : L.opacity;
  ctx.translate(L.x, L.y);
  ctx.rotate(L.rot || 0);

  if (L.shadow && L.shadow.on) {
    const sh = shadowBitmap(L.imgId);
    if (sh) {
      const ratio = sh.height / sh.width;
      const baseY = h * 0.5 + (L.shadow.dy || 0) * h;
      // wide ambient
      ctx.save();
      ctx.globalAlpha = (L.opacity == null ? 1 : L.opacity) * L.shadow.op * 0.85;
      ctx.translate(0, baseY);
      ctx.scale(1, 0.30);
      ctx.drawImage(sh, -w * 0.58, -w * ratio * 0.5, w * 1.16, w * ratio);
      ctx.restore();
      // tight contact
      ctx.save();
      ctx.globalAlpha = (L.opacity == null ? 1 : L.opacity) * L.shadow.op * 1.2;
      ctx.translate(0, baseY - h * 0.005);
      ctx.scale(1, 0.085);
      ctx.drawImage(sh, -w * 0.5, -w * ratio * 0.5, w, w * ratio);
      ctx.restore();
    }
  }
  ctx.drawImage(L.light ? litBitmap(L.imgId) : rec.img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawGrade(w, h) {
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(255,214,160,.16)');
  g.addColorStop(.5, 'rgba(255,255,255,.02)');
  g.addColorStop(1, 'rgba(24,34,64,.16)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'multiply';
  const v = ctx.createRadialGradient(w * .5, h * .42, Math.min(w, h) * .28, w * .5, h * .5, Math.max(w, h) * .78);
  v.addColorStop(0, 'rgba(255,255,255,1)');
  v.addColorStop(1, 'rgba(168,160,150,1)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawSelection() {
  const L = state.sel && byId(state.sel);
  if (!L) return;
  const b = layerBox(L);
  if (!b) return;
  ctx.save();
  ctx.translate(b.cx, b.cy);
  ctx.rotate(b.rot || 0);
  ctx.strokeStyle = '#c9a24b';
  ctx.lineWidth = Math.max(2, state.w * 0.0035);
  ctx.setLineDash([state.w * 0.012, state.w * 0.008]);
  ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
  ctx.restore();
}

function layerBox(L) {
  if (!L) return null;
  if (L.type === 'image') {
    const rec = IMGS.get(L.imgId);
    if (!rec) return null;
    return { cx: L.x, cy: L.y, w: rec.w * L.scale, h: rec.h * L.scale, rot: L.rot || 0 };
  }
  if (L.type === 'text') {
    ctx.save();
    ctx.font = textFont(L);
    const maxW = Math.max(80, (L.maxW || .86) * state.w);
    const lines = wrapText(L.text, maxW);
    let mw = 0;
    lines.forEach(l => { mw = Math.max(mw, ctx.measureText(l).width); });
    ctx.restore();
    const lh = L.size * (L.lh || 1.32);
    return { cx: L.x, cy: L.y, w: Math.max(mw, L.size), h: Math.max(lines.length * lh, L.size), rot: L.rot || 0 };
  }
  return { cx: state.w / 2, cy: state.h / 2, w: state.w, h: state.h, rot: 0 };
}

function hitTest(px, py) {
  for (let i = state.layers.length - 1; i >= 0; i--) {
    const L = state.layers[i];
    if (L.visible === false || L.type === 'bg') continue;
    const b = layerBox(L);
    if (!b) continue;
    const dx = px - b.cx, dy = py - b.cy;
    const a = -(b.rot || 0);
    const lx = dx * Math.cos(a) - dy * Math.sin(a);
    const ly = dx * Math.sin(a) + dy * Math.cos(a);
    const pad = state.w * 0.012;
    if (Math.abs(lx) <= b.w / 2 + pad && Math.abs(ly) <= b.h / 2 + pad) return L.id;
  }
  return null;
}

/* ------------------------------------------------------------ background removal */
function solveLinear(A, b) {
  // A: n x n (array of arrays), b: n — gaussian elimination with partial pivot
  const n = b.length;
  const M = A.map((r, i) => r.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-9) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      if (!f) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / M[i][i]);
}

/* fit each colour channel as a smooth quadratic over the frame, using only the
   border ring. A studio sweep or a vignette is not one flat colour, so a single
   median fails on it; this models the gradient instead. */
function backgroundModel(d, w, h) {
  const rows = [];
  const B = [[], [], []];
  const step = Math.max(1, Math.floor((2 * w + 2 * h) / 2600));
  const add = (x, y) => {
    const nx = (x / w) * 2 - 1, ny = (y / h) * 2 - 1;
    rows.push([1, nx, ny, nx * nx, ny * ny, nx * ny]);
    const k = (y * w + x) * 4;
    B[0].push(d[k]); B[1].push(d[k + 1]); B[2].push(d[k + 2]);
  };
  for (let x = 0; x < w; x += step) { add(x, 0); add(x, 1); add(x, h - 2); add(x, h - 1); }
  for (let y = 0; y < h; y += step) { add(0, y); add(1, y); add(w - 2, y); add(w - 1, y); }

  const n = 6;
  const A = [];
  for (let i = 0; i < n; i++) {
    A.push(new Array(n).fill(0));
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (const r of rows) s += r[i] * r[j];
      A[i][j] = s;
    }
  }
  const coef = [0, 1, 2].map(ch => {
    const bv = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let k = 0; k < rows.length; k++) s += rows[k][i] * B[ch][k];
      bv[i] = s;
    }
    return solveLinear(A, bv);
  });
  if (coef.some(c => !c)) return null;
  return (x, y, ch) => {
    const nx = (x / w) * 2 - 1, ny = (y / h) * 2 - 1;
    const c = coef[ch];
    return c[0] + c[1] * nx + c[2] * ny + c[3] * nx * nx + c[4] * ny * ny + c[5] * nx * ny;
  };
}

async function removeBg(imgId, tol, feather) {
  const rec = IMGS.get(imgId);
  if (!rec) throw new Error('مفيش صورة');
  const MAX = 1000;
  const sc = Math.min(1, MAX / Math.max(rec.w, rec.h));
  const w = Math.max(1, Math.round(rec.w * sc));
  const h = Math.max(1, Math.round(rec.h * sc));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(rec.img, 0, 0, w, h);
  const id = x.getImageData(0, 0, w, h);
  const d = id.data;
  const N = w * h;

  const model = backgroundModel(d, w, h);
  const T = Math.max(6, tol);

  // distance from the background this pixel would have if nothing stood there
  const dist = new Float32Array(N);
  for (let y = 0; y < h; y++) {
    for (let xx = 0; xx < w; xx++) {
      const k = (y * w + xx) * 4, i = y * w + xx;
      let dr, dg, db;
      if (model) {
        dr = d[k] - model(xx, y, 0);
        dg = d[k + 1] - model(xx, y, 1);
        db = d[k + 2] - model(xx, y, 2);
      } else { dr = dg = db = 0; }
      dist[i] = Math.sqrt(dr * dr + dg * dg + db * db);
    }
  }

  // luminance gradient: a product silhouette is a hard edge, a cast shadow is
  // a soft one. Flood the background until it hits an edge, so the shadow goes
  // with the background and the product does not get eaten from the inside.
  const lum = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const k = i * 4;
    lum[i] = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2];
  }
  const grad = new Float32Array(N);
  for (let y = 1; y < h - 1; y++) {
    for (let xx = 1; xx < w - 1; xx++) {
      const i = y * w + xx;
      const gx = -lum[i - w - 1] - 2 * lum[i - 1] - lum[i + w - 1] + lum[i - w + 1] + 2 * lum[i + 1] + lum[i + w + 1];
      const gy = -lum[i - w - 1] - 2 * lum[i - w] - lum[i - w + 1] + lum[i + w - 1] + 2 * lum[i + w] + lum[i + w + 1];
      grad[i] = Math.sqrt(gx * gx + gy * gy) / 4;
    }
  }

  const G = Math.max(14, 20 + tol * 0.25);
  const passable = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    passable[i] = (dist[i] < T * 2.4 && grad[i] < G) ? 1 : 0;
  }

  // flood from the border, so only background that is actually connected to the
  // outside counts, and stop at edges
  const mask = new Uint8Array(N);
  const q = new Int32Array(N);
  let qh = 0, qt = 0;
  const push = i => { if (!mask[i] && passable[i]) { mask[i] = 1; q[qt++] = i; } };
  for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i); }
  for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
  while (qh < qt) {
    const i = q[qh++];
    const px = i % w, py = (i / w) | 0;
    if (px > 0) push(i - 1);
    if (px < w - 1) push(i + 1);
    if (py > 0) push(i - w);
    if (py < h - 1) push(i + w);
  }

  // alpha, then erode one pixel and feather so no background fringe survives
  const alpha = new Float32Array(N);
  for (let i = 0; i < N; i++) alpha[i] = mask[i] ? 0 : 1;
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const k = j * w + i;
      if (!alpha[k]) continue;
      if (!alpha[k - 1] || !alpha[k + 1] || !alpha[k - w] || !alpha[k + w]) alpha[k] = 0.45;
    }
  }
  const fr = Math.max(0, feather == null ? 2 : feather);
  if (fr > 0) boxBlur(alpha, w, h, fr, 2);

  for (let i = 0; i < N; i++) d[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, alpha[i])) * 255);
  x.putImageData(id, 0, 0);

  const newId = nid('img');
  let dataUrl = '';
  try { dataUrl = c.toDataURL('image/png'); } catch (e) {}
  IMGS.set(newId, { img: c, w, h, alpha: true, dataUrl, name: (rec.name || 'صورة') + ' (مفصولة)' });
  return newId;
}

/* ------------------------------------------------------------------- AI */
const POLLI = 'https://image.pollinations.ai/prompt/';
let lastGenAt = 0;

async function generateBackdrop(prompt, onStep) {
  const wait = 45000 - (Date.now() - lastGenAt);
  if (wait > 0) throw new Error('الباقة المجانية بتسمح بصورة كل ٤٥ ثانية. استنى ' + Math.ceil(wait / 1000) + ' ثانية.');
  const url = POLLI + encodeURIComponent(prompt) +
    '?width=' + state.w + '&height=' + state.h + '&nologo=true&seed=' + Math.floor(Math.random() * 1e6);
  if (onStep) onStep('بيتولّد… الصورة ممكن تاخد ٢٠ ثانية');
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) {
    let msg = 'التوليد فشل (' + res.status + ')';
    try { const j = await res.json(); if (j && j.error && j.error.message) msg = j.error.message; } catch (e) {}
    throw new Error(msg);
  }
  const blob = await res.blob();
  lastGenAt = Date.now();
  const im = await loadImageFromBlob(blob);
  return registerImage(im, 'خلفية AI');
}

async function suggestHeadlines(topic, key) {
  const body = {
    model: 'openai/gpt-oss-120b',
    temperature: 0.8,
    max_tokens: 400,
    messages: [
      { role: 'system', content: 'انت كاتب إعلانات مصري. بتكتب عناوين قصيرة بالعامية المصرية لمنشورات سوشيال ميديا. بترد بـ JSON بس: {"lines":["...","...","..."]}' },
      { role: 'user', content: 'اكتب ٣ عناوين قصيرة (٥ كلمات أو أقل) لمنشور عن: ' + topic }
    ]
  };
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
    body: JSON.stringify(body)
  });
  if (!r.ok) {
    const t = await r.text();
    throw new Error(r.status === 401 ? 'المفتاح غلط أو مش شغال' : 'Groq رجّع ' + r.status + ': ' + t.slice(0, 120));
  }
  const j = await r.json();
  const txt = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
  const m = txt.match(/\{[\s\S]*\}/);
  if (m) {
    try { const o = JSON.parse(m[0]); if (o && o.lines) return o.lines.slice(0, 4); } catch (e) {}
  }
  return txt.split('\n').map(s => s.replace(/^[\s\-*\d.]+/, '').trim()).filter(Boolean).slice(0, 4);
}

/* -------------------------------------------------------------- export */
function exportBlob(transparent) {
  render(false);
  const keep = state.layers.map(L => L.visible);
  if (transparent) state.layers.forEach(L => { if (L.type === 'bg') L.visible = false; });
  render(false);
  return new Promise(res => {
    cvs.toBlob(b => {
      state.layers.forEach((L, i) => { L.visible = keep[i]; });
      render(true);
      res(b);
    }, 'image/png');
  });
}

/* ---------------------------------------------------------- persistence */
const STORE = 'taly_studio_v1';

function snapshot() {
  return JSON.stringify({
    sizeId: state.sizeId, w: state.w, h: state.h, grade: state.grade,
    layers: state.layers, sel: state.sel
  });
}

function saveProject() {
  try {
    const imgs = [];
    IMGS.forEach((rec, id) => { if (rec.dataUrl) imgs.push([id, rec.dataUrl, rec.name]); });
    localStorage.setItem(STORE, JSON.stringify({
      snap: snapshot(),
      imgs,
      uid: UID
    }));
  } catch (e) { /* quota — keep going, the design still works this session */ }
}

function loadProject() {
  let raw = null;
  try { raw = localStorage.getItem(STORE); } catch (e) {}
  if (!raw) return false;
  try {
    const o = JSON.parse(raw);
    (o.imgs || []).forEach(([id, url, name]) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = im.width; c.height = im.height;
        c.getContext('2d').drawImage(im, 0, 0);
        let alpha = false;
        try {
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          for (let i = 3; i < d.length; i += 4 * 97) { if (d[i] < 248) { alpha = true; break; } }
        } catch (e) { alpha = true; }
        IMGS.set(id, { img: c, w: c.width, h: c.height, alpha, dataUrl: url, name });
        render(true);
      };
      im.src = url;
    });
    const s = JSON.parse(o.snap);
    state.sizeId = s.sizeId; state.w = s.w; state.h = s.h;
    state.grade = s.grade !== false;
    state.layers = s.layers || [];
    state.sel = s.sel || null;
    UID = o.uid || UID;
    return true;
  } catch (e) { return false; }
}

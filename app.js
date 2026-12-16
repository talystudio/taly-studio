'use strict';
/* ==========================================================================
   استوديو — المحرك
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
  { id: 'Amiri',   label: 'أميري',   weights: [700] },
  { id: 'Inter',   label: 'Inter',   weights: [400, 600, 700, 800] },
  { id: 'Manrope', label: 'Manrope', weights: [400, 600, 700, 800] }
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
    opacity: 1, visible: true, light: false, cover: true,
    frame: { on: false, radius: 0.035 },
    shadow: { on: true, op: 0.42, dy: 0.02 }
  }, opts || {});
}
function makeTextLayer(text) {
  const lang = detectLang(text || '');
  return {
    id: nid('tx'), type: 'text', text: text || (lang === 'en' ? 'Your headline' : 'اكتب العنوان هنا'),
    x: state.w / 2, y: state.h * 0.16, size: Math.round(state.h * 0.072),
    font: lang === 'en' ? 'Inter' : 'Cairo', weight: 900, color: '#ffffff',
    align: lang === 'en' ? 'left' : 'center',
    maxW: 0.86, lh: 1.32, rot: 0, opacity: 1, visible: true,
    stroke: 0, strokeColor: '#000000', shadow: true, grad: false, grad2: '#c9a24b', box: false,
    dir: detectLang(text) === 'en' ? 'ltr' : 'rtl'
  };
}
const byId = id => state.layers.find(l => l.id === id);

/* lay a photo out as a finished post instead of a raw layer: a deliberate
   margin, the photo as a framed panel, a headline above and a subline below,
   all inside the grid of the artboard. */
function applyPostTemplate(imgId, headline, sub) {
  const W = state.w, H = state.h;
  state.layers = state.layers.filter(l => l.type !== 'bg');
  const bg = makeBg('beige');
  state.layers.unshift(bg);

  const rec = IMGS.get(imgId);
  const marginX = 0.075, marginTop = 0.175, marginBottom = 0.125;
  const panelW = W * (1 - marginX * 2);
  const panelH = H * (1 - marginTop - marginBottom);
  // panel keeps the photo's own aspect, inside the box
  let pw = panelW, ph = pw * (rec.h / rec.w);
  if (ph > panelH) { ph = panelH; pw = ph * (rec.w / rec.h); }

  const L = makeImageLayer(imgId);
  L.frame = { on: true, radius: 0.032 };
  L.shadow = { on: false, op: 0, dy: 0 };
  L.scale = pw / rec.w;
  L.x = W / 2;
  L.y = marginTop * H + ph / 2;
  state.layers.push(L);

  const head = makeTextLayer(headline || (state.lang === 'en' ? 'Your headline' : 'عنوان التصميم'));
  head.y = H * 0.098;
  head.size = Math.round(H * 0.056);
  head.rule = true;
  head.color = '#1c1a17';
  head.shadow = false;
  head.maxW = 0.82;
  state.layers.push(head);

  const line = makeTextLayer(sub || (state.lang === 'en' ? 'A short line underneath' : 'سطر صغير تحت'));
  line.y = H * (1 - marginBottom / 2.1);
  line.size = Math.round(H * 0.028);
  line.weight = 700;
  line.color = '#8a6f3d';
  line.shadow = false;
  line.maxW = 0.8;
  state.layers.push(line);

  state.sel = L.id;
  return L;
}

/* which language is this piece of text in? Arabic script wins, otherwise Latin. */
function detectLang(text) {
  const t = String(text || '');
  if (/[\u0600-\u06FF]/.test(t)) return 'ar';
  if (/[A-Za-z]/.test(t)) return 'en';
  return state.lang || 'ar';
}

function latinFontFor(L) {
  return L.font === 'Cairo' || L.font === 'Tajawal' || L.font === 'Almarai' || L.font === 'Amiri' ? 'Inter' : L.font;
}

/* ---------------------------------------------------------- composition */
/* the prompt builds the composition, not just the backdrop: palette, layout,
   hierarchy and type scale all come out of what was asked for. */
const PALETTES = {
  cream: { bg: 'beige',  ink: '#1b1710', accent: '#8a6f3d', sub: '#6b5636' },
  noir:  { bg: 'black',  ink: '#f6f2e9', accent: '#c9a24b', sub: '#d8c79a' },
  sand:  { bg: 'studio', ink: '#241f19', accent: '#9a7b4f', sub: '#7a6242' },
  slate: { bg: 'marble', ink: '#171a1d', accent: '#4a5a63', sub: '#5c6b73' },
  wood:  { bg: 'wood',   ink: '#fdf7ee', accent: '#e8c98a', sub: '#f0dfbe' }
};

function headlineFromPrompt(prompt, lang) {
  const quoted = String(prompt).match(/["“]([^"”]{3,60})["”]/);
  if (quoted) return quoted[1];
  const stopEn = /\b(a|an|the|for|with|of|and|to|in|on|poster|design|image|photo|background|style|look)\b/gi;
  const stopAr = /(بوستر|تصميم|صورة|خلفية|عن|مع|في|من|ستايل|شكل)/g;
  const words = String(prompt).replace(lang === 'en' ? stopEn : stopAr, ' ')
    .split(/[،,\s]+/).filter(w => w.length > 1).slice(0, 4);
  let h = words.join(' ').trim();
  if (!h) return lang === 'en' ? 'YOUR HEADLINE' : 'عنوانك هنا';
  return lang === 'en' ? h.toUpperCase() : h;
}

function composeFromPrompt(prompt, imgIds) {
  const lang = detectLang(prompt);
  state.lang = lang;
  const p = String(prompt).toLowerCase();
  const has = ws => ws.some(w => p.includes(w));

  let pal = 'cream';
  if (has(['luxury', 'gold', 'elegant', 'فخم', 'ذهبي', 'راقي', 'ليل', 'dark', 'black', 'أسود'])) pal = 'noir';
  else if (has(['warm', 'wood', 'دافئ', 'خشب', 'ترابي', 'بني'])) pal = 'wood';
  else if (has(['marble', 'minimal', 'clean', 'رخام', 'نظيف', 'بسيط', 'هادئ'])) pal = 'slate';
  else if (has(['sale', 'offer', 'discount', 'عرض', 'خصم', 'تخفيض'])) pal = 'sand';
  const P = PALETTES[pal];

  // format from the prompt
  if (has(['story', 'ستوري', 'ريلز', 'reel', 'tiktok'])) { state.sizeId = 'story'; state.w = 1080; state.h = 1920; }
  else if (has(['square', 'مربع', 'انستجرام'])) { state.sizeId = 'square'; state.w = 1080; state.h = 1080; }
  else { state.sizeId = 'post'; state.w = 1080; state.h = 1350; }
  if (typeof syncSizeChips === 'function') syncSizeChips();

  const W = state.w, H = state.h;
  const head = headlineFromPrompt(prompt, lang);
  const poster = !imgIds || !imgIds.length;

  state.layers = [];
  state.layers.push(makeBg(P.bg));

  if (!poster) {
    if (imgIds.length > 1) return applyGridTemplate(imgIds, head, lang === 'en' ? 'A short line underneath' : 'سطر صغير تحت');
    const L = applyPostTemplate(imgIds[0], head, lang === 'en' ? 'A short line underneath' : 'سطر صغير تحت');
    const bg = state.layers.find(l => l.type === 'bg'); if (bg) bg.preset = P.bg;
    state.layers.filter(l => l.type === 'text').forEach((t, i) => {
      t.color = i === 0 ? P.ink : P.sub;
    });
    return L;
  }

  // type-led poster: the words carry the design
  const h1 = makeTextLayer(head);
  h1.y = H * 0.46;
  h1.size = Math.round(H * (lang === 'en' ? 0.105 : 0.098));
  h1.weight = 900;
  h1.color = P.ink;
  h1.shadow = false;
  h1.maxW = 0.8;
  h1.rule = true;
  h1.ruleColor = P.accent;
  state.layers.push(h1);

  const sub = makeTextLayer(lang === 'en' ? 'A short line underneath' : 'سطر صغير تحت');
  sub.y = H * 0.62;
  sub.size = Math.round(H * 0.028);
  sub.weight = 600;
  sub.color = P.sub;
  sub.shadow = false;
  sub.maxW = 0.66;
  state.layers.push(sub);

  const mark = makeTextLayer(lang === 'en' ? 'STUDIO' : 'استوديو');
  mark.y = H * 0.925;
  mark.size = Math.round(H * 0.018);
  mark.weight = 700;
  mark.color = P.accent;
  mark.shadow = false;
  mark.maxW = 0.5;
  state.layers.push(mark);

  state.sel = null;
  return h1;
}

/* several references, one design: the photos share the frame instead of one
   being the hero and the rest ignored. */
function applyGridTemplate(imgIds, headline, sub) {
  const W = state.w, H = state.h;
  const ids = (imgIds || []).slice(0, 4);
  state.layers = [];
  state.layers.push(makeBg('studio'));

  const mx = 0.072, gap = 0.026;
  const top = 0.185, bottom = 0.13;
  const areaW = W * (1 - mx * 2), areaH = H * (1 - top - bottom);
  const cells = [];
  const n = ids.length;

  if (n === 2) {
    const cw = (areaW - W * gap) / 2;
    cells.push({ x: W * mx + cw / 2, y: H * top + areaH / 2, w: cw, h: areaH });
    cells.push({ x: W * mx + cw + W * gap + cw / 2, y: H * top + areaH / 2, w: cw, h: areaH });
  } else if (n === 3) {
    const cw = (areaW - W * gap) / 2, ch = (areaH - H * gap) / 2;
    cells.push({ x: W * mx + cw / 2, y: H * top + areaH / 2, w: cw, h: areaH });
    cells.push({ x: W * mx + cw + W * gap + cw / 2, y: H * top + ch / 2, w: cw, h: ch });
    cells.push({ x: W * mx + cw + W * gap + cw / 2, y: H * top + ch + H * gap + ch / 2, w: cw, h: ch });
  } else {
    const cw = (areaW - W * gap) / 2, ch = (areaH - H * gap) / 2;
    for (let i = 0; i < 4; i++) {
      cells.push({
        x: W * mx + (i % 2) * (cw + W * gap) + cw / 2,
        y: H * top + Math.floor(i / 2) * (ch + H * gap) + ch / 2,
        w: cw, h: ch
      });
    }
  }

  ids.forEach((id, i) => {
    const c = cells[i];
    if (!c) return;
    const L = makeImageLayer(id);
    L.frame = { on: true, radius: 0.026 };
    L.shadow = { on: false, op: 0, dy: 0 };
    L.panel = { w: c.w, h: c.h };
    L.x = c.x; L.y = c.y;
    state.layers.push(L);
  });

  const head = makeTextLayer(headline || (state.lang === 'en' ? 'Your headline' : 'عنوان التصميم'));
  head.y = H * 0.1;
  head.size = Math.round(H * 0.05);
  head.color = '#1c1a17';
  head.shadow = false;
  head.rule = true;
  head.maxW = 0.84;
  state.layers.push(head);

  const line = makeTextLayer(sub || (state.lang === 'en' ? 'A short line underneath' : 'سطر صغير تحت'));
  line.y = H * (1 - bottom / 2.1);
  line.size = Math.round(H * 0.026);
  line.weight = 700;
  line.color = '#8a6f3d';
  line.shadow = false;
  line.maxW = 0.8;
  state.layers.push(line);

  state.sel = null;
  return state.layers.filter(l => l.type === 'image')[0];
}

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

/* what is actually behind this text? sample the canvas and, if the contrast is
   too low to read, put a scrim under the block so the type always holds. */
function sampleLuma(cx, cy, w, h) {
  try {
    const x0 = Math.max(0, Math.floor(cx - w / 2));
    const y0 = Math.max(0, Math.floor(cy - h / 2));
    const ww = Math.min(state.w - x0, Math.floor(w));
    const hh = Math.min(state.h - y0, Math.floor(h));
    if (ww <= 0 || hh <= 0) return null;
    const d = ctx.getImageData(x0, y0, ww, hh).data;
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4 * 11) {
      sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      n++;
    }
    return n ? sum / n : null;
  } catch (e) { return null; }
}

function luminanceOf(css) {
  const m = String(css || '#fff').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return 0.5;
  const v = parseInt(m[1], 16);
  const r = ((v >> 16) & 255) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
  const f = c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function drawText(L) {
  ctx.save();
  ctx.direction = (L.dir || 'rtl') === 'ltr' ? 'ltr' : 'rtl';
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

  // contrast guard: read what is behind the block, then fix it if it cannot be read
  const bgL = sampleLuma(L.x, L.y, maxW, totalH + size * 0.5);
  const fgL = luminanceOf(L.color);
  let scrim = null;
  if (bgL != null) {
    const ratio = (Math.max(bgL, fgL) + 0.05) / (Math.min(bgL, fgL) + 0.05);
    if (ratio < 3.2) scrim = bgL > 0.5 ? 'rgba(12,10,8,.52)' : 'rgba(255,252,246,.62)';
  }
  if (scrim) {
    ctx.save();
    ctx.fillStyle = scrim;
    const padX = size * 0.42, padY = size * 0.30;
    roundRect(ctx, -maxW / 2 - padX, -totalH / 2 - padY, maxW + padX * 2, totalH + padY * 2, size * 0.22);
    ctx.fill();
    ctx.restore();
  }

  let fill = L.color;
  if (L.grad) {
    const g = ctx.createLinearGradient(0, -totalH / 2, 0, totalH / 2);
    g.addColorStop(0, L.color);
    g.addColorStop(1, L.grad2 || '#c9a24b');
    fill = g;
  }

  if (L.rule) {
    const rw = Math.min(maxW * 0.34, size * 5);
    ctx.save();
    ctx.fillStyle = L.ruleColor || '#c9a24b';
    ctx.fillRect(-rw / 2, totalH / 2 + size * 0.34, rw, Math.max(2, size * 0.055));
    ctx.restore();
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
  const w = L.panel ? L.panel.w : rec.w * L.scale;
  const h = L.panel ? L.panel.h : rec.h * L.scale;
  ctx.save();
  ctx.globalAlpha = L.opacity == null ? 1 : L.opacity;
  ctx.translate(L.x, L.y);
  ctx.rotate(L.rot || 0);

  if (L.frame && L.frame.on) {
    const r = (L.frame.radius || 0.035) * state.w;
    // soft cast shadow under the panel — never a hard rectangle
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.30)';
    ctx.shadowBlur = state.w * 0.038;
    ctx.shadowOffsetY = state.w * 0.012;
    ctx.fillStyle = 'rgba(0,0,0,1)';
    roundRect(ctx, -w / 2, -h / 2, w, h, r);
    ctx.fill();
    ctx.restore();
    // photo, cover-fitted inside the rounded frame
    ctx.save();
    roundRect(ctx, -w / 2, -h / 2, w, h, r);
    ctx.clip();
    const sc = Math.max(w / rec.w, h / rec.h);
    const dw = rec.w * sc, dh = rec.h * sc;
    // keep the subject in the frame, not the geometric centre of the photo
    const fx = rec.focal ? rec.focal.x : 0.5;
    const fy = rec.focal ? rec.focal.y : 0.5;
    // the focal point lands on the panel centre; the frame stays covered
    let ox = -fx * dw;
    let oy = -fy * dh;
    ox = Math.min(-w / 2, Math.max(w / 2 - dw, ox));
    oy = Math.min(-h / 2, Math.max(h / 2 - dh, oy));
    ctx.drawImage(rec.img, ox, oy, dw, dh);
    ctx.restore();
    ctx.restore();
    return;
  }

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
/* the segmentation model leaves faint speckle where the photo had a soft
   shadow. Snap the alpha, then keep only the solid regions: anything that is
   not part of the product itself is dropped instead of hanging around as dust. */
function cleanAlpha(canvas) {
  const w = canvas.width, h = canvas.height, N = w * h;
  const x = canvas.getContext('2d', { willReadFrequently: true });
  const id = x.getImageData(0, 0, w, h);
  const d = id.data;
  const on = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const a = d[i * 4 + 3];
    on[i] = a > 110 ? 1 : 0;
  }
  // keep the components that are worth keeping
  const seen = new Uint8Array(N);
  const q = new Int32Array(N);
  const comps = [];
  for (let i = 0; i < N; i++) {
    if (!on[i] || seen[i]) continue;
    let qh = 0, qt = 0, count = 0;
    q[qt++] = i; seen[i] = 1;
    while (qh < qt) {
      const k = q[qh++]; count++;
      const px = k % w, py = (k / w) | 0;
      if (px > 0 && on[k - 1] && !seen[k - 1]) { seen[k - 1] = 1; q[qt++] = k - 1; }
      if (px < w - 1 && on[k + 1] && !seen[k + 1]) { seen[k + 1] = 1; q[qt++] = k + 1; }
      if (py > 0 && on[k - w] && !seen[k - w]) { seen[k - w] = 1; q[qt++] = k - w; }
      if (py < h - 1 && on[k + w] && !seen[k + w]) { seen[k + w] = 1; q[qt++] = k + w; }
    }
    comps.push({ seed: i, count });
  }
  comps.sort((a, b) => b.count - a.count);
  const keep = new Uint8Array(N);
  const minSize = comps.length ? Math.max(comps[0].count * 0.04, 400) : 0;
  for (const c of comps) {
    if (c.count < minSize) continue;
    let qh = 0, qt = 0;
    q[qt++] = c.seed; keep[c.seed] = 1;
    while (qh < qt) {
      const k = q[qh++];
      const px = k % w, py = (k / w) | 0;
      const nb = [px > 0 ? k - 1 : -1, px < w - 1 ? k + 1 : -1, py > 0 ? k - w : -1, py < h - 1 ? k + w : -1];
      for (const n of nb) {
        if (n < 0 || keep[n] || !on[n]) continue;
        keep[n] = 1; q[qt++] = n;
      }
    }
  }
  // shrink by two pixels: the outermost ring of a model mask is the part that
  // carries the old background, and that ring is what reads as a halo
  for (let pass = 0; pass < 2; pass++) {
    const edge = [];
    for (let k = 0; k < N; k++) {
      if (!keep[k]) continue;
      const px = k % w, py = (k / w) | 0;
      if ((px > 0 && !keep[k - 1]) || (px < w - 1 && !keep[k + 1]) ||
          (py > 0 && !keep[k - w]) || (py < h - 1 && !keep[k + w])) edge.push(k);
    }
    edge.forEach(k => { keep[k] = 0; });
  }
  for (let i = 0; i < N; i++) {
    if (!keep[i]) { d[i * 4 + 3] = 0; continue; }
    const a = d[i * 4 + 3];
    d[i * 4 + 3] = a > 200 ? 255 : Math.max(0, Math.round((a - 60) * (255 / 140)));
  }
  x.putImageData(id, 0, 0);
  return canvas;
}

/* where is the subject? run the segmentation model on a small copy and take the
   centre of mass of the mask, so a cover-crop can be built around the person
   instead of the middle of the frame. */
async function findSubjectFocal(imgId) {
  const rec = IMGS.get(imgId);
  if (!rec) return null;
  const mod = await loadML();
  const S = 384;
  const sc = Math.min(1, S / Math.max(rec.w, rec.h));
  const c = document.createElement('canvas');
  c.width = Math.max(8, Math.round(rec.w * sc));
  c.height = Math.max(8, Math.round(rec.h * sc));
  c.getContext('2d').drawImage(rec.img, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const out = await mod.removeBackground(blob, { model: 'isnet_fp16' });
  const im = await loadImageFromBlob(out);
  const cc = document.createElement('canvas');
  cc.width = c.width; cc.height = c.height;
  const x = cc.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0, cc.width, cc.height);
  const d = x.getImageData(0, 0, cc.width, cc.height).data;
  let sx = 0, sy = 0, sw = 0;
  for (let yy = 0; yy < cc.height; yy++) {
    for (let xx = 0; xx < cc.width; xx++) {
      const a = d[(yy * cc.width + xx) * 4 + 3];
      if (a > 120) { sx += xx * a; sy += yy * a; sw += a; }
    }
  }
  if (!sw) return null;
  const focal = { x: (sx / sw) / cc.width, y: (sy / sw) / cc.height };
  rec.focal = focal;
  return focal;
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
  // the free image service stamps its mark in the bottom corner; trim that band
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = Math.round(im.height * 0.9);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height, 0, 0, c.width, c.height);
  const cropped = new Image();
  await new Promise(r => { cropped.onload = r; cropped.src = c.toDataURL('image/jpeg', 0.94); });
  return registerImage(cropped, 'AI backdrop');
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

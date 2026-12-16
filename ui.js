'use strict';
/* ==========================================================================
   استوديو — الواجهة
   ========================================================================== */

const $ = s => document.querySelector(s);
const el = (t, c, html) => { const e = document.createElement(t); if (c) e.className = c; if (html != null) e.innerHTML = html; return e; };

const ctxBar = $('#ctx');
const sheet = $('#sheet');
const sheetBody = $('#sheetBody');
const sheetTitle = $('#sheetTitle');
const scrim = $('#scrim');
const toastEl = $('#toast');

let undoStack = [];
let toastTimer = null;

/* ------------------------------------------------------------- helpers */
function toast(msg, ms) {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), ms || 2600);
}

function busy(on, txt) {
  $('#busy').classList.toggle('on', !!on);
  if (txt) $('#busyTxt').textContent = txt;
}

function pushUndo() {
  undoStack.push(snapshot());
  if (undoStack.length > 40) undoStack.shift();
}

function undo() {
  if (!undoStack.length) { toast('مفيش حاجة أتراجع عنها'); return; }
  const s = JSON.parse(undoStack.pop());
  state.layers = s.layers;
  state.sel = s.sel;
  state.sizeId = s.sizeId; state.w = s.w; state.h = s.h; state.grade = s.grade;
  syncSizeChips();
  render(true); saveProject(); refreshCtx();
}

function commit() {
  render(true);
  saveProject();
  refreshCtx();
  $('#empty').classList.toggle('hide', state.layers.length > 0);
}

function openSheet(title, build) {
  sheetTitle.textContent = title;
  sheetBody.innerHTML = '';
  build(sheetBody);
  sheet.classList.add('on');
  scrim.classList.add('on');
}
function closeSheet() {
  sheet.classList.remove('on');
  scrim.classList.remove('on');
}
$('#sheetX').onclick = closeSheet;
scrim.onclick = closeSheet;

function chip(label, on, fn) {
  const b = el('button', 'btn' + (on ? ' gold' : ''), label);
  b.onclick = fn;
  return b;
}
function range(label, min, max, step, val, fn) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'lbl', label));
  const i = document.createElement('input');
  i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = val;
  i.oninput = () => fn(parseFloat(i.value));
  row.appendChild(i);
  return row;
}
function toggleRow(label, on, fn) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'lbl', label));
  const b = chip(on ? 'شغال' : 'مقفول', on, () => {
    const now = !b.classList.contains('gold');
    b.classList.toggle('gold', now);
    b.textContent = now ? 'شغال' : 'مقفول';
    fn(now);
  });
  row.appendChild(b);
  return row;
}

/* ------------------------------------------------------------- layout */
function fitCanvas() {
  const wrap = $('#stageWrap');
  if (!wrap) return;
  const bw = wrap.clientWidth - 20;
  const bh = wrap.clientHeight - 20;
  if (bw <= 0 || bh <= 0) return;
  const s = Math.min(bw / state.w, bh / state.h);
  cvs.style.width = Math.round(state.w * s) + 'px';
  cvs.style.height = Math.round(state.h * s) + 'px';
}

/* ------------------------------------------------------------- sizes */
function syncSizeChips() {
  [...$('#sizes').children].forEach(b => b.classList.toggle('on', b.dataset.size === state.sizeId));
}
function buildSizes() {
  const box = $('#sizes');
  box.innerHTML = '';
  SIZES.forEach(s => {
    const b = el('button', 'chip', s.label);
    b.dataset.size = s.id;
    b.onclick = () => {
      pushUndo();
      state.sizeId = s.id; state.w = s.w; state.h = s.h;
      // keep layers proportional-ish: clamp positions into the new artboard
      state.layers.forEach(L => {
        if (L.type === 'image' || L.type === 'text') {
          L.x = Math.min(Math.max(L.x, 0), s.w);
          L.y = Math.min(Math.max(L.y, 0), s.h);
        }
      });
      syncSizeChips();
      commit();
    };
    box.appendChild(b);
  });
  syncSizeChips();
}

/* --------------------------------------------------------- context bar */
function refreshCtx() {
  ctxBar.innerHTML = '';
  const L = state.sel && byId(state.sel);
  if (!L) { ctxBar.classList.remove('on'); return; }
  ctxBar.classList.add('on');

  if (L.type === 'image') {
    ctxBar.appendChild(chip('اقصص المنتج', false, () => cutoutSheet(L)));
    ctxBar.appendChild(chip('ظل', false, () => shadowSheet(L)));
    ctxBar.appendChild(chip('حجم ودوران', false, () => transformSheet(L)));
    ctxBar.appendChild(chip('ضوء', L.light, () => { L.light = !L.light; commit(); }));
    ctxBar.appendChild(chip('حذف', false, () => deleteLayer(L)));
  } else if (L.type === 'text') {
    ctxBar.appendChild(chip('تعديل النص', false, () => textSheet(L)));
    ctxBar.appendChild(chip('لون', false, () => textSheet(L, 'color')));
    ctxBar.appendChild(chip('حذف', false, () => deleteLayer(L)));
  } else if (L.type === 'bg') {
    ctxBar.appendChild(chip('تغيير المشهد', false, () => sceneSheet()));
  }
}

function deleteLayer(L) {
  pushUndo();
  state.layers = state.layers.filter(x => x.id !== L.id);
  state.sel = null;
  commit();
}

/* ------------------------------------------------------------ gestures */
const pointers = new Map();
let drag = null;

function canvasPoint(e) {
  const r = cvs.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (cvs.width / r.width),
    y: (e.clientY - r.top) * (cvs.height / r.height)
  };
}

cvs.addEventListener('pointerdown', e => {
  cvs.setPointerCapture(e.pointerId);
  const p = canvasPoint(e);
  pointers.set(e.pointerId, p);
  if (pointers.size === 1) {
    const hit = hitTest(p.x, p.y);
    if (hit) {
      state.sel = hit;
      const L = byId(hit);
      drag = { id: hit, x0: p.x, y0: p.y, lx: L.x, ly: L.y, moved: false };
      pushUndo();
    } else {
      state.sel = null;
      drag = null;
    }
    refreshCtx();
    render(true);
  } else if (pointers.size === 2 && state.sel) {
    const [a, b] = [...pointers.values()];
    const L = byId(state.sel);
    drag = {
      id: state.sel, pinch: true,
      d0: Math.hypot(a.x - b.x, a.y - b.y),
      a0: Math.atan2(b.y - a.y, b.x - a.x),
      s0: L.scale || 1, r0: L.rot || 0
    };
  }
});

cvs.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) return;
  const p = canvasPoint(e);
  pointers.set(e.pointerId, p);
  const L = drag && byId(drag.id);
  if (!L) return;

  if (pointers.size >= 2 && drag.pinch) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const k = d / (drag.d0 || 1);
    if (L.type === 'image') L.scale = Math.max(0.02, drag.s0 * k);
    else L.size = Math.max(8, drag.s0 * k);
    L.rot = drag.r0 + (ang - drag.a0);
    render(true);
  } else if (!drag.pinch) {
    const dx = p.x - drag.x0, dy = p.y - drag.y0;
    if (Math.abs(dx) + Math.abs(dy) > 1) drag.moved = true;
    L.x = drag.lx + dx; L.y = drag.ly + dy;
    render(true);
  }
});

function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size === 0) {
    if (drag && drag.moved) saveProject();
    drag = null;
  }
}
cvs.addEventListener('pointerup', endPointer);
cvs.addEventListener('pointercancel', endPointer);

/* ------------------------------------------------------------- add image */
let addingPhoto = false;
$('#fileInput').addEventListener('change', async e => {
  const files = [...(e.target.files || [])];
  e.target.value = '';
  if (!files.length || addingPhoto) return;
  addingPhoto = true;
  if (files.length > 1) {
    try {
      busy(true, 'بيجهّز الصور…');
      const ids = [];
      for (const f of files) {
        const im = await loadImageFromBlob(f);
        ids.push(registerImage(im, f.name));
      }
      pushUndo();
      applyGridTemplate(ids);
      commit();
      toast('التصميم اتعمل من ' + ids.length + ' صور. عدّل الكلام من «نص».');
      progShow('بندوّر على الموضوع في الصور…');
      Promise.all(ids.map(id => findSubjectFocal(id).catch(() => null)))
        .then(() => { progHide(); render(true); saveProject(); });
    } catch (err) {
      toast(err.message || 'الصور مش بتتفتح');
    } finally {
      busy(false);
      addingPhoto = false;
    }
    return;
  }
  const f = files[0];
  busy(true, 'بيتفتح…');
  try {
    const im = await loadImageFromBlob(f);
    const id = registerImage(im, f.name);
    pushUndo();
    let L;
    if (!state.layers.some(l => l.type === 'image')) {
      // first photo: lay it out as a finished post, not a raw layer
      L = applyPostTemplate(id);
    } else {
      L = makeImageLayer(id);
      L.frame = { on: true, radius: 0.032 };
      L.shadow = { on: false, op: 0, dy: 0 };
      state.layers.push(L);
    }
    state.sel = L.id;
    commit();
    toast('التصميم جاهز. عدّل الكلام من «نص»، أو «اقصص المنتج» لو الصورة على خلفية سادة.');
    // place the crop on the subject, not on the middle of the photo
    progShow('بندوّر على الموضوع في الصورة…');
    findSubjectFocal(id)
      .then(f => { progHide(); if (f) { render(true); saveProject(); } })
      .catch(() => progHide());
  } catch (err) {
    toast(err.message || 'الصورة مش بتتفتح');
  } finally {
    busy(false);
    addingPhoto = false;
  }
});

/* ------------------------------------------------------------ text sheet */
function textSheet(L, focus) {
  openSheet('النص', body => {
    const ta = document.createElement('textarea');
    ta.rows = 2; ta.value = L.text;
    ta.oninput = () => { L.text = ta.value; render(true); saveProject(); };
    body.appendChild(ta);

    const fr = el('div', 'fontrow');
    FONTS.forEach(f => {
      const b = el('button', 'fchip' + (L.font === f.id ? ' on' : ''), f.label);
      b.style.fontFamily = '"' + f.id + '"';
      b.onclick = () => {
        L.font = f.id;
        if (!f.weights.includes(L.weight)) L.weight = f.weights[f.weights.length - 1];
        document.fonts.load(L.weight + ' 40px "' + f.id + '"').then(() => { render(true); saveProject(); });
        [...fr.children].forEach(c => c.classList.toggle('on', c === b));
        render(true);
      };
      fr.appendChild(b);
    });
    body.appendChild(el('div', 'note', 'الخط'));
    body.appendChild(fr);

    const wr = el('div', 'row');
    const weights = (FONTS.find(f => f.id === L.font) || FONTS[0]).weights;
    weights.forEach(w => {
      const b = el('button', 'chip' + (L.weight === w ? ' on' : ''), w === 400 ? 'عادي' : w <= 600 ? 'وسط' : w <= 700 ? 'عريض' : 'تخين');
      b.style.fontWeight = w;
      b.onclick = () => { L.weight = w; [...wr.children].forEach(c => c.classList.remove('on')); b.classList.add('on'); render(true); saveProject(); };
      wr.appendChild(b);
    });
    body.appendChild(el('div', 'note', 'التخانة'));
    body.appendChild(wr);

    body.appendChild(range('الحجم', 20, 220, 1, L.size, v => { L.size = v; render(true); }));
    body.appendChild(range('عرض النص', 20, 100, 1, Math.round((L.maxW || .86) * 100), v => { L.maxW = v / 100; render(true); }));
    body.appendChild(range('تباعد السطور', 90, 200, 1, Math.round((L.lh || 1.32) * 100), v => { L.lh = v / 100; render(true); }));

    const al = el('div', 'row');
    [['يمين', 'right'], ['وسط', 'center'], ['شمال', 'left']].forEach(([lab, v]) => {
      const b = chip(lab, L.align === v, () => {
        L.align = v; [...al.children].forEach(c => c.classList.remove('gold')); b.classList.add('gold');
        render(true); saveProject();
      });
      al.appendChild(b);
    });
    body.appendChild(el('div', 'note', 'المحاذاة'));
    body.appendChild(al);

    const sw = el('div', 'swatches');
    ['#ffffff', '#111111', '#c9a24b', '#e8dcc2', '#b03a3a', '#2f5d50', '#1b2a4a', '#f2f2f2'].forEach(c => {
      const b = el('div', 'sw' + (L.color === c ? ' on' : ''));
      b.style.background = c;
      b.onclick = () => { L.color = c; [...sw.children].forEach(x => x.classList.toggle('on', x === b)); render(true); saveProject(); };
      sw.appendChild(b);
    });
    const pick = document.createElement('input');
    pick.type = 'color'; pick.value = L.color; pick.style.width = '34px'; pick.style.height = '34px';
    pick.style.border = 'none'; pick.style.background = 'none';
    pick.oninput = () => { L.color = pick.value; render(true); saveProject(); };
    sw.appendChild(pick);
    body.appendChild(el('div', 'note', 'اللون'));
    body.appendChild(sw);

    body.appendChild(toggleRow('تدرّج لوني', L.grad, v => { L.grad = v; render(true); saveProject(); }));
    body.appendChild(toggleRow('ظل للنص', L.shadow, v => { L.shadow = v; render(true); saveProject(); }));
    body.appendChild(toggleRow('خلفية خلف النص', L.box, v => { L.box = v; render(true); saveProject(); }));
    body.appendChild(range('تحديد', 0, 20, 0.5, L.stroke || 0, v => { L.stroke = v; render(true); }));

    const done = chip('تم', true, () => { saveProject(); closeSheet(); });
    const wrap = el('div', 'row');
    wrap.style.marginTop = '14px';
    wrap.appendChild(done);
    body.appendChild(wrap);

    setTimeout(() => { if (!focus) ta.focus(); }, 120);
  });
}

/* ----------------------------------------------------------- scene sheet */
function sceneSheet() {
  openSheet('المشهد', body => {
    const grid = el('div', 'grid');
    const bg = state.layers.find(l => l.type === 'bg');
    Object.entries(SCENES).forEach(([k, s]) => {
      const b = el('div', 'scene' + (bg && bg.preset === k && !bg.imgId ? ' on' : ''));
      const c = document.createElement('canvas');
      c.width = 120; c.height = 150;
      s.draw(c.getContext('2d'), 120, 150);
      b.appendChild(c);
      b.appendChild(el('span', null, s.label));
      b.onclick = () => {
        pushUndo();
        let layer = state.layers.find(l => l.type === 'bg');
        if (!layer) { layer = makeBg(k); state.layers.unshift(layer); }
        layer.preset = k; layer.imgId = null; layer.visible = true;
        commit(); closeSheet();
      };
      grid.appendChild(b);
    });
    body.appendChild(grid);
    const row = el('div', 'row');
    row.appendChild(chip('ولّد خلفية بالـAI', false, () => { closeSheet(); aiSheet('bg'); }));
    body.appendChild(row);
    body.appendChild(el('div', 'note', 'المشاهد دي بتترسم جوه المتصفح، من غير نت. المنتج بيتحط فوقها بظل وضوء مطابقين.'));
  });
}

/* ----------------------------------------------------------- image tools */
let ML_PROMISE = null;
function loadML(onStep) {
  if (!ML_PROMISE) {
    if (onStep) onStep('بنجهّز…', 2);
    ML_PROMISE = import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm');
    ML_PROMISE.catch(() => { ML_PROMISE = null; });
  }
  return ML_PROMISE;
}

function progShow(title) {
  $('#progTitle').textContent = title;
  $('#progBar').style.width = '0%';
  $('#progNote').textContent = 'أول مرة بس. الموديل بيتحمّل مرة واحدة وبيتحفظ على الموبايل، بعدها بيشتغل من غير نت.';
  $('#progRetry').style.display = 'none';
  $('#prog').classList.add('on');
}
function progSet(pct, note) {
  $('#progBar').style.width = Math.max(2, Math.min(100, pct)) + '%';
  if (note) $('#progNote').textContent = note;
}
function progFail(msg, retry) {
  $('#progTitle').textContent = msg;
  $('#progNote').textContent = 'التحميل أو المعالجة وقفت. لو النت ضعيف جرّب تاني — الموديل بيكمّل من حيث وقف.';
  const b = $('#progRetry');
  b.style.display = 'inline-flex';
  b.onclick = () => { $('#prog').classList.remove('on'); retry(); };
}
function progHide() { $('#prog').classList.remove('on'); }

async function runCutout(L) {
  progShow('بنجهّز الموديل…');
  try {
    const mod = await loadML();
    const rec = IMGS.get(L.imgId);
    if (!rec) throw new Error('مفيش صورة');
    const blob = await new Promise(r => rec.img.toBlob(r, 'image/png'));
    progSet(35, 'الموديل شغال على الصورة…');
    const out = await mod.removeBackground(blob, {
      model: 'isnet_fp16',
      progress: (key, cur, tot) => {
        if (!tot) return;
        const pct = Math.round((cur / tot) * 100);
        if (key && key.indexOf('fetch') === 0) progSet(5 + pct * 0.55, 'بيحمّل الموديل… ' + pct + '%');
        else progSet(5 + pct * 0.55);
      }
    });
    progSet(92, 'بينضّف الحواف…');
    let im = await loadImageFromBlob(out);
    {
      const cc = document.createElement('canvas');
      cc.width = im.width; cc.height = im.height;
      cc.getContext('2d').drawImage(im, 0, 0);
      cleanAlpha(cc);
      const im2 = new Image();
      await new Promise(r => { im2.onload = r; im2.src = cc.toDataURL('image/png'); });
      im = im2;
    }
    pushUndo();
    const id = registerImage(im, (rec.name || 'صورة') + ' (مفصولة)');
    L.imgId = id;
    L.frame = { on: false, radius: 0.032 };
    L.shadow.on = true;
    L.light = true;
    L.opacity = 1;
    SHADOW_CACHE.delete(id);
    LIT_CACHE.delete(id);
    commit();
    progHide();
    closeSheet();
    toast('اتفصلت. اختار «مشهد» تحطها في خلفية بضوء وظل.');
  } catch (e) {
    progFail('التفريغ مشي', () => runCutout(L));
  }
}

function cutoutSheet(L) {
  openSheet('اقصص المنتج', body => {
    body.appendChild(el('div', 'note', 'للصور اللي على خلفية سادة (منتج، برطمان، علبة). الصور اللايف ستايل سيبها إطار — القص بيشيل أي حاجة مش المنتج.'));
    const row = el('div', 'row');
    row.style.marginTop = '14px';
    row.appendChild(chip('نفّذ', true, () => { closeSheet(); runCutout(L); }));
    body.appendChild(row);
  });
}

function shadowSheet(L) {
  openSheet('الظل', body => {
    body.appendChild(el('div', 'note', 'ظلين: واحد قريب غامق عند نقطة اللمس، وواحد واسع ناعم حوالين المنتج. ده اللي بيخلي المنتج قاعد في المشهد بدل ما يبان لازق.'));
    body.appendChild(range('قوة الظل', 0, 100, 1, Math.round(L.shadow.op * 100), v => { L.shadow.op = v / 100; render(true); }));
    body.appendChild(range('بعده عن المنتج', -6, 14, 0.5, Math.round(L.shadow.dy * 100), v => { L.shadow.dy = v / 100; render(true); }));
    const row = el('div', 'row'); row.style.marginTop = '10px';
    row.appendChild(chip('تم', true, () => { saveProject(); closeSheet(); }));
    body.appendChild(row);
  });
}

function transformSheet(L) {
  openSheet('الحجم والدوران', body => {
    const isImg = L.type === 'image';
    body.appendChild(range('الحجم', isImg ? 5 : 10, isImg ? 300 : 300, 1,
      isImg ? Math.round(L.scale * 100) : Math.round(L.size),
      v => { if (isImg) L.scale = v / 100; else L.size = v; render(true); }));
    body.appendChild(range('الدوران', -180, 180, 1, Math.round((L.rot || 0) * 180 / Math.PI), v => { L.rot = v * Math.PI / 180; render(true); }));
    body.appendChild(range('الشفافية', 10, 100, 1, Math.round((L.opacity == null ? 1 : L.opacity) * 100), v => { L.opacity = v / 100; render(true); }));
    const row = el('div', 'row'); row.style.marginTop = '10px';
    row.appendChild(chip('في النص', false, () => { L.x = state.w / 2; L.y = state.h / 2; render(true); }));
    row.appendChild(chip('تم', true, () => { saveProject(); closeSheet(); }));
    body.appendChild(row);
  });
}

/* ----------------------------------------------------------- layer sheet */
function layersSheet() {
  openSheet('الطبقات', body => {
    const list = el('div');
    [...state.layers].reverse().forEach(L => {
      const row = el('div', 'layer' + (state.sel === L.id ? ' on' : ''));
      const nm = el('div', 'nm', layerName(L));
      nm.onclick = () => { state.sel = L.id; render(true); closeSheet(); refreshCtx(); };
      row.appendChild(nm);

      const eye = el('button', 'mini' + (L.visible !== false ? ' on' : ''), L.visible === false ? '◌' : '◉');
      eye.onclick = () => { L.visible = L.visible === false; commit(); closeSheet(); layersSheet(); };
      row.appendChild(eye);

      const up = el('button', 'mini', '↑');
      up.onclick = () => moveLayer(L, 1);
      const dn = el('button', 'mini', '↓');
      dn.onclick = () => moveLayer(L, -1);
      row.appendChild(up); row.appendChild(dn);

      const del = el('button', 'mini', '✕');
      del.onclick = () => { deleteLayer(L); closeSheet(); layersSheet(); };
      row.appendChild(del);
      list.appendChild(row);
    });
    body.appendChild(list);

    const row = el('div', 'row'); row.style.marginTop = '12px';
    row.appendChild(chip('+ صورة', false, () => { closeSheet(); $('#fileInput').click(); }));
    row.appendChild(chip('+ نص', false, () => { closeSheet(); addText(); }));
    row.appendChild(chip('ضوء عام', state.grade, () => { state.grade = !state.grade; commit(); closeSheet(); layersSheet(); }));
    body.appendChild(row);
  });
}

function layerName(L) {
  if (L.type === 'bg') return L.imgId ? 'خلفية AI' : 'خلفية — ' + (SCENES[L.preset] || SCENES.studio).label;
  if (L.type === 'image') return (IMGS.get(L.imgId) || {}).name || 'صورة';
  return 'نص: ' + String(L.text).slice(0, 18);
}

function moveLayer(L, dir) {
  const i = state.layers.indexOf(L);
  const j = i + dir;
  if (j < 0 || j >= state.layers.length) return;
  pushUndo();
  state.layers[i] = state.layers[j];
  state.layers[j] = L;
  commit();
  closeSheet(); layersSheet();
}

function addText() {
  pushUndo();
  const L = makeTextLayer();
  state.layers.push(L);
  state.sel = L.id;
  commit();
  textSheet(L);
}

/* ---------------------------------------------------------------- AI */
function aiSheet(mode) {
  openSheet('AI', body => {
    /* --- backdrop generation --- */
    body.appendChild(el('div', 'note', 'اكتب اللي عايزه — عربي أو إنجليزي، وهو يبقى الخلفية. مجاني من غير مفتاح.'));
    const ta = document.createElement('textarea');
    ta.rows = 2;
    ta.placeholder = 'مثال: خلفية خشب دافئ بإضاءة ناعمة من اليمين';
    body.appendChild(ta);

    const presets = el('div', 'row');
    ['خلفية بيج ناعمة بإضاءة استوديو', 'رخام أبيض فاخر', 'خشب دافئ مع ظل نبات', 'جدار رمادي بإضاءة جانبية'].forEach(p => {
      presets.appendChild(chip(p.slice(0, 16) + '…', false, () => { ta.value = p; }));
    });
    body.appendChild(presets);

    const goRow = el('div', 'row');
    const go = chip('اعمل التصميم', true, async () => {
      const p = ta.value.trim();
      if (!p) { toast('اكتب اللي عايزه الأول'); return; }
      const ids = state.layers.filter(l => l.type === 'image').map(l => l.imgId);
      pushUndo();
      composeFromPrompt(p, ids);
      commit();
      closeSheet();
      try {
        busy(true, 'بيولّد الخلفية…');
        const id = await generateBackdrop(p);
        const bg = state.layers.find(l => l.type === 'bg');
        if (bg) { bg.imgId = id; bg.preset = bg.preset || 'studio'; }
        commit();
      } catch (e) {
        toast('الخلفية بالـAI مش متاحة دلوقتي — التصميم اتعمل بخلفية جاهزة.', 4200);
      } finally { busy(false); }
    });
    goRow.appendChild(go);
    body.appendChild(goRow);
    body.appendChild(el('div', 'note', 'المشهد واللون والمقاس وترتيب الكلام كله من الوصف. الصور اللي على الكانفاس بتدخل التصميم.'));
    body.appendChild(el('div', 'note', 'الباقة المجانية بتسمح بصورة كل ٤٥ ثانية.'));

    /* --- headline suggestions --- */
    body.appendChild(el('div', 'note', '—'));
    body.appendChild(el('div', 'note', 'عناوين جاهزة بالعربي: محتاج مفتاح Groq بتاعك، بيتحفظ على الموبايل بس.'));

    const key = document.createElement('input');
    key.type = 'password';
    key.placeholder = 'gsk_...';
    key.value = localStorage.getItem('taly_groq_key') || '';
    body.appendChild(key);

    const topic = document.createElement('input');
    topic.type = 'text';
    topic.placeholder = 'الموضوع: عرض على ٣ قطع';
    body.appendChild(topic);

    const out = el('div');
    const sug = chip('اقترح عناوين', false, async () => {
      const k = key.value.trim();
      if (!k) { toast('حط مفتاح Groq الأول'); return; }
      localStorage.setItem('taly_groq_key', k);
      if (!topic.value.trim()) { toast('اكتب الموضوع'); return; }
      sug.disabled = true; busy(true, 'بيكتب…');
      try {
        const lines = await suggestHeadlines(topic.value.trim(), k);
        out.innerHTML = '';
        lines.forEach(t => {
          const b = el('div', 'layer');
          const nm = el('div', 'nm', t);
          nm.onclick = () => {
            pushUndo();
            const L = makeTextLayer(t);
            state.layers.push(L); state.sel = L.id;
            commit(); closeSheet(); textSheet(L);
          };
          b.appendChild(nm);
          out.appendChild(b);
        });
      } catch (e) {
        toast(e.message || 'فشل', 4200);
      } finally { busy(false); sug.disabled = false; }
    });
    const r2 = el('div', 'row');
    r2.appendChild(sug);
    body.appendChild(r2);
    body.appendChild(out);
  });
}

/* -------------------------------------------------------------- export */
function exportModal() {
  const m = $('#exModal');
  const img = $('#exImg');
  const dl = $('#exDl');
  m.classList.add('on');
  img.removeAttribute('src');

  const doExport = async transparent => {
    busy(true, 'بيجهّز الصورة…');
    try {
      const blob = await exportBlob(transparent);
      const url = URL.createObjectURL(blob);
      img.src = url;
      dl.href = url;
      dl.download = 'taly-' + state.sizeId + (transparent ? '-transparent' : '') + '.png';
    } catch (e) {
      toast('التصدير فشل');
    } finally { busy(false); }
  };

  const acts = m.querySelector('.acts');
  if (!acts.querySelector('#exClear')) {
    const b = el('button', 'btn', 'بدون خلفية');
    b.id = 'exClear';
    b.onclick = () => doExport(true);
    acts.insertBefore(b, acts.lastElementChild);
  }
  doExport(false);
}

$('#exClose').onclick = () => {
  $('#exModal').classList.remove('on');
  const img = $('#exImg');
  if (img.src) URL.revokeObjectURL(img.src);
};

/* ---------------------------------------------------------------- dock */
document.querySelectorAll('#dock button').forEach(b => {
  b.onclick = () => {
    const a = b.dataset.act;
    if (a === 'image') $('#fileInput').click();
    if (a === 'text') addText();
    if (a === 'scene') sceneSheet();
    if (a === 'ai') aiSheet();
    if (a === 'layers') layersSheet();
  };
});

$('#undoBtn').onclick = undo;

/* ----------------------------------------------------------------- boot */
async function boot() {
  buildSizes();
  const had = loadProject();
  if (!had) {
    state.layers.push(makeBg('studio'));
    state.sizeId = 'post'; state.w = 1080; state.h = 1350;
  }
  syncSizeChips();
  render(true);
  $('#empty').classList.toggle('hide', state.layers.some(l => l.type !== 'bg'));

  // make sure every Arabic face is rasterised before the first draw, or canvas
  // silently falls back to a system font that shapes differently
  const need = [];
  FONTS.forEach(f => f.weights.forEach(w => need.push(w + ' 40px "' + f.id + '"')));
  try { await Promise.all(need.map(s => document.fonts.load(s))); } catch (e) {}
  try { await document.fonts.ready; } catch (e) {}
  render(true);

  refreshCtx();
  if (had) toast('رجّعت آخر تصميم');
  window.__ready = true;
  document.title = 'استوديو';
}
boot();

window.addEventListener('resize', () => { fitCanvas(); render(true); });
window.addEventListener('orientationchange', () => setTimeout(() => { fitCanvas(); render(true); }, 250));

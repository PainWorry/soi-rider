// Cat buddy: shoulder cat, meows, and the cat select screen. Plain script, exposes window.SoiCats.
(() => {
'use strict';
const KEY = 'soiRider.cats.v1';               // { pick, list: [{ id, name, face (PNG dataURL) }] }
const DEFAULT = { id: 'mok', name: 'Kuromi', builtin: true };
const MEOWS = ['assets/meow1.mp3', 'assets/meow2.mp3', 'assets/meow3.mp3', 'assets/meow4.mp3'];
const MAX_CLIPS = 4, MIN_LEN = 0.3, MAX_LEN = 2;

function sanitize(s) {
  const o = { pick: 'mok', list: [], mokName: 'Kuromi', paid: 0, txs: [] };
  if (s && Number.isInteger(s.paid)) o.paid = Math.max(0, Math.min(10000, s.paid));
  if (s && Array.isArray(s.txs)) o.txs = s.txs.filter(h => typeof h === 'string' && /^0x[0-9a-f]{64}$/i.test(h)).slice(-200);
  if (s && typeof s.mokName === 'string' && s.mokName.trim()) o.mokName = s.mokName.trim().slice(0, 40);
  if (o.mokName === 'Mok') o.mokName = 'Kuromi'; // default cat renamed; custom names are kept
  if (s && typeof s === 'object' && Array.isArray(s.list)) {
    o.list = s.list.filter(c => c && typeof c.id === 'string' && typeof c.face === 'string' && c.face.startsWith('data:image/png'))
      .map(c => ({ id: c.id, name: String(c.name || 'Cat').slice(0, 40), face: c.face, vol: Number.isFinite(c.vol) ? Math.max(0.5, Math.min(4, c.vol)) : 1,
        vols: (Array.isArray(c.vols) ? c.vols : []).slice(0, MAX_CLIPS).map(v => Number.isFinite(v) ? Math.max(0.5, Math.min(4, v)) : 1) }));
  }
  if (s && (s.pick === 'mok' || o.list.some(c => c.id === s.pick))) o.pick = s.pick;
  return o;
}
let data = (() => { try { return sanitize(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return sanitize(null); } })();
function store() { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; } }

// ---------- faces ----------
const faces = new Map();                        // id -> canvas (256 px, see-through)
function toCanvas(img) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const k = Math.min(256 / img.naturalWidth, 256 / img.naturalHeight);
  const w = img.naturalWidth * k, h = img.naturalHeight * k;
  c.getContext('2d').drawImage(img, (256 - w) / 2, (256 - h) / 2, w, h);
  return c;
}
// Round crop: fill a circle from the photo center (cover fit), outside becomes see-through.
function roundCrop() {
  if (!draft || !draft.src) return note('Pick a photo first.');
  const img = draft.src, c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const k = Math.max(256 / img.naturalWidth, 256 / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
  x.beginPath(); x.arc(128, 128, 126, 0, 7); x.clip(); x.drawImage(img, (256 - w) / 2, (256 - h) / 2, w, h);
  draft.face = c.toDataURL('image/png'); renderDraft(); note('Round crop done. Save when ready.');
}
// Manual background erase: tap a spot, similar colors connected to it become see-through.
async function eraseAt(e) {
  if (!draft || !draft.face) return;
  const r = e.currentTarget.getBoundingClientRect(), s = Math.min(r.width, r.height);
  const px = Math.floor((e.clientX - r.left - (r.width - s) / 2) / s * 256), py = Math.floor((e.clientY - r.top - (r.height - s) / 2) / s * 256);
  if (px < 0 || py < 0 || px > 255 || py > 255) return;
  const c = toCanvas(await loadImg(draft.face)), x = c.getContext('2d'), im = x.getImageData(0, 0, 256, 256), d = im.data;
  const o0 = (py * 256 + px) * 4; if (d[o0 + 3] === 0) return;
  const R = d[o0], G = d[o0 + 1], B = d[o0 + 2], TOL = 48 * 48 * 3, seen = new Uint8Array(65536), st = [py * 256 + px];
  while (st.length) {
    const p = st.pop(); if (seen[p]) continue; seen[p] = 1; const o = p * 4;
    if (d[o + 3] === 0 || (d[o] - R) ** 2 + (d[o + 1] - G) ** 2 + (d[o + 2] - B) ** 2 > TOL) continue;
    d[o + 3] = 0; const qx = p % 256, qy = (p / 256) | 0;
    if (qx > 0) st.push(p - 1); if (qx < 255) st.push(p + 1); if (qy > 0) st.push(p - 256); if (qy < 255) st.push(p + 256);
  }
  x.putImageData(im, 0, 0); draft.face = c.toDataURL('image/png'); renderDraft(); note('Erased. Tap more spots, or ↺ Reset.');
}
// Default face has a white background: flood-fill near-white from the edges to see-through.
function clearWhite(c) {
  const x = c.getContext('2d'), im = x.getImageData(0, 0, 256, 256), d = im.data, seen = new Uint8Array(256 * 256), st = [];
  for (let i = 0; i < 256; i++) st.push(i, 255 * 256 + i, i * 256, i * 256 + 255);
  while (st.length) {
    const p = st.pop(); if (seen[p]) continue; seen[p] = 1;
    const o = p * 4; if (d[o + 3] > 0 && (d[o] < 225 || d[o + 1] < 225 || d[o + 2] < 225)) continue;
    d[o + 3] = 0; const px = p % 256, py = (p / 256) | 0;
    if (px > 0) st.push(p - 1); if (px < 255) st.push(p + 1); if (py > 0) st.push(p - 256); if (py < 255) st.push(p + 256);
  }
  x.putImageData(im, 0, 0); return c;
}
function loadImg(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = src; }); }
loadImg('assets/cat-face.webp').then(i => faces.set('mok', clearWhite(toCanvas(i)))).catch(() => {});
function faceOf(id) {
  if (faces.has(id)) return faces.get(id);
  const c = data.list.find(x => x.id === id); if (!c) return faces.get('mok');
  faces.set(id, null); loadImg(c.face).then(i => faces.set(id, toCanvas(i))).catch(() => faces.delete(id));
  return null;
}

// ---------- voice clips in IndexedDB ----------
function idb() {
  return new Promise((ok, no) => { const r = indexedDB.open('soiRiderCats', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('voices'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
}
async function idbDo(mode, fn) {
  const db = await idb();
  return new Promise((ok, no) => { const t = db.transaction('voices', mode), q = fn(t.objectStore('voices'));
    t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); });
}
const getClips = id => idbDo('readonly', s => s.get(id)).then(v => Array.isArray(v) ? v : []).catch(() => []);
const putClips = (id, blobs) => idbDo('readwrite', s => s.put(blobs, id));
const delClips = id => idbDo('readwrite', s => s.delete(id)).catch(() => {});

// ---------- sound ----------
let ac = null, muted = () => false, lastLane = 0;
const buffers = new Map();                      // id -> AudioBuffer[]
function ctx() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.state === 'suspended') ac.resume(); return ac; }
async function decode(blob) { const a = ctx(); return a.decodeAudioData(await blob.arrayBuffer()); }
async function loadVoices(id) {
  if (buffers.has(id)) return buffers.get(id);
  buffers.set(id, []);
  let list = id === 'mok' ? [] : await getClips(id);
  const srcs = list.length ? list : await Promise.all(MEOWS.map(u => fetch(u).then(r => r.blob())));
  const out = await Promise.all(srcs.map(b => decode(b).catch(() => null))); // keep index = clip number (for per-clip volume)
  buffers.set(id, out); return out;
}
function volOf(id, i) { const c = data.list.find(y => y.id === id); if (!c) return 1; return (c.vols && Number.isFinite(c.vols[i]) ? c.vols[i] : c.vol) || 1; }
async function playAt(src, vol, b, e) {               // preview a buffer or blob at a volume
  const a = ctx(); if (!a) return; const buf = src instanceof AudioBuffer ? src : await decode(src).catch(() => null); if (!buf) return;
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = buf; g.gain.value = Math.min(2.5, 0.9 * vol);
  s.connect(g).connect(a.destination); s.start(0, b || 0, (e || MAX_LEN) - (b || 0));
}
function meow(kind) {
  if (muted()) return;
  const now = performance.now();
  if (kind === 'lane') { if (now - lastLane < 400) return; lastLane = now; }
  const a = ctx(); if (!a) return;
  const list = buffers.get(data.pick); if (!list) { loadVoices(data.pick); return; }
  const ok = list.map((b, i) => b ? i : -1).filter(i => i >= 0); if (!ok.length) return;
  const s = a.createBufferSource(), g = a.createGain();
  const i = ok[(Math.random() * ok.length) | 0]; s.buffer = list[i]; g.gain.value = Math.min(2.5, (kind === 'crash' ? 0.9 : 0.25) * volOf(data.pick, i));
  s.connect(g).connect(a.destination); s.start(0, 0, MAX_LEN);
}

// ---------- shoulder draw (called inside the rider transform) ----------
function drawShoulder(cx, t) {
  const f = faceOf(data.pick); if (!f) return;
  const s = 54, bob = Math.sin(t * 14) * 2;     // ~1.1x the helmet width, sits on the right shoulder
  cx.drawImage(f, 4, -36 + bob, s, s);
}

// ---------- cat select screen ----------
const $ = id => document.getElementById(id);
let draft = null;                               // { face, clips: Blob[] } while adding
function note(t) { $('catNote').textContent = t; }
function renderGrid() {
  const g = $('catGrid'); g.innerHTML = '';
  [Object.assign({}, DEFAULT, { name: data.mokName }), ...data.list].forEach(c => {
    const b = document.createElement('div'); b.className = 'catCell' + (data.pick === c.id ? ' on' : '');
    const im = document.createElement('img'); im.alt = c.name;
    im.src = c.builtin ? (faces.get('mok') ? faces.get('mok').toDataURL() : 'assets/cat-face.webp') : c.face;
    const n = document.createElement('span'); n.textContent = c.name + ' ✏️';
    n.onclick = async e => { e.stopPropagation(); if (!c.builtin) return editCat(c); const v = window.SoiAskName ? await window.SoiAskName(c.name, { title: 'Rename your cat', ok: 'Save', skip: 'Cancel', hint: 'Max 40 letters.', max: 40 }) : prompt('Cat name', c.name); if (v == null) return;
      const t = v.trim().slice(0, 40); if (!t) return; if (c.builtin) data.mokName = t; else { const it = data.list.find(y => y.id === c.id); if (it) it.name = t; } store(); renderGrid(); };
    b.append(im, n);
    b.onclick = () => { data.pick = c.id; store(); loadVoices(c.id); renderGrid(); meow('crash'); };
    if (!c.builtin) {
      const x = document.createElement('button'); x.className = 'catDel'; x.textContent = '×'; x.setAttribute('aria-label', 'Delete ' + c.name);
      x.onclick = e => { e.stopPropagation(); if (!confirm('Delete ' + c.name + '?')) return;
        data.list = data.list.filter(y => y.id !== c.id); if (data.pick === c.id) data.pick = 'mok';
        store(); faces.delete(c.id); buffers.delete(c.id); delClips(c.id); renderGrid(); };
      b.append(x);
    }
    g.append(b);
  });
  for (let i = used(); i < slots(); i++) { const e = document.createElement('div'); e.className = 'catCell catSlot'; e.textContent = 'Empty slot'; e.onclick = () => $('catAddBtn').click(); g.append(e); }
  const lock = document.createElement('div'); lock.className = 'catCell catSlot';
  lock.innerHTML = '🔒<br>Slot ' + (slots() + 1) + '<br>' + nextPrice() + ' KUB'; lock.onclick = buySlot; g.append(lock);
}
// Slots: 3 free (Mok included). Extra slots cost KUB: 0.1, 0.2, 0.4, 0.8, then 1 each.
const FREE_SLOTS = 3, SLOT_PRICES = ['0.1', '0.2', '0.4', '0.8'], SLOT_MAX = '1';
const slots = () => FREE_SLOTS + data.paid;
const used = () => 1 + data.list.length;
const nextPrice = () => SLOT_PRICES[data.paid] || SLOT_MAX;
let paying = false;
async function buySlot() {
  if (paying) return;
  const price = nextPrice();
  if (!confirm('Unlock cat slot ' + (slots() + 1) + ' for ' + price + ' KUB?\nThis sends real KUB on KUB Chain and cannot be undone.')) return;
  paying = true;
  try {
    const w = await import('./wallet.js');
    if (!w.hasWallet()) { note('Open this game in a wallet app (e.g. Bitkub Next / MetaMask) to buy slots.'); return; }
    const hash = await w.payKub(price, note);
    data.paid += 1; data.txs.push(hash); store(); renderGrid(); renderDraft();
    note('Slot ' + slots() + ' unlocked! Tap + Add cat.');
  } catch (e) {
    let m = e && e.message || 'Payment failed.';
    try { const w = await import('./wallet.js'); if (w.explain) m = w.explain(e) || m; } catch (x) {}
    note(m);
  } finally { paying = false; }
}
function renderClips() {                          // one chip per clip; the selected one is highlighted
  draft.vols = draft.clips.map((_, i) => Number.isFinite((draft.vols || [])[i]) ? draft.vols[i] : 1); // auto split etc. add clips without a volume
  const n = draft.clips.length; if (draft.sel == null || draft.sel >= n) draft.sel = n ? 0 : -1;
  $('catClips').textContent = n ? n + ' / ' + MAX_CLIPS + ' voice clips. Tap one to pick it.' : 'No voice clips: Kuromi\'s meows will be used.';
  const box = $('clipList'); box.innerHTML = '';
  draft.clips.forEach((b, i) => {
    const t = document.createElement('button'); t.type = 'button'; t.className = 'clipChip' + (i === draft.sel ? ' on' : '');
    t.textContent = '🔊 ' + (i + 1) + ' · ' + Math.round(draft.vols[i] * 100) + '%';
    t.onclick = () => { draft.sel = i; renderClips(); playAt(draft.clips[i], draft.vols[i]); };
    box.append(t);
  });
  $('clipTools').hidden = draft.sel < 0;
  if (draft.sel >= 0) { $('clipSelTxt').textContent = 'Clip ' + (draft.sel + 1); $('catVol').value = Math.round(draft.vols[draft.sel] * 100); $('catVolTxt').textContent = $('catVol').value + '%'; }
}
function renderDraft() {
  $('catAdd').hidden = !draft; $('catAddBtn').hidden = !!draft;
  $('catAddBtn').textContent = used() < slots() ? '+ Add cat' : '🔒 Unlock a slot (' + nextPrice() + ' KUB)';
  if (!draft) return;
  $('catPreview').src = draft.face || ''; $('catPreview').hidden = !draft.face;
  $('catSave').textContent = draft.id ? 'Save changes' : 'Save cat'; $('catClearV').hidden = !draft.clips.length;
  renderClips();
}
async function addClip(blob) {
  if (draft.clips.length >= MAX_CLIPS) return note('Max 4 clips.');
  try {
    const b = await decode(blob);
    if (b.duration < MIN_LEN) return note('Too short. Clips must be at least 0.3 s.');
    draft.clips.push(blob); draft.vols.push(1); draft.sel = draft.clips.length - 1;
    note(b.duration > MAX_LEN ? 'Added. Only the first 2 s will play.' : 'Clip added.');
    renderDraft();
  } catch (e) { note('Could not read that audio file.'); }
}
// ---------- voice cutter: one file -> several clips ----------
let cut = null;                                  // { buf: AudioBuffer }
async function openCut(file) {
  if (!draft) return;
  try { const buf = await decode(file); if (buf.duration < MIN_LEN) return note('Too short. Clips must be at least 0.3 s.');
    cut = { buf }; const ms = Math.floor(buf.duration * 1000);
    for (const id of ['vStart', 'vEnd']) { $(id).max = ms; $(id).step = 10; }
    $('vStart').value = 0; $('vEnd').value = Math.min(ms, MAX_LEN * 1000); $('vCut').hidden = false; drawWave();
    note('Move the sliders to pick a part (max 2 s), then ✂ Add clip. Or ✨ Auto split finds the loud parts.');
  } catch (e) { note('Could not read that audio file.'); }
}
function range() { return [+$('vStart').value / 1000, +$('vEnd').value / 1000]; }
function fixRange(which) {
  const s = $('vStart'), e = $('vEnd'), max = +s.max; let a = +s.value, b = +e.value;
  if (which === 's') { if (b - a < MIN_LEN * 1000) b = Math.min(max, a + MIN_LEN * 1000); if (b - a > MAX_LEN * 1000) b = a + MAX_LEN * 1000; if (b - a < MIN_LEN * 1000) a = b - MIN_LEN * 1000; }
  else { if (b - a < MIN_LEN * 1000) a = Math.max(0, b - MIN_LEN * 1000); if (b - a > MAX_LEN * 1000) a = b - MAX_LEN * 1000; if (b - a < MIN_LEN * 1000) b = a + MIN_LEN * 1000; }
  s.value = a; e.value = b; drawWave();
}
function drawWave() {
  const c = $('vWave'), x = c.getContext('2d'), W = c.width, H = c.height, d = cut.buf.getChannelData(0), step = Math.max(1, Math.floor(d.length / W));
  x.clearRect(0, 0, W, H); const [b, e] = range(), dur = cut.buf.duration;
  x.fillStyle = 'rgba(255,214,10,.3)'; x.fillRect(b / dur * W, 0, (e - b) / dur * W, H);
  x.fillStyle = '#ff4fa3';
  for (let i = 0; i < W; i++) { let m = 0; for (let j = i * step; j < (i + 1) * step && j < d.length; j++) m = Math.max(m, Math.abs(d[j])); const h = Math.max(1, m * H); x.fillRect(i, (H - h) / 2, 1, h); }
  $('vInfo').textContent = b.toFixed(2) + ' s → ' + e.toFixed(2) + ' s (' + (e - b).toFixed(2) + ' s)';
}
// Cut [b, e] seconds out of a buffer as a mono 16-bit WAV blob.
function wav(buf, b, e) {
  const sr = buf.sampleRate, s0 = Math.floor(b * sr), n = Math.max(1, Math.floor((e - b) * sr)), ch = buf.numberOfChannels;
  const out = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, t) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 2, true);
  const chans = []; for (let c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
  for (let i = 0; i < n; i++) { let v = 0; for (const c of chans) v += c[s0 + i] || 0; v = Math.max(-1, Math.min(1, v / ch)); out.setInt16(44 + i * 2, v * 32767, true); }
  return new Blob([out], { type: 'audio/wav' });
}
// Auto split: find loud parts (20 ms energy windows), keep the loudest ones as clips.
async function autoSplit() {
  if (!cut) return; const buf = cut.buf, d = buf.getChannelData(0), sr = buf.sampleRate, win = Math.floor(sr * 0.02), rms = [];
  for (let i = 0; i + win <= d.length; i += win) { let s = 0; for (let j = i; j < i + win; j++) s += d[j] * d[j]; rms.push(Math.sqrt(s / win)); }
  const peak = Math.max(...rms, 0); if (peak < 0.01) return note('No loud sound found.');
  const thr = Math.max(0.01, peak * 0.25), segs = []; let st = -1, gap = 0;
  rms.forEach((v, i) => { if (v >= thr) { if (st < 0) st = i; gap = 0; } else if (st >= 0 && ++gap > 8) { segs.push([st, i - gap + 1]); st = -1; gap = 0; } });
  if (st >= 0) segs.push([st, rms.length]);
  const pad = 0.05, found = segs.map(([a, z]) => { let b = Math.max(0, a * 0.02 - pad), e = Math.min(buf.duration, z * 0.02 + pad);
      if (e - b < MIN_LEN) { const m = (b + e) / 2; b = Math.max(0, m - MIN_LEN / 2); e = Math.min(buf.duration, b + MIN_LEN); }
      if (e - b > MAX_LEN) e = b + MAX_LEN; let loud = 0; for (let k = a; k < z; k++) loud = Math.max(loud, rms[k]); return { b, e, loud }; })
    .filter(x => x.e - x.b >= MIN_LEN - 0.001);
  const room = MAX_CLIPS - draft.clips.length; if (room <= 0) return note('Max 4 clips.');
  const pick = found.sort((p, q) => q.loud - p.loud).slice(0, room).sort((p, q) => p.b - q.b);
  if (!pick.length) return note('No loud sound found.');
  for (const p of pick) draft.clips.push(wav(buf, p.b, p.e));
  renderDraft(); note('Auto split: added ' + pick.length + ' clip(s) from the loudest parts.');
}
let rec = null;
async function record() {
  if (rec) { rec.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) return note('Recording is not supported here. Upload a file instead.');
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: true });
    const parts = []; rec = new MediaRecorder(st);
    rec.ondataavailable = e => e.data.size && parts.push(e.data);
    rec.onstop = () => { st.getTracks().forEach(t => t.stop()); rec = null; $('catRec').textContent = '🎙 Record'; addClip(new Blob(parts, { type: parts[0] ? parts[0].type : 'audio/webm' })); };
    rec.start(); $('catRec').textContent = '■ Stop'; note('Recording… (stops at 2 s)');
    setTimeout(() => rec && rec.state === 'recording' && rec.stop(), MAX_LEN * 1000);
  } catch (e) { note('Mic blocked. Allow the microphone or upload a file.'); }
}
async function pickFace(file) {
  if (!file) return;
  if (!/^image\//.test(file.type)) return note('Please pick an image (JPG or PNG).');
  try {
    const url = URL.createObjectURL(file), img = await loadImg(url); URL.revokeObjectURL(url);
    draft.src = img; draft.face = toCanvas(img).toDataURL('image/png');
    note(file.type === 'image/png' ? 'Face ready. Add voice clips (optional), then Save.' : 'Photo loaded. Tap ⭕ Round crop, or tap the background on the picture to erase it.'); renderDraft();
  } catch (e) { note('Could not read that image.'); }
}
async function saveDraft() {
  if (!draft.face) return note('Pick a face photo first.');
  if (cut && !draft.clips.length) { const [b, e] = range(); await addClip(wav(cut.buf, b, e)); } // cutter open, nothing added yet: keep the picked part
  if (draft.id) {                                // editing a saved cat: replace face, name and voices
    const it = data.list.find(y => y.id === draft.id); if (!it) return note('That cat is gone.');
    const old = { name: it.name, face: it.face }, id = draft.id;
    it.name = ($('catName').value || '').trim().slice(0, 40) || it.name; it.face = draft.face; it.vol = 1; it.vols = draft.vols.slice();
    if (!store()) { Object.assign(it, old); return note('Storage is full. Delete a cat first.'); }
    try { if (draft.clips.length) await putClips(id, draft.clips); else await delClips(id); } catch (e) { note('Voice not saved.'); }
    faces.delete(id); buffers.delete(id); loadVoices(id);
    draft = null; cut = null; $('vCut').hidden = true; $('catName').value = ''; renderDraft(); renderGrid(); return note('Saved ' + it.name + '!');
  }
  if (used() >= slots()) return note('All slots are full. Unlock a slot first.');
  const id = 'c' + Date.now().toString(36);
  const name = ($('catName').value || '').trim().slice(0, 40) || 'Cat ' + (data.list.length + 1);
  data.list.push({ id, name, face: draft.face, vol: 1, vols: draft.vols.slice() });
  if (!store()) { data.list.pop(); return note('Storage is full. Delete a cat first.'); }
  if (draft.clips.length) { try { await putClips(id, draft.clips); } catch (e) { note('Voice not saved; Kuromi\'s meows will be used.'); } }
  data.pick = id; store(); buffers.delete(id); loadVoices(id);
  const nc = draft.clips.length; draft = null; cut = null; $('vCut').hidden = true; $('catName').value = ''; renderDraft(); renderGrid(); note('Saved ' + name + '!' + (nc ? '' : ' No voice yet, so Kuromi\'s meows play.'));
}
async function editCat(c) {
  const clips = await getClips(c.id);
  draft = { id: c.id, face: c.face, clips: clips.slice(0, MAX_CLIPS), sel: 0 }; draft.vols = draft.clips.map((_, i) => volOf(c.id, i));
  try { draft.src = await loadImg(c.face); } catch (e) {}
  $('catName').value = c.name; renderDraft(); note('Editing ' + c.name + ': change the photo, crop, erase or voices, then Save.');
  $('catAdd').scrollIntoView({ block: 'nearest' });
}
function open() { draft = null; cut = null; $('vCut').hidden = true; renderDraft(); renderGrid(); note('Tap a cat to ride with it.'); }

function init(opts) {
  muted = opts.muted;
  $('catAddBtn').onclick = () => { if (used() >= slots()) return buySlot(); draft = { face: null, clips: [], vols: [], sel: -1 }; renderDraft(); note('Pick a face photo (JPG or PNG).'); };
  $('catFace').onchange = e => pickFace(e.target.files[0]);
  $('catClearV').onclick = () => { if (draft) { draft.clips = []; draft.vols = []; draft.sel = -1; renderDraft(); note('Voice clips removed (Save to keep this).'); } };
  $('catRound').onclick = roundCrop; $('catReset').onclick = () => { if (draft && draft.src) { draft.face = toCanvas(draft.src).toDataURL('image/png'); renderDraft(); } };
  $('catPreview').onpointerdown = eraseAt;
  $('catAudio').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) openCut(f); };
  $('vStart').oninput = () => fixRange('s'); $('vEnd').oninput = () => fixRange('e');
  $('vPlay').onclick = () => { if (!cut) return; const a = ctx(), s = a.createBufferSource(); const [b, e] = range(); playAt(cut.buf, 1, b, e); };
  $('catVol').oninput = () => { if (!draft || draft.sel < 0) return; draft.vols[draft.sel] = $('catVol').value / 100; renderClips(); };
  $('catVol').onchange = () => { if (draft && draft.sel >= 0) playAt(draft.clips[draft.sel], draft.vols[draft.sel]); };
  $('clipPlay').onclick = () => { if (draft && draft.sel >= 0) playAt(draft.clips[draft.sel], draft.vols[draft.sel]); };
  $('clipDel').onclick = () => { if (!draft || draft.sel < 0) return; const k = draft.sel; draft.clips.splice(k, 1); draft.vols.splice(k, 1); draft.sel = Math.min(k, draft.clips.length - 1); renderDraft(); note('Clip ' + (k + 1) + ' removed (Save to keep this).'); };
  $('vAdd').onclick = () => { if (!cut) return; const [b, e] = range(); addClip(wav(cut.buf, b, e)); };
  $('vAuto').onclick = autoSplit; $('vClose').onclick = () => { cut = null; $('vCut').hidden = true; };
  $('catRec').onclick = record;
  $('catSave').onclick = saveDraft;
  $('catCancel').onclick = () => { if (rec) rec.stop(); draft = null; cut = null; $('vCut').hidden = true; renderDraft(); note(''); };
  // Audio may only start after a tap: preload meows on the first one.
  window.addEventListener('pointerdown', () => { ctx(); loadVoices(data.pick); }, { once: true });
}
function curName() { if (data.pick === 'mok') return data.mokName; const c = data.list.find(x => x.id === data.pick); return c ? c.name : data.mokName; }
window.SoiCats = { init, open, meow, drawShoulder, get pick() { return data.pick; }, face: () => faceOf(data.pick) || faces.get('mok') || null, name: curName };
})();

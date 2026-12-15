// Cat buddy: shoulder cat, meows, and the cat select screen. Plain script, exposes window.SoiCats.
(() => {
'use strict';
const KEY = 'soiRider.cats.v1';               // { pick, list: [{ id, name, face (PNG dataURL) }] }
const DEFAULT = { id: 'mok', name: 'Mok', builtin: true };
const MEOWS = ['assets/meow1.mp3', 'assets/meow2.mp3', 'assets/meow3.mp3', 'assets/meow4.mp3'];
const MAX_CLIPS = 4, MIN_LEN = 0.3, MAX_LEN = 2;

function sanitize(s) {
  const o = { pick: 'mok', list: [], mokName: 'Mok', paid: 0, txs: [] };
  if (s && Number.isInteger(s.paid)) o.paid = Math.max(0, Math.min(10000, s.paid));
  if (s && Array.isArray(s.txs)) o.txs = s.txs.filter(h => typeof h === 'string' && /^0x[0-9a-f]{64}$/i.test(h)).slice(-200);
  if (s && typeof s.mokName === 'string' && s.mokName.trim()) o.mokName = s.mokName.trim().slice(0, 40);
  if (s && typeof s === 'object' && Array.isArray(s.list)) {
    o.list = s.list.filter(c => c && typeof c.id === 'string' && typeof c.face === 'string' && c.face.startsWith('data:image/png'))
      .map(c => ({ id: c.id, name: String(c.name || 'Cat').slice(0, 40), face: c.face }));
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
  const out = (await Promise.all(srcs.map(b => decode(b).catch(() => null)))).filter(Boolean);
  buffers.set(id, out); return out;
}
function meow(kind) {
  if (muted()) return;
  const now = performance.now();
  if (kind === 'lane') { if (now - lastLane < 400) return; lastLane = now; }
  const a = ctx(); if (!a) return;
  const list = buffers.get(data.pick); if (!list) { loadVoices(data.pick); return; }
  if (!list.length) return;
  const s = a.createBufferSource(), g = a.createGain();
  s.buffer = list[(Math.random() * list.length) | 0]; g.gain.value = kind === 'crash' ? 0.9 : 0.25;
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
    n.onclick = e => { e.stopPropagation(); const v = prompt('Cat name', c.name); if (v == null) return;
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
function renderDraft() {
  $('catAdd').hidden = !draft; $('catAddBtn').hidden = !!draft;
  $('catAddBtn').textContent = used() < slots() ? '+ Add cat' : '🔒 Unlock a slot (' + nextPrice() + ' KUB)';
  if (!draft) return;
  $('catPreview').src = draft.face || '';
  $('catClips').textContent = draft.clips.length ? `${draft.clips.length} / ${MAX_CLIPS} voice clips` : 'No voice clips: Mok\'s meows will be used.';
}
async function addClip(blob) {
  if (draft.clips.length >= MAX_CLIPS) return note('Max 4 clips.');
  try {
    const b = await decode(blob);
    if (b.duration < MIN_LEN) return note('Too short. Clips must be at least 0.3 s.');
    draft.clips.push(blob);
    note(b.duration > MAX_LEN ? 'Added. Only the first 2 s will play.' : 'Clip added.');
    renderDraft();
  } catch (e) { note('Could not read that audio file.'); }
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
  if (file.type !== 'image/png') return note('Please pick a PNG with a see-through background.');
  try {
    const url = URL.createObjectURL(file), img = await loadImg(url); URL.revokeObjectURL(url);
    draft.face = toCanvas(img).toDataURL('image/png'); note('Face ready. Add voice clips (optional), then Save.'); renderDraft();
  } catch (e) { note('Could not read that image.'); }
}
async function saveDraft() {
  if (!draft.face) return note('Pick a PNG face first.');
  if (used() >= slots()) return note('All slots are full. Unlock a slot first.');
  const id = 'c' + Date.now().toString(36);
  const name = ($('catName').value || '').trim().slice(0, 40) || 'Cat ' + (data.list.length + 1);
  data.list.push({ id, name, face: draft.face });
  if (!store()) { data.list.pop(); return note('Storage is full. Delete a cat first.'); }
  if (draft.clips.length) { try { await putClips(id, draft.clips); } catch (e) { note('Voice not saved; Mok\'s meows will be used.'); } }
  data.pick = id; store(); buffers.delete(id); loadVoices(id);
  draft = null; $('catName').value = ''; renderDraft(); renderGrid(); note('Saved ' + name + '!');
}
function open() { draft = null; renderDraft(); renderGrid(); note('Tap a cat to ride with it.'); }

function init(opts) {
  muted = opts.muted;
  $('catAddBtn').onclick = () => { if (used() >= slots()) return buySlot(); draft = { face: null, clips: [] }; renderDraft(); note('Pick a PNG face with a see-through background.'); };
  $('catFace').onchange = e => pickFace(e.target.files[0]);
  $('catAudio').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) addClip(f); };
  $('catRec').onclick = record;
  $('catSave').onclick = saveDraft;
  $('catCancel').onclick = () => { if (rec) rec.stop(); draft = null; renderDraft(); note(''); };
  // Audio may only start after a tap: preload meows on the first one.
  window.addEventListener('pointerdown', () => { ctx(); loadVoices(data.pick); }, { once: true });
}
function curName() { if (data.pick === 'mok') return data.mokName; const c = data.list.find(x => x.id === data.pick); return c ? c.name : data.mokName; }
window.SoiCats = { init, open, meow, drawShoulder, get pick() { return data.pick; }, face: () => faceOf(data.pick) || faces.get('mok') || null, name: curName };
})();

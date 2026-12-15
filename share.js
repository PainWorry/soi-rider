// Share card: a 1080x1350 score image with a big cat face. Random style each run.
// Exposes window.SoiShare = { open(info) }  info = { score, coins, near, best, isBest, finished }
(function () {
'use strict';
const W = 1080, H = 1350;
const STYLES = [
  { bg: ['#ff5c9f', '#ffd23f'], ink: '#1b1a22', accent: '#ffffff' },
  { bg: ['#1b1a22', '#3a2f5c'], ink: '#ffd23f', accent: '#ff5c9f' },
  { bg: ['#3fbf5f', '#ffd23f'], ink: '#1b1a22', accent: '#ffffff' },
  { bg: ['#3d8bff', '#ff5c9f'], ink: '#ffffff', accent: '#ffd23f' },
  { bg: ['#ffd23f', '#ff8a3d'], ink: '#1b1a22', accent: '#ffffff' },
];
const LINES_CRASH = ['{cat} saw everything.', '{cat} is judging you.', 'Taxi 1, me 0.', '{cat} wants a rematch.', 'Bangkok traffic wins again.'];
const LINES_WIN = ['{cat} and I made it home!', 'Soi conquered with {cat}.', 'Not a scratch. Thanks, {cat}.', '{cat} approves this ride.'];
const LAYOUTS = ['top', 'center', 'tilt'];
const pick = a => a[Math.floor(Math.random() * a.length)];
let last = null, blobURL = null;
const qr = new Image(); qr.src = 'assets/qr.png';

function draw(info) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), st = pick(STYLES), lay = pick(LAYOUTS);
  const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, st.bg[0]); gr.addColorStop(1, st.bg[1]);
  x.fillStyle = gr; x.fillRect(0, 0, W, H);
  // road stripes
  x.globalAlpha = 0.12; x.fillStyle = '#000';
  for (let i = -2; i < 12; i++) { x.save(); x.translate(i * 140, 0); x.rotate(0.25); x.fillRect(0, -200, 40, H + 400); x.restore(); }
  x.globalAlpha = 1;
  const name = (window.SoiCats && SoiCats.name()) || 'Mok';
  const face = window.SoiCats && SoiCats.face();
  // cat face
  const fs = lay === 'center' ? 720 : 640, fy = lay === 'top' ? 330 : lay === 'center' ? 220 : 300;
  x.save(); x.translate(W / 2, fy + fs / 2); if (lay === 'tilt') x.rotate(-0.12);
  x.fillStyle = st.accent; x.globalAlpha = 0.35; x.beginPath(); x.arc(0, 0, fs * 0.55, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
  if (face) { x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 40; x.drawImage(face, -fs / 2, -fs / 2, fs, fs); }
  x.restore();
  // rider (with shoulder cat), lower corner
  try { const r = window.soiRiderSprite && soiRiderSprite(); if (r) { x.save(); x.translate(lay === 'tilt' ? 180 : 890, 900); x.rotate(lay === 'tilt' ? -0.2 : 0.2); x.drawImage(r, -160, -200, 320, 400); x.restore(); } } catch (e) {}
  // text
  x.textAlign = 'center'; x.lineJoin = 'round';
  const big = (t, y, size, fill) => { x.font = '900 ' + size + 'px "Segoe UI", system-ui, sans-serif'; x.lineWidth = size / 7; x.strokeStyle = '#1b1a22'; x.strokeText(t, W / 2, y); x.fillStyle = fill; x.fillText(t, W / 2, y); };
  big('SOI RIDER', 150, 110, st.accent === '#ffffff' ? '#ffd23f' : st.accent);
  const line = pick(info.finished ? LINES_WIN : LINES_CRASH).replace('{cat}', name);
  x.font = 'bold 46px "Segoe UI", system-ui, sans-serif'; x.fillStyle = st.ink; x.fillText(line.length > 34 ? line.slice(0, 33) + '…' : line, W / 2, 235);
  big(String(info.score), 1110, 190, '#ffffff');
  x.font = 'bold 44px "Segoe UI", system-ui, sans-serif'; x.fillStyle = st.ink;
  x.fillText((info.isBest ? '🏆 NEW BEST  ·  ' : '') + info.coins + ' coins   ⚡ ' + info.near + ' near', 450, 1200);
  x.font = 'bold 38px "Segoe UI", system-ui, sans-serif';
  x.fillText('Ride with ' + name.slice(0, 20), 450, 1265); x.fillText('soi-rider.vercel.app', 450, 1315);
  if (qr.complete && qr.naturalWidth) { x.fillStyle = '#fff'; x.fillRect(880, 1150, 180, 180); x.drawImage(qr, 890, 1160, 160, 160); }
  return c;
}

function show(info) {
  const c = draw(info);
  c.toBlob(b => {
    last = b; if (blobURL) URL.revokeObjectURL(blobURL); blobURL = URL.createObjectURL(b);
    document.getElementById('shareImg').src = blobURL;
  }, 'image/png');
}

function file() { return new File([last], 'soi-rider-score.png', { type: 'image/png' }); }
async function share() {
  if (!last) return;
  const f = file();
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], text: 'My Soi Rider score! soi-rider.vercel.app' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  saveImg(); note('Image saved. Open Instagram and post it from your gallery.');
}
function saveImg() {
  if (!blobURL) return;
  const a = document.createElement('a'); a.href = blobURL; a.download = 'soi-rider-score.png'; document.body.appendChild(a); a.click(); a.remove();
}
function note(t) { document.getElementById('shareNote').textContent = t; }

let info = null;
function open(i) { info = i; note('Long-press the image to save it too.'); document.getElementById('share').hidden = false; show(info); }
function init() {
  document.getElementById('shareReroll').onclick = () => info && show(info);
  document.getElementById('shareGo').onclick = share;
  document.getElementById('shareSave').onclick = () => { saveImg(); note('Saved.'); };
  document.getElementById('shareClose').onclick = () => { document.getElementById('share').hidden = true; };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
window.SoiShare = { open };
})();

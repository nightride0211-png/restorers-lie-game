// THE RESTORER'S LIE — a spot-the-difference auction game.
// You are Ines Vale, authenticator. 144 paintings in 12 wings, each with a forged twin.
// Circle the 9 lies in every pair before the auction hammer falls, while Tomas the
// Restorer swabs away a lie you already found every 18 seconds.
// All art is drawn in code on canvas. Deterministic ?shot=1..4 states for screenshots.
const W = 1280, H = 800;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let scale = 1, offX = 0, offY = 0;
function fit() {
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  scale = Math.min(canvas.width / W, canvas.height / H);
  offX = (canvas.width - W * scale) / 2; offY = (canvas.height - H * scale) / 2;
}
window.addEventListener('resize', fit); fit();

// ---------- seeded rng ----------
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- palette / helpers ----------
const GILT = '#c9a227', GILT2 = '#e8c95a', CREAM = '#f6e8c8', INK = '#2a1c10', WALL = '#14352b', WALL2 = '#0d2a21';
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function circ(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
function ell(x, y, rx, ry, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }
function line(x1, y1, x2, y2, c, w = 2) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function poly(pts, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fill(); }
function text(s, x, y, size, c = CREAM, align = 'left', weight = 'bold', font = 'Georgia,serif') {
  ctx.fillStyle = c; ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function chip(x, y, w, h, label, value, accent = GILT2) {
  rr(x, y, w, h, 9); ctx.fillStyle = 'rgba(8,30,23,.88)'; ctx.fill(); ctx.strokeStyle = GILT; ctx.lineWidth = 1.5; ctx.stroke();
  text(label, x + w / 2, y + h * 0.30, 11, '#b9d6c6', 'center', 'bold', 'Verdana,sans-serif');
  text(value, x + w / 2, y + h * 0.70, 20, accent, 'center', 'bold', 'Verdana,sans-serif');
}

// ---------- difference slots ----------
// Each slot: id, kind, label, position (normalised in painting), ring radius (normalised).
const HARBOUR_SLOTS = [
  { id: 'stripes', kind: 'stripe count', label: 'lighthouse stripes 4→3', x: .115, y: .34, r: .075 },
  { id: 'cat', kind: 'missing', label: 'cat missing', x: .83, y: .66, r: .055 },
  { id: 'window', kind: 'window dark', label: 'window dark', x: .385, y: .385, r: .05 },
  { id: 'sailpatch', kind: 'pattern broken', label: 'sail patch', x: .285, y: .80, r: .06 },
  { id: 'smoke', kind: 'smoke missing', label: 'chimney smoke gone', x: .645, y: .30, r: .055 },
  { id: 'flag', kind: 'flag flipped', label: 'flag flipped', x: .145, y: .115, r: .05 },
  { id: 'awning', kind: 'colour swap', label: 'awning colour swapped', x: .22, y: .615, r: .06 },
  { id: 'bird', kind: 'missing', label: 'gull missing', x: .775, y: .135, r: .05 },
  { id: 'lamp', kind: 'lamp unlit', label: 'lamp unlit', x: .885, y: .585, r: .05 },
  { id: 'barrel', kind: 'extra', label: 'extra barrel', x: .545, y: .655, r: .05 },
  { id: 'hat', kind: 'hat changed', label: 'hat colour changed', x: .355, y: .61, r: .05 },
  { id: 'clock', kind: 'moved', label: 'clock hands moved', x: .515, y: .315, r: .05 },
  { id: 'hull', kind: 'colour swap', label: 'boat hull repainted', x: .665, y: .895, r: .06 },
  { id: 'apples', kind: 'missing', label: 'apples missing', x: .925, y: .565, r: .055 },
  { id: 'sign', kind: 'text altered', label: 'sign FISH→F1SH', x: .22, y: .565, r: .055 },
  { id: 'reflection', kind: 'reflection wrong', label: 'sun reflection gone', x: .835, y: .86, r: .055 },
  { id: 'blades', kind: 'count change', label: 'windmill blade missing', x: .855, y: .30, r: .07 },
  { id: 'dog', kind: 'animal swapped', label: 'dog swapped', x: .475, y: .69, r: .055 },
];
const NIGHT_SLOTS = [
  { id: 'nlantern', kind: 'lamp unlit', label: 'lantern never lit', x: .26, y: .31, r: .06 },
  { id: 'nmoon', kind: 'mirrored', label: 'moon mirrored', x: .855, y: .14, r: .06 },
  { id: 'nfire', kind: 'missing', label: 'firework missing', x: .16, y: .15, r: .065 },
  { id: 'nsign', kind: 'text altered', label: 'sign TEA→TE4', x: .195, y: .565, r: .055 },
  { id: 'nboatlamp', kind: 'colour swap', label: 'boat lantern recoloured', x: .665, y: .80, r: .055 },
  { id: 'ncat', kind: 'missing', label: 'cat missing', x: .72, y: .66, r: .055 },
  { id: 'nhat', kind: 'hat changed', label: 'hat colour changed', x: .425, y: .625, r: .05 },
  { id: 'nbulb', kind: 'count change', label: 'string bulb missing', x: .50, y: .335, r: .05 },
  { id: 'nrefl', kind: 'reflection wrong', label: 'lantern reflection gone', x: .30, y: .875, r: .055 },
  { id: 'nawning', kind: 'colour swap', label: 'awning colour swapped', x: .835, y: .615, r: .06 },
  { id: 'ndoor', kind: 'door open', label: 'door left open', x: .525, y: .52, r: .05 },
  { id: 'nshadow', kind: 'shadow wrong', label: 'shadow on wrong side', x: .30, y: .71, r: .055 },
];
const COVER_IDS = ['stripes', 'cat', 'window', 'sailpatch', 'smoke', 'flag', 'awning', 'bird', 'lamp'];
const NIGHT_IDS = ['nlantern', 'nmoon', 'nfire', 'nsign', 'nboatlamp', 'ncat', 'nhat', 'nbulb', 'nrefl'];
const KINDS = [
  ['missing', 92], ['extra', 71], ['colour swap', 88], ['count change', 76], ['mirrored', 54],
  ['resized', 63], ['moved', 69], ['shadow wrong', 48], ['reflection wrong', 57], ['text altered', 66],
  ['pattern broken', 74], ['hat changed', 61], ['window dark', 83], ['smoke missing', 59], ['animal swapped', 52],
  ['flag flipped', 45], ['stripe count', 68], ['door open', 50], ['lamp unlit', 79], ['signature forged', 41],
];
const WINGS = ['Harbour Wing', 'Market Wing', 'Windmill Wing', 'Winter Wing', 'Desert Wing', 'Forest Wing',
  'Lantern Wing', 'Sunset Wing', 'Orchard Wing', 'River Wing', 'Village Wing', 'Vault Wing'];
const THEMES = ['harbour', 'night', 'winter', 'desert', 'forest', 'sunset'];

function levelDiffs(idx) {
  const theme = THEMES[idx % 6];
  if (idx === 60) return HARBOUR_SLOTS.filter(s => COVER_IDS.includes(s.id));
  if (idx === 97) return NIGHT_SLOTS.filter(s => NIGHT_IDS.includes(s.id));
  const pool = theme === 'night' ? NIGHT_SLOTS : HARBOUR_SLOTS;
  const r = rng(1000 + idx * 7919); const bag = [...pool];
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[bag[i], bag[j]] = [bag[j], bag[i]]; }
  return bag.slice(0, 9);
}

// ---------- little drawn things ----------
function cloud(x, y, s, c = 'rgba(255,252,240,.92)') {
  const sh = 'rgba(110,145,175,.38)';
  ell(x, y + 7 * s, 34 * s, 12 * s, sh); ell(x - 22 * s, y + 10 * s, 22 * s, 9 * s, sh); ell(x + 24 * s, y + 10 * s, 24 * s, 9 * s, sh);
  ell(x, y, 34 * s, 13 * s, c); ell(x - 22 * s, y + 4 * s, 22 * s, 10 * s, c); ell(x + 24 * s, y + 4 * s, 24 * s, 10 * s, c); ell(x + 2 * s, y - 8 * s, 20 * s, 11 * s, c);
  ell(x - 6 * s, y - 4 * s, 16 * s, 8 * s, 'rgba(255,255,255,.75)');
}
function bird(x, y, s, c = '#33475b') { ctx.strokeStyle = c; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x - 8 * s, y, 8 * s, Math.PI * 1.15, Math.PI * 1.95); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 8 * s, y, 8 * s, Math.PI * 1.05, Math.PI * 1.85); ctx.stroke(); }
function person(x, y, s, coat, hat, skin = '#f2c49b', hatStyle = 0) {
  // y = feet. s ~ height in px / 60
  line(x - 5 * s, y, x - 4 * s, y - 18 * s, '#3a2c22', 5 * s); line(x + 5 * s, y, x + 4 * s, y - 18 * s, '#3a2c22', 5 * s);
  poly([[x - 10 * s, y - 16 * s], [x + 10 * s, y - 16 * s], [x + 8 * s, y - 40 * s], [x - 8 * s, y - 40 * s]], coat);
  line(x - 8 * s, y - 38 * s, x - 14 * s, y - 22 * s, coat, 5 * s); line(x + 8 * s, y - 38 * s, x + 14 * s, y - 24 * s, coat, 5 * s);
  circ(x - 14 * s, y - 21 * s, 3 * s, skin); circ(x + 14 * s, y - 23 * s, 3 * s, skin);
  circ(x, y - 48 * s, 8.5 * s, skin);
  circ(x - 3 * s, y - 49 * s, 1.1 * s, INK); circ(x + 3 * s, y - 49 * s, 1.1 * s, INK);
  ctx.strokeStyle = '#8a4b2a'; ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.arc(x, y - 45.5 * s, 3.4 * s, .25, Math.PI - .25); ctx.stroke();
  ell(x - 5.5 * s, y - 45 * s, 2 * s, 1.3 * s, 'rgba(240,140,120,.55)'); ell(x + 5.5 * s, y - 45 * s, 2 * s, 1.3 * s, 'rgba(240,140,120,.55)');
  if (hatStyle === 0) { ell(x, y - 55 * s, 11 * s, 3 * s, hat); rr(x - 6.5 * s, y - 64 * s, 13 * s, 9 * s, 3 * s); ctx.fillStyle = hat; ctx.fill(); }
  else if (hatStyle === 1) { poly([[x - 10 * s, y - 54 * s], [x + 10 * s, y - 54 * s], [x, y - 70 * s]], hat); circ(x, y - 70 * s, 2.6 * s, '#e8c95a'); }
  else { ctx.fillStyle = hat; ctx.beginPath(); ctx.arc(x, y - 54 * s, 9 * s, Math.PI, 0); ctx.fill(); ell(x, y - 54 * s, 12 * s, 2.6 * s, hat); }
}
function cat(x, y, s, c = '#e08a3c') {
  ell(x, y - 7 * s, 13 * s, 7.5 * s, c); circ(x + 12 * s, y - 13 * s, 6.5 * s, c);
  poly([[x + 7 * s, y - 18 * s], [x + 9 * s, y - 24 * s], [x + 12 * s, y - 18 * s]], c);
  poly([[x + 13 * s, y - 18 * s], [x + 16 * s, y - 24 * s], [x + 18 * s, y - 17 * s]], c);
  ctx.strokeStyle = c; ctx.lineWidth = 3.4 * s; ctx.beginPath(); ctx.arc(x - 14 * s, y - 12 * s, 8 * s, .4, 2.6); ctx.stroke();
  circ(x + 14.5 * s, y - 14 * s, 1 * s, INK); line(x - 4 * s, y - 13 * s, x - 4 * s, y - 4 * s, 'rgba(90,40,10,.5)', 2 * s); line(x + 2 * s, y - 14 * s, x + 2 * s, y - 4 * s, 'rgba(90,40,10,.5)', 2 * s);
  line(x - 8 * s, y - 2 * s, x - 8 * s, y, c, 3 * s); line(x + 7 * s, y - 2 * s, x + 7 * s, y, c, 3 * s);
}
function dog(x, y, s, c) {
  ell(x, y - 9 * s, 14 * s, 8 * s, c); circ(x + 14 * s, y - 15 * s, 7 * s, c);
  ell(x + 10 * s, y - 18 * s, 3.4 * s, 6 * s, c); ell(x + 20 * s, y - 12 * s, 5 * s, 3.4 * s, c);
  circ(x + 16 * s, y - 16 * s, 1.1 * s, INK); circ(x + 24 * s, y - 12 * s, 1.6 * s, INK);
  line(x - 13 * s, y - 13 * s, x - 20 * s, y - 20 * s, c, 3.4 * s);
  line(x - 9 * s, y - 3 * s, x - 9 * s, y, c, 3.4 * s); line(x + 9 * s, y - 3 * s, x + 9 * s, y, c, 3.4 * s);
  rect(x + 7 * s, y - 20 * s, 5 * s, 4 * s, '#b03a2e');
}
function tree(x, y, s, apples, leaf = '#3e7d3a') {
  rect(x - 3 * s, y - 34 * s, 6 * s, 34 * s, '#6b4630');
  circ(x, y - 52 * s, 24 * s, leaf); circ(x - 18 * s, y - 40 * s, 16 * s, leaf); circ(x + 18 * s, y - 40 * s, 16 * s, '#4c8f45');
  circ(x - 8 * s, y - 60 * s, 13 * s, '#57a04e');
  if (apples) for (const [dx, dy] of [[-14, -46], [4, -58], [15, -38], [-3, -40], [10, -52], [-18, -34]]) circ(x + dx * s, y + dy * s, 3 * s, '#d63b2f');
}
function lampPost(x, y, s, lit) {
  line(x, y, x, y - 52 * s, '#26343a', 4 * s); line(x - 8 * s, y, x + 8 * s, y, '#26343a', 4 * s);
  if (lit) { const g = ctx.createRadialGradient(x, y - 58 * s, 2, x, y - 58 * s, 30 * s); g.addColorStop(0, 'rgba(255,220,120,.85)'); g.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 58 * s, 30 * s, 0, 7); ctx.fill(); }
  rr(x - 7 * s, y - 68 * s, 14 * s, 18 * s, 3 * s); ctx.fillStyle = lit ? '#ffd970' : '#5a666c'; ctx.fill(); ctx.strokeStyle = '#26343a'; ctx.lineWidth = 2 * s; ctx.stroke();
  poly([[x - 9 * s, y - 68 * s], [x + 9 * s, y - 68 * s], [x, y - 77 * s]], '#26343a');
}
function barrel(x, y, s) { rr(x - 10 * s, y - 26 * s, 20 * s, 26 * s, 6 * s); ctx.fillStyle = '#8a5a34'; ctx.fill(); line(x - 10 * s, y - 18 * s, x + 10 * s, y - 18 * s, '#5e3b1f', 2.4 * s); line(x - 10 * s, y - 7 * s, x + 10 * s, y - 7 * s, '#5e3b1f', 2.4 * s); }
function crate(x, y, s) { // y = base, s = width
  rect(x - s / 2, y - s, s, s, '#a87448');
  ctx.strokeStyle = '#6b4630'; ctx.lineWidth = Math.max(1.6, s * .07); ctx.strokeRect(x - s / 2, y - s, s, s);
  line(x - s / 2, y - s, x + s / 2, y, '#6b4630', Math.max(1.4, s * .06));
  line(x + s / 2, y - s, x - s / 2, y, '#6b4630', Math.max(1.4, s * .06));
  line(x - s / 2, y - s / 2, x + s / 2, y - s / 2, 'rgba(107,70,48,.55)', Math.max(1.2, s * .05));
}
function basket(x, y, s) { // y = base
  poly([[x - 15 * s, y - 15 * s], [x + 15 * s, y - 15 * s], [x + 11 * s, y], [x - 11 * s, y]], '#b98a52');
  line(x - 14 * s, y - 9 * s, x + 14 * s, y - 9 * s, '#8a6238', 2 * s); line(x - 12.5 * s, y - 4 * s, x + 12.5 * s, y - 4 * s, '#8a6238', 2 * s);
  for (const [dx, c] of [[-9, '#d63b2f'], [-3, '#f2a03c'], [3, '#7ac74f'], [9, '#e8c95a']]) circ(x + dx * s, y - 16 * s, 4.4 * s, c);
}
function sack(x, y, s) {
  ell(x, y - 11 * s, 12 * s, 12 * s, '#c9b18a'); ell(x, y - 23 * s, 6 * s, 5 * s, '#b89a6e');
  line(x - 6 * s, y - 19 * s, x + 6 * s, y - 19 * s, '#8a6f45', 2.4 * s);
  ell(x - 4 * s, y - 13 * s, 4 * s, 6 * s, 'rgba(255,246,220,.5)');
}
function bunting(x1, y1, x2, y2, sag, u) {
  const cols = ['#d63b2f', '#ffd94d', '#2e7fa8', '#7ac74f', '#ff8ab0'];
  const pt = t => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + sag * 4 * t * (1 - t)];
  ctx.strokeStyle = 'rgba(70,45,20,.85)'; ctx.lineWidth = 1.8 * u; ctx.beginPath();
  for (let i = 0; i <= 32; i++) { const [px, py] = pt(i / 32); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.stroke();
  const n = Math.max(4, Math.round((x2 - x1) / (17 * u)));
  for (let i = 0; i < n; i++) {
    const t0 = (i + .12) / n, t1 = (i + .88) / n, tm = (i + .5) / n;
    const [ax, ay] = pt(t0), [bx, by] = pt(t1), [mx, my] = pt(tm);
    poly([[ax, ay], [bx, by], [mx, my + 13 * u]], cols[i % cols.length]);
  }
}
function grain(x, y, w, h, seed, dark = '90,60,30') {
  const r = rng(seed);
  for (let i = 0; i < 650; i++) {
    const px = x + r() * w, py = y + r() * h, a = .04 + r() * .07;
    ctx.fillStyle = r() > .5 ? `rgba(${dark},${a})` : `rgba(255,250,235,${a})`;
    ctx.fillRect(px, py, 1 + r() * 1.6, 1 + r() * 1.6);
  }
  const vg = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * .42, x + w / 2, y + h / 2, Math.max(w, h) * .78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(${dark},.15)`);
  ctx.fillStyle = vg; ctx.fillRect(x, y, w, h);
}

// ---------- harbour painting ----------
// Paints into box (x,y,w,h). `lie` = set of slot ids altered in this copy (empty = original).
const PALETTES = {
  harbour: { sky1: '#7ec8e8', sky2: '#d8f0e2', sun: '#ffd94d', hill: '#6fae7d', water: '#2e7fa8', water2: '#57b6cf', quay: '#d9b380', roof: ['#b5523c', '#8a4a6b', '#c96f3b', '#5b7fa6', '#a03d3d'] },
  winter: { sky1: '#a8c8e0', sky2: '#eef6fa', sun: '#fff3c4', hill: '#dfeaf0', water: '#7fb2c9', water2: '#b9dcea', quay: '#f2f6f8', roof: ['#7a8aa0', '#9a5a4a', '#6b7f9e', '#8a6b7a', '#5f7a8a'] },
  desert: { sky1: '#f2b96b', sky2: '#fdeec9', sun: '#ffdf6b', hill: '#e0aa6b', water: '#4fa8a0', water2: '#7fc9bd', quay: '#eecfa0', roof: ['#c96f3b', '#a85a3c', '#d98a4a', '#b5523c', '#8a6b4a'] },
  forest: { sky1: '#8fd0b8', sky2: '#e4f4d8', sun: '#ffe97a', hill: '#4c8f5a', water: '#3a8a7d', water2: '#63b39a', quay: '#c9d69a', roof: ['#6b8a3c', '#8a5a34', '#5b7fa6', '#a06b3c', '#7a4a5a'] },
  sunset: { sky1: '#e88a6b', sky2: '#fde3b8', sun: '#ffb84d', hill: '#8a6b8a', water: '#5a6ba8', water2: '#e89a7a', quay: '#d9a380', roof: ['#8a3d4a', '#6b4a7a', '#b5523c', '#4a5a8a', '#a03d3d'] },
};
function house(x, y, w, h, wall, roof, litWin, darkOne) {
  rect(x, y - h, w, h, wall);
  poly([[x - 4, y - h], [x + w + 4, y - h], [x + w / 2, y - h - w * .42]], roof);
  for (let i = 1; i <= 3; i++) { const t = i / 4, yy = y - h - w * .42 * t, half = (w / 2 + 4) * (1 - t); line(x + w / 2 - half, yy, x + w / 2 + half, yy, 'rgba(60,30,15,.30)', 1.5); }
  for (let i = -2; i <= 2; i++) line(x + w / 2 + i * w * .16, y - h - 2, x + w / 2 + i * w * .05, y - h - w * .38, 'rgba(60,30,15,.20)', 1.3);
  rect(x + w * .68, y - h - w * .30, w * .14, w * .30, '#9a8a7a'); // chimney base (smoke drawn by caller for one house)
  rect(x + w * .66, y - h - w * .33, w * .18, 4, '#7a6a58');
  if (w > 60) { rect(x + w * .13, y - h - w * .24, w * .11, w * .24, '#8a7a68'); rect(x + w * .115, y - h - w * .27, w * .14, 4, '#6e5f4e'); }
  const cols = Math.max(2, Math.round(w / 26)), rows = Math.max(2, Math.round(h / 34));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const wx = x + 7 + i * (w - 14) / cols, wy = y - h + 9 + j * (h - 16) / rows;
    const dark = darkOne && i === 1 && j === 0;
    rect(wx - 4, wy, 3.2, 14, roof); rect(wx + 11.8, wy, 3.2, 14, roof); // shutters
    rect(wx, wy, 11, 14, dark ? '#2c3540' : (litWin ? '#ffd970' : '#bfe3f2'));
    ctx.strokeStyle = 'rgba(60,40,20,.55)'; ctx.lineWidth = 1.2; ctx.strokeRect(wx, wy, 11, 14);
    line(wx + 5.5, wy, wx + 5.5, wy + 14, 'rgba(60,40,20,.45)', 1);
    if (j === rows - 1) { rect(wx - 2, wy + 14.5, 15, 4.5, '#6b4630'); for (let k = 0; k < 3; k++) circ(wx + 1.5 + k * 4.5, wy + 13.5, 2.1, ['#d63b2f', '#ff8ab0', '#ffd94d'][(i + k) % 3]); }
  }
  rr(x + w / 2 - 7, y - 24, 14, 24, 6); ctx.fillStyle = '#5e3b1f'; ctx.fill(); circ(x + w / 2 + 4, y - 12, 1.8, GILT2);
  rect(x + w / 2 - 11, y - 3, 22, 3, '#9a8a7a'); rect(x, y - 4, w, 4, 'rgba(120,95,70,.45)');
}
function boat(x, y, s, hull, sailC, patch) {
  poly([[x - 42 * s, y], [x + 42 * s, y], [x + 30 * s, y + 16 * s], [x - 30 * s, y + 16 * s]], hull);
  rect(x - 42 * s, y - 4 * s, 84 * s, 5 * s, '#6b4630');
  line(x, y - 4 * s, x, y - 62 * s, '#5e3b1f', 3.4 * s);
  poly([[x + 3 * s, y - 60 * s], [x + 3 * s, y - 8 * s], [x + 34 * s, y - 8 * s]], sailC);
  poly([[x - 3 * s, y - 56 * s], [x - 3 * s, y - 8 * s], [x - 26 * s, y - 8 * s]], sailC === '#ffffff' ? '#f2e4c8' : sailC);
  if (patch) { rr(x + 10 * s, y - 34 * s, 13 * s, 13 * s, 2 * s); ctx.fillStyle = '#d63b2f'; ctx.fill(); ctx.setLineDash([3, 3]); ctx.strokeStyle = '#7a1f16'; ctx.lineWidth = 1.6; ctx.strokeRect(x + 10 * s, y - 34 * s, 13 * s, 13 * s); ctx.setLineDash([]); }
  poly([[x, y - 62 * s], [x + 14 * s, y - 58 * s], [x, y - 53 * s]], '#d63b2f');
  circ(x - 16 * s, y + 7 * s, 3.4 * s, '#f6e8c8'); circ(x, y + 7 * s, 3.4 * s, '#f6e8c8'); circ(x + 16 * s, y + 7 * s, 3.4 * s, '#f6e8c8');
}
function stall(x, y, w, awnA, awnB, signTxt, goods) {
  rect(x, y - 34, w, 34, '#8a5a34'); rect(x + 4, y - 30, w - 8, 10, '#a87448');
  line(x + 4, y, x + 4, y - 62, '#5e3b1f', 4); line(x + w - 4, y, x + w - 4, y - 62, '#5e3b1f', 4);
  for (let i = 0; i < 6; i++) poly([[x - 4 + i * (w + 8) / 6, y - 62], [x - 4 + (i + 1) * (w + 8) / 6, y - 62], [x + 2 + (i + 1) * (w + 8) / 6 - 6, y - 44], [x + 2 + i * (w + 8) / 6 - 6, y - 44]], i % 2 ? awnA : awnB);
  for (let i = 0; i < 12; i++) circ(x - 1 + i * (w + 2) / 11, y - 43, 4.6, i % 2 ? awnA : awnB);
  for (let i = 0; i < 7; i++) circ(x + 10 + i * (w - 18) / 6, y - 24 + (i % 2) * 5, 5.5, goods[i % goods.length]);
  for (let i = 0; i < 6; i++) circ(x + 14 + i * (w - 26) / 5, y - 14, 4.6, goods[(i + 1) % goods.length]);
  crate(x + w - 9, y + 1, 17); basket(x + 11, y + 1, .62);
  if (signTxt) { rr(x + w / 2 - 26, y - 84, 52, 19, 4); ctx.fillStyle = '#f6e8c8'; ctx.fill(); ctx.strokeStyle = '#5e3b1f'; ctx.lineWidth = 2; ctx.stroke();
  text(signTxt, x + w / 2, y - 74, 14, '#5e3b1f', 'center'); }
}
function drawHarbour(x, y, w, h, lie, theme = 'harbour', seedN = 61) {
  const P = PALETTES[theme] || PALETTES.harbour;
  const u = w / 600, v = h / 600; const X = n => x + n * w, Y = n => y + n * h;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, Y(.55)); g.addColorStop(0, P.sky1); g.addColorStop(1, P.sky2);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h * .58);
  { const rs = rng(seedN * 17 + 1); for (let i = 0; i < 30; i++) { const sx2 = x + rs() * w, sy2 = y + rs() * h * .36; line(sx2, sy2, sx2 + (28 + rs() * 55) * u, sy2, 'rgba(255,255,255,.16)', 3.2 * u); } }
  // sun + rays
  const sx = X(.845), sy = Y(.115);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; line(sx + Math.cos(a) * 34 * u, sy + Math.sin(a) * 34 * u, sx + Math.cos(a) * 46 * u, sy + Math.sin(a) * 46 * u, P.sun, 4 * u); }
  circ(sx, sy, 30 * u, P.sun); circ(sx - 9 * u, sy - 3 * u, 2.6 * u, '#b8860b'); circ(sx + 9 * u, sy - 3 * u, 2.6 * u, '#b8860b');
  ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2.4 * u; ctx.beginPath(); ctx.arc(sx, sy + 4 * u, 11 * u, .3, Math.PI - .3); ctx.stroke();
  cloud(X(.30), Y(.09), u); cloud(X(.13), Y(.075), .7 * u); bird(X(.24), Y(.16), .85 * u); bird(X(.60), Y(.20), .75 * u);
  poly([[X(.385), Y(.045)], [X(.415), Y(.085)], [X(.385), Y(.125)], [X(.355), Y(.085)]], '#d63b2f'); poly([[X(.385), Y(.045)], [X(.415), Y(.085)], [X(.385), Y(.085)]], '#ffd94d'); ctx.strokeStyle = 'rgba(60,40,20,.6)'; ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(X(.385), Y(.125)); ctx.quadraticCurveTo(X(.36), Y(.30), X(.355), Y(.60)); ctx.stroke(); cloud(X(.58), Y(.065), .8 * u); cloud(X(.70), Y(.17), .65 * u);
  bird(X(.42), Y(.14), u); bird(X(.50), Y(.105), .8 * u); bird(X(.66), Y(.13), .9 * u);
  cloud(X(.52), Y(.055), .5 * u); cloud(X(.06), Y(.21), .55 * u); cloud(X(.68), Y(.06), .48 * u);
  cloud(X(.955), Y(.30), .5 * u); cloud(X(.20), Y(.225), .45 * u); cloud(X(.90), Y(.055), .42 * u);
  bird(X(.18), Y(.27), .6 * u); bird(X(.55), Y(.175), .65 * u); bird(X(.955), Y(.46), .6 * u); bird(X(.33), Y(.19), .55 * u);
  if (!lie.has('bird')) bird(X(.775), Y(.135), 1.15 * u);
  // hills (far layer, main layer, distant town rooftops in the gaps, hill trees)
  ctx.globalAlpha = .5;
  poly([[x, Y(.40)], [X(.12), Y(.27)], [X(.30), Y(.36)], [X(.48), Y(.26)], [X(.66), Y(.35)], [X(.82), Y(.27)], [X(1), Y(.37)], [X(1), Y(.46)], [x, Y(.46)]], P.hill);
  ctx.globalAlpha = 1;
  poly([[x, Y(.42)], [X(.18), Y(.30)], [X(.38), Y(.40)], [X(.55), Y(.31)], [X(.74), Y(.40)], [X(.90), Y(.32)], [X(1), Y(.40)], [X(1), Y(.46)], [x, Y(.46)]], P.hill);
  { const rt = rng(seedN * 23 + 2); for (let i = 0; i < 80; i++) circ(x + rt() * w, Y(.40) + rt() * h * .055, (2 + rt() * 2.4) * u, 'rgba(35,85,45,.5)'); }
  for (const [tx, tw, th] of [[.165, 30, 52], [.315, 26, 44], [.468, 28, 56], [.568, 24, 46], [.70, 28, 50]]) {
    rect(X(tx), Y(.445) - th * v, tw * u, th * v, 'rgba(75,115,125,.55)');
    poly([[X(tx) - 3 * u, Y(.445) - th * v], [X(tx) + tw * u + 3 * u, Y(.445) - th * v], [X(tx) + tw * u / 2, Y(.445) - th * v - 13 * v]], 'rgba(60,90,105,.6)');
    rect(X(tx) + 6 * u, Y(.445) - th * v + 10 * v, 5 * u, 7 * v, 'rgba(255,240,200,.85)');
    rect(X(tx) + tw * u - 11 * u, Y(.445) - th * v + 20 * v, 5 * u, 7 * v, 'rgba(255,240,200,.7)');
  }
  // lighthouse (left, on pier)
  const lx = X(.115), lbase = Y(.565);
  poly([[lx - 52 * u, lbase], [lx + 52 * u, lbase], [lx + 34 * u, Y(.50)], [lx - 34 * u, Y(.50)]], '#8a7a68');
  const stripes = lie.has('stripes') ? 3 : 4, lhTop = Y(.205), lhH = lbase - 18 * v - lhTop;
  for (let i = 0; i < stripes; i++) {
    const t0 = i / stripes, t1 = (i + 1) / stripes;
    const w0 = (30 - 9 * t0) * u, w1 = (30 - 9 * t1) * u;
    poly([[lx - w0, lbase - 18 * v - lhH * t0], [lx + w0, lbase - 18 * v - lhH * t0], [lx + w1, lbase - 18 * v - lhH * t1], [lx - w1, lbase - 18 * v - lhH * t1]], i % 2 ? '#f6f0e0' : '#c23b2e');
  }
  rect(lx - 24 * u, lhTop - 8 * v, 48 * u, 10 * v, '#33475b');
  rr(lx - 15 * u, lhTop - 34 * v, 30 * u, 27 * v, 4 * u); ctx.fillStyle = '#ffd970'; ctx.fill(); ctx.strokeStyle = '#33475b'; ctx.lineWidth = 2.4 * u; ctx.stroke();
  poly([[lx - 20 * u, lhTop - 34 * v], [lx + 20 * u, lhTop - 34 * v], [lx, lhTop - 54 * v]], '#c23b2e');
  line(lx, lhTop - 54 * v, lx, lhTop - 66 * v, '#33475b', 3 * u);
  if (lie.has('flag')) poly([[lx, lhTop - 66 * v], [lx - 34 * u, lhTop - 59 * v], [lx, lhTop - 51 * v]], '#2e7fa8');
  else poly([[lx, lhTop - 66 * v], [lx + 34 * u, lhTop - 59 * v], [lx, lhTop - 51 * v]], '#2e7fa8');
  line(lx - 27 * u, lhTop - 3 * v, lx + 27 * u, lhTop - 3 * v, '#33475b', 2.2 * u);
  for (let i = -3; i <= 3; i++) line(lx + i * 8 * u, lhTop - 3 * v, lx + i * 8 * u, lhTop + 6 * v, '#33475b', 1.6 * u);
  rr(lx - 5 * u, Y(.37), 10 * u, 14 * v, 4 * u); ctx.fillStyle = '#33475b'; ctx.fill();
  rr(lx - 5 * u, Y(.455), 10 * u, 14 * v, 4 * u); ctx.fillStyle = '#33475b'; ctx.fill();
  rr(lx - 8 * u, lbase - 46 * v, 16 * u, 28 * v, 7 * u); ctx.fillStyle = '#33475b'; ctx.fill();
  // church + clock
  const cx = X(.515), cbase = Y(.565);
  rect(cx - 34 * u, Y(.40), 68 * u, cbase - Y(.40), '#e8dcc0');
  poly([[cx - 40 * u, Y(.40)], [cx + 40 * u, Y(.40)], [cx, Y(.345)]], '#5b7fa6');
  rect(cx - 17 * u, Y(.27), 34 * u, Y(.40) - Y(.27), '#f0e4c8');
  poly([[cx - 22 * u, Y(.27)], [cx + 22 * u, Y(.27)], [cx, Y(.165)]], '#33475b');
  circ(cx, Y(.155), 4.5 * u, GILT2); line(cx, Y(.165), cx, Y(.14), GILT, 2.4 * u);
  circ(cx, Y(.315), 15 * u, '#fffaf0'); ctx.strokeStyle = '#5e3b1f'; ctx.lineWidth = 2.6 * u; ctx.beginPath(); ctx.arc(cx, Y(.315), 15 * u, 0, 7); ctx.stroke();
  const ha = lie.has('clock') ? -0.6 : -2.2, ma = lie.has('clock') ? 2.4 : 0.5;
  line(cx, Y(.315), cx + Math.cos(ha) * 9 * u, Y(.315) + Math.sin(ha) * 9 * u, INK, 2.6 * u);
  line(cx, Y(.315), cx + Math.cos(ma) * 12 * u, Y(.315) + Math.sin(ma) * 12 * u, INK, 2 * u);
  line(cx - 31 * u, Y(.565), cx - 31 * u, Y(.43), 'rgba(120,95,70,.6)', 3 * u);
  line(cx + 31 * u, Y(.565), cx + 31 * u, Y(.43), 'rgba(120,95,70,.6)', 3 * u);
  circ(cx, Y(.418), 9 * u, '#7ad0e8'); ctx.strokeStyle = '#5e3b1f'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.arc(cx, Y(.418), 9 * u, 0, 7); ctx.stroke();
  line(cx - 9 * u, Y(.418), cx + 9 * u, Y(.418), '#5e3b1f', 1.4 * u); line(cx, Y(.418) - 9 * u, cx, Y(.418) + 9 * u, '#5e3b1f', 1.4 * u);
  rr(cx - 9 * u, Y(.44), 18 * u, 30 * v, 9 * u); ctx.fillStyle = '#7a4a8a'; ctx.fill();
  rr(cx - 26 * u, Y(.475), 13 * u, 24 * v, 6 * u); ctx.fillStyle = '#ffd970'; ctx.fill();
  rr(cx + 13 * u, Y(.475), 13 * u, 24 * v, 6 * u); ctx.fillStyle = '#ffd970'; ctx.fill();
  // windmill (right back)
  const wx = X(.855), wbase = Y(.565);
  poly([[wx - 30 * u, wbase], [wx + 30 * u, wbase], [wx + 17 * u, Y(.33)], [wx - 17 * u, Y(.33)]], '#e0cfa8');
  line(wx - 19.8 * u, Y(.38), wx + 19.8 * u, Y(.38), 'rgba(140,110,70,.55)', 1.8 * u);
  line(wx - 24.2 * u, Y(.46), wx + 24.2 * u, Y(.46), 'rgba(140,110,70,.55)', 1.8 * u);
  line(wx - 28 * u, Y(.53), wx + 28 * u, Y(.53), 'rgba(140,110,70,.55)', 1.8 * u);
  rect(wx - 6 * u, Y(.465), 12 * u, 14 * v, '#ffd970'); ctx.strokeStyle = 'rgba(60,40,20,.55)'; ctx.lineWidth = 1.2 * u; ctx.strokeRect(wx - 6 * u, Y(.465), 12 * u, 14 * v);
  poly([[wx - 22 * u, Y(.33)], [wx + 22 * u, Y(.33)], [wx, Y(.265)]], '#8a5a34');
  rr(wx - 8 * u, wbase - 34 * v, 16 * u, 34 * v, 7 * u); ctx.fillStyle = '#5e3b1f'; ctx.fill();
  rect(wx - 7 * u, Y(.40), 14 * u, 16 * v, '#ffd970');
  const blades = lie.has('blades') ? 3 : 4, bcx = wx, bcy = Y(.30);
  for (let i = 0; i < blades; i++) {
    const a = -0.7 + i * Math.PI / 2;
    const ex = bcx + Math.cos(a) * 62 * u, ey = bcy + Math.sin(a) * 62 * u;
    line(bcx, bcy, ex, ey, '#5e3b1f', 4 * u);
    const px = -Math.sin(a), py = Math.cos(a);
    poly([[bcx + Math.cos(a) * 18 * u, bcy + Math.sin(a) * 18 * u], [ex, ey], [ex + px * 15 * u, ey + py * 15 * u], [bcx + Math.cos(a) * 18 * u + px * 15 * u, bcy + Math.sin(a) * 18 * u + py * 15 * u]], 'rgba(246,232,200,.92)');
  }
  circ(bcx, bcy, 6 * u, '#5e3b1f');
  // houses row
  const houseY = Y(.565);
  house(X(.185), houseY, 74 * u, 108 * v, '#f2d8a8', P.roof[0], false, false);
  house(X(.325), houseY, 82 * u, 128 * v, '#f6e8c8', P.roof[1], true, lie.has('window'));
  house(X(.575), houseY, 78 * u, 116 * v, '#d8e8d0', P.roof[2], false, false);
  house(X(.705), houseY, 70 * u, 100 * v, '#f2c8b8', P.roof[3], true, false);
  // chimney smoke over house at .575 (chimney ~x .595+.05)
  if (!lie.has('smoke')) for (let i = 0; i < 4; i++) ell(X(.628) + i * 9 * u, Y(.345) - i * 17 * v, (9 + i * 3.4) * u, (7 + i * 2.4) * u, 'rgba(255,255,255,.85)');
  // quay
  rect(x, Y(.565), w, Y(.725) - Y(.565), P.quay);
  for (let i = 0; i < 14; i++) line(X(i / 14), Y(.725), X(i / 14 + .03), Y(.565), 'rgba(120,85,45,.28)', 2 * u);
  line(x, Y(.645), X(1), Y(.645), 'rgba(120,85,45,.35)', 2 * u);
  // market stalls
  stall(X(.145), Y(.705), 92 * u, lie.has('awning') ? '#2e7fa8' : '#c23b2e', '#f6e8c8', lie.has('sign') ? 'F1SH' : 'FISH', ['#7fb6cf', '#57b6cf', '#a8d8e8']);
  stall(X(.615), Y(.705), 92 * u, '#3e7d3a', '#f6e8c8', 'FRUIT', ['#d63b2f', '#f2a03c', '#7ac74f', '#e8c95a']);
  // tree + lamp + barrels
  tree(X(.925), Y(.705), 1.55 * u, !lie.has('apples'));
  lampPost(X(.885), Y(.705), u, !lie.has('lamp'));
  barrel(X(.505), Y(.705), u); if (lie.has('barrel')) barrel(X(.545), Y(.705), u);
  barrel(X(.955), Y(.705), .85 * u);
  bunting(X(.055), Y(.578), X(.148), Y(.568), 7 * v, u);
  bunting(X(.302), Y(.568), X(.612), Y(.568), 10 * v, u);
  crate(X(.315), Y(.71), 24 * u); crate(X(.317), Y(.71) - 24 * u, 19 * u);
  crate(X(.597), Y(.712), 22 * u); basket(X(.16), Y(.715), .85 * u);
  sack(X(.028), Y(.712), u); sack(X(.045), Y(.714), .78 * u);
  // townsfolk (named in log / dialogue elsewhere)
  person(X(.12), Y(.71), .7 * u, '#e8a03c', '#c23b2e', '#8a5a3c', 1);
  person(X(.525), Y(.715), .72 * u, '#d97a2e', '#2e7fa8', '#f2c49b', 2);
  person(X(.355), Y(.705), u, '#2e7fa8', lie.has('hat') ? '#d63b2f' : '#e8c95a', '#f2c49b', 0);
  person(X(.425), Y(.71), .92 * u, '#a03d6b', '#f6e8c8', '#c98a5e', 2);
  person(X(.565), Y(.71), .8 * u, '#3e7d3a', '#c96f3b', '#f2c49b', 1);
  person(X(.775), Y(.71), .95 * u, '#5b4a8a', '#ffd970', '#8a5a3c', 0);
  person(X(.065), Y(.705), .9 * u, '#b5523c', '#33475b', '#f2c49b', 2);
  if (!lie.has('cat')) cat(X(.83), Y(.705), u);
  dog(X(.475), Y(.715), .9 * u, lie.has('dog') ? '#f0ead8' : '#8a5a34');
  // water
  const wg = ctx.createLinearGradient(0, Y(.725), 0, Y(1)); wg.addColorStop(0, P.water2); wg.addColorStop(1, P.water);
  ctx.fillStyle = wg; ctx.fillRect(x, Y(.725), w, h * .275);
  for (let i = 0; i < 24; i++) ell(X(i / 24 + .02), Y(.732), 14 * u, 4 * v, 'rgba(255,255,255,.35)');
  { const rp = rng(seedN * 41 + 4); for (let i = 0; i < 16; i++) ell(x + rp() * w, Y(.75) + rp() * h * .22, (26 + rp() * 44) * u, (5 + rp() * 6) * v, 'rgba(18,68,98,.20)'); }
  const r = rng(seedN * 31 + 7);
  for (let i = 0; i < 84; i++) { const wx2 = x + r() * w, wy2 = Y(.74) + r() * h * .24; line(wx2, wy2, wx2 + (14 + r() * 26) * u, wy2, 'rgba(255,255,255,.5)', 2.2 * u); }
  for (const [rx, rc] of [[.22, '242,216,168'], [.385, '246,232,200'], [.515, '240,228,200'], [.65, '216,232,208']])
    for (let i = 0; i < 6; i++) line(X(rx) - (15 - i * 1.4) * u + (i % 2) * 6 * u, Y(.748) + i * 16 * v, X(rx) + (15 - i * 1.4) * u + (i % 2) * 6 * u, Y(.748) + i * 16 * v, `rgba(${rc},.42)`, 3.6 * u);
  if (!lie.has('reflection')) for (let i = 0; i < 7; i++) line(X(.835) - (16 - i) * u + (i % 2) * 8 * u, Y(.755) + i * 15 * v, X(.835) + (16 - i) * u + (i % 2) * 8 * u, Y(.755) + i * 15 * v, 'rgba(255,217,77,.75)', 4 * u);
  boat(X(.285), Y(.845), u, '#2e7fa8', '#ffffff', lie.has('sailpatch'));
  boat(X(.665), Y(.885), .85 * u, lie.has('hull') ? '#a03d6b' : '#c23b2e', '#f2e4c8', false);
  boat(X(.475), Y(.79), .55 * u, '#3e7d3a', '#ffffff', false);
  boat(X(.115), Y(.925), .6 * u, '#8a4a6b', '#ffffff', false);
  boat(X(.60), Y(.805), .45 * u, '#7a4a8a', '#ffffff', false);
  boat(X(.052), Y(.785), .34 * u, '#b5523c', '#f2e4c8', false);
  person(X(.638), Y(.878), .52 * u, '#c23b2e', '#ffd94d', '#f2c49b', 0);
  person(X(.10), Y(.918), .45 * u, '#2e7fa8', '#f6e8c8', '#8a5a3c', 2);
  for (let i = 0; i < 6; i++) line(X(.115) - (14 - i * 1.6) * u, Y(.765) + i * 16 * v, X(.115) + (14 - i * 1.6) * u, Y(.765) + i * 16 * v, i % 2 ? 'rgba(246,240,224,.55)' : 'rgba(194,59,46,.55)', 4 * u);
  for (const [dx, dy] of [[.40, .93], [.45, .955], [.90, .78]]) { ell(X(dx), Y(dy), 13 * u, 7 * u, '#ffffff'); circ(X(dx) + 11 * u, Y(dy) - 6 * u, 5.5 * u, '#ffffff'); poly([[X(dx) + 15 * u, Y(dy) - 6 * u], [X(dx) + 23 * u, Y(dy) - 3 * u], [X(dx) + 15 * u, Y(dy) - 1 * u]], '#f2a03c'); circ(X(dx) + 12 * u, Y(dy) - 7 * u, 1.2 * u, INK); }
  poly([[X(.575), Y(.955)], [X(.595), Y(.955)], [X(.585), Y(.905)]], '#d63b2f'); rect(X(.578), Y(.93), 14 * u, 5 * v, '#ffffff'); circ(X(.585), Y(.90), 3.4 * u, '#ffd94d');
  // pier posts + gulls on posts
  for (const px of [.06, .94]) { rect(X(px) - 4 * u, Y(.725), 8 * u, 44 * v, '#6b4630'); ell(X(px), Y(.715), 11 * u, 7 * u, '#ffffff'); circ(X(px) + 10 * u, Y(.705), 5 * u, '#ffffff'); poly([[X(px) + 14 * u, Y(.705)], [X(px) + 22 * u, Y(.71)], [X(px) + 14 * u, Y(.715)]], '#f2a03c'); circ(X(px) + 11 * u, Y(.703), 1.2 * u, INK); }
  if (theme === 'winter') { const r2 = rng(99); for (let i = 0; i < 90; i++) circ(x + r2() * w, y + r2() * h * .7, 2.2 * u, 'rgba(255,255,255,.9)'); }
  grain(x, y, w, h, seedN * 101 + 3);
  ctx.restore();
}

// ---------- lantern-festival night painting ----------
function lantern(x, y, s, c, lit = true) {
  line(x, y - 16 * s, x, y - 8 * s, '#2a1c10', 2 * s);
  if (lit) { const g = ctx.createRadialGradient(x, y, 2, x, y, 34 * s); g.addColorStop(0, 'rgba(255,200,90,.55)'); g.addColorStop(1, 'rgba(255,200,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 34 * s, 0, 7); ctx.fill(); }
  ell(x, y, 13 * s, 16 * s, lit ? c : '#4a4a55');
  ctx.strokeStyle = 'rgba(90,30,20,.6)'; ctx.lineWidth = 1.4 * s;
  for (const k of [-.55, 0, .55]) { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(13 * k) * s + 1, 16 * s, 0, 0, 7); ctx.stroke(); }
  rect(x - 6 * s, y - 19 * s, 12 * s, 4 * s, '#8a5a34'); rect(x - 6 * s, y + 15 * s, 12 * s, 4 * s, '#8a5a34');
  line(x, y + 19 * s, x, y + 28 * s, '#d63b2f', 2.4 * s);
}
function firework(x, y, s, c) {
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; line(x + Math.cos(a) * 10 * s, y + Math.sin(a) * 10 * s, x + Math.cos(a) * 34 * s, y + Math.sin(a) * 34 * s, c, 2.6 * s); circ(x + Math.cos(a) * 38 * s, y + Math.sin(a) * 38 * s, 2.6 * s, c); }
  circ(x, y, 4 * s, '#fff3c4');
}
function drawNight(x, y, w, h, lie, seedN = 97) {
  const u = w / 600, v = h / 600; const X = n => x + n * w, Y = n => y + n * h;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, Y(.6)); g.addColorStop(0, '#1b2450'); g.addColorStop(1, '#4a3a6b');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h * .62);
  const r = rng(seedN * 13 + 5);
  for (let i = 0; i < 80; i++) circ(x + r() * w, y + r() * h * .42, (1 + r() * 1.6) * u, 'rgba(255,243,196,.9)');
  // moon (mirrored lie flips crescent)
  const mx = X(.855), my = Y(.14);
  circ(mx, my, 30 * u, '#f6e8c8'); circ(mx + (lie.has('nmoon') ? -14 : 14) * u, my - 6 * u, 25 * u, '#232c5c');
  circ(mx - 12 * u, my + 12 * u, 4 * u, 'rgba(180,160,110,.5)');
  if (!lie.has('nfire')) firework(X(.16), Y(.15), u, '#ff8ab0');
  firework(X(.42), Y(.11), .8 * u, '#7ad0e8'); firework(X(.66), Y(.19), .65 * u, '#ffd94d');
  // rooftops silhouette + lit windows
  const roofs = [[.02, .30, .16], [.16, .26, .14], [.30, .32, .15], [.44, .27, .14], [.57, .31, .15], [.71, .26, .14], [.84, .30, .15]];
  for (const [rx, ry, rw] of roofs) {
    rect(X(rx), Y(ry), rw * w, Y(.565) - Y(ry), '#2c2a4a');
    poly([[X(rx) - 5 * u, Y(ry)], [X(rx + rw) + 5 * u, Y(ry)], [X(rx + rw / 2), Y(ry) - 34 * v]], '#1e1c38');
    const rr2 = rng(Math.floor(rx * 1000) + seedN);
    for (let i = 0; i < 11; i++) rect(X(rx) + 8 * u + rr2() * (rw * w - 22 * u), Y(ry) + 12 * v + rr2() * (Y(.55) - Y(ry) - 30 * v), 10 * u, 13 * v, rr2() > .3 ? '#ffd970' : '#3a3a5c');
    rect(X(rx + rw * .68), Y(ry) - 30 * v, 10 * u, 22 * v, '#232040');
    ell(X(rx + rw * .68) + 8 * u, Y(ry) - 38 * v, 8 * u, 5.5 * u, 'rgba(220,225,245,.5)'); ell(X(rx + rw * .68) + 16 * u, Y(ry) - 48 * v, 11 * u, 7 * u, 'rgba(220,225,245,.38)');
  }
  // door slot on centre house
  rect(X(.482), Y(.43), 66 * u, Y(.565) - Y(.43), '#3a3860'); poly([[X(.482) - 5 * u, Y(.43)], [X(.482) + 71 * u, Y(.43)], [X(.515), Y(.385)]], '#232040');
  rect(X(.49), Y(.455), 11 * u, 14 * v, '#ffd970'); rect(X(.545), Y(.455), 11 * u, 14 * v, '#ffd970');
  rr(X(.50), Y(.475), 30 * u, Y(.565) - Y(.475), 12 * u); ctx.fillStyle = lie.has('ndoor') ? '#ffd970' : '#7a4a2a'; ctx.fill(); circ(X(.524), Y(.525), 2.4 * u, GILT2);
  if (lie.has('ndoor')) poly([[X(.50), Y(.475)], [X(.475), Y(.50)], [X(.475), Y(.565)], [X(.50), Y(.565)]], '#8a5a34');
  // lantern strings (catenary-ish arcs) — bulb slot at .55,.235 on middle string
  const strings = [[.02, .20, .98, .20, .10], [.02, .34, .98, .34, .09]];
  const bulbCols = ['#ff6b5a', '#ffd94d', '#7ad0e8', '#ff8ab0', '#7ac74f', '#f2a03c'];
  strings.forEach(([x1, y1, x2, y2, sag], si) => {
    ctx.strokeStyle = 'rgba(20,14,30,.9)'; ctx.lineWidth = 2.2 * u; ctx.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40, px = X(x1 + (x2 - x1) * t), py = Y(y1 + sag * 4 * t * (1 - t)); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    for (let i = 1; i < 12; i++) {
      const t = i / 12, px = X(x1 + (x2 - x1) * t), py = Y(y1 + sag * 4 * t * (1 - t));
      if (si === 0 && i === 6 && lie.has('nbulb')) continue;
      const big = si === 0 && i === 3; // hero lantern slot .30,.30 approx (t=.25 -> x .26) adjusted below
      lantern(px, py + 20 * v, (si ? .62 : .8) * u, bulbCols[(i + si * 3) % 6], !(si === 0 && i === 3 && lie.has('nlantern')));
    }
  });
  // ground / quay
  rect(x, Y(.565), w, Y(.725) - Y(.565), '#4a3a52');
  for (let i = 0; i < 12; i++) ell(X(.06 + i * .08), Y(.70), 26 * u, 7 * v, 'rgba(255,217,112,.16)');
  // stalls
  stall(X(.115), Y(.705), 96 * u, '#7a3a6b', '#f6e8c8', lie.has('nsign') ? 'TE4' : 'TEA', ['#ffd94d', '#ff8ab0', '#7ad0e8']);
  stall(X(.755), Y(.705), 96 * u, lie.has('nawning') ? '#2e7fa8' : '#c23b2e', '#f6e8c8', 'CAKE', ['#f6e8c8', '#ff8ab0', '#d63b2f']);
  lantern(X(.10), Y(.60), .8 * u, '#ff6b5a'); lantern(X(.93), Y(.60), .8 * u, '#ffd94d');
  // crowd
  person(X(.30), Y(.71), u, '#c23b2e', '#ffd94d', '#f2c49b', 1);
  if (lie.has('nshadow')) ell(X(.325), Y(.712), 20 * u, 5 * v, 'rgba(0,0,0,.45)'); else ell(X(.275), Y(.712), 20 * u, 5 * v, 'rgba(0,0,0,.45)');
  person(X(.425), Y(.71), u, '#2e7fa8', lie.has('nhat') ? '#7ac74f' : '#d63b2f', '#c98a5e', 0);
  person(X(.545), Y(.715), .92 * u, '#e8a03c', '#5b4a8a', '#f2c49b', 2);
  person(X(.645), Y(.71), .85 * u, '#3e7d3a', '#f6e8c8', '#8a5a3c', 1);
  if (!lie.has('ncat')) cat(X(.72), Y(.705), u, '#e08a3c');
  barrel(X(.06), Y(.705), u); barrel(X(.945), Y(.705), .9 * u);
  person(X(.255), Y(.715), .8 * u, '#7a3a6b', '#7ad0e8', '#f2c49b', 2);
  person(X(.60), Y(.715), .78 * u, '#a03d3d', '#ffd94d', '#c98a5e', 0);
  for (let i = 0; i < 9; i++) { const bx = X(.30 + i * .05), by = Y(.565) + Math.sin(i / 8 * Math.PI) * 12 * v; poly([[bx - 9 * u, by], [bx + 9 * u, by], [bx, by + 16 * v]], ['#ff6b5a', '#ffd94d', '#7ad0e8', '#7ac74f'][i % 4]); }
  // river + boats
  const wg = ctx.createLinearGradient(0, Y(.725), 0, Y(1)); wg.addColorStop(0, '#2c3a6b'); wg.addColorStop(1, '#1b2450');
  ctx.fillStyle = wg; ctx.fillRect(x, Y(.725), w, h * .275);
  const r3 = rng(seedN * 7 + 3);
  for (let i = 0; i < 40; i++) { const wx2 = x + r3() * w, wy2 = Y(.74) + r3() * h * .24; line(wx2, wy2, wx2 + (12 + r3() * 24) * u, wy2, 'rgba(168,200,240,.45)', 2.2 * u); }
  if (!lie.has('nrefl')) for (let i = 0; i < 6; i++) line(X(.30) - (15 - i) * u + (i % 2) * 7 * u, Y(.80) + i * 14 * v, X(.30) + (15 - i) * u + (i % 2) * 7 * u, Y(.80) + i * 14 * v, 'rgba(255,107,90,.7)', 4 * u);
  // lantern boat right (boat-lantern slot)
  boat(X(.665), Y(.875), .8 * u, '#5b3a6b', '#e8dcc0', false);
  lantern(X(.665), Y(.80), .85 * u, lie.has('nboatlamp') ? '#7ad0e8' : '#ff6b5a');
  boat(X(.30), Y(.845), .7 * u, '#7a3a2e', '#f2e4c8', false);
  boat(X(.48), Y(.925), .62 * u, '#3a5a7a', '#e8dcc0', false); lantern(X(.48), Y(.862), .62 * u, '#ffd94d');
  for (let i = 0; i < 6; i++) line(X(.855) - (15 - i * 1.7) * u + (i % 2) * 6 * u, Y(.765) + i * 15 * v, X(.855) + (15 - i * 1.7) * u + (i % 2) * 6 * u, Y(.765) + i * 15 * v, 'rgba(246,232,200,.55)', 3.6 * u);
  for (const [rx3, rc] of [[.16, '255,217,112'], [.80, '255,138,176']]) for (let i = 0; i < 5; i++) line(X(rx3) - (12 - i) * u, Y(.755) + i * 14 * v, X(rx3) + (12 - i) * u, Y(.755) + i * 14 * v, `rgba(${rc},.5)`, 3.4 * u);
  for (const [dx, dy] of [[.12, .93], [.17, .955]]) { ell(X(dx), Y(dy), 12 * u, 6.5 * u, '#d8dce8'); circ(X(dx) + 10 * u, Y(dy) - 5 * u, 5 * u, '#d8dce8'); poly([[X(dx) + 14 * u, Y(dy) - 5 * u], [X(dx) + 21 * u, Y(dy) - 2 * u], [X(dx) + 14 * u, Y(dy)]], '#f2a03c'); }
  lantern(X(.30), Y(.775), .7 * u, '#ff6b5a');
  grain(x, y, w, h, seedN * 101 + 5, '10,10,40');
  ctx.restore();
}
function drawScene(x, y, w, h, lie, theme, seedN) {
  if (theme === 'night') drawNight(x, y, w, h, lie, seedN);
  else drawHarbour(x, y, w, h, lie, theme, seedN);
}

// ---------- frame & big characters ----------
const PAINT = { x1: 14, x2: 650, y: 74, w: 616, h: 634, inset: 20 };
function inner(px) { return { x: px + PAINT.inset, y: PAINT.y + PAINT.inset, w: PAINT.w - PAINT.inset * 2, h: PAINT.h - PAINT.inset * 2 }; }
function drawFrame(px, label, sub) {
  const g = ctx.createLinearGradient(px, PAINT.y, px + PAINT.w, PAINT.y + PAINT.h);
  g.addColorStop(0, '#8a6a1a'); g.addColorStop(.25, '#e8c95a'); g.addColorStop(.55, '#a8842a'); g.addColorStop(.8, '#f0d878'); g.addColorStop(1, '#8a6a1a');
  rr(px, PAINT.y, PAINT.w, PAINT.h, 10); ctx.fillStyle = g; ctx.fill();
  rr(px + 8, PAINT.y + 8, PAINT.w - 16, PAINT.h - 16, 7); ctx.fillStyle = '#5e4510'; ctx.fill();
  const inn = inner(px); rect(inn.x - 3, inn.y - 3, inn.w + 6, inn.h + 6, '#2a1c10');
  // corner rosettes
  for (const [cx, cy] of [[px + 14, PAINT.y + 14], [px + PAINT.w - 14, PAINT.y + 14], [px + 14, PAINT.y + PAINT.h - 14], [px + PAINT.w - 14, PAINT.y + PAINT.h - 14]]) {
    circ(cx, cy, 8, '#7a5c14'); circ(cx, cy, 4.5, GILT2);
  }
  // plaque
  const pw = 300; rr(px + PAINT.w / 2 - pw / 2, PAINT.y - 4, pw, 34, 8);
  ctx.fillStyle = '#1d1206'; ctx.fill(); ctx.strokeStyle = GILT2; ctx.lineWidth = 2; ctx.stroke();
  text(label, px + PAINT.w / 2, PAINT.y + 9, 19, GILT2, 'center');
  text(sub, px + PAINT.w / 2, PAINT.y + 24, 10.5, '#d8c9a0', 'center', 'italic');
  return inn;
}
function ring(cx, cy, r, n, pulse = 0) {
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(cx, cy, r + pulse, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(122,31,22,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r + pulse + 4, 0, 7); ctx.stroke();
  circ(cx - r * .72, cy - r * .72, 13, '#b03a2e'); ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx - r * .72, cy - r * .72, 13, 0, 7); ctx.stroke();
  text(String(n), cx - r * .72, cy - r * .72 + 1, 15, '#fff', 'center', 'bold', 'Verdana,sans-serif');
}
function bigPerson(x, yFeet, s, coat, hat, skin, opts = {}) {
  // s = scale, height ~118*s. Returns head centre.
  line(x - 10 * s, yFeet, x - 8 * s, yFeet - 34 * s, '#2c2118', 10 * s);
  line(x + 10 * s, yFeet, x + 8 * s, yFeet - 34 * s, '#2c2118', 10 * s);
  ell(x - 11 * s, yFeet - 2 * s, 9 * s, 4 * s, '#1d1206'); ell(x + 11 * s, yFeet - 2 * s, 9 * s, 4 * s, '#1d1206');
  poly([[x - 19 * s, yFeet - 30 * s], [x + 19 * s, yFeet - 30 * s], [x + 15 * s, yFeet - 76 * s], [x - 15 * s, yFeet - 76 * s]], coat);
  rect(x - 15 * s, yFeet - 44 * s, 30 * s, 6 * s, 'rgba(0,0,0,.25)');
  if (opts.apron) poly([[x - 12 * s, yFeet - 32 * s], [x + 12 * s, yFeet - 32 * s], [x + 10 * s, yFeet - 72 * s], [x - 10 * s, yFeet - 72 * s]], '#e8dcc0');
  if (opts.scarf) { ell(x, yFeet - 76 * s, 13 * s, 6 * s, opts.scarf); }
  // arms
  if (opts.swab) { // right arm raised holding cotton swab
    line(x + 14 * s, yFeet - 72 * s, x + 30 * s, yFeet - 92 * s, coat, 9 * s);
    circ(x + 31 * s, yFeet - 93 * s, 5 * s, skin);
    line(x + 31 * s, yFeet - 93 * s, x + 44 * s, yFeet - 108 * s, '#c9a86b', 3.4 * s);
    ell(x + 46 * s, yFeet - 110 * s, 7 * s, 5 * s, '#ffffff');
    line(x - 14 * s, yFeet - 72 * s, x - 24 * s, yFeet - 48 * s, coat, 9 * s); circ(x - 24 * s, yFeet - 46 * s, 5 * s, skin);
    // solvent jar in left hand
    rr(x - 32 * s, yFeet - 44 * s, 15 * s, 18 * s, 3 * s); ctx.fillStyle = 'rgba(168,216,232,.85)'; ctx.fill(); ctx.strokeStyle = '#5a7a8a'; ctx.lineWidth = 1.6 * s; ctx.stroke();
  } else if (opts.lens) {
    line(x + 14 * s, yFeet - 72 * s, x + 28 * s, yFeet - 60 * s, coat, 9 * s); circ(x + 29 * s, yFeet - 59 * s, 5 * s, skin);
    line(x + 29 * s, yFeet - 59 * s, x + 40 * s, yFeet - 70 * s, '#5e3b1f', 4 * s);
    ctx.strokeStyle = GILT; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.arc(x + 48 * s, yFeet - 80 * s, 15 * s, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(200,230,245,.35)'; ctx.beginPath(); ctx.arc(x + 48 * s, yFeet - 80 * s, 13 * s, 0, 7); ctx.fill();
    line(x - 14 * s, yFeet - 72 * s, x - 23 * s, yFeet - 50 * s, coat, 9 * s); circ(x - 23 * s, yFeet - 48 * s, 5 * s, skin);
  } else {
    line(x - 14 * s, yFeet - 72 * s, x - 24 * s, yFeet - 50 * s, coat, 9 * s); circ(x - 24 * s, yFeet - 48 * s, 5 * s, skin);
    line(x + 14 * s, yFeet - 72 * s, x + 24 * s, yFeet - 50 * s, coat, 9 * s); circ(x + 24 * s, yFeet - 48 * s, 5 * s, skin);
  }
  const hy = yFeet - 92 * s;
  circ(x, hy, 16 * s, skin);
  if (opts.hair) { ctx.fillStyle = opts.hair; ctx.beginPath(); ctx.arc(x, hy - 3 * s, 16.5 * s, Math.PI * .95, Math.PI * 2.05); ctx.fill(); circ(x - 15 * s, hy + 6 * s, 6 * s, opts.hair); circ(x + 15 * s, hy + 6 * s, 6 * s, opts.hair); circ(x, hy - 17 * s, 7 * s, opts.hair); }
  circ(x - 5.5 * s, hy, 1.7 * s, INK); circ(x + 5.5 * s, hy, 1.7 * s, INK);
  if (opts.grin) { ctx.strokeStyle = '#7a3a1a'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.arc(x + 2 * s, hy + 6 * s, 6 * s, .1, Math.PI * .75); ctx.stroke(); }
  else { ctx.strokeStyle = '#8a4b2a'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.arc(x, hy + 5 * s, 6 * s, .3, Math.PI - .3); ctx.stroke(); }
  ell(x - 10 * s, hy + 5 * s, 3.4 * s, 2.2 * s, 'rgba(240,140,120,.55)'); ell(x + 10 * s, hy + 5 * s, 3.4 * s, 2.2 * s, 'rgba(240,140,120,.55)');
  if (opts.moustache) ell(x, hy + 6.5 * s, 8 * s, 3 * s, '#4a3423');
  if (hat) { ell(x, hy - 13 * s, 20 * s, 4.5 * s, hat); rr(x - 12 * s, hy - 27 * s, 24 * s, 15 * s, 5 * s); ctx.fillStyle = hat; ctx.fill(); rect(x - 12 * s, hy - 16 * s, 24 * s, 4 * s, GILT); }
  return { x, y: hy };
}
function speechBubble(x, y, w, lines, tailX, tailY) {
  const h = 22 + lines.length * 21;
  rr(x, y, w, h, 14); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
  poly([[tailX - 9, y + h - 4], [tailX + 11, y + h - 4], [tailX + 2, tailY]], '#fffaf0');
  line(tailX - 9, y + h - 4, tailX + 2, tailY, INK, 2.4); line(tailX + 11, y + h - 4, tailX + 2, tailY, INK, 2.4);
  lines.forEach((ln, i) => text(ln, x + w / 2, y + 22 + i * 21, 16.5, INK, 'center', 'bold'));
  return h;
}
function wallBg() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a4536'); g.addColorStop(1, WALL2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(201,162,39,.16)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) ctx.strokeRect(20 + i * 146, 8, 126, H - 16);
}
function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

// ---------- game state ----------
const S = {
  screen: 'play', painting: 60, diffs: [], found: new Set(), score: 0, streak: 0,
  timer: 120, restorerIn: 18, eraseCount: 0, popups: [], hintId: null, hintT: 0,
  lens: false, mouse: { x: 640, y: 400 }, reticle: { x: 320, y: 400 }, paused: false,
  over: null, message: '', msgT: 0, cleared: new Set(), stars: 164, totalFound: 669,
  shot: 0, shake: 0,
};
function themeOf(idx) { return THEMES[idx % 6]; }
function startPainting(idx, keepScore = true) {
  S.painting = idx; S.diffs = levelDiffs(idx); S.found = new Set();
  S.timer = 120; S.restorerIn = 18; S.over = null; S.hintId = null; S.popups = [];
  if (!keepScore) { S.score = 0; S.streak = 0; }
}
startPainting(60, false);

function drawHeader() {
  rect(0, 0, W, 66, 'rgba(6,24,18,.92)'); rect(0, 66, W, 3, GILT);
  text("THE RESTORER'S LIE", 18, 24, 31, GILT2, 'left');
  text('Circle every lie before the auction hammer falls — the restorer erases what you find.', 19, 51, 14.5, '#d8e8dc', 'left', 'italic');
  chip(706, 7, 148, 52, 'PAINTING', `${S.painting + 1} of 144`);
  chip(862, 7, 122, 52, 'AUCTION IN', fmtTime(S.timer), S.timer < 20 ? '#ff8a7a' : GILT2);
  chip(992, 7, 132, 52, 'SCORE', S.score.toLocaleString('en-US'));
  chip(1132, 7, 132, 52, `STREAK ×${Math.max(1, S.streak)}`, `${S.found.size} of 9 lies`, '#7ad0a8');
}
function drawPlay() {
  wallBg();
  const theme = themeOf(S.painting);
  const lie = new Set(S.diffs.map(d => d.id));
  const innL = drawFrame(PAINT.x1, 'THE ORIGINAL', '“Harbour Morning” · E. Marlow, 1897');
  const innR = drawFrame(PAINT.x2, 'THE FORGERY', 'same hand? · Tomas swears it is');
  drawScene(innL.x, innL.y, innL.w, innL.h, new Set(), theme, S.painting + 1);
  drawScene(innR.x, innR.y, innR.w, innR.h, lie, theme, S.painting + 1);
  const sigC = theme === 'night' ? 'rgba(246,232,200,.85)' : 'rgba(60,35,15,.85)';
  text('E. Marlow 1897', innL.x + innL.w - 12, innL.y + innL.h - 16, 15, sigC, 'right', 'italic');
  text('E. Marlow 1897', innR.x + innR.w - 12, innR.y + innR.h - 16, 15, sigC, 'right', 'italic');
  // magnifying lens (night shot / L toggle): zoomed redraw inside circle
  if (S.lens) {
    const lx = S.mouse.x, ly = S.mouse.y, lr = 64;
    ctx.save(); ctx.beginPath(); ctx.arc(lx, ly, lr, 0, 7); ctx.clip();
    const src = lx > 640 ? innR : innL;
    const fx = (lx - src.x) / src.w, fy = (ly - src.y) / src.h, zoom = 2.1;
    ctx.translate(lx, ly); ctx.scale(zoom, zoom); ctx.translate(-(src.x + fx * src.w), -(src.y + fy * src.h));
    drawScene(src.x, src.y, src.w, src.h, lx > 640 ? lie : new Set(), theme, S.painting + 1);
    ctx.restore();
    ctx.strokeStyle = GILT; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,250,240,.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lx, ly, lr - 6, 0, 7); ctx.stroke();
    line(lx + lr * .72, ly + lr * .72, lx + lr * 1.25, ly + lr * 1.25, '#5e3b1f', 13);
  }
  // found rings in BOTH paintings
  S.diffs.forEach((d, i) => {
    if (!S.found.has(d.id)) return;
    const r = d.r * innL.w;
    ring(innL.x + d.x * innL.w, innL.y + d.y * innL.h, r, i + 1);
    ring(innR.x + d.x * innR.w, innR.y + d.y * innR.h, r, i + 1);
  });
  if (S.hintId && S.hintT > 0) {
    const d = S.diffs.find(q => q.id === S.hintId);
    if (d) { const p = 6 + Math.sin(S.hintT * 10) * 5; ring(innR.x + d.x * innR.w, innR.y + d.y * innR.h, d.r * innR.w + 8, '?', p); }
  }
  // popups
  for (const p of S.popups) text(p.txt, p.x, p.y, 30, p.c, 'center', 'bold', 'Verdana,sans-serif');
  drawHeader();
  // bottom strip: found-lie log + Tomas + swab countdown
  rr(14, 716, 1252, 72, 10); ctx.fillStyle = 'rgba(8,30,23,.94)'; ctx.fill(); ctx.strokeStyle = GILT; ctx.lineWidth = 1.6; ctx.stroke();
  const foundList = S.diffs.map((d, i) => S.found.has(d.id) ? `${i + 1} ${d.label}` : null).filter(Boolean);
  if (S.shot === 4) {
    bigPerson(66, 790, .62, '#7a2e4a', null, '#f2c49b', { hair: '#3a2418', lens: true });
    text('INES VALE · you', 80, 725, 9.5, '#b9d6c6', 'center', 'bold', 'Verdana,sans-serif');
    speechBubble(128, 722, 430, ['“That lantern was never lit, Tomas.”'], 142, 778);
    text(`6 of 9 lies circled · 3 left · 1,296 in all`, 590, 740, 16, CREAM, 'left');
    text(foundList.slice(0, 2).join('  ·  '), 590, 766, 14.5, '#b9d6c6', 'left', 'normal', 'Verdana,sans-serif');
  } else {
    text(`${S.found.size} of 9 lies circled — ${9 - S.found.size} left`, 30, 736, 18, GILT2, 'left');
    text(foundList.length ? foundList.join('  ·  ') : 'Click a difference in either painting to circle it in both.', 30, 764, 15.5, '#e8f0e4', 'left', 'normal', 'Verdana,sans-serif');
    text('H hint · L lens · C codex · G gallery · P pause', 30, 736, 1, 'rgba(0,0,0,0)', 'left'); // (keys listed in README)
  }
  // Tomas at the forgery's lower-right edge, swab raised
  bigPerson(1194, 787, .80, '#3a4a3a', '#2c2118', '#e8b48a', { swab: true, apron: true, grin: true, moustache: true });
  const warn = S.restorerIn <= 5;
  rr(858, 728, 252, 48, 10); ctx.fillStyle = warn ? '#7a1f16' : '#1d1206'; ctx.fill();
  ctx.strokeStyle = warn ? '#ff8a7a' : GILT2; ctx.lineWidth = 2; ctx.stroke();
  text('TOMAS SWABS A FOUND LIE IN', 984, 743, 12.5, '#f6e8c8', 'center', 'bold', 'Verdana,sans-serif');
  text(fmtTime(S.restorerIn), 984, 764, 21, warn ? '#ffd94d' : '#ff8a7a', 'center', 'bold', 'Verdana,sans-serif');
  if (S.message && S.msgT > 0) {
    rr(390, 86, 500, 44, 12); ctx.fillStyle = 'rgba(29,18,6,.94)'; ctx.fill(); ctx.strokeStyle = GILT2; ctx.lineWidth = 2; ctx.stroke();
    text(S.message, 640, 108, 19, '#fff3c4', 'center');
  }
  if (S.paused) { rect(0, 0, W, H, 'rgba(6,20,15,.72)'); text('PAUSED', 640, 370, 54, GILT2, 'center'); text('Press P to keep authenticating.', 640, 420, 20, CREAM, 'center', 'normal'); }
  if (S.over) {
    rect(0, 0, W, H, 'rgba(6,20,15,.66)');
    rr(340, 270, 600, 240, 18); ctx.fillStyle = '#10281e'; ctx.fill(); ctx.strokeStyle = GILT2; ctx.lineWidth = 3; ctx.stroke();
    if (S.over === 'win') {
      text('FORGERY EXPOSED!', 640, 330, 42, GILT2, 'center');
      text(`Marta Quill: “Sold as a copy — Ines wins again.”`, 640, 376, 19, CREAM, 'center', 'italic');
      text(`Score ${S.score.toLocaleString('en-US')} · ${fmtTime(S.timer)} to spare`, 640, 412, 20, '#b9d6c6', 'center', 'normal', 'Verdana,sans-serif');
      text('Press N for the next painting · R to replay', 640, 458, 18, '#7ad0a8', 'center');
    } else {
      text('THE HAMMER FALLS…', 640, 330, 42, '#ff8a7a', 'center');
      text('Tomas smiles. The forgery sells as an original.', 640, 376, 19, CREAM, 'center', 'italic');
      text(`${S.found.size} of 9 lies found · Score ${S.score.toLocaleString('en-US')}`, 640, 412, 20, '#b9d6c6', 'center', 'normal', 'Verdana,sans-serif');
      text('Press R to try this painting again', 640, 458, 18, '#7ad0a8', 'center');
    }
  }
}

// ---------- codex ----------
function kindIcon(kind, cx, cy, s, after) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  rect(-46, -34, 92, 68, '#bfe0ee'); rect(-46, 14, 92, 20, '#7fb6cf'); rect(-46, 6, 92, 9, '#d9b380');
  switch (kind) {
    case 'missing': if (!after) cat(0, 12, .95); else { ctx.setLineDash([4, 4]); ctx.strokeStyle = '#b03a2e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 2, 20, 13, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); } break;
    case 'extra': barrel(-16, 14, .95); barrel(10, 14, .95); if (after) barrel(30, 14, .8); break;
    case 'colour swap': stall(-38, 16, 76, after ? '#2e7fa8' : '#c23b2e', '#f6e8c8', '', ['#d63b2f', '#f2a03c']); break;
    case 'count change': for (let i = 0; i < (after ? 3 : 4); i++) { const a = -0.7 + i * Math.PI / 2; line(0, -6, Math.cos(a) * 26, -6 + Math.sin(a) * 26, '#5e3b1f', 4); } circ(0, -6, 5, '#5e3b1f'); rect(-5, -2, 10, 18, '#e0cfa8'); break;
    case 'mirrored': circ(0, -8, 20, '#f6e8c8'); circ(after ? -9 : 9, -12, 16, '#8ab8d8'); break;
    case 'resized': tree(0, 16, after ? .55 : 1.0, true); break;
    case 'moved': circ(0, -4, 21, '#fffaf0'); ctx.strokeStyle = '#5e3b1f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -4, 21, 0, 7); ctx.stroke(); line(0, -4, after ? 12 : -8, after ? 6 : -14, INK, 3); line(0, -4, after ? -4 : 13, after ? -18 : 4, INK, 2.4); break;
    case 'shadow wrong': ell(after ? 18 : -18, 13, 20, 5, 'rgba(40,30,60,.55)'); person(0, 14, .85, '#2e7fa8', '#e8c95a'); break;
    case 'reflection wrong': circ(-24, -20, 11, '#ffd94d'); if (!after) for (let i = 0; i < 4; i++) line(-38 + i * 3, 20 + i * 5, -12 - i * 3, 20 + i * 5, 'rgba(255,217,77,.9)', 3.4); boat(16, 18, .55, '#c23b2e', '#fff', false); break;
    case 'text altered': rr(-38, -22, 76, 36, 5); ctx.fillStyle = '#f6e8c8'; ctx.fill(); ctx.strokeStyle = '#5e3b1f'; ctx.lineWidth = 2.4; ctx.stroke(); text(after ? 'F1SH' : 'FISH', 0, -3, 24, '#5e3b1f', 'center'); break;
    case 'pattern broken': boat(0, 16, .95, '#2e7fa8', '#ffffff', after); break;
    case 'hat changed': person(0, 16, 1.05, '#2e7fa8', after ? '#d63b2f' : '#e8c95a'); break;
    case 'window dark': house(-30, 16, 60, 52, '#f6e8c8', '#b5523c', true, after); break;
    case 'smoke missing': house(-30, 16, 60, 44, '#f2d8a8', '#8a4a6b', false, false); if (!after) for (let i = 0; i < 3; i++) ell(14 + i * 7, -30 - i * 7, 6.5 + i * 2.2, 5 + i * 1.6, 'rgba(255,255,255,.9)'); break;
    case 'animal swapped': if (after) cat(0, 14, 1.05, '#3a3a44'); else dog(0, 14, 1.0, '#8a5a34'); break;
    case 'flag flipped': line(0, 16, 0, -30, '#33475b', 3.4); poly(after ? [[0, -30], [-30, -23], [0, -15]] : [[0, -30], [30, -23], [0, -15]], '#2e7fa8'); break;
    case 'stripe count': { const n = after ? 3 : 4; for (let i = 0; i < n; i++) rect(-13 + i * 2, 14 - (i + 1) * 44 / n, 26 - i * 4, 44 / n, i % 2 ? '#f6f0e0' : '#c23b2e'); circ(0, -34, 6, '#ffd970'); } break;
    case 'door open': rect(-24, -26, 48, 42, '#e8dcc0'); poly([[-28, -26], [28, -26], [0, -40]], '#5b7fa6'); rr(-9, -8, 18, 24, 8); ctx.fillStyle = after ? '#ffd970' : '#5e3b1f'; ctx.fill(); if (after) poly([[-9, -8], [-22, -2], [-22, 16], [-9, 16]], '#8a5a34'); break;
    case 'lamp unlit': lampPost(0, 16, 1.0, !after); break;
    case 'signature forged': rect(-40, -26, 80, 44, '#f6e8c8'); ctx.strokeStyle = '#5e3b1f'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-32, 4); ctx.bezierCurveTo(-18, after ? 14 : -16, -6, after ? -14 : 12, 6, 0); ctx.bezierCurveTo(14, after ? 10 : -10, 24, 6, 34, -2); ctx.stroke(); text(after ? '1898' : '1897', 18, 12, 13, '#5e3b1f', 'center', 'italic'); break;
  }
  ctx.restore();
}
function drawCodex() {
  wallBg();
  rect(0, 0, W, 78, 'rgba(6,24,18,.94)'); rect(0, 78, W, 3, GILT);
  text("THE AUTHENTICATOR'S CODEX", 18, 28, 32, GILT2, 'left');
  text('20 kinds of lie — every forgery in the 12 wings hides nine of them. Original left, forgery right.', 19, 58, 15.5, '#d8e8dc', 'left', 'italic');
  chip(918, 10, 164, 56, 'KINDS CAUGHT', '19 of 20');
  chip(1092, 10, 170, 56, 'LIES FOUND', '669 of 1,296', '#7ad0a8');
  const cols = 5, cw = (W - 28 - (cols - 1) * 10) / cols, chh = 160;
  KINDS.forEach(([kind, count], i) => {
    const cx = 14 + (i % cols) * (cw + 10), cy = 92 + Math.floor(i / cols) * (chh + 10);
    rr(cx, cy, cw, chh, 10); ctx.fillStyle = 'rgba(10,36,27,.92)'; ctx.fill();
    ctx.strokeStyle = kind === 'signature forged' ? '#7a8a80' : GILT; ctx.lineWidth = 1.6; ctx.stroke();
    text(kind.toUpperCase(), cx + 12, cy + 20, 15.5, kind === 'signature forged' ? '#9ab0a2' : GILT2, 'left', 'bold', 'Verdana,sans-serif');
    text(`×${count}`, cx + cw - 12, cy + 20, 16, '#7ad0a8', 'right', 'bold', 'Verdana,sans-serif');
    const bw = (cw - 44) / 2;
    rr(cx + 10, cy + 36, bw, 96, 6); ctx.fillStyle = '#0d2a21'; ctx.fill(); ctx.strokeStyle = 'rgba(201,162,39,.6)'; ctx.lineWidth = 1.2; ctx.stroke();
    rr(cx + cw - 10 - bw, cy + 36, bw, 96, 6); ctx.fillStyle = '#0d2a21'; ctx.fill(); ctx.stroke();
    kindIcon(kind, cx + 10 + bw / 2, cy + 84, Math.min(bw / 96, 1.02), false);
    kindIcon(kind, cx + cw - 10 - bw / 2, cy + 84, Math.min(bw / 96, 1.02), true);
    text('➜', cx + cw / 2, cy + 84, 22, '#ff8a7a', 'center');
    text(kind === 'signature forged' ? 'not caught yet — Tomas guards this one' : 'caught in the wings', cx + cw / 2, cy + chh - 16, 12.5, '#b9d6c6', 'center', 'italic');
  });
  text('Ines: “Learn the twenty, and no restorer can fool you.”   ·   Press C or Esc to return to the painting', 640, 780, 15.5, '#d8e8dc', 'center', 'italic');
}
// ---------- gallery ----------
function miniPainting(x, y, w, h, idx) {
  // Seeded per-thumbnail variation: palette, sun/moon spot, clouds, houses,
  // landmark (lighthouse / windmill / tree / church / none) and boat all vary.
  const theme = themeOf(idx), night = theme === 'night';
  const r = rng(idx * 7919 + 104729);
  const palKeys = ['harbour', 'winter', 'desert', 'forest', 'sunset'];
  const P = PALETTES[night ? 'sunset' : palKeys[Math.floor(r() * 5)]];
  ctx.save(); rr(x, y, w, h, 4); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h * .62);
  if (night) { g.addColorStop(0, '#1b2450'); g.addColorStop(1, '#4a3a6b'); }
  else { g.addColorStop(0, P.sky1); g.addColorStop(1, P.sky2); }
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h * .62);
  if (night) for (let i = 0; i < 14; i++) circ(x + r() * w, y + r() * h * .4, 1.1, 'rgba(255,243,196,.9)');
  // sun / moon at a seeded spot
  const sx = x + w * (.14 + r() * .72), sy = y + h * (.12 + r() * .17), sr = h * (.09 + r() * .07);
  if (night) { circ(sx, sy, sr, '#f6e8c8'); circ(sx + sr * .45, sy - sr * .25, sr * .82, '#2c2a52'); }
  else {
    if (r() > .45) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; line(sx + Math.cos(a) * sr * 1.25, sy + Math.sin(a) * sr * 1.25, sx + Math.cos(a) * sr * 1.65, sy + Math.sin(a) * sr * 1.65, P.sun, 1.8); }
    circ(sx, sy, sr, P.sun);
  }
  const nCloud = 1 + Math.floor(r() * 3);
  for (let i = 0; i < nCloud; i++) cloud(x + w * (.12 + r() * .76), y + h * (.10 + r() * .22), .20 + r() * .16, night ? 'rgba(170,182,225,.45)' : 'rgba(255,252,240,.9)');
  if (r() > .4) bird(x + w * (.15 + r() * .7), y + h * (.14 + r() * .2), .42, night ? '#a8c8f0' : '#33475b');
  if (r() > .65) bird(x + w * (.15 + r() * .7), y + h * (.2 + r() * .18), .34, night ? '#a8c8f0' : '#33475b');
  // hills with seeded peaks
  poly([[x, y + h * .62], [x + w * .25, y + h * (.40 + r() * .12)], [x + w * .55, y + h * (.46 + r() * .1)], [x + w * .8, y + h * (.40 + r() * .12)], [x + w, y + h * .55], [x + w, y + h * .62]], night ? '#2c2a4a' : P.hill);
  // houses: count, heights, wall/roof colours and lit windows all seeded
  const walls = ['#f2d8a8', '#f6e8c8', '#d8e8d0', '#f2c8b8', '#d8e4f2', '#f2e0b8'];
  const nH = 3 + Math.floor(r() * 3), hw = w / nH;
  for (let i = 0; i < nH; i++) {
    const hx = x + 2 + i * hw, hh = h * (.26 + r() * .24), hy = y + h * .62;
    rect(hx, hy - hh, hw - 4, hh, night ? '#2c2a4a' : walls[Math.floor(r() * walls.length)]);
    poly([[hx - 2, hy - hh], [hx + hw - 2, hy - hh], [hx + hw / 2 - 2, hy - hh - h * (.1 + r() * .08)]], night ? '#1e1c38' : P.roof[Math.floor(r() * 5)]);
    const nWin = 2 + Math.floor(r() * 3);
    for (let k = 0; k < nWin; k++) rect(hx + 3 + r() * (hw - 12), hy - hh + 4 + r() * (hh - 12), 4.5, 5.5, r() > .3 ? '#ffd970' : (night ? '#3a3a5c' : '#bfe3f2'));
    if (r() > .55) rect(hx + hw - 10, hy - hh - h * .1, 4, h * .12, night ? '#232040' : '#9a8a7a'); // chimney
  }
  // landmark at a seeded edge
  const lm = Math.floor(r() * 5), lx = r() > .5 ? x + w - 11 : x + 11, base = y + h * .62;
  if (lm === 0) { // lighthouse
    for (let i = 0; i < 4; i++) rect(lx - 5 + i * .8, base - (i + 1) * h * .13, 10 - i * 1.6, h * .13, i % 2 ? '#f6f0e0' : '#c23b2e');
    circ(lx, base - h * .56, 3.6, '#ffd970'); poly([[lx - 6, base - h * .52], [lx + 6, base - h * .52], [lx, base - h * .62]], '#c23b2e');
  } else if (lm === 1) { // windmill
    poly([[lx - 7, base], [lx + 7, base], [lx + 4, base - h * .3], [lx - 4, base - h * .3]], night ? '#3a3860' : '#e0cfa8');
    for (let i = 0; i < 4; i++) { const a = -.7 + i * Math.PI / 2 + r() * .3; line(lx, base - h * .34, lx + Math.cos(a) * 12, base - h * .34 + Math.sin(a) * 12, night ? '#a8b8d8' : '#5e3b1f', 2.4); }
  } else if (lm === 2) { // tree
    rect(lx - 2, base - h * .2, 4, h * .2, '#6b4630');
    circ(lx, base - h * .3, 10, night ? '#2c4a3a' : '#3e7d3a'); circ(lx - 7, base - h * .22, 7, night ? '#2c4a3a' : '#57a04e');
    if (!night && r() > .5) for (let i = 0; i < 4; i++) circ(lx - 6 + r() * 12, base - h * .3 - 4 + r() * 9, 1.8, '#d63b2f');
  } else if (lm === 3) { // church spire
    rect(lx - 6, base - h * .3, 12, h * .3, night ? '#3a3860' : '#f0e4c8');
    poly([[lx - 8, base - h * .3], [lx + 8, base - h * .3], [lx, base - h * .55]], night ? '#232040' : '#33475b');
    circ(lx, base - h * .22, 3.4, '#fffaf0'); rect(lx - 3, base - h * .12, 6, h * .12, '#7a4a8a');
  } else { // kite over the rooftops
    const kx = x + w * (.25 + r() * .5), ky = y + h * (.14 + r() * .12);
    poly([[kx, ky - 7], [kx + 6, ky], [kx, ky + 7], [kx - 6, ky]], ['#d63b2f', '#2e7fa8', '#e8a03c'][Math.floor(r() * 3)]);
    ctx.strokeStyle = 'rgba(60,40,20,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(kx, ky + 7); ctx.quadraticCurveTo(kx - 6, ky + h * .25, kx - 3, base); ctx.stroke();
  }
  if (night) { // lantern string, seeded colour offset
    const off = Math.floor(r() * 3);
    for (let i = 0; i < 5; i++) { const t = i / 4; circ(x + 6 + t * (w - 12), y + h * (.3 + .09 * Math.sin(t * Math.PI)), 2.6, ['#ff6b5a', '#ffd94d', '#7ad0e8'][ (i + off) % 3 ]); }
  }
  rect(x, y + h * .62, w, h * .1, night ? '#4a3a52' : P.quay);
  const wg = ctx.createLinearGradient(0, y + h * .72, 0, y + h);
  wg.addColorStop(0, night ? '#2c3a6b' : P.water2); wg.addColorStop(1, night ? '#1b2450' : P.water);
  ctx.fillStyle = wg; ctx.fillRect(x, y + h * .72, w, h * .28);
  for (let i = 0; i < 5; i++) { const wx2 = x + r() * (w - 16), wy2 = y + h * (.76 + r() * .18); line(wx2, wy2, wx2 + 8 + r() * 10, wy2, 'rgba(255,255,255,.45)', 1.6); }
  for (let i = 0; i < 3; i++) line(sx - 7 + i * 2, y + h * (.76 + i * .07), sx + 7 - i * 2, y + h * (.76 + i * .07), night ? 'rgba(246,232,200,.5)' : 'rgba(255,217,77,.65)', 2.2);
  // boat at a seeded spot with a seeded hull
  const bx = x + w * (.2 + r() * .6), by = y + h * (.84 + r() * .08);
  poly([[bx - 13, by], [bx + 13, by], [bx + 9, by + h * .1], [bx - 9, by + h * .1]], ['#c23b2e', '#2e7fa8', '#3e7d3a', '#7a4a8a', '#b5523c'][Math.floor(r() * 5)]);
  line(bx, by, bx, by - h * .2, '#5e3b1f', 1.8);
  poly([[bx + 1, by - h * .19], [bx + 1, by - 1], [bx + 10, by - 1]], r() > .5 ? '#ffffff' : '#f2e4c8');
  if (r() > .55) { const dx = x + w * (.12 + r() * .76); ell(dx, y + h * .93, 6, 3.4, '#ffffff'); circ(dx + 5, y + h * .90, 2.8, '#ffffff'); }
  ctx.restore();
  rr(x, y, w, h, 4); ctx.strokeStyle = 'rgba(201,162,39,.75)'; ctx.lineWidth = 1.4; ctx.stroke();
}
function star(cx, cy, r, c) {
  ctx.fillStyle = c; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * .45 : r; const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.closePath(); ctx.fill();
}
function drawGallery() {
  wallBg();
  rect(0, 0, W, 78, 'rgba(6,24,18,.94)'); rect(0, 78, W, 3, GILT);
  text('THE TWELVE WINGS', 18, 28, 32, GILT2, 'left');
  text('144 paintings, every one with a forged twin — 1,296 lies to circle before the hammer falls.', 19, 58, 15.5, '#d8e8dc', 'left', 'italic');
  chip(852, 10, 196, 56, 'PAINTINGS CLEARED', '60 of 144');
  chip(1058, 10, 204, 56, 'STARS EARNED', '★ 164 of 432', '#ffd94d');
  const pw = (W - 28 - 36) / 4, ph = 212;
  WINGS.forEach((wing, wi) => {
    const px = 14 + (wi % 4) * (pw + 12), py = 92 + Math.floor(wi / 4) * (ph + 10);
    const locked = wi === 11;
    rr(px, py, pw, ph, 10); ctx.fillStyle = locked ? 'rgba(16,26,24,.94)' : 'rgba(10,36,27,.92)'; ctx.fill();
    ctx.strokeStyle = locked ? '#5a6a60' : GILT; ctx.lineWidth = 1.6; ctx.stroke();
    text(`${wi + 1}. ${wing.toUpperCase()}`, px + 12, py + 19, 15, locked ? '#8aa294' : GILT2, 'left', 'bold', 'Verdana,sans-serif');
    text(locked ? 'LOCKED' : `${Math.min(12, Math.max(0, 60 - wi * 12))}/12 cleared`, px + pw - 12, py + 19, 13, locked ? '#8aa294' : '#7ad0a8', 'right', 'bold', 'Verdana,sans-serif');
    const tw = (pw - 20 - 18) / 4, th = 50;
    for (let i = 0; i < 12; i++) {
      const idx = wi * 12 + i, tx = px + 10 + (i % 4) * (tw + 6), ty = py + 34 + Math.floor(i / 4) * (th + 7);
      miniPainting(tx, ty, tw, th, idx);
      if (locked) { rect(tx, ty, tw, th, 'rgba(8,16,14,.55)'); rr(tx + tw / 2 - 8, ty + th / 2 - 2, 16, 13, 3); ctx.fillStyle = '#e8c95a'; ctx.fill(); ctx.strokeStyle = '#e8c95a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(tx + tw / 2, ty + th / 2 - 2, 6, Math.PI, 0); ctx.stroke(); circ(tx + tw / 2, ty + th / 2 + 4, 2.6, '#1d1206'); }
      else if (idx < 60) { const ns = 1 + (idx * 7 % 3); for (let k = 0; k < ns; k++) { star(tx + 10 + k * 14, ty + 11, 7.5, '#8a6a1a'); star(tx + 10 + k * 14, ty + 11, 6, '#ffd94d'); } }
      else if (idx === 60) { rr(tx - 2, ty - 2, tw + 4, th + 4, 6); ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 2.6; ctx.stroke(); rr(tx + tw / 2 - 19, ty + th - 18, 38, 15, 7); ctx.fillStyle = '#b03a2e'; ctx.fill(); text('NOW', tx + tw / 2, ty + th - 10, 10.5, '#fff', 'center', 'bold', 'Verdana,sans-serif'); }
    }
  });
  // progress bar
  rr(14, 766, 1252, 22, 11); ctx.fillStyle = 'rgba(8,30,23,.94)'; ctx.fill(); ctx.strokeStyle = GILT; ctx.lineWidth = 1.4; ctx.stroke();
  rr(17, 769, 1246 * 60 / 144, 16, 8); ctx.fillStyle = GILT2; ctx.fill();
  text('60 of 144 authenticated', 300, 777, 13.5, '#1d1206', 'center', 'bold', 'Verdana,sans-serif'); text('the Vault Wing opens at 132 paintings', 930, 777, 13.5, '#d8e8dc', 'center', 'bold', 'Verdana,sans-serif');
}

// ---------- play logic ----------
let audio = null;
function blip(f, d = .12, type = 'sine') {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), gn = audio.createGain();
    o.type = type; o.frequency.value = f; gn.gain.setValueAtTime(.12, audio.currentTime);
    gn.gain.exponentialRampToValueAtTime(.001, audio.currentTime + d);
    o.connect(gn).connect(audio.destination); o.start(); o.stop(audio.currentTime + d);
  } catch (e) { /* sound is optional */ }
}
function say(msg) { S.message = msg; S.msgT = 2.6; }
function guess(lx, ly) {
  // lx,ly normalised in painting
  if (S.over || S.paused || S.screen !== 'play') return 'ignored';
  const inn = inner(PAINT.x1);
  const d = S.diffs.find(q => !S.found.has(q.id) && Math.hypot((lx - q.x) * inn.w, (ly - q.y) * inn.h) < Math.max(36, q.r * inn.w + 8));
  if (d) {
    S.found.add(d.id); S.streak++; S.totalFound++;
    const pts = 100 * Math.min(4, Math.max(1, S.streak));
    S.score += pts;
    S.popups.push({ txt: `+${pts}`, x: PAINT.x2 + PAINT.inset + d.x * inn.w, y: PAINT.y + PAINT.inset + d.y * inn.h - 40, c: '#ffd94d', t: 1.1 });
    blip(660 + S.streak * 60); say(`Lie circled: ${d.label}.`);
    if (S.hintId === d.id) S.hintId = null;
    if (S.found.size === 9) { S.over = 'win'; S.cleared.add(S.painting); S.score += Math.ceil(S.timer) * 5; blip(880, .3); setTimeout(() => blip(1174, .35), 140); }
    return 'hit';
  }
  if (S.diffs.some(q => S.found.has(q.id) && Math.hypot((lx - q.x) * inn.w, (ly - q.y) * inn.h) < Math.max(36, q.r * inn.w + 8))) return 'already';
  S.timer = Math.max(0, S.timer - 5); S.streak = 0; S.shake = .3; blip(180, .18, 'sawtooth');
  say('No lie there — the auctioneer docks 5 seconds.');
  return 'miss';
}
function useHint() {
  if (S.over || S.screen !== 'play') return;
  const left = S.diffs.filter(d => !S.found.has(d.id));
  if (!left.length) return;
  S.timer = Math.max(0, S.timer - 3);
  S.hintId = left[0].id; S.hintT = 2.4; blip(520);
  say('Hint: watch the pulsing ring (−3s).');
}
function tick(dt) {
  if (S.shot || S.paused || S.screen !== 'play' || S.over) return;
  S.timer -= dt; S.restorerIn -= dt;
  if (S.msgT > 0) S.msgT -= dt;
  if (S.hintT > 0) S.hintT -= dt;
  if (S.shake > 0) S.shake -= dt;
  S.popups = S.popups.filter(p => (p.t -= dt) > 0); S.popups.forEach(p => p.y -= dt * 42);
  if (S.restorerIn <= 0) {
    S.restorerIn = 18; S.eraseCount++;
    if (S.found.size) {
      const arr = [...S.found]; const victim = arr[(S.eraseCount * 3) % arr.length];
      S.found.delete(victim); S.streak = 0;
      const d = S.diffs.find(q => q.id === victim);
      say(`Tomas swabbed away: ${d ? d.label : 'a lie'} — find it again!`); blip(240, .25, 'triangle');
    } else say('Tomas hovers, swab ready…');
  }
  if (S.timer <= 0) { S.timer = 0; S.over = 'lose'; blip(140, .5, 'sawtooth'); }
}
function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left - offX) / scale, y: (e.clientY - r.top - offY) / scale };
}
canvas.addEventListener('pointermove', e => { S.mouse = toLogical(e); });
canvas.addEventListener('pointerdown', e => {
  const p = toLogical(e); S.mouse = p;
  for (const px of [PAINT.x1, PAINT.x2]) {
    const inn = inner(px);
    if (p.x >= inn.x && p.x <= inn.x + inn.w && p.y >= inn.y && p.y <= inn.y + inn.h)
      guess((p.x - inn.x) / inn.w, (p.y - inn.y) / inn.h);
  }
});
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'c') S.screen = S.screen === 'codex' ? 'play' : 'codex';
  else if (k === 'g') S.screen = S.screen === 'gallery' ? 'play' : 'gallery';
  else if (k === 'escape') S.screen = 'play';
  else if (k === 'h') useHint();
  else if (k === 'l') S.lens = !S.lens;
  else if (k === 'p') S.paused = !S.paused;
  else if (k === 'r') startPainting(S.painting);
  else if (k === 'n' && S.over === 'win') startPainting(Math.min(143, S.painting + 1));
  else if (k.startsWith('arrow')) {
    e.preventDefault();
    const step = 26;
    if (k === 'arrowleft') S.reticle.x -= step; if (k === 'arrowright') S.reticle.x += step;
    if (k === 'arrowup') S.reticle.y -= step; if (k === 'arrowdown') S.reticle.y += step;
    S.mouse = { ...S.reticle }; S.lens = true;
  } else if (k === 'enter') {
    for (const px of [PAINT.x1, PAINT.x2]) {
      const inn = inner(px);
      if (S.reticle.x >= inn.x && S.reticle.x <= inn.x + inn.w && S.reticle.y >= inn.y && S.reticle.y <= inn.y + inn.h)
        guess((S.reticle.x - inn.x) / inn.w, (S.reticle.y - inn.y) / inn.h);
    }
  }
});
// ---------- deterministic screenshot states ----------
const params = new URLSearchParams(location.search);
const shotN = parseInt(params.get('shot') || '0', 10);
if (shotN >= 1 && shotN <= 4) {
  S.shot = shotN;
  if (shotN === 1) {
    startPainting(60, false);
    ['stripes', 'cat', 'window', 'sailpatch', 'smoke'].forEach(id => S.found.add(id));
    S.score = 2480; S.streak = 2; S.timer = 113; S.restorerIn = 16;
    const inn = inner(PAINT.x2), d = S.diffs.find(q => q.id === 'smoke');
    S.popups = [{ txt: '+320', x: PAINT.x2 + PAINT.inset + .686 * inn.w, y: PAINT.y + PAINT.inset + .232 * inn.h, c: '#ffd94d', t: 9 }]; // clear of sun, windmill blade and ring 5 badge
  } else if (shotN === 2) { S.screen = 'codex'; }
  else if (shotN === 3) { S.screen = 'gallery'; }
  else if (shotN === 4) {
    startPainting(97, false);
    ['nlantern', 'nmoon', 'nfire', 'nsign', 'nboatlamp', 'ncat'].forEach(id => S.found.add(id));
    S.score = 3120; S.streak = 3; S.timer = 74; S.restorerIn = 9;
    const inn = inner(PAINT.x2), d = S.diffs.find(q => q.id === 'nlantern');
    S.lens = true;
    S.mouse = { x: inn.x + d.x * inn.w, y: inn.y + d.y * inn.h };
  }
}
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  rect(0, 0, canvas.width, canvas.height, WALL2);
  ctx.setTransform(scale, 0, 0, scale, offX + (S.shake > 0 ? Math.sin(S.shake * 60) * 4 : 0), offY);
  if (S.screen === 'codex') drawCodex();
  else if (S.screen === 'gallery') drawGallery();
  else drawPlay();
}
let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  tick(dt); draw();
  if (S.shot) window.__shotReady = true;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__game = { S, guess, useHint, startPainting, levelDiffs, THEMES, KINDS };
document.getElementById('status').textContent = "The Restorer's Lie: circle the 9 differences in each painting pair.";

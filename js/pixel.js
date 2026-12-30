// pixel.js — Arte pixelado original de la academia, dibujado por código (sin imágenes externas).
// Cada tile mide 16×16 px. Los sprites se definen como matrices de caracteres + paleta.

export const T = 16;

/* ---------------- Mundos ---------------- */
export const THEMES = {
  A0: {
    key: 'campo', name: 'Campo', it: 'Campagna',
    ground: ['#7cc35b', '#72ba52', '#88cc66', '#5fa847'], path: ['#e3c283', '#d8b574'], pathEdge: '#b98f55',
    water: ['#4aa3df', '#79c3ee', '#2f7fb8'], obstacle: 'tree', deco: ['flower', 'tuft', 'flower', 'bush'],
    hut: { kind: 'cottage', roof: '#c84b3c', roofD: '#9e3a2f', roofL: '#e3735c', wall: '#f2deb2', wallD: '#d8c08e', door: '#7a4a2c' },
    big: { wall: '#f6e7c4', roof: '#3f8f4b', roofD: '#2c6b37', trim: '#7a4a2c', stone: '#b8b2a6' },
    ui: { accent: '#3f8f4b', accent2: '#2c6b37', soft: '#e4f2da', band: '#24452c', sky: '#cdeeb4' },
    fx: { amb: [40, 22, 60, 0.20], warm: '255,206,130', ray: '255,236,170', rays: 0.16, part: 'pollen' } // tarde dorada
  },
  A1: {
    key: 'deserto', name: 'Desierto', it: 'Deserto',
    ground: ['#eccb88', '#e5c27c', '#f2d59a', '#d9b26c'], path: ['#c99e62', '#bf9358'], pathEdge: '#a07344',
    water: ['#36a6c4', '#6cc6dc', '#23809c'], obstacle: 'cactus', deco: ['pebbles', 'drybush', 'pebbles', 'rock'],
    hut: { kind: 'adobe', wall: '#dc9a63', wallD: '#c07a45', roofL: '#f3e2c6', door: '#6b3f22', beam: '#7a4a2a' },
    big: { wall: '#e8b07a', roof: '#b8622a', roofD: '#8f4a1e', trim: '#6b3f22', stone: '#c9a27a' },
    ui: { accent: '#b8622a', accent2: '#8f4a1e', soft: '#f8ead2', band: '#5a3216', sky: '#f7dfae' },
    fx: { amb: [90, 40, 10, 0.10], warm: '255,226,160', ray: '255,244,200', rays: 0.20, part: 'sand' } // mediodía abrasador
  },
  A2: {
    key: 'ghiaccio', name: 'Hielo', it: 'Ghiaccio',
    ground: ['#eef5fb', '#e3eef8', '#f8fbfe', '#d5e5f2'], path: ['#bfe0f3', '#afd5ee'], pathEdge: '#86b8db',
    water: ['#8fcdf0', '#c4e8fa', '#5fa9d6'], obstacle: 'pine', deco: ['snowpile', 'crystal', 'snowpile', 'icerock'],
    hut: { kind: 'igloo', wall: '#eaf6ff', wallD: '#b9daf0', door: '#3b6f9a' },
    big: { wall: '#dceefa', roof: '#2f78ad', roofD: '#225a85', trim: '#3b6f9a', stone: '#c9dceb' },
    ui: { accent: '#2f78ad', accent2: '#225a85', soft: '#e1f0fa', band: '#1c3a57', sky: '#d9eefb' },
    fx: { amb: [10, 26, 74, 0.38], warm: '255,210,130', cold: '150,220,255', ray: '200,235,255', rays: 0.06, part: 'snow' } // anochecer helado
  },
  B1: {
    key: 'inferno', name: 'Infierno', it: 'Inferno',
    ground: ['#4a2a2e', '#43252a', '#553134', '#3a1f24'], path: ['#7a4a3a', '#6d4032'], pathEdge: '#2e1719',
    water: ['#ff7a1a', '#ffc247', '#d9480f'], obstacle: 'spike', deco: ['ember', 'crack', 'ember', 'skullrock'],
    hut: { kind: 'basalt', wall: '#3d2b31', wallD: '#2c1f24', roof: '#8a2329', roofD: '#5e161b', door: '#1a0f12', glow: '#ff8a2a' },
    big: { wall: '#4a343b', roof: '#9e2a2f', roofD: '#6b1a1f', trim: '#1a0f12', stone: '#6a5560' },
    ui: { accent: '#c83a2c', accent2: '#8e2119', soft: '#f9e3dc', band: '#2b0f12', sky: '#5a2328' },
    fx: { amb: [14, 0, 6, 0.60], warm: '255,140,60', lava: '255,110,30', ray: '255,120,60', rays: 0, part: 'embers' } // noche de lava
  }
};
export const LEVELS = ['A0', 'A1', 'A2', 'B1'];

/* ---------------- Sprites de matriz ---------------- */
const canv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const SPR = new Map();
export function sprite(name, rows, pal, flip = false) {
  const key = name + (flip ? ':f' : '');
  if (SPR.has(key)) return SPR.get(key);
  const w = rows[0].length, h = rows.length, c = canv(w, h), x = c.getContext('2d');
  rows.forEach((r, y) => { for (let i = 0; i < w; i++) { const ch = r[i]; if (ch !== '.' && pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(flip ? w - 1 - i : i, y, 1, 1); } } });
  SPR.set(key, c);
  return c;
}

// Personaje original: estudiante con bufanda tricolor y mochila.
const HERO_PAL = { o: '#2a1d17', H: '#5b3a29', S: '#f2c9a0', e: '#2a1d17', g: '#2e9e57', w: '#f7f3e8', r: '#d6453d', W: '#f3ede0', P: '#8a5a3b', B: '#3b5b9a', K: '#3a2a22' };
const DOWN = ['................', '.....oooooo.....', '....oHHHHHHo....', '...oHHHHHHHHo...', '...oHHHHHHHHo...', '...oHSSSSSSHo...', '...oSSeSSeSSo...', '....oSSSSSSo....', '...ogggwwrrro...', '..oSWWWWWWWWSo..', '..oSWWWWWWWWSo..', '...ooBBBBBBoo...', '....oBBBBBBo....'];
const UP = ['................', '.....oooooo.....', '....oHHHHHHo....', '...oHHHHHHHHo...', '...oHHHHHHHHo...', '...oHHHHHHHHo...', '...oHHHHHHHHo...', '....oHHHHHHo....', '...orrrwwgggo...', '..oSWPPPPPPWSo..', '..oSWPPPPPPWSo..', '...ooBBBBBBoo...', '....oBBBBBBo....'];
const SIDE = ['................', '......ooooo.....', '.....oHHHHHo....', '....oHHHHHHHo...', '....oHHHHHHHo...', '....oHHHSSSSo...', '....oHHSSSeSo...', '.....oSSSSSo....', '.....ogwwrro....', '....oPWWWWSo....', '....oPWWWWSo....', '.....oBBBBo.....', '.....oBBBBo.....'];
const LEGS = {
  stand: ['....oBBooBBo....', '....oKKooKKo....', '.....oo..oo.....'],
  walkA: ['....oBBooBBo....', '....oKKooBBo....', '.....oo.oKKo....'],
  sideStand: ['.....oBBBBo.....', '.....oKKKKo.....', '......oooo......'],
  sideWalk: ['....oBBo.oBBo...', '....oKKo.oKKo...', '.....oo...oo....']
};
LEGS.walkB = LEGS.walkA.map(r => [...r].reverse().join(''));
const HERO_ROWS = {
  down: [DOWN.concat(LEGS.stand), DOWN.concat(LEGS.walkA), DOWN.concat(LEGS.stand), DOWN.concat(LEGS.walkB)],
  up: [UP.concat(LEGS.stand), UP.concat(LEGS.walkA), UP.concat(LEGS.stand), UP.concat(LEGS.walkB)],
  side: [SIDE.concat(LEGS.sideStand), SIDE.concat(LEGS.sideWalk), SIDE.concat(LEGS.sideStand), SIDE.concat(LEGS.sideWalk)]
};
// pal: colores del equipo (casco → H, armadura → W y P). Sin pal, el personaje de siempre.
export function heroFrame(dir, frame, pal) {
  const f = frame % 4, key = pal ? '-' + Object.entries(pal).map(([k, v]) => k + v).join('') : '';
  const P = pal ? { ...HERO_PAL, ...pal } : HERO_PAL;
  if (dir === 'left' || dir === 'right') return sprite('hero-side-' + f + key, HERO_ROWS.side[f], P, dir === 'left');
  return sprite(`hero-${dir}-${f}${key}`, HERO_ROWS[dir][f], P);
}

const OBST = {
  tree: { pal: { o: '#25402a', G: '#5fbf4f', L: '#9be27a', D: '#3f8f3d', T: '#8b5a3c', t: '#6b4329' }, rows: ['................', '.....oooooo.....', '...ooGGLLGGoo...', '..oGGLLLGGGGGo..', '..oGLLGGGGGGGo..', '.oGGLGGGGGGDGGo.', '.oGGGGGGGGGDGGo.', '.oGGGGGGGGDDGGo.', '.oDGGGGGDDDGGDo.', '..oDGGDDDGGGDo..', '..oDDDGGGGDDDo..', '...ooDDDDDDoo...', '.....otTTto.....', '.....otTTto.....', '....ootTTtoo....', '................'] },
  cactus: { pal: { o: '#2b4a2a', G: '#5aa64a', L: '#8fd06a', D: '#3e7d37' }, rows: ['................', '......oooo......', '.....oGLGGo.....', '.....oGLGGo.oo..', '..oo.oGLGGooGGo.', '.oGGooGLGGoGLGo.', '.oGLGoGLGGoGLGo.', '.oGLGGGLGGGGGo..', '..oGGGGLGGGoo...', '...ooGGLGGo.....', '.....oGLGGo.....', '.....oGLGDo.....', '.....oGLGDo.....', '....ooGGDDoo....', '...oooooooooo...', '................'] },
  pine: { pal: { o: '#1f3b3a', G: '#2f7a5c', D: '#215c46', W: '#f4faff', T: '#7a4f33' }, rows: ['.......oo.......', '......oWWo......', '.....oWGGWo.....', '....oWGGGGWo....', '.....oGGGGo.....', '....oWWGGWWo....', '...oGGGGGGGGo...', '....oWGGGGWo....', '...oWWGGDGWWo...', '..oGGGGGGDGGGo..', '..oWGGGGDDGGWo..', '.oWWGGGDDDGGWWo.', '.ooooooTToooooo.', '......oTTo......', '......oTTo......', '................'] },
  spike: { pal: { o: '#120607', K: '#2a1a22', L: '#5a3a4a', E: '#ff7a1a' }, rows: ['................', '.......o........', '......oKo.......', '......oKLo......', '.....oKKLo...o..', '.....oKKLKo.oKo.', '....oKKKLKo.oLo.', '....oKKKKKKooLKo', '...oKKEKKLKKKKKo', '...oKKKEKKKKKKo.', '..oKKKKEKKLKKKo.', '..oKKKKKKKKKKKo.', '.oKKKKKKKKKKKKKo', '.oooooooooooooo.', '................', '................'] }
};
export const SPRITE_ROWS = { ...Object.fromEntries(Object.entries(HERO_ROWS).flatMap(([k, fr]) => fr.map((r, i) => [`hero-${k}-${i}`, r]))), ...Object.fromEntries(Object.entries(OBST).map(([k, v]) => [k, v.rows])) };
export const obstacleSprite = name => sprite('ob-' + name, OBST[name].rows, OBST[name].pal);

/* ---------------- Utilidades de dibujo ---------------- */
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const hashXY = (x, y, k = 0) => { let h = Math.imul(x * 374761393 + y * 668265263 + k * 2147483647, 1274126177); h ^= h >>> 13; return (Math.imul(h, 1103515245) >>> 0) / 4294967296; };
function R(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }

/* ---------------- Tiles ---------------- */
export function drawGround(c, th, tx, ty) {
  const X = tx * T, Y = ty * T, g = th.ground;
  R(c, X, Y, T, T, g[0]);
  for (let i = 0; i < 7; i++) { const r = hashXY(tx, ty, i); R(c, X + Math.floor(r * 16), Y + Math.floor(hashXY(ty, tx, i + 9) * 16), 1, 1, g[1 + (i % 3)]); }
  if (th.key === 'campo' && hashXY(tx, ty, 77) < 0.35) { const gx = X + 3 + Math.floor(hashXY(tx, ty, 5) * 9), gy = Y + 4 + Math.floor(hashXY(tx, ty, 6) * 8); R(c, gx, gy, 1, 2, g[3]); R(c, gx + 2, gy - 1, 1, 3, g[3]); }
  if (th.key === 'deserto' && hashXY(tx, ty, 78) < 0.25) { const gy = Y + 5 + Math.floor(hashXY(tx, ty, 7) * 8); R(c, X + 2, gy, 6, 1, g[3]); R(c, X + 8, gy + 1, 5, 1, g[3]); }
  if (th.key === 'inferno' && hashXY(tx, ty, 79) < 0.12) { const gx = X + 3 + Math.floor(hashXY(tx, ty, 8) * 9), gy = Y + 3 + Math.floor(hashXY(tx, ty, 9) * 9); R(c, gx, gy, 2, 1, '#c2410c'); R(c, gx + 1, gy + 1, 2, 1, '#ff7a1a'); }
}
export function drawPath(c, th, tx, ty, isPath) {
  const X = tx * T, Y = ty * T;
  R(c, X, Y, T, T, th.path[0]);
  for (let i = 0; i < 6; i++) R(c, X + Math.floor(hashXY(tx, ty, i + 20) * 15), Y + Math.floor(hashXY(ty, tx, i + 30) * 15), 2, 1, th.path[1]);
  const e = th.pathEdge;
  if (!isPath(tx, ty - 1)) R(c, X, Y, T, 1, e);
  if (!isPath(tx, ty + 1)) R(c, X, Y + 15, T, 1, e);
  if (!isPath(tx - 1, ty)) R(c, X, Y, 1, T, e);
  if (!isPath(tx + 1, ty)) R(c, X + 15, Y, 1, T, e);
}
export function drawWater(c, th, tx, ty, isWater) {
  const X = tx * T, Y = ty * T, w = th.water;
  R(c, X, Y, T, T, w[0]);
  for (let i = 0; i < 3; i++) { const yy = Y + 3 + i * 5, xx = X + Math.floor(hashXY(tx, ty, i + 40) * 9); R(c, xx, yy, 5, 1, w[1]); }
  if (th.key === 'ghiaccio') { R(c, X + 4, Y + 6, 1, 1, '#ffffff'); R(c, X + 5, Y + 7, 1, 1, '#ffffff'); R(c, X + 6, Y + 8, 3, 1, '#ffffff'); }
  const e = w[2];
  if (!isWater(tx, ty - 1)) R(c, X, Y, T, 2, e);
  if (!isWater(tx, ty + 1)) R(c, X, Y + 15, T, 1, e);
  if (!isWater(tx - 1, ty)) R(c, X, Y, 1, T, e);
  if (!isWater(tx + 1, ty)) R(c, X + 15, Y, 1, T, e);
}
export function drawDeco(c, th, kind, tx, ty) {
  const X = tx * T, Y = ty * T, h = k => hashXY(tx, ty, k);
  const ox = Math.floor(h(1) * 6), oy = Math.floor(h(2) * 6);
  if (kind === 'flower') {
    const cols = ['#e04f5f', '#f5d547', '#ffffff', '#b06ad9', '#ff9a3c'];
    for (let i = 0; i < 3; i++) { const fx = X + 2 + ox + i * 4, fy = Y + 3 + oy + (i % 2) * 4, col = cols[Math.floor(h(10 + i) * cols.length)]; R(c, fx, fy + 2, 1, 2, '#3f8f3d'); R(c, fx - 1, fy, 3, 1, col); R(c, fx, fy - 1, 1, 3, col); R(c, fx, fy, 1, 1, '#f5d547'); }
  } else if (kind === 'tuft') { const fx = X + 4 + ox, fy = Y + 6 + oy; R(c, fx, fy, 1, 3, '#4e9e3c'); R(c, fx + 2, fy - 1, 1, 4, '#4e9e3c'); R(c, fx + 4, fy + 1, 1, 2, '#4e9e3c'); }
  else if (kind === 'bush') { R(c, X + 3, Y + 6, 10, 7, '#25402a'); R(c, X + 4, Y + 7, 8, 5, '#4fa646'); R(c, X + 5, Y + 7, 3, 2, '#8fd06a'); R(c, X + 9, Y + 9, 2, 1, '#e04f5f'); }
  else if (kind === 'pebbles') { R(c, X + 3 + ox, Y + 8 + oy, 3, 2, '#b8915f'); R(c, X + 8 + ox, Y + 5 + oy, 2, 2, '#c9a575'); R(c, X + 6, Y + 11, 2, 1, '#a57e4e'); }
  else if (kind === 'drybush') { const fx = X + 5 + ox, fy = Y + 6 + oy; R(c, fx, fy + 3, 6, 1, '#8a6a3a'); R(c, fx + 1, fy, 1, 3, '#a2814a'); R(c, fx + 3, fy - 1, 1, 4, '#a2814a'); R(c, fx + 5, fy + 1, 1, 2, '#a2814a'); }
  else if (kind === 'rock' || kind === 'icerock' || kind === 'skullrock') {
    const base = kind === 'rock' ? ['#9a7a5a', '#c9a57a', '#6e553d'] : kind === 'icerock' ? ['#a9cde6', '#e3f3fc', '#6f9fc2'] : ['#5a3f48', '#8a6a75', '#2a1a22'];
    R(c, X + 3, Y + 6, 10, 8, base[2]); R(c, X + 4, Y + 6, 8, 7, base[0]); R(c, X + 5, Y + 7, 3, 2, base[1]); R(c, X + 3, Y + 14, 10, 1, 'rgba(0,0,0,.18)');
  }
  else if (kind === 'snowpile') { R(c, X + 3 + ox, Y + 9 + oy / 2, 9, 3, '#c9def0'); R(c, X + 4 + ox, Y + 8 + oy / 2, 7, 3, '#ffffff'); }
  else if (kind === 'crystal') { const fx = X + 6 + ox, fy = Y + 4 + oy; R(c, fx + 1, fy, 1, 1, '#ffffff'); R(c, fx, fy + 1, 3, 4, '#8fd3f7'); R(c, fx + 1, fy + 1, 1, 4, '#d8f2ff'); R(c, fx, fy + 5, 3, 1, '#5fa9d6'); }
  else if (kind === 'ember') { for (let i = 0; i < 3; i++) R(c, X + 3 + Math.floor(h(20 + i) * 10), Y + 3 + Math.floor(h(30 + i) * 10), 1, 1, i % 2 ? '#ffc247' : '#ff7a1a'); }
  else if (kind === 'crack') { const fx = X + 2 + ox, fy = Y + 5 + oy; R(c, fx, fy, 3, 1, '#ff7a1a'); R(c, fx + 3, fy + 1, 3, 1, '#ff7a1a'); R(c, fx + 6, fy + 2, 2, 1, '#ffc247'); R(c, fx + 2, fy + 2, 1, 2, '#c2410c'); }
}
export function drawObstacle(c, th, tx, ty) {
  c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(tx * T + 3, ty * T + 14, 10, 2);
  c.drawImage(obstacleSprite(th.obstacle), tx * T, ty * T);
}

/* ---------------- Edificios (dibujo procedimental en píxeles) ---------------- */
// Caseta 32×32: puerta siempre en x 12..19, y 21..31.
export function drawHut(c, th, X, Y) {
  const h = th.hut, o = '#2e2019', r = (x, y, w, hh, col) => R(c, X + x, Y + y, w, hh, col);
  if (h.kind === 'cottage') {
    r(22, 1, 5, 8, o); r(23, 2, 3, 7, '#b5654a');
    r(1, 4, 30, 1, o); r(0, 5, 32, 12, o); r(1, 5, 30, 10, h.roof); r(2, 5, 28, 1, h.roofL);
    for (let y = 8; y < 15; y += 3) for (let x = 1; x < 31; x += 4) r(x + (y % 2 ? 2 : 0), y, 3, 1, h.roofD);
    r(1, 15, 30, 1, h.roofD);
    r(3, 16, 26, 16, o); r(4, 16, 24, 15, h.wall); for (let y = 19; y < 31; y += 4) r(4, y, 24, 1, h.wallD);
    [[5, 19], [21, 19]].forEach(([x, y]) => { r(x, y, 7, 6, o); r(x + 1, y + 1, 5, 4, '#9fd3ef'); r(x + 3, y + 1, 1, 4, o); r(x + 1, y + 3, 5, 1, o); r(x + 1, y + 1, 2, 1, '#e8f6ff'); });
    r(12, 21, 8, 11, o); r(13, 22, 6, 10, h.door); r(13, 22, 6, 1, '#9a6440'); r(17, 27, 1, 1, '#f2d06b');
  } else if (h.kind === 'adobe') {
    r(11, 2, 10, 1, o); r(10, 3, 12, 6, o); r(11, 3, 10, 5, h.roofL); r(12, 3, 3, 1, '#ffffff');
    [2, 9, 16, 23].forEach(x => { r(x, 6, 7, 4, o); r(x + 1, 7, 5, 3, h.wall); });
    r(1, 9, 30, 23, o); r(2, 10, 28, 21, h.wall); r(2, 10, 28, 2, h.wallD);
    for (let i = 0; i < 9; i++) r(3 + Math.floor(hashXY(X, Y, i) * 24), 13 + Math.floor(hashXY(Y, X, i) * 16), 2, 1, h.wallD);
    r(0, 14, 3, 2, h.beam); r(29, 14, 3, 2, h.beam); r(0, 19, 3, 2, h.beam); r(29, 19, 3, 2, h.beam);
    [[5, 15], [21, 15]].forEach(([x, y]) => { r(x, y, 6, 6, o); r(x + 1, y + 1, 4, 4, '#3d2a20'); r(x + 1, y + 1, 4, 1, '#7a4a2a'); });
    r(14, 19, 4, 1, o); r(12, 20, 8, 12, o); r(13, 21, 6, 11, h.door); r(14, 20, 4, 1, h.door); r(17, 26, 1, 1, '#f2d06b');
  } else if (h.kind === 'igloo') {
    for (let y = 6; y < 32; y++) { const dy = (31.5 - y) / 26, half = Math.round(15 * Math.sqrt(Math.max(0, 1 - dy * dy))); if (half <= 0) continue; r(16 - half - 1, y, half * 2 + 2, 1, '#5d8fb5'); r(16 - half, y, half * 2, 1, h.wall); }
    for (let y = 11; y < 31; y += 5) { const dy = (31.5 - y) / 26, half = Math.round(15 * Math.sqrt(Math.max(0, 1 - dy * dy))); r(16 - half, y, half * 2, 1, h.wallD); for (let x = 16 - half + ((y / 5) % 2 ? 3 : 0); x < 16 + half; x += 6) r(x, y + 1, 1, 4, h.wallD); }
    r(9, 7, 4, 2, '#ffffff');
    r(10, 19, 12, 1, '#5d8fb5'); r(9, 20, 14, 12, '#5d8fb5'); r(10, 20, 12, 12, h.wall); r(12, 22, 8, 10, '#5d8fb5'); r(13, 23, 6, 9, h.door); r(14, 22, 4, 1, h.door);
  } else if (h.kind === 'basalt') {
    for (let x = 0; x < 32; x++) { const peak = 3 + Math.abs(((x + 4) % 8) - 4) * 2; r(x, peak, 1, 16 - peak, o); if (x > 0 && x < 31) r(x, peak + 1, 1, 14 - peak, h.roof); }
    for (let x = 2; x < 30; x += 8) r(x + 2, 9, 3, 1, h.roofD);
    r(2, 14, 28, 18, o); r(3, 15, 26, 16, h.wall);
    for (let y = 17; y < 31; y += 3) for (let x = 3 + (y % 2) * 3; x < 29; x += 6) r(x, y, 4, 1, h.wallD);
    r(6, 26, 1, 3, h.glow); r(7, 28, 2, 1, h.glow); r(25, 17, 1, 2, h.glow);
    [[5, 18], [22, 18]].forEach(([x, y]) => { r(x, y, 6, 6, o); r(x + 1, y + 1, 4, 4, '#ffb347'); r(x + 1, y + 1, 4, 1, '#ff7a1a'); });
    r(12, 21, 8, 11, o); r(13, 22, 6, 10, h.door); r(13, 22, 1, 10, h.glow); r(18, 22, 1, 10, '#c2410c');
  }
}
// Palestra 48×48 (3×3 tiles). Puerta x 18..29, y 32..47. El rótulo se escribe aparte.
export function drawGym(c, th, X, Y) {
  const b = th.big, o = '#2e2019', r = (x, y, w, h, col) => R(c, X + x, Y + y, w, h, col);
  r(8, 0, 32, 11, o); r(9, 1, 30, 9, '#fff3d6'); r(9, 9, 30, 1, '#e2d3ae');
  r(0, 10, 48, 9, o); r(1, 11, 46, 7, b.roof); r(1, 11, 46, 1, b.roofD); r(1, 16, 46, 2, b.roofD);
  r(2, 18, 44, 30, o); r(3, 18, 42, 29, b.wall);
  [5, 14, 31, 40].forEach(x => { r(x, 19, 4, 28, b.stone); r(x, 19, 1, 28, '#ffffff55'); r(x - 1, 19, 6, 2, o); r(x - 1, 45, 6, 2, o); });
  r(17, 30, 14, 18, o); r(18, 31, 12, 17, b.trim); r(23, 31, 1, 17, o); r(21, 38, 1, 2, '#f2d06b'); r(25, 38, 1, 2, '#f2d06b');
  r(11, 22, 1, 1, '#ffffff'); r(35, 24, 1, 1, '#ffffff');
}
// Castillo del examen 48×48.
export function drawExam(c, th, X, Y) {
  const b = th.big, o = '#2e2019', r = (x, y, w, h, col) => R(c, X + x, Y + y, w, h, col);
  r(23, 0, 2, 9, o); r(25, 1, 9, 5, o); r(25, 2, 8, 3, b.roof);
  [6, 16, 26, 36].forEach(x => { r(x, 7, 7, 6, o); r(x + 1, 8, 5, 5, b.stone); });
  r(6, 12, 37, 36, o); r(7, 13, 35, 34, b.stone);
  for (let y = 16; y < 46; y += 4) for (let x = 7 + (y % 8 ? 0 : 4); x < 42; x += 8) r(x, y, 6, 1, '#00000022');
  r(19, 15, 11, 14, o); r(20, 16, 9, 12, b.roof); r(20, 16, 9, 2, b.roofD); r(24, 18, 1, 9, '#f2d06b');
  r(20, 33, 9, 1, o); r(18, 34, 13, 14, o); r(19, 35, 11, 13, '#4a3226'); r(20, 34, 9, 1, '#4a3226'); r(19, 41, 11, 1, '#2e2019');
}
// Piedra de contraseñas 16×24 y cartel 16×16.
export function drawStone(c, X, Y) {
  const o = '#2e2019', r = (x, y, w, h, col) => R(c, X + x, Y + y, w, h, col);
  r(2, 22, 12, 2, 'rgba(0,0,0,.18)'); r(3, 2, 10, 1, o); r(2, 3, 12, 20, o); r(3, 3, 10, 19, '#a9a3b5'); r(3, 3, 2, 19, '#c7c2d1');
  [6, 10, 14, 18].forEach((y, i) => r(5 + (i % 2), y, 6 - (i % 2) * 2, 1, '#6b6478')); r(7, 4, 2, 1, '#f2d06b');
}
export function drawSign(c, X, Y) {
  const o = '#2e2019', r = (x, y, w, h, col) => R(c, X + x, Y + y, w, h, col);
  r(7, 9, 2, 7, o); r(1, 2, 14, 8, o); r(2, 3, 12, 6, '#c9915a'); r(2, 3, 12, 1, '#e0ad73'); r(4, 5, 8, 1, '#7a4a2c'); r(4, 7, 6, 1, '#7a4a2c');
}

/* ---------------- Vecinos (PNJ) ---------------- */
// Personas: se componen por capas (cabeza, cara, cuerpo, piernas). Animales: matrices propias con 2 fotogramas.
export const NPC_PAL = { o: '#2e2019', e: '#2e2019', H: '#5b3a29', S: '#f0c8a0', C: '#3f7fbf', c: '#2f5f99', P: '#4a4a5a', K: '#3a2a22', A: '#e8c35a', a: '#b8862a', W: '#ffffff' };
const P_TOP = {
  short: { front: ['................', '......oooo......', '.....oHHHHo.....', '....oHHHHHHo....', '....oHHHHHHo....'] },
  hat: { front: ['......oooo......', '.....oAAAAo.....', '.....oAaaAo.....', '..oAAAAAAAAAAo..', '...oooooooooo...'], side: ['......oooo......', '.....oAAAAo.....', '.....oAaaAo.....', '...oAAAAAAAAAAo.', '....oooooooooo..'] },
  beanie: { front: ['.......oo.......', '......oWWo......', '.....oAAAAo.....', '....oAAAAAAo....', '....oaAaAaAo....'] },
  horns: { front: ['...A........A...', '...AA.oooo.AA...', '....AoHHHHoA....', '....oHHHHHHo....', '....oHHHHHHo....'] }
};
const P_FACE = {
  none: { down: ['....oHSSSSHo....', '....oSeSSeSo....', '....oSSSSSSo....', '.....oSSSSo.....'], up: ['....oHHHHHHo....', '....oHHHHHHo....', '....oHHHHHHo....', '.....oSSSSo.....'], side: ['....oHHHSSSo....', '....oHHSSeSo....', '....oHSSSSSo....', '.....oSSSSo.....'] },
  long: { down: ['...oHHSSSSHHo...', '...oHSeSSeSHo...', '...oHSSSSSSHo...', '...oHoSSSSoHo...'], up: ['...oHHHHHHHHo...', '...oHHHHHHHHo...', '...oHHHHHHHHo...', '...oHHHHHHHHo...'], side: ['...oHHHHSSSo....', '...oHHHSSeSo....', '...oHHHSSSSo....', '...oHHHoSSo.....'] }
};
const P_BODY = { down: ['....oCCCCCCo....', '...oSCCCCCCSo...', '...oSCCccCCSo...', '....oCCCCCCo....'], up: ['....oCCCCCCo....', '...oSCCCCCCSo...', '...oSCCCCCCSo...', '....oCCCCCCo....'], side: ['.....oCCCCo.....', '.....oCCCSo.....', '.....oCcCSo.....', '.....oCCCCo.....'] };
const P_LEGS = { stand: ['....oPPPPPPo....', '....oPPooPPo....', '....oKKooKKo....'], walkA: ['....oPPPPPPo....', '....oPPooKKo....', '....oKKo.oo.....'], sideStand: ['.....oPPPPo.....', '.....oPPPPo.....', '.....oKKKKo.....'], sideWalk: ['.....oPPPPo.....', '....oPPooPPo....', '...oKKo..oKKo...'] };
P_LEGS.walkB = P_LEGS.walkA.map(r => [...r].reverse().join(''));
const ANIMALS = {
  cat: { side: true, pal: { C: '#e8a04a', c: '#c27a2a', n: '#e47b8a' }, frames: [
    ['................', '................', '................', '................', '................', '.........o...o..', '........oCo.oCo.', '........oCCCCCo.', '........oCeCeCo.', '..o.....oCCnCCo.', '.oCo.ooooCCCCo..', '..oCoCCCCCCCCo..', '...oCCcCCcCCCo..', '...oCCCCCCCCCo..', '....oCo..oCo....', '....oo...oo.....'],
    ['................', '................', '................', '................', '................', '.........o...o..', '........oCo.oCo.', '........oCCCCCo.', '........oCeCeCo.', '..o.....oCCnCCo.', '.oCo.ooooCCCCo..', '..oCoCCCCCCCCo..', '...oCCcCCcCCCo..', '...oCCCCCCCCCo..', '...oCo....oCo...', '...oo.....oo....']] },
  lizard: { side: true, pal: { G: '#6fbf4a', g: '#4a9a35' }, frames: [
    ['................', '................', '................', '................', '................', '................', '................', '................', '................', '................', '..........oooo..', '.........oGGGGo.', '...ooooooooGeGGo', 'ooGGGGGGGgGGGGo.', '..oooGgGGgGGGo..', '....oGo...oGo...'],
    ['................', '................', '................', '................', '................', '................', '................', '................', '................', '................', '..........oooo..', '.........oGGGGo.', '...ooooooooGeGGo', '.oGGGGGGGgGGGGo.', '..oooGgGGgGGGo..', '...oGo.....oGo..']] },
  penguin: { side: false, pal: { K: '#2b2d3a', W: '#ffffff', Y: '#f2a23a', e: '#ffffff' }, frames: [
    ['................', '................', '................', '......oooo......', '.....oKKKKo.....', '....oKKKKKKo....', '....oKeKKeKo....', '....oKKYYKKo....', '...oKKWWWWKKo...', '..oKKWWWWWWKKo..', '..oKoWWWWWWoKo..', '...ooWWWWWWoo...', '....oWWWWWWo....', '....oKWWWWKo....', '.....oooooo.....', '....oYYo.oYYo...'],
    ['................', '................', '................', '......oooo......', '.....oKKKKo.....', '....oKKKKKKo....', '....oKeKKeKo....', '....oKKYYKKo....', '...oKKWWWWKKo...', '..oKKWWWWWWKKo..', '.oKooWWWWWWooKo.', '...ooWWWWWWoo...', '....oWWWWWWo....', '....oKWWWWKo....', '.....oooooo.....', '...oYYo..oYYo...']] },
  flame: { side: false, pal: { Y: '#ffd447', O: '#ff9a2a', R: '#e8451f', e: '#2a0f0f', m: '#2a0f0f' }, frames: [
    ['................', '................', '........o.......', '.......oYo......', '......oYYo......', '.....oYOYYo.....', '....oYOOOYYo....', '...oYOORROOYo...', '...oYORRRROYo...', '..oYOReRReROYo..', '..oYORRRRRROYo..', '..oYOORmmROOYo..', '...oYOOOOOOYo...', '....ooYYYYoo....', '......oooo......', '................'],
    ['................', '................', '.......o........', '......oYo.......', '......oYYo......', '.....oYYOYo.....', '....oYOOOYYo....', '...oYOORROOYo...', '...oYORRRROYo...', '..oYOReRReROYo..', '..oYORRRRRROYo..', '..oYOORmmROOYo..', '...oYOOOOOOYo...', '....ooYYYYoo....', '......oooo......', '................']] }
};
export const NPC_TYPES = ['person', ...Object.keys(ANIMALS)];
export const NPC_TOPS = Object.keys(P_TOP), NPC_HAIR = Object.keys(P_FACE);
// Filas de un PNJ para una dirección y fotograma (sin lienzo: se usa también en las pruebas).
export function npcRows(look, dir, frame) {
  const an = ANIMALS[look.type];
  if (an) return an.frames[frame % an.frames.length];
  const view = dir === 'left' || dir === 'right' ? 'side' : dir === 'up' ? 'up' : 'down';
  const top = P_TOP[look.top] || P_TOP.short, face = (P_FACE[look.hair] || P_FACE.none)[view];
  const f = frame % 4, legs = view === 'side' ? (f % 2 ? P_LEGS.sideWalk : P_LEGS.sideStand) : f === 1 ? P_LEGS.walkA : f === 3 ? P_LEGS.walkB : P_LEGS.stand;
  return [...(view === 'side' && top.side ? top.side : top.front), ...face, ...P_BODY[view], ...legs];
}
export function npcFrame(look, key, dir, frame) {
  const an = ANIMALS[look.type];
  const flip = an ? an.side && dir === 'left' : dir === 'left';
  const pal = npcPal(look);
  const view = an ? 'a' : dir === 'left' || dir === 'right' ? 'side' : dir;
  return sprite(`npc-${key}-${view}-${frame % (an ? an.frames.length : 4)}`, npcRows(look, dir, frame), pal, flip);
}
export const isSideAnimal = look => !!ANIMALS[look.type]?.side;
export const npcPal = look => ({ ...NPC_PAL, ...(ANIMALS[look.type]?.pal || {}), ...(look.pal || {}) });
for (const [k, v] of Object.entries(ANIMALS)) v.frames.forEach((r, i) => { SPRITE_ROWS[`npc-${k}-${i}`] = r; });

/* ---------------- Enemigos (miran a la izquierda, hacia el personaje) ---------------- */
const B = '................';
export const ENEMY_ART = {
  bruco: { pal: { G: '#7cc35b', g: '#4e9e3c', e: '#2e2019', m: '#c84b3c' }, rows: [B, B, B, B, '.o..o...........', '..oo............', '.oGGGo..........', 'oGeGeGo.........', 'oGGGGGooo.oo.oo.', 'oGmmGGoGGoGGoGGo', '.oGGGoGgGoGgGoGo', '..oooGGGGGGGGGGo', '....oGgGGgGGgGo.', '.....oo.oo.oo...', B, B] },
  corvo: { pal: { K: '#2b2d3a', k: '#4a4e63', Y: '#f2a23a', w: '#ffffff', R: '#c84b3c' }, rows: [B, B, B, '......oooo......', '.....oRRRRo.....', '....oKwKKKKo....', '..ooKKKKKKKo....', '.oYYoKKKKKKKo...', '..ooKKKKKKKKKo..', '....oKKKKKKKKKo.', '....oKKkKKKKKKKo', '.....oKKkkKKKKo.', '......oKKKKKKo..', '.......oYo.oYo..', '......oYYooYYo..', B] },
  spaventapasseri: { pal: { A: '#e8c35a', S: '#d9b77a', e: '#2e2019', m: '#7a4a2c', R: '#3b5b9a', p: '#c84b3c', T: '#8a5a3b', Y: '#f2d06b' }, rows: ['......oooo......', '.....oAAAAo.....', '..ooooAAAAoooo..', '.oAAAAAAAAAAAAo.', '..oooooooooooo..', '....oSSSSSSo....', '....oSeSSeSo....', '....oSSmmSSo....', '.....oSSSSo.....', 'oooooRRRRRRooooo', 'YoTTTRRpRRRTTToY', '....oRRRRRRo....', '....oRRpRRRo....', '.....oTTTTo.....', '.......oTo......', '.......oTo......'] },
  scorpione: { pal: { S: '#c9733a', s: '#8f4a1e', R: '#e8451f', e: '#2e2019' }, rows: [B, B, '........oooo....', '.......oRSSSo...', '........oo.oSo..', '...........oSo..', '...........oSo..', '..o.o......oSo..', '.oSoSo....oSSo..', 'oSSoSSoooooSSo..', '.ooSeSeSSSSSSo..', '...oSSSSSSSSSSo.', '...oSsSSsSSsSSo.', '...o.oo.oo.oo.o.', B, B] },
  cactus: { pal: { G: '#5aa64a', L: '#8fd06a', g: '#2b4a2a', e: '#c84b3c', m: '#2b4a2a', P: '#c0703a' }, rows: [B, '......oooo......', '.....oGGGGo.....', '.....oGLGGo.....', '.oo..ogGGgo..oo.', 'oGGo.oeGGeo.oGGo', 'oGLo.oGGGGo.oGLo', 'oGGooGmmmmGooGGo', '.oGGGGGGGGGGGGo.', '..ooooGLGGoooo..', '.....oGLGGo.....', '.....oGLGGo.....', '....ooGGGGoo....', '...oPPPPPPPPo...', '....oPPPPPPo....', '.....oooooo.....'] },
  mummia: { pal: { B: '#efe6cf', b: '#c9bc9a', e: '#e8451f' }, rows: [B, '.....oooooo.....', '....oBBBBBBo....', '....obbBBBBo....', '....oBeBBeBo....', '....oBBbbBBo....', '.....oBBBBo.....', '...ooBBBBBBoo...', '..oBBbBBBBbBBo..', '.oBbo.oBBbo.oBbo', '.ooo..oBBBBo.ooo', '......obBBBo....', '......oBBbBo....', '.....oBBooBBo...', '.....obbo.obbo..', '.....oooo.oooo..'] },
  pupazzo: { pal: { W: '#f4faff', K: '#2b2d3a', O: '#f28a2a', m: '#2b2d3a', R: '#c84b3c', T: '#7a4f33', e: '#2b2d3a' }, rows: [B, '......oooo......', '.....oKKKKo.....', '....ooooooooo...', '.....oWWWWo.....', '....oWeWWeWo....', '..oOOOWWWWWo....', '....oWWmmWWo....', '.....oWWWWo.....', 'To..oWWWWWWo..oT', '.TToWWWRWWWWoTT.', '...oWWWWWWWWo...', '..oWWWWRWWWWWo..', '..oWWWWWWWWWWo..', '...oWWWWWWWWo...', '....oooooooo....'] },
  lupo: { pal: { G: '#c9dceb', g: '#9ab7cc', W: '#ffffff', e: '#e8451f', N: '#2b2d3a' }, rows: [B, B, B, '..o.o...........', '.oGoGo..........', '.oGGGGo.........', 'oGeGGGGoooooooo.', 'oNGGGGGGGGGGGGGo', '.oWWGGGGGGGGGGo.', '..ooGGGGGGGGGGGo', '....oGGgGGGGgGGo', '....oGo.oGGo.oGo', '....oGo.oGo..oGo', '....oo..oo...oo.', B, B] },
  yeti: { pal: { W: '#f4faff', B: '#7fa7c7', e: '#2b2d3a', m: '#2b2d3a' }, rows: [B, '.....oooooo.....', '....oWWWWWWo....', '...oWWWWWWWWo...', '...oWBBBBBBWo...', '...oWBeBBeBWo...', '...oWBmmmmBWo...', '.ooWWWBBBBWWWoo.', 'oWWWWWWWWWWWWWWo', 'oWWoWWWWWWWWoWWo', 'oWWoWWWWWWWWoWWo', 'oBBoWWWWWWWWoBBo', '.ooooWWWWWWoooo.', '....oWWWooWWWo..', '...oBBBo..oBBBo.', '...ooooo..ooooo.'] },
  pipistrello: { pal: { R: '#8a2329', r: '#5e161b', e: '#ffd447', m: '#ff9a2a' }, rows: [B, B, B, '.o............o.', '.oo...o..o...oo.', '.oRo..oRRo..oRo.', '.oRRooRRRRooRRo.', '.oRRRReRReRRRRo.', '.oRrRRRmmRRRrRo.', '..oro.oRRo.oro..', '...o..oRRo..o...', '.......oo.......', B, B, B, B] },
  scheletro: { pal: { W: '#f3ede0', k: '#2a1a22' }, rows: [B, '.....oooooo.....', '....oWWWWWWo....', '....oWkWWkWo....', '....oWWWWWWo....', '.....oWkWkWo....', '......oWWo......', '...oooWWWWooo...', '..oWoWWWWWWoWo..', '..oWoWkWWkWoWo..', '..oWooWWWWooWo..', '..oWo.oWWo.oWo..', '..oWo.oWWo.oWo..', '...o..oWWo..o...', '......oWooWo....', '.....ooo..ooo...'] },
  drago: { pal: { R: '#c83a2c', r: '#ff9a2a', e: '#ffd447', Y: '#ffd447' }, rows: [B, '....o..o........', '....oo.oo.......', '...oRRRRRo......', '..oRRRReRRo.....', 'oooRRRRRRRo...o.', 'YYoRRRRRRRRo.oRo', 'o.oRRRRRRRRRoRRo', '...ooRRRRRRRRRo.', '....oRRrRRRRRRo.', '...oRRrrRRRRRRo.', '...oRRRrRRRRRo..', '....oRRRRRRRRo..', '....oRo.oRo.oRo.', '....oo..oo..oo..', B] }
};
export const enemySprite = (art, frame = 0) => sprite('en-' + art, ENEMY_ART[art].rows, { o: '#2e2019', ...ENEMY_ART[art].pal });

/* ---------------- Iconos del equipo ---------------- */
const ICONS = {
  sword: [B, '............oo..', '...........obbo.', '..........obBo..', '.........obBo...', '........obBo....', '.......obBo.....', '......obBo......', '..o..obBo.......', '..ooobBo........', '...oGGo.........', '..oHoGGo........', '.oHo.oo.........', 'oGo.............', '.o..............', B],
  hammer: [B, '....oooooooo....', '...oMMMMMMMMo...', '...oMmMMMMMMo...', '...oMMMMMMMMo...', '....ooooTooo....', '.......oTo......', '.......oTo......', '.......oTo......', '.......oTo......', '.......oTo......', '.......oTo......', '.......oHo......', '.......ooo......', B, B],
  hat: [B, B, B, B, B, B, '.....oooooo.....', '....oAAAAAAo....', '....oAaaaaAo....', '.ooooAAAAAAoooo.', 'oAAAAAAAAAAAAAAo', '.oooooooooooooo.', B, B, B, B],
  helm: [B, B, B, '.....oooooo.....', '....oMMMMMMo....', '...oMmMMMMMMo...', '...oMMMMMMMMo...', '...oMMMMMMMMo...', '...oMKKKKKKMo...', '...oMMMMMMMMo...', '...oMMMoMMMMo...', '....oooooooo....', B, B, B, B],
  crown: [B, B, B, B, B, B, '...o...oo...o...', '...oo.oYYo.oo...', '...oYoYYYYoYo...', '...oYYYRYYYYo...', '...oYYYYYYYYo...', '....oooooooo....', B, B, B, B],
  plate: [B, B, B, '...oo......oo...', '..oMMo....oMMo..', '..oMMMooooMMMo..', '..oMMMMMMMMMMo..', '...oMmMMMMmMo...', '...oMMMMMMMMo...', '...oMMmMMmMMo...', '...oMMMMMMMMo...', '....oMMMMMMo....', '.....oooooo.....', B, B, B]
};
export const ICON_SHAPES = Object.keys(ICONS);
export const iconSprite = (shape, key, pal) => sprite('ic-' + key, ICONS[shape], { o: '#2e2019', K: '#2e2019', ...pal });
for (const [k, v] of Object.entries(ENEMY_ART)) SPRITE_ROWS['en-' + k] = v.rows;
for (const [k, v] of Object.entries(ICONS)) SPRITE_ROWS['ic-' + k] = v;

/* ---------------- Iluminación (sombra suave reutilizable) ---------------- */
let SHADOW = null;
// Elipse de sombra difuminada, dibujada una vez y escalada (barata en cada fotograma).
export function shadowSprite() {
  if (SHADOW) return SHADOW;
  const c = canv(64, 32), x = c.getContext('2d');
  x.translate(32, 16); x.scale(1, 0.5);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.55, 'rgba(0,0,0,0.32)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, 32, 0, Math.PI * 2); x.fill();
  return (SHADOW = c);
}

// light.js — Iluminación de estilo HD-2D compartida por el mapa, la arena de combate y la escena del profesor.
// Las luces se calculan a baja resolución (son suaves, así cuestan poco) y se mezclan sobre el pixel art nítido:
// 1) una capa de oscuridad con «agujeros» donde hay luz, 2) una capa de brillo aditivo con rayos de sol,
// 3) partículas (polen, arena, nieve o brasas) en coordenadas del mundo.
//
// view: { x, y } origen en unidades del mundo (1 unidad = 1 píxel del sprite), s = píxeles del lienzo por unidad,
//       W, H = tamaño del lienzo en píxeles.
// luz: { x, y, r, c: 'r,g,b', a: intensidad del brillo, hole: cuánto aclara (0..1), f: parpadeo de fuego, pulse: latido }

export function createLight(fx) {
  const lc = document.createElement('canvas'), lx = lc.getContext('2d');
  const gc = document.createElement('canvas'), gx = gc.getContext('2d');
  const parts = [];
  let lastT = 0;

  function rays(g, W, H, time, still) { // haces de luz diagonales (tarde y mediodía), en la capa de brillo
    if (!fx.rays) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const a = fx.rays * (still ? 0.8 : 0.6 + 0.4 * Math.sin(time / 2700 + i * 2.1)), x0 = W * (-0.05 + i * 0.34), bw = W * (0.1 + 0.05 * i);
      const gr = g.createLinearGradient(0, 0, 0, H * 0.9); gr.addColorStop(0, `rgba(${fx.ray},${a})`); gr.addColorStop(1, `rgba(${fx.ray},0)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + bw, 0); g.lineTo(x0 + bw + H * 0.45, H); g.lineTo(x0 + H * 0.45, H); g.closePath(); g.fill();
    }
    g.restore();
  }

  // opt: ls (resolución de las luces respecto al lienzo), amb (oscuridad ambiente), vig (viñeta 0..1),
  //      glowCtx (lienzo aparte para el brillo; se mezcla con CSS «screen» sobre lo que haya debajo), rays (false = sin rayos)
  function pass(ctx, view, lights, time, still, opt = {}) {
    const LS = opt.ls || 0.25, amb = opt.amb || fx.amb;
    const W = Math.max(1, Math.ceil(view.W * LS)), H = Math.max(1, Math.ceil(view.H * LS));
    if (lc.width !== W || lc.height !== H) { lc.width = gc.width = W; lc.height = gc.height = H; }
    const k = view.s * LS;
    lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, W, H);
    lx.fillStyle = `rgba(${amb[0]},${amb[1]},${amb[2]},${amb[3]})`; lx.fillRect(0, 0, W, H);
    lx.globalCompositeOperation = 'destination-out';
    gx.globalCompositeOperation = 'source-over'; gx.clearRect(0, 0, W, H); gx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const x = (l.x - view.x) * k, y = (l.y - view.y) * k;
      const fl = still ? 1 : l.f ? 1 + 0.07 * Math.sin(time / (80 + l.f * 41) + l.x) + 0.05 * Math.sin(time / 47 + l.y) : l.pulse ? 1 + 0.12 * Math.sin(time / 600) : 1;
      const r = l.r * k * fl;
      if (x < -r || y < -r || x > W + r || y > H + r) continue;
      let g = lx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${l.hole})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      lx.fillStyle = g; lx.fillRect(x - r, y - r, 2 * r, 2 * r);
      g = gx.createRadialGradient(x, y, 0, x, y, r * 0.85); g.addColorStop(0, `rgba(${l.c},${Math.min(1, l.a * fl)})`); g.addColorStop(1, `rgba(${l.c},0)`);
      gx.fillStyle = g; gx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    if (opt.vig) { // viñeta: oscurece los bordes, por encima de las luces (enmarca la escena)
      lx.globalCompositeOperation = 'source-over';
      const g = lx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.3, W / 2, H * 0.55, Math.max(W, H) * 0.72);
      g.addColorStop(0, `rgba(${amb[0]},${amb[1]},${amb[2]},0)`); g.addColorStop(1, `rgba(${amb[0]},${amb[1]},${amb[2]},${opt.vig})`);
      lx.fillStyle = g; lx.fillRect(0, 0, W, H);
    }
    if (opt.rays !== false) rays(gx, W, H, time, still);
    if (opt.glowCtx) { // capas separadas (sobre elementos de la página): oscuridad normal + brillo en su propio lienzo
      const cw = ctx.canvas.width, ch = ctx.canvas.height, g2 = opt.glowCtx;
      ctx.clearRect(0, 0, cw, ch); ctx.drawImage(lc, 0, 0, W, H, 0, 0, W / LS, H / LS);
      g2.clearRect(0, 0, g2.canvas.width, g2.canvas.height); g2.drawImage(gc, 0, 0, W, H, 0, 0, W / LS, H / LS);
      return;
    }
    const sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lc, 0, 0, W, H, 0, 0, W / LS, H / LS);
    ctx.globalCompositeOperation = 'screen'; ctx.drawImage(gc, 0, 0, W, H, 0, 0, W / LS, H / LS);
    ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = sm;
  }

  // area: { x0, y0, x1, y1 } en unidades del mundo, donde pueden aparecer las partículas.
  function particles(ctx, view, area, time, still, opt = {}) {
    if (still) return;
    const kind = fx.part, N = opt.n || (kind === 'snow' ? 70 : kind === 'sand' ? 40 : 34), S = view.s;
    const { x0, y0, x1, y1 } = area;
    const spawn = (p, edge) => {
      p.x = x0 + Math.random() * (x1 - x0); p.y = y0 + Math.random() * (y1 - y0);
      if (edge && kind === 'snow') p.y = y0 - 2; if (edge && kind === 'embers') p.y = y1 + 2; if (edge && kind === 'sand') p.x = x0 - 2;
      p.s = Math.random(); p.ph = Math.random() * 6.3;
    };
    while (parts.length < N) { const p = {}; spawn(p, false); parts.push(p); }
    parts.length = N;
    const dt = Math.min(64, time - (lastT || time)); lastT = time;
    ctx.save();
    for (const p of parts) {
      if (kind === 'snow') { p.y += (6 + 10 * p.s) * dt / 1000; p.x += Math.sin(time / 900 + p.ph) * 4 * dt / 1000; }
      if (kind === 'embers') { p.y -= (8 + 14 * p.s) * dt / 1000; p.x += Math.sin(time / 500 + p.ph) * 6 * dt / 1000; }
      if (kind === 'sand') { p.x += (18 + 26 * p.s) * dt / 1000; p.y += Math.sin(time / 300 + p.ph) * 3 * dt / 1000; }
      if (kind === 'pollen') { p.x += Math.sin(time / 1800 + p.ph) * 4 * dt / 1000; p.y += Math.cos(time / 2100 + p.ph) * 3 * dt / 1000 - 1.5 * dt / 1000; }
      if (p.x < x0 - 6 || p.x > x1 + 6 || p.y < y0 - 6 || p.y > y1 + 6) spawn(p, true);
      const x = (p.x - view.x) * S, y = (p.y - view.y) * S, z = S * (0.5 + p.s * 0.8) * (opt.size || 1);
      if (kind === 'snow') { ctx.globalAlpha = 0.55 + 0.4 * p.s; ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, z * 1.4, z * 1.4); }
      else if (kind === 'sand') { ctx.globalAlpha = 0.35 + 0.3 * p.s; ctx.fillStyle = '#f3d9a0'; ctx.fillRect(x, y, z * 2.2, z * 0.8); }
      else {
        const tw = 0.55 + 0.45 * Math.sin(time / (kind === 'pollen' ? 700 : 250) + p.ph * 3), col = kind === 'pollen' ? '255,240,160' : '255,150,50';
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22 * tw; ctx.fillStyle = `rgb(${col})`; ctx.beginPath(); ctx.arc(x + z / 2, y + z / 2, z * 2.2, 0, Math.PI * 2); ctx.fill(); // halo redondo (bokeh)
        ctx.globalAlpha = 0.9 * tw; ctx.fillRect(x, y, z, z);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  }
  return { pass, particles };
}

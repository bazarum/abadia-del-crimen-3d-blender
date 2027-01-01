// Cubiertas de la abadía: piezas cerradas que se posan desde arriba sobre los muros existentes.
// Uso: node cubiertas.mjs <carpeta con node_modules/manifold-3d@3> [pieza]
// Con --imprimir, ajusta las cubiertas a la abadía engrosada de impresion.mjs y lo deja todo en ../impresion.
// Unidades del modelo: 1 casilla = 2 mm impresos. Eje Y hacia arriba.
import { pathToFileURL } from 'node:url';
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const dep = path.resolve(process.argv[2]);
const Modulo = (await import(pathToFileURL(path.join(dep, 'node_modules/manifold-3d/manifold.js')).href)).default, w3 = await Modulo(); w3.setup(); const { Manifold } = w3;
const IMP = process.argv.includes('--imprimir'); const { GR, abadia } = await import('./impresion.mjs');
const aqui = path.dirname(new URL(import.meta.url).pathname), SAL = path.join(aqui, IMP ? '../impresion' : '../cubiertas'); fs.mkdirSync(SAL, { recursive: true });
const doc = JSON.parse(fs.readFileSync(path.join(aqui, '../escena.json')));

const MM = 2, HOLGURA = IMP ? .125 : .1, PEND = .577, VUELO = .9;   // pendiente de 30 grados, vuelo del alero
const caja = (x0, x1, y0, y1, z0, z1) => Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
const nada = Manifold.cube([1, 1, 1]).intersect(Manifold.cube([1, 1, 1]).translate([9, 9, 9])), une = l => l.length ? Manifold.union(l) : nada;
const casco = p => Manifold.hull(p);
// Prisma vertical a partir de un polígono convexo en planta
const prisma = (pol, y0, y1) => casco(pol.flatMap(([x, z]) => [[x, y0, z], [x, y1, z]]));

// ---------- La abadía existente, como cajas (los arcos, con su curva) ----------
const planta = doc.estancias, obst = [];
for (const o of doc.objs) {
  if (o.oculto || o.t === 'monje') continue;
  const r = planta[o.r], a = (o.ry || 0) * Math.PI / 180, girado = Math.abs(Math.cos(a)) < .5;
  let w = o.w || 1, d = o.d || { balaustrada: .42, arco: 1, ventana: .5, puerta: .4 }[o.t] || w; if (o.t === 'arco') w += 1; if (o.t === 'bloque' && o.frisos?.length) { const f = IMP ? 2 * GR.friso : .24; w += f; d += f; }
  if (IMP) { if (o.t === 'columna') w = d = GR.capitel; if (o.t === 'arco') { w += GR.capitel - 1; d = GR.capitel; } if (o.t === 'balaustrada') d = GR.fondo; if (o.t === 'puerta') d = .9; if (o.t === 'mueble') d += .4; }
  if (o.t === 'ventana') w *= 1.1;
  const [W, D] = girado ? [d, w] : [w, d], x = o.p[0] + r.p[0], y = o.p[1] + r.p[1], z = o.p[2] + r.p[2];
  obst.push({ o, girado, x0: x - W / 2, x1: x + W / 2, y0: y, y1: y + o.h + (o.t === 'ventana' ? .35 : 0), z0: z - D / 2, z1: z + D / 2, x, z });
}
// Molde: todo lo que hay debajo de la abadía en cada vertical. Restarlo garantiza que la pieza entra desde arriba.
function molde(v, h) {
  const l = []; for (const b of obst) {
    if (b.x1 + h < v[0] || b.x0 - h > v[1] || b.z1 + h < v[2] || b.z0 - h > v[3]) continue;
    if (b.o.t === 'arco') {
      if (IMP) for (const e of [-1, 1]) { const k = GR.capitel / 2 + h, c = e * b.o.w / 2, X = b.x + (b.girado ? 0 : c), Z = b.z + (b.girado ? c : 0); l.push(caja(X - k, X + k, -20, b.y0 + b.o.hc + h, Z - k, Z + k)); }
      const R = b.o.w / 2 + .5, s = b.o.hc + Math.min(.9, (b.o.h - b.o.hc) * .3), A = b.o.h - s, P = [];
      for (let i = 0; i <= 18; i++) { const t = Math.PI * i / 18, u = Math.cos(t) * (R + h), y = b.y0 + s + Math.sin(t) * (A + h * .7); for (const e of [-.5 - h, .5 + h]) for (const yy of [y, -20]) P.push(b.girado ? [b.x + e, yy, b.z + u] : [b.x + u, yy, b.z + e]); }
      l.push(casco(P));
    } else l.push(caja(b.x0 - h, b.x1 + h, -20, b.y1 + h * .5, b.z0 - h, b.z1 + h));
  }
  return une(l);
}
const real = v => une(obst.filter(b => b.o.t !== 'arco' && b.x1 > v[0] && b.x0 < v[1] && b.z1 > v[2] && b.z0 < v[3]).map(b => caja(b.x0, b.x1, b.y0, b.y1, b.z0, b.z1)));
// Altura del suelo que pisa el juego en una casilla, si no hay muro
const suelo = (x, z) => { let m = null; for (const b of obst) if (['bloque', 'escalera'].includes(b.o.t) && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) m = Math.max(m ?? -9, b.y1); return m; };

// ---------- Tejas ----------
// Cada faldón: origen en el alero, u a lo largo del alero, v hacia la cumbrera (ambos en planta)
const PASO = 1.15, HILADA = 2.1;
function faldon(pol, org, u, v, y, pend = PEND) {
  const c = 1 / Math.hypot(1, pend), eje = [v[0] * c, pend * c, v[1] * c], n = [-v[0] * pend * c, c, -v[1] * pend * c];
  const pr = pol.map(([x, z]) => [(x - org[0]) * u[0] + (z - org[1]) * u[1], ((x - org[0]) * v[0] + (z - org[1]) * v[1]) / c]);
  const u0 = Math.min(...pr.map(p => p[0])), u1 = Math.max(...pr.map(p => p[0])), v0 = Math.min(...pr.map(p => p[1])), v1 = Math.max(...pr.map(p => p[1]));
  const capas = [[], []], dentro = (a, b) => { let s = 0; for (let i = 0; i < pr.length; i++) { const p = pr[i], q = pr[(i + 1) % pr.length], k = (q[0] - p[0]) * (b - p[1]) - (q[1] - p[1]) * (a - p[0]); const L = Math.hypot(q[0] - p[0], q[1] - p[1]); s = Math.max(s, -k / L * sg); } return s; };
  let ar = 0; pr.forEach((p, i) => { const q = pr[(i + 1) % pr.length]; ar += p[0] * q[1] - q[0] * p[1]; }); const sg = Math.sign(ar);
  const pt = (a, b, k) => [org[0] + u[0] * a + eje[0] * b + n[0] * k, y + eje[1] * b + n[1] * k, org[1] + u[1] * a + eje[2] * b + n[2] * k];
  const nU = Math.max(1, Math.round((u1 - u0) / PASO)), pu = (u1 - u0) / nU;
  for (let i = 0; i < nU; i++) for (let j = 0, b = v0; b < v1; j++, b += HILADA) {
    const a = u0 + (i + .5) * pu; if (dentro(a, b + HILADA / 2) > 1.1) continue; const P = [];
    for (const [bb, r, k] of [[b, .46, .12], [b + HILADA + .2, .38, -.02]]) { for (let q = 0; q <= 3; q++) { const t = Math.PI * q / 3; P.push(pt(a + Math.cos(t) * r, bb, k + Math.sin(t) * r * .85)); } P.push(pt(a - r, bb, -.15), pt(a + r, bb, -.15)); }
    capas[j % 2].push(casco(P));
  }
  const t = une(capas.map(l => Manifold.compose(l))); return t.intersect(prisma(pol, y - 3, y + 40));
}
const cable = (a, b, r = .5) => { const P = []; const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, lx = -dz / L, lz = dx / L; for (const p of [a, b]) for (let q = 0; q <= 6; q++) { const t = Math.PI * q / 6; P.push([p[0] + lx * Math.cos(t) * r, p[1] + Math.sin(t) * r * .9 - .1, p[2] + lz * Math.cos(t) * r]); } for (const p of [a, b]) P.push([p[0] + lx * r, p[1] - .5, p[2] + lz * r], [p[0] - lx * r, p[1] - .5, p[2] - lz * r]); return casco(P); };

// Ala: rectángulo de muros, altura de alero, eje de la cumbrera y remate de cada extremo (h = faldón, g = hastial, n = se mete en otra)
function ala({ r: [x0, x1, z0, z1], y, eje, fin = 'hh' }) {
  const V = { h: VUELO, g: .35, n: 0 }, X = eje === 'x', a0 = (X ? x0 : z0) - V[fin[0]], a1 = (X ? x1 : z1) + V[fin[1]], b0 = (X ? z0 : x0) - VUELO, b1 = (X ? z1 : x1) + VUELO;
  const m = (b0 + b1) / 2, s = (b1 - b0) / 2, c0 = fin[0] === 'h' ? a0 + s : a0, c1 = fin[1] === 'h' ? a1 - s : a1, yc = y + .35, H = yc + s * PEND, P = (a, b) => X ? [a, b] : [b, a], P3 = (a, h, b) => X ? [a, h, b] : [b, h, a];
  const nucleo = casco([[a0, b0], [a0, b1], [a1, b0], [a1, b1]].flatMap(([a, b]) => [P3(a, y, b), P3(a, yc, b)]).concat([P3(Math.min(c0, c1), H, m), P3(Math.max(c0, c1), H, m)]));
  const t = [], k = c0 > c1 ? (c0 + c1) / 2 : null, d0 = k ?? c0, d1 = k ?? c1;
  t.push(faldon([P(a0, b0), P(a1, b0), P(d1, m), P(d0, m)], P(a0, b0), P(1, 0), P(0, 1), yc), faldon([P(a0, b1), P(a1, b1), P(d1, m), P(d0, m)], P(a0, b1), P(1, 0), P(0, -1), yc));
  if (fin[0] === 'h') { t.push(faldon([P(a0, b0), P(a0, b1), P(d0, m)], P(a0, b0), P(0, 1), P(1, 0), yc)); for (const b of [b0, b1]) t.push(cable(P3(a0, yc, b), P3(d0, H, m))); }
  if (fin[1] === 'h') { t.push(faldon([P(a1, b0), P(a1, b1), P(d1, m)], P(a1, b0), P(0, 1), P(-1, 0), yc)); for (const b of [b0, b1]) t.push(cable(P3(a1, yc, b), P3(d1, H, m))); }
  if (d1 - d0 > .1) t.push(cable(P3(d0, H, m), P3(d1, H, m), .55));
  // canecillos de piedra bajo el alero
  const can = [], fila = (L0, L1, f) => { const n = Math.floor((L1 - L0) / 2.5); for (let i = 0; i <= n; i++) can.push(f(L0 + (L1 - L0) * i / Math.max(1, n))); };
  const pon = (x, z, dx, dz) => casco([[0, 0], [.75, 0], [.3, -.8], [0, -.8]].flatMap(([e, h]) => [-.3, .3].map(l => [x + dx * (e - .1) + Math.abs(dz) * l, y + .05 + h, z + dz * (e - .1) + Math.abs(dx) * l])));
  const xs = [x0, x1], zs = [z0, z1];
  if (X || fin[0] === 'h') fila(x0 + .6, x1 - .6, q => pon(q, z0, 0, -1)); if (X || fin[1] === 'h') fila(x0 + .6, x1 - .6, q => pon(q, z1, 0, 1));
  if (!X || fin[0] === 'h') fila(z0 + .6, z1 - .6, q => pon(x0, q, -1, 0)); if (!X || fin[1] === 'h') fila(z0 + .6, z1 - .6, q => pon(x1, q, 1, 0));
  return { nucleo, tejas: une(t), piedra: une(can), H };
}
// Ventana estrecha con arco: hueco y cristal. lado: eje normal al muro
const ventana = (x, z, y, n, w = 1.3, h = 3.6) => {
  const P = g => { const q = []; for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; q.push([Math.cos(t) * w / 2, y + h - w / 2 + Math.sin(t) * w / 2]); } q.push([-w / 2, y], [w / 2, y]); return casco(q.flatMap(([a, b]) => [-g, g].map(e => n === 'x' ? [x + e, b, z + a] : [x + a, b, z + e]))); };
  return [P(1.6), P(.3)];
};
const redonda = (x, z, y, r, g) => casco(Array.from({ length: 20 }, (_, i) => i * Math.PI / 10).flatMap(t => [-g, g].map(e => [x + Math.cos(t) * r, y + Math.sin(t) * r, z + e])));

// ---------- Despiece ----------
// alas: rectángulos exteriores de muros. salas: interior libre [x0,x1,z0,z1,altura]. base: hasta dónde baja el muro nuevo.
const L = 19.3, TR = 22.3;
const PIEZAS = {
  biblioteca: { nombre: 'Biblioteca, muros y cubierta', base: 4.7, muro: 'chico',
    alas: [{ r: [-98, -78, -2, 82], y: L, eje: 'z' }, { r: [-66, -46, -2, 82], y: L, eje: 'z' }, { r: [-98, -46, 14, 34], y: L, eje: 'x' }, { r: [-98, -46, 46, 66], y: L, eje: 'x' },
      ...[[-114, -94, -2, 18], [-50, -30, -2, 18], [-114, -94, 62, 82], [-50, -30, 62, 82]].map(r => ({ r, y: TR, eje: 'x' }))],
    salas: [[-96, -80, 0, 80, L], [-64, -48, 0, 80, L], [-96, -48, 16, 32, L], [-96, -48, 48, 64, L], ...[[-112, -96], [-48, -32]].flatMap(([a, b]) => [[a, b, 0, 16, L], [a, b, 64, 80, L]])],
    ventanas: [...[6, 11].flatMap(z => [[-113, z, 'x'], [-31, z, 'x']]), ...[69, 75].flatMap(z => [[-113, z, 'x'], [-31, z, 'x']]), ...[22, 28, 34, 40, 46, 52, 58].flatMap(z => [[-97, z, 'x'], [-47, z, 'x']]), ...[-107, -101, -91, -85, -59, -53, -43, -37].flatMap(x => [[x, -1, 'z'], [x, 81, 'z']]), [-72, 15, 'z'], [-72, 65, 'z'], [-72, 33, 'z'], [-72, 47, 'z'], [-79, 40, 'x'], [-65, 40, 'x']].map(v => [...v, 13.6]) },
  nave: { nombre: 'Iglesia, nave', base: 0, muro: 'grande', abre: 1,
    alas: [{ r: [-2, 18, 32, 100], y: 13, eje: 'z', fin: 'ng' }], salas: [[0, 16, 32, 96, 13]],
    ventanas: [38, 46, 54, 62, 70, 78, 86].flatMap(z => [[-1, z, 'x', 8], [17, z, 'x', 8]]), roseton: [8, 99.4, 14.6, 2] },
  crucero: { nombre: 'Iglesia, crucero y cabecera', base: 0, muro: 'grande', abre: 1,
    alas: [{ r: [-2, 18, -18, 32], y: 13, eje: 'z', fin: 'hn' }, { r: [-16, 32, 14, 34], y: 12.5, eje: 'x', fin: 'ng' }, { r: [-16, 0, -2, 22], y: 11.8, eje: 'z', fin: 'hn' }, { r: [16, 32, -2, 22], y: 11.8, eje: 'z', fin: 'hn' }],
    salas: [[0, 16, -16, 32, 12.5], [-14, 30, 16, 32, 12.5], [-14, 0, 0, 16, 11.8], [16, 30, 0, 16, 11.8]],
    ventanas: [[-1, -8, 'x', 7.6], [17, -8, 'x', 7.6], [4, -17, 'z', 7.6], [12, -17, 'z', 7.6], [-9, 33, 'z', 7.6], [23, 33, 'z', 7.6], [-9, -1, 'z', 7.2], [24, -1, 'z', 7.2]] },
  campanario: { nombre: 'Campanario', torre: [20, 32, 92, 104] },
  'torre-oeste': { nombre: 'Torre oeste de la fachada', base: 9.5, muro: 'grande', alas: [{ r: [-16, -4, 92, 104], y: 14.2, eje: 'x' }], salas: [], macizo: 1, ventanas: [] },
  claustro: { nombre: 'Galerías del claustro', claustro: 1, base: 1.2, muro: 'grande', abre: 1 },
  celdas: { nombre: 'Celdas y corredor de los ventanales', base: 0, muro: 'chico', abre: 1,
    alas: [{ r: [32, 64, -2, 16], y: 11.8, eje: 'x', fin: 'gg' }, { r: [32, 66, 14, 32], y: 11.8, eje: 'x', fin: 'gg' }, { r: [32, 50, -18, 7], y: 13.9, eje: 'z', fin: 'hn' }], salas: [[34, 62, 0, 16, 11.8], [34, 64, 18, 32, 11.8], [34, 48, -16, 0, 13.9]], ventanas: [[41, -17, 'z', 8], [33, -8, 'x', 11.2], [49, -10, 'x', 8]] },
  'sala-arcos': { nombre: 'Sala de los arcos', base: 0, muro: 'chico', abre: 1, alas: [{ r: [64, 82, -8.5, 18], y: 10.2, eje: 'z', fin: 'hh' }], salas: [[65, 80, -6.5, 16, 10.2]], ventanas: [[81, 0, 'x', 6.2], [81, 10, 'x', 6.2]] },
  severino: { nombre: 'Celda de Severino', base: 0, muro: 'chico', abre: 1, alas: [{ r: [-34, -14, 46, 82], y: 12.4, eje: 'z', fin: 'hh' }], salas: [[-32, -16, 48, 80, 12.4]], ventanas: [[-15, 54, 'x', 7.6], [-15, 72, 'x', 7.6], [-24, 47, 'z', 7.6]] },
  abad: { nombre: 'Celda del abad', base: 0, muro: 'chico', abre: 1, alas: [{ r: [-46, -16, 16, 34], y: 12, eje: 'x', fin: 'gn' }], salas: [[-46, -16, 18, 32, 12]], ventanas: [[-38, 33, 'z', 8.2], [-22, 33, 'z', 8.2]] },
  puerta: { nombre: 'Puerta de la muralla', base: 6.6, muro: 'grande', macizo: 1,
    alas: [{ r: [-9, -1, 128, 136.5], y: 10.8, eje: 'z' }, { r: [-5, 13, 128, 132], y: 9.1, eje: 'x', fin: 'ng' }, { r: [-12, -4, 122.5, 130], y: 7.4, eje: 'z', fin: 'hn' }], salas: [], ventanas: [] },
};
const huella = p => p.torre ? [p.torre] : p.claustro ? [[28, 81, 32, 82]] : p.alas.map(a => a.r);
// Quién manda en cada palmo de planta cuando dos rectángulos se tocan
const ORDEN = ['biblioteca', 'campanario', 'claustro', 'nave', 'crucero', 'torre-oeste', 'abad', 'severino', 'celdas', 'sala-arcos', 'puerta'];

function pieza(id) {
  const p = PIEZAS[id], g = { muro: [], nucleo: [], tejas: [], piedra: [], vidrio: [] }; let quita = [], h = huella(p);
  const v = [Math.min(...h.map(r => r[0])) - 2, Math.max(...h.map(r => r[1])) + 2, Math.min(...h.map(r => r[2])) - 2, Math.max(...h.map(r => r[3])) + 2];
  if (p.torre) {   // campanario lombardo: fuste liso, cuerpo de campanas con vanos gemelos y chapitel bajo
    const [x0, x1, z0, z1] = p.torre, a = x0 + .6, b = x1 - .6, c = z0 + .6, d = z1 - .6, X = (x0 + x1) / 2, Z = (z0 + z1) / 2;
    g.muro.push(caja(a, b, 10.5, 32, c, d).subtract(caja(a + 1.8, b - 1.8, 14, 31, c + 1.8, d - 1.8)));
    for (const y of [12.1, 18.4, 24.4]) g.piedra.push(caja(a - .35, b + .35, y, y + .6, c - .35, d + .35).subtract(caja(a + .5, b - .5, y - 1, y + 2, c + .5, d - .5)));
    for (const s of [-1.55, 1.55]) { for (const n of ['x', 'z']) { const q = ventana(n === 'x' ? X : X + s, n === 'x' ? Z + s : Z, 25.6, n, 2.3, 4.8)[0]; quita.push(q.translate(n === 'x' ? [5, 0, 0] : [0, 0, 5]), q.translate(n === 'x' ? [-5, 0, 0] : [0, 0, -5])); } }
    for (const y of [14, 20]) { for (const [x, z, n] of [[X, c, 'z'], [X, d, 'z'], [a, Z, 'x'], [b, Z, 'x']]) { const [hu, cr] = ventana(x, z, y, n, .9, 2.8); quita.push(hu); } }
    const q = ala({ r: [a, b, c, d], y: 32, eje: 'x' }); g.nucleo.push(q.nucleo); g.tejas.push(q.tejas); g.piedra.push(q.piedra);
  } else if (p.claustro) {
    const [x0, x1, z0, z1] = h[0], j = [39.8, 68.2, 45.8, 74.2], y = 9.9, pe = .4;   // jardín abierto; los faldones vierten hacia él
    const crece = (k, e) => [[j[0] - k, j[2] - k], [j[1] + k, j[2] - k], [j[1] + k, j[3] + k], [j[0] - k, j[3] + k]].map(([x, z]) => [x, y + e + pe * k, z]);
    const hueco = e => casco([...crece(0, e), ...crece(30, e), ...crece(0, e).map(([x, , z]) => [x, y - 5, z])]), alto = e => caja(j[0] - e, j[1] + e, -5, 40, j[2] - e, j[3] + e);
    const marco = caja(x0, x1, y, 30, z0, z1).subtract(casco([...crece(0, .35), ...crece(40, .35), ...crece(40, .35).map(([x, , z]) => [x, 60, z])])).subtract(alto(0)); g.nucleo.push(marco);
    const E = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], J = [[j[0], j[2]], [j[1], j[2]], [j[1], j[3]], [j[0], j[3]]];
    // las limas van a 45 grados desde las esquinas del jardín hasta el borde de la pieza
    const lim = J.map(([x, z], i) => { const sx = i === 1 || i === 2 ? 1 : -1, sz = i > 1 ? 1 : -1, k = Math.min(sx > 0 ? x1 - x : x - x0, sz > 0 ? z1 - z : z - z0); return [x + sx * k, z + sz * k, k, sx, sz]; });
    const dir = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (let i = 0; i < 4; i++) {
      const a = J[i], b = J[(i + 1) % 4], la = lim[i], lb = lim[(i + 1) % 4], D = dir[i], fuera = q => D[0] ? [D[0] > 0 ? x1 : x0, q] : [q, D[1] > 0 ? z1 : z0], pol = [a, b];
      const borde = (l, e) => { const pt = [l[0], l[1]], lejos = D[0] ? (D[0] > 0 ? x1 : x0) : (D[1] > 0 ? z1 : z0); pol.push(pt); if (Math.abs((D[0] ? pt[0] : pt[1]) - lejos) > .01) pol.push(D[0] ? [lejos, pt[1]] : [pt[0], lejos]); };
      pol.length = 2; const la2 = [], lb2 = []; for (const [l, s] of [[lb, lb2], [la, la2]]) { const lejos = D[0] ? (D[0] > 0 ? x1 : x0) : (D[1] > 0 ? z1 : z0); s.push([l[0], l[1]]); if (Math.abs((D[0] ? l[0] : l[1]) - lejos) > .01) s.push(D[0] ? [lejos, l[1]] : [l[0], lejos]); }
      pol.push(...lb2, ...la2.reverse()); const u = [(b[0] - a[0]), (b[1] - a[1])], n = Math.hypot(...u); g.tejas.push(faldon(pol, a, [u[0] / n, u[1] / n], D, y + .35, pe).intersect(caja(x0, x1, 0, 60, z0, z1)));
      g.tejas.push(cable([a[0], y + .35, a[1]], [la[0], y + .35 + pe * la[2], la[1]], .5).intersect(caja(x0, x1, 0, 60, z0, z1)));
    }
    // coronación de piedra del muro exterior y muros que faltan
    const anillo = caja(x0, x1, p.base, 30, z0, z1).subtract(caja(32, 79, -9, 40, 34, 80)).subtract(casco([...crece(0, .9), ...crece(40, .9), ...crece(40, .9).map(([x, , z]) => [x, 60, z]), ...crece(0, .9).map(([x, , z]) => [x, 60, z])])); g.muro.push(anillo);
    const arq = caja(38.5, 69.5, 5.9, y + .1, 44.5, 75.5).subtract(caja(39.5, 68.5, 0, 20, 45.5, 74.5)); g.muro.push(arq);
  } else {
    for (const a of p.alas) { const q = ala(a); g.nucleo.push(q.nucleo); g.tejas.push(q.tejas); g.piedra.push(q.piedra);
      const [x0, x1, z0, z1] = a.r; let m = caja(x0, x1, p.base, a.y + .1, z0, z1); if (!p.macizo) m = m.subtract(caja(x0 + 2, x1 - 2, -9, a.y, z0 + 2, z1 - 2)); g.muro.push(m); }
    for (const s of p.salas) quita.push(caja(s[0], s[1], -9, s[4], s[2], s[3]));
  }
  // pasos: donde el juego pisa suelo bajo un muro nuevo se deja el hueco, con dintel
  let pasos = []; if (p.abre) { const r = h; for (const [x0, x1, z0, z1] of r) for (let x = Math.floor(x0); x < x1; x++) for (let z = Math.floor(z0); z < z1; z++) { const s = suelo(x + .5, z + .5); if (s !== null && s > -1 && s < 3.4) pasos.push(caja(x - .01, x + 1.01, -9, 6.2, z - .01, z + 1.01)); } }
  const hv = []; for (const [x, z, n, y] of p.ventanas || []) { const [a, b] = ventana(x, z, y, n); hv.push(a); g.vidrio.push(b); }
  if (p.roseton) { const [x, z, y, r] = p.roseton; hv.push(redonda(x, z, y, r, 1.2)); g.vidrio.push(redonda(x, z - 1, y, r + .1, .3)); }
  const M = molde(v, HOLGURA), otras = []; for (const o of ORDEN) { if (o === id) break; otras.push(...huella(PIEZAS[o]).filter(r => r[1] > v[0] && r[0] < v[1] && r[3] > v[2] && r[2] < v[3]).map(r => caja(r[0] - HOLGURA, r[1] + HOLGURA, -20, 80, r[2] - HOLGURA, r[3] + HOLGURA))); }
  const despues = []; for (const o of ORDEN.slice(ORDEN.indexOf(id) + 1)) for (const r of huella(PIEZAS[o])) if (r[1] > v[0] && r[0] < v[1] && r[3] > v[2] && r[2] < v[3]) { let c = caja(r[0], r[1], -20, 80, r[2], r[3]); for (const m of h) c = c.subtract(caja(m[0] - .01, m[1] + .01, -21, 81, m[2] - .01, m[3] + .01)); despues.push(c); }
  const tag = (l, k) => { if (!l.length) return nada; const m = une(l).asOriginal(); ids.set(m.originalID(), k); return m; };
  const fuera = une([...otras, ...despues]), N = tag(g.nucleo, 'nucleo');
  let muro = tag(g.muro, 'muro').subtract(une([...quita, ...pasos])); if (hv.length) muro = muro.subtract(une(hv)); let cuerpo = N; if (p.roseton) cuerpo = cuerpo.subtract(une(hv));
  let s = Manifold.union([muro, cuerpo, tag(g.tejas, 'tejas'), tag(g.piedra, 'piedra')]); if (p.torre) s = s.subtract(une(quita));
  if (g.vidrio.length) s = s.add(tag(g.vidrio, 'vidrio'));
  s = s.subtract(M).subtract(fuera);
  // dos aleros que se cruzan: cede el de la pieza posterior
  for (const o of hechas) { const c = s.intersect(o.s); if (c.volume() > 1e-5) s = s.subtract(une(c.decompose().map(q => { const b = q.boundingBox(), h = HOLGURA; return caja(b.min[0] - h, b.max[0] + h, b.min[1] - h, b.max[1] + h, b.min[2] - h, b.max[2] + h); }))); }
  // láminas de menos de 0,8 mm que deja el recorte: no se pueden imprimir y se quitan
  const tope = p.torre ? 25 : p.claustro ? 9 : Math.min(...p.alas.map(a => a.y)) - 1.2, giro = s.rotate([90, 0, 0]), fin = [];
  for (let y = s.boundingBox().min[1] + .1; y < tope; y += .2) { const c = giro.slice(y), x = c.subtract(c.offset(-.2, 'Miter').offset(.21, 'Miter')).decompose().filter(q => q.area() > .08); for (const q of x) fin.push(q.offset(.02, 'Miter').extrude(.24).translate([0, 0, y - .12]).rotate([-90, 0, 0])); }
  if (fin.length) s = s.subtract(une(fin));
  // si cada una tapa a la otra no habría orden de montaje: la posterior cede toda la vertical del cruce
  const tapa = (a, b) => [.3, 1, 2, 4, 7].some(k => a.translate([0, k, 0]).intersect(b).volume() > 1e-3);
  for (const o of hechas) if (tapa(s, o.s) && tapa(o.s, s)) { const pl = m => m.rotate([90, 0, 0]).project(), c = pl(s).intersect(pl(o.s)); s = s.subtract(une(c.decompose().map(q => { const b = q.bounds(), h = HOLGURA; return caja(b.min[0] - h, b.max[0] + h, -20, 80, -b.max[1] - h, -b.min[1] + h); }))); }
  const partes = s.decompose().sort((a, b) => b.volume() - a.volume()); return { id, p, s: partes[0], partes, v };
}
const ids = new Map(), hechas = [];

// ---------- Texturas nuevas, con los colores del juego ----------
const crc = (() => { const t = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }); return b => { let c = ~0; for (const x of b) c = t[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; }; })();
function png(w, h, f) { const raw = Buffer.alloc(h * (w * 3 + 1)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y), i = y * (w * 3 + 1) + 1 + x * 3; for (let k = 0; k < 3; k++) raw[i + k] = parseInt(c.slice(1 + k * 2, 3 + k * 2), 16); } const T = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + d.length + 4); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), 8 + d.length); return o; }, H = Buffer.alloc(13); H.writeUInt32BE(w); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), T('IHDR', H), T('IDAT', zlib.deflateSync(raw)), T('IEND', Buffer.alloc(0))]); }
const azar = (x, y, s = 1) => { let n = x * 374761393 + y * 668265263 + s * 1442695041 | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 2 ** 32; };
const tono = (l, r) => l[Math.min(l.length - 1, Math.floor(r * l.length))];
const rec = JSON.parse(fs.readFileSync(path.join(aqui, 'recursos.json'))).tex, trozo = k => Buffer.from(rec[k].split(',')[1], 'base64');
const TEX = {
  // teja curva: cada mancha de 8×14 px es una teja con su propio tueste
  teja: png(64, 64, (x, y) => { const c = Math.floor(x / 8), f = Math.floor(y / 8), r = azar(c, f); const base = r < .12 ? ['#7a4a34', '#8a563c'] : r < .3 ? ['#b5714c', '#a9673f'] : r < .42 ? ['#c08a63', '#b07a55'] : ['#a05f41', '#94573b', '#a86848']; return y % 8 === 7 ? '#6b3f2d' : tono(base, azar(x, y, 7)); }),
  madera: png(32, 32, (x, y) => y % 8 === 7 ? '#3d2a1e' : tono(['#6f4c34', '#7a553a', '#664530'], azar(x >> 2, y, 3))),
  piedra: png(32, 32, (x, y) => tono(['#cdae94', '#c2a288', '#b99a80', '#cdae94'], azar(x >> 1, y >> 1, 5))),
  vidrio: png(16, 16, (x, y) => (x + y) % 8 === 0 || (x - y + 16) % 8 === 0 ? '#5a4a44' : tono(['#8d9693', '#7f8a88'], azar(x >> 2, y >> 2, 9))),
  chicoL: trozo('chicoL'), chicoR: trozo('chicoR'), grandeL: trozo('grandeL'), grandeR: trozo('grandeR'),
};
const ESC = { teja: 8, madera: 4, piedra: 4, vidrio: 2 };
// Reparte triángulos por material y les da coordenadas de textura según hacia dónde miran
function caras(s, muro) {
  const m = s.getMesh(), G = {}, V = m.vertProperties, np = m.numProp; let k = 0;
  for (let t = 0; t < m.numTri; t++) {
    while (k + 1 < m.runIndex.length - 1 && t * 3 >= m.runIndex[k + 1]) k++;
    const de = ids.get(m.runOriginalID[k]) || 'corte', P = [0, 1, 2].map(i => { const q = m.triVerts[t * 3 + i] * np; return [V[q], V[q + 1], V[q + 2]]; });
    const a = P[1].map((v, i) => v - P[0][i]), b = P[2].map((v, i) => v - P[0][i]); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...n); if (l < 1e-9) continue; n = n.map(v => v / l);
    const A = n.map(Math.abs), lado = A[0] > A[2]; let mat;
    if (de === 'tejas') mat = 'teja'; else if (de === 'nucleo') mat = n[1] > .3 ? 'teja' : n[1] < -.5 ? 'madera' : A[1] < .3 ? muro + (lado ? 'R' : 'L') : 'piedra'; else if (de === 'vidrio') mat = 'vidrio'; else if (de === 'piedra') mat = 'piedra'; else mat = A[1] > .6 ? 'piedra' : muro + (lado ? 'R' : 'L');
    const uv = ([x, y, z]) => { if (ESC[mat]) { const e = ESC[mat]; return A[1] > .35 ? [(mat === 'teja' && A[0] > A[2] ? z : x) / e, (mat === 'teja' ? (A[0] > A[2] ? x : z) * 1.15 : z) / e] : [(lado ? z : x) / e, -y / e]; } return [(lado ? z : x) / 2, 1 - y / (32 / 19.596)]; };
    const g = G[mat] ||= { p: [], n: [], t: [], i: [], m: new Map() }; for (const q of P) { const d = [...q, ...n, ...uv(q)], c = d.map(v => Math.fround(v)).join(); let j = g.m.get(c); if (j === undefined) { j = g.p.length / 3; g.m.set(c, j); g.p.push(...q); g.n.push(...n); g.t.push(...d.slice(6)); } g.i.push(j); }
  }
  return G;
}
function glb(piezas) {
  const J = { asset: { version: '2.0', generator: 'abadia cubiertas' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: [{ magFilter: 9728, minFilter: 9986, wrapS: 10497, wrapT: 10497 }], accessors: [], bufferViews: [], buffers: [{}] }, B = []; let n = 0;
  const vista = (b, t) => { const q = Buffer.alloc((4 - b.length % 4) % 4); J.bufferViews.push({ buffer: 0, byteOffset: n, byteLength: b.length, ...(t ? { target: t } : {}) }); B.push(b, q); n += b.length + q.length; return J.bufferViews.length - 1; }, M = {};
  for (const k of Object.keys(TEX)) { J.images.push({ bufferView: vista(TEX[k]), mimeType: 'image/png', name: k }); J.textures.push({ sampler: 0, source: J.images.length - 1 }); J.materials.push({ name: k, pbrMetallicRoughness: { baseColorTexture: { index: J.textures.length - 1 }, metallicFactor: 0, roughnessFactor: 1 } }); M[k] = J.materials.length - 1; }
  for (const { p, G } of piezas) {
    const pr = []; for (const [k, g] of Object.entries(G)) { const at = {}; for (const [a, l, c] of [['POSITION', g.p, 3], ['NORMAL', g.n, 3], ['TEXCOORD_0', g.t, 2]]) { const f = Float32Array.from(l), ac = { bufferView: vista(Buffer.from(f.buffer), 34962), componentType: 5126, count: f.length / c, type: 'VEC' + c }; if (c === 3 && a === 'POSITION') { ac.min = [0, 1, 2].map(i => f.reduce((m, v, j) => j % 3 === i ? Math.min(m, v) : m, 1e9)); ac.max = [0, 1, 2].map(i => f.reduce((m, v, j) => j % 3 === i ? Math.max(m, v) : m, -1e9)); } J.accessors.push(ac); at[a] = J.accessors.length - 1; } const ix = Uint32Array.from(g.i); J.accessors.push({ bufferView: vista(Buffer.from(ix.buffer), 34963), componentType: 5125, count: ix.length, type: 'SCALAR' }); pr.push({ attributes: at, indices: J.accessors.length - 1, material: M[k] }); }
    J.meshes.push({ name: p.nombre, primitives: pr }); J.nodes.push({ name: p.nombre, mesh: J.meshes.length - 1 }); J.scenes[0].nodes.push(J.nodes.length - 1);
  }
  const bin = Buffer.concat(B); J.buffers[0].byteLength = bin.length; let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const c = Buffer.alloc(20), d = Buffer.alloc(8); c.write('glTF'); c.writeUInt32LE(2, 4); c.writeUInt32LE(28 + js.length + bin.length, 8); c.writeUInt32LE(js.length, 12); c.write('JSON', 16); d.writeUInt32LE(bin.length); d.write('BIN\0', 4); return Buffer.concat([c, js, d, bin]);
}
function stl(s) {   // milímetros, Z hacia arriba, apoyada en el origen
  const m = s.getMesh(), V = m.vertProperties, np = m.numProp, b = s.boundingBox(), o = Buffer.alloc(84 + m.numTri * 50); o.writeUInt32LE(m.numTri, 80);
  for (let t = 0; t < m.numTri; t++) for (let i = 0; i < 3; i++) { const q = m.triVerts[t * 3 + i] * np, e = 84 + t * 50 + 12 + i * 12; o.writeFloatLE((V[q] - b.min[0]) * MM, e); o.writeFloatLE((b.max[2] - V[q + 2]) * MM, e + 4); o.writeFloatLE((V[q + 1] - b.min[1]) * MM, e + 8); } return o;
}

const pide = IMP ? null : process.argv[3]; for (const id of ORDEN) { if (pide && id !== pide) continue; const t = Date.now(), r = pieza(id); hechas.push(r); const b = r.s.boundingBox(), d = [0, 1, 2].map(i => ((b.max[i] - b.min[i]) * MM).toFixed(0)); console.log(id.padEnd(12), r.s.status?.() ?? '', 'tri', r.s.numTri(), 'mm', d.join('×'), 'sueltas', r.partes.length - 1, r.partes.slice(1, 5).map(q => { const c = q.boundingBox(); return q.volume().toFixed(1) + '@' + c.min.map(v => v.toFixed(0)) + '/' + c.max.map(v => v.toFixed(0)); }).join(' '), Date.now() - t + 'ms'); }
// ---------- Comprobación: nada se atraviesa, ni puesta ni al levantarla ----------
let mal = 0; for (const r of hechas) { const a = real(r.v), q = [0, .5, 2, 6, 14].map(k => r.s.translate([0, k, 0]).intersect(a).volume()); let c = 0; for (const o of hechas) if (o !== r) c += r.s.intersect(o.s).volume(); if (Math.max(...q, c) > 1e-3) mal++; console.log('encaje', r.id.padEnd(12), 'con la abadía', q.map(x => x.toFixed(3)).join(' '), '| con otras', c.toFixed(3)); }
// Orden de montaje: una pieza con el alero sobre otra se pone después
const tras = new Map(hechas.map(r => [r.id, new Set()])); for (const a of hechas) for (const b of hechas) if (a !== b && [.3, 1, 2, 4, 7].some(k => a.s.translate([0, k, 0]).intersect(b.s).volume() > 1e-3)) tras.get(b.id).add(a.id);
const orden = []; while (orden.length < hechas.length) { const s = hechas.find(r => !orden.includes(r.id) && [...tras.get(r.id)].every(x => orden.includes(x))); if (!s) { console.log('sin orden posible', [...tras].map(([k, v]) => k + '<' + [...v])); break; } orden.push(s.id); } console.log('montaje', orden.join(' > '));
// Goteras: palmos de planta bajo techo que ninguna pieza cubre, sin contar las juntas de holgura
if (!pide) { const pl = m => m.rotate([90, 0, 0]).project(), zona = une(hechas.flatMap(r => huella(r.p)).map(r => caja(r[0], r[1], 0, 1, r[2], r[3]))), hay = hechas.map(r => pl(r.s)).reduce((a, b) => a.add(b)); const q = pl(zona).subtract(hay).offset(-.2, 'Miter').offset(.2, 'Miter').decompose().filter(c => c.area() > .1); console.log('goteras', q.length, q.map(c => { const b = c.bounds(); return `${c.area().toFixed(1)}@x${b.min[0].toFixed(1)}..${b.max[0].toFixed(1)} z${(-b.max[1]).toFixed(1)}..${(-b.min[1]).toFixed(1)}`; }).join(' ')); }
console.log(mal ? `${mal} piezas chocan` : 'todas encajan');
if (IMP) { (await import('./despiece.mjs')).default({ doc, w3, caja, casco, une, H: HOLGURA, hechas, orden, ids, caras, glb, stl, SAL, MM, abadia, PIEZAS }); }
else if (!pide) {
  for (const r of hechas) { r.G = caras(r.s, r.p.muro || 'grande'); fs.writeFileSync(path.join(SAL, r.id + '.stl'), stl(r.s)); }
  fs.writeFileSync(path.join(SAL, 'cubiertas.glb'), glb(hechas));
  fs.writeFileSync(path.join(SAL, 'montaje.json'), JSON.stringify(orden.map(id => ({ id, nombre: PIEZAS[id].nombre }))));
}

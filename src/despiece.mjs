// Parte la abadía imprimible para la cama, comprueba todo el montaje y lo exporta a ../impresion.
import fs from 'node:fs'; import path from 'node:path';
export default function (k) {
  const { w3, caja, casco, une, ids, hechas, orden, SAL, MM } = k, A = k.abadia(k), { SUELO, CX, CZ, JUNTA, extra } = A, lista = [], mayor = m => m.decompose().sort((a, b) => b.volume() - a.volume());
  // Cortes de la planta baja, con clavijas de 3 mm donde hay macizo a los dos lados
  const R = .75, FONDO = 2.6, clav = []; let p0 = A.p0; const y = SUELO + 1.6;
  const eje = (x, z, dx) => A.cil(R + .06, R + .06, -FONDO, FONDO).rotate(dx ? [0, 0, 90] : [90, 0, 0]).translate([x, y, z]), cabe = (x, z, dx) => { const b = dx ? caja(x - 3.4, x + 3.4, SUELO + .1, y + 1.5, z - 1.6, z + 1.6) : caja(x - 1.6, x + 1.6, SUELO + .1, y + 1.5, z - 3.4, z + 3.4); return b.subtract(p0).volume() < 1e-3; };
  const pon = (L, a, b, f, dx) => { let u = -99; for (let q = a; q < b; q += 1) if (q - u >= 14 && cabe(...f(q), dx)) { clav.push(eje(...f(q), dx)); u = q; } };
  const bb = p0.boundingBox(); pon(0, bb.min[2], CZ - 4, q => [CX, q], true); pon(0, CZ + 4, bb.max[2], q => [CX, q], true); pon(0, bb.min[0], bb.max[0], q => [q, CZ], false);
  p0 = p0.subtract(une(clav));
  const saliente = j => caja(-200, -36 + j, -50, 90, 70, CZ + 2 + j), zona = (n, nombre, x0, x1, z0, z1, f = m => m) => { const c = mayor(p0.intersect(f(caja(x0, x1, -50, 90, z0, z1)))); if (c.length) lista.push({ id: n, p: { nombre, muro: 'grande' }, s: c[0], resto: c.slice(1) }); };
  zona('abadia-1-oeste', 'Planta baja, oeste', -200, CX - JUNTA, -99, CZ - JUNTA, m => m.add(saliente(-JUNTA))); zona('abadia-2-este', 'Planta baja, este', CX + JUNTA, 200, -99, CZ - JUNTA); zona('abadia-3-terrazas', 'Planta baja, terrazas del sur', -200, CX - JUNTA, CZ + JUNTA, 200, m => m.subtract(saliente(JUNTA))); zona('abadia-4-sur', 'Planta baja, entrada', CX + JUNTA, 200, CZ + JUNTA, 200);
  lista.push({ id: 'abadia-5-scriptorium', p: { nombre: 'Scriptorium', muro: 'chico' }, s: A.p1, resto: [] }, { id: 'abadia-6-biblioteca', p: { nombre: 'Biblioteca, planta', muro: 'chico' }, s: A.p2, resto: [] });
  if (extra.length) { const e = une(extra); for (const r of hechas) { const c = mayor(r.s.subtract(e)); r.s = c[0]; r.resto = c.slice(1); } }
  const todo = [...lista, ...orden.map(id => ({ ...hechas.find(r => r.id === id), id: 'cubierta-' + id }))]; console.log('clavijas', clav.length);
  for (const r of todo) { const b = r.s.boundingBox(), t = [0, 2, 1].map(i => (b.max[i] - b.min[i]) * MM); console.log(r.id.padEnd(22), r.s.status(), t.map(v => v.toFixed(0)).join('×'), 'mm', (r.s.volume() * 8 / 1000).toFixed(0), 'cm3', t[0] > 215 || t[1] > 215 ? 'NO CABE' : '', (r.resto || []).filter(c => Math.abs(c.volume()) > .1).map(c => 'suelta ' + c.volume().toFixed(1) + '@' + c.boundingBox().min.map(v => v.toFixed(0))).join(' ')); }
  let mal = 0; for (let i = 0; i < todo.length; i++) for (let j = 0; j < i; j++) { const q = [0, .5, 2, 5, 12].map(h => todo[i].s.translate([0, h, 0]).intersect(todo[j].s).volume()); if (Math.max(...q) > 1e-3) { mal++; console.log('choca', todo[i].id, todo[j].id, q.map(v => v.toFixed(3)).join(' ')); } }
  console.log(mal ? mal + ' choques' : 'montaje limpio: ninguna pieza toca a otra, ni al bajarla en su orden');
  // Asiento: bajada 0,4 mm, cada pieza debe tocar las de debajo alrededor de su centro de masas
  for (let i = 4; i < todo.length; i++) {
    const c = todo[i].s.translate([0, -.2, 0]), t = todo.slice(0, i).map(r => c.intersect(r.s)).filter(m => m.volume() > 1e-3).map(A.pl); if (!t.length) { console.log('SIN APOYO', todo[i].id); continue; }
    const h = t.reduce((a, b) => a.add(b)).hull(), m = todo[i].s.getMesh(), V = m.vertProperties, n = m.numProp; let v = 0, x = 0, z = 0;
    for (let q = 0; q < m.numTri; q++) { const [a, b, d] = [0, 1, 2].map(j => { const o = m.triVerts[q * 3 + j] * n; return [V[o], V[o + 1], V[o + 2]]; }), w = a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0]); v += w; x += w * (a[0] + b[0] + d[0]); z += w * (a[2] + b[2] + d[2]); }
    const X = x / v / 4, Z = -z / v / 4, P = h.toPolygons()[0]; let s = 0; P.forEach((p, j) => { const q = P[(j + 1) % P.length]; if ((q[0] - p[0]) * (Z - p[1]) - (q[1] - p[1]) * (X - p[0]) < 0) s++; }); console.log('asiento', todo[i].id, s ? 'VUELCA' : 'estable');
  }
  if (process.argv.includes('--mira')) return;
  const cl = A.cil(R, R, 0, 2 * FONDO - .3), n = clav.length + 2, juego = une(Array.from({ length: n }, (_, i) => cl.translate([i % 6 * 3, 0, Math.floor(i / 6) * 3])));
  for (const f of fs.readdirSync(SAL)) if (f.endsWith('.stl')) fs.unlinkSync(path.join(SAL, f));
  todo.forEach((r, i) => fs.writeFileSync(path.join(SAL, String(i + 1).padStart(2, '0') + '-' + r.id.replace(/-\d-/, '-') + '.stl'), k.stl(r.s)));
  fs.writeFileSync(path.join(SAL, '00-clavijas.stl'), k.stl(juego));
  for (const r of todo) r.G = k.caras(r.s, r.p.muro || 'grande');
  fs.writeFileSync(path.join(SAL, 'montaje.glb'), k.glb(todo));
}

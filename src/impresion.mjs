// Abadía imprimible: mismas piezas que escena.json, macizas y sin nada más fino que 1,2 mm en planta. La llama cubiertas.mjs --imprimir.
export const GR = { balaustre: .6, paso: 1.3, barandal: .36, fondo: .7, fuste: 1.2, capitel: 1.3, friso: .2, relieve: .25 };
const SUELO = -6.7, CX = -14, CZ = 82, JUNTA = .05;   // base común y cortes para camas de 220 mm

export function abadia({ doc, w3, caja, casco, une, H }) {
  const { Manifold } = w3, cil = (r0, r1, y0, y1, x = 0, z = 0) => Manifold.cylinder(y1 - y0, r0, r1, 20).rotate([-90, 0, 0]).translate([x, y0, z]);
  const c = (w, h, d, x = 0, y = 0, z = 0) => caja(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2);
  const columna = (alto, x = 0) => [c(GR.capitel, .4, GR.capitel, x), cil(GR.fuste / 2, GR.fuste / 2, .3, alto - .3, x), cil(GR.fuste / 2, GR.capitel / 2, alto - .8, alto - .35, x), c(GR.capitel, .4, GR.capitel, x, alto - .4)];
  const perfil = (w, h, k, z0, z1) => { const q = [[-w / 2, 0], [w / 2, 0]]; for (let i = 0; i <= 10; i++) { const t = Math.PI * i / 10; q.push([Math.cos(t) * w / 2, h - k + Math.sin(t) * k]); } return casco(q.flatMap(([a, b]) => [[a, b, z0], [a, b, z1]])); };
  const F = {
    bloque: o => [c(o.w, o.h, o.d), ...(o.frisos || []).filter(y => y > 0 && y < o.h).map(y => c(o.w + 2 * GR.friso, .7, o.d + 2 * GR.friso, 0, y - .7))],
    columna: o => columna(o.h),
    arco: o => {
      const R = o.w / 2, s = Math.min(.9, (o.h - o.hc) * .3), y0 = o.hc + s, A = o.h - y0, r = [], n = 16, pt = (a, e) => [Math.cos(a) * (R + (e ? .5 : -.5)), y0 + Math.sin(a) * (e ? A : Math.max(.1, A - .95))];
      for (const x of [-R, R]) r.push(...columna(o.hc, x), c(1, s + .01, 1, x, o.hc - .01));
      for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n; r.push(casco([pt(a, 1), pt(b, 1), pt(b, 0), pt(a, 0)].flatMap(([x, y]) => [[x, y, -.5], [x, y, .5]]))); } return r;
    },
    balaustrada: o => { const n = Math.max(1, Math.round(o.w / GR.paso)), p = o.w / n, b = GR.balaustre, r = [c(o.w, GR.barandal, GR.fondo), c(o.w, GR.barandal, GR.fondo, 0, o.h - GR.barandal)]; for (let i = 0; i < n; i++) r.push(c(b, o.h - .1, b, -o.w / 2 + p * (i + .5))); return r; },
    escalera: o => { const n = Math.max(1, Math.round(o.pasos)), d = o.d / n, h = o.h / n; return Array.from({ length: n }, (_, i) => c(o.w, h * (n - i), d + .002, 0, 0, -o.d / 2 + d * (i + .5))); },
    piramide: o => [casco([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * o.w / 2, 0, b * o.d / 2]).concat([[-.25, o.h, -.25], [.25, o.h, .25], [.25, o.h, -.25], [-.25, o.h, .25]]))],
    ventana: o => [perfil(o.w, o.h, o.gotica ? o.w * .95 : o.w / 2, -.3, GR.relieve)],
    puerta: o => [perfil(o.w, o.h, Math.min(o.w / 2, o.h - .1), -.3, GR.relieve), ...[.14, .5].map(y => c(o.w * .86, .35, .4, 0, o.h * y, .25))],
    mueble: o => {
      const { w, h, d } = o, r = [];
      if (o.clase === 'cama') return [c(w, h * .75, d), c(w * .22, h, d * .8, -w * .36), c(.6, h * 1.6, d, -w / 2 + .3)];
      if (o.clase === 'estante') return [c(w, h * .85, d), c(w, .35, d + .4, 0, 0), c(w, .35, d + .4, 0, h / 2)];
      if (o.clase === 'atril') r.push(casco([[h - .5, 1], [h, -1], [0, 1], [0, -1]].flatMap(([y, z]) => [-w / 2, w / 2].map(x => [x, y, z * d / 2])))); else r.push(c(w, h, d));
      for (let i = 0; i < (o.platos || 0); i++) r.push(cil(.55, .5, h - .1, h + .2, ((i + .5) / o.platos - .5) * w * .9));
      for (let i = 0; i < (o.velas || 0); i++) r.push(cil(.4, .32, h - .1, h + 1.2, (i - (o.velas - 1) / 2) * 1.1)); return r;
    },
  };
  const P = [[], [], []], bajos = [[], [], []];
  for (const o of doc.objs) {
    if (o.oculto || o.t === 'monje') continue; const r = doc.estancias[o.r], p = o.p.map((v, i) => v + r.p[i]), q = { ...o };
    // planta baja: lo que pisa el terreno se maciza hasta la base
    if (r.planta === 0 && o.t === 'bloque' && p[1] < 1) { const e = p[1] - SUELO; p[1] = SUELO; q.h += e; q.frisos = o.frisos?.map(y => y + e); }
    const g = F[o.t](q); if (!['bloque', 'escalera', 'ventana', 'puerta'].includes(o.t)) { const z = une(g), f = z.rotate([90, 0, 0]).slice(.05); if (!f.isEmpty()) g.push(f.extrude(.65).rotate([-90, 0, 0]).translate([0, -.6, 0])); }   // se hunde un poco en lo que lo sostiene
    const m = une(g).rotate([0, o.ry || 0, 0]).translate(p); P[r.planta].push(m);
    const b = m.boundingBox(); bajos[r.planta].push(caja(b.min[0] - H, b.max[0] + H, -30, b.max[1] + H / 2, b.min[2] - H, b.max[2] + H));
  }
  const pl = m => m.rotate([90, 0, 0]).project(), alza = (q, y0, y1) => q.extrude(y1 - y0).rotate([-90, 0, 0]).translate([0, y0, 0]);
  let [p0, p1, p2] = P.map(une); p0 = p0.add(alza(pl(p0).offset(4, 'Miter').offset(-4, 'Miter'), SUELO, SUELO + 1));
  // Un solo cuerpo por planta: se rellenan huecos cerrados y lo que flotaba se une por el lado o baja como pilar
  const extra = [], huerfanos = [], ata = (m, n, quita) => {
    const q = m.decompose().filter(c => c.volume() > .5).sort((a, b) => b.volume() - a.volume()); let t = q[0];
    for (let c of q.slice(1)) {
      let g = une([c, ...[[.6, 0], [-.6, 0], [0, .6], [0, -.6]].map(([x, z]) => c.translate([x, 0, z]))]); if (quita) g = g.subtract(quita);
      if (g.intersect(t).volume() < .25) { // un dintel suelto recibe dos jambas; lo estrecho, un pilar
        const b = c.boundingBox(), X = b.max[0] - b.min[0], Z = b.max[2] - b.min[2]; let p = alza(pl(c), b.min[1] - 6, b.min[1] + .1);
        if (Math.max(X, Z) > 2.5) p = p.subtract(X > Z ? caja(b.min[0] + .8, b.max[0] - .8, -40, b.min[1], b.min[2] - 1, b.max[2] + 1) : caja(b.min[0] - 1, b.max[0] + 1, -40, b.min[1], b.min[2] + .8, b.max[2] - .8));
        g = c.add(p); if (quita) g = g.subtract(quita); g = g.decompose().sort((a, b) => b.intersect(c).volume() - a.intersect(c).volume())[0]; console.log('pilar en planta', n, b.min.map(v => +v.toFixed(1)), b.max.map(v => +v.toFixed(1))); }
      for (const d of g.decompose()) { const b = d.boundingBox(), k = caja(b.min[0] - H, b.max[0] + H, -30, b.max[1] + H / 2, b.min[2] - H, b.max[2] + H); bajos[n].push(k); extra.push(k); }
      if (n && t.add(g).decompose().filter(d => d.volume() > 1).length > 1) { const b = c.boundingBox(); huerfanos.push([c.add(alza(pl(c), b.min[1] - 7, b.min[1] + .1)), caja(b.min[0] - H, b.max[0] + H, -30, b.max[1] + H / 2, b.min[2] - H, b.max[2] + H)]); } else t = t.add(g);   // si no se apoya en su planta, va con la de abajo
    }
    const r = t.decompose().filter(c => c.volume() > 0).sort((a, b) => b.volume() - a.volume()); if (r.length > 1) console.log('sueltos en planta', n, r.slice(1).map(c => [c.volume().toFixed(2), c.boundingBox().min.map(v => v.toFixed(0)) + ''])); return r[0];
  };
  p0 = ata(p0, 0); const b0 = une(bajos[0]); p1 = ata(p1.subtract(b0), 1, b0); const b1 = une([b0, ...bajos[1]]); p2 = ata(p2.subtract(b1), 2, b1);
  for (const [m, k] of huerfanos) { p0 = p0.add(m); p1 = p1.subtract(k); }
  const lima = m => { const g = m.rotate([90, 0, 0]), b = m.boundingBox(), f = []; for (let y = b.min[1] + .1; y < b.max[1]; y += .2) { const s = g.slice(y), x = s.subtract(s.offset(-.2, 'Miter').offset(.21, 'Miter')).decompose().filter(q => q.area() > .08); for (const q of x) f.push(alza(q.offset(.02, 'Miter'), y - .12, y + .12)); } return f.length ? m.subtract(une(f)).decompose().sort((a, b) => b.volume() - a.volume())[0] : m; };
  p1 = lima(p1); p2 = lima(p2); console.log('pasan a la planta baja', huerfanos.length, '· cuerpos de la planta baja', p0.decompose().filter(c => c.volume() > .1).length);
  return { p0, p1, p2, extra, SUELO, CX, CZ, JUNTA, pl, alza, cil };
}

// Piezas paramétricas: cada objeto de la escena se convierte aquí en geometría con nombre.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const lisos = { rosa: '#d3ada1', rosaOscuro: '#a87f74', rosaClaro: '#e3c8bc', peldano: '#c9c5ae', sombra: '#837e69', vidrio: '#8d9693', plomo: '#5a4a44', dovela: '#dabcb0', piel: '#e9b49a', tela: '#f3e2d8', oro: '#d9a01e', plato: '#93a6ad', libroA: '#7a3024', libroB: '#5a5a24', libroC: '#4a3f52', cal: '#cdc9b4' };
export const muros = { chico: 'Ladrillo pequeño', grande: 'Sillar grande', liso: 'Piedra rosa' };
export const clases = { mesa: 'Mesa o banco', altar: 'Mesa con mantel', cama: 'Cama', atril: 'Escritorio', estante: 'Estante con libros' };
export const suelos = { losa: 'Losas', rombo: 'Empedrado', damero: 'Damero', arena: 'Arena', teja: 'Teja', madera: 'Madera', barro: 'Barro', liso: 'Piedra clara' };
const tex = {}, mats = {};
export function cargarTexturas(fuentes) {
  return Promise.all(Object.entries(fuentes).map(([k, url]) => new Promise(ok => new THREE.TextureLoader().load(url, t => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 8;
    t.colorSpace = THREE.SRGBColorSpace; t.name = k; tex[k] = t; ok();
  }))));
}
// Como en el juego: la cara izquierda siempre se ve clara y la derecha oscura, así que se intercambian al girar la cámara
const pareja = { grandeL: 'grandeR', grandeR: 'grandeL', chicoL: 'chicoR', chicoR: 'chicoL', rosa: 'rosaOscuro', rosaOscuro: 'rosa' };
let cruzado = false;
function viste(m) {
  const { clave, tinte } = m.userData, k = cruzado && pareja[clave] || clave;
  if (tex[k]) { m.map = tex[k]; m.color.set(tinte); } else m.color.set(lisos[k] || k).multiply(new THREE.Color(tinte));
}
export function orienta(impar) { if (impar !== cruzado) { cruzado = impar; Object.values(mats).forEach(viste); } }
export function material(clave, tinte = '#ffffff') {
  const id = clave + tinte;
  if (!mats[id]) {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide });
    m.name = tinte === '#ffffff' ? clave : `${clave} ${tinte}`; m.userData = { clave, tinte }; viste(m); mats[id] = m;
  }
  return mats[id];
}
const TILE = 2, ALTO = 32 / 19.596;   // una baldosa de textura cubre 2 casillas o 32 px de alto

// Caja con base en y=0; devuelve tres geometrías: frentes (±z), costados (±x), tapas (±y)
function caja(w, h, d, x = 0, y = 0, z = 0) {
  const cara = (a, b, c, e, uv) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...e], 3));
    const [u, v] = uv; g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
    g.computeVertexNormals(); return g;
  };
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
  return {
    frente: [cara([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], [w / TILE, h / ALTO]), cara([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], [w / TILE, h / ALTO])],
    costado: [cara([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], [d / TILE, h / ALTO]), cara([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], [d / TILE, h / ALTO])],
    tapa: [cara([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [w / TILE, d / TILE]), cara([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [w / TILE, d / TILE])],
  };
}
const plana = g => { const p = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'uv'].includes(k)) p.deleteAttribute(k); return p; };

class Montaje {
  constructor(tinte) { this.t = tinte; this.g = {}; }
  pon(mat, ...gs) { (this.g[mat] ||= []).push(...gs.flat().map(plana)); return this; }
  caja(mf, mc, mt, ...a) { const c = caja(...a); return this.pon(mf, c.frente).pon(mc, c.costado).pon(mt, c.tapa); }
  fin() {
    const G = new THREE.Group();
    for (const [k, gs] of Object.entries(this.g)) { const m = new THREE.Mesh(mergeGeometries(gs), material(k, this.t)); m.name = k; m.castShadow = m.receiveShadow = true; G.add(m); }
    return G;
  }
}
const deMuro = m => m === 'liso' ? ['rosa', 'rosaOscuro'] : [m + 'L', m + 'R'];
const deTecho = m => m === 'liso' ? 'peldano' : m;

const F = {
  bloque(o, M) {
    const [f, c] = deMuro(o.muro); M.caja(f, c, deTecho(o.techo), o.w, o.h, o.d);
    for (const y of o.frisos || []) if (y > 0 && y < o.h) {
      const h = 14 / 19.596, k = caja(o.w + .24, h, o.d + .24, 0, y - h / 2, 0);
      for (const g of [...k.frente, ...k.costado]) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) > 0 ? 1 : 0); }
      M.pon('friso', k.frente, k.costado).pon('rosaClaro', k.tapa);
    }
  },
  columna(o, M, x = 0, alto = o.h) {
    const w = o.w || 1.1;
    M.caja('rosa', 'rosaOscuro', 'rosaClaro', w, .22, w, x, 0, 0);
    M.caja('rosa', 'rosaOscuro', 'rosaClaro', w * .85, .16, w * .85, x, .22, 0);
    const f = new THREE.CylinderGeometry(w * .4, w * .43, alto - .95, 12, 1, true); f.translate(x, (alto - .95) / 2 + .38, 0); M.pon('estria', f);
    const c = new THREE.CylinderGeometry(w * .55, w * .34, .32, 12); c.translate(x, alto - .41, 0); M.pon('rosa', c);
    M.caja('rosa', 'rosaOscuro', 'rosaClaro', w, .25, w, x, alto - .25, 0);
  },
  arco(o, M) {
    const R = o.w / 2; F.columna({ w: 1 }, M, -R, o.hc); F.columna({ w: 1 }, M, R, o.hc);
    const g = .5, fondo = 1, salmer = Math.min(.9, (o.h - o.hc) * .3), n = 9;
    M.caja('rosaClaro', 'rosaOscuro', 'rosa', 2 * g, salmer, fondo, -R, o.hc, 0); M.caja('rosaClaro', 'rosaOscuro', 'rosa', 2 * g, salmer, fondo, R, o.hc, 0);
    const y0 = o.hc + salmer, A = o.h - y0, pt = (a, ext) => [Math.cos(a) * (R + (ext ? g : -g)), y0 + Math.sin(a) * (ext ? A : Math.max(.1, A - .95))];
    for (let i = 0; i < n; i++) {
      const s = new THREE.Shape(), a = Math.PI * i / n, b = Math.PI * (i + 1) / n - .035, m = (a + b) / 2;
      s.moveTo(...pt(a, 1)); s.lineTo(...pt(m, 1)); s.lineTo(...pt(b, 1)); s.lineTo(...pt(b, 0)); s.lineTo(...pt(m, 0)); s.lineTo(...pt(a, 0)); s.closePath();
      const e = new THREE.ExtrudeGeometry(s, { depth: fondo, bevelEnabled: false }); e.translate(0, 0, -fondo / 2); M.pon(i % 3 === 1 ? 'dovela' : 'rosaClaro', e);
    }
  },
  balaustrada(o, M) {
    M.caja('friso', 'friso', 'rosaClaro', o.w, .2, .42); M.caja('rosaClaro', 'rosa', 'rosaClaro', o.w, .2, .42, 0, o.h - .2, 0);
    const n = Math.max(1, Math.round(o.w * 2)), p = o.w / n;
    for (let i = 0; i < n; i++) M.caja('rosaClaro', 'rosaOscuro', 'rosa', .2, o.h - .4, .2, -o.w / 2 + p * (i + .5), .2, 0);
  },
  escalera(o, M) {
    const n = Math.max(1, Math.round(o.pasos)), d = o.d / n, h = o.h / n;   // el peldaño más alto queda en -z
    for (let i = 0; i < n; i++) M.caja('sombra', 'sombra', 'cal', o.w, h * (n - i), d, 0, 0, -o.d / 2 + d * (i + .5));
  },
  piramide(o, M) {
    const [f, c] = deMuro(o.muro || 'chico'), a = o.w / 2, b = o.d / 2, h = o.h;
    const t = (p, q, l) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...q, 0, h, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, l / TILE, 0, l / TILE / 2, h / ALTO], 2)); g.computeVertexNormals(); return g; };
    M.pon(f, t([-a, 0, b], [a, 0, b], o.w), t([a, 0, -b], [-a, 0, -b], o.w)).pon(c, t([a, 0, b], [a, 0, -b], o.d), t([-a, 0, -b], [-a, 0, b], o.d));
  },
  ventana(o, M) {
    const perfil = (w, h) => { const s = new THREE.Shape(), r = w / 2, k = o.gotica ? w * .95 : w * .5, y = h - k; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, y); if (o.gotica) { s.quadraticCurveTo(r, y + k * .6, 0, h); s.quadraticCurveTo(-r, y + k * .6, -r, y); } else s.absarc(0, y, r, 0, Math.PI); s.closePath(); return s; };
    const placa = (w, h, y, z, f) => { const g = new THREE.ExtrudeGeometry(perfil(w, h), { depth: f, bevelEnabled: false, curveSegments: 8 }); g.translate(0, y, z); return g; };
    M.pon(o.gotica ? 'rosaOscuro' : 'chicoL', placa(o.w, o.h, 0, 0, .06)).pon('plomo', placa(o.w * .84, o.h * .93, .1, .02, .08)).pon('vidrio', placa(o.w * .7, o.h * .86, .18, .04, .1));
    if (o.gotica) M.caja('plomo', 'plomo', 'plomo', .1, o.h * .84, .12, 0, .18, .1).caja('rosaClaro', 'rosa', 'rosaClaro', o.w * 1.1, .18, .4, 0, -.1, .1);
  },
  puerta(o, M) {
    const f = h => { const s = new THREE.Shape(), r = o.w / 2, y = Math.max(.1, h - r); s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, y); s.absarc(0, y, r, 0, Math.PI); s.closePath(); return s; };
    const g = new THREE.ExtrudeGeometry(f(o.h), { depth: .12, bevelEnabled: false, curveSegments: 8 }); M.pon('#5f7f92', g);
    for (const x of [-.3, 0, .3]) M.caja('#33485a', '#33485a', '#33485a', .08, o.h * .62, .06, x * o.w, o.h * .1, .15);
    for (const y of [.14, .4, .66]) M.caja('#a9c0c9', '#a9c0c9', '#a9c0c9', o.w * .86, .1, .06, 0, o.h * y, .16);
  },
  mueble(o, M) {
    const { w, h, d } = o, patas = () => { const n = Math.max(2, Math.round(w / 3) + 1); for (let i = 0; i < n; i++) M.caja('#8a5a42', '#5d3a2c', '#8a5a42', .35, h - .2, d * .8, -w / 2 + .35 + (w - .7) * i / (n - 1)); };
    if (o.clase === 'cama') { M.caja('rosa', 'rosaOscuro', 'tela', w, h * .75, d).caja('tela', 'tela', 'tela', w * .22, h * .25, d * .8, -w * .36, h * .75).caja('rosaOscuro', 'rosaOscuro', 'rosa', .2, h * 1.6, d, -w / 2 + .1); return; }
    if (o.clase === 'estante') {
      for (const y of [0, h / 2]) { M.caja('madera', 'madera', 'madera', w, .14, d, 0, y); const n = Math.round(w / .4); for (let i = 0; i < n; i++) { const c = ['libroA', 'libroB', 'libroC'][(i * 7 + (y ? 1 : 0)) % 3]; M.caja(c, c, c, .32, h * (.3 + (i * 5 % 4) * .035), d * .7, -w / 2 + (i + .5) * w / n, y + .14); } } return;
    }
    if (o.clase === 'altar') M.caja('rosaClaro', 'rosa', 'tela', w, h, d);
    else if (o.clase === 'atril') { patas(); M.caja('madera', 'madera', 'madera', w, .2, d, 0, h - .5); const g = new THREE.BoxGeometry(w, .12, d * .95); g.rotateX(.3); g.translate(0, h - .15, 0); M.pon('madera', g); }
    else { patas(); M.caja('madera', 'madera', 'madera', w, .2, d, 0, h - .2); }
    for (let i = 0; i < (o.platos || 0); i++) { const g = new THREE.CylinderGeometry(.55, .4, .12, 14); g.translate(((i + .5) / o.platos - .5) * w * .9, h + .06, 0); M.pon('plato', g); }
    for (let i = 0; i < (o.velas || 0); i++) { const x = (i - (o.velas - 1) / 2) * .9; for (const [c, r, a, y] of [['oro', .22, .5, 0], ['cal', .1, 1.2, .5]]) { const g = new THREE.CylinderGeometry(r, r, a, 8); g.translate(x, h + y + a / 2, 0); M.pon(c, g); } }
  },
  monje(o, M) {
    const h = o.h, H = o.habito, s = (g, x, y, z) => (g.translate(x, y, z), g);
    const perfil = [[.34, 0], [.3, .1], [.23, .42], [.25, .62], [.2, .74], [.08, .8]].map(([r, y]) => new THREE.Vector2(r * h * .62, y * h));
    M.pon(H, new THREE.LatheGeometry(perfil, 12));
    for (const l of [-1, 1]) { const b = new THREE.CapsuleGeometry(.05 * h, .2 * h, 3, 8); b.rotateX(-.9); M.pon(H, s(b, l * .14 * h, .56 * h, .09 * h)); M.pon('piel', s(new THREE.SphereGeometry(.036 * h, 8, 6), l * .11 * h, .49 * h, .21 * h)); }
    M.pon('piel', s(new THREE.SphereGeometry(.095 * h, 12, 10), 0, .88 * h, .015 * h));
    M.pon(o.pelo, s(new THREE.SphereGeometry(.108 * h, 12, 8, 0, 7, 0, 1.45), 0, .89 * h, -.02 * h));
    if (o.nombre !== 'Adso') M.pon(o.pelo, s(new THREE.SphereGeometry(.06 * h, 8, 6), 0, .82 * h, .06 * h));
    const c = new THREE.TorusGeometry(.145 * h, .015 * h, 5, 14); c.rotateX(Math.PI / 2); M.pon('cal', s(c, 0, .43 * h, 0));
  },
};
export const tipos = {
  bloque: { nombre: 'Bloque / muro', crea: { w: 4, h: 4, d: 2, muro: 'chico', techo: 'teja' } },
  suelo: { nombre: 'Suelo', crea: { t: 'bloque', w: 6, h: .5, d: 6, muro: 'grande', techo: 'losa' } },
  columna: { nombre: 'Columna', crea: { w: 1.1, h: 3.4 } },
  arco: { nombre: 'Arco', crea: { w: 6, h: 8.4, hc: 4.5 } },
  balaustrada: { nombre: 'Balaustrada', crea: { w: 6, h: 1.225 } },
  escalera: { nombre: 'Escalera', crea: { w: 5, h: 1.2, d: 3, pasos: 3 } },
  piramide: { nombre: 'Remate piramidal', crea: { w: 2, h: 2.1, d: 2, muro: 'chico' } },
  ventana: { nombre: 'Ventanal gótico', crea: { w: 2.2, h: 4.5, gotica: true } },
  puerta: { nombre: 'Puerta', crea: { w: 2.6, h: 3.6 } },
  mueble: { nombre: 'Mueble', crea: { w: 5, h: 1.1, d: 2, clase: 'mesa' } },
  monje: { nombre: 'Monje', crea: { h: 3.4, habito: '#6e4a28', pelo: '#0c0a0a' } },
};
export function construir(o) {
  const M = new Montaje(o.tinte || '#ffffff'); F[o.t](o, M);
  const g = M.fin(); g.name = `${o.nombre} ${o.id}`; g.userData = { id: o.id };
  g.position.set(...o.p); g.rotation.y = (o.ry || 0) * Math.PI / 180; g.visible = !o.oculto; return g;
}

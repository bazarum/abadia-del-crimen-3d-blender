// Paseo en primera persona. Las rutas salen de repetir la «PartidaPerfecta» de VigasocoSDL-AI sobre este modelo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { construir, cargarTexturas } from './piezas.mjs';
import { escena as doc } from './estancias.mjs';
import recursos from './recursos.json';
import rutas from './ruta.json';

const $ = s => document.querySelector(s), OJOS = 2.9, PASO = 4.5, N = 8;   // altura de los ojos, casillas por segundo, muestras por casilla
const ren = new THREE.WebGLRenderer({ antialias: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio)); document.body.prepend(ren.domElement);
const mundo = new THREE.Scene(), cam = new THREE.PerspectiveCamera(68, 1, .08, 260); cam.rotation.order = 'YXZ';
const cielo = new THREE.HemisphereLight('#dfe6ff', '#8a6a4a', 2), sol = new THREE.DirectionalLight('#ffe2b0', 1.7), vela = new THREE.PointLight('#ffc27a', 30, 34, 1.5);
sol.position.set(60, 90, 35); mundo.add(cielo, sol, vela, cam);

// Suaviza una serie con una campana de ancho s (en muestras)
function suaviza(v, s) { const r = Math.ceil(s * 3), k = []; let t = 0; for (let i = -r; i <= r; i++) { const w = Math.exp(-i * i / (2 * s * s)); k.push(w); t += w; } return v.map((_, i) => { let a = 0; for (let j = -r; j <= r; j++) a += k[j + r] * v[Math.min(v.length - 1, Math.max(0, i + j))]; return a / t; }); }
function prepara(e) {
  const P = e.p, X = [], Y = [], Z = [];
  for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], n = N * Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k < n; k++) { const t = k / n; X.push(a[0] + (b[0] - a[0]) * t); Z.push(a[1] + (b[1] - a[1]) * t); Y.push((a[2] + (b[2] - a[2]) * t) * rutas.u); } }
  const x = suaviza(X, N * .6), z = suaviza(Z, N * .6), y = suaviza(Y, N * .9), g = []; let previo = 0;
  for (let i = 0; i < x.length; i++) {
    let j = Math.min(x.length - 1, i + N * 4), dx = x[j] - x[i], dz = z[j] - z[i], a = previo;
    if (Math.hypot(dx, dz) > 1) { a = Math.atan2(-dx, -dz); a = previo + Math.atan2(Math.sin(a - previo), Math.cos(a - previo)); if (!i) a = Math.atan2(-dx, -dz); }
    g.push(previo = a);
  }
  return { ...e, x, y, z, g: suaviza(g, N * 1.4), ojos: y.map(() => OJOS), n: x.length };
}
const escenas = rutas.escenas.map(prepara);

await cargarTexturas(recursos.tex);
const sitio = doc.estancias, cerca = (x, z, y, r) => escenas.some(e => { for (let i = 0; i < e.n; i += 4) if (Math.hypot(e.x[i] - x, e.z[i] - z) < r && Math.abs(e.y[i] - y) < 3) return true; return false; });
const nivel = y => y / rutas.u > 23.5 ? 2 : y / rutas.u > 12.5 ? 1 : 0;
// Entre plantas hay poco hueco. Si queda techo suficiente se baja la mirada; si no, se abre el hueco de la escalera.
const MIN = 2.55, ALTO = 3.7, libres = [];
for (const o of doc.objs) {
  const r = sitio[o.r], w = o.w || 1, x = r.p[0] + o.p[0], y = r.p[1] + o.p[1], z = r.p[2] + o.p[2];
  if (o.t !== 'bloque') { if (o.t === 'balaustrada' && r.planta && escenas.some(e => e.x.some((v, i) => nivel(e.y[i]) < r.planta && e.y[i] + ALTO > y && e.y[i] < y + o.h && Math.abs(v - x) < (o.ry % 180 ? 1 : w / 2 + 1) && Math.abs(e.z[i] - z) < (o.ry % 180 ? w / 2 + 1 : 1)))) continue; libres.push(o); continue; }
  const corte = new Map(); let quita = false;
  for (const e of escenas) for (let i = 0; i < e.n; i++) {
    const dx = Math.abs(e.x[i] - x) - w / 2, dz = Math.abs(e.z[i] - z) - o.d / 2, pie = e.y[i]; if (dx > 1.3 || dz > 1.3 || y > pie + ALTO || y + o.h < pie + .5) continue;
    const arriba = (r.planta || 0) > nivel(pie), dintel = o.nombre === 'Dintel'; if (!arriba && !dintel) continue;
    if (y - pie >= MIN) { if (dx < .6 && dz < .6) e.ojos[i] = Math.min(e.ojos[i], y - pie - .4); continue; }
    if (dintel) { quita = true; continue; }
    const X = Math.floor(e.x[i] - x + w / 2), Z = Math.floor(e.z[i] - z + o.d / 2);
    for (let a = X - 1; a <= X + 1; a++) for (let b = Z - 1; b <= Z + 1; b++) if (a >= 0 && b >= 0 && a < w && b < o.d) { const k = a + ',' + b, c = corte.get(k) || [9e9, -9e9]; corte.set(k, [Math.min(c[0], pie), Math.max(c[1], pie + ALTO)]); }
  }
  if (quita) continue; if (!corte.size) { libres.push(o); continue; }
  const A = Math.ceil(w), B = Math.ceil(o.d), hecho = new Set(), clave = (a, b) => JSON.stringify(corte.get(a + ',' + b) || 0);
  for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) {   // junta columnas iguales en rectángulos
    if (hecho.has(a + ',' + b)) continue; const k = clave(a, b); let a2 = a, b2 = b;
    while (a2 + 1 < A && !hecho.has(a2 + 1 + ',' + b) && clave(a2 + 1, b) === k) a2++;
    fila: while (b2 + 1 < B) { for (let q = a; q <= a2; q++) if (hecho.has(q + ',' + (b2 + 1)) || clave(q, b2 + 1) !== k) break fila; b2++; }
    for (let q = a; q <= a2; q++) for (let t = b; t <= b2; t++) hecho.add(q + ',' + t);
    const c = JSON.parse(k), W = Math.min(w, a2 + 1) - a, D = Math.min(o.d, b2 + 1) - b, px = o.p[0] - w / 2 + a + W / 2, pz = o.p[2] - o.d / 2 + b + D / 2;
    for (const [de, alto] of c ? [[0, Math.min(o.h, c[0] - y - .05)], [c[1] - y, o.h - (c[1] - y)]] : [[0, o.h]]) if (alto > .05) libres.push({ ...o, w: W, d: D, h: alto, p: [px, o.p[1] + de, pz], frisos: undefined });
  }
}
for (const e of escenas) { const v = e.ojos.map((_, i) => Math.min(...e.ojos.slice(Math.max(0, i - N), i + N + 1))); e.ojos = suaviza(v, N * .5); }
{ // todas las piezas se funden por material: pocas llamadas de dibujo
  const porMat = new Map(), ajuste = new THREE.Matrix4();
  for (const o of libres) {
    const r = sitio[o.r]; if (o.oculto || (o.t === 'monje' || o.t === 'puerta') && cerca(o.p[0] + r.p[0], o.p[2] + r.p[2], o.p[1] + r.p[1], 2.4)) continue;   // las puertas del camino están abiertas
    const g = construir(o); ajuste.makeRotationY((r.ry || 0) * Math.PI / 180).setPosition(...r.p); g.applyMatrix4(ajuste); g.updateMatrixWorld(true);
    g.traverse(m => { if (m.isMesh) { const q = m.geometry.applyMatrix4(m.matrixWorld); if (!porMat.has(m.material)) porMat.set(m.material, []); porMat.get(m.material).push(q); } });
  }
  for (const [m, gs] of porMat) { const malla = new THREE.Mesh(mergeGeometries(gs), m); gs.forEach(g => g.dispose()); mundo.add(malla); }
}

let esc = escenas[0], s = 0, anda = false, rapido = false, mira = [0, 0], tirando = null, salaVista = null;
const salaDe = (x, z, y) => { const p = nivel(y); return sitio.find(e => (e.planta || 0) === p && Math.abs(e.p[0] - x) <= 8 && Math.abs(e.p[2] - z) <= 8); };
function luces() { const o = esc.oscuro, c = new THREE.Color(o ? '#050403' : '#2b3350'); mundo.background = c; mundo.fog = new THREE.Fog(c, o ? 4 : 30, o ? 30 : 150); cielo.intensity = o ? .18 : 2; sol.intensity = o ? 0 : 1.7; vela.intensity = o ? 60 : 6; }
function dibuja() {
  const i = Math.min(esc.n - 1, Math.floor(s)), j = Math.min(esc.n - 1, i + 1), t = s - i, m = k => esc[k][i] + (esc[k][j] - esc[k][i]) * t;
  const x = m('x'), y = m('y'), z = m('z'), g = m('g'), ojos = m('ojos'), paso = Math.sin(s / N * Math.PI) * .035;
  cam.position.set(x, y + ojos + paso, z); cam.rotation.set(-.05 + mira[1], g + mira[0], 0); vela.position.set(x - Math.cos(g) * .5, y + ojos + .3, z + Math.sin(g) * .5);
  const e = salaDe(x, z, y); if (e && e !== salaVista) { salaVista = e; $('#sala').textContent = e.nombre.replace(/( [0-9A-F]{2})? \(deducid[ao]\)/, ''); const c = e.cap && recursos.cap[e.cap]; if (c) $('#captura').src = c; $('#juego').style.display = c && $('#ver').ariaPressed === 'true' ? '' : 'none'; }
  ren.render(mundo, cam);
}
function boton() { $('#play').textContent = anda ? 'Parar' : s >= esc.n - 1 ? 'Repetir' : 'Andar'; }
function elige(i) { esc = escenas[i]; s = 0; mira = [0, 0]; salaVista = null; $('#escena').value = i; $('#texto').textContent = esc.texto; luces(); marca(); boton(); dibuja(); }
function marca() { $('#avance').value = s / (esc.n - 1) * 1000; }
function pulsa() { if (!anda && s >= esc.n - 1) s = 0; anda = !anda; boton(); if (anda) { antes = 0; requestAnimationFrame(cuadro); } }
let antes = 0;
function cuadro(t) {
  const dt = antes ? Math.min(.1, (t - antes) / 1000) : 0; antes = t; if (!anda) return;
  s = Math.min(esc.n - 1, s + dt * PASO * N * (rapido ? 2.5 : 1)); if (!tirando) { const f = Math.exp(-dt * 1.5); mira = mira.map(v => v * f); }
  if (s >= esc.n - 1) { anda = false; boton(); } marca(); dibuja(); requestAnimationFrame(cuadro);
}
escenas.forEach((e, i) => $('#escena').append(new Option(e.titulo, i)));
$('#escena').onchange = e => { elige(+e.target.value); e.target.blur(); }; $('#play').onclick = pulsa;
$('#avance').oninput = e => { s = e.target.value / 1000 * (esc.n - 1); boton(); dibuja(); };
$('#doble').onclick = e => { rapido = !rapido; e.currentTarget.ariaPressed = rapido; };
$('#ver').onclick = e => { e.currentTarget.ariaPressed = e.currentTarget.ariaPressed !== 'true'; salaVista = null; dibuja(); };
const c = ren.domElement;
c.onpointerdown = e => { tirando = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); };
c.onpointermove = e => { if (!tirando) return; mira[0] += (e.clientX - tirando[0]) * .004; mira[1] = Math.max(-1.2, Math.min(1.2, mira[1] + (e.clientY - tirando[1]) * .004)); tirando = [e.clientX, e.clientY]; if (!anda) dibuja(); };
c.onpointerup = c.onpointercancel = () => tirando = null;
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|SELECT/.test(e.target.tagName)) { e.preventDefault(); pulsa(); } });
function tam() { ren.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); dibuja(); }
luces(); addEventListener('resize', tam); tam(); elige(0);
window.paseo = { doc, libres, elige, pon(f) { s = f * (esc.n - 1); marca(); dibuja(); }, escenas, ren, mundo, cam };

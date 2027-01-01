import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { construir, cargarTexturas, orienta, tipos, muros, suelos, clases } from './piezas.mjs';
import { escena as original } from './estancias.mjs';
import recursos from './recursos.json';

const $ = s => document.querySelector(s), copia = o => JSON.parse(JSON.stringify(o)), CLAVE = 'abadia3d-tres-plantas', ANTES = { 'abadia3d-plano': 'el plano de 13 estancias', 'abadia3d-v1': 'las estancias sueltas' };
const PLANTAS = ['Planta baja', 'Scriptorium', 'Biblioteca'], verPlanta = [true, true, true]; let hueco = 0;   // hueco: separación entre plantas, solo en la vista
const alt = e => e.p[1] + (e.planta || 0) * hueco, centro = e => new THREE.Vector3(e.p[0], alt(e) + (e.alza || 0), e.p[2]);
const iso = (g = 0) => new THREE.Vector3([1, 1, -1, -1][g], Math.SQRT2 * Math.tan(Math.PI / 6), [1, -1, -1, 1][g]).normalize(), PX = 22.627;  // px de captura por casilla
const antiguas = []; let doc, sel = null, solo = null, modo = 'translate', pasado = [], futuro = [], previo;
const vista = $('#vista');
const ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.shadowMap.enabled = true; vista.prepend(ren.domElement);
const mundo = new THREE.Scene(); mundo.background = new THREE.Color('#0b0908');
const luz = new THREE.AmbientLight('#fff', 2.7), sol = new THREE.DirectionalLight('#fff3dd', .9); sol.shadow.mapSize.set(4096, 4096); sol.shadow.normalBias = .06;
Object.assign(sol.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 }); mundo.add(luz, sol, sol.target);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -400, 900), orb = new OrbitControls(cam, ren.domElement); orb.enableDamping = false; orb.maxPolarAngle = 1.55;
const tc = new TransformControls(cam, ren.domElement); mundo.add(tc.getHelper());
const caja = new THREE.BoxHelper(new THREE.Object3D(), '#e8c64a'); caja.material.depthTest = false; caja.renderOrder = 9; caja.visible = false; mundo.add(caja);
const raiz = new THREE.Group(); raiz.name = 'Abadía'; mundo.add(raiz);
const grupos = new Map(), nodos = new Map();
let pendiente = false; const pinta = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(() => { pendiente = false; dibuja(); }); } };

function dibuja() { const v = cam.position.clone().sub(orb.target); orienta(v.x * v.z < 0); if (sel) { const n = nodoSel(); if (n) caja.setFromObject(n); } caja.visible = !!sel; ren.render(mundo, cam); calco(); }
function tam() { const w = vista.clientWidth, h = vista.clientHeight; ren.setSize(w, h); Object.assign(cam, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 }); cam.updateProjectionMatrix(); pinta(); }
function calco() {
  const im = $('#captura'), op = +$('#opacidad').value, dir = cam.position.clone().sub(orb.target).normalize();
  const e = solo !== null && doc.estancias[solo], ok = e && op > 0 && e.cap && dir.distanceTo(iso(e.giro)) < .002 && !e.ry; im.style.display = ok ? 'block' : 'none'; if (!ok) return;
  const c = centro(e).project(cam); const w = 512 / PX * cam.zoom;
  Object.assign(im.style, { width: w + 'px', height: w * .625 + 'px', left: (c.x + 1) / 2 * vista.clientWidth - w / 2 + 'px', top: (1 - c.y) / 2 * vista.clientHeight - w * .3125 + 'px', opacity: op / 100 });
}
function encuadra() {
  const e = solo !== null ? doc.estancias[solo] : null, c = new THREE.Vector3(), w = vista.clientWidth, h = vista.clientHeight, dir = iso(e?.giro), ancho = e ? 30 : 110;
  if (e) c.copy(centro(e)); else new THREE.Box3().setFromObject(raiz).getCenter(c);
  orb.target.copy(c); cam.position.copy(c).addScaledVector(dir, 200); cam.zoom = 1; cam.updateProjectionMatrix(); orb.update();
  if (e) cam.zoom = Math.min(w / 512, h / 320) * PX * .94;
  else {   // ajusta al contorno de todas las piezas
    cam.updateMatrixWorld(); const b = new THREE.Box2(), v = new THREE.Vector3();
    for (const n of nodos.values()) { if (!n.parent.visible) continue; const q = new THREE.Box3().setFromObject(n); for (let i = 0; i < 8; i++) { v.set(i & 1 ? q.max.x : q.min.x, i & 2 ? q.max.y : q.min.y, i & 4 ? q.max.z : q.min.z).applyMatrix4(cam.matrixWorldInverse); b.expandByPoint(new THREE.Vector2(v.x, v.y)); } }
    const m = b.getCenter(new THREE.Vector2()), t = b.getSize(new THREE.Vector2()), d = new THREE.Vector3(m.x, m.y, 0).applyQuaternion(cam.quaternion);
    orb.target.add(d); cam.position.add(d); cam.zoom = Math.min(w / t.x, (h - 70) / t.y) * .95; c.copy(orb.target);
  }
  cam.updateProjectionMatrix(); orb.update(); sol.target.position.copy(c); sol.position.copy(c).add(new THREE.Vector3(dir.x * 30, 70, dir.z * 48));
  Object.assign(sol.shadow.camera, { left: -ancho, right: ancho, top: ancho, bottom: -ancho, far: 320 }); sol.shadow.camera.updateProjectionMatrix(); pinta();
}
function monta() {
  tc.detach(); raiz.traverse(o => o.geometry?.dispose()); raiz.clear(); grupos.clear(); nodos.clear();
  for (const e of doc.estancias) { const g = new THREE.Group(); g.name = `${String(e.id + 1).padStart(2, '0')} ${e.nombre}`; g.position.set(e.p[0], alt(e), e.p[2]); g.rotation.y = (e.ry || 0) * Math.PI / 180; raiz.add(g); grupos.set(e.id, g); }
  for (const o of doc.objs) pon(o);
  visibles(); if (sel && !(sel.k === 'o' ? pieza(sel.id) : grupos.has(sel.id))) sel = null; elige(sel);
}
function pon(o) { const viejo = nodos.get(o.id); if (viejo) { viejo.removeFromParent(); viejo.traverse(x => x.geometry?.dispose()); } const n = construir(o); nodos.set(o.id, n); grupos.get(o.r).add(n); return n; }
// Al enfocar una estancia, los muros altos de las vecinas que quedan delante no se dibujan (el juego también los recorta)
function tapa(o) {
  const e = solo !== null && doc.estancias[solo]; if (!e || !('giro' in e) || o.r === solo || !['bloque', 'ventana', 'piramide'].includes(o.t)) return false;
  const v = doc.estancias[o.r]; if ((v.planta || 0) !== (e.planta || 0)) return false; const d = iso(e.giro), dx = o.p[0] + v.p[0] - e.p[0], dz = o.p[2] + v.p[2] - e.p[2];
  return (o.t === 'ventana' || o.p[1] + o.h > 9.2) && dx * Math.sign(d.x) + dz * Math.sign(d.z) > 10 && Math.max(dx * Math.sign(d.x), dz * Math.sign(d.z)) > 7;
}
function visibles() { for (const [i, g] of grupos) { const e = doc.estancias[i], pl = e.planta || 0; g.visible = !e.oculto && (solo === null ? verPlanta[pl] : solo === i || !$('#aislar').checked && pl <= (doc.estancias[solo].planta || 0)); } for (const o of doc.objs) nodos.get(o.id).visible = !o.oculto && !tapa(o) && (o.t !== 'monje' || $('#monjes').checked && (separada() || o.r === (solo ?? 2) || String(o.id).startsWith('n'))); pinta(); }
const separada = () => !doc.estancias.some(e => 'giro' in e);   // escenas antiguas, con las estancias sueltas
const pieza = id => doc.objs.find(o => o.id === id), nodoSel = () => sel && (sel.k === 'o' ? nodos.get(sel.id) : grupos.get(sel.id)), dato = () => sel && (sel.k === 'o' ? pieza(sel.id) : doc.estancias[sel.id]);

function anota() { const a = JSON.stringify(doc); if (a === previo) return; pasado.push(previo); if (pasado.length > 80) pasado.shift(); futuro = []; previo = a; guardaLocal(); botones(); }
function guardaLocal() { try { localStorage.setItem(CLAVE, previo); } catch { } }
function salta(de, a) { if (!de.length) return; a.push(previo); previo = de.pop(); doc = JSON.parse(previo); guardaLocal(); monta(); botones(); }
function botones() { $('#deshacer').disabled = !pasado.length; $('#rehacer').disabled = !futuro.length; }
function avisa(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('si'); clearTimeout(avisa.t); avisa.t = setTimeout(() => a.classList.remove('si'), 2200); }

function elige(s) {
  sel = s; tc.detach(); const n = nodoSel();
  if (n) { const m = s.k === 'r' && modo === 'scale' ? 'translate' : modo; tc.setMode(m); tc.showX = tc.showZ = m !== 'rotate'; tc.showY = true; tc.attach(n); }
  document.querySelectorAll('[data-modo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.modo === modo));
  panel(); pinta();
}
const num = v => Math.round(v * 1000) / 1000;
function panel() {
  const d = $('#der'), o = dato(); d.replaceChildren();
  const h = (t, x = {}, ...hijos) => { const e = Object.assign(document.createElement(t), x); e.append(...hijos); return e; };
  if (!o) { d.append(h('h2', { textContent: 'Nada seleccionado' }), h('p', { textContent: 'Haz clic en una pieza para moverla, girarla, cambiarle las medidas o el material.' }), h('p', { textContent: 'Arrastra para girar la cámara, con el botón derecho para desplazarla y con la rueda para acercarte.' }), h('div', { className: 'fila' }, h('button', { textContent: 'Restaurar original', onclick: restaura })));
    for (const v of antiguas) d.append(h('p', { textContent: `Versión anterior guardada: ${v.nombre}.` }), h('button', { textContent: 'Abrir esa versión', onclick() { doc = copia(v.doc); sel = null; monta(); anota(); ve(null); } })); return; }
  const cambia = f => { f(); if (sel.k === 'o') { pon(o); visibles(); } else { const g = grupos.get(o.id); g.position.set(o.p[0], alt(o), o.p[2]); g.rotation.y = o.ry * Math.PI / 180; } anota(); elige(sel); };
  const campo = (t, ...c) => d.append(h('label', { className: 'campo' }, h('span', { textContent: t }), ...c));
  const numero = (et, v, f, min = -1e4, paso = .5) => h('input', { type: 'number', step: paso, value: num(v), ariaLabel: et, onchange() { const x = parseFloat(this.value); if (Number.isFinite(x)) cambia(() => f(Math.max(min, x))); else this.value = num(v); } });
  const lista = (et, ops, v, f) => { const s = h('select', { ariaLabel: et, onchange() { cambia(() => f(this.value)); } }); for (const [k, t] of Object.entries(ops)) s.append(new Option(t, k, false, k === v)); return s; };
  d.append(h('h2', { textContent: sel.k === 'r' ? 'Estancia entera' : o.nombre }));
  campo('Nombre', h('input', { value: o.nombre, onchange() { cambia(() => o.nombre = this.value || o.nombre); if (sel.k === 'r') menu(); } }));
  campo('Posición', h('div', { className: 'tres' }, ...['X', 'Altura', 'Z'].map((t, i) => numero(t, o.p[i], v => o.p[i] = v))));
  campo('Giro (°)', numero('Giro', o.ry, v => o.ry = v, -1e4, 15));
  if (sel.k === 'r') campo('Visible', h('input', { type: 'checkbox', checked: !o.oculto, onchange() { cambia(() => o.oculto = !this.checked); visibles(); } }));
  if (sel.k === 'o') {
    for (const [k, t] of [['w', o.t === 'columna' ? 'Grosor' : 'Ancho'], ['h', 'Alto'], ['d', 'Fondo'], ['hc', 'Alto columna']]) if (k in o) campo(t, numero(t, o[k], v => { o[k] = v; if (o.hc) o.hc = Math.min(o.hc, o.h - 1); }, .05, .25));
    if ('pasos' in o) campo('Peldaños', numero('Peldaños', o.pasos, v => o.pasos = Math.round(v), 1, 1));
    if ('muro' in o) campo('Paredes', lista('Paredes', muros, o.muro, v => o.muro = v));
    if ('clase' in o) campo('Clase', lista('Clase', clases, o.clase, v => o.clase = v));
    if ('techo' in o) campo('Superficie', lista('Superficie', suelos, o.techo, v => o.techo = v));
    if (o.t === 'monje') { campo('Hábito', h('input', { type: 'color', value: o.habito, onchange() { cambia(() => o.habito = this.value); } })); campo('Pelo', h('input', { type: 'color', value: o.pelo, onchange() { cambia(() => o.pelo = this.value); } })); }
    else campo('Tinte', h('input', { type: 'color', value: o.tinte || '#ffffff', onchange() { cambia(() => o.tinte = this.value); } }));
    d.append(h('div', { className: 'fila' }, h('button', { textContent: 'Duplicar', onclick: duplica }), h('button', { textContent: 'Borrar', onclick: borra }), h('button', { textContent: 'Elegir la estancia', onclick: () => elige({ k: 'r', id: o.r }) })));
  }
}
const nuevoId = () => 'n' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
function duplica() { if (sel?.k !== 'o') return; const o = copia(pieza(sel.id)); o.id = nuevoId(); o.p[0] += 1; o.p[2] += 1; doc.objs.push(o); pon(o); anota(); elige({ k: 'o', id: o.id }); }
function borra() { if (sel?.k !== 'o') return; const { id } = sel; elige(null); nodos.get(id).removeFromParent(); nodos.delete(id); doc.objs = doc.objs.filter(o => o.id !== id); anota(); pinta(); }
function anade(t) {
  const { crea, nombre } = tipos[t], r = solo ?? (sel ? (sel.k === 'r' ? sel.id : pieza(sel.id).r) : 0), g = grupos.get(r), p = g.worldToLocal(orb.target.clone());
  const o = { id: nuevoId(), r, t, nombre, p: [Math.round(p.x), 0, Math.round(p.z)], ry: 0, ...copia(crea) }; doc.objs.push(o); pon(o); anota(); elige({ k: 'o', id: o.id });
}
function restaura() { doc = copia(original); sel = null; monta(); menu(); anota(); ve(null); avisa('Plano original restaurado. Puedes deshacerlo.'); }

tc.addEventListener('dragging-changed', e => {
  orb.enabled = !e.value; if (e.value) return; const n = nodoSel(), o = dato(); if (!n) return;
  o.p = n.position.toArray().map(num); if (sel.k === 'r') o.p[1] = num(o.p[1] - (o.planta || 0) * hueco); const q = new THREE.Euler().setFromQuaternion(n.quaternion, 'YXZ'); o.ry = num(q.y * 180 / Math.PI);
  if (sel.k === 'o' && n.scale.distanceTo(new THREE.Vector3(1, 1, 1)) > 1e-4) {   // la escala pasa a medidas: la textura no se estira
    const s = n.scale.toArray().map(v => Math.max(.02, Math.abs(v)));
    if (o.t === 'columna' ) o.w *= Math.max(s[0], s[2]) === 1 ? Math.min(s[0], s[2]) : Math.max(s[0], s[2]); else if ('w' in o) o.w *= s[0];
    if (o.t === 'monje') o.h *= s.reduce((a, b) => Math.abs(b - 1) > Math.abs(a - 1) ? b : a); else o.h *= s[1]; if ('d' in o) o.d *= s[2]; if (o.hc) o.hc *= s[1]; if (o.frisos) o.frisos = o.frisos.map(f => num(f * s[1]));
    for (const k of ['w', 'h', 'd', 'hc']) if (k in o) o[k] = num(o[k]); pon(o); visibles();
  }
  anota(); elige(sel);
});
tc.addEventListener('change', pinta); orb.addEventListener('change', pinta);
const rayo = new THREE.Raycaster(); let pulsado = null;
ren.domElement.addEventListener('pointerdown', e => pulsado = tc.axis ? null : [e.clientX, e.clientY]);
ren.domElement.addEventListener('pointerup', e => {
  if (!pulsado || Math.hypot(e.clientX - pulsado[0], e.clientY - pulsado[1]) > 4 || e.button) return;
  const b = ren.domElement.getBoundingClientRect(); rayo.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
  const visto = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  let g = rayo.intersectObject(raiz, true).find(h => visto(h.object))?.object; while (g && !g.userData.id) g = g.parent; elige(g ? { k: 'o', id: g.userData.id } : null);
});
function ponModo(m) { modo = m; elige(sel); }
function iman(v) { $('#iman').setAttribute('aria-pressed', v); tc.setTranslationSnap(v ? .5 : null); tc.setRotationSnap(v ? Math.PI / 12 : null); tc.setScaleSnap(v ? .25 : null); }
function ve(i) { solo = i; if (i !== null && doc.estancias[i].cap) $('#captura').src = recursos.cap[doc.estancias[i].cap]; visibles(); encuadra(); menu(); if (i === null) $('#opacidad').value = 0; }
function menu() {
  const boton = (e, i) => { const b = document.createElement('button'), im = e.cap ? new Image() : document.createElement('i'); if (e.cap) { im.src = recursos.cap[e.cap]; im.alt = ''; } const s = document.createElement('span'); s.textContent = e.nombre; b.append(im, s); b.setAttribute('aria-pressed', solo === i); b.onclick = () => { elige(null); ve(i); }; return b; };
  $('#lista').replaceChildren(...PLANTAS.flatMap((t, p) => {
    const es = doc.estancias.map((e, i) => [e, i]).filter(([e]) => (e.planta || 0) === p); if (!es.length) return [];
    const d = document.createElement('details'), s = document.createElement('summary'); s.textContent = `${t} (${es.length})`; d.open = abiertas[p]; d.ontoggle = () => abiertas[p] = d.open; d.append(s, ...es.map(x => boton(...x))); return [d];
  }));
  $('#todo').setAttribute('aria-pressed', solo === null);
}
const abiertas = [true, true, true];
function separa(v) { hueco = v; for (const e of doc.estancias) grupos.get(e.id).position.y = alt(e); }
function baja(datos, nombre, tipo) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([datos], { type: tipo })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); }
// exporta siempre el plano entero, sin los recortes de la vista de una estancia; lo ocultado a mano no sale
async function glb() { const antes = solo, h = hueco, vp = [...verPlanta]; solo = null; verPlanta.fill(true); separa(0); visibles(); orienta(false); const g = raiz.clone(true); solo = antes; vp.forEach((v, i) => verPlanta[i] = v); separa(h); visibles(); return new GLTFExporter().parseAsync(g, { binary: true, onlyVisible: true }); }
function valida(d) { if (d?.v !== 1 || !Array.isArray(d.estancias) || !d.estancias.length || !Array.isArray(d.objs)) return false; const ids = new Set(d.estancias.map(e => e.id)), v = o => Array.isArray(o.p) && o.p.length === 3 && o.p.every(Number.isFinite); return d.estancias.every((e, i) => e.id === i && v(e) && (!e.cap || e.cap in recursos.cap)) && d.objs.every(o => ids.has(o.r) && o.t !== 'suelo' && o.t in tipos && v(o)); }

document.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => ponModo(b.dataset.modo));
$('#iman').onclick = () => iman($('#iman').getAttribute('aria-pressed') !== 'true');
for (const [k, t] of Object.entries(tipos)) $('#nuevo').append(new Option(t.nombre, k));
$('#nuevo').onchange = e => { if (e.target.value) anade(e.target.value); e.target.value = ''; e.target.blur(); };
$('#deshacer').onclick = () => { salta(pasado, futuro); menu(); }; $('#rehacer').onclick = () => { salta(futuro, pasado); menu(); };
$('#guardar').onclick = () => { baja(JSON.stringify(doc, null, 1), 'escena.json', 'application/json'); avisa('Escena guardada en escena.json'); };
$('#glb').onclick = async () => { try { baja(await glb(), 'abadia.glb', 'model/gltf-binary'); avisa('Exportado abadia.glb'); } catch (e) { avisa('No se pudo exportar: ' + e.message); } };
$('#abrir').onclick = () => $('#fichero').click();
$('#fichero').onchange = async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (!valida(d)) throw 0; doc = d; sel = null; monta(); anota(); ve(null); avisa('Escena abierta'); } catch { avisa('Ese archivo no es una escena de la abadía'); } e.target.value = ''; };
$('#todo').onclick = () => { elige(null); ve(null); }; $('#iso').onclick = () => encuadra(); $('#opacidad').oninput = () => { if (solo === null && +$('#opacidad').value) { avisa('Elige antes una estancia'); $('#opacidad').value = 0; } pinta(); };
document.querySelectorAll('[data-planta]').forEach(c => c.onchange = () => { verPlanta[c.dataset.planta] = c.checked; if (solo !== null) { elige(null); ve(null); } else { visibles(); } });
$('#hueco').oninput = e => { separa(+e.target.value); pinta(); }; $('#hueco').onchange = () => encuadra();
$('#monjes').onchange = $('#aislar').onchange = visibles; $('#sombras').onchange = e => { sol.castShadow = e.target.checked; luz.intensity = e.target.checked ? 1.7 : 2.7; sol.intensity = e.target.checked ? 2.4 : .9; pinta(); };
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return; const k = e.key.toLowerCase();
  if ((e.metaKey || e.ctrlKey) && k === 'z') { e.preventDefault(); e.shiftKey ? salta(futuro, pasado) : salta(pasado, futuro); menu(); }
  else if ((e.metaKey || e.ctrlKey) && k === 'd') { e.preventDefault(); duplica(); }
  else if (e.metaKey || e.ctrlKey || e.altKey) return;
  else if (k === 'm') ponModo('translate'); else if (k === 'r') ponModo('rotate'); else if (k === 'e') ponModo('scale');
  else if (k === 'delete' || k === 'backspace') { e.preventDefault(); borra(); } else if (k === 'escape') elige(null);
});
await cargarTexturas(recursos.tex);
try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (valida(g)) doc = g; } catch { } doc ||= copia(original);
for (const [k, nombre] of Object.entries(ANTES)) try { const g = JSON.parse(localStorage.getItem(k)); if (valida(g)) antiguas.push({ nombre, doc: g }); } catch { }
previo = JSON.stringify(doc); iman(true); botones(); monta(); new ResizeObserver(tam).observe(vista); tam(); ve(null);
window.abadia = { ve, elige, glb, get doc() { return doc; }, nodos, ren, cam, dibuja, recursos,
  // hoja de comparación: captura | modelo, para cada estancia
  async hoja(ids) { const c = document.createElement('canvas'), W = 512, H = 320, col = 2; ids = ids.filter(i => doc.estancias[i].cap); c.width = (W * 2 + 10) * col; c.height = (H + 6) * Math.ceil(ids.length / col); const x = c.getContext('2d'); x.imageSmoothingEnabled = false; const pr = ren.getPixelRatio();
    for (const [n, i] of ids.entries()) { const e = doc.estancias[i]; ve(i); orienta(!!(e.giro & 1)); const im = new Image(); im.src = recursos.cap[e.cap]; await im.decode(); ren.setPixelRatio(1); ren.setSize(W, H, false); Object.assign(cam, { left: -W / 2, right: W / 2, top: H / 2, bottom: -H / 2, zoom: PX }); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); ren.render(mundo, cam); const X = (n % col) * (W * 2 + 10), Y = Math.floor(n / col) * (H + 6); x.drawImage(im, X, Y, W, H); x.drawImage(ren.domElement, X + W, Y, W, H); x.fillStyle = '#ff0'; x.font = 'bold 18px sans-serif'; x.fillText(`${i} ${e.pantalla || ''} ${e.nombre}`, X + 6, Y + 20); }
    ren.setPixelRatio(pr); tam(); ve(null); return c.toDataURL('image/png'); } };

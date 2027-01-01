// Visor: la abadía con sus cubiertas puestas, que se levantan en el orden inverso al de montaje.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { construir, cargarTexturas } from './piezas.mjs';
import { escena as doc } from './estancias.mjs';
import recursos from './recursos.json';
import datos from '../cubiertas/cubiertas.glb';
import orden from '../cubiertas/montaje.json';

const $ = s => document.querySelector(s), vista = $('#vista'), ren = new THREE.WebGLRenderer({ antialias: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false; vista.append(ren.domElement);
const mundo = new THREE.Scene(); mundo.background = new THREE.Color('#0b0908');
const cam = new THREE.PerspectiveCamera(28, 1, 5, 1500), orb = new OrbitControls(cam, ren.domElement); orb.maxPolarAngle = 1.55;
const sol = new THREE.DirectionalLight('#ffe9c8', 2.6); sol.position.set(130, 170, 200); sol.target.position.set(-16, 0, 60); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.normalBias = .15; sol.shadow.bias = -.0005;
Object.assign(sol.shadow.camera, { left: -140, right: 140, top: 120, bottom: -120, near: 10, far: 520 }); mundo.add(new THREE.HemisphereLight('#e6ecff', '#8a6f58', 1.5), sol, sol.target);
await cargarTexturas(recursos.tex);
const porMat = new Map(), aj = new THREE.Matrix4();
for (const o of doc.objs) { if (o.oculto || o.t === 'monje') continue; const r = doc.estancias[o.r], g = construir(o); g.applyMatrix4(aj.makeTranslation(...r.p)); g.updateMatrixWorld(true); g.traverse(m => { if (m.isMesh) { if (!porMat.has(m.material)) porMat.set(m.material, []); porMat.get(m.material).push(m.geometry.applyMatrix4(m.matrixWorld)); } }); }
for (const [m, gs] of porMat) { const q = new THREE.Mesh(mergeGeometries(gs), m); q.castShadow = q.receiveShadow = true; mundo.add(q); }
const gltf = await new GLTFLoader().parseAsync(datos.buffer.slice(datos.byteOffset, datos.byteOffset + datos.byteLength), ''), piezas = orden.map(({ id, nombre }) => { const n = gltf.scene.children.find(c => c.name === THREE.PropertyBinding.sanitizeNodeName(nombre)); n.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return { id, nombre, n }; });
mundo.add(gltf.scene);
let espera = false; const pinta = () => { if (!espera) { espera = true; requestAnimationFrame(() => { espera = false; ren.render(mundo, cam); }); } };
function alza(v) { piezas.forEach((p, i) => { const k = Math.min(1, Math.max(0, v * 1.8 - .8 * (piezas.length - 1 - i) / piezas.length)); p.n.position.y = k * 46; }); ren.shadowMap.needsUpdate = true; pinta(); }
for (const p of piezas) { const l = document.createElement('label'), c = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true }); c.onchange = () => { p.n.visible = c.checked; ren.shadowMap.needsUpdate = true; rotulo(); pinta(); }; p.c = c; l.append(c, p.nombre); $('#lista').append(l); }
const rotulo = () => $('#todas').textContent = piezas.some(p => p.c.checked) ? 'Quitar todas' : 'Poner todas';
$('#todas').onclick = () => { const v = !piezas.some(p => p.c.checked); for (const p of piezas) { p.c.checked = v; p.n.visible = v; } ren.shadowMap.needsUpdate = true; rotulo(); pinta(); };
$('#alza').oninput = e => alza(e.target.value / 100); orb.addEventListener('change', pinta);
function tam() { const w = vista.clientWidth, h = vista.clientHeight; ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); pinta(); }
function mira(x, y, z, a, e, d) { orb.target.set(x, y, z); cam.position.set(x + d * Math.cos(e) * Math.sin(a), y + d * Math.sin(e), z + d * Math.cos(e) * Math.cos(a)); orb.update(); }
new ResizeObserver(tam).observe(vista); tam(); mira(-16, 2, 62, .62, .62, Math.max(430, 480 / Math.min(1.3, cam.aspect))); alza(0);
window.cub = { ren, mundo, cam, orb, piezas, mira, alza };

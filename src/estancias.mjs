// La abadía en un solo plano. x z en casillas del juego (cada pantalla ocupa 16x16); alturas en píxeles de captura.
// Colocación, giro de cámara y altura del suelo: rejilla original del juego. Alzados y detalles: medidos en las capturas.
import plantas from './plantas.json';
const K = 1 / 19.596, r3 = v => Math.round(v * 1000) / 1000;
const objs = []; let r = 0, n = 0, sala;
export const estancias = [];
const add = (t, nombre, x, h, z, extra) => objs.push({ id: 'p' + ++n, r, t, nombre, p: [r3(x - sala.p[0]), r3(h * K), r3(z - sala.p[2])], ry: 0, ...extra });
const B = (nombre, x0, z0, x1, z1, h0, h1, muro = 'chico', techo = 'teja', frisos) =>
  add('bloque', nombre, (x0 + x1) / 2, h0, (z0 + z1) / 2, { w: r3(x1 - x0), d: r3(z1 - z0), h: r3((h1 - h0) * K), muro, techo, ...(frisos && { frisos: frisos.map(f => r3((f - h0) * K)) }) });
const F = (nombre, x0, z0, x1, z1, h, suelo, grueso = 16, muro = 'grande') => B(nombre, x0, z0, x1, z1, h - grueso, h, muro, suelo);
const C = (x, z, h = 66, h0 = 0) => add('columna', 'Columna', x, h0, z, { h: r3(h * K), w: 1.1 });
const BX = (x0, x1, z, h = 0) => add('balaustrada', 'Balaustrada', (x0 + x1) / 2, h, z, { w: r3(x1 - x0), h: r3(24 * K) });
const BZ = (z0, z1, x, h = 0) => add('balaustrada', 'Balaustrada', x, h, (z0 + z1) / 2, { w: r3(z1 - z0), h: r3(24 * K), ry: 90 });
const arco = { h: r3(165 * K), hc: r3(88 * K) };
const AX = (x0, x1, z, h0 = 16) => add('arco', 'Arco', (x0 + x1) / 2, h0, z, { w: x1 - x0, ...arco });
const AZ = (z0, z1, x, h0 = 16) => add('arco', 'Arco', x, h0, (z0 + z1) / 2, { w: z1 - z0, ...arco, ry: 90 });
const GIRO = { s: 0, e: 90, n: 180, o: -90 };   // hacia dónde baja la escalera o mira la ventana
const S = (x0, z0, x1, z1, h0, h1, pasos, baja) => { const q = baja === 'e' || baja === 'o', w = x1 - x0, d = z1 - z0; add('escalera', 'Escalera', (x0 + x1) / 2, h0, (z0 + z1) / 2, { w: q ? d : w, d: q ? w : d, h: r3((h1 - h0) * K), pasos, ry: GIRO[baja] }); };
const P = (x0, z0, x1, z1, h0, h1) => add('piramide', 'Remate piramidal', (x0 + x1) / 2, h0, (z0 + z1) / 2, { w: x1 - x0, d: z1 - z0, h: r3((h1 - h0) * K), muro: 'chico' });
const hito = (x, z, base, top) => { B('Pilar', x - 1, z - 1, x + 1, z + 1, base, top, 'chico', 'teja', [top - 10]); P(x - 1, z - 1, x + 1, z + 1, top, top + 42); };
const W = (mira, x, z, h, w = 1, alto = 40, gotica = false) => { const s = .06, dx = mira === 'e' ? s : mira === 'o' ? -s : 0, dz = mira === 's' ? s : mira === 'n' ? -s : 0; add('ventana', gotica ? 'Ventanal gótico' : 'Ventana', x + dx, h, z + dz, { w, h: r3(alto * K), gotica, ry: GIRO[mira] }); };
// Monje por el píxel de sus pies en la captura, deshaciendo el giro de cámara de su pantalla
const M = (quien, sx, sy, h, mira = 0) => {
  const a = (sx - 256) / 16, b = (sy - 72 + h) / 8, p = (a + b) / 2, q = (b - a) / 2;
  const [x, y] = [[p, q], [q, 16 - p], [16 - p, 16 - q], [16 - q, p]][sala.giro];
  add('monje', quien, sala.p[0] - 8 + x, h, sala.p[2] - 8 + y, { h: r3((quien === 'Adso' ? 56 : 66) * K), habito: quien === 'Abad' ? '#1b1614' : '#6e4a28', pelo: quien === 'Abad' ? '#9aa3c4' : '#0c0a0a', ry: mira + [0, 90, 180, -90][sala.giro] });
};
const E = (cap, nombre, x0, z0, giro, f) => { r = estancias.length; sala = { id: r, cap, nombre, p: [x0 + 8, 0, z0 + 8], ry: 0, giro, alza: r3(40 * K) }; estancias.push(sala); f(); };

E(1, 'Puerta de la muralla', 0, 128, 0, () => {
  F('Terraza', -1, 132, 15, 143, 0, 'losa', 110); F('Paso de la puerta', 4, 128, 12, 132, 0, 'arena', 110); F('Rellano', -1, 143, 3, 145, 0, 'arena', 110);
  S(3, 143, 13, 151, -72, 0, 8, 's');
  for (const x of [3.5, 12.5]) for (const z of [139.5, 141.5]) C(x, z, 54);
  BZ(132, 143, 15); BX(13, 15, 143); BZ(143, 150, 13); BZ(136.5, 145, -1);
  B('Torre de la puerta', -9, 128, -1, 136.5, -110, 200, 'grande', 'teja', [48, 94, 150]);
  B('Jamba izquierda', -1, 128, 4, 132, 0, 172); B('Jamba derecha', 12, 128, 13, 132, 0, 148); B('Dintel', 4, 128, 13, 132, 148, 174);
  B('Muralla', 13, 128, 24, 132, -110, 60, 'grande', 'teja', [-30, 40]); P(13, 128, 17, 132, 60, 120);
  B('Cobertizo', 15, 132, 17, 138.5, -110, -30, 'chico', 'madera');
  M('Adso', 298, 138, 0, 135); M('Guillermo', 346, 150, 0, 135);
});
E(3, 'Patio de las columnas', 0, 112, 1, () => {
  F('Patio', -4, 118, 18, 128, 0, 'arena', 110); F('Embaldosado', 3, 117, 12, 127, 1, 'rombo', 2); F('Subida', 4, 112, 12, 118, 0, 'rombo', 110);
  for (const z of [119.5, 121.5, 123.5, 125.5, 127.2]) { C(15.5, z, 70); C(-.5, z, 70); }
  BZ(118, 128, 18); BX(12, 18, 118); BZ(112, 118, 12); BZ(118, 122.5, -4); BX(-4, 4, 118); BZ(112, 118, 4);
  B('Ala con ventanas', -12, 122.5, -4, 128, -110, 140, 'chico', 'teja', [100]); for (const x of [-5.5, -7.5, -9.5]) W('n', x, 122.5, 20);
  B('Cobertizo', 18, 120.5, 20, 128, -110, -12, 'chico', 'madera');
  M('Guillermo', 300, 216, 0, 90); M('Adso', 318, 196, 0, 90);
});
E(5, 'Escalinata de la iglesia', 0, 96, 0, () => {
  F('Atrio', 0, 100, 16, 104, 16, 'damero'); F('Atrio delantero', 3, 104, 13, 110, 16, 'damero'); F('Umbral', 6, 94, 10, 100, 16, 'rombo');
  S(4, 110, 12, 112, 0, 16, 2, 's'); S(13, 104, 15, 110, 0, 16, 2, 'e'); S(1, 104, 3, 110, 0, 16, 2, 'o');
  F('Calle derecha', 13, 104, 16, 111, 0, 'losa', 130); F('Calle izquierda', -6, 100, 3, 111, 0, 'losa', 130);
  hito(3, 111, -60, 40); hito(13, 111, -60, 40);
  BX(12, 16, 104, 16); BX(0, 4, 104, 16); BZ(100, 104, 16, 16); BZ(100, 104, 0, 16);
  B('Pretil', 14, 110, 16, 111, -130, 30, 'grande', 'arena'); BX(14, 16, 110.5, 30); B('Pretil', -6, 110, 2, 111, -130, 30, 'grande', 'arena'); BX(-6, 2, 110.5, 30);
  AX(5, 11, 100, 16);
  B('Fachada izquierda', -5, 92, 6, 100, 0, 216, 'grande', 'teja', [56]); W('s', 2, 100, 70, 2.2, 90, true);
  B('Fachada derecha', 10, 92, 16, 100, 0, 216, 'grande', 'teja', [56]); W('s', 13.4, 100, 70, 2.2, 90, true);
  B('Ala izquierda', -14, 92, -5, 103, -130, 196, 'grande', 'teja', [96]);
  M('Adso', 192, 226, 16, 90); M('Guillermo', 266, 256, 8, 90); M('Abad', 322, 300, 0, 90);
});
E(6, 'Galería junto a la iglesia', 16, 96, 3, () => {
  F('Galería', 16, 100, 32, 111, 0, 'losa', 130); B('Pretil', 16, 110, 32, 111, -130, 30, 'grande', 'arena'); BX(16, 32, 110.5, 30);
  B('Iglesia', 16, 92, 20, 100, 0, 216, 'grande', 'teja', [56]); W('s', 17.8, 100, 70, 2.2, 90, true);
  B('Torre', 20, 92, 32, 104, 0, 236, 'chico', 'teja', [82, 166]);
  for (const x of [23.5, 25.5, 27.5, 29.5]) W('s', x, 104, 100); for (const z of [100.8, 102.6]) W('o', 20, z, 100); B('Contrafuerte', 31, 104, 32, 104.6, 0, 110);
  M('Adso', 234, 268, 0, 180); M('Guillermo', 300, 240, 0, 180); M('Abad', 350, 226, 0, 180);
});
E(7, 'Logia de las cinco columnas', 32, 96, 0, () => {
  F('Logia', 32, 98, 44, 110, 0, 'losa', 130); S(34, 96, 44, 98, 0, 16, 2, 's');
  B('Pretil', 32, 110, 44, 111, -130, 30, 'grande', 'arena'); BX(32, 44, 110.5, 30);
  B('Zócalo de las columnas', 44, 98, 46, 110, -130, 8, 'grande', 'arena'); for (const z of [100, 102, 104, 106, 108]) C(45, z, 88, 8);
  B('Pilar delantero', 44, 110, 46, 112, -130, 104, 'chico', 'teja', [54]); B('Pilar trasero', 44, 96, 46, 98, -130, 112, 'chico', 'teja', [60]);
  B('Pilar de la escalera', 32, 96, 34, 98, 0, 176, 'chico', 'teja', [76]);
  B('Muro exterior', 46, 96, 56, 97, -130, 30, 'chico', 'arena'); BX(46, 56, 96.5, 30);
  B('Cobertizo', 26, 111, 38, 113, -130, 14, 'chico', 'madera'); F('Explanada', 46, 97, 56, 111, -114, 'arena');
  M('Adso', 64, 178, 0, 180); M('Guillermo', 110, 186, 0, 180); M('Abad', 160, 132, 0, 180);
});
E(9, 'Paso cubierto y arcada', 32, 80, 1, () => {
  F('Camino', 32, 80, 44, 96, 16, 'rombo', 40); F('Losas', 32, 90, 38, 96, 17, 'losa', 2); F('Paso', 44, 88, 48, 96, 16, 'rombo', 60, 'chico');
  B('Edificio', 24, 86, 32, 96, 0, 216, 'grande', 'teja', [74]); B('Pilar', 32, 86, 34, 88, 16, 216, 'chico', 'teja', [74]);
  B('Jamba', 44, 86, 46, 88, -40, 134); B('Jamba', 44, 94, 46, 96, -40, 134); B('Techo del paso', 44, 86, 46, 96, 134, 158, 'chico', 'madera');
  F('Mirador', 48, 88, 50, 96, 16, 'rombo', 106, 'chico'); BZ(88, 96, 50, 16); BX(46, 50, 88, 16);
  B('Murete', 44, 80, 45, 86, -40, 40, 'grande'); F('Explanada', 45, 80, 64, 88, -60, 'arena');
  B('Muro del claustro', 28, 80, 32, 86, 0, 216, 'chico'); for (const z of [84.5, 82.5, 80.7]) W('e', 32, z, 98, 1, 44);
  M('Adso', 210, 78, 16, 90); M('Guillermo', 268, 104, 16, 90); M('Abad', 306, 124, 16, 90);
});
E(10, 'Claustro, esquina de entrada', 32, 64, 0, () => {
  F('Galería oeste', 32, 64, 40, 75, 16, 'losa'); F('Galería sur', 32, 75, 48, 80, 16, 'rombo', 146); S(40, 73, 45, 75, 0, 16, 2, 'n');
  AZ(69, 75, 39); AZ(61, 67, 39); AX(39, 45, 75);
  B('Muro del claustro', 28, 64, 32, 80, 0, 216, 'chico'); for (const z of [78.5, 76.5, 74.5, 72.5]) W('e', 32, z, 98, 1, 44);
  M('Adso', 44, 202, 16, 180); M('Guillermo', 94, 182, 16, 180); M('Abad', 136, 160, 16, 180);
});
E(12, 'Claustro, segunda esquina', 32, 48, 1, () => {
  F('Galería oeste', 32, 45, 40, 64, 16, 'losa'); S(40, 46, 42, 51, 0, 16, 2, 'e');
  AZ(53, 59, 39); AZ(45, 51, 39); AX(39, 45, 45);
  B('Muro del claustro', 28, 44, 32, 64, 0, 216, 'chico'); for (const z of [53.5, 51.5, 49.5, 47.5, 45.5]) W('e', 32, z, 98, 1, 44);
  M('Abad', 280, 108, 16, 180); M('Guillermo', 256, 98, 16, 180);
});
E(14, 'Pabellón del claustro', 48, 48, 2, () => {
  F('Patio', 40, 45, 68, 75, 0, 'arena'); F('Camino este-oeste', 40, 58, 68, 62, 1, 'damero', 2); F('Camino norte-sur', 52, 45, 56, 75, 1.5, 'damero', 2);
  for (const x of [50, 56]) for (const z of [56, 62]) B('Pabellón, pilar', x, z, x + 2, z + 2, 0, 124);
  B('Pabellón, dintel', 50, 56, 58, 64, 124, 156, 'chico', 'teja', [140]); P(51.5, 57.5, 56.5, 62.5, 156, 250); B('Brocal', 52.5, 58.5, 55.5, 61.5, 0, 14);
  AX(47, 53, 45); AX(55, 61, 45); S(62, 46, 64, 51, 0, 16, 2, 'o');
  M('Abad', 224, 314, 16, 0); M('Guillermo', 262, 304, 16, 0); M('Adso', 312, 332, 16, 180);
});
E(15, 'Claustro sobre la muralla', 64, 48, 1, () => {
  F('Galería este', 68, 48, 79, 64, 16, 'losa', 146); F('Pasillo de la arcada', 68, 48, 72, 64, 17, 'rombo', 2);
  AZ(45, 51, 69); AZ(53, 59, 69);
  B('Pretil', 79, 44, 81, 53.5, -114, 46, 'chico', 'teja', [0]); B('Machón', 79, 53.5, 81, 55.5, -114, 90, 'chico', 'teja', [0]);
  B('Ala con ventanas', 79, 55.5, 81, 71.5, -114, 114, 'chico', 'madera', [0]); for (let z = 57; z < 71; z += 2) W('e', 81, z, 40, .9, 46);
  M('Guillermo', 444, 196, 16, 0); M('Abad', 512, 190, 16, 0);
});
E(16, 'Salida del claustro', 64, 32, 0, () => {
  F('Plaza', 64, 32, 80, 45, 16, 'losa', 146); F('Paso', 68, 45, 79, 48, 16, 'losa', 146); F('Esquina', 64, 45, 68, 48, 16, 'rombo', 16);
  AX(63, 69, 45);
  B('Pretil alto', 79, 30, 81, 44, -130, 56, 'chico', 'madera');
  for (const x of [68, 74, 79]) B('Pilar', x, 32, x + 2, 34, 16, 112, 'chico', 'teja', [70]);
  B('Muro alto', 64, 32, 81, 34, 112, 216, 'grande', 'teja', [134]);
  M('Guillermo', 84, 150, 16, 180); M('Adso', 134, 150, 16, 180); M('Abad', 166, 115, 16, 90);
});
E(18, 'Plaza de los soportales', 64, 16, 1, () => {
  F('Plaza', 64, 18, 80, 32, 16, 'losa', 146); F('Umbral', 58, 23, 64, 29, 16, 'damero');
  S(70, 16, 74, 18, 0, 16, 2, 'n'); AZ(23, 29, 64.4);
  B('Edificio', 56, 29, 64, 34, 0, 216, 'chico'); B('Ala con ventanas', 58, 12, 64, 23, 0, 216, 'chico'); for (const z of [21.5, 19.8]) W('e', 64, z, 94, 1, 44);
  B('Machón', 68, 16, 70, 18, 0, 80); B('Machón', 74, 16, 76, 18, 0, 80); B('Tapia', 64, 16, 68, 18, 0, 66, 'chico', 'madera'); B('Tapia', 76, 16, 81, 18, -130, 56, 'chico', 'madera');
  BZ(18, 30, 79.7, 16); for (const z of [20, 22, 24, 26]) W('e', 80, z, -90, 1, 46);
  M('Adso', 316, 112, 16, 90); M('Guillermo', 350, 144, 16, 90); M('Abad', 432, 178, 16, 180);
});
E(19, 'Sala de los arcos', 64, 0, 0, () => {
  F('Sala', 63.5, -3.5, 80, 16, 0, 'losa', 114); F('Trasera oeste', 56, -5, 63.5, 12, -1, 'arena');
  B('Pretil', 79, 8.5, 81, 16, -114, 36);
  for (const [a, b] of [[12.5, 16], [8, 9.5], [4, 5.5], [-6.5, 1.5]]) B('Pilar de los arcos', 60.5, a, 63.5, b, 0, 70);
  B('Muro de los arcos', 60.5, -6.5, 63.5, 12, 70, 190, 'grande', 'teja', [92]);
  F('Tarima', 63.5, -3.5, 71.5, -.5, 16, 'rombo', 16, 'chico'); F('Tarima', 69.5, -.5, 77.5, 1.5, 16, 'rombo', 16, 'chico'); F('Tarima', 77.5, -3.5, 80, -.5, 16, 'rombo', 16, 'chico');
  for (const x of [65.5, 67.5, 69.5]) C(x, -1.5, 70, 16); C(78, -1.5, 70, 16);
  F('Patio de arena', 63.5, -6.5, 86, -3.5, 1, 'arena', 114); B('Muro del fondo', 57, -8.5, 86, -6.5, -114, 190, 'grande', 'teja', [150]);
  for (const x of [66.5, 68.5, 70.5, 72.5]) B('Contrafuerte', x, -6.5, x + 1, -5.5, 0, 44);
  B('Cobertizo', 82.5, -.5, 84.5, 8.5, -114, -24, 'chico', 'madera');
  M('Abad', 46, 190, 0, 90); M('Adso', 98, 234, 8, 180); M('Guillermo', 130, 224, 0, 180);
});
// Lado norte del claustro: pantallas 2E y 2F
E('h2e', 'Claustro, galería norte', 32, 32, 0, () => {
  F('Galería norte', 32, 34, 48, 45, 16, 'losa'); B('Muro norte', 32, 32, 48, 34, 0, 216, 'chico'); B('Muro noroeste', 28, 32, 32, 44, 0, 216, 'chico');
});
E('h2f', 'Claustro, paso de la galería norte', 48, 32, 3, () => { F('Galería norte', 48, 34, 64, 45, 16, 'losa'); B('Muro norte', 48, 32, 56, 34, 0, 216, 'chico'); });
// Pantallas 35 y 36, que no salen en las capturas: solo suelo, muro y arcos, según la rejilla del juego
E(null, 'Cierre del claustro (deducido)', 48, 64, 0, () => {
  F('Galería sur', 48, 75, 79, 80, 16, 'losa', 146); F('Galería este', 68, 64, 79, 75, 16, 'losa', 146);
  AX(47, 53, 75); AX(55, 61, 75); AX(63, 69, 75); AZ(61, 67, 69); AZ(69, 75, 69); S(63, 73, 68, 75, 0, 16, 2, 'n');
  B('Pretil este', 79, 71.5, 81, 80, -130, 46); BX(48, 79, 79.7, 16);
});
// Lo que las estancias medidas a mano meten dentro de una pantalla vecina se recorta: allí mandan sus propias piezas
const vecinas = plantas.estancias.filter(e => !e.planta).map(e => [e.p[0] - 8, e.p[2] - 8, e.p[0] + 8, e.p[2] + 8]);
function recorta(o) {
  if (o.t !== 'bloque') return true;
  const c = estancias[o.r].p; let q = [c[0] + o.p[0] - o.w / 2, c[2] + o.p[2] - o.d / 2, c[0] + o.p[0] + o.w / 2, c[2] + o.p[2] + o.d / 2];
  for (const v of vecinas) {
    if (Math.min(q[2], v[2]) - Math.max(q[0], v[0]) < .05 || Math.min(q[3], v[3]) - Math.max(q[1], v[1]) < .05) continue;
    const ops = [[q[0], q[1], v[0], q[3]], [v[2], q[1], q[2], q[3]], [q[0], q[1], q[2], v[1]], [q[0], v[3], q[2], q[3]]], area = b => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
    q = ops.sort((a, b) => area(b) - area(a))[0]; if (q[2] - q[0] < .3 || q[3] - q[1] < .3) return false;
  }
  o.p[0] = r3((q[0] + q[2]) / 2 - c[0]); o.p[2] = r3((q[1] + q[3]) / 2 - c[2]); o.w = r3(q[2] - q[0]); o.d = r3(q[3] - q[1]); return true;
}
const mano = objs.filter(recorta);
estancias.forEach(e => e.planta = 0);
export const escena = { v: 1, estancias: [...estancias, ...plantas.estancias], objs: [...mano, ...plantas.objs] };

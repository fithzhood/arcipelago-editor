// Plastilina: pezzi bitorzoluti, impronte di polpastrelli nella normale, luce avvolgente da studio.
// Fino al 21/11 la superficie "bolliva" 12 volte al secondo (stop-motion); Luca l'ha tolta: costava un
// disegno a ogni fotogramma anche a scena ferma, e non serviva. Ora le impronte stanno ferme.
// Materiale ripreso dalla demo "plastilina" dell'atlante Stili.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Base3D, pianoGlifo, fondi, LATO_PEZZO } from './base3d.js';
import { casuale, eIsola, contornoCelle } from '../forme.js';
import { texGlifoEtereo, texAnello, coloreGlifo } from '../glifi.js';
import { coniglio, volpe, gatto, animaZampe } from './animali.js';
import { ZONE } from './zone.js';

const FIGURE = { coniglio, volpe, gatto };
// i talismani dei mondi, nell'ordine delle nicchie della torre, col loro colore
const TALISMANI = [['prato', '#5aa040'], ['mulini', '#d8a840'], ['specchi', '#8ab8e8'], ['scacchiera', '#1f9e8a'], ['giardino', '#f08ab0']];
// metà dell'altezza della tela in pixel veri: serve ai granelli dei glifi per avere una misura nel mondo
const ALTEZZA_SCHERMO = { value: 400 };

const PAL = { T: '#2f6ad0', R: '#e07a18', M: '#8a48c8', D: '#169a6e', fantasma: '#9aa0a6', fondo: '#fbf4e4', pieno: true, bordo: '#3a2c30' };

const IMPRONTE = `
varying vec3 vOP;
uniform float uPosa, uBump, uScala; uniform vec3 uSSS;
// dado su interi (22/11): quello di prima, fract(prodotto di numeri fino a 250 mila), dava valori diversi
// per lo stesso punto del reticolo a seconda di dove lo shader lo calcolava (arrotondamenti), e il colore
// dell'impasto faceva gradini netti sui confini: i "quadratini" nell'erba segnalati da Luca
float h31(vec3 p){ uvec3 q = uvec3(ivec3(floor(p)) + 4096);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u ^ q.z * 2798796415u;
  h = (h ^ (h >> 16u)) * 2246822519u; h ^= h >> 13u; h *= 3266489917u; h ^= h >> 16u;
  return float(h) * (1.0 / 4294967296.0); }
vec3 h33(vec3 p){ return vec3(h31(p), h31(p + 17.3), h31(p + 41.7)); }
float vn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float polpastrello(vec3 q, float k, float sal){
  vec3 cell = floor(q * k), f = fract(q * k);
  vec3 r = h33(cell + sal);
  float d = length((f - (0.32 + r * 0.36)) * vec3(1.0, 1.4, 1.0));
  float mask = (1.0 - smoothstep(0.10, 0.24, d)) * step(0.4, r.x);
  float fr = d * 160.0;
  float aa = 1.0 - smoothstep(0.4, 1.2, fwidth(fr));
  return mask * (sin(fr + vn3(q * 9.0) * 5.0) * 0.5 * aa * 0.45 - 0.55);
}
float impronte(vec3 p){
  vec3 q = p + (h33(vec3(uPosa, 1.3, 7.1)) - 0.5) * 0.16;
  float h = (vn3(q * 2.3) - 0.5) * 0.9 + (vn3(q * 5.3 + 3.0) - 0.5) * 0.25 + (vn3(q * 13.0) - 0.5) * 0.04;
  h += (polpastrello(q, 1.7, 0.0) + polpastrello(q + 0.37, 2.3, 5.0) * 0.8) * 0.7;
  return h * 0.028;
}
vec3 perturbaNormale(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection){
  vec3 vSigmaX = dFdx(surf_pos), vSigmaY = dFdy(surf_pos), vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN), R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  vec3 n = abs(fDet) * surf_norm - vGrad;
  return dot(n, n) > 1e-24 ? normalize(n) : surf_norm;
}`;
const LUCI_CERA = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  /float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;/,
  `float nl = dot( geometryNormal, directLight.direction );
  float dotNL = saturate( ( nl + 0.45 ) / 1.45 );
  float fascia = smoothstep( -0.45, 0.0, nl ) * ( 1.0 - smoothstep( 0.0, 0.5, nl ) );
  vec3 irradiance = dotNL * directLight.color * mix( vec3( 1.0 ), uSSS, fascia );
  vec3 irrSpec = saturate( nl ) * directLight.color;`).replace(
  'reflectedLight.directSpecular += irradiance *', 'reflectedLight.directSpecular += irrSpec *');

// rumore per far bitorzoli veri sulla geometria (non solo nella luce)
const hh = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function rumore(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let xf = x - xi, yf = y - yi, zf = z - zi; xf *= xf * (3 - 2 * xf); yf *= yf * (3 - 2 * yf); zf *= zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hh(xi, yi, zi), hh(xi + 1, yi, zi), xf), L(hh(xi, yi + 1, zi), hh(xi + 1, yi + 1, zi), xf), yf),
    L(L(hh(xi, yi, zi + 1), hh(xi + 1, yi, zi + 1), xf), L(hh(xi, yi + 1, zi + 1), hh(xi + 1, yi + 1, zi + 1), xf), yf), zf);
}
function bitorzola(geo, amp, scala = 3, seme = 0) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = (rumore(x * scala + seme, y * scala, z * scala) - 0.5) * amp;
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  return geo;
}

/** Il materiale e gli attrezzi della plastilina, da usare anche fuori dal gioco (banco di prova). */
export function kitArgilla() {
  const POSA = { value: 0 }, materiali = [];
  const argilla = (colore, opz = {}) => {
    const m = new THREE.MeshStandardMaterial({ color: colore, map: opz.map || null, roughness: opz.rough ?? 0.6, metalness: 0 });
    const u = { uPosa: POSA, uBump: { value: opz.bump ?? 1 }, uScala: { value: opz.scala ?? 1.4 }, uSSS: { value: new THREE.Color(opz.sss ?? 0xffa080).multiplyScalar(1.5) } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + IMPRONTE)
        .replace('#include <lights_physical_pars_fragment>', LUCI_CERA)
        // colore non uniforme: la plastilina impastata a mano ha zone più chiare e più scure
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.9 + 0.2 * vn3(vOP * uScala * 2.7 + 11.0);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float h = impronte(vOP * uScala);
            float fronte = smoothstep(0.08, 0.4, abs(dot(normal, normalize(vViewPosition))));
            vec2 dh = vec2(dFdx(h), dFdy(h)) * uBump * fronte;
            normal = perturbaNormale(-vViewPosition, normal, dh, faceDirection); }`);
    };
    m.customProgramCacheKey = () => 'argilla';
    materiali.push(m);
    return m;
  };
  const cache = new Map();
  const A = (c, o) => { const k = c + JSON.stringify(o || {}); if (!cache.has(k)) cache.set(k, argilla(c, o)); return cache.get(k); };
  const mesh = (geo, c, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, typeof c === 'string' ? A(c) : c); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
  const palla = (r, seg = 28) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7));
  const scurisci = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  // argilla(colore, { map }) dà un materiale nuovo, non condiviso: serve per i manti dipinti
  return { POSA, materiali, A, argilla, mesh, palla, bitorzola, scurisci, dispose: () => materiali.forEach((m) => { m.map?.dispose(); m.dispose(); }) };
}

/**
 * Il segno inciso sulle pietre dei sigilli: quattro punte a croce, "qui si muove", diverso da ogni
 * glifo del gioco perché non lo si scambi per uno da usare. Bianco: il colore lo dà il materiale.
 */
function texSigillo(numero) {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d');
  x.translate(S / 2, S / 2); x.scale(S / 128, S / 128);
  x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
  x.lineWidth = 6; x.beginPath(); x.arc(0, 0, 50, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 8;
  for (let i = 0; i < 4; i++) {
    x.save(); x.rotate((i * Math.PI) / 2);
    x.beginPath(); x.moveTo(-10, -34); x.lineTo(0, -44); x.lineTo(10, -34); x.stroke();
    if (!numero) { x.beginPath(); x.moveTo(0, -14); x.lineTo(0, -38); x.stroke(); }
    x.restore();
  }
  // al centro il numero del sottolivello (Luca, 22/11); l'uscita dei sottolivelli tiene il punto
  // (al posto dei raggi interni: a grandezza di gioco un numero piccolo non si leggeva), su un disco scuro
  if (numero) {
    x.fillStyle = 'rgba(0,0,0,0.5)'; x.beginPath(); x.arc(0, 0, 33, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff'; x.font = `800 ${numero > 9 ? 40 : 52}px system-ui, "Segoe UI", sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(numero), 0, 3);
  }
  else { x.beginPath(); x.arc(0, 0, 8, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/**
 * Dentro un sigillo: le isole restano quelle della zona (si riconosce dove si è), ma il cielo è un
 * crepuscolo viola, le nuvole sono lilla e la luce di taglio è rosa. È un altro posto, fatto di magia.
 */
const incanta = (Z) => ({
  ...Z,
  cielo: [[0, '#1d1840'], [0.45, '#3e2f72'], [0.8, '#8a5ea8'], [1, '#e2a9c8']],
  nebbia: '#4a3a7a', nuvole: ['#e6dcf6', '#9d8cc8'],
  luce: { ...Z.luce, cielo: '#d9ccff', terra: '#3a2a55', amb: Z.luce.amb * 0.85, riflesso: '#ff8fd0', forzaRiflesso: 1.1 },
});

/** La trama della cortina di luce: chiara in basso, svanisce in alto, con venature verticali. */
function texCortina() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const x = cv.getContext('2d');
  for (let i = 0; i < 64; i++) {
    const v = 0.55 + 0.45 * Math.sin(i * 0.7) * Math.sin(i * 0.23 + 1);
    const gr = x.createLinearGradient(0, 64, 0, 0);
    gr.addColorStop(0, `rgba(255,255,255,${0.9 * v})`); gr.addColorStop(0.35, `rgba(255,255,255,${0.35 * v})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(i, 0, 1, 64);
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function crea(renderer, gioco, anim, opz = {}) {
  const K = kitArgilla(), { POSA, materiali, A, mesh, palla, scurisci } = K;
  const geoS = bitorzola(palla(0.08, 10), 0.03, 9);
  const nubi = new Map(), sbuffi = [], trame = new Map();
  const sbuffo = (i) => (sbuffi[i] ??= bitorzola(palla(1, 12), 0.16, 1.4, i));
  const caselle = [];
  const casella = (i) => (caselle[i] ??= [bitorzola(new RoundedBoxGeometry(0.92, 0.26, 0.92, 4, 0.1), 0.05, 3, i), bitorzola(palla(0.34, 16), 0.1, 4, i)]);
  // le catene (21/11, chieste da Luca al posto di acceso/spento) su una pietra incatenata: una per
  // zona tratteggiata, ognuna col suo lucchetto d'ottone (una catena, un lucchetto). Una catena sola
  // fa una croce da un angolo all'altro della casella, chiusa al centro; con più catene ognuna è una
  // diagonale diversa e il suo lucchetto sta un po' fuori dal centro, sulla sua catena. Ogni catena è
  // fatta di mezze catene che dal centro vanno verso un piolo sul bordo: aprendosi si sfilano verso fuori.
  function catene(g, n) {
    const anello = varia('anello', () => new THREE.TorusGeometry(0.055, 0.019, 6, 14));
    const piolo = varia('piolo', () => bitorzola(new RoundedBoxGeometry(0.1, 0.16, 0.1, 2, 0.04), 0.01, 7));
    const out = [];
    for (let k = 0; k < n; k++) {
      const tutto = new THREE.Group(), anelli = [], pioli = [];
      const angoli = n === 1 ? [1, 3, 5, 7].map((q) => (q * Math.PI) / 4) : [0, Math.PI].map((q) => Math.PI / 4 + (k * Math.PI) / n + q);
      for (const ang of angoli) {
        // fin dove arriva la mezza catena: all'angolo sulle diagonali, al bordo della casella sulle altre
        const r = Math.min(0.62, 0.46 / Math.max(Math.abs(Math.cos(ang)), Math.abs(Math.sin(ang)))), quanti = Math.max(3, Math.round((r - 0.1) / 0.092));
        const mezza = new THREE.Group(); mezza.rotation.y = ang;
        for (let i = 0; i < quanti; i++) {
          const x = 0.09 + i * ((r - 0.12) / quanti), y = 0.22 - i * 0.022 * (6 / quanti);
          const o = mesh(anello, '#5f5b6b', x, y, 0);
          o.rotation.x = i % 2 ? Math.PI / 2 : 0; o.rotation.z = 0.18;
          mezza.add(o); anelli.push({ o, x, y, i, quanti });
        }
        const pl = mesh(piolo, '#7b6f60', r, 0.1, 0); mezza.add(pl); pioli.push(pl);
        tutto.add(mezza);
      }
      const lucchetto = new THREE.Group();
      lucchetto.add(mesh(varia('lucchetto', () => bitorzola(new RoundedBoxGeometry(0.2, 0.17, 0.09, 3, 0.04), 0.008, 8)), '#c99a3e', 0, 0, 0));
      lucchetto.add(mesh(varia('arco-lucchetto', () => new THREE.TorusGeometry(0.06, 0.02, 6, 14, Math.PI)), '#8d8a96', 0, 0.075, 0));
      lucchetto.add(mesh(varia('toppa', () => palla(0.022, 10)), '#4a3a28', 0, -0.01, 0.045));
      // col lucchetto un po' girato verso la telecamera; con più catene, ognuno sulla sua
      const fuori = n === 1 ? 0 : 0.17, a0 = angoli[0];
      const base = { x: Math.cos(a0) * fuori, z: -Math.sin(a0) * fuori + 0.03, y: 0.3 - (n === 1 ? 0 : 0.02) };
      lucchetto.position.set(base.x, base.y, base.z); lucchetto.rotation.x = -0.35;
      if (n > 1) lucchetto.scale.setScalar(0.8);
      tutto.add(lucchetto);
      g.add(tutto);
      out.push({ tutto, anelli, pioli, lucchetto, base, grande: n === 1 ? 1.6 : 1.25 });
    }
    return out;
  }

  // i sottolivelli (dentro un sigillo) hanno la meta o la zona tratteggiata
  const sotto = !gioco.liv.mondo && !!(gioco.liv.meta || gioco.liv.sagoma); // nell'overworld ora ci sono anche tratteggi
  const Z = sotto ? incanta(ZONE[opz.zona] || ZONE.iniziale) : ZONE[opz.zona] || ZONE.iniziale;
  let scintille = null, cortina = null;
  // gli attrezzi passati alle zone: il kit della plastilina più le varianti condivise e due materiali
  const scorta = new Map(), varia = (k, fab) => { if (!scorta.has(k)) scorta.set(k, fab()); return scorta.get(k); };
  const accesi = new Map(), lucente = (col, forza = 1.5) => {
    const k = col + forza;
    if (!accesi.has(k)) { const m = K.argilla(col, { bump: 0.3 }); m.emissive.set(col); m.emissiveIntensity = forza; accesi.set(k, m); }
    return accesi.get(k);
  };
  const vetro = (col) => A(col, { rough: 0.18, bump: 0.15 });
  let vita = null;
  const segue = []; // oggetti che stanno sempre sotto la telecamera (il mare di lava)
  const sorgenti = [];
  const pietraIn = (x, y) => anim.pietre.some((p) => p.x === x && p.y === y);

  /**
   * Il confine del sottolivello: non ci passa niente (il bordo ferma lastre e coniglio), e deve
   * vedersi. Cippi di pietra bassi con un cristallo acceso in cima, uno ogni casella e mezza lungo il
   * perimetro, e fra l'uno e l'altro una cortina di luce lilla che sale e svanisce. Più in là,
   * scintille che salgono dal vuoto.
   */
  function recinto(k, liv) {
    const x0 = -0.62, z0 = -0.62, x1 = liv.W - 0.38, z1 = liv.H - 0.38;
    const cippo = varia('cippo', () => bitorzola(new RoundedBoxGeometry(0.2, 0.62, 0.2, 2, 0.06), 0.02, 6));
    const cristallo = varia('cristallo', () => bitorzola(new THREE.OctahedronGeometry(0.11, 1), 0.01, 8));
    const lato = (ax, az, bx, bz) => {
      const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.5));
      for (let i = 0; i < n; i++) {
        const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        k.add(mesh(cippo, '#9c90a8', x, -0.05, z));
        const c = mesh(cristallo, lucente('#c8a8ff', 1.6), x, 0.36, z); c.scale.y = 1.6; c.castShadow = false; k.add(c);
      }
      // la cortina: un piano verticale per lato, appena dentro i cippi
      const m = new THREE.Mesh(new THREE.PlaneGeometry(l, 1.2), cortina);
      m.position.set((ax + bx) / 2, 0.3, (az + bz) / 2); m.rotation.y = -Math.atan2(bz - az, bx - ax);
      m.renderOrder = 4; k.add(m);
    };
    const tc = texCortina(); tc.repeat.set(3, 1);
    cortina = new THREE.MeshBasicMaterial({ map: tc, color: '#c4a8ff', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    materiali.push(cortina);
    lato(x0, z0, x1, z0); lato(x1, z0, x1, z1); lato(x1, z1, x0, z1); lato(x0, z1, x0, z0);
    // le scintille: punti che salgono e respirano, sparsi sul quadro e appena fuori
    const N = 110, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = [];
    for (let i = 0; i < N; i++) {
      pos[i * 3] = -1.5 + Math.random() * (liv.W + 2); pos[i * 3 + 1] = -2.5 + Math.random() * 4.5; pos[i * 3 + 2] = -1.5 + Math.random() * (liv.H + 2);
      vel.push({ v: 0.12 + Math.random() * 0.25, f: Math.random() * 6 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 32;
    const g2 = cv.getContext('2d'), rg = g2.createRadialGradient(16, 16, 0, 16, 16, 16);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.4, 'rgba(255,255,255,0.5)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = rg; g2.fillRect(0, 0, 32, 32);
    const mat = new THREE.PointsMaterial({ size: 0.2, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    materiali.push(mat);
    const punti = new THREE.Points(geo, mat); punti.frustumCulled = false;
    scintille = { punti, vel, alto: 2 };
    return punti;
  }
  /**
   * La torre al centro del mondo unito (29/11): chiusa finché non si hanno tutti i talismani. Quattro
   * piani di pietra che si stringono, una guglia col cristallo, la porta scura verso sud e cinque
   * nicchie, una per mondo, coi talismani ancora spenti.
   */
  function torreFinale(k, [cx, cz]) {
    const g = new THREE.Group(); g.position.set(cx, 0, cz); k.add(g);
    const m = (geo, col, x, y, z) => { const o = mesh(geo, col, x, y, z); g.add(o); return o; };
    const piani = [[2.1, 1.4, '#ddd2c0'], [1.75, 1.3, '#d2c6b2'], [1.4, 1.2, '#ddd2c0'], [1.05, 1.1, '#d2c6b2']];
    let y = 0;
    piani.forEach(([r, h, col], i) => {
      m(bitorzola(new THREE.CylinderGeometry(r * 0.94, r, h, 24, 3), 0.05, 3, i), col, 0, y + h / 2, 0);
      m(bitorzola(new THREE.TorusGeometry(r * 0.98, 0.09, 6, 28), 0.02, 4, i), '#b8a890', 0, y + h, 0).rotation.x = Math.PI / 2;
      y += h;
    });
    m(bitorzola(new THREE.ConeGeometry(1.2, 1.6, 20, 3), 0.05, 4), '#7a5aa0', 0, y + 0.8, 0);
    m(new THREE.OctahedronGeometry(0.28, 1), lucente('#c8a8ff', 1.8), 0, y + 1.9, 0).scale.y = 1.6;
    // la porta chiusa, verso sud (verso chi guarda)
    // coi cinque talismani la porta si apre: dentro c'è luce
    const aperta = TALISMANI.every(([mondo]) => gioco.talismani?.has(mondo));
    m(new RoundedBoxGeometry(0.9, 1.1, 0.2, 2, 0.08), aperta ? lucente('#ffd8a0', 1.6) : '#3a2a3a', 0, 0.55, 2.05);
    m(bitorzola(new THREE.TorusGeometry(0.45, 0.08, 6, 16, Math.PI), 0.01, 4), '#b8a890', 0, 1.1, 2.08);
    // le cinque nicchie: Prato, Mulini, Specchi, Fuoco, Giardino. Spente finché non c'è il talismano;
    // col talismano la sua gemma si accende e si ingrandisce
    TALISMANI.forEach(([mondo, col], i) => {
      const a = Math.PI / 2 + ((i + 0.5) / 5) * Math.PI * 2, r = 1.8, preso = gioco.talismani?.has(mondo);
      m(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16), '#4a3a44', Math.cos(a) * r, 2.0, Math.sin(a) * r).rotation.set(Math.PI / 2, 0, -a + Math.PI / 2);
      if (preso) { const gm = m(varia('gemma', () => new THREE.OctahedronGeometry(0.17, 0)), lucente(col, 2.2), Math.cos(a) * (r + 0.1), 2.0, Math.sin(a) * (r + 0.1)); gm.scale.y = 1.5; gm.castShadow = false; }
      else m(palla(0.13, 10), A(col, { rough: 0.6 }), Math.cos(a) * (r + 0.05), 2.0, Math.sin(a) * (r + 0.05)).material.transparent = false;
    });
  }

  /**
   * Il talismano di un mondo, dove lo custodisce il boss: un piedistallo di pietra, un anello d'oro e la
   * gemma del colore del mondo (lo stesso della nicchia della torre). Sparisce quando lo si prende.
   */
  function talismano(k, x, z, mondo) {
    const col = TALISMANI.find(([m]) => m === mondo)?.[1] || '#ffffff';
    k.add(mesh(varia('piedistallo', () => bitorzola(new THREE.CylinderGeometry(0.26, 0.34, 0.36, 10, 2), 0.03, 4)), '#d6ccbc', x, 0.18, z));
    k.add(mesh(varia('capitello', () => bitorzola(new RoundedBoxGeometry(0.62, 0.1, 0.62, 2, 0.04), 0.02, 4)), '#c4b8a6', x, 0.4, z));
    const an = mesh(varia('anello-talismano', () => new THREE.TorusGeometry(0.22, 0.035, 8, 24)), '#e0b040', x, 0.86, z); an.rotation.x = 1.2; an.castShadow = false; k.add(an);
    const gm = mesh(varia('gemma-talismano', () => new THREE.OctahedronGeometry(0.2, 0)), lucente(col, 2.4), x, 0.86, z); gm.scale.y = 1.5; k.add(gm);
  }
  /** Un fuoco spento (finché non si ha il talismano del Fuoco): il braciere freddo, con la cenere. */
  function braciere(k, x, z) {
    k.add(mesh(varia('braciere', () => bitorzola(new THREE.CylinderGeometry(0.32, 0.25, 0.16, 20, 2), 0.05, 4)), '#4a3a3e', x, -0.42, z));
    for (const [a, b] of [[0, 0], [0.1, 0.06], [-0.09, -0.05]]) { const c = mesh(varia('cenere', () => bitorzola(palla(0.09, 8), 0.03, 6)), '#8a8288', x + a, -0.33, z + b); c.scale.y = 0.5; k.add(c); }
  }

  // le scintille non vanno fra gli statici (si muovono): le aggiunge ogniFotogramma alla prima occasione
  const muoviMagia = (scene, dt, t) => {
    if (!scintille) return;
    if (!scintille.punti.parent) scene.add(scintille.punti);
    const P = scintille.punti.geometry.attributes.position, C = scintille.punti.geometry.attributes.color;
    scintille.vel.forEach((q, i) => {
      let y = P.getY(i) + q.v * dt;
      if (y > scintille.alto) y = -2.5;
      P.setY(i, y);
      const b = (0.45 + 0.55 * Math.sin(t * 2.3 + q.f)) * Math.min(1, (scintille.alto - y) * 0.8);
      C.setXYZ(i, b, b * 0.88, b * 0.62 + 0.1);
    });
    P.needsUpdate = true; C.needsUpdate = true;
  };
  /**
   * Il mare di nuvole molto sotto le isole (22/11, dipinto con Gemini e reso ripetibile da
   * strumenti/cielo-ripetibile.py). È un piano fermo nel mondo, quindi scorre più piano di quello che
   * gli sta sopra e dà profondità; segue la telecamera a passi di una ripetizione, così sembra senza
   * fine senza muoversi. Dentro i sigilli si tinge di lilla. Le zone con un fondo loro (la lava) non l'hanno.
   */
  let mare = null;
  function mareDiNuvole(incantato) {
    const T = 64, N = 6;
    const tex = new THREE.TextureLoader().load(new URL('../trame/mare-nuvole.jpg', import.meta.url).href);
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(N, N);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: incantato ? '#a892dc' : '#e4ebf7', fog: false, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(T * N, T * N), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = -30; m.renderOrder = -2; m.frustumCulled = false;
    // la foschia: un velo del colore del cielo poco sopra, che toglie contrasto e allontana il mare
    // (dipinto e pieno, senza velo rubava l'occhio alle isole)
    const veloMat = new THREE.MeshBasicMaterial({ color: incantato ? '#4a3a82' : '#9fc0ea', transparent: true, opacity: incantato ? 0.42 : 0.46, fog: false, depthWrite: false });
    const velo = new THREE.Mesh(new THREE.PlaneGeometry(T * N, T * N), veloMat);
    velo.rotation.x = -Math.PI / 2; velo.position.y = 4; velo.renderOrder = -1; m.add(velo); // figlio: il piano è ruotato, quindi "su" è +z
    velo.rotation.x = 0; velo.position.set(0, 0, 4);
    materiali.push(mat, veloMat); trameSegni.push(tex);
    return { m, T };
  }
  const segniSigillo = new Map(), trameSegni = []; // una trama per numero
  const nube = (c) => { if (!nubi.has(c)) { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }); nubi.set(c, m); materiali.push(m); } return nubi.get(c); };

  // fondale dipinto: cielo da teatrino, più chiaro in basso
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 256;
  const g2 = cv.getContext('2d'), gr = g2.createLinearGradient(0, 0, 0, 256);
  for (const [t, c] of Z.cielo) gr.addColorStop(t, c);
  g2.fillStyle = gr; g2.fillRect(0, 0, 16, 256);
  const fondale = new THREE.CanvasTexture(cv); fondale.colorSpace = THREE.SRGBColorSpace;

  // Nel mondo unito cielo, nebbia e luce seguono la fetta dove sta chi si comanda: entrando in un altro
  // mondo sfumano in un secondo e mezzo verso i suoi. Le isole hanno già l'aspetto della loro fetta.
  let luciZona = null, zonaCielo = opz.zona || 'iniziale', sfuma = null;
  const C3 = (c) => new THREE.Color(c);
  let cieloOra = { cielo: Z.cielo.map(([, c]) => C3(c)), nebbia: C3(Z.nebbia) }; // i colori di adesso, anche a metà sfumatura
  const fotoCielo = () => ({ cielo: cieloOra.cielo.map((c) => c.clone()), nebbia: cieloOra.nebbia.clone(),
    luci: luciZona && { ec: luciZona.emi.color.clone(), et: luciZona.emi.groundColor.clone(), ei: luciZona.emi.intensity, sc: luciZona.s.color.clone(), si: luciZona.s.intensity, rc: luciZona.r.color.clone(), ri: luciZona.r.intensity } });
  function seguiCielo(p, dt) {
    const L = p.gioco.liv;
    if (!L.regioni.length || sotto) return;
    const st = p.gioco.stato, io = st.personaggi[st.attivo], zn = L.regioneDi(io.x, io.y)?.zona;
    if (zn && zn !== zonaCielo && ZONE[zn]) {
      const ZZ = ZONE[zn];
      sfuma = { da: fotoCielo(), a: { cielo: ZZ.cielo.map(([, c]) => C3(c)), stop: ZZ.cielo.map(([t]) => t), nebbia: C3(ZZ.nebbia), L: ZZ.luce }, t: 0 };
      zonaCielo = zn;
    }
    if (!sfuma) return;
    sfuma.t = Math.min(1, sfuma.t + dt / 1.5);
    const k = sfuma.t * sfuma.t * (3 - 2 * sfuma.t), { da, a } = sfuma;
    const cielo = a.cielo.map((c, i) => (da.cielo[i] || da.cielo[da.cielo.length - 1]).clone().lerp(c, k)), nebbia = da.nebbia.clone().lerp(a.nebbia, k);
    cieloOra = { cielo, nebbia };
    const gr = g2.createLinearGradient(0, 0, 0, 256);
    cielo.forEach((c, i) => gr.addColorStop(a.stop[i], '#' + c.getHexString()));
    g2.fillStyle = gr; g2.fillRect(0, 0, 16, 256); fondale.needsUpdate = true;
    if (p.scene.fog) p.scene.fog.color.copy(nebbia);
    // il mare di nuvole sotto le isole: è quello che si vede di più, guardando in giù
    // (la nebbia è già a metà strada fra le due zone, quindi anche il mare sfuma; nel Prato torna quasi com'era)
    if (mare) { mare.m.material.color.set('#e4ebf7').lerp(nebbia, 0.3); mare.m.children[0]?.material.color.set('#9fc0ea').lerp(nebbia, 0.8); }
    if (luciZona && da.luci) {
      const q = luciZona, l = da.luci, A2 = a.L;
      q.emi.color.copy(l.ec).lerp(C3(A2.cielo), k); q.emi.groundColor.copy(l.et).lerp(C3(A2.terra), k); q.emi.intensity = l.ei + (A2.amb - l.ei) * k;
      q.s.color.copy(l.sc).lerp(C3(A2.sole), k); q.s.intensity = l.si + (A2.forza - l.si) * k;
      q.r.color.copy(l.rc).lerp(C3(A2.riflesso), k); q.r.intensity = l.ri + (A2.forzaRiflesso - l.ri) * k;
    }
    if (sfuma.t >= 1) sfuma = null;
  }

  // La ricostruzione di un mondo (30/11, Luca: «i blocchi che risalgono da terra e vanno a riempire i
  // buchi», e poi «non ordinata ma caotica»: la scena d'apertura farà crollare i pezzi d'isola a caso, e
  // la ricostruzione magica è lo stesso crollo all'indietro). Con `opz.risale` ({ celle: Set di "x,y" })
  // le caselle nuove si dividono a caso in mucchi sparsi per tutto il mondo; ogni mucchio parte da una
  // profondità sua, dopo un ritardo suo, sale a velocità sua sbandando un poco e si assesta con un
  // rimbalzo. Ogni mucchio è fuso a parte (poche chiamate di disegno) e resta mobile;
  // `pittore.risalita` si compie quando sono tutti al loro posto.
  let risalita = null;
  const promessaRisalita = new Promise((ok) => { if (opz.risale?.celle?.size) risalita = { t: -0.25, bande: [], fatto: ok }; else ok(); });
  const pittore = new Base3D(renderer, gioco, anim, {
    cielo: fondale, coloreNebbia: Z.nebbia, nebbia: [22, 60], glifiOpachi: true, // niente più `bolle` (21/11, Luca): l'impasto resta fermo
    luci(scene, centro) {
      const L = Z.luce;
      const emi = new THREE.HemisphereLight(L.cielo, L.terra, L.amb); scene.add(emi);
      const s = new THREE.DirectionalLight(L.sole, L.forza);
      s.position.set(centro.x - 9, 16, centro.z + 6); s.target.position.copy(centro);
      s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.radius = 6;
      Object.assign(s.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
      s.shadow.bias = -0.0005; s.shadow.normalBias = 0.03;
      scene.add(s, s.target);
      const r = new THREE.DirectionalLight(L.riflesso, L.forzaRiflesso); r.position.set(centro.x + L.daRiflesso[0], L.daRiflesso[1], centro.z + L.daRiflesso[2]);
      r.target.position.copy(centro); scene.add(r, r.target);
      luciZona = { emi, s, r };
      return s; // il sole segue la telecamera: su un mondo grande l'ombra deve stare dove si guarda
    },
    isole(scene, liv) {
      const rnd = casuale(17), fiamme = [];
      // Le geometrie ripetute si fanno una volta in poche varianti e si riusano (`varia`): con mille
      // caselle di isola, rifare i bitorzoli per ciascuna costava secondi di caricamento. Suddivisioni
      // misurate sull'overworld finto (strumenti/mondo-finto.js): la cassetta a 3, la pancia a 14.
      // Forme, colori e oggetti vengono dalla zona (zone.js).
      const VAR = 8, k = { ...K, varia, lucente, vetro, add: (o) => scene.add(o) };
      const LATI = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      // il mondo unito (29/11): ogni casella prende l'aspetto della sua regione (la sua fetta)
      // fuori dalle regioni (i ponti fra l'anello e i mondi, gli isolotti di sfondo) vale la regione più
      // vicina: prima i ponti prendevano l'aspetto del Prato e sembravano connettori verdi (Luca, 1/12)
      const regioneQui = (x, y) => {
        if (!liv.regioni.length) return null;
        const X = Math.round(x), Y = Math.round(y), dentro = liv.regioneDi(X, Y);
        if (dentro) return dentro;
        let meglio = null, d0 = Infinity;
        for (const r of liv.regioni) { const d = Math.hypot(Math.max(r.x - X, 0, X - (r.x + r.w - 1)), Math.max(r.y - Y, 0, Y - (r.y + r.h - 1))); if (d < d0) { d0 = d; meglio = r; } }
        return meglio;
      };
      const zonaDi = (x, y) => { const r = regioneQui(x, y); return r && ZONE[r.zona] ? (sotto ? incanta(ZONE[r.zona]) : ZONE[r.zona]) : Z; };
      const nomeZona = (x, y) => regioneQui(x, y)?.zona || opz.zona || 'iniziale';
      // le caselle che risalgono (la ricostruzione di un mondo): ognuna in un mucchio scelto a caso
      const risale = opz.risale, bande = [], NB = 36, caso = Math.random;
      const bandaDi = (x, y) => (risale?.celle?.has(x + ',' + y) ? (bande[Math.floor(caso() * NB)] ??= new THREE.Group()) : null);
      for (const { x, y, c } of liv.celle) {
        const Z = zonaDi(x, y), C = Z.cima, zn = nomeZona(x, y);
        const S = bandaDi(x, y) || scene, kc = S === scene ? k : { ...k, add: (o) => S.add(o) };
        if ('#bt'.includes(c)) {
          // un pezzo di plastilina per casella, appena più largo: si schiacciano l'uno contro l'altro
          const v = (x * 7 + y) % VAR, w = (x + y * 9) % VAR;
          S.add(mesh(varia('cima' + zn + v, () => bitorzola(new RoundedBoxGeometry(1.06, 0.34, 1.06, 3, C.raggio), C.bitorzoli, 2.5, v)), C.scacchi ? C.scacchi[(x + y) & 1][(x * 3 + y * 5) % 2] : C.colori[(x * 3 + y * 5) % C.colori.length], x, -0.17, y));
          let d = 0; while (d < 3 && LATI.every(([a, b]) => eIsola(liv, x + a * (d + 1), y + b * (d + 1)))) d++;
          const sotto = mesh(varia('pancia' + w, () => bitorzola(palla(0.58, 14), 0.18, 2.2, w)), Z.pancia[rnd() < 0.5 ? 0 : 1], x, -0.36 - 0.58 * (1 + d * 0.45) * 0.85, y);
          // la pancia sta sotto l'isola: la sua ombra cadrebbe nel vuoto, e nel passaggio delle ombre era metà dei triangoli
          sotto.scale.set(1, 1 + d * 0.45, 1); sotto.castShadow = false; S.add(sotto);
          for (const ver of LATI) if (!eIsola(liv, x + ver[0], y + ver[1])) Z.bordo?.(kc, x, y, ver, rnd);
          if (c === 'b') Z.cespuglio(kc, x, y, rnd);
          else if (c === 't') Z.albero(kc, x, y, rnd);
          else if (!pietraIn(x, y)) Z.arredo?.(kc, x, y, rnd); // sulle pietre niente fiori né sassi
        } else if (c === 'o' || c === 'p') {
          S.add(mesh(varia('scoglio' + zn + (x % VAR), () => bitorzola(new RoundedBoxGeometry(0.88, 0.32, 0.88, 3, C.raggio), C.bitorzoli, 3, x % VAR)), Z.roccia, x, -0.16, y));
          const s = mesh(varia('radice' + (y % VAR), () => bitorzola(palla(0.45, 14), 0.15, 2.5, y % VAR)), Z.radice, x, -0.6, y); s.scale.y = 1.3; S.add(s);
          if (c === 'o') Z.scoglio(kc, x, y, rnd); else Z.pilastro(kc, x, y, rnd);
        } else if (c === 'f') {
          // il fuoco sospeso è un elemento del gioco: uguale in tutte le zone
          S.add(mesh(bitorzola(new THREE.CylinderGeometry(0.32, 0.25, 0.16, 20, 2), 0.05, 4), '#4a3a3e', x, -0.42, y));
          for (const [dx, dz, h, col] of [[0, 0, 0.5, '#ff6a1a'], [0.12, 0.07, 0.32, '#ffc040'], [-0.11, -0.06, 0.36, '#ffc040']]) {
            const f = mesh(bitorzola(new THREE.ConeGeometry(0.13, h, 16, 4).translate(0, h / 2, 0), 0.05, 6), A(col, { sss: 0xffe060 }), x + dx, -0.36, y + dz);
            S.add(f); fiamme.push(f);
          }
        }
      }
      bande.forEach((g, i) => {
        if (!g) return;
        fondi(g);
        Object.assign(g.userData, { mobile: true, ritardo: caso() * 2.4, dur: 0.55 + caso() * 0.75, y0: -4 - caso() * 9,
          sx: (caso() - 0.5) * 1.4, sz: (caso() - 0.5) * 1.4, rimbalzo: 0.8 + caso() * 1.2 });
        g.position.y = g.userData.y0; scene.add(g); risalita?.bande.push(g);
      });
      // le scenografie stanno fuori dalla griglia, oltre il bordo in alto: per ora in posti fissi,
      // nell'overworld li deciderà la mappa. Le nuvole si aprono attorno.
      // nell'overworld i posti li dà la mappa (strato segni di Tiled)
      const dalla = liv.posti?.casa && [liv.posti.casa, liv.posti.arco || liv.posti.casa];
      // nei sottolivelli (quelli con la meta o la zona tratteggiata) niente casa né rovine: si è dentro il sigillo
      const posti = !liv.mondo && (liv.meta || liv.sagoma) ? [] : liv.regioni.length ? liv.regioni.flatMap((r) => r.posti || []) : opz.posti || dalla || [[liv.W * 0.15, -2.2], [liv.W * 0.85, -1.8]];
      // nel mondo unito ogni regione ha la sua scenografia, e le sorgenti della sua vita
      const sorgentiDi = new Map();
      if (liv.regioni.length && !sotto) {
        for (const r of liv.regioni) {
          const s = []; sorgentiDi.set(r, s);
          if (r.posti) ZONE[r.zona]?.scenografia?.(k, r.posti, s);
          if (r.torre) torreFinale(k, r.torre);
          if (r.talismano && !gioco.talismani?.has(r.nome)) talismano(k, r.talismano[0], r.talismano[1], r.nome);
        }
      } else if (posti.length) Z.scenografia?.(k, posti, sorgenti);
      liv.sorgentiDi = sorgentiDi;
      for (const [x, y] of liv.braceri || []) braciere(k, x, y);
      // sotto il quadro, lontani: isolotti di sfondo a maglie larghe, mai sotto la scenografia.
      // Non fanno ombra: sull'overworld finto raddoppiavano i triangoli del passaggio delle ombre
      const ks = { ...k, mesh: (...a) => { const m = mesh(...a); m.castShadow = false; return m; } };
      // (nel mondo che si richiude, solo dentro la mappa: fuori ci sono le copie)
      const fx = liv.toroide ? 0 : 4, fz = liv.toroide ? 0 : 3;
      // nell'overworld più radi e più in basso: fra isole vere vicine, quelli fitti sembravano isole del gioco
      const passo = liv.toroide ? 6.5 : 4.5, giu = liv.toroide ? -10 : -7.5;
      if (Z.sfondo) for (let gx = -fx; gx <= liv.W + fx - (liv.toroide ? 3 : 0); gx += passo) for (let gz = -fz; gz <= liv.H + fz - (liv.toroide ? 3 : 0); gz += passo * 0.9) {
        const x = gx + (rnd() - 0.5) * 2.5, z = gz + (rnd() - 0.5) * 2;
        if (rnd() < 0.3 || posti.some(([px, pz]) => Math.hypot(x - px, z - pz) < 3)) continue;
        zonaDi(x, z).sfondo?.(ks, x, z, giu - rnd() * 3, rnd);
      }
      if (Z.fondo) { const f = Z.fondo(k, liv); scene.add(f); segue.push(f); }
      else mare = mareDiNuvole(sotto);
      if (sotto) recinto(k, liv);
      return { fiamme, radure: posti.map(([x, z]) => [x, z, 2.4]) };
    },
    // la casella da sola: si vede solo quando la lastra si sgretola o brucia
    lastra(a) {
      const g = new THREE.Group(), col = a.colore || '#c2ccd8';
      const [cima, goccia] = casella(a.id % 8);
      g.add(mesh(cima, col, 0, -0.13, 0));
      const s = mesh(goccia, scurisci(col, 0.72), 0, -0.33, 0); s.scale.y = 0.75; g.add(s);
      return g;
    },
    // la lastra intera: un solo pezzo di pasta col contorno della forma (anche coi buchi),
    // solchi leggeri fra una casella e l'altra per poterle contare, e una goccia sotto ogni casella
    blocco(off, colore) {
      const g = new THREE.Group(), col = colore || '#c2ccd8', seme = off.length * 13 + off[0][0];
      for (const f of contornoCelle(off)) {
        const forma = new THREE.Shape(f.esterno.map(([x, z]) => new THREE.Vector2(x, -z)));
        for (const b of f.buchi) forma.holes.push(new THREE.Path(b.map(([x, z]) => new THREE.Vector2(x, -z))));
        const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelOffset: -0.12, bevelSegments: 4 });
        geo.rotateX(-Math.PI / 2); geo.translate(0, -0.22, 0);
        g.add(mesh(bitorzola(geo, 0.03, 3, seme), col));
      }
      for (const [x, z] of off) {
        const s = mesh(casella(((x * 7 + z + seme) % 8 + 8) % 8)[1], scurisci(col, 0.72), x, -0.36, z); s.scale.y = 0.75; g.add(s);
      }
      const piene = new Set(off.map((o) => o.join(','))), solco = scurisci(col, 0.84);
      for (const [x, z] of off) {
        if (piene.has(x + 1 + ',' + z)) g.add(mesh(new THREE.BoxGeometry(0.035, 0.012, 0.6), solco, x + 0.5, 0.002, z));
        if (piene.has(x + ',' + (z + 1))) g.add(mesh(new THREE.BoxGeometry(0.6, 0.012, 0.035), solco, x, 0.002, z + 0.5));
      }
      return g;
    },
    // Il glifo è una runa di luce che fluttua (22/11, Luca: i dischi pieni sembravano segnali stradali):
    // la runa (alone + segno) e un anello sottile che le gira attorno, un po' più in basso. Nel cielo
    // galleggia più in alto, ondeggia e si alza verso chi guarda; coperto da una lastra ci si posa sopra
    // piatto e si accende. Una trama per glifo diverso, una per anello di famiglia.
    glifo(g) {
      const kt = [g.tipo, g.d, g.n, g.giro, g.asse, !!g.fantasma].join('|');
      const tex = trame.get(kt) ?? trame.set(kt, texGlifoEtereo(g, PAL)).get(kt);
      const ka = 'anello|' + coloreGlifo(g, PAL, true) + '|' + !!g.fantasma;
      const ta = trame.get(ka) ?? trame.set(ka, texAnello(coloreGlifo(g, PAL, true), !!g.fantasma)).get(ka);
      const o = new THREE.Group(), piatto = new THREE.Group(); o.add(piatto);
      const piano = (t, lato, y, ord) => {
        const m = new THREE.Mesh(varia('piano' + lato, () => new THREE.PlaneGeometry(lato, lato)), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
        m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = ord; materiali.push(m.material); piatto.add(m); return m;
      };
      const anello = piano(ta, 0.9, -0.05, 2), runa = piano(tex, 0.8, 0, 3);
      o.userData = { runa, anello, piatto };
      if (!g.fantasma) {
        // granelli di luce che salgono da sotto e svaniscono arrivando alla runa: il glifo "si regge" su di loro
        const N = 7, pos = new Float32Array(N * 3), alfa = new Float32Array(N), semi = [];
        for (let i = 0; i < N; i++) semi.push({ f: i / N + Math.random() * 0.1, a: Math.random() * 6.3, r: 0.12 + Math.random() * 0.2, v: 0.18 + Math.random() * 0.1 });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('alfa', new THREE.BufferAttribute(alfa, 1));
        const mat = new THREE.ShaderMaterial({
          uniforms: { uColore: { value: new THREE.Color(coloreGlifo(g, PAL, true)).lerp(new THREE.Color('#ffffff'), 0.55) }, uOpac: { value: 1 }, uLato: { value: 0.095 }, uAlto: ALTEZZA_SCHERMO },
          vertexShader: `attribute float alfa; varying float vA; uniform float uLato, uAlto;
            void main(){ vA = alfa; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
              gl_PointSize = uLato * projectionMatrix[1][1] * uAlto / -mv.z; }`,
          fragmentShader: `uniform vec3 uColore; uniform float uOpac; varying float vA;
            void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d) * vA * uOpac;
              if (a < 0.01) discard; gl_FragColor = vec4(mix(uColore, vec3(1.0), smoothstep(0.25, 0.0, d)), a); }`,
          transparent: true, depthWrite: false,
        });
        materiali.push(mat);
        const punti = new THREE.Points(geo, mat); punti.frustumCulled = false; punti.renderOrder = 1;
        o.add(punti); o.userData.granelli = { punti, semi };
      }
      return o;
    },
    glifoPosa(o, q, t) {
      const { runa, anello, piatto } = o.userData, c = q.cop, sp = !!q.g.fantasma, f = q.fase;
      // in cielo sta più su e ondeggia; sulla lastra resta appena sollevato, e respira
      const su = sp ? 0.14 + 0.015 * Math.sin(t * 0.9 + f) : 0.24 + 0.05 * Math.sin(t * 1.5 + f);
      o.position.y = (1 - c) * su + c * (0.07 + 0.012 * Math.sin(t * 2 + f)) + q.imp * 0.12;
      // l'anello sta un po' sotto la runa solo in cielo (fa spessore); sulla lastra le si stringe accanto
      anello.position.y = -0.06 * (1 - c) - 0.01;
      // sempre piatto, parallelo alla griglia (v17, Luca: inclinati in cielo e piatti sulla lastra
      // sembravano due prospettive diverse, uno tondo e l'altro ovale). Inclinare anche quelli sulla
      // lastra li farebbe passare attraverso il coniglio che ci sale sopra.
      piatto.rotation.set(0, 0, 0);
      o.scale.setScalar(1 + q.imp * 0.3);
      anello.rotation.z = sp ? f : t * 0.35 + f + q.imp * 2;
      anello.scale.setScalar(1 + q.imp * 0.5);
      runa.material.opacity = 1;
      anello.material.opacity = sp ? 0.85 : Math.min(1, 0.85 + 0.15 * c + q.imp);
      const G = o.userData.granelli;
      if (G) {
        // salgono da mezza casella sotto fin quasi alla runa; sulla lastra restano pochi e bassi
        const P = G.punti.geometry.attributes.position, AL = G.punti.geometry.attributes.alfa, giu = 0.55 - 0.35 * c;
        G.semi.forEach((s, i) => {
          const k = (t * s.v + s.f) % 1, a = s.a + t * 0.6;
          P.setXYZ(i, Math.cos(a) * s.r * (1 - k * 0.4), -giu + k * (giu + 0.02), Math.sin(a) * s.r * (1 - k * 0.4));
          AL.setX(i, Math.sin(Math.PI * k));
        });
        P.needsUpdate = AL.needsUpdate = true;
        G.punti.material.uniforms.uOpac.value = 0.95 - 0.55 * c + q.imp;
      }
    },
    // la pietra del sigillo (e la meta, la sua gemella): un disco di pietra bassa col segno inciso,
    // che quando è acceso brilla d'oro con un alone; spento, il segno è solo un solco scuro
    pietra(p) {
      const g = new THREE.Group();
      g.add(mesh(varia('pietra', () => bitorzola(new THREE.CylinderGeometry(0.42, 0.45, 0.1, 28, 2), 0.025, 5)), '#a99d8b', 0, 0.02, 0));
      const k = p.meta ? 0 : p.numero || 0;
      if (!segniSigillo.has(k)) { const t = texSigillo(k); segniSigillo.set(k, t); trameSegni.push(t); }
      const segno = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), new THREE.MeshBasicMaterial({ map: segniSigillo.get(k), transparent: true, depthWrite: false, color: '#ffb020' }));
      segno.rotation.x = -Math.PI / 2; segno.position.y = 0.075; segno.renderOrder = 2; g.add(segno);
      const alone = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.52, 40), new THREE.MeshBasicMaterial({ color: '#ffd070', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      alone.rotation.x = -Math.PI / 2; alone.position.y = 0.08; alone.renderOrder = 3; g.add(alone);
      materiali.push(segno.material, alone.material);
      // il sigillo del boss: una corona di punte di pietra col colore del suo talismano in cima
      if (p.boss) {
        const col = TALISMANI.find(([m]) => m === p.boss)?.[1] || '#ffffff';
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2, pu = mesh(varia('punta-boss', () => bitorzola(new THREE.ConeGeometry(0.07, 0.34, 6), 0.01, 4)), '#8a7e70', Math.cos(a) * 0.42, 0.17, Math.sin(a) * 0.42);
          g.add(pu);
          const gm = mesh(varia('gemmina', () => new THREE.OctahedronGeometry(0.045, 0)), lucente(col, 1.8), Math.cos(a) * 0.42, 0.37, Math.sin(a) * 0.42); gm.castShadow = false; g.add(gm);
        }
      }
      g.userData = { segno, alone, fase: (p.x * 7 + p.y * 3) % 6 };
      if (p.catene?.length) g.userData.catene = catene(g, p.catene.length);
      return g;
    },
    pietraPosa(o, p, t) {
      const { segno, alone, fase, catene: C } = o.userData, pulsa = 0.5 + 0.5 * Math.sin(t * 2.2 + fase);
      if (C) C.forEach((C, k) => {
        // la catena si apre: il suo lucchetto salta via girando, gli anelli si sfilano verso il bordo
        // e affondano, poi i pioli; quando una lastra esce dalla sua zona torna tutto indietro
        const a = 1 - (p.catene[k]?.chiusa ?? 0), e = a * a * (3 - 2 * a);
        C.tutto.visible = a < 0.999;
        C.lucchetto.position.y = C.base.y + e * 0.45 - e * e * 0.25;
        C.lucchetto.rotation.z = e * 2.4;
        C.lucchetto.scale.setScalar(Math.max(0.001, C.grande * (1 - e * e)));
        C.anelli.forEach(({ o, x, y, i, quanti }) => {
          const ritardo = Math.min(1, Math.max(0, e * 1.6 - (quanti - 1 - i) * 0.1));
          o.position.x = x + ritardo * 0.42;
          o.position.y = y - ritardo * 0.3;
          o.scale.setScalar(Math.max(0.001, 1 - ritardo));
        });
        // i pioli affondano dopo gli anelli: a catena aperta non resta niente
        const giu = Math.min(1, Math.max(0, e * 1.4 - 0.4));
        for (const pl of C.pioli) { pl.position.y = 0.1 - giu * 0.18; pl.scale.setScalar(Math.max(0.001, 1 - giu)); }
        // chiusa, la catena trema appena, come tirata; urtata dal coniglio sbatte e il lucchetto dondola
        const s = p.scuoti || 0;
        C.tutto.position.y = 0.006 * Math.sin(t * 9 + fase + k) * (1 - a);
        C.tutto.rotation.y = Math.sin(t * 38 + k) * 0.07 * s;
        C.lucchetto.rotation.z += Math.sin(t * 26 + k) * 0.5 * s;
      });
      // spento: il segno si scurisce fino al colore del solco
      segno.material.color.setRGB(0.3 + 0.7 * p.luce, 0.27 + 0.42 * p.luce, 0.24 - 0.12 * p.luce);
      alone.material.opacity = p.luce * (0.18 + 0.12 * pulsa) + p.imp * 0.4;
      alone.scale.setScalar(1 + p.imp * 0.15);
    },
    // la zona tratteggiata (come in Opera): trattini di pasta chiara sospesi all'altezza delle lastre
    // lungo il contorno, e un velo appena visibile dentro. Quando una lastra la riempie diventano verdi.
    sagoma(celle) {
      const g = new THREE.Group(), dentro = new Set(celle.map(([x, y]) => x + ',' + y));
      const mat = K.argilla('#fbf3df', { bump: 0.2 }); mat.emissive.set('#fbf3df'); mat.emissiveIntensity = 0.35;
      const geo = varia('trattino', () => new RoundedBoxGeometry(0.26, 0.05, 0.07, 2, 0.025));
      for (const [x, y] of celle) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (dentro.has(x + dx + ',' + (y + dy))) continue;
        // il lato della casella verso fuori: due trattini, così il tratteggio continua da un lato all'altro
        for (const t of [-0.25, 0.25]) {
          const o = new THREE.Mesh(geo, mat);
          o.position.set(x + dx * 0.5 + (dy ? t : 0), 0.04, y + dy * 0.5 + (dx ? t : 0));
          if (dx) o.rotation.y = Math.PI / 2;
          o.castShadow = true; g.add(o);
        }
      }
      const velo = new THREE.MeshBasicMaterial({ color: '#fbf3df', transparent: true, opacity: 0.12, depthWrite: false });
      for (const [x, y] of celle) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), velo); q.rotation.x = -Math.PI / 2; q.position.set(x, 0.03, y); g.add(q); }
      materiali.push(velo);
      g.userData = { mat, velo };
      return g;
    },
    sagomaPosa(o, luce, t) {
      const { mat, velo } = o.userData;
      // da crema a verde ("a posto", come in Opera); finché è vuota respira appena
      mat.color.setRGB(0.98 - 0.8 * luce, 0.95 - 0.2 * luce, 0.87 - 0.72 * luce);
      mat.emissive.copy(mat.color);
      mat.emissiveIntensity = 0.3 + 0.1 * Math.sin(t * 2.4) * (1 - luce) - 0.05 * luce;
      velo.opacity = 0.12 * (1 - luce);
      o.position.y = 0.015 * Math.sin(t * 1.6) * (1 - luce);
    },
    chiuso: !!opz.chiuso,
    // i personaggi: il coniglio e, nei livelli in due, il gatto
    figura: (chi) => (FIGURE[chi] || coniglio)(K),
    figuraPosa(k, c, A, i) {
      // un quadrupede saltella meno del coniglio, e cammina muovendo le zampe (solo chi sta camminando)
      k.position.y = c.y * (k.userData.salto ?? 1);
      animaZampe(k, c, !!A.corrente?.cammina && A.corrente.chi === i, A.tempo);
    },
    // il segno sotto chi si comanda: un anello color glifo, schiacciato sulla casella
    segno() {
      const o = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 8, 32), A('#f2c040', { sss: 0xfff0a0 }));
      o.rotation.x = -Math.PI / 2; o.scale.z = 0.5; return o;
    },
    // le nuvole coprono mezzo schermo: con lo shader delle impronte costavano piu' di tutto il resto,
    // e i bitorzoli della geometria bastano a farle sembrare di plastilina
    nuvola(rnd, s, profonda) {
      const g = new THREE.Group(), col = profonda ? Z.nuvole[1] : Z.nuvole[0];
      for (let i = 0, n = 4 + Math.floor(rnd() * 3); i < n; i++) {
        // poche palle bitorzolute di raggio 1, riusate e ingrandite: rifarle per ogni nuvola costava più di un secondo
        const r = (0.5 + rnd() * 0.5) * s, b = new THREE.Mesh(sbuffo(i % 6), nube(col));
        b.position.set((rnd() - 0.5) * 2 * s, (rnd() - 0.2) * 0.35 * s, (rnd() - 0.5) * 1.2 * s); b.scale.set(r, r * 0.62, r); g.add(b);
      }
      return g;
    },
    segue,
    // le nuvole sopra i tratti non ancora scoperti: gli stessi sbuffi delle altre nuvole
    coperta: () => ({ geo: sbuffo(0), mat: nube(Z.nuvole[0]) }),
    scheggia: (tipo) => new THREE.Mesh(geoS, tipo === 'fuoco' ? A('#ff7a20') : A('#c2ccd8')),
    ogniFotogramma(p, dt) {
      POSA.value = p.ultimaPosa;
      ALTEZZA_SCHERMO.value = renderer.domElement.height / 2;
      if (mare) {
        if (!mare.m.parent) p.scene.add(mare.m);
        mare.m.position.x = Math.round(p.anim.mira.x / mare.T) * mare.T; mare.m.position.z = Math.round(p.anim.mira.z / mare.T) * mare.T;
      }
      vita ??= (() => {
        const L = p.gioco.liv, kk = { ...K, varia, lucente, vetro };
        if (!L.regioni.length || !L.sorgentiDi?.size) return Z.vita?.(kk, p.scene, L, sorgenti) || (() => {});
        // nel mondo unito ogni regione ha la sua vita, in un gruppo spostato dove sta la regione
        const sposta = (q, dx, dz) => (Array.isArray(q) && typeof q[0] === 'number' ? [q[0] + dx, q[1], q[2] + dz]
          : q && typeof q === 'object' ? Object.fromEntries(Object.entries(q).map(([a, b]) => [a, sposta(b, dx, dz)])) : q);
        const fn = L.regioni.map((r) => {
          const ZZ = ZONE[r.zona]; if (!ZZ?.vita) return null;
          const g = new THREE.Group(); g.position.set(r.x, 0, r.y); p.scene.add(g);
          return ZZ.vita(kk, g, { ...L, W: r.w, H: r.h }, (L.sorgentiDi.get(r) || []).map((q) => sposta(q, -r.x, -r.y)));
        }).filter(Boolean);
        return (dt, t) => { for (const f of fn) f(dt, t); };
      })();
      vita(dt, p.anim.tempo);
      if (risalita) {
        // ogni fascia sale in 0,85 s con un piccolo rimbalzo in cima; la terra trema finché salgono
        risalita.t += dt;
        let finite = true;
        let inArrivo = 0;
        for (const g of risalita.bande) {
          const D = g.userData, u = Math.min(1, Math.max(0, (risalita.t - D.ritardo) / D.dur)), v = u - 1;
          if (u < 1) finite = false;
          // sale col rimbalzo in cima (più o meno forte per mucchio) e intanto lo sbandamento si raddrizza
          const e = 1 + (D.rimbalzo + 1) * v * v * v + D.rimbalzo * v * v, resto = (1 - u) * (1 - u);
          g.position.set(D.sx * resto, D.y0 * (1 - e), D.sz * resto);
          if (u > 0.75 && u < 1) inArrivo++;
        }
        p.r.shadowMap.needsUpdate = true;
        // la terra trema di più mentre tanti mucchi arrivano insieme
        p.anim.scossa = finite ? 0 : 0.02 + Math.min(0.05, inArrivo * 0.012);
        if (finite) {
          // a terra ferma i mucchi si rifondono coi pezzi del mondo: separati costavano 300 chiamate di disegno in più
          const unico = new THREE.Group();
          for (const g of risalita.bande) { g.position.set(0, 0, 0); for (const c of [...g.children]) unico.add(c); g.removeFromParent(); }
          fondi(unico, LATO_PEZZO); p.statici.add(unico);
          risalita.fatto(); risalita = null;
        }
      }
      seguiCielo(p, dt);
      muoviMagia(p.scene, dt, p.anim.tempo);
    },
    dispose: () => { materiali.forEach((m) => m.dispose()); geoS.dispose(); fondale.dispose(); trameSegni.forEach((t) => t.dispose()); },
  });
  pittore.risalita = promessaRisalita;
  return pittore;
}

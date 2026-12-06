// L'aspetto delle zone. Ogni zona prende l'aspetto dalla sua meccanica e cambia quattro cose oltre
// alla tavolozza: la forma e il materiale delle isole, gli oggetti sparsi, il cielo con la luce, e una
// piccola vita che si muove. Le rovine dei maghi ci sono in tutte, ognuna con la sua architettura.
//
// Regole per chi aggiunge oggetti:
// - gli arredi stanno negli angoli delle caselle, bassi: il centro è del personaggio;
// - niente che sembri un ostacolo dove non lo è (staccionate, muretti sui bordi): ostacoli e
//   cespugli sono regole del gioco, l'arredo no;
// - il fuoco sospeso ('f') è un elemento del gioco e resta uguale in tutte le zone;
// - ogni oggetto ripetuto per casella va misurato sull'overworld finto (?prova=grande).
//
// Ogni funzione riceve `k`, gli attrezzi della plastilina (vedi `attrezzi()` in plastilina.js).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ANGOLI = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
// un punto vicino a un angolo della casella, lontano dal centro dove sta il personaggio
const angolo = (rnd, i) => { const [a, b] = ANGOLI[i % 4]; return [a * (0.27 + rnd() * 0.1), b * (0.27 + rnd() * 0.1)]; };

/** Un isolotto rotondo fuori griglia, per le scenografie. Restituisce il gruppo, con la cima a y = 0. */
function isolotto(k, r, cima, pancia) {
  const g = new THREE.Group();
  g.add(k.mesh(k.varia('isolotto' + r, () => k.bitorzola(new THREE.CylinderGeometry(r, r * 0.94, 0.34, 18, 2), 0.06, 2.5, 3)), cima, 0, -0.17, 0));
  const p = k.mesh(k.varia('pancia-isolotto' + r, () => k.bitorzola(k.palla(r * 0.88, 14), 0.2, 2, 5)), pancia, 0, -0.75 - r * 0.4, 0);
  p.scale.y = 1.15; p.castShadow = false; g.add(p);
  return g;
}

/** Una ruota dentata di pietra con l'asse verticale (y), spessa `sp`, con il foro in mezzo. */
function ruotaDentata(r, denti, sp) {
  const sh = new THREE.Shape(), n = denti * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, fuori = (i % 4 === 1 || i % 4 === 2), rr = fuori ? r : r * 0.8;
    if (i === 0) sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const foro = new THREE.Path(); foro.absarc(0, 0, r * 0.22, 0, Math.PI * 2, true); sh.holes.push(foro);
  const g = new THREE.ExtrudeGeometry(sh, { depth: sp, bevelEnabled: true, bevelThickness: sp * 0.2, bevelSize: r * 0.04, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -sp / 2); g.rotateX(-Math.PI / 2); g.computeVertexNormals();
  return g;
}

/** Le quattro pale di un mulino, rivolte verso +z, centro in (x, y, z), lunghe `r`, girate di `a`. */
function pale(k, x, y, z, r, a) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.z = a;
  g.add(k.mesh(k.varia('mozzo', () => k.palla(0.06, 8)), '#6a4a30'));
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Group(); b.rotation.z = (i * Math.PI) / 2; g.add(b);
    const asta = k.mesh(k.varia('asta', () => new THREE.BoxGeometry(0.025, 1, 0.025).translate(0, 0.5, 0)), '#7a5236'); asta.scale.y = r; b.add(asta);
    // la tela della pala, da una parte dell'asta: è lei che fa leggere il verso del giro
    const tela = k.mesh(k.varia('tela', () => new RoundedBoxGeometry(1, 1, 0.015, 1, 0.005)), '#f4ecd8', r * 0.14, r * 0.6, 0); tela.scale.set(r * 0.26, r * 0.72, 1); b.add(tela);
  }
  return g;
}

/** Un tappeto di `n` fiori a cinque petali sparsi sulla casella, fuso in una geometria sola
 *  (`cuori`: solo i bottoni al centro, nelle stesse posizioni, da colorare a parte). */
function tappeto(n, seme, cuori = false) {
  let s = seme * 9301 + 49297; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pezzi = [];
  for (let i = 0; i < n; i++) {
    const R = 0.05 + r() * 0.035, x = (r() - 0.5) * 0.86, z = (r() - 0.5) * 0.86, h = 0.015 + r() * 0.03, a0 = r() * 6;
    if (cuori) { const g = new THREE.SphereGeometry(R * 0.38, 6, 3); g.scale(1, 0.5, 1); g.translate(x, h + 0.008, z); pezzi.push(g); continue; }
    for (let p = 0; p < 5; p++) {
      const a = a0 + p * 1.2566, g = new THREE.CircleGeometry(R * 0.55, 6); g.rotateX(-Math.PI / 2 + 0.25);
      g.rotateY(-a); g.translate(x + Math.cos(a) * R * 0.6, h, z + Math.sin(a) * R * 0.6); pezzi.push(g);
    }
  }
  const t = mergeGeometries(pezzi); pezzi.forEach((g) => g.dispose()); return t;
}

/** Un pezzo degli scacchi tornito: `profilo` è [[raggio, altezza], ...] dal piede alla cima. */
function pezzo(profilo) { return new THREE.LatheGeometry(profilo.map(([r, h]) => new THREE.Vector2(r, h)), 18); }

/** Particelle semplici: un insieme di mesh che una funzione muove a ogni fotogramma. */
function sciame(scene, n, fab) { const v = []; for (let i = 0; i < n; i++) { const o = fab(i); scene.add(o); v.push(o); } return v; }

export const ZONE = {
  // Zona iniziale: si cammina e si trasla. Prato e frutteto, la casa del coniglio crollata.
  iniziale: {
    nome: 'Prato',
    cielo: [[0, '#5c93d1'], [0.6, '#a9cde8'], [1, '#efe3c6']],
    nebbia: '#b8d4e8', nuvole: ['#fbfbf8', '#c6dcef'],
    luce: { cielo: '#fff4e4', terra: '#6a5040', amb: 1.1, sole: '#ffe8cc', forza: 2.6, riflesso: '#bcd4ff', forzaRiflesso: 0.7, daRiflesso: [10, 6, -8] },
    cima: { colori: ['#6fb04a', '#78b852', '#66a642'], raggio: 0.12, bitorzoli: 0.06 },
    pancia: ['#9a6a48', '#8a5e40'], roccia: '#a88464', radice: '#8a5e40',

    arredo(k, x, y, rnd) {
      if (rnd() > 0.8) return;
      for (let n = 1 + (rnd() < 0.5 ? 1 : 0), i = Math.floor(rnd() * 4); n > 0; n--, i++) {
        const [dx, dz] = angolo(rnd, i), r = rnd(), px = x + dx, pz = y + dz;
        if (r < 0.4) { // ciuffo d'erba
          for (let j = 0; j < 5; j++) {
            const f = k.mesh(k.varia('filo', () => k.palla(1, 6)), j % 2 ? '#4f9a3a' : '#5eaa44', px + (rnd() - 0.5) * 0.14, 0.09, pz + (rnd() - 0.5) * 0.14);
            f.scale.set(0.035, 0.16 + rnd() * 0.07, 0.035); f.castShadow = false; f.rotation.set((rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7); k.add(f);
          }
        } else if (r < 0.75) { // fiori
          const col = ['#fbf6ee', '#f6d24a', '#f0a0c0', '#b8a0e8'][Math.floor(rnd() * 4)];
          for (let j = 0; j < 4; j++) {
            const fx = px + (rnd() - 0.5) * 0.22, fz = pz + (rnd() - 0.5) * 0.22, h = 0.05 + rnd() * 0.06;
            const st = k.mesh(k.varia('stelo', () => new THREE.CylinderGeometry(0.008, 0.01, 1, 4).translate(0, 0.5, 0)), '#4f9a3a', fx, 0, fz); st.scale.y = h; k.add(st);
            const p = k.mesh(k.varia('petali', () => k.palla(0.07, 7)), col, fx, h + 0.02, fz); p.scale.y = 0.45; p.castShadow = st.castShadow = false; k.add(p);
            k.add(k.mesh(k.varia('pistillo', () => k.palla(0.026, 6)), '#e8a020', fx, h + 0.045, fz));
          }
        } else if (r < 0.9) { // sasso
          const s = k.mesh(k.varia('sasso', () => k.bitorzola(k.palla(0.08, 8), 0.03, 8)), '#b8b0a4', px, 0.01, pz); s.scale.y = 0.55; k.add(s);
        } else { // fungo
          k.add(k.mesh(k.varia('gambo', () => new THREE.CylinderGeometry(0.022, 0.03, 0.09, 6)), '#f0e6d2', px, 0.045, pz));
          const c = k.mesh(k.varia('cappello', () => k.palla(0.065, 10)), '#d0463a', px, 0.1, pz); c.scale.y = 0.55; k.add(c);
          for (const [a, b] of [[0.03, 0.01], [-0.02, 0.03]]) k.add(k.mesh(k.varia('puntino', () => k.palla(0.013, 5)), '#fbf6ee', px + a, 0.125, pz + b));
        }
      }
    },
    // sotto i bordi: radici che pendono e ciuffi d'edera, così l'isola non è nuda di lato
    bordo(k, x, y, verso, rnd) {
      if (rnd() > 0.5) return;
      const [vx, vz] = verso;
      for (let j = 0; j < 2; j++) {
        const t = (rnd() - 0.5) * 0.7, px = x + vx * 0.48 + vz * t, pz = y + vz * 0.48 + vx * t;
        const r = k.mesh(k.varia('radichetta', () => k.palla(1, 6)), '#7a5236', px, -0.5 - rnd() * 0.15, pz);
        r.scale.set(0.03, 0.22 + rnd() * 0.12, 0.03); r.castShadow = false; k.add(r);
      }
      if (rnd() < 0.5) {
        const e = k.mesh(k.varia('edera', () => k.bitorzola(k.palla(0.12, 8), 0.05, 6)), '#4a9a3e', x + vx * 0.5, -0.32, y + vz * 0.5);
        e.scale.set(1, 1.4, 1); e.castShadow = false; k.add(e);
      }
    },
    cespuglio(k, x, y, rnd) {
      for (let i = 0; i < 3; i++) k.add(k.mesh(k.varia('cespo' + i, () => k.bitorzola(k.palla(0.2, 12), 0.08, 6, i)), '#3f8f3a', x + (rnd() - 0.5) * 0.35, 0.16, y + (rnd() - 0.5) * 0.35));
    },
    albero(k, x, y) {
      k.add(k.mesh(k.varia('tronco', () => k.bitorzola(new THREE.CylinderGeometry(0.08, 0.12, 0.6, 10, 3), 0.04, 6)), '#7a4e30', x, 0.3, y));
      const ch = k.mesh(k.varia('chioma', () => k.bitorzola(k.palla(0.42, 18), 0.14, 3)), '#3a8f44', x, 0.85, y); ch.scale.y = 0.85; k.add(ch);
      for (let i = 0; i < 5; i++) k.add(k.mesh(k.varia('mela', () => k.palla(0.05, 8)), '#e04a3a', x + Math.cos(i * 1.3) * 0.36, 0.8 + (i % 2) * 0.15, y + Math.sin(i * 1.3) * 0.36));
    },
    scoglio(k, x, y) {
      for (let i = 0; i < 3; i++) k.add(k.mesh(k.varia('cespo' + (i + 4), () => k.bitorzola(k.palla(0.2, 12), 0.08, 6, i + 4)), '#3f8f3a', x + (i - 1) * 0.17, 0.16, y + (i % 2) * 0.1));
    },
    pilastro(k, x, y) {
      k.add(k.mesh(k.varia('colonna', () => k.bitorzola(new THREE.CylinderGeometry(0.28, 0.33, 1.3, 20, 6), 0.08, 3)), '#ddd2be', x, 0.65, y));
    },

    // la casa del coniglio, crollata col terremoto, e un arco dei maghi
    scenografia(k, [[hx, hz], [ax, az]]) {
      const casa = isolotto(k, 1.5, '#72b34c', '#8a5e40'); casa.position.set(hx, -0.25, hz); k.add(casa);
      const m = (geo, col, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = k.mesh(geo, col, x, y, z); o.rotation.set(rx, ry, rz); casa.add(o); return o; };
      const muro = '#ead9b8', tetto = '#b0503a';
      m(k.bitorzola(new RoundedBoxGeometry(1.4, 0.95, 0.18, 3, 0.06), 0.03, 4), muro, 0, 0.47, -0.5);
      m(k.bitorzola(new RoundedBoxGeometry(0.18, 0.85, 1.0, 3, 0.06), 0.03, 4, 1), muro, -0.62, 0.42, 0);
      m(k.bitorzola(new RoundedBoxGeometry(0.18, 0.45, 0.55, 3, 0.06), 0.03, 4, 2), muro, 0.62, 0.22, -0.2); // il muro crollato
      m(k.bitorzola(new RoundedBoxGeometry(0.45, 0.6, 0.18, 3, 0.06), 0.03, 4, 3), muro, -0.4, 0.3, 0.5);
      // finestra tonda sul muro di fondo
      m(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20), '#4a3428', 0.3, 0.58, -0.4, Math.PI / 2);
      m(new THREE.TorusGeometry(0.18, 0.035, 6, 20), '#8a5a36', 0.3, 0.58, -0.39);
      // il tetto caduto, appoggiato di traverso
      m(k.bitorzola(new RoundedBoxGeometry(1.3, 0.09, 0.85, 3, 0.04), 0.03, 4, 4), tetto, 0.05, 0.42, 0.05, 0.15, 0.25, -0.5);
      m(k.bitorzola(new RoundedBoxGeometry(0.24, 0.55, 0.24, 3, 0.05), 0.03, 4, 5), '#a86048', 0.48, 0.95, -0.52);
      for (let i = 0; i < 5; i++) m(new RoundedBoxGeometry(0.16, 0.07, 0.1, 2, 0.02), '#c07050', 0.2 + Math.cos(i * 2.1) * 0.5, 0.035, 0.75 + Math.sin(i * 2.1) * 0.2, 0, i);
      // l'orto: un solco di terra con le carote
      m(k.bitorzola(new RoundedBoxGeometry(0.95, 0.07, 0.26, 2, 0.03), 0.02, 5), '#7a5236', -0.55, 0.035, 0.95, 0, 0.3);
      for (let i = 0; i < 4; i++) {
        const cx = -0.92 + i * 0.25, cz = 1.06 - i * 0.075;
        m(k.palla(0.045, 8), '#f08a2a', cx, 0.07, cz);
        for (const s of [-0.4, 0, 0.4]) { const f = m(k.palla(1, 6), '#4f9a3a', cx, 0.15, cz, 0, 0, s); f.scale.set(0.02, 0.08, 0.02); }
      }

      // l'arco dei maghi: pietra chiara, una runa azzurra che ancora brilla
      const arco = isolotto(k, 1.0, '#7ab654', '#8a5e40'); arco.position.set(ax, -0.4, az); k.add(arco);
      const a = (geo, col, x, y, z, rz = 0) => { const o = k.mesh(geo, col, x, y, z); o.rotation.z = rz; arco.add(o); return o; };
      a(k.bitorzola(new THREE.CylinderGeometry(0.15, 0.19, 1.3, 12, 4), 0.04, 4), '#ddd4c2', -0.42, 0.65, 0);
      a(k.bitorzola(new THREE.CylinderGeometry(0.15, 0.19, 0.7, 12, 3), 0.04, 4, 1), '#ddd4c2', 0.42, 0.35, 0);
      a(k.bitorzola(new RoundedBoxGeometry(1.15, 0.2, 0.3, 3, 0.06), 0.03, 4), '#e4dccc', -0.05, 1.12, 0, -0.35);
      a(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16), k.lucente('#5aa0ff', 1.6), -0.1, 1.12, 0.16, 0).rotation.set(Math.PI / 2, 0, -0.35);
      a(k.bitorzola(new RoundedBoxGeometry(0.4, 0.2, 0.28, 2, 0.05), 0.04, 4), '#d6ccb8', 0.5, 0.1, 0.4, 0.3);
    },

    // isolotti lontani, piu' in basso: frutteti e capanne. Riempiono i vuoti fra un'isola e l'altra
    // e danno profondita'; la nebbia li stinge, cosi' non sembrano isole su cui si cammina
    sfondo(k, x, z, y, rnd) {
      // colori già stinti verso il cielo: da vicino sembravano isole del quadro
      const r = 0.8 + rnd() * 0.7, g = isolotto(k, Math.round(r * 2) / 2, '#a4c890', '#b8a08c'); g.position.set(x, y, z); g.scale.setScalar(0.8); k.add(g);
      const n = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const a = i * 2.3 + rnd(), d = n > 1 ? r * 0.45 : 0, tx = Math.cos(a) * d, tz = Math.sin(a) * d;
        g.add(k.mesh(k.varia('tronco', () => k.bitorzola(new THREE.CylinderGeometry(0.08, 0.12, 0.6, 10, 3), 0.04, 6)), '#a8907c', tx, 0.3, tz));
        const ch = k.mesh(k.varia('chioma', () => k.bitorzola(k.palla(0.42, 18), 0.14, 3)), i % 2 ? '#8cbc90' : '#80b488', tx, 0.85, tz); ch.scale.y = 0.85; g.add(ch);
      }
      if (rnd() < 0.35) { // una capanna
        g.add(k.mesh(k.varia('capanna', () => k.bitorzola(new RoundedBoxGeometry(0.5, 0.4, 0.45, 2, 0.05), 0.03, 4)), '#f0e6d4', -r * 0.35, 0.2, r * 0.3));
        const t = k.mesh(k.varia('tettino', () => k.bitorzola(new RoundedBoxGeometry(0.62, 0.08, 0.56, 2, 0.03), 0.02, 4)), '#cc9888', -r * 0.35, 0.47, r * 0.3); t.rotation.z = 0.12; g.add(t);
      }
    },

    // farfalle che girano sopra le isole
    vita(k, scene, liv) {
      const ali = k.palla(1, 8), corpo = k.palla(0.022, 6), cx = liv.W / 2, cz = liv.H / 2;
      const colori = ['#fbf6ee', '#f6d24a', '#f39a3a', '#9ec8f0'];
      const farfalle = sciame(scene, 7, (i) => {
        const g = new THREE.Group(), col = k.A(colori[i % 4]);
        const c = new THREE.Mesh(corpo, k.A('#3a2c30')); c.scale.set(0.7, 0.7, 2); g.add(c);
        for (const s of [-1, 1]) {
          const p = new THREE.Group(), w = new THREE.Mesh(ali, col);
          w.scale.set(0.075, 0.008, 0.06); w.position.x = s * 0.07; p.add(w); p.userData.lato = s; g.add(p);
        }
        g.userData = { a: 0.13 + i * 0.031, b: 0.17 + i * 0.023, f: i * 1.9, rx: cx * (0.5 + (i % 3) * 0.15), rz: cz * (0.6 + (i % 2) * 0.2) };
        return g;
      });
      return (dt, t) => {
        for (const g of farfalle) {
          const u = g.userData, x = cx + Math.sin(t * u.a + u.f) * u.rx, z = cz + Math.sin(t * u.b + u.f * 1.3) * u.rz;
          g.rotation.y = Math.atan2(x - g.position.x, z - g.position.z) || g.rotation.y;
          g.position.set(x, 0.55 + Math.sin(t * 2.3 + u.f) * 0.2, z);
          const batti = 0.25 + 1.1 * Math.abs(Math.sin(t * 16 + u.f));
          g.children.forEach((p) => { if (p.userData.lato) p.rotation.z = p.userData.lato * batti; });
        }
      };
    },
  },

  // Zona delle rotazioni: campi di grano su isole di arenaria, mulini a vento, gli ingranaggi di pietra
  // dei maghi. Il vento è la vita: pula e semi che volano tutti dalla stessa parte, pale che girano.
  rotazione: {
    nome: 'Mulini',
    cielo: [[0, '#2f6f7e'], [0.55, '#8ccac0'], [1, '#f6dc9c']],
    nebbia: '#a8d2c4', nuvole: ['#e6f2f6', '#a2c8c4'],
    // sole basso e caldo di pomeriggio, riflesso verde-acqua dal cielo
    luce: { cielo: '#f4f4e4', terra: '#6a5030', amb: 1.05, sole: '#ffe2b0', forza: 2.7, riflesso: '#a0e0d0', forzaRiflesso: 0.8, daRiflesso: [-10, 6, 8] },
    cima: { colori: ['#d8b052', '#e0bb5c', '#cfa548'], raggio: 0.1, bitorzoli: 0.05 },
    pancia: ['#b8784a', '#a86a40'], roccia: '#c49066', radice: '#9a6038',

    arredo(k, x, y, rnd) {
      // solchi del campo: due righe di stoppie più scure, sempre nello stesso verso (il campo arato)
      if (rnd() < 0.22) for (const s of [-0.22, 0.22]) {
        const c = k.mesh(k.varia('solco', () => new RoundedBoxGeometry(0.6, 0.02, 0.06, 1, 0.01)), '#c79c44', x, 0.005, y + s);
        c.castShadow = false; k.add(c);
      }
      if (rnd() > 0.85) return;
      const [dx, dz] = angolo(rnd, Math.floor(rnd() * 4)), r = rnd(), px = x + dx, pz = y + dz;
      if (r < 0.6) { // spighe di grano, piegate dal vento tutte dalla stessa parte
        for (let j = 0; j < 9; j++) {
          const fx = px + (rnd() - 0.5) * 0.22, fz = pz + (rnd() - 0.5) * 0.22, h = 0.24 + rnd() * 0.1;
          const g = new THREE.Group(); g.position.set(fx, 0, fz); g.rotation.z = -0.25 - rnd() * 0.15;
          g.add(k.mesh(k.varia('gambo-grano', () => new THREE.CylinderGeometry(0.006, 0.009, 1, 4).translate(0, 0.5, 0)), '#b8903c'));
          g.children[0].scale.y = h; g.children[0].castShadow = false;
          const sp = k.mesh(k.varia('spiga', () => k.palla(1, 6)), j % 2 ? '#f0c860' : '#e4b450', 0, h + 0.05, 0); sp.scale.set(0.032, 0.08, 0.032); sp.castShadow = false; g.add(sp);
          k.add(g);
        }
      } else if (r < 0.7) { // un piccolo ingranaggio di pietra caduto, mezzo sepolto
        const c = k.mesh(k.varia('ruotina', () => ruotaDentata(0.13, 8, 0.05)), '#c8bca4', px, 0.02, pz); c.rotation.set(-0.15, rnd() * 3, 0.1); k.add(c);
      } else if (r < 0.88) { // un sacco di farina
        const s = k.mesh(k.varia('sacco', () => k.bitorzola(k.palla(0.1, 10), 0.03, 6)), '#efe6d2', px, 0.08, pz); s.scale.set(1, 1.15, 0.85); k.add(s);
        const l = k.mesh(k.varia('legaccio', () => new THREE.TorusGeometry(0.035, 0.012, 5, 10)), '#9a7040', px, 0.19, pz); l.rotation.x = Math.PI / 2; k.add(l);
      } else { // papaveri fra il grano
        for (let j = 0; j < 3; j++) k.add(k.mesh(k.varia('papavero', () => k.palla(0.035, 7)), '#d8402e', px + (rnd() - 0.5) * 0.16, 0.13 + rnd() * 0.04, pz + (rnd() - 0.5) * 0.16));
      }
    },
    // sotto i bordi: strati di arenaria (fasce più chiare) e a volte una corda con un peso di pietra
    bordo(k, x, y, verso, rnd) {
      const [vx, vz] = verso;
      const f = k.mesh(k.varia('fascia', () => k.bitorzola(new RoundedBoxGeometry(0.9, 0.09, 0.12, 2, 0.04), 0.02, 5)), '#e0b080', x + vx * 0.47, -0.3, y + vz * 0.47);
      f.rotation.y = vx ? Math.PI / 2 : 0; f.castShadow = false; k.add(f);
      if (rnd() > 0.18) return;
      const t = (rnd() - 0.5) * 0.5, px = x + vx * 0.5 + vz * t, pz = y + vz * 0.5 + vx * t, l = 0.35 + rnd() * 0.3;
      const c = k.mesh(k.varia('corda', () => new THREE.CylinderGeometry(0.012, 0.012, 1, 4)), '#8a6a44', px, -0.3 - l / 2, pz); c.scale.y = l; c.castShadow = false; k.add(c);
      const p = k.mesh(k.varia('peso', () => k.bitorzola(k.palla(0.07, 8), 0.02, 6)), '#9a9488', px, -0.34 - l, pz); p.castShadow = false; k.add(p);
    },
    // il covone: una balla di paglia rotonda, coricata
    cespuglio(k, x, y, rnd) {
      const b = k.mesh(k.varia('covone', () => k.bitorzola(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 18, 2), 0.03, 5)), '#e8c068', x, 0.3, y);
      b.rotation.set(0, rnd() * 3, Math.PI / 2); k.add(b);
      for (const s of [-1, 1]) { const f = k.mesh(k.varia('faccia-covone', () => new THREE.CylinderGeometry(0.24, 0.24, 0.02, 16)), '#c89a48', x, 0.3, y); f.rotation.copy(b.rotation); f.translateY(s * 0.21); k.add(f); }
    },
    // il mulinello: una torretta col tetto a cono tozzo e quattro pale ferme
    albero(k, x, y) {
      k.add(k.mesh(k.varia('torretta', () => k.bitorzola(new THREE.CylinderGeometry(0.17, 0.25, 0.8, 12, 3), 0.03, 5)), '#f0e4cc', x, 0.4, y));
      k.add(k.mesh(k.varia('tettuccio', () => k.bitorzola(new THREE.CylinderGeometry(0.05, 0.24, 0.3, 12, 2), 0.02, 5)), '#b85a3a', x, 0.94, y));
      k.add(pale(k, x, 0.7, y + 0.22, 0.42, 0.3));
    },
    // la macina: una ruota di pietra in piedi, con il foro
    scoglio(k, x, y) {
      const m = k.mesh(k.varia('macina', () => k.bitorzola(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 20, 1), 0.02, 4)), '#cfc6b4', x, 0.34, y); m.rotation.set(Math.PI / 2, 0, 0.4); k.add(m);
      const b = k.mesh(k.varia('foro-macina', () => new THREE.CylinderGeometry(0.07, 0.07, 0.17, 10)), '#7a6a58', x, 0.34, y); b.rotation.copy(m.rotation); k.add(b);
    },
    // la colonna dei maghi con l'ingranaggio in cima, inclinato
    pilastro(k, x, y) {
      k.add(k.mesh(k.varia('colonna-arenaria', () => k.bitorzola(new THREE.CylinderGeometry(0.22, 0.28, 1.1, 14, 4), 0.05, 3)), '#e2c8a0', x, 0.55, y));
      const r = k.mesh(k.varia('ruota-colonna', () => ruotaDentata(0.36, 10, 0.12)), '#b0a48c', x, 1.17, y); r.rotation.set(0.25, 0, 0.1); k.add(r);
      k.add(k.mesh(k.varia('perno-colonna', () => new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10)), k.lucente('#ff9a3a', 1.4), x, 1.2, y));
    },

    // il grande mulino su un isolotto in mezzo al giro, e l'ingranaggio dei maghi sospeso
    scenografia(k, [[hx, hz], [ax, az]], sorgenti) {
      const mu = isolotto(k, 1.6, '#d8b052', '#a86a40'); mu.position.set(hx, -1.3, hz); k.add(mu);
      const m = (geo, col, x, y, z) => { const o = k.mesh(geo, col, x, y, z); mu.add(o); return o; };
      m(k.bitorzola(new THREE.CylinderGeometry(0.5, 0.75, 2.1, 16, 4), 0.05, 4), '#f2e8d4', 0, 1.05, 0);
      m(k.bitorzola(new THREE.CylinderGeometry(0.1, 0.6, 0.75, 16, 2), 0.04, 4, 1), '#b85a3a', 0, 2.45, 0);
      m(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 14), '#4a3428', 0, 1.2, 0.68).rotation.x = Math.PI / 2;
      m(k.bitorzola(new RoundedBoxGeometry(0.3, 0.45, 0.06, 2, 0.03), 0.02, 4), '#6a4a30', 0.3, 0.22, 0.66);
      for (let i = 0; i < 4; i++) { const s = m(k.bitorzola(k.palla(0.13, 8), 0.03, 6, i), '#efe6d2', -0.9 + i * 0.22, 0.12, 0.55 + (i % 2) * 0.15); s.scale.y = 1.2; }
      // le pale girano: le muove la vita, quindi stanno fuori dalla fusione
      sorgenti.push({ pale: [hx, -1.3 + 1.85, hz + 0.78], r: 1.5 });

      // l'ingranaggio dei maghi: due ruote di pietra sospese che si ingranano, con una runa arancio
      sorgenti.push({ ruote: [ax, 0.2, az] });
      const base = isolotto(k, 0.8, '#d8b052', '#a86a40'); base.position.set(ax, -1.6, az); k.add(base);
    },

    // lontano: isolotti di campi con un mulino o un covone
    sfondo(k, x, z, y, rnd) {
      const r = 0.8 + rnd() * 0.7, g = isolotto(k, Math.round(r * 2) / 2, '#e4cc90', '#c8a084'); g.position.set(x, y, z); g.scale.setScalar(0.8); k.add(g);
      if (rnd() < 0.55) {
        g.add(k.mesh(k.varia('torretta', () => k.bitorzola(new THREE.CylinderGeometry(0.17, 0.25, 0.8, 12, 3), 0.03, 5)), '#f0e8dc', 0, 0.4, 0));
        g.add(k.mesh(k.varia('tettuccio', () => k.bitorzola(new THREE.CylinderGeometry(0.05, 0.24, 0.3, 12, 2), 0.02, 5)), '#cc9888', 0, 0.94, 0));
        const p = pale(k, 0, 0.7, 0.22, 0.42, rnd() * 3); g.add(p);
      } else {
        const b = k.mesh(k.varia('covone', () => k.bitorzola(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 18, 2), 0.03, 5)), '#ecd49a', r * 0.2, 0.3, 0); b.rotation.z = Math.PI / 2; g.add(b);
      }
    },

    // il vento: pula e semi che volano tutti verso est, le pale del grande mulino e le ruote dei maghi
    vita(k, scene, liv, sorgenti) {
      const W = liv.W, H = liv.H, rnd = Math.random;
      const pulaMat = new THREE.MeshBasicMaterial({ color: '#f8e8b0', side: THREE.DoubleSide }), geoP = new THREE.PlaneGeometry(0.06, 0.025);
      const semeMat = new THREE.MeshBasicMaterial({ color: '#fffaf0' }), geoS = k.palla(0.03, 5);
      k.materiali.push(pulaMat, semeMat);
      const nuova = (o, ovunque) => { o.position.set(ovunque ? -4 + rnd() * (W + 8) : -5, -1 + rnd() * 4, -3 + rnd() * (H + 6)); o.userData.v = 1.2 + rnd() * 1.2; o.userData.f = rnd() * 6; };
      const pula = sciame(scene, 60, (i) => { const o = new THREE.Mesh(i % 4 ? geoP : geoS, i % 4 ? pulaMat : semeMat); nuova(o, true); return o; });
      const girano = [];
      for (const s of sorgenti) {
        if (s.pale) { const p = pale(k, 0, 0, 0, s.r, 0); p.position.set(...s.pale); scene.add(p); girano.push([p, 0.5]); }
        if (s.ruote) {
          const [x, y, z] = s.ruote;
          const a = new THREE.Mesh(ruotaDentata(0.9, 14, 0.22), k.A('#c8bca4')), b = new THREE.Mesh(ruotaDentata(0.55, 9, 0.2), k.A('#b8ac94'));
          a.position.set(x, y + 0.9, z); b.position.set(x + 1.32, y + 0.5, z + 0.1);
          a.rotation.x = b.rotation.x = Math.PI / 2 - 0.5;
          const ra = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 16), k.lucente('#ff9a3a', 1.6)); a.add(ra);
          const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 12), k.lucente('#ff9a3a', 1.4)); b.add(rb);
          for (const o of [a, b]) { o.castShadow = true; scene.add(o); }
          // due ruote ingranate girano in versi opposti, con velocità nel rapporto dei denti
          girano.push([a, 0.25, 'y'], [b, -0.25 * 14 / 9, 'y']);
        }
      }
      return (dt, t) => {
        for (const o of pula) {
          const u = o.userData; o.position.x += u.v * dt; o.position.y += Math.sin(t * 2 + u.f) * dt * 0.3; o.position.z += Math.sin(t * 0.7 + u.f) * dt * 0.2;
          o.rotation.set(t * 3 + u.f, t * 2, 0);
          if (o.position.x > W + 5) nuova(o, false);
        }
        for (const [o, v, asse] of girano) o.rotation[asse || 'z'] += v * dt;
      };
    },
  },

  // Zona delle simmetrie: pietra brinata e cristalli sopra un lago a specchio. Gli arredi vanno a
  // coppie, uno e il suo riflesso negli angoli opposti della casella; la luce viene anche dal basso,
  // dal lago. La vita: fiocchi di neve lenti e scintille che si accendono e si spengono.
  specchi: {
    nome: 'Specchi',
    cielo: [[0, '#24304f'], [0.5, '#6f8fb8'], [1, '#dce8f2']],
    nebbia: '#8aa2c0', nuvole: ['#eef4fa', '#8aa2c0'],
    luce: { cielo: '#e2ecff', terra: '#2a3450', amb: 1.0, sole: '#eef2ff', forza: 2.4, riflesso: '#9fd8ff', forzaRiflesso: 1.3, daRiflesso: [2, -9, 3] },
    cima: { colori: ['#9aa0c2', '#a4aaca', '#9298ba'], raggio: 0.05, bitorzoli: 0.03 },
    pancia: ['#6a7fa8', '#5a6e98'], roccia: '#8a9cc0', radice: '#4a5c88',

    arredo(k, x, y, rnd) {
      // brina: chiazze bianche piatte
      if (rnd() < 0.3) {
        const c = k.mesh(k.varia('brina', () => new THREE.CylinderGeometry(0.16, 0.18, 0.012, 12)), '#c4cae2', x + (rnd() - 0.5) * 0.4, 0.004, y + (rnd() - 0.5) * 0.4);
        c.scale.set(0.8 + rnd() * 0.6, 1, 0.6 + rnd() * 0.5); c.rotation.y = rnd() * 3; c.castShadow = false; k.add(c);
      }
      if (rnd() > 0.55) return;
      // una cosa e il suo riflesso: negli angoli opposti della casella, specchiati
      const i = Math.floor(rnd() * 4), r = rnd(), col = ['#bfe6ff', '#e8c8ff', '#c8fff0'][Math.floor(rnd() * 3)];
      const [dx, dz] = angolo(rnd, i);
      for (const s of [1, -1]) {
        const px = x + dx * s, pz = y + dz * s;
        if (r < 0.55) { // grappolo di cristalli
          for (let j = 0; j < 3; j++) {
            const o = k.mesh(k.varia('cristallo', () => new THREE.OctahedronGeometry(0.07, 0)), k.vetro(col), px + (j - 1) * 0.05 * s, 0.07, pz + ((j % 2) - 0.5) * 0.06 * s);
            o.scale.set(0.7, 1.5 + j * 0.5, 0.7); o.rotation.set(s * (j - 1) * 0.35, j, s * (j - 1) * 0.25); k.add(o);
          }
        } else if (r < 0.8) { // pozza ghiacciata che riflette il cielo
          const p = k.mesh(k.varia('pozza', () => k.bitorzola(new THREE.CylinderGeometry(0.12, 0.12, 0.012, 14), 0.03, 5)), k.lucente('#7fa6d4', 0.3), px, 0.006, pz);
          p.scale.z = 0.7; p.castShadow = false; k.add(p);
        } else { // sasso levigato
          const t = k.mesh(k.varia('ciottolo', () => k.bitorzola(k.palla(0.07, 8), 0.015, 6)), '#9aa6c0', px, 0.02, pz); t.scale.y = 0.5; k.add(t);
        }
      }
    },
    // sotto i bordi: ghiaccioli che pendono (palle allungate: niente coni)
    bordo(k, x, y, verso, rnd) {
      if (rnd() > 0.55) return;
      const [vx, vz] = verso;
      for (let j = 0; j < 2 + Math.floor(rnd() * 2); j++) {
        const t = (rnd() - 0.5) * 0.8, l = 0.15 + rnd() * 0.25;
        const g = k.mesh(k.varia('ghiacciolo', () => k.palla(1, 7)), k.vetro('#d8f0ff'), x + vx * 0.46 + vz * t, -0.25 - l, y + vz * 0.46 + vx * t);
        g.scale.set(0.045, l, 0.045); g.castShadow = false; k.add(g);
      }
    },
    // il cespuglio di brina: un ciuffo di cristalli lilla, fitto
    cespuglio(k, x, y, rnd) {
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + rnd(), d = i ? 0.14 + rnd() * 0.08 : 0;
        const o = k.mesh(k.varia('cristallo-cespo', () => new THREE.OctahedronGeometry(0.12, 0)), k.vetro('#d8c4f4'), x + Math.cos(a) * d, 0.16, y + Math.sin(a) * d);
        o.scale.set(0.8, 1.8 - d * 2, 0.8); o.rotation.set(Math.cos(a) * d * 2.5, a, Math.sin(a) * d * 2.5); k.add(o);
      }
    },
    // l'albero è una guglia di cristallo con il cuore acceso
    albero(k, x, y) {
      const g = k.mesh(k.varia('guglia', () => new THREE.OctahedronGeometry(0.28, 0)), k.vetro('#bfe2ff'), x, 0.75, y); g.scale.set(0.9, 2.6, 0.9); k.add(g);
      for (const [a, b, h] of [[0.2, 0.1, 1.3], [-0.18, 0.14, 1.0], [0.05, -0.2, 0.8]]) {
        const s = k.mesh(k.varia('guglia', () => new THREE.OctahedronGeometry(0.28, 0)), k.vetro('#d8ccff'), x + a, 0.25 * h, y + b); s.scale.set(0.45, h, 0.45); s.rotation.set(b, 0, -a); k.add(s);
      }
      const c = k.mesh(k.varia('cuore', () => k.palla(0.07, 8)), k.lucente('#9ad8ff', 1.8), x, 0.7, y); c.castShadow = false; k.add(c);
    },
    // un blocco di ghiaccio
    scoglio(k, x, y) {
      const b = k.mesh(k.varia('blocco-ghiaccio', () => new RoundedBoxGeometry(0.55, 0.45, 0.5, 2, 0.06)), k.vetro('#d0ecff'), x, 0.22, y); b.rotation.y = 0.4; k.add(b);
    },
    // la colonna di cristallo esagonale su una base di pietra
    pilastro(k, x, y) {
      k.add(k.mesh(k.varia('base-colonna', () => k.bitorzola(new THREE.CylinderGeometry(0.32, 0.36, 0.2, 6, 1), 0.02, 4)), '#9aa8c4', x, 0.1, y));
      k.add(k.mesh(k.varia('prisma', () => new THREE.CylinderGeometry(0.22, 0.24, 1.2, 6, 1)), k.vetro('#c6e4ff'), x, 0.8, y));
      const p = k.mesh(k.varia('punta-prisma', () => new THREE.OctahedronGeometry(0.22, 0)), k.vetro('#c6e4ff'), x, 1.45, y); p.scale.y = 1.2; k.add(p);
    },

    // la porta dei maghi sul lago: due obelischi identici specchiati su una vasca; e il prisma sospeso
    scenografia(k, [[hx, hz], [ax, az]], sorgenti) {
      const po = isolotto(k, 1.8, '#9aa0c2', '#5a6e98'); po.position.set(hx, -1.2, hz); k.add(po);
      const m = (geo, col, x, y, z) => { const o = k.mesh(geo, col, x, y, z); po.add(o); return o; };
      const v = m(new THREE.CylinderGeometry(1.15, 1.15, 0.04, 28), k.lucente('#bfe0ff', 0.9), 0, 0.03, 0); v.castShadow = false;
      m(new THREE.TorusGeometry(1.18, 0.07, 6, 28), '#aeb8d0', 0, 0.04, 0).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) {
        m(k.bitorzola(new RoundedBoxGeometry(0.34, 1.8, 0.34, 2, 0.05), 0.02, 4), '#e6eaf2', s * 1.45, 0.9, 0);
        const pu = m(new THREE.OctahedronGeometry(0.2, 0), '#e6eaf2', s * 1.45, 1.95, 0); pu.scale.y = 1.3;
        m(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 14), k.lucente('#7ad0ff', 1.8), s * 1.45, 1.2, 0.18).rotation.x = Math.PI / 2;
      }
      // l'architrave rotto: metà al suo posto, metà caduta nella vasca (il riflesso non torna più)
      m(k.bitorzola(new RoundedBoxGeometry(1.5, 0.22, 0.32, 2, 0.05), 0.02, 4), '#e6eaf2', -0.75, 1.9, 0);
      const ca = m(k.bitorzola(new RoundedBoxGeometry(1.3, 0.22, 0.32, 2, 0.05), 0.02, 4, 1), '#dfe3ee', 0.65, 0.12, 0.45); ca.rotation.set(0.1, 0.4, 0.12);
      sorgenti.push({ prisma: [ax, 0.6, az] });
    },

    // lontano: scogli di ghiaccio con guglie
    sfondo(k, x, z, y, rnd) {
      const r = 0.6 + rnd() * 0.7, g = isolotto(k, Math.round(r * 2) / 2, '#b4bcd6', '#7a8cb4'); g.position.set(x, y, z); g.scale.setScalar(0.8); k.add(g);
      for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) {
        const o = k.mesh(k.varia('guglia', () => new THREE.OctahedronGeometry(0.28, 0)), k.vetro('#c8e0f8'), (rnd() - 0.5) * r, 0.4, (rnd() - 0.5) * r);
        o.scale.set(0.8, 2 + rnd() * 1.5, 0.8); g.add(o);
      }
    },
    // in fondo a tutto, il lago a specchio: chiaro, con i riflessi delle nuvole tirati in lungo
    fondo(k, liv) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256;
      const x = cv.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#9cb8d8'); gr.addColorStop(0.5, '#c4d8ec'); gr.addColorStop(1, '#9cb8d8');
      x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 40; i++) {
        const px = Math.random() * 256, py = Math.random() * 256, w = 20 + Math.random() * 60, h = 2 + Math.random() * 5;
        x.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.3})`; x.beginPath(); x.ellipse(px, py, w, h, 0, 0, Math.PI * 2); x.fill();
      }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5);
      const mt = new THREE.MeshBasicMaterial({ map: t }); k.materiali.push(mt);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mt); p.rotation.x = -Math.PI / 2; p.position.set(liv.W / 2, -16, liv.H / 2);
      p.userData.mobile = true;
      return p;
    },

    vita(k, scene, liv, sorgenti) {
      const W = liv.W, H = liv.H, rnd = Math.random;
      const neveMat = new THREE.MeshBasicMaterial({ color: '#ffffff' }), geoN = k.palla(0.025, 5);
      const lampoMat = new THREE.MeshBasicMaterial({ color: '#d8f4ff', transparent: true, depthWrite: false }), geoL = new THREE.OctahedronGeometry(0.05, 0);
      k.materiali.push(neveMat, lampoMat);
      const nuova = (o, ovunque) => { o.position.set(-3 + rnd() * (W + 6), ovunque ? -2 + rnd() * 6 : 4, -3 + rnd() * (H + 6)); o.userData.v = 0.25 + rnd() * 0.3; o.userData.f = rnd() * 6; };
      const neve = sciame(scene, 70, () => { const o = new THREE.Mesh(geoN, neveMat); nuova(o, true); return o; });
      const lampi = sciame(scene, 24, () => { const o = new THREE.Mesh(geoL, lampoMat); o.position.set(rnd() * W, 0.2 + rnd() * 0.8, rnd() * H); o.userData.f = rnd() * 6; return o; });
      const girano = [];
      for (const s of sorgenti) if (s.prisma) {
        const p = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), k.vetro('#d0e8ff')); p.scale.y = 1.6; p.position.set(...s.prisma); scene.add(p);
        const c = new THREE.Mesh(k.palla(0.18, 10), k.lucente('#9ad8ff', 2)); p.add(c);
        girano.push(p);
      }
      return (dt, t) => {
        for (const o of neve) {
          const u = o.userData; o.position.y -= u.v * dt; o.position.x += Math.sin(t * 0.8 + u.f) * dt * 0.15;
          if (o.position.y < -3) nuova(o, false);
        }
        for (const o of lampi) { const a = Math.max(0, Math.sin(t * 1.7 + o.userData.f * 3)); o.scale.setScalar(0.2 + a * 1.2); }
        lampoMat.opacity = 0.9;
        for (const p of girano) { p.rotation.y += dt * 0.4; p.position.y = 0.6 + Math.sin(t * 0.9) * 0.15; }
      };
    },
  },

  // Zona dei passi obliqui (6/12/2026, al posto del mondo del Fuoco): la Scacchiera dei maghi. Isole a
  // pavimento di marmo a scacchi chiari e scuri, così le diagonali si leggono già nel pavimento (le
  // strisce dello stesso colore); i pezzi degli scacchi dei maghi, giganti e rovesciati; cipressi
  // potati e bossi. La vita: rondini che volano sempre di sbieco.
  scacchiera: {
    nome: 'Scacchiera',
    cielo: [[0, '#1f3a4a'], [0.5, '#6aa6a2'], [1, '#eef0dc']],
    nebbia: '#94bab4', nuvole: ['#f6f8f0', '#9ab8b2'],
    luce: { cielo: '#f2fff8', terra: '#3a4a4c', amb: 1.05, sole: '#fff6e4', forza: 2.5, riflesso: '#a8e0d4', forzaRiflesso: 0.8, daRiflesso: [-6, 5, 8] },
    // `scacchi`: il colore della cima va a scacchi ((x + y) pari o dispari), con due varianti ciascuno
    cima: { scacchi: [['#e4dccb', '#ddd4c2'], ['#4e4a5c', '#555064']], colori: ['#e4dccb'], raggio: 0.04, bitorzoli: 0.018 },
    pancia: ['#8a8496', '#7c7688'], roccia: '#9a94a4', radice: '#5c5668',

    arredo(k, x, y, rnd) {
      if (rnd() > 0.4) return;
      const [dx, dz] = angolo(rnd, Math.floor(rnd() * 4)), px = x + dx, pz = y + dz, r = rnd();
      if (r < 0.45) { // una scheggia di marmo, piatta
        const s = k.mesh(k.varia('scheggia-marmo', () => k.bitorzola(new THREE.CylinderGeometry(0.08, 0.09, 0.03, 5), 0.015, 6)), (x + y) & 1 ? '#e4dccb' : '#4e4a5c', px, 0.012, pz);
        s.rotation.y = rnd() * 3; s.castShadow = false; k.add(s);
      } else if (r < 0.8) { // muschio nelle fughe fra le lastre
        const m = k.mesh(k.varia('muschio-fuga', () => k.bitorzola(k.palla(0.06, 7), 0.02, 6)), '#6a9a6a', px, 0.012, pz); m.scale.set(1.4, 0.35, 0.8); m.rotation.y = rnd() < 0.5 ? 0 : Math.PI / 2; m.castShadow = false; k.add(m);
      } else { // una pedina caduta, piccola come un bottone
        const p = k.mesh(k.varia('pedina', () => k.bitorzola(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 14), 0.008, 8)), rnd() < 0.5 ? '#f0e8d8' : '#3c3848', px, 0.015, pz); k.add(p);
      }
    },
    // sotto i bordi: gradini di marmo che scendono nel vuoto, a scalare (la riva a dente di sega)
    bordo(k, x, y, verso, rnd) {
      if (rnd() > 0.5) return;
      const [vx, vz] = verso, t = (rnd() - 0.5) * 0.5;
      for (let j = 0; j < 2; j++) {
        const g = k.mesh(k.varia('gradino', () => k.bitorzola(new RoundedBoxGeometry(0.3, 0.1, 0.3, 2, 0.03), 0.012, 5)), j ? '#4e4a5c' : '#ddd4c2',
          x + vx * (0.42 - j * 0.08) + vz * (t + j * 0.1), -0.42 - j * 0.16, y + vz * (0.42 - j * 0.08) + vx * (t + j * 0.1));
        g.castShadow = false; k.add(g);
      }
    },
    // il bosso potato a palla su un vaso quadrato
    cespuglio(k, x, y) {
      k.add(k.mesh(k.varia('vaso-quadro', () => k.bitorzola(new RoundedBoxGeometry(0.36, 0.2, 0.36, 2, 0.04), 0.012, 5)), '#cfc5b2', x, 0.1, y));
      k.add(k.mesh(k.varia('bosso', () => k.bitorzola(k.palla(0.27, 14), 0.035, 7)), '#3e7a52', x, 0.42, y));
    },
    // l'albero: un cipresso potato a tre palle una sopra l'altra
    albero(k, x, y) {
      k.add(k.mesh(k.varia('fusto-cipresso', () => new THREE.CylinderGeometry(0.05, 0.07, 1.4, 8)), '#6a4a34', x, 0.7, y));
      [[0.32, 0.45], [0.25, 0.95], [0.17, 1.35]].forEach(([r, h], i) => k.add(k.mesh(k.varia('palla-cipresso' + i, () => k.bitorzola(k.palla(r, 12), 0.03, 6, i)), '#2f6a48', x, h, y)));
    },
    // lo scoglio: un pedone di marmo caduto su un fianco
    scoglio(k, x, y) {
      const p = new THREE.Group(); p.position.set(x, 0.2, y); p.rotation.set(0, 0.6, Math.PI / 2); k.add(p);
      p.add(k.mesh(k.varia('pedone', () => k.bitorzola(pezzo([[0.24, 0], [0.24, 0.07], [0.16, 0.12], [0.09, 0.3], [0.13, 0.36], [0.07, 0.4], [0.16, 0.5], [0.16, 0.6], [0.06, 0.72], [0, 0.73]]), 0.012, 5)), '#e8e0d0', 0, -0.36, 0));
    },
    // il pilastro: una torre degli scacchi, scura, con i merli
    pilastro(k, x, y) {
      k.add(k.mesh(k.varia('torre-scacchi', () => k.bitorzola(pezzo([[0.36, 0], [0.36, 0.12], [0.28, 0.2], [0.22, 0.3], [0.2, 1.05], [0.3, 1.15], [0.3, 1.32], [0, 1.32]]), 0.014, 4)), '#4a4658', x, 0, y));
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        k.add(k.mesh(k.varia('merlo', () => new RoundedBoxGeometry(0.16, 0.16, 0.12, 2, 0.03)), '#4a4658', x + Math.cos(a) * 0.22, 1.4, y + Math.sin(a) * 0.22));
      }
    },

    // i pezzi dei maghi: un re gigante caduto di traverso su un isolotto a scacchi, il cavallo in piedi
    // accanto; nel secondo posto un alfiere sospeso che gira piano (la vita)
    scenografia(k, [[hx, hz], [ax, az]], sorgenti) {
      const po = isolotto(k, 1.9, '#ddd4c2', '#7c7688'); po.position.set(hx, -1.2, hz); k.add(po);
      const m = (geo, col, x, y, z) => { const o = k.mesh(geo, col, x, y, z); po.add(o); return o; };
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if ((i + j) & 1) { const q = m(new RoundedBoxGeometry(0.62, 0.04, 0.62, 1, 0.02), '#4e4a5c', i * 0.62, 0.02, j * 0.62); q.castShadow = false; }
      const re = new THREE.Group(); re.position.set(0.1, 0.42, 0.2); re.rotation.set(0.15, 0.5, Math.PI / 2 - 0.12); po.add(re);
      re.add(k.mesh(k.bitorzola(pezzo([[0.55, 0], [0.55, 0.15], [0.4, 0.28], [0.26, 0.5], [0.2, 1.6], [0.38, 1.75], [0.24, 1.9], [0.34, 2.2], [0, 2.3]]), 0.02, 4), '#e8e0d0', 0, -1.1, 0));
      const cr = k.mesh(new RoundedBoxGeometry(0.1, 0.42, 0.1, 2, 0.03), '#e8e0d0', 0, 1.36, 0); re.add(cr);
      re.add(k.mesh(new RoundedBoxGeometry(0.3, 0.1, 0.1, 2, 0.03), '#e8e0d0', 0, 1.42, 0));
      // il cavallo: una base e una testa a blocchi (niente coni)
      const ca = new THREE.Group(); ca.position.set(-1.05, 0, -0.55); ca.rotation.y = 0.8; po.add(ca);
      ca.add(k.mesh(k.bitorzola(pezzo([[0.42, 0], [0.42, 0.14], [0.3, 0.24], [0.26, 0.5], [0, 0.5]]), 0.02, 4), '#4a4658', 0, 0, 0));
      const collo = k.mesh(k.bitorzola(new RoundedBoxGeometry(0.34, 0.8, 0.4, 3, 0.1), 0.03, 4), '#4a4658', 0, 0.85, -0.05); collo.rotation.x = -0.25; ca.add(collo);
      const muso = k.mesh(k.bitorzola(new RoundedBoxGeometry(0.3, 0.3, 0.58, 3, 0.1), 0.03, 4), '#4a4658', 0, 1.15, 0.2); muso.rotation.x = 0.35; ca.add(muso);
      ca.add(k.mesh(k.palla(0.05, 8), k.lucente('#7ae0c8', 1.6), 0.16, 1.2, 0.18));
      sorgenti.push({ alfiere: [ax, 0.8, az] });
    },

    // lontano: isolotti a scacchi
    sfondo(k, x, z, y, rnd) {
      const r = Math.round((0.6 + rnd() * 0.7) * 2) / 2, g = isolotto(k, r, '#ddd4c2', '#7c7688'); g.position.set(x, y, z); g.scale.setScalar(0.8); k.add(g);
      const q = k.mesh(k.varia('scacchi-sfondo', () => new RoundedBoxGeometry(0.5, 0.03, 0.5, 1, 0.01)), '#4e4a5c', 0, 0.02, 0); q.rotation.y = rnd() * 3; g.add(q);
      if (rnd() < 0.5) { const t = k.mesh(k.varia('pedone', () => k.bitorzola(pezzo([[0.24, 0], [0.24, 0.07], [0.16, 0.12], [0.09, 0.3], [0.13, 0.36], [0.07, 0.4], [0.16, 0.5], [0.16, 0.6], [0.06, 0.72], [0, 0.73]]), 0.012, 5)), '#e8e0d0', (rnd() - 0.5) * r, 0, (rnd() - 0.5) * r); g.add(t); }
    },

    vita(k, scene, liv, sorgenti) {
      const W = liv.W, H = liv.H, rnd = Math.random;
      const corpoMat = k.A('#2a2e44'), pettoMat = k.A('#f0ece0');
      const geoC = k.palla(0.06, 8), geoA = new RoundedBoxGeometry(0.2, 0.012, 0.07, 1, 0.005);
      // le rondini: volano sempre in diagonale, a coppie di versi (↗ ↙ o ↖ ↘), e rientrano dall'altra parte
      const VERSI = [[1, 1], [-1, -1], [1, -1], [-1, 1]];
      const nuova = (o, ovunque) => {
        const [vx, vz] = VERSI[Math.floor(rnd() * 4)], u = o.userData;
        u.v = [vx, vz]; u.vel = 1.6 + rnd() * 1.2; u.f = rnd() * 6; u.h = 1.2 + rnd() * 2.5;
        const t = ovunque ? rnd() : 0, L = Math.max(W, H) + 10;
        o.position.set(W / 2 - vx * L / 2 + vx * t * L + (rnd() - 0.5) * W, u.h, H / 2 - vz * L / 2 + vz * t * L + (rnd() - 0.5) * H);
        o.rotation.y = Math.atan2(vx, vz);
      };
      const rondini = sciame(scene, 14, () => {
        const o = new THREE.Group();
        const c = new THREE.Mesh(geoC, corpoMat); c.scale.set(0.7, 0.6, 1.6); o.add(c);
        const p = new THREE.Mesh(geoC, pettoMat); p.scale.set(0.5, 0.4, 1.1); p.position.y = -0.02; o.add(p);
        for (const s of [-1, 1]) { const a = new THREE.Mesh(geoA, corpoMat); a.position.x = s * 0.12; a.userData.s = s; o.add(a); }
        nuova(o, true); return o;
      });
      const girano = [];
      for (const s of sorgenti) if (s.alfiere) {
        const a = new THREE.Mesh(k.bitorzola(pezzo([[0.4, 0], [0.4, 0.12], [0.26, 0.24], [0.16, 0.5], [0.13, 1.1], [0.3, 1.2], [0.2, 1.28], [0.3, 1.5], [0.2, 1.75], [0, 1.85]]), 0.02, 4), k.A('#e8e0d0'));
        a.position.set(...s.alfiere); a.rotation.z = 0.5; scene.add(a);
        const c = new THREE.Mesh(k.palla(0.09, 8), k.lucente('#7ae0c8', 2)); c.position.y = 1.5; a.add(c);
        girano.push(a);
      }
      return (dt, t) => {
        for (const o of rondini) {
          const u = o.userData;
          o.position.x += u.v[0] * u.vel * dt * 0.707; o.position.z += u.v[1] * u.vel * dt * 0.707;
          o.position.y = u.h + Math.sin(t * 1.3 + u.f) * 0.15;
          for (const w of o.children) if (w.userData.s) w.rotation.z = w.userData.s * Math.sin(t * 14 + u.f) * 0.6;
          if (o.position.x < -12 || o.position.x > W + 12 || o.position.z < -12 || o.position.z > H + 12) nuova(o, false);
        }
        for (const a of girano) { a.rotation.y += dt * 0.35; a.position.y = 0.8 + Math.sin(t * 0.8) * 0.15; }
      };
    },
  },

  // Zona del fuoco: roccia vulcanica, la fucina dei maghi, cenere che cade e braci che salgono.
  fuoco: {
    nome: 'Fuoco',
    cielo: [[0, '#2e1a2a'], [0.55, '#7a3a32'], [1, '#e8904a']],
    nebbia: '#6a3a34', nuvole: ['#cdbfb8', '#5a3c40'],
    // il riflesso viene dal basso: è il bagliore della lava che illumina la pancia delle isole
    luce: { cielo: '#ffc0a0', terra: '#40201a', amb: 0.95, sole: '#ffc890', forza: 2.1, riflesso: '#ff6a30', forzaRiflesso: 1.6, daRiflesso: [4, -8, 4] },
    cima: { colori: ['#3d3437', '#463c3f', '#383132'], raggio: 0.05, bitorzoli: 0.08 },
    pancia: ['#2a2426', '#332b2c'], roccia: '#3c3436', radice: '#2a2426',

    arredo(k, x, y, rnd) {
      // chiazze di cenere chiara: rompono il nero uniforme della roccia
      if (rnd() < 0.35) {
        const c = k.mesh(k.varia('cenere' + Math.floor(rnd() * 3), () => k.bitorzola(new THREE.CylinderGeometry(0.2, 0.22, 0.02, 10), 0.04, 6, rnd() * 9)), '#7a6e6c', x + (rnd() - 0.5) * 0.4, 0.004, y + (rnd() - 0.5) * 0.4);
        c.scale.set(0.8 + rnd() * 0.8, 1, 0.6 + rnd() * 0.6); c.rotation.y = rnd() * 3; c.castShadow = false; k.add(c);
      }
      // una crepa che brilla, a zig-zag, piatta: ci si può camminare sopra
      if (rnd() < 0.4) {
        const a = rnd() * Math.PI, l = 0.25 + rnd() * 0.15, ox = (rnd() - 0.5) * 0.3, oz = (rnd() - 0.5) * 0.3;
        for (const s of [-1, 1]) {
          const c = k.mesh(k.varia('crepa', () => new THREE.BoxGeometry(1, 0.02, 0.035)), k.lucente('#ff6420', 1.4), x + ox + Math.cos(a) * l * 0.45 * s, 0.003, y + oz - Math.sin(a) * l * 0.45 * s);
          c.scale.x = l; c.rotation.y = a + s * 0.5; c.castShadow = false; k.add(c);
        }
      }
      if (rnd() > 0.55) return;
      const [dx, dz] = angolo(rnd, Math.floor(rnd() * 4)), r = rnd(), px = x + dx, pz = y + dz;
      if (r < 0.45) { // schegge di ossidiana
        for (let j = 0; j < 2 + Math.floor(rnd() * 2); j++) {
          const o = k.mesh(k.varia('ossidiana', () => new THREE.OctahedronGeometry(0.08, 0)), k.vetro('#1e1a26'), px + (rnd() - 0.5) * 0.12, 0.06, pz + (rnd() - 0.5) * 0.12);
          o.scale.set(0.7, 1.4 + rnd() * 0.8, 0.7); o.rotation.set((rnd() - 0.5) * 0.6, rnd() * 3, (rnd() - 0.5) * 0.6); k.add(o);
        }
      } else if (r < 0.8) { // brace in una conca di roccia
        const s = k.mesh(k.varia('conca', () => k.bitorzola(k.palla(0.09, 8), 0.03, 8)), '#2a2426', px, 0.0, pz); s.scale.y = 0.45; k.add(s);
        k.add(k.mesh(k.varia('brace', () => k.palla(0.045, 8)), k.lucente('#ff8a2a', 1.8), px, 0.03, pz));
      } else { // sassi neri
        for (let j = 0; j < 2; j++) { const s = k.mesh(k.varia('sasso', () => k.bitorzola(k.palla(0.08, 8), 0.03, 8)), '#24201f', px + j * 0.1, 0.01, pz); s.scale.y = 0.6; k.add(s); }
      }
    },
    // sotto i bordi: gocce di lava che pendono
    bordo(k, x, y, verso, rnd) {
      if (rnd() > 0.4) return;
      const [vx, vz] = verso, t = (rnd() - 0.5) * 0.6;
      const g = k.mesh(k.varia('goccia-lava', () => k.palla(1, 8)), k.lucente('#ff6a20', 1.6), x + vx * 0.42 + vz * t, -0.55 - rnd() * 0.2, y + vz * 0.42 + vx * t);
      g.scale.set(0.07, 0.2 + rnd() * 0.1, 0.07); g.castShadow = false; k.add(g);
    },
    // il cespuglio secco: rami spogli (si brucia col talismano, deve sembrare che possa bruciare)
    cespuglio(k, x, y, rnd) {
      for (let i = 0; i < 6; i++) {
        const g = new THREE.Group(); g.position.set(x + (rnd() - 0.5) * 0.15, 0, y + (rnd() - 0.5) * 0.15); g.rotation.y = i * 1.05 + rnd();
        const r = k.mesh(k.varia('rametto', () => new THREE.CylinderGeometry(0.018, 0.03, 0.48, 5).translate(0, 0.24, 0)), '#9a7a5e', 0, 0, 0);
        r.rotation.z = 0.45 + rnd() * 0.35; g.add(r); k.add(g);
      }
      for (let i = 0; i < 2; i++) k.add(k.mesh(k.varia('cespo-secco', () => k.bitorzola(k.palla(0.13, 8), 0.05, 6)), '#a08a4a', x + (i - 0.5) * 0.22, 0.14, y + (rnd() - 0.5) * 0.2));
    },
    // l'albero bruciato, con le braci in punta ai rami
    albero(k, x, y) {
      k.add(k.mesh(k.varia('tronco-bruciato', () => k.bitorzola(new THREE.CylinderGeometry(0.07, 0.15, 0.95, 8, 4), 0.04, 6)), '#6a5650', x, 0.47, y));
      for (let i = 0; i < 4; i++) {
        const g = new THREE.Group(); g.position.set(x, 0.55 + (i % 2) * 0.2, y); g.rotation.y = i * 1.7 + 0.4;
        const s = new THREE.Group(); s.rotation.z = -0.8 - (i % 2) * 0.25; g.add(s);
        s.add(k.mesh(k.varia('ramo', () => new THREE.CylinderGeometry(0.022, 0.045, 0.5, 6).translate(0, 0.25, 0)), '#6a5650'));
        const b = k.mesh(k.varia('brace', () => k.palla(0.045, 8)), k.lucente('#ff8a2a', 1.8), 0, 0.5, 0); s.add(b);
        k.add(g);
      }
    },
    scoglio(k, x, y) {
      const c = k.mesh(k.varia('crepa', () => new THREE.BoxGeometry(1, 0.02, 0.035)), k.lucente('#ff6420', 1.4), x, 0.005, y); c.scale.x = 0.5; c.rotation.y = 0.6; c.castShadow = false; k.add(c);
      for (let j = 0; j < 3; j++) { const o = k.mesh(k.varia('ossidiana', () => new THREE.OctahedronGeometry(0.08, 0)), k.vetro('#1e1a26'), x + (j - 1) * 0.2, 0.09, y + (j % 2) * 0.12 - 0.06); o.scale.set(0.8, 2, 0.8); o.rotation.y = j; k.add(o); }
    },
    // colonne di basalto a sei facce, una alta e due basse
    pilastro(k, x, y) {
      k.add(k.mesh(k.varia('basalto', () => k.bitorzola(new THREE.CylinderGeometry(0.24, 0.26, 1.3, 6, 3), 0.03, 4)), '#3d3538', x - 0.05, 0.65, y));
      k.add(k.mesh(k.varia('basalto-basso', () => k.bitorzola(new THREE.CylinderGeometry(0.16, 0.18, 0.7, 6, 2), 0.03, 4, 1)), '#4a4044', x + 0.22, 0.35, y + 0.12));
      k.add(k.mesh(k.varia('basalto-tozzo', () => k.bitorzola(new THREE.CylinderGeometry(0.14, 0.15, 0.45, 6, 2), 0.03, 4, 2)), '#352e31', x + 0.05, 0.22, y + 0.26));
    },

    // la fucina dei maghi, e rocce di lava sospese
    scenografia(k, [[hx, hz], [ax, az]], sorgenti) {
      const fu = isolotto(k, 1.5, '#3d3437', '#2a2426'); fu.position.set(hx, -0.25, hz); k.add(fu);
      const m = (geo, col, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = k.mesh(geo, col, x, y, z); o.rotation.set(rx, ry, rz); fu.add(o); return o; };
      // il forno a cupola, con la bocca accesa
      const forno = m(k.bitorzola(k.palla(0.6, 16), 0.08, 4), '#6a3a2e', 0.35, 0.15, -0.45); forno.scale.y = 0.85;
      m(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 18), k.lucente('#ffa040', 2.2), 0.35, 0.28, 0.12, Math.PI / 2 - 0.15);
      m(k.bitorzola(new THREE.CylinderGeometry(0.15, 0.2, 1.3, 10, 4), 0.04, 4), '#5a3228', 0.65, 0.9, -0.75);
      // l'incudine
      m(k.bitorzola(new RoundedBoxGeometry(0.26, 0.3, 0.26, 2, 0.04), 0.02, 5), '#3a3a42', -0.55, 0.15, 0.25);
      m(k.bitorzola(new RoundedBoxGeometry(0.62, 0.15, 0.28, 2, 0.04), 0.02, 5, 1), '#4c4c56', -0.55, 0.37, 0.25);
      const corno = m(k.palla(1, 10), '#4c4c56', -0.92, 0.38, 0.25); corno.scale.set(0.18, 0.06, 0.09);
      // il calderone di lava
      const cal = m(k.bitorzola(k.palla(0.26, 14), 0.04, 5), '#26262c', 0.6, 0.18, 0.55); cal.scale.y = 0.75;
      m(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16), k.lucente('#ff7a20', 2), 0.6, 0.36, 0.55);
      // gocce di lava sotto l'isolotto
      for (let i = 0; i < 6; i++) { const g = m(k.palla(1, 8), k.lucente('#ff6a20', 1.6), Math.cos(i * 1.1) * 1.1, -0.7 - (i % 3) * 0.2, Math.sin(i * 1.1) * 1.1); g.scale.set(0.09, 0.28, 0.09); g.castShadow = false; }
      sorgenti.push([hx + 0.65, 1.3, hz - 0.75]); // il fumo esce dal camino

      // rocce di lava sospese, con le crepe accese
      [[0, 0, 0, 0.55], [1.3, -0.5, 0.6, 0.35], [-1.0, -0.8, 0.9, 0.3]].forEach(([dx, dy, dz, r], i) => {
        const g = new THREE.Group(); g.position.set(ax + dx, dy - 0.2, az + dz); k.add(g);
        const s = k.mesh(k.bitorzola(new THREE.IcosahedronGeometry(r, 1), r * 0.25, 3, i), '#2e2729'); s.scale.y = 0.8; g.add(s);
        const c = k.mesh(new THREE.BoxGeometry(r * 1.6, 0.03, 0.05), k.lucente('#ff6420', 1.6), 0, r * 0.62, 0); c.rotation.y = i; g.add(c);
        for (let j = 0; j < 2; j++) { const o = k.mesh(new THREE.OctahedronGeometry(r * 0.25, 0), k.vetro('#1e1a26'), (j - 0.5) * r * 0.6, r * 0.75, (j - 0.5) * r * 0.3); o.scale.y = 1.8; o.rotation.y = j + i; g.add(o); }
      });
    },

    // in basso, lontano: rocce di lava sospese e, in fondo a tutto, il mare di lava
    sfondo(k, x, z, y, rnd) {
      const r = 0.5 + rnd() * 0.7, g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rnd() * 6; g.scale.setScalar(0.8); k.add(g);
      const v = Math.floor(rnd() * 4);
      const s = k.mesh(k.varia('masso' + v, () => k.bitorzola(new THREE.IcosahedronGeometry(1, 1), 0.3, 3, v)), '#5a4446'); s.scale.set(r, r * 0.8, r); g.add(s);
      const c = k.mesh(k.varia('crepa', () => new THREE.BoxGeometry(1, 0.02, 0.035)), k.lucente('#ff6420', 1.4), 0, r * 0.62, 0); c.scale.set(r * 1.4, 1, 1.6); g.add(c);
      if (rnd() < 0.5) g.add(k.mesh(k.varia('basalto', () => k.bitorzola(new THREE.CylinderGeometry(0.24, 0.26, 1.3, 6, 3), 0.03, 4)), '#3d3538', r * 0.2, r * 0.5 + 0.4, 0));
      if (rnd() < 0.6) { const d = k.mesh(k.varia('goccia-lava', () => k.palla(1, 8)), k.lucente('#ff6a20', 1.6), 0, -r * 0.85, 0); d.scale.set(0.12, 0.35, 0.12); d.castShadow = false; g.add(d); }
    },
    fondo(k, liv) {
      // una tela grande e lontana, con chiazze accese: la nebbia la scalda e la sfuma
      const cv = document.createElement('canvas'); cv.width = cv.height = 256;
      const x = cv.getContext('2d'); x.fillStyle = '#7a2a14'; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 70; i++) {
        const px = Math.random() * 256, py = Math.random() * 256, r = 8 + Math.random() * 30, gr = x.createRadialGradient(px, py, 0, px, py, r);
        gr.addColorStop(0, i % 3 ? '#ff8a2a' : '#ffd060'); gr.addColorStop(1, 'rgba(122,42,20,0)'); x.fillStyle = gr; x.fillRect(px - r, py - r, r * 2, r * 2);
      }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
      const m = new THREE.MeshBasicMaterial({ map: t }); k.materiali.push(m);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), m); p.rotation.x = -Math.PI / 2; p.position.set(liv.W / 2, -18, liv.H / 2);
      p.userData.mobile = true; // resta fuori dalla fusione: e' un pezzo solo, enorme
      return p;
    },

    // braci che salgono, cenere che scende, fumo dalla fucina
    vita(k, scene, liv, sorgenti) {
      const W = liv.W, H = liv.H, rnd = Math.random;
      const geoB = k.palla(0.022, 5), braceMat = new THREE.MeshBasicMaterial({ color: '#ffb050' });
      const cenereMat = new THREE.MeshBasicMaterial({ color: '#9a9094' }), geoC = new THREE.PlaneGeometry(0.04, 0.04);
      const fumoMat = new THREE.MeshBasicMaterial({ color: '#4a4044', transparent: true, opacity: 0.5, depthWrite: false });
      const geoF = k.palla(0.18, 8);
      k.materiali.push(braceMat, cenereMat, fumoMat);
      const nuova = (o, alto) => { o.position.set(-2 + rnd() * (W + 4), alto ? -3 + rnd() * 6 : -3, -2 + rnd() * (H + 4)); o.userData.v = 0.35 + rnd() * 0.5; o.userData.f = rnd() * 6; };
      const braci = sciame(scene, 45, () => { const o = new THREE.Mesh(geoB, braceMat); nuova(o, true); return o; });
      const cenere = sciame(scene, 40, () => { const o = new THREE.Mesh(geoC, cenereMat); nuova(o, true); o.position.y += 2; o.rotation.set(rnd() * 3, rnd() * 3, 0); return o; });
      const fumi = sorgenti.flatMap((s) => sciame(scene, 7, (i) => { const o = new THREE.Mesh(geoF, fumoMat.clone()); k.materiali.push(o.material); o.userData = { s, fase: i / 7 }; return o; }));
      return (dt, t) => {
        for (const o of braci) {
          const u = o.userData; o.position.y += u.v * dt; o.position.x += Math.sin(t * 1.3 + u.f) * dt * 0.15;
          o.scale.setScalar(0.6 + 0.4 * Math.sin(t * 9 + u.f * 3));
          if (o.position.y > 3.5) nuova(o, false);
        }
        for (const o of cenere) {
          const u = o.userData; o.position.y -= u.v * 0.45 * dt; o.position.x += Math.sin(t * 0.9 + u.f) * dt * 0.25; o.rotation.x += dt * 1.5;
          if (o.position.y < -3) { nuova(o, false); o.position.y = 4; }
        }
        for (const o of fumi) {
          const u = o.userData, p = (t * 0.22 + u.fase) % 1;
          o.position.set(u.s[0] + Math.sin(p * 4 + u.fase * 9) * 0.15 + p * 0.6, u.s[1] + p * 2.4, u.s[2] - p * 0.3);
          o.scale.setScalar(0.5 + p * 2.2); o.material.opacity = 0.55 * (1 - p) * Math.min(1, p * 6);
        }
      };
    },
  },
  // Zona in due: il giardino dei maghi dove il coniglio libera il gatto dalla capsula del tempo.
  // Alba rosa, prato di muschio, ciliegi e lanterne di pietra. Tutto va a coppie e in due colori
  // (rosso e blu, come i gomitoli), perché qui si gioca in due. La vita: petali che scendono di sbieco
  // e coppie di lucciole che si inseguono.
  due: {
    nome: 'Giardino',
    cielo: [[0, '#4a5a8e'], [0.5, '#e6a2ba'], [1, '#fde4c4']],
    nebbia: '#e2bcc8', nuvole: ['#fff4f6', '#dcaec2'],
    luce: { cielo: '#fff0f0', terra: '#5a4a5a', amb: 1.1, sole: '#ffd8c8', forza: 2.4, riflesso: '#c8b0ff', forzaRiflesso: 0.9, daRiflesso: [8, 6, 10] },
    // 29/11, Luca: «troppo simile al primo mondo, più rosa, come se l'erba fosse ricoperta di fiori».
    // La cima è un prato rosato e ogni casella ha il suo tappeto di fiori (tre colori, poche varianti
    // fuse in una geometria sola: costa come un oggetto, non come trenta)
    cima: { colori: ['#d99ab2', '#e2a8bc', '#d290aa'], raggio: 0.14, bitorzoli: 0.05 },
    pancia: ['#a07890', '#946c86'], roccia: '#b89cb4', radice: '#7c5c74',

    arredo(k, x, y, rnd) {
      const v = (x * 5 + y * 3) % 6;
      for (const [nome, col, n] of [['fiori-rosa', '#f26a9c', 6], ['fiori-bianchi', '#fff4f6', 4], ['fiori-lilla', '#b884e4', 2]]) {
        for (const cuori of [false, true]) {
          const t = k.mesh(k.varia(nome + cuori + v, () => tappeto(n, v * 31 + n, cuori)), cuori ? '#f6c640' : col, x, 0, y);
          t.castShadow = false; k.add(t);
        }
      }
      if (rnd() > 0.7) return;
      const i = Math.floor(rnd() * 4), r = rnd();
      // sempre a coppie: un oggetto e il suo gemello nell'angolo opposto
      for (const q of [i, 3 - i]) {
        const [dx, dz] = angolo(rnd, q), px = x + dx, pz = y + dz;
        if (r < 0.45) { // pietra da guado, piatta e chiara
          const s = k.mesh(k.varia('guado', () => k.bitorzola(new THREE.CylinderGeometry(0.1, 0.11, 0.04, 10), 0.02, 6)), '#e4dcd2', px, 0.015, pz); s.rotation.y = rnd() * 3; k.add(s);
        } else if (r < 0.8) { // ciuffo di muschio a cuscino
          const m = k.mesh(k.varia('muschio', () => k.bitorzola(k.palla(0.08, 8), 0.03, 6)), '#5e9a6e', px, 0.02, pz); m.scale.y = 0.45; m.castShadow = false; k.add(m);
        } else { // gomitoli di lana: uno rosso e uno blu
          const col = q === i ? '#d8504a' : '#4a7ad0';
          k.add(k.mesh(k.varia('gomitolo', () => k.bitorzola(k.palla(0.07, 10), 0.012, 9)), col, px, 0.065, pz));
          const f = k.mesh(k.varia('filo-lana', () => new THREE.TorusGeometry(0.07, 0.008, 4, 12, Math.PI)), col, px, 0.065, pz); f.rotation.set(0.5, rnd() * 3, 0); k.add(f);
        }
      }
    },
    // sotto i bordi: grappoli di glicine che pendono
    bordo(k, x, y, verso, rnd) {
      if (rnd() > 0.45) return;
      const [vx, vz] = verso, t = (rnd() - 0.5) * 0.6, px = x + vx * 0.48 + vz * t, pz = y + vz * 0.48 + vx * t;
      for (let j = 0; j < 4; j++) {
        const g = k.mesh(k.varia('glicine', () => k.palla(1, 6)), j % 2 ? '#b89ae0' : '#c8aeea', px + (rnd() - 0.5) * 0.06, -0.38 - j * 0.09, pz + (rnd() - 0.5) * 0.06);
        g.scale.set(0.06 - j * 0.008, 0.06, 0.06 - j * 0.008); g.castShadow = false; k.add(g);
      }
    },
    // l'azalea: un cuscino verde fitto di fiori rosa
    cespuglio(k, x, y, rnd) {
      const c = k.mesh(k.varia('azalea', () => k.bitorzola(k.palla(0.3, 14), 0.06, 5)), '#4e8a5e', x, 0.2, y); c.scale.y = 0.75; k.add(c);
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + rnd(), h = 0.2 + rnd() * 0.17; k.add(k.mesh(k.varia('fiore-azalea', () => k.palla(0.045, 6)), i % 3 ? '#f08ab0' : '#fbd0e0', x + Math.cos(a) * 0.24, h, y + Math.sin(a) * 0.24)); }
    },
    // il ciliegio: tronco scuro e storto, chioma rosa a due palle
    albero(k, x, y) {
      const t = k.mesh(k.varia('tronco-ciliegio', () => k.bitorzola(new THREE.CylinderGeometry(0.07, 0.12, 0.7, 10, 3), 0.05, 6)), '#5a3a3a', x, 0.35, y); t.rotation.z = 0.15; k.add(t);
      for (const [a, b, r] of [[-0.12, 0, 0.36], [0.2, 0.1, 0.28]]) { const ch = k.mesh(k.varia('chioma-ciliegio' + r, () => k.bitorzola(k.palla(r, 16), 0.1, 3)), '#f4b4c8', x + a, 0.85 + b, y + b); ch.scale.y = 0.8; k.add(ch); }
    },
    scoglio(k, x, y) {
      for (let i = 0; i < 2; i++) { const c = k.mesh(k.varia('azalea', () => k.bitorzola(k.palla(0.3, 14), 0.06, 5)), '#4e8a5e', x + (i - 0.5) * 0.3, 0.18, y); c.scale.setScalar(0.7); k.add(c); }
    },
    // la lanterna di pietra: base, fusto, la casetta della luce e il tetto a punta
    pilastro(k, x, y) {
      k.add(k.mesh(k.varia('base-lanterna', () => k.bitorzola(new THREE.CylinderGeometry(0.3, 0.34, 0.16, 8, 1), 0.02, 4)), '#b8b0c0', x, 0.08, y));
      k.add(k.mesh(k.varia('fusto-lanterna', () => k.bitorzola(new THREE.CylinderGeometry(0.11, 0.13, 0.6, 8, 2), 0.02, 4)), '#c4bccc', x, 0.46, y));
      k.add(k.mesh(k.varia('casetta-lanterna', () => new RoundedBoxGeometry(0.36, 0.26, 0.36, 2, 0.04)), '#c8c0d0', x, 0.88, y));
      k.add(k.mesh(k.varia('luce-lanterna', () => new THREE.BoxGeometry(0.3, 0.16, 0.38)), k.lucente('#ffd080', 1.8), x, 0.88, y));
      k.add(k.mesh(k.varia('tetto-lanterna', () => k.bitorzola(new THREE.ConeGeometry(0.36, 0.26, 6, 1), 0.02, 4)), '#9e94aa', x, 1.14, y));
    },

    // la capsula del tempo da cui esce il gatto (aperta), e la porta gemella: due colonne, una rossa e
    // una blu, con l'architrave e due rune accese
    scenografia(k, [[hx, hz], [ax, az]]) {
      const ca = isolotto(k, 1.4, '#d99ab2', '#a07890'); ca.position.set(hx, -0.35, hz); k.add(ca);
      const m = (geo, col, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = k.mesh(geo, col, x, y, z); o.rotation.set(rx, ry, rz); ca.add(o); return o; };
      m(k.bitorzola(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 18, 2), 0.02, 4), '#b07a40', 0, 0.45, 0, 0, 0, Math.PI / 2);
      for (const s of [-0.5, 0, 0.5]) m(new THREE.TorusGeometry(0.47, 0.04, 6, 20), '#8a5a2a', s, 0.45, 0, 0, Math.PI / 2, 0);
      // il coperchio aperto, appoggiato di lato, e la luce che esce
      m(k.bitorzola(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 18, 1), 0.02, 4), '#b07a40', 0.82, 0.3, 0.35, 0.2, 0, 1.2);
      m(new THREE.CylinderGeometry(0.38, 0.38, 0.03, 18), k.lucente('#ffe0a0', 2), 0.56, 0.45, 0, 0, 0, Math.PI / 2);
      for (let i = 0; i < 3; i++) m(k.bitorzola(k.palla(0.2, 10), 0.03, 6), i % 2 ? '#d8504a' : '#4a7ad0', -0.5 + i * 0.4, 0.08, 0.75).scale.y = 0.4;

      const po = isolotto(k, 1.0, '#d99ab2', '#a07890'); po.position.set(ax, -0.4, az); k.add(po);
      const a = (geo, col, x, y, z) => { const o = k.mesh(geo, col, x, y, z); po.add(o); return o; };
      a(k.bitorzola(new THREE.CylinderGeometry(0.13, 0.16, 1.4, 12, 4), 0.03, 4), '#d8504a', -0.45, 0.7, 0);
      a(k.bitorzola(new THREE.CylinderGeometry(0.13, 0.16, 1.4, 12, 4), 0.03, 4, 1), '#4a7ad0', 0.45, 0.7, 0);
      a(k.bitorzola(new RoundedBoxGeometry(1.4, 0.14, 0.26, 3, 0.05), 0.02, 4), '#4a3a44', 0, 1.46, 0);
      a(k.bitorzola(new RoundedBoxGeometry(1.1, 0.1, 0.2, 3, 0.04), 0.02, 4, 1), '#4a3a44', 0, 1.24, 0);
      a(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 14), k.lucente('#ff8a8a', 1.8), -0.25, 1.24, 0.11).rotation.x = Math.PI / 2;
      a(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 14), k.lucente('#8ab0ff', 1.8), 0.25, 1.24, 0.11).rotation.x = Math.PI / 2;
    },

    // lontano: isolotti col ciliegio
    sfondo(k, x, z, y, rnd) {
      const r = 0.8 + rnd() * 0.7, g = isolotto(k, Math.round(r * 2) / 2, '#eab8ca', '#c0a0b8'); g.position.set(x, y, z); g.scale.setScalar(0.8); k.add(g);
      g.add(k.mesh(k.varia('tronco-ciliegio', () => k.bitorzola(new THREE.CylinderGeometry(0.07, 0.12, 0.7, 10, 3), 0.05, 6)), '#8a7070', 0, 0.35, 0));
      const ch = k.mesh(k.varia('chioma-ciliegio0.36', () => k.bitorzola(k.palla(0.36, 16), 0.1, 3)), '#f2cad8', 0, 0.85, 0); ch.scale.y = 0.8; g.add(ch);
    },

    // petali che scendono di sbieco e lucciole a coppie (una rossa e una blu che si inseguono)
    vita(k, scene, liv) {
      const W = liv.W, H = liv.H, rnd = Math.random;
      const petMat = new THREE.MeshBasicMaterial({ color: '#f8c8d8', side: THREE.DoubleSide }), geoP = new THREE.PlaneGeometry(0.06, 0.04);
      const rossa = new THREE.MeshBasicMaterial({ color: '#ffb0a0' }), blu = new THREE.MeshBasicMaterial({ color: '#b0ccff' }), geoL = k.palla(0.03, 6);
      k.materiali.push(petMat, rossa, blu);
      const nuovo = (o, ovunque) => { o.position.set(-3 + rnd() * (W + 6), ovunque ? -2 + rnd() * 6 : 4, -3 + rnd() * (H + 6)); o.userData.v = 0.25 + rnd() * 0.3; o.userData.f = rnd() * 6; };
      const petali = sciame(scene, 70, () => { const o = new THREE.Mesh(geoP, petMat); nuovo(o, true); return o; });
      const coppie = Array.from({ length: 5 }, (_, i) => ({ c: [W * (0.2 + 0.15 * i), H * (0.3 + 0.1 * (i % 3))], f: i * 1.7, o: [rossa, blu].map((mat) => { const o = new THREE.Mesh(geoL, mat); scene.add(o); return o; }) }));
      return (dt, t) => {
        for (const o of petali) {
          const u = o.userData; o.position.y -= u.v * dt; o.position.x += (0.25 + Math.sin(t * 0.8 + u.f) * 0.2) * dt; o.rotation.set(t * 1.5 + u.f, t + u.f, 0);
          if (o.position.y < -3) nuovo(o, false);
        }
        for (const q of coppie) q.o.forEach((o, j) => {
          const a = t * 0.9 + q.f + j * 0.9;
          o.position.set(q.c[0] + Math.cos(a) * 1.6, 0.7 + Math.sin(a * 2.1) * 0.25, q.c[1] + Math.sin(a * 1.3) * 1.2);
          o.scale.setScalar(0.7 + 0.5 * Math.abs(Math.sin(t * 3 + j + q.f)));
        });
      };
    },
  },

  // Dentro la torre (29/11): la pietra chiara dei maghi con gli intarsi d'oro, un cielo viola da tramonto
  // con le stelle (lo stesso viola della guglia vista da fuori), e i granelli dei cinque talismani che
  // salgono lenti. Qui tutte le meccaniche sono accese: niente rimandi a un mondo solo.
  torre: {
    nome: 'Torre',
    cielo: [[0, '#1e1838'], [0.5, '#5a3e7a'], [1, '#e8b48a']],
    nebbia: '#7a5e92', nuvole: ['#f2e8f4', '#9a82b0'],
    luce: { cielo: '#fff0e0', terra: '#3a2a48', amb: 1.05, sole: '#ffe2c0', forza: 2.3, riflesso: '#c8a8ff', forzaRiflesso: 1.1, daRiflesso: [-6, 5, 8] },
    cima: { colori: ['#e0d4c0', '#d8cab4', '#e6dccc'], raggio: 0.06, bitorzoli: 0.025 },
    pancia: ['#9a8a9e', '#8a7a90'], roccia: '#c4b6b0', radice: '#6a5878',

    arredo(k, x, y, rnd) {
      // l'intarsio: a scacchiera, una piastrella su due ha il rombo d'oro nel mezzo (piatto: il personaggio ci cammina sopra)
      if ((x + y) % 2 === 0) {
        const r = k.mesh(k.varia('intarsio', () => new THREE.CylinderGeometry(0.2, 0.2, 0.01, 4)), '#c8a048', x, 0.004, y); r.castShadow = false; k.add(r);
        const c = k.mesh(k.varia('intarsio-cuore', () => new THREE.CylinderGeometry(0.12, 0.12, 0.012, 4)), '#e8dcc8', x, 0.007, y); c.castShadow = false; k.add(c);
      }
      if (rnd() > 0.3) return;
      const [dx, dz] = angolo(rnd, Math.floor(rnd() * 4)), px = x + dx, pz = y + dz;
      if (rnd() < 0.6) { // una candela con la fiamma accesa
        k.add(k.mesh(k.varia('candela', () => new THREE.CylinderGeometry(0.035, 0.04, 0.16, 8)), '#f4ead8', px, 0.08, pz));
        const f = k.mesh(k.varia('fiamma', () => new THREE.OctahedronGeometry(0.03, 0)), k.lucente('#ffb84a', 2.2), px, 0.19, pz); f.scale.y = 1.8; f.castShadow = false; k.add(f);
      } else { // due libri uno sull'altro
        const col = ['#7a3a4a', '#3a5a7a', '#4a6a3a'][Math.floor(rnd() * 3)];
        const a = k.mesh(k.varia('libro', () => new RoundedBoxGeometry(0.16, 0.04, 0.12, 1, 0.01)), col, px, 0.02, pz); a.rotation.y = rnd() * 3; k.add(a);
        const b = k.mesh(k.varia('libro', () => new RoundedBoxGeometry(0.16, 0.04, 0.12, 1, 0.01)), '#a88a4a', px + 0.01, 0.06, pz); b.rotation.y = rnd() * 3; k.add(b);
      }
    },
    // sotto i bordi: pendagli di cristallo appesi a un filo d'oro, nei colori dei talismani
    bordo(k, x, y, verso, rnd) {
      if (rnd() > 0.35) return;
      const [vx, vz] = verso, t = (rnd() - 0.5) * 0.6, px = x + vx * 0.47 + vz * t, pz = y + vz * 0.47 + vx * t, l = 0.2 + rnd() * 0.25;
      const filo = k.mesh(k.varia('filo-oro', () => new THREE.CylinderGeometry(0.006, 0.006, 1, 4)), '#c8a048', px, -0.3 - l / 2, pz); filo.scale.y = l; filo.castShadow = false; k.add(filo);
      const col = ['#5aa040', '#d8a840', '#8ab8e8', '#e05a2a', '#f08ab0'][Math.floor(rnd() * 5)];
      const g = k.mesh(k.varia('pendaglio', () => new THREE.OctahedronGeometry(0.05, 0)), k.lucente(col, 0.9), px, -0.32 - l, pz); g.scale.y = 1.6; g.castShadow = false; k.add(g);
    },
    // il cespuglio è un vaso di pietra con un ciuffo di felce
    cespuglio(k, x, y, rnd) {
      k.add(k.mesh(k.varia('vaso', () => k.bitorzola(new THREE.CylinderGeometry(0.22, 0.16, 0.3, 12, 2), 0.02, 4)), '#c4b6a6', x, 0.15, y));
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + rnd(), f = k.mesh(k.varia('felce', () => k.palla(1, 6)), '#5e8a5a', x + Math.cos(a) * 0.1, 0.38, y + Math.sin(a) * 0.1);
        f.scale.set(0.05, 0.16, 0.12); f.rotation.set(Math.sin(a) * 0.7, a, -Math.cos(a) * 0.7); k.add(f);
      }
    },
    // l'albero è un leggio alto con il libro aperto
    albero(k, x, y) {
      k.add(k.mesh(k.varia('leggio-piede', () => new THREE.CylinderGeometry(0.05, 0.12, 0.9, 8)), '#6a4a3a', x, 0.45, y));
      const l = k.mesh(k.varia('leggio-libro', () => new RoundedBoxGeometry(0.5, 0.05, 0.36, 1, 0.02)), '#f4ead8', x, 0.95, y); l.rotation.x = -0.5; k.add(l);
    },
    // lo scoglio è un forziere chiuso
    scoglio(k, x, y) {
      k.add(k.mesh(k.varia('forziere', () => new RoundedBoxGeometry(0.55, 0.36, 0.4, 2, 0.05)), '#7a5034', x, 0.18, y));
      k.add(k.mesh(k.varia('forziere-fascia', () => new RoundedBoxGeometry(0.57, 0.06, 0.42, 1, 0.02)), '#c8a048', x, 0.3, y));
    },
    // la colonna d'avorio con l'anello d'oro e il capitello
    pilastro(k, x, y) {
      k.add(k.mesh(k.varia('base-torre', () => k.bitorzola(new RoundedBoxGeometry(0.6, 0.2, 0.6, 2, 0.05), 0.015, 4)), '#d8ccb8', x, 0.1, y));
      k.add(k.mesh(k.varia('fusto-torre', () => k.bitorzola(new THREE.CylinderGeometry(0.22, 0.24, 1.3, 14, 3), 0.015, 4)), '#ece2d0', x, 0.85, y));
      const a = k.mesh(k.varia('anello-colonna', () => new THREE.TorusGeometry(0.24, 0.035, 6, 18)), '#c8a048', x, 0.75, y); a.rotation.x = Math.PI / 2; k.add(a);
      k.add(k.mesh(k.varia('capitello-torre', () => k.bitorzola(new RoundedBoxGeometry(0.56, 0.16, 0.56, 2, 0.04), 0.015, 4)), '#d8ccb8', x, 1.56, y));
    },

    // lontano: frammenti della torre che galleggiano, con un cristallo sopra
    sfondo(k, x, z, y, rnd) {
      const g = isolotto(k, 0.5 + Math.round(rnd() * 2) / 2, '#d8ccb8', '#8a7a90'); g.position.set(x, y, z); g.scale.setScalar(0.8); k.add(g);
      const col = ['#5aa040', '#d8a840', '#8ab8e8', '#e05a2a', '#f08ab0'][Math.floor(rnd() * 5)];
      const c = k.mesh(k.varia('guglia', () => new THREE.OctahedronGeometry(0.28, 0)), k.lucente(col, 0.7), 0, 0.6, 0); c.scale.set(0.7, 1.8, 0.7); g.add(c);
    },
    // in fondo, il cielo stellato
    fondo(k, liv) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256;
      const x = cv.getContext('2d');
      x.fillStyle = '#2a2044'; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 120; i++) { const a = 0.3 + Math.random() * 0.7; x.fillStyle = `rgba(255,240,220,${a})`; x.fillRect(Math.random() * 256, Math.random() * 256, Math.random() < 0.15 ? 2 : 1, Math.random() < 0.15 ? 2 : 1); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6);
      const mt = new THREE.MeshBasicMaterial({ map: t }); k.materiali.push(mt);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mt); p.rotation.x = -Math.PI / 2; p.position.set(liv.W / 2, -16, liv.H / 2);
      p.userData.mobile = true;
      return p;
    },
    // i granelli dei cinque talismani, che salgono lenti e oscillano
    vita(k, scene, liv) {
      const W = liv.W, H = liv.H, rnd = Math.random, cols = ['#7ad060', '#f0c050', '#a8d0ff', '#ff7a40', '#ffa8c8'];
      const mats = cols.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
      k.materiali.push(...mats);
      const geo = k.palla(0.035, 5);
      const nuovo = (o, ovunque) => { o.position.set(-2 + rnd() * (W + 4), ovunque ? -3 + rnd() * 6 : -3, -2 + rnd() * (H + 4)); o.userData.v = 0.12 + rnd() * 0.2; o.userData.f = rnd() * 6; };
      const gr = sciame(scene, 60, (i) => { const o = new THREE.Mesh(geo, mats[i % 5]); nuovo(o, true); return o; });
      return (dt, t) => {
        for (const o of gr) {
          const u = o.userData; o.position.y += u.v * dt; o.position.x += Math.sin(t * 0.6 + u.f) * dt * 0.1;
          o.scale.setScalar(0.7 + 0.5 * Math.sin(t * 2 + u.f));
          if (o.position.y > 3) nuovo(o, false);
        }
      };
    },
  },

  // Il centro del mondo unito (30/11, Luca: «una sua palette arcana»): l'anello e l'isola della torre.
  // Pietra blu notte con le venature, cerchi di rune che brillano d'azzurro e di magenta, schegge di
  // cristallo, obelischi incisi; il cielo è un crepuscolo indaco con un filo di magenta all'orizzonte.
  arcano: {
    nome: 'Arcano',
    cielo: [[0, '#0e0a24'], [0.55, '#3a2468'], [1, '#c45aa8']],
    nebbia: '#3c2a62', nuvole: ['#d8ccf2', '#5a4686'],
    luce: { cielo: '#c8c0ff', terra: '#1a1030', amb: 0.95, sole: '#e8dcff', forza: 2.2, riflesso: '#5ae0ff', forzaRiflesso: 1.5, daRiflesso: [-7, 4, 6] },
    cima: { colori: ['#4a4a7a', '#53528a', '#45447a'], raggio: 0.05, bitorzoli: 0.03 },
    pancia: ['#2e2850', '#28224a'], roccia: '#5a5690', radice: '#201a3c',

    arredo(k, x, y, rnd) {
      // una casella su tre ha un cerchio di rune acceso (piatto: ci si cammina sopra)
      if ((x * 5 + y * 7) % 3 === 0) {
        const col = (x + y) % 2 ? '#5ae0ff' : '#e060d0';
        const a = k.mesh(k.varia('cerchio-runico', () => new THREE.TorusGeometry(0.3, 0.018, 4, 36)), k.lucente(col, 1.6), x, 0.006, y); a.rotation.x = Math.PI / 2; a.castShadow = false; k.add(a);
        const b = k.mesh(k.varia('cerchio-runico-dentro', () => new THREE.TorusGeometry(0.2, 0.012, 4, 6)), k.lucente(col, 1.3), x, 0.006, y); b.rotation.set(Math.PI / 2, 0, (x + y) * 0.4); b.castShadow = false; k.add(b);
      } else if (rnd() < 0.35) { // una venatura chiara nella pietra
        const v = k.mesh(k.varia('venatura', () => new THREE.BoxGeometry(0.42, 0.006, 0.025)), '#8a86c8', x + (rnd() - 0.5) * 0.3, 0.004, y + (rnd() - 0.5) * 0.3); v.rotation.y = rnd() * 3; v.castShadow = false; k.add(v);
      }
      if (rnd() > 0.22) return;
      const [dx, dz] = angolo(rnd, Math.floor(rnd() * 4));
      for (let j = 0; j < 2; j++) { // schegge di cristallo
        const o = k.mesh(k.varia('scheggia-arcana', () => new THREE.OctahedronGeometry(0.06, 0)), k.lucente(j ? '#b07af0' : '#7ad8ff', 0.8), x + dx + j * 0.06, 0.06, y + dz - j * 0.04);
        o.scale.set(0.7, 1.8 - j * 0.5, 0.7); o.rotation.set(j * 0.4, j, -j * 0.3); k.add(o);
      }
    },
    // sotto i bordi: catene di luce che pendono nel vuoto, con un cristallo in fondo
    bordo(k, x, y, verso, rnd) {
      if (rnd() > 0.4) return;
      const [vx, vz] = verso, t = (rnd() - 0.5) * 0.6, px = x + vx * 0.47 + vz * t, pz = y + vz * 0.47 + vx * t, l = 0.3 + rnd() * 0.4;
      for (let j = 0; j < Math.round(l / 0.09); j++) {
        const a = k.mesh(k.varia('anello-luce', () => new THREE.TorusGeometry(0.035, 0.01, 4, 10)), '#8a7ac8', px, -0.32 - j * 0.09, pz); a.rotation.y = j % 2 ? Math.PI / 2 : 0; a.castShadow = false; k.add(a);
      }
      const g = k.mesh(k.varia('goccia-arcana', () => new THREE.OctahedronGeometry(0.06, 0)), k.lucente(rnd() < 0.5 ? '#5ae0ff' : '#e060d0', 1.4), px, -0.38 - l, pz); g.scale.y = 1.7; g.castShadow = false; k.add(g);
    },
    // il cespuglio è un ciuffo di cristalli viola
    cespuglio(k, x, y, rnd) {
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + rnd(), d = i ? 0.15 : 0;
        const o = k.mesh(k.varia('cristallo-arcano', () => new THREE.OctahedronGeometry(0.12, 0)), k.vetro('#a68af0'), x + Math.cos(a) * d, 0.15, y + Math.sin(a) * d);
        o.scale.set(0.8, 1.9 - d * 2, 0.8); o.rotation.set(Math.cos(a) * d * 2.5, a, Math.sin(a) * d * 2.5); k.add(o);
      }
    },
    // l'albero è un obelisco nero con la runa accesa
    albero(k, x, y) {
      k.add(k.mesh(k.varia('obelisco', () => k.bitorzola(new THREE.CylinderGeometry(0.14, 0.26, 1.5, 4, 2), 0.01, 4)), '#2a2648', x, 0.75, y));
      const p = k.mesh(k.varia('punta-obelisco', () => new THREE.ConeGeometry(0.15, 0.3, 4)), '#2a2648', x, 1.65, y); k.add(p);
      const r = k.mesh(k.varia('runa-obelisco', () => new THREE.BoxGeometry(0.08, 0.3, 0.02)), k.lucente('#5ae0ff', 2), x, 0.9, y + 0.19); r.castShadow = false; k.add(r);
    },
    // lo scoglio è un blocco squadrato con le incisioni
    scoglio(k, x, y) {
      k.add(k.mesh(k.varia('blocco-arcano', () => new RoundedBoxGeometry(0.55, 0.4, 0.5, 2, 0.05)), '#3a3666', x, 0.2, y));
      const r = k.mesh(k.varia('incisione', () => new THREE.BoxGeometry(0.3, 0.02, 0.02)), k.lucente('#e060d0', 1.6), x, 0.25, y + 0.26); r.castShadow = false; k.add(r);
    },
    // la colonna: pietra scura con tre anelli di luce
    pilastro(k, x, y) {
      k.add(k.mesh(k.varia('fusto-arcano', () => k.bitorzola(new THREE.CylinderGeometry(0.22, 0.26, 1.5, 8, 3), 0.015, 4)), '#34305c', x, 0.75, y));
      for (const h of [0.45, 0.85, 1.25]) { const a = k.mesh(k.varia('anello-arcano', () => new THREE.TorusGeometry(0.25, 0.02, 4, 20)), k.lucente('#5ae0ff', 1.4), x, h, y); a.rotation.x = Math.PI / 2; a.castShadow = false; k.add(a); }
    },
    // lontano: frammenti di pietra scura con un cristallo acceso
    sfondo(k, x, z, y, rnd) {
      const g = isolotto(k, 0.5 + Math.round(rnd() * 2) / 2, '#4a4a7a', '#28224a'); g.position.set(x, y, z); g.scale.setScalar(0.8); k.add(g);
      const c = k.mesh(k.varia('guglia', () => new THREE.OctahedronGeometry(0.28, 0)), k.lucente(rnd() < 0.5 ? '#5ae0ff' : '#c070f0', 0.9), 0, 0.7, 0); c.scale.set(0.6, 2, 0.6); g.add(c);
    },
    // le rune che girano lente attorno, a mezz'aria
    vita(k, scene, liv) {
      const W = liv.W, H = liv.H, rnd = Math.random, cols = ['#5ae0ff', '#e060d0', '#b07af0'];
      const mats = cols.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
      k.materiali.push(...mats);
      const geo = new THREE.OctahedronGeometry(0.04, 0);
      const gr = sciame(scene, 40, (i) => { const o = new THREE.Mesh(geo, mats[i % 3]); o.userData = { a: rnd() * 6.3, r: 2 + rnd() * (Math.min(W, H) / 2), v: (rnd() < 0.5 ? -1 : 1) * (0.05 + rnd() * 0.12), h: 0.3 + rnd() * 2.2, f: rnd() * 6 }; return o; });
      return (dt, t) => {
        for (const o of gr) {
          const u = o.userData; u.a += u.v * dt;
          o.position.set(W / 2 + Math.cos(u.a) * u.r, u.h + Math.sin(t * 0.8 + u.f) * 0.2, H / 2 + Math.sin(u.a) * u.r);
          o.rotation.y += dt;
        }
      };
    },
  },
};

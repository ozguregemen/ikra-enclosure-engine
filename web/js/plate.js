/**
 * Plaka kalınlığı (V2.13): kart gövdesinin plaka yüzleri ve plakadan taşan çıkıntıları.
 * Gerçek CAD modellerinde (ör. GrabCAD'deki SolidWorks Arduino UNO) lehim bağlantıları kart gövdesine modellenir: sınır kutusu
 * plakadan kalın çıkar (UNO: 3,1 mm, plaka 1,65 mm). Plakanın üst ve alt yüzü, kart normaline dik en büyük iki karşılıklı düz
 * yüzdür; plakadan taşan yüzler taraf taraf adalara (kutu) ayrılır. Analiz (analysis.js) kalınlığı ve yükseklikleri bunlarla,
 * tasarım (design.js) çıkıntıları engel olarak kullanır.
 * Spec: docs/superpowers/specs/2026-12-06-board-plate-thickness-design.md. Saf hesaplar; DOM ve three.js'e bağlı değildir.
 */

const FLAT_N = 0.9999; // düz üçgen: normalin kart eksenindeki bileşeni (≤ 0,8°; CAD düzlem yüzünün normali tam ±1)
const PLANE_BIN = 0.01; // mm: aynı düzlem sayılan aralık
export const PLATE_MIN_AREA = 0.3; // plaka yüzünün sınır kutusu alanına en küçük oranı (V)
export const PLATE_MIN_THICKNESS = 0.2; // mm: kart tespitindeki alt sınır (analysis.js BOARD_MIN_THICKNESS)
export const BUMP_MIN = 0.2; // mm: bundan az taşan yüz plakaya sayılır; bakır 35–70 µm, lehim maskesi, ince pad (V)
const BUMP_TOUCH = 0.05; // mm: kutuları bu kadar yakın çıkıntı yüzleri aynı adadır

/** Tasarımda ve raporda çıkıntının adı */
export function bumpName(boardName) {
  return `lehim/pad çıkıntısı (${boardName})`;
}

function planeBuckets(meshes, meshIdx, n) {
  const up = new Map();
  const down = new Map();
  for (const mi of meshIdx) {
    const m = meshes[mi];
    const P = m.position;
    const N = m.normal;
    const I = m.index;
    if (!P || !I) continue;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      const len = Math.hypot(cx, cy, cz);
      if (!len) continue;
      const geomN = [cx, cy, cz][n] / len;
      // Yön vertex normallerinden (B-rep yüzünün dış yönü); yoksa üçgen sarımından
      const dir = N ? (N[a + n] + N[b + n] + N[c + n]) / 3 : geomN;
      if (Math.abs(geomN) < FLAT_N || Math.abs(dir) < FLAT_N) continue;
      const za = P[a + n], zb = P[b + n], zc = P[c + n];
      const key = Math.round((za + zb + zc) / 3 / PLANE_BIN);
      const map = dir > 0 ? up : down;
      const e = map.get(key) || { area: 0, lo: Infinity, hi: -Infinity };
      e.area += len / 2;
      e.lo = Math.min(e.lo, za, zb, zc);
      e.hi = Math.max(e.hi, za, zb, zc);
      map.set(key, e);
    }
  }
  const best = (map) => [...map.values()].reduce((p, q) => (!p || q.area > p.area ? q : p), null);
  return { up: best(up), down: best(down) };
}

/**
 * Plakadan en az BUMP_MIN taşan B-rep yüzlerini (yüz bilgisi yoksa üçgenleri) taraf taraf kutu parçaları olarak toplar.
 * Eşik yüz başınadır: daha alçak yüz (pad, bakır döküm) plakaya sayılır ve adalara girmez; girseydi geniş bir döküm üstündeki
 * bütün lehimleri döküm boyu tek bir engelde birleştirirdi.
 */
function bumpPieces(meshes, meshIdx, n, top, bottom) {
  const pieces = { top: [], bottom: [] };
  for (const mi of meshIdx) {
    const m = meshes[mi];
    const P = m.position;
    const I = m.index;
    if (!P || !I) continue;
    const ranges = m.faces && m.faces.length ? m.faces : Array.from({ length: I.length / 3 }, (_, t) => ({ first: t, last: t }));
    for (const f of ranges) {
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (let t = f.first; t <= f.last; t++) {
        for (let k = 0; k < 3; k++) {
          const v = I[t * 3 + k] * 3;
          for (let d = 0; d < 3; d++) {
            const x = P[v + d];
            if (x < lo[d]) lo[d] = x;
            if (x > hi[d]) hi[d] = x;
          }
        }
      }
      if (hi[n] - top >= BUMP_MIN) {
        const min = [...lo]; const max = [...hi];
        min[n] = top;
        pieces.top.push({ min, max });
      }
      if (bottom - lo[n] >= BUMP_MIN) {
        const min = [...lo]; const max = [...hi];
        max[n] = bottom;
        pieces.bottom.push({ min, max });
      }
    }
  }
  return pieces;
}

/** Düzlemde (kart düzlemi) birbirine BUMP_TOUCH'tan yakın parçaları adalara toplar */
function islands(pieces, n) {
  const [u, v] = [0, 1, 2].filter((k) => k !== n);
  // u boyunca sıralı tarama: j'nin başı i'nin sonunu geçince sonrakiler de geçer (çok lehimli kartta n² karşılaştırma olmaz)
  pieces.sort((p, q) => p.min[u] - q.min[u]);
  const parent = pieces.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    for (let j = i + 1; j < pieces.length && pieces[j].min[u] <= p.max[u] + BUMP_TOUCH; j++) {
      const q = pieces[j];
      if (p.min[v] <= q.max[v] + BUMP_TOUCH && q.min[v] <= p.max[v] + BUMP_TOUCH) parent[find(i)] = find(j);
    }
  }
  const groups = new Map();
  pieces.forEach((p, i) => {
    const r = find(i);
    const g = groups.get(r);
    if (!g) groups.set(r, { min: [...p.min], max: [...p.max] });
    else for (let k = 0; k < 3; k++) { g.min[k] = Math.min(g.min[k], p.min[k]); g.max[k] = Math.max(g.max[k], p.max[k]); }
  });
  return [...groups.values()];
}

/**
 * Kart plakası. meshes: occt-import-js ağları; meshIdx: kart parçasının ağları; n: kart normalinin ekseni (0, 1, 2);
 * box: kart gövdesinin sınır kutusu.
 * Dönüş: { top, bottom, source: 'faces' | 'box', bumps: [{ side: 'top' | 'bottom', height, box: { min, max } }] }.
 * Plaka yüzleri bulunamazsa (alan ya da kalınlık sınırı tutmazsa) üst ve alt yüz sınır kutusundandır, çıkıntı yoktur.
 */
export function boardPlate(meshes, meshIdx, n, box) {
  const fallback = { top: box.max[n], bottom: box.min[n], source: 'box', bumps: [] };
  const [u, v] = [0, 1, 2].filter((k) => k !== n);
  const area = (box.max[u] - box.min[u]) * (box.max[v] - box.min[v]);
  const { up, down } = planeBuckets(meshes, meshIdx, n);
  if (!up || !down || !(area > 0)) return fallback;
  if (up.area < PLATE_MIN_AREA * area || down.area < PLATE_MIN_AREA * area) return fallback;
  const top = up.hi;
  const bottom = down.lo;
  if (!(top - bottom >= PLATE_MIN_THICKNESS)) return fallback;

  const pieces = bumpPieces(meshes, meshIdx, n, top, bottom);
  const bumps = [];
  for (const side of ['bottom', 'top']) {
    for (const g of islands(pieces[side], n)) {
      const height = side === 'top' ? g.max[n] - top : bottom - g.min[n];
      if (height >= BUMP_MIN) bumps.push({ side, height, box: g });
    }
  }
  // Kararlı sıra: taraf, sonra kart düzlemindeki konum
  bumps.sort((p, q) => (p.side === q.side ? 0 : p.side === 'bottom' ? -1 : 1) || p.box.min[u] - q.box.min[u] || p.box.min[v] - q.box.min[v]);
  return { top, bottom, source: 'faces', bumps };
}

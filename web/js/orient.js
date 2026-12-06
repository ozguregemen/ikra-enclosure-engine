/**
 * Kart yönü (V2.13): kart X ya da Y eksenine dik gelirse (ör. Y ekseni yukarı bakan SolidWorks montajı) montaj, kart yatay
 * (Z'ye dik) ve yüksek bileşenler yukarıda olacak biçimde X ya da Y ekseni etrafında ±90° döndürülür. Böylece analiz, delik
 * bulma (holes.js), görünüm, tasarım ve katı model bugünkü Z varsayımıyla çalışır; STEP çıktısı ters dönüşle kartın asıl
 * konumuna döner (cad-worker.js). Spec: docs/superpowers/specs/2026-12-06-board-orientation-design.md.
 * Saf hesaplar; DOM ve three.js'e bağlı değildir.
 */

import { analyzeAssembly } from './analysis.js';

/** Satır düzeninde kesin 3×3 dönüşler (yalnız 0 ve ±1: yuvarlama yok). Açı sağ el kuralıyla, eksen yönünde */
const ROTATIONS = {
  'X+90': { axis: [1, 0, 0], deg: 90, m: [1, 0, 0, 0, 0, -1, 0, 1, 0] }, // (x, y, z) → (x, −z, y): +Y yukarı
  'X-90': { axis: [1, 0, 0], deg: -90, m: [1, 0, 0, 0, 0, 1, 0, -1, 0] }, // (x, y, z) → (x, z, −y): −Y yukarı
  'Y-90': { axis: [0, 1, 0], deg: -90, m: [0, 0, -1, 0, 1, 0, 1, 0, 0] }, // (x, y, z) → (−z, y, x): +X yukarı
  'Y+90': { axis: [0, 1, 0], deg: 90, m: [0, 0, 1, 0, 1, 0, -1, 0, 0] }, // (x, y, z) → (z, y, −x): −X yukarı
};

/**
 * Analizden kartı yatay getiren dönüş; kart Z'ye dikse ya da bulunamadıysa null. Yüksek bileşenleri taşıyan yüz yukarı bakar
 * (yükseklikler eşitse kartın + yüzü). exportRotation: STEP'i kartın asıl konumuna döndüren ters dönüş.
 */
export function boardUpRotation(analysis) {
  const n = analysis?.board?.axes?.n;
  if (n !== 'X' && n !== 'Y') return null;
  const flipped = (analysis.maxBelow?.value ?? 0) > (analysis.maxAbove?.value ?? 0);
  const key = n === 'Y' ? (flipped ? 'X-90' : 'X+90') : (flipped ? 'Y+90' : 'Y-90');
  const r = ROTATIONS[key];
  return { from: n, flipped, key, axis: [...r.axis], deg: r.deg, exportRotation: { axis: [...r.axis], deg: -r.deg } };
}

/** Ağların konumlarını ve normallerini yerinde döndürür (key: boardUpRotation().key) */
export function rotateMeshes(meshes, key) {
  const M = ROTATIONS[key]?.m;
  if (!M) throw new Error(`Bilinmeyen dönüş: ${key}`);
  for (const m of meshes || []) {
    for (const arr of [m.position, m.normal]) {
      if (!arr) continue;
      for (let i = 0; i < arr.length; i += 3) {
        const x = arr[i];
        const y = arr[i + 1];
        const z = arr[i + 2];
        arr[i] = M[0] * x + M[1] * y + M[2] * z;
        arr[i + 1] = M[3] * x + M[4] * y + M[5] * z;
        arr[i + 2] = M[6] * x + M[7] * y + M[8] * z;
      }
    }
  }
}

function noteText(r) {
  const why = r.from === 'Y' ? ' (Y ekseni yukarı bakan SolidWorks gibi araçların çıktısında olağan)' : '';
  return `Kart ${r.from} eksenine dik geliyordu${why}. Kart yatay, yüksek bileşenleri yukarıda olacak biçimde ` +
    `${r.axis[0] ? 'X' : 'Y'} ekseni etrafında ${r.deg > 0 ? '+' : '−'}90° döndürüldü (${r.flipped ? '−' : '+'}${r.from} yüzü yukarıda). ` +
    'Ölçüler, kutu ve STL bu konumdadır; STEP çıktısı kartın asıl konumuna geri döndürülür.';
}

/**
 * Montajı analiz eder; kart X ya da Y eksenine dikse ağları yatay konuma döndürüp (yerinde) yeniden analiz eder.
 * analysis.orientation: uygulanan dönüş (boardUpRotation) ya da null.
 */
export function analyzeOriented(root, meshes, analyze = analyzeAssembly) {
  const first = analyze(root, meshes);
  const r = boardUpRotation(first);
  if (!r) {
    first.orientation = null;
    return first;
  }
  rotateMeshes(meshes, r.key);
  const a = analyze(root, meshes);
  a.orientation = r;
  a.warnings.unshift({ level: 'info', text: noteText(r) });
  return a;
}

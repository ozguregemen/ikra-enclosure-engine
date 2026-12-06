/*
 * Yön küpü geometrisi (saf işlevler; three.js ve DOM kullanmaz).
 * Pahlı küp: yarı kenar 1, pah c. 26 yüzeyin normali 26 bakış yönüdür: yüz (1 eksen), kenar (2), köşe (3).
 * Dünya Z yukarıdır: +X SAĞ, −X SOL, +Y ARKA, −Y ÖN, +Z ÜST, −Z ALT.
 * Ekran: 112 px'lik SVG, merkez (56, 56), 32 px/birim, ortografik iz düşüm.
 */

export const CHAMFER = 0.3;
export const SCALE = 32;
export const CENTER = 56;
/** Hizalı sayılma eşiği: |d·eksen| > 0,9995 (yaklaşık 1,8°) */
export const ALIGN_COS = 0.9995;
/** Görünür sayılma: n·d bu değerden büyükse */
const VISIBLE_EPS = 1e-4;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a) => scale(a, 1 / Math.hypot(a[0], a[1], a[2]));

/** Ana görünüm yönü (viewer.js VIEW_DIRS.iso = [1, −1, 0,85], birim) */
export const ISO_DIR = normalize([1, -1, 0.85]);

/** Görünüm adı → yüzeyin anahtarı (normalin işaret deseni) */
export const FACE_NAMES = {
  front: '0,-1,0', back: '0,1,0', left: '-1,0,0', right: '1,0,0', top: '0,0,1', bottom: '0,0,-1',
};

/** Yüz yazısının düzlemdeki eksenleri: yazının sağı u, yukarısı v (u × v = dış normal) */
const LABEL_AXES = {
  front: { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  back: { n: [0, 1, 0], u: [-1, 0, 0], v: [0, 0, 1] },
  right: { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  left: { n: [-1, 0, 0], u: [0, -1, 0], v: [0, 0, 1] },
  top: { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  bottom: { n: [0, 0, -1], u: [1, 0, 0], v: [0, -1, 0] },
};
/** Yazı opaklığı: n·d 0,12 ve altında 0, 0,37 ve üstünde 1, arası doğrusal */
const LABEL_FADE = [0.12, 0.37];

/** Pahlı küpün 24 köşe noktası: (±1, ±a, ±a) permütasyonları, a = 1 − c */
function cubeVertices(c) {
  const a = 1 - c;
  const out = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const s0 of [-1, 1]) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
      const p = [0, 0, 0];
      p[axis] = s0;
      p[(axis + 1) % 3] = s1 * a;
      p[(axis + 2) % 3] = s2 * a;
      out.push(p);
    }
  }
  return out;
}

/**
 * 26 yüzey: { key: '1,-1,0', kind: 'face'|'edge'|'corner', normal (birim), points (yüzey düzleminde, dışarıdan
 * bakınca saat yönünün tersine sıralı) }. Bir yüzeyin noktaları, işaret desenine göre en uçta kalan köşe noktalarıdır.
 */
export function cubeFacets(chamfer = CHAMFER) {
  const verts = cubeVertices(chamfer);
  const facets = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const s = [x, y, z];
    const nz = s.filter(Boolean).length;
    if (!nz) continue;
    const normal = scale(s, 1 / Math.sqrt(nz));
    const top = Math.max(...verts.map((p) => dot(s, p)));
    const pts = verts.filter((p) => Math.abs(dot(s, p) - top) < 1e-9);
    const m = scale(pts.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]], [0, 0, 0]), 1 / pts.length);
    const e1 = normalize(sub(pts[0], m));
    const e2 = cross(normal, e1);
    const ang = (p) => { const q = sub(p, m); return Math.atan2(dot(q, e2), dot(q, e1)); };
    pts.sort((p, q) => ang(p) - ang(q));
    facets.push({ key: s.join(','), kind: ['', 'face', 'edge', 'corner'][nz], normal, points: pts });
  }
  return facets;
}

/** Kameranın kuaterniyonundan ekran tabanı: r = sağ, u = yukarı, d = kameraya doğru (izleyicinin tarafı) */
export function basisFromQuaternion({ x, y, z, w }) {
  return {
    r: [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
    u: [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    d: [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
  };
}

/** Küp uzayındaki bir noktanın SVG ekran noktası (px) */
export function project(p, { r, u }) {
  return [CENTER + SCALE * dot(p, r), CENTER - SCALE * dot(p, u)];
}

/** Kameraya bakan yüzeyler ve ekran noktaları. Küp dışbükey olduğu için sıralama gerekmez. */
export function visibleFacets(facets, basis) {
  return facets
    .filter((f) => dot(f.normal, basis.d) > VISIBLE_EPS)
    .map((f) => ({ facet: f, pts: f.points.map((p) => project(p, basis)) }));
}

/** Dışbükey zarf (Andrew, monotone chain); doğrusal ara noktalar atılır */
export function convexHull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const h = [];
    for (const p of list) {
      while (h.length >= 2 && turn(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(pts), ...half(pts.reverse())];
}

/** Gölge katsayısı: ekrana sabit, yukarı-sol-önden gelen ışık. L = norm(−0,4 r + 0,85 u + 0,45 d), k = n·L */
export function shadeK(normal, { r, u, d }) {
  const L = normalize([0, 1, 2].map((i) => -0.4 * r[i] + 0.85 * u[i] + 0.45 * d[i]));
  return dot(normal, L);
}

/** Gölge karışımı: k ≥ 0 → açık rengin payı min(1; 1,1k); k < 0 → koyu rengin payı min(1; 1,6|k|). pct 0–100 tam sayı. */
export function shadeMix(k) {
  return k >= 0
    ? { tone: 'lit', pct: Math.round(Math.min(1, 1.1 * k) * 100) }
    : { tone: 'shade', pct: Math.round(Math.min(1, 1.6 * -k) * 100) };
}

/** Bakış yönü bir yüze 0,9995 içinde hizalıysa yüzün adı, değilse null */
export function alignedFace(d) {
  let i = 0;
  for (let k = 1; k < 3; k++) if (Math.abs(d[k]) > Math.abs(d[i])) i = k;
  if (!(Math.abs(d[i]) > ALIGN_COS)) return null;
  const pos = d[i] > 0;
  return [pos ? 'right' : 'left', pos ? 'back' : 'front', pos ? 'top' : 'bottom'][i];
}

/** Görünüm adı: hizalı yüz, ana görünüm ('iso') ya da null (serbest) */
export function viewName(d) {
  return alignedFace(d) || (dot(d, ISO_DIR) > ALIGN_COS ? 'iso' : null);
}

/** Vektörü en büyük bileşeninin eksenine yuvarlar: [0, 0, ±1] gibi */
function axisRound(v) {
  let i = 0;
  for (let k = 1; k < 3; k++) if (Math.abs(v[k]) > Math.abs(v[i])) i = k;
  const out = [0, 0, 0];
  out[i] = v[i] > 0 ? 1 : -1;
  return out;
}

/** Yön oklarının hedefleri: yukarı u, aşağı −u, sol −r, sağ r; her biri en yakın eksene yuvarlanır */
export function arrowTargets({ r, u }) {
  return { up: axisRound(u), down: axisRound(scale(u, -1)), left: axisRound(scale(r, -1)), right: axisRound(r) };
}

/**
 * Yüz yazısının SVG matrisi ve opaklığı. Yazının sağı yüzün u ekseni, yukarısı v ekseni; yüz karşıdan bakınca
 * birim matris. matrix = [u·r, −u·u, −v·r, v·u, merkezin ekran x'i, y'si]
 */
export function labelTransform(faceName, basis) {
  const { n, u: fu, v: fv } = LABEL_AXES[faceName];
  const { r, u, d } = basis;
  const [e, f] = project(n, basis);
  const t = (dot(n, d) - LABEL_FADE[0]) / (LABEL_FADE[1] - LABEL_FADE[0]);
  return {
    matrix: [dot(fu, r), -dot(fu, u), -dot(fv, r), dot(fv, u), e, f],
    opacity: Math.min(1, Math.max(0, t)),
  };
}

const TRIAD_ORIGIN = [13, 97];
const TRIAD_ARM = 10;
const TRIAD_LABEL_GAP = 6;
const TRIAD_DOT_MIN = 2.5;
const TRIAD_DOT_LABEL = [8, -8];
const TRIAD_BEHIND = -0.15;
const TRIAD_AXES = [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]];

/**
 * Ekrana sabit eksen üçlüsü (başlangıç 13, 97; kol 10 px). İz düşümü 2,5 px'ten kısa eksen nokta olur (harfi +8, −8);
 * arkaya bakan eksen (e·d < −0,15) kesikli çizilir. Dizi arkadan öne sıralıdır (e·d artan).
 */
export function triadAxes({ r, u, d }) {
  const [x1, y1] = TRIAD_ORIGIN;
  return TRIAD_AXES
    .map(([axis, e]) => ({ axis, e, depth: dot(e, d) }))
    .sort((a, b) => a.depth - b.depth)
    .map(({ axis, e, depth }) => {
      const sx = TRIAD_ARM * dot(e, r);
      const sy = -TRIAD_ARM * dot(e, u);
      const len = Math.hypot(sx, sy);
      const isDot = len < TRIAD_DOT_MIN;
      const x2 = x1 + sx;
      const y2 = y1 + sy;
      return {
        axis, x1, y1, x2, y2,
        lx: isDot ? x1 + TRIAD_DOT_LABEL[0] : x2 + (sx / len) * TRIAD_LABEL_GAP,
        ly: isDot ? y1 + TRIAD_DOT_LABEL[1] : y2 + (sy / len) * TRIAD_LABEL_GAP,
        behind: depth < TRIAD_BEHIND,
        dot: isDot,
      };
    });
}

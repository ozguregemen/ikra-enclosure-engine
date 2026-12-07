// Takma yönü (V2.18): bir konnektörün fişinin, kart yuvasının kartının ya da düğmeye basan parmağın hangi yönden geldiği.
// Tasarım: docs/superpowers/specs/2026-12-07-port-mating-direction-design.md §8.1–8.3.
//
// Kaynaklar öncelik sırasıyla (§8.2): kullanıcı > ad > geometri (yüksek/orta güven) > aile tablosu (rules/mating.json) >
// biçim. Ayrıntılı birleştirme sırası mergeMate'te. Bütün fonksiyonlar saftır; giriş nesnelerini değiştirmez.
//
// Yön: fişin geldiği yön, yani takma yüzünün dış normali. Kartın üst yüzündeki parçada +Z kapağa, alt yüzündekinde -Z
// tabana bakar; ±X ve ±Y yan duvarlardır.
import { isConnectorName } from './ports.js';

export const MATE_DIRS = Object.freeze(['+X', '-X', '+Y', '-Y', '+Z', '-Z']);
export const MATE_ROLES = Object.freeze(['connector', 'card', 'button', 'internal']);
const SIDE_DIRS = ['-X', '+X', '-Y', '+Y'];

// Ad sözcüklerinin sınırı: başlangıç ya da son, '_', '-', boşluk, '/'
const B0 = '(?:^|[_\\s/-])';
const B1 = '(?=$|[_\\s/-])';

// Ad ipuçları (§8.2/2). KLC F3.6 yön alanı (Vertical / Horizontal) [KLC-F3.6]; açılı ifadeler yan, dik ifadeler üst;
// JST: B<n>B- ve BM<nn>B- üstten, S<n>B- ve SM<nn>B- yandan girer [JST-XH] (XH dışındaki seriler V).
// Montaj yüzü yön değildir: TopMnt / Top Mount hiçbir ifadeyle eşleşmez.
const ORIENT_WORDS = [
  { re: /vertical/i, orient: 'vertical' },
  { re: /top[_\s-]?entry/i, orient: 'vertical' },
  { re: /upright/i, orient: 'vertical' },
  { re: /horizontal/i, orient: 'side' },
  { re: /right[_\s-]?angle/i, orient: 'side' },
  { re: new RegExp(`${B0}(r\\/a|ra)${B1}`, 'i'), orient: 'side' },
  { re: /angled/i, orient: 'side' },
  { re: /side[_\s-]?entry/i, orient: 'side' },
  { re: /edge[_\s-]?mount/i, orient: 'side' },
  { re: new RegExp(`${B0}((?:s|sm)\\d{1,2}b-)`, 'i'), orient: 'side' },
  { re: new RegExp(`${B0}((?:b|bm)\\d{1,2}b-)`, 'i'), orient: 'vertical' },
];
// "Straight" yalnız pin başlığı, soket ve RF'de dik sayılır (V); USB gibi ailelerde düz gövde demektir.
const STRAIGHT_RE = /straight/i;
const STRAIGHT_FAMILY_RE = new RegExp(`header|socket|jumper|${B0}(?:sma|smb|bnc|mmcx|u\\.?fl|i-?pex|mhf\\d?)(?=$|[_\\s/-]|\\d)`, 'i');

// Rol sözcükleri. Sıra: iç > kart yuvası > konnektör > düğme (J40_Button_Header konnektördür).
const INTERNAL_RE = /board[_\s-]?to[_\s-]?board|mezzanine|dimm/i;
const CARD_RE = new RegExp(`micro[_\\s-]?sd|sd[_\\s-]?card|tf[_\\s-]?card|card[_\\s-]?(?:slot|socket|holder)|${B0}(?:nano|micro)?sim(?=$|[_\\s/-]|\\d)`, 'i');
const CONN_WORDS_RE = /header|jumper|socket|idc|ffc|fpc/i;
// IC soketi konnektör değildir: adında "socket" ile bir kılıf sözcüğü (DIP, PLCC, ZIF…) birlikte geçer, sıra fark etmez
const IC_PKG_RE = /(?:^|[_\s/-])(?:dip|plcc|soic|zif|qfp|lga|bga|pga)[-_\s]?\d*(?=$|[_\s/-])/i;
const SOCKET_G = /socket/gi;
const BUTTON_RE = /button|switch|sw[_\s-]?push|tact/i;
const BUTTON_G = /button|switch|sw[_\s-]?push|tact/gi; // ports.js konnektör sınıfı düğme sözcüklerini de içerir

// Referans tanımlayıcıları [RefDes]: IEEE 315 / ASME Y14.44 J, P, X, S; yaygın kullanım (V) CN, CON, TB, SW, BTN.
const DESIGNATOR_RE = /^(CON|CN|TB|BTN|SW|J|P|X|S)\d+(?=$|[_\s/-])/i;
const DESIGNATOR_ROLE = { J: 'connector', P: 'connector', X: 'connector', TB: 'connector', CN: 'connector', CON: 'connector', S: 'button', SW: 'button', BTN: 'button' };

function roleOf(s) {
  if (INTERNAL_RE.test(s)) return 'internal';
  if (CARD_RE.test(s)) return 'card';
  const t = IC_PKG_RE.test(s) ? s.replace(SOCKET_G, ' ') : s;
  if (CONN_WORDS_RE.test(t) || isConnectorName(t.replace(BUTTON_G, ' '))) return 'connector';
  if (BUTTON_RE.test(s)) return 'button';
  return null;
}

// Adın söyledikleri: rol, yön türü ('side' yan, 'vertical' dik, null söylemiyor ya da çelişkili), gerekçe, tanımlayıcı.
export function nameHints(name) {
  const s = String(name || '');
  const hits = [];
  for (const w of ORIENT_WORDS) {
    const m = s.match(w.re);
    if (m) hits.push({ orient: w.orient, text: m[1] || m[0] });
  }
  if (STRAIGHT_RE.test(s) && STRAIGHT_FAMILY_RE.test(s)) hits.push({ orient: 'vertical', text: s.match(STRAIGHT_RE)[0] });
  const kinds = new Set(hits.map((h) => h.orient));
  const words = hits.map((h) => h.text).join(', ');
  const orient = kinds.size === 1 ? hits[0].orient : null;
  const why = kinds.size === 1 ? `ad: ${words}` : kinds.size > 1 ? `ad çelişkili: ${words}` : null;
  const dm = s.match(DESIGNATOR_RE);
  const designator = dm ? dm[1].toUpperCase() : null;
  const role = roleOf(s) ?? (designator ? DESIGNATOR_ROLE[designator] : null);
  return { role, orient, why, designator };
}

// Aile tablosu (rules/mating.json). Satırlar sırayla denenir; ilk uyan satır ailedir.
const familyCache = new WeakMap();
export function compileFamilies(json) {
  if (!json || typeof json !== 'object') return [];
  const hit = familyCache.get(json);
  if (hit) return hit;
  const rows = [];
  for (const r of Array.isArray(json.families) ? json.families : []) {
    let re;
    try { re = new RegExp(r.re, 'i'); } catch { continue; }
    rows.push(Object.freeze({
      id: r.id, re, orient: r.orient === 'side' || r.orient === 'vertical' ? r.orient : null, role: r.role || 'connector',
      alt: r.alt ?? null, plug: r.plug ?? null, v: !!r.v, source: String(r.source || ''),
    }));
  }
  Object.freeze(rows);
  familyCache.set(json, rows);
  return rows;
}

export function familyOf(name, families) {
  const s = String(name || '');
  return (families || []).find((f) => f.re.test(s)) || null;
}

const boardTop = (board) => (Number.isFinite(board?.top) ? board.top : board.box.max[2]);
const boardBottom = (board) => (Number.isFinite(board?.bottom) ? board.bottom : board.box.min[2]);

// Parçanın kartın hangi yüzünde olduğu: analizdeki side, yoksa kutu ortasının kart ortasına göre yeri.
export function partSide(part, board) {
  if (part?.side === 'top' || part?.side === 'bottom') return part.side;
  const zc = (part.box.min[2] + part.box.max[2]) / 2;
  return zc >= (boardTop(board) + boardBottom(board)) / 2 ? 'top' : 'bottom';
}

const mm = (v) => String(Math.round(v * 10) / 10).replace('.', ',');

// En yakın kart kenarı: [yön, kenara uzaklık, parçanın o kenara dik derinliği]
function nearestEdge(part, board) {
  const p = part.box;
  const b = board.box;
  const cands = [
    ['-X', p.min[0] - b.min[0], p.max[0] - p.min[0]],
    ['+X', b.max[0] - p.max[0], p.max[0] - p.min[0]],
    ['-Y', p.min[1] - b.min[1], p.max[1] - p.min[1]],
    ['+Y', b.max[1] - p.max[1], p.max[1] - p.min[1]],
  ];
  return cands.reduce((a, c) => (c[1] < a[1] ? c : a));
}

// Biçim (§8.2/5). Kart kenarından taşan parça en çok taştığı kenara bakar (orta güven). Taşma yoksa h parçanın karttan
// yüksekliği, d en yakın kart kenarına dik derinliği: h ≥ 1,5·d dik, d ≥ 1,5·h o kenar (düşük güven, V); arası belirsiz.
const SHAPE_RATIO = 1.5;
export function shapeMate(part, board) {
  const over = (part.edges || []).filter((e) => e.kind === 'overhang' && SIDE_DIRS.includes(e.side));
  if (over.length) {
    const e = over.reduce((a, c) => (c.value > a.value ? c : a));
    return { dir: e.side, conf: 'mid', why: `biçim: ${dirLabel(e.side)} kenarından ${mm(e.value)} mm taşıyor` };
  }
  const side = partSide(part, board);
  const h = side === 'top' ? part.box.max[2] - boardTop(board) : boardBottom(board) - part.box.min[2];
  const [edge, , d] = nearestEdge(part, board);
  if (!(h > 0) || !(d > 0)) return null;
  if (h >= SHAPE_RATIO * d) {
    return { dir: side === 'top' ? '+Z' : '-Z', conf: 'low', why: `biçim: yükseklik ${mm(h)} mm, derinlik ${mm(d)} mm` };
  }
  if (d >= SHAPE_RATIO * h) {
    return { dir: edge, conf: 'low', why: `biçim: ${dirLabel(edge)} kenarına derinlik ${mm(d)} mm, yükseklik ${mm(h)} mm` };
  }
  return null;
}

const joinWhy = (...parts) => parts.filter(Boolean).join('; ');

// Kaynakları birleştirir (karar; §8.2'deki "ilk kesin kaynak" ilkesinin ayrıntısı):
// 1 ad yönü, 2 geometri (yüksek/orta), 3 aile, 4 biçim/taşma (orta), 5 geometri (düşük), 6 biçim/oran (düşük), 7 null.
// - Ad ya da aile "yan" deyip duvarı söylemiyorsa duvar sırayla geometrinin en iyi yan yüzünden, taşmadan ya da en yakın
//   kart kenarından gelir. "Dik" üst yüzde +Z, alt yüzde -Z olur.
// - Ad ile yüksek güvenli geometri çelişirse ad kazanır, conflict: true.
// - Geometri iki yön verdi, ad ve aile de yön söylemiyorsa sonuç belirsizdir; biçime düşülmez.
// - Güven: ad high, aile mid; geometri ve biçim kendi değerleriyle.
// Kullanıcının seçtiği yön bu sıranın üstündedir ve applyUserMate ile eklenir.
export function mergeMate({ part, board, name = null, family = null, geom = null, shape = null } = {}) {
  const vert = partSide(part, board) === 'top' ? '+Z' : '-Z';
  const base = {
    dir: null, role: name?.role ?? family?.role ?? null, family: family?.id ?? null, source: null, conf: null, why: null,
    alt: family?.alt ?? null, conflict: false, evidence: geom?.scores ?? null, two: geom?.two ?? null,
  };
  const out = (o) => ({ ...base, ...o });
  const wall = () => {
    if (geom?.dir && SIDE_DIRS.includes(geom.dir)) return { dir: geom.dir, why: 'duvar: geometri' };
    const sc = geom?.scores || {};
    let best = null;
    for (const d of SIDE_DIRS) if ((sc[d] || 0) > 0 && (!best || sc[d] > sc[best])) best = d;
    if (best) return { dir: best, why: 'duvar: geometri' };
    if (shape?.conf === 'mid' && SIDE_DIRS.includes(shape.dir)) return { dir: shape.dir, why: 'duvar: taşma' };
    return { dir: nearestEdge(part, board)[0], why: 'duvar: en yakın kart kenarı' };
  };
  const pick = (orient) => (orient === 'vertical' ? { dir: vert, why: null } : wall());

  if (name?.orient === 'vertical' || name?.orient === 'side') {
    const p = pick(name.orient);
    const conflict = !!(geom?.dir && geom.conf === 'high'
      && (name.orient === 'vertical' ? geom.dir !== vert : !SIDE_DIRS.includes(geom.dir)));
    return out({ dir: p.dir, source: 'name', conf: 'high', why: joinWhy(name.why, p.why), conflict });
  }
  if (geom?.dir && (geom.conf === 'high' || geom.conf === 'mid')) {
    return out({ dir: geom.dir, source: 'geom', conf: geom.conf, why: geom.why || 'geometri' });
  }
  if (family?.orient === 'vertical' || family?.orient === 'side') {
    const p = pick(family.orient);
    return out({ dir: p.dir, source: 'family', conf: 'mid', why: joinWhy(`aile: ${family.id ?? '?'}`, p.why) });
  }
  if (geom?.two) return out({ why: `geometri iki yön buldu: ${geom.two.map(dirLabel).join(', ')}` });
  if (shape?.dir && shape.conf === 'mid') return out({ dir: shape.dir, source: 'shape', conf: 'mid', why: shape.why || 'biçim' });
  if (geom?.dir) return out({ dir: geom.dir, source: 'geom', conf: 'low', why: geom.why || 'geometri' });
  if (shape?.dir) return out({ dir: shape.dir, source: 'shape', conf: 'low', why: shape.why || 'biçim' });
  return out({ why: 'yön kanıtı yok' });
}

// Kullanıcının seçtiği yön. Geçersiz yön (listede olmayan, üst yüzdeki parçaya -Z, alt yüzdekine +Z) yok sayılır.
export function applyUserMate(mate, dir, part, board) {
  if (!MATE_DIRS.includes(dir)) return mate;
  const side = partSide(part, board);
  if ((dir === '+Z' && side !== 'top') || (dir === '-Z' && side !== 'bottom')) return mate;
  return { ...mate, dir, source: 'user', conf: 'high' };
}

// ---------------------------------------------------------------------------------------------------------------------
// Geometriyle yön (§8.3): erişilebilirlik [SPYRIDI90]. Parçanın kart yüzündeki gövdelerinin sınır kutusu çizilir; montaj
// yüzü dışındaki beş yüzün her birinden kutunun içine dik bakılır ve bir derinlik haritası çıkarılır (z-tampon). Haritada
// ızgara kenarına değmeyen cepler (ağız, delik, yarık) ve adalar (pin uçları, düğme başlığı) takma izidir; yüz puanı
// bunların alanıdır. Tek yanda yükselen çubuğun yanındaki basamak ızgara kenarına değdiği için sayılmaz.
// Değerler (V): tüm örnek kartlarda ve yerel kartlarda birlikte seçildi; tek karta ayar yapılmadı.
export const GEOM = Object.freeze({
  cellDiv: 24, // hücre = en kısa yüz kenarı / 24 ...
  hMin: 0.08, // ... en az 0,08 mm
  hMax: 0.3, // ... en çok 0,3 mm
  maxCells: 40000, // yüz başına hücre sınırı; aşılırsa hücre büyür
  levelGap: 0.25, // mm: derinlik düzeylerini ayıran en küçük boşluk
  maxThresholds: 12, // yüz başına denenen en çok eşik (en büyük düzey boşlukları)
  minArea: 0.15, // mm²: en küçük cep ya da ada
  minStep: 0.3, // mm: cebin ya da adanın çevresinden en küçük derinlik farkı
  noEvidence: 0.5, // mm²: en iyi yüz puanı bundan küçükse kanıt yok
  twoRatio: 0.5, // ikinci yüz ≥ 0,5 × en iyi: iki yön
  highRatio: 4, // en iyi / ikinci ≥ 4: yüksek güven
  midRatio: 2, // ≥ 2: orta güven
  // En iyi yüzün puanında cep payı bundan küçükse (kanıt çoğunlukla ada) güven en çok düşüktür. Cep (ağız, delik, yarık)
  // doğrudan erişim izidir; ada (çıkıntı) ise pin ya da düğme başlığı olabileceği gibi modül üstündeki bileşen, kalkan ya da
  // ağzı modellenmemiş jak gövdesi de olabilir (yerel kartlarda görüldü).
  pocketShare: 0.5,
  faceEps: 0.01, // mm: kart yüzünün öbür yanı sayılan pay
});

const FACE_DEF = {
  '-X': { ax: 0, s: -1, u: 1, v: 2 }, '+X': { ax: 0, s: 1, u: 1, v: 2 },
  '-Y': { ax: 1, s: -1, u: 0, v: 2 }, '+Y': { ax: 1, s: 1, u: 0, v: 2 },
  '-Z': { ax: 2, s: -1, u: 0, v: 1 }, '+Z': { ax: 2, s: 1, u: 0, v: 1 },
};

// Parçanın kart yüzündeki üçgenleri ve kutusu. Üst yüzdeki parçada kutu üstü kart üstünü geçen ağlar alınır; tümü kart
// yüzünün öbür yanında kalan üçgenler (kartın altına inen uçlar) atlanır. Kutunun z alt sınırı kart yüzüdür.
function partGeometry(analysis, part, board) {
  const top = partSide(part, board) === 'top';
  const face = top ? boardTop(board) : boardBottom(board);
  const eps = GEOM.faceEps;
  const meshes = analysis?.meshes || [];
  const kept = [];
  let n = 0;
  for (const mi of part.meshIdx || []) {
    const mesh = meshes[mi];
    if (!mesh?.position || !mesh?.index) continue;
    const mb = analysis.meshBoxes?.[mi];
    if (mb && (top ? mb.max[2] <= face + eps : mb.min[2] >= face - eps)) continue;
    kept.push(mesh);
    n += mesh.index.length / 3;
  }
  if (!n) return null;
  const tris = new Float32Array(n * 9);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let o = 0;
  for (const mesh of kept) {
    const P = mesh.position;
    const I = mesh.index;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3;
      const b = I[t + 1] * 3;
      const c = I[t + 2] * 3;
      const za = P[a + 2];
      const zb = P[b + 2];
      const zc = P[c + 2];
      if (top ? za <= face + eps && zb <= face + eps && zc <= face + eps : za >= face - eps && zb >= face - eps && zc >= face - eps) continue;
      for (const q of [a, b, c]) {
        for (let k = 0; k < 3; k++) {
          const v = P[q + k];
          tris[o++] = v;
          if (v < min[k]) min[k] = v;
          if (v > max[k]) max[k] = v;
        }
      }
    }
  }
  if (!o) return null;
  if (top) { min[2] = face; max[2] = Math.max(max[2], face); } else { max[2] = face; min[2] = Math.min(min[2], face); }
  return { top, face, tris, n: o / 9, box: { min, max } };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Bir yüzden derinlik haritası: hücre merkezinden yüze dik ışının ilk çarptığı üçgenin yüzden uzaklığı; boş hücre Infinity.
// face: '-X' | '+X' | '-Y' | '+Y' | '+Z' | '-Z'. opts.geo: partGeometry sonucu (yeniden hesaplamamak için).
export function depthMap(analysis, part, board, face, opts = {}) {
  const f = FACE_DEF[face];
  const geo = opts.geo || partGeometry(analysis, part, board);
  if (!f || !geo) return null;
  const { box, tris, n } = geo;
  const u0 = box.min[f.u];
  const v0 = box.min[f.v];
  const Lu = box.max[f.u] - u0;
  const Lv = box.max[f.v] - v0;
  if (!(Lu > 0 && Lv > 0)) return null;
  let h = clamp(Math.min(Lu, Lv) / GEOM.cellDiv, GEOM.hMin, GEOM.hMax);
  if (Math.ceil(Lu / h) * Math.ceil(Lv / h) > GEOM.maxCells) h = Math.sqrt((Lu * Lv) / GEOM.maxCells);
  while (Math.ceil(Lu / h) * Math.ceil(Lv / h) > GEOM.maxCells) h *= 1.02;
  const nu = Math.max(1, Math.ceil(Lu / h));
  const nv = Math.max(1, Math.ceil(Lv / h));
  const plane = f.s > 0 ? box.max[f.ax] : box.min[f.ax];
  const depth = new Float32Array(nu * nv).fill(Infinity);
  const EPS = 1e-7;
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const ua = tris[o + f.u]; const va = tris[o + f.v]; const da = (plane - tris[o + f.ax]) * f.s;
    const ub = tris[o + 3 + f.u]; const vb = tris[o + 3 + f.v]; const db = (plane - tris[o + 3 + f.ax]) * f.s;
    const uc = tris[o + 6 + f.u]; const vc = tris[o + 6 + f.v]; const dc = (plane - tris[o + 6 + f.ax]) * f.s;
    const area = (ub - ua) * (vc - va) - (uc - ua) * (vb - va);
    if (Math.abs(area) < 1e-12) continue; // yüze dik üçgen: kenarından görünür, örtmez
    const i0 = Math.max(0, Math.ceil((Math.min(ua, ub, uc) - u0) / h - 0.5));
    const i1 = Math.min(nu - 1, Math.floor((Math.max(ua, ub, uc) - u0) / h - 0.5));
    const j0 = Math.max(0, Math.ceil((Math.min(va, vb, vc) - v0) / h - 0.5));
    const j1 = Math.min(nv - 1, Math.floor((Math.max(va, vb, vc) - v0) / h - 0.5));
    if (i0 > i1 || j0 > j1) continue;
    const inv = 1 / area;
    for (let j = j0; j <= j1; j++) {
      const pv = v0 + (j + 0.5) * h;
      for (let i = i0; i <= i1; i++) {
        const pu = u0 + (i + 0.5) * h;
        const w0 = ((ub - pu) * (vc - pv) - (uc - pu) * (vb - pv)) * inv;
        if (w0 < -EPS) continue;
        const w1 = ((uc - pu) * (va - pv) - (ua - pu) * (vc - pv)) * inv;
        if (w1 < -EPS) continue;
        const w2 = 1 - w0 - w1;
        if (w2 < -EPS) continue;
        let d = w0 * da + w1 * db + w2 * dc;
        if (d < 0) d = 0;
        const k = j * nu + i;
        if (d < depth[k]) depth[k] = d;
      }
    }
  }
  return { face, nu, nv, h, depth, ext: { u0, v0, u1: box.max[f.u], v1: box.max[f.v], plane } };
}

// Derinlik haritasındaki takma izleri. Sonlu derinlikler ≥ levelGap boşluklarla düzeylere ayrılır; komşu iki düzey
// arasındaki her eşik t için ızgara kenarına değmeyen bileşenler (4-komşuluk) aranır: cep (depth > t, boş hücre dahil) ve
// ada (depth < t). Kabul: alan ≥ minArea ve basamak (içi ile çevresi arasındaki derinlik farkı) ≥ minStep. Bir hücre her
// türde bir kez sayılır. Puan: kabul edilen cep ve ada alanları (mm²); pocketScore yalnız ceplerin payı.
export function mapEvidence(map) {
  const none = { pockets: [], islands: [], score: 0, pocketScore: 0 };
  if (!map) return none;
  const { nu, nv, h, depth } = map;
  const N = nu * nv;
  const fin = [];
  for (let k = 0; k < N; k++) if (Number.isFinite(depth[k])) fin.push(depth[k]);
  if (!fin.length) return none;
  fin.sort((p, q) => p - q);
  const levels = [];
  let lo = fin[0];
  for (let i = 1; i < fin.length; i++) {
    if (fin[i] - fin[i - 1] >= GEOM.levelGap) { levels.push([lo, fin[i - 1]]); lo = fin[i]; }
  }
  levels.push([lo, fin[fin.length - 1]]);
  let ths = [];
  for (let i = 0; i + 1 < levels.length; i++) ths.push({ t: (levels[i][1] + levels[i + 1][0]) / 2, gap: levels[i + 1][0] - levels[i][1] });
  if (ths.length > GEOM.maxThresholds) ths = ths.sort((p, q) => q.gap - p.gap).slice(0, GEOM.maxThresholds);
  const cellA = h * h;
  const used = { pocket: new Uint8Array(N), island: new Uint8Array(N) };
  const seen = new Uint8Array(N);
  const stack = new Int32Array(N);
  const comp = new Int32Array(N);
  const pockets = [];
  const islands = [];
  let score = 0;
  let pocketScore = 0;
  for (const { t } of ths) {
    for (const kind of ['pocket', 'island']) {
      const inSet = kind === 'pocket' ? (k) => depth[k] > t : (k) => depth[k] < t;
      seen.fill(0);
      for (let s = 0; s < N; s++) {
        if (seen[s] || !inSet(s)) continue;
        let sp = 0;
        let cn = 0;
        let border = false;
        stack[sp++] = s;
        seen[s] = 1;
        while (sp) {
          const k = stack[--sp];
          comp[cn++] = k;
          const i = k % nu;
          const j = (k - i) / nu;
          if (i === 0 || j === 0 || i === nu - 1 || j === nv - 1) border = true;
          if (i > 0 && !seen[k - 1] && inSet(k - 1)) { seen[k - 1] = 1; stack[sp++] = k - 1; }
          if (i < nu - 1 && !seen[k + 1] && inSet(k + 1)) { seen[k + 1] = 1; stack[sp++] = k + 1; }
          if (j > 0 && !seen[k - nu] && inSet(k - nu)) { seen[k - nu] = 1; stack[sp++] = k - nu; }
          if (j < nv - 1 && !seen[k + nu] && inSet(k + nu)) { seen[k + nu] = 1; stack[sp++] = k + nu; }
        }
        if (border || cn * cellA < GEOM.minArea) continue;
        let inMin = Infinity;
        let inMax = -Infinity;
        let rimMin = Infinity;
        let rimMax = -Infinity;
        for (let c = 0; c < cn; c++) {
          const k = comp[c];
          const d = depth[k];
          if (d < inMin) inMin = d;
          if (d > inMax) inMax = d;
          const i = k % nu;
          for (const nb of [i > 0 ? k - 1 : -1, i < nu - 1 ? k + 1 : -1, k - nu, k + nu]) {
            if (nb < 0 || nb >= N || inSet(nb)) continue;
            const e = depth[nb];
            if (e < rimMin) rimMin = e;
            if (e > rimMax) rimMax = e;
          }
        }
        const step = kind === 'pocket' ? inMin - rimMax : rimMin - inMax;
        if (!(step >= GEOM.minStep)) continue;
        const u = used[kind];
        let fresh = 0;
        for (let c = 0; c < cn; c++) if (!u[comp[c]]) { u[comp[c]] = 1; fresh++; }
        if (!fresh) continue;
        const area = fresh * cellA;
        (kind === 'pocket' ? pockets : islands).push({ area, step });
        score += area;
        if (kind === 'pocket') pocketScore += area;
      }
    }
  }
  return { pockets, islands, score, pocketScore };
}

const r2 = (v) => Math.round(v * 100) / 100;

// Geometriden yön: beş yüzün puanı (üst yüzdeki parçada ±X, ±Y, +Z; alttakinde ±X, ±Y, -Z). Karar: en iyi puan
// noEvidence'tan küçükse kanıt yok; ikinci ≥ twoRatio × en iyi ise iki yön (dir null); değilse oran ≥ highRatio yüksek,
// ≥ midRatio orta, aksi düşük güven. En iyi yüzün kanıtı çoğunlukla adaysa (cep payı < pocketShare) güven en çok düşüktür.
export function geomMate(analysis, part, board) {
  const geo = partGeometry(analysis, part, board);
  if (!geo) return { dir: null, conf: null, scores: {}, two: null, evidence: {}, why: 'geometri: kart yüzünde gövde yok' };
  const faces = ['-X', '+X', '-Y', '+Y', geo.top ? '+Z' : '-Z'];
  const scores = {};
  const pocketScores = {};
  const evidence = {};
  for (const f of faces) {
    const e = mapEvidence(depthMap(analysis, part, board, f, { geo }));
    scores[f] = r2(e.score);
    pocketScores[f] = e.pocketScore;
    evidence[f] = { pockets: e.pockets.map((q) => r2(q.area)), islands: e.islands.map((q) => r2(q.area)) };
  }
  const ranked = faces.slice().sort((p, q) => scores[q] - scores[p]);
  const [best, second] = ranked;
  const sb = scores[best];
  const s2 = scores[second];
  if (!(sb >= GEOM.noEvidence)) return { dir: null, conf: null, scores, two: null, evidence, why: 'geometri: takma izi yok' };
  if (s2 >= GEOM.twoRatio * sb) {
    return { dir: null, conf: null, scores, two: [best, second], evidence, why: `geometri iki yön: ${dirLabel(best)}, ${dirLabel(second)}` };
  }
  const ratio = s2 > 0 ? sb / s2 : Infinity;
  const islandy = pocketScores[best] < GEOM.pocketShare * sb;
  const conf = islandy || ratio < GEOM.midRatio ? 'low' : ratio >= GEOM.highRatio ? 'high' : 'mid';
  const kind = islandy ? 'çıkıntı' : 'ağız/delik';
  return { dir: best, conf, scores, two: null, evidence, why: `geometri: ${dirLabel(best)} yüzünde ${mm(sb)} mm² takma izi (${kind})` };
}

// Yön aranan parça (§8.1): adından ya da aile tablosundan rolü, referans tanımlayıcısı ya da kart kenarına yakınlığı olan.
export function needsMate(part, families = null) {
  if (!part || part.isBoard) return false;
  const nh = nameHints(part.name);
  if (nh.role || nh.designator) return true;
  if (families && familyOf(part.name, families)) return true;
  return (part.edges || []).length > 0;
}

// Önbellek: analiz nesnesi başına. Geometri tam ve ad gizli kipte ortaktır; takma kaydının anahtarı parça, kip ve aile
// tablosunun kimliği.
const geomCache = new WeakMap();
const mateCache = new WeakMap();
const familyIds = new WeakMap();
let familySeq = 0;
const familyKey = (f) => {
  if (!f) return 0;
  let id = familyIds.get(f);
  if (!id) { id = ++familySeq; familyIds.set(f, id); }
  return id;
};
const cacheOf = (store, analysis) => {
  let m = store.get(analysis);
  if (!m) { m = new Map(); store.set(analysis, m); }
  return m;
};

// Parçanın takma kaydı. blind: ad ve aile kapalı (doğrulama için "ad gizli" kip), rol yok.
export function mateFor(analysis, part, { families = null, blind = false } = {}) {
  const cache = cacheOf(mateCache, analysis);
  const key = `${part.id}|${blind ? 1 : 0}|${familyKey(families)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const board = analysis.board;
  const gc = cacheOf(geomCache, analysis);
  let geom = gc.get(part.id);
  if (!geom) { geom = geomMate(analysis, part, board); gc.set(part.id, geom); }
  const mate = Object.freeze(mergeMate({
    part, board, name: blind ? null : nameHints(part.name), family: blind ? null : familyOf(part.name, families), geom,
    shape: shapeMate(part, board),
  }));
  cache.set(key, mate);
  return mate;
}

// Kartın yön aranan parçaları için takma kayıtları: Map(partId → Mate). Seçim adlara göre yapılır; ad gizli kipte de aynı
// küme sınıflandırılır.
export function classifyBoard(analysis, { families = null, blind = false } = {}) {
  const out = new Map();
  if (!analysis?.board) return out;
  for (const p of analysis.parts || []) {
    if (p.isBoard || p.id === analysis.board.partId) continue;
    if (needsMate(p, families)) out.set(p.id, mateFor(analysis, p, { families, blind }));
  }
  return out;
}

const DIR_LABEL = { '+Z': 'üst', '-Z': 'alt', '-X': '−X', '+X': '+X', '-Y': '−Y', '+Y': '+Y' };
const SOURCE_LABEL = { user: 'seçim', name: 'ad', geom: 'geometri', family: 'aile', shape: 'biçim' };

export const dirLabel = (dir) => DIR_LABEL[dir] || 'belirsiz';

// "<yön> · <kaynak>"; düşük güvende kaynak yerine "tahmin", yön yoksa "belirsiz".
export function mateLabel(mate) {
  if (!mate || !mate.dir) return 'belirsiz';
  return `${dirLabel(mate.dir)} · ${mate.conf === 'low' ? 'tahmin' : SOURCE_LABEL[mate.source] || ''}`;
}

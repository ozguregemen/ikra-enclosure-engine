/**
 * Çentik dolgu dili (V2.12): IP'siz kutuda üstten açık port çentiğinin açıklık üstünde kalan kısmını kapaktan inen bir dil
 * doldurur; kutuda boşluk kalmaz (spec docs/superpowers/specs/2026-12-06-lid-notch-tab-design.md). Saf hesaplar: tasarım
 * (design.js) planı çağırır, katı model (cad-worker.js) dili kurar.
 */

/** Dil yüksekliği ya da genişliği bundan azsa dil eklenmez (V: tasarım tercihi, kaynakla doğrulanmadı) */
export const TAB_MIN = 1;
/** Dil iç duvar yüzünden kapak boşluğu + bu kadar içeri uzar: arkasından geçen kapak diline gömülür (lipSolid emb ile aynı) */
export const TAB_EMBED = 0.3;

const EPS = 1e-6;

/** Portun açıklık üst kenarı: açık çentikte açıklığın gerçek üstü, açık pencerede pah dahil üst, kapalı portta parça + pay */
function openingTop(q, cutoutClearanceZ) {
  if (q.enabled && q.cut !== false) return q.style === 'notch' ? q.pathTop : q.zHi + (q.roof || 0);
  return q.z1 + cutoutClearanceZ;
}

/**
 * Çentikli her port için kapaktan inen dolgu dili.
 * Genişlik [a0 + fit, a1 − fit] (duvar boyu ekseni pt.along); normal yönde dış düzlemden iç düzlemin fit + TAB_EMBED
 * içine; düşeyde açıklığın üst kenarından (pathTop) kapağa (cavTop). Aynı duvarda aralığı dile giren başka portun
 * açıklığı dilin altını kendi üst kenarına yükseltir (dil komşu konnektörün üstüne inmez).
 * @returns {{ tabs: object[], skipped: object[] }}
 */
export function planNotchTabs(ports, { fit, cavTop, cutoutClearanceZ, seal = false }) {
  const tabs = [];
  const skipped = [];
  if (seal) return { tabs, skipped };
  for (const pt of ports || []) {
    if (!pt || !pt.enabled || pt.cut === false || pt.style !== 'notch') continue;
    if (!Number.isFinite(pt.a0) || !Number.isFinite(pt.a1)) continue;
    const al = pt.along;
    const ax = pt.axis;
    const u0 = pt.a0 + fit;
    const u1 = pt.a1 - fit;
    let bottom = pt.pathTop;
    let raisedBy = null;
    for (const q of ports) {
      if (q === pt || !q || q.side !== pt.side || !Number.isFinite(q.a0) || !Number.isFinite(q.a1)) continue;
      if (!(q.a0 < u1 - EPS && q.a1 > u0 + EPS)) continue;
      const top = openingTop(q, cutoutClearanceZ);
      if (Number.isFinite(top) && top > bottom + EPS) { bottom = top; raisedBy = q.name; }
    }
    const w = u1 - u0;
    const h = cavTop - bottom;
    if (!(w >= TAB_MIN - EPS) || !(h >= TAB_MIN - EPS)) {
      skipped.push({ key: pt.key, name: pt.name, side: pt.side, w, h });
      continue;
    }
    const nIn = pt.inner - pt.dir * (fit + TAB_EMBED);
    const min = [0, 0, bottom];
    const max = [0, 0, cavTop];
    min[al] = u0; max[al] = u1;
    min[ax] = Math.min(nIn, pt.outerPlane); max[ax] = Math.max(nIn, pt.outerPlane);
    tabs.push({ key: pt.key, name: pt.name, partId: pt.partId, side: pt.side, axis: ax, along: al, dir: pt.dir, min, max, w, h, zNotch: pt.zLo, raisedBy });
  }
  return { tabs, skipped };
}

/**
 * Kapak dili dolgu dilinin arkasında kesilir: her dilin [min + overlap, max − overlap] aralığı aynı kenardaki çubuklardan
 * çıkarılır. Enjeksiyonda overlap > 0 (birleşim kalın kesit olurdu, K1): uçlarda overlap kadar bindirme kalır, dil ve dolgu
 * dili kaynaşık kalır. CNC'de overlap < 0 (−(freze çapı + pay)): dil, dolgu dilinin iki yanında freze geçecek kadar açılır.
 * minLen'den kısa parça atılır. Çubuğun duvar boyu ekseni: ±X kenarında 1, ±Y kenarında 0.
 */
export function trimLipBehindTabs(lipBars, tabs, { overlap, minLen }) {
  const out = [];
  for (const b of lipBars || []) {
    const ax = b.side === '+X' || b.side === '-X' ? 1 : 0;
    const cuts = (tabs || []).filter((t) => t.side === b.side)
      .map((t) => [t.min[ax] + overlap, t.max[ax] - overlap])
      .filter(([c0, c1]) => c1 > c0 + EPS)
      .sort((p, q) => p[0] - q[0]);
    let pieces = [[b.min[ax], b.max[ax]]];
    let touched = false;
    for (const [c0, c1] of cuts) {
      const next = [];
      for (const [p0, p1] of pieces) {
        if (c1 <= p0 + EPS || c0 >= p1 - EPS) { next.push([p0, p1]); continue; }
        touched = true;
        if (c0 > p0 + EPS) next.push([p0, c0]);
        if (c1 < p1 - EPS) next.push([c1, p1]);
      }
      pieces = next;
    }
    // Kesimin dokunmadığı çubuk olduğu gibi kalır (planlayıcının kendi kısa parça kararı değişmez)
    if (!touched) { out.push(b); continue; }
    for (const [p0, p1] of pieces) {
      if (p1 - p0 < minLen - EPS) continue;
      const min = [...b.min];
      const max = [...b.max];
      min[ax] = p0; max[ax] = p1;
      out.push({ ...b, min, max });
    }
  }
  return out;
}

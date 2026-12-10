/*
 * Yüz contası O-ring seçimi (saf; three.js'siz). Kaynaklar:
 *   [M1][M31] Parker ORD 5700 §4 ve "Face Type Seals": dış basınçta (yağmur, su jeti, daldırma) halka kanalın İÇ duvarına
 *             oturur; kanal iç çapı ≈ O-ring iç çapı (+%1); gerilme en çok %5.
 *   [M33]     ISO 3601-1 B sınıfı (Ek A.4) iç çap toleransı: t = ±(0,009 · ID^0,95 + 0,11) mm.
 *   [M32]     Parker malzeme sayfaları (NBR, EPDM, silikon): sıcaklık sınırları ve dış ortam dayanımı.
 * Kanal duvar üstündedir; orta çizgisi L × W, r radyüslü yuvarlatılmış dikdörtgen (design.js grooveGeom). Halka iç duvarı
 * sarar: iç duvarın çevresi P, eşdeğer kanal çapı D = P / π, anma gerilmesi s = D / ID − 1. Seçilen ölçü, toleransın en
 * büyük halkasında bile gerilen (D / (ID + t) − 1 ≥ 0) ve anma gerilmesi en büyük gerilmeyi aşmayan en büyük iç çaptır:
 * her halka iç duvarı sarar (gevşemez), gerilme olabildiğince az kalır. Gerilmenin kesiti inceltmesi hesaba katılmaz.
 */

/** ISO 3601-1 B sınıfı (Ek A.4) iç çap toleransı katsayıları: t = a · ID^exp + b (mm) */
export const ORING_TOL = Object.freeze({ a: 0.009, exp: 0.95, b: 0.11 });
/** Statik contada en büyük anma gerilmesi (Parker) */
const MAX_STRETCH = 0.05;

/** En büyük anma gerilmesi (oran): tablodaki max_stretch, yoksa Parker'ın %5'i */
export function oringMaxStretch(table) {
  return Number.isFinite(table?.max_stretch) ? table.max_stretch : MAX_STRETCH;
}

/** İç çap toleransı ± (mm) */
export function oringIdTol(id, tol = ORING_TOL) {
  return tol.a * id ** tol.exp + tol.b;
}

/** Ölçü listesi (sayı ya da { from, to, step } aralığı) → artan, tekil iç çaplar (0,01 mm'ye yuvarlı) */
export function expandIds(list) {
  const out = new Set();
  for (const it of Array.isArray(list) ? list : []) {
    if (typeof it === 'number') {
      if (it > 0) out.add(Math.round(it * 100) / 100);
      continue;
    }
    const { from, to, step } = it || {};
    if (!(from > 0 && to >= from && step > 0)) continue;
    const n = Math.floor((to - from) / step + 1e-9);
    for (let i = 0; i <= n; i++) out.add(Math.round((from + i * step) * 100) / 100);
  }
  return [...out].sort((a, b) => a - b);
}

/** Kanal iç duvarının çevresi: orta çizgi L × W, radyüs r; kanal genişliği width. İç köşe radyüsü r − w/2 (eksi ise keskin) */
export function grooveInnerPerimeter({ L, W, r, width }) {
  const d = width / 2;
  const ri = Math.max(r - d, 0);
  return 2 * (L - 2 * d + W - 2 * d) - 8 * ri + 2 * Math.PI * ri;
}

/**
 * Standart O-ring seçimi. table: rules/orings.json ({ sizes: { '1.5': [...] }, max_stretch, id_tolerance }).
 * Dönüş: { id, cs, grooveD, stretch, stretchMin, stretchMax, tol, maxStretch } (gerilmeler oran, tol ± mm; maxStretch
 * seçimin sınırı) ya da uygun ölçü yoksa null.
 */
export function selectOring({ cs, innerPerimeter, table }) {
  const list = table?.sizes?.[String(cs)];
  if (!list || !(innerPerimeter > 0)) return null;
  const tolK = { ...ORING_TOL, ...(table.id_tolerance || {}) };
  const maxS = oringMaxStretch(table);
  const D = innerPerimeter / Math.PI;
  const ids = expandIds(list);
  // Büyükten küçüğe: toleranslı en büyük halkada gerilen ilk ölçü, geçerli ölçülerin en büyüğüdür (en az gerilme).
  // Onun anma gerilmesi sınırı aşıyorsa daha küçük ölçüler daha çok gerilir: uygun ölçü yok.
  for (let i = ids.length - 1; i >= 0; i--) {
    const id = ids[i];
    const tol = oringIdTol(id, tolK);
    if (D / (id + tol) - 1 < 0) continue;
    const stretch = D / id - 1;
    if (stretch > maxS + 1e-12) return null;
    return { id, cs, grooveD: D, stretch, stretchMin: D / (id + tol) - 1, stretchMax: D / Math.max(id - tol, 1e-9) - 1, tol, maxStretch: maxS };
  }
  return null;
}

/**
 * Malzeme: listede sırayla ilk uyan (dış ortamda yalnız dış ortama dayanıklılar; en yüksek çalışma sıcaklığı üst sınırı
 * aşmaz, V2.20: en düşük çalışma sıcaklığı alt sınırın altında kalmaz), fits: true. Hiçbiri uymazsa ortama uygunlar (yoksa
 * tümü) içinden sıcaklık aşımı en küçük olan (yalnız üst sınır aşılıyorsa eskisi gibi üst sınırı en yüksek olan; eşitlikte
 * üst sınırı yüksek olan), fits: false ve reason: 'env' (listede ortama dayanıklı malzeme yok) ya da 'temp' (sıcaklık
 * aralığı hiçbirine uymuyor).
 */
export function selectOringMaterial({ outdoor, tempMax, tempMin = null, materials }) {
  const list = Array.isArray(materials) ? materials : [];
  const env = list.filter((m) => !outdoor || m.outdoor);
  const short = (m) => Math.max(0, Number.isFinite(tempMax) ? tempMax - m.t_max : 0) + Math.max(0, Number.isFinite(tempMin) ? m.t_min - tempMin : 0);
  const hit = env.find((m) => short(m) <= 0);
  if (hit) return { ...hit, fits: true };
  const pool = env.length ? env : list;
  if (!pool.length) return null;
  const best = pool.reduce((a, b) => (short(b) < short(a) - 1e-9 || (Math.abs(short(b) - short(a)) <= 1e-9 && b.t_max > a.t_max) ? b : a));
  return { ...best, fits: false, reason: env.length ? 'temp' : 'env' };
}

/**
 * Tasarımdaki O-ring halkası (3B görünüm, montaj STEP'i ve montaj paftası aynı halkayı kullanır): seçilen ölçünün kesiti,
 * halkanın oturduğu kanal (sealing.seat; enjeksiyonda çekme açısıyla kaymış) ve malzeme kimliği. Kordon yedek yolunda ya da
 * contasız kutuda null.
 */
export function sealRingOf(d) {
  const o = d?.sealing?.oring;
  const groove = d?.sealing?.seat || d?.geometry?.groove;
  if (!o || !groove || !d.geometry?.center || !Number.isFinite(d.z?.cavTop)) return null;
  return { ...oringRing({ center: d.geometry.center, groove, cavTop: d.z.cavTop, cs: o.cs }), materialId: o.materialId };
}

/**
 * Port kapaklarının O-ring halkaları (3B görünüm ve montaj aynı halkayı kullanır), d.geometry.covers sırasıyla. Halka kapağın
 * iç yüzündeki kanalda, duvar düzlemindedir: oringRing kuralıyla kanalın iç duvarını sarar (L, W duvar boyunca ve düşeyde),
 * tüp merkezi oturma düzleminden dışa (kanal derinliği − cs/2). Kapak başına { id, face, cx, cy, z (dünya merkezi), L, W, r,
 * cs, materialId, plane: { axis (duvar normali ekseni), n (tüp merkezinin o eksendeki koordinatı) } }; kordon yedek yolunda null.
 */
export function coverRingsOf(d) {
  const sc = d?.sealing?.covers || [];
  return (d?.geometry?.covers || []).map((cv) => {
    const s = sc.find((c) => c.id === cv.id);
    const o = s?.oring;
    const g = s?.groove;
    if (!o || !g) return null;
    const n = cv.seat + cv.dir * (g.depth - o.cs / 2);
    const c = [0, 0, g.zc];
    c[cv.along] = g.ac;
    c[cv.axis] = n;
    return {
      id: cv.id, face: cv.face, cx: c[0], cy: c[1], z: c[2],
      L: g.L - g.width + o.cs, W: g.W - g.width + o.cs, r: Math.max(g.r - g.width / 2, 0) + o.cs / 2, cs: o.cs,
      materialId: o.materialId, plane: { axis: cv.axis, n },
    };
  });
}

/** 3B halka: orta çizgisi kanal iç duvarından cs/2 dışarıda (iç duvarı sarar), tüp merkezi kanal tabanının cs/2 üstünde */
export function oringRing({ center, groove, cavTop, cs }) {
  const d = groove.width / 2;
  return {
    cx: center[0], cy: center[1], z: cavTop - groove.depth + cs / 2,
    L: groove.L - groove.width + cs, W: groove.W - groove.width + cs,
    r: Math.max(groove.r - d, 0) + cs / 2, cs,
  };
}

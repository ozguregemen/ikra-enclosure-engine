/*
 * IP port sızdırmazlığı (V2.9): port başına sızdırmazlık yolu, karşı fiş zarfı, FDM'de pahlı açıklık,
 * O-ring'li vidalı port kapağının yerleşimi, vidası ve oturma düzlemi. Saf fonksiyonlardır (three.js'siz).
 * Kaynaklar docs/KAYNAKLAR.md'de: USB-IF fiş zarfı, Parker yüz contası [M1] (iç köşe radyüsü ≥ 3 × kesit),
 * kanal ile vida deliği arası ≥ 0,5 × d (V), sızdırmazlık pulu ölçüleri (V).
 */

/** Sızdırmazlık yolları: IP67 panel parçası, kablo rakoru, vidalı kapak, açık */
export const SEAL_PATHS = Object.freeze(['panel', 'gland', 'cover', 'open']);
export const SEAL_PATH_LABEL = Object.freeze({
  panel: 'Panel parçası (IP67)', gland: 'Kablo rakoru', cover: 'Vidalı kapak', open: 'Açık (sızdırmaz değil)',
});
/** Sızdırmazlık pulu dış çapı: ISO 7089 d2 (vekil ölçü, V); kalınlık 1,0 mm (V) */
export const SEAL_WASHER_D2 = Object.freeze({ M2: 5, 'M2.5': 6, M3: 7, M4: 9, M5: 10 });
const SEAL_WASHER_S = 1.0;

// Bileşen adı eşlemeleri (büyük/küçük harf duyarsız). SMA yalnızca ayrı sözcük olarak: diyot kılıfı D_SMA ve TVS SMAJ… değil.
const DIODE_RE = /^D_SM[ABC](_|$)/i;
const SMA_RE = /(^|[^a-z0-9])(rp-?)?sma([^a-z]|$)/i;
const RPSMA_RE = /(^|[^a-z0-9])rp-?sma([^a-z]|$)/i;
const RF_RE = new RegExp(`${SMA_RE.source}|bnc|(^|[^a-z0-9])m12([^0-9]|$)`, 'i');
const CABLE_RE = /terminal|phoenix|jst|molex|xt-?30|xt-?60/i;
const XT_RE = /xt-?(30|60)/i;

/** Varsayılan yol bileşen adından: RF → panel, kabloyla bağlanan → rakor, diğerleri → kapak */
export function defaultSealPath(name) {
  const n = String(name || '');
  if (DIODE_RE.test(n)) return 'cover';
  if (RF_RE.test(n)) return 'panel';
  if (CABLE_RE.test(n)) return 'gland';
  return 'cover';
}

/** Portun yolu: kullanıcının seçimi (portOverrides, anahtar partId|kenar) geçerliyse o, yoksa varsayılan */
export function sealPathOf(port, overrides) {
  const s = overrides?.get?.(port.key)?.seal;
  return SEAL_PATHS.includes(s) ? s : defaultSealPath(port.name);
}

/** Yolun kütüphane parçası: panel → IP67 SMA / RP-SMA (diğer konnektörlerde yok), rakor → M12 (XT güç konnektöründe M16) */
export function panelTypeFor(name, path) {
  const n = String(name || '');
  if (path === 'gland') return { type: 'gland', size: XT_RE.test(n) ? 'M16' : 'M12' };
  if (path !== 'panel' || DIODE_RE.test(n)) return null;
  if (RPSMA_RE.test(n)) return { type: 'rpsma-bh-ip67' };
  if (SMA_RE.test(n)) return { type: 'sma-bh-ip67' };
  return null;
}

/**
 * Karşı fişin gövde zarfı: önce kullanıcının girdiği fiş ölçüsü (plugW × plugH), yoksa plugs.json tablosu.
 * reach: fişin kavranabileceği en büyük derinlik (satırın değeri, yoksa tablonun reach_max'ı, tablo yoksa 5 mm).
 */
export function plugEnvelope(name, ov, plugs) {
  const reach0 = Number.isFinite(plugs?.reach_max) ? plugs.reach_max : 5;
  const w = Number(ov?.plugW);
  const h = Number(ov?.plugH);
  if (w > 0 && h > 0) return { id: 'user', w, h, reach: reach0, source: 'kullanıcı' };
  for (const t of plugs?.types || []) {
    let re = null;
    try { re = new RegExp(t.match, 'i'); } catch { re = null; }
    if (re && re.test(String(name || ''))) {
      return { id: t.id, w: t.w, h: t.h, reach: Number.isFinite(t.reach) ? t.reach : reach0, source: t.source || '' };
    }
  }
  return null;
}

/** Zarfı port ayarına çevirir (adjustedSection biçimi): zarfın uzun kenarı kesitin uzun kenarına paralel */
export function plugAdjust(secW, secH, env) {
  const big = Math.max(env.w, env.h);
  const small = Math.min(env.w, env.h);
  const wide = secW >= secH;
  return { pad: 0, plugW: wide ? big : small, plugH: wide ? small : big, plugDu: 0, plugDz: 0 };
}

/** FDM'de geniş açıklığın üst köşelerine 45° yukarı pah: düz kalan köprü en çok maxBridge */
export function roofOpening(width, maxBridge = 10) {
  const c = Math.max(0, (width - maxBridge) / 2);
  // Pahlıda düz köprü tam olarak maxBridge (kayan nokta artığı FDM-BRIDGE sınırını aşmasın)
  return { c, flat: c > 0 ? maxBridge : width };
}

/** Açıklık profili (duvar yerel a, z; saat yönünün tersine): pah varsa 6, yoksa 4 köşe */
export function roofProfile({ a0, a1, z0, z1, roof = 0 }) {
  if (!(roof > 0)) return [[a0, z0], [a1, z0], [a1, z1], [a0, z1]];
  return [[a0, z0], [a1, z0], [a1, z1], [a1 - roof, z1 + roof], [a0 + roof, z1 + roof], [a0, z1]];
}

const EPS = 1e-6;
const distToBox = (pa, pz, b) => Math.hypot(pa - Math.max(b.a0, Math.min(pa, b.a1)), pz - Math.max(b.z0, Math.min(pz, b.z1)));

/**
 * Port kapağı yerleşimi (duvar yerel koordinatı: a duvar boyunca, z yükseklik).
 * opens: kapağın örttüğü açıklıklar; w: kanal genişliği; land: yan pay; cs: O-ring kesiti; holeD: gövde ve kapak deliklerinin
 * büyüğü; screwD: vida çapı; webMin: açıklık ile delik arası en az et. mode 'side': vidalar açıklığın iki yanında, 'vertical':
 * üstünde ve altında. Kanalın iç duvarı açıklığı en az land, vida deliklerini en az 0,5·d kadar etle saran, köşe radyüsü
 * 3·cs olan yuvarlatılmış dikdörtgendir (iç duvar = merkez kutusu ⊕ R olduğundan koşul kutuya uzaklıkla denetlenir).
 */
export function coverLayout({ opens, w, land, cs, holeD, screwD, webMin, mode = 'side', pitchMax = Infinity }) {
  const rS = holeD / 2 + 0.5 * screwD;
  const R = 3 * cs;
  const e = holeD / 2 + webMin;
  const U = {
    a0: Math.min(...opens.map((o) => o.a0)), a1: Math.max(...opens.map((o) => o.a1)),
    z0: Math.min(...opens.map((o) => o.z0)), z1: Math.max(...opens.map((o) => o.z1)),
  };
  let screws;
  let pitch;
  if (mode === 'vertical') {
    const a = (U.a0 + U.a1) / 2;
    screws = [{ a, z: U.z0 - e }, { a, z: U.z1 + e }];
    pitch = screws[1].z - screws[0].z;
  } else {
    const z = (U.z0 + U.z1) / 2;
    screws = [{ a: U.a0 - e, z }, { a: U.a1 + e, z }];
    // Ara vida adayları: a'ya göre sıralı ardışık açıklıklar arasında delik + iki yan et sığan boşlukların ortası
    const sorted = [...opens].sort((p, q) => p.a0 - q.a0);
    const cands = [];
    let reach = sorted[0].a1;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].a0 - reach >= holeD + 2 * webMin - 1e-9) cands.push((reach + sorted[i].a0) / 2);
      reach = Math.max(reach, sorted[i].a1);
    }
    const gaps = () => {
      const as = screws.map((s) => s.a).sort((x, y) => x - y);
      return as.slice(1).map((v, i) => ({ lo: as[i], hi: v }));
    };
    // Sınırı aşan aralıklardan adayı olan en büyüğüne, ortasına en yakın aday eklenir; aday kalmayınca durulur
    for (;;) {
      const over = gaps().filter((g) => g.hi - g.lo > pitchMax + 1e-9)
        .map((g) => ({ ...g, inside: cands.filter((c) => c > g.lo + 1e-9 && c < g.hi - 1e-9) }))
        .filter((g) => g.inside.length)
        .sort((p, q) => (q.hi - q.lo) - (p.hi - p.lo));
      if (!over.length) break;
      const g = over[0];
      const mid = (g.lo + g.hi) / 2;
      const best = g.inside.reduce((b, c) => (Math.abs(c - mid) < Math.abs(b - mid) ? c : b));
      cands.splice(cands.indexOf(best), 1);
      screws.push({ a: best, z });
    }
    screws.sort((p, q) => p.a - q.a);
    pitch = Math.max(...gaps().map((g) => g.hi - g.lo));
  }
  // İç kanal duvarının kutusu: açıklıklar ⊕ land ve vida daireleri ⊕ rS; kenarı 2R'den kısaysa ortadan 2R'ye
  let I = {
    a0: Math.min(...opens.map((o) => o.a0 - land), ...screws.map((s) => s.a - rS)),
    a1: Math.max(...opens.map((o) => o.a1 + land), ...screws.map((s) => s.a + rS)),
    z0: Math.min(...opens.map((o) => o.z0 - land), ...screws.map((s) => s.z - rS)),
    z1: Math.max(...opens.map((o) => o.z1 + land), ...screws.map((s) => s.z + rS)),
  };
  if (I.a1 - I.a0 < 2 * R) { const c = (I.a0 + I.a1) / 2; I.a0 = c - R; I.a1 = c + R; }
  if (I.z1 - I.z0 < 2 * R) { const c = (I.z0 + I.z1) / 2; I.z0 = c - R; I.z1 = c + R; }
  const fits = (b) => {
    const core = { a0: b.a0 + R, a1: b.a1 - R, z0: b.z0 + R, z1: b.z1 - R };
    for (const o of opens) {
      for (const [qa, qz] of [[o.a0, o.z0], [o.a1, o.z0], [o.a1, o.z1], [o.a0, o.z1]]) if (distToBox(qa, qz, core) > R - land + EPS) return false;
    }
    return screws.every((s) => distToBox(s.a, s.z, core) <= R - rS + EPS);
  };
  for (let k = 0; k < 400 && !fits(I); k++) I = { a0: I.a0 - 0.05, a1: I.a1 + 0.05, z0: I.z0 - 0.05, z1: I.z1 + 0.05 };
  const g = w + land;
  return {
    screws,
    inner: { ...I, R },
    center: { ac: (I.a0 + I.a1) / 2, zc: (I.z0 + I.z1) / 2, L: I.a1 - I.a0 + w, W: I.z1 - I.z0 + w, r: R + w / 2 },
    rect: { a0: I.a0 - g, a1: I.a1 + g, z0: I.z0 - g, z1: I.z1 + g, r: R + g },
    pitch,
    pitchOk: pitch <= pitchMax + 1e-9,
  };
}

/** Birbirine binen ya da arası gap'ten az kalan dikdörtgenlerin grupları (geçişli; indeks listeleri) */
export function mergeGroups(rects, gap = 2) {
  const parent = rects.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const close = (p, q) => p.a0 < q.a1 + gap && q.a0 < p.a1 + gap && p.z0 < q.z1 + gap && q.z0 < p.z1 + gap;
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) if (close(rects[i], rects[j])) parent[find(j)] = find(i);
  }
  const groups = new Map();
  rects.forEach((_, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(i);
  });
  return [...groups.values()];
}

/** Standart boylardan, delik derinliğine sığan en uzun vidayı seçer. */
export function pickLength(lengths, grip, depthAvail, minEngage) {
  const maxL = grip + depthAvail - 0.3;
  const fit = lengths.filter((L) => L <= maxL + 1e-9);
  const L = fit.length ? fit[fit.length - 1] : null;
  const engagement = L ? L - grip : 0;
  const next = lengths.find((len) => len > maxL + 1e-9) ?? null;
  return { L, engagement, ok: L !== null && engagement >= minEngage - 1e-9, next };
}

const SIZE_ORDER = ['M5', 'M4', 'M3', 'M2.5', 'M2'];

function fastenerTry({ size, wall, T, process, screws, lengths, heatSet, rules, countersunk = false }) {
  const row = (screws || []).find((r) => r.size === size);
  if (!row) return null;
  // Havşa başlı vida kapaktaki havşaya gömülür: pul yok, boy (başla birlikte) kapağın dış yüzünden ölçülür
  const s = countersunk ? 0 : SEAL_WASHER_S;
  const washer = countersunk ? null : { d1: row.clearance, d2: SEAL_WASHER_D2[size] ?? Math.round(row.d * 2.2), s };
  if (process === 'cnc') {
    // Kılavuz: diş boyu ≥ max(1,5; thread_engagement_d)·d ve ete sığar; vida ucu iç yüzü geçmez (pickLength −0,3)
    const need = Math.max(1.5, Number(rules?.thread_engagement_d) || 0) * row.d;
    if (need > wall + 1e-9) return null;
    const pk = pickLength(lengths, T + s, wall, need);
    if (!pk.ok) return null;
    return { ok: true, size, d: row.d, kind: 'tapped', insert: null, L: pk.L, engagement: pk.engagement, clearance: row.clearance,
      wallHole: row.tap_drill, holeD: Math.max(row.clearance, row.tap_drill), washer };
  }
  // Isıyla gömülen insert: boyu ete sığan en uzun varyant (eşitlikte kısa seri); tutunma ≥ 0,7·L (holeFeature kuralı)
  const vs = (heatSet?.sizes?.[size]?.variants || []).filter((v) => v.L <= wall + 1e-9);
  if (!vs.length) return null;
  const maxL = Math.max(...vs.map((v) => v.L));
  const ins = vs.filter((v) => v.L === maxL).sort((a, b) => (b.short ? 1 : 0) - (a.short ? 1 : 0))[0];
  const pk = pickLength(lengths, T + s, wall, 0.7 * ins.L);
  if (!pk.ok) return null;
  return { ok: true, size, d: row.d, kind: 'insert', insert: { ...ins }, L: pk.L, engagement: pk.engagement, clearance: row.clearance,
    wallHole: ins.hole, holeD: Math.max(row.clearance, ins.hole), washer };
}

/**
 * Port kapağının vidası: kutu kapağı vidasının boyutundan M2'ye inerek ilk uyan. FDM/enjeksiyon ısıyla gömülen insert
 * (L ≤ et), CNC kılavuz. Boy: pickLength(standart boylar, T + pul, et, en az tutunma). Hiçbiri olmazsa needWall: başarılı
 * olan en küçük et (0,1 mm adım, en çok +5 mm) ya da null. Kapak kalınlığı ete bağlıysa (kutu kapağı kalınlığı = et) tOf(et)
 * o etteki kalınlığı verir; yoksa aynı T ile aranır. countersunk: havşa başlı vida (pul yok, washer null; tutunma T'den).
 */
export function coverFasteners({ lidSize, wall, T, process, screws, lengths, heatSet, rules, tOf = null, countersunk = false }) {
  const start = SIZE_ORDER.indexOf(lidSize);
  const sizes = SIZE_ORDER.slice(start >= 0 ? start : SIZE_ORDER.indexOf('M3'));
  const attempt = (wl, t) => {
    for (const size of sizes) {
      const r = fastenerTry({ size, wall: wl, T: t, process, screws, lengths, heatSet, rules, countersunk });
      if (r) return r;
    }
    return null;
  };
  const r = attempt(wall, T);
  if (r) return r;
  for (let k = 1; k <= 50; k++) {
    const wl = Math.round((wall + k * 0.1) * 10) / 10;
    if (attempt(wl, typeof tOf === 'function' ? tOf(wl) : T)) return { ok: false, needWall: wl };
  }
  return { ok: false, needWall: null };
}

/** Kapağın oturma düzlemi: kapağın alt kenarındaki dış yüz (enjeksiyonda dış yüz (z − z0)·tanδ kadar dışa eğik) */
export function coverSeatPlane({ outerPlane, dir, z0, zc0, ta }) {
  return outerPlane + dir * Math.max(0, zc0 - z0) * (ta || 0);
}

const COVER_MODES = ['side', 'vertical'];
const boxesHit = (p, q) => p.a0 < q.a1 && q.a0 < p.a1 && p.z0 < q.z1 && q.z0 < p.z1;

/**
 * Port kapakları (Spec §4.3). ctx: { ports, frames, groove: { width, depth }, land, cs, T, z0, cavTop, rOut, wall, fastener,
 * webMin, ta, pitchMax, avoid }.
 * - ports: kapaklı portlar { key, name, side, a0, a1, zLo, zTop } (açıklık dikdörtgeni, dünya koordinatı; a duvar boyunca).
 * - frames[side]: { axis, along, dir, outerPlane, inner, aMin, aMax } (aMin/aMax: kavitenin duvar boyunca sınırları).
 * - avoid[side]: aynı duvarda kapaksız açıklıklar { a0, a1, z0, z1 }; kapak bunlara 0,5 mm'den yaklaşmaz.
 * Sınırlar: duvar boyunca kavite sınırından rOut + 0,5 içeride (kapak ve gövdedeki burçları iç köşeye ve dik duvara
 * girmez), alt kenar z0 + 0,5, üst kenar cavTop − 0,5. Her port önce yan vidalarla, olmazsa üst/alt vidalarla yerleşir;
 * arası 2 mm'den az kalan kapaklar birleşip yeniden yerleşir. İki düzen de sınıra takılırsa fails: neden, yalnızca duvar
 * üstüne taşan düzen varsa 'top' (needTop: en az gereken üst boşluk artışı), yoksa üst/alt düzenin ilk nedeni.
 * Dönüş: { covers, holes (panel.holes biçimi, gövdede), seats (yalnız ta > 0: dikey oturma cebi), fails }.
 */
export function planCovers(ctx) {
  const { ports = [], frames = {}, groove, land, cs, T, z0, cavTop, rOut, wall, fastener, webMin, ta = 0, pitchMax = Infinity, avoid = {} } = ctx;
  const covers = [];
  const holes = [];
  const seats = [];
  const fails = [];
  const sides = [...new Set(ports.map((p) => p.side))];
  for (const side of sides) {
    const fr = frames[side];
    if (!fr) continue;
    const list = ports.filter((p) => p.side === side).map((p) => ({ key: p.key, name: p.name, open: { a0: p.a0, a1: p.a1, z0: p.zLo, z1: p.zTop } }));
    const lim = { a0: fr.aMin + rOut + 0.5, a1: fr.aMax - rOut - 0.5, z0: z0 + 0.5, z1: cavTop - 0.5 };
    const av = (avoid[side] || []).map((q) => ({ a0: q.a0 - 0.5, a1: q.a1 + 0.5, z0: q.z0 - 0.5, z1: q.z1 + 0.5 }));
    const violations = (r) => {
      const v = [];
      if (r.a0 < lim.a0 - EPS || r.a1 > lim.a1 + EPS) v.push('edge');
      if (r.z0 < lim.z0 - EPS) v.push('floor');
      if (r.z1 > lim.z1 + EPS) v.push('top');
      if (av.some((q) => boxesHit(r, q))) v.push('overlap');
      return v;
    };
    const place = (group) => {
      const opens = group.map((g) => g.open);
      const tries = COVER_MODES.map((mode) => {
        const L = coverLayout({ opens, w: groove.width, land, cs, holeD: fastener.holeD, screwD: fastener.d, webMin, mode, pitchMax });
        return { mode, L, v: violations(L.rect) };
      });
      const ok = tries.find((t) => !t.v.length);
      if (ok) return { ok: true, mode: ok.mode, L: ok.L };
      const tops = tries.filter((t) => t.v.length === 1 && t.v[0] === 'top').map((t) => t.L.rect.z1 - lim.z1);
      const needTop = tops.length ? Math.min(...tops) : null;
      // Birleştirme denetimi başarısız yerleşimde yan düzenin dikdörtgeniyle yapılır
      return { ok: false, mode: tries[0].mode, L: tries[0].L, reason: needTop !== null ? 'top' : tries[1].v[0], needTop };
    };
    let groups = list.map((g) => [g]);
    let placed = groups.map(place);
    for (let k = 0; k < list.length; k++) {
      const mg = mergeGroups(placed.map((pl) => pl.L.rect), 2);
      if (mg.length === groups.length) break;
      groups = mg.map((idx) => idx.flatMap((i) => groups[i]));
      placed = groups.map(place);
    }
    groups.forEach((g, i) => {
      const pl = placed[i];
      const keys = g.map((q) => q.key);
      if (!pl.ok) {
        fails.push({ ports: keys, face: side, reason: pl.reason, needTop: pl.needTop });
        return;
      }
      const L = pl.L;
      const seat = coverSeatPlane({ outerPlane: fr.outerPlane, dir: fr.dir, z0, zc0: L.rect.z0, ta });
      const opens = g.map((q) => q.open);
      covers.push({
        id: `cover${covers.length + 1}`, face: side, axis: fr.axis, along: fr.along, dir: fr.dir, ports: keys,
        names: [...new Set(g.map((q) => q.name))].join(', '),
        open: { a0: Math.min(...opens.map((o) => o.a0)), a1: Math.max(...opens.map((o) => o.a1)), z0: Math.min(...opens.map((o) => o.z0)), z1: Math.max(...opens.map((o) => o.z1)) },
        rect: L.rect, inner: L.inner, center: L.center, seat, T, mode: pl.mode, screws: L.screws, pitch: L.pitch, pitchOk: L.pitchOk,
      });
      // Gövde deliği: oturma düzleminin (ya da iç yüzün) 1 mm dışından kaviteye; enjeksiyonda eğik dış yüz payı eklenir
      for (const s of L.screws) {
        const p = [0, 0, 0];
        p[fr.along] = s.a;
        p[2] = s.z;
        p[fr.axis] = Math.min(fr.inner, seat) - 1;
        holes.push({ part: 'base', axis: fr.axis, p, len: wall + 2 + (cavTop - z0) * ta, r: fastener.wallHole / 2, flat: null });
      }
      if (ta > 0) seats.push({ axis: fr.axis, along: fr.along, dir: fr.dir, seat, rect: L.rect, depth: (L.rect.z1 - z0) * ta + 0.5 });
    });
  }
  return { covers, holes, seats, fails };
}

/**
 * Port kapağı gövdesi (cad-worker coverSolid girdisi): planCovers kapağından düz plaka, iç yüzünde (oturma düzleminde) O-ring
 * kanalı halkası ve vida geçiş delikleri. groove: { width, depth } (kutunun kanal kesiti); clearance: kapaktaki geçiş deliği
 * çapı; countersink: havşa başlı vidada { dTop, depth } (dış yüzde 90° havşa) ya da null.
 * n aralıkları küçükten büyüğe: plaka seat…seat + dir·T, kanal seat…seat + dir·depth; out: dış yüzün düzlemi (seat + dir·T).
 */
export function coverBody(cover, groove, clearance, countersink = null) {
  const { axis, along, dir, seat, T, rect, inner, screws } = cover;
  const span = (a, b) => [Math.min(a, b), Math.max(a, b)];
  const [n0, n1] = span(seat, seat + dir * T);
  const [g0, g1] = span(seat, seat + dir * groove.depth);
  const L = inner.a1 - inner.a0;
  const W = inner.z1 - inner.z0;
  const w = groove.width;
  return {
    axis, along, dir, seat, out: seat + dir * T, n0, n1,
    plate: { ac: (rect.a0 + rect.a1) / 2, zc: (rect.z0 + rect.z1) / 2, L: rect.a1 - rect.a0, W: rect.z1 - rect.z0, r: rect.r },
    groove: { inner: { L, W, r: inner.R }, outer: { L: L + 2 * w, W: W + 2 * w, r: inner.R + w }, n0: g0, n1: g1 },
    holes: screws.map((s) => ({ a: s.a, z: s.z, r: clearance / 2, csk: countersink ? { dTop: countersink.dTop, depth: countersink.depth } : null })),
  };
}

/** Kapakların duvardaki dikdörtgenleri (panel ve sabitleme port bağlamı biçiminde: açıklık yerine kapak) */
export function coverRects(covers = []) {
  return covers.map((cv) => ({ enabled: true, side: cv.face, a0: cv.rect.a0, a1: cv.rect.a1, zLo: cv.rect.z0, zHi: cv.rect.z1, name: 'Port kapağı' }));
}

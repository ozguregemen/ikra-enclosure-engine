/*
 * Kapak sıkıştırması (V2.11, spec 2026-12-05-ip-port-usage §4.6; docs/IP65-LITERATUR.md §3.2).
 *
 * Kapak kenarı iki vida arasında iki ucu ankastre bir kiriş gibi eğilir: δ = q·p⁴ / (384·E·I). Aralığın ortasında
 * conta statik bandın altına inmemelidir: δ ≤ d·(ε_nom − ε_min). Buradan iki vida arası en büyük aralık
 *   p_max = ⌊(384 · E · I · d · (ε_nom − ε_min) / q)^(1/4)⌋
 * q: O-ring'in birim boydaki tepkisi (Lindley), elastomer modülü Shore A sertliğinden (Gent). I = b·t³/12: kenar şeridi
 * (b = et kalınlığı, t = kapak kalınlığı); kapağın iç kısmının katkısı sayılmaz, ihtiyatlıdır.
 */

/** Modülü bilinmeyen kapak malzemesinde kullanılan en esnek bilinen değer (FDM PETG, PP), MPa (B) */
export const LID_E_FALLBACK = 1500;

/** Elastomer Young modülü (MPa), Shore A sertliğinden (Gent bağıntısı) */
export function gentModulus(shoreA) {
  const S = Number(shoreA);
  return (0.0981 * (56 + 7.62336 * S)) / (0.137505 * (254 - 2.54 * S));
}

/** O-ring'in birim boydaki sıkıştırma tepkisi (N/mm), Lindley: q = E·d·(1,25·ε^1,5 + 50·ε^6) */
export function lindleyLoad(Es, d, eps) {
  return Es * d * (1.25 * eps ** 1.5 + 50 * eps ** 6);
}

/**
 * İki sıkıştırma noktası (vida) arası en büyük aralık (mm, aşağı yuvarlanır).
 * E: kapak malzemesinin çekme modülü (MPa); b: kenar şeridi eni (et kalınlığı); t: kapak kalınlığı; d: kesit çapı;
 * eps: anma sıkışması; epsMin: statik bandın alt sınırı; shore: O-ring sertliği (Shore A). Girdi geçersizse 0.
 */
export function clampPitchMax({ E, b, t, d, eps, epsMin = 0.1, shore = 70 }) {
  const q = lindleyLoad(gentModulus(shore), d, eps);
  const I = (b * t ** 3) / 12;
  const delta = d * (eps - epsMin);
  if (!(E > 0) || !(I > 0) || !(q > 0) || !(delta > 0)) return 0;
  return Math.floor((((384 * E * I * delta) / q) ** 0.25) + 1e-9);
}

/** Kapak malzemesinin modülü: kural dosyasındaki tensile_modulus_mpa; yoksa LID_E_FALLBACK (assumed: true) */
export function lidModulus(rules) {
  const E = Number(rules?.tensile_modulus_mpa);
  return E > 0 ? { E, assumed: false } : { E: LID_E_FALLBACK, assumed: true };
}

/**
 * Kapalı (IP) kutunun iç sıcaklık artışı (°C), spec §4.8: ısı yalnız duvarlardan çıkar. AutomationDirect bağıntısı
 * ΔT(°F) = 4,08·Q/A(ft²) + 1,1'in metrik karşılığı ΔT(°C) ≈ 0,21·Q/A(m²) + 0,6. Q: ısı yükü (W), A: dış yüzey alanı (m²).
 */
export function thermalRise(Q, A) {
  return (0.21 * Q) / A + 0.6;
}

/** thermalRise'ın tersi: ΔT artışta Q'yu atmak için gereken dış yüzey alanı (m²); ΔT ≤ 0,6 °C ise sonsuz */
export function areaForRise(Q, dT) {
  return dT > 0.6 ? (0.21 * Q) / (dT - 0.6) : Infinity;
}

/**
 * Bir kenarda iki köşe vidası arasına kenar vidası noktaları (spec §4.6). a0, a1: conta yolu boyunca köşe vidalarının
 * izdüşümleri (kenar koordinatına çevrilmiş sanal uçlar); pMax: en büyük aralık; minSep: uçlara ve noktalar arasına en az
 * uzaklık; blocked: [alt, üst] açık engel aralıkları (alt ve üst uç serbesttir).
 * 1) a1 − a0 ≤ pMax ise nokta yok. 2) n = ⌈(a1 − a0)/pMax⌉ − 1 eşit aralıklı nokta hepsi serbestse onlar. 3) Değilse açgözlü:
 * her adımda (önceki + minSep, önceki + pMax] içindeki en uzak serbest nokta; yoksa sonraki serbest noktaya atlanır ve o
 * aralık ihlal kalır. Dönüş: { spots, maxGap, ok: maxGap ≤ pMax }.
 */
export function planEdgeSpots({ a0, a1, pMax, minSep = 0, blocked = [] }) {
  const span = a1 - a0;
  const result = (spots) => {
    const pts = [a0, ...spots, a1];
    let maxGap = 0;
    for (let i = 1; i < pts.length; i++) maxGap = Math.max(maxGap, pts[i] - pts[i - 1]);
    return { spots, maxGap, ok: maxGap <= pMax + 1e-9 };
  };
  if (!(pMax > 0) || !(span > pMax + 1e-9)) return result([]);
  const EPS = 1e-9;
  // Uçlara minSep: uç bölgeleri de engel aralığıdır
  const iv = [[-Infinity, a0 + minSep], [a1 - minSep, Infinity], ...blocked.filter((r) => Array.isArray(r) && r[1] > r[0])];
  const free = (s) => Number.isFinite(s) && !iv.some(([lo, hi]) => s > lo + EPS && s < hi - EPS);
  const n = Math.ceil(span / pMax - EPS) - 1;
  const eq = Array.from({ length: n }, (_, i) => a0 + (span * (i + 1)) / (n + 1));
  if (eq.every(free)) return result(eq);
  const spots = [];
  let prev = a0;
  for (let guard = 0; guard < 1000 && a1 - prev > pMax + EPS; guard++) {
    const L = prev + minSep;
    const U = prev + pMax;
    // (L, U] içindeki en uzak serbest nokta: U ya da bir engelin alt ucu
    const inWin = [U, ...iv.map(([lo]) => lo)].filter((s) => s > L + EPS && s <= U + EPS && free(s));
    let s = inWin.length ? Math.max(...inWin) : null;
    if (s === null) {
      // Pencerede yer yok: U'dan sonraki ilk serbest nokta (bir engelin üst ucu); aralık ihlal kalır
      const next = iv.map(([, hi]) => hi).filter((h) => h > U + EPS && free(h));
      s = next.length ? Math.min(...next) : null;
      if (s === null) break;
    }
    spots.push(s);
    prev = s;
  }
  return result(spots);
}

/*
 * Geçmeli kapak (snap-fit, V2.3): kapaktan inen konsol kanca kolları ve gövde duvarındaki kanca pencereleri.
 * DIN klipsinin esnek dili (mount.js) de izin verilen uzamayı buradan alır. Saf hesap modülüdür: DOM'a ya da CAD
 * çekirdeğine bağımlı değildir; katı model cad-worker.js'te (snapArms, snapWindows) kurulur.
 *
 * Bağıntılar ve sınırlar (anahtarlar docs/KAYNAKLAR.md):
 *  - Bayer, Snap-Fit Joints for Plastics [K19]: kalınlığı kökten uca h → h/2 doğrusal incelen dikdörtgen kol (tasarım
 *    tipi 2, "mümkün olduğunca kullanılmalı"): y = 1,09·ε·l²/h; sabit kesitli kol (tip 1): y = 0,67·ε·l²/h. Örnekte giriş
 *    açısı 30°. Kök radyüsü: R/h ≈ 0,6'dan sonra gerilme yığılması pek azalmaz ama kalın kesit çöküntü yapar (uzlaşma);
 *    hiçbir yerde 0,015 in (0,38 mm) altında olmamalı. Kol eğme kuvveti P = b·h²·Es·ε/(6·l) (Tablo 1, dikdörtgen kesit;
 *    Es sekant modülü); takma kuvveti W = P·(μ + tan α)/(1 − μ·tan α), sökmede α yerine tutma yüzü açısı; sürtünme
 *    katsayıları Tablo 3 (plastik–çelik; aynı plastik çiftinde çarpanla yüksek, iki farklı plastikte eşit ya da biraz düşük).
 *  - Bayer ATI 1119 [K21]: bir kez takılan geçmede izin verilen uzama (Tablo 1, 23 °C); sık sökülüp takılan geçmede bu
 *    değerin ≈ %60'ı. Tabloda olmayan malzemede yarı kristal ≈ akma uzaması, amorf ≈ akma uzamasının %70'i, cam elyaflı
 *    ≈ kopma uzamasının %50'si. l/h < 5'te kayma şekil değiştirmesi ihmal edilemez.
 *  - Fictiv [F23]: Z yönünde basılan konsolda izin verilen gerilme/uzama %50 azaltılır; yakın geçme boşluğu 0,3 mm.
 *  - Hubs [F22]: FDM'de geçme boşluğu 0,5 mm; kök radyüsü ≥ 0,5 × kök kalınlığı; genişlik ≥ 5 mm; Z yönünde konsoldan
 *    kaçınılmalı; PLA gevrek, ABS / PETG / naylon tercih edilir.
 */

import { lidTubeDraft } from './treat.js';

const DEG = Math.PI / 180;
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const ceil05 = (v) => Math.ceil(v * 2 - 1e-9) / 2;
const floor05 = (v) => Math.floor(v * 2 + 1e-9) / 2;
const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const f = (v) => nf.format(Math.round(v * 100) / 100);

/**
 * İzin verilen geçme uzaması, % (23 °C, bir kez takılan geçme). src: 'ati1119' (Bayer ATI 1119 Tablo 1), 'bayer'
 * (Bayer kılavuzu Tablo 2), 'tds' (veri sayfasındaki akma uzamasından ATI 1119 kuralıyla), 'proxy' (lif takviyeli:
 * ATI 1119 cam elyaflı değerleri vekil), 'metal' (σy/E), 'none' (veri yok). verified: değer kaynağın kendisinden okundu mu.
 * avoid: geçme için önerilmeme nedeni.
 */
export const SNAP_STRAIN = {
  pp: { e: 6, src: 'ati1119', note: 'ATI 1119 Tablo 1: PP', verified: true },
  pom: { e: 6, src: 'ati1119', note: 'ATI 1119 Tablo 1: POM', verified: true },
  pomh: { e: 6, src: 'ati1119', note: 'ATI 1119 Tablo 1: POM', verified: true },
  uhmw: { e: 8, src: 'ati1119', note: 'ATI 1119 Tablo 1: PE', verified: true },
  pa6: { e: 4, src: 'ati1119', note: 'ATI 1119 Tablo 1: PA kuru (koşullanmış ≈ %6)', verified: true },
  pa66: { e: 4, src: 'ati1119', note: 'ATI 1119 Tablo 1: PA kuru (koşullanmış ≈ %6)', verified: true },
  pa12: { e: 4, src: 'ati1119', note: 'ATI 1119 Tablo 1: PA kuru değeri', verified: true },
  pvc: { e: 2, src: 'ati1119', note: 'ATI 1119 Tablo 1: PVC', verified: true },
  abs: { e: 2.5, src: 'ati1119', note: 'ATI 1119 Tablo 1: ABS', verified: true },
  pc: { e: 4, src: 'ati1119', note: 'ATI 1119 Tablo 1: PC (Bayer kılavuzu Tablo 2 ile aynı)', verified: true },
  pcabs: { e: 2.5, src: 'bayer', note: 'Bayer kılavuzu Tablo 2: PC/ABS %2,5 (ATI 1119 %3; düşük olan)', verified: true },
  petg: { e: 3.5, src: 'tds', note: 'amorf: 0,7 × %5,1 akma uzaması (Prusament PETG, basılı numune, ISO 527-1)', verified: true },
  pei: { e: 4.2, src: 'tds', note: 'amorf: 0,7 × %6 akma uzaması (ULTEM 1000, ISO 527)', verified: true },
  pet: { e: 4, src: 'tds', note: 'yarı kristal: ≈ %4 akma uzaması (Ertalyte PET, ISO 527)', verified: true },
  asa: { e: 2.2, src: 'tds', note: 'amorf: 0,7 × %3,1 akma uzaması (Luran S 757R, ISO 527)', verified: false },
  peek: { e: 5, src: 'tds', note: 'yarı kristal: ≈ %5 akma uzaması (Victrex PEEK)', verified: false },
  pla: { e: 2, src: 'tds', note: 'amorf: 0,7 × %2,9 akma uzaması (Prusament PLA, basılı numune; GEHR PLA veri sayfası %5 verir, düşük olan)', verified: false,
    avoid: 'PLA gevrektir; geçme için ABS, PETG ya da naylon tercih edilir' },
  pacf: { e: 1.5, src: 'proxy', note: 'karbon elyaflı PA: ATI 1119 PA6-GF kuru %1,5 vekil değer', verified: false },
  petgcf: { e: 1.5, src: 'proxy', note: 'karbon elyaflı PETG: ATI 1119 cam elyaflı değerleri (%1,2–2) vekil', verified: false },
  pmma: { e: null, src: 'none', avoid: 'PMMA gevrek ve çentiğe duyarlıdır; geçme dili çatlar' },
  ptfe: { e: null, src: 'none', avoid: 'PTFE soğuk akar; geçme zamanla gevşer' },
  al6061: { e: 0.4, src: 'metal', note: 'σy/E = 276 MPa / 68,9 GPa (6061-T6)', verified: false, metal: true },
};
/** Veri bulunmayan malzemede tutucu başlangıç değeri, % */
export const SNAP_FALLBACK = 1;
/** Azaltma katsayıları: Z yönünde basılan kol (Fictiv), sık sökülüp takılan geçme (Bayer ATI 1119) */
export const SNAP_FACTOR = { fdmZ: 0.5, frequent: 0.6 };
export const SNAP_LEAD_DEG = 30;
export const SNAP_WIDTH = 8;
const TAN_LEAD = Math.tan(SNAP_LEAD_DEG * DEG);
/** Kanca tipi: tutma yüzü açısı (giriş ekseninden) ve sık sökme */
export const SNAP_RELEASE = {
  releasable: { beta: 45, frequent: true, label: 'Sökülebilir (45°)' },
  permanent: { beta: 90, frequent: false, label: 'Kalıcı (90°)' },
};
export const SNAP_COUNTS = ['auto', 2, 4];

/**
 * Sürtünme katsayısı μ, plastik–çelik kılavuz değerleri (Bayer kılavuzu Tablo 3 [K19]): [en az, en çok] ve aynı plastik
 * çiftindeki çarpan (tabloda verilmemişse null). Değerler hıza, basınca ve yüzey kalitesine bağlıdır.
 */
export const SNAP_FRICTION = {
  PTFE: { mu: [0.12, 0.22], same: null },
  'PE (sert)': { mu: [0.2, 0.25], same: 2 },
  PP: { mu: [0.25, 0.3], same: 1.5 },
  POM: { mu: [0.2, 0.35], same: 1.5 },
  PA: { mu: [0.3, 0.4], same: 1.5 },
  PBT: { mu: [0.35, 0.4], same: null },
  PS: { mu: [0.4, 0.5], same: 1.2 },
  SAN: { mu: [0.45, 0.55], same: null },
  PC: { mu: [0.45, 0.55], same: 1.2 },
  PMMA: { mu: [0.5, 0.6], same: 1.2 },
  ABS: { mu: [0.5, 0.65], same: 1.2 },
  'PE (esnek)': { mu: [0.55, 0.6], same: 1.2 },
  PVC: { mu: [0.55, 0.6], same: 1 },
};
/** Malzeme → Tablo 3 satırı. proxy: tabloda yok, en yakın ailenin satırı vekil (PET, PETG, PETG-CF ve PLA için polyester
 * PBT; PEI için amorf PC; PEEK ve karbon elyaflı PA için PA; ASA için ABS; PC/ABS için PC ve ABS satırlarının zarfı) */
export const SNAP_FRICTION_ROW = {
  pp: { rows: ['PP'] }, pom: { rows: ['POM'] }, pomh: { rows: ['POM'] }, uhmw: { rows: ['PE (sert)'] },
  pa6: { rows: ['PA'] }, pa66: { rows: ['PA'] }, pa12: { rows: ['PA'] }, pvc: { rows: ['PVC'] }, abs: { rows: ['ABS'] },
  pc: { rows: ['PC'] }, pmma: { rows: ['PMMA'] }, ptfe: { rows: ['PTFE'] },
  pacf: { rows: ['PA'], proxy: true }, asa: { rows: ['ABS'], proxy: true }, pcabs: { rows: ['PC', 'ABS'], proxy: true },
  petg: { rows: ['PBT'], proxy: true }, pet: { rows: ['PBT'], proxy: true }, petgcf: { rows: ['PBT'], proxy: true },
  pla: { rows: ['PBT'], proxy: true }, pei: { rows: ['PC'], proxy: true }, peek: { rows: ['PA'], proxy: true },
};

/**
 * Kanca kolunun (kapak malzemesi) gövde penceresi kenarında (gövde malzemesi) kayarkenki sürtünme aralığı. Bayer: aynı
 * plastikte katsayı genellikle yüksektir (Tablo 3 çarpanı); iki farklı plastikte tablodakine eşit ya da biraz düşüktür (iki
 * satırın zarfı alınır); plastik–metal çiftinde tablo zaten çelik üzerindedir. Kapak malzemesi tabloya bağlı değilse null.
 */
export function snapFriction(lidMat, baseMat) {
  const L = SNAP_FRICTION_ROW[lidMat];
  if (!L) return null;
  const B = SNAP_FRICTION_ROW[baseMat] || null;
  const env = (rows) => [Math.min(...rows.map((k) => SNAP_FRICTION[k].mu[0])), Math.max(...rows.map((k) => SNAP_FRICTION[k].mu[1]))];
  const sameRows = B && !L.proxy && !B.proxy && L.rows.length === B.rows.length && L.rows.every((k) => B.rows.includes(k));
  let mu = env(L.rows);
  let rows = [...L.rows];
  let proxy = !!L.proxy;
  let basis;
  if (baseMat === lidMat || sameRows) {
    const fs = L.rows.map((k) => SNAP_FRICTION[k].same);
    const same = fs.every((v) => Number.isFinite(v)) ? Math.max(...fs) : null;
    if (same) {
      mu = mu.map((v) => v * same);
      basis = `aynı plastik çifti × ${f(same)}`;
    } else basis = 'aynı plastik çifti: tabloda çarpan yok, sürtünme daha yüksek olabilir';
  } else if (B) {
    const be = env(B.rows);
    mu = [Math.min(mu[0], be[0]), Math.max(mu[1], be[1])];
    rows = [...new Set([...rows, ...B.rows])];
    proxy = proxy || !!B.proxy;
    basis = 'iki farklı plastik: iki satırın zarfı';
  } else basis = 'plastik–metal: tablo değeri (çelik üzerinde)';
  return { mu: mu.map(r2), rows, proxy, basis };
}

/** Kol eğme kuvveti P, N (Bayer Tablo 1, dikdörtgen kesit): P = b·h²·E·ε/(6·l); b, h (kök), l mm; E MPa; ε % (kökte) */
export function armForce(b, h, l, E, strainPct) {
  return (b * h * h * E * (strainPct / 100)) / (6 * l);
}
/** Takma (α giriş açısı) ya da sökme (α tutma yüzü açısı) kuvveti, N: W = P·(μ + tan α)/(1 − μ·tan α) (Bayer). Payda
 * sıfır ya da negatifse (μ·tan α ≥ 1, ör. 90° tutma yüzü) geçme kendiliğinden kilitlenir: Infinity. */
export function snapForce(P, mu, angleDeg) {
  if (angleDeg >= 89.9) return Infinity;
  const t = Math.tan(angleDeg * DEG);
  const den = 1 - mu * t;
  return den <= 1e-9 ? Infinity : (P * (mu + t)) / den;
}
/** Enjeksiyonda kolun duvar tarafı ve uç yüzlerinin çıkma açısı: kapaktan inen boru gibi kalıp derinliğine göre (treat.js
 * lidTubeDraft, en az 1°; Fictiv: geçme kollarında 1–2°). design.js kapak INJ-DRAFT limits.snap aynı formülü kullanır. */
const armDraftDeg = (lr, lidT, depth) => (lr.process === 'injection' ? lidTubeDraft(lidT, Math.max(0, depth), lr.draft_angle_min) : 0);

/** Malzemenin izin verilen geçme uzaması, % ve uygulanan azaltmalar */
export function snapAllow(material, { fdmZ = false, frequent = false } = {}) {
  const m = SNAP_STRAIN[material] || null;
  const known = !!m && Number.isFinite(m.e);
  const base = known ? m.e : SNAP_FALLBACK;
  const factors = [];
  if (fdmZ) factors.push({ key: 'fdmZ', v: SNAP_FACTOR.fdmZ, label: 'Z yönünde basılan kol × 0,5' });
  if (frequent) factors.push({ key: 'frequent', v: SNAP_FACTOR.frequent, label: 'sık sökülüp takılır × 0,6' });
  const allow = r2(factors.reduce((a, q) => a * q.v, base));
  return {
    material, base, allow, factors, known, src: m ? m.src : 'none', note: m?.note || 'malzeme verisi yok', verified: !!m?.verified,
    avoid: m?.avoid || null, metal: !!m?.metal,
  };
}

/** Konsol kolun kökündeki uzama, %: incelen (h → h/2) ya da sabit kesit; y sehim, h kök kalınlığı, l kol boyu (mm) */
export function armStrain(y, h, l, taper = true) {
  return (100 * y * h) / ((taper ? 1.09 : 0.67) * l * l);
}
/** Verilen sehim ve izin (%) için gereken en kısa kol boyu, mm */
export function armLength(y, h, allowPct, taper = true) {
  return Math.sqrt((100 * y * h) / ((taper ? 1.09 : 0.67) * allowPct));
}

/** Süreç ve kapak ölçülerinden kol kesiti ve kanca ölçüleri */
export function snapDims({ lr, lidT, wall, fit }) {
  const proc = lr.process;
  const nz = lr.process_params?.nozzle_diameter || 0.4;
  const taper = proc !== 'cnc';
  // FDM: uçta en az iki çizgi (h/2 ≥ 2 × nozul); CNC: sabit kesit; enjeksiyon: kapak etinin ~%70'i (çöküntü yapmasın)
  const h = proc === 'fdm' ? r2(Math.max(1.6, 4 * nz)) : proc === 'cnc' ? r2(Math.max(1.5, lr.min_wall || 1.5)) : r1(Math.max(1.2, 0.7 * lidT));
  const hTip = taper ? r2(h / 2) : h;
  // Kök radyüsü 0,5·h (Hubs ≥ 0,5·t; Bayer R/h 0,6 ile kalın kesit arasında uzlaşma), en az 0,4 mm (Bayer ≥ 0,38 mm)
  const R = r2(Math.max(0.5 * h, 0.4));
  // Geçme boşluğu: FDM 0,5 mm (Hubs), diğer süreçler 0,3 mm (Fictiv)
  const cs = proc === 'fdm' ? 0.5 : 0.3;
  const ct = r2(Math.min(Math.max(fit, 0.1), cs));
  const land = proc === 'fdm' ? 0.4 : 0.3;
  const eMax = r1(Math.max(0, wall - 0.5));
  const eT = Math.min(proc === 'fdm' ? r1(Math.max(0.8, 2 * nz)) : 0.6, eMax);
  const eMin = proc === 'fdm' ? r1(Math.max(0.5, nz)) : 0.4;
  return { proc, taper, h, hTip, R, cs, ct, land, eT, eMin, eMax, b: SNAP_WIDTH, nz };
}

const overlapXY = (a, b, m = 0) => a.min[0] < b.max[0] + m && a.max[0] > b.min[0] - m && a.min[1] < b.max[1] + m && a.max[1] > b.min[1] - m;

/**
 * Geçme kancası planı. ctx: { spec: { release, count }, rules (gövde), lr (kapak), cav, wall, lidT, fit, cavTop, floorTop,
 * sideRects, ports, blockers [{box,name}] (altında kalınacak: bileşen, PCB, kart desteği), hard [{box,name}] (kesişemez:
 * kapak baskısı, ışık borusu), panelHoles, seal, toolD, toolL, cutR, gap, minBridge }
 * Dönüş: { arms, windows, lipCuts, checks, info }
 */
export function planSnap(ctx) {
  const { lr, rules, cav, wall, lidT, fit, cavTop, floorTop, sideRects, ports = [], blockers = [], hard = [], panelHoles = [], seal = null } = ctx;
  const spec = { release: 'releasable', count: 'auto', ...(ctx.spec || {}) };
  const gap = ctx.gap ?? 0.3;
  const minBridge = ctx.minBridge ?? 1.5;
  const out = { arms: [], windows: [], lipCuts: [], checks: [], info: null };
  const add = (level, text, fix, rule, meta = {}) => out.checks.push({ level, text, fix: fix || null, rule, ...meta });
  const release = SNAP_RELEASE[spec.release] ? spec.release : 'releasable';
  const rel = SNAP_RELEASE[release];
  const D = snapDims({ lr, lidT, wall, fit });
  const fdm = D.proc === 'fdm';
  const al = snapAllow(lr.material, { fdmZ: fdm, frequent: rel.frequent });
  const corner = { key: 'lidMode', value: 'corner', label: 'Köşe vidaları' };
  const lidMeta = { part: 'lid' };

  if (seal) {
    add('error', `${seal.label} ile geçmeli kapak olmaz: kanca pencereleri duvarı deler, contayı sıkıştıracak kapak vidası da yoktur.`,
      corner, 'LID-SNAP-IP', { cat: 'ip' });
  }
  if (al.metal) {
    add('error', `${lr.label} kapakta esnek geçme kancası yapılamaz (elastik uzama ≈ %${f(al.base)}, ${al.note}): kapak vidalarla bağlanmalı.`,
      corner, 'LID-SNAP-MATERIAL', { ...lidMeta, measured: al.base, limit: 1, op: '>=', unit: '%' });
    out.info = { count: 0, wanted: 0, release, beta: rel.beta, allow: al, dims: D };
    return out;
  }
  if (al.avoid) {
    add('warn', `${lr.label} geçme kancası için önerilmez: ${al.avoid}.${al.known ? ` Hesap %${f(al.base)} ile yapıldı (${al.note}).` : ` Malzeme verisi yok; hesap tutucu %${f(SNAP_FALLBACK)} ile yapıldı.`}`,
      null, 'LID-SNAP-MATERIAL', lidMeta);
  } else if (al.src === 'proxy') {
    add('info', `${lr.label} için izin verilen uzama vekil değerle alındı (%${f(al.base)}: ${al.note}); lif takviyeli malzemede kanca ilk parçada denenmeli.`,
      null, 'LID-SNAP-MATERIAL', lidMeta);
  }
  if (D.eMax < D.eMin - 1e-9) {
    add('error', `Et kalınlığı ${f(wall)} mm: kanca dişi duvar penceresine en az ${f(D.eMin)} mm girmeli ve duvarın dışına taşmamalı (dişi ≤ et − 0,5 mm).`,
      { key: 'wall', value: r1(D.eMin + 0.5), label: `${f(r1(D.eMin + 0.5))} mm uygula` }, 'LID-SNAP-PLACE', { measured: wall, limit: r1(D.eMin + 0.5), op: '>=', unit: 'mm' });
    out.info = { count: 0, wanted: 0, release, beta: rel.beta, allow: al, dims: D };
    return out;
  }

  const k = D.taper ? 1.09 : 0.67;
  // Kullanılabilir düşey yer Hv (kol kökünden kol ucuna) için kol ve kanca ölçüleri: kanca çıkıntısı e en büyükten başlayıp
  // izin verilen uzama sağlanana kadar küçülür; kol boyu gereken en kısa boydur (≥ 5·h, ATI 1119)
  const solve = (Hv) => {
    const draft = armDraftDeg(lr, lidT, Hv);
    const dr = draft > 0 ? r2(Math.max(0, Hv) * Math.tan(draft * DEG)) : 0;
    const g = r2(D.R + fit + 0.1 + dr); // kol dış yüzü–duvar: kök radyüsü ve kapak boşluğu sığsın
    const hRoot = r2(D.h + dr);
    const at = (e) => {
      const p = r2(g + e);
      const Lb = D.land + p / TAN_LEAD;
      const lReq = Math.sqrt((100 * e * hRoot) / (k * al.allow));
      const l = ceil05(Math.max(lReq, 5 * hRoot, 6));
      return { e, p, g, dr, draft, hRoot, Lb, lReq, l, H: l + Lb };
    };
    for (let e = D.eT; e >= D.eMin - 1e-9; e = r1(e - 0.1)) {
      const c = at(e);
      if (c.H <= Hv + 1e-9) return { ...c, fits: true };
    }
    const c = at(D.eMin);
    const l = floor05(Hv - c.Lb);
    return { ...c, l, H: l + c.Lb, fits: false };
  };

  const sides = sideRects.map((s) => {
    const nx = s.side[1] === 'X' ? 0 : 1;
    const ax = 1 - nx;
    const dir = s.side[0] === '+' ? 1 : -1;
    return { side: s.side, nx, ax, dir, wallLine: dir > 0 ? cav.max[nx] : cav.min[nx], uMin: s.min[ax], uMax: s.max[ax] };
  });
  const rect = (si, u0, u1, n0, n1) => {
    const min = [0, 0];
    const max = [0, 0];
    min[si.ax] = Math.min(u0, u1); max[si.ax] = Math.max(u0, u1);
    min[si.nx] = Math.min(n0, n1); max[si.nx] = Math.max(n0, n1);
    return { min, max };
  };
  const reachIn = D.R + fit + 0.1 + r2((cavTop - floorTop) * Math.tan(armDraftDeg(lr, lidT, cavTop - floorTop) * DEG)) + D.h + D.eT + gap; // kol + esneme yeri, duvardan içeri

  /** Kenarda uc konumunda kol: çakışma (hard) ya da kullanılabilir yer ve ölçüler */
  const evalAt = (si, uc) => {
    const u0 = uc - D.b / 2;
    const u1 = uc + D.b / 2;
    if (u0 < si.uMin + 0.5 - 1e-9 || u1 > si.uMax - 0.5 + 1e-9) return null;
    for (const pt of ports) {
      if (pt.enabled && pt.side === si.side && pt.a1 > u0 - D.cs - minBridge && pt.a0 < u1 + D.cs + minBridge) return { uc, conflict: `${pt.name} açıklığı` };
    }
    const fp = rect(si, u0 - gap, u1 + gap, si.wallLine - si.dir * reachIn, si.wallLine);
    for (const o of hard) if (overlapXY(fp, o.box)) return { uc, conflict: o.name };
    for (const ph of panelHoles) {
      if (ph.part === 'lid' && ph.axis === 2) {
        const c = { min: [ph.p[0] - ph.r, ph.p[1] - ph.r], max: [ph.p[0] + ph.r, ph.p[1] + ph.r] };
        if (overlapXY(fp, c, 1)) return { uc, conflict: 'kapaktaki panel deliği' };
      } else if (ph.part === 'base' && ph.axis === si.nx && Math.abs(ph.p[si.nx] - si.wallLine) < wall + 3) {
        const a = ph.p[si.ax];
        if (a + ph.r + minBridge > u0 - D.cs && a - ph.r - minBridge < u1 + D.cs) return { uc, conflict: 'duvardaki panel deliği', panelZ: ph.p[2], panelR: ph.r };
      }
    }
    let zMin = floorTop + gap;
    let who = 'taban';
    for (const o of blockers) {
      if (overlapXY(fp, o.box) && o.box.max[2] + gap > zMin) { zMin = o.box.max[2] + gap; who = o.name; }
    }
    const Hv = cavTop - zMin;
    const d = solve(Hv);
    if (d.l < 3) return { uc, conflict: `${who} (kol için ${f(Math.max(Hv, 0))} mm yer)`, Hv, who, room: true };
    return { uc, u0, u1, Hv, who, ...d, strain: armStrain(d.e, d.hRoot, d.l, D.taper) };
  };
  // Kanca çıkıntısı e için izin verilen uzamayı ve l/h ≥ 5'i sağlayan kol boyu ve kol + kanca için gereken düşey yer;
  // enjeksiyonda çıkma payı yere bağlı olduğundan sabit noktaya yineleyerek bulunur (solve ile aynı bağıntılar)
  const heightFor = (e) => {
    let H = 0;
    let l = 0;
    for (let i = 0; i < 4; i++) {
      const dr = r2(H * Math.tan(armDraftDeg(lr, lidT, H) * DEG));
      const hRoot = r2(D.h + dr);
      const p = r2(D.R + fit + 0.1 + dr + e);
      l = ceil05(Math.max(Math.sqrt((100 * e * hRoot) / (k * al.allow)), 5 * hRoot, 6));
      H = l + D.land + p / TAN_LEAD;
    }
    return { H: r2(H), l };
  };
  const Hmin = heightFor(D.eMin).H;

  /** Hedef konumların (kenar boyunun oranı) çevresinde en yakın uygun yer; uygun kol yoksa en az uzamalı kısa kol */
  const placeTargets = (si, targets) => {
    const lo = si.uMin + 0.5 + D.b / 2;
    const hi = si.uMax - 0.5 - D.b / 2;
    const placed = [];
    const fails = [];
    const room = []; // yalnızca düşey yer yetmediği için yerleşmeyen hedefler (üst boşluk artarsa yerleşir)
    if (hi < lo) { fails.push(`${si.side} kenarı kısa`); return { placed, fails, room }; }
    for (const tf of targets) {
      const ut = lo + (hi - lo) * tf;
      let best = null;
      let firstConflict = null;
      let bestRoom = null;
      for (let dd = 0; dd <= hi - lo + 1e-9; dd += 0.5) {
        for (const sg of dd === 0 ? [1] : [1, -1]) {
          const uc = ut + sg * dd;
          if (uc < lo - 1e-9 || uc > hi + 1e-9) continue;
          if (placed.some((q) => Math.abs(q.uc - uc) < D.b + 10)) continue;
          const c = evalAt(si, uc);
          if (!c) continue;
          if (c.conflict) {
            firstConflict = firstConflict || c.conflict;
            if (c.room && (!bestRoom || c.Hv > bestRoom.Hv + 1e-9)) bestRoom = c;
            continue;
          }
          if (c.fits) { best = c; break; }
          if (!best || c.strain < best.strain - 1e-9) best = c;
        }
        if (best?.fits) break;
      }
      if (best) placed.push({ ...best, si });
      else {
        fails.push(`${si.side}: ${firstConflict || 'yer yok'}`);
        if (bestRoom) room.push({ side: si.side, Hv: bestRoom.Hv, who: bestRoom.who });
      }
    }
    return { placed, fails, room };
  };
  /**
   * Bir kenara n kol (1: ortada; 2: kenarın 1/4 ve 3/4'ünde). Kenarda uygun kol varken uzaması ya da l/h oranı tutmayan
   * kısa kol konmaz (yer yetmeyen hedef sayılır); iki hedeften yalnız biri uygunsa tek kol kenarın ortasına en yakın uygun
   * yere alınır (kapak dengeli tutulsun). Hiçbir kol uygun değilse kısa kollar kalır: uzama / l/h uyarısı üst boşluk
   * düzeltmesini taşır, döngü uygular.
   */
  const placeSide = (si, n) => {
    const r = placeTargets(si, n === 1 ? [0.5] : [0.25, 0.75]);
    const fit = r.placed.filter((a) => a.fits);
    if (!fit.length || fit.length === n) return r;
    const short = r.placed.filter((a) => !a.fits);
    const fails = [...r.fails, ...short.map((a) => `${si.side}: ${a.who} (kol için ${f(a.Hv)} mm yer)`)];
    const room = [...r.room, ...short.map((a) => ({ side: si.side, Hv: a.Hv, who: a.who }))];
    if (n === 2 && fit.length === 1) {
      const c = placeTargets(si, [0.5]);
      if (c.placed.length === 1 && c.placed[0].fits) return { placed: c.placed, fails, room };
    }
    return { placed: fit, fails, room };
  };

  const byLen = [...sides].sort((a, b) => (b.uMax - b.uMin) - (a.uMax - a.uMin));
  const longSides = byLen[0] ? sides.filter((s) => s.nx === byLen[0].nx) : [];
  const shortSides = sides.filter((s) => !longSides.includes(s));
  const perSide = (si) => (spec.count === 'auto' ? (si.uMax - si.uMin >= 70 ? 2 : 1) : Math.max(1, Math.round(Number(spec.count) / 2)));
  const runPair = (pair) => {
    const res = pair.map((si) => ({ si, n: perSide(si), ...placeSide(si, perSide(si)) }));
    const arms = res.flatMap((r) => r.placed);
    return { arms, sides: pair.map((si) => si.side), wanted: res.reduce((a, r) => a + r.n, 0), fails: res.flatMap((r) => r.fails), room: res.flatMap((r) => r.room), over: arms.filter((a) => !a.fits).length };
  };
  const cands = [longSides, shortSides].filter((p) => p.length).map(runPair);
  // Önce yerleşen kol sayısı, sonra üst boşlukla yerleşebilecek hedef sayısı, sonra uzaması aşan kol sayısı
  const score = (c) => c.arms.length * 1000 + c.room.length * 10 - c.over;
  const pick = cands.reduce((a, c) => (!a || score(c) > score(a) ? c : a), null) || { arms: [], sides: [], wanted: 0, fails: [], room: [], over: 0 };
  // Yer yetmeyen hedefler için üst boşluk düzeltmesi: kol kartın ve bileşenlerin üstünde biter
  const roomFix = (() => {
    if (!pick.room.length || !Number.isFinite(ctx.topClearance)) return null;
    const extra = Math.ceil((Math.max(...pick.room.map((q) => Hmin - q.Hv)) + 0.05) * 10) / 10;
    if (!(extra > 0) || extra >= 40) return null;
    const v = r1(ctx.topClearance + extra);
    return { key: 'topClearance', value: v, label: `üst boşluğu ${f(v)} mm yap` };
  })();
  const roomTxt = roomFix ? ` Bileşen üstü boşluk ${f(roomFix.value)} mm olursa kanca kolları kartın ve bileşenlerin üstünde biter (kol ve kanca için ${f(Hmin)} mm düşey yer gerekir).` : '';

  const gapL = lr.process === 'cnc' ? r2((ctx.toolL || 3) + 0.2) : 1;
  for (const a of pick.arms) {
    const { si } = a;
    const tanB = rel.beta >= 89.9 ? Infinity : Math.tan(rel.beta * DEG);
    const zL = cavTop - a.l; // kanca sırtının (en büyük çıkıntı) üstü
    const zTip = zL - a.Lb;
    const nOut = si.wallLine - si.dir * a.g; // kolun duvar tarafı yüzü (kanca hizasında)
    // Pencere: üst kenar tutma yüzünün duvar iç yüzünü kestiği yükseklik + tutma boşluğu; alt kenar giriş rampasının
    // duvar iç yüzünü kestiği yükseklik − geçme boşluğu. CNC'de pencere freze çapından alçak olamaz.
    const zCatch = zL + (Number.isFinite(tanB) ? a.e / tanB : 0);
    const wTop = r2(zCatch + D.ct);
    let wBot = zL - D.land - a.e / TAN_LEAD - D.cs;
    if (rules.process === 'cnc' && ctx.toolD) wBot = Math.min(wBot, wTop - (ctx.toolD + 0.2));
    wBot = r2(Math.max(wBot, floorTop + 0.5));
    const a0 = r2(a.u0 - D.cs);
    const a1 = r2(a.u1 + D.cs);
    const inner = si.wallLine;
    const outerPlane = inner + si.dir * wall;
    const cutR = ctx.cutR ?? 0.5;
    const r = Math.max(0, Math.min(cutR, (a1 - a0) / 2 - 0.05, (wTop - wBot) / 2 - 0.05));
    const strain = r2(a.strain);
    out.arms.push({
      side: si.side, axis: si.nx, along: si.ax, dir: si.dir, u0: r2(a.u0), u1: r2(a.u1), wallLine: inner, nOut: r2(nOut),
      h: D.h, hRoot: a.hRoot, hTip: D.taper ? r2(D.h / 2) : D.h, dr: a.dr, draft: a.draft, R: D.R, taper: D.taper, b: D.b,
      zRoot: cavTop, zL: r2(zL), zTip: r2(zTip), zCatch: r2(zCatch), l: a.l, e: a.e, g: a.g, p: a.p, land: D.land, lead: SNAP_LEAD_DEG, beta: rel.beta,
      strain, allow: al.allow, fits: a.fits, Hv: r2(a.Hv), who: a.who, lReq: r2(a.lReq),
    });
    out.windows.push({
      axis: si.nx, along: si.ax, a0, a1, z0: wBot, z1: wTop, r: r2(r), side: si.side, kind: 'snap', outerPlane,
      n0: Math.min(inner - si.dir * 0.5, outerPlane + si.dir * 1), n1: Math.max(inner - si.dir * 0.5, outerPlane + si.dir * 1),
    });
    out.lipCuts.push({ side: si.side, along: si.ax, u0: r2(a.u0 - gapL), u1: r2(a.u1 + gapL) });
  }

  const arms = out.arms;
  const worst = arms.length ? arms.reduce((x, y) => (y.strain / y.allow > x.strain / x.allow ? y : x)) : null;
  out.info = {
    count: arms.length, wanted: pick.wanted, release, beta: rel.beta, label: rel.label, allow: al, dims: D, worst,
    sides: [...new Set(arms.map((a) => a.side))], fails: pick.fails,
  };
  // Takma ve sökme kuvveti (Bayer [K19]): her kolda P = b·h²·E·ε/(6·l) (kökteki uzamayla; incelen kolda da gerilmeyi kök
  // kesiti belirler), W = P·(μ + tan α)/(1 − μ·tan α); kollar birlikte geçtiği için toplam kolların toplamıdır. E kural
  // dosyasındaki çekme modülüdür (FDM'de basılı numune, verilmişse Z yönü); Bayer daha küçük olan sekant modülünü kullanır.
  const E = Number(lr.tensile_modulus_mpa);
  const fr = arms.length ? snapFriction(lr.material, rules.material) : null;
  if (arms.length && E > 0 && fr) {
    const per = arms.map((a) => {
      const P = armForce(a.b, a.hRoot, a.l, E, a.strain);
      return { P, win: fr.mu.map((m) => snapForce(P, m, SNAP_LEAD_DEG)), wout: fr.mu.map((m) => snapForce(P, m, rel.beta)) };
    });
    const sum = (key) => [0, 1].map((i) => per.reduce((s, q) => s + q[key][i], 0));
    const wout = sum('wout');
    const lock = !Number.isFinite(wout[1]);
    out.info.force = {
      E, src: lr.tensile_modulus_src || '', mu: fr.mu, rows: fr.rows, proxy: fr.proxy, basis: fr.basis,
      P: [r1(Math.min(...per.map((q) => q.P))), r1(Math.max(...per.map((q) => q.P)))], win: sum('win').map(r1),
      wout: lock ? null : wout.map(r1), lock, beta: rel.beta, n: arms.length,
      perWin: [r1(Math.min(...per.map((q) => q.win[0]))), r1(Math.max(...per.map((q) => q.win[1])))],
    };
  }

  // Yerleşim
  if (!arms.length) {
    add('warn', `Geçme kancası için yer bulunamadı (${pick.fails.join('; ') || 'kenar yok'}): kapak yalnızca dille konumlanır.${roomTxt}`,
      roomFix || corner, 'LID-SNAP-PLACE', { ...lidMeta, fixes: roomFix ? [roomFix, corner] : [corner] });
    return out;
  }
  if (arms.length < pick.wanted) {
    // Kancasız kenar kaldıysa uyarı (üst boşluk düzeltmesi döngüce uygulanır); her kenarda kanca varsa bilgi, düzeltme yalnızca öneri
    const bare = pick.sides.filter((sd) => !arms.some((a) => a.side === sd));
    const fx = roomFix && !bare.length ? { ...roomFix, auto: false } : roomFix;
    add(bare.length ? 'warn' : 'info', `İstenen ${pick.wanted} kancadan ${arms.length} tanesi yerleşti (${pick.fails.join('; ')}); ` +
      (bare.length ? `${bare.join(', ')} kenarında kanca yok, kapak orada kalkabilir.` : 'her kenarda en az bir kanca var.') + roomTxt,
      fx, 'LID-SNAP-PLACE', { ...lidMeta, measured: arms.length, limit: pick.wanted, op: '>=', unit: 'adet', ...(fx ? { fixes: bare.length ? [fx, corner] : [fx] } : {}) });
  } else {
    add('ok', `${arms.length} geçme kancası (${out.info.sides.join(', ')}), ${rel.label.toLocaleLowerCase('tr')}; gövde duvarında ${out.windows.length} pencere. Kapak dili kanca yanlarında kesildi.`,
      null, 'LID-SNAP-PLACE', { ...lidMeta, measured: arms.length, limit: pick.wanted, op: '>=', unit: 'adet' });
  }

  // Uzama (en kötü kol)
  const w = worst;
  const fac = al.factors.length ? ` × ${al.factors.map((q) => f(q.v)).join(' × ')}` : '';
  const basis = `${lr.label} %${f(al.base)}${fac}${al.verified ? '' : ', değer doğrulanmadı'}`;
  const sMeta = { ...lidMeta, measured: w.strain, limit: al.allow, op: '<=', unit: '%' };
  const dims = `${f(w.b)} mm × ${D.taper ? `${f(w.hRoot)}→${f(w.hTip)}` : f(w.hRoot)} mm × ${f(w.l)} mm`;
  // Yer yetmediği için kısa kalan kollar (uzama ya da l/h ≥ 5 sağlanamadı): üst boşluk artarsa tam boyla kurulur. Tek düzeltme
  // en çok yer isteyen kola göredir; uzama ve l/h uyarıları aynı düzeltmeyi taşır.
  const grows = arms.filter((a) => !a.fits).map((a) => {
    const hf = heightFor(a.e);
    return { a, ...hf, extra: Math.ceil((hf.H - a.Hv + 0.05) * 10) / 10 };
  });
  const grow = grows.length ? grows.reduce((x, y) => (y.extra > x.extra ? y : x)) : null;
  const growFix = grow && grow.extra > 0 && grow.extra < 40 && Number.isFinite(ctx.topClearance)
    ? { key: 'topClearance', value: r1(ctx.topClearance + grow.extra), label: `üst boşluğu ${f(r1(ctx.topClearance + grow.extra))} mm yap` } : null;
  if (w.strain > al.allow + 1e-6) {
    const gw = grows.find((q) => q.a === w) || { ...heightFor(w.e) };
    add('warn', `Geçme kancası kolunda (${dims}, kanca ${f(w.e)} mm) takarken uzama ≈ %${f(w.strain)}, izin ≈ %${f(al.allow)} (${basis}): kol kökünden çatlar ya da kalıcı eğilir. ` +
      `Kol ${f(gw.l)} mm olmalı; kol ve kanca için ${f(gw.H)} mm düşey yer gerekir, ${f(w.Hv)} mm var (${w.who}).`,
    growFix, 'LID-SNAP-STRAIN', growFix ? { ...sMeta, fixes: [growFix, corner] } : sMeta);
  } else {
    add('ok', `Kanca kolu ${dims}, kök radyüsü R${f(w.R)}, kanca ${f(w.e)} mm (giriş ${SNAP_LEAD_DEG}°, tutma ${rel.beta}°): takarken uzama ≈ %${f(w.strain)} ≤ %${f(al.allow)} (${basis}).`,
      null, 'LID-SNAP-STRAIN', sMeta);
  }
  const lh = Math.min(...arms.map((a) => a.l / a.hRoot));
  if (lh < 5 - 1e-6) {
    add('warn', `Kanca kolunun boy/kalınlık oranı ${f(lh)} < 5: kayma şekil değiştirmesi ihmal edilemez, gerçek uzama hesaplanandan büyüktür (Bayer ATI 1119).` +
      (growFix ? ` Bileşen üstü boşluk ${f(growFix.value)} mm olursa kol tam boyla (${f(grow.l)} mm) kurulur.` : ''),
    growFix, 'LID-SNAP-LH', { ...lidMeta, measured: r2(lh), limit: 5, op: '>=', unit: '', ...(growFix ? { fixes: [growFix, corner] } : {}) });
  }

  // Takma ve sökme kuvveti
  const F = out.info.force;
  const rng = (v) => (Math.abs(v[1] - v[0]) < 0.05 ? f(v[0]) : `${f(v[0])}–${f(v[1])}`);
  if (!F) {
    add('info', `Takma ve sökme kuvveti hesaplanmadı: ${!(E > 0) ? `${lr.label} kural dosyasında elastisite modülü (tensile_modulus_mpa) yok` : `${lr.label} için sürtünme katsayısı verisi yok`}.`,
      null, 'LID-SNAP-FORCE', lidMeta);
  } else {
    const outTxt = F.lock
      ? `kalıcı kanca (${rel.beta}° tutma yüzü) kendiliğinden kilitlenir (μ·tan ${rel.beta}° ≥ 1): kapak çekerek sökülemez, söküm için dişler pencereden içeri itilir`
      : `kapak düz çekilerek ≈ ${rng(F.wout)} N ile sökülür (${rel.beta}° tutma yüzü)`;
    add('info', `Takma kuvveti ≈ ${rng(F.win)} N (${F.n} kanca birlikte, kanca başına ${rng(F.perWin)} N, giriş ${SNAP_LEAD_DEG}°); ${outTxt}. ` +
      `Kol eğme kuvveti P = b·h²·E·ε/(6·l) ≈ ${rng(F.P)} N (E ${f(E)} MPa${F.src ? `: ${F.src}` : ''}); W = P·(μ + tan α)/(1 − μ·tan α), ` +
      `μ ${rng(F.mu)} (Bayer Tablo 3, ${F.rows.join(' ve ')}${F.proxy ? ' vekil' : ''}; ${F.basis}). Bayer sekant modülünü kullanır; ` +
      'veri sayfasındaki çekme modülü ondan büyük olduğundan kuvvetler üst tahmindir, ilk parçada denenmelidir.',
    null, 'LID-SNAP-FORCE', lidMeta);
  }

  // Süreç notları
  if (fdm) {
    add('info', `Kapak tablaya üst yüzüyle basıldığında kanca kolları Z yönünde yükselir ve katman ara yüzeyleri eğilmeyle zorlanır: izin verilen uzama yarıya indirildi (Fictiv), kol ${f(D.b)} mm geniş (≥ 5 mm), kök radyüsü R${f(D.R)} (≥ 0,5·h, Hubs).` +
      (rel.beta >= 89.9 ? ` Kalıcı kancanın 90° tutma yüzü baskıda ${f(w.p)} mm yatay çıkıntıdır, sarkabilir; 45° sökülebilir kanca desteksiz basılır.` : ''),
    null, 'LID-SNAP-FDM', lidMeta);
  }
  const notes = [];
  if (rules.process === 'cnc') notes.push(`gövdedeki ${out.windows.length} kanca penceresi duvarlardan yan bağlamayla işlenir (${out.info.sides.length} yan)`);
  if (rules.process === 'injection') notes.push('gövdedeki kanca pencereleri çekme yönüne dik: kalıpta yan maça (sürgü) ister');
  if (lr.process === 'injection') notes.push('kanca dişinin tutma yüzü kalıp açılma yönünde alt kesimdir: kapakta dişin üstünde geçiş penceresi (pass-through maça) ya da eğik itici gerekir (Ticona)');
  if (lr.process === 'cnc') notes.push('kanca dişinin tutma yüzü alttan işlenemez: yan bağlama gerekir; kök radyüsü köşe radyüslü frezeyle');
  if (notes.length) add('info', `Geçme kancası üretimi: ${notes.join('; ')}.`, null, 'LID-SNAP-PROCESS', lidMeta);
  return out;
}

/*
 * Panel elemanları (Toolbox › Panel elemanları · Paket D).
 * RF panel konnektörleri (D-delik), kablo rakorları, basınç dengeleme elemanı, ışık boruları, lastik ayaklar ve
 * veri sayfasından girilen özel delikler için yerleşim (otomatik ya da elle), çakışma ve kenar kontrolleri,
 * kalın duvarda yerel et inceltme (lamba), katı model delik tanımları, 3B görsel ve malzeme listesi.
 * computeDesign() içinden çağrılır; yalnızca sayı üretir.
 *
 * Konum: duvarda u = duvar boyunca kavite merkezinden (X ya da Y), v = gövde alt yüzünden yükseklik (Z);
 * kapakta u, v = kavite merkezinden X, Y. null = otomatik.
 */

import { pressHole, compHole } from './fits.js';
import { isConnectorName } from './ports.js';

const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const f = (v) => nf.format(Math.round(v * 100) / 100);
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const HEX_E = 2 / Math.sqrt(3); // altıgen: köşeden köşeye / anahtar ağzı
const GAP = 0.5; // mm: panel elemanı ile komşu geometri arası en az boşluk
const WALL_FACES = ['-Y', '+X', '+Y', '-X'];
const LED_RE = /(?:^|[^a-z])leds?(?:[^a-z]|$)|ws2812|sk6812|apa10[02]/i;
const PIGTAIL_LENGTHS = [50, 100, 150, 200, 300];

export const FACE_LABEL = { '-X': '−X duvarı', '+X': '+X duvarı', '-Y': '−Y duvarı', '+Y': '+Y duvarı', lid: 'kapak', bottom: 'taban', auto: 'LED üstü' };
export const isLedName = (name) => LED_RE.test(name || '');
export const holeText = (h) => (!h ? '' : h.shape === 'D' ? `D Ø${f(h.d)} × ${f(h.flat)}` : `Ø${f(h.d)}`);

/** Kütüphane tipi + seçim → ölçüler. spec: { size, custom: { d, flat, af, panelMax, inner, outer } } */
export function panelData(t, spec = {}) {
  if (!t) return null;
  const sizeKeys = t.sizes ? Object.keys(t.sizes) : [];
  const size = sizeKeys.length ? (t.sizes[spec.size] ? spec.size : (t.sizes[t.defaultSize] ? t.defaultSize : sizeKeys[0])) : null;
  const z = size ? t.sizes[size] : {};
  const c = t.kind === 'custom' ? { ...t.custom, ...(spec.custom || {}) } : null;
  const src = c || { ...t, ...z };
  let hole = null;
  if (c) hole = c.flat > 0 && c.flat < c.d - 0.05 ? { shape: 'D', d: c.d, flat: c.flat } : { shape: 'round', d: c.d };
  else if (typeof src.hole === 'number') hole = { shape: 'round', d: src.hole };
  else if (src.hole) hole = { ...src.hole };
  const af = src.af || null;
  // innerD (V2.20): içte kalan pul ya da somunun çapı (contalı ışık borusu); iç zarf en az bu kadar
  const e = Math.max(af ? af * HEX_E : hole ? hole.d + 3 : src.d || 0, src.innerD || 0);
  return {
    type: t, id: t.id, kind: t.kind, code: t.code, name: t.name, short: t.short, note: t.note, size, hole, af, e,
    eo: Math.max(e, src.outerD || 0), panelMax: src.panelMax ?? null, inner: src.inner ?? 0, outer: src.outer ?? 0,
    clamp: src.clamp || null, d: src.d ?? null, h: src.h ?? null, faces: t.faces || ['wall'], custom: c,
    // assembly: parça bir kablo takımının panel ucuysa takımın adı (malzeme listesinde tek satır); ip: parçanın IP sınıfı
    // (veri sayfasından; çift kodluysa dizi, ör. [66, 67])
    assembly: t.assembly || null, ip: t.ip ?? null,
    // Contalı geçiş (V2.20): seal 'gasket' (conta + somun; delik üreticinin ölçüsünde, sıkı geçme değil), panelMin: contanın
    // sıkıştığı en ince panel, head: dıştaki baş çapı, lengths: standart boylar (baş altından uca, küçükten büyüğe)
    seal: t.seal || null, panelMin: src.panelMin ?? null, innerD: src.innerD ?? null, head: src.head ?? null,
    lengths: Array.isArray(t.lengths) ? [...t.lengths].sort((a, b) => a - b) : null,
    // material / hardware (V2.20): parçanın malzemesi ve yanında gelen bağlantı elemanları (malzeme listesi satırı)
    material: t.material || null, hardware: t.hardware || null,
    // mates (RF, V2.19.1): kablonun karttaki ucunun takıldığı konnektör aileleri (ufl, sma, rpsma; design.js rfOutputFamily)
    mates: Array.isArray(t.mates) ? [...t.mates] : null,
  };
}

/**
 * Parçanın IP sınıfı kutunun seviyesini kapsıyor mu (V2.20, IEC 60529). partIp: 67 ya da çift kodlu [66, 67]; levelId: 'IP67'.
 * İlk rakam (toz) büyük ya da eşit olmalı. İkinci rakam 6'ya kadar birikimlidir (yüksek düşüğü kapsar); 7 ve 8 daldırmadır ve
 * su jetini (5, 6) kapsamaz, parça çift kodlu değilse. 8, 7'den ağırdır. Dönüş { ok, why }: why 'unrated' (sınıf yok), 'dust',
 * 'jet' (daldırma sınıfı jet seviyesinde), 'water' (rakam düşük)
 */
export function ipCovers(partIp, levelId) {
  const lv = /^IP(\d)(\d)/i.exec(String(levelId || ''));
  if (!lv) return { ok: true, why: null };
  const [nd, nw] = [Number(lv[1]), Number(lv[2])];
  const codes = [].concat(partIp ?? []).filter((v) => Number.isFinite(v) && v >= 0 && v < 100).map((v) => [Math.floor(v / 10), v % 10]);
  if (!codes.length) return { ok: false, why: 'unrated' };
  const water = (w) => (nw <= 6 ? w >= nw && w <= 6 : w >= nw);
  if (codes.some(([dd, w]) => dd >= nd && water(w))) return { ok: true, why: null };
  if (!codes.some(([dd]) => dd >= nd)) return { ok: false, why: 'dust' };
  return { ok: false, why: nw <= 6 && codes.some(([, w]) => w >= 7) ? 'jet' : 'water' };
}

/** RF konnektör ailesinin okunur adı (V2.19.1): "u.FL/IPEX MHF I konnektörü ya da SMA soketi" */
const MATE_TEXT = { ufl: 'u.FL/IPEX MHF I konnektörü', sma: 'SMA soketi', rpsma: 'RP-SMA soketi' };
export const rfMatesText = (mates) => (mates || []).map((m) => MATE_TEXT[m] || m).join(' ya da ') || 'RF konnektörü';

/** Kartın RF çıkışı aileleri (V2.19.2, design.js rfOutputFamily ile aynı) ve kart tarafı seçimindeki adları */
export const RF_FAMILIES = ['ufl', 'sma', 'rpsma'];
export const RF_FAMILY_LABEL = { ufl: 'u.FL / I-PEX MHF I', sma: 'SMA soketi', rpsma: 'RP-SMA soketi' };

/**
 * Kart tarafı seçimi (V2.19.2; panel parçasının rfBoard alanı, proje dosyası ve geri alma): { id, name, family } ya da null.
 * Kimlik (sayı ya da metin) ve ad gerekir; aile yalnız RF_FAMILIES'ten, başkası onaysız sayılır
 */
export function normRfBoard(v) {
  if (!v || typeof v !== 'object' || !['number', 'string'].includes(typeof v.id) || typeof v.name !== 'string' || !v.name) return null;
  return { id: v.id, name: v.name, family: RF_FAMILIES.includes(v.family) ? v.family : null };
}

/**
 * Bağlantı yoksa nedeni (V2.19.2; bulgu ve panel satırı metninde parantez içi). fail null: otomatikte adıyla tanınan boştaki
 * çıkış yok; elle seçimde (planPanel manualRfLink) seçilen parçaya göre
 */
export function rfUnlinkedWhy(fail, mates) {
  const m = rfMatesText(mates);
  if (!fail) return `adıyla tanınan boşta ${m} yok`;
  const n = fail.name;
  switch (fail.why) {
    case 'missing': return `elle seçilen ${n} bu kartta bulunamadı`;
    case 'used': return `elle seçilen ${n} başka bir panel konnektörüne bağlı`;
    case 'port': return `elle seçilen ${n} duvardan açılan bir port, kablo içeriden takılmaz`;
    case 'family': return `elle seçilen ${n} adından tanınmadı, ${m} olduğu onaylanmalı`;
    case 'mismatch': return `elle seçilen ${n} ${MATE_TEXT[fail.family] || fail.family}, kablonun karttaki ucu ${m}`;
    default: return `elle seçilen ${n} doğrulanmadı`;
  }
}

// Konnektörün referans harfleri (KiCad KLC ve IPC; mating.js DESIGNATOR_RE'nin konnektör olanları): J, P, X, CN, CON + numara
const CONN_REF_RE = /^(CON|CN|J|P|X)\d+(?=$|[_\s/-])/i;
// ports.js isConnectorName düğme ve anahtarı da arayüz parçası sayar (duvardan erişilir); kablo ucu olamazlar
const NOT_CABLE_END_RE = /button|switch|sw_push|tact/i;

/**
 * "Kart tarafı" seçenekleri (V2.19.2, Gelişmiş › Panel elemanları satırı). Kartın parçaları üç öbekte, her öbekte doğal ad
 * sırasıyla: adından RF çıkışı (kablonun ucuna uyan aile önce), konnektör (adından ya da referans harfinden; düğme ve
 * anahtar değil), diğerleri.
 * Duvardan açılan port ve exclude'dakiler (porttan eklenen panel parçalarının konnektörleri) listelenmez.
 * parts: [{ id, name, family, port }] → [{ id: 'rf' | 'conn' | 'other', label, options: [{ id, name, family }] }]
 */
export function rfBoardChoices(parts, { mates = [], exclude = new Set() } = {}) {
  const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'tr', { numeric: true, sensitivity: 'base' });
  const pool = (parts || []).filter((q) => q && !q.port && !exclude.has(q.id));
  const fits = (q) => (mates.includes(q.family) ? 0 : 1);
  const rf = pool.filter((q) => q.family).sort((a, b) => fits(a) - fits(b) || byName(a, b));
  const conn = pool.filter((q) => !q.family && !NOT_CABLE_END_RE.test(String(q.name))
    && (isConnectorName(q.name) || CONN_REF_RE.test(String(q.name)))).sort(byName);
  const taken = new Set([...rf, ...conn]);
  const other = pool.filter((q) => !taken.has(q)).sort(byName);
  return [['rf', 'Adından RF çıkışı', rf], ['conn', 'Konnektörler', conn], ['other', 'Diğer parçalar', other]]
    .filter(([, , list]) => list.length)
    .map(([id, label, list]) => ({ id, label, options: list.map((q) => ({ id: q.id, name: q.name, family: q.family || null })) }));
}

/** Kısa ad: "M16×1,5 kablo rakoru", "SMA panel"… */
export function panelTitle(pd) {
  if (!pd) return '';
  switch (pd.kind) {
    case 'gland': return `${pd.size}×1,5 kablo rakoru`;
    case 'lightpipe': return pd.seal === 'gasket' ? `${pd.size} contalı ışık borusu${pd.ip ? ` (IP${[].concat(pd.ip).join('/IP')})` : ''}` : `${pd.size} ışık borusu`;
    case 'foot': return `${pd.size} lastik ayak`;
    case 'custom': return `Özel delik ${holeText(pd.hole)}`;
    default: return pd.code;
  }
}

const cylBox = (x, y, d, za, zb) => ({ min: [x - d / 2, y - d / 2, Math.min(za, zb)], max: [x + d / 2, y + d / 2, Math.max(za, zb)] });

/**
 * Yalnızca PCB'yi tutan vidanın başı (kart üstünde) panel elemanları için engel kutusudur. Kombi vidanın (ISO 10644)
 * takılı pulu baş altında her zaman vardır: engel pul çapında ve pul kalınlığı kadar yüksektir.
 */
export function pcbScrewHeadBox(s, boardTop) {
  const cw = s.washer?.captive ? s.washer : null;
  return cylBox(s.x, s.y, Math.max(s.head_d, cw ? cw.d2 : 0), boardTop, boardTop + (cw ? cw.s : 0) + s.head_h);
}

/**
 * Hazır aralayıcının altından tabana çıkan vida başı ya da somun: { x, y, h, r, what, dome, tapping } ya da null.
 * Havşa başlı alt vida tabanla aynı hizadadır; bombeli havşada (ISO 7047 / ISO 7051) bombe f kadar çıkar (dome).
 * Kombi vidada (ISO 10644) takılı pul da çıkar: yükseklik k + s, iz pul çapında (d2 > dk).
 */
export function bottomBumpOf(st, sc) {
  const ins = st.insert;
  if (ins?.kind !== 'standoff') return null;
  if (st.bottomCountersink && !(sc?.head_f > 0)) return null;
  const cw = !st.bottomCountersink && sc?.washer?.captive ? sc.washer : null;
  const h = st.bottomCountersink ? sc.head_f
    : ins.bottom?.kind === 'screw' ? (sc?.head_h ?? 0) + (cw ? cw.s : 0)
      : ins.bottom?.kind === 'nut' ? (ins.bottom.m || 0) + 1 : 0;
  const dd = ins.bottom?.kind === 'screw' ? Math.max(sc?.head_d ?? 4, cw ? cw.d2 : 0) : (ins.bottom?.e || 6);
  const dome = !!st.bottomCountersink;
  if (!(h > 0)) return null;
  return { x: st.x, y: st.y, h, r: dd / 2, what: dome ? 'vida başı bombesi' : ins.bottom.kind === 'screw' ? 'vida başı' : 'somun', dome, tapping: !!sc?.tapping };
}
const hit = (a, b, g = GAP) => a.min[0] < b.max[0] + g && a.max[0] > b.min[0] - g &&
  a.min[1] < b.max[1] + g && a.max[1] > b.min[1] - g && a.min[2] < b.max[2] + g && a.max[2] > b.min[2] - g;
const rectHit = (a, b, g = GAP) => a.a0 < b.a1 + g && a.a1 > b.a0 - g && a.z0 < b.z1 + g && a.z1 > b.z0 - g;
const names = (list) => [...new Set(list.map((s) => s.name))].slice(0, 2).join(', ');

/** lo..hi aralığında 0,5 mm'ye yuvarlı, en çok ~n adımlı değerler (pref değeri de eklenir) */
function steps(lo, hi, n, pref) {
  if (hi < lo - 1e-9) return [];
  const a = Math.ceil(lo * 2 - 1e-9) / 2;
  const b = Math.floor(hi * 2 + 1e-9) / 2;
  if (b < a) return [r1((lo + hi) / 2)];
  const st = Math.max(0.5, Math.round(((b - a) / n) * 2) / 2);
  const out = [];
  for (let v = a; v <= b + 1e-9; v += st) out.push(Math.round(v * 2) / 2);
  const pr = Math.round(Math.min(Math.max(pref, a), b) * 2) / 2;
  if (!out.includes(pr)) out.push(pr);
  return out;
}

/**
 * ctx: computeDesign ara sonuçları (kavite, z seviyeleri, dil, standoff, kapak delikleri, portlar, engeller...)
 * Dönüş: { items, holes, spots, visuals, bom, checks: [{ level, text, fix, focus, rule, measured?, limit?, op?, unit? }], hasRf, rfLinks }
 * hasRf: panelde RF parçası var; rfLinks (V2.19.1): kartın uyumlu RF çıkışına bağlı ve hatasız yerleşmiş RF parçaları
 * ({ title, face, partId, name, port, manual }). ctx.rfOutputs: kartın adından tanınan boştaki RF çıkışları
 * [{ id, name, box, family }]; ctx.rfBoardParts (V2.19.2, kart tarafı elle seçildiyse): kartın parçaları
 * [{ id, name, box, family, port }]
 * rule: dfm/catalog.js kural kimliği (PNL-*, IP-*, INJ-SIDE-ACTION, CNC-SETUPS, FDM-HOLE-HORIZ)
 */
export function planPanel(ctx) {
  const {
    specs = [], types = [], analysis, rules, p, cav, center, wall, floorTop, cavTop, zTop, z0, lidT, rIn, rOut, outer, fit, lipT,
    lipBars = [], standoffs = [], lidTubes = [], cornerBosses = [], lidHoles = [], screws = [], ports = [], groove, seal,
    obstacles = [], boardObstacles = [], rfParts = [], boardTop, tol = null, lidTol = null, sideRoom = {}, lidOpenings = [],
    rfOutputs = [], rfBoardParts = [], clr = null,
  } = ctx;
  // Kapak açıklıkları (V2.18, design.js; { min: [x, y], max: [x, y], name }): kapaktaki eleman ve ışık borusu bunlardan kaçar
  const openingAt = (x0, y0, x1, y1, g = GAP) => lidOpenings.find((o) => x0 < o.max[0] + g && x1 > o.min[0] - g && y0 < o.max[1] + g && y1 > o.min[1] - g) || null;
  const out = { items: [], holes: [], spots: [], visuals: [], bom: [], parts: [], checks: [], hasRf: false };
  // Yapılandırılmış malzeme listesi satırı (design.js parts biçimi)
  const part = (pd, o, face, at, onLid) => ({
    qty: 1, kind: o.kind || 'panel', standard: o.code ?? pd.code, name: o.name || pd.name, size: o.size ?? pd.size ?? '', length: o.length ?? null,
    material: o.material || '', spec: o.spec || '', where: FACE_LABEL[face] || '', at, part: onLid ? 'lid' : 'base', type: pd.id,
  });
  const add = (level, text, fix = null, focus = null, rule = 'PNL-PLACE', meta = null) => out.checks.push({ level, text, fix, focus, rule, ...(meta || {}) });
  const partId = (name) => {
    const pt = analysis.parts.find((x) => x.name === name);
    return pt ? { partId: pt.id } : null;
  };

  // --- Engeller: bileşenler, PCB, kapak dili, standoff/boss/boru ---
  const solids = [];
  for (const o of obstacles) solids.push({ box: o.box, name: o.name, comp: true });
  for (const o of boardObstacles) solids.push({ box: o.box, name: 'PCB', board: true });
  for (const l of lipBars) solids.push({ box: { min: l.min, max: l.max }, name: 'kapak dili', lip: true });
  for (const s of standoffs) {
    const so = s.insert?.kind === 'standoff';
    solids.push({ box: cylBox(s.x, s.y, so ? s.insert.sw * HEX_E : s.od, s.z0, so ? s.insert.zTop : s.z1), name: 'standoff' });
  }
  for (const t of lidTubes) solids.push({ box: cylBox(t.x, t.y, t.od, t.z0, cavTop), name: 'kapak borusu' });
  for (const c of cornerBosses) {
    solids.push({
      box: { min: [Math.min(c.wall[0], c.x - c.od / 2), Math.min(c.wall[1], c.y - c.od / 2), c.z0], max: [Math.max(c.wall[0], c.x + c.od / 2), Math.max(c.wall[1], c.y + c.od / 2), c.z1] },
      name: c.edge ? 'kenar boss' : 'köşe boss',
    });
  }
  for (const hh of lidHoles) if (hh.pad) solids.push({ box: cylBox(hh.x, hh.y, hh.pad.od, cavTop - hh.pad.h, cavTop), name: 'köşe vidası yastığı' });
  for (const s of screws) if (s.role === 'pcb') solids.push({ box: pcbScrewHeadBox(s, boardTop), name: 'vida başı' });

  // Kapak üstündeki dolu daireler (vida başları); ışık boruları ve kapak elemanları eklendikçe büyür
  const lidDiscs = screws.filter((s) => s.lid).map((s) => ({ x: s.x, y: s.y, r: Math.max(s.head_d, s.counterbore?.d || 0) / 2, name: 'kapak vidası' }));

  const frames = {};
  for (const face of WALL_FACES) {
    const axis = face[1] === 'X' ? 0 : 1;
    const dir = face[0] === '+' ? 1 : -1;
    const along = 1 - axis;
    const inner = dir > 0 ? cav.max[axis] : cav.min[axis];
    const lip = lipBars.find((l) => l.side === face);
    frames[face] = { face, axis, dir, along, inner, outerPlane: inner + dir * wall, aMin: cav.min[along], aMax: cav.max[along], aC: center[along], lipDepth: lip ? lip.depth : 0 };
  }
  const portRects = (face) => ports.filter((pt) => pt.enabled && pt.side === face)
    .map((pt) => ({ a0: pt.a0, a1: pt.a1, z0: pt.zLo, z1: Math.min(pt.zHi, cavTop), name: `${pt.name} açıklığı` }));

  // --- Ayaklar önce: yükseklikleri dıştaki gövdelerin taban altına inmesine izin verir ---
  const resolved = specs.map((sp) => ({ sp, t: types.find((x) => x.id === sp.type) })).filter((x) => x.t);
  const feet = resolved.filter((x) => x.t.kind === 'foot');
  let footH = 0;
  // Tabandan çıkan vida başı / somun
  const bottomBumps = [];
  for (const s of standoffs) {
    const sc = screws.find((q) => Math.abs(q.x - s.x) < 1e-6 && Math.abs(q.y - s.y) < 1e-6);
    const bb = bottomBumpOf(s, sc);
    if (bb) bottomBumps.push(bb);
  }
  // Çıkıntının tamamı bombeli havşa başlarının bombesiyse (ISO 7047 / ISO 7051) gömme baş önerisi düz havşa karşılığıdır
  const domeOnly = bottomBumps.length > 0 && bottomBumps.every((b) => b.dome);
  const flatAlt = domeOnly ? (bottomBumps[0].tapping ? { id: 'iso7050', code: 'ISO 7050' } : { id: 'iso7046', code: 'ISO 7046-1' }) : null;
  out.bottomBumpDome = flatAlt;
  const bottomOpen = standoffs.filter((s) => s.nutPocket?.shape === 'hex' || s.bottomCountersink).map((s) => ({ x: s.x, y: s.y, r: (s.nutPocket?.s || s.bottomCountersink?.dTop || 4) / 2 + 0.5 }));
  const bump = bottomBumps.reduce((m, b) => Math.max(m, b.h), 0);
  out.bottomBump = bump;

  for (const { sp, t } of feet) {
    const pd = panelData(t, sp);
    const inset = Math.max(pd.d / 2 + 2, rOut - (rOut - pd.d / 2 - 1) / Math.SQRT2);
    const hx = outer.L / 2 - inset;
    const hy = outer.W / 2 - inset;
    const pos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => ({ x: center[0] + sx * hx, y: center[1] + sy * hy }));
    const issues = [];
    if (bump > pd.h - 0.5 + 1e-9) {
      issues.push({ level: 'error', text: `tabandan ${f(bump)} mm ${bottomBumps[0].what} çıkıyor; ${f(pd.h)} mm ayak kutuyu yerden kaldırmaz (en az ${f(bump + 0.5)} mm gerekir)` });
    }
    for (const q of pos) {
      for (const b of [...bottomBumps, ...bottomOpen]) {
        if (Math.hypot(q.x - b.x, q.y - b.y) < pd.d / 2 + b.r + 0.5) { issues.push({ level: 'warn', text: 'ayak tabandaki bir vida/somun deliğinin üstüne geliyor' }); break; }
      }
      if (issues.some((x) => x.level === 'warn')) break;
    }
    if (hx < pd.d / 2 + 1 || hy < pd.d / 2 + 1) issues.push({ level: 'error', text: 'taban dört ayak için çok küçük' });
    footH = Math.max(footH, pd.h);
    const item = baseItem(sp, pd, 'bottom', issues);
    item.positions = pos;
    out.items.push(item);
    for (const q of pos) out.visuals.push({ kind: 'foot', part: 'base', anchor: [q.x, q.y, z0], dir: [0, 0, -1], d: pd.d, h: pd.h });
    out.bom.push(`4 × ${pd.size} mm yapışkanlı lastik ayak — taban köşeleri (köşeden ${f(inset)} mm)`);
    out.parts.push({ ...part(pd, { name: 'Yapışkanlı lastik ayak', spec: `köşeden ${f(inset)} mm`, material: 'kauçuk' }, 'bottom', [pos[0].x, pos[0].y, z0 - pd.h / 2], false), qty: 4 });
  }
  if (bump > 0 && !feet.length) {
    if (flatAlt) {
      add('warn', `Tabandan ${f(bump)} mm ${bottomBumps[0].what} çıkıyor: kutu düz oturmaz. Düz havşa başlı vida (${flatAlt.code}) seçilmeli ya da en az ${f(bump + 0.5)} mm lastik ayak eklenmeli.`,
        { key: 'screwType', value: flatAlt.id, label: `${flatAlt.code} seç` }, null, 'PNL-BOTTOM-BUMP', { measured: bump, unit: 'mm' });
    } else {
      add('warn', `Tabandan ${f(bump)} mm ${bottomBumps[0].what} çıkıyor: kutu düz oturmaz. Gömme baş (havşa) seçilmeli ya da en az ${f(bump + 0.5)} mm lastik ayak eklenmeli.`,
        { key: 'panelAdd', value: 'bumper', label: 'Lastik ayak ekle' }, null, 'PNL-BOTTOM-BUMP', { measured: bump, unit: 'mm' });
    }
  }

  // --- Işık boruları: LED üstüne kapakta delik ---
  // Standart boru akrilik/PC çubuktur ve kapağa sıkı geçer: delik çubuk Ø + malzemenin sıkı geçme boşluğu + FDM delik telafisi.
  // Contalı boru (V2.20, seal 'gasket'; ör. Bivar PLTR2): üreticinin delik ölçüsü + yalnız telafi (geçiş deliği; sızdırmazlığı
  // conta ve somun sağlar). Conta dışta başın altında, içte pul ve somun: somun tarafı (innerD) duvardan, kapak dilinden,
  // bileşenlerden ve öteki deliklerden uzak kalmalı. Kapak panelMax'tan kalınsa somun tarafında iç lamba açılır (derinlik yukarı
  // yuvarlanır, kalan et panelMax'ı aşmaz), panelMin'den inceyse conta sıkışmaz. Boy, baş altından uca standart boylardan LED'e
  // değmeyenlerin en uzunudur (contanın kalınlığı boruyu biraz kaldırır: güvenli yönde)
  const leds = analysis.parts.filter((pt) => !pt.isBoard && isLedName(pt.name) && pt.box && pt.box.min[2] >= boardTop - 0.5);
  const NUT_H = 3; // contalı boruda pul + somun yüksekliği (V: ISO 4032 M3 somun m = 2,4 + pul ≈ 0,5)
  // Kart kenarındaki LED: kapağın iç yüzündeki iz (r: standart boruda delik, contalı boruda pul ve somun) duvardan 0,2 mm, contalı
  // boruda kapak dilinin iç yüzünden de uzak kalmalı (dil somunun altında kalırsa somun sıkılamaz; standart boru dilden geçer).
  // need: en kötü yandaki eksik mesafe. PCB–duvar boşluğu bu kadar artınca kavite her yanda büyür, dil duvarla dışa kayar, LED
  // yerinde kalır: boru sığar (V2.20)
  const edgeRoom = (x, y, r, withLip) => {
    let worst = { need: 0 };
    for (const fr of Object.values(frames)) {
      const c = fr.axis === 0 ? x : y;
      const a = fr.axis === 0 ? y : x;
      const dist = fr.dir > 0 ? fr.inner - c : c - fr.inner;
      const lipW = withLip ? Math.max(0, ...lipBars.filter((l) => l.side === fr.face && a + r > l.min[fr.along] && a - r < l.max[fr.along])
        .map((l) => (fr.dir > 0 ? fr.inner - l.min[fr.axis] : l.max[fr.axis] - fr.inner))) : 0;
      const want = lipW + r + 0.2;
      if (want - dist > worst.need + 1e-9) worst = { need: want - dist, dist, want, lip: lipW > 0 };
    }
    return worst;
  };
  for (const { sp, t } of resolved.filter((x) => x.t.kind === 'lightpipe')) {
    const pd0 = panelData(t, sp);
    const ltol = lidTol || tol;
    const sealed = pd0.seal === 'gasket';
    const pd = !ltol ? pd0 : { ...pd0, hole: { shape: 'round', d: sealed ? compHole(pd0.hole.d, ltol) : pressHole(pd0.d, ltol) } };
    const issues = [];
    const pos = [];
    const lspot = sealed && pd.panelMax && lidT > pd.panelMax + 1e-6
      ? { side: 'inner', depth: Math.ceil((lidT - pd.panelMax) * 10 - 1e-6) / 10, d: r1(pd.e + 1) } : null;
    if (sealed && pd.panelMin && lidT < pd.panelMin - 1e-6) {
      issues.push({ level: 'warn', text: `kapak ${f(lidT)} mm; contalı boru en az ${f(pd.panelMin)} mm panele oturur (veri sayfası), conta yeterince sıkışmaz` });
    }
    if (!leds.length) issues.push({ level: 'warn', text: 'kartta adında "LED" geçen bileşen bulunamadı; delik açılmadı' });
    for (const led of leds) {
      const x = (led.box.min[0] + led.box.max[0]) / 2;
      const y = (led.box.min[1] + led.box.max[1]) / 2;
      const top = led.box.max[2];
      const focus = { partId: led.id };
      const rh = pd.hole.d / 2;
      // Kapağın iç yüzündeki iz: standart boruda delik, contalı boruda pul ve somun
      const rin = sealed ? Math.max(rh, pd.e / 2) : rh;
      let L = r1(zTop - top - 0.3);
      if (sealed) {
        const fitL = (pd.lengths || []).filter((v) => v <= zTop - top - 0.3 + 1e-9);
        if (!fitL.length) {
          issues.push({ level: 'error', text: `${led.name} kapak yüzeyine ${f(zTop - top)} mm: contalı borunun en kısa standart boyu ${f(pd.lengths?.[0] ?? 0)} mm, boru LED'e değer; delik açılmadı (LED'den uzak kapak ya da standart boru gerekir)`, focus });
          continue;
        }
        L = fitL[fitL.length - 1];
      }
      // Kart kenarındaki LED: boru (contalı boruda somun) duvar ya da dil üstüne biner → delik açılmaz; gereken PCB–duvar boşluğu
      // önerilir (sayısal düzeltme: boşluk kilitli değilse döngü uygular)
      const room = edgeRoom(x, y, rin, sealed);
      if (room.need > 1e-6) {
        // Kavite kullanıcının boşluğundan büyük olabilir (clr: iç köşe radyüsü için büyütülmüş etkin boşluk, GEN-CORNER-CLEARANCE):
        // yeni değer etkin boşluk + eksik mesafe
        const clr0 = Math.max(Number(p.pcbClearance) || 0, Number.isFinite(clr) ? clr : 0);
        const to = Math.ceil((clr0 + room.need) * 10 - 1e-6) / 10;
        const fix = Number.isFinite(to) ? { key: 'pcbClearance', value: to, label: `PCB–duvar boşluğunu ${f(to)} mm yap` } : null;
        const how = `LED merkezi iç duvardan ${f(room.dist)} mm, en az ${f(room.want)} mm gerekir${room.lip ? ' (kapak dili dahil)' : ''}${fix ? `: PCB–duvar boşluğu ${f(to)} mm olmalı` : ''}`;
        issues.push({ level: 'warn', text: sealed
          ? `${led.name} duvara çok yakın: contalı borunun somunu (Ø${f(pd.e)}) ${room.lip ? 'kapak diline' : 'duvarın üstüne'} biner, delik açılmadı. ${how}`
          : `${led.name} duvara çok yakın: Ø${f(pd.hole.d)} boru duvarın üstüne biner, delik açılmadı. ${how} (ya da duvarda yan ışık borusu, daha ince boru)`,
        focus, fix, meta: { measured: r2(room.dist), limit: r2(room.want), op: '>=', unit: 'mm' } });
        continue;
      }
      const lipHit = (r) => lipBars.some((l) => x + r > l.min[0] && x - r < l.max[0] && y + r > l.min[1] && y - r < l.max[1]);
      if (sealed && lipHit(rin)) issues.push({ level: 'error', text: `${led.name} üstündeki contalı borunun somunu (Ø${f(pd.e)}) kapak diline biner; somun sıkılamaz`, focus });
      else if (lipHit(rh)) issues.push({ level: 'info', text: `${led.name} üstündeki boru kapak dilinin içinden geçer; dil o noktada delinir`, focus });
      const col = cylBox(x, y, pd.hole.d, top + 0.3, cavTop);
      const hits = solids.filter((s) => !s.lip && !s.board && s.name !== led.name && hit(col, s.box, 0.2) && s.box.max[2] > top + 0.3);
      if (hits.length) issues.push({ level: 'error', text: `${led.name} üstündeki boru yolu ${names(hits)} ile kesişiyor`, focus });
      if (sealed) {
        const nutBox = cylBox(x, y, 2 * rin, cavTop - NUT_H, cavTop);
        const nh = solids.filter((s) => !s.lip && !s.board && s.name !== led.name && !hits.includes(s) && hit(nutBox, s.box, 0.2));
        if (nh.length) issues.push({ level: 'error', text: `${led.name} üstündeki contalı borunun somunu ${names(nh)} ile çakışıyor`, focus });
      }
      // LED kapak açıklığının altındaysa (V2.18) ışığı açıklıktan görünür: boru ve delik gerekmez
      const lo = openingAt(x - rh, y - rh, x + rh, y + rh);
      if (lo) {
        issues.push({ level: 'info', text: `${led.name} ${lo.name} altında kalıyor; ışığı açıklıktan görünür, boru deliği açılmadı`, focus });
        continue;
      }
      const disc = lidDiscs.find((q) => Math.hypot(q.x - x, q.y - y) < q.r + rin + GAP);
      if (disc) issues.push({ level: 'error', text: `${led.name} üstündeki delik ${disc.name} ile çakışıyor`, focus });
      if (L / pd.d > 10) issues.push({ level: 'info', text: `${led.name}: boru ${f(L)} mm, çapın ${f(L / pd.d)} katı; ışık kaybı artar (Ø5 ya da LED'e yakın kapak önerilir)` });
      // gap (contalı boru): borunun ucu ile LED'in üstü arası
      pos.push({ x, y, top, L, led: led.name, partId: led.id, ...(sealed ? { gap: r1(zTop - L - top) } : {}) });
      lidDiscs.push({ x, y, r: rin, name: `${led.name} ışık borusu` });
      out.holes.push({ part: 'lid', axis: 2, p: [x, y, top + 0.2], len: zTop + 0.5 - (top + 0.2), r: rh, flat: null });
      if (lspot) out.spots.push({ part: 'lid', axis: 2, p: [x, y, cavTop - 0.5], len: lspot.depth + 0.5, r: lspot.d / 2 });
      out.visuals.push({ kind: 'lightpipe', part: 'lid', anchor: [x, y, zTop], dir: [0, 0, 1], d: pd.d, L,
        ...(sealed ? { head: pd.head, innerD: pd.e, t: lidT - (lspot?.depth || 0) } : {}) });
    }
    const item = baseItem(sp, pd, 'lid', issues);
    item.positions = pos;
    if (lspot && pos.length) item.spot = lspot;
    out.items.push(item);
    if (pos.length) {
      const Ls = [...new Set(pos.map((q) => q.L))];
      const where = `${pos.map((q) => q.led).slice(0, 3).join(', ')}${pos.length > 3 ? '…' : ''} üstü`;
      const name = sealed ? `Contalı ışık borusu (${pd.material || 'PC'}${pd.ip ? `, IP${[].concat(pd.ip).join('/IP')}` : ''})` : 'Işık borusu (akrilik/PC çubuk)';
      out.bom.push(sealed
        ? `${pos.length} × ${pd.size} contalı ışık borusu (${pd.material || 'PC'}${pd.ip ? `, IP${[].concat(pd.ip).join('/IP')}` : ''}; ${pd.hardware || 'conta ve somun'}), standart boy L ${Ls.map((v) => f(v)).join(' / ')} mm — ${where}; kapak deliği Ø${f(pd.hole.d)}${lspot ? `, içten Ø${f(lspot.d)} × ${f(lspot.depth)} mm lamba` : ''}`
        : `${pos.length} × ${pd.size} ışık borusu (akrilik/PC çubuk), L ${Ls.map((v) => f(v)).join(' / ')} mm — ${where}; kapak deliği Ø${f(pd.hole.d)}`);
      for (const Lx of Ls) {
        const at = pos.find((q) => q.L === Lx);
        out.parts.push({ ...part(pd, { name, length: Lx, material: sealed ? pd.material || 'PC' : 'PMMA/PC',
          spec: `kapak deliği Ø${f(pd.hole.d)}${sealed && pd.hardware ? `; ${pd.hardware}` : ''}` }, 'lid', [at.x, at.y, zTop - Lx / 2], true), qty: pos.filter((q) => q.L === Lx).length, where: 'LED üstü' });
      }
    }
  }

  // --- Duvar ve kapak elemanları: önce elle konumlananlar, sonra otomatikler ---
  const placed = []; // { face, a0, a1, z0, z1 (duvar) | x, y, r (kapak), name, box (iç hacim) }
  const panelItems = resolved.filter((x) => !['foot', 'lightpipe'].includes(x.t.kind))
    .map((x, i) => ({ ...x, i, auto: x.sp.face == null || x.sp.u == null || x.sp.v == null }));
  panelItems.sort((a, b) => (a.auto === b.auto ? a.i - b.i : a.auto ? 1 : -1));

  const spotFor = (pd, onLid) => {
    const t = onLid ? lidT : wall;
    if (!pd.panelMax || t <= pd.panelMax + 1e-6) return null;
    const side = !onLid && rules.process === 'cnc' ? 'outer' : 'inner';
    return { side, depth: r1(t - pd.panelMax), d: r1(side === 'inner' ? pd.e + 1 : pd.e + 3) };
  };
  const envelope = (pd, spot) => Math.max(pd.e, spot && spot.side === 'inner' ? spot.d : 0);

  function innerBox(fr, a, z, E, depth) {
    const min = [0, 0, z - E / 2];
    const max = [0, 0, z + E / 2];
    min[fr.along] = a - E / 2; max[fr.along] = a + E / 2;
    const n1 = fr.inner - fr.dir * depth;
    min[fr.axis] = Math.min(fr.inner, n1); max[fr.axis] = Math.max(fr.inner, n1);
    return { min, max };
  }

  function wallIssues(pd, fr, a, z, E, spot) {
    const iss = [];
    const m = rIn + (pd.kind === 'gland' ? 2 : GAP); // rakorda kontra somun için anahtar payı
    if (a - E / 2 < fr.aMin + m - 1e-6 || a + E / 2 > fr.aMax - m + 1e-6) iss.push({ code: 'corner', level: 'error', text: 'yan duvara / köşeye çok yakın' });
    if (z - E / 2 < floorTop + GAP - 1e-6) iss.push({ code: 'floor', level: 'error', text: 'tabana çok yakın: içteki somun/gövde tabana oturur' });
    if (z + E / 2 > cavTop - GAP + 1e-6) iss.push({ code: 'top', level: 'error', text: 'duvarın üst kenarına (kapağa) çok yakın' });
    const r = Math.max(pd.hole.d / 2, spot ? spot.d / 2 : 0);
    if (groove && z + r > cavTop - groove.depth - (seal?.land ?? 1) + 1e-6) iss.push({ code: 'groove', level: 'error', text: `${spot ? 'delik/lamba' : 'delik'} duvar üstündeki conta kanalına çok yakın` });
    if (spot?.side === 'outer' && z + spot.d / 2 > cavTop - GAP + 1e-6) iss.push({ code: 'spot', level: 'error', text: 'dış lamba duvarın üst kenarına taşıyor' });
    if (z - pd.eo / 2 < z0 - footH - 1e-6) iss.push({ code: 'below', level: 'warn', text: 'dıştaki gövde/somun kutunun alt yüzeyinin altına iniyor (kutu düz oturmaz)' });
    if (spot?.side === 'outer' && z - spot.d / 2 < z0 + 0.5) iss.push({ code: 'spot', level: 'error', text: 'dış lamba tabana taşıyor' });
    const box = innerBox(fr, a, z, E, pd.inner);
    const hs = solids.filter((s) => hit(box, s.box));
    if (hs.length) iss.push({ code: 'hit', level: 'error', text: `içteki gövde ve kablo payı ${names(hs)} ile çakışıyor`, who: hs });
    const rect = { a0: a - Math.max(E, pd.eo) / 2, a1: a + Math.max(E, pd.eo) / 2, z0: z - Math.max(E, pd.eo) / 2, z1: z + Math.max(E, pd.eo) / 2 };
    for (const q of [...portRects(fr.face), ...placed.filter((x) => x.face === fr.face)]) {
      if (rectHit(rect, q)) { iss.push({ code: 'overlap', level: 'error', text: `${q.name} ile çakışıyor` }); break; }
    }
    for (const q of placed.filter((x) => x.box && x.face !== fr.face)) {
      if (hit(box, q.box, 0.2)) { iss.push({ code: 'overlap', level: 'error', text: `${q.name} ile içeride çakışıyor` }); break; }
    }
    return iss;
  }

  function lidIssues(pd, x, y, E) {
    const iss = [];
    const m = fit + lipT + GAP;
    if (x - E / 2 < cav.min[0] + m - 1e-6 || x + E / 2 > cav.max[0] - m + 1e-6 || y - E / 2 < cav.min[1] + m - 1e-6 || y + E / 2 > cav.max[1] - m + 1e-6) {
      iss.push({ code: 'edge', level: 'error', text: 'kapak kenarına (konumlandırma diline) çok yakın' });
    }
    const box = { min: [x - E / 2, y - E / 2, cavTop - pd.inner], max: [x + E / 2, y + E / 2, cavTop] };
    const hs = solids.filter((s) => hit(box, s.box));
    if (hs.length) iss.push({ code: 'hit', level: 'error', text: `içteki gövde ${names(hs)} ile çakışıyor`, who: hs });
    for (const q of lidDiscs) {
      if (Math.hypot(q.x - x, q.y - y) < q.r + pd.eo / 2 + GAP) { iss.push({ code: 'overlap', level: 'error', text: `${q.name} ile çakışıyor` }); break; }
    }
    const lo = openingAt(x - Math.max(E, pd.eo) / 2, y - Math.max(E, pd.eo) / 2, x + Math.max(E, pd.eo) / 2, y + Math.max(E, pd.eo) / 2);
    if (lo) iss.push({ code: 'overlap', level: 'error', text: `${lo.name} ile çakışıyor` });
    for (const q of placed.filter((z) => z.face === 'lid')) {
      if (Math.hypot(q.x - x, q.y - y) < q.r + pd.eo / 2 + GAP) { iss.push({ code: 'overlap', level: 'error', text: `${q.name} ile çakışıyor` }); break; }
    }
    for (const q of placed.filter((z) => z.box && z.face !== 'lid')) {
      if (hit(box, q.box, 0.2)) { iss.push({ code: 'overlap', level: 'error', text: `${q.name} ile içeride çakışıyor` }); break; }
    }
    return iss;
  }

  const target = rfParts.length ? rfParts.map((pt) => pt.box).find(Boolean) : null;
  const targetC = target ? [0, 1, 2].map((k) => (target.min[k] + target.max[k]) / 2) : null;
  const centerOf = (bx) => [0, 1, 2].map((k) => (bx.min[k] + bx.max[k]) / 2);

  // Kart tarafı RF bağlantısı (V2.19.1; elle seçim V2.19.2): panel RF parçasının kablosu karttaki uyumlu konnektöre takılır
  // (tipin mates alanı). Sıra: porttan eklenen kendi kart konnektörüne; kart tarafı elle seçilen (sp.rfBoard) seçtiği parçaya;
  // kalanlar, yerleşim sırasıyla, uyumlu aileden boştaki ilk çıkışa (V). Bağlantı yoksa kablo malzeme listesine girmez,
  // design.js RF-METAL-BODY geçmez. Sığma (yerleşim) ayrıca denetlenir. rfLinkOf: spec → { link, fail }
  const rfUsed = new Set(specs.filter((sp) => sp.autoPort && sp.targetId != null).map((sp) => sp.targetId));
  const rfLinkOf = new Map();
  /**
   * Elle seçilen kart tarafı (V2.19.2): parça kimlik ve adla, kimliği değiştiyse kartta tek olan adla bulunur. Aile adından,
   * ad vermiyorsa kullanıcının onayından (sel.family). Başka kabloya bağlı, duvardan açılan, ailesi onaylanmamış ya da
   * kablonun ucuna uymayan parça bağlantı vermez (fail.why: missing, used, port, family, mismatch)
   */
  function manualRfLink(sel, mates) {
    const same = rfBoardParts.filter((q) => q.name === sel.name);
    const pt = same.find((q) => String(q.id) === String(sel.id)) || (same.length === 1 ? same[0] : null);
    if (!pt) return { link: null, fail: { why: 'missing', name: sel.name } };
    const fail = (why, extra = {}) => ({ link: null, fail: { why, name: pt.name, partId: pt.id, ...extra } });
    if (rfUsed.has(pt.id)) return fail('used');
    if (pt.port) return fail('port');
    const fam = pt.family || sel.family;
    if (!fam) return fail('family');
    if (!mates.includes(fam)) return fail('mismatch', { family: fam });
    rfUsed.add(pt.id);
    return { link: { id: pt.id, name: pt.name, box: pt.box, family: fam, port: false, manual: true, confirmed: !pt.family } };
  }
  const rfSpecs = panelItems.filter((x) => x.t.kind === 'rf');
  for (const { sp, t } of rfSpecs) {
    if (!sp.autoPort) continue;
    rfLinkOf.set(sp, { link: sp.target ? { id: sp.targetId ?? null, name: sp.targetName || 'kart konnektörü', box: sp.target, family: t.mates?.[0] ?? null, port: true } : null });
  }
  for (const { sp, t } of rfSpecs) {
    const sel = sp.autoPort ? null : normRfBoard(sp.rfBoard);
    if (sel) rfLinkOf.set(sp, manualRfLink(sel, t.mates || []));
  }
  for (const { sp, t } of rfSpecs) {
    if (rfLinkOf.has(sp)) continue;
    const o = rfOutputs.find((q) => q.box && (t.mates || []).includes(q.family) && !rfUsed.has(q.id));
    if (o) rfUsed.add(o.id);
    rfLinkOf.set(sp, { link: o ? { id: o.id, name: o.name, box: o.box, family: o.family, port: false } : null });
  }
  const faceLoad = (face) => portRects(face).length + placed.filter((x) => x.face === face).length;

  /**
   * Otomatik yerleşim: geçerli konumlar arasında en iyi puanlı (RF: bağlı kart konnektörüne, bağlantı yoksa RF bileşenine en
   * yakın; diğerleri: boş duvarın ortası). sp.pref { u, v }: tercih edilen konum (IP port yolunda kart konnektörünün
   * izdüşümü); en yakın boş yer seçilir. sp.rfC: RF hedefinin merkezi (verilmezse RF bileşeni)
   */
  function search(pd, sp) {
    const rfC = sp.rfC !== undefined ? sp.rfC : targetC;
    const allowed = pd.faces.flatMap((fc) => (fc === 'wall' ? WALL_FACES : fc === 'lid' ? ['lid'] : []));
    const faces = sp.face && sp.face !== 'auto' ? [sp.face] : allowed.filter((fc) => fc !== 'lid');
    let best = null;
    for (const face of faces) {
      if (face === 'lid') {
        const spot = spotFor(pd, true);
        const E = envelope(pd, spot);
        const m = fit + lipT + GAP + E / 2;
        const us = sp.u != null ? [sp.u] : steps(cav.min[0] + m - center[0], cav.max[0] - m - center[0], 30, 0);
        const vs = sp.v != null ? [sp.v] : steps(cav.min[1] + m - center[1], cav.max[1] - m - center[1], 30, 0);
        for (const u of us) for (const v of vs) {
          if (lidIssues(pd, center[0] + u, center[1] + v, E).some((x) => x.level === 'error')) continue;
          const sc = Math.hypot(u, v);
          if (!best || sc < best.score) best = { face, u, v, score: sc };
        }
        continue;
      }
      const fr = frames[face];
      const spot = spotFor(pd, false);
      const E = envelope(pd, spot);
      const mA = rIn + (pd.kind === 'gland' ? 2 : GAP) + E / 2;
      const zLo = floorTop + GAP + E / 2 - z0;
      const zHi = cavTop - GAP - E / 2 - z0;
      const zPref = pd.kind === 'gland' || pd.kind === 'vent' ? zLo + (zHi - zLo) * 0.3 : (zLo + zHi) / 2;
      const pref = sp.pref || null;
      const us = sp.u != null ? [sp.u] : steps(fr.aMin + mA - fr.aC, fr.aMax - mA - fr.aC, 40, pref ? pref.u : 0);
      const vs = sp.v != null ? [sp.v] : steps(zLo, zHi, 30, pref ? pref.v : zPref);
      const load = faceLoad(face);
      // Izgaranın yanında sütunun en alçak konumu da denenir: yüksekliği ancak yeten duvarda tek geçerli konum odur ve
      // üst boşluk önerisi (heightNeed) de ona göre hesaplanır (1e-7: engelin üstüyle çakışma sınırında kayan nokta payı)
      const vsAt = (u) => (sp.v != null ? vs : [...vs, colLow(fr, fr.aC + u, E, pd) - z0 + 1e-7]);
      for (const u of us) for (const v of vsAt(u)) {
        const iss = wallIssues(pd, fr, fr.aC + u, z0 + v, E, spot);
        if (iss.some((x) => x.level === 'error' || x.code === 'below')) continue;
        let sc;
        if (pref) {
          sc = Math.hypot(u - pref.u, v - pref.v) + load * 3;
        } else if (pd.kind === 'rf' && rfC) {
          const pt = [0, 0, z0 + v];
          pt[fr.axis] = fr.inner; pt[fr.along] = fr.aC + u;
          sc = Math.hypot(pt[0] - rfC[0], pt[1] - rfC[1], pt[2] - rfC[2]) + load * 3;
        } else {
          sc = load * 30 + Math.abs(u) * 0.4 + Math.abs(v - zPref) * 0.6;
        }
        if (!best || sc < best.score) best = { face, u, v, score: sc };
      }
    }
    if (!best && !sp.face && allowed.includes('lid')) return search(pd, { ...sp, face: 'lid', rfC });
    return best;
  }

  /** Duvar sütununun en alçak merkez yüksekliği: tabanın ya da sütundaki engelin (kapak dili hariç; dil kavite üstüyle
   * birlikte yükselir) üstü + boşluk + zarf/2 */
  function colLow(fr, a, E, pd) {
    const col = innerBox(fr, a, 0, E, pd.inner);
    col.min[2] = -1e9; col.max[2] = 1e9;
    let zHigh = floorTop;
    for (const s of solids) if (!s.lip && hit(col, s.box)) zHigh = Math.max(zHigh, s.box.max[2]);
    return zHigh + GAP + E / 2;
  }

  /** Hiçbir duvara sığmıyorsa: üst boşluk ne kadar artarsa sığar (bileşenlerin üstüne; aramanın denediği sütunlarda) */
  function heightNeed(pd, faces, pref = null) {
    const spot = spotFor(pd, false);
    const E = envelope(pd, spot);
    let need = Infinity;
    for (const face of faces) {
      const fr = frames[face];
      const mA = rIn + (pd.kind === 'gland' ? 2 : GAP) + E / 2;
      for (const u of steps(fr.aMin + mA - fr.aC, fr.aMax - mA - fr.aC, 40, pref ? pref.u : 0)) {
        const zc = colLow(fr, fr.aC + u, E, pd);
        let top = zc + E / 2 + GAP + (fr.lipDepth > 0 ? fr.lipDepth + GAP : 0);
        if (groove) top = Math.max(top, zc + Math.max(pd.hole.d / 2, spot ? spot.d / 2 : 0) + groove.depth + (seal?.land ?? 1));
        need = Math.min(need, top - cavTop);
      }
    }
    return need;
  }

  for (const it of panelItems) {
    const { sp, t } = it;
    const pd0 = panelData(t, sp);
    if (!pd0.hole) continue;
    // Üretici kesim ölçüsü + FDM delik telafisi (dikey ve yatay delikler küçük çıkar)
    const cmp = (v) => (tol ? compHole(v, tol) : v);
    const pd = { ...pd0, hole: { ...pd0.hole, d: cmp(pd0.hole.d), ...(pd0.hole.flat ? { flat: cmp(pd0.hole.flat) } : {}) } };
    let face = sp.face && sp.face !== 'auto' ? sp.face : null;
    let u = sp.u ?? null;
    let v = sp.v ?? null;
    let autoFail = false;
    let best = null;
    // RF: kablonun karttaki ucu (bağlantı) ve yerleşim hedefi; bağlantı yoksa eski davranış (RF bileşenine yakın)
    const lk = (pd.kind === 'rf' && rfLinkOf.get(sp)) || { link: null, fail: null };
    const link = lk.link;
    const rfC = link ? centerOf(link.box) : targetC;
    if (it.auto) {
      best = search(pd, { face, u, v, pref: sp.pref || null, rfC });
      if (best) { face = best.face; u = best.u; v = best.v; } else autoFail = true;
    }
    // Sığmadıysa varsayılan: izinli ilk duvarın ortası
    if (!face) face = pd.faces.includes('wall') ? '-Y' : 'lid';
    const onLid = face === 'lid';
    const spot = spotFor(pd, onLid);
    const E = envelope(pd, spot);
    if (u == null) u = 0;
    if (v == null) v = onLid ? 0 : r1((floorTop + cavTop) / 2 - z0);
    let issues;
    let x, y, z;
    if (onLid) {
      x = center[0] + u; y = center[1] + v; z = zTop;
      issues = lidIssues(pd, x, y, E);
    } else {
      const fr = frames[face];
      const a = fr.aC + u;
      z = z0 + v;
      const c3 = [0, 0, z];
      c3[fr.axis] = fr.outerPlane; c3[fr.along] = a;
      [x, y] = c3;
      issues = wallIssues(pd, fr, a, z, E, spot);
    }
    const item = baseItem(sp, pd, face, issues);
    Object.assign(item, { u, v, uAuto: sp.u == null || sp.face == null, vAuto: sp.v == null || sp.face == null, faceAuto: !sp.face, x, y, z, spot, E, autoFail });
    if (!onLid) item.uAxis = frames[face].along === 0 ? 'X' : 'Y';
    if (pd.kind === 'rf') {
      // manual: kart tarafı elle seçildi; confirmed: aile adından değil kullanıcının onayından (V2.19.2). rfFail: elle seçim
      // neden bağlanmadı (rfUnlinkedWhy)
      item.rfLink = link ? { partId: link.id, name: link.name, family: link.family, port: link.port, ...(link.manual ? { manual: true, confirmed: link.confirmed } : {}) } : null;
      item.rfFail = lk.fail || null;
    }
    // Elle konumda hata varsa: otomatik konum öner (porttan eklenen parçanın konumu port ayarındadır)
    if (!it.auto && issues.some((q) => q.level === 'error') && sp.autoPort) {
      item.fix = { key: 'portEdit', value: sp.key, label: 'Konumu düzenle' };
    } else if (!it.auto && issues.some((q) => q.level === 'error')) {
      const same = search(pd, { face: sp.face, rfC });
      const alt = same || search(pd, { rfC });
      if (alt) item.fix = { key: 'panelAuto', value: `${sp.uid}:${same ? 'uv' : 'all'}`, label: same ? 'bu duvarda otomatik konuma al' : 'otomatik konuma al' };
    }
    if (autoFail && !onLid) {
      const need = heightNeed(pd, sp.face ? [sp.face] : pd.faces.includes('wall') ? WALL_FACES : [], sp.pref || null);
      const fixes = [];
      if (Number.isFinite(need) && need > 0 && need < 60) {
        const tc = Math.ceil((p.topClearance + need) * 10) / 10;
        fixes.push({ key: 'topClearance', value: tc, label: `üst boşluğu ${f(tc)} mm yap` });
      }
      // Porttan eklenen parça (V2.11, spec §4.5): tercih edilen konumun yanındaki dikey kenara kenar payı (bir parça zarfı
      // + 1 mm (V), o kenarın bugünkü payının üstüne); kullanıcının büyük seçtiği rakorda kablo çapına uyan en küçük ölçü
      if (sp.autoPort) {
        const side = `${(sp.pref?.u ?? 0) >= 0 ? '+' : '-'}${frames[face].along === 0 ? 'X' : 'Y'}`;
        const mm = Math.ceil(((sideRoom[side] || 0) + E + 1) * 10 - 1e-6) / 10;
        fixes.push({ key: 'sideRoom', value: `${side}|${mm}`, label: 'Kenar payı aç' });
        if (pd.kind === 'gland' && sp.glandMin) fixes.push({ key: 'portGland', value: `${sp.key}|${sp.glandMin}`, label: `${sp.glandMin} rakor` });
      }
      if (fixes.length) {
        item.fix = fixes[0];
        if (fixes.length > 1) item.fixes = fixes;
      }
    }
    // Duvara izinli parça yükseklik yetmediği için kapağa konduysa: duvara almak için gereken üst boşluk
    if (onLid && !sp.face && !autoFail && pd.faces.includes('wall')) {
      const need = heightNeed(pd, WALL_FACES);
      if (Number.isFinite(need) && need > 0 && need < 60) item.wallNeed = Math.ceil((p.topClearance + need) * 10) / 10;
    }
    out.items.push(item);

    // Bu elemanın kapladığı yer (sonrakiler için)
    const nm = panelTitle(pd);
    if (onLid) {
      placed.push({ face: 'lid', x, y, r: pd.eo / 2, name: nm, box: { min: [x - E / 2, y - E / 2, cavTop - pd.inner], max: [x + E / 2, y + E / 2, cavTop] } });
    } else {
      const fr = frames[face];
      const a = fr.aC + u;
      const W = Math.max(E, pd.eo);
      placed.push({ face, a0: a - W / 2, a1: a + W / 2, z0: z - W / 2, z1: z + W / 2, name: nm, box: innerBox(fr, a, z, E, pd.inner) });
    }

    // Katı model: delik (+ D düzlüğü) ve lamba
    const r = pd.hole.d / 2;
    if (onLid) {
      // Kapak ayrı malzemedeyse delik telafisi kapak malzemesinden
      const lh = lidTol && lidTol !== tol ? { d: compHole(pd0.hole.d, lidTol), flat: pd0.hole.flat ? compHole(pd0.hole.flat, lidTol) : null } : pd.hole;
      const lrr = lh.d / 2;
      out.holes.push({ part: 'lid', axis: 2, p: [x, y, cavTop - 1], len: lidT + 2, r: lrr, flat: pd.hole.shape === 'D' ? { axis: 1, at: y - lrr + lh.flat } : null });
      if (spot) out.spots.push({ part: 'lid', axis: 2, p: [x, y, cavTop - 0.5], len: spot.depth + 0.5, r: spot.d / 2 });
    } else {
      const fr = frames[face];
      const a = fr.aC + u;
      const pt = [0, 0, z];
      pt[fr.along] = a;
      pt[fr.axis] = Math.min(fr.inner, fr.outerPlane) - 1;
      out.holes.push({ part: 'base', axis: fr.axis, p: pt, len: wall + 2, r, flat: pd.hole.shape === 'D' ? { axis: 2, at: z - r + pd.hole.flat } : null });
      if (spot) {
        const sp0 = spot.side === 'inner' ? fr.inner : fr.outerPlane;
        const n0 = spot.side === 'inner' ? sp0 - fr.dir * 0.5 : sp0 + fr.dir * 0.5;
        const n1 = spot.side === 'inner' ? sp0 + fr.dir * spot.depth : sp0 - fr.dir * spot.depth;
        const q = [...pt];
        q[fr.axis] = Math.min(n0, n1);
        out.spots.push({ part: 'base', axis: fr.axis, p: q, len: Math.abs(n1 - n0), r: spot.d / 2 });
      }
    }

    // 3B görsel: dış yüz noktası, dışa bakan yön, panel kalınlığı
    const panelT = spot ? pd.panelMax : onLid ? lidT : wall;
    if (onLid) {
      out.visuals.push({ kind: pd.kind, id: pd.id, part: 'lid', anchor: [x, y, zTop - (spot?.side === 'outer' ? spot.depth : 0)], dir: [0, 0, 1], t: panelT, pd: visualDims(pd) });
    } else {
      const fr = frames[face];
      const dv = [0, 0, 0]; dv[fr.axis] = fr.dir;
      const an = [x, y, z];
      if (spot?.side === 'outer') an[fr.axis] -= fr.dir * spot.depth;
      out.visuals.push({ kind: pd.kind, id: pd.id, part: 'base', anchor: an, dir: dv, t: panelT, pd: visualDims(pd) });
    }

    // Malzeme listesi
    const where = `${FACE_LABEL[face]}, delik ${holeText(pd.hole)}${spot ? `, ${spot.side === 'inner' ? 'içten' : 'dıştan'} lamba Ø${f(spot.d)} × ${f(spot.depth)}` : ''}`;
    if (pd.kind === 'rf') {
      out.hasRf = true;
      // Kablo boyu (V2.19.1): bağlı kart konnektörüne uzaklık + 25 mm bükme payı. Bağlantı yoksa kablo listeye girmez:
      // panelde SMA olması kartın radyosunun ona bağlanabildiğini göstermez
      const tgC = link ? centerOf(link.box) : null;
      let pig = '';
      if (tgC) {
        const dist = Math.hypot(x - tgC[0], y - tgC[1], z - tgC[2]) + 25;
        const Lp = PIGTAIL_LENGTHS.find((Lx) => Lx >= dist) || PIGTAIL_LENGTHS[PIGTAIL_LENGTHS.length - 1];
        item.pigtail = Lp;
        pig = `; u.FL (IPEX) – ${pd.code.replace(' panel', '')} pigtail kablo Ø1,13 mm, ${Lp} mm`;
      }
      if (pd.assembly) {
        // Kablo takımı (ör. SMA erkek – IP67 SMA dişi panel kablosu): panel ucu takımın parçasıdır, listede tek satır
        out.bom.push(`1 × ${pd.assembly}${item.pigtail ? `, ${item.pigtail} mm` : ''} — ${where}`);
        out.parts.push(part(pd, { name: pd.name.replace(/\s*\(.*\)$/, ''), spec: `kablo takımının panel ucu; delik ${holeText(pd.hole)}, somun SW ${f(pd.af)}` }, face, [x, y, z], onLid));
        out.parts.push(part(pd, { kind: 'cable', code: '', name: pd.assembly, size: '', length: item.pigtail ?? null, spec: 'koaksiyel kablo takımı' }, face, null, onLid));
      } else {
        out.bom.push(`1 × ${pd.name.replace(/\s*\(.*\)$/, '')}, somun + tırtıllı pul ile — ${where}${pig}`);
        out.parts.push(part(pd, { name: pd.name.replace(/\s*\(.*\)$/, ''), spec: `delik ${holeText(pd.hole)}, somun SW ${f(pd.af)}` }, face, [x, y, z], onLid));
        if (item.pigtail) out.parts.push(part(pd, { kind: 'cable', code: '', name: `u.FL (IPEX) – ${pd.code.replace(' panel', '')} pigtail kablo`, size: 'Ø1,13', length: item.pigtail, spec: 'koaksiyel' }, face, null, onLid));
      }
    } else if (pd.kind === 'gland') {
      out.bom.push(`1 × ${pd.size}×1,5 kablo rakoru (kablo Ø${f(pd.clamp[0])}–${f(pd.clamp[1])} mm, IP68) + ${pd.size}×1,5 kontra somun — ${where}`);
      out.parts.push(part(pd, { name: 'Kablo rakoru, plastik, kontra somunlu', size: `${pd.size}×1,5`, spec: `kablo Ø${f(pd.clamp[0])}–${f(pd.clamp[1])}, IP68` }, face, [x, y, z], onLid));
    } else if (pd.kind === 'vent') {
      out.bom.push(`1 × M12×1,5 basınç dengeleme elemanı (membranlı) + kontra somun — ${where}`);
      out.parts.push(part(pd, { name: 'Basınç dengeleme elemanı, membranlı', size: 'M12×1,5', spec: 'kontra somunlu' }, face, [x, y, z], onLid));
    } else {
      out.bom.push(`1 × özel panel elemanı (${holeText(pd.hole)}${pd.af ? `, somun SW ${f(pd.af)}` : ''}) — ${where}`);
      out.parts.push(part(pd, { name: 'Özel panel elemanı', size: holeText(pd.hole), spec: pd.af ? `somun SW ${f(pd.af)}` : '' }, face, [x, y, z], onLid));
    }
  }

  // --- Kontroller ---
  const label = (it) => `${it.title} (${FACE_LABEL[it.face]})`;
  // Eleman türüne göre yerleşim kuralı
  const itemRule = (it) => (it.kind === 'foot' ? 'PNL-FOOT' : it.kind === 'lightpipe' ? 'PNL-LIGHTPIPE' : 'PNL-PLACE');
  for (const it of out.items) {
    const errs = it.issues.filter((q) => q.level === 'error');
    const focusOf = (q) => q.focus || (q.who ? q.who.filter((s) => s.comp).map((s) => partId(s.name)).find(Boolean) : null) || null;
    if (it.autoFail) {
      // Otomatik yerleşim başarısız: tek satır (neden + düzeltme önerisi)
      const why = errs[0] ? ` Gösterilen konumda ${errs[0].text}.` : '';
      const where = it.faceAuto ? `hiçbir ${it.pd.faces.includes('lid') ? 'duvara ya da kapağa' : 'duvara'}` : `${FACE_LABEL[it.face]} üzerinde ${it.uAuto && it.vAuto ? 'hiçbir yere' : 'verilen hizada'}`;
      add('error', `${label(it)}: ${where} çakışmasız sığmadı.${why}`, it.fix || null, errs[0] ? focusOf(errs[0]) : null, 'PNL-AUTO-FAIL',
        it.fixes ? { fixes: it.fixes } : null);
      for (const q of it.issues.filter((x) => x.level !== 'error')) add(q.level, `${label(it)}: ${q.text}.`, null, focusOf(q), itemRule(it));
    } else {
      let fixUsed = false;
      for (const q of it.issues) {
        // Satırın kendi düzeltmesi (V2.20: kenardaki ışık borusu için PCB–duvar boşluğu) önce; yoksa parçanın düzeltmesi ilk hataya
        const own = q.fix || null;
        const fx = own || (q.level === 'error' && it.fix && !fixUsed ? it.fix : null);
        if (fx && !own) fixUsed = true;
        add(q.level, `${label(it)}: ${q.text}.`, fx, focusOf(q), itemRule(it), q.meta || null);
      }
    }
    if (!errs.length && !it.autoFail && it.kind !== 'foot' && it.kind !== 'lightpipe') {
      const pos = it.face === 'lid' ? `X ${f(it.u)} / Y ${f(it.v)}` : `${it.uAxis} ${f(it.u)} / Z ${f(it.v)}`;
      add('ok', `${label(it)}: ${holeText(it.pd.hole)} delik, merkez ${pos} mm${it.uAuto || it.vAuto ? ' (otomatik)' : ''}${it.pd.inner ? `; içeride ${f(it.pd.inner)} mm boşluk var` : ''}.`, null, null, 'PNL-OK');
    }
    if (it.kind === 'lightpipe' && !errs.length && it.positions.length) {
      const Ls = [...new Set(it.positions.map((q) => f(q.L)))].join(' / ');
      add('ok', it.pd.seal === 'gasket'
        ? `${it.positions.length} LED üstüne kapakta Ø${f(it.pd.hole.d)} geçiş deliği; contalı boru, standart boy ${Ls} mm, uç LED'den ${[...new Set(it.positions.map((q) => f(q.gap)))].join(' / ')} mm.`
        : `${it.positions.length} LED üstüne kapakta Ø${f(it.pd.hole.d)} delik; boru boyu ${Ls} mm.`, null, null, 'PNL-LIGHTPIPE');
    }
    if (it.kind === 'foot' && !errs.length) add('ok', `4 × ${it.size} lastik ayak taban köşelerinde${bump > 0 ? `; tabandan çıkan ${f(bump)} mm ${bottomBumps[0].what} yere değmez` : ''}.`, null, null, 'PNL-FOOT');
    if (it.spot) {
      const t0 = it.face === 'lid' ? lidT : wall;
      add('info', `${label(it)}: et ${f(t0)} mm, parça en fazla ${f(it.pd.panelMax)} mm panele oturur; ${it.spot.side === 'inner' ? 'içten' : 'dıştan'} Ø${f(it.spot.d)} × ${f(it.spot.depth)} mm lamba ile yerel inceltildi.`,
        null, null, 'PNL-SPOT', { measured: t0, limit: it.pd.panelMax, op: '<=', unit: 'mm' });
      if (it.face !== 'lid' && rules.process === 'injection') add('warn', `${label(it)}: yan duvardaki lamba ve delik kalıpta yan maça ister.`, null, null, 'INJ-SIDE-ACTION');
      if (it.face !== 'lid' && rules.process === 'cnc') add('info', `${label(it)}: lamba dış yüzde (iç yüzdeki lamba 3 eksende işlenemez); somun lamba içinde kalır, lokma anahtar gerekir.`, null, null, 'CNC-SETUPS');
    }
    if (it.wallNeed) {
      // Sayısal anahtar kullanılmaz: varsayılan parametreler bunu kendiliğinden uygulamasın (kullanıcı kararı)
      add('info', `${label(it)}: duvar yüksekliği yetmediği için kapağa kondu. Duvara almak için bileşen üstü boşluk ${f(it.wallNeed)} mm olmalı.`,
        { key: 'setParam', value: `topClearance:${it.wallNeed}`, label: `${f(it.wallNeed)} mm yap` }, null, 'PNL-WALL-NEED');
    }
    // Kablo takımında boy IP-PORT-PANEL bulgusunda yazılır (u.FL pigtail değildir)
    if (it.kind === 'rf' && it.rfLink && it.pigtail && !it.pd.assembly) {
      add('info', `${label(it)}: kartın ${it.rfLink.name} çıkışına${it.rfLink.manual ? ' (elle seçildi)' : ''} yaklaşık ${it.pigtail} mm u.FL pigtail kablo yeter.`, null, it.rfLink.partId != null ? { partId: it.rfLink.partId } : null, 'PNL-RF-CABLE', { measured: it.pigtail, limit: 150, op: '<=', unit: 'mm' });
    }
    // Bağlantı yok (V2.19.1): panel konnektörü sığsa da kartın radyosuna bağlanamaz. Düzeltme (V2.19.2): Gelişmiş'te panel
    // satırının kart tarafı seçimi (porttan eklenen parçanın kart tarafı portudur)
    if (it.kind === 'rf' && !it.rfLink) {
      add('warn', `${label(it)}: kartta uyumlu RF çıkışı doğrulanmadı (${rfUnlinkedWhy(it.rfFail, it.pd.mates)}); kablo malzeme listesine eklenmedi, konnektör kartın radyosuna bağlanamaz.`,
        it.autoPort ? null : { key: 'panelBoard', value: it.uid, label: 'Kart tarafını seç' }, it.rfFail?.partId != null ? { partId: it.rfFail.partId } : null, 'PNL-RF-CABLE');
    }
    if (it.kind === 'vent' && it.face === 'lid') add('info', `${label(it)}: membran yukarı bakıyor; yağmur ve su birikintisi alan yerde duvara (yana) alınmalı.`, null, null, 'PNL-VENT');
    if (it.kind === 'gland') add('info', `${label(it)}: kablo dış çapı Ø${f(it.pd.clamp[0])}–${f(it.pd.clamp[1])} mm olmalı; kontra somun içten ${f(it.pd.af)} mm anahtarla sıkılır.`, null, null, 'PNL-GLAND');
    if (it.face !== 'lid' && it.face !== 'bottom' && it.kind !== 'foot' && rules.process === 'fdm' && it.pd.hole && it.pd.hole.d >= 8 && it.pd.hole.shape !== 'D') {
      add('info', `${label(it)}: yan duvardaki Ø${f(it.pd.hole.d)} deliğin üst yarısı baskıda köprü yapar ve hafif sarkar; baskıdan sonra matkap/rayba ile ölçüye getirilmeli.`, null, null, 'FDM-HOLE-HORIZ',
        { measured: it.pd.hole.d, unit: 'mm' });
    }
  }
  // Kartın RF çıkışına bağlı ve hatasız yerleşmiş RF parçaları (V2.19.1): RF-METAL-BODY yalnız bunlarla geçer
  out.rfLinks = out.items.filter((it) => it.kind === 'rf' && it.rfLink && !it.autoFail && !it.issues.some((q) => q.level === 'error'))
    .map((it) => ({ title: it.title, face: it.face, partId: it.rfLink.partId, name: it.rfLink.name, port: it.rfLink.port, manual: !!it.rfLink.manual }));
  const wallParts = out.items.filter((it) => it.face && WALL_FACES.includes(it.face));
  if (wallParts.length && rules.process === 'injection' && !wallParts.some((it) => it.spot)) add('warn', 'Yan duvardaki panel delikleri kalıpta yan maça ister; ya da kalıptan sonra delinir.', null, null, 'INJ-SIDE-ACTION');
  if (wallParts.length && rules.process === 'cnc') add('info', 'Yan duvar panel delikleri ikinci bağlama ya da 4. eksen ister.', null, null, 'CNC-SETUPS');

  // Sızdırmazlık
  if (seal) {
    for (const it of out.items) {
      if (it.kind === 'rf' && !(it.pd.ip >= 67)) add('info', `${label(it)}: ${seal.label} için O-ringli (IP67) panel konnektörü seçilmeli; boştayken toz kapağı takılmalı.`, null, null, 'IP-PANEL');
      if (it.kind === 'custom') add('info', `${label(it)}: ${seal.label} için IP sınıflı (contalı) parça seçilmeli.`, null, null, 'IP-PANEL');
    }
    // Kapaktan geçen ışık borusu (V2.20): geçiş contalı olmalı ve parçanın sınıfı (veri sayfası) kutunun seviyesini kapsamalı
    // (IEC 60529: 7 ve 8 su jetini kapsamaz). Contasız boru hata (açık port gibi, IP-PORT-SEAL); sınıfı kapsamayan contalı boru
    // uyarı; kapsayan geçiş "ok", ama kutunun IP seviyesi ancak tamamlanmış kutunun testiyle kanıtlanır (IP-TEST)
    for (const it of out.items.filter((x) => x.kind === 'lightpipe' && x.positions?.length)) {
      const foc = it.positions[0].partId != null ? { partId: it.positions[0].partId } : null;
      const ipTxt = it.pd.ip ? `IP${[].concat(it.pd.ip).join('/IP')}` : '';
      const cov = it.pd.seal === 'gasket' ? ipCovers(it.pd.ip, seal.id) : { ok: false, why: 'unsealed' };
      if (cov.why === 'unsealed' || cov.why === 'unrated') {
        const alt = types.find((x) => x.kind === 'lightpipe' && x.seal === 'gasket' && ipCovers(x.ip, seal.id).ok)
          || types.find((x) => x.kind === 'lightpipe' && x.seal === 'gasket');
        add('error', `${label(it)}: ${seal.label} kutuda kapaktan geçen ${it.positions.length} ışık borusu ${cov.why === 'unsealed' ? 'contasız (kapağa sıkı geçen çubuk)' : 'sınıfsız'}; su ve toz deliğin çevresinden girer, ${seal.label} sağlanamaz. Contalı ışık borusu seçilmeli ya da LED ışığı kapak açıklığından verilmeli.`,
          alt ? { key: 'panelSwap', value: `${it.uid}:${alt.id}`, label: 'Contalı ışık borusu seç' } : null, foc, 'IP-PANEL-PASS');
      } else if (!cov.ok) {
        add('warn', `${label(it)}: contalı geçiş, ama parçanın ${ipTxt} sınıfı ${seal.label} seviyesini kapsamıyor${cov.why === 'jet' ? ' (IEC 60529: daldırma sınıfı 7 ve 8 su jetini (5, 6) kapsamaz; parça çift kodlu değil)' : ''}; su jetine dayanımı üreticiden ya da testle doğrulanmalı.`,
          null, foc, 'IP-PANEL-PASS');
      } else {
        add('ok', `${label(it)}: contalı geçiş, veri sayfasına göre ${ipTxt}; kutunun ${seal.label} seviyesi tamamlanmış kutunun IEC 60529 testiyle doğrulanmalı.`, null, foc, 'IP-PANEL-PASS');
      }
    }
    const glands = out.items.filter((it) => it.kind === 'gland' || it.kind === 'vent');
    if (glands.length) add('ok', `${glands.length} rakor / basınç elemanı IP68 sınıfında; conta yüzeyi düz ve temiz olmalı.`, null, null, 'IP-PANEL');
    // Basınç dengeleme (RST, Gore; araştırma ENC-VENT-01): IP65 ve üstü sızdırmaz kutularda önerilir; IP68 iddiasıyla
    // nefes alan eleman birlikte kullanılmaz
    const ipHigh = /^IP6[5-9]/i.test(String(seal.id || ''));
    const ip68 = /^IP68/i.test(String(seal.id || ''));
    const hasVent = out.items.some((it) => it.kind === 'vent');
    if (ipHigh && !ip68 && !hasVent) {
      add('info', `${seal.label} sızdırmaz kutuda sıcaklık ve basınç değişimi contayı zorlar ve yoğuşma yapar: dikey yan duvarın üst kısmına membranlı basınç dengeleme elemanı önerilir.`,
        { key: 'panelAdd', value: 'vent-m12', label: 'Basınç dengeleme ekle' }, null, 'IP-VENT');
    } else if (ip68) {
      add(hasVent ? 'warn' : 'info', hasVent
        ? `${seal.label} iddiasıyla nefes alan (membranlı) basınç dengeleme elemanı birlikte kullanılmamalı; sürekli daldırmada membran su geçirebilir.`
        : `${seal.label}: nefes alan basınç dengeleme elemanı kullanılmaz; basınç farkı kapak ve conta tasarımıyla karşılanmalı.`, null, null, 'IP-VENT');
    }
  }
  return out;

  // autoPort: IP port yolundan (panel/rakor) otomatik eklenen parça, portKey: o portun anahtarı ("partId|kenar")
  function baseItem(sp, pd, face, issues) {
    return { uid: sp.uid, type: pd.id, kind: pd.kind, title: panelTitle(pd), size: pd.size, face, pd, issues, hole: pd.hole, autoPort: !!sp.autoPort, portKey: sp.key ?? null };
  }
}

/** 3B model için gereken ölçüler */
function visualDims(pd) {
  return { kind: pd.kind, af: pd.af, e: pd.e, eo: pd.eo, holeD: pd.hole?.d, outer: pd.outer, inner: pd.inner, size: pd.size, clamp: pd.clamp };
}

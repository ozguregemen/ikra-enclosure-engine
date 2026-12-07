/*
 * IP port sızdırmazlığı (V2.9): port başına sızdırmazlık yolu, karşı fiş zarfı, FDM'de pahlı açıklık,
 * O-ring'li vidalı port kapağının yerleşimi, vidası ve oturma düzlemi. Saf fonksiyonlardır (three.js'siz).
 * Kaynaklar docs/KAYNAKLAR.md'de: USB-IF fiş zarfı, Parker yüz contası [M1] (iç köşe radyüsü ≥ 3 × kesit),
 * kanal ile vida deliği arası ≥ 0,5 × d (V), sızdırmazlık pulu ölçüleri (V).
 */
import { isInternalConnectorName, CABLE_NAME_RE } from './ports.js';

/** Sızdırmazlık yolları: kapak açılarak (duvar tam), IP67 panel parçası, kablo rakoru, vidalı kapak, açık */
export const SEAL_PATHS = Object.freeze(['lid', 'panel', 'gland', 'cover', 'open']);
export const SEAL_PATH_LABEL = Object.freeze({
  lid: 'Kapak açılarak', panel: 'Panel parçası (IP67)', gland: 'Kablo rakoru', cover: 'Vidalı kapak', open: 'Açık (sızdırmaz değil)',
});

/**
 * Port kullanımı (V2.11, spec 2026-12-05-ip-port-usage §4.1): IP seviyesi seçiliyken her port için seçilir; sızdırmazlık
 * yolu kullanımdan çıkar. none: duvar tam, konnektör içeride; service: kapak açılarak bağlanır (yol 'lid'); cable: kalıcı
 * kablo rakordan (gland); field: sahada tak-çıkar IP67 panel parçası (panel); access: dışarıdan, O-ring'li vidalı kapak
 * (cover); open: açık, IP yok. Saklama portOverrides[key].usage.
 */
export const USAGES = Object.freeze(['none', 'service', 'cable', 'field', 'access', 'open']);
export const USAGE_LABEL = Object.freeze({
  none: 'Kullanılmıyor', service: 'Servis (kapak açılarak)', cable: 'Kalıcı kablo', field: 'Sahada tak-çıkar',
  access: 'Dışarıdan servis', open: 'Açık (IP yok)',
});
export const USAGE_PATH = Object.freeze({ none: null, service: 'lid', cable: 'gland', field: 'panel', access: 'cover', open: 'open' });
/** Eski projelerdeki yol alanı (seal, V2.9–V2.10) → kullanım */
const LEGACY_USAGE = Object.freeze({ panel: 'field', gland: 'cable', cover: 'access', open: 'open' });
const hasOwn = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
/** Sızdırmazlık pulu dış çapı: ISO 7089 d2 (vekil ölçü, V); kalınlık 1,0 mm (V) */
export const SEAL_WASHER_D2 = Object.freeze({ M2: 5, 'M2.5': 6, M3: 7, M4: 9, M5: 10 });
const SEAL_WASHER_S = 1.0;

// Bileşen adı eşlemeleri (büyük/küçük harf duyarsız). SMA yalnızca ayrı sözcük olarak: diyot kılıfı D_SMA ve TVS SMAJ… değil.
const DIODE_RE = /^D_SM[ABC](_|$)/i;
const SMA_RE = /(^|[^a-z0-9])(rp-?)?sma([^a-z]|$)/i;
const RPSMA_RE = /(^|[^a-z0-9])rp-?sma([^a-z]|$)/i;
const RF_RE = new RegExp(`${SMA_RE.source}|bnc|(^|[^a-z0-9])m12([^0-9]|$)`, 'i');
const CABLE_RE = CABLE_NAME_RE;
const XT_RE = /xt-?(30|60)/i;
// Konnektör aileleri (sırayla denenir; ilk eşleşen kazanır). Kimlikler rules/plugs.json satırlarının kimlikleridir.
// Arayüz adı alt türden önce (V2.11, görülmemiş kartlar): "Type A/C/D" HDMI'de de alt türdür (HDMI 1.4: A standart, C mini,
// D mikro), USB-A/C sanılmaz. Alt tür ve arayüz adı iki sırada da yazılır ("Micro USB", "USB Micro-B", "Micro-B USB")
const FAMILY_RES = [
  ['dc', /dc[_-]?(barrel|jack|power)|barrel[_-]?jack|power[_-]?jack/i],
  ['micro-hdmi', /micro[_-]?hdmi|hdmi[_-]?(type[_-]?)?(micro|d)([^a-z]|$)/i],
  ['hdmi', /hdmi/i],
  ['usb-c', /type[_-]?c([^a-z]|$)|usb[_-]?c([^a-z]|$)/i],
  ['micro-b', /micro[_-]?(b[_-]?)?usb|usb[_-]?micro/i],
  ['mini-b', /mini[_-]?(b[_-]?)?usb|usb[_-]?mini/i],
  ['usb-a', /usb[_-]?a([^a-z]|$)|type[_-]?a([^a-z]|$)/i],
  ['usb-b', /usb[_-]?b([^a-z]|$)|type[_-]?b([^a-z]|$)/i],
  ['rj45', /rj-?45|8p8c|ethernet/i],
  ['audio', /audio|3[._]5[_-]?mm|trrs|phone[_-]?jack/i],
  ['sd', /micro[_-]?sd|sd[_-]?card|tf[_-]?card/i],
];
/** Güç girişi sayılan USB cihaz portları, öncelik sırasıyla (spec §4.2) */
const POWER_USB = ['usb-c', 'micro-b', 'mini-b', 'usb-b'];

/**
 * Konnektör ailesi bileşen adından: 'rf' (SMA, RP-SMA, BNC, M12), 'terminal' (klemens, JST, Molex, XT), 'dc', 'usb-c',
 * 'micro-b', 'mini-b', 'usb-a', 'usb-b', 'rj45', 'micro-hdmi', 'hdmi', 'audio', 'sd'; konnektör değilse null (SMx diyot
 * kılıfı, LED, pin başlığı, anten…). İç ara bağlantının (pin başlığı, köprü, kart-kart… ports.js) dış fiş ailesi yoktur.
 */
export function connectorFamily(name) {
  const n = String(name || '');
  if (!n || DIODE_RE.test(n) || isInternalConnectorName(n)) return null;
  if (RF_RE.test(n)) return 'rf';
  if (CABLE_RE.test(n)) return 'terminal';
  for (const [id, re] of FAMILY_RES) if (re.test(n)) return id;
  return null;
}

const idLess = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a < b : String(a) < String(b));
const lowestId = (list) => (list.length ? list.reduce((a, q) => (idLess(q.id, a.id) ? q : a)).id : null);

/**
 * Kartın güç girişi (spec §4.2, en çok bir port): DC jak (en küçük kimlik); DC jak yoksa ve kablo ucu (klemens) varsa
 * yok (güç kablo ucundan); ikisi de yoksa ilk USB cihaz portu (USB-C > mikro-B > mini-B > USB-B, ailede en küçük kimlik).
 */
export function powerPartId(parts) {
  const fam = (parts || []).filter((p) => p && !p.isBoard).map((p) => ({ id: p.id, f: connectorFamily(p.name) })).filter((q) => q.f);
  const dc = fam.filter((q) => q.f === 'dc');
  if (dc.length) return lowestId(dc);
  if (fam.some((q) => q.f === 'terminal')) return null;
  for (const f of POWER_USB) {
    const l = fam.filter((q) => q.f === f);
    if (l.length) return lowestId(l);
  }
  return null;
}

/** Varsayılan kullanım (kullanıcı seçmediyse): RF → field, kablo ucu → cable, güç portu → cable, diğerleri → none */
export function defaultUsage(name, partId, powerId) {
  const f = connectorFamily(name);
  if (f === 'rf') return 'field';
  if (f === 'terminal') return 'cable';
  if (partId != null && powerId != null && String(partId) === String(powerId)) return 'cable';
  return 'none';
}

/**
 * Portun kullanımı: kullanıcının seçimi (usage) > kapatılmış port (enabled: false → none; V2.9'da kapalı portun yolu yok
 * sayılırdı, eski proje aynı geometriyi vermeli) > eski yol alanı (seal) > elle eklenen port (add → access; kullanıcı
 * açıklık istedi) > senaryo (ctx.usageAll) > varsayılan. auto: varsayılan mı. port: { key, name, partId };
 * ctx: { powerId, usageAll }.
 */
export function usageOf(port, overrides, ctx = {}) {
  const ov = overrides?.get?.(port.key);
  if (ov && USAGES.includes(ov.usage)) return { usage: ov.usage, auto: false };
  if (ov?.enabled === false) return { usage: 'none', auto: false };
  if (ov && hasOwn(LEGACY_USAGE, ov.seal)) return { usage: LEGACY_USAGE[ov.seal], auto: false };
  if (ov?.add) return { usage: 'access', auto: false };
  if (USAGES.includes(ctx?.usageAll)) return { usage: ctx.usageAll, auto: false };
  return { usage: defaultUsage(port.name, port.partId, ctx?.powerId ?? null), auto: true };
}

/** Kullanımı kullanıcı mı belirledi (anlık DFM yalnız varsayılan kullanımı değiştirebilir; spec §4.5) */
export function isUserUsage(ov, usageAll) {
  if (USAGES.includes(usageAll)) return true;
  if (!ov) return false;
  return USAGES.includes(ov.usage) || hasOwn(LEGACY_USAGE, ov.seal) || ov.enabled === false || !!ov.add;
}

/** Port satırındaki kullanım seçenekleri: etiket, varsayılan işareti ve seçilemeyen/eksik veri notu */
export function usageChoices({ name, partId, powerId } = {}) {
  const def = defaultUsage(name, partId, powerId);
  const noPanel = !panelTypeFor(name, 'panel');
  return USAGES.map((id) => ({
    id, label: USAGE_LABEL[id], isDefault: id === def,
    note: id === 'field' && noPanel ? 'bu aile için IP67 panel parçası yok; panel deliğini girin'
      : id === 'open' ? 'kutu bu portta sızdırmaz olmaz (IP-PORT-SEAL)' : '',
  }));
}

/** Yolun kütüphane parçası: panel → IP67 SMA / RP-SMA (diğer konnektörlerde yok), rakor → M12 (XT güç konnektöründe M16) */
export function panelTypeFor(name, path, cableD = null, glandType = null) {
  const n = String(name || '');
  if (path === 'gland') {
    // XT güç kablosu M16 (bugünkü); diğerlerinde kablo çapını (bilinmiyorsa 5 mm, V) sıkan en küçük rakor, uymazsa en büyüğü
    if (XT_RE.test(n)) return { type: 'gland', size: 'M16' };
    const sizes = glandSizes(glandType);
    const size = glandSizeFor(cableD ?? 5, glandType) ?? (sizes.length ? sizes[sizes.length - 1][0] : 'M12');
    return { type: 'gland', size };
  }
  if (path !== 'panel' || DIODE_RE.test(n)) return null;
  if (RPSMA_RE.test(n)) return { type: 'rpsma-bh-ip67' };
  if (SMA_RE.test(n)) return { type: 'sma-bh-ip67' };
  return null;
}

// Kablo rakoru ölçüleri (toolbox/panel-parts.json "gland" ile aynı; sıkma aralıkları Lapp SKINTOP ST-M): toolbox yokken yedek
const GLAND_DEFAULT_SIZES = Object.freeze({
  M12: Object.freeze({ hole: 12.5, af: 15, inner: 7, clamp: Object.freeze([3.5, 7]) }),
  M16: Object.freeze({ hole: 16.5, af: 19, inner: 7, clamp: Object.freeze([4.5, 10]) }),
  M20: Object.freeze({ hole: 20.5, af: 24, inner: 8, clamp: Object.freeze([7, 13]) }),
  M25: Object.freeze({ hole: 25.5, af: 29, inner: 9, clamp: Object.freeze([9, 17]) }),
});
/** Kalabalık kenarda komşu rakorlar arası en az boşluk: anahtar ağzı köşe ölçüsü + bu pay (mm, V; spec §4.4) */
export const GLAND_GAP = 3;
/** Kalabalık kenarda eksenden kayan rakorun kablosu için fiş bölgesine eklenen bükme payı (mm, V; spec §4.4) */
export const PLUG_BEND = 10;
export const GLAND_NOTE = 'Kablo önce rakordan geçirilir, fiş sonra takılır (sahada takılan fiş) ya da bölünebilen kablo girişi kullanılır.';

/** Rakor ölçüleri delik çapına göre küçükten büyüğe: [[ölçü, { hole, af, inner, clamp, e }], …]; e = anahtar ağzı köşe
 * ölçüsü (af · 2/√3). Tipte ölçü yoksa yedek tablo. */
export function glandSizes(glandType) {
  const src = glandType?.sizes && Object.keys(glandType.sizes).length ? glandType.sizes : GLAND_DEFAULT_SIZES;
  return Object.entries(src).filter(([, z]) => Array.isArray(z?.clamp) && z.clamp.length === 2)
    .map(([s, z]) => [s, { ...z, e: z.af ? (z.af * 2) / Math.sqrt(3) : (Number(z.hole) || 0) + 3 }])
    .sort((a, b) => (Number(a[1].hole) || 0) - (Number(b[1].hole) || 0));
}

/** Sıkma aralığı kablo dış çapını içeren en küçük rakor ölçüsü (spec §4.4); hiçbiri içermiyorsa ya da çap yoksa null */
export function glandSizeFor(cableD, glandType) {
  const d = Number(cableD);
  if (!(d > 0)) return null;
  const hit = glandSizes(glandType).find(([, z]) => d >= z.clamp[0] - 1e-9 && d <= z.clamp[1] + 1e-9);
  return hit ? hit[0] : null;
}

/** Fişi rakordan geçmeyen kalıcı kablo (port.glandThrough === false) varsa malzeme listesi ve montaj notu; yoksa null */
export function glandNote(ports) {
  return (ports || []).some((pt) => pt?.glandThrough === false) ? GLAND_NOTE : null;
}

/** Fiş bölgesi derinliği (spec §4.3): fiş boyu + kalıcı kabloda rakorun iç boyu + sahada tak-çıkarda panel parçasının iç
 * boyu + kalabalık kenarda kalıcı kablonun bükme payı */
export function plugZoneDepth({ len, usage, glandInner = 0, panelInner = 0, crowded = false }) {
  return (Number(len) || 0) + (usage === 'cable' ? Number(glandInner) || 0 : 0) + (usage === 'field' ? Number(panelInner) || 0 : 0) +
    (usage === 'cable' && crowded ? PLUG_BEND : 0);
}

// Fiş zarfı tablosu yokken genel yedek (plugs.json v2 generic ve grip_min ile aynı; varsayım, V)
const PLUG_GENERIC = Object.freeze({ pad: 2, len: 30, cable_d: 5 });
const PLUG_GRIP_MIN = 10;
const posNum = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);

/**
 * Karşı fişin gövde zarfı (V2.11, spec §4.3): önce kullanıcının girdiği fiş ölçüsü (plugW × plugH; isteğe bağlı plugLen,
 * cableD), sonra konnektör ailesinin plugs.json satırı (aile connectorFamily ile), yoksa genel yedek: konnektör kesiti
 * (secW × secH) + kenar başına pad, len ve cable_d tablonun generic satırından (tablo yoksa koddaki sabitler).
 * Dönüş { id, w, h, len, cable_d, reach, v, generic, source } ya da null (aile yok ve kesit bilinmiyor). reach: fişin
 * kavranabileceği en büyük ön yüz derinliği = len − grip_min. v: zarf varsayım mı; generic: genel yedekten mi.
 */
export function plugEnvelope(name, ov, plugs, secW, secH) {
  const gen = { ...PLUG_GENERIC, ...(plugs?.generic || {}) };
  const grip = Number.isFinite(plugs?.grip_min) ? plugs.grip_min : PLUG_GRIP_MIN;
  const out = (o) => ({ ...o, reach: Math.round((o.len - grip) * 100) / 100 });
  const w = Number(ov?.plugW);
  const h = Number(ov?.plugH);
  if (w > 0 && h > 0) {
    return out({ id: 'user', w, h, len: posNum(ov?.plugLen) ?? gen.len, cable_d: posNum(ov?.cableD) ?? gen.cable_d, v: false, generic: false, source: 'kullanıcı' });
  }
  // Kullanıcının fiş boyu ve kablo çapı, fiş kesiti girilmeden de aile satırını ve genel yedeği ezer (spec §4.3)
  const uLen = posNum(ov?.plugLen);
  const uCable = posNum(ov?.cableD);
  const fam = connectorFamily(name);
  const t = fam ? (plugs?.types || []).find((q) => q.id === fam) : null;
  if (t) {
    return out({ id: t.id, w: t.w, h: t.h, len: uLen ?? posNum(t.len) ?? gen.len, cable_d: uCable ?? t.cable_d ?? null, v: t.v !== false, generic: false, source: t.source || '' });
  }
  const sw = posNum(secW);
  const sh = posNum(secH);
  if (!sw || !sh) return null;
  const r2 = (v) => Math.round(v * 100) / 100;
  return out({ id: 'generic', w: r2(sw + 2 * gen.pad), h: r2(sh + 2 * gen.pad), len: uLen ?? gen.len, cable_d: uCable ?? gen.cable_d, v: true, generic: true,
    source: `genel yedek: konnektör kesiti + kenar başına ${gen.pad} mm (V)` });
}

// Kapak ve taban açıklığı kullanımları (V2.18, spec §8.9): IP'de üstten ya da alttan takılan port kullanılmıyor, servis
// (kapak açılarak) ya da açık (IP'yi bozar). Kablo payı: telde 5 mm (V), şerit kabloda bükme yarıçapı 10 × kalınlık [FLIR-BEND]
export const FACE_USAGES = Object.freeze(['none', 'service', 'open']);
const FACE_WIRE_ALLOW = 5;
const FACE_RIBBON_BEND = 10;

/**
 * Karta dik takılan fişin zarfı (V2.18, spec §8.13): kapak ve taban açıklığı ile üst fiş bölgesi için. familyId plugs.json
 * satırıdır (connectorFamily ailesi ya da mating.json plug alanı: dupont, idc, ffc, wtb); secL × secS parçanın kart
 * yüzündeki kesitidir (uzun × kısa kenar). Satır biçimleri: pitch (n × adım + kenar başına pad), w ve t (şerit: en ×
 * kalınlık), w ve h (yan fiş satırı; uzun kenar w), yalnız pad (kesit + kenar başına pad). Kullanıcının plugW / plugH
 * (uzun / kısa kenar) değeri satırın önüne geçer (id 'user'), plugLen boyu ezer. Dönüş { id, w, h, len, allow, v, source }:
 * w uzun kenara paralel, allow kablo payı; satır yoksa ve kullanıcı iki kenarı da vermediyse null.
 */
export function faceEnvelope(familyId, secL, secS, plugs, ov) {
  const gen = { ...PLUG_GENERIC, ...(plugs?.generic || {}) };
  const r2 = (v) => Math.round(v * 100) / 100;
  const t = familyId ? (plugs?.types || []).find((q) => q.id === familyId) : null;
  let row = null;
  if (t) {
    const L = posNum(secL) ?? 0;
    const S = posNum(secS) ?? 0;
    const pad = posNum(t.pad) ?? 0;
    let w = null;
    let h = null;
    if (posNum(t.pitch)) {
      w = Math.max(1, Math.round(L / t.pitch)) * t.pitch + 2 * pad;
      h = Math.max(1, Math.round(S / t.pitch)) * t.pitch + 2 * pad;
    } else if (posNum(t.w) && posNum(t.t)) {
      w = t.w;
      h = t.t;
    } else if (posNum(t.w) && posNum(t.h)) {
      w = Math.max(t.w, t.h);
      h = Math.min(t.w, t.h);
    } else if (L > 0 && S > 0) {
      w = L + 2 * pad;
      h = S + 2 * pad;
    }
    if (w !== null) {
      const len = Number.isFinite(Number(t.len)) && Number(t.len) >= 0 && t.len !== null ? Number(t.len) : gen.len;
      const allow = t.cable === 'ribbon' ? FACE_RIBBON_BEND * (posNum(t.t) ?? 0) : FACE_WIRE_ALLOW;
      row = { id: t.id, w: r2(w), h: r2(h), len, allow: r2(allow), v: t.v !== false, source: t.source || '' };
    }
  }
  const uW = posNum(ov?.plugW);
  const uH = posNum(ov?.plugH);
  const uLen = posNum(ov?.plugLen);
  if (uW || uH) {
    if (!row && !(uW && uH)) return null;
    return { id: 'user', w: uW ?? row.w, h: uH ?? row.h, len: uLen ?? row?.len ?? gen.len, allow: row?.allow ?? FACE_WIRE_ALLOW, v: false, source: 'kullanıcı' };
  }
  if (!row) return null;
  return uLen ? { ...row, len: uLen } : row;
}

/**
 * Üst fiş bölgesinin derinliği (V2.18, spec §8.7): parça üstünden fiş boyu + kablo payı. Zarf varsa ondan; yoksa (aile
 * bilinmiyor) kullanıcının fiş boyu ya da genel satırın boyu ve tel payı, varsayım (V).
 */
export function faceZoneDepth(env, plugs, ov) {
  if (env) return { len: env.len, allow: env.allow, v: !!env.v };
  const gen = { ...PLUG_GENERIC, ...(plugs?.generic || {}) };
  return { len: posNum(ov?.plugLen) ?? gen.len, allow: FACE_WIRE_ALLOW, v: true };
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
const AXIS_NAME = ['X', 'Y'];
const boxesHit = (p, q) => p.a0 < q.a1 && q.a0 < p.a1 && p.z0 < q.z1 && q.z0 < p.z1;

/**
 * Port kapakları (Spec §4.3). ctx: { ports, frames, groove: { width, depth }, land, cs, T, z0, cavTop, rOut, wall, fastener,
 * webMin, ta, pitchMax, avoid }.
 * - ports: kapaklı portlar { key, name, side, a0, a1, zLo, zTop, zLoNat? } (açıklık dikdörtgeni, dünya koordinatı; a duvar
 *   boyunca; zLoNat: tabanla kırpılmamış alt kenar, yoksa zLo).
 * - frames[side]: { axis, along, dir, outerPlane, inner, aMin, aMax } (aMin/aMax: kavitenin duvar boyunca sınırları).
 * - avoid[side]: aynı duvarda kapaksız açıklıklar { key, a0, a1, z0, z1 }; kapak bunlara 0,5 mm'den yaklaşmaz.
 * Sınırlar: duvar boyunca kavite sınırından rOut + 0,5 içeride (kapak ve gövdedeki burçları iç köşeye ve dik duvara
 * girmez), alt kenar z0 + 0,5, üst kenar cavTop − 0,5. Her port önce yan vidalarla, olmazsa üst/alt vidalarla yerleşir;
 * arası 2 mm'den az kalan kapaklar birleşip yeniden yerleşir. İki düzen de sınıra takılırsa fails.
 * Düzeltme ölçüleri (V2.11, spec §4.5; yalnız o ihlali olan düzenlerin en azı, yoksa o ihlali olan ilk düzenden):
 * needTop: üst boşluk artışı; needFloor: kartın yükselmesi (alt kenarın sınıra eksiği; açıklık tabanla kırpılmışsa kapak
 * tabanla birlikte iner, kırpma payı eklenir); needEdge { side, mm, other }: duvar boyunca en çok taşan uç (a0'da taşarsa duvar
 * boyu ekseninin '-' kenarı, a1'de '+' kenarı) ve taşma; öbür uç da taşıyorsa other { side, mm } (yoksa null; gereken büyüme
 * iki ucun toplamı); overlap: kapağın bindiği açıklıkların anahtarları. fixable: tek başına
 * giderilince bir düzenin sığdığı ihlaller (top, floor, edge), gereken büyümeye (mm) göre artan. Neden: fixable'ın ilki
 * (en az büyüme), yoksa üst/alt düzenin ilk ihlali.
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
    const list = ports.filter((p) => p.side === side).map((p) => ({ key: p.key, name: p.name, open: { a0: p.a0, a1: p.a1, z0: p.zLo, z1: p.zTop },
      clip: Number.isFinite(p.zLoNat) ? Math.max(0, p.zLo - p.zLoNat) : 0 }));
    const lim = { a0: fr.aMin + rOut + 0.5, a1: fr.aMax - rOut - 0.5, z0: z0 + 0.5, z1: cavTop - 0.5 };
    const av = (avoid[side] || []).map((q) => ({ key: q.key ?? null, a0: q.a0 - 0.5, a1: q.a1 + 0.5, z0: q.z0 - 0.5, z1: q.z1 + 0.5 }));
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
      // Gereken büyüme (mm) ihlal türüne göre; tabanla kırpılmış açıklıkta kapak tabanla birlikte iner (kırpma payı eklenir)
      const clip = Math.max(0, ...group.map((g) => g.clip || 0));
      // Duvar yüzünden geniş kapak iki uçtan taşar: büyük taşan uç side/mm, öbür uç da taşıyorsa other (iki kenar birlikte açılır;
      // biri açılınca öbürü hâlâ taşar). Gereken büyüme iki ucun toplamı
      const edgeOf = (t) => {
        const lo = lim.a0 - t.L.rect.a0;
        const hi = t.L.rect.a1 - lim.a1;
        const L = { side: `-${AXIS_NAME[fr.along]}`, mm: lo };
        const H = { side: `+${AXIS_NAME[fr.along]}`, mm: hi };
        const [a, b] = lo >= hi ? [L, H] : [H, L];
        return { ...a, other: b.mm > EPS ? b : null };
      };
      const NEED = { top: (t) => t.L.rect.z1 - lim.z1, floor: (t) => lim.z0 - t.L.rect.z0 + clip,
        edge: (t) => { const e = edgeOf(t); return e.mm + (e.other ? e.other.mm : 0); } };
      // Gereken ölçü: yalnız o ihlali olan düzenlerden en azı; yoksa o ihlali olan ilk düzenden (yan düzen önce)
      const only = (k) => tries.filter((t) => t.v.length === 1 && t.v[0] === k).sort((p, q) => NEED[k](p) - NEED[k](q));
      const pickT = (k) => only(k)[0] || tries.find((t) => t.v.includes(k)) || null;
      const tT = pickT('top');
      const tF = pickT('floor');
      const tE = pickT('edge');
      const hitsOf = (t) => av.filter((q) => boxesHit(t.L.rect, q)).map((q) => q.key).filter((k) => k !== null);
      const ovOnly = tries.filter((t) => t.v.length === 1 && t.v[0] === 'overlap');
      const overlap = [...new Set((ovOnly.length ? ovOnly : tries.filter((t) => t.v.includes('overlap')).slice(0, 1)).flatMap(hitsOf))];
      // Tek başına giderilince bir düzeni sığdıran ihlaller, en az büyümeden; neden onların ilki, yoksa üst/alt düzenin ilk ihlali
      const fixable = ['top', 'floor', 'edge'].filter((k) => only(k).length).sort((p, q) => NEED[p](only(p)[0]) - NEED[q](only(q)[0]));
      // Birleştirme denetimi başarısız yerleşimde yan düzenin dikdörtgeniyle yapılır
      return { ok: false, mode: tries[0].mode, L: tries[0].L, reason: fixable.length ? fixable[0] : tries[1].v[0], fixable,
        needTop: tT ? NEED.top(tT) : null, needFloor: tF ? NEED.floor(tF) : null, needEdge: tE ? edgeOf(tE) : null, overlap };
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
        fails.push({ ports: keys, face: side, reason: pl.reason, fixable: pl.fixable, needTop: pl.needTop, needFloor: pl.needFloor, needEdge: pl.needEdge,
          overlap: pl.overlap });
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

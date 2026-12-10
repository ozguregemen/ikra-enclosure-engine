/*
 * Anında tasarım: üretim yöntemi, malzeme ve gereksinimler (IP, sıcaklık, kutunun sabitlenmesi, panel elemanları,
 * kapak malzemesi, kilitli ölçüler, muafiyetler) seçildikten sonra kesikli tasarım kararlarını kendisi verir:
 * kart montaj deliği seçimi, kapak bağlantısı, köşe payı ekseni, geçme kancası, vida tipi/boyutu/boyu/malzemesi, pul,
 * gövde tarafı (burç, somun, aralayıcı), kapak geçmesi, kart kenarı tutucu, kulak duvarı, kulak sayısı ve montaj vidası,
 * freze çapı ve port biçimi. Kulak sayısı ve montaj vidası o anki sabitleme seçiminden başlar (null = koru); yalnızca
 * bir kural uyarısının düzeltmesiyle değişir.
 * Amaç hatasız ve uyarısız tasarımdır; bulunamazsa en az hatalı, sonra en az uyarılı olan seçilir.
 *
 * Arama: belirlenimci en-iyi-önce (best-first) arama. Her aday tasarım döngüsünden (loop.js) geçer; sayısal ölçüleri
 * döngü kendisi ayarlar, arama yalnızca kesikli kararları değiştirir. Hamleler açık hata/uyarı bulgularının
 * düzeltmelerinden (fix, fixes; INSTANT_KEYS) ve kapak bağlantısı seçeneklerinden (köşe vidası, geçme kancası) gelir.
 * "Yalnız kullanıcıya" (manual: true) işaretli düzeltme denenmez: FAS-COLLIDE'ın hazır aralayıcı önerisi bütün deliklere
 * uygulanır, parça ve alttan vida ekler; karar bedeli 1 olduğundan delik bırakmaya (3) her çakışmada tercih edilirdi (V2.14).
 * Sayısal öneriler (auto: false), setParam ve döngünün reddettiği (açık bulguda kalan) otomatik sayısal düzeltmeler
 * kilitli değer olarak uygulanır; böylece tek adımda yeni hata doğuran zorunlu bir ölçü (ör. IP-RIM et kalınlığı) diğer
 * ölçüler onunla yeniden ayarlanarak denenir (açgözlü döngünün yerel minimumu). Bir düğümün açık sayısını düşüren
 * hamleler ayrıca birlikte de denenir (birleşik hamle). Puan sözlük sıralıdır: hata, uyarı, karar bedeli, bilgi sayısı.
 * Karar bedeli varsayılandan sapmanın göreli maliyetidir (INSTANT_COST): kullanılmayan delik 3, köşe vidası 2,
 * geçme kancası 3, vidasız kapak 6, vida malzemesi 2, varsayılandan küçük freze 2, port kullanımı 3 (yalnız varsayılan
 * kullanımlı portta), diğer her seçim 1.
 * Çözüm (hatasız ve uyarısız) bulunduktan sonra bedeli ondan küçük olmayan düğümler açılmaz (dal-sınır).
 * Kart tutması için en az minHolesKept(n) montaj deliği korunur. Bütçe: en fazla `budget` döngü hesabı.
 * Saat ve rastgelelik yoktur: aynı girdi aynı sonucu verir. Katı model sonrası (GEO) bulgular aramaya girmez.
 */
import { runDesignLoop, AUTO_KEYS, LOOP_BOUNDS } from './loop.js';
import { RULES } from './catalog.js';
import { MOUNT_SIZES } from '../mount.js';
import { OPPOSITE_SIDE } from '../insertpath.js';
import { USAGES, isUserUsage } from '../ipport.js';

/** Aramanın uygulayabildiği düzeltme anahtarları. Ölçü ya da gereksinim isteyenler (portEdit, panelAdd, panelAuto,
 * panelBoard, mountType, material, lidMaterial) ve port sızdırmazlık yolu (portSeal) kullanıcıya kalır. portPlug: açıklık fiş zarfı
 * tablosuna göre; portEnclose: taşan parça kutunun içine alınır (IP'de kart dik insin diye). insertRoom: duvarı geçen
 * konnektörlü kart kaydırılarak takılsın diye karşı duvar uzatılır (kaydırma payı). portUsage (V2.11, spec §4.5): portun
 * kullanımı yalnız kullanıcı seçmediyse değişir (isUserUsage); sideRoom: port kapağı ya da rakor sığsın diye duvarın dikey
 * kenarı uzatılır (kenar payı). Rakor ölçüsü (portGland) kullanıcıya kalır. lidSel (V2.11, korpus): iletken gövdede dahili
 * anten için RF geçirgen kapak; yalnız kullanıcı kapak malzemesi seçmediyse (ctx.lidFixed değilse) ve aday kural dosyası
 * önceden yüklendiyse (ctx.lidChoices). */
export const INSTANT_KEYS = Object.freeze(['holeOff', 'lidMode', 'cornerAxis', 'snapRelease', 'snapCount', 'screwType', 'screwSize',
  'screwLength', 'screwMaterial', 'washer', 'insertType', 'nutType', 'standoffType', 'fitLid', 'edgeHold', 'mountAxis',
  'mountCount', 'mountSize', 'toolDiameter', 'portStyle', 'portEnable', 'portPlug', 'portEnclose', 'insertRoom', 'setParam',
  'portUsage', 'sideRoom', 'lidSel']);

/** Karar bedelleri (varsayılandan sapma): sağlamlık, parça sayısı ve işçilik farkının göreli ölçüsü. Vida boyutu ve malzemesi
 * tüm deliklere uygulandığından 2, kullanılmayan delik kartın bir tutma noktasını kaldırdığından 3. Port kullanımı 3: ürünün
 * nasıl kullanılacağını (servis yolu, kablo, açıklık) değiştirir; ölçü ve kenar payı kararlarından sonra gelir. Kapak
 * malzemesi 3: ikinci malzeme ve tedarik demek, kullanım kararıyla aynı ağırlıkta. */
export const INSTANT_COST = Object.freeze({ hole: 3, lid: { corner: 2, snap: 3, none: 6 }, screwSize: 2, screwMaterial: 2, smallerTool: 2, usage: 3,
  lidMaterial: 3, other: 1 });

/** Varsayılan bütçe (döngü hesabı; örnek kartlarda hesap başına ~1–3 ms) ve en derin karar zinciri */
export const INSTANT_BUDGET = 200;
/** Hata kalırsa ek bütçe (anytime arama, Zilberstein 1996): bütçe bitince en iyi kararlarda hâlâ hata varsa arama en çok bu
 * kadar hesap daha sürer; hata giderilince uyarılar için bir taban bütçesi daha aranıp durulur (örnek kartlarda en çok ~4 s
 * ek). Yalnız uyarı kaldıysa uzatılmaz. */
export const INSTANT_EXTEND = 800;
const MAX_DEPTH = 6;
const LID_IDS = ['screw', 'corner', 'snap', 'none'];
const PROACTIVE_LIDS = ['corner', 'snap']; // vidasız kapak önleyici olarak denenmez (yalnızca dille tutunur)
const LEVEL_RANK = { error: 0, warn: 1, info: 2, ok: 3 };

/** Kart tutması için korunacak en az montaj deliği: ≤ 3 delikte hepsi, 4'te 3, 5–6'da 4, 8'de 5 (yarısı + 1) */
export const minHolesKept = (n) => (n <= 3 ? Math.max(0, n) : Math.max(3, Math.ceil(n / 2) + 1));

const strCmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const prio = (rule) => RULES[rule]?.priority ?? 100;
const validToolDefault = (v) => Number.isFinite(v) && v >= 0.5 && v <= 12;

/** Varsayılan kararlar (aramanın kökü). Freze çapı kullanıcı yazdıysa sabittir. */
export function instantBase(ctx) {
  const norm = ctx.normalizeScrew || ((s) => s);
  return {
    lidMode: 'screw',
    cornerAxis: 'auto',
    snap: { release: 'releasable', count: 'auto' },
    holes: [...(ctx.mountHoles || [])].sort((a, b) => a - b),
    screw: norm({ type: 'iso7045', size: 'auto', length: 'auto', material: 'auto', washer: 'none', washerMaterial: 'match',
      ...(ctx.recess ? { recess: ctx.recess } : {}) }),
    insert: { type: 'auto', variant: 'auto', nut: 'iso4032', standoff: 'hex-ff', standoffMat: 'auto' },
    fitLid: 'normal',
    edgeHold: 'auto',
    mountAxis: null,
    mountCount: null, // null: o anki sabitleme seçimi korunur
    mountSize: null,
    tool: ctx.toolFixed ? ctx.toolDiameter : null,
    ports: {},
    encl: {}, // içeri alınan parçalar (partId → true); kullanıcının encloseOverrides seçiminin üstüne yazılır
    room: {}, // kaydırma payı (kenar → mm); kullanıcının insertRoom seçiminin üstüne yazılır
    sroom: {}, // kenar payı (kenar → mm); kullanıcının sideRoom seçiminin üstüne yazılır
    lid: null, // RF geçirgen kapak (kural kimliği, ör. cnc/pc); null: kapak kullanıcının seçimi (ya da gövdeyle aynı)
    locks: {},
  };
}

const cloneSpec = (s) => ({
  ...s, snap: { ...s.snap }, holes: [...s.holes], screw: { ...s.screw }, insert: { ...s.insert },
  ports: Object.fromEntries(Object.entries(s.ports).map(([k, v]) => [k, { ...v }])), encl: { ...(s.encl || {}) }, room: { ...(s.room || {}) },
  sroom: { ...(s.sroom || {}) }, locks: { ...s.locks },
});

const sortedEntries = (o, map) => Object.keys(o).sort().map((k) => [k, map(o[k])]);
const sortedObj = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
/** Kararların kararlı anahtarı (aynı karar kümesi bir kez hesaplanır) */
export const specKey = (s) => JSON.stringify([s.lidMode, s.cornerAxis, s.snap.release, s.snap.count, s.holes, sortedObj(s.screw), sortedObj(s.insert),
  s.fitLid, s.edgeHold, s.mountAxis, s.mountCount ?? null, s.mountSize ?? null, s.tool,
  sortedEntries(s.ports, (v) => [v.style ?? null, v.enabled ?? null, v.plug ?? null, v.usage ?? null]), sortedObj(s.encl || {}), sortedObj(s.room || {}),
  sortedObj(s.sroom || {}), s.lid ?? null, sortedEntries(s.locks, (v) => v)]);

/** Port ayarları: kullanıcının girdileri (basePorts: ek pay, fiş gövdesi, elle port, açık/kapalı) + aramanın biçim seçimleri */
export function instantPorts(ctx, s) {
  const m = new Map((ctx.basePorts || []).map(([k, v]) => [k, { ...v }]));
  for (const [k, v] of Object.entries(s.ports)) m.set(k, { ...(m.get(k) || {}), ...v });
  return m;
}

/** İçeri alma seçimi: kullanıcının encloseOverrides Map'i (partId → true/false) + aramanın içeri aldıkları. Karar kümesinde
 * anahtar metindir; sayı gibi yazılmışsa parça kimliği sayıya çevrilir (analysis.parts[i].id). */
export function instantEnclose(ctx, s) {
  const m = new Map(ctx.options?.encloseOverrides || []);
  for (const [k, v] of Object.entries(s.encl || {})) {
    const id = Number(k);
    m.set(Number.isInteger(id) && String(id) === k ? id : k, v);
  }
  return m;
}

/** Karar kümesinin computeDesign seçenekleri (gereksinimler ctx.options'tan, kararlar s'den) */
export function instantOptions(ctx, s) {
  const o = ctx.options || {};
  // Sabitleme: aramanın seçtiği (null olmayan) kulak duvarı, sayısı ve vida boyu seçimin üstüne yazılır; hiçbiri yoksa seçim aynen
  const mo = {};
  if (s.mountAxis != null) mo.axis = s.mountAxis;
  if (s.mountCount != null) mo.count = s.mountCount;
  if (s.mountSize != null) mo.size = s.mountSize;
  return {
    ...o,
    lidMode: s.lidMode,
    cornerAxis: s.cornerAxis,
    cornerSpec: null,
    snapSpec: { ...s.snap },
    selectedHoles: new Set(s.holes),
    portOverrides: instantPorts(ctx, s),
    encloseOverrides: instantEnclose(ctx, s),
    insertRoom: { ...(o.insertRoom || {}), ...(s.room || {}) },
    sideRoom: { ...(o.sideRoom || {}), ...(s.sroom || {}) },
    screwSpec: { ...s.screw },
    insertSpec: { ...s.insert },
    fits: { ...(o.fits || { screw: 'normal' }), lid: s.fitLid },
    edgeHold: s.edgeHold,
    mount: Object.keys(mo).length ? { ...(o.mount || {}), ...mo } : o.mount,
    toolDiameter: ctx.cnc ? s.tool : null,
    // Aramanın seçtiği RF geçirgen kapak: ön yüklenmiş kural dosyası, toleransı kural değeri
    ...(s.lid && ctx.lidChoices?.[s.lid] ? { lidRules: ctx.lidChoices[s.lid], lidTolerance: null } : {}),
  };
}

const slim = (fd) => ({
  id: fd.id, rule: fd.rule, level: fd.level, text: fd.text, part: fd.part, focus: fd.focus ? { ...fd.focus } : null,
  fix: fd.fix ? { ...fd.fix } : null, ...(Array.isArray(fd.fixes) ? { fixes: fd.fixes.map((x) => ({ ...x })) } : {}),
});
const byLevel = (a, b) => (LEVEL_RANK[a.level] ?? 3) - (LEVEL_RANK[b.level] ?? 3) || prio(a.rule) - prio(b.rule) || strCmp(String(a.id), String(b.id));

/** Tek aday: kilitlerle ve muafiyetlerle tasarım döngüsü; açık (muaf olmayan) hata/uyarı bulguları ve sayımlar */
function evaluate(ctx, s) {
  const userParams = { ...(ctx.userLocks || {}), ...s.locks };
  const input = { userParams, waivers: ctx.waivers || {}, maxIter: 8, ...(ctx.compute ? { compute: ctx.compute } : {}) };
  const L = runDesignLoop(ctx.analysis, ctx.rules, input, instantOptions(ctx, s));
  let errors = 0;
  let warns = 0;
  let infos = 0;
  const open = [];
  for (const fd of L.findings) {
    if (fd.waived) continue;
    if (fd.level === 'error') errors++;
    else if (fd.level === 'warn') warns++;
    else if (fd.level === 'info') infos++;
    if (fd.level === 'error' || fd.level === 'warn') open.push(slim(fd));
  }
  open.sort(byLevel);
  // Kilitli dış ölçü aşımı (V2.20, REQ-ENVELOPE): kilitli ölçülerde sınırı aşan mm toplamı; hatadan hemen sonra sayılır
  const env = L.design?.envelope;
  const over = env?.locked
    ? Math.round(['L', 'W', 'H'].reduce((s, k) => s + (Number.isFinite(env[k]?.limit) ? Math.max(0, env[k].value - env[k].limit) : 0), 0) * 100) / 100 : 0;
  return { errors, warns, infos, over, open, params: { ...L.params }, stop: L.stop };
}

/** Karar bedeli: varsayılan kararlardan (base) sapmanın toplam maliyeti */
export function instantCost(s, base, ctx = {}) {
  const C = INSTANT_COST;
  let c = C.hole * base.holes.filter((i) => !s.holes.includes(i)).length;
  if (s.lidMode !== base.lidMode) c += C.lid[s.lidMode] ?? C.other;
  if (s.cornerAxis !== base.cornerAxis) c += C.other;
  if (s.snap.release !== base.snap.release) c += C.other;
  if (s.snap.count !== base.snap.count) c += C.other;
  for (const k of ['type', 'length', 'washer']) if (s.screw[k] !== base.screw[k]) c += C.other;
  if (s.screw.size !== base.screw.size) c += C.screwSize;
  if (s.screw.material !== base.screw.material) c += C.screwMaterial;
  for (const k of ['type', 'nut', 'standoff']) if (s.insert[k] !== base.insert[k]) c += C.other;
  if (s.fitLid !== base.fitLid) c += C.other;
  if (s.edgeHold !== base.edgeHold) c += C.other;
  if (s.mountAxis !== base.mountAxis) c += C.other;
  if ((s.mountCount ?? null) !== (base.mountCount ?? null)) c += C.other;
  if ((s.mountSize ?? null) !== (base.mountSize ?? null)) c += C.other;
  if (s.tool !== base.tool) c += Number.isFinite(ctx.ruleTool) && Number.isFinite(s.tool) && s.tool < ctx.ruleTool - 1e-9 ? C.smallerTool : C.other;
  // Port başına: biçim, açma ya da fiş kararı 1; kullanım değişikliği INSTANT_COST.usage
  for (const v of Object.values(s.ports)) {
    if (Object.keys(v).some((k) => k !== 'usage')) c += C.other;
    if (v.usage !== undefined) c += C.usage;
  }
  c += C.other * Object.keys(s.encl || {}).length;
  c += C.other * Object.keys(s.room || {}).length;
  c += C.other * Object.keys(s.sroom || {}).length;
  if ((s.lid ?? null) !== (base.lid ?? null)) c += C.lidMaterial;
  c += C.other * Object.keys(s.locks).length;
  return c;
}

/** Sözlük sıralı karşılaştırma: hata, kilitli dış ölçü aşımı (mm, V2.20), uyarı, karar bedeli, bilgi, hesaplanma sırası (tam belirlenimci) */
export const instantCmp = (a, b) => a.errors - b.errors || (a.over || 0) - (b.over || 0) || a.warns - b.warns || a.cost - b.cost || a.infos - b.infos || a.order - b.order;
const solved = (n) => n.errors === 0 && n.warns === 0;

/** Hamlenin değiştirdiği karar alanı (birleşik hamlede aynı alan bir kez) */
function fieldOf(m) {
  switch (m.key) {
    case 'holeOff': return `hole:${m.value}`;
    case 'screwType': case 'screwSize': return 'screw.kind';
    case 'screwLength': return 'screw.length';
    case 'screwMaterial': return 'screw.material';
    case 'washer': return 'screw.washer';
    case 'insertType': case 'nutType': case 'standoffType': return 'insert';
    case 'portStyle': case 'portEnable': { const [a, b] = String(m.value).split('|'); return `port:${a}|${b}:${m.key}`; }
    case 'portPlug': return `port:${m.value}:portPlug`;
    case 'portEnclose': return `encl:${m.value}`;
    case 'insertRoom': return `room:${String(m.value).split('|')[0]}`;
    case 'sideRoom': return `sroom:${String(m.value).split('|')[0]}`;
    case 'portUsage': { const [a, b] = String(m.value).split('|'); return `port:${a}|${b}:portUsage`; }
    case 'setParam': return `lock:${String(m.value).split(':')[0]}`;
    default: return m.key;
  }
}

/**
 * Düzeltme kullanıcının kararına mı dokunuyor: kullanıcının seçtiği port kullanımı (port başına seçim, kapatılan ya da elle
 * eklenen port, senaryo usageAll) aramada değişmez (spec §4.5). Kalan bulgunun nedeni bu düzeltme için "denendi" değildir
 */
export function userKeeps(ctx, fx) {
  if (fx?.key !== 'portUsage') return false;
  const [a, b] = String(fx.value).split('|');
  const user = (ctx?.basePorts || []).find(([key]) => key === `${a}|${b}`)?.[1];
  return isUserUsage(user, ctx?.options?.usageAll);
}

/** Hamleyi uygula: yeni karar kümesi ya da (uygulanamıyor / değişiklik yok) null */
export function applyMove(ctx, s, m) {
  const n = cloneSpec(s);
  const norm = ctx.normalizeScrew || ((x) => x);
  const v = m.value;
  switch (m.key) {
    case 'holeOff': {
      const i = Number(v);
      const keep = ctx.minHoles ?? minHolesKept((ctx.mountHoles || []).length);
      if (!n.holes.includes(i) || n.holes.length - 1 < keep) return null;
      n.holes = n.holes.filter((x) => x !== i);
      break;
    }
    case 'lidMode': if (!LID_IDS.includes(v)) return null; n.lidMode = v; break;
    case 'cornerAxis': if (!['auto', 'x', 'y'].includes(v)) return null; n.cornerAxis = v; break;
    case 'snapRelease': n.snap.release = String(v); break;
    case 'snapCount': n.snap.count = v === 'auto' ? 'auto' : Number(v); break;
    case 'screwType': n.screw = norm({ ...n.screw, type: v, length: 'auto' }); break;
    case 'screwSize': n.screw = norm({ ...n.screw, size: v, length: 'auto' }); break;
    case 'screwLength': if (!Number.isFinite(Number(v))) return null; n.screw = norm({ ...n.screw, length: Number(v) }); break;
    case 'screwMaterial': n.screw = norm({ ...n.screw, material: v }); break;
    case 'washer': n.screw = norm({ ...n.screw, washer: v }); break;
    case 'insertType': n.insert = { ...n.insert, type: v, variant: 'auto' }; break;
    case 'nutType': n.insert = { ...n.insert, type: 'nut', nut: v }; break;
    case 'standoffType': n.insert = { ...n.insert, type: 'standoff', standoff: v }; break;
    case 'fitLid': n.fitLid = v; break;
    case 'edgeHold': if (!['auto', 'on', 'off'].includes(v)) return null; n.edgeHold = v; break;
    case 'mountAxis': n.mountAxis = v; break;
    case 'mountCount': { const k = Number(v); if (k !== 2 && k !== 4) return null; n.mountCount = k; break; }
    case 'mountSize': if (!MOUNT_SIZES.includes(v)) return null; n.mountSize = v; break;
    case 'toolDiameter': {
      // Freze çapı yalnızca CNC'de ve kullanıcı yazmadıysa; birlikte gereken radyüs (with) aramanın kendi kilidindeyse yükseltilir
      // (kilitli değilse döngü CNC-CORNER-TOOL ile kendisi yükseltir; kullanıcı kilidine dokunulmaz)
      const t = Math.round(Number(v) * 100) / 100;
      if (!ctx.cnc || ctx.toolFixed || !(ctx.validTool || validToolDefault)(t)) return null;
      n.tool = t;
      for (const [k, pv] of Object.entries(m.with || {})) {
        if (AUTO_KEYS.includes(k) && k in n.locks && Number.isFinite(Number(pv))) n.locks[k] = Math.max(n.locks[k], Number(pv));
      }
      break;
    }
    case 'portStyle': {
      const [a, b, st] = String(v).split('|');
      if (!st) return null;
      n.ports[`${a}|${b}`] = { ...(n.ports[`${a}|${b}`] || {}), style: st };
      break;
    }
    case 'portEnable': {
      const [a, b] = String(v).split('|');
      n.ports[`${a}|${b}`] = { ...(n.ports[`${a}|${b}`] || {}), enabled: true };
      break;
    }
    case 'portPlug': {
      // Açıklık fiş zarfı tablosuna göre (design.js plugEnvelope); anahtar "partId|kenar"
      const [a, b] = String(v).split('|');
      if (!b) return null;
      n.ports[`${a}|${b}`] = { ...(n.ports[`${a}|${b}`] || {}), plug: 'table' };
      break;
    }
    case 'portEnclose': {
      // Taşan parça kutunun içine alınır (kavite büyür); değer parça kimliği
      if (v === undefined || v === null || v === '') return null;
      n.encl[String(v)] = true;
      break;
    }
    case 'insertRoom': {
      // Kaydırma payı: değer "kenar|mm"; kavite o kenarda uzar (design.js options.insertRoom), mm 0,1'e yuvarlanır
      const [side, mmS] = String(v).split('|');
      const mm = Math.round(Number(mmS) * 10) / 10;
      if (!(side in OPPOSITE_SIDE) || !(mm > 0)) return null;
      n.room[side] = mm;
      break;
    }
    case 'sideRoom': {
      // Kenar payı: değer "kenar|mm" (toplam uzama); kavite o kenarda uzar (design.js options.sideRoom), mm 0,1'e yuvarlanır.
      // with { kenar: mm }: birlikte açılan öbür kenarlar (iki uçtan taşan port kapağı); geçersiz kenar ve 0 atlanır
      const [side, mmS] = String(v).split('|');
      const mm = Math.round(Number(mmS) * 10) / 10;
      if (!(side in OPPOSITE_SIDE) || !(mm > 0)) return null;
      n.sroom[side] = mm;
      for (const [s2, v2] of Object.entries(m.with || {})) {
        const mm2 = Math.round(Number(v2) * 10) / 10;
        if (s2 in OPPOSITE_SIDE && mm2 > 0) n.sroom[s2] = mm2;
      }
      break;
    }
    case 'portUsage': {
      // Port kullanımı: değer "partId|kenar|kullanım". Kullanıcının seçtiği kullanım (basePorts: usage, eski seal, enabled
      // false, elle eklenen port) ve senaryo (usageAll) korunur; arama yalnız varsayılan kullanımı değiştirir (spec §4.5)
      const [a, b, u] = String(v).split('|');
      if (!b || !USAGES.includes(u) || userKeeps(ctx, m)) return null;
      const k = `${a}|${b}`;
      n.ports[k] = { ...(n.ports[k] || {}), usage: u };
      break;
    }
    case 'setParam': {
      const [k, pv] = String(v).split(':');
      const num = Number(pv);
      if (!AUTO_KEYS.includes(k) || !Number.isFinite(num) || k in (ctx.userLocks || {})) return null;
      n.locks[k] = Math.round(num * 100) / 100;
      break;
    }
    case 'lidSel': {
      // RF geçirgen kapak: kullanıcı kapak malzemesi seçtiyse dokunulmaz; aday kural dosyası önceden yüklenmiş olmalı
      if (ctx.lidFixed || !ctx.lidChoices?.[String(v)]) return null;
      n.lid = String(v);
      break;
    }
    default: return null;
  }
  return specKey(n) === specKey(s) ? null : n;
}

const srcOf = (fd) => ({ id: fd.id, rule: fd.rule, level: fd.level, text: fd.text });

/** Düğümün hamleleri: açık bulguların düzeltmeleri (önem, öncelik, kimlik sırasıyla) + kapak bağlantısı seçenekleri.
 * "Yalnız kullanıcıya" (manual) işaretli düzeltme hamle sayılmaz (V2.14: FAS-COLLIDE hazır aralayıcı önerisi). */
export function movesOf(ctx, node, base) {
  const out = [];
  const seen = new Set();
  const push = (m) => {
    const k = `${m.key}=${JSON.stringify(m.value)}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push(m);
  };
  for (const fd of node.open) {
    const list = Array.isArray(fd.fixes) && fd.fixes.length ? fd.fixes : fd.fix ? [fd.fix] : [];
    for (const fx of list) {
      if (!fx || fx.manual || fx.value === undefined || fx.value === null) continue;
      if (INSTANT_KEYS.includes(fx.key)) {
        push({ key: fx.key, value: fx.value, label: fx.label || '', with: fx.with ? { ...fx.with } : null, src: srcOf(fd) });
      } else if (AUTO_KEYS.includes(fx.key) && fx.auto === false && Number.isFinite(Number(fx.value))) {
        // Döngünün uygulamadığı sayısal öneri (ör. CNC-CORNER-DEPTH radyüsü): kilitli değer olarak
        push({ key: 'setParam', value: `${fx.key}:${fx.value}`, label: fx.label || '', with: null, src: srcOf(fd) });
      } else if (AUTO_KEYS.includes(fx.key) && Number.isFinite(Number(fx.value)) && Number(fx.value) > Number(node.params?.[fx.key]) + 1e-9 &&
        Number(fx.value) <= LOOP_BOUNDS[fx.key] + 1e-9) {
        // Açık bulguda kalan otomatik düzeltme: döngü reddetti (tek adımda yeni hatalar doğurdu; ör. et 2 → 4 büyük fiş
        // açıklığını açıp köprü hatası getirir). Kilitli değerle döngü diğer ölçüleri yeniden ayarlar; açgözlü döngünün
        // yerel minimumundan çıkış. Sınır üstü hedef denenmez (döngü de uygulamaz).
        push({ key: 'setParam', value: `${fx.key}:${fx.value}`, label: fx.label || '', with: null, src: srcOf(fd) });
      }
    }
  }
  if (node.spec.lidMode === base.lidMode && node.depth < 4) {
    for (const id of PROACTIVE_LIDS) if (id !== node.spec.lidMode) push({ key: 'lidMode', value: id, label: '', with: null, src: null });
  }
  return out;
}

const ruleRef = (fd) => ({ rule: fd.rule, title: RULES[fd.rule]?.title || fd.rule || '', level: fd.level, text: fd.text });

/** Hamle son kararlarda hâlâ geçerli mi (sonraki bir hamle aynı alanı değiştirdiyse ya da vida tipi boyutu geçersiz kıldıysa değil) */
function effective(m, s) {
  const v = m.value;
  switch (m.key) {
    case 'holeOff': return !s.holes.includes(Number(v));
    case 'lidMode': return s.lidMode === v;
    case 'cornerAxis': return s.cornerAxis === v;
    case 'snapRelease': return s.snap.release === String(v);
    case 'snapCount': return String(s.snap.count) === String(v);
    case 'screwType': return s.screw.type === v;
    case 'screwSize': return s.screw.size === v;
    case 'screwLength': return Number(s.screw.length) === Number(v);
    case 'screwMaterial': return s.screw.material === v;
    case 'washer': return s.screw.washer === v;
    case 'insertType': return s.insert.type === v;
    case 'nutType': return s.insert.type === 'nut' && s.insert.nut === v;
    case 'standoffType': return s.insert.type === 'standoff' && s.insert.standoff === v;
    case 'fitLid': return s.fitLid === v;
    case 'edgeHold': return s.edgeHold === v;
    case 'mountAxis': return s.mountAxis === v;
    case 'mountCount': return s.mountCount === Number(v);
    case 'mountSize': return s.mountSize === v;
    case 'toolDiameter': return Number.isFinite(s.tool) && Math.abs(s.tool - Number(v)) < 1e-6;
    case 'portStyle': { const [a, b, st] = String(v).split('|'); return s.ports[`${a}|${b}`]?.style === st; }
    case 'portEnable': { const [a, b] = String(v).split('|'); return s.ports[`${a}|${b}`]?.enabled === true; }
    case 'portPlug': return s.ports[String(v)]?.plug === 'table';
    case 'portEnclose': return s.encl?.[String(v)] === true;
    case 'insertRoom': { const [side, mmS] = String(v).split('|'); return s.room?.[side] === Math.round(Number(mmS) * 10) / 10; }
    case 'sideRoom': {
      const [side, mmS] = String(v).split('|');
      return [[side, mmS], ...Object.entries(m.with || {})].every(([sd, x]) => !(sd in OPPOSITE_SIDE) || !(Math.round(Number(x) * 10) / 10 > 0) ||
        s.sroom?.[sd] === Math.round(Number(x) * 10) / 10);
    }
    case 'portUsage': { const [a, b, u] = String(v).split('|'); return s.ports[`${a}|${b}`]?.usage === u; }
    case 'setParam': return String(v).split(':')[0] in s.locks;
    case 'lidSel': return s.lid === String(v);
    default: return true;
  }
}

/** Adımda giderilen ve yeni çıkan hata/uyarılar; aynı kural ve parçada hem giden hem gelen (yalnızca ölçüsü/metni değişen) eşleşir ve düşülür */
function stepDiff(parent, child) {
  const after = new Set(child.open.map((fd) => fd.id));
  const before = new Set(parent.open.map((fd) => fd.id));
  const gone = parent.open.filter((fd) => !after.has(fd.id));
  const came = child.open.filter((fd) => !before.has(fd.id));
  const sameIssue = (a, b) => a.rule === b.rule && (a.focus?.partId ?? null) === (b.focus?.partId ?? null) && a.part === b.part;
  const used = new Set();
  const resolved = gone.filter((g) => {
    const j = came.findIndex((c, k) => !used.has(k) && sameIssue(g, c));
    if (j < 0) return true;
    used.add(j);
    return false;
  });
  return { resolved: resolved.map(ruleRef), introduced: came.filter((_, k) => !used.has(k)).map(ruleRef) };
}

/**
 * Anında tasarım araması.
 * ctx = { analysis, rules, options (computeDesign seçenekleri: bağlantı kütüphaneleri, sızdırmazlık, panel, tolerans, kapak
 *         kuralları, montaj, kutu içi ayarları), userLocks { anahtar: değer }, waivers, mountHoles [delik indeksi],
 *         basePorts [[anahtar, {…}]] (kullanıcı port girdileri, biçimsiz), cnc, toolFixed, toolDiameter, ruleTool,
 *         normalizeScrew?, validTool?, recess?, minHoles?, lidChoices? { kural kimliği: kural dosyası } (RF geçirgen kapak
 *         adayı), lidFixed? (kullanıcı kapak malzemesi seçti), compute? (test) }
 * seçenekler = { budget, extend? (hata kalırsa ek bütçe; 0 kapatır), tick?: async (hesap, bütçe) => void } — tick her
 *   hesaptan sonra beklenir (arayüz kendini çizer)
 * Dönüş = { spec, base, changed, solved, before {errors, warns}, after {errors, warns, cost}, decisions: [{ moves, resolved,
 *   introduced }], remaining: [açık bulgu], params, evaluations, budget, extended (ek bütçe kullanıldı), exhausted }
 */
export async function runInstant(ctx, { budget = INSTANT_BUDGET, extend = INSTANT_EXTEND, tick = null } = {}) {
  const base = ctx.base ? cloneSpec(ctx.base) : instantBase(ctx);
  let order = 0;
  let evals = 0;
  const seen = new Set([specKey(base)]);
  const mk = (spec, parent, moves) => {
    const ev = evaluate(ctx, spec);
    evals++;
    return { spec, parent, moves, ...ev, cost: instantCost(spec, base, ctx), order: order++, depth: parent ? parent.depth + 1 : 0 };
  };
  const root = mk(base, null, []);
  let best = root;
  // Bütçe bitince en iyi kararlarda hâlâ hata varsa arama ek bütçeyle sürer. Hata giderilince uyarılar için bir taban bütçesi
  // daha aranır (giderildiği anda durulursa ilk hatasız aday uyarılarıyla kalır); toplam bütçe + ek bütçeyi aşmaz.
  let extended = false;
  let clearedAt = null; // ek bütçede hatanın ilk giderildiği hesap
  const limit = () => (!extended ? budget : clearedAt === null ? budget + extend : Math.min(budget + extend, clearedAt + budget));
  const more = () => {
    if (evals < budget) return true;
    if (!(extend > 0)) return false;
    if (best.errors > 0) extended = true;
    return extended && evals < limit();
  };
  if (tick) await tick(evals, limit());
  const open = [root];
  const consider = (child) => {
    open.push(child);
    if (instantCmp(child, best) < 0) {
      if (extended && clearedAt === null && best.errors > 0 && child.errors === 0) clearedAt = evals;
      best = child;
    }
  };
  while (more() && open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (instantCmp(open[i], open[bi]) < 0) bi = i;
    const node = open.splice(bi, 1)[0];
    if (solved(node) || node.depth >= MAX_DEPTH) continue;
    if (solved(best) && node.cost >= best.cost) continue; // dal-sınır: çocukların bedeli düşmez
    const kids = [];
    for (const m of movesOf(ctx, node, base)) {
      if (!more()) break;
      const s = applyMove(ctx, node.spec, m);
      if (!s) continue;
      const k = specKey(s);
      if (seen.has(k)) continue;
      seen.add(k);
      const child = mk(s, node, [m]);
      kids.push(child);
      consider(child);
      if (tick) await tick(evals, limit());
    }
    // Birleşik hamle: düğümün hata ya da uyarı sayısını tek başına düşüren hamleler birlikte (en iyiden başlayarak, alan başına bir)
    const good = kids.filter((c) => c.errors < node.errors || (c.errors === node.errors && c.warns < node.warns)).sort(instantCmp);
    if (good.length >= 2 && more()) {
      let s = node.spec;
      const used = [];
      const fields = new Set();
      for (const c of good) {
        const m = c.moves[0];
        const fkey = fieldOf(m);
        if (fields.has(fkey)) continue;
        const s2 = applyMove(ctx, s, m);
        if (!s2) continue;
        s = s2;
        used.push(m);
        fields.add(fkey);
      }
      const k = specKey(s);
      if (used.length >= 2 && !seen.has(k)) {
        seen.add(k);
        consider(mk(s, node, used));
        if (tick) await tick(evals, limit());
      }
    }
  }

  // Karar zinciri: kökten en iyi düğüme; her adımda giderilen ve yeni çıkan hata/uyarılar. Sonraki adımın geçersiz kıldığı
  // hamleler (ör. vida tipi değişince eski boyut) özetten düşülür; hamlesi kalmayan adım da düşer.
  const path = [];
  for (let n = best; n && n.parent; n = n.parent) path.unshift(n);
  const decisions = path.map((n) => ({
    moves: n.moves.filter((m) => effective(m, best.spec)).map((m) => ({ key: m.key, value: m.value, label: m.label, with: m.with, src: m.src })),
    ...stepDiff(n.parent, n),
  })).filter((d) => d.moves.length);
  return {
    spec: cloneSpec(best.spec),
    base,
    changed: specKey(best.spec) !== specKey(base),
    solved: solved(best),
    before: { errors: root.errors, warns: root.warns },
    after: { errors: best.errors, warns: best.warns, cost: best.cost },
    decisions,
    remaining: best.open,
    params: { ...best.params },
    evaluations: evals,
    budget,
    extended,
    exhausted: evals >= limit(),
  };
}

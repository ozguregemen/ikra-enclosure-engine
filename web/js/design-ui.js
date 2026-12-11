/*
 * Tasarım arayüzü: gereksinimler ve tasarım girdileri → tasarım döngüsü (dfm/loop.js: üret → incele → düzelt →
 * yeniden incele) → inceleme paneli → katı model (cad-worker.js) → son inceleme (dfm/review.js reviewBuild) →
 * final tasarım ve çıktılar.
 *
 * Durum makinesi (phase): idle → designing → reviewing → building → built | build-error | invalid
 *   idle         kart ya da kural yok
 *   designing    computeDesign + döngü çalışıyor (eşzamanlı, kısa)
 *   reviewing    döngü bitti, bulgular birleştiriliyor
 *   building     katı model sırada (yarım saniyelik bekleme) ya da işçide
 *   built        son katı model güncel tasarımın geometrisiyle aynı
 *   build-error  bu geometri için katı model üretilemedi
 *   invalid      tasarım geçersiz ya da açık (muaf tutulmamış) hata var: katı model oluşturulmaz
 * "Güncel" karşılaştırması geometrinin parmak iziyle yapılır (muafiyet, süzgeç gibi geometri dışı değişiklikler
 * yeniden oluşturma tetiklemez).
 */
import { defaultParams, paramHint, pickScrew, screwTable, libraryTypes, resolveRecess, LID_MODES, PARAM_FIELDS, rfZoneParts, isRfLossy, isRfConductive, PORT_ADJ_LIMITS, RF_LID_ORDER, rfOutputFamily } from './design.js';
import { SNAP_RELEASE, SNAP_COUNTS } from './snap.js';
import { buildSheets, exportPdf } from './drawing.js';
import { createToolbox, headIcon, insertIcon, panelIcon } from './toolbox.js';
import { FACE_LABEL, holeText, normRfBoard, rfBoardChoices, rfUnlinkedWhy, RF_FAMILIES, RF_FAMILY_LABEL } from './panel.js';
import { loadPreferred, savePreferred, parsePreferredCsv, matchPreferred, bomCsv, preferredTemplateCsv } from './bom.js';
import { assemblyItems, coverParts } from './assembly.js';
import { FIT_CLASSES, toleranceOf } from './fits.js';
import { MOUNT_SIZES } from './mount.js';
import { runDesignLoop, baseParams, AUTO_KEYS } from './dfm/loop.js';
import { runInstant, instantPorts, instantEnclose, minHolesKept, userKeeps, INSTANT_BUDGET, INSTANT_KEYS } from './dfm/instant.js';
import { reviewBuild, summarize, toFinding, mergeBuildFindings, staleWaivers, applyWaiver } from './dfm/review.js';
import { ruleInfo } from './dfm/catalog.js';
import { treatmentFor } from './treat.js';
import { appearanceFor } from './appearance.js';
import { ctrlCat, worstOf, DEFAULT_MATERIAL, stepStatus, PROCESS_CARDS, envCards, materialChoices, materialSummary, defaultMaterialId, summaryChips, instantButton, connectionGroups } from './steps.js';
import { fixList, canShowFinding, buildChecklist, ipStatus } from './checklist.js';
import { zipStore, safeStem } from './zip.js';
import { sealRingOf } from './oring.js';
import { panelTypeFor, USAGES, USAGE_LABEL, usageChoices, plugEnvelope, FACE_USAGES } from './ipport.js';
import { MATE_DIRS, dirLabel, mateLabel, partSide } from './mating.js';

const $ = (sel) => document.querySelector(sel);
const nf2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nfx = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
// Görüntülenen sayılarda eksi işareti tipografik eksidir (U+2212); "-0" hiçbir zaman yazılmaz.
// Giriş alanlarının değerleri (inputText) ASCII eksiyle kalır: kullanıcı yazdığını aynen düzenler.
const uminus = (s) => s.replace(/^[-−]/, '−');
const f2 = (v) => uminus(nf2.format(Math.round(v * 100) / 100 || 0));
const fx = (v) => uminus(nfx.format(Math.round(v * 100) / 100 || 0));
const REBUILD_MS = 500; // düzenlemeden sonra katı model yeniden oluşturma gecikmesi
const COMMIT_MS = 700; // yazarken değerin uygulanması için bekleme
const HISTORY_MAX = 50;
// Port yüzleri (V2.18): yan duvarlar, kapak (+Z) ve taban (−Z); kapak/taban açıklığının IP'siz erişimi ve IP'deki karşılığı
const WALL_SIDES = ['-X', '+X', '-Y', '+Y'];
const FACE_SIDES = ['+Z', '-Z'];
const FACE_ACCESS = ['closed', 'plugged', 'open'];
const FACE_ACCESS_USAGE = { closed: 'none', plugged: 'service', open: 'open' };
const FACE_ROLE_TXT = { connector: 'konnektör', button: 'düğme', card: 'kart yuvası', internal: 'iç bağlantı' };
const PORT_ADD_MAX = 400; // "Açıklık ekle" listesindeki en çok parça (kalabalık kartta seçim listesi hafif kalsın)

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const inputText = (v) => (Number.isFinite(v) ? String(Math.round(v * 100) / 100).replace('.', ',') : '');
const parseInput = (s) => {
  const t = String(s ?? '').trim().replace(',', '.');
  return t === '' || !/^[-+]?\d*\.?\d+$/.test(t) ? NaN : Number(t);
};
const dims = (a, b, c) => `${f2(a)} × ${f2(b)} × ${f2(c)} mm`;
/** Kurulum kilitleri (V2.20) proje dosyasından: dış ölçü sınırları (0 < mm ≤ 5000; hiçbiri yoksa null) */
const normEnvelope = (e) => {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
  const out = {};
  for (const k of ['L', 'W', 'H']) {
    const v = Number(e[k]);
    out[k] = e[k] !== null && e[k] !== '' && Number.isFinite(v) && v > 0 && v <= 5000 ? Math.round(v * 100) / 100 : null;
  }
  return out.L === null && out.W === null && out.H === null ? null : out;
};
/** Montaj deliği kilidi: kart eksenlerinde 1–64 delik merkezi (mm) ve isteğe bağlı vida (M…); geçersizse null */
const normMountHoles = (m) => {
  if (!m || typeof m !== 'object' || !Array.isArray(m.holes)) return null;
  const holes = m.holes.map((h) => ({ x: Number(h?.x), y: Number(h?.y) }))
    .filter((h) => Number.isFinite(h.x) && Number.isFinite(h.y) && Math.abs(h.x) < 1e4 && Math.abs(h.y) < 1e4)
    .map((h) => ({ x: Math.round(h.x * 100) / 100, y: Math.round(h.y * 100) / 100 }));
  if (!holes.length || holes.length > 64 || holes.length !== m.holes.length) return null;
  return { holes, size: /^M\d+(\.\d+)?$/.test(String(m.size || '')) ? m.size : null };
};
/** Proje dosyasındaki kenar payı (sideRoom): yalnız geçerli kenar ve pozitif mm, 0,1 mm'ye yuvarlanır */
const roomOf = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {})
  .filter(([k, v]) => ['-X', '+X', '-Y', '+Y'].includes(k) && Number(v) > 0).map(([k, v]) => [k, Math.round(Number(v) * 10) / 10]));

/**
 * Kabı yeniden çiz; odak kabın içindeyse eşdeğer öğeye (kimlik ya da data-* öznitelikleri) geri döner.
 * Böylece arka planda biten bir katı model ya da inceleme güncellemesi klavye kullanıcısının yerini kaybettirmez.
 */
function rerender(el, html) {
  const a = document.activeElement;
  let sel = null;
  if (a && a !== el && el.contains(a)) {
    if (a.id) sel = `#${CSS.escape(a.id)}`;
    else {
      const holder = a.tagName === 'SUMMARY' ? a.parentElement : a;
      const attrs = [...holder.attributes].filter((x) => x.name.startsWith('data-')).map((x) => `[${x.name}="${CSS.escape(x.value)}"]`).join('');
      if (attrs) sel = `${holder.tagName.toLowerCase()}${attrs}${a.tagName === 'SUMMARY' ? ' > summary' : ''}`;
    }
  }
  el.innerHTML = html;
  if (sel) el.querySelector(sel)?.focus({ preventScroll: true });
}

function download(buffer, fileName, type) {
  const url = URL.createObjectURL(new Blob([buffer], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const TOL_KEY = 'ikra.toleranceOverrides.v1';
function loadTolOverrides() {
  try { return JSON.parse(localStorage.getItem(TOL_KEY) || '{}') || {}; } catch { return {}; }
}
function saveTolOverrides(v) {
  try { localStorage.setItem(TOL_KEY, JSON.stringify(v)); } catch { /* tarayıcı depolaması kapalı: oturumla sınırlı */ }
}

/* ---------- Sözlük ---------- */

const CAT_ORDER = ['genel', 'surec', 'ip', 'montaj', 'rf', 'baglanti', 'kapak', 'port', 'panel', 'geometri'];
const CAT_LABEL = {
  genel: 'Genel', surec: 'Süreç ve malzeme', port: 'Port açıklıkları', kapak: 'Kapak', baglanti: 'Bağlantı elemanları',
  montaj: 'Kutunun sabitlenmesi', panel: 'Panel elemanları', ip: 'Sızdırmazlık (IP)', rf: 'RF ve anten', geometri: 'Katı model',
};
const LEVEL_LABEL = { error: 'Hata', warn: 'Uyarı', info: 'Bilgi', ok: 'Geçti', waived: 'Muaf' };
const LEVEL_PLURAL = { error: 'Hatalar', warn: 'Uyarılar', info: 'Bilgiler' };
const LEVEL_RANK = { error: 0, warn: 1, info: 2, ok: 3 };
// Karar adları teknik resimdeki DFM paftasıyla aynı (ÜRETİME HAZIR / UYARILARLA HAZIR / ÜRETİME UYGUN DEĞİL)
const STATUS_LABEL = { ready: 'Hazır', advisories: 'Uyarılarla hazır', blocked: 'Üretime uygun değil' };
const STATUS_ICON = { ready: 'ok', advisories: 'warn', blocked: 'error' };
const STOP_SHORT = {
  converged: 'yakınsadı', 'needs-user': 'kullanıcı kararı gerekiyor', 'max-iter': 'tur sınırına ulaşıldı',
  oscillation: 'salınım', stalled: 'ilerleme yok', envelope: 'kilitli dış ölçü',
};
const STOP_TEXT = {
  converged: 'Açık hata ve uyarıların hiçbirinde uygulanmamış düzeltme kalmadı; tasarım kuralların izin verdiği en iyi noktada.',
  'needs-user': 'Kalan bulguların düzeltmesi otomatik uygulanamaz: bir seçim değişikliği, kilitli bir değer ya da yalnızca öneri. Karar kullanıcıdadır.',
  'max-iter': 'Döngü en fazla 8 kabul edilen düzeltme turu (toplam 24 deneme) çalışır; kalan düzeltmeler gözden geçirilmelidir.',
  oscillation: 'Düzeltmeler birbirini geri aldığı için döngü durduruldu; ilgili parametrelerden biri kilitlenmelidir.',
  stalled: 'Denenen düzeltmeler bulguları azaltmadı ve geri alındı; kalan bulgular için kullanıcı kararı gerekir.',
  envelope: 'Kalan düzeltmeler kilitli dış ölçüyü (kurulum yeri) aşacağı için uygulanmadı; kilidi gevşetmek ya da tasarımı başka yoldan değiştirmek kullanıcı kararıdır.',
};
const REJECT_WHY = { 'no-gain': 'bulguları azaltmadı', oscillation: 'salınıma yol açtı', 'no-effect': 'tasarımda etkisi olmadı', envelope: 'kilitli dış ölçüyü aşardı' };
/** Kilitli dış ölçü reddi (V2.20, loop.js envelopeBreach): hangi ölçü, ne kadar, hangi katkı büyüdü */
const envRejectText = (e) => (e ? `${e.label || e.dim} ${fx(e.value)} mm olurdu, kilitli sınır ${fx(e.limit)} mm (${fx(e.over)} mm fazla)` +
  `${(e.cause || []).length ? `; büyüyen: ${e.cause.map((q) => `${q.what} +${fx(q.mm)} mm`).join(', ')}` : ''}` : '');
// Bulgunun ve kenar işlemi satırının parçası (port kapağı bulguları part 'cover'; drawing.js PART_TR ile aynı adlar)
export const PART_LABEL = { base: 'Gövde', lid: 'Kapak', clip: 'DIN klipsi', cover: 'Port kapağı', coverSeal: 'Port kapağı', coverFix: 'Port kapağı', all: 'Tüm muhafaza' };
// Freze takım çapı (CNC): tasarım seçeneği toolDiameter (mm; null = kural dosyasındaki process_params.tool_diameter)
const TOOL_KEY = 'toolDiameter';
const TOOL_LABEL = 'Freze takım çapı';
const TOOL_LIMITS = [0.5, 12];
const PARAM_LABEL = { ...Object.fromEntries(PARAM_FIELDS.map((f) => [f.key, f.label])), [TOOL_KEY]: TOOL_LABEL };
const PARAM_LIMITS = { wall: [0.2, 20], pcbClearance: [0, 20], topClearance: [0, 100], standoffHeight: [0, 100], cornerRadius: [0, 50] };
/** Katı modelden önce değerlendirilemeyen (yalnızca son incelemede üretilen) kurallar: muafiyetleri ön incelemede "eşleşmeyen" sayılmaz */
const POST_ONLY_RULES = new Set(['GEO-TREAT', 'GEO-BUILD']);
// Bulgunun düzeltildiği kartın kategorisi (CONTROL_CAT, ctrlCat), worstOf, DEFAULT_MATERIAL ve adım durumları (stepStatus) steps.js'te.
const CONF_LABEL = { high: 'yüksek', medium: 'orta', low: 'düşük' };
const KIND_LABEL = {
  chamfer: 'pah', fillet: 'radyüs', draft: 'çıkma açısı', countersink: 'havşa', dogbone: 'köşe boşaltma',
  leadin: 'giriş pahı', boolean: 'Boole işlemi', build: 'parça', info: 'bilgi',
};
// Sıcaklık gereksinimi kuralı (dfm/catalog.js REQ-TEMP: başlık, gerekçe ve kaynaklar katalogdan; requirementFindings)
const REQ_TEMP_RULE = 'REQ-TEMP';

/** Katı model hacimleri (mm³) metni cm³ olarak: gövde, kapak, varsa DIN klipsi ve port kapakları (toplam) */
export function volumesText(v) {
  if (!v) return '';
  const cv = (v.covers || []).reduce((s, x) => s + x, 0);
  return `gövde ${nf1.format(v.base / 1000)} cm³ · kapak ${nf1.format(v.lid / 1000)} cm³${v.clip ? ` · klips ${nf1.format(v.clip / 1000)} cm³` : ''}` +
    (v.covers?.length ? ` · ${v.covers.length > 1 ? 'port kapakları' : 'port kapağı'} ${nf1.format(cv / 1000)} cm³` : '');
}
/** Tahmini kütle (g): gövde ve DIN klipsi gövde malzemesiyle, kapak ve port kapakları kapak malzemesiyle (yoğunluk g/cm³) */
export function massGrams(v, density, lidDensity = density) {
  const cv = (v.covers || []).reduce((s, x) => s + x, 0);
  return ((v.base + (v.clip || 0)) / 1000) * density + ((v.lid + cv) / 1000) * lidDensity;
}
/** FDM STL ZIP'inin dosyaları: gövde, kapak, varsa DIN klipsi ve port kapakları (<ad>_port_kapagi_N.stl) */
export function stlZipEntries(f, stem) {
  return [
    { name: `${stem}_govde.stl`, data: f.stlBase },
    { name: `${stem}_kapak.stl`, data: f.stlLid },
    ...(f.stlClip ? [{ name: `${stem}_din_klipsi.stl`, data: f.stlClip }] : []),
    ...(f.stlCovers || []).map((data, i) => ({ name: `${stem}_port_kapagi_${i + 1}.stl`, data })),
  ];
}
/** Katı model dosyalarında port kapağı gövdelerinin adları (normal ve montaj STEP'i): "Port kapağı N — <portlar>" */
const coverNames = (d) => (d?.geometry?.covers || []).map((cv, i) => `Port kapağı ${i + 1} — ${cv.names}`);

/* Düzey simgeleri: biçim + metin, renk tek başına anlam taşımaz */
const ICON_PATHS = {
  error: '<path class="bg" d="M6.9 1h6.2L19 6.9v6.2L13.1 19H6.9L1 13.1V6.9z"/><path class="fg" d="M7 7l6 6M13 7l-6 6"/>',
  warn: '<path class="bg" d="M10 1.2 19.2 18.3H.8z"/><path class="fg" d="M10 7.2v4.8M10 15.1h.01"/>',
  info: '<circle class="bg" cx="10" cy="10" r="9"/><path class="fg" d="M10 9v5M10 6.1h.01"/>',
  ok: '<circle class="bg" cx="10" cy="10" r="9"/><path class="fg" d="m5.8 10.2 2.9 2.9 5.5-5.6"/>',
  waived: '<circle class="bg" cx="10" cy="10" r="9"/><path class="fg" d="M6 10h8"/>',
  run: '<circle class="bg" cx="10" cy="10" r="9"/><path class="fg" d="M10 5.5V10l3 2"/>',
  pending: '<circle class="bg" cx="10" cy="10" r="8.4"/><path class="fg" d="M7 10h6"/>',
};
const lvlIcon = (lvl) => `<svg class="lvl-ico ${lvl}" viewBox="0 0 20 20" aria-hidden="true">${ICON_PATHS[lvl] || ICON_PATHS.info}</svg>`;
const LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const UNLOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/></svg>';
// Düğme etiketinin son sözcüğü (bütün sözcük) bir eylemse etiket olduğu gibi kullanılır; değilse "Uygula: …" öneki alır
const VERB_END = /^(uygula|yap|seç|ekle|aç|kapat|al|geç|kaldır|çıkar|kullan|kullanma|değiştir|büyüt|artır|ver|getir|çevir|taşı|azalt|düşür|koy|gir)$/i;

/**
 * ui: main.js'in bildirim ve gezinme yardımcıları
 *   toast(text, {action, onAction, timeout}), announce(text), alert(text, {actions}), clearAlert(), progress(text|null),
 *   confirm({title, html, buttons}) → Promise<id|null>, appVersion;
 *   adımlar: selectStep(id, {focus}), setStepStatus(id, status, sr), selectStage(eski aşama kimliği, {focus}) (kapı);
 *   Kontrol paneli: openKontrol(bölüm, {focus}), openReview(), closeReview(), isDrawer();
 *   görünüm düzeyi: uiMode(), setUiMode(mode, {announce}); projectName()
 */
export function createDesignUI({ viewer, ui }) {
  const state = {
    index: null,
    rulesCache: new Map(),
    process: 'fdm',
    material: DEFAULT_MATERIAL.fdm,
    rules: null,
    analysis: null,
    fileName: '',
    params: null,
    design: null,
    worker: null,
    seq: 0,
    inFlight: null, // { id, key, design, treat, treatErr, t0, force }
    buildTimer: null,
    buildQueued: false,
    buildStage: null,
    buildFail: null, // { key, message }
    buildError: null,
    holdBuild: false, // proje uygulanana kadar katı model bekletilir
    force: false,
    forceKey: null,
    result: null, // son katı model: { ...worker mesajı, design (treat + treatReport ekli kopya), geomKey, buildMs }
    firstBuild: true,
    fasteners: null,
    lidMode: 'screw',
    cornerAxis: 'auto',
    cornerSpec: null, // köşe kapak vidaları (null: PCB vidasıyla aynı tip, boyut otomatik)
    snapSpec: { release: 'releasable', count: 'auto' }, // geçmeli kapak: kanca tipi ve sayısı (snap.js)
    selectedHoles: new Set(),
    portOverrides: new Map(), // "partId|kenar" → { enabled, style, add (elle eklenen), pad, plugW, plugH, plugDu, plugDz }; kapak ve taban "partId|±Z" → { access, style, usage, add, pad, plug… } (V2.18)
    mateOverrides: new Map(), // V2.18 takma yönü seçimi: partId → yön ('+Z', '-Z', '-X', '+X', '-Y', '+Y')
    portEdit: new Set(), // düzeltme alanları açık port satırları (yalnızca arayüz)
    portGroupOpen: new Map(), // V2.18 port listesinde kapak ve taban öbeğinin açık/kapalı seçimi: lid | base → bool (yalnızca arayüz)
    sealingIndex: null,
    sealing: 'none',
    drawingId: null,
    asmId: null,
    sheets: null,
    sheetIdx: 0,
    toolbox: null, // iso-screws.json
    toolboxUI: null,
    screwSpec: { type: 'iso7045', size: 'auto', length: 'auto', material: 'auto', washer: 'none', washerMaterial: 'match' },
    fmaterials: null, // fastener-materials.json
    inserts: null, // inserts.json
    insertSpec: { type: 'auto', variant: 'auto', nut: 'iso4032', standoff: 'hex-ff', standoffMat: 'auto' },
    panelLib: null, // panel-parts.json
    panelParts: [], // [{ uid, type, size, face, u, v, custom, rfBoard? }] — null = otomatik; rfBoard { id, name, family }: RF kart tarafı (V2.19.2)
    preferred: loadPreferred(), // şirket tercihli parça listesi (yalnızca bu tarayıcıda)
    fits: { lid: 'normal', screw: 'normal' }, // geçme sınıfları
    mount: { type: 'ears', size: 'M4', count: 4, axis: 'auto', hole: 'round' }, // kutunun sabitlenmesi (yeni kartta kulak; proje açılışında importState)
    lidSel: null, // { process, material } — null: kapak gövdeyle aynı malzeme
    edgeHold: 'auto', // kart kenarı tutucu: auto (delik yoksa) / on / off
    encloseOverrides: new Map(), // partId → true (kutunun içine al) / false (duvardan çıkar)
    insertRoom: {}, // kaydırma payı (kenar → mm): duvarı geçen konnektörlü kart kaydırılarak takılsın diye karşı duvar uzatılır
    sideRoom: {}, // kenar payı (kenar → mm, V2.11): port kapağı, rakor, kenar boss'u ya da antenden uzaklık için kavite o kenarda uzar
    usageAll: null, // senaryo (V2.11, korpus): konnektör portlarının hepsine aynı kullanım (null: port başına); yalnız proje dosyasından
    lidRules: null,
    appearance: undefined, // appearance.json: malzemeye göre 3B görünüm; null = yüklenemedi (tema rengi)
    appearanceKey: null, // görüntüleyiciye son verilen görünüm (değişmedikçe yeniden kurulmaz)
    tolEdit: 'body', // tolerans kartında düzenlenen malzeme: gövde / kapak
    tolOverrides: loadTolOverrides(),
    locks: new Set(), // kullanıcının yazdığı (kilitli) anahtarlar: tasarım döngüsü bunları değiştirmez
    toolDiameter: null, // CNC freze takım çapı (mm); null: kural dosyasının değeri. Yazılınca "Kilitli" sayılır
    waivers: {}, // { bulguId: { reason, date, rule, title, text, measured, limit, op, unit } } — kullanıcı muafiyetleri (proje dosyasına yazılır)
    // gereksinimler: en yüksek ve (V2.20) en düşük çalışma sıcaklığı (°C), kartın ısı yükü (W; IP-THERMAL); kurulum kilitleri (V2.20):
    // envelope { L, W, H } en çok dış ölçü (mm, null = kilitsiz), mountHoles { holes: [{ x, y }], size } kart eksenlerinde delik merkezleri
    req: { tempMax: null, tempMin: null, heatW: null, envelope: null, mountHoles: null },
    loop: null, // son tasarım döngüsü sonucu (dfm/loop.js)
    post: null, // son inceleme bulguları (güncel katı model için)
    review: null, // birleşik inceleme (ön + son)
    lastStatus: null,
    filter: { level: 'all', cat: 'all' },
    openSecs: new Set(['sec:changes']),
    silent: false,
    actionLabel: null,
    instant: null, // son anında tasarım: { res (dfm/instant.js sonucu), ms, snap (uygulandığı andaki geçmiş anlık görüntüsü) }
    instantBusy: false,
    instantQueued: false, // kart hazırlanırken "Kutuyu tasarla"ya basıldı: tasarım hazır olunca çalışır (setAnalysis sonu)
    preparing: false, // yeni kartın kuralları iniyor (setAnalysis bekliyor; proje açılırken değil)
    instantRan: false, // bu kartta Anında tasarım (Kutuyu tasarla) başarıyla çalıştı: 3. adımın "varsayılan kararlar" şeridi kalkar
    fromProject: false, // tasarım proje dosyasından açıldı: şerit gösterilmez (kararlar zaten verilmiş)
    hist: { undo: [], redo: [], present: null, saved: null, seq: 0, busy: Promise.resolve() },
    commitTimer: null,
    paramsRendering: false, // parametre alanları yeniden çiziliyor: kaldırılan alanın blur/change olayı uygulanmaz
  };

  /* ---------- Kural dosyaları ---------- */

  async function getJson(url, msg) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(msg);
    return res.json();
  }

  async function loadIndex() {
    if (!state.index) state.index = await getJson('rules/index.json', 'Kural listesi yüklenemedi.');
    if (!state.sealingIndex) state.sealingIndex = await getJson('rules/sealing.json', 'Sızdırmazlık kuralları yüklenemedi.');
    // O-ring ölçü tablosu yüklenemezse tasarım kordon contaya döner ve Kontrol bunu bildirir (IP-ORING)
    if (state.oringIndex === undefined) state.oringIndex = await getJson('rules/orings.json', '').catch(() => null);
    // Fiş zarfı tablosu yüklenemezse IP kapaklı portlarda zarf bilinmez ve Kontrol bunu bildirir (PORT-PLUG)
    if (state.plugIndex === undefined) state.plugIndex = await getJson('rules/plugs.json', '').catch(() => null);
    // Takma yönü aile tablosu (V2.18): yüklenemezse yön sistemi kapalı kalır, portlar V2.17 kuralıyla açılır
    if (state.mating === undefined) state.mating = await getJson('rules/mating.json', '').catch(() => null);
    await loadToolbox();
    // Görünüm yalnızca görseldir: tablo yüklenemezse sessizce tema rengine dönülür
    if (state.appearance === undefined) state.appearance = await getJson('rules/appearance.json', '').catch(() => null);
    return state.index;
  }

  /** Malzemeye göre 3B görünüm: gövde kural setinden, kapak ayrı malzemeyse kendi kural setinden */
  function syncAppearance() {
    const base = appearanceFor(state.appearance, state.rules);
    const lid = state.lidSel && state.lidRules ? appearanceFor(state.appearance, state.lidRules) : base;
    const key = JSON.stringify([base, lid]);
    if (key === state.appearanceKey) return;
    state.appearanceKey = key;
    viewer.setAppearance({ base, lid });
  }

  async function loadToolbox() {
    if (!state.toolbox) state.toolbox = await getJson('rules/toolbox/iso-screws.json', 'Toolbox vida kütüphanesi yüklenemedi.');
    if (!state.inserts) state.inserts = await getJson('rules/toolbox/inserts.json', 'Toolbox burç kütüphanesi yüklenemedi.');
    if (!state.fmaterials) state.fmaterials = await getJson('rules/toolbox/fastener-materials.json', 'Bağlantı elemanı malzemeleri yüklenemedi.');
    if (!state.fasteners) state.fasteners = await getJson('rules/fasteners.json', 'Vida tablosu yüklenemedi.');
    if (!state.panelLib) state.panelLib = await getJson('rules/toolbox/panel-parts.json', 'Toolbox panel elemanları yüklenemedi.');
    if (!state.toolboxUI) {
      state.toolboxUI = createToolbox({
        dialog: $('#toolbox-dialog'),
        libraries: [state.toolbox, state.inserts, state.panelLib],
        materials: state.fmaterials.materials,
        fasteners: state.fasteners,
        evaluate: evaluateSpec,
        evaluatePanel,
        preferred: () => state.preferred.items,
        onApply: (spec, ispec, cspec, panel) => setToolboxSpec(spec, ispec, cspec, panel),
      });
    }
  }

  async function rulesFile(file) {
    if (!state.rulesCache.has(file)) state.rulesCache.set(file, await getJson('rules/' + file, `Kural dosyası yüklenemedi: ${file}`));
    return state.rulesCache.get(file);
  }

  async function loadRules() {
    const proc = state.index.processes.find((p) => p.id === state.process);
    const mat = proc.materials.find((m) => m.id === state.material) || proc.materials[0];
    state.material = mat.id;
    state.rules = await rulesFile(mat.file);
  }

  /** Gereksinim karşılaştırması için süreçteki tüm malzeme dosyaları (küçük JSON'lar; isteğe bağlı) */
  async function ensureProcessRules(processId) {
    const proc = state.index?.processes.find((p) => p.id === processId);
    if (!proc) return;
    await Promise.all(proc.materials.map((m) => rulesFile(m.file).catch(() => null)));
  }
  const rulesOf = (processId, materialId) => {
    const proc = state.index?.processes.find((p) => p.id === processId);
    const m = proc?.materials.find((x) => x.id === materialId);
    return m ? state.rulesCache.get(m.file) || null : null;
  };

  /**
   * Vida seçimini doğrula: tipte olmayan boyut/malzeme 'auto' olur; yıldız izi (H/Z) tipte izinli değilse tipin
   * varsayılanı (eski proje dosyalarında alan yoktur → H). İzi olmayan tiplerde alan yazılmaz.
   */
  function normalizeSpec(spec) {
    if (!spec) return null;
    const t = toolboxTypes().find((x) => x.id === spec.type);
    const recess = t ? resolveRecess(t, spec.recess) : spec.recess || null;
    const next = {
      type: spec.type, size: spec.size, length: spec.length, material: spec.material || 'auto',
      washer: spec.washer || 'none', washerMaterial: spec.washerMaterial || 'match', headSeat: spec.headSeat || 'surface',
      ...(recess ? { recess } : {}),
    };
    if (t && next.material !== 'auto' && !(t.materials || []).includes(next.material)) next.material = 'auto';
    if (t && next.size !== 'auto' && !t.sizes[next.size]) next.size = 'auto';
    return next;
  }

  const toolboxTypes = () => libraryTypes(state.toolbox, 'screws');
  const washerTypes = () => libraryTypes(state.toolbox, 'washers');
  const insertTypes = () => libraryTypes(state.inserts, 'inserts');
  const standoffTypes = () => libraryTypes(state.inserts, 'standoffs');
  const nutTypes = () => libraryTypes(state.toolbox, 'nuts');
  const panelTypes = () => (state.panelLib ? libraryTypes(state.panelLib, 'panel') : []);

  /** Toolbox seçimini uygula: kilitsiz parametreler yeni vida/burca göre döngüden yeniden gelir */
  function setToolboxSpec(spec, ispec = state.insertSpec, cspec = state.cornerSpec, panel = undefined) {
    const next = normalizeSpec(spec);
    state.cornerSpec = normalizeSpec(cspec);
    const nextIns = {
      type: ispec.type || 'auto', variant: ispec.variant || 'auto', nut: ispec.nut || 'iso4032',
      standoff: ispec.standoff || 'hex-ff', standoffMat: ispec.standoffMat || 'auto',
    };
    if (!state.analysis || !state.rules || !state.params) {
      state.screwSpec = next;
      state.insertSpec = nextIns;
      if (panel) state.panelParts = panel;
      renderScrewPick();
      return;
    }
    state.screwSpec = next;
    state.insertSpec = nextIns;
    if (panel) state.panelParts = panel;
    // Toolbox'ta aralayıcı boyu seçildiyse PCB altı yükseklik bu boy olur ve kilitlenir (döngü değiştirmez)
    if (nextIns.type === 'standoff' && ispec.standoffLen) {
      state.params.standoffHeight = Number(ispec.standoffLen);
      state.locks.add('standoffHeight');
    }
    refreshAutoParams();
    renderFastening();
    state.actionLabel = 'Toolbox seçimi';
    update();
  }
  const setScrewSpec = (spec) => setToolboxSpec(spec, state.insertSpec);

  /** Kilitli değerler ve muafiyetlerle tasarım döngüsü (önizlemeler uygulanınca oluşacak tasarımla aynıdır) */
  const loopWith = (opts, extraLocks = {}) => runDesignLoop(state.analysis, state.rules,
    { userParams: { ...lockedParams(), ...extraLocks }, waivers: state.waivers, maxIter: 8 }, opts);

  /**
   * Toolbox penceresinin canlı hesabı: seçilen vida tipine/boyutuna göre otomatik boylu tasarım (boy durumları için)
   * ve tam seçimli tasarım. İkisi de kilitlerle ve muafiyetlerle döngüden geçer.
   */
  function evaluateSpec(spec, ispec = state.insertSpec, cspec = state.cornerSpec) {
    if (!state.analysis || !state.rules || !state.params || !state.analysis.board || state.analysis.board.axes.n !== 'Z') return null;
    const opts = (sp, ip, cp) => ({ ...designOptions(), screwSpec: sp, insertSpec: ip, cornerSpec: cp });
    const extra = ispec && ispec.type === 'standoff' && ispec.standoffLen ? { standoffHeight: Number(ispec.standoffLen) } : {};
    const autoSpec = { ...spec, length: 'auto' };
    const autoC = cspec ? { ...cspec, length: 'auto' } : null;
    const auto = loopWith(opts(autoSpec, ispec, autoC), extra).design;
    const same = spec.length === 'auto' && (!cspec || cspec.length === 'auto');
    const sel = same ? auto : loopWith(opts(spec, ispec, cspec), extra).design;
    return {
      auto,
      sel,
      standoffAuto: !state.locks.has('standoffHeight'),
      standoffNow: state.params.standoffHeight,
      ruleMethod: state.rules.fastening || 'insert',
      helicoilD: state.rules.helicoil_length_d || 2,
      process: state.rules.process,
    };
  }

  /** Toolbox panel görünümünün canlı hesabı: taslak panel listesiyle döngüden geçmiş tasarım */
  function evaluatePanel(list) {
    if (!state.analysis || !state.rules || !state.params || !state.analysis.board || state.analysis.board.axes.n !== 'Z') return null;
    return loopWith({ ...designOptions(), panelParts: list }).design;
  }

  function openToolbox(view = 'screw', group = 'pcb', panelType = null) {
    loadToolbox()
      .then(() => state.toolboxUI.open(state.screwSpec, state.insertSpec, view, {
        corner: state.cornerSpec, group, cornerMode: state.lidMode === 'corner', panel: state.panelParts, panelType,
      }))
      .catch((err) => ui.alert(err.message));
  }
  $('#panel-add').addEventListener('click', () => openToolbox('panel', 'pcb', state.panelParts.length ? null : 'sma-bh'));
  $('#toolbox-btn').addEventListener('click', () => openToolbox('screw'));
  $('#screw-pick').addEventListener('click', () => openToolbox('screw', 'pcb'));
  $('#corner-pick').addEventListener('click', () => openToolbox('screw', 'corner'));
  $('#insert-pick').addEventListener('click', () => openToolbox('insert'));

  /** Kapak bağlantısı kartındaki köşe (kapak) vidası satırı */
  function renderCornerPick(d = state.design) {
    const show = state.lidMode === 'corner';
    $('#corner-pick-wrap').classList.toggle('hidden', !show);
    if (!show) return;
    const cs = (d?.screws || []).filter((s) => s.role === 'corner');
    const sc = cs[0];
    const t = toolboxTypes().find((x) => x.id === (sc?.type || state.cornerSpec?.type || state.screwSpec.type));
    if (t) $('#corner-pick-icon').innerHTML = headIcon(t);
    $('#corner-pick-title').textContent = sc
      ? `${sc.code ? sc.code + ' · ' : ''}${sc.size} × ${String(sc.length ?? '?').replace('.', ',')}${sc.material ? ' ' + sc.material.tag : ''}`
      : 'Köşe vidası';
    const tq = d?.torque?.corner;
    const cp = d?.cornerPlan;
    // Yıldız izi seçilebilen tiplerde etkin iz ve kombi vidanın takılı pulu (PCB vidası satırındaki gibi)
    const rec = t && (t.recesses || []).length > 1 ? (sc?.recess || resolveRecess(t, (state.cornerSpec || state.screwSpec)?.recess)) : null;
    const cw = sc?.washer?.captive ? sc.washer : null;
    $('#corner-pick-sub').textContent = [
      `${cs.length} köşe`, rec ? (rec === 'Z' ? 'Pozidriv (Z)' : 'Phillips (H)') : null,
      cw ? `${cw.code}${cw.form ? ' ' + cw.form : ''} pul (takılı)${cw.material ? ' ' + cw.material.tag : ''}` : null,
      sc?.counterbore ? 'gömme baş' : null, tq ? `${String(tq.T).replace('.', ',')} N·m` : null,
      cp && cp.extra > 0 ? `kavite ${cp.axis === 0 ? 'X' : 'Y'} +${String(Math.round(cp.extra * 10) / 10).replace('.', ',')} mm/uç` : null,
    ].filter(Boolean).join(' · ');
    $('#corner-axis').innerHTML = [['auto', 'Otomatik'], ['x', 'X ekseni'], ['y', 'Y ekseni']].map(([id, label]) =>
      `<button type="button" role="radio" data-axis="${id}" aria-checked="${state.cornerAxis === id}">${label}</button>`).join('');
  }
  /** Geçmeli kapak seçenekleri: geçersiz alanlar varsayılana döner (eski proje dosyalarında alan yoktur) */
  function normalizeSnapSpec(s) {
    const release = s && SNAP_RELEASE[s.release] ? s.release : 'releasable';
    const count = s && SNAP_COUNTS.includes(s.count) ? s.count : 'auto';
    return { release, count };
  }
  /** Kapak bağlantısı kartındaki geçme kancası seçenekleri ve özeti */
  function renderSnapOpts(d = state.design) {
    const show = state.lidMode === 'snap';
    $('#snap-wrap').classList.toggle('hidden', !show);
    if (!show) return;
    const sp = state.snapSpec;
    $('#snap-release').innerHTML = Object.entries(SNAP_RELEASE).map(([id, r]) =>
      `<button type="button" role="radio" data-snap-release="${id}" aria-checked="${sp.release === id}">${esc(r.label)}</button>`).join('');
    $('#snap-count').innerHTML = SNAP_COUNTS.map((c) =>
      `<button type="button" role="radio" data-snap-count="${c}" aria-checked="${sp.count === c}">${c === 'auto' ? 'Otomatik' : `${c} kanca`}</button>`).join('');
    const si = d?.snap;
    const w = si?.worst;
    const al = si?.allow;
    const relText = sp.release === 'permanent'
      ? 'Kalıcı kanca bir kez takılır; söküm için pencereden diş içeri itilir.'
      : 'Sökülebilir kanca 45° tutma yüzüyle kapak çekilerek açılır; izin verilen uzama sık söküm için %60\'a indirilir.';
    const F = si?.force;
    const rng = (v) => (Math.abs(v[1] - v[0]) < 0.05 ? fx(v[0]) : `${fx(v[0])}–${fx(v[1])}`);
    const forceText = !F ? '' : ` Takma ≈ ${rng(F.win)} N, ${F.lock ? 'çekerek sökülemez' : `sökme ≈ ${rng(F.wout)} N`} (tahmini üst değer).`;
    $('#snap-desc').textContent = !si ? relText
      : !si.count ? `Kanca yerleşmedi. ${relText}`
        : `${si.count} kanca (${si.sides.join(', ')}) · kol ${f2(w.b)} × ${w.taper ? `${f2(w.hRoot)}→${f2(w.hTip)}` : f2(w.hRoot)} × ${f2(w.l)} mm, diş ${f2(w.e)} mm · ` +
          `uzama %${f2(w.strain)} / izin %${f2(al.allow)}${al.factors.length ? ` (${al.factors.map((q) => q.label).join(', ')})` : ''}.${forceText} ${relText}`;
  }
  $('#snap-release').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-snap-release]');
    if (!btn || btn.dataset.snapRelease === state.snapSpec.release) return;
    state.snapSpec = normalizeSnapSpec({ ...state.snapSpec, release: btn.dataset.snapRelease });
    renderSnapOpts();
    state.actionLabel = 'Kanca tipi';
    update();
  });
  $('#snap-count').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-snap-count]');
    if (!btn) return;
    const v = btn.dataset.snapCount === 'auto' ? 'auto' : Number(btn.dataset.snapCount);
    if (v === state.snapSpec.count) return;
    state.snapSpec = normalizeSnapSpec({ ...state.snapSpec, count: v });
    renderSnapOpts();
    state.actionLabel = 'Kanca sayısı';
    update();
  });
  $('#corner-axis').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-axis]');
    if (!btn || btn.dataset.axis === state.cornerAxis) return;
    state.cornerAxis = btn.dataset.axis;
    refreshAutoParams();
    state.actionLabel = 'Köşe payı ekseni';
    update();
  });

  /** Kartın tutulması kartındaki gövde tarafı satırı: burç / kılavuz / ön delik */
  function renderInsertPick(d = state.design) {
    const st = d?.standoffs?.[0];
    const m = d?.fasteningMethod;
    const ins = st?.insert;
    const kind = m === 'helicoil' ? 'helicoil' : m === 'insert' ? 'heatset' : m === 'nut' ? 'nut' : m === 'standoff' ? 'standoff' : 'tapped';
    $('#insert-pick-icon').innerHTML = insertIcon(kind);
    $('#insert-pick-title').textContent = !st ? 'Gövde tarafı'
      : ins ? (ins.kind === 'helicoil' ? `Helicoil ${st.screw} × ${ins.id.replace('.', ',')} (${String(ins.L).replace('.', ',')} mm)`
        : ins.kind === 'nut' ? `${ins.code} ${st.screw} ${ins.shape === 'hex' ? 'somun cebi (alttan)' : 'kare somun yuvası'}`
          : ins.kind === 'standoff' ? `${st.screw} × ${String(ins.L).replace('.', ',')} aralayıcı ${ins.ends === 'ff' ? 'D-D' : 'E-D'}` : ins.id)
        : m === 'self_tap' ? `Ön delik Ø${String(st.holeD).replace('.', ',')}` : m === 'insert' ? `${st.screw} insert` : `${st.screw} kılavuz · Ø${String(st.holeD).replace('.', ',')}`;
    const how = { insert: 'Isıyla gömülen insert', helicoil: 'Tel dişli burç', tapped: 'Doğrudan diş', self_tap: 'Sac vidası dişini kendisi açar', nut: 'Somunda tutunur', standoff: `Hazır aralayıcı${ins?.material ? ', ' + ins.material.tag : ''}` }[m] || '';
    $('#insert-pick-sub').textContent = `${how}${state.insertSpec.type === 'auto' ? ' · kural dosyasına göre' : ' · elle seçildi'}`;
  }

  /** Kartın tutulması kartındaki vida satırı: seçili tip, etkin boyut × boy */
  function renderScrewPick(d = state.design) {
    const t = toolboxTypes().find((x) => x.id === state.screwSpec.type);
    if (!t) return;
    $('#screw-pick-icon').innerHTML = headIcon(t);
    const groups = new Map();
    for (const s of (d?.screws || []).filter((x) => x.role !== 'corner')) {
      const key = `${s.size}×${s.length === null || s.length === undefined ? '?' : String(s.length).replace('.', ',')}`;
      groups.set(key, (groups.get(key) || 0) + 1);
    }
    const list = [...groups.keys()];
    const mat = d?.screwMaterial?.tag;
    $('#screw-pick-title').textContent = (list.length ? `${t.code} · ${list.join(', ').replace(/×/g, ' × ')}` : t.code) + (mat ? ` ${mat}` : '');
    const parts = [t.short];
    // Yıldız izi seçilebilen tiplerde etkin iz (Phillips H / Pozidriv Z)
    if ((t.recesses || []).length > 1) parts.push(resolveRecess(t, state.screwSpec.recess) === 'Z' ? 'Pozidriv (Z)' : 'Phillips (H)');
    if (d?.washer) parts.push(`${d.washer.code} pul${d.washer.captive ? ' (takılı)' : ''}${d.washer.material ? ' ' + d.washer.material : ''}`);
    const tq = d?.torque?.lid || d?.torque?.pcb;
    if (tq) parts.push(`${String(tq.T).replace('.', ',')} N·m`);
    const auto = [state.screwSpec.size === 'auto' ? 'boyut' : null, state.screwSpec.length === 'auto' ? 'boy' : null].filter(Boolean);
    if (auto.length) parts.push(`${auto.join(' ve ')} otomatik`);
    $('#screw-pick-sub').textContent = parts.join(' · ');
  }

  /* ---------- Süreç ve malzeme (2. adım: Üretim ve sabitleme) ---------- */

  // Kapak süreci: tek seçim, iki etiket; Temel'de kısa ad (steps.js PROCESS_CARDS), Gelişmiş'te index.json uzun adı
  const lidProcessSeg = (cur) => state.index.processes.map((p) => {
    const short = PROCESS_CARDS.find((x) => x.id === p.id)?.name || p.label;
    return `<button type="button" role="radio" data-process="${p.id}" aria-checked="${p.id === cur}">` +
      `<span class="basic-only">${esc(short)}</span><span class="adv-only">${esc(p.label)}</span></button>`;
  }).join('');

  // 2. adımın çizgi resimleri (currentColor; 64 × 36): üretim yöntemleri ve sabitleme biçimleri
  const PICK_ART = {
    fdm: '<rect x="27" y="3" width="10" height="7" rx="1"/><path d="M29 10l2 4h2l2-4"/><path d="M14 17h18M14 21h36M14 25h36M14 29h36M8 33h48"/>',
    cnc: '<rect x="29" y="1" width="6" height="9" rx="1"/><path d="M30 10v14h4V10M30 14l4 2M30 19l4 2"/><path d="M8 20h14v4h20v-4h14v12H8z"/>',
    injection: '<path d="M32 1v11M29 1h6"/><rect x="10" y="7" width="44" height="10.5" rx="1"/><rect x="10" y="18.5" width="44" height="10.5" rx="1"/><rect x="22" y="12" width="20" height="12" rx="2"/>',
    ears: '<rect x="18" y="5" width="28" height="23" rx="2"/><path d="M18 10h28"/><path d="M6 28v-4h12M58 28v-4H46"/><path d="M12 21v11M9.5 21h5M52 21v11M49.5 21h5"/><path d="M2 28h60"/>',
    floor: '<rect x="12" y="4" width="40" height="24" rx="2"/><path d="M12 9h40"/><path d="M22 22v11M19.5 22h5M42 22v11M39.5 22h5"/><path d="M2 28h60"/>',
    din: '<rect x="16" y="2" width="32" height="19" rx="2"/><path d="M16 7h32"/><path d="M22 21v4h20v-4"/><path d="M2 31h10v-6h40v6h10"/>',
    none: '<rect x="16" y="5" width="32" height="23" rx="2"/><path d="M16 10h32"/><path d="M20 28v2h5v-2M39 28v2h5v-2"/><path d="M4 30h56"/>',
  };
  /** Seçim kartı (radyo): resim, ad, ipucu; ad aria-labelledby, ipucu aria-describedby ile bağlı (kimlik: key) */
  const pickCard = ({ data, key, checked, name, hint = '', art = '', extra = '' }) =>
    `<button type="button" class="pick" role="radio" ${data} aria-checked="${checked}" aria-labelledby="${key}-n"${hint ? ` aria-describedby="${key}-h"` : ''}>` +
    (art ? `<svg class="pick-art" viewBox="0 0 64 36" aria-hidden="true" focusable="false">${art}</svg>` : '') +
    `<span class="pick-name" id="${key}-n">${esc(name)}</span>` +
    (hint ? `<span class="pick-hint" id="${key}-h">${esc(hint)}</span>` : '') + extra + '</button>';
  /** Üretim yöntemi kartları: kısa ad ve ipucu (steps.js PROCESS_CARDS); index.json uzun adı Gelişmiş'te (kısa adı yinelemiyorsa) */
  const processCards = (cur) => state.index.processes.map((p) => {
    const c = PROCESS_CARDS.find((x) => x.id === p.id) || { name: p.label, hint: '' };
    const extra = !c.name.toLocaleLowerCase('tr').includes(p.label.toLocaleLowerCase('tr'));
    return pickCard({
      data: `data-process="${p.id}"`, key: `pk-proc-${p.id}`, checked: p.id === cur, name: c.name, hint: c.hint, art: PICK_ART[p.id] || '',
      extra: extra ? `<span class="pick-long adv-only">${esc(p.label)}</span>` : '',
    });
  }).join('');

  /** Malzeme çipi; sıcaklık gereksinimi verildiyse yetersiz malzeme işaretlenir; rec: sürecin varsayılanı ("önerilen") */
  function materialChip(processId, m, cur, rec = false) {
    const tmax = state.req.tempMax;
    const r = tmax ? rulesOf(processId, m.id) : null;
    const low = r && Number.isFinite(r.max_service_temp_c) && r.max_service_temp_c < tmax;
    const tip = `${m.title || m.label}${r && Number.isFinite(r.max_service_temp_c) ? ` · sürekli kullanım ≈ ${r.max_service_temp_c} °C` : ''}${low ? ' · sıcaklık gereksinimini karşılamıyor' : ''}`;
    return `<button type="button" class="chip" role="radio" data-material="${m.id}" aria-checked="${m.id === cur}" title="${esc(tip)}">${esc(m.label)}` +
      (rec ? '<span class="chip-rec">önerilen</span>' : '') +
      `${low ? `<span class="chip-warn" aria-hidden="true">!</span><span class="vh"> (sıcaklık gereksinimi karşılanmıyor)</span>` : ''}</button>`;
  }
  // Gelişmiş: malzemeler gruplu tam liste (index.json "group")
  function materialChips(processId, cur) {
    const proc = state.index.processes.find((p) => p.id === processId);
    let lastGroup = null;
    return proc.materials.map((m) => {
      const head = m.group && m.group !== lastGroup ? `<span class="chip-group" aria-hidden="true">${esc(m.group)}</span>` : '';
      lastGroup = m.group || lastGroup;
      return head + materialChip(processId, m, cur);
    }).join('');
  }
  const materialProps = (r) => (r ? [
    r.max_service_temp_c ? `sürekli kullanım ≈ <b>${r.max_service_temp_c} °C</b>${r.hdt_c ? ` (HDT ${r.hdt_c} °C)` : ''}` : null,
    r.density_g_cm3 ? `yoğunluk <b>${String(r.density_g_cm3).replace('.', ',')}</b> g/cm³` : null,
    r.tensile_strength_mpa ? `çekme <b>${r.tensile_strength_mpa} MPa</b>${r.process === 'fdm' ? ' (katman yönü dahil)' : ''}` : null,
    r.tensile_modulus_mpa ? `çekme modülü <b>${nf0.format(r.tensile_modulus_mpa)} MPa</b>` : null,
    r.cte_um_mk ? `ısıl genleşme ${r.cte_um_mk} µm/m·K` : null,
    Number.isFinite(r.moisture_pct) ? `su emme %${String(r.moisture_pct).replace('.', ',')}` : null,
    r.tolerance ? `genel tolerans ±${String(r.tolerance.general).replace('.', ',')} mm` : null,
  ].filter(Boolean).join(' · ') : '');

  function renderSelectors() {
    const proc = state.index.processes.find((p) => p.id === state.process);
    $('#process-seg').innerHTML = processCards(state.process);
    // Malzeme: Temel'de yaygınlar + "Diğer malzemeler (n)", Gelişmiş'te gruplu tam liste; ikisi de her seferinde çizilir
    const def = defaultMaterialId(proc);
    const { common, more } = materialChoices(proc, state.material);
    $('#mat-common').innerHTML = common.map((m) => materialChip(state.process, m, state.material, m.id === def)).join('');
    $('#mat-more').hidden = !more.length;
    $('#mat-more-label').textContent = `Diğer malzemeler (${more.length})`;
    $('#mat-more-body').innerHTML = more.map((m) => materialChip(state.process, m, state.material, m.id === def)).join('');
    $('#material-chips').innerHTML = materialChips(state.process, state.material);
    $('#mat-summary').textContent = materialSummary(proc.materials.find((m) => m.id === state.material)?.title);
    $('#mat-props').innerHTML = materialProps(state.rules);
    $('#rule-notes').innerHTML = (state.rules?.notes || []).map((n) => `<li>${esc(n)}</li>`).join('');
    renderTempReq();
    renderHeatReq();
    // Kapak malzemesi: gövdeyle aynı ya da ayrı süreç/malzeme; Temel'de yaygınlar + "Diğer", Gelişmiş'te tam liste
    const diff = !!state.lidSel;
    $('#lid-mat-mode').innerHTML = [['same', 'Gövdeyle aynı'], ['diff', 'Farklı malzeme']].map(([id, label]) =>
      `<button type="button" role="radio" data-lidmode="${id}" aria-checked="${(id === 'diff') === diff}">${label}</button>`).join('');
    $('#lid-mat').classList.toggle('hidden', !diff);
    if (diff) {
      const lproc = state.index.processes.find((p) => p.id === state.lidSel.process);
      const ldef = defaultMaterialId(lproc);
      const lc = materialChoices(lproc, state.lidSel.material);
      const lchip = (m) => materialChip(lproc.id, m, state.lidSel.material, m.id === ldef);
      $('#lid-process-seg').innerHTML = lidProcessSeg(state.lidSel.process);
      $('#lid-mat-common').innerHTML = lc.common.map(lchip).join('');
      $('#lid-mat-more').hidden = !lc.more.length;
      $('#lid-mat-more-label').textContent = `Diğer malzemeler (${lc.more.length})`;
      $('#lid-mat-more-body').innerHTML = lc.more.map(lchip).join('');
      $('#lid-material-chips').innerHTML = materialChips(state.lidSel.process, state.lidSel.material);
      $('#lid-mat-props').innerHTML = materialProps(state.lidRules) +
        (state.lidRules?.notes?.length ? `<br><span class="muted">${esc(state.lidRules.notes[0])}</span>` : '');
    }
  }

  /** Sıcaklık gereksinimi: seçili malzemenin sürekli kullanım sıcaklığıyla karşılaştırma ve uygun malzemeler */
  function renderTempReq() {
    const input = $('#req-temp');
    const msg = $('#req-temp-msg');
    if (document.activeElement !== input && input.getAttribute('aria-invalid') !== 'true') input.value = state.req.tempMax ? String(state.req.tempMax) : '';
    const tmax = state.req.tempMax;
    if (!tmax || !state.rules) { if (input.getAttribute('aria-invalid') !== 'true') { msg.textContent = ''; msg.className = 'field-msg'; } return; }
    const r = state.rules;
    const proc = state.index.processes.find((p) => p.id === state.process);
    const fits = proc.materials.map((m) => ({ m, r: rulesOf(state.process, m.id) }))
      .filter((x) => x.r && Number.isFinite(x.r.max_service_temp_c) && x.r.max_service_temp_c >= tmax)
      .sort((a, b) => a.r.max_service_temp_c - b.r.max_service_temp_c).slice(0, 4);
    if (Number.isFinite(r.max_service_temp_c) && r.max_service_temp_c < tmax) {
      msg.className = 'field-msg warn';
      msg.textContent = `${r.label} sürekli kullanımda ≈ ${r.max_service_temp_c} °C: istenen ${tmax} °C için yetersiz. ` +
        (fits.length ? `Bu süreçte uygun: ${fits.map((x) => `${x.m.label} (≈ ${x.r.max_service_temp_c} °C)`).join(', ')}.` : 'Bu süreçte uygun malzeme yok; başka süreç seçilmeli.') +
        ' Tasarım incelemesinde hata olarak listelenir.';
    } else {
      msg.className = 'field-msg';
      msg.textContent = `${r.label} (≈ ${r.max_service_temp_c ?? '?'} °C) bu gereksinimi karşılıyor; sıcaklıkta sünme ve uzun süreli yaşlanma ayrıca doğrulanmalı.`;
    }
  }
  /** En düşük çalışma sıcaklığı (V2.20): farklı malzemeden kapağın ısıl genleşme payı ve O-ring malzemesi aralıktan */
  function renderTempMinReq() {
    const input = $('#req-tmin');
    const msg = $('#req-tmin-msg');
    if (!input) return;
    const tmin = state.req.tempMin;
    if (document.activeElement !== input && input.getAttribute('aria-invalid') !== 'true') input.value = Number.isFinite(tmin) ? String(tmin) : '';
    if (input.getAttribute('aria-invalid') === 'true') return;
    const tr = state.design?.tolerance?.tempRange;
    msg.className = 'field-msg';
    msg.textContent = Number.isFinite(tmin) && tr
      ? `Ölçüler 20 °C'de tanımlı (ISO 1); farklı malzemeden kapakta ısıl genleşme payı ve dil–ağız zinciri ${String(tr.lo).replace('-', '−')}…${String(tr.hi).replace('-', '−')} °C aralığından, O-ring malzemesi alt sınırına göre seçilir.`
      : '';
  }
  /** Sıcaklık girişi: −60…400 °C, en düşük ≤ en yüksek; boş = girilmedi. Değer ya da hata metni döner */
  function tempInput(raw, other, isMin) {
    if (raw === '') return { v: null };
    const v = parseInput(raw.replace(/[−–]/g, '-'));
    if (!Number.isFinite(v) || v < -60 || v > 400) return { err: 'Sıcaklık −60 ile 400 °C arasında bir sayı olmalı; değer uygulanmadı.' };
    const r = Math.round(v);
    if (Number.isFinite(other) && (isMin ? r > other : r < other)) {
      return { err: isMin ? `En düşük çalışma sıcaklığı en yüksekten (${other} °C) büyük olamaz; değer uygulanmadı.` : `En yüksek çalışma sıcaklığı en düşükten (${String(other).replace('-', '−')} °C) küçük olamaz; değer uygulanmadı.` };
    }
    return { v: r };
  }
  $('#req-tmin').addEventListener('change', (e) => {
    const input = e.target;
    const msg = $('#req-tmin-msg');
    const t = tempInput(String(input.value).trim(), state.req.tempMax, true);
    if (t.err) {
      input.setAttribute('aria-invalid', 'true');
      msg.className = 'field-msg error';
      msg.textContent = t.err;
      return;
    }
    input.setAttribute('aria-invalid', 'false');
    state.req = { ...state.req, tempMin: t.v };
    if (state.rules && state.analysis) refreshAutoParams();
    state.actionLabel = 'Sıcaklık gereksinimi';
    update();
  });
  $('#req-temp').addEventListener('change', async (e) => {
    const input = e.target;
    const raw = String(input.value).trim();
    const msg = $('#req-temp-msg');
    if (raw === '') { input.setAttribute('aria-invalid', 'false'); state.req = { ...state.req, tempMax: null }; renderSelectors(); state.actionLabel = 'Sıcaklık gereksinimi'; update(); return; }
    const t = tempInput(raw, state.req.tempMin, false);
    if (t.err) {
      input.setAttribute('aria-invalid', 'true');
      msg.className = 'field-msg error';
      msg.textContent = t.err;
      return;
    }
    input.setAttribute('aria-invalid', 'false');
    state.req = { ...state.req, tempMax: t.v };
    try { await ensureProcessRules(state.process); if (state.lidSel) await ensureProcessRules(state.lidSel.process); } catch { /* yalnızca işaretleme */ }
    renderSelectors();
    state.actionLabel = 'Sıcaklık gereksinimi';
    update();
  });

  /** Isı yükü (V2.11, IP-THERMAL): yalnızca sızdırmaz kutuda iç sıcaklık artışı hesaplanır */
  function renderHeatReq() {
    const input = $('#req-heat');
    const msg = $('#req-heat-msg');
    if (input.getAttribute('aria-invalid') === 'true') return;
    if (document.activeElement !== input) input.value = Number.isFinite(state.req.heatW) ? String(state.req.heatW).replace('.', ',') : '';
    msg.className = 'field-msg';
    msg.textContent = Number.isFinite(state.req.heatW)
      ? (state.sealing && state.sealing !== 'none' ? 'İç sıcaklık artışı tasarım incelemesinde hesaplanır (IP-THERMAL).' : 'İç sıcaklık artışı yalnız sızdırmaz (IP) kutuda hesaplanır; havalandırmalı kutuda ısı açıklıklardan da atılır.')
      : '';
  }
  $('#req-heat').addEventListener('change', (e) => {
    const input = e.target;
    const raw = String(input.value).trim();
    const msg = $('#req-heat-msg');
    if (raw === '') { input.setAttribute('aria-invalid', 'false'); state.req = { ...state.req, heatW: null }; renderHeatReq(); state.actionLabel = 'Isı yükü'; update(); return; }
    const v = parseInput(raw);
    if (!Number.isFinite(v) || v <= 0 || v > 1000) {
      input.setAttribute('aria-invalid', 'true');
      msg.className = 'field-msg error';
      msg.textContent = 'Isı yükü 0 ile 1000 W arasında bir sayı olmalı; değer uygulanmadı.';
      return;
    }
    input.setAttribute('aria-invalid', 'false');
    state.req = { ...state.req, heatW: Math.round(v * 10) / 10 };
    renderHeatReq();
    state.actionLabel = 'Isı yükü';
    update();
  });

  /** Üretim yöntemi: malzeme sürecin varsayılanına döner; kilitli değerler korunur (applyRules) */
  async function chooseProcess(id) {
    const proc = state.index.processes.find((p) => p.id === id);
    if (!proc || id === state.process) return;
    state.process = id;
    state.material = defaultMaterialId(proc);
    if (state.req.tempMax) await ensureProcessRules(state.process).catch(() => null);
    await applyRules(`Süreç: ${proc.label}`);
  }
  /** Malzeme (Temel çipleri, "Diğer malzemeler" ve Gelişmiş'teki tam liste aynı yoldan) */
  async function chooseMaterial(id) {
    if (!id || id === state.material) return;
    state.material = id;
    await applyRules('Malzeme');
  }
  $('#process-seg').addEventListener('click', (e) => { const b = e.target.closest('[data-process]'); if (b) chooseProcess(b.dataset.process); });
  $('#material-chips').addEventListener('click', (e) => { const b = e.target.closest('[data-material]'); if (b) chooseMaterial(b.dataset.material); });
  $('#mat-common').addEventListener('click', (e) => { const b = e.target.closest('[data-material]'); if (b) chooseMaterial(b.dataset.material); });
  // "Diğer malzemeler"den seçilen malzeme yaygınların sonuna geçer: odak oradaki çipine taşınır
  $('#mat-more-body').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-material]');
    if (!b) return;
    const id = b.dataset.material;
    await chooseMaterial(id);
    $(`#mat-common [data-material="${CSS.escape(id)}"]`)?.focus();
  });

  /** Kapak kural dosyası (ayrı malzeme seçiliyse) */
  async function loadLidRules() {
    if (!state.lidSel) { state.lidRules = null; return; }
    const proc = state.index.processes.find((p) => p.id === state.lidSel.process) || state.index.processes[0];
    const mat = proc.materials.find((m) => m.id === state.lidSel.material) || proc.materials[0];
    state.lidSel = { process: proc.id, material: mat.id };
    state.lidRules = await rulesFile(mat.file);
  }
  async function setLidSel(sel) {
    const had = state.rules && state.analysis;
    const wasCnc = usesCnc();
    state.lidSel = sel;
    try { await loadLidRules(); } catch (err) { ui.alert(err.message); return; }
    if (state.req.tempMax && state.lidSel) await ensureProcessRules(state.lidSel.process).catch(() => null);
    if (!state.lidSel) state.tolEdit = 'body';
    if (had) refreshAutoParams();
    renderSelectors();
    state.actionLabel = 'Kapak malzemesi';
    update();
    // CNC yeniden devreye girdiyse (ör. CNC kapak seçildi) saklı freze çapı kilitli değer olarak geri gelir: bildirilir
    if (!wasCnc && usesCnc() && state.toolDiameter !== null) {
      ui.toast(`Kilitli değerler korundu: ${TOOL_LABEL} Ø${fx(state.toolDiameter)} mm.`, {
        action: 'Kilitleri kaldır',
        onAction: () => { clearLocks(); renderParams(); state.actionLabel = 'Kilitler kaldırıldı'; update(); },
        timeout: 9000,
      });
    }
  }
  $('#lid-mat-mode').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lidmode]');
    if (!btn) return;
    if (btn.dataset.lidmode === 'same') { if (state.lidSel) setLidSel(null); return; }
    if (state.lidSel) return;
    // Varsayılan: aynı süreçte şeffaf/ışık geçiren bir malzeme varsa o (CNC'de PMMA), yoksa başka bir malzeme
    const proc = state.index.processes.find((p) => p.id === state.process);
    const pick = proc.materials.find((m) => m.id === 'pmma') || proc.materials.find((m) => m.id !== state.material) || proc.materials[0];
    setLidSel({ process: state.process, material: pick.id });
  });
  $('#lid-process-seg').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-process]');
    if (!btn || !state.lidSel || btn.dataset.process === state.lidSel.process) return;
    const proc = state.index.processes.find((p) => p.id === btn.dataset.process);
    setLidSel({ process: proc.id, material: defaultMaterialId(proc) });
  });
  /** Kapak malzemesi (Temel çipleri, "Diğer malzemeler" ve Gelişmiş'teki tam liste aynı yoldan) */
  async function chooseLidMaterial(id) {
    if (!id || !state.lidSel || id === state.lidSel.material) return;
    await setLidSel({ ...state.lidSel, material: id });
  }
  $('#lid-material-chips').addEventListener('click', (e) => { const b = e.target.closest('[data-material]'); if (b) chooseLidMaterial(b.dataset.material); });
  $('#lid-mat-common').addEventListener('click', (e) => { const b = e.target.closest('[data-material]'); if (b) chooseLidMaterial(b.dataset.material); });
  // "Diğer malzemeler"den seçilen kapak malzemesi yaygınların sonuna geçer: odak oradaki çipine taşınır
  $('#lid-mat-more-body').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-material]');
    if (!b) return;
    const id = b.dataset.material;
    await chooseLidMaterial(id);
    $(`#lid-mat-common [data-material="${CSS.escape(id)}"]`)?.focus();
  });

  const sealingLevel = () => (state.sealingIndex?.levels || []).find((l) => l.id === state.sealing) || null;
  const sealOn = () => !!state.sealing && state.sealing !== 'none';
  const designOptions = () => ({
    fasteners: state.fasteners,
    lidMode: state.lidMode,
    cornerAxis: state.cornerAxis,
    cornerSpec: state.cornerSpec,
    snapSpec: state.snapSpec,
    selectedHoles: state.selectedHoles,
    portOverrides: state.portOverrides,
    sealing: sealingLevel(),
    orings: state.oringIndex || null,
    plugs: state.plugIndex || null,
    mating: state.mating || null,
    mateOverrides: state.mateOverrides,
    tempMax: state.req?.tempMax ?? null,
    // V2.20: en düşük çalışma sıcaklığı; kurulum kilitleri (dış ölçü, montaj deliği koordinatları)
    tempMin: state.req?.tempMin ?? null,
    envelope: state.req?.envelope ?? null,
    mountHoles: state.req?.mountHoles ?? null,
    heatW: state.req?.heatW ?? null,
    toolbox: { types: toolboxTypes(), inserts: insertTypes(), washers: washerTypes(), nuts: nutTypes(), standoffs: standoffTypes(), panel: panelTypes(), materials: state.fmaterials?.materials || [], model: state.fmaterials?.model || null },
    screwSpec: state.screwSpec,
    insertSpec: state.insertSpec,
    panelParts: state.panelParts,
    fits: state.fits,
    tolerance: state.rules ? state.tolOverrides[state.rules.id] || null : null,
    lidRules: state.lidSel ? state.lidRules : null,
    lidTolerance: state.lidSel && state.lidRules ? state.tolOverrides[state.lidRules.id] || null : null,
    mount: state.mount,
    edgeHold: state.edgeHold,
    encloseOverrides: state.encloseOverrides,
    insertRoom: state.insertRoom,
    sideRoom: state.sideRoom,
    usageAll: state.usageAll ?? null,
    // Yalnızca CNC (gövde ya da ayrı kapak) varken; süreç değişince saklanan değer başka sürece uygulanmaz
    toolDiameter: usesCnc() ? state.toolDiameter : null,
    // RF geçirgen kapak önerisi (RF-METAL-BODY düzeltmesi): yalnız iletken gövdede ve kapak malzemesi seçilmemişken
    rfLid: (() => { const c = rfLidPick(); return c ? { id: c.id, label: c.label } : null; })(),
  });
  /** Kartın anten bölgesi: RF kurallarıyla aynı ölçüt (design.js rfZoneParts: anten adlı parça, yoksa RF modülü) */
  const rfZone = () => rfZoneParts(state.analysis?.parts || []);
  /**
   * RF geçirgen kapak adayı (V2.11, korpus): iletken gövdede kullanıcı kapak malzemesi seçmediyse gövdenin sürecinde
   * RF_LID_ORDER sırasıyla ilk bulunan katkısız plastik. { id: kural kimliği (süreç/malzeme), file, label, process, material } ya da null
   */
  function rfLidPick() {
    if (state.lidSel || !state.rules || !isRfConductive(state.rules)) return null;
    const proc = state.index?.processes.find((p) => p.id === state.rules.process);
    for (const id of RF_LID_ORDER) {
      const m = proc?.materials.find((x) => x.id === id);
      if (m) return { id: `${proc.id}/${m.id}`, file: m.file, label: m.label || m.id, process: proc.id, material: m.id };
    }
    return null;
  }
  /** CNC süreci (gövde ya da ayrı kapak) var mı; freze takım çapı alanı yalnızca o zaman gösterilir */
  const usesCnc = () => state.rules?.process === 'cnc' || !!(state.lidSel && state.lidRules?.process === 'cnc');
  /** Kural dosyasındaki takım çapı (gövde CNC ise gövdenin, değilse CNC kapağın); CNC yoksa null */
  const ruleToolD = () => {
    const R = state.rules?.process === 'cnc' ? state.rules : state.lidSel && state.lidRules?.process === 'cnc' ? state.lidRules : null;
    const v = Number(R?.process_params?.tool_diameter);
    return R ? (Number.isFinite(v) && v > 0 ? v : 3) : null;
  };
  const validToolD = (v) => Number.isFinite(v) && v >= TOOL_LIMITS[0] - 1e-9 && v <= TOOL_LIMITS[1] + 1e-9;
  /** Kilitli (kullanıcının yazdığı) değer sayısı: parametre kilitleri + elle yazılmış takım çapı */
  const lockCount = () => state.locks.size + (state.toolDiameter !== null && usesCnc() ? 1 : 0);
  /** Tüm kilitler kaldırılır: parametreler ve takım çapı yeniden otomatik (kural değeri) */
  const clearLocks = () => { state.locks = new Set(); state.toolDiameter = null; };
  // Kilitsiz varsayılanlar: kural dosyası + tasarım döngüsünün otomatik düzeltmeleri (dfm/loop.js; sonuçlar önbellekte)
  const currentDefaults = () => defaultParams(state.analysis, state.rules, designOptions());
  /** Kullanıcının yazdığı (kilitli) parametreler */
  const lockedParams = () => {
    const out = {};
    for (const key of state.locks) if (state.params && key in state.params) out[key] = state.params[key];
    return out;
  };
  /** Tasarım döngüsü: üret → incele → güvenli düzeltmeleri uygula → yeniden incele (kilitli değerler korunur) */
  const runLoop = () => runDesignLoop(state.analysis, state.rules, { userParams: lockedParams(), waivers: state.waivers, maxIter: 8 }, designOptions());

  /** Seçim değişince kilitsiz parametreler döngünün yeni sonucuna çekilir */
  function refreshAutoParams() {
    if (!state.analysis || !state.rules || !state.params) return;
    const next = runLoop().params;
    for (const key of Object.keys(next)) if (!state.locks.has(key)) state.params[key] = next[key];
  }

  /** Süreç ya da malzeme değişti: kilitli kullanıcı değerleri korunur, kilitsizler yeni kural setinden gelir */
  async function applyRules(label = 'Malzeme') {
    const keep = lockedParams();
    try {
      await loadRules();
      await loadLidRules();
    } catch (err) {
      ui.alert(err.message);
      return;
    }
    state.params = { ...currentDefaults(), ...keep };
    renderSelectors();
    renderParams();
    state.actionLabel = `${label}: ${state.rules.label}`;
    update();
    const kept = Object.entries(keep).map(([k, v]) => `${PARAM_LABEL[k] || k} ${fx(v)} mm`);
    if (state.toolDiameter !== null && usesCnc()) kept.push(`${TOOL_LABEL} Ø${fx(state.toolDiameter)} mm`);
    if (kept.length) {
      ui.toast(`Kilitli değerler korundu: ${kept.join(', ')}.`, {
        action: 'Kilitleri kaldır',
        onAction: () => { clearLocks(); renderParams(); state.actionLabel = 'Kilitler kaldırıldı'; update(); },
        timeout: 9000,
      });
    }
  }

  /* ---------- Parametreler: Otomatik / Kilitli ---------- */

  function renderParams() {
    if (!state.rules || !state.params) return;
    // Odaktaki alan kaldırılırken tarayıcı blur/change olaylarını eşzamanlı yayar: bu sırada uygulama yapılmaz
    // (geri almada eski yazılan değer yeni durumun üstüne yeniden yazılmasın)
    state.paramsRendering = true;
    try { renderParamsHtml(); } finally { state.paramsRendering = false; }
    syncParamInputs();
  }
  function renderParamsHtml() {
    // Takım çapı kendi satırında (toolRowHtml); PARAM_FIELDS'e eklenirse iki kez çizilmez
    $('#params').innerHTML = PARAM_FIELDS.filter((fld) => fld.key !== TOOL_KEY).map((fld) => {
      const k = fld.key;
      return `
      <div class="param" data-key="${k}">
        <span class="p-lab"><label for="p-${k}">${esc(fld.label)}</label><span class="mode-badge" id="p-${k}-mode">Otomatik</span></span>
        <button type="button" class="lock-btn" data-lock="${k}" aria-pressed="false" aria-label="${esc(fld.label)} değerini kilitle" aria-describedby="p-${k}-mode">${UNLOCK_SVG}</button>
        <div class="input-wrap">
          <input id="p-${k}" data-key="${k}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"
            aria-describedby="p-${k}-hint p-${k}-msg" aria-invalid="false" value="${inputText(state.params[k])}">
          <span class="unit">mm</span>
        </div>
        <span class="hint" id="p-${k}-hint"></span>
        <span class="auto-note" id="p-${k}-auto" hidden></span>
        <span class="field-msg" id="p-${k}-msg"></span>
      </div>`;
    }).join('') + toolRowHtml();
  }

  /** Freze takım çapı satırı (yalnızca CNC): boş = kural değeri (yer tutucuda), yazılan değer kilitlenir */
  function toolRowHtml() {
    if (!usesCnc()) return '';
    const def = ruleToolD();
    return `
      <div class="param" data-tool-row>
        <span class="p-lab"><label for="p-tool">${TOOL_LABEL}</label><span class="mode-badge" id="p-tool-mode">Otomatik</span></span>
        <button type="button" class="lock-btn" data-tool-lock aria-pressed="false" aria-label="${TOOL_LABEL} değerini kilitle" aria-describedby="p-tool-mode">${UNLOCK_SVG}</button>
        <div class="input-wrap">
          <input id="p-tool" data-tool type="text" inputmode="decimal" autocomplete="off" spellcheck="false"
            aria-describedby="p-tool-hint p-tool-msg" aria-invalid="false" value="${state.toolDiameter !== null ? inputText(state.toolDiameter) : ''}" placeholder="${inputText(def)}">
          <span class="unit">mm</span>
        </div>
        <span class="hint" id="p-tool-hint"></span>
        <span class="auto-note" id="p-tool-auto" hidden></span>
        <span class="field-msg" id="p-tool-msg"></span>
      </div>`;
  }

  /** Takım çapı alanı doğrulaması: boş → kural değeri (v null); geçersiz ya da 0,5–12 mm dışı → uygulanmaz */
  function validateTool(input) {
    const msg = document.getElementById('p-tool-msg');
    const raw = String(input.value).trim();
    const v = raw === '' ? null : parseInput(raw);
    let err = '';
    if (v !== null && !Number.isFinite(v)) err = 'Sayı girilmeli (ör. 3); değer uygulanmadı.';
    else if (v !== null && !validToolD(v)) err = `Takım çapı ${fx(TOOL_LIMITS[0])}–${fx(TOOL_LIMITS[1])} mm arasında olmalı; değer uygulanmadı.`;
    input.setAttribute('aria-invalid', String(!!err));
    if (msg) { msg.className = `field-msg${err ? ' error' : ''}`; msg.textContent = err; }
    return err ? { ok: false } : { ok: true, v };
  }

  function commitTool(input) {
    clearTimeout(state.commitTimer);
    // Yeniden çizimde kaldırılan (ör. geri almada) odaktaki alanın blur/change olayı eski değeri yeniden yazmasın
    if (state.paramsRendering || !input.isConnected) return;
    const r = validateTool(input);
    if (!r.ok) return;
    const cur = state.toolDiameter;
    if ((r.v === null && cur === null) || (r.v !== null && cur !== null && Math.abs(r.v - cur) < 1e-9)) return;
    state.toolDiameter = r.v === null ? null : Math.round(r.v * 100) / 100;
    state.actionLabel = r.v === null ? `${TOOL_LABEL}: kural değeri` : `${TOOL_LABEL} Ø${fx(r.v)} mm`;
    update();
  }

  /** Takım çapı satırını durumla eşitle (CNC değilse satır yoktur; süreç değişince satır yeniden çizilir) */
  function syncToolRow() {
    const row = document.querySelector('.param[data-tool-row]');
    if (!!row !== usesCnc()) { renderParams(); return; }
    if (!row) return;
    const input = row.querySelector('input');
    const locked = state.toolDiameter !== null;
    const def = ruleToolD();
    input.placeholder = inputText(def);
    if (document.activeElement !== input && input.getAttribute('aria-invalid') !== 'true') {
      input.value = locked ? inputText(state.toolDiameter) : '';
      validateTool(input);
    }
    input.classList.toggle('locked', locked);
    const btn = row.querySelector('.lock-btn');
    btn.setAttribute('aria-pressed', String(locked));
    btn.innerHTML = locked ? LOCK_SVG : UNLOCK_SVG;
    btn.title = locked ? 'Kilitli: kilidi kaldırınca kural değerine döner' : 'Otomatik (kural değeri): kilitlenirse bu değer sabit kalır';
    const badge = row.querySelector('.mode-badge');
    badge.textContent = locked ? 'Kilitli' : 'Otomatik';
    badge.classList.toggle('locked', locked);
    // İpucu CNC işlenen parçaya göre: gövde CNC ise kavite, port ve somun cebi; yalnız kapak CNC ise kapak dili ve boruları
    const maxR = (state.rules?.process === 'cnc' ? state.rules : state.lidRules)?.process_params?.max_depth_ratio || 4;
    row.querySelector('.hint').textContent = state.rules?.process === 'cnc'
      ? `Boş: kural değeri Ø${fx(def)} mm. Kavite köşelerini ve cepleri bitiren parmak frezenin çapı yazılır: iç köşe radyüsü (en az takım yarıçapı + 0,1 mm, önerilen 1,3 × takım yarıçapı), port açıklığı köşeleri, somun cebi köşe boşaltması ve cep derinliği (≤ ${fx(maxR)} × Ø) buna göre denetlenir; çok küçük freze derinlik uyarısı ya da hatası verir.`
      : `Boş: kural değeri Ø${fx(def)} mm. Kapağı işleyen parmak frezenin çapı yazılır: kapak dili ve borularının işleme derinliği (≤ ${fx(maxR)} × Ø) buna göre denetlenir.`;
    const note = row.querySelector('.auto-note');
    // Freze önerisi birincil düzeltme ya da seçenek (fixes[]) olabilir; katı model sonrası bulgular da (birleşik inceleme) sayılır
    const toolFixOf = (fd) => fixList(fd).find((x) => x.key === TOOL_KEY && Number.isFinite(Number(x.value)));
    const want = (state.review?.findings || state.loop?.findings || []).filter((fd) => !fd.waived && (fd.level === 'error' || fd.level === 'warn') && toolFixOf(fd));
    const text = want.length
      ? `${locked ? 'Kilitli değer: ' : ''}kural önerisi Ø${fx(Math.min(...want.map((fd) => Number(toolFixOf(fd).value))))} mm${locked ? ' uygulanmadı' : ''} (${[...new Set(want.map((fd) => fd.rule))].join(', ')})`
      : '';
    note.hidden = !text;
    note.textContent = text;
  }

  /** Alanları durumla eşitle (odaktaki alanın yazılan değerine dokunulmaz) */
  function syncParamInputs() {
    if (!state.rules || !state.params || !state.analysis) return;
    const defaults = currentDefaults();
    const loop = state.loop;
    for (const fld of PARAM_FIELDS) {
      const k = fld.key;
      const row = document.querySelector(`.param[data-key="${k}"]`);
      if (!row) continue;
      const input = row.querySelector('input');
      const locked = state.locks.has(k);
      if (document.activeElement !== input && input.getAttribute('aria-invalid') !== 'true') {
        // Değer dışarıdan değişti (döngü, düzeltme, geri alma): alan ve iletisi yeniden doğrulanır
        input.value = inputText(state.params[k]);
        validateParam(input);
      }
      input.classList.toggle('locked', locked);
      const btn = row.querySelector('.lock-btn');
      btn.setAttribute('aria-pressed', String(locked));
      btn.innerHTML = locked ? LOCK_SVG : UNLOCK_SVG;
      btn.title = locked ? 'Kilitli: kilidi kaldırınca değer yeniden otomatik olur' : 'Otomatik: kilitlenirse döngü bu değeri değiştirmez';
      const badge = row.querySelector('.mode-badge');
      badge.textContent = locked ? 'Kilitli' : 'Otomatik';
      badge.classList.toggle('locked', locked);
      // CNC iç köşe ipucu seçili freze çapına göre (boş: kural dosyası)
      row.querySelector('.hint').textContent = paramHint(k, state.rules, state.analysis, defaults, usesCnc() ? state.toolDiameter : null);
      const note = row.querySelector('.auto-note');
      let text = '';
      if (!locked && loop) {
        const ch = loop.changes.filter((c) => c.key === k);
        if (ch.length) text = `İnceleme döngüsü: ${fx(ch[0].from)} → ${fx(ch[ch.length - 1].to)} mm (${[...new Set(ch.map((c) => c.rule))].join(', ')})`;
      } else if (locked && loop) {
        const want = loop.findings.filter((fd) => !fd.waived && (fd.level === 'error' || fd.level === 'warn') && fd.fix && fd.fix.key === k && typeof fd.fix.value === 'number');
        if (want.length) text = `Kilitli değer: kural önerisi ${fx(Math.max(...want.map((fd) => fd.fix.value)))} mm uygulanmadı (${[...new Set(want.map((fd) => fd.rule))].join(', ')})`;
      }
      note.hidden = !text;
      note.textContent = text;
    }
    syncToolRow();
    const n = lockCount();
    $('#params-lock-sum').textContent = n ? `${n} kilitli parametre` : 'tüm parametreler otomatik';
    $('#params-reset').disabled = !n;
  }

  /** Alan doğrulaması: geçersiz ya da aralık dışı değer uygulanmaz */
  function validateParam(input) {
    const k = input.dataset.key;
    const fld = PARAM_FIELDS.find((x) => x.key === k);
    const msg = document.getElementById(`p-${k}-msg`);
    const v = parseInput(input.value);
    const [lo, hi] = PARAM_LIMITS[k] || [0, 1000];
    let err = '';
    if (!Number.isFinite(v)) err = 'Sayı girilmeli (ör. 2,4); değer uygulanmadı.';
    else if (v < lo || v > hi) err = `İzin verilen aralık ${fx(lo)}–${fx(hi)} mm; değer uygulanmadı.`;
    input.setAttribute('aria-invalid', String(!!err));
    if (err) { msg.className = 'field-msg error'; msg.textContent = err; return null; }
    let warn = '';
    if (k === 'wall' && state.rules && v < state.rules.min_wall - 1e-9) warn = `${state.rules.label} için en az et ${fx(state.rules.min_wall)} mm: tasarım hata verir.`;
    msg.className = 'field-msg warn';
    msg.textContent = warn;
    void fld;
    return v;
  }

  function commitParam(input) {
    clearTimeout(state.commitTimer);
    if (state.paramsRendering || !input.isConnected) return; // yeniden çizimde kaldırılan alanın blur/change olayı
    const v = validateParam(input);
    if (v === null) return;
    const k = input.dataset.key;
    // Değer değişmediyse hiçbir şey yapılmaz: otomatik alan yalnızca farklı bir değer yazılınca (ya da kilit düğmesiyle) kilitlenir
    // (otomatik değer alanda iki ondalığa yuvarlı görünür; görünen değer aynen onaylanırsa da değişiklik sayılmaz)
    if (Math.abs(state.params[k] - v) < 1e-9 || (!state.locks.has(k) && inputText(v) === inputText(state.params[k]))) return;
    state.params[k] = v;
    state.locks.add(k); // yazılan değer kilitlenir: döngü değiştirmez
    state.actionLabel = `${PARAM_LABEL[k]} ${fx(v)} mm`;
    update();
  }

  /* Freze takım çapı alanı: Enter, odaktan çıkış ya da 0,7 s bekleme uygular; Esc vazgeçer; ↑/↓ 0,5 mm (Shift: 1 mm) */
  $('#params').addEventListener('input', (e) => {
    const input = e.target.closest('input[data-tool]');
    if (!input) return;
    clearTimeout(state.commitTimer);
    if (validateTool(input).ok) state.commitTimer = setTimeout(() => commitTool(input), COMMIT_MS);
  });
  $('#params').addEventListener('change', (e) => {
    const input = e.target.closest('input[data-tool]');
    if (input) commitTool(input);
  });
  $('#params').addEventListener('keydown', (e) => {
    const input = e.target.closest('input[data-tool]');
    if (!input) return;
    if (e.key === 'Enter') { e.preventDefault(); commitTool(input); return; }
    if (e.key === 'Escape') {
      clearTimeout(state.commitTimer);
      state.commitTimer = null;
      input.value = state.toolDiameter !== null ? inputText(state.toolDiameter) : '';
      validateTool(input);
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const cur = String(input.value).trim() === '' ? ruleToolD() : parseInput(input.value);
      if (!Number.isFinite(cur)) return;
      e.preventDefault();
      const step = (e.shiftKey ? 1 : 0.5) * (e.key === 'ArrowUp' ? 1 : -1);
      input.value = inputText(Math.min(TOOL_LIMITS[1], Math.max(TOOL_LIMITS[0], Math.round((cur + step) * 100) / 100)));
      clearTimeout(state.commitTimer);
      if (validateTool(input).ok) state.commitTimer = setTimeout(() => commitTool(input), COMMIT_MS);
    }
  });
  $('#params').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tool-lock]');
    if (!btn) return;
    if (state.toolDiameter !== null) {
      state.toolDiameter = null;
      state.actionLabel = `${TOOL_LABEL} otomatiğe döndü`;
    } else {
      const input = document.getElementById('p-tool');
      const r = input ? validateTool(input) : { ok: true, v: null };
      if (!r.ok) return;
      state.toolDiameter = r.v ?? ruleToolD();
      state.actionLabel = `${TOOL_LABEL} kilitlendi`;
    }
    update();
  });

  $('#params').addEventListener('input', (e) => {
    const input = e.target.closest('input[data-key]');
    if (!input) return;
    clearTimeout(state.commitTimer);
    if (validateParam(input) !== null) state.commitTimer = setTimeout(() => commitParam(input), COMMIT_MS);
  });
  $('#params').addEventListener('change', (e) => {
    const input = e.target.closest('input[data-key]');
    if (input) commitParam(input);
  });
  $('#params').addEventListener('keydown', (e) => {
    const input = e.target.closest('input[data-key]');
    if (!input) return;
    if (e.key === 'Enter') { e.preventDefault(); commitParam(input); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const fld = PARAM_FIELDS.find((x) => x.key === input.dataset.key);
      const cur = parseInput(input.value);
      if (!Number.isFinite(cur)) return;
      e.preventDefault();
      const step = (fld?.step || 0.1) * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
      input.value = inputText(Math.max(0, Math.round((cur + step) * 100) / 100));
      clearTimeout(state.commitTimer);
      if (validateParam(input) !== null) state.commitTimer = setTimeout(() => commitParam(input), COMMIT_MS);
    }
    if (e.key === 'Escape') {
      // Yazmaktan vazgeçildi: bekleyen uygulama iptal edilir, alan son uygulanan değere döner (kilit değişmez)
      clearTimeout(state.commitTimer);
      state.commitTimer = null;
      input.value = inputText(state.params[input.dataset.key]);
      validateParam(input);
    }
  });
  $('#params').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lock]');
    if (!btn) return;
    const k = btn.dataset.lock;
    if (state.locks.has(k)) {
      state.locks.delete(k);
      state.actionLabel = `${PARAM_LABEL[k]} otomatiğe döndü`;
    } else {
      const input = document.getElementById(`p-${k}`);
      const v = input ? validateParam(input) : state.params[k];
      if (v === null) return;
      state.params[k] = v;
      state.locks.add(k);
      state.actionLabel = `${PARAM_LABEL[k]} kilitlendi`;
    }
    update();
  });
  $('#params-reset').addEventListener('click', () => {
    if (!state.rules || !lockCount()) return;
    clearLocks();
    state.actionLabel = 'Tüm kilitler kaldırıldı';
    update();
    toastUndo('Tüm kilitler kaldırıldı; parametreler yeniden otomatik.');
  });

  /* ---------- Düzeltmeler (bulgu "Uygula") ---------- */

  /** Bulgunun önerdiği düzeltmeyi uygula. Sayısal öneriler değeri uygular ve anahtarı kilitler (kullanıcı kararı). */
  function applyFix(key, value, fix = null) {
    if (!state.params) return false;
    if (key === 'screwType') { setScrewSpec({ ...state.screwSpec, type: value, length: 'auto' }); return true; }
    if (key === 'screwSize') { setScrewSpec({ ...state.screwSpec, size: value, length: 'auto' }); return true; }
    if (key === 'screwLength') { setScrewSpec({ ...state.screwSpec, length: Number(value) }); return true; }
    if (key === 'insertType') { setToolboxSpec(state.screwSpec, { ...state.insertSpec, type: value, variant: 'auto' }); return true; }
    if (key === 'nutType') { setToolboxSpec(state.screwSpec, { ...state.insertSpec, type: 'nut', nut: value }); return true; }
    if (key === 'standoffType') { setToolboxSpec(state.screwSpec, { ...state.insertSpec, type: 'standoff', standoff: value }); return true; }
    if (key === 'washer') { setScrewSpec({ ...state.screwSpec, washer: value }); return true; }
    if (key === 'screwMaterial') { setScrewSpec({ ...state.screwSpec, material: value }); return true; }
    if (key === 'material') {
      const proc = state.index.processes.find((p) => p.id === state.process);
      if (!proc?.materials.some((m) => m.id === value)) return false;
      if (value === state.material) return true;
      state.material = value;
      return applyRules('Malzeme').then(() => true);
    }
    if (key === 'lidMaterial') {
      if (!state.lidSel) return false;
      const proc = state.index.processes.find((p) => p.id === state.lidSel.process);
      if (!proc?.materials.some((m) => m.id === value)) return false;
      return setLidSel({ ...state.lidSel, material: value }).then(() => true);
    }
    if (key === 'lidSel') {
      // RF geçirgen kapak (RF-METAL-BODY): değer "süreç/malzeme"
      const [pid, mid] = String(value).split('/');
      const proc = state.index.processes.find((p) => p.id === pid);
      if (!proc?.materials.some((m) => m.id === mid)) return false;
      return setLidSel({ process: pid, material: mid }).then(() => true);
    }
    if (key === 'lidMode') { state.lidMode = value; renderFastening(); refreshAutoParams(); update(); return true; }
    if (key === 'snapRelease' || key === 'snapCount') {
      const next = key === 'snapRelease' ? { release: value } : { count: value === 'auto' ? 'auto' : Number(value) };
      state.snapSpec = normalizeSnapSpec({ ...state.snapSpec, ...next });
      renderFastening(); update(); return true;
    }
    if (key === 'cornerAxis') { state.cornerAxis = value; refreshAutoParams(); update(); return true; }
    if (key === 'panelAdd') {
      const t = panelTypes().find((x) => x.id === value);
      if (!t) return false;
      changePanel(() => {
        if (['lightpipe', 'foot'].includes(t.kind) && state.panelParts.some((x) => x.type === t.id)) return;
        // Işık borusu türünden bağımsız tek (V2.20): başka türde boru varsa türü değişir
        const lpOld = t.kind === 'lightpipe' ? state.panelParts.find((x) => panelTypes().find((y) => y.id === x.type)?.kind === 'lightpipe') : null;
        if (lpOld) {
          state.panelParts = state.panelParts.map((x) => (x === lpOld ? { ...x, type: t.id, size: t.defaultSize || (t.sizes ? Object.keys(t.sizes)[0] : null) } : x));
          return;
        }
        state.panelParts = [...state.panelParts, { uid: newPanelUid(), type: t.id, size: t.defaultSize || (t.sizes ? Object.keys(t.sizes)[0] : null), face: null, u: null, v: null, custom: t.kind === 'custom' ? { ...t.custom } : undefined }];
      });
      return true;
    }
    // Panel parçasının tipini değiştir (V2.20; ör. IP'de sıkı geçme ışık borusu → contalı ışık borusu): "uid:tip"
    if (key === 'panelSwap') {
      const [uid, typeId] = String(value).split(':');
      const t = panelTypes().find((x) => x.id === typeId);
      if (!t || !state.panelParts.some((x) => x.uid === uid)) return false;
      changePanel(() => {
        state.panelParts = state.panelParts.map((x) => (x.uid !== uid ? x
          : { ...x, type: t.id, size: t.defaultSize || (t.sizes ? Object.keys(t.sizes)[0] : null), custom: t.kind === 'custom' ? { ...t.custom } : undefined }));
      });
      return true;
    }
    if (key === 'fitLid') { setFit('lid', value); return true; }
    if (key === 'edgeHold') { setEdgeHold(value); return true; }
    if (key === 'holeOff') { state.selectedHoles.delete(Number(value)); renderFastening(); refreshAutoParams(); update(); return true; }
    if (key === 'mountAxis') { setMount({ axis: value }); return true; }
    if (key === 'mountType') { setMount({ type: value }); return true; }
    if (key === 'mountCount') { setMount({ count: Number(value) }); return true; }
    if (key === 'mountSize') { setMount({ size: value }); return true; }
    if (key === TOOL_KEY) {
      // Takım çapı önerisi: değer yazılır ve kilitlenir (kullanıcı kararı); null kural değerine döndürür; aralık dışı öneri uygulanmaz
      const v = value === null || value === '' ? null : Number(value);
      if (v !== null && !validToolD(v)) return false;
      state.toolDiameter = v === null ? null : Math.round(v * 100) / 100;
      // Freze ile birlikte gereken parametre (ör. yeni frezenin iç köşe radyüsü, design.js cutterFix): kilitli değer de
      // güncellenir (kilit korunur); kilitli değilse döngü kendisi yükseltir
      for (const [pk, pv] of Object.entries(fix?.with || {})) {
        if (AUTO_KEYS.includes(pk) && state.locks.has(pk) && Number.isFinite(Number(pv))) state.params[pk] = Number(pv);
      }
      update();
      return true;
    }
    if (key === 'setParam') {
      const [pk, pv] = String(value).split(':');
      if (!(pk in state.params) || !Number.isFinite(Number(pv))) return false;
      state.params[pk] = Number(pv);
      state.locks.add(pk);
      update();
      return true;
    }
    if (key === 'portStyle' || key === 'portEnable') {
      // Port açıklığı: "partId|kenar|stil" (çentik/pencere) ya da "partId|kenar" (açıklığı aç)
      const parts = String(value).split('|');
      const pkey = `${parts[0]}|${parts[1]}`;
      const ov = { ...(state.portOverrides.get(pkey) || {}) };
      if (key === 'portStyle') ov.style = parts[2];
      else ov.enabled = true;
      state.portOverrides = new Map(state.portOverrides);
      state.portOverrides.set(pkey, ov);
      update();
      return true;
    }
    if (key === 'portFace') {
      // Takma yönündeki yüz (PORT-MATE-DIR, V2.18): "pid|kenar|yüz". Kenardaki açma seçimi (ekleme, açma, kullanım) silinir;
      // duvarı geçen parçanın geçiş kesimi kalır. ±Z yüzü açılır (IP'de kullanım açık); yan yüzde o duvara açıklık eklenir ve
      // IP kullanımı taşınır
      const [pid, side, face] = String(value).split('|');
      if (!pid || !WALL_SIDES.includes(side) || !MATE_DIRS.includes(face) || face === side) return false;
      const wallKey = `${pid}|${side}`;
      const was = state.portOverrides.get(wallKey) || {};
      const next = new Map(state.portOverrides);
      const wov = { ...was };
      for (const k of ['add', 'enabled', 'usage', 'seal']) delete wov[k];
      if (Object.keys(wov).length) next.set(wallKey, wov); else next.delete(wallKey);
      const fkey = `${pid}|${face}`;
      const fov = { ...(next.get(fkey) || {}) };
      if (FACE_SIDES.includes(face)) {
        if (!(state.design?.facePorts || []).some((fp) => fp.key === fkey)) fov.add = true;
        fov.access = 'open';
        if (sealOn()) fov.usage = 'open';
      } else {
        if (!(state.design?.ports || []).some((p) => p.key === fkey)) fov.add = true;
        fov.enabled = true;
        if (sealOn() && USAGES.includes(was.usage)) fov.usage = was.usage;
      }
      next.set(fkey, fov);
      state.actionLabel = faceMoveText('face', wallKey, face);
      state.portOverrides = next;
      if (FACE_SIDES.includes(face)) state.portGroupOpen.set(face === '+Z' ? 'lid' : 'base', true);
      update();
      return true;
    }
    if (key === 'faceAccess' || key === 'faceStyle') {
      // Kapak/taban açıklığı (V2.18): faceAccess "pid|yüz|durum" (closed, plugged, open; IP'de kullanım karşılığı), faceStyle
      // "pid|yüz|stil" (edge: kenara açık, window: pencere)
      const [pid, face, v] = String(value).split('|');
      if (!pid || !FACE_SIDES.includes(face)) return false;
      if (key === 'faceAccess') {
        if (!FACE_ACCESS.includes(v) || (v === 'plugged' && face !== '+Z')) return false;
        setFaceAccess(`${pid}|${face}`, v);
      } else {
        if (v !== 'edge' && v !== 'window') return false;
        setPortOverride(`${pid}|${face}`, (ov) => { ov.style = v; }, v === 'edge' ? 'Kenara açık' : 'Pencere açıklık');
      }
      return true;
    }
    if (key === 'mateDir') {
      // Takma yönü seçimi (V2.18): "pid|yön"; boş yön seçimi siler (bulunan yön)
      const s = String(value);
      const at = s.indexOf('|');
      const pid = at < 0 ? s : s.slice(0, at);
      const dir = at < 0 ? '' : s.slice(at + 1);
      if (!pid || (dir && !MATE_DIRS.includes(dir))) return false;
      return setMateDir(pid, dir || null);
    }
    if (key === 'portUsage' || key === 'portGland') {
      // Port kullanımı "partId|kenar|kullanım" ya da rakor ölçüsü "partId|kenar|M16"; port anahtarı da '|' içerdiği için
      // değer son '|'den sonradır. Kullanım seçilince eski yol (seal) ve açık/kapalı (enabled) alanı silinir
      const s = String(value);
      const at = s.lastIndexOf('|');
      const v = s.slice(at + 1);
      if (at <= 0 || !v) return false;
      if (key === 'portUsage') {
        if (!USAGES.includes(v)) return false;
        setPortUsage(s.slice(0, at), v);
      } else {
        setPortOverride(s.slice(0, at), (ov) => { ov.glandSize = v; }, 'Rakor ölçüsü');
      }
      return true;
    }
    if (key === 'portPlug') {
      // Açıklık karşı fişin zarf tablosuna göre (plugs.json); anahtar "partId|kenar"
      if (!String(value).includes('|')) return false;
      setPortOverride(String(value), (ov) => { ov.plug = 'table'; }, 'Açıklık fiş zarfına göre');
      return true;
    }
    if (key === 'portEnclose') {
      // Taşan parça kutunun içine alınır (kavite büyür, açıklık açılmaz); değer parça kimliği
      if (!Number.isFinite(Number(value))) return false;
      setEnclose(Number(value), true);
      return true;
    }
    if (key === 'insertRoom' || key === 'sideRoom') {
      // Kaydırma payı (insertRoom: karşı duvar uzatılır, kart kaydırılarak takılır) ya da kenar payı (sideRoom, V2.11: port
      // kapağı, rakor ya da duvara bağlı metal için kavite o kenarda uzar). Değer "kenar|mm", mm o kenarın toplam uzaması
      const [side, mmS] = String(value).split('|');
      const mm = Math.round(Number(mmS) * 10) / 10;
      const SIDES = ['-X', '+X', '-Y', '+Y'];
      if (!SIDES.includes(side) || !(mm > 0)) return false;
      // with { kenar: mm }: birlikte açılan öbür kenarlar (iki uçtan taşan port kapağı, IP-COVER-FIT)
      const also = key === 'sideRoom' ? Object.entries(fix?.with || {}).map(([s, v]) => [s, Math.round(Number(v) * 10) / 10])
        .filter(([s, v]) => SIDES.includes(s) && v > 0) : [];
      if (key === 'insertRoom') state.insertRoom = { ...state.insertRoom, [side]: mm };
      else state.sideRoom = { ...state.sideRoom, [side]: mm, ...Object.fromEntries(also) };
      if (state.rules && state.analysis) refreshAutoParams();
      state.actionLabel = key === 'insertRoom' ? `${side} duvarı kaydırma payı için ${fx(mm)} mm uzatıldı`
        : `${[[side, mm], ...also].map(([s, v]) => `${s} kenarı ${fx(v)} mm`).join(', ')} uzatıldı`;
      update();
      return true;
    }
    if (key === 'panelAuto') {
      const [uid, mode] = String(value).split(':');
      changePanel(() => {
        state.panelParts = state.panelParts.map((x) => (x.uid === uid ? { ...x, u: null, v: null, face: mode === 'all' ? null : x.face } : x));
      });
      return true;
    }
    if (!AUTO_KEYS.includes(key) || !Number.isFinite(Number(value))) return false;
    // Sayısal öneri: değer uygulanır ve kilitlenir (döngü bu değeri korur, diğerlerini yeniden yakınsatır)
    state.params[key] = Number(value);
    state.locks.add(key);
    update();
    return true;
  }

  /* ---------- Anında tasarım (dfm/instant.js) ---------- */

  /** Kartın montaj deliklerinin indeksleri (analiz sırası; "Delik k" numarası bu sıradadır) */
  const mountHoleIdx = () => (state.analysis?.holes || []).map((h, i) => (h.mount ? i : -1)).filter((i) => i >= 0);
  /** Kullanıcının port girdileri (ek pay, fiş gövdesi, elle port, açık/kapalı, sızdırmazlık yolu) korunur; çentik/pencere ve
   * fiş zarfına göre büyütme (plug) seçimi aramaya kalır */
  const basePortEntries = () => [...state.portOverrides.entries()]
    .map(([k, v]) => { const { style, plug, ...rest } = v || {}; return [k, rest]; })
    .filter(([, v]) => Object.keys(v).length);
  /** Açık (muaf olmayan) hata ve uyarılar: son inceleme (katı model güncelse onun bulguları da) */
  const openFindings = () => (state.review?.findings || []).filter((fd) => !fd.waived && (fd.level === 'error' || fd.level === 'warn'));

  /**
   * Aramanın girdisi. Gereksinimler sabittir: süreç, malzeme, kapak malzemesi, IP, kutunun sabitlenmesi, panel elemanları,
   * toleranslar, kilitli ölçüler, muafiyetler, elle yazılmış freze çapı ve port girdileri. Kararlar varsayılandan aranır.
   */
  function instantContext() {
    const toolFixed = usesCnc() && state.toolDiameter !== null;
    // RF geçirgen kapak adayı: kural dosyası runInstantDesign'da önceden yüklenir (arama eşzamanlı çalışır)
    const rl = rfLidPick();
    const rlRules = rl ? state.rulesCache.get(rl.file) || null : null;
    return {
      analysis: state.analysis, rules: state.rules, options: designOptions(), userLocks: lockedParams(), waivers: state.waivers,
      mountHoles: mountHoleIdx(), basePorts: basePortEntries(), cnc: usesCnc(), toolFixed,
      toolDiameter: toolFixed ? state.toolDiameter : null, ruleTool: ruleToolD(),
      normalizeScrew: normalizeSpec, validTool: validToolD, recess: state.screwSpec?.recess || null,
      lidFixed: !!state.lidSel, lidChoices: rl && rlRules ? { [rl.id]: rlRules } : {},
    };
  }

  /** Anında tasarım düğmesinin girdileri (steps.js instantButton): tasarım hazır, kart hazırlanıyor, arama sürüyor, bekleyen basış */
  const instantFlags = (running = state.instantBusy) => ({
    ready: hasDesign() && !!state.design, preparing: state.preparing, running, queued: state.instantQueued,
  });

  /**
   * Anında tasarım düğmeleri: sürerken ya da bekleyen basışta etiket "Tasarlanıyor…" (bitince data-label); meşgulken
   * aria-disabled, odak düğmede kalır. Kart hazırlanırken düğme açıktır (basış bekletilir).
   */
  function setInstantBusy(busy) {
    const st = instantButton(instantFlags(busy));
    document.querySelectorAll('[data-instant]').forEach((b) => {
      b.disabled = st.disabled;
      b.setAttribute('aria-disabled', String(st.busy));
      b.setAttribute('aria-busy', String(st.busy));
      const lbl = b.querySelector('.btn-label') || b;
      if (!b.dataset.label) b.dataset.label = lbl.textContent;
      const text = st.label || b.dataset.label;
      if (lbl.textContent !== text) lbl.textContent = text;
    });
  }

  /** Kart hazırlanırken basılan "Kutuyu tasarla": tasarım hazır olunca bir kez çalışır (bu arada yeni kart yüklendiyse çalışmaz) */
  function runQueuedInstant() {
    if (!state.instantQueued) return;
    state.instantQueued = false;
    setInstantBusy(state.instantBusy);
    runInstantDesign();
  }

  /**
   * Anında tasarım: kararları arar, en iyisini tek geri alma adımıyla uygular ve özetini gösterir. Arama ana iş parçacığında
   * küçük parçalarla yürür (arayüz donmaz); arama sürerken tasarım değişirse sonuç uygulanmaz.
   */
  async function runInstantDesign({ quiet = false } = {}) {
    if (state.instantBusy || !hasDesign() || !state.design) return null;
    if (state.design.error) { ui.alert(`Anında tasarım çalışamaz: ${state.design.error}`); return null; }
    const before = snap();
    state.instantBusy = true;
    setInstantBusy(true);
    const t0 = performance.now();
    let last = t0;
    let res = null;
    let ictx = null;
    try {
      ui.progress('Anında tasarım: kararlar aranıyor…');
      // RF geçirgen kapak adayının kural dosyası (önbellekte değilse; yüklenemezse aday sunulmaz)
      const rl = rfLidPick();
      if (rl) await rulesFile(rl.file).catch(() => null);
      await new Promise((r) => setTimeout(r, 0));
      ictx = instantContext();
      res = await runInstant(ictx, {
        budget: INSTANT_BUDGET,
        tick: async (n, total) => {
          const now = performance.now();
          if (now - last < 40) return;
          last = now;
          ui.progress(`Anında tasarım: ${n}/${total} aday değerlendirildi…`);
          await new Promise((r) => setTimeout(r, 0));
        },
      });
    } catch (err) {
      console.error(err);
      ui.alert(`Anında tasarım tamamlanamadı: ${err.message}`);
      return null;
    } finally {
      state.instantBusy = false;
      ui.progress(null);
      setInstantBusy(false);
    }
    if (snap() !== before) {
      ui.toast('Anında tasarım uygulanmadı: arama sürerken tasarım değişti; yeniden deneyin.');
      return null;
    }
    state.instantRan = true; // applyInstant yeniden çizer: şerit o çizimde kalkar
    applyInstant(res, Math.round(performance.now() - t0), before, ictx);
    // Başarıda 3. adım açılır ve başlığına odaklanılır; hata yolunda 2. adımda kalınır (uyarı yukarıda)
    if (!quiet) ui.selectStep('kutu', { focus: true });
    return res;
  }

  /**
   * Arama sonucunu uygula: kararlar tek adımda (Ctrl+Z ile geri alınır); kilitli değerler ve gereksinimler korunur.
   * ictx: aramanın girdisi; kullanıcının seçtiği port kullanımları (uygulamadan önceki port girdileri ve senaryo) kalan
   * bulgunun nedeni için saklanır (uygulamadan sonra aramanın seçtiği kullanımlar da port girdisine yazılır)
   */
  function applyInstant(res, ms, before, ictx = null) {
    const s = res.spec;
    state.lidMode = s.lidMode;
    state.cornerAxis = s.cornerAxis;
    state.cornerSpec = null;
    state.snapSpec = normalizeSnapSpec(s.snap);
    state.selectedHoles = new Set(s.holes);
    state.portOverrides = new Map([...instantPorts({ basePorts: basePortEntries() }, s)].filter(([, v]) => Object.keys(v).length));
    // Aramanın içeri aldığı parçalar (portEnclose) kullanıcının seçiminin üstüne
    state.encloseOverrides = instantEnclose({ options: { encloseOverrides: state.encloseOverrides } }, s);
    // Aramanın açtığı kaydırma payı (insertRoom) ve kenar payı (sideRoom) kullanıcının seçiminin üstüne
    state.insertRoom = { ...state.insertRoom, ...(s.room || {}) };
    state.sideRoom = { ...state.sideRoom, ...(s.sroom || {}) };
    state.screwSpec = normalizeSpec(s.screw) || state.screwSpec;
    state.insertSpec = { ...s.insert };
    state.fits = { ...state.fits, lid: s.fitLid };
    state.edgeHold = s.edgeHold;
    // Sabitleme kararları (null = seçim korunur): kulak duvarı, sayısı ve montaj vidası tek geri alma adımında
    if (s.mountAxis || s.mountCount != null || s.mountSize != null) {
      state.mount = {
        ...state.mount,
        ...(s.mountAxis ? { axis: s.mountAxis } : {}),
        ...(s.mountCount != null ? { count: s.mountCount } : {}),
        ...(s.mountSize != null ? { size: s.mountSize } : {}),
      };
    }
    // RF geçirgen kapak (lidSel): aramanın ön yüklediği kural dosyası; kapak seçicisi yeniden çizilir
    const lidPick = s.lid && !state.lidSel ? rfLidPick() : null;
    if (lidPick && lidPick.id === s.lid && state.rulesCache.get(lidPick.file)) {
      state.lidSel = { process: lidPick.process, material: lidPick.material };
      state.lidRules = state.rulesCache.get(lidPick.file);
      renderSelectors();
    }
    if (usesCnc() && state.toolDiameter === null) state.toolDiameter = s.tool;
    for (const [k, v] of Object.entries(s.locks)) { state.params[k] = v; state.locks.add(k); }
    renderFastening();
    renderParams();
    state.actionLabel = 'Anında tasarım';
    update();
    state.instant = {
      res, ms, snap: state.hist.present,
      keep: { basePorts: ictx?.basePorts || [], options: { usageAll: ictx?.options?.usageAll ?? null } },
    };
    renderInstantReport();
    const n = res.decisions.reduce((a, d) => a + d.moves.length, 0);
    const open = openFindings();
    const nE = open.filter((fd) => fd.level === 'error').length;
    const left = open.length ? `${nE ? `${nE} hata, ` : ''}${open.length - nE} uyarı kaldı` : 'hata ve uyarı kalmadı';
    if (state.hist.present === before) ui.toast(`Anında tasarım: mevcut kararlar zaten en iyisi; ${left}.`);
    else toastUndo(`Anında tasarım: ${n} karar uygulandı; ${left}.`);
    ui.announce(`Anında tasarım tamamlandı: ${n} karar, ${left}.`);
  }

  /** Arama kararının okunur adı */
  function describeMove(m) {
    const v = m.value;
    const portName = (key) => portNameOf(key);
    switch (m.key) {
      case 'holeOff': {
        const i = Number(v);
        const h = state.analysis?.holes?.[i];
        return `Delik ${mountHoleIdx().indexOf(i) + 1}${h ? ` (${f2(h.x)}; ${f2(h.y)})` : ''} kullanılmadı`;
      }
      case 'lidMode': return `Kapak bağlantısı: ${LID_MODES.find((x) => x.id === v)?.label || v}`;
      case 'cornerAxis': return `Köşe payı ekseni: ${String(v).toUpperCase()}`;
      case 'snapRelease': return `Kanca tipi: ${SNAP_RELEASE[v]?.label || v}`;
      case 'snapCount': return `Kanca sayısı: ${v === 'auto' ? 'otomatik' : v}`;
      case 'screwType': {
        const t = toolboxTypes().find((x) => x.id === v);
        return `Vida: ${t ? `${t.code}${t.short ? ` (${t.short})` : ''}` : v}`;
      }
      case 'screwSize': return `Vida boyutu: ${v}`;
      case 'screwLength': return `Vida boyu: ${fx(Number(v))} mm`;
      case 'screwMaterial': return `Vida malzemesi: ${(state.fmaterials?.materials || []).find((x) => x.id === v)?.label || v}`;
      case 'washer': return v === 'none' ? 'Pul kullanılmadı' : `Pul: ${washerTypes().find((x) => x.id === v)?.code || v}`;
      case 'insertType': return `Gövde tarafı: ${insertTypes().find((x) => x.id === v)?.short || v}`;
      case 'nutType': return `Gövde tarafı: somun cebi (${nutTypes().find((x) => x.id === v)?.code || v})`;
      case 'standoffType': return `Gövde tarafı: aralayıcı (${standoffTypes().find((x) => x.id === v)?.short || v})`;
      case 'fitLid': return `Kapak geçmesi: ${FIT_CLASSES.find((x) => x.id === v)?.label || v}`;
      case 'edgeHold': return `Kart kenarı tutucu: ${v === 'on' ? 'açık' : v === 'off' ? 'kapalı' : 'otomatik'}`;
      case 'mountAxis': return `Montaj ekseni: ${String(v).toUpperCase()}`;
      case 'mountCount': return `Kulak sayısı: ${Number(v)}`;
      case 'mountSize': return `Montaj vidası: ${v}`;
      case 'toolDiameter': return `Freze: Ø${fx(Number(v))} mm${m.with?.cornerRadius ? ` ve en az R${fx(m.with.cornerRadius)} mm iç köşe` : ''}`;
      case 'portStyle': {
        const [pid, side, st] = String(v).split('|');
        return `${portName(`${pid}|${side}`)}: ${st === 'notch' ? 'çentik açıklık' : st === 'window' ? 'pencere açıklık' : st}`;
      }
      case 'portEnable': { const [pid, side] = String(v).split('|'); return `${portName(`${pid}|${side}`)}: açıklık açıldı`; }
      case 'portFace': { const [pid, side, face] = String(v).split('|'); return faceMoveText('face', `${pid}|${side}`, face); }
      case 'faceAccess': { const [pid, face, a] = String(v).split('|'); return faceMoveText('access', `${pid}|${face}`, a); }
      case 'faceStyle': { const [pid, face, st] = String(v).split('|'); return faceMoveText('style', `${pid}|${face}`, st); }
      case 'mateDir': { const s = String(v); const at = s.indexOf('|'); return faceMoveText('mate', at < 0 ? s : s.slice(0, at), at < 0 ? '' : s.slice(at + 1)); }
      case 'portPlug': return `${portName(String(v))}: açıklık fiş zarfına göre büyütüldü`;
      case 'portEnclose': return `${(state.analysis?.parts || []).find((q) => String(q.id) === String(v))?.name || v}: kutunun içine alındı`;
      case 'insertRoom': { const [side, mm] = String(v).split('|'); return `${side} duvarı kaydırma payı için ${fx(Number(mm))} mm uzatıldı`; }
      case 'sideRoom': {
        const [side, mm] = String(v).split('|');
        return `${[[side, mm], ...Object.entries(m.with || {})].map(([s, x]) => `${s} kenarı ${fx(Number(x))} mm`).join(', ')} uzatıldı`;
      }
      case 'portUsage': {
        const s = String(v);
        const at = s.lastIndexOf('|');
        return `${portName(s.slice(0, at))}: ${USAGE_LABEL[s.slice(at + 1)] || s.slice(at + 1)}`;
      }
      case 'setParam': { const [k, pv] = String(v).split(':'); return `${PARAM_LABEL[k] || k}: ${fx(Number(pv))} mm (kilitli)`; }
      case 'lidSel': {
        const [pid, mid] = String(v).split('/');
        const mat = state.index?.processes.find((p) => p.id === pid)?.materials.find((x) => x.id === mid);
        return `Kapak malzemesi: ${mat?.label || v} (dahili anten için RF geçirgen)`;
      }
      default: return m.label || m.key;
    }
  }

  /** Kalan hata/uyarının neden giderilemediği (arama hangi karar alanlarına bakar) */
  function remainingWhy(fd) {
    if (POST_ONLY_RULES.has(fd.rule)) return 'Katı model incelemesinin bulgusu; arama yalnızca ön incelemeyi değerlendirir.';
    if (fd.rule === 'REQ-TEMP') return 'Malzeme gereksinimi: arama süreç ve malzemeyi değiştirmez.';
    const fixes = fd.fixes?.length ? fd.fixes : fd.fix ? [fd.fix] : [];
    const user = fixes.find((x) => x && !INSTANT_KEYS.includes(x.key) && !AUTO_KEYS.includes(x.key));
    if (user) return `Kullanıcı girdisi gerekir: ${user.label || user.key}.`;
    // Kullanıcının seçtiği port kullanımı (port başına ya da senaryo) aramada değişmez (dfm/instant.js userKeeps): o düzeltme
    // denenmedi, karar kullanıcınındır
    const keep = state.instant?.keep;
    const kept = keep ? fixes.filter((x) => userKeeps(keep, x)) : [];
    if (kept.length) {
      const what = kept.map((x) => x.label || describeMove(x)).join('; ');
      if (kept.length === fixes.length) return `Kullanıcı kararı gerekir (seçilen port kullanımı korunur): ${what}.`;
      return `Önerilen çözüm denendi; toplamda daha iyi sonuç vermedi. Seçilen port kullanımı korunur (kullanıcı kararı: ${what}).`;
    }
    // "Yalnız kullanıcıya" düzeltme (manual: true; ör. FAS-COLLIDE hazır aralayıcı) aramada hamle olmaz (dfm/instant.js
    // movesOf): aralayıcı tipi bütün deliklere uygulanır, karar kullanıcınındır (V2.14). Gerekçe düzeltmenin manualWhy
    // alanından (V2.19.3, RF-METAL-BODY "Açıklığı aç": açıklığı kullanıcı kapattı); yoksa aralayıcınınki
    const manual = fixes.filter((x) => x?.manual);
    const manualNote = manual.length
      ? `${manual.map((x) => x.label || describeMove(x)).join('; ')} önerisini arama denemez (${manual.map((x) => x.manualWhy).find(Boolean) || 'bütün deliklere uygulanır'}); karar kullanıcınındır.` : '';
    if (manual.length && manual.length === fixes.length) return manualNote;
    const plus = manualNote ? ` ${manualNote}` : '';
    if (fixes.some((x) => x?.key === 'holeOff') && state.selectedHoles.size <= minHolesKept(mountHoleIdx().length)) {
      return `Kart tutması için en az ${minHolesKept(mountHoleIdx().length)} montaj deliği korunur.${plus}`;
    }
    if (fixes.length) return `Önerilen çözüm denendi; toplamda daha iyi sonuç vermedi.${plus}`;
    return 'Bu kararlarla giderilemiyor (gereksinim ya da kart geometrisi).';
  }

  /** Anında tasarım özeti: yalnızca uygulanan sonuç hâlâ güncelse (sonra değişiklik yapılınca gizlenir, yinelemede döner) */
  function renderInstantReport() {
    const box = $('#instant-report');
    if (!box) return;
    const st = state.instant;
    const show = !!(st && st.snap === state.hist.present && state.design);
    box.hidden = !show;
    if (!show) return;
    const { res, ms } = st;
    // İlk cümle: nokta + boşluk + büyük harf; koordinattaki "15,24; 50,80" ve "ör. M3" gibi kısaltmalar bölünmez
    const firstSentence = (t) => {
      const parts = String(t || '').split(/(?<=\.)\s+(?=[A-ZÇĞİÖŞÜ])/u);
      let s = parts[0];
      for (let i = 1; i < parts.length && /(?:^|[\s(])(?:ör|vb|bkz|yak)\.$/u.test(s); i++) s += ` ${parts[i]}`;
      return s.length > 170 ? `${s.slice(0, 167)}…` : s;
    };
    const items = [];
    for (const d of res.decisions) {
      // Kaynaksız (önleyici) hamle birleşik adımdaysa diğer hamlelerin kaynak kuralları ona yazılmaz
      const srcRules = new Set(d.moves.filter((x) => x.src).map((x) => x.src.rule));
      const own = d.resolved.filter((r) => !srcRules.has(r.rule));
      for (const m of d.moves) {
        const why = m.src ? `${ruleInfo(m.src.rule)?.title || m.src.rule}: ${firstSentence(m.src.text)}`
          : own.length ? `Giderdi: ${[...new Set(own.map((r) => r.title))].join(', ')}.` : '';
        items.push(`<li class="note ok"><span><b>${esc(describeMove(m))}</b>${why ? `<span class="ir-why">${esc(why)}</span>` : ''}</span></li>`);
      }
    }
    if (!items.length) items.push('<li class="note"><span>Varsayılan kararlar en iyisi; değişiklik gerekmedi.</span></li>');
    const open = openFindings();
    for (const fd of open) {
      items.push(`<li class="note ${fd.level === 'error' ? 'error' : 'warn'}"><span><b>${esc(fd.title)}</b>${fd.rule ? ` <span class="rule-id">${esc(fd.rule)}</span>` : ''}` +
        `<span class="ir-why">${esc(remainingWhy(fd))}</span></span></li>`);
    }
    const nE = open.filter((fd) => fd.level === 'error').length;
    const n = res.decisions.reduce((a, d) => a + d.moves.length, 0);
    $('#instant-sum').textContent = `${n ? `${n} karar` : 'değişiklik yok'} · ${open.length ? `${nE ? `${nE} hata, ` : ''}${open.length - nE} uyarı kaldı` : 'uyarısız'}`;
    $('#instant-list').innerHTML = items.join('');
    const b0 = res.before;
    const was = b0.errors + b0.warns ? `${b0.errors ? `${b0.errors} hata, ` : ''}${b0.warns} uyarı` : 'uyarı yoktu';
    // Korunanlar: IP'de kullanıcının seçtiği port kullanımı ürün kararıdır, arama yalnız varsayılan kullanımı değiştirir (spec §4.5)
    const lc1 = (s) => String(s).charAt(0).toLocaleLowerCase('tr') + String(s).slice(1);
    const kept = (state.design?.sealing?.ports || []).filter((sp) => sp.auto === false)
      .map((sp) => `${esc(sp.name)} ${esc(lc1(USAGE_LABEL[sp.usage] || sp.usage))}`);
    $('#instant-foot').innerHTML = `Varsayılan kararlarla ön incelemede ${was}. ${res.evaluations} aday ${fx(ms / 1000)} s'de değerlendirildi${res.extended ? ' (hata kaldığı için arama uzatıldı)' : ''}${res.exhausted ? ' (arama bütçesi doldu)' : ''}. ` +
      'Gereksinimler ve kilitli değerler korundu; ayrıntılı seçimler aşağıdaki kartlardan değiştirilebilir. ' +
      `${kept.length ? `Seçtiğiniz port kullanımları korundu (arama değiştirmez): ${kept.join(', ')}. ` : ''}` +
      `${open.length ? '<button type="button" class="link-btn" data-open-review>Kontrol panelini aç</button>' : ''}`;
  }
  $('#instant-report').addEventListener('click', (e) => {
    if (e.target.closest('[data-open-review]')) { ui.openReview({ focus: true }); return; }
    if (e.target.closest('#instant-close')) { state.instant = null; renderInstantReport(); }
  });
  // Kart hazırlanırken (kurallar iniyor) basış kaybolmaz: bekletilir, setAnalysis bitince çalışır
  document.querySelectorAll('[data-instant]').forEach((b) => b.addEventListener('click', () => {
    const { action } = instantButton(instantFlags());
    if (action === 'run') runInstantDesign();
    else if (action === 'queue') { state.instantQueued = true; setInstantBusy(state.instantBusy); }
  }));

  /* ---------- Kartın tutulması, kapak bağlantısı, IP ---------- */

  function renderFastening() {
    const holes = state.analysis.holes || [];
    const mount = holes.map((h, i) => ({ ...h, index: i })).filter((h) => h.mount);
    const t = toolboxTypes().find((x) => x.id === state.screwSpec.type);
    const allowed = t ? Object.keys(t.sizes) : null;
    $('#hole-list').innerHTML = mount.length
      ? mount.map((h, k) => {
        const s = !state.fasteners ? null
          : state.screwSpec.size !== 'auto' ? { size: state.screwSpec.size } : pickScrew(h.d, screwTable(state.fasteners, t), allowed);
        return `<label class="hole-row"><input type="checkbox" data-hole="${h.index}" ${state.selectedHoles.has(h.index) ? 'checked' : ''}>` +
          `<span>Delik ${k + 1} · Ø${f2(h.d)}${s ? ` · ${s.size}` : ''}</span>` +
          `<span class="pos">${f2(h.x)}; ${f2(h.y)}</span></label>`;
      }).join('')
      : '<div class="hole-empty">Kartta montaj deliği bulunamadı: kart, aşağıdaki kart kenarı tutucularıyla (alt destek + kapak baskısı) tutulur.</div>';
    $('#lid-mode').innerHTML = LID_MODES.map((m) =>
      `<button type="button" role="radio" data-lid="${m.id}" aria-checked="${m.id === state.lidMode}">${esc(m.label)}</button>`).join('');
    const levels = state.sealingIndex?.levels || [];
    $('#ip-level').innerHTML = levels.map((l) =>
      `<button type="button" role="radio" data-ip="${l.id}" aria-checked="${l.id === state.sealing}">${esc(l.label)}</button>`).join('');
    // Ortam kartları (iki görünümde): İç mekân / Dış mekân · IP65 (IP66 seçiliyse IP66) / Su geçirmez · IP67
    $('#env-cards').innerHTML = envCards(state.sealing).map((c) =>
      pickCard({ data: `data-env="${c.id}" data-ip="${c.ip}"`, key: `pk-env-${c.id}`, checked: c.checked, name: c.name, hint: c.hint })).join('');
    const lvl = sealingLevel();
    $('#ip-desc').textContent = lvl && lvl.id !== 'none'
      ? `${lvl.desc}. Duvar üstünde Ø${f2(lvl.cord_d)} kordon conta kanalı açılır; kapak vidaları contayı sıkıştırır.`
      : 'Sızdırmazlık yok: kapak doğrudan gövdeye oturur.';
    $('#sum-lid').textContent = (LID_MODES.find((m) => m.id === state.lidMode)?.label || '').toLocaleLowerCase('tr');
    renderSnapOpts();
  }

  $('#hole-list').addEventListener('change', (e) => {
    const cb = e.target.closest('input[data-hole]');
    if (!cb) return;
    const idx = Number(cb.dataset.hole);
    state.selectedHoles = new Set(state.selectedHoles);
    if (cb.checked) state.selectedHoles.add(idx); else state.selectedHoles.delete(idx);
    refreshAutoParams();
    state.actionLabel = 'Montaj deliği seçimi';
    update();
  });
  $('#lid-mode').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lid]');
    if (!btn || btn.dataset.lid === state.lidMode) return;
    state.lidMode = btn.dataset.lid;
    renderFastening();
    refreshAutoParams();
    state.actionLabel = 'Kapak bağlantısı';
    update();
  });
  /** Sızdırmazlık düzeyi: Ortam kartları ve Gelişmiş'teki IP sınıfları aynı yoldan */
  function chooseSealing(ip) {
    if (!ip || ip === state.sealing || !(state.sealingIndex?.levels || []).some((l) => l.id === ip)) return;
    state.sealing = ip;
    renderFastening();
    refreshAutoParams();
    state.actionLabel = 'IP seviyesi';
    update();
  }
  $('#ip-level').addEventListener('click', (e) => { const b = e.target.closest('[data-ip]'); if (b) chooseSealing(b.dataset.ip); });
  // Seçili kart yeniden seçilmez (IP66 seçiliyken "Dış mekân" IP65'e dönmesin)
  $('#env-cards').addEventListener('click', (e) => {
    const b = e.target.closest('[data-env]');
    if (b && b.getAttribute('aria-checked') !== 'true') chooseSealing(b.dataset.ip);
  });

  /* ---------- Port açıklıkları ---------- */

  // Port düzeltme alanları: [anahtar, etiket, ekran okuyucu açıklaması]; duvar boyunca eksen kenara göre (±X duvarında Y)
  const PORT_ADJ_FIELDS = (p) => {
    const al = p.side[1] === 'X' ? 'Y' : 'X';
    return [
      ['pad', 'Ek pay', 'her yanda, kural boşluğuna eklenir'],
      ['plugW', 'Fiş eni', `karşı fişin gövdesi (kılıf), duvar boyunca ${al}; boş: konnektör kesiti`],
      ['plugH', 'Fiş yüksekliği', 'karşı fişin gövdesi (kılıf), düşey; boş: konnektör kesiti'],
      ['plugDu', `Fiş kaydır ${al}`, `fiş merkezinin konnektör merkezinden ${al} yönünde kayması`],
      ['plugDz', 'Fiş kaydır Z', 'fiş merkezinin konnektör merkezinden yukarı kayması'],
      // Fiş boyu (spec §4.3): kavrama derinliği (erişim = boy − 10 mm) ve IP'de fiş bölgesinin derinliği
      ['plugLen', 'Fiş boyu', 'fiş ve kablo gerilme gidericisi, ön yüzden; boş: aile tablosu'],
    ];
  };
  // Fiş boyu ve kablo çapı (V2.11, spec §4.3): açıklık geometrisini değil fiş zarfını değiştirir (ipport.js plugEnvelope)
  const PORT_PLUG_LIMITS = { plugLen: [5, 150], cableD: [1, 30] };
  const PORT_ADJ_KEYS = [...Object.keys(PORT_ADJ_LIMITS), 'plugLen'];
  const hasPortAdj = (ov) => PORT_ADJ_KEYS.some((k) => Number.isFinite(Number(ov?.[k])) && Math.abs(Number(ov[k])) > 1e-9);
  // IP'de panel ve rakor yolundaki portun ayarları (Spec §4.2): eklenen parçanın konumu (boş: konnektörün izdüşümüne en
  // yakın boş yer), rakor boyutu ve kütüphanede karşılığı olmayan panel parçasının deliği (veri sayfasından; özel delik
  // tipinin alanları, panelHole). Sınırlar yalnızca giriş denetimidir; yerleşimi panel.js denetler.
  const PORT_PANEL_LIMITS = { panelU: [-300, 300], panelV: [0, 300], 'hole-d': [1, 60], 'hole-flat': [0, 60], 'hole-af': [0, 80], 'hole-panelMax': [0.5, 20], 'hole-inner': [0, 200] };
  const PORT_FIELD_LIMITS = { ...PORT_ADJ_LIMITS, ...PORT_PLUG_LIMITS, ...PORT_PANEL_LIMITS };
  const PORT_HOLE_FIELDS = [['d', 'Delik Ø', 'panel deliğinin çapı, veri sayfasından; gerekli'], ['flat', 'Düzlük', 'D-delik düzlüğü; 0: yuvarlak delik'],
    ['af', 'Somun SW', 'somun anahtar ağzı'], ['panelMax', 'En kalın et', 'parçanın sıkabildiği en kalın duvar'], ['inner', 'İç boy', 'parçanın duvarın içinde kalan boyu']];
  // IP'de duvara açıklık açmayan kullanımın (servis, kalıcı kablo, sahada tak-çıkar) düzenleyicisindeki alanlar: panel
  // parçası/rakor ayarı ve fiş bölgesinin fiş ölçüsü (sıfırlama yalnız bunları siler)
  const PORT_PANEL_KEYS = ['panelU', 'panelV', 'glandSize', 'panelHole', 'plugW', 'plugH', 'plugLen', 'cableD'];
  const hasPanelAdj = (ov) => PORT_PANEL_KEYS.some((k) => ov?.[k] !== undefined && ov?.[k] !== null);
  /** Port düzeltme alanı (metin, ondalık virgül): data-port-adj anahtarı, değeri, yer tutucusu (boş: otomatik ya da kural değeri) */
  const portAdjInput = (key, k, label, sr, value, ph) => {
    const [lo, hi] = PORT_FIELD_LIMITS[k];
    return `<label class="pp-f num"><span>${label}<span class="vh"> (${sr}; ${f2(lo)}…${f2(hi)} mm)</span></span>` +
      `<input type="text" inputmode="decimal" data-port-adj="${k}" data-key="${esc(key)}" value="${inputText(Number.isFinite(Number(value)) && value !== null && value !== '' ? Number(value) : NaN)}" placeholder="${ph}" aria-invalid="false"></label>`;
  };
  /**
   * IP'de duvara açıklık açmayan kullanımın düzenleyicisi (V2.11): fiş bölgesinin fiş ölçüsü (servis, kalıcı kablo, RF
   * olmayan sahada tak-çıkar; kablo çapı yalnız kalıcı kabloda, rakor ölçüsü ondan), rakor boyutu, kütüphane dışı panel
   * deliği ve duvara eklenen parçanın konumu (kalıcı kablo ve sahada tak-çıkar)
   */
  function portIpEditor(p, i, ov) {
    const it = (state.design?.panel?.items || []).find((x) => x.autoPort && x.portKey === p.key);
    const al = p.side[1] === 'X' ? 'Y' : 'X';
    const needHole = p.seal === 'panel' && !panelTypeFor(p.name, 'panel');
    const zone = (state.design?.plugZones || []).find((z) => z.key === p.key) || null;
    const fields = p.mate ? [mateSelectHtml(p.partId, p.mate)] : [];
    if (zone) {
      const secW = p.sec.a1 - p.sec.a0;
      const secH = p.sec.z1 - p.sec.z0;
      const env = plugEnvelope(p.name, {}, state.plugIndex || null, secW, secH);
      fields.push(portAdjInput(p.key, 'plugW', 'Fiş eni', `karşı fişin gövdesi (kılıf), duvar boyunca ${al}; boş: ${env ? 'aile tablosu' : 'konnektör kesiti'}`, Number(ov.plugW) || null, f2(env ? env.w : secW)),
        portAdjInput(p.key, 'plugH', 'Fiş yüksekliği', `karşı fişin gövdesi (kılıf), düşey; boş: ${env ? 'aile tablosu' : 'konnektör kesiti'}`, Number(ov.plugH) || null, f2(env ? env.h : secH)),
        portAdjInput(p.key, 'plugLen', 'Fiş boyu', 'fiş ve kablo gerilme gidericisi, ön yüzden; fiş bölgesinin derinliği; boş: aile tablosu', Number(ov.plugLen) || null, env ? f2(env.len) : ''));
      if (p.usage === 'cable') {
        fields.push(portAdjInput(p.key, 'cableD', 'Kablo Ø', 'kablonun dış çapı; rakor ölçüsü bundan seçilir; boş: aile tablosu', Number(ov.cableD) || null, env?.cable_d ? f2(env.cable_d) : ''));
      }
    }
    if (p.seal === 'gland') {
      const gt = panelTypes().find((t) => t.kind === 'gland');
      const sizes = Object.entries(gt?.sizes || {});
      const cur = ov.glandSize || it?.size || panelTypeFor(p.name, 'gland')?.size;
      fields.push(`<label class="pp-f"><span>Rakor</span><select data-port-gland="${esc(p.key)}">${sizes.map(([s, d]) =>
        `<option value="${esc(s)}" ${s === cur ? 'selected' : ''}>${esc(s)}${d.clamp ? ` · kablo Ø${fx(d.clamp[0])}–${fx(d.clamp[1])}` : ''}</option>`).join('')}</select></label>`);
    }
    if (needHole) {
      const def = panelTypes().find((t) => t.kind === 'custom')?.custom || {};
      const hole = ov.panelHole || {};
      for (const [k, label, sr] of PORT_HOLE_FIELDS) fields.push(portAdjInput(p.key, `hole-${k}`, label, sr, hole[k], k === 'd' ? '' : f2(def[k])));
    }
    const walled = p.seal === 'gland' || p.seal === 'panel';
    if (walled) {
      fields.push(portAdjInput(p.key, 'panelU', `Konum ${al}`, `parça merkezi, duvar boyunca kavite merkezinden ${al}; boş: otomatik`, ov.panelU, it ? f2(it.u) : ''),
        portAdjInput(p.key, 'panelV', 'Konum Z', 'parça merkezi, gövde alt yüzünden yükseklik; boş: otomatik', ov.panelV, it ? f2(it.v) : ''));
    }
    const zoneTxt = zone
      ? ` Önünde ${f2(zone.depth)} mm fiş bölgesi (fiş ${f2(zone.len)} mm${zone.glandInner ? ` + rakorun iç boyu ${f2(zone.glandInner)} mm` : ''}` +
        `${zone.panelInner ? ` + panel parçasının iç boyu ${f2(zone.panelInner)} mm` : ''}${zone.crowded && zone.usage === 'cable' ? ' + kablo bükme payı' : ''}): fiş ve kablosu kutunun içinde kalır.`
      : '';
    const panelTxt = !walled ? ''
      : it ? `Duvara eklenen: ${esc(it.title)}${it.pigtail ? `, içte ${fx(it.pigtail)} mm kablo` : ''}; ${it.kind === 'custom' ? '' : `delik ${esc(holeText(it.hole))}, `}merkez ${al} ${f2(it.u)} / Z ${f2(it.v)} mm` +
        `${it.uAuto || it.vAuto ? ' (otomatik: konnektörün hizasına en yakın boş yer)' : ''}. Kart konnektörüne açıklık açılmaz.`
        : needHole ? 'Kütüphanede bu konnektörün IP67 panel parçası yok: parçanın veri sayfasından en az delik çapı girilmeli.'
          : 'Panel parçası yerleştirilemedi (Kontrol panelindeki bulguya bakın).';
    const info = p.usage === 'service' ? `Kapak açılarak bağlanır; duvar tam.${zoneTxt}`
      : p.usage === 'none' ? 'Kullanılmıyor: duvar tam, konnektör kutunun içinde kalır.'
        : `${panelTxt}${zoneTxt}`;
    return `
          <div class="port-edit" id="port-edit-${i}" role="group" aria-label="${esc(p.name)}: ${esc(USAGE_LABEL[p.usage] || '')} ayarı">
            <div class="pp-fields">${fields.join('')}</div>
            <div class="port-edit-info small muted">${info}</div>
            <div class="port-edit-msg small t-err" aria-live="polite"></div>
            ${hasPanelAdj(ov) ? `<div><button type="button" class="link-btn" data-port-reset="${esc(p.key)}" data-reset="panel">Ayarı sıfırla<span class="vh">: ${esc(p.name)}</span></button></div>` : ''}
          </div>`;
  }

  /**
   * Kapak/taban satırı (V2.18, spec §8.4, §8.9, §8.11). IP'siz: erişim Kapalı / İçeride fişli (yalnız üstteki konnektör) /
   * Kapaktan (Tabandan) aç; açıkken stil Pencere / Kenara açık. IP'de: kullanım Kullanılmıyor / Servis (yalnız üstteki
   * konnektör) / Açık. Ayarla: takma yönü, ek pay ve konnektörde fiş ölçüsü
   */
  function facePortRow(fp, i, faceCuts, lidZones) {
    const ip = fp.usage != null;
    const lid = fp.part === 'lid';
    const plate = lid ? 'kapak' : 'taban';
    const open = state.portEdit.has(fp.key);
    const ov = state.portOverrides.get(fp.key) || {};
    const conn = fp.role === 'connector';
    const plugOk = fp.face === '+Z' && conn;
    const isOpen = ip ? fp.usage === 'open' : fp.access === 'open';
    const plugged = ip ? fp.usage === 'service' : fp.access === 'plugged';
    const zone = plugged ? lidZones.find((z) => z.key === fp.key) || null : null;
    const fc = fp.cut ? faceCuts.find((c) => (c.keys || []).includes(fp.key)) || null : null;
    const w = fp.rect.max[0] - fp.rect.min[0];
    const h = fp.rect.max[1] - fp.rect.min[1];
    const size = fp.cut ? `${f2(w)} × ${f2(h)}` : plugged ? (ip ? 'servis' : 'içeride fişli') : isOpen ? 'açılmadı' : 'kapalı';
    const accOpts = [['closed', 'Kapalı'], ...(plugOk ? [['plugged', 'İçeride fişli']] : []), ['open', lid ? 'Kapaktan aç' : 'Tabandan aç']];
    const accessSel = `<select data-face-access="${esc(fp.key)}" aria-label="${esc(fp.name)}: ${plate} erişimi">${accOpts.map(([v, l]) =>
      `<option value="${v}" ${fp.access === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const note = ip && fp.usage === 'open'
      ? `${plate} açıklığından ${lid ? 'düşey damla doğrudan kartın üstüne düşer' : 'toz ve sıçrayan su kartın altına girer'}; kutu sızdırmaz olmaz (IP-PORT-SEAL)` : '';
    const usageSel = !ip ? '' : `<span class="port-seal"><label for="face-usage-${i}">Kullanım<span class="vh">: ${esc(fp.name)} (${plate})</span></label>` +
      `<select id="face-usage-${i}" data-face-usage="${esc(fp.key)}"${note ? ` aria-describedby="face-usage-note-${i}"` : ''}>${FACE_USAGES.filter((u) => u !== 'service' || plugOk).map((u) =>
        `<option value="${u}" ${u === fp.usage ? 'selected' : ''}>${esc(USAGE_LABEL[u])}${u === 'none' ? ' · varsayılan' : ''}</option>`).join('')}</select></span>` +
      `${note ? `<span class="port-meta" id="face-usage-note-${i}">${esc(note.charAt(0).toLocaleUpperCase('tr') + note.slice(1))}.</span>` : ''}`;
    const styleSel = ip || !isOpen ? '' : `<span class="port-seal"><label for="face-style-${i}">Açıklık tipi<span class="vh">: ${esc(fp.name)}</span></label>` +
      `<select id="face-style-${i}" data-face-style="${esc(fp.key)}"><option value="window" ${fp.style === 'window' ? 'selected' : ''}>Pencere</option>` +
      `<option value="edge" ${fp.style === 'edge' ? 'selected' : ''}>Kenara açık${fp.autoEdge ? ' (kenar eti ince)' : ''}</option></select></span>`;
    const meta = [FACE_ROLE_TXT[fp.role] || null, ov.add ? 'elle eklendi' : null,
      fc && (fc.keys || []).length > 1 ? `birleşik açıklık (${fc.keys.length} parça)` : null,
      fp.cut && fp.edgeSide ? `${fp.edgeSide} kenarına açık` : null,
      fp.blocked ? `açılmadı: ${fp.blocked.by} ile çakışıyor` : null,
      fp.cut && fp.covered ? `önü ${fp.covered} ile örtülü` : null].filter(Boolean).join(' · ');
    let editor = '';
    if (open) {
      const L = Math.max(fp.sec.max[0] - fp.sec.min[0], fp.sec.max[1] - fp.sec.min[1]);
      const S = Math.min(fp.sec.max[0] - fp.sec.min[0], fp.sec.max[1] - fp.sec.min[1]);
      const env = fp.env;
      const fields = [mateSelectHtml(fp.partId, fp.mate), portAdjInput(fp.key, 'pad', 'Ek pay', 'her yanda, kural boşluğuna eklenir', Number(ov.pad) || null, '0')];
      if (conn) {
        fields.push(portAdjInput(fp.key, 'plugW', 'Fiş uzun kenarı', `karşı fişin gövdesi, parçanın uzun kenarı boyunca; boş: ${env && env.id !== 'user' ? 'aile tablosu' : 'parça kesiti'}`, Number(ov.plugW) || null, f2(env ? env.w : L)),
          portAdjInput(fp.key, 'plugH', 'Fiş kısa kenarı', `karşı fişin gövdesi, parçanın kısa kenarı boyunca; boş: ${env && env.id !== 'user' ? 'aile tablosu' : 'parça kesiti'}`, Number(ov.plugH) || null, f2(env ? env.h : S)),
          portAdjInput(fp.key, 'plugLen', 'Fiş boyu', 'fiş ve kablo gerilme gidericisi, parça üstünden; içeride fişlide fiş bölgesinin derinliği; boş: aile tablosu', Number(ov.plugLen) || null, env ? f2(env.len) : zone ? f2(zone.len) : ''));
      }
      const pad = Number(ov.pad) > 0 ? Number(ov.pad) : 0;
      const info = `Parça kesiti ${f2(L)} × ${f2(S)} mm${env ? ` · fiş zarfı ${f2(env.w)} × ${f2(env.h)} mm (${env.id === 'user' ? 'girilen ölçü' : `aile tablosu: ${esc(env.id)}`}${env.v ? ', varsayım' : ''})` : ''}` +
        ` → ${isOpen ? 'açıklık' : 'açılınca açıklık'} ${f2(w)} × ${f2(h)} mm (her yanda kural boşluğu ${f2(state.rules?.cutout_clearance_xy)} mm${pad ? ` + ${f2(pad)} mm ek pay` : ''}).` +
        `${fp.cut && conn && fp.stickOut !== null ? ` Fiş gövdesi ${plate} dış yüzünden ${fp.stickOut >= 0 ? `${f2(fp.stickOut)} mm çıkar` : `${f2(-fp.stickOut)} mm içeride kalır`}.` : ''}` +
        `${fp.role === 'button' && fp.pressDepth !== null ? ` Düğme yüzü ${plate} dış yüzünün ${f2(fp.pressDepth)} mm altında.` : ''}` +
        `${zone ? ` Kapak altında fiş bölgesi: parça üstünden fiş ${f2(zone.len)} mm + kablo payı ${f2(zone.allow)} mm${zone.v ? ' (varsayım)' : ''}; kavite bunun için yükselir.` : ''}`;
      editor = `
          <div class="port-edit" id="face-edit-${i}" role="group" aria-label="${esc(fp.name)}: ${plate} açıklığı ayarı">
            <div class="pp-fields">${fields.join('')}</div>
            <div class="port-edit-info small muted">${info}</div>
            <div class="port-edit-msg small t-err" aria-live="polite"></div>
            ${hasPortAdj(ov) ? `<div><button type="button" class="link-btn" data-port-reset="${esc(fp.key)}">Düzeltmeyi sıfırla<span class="vh">: ${esc(fp.name)}</span></button></div>` : ''}
          </div>`;
    }
    return `
        <div class="port-row face ${isOpen || plugged ? '' : 'off'}" data-part="${fp.partId}">
          <span class="port-main"><span class="port-name" title="${esc(fp.name)}">${esc(fp.name)}</span></span>
          <span class="port-size">${size}</span>
          ${ip ? '' : accessSel}
          ${ip ? usageSel : styleSel}
          <span class="port-meta">${matePill(fp.mate)}${esc(meta)}
            <span class="port-acts"><button type="button" class="link-btn" data-port-edit="${esc(fp.key)}" aria-expanded="${open}"${open ? ` aria-controls="face-edit-${i}"` : ''}>Ayarla<span class="vh">: ${esc(fp.name)} ${plate} açıklığı</span></button>` +
            `${ov.add ? `<button type="button" class="link-btn" data-port-del="${esc(fp.key)}">Kaldır<span class="vh">: ${esc(fp.name)} ${plate} açıklığı</span></button>` : ''}</span></span>
          ${editor}
        </div>`;
  }

  // Düzeltme değeri "change" ile uygulanırken liste o anda çizilmez: Sekme ile odak değişirken alanlar yeniden
  // oluşturulursa tarayıcı odağı yeni oluşan aynı alana geri götürür. Odak yerine oturunca force ile çizilir.
  let portAdjHold = false;
  function renderPorts(d, { force = false } = {}) {
    const ports = d.ports || [];
    // Kapak ve taban portları (V2.18, spec §8.11): kendi öbeklerinde; özet kesim sayısını gösterir ("Kapak açıklığı N")
    const faceList = d.facePorts || [];
    const faceCuts = d.geometry?.faceCuts || [];
    // IP'de (port kullanımı var) "açık" yerine kullanılan port sayısı: none dışındaki her kullanım
    const ipList = ports.some((p) => p.usage != null);
    const plates = [['lid', 'Kapak'], ['base', 'Taban']].filter(([pl]) => faceList.some((fp) => fp.part === pl));
    $('#ports-summary').textContent = [ports.length ? `${ports.filter((p) => p.enabled).length} / ${ports.length} ${ipList ? 'kullanılıyor' : 'açık'}` : '',
      ...plates.map(([pl, t]) => `${t} açıklığı ${faceCuts.filter((c) => c.part === pl).length}`)].filter(Boolean).join(' · ') || 'yok';
    // Düzeltme alanına yazılırken liste yeniden çizilmez (değer "change" ile uygulanınca force ile çizilir)
    if (!force && (portAdjHold || document.activeElement?.closest?.('#port-list input[data-port-adj]'))) return;
    const keys = new Set([...ports, ...faceList].map((p) => p.key));
    for (const k of [...state.portEdit]) if (!keys.has(k)) state.portEdit.delete(k);
    let html = ports.length
      ? ports.map((p, i) => {
        const open = state.portEdit.has(p.key);
        const ov = state.portOverrides.get(p.key) || {};
        const meta = [p.crossing ? 'duvardan geçiyor' : p.manual ? 'elle eklendi' : 'duvara dayalı',
          !p.crossing && !p.manual && p.connectorLike ? 'konnektör' : null, p.autoNotch ? 'üstte ince duvar kaldığı için çentik' : null,
          p.insertNotch ? 'kart yukarıdan inebilsin diye çentik' : null,
          p.adj ? 'düzeltildi' : null].filter(Boolean).join(' · ');
        // IP'de (V2.11) port satırı açık/kapalı düğmesi yerine kullanım seçimi gösterir; servis, kalıcı kablo ve sahada
        // tak-çıkarda kart konnektörüne açıklık açılmaz (cut: false): açıklık tipi ve ölçüsü yerine kullanımın düzenleyicisi
        const ip = p.usage != null;
        const noCut = p.cut === false;
        const choices = ip ? usageChoices({ name: p.name, partId: p.partId }).map((c) => ({ ...c, isDefault: c.id === p.usageDefault })) : [];
        const note = ip ? choices.find((c) => c.id === p.usage)?.note || '' : '';
        // Takma yönü (V2.18) her satırın düzenleyicisinde seçilir: IP'de kullanılmayan port da yön için açılır
        const unused = ip && p.usage === 'none';
        const canEdit = !unused || !!p.mate;
        const editWhat = unused ? 'takma yönü' : !noCut ? 'açıklığı' : p.usage === 'cable' ? 'rakoru' : p.usage === 'field' ? 'panel parçası' : 'fiş bölgesi';
        const editor = !open || !canEdit ? '' : noCut ? portIpEditor(p, i, ov) : `
          <div class="port-edit" id="port-edit-${i}" role="group" aria-label="${esc(p.name)}: açıklık düzeltmesi">
            <div class="pp-fields">${p.mate ? mateSelectHtml(p.partId, p.mate) : ''}${PORT_ADJ_FIELDS(p).map(([k, label, sr]) => {
              const lenTab = k === 'plugLen' ? plugEnvelope(p.name, {}, state.plugIndex || null, p.sec.a1 - p.sec.a0, p.sec.z1 - p.sec.z0)?.len : null;
              const ph = k === 'plugW' ? f2(p.sec.a1 - p.sec.a0) : k === 'plugH' ? f2(p.sec.z1 - p.sec.z0) : k === 'plugLen' ? (lenTab ? f2(lenTab) : '') : '0';
              return portAdjInput(p.key, k, label, sr, Number(ov[k]) || null, ph);
            }).join('')}</div>
            <div class="port-edit-info small muted">Konnektör kesiti ${f2(p.sec.a1 - p.sec.a0)} × ${f2(p.sec.z1 - p.sec.z0)} mm` +
              `${p.plug ? ` · fiş gövdesi ${f2(p.plug.a1 - p.plug.a0)} × ${f2(p.plug.z1 - p.plug.z0)} mm` : ''} → açıklık ${f2(p.openWidth)} × ${f2(p.openHeight)} mm ` +
              `(her yanda kural boşluğu ${f2(state.rules?.cutout_clearance_xy)} / ${f2(state.rules?.cutout_clearance_z)} mm${p.adj?.pad ? ` + ${f2(p.adj.pad)} mm ek pay` : ''}). ` +
              `Ön yüz dış yüzeyden ${p.recess >= 0 ? `${f2(p.recess)} mm içeride` : `${f2(-p.recess)} mm dışarıda`}.</div>
            <div class="port-edit-msg small t-err" aria-live="polite"></div>
            ${hasPortAdj(ov) ? `<div><button type="button" class="link-btn" data-port-reset="${esc(p.key)}">Düzeltmeyi sıfırla<span class="vh">: ${esc(p.name)}</span></button></div>` : ''}
          </div>`;
        return `
        <div class="port-row ${p.enabled ? '' : 'off'}" data-part="${p.partId}">
          ${ip ? `<span class="port-main"><span class="port-name" title="${esc(p.name)}">${esc(p.name)}</span></span>`
            : `<label class="port-main"><input type="checkbox" data-port="${esc(p.key)}" ${p.enabled ? 'checked' : ''}>
            <span class="port-name" title="${esc(p.name)}">${esc(p.name)}</span></label>`}
          <span class="port-size">${noCut ? 'açıklık yok' : `${f2(p.openWidth)} × ${f2(p.openHeight)}`}</span>
          ${noCut ? '' : `<select data-port-style="${esc(p.key)}" aria-label="${esc(p.name)}: açıklık tipi" ${p.enabled ? '' : 'disabled'}>
            <option value="window" ${p.style === 'window' ? 'selected' : ''}>Pencere</option>
            <option value="notch" ${p.style === 'notch' ? 'selected' : ''}>Çentik</option>
            ${p.crossing && !ip ? '<option value="enclose">İçeri al (açıklık yok)</option>' : ''}
          </select>`}
          ${ip ? `<span class="port-seal"><label for="port-usage-${i}">Kullanım<span class="vh">: ${esc(p.name)} (${esc(p.side)})</span></label>` +
            `<select id="port-usage-${i}" data-port-usage="${esc(p.key)}"${note ? ` aria-describedby="port-usage-note-${i}"` : ''}>${choices.map((c) =>
              `<option value="${c.id}" ${c.id === p.usage ? 'selected' : ''}>${esc(c.label)}${c.isDefault ? ' · varsayılan' : ''}</option>`).join('')}</select></span>` +
            `${note ? `<span class="port-meta" id="port-usage-note-${i}">${esc(note.charAt(0).toLocaleUpperCase('tr') + note.slice(1))}.</span>` : ''}` : ''}
          <span class="port-meta"><span class="pill side">${esc(p.side)}</span>${matePill(p.mate)}${meta}
            <span class="port-acts">${canEdit ? `<button type="button" class="link-btn" data-port-edit="${esc(p.key)}" aria-expanded="${open}"${open ? ` aria-controls="port-edit-${i}"` : ''}>Ayarla<span class="vh">: ${esc(p.name)} ${editWhat}</span></button>` : ''}` +
            `${p.manual ? `<button type="button" class="link-btn" data-port-del="${esc(p.key)}">Kaldır<span class="vh">: ${esc(p.name)} açıklığı</span></button>` : ''}</span></span>
          ${editor}
        </div>`;
      }).join('')
      : '<div class="hole-empty">Duvara değen veya dayalı bileşen yok.</div>';
    // Kapak ve taban öbekleri (V2.18, spec §8.11): öbek, içinde açık ya da içeride fişli satır yoksa kapalı başlar; kullanıcının
    // açıp kapatması (toggle) korunur. Yan duvar satırları "Yan duvarlar" başlığı altında kalır
    if (plates.length) {
      const wallHtml = `<div class="port-group" role="group" aria-labelledby="pg-wall"><div class="port-group-h" id="pg-wall">Yan duvarlar` +
        `${ports.length ? `<span class="pg-count"> · ${ports.length}</span>` : ''}</div>${html}</div>`;
      html = wallHtml + plates.map(([pl, title]) => {
        const rows = faceList.map((fp, i) => [fp, i]).filter(([fp]) => fp.part === pl);
        const ipF = rows.some(([fp]) => fp.usage != null);
        const nOpen = rows.filter(([fp]) => (ipF ? fp.usage === 'open' : fp.access === 'open')).length;
        const nIn = rows.filter(([fp]) => (ipF ? fp.usage === 'service' : fp.access === 'plugged')).length;
        const isOpen = state.portGroupOpen.has(pl) ? state.portGroupOpen.get(pl) : nOpen + nIn > 0;
        const count = `${rows.length}${nOpen ? `, ${nOpen} açık` : ''}${nIn ? `, ${nIn} ${ipF ? 'servis' : 'içeride fişli'}` : ''}`;
        return `<details class="port-group" data-group="${pl}" ${isOpen ? 'open' : ''}><summary><span class="disc-chev" aria-hidden="true"></span><span class="pg-title">${title}</span>` +
          `<span class="pg-count"> · ${count}</span></summary><div class="port-group-body">${rows.map(([fp, i]) => facePortRow(fp, i, faceCuts, d.lidZones || [])).join('')}</div></details>`;
      }).join('');
    }
    // Kartın dışına taşıp kutunun içine alınan parçalar (anten kendiliğinden ya da "İçeri al" ile)
    const enc = d.enclosed || [];
    if (enc.length) {
      // IP'de kullanım gereği içeri alınan parça (auto: 'usage') duvardan çıkarılamaz: kullanım port satırından değişir
      html += `<div class="enc-list"><span class="muted small">Kutunun içine alınanlar (taşan, açıklık yok):</span>${enc.map((en) =>
        `<div class="enc-row" data-part="${en.partId}"><span class="port-name" title="${esc(en.name)}">${esc(en.name)}</span>` +
        `<span class="muted small">${en.auto === 'usage' ? `IP: ${esc(USAGE_LABEL[en.usage] || en.usage)}` : en.auto ? 'anten' : 'elle'}</span>` +
        `${en.auto === 'usage' ? '' : `<button type="button" class="link-btn" data-unenclose="${en.partId}">Duvardan çıkar<span class="vh">: ${esc(en.name)}</span></button>`}</div>`).join('')}</div>`;
    }
    // Otomatik bulunmayan bir bileşen için açıklık: bileşen ve yüz seçilir. Takma yönü açıkken (V2.18, spec §8.11) aday listesinde
    // kartın bütün parçaları var (önce duvara yakınlar, sonra yönü aranan parçalar) ve yüz varsayılanı takma yönü; kapalıyken
    // bugünkü gibi duvar yüksekliğindeki parçalar ve en yakın duvar
    const mateOn = !!state.mating && Array.isArray(d.mates);
    const candAll = d.portCandidates || [];
    const candRank = (c) => (c.gap !== null && c.gap !== undefined ? 0 : c.mate ? 1 : 2);
    const cands = [...candAll].map((c, k) => [c, k]).sort(([a, ka], [b, kb]) => candRank(a) - candRank(b) || ka - kb).map(([c]) => c).slice(0, PORT_ADD_MAX);
    if (cands.length) {
      const prevPart = $('#port-add-part')?.value || '';
      const prevSide = $('#port-add-side')?.value || '';
      const faces = mateOn ? [['', 'Takma yönüne göre'], ['+Z', 'Kapak'], ...WALL_SIDES.map((s) => [s, FACE_LABEL[s]]), ['-Z', 'Taban']]
        : [['', 'En yakın'], ...WALL_SIDES.map((s) => [s, FACE_LABEL[s]])];
      const candText = (c) => `${c.name}${c.mate ? ` · ${mateLabel(c.mate)}` : ''}${c.side ? ` · ${c.side} ${c.gap < 0 ? 'duvardan geçiyor' : `${f2(c.gap)} mm`}` : ''}`;
      html += `<div class="port-add" role="group" aria-labelledby="port-add-lbl">
        <span class="small muted" id="port-add-lbl">Listede olmayan bir bileşene açıklık${candAll.length > cands.length ? ` (ilk ${cands.length} / ${candAll.length} parça)` : ''}</span>
        <div class="pp-fields">
          <label class="pp-f"><span>Bileşen</span><select id="port-add-part">${cands.map((c) =>
            `<option value="${c.partId}" ${String(c.partId) === prevPart ? 'selected' : ''}>${esc(candText(c))}</option>`).join('')}</select></label>
          <label class="pp-f"><span>${mateOn ? 'Yüz' : 'Duvar'}</span><select id="port-add-side">${faces.map(([s, l]) =>
            `<option value="${s}" ${s === prevSide ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
          <button type="button" class="btn sm" id="port-add-btn">Açıklık ekle</button>
        </div>
      </div>`;
    }
    rerender($('#port-list'), html);
  }

  /** Port geçersiz kılmasını güncelle (boş alanlar silinir) ve tasarımı yenile */
  function setPortOverride(key, mutate, label) {
    const ov = { ...(state.portOverrides.get(key) || {}) };
    mutate(ov);
    for (const k of Object.keys(ov)) if (ov[k] === undefined || ov[k] === null) delete ov[k];
    state.portOverrides = new Map(state.portOverrides);
    if (Object.keys(ov).length) state.portOverrides.set(key, ov); else state.portOverrides.delete(key);
    state.actionLabel = label;
    update();
  }
  /** IP portunun kullanımı (V2.11, spec §4.1): eski yol (seal) ve açık/kapalı (enabled) alanı silinir; arama artık değiştirmez */
  function setPortUsage(key, usage) {
    setPortOverride(key, (ov) => { ov.usage = usage; delete ov.seal; delete ov.enabled; }, 'Port kullanımı');
  }
  /** Port satırının adı: duvar portu, kapak/taban portu ya da analizdeki parça (anahtar "pid|yüz" ya da yalnız "pid") */
  function portNameOf(key) {
    const k = String(key);
    return (state.design?.ports || []).find((p) => p.key === k)?.name || (state.design?.facePorts || []).find((fp) => fp.key === k)?.name
      || (state.analysis?.parts || []).find((q) => String(q.id) === k.split('|')[0])?.name || k;
  }
  /** Kapak/taban ve takma yönü seçimlerinin geçmiş satırı (V2.18): "<ad>: kapaktan açıldı", "<ad>: takma yönü üst" … */
  function faceMoveText(kind, key, v) {
    const name = portNameOf(key);
    const lid = String(key).split('|')[1] !== '-Z';
    if (kind === 'access') return `${name}: ${v === 'plugged' ? 'içeride fişli' : v === 'open' ? (lid ? 'kapaktan açıldı' : 'tabandan açıldı') : `${lid ? 'kapak' : 'taban'} açıklığı kapatıldı`}`;
    if (kind === 'usage') return `${name}: ${USAGE_LABEL[v] || v}`;
    if (kind === 'style') return `${name}: ${v === 'edge' ? 'kenara açık' : 'pencere açıklık'}`;
    if (kind === 'mate') return `${name}: takma yönü ${v ? dirLabel(v) : 'bulunan (otomatik)'}`;
    if (kind === 'face') return `${name}: ${v === '+Z' ? 'kapaktan açıldı' : v === '-Z' ? 'tabandan açıldı' : `${dirLabel(v)} duvarına taşındı`}`;
    return name;
  }
  /** Kapak/taban portunun erişimi (V2.18, spec §8.4, §8.9): IP'siz access (closed | plugged | open), IP'de kullanım karşılığı */
  function setFaceAccess(key, access) {
    const ip = sealOn();
    const v = ip ? FACE_ACCESS_USAGE[access] : access;
    setPortOverride(key, (ov) => { if (ip) ov.usage = v; else ov.access = v; }, faceMoveText(ip ? 'usage' : 'access', key, v));
  }
  /** Kartın üst yüzündeki parçaya −Z, alt yüzündekine +Z seçilemez: o yön montaj yüzüdür (mating.js applyUserMate de yok sayar) */
  function mateDirAllowed(part, dir) {
    if (!MATE_DIRS.includes(dir)) return false;
    if (!FACE_SIDES.includes(dir) || !part?.box || !state.analysis?.board) return true;
    return partSide(part, state.analysis.board) === (dir === '+Z' ? 'top' : 'bottom');
  }
  /** Takma yönü seçimi (V2.18, spec §8.11): parça → yön (projeyle saklanır); null bulunan yöne döner */
  function setMateDir(pid, dir) {
    const part = (state.analysis?.parts || []).find((q) => String(q.id) === String(pid));
    if (!part || part.isBoard || (dir && !mateDirAllowed(part, dir))) return false;
    state.mateOverrides = new Map([...state.mateOverrides].filter(([k]) => String(k) !== String(part.id)));
    if (dir) state.mateOverrides.set(part.id, dir);
    state.actionLabel = faceMoveText('mate', String(part.id), dir);
    update();
    return true;
  }
  /** "Takma yönü" seçimi: Bulunan (otomatik) / Üst / Alt / −X / +X / −Y / +Y; montaj yüzü devre dışı */
  function mateSelectHtml(pid, mate) {
    const part = (state.analysis?.parts || []).find((q) => String(q.id) === String(pid));
    const cur = mate?.source === 'user' ? mate.dir : '';
    const opts = [['', `Bulunan (otomatik)${mate && mate.source !== 'user' ? `: ${mateLabel(mate)}` : ''}`], ['+Z', 'Üst (kapak)'], ['-Z', 'Alt (taban)'],
      ['-X', '−X'], ['+X', '+X'], ['-Y', '−Y'], ['+Y', '+Y']];
    return `<label class="pp-f"><span>Takma yönü<span class="vh"> (fişin geldiği yön)</span></span><select data-mate-dir="${esc(String(pid))}">${opts.map(([v, l]) => {
      const off = v && part && !mateDirAllowed(part, v);
      return `<option value="${v}" ${v === cur ? 'selected' : ''} ${off ? 'disabled' : ''}>${esc(l)}${off ? ' · montaj yüzü' : ''}</option>`;
    }).join('')}</select></label>`;
  }
  /** Satırdaki yön etiketi: "−X · ad", "üst · tahmin", "belirsiz"; ekran okuyucuya metin olarak okunur */
  function matePill(m) {
    return m ? `<span class="pill mate${!m.dir || m.conf === 'low' ? ' guess' : ''}"${m.why ? ` title="${esc(m.why)}"` : ''}><span class="vh">takma yönü: </span>${esc(mateLabel(m))}</span>` : '';
  }

  /**
   * Bulgudaki "Fiş ölçüsü gir" / "Veri gir" ve kontrol listesinin port satırı: Tasarım aşaması, Port açıklıkları kartı ve
   * portun düzeltme alanları açılır. field 'seal': odak kullanım seçimine; yoksa fiş eni, kütüphane dışı panel parçasında
   * delik çapı, yoksa düzenleyicinin ilk alanı.
   */
  function openPortEditor(key, { field = null } = {}) {
    const k = CSS.escape(String(key));
    state.portEdit.add(String(key));
    // Kapak/taban satırı (V2.18): öbeği açılır
    const face = String(key).split('|')[1];
    if (FACE_SIDES.includes(face)) state.portGroupOpen.set(face === '+Z' ? 'lid' : 'base', true);
    ui.selectStage('design');
    const card = document.querySelector('#side .card[data-cat="port"]');
    const tg = card?.querySelector('.card-toggle');
    if (tg && tg.getAttribute('aria-expanded') !== 'true') tg.click();
    if (state.design) renderPorts(state.design, { force: true });
    const row = (document.querySelector(`#port-list [data-port-edit="${k}"]`) || document.querySelector(`#port-list [data-port-usage="${k}"]`))?.closest('.port-row');
    // field 'seal': kullanım seçimi; 'mate': takma yönü seçimi ("Yönü doğrula")
    const inp = (field === 'seal' ? row?.querySelector('select[data-port-usage], select[data-face-usage]') : null)
      || (field === 'mate' ? row?.querySelector('select[data-mate-dir]') : null)
      || row?.querySelector('input[data-port-adj="plugW"], input[data-port-adj="hole-d"]')
      || row?.querySelector('.port-edit input, .port-edit select') || row?.querySelector('select[data-port-usage], select[data-face-usage]');
    if (inp) { inp.scrollIntoView({ block: 'nearest' }); inp.focus(); }
  }

  $('#port-list').addEventListener('change', (e) => {
    const adjEl = e.target.closest('input[data-port-adj]');
    if (adjEl) {
      const key = adjEl.dataset.key;
      const k = adjEl.dataset.portAdj;
      const raw = String(adjEl.value).trim();
      const v = raw === '' ? null : parseInput(raw);
      const [lo, hi] = PORT_FIELD_LIMITS[k] || [0, 0];
      const msg = adjEl.closest('.port-edit')?.querySelector('.port-edit-msg');
      if (v !== null && (!Number.isFinite(v) || v < lo - 1e-9 || v > hi + 1e-9)) {
        adjEl.setAttribute('aria-invalid', 'true');
        // Görünen etiket (ekran okuyucu açıklaması olmadan)
        const lbl = adjEl.closest('label')?.querySelector('span')?.firstChild?.textContent?.trim();
        if (msg) msg.textContent = `${lbl || 'Değer'}: ${f2(lo)}…${f2(hi)} mm arasında bir sayı girilmeli; değer uygulanmadı.`;
        return;
      }
      adjEl.setAttribute('aria-invalid', 'false');
      if (msg) msg.textContent = '';
      portAdjHold = true;
      try {
        if (k.startsWith('hole-')) {
          // Kütüphane dışı panel parçasının deliği (panelHole): boş alan silinir, hepsi boşsa ayar kalkar
          const hk = k.slice(5);
          setPortOverride(key, (ov) => {
            const h = { ...(ov.panelHole || {}) };
            if (v === null) delete h[hk]; else h[hk] = v;
            ov.panelHole = Object.keys(h).length ? h : undefined;
          }, 'Panel deliği verisi');
        } else if (k === 'panelU' || k === 'panelV') {
          setPortOverride(key, (ov) => { ov[k] = v === null ? undefined : v; }, 'Panel parçası konumu');
        } else {
          setPortOverride(key, (ov) => { ov[k] = v === null || Math.abs(v) < 1e-9 ? undefined : v; }, 'Port açıklığı düzeltmesi');
        }
      } finally {
        // Odak yerine oturduktan sonra (Sekme ile sonraki alan ya da Enter ile aynı alan) liste yeni ölçülerle çizilir; odak korunur
        setTimeout(() => { portAdjHold = false; if (state.design) renderPorts(state.design, { force: true }); }, 0);
      }
      return;
    }
    // Port kullanımı (IP): kullanıcının seçimi porta yazılır; arama yalnız varsayılan kullanımı değiştirir
    const usageSel = e.target.closest('select[data-port-usage]');
    if (usageSel) {
      const v = usageSel.value;
      if (USAGES.includes(v)) setPortUsage(usageSel.dataset.portUsage, v);
      return;
    }
    // Kapak/taban satırı (V2.18): erişim (IP'siz), açıklık tipi ve IP kullanımı
    const faceAcc = e.target.closest('select[data-face-access]');
    if (faceAcc) { if (FACE_ACCESS.includes(faceAcc.value)) setFaceAccess(faceAcc.dataset.faceAccess, faceAcc.value); return; }
    const faceSty = e.target.closest('select[data-face-style]');
    if (faceSty) {
      const key = faceSty.dataset.faceStyle;
      const v = faceSty.value === 'edge' ? 'edge' : 'window';
      setPortOverride(key, (ov) => { ov.style = v; }, faceMoveText('style', key, v));
      return;
    }
    const faceUse = e.target.closest('select[data-face-usage]');
    if (faceUse) {
      const key = faceUse.dataset.faceUsage;
      const v = faceUse.value;
      if (FACE_USAGES.includes(v)) setPortOverride(key, (ov) => { ov.usage = v; }, faceMoveText('usage', key, v));
      return;
    }
    // Takma yönü (V2.18, spec §8.11): satır yönün öbeğine taşınır; düzenleyici açık kalır, odak aynı seçime döner (rerender).
    // Parça seçilen yöndeki duvara yakın değilse hiçbir öbekte satırı olmaz: "Açıklık ekle"de seçili gelir
    const mateSel = e.target.closest('select[data-mate-dir]');
    if (mateSel) {
      const pid = mateSel.dataset.mateDir;
      const dir = MATE_DIRS.includes(mateSel.value) ? mateSel.value : null;
      const had = document.activeElement === mateSel;
      for (const f of [...WALL_SIDES, ...FACE_SIDES]) state.portEdit.add(`${pid}|${f}`);
      if (dir === '+Z') state.portGroupOpen.set('lid', true);
      if (dir === '-Z') state.portGroupOpen.set('base', true);
      if (!setMateDir(pid, dir)) return;
      if (had && !$('#port-list').contains(document.activeElement)) {
        const m = (state.design?.mates || []).find((x) => String(x.partId) === String(pid));
        const ps = $('#port-add-part');
        if (ps && [...ps.options].some((o) => o.value === String(pid))) {
          ps.value = String(pid);
          if ($('#port-add-side')) $('#port-add-side').value = '';
          ps.focus({ preventScroll: true });
        }
        ui.toast(`${portNameOf(pid)}: takma yönü ${mateLabel(m)}. Parça bu yöndeki duvara yakın olmadığı için satırı yok; açıklık gerekiyorsa "Açıklık ekle" ile eklenir.`);
      }
      return;
    }
    const glandSel = e.target.closest('select[data-port-gland]');
    if (glandSel) { setPortOverride(glandSel.dataset.portGland, (ov) => { ov.glandSize = glandSel.value; }, 'Rakor boyutu'); return; }
    const cb = e.target.closest('input[data-port]');
    const sel = e.target.closest('select[data-port-style]');
    const key = cb ? cb.dataset.port : sel ? sel.dataset.portStyle : null;
    if (!key) return;
    // "İçeri al": taşan parça kutunun içine alınır (kavite büyür, açıklık açılmaz)
    if (sel && sel.value === 'enclose') { setEnclose(Number(String(key).split('|')[0]), true); return; }
    setPortOverride(key, (ov) => {
      if (cb) ov.enabled = cb.checked;
      if (sel) ov.style = sel.value;
    }, 'Port açıklığı');
  });
  $('#port-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-unenclose]');
    if (b) { setEnclose(Number(b.dataset.unenclose), false); return; }
    const ed = e.target.closest('[data-port-edit]');
    if (ed) {
      const key = ed.dataset.portEdit;
      if (state.portEdit.has(key)) state.portEdit.delete(key); else state.portEdit.add(key);
      renderPorts(state.design, { force: true });
      document.querySelector(`#port-list [data-port-edit="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
      return;
    }
    const rs = e.target.closest('[data-port-reset]');
    if (rs) {
      const key = rs.dataset.portReset;
      // Yalnızca görünen düzenleyicinin alanları: açıklık düzeltmesi ya da panel/rakor ayarı (diğer yolun değerleri kalır)
      const panelReset = rs.dataset.reset === 'panel';
      setPortOverride(key, (ov) => { for (const k of panelReset ? PORT_PANEL_KEYS : PORT_ADJ_KEYS) delete ov[k]; }, panelReset ? 'Panel parçası ayarı sıfırlandı' : 'Port düzeltmesi sıfırlandı');
      toastUndo(panelReset ? 'Panel parçası ayarı sıfırlandı.' : 'Port açıklığı düzeltmesi sıfırlandı.');
      document.querySelector(`#port-list [data-port-edit="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
      return;
    }
    const del = e.target.closest('[data-port-del]');
    if (del) {
      const key = del.dataset.portDel;
      const name = del.closest('.port-row')?.querySelector('.port-name')?.textContent || 'Port';
      state.portEdit.delete(key);
      setPortOverride(key, (ov) => { for (const k of Object.keys(ov)) delete ov[k]; }, `${name} açıklığı kaldırıldı`);
      toastUndo(`${name} açıklığı kaldırıldı.`);
      setTimeout(() => $('#port-add-btn')?.focus({ preventScroll: true }), 0);
      return;
    }
    if (e.target.closest('#port-add-btn')) {
      const pid = $('#port-add-part')?.value;
      const cand = (state.design?.portCandidates || []).find((c) => String(c.partId) === pid);
      if (!cand) return;
      // Yüz: seçilen ya da takma yönü (yön belirsizse en yakın duvar; yön sistemi kapalıyken face en yakın duvardır)
      const side = $('#port-add-side')?.value || cand.face || cand.side;
      if (!side) return;
      if (FACE_SIDES.includes(side)) {
        // Kapak/taban yüzü (V2.18): { add: true, access: 'open' }; IP'de kullanım satırdan seçilir (varsayılan kullanılmıyor)
        const part = (state.analysis?.parts || []).find((q) => String(q.id) === String(cand.partId));
        if (part && !mateDirAllowed(part, side)) {
          ui.toast(`${cand.name} kartın ${side === '-Z' ? 'üst' : 'alt'} yüzünde; ${side === '-Z' ? 'taban' : 'kapak'} yönü montaj yüzüdür, açıklık açılmaz.`);
          return;
        }
        const fkey = `${cand.partId}|${side}`;
        const plate = side === '+Z' ? 'kapak' : 'taban';
        const exists = (state.design?.facePorts || []).some((fp) => fp.key === fkey);
        state.portGroupOpen.set(side === '+Z' ? 'lid' : 'base', true);
        setPortOverride(fkey, (ov) => { if (!exists) ov.add = true; ov.access = 'open'; }, faceMoveText('access', fkey, 'open'));
        state.portEdit.add(fkey);
        renderPorts(state.design, { force: true });
        toastUndo(sealOn() ? `${cand.name} ${plate} listesine eklendi; IP'de kullanım satırdan seçilir.`
          : exists ? `${cand.name} ${plate} açıklığı açıldı.` : `${cand.name} için ${plate} açıklığı eklendi.`);
        const row = document.querySelector(`#port-list [data-port-edit="${CSS.escape(fkey)}"]`)?.closest('.port-row');
        (row?.querySelector(sealOn() ? 'select[data-face-usage]' : 'select[data-face-access]') || row?.querySelector('[data-port-edit]'))?.focus({ preventScroll: true });
        return;
      }
      const key = `${cand.partId}|${side}`;
      const exists = (state.design?.ports || []).some((p) => p.key === key);
      // Otomatik bulunmuş bir port zaten varsa yalnızca açılır; yoksa elle eklenir
      setPortOverride(key, (ov) => { if (!exists) ov.add = true; ov.enabled = true; }, `${cand.name} için açıklık eklendi`);
      state.portEdit.add(key);
      renderPorts(state.design, { force: true });
      toastUndo(exists ? `${cand.name} (${side}) açıklığı açıldı.` : `${cand.name} için ${FACE_LABEL[side] || side} açıklığı eklendi.`);
      document.querySelector(`#port-list [data-port-edit="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
    }
  });
  function setEnclose(partId, on) {
    state.encloseOverrides = new Map(state.encloseOverrides);
    state.encloseOverrides.set(partId, on);
    if (state.rules && state.analysis) refreshAutoParams();
    state.actionLabel = on ? 'Parça kutunun içine alındı' : 'Parça duvardan çıkarıldı';
    update();
  }
  // Satır vurgusu fareyle ve klavye odağıyla (yalnızca fareye bağlı değil)
  const hlRow = (e) => {
    const row = e.target.closest('.port-row, .enc-row, .kp-row');
    viewer.highlight(row ? Number(row.dataset.part) : null);
  };
  // Kapak/taban öbeğinin açık/kapalı seçimi yeniden çizimde korunur (toggle kabarcıklanmaz: yakalama evresinde dinlenir)
  $('#port-list').addEventListener('toggle', (e) => {
    const g = e.target;
    if (g?.matches?.('details.port-group[data-group]')) state.portGroupOpen.set(g.dataset.group, g.open);
  }, true);
  $('#port-list').addEventListener('mouseover', hlRow);
  $('#port-list').addEventListener('focusin', hlRow);
  $('#port-list').addEventListener('mouseleave', () => viewer.highlight(null));
  $('#port-list').addEventListener('focusout', (e) => { if (!$('#port-list').contains(e.relatedTarget)) viewer.highlight(null); });

  /**
   * Açılacak bağlantılar (V2.19, spec §4.2–4.3): 1. adımda (Gelişmiş, idp 'kp') ve 3. adımda (Temel, idp 'kb') aynı liste.
   * Öbekler steps.js connectionGroups'tan (yan duvarlar, kapak, taban; hep açık, başlıkta sayı). Yan duvar satırı onay
   * kutusu, kapak ve taban satırı seçimdir (IP'siz erişim, IP'de kullanım); değişiklik Port açıklıkları kartıyla aynı yoldan
   */
  function connectionListHtml(d, idp) {
    const groups = connectionGroups(d);
    if (!groups.length) return '<div class="hole-empty">Duvara, kapağa ya da tabana açılacak bağlantı yok.</div>';
    return groups.map((g) => `<div class="kp-group" role="group" aria-labelledby="${idp}-${g.id}">` +
      `<div class="kp-group-h" id="${idp}-${g.id}">${esc(g.title)}<span class="pg-count"> · ${esc(g.count)}</span></div>` +
      g.rows.map((r, i) => {
        if (r.kind === 'wall') {
          return `<label class="kp-row ${r.on ? '' : 'off'}" data-part="${r.partId}"><input type="checkbox" data-port="${esc(r.key)}" ${r.on ? 'checked' : ''}>` +
            `<span class="port-name" title="${esc(r.name)}">${esc(r.name)}</span><span class="pill side">${esc(r.side)}</span></label>`;
        }
        const off = r.value === 'closed' || r.value === 'none';
        const noteId = r.note ? `${idp}-${g.id}-note-${i}` : '';
        return `<div class="kp-row face ${off ? 'off' : ''}" data-part="${r.partId}"><span class="port-name" title="${esc(r.name)}">${esc(r.name)}</span>` +
          `<select ${r.ip ? 'data-face-usage' : 'data-face-access'}="${esc(r.key)}" aria-label="${esc(r.name)}: ${r.part === 'lid' ? 'kapak' : 'taban'} ${r.ip ? 'kullanımı' : 'erişimi'}"` +
          `${noteId ? ` aria-describedby="${noteId}"` : ''}>${r.options.map(([v, l]) => `<option value="${v}" ${v === r.value ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>` +
          `${r.note ? `<span class="kp-note" id="${noteId}">${esc(r.note)}</span>` : ''}</div>`;
      }).join('') + '</div>').join('');
  }
  function renderKartPorts(d) {
    rerender($('#kart-ports-list'), connectionListHtml(d, 'kp'));
    rerender($('#kutu-ports-list'), connectionListHtml(d, 'kb'));
  }
  /** İki bağlantı listesinin ortak işleyicisi (yan duvar onay kutusu, kapak/taban erişimi ya da IP kullanımı) */
  function onConnectionChange(e) {
    const cb = e.target.closest('input[data-port]');
    if (cb) {
      // IP'de (V2.11) açık/kapalı kullanıma çevrilir (kullanım enabled'ı ezer): kapalı → kullanılmıyor; açık → varsayılan
      // kullanım, o da kullanılmıyorsa dışarıdan servis (V2.9'daki açık portun kapaklı yolu)
      const p = (state.design?.ports || []).find((q) => q.key === cb.dataset.port);
      if (p && p.usage != null) {
        setPortUsage(p.key, cb.checked ? (p.usageDefault && p.usageDefault !== 'none' ? p.usageDefault : 'access') : 'none');
        return;
      }
      setPortOverride(cb.dataset.port, (ov) => { ov.enabled = cb.checked; }, 'Port açıklığı');
      return;
    }
    const acc = e.target.closest('select[data-face-access]');
    if (acc) { if (FACE_ACCESS.includes(acc.value)) setFaceAccess(acc.dataset.faceAccess, acc.value); return; }
    const use = e.target.closest('select[data-face-usage]');
    if (use) {
      const key = use.dataset.faceUsage;
      const v = use.value;
      if (FACE_USAGES.includes(v)) setPortOverride(key, (ov) => { ov.usage = v; }, faceMoveText('usage', key, v));
    }
  }
  for (const list of [$('#kart-ports-list'), $('#kutu-ports-list')]) {
    list.addEventListener('change', onConnectionChange);
    list.addEventListener('mouseover', hlRow);
    list.addEventListener('focusin', hlRow);
    list.addEventListener('mouseleave', () => viewer.highlight(null));
    list.addEventListener('focusout', (e) => { if (!list.contains(e.relatedTarget)) viewer.highlight(null); });
  }
  /** Bağlantılar → "Gelişmiş'te düzenle": Gelişmiş'e geçer, 3. adımda Port açıklıkları kartını açar ve odaklar (editInAdvanced'deki yol) */
  function editPortsInAdvanced() {
    ui.setUiMode('advanced');
    ui.selectStep('kutu');
    const card = document.querySelector('#panel-design [data-cat="port"]');
    const tg = card?.querySelector('[data-disclosure]');
    if (tg && tg.getAttribute('aria-expanded') !== 'true') tg.click();
    card?.scrollIntoView({ block: 'start' });
    tg?.focus({ preventScroll: true });
  }
  $('#kutu-ports-adv').addEventListener('click', editPortsInAdvanced);

  /* ---------- Toleranslar ve geçmeler ---------- */

  const TOL_FIELDS = [
    ['general', 'Genel tolerans ±', 'küçük ölçüler'],
    ['per_100mm', 'Her 100 mm için ek ±', 'çekme, ısıl genleşme, nem'],
    ['hole_comp', 'Delik telafisi', 'modeldeki delik çapına eklenir'],
    ['press', 'Sıkı geçme boşluğu', 'çapsal; eksi = sıkılık'],
    ['normal', 'Normal geçme boşluğu', 'çapsal'],
    ['loose', 'Bol geçme boşluğu', 'çapsal'],
    ['lid_extra', 'Kapak dili ek payı', 'yan başına; iki yüzeyin baskı/işleme sapması'],
  ];

  const tolRules = () => (state.tolEdit === 'lid' && state.lidSel && state.lidRules ? state.lidRules : state.rules);
  $('#tol-edit').addEventListener('click', (e) => {
    const b = e.target.closest('[data-toledit]');
    if (!b || b.dataset.toledit === state.tolEdit) return;
    state.tolEdit = b.dataset.toledit;
    renderTolerance();
  });

  function renderTolerance(d = state.design) {
    if (!state.rules) return;
    const seg = (cur, labels) => FIT_CLASSES.map((c) =>
      `<button type="button" role="radio" data-fit="${c.id}" aria-checked="${cur === c.id}" title="${esc(c.hint)}">${esc(labels ? labels[c.id] : c.label)}</button>`).join('');
    $('#fit-lid').innerHTML = seg(state.fits.lid);
    $('#fit-screw').innerHTML = seg(state.fits.screw, { press: 'İnce', normal: 'Orta', loose: 'Kaba' });
    const R = tolRules();
    $('#tol-edit').classList.toggle('hidden', !state.lidSel || !state.lidRules);
    $('#tol-edit').innerHTML = state.lidSel && state.lidRules ? [['body', `Gövde · ${state.rules.label}`], ['lid', `Kapak · ${state.lidRules.label}`]].map(([id, label]) =>
      `<button type="button" role="radio" data-toledit="${id}" aria-checked="${state.tolEdit === id}">${esc(label)}</button>`).join('') : '';
    const base = toleranceOf(R, null);
    const ov = state.tolOverrides[R.id] || {};
    const val = (k) => (['press', 'normal', 'loose'].includes(k) ? base.fits[k] : base[k] ?? 0);
    $('#tol-mat').textContent = `· ${R.label}`;
    const active = document.activeElement?.closest?.('#tol-grid input');
    if (!active) {
      $('#tol-grid').innerHTML = TOL_FIELDS.map(([k, label, hint]) => {
        if (k === 'hole_comp' && R.process !== 'fdm' && !Number.isFinite(ov[k])) return '';
        const changed = Number.isFinite(ov[k]);
        return `<div class="tol-row${changed ? ' changed' : ''}"><label for="tol-${k}">${esc(label)}</label>
          <span class="input-wrap"><input type="text" inputmode="decimal" id="tol-${k}" data-tol="${k}" value="${changed ? inputText(ov[k]) : ''}" placeholder="${inputText(val(k))}" aria-describedby="tol-${k}-eff tol-${k}-msg" aria-invalid="false"><span class="unit">mm</span></span>
          <span class="eff" id="tol-${k}-eff">${changed ? 'düzeltildi' : 'malzeme'}: ${inputText(changed ? ov[k] : val(k))} · ${esc(hint)}</span>
          <span class="field-msg error" id="tol-${k}-msg"></span></div>`;
      }).join('');
    }
    const tol = d?.tolerance;
    const anyOv = Object.keys(ov).length > 0;
    $('#tol-reset').classList.toggle('hidden', !anyOv);
    $('#tol-note').textContent = (base.source ? `Kaynak: ${base.source}. ` : '') +
      'Kullanılan yazıcı ya da atölye için ölçülen değer yazılır; bu tarayıcıda malzemeye özel saklanır. Boş = malzeme değeri.';
    $('#sum-tol').textContent = `kapak ${FIT_CLASSES.find((c) => c.id === state.fits.lid).label.toLocaleLowerCase('tr')} · delik ${{ press: 'ince', normal: 'orta', loose: 'kaba' }[state.fits.screw]}${anyOv ? ' · düzeltilmiş' : ''}`;
    if (!tol || !d.outer) { $('#tol-result').innerHTML = ''; return; }
    const st0 = d.standoffs?.[0];
    const sc = d.screws?.find((s) => s.lid) || d.screws?.[0];
    const clr = d.lidTubes?.[0]?.holeD ?? d.geometry?.lidHoles?.[0]?.holeD ?? null;
    const lp = (d.panel?.items || []).find((it) => it.kind === 'lightpipe');
    // Dil–ağız tolerans zinciri (V2.20, LID-FIT-STACK): en kötü eksen, kenar başına
    const sw = tol.stack?.worst;
    const rows = [
      ['Kapak dili boşluğu', `${f2(tol.lidGap)} mm / kenar`],
      sw ? ['Dil–ağız zinciri (kenar başına)', `en az ${f2(sw.min)} / anma ${f2(sw.nom)} / en çok ${f2(sw.max)} mm`] : null,
      sw ? ['İstatistiksel en küçük (RSS)', `${f2(sw.rss)} mm${sw.min < 0 ? ' · en kötü durumda sıkışma riski' : ''}`] : null,
      sw && tol.stack.dAlpha && tol.tempRange ? ['Isıl genleşme aralığı', `${f2(tol.tempRange.lo)}…${f2(tol.tempRange.hi)} °C (ölçüler 20 °C'de)`] : null,
      clr ? [`${sc?.size || ''} geçiş deliği (kapakta)`, `Ø${f2(clr)}`] : null,
      st0 ? [`Gövde deliği (${{ insert: 'insert', helicoil: 'Helicoil matkabı', tapped: 'kılavuz matkabı', self_tap: 'ön delik', nut: 'geçiş', standoff: 'geçiş' }[d.fasteningMethod] || 'delik'})`, `Ø${f2(st0.holeD)}`] : null,
      st0?.insert?.kind === 'nut' ? ['Somun cebi', `SW ${f2(st0.insert.pocket ?? st0.insert.s)}`] : null,
      lp?.hole ? [`${lp.size} ${lp.pd?.seal === 'gasket' ? 'contalı ' : ''}ışık borusu deliği`, `Ø${f2(lp.hole.d)} (${lp.pd?.seal === 'gasket' ? 'geçiş, veri sayfası' : 'sıkı'})`] : null,
      [`Genel tolerans (${f2(Math.max(d.outer.L, d.outer.W))} mm)`, `±${f2(tol.general + (tol.per_100mm * Math.max(d.outer.L, d.outer.W)) / 100)}`],
    ].filter(Boolean);
    $('#tol-result').innerHTML = `<table class="kv">${rows.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>`;
  }

  function setFit(group, cls) {
    if (state.fits[group] === cls) return;
    state.fits = { ...state.fits, [group]: cls };
    if (state.rules) refreshAutoParams();
    renderTolerance();
    state.actionLabel = 'Geçme sınıfı';
    update();
  }
  $('#fit-lid').addEventListener('click', (e) => { const b = e.target.closest('[data-fit]'); if (b) setFit('lid', b.dataset.fit); });
  $('#fit-screw').addEventListener('click', (e) => { const b = e.target.closest('[data-fit]'); if (b) setFit('screw', b.dataset.fit); });
  $('#tol-grid').addEventListener('change', (e) => {
    const inp = e.target.closest('[data-tol]');
    if (!inp || !state.rules) return;
    const raw = String(inp.value).trim();
    const v = raw === '' ? null : parseInput(raw);
    const msg = document.getElementById(`tol-${inp.dataset.tol}-msg`);
    if (v !== null && (!Number.isFinite(v) || Math.abs(v) > 5)) {
      inp.setAttribute('aria-invalid', 'true');
      if (msg) msg.textContent = 'Değer −5 ile 5 mm arasında bir sayı olmalı; uygulanmadı.';
      return;
    }
    inp.setAttribute('aria-invalid', 'false');
    if (msg) msg.textContent = '';
    const R = tolRules();
    const cur = { ...(state.tolOverrides[R.id] || {}) };
    if (v === null) delete cur[inp.dataset.tol]; else cur[inp.dataset.tol] = v;
    state.tolOverrides = { ...state.tolOverrides, [R.id]: cur };
    if (!Object.keys(cur).length) delete state.tolOverrides[R.id];
    saveTolOverrides(state.tolOverrides);
    refreshAutoParams();
    inp.blur();
    renderTolerance();
    state.actionLabel = 'Tolerans düzeltmesi';
    update();
  });
  $('#tol-reset').addEventListener('click', () => {
    if (!state.rules) return;
    delete state.tolOverrides[tolRules().id];
    state.tolOverrides = { ...state.tolOverrides };
    saveTolOverrides(state.tolOverrides);
    refreshAutoParams();
    renderTolerance();
    state.actionLabel = 'Tolerans düzeltmeleri kaldırıldı';
    update();
    toastUndo('Malzeme tolerans değerlerine dönüldü.');
  });

  /* ---------- Kart kenarı tutucu ---------- */

  function renderEdgeHold(d = state.design) {
    $('#edge-hold').innerHTML = [['auto', 'Otomatik'], ['on', 'Açık'], ['off', 'Kapalı']].map(([id, label]) =>
      `<button type="button" role="radio" data-edge="${id}" aria-checked="${state.edgeHold === id}">${label}</button>`).join('');
    const eh = d?.edgeHold;
    $('#edge-desc').textContent = !eh ? ''
      : !eh.active ? (state.edgeHold === 'off' ? 'Kapalı: kart yalnızca montaj deliklerinden tutulur.' : 'Kart montaj deliklerinden tutuluyor; kenar tutucu gerekmiyor (Açık seçilirse ek olarak eklenir).')
        : `${eh.pads} alt destek (tabana ve duvara bağlı) + ${eh.pressers} kapak baskısı; kart kenarından ${eh.info?.overlap ? String(eh.info.overlap).replace('.', ',') : '–'} mm içeri tutulur.`;
  }
  function setEdgeHold(v) {
    if (!['auto', 'on', 'off'].includes(v) || v === state.edgeHold) return;
    state.edgeHold = v;
    if (state.rules && state.analysis) refreshAutoParams();
    state.actionLabel = 'Kart kenarı tutucu';
    update();
  }
  $('#edge-hold').addEventListener('click', (e) => { const b = e.target.closest('[data-edge]'); if (b) setEdgeHold(b.dataset.edge); });

  /* ---------- Kutunun sabitlenmesi ---------- */

  const MOUNT_DESC = {
    none: 'Kutu bir yere bağlanmıyor (masa üstü; gerekirse lastik ayak panel elemanlarından eklenir).',
    ears: 'Taban hizasında dışa çıkan kulaklar: kutu yüzeye düz oturur, vidalar dışarıdan sıkılır; sızdırmazlığı bozmaz.',
    floor: 'Tabandan delikler: kutu, kart takılmadan önce içeriden yüzeye vidalanır; dış görünüş temiz kalır.',
    din: 'EN 60715 TS35 ray için ayrı basılan klips: kutunun altına içeriden 2 × M3 ile vidalanır; sabit kanca + iki esnek kilit dili, aletsiz takılır.',
  };

  // 2. adımın sabitleme kartları (2 × 2): sıra, adlar ve ipuçları spec 7.5
  const MOUNT_CARDS = [
    { id: 'ears', name: 'Kulakçıkla', hint: 'Kutunun iki yanına vida kulağı eklenir.' },
    { id: 'floor', name: 'Tabandan vida', hint: 'Tabana vida delikleri açılır; vidalar içeriden takılır.' },
    { id: 'din', name: 'DIN ray', hint: 'Tabana 35 mm DIN ray klipsi eklenir.' },
    { id: 'none', name: 'Serbest', hint: 'Kutu bir yere bağlanmaz.' },
  ];

  function renderMount(d = state.design) {
    const mt = state.mount;
    const seg = (items, cur, attr) => items.map(([id, label]) =>
      `<button type="button" role="radio" data-${attr}="${id}" aria-checked="${String(cur) === String(id)}">${esc(label)}</button>`).join('');
    $('#mount-type').innerHTML = MOUNT_CARDS.map((c) =>
      pickCard({ data: `data-mtype="${c.id}"`, key: `pk-mt-${c.id}`, checked: mt.type === c.id, name: c.name, hint: c.hint, art: PICK_ART[c.id] })).join('');
    $('#mount-desc').textContent = MOUNT_DESC[mt.type];
    $('#mount-opts').classList.toggle('hidden', mt.type === 'none');
    const din = mt.type === 'din';
    $('#mount-ear-opts').classList.toggle('hidden', mt.type !== 'ears' && !din);
    $('#mount-screw-opts').classList.toggle('hidden', din);
    $('#mount-hole-opts').classList.toggle('hidden', din);
    $('#mount-axis-title').textContent = din ? 'Ray yönü' : 'Kulak duvarı';
    $('#mount-size').innerHTML = MOUNT_SIZES.map((s) =>
      `<button type="button" class="chip" role="radio" data-msize="${s}" aria-checked="${mt.size === s}">${s}</button>`).join('');
    $('#mount-count').innerHTML = seg([[2, '2'], [4, '4']], mt.count, 'mcount');
    $('#mount-axis').innerHTML = seg(din ? [['auto', 'Otomatik'], ['x', 'X boyunca'], ['y', 'Y boyunca']] : [['auto', 'Otomatik'], ['x', '±X duvarları'], ['y', '±Y duvarları']], mt.axis, 'maxis');
    $('#mount-hole').innerHTML = seg([['round', 'Yuvarlak'], ['slot', 'Uzun delik (hizalama)']], mt.hole, 'mhole');
    const info = d?.mount?.info;
    const fp = d?.mount?.footprint;
    const n2 = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
    if (!info) { $('#mount-info').innerHTML = ''; return; }
    if (din) {
      const sp = info.spacing.filter((v) => v > 0.05).map(n2).join('');
      const drows = [
        ['Klips', `${n2(info.clipL)} × ${n2(info.clipW)} mm, ray ${info.axis === 0 ? 'X' : 'Y'} yönünde`],
        ['Bağlantı', `2 × ${info.method === 'self_tap' ? 'Ø3' : 'M3'}×${info.len} içeriden, aralık ${sp} mm; klipste ${info.method === 'insert' ? 'insert' : info.method === 'self_tap' ? 'sac vidası' : 'kılavuz'}`],
        ['Kilit dili', `${n2(info.t)} mm, uzama ≈ %${n2(info.strain)} (izin ≈ %${n2(info.allow)})`],
        ['Rayda yer', `${n2(info.railSpace)} mm ≈ ${info.modules} modül`],
      ];
      $('#mount-info').innerHTML = `<table class="kv">${drows.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>`;
      return;
    }
    const rows = [
      ['Delik', `Ø${n2(info.d)}${mt.type === 'ears' && mt.hole === 'slot' ? ' (uzun)' : ''}`],
      ['Delik aralığı', info.spacing.filter((v) => v > 0.05).map(n2).join(' × ') + ' mm'],
      mt.type === 'ears' ? ['Kulak', `kalınlık ${n2(info.t)} · genişlik ${n2(info.w)} · çıkıntı ${n2(info.P)} mm`] : null,
      fp ? ['Taban izi (kulaklarla)', `${n2(fp.L)} × ${n2(fp.W)} mm`] : null,
    ].filter(Boolean);
    $('#mount-info').innerHTML = `<table class="kv">${rows.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>`;
  }

  function setMount(patch) {
    state.mount = { ...state.mount, ...patch };
    if (state.rules && state.analysis) refreshAutoParams();
    renderMount();
    state.actionLabel = 'Kutunun sabitlenmesi';
    update();
  }
  $('#mount-type').addEventListener('click', (e) => { const b = e.target.closest('[data-mtype]'); if (b && b.dataset.mtype !== state.mount.type) setMount({ type: b.dataset.mtype }); });
  $('#mount-size').addEventListener('click', (e) => { const b = e.target.closest('[data-msize]'); if (b) setMount({ size: b.dataset.msize }); });
  $('#mount-count').addEventListener('click', (e) => { const b = e.target.closest('[data-mcount]'); if (b) setMount({ count: Number(b.dataset.mcount) }); });
  $('#mount-axis').addEventListener('click', (e) => { const b = e.target.closest('[data-maxis]'); if (b) setMount({ axis: b.dataset.maxis }); });
  $('#mount-hole').addEventListener('click', (e) => { const b = e.target.closest('[data-mhole]'); if (b) setMount({ hole: b.dataset.mhole }); });

  /* ---------- Kurulum sınırları (V2.20): en çok dış ölçü ve montaj deliği koordinatları ---------- */

  const ENV_DIMS = [['L', 'Uzunluk (X)'], ['W', 'Genişlik (Y)'], ['H', 'Yükseklik (Z)']];
  const n2i = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
  /** Kurulum deliklerinin kısa tanımı: adet, vida, iki eksendeki aralık */
  const holesText = (hs, size) => {
    const xs = hs.map((h) => h.x);
    const ys = hs.map((h) => h.y);
    return `${hs.length} delik${size ? ` ${size}` : ''}, aralık ${n2i(Math.max(...xs) - Math.min(...xs))} × ${n2i(Math.max(...ys) - Math.min(...ys))} mm`;
  };
  const installHoles = (d) => (d?.mount?.holes || []).filter((h) => h.kind === 'ear' || h.kind === 'floor');

  function renderInstallLims(d = state.design) {
    const env = d?.envelope;
    const lim = state.req.envelope || {};
    const active = document.activeElement?.closest?.('#env-grid input');
    if (!active) {
      $('#env-grid').innerHTML = ENV_DIMS.map(([k, label]) => {
        const e = env?.[k];
        const locked = Number.isFinite(lim[k]);
        const over = locked && e && e.value > lim[k] + 0.005;
        return `<div class="tol-row${locked ? ' changed' : ''}"><label for="env-${k}">${esc(label)}</label>
          <span class="input-wrap"><input type="text" inputmode="decimal" id="env-${k}" data-env="${k}" value="${locked ? inputText(lim[k]) : ''}" placeholder="kilitsiz" aria-describedby="env-${k}-eff env-${k}-msg" aria-invalid="false"><span class="unit">mm</span></span>
          <span class="eff${over ? ' over' : ''}" id="env-${k}-eff">${e ? `şimdi ${n2i(e.value)} mm${over ? ` · ${n2i(e.value - lim[k])} mm fazla` : ''}` : ''}</span>
          <span class="field-msg error" id="env-${k}-msg"></span></div>`;
      }).join('');
    }
    $('#env-lock-now').disabled = !env;
    $('#env-clear').disabled = !state.req.envelope;
    const mh = state.req.mountHoles;
    const cur = installHoles(d);
    $('#holes-lock-desc').textContent = mh
      ? `Kilitli: ${holesText(mh.holes, mh.size)}${cur.length ? `; tasarımda ${holesText(cur, state.mount.size)}` : '; tasarımda kurulum deliği yok'}. Uyum Kontrol panelinde (REQ-MOUNT-HOLES).`
      : cur.length ? `Kilitli değil. Kutu mevcut deliklere bağlanacaksa o deliklerin tasarımını açıp kilitleyin (${holesText(cur, state.mount.size)}); sonraki tasarımlar bu koordinatlarla karşılaştırılır.`
        : 'Kilitli değil. Delik kilitlemek için kulaklı ya da tabandan vidalı sabitleme seçilmeli.';
    $('#holes-lock').disabled = !cur.length;
    $('#holes-unlock').disabled = !mh;
  }

  function setInstallReq(patch, label) {
    state.req = { ...state.req, ...patch };
    if (state.rules && state.analysis) refreshAutoParams();
    state.actionLabel = label;
    update();
  }
  $('#env-grid').addEventListener('change', (e) => {
    const inp = e.target.closest('[data-env]');
    if (!inp) return;
    const k = inp.dataset.env;
    const raw = String(inp.value).trim();
    const v = raw === '' ? null : parseInput(raw);
    const msg = document.getElementById(`env-${k}-msg`);
    if (v !== null && (!Number.isFinite(v) || v <= 0 || v > 5000)) {
      inp.setAttribute('aria-invalid', 'true');
      if (msg) msg.textContent = 'Ölçü 0 ile 5000 mm arasında bir sayı olmalı; uygulanmadı.';
      return;
    }
    inp.setAttribute('aria-invalid', 'false');
    if (msg) msg.textContent = '';
    const next = { L: null, W: null, H: null, ...(state.req.envelope || {}), [k]: v === null ? null : Math.round(v * 100) / 100 };
    inp.blur();
    setInstallReq({ envelope: ENV_DIMS.some(([q]) => Number.isFinite(next[q])) ? next : null }, 'Kurulum sınırı');
  });
  $('#env-lock-now').addEventListener('click', () => {
    const env = state.design?.envelope;
    if (!env) return;
    setInstallReq({ envelope: { L: env.L.value, W: env.W.value, H: env.H.value } }, 'Dış ölçüler kilitlendi');
    toastUndo(`Dış ölçüler kilitlendi: ${n2i(env.L.value)} × ${n2i(env.W.value)} × ${n2i(env.H.value)} mm.`);
  });
  $('#env-clear').addEventListener('click', () => {
    if (!state.req.envelope) return;
    setInstallReq({ envelope: null }, 'Dış ölçü kilitleri kaldırıldı');
    toastUndo('Dış ölçü kilitleri kaldırıldı.');
  });
  $('#holes-lock').addEventListener('click', () => {
    const hs = installHoles(state.design);
    if (!hs.length) return;
    const holes = hs.map((h) => ({ x: Math.round(h.x * 100) / 100, y: Math.round(h.y * 100) / 100 }));
    setInstallReq({ mountHoles: { holes, size: state.mount.size || null } }, 'Montaj delikleri kilitlendi');
    toastUndo(`Montaj delikleri kilitlendi: ${holesText(holes, state.mount.size)}.`);
  });
  $('#holes-unlock').addEventListener('click', () => {
    if (!state.req.mountHoles) return;
    setInstallReq({ mountHoles: null }, 'Delik kilidi kaldırıldı');
    toastUndo('Montaj deliği kilidi kaldırıldı.');
  });

  /* ---------- Panel elemanları ---------- */

  const newPanelUid = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const PANEL_FACES = ['-Y', '+X', '+Y', '-X'];

  /** Panel listesini değiştir: otomatik parametreler (ör. üst boşluk) yeni listeye göre güncellenir */
  function changePanel(mutate, label = 'Panel elemanı') {
    if (!state.rules || !state.analysis) { mutate(); return; }
    mutate();
    refreshAutoParams();
    state.actionLabel = label;
    update();
  }

  function renderPanelCard(d) {
    const items = new Map((d?.panel?.items || []).map((it) => [it.uid, it]));
    const types = panelTypes();
    const n2 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '' : String(Math.round(v * 100) / 100).replace('.', ','));
    // IP port yolunun eklediği parçalar (Spec §4.2): kullanıcının listesine yazılmaz, her hesapta porttan türetilir;
    // "otomatik (port)" etiketiyle görünür, silinemez; yeri ve boyutu port ayarından değişir
    const autos = (d?.panel?.items || []).filter((it) => it.autoPort);
    $('#panel-summary').textContent = state.panelParts.length || autos.length
      ? [state.panelParts.length ? `${state.panelParts.length} eleman` : null, autos.length ? `${autos.length} otomatik` : null].filter(Boolean).join(' · ') : 'yok';
    if (document.activeElement?.closest?.('#panel-list input')) return; // yazılan alan yeniden çizilmez
    const portName = (key) => (d?.ports || []).find((p) => p.key === key)?.name || key;
    const autoRows = autos.map((it) => {
      const lvl = it.autoFail ? 'error' : it.issues.reduce((m, q) => (LEVEL_RANK[q.level] < LEVEL_RANK[m] ? q.level : m), 'ok');
      const first = it.autoFail ? { level: 'error', text: 'çakışmasız yer bulunamadı (Kontrol panelindeki bulguya bakın)' } : it.issues.find((q) => q.level === 'error') || it.issues.find((q) => q.level === 'warn');
      const info = `${FACE_LABEL[it.face] || it.face} · ${holeText(it.hole)}${it.pigtail ? ` · içte ${n2(it.pigtail)} mm kablo` : ''} · ${esc(portName(it.portKey))} portu için`;
      return `<div class="pp-row auto" data-port-item="${esc(it.portKey)}">
        <div class="pp-head"><span class="tb-pl-dot ${lvl}" aria-hidden="true"></span>${panelIcon(it.kind)}<span class="pp-title">${esc(it.title)}</span>
          <span class="pill">otomatik (port)</span>
          <button type="button" class="link-btn" data-pp-port="${esc(it.portKey)}">Ayarla<span class="vh">: ${esc(it.title)}, port ayarında</span></button></div>
        <div class="pp-msg small ${first ? 't-' + (first.level === 'error' ? 'err' : 'warn') : 'muted'}">${first ? `${LEVEL_LABEL[first.level]}: ${esc(first.text)}` : info}</div>
      </div>`;
    }).join('');
    $('#panel-list').innerHTML = autoRows + (state.panelParts.length ? state.panelParts.map((sp) => {
      const t = types.find((x) => x.id === sp.type);
      if (!t) return '';
      const it = items.get(sp.uid);
      // RF (V2.19.1): kablonun karttaki ucu doğrulanmadıysa satırda uyarı (yerleşim hatası önce gelir); bağlıysa kart tarafı bilgide
      const rfNoLink = !!it && it.kind === 'rf' && !it.rfLink;
      const lvl0 = it ? (it.autoFail ? 'error' : it.issues.reduce((m, q) => (LEVEL_RANK[q.level] < LEVEL_RANK[m] ? q.level : m), 'ok')) : 'ok';
      const lvl = rfNoLink && LEVEL_RANK.warn < LEVEL_RANK[lvl0] ? 'warn' : lvl0;
      const single = ['lightpipe', 'foot'].includes(t.kind);
      const sizes = t.sizes ? Object.keys(t.sizes) : [];
      const faces = (t.faces || []).flatMap((fc) => (fc === 'wall' ? PANEL_FACES : fc === 'lid' ? ['lid'] : []));
      const title = it?.title || t.code;
      const sizeSel = sizes.length ? `<label class="pp-f"><span>Boyut</span><select data-pp="size">${sizes.map((s) => `<option value="${esc(s)}" ${s === (it?.size || sp.size) ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>` : '';
      let fields = sizeSel;
      if (!single) {
        const face = it?.face || sp.face || '-Y';
        const lid = face === 'lid';
        const uLab = lid ? 'X' : it?.uAxis || (face[1] === 'X' ? 'Y' : 'X');
        const vLab = lid ? 'Y' : 'Z';
        fields += `<label class="pp-f"><span>Yüz</span><select data-pp="face"><option value="">Otomatik${!sp.face && it ? ` (${esc(FACE_LABEL[it.face])})` : ''}</option>` +
          faces.map((fc) => `<option value="${fc}" ${sp.face === fc ? 'selected' : ''}>${esc(FACE_LABEL[fc])}</option>`).join('') + '</select></label>' +
          `<label class="pp-f num"><span>${uLab}<span class="vh"> (${lid ? 'kavite merkezinden X' : `duvar boyunca kavite merkezinden ${uLab}`}, mm)</span></span><input type="text" inputmode="decimal" data-pp="u" value="${n2(sp.u)}" placeholder="${n2(it?.u)}"></label>` +
          `<label class="pp-f num"><span>${vLab}<span class="vh"> (${lid ? 'kavite merkezinden Y' : 'gövde alt yüzünden yükseklik'}, mm)</span></span><input type="text" inputmode="decimal" data-pp="v" value="${n2(sp.v)}" placeholder="${n2(it?.v)}"></label>`;
      }
      let custom = '';
      if (t.kind === 'custom') {
        const c = { ...t.custom, ...(sp.custom || {}) };
        custom = `<div class="pp-custom">${[['d', 'Delik Ø'], ['flat', 'Düzlük'], ['af', 'Somun SW'], ['panelMax', 'En kalın et'], ['inner', 'İç boy']].map(([k, label]) =>
          `<label class="pp-f num"><span>${label}</span><input type="text" inputmode="decimal" data-pp="c-${k}" value="${n2(c[k])}"></label>`).join('')}</div>`;
      }
      // Kart tarafı (V2.19.2): kablonun karttaki ucu. Otomatik: adından tanınan boştaki ilk uyumlu çıkış; elle: kartın bir
      // parçası (önce adından RF çıkışı, sonra konnektörler, sonra diğerleri; açık port yok). Adı soket türü vermiyorsa
      // kullanıcı onaylar (Soket); onaylanmadan bağlantı sayılmaz
      let board = '';
      if (t.kind === 'rf') {
        const sel = normRfBoard(sp.rfBoard);
        const openPorts = new Set((d?.ports || []).filter((p) => p.enabled).map((p) => p.partId));
        const cand = (state.analysis?.parts || []).filter((pt) => !pt.isBoard && pt.box)
          .map((pt) => ({ id: pt.id, name: pt.name, family: rfOutputFamily(pt.name), port: openPorts.has(pt.id) }));
        const groups = rfBoardChoices(cand, { mates: t.mates || [], exclude: new Set(autos.map((a) => a.rfLink?.partId).filter((x) => x != null)) });
        // Kimlik eşleşmezse adı kartta tek olan parça (panel.js manualRfLink ile aynı)
        const same = sel ? groups.flatMap((g) => g.options).filter((o) => o.name === sel.name) : [];
        const selOpt = sel ? same.find((o) => String(o.id) === String(sel.id)) || (same.length === 1 ? same[0] : null) : null;
        const autoLab = sel ? 'adından' : it?.rfLink ? it.rfLink.name : 'adından tanınmadı';
        const optText = (o) => `${o.name}${o.family ? ` · ${RF_FAMILY_LABEL[o.family]}` : ''}`;
        board = `<label class="pp-f board"><span>Kart tarafı<span class="vh"> (kablonun karttaki ucu)</span></span><select data-pp="board"><option value="">Otomatik (${esc(autoLab)})</option>` +
          (sel && !selOpt ? `<option value="${esc(String(sel.id))}" selected>${esc(sel.name)} (listede yok)</option>` : '') +
          groups.map((g) => `<optgroup label="${esc(g.label)}">${g.options.map((o) =>
            `<option value="${esc(String(o.id))}" ${selOpt && o.id === selOpt.id ? 'selected' : ''}>${esc(optText(o))}</option>`).join('')}</optgroup>`).join('') +
          '</select></label>' +
          (selOpt && !selOpt.family ? `<label class="pp-f"><span>Soket<span class="vh"> (${esc(selOpt.name)} parçasının türü)</span></span><select data-pp="boardFamily"><option value="">Onaylanmadı</option>` +
            RF_FAMILIES.map((f) => `<option value="${f}" ${sel.family === f ? 'selected' : ''}>${esc(RF_FAMILY_LABEL[f])}</option>`).join('') + '</select></label>' : '');
      }
      const rfWarn = rfNoLink ? { level: 'warn', text: `kartta uyumlu RF çıkışı doğrulanmadı (${rfUnlinkedWhy(it.rfFail, it.pd?.mates)}); kablo malzeme listesine eklenmedi` } : null;
      const first = it ? (it.autoFail ? { level: 'error', text: 'çakışmasız yer bulunamadı (Kontrol panelindeki bulguya bakın)' }
        : it.issues.find((q) => q.level === 'error') || rfWarn || it.issues.find((q) => q.level === 'warn')) : null;
      const info = !it ? '' : it.kind === 'lightpipe' ? `${it.positions.length} LED · L ${[...new Set(it.positions.map((q) => n2(q.L)))].join(' / ')} mm${it.spot ? ` · iç lamba Ø${n2(it.spot.d)} × ${n2(it.spot.depth)}` : ''}`
        : it.kind === 'foot' ? `taban köşeleri · Ø${n2(it.pd.d)} × ${n2(it.pd.h)}`
          : `${holeText(it.hole)}${it.spot ? ` · lamba Ø${n2(it.spot.d)} × ${n2(it.spot.depth)}` : ''}${it.pigtail ? ` · pigtail ${it.pigtail} mm` : ''}${it.rfLink ? ` · kart tarafı ${it.rfLink.name}${it.rfLink.manual ? ' (elle seçildi)' : ''}` : ''}` +
            `${it.wallNeed ? ` · duvara almak için üst boşluk ${n2(it.wallNeed)} mm` : ''}`;
      return `<div class="pp-row" data-uid="${sp.uid}">
        <div class="pp-head"><span class="tb-pl-dot ${lvl}" aria-hidden="true"></span>${panelIcon(t.kind)}<span class="pp-title">${esc(title)}</span>
          <button type="button" class="icon-btn" data-pp-del aria-label="${esc(title)} kaldır" title="Kaldır">×</button></div>
        ${fields ? `<div class="pp-fields">${fields}</div>` : ''}${custom}${board ? `<div class="pp-fields pp-board">${board}</div>` : ''}
        <div class="pp-msg small ${first ? 't-' + (first.level === 'error' ? 'err' : 'warn') : 'muted'}">${first ? `${LEVEL_LABEL[first.level]}: ` : ''}${esc(first ? first.text : info)}</div>
      </div>`;
    }).join('') : autos.length ? '' : '<div class="hole-empty">Panel elemanı yok. SMA/RP-SMA, kablo rakoru, basınç dengeleme, ışık borusu, lastik ayak ya da veri sayfasından özel delik eklenebilir.</div>');
  }

  /** Bulgudaki "Kart tarafını seç" (V2.19.2): Tasarım aşaması ve Panel elemanları kartı açılır, odak satırın kart tarafı seçimine */
  function openPanelBoard(uid) {
    ui.selectStage('design');
    const card = document.querySelector('#side .card[data-cat="panel"]');
    const tg = card?.querySelector('.card-toggle');
    if (tg && tg.getAttribute('aria-expanded') !== 'true') tg.click();
    if (state.design) renderPanelCard(state.design);
    const sel = document.querySelector(`#panel-list [data-uid="${CSS.escape(String(uid))}"] select[data-pp="board"]`);
    if (sel) { sel.scrollIntoView({ block: 'nearest' }); sel.focus(); }
  }

  $('#panel-list').addEventListener('change', (e) => {
    const el = e.target.closest('[data-pp]');
    const row = e.target.closest('[data-uid]');
    if (!el || !row) return;
    const uid = row.dataset.uid;
    const key = el.dataset.pp;
    const raw = String(el.value).trim();
    const numeric = key === 'u' || key === 'v' || key.startsWith('c-');
    const num = raw === '' ? null : parseInput(raw);
    if (numeric && num !== null && !Number.isFinite(num)) { el.setAttribute('aria-invalid', 'true'); el.title = 'Sayı girilmeli; değer uygulanmadı.'; return; }
    el.setAttribute('aria-invalid', 'false');
    el.title = '';
    if (numeric) el.blur();
    // Kart tarafı (V2.19.2): boş = otomatik (adından); parça seçilince soket türü adından gelir, gelmiyorsa onay beklenir
    const boardPart = key === 'board' && raw ? (state.analysis?.parts || []).find((q) => String(q.id) === raw) || null : null;
    const label = key === 'board' ? (raw ? `Kart tarafı: ${boardPart?.name || raw}` : 'Kart tarafı otomatik')
      : key === 'boardFamily' ? `Kart tarafı soketi: ${RF_FAMILY_LABEL[raw] || 'onaylanmadı'}` : undefined;
    changePanel(() => {
      state.panelParts = state.panelParts.map((sp) => {
        if (sp.uid !== uid) return sp;
        if (key === 'board') {
          const { rfBoard, ...rest } = sp;
          if (!raw) return rest;
          return boardPart ? { ...rest, rfBoard: { id: boardPart.id, name: boardPart.name, family: null } } : sp;
        }
        if (key === 'boardFamily') {
          const cur = normRfBoard(sp.rfBoard);
          return cur ? { ...sp, rfBoard: { ...cur, family: RF_FAMILIES.includes(raw) ? raw : null } } : sp;
        }
        if (key === 'size') return { ...sp, size: el.value };
        if (key === 'face') return { ...sp, face: el.value || null, u: null, v: null };
        if (key === 'u' || key === 'v') {
          // Tek koordinat yazılınca diğeri de o anki (otomatik) değerinde sabitlenir: konum tamamen elle olur
          const it = state.design?.panel?.items?.find((x) => x.uid === uid);
          const other = key === 'u' ? 'v' : 'u';
          return { ...sp, [key]: num, [other]: sp[other] ?? (num === null ? null : it?.[other] ?? null), face: sp.face || it?.face || null };
        }
        if (key.startsWith('c-') && num !== null) return { ...sp, custom: { ...(sp.custom || {}), [key.slice(2)]: num } };
        return sp;
      });
    }, label);
  });
  $('#panel-list').addEventListener('click', (e) => {
    const pk = e.target.closest('[data-pp-port]');
    if (pk) { openPortEditor(pk.dataset.ppPort); return; }
    const del = e.target.closest('[data-pp-del]');
    if (!del) return;
    const uid = del.closest('[data-uid]').dataset.uid;
    const title = del.closest('.pp-row')?.querySelector('.pp-title')?.textContent || 'Panel elemanı';
    changePanel(() => { state.panelParts = state.panelParts.filter((sp) => sp.uid !== uid); }, `${title} kaldırıldı`);
    toastUndo(`${title} kaldırıldı.`);
    setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) $('#panel-add').focus(); }, 0);
  });

  /* ---------- Geometri parmak izi, katı model durumu ---------- */

  const geomKeys = new WeakMap();
  /**
   * Katı modeli belirleyen her şey: geometri (işlem politikası hariç) + gövde/kapak kural seti + freze takım çapı.
   * Takım çapı ayrıca eklenir: kenar işlemi politikası (treatmentFor) ona bağlıysa geometri aynı kalsa da yeniden oluşturulur.
   */
  function geomKey(d) {
    if (!d || !d.geometry) return null;
    let k = geomKeys.get(d);
    if (!k) {
      const { treat, ...g } = d.geometry;
      void treat;
      k = `${state.rules?.id}|${state.lidSel && state.lidRules ? state.lidRules.id : '-'}|${JSON.stringify(g)}`;
      geomKeys.set(d, k);
    }
    return `${k}|tool:${usesCnc() && state.toolDiameter !== null ? state.toolDiameter : '-'}`;
  }
  const openErrors = () => (state.review ? state.review.findings : state.loop?.findings || []).filter((fd) => fd.level === 'error' && !fd.waived);
  const preOpenErrors = () => (state.loop?.findings || []).filter((fd) => fd.level === 'error' && !fd.waived);
  const isCurrent = () => !!(state.result && state.design && state.result.geomKey === geomKey(state.design));
  const forced = () => !!(state.force && state.forceKey && state.forceKey === geomKey(state.design));
  /** Katı model kendiliğinden oluşturulabilir mi: geçerli geometri ve açık (muaf tutulmamış) hata yok */
  const canBuild = () => !!(state.design && !state.design.error && state.design.geometry && (preOpenErrors().length === 0 || forced()));
  const buildFailedHere = () => !!(state.buildFail && state.design && state.buildFail.key === geomKey(state.design));
  const needsBuild = () => canBuild() && !isCurrent() && !buildFailedHere() && !state.holdBuild;

  /** Görünür durum makinesi */
  function phase() {
    if (!state.analysis || !state.rules) return 'idle';
    if (!state.design) return 'designing';
    if (state.design.error) return 'invalid';
    if (state.inFlight || state.buildTimer) return 'building';
    if (isCurrent()) return 'built';
    if (buildFailedHere()) return 'build-error';
    if (!canBuild()) return 'invalid';
    return 'building';
  }

  function scheduleBuild(delay = REBUILD_MS) {
    clearTimeout(state.buildTimer);
    state.buildTimer = null;
    if (!needsBuild()) return;
    state.buildTimer = setTimeout(() => { state.buildTimer = null; generate(); }, delay);
  }

  /* ---------- İnceleme birleştirme ---------- */

  /**
   * Son inceleme: işçinin işlem raporu (sözleşme A) bulgulara çevrilir. INJ-DRAFT sınırları burada verilmez:
   * reviewBuild gövde ve kapak sınırlarını (kapakta plaka/dil/boru ayrı) tasarımın kendi kontrollerinden okur.
   * (Tek bir draftLimit vermek kapağın sınırını gövdeye ya da gövdeninkini kapağa yazabilirdi.)
   */
  function computePost() {
    if (!isCurrent()) { state.post = null; return; }
    let post = [];
    try {
      post = reviewBuild(state.design, state.result.treatReport || null, {
        waivers: state.waivers, params: state.params, locks: state.locks,
      }) || [];
    } catch (err) {
      console.error('Son inceleme çalıştırılamadı', err);
      post = [toFinding({ level: 'warn', rule: 'GEO-TREAT', cat: 'geometri', part: 'all', text: `Katı model işlem raporu incelenemedi (${err.message}); kenar işlemleri elle doğrulanmalı.` })];
    }
    if (state.result.treatErr) {
      post = [...post, toFinding({ level: 'info', rule: 'GEO-TREAT', cat: 'geometri', part: 'all',
        text: `Kenar işlemi politikası hesaplanamadı (${state.result.treatErr}); katı model kenar işlemleri olmadan (önceki yöntemle) oluşturuldu.` })];
    }
    state.post = post;
  }

  /**
   * Gereksinim kontrolleri (Gereksinimler aşaması): en yüksek çalışma sıcaklığı seçili gövde ve kapak malzemesinin
   * sürekli kullanım sıcaklığıyla karşılaştırılır. Karşılanmıyorsa hata bulgusu (karar, muafiyet, kapı ve raporda görünür).
   */
  function requirementFindings() {
    const tmax = state.req?.tempMax;
    if (!Number.isFinite(tmax) || !state.rules) return [];
    const out = [];
    const check = (R, processId, part, fixKey) => {
      if (!R || !Number.isFinite(R.max_service_temp_c)) return;
      const who = part === 'lid' ? 'Kapak malzemesi' : part === 'base' ? 'Gövde malzemesi' : 'Muhafaza malzemesi';
      const base = { rule: REQ_TEMP_RULE, cat: 'surec', part, measured: R.max_service_temp_c, limit: tmax, op: '>=', unit: '°C' };
      if (R.max_service_temp_c >= tmax) {
        out.push(toFinding({ ...base, level: 'ok', text: `${who} ${R.label} sürekli kullanımda ≈ ${R.max_service_temp_c} °C dayanır; istenen en yüksek çalışma sıcaklığı ${tmax} °C karşılanıyor.` }));
        return;
      }
      const proc = state.index.processes.find((p) => p.id === processId);
      const fits = (proc?.materials || []).map((m) => ({ m, r: rulesOf(processId, m.id) }))
        .filter((x) => x.r && Number.isFinite(x.r.max_service_temp_c) && x.r.max_service_temp_c >= tmax)
        .sort((a, b) => a.r.max_service_temp_c - b.r.max_service_temp_c);
      const list = fits.slice(0, 4).map((x) => `${x.m.label} (≈ ${x.r.max_service_temp_c} °C)`).join(', ');
      // Düzeltme seçenekleri: önce katkısız plastikler (en düşük yeterli sıcaklık), sonra karbon katkılılar (RF için kayıplı),
      // sonra metaller. Kartta anten bölgesi varsa (RF kurallarıyla aynı ölçüt: anten adlı parça, yoksa RF modülü) metal
      // önerilmez (RF-METAL-BODY), karbon katkılı da yalnızca katkısız seçenek yoksa ve notla önerilir (RF-LOSSY-MATERIAL).
      // En çok üç seçenek; fixes[0] en iyi çakışmasız seçim.
      const conductive = (x) => isRfConductive(x.r);
      const lossy = (x) => !conductive(x) && isRfLossy(x.r);
      const clean = fits.filter((x) => !conductive(x) && !lossy(x));
      const zone = rfZone();
      const rf = zone.length > 0;
      const zoneName = rf ? zone[0].name : '';
      const ranked = rf ? (clean.length ? clean : fits.filter(lossy)) : [...clean, ...fits.filter(lossy), ...fits.filter(conductive)];
      const fixOf = (x) => ({ key: fixKey, value: x.m.id, label: `${part === 'lid' ? 'Kapak malzemesi' : 'Malzeme'}: ${x.m.label} seç`, auto: false });
      const fixes = ranked.slice(0, 3).map(fixOf);
      const rfNotes = [];
      if (rf && fits.some(conductive)) rfNotes.push('metal malzeme önerilmez (RF-METAL-BODY)');
      if (rf && clean.length && fits.some(lossy)) rfNotes.push('karbon fiber katkılı malzeme önerilmez (RF-LOSSY-MATERIAL)');
      const metalNote = (rfNotes.length ? ` Kartta dahili anten ya da RF modülü (${zoneName}) olduğu için ${rfNotes.join(', ')}.` : '') +
        (rf && !clean.length && ranked.length ? ` Katkısız plastik seçeneği yok: önerilen karbon fiber katkılı malzeme dahili anteni (${zoneName}) zayıflatır (RF-LOSSY-MATERIAL); panel konnektörüyle dış anten düşünülmeli.` : '');
      out.push(toFinding({
        ...base, level: 'error',
        text: `${who} ${R.label} sürekli kullanımda ≈ ${R.max_service_temp_c} °C dayanır; istenen en yüksek çalışma sıcaklığı ${tmax} °C. ` +
          (fits.length ? `Bu süreçte uygun malzemeler: ${list}.${metalNote}` : 'Bu süreçte uygun malzeme yok; başka üretim yöntemi seçilmeli.'),
        fix: fixes[0] || null,
        ...(fixes.length > 1 ? { fixes } : {}),
      }));
    };
    const lidDiff = !!(state.lidSel && state.lidRules);
    check(state.rules, state.process, lidDiff ? 'base' : 'all', 'material');
    if (lidDiff) check(state.lidRules, state.lidSel.process, 'lid', 'lidMaterial');
    // Başlık, gerekçe ve kaynaklar katalogdan (dfm/catalog.js REQ-TEMP; toFinding)
    for (const fd of out) applyWaiver(fd, state.waivers[fd.id]); // ölçü kötüleştiyse muafiyet örtmez
    return out;
  }

  /**
   * Birleşik inceleme: gereksinimler + döngü bulguları + (model güncelse) son inceleme. mergeBuildFindings, katı
   * modelde doğrulanan parçanın (gövde / kapak) ön incelemedeki INJ-DRAFT notunu düşürür: her parça için tek INJ-DRAFT.
   */
  function composeReview() {
    const loop = state.loop;
    if (!loop) return null;
    const post = state.post;
    const merged = post ? mergeBuildFindings(loop.findings, post).findings : loop.findings;
    const findings = [...requirementFindings(), ...merged];
    const sum = summarize(findings);
    const r = {
      phase: post ? 'post' : 'pre', status: sum.status, counts: sum.counts, findings, post: post || [],
      stop: loop.stop, iterations: loop.iterations, changes: loop.changes || [], rejected: loop.rejected || [],
    };
    r.stale = staleList(r);
    return r;
  }

  /**
   * Eşleşmeyen muafiyetler (review.js staleWaivers): hiçbir bulguya bağlanmayan kayıtlar. Yalnızca katı modelde
   * üretilen bulguların muafiyetleri, model güncel değilken değerlendirilemeyeceği için listelenmez.
   */
  function staleList(r) {
    const ids = staleWaivers(state.waivers, r.findings);
    // Bulgusu duran ama ölçüsü kötüleşen muafiyet: önceki ve şimdiki ölçü (review.js waiverWorse)
    const worseOf = (id) => (r.findings || []).find((fd) => fd.id === id && fd.waiverWorse)?.waiverWorse || null;
    return ids.map((id) => ({ id, ...(state.waivers[id] || {}), worse: worseOf(id) }))
      .filter((w) => w.worse || r.phase === 'post' || !(w.post === true || POST_ONLY_RULES.has(w.rule)));
  }

  /* ---------- Ana hesap ---------- */

  function update({ record = true } = {}) {
    if (!state.analysis || !state.rules) return;
    clearTimeout(state.commitTimer);
    // designing: tasarım döngüsü kilitli değerlerle üretir, inceler, güvenli düzeltmeleri uygular ve yeniden inceler
    const loop = runLoop();
    state.loop = loop;
    for (const fld of PARAM_FIELDS) {
      if (state.locks.has(fld.key) || !Number.isFinite(loop.params[fld.key])) continue;
      state.params[fld.key] = loop.params[fld.key];
    }
    const d = loop.design;
    state.design = d;
    if (state.force && state.forceKey !== geomKey(d)) { state.force = false; state.forceKey = null; }
    // reviewing: ön inceleme + (model güncelse) son inceleme
    computePost();
    state.review = composeReview();
    // Geometri aynı kaldıysa (ör. yalnızca yıldız izi ya da aynı delikli vida tipi değişti) 3B elemanlar yeniden oluşturmasız güncellenir
    refreshShownParts();

    renderPorts(d);
    renderKartPorts(d);
    const bom = d.bom || [];
    $('#bom-title').classList.toggle('hidden', !bom.length);
    $('#dl-bom').disabled = !(d.parts || []).length; // "Diğer dosyalar" menüsündeki BOM öğesi de kapanır
    $('#bom-list').innerHTML = bom.map((line) => `<li>${esc(line)}</li>`).join('');
    renderPreferredMatch(d);
    renderScrewPick(d);
    renderInsertPick(d);
    renderCornerPick(d);
    renderSnapOpts(d);
    renderPanelCard(d);
    renderTolerance(d);
    renderMount(d);
    renderInstallLims(d);
    renderTempMinReq();
    renderEdgeHold(d);
    syncParamInputs();
    renderSummaries();

    scheduleBuild();
    renderAll();
    if (record) recordHistory();
    renderInstantReport();
    setInstantBusy(state.instantBusy);
    announceStatus();
  }

  function renderSummaries() {
    const d = state.design;
    $('#sum-params').textContent = d.params
      ? `et ${f2(d.params.wall)} · PCB altı ${f2(d.params.standoffHeight)} mm${usesCnc() ? ` · takım Ø${fx(state.toolDiameter ?? ruleToolD())}` : ''}${lockCount() ? ` · ${lockCount()} kilitli` : ''}`
      : 'geçersiz değer';
    const mountCount = (state.analysis.holes || []).filter((h) => h.mount).length;
    const sc = d.screws && d.screws[0];
    $('#holes-summary').textContent = mountCount
      ? `${state.selectedHoles.size}/${mountCount} delik` + (sc ? ` · ${sc.code ? sc.code + ' ' : ''}${sc.size}×${sc.length === null || sc.length === undefined ? '?' : String(sc.length).replace('.', ',')}` : '')
      : 'montaj deliği yok';
  }

  function renderAll() {
    renderReview();
    renderCardStatus();
    renderSteps();
    renderPipeline();
    renderLoopTimeline();
    renderSolidState();
    renderFinal();
    renderOutputs();
    renderKutu();
    renderViewerState();
    syncAppearance();
    syncMountMarks();
  }

  /* ---------- 3. adım: durum başlığı, özet çipleri, şerit, kontrol listesi (Temel), 3B durum etiketi ---------- */

  const LEVEL_SR = { error: 'Hata', warn: 'Uyarı', ok: 'Tamam', info: 'Bilgi' };
  const kutuDrawn = { chips: null, list: null }; // son çizilen çipler ve kontrol listesi
  /** Düzey simgesi; "run" dönen simgedir. Simge yalnız düzey değişince yeniden yazılır (dönme animasyonu her çizimde baştan başlamasın) */
  function setToneIcon(el, tone) {
    if (el.dataset.tone === tone) return;
    el.dataset.tone = tone;
    el.innerHTML = tone === 'run' ? '<span class="spinner" aria-hidden="true"></span>' : lvlIcon(tone);
  }

  /** Kontrol listesi satırı: sorun (açık hata ya da uyarı, aynı kural tek satır) ya da ilk üç sorunun cevabı */
  function checklistRow(it) {
    const sr = `<span class="vh">${LEVEL_SR[it.level] || ''}: </span>`;
    if (it.kind === 'problem') {
      const fid = it.fids[0];
      const fd = findingById(fid);
      const tid = `cl-${safeId(fid)}`;
      const d = `data-fid="${esc(fid)}" aria-describedby="${tid}"`;
      const acts = [];
      const fix = it.hasFix && fd ? fixList(fd)[0] : null;
      if (fix) acts.push(`<button type="button" class="btn sm" data-act="fix" data-fi="0" ${d}>${esc(fixLabel(fix))}</button>`);
      if (it.show) acts.push(`<button type="button" class="btn sm" data-act="show" ${d}>Göster</button>`);
      if (!fix) acts.push(`<button type="button" class="link-btn" data-act="edit-adv" ${d}>Gelişmiş'te düzenle</button>`);
      return `<li class="cl-row ${it.level}" data-fid="${esc(fid)}">${lvlIcon(it.level)}<div class="cl-body">` +
        `<span class="cl-title" id="${tid}">${sr}${esc(it.title)}</span><span class="cl-text">${esc(it.text)}</span>` +
        `${it.more > 0 ? `<span class="cl-more">ve ${it.more} yerde daha</span>` : ''}<div class="cl-actions">${acts.join('')}</div></div></li>`;
    }
    const tid = `cl-a-${it.id}`;
    const label = String(it.action || '').startsWith('port:') ? 'Değiştir' : { 'show-board': 'Göster', 'show-mount': 'Göster', 'goto-uretim': 'Değiştir' }[it.action];
    const act = label ? `<div class="cl-actions"><button type="button" class="btn sm" data-act="${it.action}" aria-describedby="${tid}">${label}</button></div>` : '';
    return `<li class="cl-row answer ${it.level}" data-answer="${it.id}">${lvlIcon(it.level)}<div class="cl-body">` +
      `<span class="cl-title" id="${tid}">${sr}${esc(it.title)}</span><span class="cl-text">${esc(it.text)}</span>${act}</div></li>`;
  }

  function renderKutu() {
    const d = state.design;
    // Kapak ayrı malzemeden: özet çiplerinde ve tolerans satırında gövde ile kapak ayrı adlanır
    const lidLabel = state.lidSel ? state.lidRules?.label || null : null;
    const list = buildChecklist({
      review: state.review, phase: phase(), design: d, mount: state.mount, materialLabel: state.rules?.label || '',
      lidMaterialLabel: lidLabel, hasResult: !!state.result,
    });
    const h = list.head;
    $('#kutu-head').dataset.tone = h.tone;
    setToneIcon($('#kutu-ico'), h.tone);
    $('#kutu-title-text').textContent = h.title;
    $('#kutu-sub-text').textContent = h.sub;
    $('#kutu-retry').hidden = !h.retry;
    const chips = d && !d.error && state.rules
      ? summaryChips({
        process: state.process, materialLabel: state.rules.label, lidLabel, lidProcess: state.lidSel?.process || null,
        mount: state.mount, mountCount: d.mount?.holes?.length || 0, sealing: state.sealing,
      })
      : [];
    const chipHtml = chips.map((c) => `<li>${esc(c)}</li>`).join('');
    if (kutuDrawn.chips !== chipHtml) { kutuDrawn.chips = chipHtml; $('#kutu-chips').innerHTML = chipHtml; }
    // Bağlantılar (Temel): tasarım yokken ya da hatalıyken gizli (yeni kart yüklenirken eski kartın satırları görünmesin)
    $('#kutu-ports').hidden = !(d && !d.error);
    // Şerit: kararlar henüz Ikra'ya bırakılmadıysa (Kutuyu tasarla bu kartta çalışmadı, proje dosyasından da açılmadı)
    $('#kutu-banner').hidden = !(d && !d.error && !state.instantRan && !state.fromProject);
    // Liste yalnız değişince yeniden çizilir (ekran okuyucu ve klavye kullanıcısının yeri her çizimde sıfırlanmasın)
    const listHtml = list.items.map(checklistRow).join('');
    if (kutuDrawn.list !== listHtml) { kutuDrawn.list = listHtml; rerender($('#checklist'), listHtml); }
    // 3B görünümün sağ üstündeki durum etiketi (1. adımda gizli: .box-only)
    const bs = $('#box-status');
    bs.hidden = !state.analysis;
    bs.dataset.tone = h.tone;
    setToneIcon($('#box-status-ico'), h.tone);
    $('#box-status-text').textContent = h.chip;
  }

  function announceStatus() {
    const r = state.review;
    if (!r) return;
    const key = `${r.phase}|${r.status}|${r.counts.error}|${r.counts.warn}`;
    if (key === state.lastStatus) return;
    const prev = state.lastStatus;
    state.lastStatus = key;
    if (!prev) return;
    ui.announce(`${r.phase === 'post' ? 'Son inceleme' : 'İnceleme'}: ${STATUS_LABEL[r.status]}, ${r.counts.error} hata, ${r.counts.warn} uyarı.`);
  }

  /* ---------- İnceleme paneli ---------- */

  function measureHtml(fd) {
    const m = Number.isFinite(fd.measured) ? fd.measured : null;
    const L = fd.limit;
    const unit = fd.unit || '';
    const sp = unit && unit !== '°' && unit !== '%' && !unit.startsWith('×') ? ' ' : ''; // °, % ve ×D sayıya bitişik (bulgu metniyle aynı)
    const fmt = (v) => `${fx(v)}${sp}${unit}`;
    const OP = { '>=': '≥', '<=': '≤', '>': '>', '<': '<', '=': '=' };
    if (m === null && (L === null || L === undefined)) return '';
    if (fd.op === 'in' && Array.isArray(L)) {
      if (m === null) return `<span class="req">Önerilen aralık:</span> <b>${fx(L[0])}–${fmt(L[1])}</b>`;
      const inside = m >= L[0] - 1e-9 && m <= L[1] + 1e-9;
      return `<b>${fmt(m)}</b> ${inside ? '∈' : '∉'} <b>${fx(L[0])}–${fmt(L[1])}</b> <span class="req">· önerilen aralık</span>`;
    }
    if (fd.op === 'multiple') return `<b>${m !== null ? fmt(m) : '–'}</b> <span class="req">· nozul katı:</span> <b>${Number.isFinite(L) ? fmt(L) : '–'}</b>`;
    if (!Number.isFinite(L)) return m !== null ? `<span class="req">Ölçülen:</span> <b>${fmt(m)}</b>` : '';
    if (m === null) return `<span class="req">Gerekli:</span> <b>${OP[fd.op] || ''} ${fmt(L)}</b>`;
    const rel = m < L - 1e-9 ? '<' : m > L + 1e-9 ? '>' : '=';
    return `<b>${fmt(m)}</b> ${rel} <b>${fmt(L)}</b>${fd.op && OP[fd.op] ? ` <span class="req">· gerekli ${OP[fd.op]} ${fmt(L)}</span>` : ''}`;
  }

  const fixLabel = (fix) => {
    // Sayısal parametre düzeltmesi: hangi değerin hangi parametreye yazılacağı etikette açıkça yazılır
    const fv = Number(fix?.value);
    if (fix && AUTO_KEYS.includes(fix.key) && PARAM_LABEL[fix.key] && Number.isFinite(fv)) return `Uygula: ${PARAM_LABEL[fix.key]} ${fx(fv)} mm`;
    if (fix?.key === TOOL_KEY && fix.value !== null && Number.isFinite(fv)) return `Uygula: ${TOOL_LABEL} Ø${fx(fv)} mm`;
    const l = String(fix?.label || 'Düzeltmeyi uygula').trim();
    const last = l.split(/\s+/).pop().toLocaleLowerCase('tr');
    return VERB_END.test(last) ? l : `Uygula: ${l}`;
  };
  const canShow = (fd) => canShowFinding(fd, !!state.result);
  const safeId = (id) => String(id).replace(/[^a-zA-Z0-9_-]/g, '_');

  /** Bulgunun eylem düğmeleri; describedBy: düğmeyi hangi bulgunun anlattığı (kart başlığı ya da grup öğesinin metni) */
  function findingActions(fd, describedBy) {
    const acts = [];
    const d = `data-fid="${esc(fd.id)}" aria-describedby="${describedBy}"`;
    // Birinci düzeltme birincil düğme; seçenekler (fixes[1..]) yanında ikincil düğme
    if (!fd.waived && fd.level !== 'ok') {
      fixList(fd).forEach((fix, i) => acts.push(`<button type="button" class="btn sm${i ? '' : ' primary'}" data-act="fix" data-fi="${i}" ${d}>${esc(fixLabel(fix))}</button>`));
    }
    if (canShow(fd)) acts.push(`<button type="button" class="btn sm" data-act="show" ${d}>Göster</button>`);
    if (!fd.waived && (fd.level === 'error' || fd.level === 'warn')) acts.push(`<button type="button" class="btn sm" data-act="waive" ${d}>Muaf tut</button>`);
    if (fd.waived) acts.push(`<button type="button" class="btn sm" data-act="unwaive" ${d}>Muafiyeti kaldır</button>`);
    return acts.length ? `<div class="fc-actions">${acts.join('')}</div>` : '';
  }
  /** "Neden?" açılır bölümü: kuralın gerekçesi, kaynakları ve kaynak güveni */
  function whyBlock(fd, key, label) {
    const info = fd.rule ? ruleInfo(fd.rule) : null;
    const why = fd.why || info?.why || '';
    const src = (Array.isArray(fd.source) && fd.source.length ? fd.source : info?.source) || [];
    const conf = fd.conf || info?.conf;
    if (!why && !src.length) return '';
    return `<details class="fc-why" data-open-key="${esc(key)}"${state.openSecs.has(key) ? ' open' : ''}><summary>Neden?<span class="vh"> ${esc(label || '')}</span></summary>
        ${why ? `<p>${esc(why)}</p>` : ''}
        ${src.length ? `<ul class="fc-src">${src.map((s) => `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}<span class="vh"> (yeni sekmede açılır)</span></a>` : esc(s.title)}</li>`).join('')}</ul>` : ''}
        ${conf ? `<p class="fc-conf">Kaynak güveni: ${esc(CONF_LABEL[conf] || conf)}</p>` : ''}</details>`;
  }
  const metaChips = (fd) => `<span class="part-chip">${esc(PART_LABEL[fd.part] || 'Genel')}</span>${fd.autoFixed ? '<span class="auto-chip">otomatik düzeltildi</span>' : ''}` +
    `${fd.fix && fd.fix.auto === false && !fd.waived ? '<span class="part-chip">öneri</span>' : ''}`;

  function findingCard(fd) {
    const lvl = fd.waived ? 'waived' : fd.level;
    const meas = measureHtml(fd);
    const hid = `fh-${safeId(fd.id)}`;
    const date = fd.waived?.date ? new Date(fd.waived.date).toLocaleDateString('tr-TR') : '';
    return `<article class="fcard ${lvl}" data-fid="${esc(fd.id)}" aria-labelledby="${hid}">
      <div class="fc-head">${lvlIcon(lvl)}<h4 id="${hid}">${esc(fd.title || fd.rule || 'Bulgu')}</h4></div>
      <div class="fc-meta"><span class="lvl-inline ${lvl}">${LEVEL_LABEL[lvl]}</span>${fd.rule ? `<span class="rule-id">${esc(fd.rule)}</span>` : ''}${metaChips(fd)}</div>
      ${meas ? `<p class="fc-measure">${meas}</p>` : ''}
      <p class="fc-text">${esc(fd.text)}</p>
      ${fd.waived ? `<p class="fc-waiver">Muaf tutuldu${date ? ` (${esc(date)})` : ''}: ${esc(fd.waived.reason)}</p>` : ''}
      ${whyBlock(fd, `why:${fd.id}`, fd.title)}
      ${findingActions(fd, hid)}
    </article>`;
  }

  /* Tekrarlanan bulgular: aynı kural + düzey + kategori tek grup kartında ("PORT-RECESS · 3 bulgu"); öğe eylemleri ayrı */
  const catOf = (fd) => (CAT_ORDER.includes(fd.cat) ? fd.cat : 'genel');
  const grpKey = (fd) => `grp:${fd.level}:${catOf(fd)}:${fd.rule || fd.id}`;
  /** Açılır bölüm durumu: kullanıcı açtıysa/kapattıysa o; yoksa varsayılan */
  const discOpen = (key, defOpen) => state.openSecs.has(key) || (defOpen && !state.openSecs.has(`!${key}`));
  /** Başlık içinde düğme deseni (APG açılır bölüm): başlık düzeyi korunur, düğme aria-expanded ile durumu bildirir */
  const discBtn = (key, ctrl, open, inner, cls = '') =>
    `<button type="button" class="disc-btn${cls ? ' ' + cls : ''}" data-disclosure data-open-key="${esc(key)}" aria-expanded="${open}" aria-controls="${ctrl}"><span class="disc-chev" aria-hidden="true"></span>${inner}</button>`;

  /** Grup öğesi; parça bütün öğelerde aynıysa (grup başlığında yazılı) parça etiketi tekrarlanmaz */
  function groupItem(fd, samePart) {
    const lvl = fd.waived ? 'waived' : fd.level;
    const tid = `ft-${safeId(fd.id)}`;
    const meas = measureHtml(fd);
    const meta = samePart ? metaChips(fd).replace(/^<span class="part-chip">[^<]*<\/span>/, '') : metaChips(fd);
    return `<li class="fitem ${lvl}" data-fid="${esc(fd.id)}">
        ${meta ? `<div class="fc-meta">${meta}</div>` : ''}
        ${meas ? `<p class="fc-measure">${meas}</p>` : ''}
        <p class="fc-text" id="${tid}">${esc(fd.text)}</p>
        ${findingActions(fd, tid)}
      </li>`;
  }

  function groupCard(level, list) {
    const fd0 = list[0];
    const key = grpKey(fd0);
    const sid = safeId(key);
    const open = discOpen(key, level === 'error'); // hatalar açık gelir; uyarı ve bilgi grupları kapalı (gürültü)
    const title = fd0.title || ruleInfo(fd0.rule)?.title || fd0.rule || 'Bulgu';
    const parts = [...new Set(list.map((fd) => PART_LABEL[fd.part] || 'Genel'))];
    const inner = `${lvlIcon(level)}<span class="fgrp-text"><span class="fgrp-title">${esc(title)}</span> ` +
      `<span class="fgrp-meta"><span class="rule-id">${esc(fd0.rule || '')}</span> · ${list.length} bulgu · ${esc(parts.join(', '))}</span></span>`;
    return `<section class="fgrp ${level}">
      <h4 class="fgrp-head" id="gh-${sid}">${discBtn(key, `gb-${sid}`, open, inner)}</h4>
      <div class="fgrp-body" id="gb-${sid}"${open ? '' : ' hidden'}>
        ${whyBlock(fd0, `why:${key}`, title)}
        <ul class="fgrp-list">${list.map((fd) => groupItem(fd, parts.length === 1)).join('')}</ul>
      </div>
    </section>`;
  }

  /** Bir kategorideki bulgular: tekrarlanan kural grup kartında, diğerleri tek kart (ilk görülme sırası korunur) */
  function catItems(level, xs) {
    const byRule = new Map();
    for (const fd of xs) {
      const k = fd.rule || fd.id;
      if (!byRule.has(k)) byRule.set(k, []);
      byRule.get(k).push(fd);
    }
    return [...byRule.values()].map((list) => (list.length > 1 ? groupCard(level, list) : findingCard(list[0]))).join('');
  }

  /** Bulgu görünür olsun diye düzey bölümü ve grup kartı açılır (ör. muafiyet kaldırılınca bulgu kapalı gruba dönerse) */
  function revealFinding(fd) {
    if (!fd || fd.level === 'ok') return;
    for (const k of [`lvl:${fd.level}`, grpKey(fd)]) { state.openSecs.add(k); state.openSecs.delete(`!${k}`); }
  }

  const countsText = (c) => {
    const parts = [[c.error, 'hata'], [c.warn, 'uyarı'], [c.info, 'bilgi'], [c.ok, 'geçti'], [c.waived, 'muaf']].filter(([n]) => n > 0).map(([n, l]) => `${n} ${l}`);
    return parts.length ? parts.join(' · ') : 'bulgu yok';
  };

  /** Kural etiketi: geçen satırda yalnızca kimlik (katalog başlığı sorunu anlattığından "geçti" metniyle çelişmesin) */
  const ruleTag = (fd) => (fd.rule ? `<span class="rule-id">${esc(fd.rule)}${fd.level !== 'ok' && fd.title ? ` · ${esc(fd.title)}` : ''}</span>` : '');

  /** Değişikliği tetikleyen bulgunun ölçüsü (loop.js changes[]: measured / limit / op / unit varsa) */
  const changeCause = (c) => {
    const has = Number.isFinite(c?.measured) || Number.isFinite(c?.limit) || (Array.isArray(c?.limit) && c.limit.length === 2);
    const m = has ? measureHtml(c) : '';
    return m ? `<span class="chg-cause"><span class="req">neden:</span> ${m}</span>` : '';
  };

  function changeRow(c, i) {
    const info = ruleInfo(c.rule);
    const lbl = PARAM_LABEL[c.key] || c.key;
    const key = `chg:${c.rule}:${c.key}:${c.iter}`;
    const trig = c.level ? `${(LEVEL_LABEL[c.level] || c.level).toLocaleLowerCase('tr')} düzeyindeki bulgu nedeniyle` : '';
    const src = info?.source || [];
    const why = info?.why || '';
    return `<li class="chg"><span class="chg-main">${esc(lbl)} <span class="chg-val">${fx(c.from)} → ${fx(c.to)} mm</span></span>
      <span class="chg-sub"><span class="rule-id">${esc(c.rule || '')}</span> ${esc(c.title || info?.title || '')} · tur ${c.iter + 1}${trig ? ` · ${esc(trig)}` : ''}</span>
      ${changeCause(c)}
      ${why || src.length ? `<details class="fc-why chg-why" data-open-key="${esc(key)}"${state.openSecs.has(key) ? ' open' : ''}><summary>Neden?<span class="vh"> ${esc(lbl)} ${fx(c.from)} → ${fx(c.to)} mm</span></summary>
        ${why ? `<p>${esc(why)}</p>` : ''}
        ${src.length ? `<ul class="fc-src">${src.map((s) => `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}<span class="vh"> (yeni sekmede açılır)</span></a>` : esc(s.title)}</li>`).join('')}</ul>` : ''}</details>` : ''}
      <button type="button" class="btn sm" data-act="revert" data-ci="${i}" aria-label="Geri al: ${esc(lbl)} ${fx(c.from)} mm değerinde kilitlenir">Geri al</button></li>`;
  }
  function rejectedRow(c) {
    const info = ruleInfo(c.rule);
    const intro = (c.introduced || []).filter(Boolean);
    return `<li class="chg rejected"><span class="chg-main">${esc(PARAM_LABEL[c.key] || c.key)} <span class="chg-val">${fx(c.from)} → ${fx(c.to)} mm</span></span>
      <span class="chg-sub"><span class="rule-id">${esc(c.rule || '')}</span> ${esc(info?.title || '')} · tur ${c.iter + 1} · ${esc(REJECT_WHY[c.why] || c.why || '')}` +
      `${intro.length ? ` · yeni bulgu doğururdu: ${intro.map((r) => `${esc(r)} (${esc(ruleInfo(r)?.title || '')})`).join(', ')}` : ''}` +
      `${c.envelope ? ` · ${esc(envRejectText(c.envelope))}` : ''}</span>${changeCause(c)}</li>`;
  }

  function renderReview() {
    const body = $('#review-body');
    const r = state.review;
    const badge = $('#review-badge');
    if (!r) { badge.classList.add('hidden'); return; }
    const proc = state.index.processes.find((p) => p.id === state.process);
    const ph = phase();
    $('#review-phase').textContent = r.phase === 'post' ? 'Son inceleme' : ph === 'building' ? 'Ön inceleme · model bekleniyor' : 'Ön inceleme';
    // Rozet en kötü açık düzeyin sayısını rengiyle gösterir (hata varsa hata sayısı): 3B durum etiketiyle ("Kontrol: N hata") aynı sayı
    const issues = r.counts.error || r.counts.warn;
    badge.classList.toggle('hidden', !issues);
    badge.className = `count-badge ${r.counts.error ? 'error' : r.counts.warn ? 'warn' : ''}${issues ? '' : ' hidden'}`;
    badge.innerHTML = issues ? `${issues}<span class="vh"> ${r.counts.error ? 'hata' : 'uyarı'}</span>` : '';
    badge.setAttribute('aria-label', `${r.counts.error} hata, ${r.counts.warn} uyarı`);

    const open = r.findings.filter((fd) => !fd.waived && fd.level !== 'ok');
    const waived = r.findings.filter((fd) => fd.waived);
    const passed = r.findings.filter((fd) => !fd.waived && fd.level === 'ok');
    const flt = state.filter;
    const lvlCount = (l) => open.filter((fd) => fd.level === l).length;
    const cats = CAT_ORDER.filter((c) => open.some((fd) => fd.cat === c));
    if (flt.cat !== 'all' && !cats.includes(flt.cat)) flt.cat = 'all';
    const shown = open.filter((fd) => (flt.level === 'all' || fd.level === flt.level) && (flt.cat === 'all' || fd.cat === flt.cat));
    // Bölümler başlık + düğme deseniyle: panel H2 → bölüm H3 → bulgu / grup H4 (başlıkla gezinme bozulmaz).
    // <section> öğelerine bilerek ad verilmez: her biri ayrı "bölge" işaretine dönüşüp yer işareti listesini kalabalıklaştırmasın.
    const sec = (key, title, count, inner, defOpen = false) => {
      const isOpen = discOpen(key, defOpen);
      const sid = safeId(key);
      return `<section class="rv-section"><h3 class="rv-head" id="sh-${sid}">` +
        discBtn(key, `sb-${sid}`, isOpen, `<span class="rv-title">${title}</span> <span class="count-badge">${count}</span>`) +
        `</h3><div class="rv-body" id="sb-${sid}"${isOpen ? '' : ' hidden'}>${inner}</div></section>`;
    };

    // Açık hata ya da uyarı varken bilgi bölümü kapalı gelir (kullanıcı açarsa açık kalır; "Bilgi" süzgeci açar)
    const hasIssues = lvlCount('error') + lvlCount('warn') > 0;
    const groups = ['error', 'warn', 'info'].map((l) => {
      const list = shown.filter((fd) => fd.level === l);
      if (!list.length) return '';
      const byCat = CAT_ORDER.map((c) => [c, list.filter((fd) => catOf(fd) === c)]).filter(([, xs]) => xs.length);
      const key = `lvl:${l}`;
      const isOpen = discOpen(key, l !== 'info' || !hasIssues || flt.level === 'info');
      const head = `${lvlIcon(l)}<span class="rv-title">${LEVEL_PLURAL[l]}</span> <span class="count-badge ${l === 'info' ? '' : l}">${list.length}</span>`;
      return `<section class="fgroup ${l}"><h3 class="rv-head" id="lvh-${l}">${discBtn(key, `lvb-${l}`, isOpen, head)}</h3>` +
        `<div class="fgroup-body" id="lvb-${l}"${isOpen ? '' : ' hidden'}>` +
        // Kategori adı başlık değil grup etiketidir: başlık düzeyi bulgu başlıklarında (h4) kalır
        byCat.map(([c, xs], ci) => `<div class="fcat" role="group" aria-labelledby="fcat-${l}-${ci}"><p class="fcat-title" id="fcat-${l}-${ci}">${esc(CAT_LABEL[c] || c)}</p>${catItems(l, xs)}</div>`).join('') +
        '</div></section>';
    }).join('');

    // Hiçbir bulguyla eşleşmeyen muafiyetler: gerekçesiyle listelenir, kaldırılabilir
    const stale = r.stale || [];
    const staleRow = (w) => {
      const title = w.title || ruleInfo(w.rule)?.title || 'Bulgu';
      const date = w.date ? new Date(w.date).toLocaleDateString('tr-TR') : '';
      const u = w.worse?.unit ? (w.worse.unit === '°' || w.worse.unit === '%' || w.worse.unit.startsWith('×') ? w.worse.unit : ` ${w.worse.unit}`) : '';
      // Sınır da değiştiyse (ör. gereksinim sıcaklığı) iki sapma yan yana: 100 °C < 105 °C → 100 °C < 120 °C
      const cmp = (m, L) => `${fx(m)}${u} ${m < L ? '<' : m > L ? '>' : '='} ${fx(L)}${u}`;
      const worse = !w.worse ? '' : w.worse.unitChanged ? 'ölçü birimi değişti · '
        : w.worse.limitChanged ? `sapma kötüleşti: ${cmp(w.worse.from, w.worse.fromLimit)} → ${cmp(w.worse.to, w.worse.toLimit)} · `
          : `ölçü kötüleşti: ${fx(w.worse.from)}${u} → ${fx(w.worse.to)}${u} · `;
      return `<li class="chg stale" data-wid="${esc(w.id)}"><span class="chg-main">${esc(title)}</span>
        <span class="chg-sub">${w.rule ? `<span class="rule-id">${esc(w.rule)}</span> · ` : ''}${esc(worse)}${date ? `${esc(date)} · ` : ''}gerekçe: ${esc(w.reason || '–')}</span>
        <button type="button" class="btn sm" data-act="unstale" data-wid="${esc(w.id)}" aria-label="Eşleşmeyen muafiyeti kaldır: ${esc(title)}">Kaldır</button></li>`;
    };
    const staleHtml = stale.length ? sec('sec:stale', `${lvlIcon('waived')} Eşleşmeyen muafiyetler`, stale.length,
      `<p class="muted small">Bu muafiyetler artık bulgularını örtmüyor: sorun giderilmiş, bulgunun metni (ör. parça ya da açıklama) değişmiş ya da muafiyet verildikten sonra ölçü veya sınır kötüleşmiş olabilir. Sayılar bulgu kimliğine girmez: ölçü ve sınır aynı kalır ya da iyileşirse muafiyet bulgusunu örtmeye devam eder; biri kötüleşirse (ör. gereksinim sıcaklığı yükseltilirse) burada listelenir ve bulgu yeniden açılır. Yeni bir sorunu sessizce örtmemesi için başka bulguya aktarılmaz; gerekiyorsa ilgili bulgu yeniden muaf tutulmalı.</p>
       <ul class="rv-list">${stale.map(staleRow).join('')}</ul>${stale.length > 1 ? '<div class="row"><button type="button" class="btn sm" data-act="unstale-all">Tümünü kaldır</button></div>' : ''}`, true) : '';

    const chips = [['all', 'Tümü', open.length], ['error', 'Hata', lvlCount('error')], ['warn', 'Uyarı', lvlCount('warn')], ['info', 'Bilgi', lvlCount('info')]]
      .map(([id, label, n]) => `<button type="button" class="chip" role="radio" data-flevel="${id}" aria-checked="${flt.level === id}">${label} <span class="chip-sub">${n}</span></button>`).join('');
    const catSel = `<label class="vh" for="rv-cat">Kategori süzgeci</label><select id="rv-cat"><option value="all">Tüm kategoriler</option>${cats.map((c) => `<option value="${c}" ${flt.cat === c ? 'selected' : ''}>${esc(CAT_LABEL[c] || c)}</option>`).join('')}</select>`;

    const ctx = [proc?.label, state.rules?.label, state.lidSel && state.lidRules ? `kapak ${state.lidRules.label}` : null].filter(Boolean).join(' · ');
    const html = `
      <div class="verdict ${r.status}">${lvlIcon(STATUS_ICON[r.status])}<div class="v-title">${STATUS_LABEL[r.status]}</div>
        <div class="v-counts">${countsText(r.counts)}</div>
        <div class="v-ctx">${r.phase === 'post' ? 'Son inceleme: katı model dahil' : 'Ön inceleme (parametrik): katı model doğrulaması bekleniyor'} · ${esc(ctx)}</div></div>
      <div class="loop-log"><div><strong>İnceleme döngüsü:</strong> ${r.iterations} tur · ${r.changes.length} otomatik düzeltme · durma nedeni: ${esc(STOP_SHORT[r.stop] || r.stop || '–')}</div>
        <div class="why">${esc(STOP_TEXT[r.stop] || '')}</div></div>
      ${sec('sec:changes', 'Otomatik düzeltmeler', r.changes.length, r.changes.length
        ? `<ul class="rv-list">${r.changes.map(changeRow).join('')}</ul><p class="muted small">“Geri al” parametreyi önceki değerinde kilitler; ilgili bulgu kullanıcı kararı olarak kalır.</p>`
        : '<p class="empty-list">Otomatik düzeltme gerekmedi ya da uygulanabilir güvenli düzeltme yok.</p>', true)}
      ${r.rejected.length ? sec('sec:rejected', 'Denendi, uygulanmadı', r.rejected.length, `<ul class="rv-list">${r.rejected.map(rejectedRow).join('')}</ul>`) : ''}
      <div class="filters" role="radiogroup" aria-label="Bulgu düzeyi süzgeci">${chips}${catSel}</div>
      ${groups || `<p class="empty-list">${open.length ? 'Süzgece uyan bulgu yok.' : 'Açık bulgu yok: tüm kontroller geçti ya da muaf tutuldu.'}</p>`}
      ${waived.length ? sec('sec:waived', `${lvlIcon('waived')} Muaf tutulanlar`, waived.length, waived.map(findingCard).join('')) : ''}
      ${staleHtml}
      ${sec('sec:passed', `${lvlIcon('ok')} ${passed.length} kontrol geçti`, passed.length, passed.length
        ? `<ul class="passed">${passed.map((fd) => `<li>${lvlIcon('ok')}<span>${esc(fd.text)}${fd.autoFixed ? ' <span class="auto-chip">otomatik düzeltildi</span>' : ''}</span><span class="rule-id">${esc(fd.rule || '')}</span></li>`).join('')}</ul>`
        : '<p class="empty-list">Henüz geçen kontrol yok.</p>')}`;
    rerender(body, html);
  }

  const findingById = (id) => (state.review?.findings || []).find((fd) => fd.id === id) || null;

  // Açık/kapalı bölümler yeniden çizimde korunur ("toggle" kabarcıklanmaz: yakalama evresinde dinlenir)
  $('#review-body').addEventListener('toggle', (e) => {
    const det = e.target;
    const key = det?.dataset?.openKey;
    if (!key) return;
    if (det.open) { state.openSecs.add(key); state.openSecs.delete(`!${key}`); } else { state.openSecs.delete(key); state.openSecs.add(`!${key}`); }
  }, true);
  // Başlık + düğme açılır bölümleri (main.js açıp kapatır ve "ikra:disclosure" yayar): durum yeniden çizimde korunur
  const rememberDisclosure = (e) => {
    const key = e.detail?.key;
    if (!key) return;
    if (e.detail.open) { state.openSecs.add(key); state.openSecs.delete(`!${key}`); } else { state.openSecs.delete(key); state.openSecs.add(`!${key}`); }
  };
  $('#review-body').addEventListener('ikra:disclosure', rememberDisclosure);
  $('#review-body').addEventListener('change', (e) => {
    if (e.target.id === 'rv-cat') { state.filter.cat = e.target.value; renderReview(); $('#rv-cat')?.focus(); }
  });
  $('#review-body').addEventListener('click', (e) => {
    const fl = e.target.closest('[data-flevel]');
    if (fl) {
      state.filter.level = fl.dataset.flevel;
      // Düzey süzgeci seçilince o düzeyin bölümü (kapatılmış olsa da) açılır
      if (fl.dataset.flevel !== 'all') { state.openSecs.add(`lvl:${fl.dataset.flevel}`); state.openSecs.delete(`!lvl:${fl.dataset.flevel}`); }
      renderReview();
      return;
    }
    const btn = e.target.closest('[data-act]');
    if (btn) handleFindingAction(btn);
  });
  $('#checklist').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (btn) handleFindingAction(btn);
  });

  /**
   * Bulgu eylemleri: inceleme paneli (Gelişmiş) ve 3. adımın kontrol listesi (Temel) aynı işleyiciyi kullanır.
   * Kontrol listesinden gelen düzeltmede satır kalkarsa odak aynı sıradaki satıra geçer (inceleme başlığı Temel'de görünmez).
   */
  function handleFindingAction(btn) {
    const act = btn.dataset.act;
    const fromList = !!btn.closest('#checklist');
    if (act === 'revert') { revertChange(Number(btn.dataset.ci)); return; }
    if (act === 'unstale') { removeStale([btn.dataset.wid]); return; }
    if (act === 'unstale-all') { removeStale((state.review?.stale || []).map((w) => w.id)); return; }
    if (act === 'show-board') { showBoard(); return; }
    if (act === 'show-mount') { showMount(); return; }
    if (act === 'goto-uretim') { ui.selectStep('uretim', { focus: true }); return; }
    // Kontrol listesinin port satırı (IP): sızdırmazlık yolu Gelişmiş görünümün port listesinde değişir
    if (String(act).startsWith('port:')) { if (ui.uiMode() !== 'advanced') ui.setUiMode('advanced'); openPortEditor(act.slice(5), { field: 'seal' }); return; }
    const fd = findingById(btn.dataset.fid);
    if (!fd) return;
    if (act === 'fix') fixFinding(fd, Number(btn.dataset.fi) || 0, fromList ? { refocus: listFocus(btn) } : {});
    else if (act === 'show') showFinding(fd, { fromList });
    else if (act === 'edit-adv') editInAdvanced(fd);
    else if (act === 'waive') openWaiver(fd);
    else if (act === 'unwaive') unwaive(fd);
  }

  /** Kontrol listesi satırı kalkarsa odaklanacak öğe: aynı sıradaki (yoksa önceki) satırın ilk düğmesi, liste boşsa 3. adım başlığı */
  function listFocus(btn) {
    const li = btn.closest('li');
    const idx = li?.parentElement ? [...li.parentElement.children].indexOf(li) : 0;
    return () => {
      const rows = [...$('#checklist').children];
      for (const r of [...rows.slice(idx), ...rows.slice(0, idx).reverse()]) {
        const b = r.querySelector('[data-act]');
        if (b) return b;
      }
      return $('#kutu-title');
    };
  }

  /** Odak kaybolduysa (kart yeniden çizildi ya da kalktı) verilen öğeye, o yoksa yedeğe (seçici ya da işlev), o da yoksa inceleme başlığına dön */
  function keepFocus(selector, fallback = '#review-title') {
    setTimeout(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const pick = (s) => (typeof s === 'function' ? s() : s ? document.querySelector(s) : null);
      const el = pick(selector) || pick(fallback);
      el?.focus({ preventScroll: false });
    }, 30);
  }

  /** fi: düzeltme seçeneğinin sırası (fixList; 0 = birincil düzeltme); refocus: odak kaybolursa gidilecek öğe (kontrol listesi) */
  async function fixFinding(fd, fi = 0, { refocus = null } = {}) {
    const fix = fixList(fd)[fi] || fd.fix;
    if (!fix) return;
    // Ayar değiştirmeyen yönlendirme: portun düzeltme alanları açılır, değer kullanıcıdan (alanlar Gelişmiş görünümdedir)
    if (fix.key === 'portEdit') { if (ui.uiMode() !== 'advanced') ui.setUiMode('advanced'); openPortEditor(fix.value, { field: fix.field || null }); return; }
    // RF kart tarafı (V2.19.2): seçim kullanıcıdan, Gelişmiş'teki panel satırında
    if (fix.key === 'panelBoard') { if (ui.uiMode() !== 'advanced') ui.setUiMode('advanced'); openPanelBoard(fix.value); return; }
    const before = numericFixText(fix);
    state.actionLabel = `Düzeltme: ${fd.title}`;
    // Geri alma kaydı düzeltmenin adını taşır (alt işlevler kendi genel etiketlerini yazsa da)
    state.fixActionLabel = `Düzeltme: ${fd.title}`;
    // Malzeme değişikliği gibi düzeltmeler kural dosyasını yükler (eşzamansız): bildirim geçmiş kaydından sonra
    const ok = await Promise.resolve(applyFix(fix.key, fix.value, fix)).catch((err) => { console.error(err); return false; }).finally(() => { state.fixActionLabel = null; });
    if (!ok) { ui.toast('Bu öneri otomatik uygulanamıyor; ilgili ayar elle değiştirilmeli.'); return; }
    toastUndo(`Düzeltme uygulandı: ${fd.title}${before ? ` — ${before}` : ''}.`);
    if (refocus) keepFocus(null, refocus);
    else keepFocus(`#review-body [data-fid="${CSS.escape(fd.id)}"] [data-act]`);
  }
  /** Seçim düzeltmesinin etiketi ("Helicoil seç", "Pencere yap") bildirimde geçmiş zamanla: "Helicoil seçildi" */
  const PAST_TENSE = { 'Açıklığı aç': 'açıklık açıldı', 'Pencere yap': 'pencere yapıldı', 'Çentik yap': 'çentik yapıldı', 'Bu deliği kullanma': 'delik kullanım dışı bırakıldı' };
  const pastTense = (label) => {
    const s = String(label || '').trim();
    if (PAST_TENSE[s]) return PAST_TENSE[s];
    const m = /^(.*\S)\s+(seç|yap|uygula|ekle|kaldır)$/.exec(s);
    return m ? `${m[1]} ${{ seç: 'seçildi', yap: 'yapıldı', uygula: 'uygulandı', ekle: 'eklendi', kaldır: 'kaldırıldı' }[m[2]]}` : s;
  };
  const numericFixText = (fix) => {
    if (fix && (fix.key === 'material' || fix.key === 'lidMaterial')) {
      const pid = fix.key === 'lidMaterial' ? state.lidSel?.process : state.process;
      const m = state.index.processes.find((p) => p.id === pid)?.materials.find((x) => x.id === fix.value);
      return `${fix.key === 'lidMaterial' ? 'kapak malzemesi' : 'malzeme'} ${m?.label || fix.value} seçildi`;
    }
    if (fix?.key === 'lidSel') {
      const [pid, mid] = String(fix.value).split('/');
      const m = state.index.processes.find((p) => p.id === pid)?.materials.find((x) => x.id === mid);
      return `kapak malzemesi ${m?.label || fix.value} seçildi`;
    }
    if (fix?.key === TOOL_KEY) {
      const was = state.toolDiameter ?? ruleToolD();
      const to = fix.value === null || fix.value === '' ? null : Number(fix.value);
      const rWith = Number(fix.with?.cornerRadius);
      const rTxt = Number.isFinite(rWith) && state.locks.has('cornerRadius') && Math.abs(rWith - state.params.cornerRadius) > 1e-6
        ? `, ${PARAM_LABEL.cornerRadius.toLocaleLowerCase('tr')} ${fx(state.params.cornerRadius)} → ${fx(rWith)} mm` : '';
      return to === null ? `${TOOL_LABEL.toLocaleLowerCase('tr')} kural değerine döndü`
        : `${TOOL_LABEL.toLocaleLowerCase('tr')} ${was !== null ? `Ø${fx(was)} → ` : ''}Ø${fx(to)} mm (kilitlendi)${rTxt}`;
    }
    if (!fix || !AUTO_KEYS.includes(fix.key) || !Number.isFinite(Number(fix.value))) return pastTense(fix?.label);
    return `${PARAM_LABEL[fix.key]} ${fx(state.params[fix.key])} → ${fx(Number(fix.value))} mm (kilitlendi)`;
  };

  /** fromList: kontrol listesinden (Temel); odak düğmede kalır, dar ekranda 3B görünüm kaydırılarak gösterilir */
  function showFinding(fd, { fromList = false } = {}) {
    const ok = viewer.focus({ partId: fd.focus && Number.isFinite(fd.focus.partId) ? fd.focus.partId : null, part: fd.part });
    syncDock(); // gizli parça gösterilmek için açıldıysa görünüm düğmeleri de güncellenir
    if (!ok) { ui.toast('Bu bulgu için 3B görünümde gösterilecek bir konum yok.'); return; }
    if (fromList) revealViewer();
    else if (ui.isDrawer()) { ui.closeReview(); $('#viewer').focus({ preventScroll: true }); $('#viewer-wrap').scrollIntoView({ block: 'nearest' }); }
    ui.announce(`${fd.title}: 3B görünümde vurgulandı.`);
  }

  /** Tek sütunlu dar ekranda 3B görünüm adım panelinin üstündedir: gösterilen yer görünür olsun diye oraya kaydırılır */
  function revealViewer() {
    if (window.matchMedia('(max-width: 767px)').matches) $('#viewer-wrap').scrollIntoView({ block: 'nearest' });
  }

  /** Kontrol listesi › Kart › Göster: kutu şeffaflaştırılır (PCB gizliyse görünür olur), kamera karta yaklaşır */
  function showBoard() {
    for (const sel of ['[data-enc="transparent"]', '[data-enc="pcb"]']) {
      const b = document.querySelector(sel);
      if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
    }
    const id = state.analysis?.board?.partId;
    // Kartın kendisi dar çerçevelenir (bileşen bulgularının 2,4 payı kartı kutuyla birlikte uzaktan gösterirdi)
    if (!viewer.focus({ partId: Number.isFinite(id) ? id : null, margin: 1.25 })) { ui.toast('Kart 3B görünümde gösterilemiyor.'); return; }
    revealViewer();
    ui.announce('Kart 3B görünümde vurgulandı; kutu şeffaflaştırıldı.');
  }

  /** Kontrol listesi › Montaj › Göster: montaj yerleri vurgulanır (gövde gizliyse görünür olur), kamera taban izini çerçeveler */
  function showMount() {
    const base = document.querySelector('[data-enc="base"]');
    if (base && base.getAttribute('aria-pressed') !== 'true') base.click();
    if (!setMountView(true, { frame: true })) { ui.toast('Montaj yerleri katı model hazır olunca gösterilir.'); return; }
    revealViewer();
    ui.announce('Montaj yerleri 3B görünümde vurgulandı.');
  }

  /**
   * "Gelişmiş'te düzenle": Gelişmiş görünüme geçer; bulgunun düzeltildiği kartı (3. adım) ya da seçim grubunu (2. adım)
   * açar ve odaklar. Kartı olmayan bulgu (ör. katı model, RF) Kontrol panelinde gösterilir.
   */
  function editInAdvanced(fd) {
    ui.setUiMode('advanced');
    const cat = ctrlCat(fd);
    const target = document.querySelector(`#panel-design [data-cat="${cat}"]`) || document.querySelector(`#panel-req [data-cat="${cat}"]`);
    if (!target) {
      state.filter = { level: 'all', cat: 'all' };
      revealFinding(fd);
      renderReview();
      ui.openKontrol(null, { focus: false });
      setTimeout(() => (document.querySelector(`#review-body [data-fid="${CSS.escape(fd.id)}"] [data-act]`) || $('#review-title'))?.focus(), 40);
      return;
    }
    ui.selectStep(target.closest('#panel-req') ? 'uretim' : 'kutu');
    const tg = target.querySelector('[data-disclosure]');
    if (tg && tg.getAttribute('aria-expanded') !== 'true') tg.click();
    const el = tg || target.querySelector('[role="radio"][tabindex="0"]') || target.querySelector('button:not([disabled]), input, select');
    target.scrollIntoView({ block: 'start' }); // açılan kartın içeriği görünsün diye kart panelin üstüne gelir
    el?.focus({ preventScroll: true });
  }

  function revertChange(i) {
    const c = state.loop?.changes?.[i];
    if (!c) return;
    const lbl = PARAM_LABEL[c.key] || c.key;
    if (c.key === TOOL_KEY) {
      // Döngü takım çapını değiştirdiyse: önceki değerde kilitlenir (önceki değer yoksa kural değeri, kilitsiz)
      state.toolDiameter = validToolD(Number(c.from)) ? Number(c.from) : null;
    } else {
      if (!state.params || !(c.key in state.params)) return;
      state.params[c.key] = c.from;
      state.locks.add(c.key);
    }
    state.actionLabel = `Otomatik düzeltme geri alındı: ${lbl}`;
    update();
    toastUndo(c.key === TOOL_KEY && state.toolDiameter === null
      ? `Otomatik düzeltme geri alındı: ${lbl} kural değerine döndü.`
      : `Otomatik düzeltme geri alındı: ${lbl} ${fx(c.from)} mm değerinde kilitlendi.`);
    keepFocus('#review-body [data-act="revert"]');
  }

  /* Muafiyet penceresi: gerekçe zorunlu (en az 3 karakter) */
  const wDialog = $('#waiver-dialog');
  let waiverTarget = null;
  function openWaiver(fd) {
    waiverTarget = fd;
    const meas = measureHtml(fd);
    $('#waiver-finding').innerHTML = `<strong>${lvlIcon(fd.level)} ${esc(fd.title)}</strong>${fd.rule ? ` <span class="rule-id">${esc(fd.rule)}</span>` : ''}` +
      `${meas ? `<span class="fc-measure">${meas}</span>` : ''}<span>${esc(fd.text)}</span>`;
    const ta = $('#waiver-reason');
    ta.value = '';
    ta.setAttribute('aria-invalid', 'false');
    $('#waiver-err').textContent = '';
    wDialog.showModal();
    ta.focus();
  }
  $('#waiver-cancel').addEventListener('click', () => wDialog.close());
  $('#waiver-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const ta = $('#waiver-reason');
    const reason = ta.value.trim();
    if (reason.length < 3) {
      ta.setAttribute('aria-invalid', 'true');
      $('#waiver-err').textContent = 'Gerekçe en az 3 karakter olmalı.';
      ta.focus();
      return;
    }
    const fd = waiverTarget;
    wDialog.close();
    if (!fd) return;
    // post: katı model sonrası bulgu (model güncel değilken eşleşmeyen sayılmaz)
    const post = (state.post || []).some((x) => x.id === fd.id);
    // Ölçü kaydı (measured/limit/op/unit, metin): ölçü sonradan kötüleşirse muafiyet bulguyu örtmez (review.js applyWaiver)
    const meas = Number.isFinite(fd.measured) ? { measured: fd.measured, limit: Number.isFinite(fd.limit) ? fd.limit : null, op: fd.op || null, unit: fd.unit ?? null } : {};
    state.waivers = { ...state.waivers, [fd.id]: { reason, date: new Date().toISOString().slice(0, 10), rule: fd.rule || null, title: fd.title || '', text: fd.text || '', ...meas, ...(post ? { post: true } : {}) } };
    state.openSecs.add('sec:waived');
    state.actionLabel = `Muafiyet: ${fd.title}`;
    update();
    toastUndo(`Muaf tutuldu: ${fd.title}.`);
    setTimeout(() => document.querySelector(`#review-body [data-act="unwaive"][data-fid="${CSS.escape(fd.id)}"]`)?.focus(), 40);
  });
  function unwaive(fd) {
    const next = { ...state.waivers };
    delete next[fd.id];
    state.waivers = next;
    revealFinding(fd); // bulgu kapalı bir grup kartına dönerse odak gizli düğmede kalmasın
    state.actionLabel = `Muafiyet kaldırıldı: ${fd.title}`;
    update();
    toastUndo(`Muafiyet kaldırıldı: ${fd.title}.`);
    keepFocus(`#review-body [data-fid="${CSS.escape(fd.id)}"] [data-act]`);
  }
  /** Eşleşmeyen muafiyet kayıtlarını sil (geri alınabilir) */
  function removeStale(ids) {
    const list = ids.filter((id) => id && Object.prototype.hasOwnProperty.call(state.waivers, id));
    if (!list.length) return;
    const next = { ...state.waivers };
    for (const id of list) delete next[id];
    state.waivers = next;
    const one = list.length === 1 ? (state.review?.stale || []).find((w) => w.id === list[0]) : null;
    state.actionLabel = list.length > 1 ? `${list.length} eşleşmeyen muafiyet kaldırıldı` : 'Eşleşmeyen muafiyet kaldırıldı';
    update();
    toastUndo(list.length > 1 ? `${list.length} eşleşmeyen muafiyet kaldırıldı.` : `Eşleşmeyen muafiyet kaldırıldı${one?.title ? `: ${one.title}` : ''}.`);
    keepFocus('#review-body [data-act="unstale"]');
  }

  /* ---------- Kart durum noktaları, aşamalar, durum çubuğu ---------- */

  function renderCardStatus() {
    const fs = state.review?.findings || [];
    document.querySelectorAll('#side .card[data-cat], #side .req-group[data-cat]').forEach((card) => {
      const cat = card.dataset.cat;
      const list = fs.filter((fd) => ctrlCat(fd) === cat);
      const w = worstOf(list);
      card.dataset.status = w || '';
      // Durum yalnızca renkle değil, biçimle de gösterilir (sekizgen ×, üçgen !, daire ✓)
      const dot = card.querySelector('.card-dot');
      if (dot && dot.dataset.lvl !== (w || '')) { dot.dataset.lvl = w || ''; dot.innerHTML = w ? lvlIcon(w) : ''; }
      // Durum metni kartın açma düğmesinde ya da 2. adım grubunun başlığında: "Kartın tutulması … (1 uyarı)"
      const toggle = card.querySelector('.card-toggle') || card.querySelector('.req-title');
      if (!toggle) return;
      let sr = toggle.querySelector('.card-sr');
      if (!sr) { sr = document.createElement('span'); sr.className = 'vh card-sr'; toggle.appendChild(sr); }
      const e = list.filter((fd) => !fd.waived && fd.level === 'error').length;
      const wn = list.filter((fd) => !fd.waived && fd.level === 'warn').length;
      sr.textContent = e || wn ? ` (${[e ? `${e} hata` : '', wn ? `${wn} uyarı` : ''].filter(Boolean).join(', ')})` : '';
    });
  }

  /** Adım çubuğundaki 2. ve 3. adımın durumu (steps.js stepStatus: bulgu kategorileri ve katı model durumu) */
  function renderSteps() {
    const r = state.review;
    if (!r) return;
    const findings = r.findings || [];
    const ph = phase();
    ui.setStepStatus('uretim', stepStatus('uretim', { findings, phase: ph }));
    ui.setStepStatus('kutu', stepStatus('kutu', { findings, phase: ph }));
  }

  function renderPipeline() {
    const el = $('#pipeline');
    const r = state.review;
    if (!r) { el.innerHTML = '<span class="muted">Kart bekleniyor</span>'; return; }
    const ph = phase();
    const seg = (goto, ico, text) => `<button type="button" class="pl-seg" data-goto="${goto}">${ico}<span>${text}</span></button>`;
    const designOk = !state.design?.error;
    const loopIco = STATUS_ICON[state.loop.status];
    const ms = state.result?.buildMs;
    const secs = Number.isFinite(ms) ? `${nf1.format(ms / 1000)} s` : '';
    let solid;
    if (ph === 'building') solid = seg('solid', '<span class="spinner" aria-hidden="true"></span>', state.inFlight ? `Katı model: ${state.buildStage === 'engine' ? 'CAD çekirdeği yükleniyor…' : 'oluşturuluyor…'}` : 'Katı model: güncellenecek…');
    else if (ph === 'built') solid = seg('solid', lvlIcon('ok'), `Katı model ✓ ${secs}`);
    else if (ph === 'build-error') solid = seg('solid', lvlIcon('error'), 'Katı model × oluşturulamadı');
    else if (ph === 'invalid') solid = seg('solid', lvlIcon('pending'), state.design?.error ? 'Katı model: tasarım geçersiz' : `Katı model: bekliyor (${preOpenErrors().length} hata)`);
    else solid = seg('solid', lvlIcon('pending'), 'Katı model: –');
    const fin = r.phase === 'post'
      ? seg('final', lvlIcon(STATUS_ICON[r.status]), `Son inceleme ${r.status === 'ready' ? '✓' : r.status === 'advisories' ? `! ${r.counts.warn} uyarı` : `× ${r.counts.error} hata`}`)
      : seg('final', lvlIcon('pending'), 'Son inceleme: bekliyor');
    const sep = '<span class="pl-sep" aria-hidden="true">·</span>';
    el.innerHTML = [
      seg('design', lvlIcon(designOk ? 'ok' : 'error'), designOk ? 'Tasarım ✓' : 'Tasarım × geçersiz'),
      seg('loop', lvlIcon(loopIco), `İnceleme: ${state.loop.iterations} tur, ${state.loop.changes.length} otomatik düzeltme`),
      solid, fin,
    ].join(sep);
  }
  $('#pipeline').addEventListener('click', (e) => {
    const b = e.target.closest('[data-goto]');
    if (!b) return;
    // Kapı: adımı açar; Gelişmiş'te İnceleme döngüsü, Katı model ve Son inceleme Kontrol panelindeki bölümlerini de açar
    ui.selectStage(b.dataset.goto, { focus: true });
  });

  /** Görüntüleyici katmanları: güncelleniyor çubuğu ve "son geçerli model" etiketi */
  function renderViewerState() {
    const ph = phase();
    $('#viewer-progress').classList.toggle('hidden', !(ph === 'building' && state.inFlight));
    const ov = $('#stale-overlay');
    if (!state.result || isCurrent()) { ov.classList.add('hidden'); return; }
    ov.classList.remove('hidden');
    ov.classList.toggle('run', ph === 'building');
    const p = state.result.design?.params;
    const lastTxt = p ? `son geçerli model (et ${f2(p.wall)} mm)` : 'son geçerli model';
    $('#stale-text').textContent = ph === 'building' ? `Güncelleniyor… görüntülenen: ${lastTxt}`
      : ph === 'build-error' ? `Oluşturulamadı · görüntülenen: ${lastTxt}`
        : `Model güncel değil: tasarımda ${preOpenErrors().length || 'açık'} hata var · görüntülenen: ${lastTxt}`;
  }

  /* ---------- Aşama panelleri: döngü, katı model, son inceleme, çıktılar ---------- */

  function renderLoopTimeline() {
    const el = $('#loop-timeline');
    const loop = state.loop;
    if (!loop) { el.innerHTML = ''; return; }
    const total = loop.findings.length;
    const byIter = new Map();
    loop.changes.forEach((c, i) => { if (!byIter.has(c.iter)) byIter.set(c.iter, []); byIter.get(c.iter).push([c, i]); });
    const rej = loop.rejected || [];
    const items = [];
    items.push(`<li class="tl-item"><span class="tl-dot">1</span><div class="tl-body"><strong>Tur 1 · İlk tasarım incelendi</strong>
      <p>Kural seti varsayılanları${lockCount() ? ` ve ${lockCount()} kilitli değer` : ''} ile tasarım üretildi; ${total} kontrol kataloğa bağlı kurallarla değerlendirildi.</p></div></li>`);
    for (const [iter, list] of [...byIter.entries()].sort((a, b) => a[0] - b[0])) {
      items.push(`<li class="tl-item"><span class="tl-dot fix">${iter + 1}</span><div class="tl-body"><strong>Tur ${iter + 1} · Otomatik düzeltme, yeniden inceleme</strong>
        <ul class="rv-list">${list.map(([c, i]) => changeRow(c, i)).join('')}</ul></div></li>`);
    }
    if (rej.length) {
      items.push(`<li class="tl-item"><span class="tl-dot warn">!</span><div class="tl-body"><strong>Denendi, uygulanmadı (${rej.length})</strong>
        <p>Bu düzeltmeler bulguları azaltmadığı, salınım yarattığı${rej.some((c) => c.why === 'envelope') ? ' ya da kilitli dış ölçüyü aştığı' : ''} için geri alındı.</p><ul class="rv-list">${rej.map(rejectedRow).join('')}</ul></div></li>`);
    }
    const s = STATUS_ICON[loop.status];
    items.push(`<li class="tl-item"><span class="tl-dot ${s}" aria-hidden="true">${{ ok: '✓', warn: '!', error: '×' }[s] || ''}</span><div class="tl-body"><strong>Durdu · ${esc(STOP_SHORT[loop.stop] || loop.stop)}</strong>
      <p>${esc(STOP_TEXT[loop.stop] || '')}</p><p>Sonuç: <b>${STATUS_LABEL[loop.status]}</b> — ${countsText(loop.counts)}.</p>
      <div class="row"><button type="button" class="btn sm" data-open-review>Bulguları incele</button></div></div></li>`);
    rerender(el, `<p class="lead">Tasarım, kaynaklı DFM kurallarıyla incelenir; yalnızca değeri artıran güvenli sayısal düzeltmeler otomatik uygulanır ve her düzeltmeden sonra tasarım yeniden incelenir. Kilitli değerlere dokunulmaz.</p>
      <ol class="timeline">${items.join('')}</ol>`);
  }
  $('#loop-timeline').addEventListener('click', (e) => {
    if (e.target.closest('[data-open-review]')) { ui.openReview({ focus: true }); return; }
    const b = e.target.closest('[data-act="revert"]');
    if (b) revertChange(Number(b.dataset.ci));
  });

  const stateCard = (cls, ico, title, lines = [], actions = '') =>
    `<div class="state-card ${cls}">${lvlIcon(ico)}<strong>${title}</strong>${lines.map((l) => `<div class="sc-line">${l}</div>`).join('')}${actions ? `<div class="row">${actions}</div>` : ''}</div>`;

  function treatCounts(rep) {
    const rows = (rep || []).filter((e) => e && e.kind !== 'info');
    const limited = (e) => e.ok && (e.limited === true || (e.limited === undefined && Number.isFinite(e.applied) && Number.isFinite(e.size) && e.applied < e.size - 1e-6));
    return { total: rows.length, full: rows.filter((e) => e.ok && !limited(e)).length, limited: rows.filter(limited).length, failed: rows.filter((e) => e.ok === false).length };
  }

  function renderSolidState() {
    rerender($('#solid-state'), solidStateHtml());
  }
  function solidStateHtml() {
    const ph = phase();
    const d = state.design;
    const errs = preOpenErrors();
    const btn = $('#generate-btn');
    const force = $('#force-build-btn');
    btn.textContent = state.result ? 'Yeniden oluştur' : 'Katı modeli oluştur';
    btn.disabled = !canBuild() || !!state.inFlight;
    force.classList.toggle('hidden', !(d && !d.error && d.geometry && errs.length && !forced()));
    if (!d) return '';
    if (d.error) return stateCard('error', 'error', 'Tasarım geçersiz', [esc(d.error)]);
    if (ph === 'building') {
      return stateCard('run', 'run', state.inFlight ? 'Katı model oluşturuluyor…' : 'Katı model yarım saniye içinde yeniden oluşturulacak',
        [state.firstBuild ? 'İlk oluşturmada CAD çekirdeği (OpenCascade) indirilir; tek seferliktir.' : 'Tasarım değişti; önceki model güncellenene kadar gösterilir, dosyalar indirilemez.']);
    }
    if (ph === 'built') {
      const tc = treatCounts(state.result.treatReport);
      return stateCard('ok', 'ok', `Katı model güncel · ${nf1.format((state.result.buildMs || 0) / 1000)} s`, [
        esc(volumesText(state.result.volumes)),
        state.result.treatReport ? `Kenar işlemleri: ${tc.full} tam, ${tc.limited} sınırlı, ${tc.failed} uygulanamadı (ayrıntı: Son inceleme).` : 'Kenar işlemi raporu yok: model önceki yöntemle (kenar işlemsiz) oluşturuldu.',
        state.result.forced ? 'Bu model açık hatalara rağmen bilerek oluşturuldu.' : '',
      ].filter(Boolean));
    }
    if (ph === 'build-error') {
      return stateCard('error', 'error', 'Katı model oluşturulamadı', [esc(state.buildFail?.message || ''), 'Parametre ya da seçim değiştirilip yeniden denenmeli; sorun sürerse hata raporu (analiz JSON) paylaşılabilir.'],
        '<button type="button" class="btn sm" data-retry>Tekrar dene</button>');
    }
    if (ph === 'invalid') {
      return stateCard('error', 'error', `Katı model oluşturulmadı: tasarımda ${errs.length} açık hata var`, [
        `<ul class="plain">${errs.slice(0, 6).map((fd) => `<li>${esc(fd.title)}${fd.rule ? ` <span class="rule-id">${esc(fd.rule)}</span>` : ''}</li>`).join('')}</ul>`,
        'Hatalar düzeltilmeli ya da gerekçeyle muaf tutulmalı. Model yine de görülmek isteniyorsa “Hatalara rağmen oluştur” seçilebilir; indirmeden önce onay istenir.',
      ], '<button type="button" class="btn sm" data-open-review>Hataları göster</button>');
    }
    return stateCard('', 'pending', 'Katı model bekleniyor');
  }
  $('#solid-state').addEventListener('click', (e) => {
    if (e.target.closest('[data-open-review]')) { state.filter.level = 'error'; renderReview(); ui.openReview({ focus: true }); }
    if (e.target.closest('[data-retry]')) { state.buildFail = null; generate(); }
  });
  $('#generate-btn').addEventListener('click', () => { state.buildFail = null; generate(); });
  $('#force-build-btn').addEventListener('click', async () => {
    const errs = preOpenErrors();
    const ok = await ui.confirm({
      title: 'Hatalara rağmen katı model oluşturulsun mu?',
      html: `<p>Tasarımda ${errs.length} açık hata var. Katı model oluşturulur ama karar <b>Üretime uygun değil</b> olarak kalır; dosyalar indirilmeden önce yeniden onay istenir.</p>
        <ul class="confirm-list">${errs.map((fd) => `<li><b>${esc(fd.title)}</b> <span class="rule-id">${esc(fd.rule || '')}</span><br>${esc(fd.text)}</li>`).join('')}</ul>`,
      buttons: [{ id: 'cancel', label: 'Vazgeç' }, { id: 'go', label: 'Yine de oluştur', primary: true, danger: true }],
    });
    if (ok !== 'go') return;
    state.force = true;
    state.forceKey = geomKey(state.design);
    state.buildFail = null;
    generate({ force: true });
    // Düğme gizlenir ve "Katı modeli oluştur" oluşturma sürerken devre dışıdır: odak katı model paneline taşınır
    setTimeout(() => { if (!document.activeElement || document.activeElement === document.body || document.activeElement.closest?.('[hidden], .hidden')) $('#ctl-solid-btn')?.focus(); }, 0);
  });

  function treatTableHtml(rep) {
    const rows = (rep || []).filter((e) => e && e.kind !== 'info');
    const infos = (rep || []).filter((e) => e && e.kind === 'info');
    if (!rows.length) return `<p class="empty-list">${rep ? 'Raporlanan kenar işlemi yok.' : 'Kenar işlemi raporu yok: model kenar işlemsiz oluşturuldu.'}</p>`;
    const unitOf = (e) => e.unit || (e.kind === 'draft' ? '°' : e.kind === 'boolean' ? 'adet' : 'mm');
    const val = (e, v) => {
      if (!Number.isFinite(v)) return '–';
      const u = unitOf(e);
      if (u === 'adet') return `${nf0.format(v)}`;
      return `${fx(v)}${u === '°' ? '°' : ' ' + u}`;
    };
    const statusOf = (e) => {
      const limited = e.ok && (e.limited === true || (e.limited === undefined && Number.isFinite(e.applied) && Number.isFinite(e.size) && e.applied < e.size - 1e-6));
      return e.ok === false ? ['error', 'Uygulanamadı'] : limited ? ['warn', 'Sınırlı'] : ['ok', 'Tam'];
    };
    const order = { base: 0, lid: 1, clip: 2, cover: 3 };
    const sorted = [...rows].sort((a, b) => (order[a.part] ?? 4) - (order[b.part] ?? 4));
    return `<table class="treat"><caption class="vh">Kenar işlemleri: istenen ve katı modelde uygulanan</caption>
      <thead><tr><th scope="col">Parça</th><th scope="col">Özellik</th><th scope="col" class="num">İstenen</th><th scope="col" class="num">Uygulanan</th><th scope="col">Durum</th></tr></thead>
      <tbody>${sorted.map((e) => {
        const [lvl, label] = statusOf(e);
        const isBool = e.kind === 'boolean';
        return `<tr><td>${esc(PART_LABEL[e.part] || e.part || '')}</td>
          <td>${esc(e.feature || e.key)}${e.kind && !isBool ? ` <span class="muted">· ${esc(KIND_LABEL[e.kind] || e.kind)}</span>` : ''}${e.count > 1 ? ` <span class="muted">×${e.count}</span>` : ''}${e.rule ? ` <span class="rule-id">${esc(e.rule)}</span>` : ''}${e.note ? `<span class="note-line">${esc(e.note)}</span>` : ''}</td>
          <td class="num">${isBool ? `${nf0.format(e.size ?? 0)} adet` : val(e, e.size)}</td>
          <td class="num">${isBool ? `${nf0.format(e.applied ?? 0)} adet` : e.ok === false ? '–' : val(e, e.applied)}</td>
          <td><span class="lvl-inline ${lvl}">${label}</span></td></tr>`;
      }).join('')}</tbody></table>${infos.length ? `<p class="muted small">${infos.length} bilgi satırı (bilerek keskin bırakılan ayırma çizgisi, ofset, gömme vb.) tabloda gösterilmez.</p>` : ''}`;
  }

  function renderFinal() {
    const fr = $('#final-review');
    const el = { set innerHTML(h) { rerender(fr, h); } };
    const r = state.review;
    if (!r) { el.innerHTML = ''; $('#treat-final').innerHTML = ''; return; }
    if (r.phase !== 'post') {
      el.innerHTML = stateCard('', 'pending', 'Son inceleme katı model oluşturulunca çalışır', ['Katı modelde gerçekten uygulanan radyüs, pah, kalıp çıkma açısı ve Boole işlemleri incelemedeki varsayımlarla karşılaştırılır.']);
      $('#treat-final').innerHTML = '';
      return;
    }
    const post = r.post;
    const open = post.filter((fd) => !fd.waived && fd.level !== 'ok' && fd.level !== 'info');
    el.innerHTML = `<div class="verdict ${r.status}">${lvlIcon(STATUS_ICON[r.status])}<div class="v-title">${STATUS_LABEL[r.status]}</div>
        <div class="v-counts">Birleşik sonuç (ön + son inceleme): ${countsText(r.counts)}</div></div>
      <h3 class="sub-title">Katı model kontrolleri (${post.length})</h3>
      <ul class="passed">${post.map((fd) => `<li>${lvlIcon(fd.waived ? 'waived' : fd.level)}<span>${esc(fd.text)}</span>${ruleTag(fd)}</li>`).join('') || '<li><span class="empty-list">Kontrol yok.</span></li>'}</ul>
      ${open.length ? '<div class="row"><button type="button" class="btn sm" data-open-review>Açık bulguları incele</button></div>' : ''}
      <h3 class="sub-title">Kenar işlemleri</h3>`;
    $('#treat-final').innerHTML = treatTableHtml(state.result?.treatReport);
  }
  $('#final-review').addEventListener('click', (e) => { if (e.target.closest('[data-open-review]')) ui.openReview({ focus: true }); });

  /**
   * Çıktı kapısı: model güncel değilse indirme kapalı (gerekçesiyle); üretime uygun değilse önce onay.
   * short: kapalıyken 3. adımın alt çubuğuna yazılan tek satırlık neden.
   */
  function gateState() {
    const ph = phase();
    const r = state.review;
    if (!state.result) {
      const short = ph === 'build-error' ? 'Katı model oluşturulamadı.'
        : ph === 'invalid' ? (state.design?.error ? 'Tasarım geçersiz; katı model oluşturulamaz.' : 'Açık hatalar giderilince katı model oluşturulur.')
          : 'Katı model hazırlanıyor…';
      return { ok: false, cls: '', ico: 'pending', title: 'Henüz katı model yok', lines: [ph === 'building' ? 'Katı model oluşturuluyor…' : 'Katı model oluşturulunca dosyalar burada indirilir.'], short };
    }
    if (!isCurrent()) {
      if (ph === 'building') return { ok: false, cls: 'run', ico: 'run', title: 'Model güncelleniyor: dosyalar indirilemez', lines: ['Tasarım değişti; katı model yeniden oluşturuluyor. Eski dosyalar bilerek sunulmaz.'], short: 'Katı model güncelleniyor…' };
      if (ph === 'build-error') return { ok: false, cls: 'error', ico: 'error', title: 'Model güncel değil: son oluşturma başarısız', lines: [esc(state.buildFail?.message || '')], action: '<button type="button" class="btn sm" data-retry>Yeniden oluştur</button>', short: 'Katı model oluşturulamadı; dosyalar güncel değil.' };
      const n = preOpenErrors().length;
      return { ok: false, cls: 'error', ico: 'error', title: state.design?.error ? 'Model güncel değil: tasarım geçersiz' : `Model güncel değil: tasarımda ${n} açık hata var`,
        lines: ['Görüntülenen ve indirilebilecek dosyalar son geçerli tasarıma ait olurdu; bu yüzden indirme kapalı. Hatalar düzeltilmeli, muaf tutulmalı ya da katı model bilerek oluşturulmalı.'],
        action: '<button type="button" class="btn sm" data-open-review>Hataları göster</button>',
        short: state.design?.error ? 'Tasarım geçersiz; dosyalar güncel değil.' : 'Açık hatalar giderilince katı model güncellenir.' };
    }
    if (r.status === 'blocked') return { ok: true, confirm: true, cls: 'error', ico: 'error', title: `${STATUS_LABEL.blocked}: ${r.counts.error} açık hata`, lines: ['Dosyalar indirilebilir; indirmeden önce açık hatalar listelenip onay istenir.'] };
    if (r.status === 'advisories') return { ok: true, cls: 'warn', ico: 'warn', title: `Uyarılarla hazır: ${r.counts.warn} açık uyarı`, lines: ['Son inceleme tamamlandı; uyarılar üretim öncesi gözden geçirilmeli.'] };
    return { ok: true, cls: 'ok', ico: 'ok', title: 'Hazır: son inceleme tamamlandı', lines: ['Tasarım niyeti belirtilen kurallarla uyumludur; üretim öncesi üretici onayı gerekir.'] };
  }

  function renderOutputs() {
    const g = gateState();
    rerender($('#export-gate'), stateCard(g.cls, g.ico, g.title, g.lines, g.action || ''));
    document.querySelectorAll('#downloads [data-gate]').forEach((b) => {
      b.disabled = !g.ok || (b.id === 'dl-step-asm' && !!state.asmId) || (b.id === 'drawing-btn' && state.drawingId !== null);
      if (!g.ok) b.setAttribute('aria-describedby', 'export-gate'); else b.removeAttribute('aria-describedby');
    });
    $('#dl-stl-clip').classList.toggle('hidden', !state.result?.files?.stlClip);
    // 3. adımın alt çubuğu: birincil indirme sürece göre (3B baskıda STL ZIP'i, diğerlerinde STEP); kapalıyken nedeni tek satır
    const mainLabel = state.process === 'fdm' ? 'STL indir' : 'STEP indir';
    const mainLbl = $('#dl-main .btn-label');
    if (mainLbl.textContent !== mainLabel) mainLbl.textContent = mainLabel;
    $('#dl-main').disabled = !g.ok;
    const drawingBusy = state.drawingId !== null;
    $('#drawing-main').disabled = !g.ok || drawingBusy;
    $('#drawing-main .btn-label').textContent = drawingBusy ? 'Hazırlanıyor…' : 'Teknik resim';
    const msg = $('#kutu-foot-msg');
    const msgText = g.ok ? '' : g.short || g.title;
    if (msg.textContent !== msgText) msg.textContent = msgText;
    msg.hidden = !msgText;
    // "Diğer dosyalar" menüsü: kapalılık asıl düğmeden gelir (main.js syncProxies); klips öğesi klips yoksa gizli
    $('#more-files-menu [data-proxy="#dl-stl-clip"]').hidden = !state.result?.files?.stlClip;
    const rep = state.result?.treatReport;
    const tc = treatCounts(rep);
    $('#treat-sum').textContent = state.result ? (rep ? `${tc.full} tam · ${tc.limited} sınırlı · ${tc.failed} uygulanamadı` : 'rapor yok') : 'katı model yok';
    $('#treat-table').innerHTML = state.result ? treatTableHtml(rep) : '<p class="empty-list">Katı model oluşturulunca listelenir.</p>';
    renderStats();
  }
  $('#export-gate').addEventListener('click', (e) => {
    if (e.target.closest('[data-open-review]')) { state.filter.level = 'error'; renderReview(); ui.openReview({ focus: true }); }
    if (e.target.closest('[data-retry]')) { state.buildFail = null; generate(); }
  });

  /** İndirme kapısı: üretime uygun olmayan tasarımda açık hatalar listelenir ve onay istenir */
  async function gated(run) {
    const g = gateState();
    if (!g.ok) { ui.toast(g.title); return; }
    if (g.confirm && !(await confirmOpenErrors())) return;
    run();
  }
  /** Açık (muaf tutulmamış) hata varsa listelenir ve indirme onayı istenir; onaylanırsa ya da hata yoksa true */
  async function confirmOpenErrors() {
    const errs = openErrors();
    if (!errs.length) return true;
    const ans = await ui.confirm({
      title: `Tasarımda ${errs.length} hata var; dosyalar yine de indirilsin mi?`,
      html: `<p>Açık hatalar düzeltilmeden ya da muaf tutulmadan üretilen dosyalar üretilemeyebilir ya da montajda çakışabilir.</p>
        <ul class="confirm-list">${errs.map((fd) => `<li><b>${esc(fd.title)}</b> <span class="rule-id">${esc(fd.rule || '')}</span><br>${esc(fd.text)}</li>`).join('')}</ul>`,
      buttons: [{ id: 'cancel', label: 'Vazgeç' }, { id: 'review', label: 'Hataları göster' }, { id: 'go', label: 'Yine de indir', primary: true, danger: true }],
    });
    // "Hataları göster": Temel'de 3. adımın başlığı (kontrol listesi altında), Gelişmiş'te Kontrol paneli
    if (ans === 'review') {
      if (ui.uiMode() === 'advanced') { state.filter.level = 'error'; renderReview(); ui.openKontrol(); } else ui.selectStep('kutu', { focus: true });
      return false;
    }
    return ans === 'go';
  }

  // 3B durum etiketi: Temel'de 3. adımın başlığına (kontrol listesi), Gelişmiş'te Kontrol paneline götürür
  $('#box-status').addEventListener('click', () => {
    if (ui.uiMode() === 'advanced') ui.openKontrol();
    else ui.selectStep('kutu', { focus: true });
  });
  $('#change-decisions').addEventListener('click', () => ui.selectStep('uretim', { focus: true }));
  $('#kutu-retry').addEventListener('click', () => { state.buildFail = null; generate(); });

  function renderStats() {
    const d = state.design;
    if (!d || !d.outer) { $('#design-stats').innerHTML = ''; return; }
    const v = isCurrent() ? state.result.volumes : null;
    let mass = '–';
    let massSub = 'katı model oluşturulunca hesaplanır';
    if (v) {
      const lidDensity = state.lidSel && state.lidRules ? state.lidRules.density_g_cm3 : state.rules.density_g_cm3;
      const grams = massGrams(v, state.rules.density_g_cm3, lidDensity);
      mass = `${nf0.format(grams)} g`;
      massSub = `${volumesText(v)} · ${state.rules.label}${state.lidSel && state.lidRules ? ` / ${state.lidRules.label}` : ''}`;
    }
    const ports = d.ports.filter((p) => p.enabled);
    const rows = [
      ['Dış ölçü (U × G × Y)', dims(d.outer.L, d.outer.W, d.outer.H), `${state.rules.label} · ${processLabel()}${d.mount?.footprint ? ` · kulaklarla ${f2(d.mount.footprint.L)} × ${f2(d.mount.footprint.W)}` : ''}`],
      ['İç cep', dims(d.cavity.L, d.cavity.W, d.cavity.H), 'PCB + boşluklar'],
      ['Et kalınlığı', `${f2(d.params.wall)} mm`, `kapak dili ${f2(d.params.lipT)} mm · dil boşluğu ${f2(d.params.fit)} mm`],
      ['Tahmini kütle', mass, massSub],
      // Bölünmüş kenar (geri çekilmiş port önünde) birden çok çubuktur: kenar sayısı tekil kenarlardan
      ['Kapak dili', `${new Set(d.lipBars.map((l) => l.side)).size} / 4 kenar`, [d.lipRemoved.length ? `kaldırılan: ${d.lipRemoved.map((x) => x.side).join(', ')}` : '',
        (d.lipSplit || []).length ? `port önünde kesilen: ${d.lipSplit.map((x) => x.side).join(', ')}` : ''].filter(Boolean).join(' · ') || 'tüm kenarlarda'],
      // V2.12: port çentiğini kapaktan inen dolgu dili kapatır (notchtab.js)
      ...((d.notchTabs || []).length ? [['Çentik dolgu dili', `${d.notchTabs.length} dil`, d.notchTabs.map((t) => `${t.name} ${f2(t.h)} mm`).join(' · ')]] : []),
      ['Bağlantı', `${d.screws.length} vida`, d.standoffs.length ? `${d.standoffs.length} standoff · ${d.lidTubes.length} kapak borusu` : 'montaj deliği yok'],
      ['Port açıklığı', `${d.geometry.cutouts.length}`, ports.length ? ports.map((p) => `${p.side} ${p.style === 'notch' ? 'çentik' : 'pencere'}`).join(' · ') : 'yok'],
      ['Panel elemanı', `${(d.panel?.items || []).length}`, (d.panel?.items || []).length ? d.panel.items.map((it) => it.title).slice(0, 3).join(' · ') : 'yok'],
      // V2.20: tasarımın geometrik IP kontrolleri ile tamamlanmış kutunun fiziksel IP testi ayrı (checklist.js ipStatus)
      ...(() => {
        const ip = ipStatus(d, state.review?.findings || []);
        return ip ? [['Sızdırmazlık', ip.label, `${ip.geoText} (tasarım)`], ['Fiziksel IP testi', 'Yapılmadı', `${ip.label} ancak tamamlanmış kutunun IEC 60529 testiyle kanıtlanır`]]
          : [['Sızdırmazlık', 'Yok', '']];
      })(),
    ];
    $('#design-stats').innerHTML = `<table class="spec-table"><caption class="vh">Final tasarım özeti</caption>${rows.map(([a, b, c]) =>
      `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}${c ? `<span class="sub">${esc(c)}</span>` : ''}</td></tr>`).join('')}</table>`;
  }

  const processLabel = () => state.index.processes.find((p) => p.id === state.process).label;

  /* ---------- Katı model üretimi (tek iş, en son istek kazanır) ---------- */

  function getWorker() {
    if (state.worker) return state.worker;
    const w = new Worker('js/cad-worker.js', { type: 'module' });
    w.onmessage = onWorkerMessage;
    w.onerror = (e) => {
      e.preventDefault();
      w.terminate();
      state.worker = null;
      const job = state.inFlight;
      state.inFlight = null;
      state.drawingId = null;
      state.asmId = null;
      // Bekleyen teknik resim / montaj isteklerinin ilerleme metni ve "Hazırlanıyor…" etiketleri geri alınır
      ui.progress(null);
      $('#drawing-btn .dl-name').textContent = 'Teknik resim ve DFM raporu';
      $('#dl-step-asm .dl-name').textContent = 'Montaj (bağlantı elemanlarıyla)';
      if (job) state.buildFail = { key: job.key, message: 'CAD çekirdeği yüklenemedi' };
      state.buildError = 'CAD çekirdeği yüklenemedi';
      ui.alert('CAD çekirdeği yüklenemedi. İnternet bağlantısı kontrol edilip yeniden denenmeli (çekirdek jsDelivr CDN üzerinden gelir).', {
        actions: [{ label: 'Tekrar dene', onClick: () => { state.buildFail = null; generate(); } }],
      });
      document.dispatchEvent(new CustomEvent('ikra:build-error', { detail: { message: state.buildError } }));
      renderAll();
    };
    state.worker = w;
    return w;
  }

  function generate({ force = false } = {}) {
    clearTimeout(state.buildTimer);
    state.buildTimer = null;
    const d = state.design;
    if (!d || d.error || !d.geometry) { renderAll(); return; }
    if (!force && !canBuild()) { renderAll(); return; }
    state.holdBuild = false;
    // Tek iş: işçide bir oluşturma varken yenisi kuyruğa girmez; bitince en son tasarım oluşturulur
    if (state.inFlight) { state.buildQueued = true; renderAll(); return; }
    const key = geomKey(d);
    const id = ++state.seq;
    const lidR = state.lidSel && state.lidRules ? state.lidRules : state.rules;
    let treat = null;
    let treatErr = null;
    try {
      treat = treatmentFor(d, state.rules, lidR);
    } catch (err) {
      // Politika hesaplanamazsa kenar işlemsiz (eski) yöntemle oluşturulur; son incelemede bilgi olarak görünür
      console.warn('Kenar işlemi politikası hesaplanamadı; kenar işlemsiz oluşturuluyor.', err);
      treat = null;
      treatErr = String(err?.message || err);
    }
    const stem = state.fileName.replace(/\.(step|stp)$/i, '') || 'ikra';
    state.inFlight = { id, key, design: d, treat, treatErr, t0: performance.now(), force: force || forced() };
    state.buildStage = null;
    ui.clearAlert();
    // Tasarım nesnesi önbellekte paylaşıldığı için değiştirilmez: işlem politikası kopyaya eklenir
    getWorker().postMessage({ id, geometry: { ...d.geometry, treat }, names: { base: `${stem}_govde`, lid: `${stem}_kapak`, clip: `${stem}_din_klipsi`, covers: coverNames(d) } });
    renderAll();
  }

  /** 3B görünümdeki bağlantı ve panel elemanları (yalnızca görsel): vidalar, pullar, burçlar, aralayıcılar, port kapakları */
  function viewerParts(d) {
    // Vida kaydından (d.screws biçimi) buildScrew girdisi
    const screwView = (s) => ({
      d: s.d, headD: s.head_d, headH: s.head_h, length: s.length,
      head: s.head, headDActual: s.head_d_actual, driveKind: s.driveKind, drive: s.driveVal, driveA: s.driveA, driveM: s.driveM,
      headF: s.head_f || 0, headV: s.head_v || 0, recess: s.recess || null,
      size: s.size, P: s.P, tapping: s.tapping, finish: s.material?.finish || 'stainless',
    });
    const screws = d.screws.map((s) => ({
      x: s.x, y: s.y, ...screwView(s), lid: s.lid, seat: s.seat || 0, washer: s.washer,
      z: s.zSeat ?? (s.lid ? d.geometry.zTop : state.analysis.board.top),
    }));
    const inserts = [...d.standoffs, ...(d.cornerBosses || [])].filter((s) => s.insert).map((s) => ({ x: s.x, y: s.y, z: s.z1, ...s.insert }));
    // Port kapakları: O-ring'i (duvar düzleminde), vidaları ve sızdırmazlık pulları, gövdedeki burçlar; montaj STEP'i ve
    // montaj paftasıyla aynı yerleşim (assembly.js coverParts). Kapak gövdesinin ağı cad-worker'dan gelir (meshes.covers).
    const covers = coverParts(d).map((c) => ({
      dir: c.out, ring: c.ring,
      screws: c.screws.map((q) => ({ ...screwView(q.screw), p: q.p, washer: q.washer })),
      inserts: c.inserts.map((b) => ({ kind: b.kind, L: b.L, dOut: b.dOut, d2: b.d2, dIn: b.dIn, P: b.P, p: b.p })),
    }));
    // O-ring: halkanın oturduğu kanalın iç duvarını sarar (enjeksiyonda çekme açısıyla kaymış kanal); kordon yedek yolunda yok.
    // Montaj STEP'i ve montaj paftası aynı halkayı kullanır (oring.js sealRingOf).
    return { screws, inserts, panel: d.panel?.visuals || [], seal: sealRingOf(d), covers };
  }

  /**
   * Çıktıların (teknik resim, montaj STEP'i) tasarımı. Katı model güncelken (geometri parmak izi aynı) son tasarım kullanılır:
   * yıldız izi, aynı delikli vida tipi, malzeme gibi geometriyi değiştirmeyen seçimler yeniden oluşturma olmadan BOM'a,
   * paftalara ve montaja yansır. İşlem politikası ve işlem raporu son katı modelden alınır. Model güncel değilse null.
   */
  function outputDesign() {
    if (!state.result || !isCurrent()) return null;
    const rd = state.result.design;
    if (state.design === null || state.design === undefined) return rd;
    return { ...state.design, geometry: { ...state.design.geometry, treat: rd.geometry?.treat ?? null }, treatReport: rd.treatReport || null };
  }

  /** Model güncelken 3B görünümdeki elemanlar son tasarımdan değilse (geometri dışı bir seçim değişti) yeniden kurulur */
  function refreshShownParts() {
    if (!state.result || !isCurrent() || !state.design) return;
    const vp = viewerParts(state.design);
    const key = JSON.stringify(vp);
    if (key === state.shownParts) return;
    viewer.setFasteners(vp);
    state.shownParts = key;
  }

  function onWorkerMessage(ev) {
    const msg = ev.data;
    if (state.drawingId !== null && msg.id === state.drawingId) { onDrawing(msg); return; }
    if (state.asmId && msg.id === state.asmId) { onAssemblyStep(msg); return; }
    const job = state.inFlight;
    if (!job || msg.id !== job.id) return;
    if (msg.type === 'progress') { state.buildStage = msg.stage; renderPipeline(); renderSolidState(); return; }
    state.inFlight = null;
    if (msg.type === 'error') {
      state.buildFail = { key: job.key, message: msg.message };
      state.buildError = msg.message;
      if (job.key === geomKey(state.design)) {
        ui.alert(`Katı model oluşturulamadı: ${msg.message}`, { actions: [{ label: 'Ayrıntılar', onClick: () => ui.selectStage('solid', { focus: true }) }] });
      }
      document.dispatchEvent(new CustomEvent('ikra:build-error', { detail: { message: msg.message } }));
      continueQueue();
      renderAll();
      return;
    }
    state.buildFail = null;
    state.buildError = null;
    const d = job.design;
    const rd = { ...d, geometry: { ...d.geometry, treat: job.treat }, treatReport: msg.treatReport || null };
    state.result = { ...msg, design: rd, geomKey: job.key, buildMs: Number.isFinite(msg.buildMs) ? msg.buildMs : performance.now() - job.t0, treatErr: job.treatErr, forced: job.force };
    // Oluşturma sürerken geometriyi değiştirmeyen bir seçim (yıldız izi, tip, malzeme) yapıldıysa son tasarımın elemanları gösterilir
    const vp = viewerParts(isCurrent() ? state.design : d);
    viewer.setEnclosure(msg.meshes, vp);
    state.shownParts = JSON.stringify(vp);
    const first = state.firstBuild;
    if (first) viewer.setView('iso');
    state.firstBuild = false;
    $('#enc-toggles').classList.remove('hidden');
    // Son inceleme: güncel model için işlem raporu bulgulara çevrilir ve birleşik karar hesaplanır
    computePost();
    state.review = composeReview();
    const current = isCurrent();
    continueQueue();
    renderAll();
    announceStatus();
    if (current && state.review) {
      const r = state.review;
      ui.announce(`Katı model hazır, son inceleme tamamlandı: ${STATUS_LABEL[r.status]}, ${r.counts.error} hata, ${r.counts.warn} uyarı.`);
    }
    document.dispatchEvent(new CustomEvent('ikra:built', { detail: { first, current } }));
  }

  function continueQueue() {
    if (state.buildQueued || needsBuild()) {
      state.buildQueued = false;
      if (needsBuild() || (forced() && !isCurrent())) generate({ force: forced() });
    }
  }

  /* ---------- İndirme ---------- */

  const fileStem = () => (state.fileName.replace(/\.(step|stp)$/i, '') || 'ikra');
  const downloadStep = () => download(state.result.files.step, `${fileStem()}_ikra_${state.process}-${state.material}.step`, 'model/step');
  /**
   * 3B baskının birincil indirmesi: basılacak parçaların STL'leri tek ZIP'te (gövde, kapak, varsa DIN klipsi ve port kapakları;
   * kapak STL'i baskı yönünde: dış yüz tablada). Ayrı ayrı indirme tarayıcıda "birden çok indirme" izni sordurur; ZIP
   * sıkıştırmasızdır (zip.js). Ad: <proje ya da kart adı>-stl.zip
   */
  function downloadStlZip() {
    // ZIP içi adlarda ters bölü yol ayırıcısı sayılır (APPNOTE 4.4.17.1); kart adı da safeStem'den geçer
    const files = stlZipEntries(state.result.files, safeStem(fileStem()));
    download(zipStore(files, new Date()), `${safeStem(ui.projectName() || fileStem())}-stl.zip`, 'application/zip');
  }
  $('#dl-main').addEventListener('click', () => gated(state.process === 'fdm' ? downloadStlZip : downloadStep));
  $('#dl-step').addEventListener('click', () => gated(downloadStep));
  $('#dl-stl-base').addEventListener('click', () => gated(() => download(state.result.files.stlBase, `${fileStem()}_govde.stl`, 'model/stl')));
  $('#dl-stl-lid').addEventListener('click', () => gated(() => download(state.result.files.stlLid, `${fileStem()}_kapak.stl`, 'model/stl')));
  $('#dl-stl-clip').addEventListener('click', () => gated(() => { if (state.result?.files.stlClip) download(state.result.files.stlClip, `${fileStem()}_din_klipsi.stl`, 'model/stl'); }));

  /* ---------- Malzeme listesi (CSV) ve tercihli parça listesi ---------- */

  const projectInfo = () => {
    const proc = state.index?.processes.find((p) => p.id === state.process);
    return {
      project: fileStem(), material: state.rules?.label || '', process: proc?.label || '',
      date: new Date().toISOString().slice(0, 10), version: `Ikra v${ui.appVersion}`,
      bodies: [
        { name: `Gövde (${fileStem()}_govde)`, material: state.rules?.label || '', spec: proc?.label || '' },
        { name: `Kapak (${fileStem()}_kapak)`, material: (state.lidSel && state.lidRules ? state.lidRules.label : state.rules?.label) || '', spec: (state.lidSel ? state.index?.processes.find((p) => p.id === state.lidSel.process)?.label : proc?.label) || '' },
        ...(state.design?.geometry?.din ? [{ name: `DIN ray klipsi EN 60715 TS35 (${fileStem()}_din_klipsi)`, material: state.rules?.label || '', spec: proc?.label || '' }] : []),
      ],
    };
  };

  /** Tercihli liste yüklüyse: BOM satırlarının kaçı stokta, hangileri değil */
  function renderPreferredMatch(d = state.design) {
    const pref = state.preferred;
    const n = pref.items.length;
    $('#pref-sum').textContent = n ? `${n} kalem${pref.name ? ' · ' + pref.name : ''}` : 'yüklü değil';
    $('#pref-clear').disabled = !n;
    const parts = d?.parts || [];
    const box = $('#pref-match');
    if (!n || !parts.length) { box.classList.add('hidden'); return; }
    const miss = parts.filter((p) => !matchPreferred(p, pref.items));
    box.classList.remove('hidden');
    box.innerHTML = miss.length
      ? `<span class="t-warn">★ ${parts.length - miss.length}/${parts.length} kalem tercihli listede.</span> Listede olmayanlar: ` +
        miss.map((p) => `<b>${esc([p.standard || p.name, p.size + (p.length ? '×' + String(p.length).replace('.', ',') : ''), p.material].filter(Boolean).join(' '))}</b>`).join(', ')
      : `<span class="t-ok">★ Tüm ${parts.length} kalem tercihli listede; stok kodları BOM CSV'de.</span>`;
  }

  $('#dl-bom').addEventListener('click', async () => {
    const d = state.design;
    if (!d?.parts?.length) return;
    // BOM parametrik tasarımdan gelir (katı model gerekmez); açık hata varsa yine önce onay istenir
    if (!(await confirmOpenErrors())) return;
    download(new TextEncoder().encode(bomCsv(d.parts, state.preferred, projectInfo())), `${fileStem()}_ikra_bom.csv`, 'text/csv');
  });
  $('#pref-template').addEventListener('click', () => {
    download(new TextEncoder().encode(preferredTemplateCsv(state.design?.parts || [], state.preferred)), 'ikra_tercihli_parcalar.csv', 'text/csv');
  });
  $('#pref-clear').addEventListener('click', () => {
    const prev = state.preferred;
    state.preferred = { items: [], name: '', date: '' };
    savePreferred(state.preferred);
    renderPreferredMatch();
    ui.toast('Tercihli parça listesi kaldırıldı.', {
      action: 'Geri al',
      onAction: () => { state.preferred = prev; savePreferred(prev); renderPreferredMatch(); ui.toast('Tercihli parça listesi geri yüklendi.'); },
    });
    setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) $('#pref-upload').focus(); }, 0);
  });
  $('#pref-upload').addEventListener('click', () => $('#pref-file').click());
  $('#pref-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { items, skipped } = parsePreferredCsv(await file.text());
      if (!items.length) throw new Error('Geçerli satır bulunamadı (standart ve stok kodu dolu olmalı).');
      state.preferred = { items, name: file.name, date: new Date().toISOString().slice(0, 10) };
      const saved = savePreferred(state.preferred);
      renderPreferredMatch();
      ui.toast(`Tercihli liste yüklendi: ${items.length} kalem${skipped ? `, ${skipped} satır atlandı` : ''}${saved ? '' : ' (tarayıcıda saklanamadı; sayfa yenilenince kaybolur)'}.`);
    } catch (err) {
      ui.alert('Tercihli liste okunamadı: ' + err.message);
    }
  });

  /* ---------- Teknik resim ve montaj STEP'i ---------- */

  const dialog = $('#drawing-dialog');
  let drawingOpener = null; // teknik resmi isteyen düğme: alt çubuktaki (#drawing-main) ya da Dosyalar kartındaki (#drawing-btn)
  // Hazırlık sırasında düğme devre dışı kaldığı için pencerenin açıldığı anda odak gövdedeydi: kapanınca düğmeye dönülür
  dialog.addEventListener('close', () => {
    // Odak gövdeye düştüyse ya da kapanan pencerenin içinde kaldıysa (açılırken odak yoktu) isteyen (görünür) düğmeye dönülür
    setTimeout(() => {
      const a = document.activeElement;
      if (a && a !== document.body && !dialog.contains(a)) return;
      [drawingOpener, $('#drawing-main'), $('#drawing-btn')].find((b) => b && b.getClientRects().length)?.focus();
    }, 0);
  });

  function requestDrawing() {
    if (!state.result || !isCurrent()) return;
    if (state.inFlight) { ui.toast('Katı model güncelleniyor; birazdan yeniden denenmeli.'); return; }
    state.drawingId = ++state.seq;
    const btn = $('#drawing-btn');
    btn.disabled = true;
    btn.querySelector('.dl-name').textContent = 'Hazırlanıyor…';
    renderOutputs(); // alt çubuktaki "Teknik resim" de hazırlanırken kapalı
    ui.progress('Teknik resim görünüşleri hazırlanıyor…');
    const d = outputDesign();
    state.drawingDesign = d;
    getWorker().postMessage({
      type: 'drawing', id: state.drawingId,
      assembly: { items: assemblyItems(d, state.analysis.board.top), explode: explodeOf(d) },
    });
  }
  const explodeOf = (d) => Math.round(Math.max(d.outer.H * 0.75, 10));

  function requestAssemblyStep() {
    if (!state.result || !isCurrent()) return;
    if (state.inFlight) { ui.toast('Katı model güncelleniyor; birazdan yeniden denenmeli.'); return; }
    state.asmId = ++state.seq;
    const btn = $('#dl-step-asm');
    btn.disabled = true;
    btn.querySelector('.dl-name').textContent = 'Hazırlanıyor…';
    ui.progress('Montaj STEP dosyası hazırlanıyor…');
    const stem = fileStem();
    const od = outputDesign();
    getWorker().postMessage({
      type: 'assemblyStep', id: state.asmId, items: assemblyItems(od, state.analysis.board.top),
      names: { base: `${stem}_govde`, lid: `${stem}_kapak`, clip: `${stem}_din_klipsi`, covers: coverNames(od) },
    });
  }
  function onAssemblyStep(msg) {
    state.asmId = null;
    ui.progress(null);
    $('#dl-step-asm').querySelector('.dl-name').textContent = 'Montaj (bağlantı elemanlarıyla)';
    renderOutputs();
    if (msg.type === 'error') { ui.alert('Montaj STEP üretilemedi: ' + msg.message); return; }
    download(msg.step, `${fileStem()}_ikra_montaj_${state.process}-${state.material}.step`, 'model/step');
    ui.toast(`Montaj STEP indirildi: gövde, kapak ve ${msg.count} eleman.`);
  }
  $('#dl-step-asm').addEventListener('click', () => gated(requestAssemblyStep));

  /** Teknik resme eklenecek DFM inceleme raporu (sözleşme C) ve indirilen JSON'daki inceleme bölümü */
  function reviewExport() {
    const r = state.review;
    if (!r) return null;
    return {
      status: r.status,
      phase: r.phase,
      stop: r.stop,
      iterations: r.iterations,
      counts: { error: r.counts.error, warn: r.counts.warn, info: r.counts.info, ok: r.counts.ok, waived: r.counts.waived },
      changes: r.changes.map((c) => ({
        rule: c.rule, title: c.title || ruleInfo(c.rule)?.title || '', key: c.key, from: c.from, to: c.to, text: c.text || '',
        // Tetikleyen bulgunun ölçüsü (loop.js verirse)
        ...(c.measured !== undefined || c.limit !== undefined ? { measured: c.measured ?? null, limit: c.limit ?? null, op: c.op ?? null, unit: c.unit ?? null } : {}),
      })),
      rejected: r.rejected.map((c) => ({ rule: c.rule, key: c.key, from: c.from, to: c.to, why: REJECT_WHY[c.why] || c.why || '', introduced: c.introduced || [],
        ...(c.envelope ? { envelope: { dim: c.envelope.dim, label: c.envelope.label || '', value: c.envelope.value, limit: c.envelope.limit, over: c.envelope.over, grow: c.envelope.grow, cause: (c.envelope.cause || []).map((q) => ({ ...q })) } } : {}) })),
      findings: r.findings.map((fd) => ({
        id: fd.id, rule: fd.rule, title: fd.title, level: fd.level, cat: fd.cat, text: fd.text,
        measured: fd.measured ?? null, limit: fd.limit ?? null, op: fd.op ?? null, unit: fd.unit ?? null, part: fd.part,
        waived: !!fd.waived, reason: fd.waived ? fd.waived.reason : '', waivedAt: fd.waived?.date || null, autoFixed: !!fd.autoFixed,
        src: (Array.isArray(fd.source) && fd.source.length ? fd.source : ruleInfo(fd.rule)?.source || []).map((s) => ({ title: s.title, url: s.url || '' })),
      })),
      appVersion: ui.appVersion,
      createdAt: new Date().toISOString(),
    };
  }

  function onDrawing(msg) {
    state.drawingId = null;
    ui.progress(null);
    $('#drawing-btn').querySelector('.dl-name').textContent = 'Teknik resim ve DFM raporu';
    renderOutputs();
    if (msg.type === 'error') { ui.alert('Teknik resim üretilemedi: ' + msg.message); return; }
    // Görünüşler istenirken kullanılan tasarım (paftadaki BOM ve notlar görünüşlerdeki elemanlarla aynı)
    const d = state.drawingDesign || outputDesign() || state.result.design;
    state.drawingDesign = null;
    const proc = state.index.processes.find((p) => p.id === state.process);
    try {
      state.sheets = buildSheets({
        views: msg.views,
        design: d,
        rules: state.rules,
        lidRules: state.lidSel && state.lidRules ? state.lidRules : null,
        explode: explodeOf(d),
        preferred: state.preferred.items,
        review: reviewExport(),
        info: {
          project: fileStem(),
          material: state.rules.label,
          process: proc.label,
          lidMaterial: state.lidSel && state.lidRules ? state.lidRules.label : null,
          lidProcess: state.lidSel ? state.index.processes.find((p) => p.id === state.lidSel.process)?.label : null,
          ip: d.sealing ? d.sealing.label : 'Yok',
          date: new Date().toISOString().slice(0, 10),
          version: `v${ui.appVersion}`,
        },
      });
    } catch (err) {
      console.error(err);
      ui.alert('Teknik resim çizilemedi: ' + err.message);
      return;
    }
    state.sheetIdx = 0;
    if (!dialog.open) zoom = 1; // yeni açılan pencerede pafta sığdırılmış gelir
    renderSheet();
    $('#dd-status').textContent = `${state.sheets.length} pafta · ${Math.round(msg.ms)} ms`;
    if (!dialog.open) dialog.showModal();
  }

  function renderSheet() {
    // Ölçek yalnızca çizim paftalarında; DFM rapor paftası (kind 'report') ölçeksizdir (antette de "—")
    const scaleOf = (s) => (s.kind === 'report' || !Number.isFinite(s.scale) || s.scale <= 0 ? ''
      : ` (${s.scale >= 1 ? `${s.scale}:1` : `1:${Math.round(1 / s.scale)}`})`); // antetteki yazımla aynı
    $('#dd-tabs').innerHTML = state.sheets.map((s, i) =>
      `<button type="button" role="tab" data-sheet="${i}" id="sheet-tab-${i}" aria-selected="${i === state.sheetIdx}" tabindex="${i === state.sheetIdx ? 0 : -1}">${i + 1} · ${esc(s.title)}${scaleOf(s)}</button>`).join('');
    $('#dd-body').innerHTML = state.sheets[state.sheetIdx].svg;
    $('#dd-body').setAttribute('aria-labelledby', `sheet-tab-${state.sheetIdx}`);
    applyZoom(); // sekme değişince yakınlaştırma ve kaydırma yeri korunur
  }

  // Yakınlaştırma (V2.21): 1 = pafta pencere genişliğine sığar; düğmelerle × 1,25 adım, 1…4 kat.
  // Ctrl + tekerlek (dokunmatik yüzeyde kıstırma) tarayıcının sayfa yakınlaştırması yerine paftayı büyütür.
  const ZOOM = { min: 1, max: 4, step: 1.25 };
  let zoom = 1;
  function applyZoom() {
    const svg = $('#dd-body svg');
    if (svg) svg.style.width = `${Math.round(zoom * 1000) / 10}%`;
    // Düğmeler yoksa (önbellekteki eski index.html, yeni betik) yakınlaştırma sessizce devre dışı kalır
    const [zOut, zIn] = [$('#dd-zoom-out'), $('#dd-zoom-in')];
    if (zOut) zOut.disabled = zoom <= ZOOM.min + 1e-6;
    if (zIn) zIn.disabled = zoom >= ZOOM.max - 1e-6;
  }
  /** Yakınlaştırmayı değiştirir; pencerede yeri değişmeyen nokta imlecin altı (tekerlek) ya da görünen alanın ortasıdır */
  function setZoom(z, at = null) {
    const next = Math.min(ZOOM.max, Math.max(ZOOM.min, z));
    if (Math.abs(next - zoom) < 1e-6) return;
    const body = $('#dd-body');
    const r = body.getBoundingClientRect();
    const ax = at ? at.clientX - r.left - body.clientLeft : body.clientWidth / 2;
    const ay = at ? at.clientY - r.top - body.clientTop : body.clientHeight / 2;
    const fx = (body.scrollLeft + ax) / body.scrollWidth;
    const fy = (body.scrollTop + ay) / body.scrollHeight;
    zoom = next;
    applyZoom();
    body.scrollLeft = fx * body.scrollWidth - ax;
    body.scrollTop = fy * body.scrollHeight - ay;
  }
  $('#dd-zoom-in')?.addEventListener('click', () => setZoom(zoom * ZOOM.step));
  $('#dd-zoom-out')?.addEventListener('click', () => setZoom(zoom / ZOOM.step));
  $('#dd-zoom-fit')?.addEventListener('click', () => setZoom(1));
  $('#dd-body').addEventListener('wheel', (e) => {
    if (!e.ctrlKey || !state.sheets) return;
    e.preventDefault();
    // Bir tekerlek çentiği (100 px) bir adım; satır ve sayfa kipindeki tekerlekler piksele çevrilir, tek olayda en çok 3 adım
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 800 : 1);
    setZoom(zoom * ZOOM.step ** (-Math.max(-300, Math.min(300, px)) / 100), e);
  }, { passive: false });

  $('#drawing-btn').addEventListener('click', () => { drawingOpener = $('#drawing-btn'); gated(requestDrawing); });
  $('#drawing-main').addEventListener('click', () => { drawingOpener = $('#drawing-main'); gated(requestDrawing); });
  $('#dd-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sheet]');
    if (!b) return;
    state.sheetIdx = Number(b.dataset.sheet);
    renderSheet();
    $(`#sheet-tab-${state.sheetIdx}`)?.focus();
  });
  $('#dd-tabs').addEventListener('keydown', (e) => {
    if (!state.sheets) return;
    const n = state.sheets.length;
    const map = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let i = state.sheetIdx;
    if (e.key in map) i = (i + map[e.key] + n) % n;
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = n - 1;
    else return;
    e.preventDefault();
    state.sheetIdx = i;
    renderSheet();
    $(`#sheet-tab-${i}`)?.focus();
  });
  $('#dd-close').addEventListener('click', () => dialog.close());
  $('#dd-pdf').addEventListener('click', async () => {
    if (!state.sheets) return;
    const btn = $('#dd-pdf');
    btn.disabled = true;
    btn.textContent = 'PDF hazırlanıyor…';
    $('#dd-status').textContent = 'İlk seferde PDF kütüphanesi ve Türkçe font (~2 MB) indirilir.';
    try {
      await exportPdf(state.sheets, `${fileStem()}_ikra_teknik-resim.pdf`);
      $('#dd-status').textContent = 'PDF indirildi.';
    } catch (err) {
      console.error(err);
      $('#dd-status').textContent = 'PDF oluşturulamadı: ' + err.message;
    } finally {
      btn.disabled = false;
      btn.textContent = 'PDF indir';
    }
  });

  /* ---------- 3B görünüm anahtarları ---------- */

  /** Görünüm düğmelerini görüntüleyicinin gerçek durumuyla eşitle (ör. "Göster" gizli gövdeyi açtığında) */
  function syncDock() {
    const o = viewer.encOpts || {};
    document.querySelectorAll('[data-enc]').forEach((btn) => {
      const on = !!o[btn.dataset.enc];
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
  }
  document.querySelectorAll('[data-enc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const on = !btn.classList.contains('on');
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
      viewer.setEnclosureOptions({ [btn.dataset.enc]: on });
    });
  });

  /**
   * Montaj yerleri katmanı görüntülenen katı modelin tasarımından çizilir (kutuyla örtüşsün). Güncel seçim ya da
   * görüntülenen model "Serbest"se ya da model yoksa düğme kapalıdır ve vurgu söner.
   */
  function syncMountMarks() {
    const btn = $('#mount-btn');
    const shown = state.result?.design;
    const g = shown?.geometry;
    const type = shown?.mount?.type || 'none';
    const has = !!(g && state.design) && type !== 'none' && (state.design.mount?.type || 'none') !== 'none';
    viewer.setMountMarks(has ? { type, ears: g.ears || [], holes: shown.mount.holes || [], din: g.din || null, z0: g.z0 } : null);
    btn.disabled = !has;
    btn.title = has ? 'Montaj yerlerini vurgula (M)' : 'Sabitleme seçilmedi';
    if (!has) setMountView(false);
  }
  /** Montaj yerleri vurgusu (düğme ve görüntüleyici birlikte); frame: kamera taban izini çerçeveler. Açıldıysa true. */
  function setMountView(on, { frame = false } = {}) {
    const btn = $('#mount-btn');
    const ok = !!on && viewer.setMountHighlight(true, { frame });
    if (!ok) viewer.setMountHighlight(false);
    btn.classList.toggle('on', ok);
    btn.setAttribute('aria-pressed', String(ok));
    return ok;
  }
  $('#mount-btn').addEventListener('click', () => setMountView($('#mount-btn').getAttribute('aria-pressed') !== 'true'));

  /* ---------- Geri al / yinele (50 adım) ---------- */

  const snap = () => JSON.stringify(exportState());
  function historyReset() {
    const h = state.hist;
    h.undo = [];
    h.redo = [];
    h.present = snap();
    h.saved = h.present;
    renderHistory();
  }
  function recordHistory() {
    const h = state.hist;
    if (state.silent || h.present === null) { state.actionLabel = null; return; }
    const s = snap();
    if (s === h.present) { state.actionLabel = null; return; }
    // Bulgu düzeltmesinde (fixFinding) alt işlevlerin yazdığı genel etiket yerine düzeltmenin adı kalır
    h.undo.push({ snap: h.present, label: state.fixActionLabel || state.actionLabel || 'Değişiklik', id: ++h.seq });
    if (h.undo.length > HISTORY_MAX) h.undo.shift();
    h.redo = [];
    h.present = s;
    state.actionLabel = null;
    renderHistory();
  }
  function renderHistory() {
    const h = state.hist;
    const u = $('#undo-btn');
    const r = $('#redo-btn');
    u.disabled = !h.undo.length;
    r.disabled = !h.redo.length;
    u.title = h.undo.length ? `Geri al: ${h.undo[h.undo.length - 1].label} (Ctrl+Z)` : 'Geri al (Ctrl+Z)';
    r.title = h.redo.length ? `Yinele: ${h.redo[h.redo.length - 1].label} (Ctrl+Y)` : 'Yinele (Ctrl+Y)';
    u.setAttribute('aria-label', h.undo.length ? `Geri al: ${h.undo[h.undo.length - 1].label}` : 'Geri al');
    r.setAttribute('aria-label', h.redo.length ? `Yinele: ${h.redo[h.redo.length - 1].label}` : 'Yinele');
    const dirty = h.present !== null && h.present !== h.saved;
    $('#dirty-flag').hidden = !dirty;
  }
  async function restore(s) {
    state.silent = true;
    try {
      await applySettings(JSON.parse(s), {});
    } finally {
      state.silent = false;
    }
    renderSelectors();
    renderParams();
    renderFastening();
    update({ record: false });
  }
  function undo() {
    const h = state.hist;
    h.busy = h.busy.then(async () => {
      const e = h.undo.pop();
      if (!e) return;
      h.redo.push({ snap: h.present, label: e.label, id: e.id });
      h.present = e.snap;
      await restore(e.snap);
      renderHistory();
      ui.toast(`Geri alındı: ${e.label}.`, { action: 'Yinele', onAction: redo });
    }).catch((err) => console.error(err));
    return h.busy;
  }
  function redo() {
    const h = state.hist;
    h.busy = h.busy.then(async () => {
      const e = h.redo.pop();
      if (!e) return;
      h.undo.push({ snap: h.present, label: e.label, id: e.id });
      h.present = e.snap;
      await restore(e.snap);
      renderHistory();
      ui.toast(`Yinelendi: ${e.label}.`);
    }).catch((err) => console.error(err));
    return h.busy;
  }
  /** Son eylem için "Geri al" düğmeli bildirim; araya başka eylem girdiyse düğme hiçbir şeyi geri almaz */
  function toastUndo(text) {
    const top = state.hist.undo[state.hist.undo.length - 1];
    const id = top?.id;
    ui.toast(text, {
      action: id ? 'Geri al' : null,
      onAction: () => {
        const cur = state.hist.undo[state.hist.undo.length - 1];
        if (!cur || cur.id !== id) { ui.toast('Bu eylemden sonra başka değişiklik yapıldı; geçmişten (Ctrl+Z) adım adım geri alınabilir.'); return; }
        undo();
      },
    });
  }
  $('#undo-btn').addEventListener('click', () => undo());
  $('#redo-btn').addEventListener('click', () => redo());

  /* ---------- Dış arayüz ---------- */

  async function setAnalysis(current, { deferBuild = false } = {}) {
    clearTimeout(state.buildTimer);
    state.buildTimer = null;
    state.analysis = current.analysis;
    state.fileName = current.fileName;
    state.result = null;
    state.post = null;
    state.review = null;
    state.loop = null;
    state.design = null;
    state.inFlight = null;
    state.buildQueued = false;
    state.buildFail = null;
    state.buildError = null;
    state.force = false;
    state.forceKey = null;
    state.firstBuild = true;
    state.lastStatus = null;
    state.instant = null;
    state.instantRan = false;
    state.instantQueued = false;
    // Yeni kartın kuralları inerken "Kutuyu tasarla" açık kalır, basılırsa bekletilir (proje açılırken değil: ayarlar sonra gelir)
    state.preparing = !deferBuild;
    state.fromProject = false;
    state.holdBuild = deferBuild;
    state.filter = { level: 'all', cat: 'all' };
    $('#enc-toggles').classList.add('hidden');
    viewer.setMountMarks(null);
    setInstantBusy(state.instantBusy);
    try {
      await loadIndex();
      await loadRules();
      await loadLidRules();
    } catch (err) {
      state.preparing = false;
      state.instantQueued = false;
      setInstantBusy(state.instantBusy);
      ui.alert(err.message);
      return;
    }
    state.selectedHoles = new Set((state.analysis.holes || []).map((h, i) => (h.mount ? i : -1)).filter((i) => i >= 0));
    state.lidMode = 'screw';
    state.screwSpec = { ...state.screwSpec, length: 'auto' }; // tip ve boyut korunur; boy yeni karta göre
    state.insertSpec = { ...state.insertSpec, variant: 'auto' };
    if (state.cornerSpec) state.cornerSpec = { ...state.cornerSpec, length: 'auto' };
    state.cornerAxis = 'auto';
    // Panel elemanları korunur, konumları yeni karta göre. RF kart tarafı (V2.19.2) önceki kartın parçasıdır: otomatiğe döner
    state.panelParts = state.panelParts.map(({ rfBoard, ...sp }) => ({ ...sp, u: null, v: null }));
    state.portOverrides = new Map();
    state.mateOverrides = new Map();
    state.portGroupOpen = new Map();
    state.encloseOverrides = new Map();
    state.insertRoom = {};
    state.sideRoom = {};
    state.sheets = null;
    state.drawingId = null;
    state.asmId = null;
    clearLocks(); // yeni kart: kilitler (takım çapı dahil) ve muafiyetler sıfırlanır (proje açılırsa importState geri yükler)
    state.waivers = {};
    state.params = currentDefaults();
    state.silent = true;
    renderSelectors();
    renderParams();
    renderFastening();
    update({ record: false });
    state.silent = false;
    historyReset();
    state.preparing = false;
    // Hazırlanırken basılan "Kutuyu tasarla": setAnalysis'i bekleyen işler (main.js: kart yüklendi duyurusu) bittikten sonra
    if (state.instantQueued) setTimeout(runQueuedInstant, 0);
  }

  function reportSection() {
    const d = state.design;
    if (!d || !d.outer) return null;
    return {
      process: state.process,
      material: state.material,
      rules: state.rules.id,
      phase: phase(),
      params: d.params,
      locks: [...state.locks],
      // Tasarıma uygulanan freze seçimi (CNC yoksa null; saklanan değer proje durumunda kalır) ve motorun geçerli çapları
      toolDiameter: usesCnc() ? state.toolDiameter : null,
      cncTool: d.cncTool || null,
      requirements: { ...state.req },
      outer: d.outer,
      cavity: { L: d.cavity.L, W: d.cavity.W, H: d.cavity.H, ...(Object.keys(d.cavity.insertRoom || {}).length ? { insertRoom: d.cavity.insertRoom } : {}), ...(Object.keys(d.cavity.sideRoom || {}).length ? { sideRoom: d.cavity.sideRoom } : {}) },
      z: d.z,
      lipBars: d.lipBars.map((l) => ({ side: l.side, depth: l.depth })),
      notchTabs: (d.notchTabs || []).map((t) => ({ name: t.name, side: t.side, h: t.h, w: t.w })),
      ports: d.ports.map((p) => ({
        name: p.name, side: p.side, crossing: p.crossing, enabled: p.enabled, style: p.style,
        openWidth: p.openWidth, openHeight: p.openHeight, recess: p.recess,
        ...(p.manual ? { manual: true } : {}), ...(p.adj ? { adj: p.adj, plug: p.plug } : {}),
        // IP'de kullanım (V2.11): kullanım, varsayılandan mı, sızdırmazlık yolu
        ...(p.usage != null ? { usage: p.usage, usageAuto: p.usageAuto, seal: p.seal } : {}),
        // Kaydırarak takma yolu (V2.10): gereken ve açık yol, yolu kesen
        ...(p.insert ? { protrude: p.protrude, insert: p.insert } : {}),
      })),
      // Takma yönü ve kapak/taban açıklıkları (V2.18): yön satırları, yüz portları, kesimler ve üst fiş bölgeleri
      mates: (d.mates || []).map((m) => ({ name: m.name, dir: m.dir, role: m.role, family: m.family, source: m.source, conf: m.conf })),
      facePorts: (d.facePorts || []).map((fp) => ({
        key: fp.key, name: fp.name, face: fp.face, role: fp.role, access: fp.access, usage: fp.usage, style: fp.style, autoEdge: fp.autoEdge,
        edgeSide: fp.edgeSide, rect: fp.rect, r: fp.r, group: fp.group, cut: fp.cut, blocked: fp.blocked, stickOut: fp.stickOut,
        pressDepth: fp.pressDepth, covered: fp.covered, env: fp.env ? fp.env.id : null,
      })),
      faceCuts: d.geometry?.faceCuts || [],
      lidZones: d.lidZones || [],
      lidMode: state.lidMode,
      ...(d.snap ? {
        snap: {
          release: d.snap.release, beta: d.snap.beta, count: d.snap.count, wanted: d.snap.wanted, allow: d.snap.allow?.allow ?? null,
          arms: d.snap.arms.map((a) => ({ side: a.side, u0: a.u0, u1: a.u1, b: a.b, hRoot: a.hRoot, hTip: a.hTip, l: a.l, e: a.e, R: a.R, strain: a.strain })),
          windows: d.snap.windows.map((w) => ({ side: w.side, a0: w.a0, a1: w.a1, z0: w.z0, z1: w.z1 })),
        },
      } : {}),
      sealing: d.sealing,
      // V2.20: geometrik IP kontrolleri ile fiziksel IP testi (IEC 60529; uygulama testi yapmaz) ayrı
      ipStatus: ipStatus(d, state.review?.findings || []),
      fastening: d.fasteningMethod,
      standoffs: d.standoffs.map((s) => ({ x: s.x, y: s.y, od: s.od, holeD: s.holeD, depth: s.depth, screw: s.screw })),
      lidTubes: d.lidTubes.map((t) => ({ x: t.x, y: t.y, od: t.od, holeD: t.holeD, length: t.length })),
      screwSpec: d.screwSpec,
      insertSpec: d.insertSpec,
      inserts: d.standoffs.map((s) => s.insert).filter(Boolean),
      panelParts: (d.panel?.items || []).map((it) => ({
        type: it.type, title: it.title, size: it.size, face: it.face, u: it.u ?? null, v: it.v ?? null, hole: it.hole || null, spot: it.spot || null,
        positions: it.positions || null, issues: it.issues.map((q) => ({ level: q.level, text: q.text })),
      })),
      screws: d.screws.map((s) => ({
        standard: s.code, name: s.name, size: s.size, length: s.length, engagement: s.engagement, lid: s.lid, x: s.x, y: s.y,
        head: s.head, drive: s.driveText, designation: s.designation, material: s.material?.label || null,
        washer: s.washer ? `${s.washer.code} ${s.washer.size} ${s.washer.material?.tag || ''}`.trim() : null, torque_Nm: s.torque?.T ?? null, torque_limit: s.torque?.limit ?? null,
      })),
      bom: d.bom,
      volumes_mm3: isCurrent() ? state.result.volumes : null,
      treatReport: isCurrent() ? state.result.treatReport || null : null,
      checks: d.checks,
      review: reviewExport(),
    };
  }

  /* ---------- Proje kaydet / aç ---------- */

  /** Tasarım ayarlarının tamamı (STEP hariç): proje dosyasına ve geri alma geçmişine yazılır */
  function exportState() {
    if (!state.rules || !state.params) return null;
    return {
      process: state.process,
      material: state.material,
      rulesId: state.rules.id,
      params: { ...state.params },
      lidMode: state.lidMode,
      cornerAxis: state.cornerAxis,
      cornerSpec: state.cornerSpec,
      snapSpec: { ...state.snapSpec },
      selectedHoles: [...state.selectedHoles],
      portOverrides: [...state.portOverrides.entries()],
      mateOverrides: [...state.mateOverrides.entries()],
      sealing: state.sealing,
      screwSpec: state.screwSpec,
      insertSpec: state.insertSpec,
      panelParts: state.panelParts,
      fits: state.fits,
      toleranceOverride: state.tolOverrides[state.rules.id] || null,
      lidMaterial: state.lidSel,
      lidToleranceOverride: state.lidSel && state.lidRules ? state.tolOverrides[state.lidRules.id] || null : null,
      mount: state.mount,
      edgeHold: state.edgeHold,
      encloseOverrides: [...state.encloseOverrides.entries()],
      insertRoom: { ...state.insertRoom },
      sideRoom: { ...state.sideRoom },
      usageAll: state.usageAll ?? null,
      locks: [...state.locks],
      toolDiameter: state.toolDiameter, // null: kural değeri (eski projelerde alan yoktur → null)
      waivers: { ...state.waivers },
      requirements: { ...state.req },
    };
  }

  /**
   * Ayarları uygula (proje dosyası ya da geri alma anlık görüntüsü). Bilinmeyen malzeme/süreç atlanır ve uyarı döner.
   * Eski projelerde (kilit bilgisi yok) yalnızca döngünün otomatik değerinden büyük ya da kural varsayılanından küçük
   * değerler elle girilmiş sayılır; ikisinin arasındakiler otomatiktir.
   */
  async function applySettings(s, { project = false } = {}) {
    const warnings = [];
    await loadIndex();
    const proc = state.index.processes.find((p) => p.id === s.process);
    if (proc) {
      state.process = proc.id;
      if (proc.materials.some((m) => m.id === s.material)) state.material = s.material;
      else { state.material = proc.materials[0].id; if (project) warnings.push(`"${s.material}" malzemesi bu sürümde yok; ${proc.materials[0].label} seçildi.`); }
    } else if (s.process && project) warnings.push(`"${s.process}" süreci bu sürümde yok.`);
    await loadRules();
    state.lidSel = s.lidMaterial && s.lidMaterial.process && s.lidMaterial.material ? { ...s.lidMaterial } : null;
    try { await loadLidRules(); } catch { state.lidSel = null; state.lidRules = null; if (project) warnings.push('Projedeki kapak malzemesi bu sürümde yok; kapak gövdeyle aynı malzemeden.'); }
    // Tolerans düzeltmeleri: proje dosyası yalnızca ekler (tarayıcıdaki ölçülmüş değerler korunur);
    // geri alma/yineleme anlık görüntüsü ise düzeltmeyi birebir geri yükler (boşsa siler)
    const setTol = (id, ov) => {
      const has = !!(ov && typeof ov === 'object' && Object.keys(ov).length);
      if (project && !has) return;
      const next = { ...state.tolOverrides };
      if (has) next[id] = { ...ov }; else delete next[id];
      state.tolOverrides = next;
      saveTolOverrides(next);
    };
    if (state.lidRules) setTol(state.lidRules.id, s.lidToleranceOverride);
    const holes = (state.analysis.holes || []).map((h, i) => (h.mount ? i : -1)).filter((i) => i >= 0);
    state.selectedHoles = new Set((s.selectedHoles || []).filter((i) => holes.includes(i)));
    if (project && (s.selectedHoles || []).length !== state.selectedHoles.size) warnings.push('Bazı montaj delikleri bu kartta bulunamadı.');
    state.lidMode = LID_MODES.some((m) => m.id === s.lidMode) ? s.lidMode : 'screw';
    state.cornerAxis = ['auto', 'x', 'y'].includes(s.cornerAxis) ? s.cornerAxis : 'auto';
    state.cornerSpec = s.cornerSpec ? normalizeSpec(s.cornerSpec) : null;
    state.snapSpec = normalizeSnapSpec(s.snapSpec);
    state.portOverrides = new Map(Array.isArray(s.portOverrides) ? s.portOverrides : []);
    // Takma yönü seçimi (V2.18): eski projelerde alan yoktur → boş (bulunan yön)
    state.mateOverrides = new Map(Array.isArray(s.mateOverrides) ? s.mateOverrides : []);
    state.sealing = (state.sealingIndex?.levels || []).some((l) => l.id === s.sealing) ? s.sealing : 'none';
    if (s.screwSpec) state.screwSpec = normalizeSpec(s.screwSpec) || state.screwSpec;
    if (s.insertSpec) state.insertSpec = { ...state.insertSpec, ...s.insertSpec };
    const ptypes = panelTypes();
    // RF kart tarafı (V2.19.2) doğrulanır: kimlik ve ad yoksa alan düşer (otomatik), bilinmeyen soket türü onaysız sayılır
    state.panelParts = (s.panelParts || []).filter((p) => ptypes.some((t) => t.id === p.type)).map(({ rfBoard, ...p }) => {
      const rb = normRfBoard(rfBoard);
      return rb ? { ...p, rfBoard: rb } : p;
    });
    if (project && (s.panelParts || []).length !== state.panelParts.length) warnings.push('Bazı panel elemanı tipleri bu sürümde yok; atlandı.');
    state.fits = { lid: 'normal', screw: 'normal', ...(s.fits || {}) };
    state.mount = { type: 'none', size: 'M4', count: 4, axis: 'auto', hole: 'round', ...(s.mount || {}) };
    state.edgeHold = ['auto', 'on', 'off'].includes(s.edgeHold) ? s.edgeHold : 'auto';
    state.encloseOverrides = new Map(Array.isArray(s.encloseOverrides) ? s.encloseOverrides : []);
    state.insertRoom = s.insertRoom && typeof s.insertRoom === 'object' && !Array.isArray(s.insertRoom) ? { ...s.insertRoom } : {};
    state.sideRoom = roomOf(s.sideRoom);
    state.usageAll = USAGES.includes(s.usageAll) ? s.usageAll : null;
    const tMaxIn = Number.isFinite(s.requirements?.tempMax) ? s.requirements.tempMax : null;
    // V2.20: en düşük çalışma sıcaklığı (−60…400 °C, en yüksekten büyük olamaz) ve kurulum kilitleri; eski projelerde alan yoktur → yok
    const tMinRaw = s.requirements?.tempMin;
    const tMinIn = Number.isFinite(tMinRaw) && tMinRaw >= -60 && tMinRaw <= 400 && !(tMaxIn !== null && tMinRaw > tMaxIn) ? Math.round(tMinRaw) : null;
    if (project && tMinRaw !== undefined && tMinRaw !== null && tMinIn === null) warnings.push(`Projedeki en düşük çalışma sıcaklığı (${tMinRaw}) geçersiz; kullanılmadı.`);
    const envIn = normEnvelope(s.requirements?.envelope);
    const holesIn = normMountHoles(s.requirements?.mountHoles);
    if (project && s.requirements?.mountHoles && !holesIn) warnings.push('Projedeki montaj deliği kilidi okunamadı; kullanılmadı.');
    state.req = { tempMax: tMaxIn, tempMin: tMinIn,
      heatW: Number.isFinite(s.requirements?.heatW) && s.requirements.heatW > 0 && s.requirements.heatW <= 1000 ? s.requirements.heatW : null,
      envelope: envIn, mountHoles: holesIn };
    // Freze takım çapı: yoksa ya da geçersizse kural değeri (eski projeler değişmeden açılır)
    const td = s.toolDiameter === null || s.toolDiameter === undefined || s.toolDiameter === '' ? null : Number(s.toolDiameter);
    state.toolDiameter = td !== null && validToolD(td) ? Math.round(td * 100) / 100 : null;
    if (project && td !== null && state.toolDiameter === null) warnings.push(`Projedeki freze takım çapı (${s.toolDiameter}) ${fx(TOOL_LIMITS[0])}–${fx(TOOL_LIMITS[1])} mm aralığında değil; kural değeri kullanıldı.`);
    if (state.req.tempMax) await ensureProcessRules(state.process).catch(() => null);
    if (state.req.tempMax && state.lidSel) await ensureProcessRules(state.lidSel.process).catch(() => null);
    setTol(state.rules.id, s.toleranceOverride);
    // Parametreler: kilitli değerler kayıttaki gibi, kilitsizler tasarım döngüsünden (eksik alan kural varsayılanından)
    state.waivers = s.waivers && typeof s.waivers === 'object' && !Array.isArray(s.waivers) ? { ...s.waivers } : {};
    const def = currentDefaults();
    state.params = { ...def };
    for (const fld of PARAM_FIELDS) if (Number.isFinite(s.params?.[fld.key])) state.params[fld.key] = s.params[fld.key];
    if (Array.isArray(s.locks)) {
      state.locks = new Set(s.locks.filter((k) => PARAM_FIELDS.some((fld) => fld.key === k) && Number.isFinite(s.params?.[k])));
    } else {
      // Eski proje: döngünün değerinden büyük ya da kural varsayılanından küçük olanlar elle girilmiş sayılır (E3)
      const base = baseParams(state.analysis, state.rules);
      state.locks = new Set(PARAM_FIELDS.map((fld) => fld.key).filter((k) => Number.isFinite(s.params?.[k]) &&
        (s.params[k] > def[k] + 1e-6 || s.params[k] < base[k] - 1e-6)));
    }
    state.sheets = null;
    return warnings;
  }

  /** Proje dosyasını uygula (STEP analizi yüklendikten sonra). Dönüş: uyarı metinleri */
  async function importState(s) {
    if (!s || !state.analysis) return ['Proje ayarları uygulanamadı: önce kart yüklenmeli.'];
    state.instant = null;
    state.fromProject = true;
    state.silent = true;
    let warnings = [];
    try {
      warnings = await applySettings(s, { project: true });
    } finally {
      state.silent = false;
    }
    state.holdBuild = false;
    renderSelectors();
    renderParams();
    renderFastening();
    update({ record: false });
    historyReset();
    // Proje açılınca katı model hemen (beklemeden) oluşturulur
    if (canBuild()) generate();
    return warnings;
  }

  const hasDesign = () => !!(state.rules && state.params && state.analysis);
  const isDirty = () => state.hist.present !== null && state.hist.present !== state.hist.saved;
  const markSaved = () => { state.hist.saved = state.hist.present; renderHistory(); };

  /** Otomatik test (tools/selftest.ps1): tasarımın, incelemenin ve son katı modelin özeti */
  function selfTest() {
    const r = state.result;
    const rv = state.review;
    // Bulgunun düzeltmeleri (korpus raporu: kalan bulgunun bir çaresi var mı)
    const fixList = (fd) => (fd.fixes?.length ? fd.fixes : fd.fix ? [fd.fix] : []).filter(Boolean).map((x) => ({ key: x.key, value: x.value ?? null }));
    return {
      report: reportSection(),
      state: exportState(),
      built: isCurrent(),
      volumes: r ? r.volumes : null,
      files: r ? Object.keys(r.files).filter((k) => r.files[k]) : [],
      // STEP çıktısının gövde/kapak sınır kutuları (V2.13: kart döndürüldüyse kartın asıl konumunda)
      stepBounds: r?.stepBounds || null,
      treatReport: r?.treatReport || null,
      loop: state.loop ? { status: state.loop.status, stop: state.loop.stop, iterations: state.loop.iterations, counts: state.loop.counts, changes: state.loop.changes,
        rejected: state.loop.rejected || [], findings: state.loop.findings } : null,
      buildError: state.buildError || null,
      review: rv ? {
        phase: rv.phase, status: rv.status, counts: rv.counts, stop: rv.stop, iterations: rv.iterations,
        findings: rv.findings.map((fd) => ({ id: fd.id, rule: fd.rule, level: fd.level, cat: fd.cat, part: fd.part, title: fd.title, text: fd.text, measured: fd.measured ?? null, limit: fd.limit ?? null, op: fd.op ?? null, unit: fd.unit ?? null, waived: !!fd.waived, autoFixed: !!fd.autoFixed, fixes: fixList(fd) })),
        post: rv.post.map((fd) => ({ rule: fd.rule, level: fd.level, text: fd.text })),
        stale: (rv.stale || []).map((w) => w.id),
      } : null,
      rejected: state.loop ? state.loop.rejected : [],
      buildMs: r && Number.isFinite(r.buildMs) ? Math.round(r.buildMs) : null,
      phase: phase(),
      // Kurulum ölçüleri (V2.20): dış ölçü (kulaklar dahil) ve kilit, kurulum delikleri (kart eksenlerinde), dil–ağız zinciri (en kötü eksen)
      install: state.design?.envelope ? {
        envelope: Object.fromEntries(['L', 'W', 'H'].map((k) => [k, { value: state.design.envelope[k].value, limit: state.design.envelope[k].limit }])),
        holes: installHoles(state.design).map((h) => ({ x: h.x, y: h.y, d: h.d })),
        stack: state.design.tolerance?.stack?.worst || null,
        tempRange: state.design.tolerance?.tempRange || null,
      } : null,
      // Anında tasarım (selftest &instant=1): kararlar, kalanlar ve süre
      instant: state.instant ? {
        ms: state.instant.ms, evaluations: state.instant.res.evaluations, extended: !!state.instant.res.extended, exhausted: state.instant.res.exhausted,
        solved: state.instant.res.solved, before: state.instant.res.before, after: state.instant.res.after,
        current: state.instant.snap === state.hist.present,
        decisions: state.instant.res.decisions.map((d) => ({
          moves: d.moves.map((m) => ({ key: m.key, value: m.value, text: describeMove(m), src: m.src ? m.src.rule : null })),
          resolved: d.resolved.map((x) => x.rule), introduced: d.introduced.map((x) => x.rule),
        })),
        remaining: openFindings().map((fd) => ({ rule: fd.rule, level: fd.level, why: remainingWhy(fd), fixes: fixList(fd) })),
      } : null,
    };
  }

  return { setAnalysis, reportSection, exportState, importState, hasDesign, selfTest, undo, redo, isDirty, markSaved, runInstant: runInstantDesign };
}

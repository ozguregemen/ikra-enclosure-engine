/*
 * Tasarım hesabı (M1).
 * Girdi: PCB analizi + süreç/malzeme kural seti + kullanıcı parametreleri.
 * Çıktı: muhafaza ölçüleri, CAD işçisi için geometri tanımı, DFM kontrolleri.
 * Saf fonksiyonlardır; DOM'a veya CAD çekirdeğine bağımlı değildir.
 *
 * Model (M1): dikdörtgen, yuvarlatılmış köşeli alt gövde + düz kapak.
 * Kapağın altında, gövdenin iç duvarlarına oturan konumlandırma dili vardır.
 * Koordinatlar STEP dosyasıyla aynıdır: çıktı PCB modeliyle hizalı açılır.
 */

const CORNER_MIN_GAP = 0.2; // mm: PCB köşesi ile yuvarlatılmış iç köşe arasında kalacak en az boşluk
const LIP_COMPONENT_GAP = 0.3; // mm: kapak dili ile altındaki bileşen arası en az boşluk
const LIP_MIN_LENGTH = 4; // mm: bundan kısa dil parçası üretilmez
// RF bileşeni ipuçları: alt dize olarak aranacaklar ve tam kelime (token) olarak aranacaklar
const RF_SUBSTR = /(gps|gnss|antenna|anten|bluetooth|lora|radar|u\.?fl|ipex|wi-?fi)/i;
const RF_TOKENS = new Set(['ant', 'rf', 'sma', 'ble', 'lte', 'gsm', 'nfc', 'mmwave']);
// Kablosuz yonga ve modül aileleri (V2.11, görülmemiş kartlar; üreticilerin ürün aileleri, V): kartlar radyo yongasını çoğu
// zaman yalnız parça numarasıyla adlandırır (ör. "U19 CYW43439", "U3 ESP32-WROOM-32E"). Espressif ESP32/ESP8266 ve WROOM/
// WROVER modülleri, Infineon CYW43 ve Broadcom BCM43 Wi-Fi/Bluetooth, Nordic nRF24/51–54/70/91, TI CC1101/CC13xx/CC25xx/
// CC26xx/CC32xx, Semtech SX126x/SX127x ve LLCC68 (LoRa), HopeRF RFM, Digi XBee, ST STM32WB/WL, Silicon Labs EFR32, Realtek
// RTL87xx, TI WL18xx, Microchip ATWINC; genel sözcükler WLAN, wireless, Zigbee. Liste eksik kalabilir: adıyla tanınmayan
// radyo için metal gövdede ayrıca bilgi verilir (RF-METAL-BODY)
const RF_FAMILY = /(esp32|esp8266|wroom|wrover|cyw43|bcm43|nrf(24|5\d|7\d|91)|cc(1101|13\d\d|25\d\d|26\d\d|32\d\d)|sx12[67]\d|llcc68|rfm\d\d|xbee|stm32w[bl]|efr32|rtl87\d\d|wl18\d\d|atwinc|wlan|wireless|zigbee)/i;
// PCB/çip anten: kartın dışına taşsa da kutunun içinde kalmalı (duvardan açıklık açılmaz)
export const isAntennaName = (name) => /(anten|antenna|chip_?ant|pcb_?ant)/i.test(name) || String(name).toLowerCase().split(/[^a-z0-9]+/).includes('ant');
export const isRfName = (name) => RF_SUBSTR.test(name) || RF_FAMILY.test(name) ||
  String(name).toLowerCase().split(/[^a-z0-9]+/).some((t) => RF_TOKENS.has(t));
/**
 * Kartın RF çıkışı ailesi (V2.19.1): panel RF konnektörünün kablosunun karttaki ucu adından tanınır; ufl, sma, rpsma ya da null.
 * u.FL ile I-PEX MHF I birbirine takılır [GCT, R25]; daha küçük kuşaklar (W.FL, MHF II/III/4) u.FL fişine uymaz (V). Kenar
 * SMA ve RP-SMA soketi kablo takımıyla panele taşınır. SMA kılıflı diyot (D_SMA, DO-214AC) RF çıkışı değildir (V). Adıyla
 * tanınmayan çıkış bağlantı sayılmaz: metal gövdede RF-METAL-BODY geçmez
 */
// SMA kılıflı diyot (D_SMA, DO-214AC; TVS): adında SMA geçse de RF çıkışı değildir (V). Antensiz RF-METAL-BODY dalı da bunu
// kartın RF konnektörü saymaz (V2.19.3)
const SMA_DIODE_RE = /diode|tvs|do-?214|(^|[^a-z0-9])d[-_ ]?sma($|[^a-z])/i;
// Kart içi mikro koaksiyel konnektör (u.FL, I-PEX MHF ve küçük kuşakları, W.FL; V2.19.3): takılı yüksekliği en çok 2,5 mm
// [R20]; pigtail kutunun içinde takılır, dış anten duvardaki ya da kapaktaki açıklıktan buna takılmaz (V)
const MICRO_COAX_RE = /(^|[^a-z0-9])(u\.?fl|w\.?fl|i-?pex|mhf)/i;
export function rfOutputFamily(name) {
  const s = String(name || '').toLowerCase();
  if (/(^|[^a-z0-9])rp[-_ ]?sma($|[^a-z])/.test(s)) return 'rpsma';
  if (/(^|[^a-z0-9])sma($|[^a-z])/.test(s)) return SMA_DIODE_RE.test(s) ? null : 'sma';
  if (/mhf[-_ ]?(ii|iv|[2-9])|(^|[^a-z0-9])w\.?fl($|[^a-z])/.test(s)) return null;
  return /(^|[^a-z0-9])(u\.?fl|i-?pex|mhf([-_ ]?(1|i))?)($|[^a-z])/.test(s) ? 'ufl' : null;
}

import { detectPorts, isConnectorName, isPortName, manualPort, partWallGap, PORT_SIDES } from './ports.js';
import { compileFamilies, mateFor, applyUserMate, needsMate, mateLabel, dirLabel } from './mating.js';
import { planPanel, panelData, FACE_LABEL, holeText, rfUnlinkedWhy, normRfBoard } from './panel.js';
import { planMount } from './mount.js';
import { planEdgeHold, holdSpreadCheck } from './edgehold.js';
import { planSnap } from './snap.js';
import { toleranceOf, lidGap, adjustScrewRow, pocketAf, compHole, tolAt } from './fits.js';
import { recessM } from './screw-shapes.js';
import { grooveInnerPerimeter, selectOring, selectOringMaterial, oringMaxStretch, oringRing } from './oring.js';
import { pickLength, plugEnvelope, plugAdjust, roofOpening, panelTypeFor, SEAL_PATH_LABEL, planCovers, coverRects, coverFasteners, coverBody,
  usageOf, defaultUsage, powerPartId, connectorFamily, USAGE_PATH, USAGE_LABEL, glandSizes, glandNote, plugZoneDepth, GLAND_GAP, PLUG_BEND,
  faceEnvelope, faceZoneDepth, FACE_USAGES } from './ipport.js';
import { OPPOSITE_SIDE, slideFree } from './insertpath.js';
import { clampPitchMax, lidModulus, planEdgeSpots, thermalRise, areaForRise } from './ipcalc.js';
import { runDesignLoop } from './dfm/loop.js';
import { planNotchTabs, trimLipBehindTabs, TAB_MIN } from './notchtab.js';
import { bumpName } from './plate.js';
import { injectionDraft, lidTubeDraft, concaveMinR, cncToolDiameter, validToolDiameter, stdCutterAtMost, nutDogboneR, nutMaxTool, NUT_RELIEF_MIN,
  cncCornerLimits, cncCutoutR, cncDepthMachinable, stdCutterForDepth, STD_CUTTERS, CNC_DEPTH_RATIO_MAX, CNC_SMALL_TOOL, CNC_SMALL_TOOL_DEPTH } from './treat.js';

// Isıyla gömülen insert: kör delik = insert boyu + 1 mm (CNC Kitchen)
const INSERT_HOLE_EXTRA = 1.0;
// Kılavuzlu kör delik: son tam dişin altında matkap ucu payı max(0,5·d; 5·P), en fazla 5·P + 1,5 mm (Xometry, NASA JSC-67701)
const tapOverrun = (d, P) => Math.min(Math.max(0.5 * d, 5 * P), 5 * P + 1.5);
const pitchOf = (ts, d) => ts?.P ?? Math.round((0.15 * d + 0.05) * 100) / 100;
/**
 * Delik kılavuzla mı açılır (matkap ucu payı gerekir): doğrudan kılavuz ya da kütüphanede verisi olmayan Helicoil
 * (doğrudan kılavuz olarak hesaplanır). Standoff ve köşe boss'u yolları aynı koşulu kullanır.
 */
export const usesTapOverrun = (m, ins) => m === 'tapped' || (m === 'helicoil' && !ins);
/** Kör delik derinliği kuralı: FDM insert → FDM-INSERT-DEPTH, CNC kılavuz → CNC-TAP-DEPTH, diğerleri FAS-DEPTH */
const depthRuleOf = (m, ins, process) => (m === 'insert' && process === 'fdm' ? 'FDM-INSERT-DEPTH'
  : usesTapOverrun(m, ins) && process === 'cnc' ? 'CNC-TAP-DEPTH' : 'FAS-DEPTH');
// RF: anten çevresinde metal parça bulunmaması gereken mesafe (Espressif ESP32 donanım kılavuzu, 15 mm)
const RF_KEEPOUT = 15;
// Karbon fiber / karbon katkılı (kayıplı, kısmen iletken) malzemeler
const CARBON_FILLED = new Set(['pacf', 'petgcf']);
/** Malzeme RF için kayıplı mı (karbon katkılı; RF-LOSSY-MATERIAL ile aynı ölçüt). Tam iletken (metal) malzemeler ayrıca rules.conductive. */
export const isRfLossy = (rules) => !!rules && (CARBON_FILLED.has(rules.material) || rules.carbon_filled === true);
/** Malzeme RF'yi keser mi (metal ya da iletken dolgulu; RF-METAL-BODY ile aynı ölçüt) */
export const isRfConductive = (rules) => !!rules && (!!rules.conductive || rules.conductive_filler === true);
/**
 * RF geçirgen kapak adayları (V2.11, korpus; RF-METAL-BODY düzeltmesi): iletken gövdede kullanıcı kapak malzemesi seçmediyse
 * gövdenin sürecindeki ilk bulunan malzeme önerilir. Hepsi katkısız plastik (anten kılavuzları: metal ve karbon katkılı
 * malzeme anteni perdeler, katkısız plastik geçirir). Sıra (V): PC darbe ve 120 °C dayanımıyla IP muhafaza kapaklarının
 * yaygın malzemesi; ASA UV dayanımı; PETG; ABS.
 */
export const RF_LID_ORDER = Object.freeze(['pc', 'asa', 'petg', 'abs']);
/**
 * Anten bölgesi (RF-METAL-BODY, RF-LOSSY-MATERIAL, anten çevresi metal kontrolleri): anten adlı parçalar, yoksa RF modülleri
 * (ör. Wi-Fi/Bluetooth kalkanı). Arayüzdeki malzeme önerileri de bu ölçütü kullanır.
 */
export function rfZoneParts(parts) {
  const list = (parts || []).filter((pt) => !pt.isBoard && pt.box && !isConnectorName(pt.name || ''));
  const ant = list.filter((pt) => isAntennaName(pt.name || ''));
  return ant.length ? ant : list.filter((pt) => isRfName(pt.name || ''));
}
// Enjeksiyon kapak dili en az çıkma açısı (IM-24/IM-39, Bonenberger; DuPont): dil çıkıntı gibi ≥ 2° (treat.js IM_LIP_DRAFT ile aynı)
const LID_LIP_DRAFT = 2;
// Takım önerileri treat.js STD_CUTTERS standart freze çaplarından (stdCutterAtMost) seçilir
// Somun cebi köşeleri boşaltılamadığında (R = Ø/2) cep kenarlarında kalması gereken en kısa düz kısım, mm: somun yan
// yüzü buna dayanarak dönmeye karşı tutulur. Kaynakta ölçü yok: 0,5 mm TASARIM TERCİHİDİR.
const NUT_MIN_FLAT = 0.5;
/** Freze seçimi düzeltmesi (yalnızca öneri; döngü uygulamaz): options.toolDiameter */
const toolFix = (d) => ({ key: 'toolDiameter', value: d, label: `Ø${f(d)} mm freze seç`, auto: false });

/**
 * Altıgen somunun, köşeleri takım yarıçapı R ile yuvarlak kalan (boşaltılmamış) altıgen cebe oturma payı, mm
 * (eksi = girişim, somun oturmaz). Cep: anahtar ağzı sp, köşe yayının merkezi köşe ekseninde (sp/2 − R)/cos30°.
 * Somun: anahtar ağzı sn, köşeleri e (en küçük köşe ölçüsü) çemberiyle kesik; en dıştaki nokta V, e/2 çemberi ile yan
 * yüzün kesiştiği köşedir. Pay = R − |V − yay merkezi|.
 * R ≥ sp/2 ise cepte düz kenar kalmaz (freze anahtar ağzından geniş: cep yuvarlak delik olur, somun dönmeye karşı
 * tutulmaz): −Infinity döner.
 */
export function hexCornerFit(sp, R, sn, e) {
  const c30 = Math.cos(Math.PI / 6);
  if (!(R < sp / 2 - 1e-9)) return -Infinity;
  const dc = (sp / 2 - R) / c30;
  const a = sn / 2;
  const rho = Math.max(a, (Number.isFinite(e) && e > 0 ? e : 1.093 * sn) / 2);
  const psi = Math.PI / 6 - Math.acos(Math.min(1, a / rho));
  return R - Math.hypot(rho * Math.cos(psi) - dc, rho * Math.sin(psi));
}

const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const f = (v) => nf.format(Math.round(v * 100) / 100);
const f1 = (v) => nf.format(Math.round(v * 10) / 10);
/** Üç anlamlı basamak (m² cinsinden alanlar) */
const nfSig3 = new Intl.NumberFormat('tr-TR', { maximumSignificantDigits: 3 });
const fs3 = (v) => nfSig3.format(v);
/** Eksi sayıda tire yerine eksi işareti (°C aralıkları) */
const tc = (v) => String(v).replace('-', '−');

export const PARAM_FIELDS = [
  { key: 'wall', label: 'Et kalınlığı', step: 0.1 },
  { key: 'pcbClearance', label: 'PCB–duvar boşluğu', step: 0.05 },
  { key: 'topClearance', label: 'Bileşen üstü boşluk', step: 0.1 },
  { key: 'standoffHeight', label: 'PCB altı yükseklik', step: 0.1 },
  { key: 'cornerRadius', label: 'İç köşe radyüsü', step: 0.1 },
];

/** toolDiameter: tasarım seçeneklerindeki CNC freze çapı (options.toolDiameter; null = kural dosyası) */
export function paramHint(key, rules, analysis, defaults = null, toolDiameter = null) {
  switch (key) {
    case 'wall': {
      const auto = defaults && defaults.wall > rules.default_wall + 1e-6 ? ` · IP conta kanalı için ${f(defaults.wall)} seçildi` : '';
      return `kural: ${f(rules.recommended_wall_min)}–${f(rules.recommended_wall_max)} (en az ${f(rules.min_wall)})${auto}`;
    }
    case 'pcbClearance': return `kural: ${f(rules.pcb_clearance_xy)}`;
    case 'topClearance': {
      const auto = defaults && defaults.topClearance > rules.component_clearance_z + 1e-6
        ? ` · port üstü conta kanalı ya da panel elemanı için ${f(defaults.topClearance)} seçildi` : '';
      return `kural: ${f(rules.component_clearance_z)}${auto}`;
    }
    case 'standoffHeight': {
      const below = analysis.maxBelow ? analysis.maxBelow.value : 0;
      const base = Math.max(rules.min_standoff_height, below + rules.under_board_clearance);
      const auto = defaults && defaults.standoffHeight > base + 1e-6
        ? ` · insert/vida boyuna göre ${f(defaults.standoffHeight)} seçildi` : '';
      return `alttan taşan ${f(below)} + ${f(rules.under_board_clearance)}; en az ${f(rules.min_standoff_height)}${auto}`;
    }
    case 'cornerRadius': {
      if (rules.process !== 'cnc') return `kural: en az ${f(rules.corner_radius_min)}`;
      const cl = cncCornerLimits(rules, toolDiameter);
      return `takım Ø${f(cl.tool)} → en az ${f(cl.rMin)}, önerilen ${f(cl.rNeed)} (1,3 × takım yarıçapı)`;
    }
    default: return '';
  }
}

const round2 = (v) => Math.round(v * 100) / 100;
const round3 = (v) => Math.round(v * 1000) / 1000;

/**
 * Çalışma sıcaklığı aralığı (V2.20). Ölçüler ISO 1 referans sıcaklığında (20 °C) tanımlıdır; ısıl genleşme farkı bu sıcaklığa
 * göre alınır. Girilmeyen uç 20 ± 40 °C'dir (önceki sabit ΔT = 40 K, V); yalnız en düşük girildiyse ve 60 °C'yi aşıyorsa en
 * yüksek ona eşitlenir. Ters girilen aralıkta en düşük en yükseğe eşitlenir.
 */
export const T_REF = 20;
export function tempRangeOf(options = {}) {
  const gMin = Number.isFinite(options.tempMin) ? options.tempMin : null;
  const gMax = Number.isFinite(options.tempMax) ? options.tempMax : null;
  const hi = gMax !== null ? gMax : Math.max(T_REF + 40, gMin ?? -Infinity);
  const lo = gMin !== null ? Math.min(gMin, hi) : Math.min(T_REF - 40, hi);
  return { ref: T_REF, lo, hi, given: { lo: gMin !== null, hi: gMax !== null } };
}

/**
 * Dil–ağız tolerans zinciri (V2.20, LID-FIT-STACK): son geometriden eksen başına gövde ağzı (kavite iç ölçüsü) ve kapak dilinin
 * dış ölçüsü (iki karşı kenarda dil varsa). Gövde ve kapak toleransları ayrıdır (toleranceOf: genel + boy payı). Aynı malzeme ve
 * süreçte iki parça aynı yönde çeker: boy payının yalnız dörtte biri ilişkisiz sayılır (lidGap ile aynı varsayım, V); farklı
 * malzemede tamamı. Isıl: çap farkı (αgövde − αkapak)·ağız·(T − 20) değişir, aralığın uçlarında. En kötü durum (aritmetik toplam,
 * her iki parça birden sınırda) ve RSS (karelerin toplamının kökü; bağımsız, merkezli, normal dağılım varsayımı). Değerler kenar
 * başına mm (çap farkının yarısı); nomWorst: en kötü sıcaklıkta anma boşluk, tWorst o sıcaklık.
 */
export function lidFitStack({ cav, lipBars, tol, lidTol, mixed, cteBody, cteLid, range }) {
  const share = mixed ? 1 : 0.25;
  const dAlpha = mixed && cteBody && cteLid ? (cteBody - cteLid) * 1e-6 : 0;
  const axisOf = (mouth, lip) => {
    const tolBody = tol.general + (share * tol.per_100mm * mouth) / 100;
    const tolLid = lidTol.general + (share * lidTol.per_100mm * lip) / 100;
    const c0 = mouth - lip;
    const cLo = c0 + dAlpha * mouth * (range.lo - range.ref);
    const cHi = c0 + dAlpha * mouth * (range.hi - range.ref);
    const cMin = Math.min(cLo, cHi);
    const cMax = Math.max(cLo, cHi);
    return {
      mouth: round3(mouth), lip: round3(lip), tolBody: round3(tolBody), tolLid: round3(tolLid), nom: round3(c0 / 2),
      min: round3((cMin - tolBody - tolLid) / 2), max: round3((cMax + tolBody + tolLid) / 2), rss: round3((cMin - Math.hypot(tolBody, tolLid)) / 2),
      nomWorst: round3(cMin / 2), thermal: round3((cMin - c0) / 2), tWorst: dAlpha === 0 ? range.ref : cLo <= cHi ? range.lo : range.hi,
    };
  };
  const axes = [];
  for (const [k, axis] of [[0, 'X'], [1, 'Y']]) {
    const lo = lipBars.filter((l) => l.side === `-${axis}`);
    const hi = lipBars.filter((l) => l.side === `+${axis}`);
    if (!lo.length || !hi.length) continue;
    const mouth = cav.max[k] - cav.min[k];
    const lip = Math.max(...hi.map((l) => l.max[k])) - Math.min(...lo.map((l) => l.min[k]));
    axes.push({ axis, ...axisOf(mouth, lip) });
  }
  const worst = axes.length ? axes.reduce((a, b) => (b.min < a.min ? b : a)) : null;
  // Başka bir model boşluğuyla (ör. bol geçme) aynı zincir: dil her kenarda dGap kadar içeri çekilir
  const withGap = (dGap) => axes.map((a) => ({ axis: a.axis, ...axisOf(a.mouth, a.lip - 2 * dGap) }));
  return { axes, worst, share, dAlpha, withGap };
}

/**
 * Varsayılan parametreler: kural dosyasının değerleriyle başlayıp tasarım inceleme döngüsünün
 * (dfm/loop.js) güvenli otomatik düzeltmeleriyle yakınsatılmış değerler (kullanıcı kilidi yok).
 * options (fasteners, lidMode, selectedHoles...) verilirse PCB altı yükseklik insert/diş derinliğine
 * ve vida boyuna, et kalınlığı IP conta kanalına göre yükselir.
 */
export function defaultParams(analysis, rules, options = {}) {
  return runDesignLoop(analysis, rules, { userParams: {} }, options).params;
}

const MIN_FLOOR_UNDER_HOLE = 0.8; // mm: vida deliği altında kalacak en az taban
const TUBE_GAP = 0.1; // mm: kapak borusu ile PCB üst yüzü arası
const FASTENER_OBSTACLE_GAP = 0.2; // mm

export const LID_MODES = [
  { id: 'screw', label: 'PCB vidalarıyla ortak' },
  { id: 'corner', label: 'Köşe vidaları' },
  { id: 'snap', label: 'Geçme kancası' },
  { id: 'none', label: 'Vidasız (sıkı geçme)' },
];

const METHOD_TEXT = {
  insert: 'ısıyla gömülen insert', tapped: 'kılavuz çekilmiş diş', self_tap: 'sac vidası (plastik için)', helicoil: 'Helicoil tel dişli burç',
  nut: 'somun cebi', standoff: 'hazır aralayıcı',
};

/**
 * Toolbox burç seçiminden bu boyut için burç ve varyant (boy). ispec.variant 'auto' ise:
 * ısıyla gömülen insertte standart (uzun) boy, Helicoil'de kural dosyasındaki helicoil_length_d (ör. 2 → "2d").
 */
function insertFor(itype, size, ispec, rules) {
  if (!itype) return null;
  const z = itype.sizes[size];
  if (!z) return null;
  let v = ispec.variant !== 'auto' ? z.variants.find((x) => x.id === ispec.variant) : null;
  if (!v && itype.kind === 'helicoil') {
    const want = `${rules.helicoil_length_d || 2}d`;
    v = z.variants.find((x) => x.id === want) || z.variants[Math.floor(z.variants.length / 2)];
  }
  if (!v) v = z.variants.filter((x) => !x.short).pop() || z.variants[z.variants.length - 1];
  return { ...z, v };
}

/**
 * Gövdedeki vida deliği (insert / Helicoil / kılavuz / sac vidası ön deliği) ölçüleri.
 * fullEngage: vidanın burcun/dişin tamamını kavraması için hedef tutunma (köşe vidalarında boy seçimi).
 */
function holeFeature(m, s, ts, rules, itype, ispec, tapping) {
  const ins = m === 'insert' || m === 'helicoil' ? insertFor(itype, s.size, ispec, rules) : null;
  const engageD = tapping ? Math.max(2, rules.thread_engagement_d) : rules.thread_engagement_d;
  let featureD;
  let required;
  let minEngage;
  let fullEngage;
  if (m === 'insert') {
    const L = ins ? ins.v.L : s.insert_length;
    featureD = ins ? ins.v.hole : s.insert_hole;
    required = L + INSERT_HOLE_EXTRA;
    minEngage = 0.7 * L;
    fullEngage = L + 0.5;
  } else if (m === 'helicoil' && ins) {
    featureD = ins.drill;
    required = ins.v.L + 3.5 * ins.P + 0.5;
    minEngage = ins.v.L;
    fullEngage = ins.v.L + 0.5;
  } else {
    featureD = m === 'self_tap' ? s.selftap_pilot : s.tap_drill;
    // Kılavuzlu kör delikte (verisiz Helicoil dahil) matkap ucu payı; sac vidası ön deliğinde 0,5 mm uç payı
    required = engageD * s.d + (usesTapOverrun(m, ins) ? tapOverrun(s.d, pitchOf(ts, s.d)) : 0.5);
    minEngage = engageD * s.d;
    fullEngage = engageD * s.d + 0.5;
  }
  let od = Math.max(rules.boss_min_diameter, featureD + 2 * rules.boss_outer_wall);
  if (m === 'self_tap') od = Math.max(od, 2.2 * s.d, tapping ? 2.5 * featureD : 0);
  if (m === 'insert' && ins) od = Math.max(od, ins.v.d1 + 2 * ins.v.wall);
  if (m === 'helicoil' && ins) od = Math.max(od, ins.dhc + 2 * rules.boss_outer_wall);
  return { featureD, required, minEngage, fullEngage, od, ins };
}

/** Gömme baş oyuğu (silindir/bombe başlar): Ø ≈ dk + 1 (M3 İmbus 6,5, M4 8; DIN 974-1 orta seriyle uyumlu), derinlik k + pul + 0,3 */
export function counterboreFor(headD, headH, washer, comp = 0) {
  const d = Math.max(headD + 1.0, washer ? washer.d2 + 0.6 : 0) + comp;
  return { d: Math.round(d * 10) / 10, depth: Math.round((headH + (washer ? washer.s : 0) + 0.3) * 100) / 100 };
}

/**
 * Köşe kapak vidası planı (geometriden bağımsız): tip, boyut, gövde tarafı yöntemi ve boss çapı.
 * Boyut 'auto' ise M3 (sac vidasında ST2.9), yoksa tipin en uygun boyutu.
 */
function planCorner(options, rules) {
  const fasteners = options.fasteners;
  if (!fasteners) return null;
  const base = { type: 'iso7045', size: 'auto', length: 'auto', material: 'auto', washer: 'none', washerMaterial: 'match', headSeat: 'surface', ...(options.screwSpec || {}) };
  const spec = options.cornerSpec ? { ...base, ...options.cornerSpec } : { ...base, size: 'auto', length: 'auto' };
  const ctype = (options.toolbox?.types || []).find((t) => t.id === spec.type) || null;
  const ctol = toleranceOf(rules, options.tolerance);
  const table = screwTable(fasteners, ctype).map((r) => adjustScrewRow(r, ctol, options.fits?.screw || 'normal'));
  const sizes = ctype ? Object.keys(ctype.sizes) : table.map((x) => x.size);
  const size = spec.size !== 'auto' && sizes.includes(spec.size) ? spec.size
    : ['M3', 'ST2.9', 'M2.5', 'M4'].find((x) => sizes.includes(x)) || sizes[sizes.length - 1];
  const s = table.find((x) => x.size === size);
  if (!s) return null;
  const ts = typeSize(ctype, size);
  const tapping = isTapping(ctype);
  const ispec = { type: 'auto', variant: 'auto', ...(options.insertSpec || {}) };
  const inserts = options.toolbox?.inserts || [];
  const ruleMethod = rules.fastening || 'insert';
  let m;
  let itC = null;
  if (tapping) m = 'self_tap';
  else if (ispec.type === 'none') m = 'tapped';
  else if (ispec.type === 'rx-heatset' || ispec.type === 'helicoil-fr') {
    itC = inserts.find((t) => t.id === ispec.type) || null;
    m = itC?.kind === 'helicoil' ? 'helicoil' : 'insert';
  } else m = ['insert', 'helicoil', 'tapped', 'self_tap'].includes(ruleMethod) ? ruleMethod : 'tapped';
  if (!itC && (m === 'insert' || m === 'helicoil')) itC = inserts.find((t) => t.kind === (m === 'helicoil' ? 'helicoil' : 'heatset')) || null;
  const feat = holeFeature(m, s, ts, rules, itC, ispec.type === 'auto' ? { variant: 'auto' } : ispec, tapping);
  return { spec, ctype, s, ts, size, tapping, method: m, itype: itC, ...feat, Rb: feat.od / 2 };
}

/** PCB deliğinden geçebilecek en büyük metrik vida (allowed: izin verilen boyut adları, isteğe bağlı) */
export function pickScrew(holeD, screws, allowed = null) {
  let best = null;
  for (const s of screws) {
    if (allowed && !allowed.includes(s.size)) continue;
    if (s.min_pcb_hole <= holeD + 1e-6 && (!best || s.d > best.d)) best = s;
  }
  return best;
}

/**
 * Belirli bir boyun bu tasarımda durumu: 'ok' | 'short' (az tutunur) | 'long' (deliğin dibine dayanır).
 * info: { grip, available, minEngage } (computeDesign().fastenInfo)
 */
function lengthStatus(info, L) {
  const engagement = L - info.grip;
  if (engagement > info.available - 0.3 + 1e-9) return { status: 'long', engagement };
  if (engagement < info.minEngage - 1e-9) return { status: 'short', engagement };
  return { status: 'ok', engagement };
}

/** Toolbox tipinden seçilen boyutun baş ölçüleri ve boy serisi */
function typeSize(ttype, size) {
  return ttype && ttype.sizes ? ttype.sizes[size] || null : null;
}

/** Toolbox kütüphanesindeki tüm tipler (kategori › grup › tip) */
export function libraryTypes(lib, categoryId = null) {
  if (!lib) return [];
  return lib.categories.filter((c) => !categoryId || c.id === categoryId).flatMap((c) => (c.groups || []).flatMap((g) => g.types));
}

/** Pul boyutu: metrikte aynı, sac vidasında (ST) diş dış çapını geçen en küçük metrik pul */
const ST_WASHER = { 'ST2.2': 'M2.5', 'ST2.9': 'M3', 'ST3.5': 'M4', 'ST4.2': 'M4' };
export const washerSizeFor = (size) => ST_WASHER[size] || size;

/** Vida malzemesi: seçim tipte izinliyse o, değilse tipin varsayılanı (listenin ilki) */
export function resolveScrewMaterial(ttype, want, materials) {
  const allowed = ttype?.materials || [];
  const id = want && want !== 'auto' && allowed.includes(want) ? want : allowed[0];
  return materials.find((m) => m.id === id) || null;
}

/** Pul malzemesi: 'pa66' (yalıtım) ya da vidaya uygun olan */
export function resolveWasherMaterial(wtype, want, screwMat, materials) {
  const allowed = wtype?.materials || [];
  let id;
  if (want === 'pa66' && allowed.includes('pa66')) id = 'pa66';
  else if (screwMat?.family === 'stainless') id = 'a2';
  else if (screwMat?.family === 'plastic') id = allowed.includes('pa66') ? 'pa66' : 'a2';
  else if (screwMat?.family === 'brass') id = allowed.includes('brass') ? 'brass' : 'a2';
  else id = wtype?.kind === 'flat' ? 'st200zn' : 'springzn';
  if (!allowed.includes(id)) id = allowed[0];
  return materials.find((m) => m.id === id) || null;
}

/**
 * VDI 2230 yaklaşımıyla vida ön yükü ve en büyük sıkma torku.
 * d, P: diş; rp: akma (MPa); mu: sürtünme; nu: kullanım oranı; dw: baş/pul oturma çapı; dh: delik çapı.
 * Dönen kT: birim ön yük başına tork (N·mm/N) — bağlantı sınırlarını torka çevirmek için.
 */
export function screwTorque({ d, P, rp, mu, nu = 0.9, dw, dh, countersunk = false }) {
  const d2 = d - 0.6495 * P;
  const d3 = d - 1.2269 * P;
  const ds = (d2 + d3) / 2;
  const As = (Math.PI / 4) * ds * ds;
  const k = 1.5 * (d2 / ds) * (P / (Math.PI * d2) + 1.155 * mu);
  const F = (nu * rp * As) / Math.sqrt(1 + 3 * k * k);
  const muK = countersunk ? mu / Math.cos(Math.PI / 4) : mu;
  const Dkm = (dw + dh) / 2;
  const kT = 0.16 * P + 0.58 * mu * d2 + (muK * Dkm) / 2;
  return { F, T: (F * kT) / 1000, kT };
}

const roundTorque = (t) => (t >= 1 ? Math.round(t * 10) / 10 : Math.round(t * 100) / 100);
const LIMIT_TEXT = {
  screw: 'vida dayanımı', bearing_lid: 'kapakta baş/pul baskısı', bearing_pcb: 'PCB yüzeyinde baş/pul baskısı',
  strip: 'gövdede diş sıyırma', insert: 'insertin plastikten sökülmesi', helicoil: 'Helicoil yuvası (gövde)',
  nut_bearing: 'somunun gövdeye baskısı', standoff: 'aralayıcı dişi',
};
export const torqueLimitText = (k) => LIMIT_TEXT[k] || k;

/** Sac vidası (ST dişi): dişini plastikte kendisi açar */
export const isTapping = (ttype) => !!ttype && ttype.thread === 'ST';

/**
 * Tipin boyut tablosu (geçiş deliği, PCB deliği, kılavuz/insert/ön delik). Metrik tiplerde fasteners.json,
 * sac vidalarında tipin kendi ölçüleri kullanılır.
 */
export function screwTable(fasteners, ttype) {
  if (!isTapping(ttype)) return fasteners ? fasteners.screws : [];
  return Object.entries(ttype.sizes).map(([size, z]) => ({
    size, d: z.d, min_pcb_hole: z.min_pcb_hole, clearance: z.clearance,
    selftap_pilot: z.pilot, tap_drill: z.pilot, insert_hole: null, insert_length: null, head_d: z.dk, head_h: z.k,
  }));
}

const nfDrive = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });

/**
 * Yıldız izi (ISO 4757): H Phillips, Z Pozidriv. İstenen iz tipte izinliyse o, değilse tipin varsayılanı (recess);
 * izi olmayan tiplerde (düz, imbus, torx) null. Eski proje dosyalarında alan yoktur → varsayılan (H).
 */
export function resolveRecess(ttype, want) {
  if (!ttype || !ttype.recess) return null;
  const allowed = ttype.recesses || [ttype.recess];
  return want && allowed.includes(want) ? want : ttype.recess;
}

/** Tahrik ölçüsü metni: PH1, PZ1, T10, imbus 2,5 mm, düz 0,8 mm (recess: seçilen yıldız izi, yoksa tipin varsayılanı) */
export function driveText(ttype, sz, recess = null) {
  if (!ttype || !sz || sz.drive === undefined) return '';
  switch (ttype.drive_kind) {
    case 'cross': return `${(recess || ttype.recess) === 'Z' ? 'PZ' : 'PH'}${sz.drive}`;
    case 'torx': return `T${sz.drive}`;
    case 'hex': return `imbus ${nfDrive.format(sz.drive)} mm`;
    case 'slot': return `düz ${nfDrive.format(sz.drive)} mm`;
    default: return String(sz.drive);
  }
}

/**
 * SolidWorks Toolbox tarzı tanım: "ISO 7045 - M3 × 12 - H", "ISO 7049 - ST2.9 × 13 - C - H", Pozidriv "… - Z";
 * kombi vidada vida sembolü, pul tipi ve pul sertlik sınıfı: "ISO 10644 - M3 × 10 - H - S3 - N - 200 HV"
 * (ISO 10644:2009 madde 7 öğeleri)
 */
export function designation(ttype, size, L, recess = null) {
  const len = L === null || L === undefined ? '…' : nfDrive.format(L);
  const rec = ttype.recess ? recess || ttype.recess : null;
  const cw = ttype.combi ? ttype.sizes?.[size]?.washer : null;
  return `${ttype.code} - ${size} × ${len}${ttype.form ? ' - ' + ttype.form : ''}${rec ? ' - ' + rec : ''}` +
    (ttype.combi ? ` - ${ttype.combi}${cw?.type ? ' - ' + cw.type : ''}${ttype.washer_hardness ? ' - ' + ttype.washer_hardness : ''}` : '');
}

/**
 * Kombi vidanın (ISO 10644) vidaya takılı düz pulu (ISO 10673): pul tipi gibi davranır (oturma, tork, boy, 3B, BOM).
 * ISO 10644 yalnızca çelik vidaları kapsar: pul 200 HV galvanizli çeliktir. Kombi değilse ya da boyutta pul yoksa null.
 */
export function combiWasher(ttype, size) {
  const z = ttype?.combi ? ttype.sizes?.[size]?.washer : null;
  if (!z) return null;
  return {
    type: { id: 'iso10673', code: 'ISO 10673', name: `Düz pul, kombi vida için (tip ${z.type})`, kind: 'flat', materials: ['st200zn'], captive: true },
    z: { d1: z.d1, d2: z.d2, s: z.s, form: z.type },
  };
}

/**
 * Port açıklığı düzeltmesi sınırları (mm). pad: her yanda kural boşluğuna eklenen pay; plugW/plugH: karşı fişin gövdesi
 * (kılıf) en × yükseklik, 0 = konnektör kesiti; plugDu/plugDz: fiş merkezinin konnektör kesiti merkezinden kayması
 * (duvar boyunca eksenin artı yönü / yukarı).
 */
export const PORT_ADJ_LIMITS = { pad: [0, 10], plugW: [0, 100], plugH: [0, 100], plugDu: [-30, 30], plugDz: [-30, 30] };

/** Port geçersiz kılmasındaki düzeltme alanları: sayı olmayan alan yok sayılır, aralık dışı değer sınıra çekilir; hepsi 0 ise null */
export function portAdjust(ov) {
  if (!ov || typeof ov !== 'object') return null;
  const out = {};
  for (const [k, [lo, hi]] of Object.entries(PORT_ADJ_LIMITS)) {
    const v = Number(ov[k]);
    out[k] = ov[k] === null || ov[k] === undefined || ov[k] === '' || !Number.isFinite(v) ? 0 : Math.min(hi, Math.max(lo, v));
  }
  return Object.values(out).some((v) => Math.abs(v) > 1e-9) ? out : null;
}

/**
 * Düzeltmeli kesit: fiş gövdesi dikdörtgeni (verildiyse; boyutu verilmeyen eksende konnektör kesiti) konnektör
 * kesitiyle birleştirilir, sonra her yanda pad kadar büyütülür. Açıklık konnektör kesitini her durumda içerir.
 */
function adjustedSection(pt, adj) {
  let { a0, a1, z0, z1 } = pt;
  let plug = null;
  if (adj.plugW > 0 || adj.plugH > 0 || Math.abs(adj.plugDu) > 1e-9 || Math.abs(adj.plugDz) > 1e-9) {
    const ca = (pt.a0 + pt.a1) / 2 + adj.plugDu;
    const cz = (pt.z0 + pt.z1) / 2 + adj.plugDz;
    const hw = (adj.plugW > 0 ? adj.plugW : pt.a1 - pt.a0) / 2;
    const hh = (adj.plugH > 0 ? adj.plugH : pt.z1 - pt.z0) / 2;
    plug = { a0: ca - hw, a1: ca + hw, z0: cz - hh, z1: cz + hh };
    a0 = Math.min(a0, plug.a0); a1 = Math.max(a1, plug.a1);
    z0 = Math.min(z0, plug.z0); z1 = Math.max(z1, plug.z1);
  }
  return { a0: a0 - adj.pad, a1: a1 + adj.pad, z0: z0 - adj.pad, z1: z1 + adj.pad, plug };
}

function distToBoxXY(box, x, y) {
  const nx = Math.max(box.min[0], Math.min(x, box.max[0]));
  const ny = Math.max(box.min[1], Math.min(y, box.max[1]));
  return Math.hypot(nx - x, ny - y);
}

/** Yuvarlatılmış dikdörtgene (merkez cx,cy; L × W; köşe r) işaretli uzaklık: içeride eksi */
function sdfRoundRect(x, y, cx, cy, L, W, r) {
  const qx = Math.abs(x - cx) - (L / 2 - r);
  const qy = Math.abs(y - cy) - (W / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function overlaps2D(box, rect, gap) {
  return box.max[0] > rect.min[0] - gap && box.min[0] < rect.max[0] + gap &&
    box.max[1] > rect.min[1] - gap && box.min[1] < rect.max[1] + gap;
}

/** Yuvarlatılmış dikdörtgen yol (conta orta çizgisi) üzerinde noktanın yol parametresi ve uzaklığı */
function roundedRectPath(cx, cy, L, W, r) {
  const pts = [];
  const hx = L / 2 - r;
  const hy = W / 2 - r;
  const corners = [[hx, -hy, -Math.PI / 2], [hx, hy, 0], [-hx, hy, Math.PI / 2], [-hx, -hy, Math.PI]];
  for (const [ox, oy, a0] of corners) {
    for (let k = 0; k <= 8; k++) {
      const a = a0 + (k / 8) * (Math.PI / 2);
      pts.push([cx + ox + r * Math.cos(a), cy + oy + r * Math.sin(a)]);
    }
  }
  const segs = [];
  let s0 = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    segs.push({ p, q, s0, len });
    s0 += len;
  }
  return {
    length: s0,
    project(x, y) {
      let best = null;
      for (const g of segs) {
        const dx = g.q[0] - g.p[0];
        const dy = g.q[1] - g.p[1];
        const t = g.len > 1e-9 ? Math.max(0, Math.min(1, ((x - g.p[0]) * dx + (y - g.p[1]) * dy) / (g.len * g.len))) : 0;
        const px = g.p[0] + t * dx;
        const py = g.p[1] + t * dy;
        const dist = Math.hypot(x - px, y - py);
        // Eşit uzaklıkta (köşe vidası iki düz kenara aynı uzaklıkta) ilk parça kalır: sonuç kayan nokta gürültüsüne bağlı olmasın
        if (!best || dist < best.dist - 1e-9) best = { s: g.s0 + t * g.len, dist };
      }
      return best;
    },
  };
}

/**
 * Bir duvar boyunca conta yolu (V2.11 kenar boss'ları): köşe vidalarının (kavite köşelerinden Rb içeride) yoldaki
 * izdüşümleri arasındaki yol boyu duvar koordinatına çevrilir. Dönüş { k, al, dir, inner, u0, u1, a0, a1 }: k normal eksen,
 * al duvar boyu ekseni, inner iç duvar düzlemi, u0/u1 köşe vidalarının duvar koordinatı, a0/a1 sanal uçlar: yolun düz
 * kısmındaki a noktasının köşe vidalarına yol boyunca uzaklığı a − a0 ve a1 − a (IP-CLAMP-PITCH ölçümüyle aynı izdüşüm).
 * Düz kısmı 1 mm'den kısa duvarda null.
 */
function wallSpan(path, cav, side, Rb, wall, rIn) {
  const k = side[1] === 'X' ? 0 : 1;
  const al = 1 - k;
  const dir = side[0] === '+' ? 1 : -1;
  const inner = dir > 0 ? cav.max[k] : cav.min[k];
  const lo = cav.min[al] + rIn;
  const hi = cav.max[al] - rIn;
  if (!(hi - lo >= 1)) return null;
  const at = (a, n) => (k === 0 ? path.project(n, a) : path.project(a, n)).s;
  const L = path.length;
  const fwd = (s1, s2) => (((s2 - s1) % L) + L) % L;
  const nSeal = inner + (dir * wall) / 2;
  const nScrew = inner - dir * Rb;
  const aRef = (lo + hi) / 2;
  const sRef = at(aRef, nSeal);
  const inc = fwd(sRef, at(aRef + 0.25, nSeal)) < L / 2; // yol parametresi duvar koordinatıyla artıyor mu
  const u0 = cav.min[al] + Rb;
  const u1 = cav.max[al] - Rb;
  const s0 = at(u0, nScrew);
  const s1 = at(u1, nScrew);
  const g0 = inc ? fwd(s0, sRef) : fwd(sRef, s0);
  const g1 = inc ? fwd(sRef, s1) : fwd(s1, sRef);
  return { k, al, dir, inner, u0, u1, a0: aRef - g0, a1: aRef + g1, lo, hi };
}

/** Düşey parça (x, y, z0..z1) ile kutu arasındaki 3B en kısa uzaklık */
function distSegBox(box, x, y, z0, z1) {
  const dxy = distToBoxXY(box, x, y);
  const lo = Math.min(z0, z1);
  const hi = Math.max(z0, z1);
  const dz = hi < box.min[2] ? box.min[2] - hi : lo > box.max[2] ? lo - box.max[2] : 0;
  return Math.hypot(dxy, dz);
}

/** İki kutu arası 3B en kısa uzaklık */
function distBoxBox(a, b) {
  let s = 0;
  for (let k = 0; k < 3; k++) {
    const d = Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k]);
    s += d * d;
  }
  return Math.sqrt(s);
}

const ceil01 = (v) => Math.ceil(v * 10 - 1e-6) / 10;
const ceil005 = (v) => Math.round(Math.ceil(v / 0.05 - 1e-6) * 0.05 * 100) / 100;

export function computeDesign(analysis, rules, params, options = {}) {
  const checks = [];
  // Kontrol (bulgu) kaydı: { level, text, fix, cat, focus, rule, measured, limit, op, unit, part }
  // fix: { key, value, label, auto? } — arayüzde tek tıkla uygulanabilecek öneri; auto: false ise döngü uygulamaz (yalnızca öneri)
  // fixes: [fix, ...seçenekler] — birden çok düzeltme yolu varsa (ör. Helicoil ya da daha küçük freze); fixes[0] === fix
  // cat: genel | surec | port | kapak | baglanti | montaj | panel | ip | rf; focus: { partId } — 3B'de vurgulanacak bileşen
  // rule: dfm/catalog.js kural kimliği; measured/limit/op/unit: sayısal karşılaştırma (ör. 1,0 >= 1,2 mm)
  let cat = 'genel';
  const add = (level, text, fix = null, focus = null, rule = null, meta = null) => {
    const c = { level, text, fix, cat, focus, rule };
    if (meta) {
      for (const k of ['measured', 'limit', 'op', 'unit', 'part']) if (meta[k] !== undefined && meta[k] !== null) c[k] = meta[k];
      if (meta.cat) c.cat = meta.cat;
      // Yüzey başına sınırlar (ör. kapak INJ-DRAFT: plaka/dil/boru); katı model sonrası inceleme kullanır
      if (meta.limits && typeof meta.limits === 'object') c.limits = { ...meta.limits };
      // Seçenekli düzeltmeler: birincisi fix ile aynıdır
      if (Array.isArray(meta.fixes) && meta.fixes.length) c.fixes = meta.fixes.filter(Boolean).map((x) => ({ ...x }));
    }
    checks.push(c);
  };
  // Alt planlayıcıların (panel, montaj, kenar tutucu) nesne biçimli kontrolleri
  const addC = (c) => add(c.level, c.text, c.fix ?? null, c.focus ?? null, c.rule ?? null, c);
  const num = (v) => Math.round(v * 100) / 100;
  const partIdByName = (name) => {
    const pt = analysis.parts.find((x) => x.name === name);
    return pt ? { partId: pt.id } : null;
  };
  const b = analysis.board;
  if (!b) return { ok: false, error: 'PCB tespit edilemediği için muhafaza oluşturulamıyor.' };
  if (b.axes.n !== 'Z') {
    return { ok: false, error: `Kart ${b.axes.n} eksenine dik duruyor. M1 şimdilik yalnızca Z eksenine dik (yatay) kartları destekliyor.` };
  }

  const p = {};
  for (const fld of PARAM_FIELDS) {
    const v = Number(params[fld.key]);
    if (!Number.isFinite(v) || v < 0) return { ok: false, error: `"${fld.label}" için geçerli bir sayı girilmeli.` };
    p[fld.key] = v;
  }
  if (p.wall <= 0) return { ok: false, error: 'Et kalınlığı sıfırdan büyük olmalı.' };

  const above = analysis.maxAbove ? analysis.maxAbove.value : 0;
  const below = analysis.maxBelow ? analysis.maxBelow.value : 0;
  const wall = p.wall;
  const floor = wall * (rules.floor_ratio ?? 1);
  // Kapak ayrı süreç/malzemeden olabilir (ör. CNC alüminyum gövde + akrilik kapak): kapak kuralları lr
  const lr = options.lidRules || rules;
  const mixedLid = lr !== rules && lr.id !== rules.id;
  const lidT = mixedLid ? Math.max(wall, lr.min_wall) : wall;
  // CNC parmak freze çapı: kullanıcı seçimi (options.toolDiameter, mm) ya da kural dosyası (process_params.tool_diameter).
  // Gövde ve CNC kapak aynı frezeyle işlenir; değer geometriye de yazılır (treat.js / cad-worker aynı çapı kullanır).
  const toolD = cncToolDiameter(rules, options.toolDiameter);
  const toolL = cncToolDiameter(lr, options.toolDiameter);
  // Tolerans ve geçme (malzeme + süreç + kullanıcı düzeltmesi); kapak dili boşluğu kart boyuna göre
  const tol = toleranceOf(rules, options.tolerance);
  const lidTol = mixedLid ? toleranceOf(lr, options.lidTolerance) : tol;
  const fitSel = { lid: 'normal', screw: 'normal', ...(options.fits || {}) };
  const fitL = Math.max(b.box.max[0] - b.box.min[0], b.box.max[1] - b.box.min[1]) + 2 * p.pcbClearance;
  // Farklı malzemede: iki malzemenin kapak boşluğu ortalaması + ısıl genleşme farkı payı (her yan yarısı). V2.20: ağız ile dilin
  // çap farkı T sıcaklığında (αgövde − αkapak)·L·(T − 20) kadar değişir; çalışma aralığının iki ucundan boşluğu kapatanı alınır
  // (aralık girilmezse −20…60 °C: eski ΔT = 40 K ile birebir)
  const tempRange = tempRangeOf(options);
  const dCte = mixedLid && rules.cte_um_mk && lr.cte_um_mk ? rules.cte_um_mk - lr.cte_um_mk : 0;
  const cteMismatch = dCte ? Math.max(0, ...[tempRange.lo, tempRange.hi].map((T) => -dCte * 1e-6 * fitL * (T - T_REF))) / 2 : 0;
  const fit = mixedLid
    ? Math.round(((lidGap(tol, fitSel.lid, fitL) + lidGap(lidTol, fitSel.lid, fitL)) / 2 + cteMismatch) * 100) / 100
    : lidGap(tol, fitSel.lid, fitL);
  const lipT = lr.lid_lip_thickness;
  const rIn = Math.max(p.cornerRadius, 0.05);
  const rOut = rIn + wall;

  // --- IP sızdırmazlık (M4): duvar üstünde kordon conta kanalı ---
  const seal = options.sealing && options.sealing.id !== 'none' ? options.sealing : null;
  let groove = null;
  if (seal) {
    const depth = Math.round(seal.cord_d * (1 - seal.squeeze) * 100) / 100;
    const area = (Math.PI * seal.cord_d * seal.cord_d) / 4;
    const width = Math.ceil(Math.max(area / (seal.fill_max * depth), seal.cord_d * 1.1) * 20) / 20;
    let rimNeed = Math.ceil((width + 2 * seal.land) * 10) / 10;
    if (rules.process === 'fdm') {
      // FDM'de et kalınlığı nozul çapının katı olmalı: bir üst kata yuvarla
      const nz = rules.process_params.nozzle_diameter;
      rimNeed = Math.round(Math.ceil(rimNeed / nz - 1e-9) * nz * 100) / 100;
    }
    groove = { width, depth, fill: area / (width * depth), rimNeed };
  }
  // Kapak sıkıştırması (V2.11, spec §4.6; ipcalc.js): iki sıkıştırma noktası (vida) arası en büyük aralık p_max kapak
  // malzemesinin modülünden (yoksa 1500 MPa varsayımı), kenar şeridinden (b = et, t = kapak kalınlığı), contanın kesitinden,
  // anma ve en az sıkışmasından ve O-ring sertliğinden (seçilecek malzemenin Shore A'sı, yoksa 70) hesaplanır
  const lidE = lidModulus(lr);
  const sealShore = seal
    ? selectOringMaterial({ outdoor: true, tempMax: options.tempMax ?? null, tempMin: options.tempMin ?? null, materials: options.orings?.materials })?.shore ?? 70 : 70;
  const sealEpsMin = seal ? seal.squeeze_min ?? 0.1 : 0.1;
  const lidTOf = (wl) => (mixedLid ? Math.max(wl, lr.min_wall) : wl);
  const pitchMaxOf = (b0, t0, E = lidE.E) => (seal
    ? clampPitchMax({ E, b: b0, t: t0, d: seal.cord_d, eps: seal.squeeze, epsMin: sealEpsMin, shore: sealShore }) : 0);
  const pMax = seal ? pitchMaxOf(wall, lidT) : 0;
  const ipPortIssues = [];

  // --- Yatay ölçüler: PCB sınır kutusu + boşluk ---
  let clr = p.pcbClearance;
  if (rIn > CORNER_MIN_GAP) {
    const need = rIn - (rIn - CORNER_MIN_GAP) / Math.SQRT2;
    if (clr < need - 1e-6) {
      add('info', `PCB–duvar boşluğu ${f(clr)} mm'den ${f(need)} mm'ye çıkarıldı: ${f(rIn)} mm iç köşe radyüsü PCB köşelerine değmesin.`,
        null, null, 'GEN-CORNER-CLEARANCE', { measured: num(clr), limit: num(need), op: '>=', unit: 'mm' });
      clr = need;
    }
  }
  const cav = {
    min: [b.box.min[0] - clr, b.box.min[1] - clr],
    max: [b.box.max[0] + clr, b.box.max[1] + clr],
  };
  // Dış ölçü katkıları (V2.20, REQ-ENVELOPE): kaviteyi büyüten her adım eksen başına kaydedilir (eksen → [{ what, mm }]);
  // et ve kulaklar sonda eklenir, toplam dış ölçüye eşittir
  const envParts = { 0: [], 1: [] };
  const envAdd = (k, what, mm) => { if (mm > 1e-6) envParts[k].push({ what, mm }); };
  const envGrow = (what, before) => {
    for (const k of [0, 1]) envAdd(k, what, before.min[k] - cav.min[k] + cav.max[k] - before.max[k]);
  };
  const cavCopy = () => ({ min: [...cav.min], max: [...cav.max] });
  for (const k of [0, 1]) {
    envAdd(k, 'Kart', b.box.max[k] - b.box.min[k]);
    envAdd(k, 'PCB–duvar boşluğu (2 ×)', 2 * clr);
  }
  // Port ayarları ("partId|kenar" → { enabled, style, add, pad, plug…, usage, panelU, panelV, glandSize, panelHole }). IP'de
  // her portun kullanımı (V2.11, ipport.js usageOf: kullanıcının seçimi, eski seal/enabled alanı, senaryo ya da varsayılan)
  // ve ondan sızdırmazlık yolu: none → yok (duvar tam), service → lid, cable → gland, field → panel, access → cover,
  // open → open. IP yoksa kullanım ve yol yok (null). Kullanım parça adından ve kenar anahtarından bilindiği için kavite
  // büyümeden önce kullanılabilir. Senaryo (options.usageAll) yalnız port adlı (ports.js isPortName: arayüz türü adı, iç ara
  // bağlantı değil) ya da aileli portlara uygulanır.
  const portOverrides = options.portOverrides || new Map();
  // --- Takma yönü (V2.18, mating.js; spec §8.1–8.4): fişin, kartın ya da parmağın geldiği yön. options.mating (rules/
  // mating.json) yoksa yön sistemi kapalıdır: mates boş, portlar bugünkü gibi (testlerde karşılaştırma tabanı, tablo
  // yüklenemezse güvenli yedek). Yön analiz başına önbellekten okunur; kullanıcının seçtiği yön (options.mateOverrides:
  // Map(partId → yön)) her hesapta eklenir. Duvar portu yalnız takma yönündeki duvarda kalır (aşağıda, portlar) ---
  const mateFams = options.mating && typeof options.mating === 'object' ? compileFamilies(options.mating) : null;
  const mateOv = options.mateOverrides instanceof Map ? options.mateOverrides : new Map();
  const partById = new Map((analysis.parts || []).map((q) => [String(q.id), q]));
  const userMateDir = (pid) => (mateOv.has(pid) ? mateOv.get(pid) : mateOv.get(String(pid)) ?? mateOv.get(Number(pid)));
  const mateMemo = new Map();
  const mateOfPart = (pt) => {
    if (!mateFams || !pt || pt.isBoard) return null;
    const k = String(pt.id);
    if (!mateMemo.has(k)) {
      const m = mateFor(analysis, pt, { families: mateFams });
      const u = userMateDir(pt.id);
      mateMemo.set(k, u ? applyUserMate(m, u, pt, b) : m);
    }
    return mateMemo.get(k);
  };
  const mateOfId = (pid) => mateOfPart(partById.get(String(pid)));
  // Çıktı satırı: mates öğesi, ports[i].mate ve portCandidates[i].mate aynı biçimde
  const mateRows = new Map();
  const mateRowOf = (pid) => {
    const k = String(pid);
    const m = mateOfId(pid);
    if (!m) return null;
    if (!mateRows.has(k)) {
      const pt = partById.get(k);
      mateRows.set(k, { partId: pt.id, name: pt.name, dir: m.dir, role: m.role, family: m.family, source: m.source, conf: m.conf, why: m.why,
        alt: m.alt, conflict: !!m.conflict });
    }
    return mateRows.get(k);
  };
  // Yönü aranan parçalar (mates): adı rol, gösterge ya da aile veren, kart kenarına taşan, kullanıcının eklediği ya da
  // yönünü seçtiği parçalar. Duvar portu olarak bulunanlar portlardan sonra eklenir (aşağıda, mates)
  const mateWant = new Set();
  if (mateFams) {
    for (const q of analysis.parts) if (!q.isBoard && needsMate(q, mateFams)) mateWant.add(String(q.id));
    for (const [k, ov] of portOverrides) if (ov?.add) mateWant.add(String(k).split('|')[0]);
    for (const k of mateOv.keys()) mateWant.add(String(k));
  }
  // Kapak/taban listesindeki yüz (spec §8.4): takma yönü ±Z ise o, değilse kullanıcının eklediği yüz ('pid|±Z' add).
  // Rolsüz, yalnız biçimden "dik" çıkan parça listelenmez; kullanıcı ekleyebilir
  const FACE_DIRS = ['+Z', '-Z'];
  const faceOfPart = (q, m) => {
    const userFace = FACE_DIRS.find((fc) => portOverrides.get(`${q.id}|${fc}`)?.add) || null;
    const face = FACE_DIRS.includes(m?.dir) ? m.dir : userFace;
    if (!face || !(userFace === face || m?.source === 'user' || m?.role || m?.source === 'geom')) return null;
    return face;
  };
  // Kapak zarfı (faceEnvelope) yalnız konnektörde: aile önce connectorFamily, yoksa mating.json plug alanı
  const faceEnvOf = (q, m, ov) => {
    const dx = q.box.max[0] - q.box.min[0];
    const dy = q.box.max[1] - q.box.min[1];
    const famId = connectorFamily(q.name) || mateFams?.find((fm) => fm.id === m?.family)?.plug || null;
    return faceEnvelope(m?.role === 'connector' ? famId : null, Math.max(dx, dy), Math.min(dx, dy), options.plugs, ov);
  };
  // Kullanıcının bu duvar anahtarındaki seçimi (kullanım, açma/kapama, eski sızdırmazlık alanı, ekleme): takma yönü dışındaki
  // kenarda da geçerlidir (eski projeler, "Açıklık ekle")
  const userWallUse = (key) => {
    const ov = portOverrides.get(key);
    return !!ov && (!!ov.add || ov.enabled !== undefined || ov.usage !== undefined || ov.seal !== undefined);
  };
  const usageCtx = { powerId: seal ? powerPartId(analysis.parts) : null, usageAll: options.usageAll ?? null };
  const portish = (name) => !!connectorFamily(name) || isPortName(name);
  // Fiş zarfının genel yedeği için konnektör sınıfı yeter (V2.11): senaryo kapsamı (portish) iç ara bağlantıyı ve türsüz
  // konnektörü ("Conn_…") dışarıda bırakır, ama kullanıcının açtığı böyle bir portun da fişi vardır
  const plugged = (name) => !!connectorFamily(name) || isConnectorName(name);
  // Kartta en çok bir güç portu (spec §4.2): güç parçası birden çok kenara uzanıyorsa kablo tek kenardan çıkar: en çok taşan
  // kenar, taşan yoksa duvara en yakın kenar, eşitlikte parçanın kenar sırası. Diğer kenarlarının varsayılanı none
  const powerSide = (() => {
    const pp = usageCtx.powerId == null ? null : analysis.parts.find((q) => String(q.id) === String(usageCtx.powerId));
    const es = (pp?.edges || []).filter((e) => e?.side);
    if (!es.length) return null;
    const rank = (e) => (e.kind === 'overhang' ? -1e6 - (Number(e.value) || 0) : Number(e.value) || 0);
    return es.reduce((a, e) => (rank(e) < rank(a) ? e : a)).side;
  })();
  const ctxFor = (key, name, partId) => {
    const c = portish(name) ? usageCtx : { ...usageCtx, usageAll: null };
    const otherSide = powerSide && String(partId) === String(usageCtx.powerId) && String(key).split('|')[1] !== powerSide;
    return otherSide ? { ...c, powerId: null } : c;
  };
  const rawUsage = (key, name, partId) => usageOf({ key, name, partId }, portOverrides, ctxFor(key, name, partId));
  // Takma yönü (V2.18): takma yönü başka yüzde olan kenarın kullanımı none'dır, senaryo (usageAll) bu kenara uygulanmaz;
  // kullanıcının bu anahtardaki seçimi geçerlidir. Böylece içeri alma, fiş bölgesi ve köşe payı doluluğu da yönü izler
  const portUsage = (key, name, partId) => {
    if (!seal) return null;
    const m = mateOfId(partId);
    if (m?.dir && m.dir !== String(key).split('|')[1] && !userWallUse(key)) return { usage: 'none', auto: true, mate: true };
    return rawUsage(key, name, partId);
  };
  const portPath = (key, name, partId) => { const u = portUsage(key, name, partId); return u ? USAGE_PATH[u.usage] : null; };
  // Duvara açıklık açan yollar: kapaklı ve açık (none, lid, panel ve rakorda duvar tam)
  const cutPath = (path) => path === 'cover' || path === 'open';
  // Kartın dışına taşan ama dışarıdan erişim gerektirmeyen parçalar (ör. modülün PCB anteni) kutunun içine alınır:
  // adı anten olanlar kendiliğinden, diğerleri port listesinde "İçeri al" ile. encloseOverrides: Map(partId → true/false)
  // IP'de taşan kenarlarının hiçbiri duvara açıklık açmayan parça (kullanım none, service, cable ya da field) kullanım
  // gereği içeri alınır (auto: 'usage', usage: kenarların ilk none dışı kullanımı): kullanıcının "Duvardan çıkar" seçimi
  // bu parçada yok sayılır; duvardan çıkması için portun kullanımı dışarıdan servis ya da açık olmalı
  const encOv = options.encloseOverrides || new Map();
  const enclosed = [];
  // İçeri alınan parça ve taşan kenarları (IP'de konnektörün portu korunur, port döngüsünden önce)
  const enclosedSides = [];
  for (const pt of analysis.parts) {
    if (pt.isBoard || !pt.box || !(pt.edges || []).some((e) => e.kind === 'overhang')) continue;
    const sides = [...new Set((pt.edges || []).filter((e) => e.kind === 'overhang').map((e) => e.side))];
    const usages = seal ? sides.map((s) => portUsage(`${pt.id}|${s}`, pt.name, pt.id).usage) : null;
    const byUsage = !!usages && !usages.some((u) => cutPath(USAGE_PATH[u]));
    const auto = byUsage ? 'usage' : isAntennaName(pt.name) && !isConnectorName(pt.name);
    const want = byUsage ? true : encOv.has(pt.id) ? encOv.get(pt.id) : auto;
    if (!want) continue;
    const encBefore = cavCopy();
    for (const k of [0, 1]) {
      cav.min[k] = Math.min(cav.min[k], pt.box.min[k] - clr);
      cav.max[k] = Math.max(cav.max[k], pt.box.max[k] + clr);
    }
    envGrow(`İçeri alınan parça (${pt.name})`, encBefore);
    enclosed.push({ partId: pt.id, name: pt.name, auto, ...(byUsage ? { usage: usages.find((u) => u !== 'none') || 'none' } : {}) });
    enclosedSides.push({ part: pt, sides });
  }
  // --- Fiş bölgesi (V2.11, spec §4.3–4.4): IP'de servis, kalıcı kablo ve RF olmayan sahada tak-çıkar portunun önünde fişin
  // kutunun içinde kalacağı hacim: fiş boyu (len) + kalıcı kabloda rakorun iç boyu + sahada panel parçasının iç boyu +
  // kalabalık kenarda bükme payı. Ön yüz parça kutusunun o kenardaki ucudur; kavite o kenarda en derin bölgeyi kapsayacak
  // kadar uzar (kaydırma payıyla aynı mekanizma). RF'nin panel davranışı değişmez. Kalabalık kenar: kalıcı kablo portlarının
  // orta noktaları arasında rakor köşe ölçüsü + 3 mm'den (V) yakın bir çift. zoneInfo: rakor ölçüsü ve fişin rakordan geçişi ---
  const glandType = (options.toolbox?.panel || []).find((t) => t.id === 'gland') || null;
  const glandOf = (ov, name, cableD) => {
    const sizes = glandSizes(glandType);
    const size = ov?.glandSize && sizes.some(([s]) => s === ov.glandSize) ? ov.glandSize : panelTypeFor(name, 'gland', cableD, glandType)?.size;
    const z = sizes.find(([s]) => s === size)?.[1];
    return z ? { size, ...z } : null;
  };
  const SIDE_GEO = { '-X': [0, 1, -1], '+X': [0, 1, 1], '-Y': [1, 0, -1], '+Y': [1, 0, 1] }; // [eksen, duvar boyu, yön]
  const plugZones = [];
  const plugZone = {};
  const zoneInfo = new Map();
  const crowdedSide = {};
  if (seal) {
    const zc = [];
    const seenZ = new Set();
    const consider = (pt, side) => {
      const key = `${pt.id}|${side}`;
      if (seenZ.has(key) || pt.isBoard || !pt.box || !(side in SIDE_GEO)) return;
      seenZ.add(key);
      const u = portUsage(key, pt.name, pt.id).usage;
      if (!(u === 'service' || u === 'cable' || (u === 'field' && connectorFamily(pt.name) !== 'rf'))) return;
      const [axis, along, dir] = SIDE_GEO[side];
      const ov = portOverrides.get(key) || {};
      const secW = pt.box.max[along] - pt.box.min[along];
      const secH = pt.box.max[2] - pt.box.min[2];
      const env = plugEnvelope(pt.name, ov, options.plugs, ...(plugged(pt.name) ? [secW, secH] : []));
      if (!env) return;
      const cableD = Number(ov.cableD) > 0 ? Number(ov.cableD) : env.cable_d;
      zc.push({ key, pt, side, axis, along, dir, usage: u, ov, env, cableD, secW, secH, mid: (pt.box.min[along] + pt.box.max[along]) / 2,
        front: dir > 0 ? pt.box.max[axis] : pt.box.min[axis], gland: u === 'cable' ? glandOf(ov, pt.name, cableD) : null });
    };
    for (const pt of analysis.parts) for (const e of pt.edges || []) if (e?.side) consider(pt, e.side);
    for (const [k, ov] of portOverrides) {
      if (!ov?.add) continue;
      const [pid, side] = String(k).split('|');
      const pt = analysis.parts.find((q) => String(q.id) === pid);
      if (pt) consider(pt, side);
    }
    for (const side of Object.keys(SIDE_GEO)) {
      const cs = zc.filter((c) => c.side === side && c.usage === 'cable' && c.gland).sort((a, b) => a.mid - b.mid);
      if (cs.length < 2) continue;
      const eMax = Math.max(...cs.map((c) => c.gland.e));
      if (cs.some((c, i) => i > 0 && c.mid - cs[i - 1].mid < eMax + GLAND_GAP)) crowdedSide[side] = { eMax, keys: cs.map((c) => c.key), mids: cs.map((c) => c.mid) };
    }
    const needZ = {};
    for (const c of zc) {
      const panelInner = c.usage === 'field' ? Number(c.ov.panelHole?.inner) || 0 : 0;
      const depth = Math.round(plugZoneDepth({ len: c.env.len, usage: c.usage, glandInner: c.gland?.inner || 0, panelInner, crowded: !!crowdedSide[c.side] }) * 100) / 100;
      const innerPlane = c.dir > 0 ? cav.max[c.axis] : cav.min[c.axis];
      const grow = ceil01(Math.max(0, depth + c.dir * (c.front - innerPlane)));
      const w = plugAdjust(c.secW, c.secH, c.env).plugW;
      plugZones.push({ key: c.key, partId: c.pt.id, name: c.pt.name, side: c.side, usage: c.usage, depth, grow, a0: c.mid - w / 2, a1: c.mid + w / 2,
        len: c.env.len, glandSize: c.gland?.size ?? null, glandInner: c.gland?.inner || 0, panelInner, crowded: !!crowdedSide[c.side] });
      // glandMin: kablo çapına uyan en küçük rakor (kullanıcının glandSize seçimi yok sayılarak; PNL-AUTO-FAIL "M12 rakor" önerisi)
      zoneInfo.set(c.key, { env: c.env, gland: c.gland, glandMin: c.gland ? panelTypeFor(c.pt.name, 'gland', c.cableD, glandType)?.size ?? null : null });
      if (grow > (needZ[c.side] || 0)) needZ[c.side] = grow;
    }
    for (const [side, mm] of Object.entries(needZ)) {
      if (!(mm > 0)) continue;
      plugZone[side] = mm;
      const k = SIDE_GEO[side][0];
      if (side[0] === '-') cav.min[k] -= mm;
      else cav.max[k] += mm;
      const who = [...new Set(plugZones.filter((z) => z.side === side && z.grow >= mm - 1e-6).map((z) => z.name))];
      envAdd(k, `Fiş bölgesi ${side}${who.length ? ` (${who.join(', ')})` : ''}`, mm);
    }
  }
  // --- Köşe kapak vidaları (Paket C): boss'lar PCB köşesine çarpmasın diye kavite bir eksende uzatılır ---
  const cornerMode = (options.lidMode || 'screw') === 'corner';
  const cplan = cornerMode ? planCorner(options, rules) : null;
  let cornerPad = null;
  if (cplan) {
    const need = 2 * cplan.Rb + 0.5; // duvardan PCB kenarına gereken boşluk
    const extra = Math.max(0, need - clr);
    // Konnektör/taşan bileşen olan kenarları uzatmamaya çalış. IP'de yalnızca duvarda açıklık isteyen kenarlar sayılır:
    // kullanımı dışarıdan servis ya da açık olan port (diğer kullanımlarda duvar tam; Plan kararı 6)
    const occ = { '-X': 0, '+X': 0, '-Y': 0, '+Y': 0 };
    for (const pt of analysis.parts) {
      for (const e of pt.edges || []) {
        if (!(e.side in occ)) continue;
        if (seal && !cutPath(portPath(`${pt.id}|${e.side}`, pt.name, pt.id))) continue;
        occ[e.side] += e.kind === 'overhang' ? 2 : 1;
      }
    }
    const cost = { X: occ['-X'] + occ['+X'], Y: occ['-Y'] + occ['+Y'] };
    let axis = options.cornerAxis === 'x' ? 0 : options.cornerAxis === 'y' ? 1 : null;
    if (axis === null) axis = cost.X < cost.Y ? 0 : cost.Y < cost.X ? 1 : (cav.max[0] - cav.min[0] >= cav.max[1] - cav.min[1] ? 0 : 1);
    if (extra > 0) {
      cav.min[axis] -= extra;
      cav.max[axis] += extra;
      envAdd(axis, 'Köşe vidası payı (2 ×)', 2 * extra);
    }
    cornerPad = { axis, extra, need, occupied: axis === 0 ? cost.X : cost.Y };
  }
  // --- Kaydırma payı (V2.10): duvarı geçen konnektörlü kart karşı duvara kaydırılmış olarak indirilir; yol kapalıysa
  // "Kaydırma payı aç" o kenarın duvarını uzatır. options.insertRoom: { kenar: mm }, değer 0,1 mm'ye yuvarlanır ---
  const insertRoom = {};
  for (const [side, v] of Object.entries(options.insertRoom || {})) {
    const mm = Math.round(Number(v) * 10) / 10;
    if (!(side in OPPOSITE_SIDE) || !(mm > 0)) continue;
    insertRoom[side] = mm;
    const k = side[1] === 'X' ? 0 : 1;
    if (side[0] === '-') cav.min[k] -= mm;
    else cav.max[k] += mm;
    envAdd(k, `Kaydırma payı ${side}`, mm);
  }
  // --- Kenar payı (V2.11, spec §4.5): port kapağı ya da porttan eklenen rakor duvarın dikey kenarına sığmayınca o kenar
  // uzatılır (IP-COVER-FIT, PNL-AUTO-FAIL düzeltmesi "Kenar payı aç"). options.sideRoom: { kenar: mm } (toplam uzama),
  // değer 0,1 mm'ye yuvarlanır ---
  const sideRoom = {};
  for (const [side, v] of Object.entries(options.sideRoom || {})) {
    const mm = Math.round(Number(v) * 10) / 10;
    if (!(side in OPPOSITE_SIDE) || !(mm > 0)) continue;
    sideRoom[side] = mm;
    const k = side[1] === 'X' ? 0 : 1;
    if (side[0] === '-') cav.min[k] -= mm;
    else cav.max[k] += mm;
    envAdd(k, `Kenar payı ${side}`, mm);
  }
  // --- Kenar boss'u payı (V2.11, spec §4.6): IP köşe kapağında köşe payı eksenine paralel bir duvarda iki köşe vidası
  // arasındaki conta yolu p_max'ı aşarsa o duvara kenar boss'u gelir; boss karta çarpmasın diye o kenar köşe payı kadar
  // uzar (köşe payı gibi toplamalı). Köşe payı eksenindeki iki duvar köşe payıyla zaten karttan uzaktır ---
  const edgeRoom = {};
  if (seal && cplan && cornerPad && cornerPad.extra > 0 && pMax > 0) {
    const pathPre = roundedRectPath((cav.min[0] + cav.max[0]) / 2, (cav.min[1] + cav.max[1]) / 2,
      cav.max[0] - cav.min[0] + wall, cav.max[1] - cav.min[1] + wall, rIn + wall / 2);
    for (const side of cornerPad.axis === 0 ? ['-Y', '+Y'] : ['-X', '+X']) {
      const ws = wallSpan(pathPre, cav, side, cplan.Rb, wall, rIn);
      if (!ws || !(ws.a1 - ws.a0 > pMax + 1e-9)) continue;
      edgeRoom[side] = cornerPad.extra;
      if (side[0] === '-') cav.min[ws.k] -= cornerPad.extra;
      else cav.max[ws.k] += cornerPad.extra;
      envAdd(ws.k, `Kenar boss'u payı ${side}`, cornerPad.extra);
    }
  }
  const cavL = cav.max[0] - cav.min[0];
  const cavW = cav.max[1] - cav.min[1];
  const center = [(cav.min[0] + cav.max[0]) / 2, (cav.min[1] + cav.max[1]) / 2];

  // --- Düşey ölçüler ---
  if (p.standoffHeight < below + 0.2) {
    const needSo = ceil01(below + (rules.under_board_clearance ?? 1));
    add('error', `PCB altı yükseklik ${f(p.standoffHeight)} mm, kartın altından taşan ${f(below)} mm pin/bileşen için yetersiz: tabana çarpar.`,
      { key: 'standoffHeight', value: needSo, label: `${f(needSo)} mm uygula` }, analysis.maxBelow?.partId != null ? { partId: analysis.maxBelow.partId } : null,
      'GEN-STANDOFF-BELOW', { measured: num(p.standoffHeight), limit: num(below + 0.2), op: '>=', unit: 'mm' });
  } else if (below > 0 && p.standoffHeight < below + (rules.under_board_clearance ?? 1) - 0.01) {
    // Çakışma yok ama kart eğilmesine karşı önerilen hava boşluğu (düşük güvenli öneri) kalmıyor
    const needGap = ceil01(below + (rules.under_board_clearance ?? 1));
    add('info', `Kartın altından taşan ${f(below)} mm parça ile taban arasında ${f(p.standoffHeight - below)} mm kalıyor; kart eğilmesine karşı ~${f(rules.under_board_clearance ?? 1)} mm hava boşluğu önerilir.`,
      { key: 'standoffHeight', value: needGap, label: `${f(needGap)} mm uygula` }, analysis.maxBelow?.partId != null ? { partId: analysis.maxBelow.partId } : null,
      'GEN-STANDOFF-GAP', { measured: num(p.standoffHeight - below), limit: num(rules.under_board_clearance ?? 1), op: '>=', unit: 'mm' });
  }
  const floorTop = b.bottom - p.standoffHeight;
  const z0 = floorTop - floor;
  // --- Üst fiş bölgesi (V2.18, spec §8.7): "İçeride fişli" (IP'de "Servis (kapak açılarak)") seçilen, kapağa takılan
  // konnektörün fişi ve kablo payı kapağın altına sığar: kavite üstü max(bugünkü, parça üstü + fiş boyu + kablo payı).
  // Fiş boyu ve payı kapak zarfından (faceZoneDepth: tel 5 mm, şerit 10 × kalınlık; aile bilinmezse genel satır, V).
  // Bölge kaviteyi yükseltirse yeni üst 0,1'e yukarı yuvarlanır; yükseltmezse bugünkü değer aynen kalır (IP-PLUG-ZONE
  // büyümesi gibi). Yalnız kapak listesine girebilen parça (yönü aranan, yüzü +Z, rolü konnektör) ---
  const lidZones = [];
  if (mateFams) {
    for (const [key, ov] of portOverrides) {
      const [pid, fc] = String(key).split('|');
      if (fc !== '+Z' || !ov || !(seal ? ov.usage === 'service' : ov.access === 'plugged')) continue;
      const q = partById.get(pid);
      if (!q || q.isBoard || !q.box || !mateWant.has(pid)) continue;
      const m = mateOfPart(q);
      if (m?.role !== 'connector' || faceOfPart(q, m) !== '+Z') continue;
      const zd = faceZoneDepth(faceEnvOf(q, m, ov), options.plugs, ov);
      lidZones.push({ key: `${q.id}|+Z`, partId: q.id, name: q.name, need: q.box.max[2] + zd.len + zd.allow, len: zd.len, allow: zd.allow, v: zd.v });
    }
  }
  const cavBase = b.top + above + p.topClearance;
  const zoneTop = lidZones.reduce((mx, z) => Math.max(mx, z.need), -Infinity);
  const cavTop = zoneTop > cavBase + 1e-9 ? ceil01(zoneTop) : cavBase;
  const zTop = cavTop + lidT;

  const outer = { L: cavL + 2 * wall, W: cavW + 2 * wall, H: zTop - z0, r: rOut };

  // --- Engeller: PCB dışındaki tüm gövdeler ---
  const obstacles = [];
  const boardObstacles = [];
  for (const part of analysis.parts) {
    for (const mi of part.meshIdx) {
      const o = { box: analysis.meshBoxes[mi], name: part.name };
      (part.isBoard ? boardObstacles : obstacles).push(o);
    }
  }
  // Kart gövdesinin plakadan taşan çıkıntıları (V2.13, plate.js: lehim, pad): kart altı ve üstünde bileşen gibi engeldir
  // (standoff, kenar desteği, kapak baskısı, vida başı, kapak borusu, köşe boss'u)
  for (const bp of analysis.boardBumps || []) obstacles.push({ box: bp.box, name: bumpName(b.name) });

  // --- Kapak dili: dört kenar ayrı çubuk; altındaki yüksek bileşene göre kısaltılır ya da kaldırılır ---
  // Köşe boss'ları varsa dil uçları boss'tan ve boss–duvar içbükey radyüsünden (rc) sonra başlar. rc sürecin en küçük
  // iç köşesidir (treat.js concaveMinR ile aynı): CNC 1,3 × takım yarıçapı, enjeksiyon max(0,5·t; 0,5), FDM max(0,5; nozul).
  // Radyüs merkezi duvardan rc, boss merkezinden Rb + rc uzakta: duvara teğet noktası köşeden Rb + √((Rb+rc)² − (Rb−rc)²)
  // = Rb + 2·√(Rb·rc) ileride. Enjeksiyonda boss dış çıkma açısı (≥ 1°, IM-28) kökü büyütür: kök yarıçapıyla hesaplanır.
  const concaveR = concaveMinR(rules, wall, toolD);
  const bossDraftDeg = rules.process === 'injection' ? Math.max(1, rules.draft_angle_min || 0) : 0;
  // Kök yarıçapı boss'un tüm boyu (taban altından ağıza, güvenli taraf) üzerinden
  const RbRoot = cplan ? cplan.Rb + (cavTop - z0) * Math.tan((bossDraftDeg * Math.PI) / 180) : 0;
  const lipEnd = cplan
    ? Math.max(rIn, 2 * cplan.Rb + 0.4, cplan.Rb + Math.sqrt(Math.max(0, (RbRoot + concaveR) ** 2 - (cplan.Rb - concaveR) ** 2)) + 0.3)
    : rIn;
  const sideRects = [
    { side: '-X', min: [cav.min[0] + fit, cav.min[1] + lipEnd], max: [cav.min[0] + fit + lipT, cav.max[1] - lipEnd] },
    { side: '+X', min: [cav.max[0] - fit - lipT, cav.min[1] + lipEnd], max: [cav.max[0] - fit, cav.max[1] - lipEnd] },
    { side: '-Y', min: [cav.min[0] + lipEnd, cav.min[1] + fit], max: [cav.max[0] - lipEnd, cav.min[1] + fit + lipT] },
    { side: '+Y', min: [cav.min[0] + lipEnd, cav.max[1] - fit - lipT], max: [cav.max[0] - lipEnd, cav.max[1] - fit] },
  ];
  // Dil çubukları port açıklıklarından sonra planlanır (geri çekilmiş konnektörlerin fiş yolu, aşağıda)

  // --- Port açıklıkları (M3): duvardan geçen veya duvara dayalı konnektörler ---
  // Enjeksiyonda üstten açık çentik varsayılır: yan duvardaki kapalı pencere kalıpta yan maça ister.
  // IP'de çentik conta kanalını keseceği için varsayılan her süreçte pencere
  const defaultStyle = seal ? 'window' : rules.process === 'injection' ? 'notch' : 'window';
  // Açıklık köşe radyüsü: CNC'de 1,3 × takım yarıçapı (CNC-03, kavite köşesiyle aynı kural), diğer süreçlerde 0,5 mm
  const cutR = rules.process === 'cnc' ? cncCutoutR(toolD) : 0.5;
  // Köşe payı: yuvarlak köşe konnektör kesitinin köşesine binmesin diye açıklık her yanda e kadar büyütülür. Konnektör
  // köşesi açıklık kenarlarından c (cutout_clearance) içeride; köşe yayının merkezinden √2·(r − c − e) uzakta. Köşede de
  // c boşluk kalması için √2·(r − c − e) ≤ r − c → e = (r − c)·(1 − 1/√2). Pay modelde gerçekten kullanılan radyüsle
  // hesaplanır: dar açıklıkta radyüs açıklıkla sınırlıdır (r = min(cutR, en/2 − 0,05, boy/2 − 0,05)) ve cutR ile hesaplanan
  // pay açıklığı gereksiz büyütür (büyük frezede komşu açıklıklar birleşir). r ile e birbirine bağlı olduğundan sabit nokta
  // aranır (settleGeom): cutR ile başlanır, bulunan r ile pay yeniden hesaplanır; r her adımda küçülür ya da aynı kalır ve
  // pay hep o adımdaki r için yeterlidir (büyük r'nin payı küçük r'yi de karşılar).
  const cClr = Math.min(rules.cutout_clearance_xy, rules.cutout_clearance_z);
  const reliefOf = (rr) => Math.max(0, (rr - cClr) * (1 - Math.SQRT1_2));
  const minBridge = Math.max(rules.min_wall, 1.5);
  // Kavite kenar başına kullanıcının PCB–duvar boşluğundan bu kadar uzaklaştı (GEN-CORNER-CLEARANCE, köşe vidası payı,
  // kaydırma payı, fiş bölgesi, kenar payı, kenar boss'u payı): o boşlukta duvardan geçecek konnektör duvara ulaşmasa da port sayılır (ports.js
  // pulledIn), yitip gitmez; fiş bölgesinin önündeki port da algılanmaya devam eder.
  const growAll = Math.max(0, clr - p.pcbClearance);
  const sideGrow = (side) => (insertRoom[side] || 0) + (plugZone[side] || 0) + (sideRoom[side] || 0) + (edgeRoom[side] || 0);
  const portGrow = {
    '-X': growAll + (cornerPad?.axis === 0 ? cornerPad.extra : 0) + sideGrow('-X'),
    '+X': growAll + (cornerPad?.axis === 0 ? cornerPad.extra : 0) + sideGrow('+X'),
    '-Y': growAll + (cornerPad?.axis === 1 ? cornerPad.extra : 0) + sideGrow('-Y'),
    '+Y': growAll + (cornerPad?.axis === 1 ? cornerPad.extra : 0) + sideGrow('+Y'),
  };
  const cxy = rules.cutout_clearance_xy;
  // Verilen stil ve pay radyüsü rr için açıklık geometrisi
  const openGeom = (pt, sty, rr) => {
    const e = reliefOf(rr);
    // zLoNat: tabanla kırpılmamış alt kenar (IP-COVER-FIT taban düzeltmesi kırpmayı da kaldıracak kadar yükseltir)
    const zLoNat = pt.z0 - rules.cutout_clearance_z - e;
    let zLo = zLoNat;
    const zHi = pt.z1 + rules.cutout_clearance_z + e;
    let clippedBottom = false;
    if (zLo < floorTop + 0.5) { zLo = floorTop + 0.5; clippedBottom = pt.z0 - rules.cutout_clearance_z < floorTop + 0.5 - 1e-6; }
    // Yan pay: köşede konnektörle c kalması için √((r − cxy − eA)² + (r − d)²) ≤ r − c (d: konnektör alt/üst yüzünden
    // açıklık kenarına düşey mesafe). Alt kenar tabana dayanınca (d < c + e) yan pay büyür; çentikte üst köşe yoktur.
    const sideRelief = (d) => (d >= rr - 1e-9 ? 0
      : Math.max(0, rr - cxy - Math.sqrt(Math.max(0, (rr - cClr) ** 2 - (rr - Math.max(d, cClr)) ** 2))));
    const eA = Math.max(0, clippedBottom ? 0 : sideRelief(pt.z0 - zLo), sty === 'notch' ? 0 : sideRelief(zHi - pt.z1));
    const a0 = pt.a0 - cxy - eA;
    const a1 = pt.a1 + cxy + eA;
    const openHeight = (sty === 'notch' ? cavTop : zHi) - zLo;
    // Çentik üstten açıktır, yalnız alt köşeleri vardır: radyüs genişlik ve yükseklikle sınırlı
    const r = Math.max(0, Math.min(cutR, (a1 - a0) / 2 - 0.05, sty === 'notch' ? openHeight - 0.05 : openHeight / 2 - 0.05));
    return { zLo, zLoNat, zHi, clippedBottom, a0, a1, openHeight, r, reliefR: rr };
  };
  const settleGeom = (pt, sty) => {
    let rr = cutR;
    let g = openGeom(pt, sty, rr);
    for (let i = 0; i < 8 && g.r < rr - 1e-4; i++) { rr = g.r; g = openGeom(pt, sty, rr); }
    return g;
  };
  const detected = analysis.meshes ? detectPorts(analysis, cav, [floorTop, cavTop], portGrow) : [];
  // Kullanıcının eklediği portlar ("partId|kenar" → { add: true }): otomatik bulunmayan bileşenler için açıklık
  const known = new Set(detected.map((pt) => pt.key));
  for (const [k, ov] of portOverrides) {
    if (!ov?.add || known.has(k)) continue;
    const [pid, side] = String(k).split('|');
    const part = (analysis.parts || []).find((q) => String(q.id) === pid);
    const mp = part && PORT_SIDES.includes(side) ? manualPort(analysis, part, side, cav, [floorTop, cavTop]) : null;
    if (mp) { detected.push(mp); known.add(k); }
  }
  // IP'de içeri alınan parçanın portu none dışındaki her kullanımda kalır: kapaklı ya da açık yolda açıklığı (duvar yalnızca
  // kart dik insin diye dışarı alındı), servis, rakor ya da panel yolunda açıklıksız kaydı (fiş bölgesi, panel parçası ve
  // sızdırmazlık raporu için). Ön yüz duvardan NEAR_GAP'ten uzak kalınca algılanmaz; port bileşenin o duvardaki
  // izdüşümüyle eklenir
  if (seal) {
    for (const { part, sides } of enclosedSides) {
      for (const side of sides) {
        const k = `${part.id}|${side}`;
        if (known.has(k) || portUsage(k, part.name, part.id).usage === 'none') continue;
        const mp = manualPort(analysis, part, side, cav, [floorTop, cavTop]);
        if (mp) { detected.push({ ...mp, manual: false, enclosedPort: true }); known.add(k); }
      }
    }
    // Fiş bölgesi açılan port (servis, kalıcı kablo, sahada) ön yüzü kart kenarından geride kaldığı için algılanmadıysa da
    // izdüşümüyle eklenir: kavite onun için büyüdü, rakoru ya da panel parçası ve sızdırmazlık kaydı yitmesin
    for (const z of plugZones) {
      if (known.has(z.key)) continue;
      const part = analysis.parts.find((q) => String(q.id) === String(z.partId));
      const mp = part ? manualPort(analysis, part, z.side, cav, [floorTop, cavTop]) : null;
      if (mp) { detected.push({ ...mp, manual: false, enclosedPort: true }); known.add(z.key); }
    }
  }
  // --- Takma yönü (V2.18, spec §8.1, §8.4): yön aranan parçalar needsMate parçaları, duvar adayları ve kullanıcının seçtikleri
  // (ekleme, yön). Duvar portu kalır: yön belirsizse, takma yönü bu duvarsa, parça duvarı geçiyorsa (geçiş kesimi ayrıca
  // kalır), IP'de içeri alınan parçanın kullanılan portuysa (enclosedPort) ya da kullanıcı bu anahtarda açtıysa (açma, ekleme,
  // IP'de none dışı kullanım). Anma boşluğunda duvarı geçecek parça (pulledIn) burada yakın sayılır. Kalmayan port listeden
  // düşer; kullanıcı seçimiyle kalan uyumsuz port mateMismatch taşır (PORT-MATE-DIR) ---
  const mates = [];
  if (mateFams) {
    const want = new Set(mateWant);
    for (const pt of detected) want.add(String(pt.partId));
    for (const q of analysis.parts) if (!q.isBoard && want.has(String(q.id))) mates.push(mateRowOf(q.id));
    const keepWall = (pt) => {
      const m = mateOfId(pt.partId);
      if (!m?.dir || m.dir === pt.side || pt.crossing || pt.enclosedPort) return true;
      const ov = portOverrides.get(pt.key);
      if (ov?.add || ov?.enabled === true) return true;
      return !!seal && userWallUse(pt.key) && rawUsage(pt.key, pt.name, pt.partId).usage !== 'none';
    };
    for (let i = detected.length - 1; i >= 0; i--) if (!keepWall(detected[i])) detected.splice(i, 1);
  }
  const mateSet = new Set(mates.map((m) => String(m.partId)));
  // Port eklenebilecek bileşenler (kullanıcının "açıklık ekle" listesi): side duvara en yakın kenar (duvar yüksekliğinde
  // değilse null), face takma yönü (belirsizse en yakın duvar), mate yön aranan parçada takma satırı. Yön sistemi kapalıyken
  // bugünkü liste: yalnız duvar yüksekliğindeki parçalar, yüz en yakın duvar
  const nearestWall = (q) => {
    const d = { '-X': q.box.min[0] - cav.min[0], '+X': cav.max[0] - q.box.max[0], '-Y': q.box.min[1] - cav.min[1], '+Y': cav.max[1] - q.box.max[1] };
    return PORT_SIDES.reduce((a, s) => (d[s] < d[a] ? s : a));
  };
  const portCandidates = [];
  for (const part of analysis.parts || []) {
    if (part.isBoard) continue;
    let best = null;
    for (const side of PORT_SIDES) {
      const g = partWallGap(analysis, part, side, cav, [floorTop, cavTop]);
      if (g && (!best || g.gap < best.gap)) best = { side, gap: g.gap };
    }
    const gap = best ? Math.round(best.gap * 100) / 100 : null;
    if (!mateFams) {
      if (best) portCandidates.push({ partId: part.id, name: part.name, side: best.side, gap, face: best.side, mate: null });
      continue;
    }
    if (!part.box) continue;
    const mate = mateSet.has(String(part.id)) ? mateRowOf(part.id) : null;
    portCandidates.push({ partId: part.id, name: part.name, side: best ? best.side : null, gap, face: mate?.dir || (best ? best.side : nearestWall(part)), mate });
  }
  portCandidates.sort((x, y) => (x.gap ?? Infinity) - (y.gap ?? Infinity));
  const ports = detected.map((pt0) => {
    const ov = portOverrides.get(pt0.key) || {};
    // IP'de kullanım (V2.11): port none dışındaki her kullanımda açıktır (açıklık, rakor, panel parçası ya da fiş bölgesi);
    // IP yoksa kullanıcının açtığı/kapattığı ya da kendiliğinden açık (geçen, çekilen, konnektör adlı, elle eklenen) port
    const pu = portUsage(pt0.key, pt0.name, pt0.partId);
    const enabled = pu ? pu.usage !== 'none' : ov.enabled ?? (pt0.crossing || pt0.pulledIn || pt0.connectorLike || !!pt0.manual || !!pt0.enclosedPort);
    // Takma yönü (V2.18): mate takma satırı (yön sistemi kapalıysa null); mateMismatch: takma yönü başka yüzde ve port yalnız
    // kullanıcı seçimiyle duruyor (duvarı geçmiyor, içeri alınan parçanın portu değil)
    const mate = mateRowOf(pt0.partId);
    const mateMismatch = !!(mate?.dir && mate.dir !== pt0.side && !pt0.crossing && !pt0.enclosedPort);
    // Takma yolu (PORT-INSERT): kart kutuya yukarıdan indirilir. İç duvar düzlemini geçen parça kapalı pencereden geçemez,
    // pencerenin üstündeki duvara çarpar; kullanıcı stil seçmediyse açıklık üstten açık çentik olur (kapaktan inen dolgu dili
    // kapatır, V2.12 notchtab.js).
    // IP'de çentik conta kanalını keseceği için pencere kalır ve takma yolu incelemede raporlanır.
    const crossOpen = enabled && pt0.crossing && !seal;
    let style = ov.style || (crossOpen ? 'notch' : defaultStyle);
    const insertNotch = !ov.style && crossOpen && defaultStyle !== 'notch';
    // Sızdırmazlık yolu (IP; kenar başına, kullanımdan) ve ön yüzün dış yüzeye uzaklığı (recess, > 0: ön yüz duvarın içinde)
    const sealPath = pu ? USAGE_PATH[pu.usage] : null;
    // IP'de yalnız kapaklı ve açık yol duvara açıklık açar; servis, rakor ve panel yolunda kart konnektörüne açıklık
    // açılmaz (Plan kararı 7): açıklık kuralları ve fiş zarfı çalışmaz
    const cut = !seal || cutPath(sealPath);
    const inner = pt0.dir > 0 ? cav.max[pt0.axis] : cav.min[pt0.axis];
    const outerPlane = inner + pt0.dir * wall;
    const recess = pt0.dir > 0 ? outerPlane - pt0.front : pt0.front - outerPlane;
    // Fiş zarfı (Spec §4.3): ön yüz 1,5 mm'den derindeyse IP'de kapaklı portun, IP dışında "Fiş zarfına göre büyüt" seçilmiş
    // portun (plug: 'table') açıklığı fiş gövdesine göre açılır. Zarf önce kullanıcının fiş ölçüsünden, yoksa plugs.json aile
    // satırından, yoksa genel yedekten (konnektör kesiti + kenar başına pad; V2.11). Genel yedek yalnız konnektör adlı ya da
    // aileli parçada: LED, kondansatör gibi fişi olmayan parçaya fiş zarfı uydurulmaz
    const sec = plugged(pt0.name) ? [pt0.a1 - pt0.a0, pt0.z1 - pt0.z0] : [];
    const plugEnv = cut && recess > 1.5 ? plugEnvelope(pt0.name, ov, options.plugs, ...sec) : null;
    const plugOpen = !!plugEnv && (sealPath === 'cover' || ov.plug === 'table');
    // Kullanıcı düzeltmesi (ek pay, fiş gövdesi): açıklık geometrisi düzeltilmiş kesitten, konnektör kesiti (sec) değişmez.
    // Tablodan gelen zarf yalnızca fiş ölçüsünü verir (uzun kenarı kesitin uzun kenarına paralel); ek pay ve kaydırma kalır.
    let adj = portAdjust(ov);
    if (plugOpen && plugEnv.id !== 'user') {
      const pa = plugAdjust(pt0.a1 - pt0.a0, pt0.z1 - pt0.z0, plugEnv);
      adj = { ...(adj || { pad: 0, plugDu: 0, plugDz: 0 }), plugW: pa.plugW, plugH: pa.plugH };
    }
    const as = adj ? adjustedSection(pt0, adj) : null;
    const pt = as ? { ...pt0, a0: as.a0, a1: as.a1, z0: as.z0, z1: as.z1 } : pt0;
    // Pencere geometrisi: üstte kalan duvar (bridge) ve fiş yolunun üst kenarı bundan
    const gw = settleGeom(pt, 'window');
    // FDM'de kapaklı portun 10 mm'den geniş penceresinde üst köşeler 45° yukarı pahlanır, düz köprü 10 mm kalır (FDM-BRIDGE
    // önerisi "üst kenara pah/kemer"; açıklık kapağın altında kaldığından biçimi görünmez). Pah tepesi zTop = zHi + roof.
    const ro = rules.process === 'fdm' && sealPath === 'cover' && style === 'window' && gw.a1 - gw.a0 > 10 ? roofOpening(gw.a1 - gw.a0) : null;
    const roof = ro ? ro.c : 0;
    const bridge = cavTop - (gw.zHi + roof);
    let autoNotch = false;
    if (seal && enabled && cut) {
      // Pencerenin (pahlıysa pah tepesinin) üstünde conta kanalı + et payı kadar duvar kalmalı
      const need = groove.depth + seal.land;
      if (style === 'notch') {
        ipPortIssues.push({ level: 'error', text: `${pt.name} (${pt.side}): çentik açıklık duvar üstündeki conta kanalını keser; ${seal.label} için pencere seçilmeli.`,
          fix: { key: 'portStyle', value: `${pt.key}|window`, label: 'Pencere yap' }, focus: { partId: pt.partId }, rule: 'IP-PORT-NOTCH' });
      } else if (bridge < need - 1e-6) {
        const extra = Math.ceil((need - bridge) * 10) / 10;
        ipPortIssues.push({ level: 'error', text: `${pt.name} (${pt.side}): açıklığın üstünde ${f(Math.max(bridge, 0))} mm duvar kalıyor; conta kanalı ve et payı için en az ${f(need)} mm gerekir.`,
          fix: { key: 'topClearance', value: Math.round((p.topClearance + extra) * 10) / 10, label: `üst boşluğu ${f(p.topClearance + extra)} mm yap` }, focus: { partId: pt.partId },
          rule: 'IP-PORT-BRIDGE', measured: num(Math.max(bridge, 0)), limit: num(need), op: '>=', unit: 'mm' });
      }
    } else if (cut && style === 'window' && bridge < minBridge) { style = 'notch'; autoNotch = true; }
    const g = style === 'window' ? gw : settleGeom(pt, 'notch');
    const { zLo, clippedBottom, a0, a1, openHeight, r } = g;
    const zHi = style === 'notch' ? cavTop + Math.max(1, r + 0.5) : g.zHi;
    // protrude: parçanın iç duvar düzleminin ötesine geçtiği mesafe (yalnız duvardan geçen parçada > 0)
    const protrude = pt0.crossing ? Math.max(0, pt.dir > 0 ? pt.front - inner : inner - pt.front) : 0;
    const cornerGap = Math.min(a0 - cav.min[pt.along], cav.max[pt.along] - a1);
    // Çentikte kesme aracı ağzın r + 0,5 mm üstüne kadar uzar ki aracın üst köşe yayları duvarda malzeme bırakmasın.
    // sec: konnektörün duvardaki kesiti (açıklık bundan boşluk ve köşe payı kadar büyük; test ve doğrulama için)
    // pathTop: fişin geçtiği açıklığın (pencere) üst kenarı, çentikte de; kapak dili planı için
    // adj: uygulanan düzeltme (sınırlanmış değerler), plug: fiş gövdesi dikdörtgeni (duvar boyunca a, düşey z)
    // insertNotch: kart yukarıdan inebilsin diye kendiliğinden çentik (PORT-INSERT bilgisi)
    // seal: sızdırmazlık yolu (IP yoksa ve none'da null); usage: kullanım (IP yoksa null), usageAuto: varsayılandan mı;
    // cut: false ise açıklık açılmaz (servis/panel/rakor yolu); plugEnv: bulunan fiş zarfı, plugOpen: açıklık zarfa göre
    // açıldı; roof: üst köşe pahı (0 = dikdörtgen), roofFlat: pahlıda düz köprü, zTop: pah tepesi
    // glandThrough (kalıcı kablo): fiş zarfının köşegeni rakorun açık deliğinden (sıkma aralığının üstü) geçer mi; kablo ucu
    // ailesinde (klemens, JST…) fiş yok, null
    const zi = sealPath === 'gland' ? zoneInfo.get(pt0.key) : null;
    const glandThrough = zi?.gland && connectorFamily(pt0.name) !== 'terminal' ? Math.hypot(zi.env.w, zi.env.h) <= zi.gland.clamp[1] + 1e-9 : null;
    return { ...pt, sec: { a0: pt0.a0, a1: pt0.a1, z0: pt0.z0, z1: pt0.z1 }, adj, plug: as?.plug || null, manual: !!pt0.manual,
      enabled, style, autoNotch, insertNotch, protrude, clippedBottom, a0, a1, zLo, zLoNat: g.zLoNat, zHi,
      pathTop: gw.zHi, reliefR: g.reliefR, openWidth: a1 - a0, openHeight, bridge, inner, outerPlane, recess, cornerGap, r,
      seal: sealPath, usage: pu ? pu.usage : null, usageAuto: pu ? pu.auto : null,
      // usageDefault: kenarın varsayılan kullanımı (kullanıcı seçse de; arayüzün "· varsayılan" işareti, güç portunun kenarı dahil);
      // takma yönü dışındaki kenarda none
      usageDefault: pu ? (mateMismatch ? 'none' : defaultUsage(pt0.name, pt0.partId, ctxFor(pt0.key, pt0.name, pt0.partId).powerId)) : null,
      cut, plugEnv, plugOpen, roof, roofFlat: ro ? ro.flat : null, zTop: zHi + roof,
      glandThrough, glandSize: zi?.gland?.size ?? null, mate, mateMismatch };
  });
  // Açıklığı açılan portlar (açık ve cut !== false): kesimler, açıklık kuralları, panel ve sabitleme yerleşimi bunları görür
  const openPorts = ports.filter((pt) => pt.enabled && pt.cut !== false);
  // Çentik dolgu dili (V2.12, notchtab.js): IP'siz tasarımda üstten açık çentiğin açıklık üstündeki kısmını kapaktan inen
  // dil doldurur; genişlik çentik − 2·fit, dış yüz dış duvarda, alt kenar açıklığın üstü (komşu açıklık varsa onun üstü)
  const { tabs: notchTabs, skipped: notchTabSkipped } = planNotchTabs(ports, { fit, cavTop, cutoutClearanceZ: rules.cutout_clearance_z, seal: !!seal });
  // IP portları (V2.11): kullanımı none dışında olan ya da konnektör adlı/aileli portlar. Kullanılmayan konnektör de
  // listelenir (kullanıcı kullanımı değiştirebilsin); duvara yakın ama port olmayan parça (LED, kondansatör) kullanılmıyorsa
  // listelenmez. Sızdırmazlık raporu, kontrol listesi ve IP-PORT-USAGE bunları görür
  const ipPorts = seal ? ports.filter((pt) => pt.enabled || portish(pt.name)) : [];
  // roof: üst köşe pahı (cad-worker roofProfile); z1 dikdörtgen kısmın üstü
  const cutouts = openPorts.map((pt) => ({
    axis: pt.axis, along: pt.along, a0: pt.a0, a1: pt.a1, z0: pt.zLo, z1: pt.zHi, r: pt.r, roof: pt.roof,
    n0: Math.min(pt.inner - pt.dir * 0.5, pt.outerPlane + pt.dir * 1),
    n1: Math.max(pt.inner - pt.dir * 0.5, pt.outerPlane + pt.dir * 1),
  }));

  // --- Kenar boss'ları (V2.11, spec §4.6): IP köşe kapağında iki köşe vidası arası conta yolu p_max'ı aşan her duvara
  // n = ⌈aralık / p_max⌉ − 1 kenar boss'u (ipcalc.js planEdgeSpots). Noktalar duvar boyunca köşe boss'larından, conta
  // yolunun köşe yayından, açıklıklardan (± R_b + 0,5), rakor ve panel parçası öngörüsünden (konnektör ortası ± e/2 + R_b +
  // 0,5), fiş bölgelerinden (± w/2 + R_b + 0,5), boss şeridine (iç duvardan 2·R_b + 0,2) giren bileşenlerden (PCB dahil,
  // ± R_b + 0,2) ve plastik gövdede antenin 15 mm yakınından (± √(15² − dn²)) kaçar. Yer kalmazsa aralık ihlal kalır
  // (IP-CLAMP-PITCH). Şerit üst sınırı ağız (cavTop): boss üstü ağızdan yüksek olamaz ---
  const edgeSpots = [];
  const edgeWalls = [];
  if (seal && cplan && pMax > 0) {
    const Rb = cplan.Rb;
    const minSep = 2 * Rb + 1;
    const strip = 2 * Rb + 0.2;
    const path = roundedRectPath(center[0], center[1], cavL + wall, cavW + wall, rIn + wall / 2);
    const antOnly = analysis.parts.filter((pt) => !pt.isBoard && pt.box && isAntennaName(pt.name || '') && !isConnectorName(pt.name || ''));
    const antZoneE = isRfConductive(rules) ? []
      : antOnly.length ? antOnly : analysis.parts.filter((pt) => !pt.isBoard && pt.box && isRfName(pt.name || '') && !isConnectorName(pt.name || ''));
    const panelTypes = options.toolbox?.panel || [];
    const glandE = (pt) => {
      const z = glandSizes(glandType).find(([s]) => s === pt.glandSize)?.[1];
      if (z) return z.e;
      const ov = portOverrides.get(pt.key) || {};
      return glandOf(ov, pt.name, Number(ov.cableD) > 0 ? Number(ov.cableD) : null)?.e ?? null;
    };
    const panelE = (pt) => {
      const t = panelTypes.find((q) => q.id === panelTypeFor(pt.name, 'panel')?.type) || null;
      return t ? panelData(t)?.e ?? null : null;
    };
    for (const side of PORT_SIDES) {
      const ws = wallSpan(path, cav, side, Rb, wall, rIn);
      if (!ws || !(ws.a1 - ws.a0 > pMax + 1e-9)) continue;
      const { k, al, dir, inner } = ws;
      const nC = inner - dir * Rb;
      const nLo = Math.min(inner, inner - dir * strip);
      const nHi = Math.max(inner, inner - dir * strip);
      const blocked = [[-Infinity, ws.u0 + minSep], [ws.u1 - minSep, Infinity], [-Infinity, ws.lo], [ws.hi, Infinity]];
      const by = new Set();
      const block = (lo, hi, why) => { blocked.push([lo, hi]); by.add(why); };
      for (const c of cutouts) {
        if (c.axis !== k || ((c.n0 + c.n1) / 2 > center[k] ? 1 : -1) !== dir) continue;
        block(c.a0 - Rb - 0.5, c.a1 + Rb + 0.5, 'açıklık');
      }
      for (const pt of ports) {
        if (pt.side !== side || !pt.enabled || (pt.seal !== 'gland' && pt.seal !== 'panel')) continue;
        const e = (pt.seal === 'gland' ? glandE(pt) : panelE(pt)) ?? (pt.sec.a1 - pt.sec.a0) + 3;
        const mid = (pt.sec.a0 + pt.sec.a1) / 2;
        block(mid - e / 2 - Rb - 0.5, mid + e / 2 + Rb + 0.5, pt.seal === 'gland' ? 'rakor' : 'panel parçası');
      }
      for (const z of plugZones) if (z.side === side) block(z.a0 - Rb - 0.5, z.a1 + Rb + 0.5, 'fiş bölgesi');
      for (const o of [...obstacles, ...boardObstacles.map((q) => ({ ...q, board: true }))]) {
        if (!(o.box.max[k] > nLo + 1e-6 && o.box.min[k] < nHi - 1e-6)) continue;
        if (!(o.box.max[2] > floorTop + 0.01 && o.box.min[2] < cavTop - 0.01)) continue;
        block(o.box.min[al] - Rb - 0.2, o.box.max[al] + Rb + 0.2, o.board ? 'PCB' : 'bileşen');
      }
      for (const ant of antZoneE) {
        const dn = Math.max(0, ant.box.min[k] - nC, nC - ant.box.max[k]);
        if (dn >= RF_KEEPOUT) continue;
        const h = Math.sqrt(RF_KEEPOUT * RF_KEEPOUT - dn * dn);
        block(ant.box.min[al] - h, ant.box.max[al] + h, 'anten');
      }
      // Noktalar 0,01 mm'ye yuvarlanır (her biri en çok 0,005 mm kayar): plan 0,02 mm paylı sınırla yapılır, yuvarlanmış
      // aralık p_max'ı aşmaz
      const plan = planEdgeSpots({ a0: ws.a0, a1: ws.a1, pMax: pMax - 0.02, minSep, blocked });
      for (const a0 of plan.spots) {
        const a = Math.round(a0 * 100) / 100;
        const c = [0, 0];
        c[al] = a; c[k] = nC;
        const w = [0, 0];
        w[al] = a; w[k] = inner;
        const min = [0, 0];
        const max = [0, 0];
        min[al] = a - Rb; max[al] = a + Rb;
        min[k] = Math.min(inner, nC); max[k] = Math.max(inner, nC);
        edgeSpots.push({ side, a, x: c[0], y: c[1], wall: w, block: { min, max } });
      }
      edgeWalls.push({ side, span: num(ws.a1 - ws.a0), n: plan.spots.length, maxGap: num(plan.maxGap), ok: plan.ok, by: [...by] });
    }
  }

  // --- Kapak ve taban açıklıkları (V2.18, spec §8.4–8.6, §8.13): takma yönü ±Z olan parçanın erişim açıklığı ---
  // Listelenen: yönü ±Z olup rolü ya da geometri kanıtı olan parça; kullanıcının eklediği ('pid|±Z' add) ya da yönünü ±Z
  // seçtiği parça (faceOfPart). Varsayılan kapalı; 'plugged' (İçeride fişli) yalnız kapaktaki konnektörde. IP'de kesimi
  // kullanım verir (FACE_USAGES, açık yalnız 'open'; 'service' İçeride fişli'nin karşılığıdır, yalnız kapaktaki
  // konnektörde; usageAll senaryosu bu portlara uygulanmaz). Ölçü: parçanın kart yüzündeki XY kutusu ile fiş zarfının
  // (faceEnvOf) eksen başına büyüğü; zarf kutu ortasında, uzun kenarı kutunun uzun
  // kenarına paralel (FFC'de uzun kenar şerit eni, gövdeden uzun değil); her yana cutout_clearance_xy + kullanıcı payı. Köşe yarıçapı min(cutR, kısa kenar / 2 − 0,05): CNC'de
  // kapakta kapak frezesiyle, tabanda gövde frezesiyle, diğer süreçlerde 0,5 mm. Aynı plakada aralarında minBridge'den az et
  // kalan açıklıklar birleşir (grubun dış kutusu, en küçük r; tekrarlı). Kenar eti IP'siz tasarımda plakanın dış kenarına
  // göre ölçülür: minBridge'den inceyse ve stil kullanıcıdan gelmiyorsa açıklık en ince kenara açılır, kesim dış kenarın
  // 1 mm ötesine uzar; "Kenara açık" en yakın kenara uzar. IP'de (karar) et kavite iç düzlemine göre ölçülür, kenara
  // açılmaz. Kaçamayan özelliklerle çakışma kapak vidaları ve panelden önce (kapak), sabitlemeden sonra (taban) bulunur ---
  const faceCutR = (part) => ((part === 'lid' ? lr.process : rules.process) === 'cnc' ? cncCutoutR(part === 'lid' ? toolL : toolD) : 0.5);
  const facePorts = [];
  if (mateFams) {
    for (const q of analysis.parts) {
      // Yalnız yönü aranan parçalar (mates; kullanıcının eklediği de orada): yön her parça için hesaplanmaz (büyük kartta süre)
      if (q.isBoard || !q.box || !mateSet.has(String(q.id))) continue;
      const m = mateOfPart(q);
      const face = faceOfPart(q, m);
      if (!face) continue;
      const key = `${q.id}|${face}`;
      const ov = portOverrides.get(key) || {};
      const part = face === '+Z' ? 'lid' : 'base';
      const role = m?.role || null;
      const plugOk = face === '+Z' && role === 'connector';
      const accessOk = (a) => a === 'open' || a === 'closed' || (a === 'plugged' && plugOk);
      const access = accessOk(ov.access) ? ov.access : ov.add ? 'open' : 'closed';
      const usage = seal ? (FACE_USAGES.includes(ov.usage) && (ov.usage !== 'service' || plugOk) ? ov.usage : 'none') : null;
      const want = seal ? usage === 'open' : access === 'open';
      const bx = q.box;
      const dx = bx.max[0] - bx.min[0];
      const dy = bx.max[1] - bx.min[1];
      const longX = dx >= dy;
      const env = faceEnvOf(q, m, ov);
      const ex = env ? (longX ? env.w : env.h) : 0;
      const ey = env ? (longX ? env.h : env.w) : 0;
      const cxm = (bx.min[0] + bx.max[0]) / 2;
      const cym = (bx.min[1] + bx.max[1]) / 2;
      const m0 = cxy + Math.max(0, Number(ov.pad) || 0);
      const rect = {
        min: [Math.min(bx.min[0], cxm - ex / 2) - m0, Math.min(bx.min[1], cym - ey / 2) - m0],
        max: [Math.max(bx.max[0], cxm + ex / 2) + m0, Math.max(bx.max[1], cym + ey / 2) + m0],
      };
      if (env?.id === 'ffc') {
        // FFC şerit yarığı (karar, V2.18 doğrulaması): kilit kapak açıkken kapanır, kapaktan yalnız şerit geçer. Uzun
        // kenarda açıklık şerit eni kadardır ve gövdeden uzun olamaz (şerit konnektörden geniş değildir); kısa kenar gövde
        const ax = longX ? 0 : 1;
        const half = Math.min(longX ? dx : dy, longX ? ex : ey) / 2;
        const mid = longX ? cxm : cym;
        rect.min[ax] = mid - half - m0;
        rect.max[ax] = mid + half + m0;
      }
      const short = Math.min(rect.max[0] - rect.min[0], rect.max[1] - rect.min[1]);
      const r = Math.max(0, Math.min(faceCutR(part), short / 2 - 0.05));
      // top: parçanın plakaya bakan yüzü (kapakta üst, tabanda alt); stickOut: fiş gövdesinin plaka dış yüzünden çıkan
      // kısmı (konnektör), pressDepth: düğme yüzünün plaka dış yüzüne derinliği
      const top = part === 'lid' ? bx.max[2] : bx.min[2];
      const stickOut = role === 'connector' && env ? (part === 'lid' ? top + env.len - zTop : env.len - (top - z0)) : null;
      const pressDepth = role === 'button' ? (part === 'lid' ? zTop - top : top - z0) : null;
      // Örtülme: parçanın plakaya bakan yüzünün önünde XY'de çakışan başka bir parça
      const cover = analysis.parts.find((o) => !o.isBoard && o !== q && o.box && o.box.max[0] > bx.min[0] && o.box.min[0] < bx.max[0] &&
        o.box.max[1] > bx.min[1] && o.box.min[1] < bx.max[1] && (part === 'lid' ? o.box.min[2] >= bx.max[2] - 0.05 : o.box.max[2] <= bx.min[2] + 0.05));
      facePorts.push({ key, partId: q.id, name: q.name, face, part, mate: mateRowOf(q.id), role, access, usage, style: ov.style === 'edge' ? 'edge' : 'window',
        autoEdge: false, edgeSide: null, sec: { min: [bx.min[0], bx.min[1]], max: [bx.max[0], bx.max[1]] }, env, rect, r, group: null, cut: false,
        blocked: null, top, stickOut, pressDepth, covered: cover ? cover.name : null, want, userStyle: ov.style === 'edge' || ov.style === 'window' ? ov.style : null });
    }
  }
  // Birleşme: aynı plakada aradaki et (dikdörtgenler arası uzaklık) minBridge'den azsa
  const rectGap = (a, b) => Math.hypot(Math.max(0, a.min[0] - b.max[0], b.min[0] - a.max[0]), Math.max(0, a.min[1] - b.max[1], b.min[1] - a.max[1]));
  const faceGroups = [];
  for (const plate of ['lid', 'base']) {
    const groups = facePorts.filter((fp) => fp.part === plate && fp.want)
      .map((fp) => ({ part: plate, min: [...fp.rect.min], max: [...fp.rect.max], r: fp.r, ports: [fp] }));
    for (let merged = true; merged;) {
      merged = false;
      for (let i = 0; i < groups.length && !merged; i++) {
        for (let j = i + 1; j < groups.length && !merged; j++) {
          if (rectGap(groups[i], groups[j]) >= minBridge - 1e-9) continue;
          const a = groups[i];
          const g2 = groups[j];
          a.min = [Math.min(a.min[0], g2.min[0]), Math.min(a.min[1], g2.min[1])];
          a.max = [Math.max(a.max[0], g2.max[0]), Math.max(a.max[1], g2.max[1])];
          a.r = Math.min(a.r, g2.r);
          a.ports.push(...g2.ports);
          groups.splice(j, 1);
          merged = true;
        }
      }
    }
    faceGroups.push(...groups);
  }
  // Kenar eti ve kesim kutusu (cut: kenara açıkta dış kenarın 1 mm ötesine uzar). thin: kesimden sonra ince kalan kenarlar
  const plateLim = seal ? { min: [cav.min[0], cav.min[1]], max: [cav.max[0], cav.max[1]] }
    : { min: [cav.min[0] - wall, cav.min[1] - wall], max: [cav.max[0] + wall, cav.max[1] + wall] };
  faceGroups.forEach((g, gi) => {
    const userStyle = g.ports.map((fp) => fp.userStyle).find(Boolean) || null;
    const webs = { '-X': g.min[0] - plateLim.min[0], '+X': plateLim.max[0] - g.max[0], '-Y': g.min[1] - plateLim.min[1], '+Y': plateLim.max[1] - g.max[1] };
    const thinAll = PORT_SIDES.filter((s) => webs[s] < minBridge - 1e-9).sort((a, b) => webs[a] - webs[b]);
    let edge = null;
    let autoEdge = false;
    if (!seal && userStyle === 'edge') edge = PORT_SIDES.reduce((a, s) => (webs[s] < webs[a] ? s : a));
    else if (!seal && !userStyle && thinAll.length) { edge = thinAll[0]; autoEdge = true; }
    const cut = { min: [...g.min], max: [...g.max] };
    if (edge) {
      const k = edge[1] === 'X' ? 0 : 1;
      if (edge[0] === '-') cut.min[k] = cav.min[k] - wall - 1;
      else cut.max[k] = cav.max[k] + wall + 1;
    }
    Object.assign(g, { id: gi, webs, edge, autoEdge, userStyle, cut, thin: thinAll.filter((s) => s !== edge), blocked: null });
    for (const fp of g.ports) Object.assign(fp, { group: gi, style: edge ? 'edge' : 'window', autoEdge, edgeSide: edge });
  });

  // --- Kapak dili çubukları ---
  // Bileşen engeli: dil, altındaki en yüksek bileşenin LIP_COMPONENT_GAP üstünde biter (tüm kenar kısalır ya da kalkar).
  // Fiş yolu engeli: duvara ulaşmayan (geri çekilmiş ya da yakın) açık bir konnektörün ön yüzüyle iç duvar arasındaki koridor
  // (açıklık genişliği × konnektör ön yüzü → iç duvar × açıklık yüksekliği) fişin ve kablonun yoludur; tam boy dil bu
  // koridora sarkarsa açıklığı içeriden kapatır. Duvardan geçen konnektörde fiş yolu konnektörün kendisidir (bileşen engeli).
  // Bu koridorlar için iki seçenek karşılaştırılır: (a) dil açıklığın önünde bölünür (açıklık ± LIP_COMPONENT_GAP),
  // parçalar kenardaki diğer bileşenlere göre kısalır; (b) bölünmez, tüm kenar fiş yolunun da üstünde biter. Dil alanı
  // (boy × derinlik) büyük olan seçilir; LIP_MIN_LENGTH'ten kısa parça üretilmez.
  const lipBars = [];
  const lipRemoved = [];
  const lipShortened = [];
  const lipSplit = [];
  const lipAx = (side) => (side[1] === 'X' ? 1 : 0); // dilin boyu boyunca eksen
  for (const s of sideRects) {
    const ax = lipAx(s.side);
    const nx = 1 - ax;
    const len = s.max[ax] - s.min[ax];
    if (len < LIP_MIN_LENGTH) continue;
    // Fiş yolu koridorları: dilin dikdörtgeniyle normal yönde kesişen ve tam boy dile sarkan açık, duvara ulaşmayan portlar
    // CNC kapakta dil parçaları arasındaki boşluk kapak frezesiyle açılır: en az takım çapı kadar geniş olur
    const gapMin = lr.process === 'cnc' ? toolL + 0.1 : 0;
    const paths = openPorts.filter((pt) => !pt.crossing && pt.side === s.side && Number.isFinite(pt.front)).map((pt) => {
      const nLo = Math.min(pt.front, pt.inner);
      const nHi = Math.max(pt.front, pt.inner);
      const grow = Math.max(0, (gapMin - (pt.a1 - pt.a0 + 2 * LIP_COMPONENT_GAP)) / 2);
      return { name: pt.name, partId: pt.partId, a0: pt.a0 - LIP_COMPONENT_GAP - grow, a1: pt.a1 + LIP_COMPONENT_GAP + grow, top: pt.pathTop + LIP_COMPONENT_GAP, nLo, nHi };
    }).filter((q) => q.nHi > s.min[nx] && q.nLo < s.max[nx] && q.a1 > s.min[ax] && q.a0 < s.max[ax] && q.top > cavTop - lr.lid_lip_depth + 1e-6);
    // Bileşen engeli verilen boy aralıklarındaki dil için: en yüksek bileşen üstü
    const obstacleTop = (ranges) => {
      let topZ = -Infinity;
      let who = null;
      for (const rg of ranges) {
        const rect = { min: [...s.min], max: [...s.max] };
        rect.min[ax] = rg[0]; rect.max[ax] = rg[1];
        for (const o of [...obstacles, ...boardObstacles]) {
          if (overlaps2D(o.box, rect, LIP_COMPONENT_GAP) && o.box.max[2] > topZ) { topZ = o.box.max[2]; who = o.name; }
        }
      }
      return { topZ, who };
    };
    // extraTop: fiş yolunun üstü (LIP_COMPONENT_GAP dahil); bileşen üstüne pay burada eklenir
    const plan = (ranges, extraTop, extraWho) => {
      const ob = obstacleTop(ranges);
      const obTop = ob.topZ + LIP_COMPONENT_GAP;
      const byPath = extraTop > obTop;
      const topZ = byPath ? extraTop : obTop;
      const who = byPath ? extraWho : ob.who;
      const allowed = cavTop - (Number.isFinite(topZ) ? topZ : -Infinity);
      const depth = Math.min(lr.lid_lip_depth, allowed);
      const total = ranges.reduce((acc, rg) => acc + rg[1] - rg[0], 0);
      return { ranges, depth, who, allowed, area: depth >= lr.lid_lip_min_depth - 1e-9 ? total * depth : 0 };
    };
    // Kenar boss'larının önünde dil hep bölünür: boss ± (R_b + 0,4) (köşe boss'unda 2·R_b + 0,4 ile aynı pay; CNC'de en az
    // freze çapı kadar boşluk)
    const bossHalf = cplan ? Math.max(cplan.Rb + 0.4, gapMin / 2) : 0;
    let baseRanges = [[s.min[ax], s.max[ax]]];
    for (const q of edgeSpots) {
      if (q.side !== s.side) continue;
      baseRanges = baseRanges.flatMap(([u0, u1]) => (q.a + bossHalf <= u0 || q.a - bossHalf >= u1 ? [[u0, u1]]
        : [[u0, Math.min(u1, q.a - bossHalf)], [Math.max(u0, q.a + bossHalf), u1]]));
    }
    // V2.18: kapak açıklığının (kesim kutusu dil şeridine giriyorsa) önünde dil hep bölünür: açıklık ± LIP_COMPONENT_GAP;
    // CNC'de boşluk en az kapak frezesi çapı. Çakışmadan açılmayacak açıklık da böler (çakışma vidalardan sonra bulunur)
    for (const g of faceGroups) {
      if (g.part !== 'lid' || !(g.cut.max[nx] > s.min[nx] && g.cut.min[nx] < s.max[nx])) continue;
      const grow = Math.max(0, (gapMin - (g.cut.max[ax] - g.cut.min[ax] + 2 * LIP_COMPONENT_GAP)) / 2);
      const a0 = g.cut.min[ax] - LIP_COMPONENT_GAP - grow;
      const a1 = g.cut.max[ax] + LIP_COMPONENT_GAP + grow;
      baseRanges = baseRanges.flatMap(([u0, u1]) => (a1 <= u0 || a0 >= u1 ? [[u0, u1]] : [[u0, Math.min(u1, a0)], [Math.max(u0, a1), u1]]));
    }
    baseRanges = baseRanges.filter(([u0, u1]) => u1 - u0 >= LIP_MIN_LENGTH - 1e-9);
    if (!baseRanges.length) continue;
    // (b) bölünmeden: fiş yolları da engel (koridor üstü zaten LIP_COMPONENT_GAP içerir)
    const pathTop = paths.length ? Math.max(...paths.map((q) => q.top)) : -Infinity;
    const pathWho = paths.length ? `${paths.find((q) => q.top === pathTop).name} açıklığının fiş yolu` : null;
    const whole = plan(baseRanges, pathTop, pathWho);
    let best = whole;
    let split = null;
    if (paths.length) {
      // (a) açıklıkların önünde bölünmüş: koridor aralıkları kenardan çıkarılır
      let ranges = baseRanges;
      for (const q of paths) {
        ranges = ranges.flatMap(([u0, u1]) => (q.a1 <= u0 || q.a0 >= u1 ? [[u0, u1]] : [[u0, Math.min(u1, q.a0)], [Math.max(u0, q.a1), u1]]));
      }
      ranges = ranges.filter(([u0, u1]) => u1 - u0 >= LIP_MIN_LENGTH - 1e-9);
      if (ranges.length) {
        const cand = plan(ranges, -Infinity, null);
        if (cand.area > whole.area + 1e-6) { best = cand; split = paths; }
      }
    }
    if (best.depth >= lr.lid_lip_min_depth - 1e-9) {
      for (const [u0, u1] of best.ranges) {
        const min = [s.min[0], s.min[1], cavTop - best.depth];
        const max = [s.max[0], s.max[1], cavTop];
        min[ax] = u0; max[ax] = u1;
        lipBars.push({ side: s.side, min, max, depth: best.depth });
      }
      if (best.depth < lr.lid_lip_depth - 1e-6) lipShortened.push({ side: s.side, depth: best.depth, who: best.who, path: best.who === pathWho && !!pathWho });
      if (split) lipSplit.push({ side: s.side, names: [...new Set(split.map((q) => q.name))], partId: split[0].partId, pieces: best.ranges.length });
    } else {
      lipRemoved.push({ side: s.side, who: best.who, allowed: best.allowed, path: best.who === pathWho && !!pathWho });
    }
  }
  // V2.12: kapak dili çentik dolgu diliyle birleşir (FDM'de olduğu gibi kalır). Enjeksiyonda dil, dolgu dilinin arkasında
  // kesilir: birleşim komşu etin %40–60'ını aşan kalın kesit olurdu (K1); uçlarda lipT kadar bindirme kalır. CNC'de dil ile
  // dolgu dili arasındaki dikey iç köşe keskin işlenemez (freze yarıçapı kalır, gövdedeki çentik kenarına çarpar): dil,
  // dolgu dilinin iki yanında kapak frezesi çapı + 0,2 mm açılır (geçme kancası kolu gibi, snap.js gapL). Dokunulmayan
  // çubuk aynı nesne olarak döner.
  let lipCutBehindTabs = null; // 'injection' | 'cnc' | null: kapak dili gerçekten kesildiyse süreç
  const tabLipOverlap = lr.process === 'injection' ? lipT : lr.process === 'cnc' ? -(toolL + 0.2) : null;
  if (tabLipOverlap !== null && notchTabs.length) {
    const trimmed = trimLipBehindTabs(lipBars, notchTabs, { overlap: tabLipOverlap, minLen: LIP_MIN_LENGTH });
    if (trimmed.length !== lipBars.length || trimmed.some((b, i) => b !== lipBars[i])) lipCutBehindTabs = lr.process;
    lipBars.splice(0, lipBars.length, ...trimmed);
  }

  // --- Bağlantı (M2): montaj deliklerinden standoff, kapak borusu ve vidalar ---
  const fasteners = options.fasteners;
  const lidMode = options.lidMode || 'screw';
  // Toolbox seçimi: vida tipi (ISO), boyut ve boy ('auto' = hesapla)
  const spec = { type: 'iso7045', size: 'auto', length: 'auto', ...(options.screwSpec || {}) };
  const ttype = (options.toolbox?.types || []).find((t) => t.id === spec.type) || null;
  const tapping = isTapping(ttype);
  // Yıldız izi (H Phillips / Z Pozidriv): tipte izinli değilse tipin varsayılanı
  const recess = resolveRecess(ttype, spec.recess);
  // Bombeli havşa (ISO 7047, ISO 7051): bombe f oturma düzleminden yukarı çıkar, boya dahil değildir
  const raised = !!ttype?.raised;
  // Gövde tarafı (Toolbox › dişli burçlar): 'auto' = kural dosyası, 'none' = doğrudan kılavuz, ya da burç tipi.
  // Sac vidası dişini plastikte kendisi açar: süreçten ve burç seçiminden bağımsız olarak gövdede ön delik.
  const insertTypes = options.toolbox?.inserts || [];
  const ispec = { type: 'auto', variant: 'auto', nut: 'iso4032', standoff: 'hex-ff', standoffMat: 'auto', ...(options.insertSpec || {}) };
  const ruleMethod = rules.fastening || 'insert';
  let method;
  let itype = null;
  // Somun cebi (ISO › Somunlar) ve hazır aralayıcı (DIN · üretici › Aralayıcılar)
  const ntype = ispec.type === 'nut' ? (options.toolbox?.nuts || []).find((x) => x.id === ispec.nut) || (options.toolbox?.nuts || [])[0] || null : null;
  const sotype = ispec.type === 'standoff' ? (options.toolbox?.standoffs || []).find((x) => x.id === ispec.standoff) || (options.toolbox?.standoffs || [])[0] || null : null;
  if (tapping) method = 'self_tap';
  else if (ispec.type === 'auto') method = ruleMethod;
  else if (ispec.type === 'none') method = 'tapped';
  else if (ispec.type === 'nut' && ntype) method = 'nut';
  else if (ispec.type === 'standoff' && sotype) method = 'standoff';
  else {
    itype = insertTypes.find((t) => t.id === ispec.type) || null;
    method = itype ? (itype.kind === 'helicoil' ? 'helicoil' : 'insert') : ruleMethod;
  }
  if (!itype && (method === 'insert' || method === 'helicoil')) {
    itype = insertTypes.find((t) => t.kind === (method === 'helicoil' ? 'helicoil' : 'heatset')) || null;
  }
  const table = screwTable(fasteners, ttype).map((r) => adjustScrewRow(r, tol, fitSel.screw));
  // Kapaktaki geçiş delikleri kapak malzemesinin delik telafisiyle (ISO 273 serisi aynı)
  const lidClr = (s) => (mixedLid ? Math.round((s.clearance - (tol.hole_comp || 0) + (lidTol.hole_comp || 0)) * 100) / 100 : s.clearance);
  const mountHoles = (analysis.holes || []).map((h, i) => ({ ...h, index: i })).filter((h) => h.mount);
  const usedHoles = options.selectedHoles ? mountHoles.filter((h) => options.selectedHoles.has(h.index)) : mountHoles;
  const standoffs = [];
  // Tüm standoff delik çapları (yalnızca ilk eleman değil): "4 / 3,2"
  const holeDiaList = () => [...new Set(standoffs.map((s) => f(s.holeD)))].join(' / ') || '–';
  const lidTubes = [];
  const cornerBosses = [];
  const lidHoles = [];
  let cornerInfo = null;
  const screws = [];
  const fastenChecks = [];
  const lengthIssues = new Map(); // aynı vida boyu sorunu tüm deliklerde tek satır
  const depthIssues = new Map(); // aynı derinlik sorunu tüm deliklerde tek satır
  const at = (h) => `(${f(h.x)}; ${f(h.y)})`;
  const available = p.standoffHeight + floor - MIN_FLOOR_UNDER_HOLE;
  // Kapak borusu çıkma açısı (yalnız enjeksiyon kapağı; tüm borular kart üstü + 0,1 mm'den ağıza aynı boydadır):
  // katı modeldeki açıyla aynı (treat.js lidTubeDraft). tubeGrowAt(z): z yüksekliğinde boru yarıçapının anma değerine eki.
  const tubeZ0 = b.top + TUBE_GAP;
  const tubeDraftDeg = lr.process === 'injection' && cavTop - tubeZ0 > 0 ? lidTubeDraft(lidT, cavTop - tubeZ0, lr.draft_angle_min) : 0;
  const tubeGrowAt = (z) => (tubeDraftDeg > 0 ? Math.max(0, Math.min(z, cavTop) - tubeZ0) * Math.tan((tubeDraftDeg * Math.PI) / 180) : 0);

  const typeSizes = ttype ? Object.keys(ttype.sizes) : null;
  const countersunk = !!ttype && ttype.head === 'countersunk';
  const specIssues = new Map();
  // Aynı metinli bağlantı notu tüm deliklerde tek satır (rule: katalog kimliği, meta: sayısal karşılaştırma)
  const noteSpec = (level, text, fix = null, rule = null, meta = null) => {
    if (!specIssues.has(text)) specIssues.set(text, { level, text, fix, rule, ...(meta || {}) });
  };
  let fastenInfo = null;
  // Malzeme / kaplama, baş altı pulu ve tork modeli (Toolbox)
  const matList = options.toolbox?.materials || [];
  const tmodel = { nu: 0.9, plastic_safety: 2, metal_safety: 1.25, pcb_bearing_mpa: 100, ...(options.toolbox?.model || {}) };
  const screwMat = resolveScrewMaterial(ttype, spec.material, matList);
  const wtype = !spec.washer || spec.washer === 'none' ? null
    : (options.toolbox?.washers || []).find((w) => w.id === spec.washer) || null;
  if (wtype && countersunk) noteSpec('info', `Havşa başlı vidada baş altı pulu kullanılmaz; ${wtype.code} yok sayıldı.`, null, 'FAS-WASHER');
  // Kombi vida (ISO 10644): pul vidaya takılıdır; ayrıca seçilen baş altı pulu kullanılmaz
  const combi = !!ttype?.combi;
  const combi0 = combi ? combiWasher(ttype, Object.keys(ttype.sizes)[0]) : null;
  const combiType = combi0?.type || null;
  if (wtype && combi) noteSpec('info', `${ttype.code} kombi vidasında düz pul (ISO 10673 tip N) vidaya takılıdır; ayrıca seçilen ${wtype.code} yok sayıldı.`, null, 'FAS-WASHER');
  const useWasher = wtype && !countersunk && !combi ? wtype : null;
  const washerMat = useWasher ? resolveWasherMaterial(useWasher, spec.washerMaterial, screwMat, matList) : null;
  const combiMat = combiType ? resolveWasherMaterial(combiType, 'match', screwMat, matList) : null;
  const torqueOf = []; // her vida için tork özeti

  if (fasteners) {
    for (const h of usedHoles) {
      let s;
      if (spec.size === 'auto') {
        s = pickScrew(h.d, table, typeSizes);
        if (!s) {
          noteSpec('error', `Ø${f(h.d)} delikten geçen ${ttype ? ttype.code + ' ' : ''}vida boyutu yok; başka bir vida tipi seçilmeli.`, null, 'FAS-SCREW-FIT', { measured: num(h.d), unit: 'mm' });
          continue;
        }
      } else {
        s = table.find((x) => x.size === spec.size);
        if (!s) continue;
        if (ttype && !typeSize(ttype, s.size)) {
          noteSpec('error', `${ttype.code} ${s.size} boyutunda tanımlı değil; listeden başka bir boyut seçilmeli.`, null, 'FAS-TYPE-SIZE');
        }
        if (s.min_pcb_hole > h.d + 1e-6) {
          const fit = pickScrew(h.d, table, typeSizes);
          noteSpec('error', `${s.size} vida Ø${f(h.d)} PCB deliğinden geçmez (en az Ø${f(s.min_pcb_hole)} gerekir).${fit ? ` ${fit.size} seçilebilir.` : ''}`,
            fit ? { key: 'screwSize', value: fit.size, label: `${fit.size} seç` } : null, 'FAS-SCREW-FIT', { measured: num(h.d), limit: num(s.min_pcb_hole), op: '>=', unit: 'mm' });
        }
      }
      const ts = typeSize(ttype, s.size);
      const headD = ts ? ts.dk : s.head_d;
      const headH = ts ? ts.k : s.head_h;
      const lengths = ts ? ts.lengths : fasteners.standard_lengths;
      const cw = combi ? combiWasher(ttype, s.size) : null; // kombi vidanın takılı pulu
      // Gövde tarafı deliği: insert deliği / Helicoil matkabı / kılavuz matkabı / sac vidası ön deliği
      const ins = method === 'insert' || method === 'helicoil' ? insertFor(itype, s.size, ispec, rules) : null;
      let avail = available; // vida ucunun inebileceği derinlik (PCB altından)
      let integral = true; // gövdeyle tek parça boss (hazır aralayıcıda yok)
      let nutGeo = null;
      let soGeo = null;
      let soMat = null;
      let bottomScrew = null;
      // Plastikte sac vidası: en az 2·d diş boyu, boss dış çapı ≥ 2,5 × ön delik
      const engageD = tapping ? Math.max(2, rules.thread_engagement_d) : rules.thread_engagement_d;
      let featureD;
      let required;
      let minEngage;
      if (method === 'insert') {
        // Kör delik = insert boyu + 1 mm (CNC Kitchen): eriyen plastik ve insert ucu için pay
        const L = ins ? ins.v.L : s.insert_length;
        featureD = ins ? ins.v.hole : s.insert_hole;
        required = L + INSERT_HOLE_EXTRA;
        minEngage = 0.7 * L;
      } else if (method === 'helicoil' && ins) {
        // Kör delik: burç boyu + 1·P diş + ~2,5·P kılavuz ucu payı; vida burcun tamamını kavramalı
        featureD = ins.drill;
        required = ins.v.L + 3.5 * ins.P + 0.5;
        minEngage = ins.v.L;
      } else if (method === 'nut' && ntype.sizes[s.size]) {
        // Somun cebi: vida standoff'tan geçer, somunda tutunur. Altıgen somun tabandan cebe, kare somun yandan yuvaya
        const nz = ntype.sizes[s.size];
        const Pn = ts?.P ?? 0.5;
        const pocketS = pocketAf(nz.s, tol); // somun cebi: elle oturan geçme + FDM telafisi
        featureD = s.clearance;
        if (ntype.kind === 'square') {
          const topWall = Math.max(1.2, 2 * Pn);
          const nutTop = b.bottom - topWall;
          const nutBot = nutTop - nz.m - 0.2;
          minEngage = b.bottom - nutBot + Pn;
          required = topWall + nz.m + 0.2 + Pn + 1.0;
          const dx = (cav.min[0] + cav.max[0]) / 2 - h.x;
          const dy = (cav.min[1] + cav.max[1]) / 2 - h.y;
          const axis = Math.abs(dx) >= Math.abs(dy) ? 0 : 1;
          nutGeo = { shape: 'square', s: pocketS, z0: nutBot, z1: nutTop, axis, dir: Math.sign(axis === 0 ? dx : dy) || 1,
            area: nz.s * nz.s - (Math.PI / 4) * s.clearance * s.clearance, nz };
        } else {
          // Cep derinliği vida boyuna göre ayarlanır: somun, vida ucu somundan 1,5·P taşacak yükseklikte durur.
          // En az tutunma = somun üstünde PCB altına 1,2 mm et + somun + 1,5·P; en fazla = uç tabandan 0,8 mm içeride.
          minEngage = 1.2 + nz.m + 1.5 * Pn;
          required = minEngage + 0.3;
          nutGeo = { shape: 'hex', s: pocketS, z0, depth: nz.m + 0.6, nutTop: z0 + nz.m + 0.6, Pn,
            area: 0.866 * nz.s * nz.s - (Math.PI / 4) * s.clearance * s.clearance, nz };
          // CNC: döner takım altıgen cebin köşelerinde R = Ø/2 bırakır. Köşe boşaltması (dogbone) her köşede kenardan 2/√3·r
          // yer; altıgen kenarı s/√3 olduğundan komşu boşaltmalar ancak r ≤ s/4 − 0,02 iken çakışmaz (treat.js nutDogboneR /
          // nutMaxTool: katı modeldeki boşaltma ile aynı sınır). Çok küçük frezede boşaltma modelleme en azı NUT_RELIEF_MIN
          // (0,3 mm) ile modellenir (daha büyük daire de aynı frezeyle işlenir). Boşaltma sığmazsa: freze cebin anahtar ağzından
          // genişse cepte düz kenar kalmaz (yuvarlak delik, somun dönmeye karşı tutulmaz) → hata; değilse somunun R köşeli
          // cebe oturup oturmadığı geometriyle sınanır (hexCornerFit): girişim varsa hata, düz kenar çok kısaysa uyarı, pay
          // varsa bilgi. Öneri: nutMaxTool(s)'yi aşmayan ve kavite derinliğini işleyebilen en büyük standart freze ya da Helicoil.
          if (toolD) {
            const rLim = nutDogboneR(pocketS, Infinity); // s/4 − 0,02
            const dLim = 2 * rLim;
            const stdMax = stdCutterAtMost(nutMaxTool(pocketS));
            const stdTool = stdMax && cncDepthMachinable(cavTop - floorTop, stdMax) ? stdMax : null;
            const tm = { measured: num(toolD), limit: num(dLim), op: '<=', unit: 'mm', cat: 'surec' };
            const limText = `komşu boşaltmalar çakışmasın diye freze yarıçapı en fazla s/4 − 0,02 = ${f(rLim)} mm, yani Ø${f(dLim)} mm`;
            const pocketText = `${ntype.code} ${s.size} altıgen somun cebi (somun SW ${f(nz.s)}, cep anahtar ağzı ${f(pocketS)} mm)`;
            const rRelief = Math.max(toolD / 2, NUT_RELIEF_MIN);
            if (rRelief > rLim + 1e-6) {
              const eN = Number.isFinite(nz.e) ? nz.e : 1.093 * nz.s; // ISO 4032 e_min ≈ 1,09·s
              const tFix = stdTool ? toolFix(stdTool) : null;
              const toolText = stdTool ? `Ø${f(stdTool)} mm ya da daha küçük frezeyle` : 'daha küçük frezeyle';
              const heli = { key: 'insertType', value: 'helicoil-fr', label: 'Helicoil seç' };
              const flat = (pocketS - toolD) / Math.sqrt(3); // köşeleri R = Ø/2 yuvarlak cebin düz kenar boyu
              if (flat <= 1e-6) {
                noteSpec('error', `${pocketText}: Ø${f(toolD)} freze cebin anahtar ağzından geniş; altıgen cep bu frezeyle işlenemez, açılsa da cep yuvarlak delik olur ve somun dönmeye karşı tutulmaz (vida sıkılamaz). Cep ${toolText} işlenmeli ya da somun cebi yerine Helicoil seçilmeli.`,
                  heli, 'CNC-NUT-POCKET-TOOL', { ...tm, fixes: tFix ? [heli, tFix] : [heli] });
              } else {
                const gap = hexCornerFit(pocketS, toolD / 2, nz.s, eN);
                const head = `${pocketText}: Ø${f(toolD)} frezeyle köşe boşaltması (dogbone) sığmaz (${limText} olmalı), köşelerde R${f(toolD / 2)} kalır`;
                if (gap < -1e-4) {
                  noteSpec('error', `${head}; somunun köşeleri (e ${f(eN)} mm) bu yuvarlak köşelere ${nf.format(Math.round(-gap * 1000) / 1000)} mm girişim yapar ve somun cebe oturmaz. Köşeler ${toolText} boşaltılmalı ya da somun cebi yerine Helicoil seçilmeli.`,
                    heli, 'CNC-NUT-POCKET-TOOL', { ...tm, fixes: tFix ? [heli, tFix] : [heli] });
                } else if (flat < NUT_MIN_FLAT - 1e-6) {
                  noteSpec('warn', `${head}; somun yuvarlak köşelere ${nf.format(Math.round(gap * 1000) / 1000)} mm payla sığar ama cep kenarlarında yalnızca ${f(flat)} mm düz kısım kalır (en az ${f(NUT_MIN_FLAT)} mm): somun dönmeye karşı zayıf tutulur. Köşeler ${toolText} boşaltılmalı ya da Helicoil seçilmeli.`,
                    heli, 'CNC-NUT-POCKET-TOOL', { ...tm, fixes: tFix ? [heli, tFix] : [heli] });
                } else {
                  noteSpec('info', `${head}; somunun köşeleri (e ${f(eN)} mm) yuvarlak köşelere ${nf.format(Math.round(gap * 1000) / 1000)} mm payla sığar, cep kenarlarında ${f(flat)} mm düz kısım kalır: somun oturur ve dönmeye karşı tutulur. Köşe boşaltması için ${toolText.replace(/yla$/, '')} gerekir.`,
                    null, 'CNC-NUT-POCKET-TOOL', tm);
                }
              }
            } else {
              const minNote = rRelief > toolD / 2 + 1e-6 ? ` (Ø${f(toolD)} frezeyle; R${f(NUT_RELIEF_MIN)} modellenen en küçük boşaltma, aynı frezeyle işlenir)` : '';
              noteSpec('ok', `${pocketText}: köşeler R${f(rRelief)} boşaltmayla işlenir${minNote || ` (Ø${f(toolD)} freze)`}; ${limText}; somun köşelere oturur.`,
                null, 'CNC-NUT-POCKET-TOOL', tm);
            }
          }
        }
      } else if (method === 'standoff' && sotype.sizes[s.size]) {
        // Hazır aralayıcı: gövdede boss yok; aralayıcı tabana alttan vida (dişi-dişi) ya da somunla (erkek-dişi) bağlanır
        const sz = sotype.sizes[s.size];
        integral = false;
        const Ls = p.standoffHeight;
        if (!sz.lengths.some((x) => Math.abs(x - Ls) < 0.05)) {
          const next = sz.lengths.find((x) => x >= Ls - 1e-6) ?? sz.lengths[sz.lengths.length - 1];
          noteSpec('error', `Hazır aralayıcı boyu = PCB altı yükseklik (${f(Ls)} mm) standart değil; ${next} mm aralayıcı için PCB altı yükseklik ${next} mm yapılmalı.`,
            { key: 'standoffHeight', value: next, label: `${next} mm uygula` }, 'FAS-STANDOFF');
        }
        soMat = resolveScrewMaterial(sotype, ispec.standoffMat, matList);
        featureD = s.clearance;
        required = 0;
        if (sotype.ends === 'ff') {
          // Alttan vida: üst ve alt vida aralayıcının yarısını paylaşır
          const half = Ls / 2 - 0.25;
          const gB = floor + (cw ? cw.z.s : 0); // kombi vidada takılı pul da sıkıştırılır
          const minB = Math.min(s.d, half - 0.25);
          const Lb = lengths.find((x) => x - gB >= minB - 1e-9 && x - gB <= half + 1e-9) ?? lengths.find((x) => x - gB >= minB - 1e-9) ?? null;
          const eB = Lb !== null ? Math.min(half, Lb - gB) : half;
          if (Lb === null || Lb - gB > half + 1e-9) noteSpec('warn', `${s.size} alttan vida için ${f(Ls)} mm aralayıcıda uygun standart boy yok; daha uzun aralayıcı seçilmeli.`, null, 'FAS-STANDOFF');
          bottomScrew = { L: Lb, eng: eB };
          avail = Ls - eB - 0.2;
          minEngage = Math.max(0.6 * s.d, Math.min(s.d, avail - 0.3));
          if (avail - 0.3 < 0.8 * s.d) noteSpec('info', `${f(Ls)} mm aralayıcıda üst ve alt vida yalnızca ~${f(Math.max(0, avail - 0.3))} mm tutunur (< 0,8·d); daha uzun aralayıcı önerilir.`, null, 'FAS-STANDOFF', { measured: num(Math.max(0, avail - 0.3)), limit: num(0.8 * s.d), op: '>=', unit: 'mm' });
        } else {
          const fd = Math.max(2.5, Math.round(0.65 * Ls * 10) / 10);
          avail = fd + 0.3;
          minEngage = Math.min(s.d, fd - 0.2);
          const nutM = (options.toolbox?.nuts || []).find((x) => x.id === 'iso4032')?.sizes[s.size]?.m ?? 0.8 * s.d;
          const Pn = ts?.P ?? 0.5;
          if (sz.male < floor + nutM + Pn - 1e-9) {
            noteSpec('warn', `Erkek-dişi aralayıcının ${sz.male} mm erkek dişi, ${f(floor)} mm taban + ${f(nutM)} mm somunu geçmiyor; dişi-dişi aralayıcı + alttan vida seçilmeli.`,
              { key: 'standoffType', value: 'hex-ff', label: 'Dişi-dişi seç' }, 'FAS-STANDOFF', { measured: num(sz.male), limit: num(floor + nutM + Pn), op: '>=', unit: 'mm' });
          }
        }
        soGeo = { sw: sz.sw, L: Ls, ends: sotype.ends, male: sz.male || 0 };
      } else {
        featureD = method === 'self_tap' ? s.selftap_pilot : s.tap_drill;
        // Kılavuzlu kör delik: diş boyu + matkap ucu payı (Xometry, NASA JSC-67701); sac vidasında uç payı 0,5 mm
        required = engageD * s.d + (usesTapOverrun(method, ins) ? tapOverrun(s.d, pitchOf(ts, s.d)) : 0.5);
        minEngage = engageD * s.d;
        if (method === 'helicoil') noteSpec('warn', `${s.size} için Helicoil verisi yok; doğrudan kılavuz olarak hesaplandı.`, null, 'FAS-DATA');
        if (method === 'nut') noteSpec('error', `${ntype.code} ${s.size} boyutunda yok; başka somun ya da vida boyutu seçilmeli.`, null, 'FAS-DATA');
        if (method === 'standoff') noteSpec('error', `${sotype.name} ${s.size} boyutunda yok (yalnızca ${Object.keys(sotype.sizes).join(', ')}).`, null, 'FAS-DATA');
      }
      let od = Math.max(rules.boss_min_diameter, featureD + 2 * rules.boss_outer_wall);
      if (method === 'self_tap') od = Math.max(od, 2.2 * s.d, tapping ? 2.5 * featureD : 0);
      if (method === 'insert' && ins) od = Math.max(od, ins.v.d1 + 2 * ins.v.wall);
      if (method === 'helicoil' && ins) od = Math.max(od, ins.dhc + 2 * rules.boss_outer_wall);
      if (nutGeo) od = Math.max(od, nutGeo.nz.e + (nutGeo.s - nutGeo.nz.s) + 2 * 1.2);
      if (soGeo) od = soGeo.sw * 1.155;

      if (avail < required - 1e-6) {
        const need = Math.ceil((required - floor + MIN_FLOOR_UNDER_HOLE) * 10) / 10;
        // Kural: ısıyla gömülen insert (FDM) / kılavuzlu kör delik (CNC) / genel vida derinliği
        const rule = depthRuleOf(method, ins, rules.process);
        const why = method === 'insert' ? ` (insert boyu + ${f(INSERT_HOLE_EXTRA)} mm)`
          : usesTapOverrun(method, ins) ? ` (diş ${f(engageD * s.d)} + matkap ucu payı ${f(tapOverrun(s.d, pitchOf(ts, s.d)))} mm)` : '';
        const text = `${s.size} ${METHOD_TEXT[method]} için ${f(required)} mm kör delik derinliği gerekir${why}; PCB altı yükseklik + taban ${f(avail)} mm veriyor.`;
        if (!depthIssues.has(text)) {
          depthIssues.set(text, { count: 0, where: at(h), text, rule, measured: num(avail), limit: num(required),
            fix: { key: 'standoffHeight', value: need, label: `${f(need)} mm uygula` } });
        }
        depthIssues.get(text).count++;
      }
      // Kart altındaki engellerden deliğe en yakın olanı (V2.14): sığabilecek en büyük çap, ad ve "Göster" ondan; çakışma koşulu aynı
      let under = null;
      let dUnder = Infinity;
      for (const o of obstacles) {
        if (!(o.box.max[2] > floorTop + 0.01 && o.box.min[2] < b.bottom - 0.01)) continue;
        const dist = distToBoxXY(o.box, h.x, h.y);
        if (dist < dUnder) { dUnder = dist; under = o; }
      }
      if (under && dUnder < od / 2 + FASTENER_OBSTACLE_GAP) {
        // Bu noktaya sığabilecek en büyük boss çapı: kullanıcı küçük aralayıcıya geçebilir ya da deliği bırakabilir
        const dmax = Math.max(0, 2 * (dUnder - FASTENER_OBSTACLE_GAP));
        // Sığan hazır aralayıcı (V2.14): seçili tip bu boyutta varsa o, yoksa boyutu olan ilk tip; altıgenin köşeden köşeye genişliği
        // (sw · 1,155) en büyük çapa sığmalı. Bütün deliklere uygulanır, parça ve alttan vida ekler: yalnız kullanıcıya önerilir
        // (manual; Anında tasarım denemez, dfm/instant.js movesOf)
        const soTypes = options.toolbox?.standoffs || [];
        const soPick = method === 'standoff' ? null : [soTypes.find((x) => x.id === ispec.standoff), ...soTypes].find((x) => x?.sizes?.[s.size]) || null;
        const soSw = soPick ? Number(soPick.sizes[s.size].sw) : NaN;
        const soFit = Number.isFinite(soSw) && soSw * 1.155 <= dmax + 1e-9 ? { id: soPick.id, sw: soSw, e: soSw * 1.155 } : null;
        const off = { key: 'holeOff', value: h.index, label: 'Bu deliği kullanma' };
        const soFix = soFit ? { key: 'standoffType', value: soFit.id, label: `Hazır aralayıcı (${s.size}, anahtar ağzı ${f(soFit.sw)} mm)`, manual: true } : null;
        fastenChecks.push({ level: 'error', text: `Standoff ${at(h)} (Ø${f(od)}), kartın altındaki ${under.name} ile çakışıyor; bu noktada en fazla Ø${f(dmax)} boss sığar. Daha küçük vida/aralayıcı seçilmeli ya da bu delik kullanılmamalı.${soFit ? ` Hazır ${s.size} aralayıcı (köşeden köşeye Ø${f(soFit.e)}) sığar.` : ''}`,
          fix: off, ...(soFix ? { fixes: [off, soFix] } : {}), focus: partIdByName(under.name), rule: 'FAS-COLLIDE',
          measured: num(od), limit: num(dmax), op: '<=', unit: 'mm' });
      }

      // Kapak borusu: deliğin üstündeki sütun boşsa kapaktan PCB'ye iner
      let tube = null;
      if (lidMode === 'screw') {
        const tubeOd = Math.max(lr.boss_min_diameter, lidClr(s) + 2 * lr.boss_outer_wall);
        // Enjeksiyon kapağında boru köke doğru çıkma açısıyla büyür (treat.js lidTubeDraft): engel, kendi üst yüksekliğindeki
        // boru yarıçapıyla sınanır (uçta anma çapı, kökte + boy · tan α)
        const above = obstacles.find((o) => o.box.max[2] > b.top + 0.01 && o.box.min[2] < cavTop &&
          distToBoxXY(o.box, h.x, h.y) < tubeOd / 2 + tubeGrowAt(o.box.max[2]) + FASTENER_OBSTACLE_GAP);
        if (above) {
          fastenChecks.push({ level: 'info', text: `Delik ${at(h)}: üstünde ${above.name} olduğu için kapak borusu yok, yalnızca PCB vidası.`,
            focus: partIdByName(above.name), rule: 'LID-TUBE-NONE', part: 'lid' });
        } else {
          tube = { x: h.x, y: h.y, od: tubeOd, holeD: lidClr(s), z0: b.top + TUBE_GAP, z1: cavTop, length: cavTop - b.top - TUBE_GAP, holeIndex: h.index };
          lidTubes.push(tube);
        }
      }

      // Havşa başlı vida yalnızca kapakta (havşa açılabilen yüzeyde) kullanılabilir
      if (countersunk) {
        if (tube) {
          const dTop = headD + 0.3;
          const depthC = (dTop - lidClr(s)) / 2; // 90° havşa
          tube.countersink = { dTop, depth: depthC };
          const dAtPlateBottom = dTop - 2 * lidT;
          if (dAtPlateBottom > tube.od - 0.8) {
            const needT = Math.ceil(((dTop - tube.od + 0.8) / 2) * 10) / 10;
            noteSpec('error', `${s.size} havşası (Ø${f(dTop)}, derinlik ${f(depthC)} mm) ${f(lidT)} mm kapağı ve boruyu deler; kapak/et kalınlığı en az ${f(needT)} mm olmalı ya da silindir başlı vida seçilmeli.`,
              { key: 'wall', value: needT, label: `${f(needT)} mm uygula` }, 'FAS-CSK', { measured: num(lidT), limit: needT, op: '>=', unit: 'mm', part: 'lid' });
          } else if (depthC > lidT + 1e-6) {
            noteSpec('info', `${s.size} havşası ${f(depthC)} mm derin; ${f(lidT)} mm kapağın altında vida borusunun içinde devam ediyor.`, null, 'FAS-CSK', { part: 'lid' });
          }
          if (raised && ts?.f > 0) {
            // Bombe kapak üstünden çıkar: kapak üstü düz kalmalıysa düz havşa başlı karşılığı önerilir
            const flatAlt = (options.toolbox?.types || []).find((t) => t.id === (tapping ? 'iso7050' : 'iso7046'));
            noteSpec('info', `${ttype.code} ${s.size} bombeli havşa başının bombesi kapak yüzeyinden ${f(ts.f)} mm çıkar (boy bombeyi kapsamaz)` +
              (flatAlt ? `; kapak üstü düz kalmalıysa ${flatAlt.code} (${flatAlt.short.toLocaleLowerCase('tr')}) seçilebilir.` : '.'),
            flatAlt ? { key: 'screwType', value: flatAlt.id, label: `${flatAlt.code} seç` } : null, 'FAS-CSK', { measured: num(ts.f), unit: 'mm', part: 'lid' });
          }
        } else {
          const alt = (options.toolbox?.types || []).find((t) => t.id === ttype.alt);
          noteSpec('error', `${ttype.code} havşa başlı vida yalnızca kapak vidası olarak kullanılabilir; PCB yüzeyine havşa açılamaz.` +
            (alt ? ` Bu delikler için ${alt.code} (${alt.short.toLocaleLowerCase('tr')}) seçilmeli.` : ''),
            alt ? { key: 'screwType', value: alt.id, label: `${alt.code} seç` } : null, 'FAS-CSK');
        }
      }

      // Vida boyu: baş kapak (veya PCB) üstünde, uç standoff deliğinde.
      // Havşa başlıda boy başı da kapsar ve baş kapakla aynı hizada biter: uç yine üst yüz − L'dedir.
      // Baş altı pulu kalınlığı sıkıştırılan boya eklenir (yaylı rondelada ezilmiş kalınlık s)
      // Kombi vidada pul vidaya takılıdır (ISO 10673 tip N): ayrı seçilen pul gibi oturma, boy, tork ve 3B'ye girer
      const wInfo = cw ? cw.type : useWasher;
      const wMat = cw ? combiMat : washerMat;
      const wz = cw ? cw.z : useWasher ? useWasher.sizes[washerSizeFor(s.size)] || null : null;
      if (useWasher && !wz) noteSpec('info', `${useWasher.code} ${washerSizeFor(s.size)} boyutunda yok; bu deliklerde pul kullanılmadı.`, null, 'FAS-DATA');
      const ws = wz ? wz.s : 0;
      // Gömme baş (oyuk): yalnızca kapakta (sandviç vidası); PCB üstüne oyuk açılamaz
      let cbore = null;
      if (spec.headSeat === 'counterbore' && !countersunk) {
        if (tube) {
          cbore = counterboreFor(ts?.dk_actual ?? headD, headH, wz, lidTol.hole_comp);
          tube.counterbore = cbore;
          tube.od = Math.max(tube.od, cbore.d + 1.6);
        } else noteSpec('info', 'Gömme baş yalnızca kapak vidalarına uygulanır; yalnızca PCB vidalarında baş yüzeyde kalır.', null, 'FAS-CBORE');
      }
      const grip = (tube ? zTop - b.bottom : b.thickness) + ws - (cbore ? cbore.depth : 0);
      // Yalnızca PCB vidası: baş/pul kart üstündeki bileşenlere değmemeli
      if (!tube) {
        const headR = (wz ? Math.max(wz.d2, ts?.dk_actual ?? headD) : ts?.dk_actual ?? headD) / 2;
        const hit = obstacles.find((o) => o.box.max[2] > b.top + 0.01 && o.box.min[2] < b.top + ws + headH &&
          distToBoxXY(o.box, h.x, h.y) < headR + 0.2);
        if (hit) {
          // Kombi vidada pul vidaya takılıdır: pulsuz montaj için pulsuz karşılığı (ISO 7045) önerilir
          const plain = cw ? (options.toolbox?.types || []).find((t) => t.id === 'iso7045') : null;
          // Pulsuz vida yoksa ya da yetmezse delik seçimden çıkarılabilir (anında tasarım bu seçeneği de dener)
          const plainFix = plain ? { key: 'screwType', value: plain.id, label: `${plain.code} seç` } : null;
          const offFix = { key: 'holeOff', value: h.index, label: 'Bu deliği kullanma' };
          // Daha küçük boyut: başı (ayrı pul seçildiyse pulu) bileşene değmeyen, delikten geçen ve tipte tanımlı en büyük boyut
          // (boyut tüm deliklere uygulanır; kombi vidada takılı pul boyutla değiştiğinden önerilmez)
          const room = distToBoxXY(hit.box, h.x, h.y) - 0.2;
          const smaller = cw ? null : table
            .filter((x) => x.d < s.d - 1e-9 && x.min_pcb_hole <= h.d + 1e-6 && (!typeSizes || typeSizes.includes(x.size)))
            .map((x) => {
              const t2 = typeSize(ttype, x.size);
              const w2 = useWasher ? useWasher.sizes[washerSizeFor(x.size)] || null : null;
              return { size: x.size, d: x.d, r: Math.max(w2 ? w2.d2 : 0, t2?.dk_actual ?? (t2 ? t2.dk : x.head_d)) / 2 };
            })
            .filter((q) => q.r < room - 1e-9)
            .sort((p, q) => q.d - p.d)[0] || null;
          const sizeFix = smaller ? { key: 'screwSize', value: smaller.size, label: `${smaller.size} seç` } : null;
          fastenChecks.push({ level: 'warn', text: `Delik ${at(h)}: vida başı${wz ? '/pul' : ''} (Ø${f(2 * headR)}) ${hit.name} bileşenine değiyor; ` +
            (cw ? `${ttype.code} vidasının pulu takılıdır, daha küçük başlı ya da pulsuz vida${plain ? ` (${plain.code})` : ''} seçilmeli.` : 'daha küçük başlı vida ya da pulsuz montaj seçilmeli.'),
          fix: plainFix || sizeFix || offFix, ...(plainFix || sizeFix ? { fixes: [plainFix, sizeFix, offFix].filter(Boolean) } : {}), focus: partIdByName(hit.name), rule: 'FAS-HEAD-CLEAR' });
        }
        // Tornavida / anahtar erişimi: başın üstünde (kapak kapanmadan önce) bileşen olmamalı
        const headTopZ = b.top + ws + headH;
        const toolR = Math.max((ts?.dk_actual ?? headD) / 2, 0.6 * s.d) + 0.3;
        const blocker = obstacles.find((o) => o.box.min[2] >= headTopZ - 0.05 && o.box.min[2] < cavTop && distToBoxXY(o.box, h.x, h.y) < toolR);
        if (blocker) {
          fastenChecks.push({ level: 'warn', text: `Delik ${at(h)}: vida başının üstünde ${blocker.name} var; tornavida/anahtar erişemez. Vida bileşen takılmadan önce sıkılmalı ya da delik seçimden çıkarılmalı.`,
            fix: { key: 'holeOff', value: h.index, label: 'Bu deliği kullanma' }, focus: partIdByName(blocker.name), rule: 'FAS-TOOL-ACCESS' });
        }
      }
      if (!fastenInfo || (tube && !fastenInfo.lidScrew)) {
        fastenInfo = { grip, available: avail, method, size: s.size, lidScrew: !!tube, minEngage, lengths, floor, required,
          insert: ins ? { type: itype.id, kind: itype.kind, variant: ins.v.id, L: ins.v.L } : null };
      }
      // Seçilen boy kapak vidalarına uygulanır; kapak borusu olmayan (yalnızca PCB) deliklerde boy otomatik kalır
      const explicitLength = spec.length !== 'auto' && (tube || lidMode !== 'screw');
      if (spec.length !== 'auto' && !explicitLength) {
        noteSpec('info', 'Seçilen vida boyu kapak vidalarına uygulandı; üstü dolu (yalnızca PCB) deliklerde boy otomatik seçildi.', null, 'FAS-LENGTH');
      }
      let len;
      if (!explicitLength) {
        len = pickLength(lengths, grip, avail, minEngage);
      } else {
        const L = Number(spec.length);
        const st = lengthStatus({ grip, available: avail, minEngage }, L);
        len = { L, engagement: st.engagement, ok: st.status === 'ok', next: null };
        if (st.status === 'long') {
          // Seçilen vida korunur: standoff yükseltilerek delik derinleştirilir (otomatik parametrede uygulanır)
          const shorter = [...lengths].reverse().find((x) => x - grip <= avail - 0.3 && x - grip >= minEngage);
          const needStandoff = Math.ceil((L - grip + 0.3 - floor + MIN_FLOOR_UNDER_HOLE) * 10) / 10;
          noteSpec('error', `${s.size}×${L} vida standoff deliğinin dibine dayanır (bu tasarımda en fazla ${f(grip + avail - 0.3)} mm). ` +
            `PCB altı yükseklik ${f(needStandoff)} mm yapılırsa sığar${shorter ? `; ya da ${s.size}×${shorter} seçilmeli` : ''}.`,
            { key: 'standoffHeight', value: needStandoff, label: `${f(needStandoff)} mm uygula` }, 'FAS-LENGTH',
            { measured: num(L), limit: num(grip + avail - 0.3), op: '<=', unit: 'mm' });
        } else if (st.status === 'short') {
          const longer = lengths.find((x) => x - grip >= minEngage && x - grip <= avail - 0.3);
          noteSpec('warn', st.engagement <= 1e-9
            ? `${s.size}×${L} vida dişli bölgeye ulaşmıyor: ${tube ? 'kapak + kart' : 'kart'} ${f(grip)} mm, en az ${f(grip + minEngage)} mm boy gerekir.`
            : `${s.size}×${L} vida yalnızca ${f(st.engagement)} mm tutunur (en az ${f(minEngage)} mm önerilir).`,
            longer ? { key: 'screwLength', value: longer, label: `${s.size}×${longer} seç` } : null, 'FAS-LENGTH',
            { measured: num(Math.max(0, st.engagement)), limit: num(minEngage), op: '>=', unit: 'mm' });
        }
      }
      const depth = method === 'nut' && nutGeo ? b.bottom - z0 + 0.5 : method === 'standoff' && soGeo ? floor + 0.5
        : Math.min(avail, Math.max(required, (len.L ? len.L - grip : 0) + 0.5));
      if (!explicitLength && !len.ok) {
        const needAvail = len.next !== null ? len.next - grip + 0.3 : null;
        let needStandoff = needAvail !== null ? Math.ceil((needAvail - floor + MIN_FLOOR_UNDER_HOLE) * 10) / 10 : null;
        if (soGeo && needAvail !== null) {
          // Hazır aralayıcı: bir sonraki standart boy (dişi derinliği / alt vidayla paylaşım buna göre)
          const series = sotype.sizes[s.size].lengths;
          const availFor = (Ls) => (soGeo.ends === 'ff' ? Ls - (bottomScrew?.eng ?? Ls / 2) - 0.2 : Math.max(2.5, 0.65 * Ls) + 0.3);
          needStandoff = series.find((Ls) => Ls > soGeo.L + 1e-6 && availFor(Ls) >= needAvail - 1e-6) ?? null;
        }
        // Daha uzun standart boy yoksa ve vida kapak borusundan geçiyorsa: kapak köşe vidalarıyla bağlanır, kart kendi kısa
        // vidasıyla tutulur (kapak + kart yığını kalkar)
        const cornerAlt = needStandoff === null && tube && lidMode === 'screw';
        const text = (!len.L ? `${s.size} için uygun standart boy yok.`
          : len.engagement <= 1e-9 ? `${s.size}×${len.L} vida dişli bölgeye ulaşmıyor (${tube ? 'kapak + kart' : 'kart'} ${f(grip)} mm; en az ${f(minEngage)} mm tutunma önerilir).`
            : `${s.size}×${len.L} vida yalnızca ${f(len.engagement)} mm tutunur (en az ${f(minEngage)} mm önerilir).`) +
          (needStandoff !== null ? ` PCB altı yüksekliği ${f(needStandoff)} mm yapılırsa ${s.size}×${len.next} tam oturur.`
            : cornerAlt ? ' Daha uzun standart boy yok: kapak köşe vidalarıyla bağlanırsa kart kendi kısa vidasıyla tutulur.' : '');
        const key = text;
        if (!lengthIssues.has(key)) {
          lengthIssues.set(key, {
            count: 0, where: at(h), text, measured: num(Math.max(0, len.engagement ?? 0)), limit: num(minEngage),
            fix: needStandoff !== null ? { key: 'standoffHeight', value: needStandoff, label: `${f(needStandoff)} mm uygula` }
              : cornerAlt ? { key: 'lidMode', value: 'corner', label: 'Köşe vidaları' } : null,
          });
        }
        lengthIssues.get(key).count++;
      }
      // Altıgen somun cebi: seçilen boya göre somun yüksekliği (uç somundan 1,5·P taşar)
      if (nutGeo && nutGeo.shape === 'hex' && len.engagement !== undefined && len.engagement !== null) {
        const tipZ = b.bottom - len.engagement;
        const nutBot = Math.max(z0 + 0.6, tipZ + 1.5 * nutGeo.Pn);
        nutGeo.nutTop = nutBot + nutGeo.nz.m;
        nutGeo.depth = nutGeo.nutTop - z0 + 0.1;
      }
      // Sıkma torku: vida dayanımı, baş/pul altı yüzey basıncı ve gövdede diş/burç sıyırma sınırlarının en küçüğü
      let tqInfo = null;
      if (screwMat && screwMat.rp) {
        const P = ts?.P ?? 0.15 * s.d + 0.05;
        const dw = wz ? wz.d2 : (ts?.dk_actual ?? headD);
        const dh = tube ? lidClr(s) : h.d;
        const tq = screwTorque({ d: s.d, P, rp: screwMat.rp, mu: screwMat.mu, nu: screwMat.nu || tmodel.nu, dw, dh, countersunk });
        const limits = [{ key: 'screw', T: tq.T }];
        const pAllow = tube ? lr.bearing_pressure_mpa : tmodel.pcb_bearing_mpa;
        if (pAllow) {
          const A = (Math.PI / 4) * Math.max(0, dw * dw - dh * dh);
          limits.push({ key: tube ? 'bearing_lid' : 'bearing_pcb', T: (tq.kT * pAllow * A) / 1000 });
        }
        if (method === 'nut' && nutGeo && rules.bearing_pressure_mpa) {
          // Çelik somun dişi güçlü; sınır somunun gövde malzemesine yaptığı baskı
          limits.push({ key: 'nut_bearing', T: (tq.kT * rules.bearing_pressure_mpa * nutGeo.area) / 1000 });
        } else if (method === 'standoff' && soGeo) {
          const Le = Math.max(0, len.engagement ?? 0);
          if (Le > 0) limits.push({ key: 'standoff', T: (tq.kT * 0.6 * (soMat?.rm || 400) * Math.PI * s.d * Le * 0.6 / tmodel.metal_safety) / 1000 });
        } else if (rules.tensile_strength_mpa) {
          const tau = 0.6 * rules.tensile_strength_mpa;
          const S = rules.conductive ? tmodel.metal_safety : tmodel.plastic_safety;
          const Le = Math.max(0, Math.min(len.engagement ?? 0, depth));
          let A = null;
          let key = 'strip';
          if (method === 'insert') { A = Math.PI * (ins ? ins.v.d1 : s.insert_hole) * (ins ? ins.v.L : s.insert_length) * 0.6; key = 'insert'; }
          else if (method === 'helicoil' && ins) { A = Math.PI * ins.dhc * ins.v.L * 0.6; key = 'helicoil'; }
          else if (Le > 0) A = Math.PI * s.d * Le * 0.6;
          if (A) limits.push({ key, T: (tq.kT * (tau * A) / S) / 1000 });
        }
        const lim = limits.reduce((a, c) => (c.T < a.T ? c : a));
        tqInfo = { lid: !!tube, role: tube ? 'sandwich' : 'pcb', T: roundTorque(lim.T), limit: lim.key, limits, preload: (lim.T * 1000) / tq.kT, Tscrew: tq.T };
        torqueOf.push(tqInfo);
      }
      // Helicoil girişinde 90° havşa (Ø yuva dişi dış çapı + 0,1, Böllhoff); burç bilgisi 3B önizleme ve BOM içindir
      let insertInfo = ins ? (itype.kind === 'helicoil'
        ? { kind: 'helicoil', id: ins.v.id, L: ins.v.L, dOut: ins.dhc, dIn: s.d, drill: ins.drill, P: ins.P, csk: ins.dhc + 0.1 }
        : { kind: 'heatset', id: ins.v.id, L: ins.v.L, dOut: ins.v.d1, d2: ins.v.d2, dIn: s.d, hole: ins.v.hole, wall: ins.v.wall, P: ts?.P ?? null }) : null;
      const nutMat = nutGeo ? resolveScrewMaterial(ntype, screwMat?.family === 'stainless' ? 'a2' : screwMat?.family === 'plastic' ? 'pa66' : screwMat?.family === 'brass' ? 'brass' : 'st88zn', matList) : null;
      if (nutGeo) {
        insertInfo = {
          kind: 'nut', id: `${ntype.code} ${s.size}`, type: ntype.id, code: ntype.code, name: ntype.name, shape: nutGeo.shape, locking: !!ntype.locking,
          s: nutGeo.nz.s, pocket: nutGeo.s, e: nutGeo.nz.e, m: nutGeo.nz.m, dIn: s.d, P: ts?.P ?? null,
          zTop: nutGeo.shape === 'hex' ? nutGeo.nutTop : nutGeo.z1, axis: nutGeo.axis, dir: nutGeo.dir,
          material: nutMat ? { id: nutMat.id, tag: nutMat.tag, finish: nutMat.finish } : null,
        };
      }
      let bottom = null;
      if (soGeo) {
        // Alt bağlantı: dişi-dişide alttan vida (aynı tip ve malzeme), erkek-dişide taban altında ISO 4032 somun
        const bNut = (options.toolbox?.nuts || []).find((x) => x.id === 'iso4032');
        const bNutZ = bNut?.sizes[s.size] || null;
        bottom = soGeo.ends === 'ff'
          ? { kind: 'screw', length: bottomScrew?.L ?? null, eng: bottomScrew?.eng ?? null }
          : { kind: 'nut', code: 'ISO 4032', s: bNutZ?.s ?? 1.8 * s.d, e: bNutZ?.e ?? 2 * s.d, m: bNutZ?.m ?? 0.8 * s.d,
            material: (() => { const m = resolveScrewMaterial(bNut, screwMat?.family === 'stainless' ? 'a2' : 'st88zn', matList); return m ? { id: m.id, tag: m.tag, finish: m.finish } : null; })() };
        insertInfo = {
          kind: 'standoff', id: `${s.size} × ${soGeo.L} ${sotype.name.toLocaleLowerCase('tr')}`, type: sotype.id, ends: soGeo.ends,
          sw: soGeo.sw, L: soGeo.L, male: soGeo.male, dIn: s.d, P: ts?.P ?? null, zBottom: floorTop, zTop: b.bottom, zBase: z0,
          material: soMat ? { id: soMat.id, tag: soMat.tag, label: soMat.label, finish: soMat.finish } : null, bottom,
        };
      }
      const bottomCsk = soGeo && soGeo.ends === 'ff' && countersunk ? { dTop: headD + 0.3, depth: (headD + 0.3 - s.clearance) / 2 } : null;
      standoffs.push({
        x: h.x, y: h.y, od, holeD: soGeo && soGeo.ends === 'mf' ? s.d + 0.4 : featureD, depth,
        z0: floorTop, z1: integral ? b.bottom : floorTop, screw: s.size, insert: insertInfo, integral,
        countersink: insertInfo && insertInfo.kind === 'helicoil' ? { dTop: insertInfo.csk, depth: (insertInfo.csk - featureD) / 2 } : null,
        nutPocket: nutGeo ? (nutGeo.shape === 'hex'
          ? { shape: 'hex', s: nutGeo.s, z0: z0 - 0.5, z1: z0 + nutGeo.depth }
          : { shape: 'square', s: nutGeo.s, z0: nutGeo.z0, z1: nutGeo.z1, axis: nutGeo.axis, dir: nutGeo.dir, reach: od / 2 + 1 }) : null,
        bottomCountersink: bottomCsk ? { ...bottomCsk, zBase: z0 } : null,
      });
      screws.push({
        size: s.size, length: len.L, engagement: len.engagement, ok: len.ok, lid: !!tube, x: h.x, y: h.y, role: tube ? 'sandwich' : 'pcb',
        zSeat: tube ? zTop - (cbore ? cbore.depth : 0) : b.top, counterbore: cbore,
        head_d: headD, head_h: headH, head_d_actual: ts?.dk_actual ?? headD, head: ttype ? ttype.head : 'pan', d: s.d, grip,
        ...(raised && ts?.f > 0 ? { head_f: ts.f } : {}), ...(ts?.v > 0 ? { head_v: ts.v } : {}), ...(recess ? { recess } : {}),
        type: ttype ? ttype.id : null, code: ttype ? ttype.code : null, name: ttype ? ttype.name : 'vida',
        driveKind: ttype ? ttype.drive_kind : null, driveText: driveText(ttype, ts, recess),
        driveVal: ts ? ts.drive : null, driveA: ts?.A ?? null, driveM: recessM(ts, recess),
        designation: ttype ? designation(ttype, s.size, len.L, recess) + (screwMat ? ` - ${screwMat.tag}` : '') : null,
        P: ts?.P ?? null, tapping,
        material: screwMat ? { id: screwMat.id, tag: screwMat.tag, label: screwMat.label, finish: screwMat.finish } : null,
        seat: ws,
        washer: wz ? { type: wInfo.id, code: wInfo.code, name: wInfo.name, kind: wInfo.kind, size: washerSizeFor(s.size),
          d1: wz.d1, d2: wz.d2, s: wz.s, teeth: wz.teeth || null, b: wz.b || null,
          material: wMat ? { id: wMat.id, tag: wMat.tag, finish: wMat.finish } : null, ...(cw ? { captive: true, form: cw.z.form } : {}) } : null,
        torque: tqInfo,
      });
    }
    // --- Köşe kapak vidaları: duvara yaslı köşe boss'ları, kapakta geçiş deliği (+ havşa / gömme oyuk) ---
    if (cplan) {
      const cp = cplan;
      const s = cp.s;
      const ts = cp.ts;
      const cSunk = cp.ctype?.head === 'countersunk';
      const cRecess = resolveRecess(cp.ctype, cp.spec.recess);
      const cRaise = cp.ctype?.raised && ts?.f > 0 ? ts.f : 0;
      const cm = resolveScrewMaterial(cp.ctype, cp.spec.material, matList);
      // Kombi köşe vidası: takılı pul; ayrıca seçilen pul yok sayılır (not PCB vidalarındaki gibi)
      const cCombi = combiWasher(cp.ctype, cp.size);
      if (cCombi && cp.spec.washer && cp.spec.washer !== 'none') {
        const wc = (options.toolbox?.washers || []).find((w) => w.id === cp.spec.washer)?.code || cp.spec.washer;
        noteSpec('info', `${cp.ctype.code} kombi vidasında düz pul (ISO 10673 tip N) vidaya takılıdır; köşe vidaları için seçilen ${wc} yok sayıldı.`, null, 'FAS-WASHER');
      }
      const cwt = cCombi ? cCombi.type : cp.spec.washer && cp.spec.washer !== 'none' && !cSunk ? (options.toolbox?.washers || []).find((w) => w.id === cp.spec.washer) || null : null;
      const cwz = cCombi ? cCombi.z : cwt ? cwt.sizes[washerSizeFor(cp.size)] || null : null;
      const cws = cwz ? cwz.s : 0;
      const cwMat = cwz ? resolveWasherMaterial(cwt, cCombi ? 'match' : cp.spec.washerMaterial, cm, matList) : null;
      const headDc = ts ? ts.dk : s.head_d;
      const headHc = ts ? ts.k : s.head_h;
      const headDA = ts?.dk_actual ?? headDc;
      const cb = cp.spec.headSeat === 'counterbore' && !cSunk ? counterboreFor(headDA, headHc, cwz, lidTol.hole_comp) : null;
      const csk = cSunk ? { dTop: headDc + 0.3, depth: (headDc + 0.3 - lidClr(s)) / 2 } : null;
      if (cRaise > 0) {
        noteSpec('info', `Köşe vidası ${cp.ctype.code} ${cp.size} bombeli havşa başının bombesi kapak yüzeyinden ${f(cRaise)} mm çıkar (boy bombeyi kapsamaz).`,
          null, 'FAS-CSK', { measured: num(cRaise), unit: 'mm', part: 'lid' });
      }
      // Kapak kalınlığı oyuğa/havşaya yetmezse kapağın altına boss'a oturan bir yastık eklenir
      const padH = Math.max(0, Math.max(cb ? cb.depth : 0, csk ? csk.depth : 0) + 0.8 - lidT);
      const bossTop = cavTop - padH;
      const grip = lidT + padH + cws - (cb ? cb.depth : 0);
      const availC = bossTop - floorTop + floor - MIN_FLOOR_UNDER_HOLE;
      const lengthsC = ts ? ts.lengths : fasteners.standard_lengths;
      let Lc;
      if (cp.spec.length !== 'auto') Lc = Number(cp.spec.length);
      else {
        Lc = lengthsC.find((L) => L - grip >= cp.fullEngage - 1e-9 && L - grip <= availC - 0.3)
          ?? lengthsC.find((L) => L - grip >= cp.minEngage - 1e-9 && L - grip <= availC - 0.3) ?? null;
      }
      const engC = Lc !== null ? Lc - grip : 0;
      if (Lc === null) noteSpec('warn', `Köşe vidası ${cp.size} için uygun standart boy yok.`, null, 'FAS-CORNER');
      else if (engC > availC - 0.3 + 1e-9) noteSpec('error', `Köşe vidası ${cp.size}×${f(Lc)} boss deliğinin dibine dayanır (en fazla ${f(grip + availC - 0.3)} mm).`, null, 'FAS-CORNER', { measured: num(Lc), limit: num(grip + availC - 0.3), op: '<=', unit: 'mm' });
      else if (engC < cp.minEngage - 1e-9) {
        noteSpec('warn', engC <= 1e-9
          ? `Köşe vidası ${cp.size}×${f(Lc)} dişli bölgeye ulaşmıyor: kapak ${f(grip)} mm, en az ${f(grip + cp.minEngage)} mm boy gerekir.`
          : `Köşe vidası ${cp.size}×${f(Lc)} yalnızca ${f(engC)} mm tutunur (en az ${f(cp.minEngage)} mm).`, null, 'FAS-CORNER',
        { measured: num(Math.max(0, engC)), limit: num(cp.minEngage), op: '>=', unit: 'mm' });
      }
      const depthC = Math.min(availC, Math.max(cp.required, engC + 0.5));
      if (availC < cp.required - 1e-6) {
        // Boss boyu PCB altı yükseklikle uzar (taban aşağı iner)
        const needC = ceil01(p.standoffHeight + cp.required - availC);
        noteSpec('error', `Köşe boss'u ${cp.size} ${METHOD_TEXT[cp.method]} için kısa: ${f(cp.required)} mm delik derinliği gerekir, ${f(availC)} mm var.`,
          { key: 'standoffHeight', value: needC, label: `PCB altı ${f(needC)} mm` },
          depthRuleOf(cp.method, cp.ins, rules.process),
          { measured: num(availC), limit: num(cp.required), op: '>=', unit: 'mm' });
      }
      if (cp.method === 'helicoil' && !cp.ins) noteSpec('warn', `Köşe vidası ${cp.size} için Helicoil verisi yok; doğrudan kılavuz olarak hesaplandı.`, null, 'FAS-DATA');
      // Tork: kapakta baş baskısı, gövdede diş/burç
      let cTq = null;
      if (cm && cm.rp) {
        const P = ts?.P ?? 0.15 * s.d + 0.05;
        const dw = cwz ? cwz.d2 : headDA;
        const tq = screwTorque({ d: s.d, P, rp: cm.rp, mu: cm.mu, nu: cm.nu || tmodel.nu, dw, dh: lidClr(s), countersunk: cSunk });
        const limits = [{ key: 'screw', T: tq.T }];
        if (lr.bearing_pressure_mpa) limits.push({ key: 'bearing_lid', T: (tq.kT * lr.bearing_pressure_mpa * (Math.PI / 4) * Math.max(0, dw * dw - lidClr(s) * lidClr(s))) / 1000 });
        if (rules.tensile_strength_mpa) {
          const tau = 0.6 * rules.tensile_strength_mpa;
          const S = rules.conductive ? tmodel.metal_safety : tmodel.plastic_safety;
          let A = null;
          let key = 'strip';
          if (cp.method === 'insert') { A = Math.PI * (cp.ins ? cp.ins.v.d1 : s.insert_hole) * (cp.ins ? cp.ins.v.L : s.insert_length) * 0.6; key = 'insert'; }
          else if (cp.method === 'helicoil' && cp.ins) { A = Math.PI * cp.ins.dhc * cp.ins.v.L * 0.6; key = 'helicoil'; }
          else if (engC > 0) A = Math.PI * s.d * engC * 0.6;
          if (A) limits.push({ key, T: (tq.kT * (tau * A) / S) / 1000 });
        }
        const lim = limits.reduce((a, c) => (c.T < a.T ? c : a));
        cTq = { lid: null, role: 'corner', T: roundTorque(lim.T), limit: lim.key, limits, preload: (lim.T * 1000) / tq.kT, Tscrew: tq.T };
        torqueOf.push(cTq);
      }
      const insC = cp.ins ? (cp.itype.kind === 'helicoil'
        ? { kind: 'helicoil', id: cp.ins.v.id, L: cp.ins.v.L, dOut: cp.ins.dhc, dIn: s.d, drill: cp.ins.drill, P: cp.ins.P, csk: cp.ins.dhc + 0.1 }
        : { kind: 'heatset', id: cp.ins.v.id, L: cp.ins.v.L, dOut: cp.ins.v.d1, d2: cp.ins.v.d2, dIn: s.d, hole: cp.ins.v.hole, wall: cp.ins.v.wall, P: ts?.P ?? null }) : null;
      const R = cp.Rb;
      // Köşe boss'u duvar köşesine, kenar boss'u (V2.11) duvara dolu blokla bağlanır: block = silindir merkezinden duvara
      // uzanan dikdörtgen (XY)
      const pts = [[cav.min[0] + R, cav.min[1] + R, cav.min[0], cav.min[1]], [cav.max[0] - R, cav.min[1] + R, cav.max[0], cav.min[1]],
        [cav.max[0] - R, cav.max[1] - R, cav.max[0], cav.max[1]], [cav.min[0] + R, cav.max[1] - R, cav.min[0], cav.max[1]]]
        .map(([x, y, wx, wy]) => ({ x, y, wxy: [wx, wy], block: { min: [Math.min(wx, x), Math.min(wy, y)], max: [Math.max(wx, x), Math.max(wy, y)] } }));
      for (const q of edgeSpots) pts.push({ x: q.x, y: q.y, wxy: q.wall, block: q.block, edge: true, side: q.side });
      for (const { x, y, wxy, block, edge, side: eSide } of pts) {
        const what = edge ? 'Kenar boss\'u' : 'Köşe boss\'u';
        // PCB ve bileşenlerle çakışma
        const boardHit = distToBoxXY(b.box, x, y) < R + 0.2 && b.box.min[2] < bossTop && b.box.max[2] > floorTop;
        const compHit = obstacles.find((o) => o.box.max[2] > floorTop + 0.01 && o.box.min[2] < bossTop - 0.01 && distToBoxXY(o.box, x, y) < R + 0.2);
        if (boardHit) noteSpec('error', edge ? `Kenar boss'u (${f(x)}; ${f(y)}) PCB'ye çarpıyor.`
          : 'Köşe boss\'u PCB\'ye çarpıyor; kavite payı yetmedi. Köşe payı ekseni değiştirilmeli ya da PCB vidalı kapak kullanılmalı.', null, 'FAS-CORNER');
        else if (compHit) fastenChecks.push({ level: 'error', text: `${what} (${f(x)}; ${f(y)}) ${compHit.name} ile çakışıyor.`, focus: partIdByName(compHit.name), rule: 'FAS-CORNER' });
        cornerBosses.push({ x, y, od: cp.od, z0: floorTop, z1: bossTop, holeD: cp.featureD, depth: depthC, wall: wxy, block, insert: insC,
          countersink: insC && insC.kind === 'helicoil' ? { dTop: insC.csk, depth: (insC.csk - cp.featureD) / 2 } : null,
          ...(edge ? { edge: true, side: eSide } : {}) });
        lidHoles.push({ x, y, holeD: lidClr(s), countersink: csk, counterbore: cb, pad: padH > 0 ? { od: Math.max(cp.od, (cb ? cb.d : csk ? csk.dTop : 0) + 1.6), h: padH } : null });
        screws.push({
          size: s.size, length: Lc, engagement: engC, ok: engC >= cp.minEngage, lid: true, x, y, role: 'corner', ...(edge ? { edge: true } : {}),
          zSeat: zTop - (cb ? cb.depth : 0), counterbore: cb,
          head_d: headDc, head_h: headHc, head_d_actual: headDA, head: cp.ctype ? cp.ctype.head : 'pan', d: s.d, grip,
          ...(cRaise > 0 ? { head_f: cRaise } : {}), ...(ts?.v > 0 ? { head_v: ts.v } : {}), ...(cRecess ? { recess: cRecess } : {}),
          type: cp.ctype?.id ?? null, code: cp.ctype?.code ?? null, name: cp.ctype?.name ?? 'vida',
          driveKind: cp.ctype?.drive_kind ?? null, driveText: driveText(cp.ctype, ts, cRecess),
          driveVal: ts ? ts.drive : null, driveA: ts?.A ?? null, driveM: recessM(ts, cRecess),
          designation: cp.ctype ? designation(cp.ctype, s.size, Lc, cRecess) + (cm ? ` - ${cm.tag}` : '') : null,
          P: ts?.P ?? null, tapping: cp.tapping,
          material: cm ? { id: cm.id, tag: cm.tag, label: cm.label, finish: cm.finish } : null,
          seat: cws,
          washer: cwz ? { type: cwt.id, code: cwt.code, name: cwt.name, kind: cwt.kind, size: washerSizeFor(s.size), d1: cwz.d1, d2: cwz.d2, s: cwz.s,
            teeth: cwz.teeth || null, b: cwz.b || null, material: cwMat ? { id: cwMat.id, tag: cwMat.tag, finish: cwMat.finish } : null,
            ...(cCombi ? { captive: true, form: cCombi.z.form } : {}) } : null,
          torque: cTq,
        });
      }
      cornerInfo = { grip, available: availC, minEngage: cp.minEngage, size: cp.size, floor, lengths: lengthsC, target: cp.fullEngage, method: cp.method };
      if (cornerPad) {
        const nEdge = edgeSpots.length;
        const roomSides = Object.keys(edgeRoom);
        fastenChecks.push({ level: 'info', text: `Kapak 4 köşe${nEdge ? ` ve ${nEdge} kenar` : ''} vidasıyla (${cp.ctype ? cp.ctype.code + ' ' : ''}${cp.size}) bağlanır; ${nEdge ? 'köşe ve kenar' : 'köşe'} boss'u Ø${f(cp.od)}.` +
          (cornerPad.extra > 0 ? ` Boss'lar PCB'ye çarpmasın diye kavite ${cornerPad.axis === 0 ? 'X' : 'Y'} ekseninde her iki uçta ${f(cornerPad.extra)} mm uzatıldı.` : '') +
          (roomSides.length ? ` Kenar boss'larına yer için kavite ${roomSides.join(' ve ')} kenarında ${f(cornerPad.extra)} mm genişletildi.` : ''), rule: 'FAS-CORNER' });
        if (cornerPad.extra > 0 && cornerPad.occupied > 0) {
          fastenChecks.push({ level: 'warn', text: `Kavite ${cornerPad.axis === 0 ? 'X' : 'Y'} ekseninde ${f(cornerPad.extra)} mm/uç uzatıldı ama bu kenarlarda konnektör var; konnektörler duvara ulaşmayabilir. Köşe payı ekseninin değiştirilmesi önerilir.`,
            fix: { key: 'cornerAxis', value: cornerPad.axis === 0 ? 'y' : 'x', label: `${cornerPad.axis === 0 ? 'Y' : 'X'} ekseni` }, rule: 'FAS-CORNER-AXIS' });
        }
      }
    }
    // Malzeme, pul ve tork kontrolleri
    if (usedHoles.length && screwMat) {
      const toWasher = (id, label) => ({ key: 'washer', value: id, label });
      for (const lidSide of [true, false]) {
        const t = torqueOf.find((x) => x.lid === lidSide);
        if (!t) continue;
        const where = lidSide ? 'Kapak vidaları' : 'PCB vidaları';
        if ((t.limit === 'bearing_lid' || t.limit === 'bearing_pcb') && t.T < 0.6 * t.Tscrew) {
          const size = screws.find((x) => x.lid === lidSide)?.size;
          const big = (options.toolbox?.washers || []).find((w) => w.id === 'iso7093' && w.sizes[washerSizeFor(size)]);
          const norm = (options.toolbox?.washers || []).find((w) => w.id === 'iso7089');
          const sugg = !countersunk && !combi && (!useWasher || useWasher.id !== 'iso7093') ? (big && useWasher?.id !== 'iso7093' ? big : !useWasher ? norm : null) : null;
          noteSpec('info', `${where}: sıkma torku ${f(t.T)} N·m ile sınırlı (${torqueLimitText(t.limit)}).` +
            (sugg ? ` ${sugg.code} pul baskıyı yayar, torku artırır.` : ''), sugg ? toWasher(sugg.id, `${sugg.code} pul ekle`) : null, 'FAS-TORQUE', { measured: t.T, unit: 'N·m' });
        } else if (['strip', 'insert', 'helicoil'].includes(t.limit) && t.T < 0.6 * t.Tscrew) {
          noteSpec('info', `${where}: sıkma torku ${f(t.T)} N·m ile sınırlı (${torqueLimitText(t.limit)}). Daha fazla sıkma dişi sıyırabilir; ` +
            (method === 'helicoil' ? 'daha uzun Helicoil (ör. 2,5d) seçilebilir.' : method === 'insert' ? 'daha uzun insert seçilebilir.' : 'insert ya da Helicoil kullanılabilir.'), null, 'FAS-TORQUE', { measured: t.T, unit: 'N·m' });
        }
      }
      if (useWasher && (useWasher.kind === 'spring' || useWasher.kind === 'serrated')) {
        noteSpec('info', `${useWasher.code} geri çekilmiş standarttır ve titreşimde gevşemeyi güvenilir biçimde önlemez (VDI 2230); kilit için sıvı vida sabitleyici kullanılmalı.` +
          (useWasher.kind === 'serrated' ? ' Tırtıllı pul boya/eloksali delerek topraklama teması sağlamak için uygundur.' : ''), null, 'FAS-LOCK-WASHER');
      }
      if (rules.conductive && (screwMat.family === 'stainless' || screwMat.family === 'brass')) {
        noteSpec('info', `${rules.label} gövdede ${screwMat.tag} vida: nemli ortamda galvanik korozyon riski. İç ortamda sorun değildir; dış ortamda yalıtım pulu, montaj macunu ya da A4 + kaplama önerilir.`, null, 'FAS-GALVANIC');
      }
      if (rules.conductive && screwMat.conductive) {
        noteSpec('info', 'Vida ve standoff PCB montaj pedini gövdeye (şase) bağlar. Yalıtım gerekiyorsa PA66 vida ya da PA66 pul seçilmeli.', null, 'FAS-CHASSIS');
      }
      // Anten/RF parçası: ad belirteç (token) bazında tanınır (ör. "Tantalum", "smart" RF sayılmaz)
      const antenna = (analysis.parts || []).find((pt) => !pt.isBoard && (isAntennaName(pt.name || '') || isRfName(pt.name || '')));
      if (antenna && screwMat.magnetic) {
        const nonMag = (ttype?.materials || []).map((id) => matList.find((m) => m.id === id)).find((m) => m && !m.magnetic);
        // Kombi vida (ISO 10644) yalnızca çeliktir: manyetik olmayan karşılık pulsuz ISO 7045 (+ ayrı A2 pul)
        const plainAlt = !nonMag && ttype?.combi ? (options.toolbox?.types || []).find((t) => t.id === 'iso7045') : null;
        noteSpec('info', `Kartta ${antenna.name} var: anten/RF yakınında manyetik olmayan vida tercih edilir (${screwMat.tag} manyetiktir).` +
          (plainAlt ? ` ${ttype.code} yalnızca çelik vidaları kapsar; ${plainAlt.code} ile ayrı A2 pul seçilebilir.` : ''),
        nonMag ? { key: 'screwMaterial', value: nonMag.id, label: `${nonMag.tag} seç` } : plainAlt ? { key: 'screwType', value: plainAlt.id, label: `${plainAlt.code} seç` } : null,
        'RF-MAGNETIC', { cat: 'rf' });
      }
      if (screwMat.family === 'plastic') {
        noteSpec('info', `${screwMat.tag} vida yalıtkan ve manyetik değildir; dayanımı düşüktür (önerilen tork ≈ ${f(torqueOf[0]?.T ?? 0)} N·m), 80 °C üstünde ve titreşimde gevşeyebilir.`, null, 'FAS-PLASTIC-SCREW');
      }
    }
    // Vida tipi ile gövde süreci uyumu
    if (usedHoles.length && ttype) {
      // Karşılık gelen sac vidası / metrik vida (bombeli havşa: ISO 7051 ↔ ISO 7047)
      const tapAlt = (options.toolbox?.types || []).find((t) => t.id === (raised ? 'iso7051' : ttype.head === 'countersunk' ? 'iso7050' : 'iso7049'));
      const machineAlt = (options.toolbox?.types || []).find((t) => t.id === (raised ? 'iso7047' : ttype.head === 'countersunk' ? 'iso7046' : 'iso7045'));
      if (tapping && rules.conductive) {
        noteSpec('warn', `${ttype.code} sac vidası metal gövdeye önerilmez: metrik vida + ${METHOD_TEXT[rules.fastening || 'tapped']} kullanılmalı.`,
          machineAlt ? { key: 'screwType', value: machineAlt.id, label: `${machineAlt.code} seç` } : null, 'FAS-SCREW-PROCESS');
      } else if (tapping && rules.process === 'fdm') {
        noteSpec('info', `Sac vidası baskı gövdeye dişini kendisi açar (Ø${holeDiaList()} ön delik). Sık sökülüp takılacaksa ısıyla gömülen insert + metrik vida daha dayanıklıdır.`, null, 'FAS-SCREW-PROCESS');
      } else if (!tapping && method === 'self_tap') {
        noteSpec('warn', `${rules.label} gövdede vida dişini plastiğe kendisi açmalı: metrik ${ttype.code} yerine sac vidası seçilmeli.`,
          tapAlt ? { key: 'screwType', value: tapAlt.id, label: `${tapAlt.code} seç` } : null, 'FAS-SCREW-PROCESS');
      }
    }
    // Burç ile süreç / malzeme uyumu
    if (usedHoles.length) {
      const mat = rules.material;
      const toHeli = { key: 'insertType', value: 'helicoil-fr', label: 'Helicoil seç' };
      const toHeat = { key: 'insertType', value: 'rx-heatset', label: 'Isıyla gömülen insert seç' };
      if (tapping && ispec.type !== 'auto') {
        const machineAlt = (options.toolbox?.types || []).find((t) => t.id === (raised ? 'iso7047' : ttype.head === 'countersunk' ? 'iso7046' : 'iso7045'));
        noteSpec('warn', `Sac vidası seçili: gövdede burç kullanılmaz, vida dişini kendisi açar. Burç için metrik vida seçilmeli.`,
          machineAlt ? { key: 'screwType', value: machineAlt.id, label: `${machineAlt.code} seç` } : null, 'FAS-INSERT-PROCESS');
      } else if (method === 'insert' && rules.conductive) {
        noteSpec('error', 'Isıyla gömülen insert metal gövdeye uygulanamaz: Helicoil ya da doğrudan kılavuz kullanılmalı.', toHeli, 'FAS-INSERT-PROCESS');
      } else if (method === 'insert' && mat === 'ptfe') {
        noteSpec('warn', 'PTFE erimeden yumuşar ve yapışmaz: ısıyla gömülen insert tutunmaz. Helicoil kullanılmalı.', toHeli, 'FAS-INSERT-PROCESS');
      } else if (method === 'insert' && mat === 'peek') {
        noteSpec('warn', 'PEEK\'e ısıyla gömme ~380–400 °C ve özel uç ister; talaşlı parçada Helicoil daha güvenilirdir.', toHeli, 'FAS-INSERT-PROCESS');
      } else if (method === 'insert' && mat === 'pom') {
        noteSpec('info', 'POM\'da ısıyla gömülen insertin tutunması ABS\'e göre düşüktür; sık sökülecekse Helicoil önerilir.', toHeli, 'FAS-INSERT-PROCESS');
      } else if (method === 'insert' && rules.process === 'fdm') {
        noteSpec('info', `İnsert deliği Ø${holeDiaList()}, kör delik insert boyu + ${f(INSERT_HOLE_EXTRA)} mm; baskıda delik küçük çıkarsa 0,1 mm büyütülmeli (CNC Kitchen: düz delik, ağız pahı gerekmez).`, null, 'FAS-INSERT-PROCESS');
      } else if (method === 'helicoil' && rules.process === 'fdm') {
        noteSpec('info', 'Baskı parçada Helicoil için STI kılavuzla diş açılır; ısıyla gömülen insert genelde daha pratiktir.', toHeat, 'FAS-INSERT-PROCESS');
      } else if (method === 'helicoil' && rules.process === 'injection') {
        noteSpec('warn', 'Enjeksiyon parçada Helicoil sonradan delme + kılavuz ister; ısıyla/ultrasonik gömülen insert daha uygundur.', toHeat, 'FAS-INSERT-PROCESS');
      } else if (method === 'tapped' && rules.process === 'fdm') {
        noteSpec('warn', 'Baskıda doğrudan çekilen diş birkaç sökme-takmada aşınır; ısıyla gömülen insert önerilir.', toHeat, 'FAS-INSERT-PROCESS');
      } else if (method === 'tapped' && mat === 'ptfe') {
        noteSpec('warn', 'PTFE\'de doğrudan çekilen diş sünme yüzünden gevşer: Helicoil kullanılmalı.', toHeli, 'FAS-INSERT-PROCESS');
      } else if (method === 'tapped' && mat === 'peek') {
        noteSpec('info', 'PEEK\'te doğrudan diş çekilebilir; sık sökülecekse Helicoil daha dayanıklıdır.', toHeli, 'FAS-INSERT-PROCESS');
      } else if (method === 'nut' && ntype) {
        if (ntype.kind === 'square') {
          noteSpec('info', rules.process === 'fdm'
            ? `${ntype.code} kare somun standoff yanındaki yuvaya PCB takılmadan önce sürülür; yuva üstü köprü olarak basılır.`
            : `Standoff yanındaki kare somun yuvası ${rules.process === 'cnc' ? 'CNC\'de yandan frezeleme' : 'kalıpta yan maça'} ister; altıgen cep ya da insert daha uygundur.`,
          rules.process === 'fdm' ? null : { key: 'nutType', value: 'iso4032', label: 'Altıgen cep seç' }, 'FAS-INSERT-PROCESS');
        } else {
          noteSpec('info', rules.process === 'cnc'
            ? 'Somun cebi tabandan açılır: CNC\'de ikinci bağlama gerekir; kılavuz ya da Helicoil daha pratiktir.'
            : `Somun tabandaki altıgen cebe bastırılır ve vidayla yukarı çekilir; cep tabandan açık kalır${tol.hole_comp ? ` (cep, telafi dahil SW + ${f(pocketAf(0, tol))} mm)` : ''}.`, null, 'FAS-INSERT-PROCESS');
          if (ntype.locking) noteSpec('info', `${ntype.code} naylon kilitli somun titreşimde gevşemeyi önler; vida ucu somundan en az 1–2 diş taşmalıdır (boy buna göre seçildi).`, null, 'FAS-INSERT-PROCESS');
        }
      } else if (method === 'standoff' && sotype) {
        const domeF = raised ? Math.max(0, ...screws.map((x) => x.head_f || 0)) : 0;
        noteSpec('info', `Hazır aralayıcı tabana ${sotype.ends === 'ff' ? 'alttan vidayla' : 'erkek dişi ve altta somunla'} bağlanır; ${countersunk && sotype.ends === 'ff'
          ? (domeF > 0 ? `bombeli havşa başlı alt vidaların bombesi tabandan ${f(domeF)} mm çıkar, lastik ayak önerilir.` : 'havşa başlı alt vidalar tabanla aynı hizada kalır.')
          : 'tabandaki vida başları/somunlar dışarıda kalır, lastik ayak önerilir.'}`, null, 'FAS-STANDOFF');
      }
    }
    for (const c of specIssues.values()) fastenChecks.push(c);
    for (const di of depthIssues.values()) {
      fastenChecks.push({ level: 'error', text: (di.count > 1 ? `${di.count} delikte: ` : `Delik ${di.where}: `) + di.text, fix: di.fix,
        rule: di.rule, measured: di.measured, limit: di.limit, op: '>=', unit: 'mm' });
    }
    for (const li of lengthIssues.values()) {
      fastenChecks.push({ level: 'warn', text: (li.count > 1 ? `${li.count} delikte: ` : `Delik ${li.where}: `) + li.text, fix: li.fix,
        rule: 'FAS-LENGTH', measured: li.measured, limit: li.limit, op: '>=', unit: 'mm' });
    }
  }

  // --- Kapaktan kaviteye inen öğeler (vida boruları, köşe vidası yastıkları) gövde duvarına kapak boşluğundan (fit) daha
  // yakına inemez: kapak takılırken duvara çarpar (gövde ∩ kapak girişimi). Duvar tarafında, kaviteden fit kadar içeride
  // geçen yuvarlatılmış dikdörtgenle kırpılır (clip: cad-worker kesişimi); düzleşen yüzde delik çevresinde kalan et raporlanır.
  // Kırpma payı, çıkma açısı ve kök radyüsüyle büyüyen boru kökünü de kapsar (anma ölçüsü değmese de kök değebilir).
  const inset = { L: cavL - 2 * fit, W: cavW - 2 * fit, r: Math.max(0, rIn - fit), cx: center[0], cy: center[1] };
  const insideDist = (x, y) => -sdfRoundRect(x, y, inset.cx, inset.cy, inset.L, inset.W, inset.r);
  const trimmed = [];
  // taper: enjeksiyon kapağında düzleşen yüz borunun çıkma açısıyla uca doğru içeri kayar (cad-worker); uçta kalan et bu kadar azalır
  const lidClipOf = (x, y, R, grow, rHole, what, holeIndex = null, taper = 0) => {
    const d = insideDist(x, y);
    if (R + grow <= d - 1e-6) return null;
    if (R > d + 1e-6) trimmed.push({ what, x, y, wf: d - taper - rHole, holeIndex });
    return { ...inset, trim: num(Math.max(0, R - d)) };
  };
  // Boru kökü payı: çıkma açısı (enjeksiyon) + kök radyüsü izi (treat.js: FDM 0,5, enjeksiyon 0,25·t; CNC kök radyüssüz)
  const tubeRootAllow = tubeGrowAt(cavTop) + (lr.process === 'cnc' ? 0 : Math.max(0.5, 0.25 * lidT) + 0.05);
  // Delik çevresi: kapak plakasının altına inen havşa / gömme oyuk varsa boru içindeki en büyük delik yarıçapı
  const holeRAt = (q) => Math.max(q.holeD / 2, q.counterbore && q.counterbore.depth > lidT + 1e-6 ? q.counterbore.d / 2 : 0,
    q.countersink && q.countersink.depth > lidT + 1e-6 ? (q.countersink.dTop - 2 * lidT) / 2 : 0);
  for (const t of lidTubes) {
    const c = lidClipOf(t.x, t.y, t.od / 2, tubeRootAllow, holeRAt(t), 'kapak borusu', t.holeIndex, tubeGrowAt(cavTop));
    if (c) t.clip = c;
  }
  for (const hh of lidHoles) {
    if (!hh.pad) continue;
    const c = lidClipOf(hh.x, hh.y, hh.pad.od / 2, 0, holeRAt(hh), 'köşe vidası yastığı');
    if (c) hh.pad.clip = c;
  }
  if (trimmed.length) {
    const worst = trimmed.reduce((a, q) => (q.wf < a.wf ? q : a));
    const minW = lr.min_wall;
    const thin = worst.wf < minW - 1e-6;
    const names = [...new Set(trimmed.map((q) => q.what))];
    const who = trimmed.length === 1 ? `${names[0][0].toLocaleUpperCase('tr')}${names[0].slice(1)} (${f(worst.x)}; ${f(worst.y)})`
      : names.length === 1 ? `${trimmed.length} ${names[0]}` : `${trimmed.length} kapak öğesi (${names.join(', ')})`;
    const where = trimmed.length === 1 ? '' : ` en ince yerde (${f(worst.x)}; ${f(worst.y)})`;
    const rest = worst.wf <= 0.2
      ? `düzleşen yüzde${where} vida deliği açıkta kalıyor`
      : `düzleşen yüzde${where} delik çevresinde ${f(worst.wf)} mm et kalıyor${thin ? `; ${lr.label} için en az ${f(minW)} mm olmalı` : ''}`;
    fastenChecks.push({
      level: thin ? 'warn' : 'info', rule: 'LID-TUBE-WALL', cat: 'kapak', part: 'lid',
      text: `${who} gövde duvarına ${f(fit)} mm kapak boşluğundan daha yakın iniyor; kapak takılırken duvara çarpmasın diye duvar tarafında boşluk kalacak biçimde düzleştirildi, ${rest}.`,
      fix: thin && worst.holeIndex !== null ? { key: 'holeOff', value: worst.holeIndex, label: 'Bu deliği kullanma' } : null,
      measured: num(Math.max(0, worst.wf)), limit: minW, op: '>=', unit: 'mm',
    });
  }

  // Malzeme listesi (BOM)
  const bom = [];
  // Yapılandırılmış malzeme listesi (CSV, tercihli parça eşleştirme, montaj paftası balonları)
  // { qty, kind, standard, name, size, length, material, spec, where, at: [x,y,z], part: 'base'|'lid'|'clip'|'seal' }
  const parts = [];
  const addPart = (pp) => parts.push({ standard: '', size: '', length: null, material: '', spec: '', where: '', at: null, part: 'base', ...pp });
  const groups = new Map();
  for (const sc of screws) {
    const key = `${sc.code}|${sc.size}|${sc.length}|${sc.role}|${sc.material?.id}|${sc.recess || ''}`;
    if (!groups.has(key)) groups.set(key, { ...sc, count: 0 });
    groups.get(key).count++;
  }
  for (const g of groups.values()) {
    const drive = g.driveText ? ` (${g.driveText})` : '';
    const len = g.length === null || g.length === undefined ? '?' : f(g.length);
    const mat = g.material ? ` ${g.material.tag}` : '';
    const where = { sandwich: 'kapak + PCB', pcb: 'PCB', corner: edgeSpots.length ? 'kapak (köşe ve kenar)' : 'kapak (köşe)' }[g.role] || (g.lid ? 'kapak + PCB' : 'PCB');
    // Kombi vida tek kalem: takılı pul (ISO 10673 tip N) vidayla birlikte listelenir
    const cwTxt = g.washer?.captive ? `${g.washer.code} ${g.washer.form} pul Ø${f(g.washer.d1)}/Ø${f(g.washer.d2)} × ${f(g.washer.s)}${g.washer.material ? ' ' + g.washer.material.tag : ''}` : '';
    bom.push(`${g.count} × ${g.code ? g.code + ' ' : ''}${g.size}×${len}${mat} ${g.name.toLocaleLowerCase('tr')}${drive}${cwTxt ? `, takılı ${cwTxt}` : ''}${g.counterbore ? ', gömme' : ''} — ${where}`);
    addPart({ qty: g.count, kind: 'screw', standard: g.code || '', name: g.name, size: g.size, length: g.length ?? null, material: g.material?.tag || '',
      spec: [g.driveText, cwTxt ? `takılı ${cwTxt}` : '', g.counterbore ? 'gömme baş' : ''].filter(Boolean).join(', '), where, at: [g.x, g.y, g.zSeat ?? (g.lid ? zTop : b.top)], part: g.lid ? 'lid' : 'base' });
  }
  // Köşe (ve kenar) boss'larının gövde tarafı
  const bossWhere = edgeSpots.length ? 'köşe ve kenar boss' : 'köşe boss';
  if (cornerBosses.length && cplan) {
    const ci = cornerBosses[0].insert;
    const n = cornerBosses.length;
    const cs = cplan.s;
    const BossWhere = bossWhere[0].toLocaleUpperCase('tr') + bossWhere.slice(1);
    bom.push(ci
      ? (ci.kind === 'helicoil'
        ? `${n} × Helicoil ${cs.size} × ${ci.id.replace('.', ',')} (${f(ci.L)} mm) — ${bossWhere}'larına (Ø${f(ci.drill)} matkap, STI kılavuz)`
        : `${n} × ${ci.id} ısıyla gömülen pirinç insert — ${bossWhere}'larına (delik Ø${f(ci.hole)})`)
      : cplan.method === 'self_tap' ? `${BossWhere}'ları: ${n} × Ø${f(cs.selftap_pilot)} ön delik (sac vidası)` : `${BossWhere}'ları: ${n} × ${cs.size} kılavuz (matkap Ø${f(cs.tap_drill)})`);
  }
  if (cornerBosses.length && cplan && cornerBosses[0].insert) {
    const ci = cornerBosses[0].insert;
    const c0 = cornerBosses[0];
    const pWhere = edgeSpots.length ? 'köşe/kenar boss' : 'köşe boss';
    addPart(ci.kind === 'helicoil'
      ? { qty: cornerBosses.length, kind: 'helicoil', standard: 'DIN 8140', name: 'Helicoil tel dişli burç, serbest dönen', size: cplan.s.size, length: ci.L, material: 'A2', spec: ci.id, where: pWhere, at: [c0.x, c0.y, c0.z1] }
      : { qty: cornerBosses.length, kind: 'insert', standard: 'ruthex RX', name: 'Isıyla gömülen pirinç insert', size: cplan.s.size, length: ci.L, material: 'CuZn', spec: ci.id, where: pWhere, at: [c0.x, c0.y, c0.z1] });
  }
  // Baş altı pulları (tip + boyut + malzeme gruplanır)
  const wgroups = new Map();
  for (const sc of screws) {
    if (!sc.washer || sc.washer.captive) continue; // kombi vidanın pulu vida kaleminde
    const w = sc.washer;
    const key = `${w.type}|${w.size}|${w.material?.id}`;
    if (!wgroups.has(key)) wgroups.set(key, { ...w, count: 0, at: [sc.x, sc.y, sc.zSeat ?? (sc.lid ? zTop : b.top)], lid: sc.lid });
    wgroups.get(key).count++;
  }
  for (const w of wgroups.values()) {
    bom.push(`${w.count} × ${w.code} ${w.size.replace(/^M/, '')}${w.material ? ' ' + w.material.tag : ''} ${w.name.toLocaleLowerCase('tr')} (Ø${f(w.d1)}/Ø${f(w.d2)} × ${f(w.s)}) — vida başı altı`);
    addPart({ qty: w.count, kind: 'washer', standard: w.code, name: w.name, size: w.size, material: w.material?.tag || '', spec: `Ø${f(w.d1)}/Ø${f(w.d2)} × ${f(w.s)}`, where: 'vida başı altı', at: w.at, part: w.lid ? 'lid' : 'base' });
  }
  // Sıkma torku (kapak ve yalnızca PCB vidaları ayrı)
  const tqText = (t) => `${f(t.T)} N·m (${torqueLimitText(t.limit)})`;
  const tLid = torqueOf.find((t) => t.role === 'sandwich');
  const tPcb = torqueOf.find((t) => t.role === 'pcb');
  const tCorner = torqueOf.find((t) => t.role === 'corner');
  const torqueLine = tLid || tPcb || tCorner
    ? `Sıkma torku: ${[tLid ? `kapak vidaları ${tqText(tLid)}` : null, tCorner ? `köşe kapak vidaları ${tqText(tCorner)}` : null,
      tPcb ? `PCB vidaları ${tqText(tPcb)}` : null].filter(Boolean).join(' · ')}` +
      (rules.conductive ? '' : '; plastikte ilk parçada deneyle doğrulanmalı')
    : null;
  if (standoffs.length && fasteners) {
    const s = table.find((x) => x.size === standoffs[0].screw);
    const ins = standoffs[0].insert;
    const st0 = standoffs[0];
    const stAt = [st0.x, st0.y, st0.z1];
    if (method === 'insert') {
      addPart({ qty: standoffs.length, kind: 'insert', standard: ins ? 'ruthex RX' : '', name: 'Isıyla gömülen pirinç insert', size: s.size, length: ins ? ins.L : s.insert_length, material: 'CuZn', spec: ins ? ins.id : '', where: 'standoff', at: stAt });
      bom.push(ins
        ? `${standoffs.length} × ${ins.id} ısıyla gömülen pirinç insert (${s.size}; Ø${f(ins.dOut)} × ${f(ins.L)}) — delik Ø${f(ins.hole)}`
        : `${standoffs.length} × ${s.size} ısıyla gömülen insert (L ${f(s.insert_length)}; delik Ø${f(s.insert_hole)})`);
    }
    if (method === 'helicoil' && ins) {
      bom.push(`${standoffs.length} × Helicoil ${s.size} × ${ins.id.replace('.', ',')} (${f(ins.L)} mm), serbest dönen, paslanmaz — DIN 8140`);
      addPart({ qty: standoffs.length, kind: 'helicoil', standard: 'DIN 8140', name: 'Helicoil tel dişli burç, serbest dönen', size: s.size, length: ins.L, material: 'A2', spec: ins.id, where: 'standoff', at: stAt });
      bom.push(`Gövde: Ø${f(ins.drill)} matkap, ${s.size} STI (Helicoil) kılavuz, girişte 90° havşa Ø${f(ins.csk)}; montaj aleti ve tang kırıcı`);
    }
    if (method === 'tapped' || (method === 'helicoil' && !ins)) bom.push(`${standoffs.length} × ${s.size} kılavuz (matkap Ø${f(s.tap_drill)})`);
    if (method === 'nut' && ins && ins.kind === 'nut') {
      addPart({ qty: standoffs.length, kind: 'nut', standard: ins.code, name: ins.name, size: s.size, material: ins.material?.tag || '', spec: ins.shape === 'hex' ? 'tabandan cebe' : 'yan yuvaya', where: 'standoff', at: [st0.x, st0.y, ins.zTop] });
      bom.push(`${standoffs.length} × ${ins.code} ${s.size}${ins.material ? ' ' + ins.material.tag : ''} ${ins.name.toLocaleLowerCase('tr')} — ` +
        (ins.shape === 'hex' ? `tabandan cebe (cep SW ${f(ins.pocket ?? ins.s)})` : 'standoff yanındaki yuvaya'));
    }
    if (method === 'standoff' && ins && ins.kind === 'standoff') {
      addPart({ qty: standoffs.length, kind: 'standoff', name: `Altıgen aralayıcı, ${ins.ends === 'ff' ? 'dişi-dişi' : 'erkek-dişi'}`, size: s.size, length: ins.L, material: ins.material?.tag || '', spec: `SW ${f(ins.sw)}`, where: 'taban', at: [st0.x, st0.y, (ins.zBottom + ins.zTop) / 2] });
      bom.push(`${standoffs.length} × ${s.size} × ${f(ins.L)} ${ins.ends === 'ff' ? 'dişi-dişi' : 'erkek-dişi'} altıgen aralayıcı, SW ${f(ins.sw)}${ins.material ? ' ' + ins.material.label.toLocaleLowerCase('tr') : ''}` +
        (ins.ends === 'mf' ? ` (erkek diş ${f(ins.male)} mm)` : ''));
      const sc0 = screws[0];
      if (ins.bottom?.kind === 'screw') {
        bom.push(`${standoffs.length} × ${sc0?.code ? sc0.code + ' ' : ''}${s.size}×${ins.bottom.length ?? '?'}${sc0?.material ? ' ' + sc0.material.tag : ''} ${sc0?.name.toLocaleLowerCase('tr') ?? 'vida'} — tabandan aralayıcıya`);
        addPart({ qty: standoffs.length, kind: 'screw', standard: sc0?.code || '', name: sc0?.name || 'Vida', size: s.size, length: ins.bottom.length ?? null, material: sc0?.material?.tag || '', spec: sc0?.driveText || '', where: 'tabandan aralayıcıya', at: [st0.x, st0.y, z0] });
      } else if (ins.bottom?.kind === 'nut') {
        bom.push(`${standoffs.length} × ${ins.bottom.code} ${s.size}${ins.bottom.material ? ' ' + ins.bottom.material.tag : ''} altıgen somun — taban altında aralayıcıya`);
        addPart({ qty: standoffs.length, kind: 'nut', standard: ins.bottom.code, name: 'Altıgen somun, normal', size: s.size, material: ins.bottom.material?.tag || '', where: 'taban altı', at: [st0.x, st0.y, z0] });
      }
    }
    if (method === 'self_tap' && tapping) bom.push(`Gövde: ${standoffs.length} × Ø${f(s.selftap_pilot)} ön delik (${s.size} sac vidası dişini kendisi açar; insert gerekmez)`);
    if (method === 'self_tap' && !tapping) bom.push(`Vidalar plastik için sac vidası tipinde seçilmeli (ön delik Ø${f(s.selftap_pilot)})`);
  }
  if (torqueLine) bom.push(torqueLine);

  // Conta kanalı geometrisi: duvarın orta çizgisi boyunca yuvarlatılmış halka. Conta, kanal iç duvarını saran standart
  // metrik O-ring'dir (oring.js: toleransın en büyük halkasında bile gerilen, en çok %5 gerilen en büyük iç çap). Ölçü
  // tablosunda uygun ölçü yoksa uçları yapıştırılan kordon kalır (IP-ORING uyarısı). Ortam kartlarında conta yalnız
  // "Dış mekân" ve "Su geçirmez" seçimleriyle gelir (steps.js ENV_CARDS): contalı kutu dış ortam sayılır.
  let grooveGeom = null;
  let cordLength = 0;
  let innerPerimeter = 0;
  let seat = null;
  let oring = null;
  let oringMat = null;
  if (seal) {
    const gL = cavL + wall;
    const gW = cavW + wall;
    const gr = rIn + wall / 2;
    grooveGeom = { L: gL, W: gW, r: gr, width: groove.width, depth: groove.depth };
    cordLength = 2 * (gL + gW) - 8 * gr + 2 * Math.PI * gr;
    // Halkanın oturduğu kanal: enjeksiyonda kanal orta çizgisi çekme açılı duvarla dışa kayar. Katı modelde (cad-worker
    // grooveTool shift) kayma, cep ve dış yüz büyümelerinin ortalamasıdır; açı katı modelle aynı formülden (treat.js
    // injectionDraft, dış duvarın kalıp derinliği). Derin kutuda kayma halkayı %5'in üstüne gerebilir: seçim bu kanala göre.
    let seatShift = 0;
    if (rules.process === 'injection') {
      const ta = Math.tan((injectionDraft(cavTop - z0, wall, rules.draft_angle_min) * Math.PI) / 180);
      seatShift = ((cavTop - floorTop + (cavTop - z0)) * ta) / 2;
    }
    seat = { L: gL + 2 * seatShift, W: gW + 2 * seatShift, r: gr + seatShift, width: groove.width, depth: groove.depth };
    innerPerimeter = grooveInnerPerimeter(seat);
    oring = selectOring({ cs: seal.cord_d, innerPerimeter, table: options.orings || null });
    oringMat = oring ? selectOringMaterial({ outdoor: true, tempMax: options.tempMax ?? null, tempMin: options.tempMin ?? null, materials: options.orings?.materials }) : null;
    const sealAt = [center[0] + gL / 2, center[1], cavTop - groove.depth / 2];
    if (oring) {
      const spec = `${f(oring.id)} × ${f(oring.cs)}`;
      const stretchTxt = `iç duvara %${f1(oring.stretch * 100)} gerili`;
      bom.push(`1 × O-ring ${spec}${oringMat ? ` ${oringMat.label}` : ''} — duvar üstü kanalda, ${stretchTxt}`);
      // Montajda kendi katmanı (patlatılmış paftada gövdeyle kapağın arasında); balon noktası halkanın +X kenarında, tüp merkezi
      const ring = oringRing({ center, groove: seat, cavTop, cs: oring.cs });
      addPart({ qty: 1, kind: 'seal', name: 'O-ring', size: spec, material: oringMat?.label || '', spec: `metrik; ${stretchTxt}`, where: 'duvar üstü kanal',
        at: [ring.cx + ring.L / 2, ring.cy, ring.z], part: 'seal' });
    } else {
      bom.push(`1 × Ø${f(seal.cord_d)} silikon kordon conta, ${Math.ceil(cordLength + 10)} mm (uçlar yapıştırılarak halka yapılır)`);
      addPart({ qty: 1, kind: 'seal', name: 'Silikon kordon conta', size: `Ø${f(seal.cord_d)}`, length: Math.ceil(cordLength + 10), material: 'VMQ', spec: 'uçlar yapıştırılarak halka', where: 'duvar üstü kanal', at: sealAt });
    }
  }

  // --- Port kapakları (V2.9, Spec §4.3): IP'de kapaklı portun açıklığı, duvarın dış yüzüne oturan, iç yüzünde O-ring kanalı
  // olan ve halkanın içinden iki vidayla gövdeye bağlanan düz bir plakayla kapanır. Malzeme ve süreç kutu kapağınınkidir;
  // kalınlık T = max(kapak kalınlığı; kanal derinliği + kapak malzemesinin en az eti), birleşik kapakta vida aralığı p_max'ı
  // aşarsa aralığı karşılayan kalınlığa (en çok 2 × T, V; V2.11) çıkar; kanal kesiti kutununki. Vida kutu
  // kapağı vidasının boyutundan M2'ye inerek bağlantısı ete sığan ilk boyut (FDM ve enjeksiyonda ısıyla gömülen insert
  // L ≤ et, CNC'de kılavuz); boy standart boylardan (ipport.js coverFasteners). Yerleşim ipport.js planCovers: önce yan
  // vidalar, olmazsa üst ve alt; aynı duvarda 2 mm'den yakın kapaklar birleşir. Çentik açıklık kapanmaz (IP-PORT-NOTCH).
  const coverPorts = seal ? ports.filter((pt) => pt.enabled && pt.cut !== false && pt.seal === 'cover' && pt.style === 'window') : [];
  // Kapak kalınlığı ete bağlı (kutu kapağı kalınlığı et kalınlığından türer): gereken et aranırken o etteki kalınlıkla
  const coverTOf = (wl) => Math.max(mixedLid ? Math.max(wl, lr.min_wall) : wl, groove.depth + (lr.min_wall || 0));
  let coverT = seal ? Math.max(lidT, groove.depth + (lr.min_wall || 0)) : 0;
  // Port kapağının vida aralığı sınırı: kapak şeridi kare kesit (b = t = kapak kalınlığı), kapakla aynı malzeme (ipcalc.js)
  let coverPitchMax = seal ? pitchMaxOf(coverT, coverT) : 0;
  // Vida aralığı için kalınlaştırılan kapak { from, to, pitch } ya da kalınlaştırılamayan { from, max, need, pitch }
  // (need null: 2 × kalınlık yetmez; sayıysa o kalınlıkta vida bulunamadı)
  let coverThick = null;
  // Kapak vidası metrik dişli, pulsuz tiptir (ısıyla gömülen burca ya da kılavuza vidalanır, başın altına sızdırmazlık pulu
  // girer): kutu kapağının tipi sac vidası (ST) ya da kombi vidaysa (takılı pul) ISO 7045. Havşa başlıda pul yok (havşaya
  // sıvı sızdırmazlık), vida kapağın havşasına gömülür.
  const plainType = (t) => !!t && t.thread === 'M' && !t.combi;
  const coverType = plainType(ttype) ? ttype : (options.toolbox?.types || []).find((t) => t.id === 'iso7045') || null;
  const coverRecess = coverType === ttype ? recess : resolveRecess(coverType, spec.recess);
  const coverScrewMat = coverType === ttype ? screwMat : resolveScrewMaterial(coverType, spec.material, matList);
  const coverCsk = coverType?.head === 'countersunk';
  let coverFast = null;
  let coverPlan = { covers: [], holes: [], seats: [], fails: [] };
  if (coverPorts.length) {
    const lidSize = screws.find((s) => s.lid)?.size || 'M3';
    const heatSet = (options.toolbox?.inserts || []).find((t) => t.kind === 'heatset') || null;
    coverFast = coverFasteners({ lidSize, wall, T: coverT, process: rules.process, screws: fasteners?.screws || [], lengths: fasteners?.standard_lengths || [],
      heatSet, rules, tOf: coverTOf, countersunk: coverCsk });
    if (coverFast.ok) {
      const frames = {};
      for (const face of PORT_SIDES) {
        const axis = face[1] === 'X' ? 0 : 1;
        const dir = face[0] === '+' ? 1 : -1;
        const along = 1 - axis;
        const inner = dir > 0 ? cav.max[axis] : cav.min[axis];
        frames[face] = { axis, along, dir, inner, outerPlane: inner + dir * wall, aMin: cav.min[along], aMax: cav.max[along] };
      }
      // Aynı duvardaki kapaksız açıklıklar (açık yol, çentik): kapak bunlara binmez
      const avoid = {};
      for (const pt of openPorts) if (!coverPorts.includes(pt)) (avoid[pt.side] ||= []).push({ key: pt.key, a0: pt.a0, a1: pt.a1, z0: pt.zLo, z1: pt.zTop });
      // Enjeksiyonda dış yüz çekme açılı (O-ring kanalıyla aynı açı): kapak dikey oturma cebine oturur
      const ta = rules.process === 'injection' ? Math.tan((injectionDraft(cavTop - z0, wall, rules.draft_angle_min) * Math.PI) / 180) : 0;
      const plan = (T, fast, pMax) => planCovers({
        ports: coverPorts.map((pt) => ({ key: pt.key, name: pt.name, side: pt.side, a0: pt.a0, a1: pt.a1, zLo: pt.zLo, zTop: pt.zTop, zLoNat: pt.zLoNat })),
        frames, groove: { width: groove.width, depth: groove.depth }, land: seal.land, cs: seal.cord_d, T, z0, cavTop, rOut, wall,
        fastener: fast, webMin: Math.max(rules.min_wall || 0, fast.insert?.wall ?? 0), ta, pitchMax: pMax, avoid,
      });
      coverPlan = plan(coverT, coverFast, coverPitchMax);
      // Birleşik kapakta açıklıklar arasına ara vida sığmazsa vida aralığı p_max'ı aşar: kapak plakası (ayrı parça) aralığı
      // karşılayan en ince kalınlığa (0,1 mm adım) çıkar; kare kesit şeritte p_max kalınlıkla doğrusal artar (ipcalc.js). Kutu
      // eti ve kapağı değişmez; bütün port kapakları aynı plakadan, aynı kalınlıkta. Üst sınır 2 × başlangıç kalınlığı (V: kalın
      // plaka vida boyunu ve duvardan çıkıntıyı büyütür); yetmezse ya da vida bulunamazsa kalınlık değişmez, uyarı kalır
      const worst = Math.max(0, ...coverPlan.covers.filter((cv) => !cv.pitchOk).map((cv) => cv.pitch));
      if (worst > 0) {
        const T0 = coverT;
        const iMax = Math.round(2 * T0 * 10);
        let tNeed = null;
        for (let i = Math.round(T0 * 10) + 1; i <= iMax && tNeed === null; i++) {
          if (pitchMaxOf(i / 10, i / 10) >= worst - 1e-9) tNeed = i / 10;
        }
        // Vida boyu standart boylardan: kalınlık her değerde bir boya denk gelmez (tutunma penceresi dar), aralığı karşılayan
        // kalınlıktan yukarı, vidası bulunan ilk kalınlık alınır (p_max kalınlıkla artar, aralık karşılanmaya devam eder)
        let fast2 = null;
        let t2 = null;
        for (let i = tNeed === null ? iMax + 1 : Math.round(tNeed * 10); i <= iMax && !fast2?.ok; i++) {
          t2 = i / 10;
          fast2 = coverFasteners({ lidSize, wall, T: t2, process: rules.process, screws: fasteners?.screws || [],
            lengths: fasteners?.standard_lengths || [], heatSet, rules, countersunk: coverCsk });
        }
        if (fast2?.ok) {
          coverT = t2;
          coverPitchMax = pitchMaxOf(coverT, coverT);
          coverFast = fast2;
          coverPlan = plan(coverT, coverFast, coverPitchMax);
          coverThick = { from: T0, to: coverT, pitch: worst };
        } else coverThick = { from: T0, max: Math.round(2 * T0 * 10) / 10, need: tNeed, pitch: worst };
      }
    }
  }
  const covers = coverPlan.covers;
  // Kapak başına O-ring: kanalın iç duvar çevresinden (kutuyla aynı kural); malzeme kutu O-ring'inin malzemesi
  const coverMat = covers.length ? (oringMat || selectOringMaterial({ outdoor: true, tempMax: options.tempMax ?? null, tempMin: options.tempMin ?? null, materials: options.orings?.materials })) : null;
  const coverSeals = covers.map((cv) => {
    const P = grooveInnerPerimeter({ L: cv.center.L, W: cv.center.W, r: cv.center.r, width: groove.width });
    const cord = 2 * (cv.center.L + cv.center.W) - 8 * cv.center.r + 2 * Math.PI * cv.center.r;
    return { innerPerimeter: P, oring: selectOring({ cs: seal.cord_d, innerPerimeter: P, table: options.orings || null }), cordLength: cord };
  });
  const coverScrewType = coverType ? { code: coverType.code || '', name: coverType.name, head: coverType.head } : { code: '', name: 'Vida', head: 'pan' };
  const cts = coverFast?.ok ? typeSize(coverType, coverFast.size) : null;
  const coverDrive = coverFast?.ok ? driveText(coverType, cts, coverRecess) : '';
  // Vida kaydı (3B ve montaj; d.screws biçiminde, konumsuz): baş ölçüleri tipin tablosundan, yoksa vida tablosundan
  const crow = coverFast?.ok ? (fasteners?.screws || []).find((r) => r.size === coverFast.size) || null : null;
  const coverScrew = coverFast?.ok ? {
    size: coverFast.size, d: coverFast.d, length: coverFast.L, head: coverScrewType.head,
    head_d: cts?.dk ?? crow?.head_d ?? 1.8 * coverFast.d, head_h: cts?.k ?? crow?.head_h ?? 0.6 * coverFast.d,
    head_d_actual: cts?.dk_actual ?? cts?.dk ?? crow?.head_d ?? 1.8 * coverFast.d,
    ...(coverType?.raised && cts?.f > 0 ? { head_f: cts.f } : {}), ...(cts?.v > 0 ? { head_v: cts.v } : {}), ...(coverRecess ? { recess: coverRecess } : {}),
    code: coverScrewType.code || null, name: coverScrewType.name,
    driveKind: coverType?.drive_kind ?? null, driveVal: cts ? cts.drive : null, driveA: cts?.A ?? null, driveM: recessM(cts, coverRecess),
    P: cts?.P ?? null, tapping: false,
    material: coverScrewMat ? { id: coverScrewMat.id, tag: coverScrewMat.tag, label: coverScrewMat.label, finish: coverScrewMat.finish } : null,
  } : null;
  // Kapak gövdesi (cad-worker coverSolid): kapaktaki geçiş deliği kutu kapağınınki gibi (ISO 273 sınıfı + kapak sürecinin delik
  // telafisi); havşa başlıda kutu kapağındaki gibi 90° havşa (dTop = dk + 0,3)
  const coverClr = crow ? adjustScrewRow(crow, lidTol, fitSel.screw).clearance : null;
  const coverCskGeo = coverCsk && coverScrew ? { dTop: coverScrew.head_d + 0.3, depth: (coverScrew.head_d + 0.3 - coverClr) / 2 } : null;
  // Kapak yüzeyinde bir nokta (balon): kapak düzleminden dışa off kadar
  const coverAt = (cv, a, z, off) => {
    const q = [0, 0, 0];
    q[cv.along] = a;
    q[2] = z;
    q[cv.axis] = cv.seat + cv.dir * off;
    return q;
  };
  covers.forEach((cv, i) => {
    const where = FACE_LABEL[cv.face] || cv.face;
    const W = cv.rect.a1 - cv.rect.a0;
    const H = cv.rect.z1 - cv.rect.z0;
    bom.push(`1 × Port kapağı (${cv.names}), ${lr.label}, ${f(W)} × ${f(H)} × ${f(cv.T)} mm — ${where}`);
    addPart({ qty: 1, kind: 'cover', name: 'Port kapağı', size: `${f(W)} × ${f(H)} × ${f(cv.T)}`, material: lr.label, spec: `${cv.names}; O-ring'li, ${cv.screws.length} vida`,
      where, at: coverAt(cv, cv.center.ac, cv.center.zc, cv.T), part: 'cover', face: cv.face, cover: cv.id });
    const cs0 = coverSeals[i];
    const ringAt = coverAt(cv, cv.center.ac + cv.center.L / 2, cv.center.zc, 0);
    if (cs0.oring) {
      const spec = `${f(cs0.oring.id)} × ${f(cs0.oring.cs)}`;
      const stretchTxt = `iç duvara %${f1(cs0.oring.stretch * 100)} gerili`;
      bom.push(`1 × O-ring ${spec}${coverMat ? ` ${coverMat.label}` : ''} — port kapağında (${where}), ${stretchTxt}`);
      addPart({ qty: 1, kind: 'seal', name: 'O-ring', size: spec, material: coverMat?.label || '', spec: `metrik; ${stretchTxt}`, where: `port kapağı (${where})`,
        at: ringAt, part: 'coverSeal', face: cv.face, cover: cv.id });
    } else {
      const len = Math.ceil(cs0.cordLength + 10);
      bom.push(`1 × Ø${f(seal.cord_d)} silikon kordon conta, ${len} mm — port kapağında (${where}; uçlar yapıştırılarak halka yapılır)`);
      addPart({ qty: 1, kind: 'seal', name: 'Silikon kordon conta', size: `Ø${f(seal.cord_d)}`, length: len, material: 'VMQ', spec: 'uçlar yapıştırılarak halka',
        where: `port kapağı (${where})`, at: ringAt, part: 'coverSeal', face: cv.face, cover: cv.id });
    }
  });
  if (covers.length) {
    // Vidalar kutu vida satırının biçiminde (kapak vidasının tipi, malzemesi ve tahrik izi), gövde bağlantısı
    const nCover = covers.reduce((s, cv) => s + cv.screws.length, 0);
    const where = covers.length > 1 ? 'port kapakları' : 'port kapağı';
    const { code, name } = coverScrewType;
    bom.push(`${nCover} × ${code ? code + ' ' : ''}${coverFast.size}×${f(coverFast.L)}${coverScrewMat ? ' ' + coverScrewMat.tag : ''} ${name.toLocaleLowerCase('tr')}${coverDrive ? ` (${coverDrive})` : ''} — ${where}`);
    for (const cv of covers) {
      addPart({ qty: cv.screws.length, kind: 'screw', standard: code, name, size: coverFast.size, length: coverFast.L, material: coverScrewMat?.tag || '', spec: coverDrive,
        where: 'port kapağı', at: coverAt(cv, cv.screws[0].a, cv.screws[0].z, cv.T), part: 'coverFix', face: cv.face, cover: cv.id });
    }
    if (coverFast.kind === 'insert') {
      const ins = coverFast.insert;
      bom.push(`${nCover} × ${ins.id} ısıyla gömülen pirinç insert (${coverFast.size}; Ø${f(ins.d1)} × ${f(ins.L)}), delik Ø${f(ins.hole)} — ${where}`);
      for (const cv of covers) {
        addPart({ qty: cv.screws.length, kind: 'insert', standard: 'ruthex RX', name: 'Isıyla gömülen pirinç insert', size: coverFast.size, length: ins.L, material: 'CuZn',
          spec: ins.id, where: 'port kapağı', at: coverAt(cv, cv.screws[0].a, cv.screws[0].z, -wall / 2), part: 'base', face: cv.face, cover: cv.id });
      }
    } else {
      bom.push(`${nCover} × ${coverFast.size} kılavuz (matkap Ø${f(coverFast.wallHole)}) — ${where}`);
    }
  }
  // Sızdırmazlık pulları: kutu kapağı ve port kapağı vidaları, pul boyutu başına tek satır (sac vidasında metrik pul). Havşa
  // başlıda pul yerine sıvı sızdırmazlık; kutu kapağı ve port kapağı vidası ayrı bakılır (kapak vidasının tipi başka olabilir).
  if (seal) {
    const lidList = screws.filter((s) => s.lid);
    const lidCount = lidList.length;
    const nCover = covers.reduce((s, cv) => s + cv.screws.length, 0);
    const lidW = countersunk ? 0 : lidCount;
    const coverW = coverCsk ? 0 : nCover;
    const lidWSize = lidW ? washerSizeFor(lidList[0].size) : null;
    const wmap = new Map();
    if (lidW) wmap.set(lidWSize, lidW);
    if (coverW) wmap.set(coverFast.size, (wmap.get(coverFast.size) || 0) + coverW);
    for (const [size, n] of wmap) bom.push(`${n} × ${size} sızdırmazlık pulu (vida başı altına)`);
    if (lidW) addPart({ qty: lidW, kind: 'sealwasher', name: 'Sızdırmazlık pulu', size: lidWSize, where: 'kapak vida başı altı' });
    if (coverW) {
      for (const cv of covers) {
        const w = coverFast.washer;
        addPart({ qty: cv.screws.length, kind: 'sealwasher', name: 'Sızdırmazlık pulu', size: coverFast.size, spec: w ? `Ø${f(w.d1)}/Ø${f(w.d2)} × ${f(w.s)}` : '',
          where: 'port kapağı vida başı altı', at: coverAt(cv, cv.screws[cv.screws.length - 1].a, cv.screws[cv.screws.length - 1].z, cv.T), part: 'coverFix', face: cv.face, cover: cv.id });
      }
    }
    const what = [lidCount && countersunk ? `${lidCount} kapak vidası` : null, nCover && coverCsk ? `${nCover} port kapağı vidası` : null].filter(Boolean).join(' ve ');
    if (what) bom.push(`Sıvı sızdırmazlık / vida sabitleyici (havşa başlı ${what} için)`);
  }
  // Panel ve sabitleme kapaklı portta açıklığı değil kapağın dikdörtgenini görür (kulak çakışması, panel yerleşimi)
  const coveredKeys = new Set(covers.flatMap((cv) => cv.ports));
  const wallPorts = [...openPorts.filter((pt) => !coveredKeys.has(pt.key)), ...coverRects(covers)];

  // --- Kapak ve taban açıklığının kaçamayan özelliklerle çakışması (V2.18, spec §8.6): açıklık + minBridge bir özelliğe XY'de
  // değerse açıklık açılmaz (PORT-LID-WEB hata). Kapakta: vida (deliğin, başın, havşanın, yastığın ve oturduğu boss'un en
  // büyüğü), vida borusu (montaj deliğine bağlı, karar), köşe ve kenar boss'u (duvara bağlayan blok dahil), çentik dolgu
  // dili. Tabanda (sabitlemeden sonra): standoff, taban montaj vidası, DIN klipsi ve ayak. Önce bulunan özellik yazılır ---
  const featureHit = (g, feats) => {
    const r = { min: [g.cut.min[0] - minBridge, g.cut.min[1] - minBridge], max: [g.cut.max[0] + minBridge, g.cut.max[1] + minBridge] };
    return feats.find((ft) => (ft.box ? overlaps2D(ft.box, r, 0) : distToBoxXY(r, ft.x, ft.y) < ft.r - 1e-9)) || null;
  };
  const sameXY = (a, b) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
  const lidFeats = [];
  for (const h of lidHoles) {
    const sc = screws.find((q) => q.lid && sameXY(q, h));
    const boss = cornerBosses.find((c) => sameXY(c, h));
    const d = Math.max(h.holeD || 0, sc?.head_d || 0, h.counterbore?.d || 0, h.countersink?.dTop || 0, h.pad?.od || 0, boss?.od || 0);
    lidFeats.push({ x: h.x, y: h.y, r: d / 2, kind: 'screw', by: boss?.edge ? 'kenar vidası' : 'köşe vidası' });
  }
  for (const t of lidTubes) {
    const sc = screws.find((q) => q.lid && sameXY(q, t));
    const d = Math.max(t.od || 0, sc?.head_d || 0, t.counterbore?.d || 0, t.countersink?.dTop || 0);
    lidFeats.push({ x: t.x, y: t.y, r: d / 2, kind: 'tube', by: 'kapak vidası borusu' });
  }
  for (const c of cornerBosses) {
    lidFeats.push({ x: c.x, y: c.y, r: c.od / 2, kind: 'boss', by: c.edge ? 'kenar boss\'u' : 'köşe boss\'u' });
    if (c.block) lidFeats.push({ box: c.block, kind: 'boss', by: c.edge ? 'kenar boss\'u' : 'köşe boss\'u' });
  }
  for (const t of notchTabs) lidFeats.push({ box: t, kind: 'tab', by: `${t.name} çentik dolgu dili` });
  for (const g of faceGroups) {
    if (g.part !== 'lid') continue;
    const ft = featureHit(g, lidFeats);
    g.blocked = ft ? { by: ft.by, kind: ft.kind } : null;
  }
  // Açılan kapak açıklıkları: panel elemanı, ışık borusu, kart baskısı ve geçme kolu bunlardan kaçar
  const lidOpenings = faceGroups.filter((g) => g.part === 'lid' && !g.blocked)
    .map((g) => ({ min: [...g.cut.min], max: [...g.cut.max], name: `${g.ports.map((fp) => fp.name).join(' + ')} kapak açıklığı` }));

  // --- Panel elemanları (Toolbox Paket D): RF konnektör, rakor, basınç dengeleme, ışık borusu, ayak, özel delik ---
  // Anten adlı parçalar önce (panel RF konnektörü yayın noktasına, yani antene yakın konur; radyo yongası da RF sayılır)
  const rfAll = analysis.parts.filter((pt) => !pt.isBoard && isRfName(pt.name)).sort((a, b) => isAntennaName(b.name) - isAntennaName(a.name));
  const portIds = new Set(ports.filter((pt) => pt.enabled).map((pt) => pt.partId));
  // Kartın boştaki RF çıkışları (V2.19.1, rfOutputFamily): elle eklenen panel RF konnektörünün kablosu bunlardan uyumlu olana
  // bağlanır. Açılan port (duvardan dışarı veren konnektör) boşta sayılmaz
  const rfOutputs = analysis.parts.filter((pt) => !pt.isBoard && pt.box && !portIds.has(pt.id) && rfOutputFamily(pt.name))
    .map((pt) => ({ id: pt.id, name: pt.name, box: pt.box, family: rfOutputFamily(pt.name) }));
  // Kart tarafı elle seçildiyse (V2.19.2, panel parçasının rfBoard alanı) seçilebilen bütün parçalar: adından aile tanınmasa
  // da (ör. "J5") kullanıcı aileyi onaylayabilir. Açılan port işaretlenir (kart tarafı olamaz, panel.js manualRfLink)
  const rfBoardParts = (options.panelParts || []).some((sp) => sp?.rfBoard)
    ? analysis.parts.filter((pt) => !pt.isBoard && pt.box)
      .map((pt) => ({ id: pt.id, name: pt.name, box: pt.box, family: rfOutputFamily(pt.name), port: portIds.has(pt.id) }))
    : [];
  // IP'de panel ve rakor yolundaki portlar (Spec §4.2): kart konnektörüne açıklık açılmaz; aynı duvara IP67 panel parçası ya
  // da kablo rakoru kendiliğinden eklenir (kullanıcının panel listesine yazılmaz, her hesapta porttan türetilir). Tercih
  // edilen konum konnektörün duvar boyunca orta noktası ve yüksekliğidir (u duvar merkezine, v z0'a göre); orası doluysa en
  // yakın boş yer aranır. Port ayarı: panelU / panelV elle konum, glandSize rakor boyutu, panelHole kütüphanede karşılığı
  // olmayan panel parçasının verisi (custom-hole). Parça bulunamayan port IP-PORT-PANEL hatası verir.
  const sealedPorts = seal ? ports.filter((pt) => pt.enabled && (pt.seal === 'panel' || pt.seal === 'gland')) : [];
  const autoPanel = [];
  for (const sp of sealedPorts) {
    const ov = portOverrides.get(sp.key) || {};
    const box = analysis.parts.find((q) => q.id === sp.partId)?.box || null;
    const hole = sp.seal === 'panel' && ov.panelHole && ov.panelHole.d > 0 ? ov.panelHole : null;
    // Rakor ölçüsü kablo çapından (fiş bölgesinde seçilen; kullanıcının glandSize'ı önce)
    const ty = hole ? { type: 'custom-hole', custom: { ...hole } }
      : sp.seal === 'gland' && sp.glandSize ? { type: 'gland', size: sp.glandSize } : panelTypeFor(sp.name, sp.seal, null, glandType);
    if (!ty || !box) continue;
    const r10 = (v) => Math.round(v * 10) / 10;
    // Kalabalık kenarda rakorlar konnektör orta noktalarının ortalaması çevresinde köşe ölçüsü + 3 mm (V) aralıkla dağıtılır
    const cr = sp.seal === 'gland' ? crowdedSide[sp.side] : null;
    const ci = cr ? cr.keys.indexOf(sp.key) : -1;
    const midA = ci >= 0
      ? cr.mids.reduce((s, m) => s + m, 0) / cr.mids.length + (ci - (cr.keys.length - 1) / 2) * (cr.eMax + GLAND_GAP)
      : (box.min[sp.along] + box.max[sp.along]) / 2;
    const pref = { u: r10(midA - center[sp.along]), v: r10((box.min[2] + box.max[2]) / 2 - z0) };
    // Kullanıcının seçtiği rakor kablo çapına uyan en küçük ölçüden büyükse sığmadığında küçüğü önerilir (panel.js portGland)
    const gMin = sp.seal === 'gland' && ov.glandSize ? zoneInfo.get(sp.key)?.glandMin ?? null : null;
    const gOrder = (s) => glandSizes(glandType).findIndex(([q]) => q === s);
    const glandMin = gMin && gOrder(ov.glandSize) > gOrder(gMin) ? gMin : null;
    autoPanel.push({ uid: `port:${sp.key}`, ...ty, ...(sp.seal === 'gland' && ov.glandSize ? { size: ov.glandSize } : {}),
      face: sp.side, u: ov.panelU ?? null, v: ov.panelV ?? null, pref, target: box, targetId: sp.partId, targetName: sp.name, key: sp.key, autoPort: true,
      ...(glandMin ? { glandMin } : {}) });
  }
  const panel = planPanel({
    specs: [...autoPanel, ...(options.panelParts || [])], types: options.toolbox?.panel || [], analysis, rules, p, cav, center, wall, floorTop, cavTop, zTop, z0,
    lidT, rIn, rOut, outer, fit, lipT, lipBars, standoffs, lidTubes, cornerBosses, lidHoles, screws, ports: wallPorts, groove, seal,
    obstacles, boardObstacles, boardTop: b.top, tol, lidTol, sideRoom, lidOpenings, clr,
    rfParts: rfAll.filter((pt) => !portIds.has(pt.id)).length ? rfAll.filter((pt) => !portIds.has(pt.id)) : rfAll, rfOutputs, rfBoardParts,
  });
  bom.push(...panel.bom);
  parts.push(...panel.parts);
  // Fişi rakordan geçmeyen kalıcı kablo (spec §4.4): malzeme listesinde not (montaj paftasında da, drawing.js)
  const gNote = glandNote(ports);
  if (gNote) bom.push(`Kablo girişi (${[...new Set(ports.filter((pt) => pt.glandThrough === false).map((pt) => pt.name))].join(', ')}): ${gNote}`);

  // --- Kutunun bağlanması: montaj kulakları ya da tabandan içten vida ---
  const mount = planMount({
    mount: options.mount, rules, tol, fitSel, fasteners, washers: options.toolbox?.washers || [], outer, center, z0, wall, floor,
    floorTop, rIn, rOut, cav, ports: wallPorts, panelItems: panel.items, standoffs, cornerBosses, bottomBump: panel.bottomBump || 0, bottomBumpDome: panel.bottomBumpDome || null,
    hasFeet: panel.items.some((it) => it.kind === 'foot'), p, below, seal,
  });
  bom.push(...mount.bom);
  if (mount.din) {
    const dn = mount.din;
    const where = 'DIN klipsi – kutu tabanı';
    const at = (h) => [h.x, h.y, floorTop];
    addPart({ qty: 2, kind: 'screw', standard: dn.method === 'self_tap' ? '' : 'ISO 7045', name: dn.method === 'self_tap' ? 'Plastik için diş açan vida' : 'Yıldız başlı silindir vida', size: dn.method === 'self_tap' ? 'Ø3' : 'M3', length: dn.len, material: screwMat?.tag || '', spec: 'içeriden, + pul', where, at: at(mount.floorHoles[0]) });
    if (dn.method === 'insert') addPart({ qty: 2, kind: 'insert', standard: '', name: 'Isıyla gömülen insert', size: 'M3', spec: `delik Ø${f(dn.holeD)}`, where: 'DIN klipsi', at: [mount.floorHoles[1].x, mount.floorHoles[1].y, z0 - 1], part: 'clip' });
  }
  // Taban açıklığı çakışmaları (V2.18, sabitlemeden sonra): standoff (aralayıcıda altıgenin köşe ölçüsü; alttaki havşa ve
  // somun cebi dahil), taban montaj vidası (Ø + 6 mm; edgehold.js ile aynı iz), DIN klipsi (klips dış kutusu) ve ayak
  const baseFeats = [];
  for (const s of standoffs) {
    const d = Math.max(s.insert?.kind === 'standoff' ? s.insert.sw * 1.155 : s.od || 0, s.bottomCountersink?.dTop || 0, s.nutPocket?.s ? s.nutPocket.s * 1.155 : 0);
    baseFeats.push({ x: s.x, y: s.y, r: d / 2, kind: 'standoff', by: 'standoff' });
  }
  for (const h of mount.floorHoles || []) baseFeats.push({ x: h.x, y: h.y, r: (h.d + 6) / 2, kind: 'hole', by: 'taban montaj vidası' });
  if (mount.din) {
    const dn = mount.din;
    const vs = (dn.profile || []).map((q) => q[0]);
    const pts = [-1, 1].flatMap((su) => [Math.min(...vs), Math.max(...vs)].map((v) => (dn.axis === 0 ? [dn.center[0] + su * dn.L / 2, dn.center[1] + v] : [dn.center[0] - v, dn.center[1] + su * dn.L / 2])));
    baseFeats.push({ box: { min: [Math.min(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1]))], max: [Math.max(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))] }, kind: 'din', by: 'DIN klipsi' });
  }
  for (const it of panel.items) if (it.kind === 'foot') for (const q of it.positions || []) baseFeats.push({ x: q.x, y: q.y, r: (it.pd?.d || 10) / 2, kind: 'foot', by: 'lastik ayak' });
  for (const g of faceGroups) {
    if (g.part !== 'base') continue;
    const ft = featureHit(g, baseFeats);
    g.blocked = ft ? { by: ft.by, kind: ft.kind } : null;
  }
  // Açılan taban açıklığı kart alt desteğine engeldir (destek taban plakasından yükselir)
  const baseOpenObs = faceGroups.filter((g) => g.part === 'base' && !g.blocked).map((g) => ({
    box: { min: [g.cut.min[0], g.cut.min[1], z0 - 1], max: [g.cut.max[0], g.cut.max[1], floorTop + 0.01] }, name: `${g.ports.map((fp) => fp.name).join(' + ')} taban açıklığı` }));
  // Kesim durumu: istenen ve kaçamayan özelliğe değmeyen açıklık açılır
  for (const g of faceGroups) for (const fp of g.ports) { fp.cut = !g.blocked; fp.blocked = g.blocked; }

  // --- Kart kenarı tutucu: montaj deliği yoksa (ya da istenirse) alt destek + kapak baskısı ---
  const lidItems = [];
  for (const it of panel.items) {
    if (it.face === 'lid' && Number.isFinite(it.x) && it.E) lidItems.push({ box: { min: [it.x - it.E / 2, it.y - it.E / 2, cavTop - (it.pd?.inner || 5)], max: [it.x + it.E / 2, it.y + it.E / 2, cavTop] }, name: it.title });
    for (const q of it.positions || []) {
      if (it.kind !== 'lightpipe' || !Number.isFinite(q.top)) continue;
      lidItems.push({ box: { min: [q.x - 2, q.y - 2, q.top], max: [q.x + 2, q.y + 2, cavTop] }, name: 'ışık borusu' });
      // Contalı borunun somun tarafı (V2.20): pul ve somun kapağın altında (panel.js NUT_H)
      if (it.pd?.seal === 'gasket') {
        const r = (it.pd.e || 7) / 2;
        lidItems.push({ box: { min: [q.x - r, q.y - r, cavTop - 3], max: [q.x + r, q.y + r, cavTop] }, name: 'ışık borusu somunu' });
      }
    }
  }
  // V2.18: açılan kapak açıklığı kart baskısına ve geçme koluna engeldir (kapak plakası orada yok)
  for (const o of lidOpenings) lidItems.push({ box: { min: [o.min[0], o.min[1], cavTop - 0.5], max: [o.max[0], o.max[1], zTop + 1] }, name: o.name });
  // Köşe boss'u–duvar içbükey radyüsü (GEO-CORNER-CONCAVE) duvar boyunca kavite köşesinden bu kadar uzanır (kapak dili ucu
  // lipEnd ile aynı bağıntı): kart kenarı tutucunun destek ve baskıları bu bölgeye konmaz
  const cornerReach = cplan ? cplan.Rb + Math.sqrt(Math.max(0, (RbRoot + concaveR) ** 2 - (cplan.Rb - concaveR) ** 2)) : 0;
  const edge = planEdgeHold({
    mode: options.edgeHold, hasHoles: usedHoles.length > 0, b, cav, floorTop, cavTop, rIn, fit, clr, obstacles: [...obstacles, ...baseOpenObs], standoffs, cornerBosses,
    cornerReach, lidTubes, lidHoles, floorHoles: mount.floorHoles, lidItems, rules,
  });

  // --- Geçmeli kapak (V2.3): kapaktan inen kanca kolları, gövde duvarında pencereler (snap.js) ---
  // Kollar bileşen, PCB ve kart alt desteklerinin üstünde biter; kapak baskısına, ışık borusuna, port açıklığına ve panel
  // deliklerine değmez. Kapak dili kolun iki yanında açılır (kol dile bağlı kalırsa esneyemez).
  let snap = null;
  if (lidMode === 'snap') {
    snap = planSnap({
      spec: options.snapSpec, rules, lr, cav, wall, lidT, fit, cavTop, floorTop, sideRects, ports: openPorts, seal,
      blockers: [...obstacles, ...boardObstacles, ...edge.pads.map((q) => ({ box: q, name: 'kart alt desteği' }))],
      hard: [...edge.pressers.map((q) => ({ box: q, name: 'kart baskı dili' })), ...lidItems],
      panelHoles: [...(panel.holes || []), ...(panel.spots || []), ...coverPlan.holes], toolD, toolL, cutR, gap: LIP_COMPONENT_GAP, minBridge,
      topClearance: p.topClearance,
    });
    if (snap.lipCuts.length) {
      const kept = [];
      for (const bar of lipBars) {
        const ax = lipAx(bar.side);
        let ranges = [[bar.min[ax], bar.max[ax]]];
        for (const c of snap.lipCuts) {
          if (c.side !== bar.side) continue;
          ranges = ranges.flatMap(([u0, u1]) => (c.u1 <= u0 || c.u0 >= u1 ? [[u0, u1]] : [[u0, Math.min(u1, c.u0)], [Math.max(u0, c.u1), u1]]));
        }
        for (const [u0, u1] of ranges) {
          if (u1 - u0 < LIP_MIN_LENGTH - 1e-9) continue;
          const min = [...bar.min];
          const max = [...bar.max];
          min[ax] = u0; max[ax] = u1;
          kept.push({ ...bar, min, max });
        }
      }
      lipBars.splice(0, lipBars.length, ...kept);
    }
  }

  // --- DFM kontrolleri: her bulgu dfm/catalog.js'teki bir kurala bağlıdır (rule) ---
  const proc = rules.process;
  cat = 'genel';
  const wallMeta = { measured: num(wall), unit: 'mm' };
  // Önerilen üst sınırı aşan etin uyarısı: IP kapağının gereği mi, IP kontrollerinden sonra karara bağlanır (wallHigh);
  // kapak kenarı rijitliğinin bu vida yerleşiminde istediği en ince et IP-CLAMP-PITCH'te hesaplanır (ipClampNeed)
  let wallHigh = null;
  let ipClampNeed = null;
  let ipClampGap = null;
  if (wall < rules.min_wall - 1e-9) {
    add('error', `Et kalınlığı ${f(wall)} mm, ${rules.label} için en az ${f(rules.min_wall)} mm olmalı.`,
      { key: 'wall', value: rules.min_wall, label: `${f(rules.min_wall)} mm uygula` }, null, 'GEN-WALL-MIN', { ...wallMeta, limit: rules.min_wall, op: '>=' });
  } else if (seal && wall > rules.recommended_wall_max && wall <= groove.rimNeed + 0.5 && proc !== 'injection') {
    add('info', `Et kalınlığı ${f(wall)} mm: ${seal.label} conta kanalı için önerilen aralığın üst sınırı (${f(rules.recommended_wall_max)} mm) aşıldı.`,
      null, null, 'GEN-WALL-RANGE', { ...wallMeta, limit: rules.recommended_wall_max, op: '<=' });
  } else if (wall < rules.recommended_wall_min || wall > rules.recommended_wall_max) {
    const low = wall < rules.recommended_wall_min;
    add('warn', `Et kalınlığı ${f(wall)} mm, ${rules.label} için önerilen aralığın (${f(rules.recommended_wall_min)}–${f(rules.recommended_wall_max)} mm) ${low ? 'altında' : 'üstünde'}.` +
      (seal && proc === 'injection' && !low ? ' Enjeksiyonda kalın duvar çöküntü ve uzun soğuma süresi demek; IP için duvar yerine çevresel flanş (sonraki sürüm) daha uygun.' : ''),
      low ? { key: 'wall', value: rules.recommended_wall_min, label: `${f(rules.recommended_wall_min)} mm uygula` } : null, null, 'GEN-WALL-RANGE',
      { ...wallMeta, limit: [rules.recommended_wall_min, rules.recommended_wall_max], op: 'in' });
    if (!low) wallHigh = checks[checks.length - 1];
  } else {
    add('ok', `Et kalınlığı ${f(wall)} mm, önerilen aralıkta (${f(rules.recommended_wall_min)}–${f(rules.recommended_wall_max)} mm).`,
      null, null, 'GEN-WALL-RANGE', { ...wallMeta, limit: [rules.recommended_wall_min, rules.recommended_wall_max], op: 'in' });
  }
  // İç köşe radyüsü: CNC'de takım kuralı (CNC-CORNER-TOOL, tek bulgu), diğer süreçlerde kural dosyasının en azı
  if (proc !== 'cnc' && rIn < rules.corner_radius_min - 1e-6) {
    add('warn', `İç köşe radyüsü ${f(rIn)} mm, ${rules.label} için kural değerinin (${f(rules.corner_radius_min)} mm) altında.`,
      { key: 'cornerRadius', value: rules.corner_radius_min, label: `${f(rules.corner_radius_min)} mm uygula` }, null, 'GEN-CORNER-MIN',
      { measured: num(rIn), limit: rules.corner_radius_min, op: '>=', unit: 'mm' });
  }

  // Kapak ayrı malzemeden
  if (mixedLid) {
    add('info', `Kapak ${lr.label} (${{ fdm: 'FDM', cnc: 'CNC', injection: 'enjeksiyon' }[lr.process] || lr.process}), gövde ${rules.label}: kapak kalınlığı ${f(lidT)} mm${lidT > wall + 1e-6 ? ` (kapak malzemesinin en az et kalınlığı)` : ''}; kapak dili boşluğu iki malzemenin ortalaması${cteMismatch > 0.005 ? ` + ısıl genleşme farkı payı ${f(cteMismatch)} mm (çalışma aralığı ${tc(tempRange.lo)}…${tc(tempRange.hi)} °C, 20 °C'ye göre)` : ''} = ${f(fit)} mm/kenar.`,
      null, null, 'LID-MIXED', { part: 'lid' });
  }

  // --- Dil–ağız tolerans zinciri (V2.20, LID-FIT-STACK): son geometriden; gövde ve kapak toleransları ayrı; farklı malzemede
  // ısıl genleşme farkı çalışma aralığının uçlarında. Düzey: en kötü sıcaklıkta anma boşluk < 0 hata (kesin sıkışır), RSS < 0
  // uyarı, yalnız en kötü durum (iki parça birden sınırda) < 0 bilgi, değilse tamam. Bol geçme yalnız bütün eksenlerde RSS'te ve
  // anmada boşluk bırakıyorsa önerilir ---
  cat = 'kapak';
  const fitStack = lidFitStack({ cav, lipBars, tol, lidTol, mixed: mixedLid, cteBody: rules.cte_um_mk, cteLid: lr.cte_um_mk, range: tempRange });
  const stackData = { axes: fitStack.axes, worst: fitStack.worst, share: fitStack.share, dAlpha: fitStack.dAlpha };
  if (fitStack.worst) {
    const w = fitStack.worst;
    const thermalOn = fitStack.dAlpha !== 0;
    const tolTxt = `gövde ağzı ${f(w.mouth)} ±${f(w.tolBody)} mm, kapak dili ${f(w.lip)} ±${f(w.tolLid)} mm` +
      (mixedLid ? ' (iki malzemenin toleransı ayrı ve bağımsız)' : ' (aynı malzeme: boy payının dörtte biri)') +
      (thermalOn && w.thermal < -0.005 ? `; ${tc(w.tWorst)} °C'de ısıl genleşme farkı boşluğu ${f(-w.thermal)} mm daraltır` : '');
    const fm = (v) => tc(f(v)); // eksi boşlukta eksi işareti
    const head = `Dil–ağız boşluğu (kenar başına, ${w.axis} ekseninde${thermalOn ? `, ${tc(tempRange.lo)}…${tc(tempRange.hi)} °C` : ''}): ` +
      `en az ${fm(w.min)} / anma ${fm(w.nom)} / en çok ${fm(w.max)} mm; ${tolTxt}.`;
    const meta = { measured: num(w.min), limit: 0, op: '>=', unit: 'mm' };
    if (fitSel.lid === 'press') {
      add('info', `Sıkı geçme: dil–ağız boşluğu kenar başına en az ${fm(w.min)} / anma ${fm(w.nom)} / en çok ${fm(w.max)} mm (eksi değer sıkılıktır); ${tolTxt}. İlk parçada takılıp çıkarılarak denenmeli.`,
        null, null, 'LID-FIT-STACK', meta);
    } else {
      const level = w.nomWorst < 0 ? 'error' : w.rss < 0 ? 'warn' : w.min < 0 ? 'info' : 'ok';
      let fix = null;
      if ((level === 'error' || level === 'warn') && fitSel.lid !== 'loose') {
        const fitLoose = mixedLid
          ? Math.round(((lidGap(tol, 'loose', fitL) + lidGap(lidTol, 'loose', fitL)) / 2 + cteMismatch) * 100) / 100
          : lidGap(tol, 'loose', fitL);
        if (fitLoose > fit && fitStack.withGap(fitLoose - fit).every((a) => a.rss >= 0 && a.nomWorst >= 0)) fix = { key: 'fitLid', value: 'loose', label: 'Bol geçme' };
      }
      const tail = {
        ok: ' En kötü durumda da boşluk kalır.',
        info: ` En kötü durumda sıkışma riski: iki parça birden tolerans sınırındaysa en küçük boşluk ${fm(w.min)} mm; istatistiksel (RSS) en küçük boşluk ${fm(w.rss)} mm. İlk parçada geçme denenmeli.`,
        warn: ` Toleranslarla sıkışma riski: istatistiksel (RSS) toplamda da boşluk kalmıyor (${fm(w.rss)} mm).`,
        error: ` Kesin sıkışma riski: ${tc(w.tWorst)} °C'de anma ölçülerde bile dil ağza sıkışır (boşluk ${fm(w.nomWorst)} mm).`,
      }[level];
      const cure = level === 'error' || level === 'warn'
        ? (fix ? ' Bol geçme boşluğu artırır.' : ' Bol geçme de yetmiyor: kapak boşluğu (tolerans düzeltmesi) büyütülmeli, daha dar toleranslı süreç ya da genleşmesi gövdeye yakın kapak malzemesi seçilmeli.')
        : '';
      add(level, `${head}${tail}${cure}`, fix, null, 'LID-FIT-STACK', meta);
    }
  }

  // --- Sürece özgü kontroller: gövde kendi kurallarıyla (rules); kapak ayrı malzeme/süreçten ise kapak kurallarıyla (lr),
  // bulgular part: 'lid' etiketli. Aynı malzemede kapak gövdenin kontrollerine dahildir (eski davranış).
  cat = 'surec';
  const lidOwn = mixedLid;
  const lidMeta = (m = {}) => ({ ...m, part: 'lid' });
  // Kapak plakasından aşağı inen en uzun özellik (dil ya da vida borusu)
  const lidFeatH = Math.max(0, ...lidTubes.map((t) => t.length || 0), ...lipBars.map((l) => l.depth || 0), ...(snap ? snap.arms.map((a) => a.zRoot - a.zTip) : []),
    ...notchTabs.map((t) => t.h));
  const WARP_MATERIALS = ['abs', 'asa', 'pc', 'pa12'];
  if (proc === 'fdm') {
    const nz = rules.process_params.nozzle_diameter;
    const n = wall / nz;
    if (Math.abs(n - Math.round(n)) > 0.05) {
      const up = Math.round(Math.ceil(n - 1e-9) * nz * 100) / 100;
      add('warn', `Et kalınlığı ${f(wall)} mm, ${f(nz)} mm nozul çapının katı değil; çevreler arasında boşluk kalabilir. ${f(Math.floor(n) * nz)} veya ${f(up)} mm önerilir.`,
        { key: 'wall', value: up, label: `${f(up)} mm uygula` }, null, 'FDM-WALL-NOZZLE', { ...wallMeta, limit: up, op: 'multiple' });
    } else {
      add('ok', `Et kalınlığı ${f(wall)} mm, nozul çapının katı (${Math.round(n)} çevre).`, null, null, 'FDM-WALL-NOZZLE', { ...wallMeta, limit: num(Math.round(n) * nz), op: 'multiple' });
    }
    if (rIn < nz - 1e-6) {
      add('warn', `İç köşe radyüsü ${f(rIn)} mm, ${f(nz)} mm nozul çapından küçük: dikey köşe baskıda nozul çapı kadar yuvarlak çıkar, model ile parça örtüşmez.`,
        { key: 'cornerRadius', value: ceil005(nz), label: `${f(ceil005(nz))} mm uygula` }, null, 'FDM-CORNER-NOZZLE', { measured: num(rIn), limit: nz, op: '>=', unit: 'mm' });
    }
    // Destek gereksinimi tasarımdan türetilir: uzun pencere köprüleri ve büyük yatay delikler
    const sag = [];
    for (const pt of openPorts) {
      const bw = pt.roof > 0 ? pt.roofFlat : pt.openWidth; // pahlı açıklıkta düz kalan köprü
      if (pt.style === 'window' && bw > 10) sag.push(`${pt.name} penceresi (${f(bw)} mm köprü)`);
    }
    for (const it of panel.items) {
      if (['-X', '+X', '-Y', '+Y'].includes(it.face) && it.pd?.hole && it.pd.hole.d >= 8 && it.pd.hole.shape !== 'D') sag.push(`${it.title} deliği (Ø${f(it.pd.hole.d)})`);
    }
    const orient = lidOwn && lr.process !== 'fdm' ? 'Gövde ağzı yukarı basılır' : 'Gövde ağzı yukarı, kapak dış yüzü tablaya gelecek şekilde basılır';
    if (!sag.length) {
      add('ok', `${orient}: duvarlar dik, köprüler ≤ 10 mm, destek gerekmez.`, null, null, 'FDM-PRINT-ORIENT');
    } else {
      add('info', `${orient}; destek gerekmez ama ${sag.slice(0, 3).join(', ')}${sag.length > 3 ? '…' : ''} köprü olarak basılır ve sarkabilir.`,
        null, null, 'FDM-PRINT-ORIENT');
    }
    if (WARP_MATERIALS.includes(rules.material)) {
      add('info', `${rules.label} soğurken çeker: ${f(outer.L)} × ${f(outer.W)} mm tabanda köşeler tabladan kalkabilir. Kapalı yazıcı, brim ve düşük fan önerilir; köşe radyüsü ve taban pahı çarpılmayı azaltır.`,
        null, null, 'FDM-WARP', { measured: num(Math.max(outer.L, outer.W)), unit: 'mm' });
    }
  }
  if (lidOwn && lr.process === 'fdm') {
    // Kapak FDM (gövdeden farklı malzeme/süreç): kapak kalınlığı kapak malzemesinin nozul çapının katı olmalı
    const nzL = lr.process_params?.nozzle_diameter || 0.4;
    const nL = lidT / nzL;
    const lMeta = lidMeta({ measured: num(lidT), unit: 'mm', op: 'multiple' });
    if (Math.abs(nL - Math.round(nL)) > 0.05) {
      const upL = Math.round(Math.ceil(nL - 1e-9) * nzL * 100) / 100;
      add('warn', `Kapak kalınlığı ${f(lidT)} mm, ${lr.label} için ${f(nzL)} mm nozul çapının katı değil; çevreler arasında boşluk kalabilir. Kapak kalınlığı et kalınlığından türetilir (en az ${f(lr.min_wall)} mm); ${f(upL)} mm önerilir.`,
        null, null, 'FDM-WALL-NOZZLE', { ...lMeta, limit: upL });
    } else {
      add('ok', `Kapak kalınlığı ${f(lidT)} mm, ${lr.label} nozul çapının katı (${Math.round(nL)} katman çevresi).`, null, null, 'FDM-WALL-NOZZLE', { ...lMeta, limit: num(Math.round(nL) * nzL) });
    }
    if (proc !== 'fdm') add('info', 'Kapak FDM: dış yüzü tablaya gelecek şekilde basılır; delikler kapak malzemesinin telafisiyle çizildi.', null, null, 'FDM-PRINT-ORIENT', { part: 'lid' });
    if (WARP_MATERIALS.includes(lr.material)) {
      add('info', `Kapak ${lr.label} soğurken çeker: ${f(outer.L)} × ${f(outer.W)} mm kapakta köşeler tabladan kalkabilir. Kapalı yazıcı, brim ve düşük fan önerilir.`,
        null, null, 'FDM-WARP', lidMeta({ measured: num(Math.max(outer.L, outer.W)), unit: 'mm' }));
    }
  }

  // Cep derinliği / freze çapı (CNC-POCKET-DEPTH): ≤ max_depth_ratio (kural dosyası, 4×D) uygun, üstü uyarı. 10×D üstü ya da
  // Ø1 mm ve daha küçük frezeyle 9,52 mm'den derin cep işlenemez (treat.js cncDepthMachinable: CNC-06, CNC-05): hata. Hata
  // düzeltmesi bu derinliği işleyebilen en küçük standart freze (yalnız öneri; döngü uygulamaz).
  // Gövde ve kapak ikisi de CNC ise aynı freze çapı seçeneğini (options.toolDiameter) paylaşır: hata düzeltmesi iki parçanın
  // en derin işlemesini karşılayan frezeyi önerir (biri için yeterli çap diğerini hatada bırakmasın). Gövde iç köşe radyüsü
  // önerilen frezenin 1,3 × yarıçap kuralının altındaysa düzeltme o radyüsü de taşır (with.cornerRadius): radyüs kilitliyse
  // arayüz onu da uygular, kilitli değilse döngü zaten CNC-CORNER-TOOL ile yükseltir.
  const sharedTool = proc === 'cnc' && lr.process === 'cnc';
  const cutDepth = sharedTool ? Math.max(cavTop - floorTop, lidFeatH) : null;
  const cutterFix = (sug) => {
    const fx0 = toolFix(sug);
    if (proc !== 'cnc') return fx0;
    const rN = cncCornerLimits(rules, sug).rNeed;
    if (!(rIn < rN - 1e-6)) return fx0;
    return { ...fx0, label: `Ø${f(sug)} mm freze ve R${f(rN)} iç köşe seç`, with: { cornerRadius: rN } };
  };
  const depthCheck = (depthV, toolV, maxR, lead, warnTail, okText, meta = {}) => {
    const ratio = depthV / toolV;
    const m = { ...meta, measured: num(ratio), limit: maxR, op: '<=', unit: '×D' };
    if (!cncDepthMachinable(depthV, toolV)) {
      const own = stdCutterForDepth(depthV);
      const sug = own && sharedTool ? stdCutterForDepth(cutDepth) ?? own : own;
      const partNote = sug && own && sug > own + 1e-9
        ? `; ${meta.part === 'lid' ? 'kapak' : 'gövde'} için Ø${f(own)} yeterli ama aynı freze ${meta.part === 'lid' ? 'gövde cebini de' : 'kapağı da'} işler` : '';
      const small = ratio <= CNC_DEPTH_RATIO_MAX + 1e-9; // oran uygun, sınır küçük frezenin derinliği (CNC-05)
      const why = small ? `Ø${f(CNC_SMALL_TOOL)} mm ve daha küçük frezeyle en fazla ${f(CNC_SMALL_TOOL_DEPTH)} mm derinlik işlenebilir`
        : `${f(CNC_DEPTH_RATIO_MAX)}×D'nin üstü uzatılmış takımla da işlenemez`;
      add('error', `${lead} Ø${f(toolV)} takım için ${f(ratio)}×D: ${why}. ${sug ? `En az Ø${f(sug)} mm freze seçilmeli (öneri ≤ ${f(maxR)}×D${partNote})` : 'Daha büyük freze seçilmeli'} ya da parça yükseklikte bölünmeli.`,
        sug && sug > toolV + 1e-9 ? cutterFix(sug) : null, null, 'CNC-POCKET-DEPTH',
        small ? { ...meta, measured: num(depthV), limit: CNC_SMALL_TOOL_DEPTH, op: '<=', unit: 'mm' } : { ...m, limit: CNC_DEPTH_RATIO_MAX });
    } else if (ratio > maxR) {
      // Öneri: oranı sınırın altına indiren en küçük standart freze (yalnız öneri, döngü uygulamaz; gövde iç köşe radyüsü
      // yeni frezenin 1,3 × yarıçapının altındaysa düzeltme radyüsü de taşır, cutterFix)
      const up = STD_CUTTERS.find((c) => c > toolV + 1e-9 && depthV / c <= maxR + 1e-9) ?? null;
      add('warn', `${lead} Ø${f(toolV)} takım için ${f(ratio)}×D (öneri ≤ ${f(maxR)}×D). ${warnTail}`, up ? cutterFix(up) : null, null, 'CNC-POCKET-DEPTH', m);
    } else {
      add('ok', okText(ratio), null, null, 'CNC-POCKET-DEPTH', m);
    }
  };
  if (proc === 'cnc') {
    const tool = toolD;
    // Tek kural: takım yarıçapının altı işlenemez (hata), 1,3 × takım yarıçapının altı takımı köşede tam temasa sokar (uyarı).
    // Sınırlar seçilen frezeden türetilir (treat.js cncCornerLimits; freze seçilmediyse kural dosyasının corner_radius_min tabanı).
    const cl = cncCornerLimits(rules, options.toolDiameter);
    const { rNeed, rMin } = cl;
    const depth = cavTop - floorTop;
    // Seçenek: bu köşe radyüsüyle 1,3 × yarıçap kuralını sağlayan en büyük standart freze (köşe radyüsü kilitliyse işe yarar);
    // yalnız bulguyu gerçekten gideriyorsa ve cep derinliğini işleyebiliyorsa önerilir
    const tFit = stdCutterAtMost((2 * rIn) / 1.3);
    const fitOk = tFit && tFit < tool - 1e-9 && rIn >= cncCornerLimits(rules, tFit).rNeed - 1e-6 && cncDepthMachinable(depth, tFit);
    const cornerAlt = (cf) => (fitOk ? { fixes: [cf, toolFix(tFit)] } : {});
    const cMeta = { measured: num(rIn), limit: rNeed, op: '>=', unit: 'mm' };
    const floorText = cl.user ? `Ø${f(tool)} yarıçapı + ${f(cl.pad)} mm` : `kural ${f(rules.corner_radius_min)} mm, Ø${f(tool)} yarıçapı ${f(cl.rTool)} mm`;
    if (rIn < rMin - 1e-6) {
      const cf = { key: 'cornerRadius', value: rNeed, label: `${f(rNeed)} mm uygula` };
      add('error', `İç köşe radyüsü ${f(rIn)} mm, Ø${f(tool)} takımla işlenemez: en az ${f(rMin)} mm (${floorText}) gerekir, ${f(rNeed)} mm (1,3 × takım yarıçapı) önerilir.`,
        cf, null, 'CNC-CORNER-TOOL', { ...cMeta, ...cornerAlt(cf) });
    } else if (rIn < rNeed - 1e-6) {
      const cf = { key: 'cornerRadius', value: rNeed, label: `${f(rNeed)} mm uygula` };
      add('warn', `İç köşe radyüsü ${f(rIn)} mm, Ø${f(tool)} takımın yarıçapına çok yakın: takım köşede tam temasla keser (titreşim, kötü yüzey). ${f(rNeed)} mm (1,3 × takım yarıçapı) önerilir.`,
        cf, null, 'CNC-CORNER-TOOL', { ...cMeta, ...cornerAlt(cf) });
    } else {
      add('ok', `İç köşe radyüsü ${f(rIn)} mm ≥ ${f(rNeed)} mm (1,3 × Ø${f(tool)} takım yarıçapı = ${f(1.3 * cl.rTool)} mm${rNeed > ceil005(1.3 * cl.rTool) + 1e-6 ? `; en az ${f(rMin)} mm` : ''}).`, null, null, 'CNC-CORNER-TOOL', cMeta);
    }
    // Radyüs/derinlik: R ≥ d/4 ideal, d/8'e kadar mümkün (Xometry) — yalnızca öneri, döngü uygulamaz
    const rIdeal = ceil005(depth / 4);
    const rPossible = ceil005(depth / 8);
    if (rIn < rPossible - 1e-6) {
      add('warn', `İç köşe radyüsü ${f(rIn)} mm, ${f(depth)} mm cep derinliğinin 1/8'inden (${f(rPossible)} mm) küçük: uzun, ince takım gerekir; süre ve maliyet artar. R ≥ ${f(rIdeal)} mm (derinlik/4) idealdir.`,
        { key: 'cornerRadius', value: rPossible, label: `${f(rPossible)} mm yap`, auto: false }, null, 'CNC-CORNER-DEPTH', { measured: num(rIn), limit: rPossible, op: '>=', unit: 'mm' });
    } else if (rIn < rIdeal - 1e-6) {
      add('info', `İç köşe radyüsü ${f(rIn)} mm, ${f(depth)} mm cep derinliği için işlenebilir (≥ derinlik/8); ideal R ≥ derinlik/4 = ${f(rIdeal)} mm.`,
        { key: 'cornerRadius', value: rIdeal, label: `${f(rIdeal)} mm yap`, auto: false }, null, 'CNC-CORNER-DEPTH', { measured: num(rIn), limit: rIdeal, op: '>=', unit: 'mm' });
    } else {
      add('ok', `İç köşe radyüsü ${f(rIn)} mm ≥ cep derinliği/4 (${f(rIdeal)} mm).`, null, null, 'CNC-CORNER-DEPTH', { measured: num(rIn), limit: rIdeal, op: '>=', unit: 'mm' });
    }
    depthCheck(depth, tool, rules.process_params.max_depth_ratio, `Cep derinliği ${f(depth)} mm,`,
      'Daha büyük takım ve iç köşe radyüsü (ör. Ø6 için ≥ 3,9 mm) ya da gövdeyi yükseklikte ikiye bölmek gerekebilir.',
      (ratio) => `Cep derinliği ${f(depth)} mm, Ø${f(tool)} takım için uygun (${f(ratio)}×D).`);
  }
  if (lr.process === 'cnc') {
    // Kapak plakadan işlenir: dil ve borular plaka yüzeyinden aşağı iner, çevreleri takım boyunca boşaltılır. Kapak gövdeyle
    // aynı malzemede olsa da (CNC kapak) bu derinlik kapağın kendi işleme derinliğidir; bulgu kapak parçasıyla etiketlenir.
    if (lidOwn && proc !== 'cnc') add('info', `Kapak CNC (${lr.label}): dil uçları ve borular takım yarıçapına göre işlenir.`, null, null, 'LID-MIXED', { part: 'lid' });
    if (lidFeatH > 0) {
      depthCheck(lidFeatH, toolL, lr.process_params?.max_depth_ratio || 4, `Kapakta ${f(lidFeatH)} mm boyundaki dil/borular`,
        'Uzun takım, titreşim ve çok malzeme kaldırma: daha büyük takım ya da hazır metal aralayıcı önerilir.',
        (ratio) => `Kapaktaki dil/borular (${f(lidFeatH)} mm) Ø${f(toolL)} takımla ${f(ratio)}×D derinlikte işlenir.`, { part: 'lid' });
    }
  }

  // Enjeksiyon: boss duvarı ≤ 0,6·t (en kötü durum raporlanır)
  const bossWallCheck = (bosses, part) => {
    if (!bosses.length) return;
    const over = bosses.filter((q) => q.w > 0.6 * q.t + 1e-6);
    const worst = bosses.reduce((a, q) => (q.w / q.t > a.w / a.t ? q : a));
    const bMeta = { measured: num(worst.w), limit: num(0.6 * worst.t), op: '<=', unit: 'mm', ...(part ? { part } : {}) };
    if (over.length) {
      add('warn', `Boss duvarı ${f(worst.w)} mm (${worst.what}, ${f(worst.x)}; ${f(worst.y)}), ${f(worst.t)} mm et kalınlığının %60'ını (${f(0.6 * worst.t)} mm) aşıyor; ${over.length}/${bosses.length} boss'ta karşı yüzde çöküntü riski. Boss içten boşaltılmalı ve yan duvara kaburgayla bağlanmalı.`,
        null, null, 'INJ-BOSS-WALL', bMeta);
    } else {
      add('ok', `${bosses.length} ${part === 'lid' ? 'kapak borusunun' : "boss'un"} duvarı ≤ 0,6 × et kalınlığı (en kalın ${f(worst.w)} mm).`, null, null, 'INJ-BOSS-WALL', bMeta);
    }
  };
  // Kapak dili kalınlığı / kapak kalınlığı (dil kapak plakasından çıkar)
  const lipRatioCheck = (lrules) => {
    const ratio = lipT / lidT;
    const lm = { measured: num(ratio), limit: lrules.rib_ratio_max, op: '<=', unit: '', part: 'lid' };
    if (ratio > lrules.rib_ratio_max) {
      add('warn', `Kapak dili kalınlığı ${f(lipT)} mm, ${f(lidT)} mm kapak kalınlığının %${Math.round(ratio * 100)}'i: çöküntü (sink) riski. En fazla %${Math.round(lrules.rib_ratio_max * 100)} önerilir.`,
        null, null, 'INJ-LIP-RATIO', lm);
    } else {
      add('ok', `Kapak dili / kapak kalınlığı oranı %${Math.round(ratio * 100)}: çöküntü riski düşük.`, null, null, 'INJ-LIP-RATIO', lm);
    }
  };
  // Kapak kalıp çıkma açısı (kapak kendi kalıbında −Z yönünde çıkar). Her yüzey kendi derinliğiyle (treat.js injectionDraft):
  // plaka yan yüzü kapak kalınlığı kadar, dil ve vida boruları plakadan aşağı indikleri boy kadar derindir; dil ayrıca en az
  // 2° (IM-24/IM-39). limits (plate/lip/tube) katı model sonrası incelemede (review.js) satır satır kullanılır.
  const lidDraftCheck = (lrules, label) => {
    const lipH = Math.max(0, ...lipBars.map((l) => l.depth || 0));
    const tubeH = Math.max(0, ...lidTubes.map((t) => t.length || 0));
    const plateLimit = injectionDraft(lidT, lidT, lrules.draft_angle_min);
    const lipLimit = lipH > 0 ? Math.max(LID_LIP_DRAFT, injectionDraft(lidT + lipH, lidT, lrules.draft_angle_min)) : null;
    // Borular: treat.js lidTubeDraft (katı modeldeki boru çıkma açısıyla aynı formül)
    const tubeLimit = tubeH > 0 ? lidTubeDraft(lidT, tubeH, lrules.draft_angle_min) : null;
    // Kart baskı dilleri (kart kenarı tutucu) borular gibi plakadan aşağı iner: aynı formül, kendi boyuyla (treat.js presserDraftDeg)
    const presserH = Math.max(0, ...edge.pressers.map((q) => cavTop - q.min[2]));
    const presserLimit = presserH > 0 ? lidTubeDraft(lidT, presserH, lrules.draft_angle_min) : null;
    // Geçme kancası kolları da plakadan aşağı iner: aynı formül, kol + kanca boyuyla (snap.js armDraftDeg)
    const snapH = snap ? Math.max(0, ...snap.arms.map((a) => a.zRoot - a.zTip)) : 0;
    const snapLimit = snapH > 0 ? lidTubeDraft(lidT, snapH, lrules.draft_angle_min) : null;
    // V2.12: çentik dolgu dilleri de plakadan aşağı iner: aynı formül, en uzun dilin boyuyla (treat.js tabDraftDeg)
    const tabH = Math.max(0, ...notchTabs.map((t) => t.h));
    const tabLimit = tabH > 0 ? lidTubeDraft(lidT, tabH, lrules.draft_angle_min) : null;
    const parts = [`plaka yan yüzüne en az ${f(plateLimit)}°`];
    if (lipLimit !== null) parts.push(`${f(lipH)} mm boyundaki dile (uç yüzleri dahil) en az ${f(lipLimit)}°`);
    if (tubeLimit !== null) parts.push(`${f(tubeH)} mm boyundaki vida borularına en az ${f(tubeLimit)}°`);
    if (presserLimit !== null) parts.push(`${f(presserH)} mm boyundaki kart baskı dillerine en az ${f(presserLimit)}°`);
    if (snapLimit !== null) parts.push(`${f(snapH)} mm boyundaki geçme kancası kollarına (uç yüzleri dahil) en az ${f(snapLimit)}°`);
    if (tabLimit !== null) parts.push(`${f(tabH)} mm boyundaki çentik dolgu dillerine en az ${f(tabLimit)}°`);
    add('info', `${label ? `Kapak (${label})` : 'Kapak'} kalıp çıkma açısı: ${parts.join(', ')} draft uygulanmalı; katı modelde uygulandığı oluşturma sonrası doğrulanır.${tubeH > 0 ? ' Vida geçiş delikleri düz (açısız) maça pimiyle açılır.' : ''}`,
      null, null, 'INJ-DRAFT', lidMeta({ limit: Math.max(plateLimit, lipLimit ?? 0, tubeLimit ?? 0, presserLimit ?? 0, snapLimit ?? 0, tabLimit ?? 0),
        limits: { plate: plateLimit, lip: lipLimit, tube: tubeLimit, ...(presserLimit !== null ? { presser: presserLimit } : {}), ...(snapLimit !== null ? { snap: snapLimit } : {}),
          ...(tabLimit !== null ? { tab: tabLimit } : {}) }, op: '>=', unit: '°' }));
  };
  const nf4 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 4 });
  if (proc === 'injection') {
    // Draft: katı modelle aynı formül (treat.js injectionDraft — tek kaynak): dış duvarın kalıp derinliği (ağız – taban altı)
    const depthInj = cavTop - z0;
    const draftNeed = injectionDraft(depthInj, wall, rules.draft_angle_min);
    add('info', `Kalıp çıkma açısı: ${f(depthInj)} mm derin yan duvarlara ve iç yüzeylere en az ${f(draftNeed)}° draft uygulanmalı (Protolabs derinlik×et tablosu, 25 mm derinlik başına ~1°, en az 1°); katı modelde uygulandığı oluşturma sonrası doğrulanır.`,
      null, null, 'INJ-DRAFT', { limit: draftNeed, op: '>=', unit: '°', part: 'base' });
    // İç köşe ≥ 0,5·t (DuPont/Ticona), o anki et kalınlığıyla: IP'de duvar conta payına önce yükselir (döngüde
    // et kalınlığı köşe radyüsünden önce değişir); kilitli duvarda kullanıcının değeri geçerlidir
    const rInj = Math.max(0.5 * wall, 0.5);
    if (rIn < rInj - 1e-6) {
      add('warn', `İç köşe radyüsü ${f(rIn)} mm, ${f(wall)} mm et kalınlığının yarısından (${f(rInj)} mm) küçük: köşede gerilme yığılması artar (Kt ≈ 1,5 → 3) ve dolum zorlaşır.`,
        { key: 'cornerRadius', value: ceil005(rInj), label: `${f(ceil005(rInj))} mm uygula` }, null, 'INJ-CORNER-RADIUS', { measured: num(rIn), limit: num(rInj), op: '>=', unit: 'mm' });
    } else {
      add('ok', `İç köşe radyüsü ${f(rIn)} mm ≥ 0,5 × et kalınlığı; dış radyüs ${f(rOut)} mm = iç + et (köşede üniform et).`, null, null, 'INJ-CORNER-RADIUS',
        { measured: num(rIn), limit: num(rInj), op: '>=', unit: 'mm' });
    }
    if (!lidOwn) {
      lipRatioCheck(rules);
      lidDraftCheck(rules, null); // aynı malzemede kapak da kalıplanır: kendi derinlikleriyle
    }
    // Üniform et: kalın bloklar ve ani kalınlık değişimleri tasarımdan çıkarılır
    const thick = [];
    const fr = floor / wall;
    if (fr < 0.6 || fr > 1 / 0.6) thick.push(`taban ${f(floor)} mm / duvar ${f(wall)} mm`);
    if (cornerBosses.length) {
      const nE = cornerBosses.filter((c) => c.edge).length;
      thick.push(nE ? `${cornerBosses.length - nE} köşe boss'u duvar köşesine, ${nE} kenar boss'u duvara dolu blokla bağlı (Ø${f(cornerBosses[0].od)})`
        : `${cornerBosses.length} köşe boss'u duvar köşesine dolu blokla bağlı (Ø${f(cornerBosses[0].od)})`);
    }
    if (edge.pads.length) thick.push(`${edge.pads.length} kart kenarı desteği dolu blok`);
    if (!lidOwn && lidHoles.some((hh) => hh.pad)) thick.push('kapak altındaki köşe vidası yastıkları');
    for (const it of panel.items) {
      if (it.spot && it.pd?.panelMax && it.face !== 'lid' && it.pd.panelMax / wall < 0.6) thick.push(`${it.title} lambası duvarı ${f(it.pd.panelMax)} mm'ye inceltiyor (%${Math.round((100 * it.pd.panelMax) / wall)})`);
    }
    if (!thick.length) {
      const same = Math.abs(lidT - wall) < 1e-6 && Math.abs(floor - wall) < 1e-6;
      add('ok', lidOwn
        ? `Taban ${f(floor)} mm ve duvar ${f(wall)} mm üniform; kapak ayrı parça (${lr.label}, ${f(lidT)} mm). Kalın blok ya da ani kalınlık değişimi yok.`
        : same ? `Taban, duvar ve kapak aynı kalınlıkta (${f(wall)} mm); kalın blok ya da ani kalınlık değişimi yok.`
          : `Taban ${f(floor)} mm, duvar ${f(wall)} mm, kapak ${f(lidT)} mm; kalın blok ya da ani kalınlık değişimi yok.`,
      null, null, 'INJ-UNIFORM-WALL', { measured: num(fr), unit: '' });
    } else {
      add('warn', `Et kalınlığı üniform değil: ${thick.join('; ')}. Kalın bölgeler çöküntü (sink) ve boşluk yapar; içten boşaltılmalı, kalınlık geçişi ≥ 3:1 eğimle yapılmalı.`,
        null, null, 'INJ-UNIFORM-WALL');
    }
    // Boss duvarı ≤ 0,6·t: tüm standoff, köşe boss'ları ve (kapak aynı malzemedense) kapak boruları
    bossWallCheck([
      ...standoffs.filter((s) => s.integral !== false).map((s) => ({ w: (s.od - s.holeD) / 2, t: wall, what: 'standoff', x: s.x, y: s.y })),
      ...(lidOwn ? [] : lidTubes.map((t) => ({ w: (t.od - t.holeD) / 2, t: lidT, what: 'kapak borusu', x: t.x, y: t.y }))),
      ...cornerBosses.map((c) => ({ w: (c.od - c.holeD) / 2, t: wall, what: c.edge ? "kenar boss'u" : "köşe boss'u", x: c.x, y: c.y })),
    ], null);
    add('info', `Çekme payı %${f(rules.shrink_factor * 100)}: kalıp ölçüsü = parça ölçüsü × ${nf4.format(1 + rules.shrink_factor)}.`, null, null, 'INJ-SHRINK');
  }
  if (lidOwn && lr.process === 'injection') {
    // Kapak kendi kalıbında, −Z yönünde çıkar: plaka yan yüzü + dil + borular
    lidDraftCheck(lr, lr.label);
    lipRatioCheck(lr);
    if (lidHoles.some((hh) => hh.pad)) {
      add('warn', 'Kapak et kalınlığı üniform değil: kapak altındaki köşe vidası yastıkları dolu blok. Kalın bölgeler çöküntü (sink) yapar; içten boşaltılmalı.', null, null, 'INJ-UNIFORM-WALL', { part: 'lid' });
    } else {
      add('ok', `Kapak ${f(lidT)} mm; kalın blok ya da ani kalınlık değişimi yok.`, null, null, 'INJ-UNIFORM-WALL', lidMeta({ measured: num(lidT), unit: 'mm' }));
    }
    bossWallCheck(lidTubes.map((t) => ({ w: (t.od - t.holeD) / 2, t: lidT, what: 'kapak borusu', x: t.x, y: t.y })), 'lid');
    add('info', `Kapak çekme payı %${f(lr.shrink_factor * 100)}: kalıp ölçüsü = parça ölçüsü × ${nf4.format(1 + lr.shrink_factor)}.`, null, null, 'INJ-SHRINK', { part: 'lid' });
  }

  // --- RF / anten: parçalar ad belirteçleriyle (isAntennaName/isRfName) tanınır ---
  const antennaParts = analysis.parts.filter((pt) => !pt.isBoard && pt.box && isAntennaName(pt.name) && !isConnectorName(pt.name));
  const rfModules = analysis.parts.filter((pt) => !pt.isBoard && pt.box && isRfName(pt.name) && !isConnectorName(pt.name) && !antennaParts.includes(pt));
  // Adıyla tanınan RF konnektörleri (antensiz dalda kartın RF çıkışı); SMA kılıflı diyot RF konnektörü değildir (V2.19.3)
  const rfConnectors = analysis.parts.filter((pt) => !pt.isBoard && isRfName(pt.name) && isConnectorName(pt.name) && !SMA_DIODE_RE.test(pt.name));
  // Ayrı anten parçası yoksa RF modülü (ör. Wi-Fi/Bluetooth kalkanı) anten bölgesi sayılır (rfZoneParts ile aynı)
  const antZone = antennaParts.length ? antennaParts : rfModules;
  const antNames = antZone.map((pt) => pt.name).slice(0, 2).join(', ');
  const antFocus = antZone.length ? { partId: antZone[0].id } : null;
  const conductiveBody = isRfConductive(rules);
  const lidConductive = mixedLid ? isRfConductive(lr) : conductiveBody;
  if (conductiveBody) {
    cat = 'genel';
    add('info', `${rules.label} muhafaza iletkendir: PCB ile duvar, vida ve aralayıcılar arasındaki boşluk ve topraklama yolu kontrol edilmeli.`, null, null, 'GEN-CONDUCTIVE');
  }
  cat = 'rf';
  // Dış antene bağlantı (V2.19.1): panel RF konnektörü kartın uyumlu RF çıkışına bağlı (panel.js rfLinks; u.FL'ye pigtail, kenar
  // SMA'ya kablo takımı) ve hatasız yerleşmiş olmalı. Panelde RF konnektörü olması tek başına yetmez: sığma ve bağlantı ayrı
  const rfLinks = panel.rfLinks || [];
  const rfLinked = rfLinks.length > 0;
  const rfItems = panel.items.filter((it) => it.kind === 'rf');
  // Kart tarafı elle seçildiyse (V2.19.2) bulgu bunu söyler: bağlantı adından değil kullanıcının seçiminden
  const linkText = (lk) => `kartın RF çıkışı (${lk.name}${lk.manual ? ', elle seçildi' : ''}) ${lk.title} (${FACE_LABEL[lk.face]}) üzerinden dış antene bağlanıyor`;
  const linkFocus = (lk) => (lk.partId != null ? { partId: lk.partId } : null);
  // Panel RF konnektörü bağlı değilse nedeni (V2.19.1–V2.19.2; anten dalı ve antensiz dal ortak): önce bağlı ama yerleşmemiş
  // parça; bağlanmayanlarda neden parça başına (kart tarafı otomatikse adıyla tanınan boşta çıkış yok; elle seçildiyse seçilen
  // parçanın durumu: bulunamadı, başka konnektöre bağlı, port, aile onaylanmadı ya da uyumsuz; panel.js rfUnlinkedWhy).
  // boardFix: bağlanmayan elle eklenmiş parçanın kart tarafı Gelişmiş'teki panel satırından seçilir (porttan eklenen parçanın
  // kart tarafı portun kendisidir)
  const rfPanelWhy = () => {
    const unplaced = rfItems.find((it) => it.rfLink);
    const unlinked = rfItems.filter((it) => !it.rfLink);
    let why = '';
    if (unplaced) {
      why = ` ${unplaced.title} kartın ${unplaced.rfLink.name} çıkışına bağlanır ama yerleşmedi; Panel elemanları bulgusu giderilmeli.`;
    } else if (unlinked.length) {
      const autoU = unlinked.filter((it) => !it.rfFail);
      const mates = [...new Set(autoU.flatMap((it) => it.pd?.mates || []))];
      const whys = [...new Set([...(autoU.length ? [rfUnlinkedWhy(null, mates)] : []),
        ...unlinked.filter((it) => it.rfFail).map((it) => rfUnlinkedWhy(it.rfFail, it.pd?.mates))])];
      why = ` Kartta uyumlu RF çıkışı doğrulanmadı: ${[...new Set(unlinked.map((it) => it.title))].join(', ')} kartın radyosuna bağlanamaz (${whys.join('; ')}); kablo malzeme listesine eklenmedi.`;
    }
    const boardIt = unplaced ? null : unlinked.find((it) => !it.autoPort);
    return { why, boardFix: boardIt ? { key: 'panelBoard', value: boardIt.uid, label: 'Kart tarafını seç' } : null };
  };
  // Panel RF konnektörü önerisi (V2.11): tipi kartın RF çıkışının ailesinden (V2.19.1; u.FL → pigtail'li SMA, kenar SMA / RP-SMA
  // → kablo takımı, V); aile yoksa pigtail'li SMA
  const rfFamOf = (list) => ['ufl', 'sma', 'rpsma'].find((fm) => list.some((q) => q.family === fm)) || null;
  const smaFixFor = (fam) => ({ key: 'panelAdd', value: { ufl: 'sma-bh', sma: 'sma-bh-ip67', rpsma: 'rpsma-bh-ip67' }[fam] || 'sma-bh',
    label: `${fam === 'rpsma' ? 'RP-SMA' : 'SMA'} panel konnektörü ekle` });
  const RF_NO_FAMILY = ' Kartta u.FL ya da SMA çıkışı adıyla tanınmadı: panel konnektörü ancak kartın radyosu ona bağlanabiliyorsa işe yarar.';
  // Antensiz dalda (V2.19.3) kartın RF çıkışları: adıyla tanınan RF konnektörleri, adından RF çıkışı ailesi tanınan parçalar
  // (rfOutputFamily) ve Gelişmiş › Panel elemanları'nda kart tarafı olarak elle seçilen, kartta bulunan parçalar (V2.19.2;
  // adından tanınmasa da kullanıcı RF çıkışı dedi). Aile adından, yoksa bağlantıdan ya da kullanıcının onayından; manual:
  // bulgu adın yanında "elle seçildi" der
  const rfOuts = analysis.parts.filter((pt) => !pt.isBoard && (rfConnectors.includes(pt) || rfOutputFamily(pt.name)))
    .map((pt) => ({ id: pt.id, name: pt.name, family: rfOutputFamily(pt.name), manual: false }));
  for (const it of rfItems) {
    const pid = it.rfLink?.manual ? it.rfLink.partId : it.rfFail?.partId;
    const pt = pid == null ? null : partById.get(String(pid));
    if (!pt || rfOuts.some((o) => String(o.id) === String(pt.id))) continue;
    const sel = normRfBoard((options.panelParts || []).find((sp) => sp?.uid === it.uid)?.rfBoard);
    rfOuts.push({ id: pt.id, name: pt.name, family: rfOutputFamily(pt.name) || it.rfLink?.family || it.rfFail?.family || sel?.family || null, manual: true });
  }
  if (antZone.length) {
    if (conductiveBody && rfLinked) {
      add('ok', `Metal muhafaza RF sinyalini keser; ${linkText(rfLinks[0])}. Kartta anten seçimi varsa (0 Ω köprü, anten anahtarı) radyo bu çıkışa alınmalı.`,
        null, linkFocus(rfLinks[0]) || antFocus, 'RF-METAL-BODY');
    } else if (conductiveBody && mixedLid && !lidConductive) {
      add('info', `Metal gövde RF sinyalini keser, ${lr.label} kapak geçirir: kartın RF bileşeni (${antNames}) yalnızca kapak yönünde yayın yapar; anten kapağa yakın tutulmalı.`, null, antFocus, 'RF-METAL-BODY');
    } else if (conductiveBody) {
      // Kullanıcı kapak malzemesi seçmediyse çağıranın önerdiği RF geçirgen kapak (options.rfLid: { id, label }, aynı süreçten
      // RF_LID_ORDER ile) birinci düzeltmedir: anten kapak yönünde yayın yapar (yukarıdaki bilgi dalı). Panel RF konnektörü yoksa
      // SMA seçenek olarak kalır (V2.11); tipi kartın RF çıkışından (u.FL → pigtail'li SMA, kenar SMA / RP-SMA → kablo takımı, V).
      // Panelde RF konnektörü varsa yeniden önerilmez: hata kart tarafı ya da yerleşim giderilince kalkar (neden ve kart tarafı
      // düzeltmesi rfPanelWhy)
      const fam = rfFamOf(rfOutputs);
      const sma = rfItems.length ? null : smaFixFor(fam);
      const lidFix = !mixedLid && options.rfLid?.id ? { key: 'lidSel', value: options.rfLid.id, label: `${options.rfLid.label} kapak seç`, auto: false } : null;
      const { why: panelWhy, boardFix } = rfPanelWhy();
      const why = panelWhy || (fam ? '' : RF_NO_FAMILY);
      const fx = [lidFix, sma, boardFix].filter(Boolean);
      add('error', `${rules.label} gövde kartın dahili antenini (${antNames}) tamamen perdeler: panel RF konnektörüyle dış anten, plastik kapak ya da RF penceresi gerekir.${why}${lidFix ? ` Kapak ${options.rfLid.label} yapılırsa anten kapak yönünde yayın yapar.` : ''}`,
        fx[0] || null, antFocus, 'RF-METAL-BODY', fx.length > 1 ? { fixes: fx } : null);
    } else if (mixedLid && lidConductive && !rfLinked) {
      add('warn', `${lr.label} kapak kartın dahili antenini (${antNames}) üstten perdeler; anten yalnızca yan duvarlardan yayın yapar.`, null, antFocus, 'RF-METAL-BODY', { part: 'lid' });
    }
    const lossyBody = !conductiveBody && isRfLossy(rules);
    const lossyLid = mixedLid && !lidConductive && isRfLossy(lr);
    if ((lossyBody || lossyLid) && !rfLinked) {
      add('warn', `${lossyBody ? rules.label : lr.label} karbon fiber katkılıdır (iletken, kayıplı): dahili anten (${antNames}) zayıflar ve detune olur. Anten bölgesinde katkısız plastik (PETG, ASA, PC) ya da panel konnektörüyle dış anten önerilir.`,
        null, antFocus, 'RF-LOSSY-MATERIAL', { part: lossyBody ? 'base' : 'lid' });
    }
    // Anten çevresinde metal parça: vida, insert/Helicoil/somun/aralayıcı, tabandaki montaj vidası, DIN rayı
    const metals = [];
    const holeIdxAt = (x, y) => mountHoles.find((hh) => Math.abs(hh.x - x) < 1e-6 && Math.abs(hh.y - y) < 1e-6)?.index ?? null;
    const isMetal = (mat) => (mat ? matList.find((m) => m.id === mat.id)?.conductive !== false : true);
    for (const sc of screws) {
      if (!isMetal(sc.material)) continue;
      const top = sc.zSeat ?? b.top;
      // Köşe ve kenar vidaları duvara bağlı boss'a girer (wall: kutu o kenarda uzatılınca antenden uzaklaşır, spec §4.7)
      metals.push({ what: `${sc.size} vida`, x: sc.x, y: sc.y, z0: top - (sc.length ?? sc.grip ?? 5), z1: top, hole: sc.role === 'corner' ? null : holeIdxAt(sc.x, sc.y), screw: true,
        ...(sc.role === 'corner' ? { wall: true } : {}) });
    }
    const wallBoss = new Set(cornerBosses);
    for (const st of [...standoffs, ...cornerBosses]) {
      const ins = st.insert;
      if (!ins) continue;
      if (ins.kind === 'standoff' && ins.material && !isMetal(ins.material)) continue;
      const what = { heatset: 'pirinç insert', helicoil: 'Helicoil', nut: 'somun', standoff: 'metal aralayıcı' }[ins.kind] || 'metal burç';
      // Hazır aralayıcı gövdeyle tek parça değildir (st.z0 = st.z1 = taban): boyu boyunca (zBottom..zTop) ölçülür
      const z0m = ins.kind === 'standoff' && Number.isFinite(ins.zBottom) ? ins.zBottom : st.z0;
      const z1m = ins.kind === 'standoff' && Number.isFinite(ins.zTop) ? ins.zTop : st.z1 ?? b.bottom;
      metals.push({ what, x: st.x, y: st.y, z0: z0m, z1: z1m, hole: holeIdxAt(st.x, st.y), ...(wallBoss.has(st) ? { wall: true } : {}) });
    }
    for (const hh of mount.floorHoles || []) metals.push({ what: 'tabandaki montaj vidası', x: hh.x, y: hh.y, z0: z0 - 6, z1: floorTop + 4, hole: null });
    let rail = null;
    if (mount.din) {
      const dn = mount.din;
      const halfW = 17.5;
      const big = Math.max(outer.L, outer.W) + 200;
      const bx = dn.axis === 0 ? [center[0] - big, center[0] + big] : [center[0] - halfW, center[0] + halfW];
      const by = dn.axis === 0 ? [center[1] - halfW, center[1] + halfW] : [center[1] - big, center[1] + big];
      rail = { min: [bx[0], by[0], z0 - dn.tp - 7.5], max: [bx[1], by[1], z0 - dn.tp] };
    }
    let nearest = null;
    const near = [];
    for (const ant of antZone) {
      for (const m of metals) {
        const d = distSegBox(ant.box, m.x, m.y, m.z0, m.z1);
        if (d < RF_KEEPOUT - 1e-6) near.push({ ...m, d, ant });
        if (!nearest || d < nearest.d) nearest = { ...m, d, ant };
      }
      if (rail) {
        const d = distBoxBox(ant.box, rail);
        const m = { what: 'DIN rayı (çelik)', d, ant };
        if (d < RF_KEEPOUT - 1e-6) near.push(m);
        if (!nearest || d < nearest.d) nearest = m;
      }
    }
    if (near.length) {
      const w = near.reduce((a, q) => (q.d < a.d ? q : a));
      const plastic = (ttype?.materials || []).map((id) => matList.find((m) => m.id === id)).find((m) => m && m.conductive === false);
      // Seçenekler: plastik vida (vida en yakın metal parçaysa) ve en yakın metal parçanın deliğini kullanmamak (vida + burç kalkar)
      const matFix = w.screw && plastic ? { key: 'screwMaterial', value: plastic.id, label: `${plastic.tag} (plastik) vida seç` } : null;
      const offFix = w.hole !== null && w.hole !== undefined ? { key: 'holeOff', value: w.hole, label: 'Bu deliği kullanma' } : null;
      // Duvara bağlı metal (köşe/kenar boss'unun vidası ya da insert'i, spec §4.7): kutu antene bakan kenarda uzatılırsa metal
      // uzaklaşır. Kenar, anten kutusundan metale baskın eksen ve işaretten; d∥ o eksendeki ayrıklık, d⊥ geri kalanı (diğer
      // eksen + yükseklik): gereken uzama √(15² − d⊥²) − d∥ (metal tam karşıdaysa 15 − d), 0,1 mm'ye yukarı yuvarlanır (B)
      let roomFix = null;
      let roomTxt = '';
      if (w.wall && Number.isFinite(w.x) && Number.isFinite(w.y)) {
        const bx = w.ant.box;
        const sep = [w.x, w.y].map((v, k) => (v < bx.min[k] ? v - bx.min[k] : v > bx.max[k] ? v - bx.max[k] : 0));
        const k = Math.abs(sep[0]) >= Math.abs(sep[1]) ? 0 : 1;
        if (Math.abs(sep[k]) > 1e-6) {
          const sd = `${sep[k] > 0 ? '+' : '-'}${k === 0 ? 'X' : 'Y'}`;
          const dPar = Math.abs(sep[k]);
          const dPerp = Math.sqrt(Math.max(0, w.d * w.d - dPar * dPar));
          const need = Math.sqrt(Math.max(0, RF_KEEPOUT * RF_KEEPOUT - dPerp * dPerp)) - dPar;
          if (need > 1e-6) {
            const v = ceil01((sideRoom[sd] || 0) + need);
            roomFix = { key: 'sideRoom', value: `${sd}|${v}`, label: 'Kutuyu antenden uzaklaştır' };
            roomTxt = ` ${w.what} duvara bağlı: kutu ${sd} kenarında ${f(num(v - (sideRoom[sd] || 0)))} mm uzatılırsa antenden ${RF_KEEPOUT} mm uzaklaşır.`;
          }
        }
      }
      const rfFixes = [matFix, offFix, roomFix].filter(Boolean);
      add('warn', `${near.length} metal parça ${w.ant.name} anteninin ${RF_KEEPOUT} mm yakınında (en yakın: ${w.what}, ${f(w.d)} mm): anten detune olur, verim 3–10 dB düşebilir. Metal parça uzaklaştırılmalı ya da plastik vida/burç kullanılmalı.${roomTxt}`,
        rfFixes[0] || null, { partId: w.ant.id }, 'RF-KEEPOUT-METAL', { measured: num(w.d), limit: RF_KEEPOUT, op: '>=', unit: 'mm', ...(rfFixes.length > 1 ? { fixes: rfFixes } : {}) });
    } else {
      add('ok', `${antNames} çevresinde ${RF_KEEPOUT} mm içinde metal vida, insert ya da aralayıcı yok${nearest ? ` (en yakın ${nearest.what}, ${f(nearest.d)} mm)` : ''}.`,
        null, antFocus, 'RF-KEEPOUT-METAL', { measured: nearest ? num(nearest.d) : null, limit: RF_KEEPOUT, op: '>=', unit: 'mm' });
    }
    if (!conductiveBody) {
      add('info', `Plastik duvar ve kapak ${antNames} antenini detune eder (rezonans düşer): eşleştirme son muhafaza içinde ölçülüp ayarlanmalı (S11 ≤ −10 dB).`, null, antFocus, 'RF-DETUNE');
    }
  } else if (conductiveBody && rfLinked) {
    add('ok', `Metal muhafaza RF sinyalini keser; ${linkText(rfLinks[0])}.`, null, linkFocus(rfLinks[0]), 'RF-METAL-BODY');
  } else if (conductiveBody && rfOuts.length) {
    // Antensiz dal (V2.19.3): kartın RF çıkışı metal gövdeden bir yolla çıkmalı; biri yeter (V, V2.19.1 ile tutarlı). Yollar:
    // panel RF konnektörüne bağlantı (yukarıdaki dal); duvardaki açık port (IP'siz açık ya da IP'de "Açık"; port kapağının
    // altındaki açıklıkta kapak kapalıyken anten takılı kalamaz) ya da kapak/taban açıklığı (V2.18): dış anten konnektöre
    // dışarıdan takılır, mikro koaksiyel (u.FL) sayılmaz; IP'de "Kalıcı kablo": koaksiyel kablo porta eklenen rakordan geçer,
    // rakor hatasız yerleşmeli. RF geçirgen kapak çözüm sayılmaz: kartta anten yok (V)
    const onPart = (q, o) => String(q.partId) === String(o.id);
    const microCoax = (o) => o.family === 'ufl' || MICRO_COAX_RE.test(o.name);
    const outName = (o) => `${o.name}${o.manual ? ', elle seçildi' : ''}`;
    const exitOf = (o) => {
      if (!microCoax(o)) {
        const wp = ports.find((q) => onPart(q, o) && q.enabled && q.cut !== false && q.seal !== 'cover');
        if (wp) return { o, how: `${FACE_LABEL[wp.side]}ndaki açıklıktan dışarı çıkıyor: dış anten kutunun dışından takılır` };
        const fp = facePorts.find((q) => onPart(q, o) && q.cut);
        if (fp) return { o, how: `${fp.part === 'lid' ? 'kapaktaki' : 'tabandaki'} açıklıktan dışarı çıkıyor: dış anten kutunun dışından takılır` };
      }
      const gp = ports.find((q) => onPart(q, o) && q.enabled && q.seal === 'gland');
      const gi = gp && panel.items.find((it) => it.autoPort && it.portKey === gp.key && it.kind === 'gland' && !it.autoFail && !it.issues.some((q) => q.level === 'error'));
      return gi ? { o, how: `${FACE_LABEL[gi.face]}ndaki ${gi.title}ndan koaksiyel kabloyla dışarı çıkıyor` } : null;
    };
    const exit = rfOuts.map(exitOf).find(Boolean);
    if (exit) {
      add('ok', `Metal muhafaza RF sinyalini keser; kartın RF çıkışı (${outName(exit.o)}) ${exit.how}.`, null, { partId: exit.o.id }, 'RF-METAL-BODY');
    } else {
      // Neden sırası: panel RF konnektörü (yerleşmedi, bağlanmadı) > SMA / RP-SMA portunun yolu > açıklıktan erişilen u.FL >
      // aile yok. Düzeltmeler: SMA portu IP'de "Sahada tak-çıkar" (IP67 panel parçası kendiliğinden eklenir; arama yalnız
      // kullanıcı kullanımı seçmediyse uygular), IP'siz kapatılmış portta "Açıklığı aç" (kapatma kullanıcının kararı: yalnız
      // kullanıcıya, arama denemez); panel RF konnektörü yalnız panelde RF konnektörü yokken ve kartta duvardan açılmamış çıkış
      // varken (açılan portun konnektörüne panel parçası bağlanamaz, V2.19.1 rfOutputs); kart tarafı seçimi (rfPanelWhy)
      const { why: panelWhy, boardFix } = rfPanelWhy();
      const USE_WHY = { none: 'duvarda açıklık yok', service: 'duvarda açıklık yok', cable: 'rakor yerleşmedi; Panel elemanları bulgusu giderilmeli',
        access: 'açıklık port kapağının altında, kapak kapalıyken dış anten takılı kalamaz' };
      const smaPort = rfOuts.filter((o) => o.family === 'sma' || o.family === 'rpsma')
        .map((o) => ({ o, pt: ports.find((q) => onPart(q, o)) })).find((x) => x.pt && (!seal || x.pt.usage !== 'field'));
      let portFix = null;
      let portWhy = '';
      if (smaPort && seal) {
        const { o, pt } = smaPort;
        portWhy = ` ${o.name} portu (${FACE_LABEL[pt.side]}) "${USAGE_LABEL[pt.usage] || pt.usage}" kullanımında: ${USE_WHY[pt.usage] || 'dış antene yol yok'}.`;
        if (panelTypeFor(o.name, 'panel')) portFix = { key: 'portUsage', value: `${pt.key}|field`, label: USAGE_LABEL.field };
      } else if (smaPort) {
        portWhy = ` ${smaPort.o.name} portunun (${FACE_LABEL[smaPort.pt.side]}) açıklığı kapalı.`;
        portFix = { key: 'portEnable', value: smaPort.pt.key, label: 'Açıklığı aç', manual: true, manualWhy: 'açıklığı kullanıcı kapattı' };
      }
      const microOpen = rfOuts.find((o) => microCoax(o) &&
        (ports.some((q) => onPart(q, o) && q.enabled && q.cut !== false) || facePorts.some((q) => onPart(q, o) && q.cut)));
      const microWhy = microOpen ? ` ${microOpen.name} açıklıktan erişilir ama u.FL kart içi bağlantıdır, dış anten buna takılmaz: açıklık kapatılıp kart içinde pigtail'li SMA panel konnektörüne bağlanmalı.` : '';
      const free = rfOuts.filter((o) => !portIds.has(o.id));
      const sma = rfItems.length || !free.length ? null : smaFixFor(rfFamOf(free));
      const why = panelWhy || portWhy || microWhy || (rfFamOf(rfOuts) ? '' : RF_NO_FAMILY);
      const lidNote = mixedLid && !lidConductive ? ` ${lr.label} kapak RF geçirir ama kartta anten yok: kablolu iç anten kapağın altına alınmadıkça sinyal dışarı çıkmaz.` : '';
      const outsText = rfOuts.length === 1 ? outName(rfOuts[0]) : rfOuts.slice(0, 2).map((o) => o.name).join(', ');
      const fx = [portFix, sma, boardFix].filter(Boolean);
      add('error', `${rules.label} gövde kartın RF çıkışını (${outsText}) kapalı kutuda bırakır: sinyal gövdeden çıkamaz. Dış anten panel RF konnektörüyle (u.FL'ye pigtail'li SMA, kenar SMA'ya kablo takımı) ya da duvardan açık port olarak çıkan SMA ile bağlanmalı.${why}${lidNote}`,
        fx[0] || null, { partId: rfOuts[0].id }, 'RF-METAL-BODY', fx.length > 1 ? { fixes: fx } : null);
    }
  } else if (conductiveBody) {
    // RF tanıma parça adına dayanır (V2.11, görülmemiş kartlar: radyo yongası yalnız parça numarasıyla adlandırılabilir); adıyla
    // tanınan parça yoksa metal gövdede addan bağımsız bilgi verilir
    add('info', `${rules.label} gövde iletken; kartta adından tanınan anten ya da kablosuz modül yok. Kartta radyo (Wi-Fi, Bluetooth, LoRa, hücresel, GNSS) varsa gövde sinyali keser: RF geçirgen kapak ya da panel RF konnektörüyle dış anten gerekir.`,
      null, null, 'RF-METAL-BODY');
  }

  // Port açıklıkları
  cat = 'port';
  for (const en of enclosed) {
    // Açıklığı kalan (ör. IP'de kapaklı konnektör) parça: duvar yalnızca kart dik insin diye dışarı alındı
    const keeps = openPorts.some((pt) => pt.partId === en.partId);
    // auto 'usage': IP'de kullanımı duvara açıklık açmayan parça (rakor ya da panel parçası yolu, servis ya da kullanılmıyor)
    const USAGE_WHY = { cable: 'kablo rakoru yolunda olduğu', field: 'panel parçası yolunda olduğu', service: 'kapak açılarak kullanıldığı', none: 'kullanılmadığı' };
    const antenna = isAntennaName(en.name) && !isConnectorName(en.name);
    const why = en.auto === 'usage' && !(antenna && en.usage === 'none') ? `IP'de ${USAGE_WHY[en.usage] || 'kullanımı gereği duvarı kapalı olduğu'} için`
      : en.auto ? 'anten olduğu için' : 'seçiminizle';
    add('info', keeps
      ? `${en.name} kartın dışına taşıyor; ${en.auto === 'usage' ? why : 'seçiminizle'} kavite onu içine alacak kadar büyütüldü (kart dik iner), açıklığı duvarda kalır.`
      : `${en.name} kartın dışına taşıyor; ${why} duvardan açıklık açılmadı, kavite onu içine alacak kadar büyütüldü.`, null, { partId: en.partId }, 'PORT-ENCLOSED');
  }
  // IP'de kapaklı portun parçasının taşan kenarı varsa "İçeri al" (kavite büyür, kart dik iner, açıklık kalır)
  const overhangs = (partId) => (analysis.parts.find((q) => q.id === partId)?.edges || []).some((e) => e.kind === 'overhang');
  const styleText = (s) => (s === 'notch' ? 'çentik (üstten açık)' : 'pencere');
  // Takma yolu (PORT-INSERT): kart kutuya yukarıdan indirilir; duvar düzlemini geçen parçanın kapalı penceresi bunu engeller.
  // Bu pencereler tek duvardaysa kart karşı duvara kaydırılmış olarak indirilir ve konnektör pencereye itilir (V2.10,
  // PORT-INSERT-SLIDE). Birden çok duvardaysa kart hiçbir duvara doğru hareketle hepsini birden oturtamaz (hata).
  const insertBlocked = openPorts.filter((pt) => pt.crossing && pt.style === 'window');
  const insertSides = [...new Set(insertBlocked.map((pt) => pt.side))];
  // Kaydırma yolu (insertpath.js): gereken kayma en büyük geçme + PCB–duvar boşluğu. Yol kavite duvarı ve iç köşe yayına,
  // köşe boss'larına, standoff ve kenar desteklerine (kart altı parçalar için) ve kayma ekseni boyunca uzanan yan duvar
  // açıklıklarının kenarına karşı sınanır. Karşı duvardaki çentikten geçen parça duvara sayılmaz. Kapak öğeleri, panel
  // parçaları, rakor, havalandırma ve port kapakları kart takıldıktan sonra takılır: sayılmaz.
  if (insertSides.length === 1) {
    const win = insertBlocked[0];
    const axis = win.axis;
    const dir = -win.dir;
    const slideSide = OPPOSITE_SIDE[win.side];
    const need = Math.max(...insertBlocked.map((pt) => pt.protrude)) + p.pcbClearance;
    const through = new Set(openPorts.filter((pt) => pt.crossing && pt.side === slideSide && pt.style === 'notch').map((pt) => pt.partId));
    // Kart gövdesinin sınır kutusu (V2.13): plakadan taşan lehim de kartla birlikte kayar (temiz plakada b.bottom–b.top ile aynı)
    const moving = [{ name: 'PCB', min: [b.box.min[0], b.box.min[1], Math.min(b.bottom, b.box.min[2])], max: [b.box.max[0], b.box.max[1], Math.max(b.top, b.box.max[2])] },
      ...analysis.parts.filter((q) => !q.isBoard && q.box).map((q) => ({ name: q.name, min: q.box.min, max: q.box.max, through: through.has(q.id) }))];
    const cylBox = (x, y, d, za, zb) => ({ min: [x - d / 2, y - d / 2, za], max: [x + d / 2, y + d / 2, zb] });
    const blockers = [
      ...cornerBosses.map((c) => ({ name: c.edge ? 'kenar boss\'u' : 'köşe boss\'u', kind: 'boss', ...cylBox(c.x, c.y, c.od, c.z0, c.z1) })),
      ...standoffs.map((s) => ({ name: 'standoff', kind: 'standoff', ...cylBox(s.x, s.y, s.od, s.z0, b.bottom) })),
      ...edge.pads.map((q) => ({ name: 'kenar desteği', kind: 'pad', min: q.min, max: q.max })),
    ];
    const limits = openPorts.filter((pt) => pt.crossing && pt.along === axis)
      .map((pt) => ({ name: pt.name, kind: 'opening', free: dir > 0 ? pt.a1 - pt.sec.a1 : pt.sec.a0 - pt.a0 }));
    const sf = slideFree({ moving, obstacles: blockers, limits, cav, rIn, axis, dir });
    const room = insertRoom[slideSide] || 0;
    for (const pt of insertBlocked) pt.insert = { mode: 'slide', side: slideSide, need, free: sf.free, by: sf.by, ok: sf.free >= need - 1e-6, room };
  }
  let sideMachining = false;
  // IP'de duvarı geçen ama duvarı kapalı portun düzeltmesi: dışarıdan servis (O-ring'li kapaklı açıklık)
  const accessFix = (pt) => ({ key: 'portUsage', value: `${pt.key}|access`, label: USAGE_LABEL.access });
  // Çentiğin üstünü ne kapatır (V2.12): dolgu dili eklendiyse o, eklenmediyse (kalan boşluk < TAB_MIN) yalnız kapak
  const tabbed = new Set(notchTabs.map((t) => t.key));
  const capText = (pt) => (tabbed.has(pt.key) ? 'açıklığın üstünü kapaktan inen dolgu dili kapatır' : 'kapak üstünü kapatır');
  // PORT-MATE-DIR (V2.18, spec §8.12): kullanıcı seçimiyle açık kalan (ör. eski proje), takma yönü başka yüzde olan duvar
  // portu. Düzeltme portFace "pid|kenar|yüz": bu kenarın açıklığını kapatır, takma yönündeki yüzü açar. Üstten takılan
  // konnektörde açıklık yalnız kablo çıkışı içinse fiş kapağın altında kalabilir: faceAccess "pid|+Z|plugged". Fiş bölgesi
  // ayrılmış parçada (lidZones: içeride fişli, IP'de servis) duvar açıklığı kablo çıkışıdır, uyarı çıkmaz
  const zoned = new Set(lidZones.map((z) => String(z.partId)));
  for (const pt of ports) {
    if (!pt.enabled || !pt.mateMismatch || zoned.has(String(pt.partId))) continue;
    const face = pt.mate.dir;
    const plugIn = face === '+Z' && pt.mate.role === 'connector';
    const faceFix = { key: 'portFace', value: `${pt.key}|${face}`,
      label: face === '+Z' ? 'Kapaktan aç' : face === '-Z' ? 'Tabandan aç' : `${dirLabel(face)} duvarına taşı` };
    const fixes = [faceFix, plugIn ? { key: 'faceAccess', value: `${pt.partId}|+Z|plugged`, label: 'İçeride fişli' } : null].filter(Boolean);
    const from = face === '+Z' ? 'üstten (kapaktan)' : face === '-Z' ? 'alttan (tabandan)' : `${dirLabel(face)} duvarından`;
    add('warn', `${pt.name}: takma yönü ${dirLabel(face)} (${mateLabel(pt.mate)}); fiş ${from} takılır, ${pt.side} duvarındaki açıklıktan girmez.` +
      (plugIn ? ' Açıklık yalnız kablo çıkışı içinse fiş ve kablo payı kapağın altında kalabilir: İçeride fişli.' : ''),
      faceFix, { partId: pt.partId }, 'PORT-MATE-DIR', fixes.length > 1 ? { fixes } : null);
  }
  // PORT-MATE-GUESS (V2.18, bilgi, tek bulgu): duvar listesinde yönü tahmin (düşük güven) ya da ad ile geometri çelişkili parçalar
  {
    const seen = new Set();
    const guess = ports.filter((pt) => pt.mate?.dir && (pt.mate.conf === 'low' || pt.mate.conflict) && !seen.has(pt.partId) && seen.add(pt.partId));
    if (guess.length) {
      const items = guess.map((pt) => `${pt.name} (${mateLabel(pt.mate)}${pt.mate.conflict ? '; ad ile geometri çelişiyor, ad seçildi' : ''})`);
      add('info', `Takma yönü tahmin edildi: ${items.join('; ')}. Yön satırdan doğrulanmalı; yanlışsa açıklık yanlış yüze açılır.`,
        { key: 'portEdit', value: guess[0].key, label: 'Yönü doğrula', field: 'mate' }, { partId: guess[0].partId }, 'PORT-MATE-GUESS');
    }
  }
  // Kapak ve taban açıklıkları (V2.18, spec §8.5–8.8, §8.12). PORT-LID-OPEN tek bilgi bulgusu: açılanlar, birleşenler, kenara
  // açılanlar ve önü başka parçayla örtülenler. PORT-LID-WEB: kaçamayan özellikle çakışma hata (açıklık açılmadı); kesimden
  // sonra ince kalan kenar eti uyarı (IP'siz düzeltme "Kenara aç", faceStyle "pid|yüz|edge"). PORT-LID-REACH: açık konnektörde
  // fiş gövdesi plaka dış yüzünden grip_min'den az çıkıyorsa uyarı. PORT-LID-PRESS: açık düğmenin yüzü plaka dış yüzünün
  // 1 mm'den (V) derinindeyse bilgi
  {
    const plateTxt = (part) => (part === 'lid' ? 'kapak' : 'taban');
    const opened = faceGroups.filter((g) => !g.blocked);
    if (opened.length) {
      const items = opened.map((g) => `${g.ports.map((fp) => fp.name).join(' + ')} (${plateTxt(g.part)}, ` +
        `${g.edge ? `${g.edge} kenarına açık` : `${f(g.cut.max[0] - g.cut.min[0])} × ${f(g.cut.max[1] - g.cut.min[1])} mm`}${g.ports.length > 1 ? ', birleşik' : ''})`);
      const covered = opened.flatMap((g) => g.ports).filter((fp) => fp.covered);
      const merged = opened.filter((g) => g.ports.length > 1).length;
      const edged = opened.filter((g) => g.edge).length;
      add('info', `Kapak ve taban açıklıkları fiş ölçüsü ve ${f(cxy)} mm boşlukla açıldı: ${items.join('; ')}.` +
        (merged ? ` ${merged} açıklıkta aradaki et ${f(minBridge)} mm'den ince kaldığı için açıklıklar birleşti.` : '') +
        (edged ? ` ${edged} açıklık kenar eti ${f(minBridge)} mm'den ince kaldığı için kenara açık.` : '') +
        (covered.length ? ` Önü başka parçayla örtülü: ${covered.map((fp) => `${fp.name} (${fp.covered})`).join(', ')}.` : ''),
        null, { partId: opened[0].ports[0].partId }, 'PORT-LID-OPEN');
    }
    for (const g of faceGroups) {
      const names = g.ports.map((fp) => fp.name).join(' + ');
      const fp0 = g.ports[0];
      if (g.blocked) {
        add('error', `${names}: ${plateTxt(g.part)} açıklığı ${g.blocked.by} ile çakışıyor; arada en az ${f(minBridge)} mm et kalmalı. Açıklık açılmadı: küçültülmeli, kenara açılmalı ya da kapalı bırakılmalı.`,
          { key: 'faceAccess', value: `${fp0.partId}|${fp0.face}|closed`, label: 'Kapalı bırak' }, { partId: fp0.partId }, 'PORT-LID-WEB', { part: g.part });
        continue;
      }
      if (g.thin.length) {
        const s = g.thin[0];
        const web = Math.max(0, g.webs[s]);
        add('warn', `${names}: ${plateTxt(g.part)} açıklığı ile ${s} ${seal ? 'kavite iç yüzü' : 'kenarı'} arasında ${f(web)} mm et kalıyor; en az ${f(minBridge)} mm gerekir.` +
          (seal ? ' IP\'de açıklık kenara açılmaz: açıklık içeri alınmalı ya da kapalı bırakılmalı.' : ' Açıklık kenara açık yapılmalı.'),
          seal ? null : { key: 'faceStyle', value: `${fp0.partId}|${fp0.face}|edge`, label: 'Kenara aç' }, { partId: fp0.partId }, 'PORT-LID-WEB',
          { measured: num(web), limit: num(minBridge), op: '>=', unit: 'mm', part: g.part });
      }
    }
    const grip = Number.isFinite(options.plugs?.grip_min) ? options.plugs.grip_min : 10;
    for (const fp of facePorts) {
      if (!fp.cut) continue;
      const plate = plateTxt(fp.part);
      if (fp.role === 'connector' && fp.stickOut !== null && fp.stickOut < grip - 1e-9) {
        const fix = fp.face === '+Z' ? { key: 'faceAccess', value: `${fp.partId}|+Z|plugged`, label: 'İçeride fişli' } : null;
        add('warn', `${fp.name}: fiş gövdesi ${plate} dış yüzünden ${fp.stickOut >= 0 ? `${f(fp.stickOut)} mm çıkıyor` : `${f(-fp.stickOut)} mm içeride kalıyor`}; ` +
          `parmakla çekmek için en az ${f(grip)} mm çıkmalı (fiş boyu ${f(fp.env.len)} mm${fp.env.v ? ', varsayım' : ''}). Kullanılacak fişin boyu girilmeli` +
          `${fix ? ' ya da fiş kapağın altında kalmalı (İçeride fişli)' : ''}.`,
          fix, { partId: fp.partId }, 'PORT-LID-REACH', { measured: num(fp.stickOut), limit: num(grip), op: '>=', unit: 'mm', part: fp.part });
      }
      if (fp.role === 'button' && fp.pressDepth !== null && fp.pressDepth > 1 + 1e-9) {
        add('info', `${fp.name}: düğme yüzü ${plate} dış yüzünün ${f(fp.pressDepth)} mm altında; parmakla basılamaz. İnce bir çubukla basılır (sıfırlama deliği gibi) ya da basma pimi gerekir.`,
          null, { partId: fp.partId }, 'PORT-LID-PRESS', { measured: num(fp.pressDepth), limit: 1, op: '<=', unit: 'mm', part: fp.part });
      }
    }
    // PORT-LID-ZONE (bilgi, tek bulgu): içeride fişli (IP'de servis) konnektörlerin fiş bölgesi; ölçü kavitenin yükselişi
    // (bölge yer bulduysa 0). En derin bölge önce
    if (lidZones.length) {
      const zs = [...lidZones].sort((a, b) => b.need - a.need || String(a.key).localeCompare(String(b.key)));
      const rise = Math.max(0, cavTop - cavBase);
      const why = zs.map((z) => `${z.name}: parça üstünden fiş ${f(z.len)} mm + kablo payı ${f(z.allow)} mm${z.v ? ' (varsayım)' : ''}`);
      add('info', (rise > 1e-9
        ? `Kapak altı fiş bölgesi: kavite üstü ${f(rise)} mm yükseldi; içeride fişli konnektörün fişi ve kablosu kapağın altına sığar. `
        : 'Kapak altı fiş bölgesi: içeride fişli konnektörün fişi ve kablosu kapağın altına zaten sığıyor. ') + `${why.join('; ')}.`,
        null, { partId: zs[0].partId }, 'PORT-LID-ZONE', { measured: num(rise), unit: 'mm' });
    }
    // CNC-CUTOUT-TOOL (V2.18): kapak ve taban açıklığı da parmak frezeyle (üstten, plakadan boydan boya) açılır; frezeden
    // dar açıklık o frezeyle açılamaz ve modeldeki köşe yarıçapı açıklığa sığacak kadar küçülür (yan duvardaki kuralın
    // aynısı). Kapakta kapak frezesi, tabanda gövde frezesi; kenara açık açıklıkta kısa kenar yarığın enidir
    for (const g of opened) {
      if ((g.part === 'lid' ? lr.process : rules.process) !== 'cnc') continue;
      const tool = g.part === 'lid' ? toolL : toolD;
      const w = g.cut.max[0] - g.cut.min[0];
      const h = g.cut.max[1] - g.cut.min[1];
      const minDim = Math.min(w, h);
      if (!(g.r < tool / 2 - 1e-6 || minDim < tool - 1e-6)) continue;
      const sug = stdCutterAtMost((2 * g.r) / 1.3);
      add('warn', `${g.ports.map((fp) => fp.name).join(' + ')}: ${plateTxt(g.part)} açıklığı ${f(w)} × ${f(h)} mm, Ø${f(tool)} freze için dar: bu açıklık o frezeyle açılamaz, köşeler en az R${f(tool / 2)} kalır (modelde R${f(g.r)}). ` +
        `${sug ? `Açıklık en fazla Ø${f(sug)} mm ayrı bir frezeyle işlenmeli ya da açıklık büyütülmeli` : 'Açıklık Ø1 mm\'den küçük frezeye kalıyor; büyütülmeli'}.`,
        null, { partId: g.ports[0].partId }, 'CNC-CUTOUT-TOOL', { measured: num(minDim), limit: num(tool), op: '>=', unit: 'mm', part: g.part });
    }
  }
  for (const pt of ports) {
    const focus = { partId: pt.partId };
    if (!pt.enabled) {
      if (pt.crossing) {
        add('error', `${pt.name} ${pt.side} duvarından geçiyor ama açıklığı kapalı: kart kutuya yerleştirilemez.`,
          seal ? accessFix(pt) : { key: 'portEnable', value: pt.key, label: 'Açıklığı aç' }, focus, 'PORT-CROSS-CLOSED');
      }
      continue;
    }
    if (pt.cut === false) {
      // Servis, panel ya da rakor yolu: açıklık yok, açıklık kuralları çalışmaz. Duvarı geçen parça normalde kullanım gereği
      // içeri alınır; alınamadıysa (analizde taşan kenarı yok) gövdesi kapalı duvarın içinden geçer: kart yerleştirilemez
      if (pt.crossing) {
        add('error', `${pt.name} ${pt.side} duvarından geçiyor ama IP yolunda (${SEAL_PATH_LABEL[pt.seal]}) açıklığı açılmıyor: kart kutuya yerleştirilemez.`,
          accessFix(pt), focus, 'PORT-CROSS-CLOSED');
      }
      continue;
    }
    if (pt.insertNotch) {
      add('info', `${pt.name} ${pt.side} duvarını ${f(pt.protrude)} mm geçiyor: kart yukarıdan indirilirken kapalı pencerenin üst kenarına çarpacağı için açıklık üstten açık (çentik) yapıldı; ${capText(pt)}.`,
        null, focus, 'PORT-INSERT', { measured: num(pt.protrude), unit: 'mm' });
    } else if (pt.crossing && pt.style === 'window') {
      const others = insertSides.filter((s) => s !== pt.side);
      const enclFix = seal && pt.seal === 'cover' && overhangs(pt.partId) ? { key: 'portEnclose', value: pt.partId, label: 'İçeri al' } : null;
      const insFix = seal ? enclFix : { key: 'portStyle', value: `${pt.key}|notch`, label: 'Çentik yap' };
      const sealWhy = !seal ? ''
        : enclFix ? ` ${seal.label} için çentik açılamaz (conta kanalını keser): parça kutunun içine alınabilir (kavite büyür, kart dik iner, açıklık kapakla kapanır) ya da konnektör duvarın gerisinde kalacak biçimde yerleştirilmeli.`
          : ` ${seal.label} için çentik açılamaz (conta kanalını keser): konnektör duvarın gerisinde kalacak biçimde yerleştirilmeli ya da sızdırmaz panel konnektörü kullanılmalı.`;
      const insMeta = { measured: num(pt.protrude), unit: 'mm' };
      if (others.length) {
        add('error', `${pt.name} ${pt.side} duvarını ${f(pt.protrude)} mm geçiyor ama açıklığı kapalı pencere; ${others.join(', ')} duvarında da kapalı pencereden geçen parça var: kart ne yukarıdan indirilebilir ne de eğilip kaydırılarak yerleştirilebilir.${sealWhy}`,
          insFix, focus, 'PORT-INSERT', insMeta);
      } else {
        // Tek duvar: kaydırma yolu yukarıda hesaplandı (pt.insert)
        const ins = pt.insert;
        const slideMeta = { measured: num(ins.free), limit: num(ins.need), op: '>=', unit: 'mm' };
        if (ins.ok) {
          add('info', `${pt.name} ${pt.side} duvarını ${f(pt.protrude)} mm geçiyor: kart ${ins.side} yönüne en az ${f(ins.need)} mm kaydırılmış olarak indirilir, sonra ${pt.side} yönüne itilerek konnektör pencereye oturtulur; yol ${f(ins.free)} mm açık.${ins.room > 0 ? ` Kaydırma payı için ${ins.side} duvarı ${f(ins.room)} mm uzatıldı.` : ''}`,
            null, focus, 'PORT-INSERT-SLIDE', slideMeta);
        } else {
          const byText = ins.by.kind === 'wall' ? `${ins.side} duvarı` : ins.by.kind === 'opening' ? `${ins.by.name} açıklığının kenarı` : ins.by.name;
          // IP'de yolu kavite duvarı (iç köşe yayı dahil) ya da köşe boss'u kesiyorsa karşı duvar uzatılır: ikisi de duvarla
          // birlikte kayar. Diğer engellerde (standoff, kenar desteği, açıklık) bugünkü öneri; IP dışında çentik
          const roomable = !!seal && (ins.by.kind === 'wall' || ins.by.kind === 'boss');
          const tail = roomable ? ` ${ins.side} duvarı ${f(ins.need - ins.free)} mm uzatılırsa kart kaydırılarak takılır.` : sealWhy || ' Çentik açıklıkta kart dik iner.';
          const slideFix = roomable ? { key: 'insertRoom', value: `${ins.side}|${ceil01(ins.room + ins.need - ins.free)}`, label: 'Kaydırma payı aç' } : insFix;
          add('warn', `${pt.name} ${pt.side} duvarını ${f(pt.protrude)} mm geçiyor ama açıklığı kapalı pencere: kart yukarıdan dik indirilemez. Kaydırarak takmak için ${ins.side} yönünde ${f(ins.need)} mm yol gerekiyor, ${byText} ${f(ins.free)} mm sonra yolu kesiyor.${tail}`,
            slideFix, focus, 'PORT-INSERT', slideMeta);
        }
      }
    }
    // Kullanıcı düzeltmesi metinde: elle eklenen port, ek pay, fiş gövdesi
    const adjText = [pt.manual ? 'elle eklendi' : null, pt.adj?.pad > 0 ? `her yanda ${f(pt.adj.pad)} mm ek pay` : null,
      pt.adj && (pt.adj.plugW > 0 || pt.adj.plugH > 0) ? `fiş gövdesi ${f(pt.plug.a1 - pt.plug.a0)} × ${f(pt.plug.z1 - pt.plug.z0)} mm` : null].filter(Boolean).join(', ');
    add('ok', `${pt.name}: ${pt.side} duvarında ${styleText(pt.style)} açıklık ${f(pt.openWidth)} × ${f(pt.openHeight)} mm${adjText ? ` (${adjText})` : ''}.`, null, focus, 'PORT-OPEN');
    if (pt.autoNotch) {
      add('info', `${pt.name}: açıklığın üstünde yalnızca ${f(Math.max(pt.bridge, 0))} mm duvar kalacağı için açıklık üst kenara kadar uzatıldı; ${capText(pt)}.`, null, focus, 'PORT-AUTO-NOTCH',
        { measured: num(Math.max(pt.bridge, 0)), limit: num(minBridge), op: '>=', unit: 'mm' });
    }
    if (pt.clippedBottom) add('warn', `${pt.name}: açıklık tabana kadar inemeyeceği için alt kısmı kırpıldı.`, null, focus, 'PORT-CLIPPED');
    if (pt.recess > 1.5) {
      // Konnektör kullanıcının PCB–duvar boşluğunda duvardan geçerdi; kavite iç köşe radyüsü (ya da köşe vidası payı) için
      // büyütüldüğünden duvara ulaşmıyor: neden ve çözüm yolu (daha küçük köşe radyüsü / freze) metinde
      // Ön yüzün geride kalma nedenleri bu kenarda ayrı ayrı: iç köşe radyüsü payı (growAll, GEN-CORNER-CLEARANCE), köşe
      // vidası payı (cornerPad.extra, yalnız o eksende) ve et kalınlığı. Yalnız sınırı gerçekten sağlatan çözümler önerilir;
      // kavite hiç büyümese de sınır aşılıyorsa neden et kalınlığıdır.
      // Bu kenarın payları (V2.11: kenar payı, kaydırma payı, fiş bölgesi, kenar boss'u) köşe payından ayrı sayılır: köşe payı
      // ekseni değiştirilince yalnız köşe payı kalkar
      const padSide = cornerPad && cornerPad.axis === (pt.side[1] === 'X' ? 0 : 1) ? cornerPad.extra || 0 : 0;
      const roomParts = [[sideRoom[pt.side], 'kenar payı'], [insertRoom[pt.side], 'kaydırma payı'], [plugZone[pt.side], 'fiş bölgesi'],
        [edgeRoom[pt.side], "kenar boss'ları"]].filter(([v]) => v > 1e-6);
      const roomSide = roomParts.reduce((s, [v]) => s + v, 0);
      const roomList = roomParts.map(([v, n]) => `${n} (${f(v)} mm)`);
      const roomTxt = roomParts.length === 1 ? `${roomParts[0][1]} için bu kenarda ${f(roomSide)} mm`
        : `${roomList.slice(0, -1).join(', ')} ve ${roomList[roomList.length - 1]} için bu kenarda ${f(roomSide)} mm`;
      // IP köşe kapağında eksen değişince eski eksene paralel duvarlara kenar boss'u gelebilir: kazanç kesin değil
      const axisGain = (d) => `${f(d)} mm'ye iner${seal ? ' (o kenara kenar boss\'u gelmezse)' : ''}`;
      const excess = pt.recess - 1.5;
      const noGrow = pt.recess - growAll - padSide - roomSide; // kavite büyümeseydi ön yüzün içeride kalacağı mesafe
      // CNC'de iç köşe radyüsü freze çapından geliyorsa (≤ 1,3 × takım yarıçapı kuralı) daha küçük freze radyüsü küçültür;
      // başka bir kuraldan geliyorsa (ör. conta kanalı, kilitli değer) freze önerisi çözüm değildir
      const cutterDriven = proc !== 'cnc' || rIn <= cncCornerLimits(rules, options.toolDiameter).rNeed + 1e-6;
      // Radyüsle çözüm: ön yüzü need kadar öne almak için etkin boşluk en çok clr − need olabilir (kullanıcının boşluğunun
      // altına inmez); GEN-CORNER-CLEARANCE bağıntısının tersiyle buna izin veren iç köşe radyüsü rMax. CNC'de bu radyüsü
      // 1,3 × yarıçap kuralıyla veren ve cebi işleyebilen en büyük standart freze; diğer süreçlerde rMax kural tabanının
      // (corner_radius_min) altına inmemeli.
      const radiusCure = (need) => {
        if (!(growAll > 1e-6) || !cutterDriven || need > growAll + 1e-6) return null;
        const rMax = (clr - Math.max(0, need) - CORNER_MIN_GAP / Math.SQRT2) / (1 - Math.SQRT1_2);
        if (proc === 'cnc') {
          const cand = rMax > 0 ? stdCutterAtMost((2 * rMax) / 1.3) : null;
          return cand && cand < toolD - 1e-9 && cncCornerLimits(rules, cand).rNeed <= rMax + 1e-6 && cncDepthMachinable(cavTop - floorTop, cand) ? { cand } : null;
        }
        return rMax >= (rules.corner_radius_min || 0) - 1e-6 && rMax < rIn - 1e-6 ? { rMax } : null;
      };
      const radiusAlone = radiusCure(excess);
      const padOk = padSide > 1e-6 && padSide >= excess - 1e-6;
      const bothCure = !padOk && !radiusAlone && padSide > 1e-6 ? radiusCure(excess - padSide) : null;
      // CNC: konnektörü sınıra getiren en büyük standart freze (öneri, döngü uygulamaz)
      const recessFix = proc === 'cnc' && radiusAlone ? toolFix(radiusAlone.cand) : null;
      const radiusText = `daha küçük iç köşe radyüsü${proc === 'cnc' ? ` (Ø${f(radiusAlone?.cand ?? bothCure?.cand ?? 0)} ya da daha küçük freze)` : ''} seçilmeli`;
      let pulledWhy;
      if (pt.pulledIn && padSide <= 1e-6 && roomSide <= 1e-6 && radiusAlone) {
        pulledWhy = ` Kavite ${f(rIn)} mm iç köşe radyüsü PCB köşelerine değmesin diye her yanda ${f(growAll)} mm büyütüldüğünden konnektör duvara ulaşmıyor; ${radiusText} ya da açıklık fiş ölçüsüne göre büyütülmeli.`;
      } else if (pt.pulledIn && growAll <= 1e-6 && roomSide <= 1e-6 && padOk) {
        pulledWhy = ' Kavite köşe vidası boss\'ları için bu eksende uzatıldığından konnektör duvara ulaşmıyor; köşe payı ekseni değiştirilmeli ya da açıklık fiş ölçüsüne göre büyütülmeli.';
      } else if (!pt.pulledIn && growAll <= 1e-6 && padSide <= 1e-6 && roomSide <= 1e-6) {
        pulledWhy = ' Açıklık fiş ölçüsüne göre büyütülmeli ya da PCB–duvar boşluğu azaltılmalı.';
      } else {
        const causes = [];
        if (growAll > 1e-6) causes.push(`${f(rIn)} mm iç köşe radyüsü için her yanda ${f(growAll)} mm`);
        if (padSide > 1e-6) causes.push(`köşe vidası boss'ları için bu eksende ${f(padSide)} mm`);
        if (roomSide > 1e-6) causes.push(roomTxt);
        const wallPart = (noGrow > 1.5 + 1e-6 ? ` ${f(wall)} mm et kalınlığıyla kavite büyümeseydi de ön yüz ${f(noGrow)} mm içeride kalırdı.` : '') +
          (padSide > 1e-6 && !padOk ? ` Köşe payı ekseni değiştirilirse ${axisGain(pt.recess - padSide)}.` : '');
        const cures = [];
        if (padOk) cures.push('köşe payı ekseni değiştirilmeli');
        if (radiusAlone) cures.push(radiusText);
        if (bothCure) cures.push(`köşe payı ekseni değiştirilmeli ve ${radiusText}`);
        cures.push('açıklık fiş ölçüsüne göre büyütülmeli');
        pulledWhy = `${causes.length ? ` Kavite ${causes.join(', ')} büyütüldü${pt.pulledIn ? '; konnektör duvara ulaşmıyor' : ''}.` : ''}${wallPart} ${cures.join(' ya da ').replace(/^./, (c) => c.toLocaleUpperCase('tr'))}.`;
      }
      if (pt.plugOpen || (pt.adj && (pt.adj.plugW > 0 || pt.adj.plugH > 0))) {
        // Açıklık fiş gövdesine (kullanıcının girdiği ya da fiş zarfı tablosundaki) ve boşluğuna göre açıldı: fiş gövdesi duvardan geçer
        const fromTable = pt.plugOpen && pt.plugEnv?.id !== 'user';
        add('info', `${pt.name}: ön yüzü dış yüzeyden ${f(pt.recess)} mm içeride; açıklık ${fromTable ? 'fiş zarfı tablosundaki' : 'girilen'} fiş gövdesine (${f(pt.plug.a1 - pt.plug.a0)} × ${f(pt.plug.z1 - pt.plug.z0)} mm) göre açıldı, fiş gövdesi duvardan geçer.`,
          null, focus, 'PORT-RECESS', { measured: num(pt.recess), unit: 'mm' });
      } else if (!(seal && pt.seal === 'cover')) {
        // IP'de kapaklı portun açıklığı her zaman zarfa göre açılır (aile satırı ya da genel yedek; varsayımsa PORT-PLUG
        // uyarısı aşağıda). IP dışında açıklık zarfa göre büyütülebilir (portPlug, Anında uygulayabilir); kullanıcı fiş
        // ölçüsünü de girebilir.
        const plugFix = pt.plugEnv && !pt.plugOpen ? { key: 'portPlug', value: pt.key, label: 'Fiş zarfına göre büyüt' } : null;
        const recFixes = [recessFix, plugFix, { key: 'portEdit', value: pt.key, label: 'Fiş ölçüsü gir' }].filter(Boolean);
        add('warn', `${pt.name}: ön yüzü dış yüzeyden ${f(pt.recess)} mm içeride; fiş gövdesi duvara takılabilir.${pulledWhy}`,
          recFixes[0], focus, 'PORT-RECESS',
          { measured: num(pt.recess), limit: 1.5, op: '<=', unit: 'mm', ...(recFixes.length > 1 ? { fixes: recFixes } : {}) });
      }
      // PORT-PLUG (V2.11): IP'de kapaklı portun açıklığı fiş gövdesine göre açıldı ama zarf varsayım (aile tablosunda v ya da
      // genel yedek: kesit + 2 mm); gerçek fiş ölçüsü girilmeli ya da port servis (kapak açılarak) kullanımına çevrilmeli
      if (seal && pt.seal === 'cover' && pt.plugOpen && (pt.plugEnv.v || pt.plugEnv.generic)) {
        const how = pt.plugEnv.generic ? 'genel yedek: konnektör kesiti + kenar başına 2 mm' : 'aile tablosunda varsayım';
        add('warn', `${pt.name}: açıklık fiş gövdesine göre ${f(pt.plugEnv.w)} × ${f(pt.plugEnv.h)} mm açıldı ama fiş ölçüsü doğrulanmadı (${how}); ${seal.label} kapaklı portta fiş açıklıktan geçmeli. Kullanılacak fişin gövde ölçüsü girilmeli ya da port servis kullanımına (kapak açılarak) çevrilmeli.`,
          { key: 'portEdit', value: pt.key, label: 'Fiş ölçüsü gir' }, focus, 'PORT-PLUG',
          { fixes: [{ key: 'portEdit', value: pt.key, label: 'Fiş ölçüsü gir' }, { key: 'portUsage', value: `${pt.key}|service`, label: 'Servise çevir' }] });
      }
      // PORT-PLUG-REACH: zarfa göre açılan açıklıkta ön yüz fiş gövdesinin kavranabileceği derinliğin ötesinde
      // (erişim = fiş boyu − kavrama payı 10 mm, V)
      if (pt.plugOpen && pt.recess > pt.plugEnv.reach + 1e-6) {
        const reachFixes = [
          padSide > 1e-6 ? { key: 'cornerAxis', value: pt.axis === 0 ? 'y' : 'x', label: `${pt.axis === 0 ? 'Y' : 'X'} ekseni` } : null,
          seal ? { key: 'portUsage', value: `${pt.key}|service`, label: 'Servise çevir' } : null,
        ].filter(Boolean);
        add(seal ? 'error' : 'warn', `${pt.name}: ön yüzü dış yüzeyden ${f(pt.recess)} mm içeride; ${f(pt.plugEnv.len)} mm fiş gövdesi en çok ${f(pt.plugEnv.reach)} mm derinde kavranabilir (kavrama payı 10 mm, varsayım), fiş konnektöre yetişmeyebilir.${roomSide > 1e-6 ? ` Kavite ${roomTxt} uzatıldı.` : ''}${padSide > 1e-6 ? ` Köşe payı bu eksende ${f(padSide)} mm uzatıyor; eksen değiştirilirse derinlik ${axisGain(pt.recess - padSide)}.` : ''}${seal ? ' Konnektör duvara yaklaştırılmalı ya da port servis kullanımına (kapak açılarak) çevrilmeli.' : ' Konnektör duvara yaklaştırılmalı.'}`,
          reachFixes[0] || null, focus, 'PORT-PLUG-REACH',
          { measured: num(pt.recess), limit: pt.plugEnv.reach, op: '<=', unit: 'mm', ...(reachFixes.length > 1 ? { fixes: reachFixes } : {}) });
      }
    } else if (pt.recess < -0.05) {
      add('info', `${pt.name}: ön yüzü dış yüzeyden ${f(-pt.recess)} mm dışarı taşıyor.`, null, focus, 'PORT-RECESS', { measured: num(pt.recess), unit: 'mm' });
    }
    if (pt.cornerGap < rules.min_wall) {
      add('warn', `${pt.name}: açıklık köşeye çok yakın (${f(Math.max(pt.cornerGap, 0))} mm duvar kalıyor); köşe zayıflar.`, null, focus, 'PORT-CORNER-WEB',
        { measured: num(Math.max(pt.cornerGap, 0)), limit: rules.min_wall, op: '>=', unit: 'mm' });
    }
    if (proc === 'injection') {
      if (pt.style === 'window') {
        add('warn', `${pt.name}: kapalı pencere kalıpta yan maça (slider) gerektirir; çentik seçilirse gerekmez.`,
          seal ? null : { key: 'portStyle', value: `${pt.key}|notch`, label: 'Çentik yap' }, focus, 'INJ-SIDE-ACTION');
      }
    } else if (proc === 'fdm' && pt.style === 'window') {
      // Pencere tavanı köprüdür: ≤ 5 mm temiz, 5–10 mm hafif sarkma, > 10 mm geometri değişikliği (Hubs; He vd. 2026).
      // Kapaklı portun pahlı açıklığında (üst köşeler 45°) köprü düz kalan kısımdır.
      const bw = pt.roof > 0 ? pt.roofFlat : pt.openWidth;
      const bMeta = { measured: num(bw), limit: 10, op: '<=', unit: 'mm' };
      const bText = pt.roof > 0 ? `pencerenin üst köşeleri 45° pahlı (${f(pt.roof)} mm), düz kalan üst kenar ${f(bw)} mm köprü` : `pencerenin üst kenarı ${f(bw)} mm köprü`;
      if (bw > 10) {
        add('warn', `${pt.name}: ${bText} (> 10 mm); baskıda sarkar. Çentik açıklık (üstten açık) ya da üst kenara pah/kemer önerilir.`,
          seal ? null : { key: 'portStyle', value: `${pt.key}|notch`, label: 'Çentik yap' }, focus, 'FDM-BRIDGE', bMeta);
      } else if (bw > 5) {
        add('info', `${pt.name}: ${bText} (5–10 mm); baskıda hafif sarkma olabilir.`, null, focus, 'FDM-BRIDGE', bMeta);
      } else {
        add('ok', `${pt.name}: ${bText} (≤ 5 mm), temiz basılır.`, null, focus, 'FDM-BRIDGE', bMeta);
      }
    }
    if (proc === 'cnc') {
      sideMachining = true;
      // Açıklık parmak frezeyle işlenir: frezeden dar açıklık (pencerede en ve boy, çentikte en) o frezeyle açılamaz;
      // modelde köşe radyüsü açıklığa sığacak kadar küçültülür, bu da frezenin yarıçapının altında kalır
      const minDim = pt.style === 'notch' ? pt.openWidth : Math.min(pt.openWidth, pt.openHeight);
      const cMeta = { measured: num(minDim), limit: num(toolD), op: '>=', unit: 'mm' };
      if (pt.r < toolD / 2 - 1e-6 || minDim < toolD - 1e-6) {
        const sug = stdCutterAtMost((2 * pt.r) / 1.3);
        add('warn', `${pt.name}: ${styleText(pt.style)} açıklık ${f(pt.openWidth)} × ${f(pt.openHeight)} mm, Ø${f(toolD)} freze için dar: bu açıklık o frezeyle açılamaz, köşeler en az R${f(toolD / 2)} kalır (modelde R${f(pt.r)}). ${sug ? `Açıklık en fazla Ø${f(sug)} mm ayrı bir frezeyle işlenmeli` : 'Açıklık Ø1 mm\'den küçük frezeye kalıyor; büyütülmeli'}${sug ? ' ya da açıklık büyütülmeli' : ''}.`,
          null, focus, 'CNC-CUTOUT-TOOL', cMeta);
      }
    }
  }
  if (sideMachining) {
    const rs = openPorts.map((pt) => pt.r);
    const rMinCut = Math.min(...rs);
    add('info', `Yan duvar açıklıkları ikinci bağlama veya 4. eksen ister; açıklık köşe radyüsü R${f(cutR)} (1,3 × Ø${f(toolD)} takım yarıçapı)${rMinCut < cutR - 1e-6 ? `, dar açıklıklarda en küçük R${f(rMinCut)}` : ''}; kavite iç köşeleri R${f(rIn)}.`, null, null, 'CNC-SETUPS');
  }
  if (proc === 'injection' && openPorts.some((pt) => pt.style === 'notch')) {
    add('ok', 'Çentik tipi açıklıklar ana kalıp açılma yönünde: yan maça gerekmez.', null, null, 'INJ-SIDE-ACTION');
  }
  for (let i = 0; i < ports.length; i++) {
    for (let j = i + 1; j < ports.length; j++) {
      const A = ports[i], B = ports[j];
      if (!A.enabled || !B.enabled || A.cut === false || B.cut === false || A.side !== B.side) continue;
      const gap = Math.max(A.a0, B.a0) - Math.min(A.a1, B.a1);
      if (gap < rules.min_wall) {
        add('warn', `${A.name} ile ${B.name} açıklıkları arasında ${f(Math.max(gap, 0))} mm duvar kalıyor (${A.side}).`, null, { partId: A.partId }, 'PORT-WEB',
          { measured: num(Math.max(gap, 0)), limit: rules.min_wall, op: '>=', unit: 'mm' });
      }
    }
  }

  cat = 'kapak';
  // Çentik dolgu dili (V2.12): dil eklenen çentikler ve (kalan boşluk ya da genişlik TAB_MIN'den az) eklenmeyenler
  if (notchTabs.length || notchTabSkipped.length) {
    const skipTxt = notchTabSkipped.length
      ? `${notchTabSkipped.map((s) => s.name).join(', ')}: çentikte kalan boşluk ya da dil genişliği ${f(TAB_MIN)} mm'den az, dil eklenmedi.` : '';
    const tabTxt = notchTabs.map((t) => `${t.name} (${t.side}, ${f(t.h)} mm${t.raisedBy ? `, ${t.raisedBy} açıklığının üstünde` : ''})`).join(', ');
    const text = notchTabs.length
      ? `${notchTabs.length} port çentiği kapaktan inen dolgu diliyle kapanır: ${tabTxt}. Dil çentik yanlarında ${f(fit)} mm pay bırakır.` +
        `${lipCutBehindTabs === 'injection' ? ' Kapak dili dolgu dillerinin arkasında kesildi (kalın kesit olmasın).' : ''}` +
        `${lipCutBehindTabs === 'cnc' ? ` Kapak dili dolgu dillerinin iki yanında Ø${f(toolL)} freze çapı + 0,2 mm açıldı: dil ile dolgu dili arasındaki dikey iç köşe keskin işlenemez.` : ''}` +
        `${skipTxt ? ` ${skipTxt}` : ''}`
      : skipTxt;
    add('info', text, null, null, 'LID-NOTCH-TAB',
      { part: 'lid', ...(notchTabs.length ? { measured: num(Math.max(...notchTabs.map((t) => t.h))), unit: 'mm' } : {}) });
  }
  for (const r of lipRemoved) {
    add('info', r.path ? `Kapak dili ${r.side} kenarında kaldırıldı: ${r.who} dile sığmıyor (geri çekilmiş konnektörün önü açık kalmalı).`
      : `Kapak dili ${r.side} kenarında kaldırıldı: altında yüksek bileşen var${r.who ? ` (${r.who})` : ''}.`, null, r.who && !r.path ? partIdByName(r.who) : null, 'LID-LIP-REMOVED', { part: 'lid' });
  }
  for (const s of lipShortened) {
    add('info', `Kapak dili ${s.side} kenarında ${f(s.depth)} mm'ye kısaltıldı${s.who ? ` (${s.who})` : ''}.`, null, s.who && !s.path ? partIdByName(s.who) : null, 'LID-LIP-SHORT', { part: 'lid' });
  }
  for (const s of lipSplit) {
    add('info', `Kapak dili ${s.side} kenarında ${s.names.join(', ')} açıklığının önünde kesildi: konnektör duvara ulaşmadığından fiş yolu açık kalır.`,
      null, s.partId != null ? { partId: s.partId } : null, 'LID-LIP-SHORT', { part: 'lid' });
  }
  if (lipBars.length === 0) {
    // En az bir kenarda dil sığsın diye gereken üst boşluk (bileşen üstüne)
    const extras = lipRemoved.filter((r) => Number.isFinite(r.allowed)).map((r) => lr.lid_lip_min_depth - r.allowed);
    const extra = extras.length ? Math.min(...extras) : null;
    const tc = extra !== null && extra > 0 && extra < 30 ? ceil01(p.topClearance + extra) : null;
    add('warn', 'Kapağı konumlayacak dil hiçbir kenara sığmadı: kapak gövdeye göre kayabilir.' + (tc ? ` Bileşen üstü boşluk ${f(tc)} mm olursa en az bir kenarda dil sığar.` : ' Bileşen üstü boşluğun artırılması önerilir.'),
      tc ? { key: 'topClearance', value: tc, label: `üst boşluğu ${f(tc)} mm yap` } : null, null, 'LID-LIP-NONE', { part: 'lid' });
  }

  // Geçmeli kapak: yerleşim, kol uzaması, malzeme, süreç (IP bulgusu kendi kategorisiyle gelir)
  if (snap) for (const c of snap.checks) addC(c);

  // Bağlantı kontrolleri
  cat = 'baglanti';
  if (!mountHoles.length) {
    if (!edge.active) {
      add('warn', 'Kartta montaj deliği bulunamadı: PCB tutucu (standoff) üretilmedi, kart muhafaza içinde serbest kalır.',
        { key: 'edgeHold', value: 'on', label: 'Kart kenarı tutucu' }, null, 'FAS-NO-HOLES');
    }
    if (lidMode === 'screw') {
      add('info', 'Kapak vidası montaj deliklerine bağlı olduğundan kapak yalnızca geçmeyle tutunur; vidalı kapak için köşe vidaları seçilmeli.',
        { key: 'lidMode', value: 'corner', label: 'Köşe vidaları' }, null, 'LID-NO-SCREW');
    }
  } else if (!usedHoles.length) {
    if (!edge.active) add('warn', 'Hiçbir montaj deliği seçilmedi: PCB tutucu üretilmedi.', { key: 'edgeHold', value: 'on', label: 'Kart kenarı tutucu' }, null, 'FAS-NO-HOLES');
  } else {
    // Kartın dengeli tutulması (V2.14): kullanılan delikler ve açıksa kenar destekleri en az üç noktada, bir doğru üzerinde
    // olmadan ve karta yayılarak (edgehold.js holdSpreadCheck)
    addC(holdSpreadCheck({ holes: usedHoles, pads: edge.active ? edge.pads : [], box: b.box, edgeActive: edge.active }));
  }
  for (const c of edge.checks) addC(c);
  for (const c of fastenChecks) addC(c);
  if (standoffs.length) {
    // İnce uzunluk: tüm (gövdeyle tek parça) standoff'lar; en kötü durum
    const sl = standoffs.filter((s) => s.integral !== false).map((s) => ({ s, r: (s.z1 - s.z0) / s.od }));
    const worst = sl.length ? sl.reduce((a, q) => (q.r > a.r ? q : a)) : null;
    const over = sl.filter((q) => q.r > 4);
    if (worst && over.length) {
      add('warn', `Standoff boyu/çapı oranı ${f(worst.r)} (${f(worst.s.z1 - worst.s.z0)} mm / Ø${f(worst.s.od)}, ${over.length}/${sl.length} standoff'ta > 4): ince uzun, kırılma ve titreşim riski. Duvara kaburgayla bağlanması önerilir.`,
        null, null, 'FAS-STANDOFF-SLENDER', { measured: num(worst.r), limit: 4, op: '<=', unit: '' });
    } else {
      const st = standoffs[0];
      add('ok', `${standoffs.length} standoff (Ø${[...new Set(standoffs.map((s) => f(s.od)))].join(' / ')} × ${f(p.standoffHeight)} mm), ${METHOD_TEXT[method]} ile.`,
        null, null, 'FAS-STANDOFF-SLENDER', worst ? { measured: num(worst.r), limit: 4, op: '<=', unit: '' } : { measured: num(p.standoffHeight / st.od), unit: '' });
    }
    if (method === 'insert' && proc === 'fdm') {
      add('info', rules.insert_temp_c
        ? `İnsertler havya ucuyla dik bastırılmalı: ${rules.label} için uç sıcaklığı ≈ ${rules.insert_temp_c} °C (baskı sıcaklığı + 10–20 °C); derinliğin ~%90'ı eritilir, kalanı düz uçla yüzeyle aynı hizaya bastırılır.`
        : 'İnsertler havya ucuyla dik bastırılmalı (PLA ~225 °C, PETG ~245 °C, ABS ~265 °C); derinliğin ~%90\'ı eritilir, kalanı düz uçla bastırılır.', null, null, 'FDM-INSERT-TEMP');
    }
  }
  if (lidTubes.length) {
    // Kapak boruları: tümü; en kötü boy/çap oranı
    const worstT = lidTubes.reduce((a, t) => (t.length / t.od > a.length / a.od ? t : a));
    const ratio = worstT.length / worstT.od;
    const tMeta = { measured: num(ratio), limit: lr.process === 'cnc' ? 3 : 6, op: '<=', unit: '', part: 'lid' };
    // Düzeltme: kapak köşe vidalarıyla bağlanır (kart kendi vidasıyla tutulur, kapak borusu kalmaz)
    const tubeFix = lidMode === 'screw' ? { key: 'lidMode', value: 'corner', label: 'Köşe vidaları' } : null;
    if (lr.process === 'cnc' && ratio > 3) {
      add('warn', `Kapaktaki ${f(worstT.length)} mm boyundaki borular (boy/çap ${f(ratio)}) CNC'de çok malzeme kaldırmayı gerektirir; hazır metal aralayıcı (spacer) kullanılması ya da kapağın köşe vidalarıyla bağlanması önerilir.`, tubeFix, null, 'LID-TUBE-SLENDER', tMeta);
    } else if (ratio > 6) {
      add('warn', `Kapak boruları ince uzun (boy/çap ${f(ratio)}, ${f(worstT.length)} mm): ${lr.process === 'injection' ? 'maça pimi eğilebilir, dolum zorlaşır' : 'baskıda titreşebilir'}; kapak köşe vidalarıyla bağlanabilir.`, tubeFix, null, 'LID-TUBE-SLENDER', tMeta);
    } else {
      add('ok', `${lidTubes.length} kapak borusu kapak ile PCB'yi aynı vidayla sıkıştırıyor (en ince boy/çap ${f(ratio)}).`, null, null, 'LID-TUBE-SLENDER', tMeta);
    }
  } else if (standoffs.length && lidMode === 'screw') {
    add('warn', 'Hiçbir montaj deliğinin üstü boş değil: kapak borusu yapılamadı, kapak yalnızca geçmeyle tutunur.', { key: 'lidMode', value: 'corner', label: 'Köşe vidaları' }, null, 'LID-TUBE-NONE');
  } else if (lidMode === 'none') {
    const toSnap = { key: 'lidMode', value: 'snap', label: 'Geçme kancası' };
    const press = { key: 'fitLid', value: 'press', label: 'Sıkı geçme' };
    add('info', fitSel.lid === 'press'
      ? `Kapak vidasız: dil gövdeye sıkı geçer (kenar boşluğu ${f(fit)} mm); ilk parçada takılıp çıkarılarak denenmeli. Kapak kancayla tutulacaksa geçme kancası seçilebilir.`
      : 'Kapak vidasız: yalnızca konumlandırma diliyle tutunur; sürtünmeyle tutması için kapak geçmesi Sıkı seçilmeli ya da geçme kancası kullanılmalı.',
    fitSel.lid === 'press' ? toSnap : press, null, 'LID-SNAP', { part: 'lid', fixes: fitSel.lid === 'press' ? [toSnap] : [press, toSnap] });
  }

  // Kutunun bağlanması (montaj)
  cat = 'montaj';
  for (const c of mount.checks) addC(c);

  // Panel elemanları
  cat = 'panel';
  for (const c of panel.checks) addC(c);

  // --- Kurulum ölçüleri (V2.20): dış ölçü (kulaklar, lastik ayak ve DIN klipsi dahil; dışa taşan panel elemanları — rakor,
  // konnektör — dahil değil) ve katkıları; kilitli sınırlar (REQ-ENVELOPE) ve kilitli montaj deliği koordinatları
  // (REQ-MOUNT-HOLES) ---
  cat = 'montaj';
  const earsAxis = mount.footprint ? (mount.footprint.L > outer.L + 1e-6 ? 0 : mount.footprint.W > outer.W + 1e-6 ? 1 : null) : null;
  for (const k of [0, 1]) envAdd(k, 'Et kalınlığı (2 ×)', 2 * wall);
  if (earsAxis !== null) envAdd(earsAxis, 'Montaj kulakları (2 ×)', earsAxis === 0 ? mount.footprint.L - outer.L : mount.footprint.W - outer.W);
  const feetH = Math.max(0, ...(panel.visuals || []).filter((v) => v.kind === 'foot').map((v) => Number(v.h) || 0));
  const dinT = mount.din ? Number(mount.din.tp) || 0 : 0;
  const vParts = [
    ['Taban', floor], ['PCB altı yükseklik', p.standoffHeight], ['Kart kalınlığı', b.top - b.bottom],
    [`Kart üstündeki en yüksek parça${analysis.maxAbove?.name ? ` (${analysis.maxAbove.name})` : ''}`, above],
    ['Bileşen üstü boşluk', p.topClearance], ['Kapak fiş bölgesi', cavTop - cavBase], ['Kapak', lidT], ['Lastik ayak', feetH], ['DIN klipsi', dinT],
  ].map(([what, mm]) => ({ what, mm })).filter((q) => q.mm > 1e-6);
  const envLock = options.envelope && typeof options.envelope === 'object' ? options.envelope : null;
  const envelope = { locked: false };
  const envVal = [mount.footprint ? mount.footprint.L : outer.L, mount.footprint ? mount.footprint.W : outer.W, outer.H + feetH + dinT];
  [['L', 'Uzunluk (X'], ['W', 'Genişlik (Y'], ['H', 'Yükseklik (Z']].forEach(([k, lab], ax) => {
    const incl = ax < 2 ? (mount.type === 'ears' ? ', kulaklar dahil' : '') : [feetH > 0 ? ', lastik ayak dahil' : '', dinT > 0 ? ', DIN klipsi dahil' : ''].join('');
    const lim = Number(envLock?.[k]);
    const limit = Number.isFinite(lim) && lim > 0 ? round2(lim) : null;
    if (limit !== null) envelope.locked = true;
    const value = round2(envVal[ax]);
    const parts = (ax < 2 ? envParts[ax] : vParts).map((q) => ({ what: q.what, mm: q.mm })).sort((a, c) => c.mm - a.mm);
    envelope[k] = { label: `${lab}${incl})`, value, limit, over: limit !== null ? round2(value - limit) : null, parts };
  });
  if (envelope.locked) {
    const bad = ['L', 'W', 'H'].filter((k) => envelope[k].limit !== null && envelope[k].value > envelope[k].limit + 0.005);
    for (const k of bad) {
      const e = envelope[k];
      add('error', `${e.label} ${f(e.value)} mm, kilitli sınır ${f(e.limit)} mm: ${f(e.value - e.limit)} mm fazla. Ölçüyü oluşturanlar (büyükten küçüğe): ` +
        `${e.parts.map((q) => `${q.what} ${f(q.mm)} mm`).join(', ')}. Kilit kullanıcı kararıdır: döngü bu ölçüyü büyüten düzeltmeyi uygulamaz.`,
      null, null, 'REQ-ENVELOPE', { measured: e.value, limit: e.limit, op: '<=', unit: 'mm' });
    }
    if (!bad.length) {
      const rows = ['L', 'W', 'H'].filter((k) => envelope[k].limit !== null).map((k) => `${envelope[k].label.split(' (')[0].toLocaleLowerCase('tr')} ${f(envelope[k].value)} ≤ ${f(envelope[k].limit)} mm`);
      add('ok', `Dış ölçüler kilitli sınırlar içinde${mount.type === 'ears' ? ' (kulaklar dahil)' : ''}: ${rows.join(', ')}.`, null, null, 'REQ-ENVELOPE');
    }
  }
  // Kilitli montaj deliği koordinatları (kart eksenlerinde). Delik başına izin ASME Y14.5 Ek B sabit bağlantı elemanı
  // formülünden: mevcut delikler tam yerinde sayılır, vida (F, kilitli vidanın anma çapı) kutunun geçiş deliğinde (H) kenar başına
  // (H − F)/2 oynar; uzun delikte uzun eksende ± uzama/2 eklenir. Eşleme en yakın delikle; sapmalar ortak bir kaymayla
  // izne giriyorsa desen aynıdır, kart kutuyla birlikte kayar (uyarı)
  const lockHoles = Array.isArray(options.mountHoles?.holes)
    ? options.mountHoles.holes.map((h) => ({ x: Number(h?.x), y: Number(h?.y) })).filter((h) => Number.isFinite(h.x) && Number.isFinite(h.y)) : [];
  if (lockHoles.length) {
    const lockSize = /^M\d+(\.\d+)?$/.test(String(options.mountHoles.size || '')) ? options.mountHoles.size : null;
    const curH = (mount.holes || []).filter((h) => h.kind === 'ear' || h.kind === 'floor');
    const F = Number(String(lockSize || options.mount?.size || 'M4').slice(1));
    const pat = (hs) => {
      const xs = hs.map((h) => h.x);
      const ys = hs.map((h) => h.y);
      return `${f(Math.max(...xs) - Math.min(...xs))} × ${f(Math.max(...ys) - Math.min(...ys))}`;
    };
    const lockTxt = `${lockHoles.length} delik${lockSize ? ` ${lockSize}` : ''}, aralık ${pat(lockHoles)} mm`;
    const holeMeta = (measured, limit, op = '<=', unit = 'mm') => ({ measured, limit, op, unit });
    if (!curH.length) {
      add('error', `Montaj delikleri kilitli (${lockTxt}), ama tasarımda kurulum deliği yok (${mount.type === 'din' ? 'kutu DIN rayına takılır' : 'sabitleme seçilmedi'}): kutu mevcut deliklere bağlanamaz.`,
        null, null, 'REQ-MOUNT-HOLES', holeMeta(0, lockHoles.length, '=', 'adet'));
    } else if (curH.length !== lockHoles.length) {
      add('error', `Montaj delikleri kilitli: ${lockTxt}; tasarımda ${curH.length} delik, aralık ${pat(curH)} mm. Kutu mevcut deliklere bağlanamaz.`,
        null, null, 'REQ-MOUNT-HOLES', holeMeta(curH.length, lockHoles.length, '=', 'adet'));
    } else {
      const used = new Set();
      const pairs = lockHoles.map((L, i) => {
        let best = -1;
        let bd = Infinity;
        curH.forEach((h, j) => {
          const dd = Math.hypot(h.x - L.x, h.y - L.y);
          if (!used.has(j) && dd < bd - 1e-9) { bd = dd; best = j; }
        });
        used.add(best);
        const h = curH[best];
        return { i, L, h, dx: h.x - L.x, dy: h.y - L.y };
      });
      const allowOf = (h) => (h.d - F) / 2;
      const offOf = (h, dx, dy) => (h.slot > 0
        ? Math.hypot(Math.max(0, Math.abs(h.slotAxis === 0 ? dx : dy) - h.slot / 2), h.slotAxis === 0 ? dy : dx)
        : Math.hypot(dx, dy));
      const fitsAt = (h, dx, dy) => offOf(h, dx, dy) <= allowOf(h) + 1e-6;
      const allow = Math.min(...curH.map(allowOf));
      const slotTxt = curH.some((h) => h.slot > 0) ? `, uzun delikte uzun eksende ±${f(Math.max(...curH.map((h) => h.slot || 0)) / 2)} mm daha` : '';
      const maxDev = Math.max(...pairs.map((q) => Math.hypot(q.dx, q.dy)));
      if (allow < 0) {
        add('error', `Montaj delikleri Ø${f(Math.min(...curH.map((h) => h.d)))}, kilitli ${lockSize || `M${f(F)}`} vidadan küçük: vida geçmez.`,
          null, null, 'REQ-MOUNT-HOLES', holeMeta(num(Math.min(...curH.map((h) => h.d))), F, '>='));
      } else if (pairs.every((q) => fitsAt(q.h, q.dx, q.dy))) {
        add('ok', `${lockHoles.length} montaj deliği kilitli koordinatlarda: en büyük sapma ${f(maxDev)} mm, izin (H − F)/2 = ${f(allow)} mm${slotTxt}.`,
          null, null, 'REQ-MOUNT-HOLES', holeMeta(num(maxDev), num(allow)));
      } else {
        const tx = pairs.reduce((s, q) => s + q.dx, 0) / pairs.length;
        const ty = pairs.reduce((s, q) => s + q.dy, 0) / pairs.length;
        if (pairs.every((q) => fitsAt(q.h, q.dx - tx, q.dy - ty))) {
          add('warn', `Montaj deliği deseni kilitli desenle aynı, ama ${f(Math.hypot(tx, ty))} mm kaymış (X ${tc(f(tx))}, Y ${tc(f(ty))} mm): kutu mevcut deliklere bağlanır, kart ve konnektörler kutuyla birlikte kayar.`,
            null, null, 'REQ-MOUNT-HOLES', holeMeta(num(maxDev), num(allow)));
        } else {
          const w = pairs.reduce((a, q) => (offOf(q.h, q.dx, q.dy) - allowOf(q.h) > offOf(a.h, a.dx, a.dy) - allowOf(a.h) ? q : a));
          add('error', `Montaj delikleri kilitli koordinatlara uymuyor: ${w.i + 1}. delik (X ${tc(f(w.L.x))}, Y ${tc(f(w.L.y))}) ${f(Math.hypot(w.dx, w.dy))} mm sapıyor, izin (H − F)/2 = ${f(allowOf(w.h))} mm${slotTxt}; ortak kaymayla da desen tutmuyor. Kilitli ${lockTxt}; tasarımda aralık ${pat(curH)} mm.`,
            null, null, 'REQ-MOUNT-HOLES', holeMeta(num(maxDev), num(allow)));
        }
      }
    }
  }

  // Sızdırmazlık (IP) kontrolleri
  cat = 'ip';
  if (seal) {
    if (wall < groove.rimNeed - 1e-6) {
      add('error', `${seal.label} conta kanalı (${f(groove.width)} × ${f(groove.depth)} mm) ve iki yanındaki ${f(seal.land)} mm et payı için et kalınlığı en az ${f(groove.rimNeed)} mm olmalı; şu an ${f(wall)} mm.`,
        { key: 'wall', value: groove.rimNeed, label: `${f(groove.rimNeed)} mm uygula` }, null, 'IP-RIM', { measured: num(wall), limit: groove.rimNeed, op: '>=', unit: 'mm' });
    } else {
      add('ok', `Conta kanalı ${f(groove.width)} × ${f(groove.depth)} mm: Ø${f(seal.cord_d)} kordon %${Math.round(seal.squeeze * 100)} sıkışır, kanal doluluğu %${Math.round(groove.fill * 100)}.`,
        null, null, 'IP-RIM', { measured: num(wall), limit: groove.rimNeed, op: '>=', unit: 'mm' });
    }
    // Kanalın İÇ köşe radyüsü ≥ 3 × kordon çapı (Parker ORD 5700 §4.3, ideal 6×): iç radyüs = orta çizgi (iç köşe + et/2) − kanal genişliği/2.
    // Gerekli iç köşe radyüsü o anki et kalınlığıyla hesaplanır: döngüde et kalınlığı önce değişir (DOWNSTREAM), kilitliyse
    // kullanıcının değeri geçerlidir; böylece köşe radyüsü hiç gelmeyecek bir duvar kalınlığına göre büyütülmez.
    const grIn = rIn + wall / 2 - groove.width / 2;
    const grNeed = 3 * seal.cord_d;
    const gMeta = { measured: num(grIn), limit: num(grNeed), op: '>=', unit: 'mm' };
    if (wall < groove.rimNeed - 1e-6) {
      // Kanal duvara sığmıyor (IP-RIM hatası): köşe radyüsü büyütmek kanalı sığdırmaz; önce et kalınlığı çözülmeli
      add('info', `Conta kanalı duvara sığmadığı için iç köşe radyüsü değerlendirilmedi (önce IP-RIM: et kalınlığı en az ${f(groove.rimNeed)} mm); şu anki değer ${f(Math.max(grIn, 0))} mm, gereken en az ${f(grNeed)} mm.`,
        null, null, 'IP-GROOVE-RADIUS', gMeta);
    } else if (grIn < grNeed - 1e-6) {
      const crNeed = ceil005(grNeed + groove.width / 2 - wall / 2);
      add('warn', `Conta kanalı iç köşe radyüsü ${f(Math.max(grIn, 0))} mm, Ø${f(seal.cord_d)} kordon için en az ${f(grNeed)} mm (3 × kordon çapı, ideal 6×) olmalı: kordon köşede ezilir ya da kalkar.`,
        crNeed > p.cornerRadius + 1e-6 ? { key: 'cornerRadius', value: crNeed, label: `iç köşe radyüsü ${f(crNeed)} mm` } : null, null, 'IP-GROOVE-RADIUS', gMeta);
    } else {
      add('ok', `Conta kanalı iç köşe radyüsü ${f(grIn)} mm ≥ 3 × Ø${f(seal.cord_d)} kordon (${f(grNeed)} mm).`, null, null, 'IP-GROOVE-RADIUS', gMeta);
    }
    // Standart O-ring (oring.js): ölçü ve gerilme; malzeme ve en yüksek çalışma sıcaklığı
    const grooveD = innerPerimeter / Math.PI;
    // En büyük gerilme ölçü tablosundan (kurum değiştirebilir), yoksa Parker'ın %5'i
    const maxSPct = num(oringMaxStretch(options.orings) * 100);
    if (oring) {
      add('ok', `O-ring ${f(oring.id)} × ${f(oring.cs)}${oringMat ? ` ${oringMat.label}` : ''}: kanal iç duvar çevresi ${f(innerPerimeter)} mm (eşdeğer Ø${f(grooveD)}); halka iç duvara %${f1(oring.stretch * 100)} gerilir, ISO 3601-1 iç çap toleransıyla (±${f(oring.tol)} mm) %${f1(oring.stretchMin * 100)}–${f1(oring.stretchMax * 100)}: gevşemez, en çok %${f(maxSPct)}.`,
        null, null, 'IP-ORING', { measured: num(oring.stretch * 100), limit: maxSPct, op: '<=', unit: '%' });
    } else {
      const why = options.orings
        ? `Kanal iç duvar çevresine (${f(innerPerimeter)} mm, eşdeğer Ø${f(grooveD)}) uyan standart O-ring ölçü tablosunda yok: Ø${f(seal.cord_d)} kesitte, toleransta da iç duvarı saran ve en çok %${f(maxSPct)} gerilen ölçü bulunamadı.`
        : 'O-ring ölçü tablosu (rules/orings.json) yüklenemedi.';
      add('warn', `${why} Conta, uçları yapıştırılan kordondan halka yapılır; ek yeri sızdırmazlığın zayıf noktasıdır. ${options.orings ? 'Ölçü tablosuna uygun ölçüyü ekleyin ya da kutu ölçülerini değiştirin.' : 'Sayfayı yenileyip yeniden deneyin.'}`,
        null, null, 'IP-ORING');
    }
    if (oring && oringMat) {
      const tMax = Number.isFinite(options.tempMax) ? options.tempMax : null;
      // V2.20: en düşük çalışma sıcaklığı da malzemenin alt sınırıyla karşılaştırılır
      const tMin = Number.isFinite(options.tempMin) ? options.tempMin : null;
      const hot = tMax !== null && tMax > oringMat.t_max;
      const cold = tMin !== null && tMin < oringMat.t_min;
      const tMeta = tMax !== null && (hot || !cold) ? { measured: tMax, limit: oringMat.t_max, op: '<=', unit: '°C' }
        : tMin !== null ? { measured: tMin, limit: oringMat.t_min, op: '>=', unit: '°C' } : null;
      const reqTxt = [tMax !== null ? `en yüksek çalışma sıcaklığı ${tMax} °C` : null, tMin !== null ? `en düşük çalışma sıcaklığı ${tc(tMin)} °C` : null].filter(Boolean).join(', ');
      if (oringMat.fits) {
        add('ok', `O-ring malzemesi ${oringMat.label}: ${oringMat.name}, ${tc(oringMat.t_min)}…${oringMat.t_max} °C. Contalı kutu dış ortam ve su için seçildi${reqTxt ? `; ${reqTxt}` : ''}. ${oringMat.note}`,
          null, null, 'IP-ORING-MAT', tMeta);
      } else if (oringMat.reason === 'env') {
        // Tabloda dış ortama (ozon, UV, hava koşulları) dayanıklı malzeme yok: kurum tabloyu yalnız NBR'ye indirmiş olabilir
        const out = [hot ? `En yüksek çalışma sıcaklığı ${tMax} °C de bu malzemenin üst sınırını aşıyor.` : null,
          cold ? `En düşük çalışma sıcaklığı ${tc(tMin)} °C de bu malzemenin alt sınırının altında.` : null].filter(Boolean).map((s) => ` ${s}`).join('');
        add('warn', `O-ring tablosunda dış ortama (ozon, UV, hava koşulları) dayanıklı malzeme yok; ${oringMat.label} (${tc(oringMat.t_min)}…${oringMat.t_max} °C) yazıldı, dış ortamda ömrü kısalır.${out} Ölçü tablosuna dış ortama dayanıklı bir malzeme (ör. EPDM 70) eklenmeli.`,
          null, null, 'IP-ORING-MAT', tMeta);
      } else {
        const what = [hot ? `En yüksek çalışma sıcaklığı ${tMax} °C hiçbir malzemenin üst sınırına` : null,
          cold ? `${hot ? 'en' : 'En'} düşük çalışma sıcaklığı ${tc(tMin)} °C hiçbir malzemenin alt sınırına` : null].filter(Boolean).join(', ');
        add('warn', `${what} uymuyor (O-ring tablosu); en yakını ${oringMat.label} (${tc(oringMat.t_min)}…${oringMat.t_max} °C) yazıldı. Ölçü tablosuna bu sıcaklıklara uygun bir malzeme eklenmeli ya da sıcaklık gereksinimi gözden geçirilmeli.`,
          null, null, 'IP-ORING-MAT', tMeta);
      }
    } else if (oring) {
      add('warn', 'O-ring malzeme listesi boş: ölçü tablosuna (rules/orings.json) malzeme ekleyin.', null, null, 'IP-ORING-MAT');
    }
    const lidScrewList = screws.filter((s) => s.lid);
    if (!lidScrewList.length) {
      add('error', `${seal.label} için kapak contayı sıkıştıracak vidalarla bağlanmalı; şu an vidalı kapak yok (montaj deliği veya köşe vidaları gerekir).`,
        lidMode !== 'corner' ? { key: 'lidMode', value: 'corner', label: 'Köşe vidaları' } : null, null, 'IP-CLAMP-NONE');
    } else {
      // Sıkıştırma noktaları conta orta çizgisine izdüşürülür; en büyük boşluk aranır. Köşe vidaları duvara bağlıdır;
      // PCB vidaları ancak conta çizgisine yakınsa (et/2 + 3 × kapak kalınlığı) kapağı duvar üstüne bastırır.
      const path = roundedRectPath(center[0], center[1], grooveGeom.L, grooveGeom.W, grooveGeom.r);
      const reach = wall / 2 + 3 * lidT;
      const clamps = lidScrewList.map((s) => ({ s, pr: path.project(s.x, s.y) })).filter((c) => c.s.role === 'corner' || c.pr.dist <= reach + 1e-6);
      const ss = clamps.map((c) => c.pr.s).sort((a, b2) => a - b2);
      let maxGap = path.length;
      if (ss.length >= 2) {
        maxGap = path.length - ss[ss.length - 1] + ss[0];
        for (let i = 1; i < ss.length; i++) maxGap = Math.max(maxGap, ss[i] - ss[i - 1]);
      }
      const excluded = lidScrewList.length - clamps.length;
      // Bu yerleşimde aralığı karşılayan en ince et (0,1 mm ızgara; et değişince köşe yayları aşağıdaki düzeltmedeki gibi
      // uzar ya da kısalır): GEN-WALL-RANGE'in IP gerekçesi
      ipClampGap = maxGap;
      for (let i = Math.ceil(rules.min_wall * 10 - 1e-6); i <= Math.round((wall + 6) * 10) && ipClampNeed === null; i++) {
        const w = i / 10;
        if (pitchMaxOf(w, lidTOf(w)) >= maxGap + (Math.PI / 2) * (w - wall) - 1e-9) ipClampNeed = w;
      }
      // Sınır sabit değil (V2.11, spec §4.6): kapak kenarı iki vida arasında ankastre kiriş gibi eğilir; aralığın ortasında
      // conta statik bandın altına inmemeli (ipcalc.js clampPitchMax: Lindley, Gent)
      const pMeta = { measured: num(maxGap), limit: pMax, op: '<=', unit: 'mm' };
      const physTxt = `p_max ${pMax} mm: ${lr.label} kapak E ${f(lidE.E)} MPa${lidE.assumed ? ' (malzeme verisinde modül yok, en esnek bilinen değer varsayıldı)' : ''}, t ${f(lidT)} mm, kenar şeridi ${f(wall)} mm; Ø${f(seal.cord_d)} kordonun %${Math.round(seal.squeeze * 100)} sıkışması aralık ortasında en az %${Math.round(sealEpsMin * 100)} kalır`;
      const nEdgeS = clamps.filter((c) => c.s.edge).length;
      const roomTxt = Object.keys(edgeRoom).length
        ? ` Kenar boss'larına yer için kavite ${Object.entries(edgeRoom).map(([sd, v]) => `${sd} kenarında ${f(v)} mm`).join(', ')} genişletildi.` : '';
      if (maxGap > pMax) {
        let fix = null;
        if (lidMode === 'corner') {
          // Daha kalın et hem kenar şeridini hem (aynı malzemede) kapağı kalınlaştırır: p_max(w) ≥ aralık olan en küçük et.
          // Conta yolu et ortasından geçer: et Δ kalınlaşınca her çeyrek köşe yayı (π/4)·Δ uzar, aralık en çok iki yay içerir
          for (let i = 1; i <= 60 && !fix; i++) {
            const w = Math.round((wall + 0.1 * i) * 10) / 10;
            if (pitchMaxOf(w, lidTOf(w)) >= maxGap + (Math.PI / 2) * (w - wall) - 1e-9) fix = { key: 'wall', value: w, label: `${f(w)} mm uygula` };
          }
        } else fix = { key: 'lidMode', value: 'corner', label: 'Köşe vidaları' };
        const lack = edgeWalls.filter((ew) => !ew.ok);
        const lackTxt = lack.length ? ` Kenar boss'una yer kalmayan duvar: ${lack.map((ew) => `${ew.side}${ew.by.length ? ` (${ew.by.join(', ')})` : ''}`).join('; ')}.` : '';
        add('warn', `Conta boyunca en büyük sıkıştırma aralığı ${f(maxGap)} mm (${clamps.length} vida contaya yakın${excluded ? `; conta çizgisine ${f(reach)} mm'den uzak ${excluded} vida sayılmadı` : ''}); ${seal.label} için ≤ ${pMax} mm (${physTxt}). Kapak aralığın ortasında esneyip contayı yeterince sıkıştırmayabilir.${lackTxt} ${lidMode === 'corner' ? (fix ? `Et ${f(fix.value)} mm'ye çıkarılırsa kapak kenarı yeterince rijit olur.` : 'Daha rijit kapak malzemesi gerekir.') : 'Köşe vidalarıyla kapak bağlantısı önerilir.'}`,
          fix, null, 'IP-CLAMP-PITCH', pMeta);
      } else {
        add('ok', `Conta boyunca en büyük sıkıştırma aralığı ${f(maxGap)} mm (≤ ${physTxt}); ${clamps.length} vida${nEdgeS ? `, ${nEdgeS} kenar vidası dahil` : ''}.${roomTxt}`, null, null, 'IP-CLAMP-PITCH', pMeta);
      }
      add('info', countersunk
        ? 'Kapak vidaları conta halkasının içinden geçiyor: havşa başlı vidada pul kullanılamaz, havşaya sıvı sızdırmazlık / vida sabitleyici sürülmeli (ya da silindir başlı vida + sızdırmazlık pulu seçilmeli).'
        : 'Kapak vidaları conta halkasının içinden geçiyor: her vida başının altına sızdırmazlık pulu konmalı.', null, null, 'IP-SEAL-WASHER');
    }
    for (const c of ipPortIssues) addC(c);
    // IP-PORT-SEAL: açık (sızdırmaz değil) bırakılan port. Düzeltme dışarıdan servis (vidalı kapak); varsayılan kullanım
    // başkaysa (kullanılmıyor, kalıcı kablo, sahada tak-çıkar) o da
    for (const pt of ports) {
      if (!pt.enabled || pt.seal !== 'open') continue;
      const def = defaultUsage(pt.name, pt.partId, ctxFor(pt.key, pt.name, pt.partId).powerId);
      const sealFixes = [{ key: 'portUsage', value: `${pt.key}|access`, label: USAGE_LABEL.access },
        def !== 'access' && def !== 'open' ? { key: 'portUsage', value: `${pt.key}|${def}`, label: USAGE_LABEL[def] } : null].filter(Boolean);
      add('error', `${pt.name} (${pt.side}): açıklık açık bırakıldı, sızdırmaz değil; ${seal.label} için vidalı kapak, panel parçası ya da kablo rakoru seçilmeli.`,
        sealFixes[0], { partId: pt.partId }, 'IP-PORT-SEAL', sealFixes.length > 1 ? { fixes: sealFixes } : null);
    }
    // Kapak ve taban açıklığı (V2.18, spec §8.9): "Açık" kesim açar ama IP ile bağdaşmaz. Kapaktaki konnektörün düzeltmesi
    // Servis (kapak açılarak; fiş bölgesi), diğerlerinin Kullanılmıyor. Dışarıdan servis kapağı bu sürümde yok (takip)
    for (const fp of facePorts) {
      if (fp.usage !== 'open') continue;
      const svc = fp.face === '+Z' && fp.role === 'connector';
      const fixes = [svc ? { key: 'portUsage', value: `${fp.key}|service`, label: USAGE_LABEL.service } : null,
        { key: 'portUsage', value: `${fp.key}|none`, label: USAGE_LABEL.none }].filter(Boolean);
      const why = fp.part === 'lid'
        ? 'kapak açıklığından düşey damla (IPX1) doğrudan kartın üstüne düşer, toz koruması (IP5X/6X) da bozulur'
        : 'taban açıklığından toz (IP5X/6X) ve sıçrayan su doğrudan kartın altına girer';
      add('error', `${fp.name} (${fp.part === 'lid' ? 'kapak' : 'taban'}): açıklık açık bırakıldı, sızdırmaz değil; ${why}. ` +
        `${seal.label} için ${svc ? 'fiş kapak açılarak takılmalı (Servis) ya da ' : ''}açıklık kapalı kalmalı.`,
        fixes[0], { partId: fp.partId }, 'IP-PORT-SEAL', fixes.length > 1 ? { fixes } : null);
    }
    // IP-PORT-USAGE (bilgi, tek bulgu): her IP portunun kullanımı (varsayılan mı) ve porta dönüşmemiş konnektör ailesi
    // parçalarının duvara en yakın kenarındaki kullanımı (ör. içeri alınan, kullanılmayan USB-C)
    {
      const line = (name, side, u) => `${name} (${side}): ${USAGE_LABEL[u.usage] || u.usage}${u.auto ? ' · varsayılan' : ''}`;
      const lines = ipPorts.map((pt) => line(pt.name, pt.side, { usage: pt.usage, auto: pt.usageAuto }));
      const inPorts = new Set(ports.map((pt) => pt.partId));
      const faceOf = new Map(facePorts.map((fp) => [String(fp.partId), fp]));
      for (const c of portCandidates) {
        if (inPorts.has(c.partId) || !connectorFamily(c.name)) continue;
        // Kapak ya da taban listesindeki parça: yüzü ve yüz kullanımı (spec §8.9)
        const fp = faceOf.get(String(c.partId));
        if (fp) {
          lines.push(line(c.name, fp.part === 'lid' ? 'kapak' : 'taban', { usage: fp.usage, auto: !portOverrides.get(fp.key)?.usage }));
          continue;
        }
        // Takma yönü bir duvarsa o kenar (V2.18), değilse duvara en yakın kenar; duvar yüksekliğinde olmayan parça yok
        const s = PORT_SIDES.includes(c.face) ? c.face : c.side;
        if (!s) continue;
        lines.push(line(c.name, s, portUsage(`${c.partId}|${s}`, c.name, c.partId)));
      }
      if (lines.length) {
        add('info', `Port kullanımı (${seal.label}; duvara yalnız kullanılan bağlantılar açılır): ${lines.join('; ')}.`, null, null, 'IP-PORT-USAGE');
      }
    }
    // IP-PLUG-ZONE (bilgi, kenar başına): fiş bölgesi için kavitenin uzaması ve nedeni (en derin bölge önce)
    for (const [side, mm] of Object.entries(plugZone)) {
      const zs = plugZones.filter((z) => z.side === side).sort((a, b) => b.depth - a.depth || String(a.key).localeCompare(String(b.key)));
      const why = zs.map((z) => `${z.name} (${USAGE_LABEL[z.usage] || z.usage}): fiş ${f(z.len)} mm` +
        (z.glandInner ? ` + ${z.glandSize} rakorun iç boyu ${f(z.glandInner)} mm` : '') + (z.panelInner ? ` + panel parçasının iç boyu ${f(z.panelInner)} mm` : '') +
        (z.crowded && z.usage === 'cable' ? ` + kalabalık kenarda kablo bükme payı ${f(PLUG_BEND)} mm` : '') + ` = ${f(z.depth)} mm`);
      add('info', `Fiş bölgesi: ${FACE_LABEL[side] || side} ${f(mm)} mm uzatıldı; fiş ve kablosu kutunun içinde kalır. ${why.join('; ')}.`,
        null, zs[0] ? { partId: zs[0].partId } : null, 'IP-PLUG-ZONE', { measured: num(mm), unit: 'mm' });
    }
    // IP-PORT-PANEL: panel ve rakor yolunda açıklık açılmadı; duvara eklenen parça ve iç bağlantısı. Kütüphanede karşılığı
    // olmayan panel yolunda (BNC, M12…) veri girilene kadar hata ("Veri gir": port düzenleyicisinde panel deliği verisi)
    for (const sp of sealedPorts) {
      const it = panel.items.find((x) => x.autoPort && x.portKey === sp.key);
      const head = `${sp.name}: IP için kart konnektörüne açıklık açılmadı`;
      if (!it) {
        const fixes = [{ key: 'portEdit', value: sp.key, label: 'Veri gir' }, { key: 'portUsage', value: `${sp.key}|cable`, label: 'Kalıcı kabloya çevir' }];
        add('error', `${head}; kütüphanede IP67 panel parçası yok (${sp.side}). Panel deliği verisi (delik, somun anahtar ağzı, en kalın panel) girilmeli ya da yol değiştirilmeli.`,
          fixes[0], { partId: sp.partId }, 'IP-PORT-PANEL', { fixes });
        continue;
      }
      const onWall = `${FACE_LABEL[it.face] || it.face}na`;
      const what = it.kind === 'gland' ? `${it.size} kablo rakoru (kablo Ø${f(it.pd.clamp[0])}–${f(it.pd.clamp[1])} mm)`
        : it.kind === 'rf' ? (() => { const c = it.pd.code.replace(/ panel.*$/, ''); return `IP67 panel ${c}${it.pigtail ? `, içte ${it.pigtail} mm ${c} kablosu` : ''}`; })()
          : `özel panel deliği ${holeText(it.hole)} (girilen veri)`;
      add('info', `${head}; ${onWall} ${what}.`, null, { partId: sp.partId }, 'IP-PORT-PANEL');
    }
    // IP-COVER-FIT / IP-COVER-ORING: port kapakları (Spec §4.3, anti-hedef: kapak takılı değilken IP iddiası yok)
    if (coverPorts.length) {
      const focusOf = (keys) => { const pt = ports.find((q) => keys.includes(q.key)); return pt ? { partId: pt.partId } : null; };
      const nameOf = (keys) => [...new Set(ports.filter((q) => keys.includes(q.key)).map((q) => q.name))].join(', ');
      if (!coverFast?.ok) {
        const nw = coverFast?.needWall ?? null;
        const how = rules.process === 'cnc'
          ? `kılavuz diş boyu (en az ${f(Math.max(1.5, Number(rules.thread_engagement_d) || 0))} × d) ${f(wall)} mm ete sığmıyor`
          : `ısıyla gömülen insert'in boyu ${f(wall)} mm eti aşıyor`;
        add('error', `Port kapağı vidası yerleşemiyor: ${how} (kutu kapağı vidasından M2'ye kadar denendi).${nw ? ` Et kalınlığı en az ${f(nw)} mm olmalı.` : ''}`,
          nw ? { key: 'wall', value: nw, label: `${f(nw)} mm uygula` } : null, focusOf(coverPorts.map((q) => q.key)), 'IP-COVER-FIT',
          { part: 'cover', ...(nw ? { measured: num(wall), limit: nw, op: '>=', unit: 'mm' } : {}) });
      }
      const REASON = {
        edge: `duvarın dikey kenarına taşıyor (kenar radyüsü + 0,5 mm içeride kalmalı)`,
        floor: 'kutu tabanına taşıyor (alt kenardan 0,5 mm içeride kalmalı)',
        top: 'duvarın üst kenarına taşıyor (üst kenardan 0,5 mm içeride kalmalı)',
        overlap: 'aynı duvardaki başka bir açıklığa biniyor',
      };
      // Düzeltme merdiveni (V2.11, spec §4.5): önce kapağı sığdıran ölçü (top: üst boşluk; floor: kart gereken kadar yükselir,
      // açıklık tabanla kırpılmışsa kırpma da kalkar; edge: o kenara kenar payı; overlap: çakışan açık port da dışarıdan servise
      // alınır, açıklıklar tek kapakta birleşir), tek başına bir düzeni sığdıran öteki ölçüler (planCovers fixable, en az
      // büyümeden), en son portu servise çevirmek (kutu kapağı açılarak; duvarda açıklık kalmaz). Anında arama kullanımı yalnız
      // varsayılan kullanımlı portta değiştirir (dfm/instant.js portUsage)
      const coverFix = (fl, k) => {
        if (k === 'top' && Number.isFinite(fl.needTop)) {
          const v = ceil01(p.topClearance + fl.needTop);
          return { fix: { key: 'topClearance', value: v, label: `üst boşluğu ${f(v)} mm yap` }, how: ` Üst boşluk ${f(v)} mm yapılırsa kapak sığar.` };
        }
        if (k === 'floor' && Number.isFinite(fl.needFloor)) {
          const v = ceil01(p.standoffHeight + fl.needFloor);
          return { fix: { key: 'standoffHeight', value: v, label: `${f(v)} mm uygula` },
            how: ` Kart ${f(num(v - p.standoffHeight))} mm yükseltilirse (standoff ${f(v)} mm) kapak sığar.` };
        }
        if (k === 'edge' && fl.needEdge) {
          // Kapak iki uçtan taşıyorsa iki kenar birlikte açılır (with: öbür kenarın toplam payı); biri açılınca öbürü hâlâ taşar
          const { side, mm, other } = fl.needEdge;
          const v = ceil01((sideRoom[side] || 0) + mm);
          const v2 = other ? ceil01((sideRoom[other.side] || 0) + other.mm) : null;
          const grow = (s, x) => `${s} kenarında ${f(num(x - (sideRoom[s] || 0)))} mm`;
          return { fix: { key: 'sideRoom', value: `${side}|${v}`, ...(other ? { with: { [other.side]: v2 } } : {}), label: 'Kenar payı aç' },
            how: ` Kavite ${grow(side, v)}${other ? ` ve ${grow(other.side, v2)}` : ''} uzatılırsa (kenar payı) kapak sığar.` };
        }
        if (k === 'overlap' && fl.overlap?.length) {
          const q = fl.overlap[0];
          return { fix: { key: 'portUsage', value: `${q}|access`, label: 'Kapağa kat' },
            how: ` ${nameOf([q])} da dışarıdan servise alınırsa iki açıklık tek kapakta birleşir.` };
        }
        return null;
      };
      for (const fl of coverPlan.fails) {
        const made = [...new Set([fl.reason, ...(fl.fixable || [])])].map((k) => coverFix(fl, k)).filter(Boolean);
        const fixes = [...made.map((m) => m.fix), { key: 'portUsage', value: `${fl.ports[0]}|service`, label: 'Servise çevir' }];
        add('error', `${nameOf(fl.ports)} (${fl.face}): port kapağı ${REASON[fl.reason] || 'yerleşemiyor'}; vidalar yan yana ve üstte/altta denendi.${made[0]?.how || ''}`,
          fixes[0], focusOf(fl.ports), 'IP-COVER-FIT', { part: 'cover', fixes });
      }
      if (coverFast?.ok && !coverPlan.fails.length) {
        const nS = covers.reduce((s, cv) => s + cv.screws.length, 0);
        const fixTxt = coverFast.kind === 'insert' ? `${coverFast.insert.id} ısıyla gömülen insert` : 'gövdeye kılavuz';
        const thickTxt = coverThick?.to ? `, vida aralığı ${f(coverThick.pitch)} mm için ${f(coverThick.from)} mm'den kalınlaştırıldı` : '';
        add('ok', `${covers.length} port kapağı (O-ring'li düz plaka, ${lr.label}, ${f(coverT)} mm${thickTxt}; ${nS} ×${coverFast.size}×${f(coverFast.L)} vida, ${fixTxt}): ${covers.map((cv) => cv.names).join('; ')}. ` +
          `${seal.label} yalnızca port kapakları takılı ve vidaları sıkılıyken geçerlidir.${lr.process === 'injection' ? ' Enjeksiyonda kapak ayrı kalıpta üretilir.' : ''}`,
          null, focusOf(covers[0]?.ports || []), 'IP-COVER-FIT', { part: 'cover' });
      }
      covers.forEach((cv, i) => {
        const cs0 = coverSeals[i];
        const fc = focusOf(cv.ports);
        if (cs0.oring) {
          add('ok', `${cv.names} port kapağı: O-ring ${f(cs0.oring.id)} × ${f(cs0.oring.cs)}${coverMat ? ` ${coverMat.label}` : ''}; kanal iç duvar çevresi ${f(cs0.innerPerimeter)} mm, halka iç duvara %${f1(cs0.oring.stretch * 100)} gerilir.`,
            null, fc, 'IP-COVER-ORING', { part: 'cover', measured: num(cs0.oring.stretch * 100), limit: num(oringMaxStretch(options.orings) * 100), op: '<=', unit: '%' });
        } else {
          const why = options.orings ? 'uyan standart O-ring ölçü tablosunda yok' : 'O-ring ölçü tablosu (rules/orings.json) yüklenemedi';
          add('warn', `${cv.names} port kapağı: kanal iç duvar çevresine (${f(cs0.innerPerimeter)} mm) ${why}; conta uçları yapıştırılan Ø${f(seal.cord_d)} kordondan halka yapılır, ek yeri sızdırmazlığın zayıf noktasıdır.`,
            null, fc, 'IP-COVER-ORING', { part: 'cover' });
        }
        if (!cv.pitchOk) {
          // Kalınlık yetmiyor: kapağın ortasındaki port servise çevrilirse açıklığı kalkar; kapak kısalır (iki portta) ya da ikiye
          // bölünür (üç ve daha çok portta), vida aralığı kısalır
          const portOf = (k) => coverPorts.find((pt) => pt.key === k);
          const midKey = [...cv.ports].sort((a, b) => (portOf(a)?.a0 ?? 0) - (portOf(b)?.a0 ?? 0))[Math.floor((cv.ports.length - 1) / 2)];
          const why = coverThick && !coverThick.to
            ? (coverThick.need === null ? ` Kapak plakası en çok 2 × kalınlığa (${f(coverThick.max)} mm, varsayım) çıkarılır; bu da yetmiyor.`
              : ` ${f(coverThick.need)}–${f(coverThick.max)} mm kalınlığındaki kapak için standart boyda vida bulunamadı.`)
            : '';
          add('warn', `${cv.names} port kapağında vida aralığı ${f(cv.pitch)} mm; ${seal.label} için ≤ ${coverPitchMax} mm (p_max: ${lr.label} kapak E ${f(lidE.E)} MPa${lidE.assumed ? ' varsayılan' : ''}, ${f(coverT)} mm kare kesit şerit). Açıklıklar arasına ara vida sığmıyor: kapak aralığın ortasında esneyip contayı yeterince sıkıştırmayabilir.${why} ${portOf(midKey)?.name || 'Ortadaki port'} servis kullanımına (kapak açılarak) çevrilirse açıklığı kalkar, kapak kısalır ya da bölünür; konnektörler aralarına vida sığacak kadar ayrılırsa da ayrı kapaklar olur.`,
            { key: 'portUsage', value: `${midKey}|service`, label: 'Servise çevir' }, fc, 'IP-CLAMP-PITCH', { part: 'cover', measured: num(cv.pitch), limit: coverPitchMax, op: '<=', unit: 'mm' });
        }
      });
    }
    const fdmBase = proc === 'fdm';
    const fdmLid = lr.process === 'fdm';
    if (fdmBase || fdmLid) {
      const which = fdmBase && fdmLid ? 'FDM gövde ve kapakta' : fdmBase ? 'FDM gövdede' : 'FDM kapakta';
      // Port kapağı dik basılan duvar yüzüne oturur: katman izleri O-ring'in altında kanal açar
      const coverTxt = covers.length && fdmBase ? '; port kapağının oturduğu yüz düzeltilmeli ya da sızdırmazlık maddesi sürülmeli' : '';
      add('info', `${which} katmanlar arasından sızma olabilir: en az 5 çevre, %100 dış katman ve gerekirse iç yüzeye vernik/epoksi önerilir${coverTxt}.`, null, null, 'IP-FDM-POROSITY',
        { part: fdmBase && fdmLid ? 'all' : fdmBase ? 'base' : 'lid' });
    }
    // IP-THERMAL (V2.11, spec §4.8): kapalı kutuda ısı yalnız duvarlardan atılır; ΔT ≈ 0,21·Q/A + 0,6 °C (AutomationDirect,
    // metriğe çevrildi; ipcalc.js thermalRise). Sınır gövdenin, kapak başka malzemedeyse ikisinden düşüğünün sürekli kullanım sıcaklığı
    {
      const A = (2 * (outer.L * outer.W + outer.L * outer.H + outer.W * outer.H)) / 1e6;
      const Q = Number.isFinite(options.heatW) && options.heatW > 0 ? options.heatW : null;
      const tAmb = Number.isFinite(options.tempMax) ? options.tempMax : null;
      const mats = lr !== rules ? [{ r: rules, part: ' gövde' }, { r: lr, part: ' kapak' }] : [{ r: rules, part: '' }];
      const svc = mats.map((m) => ({ ...m, t: Number(m.r?.max_service_temp_c) })).filter((m) => Number.isFinite(m.t) && m.t > 0);
      const gov = svc.length ? svc.reduce((a, b) => (b.t < a.t ? b : a)) : null;
      const limTxt = gov ? `${gov.r.label}${gov.part} sürekli kullanım sıcaklığı ${gov.t} °C` : 'malzemenin sürekli kullanım sıcaklığı';
      const aTxt = `dış yüzey A = ${fs3(A)} m²`;
      if (Q === null) {
        add('info', `${seal.label} kutuda hava değişimi yok; kartın ısısı yalnız duvarlardan atılır. İç sıcaklık artışı ΔT ≈ 0,21·Q/A + 0,6 °C (Q: ısı yükü, W; ${aTxt}). Isı yükü girilirse iç sıcaklık ${limTxt} ile karşılaştırılır.`,
          null, null, 'IP-THERMAL');
      } else {
        const dT = thermalRise(Q, A);
        if (tAmb === null || !gov) {
          const next = !gov ? `Malzeme verisinde sürekli kullanım sıcaklığı yok${tAmb !== null ? `; iç sıcaklık ≈ ${f1(tAmb + dT)} °C` : ''}.`
            : `En yüksek çalışma sıcaklığı girilirse iç sıcaklık ${limTxt} ile karşılaştırılır.`;
          add('info', `Isı yükü ${f(Q)} W, ${aTxt}: iç sıcaklık ortamın ΔT ≈ ${f1(dT)} °C üstüne çıkar (0,21·Q/A + 0,6). ${next}`, null, null, 'IP-THERMAL');
        } else {
          const tIn = tAmb + dT;
          const tMeta = { measured: num(tIn), limit: gov.t, op: '<=', unit: '°C' };
          const head = `İç sıcaklık ≈ ${f1(tIn)} °C (en yüksek ortam ${tAmb} °C + ΔT ${f1(dT)} °C; ${f(Q)} W, ${aTxt})`;
          if (tIn > gov.t + 1e-9) {
            const aNeed = areaForRise(Q, gov.t - tAmb);
            const needTxt = Number.isFinite(aNeed)
              ? ` Bu ısıyı ${gov.t} °C altında atmak için dış yüzey en az ${fs3(aNeed)} m² olmalı.`
              : ' En yüksek ortam sıcaklığı sınıra çok yakın: kutuyu büyütmek tek başına yetmez.';
            const ways = [Number.isFinite(aNeed) ? 'daha büyük kutu' : 'sürekli kullanım sıcaklığı daha yüksek malzeme',
              !rules.conductive ? 'metal (ör. alüminyum) gövde' : null, 'sıcak bileşenden duvara ısı yolu (ısı pedi)'].filter(Boolean);
            add('warn', `${head}; ${limTxt} aşılıyor: malzeme yumuşar, sünme ve conta gevşemesi başlar.${needTxt} Seçenekler: ${ways.join(', ')}.`,
              null, null, 'IP-THERMAL', tMeta);
          } else {
            add('ok', `${head} ≤ ${limTxt}.`, null, null, 'IP-THERMAL', tMeta);
          }
        }
      }
    }
    add('info', `${seal.label}: ${seal.desc}. Seviye, IEC 60529 testiyle doğrulanmalıdır.`, null, null, 'IP-TEST');
  }

  // GEN-WALL-RANGE sonu (V2.11, korpus): önerilen üst sınırı aşan et IP kapağının gereğiyse (conta kanalı + iki yanındaki et
  // payı ya da kapak kenarının rijitliği: bu vida yerleşiminde p_max'ı karşılayan en ince et), süreç adımına (FDM'de nozul
  // çapının katı) yukarı yuvarlanmış gereğin 0,5 mm üstüne kadar bilgi olur; enjeksiyonda kalın et çöküntü yapar, uyarı
  // kalır. Gereğin üstündeki et uyarıdır ve gereken (IP yoksa önerilen) ete inceltme önerisi taşır: döngü değeri düşürmez
  // (auto false), Anında arama kilitli değer olarak dener
  if (wallHigh) {
    const stepW = proc === 'fdm' ? Number(rules.process_params?.nozzle_diameter) || 0.4 : 0.1;
    const upW = (v) => Math.round(Math.ceil(v / stepW - 1e-6) * stepW * 100) / 100;
    const downW = (v) => Math.round(Math.floor(v / stepW + 1e-6) * stepW * 100) / 100;
    const recMax = rules.recommended_wall_max;
    const needs = seal ? [
      groove ? { v: groove.rimNeed, why: `conta kanalı ve iki yanındaki ${f(seal.land)} mm et payı` } : null,
      ipClampNeed !== null ? { v: ipClampNeed, why: `kapak kenarının rijitliği (vidalar arası en büyük conta aralığı ${f(ipClampGap)} mm)` } : null,
    ].filter(Boolean) : [];
    const top = needs.length ? needs.reduce((a, b) => (b.v > a.v ? b : a)) : null;
    const needR = top ? upW(top.v) : null;
    const ipHigh = needR !== null && needR > recMax + 1e-9;
    if (ipHigh && proc !== 'injection' && wall <= needR + 0.5 + 1e-9) {
      const note = proc === 'fdm' ? 'FDM\'de kalın et çöküntü yapmaz; yalnız malzeme ve baskı süresi artar.'
        : proc === 'cnc' ? 'CNC\'de kalın et işlenebilirliği bozmaz; yalnız ağırlık artar.' : '';
      wallHigh.level = 'info';
      wallHigh.text = `Et kalınlığı ${f(wall)} mm: ${seal.label} için ${top.why} en az ${f(needR)} mm et gerektiriyor; önerilen aralığın üst sınırı (${f(recMax)} mm) bu yüzden aşıldı.${note ? ` ${note}` : ''}`;
      wallHigh.fix = null;
      wallHigh.limit = recMax;
      wallHigh.op = '<=';
    } else {
      const target = ipHigh ? needR : Math.max(downW(recMax), rules.min_wall);
      if (target < wall - 1e-9 && (proc !== 'injection' || target <= recMax + 1e-9)) {
        wallHigh.fix = { key: 'wall', value: target, label: `${f(target)} mm uygula`, auto: false };
        wallHigh.text += ` ${ipHigh ? `${seal.label} için ${f(needR)} mm et yeterli (${top.why})` : `${f(target)} mm önerilir`}; döngü eti kendiliğinden inceltmez.`;
      }
    }
  }

  return {
    ok: !checks.some((c) => c.level === 'error'),
    rulesId: rules.id,
    params: { ...p, pcbClearanceEff: clr, floor, lidT, rIn, rOut, fit, lipT },
    // outerTol: dış ölçüdeki toplam ± tolerans (genel + boy payı; fits.js tolAt)
    // tempRange: çalışma sıcaklığı aralığı (V2.20; ref 20 °C); stack: dil–ağız tolerans zinciri (eksen başına, kenar başına mm)
    tolerance: { ...tol, fitSel, lidGap: fit, fitL, outerTol: tolAt(tol, Math.max(outer.L, outer.W)), tempRange, stack: stackData },
    // Kurulum ölçüleri (V2.20, REQ-ENVELOPE): { locked, L|W|H: { label, value, limit, over, parts: [{ what, mm }] } }
    envelope,
    outer,
    cavity: { L: cavL, W: cavW, H: cavTop - floorTop, min: cav.min, max: cav.max, insertRoom: { ...insertRoom }, plugZone: { ...plugZone }, sideRoom: { ...sideRoom }, edgeRoom: { ...edgeRoom } },
    // Fiş bölgeleri (V2.11): port başına derinlik, kenarın uzaması (grow) ve zarf kesitinin duvar boyunca aralığı (a0–a1)
    plugZones,
    z: { z0, floorTop, cavTop, zTop },
    geometry: {
      center,
      outer: { L: outer.L, W: outer.W, r: rOut },
      cavity: { L: cavL, W: cavW, r: rIn },
      z0,
      floor,
      cavTop,
      lidT,
      zTop,
      lipBars: lipBars.map((l) => ({ min: l.min, max: l.max })),
      // Çentik dolgu dili (V2.12): anma kutusu; enjeksiyonda katı model açıyı zNotch (çentik altı) ve yönle kurar
      notchTabs: notchTabs.map((t) => ({ min: t.min, max: t.max, axis: t.axis, along: t.along, dir: t.dir, zNotch: t.zNotch })),
      // Kart yönü (V2.13, orient.js): kart yatay konuma döndürüldüyse STEP çıktısını kartın asıl konumuna döndüren dönüş, yoksa null
      exportRotation: analysis.orientation?.exportRotation
        ? { axis: [...analysis.orientation.exportRotation.axis], deg: analysis.orientation.exportRotation.deg } : null,
      standoffs: standoffs.map((s) => ({
        x: s.x, y: s.y, od: s.od, holeD: s.holeD, depth: s.depth, z0: s.z0, z1: s.z1, countersink: s.countersink,
        integral: s.integral !== false, nutPocket: s.nutPocket || null, bottomCountersink: s.bottomCountersink || null,
      })),
      lidTubes: lidTubes.map((t) => ({ x: t.x, y: t.y, od: t.od, holeD: t.holeD, z0: t.z0, z1: t.z1, countersink: t.countersink || null, counterbore: t.counterbore || null,
        ...(t.clip ? { clip: { ...t.clip } } : {}) })),
      // CNC freze çapı (mm; CNC değilse null): treat.js partPolicy ve cad-worker (köşe boşaltması, içbükey radyüs) bunu kullanır
      toolDiameter: toolD,
      lidToolDiameter: toolL,
      cornerBosses,
      // Köşe boss'u–duvar birleşiminde istenen içbükey radyüs (cad-worker GEO-CORNER-CONCAVE) ve dil ucu mesafesi
      cornerConcaveR: cornerBosses.length ? round2(concaveR) : null,
      lipEnd,
      lidHoles,
      cutouts,
      // Kapak ve taban açıklıkları (V2.18): açılan gruplar; part 'lid' | 'base', min/max XY kesim kutusu (kenara açıkta dış
      // kenarın 1 mm ötesine), r köşe yarıçapı, keys grubun port anahtarları, edge açıldığı kenar ya da null
      faceCuts: faceGroups.filter((g) => !g.blocked).map((g) => ({ part: g.part, min: [...g.cut.min], max: [...g.cut.max], r: g.r, keys: g.ports.map((fp) => fp.key), edge: g.edge })),
      groove: grooveGeom,
      // Panel delikleri ve port kapaklarının gövde delikleri (insert ya da kılavuz)
      panelHoles: [...(panel.holes || []), ...coverPlan.holes],
      panelSpots: panel.spots,
      // Port kapakları (ipport.js planCovers: rect, center, screws, seat…; body: coverBody, cad-worker kapak katısı) ve
      // enjeksiyonda dikey oturma cepleri
      covers: covers.map((cv) => ({ ...cv, body: coverBody(cv, groove, coverClr, coverCskGeo) })),
      coverSeats: coverPlan.seats,
      ears: mount.ears,
      mountHoles: mount.floorHoles,
      din: mount.din,
      edgePads: edge.pads,
      edgePressers: edge.pressers,
      // Geçmeli kapak: kapaktan inen kanca kolları ve gövde duvarındaki pencereleri (port açıklıklarından ayrı)
      snapArms: snap ? snap.arms : [],
      snapWindows: snap ? snap.windows : [],
    },
    panel: { items: panel.items, visuals: panel.visuals },
    mount: { type: mount.type, info: mount.info, footprint: mount.footprint, holes: mount.holes, din: !!mount.din },
    edgeHold: { active: edge.active, info: edge.info, pads: edge.pads.length, pressers: edge.pressers.length },
    snap: snap ? { ...snap.info, arms: snap.arms, windows: snap.windows } : null,
    enclosed,
    // oring: seçilen standart O-ring (gerilmeler oran, tol ± mm, malzeme etiketi); uygun ölçü yoksa null (kordon, cordLength)
    sealing: seal ? {
      id: seal.id, label: seal.label, cord_d: seal.cord_d, squeeze: seal.squeeze, groove, cordLength, innerPerimeter,
      // seat: halkanın oturduğu kanal (orta çizgi L × W, r; enjeksiyonda çekme açısıyla kaymış), 3B halka bunu kullanır
      seat,
      oring: oring ? { ...oring, material: oringMat?.label || '', materialId: oringMat?.id || '', materialName: oringMat?.name || '', note: oringMat?.note || '' } : null,
      // ports: IP portlarının kullanımı ve sızdırmazlık yolu (kenar başına; none'da yol null); auto: kullanım varsayılandan
      ports: ipPorts.map((pt) => ({ key: pt.key, partId: pt.partId, name: pt.name, side: pt.side, path: pt.seal, usage: pt.usage, auto: pt.usageAuto })),
      // covers: port kapakları; groove kapak kanalının orta çizgisi (duvar yerel a, z), oring uygun ölçü yoksa null (kordon)
      covers: covers.map((cv, i) => {
        const cs0 = coverSeals[i];
        return {
          id: cv.id, face: cv.face, ports: cv.ports, names: cv.names, rect: cv.rect, T: cv.T, mode: cv.mode,
          groove: { width: groove.width, depth: groove.depth, ac: cv.center.ac, zc: cv.center.zc, L: cv.center.L, W: cv.center.W, r: cv.center.r },
          oring: cs0.oring ? { ...cs0.oring, material: coverMat?.label || '', materialId: coverMat?.id || '', materialName: coverMat?.name || '' } : null,
          oringMat: coverMat?.label || '', innerPerimeter: cs0.innerPerimeter, cordLength: cs0.oring ? null : cs0.cordLength,
          screws: cv.screws, pitch: cv.pitch, pitchOk: cv.pitchOk,
          // screw: 3B ve montaj için vida kaydı (d.screws biçiminde; baş ölçüleri, tahrik izi, malzeme)
          fastener: { ...coverFast, ...coverScrewType, drive: coverDrive, material: coverScrewMat?.tag || '', screw: coverScrew },
        };
      }),
    } : null,
    ports,
    portCandidates,
    // mates (V2.18): yön aranan parçaların takma satırları { partId, name, dir, role, family, source, conf, why, alt, conflict };
    // yön sistemi kapalıysa boş
    mates,
    // facePorts (V2.18): kapak (+Z) ve taban (−Z) açıklık satırları { key, partId, name, face, part, mate, role, access, usage,
    // style, autoEdge, edgeSide, sec, env, rect, r, group, cut, blocked, top, stickOut, pressDepth, covered }
    facePorts: facePorts.map(({ want, userStyle, ...fp }) => fp),
    // lidZones (V2.18): içeride fişli (IP'de servis) kapak konnektörlerinin fiş bölgesi { key, partId, name, need (kavite
    // üstünün en az z'si), len, allow, v }; cavTop bunların en büyüğünden aşağı olamaz
    lidZones,
    lipBars,
    notchTabs,
    lipRemoved,
    lipSplit,
    mountHoles,
    standoffs,
    lidTubes,
    screws,
    bom,
    parts,
    screwSpec: spec,
    insertSpec: ispec,
    insertType: itype ? { id: itype.id, kind: itype.kind, code: itype.code, name: itype.name } : null,
    screwType: ttype ? { id: ttype.id, code: ttype.code, name: ttype.name, head: ttype.head } : null,
    screwMaterial: screwMat ? { id: screwMat.id, tag: screwMat.tag, label: screwMat.label } : null,
    washer: useWasher ? { id: useWasher.id, code: useWasher.code, material: washerMat ? washerMat.tag : null }
      : combiType ? { id: combiType.id, code: `${combiType.code} ${combi0.z.form}`, material: combiMat ? combiMat.tag : null, captive: true } : null,
    recess,
    torque: { lid: tLid || null, pcb: tPcb || null, corner: tCorner || null },
    cornerInfo,
    cornerPlan: cplan ? { size: cplan.size, method: cplan.method, od: cplan.od, axis: cornerPad?.axis ?? null, extra: cornerPad?.extra ?? 0, spec: cplan.spec, edgeWalls } : null,
    cornerBosses,
    fastenInfo,
    usedHoleMinD: usedHoles.length ? Math.min(...usedHoles.map((h) => h.d)) : null,
    fasteningMethod: method,
    lidMaterial: mixedLid ? { id: lr.id, label: lr.label, process: lr.process, density: lr.density_g_cm3, conductive: !!lr.conductive } : null,
    // CNC freze: geçerli çap, kullanıcı seçimi mi, kural dosyasındaki çap (arayüz ipucu ve rapor için)
    cncTool: toolD || toolL ? { diameter: toolD, lidDiameter: toolL, user: validToolDiameter(options.toolDiameter) !== null,
      rules: rules.process === 'cnc' ? rules.process_params?.tool_diameter ?? null : null, lidRules: lr.process === 'cnc' ? lr.process_params?.tool_diameter ?? null : null } : null,
    lidTolerance: mixedLid ? { ...lidTol, lidGap: fit, fitSel, tempRange, stack: stackData } : null,
    checks,
  };
}

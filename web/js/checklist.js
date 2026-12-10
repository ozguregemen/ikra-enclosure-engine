// 3. adımın (Kutu) Temel görünümü: kutu durum başlığı ve kontrol listesi. Liste iki tür satırdan oluşur:
// sorun satırları (açık hata ve uyarılar; aynı kural ve düzeydekiler tek satır) ve ilk dakikaların üç sorusunun
// cevap satırları (kart sığıyor mu, toleranslar, montaj yerleri). Saf modül: DOM'a dokunmaz; design-ui.js kullanır,
// web/test/catalog.html sınar.
import { RULES } from './dfm/catalog.js';
import { SEAL_PATH_LABEL, USAGE_LABEL } from './ipport.js';
import { ctrlCat, worstOf } from './steps.js';

/** "Kart sığıyor mu" cevabını belirleyen kurallar (açık bulgularının en kötü düzeyi cevabın düzeyidir) */
export const FIT_RULES = Object.freeze([
  'GEN-CORNER-CLEARANCE', // kart köşesi kavitenin iç radyüsüne binmemeli
  'GEN-STANDOFF-BELOW', // kart altından taşan pin ve bileşenler tabana çarpmamalı
  'GEN-STANDOFF-GAP', // kart altında, eğilmeye karşı hava boşluğu kalmalı
  'FAS-COLLIDE', // dikme ya da bağlantı elemanı kart altındaki bileşene çarpmamalı
  'FAS-HEAD-CLEAR', // vida başı ve pul kart üstündeki bileşene değmemeli
  'EDGE-SUPPORT', // deliksiz tutulan kart kenarından taşınmalı
  'FAS-HOLE-SPREAD', // kart en az üç noktadan, bir doğru üzerinde olmadan ve karta yayılarak tutulmalı (V2.14)
  'EDGE-PRESSER', // kapak kartı üstten yerinde tutmalı
  'EDGE-LATERAL', // kart yanlara kaymamalı
  'FAS-SCREW-FIT', // vida kart deliğinden geçmezse kart vidalanamaz
  'PORT-ENCLOSED', // kutunun içine alınan taşan parça kartla birlikte sığmalıdır
  'PORT-INSERT', // duvarı geçen parça kapalı pencereye çarpmadan kart yerine inmeli
  'PORT-CROSS-CLOSED', // duvarı geçen parçanın açıklığı kapalıysa kart yerleşemez
]);

/** Bulgunun düzeltme seçenekleri: motor fixes[] verdiyse hepsi (fixes[0] === fix, ör. Helicoil ya da daha küçük freze), yoksa yalnız fix */
export const fixList = (fd) => (Array.isArray(fd?.fixes) && fd.fixes.length ? fd.fixes : fd?.fix ? [fd.fix] : []).filter((x) => x && x.key);

/** "Göster" düğmesi anlamlı mı: bulgu bir kart parçasına bağlıysa ya da gövde/kapak/klips katı modeli varsa */
export const canShowFinding = (fd, hasResult) =>
  !!((fd?.focus && Number.isFinite(fd.focus.partId)) || (['base', 'lid', 'clip'].includes(fd?.part) && hasResult));

// Katalog kimlikleri (uzundan kısaya: önek olan kimlik uzun olanı bölmesin); kimlikten sonra harf, rakam ya da tire gelmez
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ID = `(?:${Object.keys(RULES).sort((a, b) => b.length - a.length).map(reEsc).join('|')})(?![\\w-])`;
const RE_PAREN_ONLY = new RegExp(`\\s*\\(${ID}\\)`, 'g'); // "metin (KİMLİK)." → "metin."
const RE_PAREN_HEAD = new RegExp(`\\(${ID},\\s*`, 'g'); // "(KİMLİK, açıklama)" → "(açıklama)"
const RE_PAREN_TAIL = new RegExp(`,\\s*${ID}(?=\\s*\\))`, 'g'); // "(açıklama, KİMLİK)" → "(açıklama)"
const RE_BARE = new RegExp(`(^|[^\\w-])${ID}`, 'g'); // kalan çıplak kimlikler

/** Metinden katalog kimliklerini atar (Temel görünüm kural kimliği göstermez) */
export function plainText(s) {
  return String(s ?? '')
    .replace(RE_PAREN_ONLY, '')
    .replace(RE_PAREN_HEAD, '(')
    .replace(RE_PAREN_TAIL, '')
    .replace(RE_BARE, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([.,;:])/g, '$1')
    .trim();
}

const BUILDING = { key: 'building', tone: 'run', title: 'Kutu hazırlanıyor…', sub: 'Son kontrol model bitince yapılır.', chip: 'Kutu hazırlanıyor…', retry: false };

/**
 * Kutunun durum başlığı. Satırlar öncelik sırasıyla denenir, ilk uyan geçerlidir:
 * tasarım hatası, hazırlanıyor, katı model hatası, açık hata, hazır (sorunsuz), hazır (uyarılı); hiçbiri uymazsa hazırlanıyor.
 */
export function boxStatus({ design = null, phase = 'idle', review = null } = {}) {
  if (design?.error) return { key: 'design-error', tone: 'error', title: 'Kutu tasarlanamadı', sub: String(design.error), chip: 'Kutu tasarlanamadı', retry: false };
  if (phase === 'building' || phase === 'designing' || phase === 'idle') return { ...BUILDING };
  if (phase === 'build-error') return { key: 'build-error', tone: 'error', title: 'Kutu oluşturulamadı', sub: '', chip: 'Kutu oluşturulamadı', retry: true };
  const c = review?.counts || {};
  if (c.error > 0) {
    const t = `Kontrol: ${c.error} hata`;
    return { key: 'errors', tone: 'error', title: 'Kutu üretime hazır değil', sub: t, chip: t, retry: false };
  }
  if (review?.phase === 'post') {
    if (!(c.warn > 0)) return { key: 'ready', tone: 'ok', title: 'Kutun hazır', sub: 'Kontrol: sorun yok', chip: 'Kontrol: sorun yok', retry: false };
    const t = `Kontrol: ${c.warn} uyarı`;
    return { key: 'advisories', tone: 'warn', title: 'Kutun hazır', sub: t, chip: t, retry: false };
  }
  return { ...BUILDING };
}

const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const f = (v) => nf.format(v);
const levelOf = (w) => (w === 'error' || w === 'warn' ? w : 'ok');

/** İlk üç sorunun cevap satırları (kart, tol, montaj) ve IP seçiliyken port başına sızdırmazlık satırları */
function answerRows(findings, design, mount, materialLabel, lidMaterialLabel = null) {
  const open = findings.filter((fd) => !fd.waived);
  const fit = new Set(FIT_RULES);
  const kartLevel = levelOf(worstOf(open.filter((fd) => fit.has(fd.rule))));
  const p = design.params || {};
  const kart = {
    kind: 'answer', id: 'kart', level: kartLevel,
    title: kartLevel === 'error' ? 'Kart sığmıyor' : kartLevel === 'warn' ? 'Kart sığıyor, uyarıya bak' : 'Kart sığıyor',
    text: `Her yanda ${f(p.pcbClearanceEff)} mm boşluk; en yüksek parça ile kapak arası ${f(p.topClearance)} mm.`,
    action: 'show-board',
  };
  const t = design.tolerance || {};
  const tol = {
    // Kapak ayrı malzemedeyse (V2.19) başlık ikisini de söyler
    kind: 'answer', id: 'tol', level: 'ok', title: `Toleranslar ${materialLabel}${lidMaterialLabel ? ` gövde ve ${lidMaterialLabel} kapak` : ''} için ayarlandı`,
    text: `Kapak boşluğu ${f(t.lidGap)} mm${t.hole_comp > 0 ? `, delik telafisi +${f(t.hole_comp)} mm` : ''}.${t.overridden ? ' (elle değiştirildi)' : ''}`,
    action: null,
  };
  const dm = design.mount || { type: 'none' };
  let montaj;
  if (!dm.type || dm.type === 'none') {
    montaj = { kind: 'answer', id: 'montaj', level: 'info', title: 'Sabitleme yok', text: 'Kutu masada serbest durur; istersen 2. adımda montaj seç.', action: 'goto-uretim' };
  } else {
    const n = (dm.holes || []).length;
    const size = mount?.size;
    montaj = {
      kind: 'answer', id: 'montaj', level: levelOf(worstOf(open.filter((fd) => ctrlCat(fd) === 'montaj'))),
      title: dm.type === 'ears' ? `Montaj yerleri: ${n} kulak, ${size}` : dm.type === 'floor' ? `Montaj yerleri: tabandan ${n} × ${size}` : 'Montaj yeri: DIN ray klipsi',
      text: dm.type === 'ears' && dm.footprint ? `Kulaklarla taban izi ${f(dm.footprint.L)} × ${f(dm.footprint.W)} mm.` : '',
      action: 'show-mount',
    };
  }
  const ip = ipStatus(design, findings);
  const ipRow = ip ? {
    kind: 'answer', id: 'ip', level: ip.level, title: `${ip.label}: ${ip.geoText}`,
    text: `Fiziksel IP testi yapılmadı: ${ip.label} ancak tamamlanmış kutunun IEC 60529 testiyle kanıtlanır.`, action: null,
  } : null;
  return [kart, tol, montaj, ...(ipRow ? [ipRow] : []), ...portRows(open, design)];
}

/**
 * IP durumu (V2.20): tasarımın geometrik kontrolleri (IP kategorisindeki açık hata ve uyarılar: conta, port, panel geçişi…)
 * ile tamamlanmış kutunun fiziksel IP testi (IEC 60529) ayrı şeylerdir; tasarımın geçmesi test yerine geçmez. Uygulama testi
 * yapmaz: test her zaman 'not-done'. IP seçilmemişse null.
 * Dönüş { label, level: 'ok' | 'warn' | 'error', errors, warns, geo: 'geçti' | '1 hata, 2 uyarı'…, geoText, test: 'not-done' }
 */
export function ipStatus(design, findings = []) {
  const s = design?.sealing;
  if (!s) return null;
  const open = (findings || []).filter((fd) => !fd.waived && (fd.level === 'error' || fd.level === 'warn') && (fd.cat === 'ip' || /^IP-/.test(fd.rule || '')));
  const errors = open.filter((fd) => fd.level === 'error').length;
  const warns = open.length - errors;
  const geo = errors ? `${errors} hata${warns ? `, ${warns} uyarı` : ''}` : warns ? `${warns} uyarı` : 'geçti';
  const geoText = errors || warns ? `geometrik kontrollerde ${geo}` : 'geometrik kontroller geçti';
  return { label: s.label, level: errors ? 'error' : warns ? 'warn' : 'ok', errors, warns, geo, geoText, test: 'not-done' };
}

// Port satırının düzeyini belirleyen bulgular: portun sızdırmazlık yolu, karşı fişin erişimi ve port kapağı
const PORT_RULE_RE = /^(IP-PORT-|PORT-PLUG|IP-COVER-)/;

/**
 * IP seçiliyken port başına kullanım satırı (V2.11 Spec §4.1; Gelişmiş görünümde port listesindeki seçim). Başlık portun
 * kullanımı; düzey o parçaya ait açık yol, fiş ve kapak bulgularının en kötüsü; metin yolun parçası (kapak, panel parçası,
 * rakor) ya da duvarın tam kaldığı (servis, kullanılmıyor).
 */
function portRows(open, design) {
  const s = design.sealing;
  if (!s?.ports?.length) return [];
  const items = design.panel?.items || [];
  return s.ports.map((pt) => {
    const mine = open.filter((fd) => fd.focus?.partId === pt.partId && (PORT_RULE_RE.test(fd.rule || '') || fd.part === 'cover'));
    let text;
    if (pt.path === 'cover') {
      const cv = (s.covers || []).find((c) => (c.ports || []).includes(pt.key));
      const fz = cv?.fastener;
      text = !cv ? 'Kapak yerleştirilemedi.'
        : `${cv.oring ? "O-ring'li" : 'Kordon contalı'} vidalı kapak${fz?.size ? `, ${(cv.screws || []).length} × ${fz.size}` : ''}.`;
    } else if (pt.path === 'panel' || pt.path === 'gland') {
      const it = items.find((x) => x.autoPort && x.portKey === pt.key);
      text = !it ? (pt.path === 'panel' ? 'Kütüphanede IP67 panel parçası yok; panel deliği verisi girilmeli.' : 'Kablo rakoru yerleştirilemedi.')
        : it.kind === 'gland' ? `${it.size} kablo rakoru${it.pd?.clamp ? ` (kablo Ø${f(it.pd.clamp[0])}–${f(it.pd.clamp[1])} mm)` : ''}.`
          : `${it.title}${it.pigtail ? `; içte ${f(it.pigtail)} mm kablo` : ''}.`;
    } else if (pt.path === 'lid') {
      text = 'Duvar tam; bağlantı kapak açılarak yapılır.';
    } else if (pt.usage === 'none' || !pt.path) {
      text = 'Duvar tam; konnektör kutunun içinde kalır.';
    } else {
      text = 'Açıklık açık kalır; kutu bu portta sızdırmaz değil.';
    }
    const label = USAGE_LABEL[pt.usage] || SEAL_PATH_LABEL[pt.path] || pt.path;
    return { kind: 'answer', id: `port:${pt.key}`, level: levelOf(worstOf(mine)), title: `${pt.name}: ${label}`, text, action: `port:${pt.key}` };
  });
}

/**
 * Temel görünümün kontrol listesi: { head, items }. head = kutu durumu + açık hata/uyarı sayıları.
 * items: önce sorun satırları (hatalar, sonra uyarılar; aynı kural ve düzey tek satır, sıra ilk bulgunun incelemedeki sırası),
 * sonra cevap satırları (tasarım yoksa ya da hatalıysa yok).
 */
export function buildChecklist({ review = null, phase = 'idle', design = null, mount = null, materialLabel = '', lidMaterialLabel = null, hasResult = false } = {}) {
  const findings = review?.findings || [];
  const counts = review?.counts || {};
  const head = { ...boxStatus({ design, phase, review }), errors: counts.error || 0, warns: counts.warn || 0 };
  const items = [];
  for (const level of ['error', 'warn']) {
    const groups = new Map();
    for (const fd of findings) {
      if (fd.waived || fd.level !== level) continue;
      const key = fd.rule || `#${fd.id}`; // kuralsız bulgu kendi satırında
      const g = groups.get(key);
      if (g) g.fids.push(fd.id);
      else groups.set(key, { first: fd, fids: [fd.id] });
    }
    for (const { first, fids } of groups.values()) {
      items.push({
        kind: 'problem', level, rule: first.rule || null, title: plainText(first.title), text: plainText(first.text), fids, more: fids.length - 1,
        hasFix: fixList(first).length > 0, show: canShowFinding(first, hasResult), cat: ctrlCat(first),
      });
    }
  }
  if (design && !design.error) items.push(...answerRows(findings, design, mount, materialLabel, lidMaterialLabel));
  return { head, items };
}

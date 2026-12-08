// Üç adımlı akış: 1 Kart, 2 Üretim ve sabitleme, 3 Kutu. Adım modeli, adım durumları, 2. adımın seçim
// kartları ve özet metinleri. Saf modül: DOM'a dokunmaz; design-ui.js ve main.js kullanır, web/test/catalog.html sınar.
import { isPortName } from './ports.js';
import { USAGE_LABEL, FACE_USAGES } from './ipport.js';

export const STEPS = ['kart', 'uretim', 'kutu'];
export const STEP_LABELS = { kart: 'Kart', uretim: 'Üretim ve sabitleme', kutu: 'Kutu' };
/** 2. adımın (Üretim ve sabitleme) bulgu kategorileri; kalan kategoriler 3. adımındır */
export const REQ_CATS = ['surec', 'ip', 'montaj', 'rf'];

// Bulgunun düzeltildiği kart, kuralın katalog kategorisinden farklı olabilir: freze çapına bağlı süreç kuralları
// Parametreler kartındaki "Freze takım çapı" satırından (genel), somun cebi freze kuralı "Kartın tutulması" kartından
// (bağlantı) düzeltilir. Kart noktaları ve adım durumları bu kategoriyle hesaplanır; inceleme paneli katalog kategorisini korur.
export const CONTROL_CAT = { 'CNC-NUT-POCKET-TOOL': 'baglanti', 'CNC-CORNER-TOOL': 'genel', 'CNC-CORNER-DEPTH': 'genel', 'CNC-POCKET-DEPTH': 'genel' };
export const ctrlCat = (fd) => CONTROL_CAT[fd?.rule] || fd?.cat || 'genel';

/** Bulguların en kötü düzeyi: 'error' > 'warn' > 'ok'; muaf tutulanlar sayılmaz; değerlendirilecek bulgu yoksa null */
export const worstOf = (list) => {
  let w = null;
  for (const fd of list) {
    if (fd.waived) continue;
    if (fd.level === 'error') return 'error';
    if (fd.level === 'warn') w = 'warn';
    else if (!w) w = 'ok';
  }
  return w;
};

export const DEFAULT_MATERIAL = { fdm: 'petg' }; // FDM'de varsayılan PETG (PLA ısıda şekil değiştirir)

// Eski yedi aşamanın adımlara karşılığı (ui.selectStage cephesi ve eski bağlantılar için)
const STAGE_STEP = { kart: 'kart', req: 'uretim', design: 'kutu', loop: 'kutu', solid: 'kutu', final: 'kutu', output: 'kutu' };
/** Eski aşama kimliği → adım kimliği; tanınmazsa null */
export const stepOfStage = (id) => STAGE_STEP[id] || null;

/**
 * Adım göstergesinin durumu: 'done' | 'warn' | 'error' | 'run' | 'pending'.
 * Kart analizden; Üretim REQ_CATS bulgularından; Kutu kalan bulgulardan ve katı model durumundan (design-ui phase()).
 */
export function stepStatus(stepId, { findings = [], phase = 'idle', analysis = null } = {}) {
  if (stepId === 'kart') {
    if (!analysis) return 'pending';
    if (!analysis.board) return 'error';
    return (analysis.warnings || []).some((w) => w.level === 'warn') ? 'warn' : 'done';
  }
  if (stepId === 'uretim') {
    if (phase === 'idle') return 'pending';
    const w = worstOf(findings.filter((fd) => REQ_CATS.includes(ctrlCat(fd))));
    return w === 'error' ? 'error' : w === 'warn' ? 'warn' : 'done';
  }
  if (stepId === 'kutu') {
    if (phase === 'invalid' || phase === 'build-error') return 'error';
    const w = worstOf(findings.filter((fd) => !REQ_CATS.includes(ctrlCat(fd))));
    if (w === 'error') return 'error';
    if (phase === 'building' || phase === 'designing') return 'run';
    if (w === 'warn') return 'warn';
    return phase === 'built' ? 'done' : 'pending';
  }
  return 'pending';
}

/** 2. adım: üretim yöntemi seçim kartları (kısa adlar süreç kimliğine göre) */
export const PROCESS_CARDS = [
  { id: 'fdm', name: '3B baskı', hint: 'Hızlı ve ucuz; tek adetten küçük seriye.' },
  { id: 'cnc', name: 'CNC işleme', hint: 'Metal ya da plastik; dayanıklı ve hassas.' },
  { id: 'injection', name: 'Enjeksiyon', hint: 'Kalıp pahalı; binlerce adette parça ucuz.' },
];

const ENV_CARDS = [
  { id: 'ic', ip: 'none', name: 'İç mekân', hint: 'Kuru ortam; conta gerekmez.' },
  { id: 'dis', ip: 'IP65', name: 'Dış mekân · IP65', hint: 'Kapağa conta eklenir; toz ve su jetine karşı.' },
  { id: 'su', ip: 'IP67', name: 'Su geçirmez · IP67', hint: 'Conta ve sızdırmaz geçişler; kısa süre suya batabilir.' },
];

/**
 * 2. adım: ortam seçim kartları. sealing: sızdırmazlık düzeyi kimliği ('none', 'IP65', 'IP66', 'IP67'; boş = yok).
 * IP66 seçiliyse "Dış mekân" kartı seçilidir ve üzerinde IP66 yazar.
 */
export function envCards(sealing) {
  const ip66 = sealing === 'IP66';
  const sel = ip66 ? 'dis' : ENV_CARDS.find((c) => c.ip === sealing)?.id || 'ic';
  return ENV_CARDS.map((c) => ({ ...c, name: ip66 && c.id === 'dis' ? 'Dış mekân · IP66' : c.name, checked: c.id === sel }));
}

/** Sürecin varsayılan malzemesi: DEFAULT_MATERIAL listede varsa o, yoksa ilk malzeme */
export function defaultMaterialId(proc) {
  const list = proc?.materials || [];
  const d = DEFAULT_MATERIAL[proc?.id];
  return list.some((m) => m.id === d) ? d : list[0]?.id;
}

/**
 * 2. adım malzeme çipleri: common = yaygın malzemeler (önce varsayılan, sonra index.json sırası);
 * seçili malzeme yaygın değilse common'ın sonuna eklenir. more = kalanlar ("Diğer malzemeler").
 */
export function materialChoices(proc, selectedId) {
  const list = proc?.materials || [];
  const def = defaultMaterialId(proc);
  const common = list.filter((m) => m.common).sort((a, b) => (b.id === def) - (a.id === def));
  const sel = list.find((m) => m.id === selectedId);
  if (sel && !common.includes(sel)) common.push(sel);
  return { common, more: list.filter((m) => !common.includes(m)) };
}

/** Malzeme başlığının " — " işaretinden sonraki kısa açıklaması; işaret yoksa '' */
export function materialSummary(title) {
  const s = String(title || '');
  const i = s.indexOf(' — ');
  return i < 0 ? '' : s.slice(i + 3).trim();
}

/**
 * 3. adım özet çipleri: süreç, malzeme, sabitleme, ortam. Kapak ayrı malzemedeyse (V2.19, lidLabel) malzeme çipi
 * "<malzeme> gövde" olur ve ardından "<kapak> kapak" gelir; kapağın süreci farklıysa kısa adı ayraçta.
 */
export function summaryChips({ process, materialLabel, mount, mountCount, sealing, lidLabel = null, lidProcess = null }) {
  const size = mount?.size;
  const fix = {
    ears: `${mountCount} kulak, ${size}`,
    floor: `tabandan ${mountCount} × ${size}`,
    din: 'DIN ray',
  }[mount?.type] || 'Serbest';
  const env = envCards(sealing).find((c) => c.checked);
  const procName = (id) => PROCESS_CARDS.find((c) => c.id === id)?.name || id;
  const mat = lidLabel
    ? [`${materialLabel} gövde`, `${lidLabel} kapak${lidProcess && lidProcess !== process ? ` (${procName(lidProcess)})` : ''}`]
    : [materialLabel];
  return [procName(process), ...mat, fix, env.name];
}

/**
 * Bağlantı listesi (V2.19, spec 2026-12-08 §4.2, §4.4): Temel'de 3. adımın "Bağlantılar" bölümü ve Gelişmiş'te 1. adımın
 * "Açılacak bağlantılar" listesi bu modelden çizilir. design.ports (yan duvar) ve design.facePorts (kapak, taban) →
 * öbekler sırayla yan duvarlar, kapak, taban; boş öbek yok. Kapak ve taban seçenekleri port listesindeki satırla aynı
 * kuraldadır (design-ui.js facePortRow): İçeride fişli ve Servis yalnız kapaktaki (+Z) konnektörde. Sayı Gelişmiş'teki
 * öbek başlığının biçimindedir ("5, 2 açık, 1 içeride fişli").
 */
export function connectionGroups(design) {
  const ports = design?.ports || [];
  const faces = design?.facePorts || [];
  const groups = [];
  if (ports.length) {
    groups.push({
      id: 'wall', title: 'Yan duvarlar', count: String(ports.length),
      rows: ports.map((p) => ({ key: p.key, partId: p.partId, name: p.name, kind: 'wall', side: p.side, on: !!p.enabled, ip: p.usage != null })),
    });
  }
  for (const [part, title] of [['lid', 'Kapak'], ['base', 'Taban']]) {
    const rows = faces.filter((fp) => fp.part === part).map((fp) => {
      const ip = fp.usage != null;
      const plugOk = fp.face === '+Z' && fp.role === 'connector';
      const options = ip
        ? FACE_USAGES.filter((u) => u !== 'service' || plugOk).map((u) => [u, USAGE_LABEL[u]])
        : [['closed', 'Kapalı'], ...(plugOk ? [['plugged', 'İçeride fişli']] : []), ['open', part === 'lid' ? 'Kapaktan aç' : 'Tabandan aç']];
      return {
        key: fp.key, partId: fp.partId, name: fp.name, kind: 'face', part, ip, value: ip ? fp.usage : fp.access, options,
        note: fp.blocked ? `Açılamadı: ${fp.blocked.by} ile çakışıyor.` : '',
      };
    });
    if (!rows.length) continue;
    const ipG = rows.some((r) => r.ip);
    const nOpen = rows.filter((r) => r.value === 'open').length;
    const nIn = rows.filter((r) => r.value === 'plugged' || r.value === 'service').length;
    groups.push({ id: part, title, count: `${rows.length}${nOpen ? `, ${nOpen} açık` : ''}${nIn ? `, ${nIn} ${ipG ? 'servis' : 'içeride fişli'}` : ''}`, rows });
  }
  return groups;
}

/**
 * "Kutuyu tasarla" (Anında tasarım) düğmesi. ready: tasarım hazır; preparing: yeni kartın kuralları iniyor;
 * running: arama sürüyor; queued: hazırlanırken basıldı. Hazırlanırken düğme açık kalır ve basış bekletilir
 * (tasarım hazır olunca çalışır), soğuk yüklemede tıklama kaybolmaz.
 * Dönüş: { disabled, busy, label (meşgulken 'Tasarlanıyor…', değilse null), action: 'run' | 'queue' | 'none' }
 */
export function instantButton({ ready = false, preparing = false, running = false, queued = false } = {}) {
  const busy = running || queued;
  const action = busy ? 'none' : ready ? 'run' : preparing ? 'queue' : 'none';
  return { disabled: !ready && !preparing, busy, label: busy ? 'Tasarlanıyor…' : null, action };
}

const nfx = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });

/** 1. adımın "Kart okundu" özeti: [etiket, değer] satırları (sayılar tr-TR) */
export function boardFacts(analysis) {
  const b = analysis?.board;
  if (!b) return [['Kart', 'bulunamadı']];
  const mount = (analysis.holes || []).filter((h) => h.mount);
  const dias = new Set(mount.map((h) => nfx.format(h.d)));
  const holes = !mount.length ? 'yok' : dias.size === 1 ? `${mount.length} × Ø${[...dias][0]}` : `${mount.length} delik`;
  const edge = [...new Set((analysis.parts || [])
    .filter((p) => !p.isBoard && (p.edges || []).some((e) => e.kind === 'overhang' || (e.kind === 'near' && isPortName(p.name))))
    .map((p) => p.name))];
  return [
    ['Kart', `${nfx.format(b.length)} × ${nfx.format(b.width)} mm, ${nfx.format(b.thickness)} mm`],
    ['Montaj delikleri', holes],
    ['En yüksek parça', `üstte ${nfx.format(analysis.maxAbove?.value || 0)} mm, altta ${nfx.format(analysis.maxBelow?.value || 0)} mm`],
    ['Kenar bağlantıları', edge.length ? edge.join(', ') : 'yok'],
  ];
}

/*
 * Toolbox (SolidWorks Toolbox benzeri): standart bağlantı elemanı kütüphanesi.
 * ISO › Cıvata ve vidalar › gruplar (yıldız, düz, imbus, torx, sac vidası) › tipler.
 * Kullanıcı tip, boyut ve boy seçer; her boyun bu kartta nasıl tutunduğu (uygun / kısa / standoff uyarlanır)
 * canlı hesapla gösterilir. Hesap design.js'te; bu modül pencereyi ve vida önizleme çizimini yönetir.
 */
import {
  libraryTypes, screwTable, driveText, designation, isTapping, resolveScrewMaterial, resolveWasherMaterial, washerSizeFor, torqueLimitText,
  resolveRecess, combiWasher,
} from './design.js';
import { headProfile, headTop, driveOutline, driveSection, recessM } from './screw-shapes.js';
import { panelData, panelTitle, holeText, FACE_LABEL } from './panel.js';
import { preferredHas } from './bom.js';

const NUM = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const n = (v) => NUM.format(v);
const sizeLabel = (size) => size.replace('.', ',');
/** Arama için katlama: küçük harf, ı→i, aksanlar atılır (ş→s, ç→c…) */
const fold = (s) => String(s ?? '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Yıldız izi arama sözcükleri: tipin izinli izleri (H Phillips / PH, Z Pozidriv / PZ) */
const RECESS_WORDS = { H: ['Phillips', 'PH'], Z: ['Pozidriv', 'PZ'] };

/**
 * Toolbox araması: sorgunun (metin ya da katlanmış kelime listesi) her kelimesi kod, ad, kısa ad, kimlik, tür, boyut,
 * eski DIN numarası ("DIN 965", "DIN965", "965"), geri çekilmiş standardın yerine geleni, yıldız izi adı ("Phillips",
 * "Pozidriv", "PH", "PZ") ya da kombi vidanın takılı pul standardında ("ISO 10673", "10673") geçmeli.
 */
export function toolboxHit(t, query) {
  const tokens = Array.isArray(query) ? query : fold(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const recessWords = t.recess ? (t.recesses || [t.recess]).flatMap((r) => RECESS_WORDS[r] || []) : [];
  const hay = fold([t.code, t.name, t.short, t.id, t.kind, t.din, t.din ? t.din.replace(/\s+/g, '') : '', t.withdrawn,
    ...recessWords, t.combi ? 'ISO 10673 ISO10673' : '',
    ...(t.sizes ? Object.keys(t.sizes) : [])].join(' '));
  return tokens.every((k) => hay.includes(k));
}

/** Satır ölçüsünün kaynağı ISO yerine eski DIN standardıysa (dim_src) gösterilen ek: " (DIN 7985 ölçüsü)" */
export const dimSrcText = (sz) => (sz?.dim_src ? ` (${sz.dim_src} ölçüsü)` : '');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const DRIVE_LABEL = {
  cross: 'Yıldız (Phillips, H)',
  slot: 'Düz (tornavida)',
  hex: 'İç altıgen (imbus)',
  torx: 'Torx (iç yıldız)',
};

/* ---------- Küçük baş simgesi (ağaç ve bağlantı kartı) ---------- */

/** Simge anahtarı: baş biçimi; bombeli havşa ve kombi (pullu) vida ayrı simge alır */
const iconKey = (t) => (typeof t === 'string' ? t : t?.raised ? 'raised' : t?.combi ? 'combi' : t?.head);

/** head: baş biçimi ('pan', 'countersunk'…) ya da Toolbox tipi (bombeli havşa / kombi vida ayrıca tanınır) */
export function headIcon(head) {
  const key = iconKey(head);
  const body = {
    pan: '<path d="M4 11h20v-1.6c0-3-3.2-5.4-10-5.4S4 6.4 4 9.4z"/>',
    cheese: '<path d="M6.5 11h15V5.2c0-.9-.7-1.6-1.6-1.6h-11.8c-.9 0-1.6.7-1.6 1.6z"/>',
    socket: '<path d="M6 11h16V4.6L21 3.6H7L6 4.6z"/>',
    button: '<path d="M4 11h20v-.8C24 7 19.6 5 14 5S4 7 4 10.2z"/>',
    countersunk: '<path d="M3 3.6h22L17.5 11h-7z"/>',
    // Bombeli havşa: havşa konisi + üstte basık bombe
    raised: '<path d="M3 5.4h22L17.5 11h-7z"/><path d="M3.4 5.4C6.4 1.6 21.6 1.6 24.6 5.4z"/>',
    // Kombi vida: bombe baş + altında kaybolmaz düz pul
    combi: '<path d="M5 9h18v-1.4c0-2.6-2.8-4.6-9-4.6S5 5 5 7.6z"/><path d="M2.5 9.6h23v1.8h-23z"/>',
  }[key] || '';
  return `<svg class="head-icon" viewBox="0 0 28 26" aria-hidden="true">${body}` +
    '<path d="M10.5 11h7v11.4l-1 1.2h-5l-1-1.2z"/>' +
    '<path class="hi-thread" d="M10.5 15h7M10.5 18h7M10.5 21h7"/></svg>';
}

/** Tipin seçilebilir yıldız izleri (H Phillips, Z Pozidriv); izi olmayan tiplerde boş */
export const recessesOf = (t) => (t?.recess ? (t.recesses || [t.recess]) : []);
const RECESS_LABEL = { H: 'Phillips (H)', Z: 'Pozidriv (Z)' };

/** Özellik tablosu satırları: eski DIN karşılığı ve geri çekilmiş standart (not ayrı paragrafta) */
function dinRows(t) {
  const rows = [];
  if (t.withdrawn) rows.push(['Durum', `Geri çekilmiş standart; yerine ${t.withdrawn}`]);
  // din_verified: false → yalnızca eski DIN adı bilinir, ölçü eşdeğerliği doğrulanmamıştır (ör. DIN 6900-1 → ISO 10644)
  if (t.din && t.din_verified === false) rows.push(['Eski DIN', `${t.din} (ölçü eşdeğerliği doğrulanmadı)`]);
  else if (t.din) rows.push(['Eşdeğer', `${t.din}${t.din_note ? '' : ' (M2–M6 ölçüleri aynı)'}`]);
  else if (t.din_note) rows.push(['Eşdeğer DIN', 'yok']);
  return rows;
}
export { dinRows };
const dinNote = (t) => (t.din_note ? `<p class="muted small">${t.din ? `${esc(t.din)} → ${esc(t.code)}: ` : ''}${esc(t.din_note)}</p>` : '');

/* ---------- Ölçülü vida önizleme çizimi (yan görünüş + üstten) ---------- */

/**
 * type: toolbox tipi, sz: boyut kaydı { dk, dk_actual?, k, f?, v?, P, drive, A?, m?, mZ? }, size: boyut adı, d: anma çapı,
 * L: boy (havşada başı kapsar, bombeli havşada bombe hariç), washer: baş altı / kombi pulu, recess: yıldız izi (H/Z).
 * Teknik resim alışkanlığı: diş dibi ince sürekli çizgi, tahrik izi gizli çizgi,
 * eksen noktalı çizgi, ölçü çizgileri ok uçlu. Model koordinatı: y yukarı, 0 = oturma yüzü (havşada üst yüz), uç −L.
 */
export function screwFigure(type, sz, size, d, L, washer = null, recess = null) {
  const VW = 320;
  const VH = 270;
  const shape = { head: type.head, dk: sz.dk, dkActual: sz.dk_actual, k: sz.k, d, driveKind: type.drive_kind, drive: sz.drive, A: sz.A, m: recessM(sz, recess),
    f: type.raised ? sz.f || 0 : 0, v: sz.v || 0, recess };
  const raise = shape.f;
  const sunk = type.head === 'countersunk';
  const k = sz.k;
  const P = sz.P || 0.5;
  const dkShown = sz.dk_actual || sz.dk;
  const r = dkShown / 2;
  const maxTop = headTop(shape);
  const totalH = L + maxTop;
  const areaW = 106;
  const areaH = 196;
  const wD = washer && !sunk ? washer.d2 : 0;
  const s = Math.min(areaH / totalH, areaW / Math.max(sz.dk, wD), 22);
  const cx = 112;
  const top = 34 + (areaH - totalH * s) / 2;
  const X = (x) => cx + x * s;
  const Y = (y) => top + (maxTop - y) * s;
  const out = [];
  const pts = (arr) => arr.map(([x, y]) => `${X(x).toFixed(2)},${Y(y).toFixed(2)}`).join(' ');

  // Baş: döndürme profilinin sağ yarısı + aynası
  const right = headProfile(shape).filter(([x]) => x > 1e-9);
  const head = right.concat(right.slice().reverse().map(([x, y]) => [-x, y]));
  // Gövde: ST sac vidasında sivri uç (form C), metrikte pah
  const tapping = isTapping(type);
  const c = tapping ? Math.min(1.6 * P, 0.7 * d) : Math.min(0.75 * P, d * 0.2);
  const tipR = tapping ? 0.18 * d : d / 2 - c;
  const shankTop = sunk ? -k : 0;
  const shank = [[-d / 2, shankTop], [d / 2, shankTop], [d / 2, -L + c], [tipR, -L], [-tipR, -L], [-d / 2, -L + c]];
  out.push(`<polygon class="tf-part" points="${pts(shank)}"/>`);
  out.push(`<polygon class="tf-part" points="${pts(head)}"/>`);
  // Baş altı pulu (kesit): oturma yüzünün hemen altında, deliğin iki yanında
  if (washer && !sunk) {
    const r1 = washer.d1 / 2;
    const r2 = washer.d2 / 2;
    out.push(`<polygon class="tf-washer" points="${pts([[-r2, 0], [-r1, 0], [-r1, -washer.s], [-r2, -washer.s]])}"/>`);
    out.push(`<polygon class="tf-washer" points="${pts([[r1, 0], [r2, 0], [r2, -washer.s], [r1, -washer.s]])}"/>`);
  }
  // Diş dibi (ince sürekli çizgi)
  const rm = d / 2 - (tapping ? 0.33 : 0.6134) * P;
  const y0 = shankTop - (sunk ? 0.2 : 0.4);
  const y1 = -L + c * (tapping ? 0.9 : 0.6);
  out.push(`<path class="tf-thin" d="M${X(-rm)} ${Y(y0)}V${Y(y1)}M${X(rm)} ${Y(y0)}V${Y(y1)}"/>`);
  // Tahrik izi (gizli çizgi)
  const sec = driveSection(shape);
  if (sec.length) out.push(`<polyline class="tf-thin tf-hid" points="${pts(sec)}"/>`);
  // Eksen
  out.push(`<line class="tf-center" x1="${cx}" y1="${Y(maxTop) - 8}" x2="${cx}" y2="${Y(-L) + 8}"/>`);

  // Ölçüler
  const dimH = (x1, x2, y, label, from) => {
    out.push(`<path class="tf-ext" d="M${x1} ${from[0]}V${y + (y < from[0] ? -3 : 3)}M${x2} ${from[1]}V${y + (y < from[1] ? -3 : 3)}"/>`);
    arrowLine(out, x1, y, x2, y);
    out.push(`<text class="tf-txt" x="${(x1 + x2) / 2}" y="${y < from[0] ? y - 5 : y + 13}" text-anchor="middle">${esc(label)}</text>`);
  };
  const dimV = (y1, y2, x, label, from, side) => {
    out.push(`<path class="tf-ext" d="M${from[0]} ${y1}H${x + (x < from[0] ? -3 : 3)}M${from[1]} ${y2}H${x + (x < from[1] ? -3 : 3)}"/>`);
    arrowLine(out, x, y1, x, y2);
    const tx = side === 'left' ? x - 6 : x + 6;
    out.push(`<text class="tf-txt" x="${tx}" y="${(y1 + y2) / 2 + 4}" text-anchor="${side === 'left' ? 'end' : 'start'}">${esc(label)}</text>`);
  };
  const widestY = sunk ? Y(0) : type.head === 'socket' || type.head === 'cheese' ? Y(k / 2) : Y(0.12 * k);
  dimH(X(-r), X(r), Y(maxTop) - 14, `Ø${n(dkShown)}`, [widestY, widestY]);
  dimV(Y(sunk ? 0 : maxTop), Y(sunk ? -k : 0), X(r) + 16, `k ${n(k)}`, [X(sunk ? r : 0.6 * r), X(sunk ? d / 2 : r)], 'right');
  // Bombeli havşa: bombe yüksekliği f oturma düzleminin üstünde, boy ölçüsüyle zincir (boya dahil değil)
  if (raise > 0) dimV(Y(raise), Y(0), X(-Math.max(r, wD / 2)) - 18, `f ${n(raise)}`, [X(0), X(-r)], 'left');
  dimV(Y(0), Y(-L), X(-Math.max(r, wD / 2)) - 18, `L ${n(L)}`, [X(-r), X(-d / 2)], 'left');
  dimH(X(-d / 2), X(d / 2), Y(-L) + 16, sizeLabel(size), [Y(-L + c), Y(-L + c)]);

  // Üstten görünüş
  const tcx = 268;
  const tcy = 92;
  const s2 = Math.min(s, 32 / r);
  out.push(`<circle class="tf-part" cx="${tcx}" cy="${tcy}" r="${r * s2}"/>`);
  if (sunk && sz.dk_actual) out.push(`<circle class="tf-thin" cx="${tcx}" cy="${tcy}" r="${(d / 2) * s2}" stroke-dasharray="3 2"/>`);
  for (const poly of driveOutline(shape)) {
    out.push(`<polygon class="tf-recess" points="${poly.map(([x, y]) => `${(tcx + x * s2).toFixed(2)},${(tcy - y * s2).toFixed(2)}`).join(' ')}"/>`);
  }
  out.push(`<text class="tf-cap" x="${tcx}" y="${tcy + r * s2 + 16}" text-anchor="middle">Üstten</text>`);
  out.push(`<text class="tf-cap" x="${tcx}" y="${tcy + r * s2 + 30}" text-anchor="middle">${esc(driveText(type, sz, recess))}</text>`);
  out.push('<text class="tf-cap" x="8" y="14">Yan görünüş</text>');

  return `<svg class="tb-figure-svg" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="${esc(type.code)} vida ölçü çizimi">${out.join('')}</svg>`;
}

function arrowLine(out, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / (len || 1);
  const uy = (y2 - y1) / (len || 1);
  const a = 6;
  const w = 2.4;
  const head = (x, y, dx, dy) => `<path class="tf-arrow" d="M${x} ${y}L${x - dx * a - dy * w} ${y - dy * a + dx * w}L${x - dx * a + dy * w} ${y - dy * a - dx * w}z"/>`;
  if (len >= 2 * a + 4) {
    out.push(`<line class="tf-dim" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
    out.push(head(x2, y2, ux, uy), head(x1, y1, -ux, -uy));
  } else {
    // Dar ölçü: oklar dışarıdan içeri
    out.push(`<line class="tf-dim" x1="${x1 - ux * 12}" y1="${y1 - uy * 12}" x2="${x2 + ux * 12}" y2="${y2 + uy * 12}"/>`);
    out.push(head(x1, y1, ux, uy), head(x2, y2, -ux, -uy));
  }
}

/* ---------- Pul simgesi ve ölçülü çizimi ---------- */

export function washerIcon(kind) {
  if (kind === 'spring') {
    return '<svg class="head-icon" viewBox="0 0 28 26" aria-hidden="true"><path d="M14 4a9 9 0 1 0 8.2 5.3l-3.8 1.7A4.9 4.9 0 1 1 14 8.1z"/></svg>';
  }
  if (kind === 'serrated') {
    let d = '';
    for (let i = 0; i < 9; i++) {
      const a0 = (i / 9) * Math.PI * 2;
      const a1 = a0 + Math.PI / 9;
      d += `${i ? 'L' : 'M'}${(14 + 10 * Math.cos(a0)).toFixed(1)} ${(13 + 10 * Math.sin(a0)).toFixed(1)}L${(14 + 7.5 * Math.cos(a1)).toFixed(1)} ${(13 + 7.5 * Math.sin(a1)).toFixed(1)}`;
    }
    return `<svg class="head-icon" viewBox="0 0 28 26" aria-hidden="true"><path d="${d}z"/><circle cx="14" cy="13" r="3.5" style="fill:var(--surface-2)"/></svg>`;
  }
  return '<svg class="head-icon" viewBox="0 0 28 26" aria-hidden="true"><circle cx="14" cy="13" r="10"/><circle cx="14" cy="13" r="4" style="fill:var(--surface-2)"/></svg>';
}

/** Pul: üstten görünüş (tırtıl / yarık) ve kesit, d1–d2–s ölçüleriyle */
export function washerFigure(w, z) {
  const VW = 320;
  const VH = 270;
  const s = Math.min(110 / z.d2, 18);
  const out = [];
  const cx = 160;
  const cy = 92;
  const r1 = (z.d1 / 2) * s;
  const r2 = (z.d2 / 2) * s;
  if (w.kind === 'serrated') {
    const nT = (z.teeth || 9) * 2;
    const pts = [];
    for (let i = 0; i < nT; i++) {
      const a = (i / nT) * Math.PI * 2;
      const rr = i % 2 ? r2 * 0.8 : r2;
      pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
    }
    out.push(`<polygon class="tf-washer" points="${pts.join(' ')}"/>`);
  } else if (w.kind === 'spring') {
    const gap = 0.18;
    const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    out.push(`<path class="tf-washer" d="M${p(r2, gap)}A${r2} ${r2} 0 1 1 ${p(r2, -gap)}L${p(r1, -gap)}A${r1} ${r1} 0 1 0 ${p(r1, gap)}z"/>`);
  } else {
    out.push(`<circle class="tf-washer" cx="${cx}" cy="${cy}" r="${r2}"/>`);
  }
  out.push(`<circle class="tf-hole" cx="${cx}" cy="${cy}" r="${r1}"/>`);
  out.push(`<line class="tf-center" x1="${cx - r2 - 8}" y1="${cy}" x2="${cx + r2 + 8}" y2="${cy}"/>`);
  out.push(`<line class="tf-center" x1="${cx}" y1="${cy - r2 - 8}" x2="${cx}" y2="${cy + r2 + 8}"/>`);
  // Kesit (kalınlık abartılı değil, ölçeğe göre; çok inceyse en az 3 px)
  const sy = 205;
  const th = Math.max(3, z.s * s);
  out.push(`<rect class="tf-washer" x="${cx - r2}" y="${sy}" width="${r2 - r1}" height="${th}"/>`);
  out.push(`<rect class="tf-washer" x="${cx + r1}" y="${sy}" width="${r2 - r1}" height="${th}"/>`);
  // Ölçüler
  arrowLine(out, cx - r2, sy - 18, cx + r2, sy - 18);
  out.push(`<path class="tf-ext" d="M${cx - r2} ${sy - 2}V${sy - 21}M${cx + r2} ${sy - 2}V${sy - 21}"/>`);
  out.push(`<text class="tf-txt" x="${cx}" y="${sy - 23}" text-anchor="middle">Ø${n(z.d2)}</text>`);
  arrowLine(out, cx - r1, sy + th + 16, cx + r1, sy + th + 16);
  out.push(`<path class="tf-ext" d="M${cx - r1} ${sy + th + 2}V${sy + th + 19}M${cx + r1} ${sy + th + 2}V${sy + th + 19}"/>`);
  out.push(`<text class="tf-txt" x="${cx}" y="${sy + th + 30}" text-anchor="middle">Ø${n(z.d1)}</text>`);
  out.push(`<text class="tf-txt" x="${cx + r2 + 10}" y="${sy + th / 2 + 4}">s ${n(z.s)}</text>`);
  out.push('<text class="tf-cap" x="8" y="14">Üstten ve kesit</text>');
  return `<svg class="tb-figure-svg" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="${esc(w.code)} pul ölçü çizimi">${out.join('')}</svg>`;
}

/* ---------- Somun ve aralayıcı çizimleri ---------- */

/** Somun: üstten (altıgen/kare) ve yan görünüş; s, e, m ölçüleri */
export function nutFigure(nt, z) {
  const VW = 320;
  const VH = 270;
  const sc = Math.min(110 / z.e, 18);
  const out = [];
  const cx = 160;
  const cy = 90;
  const poly = nt.kind === 'square'
    ? [[-z.s / 2, -z.s / 2], [z.s / 2, -z.s / 2], [z.s / 2, z.s / 2], [-z.s / 2, z.s / 2]]
    : Array.from({ length: 6 }, (_, i) => [(z.s / Math.sqrt(3)) * Math.cos((Math.PI / 3) * i), (z.s / Math.sqrt(3)) * Math.sin((Math.PI / 3) * i)]);
  out.push(`<polygon class="tf-washer" points="${poly.map(([x, y]) => `${(cx + x * sc).toFixed(2)},${(cy + y * sc).toFixed(2)}`).join(' ')}"/>`);
  const d = parseFloat(String(z.d || '').replace(',', '.')) || (z.s / 1.8);
  out.push(`<circle class="tf-hole" cx="${cx}" cy="${cy}" r="${(d / 2) * sc}"/>`);
  out.push(`<line class="tf-center" x1="${cx - z.e / 2 * sc - 8}" y1="${cy}" x2="${cx + z.e / 2 * sc + 8}" y2="${cy}"/>`);
  out.push(`<line class="tf-center" x1="${cx}" y1="${cy - z.e / 2 * sc - 8}" x2="${cx}" y2="${cy + z.e / 2 * sc + 8}"/>`);
  // Anahtar ağzı (düz kenarlar arası) ölçüsü
  const yS = nt.kind === 'square' ? z.s / 2 : z.s / 2;
  arrowLine(out, cx + z.e / 2 * sc + 14, cy - yS * sc, cx + z.e / 2 * sc + 14, cy + yS * sc);
  out.push(`<text class="tf-txt" x="${cx + z.e / 2 * sc + 20}" y="${cy + 4}">s ${n(z.s)}</text>`);
  // Yan görünüş: yükseklik m
  const sy = 200;
  const w = (nt.kind === 'square' ? z.s : z.e) * sc;
  const hgt = Math.max(3, z.m * sc);
  out.push(`<rect class="tf-washer" x="${cx - w / 2}" y="${sy}" width="${w}" height="${hgt}"/>`);
  if (nt.locking) out.push(`<rect class="tf-hole" x="${cx - w * 0.45}" y="${sy + hgt * 0.62}" width="${w * 0.9}" height="${hgt * 0.38}"/>`);
  arrowLine(out, cx - w / 2 - 14, sy, cx - w / 2 - 14, sy + hgt);
  out.push(`<text class="tf-txt" x="${cx - w / 2 - 20}" y="${sy + hgt / 2 + 4}" text-anchor="end">${nt.locking ? 'h' : 'm'} ${n(z.m)}</text>`);
  arrowLine(out, cx - w / 2, sy - 12, cx + w / 2, sy - 12);
  out.push(`<text class="tf-txt" x="${cx}" y="${sy - 16}" text-anchor="middle">${nt.kind === 'square' ? 's' : 'e'} ${n(nt.kind === 'square' ? z.s : z.e)}</text>`);
  out.push('<text class="tf-cap" x="8" y="14">Üstten ve yandan</text>');
  return `<svg class="tb-figure-svg" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="${esc(nt.code)} somun ölçü çizimi">${out.join('')}</svg>`;
}

/** Altıgen aralayıcı: yan görünüş, boy L, anahtar ağzı, erkek diş */
export function standoffFigure(so, z, L, d) {
  const VW = 320;
  const VH = 270;
  const male = so.ends === 'mf' ? z.male : 0;
  const total = L + male;
  const sc = Math.min(200 / total, 110 / (z.sw * 1.155), 16);
  const out = [];
  const cx = 150;
  const top = 30 + (210 - total * sc) / 2;
  const w = z.sw * 1.155 * sc;
  out.push(`<rect class="tf-washer" x="${cx - w / 2}" y="${top}" width="${w}" height="${L * sc}"/>`);
  out.push(`<line class="tf-thin" x1="${cx - w / 4}" y1="${top}" x2="${cx - w / 4}" y2="${top + L * sc}"/><line class="tf-thin" x1="${cx + w / 4}" y1="${top}" x2="${cx + w / 4}" y2="${top + L * sc}"/>`);
  // İç diş (gizli çizgi)
  const fd = so.ends === 'ff' ? L : Math.max(2.5, 0.65 * L);
  out.push(`<path class="tf-thin tf-hid" d="M${cx - d / 2 * sc} ${top}V${top + fd * sc}M${cx + d / 2 * sc} ${top}V${top + fd * sc}"/>`);
  if (male) out.push(`<rect class="tf-part" x="${cx - d / 2 * sc}" y="${top + L * sc}" width="${d * sc}" height="${male * sc}"/>`);
  out.push(`<line class="tf-center" x1="${cx}" y1="${top - 8}" x2="${cx}" y2="${top + total * sc + 8}"/>`);
  arrowLine(out, cx - w / 2 - 16, top, cx - w / 2 - 16, top + L * sc);
  out.push(`<text class="tf-txt" x="${cx - w / 2 - 22}" y="${top + L * sc / 2 + 4}" text-anchor="end">L ${n(L)}</text>`);
  arrowLine(out, cx - w / 2, top - 12, cx + w / 2, top - 12);
  out.push(`<text class="tf-txt" x="${cx}" y="${top - 16}" text-anchor="middle">SW ${n(z.sw)}</text>`);
  if (male) {
    arrowLine(out, cx + w / 2 + 14, top + L * sc, cx + w / 2 + 14, top + total * sc);
    out.push(`<text class="tf-txt" x="${cx + w / 2 + 20}" y="${top + (L + male / 2) * sc + 4}">${n(male)}</text>`);
  }
  out.push('<text class="tf-cap" x="8" y="14">Yan görünüş</text>');
  return `<svg class="tb-figure-svg" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Aralayıcı ölçü çizimi">${out.join('')}</svg>`;
}

/* ---------- Panel elemanı simgesi ve ölçülü çizimi ---------- */

export function panelIcon(kind) {
  const svg = (body) => `<svg class="head-icon" viewBox="0 0 28 26" aria-hidden="true">${body}</svg>`;
  switch (kind) {
    case 'rf': return svg('<path d="M9 5.5h10l4.5 7.5-4.5 7.5H9L4.5 13z"/><path style="fill:var(--surface-2)" d="M14 8.6a4.4 4.4 0 1 0 0 8.8a4.4 4.4 0 0 0 0-8.8z"/><circle cx="14" cy="13" r="1.4"/>');
    case 'gland': return svg('<path d="M6 15h16v3H6z"/><path d="M8 15c0-6 2.5-10 6-10s6 4 6 10z"/><path style="fill:var(--surface-2)" d="M12 5.8h4v3h-4z"/><path class="hi-thread" d="M9 18v5M12 18v5M16 18v5M19 18v5"/>');
    case 'vent': return svg('<path d="M5 15h18v3H5z"/><path d="M7 15V9a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6z"/><path class="hi-thread" d="M10 9.5v3M14 9.5v3M18 9.5v3M9 18v5M14 18v5M19 18v5"/>');
    case 'lightpipe': return svg('<path d="M3 6h22v3H3z"/><path style="opacity:.55" d="M11.5 3h5v15h-5z"/><path d="M9 20h10v3H9z"/>');
    case 'foot': return svg('<path d="M3 5h22v3H3z"/><path d="M7 8h14v5c0 3-3 6-7 6s-7-3-7-6z"/>');
    default: return svg('<path d="M4 4h20v18H4z"/><path style="fill:var(--surface-2)" d="M14 7.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 0 0 0-11z"/>');
  }
}

/** Panel elemanı: delik (D-düzlük) ve somun dış hattı önden; yandan duvar kesiti, en kalın panel, iç/dış boy */
export function panelFigure(pd) {
  const VW = 320;
  const VH = 270;
  const out = [];
  if (pd.kind === 'foot') {
    const s = Math.min(180 / pd.d, 22);
    const cx = 160;
    const y0 = 100;
    const R = (pd.d / 2) * s;
    const h = pd.h * s;
    out.push(`<rect class="tf-section" x="40" y="${y0 - 16}" width="240" height="16"/>`);
    out.push(`<path class="tf-part" style="fill:#2a2c30" d="M${cx - R} ${y0}H${cx + R}V${y0 + h * 0.45}Q${cx + R} ${y0 + h} ${cx + R * 0.62} ${y0 + h}H${cx - R * 0.62}Q${cx - R} ${y0 + h} ${cx - R} ${y0 + h * 0.45}z"/>`);
    out.push(`<line class="tf-thin" x1="30" y1="${y0 + h}" x2="290" y2="${y0 + h}"/>`);
    arrowLine(out, cx - R, y0 + h + 22, cx + R, y0 + h + 22);
    out.push(`<text class="tf-txt" x="${cx}" y="${y0 + h + 38}" text-anchor="middle">Ø${n(pd.d)}</text>`);
    arrowLine(out, cx + R + 18, y0, cx + R + 18, y0 + h);
    out.push(`<text class="tf-txt" x="${cx + R + 24}" y="${y0 + h / 2 + 4}">h ${n(pd.h)}</text>`);
    out.push(`<text class="tf-cap" x="44" y="${y0 - 22}">taban</text>`);
    out.push('<text class="tf-cap" x="8" y="14">Yandan (kutu altı)</text>');
    return `<svg class="tb-figure-svg" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Lastik ayak ölçü çizimi">${out.join('')}</svg>`;
  }
  if (pd.kind === 'lightpipe') {
    const s = 9;
    const cx = 160;
    const lidY = 60;
    const lidT = 2 * s;
    const ledY = 200;
    const r = (pd.d / 2) * s;
    out.push(`<rect class="tf-section" x="40" y="${lidY}" width="${cx - r - 40}" height="${lidT}"/><rect class="tf-section" x="${cx + r}" y="${lidY}" width="${280 - cx - r}" height="${lidT}"/>`);
    out.push(`<rect class="tf-part" style="fill:color-mix(in srgb, #bfe4ff 55%, transparent)" x="${cx - r}" y="${lidY}" width="${2 * r}" height="${ledY - 4 - lidY}"/>`);
    out.push(`<rect class="tf-part" style="fill:#f4f2ec" x="${cx - 14}" y="${ledY}" width="28" height="10"/><rect class="tf-section" x="40" y="${ledY + 10}" width="240" height="12"/>`);
    out.push(`<line class="tf-center" x1="${cx}" y1="${lidY - 14}" x2="${cx}" y2="${ledY + 26}"/>`);
    arrowLine(out, cx - r, lidY - 16, cx + r, lidY - 16);
    out.push(`<text class="tf-txt" x="${cx}" y="${lidY - 21}" text-anchor="middle">Ø${n(pd.d)} · delik Ø${n(pd.hole.d)}</text>`);
    arrowLine(out, cx + r + 30, lidY, cx + r + 30, ledY - 4);
    out.push(`<text class="tf-txt" x="${cx + r + 36}" y="${(lidY + ledY) / 2}">L</text>`);
    out.push(`<text class="tf-cap" x="44" y="${lidY - 4}">kapak</text><text class="tf-cap" x="${cx + 18}" y="${ledY + 8}">LED</text><text class="tf-cap" x="44" y="${ledY + 36}">PCB</text>`);
    out.push('<text class="tf-cap" x="8" y="14">Kesit: kapak → LED</text>');
    return `<svg class="tb-figure-svg" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Işık borusu çizimi">${out.join('')}</svg>`;
  }
  // Ön görünüş (sol): delik ve somun dış hattı
  const h = pd.hole;
  const E = pd.e || h.d + 3;
  const s = Math.min(100 / E, 14);
  const cx = 82;
  const cy = 120;
  const r = (h.d / 2) * s;
  if (pd.af) {
    const R = (pd.af / Math.sqrt(3)) * s;
    const hex = Array.from({ length: 6 }, (_, i) => `${(cx + R * Math.cos((Math.PI / 3) * i + Math.PI / 6)).toFixed(2)},${(cy + R * Math.sin((Math.PI / 3) * i + Math.PI / 6)).toFixed(2)}`).join(' ');
    out.push(`<polygon class="tf-thin tf-hid" points="${hex}"/>`);
  }
  if (h.shape === 'D') {
    const yf = (h.flat - h.d / 2) * s; // merkezden düzlüğe (yukarı)
    const xh = Math.sqrt(Math.max(r * r - yf * yf, 0));
    out.push(`<path class="tf-hole" d="M${cx - xh} ${cy - yf}H${cx + xh}A${r} ${r} 0 1 1 ${cx - xh} ${cy - yf}z"/>`);
    arrowLine(out, cx + r + 14, cy + r, cx + r + 14, cy - yf);
    out.push(`<path class="tf-ext" d="M${cx + xh + 2} ${cy - yf}H${cx + r + 17}M${cx + 2} ${cy + r}H${cx + r + 17}"/>`);
    out.push(`<text class="tf-txt" x="${cx + r + 19}" y="${cy + (r - yf) / 2 + 4}">${n(h.flat)}</text>`);
  } else {
    out.push(`<circle class="tf-hole" cx="${cx}" cy="${cy}" r="${r}"/>`);
  }
  out.push(`<line class="tf-center" x1="${cx - r - 8}" y1="${cy}" x2="${cx + r + 8}" y2="${cy}"/><line class="tf-center" x1="${cx}" y1="${cy - r - 8}" x2="${cx}" y2="${cy + r + 8}"/>`);
  const yD = cy + Math.max(r, ((pd.af || 0) / 2) * s * 1.16) + 18;
  arrowLine(out, cx - r, yD, cx + r, yD);
  out.push(`<path class="tf-ext" d="M${cx - r} ${cy + 2}V${yD + 3}M${cx + r} ${cy + 2}V${yD + 3}"/>`);
  out.push(`<text class="tf-txt" x="${cx}" y="${yD + 15}" text-anchor="middle">Ø${n(h.d)}</text>`);
  if (pd.af) out.push(`<text class="tf-cap" x="${cx}" y="${yD + 30}" text-anchor="middle">somun SW ${n(pd.af)}</text>`);
  out.push('<text class="tf-cap" x="8" y="14">Delik (önden)</text>');

  // Yan kesit (sağ): duvar, dış ve iç boy
  const sx = 222;
  const top = 34;
  const inner = pd.inner || 8;
  const outerL = pd.outer || 8;
  const ks = Math.min(200 / (outerL + inner + 4), 7);
  const wt = Math.max(2, Math.min(pd.panelMax || 2, 4)) * ks;
  const wy = top + outerL * ks;
  const bodyR = Math.min(36, (E / 2) * ks);
  out.push(`<rect class="tf-section" x="${sx - 46}" y="${wy}" width="92" height="${wt}"/>`);
  out.push(`<rect class="tf-part" x="${sx - bodyR * 0.62}" y="${top}" width="${bodyR * 1.24}" height="${wy - top}"/>`);
  out.push(`<rect class="tf-part" x="${sx - bodyR * 0.45}" y="${wy + wt}" width="${bodyR * 0.9}" height="${inner * ks}"/>`);
  if (pd.af) out.push(`<rect class="tf-washer" x="${sx - bodyR}" y="${wy + wt}" width="${bodyR * 2}" height="${Math.min(2.5 * ks, inner * ks * 0.4)}"/>`);
  arrowLine(out, sx + 52, top, sx + 52, wy);
  out.push(`<text class="tf-txt" x="${sx + 56}" y="${(top + wy) / 2 + 4}">${n(outerL)}</text>`);
  arrowLine(out, sx + 52, wy + wt, sx + 52, wy + wt + inner * ks);
  out.push(`<text class="tf-txt" x="${sx + 56}" y="${wy + wt + (inner * ks) / 2 + 4}">${n(inner)}</text>`);
  if (pd.panelMax) out.push(`<text class="tf-cap" x="${sx - 48}" y="${wy + wt + 14}" text-anchor="start">et ≤ ${n(pd.panelMax)}</text>`);
  out.push(`<text class="tf-cap" x="${sx - 46}" y="${top + 10}">dış</text><text class="tf-cap" x="${sx - 46}" y="${wy + wt + inner * ks}">iç</text>`);
  return `<svg class="tb-figure-svg" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="${esc(pd.code)} ölçü çizimi">${out.join('')}</svg>`;
}

/* ---------- Dişli burç simgesi ve kesit çizimi ---------- */

export function insertIcon(kind) {
  if (kind === 'nut' || kind === 'squarenut') {
    const body = kind === 'nut' ? '<path d="M8.5 4.5h11L25 13l-5.5 8.5h-11L3 13z"/>' : '<path d="M5 4h18v18H5z"/>';
    return `<svg class="head-icon" viewBox="0 0 28 26" aria-hidden="true">${body}<circle cx="14" cy="13" r="4" style="fill:var(--surface-2)"/></svg>`;
  }
  if (kind === 'standoff') {
    return '<svg class="head-icon" viewBox="0 0 28 26" aria-hidden="true"><path d="M8 2h12v20H8z"/><path class="hi-thread" d="M14 2v20M11 2v20M17 2v20"/><path d="M11.5 22h5v3h-5z"/></svg>';
  }
  if (kind === 'helicoil') {
    return '<svg class="head-icon" viewBox="0 0 28 26" aria-hidden="true"><path class="hi-thread" d="M8 5l12 2.5M8 9l12 2.5M8 13l12 2.5M8 17l12 2.5M8 21l12 2.5"/>' +
      '<path d="M8 4v19M20 4v19" style="fill:none"/></svg>';
  }
  if (kind === 'tapped') {
    return '<svg class="head-icon" viewBox="0 0 28 26" aria-hidden="true"><path d="M4 3h20v20H4z"/><path style="fill:var(--surface)" d="M10 3h8v15h-8z"/>' +
      '<path class="hi-thread" d="M10 6h8M10 9h8M10 12h8M10 15h8"/></svg>';
  }
  return '<svg class="head-icon" viewBox="0 0 28 26" aria-hidden="true"><path d="M6.5 3h15v13h-1.5v7h-12v-7H6.5z"/>' +
    '<path class="hi-thread" d="M6.5 6l2 1.5-2 1.5M6.5 10l2 1.5-2 1.5M21.5 6l-2 1.5 2 1.5M21.5 10l-2 1.5 2 1.5M11 3v20M17 3v20"/></svg>';
}

/**
 * Standoff üst kesiti ve içindeki burç. kind: 'heatset' | 'helicoil' | 'tapped' | 'self_tap'
 * b: { od (boss Ø), holeD, depth, d (vida çapı), P, L (burç boyu), d1, d2 (insert dış/alt çapı), dhc (Helicoil yuva dişi), csk }
 */
export function insertFigure(kind, b) {
  const VW = 320;
  const VH = 270;
  const bossH = b.depth + Math.max(2, 0.4 * b.depth);
  const s = Math.min(150 / b.od, 200 / bossH, 22);
  const cx = 150;
  const top = 38;
  const X = (x) => cx + x * s;
  const Y = (y) => top + y * s; // y: üst yüzden aşağı
  const out = [];
  const pts = (arr) => arr.map(([x, y]) => `${X(x).toFixed(2)},${Y(y).toFixed(2)}`).join(' ');
  const r = b.od / 2;
  const rh = b.holeD / 2;
  // Boss kesiti (sol ve sağ et; delik boş)
  const left = [[-r, 0], [-rh, 0], [-rh, b.depth], [rh, b.depth], [rh, 0], [r, 0], [r, bossH], [-r, bossH]];
  if (b.csk) {
    const c = (b.csk - b.holeD) / 2;
    left.splice(1, 1, [-b.csk / 2, 0], [-rh, c]);
    left.splice(left.length - 4, 1, [rh, c], [b.csk / 2, 0]);
  }
  out.push(`<polygon class="tf-section" points="${pts(left)}"/>`);
  out.push(`<line class="tf-center" x1="${cx}" y1="${Y(0) - 10}" x2="${cx}" y2="${Y(bossH) + 6}"/>`);
  const rd = b.d / 2;
  if (kind === 'heatset') {
    // Tırtıllı pirinç gövde: üst %65 d1, alt d2; içinde metrik diş
    const r1 = b.d1 / 2;
    const r2 = (b.d2 || b.d1 * 0.85) / 2;
    const L = b.L;
    const kn = 0.65 * L;
    const teeth = Math.max(3, Math.round(kn / 0.9));
    const side = (sg) => {
      const p = [[sg * r1, 0]];
      for (let i = 0; i < teeth; i++) {
        const y0 = (i / teeth) * kn;
        p.push([sg * (r1 - 0.18), y0 + kn / teeth / 2], [sg * r1, y0 + kn / teeth]);
      }
      p.push([sg * r2, kn + 0.2], [sg * r2, L]);
      return p;
    };
    const right = side(1);
    const leftSide = side(-1).reverse();
    out.push(`<polygon class="tf-brass" points="${pts([...right, [rd, L], [rd, 0], [-rd, 0], [-rd, L], ...leftSide])}"/>`);
  } else if (kind === 'helicoil') {
    // Tel kesitleri: her adımda iki elmas (sol / sağ), burç yüzeyden 0,25·P içeride
    const P = b.P;
    const r0 = rd - 0.54 * P * 0.5;
    const r1 = b.dhc / 2;
    const n = Math.max(2, Math.floor(b.L / P));
    for (let i = 0; i < n; i++) {
      const y = 0.25 * P + i * P + P / 2;
      for (const sg of [-1, 1]) {
        const dia = [[sg * r0, y], [sg * (r0 + r1) / 2, y - P * 0.42], [sg * r1, y], [sg * (r0 + r1) / 2, y + P * 0.42]];
        out.push(`<polygon class="tf-steel" points="${pts(dia)}"/>`);
      }
    }
  } else {
    // Doğrudan diş / sac vidası: diş dibi çizgileri
    const rm = rh;
    out.push(`<path class="tf-thin" d="M${X(-rd)} ${Y(0.3)}V${Y(b.depth - 0.6)}M${X(rd)} ${Y(0.3)}V${Y(b.depth - 0.6)}"/>`);
    out.push(`<path class="tf-thin tf-hid" d="M${X(-rm)} ${Y(0)}V${Y(b.depth)}M${X(rm)} ${Y(0)}V${Y(b.depth)}"/>`);
  }
  // Ölçüler
  const dimH = (x1, x2, y, label, fromY) => {
    out.push(`<path class="tf-ext" d="M${x1} ${fromY}V${y + (y < fromY ? -3 : 3)}M${x2} ${fromY}V${y + (y < fromY ? -3 : 3)}"/>`);
    arrowLine(out, x1, y, x2, y);
    out.push(`<text class="tf-txt" x="${(x1 + x2) / 2}" y="${y < fromY ? y - 5 : y + 13}" text-anchor="middle">${esc(label)}</text>`);
  };
  const dimV = (y1, y2, x, label, fromX, side) => {
    out.push(`<path class="tf-ext" d="M${fromX} ${y1}H${x + (x < fromX ? -3 : 3)}M${fromX} ${y2}H${x + (x < fromX ? -3 : 3)}"/>`);
    arrowLine(out, x, y1, x, y2);
    out.push(`<text class="tf-txt" x="${side === 'left' ? x - 6 : x + 6}" y="${(y1 + y2) / 2 + 4}" text-anchor="${side === 'left' ? 'end' : 'start'}">${esc(label)}</text>`);
  };
  dimH(X(-rh), X(rh), Y(0) - 16, `Ø${n(b.holeD)}`, Y(0));
  if (b.L) dimV(Y(kind === 'helicoil' ? 0.25 * b.P : 0), Y((kind === 'helicoil' ? 0.25 * b.P : 0) + b.L), X(-r) - 16, `L ${n(b.L)}`, X(-(b.d1 || b.dhc || b.holeD) / 2), 'left');
  dimV(Y(0), Y(b.depth), X(r) + 16, `${n(b.depth)}`, X(rh), 'right');
  dimH(X(-r), X(r), Y(bossH) + 16, `Ø${n(b.od)} boss`, Y(bossH));
  out.push('<text class="tf-cap" x="8" y="14">Standoff kesiti</text>');
  return `<svg class="tb-figure-svg" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Burç kesit çizimi">${out.join('')}</svg>`;
}

/* ---------- Pencere ---------- */

const METHOD_LABEL = {
  insert: 'ısıyla gömülen insert', helicoil: 'Helicoil', tapped: 'doğrudan kılavuz', self_tap: 'sac vidası ön deliği',
};

/**
 * dialog: <dialog id="toolbox-dialog">; libraries: [vida kütüphanesi, burç kütüphanesi]; fasteners: fasteners.json
 * evaluate(screwSpec, insertSpec) → null (kart yok) ya da { auto, sel, standoffAuto, standoffNow, ruleMethod, helicoilD }
 * onApply(screwSpec, insertSpec): seçim uygulanınca
 */
export function createToolbox({ dialog, libraries, fasteners, materials = [], evaluate, evaluatePanel = null, preferred = () => [], onApply }) {
  // Şirket tercihli parça listesi: ★ işareti (standart, boyut, boy)
  const STAR = '<span class="pref-star" title="Tercihli parça listesinde">★</span>';
  const isPref = (code, size = null, length = null) => {
    const items = preferred();
    return items.length > 0 && preferredHas(items, code, size, length);
  };
  let search = '';
  const q = (sel) => dialog.querySelector(sel);
  const [screwLib, insertLib, panelLib] = libraries;
  const panelTypes = panelLib ? libraryTypes(panelLib, 'panel') : [];
  const panelById = (id) => panelTypes.find((x) => x.id === id) || panelTypes[0];
  const types = libraryTypes(screwLib, 'screws');
  const washerTypes = libraryTypes(screwLib, 'washers');
  const washerById = (id) => washerTypes.find((w) => w.id === id) || null;
  const matById = (id) => materials.find((m) => m.id === id) || null;
  const insertTypes = libraryTypes(insertLib, 'inserts');
  const standoffTypes = libraryTypes(insertLib, 'standoffs');
  const nutTypes = libraryTypes(screwLib, 'nuts');
  const nutById = (id) => nutTypes.find((x) => x.id === id) || nutTypes[0];
  const standoffById = (id) => standoffTypes.find((x) => x.id === id) || standoffTypes[0];
  const closedGroups = new Set();
  let draft = null;

  const typeById = (id) => types.find((t) => t.id === id) || types[0];
  /** Düzenlenen vida grubu: PCB (ve sandviç kapak) vidaları ya da köşe kapak vidaları */
  const active = () => (draft.group === 'corner' ? draft.corner : draft.screw);
  const insertById = (id) => insertTypes.find((t) => t.id === id) || null;

  function normalize(spec) {
    const t = typeById(spec.type);
    // Yıldız izi: yeni tipte izinli değilse tipin varsayılanına döner (izi olmayan tipte alan yok)
    const recess = resolveRecess(t, spec.recess);
    const out = {
      type: t.id, size: spec.size, length: spec.length,
      material: spec.material && (spec.material === 'auto' || (t.materials || []).includes(spec.material)) ? spec.material : 'auto',
      washer: spec.washer || 'none', washerMaterial: spec.washerMaterial || 'match', headSeat: spec.headSeat || 'surface',
      ...(recess ? { recess } : {}),
    };
    if (out.size !== 'auto' && !t.sizes[out.size]) out.size = 'auto';
    return out;
  }

  function open(screwSpec, insertSpec, view = 'screw', extra = {}) {
    const cornerMode = !!extra.cornerMode;
    draft = {
      screw: normalize(screwSpec), insert: { type: 'auto', variant: 'auto', ...insertSpec }, view,
      corner: normalize(extra.corner || { ...screwSpec, size: 'auto', length: 'auto' }),
      group: cornerMode && extra.group === 'corner' ? 'corner' : 'pcb', cornerMode,
      washerView: screwSpec.washer && screwSpec.washer !== 'none' ? screwSpec.washer : 'iso7089',
      panel: (extra.panel || []).map((x) => ({ ...x, custom: x.custom ? { ...x.custom } : undefined })),
      panelView: null,
    };
    if (view === 'panel') setPanelView(extra.panelType || panelTypes[0]?.id);
    search = '';
    q('#tb-search').value = '';
    render();
    if (!dialog.open) dialog.showModal();
    q('.tb-item[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  function renderTree() {
    // Arama: her kelime kod, ad, kısa ad, boyut ya da eski DIN numarasında geçmeli (Türkçe karakterler katlanır: ı→i, ş→s…)
    const tokens = fold(search).split(/\s+/).filter(Boolean);
    // Eski DIN karşılığı: ipucunda her zaman, adda yalnızca arama DIN numarasına uyunca (ör. "965" → ISO 7046-1 · DIN 965)
    const dinTitle = (t) => (t.din ? (t.din_verified === false ? ` · eski DIN: ${t.din} (eşdeğerliği doğrulanmadı)` : ` · Eşdeğer: ${t.din}`) : '') +
      (t.withdrawn ? ` · geri çekilmiş, yerine ${t.withdrawn}` : '');
    const dinHit = (t) => !!t.din && tokens.some((k) => /\d/.test(k) && fold(`${t.din} ${t.din.replace(/\s+/g, '')}`).includes(k));
    const dinTag = (t) => (dinHit(t) ? ` · ${esc(t.din)}` : '');
    const screwItem = (t) => `
      <button type="button" class="tb-item" data-type="${t.id}" aria-current="${draft.view === 'screw' && t.id === active().type}" title="${esc(t.name + dinTitle(t))}">
        ${headIcon(t)}<span class="tb-item-text"><span class="tb-code">${esc(t.code)}</span><span class="tb-name">${esc(t.short)}${dinTag(t)}</span></span>
      </button>`;
    const insertItem = (t) => `
      <button type="button" class="tb-item" data-insert="${t.id}" aria-current="${draft.view === 'insert' && t.id === draft.insert.type}" title="${esc(t.name)}">
        ${insertIcon(t.kind)}<span class="tb-item-text"><span class="tb-code">${esc(t.code)}</span><span class="tb-name">${esc(t.short)}</span></span>
      </button>`;
    const washerItem = (t) => `
      <button type="button" class="tb-item" data-washer="${t.id}" aria-current="${draft.view === 'washer' && t.id === draft.washerView}" title="${esc(t.name + dinTitle(t))}">
        ${washerIcon(t.kind)}<span class="tb-item-text"><span class="tb-code">${esc(t.code)}</span><span class="tb-name">${esc(t.short)}${dinTag(t)}${active().washer === t.id ? ' · seçili' : ''}</span></span>
      </button>`;
    const hit = (t) => toolboxHit(t, tokens);
    const withStar = (t, html) => (isPref(t.code) ? html.replace('</span><span class="tb-name">', `${STAR}</span><span class="tb-name">`) : html);
    const lib = (L, itemFor, count) => {
      const cats = L.categories.map((cat) => {
        if (cat.soon) return ''; // henüz kütüphanesi olmayan kategoriler arayüzde gösterilmez
        const groups = (cat.groups || []).map((g) => {
          const list = g.types.filter(hit);
          if (!list.length) return '';
          const closed = !tokens.length && closedGroups.has(g.id);
          return `
            <div class="tb-group-node ${closed ? 'closed' : ''}" role="group">
              <button type="button" class="tb-node lvl2" data-group="${g.id}" aria-expanded="${!closed}">
                <span class="tb-caret" aria-hidden="true"></span>${esc(g.label)}<span class="tb-count">${list.length}</span>
              </button>
              <div class="tb-group-items">${list.map((t) => withStar(t, itemFor(cat)(t))).join('')}</div>
            </div>`;
        }).join('');
        return groups ? `<div class="tb-node lvl1"><span class="tb-caret" aria-hidden="true"></span>${esc(cat.label)}</div>${groups}` : '';
      }).join('');
      return cats ? `<div class="tb-node"><span class="tb-caret" aria-hidden="true"></span><strong>${esc(L.standard)}</strong><span class="tb-count">${count} tip</span></div>${cats}` : '';
    };
    const nutItem = (t) => `
      <button type="button" class="tb-item" data-nut="${t.id}" aria-current="${draft.view === 'nut' && t.id === draft.insert.nut}" title="${esc(t.name + dinTitle(t))}">
        ${insertIcon(t.kind === 'square' ? 'squarenut' : 'nut')}<span class="tb-item-text"><span class="tb-code">${esc(t.code)}</span><span class="tb-name">${esc(t.short)}${dinTag(t)}${draft.insert.type === 'nut' && draft.insert.nut === t.id ? ' · seçili' : ''}</span></span>
      </button>`;
    const standoffItem = (t) => `
      <button type="button" class="tb-item" data-standoff="${t.id}" aria-current="${draft.view === 'standoff' && t.id === draft.insert.standoff}" title="${esc(t.name)}">
        ${insertIcon('standoff')}<span class="tb-item-text"><span class="tb-code">${esc(t.code)}</span><span class="tb-name">${esc(t.short)}${draft.insert.type === 'standoff' && draft.insert.standoff === t.id ? ' · seçili' : ''}</span></span>
      </button>`;
    const panelItem = (t) => {
      const count = draft.panel.filter((x) => x.type === t.id).length;
      return `
      <button type="button" class="tb-item" data-panel="${t.id}" aria-current="${draft.view === 'panel' && draft.panelView?.type === t.id}" title="${esc(t.name)}">
        ${panelIcon(t.kind)}<span class="tb-item-text"><span class="tb-code">${esc(t.code)}</span><span class="tb-name">${esc(t.short)}${count ? ` · ${count} eklendi` : ''}</span></span>
      </button>`;
    };
    const html = lib(screwLib, (cat) => (cat.id === 'washers' ? washerItem : cat.id === 'nuts' ? nutItem : screwItem), types.length + washerTypes.length + nutTypes.length) +
      (insertLib ? lib(insertLib, (cat) => (cat.id === 'standoffs' ? standoffItem : insertItem), insertTypes.length + standoffTypes.length) : '') +
      (panelLib ? lib(panelLib, () => panelItem, panelTypes.length) : '');
    q('#tb-tree-items').innerHTML = html || `<p class="tb-empty small muted">"${esc(search)}" için sonuç yok. Kod (7045), eski DIN numarası (965, DIN 7981), ad (imbus, rakor) ya da boyut (M5) ile aranabilir.</p>`;
  }

  /* ---------- Panel elemanları ---------- */

  // Tek kopyalı elemanlar: aynı tip bir kez; ışık borusu (V2.20) türünden bağımsız bir kez (standart ya da contalı aynı LED'lere
  // delik açar, ikincisi türü değiştirir)
  const sameSlot = (t) => (x) => x.type === t.id || (t.kind === 'lightpipe' && panelById(x.type)?.kind === 'lightpipe');

  function setPanelView(typeId) {
    const t = panelById(typeId);
    if (!t) return;
    const existing = ['lightpipe', 'foot'].includes(t.kind) ? draft.panel.find((x) => x.type === t.id) : null;
    draft.panelView = {
      type: t.id, size: existing?.size || t.defaultSize || (t.sizes ? Object.keys(t.sizes)[0] : null), face: 'auto',
      custom: t.kind === 'custom' ? { ...t.custom } : undefined,
    };
    draft.view = 'panel';
  }

  const newUid = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const LEVEL_ORDER = { error: 0, warn: 1, info: 2, ok: 3 };

  function renderPanel() {
    const pv = draft.panelView;
    const t = panelById(pv.type);
    const pd = panelData(t, { size: pv.size, custom: pv.custom });
    const ev = evaluatePanel ? evaluatePanel(draft.panel) : null;
    q('#tb-figure').innerHTML = panelFigure(pd);
    q('#tb-designation').textContent = `${panelTitle(pd)}${pd.hole && pd.kind !== 'lightpipe' ? ' · delik ' + holeText(pd.hole) : ''}`;
    const sizes = t.sizes ? Object.keys(t.sizes) : [];
    const single = ['lightpipe', 'foot'].includes(t.kind);
    const faces = (t.faces || []).flatMap((fc) => (fc === 'wall' ? ['-Y', '+X', '+Y', '-X'] : fc === 'lid' ? ['lid'] : []));
    const rows = [
      ['Parça', t.name],
      pd.hole && t.kind !== 'lightpipe' ? ['Delik', `${holeText(pd.hole)}${pd.hole.shape === 'D' ? ' (düzlük üstte; dönmeyi önler)' : ''}`] : null,
      pd.af ? ['Somun anahtar ağzı', `SW ${n(pd.af)} (köşeden köşeye ${n(Math.round(pd.e * 10) / 10)})`] : null,
      pd.panelMax ? ['En kalın panel', `${n(pd.panelMax)} mm (fazlası yerel inceltilir)`] : null,
      pd.inner ? ['İçeride kalan', `${n(pd.inner)} mm${t.kind === 'rf' ? ' (gövde + kablo bükme payı)' : ''}`] : null,
      pd.outer ? ['Dışarıda kalan', `${n(pd.outer)} mm`] : null,
      pd.clamp ? ['Kablo dış çapı', `Ø${n(pd.clamp[0])}–${n(pd.clamp[1])} mm`] : null,
      t.kind === 'lightpipe' ? ['Çubuk / delik', `Ø${n(pd.d)} / Ø${n(pd.hole.d)}`] : null,
      t.kind === 'foot' ? ['Çap × yükseklik', `Ø${n(pd.d)} × ${n(pd.h)} mm`] : null,
    ].filter(Boolean);
    const sizeChips = sizes.length ? `<section class="tb-group"><h4>Boyut</h4><div class="chips">${sizes.map((s) =>
      `<button type="button" class="chip" data-psize="${esc(s)}" aria-checked="${s === pv.size}">${esc(s)}${t.sizes[s].clamp ? ` <span class="chip-sub">Ø${n(t.sizes[s].clamp[0])}–${n(t.sizes[s].clamp[1])}</span>` : ''}</button>`).join('')}</div></section>` : '';
    const CF = [['d', 'Delik Ø'], ['flat', 'Düzlük (0 = yuvarlak)'], ['af', 'Somun SW'], ['panelMax', 'En kalın panel'], ['inner', 'İçeride kalan'], ['outer', 'Dışarıda kalan']];
    const customInputs = t.kind === 'custom' ? `<section class="tb-group"><h4>Veri sayfasından ölçüler <span class="muted">(mm)</span></h4>
      <div class="tb-cf">${CF.map(([k, label]) => `<label><span>${label}</span><input type="text" inputmode="decimal" data-pcf="${k}" value="${String(pv.custom[k] ?? '').replace('.', ',')}"></label>`).join('')}</div></section>` : '';
    const faceChips = single ? `<p class="small muted">${t.kind === 'lightpipe' ? 'Konum otomatik: kartta adında "LED" geçen her bileşenin üstüne kapakta delik.' : 'Konum otomatik: tabanın dört köşesi.'}</p>`
      : `<div class="chips">${['auto', ...faces].map((fc) => `<button type="button" class="chip" data-pface="${fc}" aria-checked="${pv.face === fc}">${fc === 'auto' ? 'Otomatik' : esc(FACE_LABEL[fc])}</button>`).join('')}</div>`;
    const itemsById = new Map((ev?.panel?.items || []).map((it) => [it.uid, it]));
    const list = draft.panel.map((x) => {
      const tt = panelById(x.type);
      const it = itemsById.get(x.uid);
      const lvl = it ? (it.autoFail ? 'error' : it.issues.reduce((m, q2) => (LEVEL_ORDER[q2.level] < LEVEL_ORDER[m] ? q2.level : m), 'ok')) : 'ok';
      const where = it ? (it.kind === 'lightpipe' ? `${it.positions.length} LED` : it.kind === 'foot' ? 'taban köşeleri' : FACE_LABEL[it.face]) : '';
      const msg = it ? (it.autoFail ? 'sığmadı' : it.issues.find((q2) => q2.level === 'error')?.text || it.issues.find((q2) => q2.level === 'warn')?.text || 'uygun') : '';
      return `<li class="tb-pl-row"><span class="tb-pl-dot ${lvl}"></span>${panelIcon(tt.kind)}<span class="tb-pl-text"><strong>${esc(it?.title || panelTitle(panelData(tt, x)))}</strong><span class="muted">${esc(where)}${msg ? ' · ' + esc(msg) : ''}</span></span>
        <button type="button" class="icon-btn" data-prem="${x.uid}" title="Kaldır" aria-label="Kaldır">×</button></li>`;
    }).join('');
    const slot = single ? draft.panel.find(sameSlot(t)) : null;
    const already = slot ? (slot.type === t.id ? 'Boyutu güncelle' : 'Bununla değiştir') : '';
    q('#tb-props').innerHTML = `
      ${sizeChips}
      ${customInputs}
      <section class="tb-group">
        <h4>Yerleşim</h4>
        ${faceChips}
        <button type="button" class="btn primary tb-add" data-padd="${t.id}">${already || '+ Kutuya ekle'}</button>
        <p class="small muted">Konum, hesapla çakışmayan en uygun yere konur${t.kind === 'rf' ? ' (karttaki RF bileşenine en yakın duvar)' : ''}; Tasarım › Panel elemanları kartından elle değiştirilebilir.</p>
      </section>
      <section class="tb-group">
        <h4>Bu kutuda <span class="muted">(${draft.panel.length})</span></h4>
        ${draft.panel.length ? `<ul class="tb-pl">${list}</ul>` : '<p class="small muted">Henüz panel elemanı eklenmedi.</p>'}
      </section>
      <section class="tb-group">
        <h4>Özellikler</h4>
        <table class="tb-table">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>
        <p class="muted small">${esc(t.note || '')}</p>
      </section>`;
  }

  function render() {
    renderTree();
    if (draft.view === 'insert' && draft.insert.type === 'nut') draft.view = 'nut';
    if (draft.view === 'insert' && draft.insert.type === 'standoff') draft.view = 'standoff';
    if (draft.view === 'panel' && draft.panelView) renderPanel();
    else if (draft.view === 'nut') renderNut();
    else if (draft.view === 'standoff') renderStandoff();
    else if (draft.view === 'insert') renderInsert();
    else if (draft.view === 'washer') renderWasher();
    else renderScrew();
  }

  /** Gövde tarafı seçim çipleri (insert, Helicoil, somun cebi, hazır aralayıcı, doğrudan kılavuz) */
  function bodyChoice(ev) {
    const ruleLabel = ev ? METHOD_LABEL[ev.ruleMethod] || '' : 'kural dosyası';
    return [
      ['auto', `Otomatik <span class="chip-sub">${esc(ruleLabel)}</span>`],
      ...insertTypes.map((t) => [t.id, esc(t.kind === 'helicoil' ? 'Helicoil' : 'Isıyla gömülen insert')]),
      ['nut', 'Somun cebi'],
      ['standoff', 'Hazır aralayıcı'],
      ['none', 'Doğrudan kılavuz'],
    ].map(([id, label]) => `<button type="button" class="chip" data-itype="${id}" aria-checked="${draft.insert.type === id}">${label}</button>`).join('');
  }

  function renderNut() {
    const ev = evaluate(draft.screw, { ...draft.insert, type: 'nut' }, draft.cornerMode ? draft.corner : null);
    const nt = nutById(draft.insert.nut);
    const size = ev?.sel?.fastenInfo?.size || (draft.screw.size !== 'auto' ? draft.screw.size : 'M3');
    const z = nt.sizes[size] || null;
    const shown = z ? size : Object.keys(nt.sizes).slice(-1)[0];
    const zz = z || nt.sizes[shown];
    const mat = ev?.sel?.standoffs?.[0]?.insert?.material || null;
    q('#tb-figure').innerHTML = nutFigure(nt, zz);
    q('#tb-designation').textContent = `${nt.code} - ${shown}${mat ? ' - ' + mat.tag : ''}`;

    const fit = ev?.process === 'fdm' ? 0.25 : 0.1;
    const typeChips = nutTypes.map((t) => `<button type="button" class="chip" data-nut="${t.id}" aria-checked="${draft.insert.type === 'nut' && draft.insert.nut === t.id}"${t.sizes[size] ? '' : ` disabled title="${size} yok"`}>${esc(t.code)}</button>`).join('');
    const rows = [
      ['Standart', `${nt.code} · ${nt.name}`],
      ...dinRows(nt),
      ['Boyut', `${shown}${z ? '' : ` (vida boyutu ${size} bu seride yok)`}`],
      ['Anahtar ağzı s', `${n(zz.s)} mm`], ['Köşeler e', `Ø${n(zz.e)}`], [nt.locking ? 'Toplam yükseklik h' : 'Yükseklik m', `${n(zz.m)} mm${dimSrcText(zz)}`],
      ['Cep', nt.kind === 'square' ? `yandan yuva ${n(zz.s + 2 * fit)} × ${n(zz.m + 0.2)} mm, kavite tarafına açık` : `tabandan altıgen cep SW ${n(zz.s + 2 * fit)}; derinlik vida boyuna göre (uç somundan 1,5·P taşar)`],
      ['Vida boyu', 'somundan en az 1·P taşar, tabandan dışarı çıkmaz'],
    ];
    q('#tb-props').innerHTML = `
      <section class="tb-group"><h4>Gövde tarafı</h4><div class="chips">${bodyChoice(ev)}</div></section>
      <section class="tb-group"><h4>Somun</h4><div class="chips">${typeChips}</div></section>
      <section class="tb-group">
        <h4>Özellikler</h4>
        <table class="tb-table">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>
        ${dinNote(nt)}
        <button type="button" class="link-btn" data-view="screw">← Vida seçimine dön</button>
      </section>
      ${torqueSection(ev)}
      ${fitSection(ev)}`;
  }

  function renderStandoff() {
    const ev = evaluate(draft.screw, { ...draft.insert, type: 'standoff' }, draft.cornerMode ? draft.corner : null);
    const so = standoffById(draft.insert.standoff);
    const size = ev?.sel?.fastenInfo?.size || (draft.screw.size !== 'auto' ? draft.screw.size : 'M3');
    const z = so.sizes[size] || null;
    const shown = z ? size : Object.keys(so.sizes).slice(-1)[0];
    const zz = z || so.sizes[shown];
    const L = draft.insert.standoffLen && draft.insert.standoffLen !== 'auto' ? Number(draft.insert.standoffLen) : (ev?.sel?.params?.standoffHeight ?? zz.lengths[3]);
    const mat = resolveScrewMaterial(so, draft.insert.standoffMat, materials);
    q('#tb-figure').innerHTML = standoffFigure(so, zz, L, parseFloat(shown.replace(/^M/, '')));
    q('#tb-designation').textContent = `${shown} × ${n(L)} - SW ${n(zz.sw)} - ${so.ends === 'ff' ? 'D-D' : 'E-D'}${mat ? ' - ' + mat.tag : ''}`;
    const typeChips = standoffTypes.map((t) => `<button type="button" class="chip" data-sotype="${t.id}" aria-checked="${draft.insert.type === 'standoff' && draft.insert.standoff === t.id}">${esc(t.ends === 'ff' ? 'Dişi-dişi' : 'Erkek-dişi')}</button>`).join('');
    const matChips = (so.materials || []).map((id) => {
      const m = matById(id);
      const on = draft.insert.standoffMat === 'auto' || !draft.insert.standoffMat ? id === so.materials[0] : draft.insert.standoffMat === id;
      return m ? `<button type="button" class="chip" data-somat="${id}" aria-checked="${on}">${esc(m.tag)}</button>` : '';
    }).join('');
    const cur = ev?.sel?.params?.standoffHeight;
    const lenChips = zz.lengths.map((x) => `<button type="button" class="chip len ${cur !== undefined && Math.abs(cur - x) < 0.05 ? 'ok' : ''}" data-solen="${x}" aria-checked="${Number(draft.insert.standoffLen) === x}">${n(x)}</button>`).join('');
    const rows = [
      ['Tip', so.name], ['Boyut', `${shown}${z ? '' : ` (vida boyutu ${size} için aralayıcı yok)`}`], ['Anahtar ağzı', `SW ${n(zz.sw)}`],
      ...(so.ends === 'mf' ? [['Erkek diş', `${shown} × ${n(zz.male)} mm`], ['Dişi diş derinliği', `≈ ${n(Math.max(2.5, 0.65 * L))} mm (üreticiye göre)`]] : [['Dişi diş', 'boydan boya']]),
      ['Tabana bağlantı', so.ends === 'ff' ? 'alttan vida (üst vidayla aynı tip/malzeme)' : 'tabandan geçen erkek diş + altta ISO 4032 somun'],
      ['Gövde', 'boss yok; tabanda geçiş deliği'],
    ];
    q('#tb-props').innerHTML = `
      <section class="tb-group"><h4>Gövde tarafı</h4><div class="chips">${bodyChoice(ev)}</div></section>
      <section class="tb-group"><h4>Aralayıcı</h4><div class="chips">${typeChips}</div></section>
      <section class="tb-group"><h4>Malzeme</h4><div class="chips">${matChips}</div></section>
      <section class="tb-group">
        <h4>Boy = PCB altı yükseklik <span class="muted">(mm)</span></h4>
        <div class="chips">${lenChips}</div>
        <p class="muted small">${cur !== undefined ? `Şu an PCB altı ${n(cur)} mm. ` : ''}Seçilen boy uygulanınca PCB altı yükseklik bu boya ayarlanır.</p>
      </section>
      <section class="tb-group">
        <h4>Özellikler</h4>
        <table class="tb-table">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>
        <p class="muted small">Ölçüler üretici serisidir (M3 SW 5,5 Würth WA-SSTII; erkek diş 6 mm Würth/Ettinger); tedarikçiyle doğrulanmalı.</p>
        <button type="button" class="link-btn" data-view="screw">← Vida seçimine dön</button>
      </section>
      ${torqueSection(ev)}
      ${fitSection(ev)}`;
  }

  /** Sıkma torku bölümü: önerilen tork ve sınırlayan etkenler */
  function torqueSection(ev) {
    const tq = ev?.sel?.torque;
    const t = draft.group === 'corner' ? tq?.corner : tq?.lid || tq?.pcb;
    if (!t) return '';
    const row = (x) => `<tr class="${x.key === t.limit ? 'tq-lim' : ''}"><th>${esc(torqueLimitText(x.key))}</th><td>${n(Math.round(x.T * 100) / 100)} N·m</td></tr>`;
    const other = tq.lid && tq.pcb ? `<p class="muted small">PCB vidaları: ${n(tq.pcb.T)} N·m (${esc(torqueLimitText(tq.pcb.limit))})</p>` : '';
    return `<section class="tb-group">
        <h4>Sıkma torku</h4>
        <div class="tq-value"><strong>${n(t.T)} N·m</strong><span class="muted small"> · ön yük ≈ ${n(Math.round(t.preload))} N</span></div>
        <p class="small">Sınırlayan: <span class="t-accent">${esc(torqueLimitText(t.limit))}</span></p>
        <table class="tb-table tq-table">${t.limits.map(row).join('')}</table>
        ${other}
        <p class="muted small">VDI 2230 yaklaşımı; plastik gövdede ilk parçada deneyle doğrulanmalı.</p>
      </section>`;
  }

  function renderScrew() {
    const S = active();
    const corner = draft.group === 'corner';
    const t = typeById(S.type);
    const table = screwTable(fasteners, t);
    const screwBySize = (size) => table.find((x) => x.size === size) || null;
    const ev = evaluate(draft.screw, draft.insert, draft.cornerMode ? draft.corner : null);
    const info = (corner ? ev?.auto?.cornerInfo : ev?.auto?.fastenInfo) || null;
    const minHole = corner ? null : ev?.auto?.usedHoleMinD ?? null;
    const sizes = Object.keys(t.sizes);
    const fits = (size) => minHole === null || (screwBySize(size)?.min_pcb_hole ?? 99) <= minHole + 1e-6;
    const autoSize = (info && sizes.includes(info.size) ? info.size : null) || [...sizes].reverse().find(fits) || sizes[0];
    const effSize = S.size === 'auto' ? autoSize : S.size;
    const sz = t.sizes[effSize] || t.sizes[sizes[0]];
    const screw = screwBySize(effSize);
    // Boy durumları: otomatik boyun hesaplandığı tasarıma göre
    const lid = corner ? ev?.auto?.screws?.find((x) => x.role === 'corner')
      : ev?.auto?.screws?.find((x) => x.role === 'sandwich') || ev?.auto?.screws?.find((x) => x.role === 'pcb') || null;
    const autoL = lid?.length ?? null;
    const lenInfo = sz.lengths.map((L) => {
      if (!info || info.size !== effSize) return { L, status: 'na' };
      const eng = L - info.grip;
      if (eng < info.minEngage - 1e-9) return { L, status: 'short', eng };
      if (eng <= info.available - 0.3 + 1e-9) return { L, status: 'ok', eng };
      if (corner) return { L, status: 'long', eng };
      const need = Math.ceil((L - info.grip + 0.3 - info.floor + 0.8) * 10) / 10;
      return { L, status: ev.standoffAuto ? 'adapt' : 'long', eng, need };
    });
    if (S.length !== 'auto' && !sz.lengths.includes(Number(S.length))) S.length = 'auto';
    const selL = S.length === 'auto' ? autoL : Number(S.length);
    const figL = selL ?? sz.lengths[Math.floor(sz.lengths.length / 2)];

    const mat = resolveScrewMaterial(t, S.material, materials);
    const sunkHead = t.head === 'countersunk';
    // Kombi vida (ISO 10644): pul vidaya takılıdır, ayrı pul seçilemez; çizim, ölçü ve tasarım takılı pulu kullanır
    const cw = combiWasher(t, effSize);
    const wt = !sunkHead && !cw && S.washer !== 'none' ? washerById(S.washer) : null;
    const wz = cw ? cw.z : wt ? wt.sizes[washerSizeFor(effSize)] : null;
    const rec = resolveRecess(t, S.recess);
    const raise = t.raised ? sz.f || 0 : 0;
    q('#tb-figure').innerHTML = screwFigure(t, sz, effSize, screw ? screw.d : parseFloat(effSize.replace(/^[A-Z]+/, '')), figL, wz, rec);
    q('#tb-designation').textContent = designation(t, effSize, figL, rec) + (mat ? ` - ${mat.tag}` : '');
    const matChips = (t.materials || []).map((id) => {
      const m = matById(id);
      if (!m) return '';
      const on = S.material === 'auto' ? id === t.materials[0] : S.material === id;
      return `<button type="button" class="chip" data-mat="${id}" aria-checked="${on}" title="${esc(m.label)}">${esc(m.tag)}</button>`;
    }).join('');
    // Yıldız izi: tip H ve Z'ye izin veriyorsa seçilir (uç no. iki izde aynı; iz çapı m tabloya göre)
    const recs = recessesOf(t);
    const recChips = recs.length > 1 ? recs.map((r) => `<button type="button" class="chip" data-recess="${r}" aria-checked="${rec === r}" title="${esc(driveText(t, sz, r))}">${esc(RECESS_LABEL[r] || r)}</button>`).join('') : '';
    const noWasher = sunkHead || !!cw;
    const wChips = [`<button type="button" class="chip" data-wsel="none" aria-checked="${S.washer === 'none'}">Yok</button>`]
      .concat(washerTypes.map((w) => {
        const has = !!w.sizes[washerSizeFor(effSize)];
        const dis = noWasher || !has;
        return `<button type="button" class="chip" data-wsel="${w.id}" aria-checked="${S.washer === w.id}"${dis ? ` disabled title="${sunkHead ? 'Havşa başta pul kullanılmaz' : cw ? 'Kombi vidada pul vidaya takılıdır' : `${washerSizeFor(effSize)} boyutu yok`}"` : ''}>${esc(w.code)}</button>`;
      })).join('');
    const wMat = wt ? resolveWasherMaterial(wt, S.washerMaterial, mat, materials) : cw ? resolveWasherMaterial(cw.type, 'match', mat, materials) : null;

    const sizeChips = [`<button type="button" class="chip" data-size="auto" aria-checked="${S.size === 'auto'}">Otomatik <span class="chip-sub">${esc(autoSize)}</span></button>`]
      .concat(sizes.map((size) => `<button type="button" class="chip ${fits(size) ? '' : 'bad'}" data-size="${esc(size)}" aria-checked="${S.size === size}"` +
        ` ${fits(size) ? '' : `disabled title="Ø${n(minHole)} PCB deliğinden geçmez"`}>${esc(size)}${isPref(t.code, size) ? STAR : ''}</button>`)).join('');
    const stLabel = { ok: 'uygun', short: 'kısa', adapt: 'uyarlanır', long: 'uzun', na: '' };
    const lenChips = [`<button type="button" class="chip" data-len="auto" aria-checked="${S.length === 'auto'}">Otomatik <span class="chip-sub">${autoL ? n(autoL) + ' mm' : '–'}</span></button>`]
      .concat(lenInfo.map((li) => `<button type="button" class="chip len ${li.status}" data-len="${li.L}" aria-checked="${String(S.length) === String(li.L)}"` +
        ` title="${esc(li.status === 'na' ? '' : `${stLabel[li.status]}${li.eng === undefined ? '' : li.eng <= 0 ? " · standoff'a ulaşmıyor" : ` · ${n(li.eng)} mm tutunur`}${li.need ? ` · PCB altı ${n(li.need)} mm olur` : ''}${isPref(t.code, effSize, li.L) ? ' · tercihli' : ''}`)}">${n(li.L)}${isPref(t.code, effSize, li.L) ? STAR : ''}</button>`)).join('');

    const selInfo = lenInfo.find((li) => li.L === selL);
    let lenNote = '';
    if (!ev) lenNote = 'Kart yüklenince her boyun bu karttaki tutunması gösterilir.';
    else if (selInfo && selInfo.status === 'ok') lenNote = `<span class="t-ok">✓ Uygun:</span> ${n(selInfo.eng)} mm tutunur (en az ${n(info.minEngage)} mm).`;
    else if (selInfo && selInfo.status === 'short') {
      lenNote = selInfo.eng <= 0
        ? `<span class="t-warn">Kısa:</span> standoff'a ulaşmıyor; kapak + kart ${n(info.grip)} mm, en az ${n(info.grip + info.minEngage)} mm boy gerekir.`
        : `<span class="t-warn">Kısa:</span> yalnızca ${n(selInfo.eng)} mm tutunur (en az ${n(info.minEngage)} mm).`;
    } else if (selInfo && selInfo.status === 'adapt') lenNote = `<span class="t-accent">Uyarlanır:</span> PCB altı yükseklik ${n(selInfo.need)} mm olur, muhafaza yükselir.`;
    else if (selInfo && selInfo.status === 'long') lenNote = '<span class="t-warn">Uzun:</span> PCB altı yüksekliği elle girildiği için delik bu vidaya yetmez.';

    const tapping = isTapping(t);
    const method = info?.method || (tapping ? 'self_tap' : 'insert');
    const st0 = ev?.sel?.standoffs?.[0];
    const bodySide = tapping ? (screw ? `ön delik Ø${n(screw.selftap_pilot)} (diş vidayla açılır)` : '–')
      : st0 ? `${METHOD_LABEL[ev.sel.fasteningMethod] || ''}${st0.insert ? ` · ${st0.insert.kind === 'helicoil' ? 'Helicoil ' + st0.insert.id : st0.insert.id}` : ''} · delik Ø${n(st0.holeD)}`
        : METHOD_LABEL[method];
    const sunk = t.head === 'countersunk';
    const driveLabel = t.drive_kind === 'cross' ? (rec === 'Z' ? 'Yıldız (Pozidriv, Z)' : 'Yıldız (Phillips, H)') : DRIVE_LABEL[t.drive_kind] || '';
    const rows = [
      ['Standart', `${t.code} · ${t.name}`],
      ...dinRows(t),
      ['Tahrik', `${driveLabel} · ${driveText(t, sz, rec)}`],
      ['Baş', `Ø${n(sz.dk_actual || sz.dk)} × ${n(sz.k)} mm${dimSrcText(sz)}${sunk ? ` · 90° ${raise ? 'bombeli havşa' : 'havşa'}${sz.dk_actual ? ` (teorik Ø${n(sz.dk)})` : ''}` : ''}${sz.v ? ` · silindir ${n(sz.v)} + bombe R${n(sz.rf)}` : ''}`],
      ...(raise ? [['Bombe', `f ${n(raise)} mm${sz.rf ? ` (R ≈ ${n(sz.rf)})` : ''}; yüzeyden çıkar`]] : []),
      ...(cw ? [['Takılı pul', `${cw.type.code} tip ${cw.z.form}: Ø${n(cw.z.d1)}/Ø${n(cw.z.d2)} × ${n(cw.z.s)} mm${wMat ? ` · ${wMat.tag}` : ''} (kaybolmaz)`]] : []),
      ['Diş', tapping ? `${effSize} sac vidası dişi, adım ${n(sz.P)} (ISO 1478)` : `${effSize} × ${n(sz.P)} (kaba)`],
      ['Kapak deliği', screw ? `Ø${n(screw.clearance)}${sunk ? ` + havşa Ø${n(sz.dk + 0.3)}` : ''}` : '–'],
      ['Gövde tarafı', bodySide],
      ['Boy ölçüsü', t.length_includes_head ? (raise ? 'başı da kapsar (havşa üst düzleminden; bombe dahil değil)' : 'başı da kapsar (havşa üst yüzünden)')
        : cw ? 'baş altından uca; pul kalınlığı boya eklenmez (pul boyun içindedir)' : 'baş altından uca'],
    ];
    const alt = t.withdrawn ? types.find((x) => x.code === t.withdrawn) : null;
    const groupRow = draft.cornerMode ? `<section class="tb-group">
        <h4>Vida grubu</h4>
        <div class="chips">
          <button type="button" class="chip" data-group-sel="pcb" aria-checked="${!corner}">PCB vidaları</button>
          <button type="button" class="chip" data-group-sel="corner" aria-checked="${corner}">Köşe (kapak) vidaları</button>
        </div>
        <p class="muted small">${corner ? 'Kapak 4 köşedeki boss\'lara bu vidayla bağlanır; boy kapak kalınlığına göre.' : 'Köşe vidalı kapakta PCB vidaları yalnızca kartı tutar (baş PCB üstünde).'}</p>
      </section>` : '';
    const seatRow = `<section class="tb-group">
        <h4>Baş yerleşimi</h4>
        <div class="chips">
          <button type="button" class="chip" data-seat="surface" aria-checked="${(S.headSeat || 'surface') === 'surface'}">Yüzeyde</button>
          <button type="button" class="chip" data-seat="counterbore" aria-checked="${S.headSeat === 'counterbore'}"${sunk ? ' disabled title="Havşa başta havşa açılır"' : ''}>Gömme (oyuk)</button>
        </div>
        <p class="muted small">${sunk ? (raise ? `Havşa kenarı kapakla aynı hizada, bombe ${n(raise)} mm yukarıda kalır.` : 'Havşa başlı vida kapakla aynı hizada biter.')
          : S.headSeat === 'counterbore' ? `Kapakta Ø${n(Math.max((sz.dk_actual || sz.dk) + 1, wz ? wz.d2 + 0.6 : 0))} oyuk, derinlik ${n(sz.k + (wz ? wz.s : 0) + 0.3)} mm; gerekirse kapak altına yastık eklenir.${corner ? '' : ' Yalnızca kapak vidalarına uygulanır.'}`
            : 'Baş kapak yüzeyinin üstünde kalır.'}</p>
      </section>`;
    q('#tb-props').innerHTML = `
      ${groupRow}
      <section class="tb-group">
        <h4>Boyut</h4>
        <div class="chips">${sizeChips}</div>
        ${minHole !== null ? `<p class="muted small">En küçük montaj deliği Ø${n(minHole)} mm</p>` : ''}
      </section>
      <section class="tb-group">
        <h4>Boy <span class="muted">(mm)</span></h4>
        <div class="chips">${lenChips}</div>
        <p class="small tb-len-note">${lenNote}</p>
        ${ev ? '<div class="tb-legend"><span class="t-ok">uygun</span><span class="t-warn">kısa</span><span class="t-accent">standoff uyarlanır</span></div>' : ''}
      </section>
      <section class="tb-group">
        <h4>Malzeme / kaplama</h4>
        <div class="chips">${matChips}</div>
        ${mat ? `<p class="muted small">${esc(mat.label)}${mat.magnetic ? ' · manyetik' : ' · manyetik değil'}${mat.conductive ? '' : ' · yalıtkan'}</p>` : ''}
      </section>
      ${recChips ? `<section class="tb-group">
        <h4>Yıldız izi</h4>
        <div class="chips">${recChips}</div>
        <p class="muted small">${rec === 'Z' ? 'Pozidriv izi PZ uçla sıkılır; PH uç kayar ve izi bozar.' : 'Phillips izi PH uçla sıkılır.'} Uç no. iki izde aynıdır (${esc(driveText(t, sz, rec))}).</p>
      </section>` : ''}
      <section class="tb-group">
        <h4>Baş altı pulu</h4>
        <div class="chips">${wChips}</div>
        ${wt && wz ? `<p class="muted small">${esc(wt.name)} ${esc(washerSizeFor(effSize))}: Ø${n(wz.d1)}/Ø${n(wz.d2)} × ${n(wz.s)} mm${wMat ? ` · ${esc(wMat.tag)}` : ''}
          ${wt.materials.includes('pa66') ? ` · <button type="button" class="link-btn" data-wmat="${S.washerMaterial === 'pa66' ? 'match' : 'pa66'}">${S.washerMaterial === 'pa66' ? 'vidaya uygun malzeme' : 'PA66 yalıtım pulu yap'}</button>` : ''}
          · <button type="button" class="link-btn" data-washer="${wt.id}">ayrıntı →</button></p>`
          : cw ? `<p class="muted small">Kombi vidada ${esc(cw.type.code)} tip ${esc(cw.z.form)} düz pul vidaya takılıdır (Ø${n(cw.z.d2)} × ${n(cw.z.s)} mm${wMat ? `, ${esc(wMat.tag)}` : ''}); ayrıca pul seçilmez.</p>`
            : sunkHead ? '<p class="muted small">Havşa başlı vidada baş altı pulu kullanılmaz.</p>' : ''}
      </section>
      ${seatRow}
      ${torqueSection(ev)}
      <section class="tb-group">
        <h4>Özellikler</h4>
        <table class="tb-table">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>
        ${dinNote(t)}
        ${t.note ? `<p class="muted small">${esc(t.note)}</p>` : ''}
        ${alt ? `<p class="small"><span class="t-warn">Geri çekilmiş standart:</span> yeni tasarımda ${esc(alt.code)} önerilir; stok parçalar çoğu kez hâlâ ${esc(t.code)} ölçüsündedir. <button type="button" class="link-btn" data-tswitch="${alt.id}">${esc(alt.code)} seç →</button></p>` : ''}
        ${!tapping ? '<button type="button" class="link-btn" data-view="insert">Gövde tarafını (burç) seç →</button>' : ''}
      </section>
      ${fitSection(ev)}`;
  }

  function renderWasher() {
    const S = active();
    const w = washerById(draft.washerView) || washerTypes[0];
    const t = typeById(S.type);
    const ev = evaluate(draft.screw, draft.insert, draft.cornerMode ? draft.corner : null);
    const size = washerSizeFor(ev?.sel?.fastenInfo?.size || (S.size !== 'auto' ? S.size : 'M3'));
    const sizes = Object.keys(w.sizes);
    const z = w.sizes[size] || w.sizes[sizes[sizes.length - 1]];
    const shownSize = w.sizes[size] ? size : sizes[sizes.length - 1];
    const mat = resolveWasherMaterial(w, S.washerMaterial, resolveScrewMaterial(t, S.material, materials), materials);
    q('#tb-figure').innerHTML = washerFigure(w, z);
    q('#tb-designation').textContent = `${w.code} - ${shownSize.replace(/^M/, '')}${mat ? ' - ' + mat.tag : ''}`;
    const inUse = S.washer === w.id;
    const sunk = t.head === 'countersunk';
    const combi = !!t.combi; // kombi vidada pul vidaya takılıdır
    const rows = [
      ['Standart', `${w.code} · ${w.name}`],
      ...dinRows(w),
      ['Boyut', `${shownSize}${w.sizes[size] ? '' : ` (vida boyutu ${size} bu seride yok)`}`],
      ['İç çap d1', `Ø${n(z.d1)}`], ['Dış çap d2', `Ø${n(z.d2)}`], ['Kalınlık s', `${n(z.s)} mm`],
      ...(z.teeth ? [['Diş sayısı', `${z.teeth}`]] : []),
      ...(z.b ? [['Kesit genişliği b', `${n(z.b)} mm`]] : []),
      ['Boy hesabı', `vida boyuna +${n(z.s)} mm eklenir`],
    ];
    const notes = {
      flat: w.id === 'iso7093' ? 'Geniş oturma yüzeyi: plastik kapakta baş baskısını düşürür, daha yüksek sıkma torkuna izin verir.'
        : w.id === 'iso7092' ? 'Küçük seri: silindir ve imbus başlar ile dar PCB pedleri için.' : 'Genel amaçlı düz pul.',
      serrated: 'Tırtıllar boya/eloksali delerek topraklama teması sağlar. DIN 6798 geri çekilmiştir; titreşimde kilitleme için güvenilmez.',
      spring: 'DIN 127 geri çekilmiştir; VDI 2230\'a göre gevşemeyi önlemez. Kilit için sıvı vida sabitleyici önerilir.',
    };
    q('#tb-props').innerHTML = `
      <section class="tb-group">
        <h4>Kullanım</h4>
        <div class="chips">
          <button type="button" class="chip" data-wsel="${w.id}" aria-checked="${inUse}"${sunk || combi || !w.sizes[size] ? ' disabled' : ''}>Bu pulu kullan</button>
          <button type="button" class="chip" data-wsel="none" aria-checked="${S.washer === 'none'}">Pul yok</button>
        </div>
        ${sunk ? '<p class="small"><span class="t-warn">Havşa başlı vida seçili:</span> baş altı pulu kullanılmaz.</p>'
          : combi ? `<p class="small"><span class="t-warn">Kombi vida seçili:</span> ${esc(t.code)} vidasında düz pul vidaya takılıdır; ayrıca pul kullanılmaz.</p>` : ''}
      </section>
      ${w.materials.includes('pa66') ? `<section class="tb-group">
        <h4>Malzeme</h4>
        <div class="chips">
          <button type="button" class="chip" data-wmat="match" aria-checked="${S.washerMaterial !== 'pa66'}">Vidaya uygun${mat && S.washerMaterial !== 'pa66' ? ` <span class="chip-sub">${esc(mat.tag)}</span>` : ''}</button>
          <button type="button" class="chip" data-wmat="pa66" aria-checked="${S.washerMaterial === 'pa66'}">PA66 yalıtım</button>
        </div>
      </section>` : ''}
      <section class="tb-group">
        <h4>Özellikler</h4>
        <table class="tb-table">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>
        <p class="muted small">${esc(notes[w.kind] || '')}</p>
        ${dinNote(w)}
        <button type="button" class="link-btn" data-view="screw">← Vida seçimine dön</button>
      </section>
      ${torqueSection(ev)}`;
  }

  /** "Bu tasarımda" bölümü: seçimle oluşacak tasarımın özeti ve bağlantı uyarıları */
  function fitSection(ev) {
    const sel = ev?.sel;
    if (!sel || !sel.outer) return '';
    const issues = (sel.checks || []).filter((c) => c.cat === 'baglanti' && (c.level === 'error' || c.level === 'warn')).slice(0, 4);
    const st0 = sel.standoffs?.[0];
    const fi = sel.fastenInfo;
    const rows = [
      ['PCB altı yükseklik', `${n(sel.params.standoffHeight)} mm${Math.abs(sel.params.standoffHeight - ev.standoffNow) > 1e-6 ? ` <span class="muted">(şu an ${n(ev.standoffNow)})</span>` : ''}`],
      ['Muhafaza dış ölçü', `${n(sel.outer.L)} × ${n(sel.outer.W)} × ${n(sel.outer.H)} mm`],
      st0 ? ['Standoff', `Ø${n(st0.od)} · delik Ø${n(st0.holeD)} × ${n(st0.depth)} mm`] : null,
      fi && sel.screws[0] ? ['Vida tutunması', `${n(sel.screws.find((x) => x.lid)?.engagement ?? sel.screws[0].engagement)} mm (en az ${n(fi.minEngage)})`] : null,
      ['Vida sayısı', `${sel.screws.length} (${sel.screws.filter((x) => x.lid).length} kapak + PCB)`],
    ].filter(Boolean);
    return `<section class="tb-group">
        <h4>Bu tasarımda</h4>
        <table class="tb-table">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${b}</td></tr>`).join('')}</table>
        ${issues.length ? `<ul class="notes">${issues.map((c) => `<li class="note ${c.level}"><span>${esc(c.text)}</span></li>`).join('')}</ul>` : '<p class="small"><span class="t-ok">✓</span> Bağlantı kontrollerinde sorun yok.</p>'}
      </section>`;
  }

  function renderInsert() {
    const ev = evaluate(draft.screw, draft.insert, draft.cornerMode ? draft.corner : null);
    const sel = ev?.sel;
    const st0 = sel?.standoffs?.[0] || null;
    const method = sel?.fasteningMethod || null;
    const screwT = typeById(draft.screw.type);
    const tapping = isTapping(screwT);
    const effType = draft.insert.type === 'auto' ? (sel?.insertType ? insertById(sel.insertType.id) : null)
      : draft.insert.type === 'none' ? null : insertById(draft.insert.type);
    const size = sel?.fastenInfo?.size || (draft.screw.size !== 'auto' ? draft.screw.size : 'M3');
    const zs = effType?.sizes[size] || null;
    const screwRow = (fasteners.screws || []).find((x) => x.size === size) || null;

    // Gövde tarafı seçimi
    const choice = bodyChoice(ev);

    // Varyant (boy) seçimi ve durumları
    const fi = sel?.fastenInfo || null;
    const helicoilD = ev?.helicoilD || 2;
    let variantChips = '';
    let note = '';
    if (zs) {
      const avail = fi ? fi.available : null;
      const floor = fi ? fi.floor : 0;
      const status = (v) => {
        if (avail === null) return { status: 'na' };
        const req = effType.kind === 'helicoil' ? v.L + 3.5 * zs.P + 0.5 : v.L + 0.5;
        if (req <= avail + 1e-9) return { status: 'ok', req };
        const need = Math.ceil((req - floor + 0.8) * 10) / 10;
        return { status: ev.standoffAuto ? 'adapt' : 'long', req, need };
      };
      const autoV = st0?.insert?.id || null;
      variantChips = [`<button type="button" class="chip" data-variant="auto" aria-checked="${draft.insert.variant === 'auto'}">Otomatik <span class="chip-sub">${esc(autoV ? (effType.kind === 'helicoil' ? autoV.replace('.', ',') : autoV.replace(/^RX-/, '')) : '–')}</span></button>`]
        .concat(zs.variants.map((v) => {
          const s = status(v);
          const rec = effType.kind === 'helicoil' && v.id === `${helicoilD}d`;
          const label = effType.kind === 'helicoil' ? `${v.id.replace('.', ',')} · ${n(v.L)}` : `${n(v.L)}${v.short ? ' kısa' : ''}`;
          const title = s.status === 'ok' ? `uygun · delik ${n(s.req)} mm` : s.status === 'adapt' ? `PCB altı ${n(s.need)} mm olur` : s.status === 'long' ? 'delik derinliği yetmez' : '';
          return `<button type="button" class="chip len ${s.status}${rec ? ' rec' : ''}" data-variant="${esc(v.id)}" aria-checked="${draft.insert.variant === v.id}" title="${esc(title + (rec ? ' · bu malzeme için önerilen' : ''))}">${esc(label)}${rec ? ' ★' : ''}</button>`;
        })).join('');
      if (effType.kind === 'helicoil') note = `★ ${ev ? 'Bu malzeme için' : 'Önerilen'} ${n(helicoilD)}·d. Vida, burcun tamamını kavramalı.`;
    }
    if (draft.insert.variant !== 'auto' && zs && !zs.variants.some((v) => v.id === draft.insert.variant)) draft.insert.variant = 'auto';

    // Ağaçta etkin burcu işaretle (Otomatik seçiliyken kuralın verdiği burç)
    if (effType) {
      const el = q(`[data-insert="${effType.id}"]`);
      if (el) { el.setAttribute('aria-current', 'true'); el.scrollIntoView({ block: 'nearest' }); }
    }
    // Çizim ve tanım
    const v = zs ? (zs.variants.find((x) => x.id === (draft.insert.variant !== 'auto' ? draft.insert.variant : st0?.insert?.id)) || zs.variants[zs.variants.length - 1]) : null;
    const d = screwRow ? screwRow.d : parseFloat(size.replace(/^[A-Z]+/, '')) || 3;
    const od = st0?.od || (v ? (v.d1 || zs.dhc || d) + 4 : d + 4);
    const kind = tapping ? 'self_tap' : effType ? effType.kind : 'tapped';
    const holeD = kind === 'heatset' && v ? v.hole : kind === 'helicoil' && zs ? zs.drill : st0?.holeD || (screwRow ? screwRow.tap_drill : d * 0.8);
    const depth = st0?.depth || (v ? v.L + (kind === 'helicoil' ? 3.5 * zs.P + 0.5 : 0.5) : 2 * d + 0.5);
    q('#tb-figure').innerHTML = insertFigure(kind, {
      od, holeD, depth, d, P: zs?.P || (screwT.sizes[size]?.P ?? 0.5), L: v ? v.L : null, d1: v?.d1, d2: v?.d2, dhc: zs?.dhc,
      csk: kind === 'helicoil' && zs ? zs.dhc + 0.1 : null,
    });
    q('#tb-designation').textContent = kind === 'heatset' && v ? `ruthex ${v.id}`
      : kind === 'helicoil' && v ? `HELICOIL Plus ${size} × ${v.id.replace('.', ',')} (${n(v.L)}) · DIN 8140`
        : kind === 'self_tap' ? `Sac vidası ön deliği Ø${n(holeD)}` : `${size} kılavuz · matkap Ø${n(holeD)}`;

    let rows;
    if (kind === 'heatset' && v) {
      rows = [['Seri', `${effType.code} · ${effType.material}`], ['Dış çap', `Ø${n(v.d1)} (alt Ø${n(v.d2)})`], ['Boy', `${n(v.L)} mm`],
        ['Delik', `Ø${n(v.hole)} kör delik`], ['En az et', `${n(v.wall)} mm → boss ≥ Ø${n(v.d1 + 2 * v.wall)}`],
        ['Montaj', 'Havya ucu ile dik bastır (baskı sıcaklığı +10 °C), yüzeyle aynı hizada bitir']];
    } else if (kind === 'helicoil' && v) {
      rows = [['Standart', `${effType.standard} · ${effType.code} Free Running`], ['Malzeme', effType.material], ['Boy', `${v.id.replace('.', ',')} = ${n(v.L)} mm`],
        ['Matkap', `Ø${n(zs.drill)}`], ['Kılavuz', `${size} STI (Helicoil), yuva dişi ≥ Ø${n(zs.dhc)}`], ['Havşa', `90° Ø${n(zs.dhc + 0.1)}`],
        ['Montaj', 'Montaj aletiyle 0,25–0,5·P içeri; tang kırıcı ile tang kırılır']];
    } else if (kind === 'self_tap') {
      rows = [['Vida', `${screwT.code} sac vidası`], ['Gövde', `Ø${n(holeD)} ön delik; diş vidayla açılır`]];
    } else {
      rows = [['Diş', `${size} metrik, doğrudan gövdeye`], ['Matkap', `Ø${n(holeD)}`], ['Not', 'Metalde ve sert plastikte uygundur; baskıda ve PTFE\'de aşınır']];
    }
    q('#tb-props').innerHTML = `
      <section class="tb-group">
        <h4>Gövde tarafı</h4>
        <div class="chips">${choice}</div>
        ${tapping ? '<p class="small"><span class="t-warn">Sac vidası seçili:</span> gövdede burç kullanılmaz, vida dişini kendisi açar.</p>'
          : method ? `<p class="muted small">Şu an: ${esc(METHOD_LABEL[method] || '')} · vida boyutu ${esc(size)}</p>` : ''}
      </section>
      ${zs ? `<section class="tb-group">
        <h4>Boy <span class="muted">(mm)</span></h4>
        <div class="chips">${variantChips}</div>
        ${note ? `<p class="small muted">${note}</p>` : ''}
        ${ev ? '<div class="tb-legend"><span class="t-ok">uygun</span><span class="t-accent">standoff uyarlanır</span></div>' : ''}
      </section>` : ''}
      <section class="tb-group">
        <h4>Özellikler</h4>
        <table class="tb-table">${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>
        <button type="button" class="link-btn" data-view="screw">← Vida seçimine dön</button>
      </section>
      ${fitSection(ev)}`;
  }

  q('#tb-search').addEventListener('input', (e) => { search = e.target.value; renderTree(); });
  q('#tb-search').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); q('#tb-tree-items .tb-item')?.click(); }
    if (e.key === 'Escape' && search) { e.preventDefault(); e.stopPropagation(); e.target.value = ''; search = ''; renderTree(); }
  });
  q('#tb-tree').addEventListener('click', (e) => {
    const grp = e.target.closest('[data-group]');
    if (grp) {
      const id = grp.dataset.group;
      if (closedGroups.has(id)) closedGroups.delete(id); else closedGroups.add(id);
      renderTree();
      return;
    }
    const pnl = e.target.closest('[data-panel]');
    if (pnl) { setPanelView(pnl.dataset.panel); render(); return; }
    const nutEl = e.target.closest('[data-nut]');
    if (nutEl) { draft.insert = { ...draft.insert, type: 'nut', nut: nutEl.dataset.nut }; draft.view = 'nut'; render(); return; }
    const soEl = e.target.closest('[data-standoff]');
    if (soEl) { draft.insert = { ...draft.insert, type: 'standoff', standoff: soEl.dataset.standoff }; draft.view = 'standoff'; render(); return; }
    const wsh = e.target.closest('[data-washer]');
    if (wsh) { draft.washerView = wsh.dataset.washer; draft.view = 'washer'; render(); return; }
    const ins = e.target.closest('[data-insert]');
    if (ins) {
      if (draft.insert.type !== ins.dataset.insert) draft.insert = { type: ins.dataset.insert, variant: 'auto' };
      draft.view = 'insert';
      render();
      return;
    }
    const item = e.target.closest('[data-type]');
    if (!item) return;
    if (item.dataset.type === active().type && draft.view === 'screw') return;
    if (draft.group === 'corner') draft.corner = normalize({ ...draft.corner, type: item.dataset.type });
    else draft.screw = normalize({ ...draft.screw, type: item.dataset.type });
    draft.view = 'screw';
    render();
  });
  q('#tb-props').addEventListener('click', (e) => {
    const view = e.target.closest('[data-view]');
    if (view) { draft.view = view.dataset.view; render(); return; }
    // Panel elemanları: boyut, yüz, ekle, kaldır
    const psize = e.target.closest('[data-psize]');
    if (psize) { draft.panelView.size = psize.dataset.psize; render(); return; }
    const pface = e.target.closest('[data-pface]');
    if (pface) { draft.panelView.face = pface.dataset.pface; render(); return; }
    const padd = e.target.closest('[data-padd]');
    if (padd) {
      const pv = draft.panelView;
      const t = panelById(pv.type);
      const single = ['lightpipe', 'foot'].includes(t.kind);
      const ex = single ? draft.panel.find(sameSlot(t)) : null;
      if (ex) { ex.type = t.id; ex.size = pv.size; }
      else {
        draft.panel.push({
          uid: newUid(), type: t.id, size: pv.size, face: pv.face === 'auto' ? null : pv.face, u: null, v: null,
          custom: t.kind === 'custom' ? { ...pv.custom } : undefined,
        });
      }
      render();
      return;
    }
    const prem = e.target.closest('[data-prem]');
    if (prem) { draft.panel = draft.panel.filter((x) => x.uid !== prem.dataset.prem); render(); return; }
    const wlink = e.target.closest('[data-washer]');
    if (wlink) { draft.washerView = wlink.dataset.washer; draft.view = 'washer'; render(); return; }
    const wmat = e.target.closest('[data-wmat]');
    if (wmat) { active().washerMaterial = wmat.dataset.wmat; render(); return; }
    const grp = e.target.closest('[data-group-sel]');
    if (grp) { draft.group = grp.dataset.groupSel; render(); return; }
    const seat = e.target.closest('[data-seat]');
    if (seat && !seat.disabled) { active().headSeat = seat.dataset.seat; render(); return; }
    // Yıldız izi (H / Z) ve geri çekilmiş standarttan yerine gelen tipe geçiş
    const recEl = e.target.closest('[data-recess]');
    if (recEl) { active().recess = recEl.dataset.recess; render(); return; }
    const tsw = e.target.closest('[data-tswitch]');
    if (tsw) {
      if (draft.group === 'corner') draft.corner = normalize({ ...draft.corner, type: tsw.dataset.tswitch });
      else draft.screw = normalize({ ...draft.screw, type: tsw.dataset.tswitch });
      render();
      q('.tb-item[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    const chip = e.target.closest('[data-size],[data-len],[data-itype],[data-variant],[data-mat],[data-wsel],[data-nut],[data-sotype],[data-somat],[data-solen]');
    if (!chip || chip.disabled) return;
    if (chip.dataset.size) { active().size = chip.dataset.size; active().length = 'auto'; }
    if (chip.dataset.len) active().length = chip.dataset.len === 'auto' ? 'auto' : Number(chip.dataset.len);
    if (chip.dataset.itype) {
      draft.insert = { ...draft.insert, type: chip.dataset.itype, variant: 'auto' };
      draft.view = chip.dataset.itype === 'nut' ? 'nut' : chip.dataset.itype === 'standoff' ? 'standoff' : 'insert';
    }
    if (chip.dataset.nut) { draft.insert = { ...draft.insert, type: 'nut', nut: chip.dataset.nut }; draft.view = 'nut'; }
    if (chip.dataset.sotype) { draft.insert = { ...draft.insert, type: 'standoff', standoff: chip.dataset.sotype }; draft.view = 'standoff'; }
    if (chip.dataset.somat) draft.insert = { ...draft.insert, type: 'standoff', standoffMat: chip.dataset.somat };
    if (chip.dataset.solen) draft.insert = { ...draft.insert, type: 'standoff', standoffLen: Number(chip.dataset.solen) };
    if (chip.dataset.variant) draft.insert.variant = chip.dataset.variant;
    if (chip.dataset.mat) active().material = chip.dataset.mat;
    if (chip.dataset.wsel) { active().washer = chip.dataset.wsel; if (chip.dataset.wsel !== 'none') draft.washerView = chip.dataset.wsel; }
    render();
  });
  // Özel delik ölçüleri: odak kaybolmasın diye değer değişince (blur/Enter) yeniden çizilir
  q('#tb-props').addEventListener('change', (e) => {
    const inp = e.target.closest('[data-pcf]');
    if (!inp || !draft.panelView?.custom) return;
    const v = Number(String(inp.value).trim().replace(',', '.'));
    if (Number.isFinite(v) && v >= 0) draft.panelView.custom[inp.dataset.pcf] = v;
    render();
  });
  q('#tb-apply').addEventListener('click', () => {
    onApply({ ...draft.screw }, { ...draft.insert }, draft.cornerMode ? { ...draft.corner } : undefined, draft.panel.map((x) => ({ ...x })));
    dialog.close();
  });
  q('#tb-cancel').addEventListener('click', () => dialog.close());

  return { open, types, typeById, insertTypes };
}

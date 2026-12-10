/*
 * Teknik resim.
 * CAD işçisinin gizli çizgi kaldırmalı (HLR) izdüşümlerinden A4 yatay SVG paftaları üretir
 * (gövde + kapak + montaj; ctx.review verilirse DFM İnceleme Raporu paftaları) ve isteğe bağlı olarak
 * PDF'e çevirir (jsPDF + svg2pdf.js, Türkçe için DejaVu Sans).
 * Koordinatlar gövdenin dış köşesine (0, 0, 0) göredir; tüm ölçüler mm.
 */

import { matchPreferred as matchPref } from './bom.js';
import { assemblyLift, assemblyMove } from './assembly.js';
import { insertNote } from './insertpath.js';
import { glandNote } from './ipport.js';
import { textWidth, wrapToWidth, fitLine, FONT_DESCENT } from './textwidth.js';
import { ipStatus } from './checklist.js';

const JSPDF_URL ='https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js';
const SVG2PDF_URL = 'https://cdn.jsdelivr.net/npm/svg2pdf.js@2.9.0/dist/svg2pdf.umd.min.js';
const FONT_REG_URL = 'https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSans.ttf';
const FONT_BOLD_URL = 'https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSans-Bold.ttf';
const FONT = 'DejaVu Sans';
// Önizlemede DejaVu kurulu değilse benzer bir sans-serif'e düşer; PDF'te gömülü DejaVu kullanılır
const FONT_STACK = `'DejaVu Sans', 'Segoe UI', Arial, Helvetica, sans-serif`;

const W = 297;
const H = 210;
const SCALES = [2, 1, 0.5, 0.2, 0.1];
const scaleText = (s) => (s >= 1 ? `${s}:1` : `1:${Math.round(1 / s)}`);
const nf1 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const d1 = (v) => nf1.format(Math.round(v * 10) / 10);
const d2 = (v) => nf2.format(Math.round(v * 100) / 100);
const r3 = (v) => Math.round(v * 1000) / 1000;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const STROKE_VISIBLE = 0.35;
const STROKE_THIN = 0.18;

/* ---------- SVG yol ayrıştırma ve dönüştürme ---------- */

const ARGC = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

function parsePath(d) {
  const tokens = d.match(/[MLHVCSQTAZmlhvcsqtaz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  const segs = [];
  let cmd = null;
  let buf = [];
  for (const t of tokens) {
    if (/[a-z]/i.test(t)) {
      cmd = t.toUpperCase();
      buf = [];
      if (cmd === 'Z') segs.push({ c: 'Z', a: [] });
      continue;
    }
    if (!cmd || cmd === 'Z') continue;
    buf.push(Number(t));
    if (buf.length === ARGC[cmd]) {
      segs.push({ c: cmd, a: buf });
      buf = [];
      if (cmd === 'M') cmd = 'L'; // M'den sonraki örtük koordinatlar çizgidir
    }
  }
  return segs;
}

function segsBox(list, box) {
  for (const segs of list) {
    for (const { c, a } of segs) {
      if (c === 'Z' || c === 'H' || c === 'V') continue;
      const x = a[a.length - 2];
      const y = a[a.length - 1];
      if (x < box.x0) box.x0 = x;
      if (x > box.x1) box.x1 = x;
      if (y < box.y0) box.y0 = y;
      if (y > box.y1) box.y1 = y;
    }
  }
  return box;
}

function mapSegs(segs, tf) {
  const X = (x) => r3(tf.ox + tf.s * (x - tf.x0));
  const Y = (y) => r3(tf.oy + tf.s * (y - tf.y0));
  return segs.map(({ c, a }) => {
    switch (c) {
      case 'M': case 'L': case 'T': return `${c}${X(a[0])} ${Y(a[1])}`;
      case 'H': return `H${X(a[0])}`;
      case 'V': return `V${Y(a[0])}`;
      case 'C': return `C${X(a[0])} ${Y(a[1])} ${X(a[2])} ${Y(a[3])} ${X(a[4])} ${Y(a[5])}`;
      case 'S': case 'Q': return `${c}${X(a[0])} ${Y(a[1])} ${X(a[2])} ${Y(a[3])}`;
      case 'A': return `A${r3(a[0] * tf.s)} ${r3(a[1] * tf.s)} ${a[2]} ${a[3]} ${a[4]} ${X(a[5])} ${Y(a[6])}`;
      default: return 'Z';
    }
  }).join('');
}

/* ---------- Görünüşler ---------- */

// Dünya noktası → görünüşün 2B SVG koordinatı (y aşağı). cad-worker'daki kameralarla aynı.
const VIEW_UV = {
  top: (p) => [p[0], -p[1]],
  bottom: (p) => [p[0], p[1]],
  front: (p) => [p[0], -p[2]],
  back: (p) => [-p[0], -p[2]],
  right: (p) => [p[1], -p[2]],
  left: (p) => [-p[1], -p[2]],
  // cad-worker iso kamerası: yön (1, −1, 1), kağıtta sağ (1, 1, 0)/√2, yukarı (−1, 1, 2)/√6
  iso: (p) => [(p[0] + p[1]) / Math.SQRT2, -(-p[0] + p[1] + 2 * p[2]) / Math.sqrt(6)],
};
const VIEW_LABEL = {
  top: 'ÜST GÖRÜNÜŞ', bottom: 'ALT GÖRÜNÜŞ', front: 'ÖN GÖRÜNÜŞ (−Y)',
  back: 'ARKA GÖRÜNÜŞ (+Y)', right: 'SAĞ GÖRÜNÜŞ (+X)', left: 'SOL GÖRÜNÜŞ (−X)',
};
const SIDE_VIEW = { '-Y': 'front', '+Y': 'back', '+X': 'right', '-X': 'left' };

function prepView(key, proj) {
  const vis = proj.visible.map(parsePath);
  const hid = proj.hidden.map(parsePath);
  const box = segsBox(vis.concat(hid), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  return { key, vis, hid, box, w: box.x1 - box.x0, h: box.y1 - box.y0 };
}

/** Görünüşü (ox, oy) sol üst köşesine s ölçeğiyle yerleştirir; dünya→kağıt dönüşümünü döndürür. */
function placeView(out, view, ox, oy, s, label) {
  const tf = { s, ox, oy, x0: view.box.x0, y0: view.box.y0 };
  for (const segs of view.hid) {
    out.push(`<path d="${mapSegs(segs, tf)}" fill="none" stroke="#000" stroke-width="${STROKE_THIN}" stroke-dasharray="1.2 0.8"/>`);
  }
  for (const segs of view.vis) {
    out.push(`<path d="${mapSegs(segs, tf)}" fill="none" stroke="#000" stroke-width="${STROKE_VISIBLE}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  out.push(text(ox, oy - 3, label, 2.6, { bold: true }));
  const toPaper = (p) => {
    const [u, v] = VIEW_UV[view.key](p);
    return [tf.ox + s * (u - tf.x0), tf.oy + s * (v - tf.y0)];
  };
  return { toPaper, x0: ox, y0: oy, x1: ox + s * view.w, y1: oy + s * view.h };
}

/* ---------- Çizim yardımcıları ---------- */

/**
 * Yazı. V2.20: orta ve son çapa burada PDF yazısının genişliğiyle (DejaVu Sans, textwidth.js) hesaplanır ve yazı "start" olarak
 * yazılır. svg2pdf çapayı tarayıcının yazı tipiyle ölçüyor (DejaVu Sans yüklü değilse yedek yazı tipi), PDF'e DejaVu ile
 * yazıyordu: uzun yazı PDF'te sağa kayıyordu (antet açıklaması çerçeveden ≈10 mm taşıyordu). Döndürme çapa noktası çevresinde.
 */
function text(x, y, str, size = 2.5, { bold = false, anchor = 'start', rotate = 0 } = {}) {
  const s = String(str ?? '');
  const dx = anchor === 'middle' ? -textWidth(s, size, bold) / 2 : anchor === 'end' ? -textWidth(s, size, bold) : 0;
  const tr = rotate ? ` transform="rotate(${rotate} ${r3(x)} ${r3(y)})"` : '';
  return `<text x="${r3(x + dx)}" y="${r3(y)}" font-family="${FONT_STACK}" font-size="${size}" font-weight="${bold ? 'bold' : 'normal'}" text-anchor="start"${tr}>${esc(s)}</text>`;
}
const line = (x1, y1, x2, y2, w = STROKE_THIN) =>
  `<line x1="${r3(x1)}" y1="${r3(y1)}" x2="${r3(x2)}" y2="${r3(y2)}" stroke="#000" stroke-width="${w}"/>`;

function arrow(x, y, dx, dy) {
  const L = 2.2;
  const Wd = 0.6;
  const n = Math.hypot(dx, dy) || 1;
  const ux = dx / n, uy = dy / n;
  const bx = x - ux * L, by = y - uy * L;
  return `<path d="M${r3(x)} ${r3(y)}L${r3(bx - uy * Wd)} ${r3(by + ux * Wd)}L${r3(bx + uy * Wd)} ${r3(by - ux * Wd)}Z" fill="#000"/>`;
}

/** Yatay ölçü: x1..x2 arası, ölçü çizgisi y'de; extFrom: uzatma çizgilerinin başladığı y (uçlarda farklıysa [y1, y2]); fmt: sayı biçimi */
function dimH(out, x1, x2, y, extFrom, value, fmt = d1) {
  const [e1, e2] = Array.isArray(extFrom) ? extFrom : [extFrom, extFrom];
  out.push(line(x1, e1, x1, y + (y > e1 ? 1 : -1)), line(x2, e2, x2, y + (y > e2 ? 1 : -1)));
  out.push(line(x1, y, x2, y), arrow(x1, y, -1, 0), arrow(x2, y, 1, 0));
  out.push(text((x1 + x2) / 2, y - 0.8, fmt(value), 2.5, { anchor: 'middle' }));
}

/** Düşey ölçü: y1..y2 arası, ölçü çizgisi x'te; extFrom: uzatma çizgilerinin başladığı x (uçlarda farklıysa [x1, x2]) */
function dimV(out, y1, y2, x, extFrom, value, fmt = d1) {
  const [e1, e2] = Array.isArray(extFrom) ? extFrom : [extFrom, extFrom];
  out.push(line(e1, y1, x + (x > e1 ? 1 : -1), y1), line(e2, y2, x + (x > e2 ? 1 : -1), y2));
  out.push(line(x, y1, x, y2), arrow(x, y1, 0, -1), arrow(x, y2, 0, 1));
  out.push(text(x - 0.8, (y1 + y2) / 2, fmt(value), 2.5, { anchor: 'middle', rotate: -90 }));
}

function balloon(out, x, y, tx, ty, label) {
  out.push(line(x, y, tx, ty));
  out.push(`<circle cx="${r3(x)}" cy="${r3(y)}" r="0.45" fill="#000"/>`);
  out.push(`<circle cx="${r3(tx)}" cy="${r3(ty)}" r="2.4" fill="#fff" stroke="#000" stroke-width="${STROKE_THIN}"/>`);
  out.push(text(tx, ty + 0.85, label, 2.2, { anchor: 'middle', bold: true }));
}

/** Merkez işareti: delikte r yarıçap; dikdörtgen açıklıkta r yatay, ry düşey yarı boy (çizgiler kenarın 1,2 mm ötesine) */
function centerMark(out, x, y, r, ry = r) {
  const ex = r + 1.2, ey = ry + 1.2;
  out.push(`<path d="M${r3(x - ex)} ${r3(y)}H${r3(x + ex)}M${r3(x)} ${r3(y - ey)}V${r3(y + ey)}" stroke="#000" stroke-width="0.13" stroke-dasharray="2 0.6 0.4 0.6"/>`);
}

/* ---------- Sağ sütun: tablolar ve notlar (V2.20) ----------
 * Paftanın sağ sütunu (x 194, genişlik 92, antetin üstüne kadar) ve devam paftalarının iki sütunu "çerçeve"dir. Tablo ve not
 * blokları sırayla çerçevelere akar: hücre ve not satırları PDF'teki yazının genişliğiyle (DejaVu Sans, textwidth.js) kaydırılır,
 * sığmayan tablo satır, not listesi madde sınırında aynı parçanın devam paftasına geçer ve başlığı "(devam)" ile yinelenir.
 * Hiçbir satır kısaltılmaz ya da atlanmaz. Tablo sütun genişlikleri çerçeve genişliğine oranla ölçeklenir.
 */
// Hücre: 2,1 mm yazı, solda 1, sağda 0,6 mm pay; tek satırlı satır 4,2 mm (taban çizgisi alt kenardan 1,2), her ek satır +2,6 mm
const CELL = { size: 2.1, padL: 1, padR: 0.6, first: 4.2, lh: 2.6, base: 1.2 };
// Paftanın sağ sütunu: blokların üstü y 20'den (ilk başlığın taban çizgisi 22,8), alt sınır antetin açıklama satırının üstü
const COL = { x: 194, y: 20, w: 92, yMax: 168 };
// Devam paftası: başlık satırı ve iki sütun; sağdaki antetin (x 167…287, y 172…200) üstünde biter
const CONT_HEAD_Y = 24;
const CONT_FRAMES = [{ x: 20, y: 28, w: 128, yMax: 196 }, { x: 156, y: 28, w: 130, yMax: 168 }];
// Not yazı boyu: her şey paftaya sığıyorsa sığan en büyük boy, sığmıyorsa 2,0 mm ve devam paftası
const NOTE_SIZES = [2.2, 2.0, 1.85, 1.7, 1.6];
const NOTE_FLOW_SIZE = 2.0;
const BLOCK_GAP = 4;
const TITLE_DY = 2.8; // blok başlığının taban çizgisi bloğun üstünden
const TABLE_DY = 4; // tablonun üst kenarı bloğun üstünden

/**
 * Tablo yerleşimi: sütun genişlikleri width'e oranla, hücreler sütuna sığan satırlara bölünür (textwidth.js wrapToWidth).
 * cols: [{ label, w }], rows: string[][]. Dönüş: { widths, head, cells, headH, heights } (head ve cells hücre başına satırlar)
 */
export function layoutTable(cols, rows, width) {
  const total = cols.reduce((a, c) => a + c.w, 0);
  const widths = cols.map((c) => (c.w * width) / total);
  // Başlık sözcüğü bölünmez: sütun en az en uzun başlık sözcüğü (kalın) ve hücre payı kadar; eksik en çok payı olan sütundan alınır
  const need = cols.map((c) => Math.max(0, ...String(c.label ?? '').split(/\s+/).filter(Boolean)
    .map((wd) => textWidth(wd, CELL.size, true))) + CELL.padL + CELL.padR);
  widths.forEach((w, i) => {
    let d = need[i] - widths[i];
    while (d > 1e-9) {
      let j = -1;
      widths.forEach((v, k) => { if (k !== i && v - need[k] > 1e-9 && (j < 0 || v - need[k] > widths[j] - need[j])) j = k; });
      if (j < 0) break;
      const take = Math.min(d, widths[j] - need[j]);
      widths[j] -= take;
      widths[i] += take;
      d -= take;
    }
  });
  const wrap = (s, i, bold) => wrapToWidth(String(s ?? ''), widths[i] - CELL.padL - CELL.padR, CELL.size, bold);
  const rowH = (cells) => CELL.first + (Math.max(1, ...cells.map((l) => l.length)) - 1) * CELL.lh;
  const head = cols.map((c, i) => wrap(c.label, i, true));
  const cells = rows.map((row) => cols.map((c, i) => wrap(row[i], i, false)));
  return { widths, head, cells, headH: rowH(head), heights: cells.map(rowH) };
}

/** Tablonun ilk n satırını (x, y) bloğuna çizer: başlık, gri başlık satırı, satırlar ve çizgiler */
function drawTable(out, x, y, title, L, n) {
  const W = L.widths.reduce((a, b) => a + b, 0);
  const hs = [L.headH, ...L.heights.slice(0, n)];
  const rows = [L.head, ...L.cells.slice(0, n)];
  const top = y + TABLE_DY;
  const H = hs.reduce((a, b) => a + b, 0);
  out.push(text(x, y + TITLE_DY, title, 2.6, { bold: true }));
  out.push(`<rect x="${r3(x)}" y="${r3(top)}" width="${r3(W)}" height="${r3(L.headH)}" fill="#eef1f4"/>`);
  out.push(`<rect x="${r3(x)}" y="${r3(top)}" width="${r3(W)}" height="${r3(H)}" fill="none" stroke="#000" stroke-width="${STROKE_THIN}"/>`);
  let cy = top;
  rows.forEach((cells, r) => {
    if (r) out.push(line(x, cy, x + W, cy));
    let cx = x;
    cells.forEach((lines, i) => {
      lines.forEach((l, k) => { if (l) out.push(text(cx + CELL.padL, cy + CELL.first - CELL.base + k * CELL.lh, l, CELL.size, { bold: r === 0 })); });
      cx += L.widths[i];
    });
    cy += hs[r];
  });
  let cx = x;
  for (let i = 0; i < L.widths.length - 1; i++) { cx += L.widths[i]; out.push(line(cx, top, cx, top + H)); }
}

/** Numaralı not yerleşimi: "N. " öneki ve asılı girinti (devam satırları önekin genişliği kadar içeride); start: ilk numara */
function layoutNotes(items, width, size, start = 1) {
  return items.map((item, i) => {
    const pre = `${start + i}. `;
    const pw = textWidth(pre, size);
    return { pre, pw, lines: wrapToWidth(item, width - pw, size) };
  });
}

function drawNotes(out, x, y, title, L, size) {
  out.push(text(x, y + TITLE_DY, title, 2.6, { bold: true }));
  const pitch = size * 1.35;
  let b = y + TITLE_DY + 4;
  for (const it of L) {
    it.lines.forEach((l, k) => { out.push(k ? text(x + it.pw, b, l, size) : text(x, b, `${it.pre}${l}`, size)); b += pitch; });
  }
}

/**
 * Blokları çerçevelere akıtır. blocks: [{ kind: 'table', title, cols, rows } | { kind: 'notes', title, items, size }];
 * frameAt(k): k. çerçeve { x, y, w, yMax } (0 paftanın sağ sütunu). Tablo satırı ve not maddesi bölünmez; boş çerçeveye de
 * sığmayan tek satır (pratikte olmaz) yine o çerçeveye konur. Dönüş: { used: kullanılan çerçeve sayısı, draws: [{ k, fn(out) }] }
 */
function flowBlocks(blocks, frameAt) {
  const draws = [];
  let k = 0;
  let fr = frameAt(0);
  let y = fr.y;
  const next = () => { k++; fr = frameAt(k); y = fr.y; };
  for (const b of blocks) {
    const count = b.kind === 'table' ? b.rows.length : b.items.length;
    let i = 0;
    let first = true;
    while (i < count) {
      const title = first ? b.title : `${b.title} (devam)`;
      const at = { k, x: fr.x, y };
      let n = 0;
      let bottom;
      if (b.kind === 'table') {
        const L = layoutTable(b.cols, b.rows.slice(i), fr.w);
        let h = y + TABLE_DY + L.headH;
        while (n < L.heights.length && h + L.heights[n] <= fr.yMax + 1e-9) h += L.heights[n++];
        if (!n && y > fr.y + 1e-9) { next(); continue; }
        if (!n) h += L.heights[n++];
        bottom = h;
        const cnt = n;
        draws.push({ k: at.k, fn: (out) => drawTable(out, at.x, at.y, title, L, cnt) });
      } else {
        const size = b.size;
        const pitch = size * 1.35;
        const L = layoutNotes(b.items.slice(i), fr.w - 1, size, i + 1);
        let base = y + TITLE_DY + 4;
        while (n < L.length && base + (L[n].lines.length - 1) * pitch + FONT_DESCENT * size <= fr.yMax + 1e-9) base += L[n++].lines.length * pitch;
        if (!n && y > fr.y + 1e-9) { next(); continue; }
        if (!n) base += L[n++].lines.length * pitch;
        bottom = base - pitch + FONT_DESCENT * size;
        const part = L.slice(0, n);
        draws.push({ k: at.k, fn: (out) => drawNotes(out, at.x, at.y, title, part, size) });
      }
      y = bottom + BLOCK_GAP;
      i += n;
      first = false;
      if (i < count) next();
    }
  }
  return { used: k + 1, draws };
}

/**
 * Sağ sütunu yerleştirir. blocksAt(size): not yazı boyu size iken blok listesi. Her şey paftaya sığıyorsa sığan en büyük boy,
 * sığmıyorsa NOTE_FLOW_SIZE ve taşan bloklar devam paftalarına. Paftanın çizimleri out'a eklenir; dönüş: devam paftası başına
 * çizim listesi ([[fn]], taşma yoksa [])
 */
function placeColumn(out, blocksAt) {
  const frameAt = (k) => (k ? CONT_FRAMES[(k - 1) % CONT_FRAMES.length] : COL);
  const res = NOTE_SIZES.map((s) => flowBlocks(blocksAt(s), frameAt)).find((r) => r.used === 1) || flowBlocks(blocksAt(NOTE_FLOW_SIZE), frameAt);
  const pages = [];
  for (const d of res.draws) {
    if (!d.k) { d.fn(out); continue; }
    const p = Math.floor((d.k - 1) / CONT_FRAMES.length);
    if (!pages[p]) pages[p] = [];
    pages[p].push(d.fn);
  }
  return pages.filter(Boolean);
}

/** Devam paftası (antetsiz taslak): üstte parçanın adı, altında iki sütuna akan tablolar ve notlar */
function contDraft(draft, fns, i) {
  const out = [];
  out.push(text(CONT_FRAMES[0].x, CONT_HEAD_Y, `${draft.part} — TABLOLAR VE NOTLAR (devam)`, 3, { bold: true }));
  for (const fn of fns) fn(out);
  return { title: `${draft.title} (devam${i ? ` ${i + 1}` : ''})`, out, scale: null, part: draft.part, info: draft.info, cont: [] };
}

/**
 * Antet (x 167…287, y 172…200) ve üstündeki açıklama satırı; <g class="title-block"> içinde. Değerler hücresine sığdırılır
 * (yazı küçülür, yine sığmazsa sonu "…"; textwidth.js fitLine)
 */
function titleBlock(out, info, part, sheetNo, sheetCount, scale, caption = null) {
  const x = 167, y = 172, w = 120, h = 28;
  const g = [];
  const val = (x0, yb, str, width, size, bold = false) => {
    const f = fitLine(str, width, size, { bold, minSize: Math.min(size, 1.8) });
    g.push(text(x0, yb, f.str, f.size, { bold }));
  };
  g.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#000" stroke-width="${STROKE_VISIBLE}"/>`);
  g.push(line(x, y + 8, x + w, y + 8), line(x, y + 15, x + w, y + 15), line(x, y + 22, x + w, y + 22));
  g.push(line(x + 70, y, x + 70, y + 22));
  g.push(text(x + 2, y + 5.6, 'IKRA ENCLOSURE ENGINE', 3.2, { bold: true }));
  g.push(text(x + 72, y + 3.2, 'PARÇA', 1.8));
  val(x + 72, y + 6.9, part, w - 74, 3, true);
  g.push(text(x + 2, y + 10.6, 'PROJE', 1.8));
  val(x + 2, y + 14, info.project, 66, 2.5);
  g.push(text(x + 72, y + 10.6, 'MALZEME', 1.8));
  val(x + 72, y + 14, info.material, w - 74, 2.5);
  g.push(text(x + 2, y + 17.6, 'ÜRETİM YÖNTEMİ', 1.8));
  val(x + 2, y + 21, info.process, 66, 2.5);
  g.push(text(x + 72, y + 17.6, 'KORUMA', 1.8));
  val(x + 72, y + 21, info.ip, w - 74, 2.5);
  const cells = [['ÖLÇEK', scale ? scaleText(scale) : '—'], ['BİRİM', 'mm'], ['TARİH', info.date], ['PAFTA', `${sheetNo} / ${sheetCount}`]];
  const cw = w / cells.length;
  cells.forEach(([k, v], i) => {
    if (i) g.push(line(x + cw * i, y + 22, x + cw * i, y + h));
    g.push(text(x + cw * i + 1.5, y + 24.4, k, 1.6));
    val(x + cw * i + 1.5, y + 27.2, v, cw - 3, 2.3, true);
  });
  const cap = fitLine(caption ?? `Ikra ${info.version} · koordinatlar gövde dış köşesine (0,0,0) göre`, w, 1.7, { minSize: 1.4 });
  g.push(text(x + w, y - 1.2, cap.str, cap.size, { anchor: 'end' }));
  out.push(`<g class="title-block">${g.join('')}</g>`);
}

function sheetSvg(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" fill="#fff"/>` +
    `<rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="#000" stroke-width="0.5"/>` +
    body.join('') + '</svg>';
}

function chooseScale(fits) {
  for (const s of SCALES) if (fits(s)) return s;
  return SCALES[SCALES.length - 1];
}

/* ---------- Paftalar ---------- */

function toleranceNotes(rules, d = null, part = 'base') {
  const pp = rules.process_params || {};
  const t = d?.tolerance;
  const treated = !!d?.geometry?.treat;
  const gen = t ? `±${d2(t.general)} mm (+±${d2(t.per_100mm)} mm / 100 mm)` : null;
  // Dil–ağız tolerans zinciri (V2.20, design.js lidFitStack): kenar başına en az / anma / en çok, gövde ve kapak toleransı;
  // farklı malzemede çalışma aralığı
  const st = t?.stack?.worst;
  const tcs = (v) => String(v).replace('-', '−');
  const stackTxt = st ? `; tolerans zinciri kenar başına en az ${d2(st.min)} / anma ${d2(st.nom)} / en çok ${d2(st.max)} mm, gövde ±${d2(st.tolBody)}, kapak ±${d2(st.tolLid)}` +
    (t.stack.dAlpha && t.tempRange ? `, ${tcs(t.tempRange.lo)}…${tcs(t.tempRange.hi)} °C` : '') : '';
  const fitTxt = t ? `Kapak geçmesi ${{ press: 'sıkı', normal: 'normal', loose: 'bol' }[t.fitSel.lid]} (dil boşluğu ${d2(t.lidGap)} mm/kenar${stackTxt}); geçiş delikleri ISO 273 ${{ press: 'ince', normal: 'orta', loose: 'kaba' }[t.fitSel.screw]} seri.` : null;
  if (rules.process === 'fdm') {
    return [
      `Genel tolerans ${gen || '±0,2 mm'} (FDM, ${rules.label}, Ø${d1(pp.nozzle_diameter)} nozul, ${d1(pp.layer_height)} mm katman).`,
      ...(t && t.hole_comp ? [`Delikler baskıda küçük çıkacağı için modelde +${d2(t.hole_comp)} mm telafili çizilmiştir; ölçüler modeldeki değerlerdir.`] : []),
      ...(fitTxt ? [fitTxt] : []),
    ];
  }
  if (rules.process === 'cnc') {
    // Kenar işlemli modelde kenar/köşe notları edgeNotes()'tan gelir (model neyse not o)
    if (treated) return [`Genel toleranslar ISO 2768-m; ${rules.label} için ${gen || '±0,1 mm'}.`, ...(fitTxt ? [fitTxt] : [])];
    // Tasarımın geçerli freze çapı (kullanıcı seçimi ya da kural dosyası; eski tasarımda alan yoksa kural dosyası)
    const gTool = Number(part === 'lid' ? d?.geometry?.lidToolDiameter : d?.geometry?.toolDiameter);
    const tool = Number.isFinite(gTool) && gTool > 0 ? gTool : pp.tool_diameter || 3;
    const rWin = Math.ceil((1.3 * tool) / 2 / 0.05 - 1e-6) * 0.05; // treat.js cncCutoutR ile aynı
    return [
      `Genel toleranslar ISO 2768-m; ${rules.label} için ${gen || '±0,1 mm'}. Keskin kenarları 0,3×45° kır.`,
      part === 'lid'
        ? `İç köşeler Ø${d1(tool)} takıma göre R${d2(rWin)} (1,3 × takım yarıçapı).`
        : `İç köşeler Ø${d1(tool)} takıma göre: kavite R${d2(d?.params?.rIn ?? rWin)}, port açıklıkları R${d2(rWin)} (1,3 × takım yarıçapı; dar açıklıkta açıklığa sığan en büyük radyüs).`,
      ...(fitTxt ? [fitTxt] : []),
    ];
  }
  if (treated) return ['Genel toleranslar ISO 20457 TG6.', `Çekme payı %${d1(rules.shrink_factor * 100)} kalıpta uygulanır.`];
  return [
    'Genel toleranslar ISO 20457 TG6.',
    `Kalıp çıkma açısı ≥ ${d1(rules.draft_angle_min)}° (resimde gösterilmemiştir). Çekme payı %${d1(rules.shrink_factor * 100)} kalıpta uygulanır.`,
  ];
}

/**
 * Kenar / çıkma açısı notları: geometry.treat (politika) ve treatReport (katı modelde gerçekten uygulanan) üzerinden.
 * Yalnızca modelde olan işlem yazılır (ölçüler uygulanan değerdir); uygulanamayanlar ayrıca belirtilir.
 * treat yoksa boş (eski notlar geçerli). treatReport sözleşme A: ok/limited/applied, aynı anahtarın farklı sonuçları
 * "<anahtar>.limited" / "<anahtar>.failed" satırlarındadır.
 */
function edgeNotes(d, part) {
  const T = d?.geometry?.treat;
  const P = T?.[part];
  if (!P) return [];
  const rep = (d.treatReport || []).filter((e) => e.part === part);
  const has = rep.length > 0;
  const fam = (key) => rep.filter((x) => x.key === key || x.key === `${key}.limited` || x.key === `${key}.failed`);
  // Uygulanan ölçü aralığı [en küçük, en büyük] (yalnız uygulananlar); rapor yoksa politika değeri
  const span = (key, fallback = 0) => {
    if (!has) return fallback > 0 ? [fallback, fallback] : null;
    const es = fam(key).filter((e) => e.ok && e.applied > 0);
    return es.length ? [Math.min(...es.map((e) => e.applied)), Math.max(...es.map((e) => e.applied))] : null;
  };
  const got = (key, fallback = 0) => span(key, fallback)?.[0] || 0;
  const rng = (s, fmt = d2) => (s[1] - s[0] > 0.005 ? `${fmt(s[0])}–${fmt(s[1])}` : fmt(s[0]));
  const limitedOf = (key) => fam(key).find((e) => e.ok && e.limited);
  // Radyüs istenip çekirdek kuramadığında 45° pah uygulanmış olabilir (satır türü 'chamfer'): ölçü buna göre yazılır
  const asChamfer = (key) => has && fam(key).some((e) => e.ok && e.applied > 0 && e.kind === 'chamfer');
  const rad = (key, v) => (asChamfer(key) ? `${d2(v)}×45° pah` : `R${d2(v)}`);
  const n = [];
  const geo = d.geometry;
  const cnc = P.process === 'cnc';
  const fdm = P.process === 'fdm';
  const inj = P.process === 'injection';
  const partName = { base: 'Gövde', lid: 'Kapak' }[part] || 'Parça';
  // Parça işlemsiz (eski yöntemle) kurulduysa kenar notları geçersiz
  if (rep.some((e) => e.kind === 'build' && !e.ok)) {
    return [`${partName} kenar işlemleri ve çıkma açısı olmadan kurulmuştur (işlemli model kurulamadı); belirtilmeyen kenarlar keskindir, ayrıntı DFM incelemesinde.`];
  }
  const holes = T.holes || {};
  const holeList = (holes.standoffs || []).concat(holes.corners || []);
  if (part === 'base') {
    const intStandoffs = (geo.standoffs || []).filter((s) => s.integral !== false);
    if (inj) {
      const dr = got('draft.outer', P.draftDeg);
      const dp = got('draft.pocket', P.draftDeg);
      if (dr > 0 && dp > 0) {
        n.push(`Kalıp çıkma açısı ${d1(dr)}° modelde uygulanmıştır (çekme +Z): dış ve iç duvar paralel açılı, cep taban seviyesinde anma ölçüsünde; ayırma çizgisi ağız dış kenarında, keskin. Dış hat ağızda her yanda +${d2(T.rim.grow)} mm.`);
      } else n.push(`Kalıp çıkma açısı en az ${d1(P.draftDeg)}° olmalı; modelde uygulanamadı (ayrıntı DFM incelemesinde).`);
      const ri = got('floor', P.floorFillet);
      const ro = got('outer.bottom', P.outerBottomFillet);
      const roLim = limitedOf('outer.bottom');
      if (ri > 0 || ro > 0) {
        const roTxt = roLim ? `(r_o = r_i + t için R${d2(roLim.size)} gerekirdi; ${roLim.note || 'sınırlandı'})` : '(iç radyüs + et, aynı merkezden)';
        n.push(`İç taban köşesi ${ri > 0 ? rad('floor', ri) : 'keskin'}${ro > 0 ? `, dış alt kenar ${rad('outer.bottom', ro)} ${roTxt}` : ''}.`);
      }
      const sr = span('standoff.root', P.bossRootFillet);
      const stp = span('standoff.tip', P.bossTipChamfer);
      if (intStandoffs.length && sr) n.push(`Boss'lar: dış yüz ${d1(P.bossDraftDeg)}° açılı, kök R${rng(sr)}${stp ? `, uçta ${rng(stp)}×45° pah` : ''}.`);
      // Yalnız modelde bulunan çıkıntılar/pencereler (G8)
      const hasEars = (geo.ears || []).length > 0;
      const hasWin = (geo.cutouts || []).some((c) => c.z1 <= geo.cavTop);
      if (hasEars || hasWin) {
        const what = [hasEars ? 'montaj kulakları' : '', hasWin ? 'kapalı yan pencereler' : ''].filter(Boolean).join(' ve ');
        n.push(`${what[0].toLocaleUpperCase('tr')}${what.slice(1)} kalıpta yan maça (ya da kademeli ayırma çizgisi) ister; bunlarda çıkma açısı uygulanmamıştır.`);
      }
    } else if (cnc) {
      const parts = [];
      if (got('outer.bottom', P.outerEdgeBreak) > 0) parts.push('taban çevresi');
      if (got('rim.out', P.rimOuterBreak) > 0) parts.push('ağız dış kenarı');
      if (got('cutout.break', P.cutoutBreak) > 0) parts.push('port açıklıkları dış kenarı');
      if ((geo.ears || []).length && got('ear.bottom', P.outerEdgeBreak) > 0) parts.push('kulaklar');
      n.push(`Belirtilmeyen kenarlar ISO 13715 −${d1(P.outerEdgeBreak)} (çapaksız, kırma ≤ ${d1(P.outerEdgeBreak)} mm)${parts.length ? `; modelde ${d1(P.outerEdgeBreak)}×45° pah: ${parts.join(', ')}` : ''}.`);
    } else if (fdm) {
      const bc = got('bed', P.bedChamfer);
      if (bc > 0) n.push(`Tabla kenarları ${d1(bc)}×45° pah (ilk katman taşması için, ölçü tasarım tercihi; tabla kenarında radyüs yok)${(geo.ears || []).length && got('ear.bottom', P.bedChamfer) > 0 ? '; kulak alt kenarları dahil' : ''}.`);
      const ff = got('floor', P.floorFillet);
      if (ff > 0) n.push(`Taban–duvar iç köşesi ${rad('floor', ff)} (yukarı bakan oluk, desteksiz basılır).`);
    }
    const li = got('rim.in', P.rimLeadIn);
    if (li > 0) n.push(`Ağız iç kenarında ${d1(li)}×45° giriş pahı (kapak dili için).`);
    if (cnc) {
      const pp = d.params || {};
      const tool = P.toolD || 3;
      const radii = [`cep köşeleri R${d2(pp.rIn ?? geo.cavity.r)}`];
      const cr = got('corner.concave', 0);
      const pr = got('pad.concave', 0);
      const er = got('ear.concave', 0);
      // Takım yarıçapının altındaki iç köşe radyüsü işlenemez: freze o köşede R(takım/2) bırakır
      const toolLeft = (v) => (v < tool / 2 - 1e-3 ? `Ø${d1(tool)} freze R${d2(tool / 2)} bırakır` : '');
      if (cr > 0) radii.push(`köşe boss'u–duvar birleşimi R${d2(cr)}${toolLeft(cr) ? ` (${toolLeft(cr)}; kapak dili ucuyla çakışma kontrol edilmeli)` : ''}`);
      if (pr > 0) radii.push(`kart desteği–duvar birleşimi R${d2(pr)}${toolLeft(pr) ? ` (${toolLeft(pr)}; destek ucuna kadar yuvarlanır)` : ''}`);
      if (er > 0) radii.push(`kulak–duvar birleşimi R${d2(er)}${toolLeft(er) ? ` (${toolLeft(er)})` : ''}`);
      if ((geo.cutouts || []).length) {
        // Dar açıklıkta radyüs açıklığa sığan en büyük değerdir (design.js): aralık yazılır
        const cr = [Math.min(...geo.cutouts.map((c) => c.r)), Math.max(...geo.cutouts.map((c) => c.r))];
        radii.push(`port köşeleri R${rng(cr)}${cr[1] - cr[0] > 0.005 ? ' (dar açıklıkta açıklığa sığan en büyük radyüs)' : ''}`);
      }
      n.push(`İç dikey köşeler Ø${d1(tool)} frezeye göre: ${radii.join(', ')}; taban–duvar iç köşesi keskin (düz parmak freze).`);
      const nut = span('nut.dogbone', 0);
      if (nut) {
        const lim = limitedOf('nut.dogbone');
        n.push(`Altıgen somun cepleri köşe boşaltmalı (R${rng(nut)})${lim ? `; Ø${d2(Math.floor(2 * nut[0] * 20) / 20)} mm veya daha küçük freze gerekir` : ''}.`);
      }
    }
    if (!inj && intStandoffs.length) {
      const sr = span('standoff.root', P.bossRootFillet);
      const stp = span('standoff.tip', P.bossTipChamfer);
      if (sr) n.push(`Standoff kökleri R${rng(sr)}${stp ? `, uçları ${rng(stp)}×45° pah` : ''}.`);
      else if (stp) n.push(`Standoff uçları ${rng(stp)}×45° pah.`);
    }
    const entryDone = span('entry.standoff') || span('entry.corner');
    const tap = holeList.filter((h) => h.entry && (h.method === 'tapped' || h.method === 'helicoil'));
    if (tap.length && entryDone) n.push('Kılavuz çekilecek delik girişleri havşalı: NASA JSC-67701 §9.6a 80–120° ister; modelde 90°, üst çap = diş dış çapı + 0,2 mm (tasarım tercihi).');
    const selfTap = holeList.filter((h) => h.entry && h.method === 'self_tap');
    if (selfTap.length && entryDone) n.push('Diş açan vida ön deliklerinin girişinde 90° havşa, üst çap Ø1,05·d (EJOT DELTA PT boşaltma çapı; havşa biçimi tasarım tercihi).');
    const clrHoles = holeList.some((h) => h.entry && h.method === 'clearance') ? span('entry.standoff') : null;
    const clrEars = (holes.ears || []).some((h) => h.entry) ? span('entry.ear') : null;
    if (clrHoles || clrEars) {
      const s = [clrHoles, clrEars].filter(Boolean);
      const v = [Math.min(...s.map((x) => x[0])), Math.max(...s.map((x) => x[1]))];
      n.push(`${clrHoles ? `Geçiş delikleri${clrEars ? ' ve kulak delikleri' : ''}` : 'Kulak delikleri'} girişte ${rng(v, d1)}×45° kırık.`);
    }
    const ins = holeList.filter((h) => h.method === 'insert');
    if (ins.length) {
      n.push(P.holeEntry.insert > 0 && ins.some((h) => h.entry) && entryDone
        ? `İnsert delik girişleri ${d1(P.holeEntry.insert)}×45° kırık.`
        : 'İnsert delikleri düz, girişte pah yok (insert üreticisi ölçüsü).');
    }
    if (P.grooveBottomR > 0 && geo.groove) {
      const gb = got('groove.bottom', P.grooveBottomR);
      const gk = got('groove.break', P.grooveEdgeBreak);
      const gbTxt = gb > 0 ? (asChamfer('groove.bottom') ? `dibi ${d2(gb)}×45° pah (radyüs kurulamadı)` : `dip radyüsü R${d2(gb)}`) : 'dibi keskin';
      if (gb > 0 || gk > 0) n.push(`Conta kanalı ${gbTxt}${gk > 0 ? `, üst kenarları ${d2(gk)} mm kırık` : ''} (Parker ORD 5700).`);
    }
    if (T.clip && geo.din) {
      const clipRep = (d.treatReport || []).filter((e) => e.part === 'clip');
      const cf = (key) => clipRep.filter((e) => (e.key === key || e.key.startsWith(`${key}.`)) && e.ok && e.applied > 0).map((e) => e.applied);
      const lr = has ? cf('latch.root') : [T.clip.latchRootR];
      const cb = has ? cf('bed') : [T.clip.bedChamfer];
      if (clipRep.some((e) => e.kind === 'build' && !e.ok)) {
        n.push('DIN klipsi kenar işlemleri olmadan kurulmuştur (işlemli model kurulamadı): kilit dili yarık uçları ve kenarlar keskindir; ayrıntı DFM incelemesinde.');
      } else if (lr.length && lr[0] > 0) n.push(`DIN klipsi: kilit dili kökü R${d2(Math.min(...lr))} (≥ 0,5·t), yarık uçları yuvarlak${cb.length && cb[0] > 0 ? `; üst yüz (tabla) kenarları ${d2(Math.min(...cb))}×45° pah` : ''}.`);
    }
  } else if (part === 'lid') {
    if (inj) {
      const dr = got('draft.plate', P.draftDeg);
      n.push(dr > 0
        ? `Kalıp çıkma açısı ${d1(dr)}° (çekme −Z); ayırma çizgisi kapak alt dış kenarında, keskin; alt dış hat gövde ağız hattıyla aynı.`
        : `Kalıp çıkma açısı en az ${d1(P.draftDeg)}° olmalı; modelde uygulanamadı (ayrıntı DFM incelemesinde).`);
      const tf = got('outer.top', P.outerTopFillet);
      if (tf > 0) n.push(`Üst dış kenar ${rad('outer.top', tf)} (kozmetik).`);
      const ld = span('lip.draft', P.lipDraftDeg);
      if (ld) {
        const ri = span('lip.root', P.lipRootFillet);
        const ro = span('lip.root.out', 0);
        const lt = span('lip.tip', P.lipTipChamfer);
        n.push(`Kapak dili: ${rng(ld, d1)}° çıkma açısı (uç yüzleri dahil)${ri ? `, kök R${rng(ri)}${ro ? ` (dış yüzde R${rng(ro)})` : ''}` : ''}${lt ? `, uçta ${rng(lt)}×45° giriş pahı` : ''}.`);
      }
      const tr = span('tube.root', P.tubeRootFillet);
      const tt = span('tube.tip', P.bossTipChamfer);
      if (tr) n.push(`Vida boruları: ${d1(P.bossDraftDeg)}° açılı, kök R${rng(tr)}${tt ? `, uçta ${rng(tt)}×45° pah` : ''}.`);
    } else {
      if (fdm && got('bed', P.bedChamfer) > 0) n.push(`Dış yüz tablada: üst dış kenar ${d1(got('bed', P.bedChamfer))}×45° pah (tabla kenarında radyüs yok).`);
      if (cnc) {
        const both = got('outer.top', P.outerEdgeBreak) > 0 && got('outer.bottom', P.outerEdgeBreak) > 0;
        n.push(`Belirtilmeyen kenarlar ISO 13715 −${d1(P.outerEdgeBreak)}${both ? `; üst ve alt dış kenarlar modelde ${d1(P.outerEdgeBreak)}×45° pah` : ''}.`);
      }
      const lt = span('lip.tip', P.lipTipChamfer);
      const lr = span('lip.root', P.lipRootFillet);
      if (lt) n.push(`Kapak dili ucunda ${rng(lt)}×45° giriş pahı${lr ? `, kökte R${rng(lr)}` : ''}.`);
      else if (lr) n.push(`Kapak dili kökünde R${rng(lr)}.`);
      const tr = span('tube.root', P.tubeRootFillet);
      const tt = span('tube.tip', P.bossTipChamfer);
      if (tr || tt) n.push(`Vida boruları:${tr ? ` kök R${rng(tr)}` : ''}${tr && tt ? ',' : ''}${tt ? ` uçta ${rng(tt)}×45° pah` : ''}.`);
      const lidEntries = [...(holes.lidTubes || []), ...(holes.lidHoles || [])].some((h) => h.entry);
      if (cnc && lidEntries && (span('entry.tube') || span('entry.lid'))) n.push(`Geçiş delikleri girişte ${d1(P.holeEntry.clearance)}×45° kırık.`);
    }
  }
  const failed = rep.filter((e) => !e.ok && !['boolean', 'build', 'info'].includes(e.kind) && e.rule !== 'INJ-SIDE-ACTION').map((e) => e.feature);
  if (failed.length) n.push(`Modelde uygulanamayan kenar işlemleri: ${[...new Set(failed)].slice(0, 4).join(', ')}${new Set(failed).size > 4 ? ' …' : ''} (ayrıntı DFM incelemesinde).`);
  return n;
}

const METHOD_NOTE = { insert: 'ısıl insert', tapped: 'kılavuz', self_tap: 'diş açan vida ön deliği', helicoil: 'Helicoil (STI)', nut: 'geçiş + somun cebi', standoff: 'aralayıcı geçiş deliği' };

/** Kapak ve taban açıklık tablosu sütunları (iki paftada aynı biçim) */
const FACE_OPEN_COLS = [
  { label: 'No', w: 8 }, { label: 'X', w: 12 }, { label: 'Y', w: 12 }, { label: 'Boyut', w: 14 }, { label: 'Tip', w: 20 }, { label: 'Not', w: 26 },
];

/**
 * Kapak ya da taban açıklıkları (geometry.faceCuts, part 'lid' | 'base'; spec 2026-12-07 §8.4, §8.13): üst görünüşte merkez
 * işareti ve A<i> balonu, delik satırları gibi. Satır: No, merkez X ve Y (sıfır noktası gövde dış köşesi), boyut X × Y, tip
 * (pencere ya da kenara açık) ve köşe yarıçapı, parça adları. Kenara açık kesim dış kenarın 1 mm ötesine uzanır; tabloda
 * boyut ve merkez kapak dış kenarına kırpılır. Birleşik kesim tek satırdır (aynı ad sayıyla).
 */
function faceOpeningRows(out, d, part, pt, s, datum) {
  const g = d.geometry;
  const cuts = (g.faceCuts || []).filter((c) => c.part === part);
  const names = new Map((d.facePorts || []).map((fp) => [fp.key, fp.name]));
  const mid = (pt.x0 + pt.x1) / 2;
  return cuts.map((c, i) => {
    const lo = [Math.max(c.min[0], datum[0]), Math.max(c.min[1], datum[1])];
    const hi = [Math.min(c.max[0], datum[0] + g.outer.L), Math.min(c.max[1], datum[1] + g.outer.W)];
    const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2;
    const [px, py] = pt.toPaper([cx, cy, 0]);
    centerMark(out, px, py, ((hi[0] - lo[0]) / 2) * s, ((hi[1] - lo[1]) / 2) * s);
    balloon(out, px, py, px + (px < mid ? 6 : -6), py + 5, `A${i + 1}`);
    const count = new Map();
    for (const k of c.keys || []) { const n = names.get(k) || k; count.set(n, (count.get(n) || 0) + 1); }
    const items = [...count].map(([n, k]) => (k > 1 ? `${n} ×${k}` : n));
    // Birleşik açıklığın bütün parça adları (V2.20: hücrede satırlara bölünür, kısaltılmaz)
    return [`A${i + 1}`, d2(cx - datum[0]), d2(cy - datum[1]), `${d1(hi[0] - lo[0])}×${d1(hi[1] - lo[1])}`,
      `${c.edge ? 'Kenara açık' : 'Pencere'}${c.r > 0.01 ? ` R${d1(c.r)}` : ''}`, items.join(', ')];
  });
}

/**
 * Gövde paftasının conta notu: kanal ölçüsü ve conta. Standart O-ring seçildiyse ölçü (iç çap × kesit), malzeme, sıkışma ve
 * iç duvara gerilme (design.js, oring.js); seçilemediyse kordon. Contasız kutuda null.
 */
/**
 * IP durumu notu (V2.20): tasarımın geometrik IP kontrolleri (inceleme bulgularından; checklist.js ipStatus) ile tamamlanmış
 * kutunun fiziksel IP testi ayrı yazılır. findings null ise (inceleme yok) yalnız test notu. IP seçilmemişse null.
 */
export function ipTestNote(d, findings = null) {
  const ip = ipStatus(d, findings || []);
  if (!ip) return null;
  const geo = findings ? `${ip.label} geometrik kontrolleri (tasarım): ${ip.geo}. ` : '';
  return `${geo}Fiziksel IP testi yapılmadı: ${ip.label} ancak tamamlanmış kutunun IEC 60529 testiyle kanıtlanır.`;
}

export function sealNote(d) {
  const s = d?.sealing;
  if (!s) return null;
  const sg = s.groove;
  const sq = `%${Math.round(s.squeeze * 100)} sıkışma`;
  const o = s.oring;
  const seal = o
    ? `O-ring ${d2(o.id)} × ${d2(o.cs)}${o.material ? ` ${o.material}` : ''} (${sq}, iç duvara %${d1(o.stretch * 100)} gerilme)`
    : `Ø${d1(s.cord_d)} kordon (${sq})`;
  // Port kapaklı tasarımda IP yalnızca kapaklar takılıyken (Spec §2 anti-hedef; Kontrol IP-COVER-FIT ile aynı cümle)
  const cv = s.covers?.length ? ` ${s.label} yalnızca port kapakları takılı ve vidaları sıkılıyken geçerlidir.` : '';
  return `Conta kanalı ${d2(sg.width)} × ${d2(sg.depth)} mm, duvar üstünde orta eksende; ${seal}, ${s.label}.${cv}`;
}

function baseSheet(ctx) {
  const { views, design: d, rules } = ctx;
  const g = d.geometry;
  const datum = [g.center[0] - g.outer.L / 2, g.center[1] - g.outer.W / 2, g.z0];
  const panelItems = d.panel?.items || [];
  const wallPanel = panelItems.filter((it) => SIDE_VIEW[it.face] && Number.isFinite(it.x));
  const portSides = new Set([...d.ports.filter((p) => p.enabled).map((p) => p.side), ...wallPanel.map((it) => it.face)]);
  const elevKeys = ['front', 'right', ...(portSides.has('+Y') ? ['back'] : []), ...(portSides.has('-X') ? ['left'] : [])];
  const elevs = elevKeys.map((k) => prepView(k, views.base[k]));
  const top = prepView('top', views.base.top);

  // Yerleşim: 1. sıra ön + sağ; 2. sıra üst görünüş (ön ile X hizalı) ve yanında varsa arka/sol alt alta
  const region = { x: 22, y: 22, w: 168, h: 172 };
  const gap = 14;
  const [front, right, ...extras] = elevs;
  const extrasH = (sc) => extras.reduce((a, v) => a + sc * v.h, 0) + gap * Math.max(extras.length - 1, 0);
  const extrasW = (sc) => extras.reduce((a, v) => Math.max(a, sc * v.w), 0);
  const s = chooseScale((sc) => {
    const row1W = sc * front.w + gap + sc * right.w;
    const row2W = sc * top.w + gap + extrasW(sc);
    const height = sc * front.h + gap + Math.max(sc * top.h + 14, extrasH(sc));
    return Math.max(row1W, row2W) <= region.w && height <= region.h;
  });

  const out = [];
  const placed = {};
  placed.front = placeView(out, front, region.x, region.y, s, VIEW_LABEL.front);
  placed.right = placeView(out, right, region.x + s * front.w + gap, region.y, s, VIEW_LABEL.right);
  const topY = region.y + s * front.h + gap;
  placed.top = placeView(out, top, region.x, topY, s, `${VIEW_LABEL.top} (kapaksız)`);
  let ey = topY;
  for (const v of extras) {
    placed[v.key] = placeView(out, v, region.x + s * top.w + gap, ey, s, VIEW_LABEL[v.key]);
    ey += s * v.h + gap;
  }

  // Genel ölçüler
  const pt = placed.top;
  // Kulaklar varsa üst görünüş kutusu taban izidir (kulaklar dahil)
  const fpL = d.mount?.footprint?.L ?? d.outer.L;
  const fpW = d.mount?.footprint?.W ?? d.outer.W;
  dimH(out, pt.x0, pt.x1, pt.y1 + 7, pt.y1, fpL);
  dimV(out, pt.y0, pt.y1, pt.x1 + 7, pt.x1, fpW);
  const pf = placed.front;
  dimV(out, pf.y0, pf.y1, pf.x0 - 7, pf.x0, g.cavTop - g.z0);

  // Delikler (standoff) — üst görünüşte balon + merkez işareti
  const holeRows = [];
  d.standoffs.forEach((st, i) => {
    const [px, py] = pt.toPaper([st.x, st.y, 0]);
    centerMark(out, px, py, (st.holeD / 2) * s);
    const tx = px + (px < (pt.x0 + pt.x1) / 2 ? 6 : -6);
    balloon(out, px, py, tx, py - 5, `H${i + 1}`);
    holeRows.push([`H${i + 1}`, d2(st.x - datum[0]), d2(st.y - datum[1]), `Ø${d2(st.holeD)}`, d2(st.depth), `${st.screw} ${METHOD_NOTE[d.fasteningMethod] || ''}`]);
  });
  (d.geometry.cornerBosses || []).forEach((c, i) => {
    const [px, py] = pt.toPaper([c.x, c.y, 0]);
    centerMark(out, px, py, (c.holeD / 2) * s);
    balloon(out, px, py, px + (px < (pt.x0 + pt.x1) / 2 ? 6 : -6), py - 5, `C${i + 1}`);
    holeRows.push([`C${i + 1}`, d2(c.x - datum[0]), d2(c.y - datum[1]), `Ø${d2(c.holeD)}`, d2(c.depth), `${c.edge ? 'kenar' : 'köşe'} boss Ø${d1(c.od)}`]);
  });

  // Montaj delikleri (kulak / taban) — üst görünüşte merkez işareti + balon
  (d.mount?.holes || []).forEach((mh, i) => {
    const [px, py] = pt.toPaper([mh.x, mh.y, 0]);
    centerMark(out, px, py, (mh.d / 2) * s);
    balloon(out, px, py, px + (px < (pt.x0 + pt.x1) / 2 ? -6 : 6), py + 6, `M${i + 1}`);
    holeRows.push([`M${i + 1}`, d2(mh.x - datum[0]), d2(mh.y - datum[1]), `Ø${d2(mh.d)}${mh.slot ? `×${d1(mh.d + mh.slot)}` : ''}`, 'boydan', mh.kind === 'ear' ? 'montaj kulağı' : mh.kind === 'din' ? 'DIN klipsi (M3)' : 'taban montajı']);
  });

  // Port açıklıkları — ilgili görünüşte balon
  const portRows = [];
  d.ports.filter((p) => p.enabled).forEach((p, i) => {
    const vk = SIDE_VIEW[p.side];
    const zTop = Math.min(p.zHi, g.cavTop);
    const mid = (p.a0 + p.a1) / 2;
    const world = p.axis === 0 ? [p.dir > 0 ? 1e3 : -1e3, mid, (p.zLo + zTop) / 2] : [mid, p.dir > 0 ? 1e3 : -1e3, (p.zLo + zTop) / 2];
    if (placed[vk]) {
      const [px, py] = placed[vk].toPaper(world);
      balloon(out, px, py, px + 6, placed[vk].y1 + 5, `P${i + 1}`);
    }
    const along0 = p.a0 - datum[p.along];
    portRows.push([`P${i + 1}`, p.side, `${p.along === 0 ? 'X' : 'Y'} ${d1(along0)}`, d1(p.zLo - g.z0), `${d1(p.openWidth)} × ${d1(p.openHeight)}`,
      p.style === 'notch' ? 'Çentik' : `Pencere${p.r > 0.01 ? ` R${d1(p.r)}` : ''}`]);
  });

  // Taban açıklıkları (alttan takılan konnektörler) — üst görünüşte (kapaksız, tabandaki kesim görünür) balon A<i>
  const baseOpenRows = faceOpeningRows(out, d, 'base', pt, s, datum);

  // Panel elemanları — ilgili duvar görünüşünde merkez işareti + balon
  const panelRows = [];
  wallPanel.forEach((it, i) => {
    const vk = SIDE_VIEW[it.face];
    const label = `E${i + 1}`;
    if (placed[vk]) {
      const [px, py] = placed[vk].toPaper([it.x, it.y, it.z]);
      centerMark(out, px, py, (it.hole.d / 2) * s);
      balloon(out, px, py, px + 7, py - 7, label);
    }
    const along = it.face[1] === 'X' ? 1 : 0;
    panelRows.push([label, it.face, `${along === 0 ? 'X' : 'Y'} ${d1((along === 0 ? it.x : it.y) - datum[along])}`, d1(it.z - g.z0),
      it.hole.shape === 'D' ? `D Ø${d1(it.hole.d)}×${d1(it.hole.flat)}` : `Ø${d1(it.hole.d)}`,
      `${it.title}${it.spot ? ` · ${it.spot.side === 'inner' ? 'iç' : 'dış'} lamba Ø${d1(it.spot.d)}×${d1(it.spot.depth)}` : ''}`]);
  });

  // Sağ sütun: tablolar ve notlar (V2.20: sığmayan bölüm devam paftasına)
  const n = [
    ...toleranceNotes(rules, d),
    ...edgeNotes(d, 'base'),
    `Et kalınlığı ${d1(d.params.wall)} mm, taban ${d1(d.params.floor)} mm, iç köşe R${d2(d.params.rIn)}, dış köşe R${d2(d.params.rOut)}.`,
    `Açıklık konumu duvar boyunca sıfır noktasından, Z gövde altından ölçülür; açıklıklar konnektör + ${d1(rules.cutout_clearance_xy)} mm boşlukla (yuvarlak köşelerde de bu boşluk kalacak kadar büyütülmüş).`,
  ];
  if (d.edgeHold?.active && d.edgeHold.pads) n.push(`Kart kenarı tutucu: ${d.edgeHold.pads} alt destek kartı kenarından ${d1(d.edgeHold.info?.overlap ?? 2)} mm içeri taşır; kapakta ${d.edgeHold.pressers} baskı dili kartı üstten sıkıştırır.`);
  if (d.mount?.info) n.push(`Montaj delikleri (M): ${d.mount.holes.length} × Ø${d2(d.mount.info.d)}, aralık ${d.mount.info.spacing.filter((v) => v > 0.05).map(d1).join(' × ')} mm${d.mount.footprint ? `; kulaklarla taban izi ${d1(d.mount.footprint.L)} × ${d1(d.mount.footprint.W)} mm` : ''}.`);
  if (d.mount?.din && d.mount.info) {
    const mi = d.mount.info;
    n.push(`DIN ray klipsi (EN 60715 TS35, ayrı parça ${d1(mi.clipL)} × ${d1(mi.clipW)} mm, ray ${mi.axis === 0 ? 'X' : 'Y'} yönünde): kutuya içeriden 2 × M3×${mi.len}; esnek kilit dilleri ${mi.latchSide} tarafında. Klips STL/STEP ayrı indirilir.`);
  }
  if (panelRows.length) n.push('Panel delikleri (E): merkez konumu duvar boyunca sıfır noktasından, Z gövde altından; D-deliklerde düzlük üstte. Lamba, parçanın panel kalınlığı sınırı için yerel et inceltmedir.');
  if (baseOpenRows.length) n.push('Taban açıklıkları (A): merkez X ve Y sıfır noktasından; boyut X × Y yönünde, fiş ölçüsü ve boşluk dahil.');
  if (d.snap?.count) {
    const w0 = d.snap.windows[0];
    const sf = d.snap.force;
    const ww = d.snap.windows.map((w) => `${w.side} ${d1(w.a0 - (w.axis === 0 ? d.cavity.min[1] : d.cavity.min[0]))}–${d1(w.a1 - (w.axis === 0 ? d.cavity.min[1] : d.cavity.min[0]))}`).join(', ');
    n.push(`Geçme kancası pencereleri: ${d.snap.windows.length} × ${d1(w0.a1 - w0.a0)} × ${d1(w0.z1 - w0.z0)} mm, Z ${d1(w0.z0 - d.z.z0)}–${d1(w0.z1 - d.z.z0)} (gövde altından); duvar boyunca kavite köşesinden: ${ww}. Kanca dişi pencerenin üst kenarına oturur.${sf ? ` Takma kuvveti ≈ ${d1(sf.win[0])}–${d1(sf.win[1])} N; ${sf.lock ? 'kalıcı kanca çekerek sökülemez' : `sökme ≈ ${d1(sf.wout[0])}–${d1(sf.wout[1])} N`} (tahmini üst değer, ilk parçada denenmeli).` : ''}`);
  }
  const seal = sealNote(d);
  if (seal) n.push(seal);
  // Montaj paftası yoksa fiziksel IP testi notu gövdede (varsa montajda, tamamlanmış kutu)
  const ipn = ctx.views.assembly?.iso ? null : ipTestNote(d, ctx.review?.findings || null);
  if (ipn) n.push(ipn);
  if (rules.process === 'fdm') n.push('Baskı yönü: gövde ağzı yukarı; destek gerekmez.');
  const ins0 = d.standoffs[0]?.insert;
  if (d.fasteningMethod === 'insert' && d.standoffs.length) n.push(`İnsertler${ins0 ? ` (${ins0.id})` : ''} havya ile dik bastırılır; yüzeyle aynı hizada bitmeli.`);
  if (d.fasteningMethod === 'helicoil' && ins0) n.push(`Helicoil yuvaları: Ø${d2(ins0.drill)} matkap, ${d.standoffs[0].screw} STI kılavuz, girişte 90° havşa Ø${d2(ins0.csk)}; burç yüzeyden 0,25–0,5·P içeride, tang kırılır.`);
  if (d.fasteningMethod === 'nut' && ins0) n.push(ins0.shape === 'hex' ? `Somun cepleri tabandan: ${ins0.code} ${d.standoffs[0].screw} için altıgen cep (SW + boşluk); somun vidayla yukarı çekilir.` : `Kare somun yuvaları standoff yanında, kavite tarafına açık (${ins0.code} ${d.standoffs[0].screw}).`);
  if (d.fasteningMethod === 'standoff' && ins0) n.push(`Hazır aralayıcılar ${d.standoffs[0].screw} × ${d2(ins0.L)} SW ${d2(ins0.sw)} tabandaki geçiş deliklerine ${ins0.ends === 'ff' ? 'alttan vidayla' : 'altta somunla'} bağlanır.`);
  const cont = placeColumn(out, (size) => [
    { kind: 'table', title: 'DELİK TABLOSU', rows: holeRows, cols: [
      { label: 'No', w: 8 }, { label: 'X', w: 12 }, { label: 'Y', w: 12 }, { label: 'Çap', w: 12 }, { label: 'Derinlik', w: 14 }, { label: 'Not', w: 34 }] },
    { kind: 'table', title: 'AÇIKLIK TABLOSU', rows: portRows, cols: [
      { label: 'No', w: 8 }, { label: 'Duvar', w: 10 }, { label: 'Konum', w: 15 }, { label: 'Z', w: 10 }, { label: 'G × Y', w: 22 }, { label: 'Tip', w: 27 }] },
    { kind: 'table', title: 'AÇIKLIK TABLOSU (TABAN)', rows: baseOpenRows, cols: FACE_OPEN_COLS },
    { kind: 'table', title: 'PANEL DELİKLERİ', rows: panelRows, cols: [
      { label: 'No', w: 8 }, { label: 'Duvar', w: 10 }, { label: 'Konum', w: 15 }, { label: 'Z', w: 10 }, { label: 'Delik', w: 20 }, { label: 'Parça', w: 29 }] },
    { kind: 'notes', title: 'NOTLAR', items: n, size },
    { kind: 'notes', title: 'BAĞLANTI ELEMANLARI', items: d.bom || [], size: Math.min(size, 2.0) },
  ]);
  return { title: 'Gövde', out, scale: s, part: 'GÖVDE', info: ctx.info, cont };
}

function lidSheet(ctx) {
  const { views, design: d } = ctx;
  // Kapak ayrı malzemeden olabilir: kurallar, tolerans notları ve antet kapak malzemesine göre
  const rules = ctx.lidRules || ctx.rules;
  const dl = d.lidTolerance ? { ...d, tolerance: d.lidTolerance } : d;
  const g = d.geometry;
  const datum = [g.center[0] - g.outer.L / 2, g.center[1] - g.outer.W / 2, g.z0];
  const front = prepView('front', views.lid.front);
  const top = prepView('top', views.lid.top);
  const bottom = prepView('bottom', views.lid.bottom);

  const region = { x: 24, y: 22, w: 160, h: 172 };
  const gap = 14;
  const s = chooseScale((sc) => sc * (top.w + bottom.w) + gap <= region.w && sc * front.h + gap + sc * top.h + 14 <= region.h);

  const out = [];
  const pf = placeView(out, front, region.x, region.y, s, VIEW_LABEL.front);
  const rowY = region.y + s * front.h + gap;
  const pt = placeView(out, top, region.x, rowY, s, VIEW_LABEL.top);
  const pb = placeView(out, bottom, region.x + s * top.w + gap, rowY, s, `${VIEW_LABEL.bottom} (iç yüz)`);

  dimH(out, pt.x0, pt.x1, pt.y1 + 7, pt.y1, d.outer.L);
  dimV(out, pt.y0, pt.y1, pt.x0 - 7, pt.x0, d.outer.W);
  dimV(out, pf.y0, pf.y1, pf.x0 - 7, pf.x0, front.h);

  const rows = [];
  d.lidTubes.forEach((t, i) => {
    const [px, py] = pt.toPaper([t.x, t.y, 0]);
    centerMark(out, px, py, (t.holeD / 2) * s);
    balloon(out, px, py, px + (px < (pt.x0 + pt.x1) / 2 ? 6 : -6), py - 5, `K${i + 1}`);
    rows.push([`K${i + 1}`, d2(t.x - datum[0]), d2(t.y - datum[1]), `Ø${d2(t.holeD)}`,
      t.countersink ? `havşa Ø${d2(t.countersink.dTop)}` : 'boydan boya',
      t.countersink ? `90° · boru Ø${d1(t.od)}` : t.counterbore ? `oyuk Ø${d1(t.counterbore.d)}×${d1(t.counterbore.depth)}` : `boru Ø${d1(t.od)}`]);
  });
  (d.geometry.lidHoles || []).forEach((hh, i) => {
    const [px, py] = pt.toPaper([hh.x, hh.y, 0]);
    centerMark(out, px, py, (hh.holeD / 2) * s);
    balloon(out, px, py, px + (px < (pt.x0 + pt.x1) / 2 ? 6 : -6), py - 5, `C${i + 1}`);
    rows.push([`C${i + 1}`, d2(hh.x - datum[0]), d2(hh.y - datum[1]), `Ø${d2(hh.holeD)}`,
      hh.countersink ? `havşa Ø${d2(hh.countersink.dTop)}` : hh.counterbore ? `oyuk Ø${d1(hh.counterbore.d)}` : 'boydan boya',
      `köşe vidası${hh.pad ? ` · yastık ${d1(hh.pad.h)}` : ''}`]);
  });

  // Panel elemanları kapakta (rakor, basınç elemanı, özel delik) ve ışık boruları
  let ei = 0;
  for (const it of d.panel?.items || []) {
    if (it.face !== 'lid') continue;
    const pts = it.kind === 'lightpipe' ? (it.positions || []).map((q) => ({ x: q.x, y: q.y, note: `${it.title}, L ${d1(q.L)}` }))
      : Number.isFinite(it.x) ? [{ x: it.x, y: it.y, note: `${it.title}${it.spot ? ` · iç lamba Ø${d1(it.spot.d)}×${d1(it.spot.depth)}` : ''}` }] : [];
    for (const q of pts) {
      const label = `${it.kind === 'lightpipe' ? 'L' : 'E'}${++ei}`;
      const [px, py] = pt.toPaper([q.x, q.y, 0]);
      centerMark(out, px, py, (it.hole.d / 2) * s);
      balloon(out, px, py, px + (px < (pt.x0 + pt.x1) / 2 ? 6 : -6), py + 5, label);
      rows.push([label, d2(q.x - datum[0]), d2(q.y - datum[1]),
        it.hole.shape === 'D' ? `D Ø${d1(it.hole.d)}` : `Ø${d2(it.hole.d)}`, it.hole.shape === 'D' ? `düzlük ${d1(it.hole.flat)}` : 'boydan boya', q.note]);
    }
  }

  // Kapak açıklıkları (üstten takılan konnektörler, düğmeler) — üst görünüşte balon A<i>
  const openRows = faceOpeningRows(out, d, 'lid', pt, s, datum);
  const n = [
    ...toleranceNotes(rules, dl, 'lid'),
    ...edgeNotes(d, 'lid'),
    `Kapak kalınlığı ${d1(d.params.lidT)} mm. Konumlandırma dili ${d1(d.params.lipT)} mm, gövdeye ${d2(d.params.fit)} mm boşlukla oturur.`,
    'Delik koordinatları gövde ile aynı sıfır noktasına göredir.',
    ...(openRows.length ? ['Kapak açıklıkları (A): merkez X ve Y sıfır noktasından; boyut X × Y yönünde, fiş ölçüsü ve boşluk dahil; kenara açık açıklık kapak kenarından açılır.'] : []),
  ];
  const sunk = d.lidTubes.some((t) => t.countersink);
  // Bombeli havşa başı (ISO 7047 / ISO 7051): havşa kenarı kapakla aynı hizada, bombe f kadar yukarıda
  const domeF = Math.max(0, ...(d.screws || []).filter((s) => s.lid).map((s) => s.head_f || 0));
  if (sunk || domeF > 0) n.push(domeF > 0 ? `Havşalar 90°; vida başının havşa kenarı kapak üst yüzüyle aynı hizada, bombesi ${d2(domeF)} mm yukarıda kalır.` : 'Havşalar 90°; vida başı kapak üst yüzüyle aynı hizada kalır.');
  if (d.sealing) {
    n.push(`Kapağın alt yüzü conta yüzeyidir: düz ve çiziksiz olmalı. ${sunk ? 'Havşalara sıvı sızdırmazlık.' : 'Vida başlarına sızdırmazlık pulu.'}`);
  }
  if (rules.process === 'fdm') n.push('Baskı yönü: kapağın dış yüzü tablaya; borular ve dil yukarı.');
  const cont = placeColumn(out, (size) => [
    { kind: 'table', title: 'DELİK TABLOSU (KAPAK)', rows, cols: [
      { label: 'No', w: 8 }, { label: 'X', w: 12 }, { label: 'Y', w: 12 }, { label: 'Çap', w: 12 }, { label: 'Tip', w: 20 }, { label: 'Not', w: 28 }] },
    { kind: 'table', title: 'AÇIKLIK TABLOSU (KAPAK)', rows: openRows, cols: FACE_OPEN_COLS },
    { kind: 'notes', title: 'NOTLAR', items: n, size },
  ]);
  const info = { ...ctx.info, material: ctx.info.lidMaterial || ctx.info.material, process: ctx.info.lidProcess || ctx.info.process };
  return { title: 'Kapak', out, scale: s, part: 'KAPAK', info, cont };
}

/**
 * Montaj paftasının satırları; poz numaraları BOM CSV ile aynıdır: 1 gövde, 2 kapak, (varsa) DIN klipsi, sonra bağlantı ve
 * panel elemanları ile O-ring. at: balon noktası (toplu hâlde), move: patlatılmış görünüşteki kaydırma [dx, dy, dz]
 * (assembly.js assemblyMove; cad-worker explodedAssembly aynı değeri kullanır: port kapağı ve elemanları duvar normali boyunca,
 * ötekiler düşey), lift = move[2]. Port kapağı elemanlarının adına "(port kapağı)" eklenir (kutunun aynı ölçülü pulu, vidası
 * ya da insert'iyle karışmasın; birden çok kapakta numarasıyla). Balon yalnızca konumu olan satırlara konur.
 */
export function assemblyRows(d, info, e) {
  const g = d.geometry;
  const [cx, cy] = g.center;
  const row = (r, part, face) => {
    const move = assemblyMove(part, e, face);
    return { ...r, move, lift: move[2] };
  };
  const coverNo = new Map((g.covers || []).map((cv, i) => [cv.id, i + 1]));
  const many = coverNo.size > 1;
  const nameOf = (p) => {
    const n = p.cover !== undefined && p.cover !== null ? coverNo.get(p.cover) : undefined;
    if (!n) return p.name;
    if (p.kind === 'cover') return many ? `${p.name} ${n}` : p.name;
    return `${p.name} (port kapağı${many ? ` ${n}` : ''})`;
  };
  return [
    row({ name: 'Gövde', qty: 1, std: '', material: info.material, at: [cx, cy - g.outer.W / 2, g.z0 + (g.cavTop - g.z0) * 0.45] }, 'base'),
    row({ name: 'Kapak', qty: 1, std: '', material: info.lidMaterial || info.material, at: [cx + g.outer.L * 0.3, cy, g.zTop] }, 'lid'),
    ...(g.din ? [row({ name: 'DIN ray klipsi', qty: 1, std: 'EN 60715 TS35', material: info.material, at: [cx, cy, g.z0 - g.din.tp - 2] }, 'clip')] : []),
    ...(d.parts || []).map((p) => row({
      name: nameOf(p), qty: p.qty, std: [p.standard, p.size + (p.length ? '×' + d1(p.length) : '')].filter(Boolean).join(' '),
      material: p.material, at: p.at, part: p,
    }, p.part, p.face)),
  ];
}

/**
 * Montaj paftası notu: patlatılmış görünüşteki kaydırmalar (O-ring varsa gövdeyle kapağın arasında; port kapağı varsa duvarına
 * dik, O-ring'i kapakla duvarın arasında, vidaları ve pulları kapağın dışında; değerler assemblyMove'dan)
 */
export function explodeNote(d, e) {
  const seal = (d.parts || []).some((p) => p.part === 'seal');
  const base = `Patlatılmış görünüş: kapak ve kapak elemanları ${d1(e)} mm${seal ? `, O-ring ${d1(assemblyLift('seal', e))} mm` : ''} yukarı kaydırılmıştır.`;
  const covers = d.geometry?.covers || [];
  if (!covers.length) return base;
  const face = covers[0].face;
  const dist = (part) => d1(Math.hypot(...assemblyMove(part, e, face)));
  const washer = (d.sealing?.covers || []).some((c) => c.fastener?.washer);
  return `${base} ${covers.length > 1 ? 'Port kapakları' : 'Port kapağı'} duvara dik ${dist('cover')} mm, O-ring'i ${dist('coverSeal')} mm, vidaları${washer ? ' ve pulları' : ''} ${dist('coverFix')} mm dışa kaydırılmıştır.`;
}

/** Montaj paftası: patlatılmış izometrik görünüş, balonlar ve parça listesi (satırlar assemblyRows) */
function assemblySheet(ctx) {
  const { views, design: d } = ctx;
  const iso = prepView('iso', views.assembly.iso);
  const e = ctx.explode || 0;
  const region = { x: 16, y: 24, w: 168, h: 168 };
  const margin = 12;
  const s = chooseScale((sc) => sc * iso.w + 2 * margin <= region.w && sc * iso.h + 2 * margin <= region.h);
  const out = [];
  const ox = region.x + (region.w - s * iso.w) / 2;
  const oy = region.y + (region.h - s * iso.h) / 2;
  // Başlık balon halkasının dışında (sol üst köşe), görünüş etiketsiz
  const pv = placeView(out, iso, ox, oy, s, '');
  out.push(text(region.x, region.y - 4, 'MONTAJ (PATLATILMIŞ İZOMETRİK)', 2.6, { bold: true }));

  const rows = assemblyRows(d, ctx.info, e);

  // Balon yerleşimi: noktadan görünüş merkezinden dışa doğru, görünüş kutusunun 8 mm dışındaki dikdörtgen üzerine;
  // çakışan balonlar dikdörtgen çevresi boyunca kaydırılır
  const bx0 = pv.x0 - 8, by0 = pv.y0 - 8, bx1 = pv.x1 + 8, by1 = pv.y1 + 8;
  const bw = bx1 - bx0, bh = by1 - by0, per = 2 * (bw + bh);
  const fromS = (t) => {
    let u = ((t % per) + per) % per;
    if (u < bw) return [bx0 + u, by0];
    u -= bw; if (u < bh) return [bx1, by0 + u];
    u -= bh; if (u < bw) return [bx1 - u, by1];
    u -= bw; return [bx0, by1 - u];
  };
  const toS = ([x, y]) => {
    if (Math.abs(y - by0) < 1e-6) return x - bx0;
    if (Math.abs(x - bx1) < 1e-6) return bw + (y - by0);
    if (Math.abs(y - by1) < 1e-6) return bw + bh + (bx1 - x);
    return 2 * bw + bh + (by1 - y);
  };
  const mx = (pv.x0 + pv.x1) / 2, my = (pv.y0 + pv.y1) / 2;
  const placed = [];
  const marks = [];
  rows.forEach((r, i) => {
    if (!r.at) return;
    const [px, py] = pv.toPaper([r.at[0] + r.move[0], r.at[1] + r.move[1], r.at[2] + r.move[2]]);
    let dx = px - mx, dy = py - my;
    if (Math.hypot(dx, dy) < 1e-6) dx = 1;
    const k = 1 / Math.max(Math.abs(dx) / (bw / 2), Math.abs(dy) / (bh / 2));
    marks.push({ i, px, py, sPos: toS([mx + dx * k, my + dy * k]) });
  });
  marks.sort((a, b) => a.sPos - b.sPos);
  for (const m of marks) {
    let t = m.sPos;
    for (let guard = 0; guard < 80 && placed.some((q) => Math.hypot(q[0] - fromS(t)[0], q[1] - fromS(t)[1]) < 5.6); guard++) t += 2;
    const [tx, ty] = fromS(t);
    placed.push([tx, ty]);
    balloon(out, m.px, m.py, tx, ty, String(m.i + 1));
  }

  // Parça listesi (sağ sütun; V2.20: uzun ad ve ölçü satırlara bölünür, kısaltılmaz)
  const pref = ctx.preferred || [];
  const hasPref = pref.length > 0;
  const cols = hasPref
    ? [{ label: 'Poz', w: 7 }, { label: 'Adet', w: 7 }, { label: 'Tanım', w: 31 }, { label: 'Standart / ölçü', w: 25 }, { label: 'Stok kodu', w: 23 }]
    : [{ label: 'Poz', w: 7 }, { label: 'Adet', w: 7 }, { label: 'Tanım', w: 36 }, { label: 'Standart / ölçü', w: 26 }, { label: 'Malzeme', w: 17 }];
  const tRows = rows.map((r, i) => {
    const last = hasPref ? (r.part ? (matchPref(r.part, pref)?.stock || '—') : '') : r.material || '';
    return [String(i + 1), String(r.qty), String(r.name ?? ''), String(r.std ?? ''), String(last ?? '')];
  });
  const tq = (d.bom || []).find((l) => l.startsWith('Sıkma torku'));
  const ins = insertNote(d.ports || []);
  const gln = glandNote(d.ports || []);
  const n = [
    explodeNote(d, e),
    ...(ins ? [ins] : []),
    ...(gln ? [gln] : []),
    'Bağlantı elemanları basitleştirilmiş gösterilir (diş ve tahrik izi yok); ölçüler standart tablolardandır.',
  ];
  if (tq) n.push(tq);
  const ipn = ipTestNote(d, ctx.review?.findings || null);
  if (ipn) n.push(ipn);
  const cont = placeColumn(out, (size) => [
    { kind: 'table', title: 'PARÇA LİSTESİ', rows: tRows, cols },
    { kind: 'notes', title: 'NOTLAR', items: n, size },
  ]);
  return { title: 'Montaj', out, scale: s, part: 'MONTAJ', info: ctx.info, cont };
}

/* ---------- Port kapakları paftası (V2.9; kapak gövdesi design.js geometry.covers[i].body = ipport.js coverBody) ---------- */

const FACE_TR = { '+X': '+X', '-X': '−X', '+Y': '+Y', '-Y': '−Y' };
// ISO 5455 ölçekleri; tek paftaya sığdırmada yalnızca ≥ 1:1 denenir (küçük ölçekte kanal ve O-ring okunmaz)
const COVER_SCALES = [5, 2, 1, 0.5, 0.2, 0.1];
// Çizim alanı: sağ sütun (tablo, notlar) x 194'ten; antet x 167…287, y 172…200 (bloklar antede uzanırsa alan y 168'de biter)
const CV_AREA = { x: 22, y: 24, w: 168, h: 170, hLow: 144, xTitle: 165 };
const CHAIN = 'stroke-dasharray="2 0.6 0.4 0.6"';

/** Merkezden dz uzaklıktaki kesitte yuvarlatılmış dikdörtgenin (L kesit yönünde, W dik yönde, köşe r) yarı uzunluğu; kesmiyorsa null */
function rrHalf(L, W, r, dz) {
  const d = Math.abs(dz);
  if (d > W / 2 + 1e-9) return null;
  const rr = Math.max(0, Math.min(r, L / 2, W / 2));
  const over = d - (W / 2 - rr);
  return over <= 0 ? L / 2 : L / 2 - rr + Math.sqrt(Math.max(0, rr * rr - over * over));
}

/** Kağıtta yuvarlatılmış dikdörtgen yolu: merkez (cx, cy), genişlik w, yükseklik h, köşe r */
function rrPath(cx, cy, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  if (rr < 1e-6) return `M${r3(x0)} ${r3(y0)}H${r3(x1)}V${r3(y1)}H${r3(x0)}Z`;
  const A = (x, y) => `A${r3(rr)} ${r3(rr)} 0 0 1 ${r3(x)} ${r3(y)}`;
  return `M${r3(x0 + rr)} ${r3(y0)}H${r3(x1 - rr)}${A(x1, y0 + rr)}V${r3(y1 - rr)}${A(x1 - rr, y1)}H${r3(x0 + rr)}${A(x0, y1 - rr)}V${r3(y0 + rr)}${A(x0 + rr, y0)}Z`;
}

/** 45° kesit taraması: dışbükey hücrelerin (kağıt köşe listeleri) içinde x + y = (k + ½)·sp çizgileri (komşu hücrelerde kesintisiz) */
function hatch(out, cells, sp = 1.3) {
  let d = '';
  for (const poly of cells) {
    const vs = poly.map(([x, y]) => x + y);
    const hi = Math.max(...vs);
    for (let c = (Math.floor(Math.min(...vs) / sp) + 0.5) * sp; c < hi; c += sp) {
      const pts = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const fa = a[0] + a[1] - c;
        const fb = b[0] + b[1] - c;
        if ((fa <= 0 && fb > 0) || (fa > 0 && fb <= 0)) {
          const t = fa / (fa - fb);
          pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      if (pts.length < 2) continue;
      pts.sort((p, q) => p[0] - q[0]);
      const [p, q] = [pts[0], pts[pts.length - 1]];
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.05) d += `M${r3(p[0])} ${r3(p[1])}L${r3(q[0])} ${r3(q[1])}`;
    }
  }
  if (d) out.push(`<path d="${d}" fill="none" stroke="#000" stroke-width="0.13"/>`);
}

/**
 * Port kapağının vidalardan geçen kesiti (b: coverBody; cs: O-ring kesiti). Yerel s kesit çizgisi boyunca (duvar a'sı ya da z),
 * t dış yüzden içe (0 … T); kanal iç yüzde (t = T − derinlik … T). Vidalar aynı z'deyse (yan vidalı) kesit a boyunca, aynı a'daysa
 * (üst/alt vidalı) z boyunca. Katı, deliklerle ayrılmış parçalardır; her parçanın üst çizgisi dış yüz (havşa varsa pahlı), alt
 * çizgisi iç yüz (kanal çentikli). O-ring serbest hâlde: kanal tabanına ve iç duvarına değer (dış basınçta), iç yüzden cs − derinlik
 * taşar. Dönüş: { alongA, at, c (merkez), p0, p1, T, depth, hi, ho (kanal iç/dış duvarının merkezden uzaklığı; kesmiyorsa null),
 * pieces: [{ poly, cells }], rings: [{ s, t, r }], holes: [{ s, r, R, dc }] }
 */
export function coverSection(b, cs = 0) {
  const holes = b.holes || [];
  const alongA = holes.length < 2 || holes.every((h) => Math.abs(h.z - holes[0].z) < 1e-6);
  const p = b.plate;
  const c = alongA ? p.ac : p.zc;
  const at = holes.length ? (alongA ? holes[0].z : holes[0].a) : alongA ? p.zc : p.ac;
  const dz = at - (alongA ? p.zc : p.ac);
  const ext = (q) => rrHalf(alongA ? q.L : q.W, alongA ? q.W : q.L, q.r, dz);
  const hp = ext(p) ?? 0;
  const p0 = c - hp;
  const p1 = c + hp;
  const T = b.n1 - b.n0;
  const depth = b.groove.n1 - b.groove.n0;
  const ho = ext(b.groove.outer);
  const hi = ext(b.groove.inner);
  const notches = ho === null ? [] : hi === null ? [[c - ho, c + ho]] : [[c - ho, c - hi], [c + hi, c + ho]];
  const hs = holes.filter((h) => Math.abs((alongA ? h.z : h.a) - at) < 1e-6)
    .map((h) => ({ s: alongA ? h.a : h.z, r: h.r, R: h.csk ? h.csk.dTop / 2 : 0, dc: h.csk ? h.csk.depth : 0 }))
    .sort((u, v) => u.s - v.s);
  const tTop = (s) => Math.max(0, ...hs.filter((h) => h.R > h.r && Math.abs(s - h.s) < h.R).map((h) => (h.dc * (h.R - Math.abs(s - h.s))) / (h.R - h.r)));
  const bot = (s) => (notches.some(([u, v]) => s > u && s < v) ? T - depth : T);
  const pieces = [];
  let left = p0;
  for (const [h0, h1] of [...hs.map((h) => [h.s - h.r, h.s + h.r]), [p1, p1]]) {
    const right = Math.min(h0, p1);
    if (right - left > 1e-6) {
      const xs = [left, right, ...notches.flat(), ...hs.filter((h) => h.R > h.r).flatMap((h) => [h.s - h.R, h.s + h.R])]
        .filter((x) => x >= left - 1e-9 && x <= right + 1e-9).sort((u, v) => u - v)
        .filter((x, i, arr) => i === 0 || x - arr[i - 1] > 1e-6);
      const poly = xs.map((x) => [x, tTop(x)]);
      const cells = [];
      for (let i = xs.length - 2; i >= 0; i--) {
        const bt = bot((xs[i] + xs[i + 1]) / 2);
        for (const q of [[xs[i + 1], bt], [xs[i], bt]]) {
          const last = poly[poly.length - 1];
          if (Math.abs(last[0] - q[0]) > 1e-9 || Math.abs(last[1] - q[1]) > 1e-9) poly.push(q);
        }
        if (bt > Math.max(tTop(xs[i]), tTop(xs[i + 1])) + 1e-9) cells.push([[xs[i], tTop(xs[i])], [xs[i + 1], tTop(xs[i + 1])], [xs[i + 1], bt], [xs[i], bt]]);
      }
      pieces.push({ poly, cells });
    }
    left = Math.max(left, h1);
  }
  const rings = cs > 0 && hi !== null && ho !== null
    ? [{ s: c - hi - cs / 2, t: T - depth + cs / 2, r: cs / 2 }, { s: c + hi + cs / 2, t: T - depth + cs / 2, r: cs / 2 }]
    : [];
  return { alongA, at, c, p0, p1, T, depth, hi, ho, pieces, rings, holes: hs };
}

/** Çokgeni f(p) ≥ 0 yarı düzlemine kırpar (f doğrusal; Sutherland–Hodgman). İçbükey çokgende fazladan kenarlar kırpma sınırı üstündedir. */
function clipHalf(poly, f) {
  const res = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const [fp, fq] = [f(p), f(q)];
    if (fp >= 0) res.push(p);
    if ((fp >= 0) !== (fq >= 0)) res.push([p[0] + ((q[0] - p[0]) * fp) / (fp - fq), p[1] + ((q[1] - p[1]) * fp) / (fp - fq)]);
  }
  return res;
}

/** Çokgeni (yerel s, t) s ∈ [sa, sb] bandına kırpar */
const clipBand = (poly, sa, sb) => clipHalf(clipHalf(poly, (p) => p[0] - sa + 1e-9), (p) => sb + 1e-9 - p[0]);

/** Kapak çizim alanına (genişlik w, yükseklik h) sığar mı: blok antede uzanırsa alan antedin üstünde biter */
const cvFits = (w, h) => w <= CV_AREA.w + 1e-9 && h <= (CV_AREA.x + w <= CV_AREA.xTitle ? CV_AREA.h : CV_AREA.hLow) + 1e-9;
// Kesit ve detay harfleri (I ve O rakamlarla karışmasın diye yok); paftada her kesite ve detaya ayrı harf
const CV_LETTERS = 'ABCDEFGHJKLMNPRSTUVWYZ';
// Kanal detayının ölçek (ISO 5455) ve yer seçenekleri: önce bloğun yanında, sonra altında, büyük ölçek önce; paftanınkinden büyük olmalı
const DETAIL_OPTS = [[10, 'right'], [5, 'right'], [10, 'below'], [5, 'below'], [2, 'right'], [2, 'below']];

/**
 * Kanal detayı (ISO 128-3 detay görünüşü: kesitte ince daire ve harf, detay büyük ölçekte): kesitin bir ucunda kanal, O-ring
 * ve kenar payı. Pencere yerel s'de kanal iç duvarının biraz içinden (vida deliğine varmadan; o yan kırık çizgiyle biter) plaka
 * kenarının 0,6 mm dışına kadar. Kağıtta u kırıktan plaka kenarına, v iç yüz (kanal) tarafından dış yüze; yan vidalıda u yatay
 * (plaka kenarı sağda), üst/alt vidalıda düşey (plaka kenarı altta). Ölçüler: kanal genişliği ve kenar payı (iç yüz tarafında
 * zincir), kanal derinliği ve kalınlık (plaka kenarı tarafında). caption: O-ring yazısı satırları. Kanal kesilmiyorsa null.
 */
function coverDetail(sec, side, sgn, cs, caption, DS) {
  if (sec.hi === null || sec.ho === null) return null;
  const k = side && sgn > 0 ? 1 : -1;
  const wallIn = sec.c + k * sec.hi;
  const wallOut = sec.c + k * sec.ho;
  const pEnd = k > 0 ? sec.p1 : sec.p0;
  const gap = Math.min(Infinity, ...sec.holes.map((q) => k * (wallIn - q.s) - Math.max(q.r, q.R)));
  const sBrk = wallIn - k * Math.min(1.5, Math.max(0.5, gap - 0.3));
  const [sa, sb] = k > 0 ? [sBrk, pEnd + 0.6] : [pEnd - 0.6, sBrk];
  const prot = Math.max(0, cs - sec.depth);
  const top = sec.T + prot + 0.4;
  const U = (s) => DS * k * (s - sBrk);
  const V = (t) => DS * (top - t);
  const uEnd = U(pEnd);
  const textW = (str, size, f = 0.56) => str.length * size * f;
  // Çizimin detay köşesine göre başlangıcı: yan vidalıda üstte etiket ve zincir ölçü, üst/alt vidalıda solda zincir ölçü
  const [ox, oy] = side ? [1.5, 9.5 - 0.4 * DS] : [6.3 - 0.4 * DS, 5];
  const capY = side ? oy + V(0) + 5.5 : oy + uEnd + 16;
  const w = Math.max(textW('DETAY B (10:1)', 2.6, 0.6), ...caption.map((c) => textW(c, 2.2)), side ? ox + uEnd + 12 : ox + V(-0.4) + 1.5);
  const h = caption.length ? capY + 3.2 * (caption.length - 1) + 1 : side ? oy + V(0) + 2 : oy + uEnd + 12.5;
  const draw = (out, x0, y0, letter) => {
    const P = (u, v) => (side ? [x0 + ox + u, y0 + oy + v] : [x0 + ox + v, y0 + oy + u]);
    const MD = (s, t) => P(U(s), V(t));
    out.push(text(x0, y0 + 2.6, `DETAY ${letter} (${scaleText(DS)})`, 2.6, { bold: true }));
    // Katı: kesit parçaları pencereye kırpılır; pencere sınırındaki kenarlar çizilmez (kırık tarafında kırık çizgi var)
    const seg = [];
    for (const pc of sec.pieces) {
      const cp = clipBand(pc.poly, sa, sb);
      for (let i = 0; cp.length > 2 && i < cp.length; i++) {
        const [p, q] = [cp[i], cp[(i + 1) % cp.length]];
        const onB = (v) => Math.abs(p[0] - v) < 1e-6 && Math.abs(q[0] - v) < 1e-6;
        if (onB(sa) || onB(sb) || Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6) continue;
        const [a, b] = MD(p[0], p[1]);
        const [c, d] = MD(q[0], q[1]);
        seg.push(`M${r3(a)} ${r3(b)}L${r3(c)} ${r3(d)}`);
      }
    }
    if (seg.length) out.push(`<path d="${seg.join('')}" fill="none" stroke="#000" stroke-width="${STROKE_VISIBLE}" stroke-linecap="round"/>`);
    // Kırık çizgi (ISO 128-2 01.1, zikzaklı): u = 0'da iç yüzden dış yüze, iki yüzden 1,5 mm taşar; ortada Z dişi
    const [vT, v0] = [V(sec.T), V(0)];
    const vm = (vT + v0) / 2;
    const hz = Math.min(1.5, (v0 - vT) / 3);
    const az = 0.8 * hz;
    const Z = [[0, vm - hz], [az, vm - hz / 3], [-az, vm + hz / 3], [0, vm + hz]];
    const zz = [[0, vT - 1.5], ...Z, [0, v0 + 1.5]].map(([u, v]) => P(u, v));
    out.push(`<path d="M${zz.map(([a, b]) => `${r3(a)} ${r3(b)}`).join('L')}" fill="none" stroke="#000" stroke-width="${STROKE_THIN}"/>`);
    // Tarama kırık çizgiye kadar: her hücre (u, v)'de kırık çizginin plaka tarafındaki dışbükey bölgelere (Z'nin üstü, iki dişi, altı) kırpılır
    const side2 = (A, B) => (p) => (B[1] - A[1]) * (p[0] - A[0]) - (B[0] - A[0]) * (p[1] - A[1]);
    const zones = [
      [(p) => p[0], (p) => Z[0][1] - p[1]],
      [(p) => p[1] - Z[0][1], (p) => Z[1][1] - p[1], side2(Z[0], Z[1])],
      [(p) => p[1] - Z[1][1], (p) => Z[3][1] - p[1], side2(Z[1], Z[2]), side2(Z[2], Z[3])],
      [(p) => p[0], (p) => p[1] - Z[3][1]],
    ];
    const cells = [];
    for (const cl of sec.pieces.flatMap((pc) => pc.cells)) {
      const uv = cl.map(([s, t]) => [U(s), V(t)]);
      for (const zn of zones) {
        const cc = zn.reduce((poly, f) => (poly.length > 2 ? clipHalf(poly, f) : poly), uv);
        if (cc.length > 2) cells.push(cc.map(([u, v]) => P(u, v)));
      }
    }
    hatch(out, cells, 2);
    const rg = sec.rings.find((q) => k * (q.s - sec.c) > 0);
    if (rg) {
      const [u, v] = MD(rg.s, rg.t);
      out.push(`<circle cx="${r3(u)}" cy="${r3(v)}" r="${r3(DS * rg.r)}" fill="#000"/>`);
    }
    // Ölçüler
    const gw = sec.ho - sec.hi;
    const land = Math.abs(pEnd - wallOut);
    const [xIn, yIn] = MD(wallIn, sec.T);
    const [xOut, yOut] = MD(wallOut, sec.T);
    const [xEnd, yEnd] = MD(pEnd, sec.T);
    const [xBot, yBot] = MD(wallOut, sec.T - sec.depth);
    const [x0f, y0f] = MD(pEnd, 0);
    const [xd, yd] = P(0, V(sec.T + prot) - 2.5);
    if (side) {
      dimH(out, xIn, xOut, yd, yIn, gw, d2);
      dimH(out, xOut, xEnd, yd, yIn, land, d2);
      dimV(out, yEnd, yBot, xEnd + 5, [xEnd, xBot], sec.depth, d2);
      dimV(out, yEnd, y0f, xEnd + 11, xEnd, sec.T, d2);
    } else {
      dimV(out, yIn, yOut, xd, xIn, gw, d2);
      dimV(out, yOut, yEnd, xd, xIn, land, d2);
      dimH(out, xEnd, xBot, yEnd + 5, [yEnd, yBot], sec.depth, d2);
      dimH(out, xEnd, x0f, yEnd + 11, yEnd, sec.T, d2);
    }
    caption.forEach((c, i) => out.push(text(x0, y0 + capY + 3.2 * i, c, 2.2)));
  };
  // Kesitte detay işareti: kanal ile plaka kenarı arasını saran ince daire ve harf (yan vidalıda sağ üstte, üst/alt vidalıda sağ altta)
  const mark = (out, M, sc, letter) => {
    const [cx, cy] = M((wallIn + pEnd) / 2, (sec.T + prot) / 2);
    const R = (sc / 2) * Math.max(Math.abs(pEnd - wallIn) + 1, sec.T + prot + 0.8);
    const e = R * 0.71 + 1;
    out.push(`<circle cx="${r3(cx)}" cy="${r3(cy)}" r="${r3(R)}" fill="none" stroke="#000" stroke-width="${STROKE_THIN}"/>`);
    out.push(text(cx + e, side ? cy - e : cy + e + 2.4, letter, 2.8, { bold: true }));
  };
  return { DS, w, h, draw, mark };
}

/**
 * Bir kapağın çizim bloğu ölçek sc'de: dış yüz görünüşü (plaka, kesikli iç ve dış kanal, delikler, kesit çizgisi) ve vidalardan
 * geçen kesit (ISO 128 / ISO E: yan vidalıda kesit altta, üst/alt vidalıda sağda; kanallı iç yüz görünüşe bakar); yanında ya da
 * altında kanal detayı (coverDetail; sığmazsa yok, kalınlık kesitte ölçülür). Görünüşte vida aralığı zinciri, toplam boy, dik
 * yönde toplam ve delik çağrısı. draw(out, x, y, no, ls, ld): ls kesit, ld detay harfi.
 */
function coverBlock(cv, sc, sx) {
  const b = cv.body;
  const o = sx?.oring || null;
  const cs = o?.cs ?? sx?.cordD ?? 0;
  const sec = coverSection(b, cs);
  const side = sec.alongA;
  const sgn = cv.face === '+X' || cv.face === '-Y' ? 1 : -1;
  const p = b.plate;
  const fw = sc * p.L;
  const fh = sc * p.W;
  const prot = Math.max(0, cs - sec.depth);
  const secD = sc * (sec.T + prot) + 4; // vida eksenleri iki yüzden 2 mm taşar
  const nH = b.holes.length;
  const h0 = b.holes[0];
  const holeTxt = h0 ? `${nH} × Ø${d2(2 * h0.r)}${h0.csk ? `, havşa Ø${d2(h0.csk.dTop)} × 90°` : ''}` : '';
  const textW = (str, size, f = 0.56) => str.length * size * f;
  const holeW = textW(holeTxt, 2.2) + 4;
  const titleOf = (no) => `PORT KAPAĞI ${no} — DIŞ YÜZ (${FACE_TR[cv.face] || cv.face} duvarı)`;
  const mainW = Math.max(textW(titleOf(88), 2.6, 0.6),
    side ? 10 + fw + Math.max(holeW, 8) : 14 + fw + Math.max(26, holeW + 4) + Math.max(secD + 6, 15));
  const mainH = side ? 19 + fh + 12 + secD + 2 : 13 + fh + 10;
  const sq = cs > 0 ? (cs - sec.depth) / cs : 0;
  const caption = cs > 0
    ? [o ? `O-ring ${d2(o.id)} × ${d2(o.cs)}${o.material ? ` ${o.material}` : ''} (serbest hâlde)` : `Ø${d2(cs)} kordon conta (serbest hâlde)`,
      ...(sq > 0 ? [`takılıyken %${Math.round(sq * 100)} sıkışma`] : [])]
    : [];
  let det = null;
  let below = false;
  for (const [DS, pl] of DETAIL_OPTS) {
    if (DS <= sc) continue;
    const dd = coverDetail(sec, side, sgn, cs, caption, DS);
    if (!dd) break;
    if (pl === 'right' ? cvFits(mainW + 8 + dd.w, Math.max(mainH, dd.h)) : cvFits(Math.max(mainW, dd.w), mainH + 6 + dd.h)) {
      det = dd;
      below = pl === 'below';
      break;
    }
  }
  const w = !det ? mainW : below ? Math.max(mainW, det.w) : mainW + 8 + det.w;
  const h = !det ? mainH : below ? mainH + 6 + det.h : Math.max(mainH, det.h);
  const draw = (out, x, y, no, ls = 'A', ld = 'B') => {
    const uMin = Math.min(sgn * (p.ac - p.L / 2), sgn * (p.ac + p.L / 2));
    const zMax = p.zc + p.W / 2;
    const fx0 = x + (side ? 10 : 14);
    const fy0 = y + (side ? 19 : 13);
    const PX = (a) => fx0 + sc * (sgn * a - uMin);
    const PY = (z) => fy0 + sc * (zMax - z);
    const fx1 = fx0 + fw;
    const fy1 = fy0 + fh;
    const cxp = PX(p.ac);
    const cyp = PY(p.zc);
    out.push(text(x, y + 2.6, titleOf(no), 2.6, { bold: true }));
    // Dış yüz: plaka, kanal (iç yüzde: kesikli), delikler (havşa varsa dış çapı da)
    out.push(`<path d="${rrPath(cxp, cyp, fw, fh, sc * p.r)}" fill="none" stroke="#000" stroke-width="${STROKE_VISIBLE}"/>`);
    for (const q of [b.groove.outer, b.groove.inner]) {
      out.push(`<path d="${rrPath(cxp, cyp, sc * q.L, sc * q.W, sc * q.r)}" fill="none" stroke="#000" stroke-width="${STROKE_THIN}" stroke-dasharray="1.2 0.8"/>`);
    }
    for (const hh of b.holes) {
      const [hx, hy] = [PX(hh.a), PY(hh.z)];
      out.push(`<circle cx="${r3(hx)}" cy="${r3(hy)}" r="${r3(sc * hh.r)}" fill="none" stroke="#000" stroke-width="${STROKE_VISIBLE}"/>`);
      if (hh.csk) out.push(`<circle cx="${r3(hx)}" cy="${r3(hy)}" r="${r3((sc * hh.csk.dTop) / 2)}" fill="none" stroke="#000" stroke-width="${STROKE_VISIBLE}"/>`);
      centerMark(out, hx, hy, sc * (hh.csk ? hh.csk.dTop / 2 : hh.r));
    }
    // Eksen çizgisi (kesit çizgisine dik olan) ve kesit çizgisi: ince zincir, uçları kalın, okları bakış yönünde (kesite doğru)
    if (side) out.push(`<path d="M${r3(cxp)} ${r3(fy0 - 2.5)}V${r3(fy1 + 2.5)}" stroke="#000" stroke-width="0.13" ${CHAIN}/>`);
    else out.push(`<path d="M${r3(fx0 - 2.5)} ${r3(cyp)}H${r3(fx1 + 2.5)}" stroke="#000" stroke-width="0.13" ${CHAIN}/>`);
    const [cA, cB] = side ? [Math.min(PX(sec.p0), PX(sec.p1)) - 5, Math.max(PX(sec.p0), PX(sec.p1)) + 5] : [Math.min(PY(sec.p0), PY(sec.p1)) - 5, Math.max(PY(sec.p0), PY(sec.p1)) + 5];
    const cut = side ? PY(sec.at) : PX(sec.at);
    const P = (u, v) => (side ? [u, v] : [v, u]); // kesit çizgisi boyunca u, dik v
    const seg = (u0, v0, u1, v1, wd, extra = '') => { const [a0, b0] = P(u0, v0); const [a1, b1] = P(u1, v1); return `<path d="M${r3(a0)} ${r3(b0)}L${r3(a1)} ${r3(b1)}" stroke="#000" stroke-width="${wd}" fill="none"${extra}/>`; };
    out.push(seg(cA, cut, cB, cut, STROKE_THIN, ` ${CHAIN}`), seg(cA, cut, cA + 3, cut, 0.5), seg(cB - 3, cut, cB, cut, 0.5));
    for (const [u, k] of [[cA + 1.5, -1], [cB - 1.5, 1]]) {
      out.push(seg(u, cut, u, cut + 4, STROKE_THIN));
      const [ax, ay] = P(u, cut + 4);
      out.push(arrow(ax, ay, side ? 0 : 1, side ? 1 : 0));
      const [lx, ly] = P(u + k * 2.4, cut + 3);
      out.push(text(lx, ly + 1, ls, 2.8, { bold: true, anchor: 'middle' }));
    }
    // Ölçüler: vida aralığı zinciri (kenar – vida – … – kenar) ve toplam; dik yönde toplam
    const chain = side ? [PX(sec.p0), PX(sec.p1), ...sec.holes.map((q) => PX(q.s))] : [PY(sec.p0), PY(sec.p1), ...sec.holes.map((q) => PY(q.s))];
    chain.sort((u, v) => u - v);
    for (let i = 0; i + 1 < chain.length; i++) {
      if (chain[i + 1] - chain[i] < 1e-6) continue;
      if (side) dimH(out, chain[i], chain[i + 1], fy0 - 5, fy0, (chain[i + 1] - chain[i]) / sc);
      else dimV(out, chain[i], chain[i + 1], fx0 - 6, fx0, (chain[i + 1] - chain[i]) / sc);
    }
    if (side) {
      dimH(out, fx0, fx1, fy0 - 11, fy0, p.L);
      dimV(out, fy0, fy1, fx0 - 7, fx0, p.W);
    } else {
      dimV(out, fy0, fy1, fx0 - 12, fx0, p.W);
      dimH(out, fx0, fx1, fy0 - 6, fy0, p.L);
    }
    // Delik çağrısı: sağ üstteki delikten plakanın sağ üst köşesinin dışına
    if (h0) {
      const hr = b.holes.reduce((m, q) => (PX(q.a) - PY(q.z) > PX(m.a) - PY(m.z) ? q : m), h0);
      const [hx, hy] = [PX(hr.a), PY(hr.z)];
      const rr = sc * (hr.csk ? hr.csk.dTop / 2 : hr.r);
      out.push(line(hx + rr * 0.71, hy - rr * 0.71, fx1 + 2, fy0 - 2), `<circle cx="${r3(hx + rr * 0.71)}" cy="${r3(hy - rr * 0.71)}" r="0.35" fill="#000"/>`);
      out.push(line(fx1 + 2, fy0 - 2, fx1 + 2 + holeW - 3, fy0 - 2), text(fx1 + 2.5, fy0 - 2.8, holeTxt, 2.2));
    }
    // Kesit
    const secTop = side ? fy1 + 12 : Math.min(PY(sec.p0), PY(sec.p1));
    const secLeft = side ? fx0 : fx1 + Math.max(26, holeW + 4);
    const inner0 = (side ? secTop : secLeft) + 2 + sc * prot; // iç yüz (kanallı) kağıtta
    const M = (s, t) => (side ? [PX(s), inner0 + sc * (sec.T - t)] : [inner0 + sc * (sec.T - t), PY(s)]);
    out.push(text(side ? fx0 : secLeft, secTop - 3, `KESİT ${ls}–${ls}`, 2.6, { bold: true }));
    const cells = [];
    for (const pc of sec.pieces) {
      const pts = pc.poly.map(([s, t]) => M(s, t));
      out.push(`<path d="M${pts.map(([u, v]) => `${r3(u)} ${r3(v)}`).join('L')}Z" fill="none" stroke="#000" stroke-width="${STROKE_VISIBLE}" stroke-linejoin="round"/>`);
      cells.push(...pc.cells.map((cl) => cl.map(([s, t]) => M(s, t))));
    }
    hatch(out, cells);
    for (const rg of sec.rings) {
      const [u, v] = M(rg.s, rg.t);
      out.push(`<circle cx="${r3(u)}" cy="${r3(v)}" r="${r3(sc * rg.r)}" fill="#000"/>`);
    }
    for (const hh of sec.holes) {
      const [u0, v0] = M(hh.s, sec.T + prot + 2 / sc);
      const [u1, v1] = M(hh.s, -2 / sc);
      out.push(`<path d="M${r3(u0)} ${r3(v0)}L${r3(u1)} ${r3(v1)}" stroke="#000" stroke-width="0.13" ${CHAIN}/>`);
    }
    if (det) {
      det.mark(out, M, sc, ld);
      det.draw(out, below ? x : x + mainW + 8, below ? y + mainH + 6 : y + Math.max(0, mainH - det.h), ld);
    } else {
      // Detay yoksa kalınlık kesitte
      const sEnd = side ? (PX(sec.p1) > PX(sec.p0) ? sec.p1 : sec.p0) : PY(sec.p1) > PY(sec.p0) ? sec.p1 : sec.p0;
      const [o0x, o0y] = M(sEnd, 0);
      const [i0x, i0y] = M(sEnd, sec.T);
      if (side) dimV(out, i0y, o0y, o0x + 6, o0x, sec.T);
      else dimH(out, i0x, o0x, o0y + 6, o0y, sec.T);
    }
  };
  return { w, h, draw };
}

/** Kapak bloklarının paftalara yerleşimi: hepsi tek paftaya ≥ 1:1 sığıyorsa en büyük ölçek, sığmıyorsa sırayla paftalara */
function coverLayoutPages(d) {
  const sxs = d.sealing?.covers || [];
  const list = (d.geometry?.covers || []).map((cv, i) => ({ cv, no: i + 1, sx: { ...(sxs.find((x) => x.id === cv.id) || {}), cordD: d.sealing?.cord_d } }))
    .filter((x) => x.cv.body);
  if (!list.length) return null;
  const gap = 8;
  const fits = (blocks) => cvFits(Math.max(...blocks.map((q) => q.w)), blocks.reduce((a, q) => a + q.h, 0) + gap * (blocks.length - 1));
  const blocksAt = (sc) => list.map((x) => ({ ...coverBlock(x.cv, sc, x.sx), ...x }));
  for (const sc of COVER_SCALES.filter((v) => v >= 1)) {
    const bl = blocksAt(sc);
    if (fits(bl)) return { scale: sc, gap, pages: [bl] };
  }
  const sc = COVER_SCALES.find((v) => blocksAt(v).every((q) => fits([q]))) ?? COVER_SCALES[COVER_SCALES.length - 1];
  const pages = [];
  let cur = [];
  for (const q of blocksAt(sc)) {
    if (cur.length && !fits([...cur, q])) { pages.push(cur); cur = []; }
    cur.push(q);
  }
  if (cur.length) pages.push(cur);
  return { scale: sc, gap, pages };
}

/** "Port kapakları" paftaları (kapak başına dış yüz, kesit ve kanal detayı; kapak tablosu, notlar); kapak kutu kapağının malzemesinden */
function coverSheets(ctx, plan) {
  const { design: d } = ctx;
  const rules = ctx.lidRules || ctx.rules;
  const dl = d.lidTolerance ? { ...d, tolerance: d.lidTolerance } : d;
  const s = d.sealing;
  const n = plan.pages.length;
  const total = plan.pages.reduce((a, pg) => a + pg.length, 0);
  return plan.pages.map((page, pi) => {
    const out = [];
    let y = CV_AREA.y;
    page.forEach((q, i) => {
      const L = (j) => CV_LETTERS[j % CV_LETTERS.length];
      q.draw(out, CV_AREA.x, y, q.no, L(2 * i), L(2 * i + 1));
      y += q.h + plan.gap;
    });
    const rows = page.map((q) => {
      const b = q.cv.body;
      const o = q.sx.oring;
      const gw = (b.groove.outer.L - b.groove.inner.L) / 2;
      return [String(q.no), FACE_TR[q.cv.face] || q.cv.face, `${d1(b.plate.L)} × ${d1(b.plate.W)} × ${d1(b.n1 - b.n0)}`,
        `${d2(gw)} × ${d2(b.groove.n1 - b.groove.n0)}`, o ? `${d2(o.id)} × ${d2(o.cs)}${o.material ? ` ${o.material}` : ''}` : `Ø${d2(s?.cord_d || 0)} kordon`];
    });
    const notesList = [toleranceNotes(rules, dl, 'lid')[0]];
    for (const q of page) {
      const fz = q.sx.fastener || {};
      const o = q.sx.oring;
      const ns = q.cv.screws?.length || q.cv.body.holes.length;
      const w = fz.washer;
      const gr = q.cv.body.groove;
      const csq = o ? o.cs : s?.cord_d || 0;
      const sq = csq > 0 ? Math.round(((csq - (gr.n1 - gr.n0)) / csq) * 100) : 0;
      const ring = (o ? `O-ring ${d2(o.id)} × ${d2(o.cs)}${o.material ? ` ${o.material}` : ''} (iç duvara %${d1(o.stretch * 100)} gerili`
        : `Ø${d2(csq)} silikon kordon, ${Math.ceil((q.sx.cordLength || 0) + 10)} mm (uçlar yapıştırılarak halka`) + (sq > 0 ? `, takılıyken %${sq} sıkışır)` : ')');
      const radii = `plaka köşeleri R${d2(q.cv.body.plate.r)}, kanal köşeleri R${d2(gr.inner.r)} (iç) ve R${d2(gr.outer.r)} (dış)`;
      const screw = fz.size ? `${ns} × ${fz.code ? `${fz.code} ` : ''}${fz.size}×${d1(fz.L)}${fz.material ? ` ${fz.material}` : ''}${fz.drive ? ` (${fz.drive})` : ''}` : '';
      const seal = w ? `her vida başı altında ${fz.size} sızdırmazlık pulu (Ø${d2(w.d1)}/Ø${d2(w.d2)} × ${d2(w.s)})` : 'havşa başlı vida kapağa gömülür, havşaya sıvı sızdırmazlık';
      const body = fz.kind === 'insert' && fz.insert ? `gövde duvarında ${ns} × ${fz.insert.id} ısıyla gömülen insert (delik Ø${d2(fz.insert.hole)})`
        : fz.kind === 'tapped' ? `gövde duvarında ${fz.size} kılavuz (matkap Ø${d2(fz.wallHole)})` : '';
      notesList.push(`Kapak ${q.no} (${q.cv.names}): ${[ring, screw && `${screw}; ${seal}`, body, radii].filter(Boolean).join('; ')}.`);
    }
    notesList.push('Kanal kapağın iç (duvara bakan) yüzündedir; O-ring kanalın iç duvarına oturur (dış basınçta doğru taraf). Kesitte ve detayda O-ring serbest hâlde çizilmiştir.');
    notesList.push('Kapağın iç yüzü ve gövde duvarındaki oturma yüzü conta yüzeyidir: düz ve çiziksiz olmalı.');
    if (s) notesList.push(`${s.label} yalnızca port kapakları takılı ve vidaları sıkılıyken geçerlidir.`);
    notesList.push('Kapak gövde paftasındaki açıklığın üstüne oturur; delikler gövde duvarındaki burçlarla aynı eksendedir.');
    if (rules.process === 'fdm') notesList.push('Baskı yönü: dış yüz tablaya, kanal yukarı (STL bu yöndedir).');
    const cont = placeColumn(out, (size) => [
      { kind: 'table', title: 'KAPAK TABLOSU', rows, cols: [
        { label: 'No', w: 7 }, { label: 'Duvar', w: 10 }, { label: 'L × W × T', w: 25 }, { label: 'Kanal', w: 17 }, { label: 'O-ring', w: 32 }] },
      { kind: 'notes', title: 'NOTLAR', items: notesList, size },
    ]);
    const info = { ...ctx.info, material: ctx.info.lidMaterial || ctx.info.material, process: ctx.info.lidProcess || ctx.info.process };
    return { title: n > 1 ? `Port kapakları ${pi + 1}/${n}` : 'Port kapakları', out, scale: plan.scale, part: total > 1 ? 'PORT KAPAKLARI' : 'PORT KAPAĞI', info, cont };
  });
}

/* ---------- DFM İnceleme Raporu paftası (ctx.review, sözleşme C) ---------- */

const LEVEL_TR = { error: 'HATA', warn: 'UYARI', info: 'BİLGİ', ok: 'UYGUN' };
const LEVEL_FILL = { error: '#f4d3d3', warn: '#f9e7c0', info: '#dbe6f2', ok: '#d9eddc', waived: '#e4e4e4' };
const STATUS_TR = {
  ready: { head: 'ÜRETİME HAZIR', sub: 'Açık hata ve uyarı yok.', fill: '#d9eddc' },
  advisories: { head: 'UYARILARLA HAZIR', sub: 'Hata yok; açık uyarılar üretim öncesi değerlendirilmeli.', fill: '#f9e7c0' },
  blocked: { head: 'ÜRETİME UYGUN DEĞİL', sub: 'Giderilmesi gereken hata var; tasarım bu hâliyle üretime verilmemeli.', fill: '#f4d3d3' },
};
const STATUS_RANK = { ready: 0, advisories: 1, blocked: 2 };
const STOP_TR = {
  converged: 'otomatik düzeltilebilecek bulgu kalmadı', 'needs-user': 'kalan bulgular kullanıcı kararı gerektiriyor',
  stalled: 'kalan düzeltmeler tasarımı iyileştirmedi', oscillation: 'düzeltmeler önceki bir duruma döndürdü', 'max-iter': 'yineleme sınırına ulaşıldı',
  envelope: 'kalan düzeltmeler kilitli dış ölçüyü aşardı',
};
const PART_TR = { base: 'Gövde', lid: 'Kapak', clip: 'DIN klipsi', cover: 'Port kapağı', coverSeal: 'Port kapağı', coverFix: 'Port kapağı', all: 'Genel' };
// design.js PARAM_FIELDS etiketleriyle aynı (yalnızca değişiklik metni yoksa kullanılır)
const PARAM_TR = { wall: 'Et kalınlığı', pcbClearance: 'PCB–duvar boşluğu', topClearance: 'Bileşen üstü boşluk', standoffHeight: 'PCB altı yükseklik', cornerRadius: 'İç köşe radyüsü' };
const OP_TR = { '>=': '≥', '<=': '≤', '>': '>', '<': '<', '==': '=', '=': '=' };
const WHY_TR = { 'no-gain': 'tasarımı iyileştirmedi', oscillation: 'önceki bir duruma geri döndürdü', envelope: 'kilitli dış ölçüyü aşardı' };
/** Kilitli dış ölçü reddi (V2.20, loop.js envelopeBreach): ölçü, olacağı değer, sınır, fazlalık ve büyüyen katkılar.
 *  Zarf nesnesinin varlığından okunur: uygulamanın kaydında (sözleşme C) neden önceden Türkçeye çevrilmiştir. */
const envWhy = (e) => (e ? ` (${e.label || e.dim} ${d2(e.value)} mm olurdu, kilitli sınır ${d2(e.limit)} mm, ${d2(e.over)} mm fazla` +
  `${(e.cause || []).length ? `; büyüyen: ${e.cause.map((q) => `${q.what} +${d2(q.mm)} mm`).join(', ')}` : ''})` : '');
const LIABILITY = 'Tasarım niyeti belirtilen kurallarla uyumludur; üretim öncesi üretici onayı gerekir.';
const RV = { x0: 20, x1: 284, yMax: 166, size: 2.0 };

/** Sözcük kaydırma (V2.20: PDF yazısının gerçek genişliğiyle, textwidth.js); sığmayan uzun sözcük (bağlantı) bölünür */
function wrapText(str, width, size, bold = false) {
  const lines = wrapToWidth(str, width, size, bold);
  // Boş paragraf satırları atılır (eski davranış); metin boşsa tek boş satır
  const kept = lines.filter((l) => l);
  return kept.length ? kept : [''];
}

/** Ölçü birimi eki: derece ve × / % ile başlayan birimler (×D) sayıya bitişik, diğerleri boşlukla */
const unitSuffix = (unit) => (!unit ? '' : unit === '°' || /^[×%]/.test(unit) ? unit : ` ${unit}`);
/** Sayı: arayüzle aynı biçim (eksi işareti U+2212) */
const dm = (v) => d2(v).replace(/^-/, '−');
/** Muafiyet tarihi (waivedAt ya da waived.date, ISO) gerekçenin yanına: " · 26.11.2026" */
const waivedDate = (fd) => {
  const raw = fd.waivedAt || fd.waived?.date;
  const t = raw ? new Date(raw) : null;
  return t && Number.isFinite(t.getTime()) ? ` · ${t.toLocaleDateString('tr-TR')}` : '';
};

function measureText(fd) {
  const u = unitSuffix(fd.unit);
  const m = Number.isFinite(fd.measured) ? `${dm(fd.measured)}${u}` : null;
  const l = Number.isFinite(fd.limit) ? `${OP_TR[fd.op] || ''} ${dm(fd.limit)}${u}`.trim() : null;
  if (m && l) return `${m}\ngerekli ${l}`;
  return m || (l ? `gerekli ${l}` : '—');
}

/** Otomatik düzeltmeyi tetikleyen bulgunun ölçüsü (loop.js changes[]: measured / limit / op / unit; yoksa boş) */
function changeCause(c) {
  if (!Number.isFinite(c?.measured) || !Number.isFinite(c?.limit)) return '';
  const u = unitSuffix(c.unit);
  return `\nNeden: ölçülen ${dm(c.measured)}${u}, gerekli ${`${OP_TR[c.op] || ''} ${dm(c.limit)}${u}`.trim()}.`;
}

/**
 * İnceleme raporunu paftalara yerleştirir (antet hariç). Taşan tablo yeni paftada başlığıyla sürer.
 * Dönüş: { pages: [string[]] }
 */
function layoutReview(ctx) {
  const R = ctx.review || {};
  const findings = Array.isArray(R.findings) ? R.findings : [];
  // Sayılar ve karar listelenen bulgulardan da türetilir: tablo ile karar kutusu hiçbir zaman çelişmez
  // (verilen karar yalnızca ağırlaştırılabilir; muaf olmayan bir hata varsa karar "üretime uygun değil")
  const counts = { error: 0, warn: 0, info: 0, ok: 0, waived: 0, ...(R.counts || {}) };
  if (findings.length) {
    const c = { error: 0, warn: 0, info: 0, ok: 0, waived: 0 };
    for (const fd of findings) { if (fd.waived && fd.level !== 'ok') c.waived++; else if (fd.level in c) c[fd.level]++; }
    for (const k of ['error', 'warn', 'info', 'waived']) counts[k] = c[k];
    if (c.ok > (counts.ok || 0)) counts.ok = c.ok;
  }
  const derived = counts.error > 0 ? 'blocked' : counts.warn > 0 ? 'advisories' : 'ready';
  const given = R.status in STATUS_RANK ? R.status : derived;
  const st = STATUS_TR[STATUS_RANK[derived] > STATUS_RANK[given] ? derived : given];
  const changes = Array.isArray(R.changes) ? R.changes : [];
  const rejected = Array.isArray(R.rejected) ? R.rejected : [];
  const W = RV.x1 - RV.x0;
  const lh = RV.size * 1.32;
  const pages = [];
  let out;
  let y;
  const newPage = (cont) => {
    out = [];
    pages.push(out);
    if (cont) {
      out.push(text(RV.x0, 24, 'DFM İNCELEME RAPORU (devam)', 3.0, { bold: true }));
      y = 31;
    }
  };

  // --- Başlık ve karar ---
  newPage(false);
  out.push(text(RV.x0, 24, 'DFM İNCELEME RAPORU', 3.6, { bold: true }));
  out.push(text(RV.x0, 28.6, 'Tasarım, kaynakları belirtilmiş DFM kurallarına göre incelenmiştir; bu sayfa otomatik düzeltme döngüsünden geçen son tasarımın sonucudur.', 2.0));
  out.push(`<rect x="${RV.x0}" y="32" width="150" height="17" fill="${st.fill}" stroke="#000" stroke-width="${STROKE_VISIBLE}"/>`);
  out.push(text(RV.x0 + 3, 38.2, `KARAR: ${st.head}`, 3.4, { bold: true }));
  out.push(text(RV.x0 + 3, 42.8, st.sub, 2.2));
  const loopTxt = `Döngü: ${Number.isFinite(R.iterations) ? R.iterations : '—'} inceleme turu, ${changes.length} otomatik düzeltme${R.stop ? ` · durma nedeni: ${STOP_TR[R.stop] || R.stop}` : ''}`;
  out.push(text(RV.x0 + 3, 46.8, loopTxt, 1.9));
  const cells = [['Hata', counts.error, LEVEL_FILL.error], ['Uyarı', counts.warn, LEVEL_FILL.warn], ['Bilgi', counts.info, LEVEL_FILL.info], ['Uygun', counts.ok, LEVEL_FILL.ok], ['Muaf', counts.waived, LEVEL_FILL.waived]];
  const cw = (RV.x1 - 176) / cells.length;
  cells.forEach(([k, v, fill], i) => {
    const x = 176 + i * cw;
    out.push(`<rect x="${r3(x)}" y="32" width="${r3(cw)}" height="17" fill="${fill}" stroke="#000" stroke-width="${STROKE_THIN}"/>`);
    out.push(text(x + cw / 2, 36.2, k.toLocaleUpperCase('tr'), 1.9, { anchor: 'middle', bold: true }));
    out.push(text(x + cw / 2, 45.4, String(v ?? 0), 6, { anchor: 'middle', bold: true }));
  });
  // createdAt ISO (UTC) → izleyicinin yerel saati; çözülemezse olduğu gibi
  const at = R.createdAt ? new Date(R.createdAt) : null;
  const when = at && !Number.isNaN(at.getTime())
    ? at.toLocaleString('tr-TR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    : R.createdAt ? String(R.createdAt) : ctx.info?.date || '';
  out.push(text(RV.x0, 53.6, `Oluşturma: ${when}${R.appVersion ? ` · uygulama sürümü ${R.appVersion}` : ''} · proje ${ctx.info?.project || ''}`, 1.9));
  y = 60;

  // --- Kaynak numaraları (bulgulardaki kurallar) ---
  const srcList = [];
  const srcIdx = new Map();
  const refsOf = (fd) => (Array.isArray(fd.src) ? fd.src : []).filter((s) => s && (s.title || s.url)).map((s) => {
    const k = `${s.title}|${s.url}`;
    if (!srcIdx.has(k)) { srcList.push(s); srcIdx.set(k, srcList.length); }
    return srcIdx.get(k);
  });

  // --- Tablo yardımcıları ---
  const section = (title, cols, rows, empty) => {
    const head = () => {
      out.push(text(RV.x0, y + 3.2, title, 2.6, { bold: true }));
      y += 5;
      if (!rows.length) return;
      out.push(`<rect x="${RV.x0}" y="${r3(y)}" width="${W}" height="4.6" fill="#eef1f4" stroke="#000" stroke-width="${STROKE_THIN}"/>`);
      let cx = RV.x0;
      for (const c of cols) { out.push(text(cx + 1, y + 3.2, c.label, 1.9, { bold: true })); cx += c.w; }
      y += 4.6;
    };
    const laid = rows.map((row) => {
      const cl = cols.map((c, i) => {
        const v = row.cells[i];
        const parts = typeof v === 'object' && v ? v : { text: v };
        const lines = [];
        if (parts.title) for (const l of wrapText(parts.title, c.w - 2, RV.size, true)) lines.push({ t: l, bold: true });
        for (const l of wrapText(parts.text ?? '', c.w - 2, RV.size)) if (l || !lines.length) lines.push({ t: l, bold: !!parts.bold });
        return lines;
      });
      return { row, cl, h: Math.max(...cl.map((l) => l.length)) * lh + 1.6 };
    });
    if (y + 5 + (rows.length ? 4.6 + laid[0].h : 6) > RV.yMax) newPage(true);
    head();
    if (!rows.length) { out.push(text(RV.x0 + 1, y + 2.6, empty, RV.size)); y += 9; return; }
    for (const L of laid) {
      if (y + L.h > RV.yMax) { newPage(true); head(); }
      if (L.row.fill) out.push(`<rect x="${r3(RV.x0 + (L.row.fillAt || 0))}" y="${r3(y)}" width="${r3(L.row.fillW || W)}" height="${r3(L.h)}" fill="${L.row.fill}"/>`);
      let cx = RV.x0;
      cols.forEach((c, i) => {
        L.cl[i].forEach((l, k) => out.push(text(cx + 1, y + 1 + lh * (k + 1) - 0.55, l.t, RV.size, { bold: l.bold })));
        if (i) out.push(line(cx, y, cx, y + L.h));
        cx += c.w;
      });
      out.push(line(RV.x0, y, RV.x0, y + L.h), line(RV.x1, y, RV.x1, y + L.h), line(RV.x0, y + L.h, RV.x1, y + L.h));
      y += L.h;
    }
    y += 5;
  };

  // --- Otomatik düzeltmeler ---
  section('OTOMATİK DÜZELTMELER', [{ label: 'No', w: 8 }, { label: 'Kural', w: 34 }, { label: 'Parametre', w: 34 }, { label: 'Değişim', w: 30 }, { label: 'Açıklama', w: W - 106 }],
    changes.map((c, i) => ({ cells: [String(i + 1), c.rule || '—', PARAM_TR[c.key] || c.key || '—',
      Number.isFinite(c.from) && Number.isFinite(c.to) ? `${d2(c.from)} → ${d2(c.to)} mm` : '—', { title: c.title || '', text: `${c.text || ''}${changeCause(c)}` }] })),
    'Otomatik düzeltme uygulanmadı.');
  if (rejected.length) {
    section('REDDEDİLEN DÜZELTMELER', [{ label: 'No', w: 8 }, { label: 'Kural', w: 34 }, { label: 'Parametre', w: 34 }, { label: 'Önerilen', w: 30 }, { label: 'Neden', w: W - 106 }],
      rejected.map((c, i) => ({ cells: [String(i + 1), c.rule || '—', PARAM_TR[c.key] || c.key || '—',
        Number.isFinite(c.from) && Number.isFinite(c.to) ? `${d2(c.from)} → ${d2(c.to)} mm` : '—', `Düzeltme denendi, uygulanmadı: ${WHY_TR[c.why] || c.why || ''}${envWhy(c.envelope)}.`] })), '');
  }

  // --- Açık bulgular: hata, uyarı, bilgi; sonra muaf tutulanlar ---
  const order = { error: 0, warn: 1, info: 2 };
  const open = findings.filter((fd) => !fd.waived && fd.level in order).sort((a, b) => order[a.level] - order[b.level]);
  const waived = findings.filter((fd) => fd.waived && fd.level !== 'ok');
  const fcols = [{ label: 'No', w: 8 }, { label: 'Seviye', w: 15 }, { label: 'Kural', w: 36 }, { label: 'Parça', w: 16 }, { label: 'Bulgu', w: W - 115 }, { label: 'Ölçülen / sınır', w: 40 }];
  const fRow = (fd, i, isWaived) => {
    const refs = refsOf(fd);
    return {
      fill: LEVEL_FILL[isWaived ? 'waived' : fd.level], fillAt: 8, fillW: 15,
      cells: [String(i + 1), { text: isWaived ? `MUAF (${(LEVEL_TR[fd.level] || '').toLocaleLowerCase('tr')})` : LEVEL_TR[fd.level] || fd.level, bold: true },
        `${fd.rule || '—'}${refs.length ? ` [${refs.join(', ')}]` : ''}`, PART_TR[fd.part] || PART_TR.all,
        { title: fd.title || '', text: `${fd.text || ''}${isWaived && (fd.reason || fd.waived?.reason) ? `\nMuafiyet gerekçesi: ${fd.reason || fd.waived.reason}${waivedDate(fd)}` : ''}` }, measureText(fd)],
    };
  };
  section('AÇIK BULGULAR', fcols, open.map((fd, i) => fRow(fd, i, false)), 'Açık bulgu yok.');
  if (waived.length) section('MUAF TUTULAN BULGULAR', fcols, waived.map((fd, i) => fRow(fd, i, true)), '');
  const okN = counts.ok || 0;
  if (y + 6 > RV.yMax) newPage(true);
  out.push(text(RV.x0, y, `Ayrıca ${okN} kontrol uygun bulundu (ayrıntı uygulamadaki inceleme listesinde).`, RV.size, { bold: true }));
  y += 7;

  // --- Kaynaklar ---
  if (srcList.length) {
    const lines = srcList.flatMap((s, i) => wrapText(`[${i + 1}] ${s.title || ''}${s.url ? ` — ${s.url}` : ''}`, W, 1.8).map((t, k) => (k ? `     ${t}` : t)));
    if (y + 5 + 2 * 1.8 * 1.3 > RV.yMax) newPage(true);
    out.push(text(RV.x0, y + 3.2, 'KAYNAKLAR', 2.6, { bold: true }));
    y += 6;
    for (const t of lines) {
      if (y + 2.4 > RV.yMax) { newPage(true); out.push(text(RV.x0, y + 3.2, 'KAYNAKLAR (devam)', 2.6, { bold: true })); y += 6; }
      out.push(text(RV.x0, y + 1.8, t, 1.8));
      y += 1.8 * 1.3;
    }
  }
  return { pages, hasSources: srcList.length > 0 };
}

/** Yerleşmiş rapor sayfalarına sorumluluk notu ve antet eklenir */
function finishReview(ctx, report, firstNo) {
  const n = report.pages.length;
  return report.pages.map((out, i) => {
    out.push(text(RV.x0, 177, 'SORUMLULUK NOTU', 2.4, { bold: true }));
    wrapText(LIABILITY, 140, 2.2).forEach((l, k) => out.push(text(RV.x0, 181.4 + k * 2.9, l, 2.2)));
    const legend = `HATA: üretim öncesi giderilmeli · UYARI: değerlendirilmeli · BİLGİ: bilgi amaçlı · MUAF: kullanıcı gerekçesiyle kabul edildi.${report.hasSources ? ' Köşeli ayraçtaki numaralar KAYNAKLAR listesine bakar.' : ''}`;
    wrapText(legend, 140, 1.8).forEach((l, k) => out.push(text(RV.x0, 189.4 + k * 2.4, l, 1.8)));
    titleBlock(out, ctx.info, 'DFM İNCELEME', firstNo + i, ctx.sheetCount, null, `Ikra ${ctx.info.version} · DFM inceleme raporu`);
    return { title: n > 1 ? `DFM İnceleme Raporu ${i + 1}/${n}` : 'DFM İnceleme Raporu', svg: sheetSvg(out), scale: 1, kind: 'report' };
  });
}

export function buildSheets(ctx) {
  const withAsm = !!ctx.views.assembly?.iso;
  // Port kapağı varsa gövde ve kapaktan sonra "Port kapakları" paftası (gerekirse birden çok), sonra montaj. V2.20: paftalar önce
  // antetsiz kurulur; sağ sütuna sığmayan tablo ve notlar parçanın devam paftalarına geçer (hemen ardından). Sonra sıra ve
  // toplamla antet eklenir (ctx.review yoksa rapor paftası yok)
  const covers = coverLayoutPages(ctx.design);
  const drafts = [baseSheet(ctx), lidSheet(ctx), ...(covers ? coverSheets(ctx, covers) : []), ...(withAsm ? [assemblySheet(ctx)] : [])];
  const pages = drafts.flatMap((dr) => [dr, ...dr.cont.map((fns, i) => contDraft(dr, fns, i))]);
  const report = ctx.review ? layoutReview(ctx) : null;
  ctx.sheetCount = pages.length + (report ? report.pages.length : 0);
  const sheets = pages.map((pg, i) => {
    titleBlock(pg.out, pg.info, pg.part, i + 1, ctx.sheetCount, pg.scale);
    return { title: pg.title, svg: sheetSvg(pg.out), scale: pg.scale };
  });
  if (report) sheets.push(...finishReview(ctx, report, pages.length + 1));
  return sheets;
}

/* ---------- PDF ---------- */

let libsPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = resolve;
    el.onerror = () => reject(new Error(`Yüklenemedi: ${src}`));
    document.head.appendChild(el);
  });
}

async function fetchBase64(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Font indirilemedi (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function loadPdfLibs() {
  if (!libsPromise) {
    libsPromise = (async () => {
      if (!window.jspdf) await loadScript(JSPDF_URL);
      if (!window.svg2pdf) await loadScript(SVG2PDF_URL);
      const [reg, bold] = await Promise.all([fetchBase64(FONT_REG_URL), fetchBase64(FONT_BOLD_URL)]);
      return { reg, bold };
    })();
    libsPromise.catch(() => { libsPromise = null; });
  }
  return libsPromise;
}

export async function exportPdf(sheets, fileName, { download = true } = {}) {
  const fonts = await loadPdfLibs();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  doc.addFileToVFS('DejaVuSans.ttf', fonts.reg);
  doc.addFont('DejaVuSans.ttf', FONT, 'normal');
  doc.addFileToVFS('DejaVuSans-Bold.ttf', fonts.bold);
  doc.addFont('DejaVuSans-Bold.ttf', FONT, 'bold');
  doc.setFont(FONT, 'normal');
  doc.setProperties({ title: fileName.replace(/\.pdf$/i, ''), creator: 'Ikra Enclosure Engine' });

  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-20000px;top:0;width:297mm;height:210mm;';
  document.body.appendChild(holder);
  try {
    for (let i = 0; i < sheets.length; i++) {
      if (i) doc.addPage('a4', 'landscape');
      holder.innerHTML = sheets[i].svg;
      const el = holder.querySelector('svg');
      await window.svg2pdf.svg2pdf(el, doc, { x: 0, y: 0, width: W, height: H });
    }
  } finally {
    holder.remove();
  }
  if (!download) return doc.output('blob');
  doc.save(fileName);
  return null;
}

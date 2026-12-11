/**
 * Birinci açı yerleşimi (V2.21). Gövde paftasında satır 1 soldan sağa SAĞ, ÖN, SOL, ARKA görünüşü, ÜST görünüş ÖN'ün altında;
 * kapak paftasında sütun yukarıdan aşağıya ALT, ÖN, ÜST. Aynı satırdakiler taban çizgisinden (oy − s·y0), aynı sütundakiler
 * x eksenine göre (ox − s·x0) hizalıdır. Komşu görünüşlerin bantları (ölçü, balon, başlık) arasında 4 mm boşluk kalır.
 * Sığmayan yükseltiler ok yöntemiyle ÜST'ün sağına taşınır (harf A, B, C); ÜST'ün o yüze bakan kenarına ok bandı eklenir.
 * Kaynaklar:
 *   ISO 5456-2:1996: birinci açı izdüşümü (soldan bakış sağda, üstten bakış altta; arkadan bakış en sağda).
 *   ISO 128-3:2022: ok yöntemi (görünüş yerinden taşınırsa bakış yönü okla ve büyük harfle gösterilir).
 *   ISO 5455:1979: ölçekler 2:1, 1:1, 1:2, 1:5, 1:10.
 */

const TITLE = 7.5; // başlık bandı (h 3,5 kalın başlık + pay)
const TITLE_MOVED = 11; // taşınan görünüşün iki satırlık başlığı ("A" ve altında "(ARKA, +Y)")
const ARROW = 9; // ÜST'ün kenarındaki ok bandı
const GAP = 4; // komşu bantlar arası
// Çizim (drawing.js) başlığı ve oku bu bantlara yerleştirir: başlık üst bandın en dışında, ok ölçü/balon bandının dışında
export const BAND = { TITLE, TITLE_MOVED, ARROW, GAP };
const ROW = ['right', 'front', 'left', 'back'];
const COLUMN = ['bottom', 'front', 'top'];
const MOVE_LISTS = [[], ['back'], ['back', 'left'], ['back', 'left', 'right']];
export const ARROW_EDGE = { back: 'top', left: 'left', right: 'right' }; // taşınan görünüşün oku ÜST'ün hangi kenarında
const LETTERS = ['A', 'B', 'C'];
const E = 1e-9;

/**
 * views: { key, box (görünüş birimi, VIEW_UV), bands { top, right, bottom, left } (kâğıt mm; ölçü ve balon bantları),
 *   titleW? (kâğıt mm; başlık görünüşün sol kenarından başlar, bantlı kutu en az bu genişlikte) }[]. bands ve titleW,
 *   taşınan görünüş listesine göre değişiyorsa (moved) => değer işlevi olabilir (ölçü ve başlık hangi görünüşte).
 * region: { x0, y0, x1, y1, notch?: { x0, y0 } } (çentik: sağ alt köşedeki antet payı)
 * force: hiçbir ölçek sığmazsa en küçük ölçekte bütün yükseltiler taşınmış, sola ve yukarı yaslı düzen döner (forced: true;
 *   taşma denetimde görünür)
 * accept(lay, again): sığan her düzende çağrılır (spec §8: sığarsa balonlar atanır, ilk başarılı ölçek ve düzen alınır).
 *   Döndürdüğü düzen alınır; null ise sıradaki düzen ve ölçek denenir. again() aynı ölçek ve taşıma listesiyle düzeni yeniden
 *   kurar (bant işlevlerinin okuduğu değer değiştiyse, ör. ikinci balon sırası; sığmazsa null)
 * Dönüş: null (hiçbir ölçek sığmadı, force yok) ya da { s, moved, letters, pos { key: { ox, oy } }, band { key: { top, right,
 *   bottom, left } } }: pos görünüş kutusunun sol üst köşesi, band bantlı kutunun görünüş kutusundan uzaklıkları (başlık ve ok
 *   dahil)
 */
export function layoutSheet({ part, views, region, scales = [2, 1, 0.5, 0.2, 0.1], force = false, accept = null }) {
  const by = new Map(views.map((v) => [v.key, v]));
  const lists = [];
  for (const l of MOVE_LISTS) {
    const f = l.filter((k) => by.has(k));
    if (!lists.some((x) => x.join() === f.join())) lists.push(f);
  }
  for (const s of scales) {
    for (const moved of part === 'lid' || s > 1 ? [[]] : lists) {
      const lay = tryLayout(part, by, region, s, moved);
      if (!lay) continue;
      const got = accept ? accept(lay, () => tryLayout(part, by, region, s, moved)) : lay;
      if (got) return got;
    }
  }
  if (!force) return null;
  return { ...tryLayout(part, by, region, Math.min(...scales), part === 'lid' ? [] : lists[lists.length - 1], true), forced: true };
}

const val = (x, moved) => (typeof x === 'function' ? x(moved) : x);

function tryLayout(part, by, region, s, moved, force = false) {
  const B = new Map();
  for (const [k, v] of by) {
    const bd = val(v.bands, moved) || {};
    const w = s * (v.box.x1 - v.box.x0);
    B.set(k, {
      w, h: s * (v.box.y1 - v.box.y0), l: bd.left || 0, r: Math.max(bd.right || 0, (val(v.titleW, moved) || 0) - w),
      t: (bd.top || 0) + (moved.includes(k) ? TITLE_MOVED : TITLE), b: bd.bottom || 0,
    });
  }
  if (by.has('top')) {
    const t = B.get('top');
    for (const k of moved) {
      if (ARROW_EDGE[k] === 'top') t.t += ARROW;
      else if (ARROW_EDGE[k] === 'left') t.l += ARROW;
      else if (ARROW_EDGE[k] === 'right') t.r += ARROW;
    }
  }
  const pos = {};
  const x0of = (k) => by.get(k).box.x0;
  const y0of = (k) => by.get(k).box.y0;
  if (part === 'lid') {
    const col = COLUMN.filter((k) => by.has(k));
    const c = Math.max(...col.map((k) => B.get(k).l - s * x0of(k))); // ox − s·x0 ortak; en soldaki bant 0'dan başlar
    let y = 0;
    for (const k of col) {
      const b = B.get(k);
      pos[k] = { ox: c + s * x0of(k), oy: y + b.t };
      y = pos[k].oy + b.h + b.b + GAP;
    }
  } else {
    const row = ROW.filter((k) => by.has(k) && !moved.includes(k));
    let x = 0;
    for (const k of row) {
      const b = B.get(k);
      pos[k] = { ox: x + b.l };
      x = pos[k].ox + b.w + b.r + GAP;
    }
    const base = Math.max(0, ...row.map((k) => B.get(k).t - s * y0of(k))); // taban çizgisi oy − s·y0 ortak
    for (const k of row) pos[k].oy = base + s * y0of(k);
    const rowBottom = row.length ? Math.max(...row.map((k) => pos[k].oy + B.get(k).h + B.get(k).b)) : -GAP;
    if (by.has('top')) {
      const t = B.get('top');
      const ox = pos.front ? pos.front.ox - s * x0of('front') + s * x0of('top') : t.l;
      pos.top = { ox, oy: rowBottom + GAP + t.t };
    }
  }
  // Sol kenar: en soldaki bant 0'a gelir; sonra bölgenin köşesine taşınır
  const shiftAll = (dx, dy) => {
    for (const p of Object.values(pos)) {
      p.ox += dx;
      p.oy += dy;
    }
  };
  const boxOf = (k) => {
    const b = B.get(k);
    const p = pos[k];
    return { k, x0: p.ox - b.l, y0: p.oy - b.t, x1: p.ox + b.w + b.r, y1: p.oy + b.h + b.b };
  };
  const keys = () => Object.keys(pos);
  shiftAll(region.x0 - Math.min(...keys().map((k) => boxOf(k).x0)), region.y0 - Math.min(...keys().map((k) => boxOf(k).y0)));
  // Taşınan yükseltiler: ÜST'ün sağında, ÜST'le aynı oy'den (üstteki satıra binmeden); sığmayan en alttaki görünüşün altında
  // bölgenin solundan başlayan yeni sıraya
  if (part !== 'lid' && moved.length) {
    const above = Math.max(region.y0 - GAP, ...keys().filter((k) => k !== 'top').map((k) => boxOf(k).y1));
    let cursor = pos.top ? boxOf('top').x1 + GAP : region.x0;
    let shelf = null; // yeni sıranın üst kenarı
    for (const k of moved) {
      const b = B.get(k);
      if (shelf === null && cursor + b.l + b.w + b.r > region.x1 + E) {
        shelf = Math.max(...keys().map((q) => boxOf(q).y1)) + GAP;
        cursor = region.x0;
      }
      const oy = shelf === null ? Math.max(pos.top ? pos.top.oy : region.y0 + b.t, above + GAP + b.t) : shelf + b.t;
      pos[k] = { ox: cursor + b.l, oy };
      cursor = pos[k].ox + b.w + b.r + GAP;
    }
  }
  const boxes = keys().map(boxOf);
  const letters = {};
  moved.forEach((k, i) => {
    letters[k] = LETTERS[i];
  });
  const band = Object.fromEntries([...B].map(([k, b]) => [k, { top: b.t, right: b.r, bottom: b.b, left: b.l }]));
  if (force) return { s, moved: [...moved], letters, pos, band };
  if (!fits(boxes, region)) return null;
  // Ortalama: düzen sola ve yukarı yaslıdır; boş genişlik ve yüksekliğin yarısına dek, çentiğe girmeyecek en büyük kaydırma.
  // Önce bir eksen, sonra öteki en büyük değere ikiye bölmeyle aranır; iki sıradan toplam kaydırması büyük olan alınır
  const bb = { x0: Math.min(...boxes.map((b) => b.x0)), y0: Math.min(...boxes.map((b) => b.y0)), x1: Math.max(...boxes.map((b) => b.x1)), y1: Math.max(...boxes.map((b) => b.y1)) };
  const dx = Math.max(0, (region.x1 - region.x0 - (bb.x1 - bb.x0)) / 2);
  const dy = Math.max(0, (region.y1 - region.y0 - (bb.y1 - bb.y0)) / 2);
  const ok = (sx, sy) => fits(boxes.map((b) => ({ x0: b.x0 + sx, y0: b.y0 + sy, x1: b.x1 + sx, y1: b.y1 + sy })), region);
  const most = (f) => {
    if (f(1)) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (f(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const ty1 = most((t) => ok(0, t * dy));
  const tx1 = most((t) => ok(t * dx, ty1 * dy));
  const tx2 = most((t) => ok(t * dx, 0));
  const ty2 = most((t) => ok(tx2 * dx, t * dy));
  const [sx, sy] = Math.hypot(tx1 * dx, ty1 * dy) >= Math.hypot(tx2 * dx, ty2 * dy) ? [tx1 * dx, ty1 * dy] : [tx2 * dx, ty2 * dy];
  shiftAll(sx, sy);
  return { s, moved: [...moved], letters, pos, band };
}

// Bantlı kutular bölgede, çentiğin dışında ve birbirinden ayrı mı
function fits(boxes, region) {
  const n = region.notch;
  for (const b of boxes) {
    if (b.x0 < region.x0 - E || b.y0 < region.y0 - E || b.x1 > region.x1 + E || b.y1 > region.y1 + E) return false;
    if (n && b.x1 > n.x0 + E && b.y1 > n.y0 + E) return false;
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const c = boxes[j];
      if (Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) > E && Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0) > E) return false;
    }
  }
  return true;
}

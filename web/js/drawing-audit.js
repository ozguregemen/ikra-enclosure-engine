/**
 * Teknik resim paftası denetimi (V2.21). Balon, öncü, yazı, görünüş başlığı ve görünüş geometrisi arasındaki çakışmaları,
 * çerçeve ve antet ihlallerini ve birinci açı izdüşüm hizasını sayar. Paftadaki rollere dayanır (drawing.js):
 *   <g data-role="geo" data-view data-box="x0 y0 x1 y1" data-map="ox oy s u0 v0">  görünüş geometrisi; kâğıt noktası
 *       (ox + s·(u − u0), oy + s·(v − v0))
 *   <g data-role="title" data-view>  görünüş başlığı; ok yöntemindeki görünüşün başlığı tek harfle başlar ("A")
 *   <g data-role="balloon" data-view data-label>  öncü (<line data-role="leader">, uçtan halka kenarına), uç noktası, halka, yazı
 *   <g data-role="dim">, <g data-role="axis">, <g data-role="tb"> (antet), <g data-role="frame"> (çerçeve, ızgara, ölçek)
 * Kaynaklar: ISO 6433:2012 (balonlar aynı boyda, öncüler kısa ve kesişmez), ISO 128-3:2022 (öncü ucu şeklin içinde nokta),
 * ISO 5457:1999 (çizim çerçevenin içinde), ISO 5456-2:1996 (birinci açı izdüşümünde görünüşler hizalı).
 * Geometri tarayıcının yol ölçüsüyle (getPointAtLength) 0,35 mm aralıkla örneklenir: denetim, çizimi üreten koddan
 * bağımsızdır. Yazı kutusu DejaVu Sans ilerleme genişliğiyle (textwidth.js) bulunur. DOM gerektirir.
 */
import { textWidth, FONT_ASCENT, FONT_DESCENT } from './textwidth.js';

const STEP = 0.35; // geometri örnek aralığı (mm)
const EPS = 0.05; // değme payı (mm)
const COLUMN_KEYS = ['bottom', 'front', 'top']; // ox − s·u0 eşit (aynı yatay eksen: x)
const ROW_KEYS = ['right', 'front', 'left', 'back']; // oy − s·v0 eşit (aynı düşey eksen: −z)
export const AUDIT_KEYS = ['balloonOnGeo', 'balloonInView', 'balloonOnText', 'balloonOnBalloon', 'leaderCross', 'leaderThrough',
  'titleOnGeo', 'textOnText', 'outOfFrame', 'onTitleBlock', 'anchorOffGeo', 'alignment', 'missingRoles'];

/**
 * Yazı kutusu (kâğıt mm): yatayda ilerleme genişliği (çapaya göre), dikeyde çıkıntı 0,928 em ve iniş 0,236 em. Döndürülmüş
 * yazının (rotate(a cx cy)) dört köşesi döndürülür ve sınır kutusu alınır.
 * t: { x, y, size, bold, anchor, rot, cx, cy, str }
 */
export function textBox(t) {
  const w = textWidth(t.str, t.size, t.bold);
  const x0 = t.x + (t.anchor === 'middle' ? -w / 2 : t.anchor === 'end' ? -w : 0);
  const box = { x0, y0: t.y - FONT_ASCENT * t.size, x1: x0 + w, y1: t.y + FONT_DESCENT * t.size };
  if (!t.rot) return box;
  const a = (t.rot * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const cx = t.cx ?? t.x;
  const cy = t.cy ?? t.y;
  const pts = [[box.x0, box.y0], [box.x1, box.y0], [box.x1, box.y1], [box.x0, box.y1]]
    .map(([x, y]) => [cx + c * (x - cx) - s * (y - cy), cy + s * (x - cx) + c * (y - cy)]);
  return {
    x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])),
    x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])),
  };
}

const nums = (s) => String(s ?? '').trim().split(/[\s,]+/).filter(Boolean).map(Number);
const f1 = (v) => (Math.round(v * 10) / 10).toString();

function readText(el) {
  const num = (k, d) => {
    const v = parseFloat(el.getAttribute(k));
    return Number.isFinite(v) ? v : d;
  };
  const x = num('x', 0);
  const y = num('y', 0);
  const tr = /rotate\(\s*([-\d.eE]+)(?:[\s,]+([-\d.eE]+)[\s,]+([-\d.eE]+))?\s*\)/.exec(el.getAttribute('transform') || '');
  return {
    x, y, size: num('font-size', 3), bold: /bold|[6-9]00/.test(el.getAttribute('font-weight') || ''),
    anchor: el.getAttribute('text-anchor') || 'start', rot: tr ? +tr[1] : 0,
    cx: tr && tr[2] !== undefined ? +tr[2] : x, cy: tr && tr[3] !== undefined ? +tr[3] : y, str: el.textContent,
  };
}

// Öğenin kullanıcı koordinatlarından pafta koordinatlarına dönüşüm: arada transform yoksa birim (null)
function ctmTo(el, root) {
  for (let n = el; n && n !== root; n = n.parentNode) {
    if (n.getAttribute?.('transform')) {
      const a = root.getScreenCTM();
      const b = el.getScreenCTM();
      return a && b ? a.inverse().multiply(b) : null;
    }
  }
  return null;
}

function samplesOf(g, root) {
  const out = [];
  for (const el of g.querySelectorAll('path, line, polyline, polygon, circle, ellipse, rect')) {
    if (typeof el.getTotalLength !== 'function') continue;
    let len = 0;
    try {
      len = el.getTotalLength();
    } catch {
      continue;
    }
    const m = ctmTo(el, root);
    const n = Math.max(1, Math.ceil(len / STEP));
    for (let i = 0; i <= n; i++) {
      const p = el.getPointAtLength((len * i) / n);
      out.push(m ? [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f] : [p.x, p.y]);
    }
  }
  return out;
}

const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
const opposite = (u, v) => (u > 1e-9 && v < -1e-9) || (u < -1e-9 && v > 1e-9);
// İki doğru parçası gerçekten kesişiyor mu (yalnız uçta değme ya da doğrusal çakışma sayılmaz)
function segCross(a, b, c, d) {
  return opposite(cross(c, d, a), cross(c, d, b)) && opposite(cross(a, b, c), cross(a, b, d));
}
function segPointDist(a, b, p) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
}
// Doğru parçası, EPS kadar küçültülmüş dikdörtgenin içinden geçiyor mu (Liang–Barsky kırpması)
function segHitsRect(a, b, r) {
  const x0 = r.x0 + EPS;
  const y0 = r.y0 + EPS;
  const x1 = r.x1 - EPS;
  const y1 = r.y1 - EPS;
  if (x1 <= x0 || y1 <= y0) return false;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
  }
  return t0 <= t1;
}
// Dairenin dikdörtgene binme derinliği: r − (merkezin dikdörtgene uzaklığı); içerideyse r
function discRectDepth(c, r) {
  const dx = Math.max(r.x0 - c.x, 0, c.x - r.x1);
  const dy = Math.max(r.y0 - c.y, 0, c.y - r.y1);
  return c.r - Math.hypot(dx, dy);
}
const overlap = (a, b) => Math.min(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const inRect = (p, r) => p[0] > r.x0 && p[0] < r.x1 && p[1] > r.y0 && p[1] < r.y1;

/**
 * Paftayı denetler. svg: pafta SVG metni (viewBox kâğıt mm). frame: çizim çerçevesi (yazı ve halka bunun içinde kalır).
 * Dönüş: { counts (AUDIT_KEYS, tam sayı), issues (okunur açıklamalar), metrics { balloons, leaderTotal, leaderMax } }
 */
export function auditSheet(svg, { frame = { x0: 20, y0: 10, x1: 410, y1: 287 } } = {}) {
  const counts = Object.fromEntries(AUDIT_KEYS.map((k) => [k, 0]));
  const issues = [];
  const add = (k, msg) => {
    counts[k]++;
    issues.push(`${k}: ${msg}`);
  };
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-40000px;top:0;width:420mm;height:297mm;overflow:hidden;visibility:hidden;';
  holder.innerHTML = String(svg);
  document.body.appendChild(holder);
  try {
    const root = holder.querySelector('svg');
    if (!root) return { counts, issues, metrics: { balloons: 0, leaderTotal: 0, leaderMax: 0 } };

    // Görünüşler ve geometri örnekleri
    const views = [...root.querySelectorAll('[data-role="geo"]')].map((g) => {
      const b = nums(g.getAttribute('data-box'));
      return {
        key: g.getAttribute('data-view') || '', box: b.length === 4 ? { x0: b[0], y0: b[1], x1: b[2], y1: b[3] } : null,
        map: nums(g.getAttribute('data-map')), pts: samplesOf(g, root),
      };
    });
    const allPts = views.flatMap((v) => v.pts);
    const titleFirst = new Map();
    for (const g of root.querySelectorAll('[data-role="title"]')) {
      const k = g.getAttribute('data-view') || '';
      if (!titleFirst.has(k)) titleFirst.set(k, (g.querySelector('text')?.textContent || '').trim());
    }
    const moved = (k) => /^[A-Z]$/.test(titleFirst.get(k) || '');

    // Yazılar
    const texts = [...root.querySelectorAll('text')].map((el) => {
      const t = readText(el);
      return {
        el, str: t.str, box: textBox(t), role: el.closest('[data-role]')?.getAttribute('data-role') || '',
        frame: !!el.closest('[data-role="frame"]'), tb: !!el.closest('[data-role="tb"]'), balloon: el.closest('[data-role="balloon"]'),
      };
    });

    // Balonlar: halka en büyük daire, uç öncünün halka merkezinden uzak ucu
    const balloons = [...root.querySelectorAll('[data-role="balloon"]')].map((g) => {
      const ring = [...g.querySelectorAll('circle')]
        .map((c) => ({ x: +c.getAttribute('cx'), y: +c.getAttribute('cy'), r: +c.getAttribute('r') }))
        .reduce((best, c) => (!best || c.r > best.r ? c : best), null);
      const ln = g.querySelector('[data-role="leader"]');
      let leader = null;
      if (ln && ring) {
        const p = [+ln.getAttribute('x1'), +ln.getAttribute('y1')];
        const q = [+ln.getAttribute('x2'), +ln.getAttribute('y2')];
        const far = Math.hypot(p[0] - ring.x, p[1] - ring.y) >= Math.hypot(q[0] - ring.x, q[1] - ring.y);
        leader = far ? { anchor: p, edge: q } : { anchor: q, edge: p };
        leader.len = Math.hypot(leader.edge[0] - leader.anchor[0], leader.edge[1] - leader.anchor[1]);
      }
      const label = g.getAttribute('data-label') || (g.querySelector('text')?.textContent || '').trim();
      return { g, ring, leader, label, view: g.getAttribute('data-view') || '' };
    }).filter((b) => b.ring);
    const at = (b) => `${b.label} (${f1(b.ring.x)}, ${f1(b.ring.y)})`;

    // Antet dikdörtgeni: antet gruplarındaki yazı dışı öğelerin sınır kutusu
    let tbRect = null;
    for (const g of root.querySelectorAll('[data-role="tb"]')) {
      for (const el of g.querySelectorAll('rect, line, path, polyline, polygon, circle')) {
        const bb = el.getBBox();
        const r = { x0: bb.x, y0: bb.y, x1: bb.x + bb.width, y1: bb.y + bb.height };
        tbRect = tbRect
          ? { x0: Math.min(tbRect.x0, r.x0), y0: Math.min(tbRect.y0, r.y0), x1: Math.max(tbRect.x1, r.x1), y1: Math.max(tbRect.y1, r.y1) }
          : r;
      }
    }
    const dimLines = [...root.querySelectorAll('[data-role="dim"] line')]
      .map((l) => [[+l.getAttribute('x1'), +l.getAttribute('y1')], [+l.getAttribute('x2'), +l.getAttribute('y2')]]);

    // Balon sayıları
    for (const b of balloons) {
      const c = b.ring;
      if (allPts.some(([x, y]) => Math.hypot(x - c.x, y - c.y) < c.r + 0.15)) add('balloonOnGeo', at(b));
      const inView = views.find((v) => v.box && inRect([c.x, c.y], v.box));
      if (inView) add('balloonInView', `${at(b)} → ${inView.key}`);
      const onText = texts.find((t) => t.balloon !== b.g && discRectDepth(c, t.box) > EPS);
      if (onText) add('balloonOnText', `${at(b)} → "${onText.str}"`);
      if (c.x - c.r < frame.x0 - EPS || c.x + c.r > frame.x1 + EPS || c.y - c.r < frame.y0 - EPS || c.y + c.r > frame.y1 + EPS) {
        add('outOfFrame', `balon ${at(b)}`);
      }
      if (tbRect && discRectDepth(c, tbRect) > EPS) add('onTitleBlock', `balon ${at(b)}`);
    }
    for (let i = 0; i < balloons.length; i++) {
      for (let j = i + 1; j < balloons.length; j++) {
        const a = balloons[i];
        const b = balloons[j];
        if (Math.hypot(a.ring.x - b.ring.x, a.ring.y - b.ring.y) < a.ring.r + b.ring.r + 0.5) add('balloonOnBalloon', `${at(a)} – ${at(b)}`);
        if (a.leader && b.leader && segCross(a.leader.anchor, a.leader.edge, b.leader.anchor, b.leader.edge)) {
          add('leaderCross', `${a.label} – ${b.label}`);
        }
      }
    }

    // Öncü: iki ucundan 0,3 mm içeride kalan kısmı başka halkaya, ölçü çizgisine, yazıya, başka görünüş kutusuna değmez;
    // uç kendi görünüşünün geometrisine 1,5 mm'den yakın
    for (const b of balloons) {
      const L = b.leader;
      if (!L) continue;
      if (L.len > 0.6) {
        const ux = (L.edge[0] - L.anchor[0]) / L.len;
        const uy = (L.edge[1] - L.anchor[1]) / L.len;
        const p = [L.anchor[0] + 0.3 * ux, L.anchor[1] + 0.3 * uy];
        const q = [L.edge[0] - 0.3 * ux, L.edge[1] - 0.3 * uy];
        const own = b.view || views.find((v) => v.box && inRect(L.anchor, v.box))?.key || '';
        const why = balloons.filter((o) => o !== b && segPointDist(p, q, [o.ring.x, o.ring.y]) < o.ring.r - EPS).map((o) => `halka ${o.label}`)
          .concat(dimLines.filter(([c, d]) => segCross(p, q, c, d)).map(() => 'ölçü çizgisi'))
          .concat(texts.filter((t) => t.balloon !== b.g && segHitsRect(p, q, t.box)).map((t) => `yazı "${t.str}"`))
          .concat(views.filter((v) => v.box && v.key !== own && segHitsRect(p, q, v.box)).map((v) => `görünüş ${v.key}`));
        if (why.length) add('leaderThrough', `${b.label}: ${[...new Set(why)].join(', ')}`);
      }
      const ownPts = (() => {
        const byKey = views.filter((v) => v.key && v.key === b.view);
        const byBox = views.filter((v) => v.box && inRect(L.anchor, v.box));
        const vs = byKey.length ? byKey : byBox.length ? byBox : views;
        return vs.flatMap((v) => v.pts);
      })();
      let dmin = Infinity;
      for (const [x, y] of ownPts) dmin = Math.min(dmin, Math.hypot(x - L.anchor[0], y - L.anchor[1]));
      if (ownPts.length && dmin > 1.5) add('anchorOffGeo', `${b.label}: ${f1(dmin)} mm`);
    }

    // Yazılar: başlık ve eksen harfi geometriye, yazı yazıya binmez; yazı çerçevede, antetin dışında
    for (const t of texts) {
      if (t.role === 'title' || t.role === 'axis') {
        const r = { x0: t.box.x0 + EPS, y0: t.box.y0 + EPS, x1: t.box.x1 - EPS, y1: t.box.y1 - EPS };
        if (allPts.some((p) => inRect(p, r))) add('titleOnGeo', `"${t.str}"`);
      }
      if (!t.frame && (t.box.x0 < frame.x0 - EPS || t.box.x1 > frame.x1 + EPS || t.box.y0 < frame.y0 - EPS || t.box.y1 > frame.y1 + EPS)) {
        add('outOfFrame', `"${t.str}"`);
      }
      if (tbRect && !t.tb && overlap(t.box, tbRect) > EPS) add('onTitleBlock', `"${t.str}"`);
    }
    for (let i = 0; i < texts.length; i++) {
      for (let j = i + 1; j < texts.length; j++) {
        if (overlap(texts[i].box, texts[j].box) > 0.1) add('textOnText', `"${texts[i].str}" – "${texts[j].str}"`);
      }
    }

    // Birinci açı hizası: ÖN, ÜST (kapakta ALT) aynı yatay eksende; ok yöntemine alınmamış yükseltiler aynı düşey eksende
    const align = (keys, idx) => {
      const vs = views.filter((v) => keys.includes(v.key) && !moved(v.key) && v.map.length === 5);
      for (const v of vs.slice(1)) {
        const c0 = vs[0].map[idx] - vs[0].map[2] * vs[0].map[idx + 3];
        const c = v.map[idx] - v.map[2] * v.map[idx + 3];
        if (Math.abs(c - c0) > EPS) add('alignment', `${v.key} ↔ ${vs[0].key}: ${f1(Math.abs(c - c0))} mm`);
      }
    };
    align(COLUMN_KEYS, 0);
    align(ROW_KEYS, 1);

    if (/<path/.test(String(svg)) && !views.length) add('missingRoles', 'pafta çizgisi var, data-role="geo" yok');

    const lens = balloons.filter((b) => b.leader).map((b) => b.leader.len);
    return {
      counts, issues,
      metrics: { balloons: balloons.length, leaderTotal: lens.reduce((s, v) => s + v, 0), leaderMax: lens.length ? Math.max(...lens) : 0 },
    };
  } finally {
    holder.remove();
  }
}

/**
 * Balon yerleştirme (V2.21): dış etiketleme. Balonlar görünüşün dışında, kutunun kenarlarına koşut satır ve sütunlardaki
 * yuvalara konur; öğe ile yuva, öncülerin toplam boyu en küçük olacak biçimde eşlenir (Macar algoritması). Kuralı bozan
 * eşleşme (engeli ya da başka öncüyü kesen, başka halkanın yakınından ya da çizgi boyunca giden öncü) yasaklanır ve eşleme
 * yeniden çözülür.
 * Kaynaklar:
 *   ISO 6433:2012: balonlar satır ya da sütunlarda, aynı boyda; öncüler kısa, kesişmez.
 *   ISO 128-3:2022: öncü ucu şeklin içinde noktayla biter.
 *   Bekos, Kaufmann, Symvonis, Wolff 2007 (Comput. Geom. 36(3):215–236): sınır etiketlemede en küçük toplam öncü boylu
 *     eşleme kesişmez (kesişen iki öncü yer değiştirince toplam kısalır).
 *   Bekos, Niedermann, Nöllenburg 2019 (Comput. Graph. Forum 38(3):833–860): dış etiketleme yöntemleri.
 * Bütün değerler kâğıt mm'sidir.
 */

const len = (l) => Math.hypot(l[2] - l[0], l[3] - l[1]);
function segPointDist(l, x, y) {
  const dx = l[2] - l[0];
  const dy = l[3] - l[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - l[0]) * dx + (y - l[1]) * dy) / l2)) : 0;
  return Math.hypot(l[0] + t * dx - x, l[1] + t * dy - y);
}
const rectDist = (r, x, y) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1));
// Doğru parçası dikdörtgenin içinden geçiyor mu (Liang–Barsky); kenara yalnız değmek sayılmaz
function segHitsRect(l, r) {
  const e = 1e-6;
  const dx = l[2] - l[0];
  const dy = l[3] - l[1];
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[-dx, l[0] - (r.x0 + e)], [dx, r.x1 - e - l[0]], [-dy, l[1] - (r.y0 + e)], [dy, r.y1 - e - l[1]]]) {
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

/**
 * Yuvalar: kutunun istenen yanlarında, kenardan gap + D/2 uzakta satır (üst, alt) ve sütunlar (sol, sağ). Komşu yuvalar
 * arası step = D + 1,5 (ISO 6433: balonlar bir hizada, aralıklı). Satır köşeden ext yuva taşar; sütun iki satırın arasında
 * kalır. rows = 2: dışta step daha uzakta ikinci sıra. İki yuva D'den yakın olmaz (önce üretilen kalır).
 */
export function makeSlots(box, sides, { D, gap = 5, ext = 3, rows = 1 } = {}) {
  const step = D + 1.5;
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  const w = box.x1 - box.x0;
  const h = box.y1 - box.y0;
  const offsets = (lim) => {
    const n = Math.floor(lim / step + 1e-9);
    return lim < 0 ? [] : Array.from({ length: 2 * n + 1 }, (_, i) => (i - n) * step);
  };
  const out = [];
  for (let row = 0; row < rows; row++) {
    const off = gap + D / 2 + row * step;
    for (const side of sides) {
      if (side === 'top' || side === 'bottom') {
        const y = side === 'top' ? box.y0 - off : box.y1 + off;
        for (const dx of offsets(w / 2 + ext * step)) out.push({ x: cx + dx, y, side, row });
      } else if (side === 'left' || side === 'right') {
        const x = side === 'left' ? box.x0 - off : box.x1 + off;
        for (const dy of offsets(h / 2 + off - step)) out.push({ x, y: cy + dy, side, row });
      }
    }
  }
  const kept = [];
  for (const s of out) if (kept.every((k) => Math.hypot(k.x - s.x, k.y - s.y) >= D - 1e-9)) kept.push(s);
  return kept;
}

/**
 * Öncü ucu: öğe merkezinden toward'a giden ışının dış sınırı kestiği nokta, ışın boyunca 0,6 mm malzemeye kaydırılır:
 * boşlukta (delik, açıklık) dışarı, dolu öğede (burç, kulak) içeri. Uç böylece çizginin üstüne değil, parçanın içine düşer
 * (ISO 128-3: öncü şeklin içinde noktayla biter).
 * Dikdörtgen öğenin açık kenarları f.open ('top' | 'bottom' | 'left' | 'right', kâğıtta): duvar üstüne açılan çentikte ya da
 * kenara açık kesimde o kenarın ötesinde malzeme yoktur. Işın açık kenardan çıkıyorsa uç aynı doğruda karşı (kapalı) kenarın
 * 0,6 mm ötesine alınır: öncü açıklıktan girer, uç yine öğe ile balonu birleştiren doğru üstündedir (spec §7.6).
 */
export function anchorOf(f, toward) {
  let ux = toward[0] - f.x;
  let uy = toward[1] - f.y;
  const L = Math.hypot(ux, uy);
  if (L < 1e-12) {
    ux = 0;
    uy = -1;
  } else {
    ux /= L;
    uy /= L;
  }
  let t;
  if (f.shape.kind === 'circle') t = f.shape.r;
  else {
    const tx = Math.abs(ux) > 1e-12 ? f.shape.hw / Math.abs(ux) : Infinity;
    const ty = Math.abs(uy) > 1e-12 ? f.shape.hh / Math.abs(uy) : Infinity;
    t = Math.min(tx, ty);
    const exit = (sx, sy) => (tx <= ty ? (sx > 0 ? 'right' : 'left') : sy > 0 ? 'bottom' : 'top');
    const open = f.open || [];
    if (open.includes(exit(ux, uy)) && !open.includes(exit(-ux, -uy))) {
      ux = -ux;
      uy = -uy;
    }
  }
  const shift = f.body === 'solid' ? -Math.min(0.6, t / 2) : 0.6;
  return [f.x + (t + shift) * ux, f.y + (t + shift) * uy];
}

/**
 * Atama (Macar algoritması, Kuhn–Munkres; potansiyelli O(n²m) biçimi): cost n × m; satır i'ye verilen sütun döner, toplam
 * en küçüktür. Sütun satırdan azsa artan satırlar -1 alır. Sonsuz ya da sayı olmayan maliyet çok büyük sayılır.
 */
export function assign(cost) {
  const n = cost.length;
  if (!n) return [];
  const m0 = cost[0]?.length || 0;
  const m = Math.max(m0, n);
  let maxAbs = 1;
  for (const row of cost) for (const v of row) if (Number.isFinite(v)) maxAbs = Math.max(maxAbs, Math.abs(v));
  const BIG = maxAbs * (n + 1) * 4 + 1;
  const a = (i, j) => (j < m0 && Number.isFinite(cost[i][j]) ? cost[i][j] : BIG);
  const u = new Float64Array(n + 1);
  const v = new Float64Array(m + 1);
  const p = new Int32Array(m + 1);
  const way = new Int32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Float64Array(m + 1).fill(Infinity);
    const used = new Uint8Array(m + 1);
    do {
      used[j0] = 1;
      const i0 = p[j0];
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = a(i0 - 1, j - 1) - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0);
  }
  const ans = new Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j] && j - 1 < m0) ans[p[j] - 1] = j - 1;
  return ans;
}

/** İki doğru parçası [x1, y1, x2, y2] gerçekten kesişiyor mu: ortak uç ya da yalnız uçla değme sayılmaz */
export function segmentsCross(a, b) {
  const o = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d1 = o(b[0], b[1], b[2], b[3], a[0], a[1]);
  const d2 = o(b[0], b[1], b[2], b[3], a[2], a[3]);
  const d3 = o(a[0], a[1], a[2], a[3], b[0], b[1]);
  const d4 = o(a[0], a[1], a[2], a[3], b[2], b[3]);
  return d1 * d2 < -1e-12 && d3 * d4 < -1e-12;
}

const ringHits = (o, s, R) => (o.kind === 'rect' ? rectDist(o, s.x, s.y) < R
  : o.kind === 'seg' ? segPointDist([o.x1, o.y1, o.x2, o.y2], s.x, s.y) < R
    : o.kind === 'circle' ? Math.hypot(o.x - s.x, o.y - s.y) < R + o.r : false);
const leaderHits = (o, l) => (o.kind === 'rect' ? segHitsRect(l, o)
  : o.kind === 'seg' ? segmentsCross(l, [o.x1, o.y1, o.x2, o.y2])
    : o.kind === 'circle' ? segPointDist(l, o.x, o.y) < o.r : false);

// Geometri örnekleri için ızgara: (x, y) noktasının r yakınında örnek var mı
function nearIndex(pts, r) {
  if (!pts?.length) return null;
  const map = new Map();
  for (const q of pts) {
    const k = `${Math.floor(q[0] / r)},${Math.floor(q[1] / r)}`;
    const cell = map.get(k);
    if (cell) cell.push(q);
    else map.set(k, [q]);
  }
  return (x, y) => {
    const cx = Math.floor(x / r);
    const cy = Math.floor(y / r);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const q of map.get(`${cx + i},${cy + j}`) || []) if (Math.hypot(q[0] - x, q[1] - y) < r) return true;
      }
    }
    return false;
  };
}
// Öncünün geometri çizgisine 0,3 mm'den yakın giden en uzun kesintisiz parçası (mm)
function alongRun(l, near) {
  const L = len(l);
  const n = Math.max(1, Math.ceil(L / 0.2));
  let run = 0;
  let best = 0;
  for (let k = 0; k <= n; k++) {
    if (near(l[0] + (k / n) * (l[2] - l[0]), l[1] + (k / n) * (l[3] - l[1]))) {
      run += L / n;
      best = Math.max(best, run);
    } else run = 0;
  }
  return best;
}

/**
 * Balonları yerleştirir. features: { id, x, y, shape, body, open? }; slots: makeSlots çıktısı; obstacles: halka ve öncünün
 * değmeyeceği dikdörtgen, doğru parçası ve daireler; geometry: görünüş çizgilerinin örnekleri ([x, y]); pad: halka ile
 * engel arasında kalacak en az boşluk (mm).
 * Dönüş: placed { id, slot, anchor, leader [x1, y1, x2, y2] } (her zaman kurala uyar; force ile konanlar forced: true),
 * unplaced (yerleşemeyen öğe kimlikleri).
 */
export function placeLabels(features, slots, { D, obstacles = [], geometry = [], maxRounds = 20, force = false, pad = 0 } = {}) {
  const R = D / 2;
  const ok = slots.filter((s) => !obstacles.some((o) => ringHits(o, s, R + pad)));
  const n = features.length;
  const m = ok.length;
  if (!n) return { placed: [], unplaced: [] };
  const near = nearIndex(geometry, 0.3);
  const dist = features.map((f) => ok.map((s) => Math.hypot(s.x - f.x, s.y - f.y)));
  const banned = new Set();
  const leaderOf = (i, j) => {
    const s = ok[j];
    const a = anchorOf(features[i], [s.x, s.y]);
    const dx = s.x - a[0];
    const dy = s.y - a[1];
    const L = Math.hypot(dx, dy) || 1;
    return [a[0], a[1], s.x - (dx / L) * R, s.y - (dy / L) * R];
  };
  const solve = () => {
    if (!m) return new Array(n).fill(-1);
    const sol = assign(dist.map((row, i) => row.map((d, j) => (banned.has(i * m + j) ? Infinity : d))));
    return sol.map((j, i) => (j >= 0 && !banned.has(i * m + j) ? j : -1));
  };
  // Kuralı bozanlar: öğe → bozulan kural sayısı
  const audit = (sol) => {
    const P = [];
    for (let i = 0; i < n; i++) if (sol[i] >= 0) P.push(i);
    const L = new Map(P.map((i) => [i, leaderOf(i, sol[i])]));
    const bad = new Map();
    const flag = (i) => bad.set(i, (bad.get(i) || 0) + 1);
    for (const i of P) {
      const l = L.get(i);
      if (obstacles.some((o) => leaderHits(o, l))) flag(i);
      for (const k of P) if (k !== i && segPointDist(l, ok[sol[k]].x, ok[sol[k]].y) < R + 0.3) flag(i);
      if (near && alongRun(l, near) > 2) flag(i);
    }
    for (let a = 0; a < P.length; a++) {
      for (let b = a + 1; b < P.length; b++) {
        const la = L.get(P[a]);
        const lb = L.get(P[b]);
        if (segmentsCross(la, lb)) flag(len(la) >= len(lb) ? P[a] : P[b]);
      }
    }
    return { bad, L };
  };
  let sol = solve();
  for (let round = 0; round < maxRounds; round++) {
    const { bad } = audit(sol);
    if (!bad.size) break;
    for (const i of bad.keys()) banned.add(i * m + sol[i]);
    sol = solve();
  }
  // Hâlâ bozanlar birer birer çıkarılır: en çok kural bozan, eşitse öncüsü en uzun olan
  for (;;) {
    const { bad, L } = audit(sol);
    if (!bad.size) break;
    let worst = -1;
    for (const [i, c] of bad) {
      if (worst < 0 || c > bad.get(worst) || (c === bad.get(worst) && len(L.get(i)) > len(L.get(worst)))) worst = i;
    }
    sol[worst] = -1;
  }
  const placed = [];
  const unplaced = [];
  const used = new Set();
  for (let i = 0; i < n; i++) {
    if (sol[i] < 0) continue;
    used.add(sol[i]);
    const l = leaderOf(i, sol[i]);
    placed.push({ id: features[i].id, slot: ok[sol[i]], anchor: [l[0], l[1]], leader: l });
  }
  for (let i = 0; i < n; i++) {
    if (sol[i] >= 0) continue;
    let best = -1;
    if (force) for (let j = 0; j < m; j++) if (!used.has(j) && (best < 0 || dist[i][j] < dist[i][best])) best = j;
    if (best < 0) {
      unplaced.push(features[i].id);
      continue;
    }
    used.add(best);
    const l = leaderOf(i, best);
    placed.push({ id: features[i].id, slot: ok[best], anchor: [l[0], l[1]], leader: l, forced: true });
  }
  return { placed, unplaced };
}

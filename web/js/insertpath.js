// Kaydırarak takma yolu (V2.10). Duvar düzlemini geçen konnektörlü kart, karşı duvara kaydırılmış olarak indirilir ve
// konnektör ekseni boyunca pencereye itilir. Bu modül o yolun ne kadar açık olduğunu hesaplar: kavite duvarı ve iç köşe
// yayı, önde kalan engeller (köşe boss'u, standoff, kenar desteği) ve yan duvar açıklıklarının sınırları. Montaj
// paftasındaki takma sırası notu da buradan üretilir.

export const OPPOSITE_SIDE = Object.freeze({ '-X': '+X', '+X': '-X', '-Y': '+Y', '+Y': '-Y' });

const EPS = 1e-6;

// mm değeri: en çok iki ondalık, sondaki sıfırlar atılır, ondalık virgül
export function fmtMm(v) {
  return String(Math.round(v * 100) / 100).replace('.', ',');
}

// Kutunun (min/max; [0] ve [1] kullanılır) kavite içinde `axis` ekseninde `dir` yönünde gidebileceği yol (≥ 0).
// Sınır düz duvar ve kavitenin iç köşe yaylarıdır (yarıçap rIn). Yayda en çok kısıtlanan nokta, kutunun dik eksendeki
// köşe bölgesine giren ucudur; iki uç ayrı ayrı sınanır.
export function cavityTravel(box2, cav, rIn, axis, dir) {
  const perp = 1 - axis;
  const lo = Math.max(box2.min[perp], cav.min[perp]);
  const hi = Math.min(box2.max[perp], cav.max[perp]);
  const front = dir > 0 ? box2.max[axis] : box2.min[axis];
  let travel = dir > 0 ? cav.max[axis] - front : front - cav.min[axis];
  const r = Math.max(0, rIn || 0);
  if (r > 0) {
    const ca = dir > 0 ? cav.max[axis] - r : cav.min[axis] + r;
    for (const q of [lo, hi]) {
      let cp = null;
      if (q < cav.min[perp] + r) cp = cav.min[perp] + r;
      else if (q > cav.max[perp] - r) cp = cav.max[perp] - r;
      if (cp === null) continue;
      const d = Math.abs(q - cp);
      const reach = d >= r ? 0 : Math.sqrt(r * r - d * d);
      const allowed = ca + dir * reach;
      travel = Math.min(travel, dir > 0 ? allowed - front : front - allowed);
    }
  }
  return Math.max(0, travel);
}

// Hareket eden kutuların (kart plakası ve parçaları) `axis` ekseninde `dir` yönünde birlikte gidebileceği yol.
// moving: [{ name, min, max, through? }]: through, karşı duvardaki çentikten geçen parçadır, kavite sınırına sayılmaz.
// obstacles: [{ name, kind, min, max }]: tabandan yükselen engeller; tepesi parçanın tabanından yüksekse, dik eksende
// örtüşüyorsa ve öndeyse sayılır. limits: [{ name, kind, free }]: hazır hesaplanmış yol sınırları (yan duvar açıklığı).
// Dönüş { free, by: { name, kind, part } }; en küçük yol kazanır, eşitlikte ilk bulunan kalır.
export function slideFree({ moving, obstacles = [], limits = [], cav, rIn, axis, dir }) {
  const perp = 1 - axis;
  let best = null;
  const take = (free, by) => { if (!best || free < best.free - EPS) best = { free, by }; };
  for (const m of moving) {
    if (!m.through) take(cavityTravel(m, cav, rIn, axis, dir), { name: '', kind: 'wall', part: m.name });
    for (const o of obstacles) {
      if (!(o.max[2] > m.min[2] + EPS)) continue;
      if (!(o.min[perp] < m.max[perp] - EPS && o.max[perp] > m.min[perp] + EPS)) continue;
      const gap = dir > 0 ? o.min[axis] - m.max[axis] : m.min[axis] - o.max[axis];
      let free = gap;
      if (gap < -EPS) {
        const behind = dir > 0 ? o.max[axis] <= m.min[axis] + EPS : o.min[axis] >= m.max[axis] - EPS;
        if (behind) continue;
        free = 0;
      }
      take(Math.max(0, free), { name: o.name, kind: o.kind, part: m.name });
    }
  }
  for (const l of limits) take(Math.max(0, l.free), { name: l.name, kind: l.kind, part: l.part ?? l.name });
  return best || { free: Infinity, by: null };
}

// Montaj paftası notu: yolu açık kaydırarak takılan portlar için takma sırası; yoksa null
export function insertNote(ports) {
  const ok = (ports || []).filter((pt) => pt?.insert?.ok && pt.insert.mode === 'slide');
  if (!ok.length) return null;
  const first = ok[0];
  const need = Math.max(...ok.map((pt) => pt.insert.need));
  const names = ok.map((pt) => pt.name).join(', ');
  const target = ok.length > 1 ? 'pencerelerine' : 'pencereye';
  return `Takma sırası: kart ${first.insert.side} yönüne en az ${fmtMm(need)} mm kaydırılmış olarak indirilir, sonra ${first.side} yönüne itilerek ${names} ${target} oturtulur; vidalar bundan sonra takılır.`;
}

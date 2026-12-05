/*
 * Patlatılmış görünüş yerleşimi (yalnızca görsel; three.js'siz, saf). Görüntüleyici her parçanın dinlenme sınır kutusunu
 * verir; montaj sırasıyla her katmanın en küçük ayrılması hesaplanır:
 *   yukarı: taban (sabit) → burç ve aralayıcı → kart → kart pulu → kart vidası → O-ring → kapak → kapak pulu → kapak vidası
 *           (O-ring montajda kapaktan hemen önce kanala takılır; kart katmanlarından sonra geldiği için kartı itmez)
 *   aşağı:  aralayıcının alttan vidası, alttan cebe giren altıgen somun → DIN klipsi
 *   yana:   kare somun (yuvanın açıldığı yön), panel elemanları (dış yön; kapaktakiler kapakla birlikte)
 *   dışa:   port kapağı (duvar normali): kapak → O-ring (yarı yolda) → vidalar ve sızdırmazlık pulları (kapağın dışında)
 * Bir katman tek ofsetle ayrılır (hizalı, okunur). Yukarı katmanlarda parça, kendinden önce yerleşmiş ve XY'de örtüşen her
 * parçanın bir boşluk (g) üstünde kalır; pul ve vida kartın gövdesine (core: kart levhası) göre dizilir, uzun bileşenlere
 * göre değil. Burç katmanı yalnızca kendi boyu kadar çıkar (gövdenin içinde, göbeğinin üstünde kalır).
 */

/** Yukarı katmanlar, montaj sırasıyla (burç katmanından sonra) */
const UP = ['pcb', 'pcbWasher', 'pcbScrew', 'seal', 'lid', 'lidWasher', 'lidScrew'];
/** Deliğe geçen elemanlar: kartın levhasına göre dizilir */
const THROUGH = new Set(['pcbWasher', 'pcbScrew', 'lidWasher', 'lidScrew']);
const EPS = 0.01;

/** Boşluk: kutu yüksekliğinin %12'si, 2,5–10 mm */
export const explodeGap = (height) => Math.min(10, Math.max(2.5, 0.12 * height));

const xyOverlap = (a, b) => a.min[0] < b.max[0] - EPS && b.min[0] < a.max[0] - EPS && a.min[1] < b.max[1] - EPS && b.min[1] < a.max[1] - EPS;
const heightOf = (b) => b.max[2] - b.min[2];
const unit = (d) => {
  const l = Math.hypot(d[0], d[1], d[2]);
  return l > 0 ? [d[0] / l, d[1] / l, d[2] / l] : [0, 0, 1];
};
const extentAlong = (b, d) => Math.abs(d[0]) * (b.max[0] - b.min[0]) + Math.abs(d[1]) * (b.max[1] - b.min[1]) + Math.abs(d[2]) * (b.max[2] - b.min[2]);
/** Kutunun d boyunca izdüşüm aralığı [en küçük, en büyük] (d birim) */
const proj = (b, d) => {
  let lo = 0;
  let hi = 0;
  for (let k = 0; k < 3; k++) {
    const a = b.min[k] * d[k];
    const c = b.max[k] * d[k];
    lo += Math.min(a, c);
    hi += Math.max(a, c);
  }
  return [lo, hi];
};
/** Port kapağı katmanları: duvar normali (dir) boyunca dışa */
const COVER = ['cover', 'coverSeal', 'coverFix'];

/**
 * items: [{ id, layer, box: { min: [x,y,z], max: [x,y,z] }, core?: { min, max }, dir?: [x,y,z], travel?: number }]
 *   layer: base | clip | below | side | insert | pcb | pcbWasher | pcbScrew | seal | lid | lidWasher | lidScrew | panel | lidPanel |
 *   cover | coverSeal | coverFix (port kapağı, O-ring'i, vidaları ve pulları; dir duvarın dış normali)
 *   travel: parçanın kendi en küçük yolu (boşluksuz); verilmezse katmanın kuralı (burç: kutu yüksekliği; alttan eleman: tabandan
 *   çıkış; kare somun: 1,6 × genişlik)
 * gap verilmezse taban ve kapak (yoksa tüm parçalar) yüksekliğinden.
 * Dönüş: { gap, offsets: Map<id, [dx, dy, dz]> (tam patlatılmış), bounds: { min, max } | null (tam patlatılmış sınır kutusu) }
 */
export function explodeLayout(items, { gap } = {}) {
  const offsets = new Map();
  const of = (layer) => items.filter((i) => i.layer === layer);
  const shell = [...of('base'), ...of('lid')];
  const hItems = shell.length ? shell : items;
  const g = gap > 0 ? gap
    : explodeGap(hItems.length ? Math.max(...hItems.map((i) => i.box.max[2])) - Math.min(...hItems.map((i) => i.box.min[2])) : 0);
  const base = of('base')[0] || null;

  // Yukarı
  const placed = [];
  const put = (list, dz) => { for (const i of list) { offsets.set(i.id, [0, 0, dz]); placed.push({ it: i, dz }); } };
  put(of('base'), 0);
  const ins = of('insert');
  if (ins.length) put(ins, Math.max(...ins.map((i) => i.travel ?? heightOf(i.box))) + g);
  for (const layer of UP) {
    const list = of(layer);
    if (!list.length) continue;
    let dz = g * (layer === 'pcb' ? 2 : 1);
    for (const i of list) {
      for (const p of placed) {
        if (!xyOverlap(i.box, p.it.box)) continue;
        const top = (THROUGH.has(layer) && p.it.core ? p.it.core.max[2] : p.it.box.max[2]) + p.dz;
        dz = Math.max(dz, top + g - i.box.min[2]);
      }
    }
    put(list, dz);
  }

  // Aşağı: alttan elemanlar tabandan tamamen çıkar; klips onların ve tabanın altına iner
  const below = of('below');
  const down = base ? [{ it: base, dz: 0 }] : [];
  if (below.length) {
    const dz = -(Math.max(...below.map((i) => i.travel ?? (base ? i.box.max[2] - base.box.min[2] : heightOf(i.box)))) + g);
    for (const i of below) { offsets.set(i.id, [0, 0, dz]); down.push({ it: i, dz }); }
  }
  const clips = of('clip');
  if (clips.length) {
    let d = 2 * g;
    for (const c of clips) {
      for (const p of down) if (xyOverlap(c.box, p.it.box)) d = Math.max(d, c.box.max[2] - (p.it.box.min[2] + p.dz) + g);
    }
    for (const c of clips) offsets.set(c.id, [0, 0, -d]);
  }

  // Yana ve dışa
  for (const i of of('side')) {
    const d = unit(i.dir || [1, 0, 0]);
    const t = (i.travel ?? 1.6 * extentAlong(i.box, d)) + g;
    offsets.set(i.id, [d[0] * t, d[1] * t, d[2] * t]);
  }
  for (const i of of('panel')) {
    const d = unit(i.dir || [0, 0, 1]);
    const t = extentAlong(i.box, d) + g;
    offsets.set(i.id, [d[0] * t, d[1] * t, d[2] * t]);
  }
  const lidItem = of('lid')[0];
  const lidDz = lidItem ? offsets.get(lidItem.id)[2] : 0;
  for (const i of of('lidPanel')) {
    const d = unit(i.dir || [0, 0, 1]);
    const t = extentAlong(i.box, d) + g;
    offsets.set(i.id, [d[0] * t, d[1] * t, lidDz + d[2] * t]);
  }

  // Port kapakları (duvar başına, dir boyunca): kapak en az bir boşluk dışarı; O-ring kapağın yarı yolunda, duvarla (kapağın iç
  // yüzü) ve kapakla arasında birer boşluk kalacak kadar; vidalar ve pulları uçları kapağın dış yüzünün bir boşluk ötesinde
  const walls = new Map();
  for (const i of items) {
    if (!COVER.includes(i.layer)) continue;
    const d = unit(i.dir || [1, 0, 0]);
    const key = d.map((v) => v.toFixed(6)).join();
    if (!walls.has(key)) walls.set(key, { d, cover: [], coverSeal: [], coverFix: [] });
    walls.get(key)[i.layer].push(i);
  }
  for (const w of walls.values()) {
    const { d } = w;
    const lo = (list) => Math.min(...list.map((i) => proj(i.box, d)[0]));
    const hi = (list) => Math.max(...list.map((i) => proj(i.box, d)[1]));
    let t = g;
    if (w.coverSeal.length) {
      const face = w.cover.length ? lo(w.cover) : lo(w.coverSeal);
      t = Math.max(t, 2 * (face + g - lo(w.coverSeal)), 2 * (hi(w.coverSeal) + g - face));
    }
    const outer = w.cover.length ? hi(w.cover) + t : w.coverSeal.length ? hi(w.coverSeal) + t / 2 : null;
    const tf = Math.max(t + g, outer !== null && w.coverFix.length ? outer + g - lo(w.coverFix) : 0);
    const put2 = (list, s) => { for (const i of list) offsets.set(i.id, [d[0] * s, d[1] * s, d[2] * s]); };
    put2(w.cover, t);
    put2(w.coverSeal, t / 2);
    put2(w.coverFix, tf);
  }

  // Tanınmayan katman yerinde kalır; tam patlatılmış sınır kutusu
  let bounds = null;
  for (const i of items) {
    if (!offsets.has(i.id)) offsets.set(i.id, [0, 0, 0]);
    const o = offsets.get(i.id);
    const mn = [0, 1, 2].map((k) => i.box.min[k] + o[k]);
    const mx = [0, 1, 2].map((k) => i.box.max[k] + o[k]);
    if (!bounds) bounds = { min: mn, max: mx };
    else for (let k = 0; k < 3; k++) { bounds.min[k] = Math.min(bounds.min[k], mn[k]); bounds.max[k] = Math.max(bounds.max[k], mx[k]); }
  }
  return { gap: g, offsets, bounds };
}

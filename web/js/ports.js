/*
 * Port (konnektör açıklığı) tespiti (M3).
 * Bileşen kutuları yerine üçgen ağları duvar düzleminde kesilir: yalnızca duvarın
 * ötesine geçen kısmın kesiti alınır. Böylece ör. kartın altına inen pinler veya
 * bir modülün duvara uzak gövdeleri açıklığı büyütmez.
 * Saf fonksiyonlardır.
 */

const AX = ['X', 'Y', 'Z'];
export const NEAR_GAP = 1.0; // mm: duvara bu kadar yakın (değmeyen) gövdeler kenara dayalı sayılır
const NEAR_FACE_DEPTH = 0.6; // mm: kenara dayalı gövdede duvara bakan ön yüz kalınlığı

// Dışarıdan erişim gerektiren arayüz türü ipuçları (ad içinde)
const INTERFACE_SUBSTR = /(usb|rj-?45|rj-?11|ethernet|jack|jst|terminal|sma|bnc|hdmi|barrel|dc_?jack|type-?c|micro_?b|molex|phoenix|xt-?30|xt-?60|sim|micro_?sd|sd_?card|d-?sub|db9|m12|button|switch|sw_push|tact)/i;
// Konnektör sınıfı: arayüz türü ya da yalnız "conn" (KiCad Connector_* kütüphaneleri ve IPC adlarında iç ve dış bütün
// konnektörler bu sınıftadır; tür söylemez). RF parçasının konnektör mü modül mü olduğu bununla ayrılır
const CONNECTOR_SUBSTR = new RegExp(`${INTERFACE_SUBSTR.source}|conn`, 'i');
// İç ara bağlantı sınıfları (V2.11, görülmemiş kartlar): kartın üstünden ya da altından takılır (pin başlığı, köprü, pin
// soketi, IDC, yassı kablo FFC/FPC, kart-kart, modül soketi SO-DIMM); duvardan erişilen port değildir. Kablo ucu
// konnektörleri (klemens, Phoenix, JST, Molex, XT) hariç: üreticileri kart parçasına da "header" der (ör. Phoenix "PCB header")
const INTERNAL_SUBSTR = /(header|jumper|pin_?socket|idc|ffc|fpc|board[_-]?to[_-]?board|mezzanine|dimm)/i;
export const CABLE_NAME_RE = /terminal|phoenix|jst|molex|xt-?30|xt-?60/i;
export const isConnectorName = (name) => CONNECTOR_SUBSTR.test(String(name || ''));
export const isInternalConnectorName = (name) => INTERNAL_SUBSTR.test(String(name || '')) && !CABLE_NAME_RE.test(String(name || ''));
/** Kenar portu adı: dış arayüz türü adı var ve iç ara bağlantı sınıfı değil. Varsayılan olarak açılan port bu ölçütle seçilir */
export const isPortName = (name) => INTERFACE_SUBSTR.test(String(name || '')) && !isInternalConnectorName(name);

function emptyBox() {
  return { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
}
const isEmpty = (b) => !(b.min[0] <= b.max[0]);
function expand(b, x, y, z) {
  if (x < b.min[0]) b.min[0] = x; if (x > b.max[0]) b.max[0] = x;
  if (y < b.min[1]) b.min[1] = y; if (y > b.max[1]) b.max[1] = y;
  if (z < b.min[2]) b.min[2] = z; if (z > b.max[2]) b.max[2] = z;
}

/**
 * Ağın, axis eksenindeki plane düzleminin ötesinde (dir=+1: büyük taraf, -1: küçük taraf)
 * kalan kısmının sınır kutusu. Düzlemi kesen üçgen kenarlarının kesişim noktaları da dahil.
 */
export function sectionBeyond(mesh, axis, plane, dir) {
  const P = mesh.position;
  const I = mesh.index;
  const box = emptyBox();
  const inside = (v) => (dir > 0 ? v >= plane : v <= plane);
  for (let t = 0; t < I.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const p = I[t + e] * 3;
      const q = I[t + ((e + 1) % 3)] * 3;
      const vp = P[p + axis];
      const vq = P[q + axis];
      const ip = inside(vp);
      if (ip) expand(box, P[p], P[p + 1], P[p + 2]);
      if (ip !== inside(vq) && vq !== vp) {
        const s = (plane - vp) / (vq - vp);
        expand(box, P[p] + s * (P[q] - P[p]), P[p + 1] + s * (P[q + 1] - P[p + 1]), P[p + 2] + s * (P[q + 2] - P[p + 2]));
      }
    }
  }
  return box;
}

const SIDE_DEF = {
  '+X': { axis: 0, along: 1, dir: 1 }, '-X': { axis: 0, along: 1, dir: -1 },
  '+Y': { axis: 1, along: 0, dir: 1 }, '-Y': { axis: 1, along: 0, dir: -1 },
};
export const PORT_SIDES = Object.keys(SIDE_DEF);

/**
 * Bileşenin o duvara en yakın yüzünün iç duvara uzaklığı (mm; < 0: duvara giriyor). Yalnızca duvarın yükseklik
 * aralığına (zRange) giren gövdeler sayılır; hiçbiri girmiyorsa null.
 */
export function partWallGap(analysis, part, side, cav, zRange) {
  const s = SIDE_DEF[side];
  if (!s || !part || part.isBoard) return null;
  const plane = s.dir > 0 ? cav.max[s.axis] : cav.min[s.axis];
  let front = s.dir > 0 ? -Infinity : Infinity;
  for (const mi of part.meshIdx || []) {
    const b = analysis.meshBoxes?.[mi];
    if (!b || b.max[2] <= zRange[0] || b.min[2] >= zRange[1]) continue;
    front = s.dir > 0 ? Math.max(front, b.max[s.axis]) : Math.min(front, b.min[s.axis]);
  }
  if (!Number.isFinite(front)) return null;
  return { front, gap: s.dir > 0 ? plane - front : front - plane };
}

/**
 * Kullanıcının eklediği port: otomatik bulunmayan (duvardan uzak ya da adı konnektöre benzemeyen) bir bileşen için
 * seçilen duvarda açıklık. Kesit, bileşenin duvar yükseklik aralığındaki gövdelerinin o duvara izdüşümüdür (sınır
 * kutuları; geri çekilmiş bir konnektörde fişin geçeceği yolun tamamı). Dönüş detectPorts öğesiyle aynı biçimde.
 */
export function manualPort(analysis, part, side, cav, zRange) {
  const s = SIDE_DEF[side];
  const g = partWallGap(analysis, part, side, cav, zRange);
  if (!s || !g) return null;
  const sec = emptyBox();
  for (const mi of part.meshIdx || []) {
    const b = analysis.meshBoxes[mi];
    if (b.max[2] <= zRange[0] || b.min[2] >= zRange[1]) continue;
    expand(sec, b.min[0], b.min[1], Math.max(b.min[2], zRange[0]));
    expand(sec, b.max[0], b.max[1], Math.min(b.max[2], zRange[1]));
  }
  if (isEmpty(sec)) return null;
  return {
    key: `${part.id}|${side}`, partId: part.id, name: part.name, side, axis: s.axis, along: s.along, dir: s.dir,
    axisName: AX[s.axis], connectorLike: isPortName(part.name), crossing: false, pulledIn: false, manual: true,
    front: g.front, a0: sec.min[s.along], a1: sec.max[s.along], z0: sec.min[2], z1: sec.max[2],
    width: sec.max[s.along] - sec.min[s.along], height: sec.max[2] - sec.min[2],
  };
}

/**
 * analysis: analyzeAssembly çıktısı (meshes ve meshBoxes dahil)
 * cav: { min:[x,y], max:[x,y] } iç cep sınırı; zRange: [alt, üst] duvarın yükseklik aralığı
 * grow: { '-X': mm, ... } kavitenin kenar başına kullanıcının PCB–duvar boşluğundan uzaklaşma payı (iç köşe radyüsü için
 *   GEN-CORNER-CLEARANCE, köşe vidası payı). O boşlukta duvardan geçecek bir gövde, duvar uzaklaştığı için artık duvara
 *   ulaşmasa da port sayılır (pulledIn): açıklık, gövdenin anma boşluğundaki düzlemin ötesindeki kesitiyle açılır; ön yüzün
 *   içeride kalması tasarım denetiminde (PORT-RECESS) raporlanır. Duvara dayalı sayılma sınırı da bu pay kadar büyür.
 * Dönüş: bileşen × kenar başına port adayları
 */
export function detectPorts(analysis, cav, zRange, grow = null) {
  const sides = [
    { side: '+X', axis: 0, along: 1, plane: cav.max[0], dir: 1 },
    { side: '-X', axis: 0, along: 1, plane: cav.min[0], dir: -1 },
    { side: '+Y', axis: 1, along: 0, plane: cav.max[1], dir: 1 },
    { side: '-Y', axis: 1, along: 0, plane: cav.min[1], dir: -1 },
  ];
  const map = new Map();
  for (const part of analysis.parts) {
    if (part.isBoard) continue;
    for (const mi of part.meshIdx) {
      const b = analysis.meshBoxes[mi];
      if (b.max[2] <= zRange[0] || b.min[2] >= zRange[1]) continue;
      for (const s of sides) {
        const front = s.dir > 0 ? b.max[s.axis] : b.min[s.axis];
        const gap = s.dir > 0 ? s.plane - front : front - s.plane; // < 0: duvara giriyor
        const g = Math.max(0, Number(grow?.[s.side]) || 0);
        if (gap > NEAR_GAP + g) continue;
        const crossing = gap < 0;
        // Anma boşluğunda duvardan geçerdi: kesit anma düzleminin (duvarın g kadar içi) ötesinden alınır
        const pulled = !crossing && gap < g - 1e-9;
        const sec = crossing
          ? sectionBeyond(analysis.meshes[mi], s.axis, s.plane, s.dir)
          : pulled ? sectionBeyond(analysis.meshes[mi], s.axis, s.plane - s.dir * g, s.dir)
            : sectionBeyond(analysis.meshes[mi], s.axis, front - s.dir * NEAR_FACE_DEPTH, s.dir);
        if (isEmpty(sec)) continue;
        const key = `${part.id}|${s.side}`;
        if (!map.has(key)) {
          map.set(key, {
            key, partId: part.id, name: part.name, side: s.side, axis: s.axis, along: s.along, dir: s.dir,
            cross: null, pulled: null, near: null, connectorLike: isPortName(part.name),
          });
        }
        const pt = map.get(key);
        const slot = crossing ? 'cross' : pulled ? 'pulled' : 'near';
        if (!pt[slot]) pt[slot] = { front, a0: Infinity, a1: -Infinity, z0: Infinity, z1: -Infinity };
        const acc = pt[slot];
        acc.front = s.dir > 0 ? Math.max(acc.front, front) : Math.min(acc.front, front);
        acc.a0 = Math.min(acc.a0, sec.min[s.along]);
        acc.a1 = Math.max(acc.a1, sec.max[s.along]);
        acc.z0 = Math.min(acc.z0, sec.min[2]);
        acc.z1 = Math.max(acc.z1, sec.max[2]);
        // Not: ad kontrolü yalnızca bileşen adıyla yapılır; ham gövde adları üst montaj adını
        // da içerir (ör. "...Ethernet_Carrier_Board_i/...") ve yanlış eşleşmeye yol açar.
      }
    }
  }
  // Duvardan geçen gövde varsa açıklık yalnızca onlara göre; yoksa anma boşluğunda geçecek gövdelere, yoksa duvara dayalı ön yüze göre
  return [...map.values()].map((p) => {
    const r = p.cross || p.pulled || p.near;
    return {
      key: p.key, partId: p.partId, name: p.name, side: p.side, axis: p.axis, along: p.along, dir: p.dir,
      axisName: AX[p.axis], connectorLike: p.connectorLike, crossing: !!p.cross, pulledIn: !p.cross && !!p.pulled,
      front: r.front, a0: r.a0, a1: r.a1, z0: r.z0, z1: r.z1,
      width: r.a1 - r.a0, height: r.z1 - r.z0,
    };
  });
}

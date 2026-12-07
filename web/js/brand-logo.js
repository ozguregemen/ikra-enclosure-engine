/**
 * Ikra logosu: karo üstünde patlatılmış muhafaza (V2.17).
 *
 * Yuvarlatılmış köşeli gövde ve köşe bossları; bossların üstünde havada pirinç insert'ler; dört deliği altın halkalı
 * kart ve ön kenarında USB-C soket; gövdenin sağ ön yüzünde sokete hizalı delik; havşa delikli kapak ve kesikli
 * eksenlerde dört yıldız başlı vida. 2:1 dimetrik iz düşüm; yüzeyler dilim dilim gölgelenir.
 *
 * Ayrıntı düzeyleri: 0 tam (96 px ve üstü), 1 üst çubuk (28 px), 2 sekme simgesi (16 px).
 *
 * Uygulama bu modülü çalışma anında yüklemez. Çıktısı index.html'de durağan durur: tools/brand.ps1 yazar,
 * test/brand.html üreteçle birebir eşleştiğini denetler.
 */

const R2 = Math.SQRT2;
const RAD = Math.PI / 180;

/** Model ölçüleri (32 birimlik karoda birim) */
export const LOGO_MODEL = Object.freeze({
  W: 14, D: 11, r: 1.8, t: 1.1, ri: 0.7, f: 0.9, hb: 4.4, rb: 1.2, ir: 0.75,
  /** Boss, insert, halka, havşa ve vida köşeleri. İlki arka köşedir: boss'u ve insert'i çizilmez (kartın altında kalır). */
  corners: Object.freeze([[11.5, 8.5], [2.5, 8.5], [11.5, 2.5], [2.5, 2.5]].map((c) => Object.freeze(c))),
  /** USB-C soket: kesit x0–x1 × h (z, kartın üstünden), y0–y1 boyunca uzanır */
  socket: Object.freeze({ x0: 4.6, x1: 8, y0: 0.35, y1: 2.9, h: 1.25 }),
  /** Gövde deliği (x–z düzleminde stadyum): her yanda soketten 0,15 büyük (3,7 × 1,55) */
  hole: Object.freeze({ x0: 4.45, x1: 8.15, zc: 2.9, h: 0.775 }),
});

/** Malzeme renkleri; iki tonlu olanlar [açık, koyu] */
const C = {
  top: '#ffffff', wall: ['#b9e2e8', '#7fbcc6'], floor: '#0b5866', inner: ['#0a4f5c', '#063b45'],
  bossTop: '#e3f2f4', boss: ['#9ccbd2', '#5e98a3'], bossHole: '#073c47',
  insTop: '#f6d365', ins: ['#e2b33e', '#9a7213'], insHole: '#3b2c08', insGroove: '#8a6510',
  pcbTop: '#51cf66', pcb: ['#37b24d', '#2b8a3e'], ring: '#f6d365', pcbHole: '#174a2a',
  holeFront: '#d3eaee', holeBack: '#0b4652', cbore: '#a9d4db', lidHole: '#0b4652', axis: '#0b7285',
  screwTop: '#eef1f3', screw: ['#c4cbd2', '#78828c'], cross: '#495057',
  sockDark: '#7d868f', sockLit: '#f1f3f5', sockFace: '#aab2ba', sockMouth: '#23282d', sockTongue: '#cfd5db',
};

const f2 = (n) => Math.round(n * 100) / 100;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** a'dan b'ye t oranında karışım (t sınırlanmaz; kanal 0–255'e kırpılır) */
function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.max(0, Math.min(255, Math.round(v + (B[i] - v) * t))).toString(16).padStart(2, '0')).join('');
}

/** Normal açısı a (derece) olan dilimin rengi: dış yüzde β = −cos − 0,55 sin, iç yüzde işareti ters */
function shade(pal, a, inner) {
  const c = Math.cos(a * RAD), s = Math.sin(a * RAD), b = inner ? c + 0.55 * s : -c - 0.55 * s;
  return mix(pal[1], pal[0], Math.max(-0.2, Math.min(1.2, (b - 0.55) / 0.45)));
}

const pts = (S, a) => 'M' + a.map((p) => { const q = S(p[0], p[1], p[2]); return f2(q[0]) + ' ' + f2(q[1]); }).join('L') + 'Z';
/** Dolgu ve aynı renkte çizgi (dilimler arasında dikiş kalmasın) */
const poly = (S, c, a) => `<path fill="${c}" stroke="${c}" d="${pts(S, a)}"/>`;
const at = (p, z) => p.map((q) => [q[0], q[1], z]);

/** Yatay daire (z düzleminde) iz düşümü: elips */
function ell(S, c, x, y, z, r) {
  const q = S(x, y, z), rx = r * R2 * S.k;
  return `<ellipse fill="${c}" stroke="${c}" cx="${f2(q[0])}" cy="${f2(q[1])}" rx="${f2(rx)}" ry="${f2(rx / 2)}"/>`;
}

/** Yuvarlak köşeli dikdörtgenin a0–a1 (derece) arası çevresi: [x, y, normal açısı] noktaları, köşe başına n dilim */
function rr(x0, y0, x1, y1, r, a0, a1, n) {
  const K = [[x1 - r, y1 - r], [x0 + r, y1 - r], [x0 + r, y0 + r], [x1 - r, y0 + r]], o = [];
  let a = a0;
  while (a < a1 - 1e-6) {
    const qi = Math.floor(a / 90 + 1e-9), c = K[((qi % 4) + 4) % 4], b = Math.min(a1, (qi + 1) * 90);
    const m = Math.max(1, Math.round((b - a) / 90 * n));
    for (let i = 0; i <= m; i++) {
      const t = a + (b - a) * i / m;
      o.push([c[0] + r * Math.cos(t * RAD), c[1] + r * Math.sin(t * RAD), t]);
    }
    a = b;
  }
  return o;
}

/**
 * Düşey bant: çevre noktaları arasında z0–z1 dörtgen dilimler. Dış yüzün 270°'lik düz dilimi, delik verilmişse
 * evenodd ile oyulur. alt verilirse tek dilimler siyaha o oranda karışır (tırtıl).
 */
function band(S, p, z0, z1, pal, inner, hole, alt) {
  let s = '', j = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1];
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-6) continue;
    const m = (a[2] + b[2]) / 2;
    let c = shade(pal, m, inner);
    if (alt && (j++ % 2)) c = mix(c, '#000000', alt);
    const q = [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]];
    if (hole && !inner && Math.abs(m - 270) < 1e-6) s += `<path fill="${c}" stroke="${c}" fill-rule="evenodd" d="${pts(S, q) + pts(S, hole)}"/>`;
    else s += poly(S, c, q);
  }
  return s;
}

/** Düşey silindir: görünen yarı (135–315°) n dilim, üstte isteğe bağlı elips */
function cyl(S, x, y, r, z0, z1, pal, top, n, alt) {
  const p = [];
  for (let i = 0; i <= n; i++) {
    const t = 135 + 180 * i / n;
    p.push([x + r * Math.cos(t * RAD), y + r * Math.sin(t * RAD), t]);
  }
  return band(S, p, z0, z1, pal, false, null, alt) + (top ? ell(S, top, x, y, z1, r) : '');
}

/** x–z düzleminde, y'de stadyum: her uçta 22,5° adımlı yarım daire */
function stad(x0, x1, zc, h, y) {
  const o = [];
  for (let i = 0; i <= 8; i++) { const t = (-90 + 22.5 * i) * RAD; o.push([x1 - h + h * Math.cos(t), y, zc + h * Math.sin(t)]); }
  for (let i = 0; i <= 8; i++) { const t = (90 + 22.5 * i) * RAD; o.push([x0 + h + h * Math.cos(t), y, zc + h * Math.sin(t)]); }
  return o;
}

function line(S, c, w, a, b, extra = '') {
  const p = S(a[0], a[1], a[2]), q = S(b[0], b[1], b[2]);
  return `<path fill="none" stroke="${c}" stroke-width="${w}"${extra} d="M${f2(p[0])} ${f2(p[1])}L${f2(q[0])} ${f2(q[1])}"/>`;
}

/** Yatay dairenin öndeki yarısı (yay) */
function frontArc(S, c, x, y, z, r, w) {
  const q = S(x, y, z), rx = f2(r * R2 * S.k), ry = f2(r * R2 * S.k / 2);
  return `<path fill="none" stroke="${c}" stroke-width="${w}" d="M${f2(q[0] - rx)} ${f2(q[1])}A${rx} ${ry} 0 0 0 ${f2(q[0] + rx)} ${f2(q[1])}"/>`;
}

/** Vida başındaki yıldız (artı) */
function cross(S, c, x, y, z, a, w) {
  const d = a / R2, p = [S(x - d, y - d, z), S(x + d, y + d, z), S(x - d, y + d, z), S(x + d, y - d, z)];
  return `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" d="M${f2(p[0][0])} ${f2(p[0][1])}L${f2(p[1][0])} ${f2(p[1][1])}M${f2(p[2][0])} ${f2(p[2][1])}L${f2(p[3][0])} ${f2(p[3][1])}"/>`;
}

/**
 * USB-C soket: y boyunca uzanan stadyum kesitli kılıf. Görünen yan dilimler (−cos m + sin m > 0) üstten ışıkla
 * gölgelenir; ön yüz y0'da; ağız koyu; fine ise ortada dil.
 */
function socket(S, x0, x1, zb, zt, y0, y1, fine) {
  const h = (zt - zb) / 2, zc = (zb + zt) / 2, P = [];
  for (let i = 0; i <= 8; i++) { const t = -90 + 22.5 * i; P.push([x1 - h + h * Math.cos(t * RAD), zc + h * Math.sin(t * RAD), t]); }
  for (let i = 0; i <= 8; i++) { const t = 90 + 22.5 * i; P.push([x0 + h + h * Math.cos(t * RAD), zc + h * Math.sin(t * RAD), t]); }
  let s = '';
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], m = (a[2] + b[2]) / 2 * RAD;
    if (-Math.cos(m) + Math.sin(m) <= 1e-6) continue;
    const br = -0.5 * Math.cos(m) + 0.85 * Math.sin(m);
    const c = mix(C.sockDark, C.sockLit, Math.max(0, Math.min(1, (br - 0.1) / 0.8)));
    s += poly(S, c, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]]);
  }
  s += poly(S, C.sockFace, P.map((p) => [p[0], y0, p[1]]));
  const g = 0.2;
  s += `<path fill="${C.sockMouth}" d="${pts(S, stad(x0 + g, x1 - g, zc, h - g, y0 - 0.01))}"/>`;
  if (fine) s += line(S, C.sockTongue, 0.16, [x0 + h, y0 - 0.02, zc], [x1 - h, y0 - 0.02, zc], ' stroke-linecap="round"');
  return s;
}

/**
 * Düzeyin iz düşümü ve yükseklikleri. S(x, y, z) → [sx, sy] (viewBox birimi). Ölçek ve merkez çizimin kutusundan:
 * alt sınır gövdenin ön köşesi, üst sınır arka vidanın başı (düzey 2'de kapağın arka köşesi).
 */
export function logoView(level) {
  const L0 = level === 0, L2 = level === 2;
  const { W, D, r, hb, corners } = LOGO_MODEL;
  const n = L2 ? 3 : L0 ? 6 : 4, cn = L0 ? 10 : 6;
  const bz = hb - 0.5, iz0 = bz + 1, iz1 = iz0 + 1;
  const pz = L2 ? hb + 2.6 : 7.6, pT = pz + (L2 ? 1.6 : 0.9), lz = pT + (L2 ? 2.6 : 2.8), lT = lz + (L2 ? 2.4 : 1.8);
  const sz0 = lT + 1.4, sz1 = sz0 + 1, sz2 = sz1 + 0.6;
  const cr = r * (1 - 1 / R2), bot = cr;
  const top = L2 ? (W + D) / 2 - cr + lT : (corners[0][0] + corners[0][1]) / 2 + sz2 + 0.85 / R2;
  const vr = W + D - 4 * cr;
  const k = Math.min((L2 ? 25.5 : 24.5) / (top - bot), (L2 ? 24 : 22.5) / vr);
  const uc = (top + bot) / 2, vc = (W - D) / 2;
  const S = (x, y, z) => [16 + k * (x - y - vc), 16 + k * (uc - (x + y) / 2 - z)];
  S.k = k;
  return { S, k, n, cn, bz, iz0, iz1, pz, pT, lz, lT, sz0, sz1, sz2 };
}

/** Çizim sırasıyla parçalar: [{ part, svg }]. Aynı ad birden çok kez gelebilir (her boss, insert, vida ayrı). */
export function logoParts(level) {
  const V = logoView(level), S = V.S, L0 = level === 0, L2 = level === 2;
  const { W, D, r, t, ri, f, hb, rb, ir, corners, socket: so, hole: ho } = LOGO_MODEL;
  const parts = [];
  const add = (part, svg) => parts.push({ part, svg });
  const inner = rr(t, t, W - t, D - t, ri, 0, 360, V.n);
  const front = corners.slice(1);

  add('floor', poly(S, C.floor, at(inner, f)));
  add('inner-wall', band(S, rr(t, t, W - t, D - t, ri, -45, 135, V.n), f, hb, C.inner, true));
  if (!L2) for (const [x, y] of front) add('boss', cyl(S, x, y, rb, f, V.bz, C.boss, C.bossTop, V.cn) + ell(S, C.bossHole, x, y, V.bz, 0.4));
  // Delik: önce iki ağzı, sonra delik oyulmuş dış duvar, en son üst kenar (arka ağzın kenara taşan kısmını örter)
  let cut = null;
  if (!L2) {
    cut = stad(ho.x0, ho.x1, ho.zc, ho.h, 0);
    add('hole-front', poly(S, C.holeFront, cut));
    add('hole-back', poly(S, C.holeBack, stad(ho.x0, ho.x1, ho.zc, ho.h, t)));
  }
  add('outer-wall', band(S, rr(0, 0, W, D, r, 135, 315, V.n), 0, hb, C.wall, false, cut));
  add('rim', `<path fill="${C.top}" stroke="${C.top}" fill-rule="evenodd" d="${pts(S, at(rr(0, 0, W, D, r, 0, 360, V.n), hb)) + pts(S, at(inner, hb))}"/>`);
  if (!L2) {
    for (const [x, y] of front) {
      add('insert', cyl(S, x, y, ir, V.iz0, V.iz1, C.ins, C.insTop, L0 ? 16 : V.cn, L0 ? 0.16 : 0) + ell(S, C.insHole, x, y, V.iz1, 0.34));
      if (L0) add('insert-groove', frontArc(S, C.insGroove, x, y, (V.iz0 + V.iz1) / 2, ir + 0.02, 0.14));
    }
  }
  add('pcb', band(S, rr(1.5, 1.5, W - 1.5, D - 1.5, 0.6, 135, 315, V.n), V.pz, V.pT, C.pcb, false)
    + poly(S, C.pcbTop, at(rr(1.5, 1.5, W - 1.5, D - 1.5, 0.6, 0, 360, V.n), V.pT)));
  if (!L2) {
    for (const [x, y] of corners) add('pcb-ring', ell(S, C.ring, x, y, V.pT, 0.6) + ell(S, C.pcbHole, x, y, V.pT, 0.3));
    add('socket', socket(S, so.x0, so.x1, V.pT, V.pT + so.h, so.y0, so.y1, L0));
  }
  add('lid', band(S, rr(0, 0, W, D, r, 135, 315, V.n), V.lz, V.lT, C.wall, false) + poly(S, C.top, at(rr(0, 0, W, D, r, 0, 360, V.n), V.lT)));
  if (!L2) {
    for (const [x, y] of corners) add('counterbore', ell(S, C.cbore, x, y, V.lT, 0.95) + ell(S, C.lidHole, x, y, V.lT - 0.12, 0.42));
    if (L0) for (const [x, y] of corners) add('axis', line(S, C.axis, 0.24, [x, y, V.lT + 0.15], [x, y, V.sz0], ' stroke-dasharray=".42 .3"'));
    for (const [x, y] of corners) {
      add('screw', cyl(S, x, y, 0.3, V.sz0, V.sz1, C.screw, null, V.cn) + cyl(S, x, y, 0.85, V.sz1, V.sz2, C.screw, C.screwTop, V.cn));
      if (L0) add('screw-cross', cross(S, C.cross, x, y, V.sz2, 0.42, 0.2));
    }
  }
  return parts;
}

/**
 * Logonun SVG işaretlemesi. cls: SVG sınıfı; tileClass: karonun sınıfı (rengi CSS'ten); tileFill: karonun sabit rengi;
 * xmlns: ayrı belge olarak (data-URI); ariaHidden: süs işlevinde.
 */
export function logoSvg(level, { cls, tileClass, tileFill, xmlns, ariaHidden } = {}) {
  const head = '<svg' + (xmlns ? ' xmlns="http://www.w3.org/2000/svg"' : '') + (cls ? ` class="${cls}"` : '')
    + ' viewBox="0 0 32 32"' + (ariaHidden ? ' aria-hidden="true"' : '') + '>';
  const tile = '<rect' + (tileClass ? ` class="${tileClass}"` : '') + ' width="32" height="32" rx="7"' + (tileFill ? ` fill="${tileFill}"` : '') + '/>';
  return head + tile + '<g stroke-width=".25" stroke-linejoin="round">' + logoParts(level).map((p) => p.svg).join('') + '</g></svg>';
}

/** SVG'yi href'te kullanılabilir data-URI'ye çevirir: çift tırnak tek tırnak olur; %, #, < ve > kodlanır */
export function svgDataUri(svg) {
  return 'data:image/svg+xml,' + svg.replace(/"/g, "'").replace(/[%#<>]/g, (ch) => encodeURIComponent(ch));
}

/** Üst çubuktaki işaret (düzey 1): karo rengi CSS'teki --brand-tile'dan */
export function headerMarkSvg() {
  return logoSvg(1, { cls: 'brand-mark', tileClass: 'brand-tile', ariaHidden: true });
}

/** Sekme simgesi (düzey 2): karo sabit #0b7285 */
export function faviconHref() {
  return svgDataUri(logoSvg(2, { xmlns: true, tileFill: '#0b7285' }));
}

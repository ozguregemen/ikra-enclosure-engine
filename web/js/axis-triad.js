/*
 * Eksen üçlüsü: görüntüleyicinin sol alt köşesinde, ekrana sabit X / Y / Z okları. Kameranın yönelimini gösterir,
 * tıklanmaz (altındaki model dönmeye devam eder). Ekran: 96 px'lik kare SVG, başlangıç (48, 48), ok ucu 32 px.
 * Her eksen silindir gövdeli, koni uçlu bir oktur; ortada küre vardır. Hepsi küpün ışığıyla (shadeK) gölgelenir (V2.16.2).
 * Renkler CSS belirteçlerinden gelir (style.css, .at-*): durak ve dolgu renkleri color-mix ile eksen rengine
 * (currentColor), --axis-lit / --axis-shade'e ve --viewer-bg'ye bağlıdır; tema geçişinde yeniden çizim gerekmez.
 * Yerleşim CSS'tedir: dar görüntüleyicide üçlü görünüm çubuğunun üstüne çıkar.
 */
import { basisFromQuaternion, shadeK } from './viewcube-geom.js';

/** SVG kutusunun kenarı (px) */
export const TRIAD_SIZE = 96;
const CENTER = TRIAD_SIZE / 2;
/** Ok ucunun başlangıca uzaklığı */
const TIP = 32;
const CONE_LEN = 11;
const CONE_R = 4.8;
const SHAFT_R = 2.1;
const SPHERE_R = 5.4;
/** Küre geçişinin odağı, merkezden ışığa doğru yarıçapın bu katı kadar kayar */
const SPHERE_FOCUS = 0.45;
/** İçeri bakan, uçtan görünen eksenin küreyi çevreleyen halkası (çizgi kalınlığı style.css'te) */
const RING_R = 8;
/** Harf merkezi ok ucunun bu kadar ötesinde; uçtan en çok 32 + 10 = 42 px, yani kutu kenarından en az 6 px içeride */
const TIP_GAP = 10;
/** Ekrandaki kol TIP'in bu katından kısaysa eksen uçtan görünür (0,2 × 32 = 6,4 px) */
const END_MIN = 0.2;
/** Uçtan görünen eksenin harfi başlangıca göre */
const END_LABEL = [14, -14];
/** Gövde ve koni geçişindeki durak sayısı; sana bakan uçtaki dilim sayısı */
const STOPS = 9;
const WEDGES = 12;
/** e·d bundan küçükse eksen arkaya bakar ve zemine solar (style.css, .at-axis.behind) */
const BEHIND = -0.15;
/** Üçlü ile altındaki görünüm çubuğu arasındaki boşluk (px; style.css --sp-2) */
const DOCK_GAP = 8;
const AXES = [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]];

const NS = 'http://www.w3.org/2000/svg';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const r2 = (v) => Math.round(v * 100) / 100;
const comb = (a, ka, b, kb) => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
const normalize = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const pt = (p) => `${r2(p[0])} ${r2(p[1])}`;

function svgEl(tag, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** Tam elips yolu: merkez c, ph yönünde yarı eksen a, ona dik b (iki yarım yay) */
function ellipsePath(c, a, b, rot, ph) {
  const p = [c[0] + ph[0] * a, c[1] + ph[1] * a];
  const q = [c[0] - ph[0] * a, c[1] - ph[1] * a];
  const bb = r2(Math.max(b, 0.01));
  return `M${pt(p)}A${r2(a)} ${bb} ${rot} 1 1 ${pt(q)}A${r2(a)} ${bb} ${rot} 1 1 ${pt(p)}Z`;
}

/**
 * Işık katsayısının renk karışımı: k ≥ 0,55 ise beyazın (lit) payı %30·min(1; (k − 0,55)/0,45), değilse siyahın (shade)
 * payı %50·min(1; 0,55 − k). Katsayılar prototipte göze göre seçildi (V).
 */
export function axisTone(k) {
  return k >= 0.55
    ? { tone: 'lit', pct: Math.round(30 * Math.min(1, (k - 0.55) / 0.45)) }
    : { tone: 'shade', pct: Math.round(50 * Math.min(1, 0.55 - k)) };
}

/**
 * Okların ekran geometrisi ve ışık katsayıları; dizi arkadan öne sıralıdır (e·d artan).
 * - Gövde ve koni, ekranda oka dik 9 duraklı geçişle gölgelenir: genişlik boyunca t ∈ [−1, 1] noktasında yüzey normali
 *   √(1−t²)·N0 + t·P (N0: bakış yönünün eksene dik bileşeni, P: ekranda oka dik yön); koninin normali yan yüzey açısı
 *   kadar eksene eğiktir. grad = [x1, y1, x2, y2]; k[0] (x1, y1) ucundadır.
 * - Öne bakan gövde küre yüzeyinden başlar; arkaya bakanı (e·d < 0) küre örter. Arkaya bakan koninin tabanı (base)
 *   izleyiciye döner.
 * - Koni silueti: uç taban elipsinin dışındaysa uçtan elipse iki teğet (y = b²/h, x = a·√(1 − y²/b²)) ve uzak yay;
 *   içindeyse elipsin kendisi; eksen ekran düzlemindeyse üçgen.
 * - Ekrandaki kol 6,4 px'ten kısaysa eksen uçtan görünür. İçeri bakan (away) küreyi çevreleyen halka olur. Sana bakan
 *   (toward) 12 dilimli koni ucu olur: tepesi ok ucunda (tip), tabanı hub merkezli daire; i. dilim ekranda
 *   [i, i + 1]·30° arasındadır (y aşağı). Tepe ve taban koninin iz düşümünde kaldığından eşikte koni sıçramaz.
 */
export function triadArrows(basis) {
  const { r, u, d } = basis;
  const slant = Math.hypot(CONE_LEN, CONE_R);
  const cb = CONE_LEN / slant;
  const sb = CONE_R / slant;
  return AXES
    .map(([axis, e]) => ({ axis, e, depth: dot(e, d) }))
    .sort((a, b) => a.depth - b.depth)
    .map(({ axis, e, depth }) => {
      const s = [dot(e, r), -dot(e, u)];
      const sl = Math.hypot(s[0], s[1]);
      const at = (t) => [CENTER + s[0] * t, CENTER + s[1] * t];
      const tip = at(TIP);
      const out = { axis, depth, behind: depth < BEHIND, end: null, tip, label: null, shaft: null, cone: null, base: null, wedges: null };
      if (sl < END_MIN) {
        out.label = [CENTER + END_LABEL[0], CENTER + END_LABEL[1]];
        if (depth > 0) {
          out.end = 'toward';
          out.hub = at(TIP - CONE_LEN);
          out.wedges = Array.from({ length: WEDGES }, (_, i) => {
            const am = ((i + 0.5) / WEDGES) * 2 * Math.PI;
            return shadeK(comb(comb(r, Math.cos(am), u, -Math.sin(am)), cb, e, sb), basis);
          });
        } else {
          out.end = 'away';
        }
        return out;
      }
      const ah = [s[0] / sl, s[1] / sl];
      const ph = [-ah[1], ah[0]];
      const nL = shadeK(normalize(comb(d, 1, e, -depth)), basis);
      const pL = shadeK(comb(r, ph[0], u, -ph[1]), basis);
      const eL = shadeK(e, basis);
      const ks = (f) => Array.from({ length: STOPS }, (_, i) => {
        const t = -1 + (2 * i) / (STOPS - 1);
        return f(Math.sqrt(Math.max(0, 1 - t * t)), t);
      });
      const across = (c, w) => [c[0] - ph[0] * w, c[1] - ph[1] * w, c[0] + ph[0] * w, c[1] + ph[1] * w];
      const side = (p, w) => `${r2(p[0] + ph[0] * w)} ${r2(p[1] + ph[1] * w)}`;

      const p0 = at(depth >= 0 ? SPHERE_R : 0);
      const p1 = at(TIP - CONE_LEN + 0.6);
      out.shaft = {
        d: `M${side(p0, -SHAFT_R)}L${side(p1, -SHAFT_R)}L${side(p1, SHAFT_R)}L${side(p0, SHAFT_R)}Z`,
        grad: across(p0, SHAFT_R),
        k: ks((c, t) => c * nL + t * pL),
      };

      const bc = at(TIP - CONE_LEN);
      const a = CONE_R;
      const b = CONE_R * Math.abs(depth);
      const h = CONE_LEN * sl;
      const rot = r2((Math.atan2(ph[1], ph[0]) * 180) / Math.PI);
      let cone;
      if (h > b + 0.25) {
        if (b < 0.05) {
          cone = `M${pt(tip)}L${side(bc, CONE_R)}L${side(bc, -CONE_R)}Z`;
        } else {
          const yt = (b * b) / h;
          const xt = a * Math.sqrt(Math.max(0, 1 - (yt * yt) / (b * b)));
          const right = [bc[0] + ph[0] * xt + ah[0] * yt, bc[1] + ph[1] * xt + ah[1] * yt];
          const left = [bc[0] - ph[0] * xt + ah[0] * yt, bc[1] - ph[1] * xt + ah[1] * yt];
          cone = `M${pt(tip)}L${pt(right)}A${r2(a)} ${r2(b)} ${rot} 1 1 ${pt(left)}Z`;
        }
      } else {
        cone = ellipsePath(bc, a, b, rot, ph);
      }
      out.cone = { d: cone, grad: across(bc, CONE_R), k: ks((c, t) => cb * (c * nL + t * pL) + sb * eL) };
      if (depth < 0 && b > 0.05) out.base = { d: ellipsePath(bc, a, b, rot, ph), k: -eL };
      out.label = [tip[0] + ah[0] * TIP_GAP, tip[1] + ah[1] * TIP_GAP];
      return out;
    });
}

/** Sana bakan koninin i. dilimi: tepe ok ucunda, taban hub merkezli dairenin [i, i + 1]·30° kirişi */
function wedgePath(tip, hub, i) {
  const rim = (j) => {
    const a = (j / WEDGES) * 2 * Math.PI;
    return [hub[0] + CONE_R * Math.cos(a), hub[1] + CONE_R * Math.sin(a)];
  };
  return `M${pt(tip)}L${pt(rim(i))}L${pt(rim(i + 1))}Z`;
}

/**
 * Parçanın rengi (--at-c; style.css bunu durak rengi, dolgu ya da çerçeve yapar): eksen rengi ışık katsayısına göre
 * --axis-lit ya da --axis-shade ile karışır, sonra --at-fade kadar (arkaya bakan eksende %30) görüntüleyici zeminine solar.
 */
function tint(el, k) {
  const { tone, pct } = axisTone(k);
  el.style.setProperty('--at-c',
    `color-mix(in srgb, color-mix(in srgb, var(--axis-${tone}) ${pct}%, currentColor), var(--viewer-bg) var(--at-fade))`);
}

function setShown(el, on) {
  if (on) el.removeAttribute('display');
  else el.setAttribute('display', 'none');
}

/** Geçiş kimliklerinin sayacı: sayfada birden çok üçlü olsa da kimlikler çakışmaz */
let triadSeq = 0;

export class AxisTriad {
  /**
   * container: üçlünün kabı (görüntüleyiciyi kaplayan saydam katman); camera: izlenecek kamera (yalnız quaternion okunur);
   * dock: altta ortalı görünüm çubuğu. Dar görüntüleyicide üçlü çubuğun üstüne çıkar (style.css); ne kadar çıkacağı çubuğun
   * gerçek yüksekliğidir: sığmayan çubukta yatay kaydırma çubuğu belirince çubuk uzar, çubuk gizliyse üçlü köşesinde kalır.
   * SVG katmanları sırayla: arkaya bakan eksenler, küre, öne bakan eksenler, harfler.
   */
  constructor(container, camera, { dock = null } = {}) {
    this.camera = camera;
    this.lastQ = null;
    this.order = '';
    const id = `axis-triad-${++triadSeq}`;
    this.svg = svgEl('svg', {
      class: 'axis-triad-svg', width: TRIAD_SIZE, height: TRIAD_SIZE, viewBox: `0 0 ${TRIAD_SIZE} ${TRIAD_SIZE}`,
      'aria-hidden': 'true', focusable: 'false',
    }, container);

    // Küre: odağı ışığa doğru kaymış dairesel geçiş. Işık ekrana sabit olduğundan odak bir kez, ekran tabanında bulunur.
    const screen = { r: [1, 0, 0], u: [0, 1, 0], d: [0, 0, 1] };
    const lx = shadeK([1, 0, 0], screen);
    const ly = -shadeK([0, 1, 0], screen);
    const ll = Math.hypot(lx, ly);
    const defs = svgEl('defs', {}, this.svg);
    const sphereGrad = svgEl('radialGradient', {
      id: `${id}-sphere`, gradientUnits: 'userSpaceOnUse', cx: CENTER, cy: CENTER, r: SPHERE_R,
      fx: r2(CENTER + (lx / ll) * SPHERE_R * SPHERE_FOCUS), fy: r2(CENTER + (ly / ll) * SPHERE_R * SPHERE_FOCUS),
    }, defs);
    svgEl('stop', { offset: 0, class: 'at-sphere-lit' }, sphereGrad);
    svgEl('stop', { offset: 0.55, class: 'at-sphere-mid' }, sphereGrad);
    svgEl('stop', { offset: 1, class: 'at-sphere-shade' }, sphereGrad);

    this.back = svgEl('g', { class: 'at-back' }, this.svg);
    svgEl('circle', { class: 'at-sphere', cx: CENTER, cy: CENTER, r: SPHERE_R, fill: `url(#${id}-sphere)` }, this.svg);
    this.front = svgEl('g', { class: 'at-front' }, this.svg);
    this.labels = svgEl('g', { class: 'at-labels' }, this.svg);

    this.els = {};
    for (const [axis] of AXES) {
      // Geçişler eksen grubunun içinde: durakları grubun rengini (currentColor) ve solmasını (--at-fade) devralır
      const g = svgEl('g', { class: 'at-axis', 'data-axis': axis }, this.front);
      const grad = (part) => {
        const lg = svgEl('linearGradient', { id: `${id}-${axis}-${part}`, gradientUnits: 'userSpaceOnUse' }, g);
        const stops = Array.from({ length: STOPS }, (_, i) => svgEl('stop', { offset: r2(i / (STOPS - 1)) }, lg));
        return { lg, stops };
      };
      const shaftGrad = grad('shaft');
      const coneGrad = grad('cone');
      const shaft = svgEl('path', { class: 'at-shaft', fill: `url(#${id}-${axis}-shaft)` }, g);
      const cone = svgEl('path', { class: 'at-cone', fill: `url(#${id}-${axis}-cone)` }, g);
      const base = svgEl('path', { class: 'at-base' }, g);
      const tip = svgEl('g', { class: 'at-tip' }, g);
      const wedges = Array.from({ length: WEDGES }, () => svgEl('path', {}, tip));
      const ring = svgEl('circle', { class: 'at-ring', cx: CENTER, cy: CENTER, r: RING_R }, g);
      const label = svgEl('text', { class: 'at-label', 'data-axis': axis }, this.labels);
      label.textContent = axis.toUpperCase();
      this.els[axis] = { g, shaftGrad, coneGrad, shaft, cone, base, tip, wedges, ring, label };
    }

    if (dock && typeof ResizeObserver === 'function') {
      const lift = () => {
        const h = dock.offsetHeight;
        container.style.setProperty('--triad-lift', `${h ? h + DOCK_GAP : 0}px`);
      };
      new ResizeObserver(lift).observe(dock, { box: 'border-box' });
      lift();
    }
    this.render();
  }

  /** Kameranın yönelimini çizer; yönelim değişmediyse hiçbir şey yapmaz. */
  render() {
    const { x, y, z, w } = this.camera.quaternion;
    const q = this.lastQ;
    if (q && q[0] === x && q[1] === y && q[2] === z && q[3] === w) return;
    this.lastQ = [x, y, z, w];
    const arrows = triadArrows(basisFromQuaternion({ x, y, z, w }));
    const paintBody = (path, { lg, stops }, part) => {
      path.setAttribute('d', part.d);
      ['x1', 'y1', 'x2', 'y2'].forEach((k, i) => lg.setAttribute(k, r2(part.grad[i])));
      part.k.forEach((k, i) => tint(stops[i], k));
    };
    for (const a of arrows) {
      const el = this.els[a.axis];
      el.g.classList.toggle('behind', a.behind);
      setShown(el.shaft, !!a.shaft);
      setShown(el.cone, !!a.cone);
      setShown(el.base, !!a.base);
      setShown(el.tip, a.end === 'toward');
      setShown(el.ring, a.end === 'away');
      if (a.shaft) paintBody(el.shaft, el.shaftGrad, a.shaft);
      if (a.cone) paintBody(el.cone, el.coneGrad, a.cone);
      if (a.base) {
        el.base.setAttribute('d', a.base.d);
        tint(el.base, a.base.k);
      }
      if (a.wedges) {
        a.wedges.forEach((k, i) => {
          el.wedges[i].setAttribute('d', wedgePath(a.tip, a.hub, i));
          tint(el.wedges[i], k);
        });
      }
      el.label.setAttribute('x', r2(a.label[0]));
      el.label.setAttribute('y', r2(a.label[1]));
    }
    // Arkaya bakan eksen (e·d < 0) küreden önce çizilir: gövdesi merkezden başlar, küre örter (triadArrows'la aynı ölçüt).
    // Harfler arkadan öne.
    const order = arrows.map((a) => (a.depth < 0 ? `-${a.axis}` : `+${a.axis}`)).join('');
    if (order !== this.order) {
      this.order = order;
      for (const a of arrows) {
        (a.depth < 0 ? this.back : this.front).appendChild(this.els[a.axis].g);
        this.labels.appendChild(this.els[a.axis].label);
      }
    }
  }
}

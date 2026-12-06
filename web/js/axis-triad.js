/*
 * Eksen üçlüsü: görüntüleyicinin sol alt köşesinde, ekrana sabit X / Y / Z okları. Kameranın yönelimini gösterir,
 * tıklanmaz (altındaki model dönmeye devam eder). Ekran: 72 px'lik kare SVG, başlangıç (36, 36), kol 22 px.
 * Renkler CSS belirteçlerinden gelir (style.css, .at-axis); tema geçişinde yeniden çizim gerekmez.
 * Yerleşim CSS'tedir: dar görüntüleyicide üçlü görünüm çubuğunun üstüne çıkar.
 */
import { basisFromQuaternion } from './viewcube-geom.js';

/** SVG kutusunun kenarı (px) */
export const TRIAD_SIZE = 72;
const ORIGIN = [36, 36];
const ARM = 22;
/** Harf merkezi kol ucunun bu kadar ötesinde (px) */
const LABEL_GAP = 8;
/** İz düşümü bundan kısa eksen nokta olur (px) */
const DOT_MIN = 5.5;
/** Nokta olan eksenin harfi başlangıca göre (px) */
const DOT_LABEL = [11, -11];
/** Nokta olan eksenin yarıçapı (px) */
const DOT_R = 3.5;
/** e·d bundan küçükse eksen arkaya bakar, kesikli çizilir */
const BEHIND = -0.15;
/** Üçlü ile altındaki görünüm çubuğu arasındaki boşluk (px; style.css --sp-2) */
const DOCK_GAP = 8;
const AXES = [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]];

const NS = 'http://www.w3.org/2000/svg';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const r2 = (v) => Math.round(v * 100) / 100;

function svgEl(tag, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/**
 * Eksenlerin ekran çizgileri ve harf yerleri. İz düşümü 5,5 px'ten kısa eksen nokta olur (harfi +11, −11);
 * arkaya bakan eksen (e·d < −0,15) kesikli çizilir. Dizi arkadan öne sıralıdır (e·d artan).
 * Harfler başlangıçtan en çok 22 + 8 = 30 px uzakta, yani kutu kenarından en az 6 px içeridedir.
 */
export function triadAxes({ r, u, d }) {
  const [x1, y1] = ORIGIN;
  return AXES
    .map(([axis, e]) => ({ axis, e, depth: dot(e, d) }))
    .sort((a, b) => a.depth - b.depth)
    .map(({ axis, e, depth }) => {
      const sx = ARM * dot(e, r);
      const sy = -ARM * dot(e, u);
      const len = Math.hypot(sx, sy);
      const isDot = len < DOT_MIN;
      const x2 = x1 + sx;
      const y2 = y1 + sy;
      return {
        axis, x1, y1, x2, y2,
        lx: isDot ? x1 + DOT_LABEL[0] : x2 + (sx / len) * LABEL_GAP,
        ly: isDot ? y1 + DOT_LABEL[1] : y2 + (sy / len) * LABEL_GAP,
        behind: depth < BEHIND,
        dot: isDot,
      };
    });
}

export class AxisTriad {
  /**
   * container: üçlünün kabı (görüntüleyiciyi kaplayan saydam katman); camera: izlenecek kamera (yalnız quaternion okunur);
   * dock: altta ortalı görünüm çubuğu. Dar görüntüleyicide üçlü çubuğun üstüne çıkar (style.css); ne kadar çıkacağı çubuğun
   * gerçek yüksekliğidir: sığmayan çubukta yatay kaydırma çubuğu belirince çubuk uzar, çubuk gizliyse üçlü köşesinde kalır.
   */
  constructor(container, camera, { dock = null } = {}) {
    this.camera = camera;
    this.lastQ = null;
    this.order = '';
    this.svg = svgEl('svg', {
      class: 'axis-triad-svg', width: TRIAD_SIZE, height: TRIAD_SIZE, viewBox: `0 0 ${TRIAD_SIZE} ${TRIAD_SIZE}`,
      'aria-hidden': 'true', focusable: 'false',
    }, container);
    this.axisEls = {};
    for (const [axis] of AXES) {
      const g = svgEl('g', { class: 'at-axis', 'data-axis': axis }, this.svg);
      const line = svgEl('line', {}, g);
      const circle = svgEl('circle', { r: DOT_R, display: 'none' }, g);
      const text = svgEl('text', {}, g);
      text.textContent = axis.toUpperCase();
      this.axisEls[axis] = { g, line, circle, text };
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

  /** Kameranın yönelimini çizer; yönelim değişmediyse hiçbir şey yapmaz. Arkadaki eksenler önce çizilir. */
  render() {
    const { x, y, z, w } = this.camera.quaternion;
    const q = this.lastQ;
    if (q && q[0] === x && q[1] === y && q[2] === z && q[3] === w) return;
    this.lastQ = [x, y, z, w];
    const axes = triadAxes(basisFromQuaternion({ x, y, z, w }));
    for (const a of axes) {
      const { g, line, circle, text } = this.axisEls[a.axis];
      g.classList.toggle('behind', a.behind);
      g.classList.toggle('dot', a.dot);
      if (a.dot) {
        line.setAttribute('display', 'none');
        circle.removeAttribute('display');
        circle.setAttribute('cx', r2(a.x1));
        circle.setAttribute('cy', r2(a.y1));
      } else {
        circle.setAttribute('display', 'none');
        line.removeAttribute('display');
        line.setAttribute('x1', r2(a.x1));
        line.setAttribute('y1', r2(a.y1));
        line.setAttribute('x2', r2(a.x2));
        line.setAttribute('y2', r2(a.y2));
      }
      text.setAttribute('x', r2(a.lx));
      text.setAttribute('y', r2(a.ly));
    }
    const order = axes.map((a) => a.axis).join('');
    if (order !== this.order) {
      this.order = order;
      for (const a of axes) this.svg.appendChild(this.axisEls[a.axis].g);
    }
  }
}

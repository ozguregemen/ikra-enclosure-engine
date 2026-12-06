/*
 * Yön küpü (ViewCube): ana kamerayla birlikte dönen pahlı küp (SVG). 26 yüzeyin her biri bir bakış yönüdür: yüz,
 * kenar ya da köşeye tıklamak kamerayı o yöne çevirir; tutup sürüklemek modeli döndürür. Bir yüze tam hizalıyken dört ok
 * komşu yüze geçirir. Renkler CSS belirteçlerinden gelir (style.css, .vc-*); tema geçişinde yeniden çizim gerekmez.
 * Dünya Z yukarıdır: +X SAĞ, −X SOL, +Y ARKA, −Y ÖN, +Z ÜST, −Z ALT. Geometri: viewcube-geom.js.
 */
import {
  cubeFacets, basisFromQuaternion, project, visibleFacets, convexHull, shadeK, shadeMix, viewName,
  arrowTargets, labelTransform, triadAxes, FACE_NAMES, CENTER,
} from './viewcube-geom.js';

const NS = 'http://www.w3.org/2000/svg';
const SIZE = 112; // CSS piksel
const DRAG_THRESHOLD = 4; // piksel: altındaki hareket tıklama sayılır
const ARROW_DIST = 42; // okların merkezden uzaklığı (px)
const FACE_LABELS = { front: 'ÖN', back: 'ARKA', left: 'SOL', right: 'SAĞ', top: 'ÜST', bottom: 'ALT' };
const FACE_TITLES = { front: 'Ön', back: 'Arka', left: 'Sol', right: 'Sağ', top: 'Üst', bottom: 'Alt' };
const VIEW_NAMES = { front: 'ön', back: 'arka', left: 'sol', right: 'sağ', top: 'üst', bottom: 'alt', iso: 'ana' };
const KEY_TO_FACE = Object.fromEntries(Object.entries(FACE_NAMES).map(([face, key]) => [key, face]));
/** Okların ekrandaki dış yönü */
const ARROWS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const r2 = (v) => Math.round(v * 100) / 100;
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const ptsAttr = (pts) => pts.map(([x, y]) => `${r2(x)},${r2(y)}`).join(' ');
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };

function svgEl(tag, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

export class ViewCube {
  /**
   * container: küpün çizileceği eleman (ikra:viewchange olayı burada yayılır); mainCamera: izlenecek kamera
   * (yalnız quaternion okunur); onSelect(dir: number[3]): tıklanan birim yöne dön; onOrbit(dx, dy): küp sürüklenince
   * (piksel) döndür
   */
  constructor(container, mainCamera, onSelect, onOrbit = null) {
    this.container = container;
    this.mainCamera = mainCamera;
    this.onSelect = onSelect;
    this.onOrbit = onOrbit;
    this.dragging = false;
    this.lastQ = null;
    this.basis = null;
    this.currentView = undefined;
    this.arrowDir = {};
    this.triadOrder = '';

    this.facets = cubeFacets();
    // Siluet için 24 köşe noktası (her nokta birkaç yüzeyde tekrar eder)
    this.vertices = [...new Map(this.facets.flatMap((f) => f.points).map((p) => [p.join(','), p])).values()];

    const svg = svgEl('svg', {
      class: 'viewcube-svg', width: SIZE, height: SIZE, viewBox: `0 0 ${SIZE} ${SIZE}`, role: 'img', 'aria-label': 'Yön küpü',
    });
    svgEl('title', {}, svg).textContent = 'Tıkla: o yönden bak · Sürükle: döndür';
    this.svg = svg;

    // Çizim sırası: yüzeyler, siluet, yazılar, oklar, eksen üçlüsü
    const facetG = svgEl('g', { class: 'vc-facets' }, svg);
    this.facetEls = new Map(this.facets.map((f) => [f.key, svgEl('polygon', { class: 'vc-facet', 'data-dir': f.key, 'data-kind': f.kind }, facetG)]));
    this.outline = svgEl('polygon', { class: 'vc-outline', 'pointer-events': 'none' }, svg);

    const labelG = svgEl('g', { class: 'vc-labels', 'pointer-events': 'none' }, svg);
    this.labelEls = new Map(Object.entries(FACE_LABELS).map(([face, text]) => {
      const t = svgEl('text', { class: 'vc-label', 'data-face': face }, labelG);
      t.textContent = text;
      return [face, t];
    }));

    this.arrowG = svgEl('g', { class: 'vc-arrows', 'aria-hidden': 'true', display: 'none' }, svg);
    this.arrowTitles = {};
    for (const [name, [ox, oy]] of Object.entries(ARROWS)) {
      const g = svgEl('g', { class: 'vc-arrow', 'data-arrow': name }, this.arrowG);
      this.arrowTitles[name] = svgEl('title', {}, g);
      const cx = CENTER + ox * ARROW_DIST;
      const cy = CENTER + oy * ARROW_DIST;
      svgEl('rect', { class: 'vc-arrow-hit', x: cx - 12, y: cy - 12, width: 24, height: 24, rx: 5 }, g);
      // Dışa bakan üçgen: tepe 4,5 px dışarıda, taban 3,5 px içeride ve 12 px genişliğinde
      const [px, py] = [-oy, ox];
      const tri = [
        [cx + ox * 4.5, cy + oy * 4.5],
        [cx - ox * 3.5 + px * 6, cy - oy * 3.5 + py * 6],
        [cx - ox * 3.5 - px * 6, cy - oy * 3.5 - py * 6],
      ];
      svgEl('polygon', { class: 'vc-arrow-tri', points: ptsAttr(tri) }, g);
    }

    this.triadG = svgEl('g', { class: 'vc-triad', 'aria-hidden': 'true', 'pointer-events': 'none' }, svg);
    this.axisEls = {};
    for (const axis of ['x', 'y', 'z']) {
      const g = svgEl('g', { class: 'vc-axis', 'data-axis': axis }, this.triadG);
      const line = svgEl('line', {}, g);
      const dot = svgEl('circle', { r: 2.6, display: 'none' }, g);
      const text = svgEl('text', {}, g);
      text.textContent = axis.toUpperCase();
      this.axisEls[axis] = { g, line, dot, text };
    }

    container.prepend(svg);
    this.setupPointer();
    this.render();
  }

  /** O anki görünüm: 'front' … 'bottom', 'iso' ya da null (serbest) */
  get view() {
    return this.currentView ?? null;
  }

  /** Ana kameranın yönelimini çizer; yönelim değişmediyse hiçbir şey yapmaz */
  render() {
    const { x, y, z, w } = this.mainCamera.quaternion;
    const q = this.lastQ;
    if (q && q[0] === x && q[1] === y && q[2] === z && q[3] === w) return;
    this.lastQ = [x, y, z, w];
    const basis = basisFromQuaternion({ x, y, z, w });
    this.basis = basis;

    const visible = new Map(visibleFacets(this.facets, basis).map((v) => [v.facet.key, v.pts]));
    for (const f of this.facets) {
      const poly = this.facetEls.get(f.key);
      const pts = visible.get(f.key);
      if (!pts) { poly.setAttribute('display', 'none'); continue; }
      poly.removeAttribute('display');
      poly.setAttribute('points', ptsAttr(pts));
      const { tone, pct } = shadeMix(shadeK(f.normal, basis));
      poly.style.setProperty('--f', `color-mix(in srgb, var(--cube-face-${tone}) ${pct}%, var(--cube-face))`);
    }
    this.outline.setAttribute('points', ptsAttr(convexHull(this.vertices.map((p) => project(p, basis)))));

    const view = viewName(basis.d);
    for (const [face, t] of this.labelEls) {
      const { matrix, opacity } = labelTransform(face, basis);
      t.classList.toggle('is-current', face === view);
      if (!(opacity > 0)) { t.setAttribute('display', 'none'); continue; }
      t.removeAttribute('display');
      const [a, b, c, d, e, f] = matrix;
      t.setAttribute('transform', `matrix(${r4(a)} ${r4(b)} ${r4(c)} ${r4(d)} ${r2(e)} ${r2(f)})`);
      t.setAttribute('opacity', String(r4(opacity)));
    }

    this.renderArrows(view, basis);
    this.renderTriad(basis);

    if (view !== this.currentView) {
      this.currentView = view;
      this.svg.setAttribute('aria-label', `Yön küpü: ${view ? VIEW_NAMES[view] : 'serbest'} görünüm`);
      this.container.dispatchEvent(new CustomEvent('ikra:viewchange', { bubbles: true, detail: { view } }));
    }
  }

  /** Oklar yalnız bir yüze hizalıyken görünür; hedefleri ekran yukarısı/sağının en yakın eksenidir */
  renderArrows(view, basis) {
    const aligned = !!view && view !== 'iso';
    if (!aligned) { this.arrowG.setAttribute('display', 'none'); return; }
    this.arrowG.removeAttribute('display');
    const targets = arrowTargets(basis);
    for (const name of Object.keys(ARROWS)) {
      const key = targets[name].join(',');
      if (this.arrowDir[name]?.join(',') === key) continue;
      this.arrowDir[name] = targets[name];
      this.arrowTitles[name].textContent = `${FACE_TITLES[KEY_TO_FACE[key]]} görünüme geç`;
    }
  }

  /** Ekrana sabit eksen üçlüsü; arkaya bakan eksen kesikli, ekrana dik eksen nokta. Arkadakiler önce çizilir. */
  renderTriad(basis) {
    const axes = triadAxes(basis);
    for (const a of axes) {
      const { line, dot, text, g } = this.axisEls[a.axis];
      g.classList.toggle('behind', a.behind);
      g.classList.toggle('dot', a.dot);
      if (a.dot) {
        line.setAttribute('display', 'none');
        dot.removeAttribute('display');
        dot.setAttribute('cx', r2(a.x1));
        dot.setAttribute('cy', r2(a.y1));
      } else {
        dot.setAttribute('display', 'none');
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
    if (order !== this.triadOrder) {
      this.triadOrder = order;
      for (const a of axes) this.triadG.appendChild(this.axisEls[a.axis].g);
    }
  }

  /** Bir elemanın seçilebilir atası (yüzey ya da ok); küpün dışındaysa null */
  hitOf(node) {
    const hit = node && node.closest ? node.closest('[data-dir], [data-arrow]') : null;
    return hit && this.svg.contains(hit) ? hit : null;
  }

  /** Bir elemandan seçilecek yön: yüzeyin normali ya da okun hedef ekseni */
  dirOf(node) {
    const hit = this.hitOf(node);
    if (!hit) return null;
    if (hit.dataset.dir) return unit(hit.dataset.dir.split(',').map(Number));
    const target = this.arrowDir[hit.dataset.arrow];
    return target ? [...target] : null;
  }

  /**
   * Tıkla → bırakılan noktadaki yüzeyin ya da okun yönüne dön (yoksa basılan eleman). Tut ve sürükle → ana kamera
   * eşzamanlı döner; sürükleme imleç küpten çıksa da sürer (pointer capture), bitince tıklama sayılmaz.
   */
  setupPointer() {
    const el = this.svg;
    let press = null;
    // İşaretçi yakalaması :hover'ı küpe taşır; basılıyken vurgu bu yüzden is-pressed sınıfıyla tutulur
    let lit = null;
    const light = (node) => {
      if (node === lit) return;
      lit?.classList.remove('is-pressed');
      lit = node;
      lit?.classList.add('is-pressed');
    };

    const endDrag = () => {
      press = null;
      light(null);
      this.dragging = false;
      el.classList.remove('dragging');
    };

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      press = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, id: e.pointerId, moved: false, target: e.target };
      light(this.hitOf(e.target));
      try { el.setPointerCapture(e.pointerId); } catch { /* sentetik olaylarda yakalama olmayabilir */ }
    });

    el.addEventListener('pointermove', (e) => {
      if (!press) return;
      const dx = e.clientX - press.lastX;
      const dy = e.clientY - press.lastY;
      press.lastX = e.clientX;
      press.lastY = e.clientY;
      if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_THRESHOLD) {
        press.moved = true;
        this.dragging = true;
        el.classList.add('dragging');
      }
      if (press.moved) {
        light(null);
        if (this.onOrbit && (dx || dy)) this.onOrbit(dx, dy);
      } else {
        // Eşiğin altında vurgu, bırakınca seçilecek elemandadır: imlecin altındaki, küpün dışındaysa basılan
        light(this.hitOf(document.elementFromPoint(e.clientX, e.clientY)) || this.hitOf(press.target));
      }
    });

    el.addEventListener('pointerup', (e) => {
      if (!press) return;
      const { moved, target, id } = press;
      try { el.releasePointerCapture(id); } catch { /* yok say */ }
      endDrag();
      if (moved) return;
      const dir = this.dirOf(document.elementFromPoint(e.clientX, e.clientY)) || this.dirOf(target);
      if (dir) this.onSelect(dir);
    });

    el.addEventListener('pointercancel', endDrag);
  }
}

/*
 * 3B önizleme (three.js). Yalnızca gösterir; geometri hesabı yapmaz.
 * Koordinatlar CAD alışkanlığına uygun olarak Z yukarı kabul edilir.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ViewCube } from './viewcube.js';
import { AxisTriad } from './axis-triad.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildScrew, buildInsert, buildWasher, buildNut, buildStandoff, buildPanelPart, buildOring, createFastenerMaterials } from './fastener-meshes.js';
import { explodeLayout } from './explode.js';
import { createSurfaceMaterial } from './surface.js';
import { guideScope, GUIDE_DEFAULTS, surfaceOpacity } from './view-rules.js';

// Kameranın hedeften bakan yönü (izleyicinin bulunduğu taraf)
const VIEW_DIRS = {
  iso: [1, -1, 0.85],
  top: [0, 0, 1],
  bottom: [0, 0, -1],
  front: [0, -1, 0],
  back: [0, 1, 0],
  right: [1, 0, 0],
  left: [-1, 0, 0],
};
const ANIM_MS = 380;
const EXPLODE_MS = 450;
const ZERO3 = [0, 0, 0];
/** Montaj vurgusu kabuğunun parçadan şişirme payı (mm): yüzeylerle çakışıp titremesin */
const MOUNT_PAD = 0.3;

/** Yarı uzunluğu hl, yarıçapı r olan yuva (hl = 0'da daire) dış hattı; x boyunca uzanır */
function ringPath(p, hl, r) {
  if (!(hl > 1e-6)) {
    p.absarc(0, 0, r, 0, Math.PI * 2, false);
    return p;
  }
  p.moveTo(-hl, -r);
  p.lineTo(hl, -r);
  p.absarc(hl, 0, r, -Math.PI / 2, Math.PI / 2, false);
  p.lineTo(-hl, r);
  p.absarc(-hl, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return p;
}
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Patlatmada yukarı ayrılan, aynı eksende dizilen eleman katmanları (patlatma çizgisi eksen boyunca birleşir) */
const AXIAL_UP = new Set(['insert', 'pcbWasher', 'pcbScrew', 'lidWasher', 'lidScrew']);

/** Z yukarı kamerada tam üst/alt bakışta yön belirsiz kalmasın diye çok küçük −Y payı */
function safeDir(v) {
  const d = v.clone().normalize();
  if (Math.abs(d.z) > 0.9995) d.set(0, -0.002, Math.sign(d.z)).normalize();
  return d;
}

const DEFAULT_COLOR = [0.62, 0.65, 0.69];
const BOARD_COLOR = [0.12, 0.48, 0.28];
// Dosyada renk yoksa ya da hepsi aynıysa bileşenleri ayırt etmek için kullanılan palet
const PART_PALETTE = [
  [0.55, 0.58, 0.64], [0.78, 0.55, 0.30], [0.36, 0.56, 0.73], [0.60, 0.48, 0.71],
  [0.42, 0.65, 0.54], [0.72, 0.42, 0.42], [0.77, 0.69, 0.31], [0.37, 0.64, 0.64],
];

/** Ağların renkleri anlamlı mı? Hiç renk yoksa ya da hepsi aynıysa false. */
function hasMeaningfulColors(meshes) {
  const keys = new Set();
  for (const m of meshes) {
    if (m.color) keys.add(m.color.map((v) => v.toFixed(3)).join(','));
    for (const f of m.faces || []) if (f.color) keys.add(f.color.map((v) => v.toFixed(3)).join(','));
    if (keys.size > 1) return true;
  }
  return false;
}

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export class Viewer {
  constructor(container, { onPick, cubeContainer, triadContainer, viewDock, onGuides } = {}) {
    this.container = container;
    this.onPick = onPick || (() => {});
    // Kılavuzların görünürlüğü değişince (bağlam ya da düğme) çağrılır: Kılavuzlar düğmesinin durumu buna uyar
    this.onGuides = onGuides || (() => {});
    this.materialCache = new Map();
    this.partMeshes = new Map();
    this.highlighted = null;
    // Kılavuz ayarı bağlam başına (view-rules.js): yalnız kartta açık, kutu gösterilirken kapalı başlar
    this.guidePrefs = { ...GUIDE_DEFAULTS };
    this._guidesOn = null;
    this.modelBox = null;
    this.analysis = null;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 10000);
    this.camera.up.set(0, 0, 1);
    this.camera.position.set(120, -120, 100);
    this.scene.add(this.camera);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x7d8594, 1.5);
    hemi.position.set(0, 0, 1);
    this.scene.add(hemi);
    const headlight = new THREE.DirectionalLight(0xffffff, 1.8);
    headlight.position.set(0.6, 1, 0.4);
    const headTarget = new THREE.Object3D();
    headTarget.position.set(0, 0, -1);
    this.camera.add(headlight, headTarget);
    headlight.target = headTarget;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.screenSpacePanning = true;
    this.controls.addEventListener('change', () => this.render());
    this.controls.addEventListener('start', () => { this.anim = null; });

    // Yön küpü (SVG, three.js'ten bağımsız): tıklanan yüzeyin birim yönünü dizi olarak verir
    this.cube = cubeContainer
      ? new ViewCube(cubeContainer, this.camera,
        (d) => this.orientTo(new THREE.Vector3(d[0], d[1], d[2]), { fit: false }),
        (dx, dy) => this.orbitBy(dx, dy))
      : null;
    // Eksen üçlüsü (SVG, görüntüleyicinin sol alt köşesi): kameranın yönelimini gösterir, tıklanmaz. Dar görüntüleyicide
    // görünüm çubuğunun (viewDock) üstüne çıkar.
    this.triad = triadContainer ? new AxisTriad(triadContainer, this.camera, { dock: viewDock }) : null;

    this.modelGroup = new THREE.Group();
    this.guideGroup = new THREE.Group();
    this.gridGroup = new THREE.Group();
    this.enclosureGroup = new THREE.Group();
    // Patlatma çizgileri (kesik): bağlantı elemanlarının ve panel elemanlarının montaj yolu; tutucu başına bir çizgi kümesi
    this.trailGroup = new THREE.Group();
    // Montaj yerleri vurgusu (setMountMarks): kulak kabukları ve delik halkaları gövdeyle, DIN klips izi klipsle patlatılır
    this.mountGroup = new THREE.Group();
    this.mountBase = new THREE.Group();
    this.mountClip = new THREE.Group();
    this.mountGroup.add(this.mountBase, this.mountClip);
    this.mountGroup.visible = false;
    this.mountOn = false;
    this._mountKey = '';
    // 1. adım (setBoardOnly): kutuya ait her şey gizli, kart ve kılavuzlar kendi ayarlarıyla
    this.boardOnly = false;
    this.scene.add(this.modelGroup, this.guideGroup, this.gridGroup, this.enclosureGroup, this.trailGroup, this.mountGroup);
    this.enclosure = null;
    // Şeffaflaştır (transparent) kapalı başlar: kutu her malzemede opak (surfaceOpacity)
    this.encOpts = { base: true, lid: true, pcb: true, transparent: false, exploded: false };
    // Patlatma: explodeT 0 = toplu, 1 = tam patlatılmış (geçişte ara değer); explode = explode.js yerleşimi
    this.explodeT = 0;
    this.explode = null;
    this.trailMaterial = new THREE.LineDashedMaterial({ transparent: true, opacity: 0.7, dashSize: 1.2, gapSize: 0.8 });
    // Tema rengi: malzeme görünümü yoksa (tablo yüklenemedi ya da kayıt yok) gövde ve kapak bununla çizilir
    this.enclosureMaterial = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });
    this.enclosureEdgeMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 });
    // Malzeme görünümü (setAppearance): parça başına { mesh, edge } ya da null; klips gövdenin malzemesini kullanır
    this.appMats = { base: null, lid: null };

    this.highlightMaterial = new THREE.MeshStandardMaterial({
      roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide,
      emissiveIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -1,
    });
    // İnceleme bulgusu "Göster": vurgulanan muhafaza parçası
    this.focusMaterial = new THREE.MeshStandardMaterial({
      roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide, transparent: true, opacity: 0.7,
      emissiveIntensity: 0.3, depthWrite: false,
    });
    this.focusedPart = null;
    // Montaj vurgusu: odak renginde yarı saydam kabuk, her zaman önde çizilen delik halkası, klips izi kenarı
    this.mountShellMat = new THREE.MeshStandardMaterial({
      roughness: 0.5, metalness: 0.05, transparent: true, opacity: 0.45, depthWrite: false,
      emissiveIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    this.mountRingMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false });
    // Kulak halkası kulağın üst yüzünde: derinlik testli (kutunun arkasındaki kulağın halkası kapağın üstünde yüzmesin)
    this.mountEarRingMat = new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.mountEdgeMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 });

    this.applyTheme();
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.refreshTheme());

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.setupPicking();
    this.buildGrid(new THREE.Box3(new THREE.Vector3(-50, -50, 0), new THREE.Vector3(50, 50, 0)));
    this.syncGuides();
    this.render();
  }

  applyTheme() {
    const accent = new THREE.Color(cssVar('--accent') || '#0b7285');
    this.scene.background = new THREE.Color(cssVar('--viewer-bg') || '#e9edf1');
    this.highlightMaterial.color.copy(accent);
    this.highlightMaterial.emissive.copy(accent);
    this.focusMaterial.color.copy(accent);
    this.focusMaterial.emissive.copy(accent);
    this.mountShellMat.color.copy(accent);
    this.mountShellMat.emissive.copy(accent);
    this.mountRingMat.color.copy(accent);
    this.mountEarRingMat.color.copy(accent);
    this.mountEdgeMat.color.copy(accent);
    this.enclosureMaterial.color.set(cssVar('--enclosure') || '#a9bccf');
    this.enclosureEdgeMaterial.color.set(cssVar('--enclosure-edge') || '#4a5866');
    this.trailMaterial.color.set(cssVar('--enclosure-edge') || '#4a5866');
  }

  /** Tema değişti (sistem tercihi ya da uygulamadaki seçim): renkler belirteçlerden yeniden okunur */
  refreshTheme() {
    this.applyTheme();
    this.rebuildHelpers();
    this.render();
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  render() {
    if (this.renderPending) return;
    this.renderPending = true;
    requestAnimationFrame(() => {
      this.renderPending = false;
      this.renderer.render(this.scene, this.camera);
      this.cube?.render();
      this.triad?.render();
    });
  }

  materialFor(rgb) {
    const c = rgb || DEFAULT_COLOR;
    const key = c.map((v) => v.toFixed(3)).join(',');
    let mat = this.materialCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace),
        roughness: 0.62,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });
      this.materialCache.set(key, mat);
    }
    return mat;
  }

  clear() {
    this.setMountMarks(null);
    this.clearEnclosure();
    for (const child of [...this.modelGroup.children]) {
      child.geometry.dispose();
      this.modelGroup.remove(child);
    }
    for (const mat of this.materialCache.values()) mat.dispose();
    this.materialCache.clear();
    this.partMeshes.clear();
    this.highlighted = null;
    this.clearGroup(this.guideGroup);
    this.modelBox = null;
    this.analysis = null;
  }

  clearGroup(group) {
    for (const child of [...group.children]) {
      child.geometry?.dispose?.();
      child.material?.dispose?.();
      group.remove(child);
    }
  }

  /** meshes: işçiden gelen ağlar, analysis: analyzeAssembly çıktısı */
  setModel(meshes, analysis) {
    this.clear();
    this.analysis = analysis;
    const boardPartId = analysis.board ? analysis.board.partId : -1;

    const partOf = new Int32Array(meshes.length).fill(-1);
    for (const p of analysis.parts) for (const i of p.meshIdx) partOf[i] = p.id;
    const useFileColors = hasMeaningfulColors(meshes);
    const paletteColor = (partId) => (partId === boardPartId ? BOARD_COLOR
      : PART_PALETTE[((partId % PART_PALETTE.length) + PART_PALETTE.length) % PART_PALETTE.length]);

    meshes.forEach((m, i) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
      if (m.normal && m.normal.length === m.position.length) {
        geometry.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3));
      } else {
        geometry.computeVertexNormals();
      }
      geometry.setIndex(new THREE.BufferAttribute(m.index, 1));

      const partId = partOf[i];
      const baseColor = useFileColors ? (m.color || (partId === boardPartId ? BOARD_COLOR : null)) : paletteColor(partId);
      let material;
      if (useFileColors && m.faces && m.faces.some((f) => f.color)) {
        const mats = [];
        const slot = new Map();
        for (const f of m.faces) {
          const mat = this.materialFor(f.color || baseColor);
          if (!slot.has(mat)) { slot.set(mat, mats.length); mats.push(mat); }
          geometry.addGroup(f.first * 3, (f.last - f.first + 1) * 3, slot.get(mat));
        }
        material = mats;
      } else {
        material = this.materialFor(baseColor);
      }

      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData.partId = partId;
      mesh.userData.baseMaterial = material;
      this.modelGroup.add(mesh);
      if (!this.partMeshes.has(partId)) this.partMeshes.set(partId, []);
      this.partMeshes.get(partId).push(mesh);
    });

    this.modelBox = new THREE.Box3().setFromObject(this.modelGroup);
    this.rebuildHelpers();
    this.setView('iso', { animate: false });
  }

  /** Muhafaza dahil görüntülenen her şeyin sınır kutusu (patlatılmışsa o anki konumlarla; 1. adımda yalnız kart) */
  viewBox() {
    if (!this.modelBox) return null;
    const box = this.modelBox.clone().translate(this.modelGroup.position);
    if (this.enclosure && !this.boardOnly) box.union(new THREE.Box3().setFromObject(this.enclosureGroup));
    return box;
  }

  /** Toplu (patlatılmamış) hâlin sınır kutusu: ızgara buna göre kurulur, patlatmada yalnızca aşağı kaydırılır */
  restBox() {
    if (!this.modelBox) return null;
    const box = this.modelBox.clone();
    if (this.explode?.rest) box.union(this.explode.rest);
    return box;
  }

  /**
   * meshes: { base: {position, normal, index}, lid: {...}, clip?: {...}, covers?: [{...}] } — cad-worker çıktısı (clip: DIN ray
   * klipsi; covers: port kapağı gövdeleri, tasarımın geometry.covers sırasıyla)
   * screws: [{x, y, z (baş alt yüzü), d, headD, headH, length, lid}] — yalnızca görsel; covers: port kapağı elemanları (setFasteners)
   */
  setEnclosure(meshes, { screws = [], inserts = [], panel = [], seal = null, covers = [] } = {}) {
    this.clearEnclosure();
    this._coverMeshes = meshes.covers || [];
    // Patlat açıkken gelen yeni model doğrudan patlatılmış durur (geçiş yalnızca düğmeyle)
    this.explodeT = this.encOpts.exploded ? 1 : 0;
    this.enclosure = {};
    for (const key of ['base', 'lid', 'clip']) {
      const m = meshes[key];
      if (!m) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3));
      geometry.setIndex(new THREE.BufferAttribute(m.index, 1));
      const holder = new THREE.Group();
      const mats = this.partMaterials(key);
      const mesh = new THREE.Mesh(geometry, mats.mesh);
      mesh.userData.encPart = key;
      mesh.userData.baseMaterial = mats.mesh;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 25), mats.edge);
      edges.userData.encEdge = key;
      holder.add(mesh, edges);
      this.enclosureGroup.add(holder);
      this.enclosure[key] = holder;
    }
    this.setFasteners({ screws, inserts, panel, seal, covers });
  }

  /**
   * Muhafazadaki bağlantı ve panel elemanlarını (yalnızca görsel) yeniden kurar; muhafaza ağları ve görünüm korunur.
   * Katı model güncelken geometriyi değiştirmeyen seçimler (vida tipi, yıldız izi, malzeme, takılı pul) böyle yansır.
   * seal: kanaldaki O-ring (oring.js oringRing + materialId) ya da null.
   * covers: port kapakları [{ dir (duvarın dış normali), ring (buildOring girdisi, plane'li) | null, screws: [{ ...buildScrew
   * girdisi, p (baş oturma noktası), washer: { p, d1, d2, s } | null }], inserts: [{ ...buildInsert girdisi, p }] }]; kapak
   * gövdesi setEnclosure'daki meshes.covers'tan (aynı sıra).
   */
  setFasteners({ screws = [], inserts = [], panel = [], seal = null, covers = [] } = {}) {
    if (!this.enclosure) return;
    for (const o of this._fastenerObjs || []) {
      o.parent?.remove(o);
      o.traverse((c) => { if (c.geometry) c.geometry.dispose(); });
    }
    this._fastenerObjs = [];
    const holders = [this.enclosure.base, this.enclosure.lid].filter(Boolean);
    const before = new Map(holders.map((h) => [h, h.children.length]));
    this.addFasteners({ screws, inserts, panel, seal, covers });
    for (const h of holders) this._fastenerObjs.push(...h.children.slice(before.get(h)));
    this.layoutExplode();
    this.applyEnclosureOptions();
    this.rebuildHelpers();
    this.render();
  }

  /**
   * Bağlantı ve panel elemanları (yalnızca görsel). Her nesne patlatma katmanıyla etiketlenir (userData.ex, explode.js) ve
   * toplu hâldeki konumu saklanır (userData.rest; tutucuya göre).
   */
  addFasteners({ screws, inserts, panel, seal = null, covers = [] }) {
    // Vidalar ve dişli burçlar: diş helisi, oyulmuş tahrik izi, tırtıllı insert, tel Helicoil (yalnızca görsel)
    const mats = this.fastenerMaterials();
    const tag = (o, layer, extra = {}) => {
      o.userData.ex = { layer, ...extra };
      o.userData.rest = o.position.clone();
      return o;
    };
    for (const s of screws) {
      if (!s.length) continue;
      const g = buildScrew(s, mats);
      g.position.set(s.x, s.y, s.z + (s.seat || 0));
      const holder = s.lid ? this.enclosure.lid : this.enclosure.base;
      const screwLayer = s.lid ? 'lidScrew' : 'pcbScrew';
      if (s.washer) {
        // Takılı pul (kombi vida) vidayla birlikte ayrılır; ayrı pul vidanın altında kendi katmanında durur
        const w = buildWasher(s.washer, mats);
        w.position.set(s.x, s.y, s.z);
        holder.add(tag(w, s.washer.captive ? screwLayer : s.lid ? 'lidWasher' : 'pcbWasher'));
      }
      holder.add(tag(g, screwLayer));
    }
    for (const b of inserts) {
      if (b.kind === 'nut') {
        // Altıgen somun tabandan cebe girer (aşağı çıkar); kare somun yan yuvaya girer (yuvanın açıldığı yöne çıkar)
        const g = buildNut(b, mats);
        g.position.set(b.x, b.y, b.zTop);
        const dir = b.axis === 1 ? [0, b.dir || 1, 0] : [b.dir || 1, 0, 0];
        this.enclosure.base.add(b.shape === 'square' ? tag(g, 'side', { dir }) : tag(g, 'below'));
        continue;
      }
      if (b.kind === 'standoff') {
        const g = buildStandoff(b, mats);
        g.position.set(b.x, b.y, b.zBottom);
        // Aralayıcı tabandan kalkar; erkek-dişide diş tabandaki delikten çıkacak kadar
        this.enclosure.base.add(tag(g, 'insert', { travel: b.ends === 'mf' ? b.male || 0 : 0 }));
        if (b.bottom?.kind === 'screw' && b.bottom.length) {
          // Alttan vida: üst vidayla aynı tip; ters çevrilip taban altına oturur
          const top = screws.find((s) => Math.abs(s.x - b.x) < 1e-6 && Math.abs(s.y - b.y) < 1e-6) || screws[0];
          if (top) {
            // Kombi vidada (ISO 10644) takılı pul alt vidada da vardır: vida pulun altına oturur
            const cw = top.washer?.captive ? top.washer : null;
            const bs = buildScrew({ ...top, length: b.bottom.length, seat: 0, washer: null }, mats);
            bs.rotation.x = Math.PI;
            bs.position.set(b.x, b.y, b.zBase - (cw ? cw.s : 0));
            this.enclosure.base.add(tag(bs, 'below'));
            if (cw) {
              const w = buildWasher(cw, mats);
              w.position.set(b.x, b.y, b.zBase - cw.s);
              this.enclosure.base.add(tag(w, 'below'));
            }
          }
        } else if (b.bottom?.kind === 'nut') {
          const n = buildNut({ shape: 'hex', s: b.bottom.s, m: b.bottom.m, dIn: b.dIn, P: b.P, material: b.bottom.material }, mats);
          n.position.set(b.x, b.y, b.zBase);
          this.enclosure.base.add(tag(n, 'below'));
        }
        continue;
      }
      const g = buildInsert(b, mats);
      g.position.set(b.x, b.y, b.z);
      this.enclosure.base.add(tag(g, 'insert'));
    }
    // Panel elemanları: yerel +Z dışa bakan yöne çevrilip dış yüz noktasına oturtulur
    const zAxis = new THREE.Vector3(0, 0, 1);
    for (const v of panel) {
      const g = buildPanelPart(v, mats);
      g.quaternion.setFromUnitVectors(zAxis, new THREE.Vector3(...v.dir).normalize());
      g.position.set(...v.anchor);
      (v.part === 'lid' ? this.enclosure.lid : this.enclosure.base).add(tag(g, v.part === 'lid' ? 'lidPanel' : 'panel', { dir: [...v.dir] }));
    }
    // O-ring gövdedeki kanalda durur; patlatmada kart vidalarından sonra, kapaktan önce ayrılır (explode.js)
    if (seal && this.enclosure.base) this.enclosure.base.add(tag(buildOring(seal, mats), 'seal'));
    // Port kapakları gövde tutucusunda (gövdeyle görünür): kapak gövdesi kapak malzemesiyle (Şeffaflaştır kutununki gibi);
    // kapak, O-ring'i, vidaları ve sızdırmazlık pulları duvar normali boyunca dışa ayrılır (explode.js); burçlar duvarda kalır
    const base = this.enclosure.base;
    covers.forEach((cv, i) => {
      if (!base) return;
      const out = new THREE.Vector3(...cv.dir);
      const ex = { dir: [...cv.dir] };
      const turn = (o) => { o.quaternion.setFromUnitVectors(zAxis, out); return o; };
      const m = (this._coverMeshes || [])[i];
      if (m) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3));
        geometry.setIndex(new THREE.BufferAttribute(m.index, 1));
        const pm = this.partMaterials('lid');
        const mesh = new THREE.Mesh(geometry, pm.mesh);
        mesh.userData.encPart = 'cover';
        mesh.userData.matKey = 'lid';
        mesh.userData.baseMaterial = pm.mesh;
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 25), pm.edge);
        edges.userData.encEdge = 'cover';
        edges.userData.matKey = 'lid';
        const g = new THREE.Group();
        g.add(mesh, edges);
        base.add(tag(g, 'cover', ex));
      }
      if (cv.ring) base.add(tag(buildOring(cv.ring, mats), 'coverSeal', ex));
      for (const s of cv.screws || []) {
        if (s.washer) {
          const w = turn(buildWasher({ kind: 'flat', d1: s.washer.d1, d2: s.washer.d2, s: s.washer.s }, mats));
          w.traverse((c) => { if (c.isMesh) c.material = mats.rubber; });
          w.position.set(...s.washer.p);
          base.add(tag(w, 'coverFix', ex));
        }
        const g = turn(buildScrew(s, mats));
        g.position.set(...s.p);
        base.add(tag(g, 'coverFix', ex));
      }
      for (const b of cv.inserts || []) {
        const g = turn(buildInsert(b, mats));
        g.position.set(...b.p);
        base.add(tag(g, 'wallInsert'));
      }
    });
  }

  /**
   * Patlatma yerleşimi: parçaların toplu hâldeki sınır kutuları ölçülür, katman ofsetleri explode.js ile hesaplanır ve o anki
   * patlatma oranıyla uygulanır. Kart, montajda kartın gövdesi (levhası) üzerinden dizilir (bağlantı elemanları uzun
   * bileşenlere göre değil levhaya göre ayrılır). Patlatma çizgileri aynı eksende birleşir.
   */
  layoutExplode() {
    this.explode = null;
    this.clearTrails();
    if (!this.enclosure) return;
    const t = this.explodeT;
    this.applyExplode(0);
    const toBox = (obj) => {
      const b = new THREE.Box3().setFromObject(obj);
      return b.isEmpty() ? null : { min: b.min.toArray(), max: b.max.toArray() };
    };
    const items = [];
    for (const key of ['base', 'lid', 'clip']) {
      const mesh = this.enclosure[key]?.children.find((c) => c.isMesh);
      const box = mesh ? toBox(mesh) : null;
      if (box) items.push({ id: key, layer: key, box });
    }
    if (this.modelBox && !this.modelBox.isEmpty()) {
      const core = this.analysis?.board?.box;
      items.push({ id: 'pcb', layer: 'pcb', box: { min: this.modelBox.min.toArray(), max: this.modelBox.max.toArray() },
        ...(core ? { core: { min: [...core.min], max: [...core.max] } } : {}) });
    }
    const objs = this._fastenerObjs || [];
    objs.forEach((o, i) => {
      const ex = o.userData.ex;
      const box = ex ? toBox(o) : null;
      if (box) items.push({ id: i, layer: ex.layer, box, ...(ex.dir ? { dir: ex.dir } : {}), ...(ex.travel !== undefined ? { travel: ex.travel } : {}) });
    });
    const res = explodeLayout(items);
    const rest = new THREE.Box3();
    for (const it of items) rest.union(new THREE.Box3(new THREE.Vector3(...it.box.min), new THREE.Vector3(...it.box.max)));
    res.rest = rest;
    res.gridDz = res.bounds ? Math.min(0, res.bounds.min[2] - rest.min.z) : 0;
    this.explode = res;
    this.buildTrails(items, res);
    this.applyExplode(t);
  }

  /**
   * Patlatma çizgileri: aynı eksende yukarı (ya da aşağı) ayrılan elemanların yolu tek kesik çizgide birleşir; yana ve dışa
   * ayrılanlarınki tek tek çizilir. Tutucu başına bir çizgi kümesi (görünürlük gövde/kapak anahtarlarına bağlı).
   */
  buildTrails(items, res) {
    const objs = this._fastenerObjs || [];
    const defs = { base: [], lid: [] };
    const axial = new Map();
    for (const it of items) {
      if (typeof it.id !== 'number') continue;
      // O-ring'in patlatma çizgisi yok: halka merkezinden çıkan çizgi kartın içinden geçerdi. Port kapağının ve O-ring'inin de
      // yok (açıklığın içinden geçerdi); kapağın ekseni vidaların çizgileriyle görünür.
      if (it.layer === 'seal' || it.layer === 'cover' || it.layer === 'coverSeal') continue;
      const o = objs[it.id];
      const part = o.parent === this.enclosure.lid ? 'lid' : 'base';
      const d = res.offsets.get(it.id) || ZERO3;
      const c = [0, 1, 2].map((k) => (it.box.min[k] + it.box.max[k]) / 2);
      if (AXIAL_UP.has(it.layer) || it.layer === 'below') {
        const down = it.layer === 'below';
        const z = down ? it.box.max[2] : it.box.min[2];
        const key = `${part}|${down ? 'd' : 'u'}|${c[0].toFixed(1)}|${c[1].toFixed(1)}`;
        const a = axial.get(key);
        if (!a) axial.set(key, { part, down, x: c[0], y: c[1], z0: z, z1: z + d[2] });
        else if (down) { a.z0 = Math.max(a.z0, z); a.z1 = Math.min(a.z1, z + d[2]); }
        else { a.z0 = Math.min(a.z0, z); a.z1 = Math.max(a.z1, z + d[2]); }
      } else if (d.some((v) => Math.abs(v) > 1e-6)) {
        defs[part].push({ a: c, d });
      }
    }
    for (const a of axial.values()) defs[a.part].push({ a: [a.x, a.y, a.z0], d: [0, 0, a.z1 - a.z0] });
    this.trailMaterial.dashSize = Math.max(0.6, res.gap * 0.35);
    this.trailMaterial.gapSize = Math.max(0.4, res.gap * 0.22);
    this._trails = {};
    for (const part of ['base', 'lid']) {
      if (!defs[part].length) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(defs[part].length * 6), 3));
      const line = new THREE.LineSegments(geometry, this.trailMaterial);
      line.frustumCulled = false;
      line.userData.defs = defs[part];
      this.trailGroup.add(line);
      this._trails[part] = line;
    }
  }

  clearTrails() {
    for (const line of [...this.trailGroup.children]) {
      line.geometry.dispose();
      this.trailGroup.remove(line);
    }
    this._trails = {};
  }

  /** Patlatma oranı t (0 toplu … 1 tam patlatılmış): tutucular, kart ve kılavuzlar, elemanlar, patlatma çizgileri, ızgara */
  applyExplode(t) {
    this.explodeT = t;
    const e = this.enclosure;
    const offs = this.explode?.offsets;
    const off = (id) => (offs && offs.get(id)) || ZERO3;
    if (e) for (const key of ['base', 'lid', 'clip']) e[key]?.position.set(...off(key).map((v) => v * t));
    this.mountBase.position.set(...off('base').map((v) => v * t));
    this.mountClip.position.set(...off('clip').map((v) => v * t));
    // 1. adımda kutu gizli: kart, kılavuzlar ve ızgara toplu konumda durur
    const tb = this.boardOnly ? 0 : t;
    const pcb = off('pcb');
    this.modelGroup.position.set(pcb[0] * tb, pcb[1] * tb, pcb[2] * tb);
    this.guideGroup.position.copy(this.modelGroup.position);
    const lidOff = off('lid');
    (this._fastenerObjs || []).forEach((o, i) => {
      const r = o.userData.rest;
      if (!r) return;
      const d = off(i);
      const p = e && o.parent === e.lid ? lidOff : ZERO3;
      o.position.set(r.x + t * (d[0] - p[0]), r.y + t * (d[1] - p[1]), r.z + t * (d[2] - p[2]));
    });
    for (const [part, line] of Object.entries(this._trails || {})) {
      const pos = line.geometry.attributes.position;
      line.userData.defs.forEach((s, k) => {
        pos.setXYZ(2 * k, s.a[0], s.a[1], s.a[2]);
        pos.setXYZ(2 * k + 1, s.a[0] + t * s.d[0], s.a[1] + t * s.d[1], s.a[2] + t * s.d[2]);
      });
      pos.needsUpdate = true;
      line.computeLineDistances();
      line.visible = !this.boardOnly && t > 0.02 && this.encOpts[part] !== false;
    }
    this.gridGroup.position.z = tb * (this.explode?.gridDz || 0);
    this.scene.updateMatrixWorld();
  }

  /**
   * Patlat düğmesi: o anki orandan hedefe yumuşak geçiş (450 ms, hareket azaltma tercihinde anında). Açılırken patlatılmış
   * montaj ekrana sığmıyorsa kamera bakış yönünü koruyarak aynı anda sığdırılır.
   */
  animateExplode(target) {
    const from = this.explodeT;
    this._explodeAnim = null;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (target === 1) this.fitExplodedIfNeeded();
    if (!this.explode || reduce || from === target) { this.applyExplode(target); this.render(); return; }
    const dur = EXPLODE_MS * Math.abs(target - from);
    const start = performance.now();
    const token = {};
    this._explodeAnim = token;
    const step = (now) => {
      if (this._explodeAnim !== token) return;
      const k = Math.min(1, (now - start) / dur);
      this.applyExplode(from + (target - from) * easeInOut(k));
      this.render();
      if (k < 1) requestAnimationFrame(step);
      else this._explodeAnim = null;
    };
    requestAnimationFrame(step);
  }

  /** Tam patlatılmış sınır kutusu görünüşe sığmıyorsa sığdır (yön korunur) */
  fitExplodedIfNeeded() {
    const b = this.explode?.bounds;
    if (b) this.fitIfNeeded(new THREE.Box3(new THREE.Vector3(...b.min), new THREE.Vector3(...b.max)));
  }

  /** Kutu görünüşe sığmıyorsa bakış yönünü koruyarak sığdır */
  fitIfNeeded(box) {
    if (!box || box.isEmpty()) return;
    this.camera.updateMatrixWorld();
    const v = new THREE.Vector3();
    let fits = true;
    for (let i = 0; i < 8 && fits; i++) {
      v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(this.camera);
      if (Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.97 || v.z > 1) fits = false;
    }
    if (!fits) this.orientTo(this.camera.position.clone().sub(this.controls.target), { fit: true, box });
  }

  /**
   * Yansıma için oda ortamından (RoomEnvironment) üretilen ortam haritası. Yalnızca bağlantı elemanlarına ve malzeme
   * görünümüne verilir; kart renkleri etkilenmez. İlk kullanımda bir kez hazırlanır; üretilemezse null.
   */
  envTexture() {
    if (this._env === undefined) {
      this._env = null;
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this._env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      } catch (err) {
        console.warn('Ortam haritası oluşturulamadı', err);
      }
    }
    return this._env;
  }

  /** Metal bağlantı elemanı malzemeleri (ortam haritasıyla); ilk kullanımda bir kez hazırlanır */
  fastenerMaterials() {
    if (!this._fastenerMats) this._fastenerMats = createFastenerMaterials(this.envTexture());
    return this._fastenerMats;
  }

  /**
   * Malzemeye göre görünüm (yalnızca görsel): base gövde ve DIN klipsi, lid kapak için appearanceFor çıktısı; null olan
   * parça tema rengiyle çizilir. Görünüm temadan bağımsızdır; Şeffaflaştır kapalıyken opak, açıkken opaklık en çok 0,32.
   */
  setAppearance({ base = null, lid = null } = {}) {
    for (const m of Object.values(this.appMats)) {
      m?.mesh.dispose();
      m?.edge.dispose();
    }
    const make = (app) => {
      if (!app) return null;
      const mesh = createSurfaceMaterial(app, { envMap: this.envTexture() });
      const edge = new THREE.LineBasicMaterial({ color: mesh.userData.edgeColor, transparent: true, opacity: 0.55 });
      return { mesh, edge };
    };
    this.appMats = { base: make(base), lid: make(lid) };
    this.applyPartMaterials();
    this.applyEnclosureOptions();
    this.render();
  }

  /** Muhafaza parçasının (base | lid | clip) malzemeleri: görünüm varsa onunki, yoksa tema malzemesi */
  partMaterials(key) {
    return this.appMats[key === 'clip' ? 'base' : key] || { mesh: this.enclosureMaterial, edge: this.enclosureEdgeMaterial };
  }

  /**
   * Görünüm değişince muhafaza ağlarının malzemesini yeniler; "Göster" vurgusu sürüyorsa vurgu korunur. Port kapağı gövdesi gövde
   * tutucusundadır ama kapak malzemesiyle çizilir (userData.matKey).
   */
  applyPartMaterials() {
    if (!this.enclosure) return;
    for (const [key, holder] of Object.entries(this.enclosure)) {
      holder.traverse((c) => {
        if (c.userData.encPart) {
          const mats = this.partMaterials(c.userData.matKey || key);
          c.userData.baseMaterial = mats.mesh;
          if (c.material !== this.focusMaterial) c.material = mats.mesh;
        } else if (c.userData.encEdge) {
          c.material = this.partMaterials(c.userData.matKey || key).edge;
        }
      });
    }
  }

  clearEnclosure() {
    this.focusedPart = null;
    this._fastenerObjs = [];
    this._coverMeshes = [];
    this._explodeAnim = null;
    this.explode = null;
    this.clearTrails();
    for (const holder of [...this.enclosureGroup.children]) {
      holder.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      this.enclosureGroup.remove(holder);
    }
    this.enclosure = null;
    this.modelGroup.visible = true;
    // Patlatma ofsetleri muhafazayla gider: kart, kılavuzlar, ızgara ve montaj vurgusu toplu konuma döner
    this.modelGroup.position.set(0, 0, 0);
    this.guideGroup.position.set(0, 0, 0);
    this.gridGroup.position.set(0, 0, 0);
    this.mountBase.position.set(0, 0, 0);
    this.mountClip.position.set(0, 0, 0);
    this.syncMountLayer();
    this.syncGuides();
    this.scene.updateMatrixWorld();
  }

  setEnclosureOptions(opts) {
    const was = !!this.encOpts.exploded;
    Object.assign(this.encOpts, opts);
    this.applyEnclosureOptions();
    if (this.enclosure && !!this.encOpts.exploded !== was) this.animateExplode(this.encOpts.exploded ? 1 : 0);
    this.rebuildHelpers();
    this.render();
  }

  applyEnclosureOptions() {
    this.syncMountLayer();
    this.syncGuides();
    if (!this.enclosure) return;
    const o = this.encOpts;
    // 1. adımda (boardOnly) gövde, kapak, klips ve tutuculardaki elemanlar gizlenir; encOpts korunur
    const box = !this.boardOnly;
    this.enclosure.base.visible = box && o.base;
    this.enclosure.lid.visible = box && o.lid;
    // DIN klipsi gövdeyle birlikte görünür; patlatma konumları applyExplode'da (katmanlı, explode.js)
    if (this.enclosure.clip) this.enclosure.clip.visible = box && o.base;
    for (const [part, line] of Object.entries(this._trails || {})) line.visible = box && this.explodeT > 0.02 && o[part] !== false;
    this.modelGroup.visible = o.pcb;
    // Şeffaflaştır kapalı: her malzeme opak (PETG, PC gibi doğal hâli saydam olanlar da); açık: en çok 0,32
    const used = new Set(Object.keys(this.enclosure).map((k) => this.partMaterials(k).mesh));
    for (const mat of used) {
      const opacity = surfaceOpacity(mat.userData.baseOpacity, o.transparent);
      const transparent = opacity < 1;
      if (mat.transparent !== transparent) mat.needsUpdate = true;
      mat.transparent = transparent;
      mat.opacity = opacity;
      mat.depthWrite = !transparent;
    }
  }

  /**
   * 1. adım görünümü: açıkken gövde, kapak, klips, bağlantı ve panel elemanları, patlatma çizgileri ve montaj vurgusu
   * gizlenir; kart ve kılavuzlar kendi ayarlarıyla kalır (patlatılmışsa toplu konumda). encOpts değişmez; kapanınca
   * görünürlük encOpts'a göre geri gelir ve kutu ekrana sığmıyorsa bakış yönü korunarak sığdırılır.
   */
  setBoardOnly(on) {
    const v = !!on;
    if (this.boardOnly === v) return;
    this.boardOnly = v;
    this.applyEnclosureOptions();
    this.applyExplode(this.explodeT);
    if (!v && this.enclosure) this.fitIfNeeded(this.viewBox());
    this.render();
  }

  /**
   * Montaj yerleri katmanı (yalnızca görsel; katı model değişmez). m = { type, ears, holes, din, z0 }: design.geometry.ears,
   * design.mount.holes, design.geometry.din, design.geometry.z0. Kulak: duvardan uca dikdörtgen + yarım daire uç, 0,3 mm
   * şişirilmiş yarı saydam kabuk. Delik halkası (iç Ø d, dış Ø d + 2,4; uzun delikte aynı genişlikte yuva): kulakta üst
   * yüzde (derinlik testli), tabandan vidada tabanın altında (her zaman önde, taban arkasından da görünür). DIN: klips plakasının izi (yarı saydam kutu + kenar);
   * klipsin kutuya bağlantı vidalarına halka konmaz. null ya da type 'none' katmanı siler ve vurguyu kapatır; görünürlük
   * setMountHighlight'a bağlıdır. Aynı girdiyle yeniden çağrı bir şey yapmaz.
   */
  setMountMarks(m) {
    const key = m && m.type && m.type !== 'none' ? JSON.stringify(m) : '';
    if (key === this._mountKey) return;
    this._mountKey = key;
    for (const g of [this.mountBase, this.mountClip]) {
      for (const c of [...g.children]) { c.geometry.dispose(); g.remove(c); }
    }
    if (!key) {
      this.mountOn = false;
      this.syncMountLayer();
      this.render();
      return;
    }
    const P = MOUNT_PAD;
    const ears = m.ears || [];
    for (const ear of ears) {
      const R = ear.w / 2 + P;
      const s = new THREE.Shape();
      s.moveTo(0, -R);
      s.lineTo(ear.e, -R);
      s.absarc(ear.e, 0, R, -Math.PI / 2, Math.PI / 2, false);
      s.lineTo(0, R);
      s.closePath();
      const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: ear.t + 2 * P, bevelEnabled: false, curveSegments: 24 }), this.mountShellMat);
      // Yerel +x duvardan dışa, +y duvar boyunca: dönme (yansıma değil) yüz yönlerini korur
      const p = [0, 0];
      p[ear.axis] = ear.wallOut;
      p[ear.along] = ear.a;
      shell.position.set(p[0], p[1], (ear.z0 ?? m.z0) - P);
      shell.rotation.z = ear.axis === 0 ? (ear.dir > 0 ? 0 : Math.PI) : (ear.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      this.mountBase.add(shell);
    }
    for (const h of m.holes || []) {
      if (h.kind === 'din') continue;
      const ear = h.kind === 'ear' ? ears.find((x) => Math.abs(x.hx - h.x) < 1e-6 && Math.abs(x.hy - h.y) < 1e-6) || ears[0] : null;
      const z = ear ? (ear.z0 ?? m.z0) + ear.t + 0.05 : m.z0 - 0.05;
      const hl = (h.slot || 0) / 2;
      const shape = ringPath(new THREE.Shape(), hl, h.d / 2 + 1.2);
      shape.holes.push(ringPath(new THREE.Path(), hl, h.d / 2));
      const ring = new THREE.Mesh(new THREE.ShapeGeometry(shape, 32), ear ? this.mountEarRingMat : this.mountRingMat);
      ring.renderOrder = 20;
      ring.position.set(h.x, h.y, z);
      if (hl > 0 && h.slotAxis === 1) ring.rotation.z = Math.PI / 2;
      this.mountBase.add(ring);
    }
    const dn = m.din;
    if (dn) {
      // Klips yerel çerçevesi (mount.js): u ray boyunca, v raya dik, z = 0 kutu tabanı; ray Y'de (+90°): (cx − v, cy + u)
      const vs = Array.isArray(dn.profile) && dn.profile.length ? dn.profile.map((q) => q[0]) : [-dn.width / 2, dn.width / 2];
      const v0 = Math.min(...vs);
      const v1 = Math.max(...vs);
      const vc = (v0 + v1) / 2;
      const geo = new THREE.BoxGeometry(dn.L + 2 * P, v1 - v0 + 2 * P, dn.tp + 2 * P);
      const z = (dn.z0 ?? m.z0) - dn.tp / 2;
      for (const o of [new THREE.Mesh(geo, this.mountShellMat), new THREE.LineSegments(new THREE.EdgesGeometry(geo), this.mountEdgeMat)]) {
        if (dn.axis === 1) { o.position.set(dn.center[0] - vc, dn.center[1], z); o.rotation.z = Math.PI / 2; }
        else o.position.set(dn.center[0], dn.center[1] + vc, z);
        this.mountClip.add(o);
      }
    }
    this.applyExplode(this.explodeT);
    this.syncMountLayer();
    this.render();
  }

  /**
   * Montaj yerleri vurgusunu aç/kapat. İşaret yoksa false döner (vurgu kapalı kalır). frame: kamera bakış yönünü koruyarak
   * gövdenin taban izini (kulaklar ve klips dahil) sığdırır.
   */
  setMountHighlight(on, { frame = false } = {}) {
    const has = this.mountBase.children.length + this.mountClip.children.length > 0;
    this.mountOn = !!on && has;
    this.syncMountLayer();
    if (this.mountOn && frame && this.enclosure?.base) {
      const box = new THREE.Box3().setFromObject(this.enclosure.base).union(new THREE.Box3().setFromObject(this.mountGroup));
      if (this.enclosure.clip) box.union(new THREE.Box3().setFromObject(this.enclosure.clip));
      this.orientTo(this.camera.position.clone().sub(this.controls.target), { fit: true, box, margin: 1.15 });
    }
    this.render();
    return has;
  }

  /** Vurgu yalnızca açıkken, kutu varken, gövde görünürken ve 1. adım dışında görünür */
  syncMountLayer() {
    this.mountGroup.visible = this.mountOn && !this.boardOnly && !!this.enclosure && this.encOpts.base !== false;
  }

  rebuildHelpers() {
    this.clearGroup(this.guideGroup);
    const box = this.restBox();
    if (!box || box.isEmpty()) return;
    this.buildGrid(box);

    const a = this.analysis;
    if (a && a.board) {
      const toBox3 = (b) => new THREE.Box3(new THREE.Vector3(...b.min), new THREE.Vector3(...b.max));
      const boardHelper = new THREE.Box3Helper(toBox3(a.board.box), new THREE.Color(cssVar('--accent')));
      const envHelper = new THREE.Box3Helper(toBox3(a.envelope.box), new THREE.Color(cssVar('--envelope')));
      this.guideGroup.add(envHelper, boardHelper);

      // Montaj deliği işaretleri
      const ringMat = new THREE.LineBasicMaterial({ color: new THREE.Color(cssVar('--accent')) });
      for (const h of a.holes || []) {
        if (!h.mount) continue;
        const pts = [];
        const r = h.d / 2 + 0.8;
        for (let i = 0; i < 48; i++) {
          const t = (i / 48) * Math.PI * 2;
          pts.push(new THREE.Vector3(h.x + r * Math.cos(t), h.y + r * Math.sin(t), a.board.top + 0.05));
        }
        this.guideGroup.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
      }
    }
  }

  buildGrid(box) {
    this.clearGroup(this.gridGroup);
    const size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.x, size.y, 20) * 1.6;
    const step = niceStep(span / 12);
    const divisions = Math.max(2, Math.round(span / step));
    const grid = new THREE.GridHelper(divisions * step, divisions,
      new THREE.Color(cssVar('--grid-major')), new THREE.Color(cssVar('--grid-minor')));
    grid.rotation.x = Math.PI / 2;
    const c = box.getCenter(new THREE.Vector3());
    grid.position.set(c.x, c.y, box.min.z - Math.max(size.z, 1) * 0.002);
    this.gridGroup.add(grid);
  }

  /** Kılavuzların o anki bağlamı (view-rules.js): kutu gösteriliyorsa 'box', yalnız kart gösteriliyorsa 'board' */
  guideScope() {
    return guideScope({ enclosure: !!this.enclosure, boardOnly: this.boardOnly });
  }

  /** Kılavuzlar o anki bağlamda açık mı */
  guidesShown() {
    return this.guidePrefs[this.guideScope()];
  }

  /** Kılavuz katmanını o anki bağlamın ayarına getirir; görünürlük değiştiyse onGuides bildirilir */
  syncGuides() {
    const on = this.guidesShown();
    this.guideGroup.visible = on;
    if (on !== this._guidesOn) {
      this._guidesOn = on;
      this.onGuides(on);
    }
  }

  /** Kılavuzlar düğmesi (G): yalnızca o anki bağlamın ayarını değiştirir (kutuda açmak 1. adımı etkilemez) */
  setGuidesVisible(on) {
    this.guidePrefs[this.guideScope()] = !!on;
    this.syncGuides();
    this.render();
  }

  /** Adlandırılmış görünüş: iso, top, front, back, right, left (modele sığdırarak) */
  setView(key, { animate = true } = {}) {
    this.orientTo(new THREE.Vector3(...(VIEW_DIRS[key] || VIEW_DIRS.iso)), { fit: true, animate });
  }

  /**
   * Yön küpü sürüklenince kamerayı hedef etrafında döndürür (piksel cinsinden hareket).
   * İşaretler OrbitControls ile aynı: sağa sürükle → model sağa döner, aşağı → üstü görünür.
   * Z yukarı küresel koordinat: θ = XY düzleminde açı, φ = +Z'den kutup açısı.
   */
  orbitBy(dxPx, dyPx) {
    const K = (2 * Math.PI) / 320; // rad / piksel: küp genişliğinde (~112 px) yaklaşık 125°
    this.anim = null;
    const target = this.controls.target;
    const offset = this.camera.position.clone().sub(target);
    const r = offset.length();
    if (!(r > 0)) return;
    let theta = Math.atan2(offset.y, offset.x);
    let phi = Math.acos(THREE.MathUtils.clamp(offset.z / r, -1, 1));
    theta -= dxPx * K;
    phi = THREE.MathUtils.clamp(phi - dyPx * K, 0.002, Math.PI - 0.002);
    offset.set(r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi));
    this.camera.position.copy(target).add(offset);
    this.camera.up.set(0, 0, 1);
    this.controls.update();
    this.render();
  }

  /** Mevcut bakış yönünü koruyarak modeli ekrana sığdır */
  fit() {
    const dir = this.camera.position.clone().sub(this.controls.target);
    this.orientTo(dir, { fit: true });
  }

  fitParams(boxIn = null, margin = 1.08) {
    const box = boxIn || this.viewBox();
    if (!box || box.isEmpty()) return null;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const halfFov = THREE.MathUtils.degToRad(this.camera.fov / 2);
    let dist = Math.max(sphere.radius, 1) / Math.sin(halfFov);
    if (this.camera.aspect < 1) dist /= this.camera.aspect;
    return { center: sphere.center, dist: dist * margin };
  }

  /**
   * İnceleme bulgusunu 3B'de göster: PCB bileşeni (partId) vurgulanır ya da muhafaza parçası (base | lid | clip)
   * renklendirilir; kamera mevcut bakış yönünü koruyarak o öğeye yaklaşır. Gösterilecek bir şey yoksa false.
   * margin: PCB parçasının çerçeve payı (2,4: küçük bileşen çevresiyle görünür; kartın kendisi daha dar çerçevelenir)
   */
  focus({ partId = null, part = null, margin = 2.4 } = {}) {
    this.clearFocus();
    if (partId !== null && partId !== undefined && this.partMeshes.has(partId)) {
      this.highlight(partId);
      const box = new THREE.Box3();
      for (const m of this.partMeshes.get(partId)) box.expandByObject(m);
      this.orientTo(this.camera.position.clone().sub(this.controls.target), { fit: true, box, margin });
      return true;
    }
    const holder = part && this.enclosure ? this.enclosure[part] : null;
    if (holder) {
      if (!this.encOpts[part === 'clip' ? 'base' : part]) this.setEnclosureOptions({ [part === 'clip' ? 'base' : part]: true });
      const mesh = holder.children.find((c) => c.isMesh);
      if (mesh) { mesh.material = this.focusMaterial; this.focusedPart = { mesh }; }
      this.orientTo(this.camera.position.clone().sub(this.controls.target), { fit: true, box: new THREE.Box3().setFromObject(holder), margin: 1.3 });
      this.render();
      return true;
    }
    if (part === 'all' && this.enclosure) { this.fit(); return true; }
    return false;
  }

  clearFocus() {
    if (this.focusedPart?.mesh) this.focusedPart.mesh.material = this.focusedPart.mesh.userData.baseMaterial || this.enclosureMaterial;
    this.focusedPart = null;
    this.highlight(null);
    // highlight(null) vurgulu kart parçası yoksa çizmez: muhafaza vurgusu kalkınca da ekran yenilenmeli
    this.render();
  }

  /**
   * Kamerayı hedefin dir yönündeki tarafa çevirir (yumuşak geçişle).
   * fit: true ise hedef ve uzaklık modele (ya da verilen kutuya) göre yeniden hesaplanır; değilse korunur.
   */
  orientTo(dirIn, { fit = false, animate = true, box = null, margin = 1.08 } = {}) {
    const fp = this.fitParams(box, margin);
    const toDir = safeDir(dirIn);
    const fromTarget = this.controls.target.clone();
    const fromOffset = this.camera.position.clone().sub(fromTarget);
    const fromDist = fromOffset.length() || 1;
    const fromDir = fromOffset.clone().normalize();
    const toTarget = fit && fp ? fp.center.clone() : fromTarget.clone();
    const toDist = fit && fp ? fp.dist : fromDist;
    if (fp) {
      this.camera.near = Math.max(Math.min(toDist, fromDist) / 200, 0.01);
      this.camera.far = Math.max(toDist, fromDist) * 50;
      this.camera.updateProjectionMatrix();
    }
    const q = new THREE.Quaternion().setFromUnitVectors(fromDir, toDir);
    const apply = (t) => {
      const qt = new THREE.Quaternion().slerp(q, t);
      const dir = fromDir.clone().applyQuaternion(qt);
      const target = fromTarget.clone().lerp(toTarget, t);
      const dist = fromDist + (toDist - fromDist) * t;
      this.controls.target.copy(target);
      this.camera.position.copy(target).addScaledVector(dir, dist);
      this.camera.up.set(0, 0, 1);
      this.controls.update();
      this.render();
    };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || reduce) { this.anim = null; apply(1); return; }
    const start = performance.now();
    const token = {};
    this.anim = token;
    const step = (now) => {
      if (this.anim !== token) return;
      const t = Math.min(1, (now - start) / ANIM_MS);
      apply(easeInOut(t));
      if (t < 1) requestAnimationFrame(step);
      else this.anim = null;
    };
    requestAnimationFrame(step);
  }

  highlight(partId) {
    if (this.highlighted === partId) return;
    if (this.highlighted !== null) {
      for (const m of this.partMeshes.get(this.highlighted) || []) m.material = m.userData.baseMaterial;
    }
    this.highlighted = partId ?? null;
    if (this.highlighted !== null) {
      for (const m of this.partMeshes.get(this.highlighted) || []) m.material = this.highlightMaterial;
    }
    this.render();
  }

  setupPicking() {
    const el = this.renderer.domElement;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down = null;
    el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > 4 || !this.modelGroup.children.length || !this.modelGroup.visible) return;
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, this.camera);
      const hit = raycaster.intersectObjects(this.modelGroup.children, false)[0];
      this.onPick(hit ? hit.object.userData.partId : null);
    });
  }
}

function niceStep(raw) {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / p;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p;
}

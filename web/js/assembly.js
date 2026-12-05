/*
 * Montaj: bağlantı ve panel elemanlarının basitleştirilmiş katı tanımları (STEP montajı ve montaj paftası için).
 * Diş, tahrik izi, tırtıl yoktur; baş, gövde, somun ve burç dış hatları doğru ölçüdedir.
 * Çıktı yalnızca sayıdır; katı model cad-worker.js'te replicad ile kurulur.
 *
 * İlkel tipler (eksen yönü dir, başlangıç noktası p, boy h):
 *   cyl  { p, dir, h, r, rIn? }            silindir (rIn: delikli)
 *   cone { p, dir?, h, r0, r1 }            kesik koni: p başlangıç merkezi (r0 yarıçap), p + dir·h bitiş (r1); dir verilmezse
 *                                          düşey (+Z: p alt merkez, r0 alt, r1 üst yarıçap)
 *   hex  { p, dir, h, af, rIn? }           altıgen prizma (eksen X, Y ya da Z boyunca)
 *   box  { min, max }                      kutu (kare somun)
 *   oring { c, L, W, r, cs, plane? }       yüz contası halkası: kesiti cs çaplı daire, orta çizgisi c merkezli, XY düzleminde
 *                                          L × W boyutlu, r radyüslü yuvarlatılmış dikdörtgen (c[2]: tüp merkezinin yüksekliği).
 *                                          plane { axis, n }: duvar düzleminde (port kapağı); halka axis eksenine dik, L duvar
 *                                          boyunca, W düşeyde; tüp merkezi axis ekseninde n (= c[axis])
 */

import { sealRingOf, coverRingsOf } from './oring.js';

const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const UP = [0, 0, 1];
const DOWN = [0, 0, -1];
const COLOR = { steel: '#b9c0c8', brass: '#c9a54a', black: '#2c2e33', nylon: '#ece7da', plastic: '#3b3e44', gray: '#9aa0a6', clear: '#d8eefc', rubber: '#1d1e21', gold: '#e2b858', silicone: '#b4472f' };

/**
 * Patlatılmış montaj görünüşünde parçanın düşey kaydırması (montaj paftası ve cad-worker explodedAssembly aynı değeri
 * kullanır): kapak ve kapak elemanları e yukarı, DIN klipsi max(15; 0,9 e) aşağı, O-ring gövdeyle kapağın ortasına (e/2),
 * gövde ve gövde elemanları yerinde. Montaj STEP'i patlatılmaz.
 */
export function assemblyLift(part, explode) {
  if (part === 'lid') return explode;
  if (part === 'clip') return -Math.max(15, explode * 0.9);
  if (part === 'seal') return explode / 2;
  return 0;
}

/** Duvarın dış normali (port kapağı yüzü) */
const FACE_N = { '+X': [1, 0, 0], '-X': [-1, 0, 0], '+Y': [0, 1, 0], '-Y': [0, -1, 0] };
const COVER_MOVE = { cover: 1, coverSeal: 0.5, coverFix: 1.6 };

/**
 * Patlatılmış montaj kaydırması [dx, dy, dz] (montaj paftası ve cad-worker explodedAssembly aynı değeri kullanır): port kapağı
 * duvarın dış normali (face) boyunca e, kapak O-ring'i e/2 (duvarla kapağın arasında), kapak vidaları ve pulları 1,6e (kapağın
 * dışında); öteki parçalar düşey (assemblyLift).
 */
export function assemblyMove(part, explode, face) {
  const n = FACE_N[face];
  const k = COVER_MOVE[part];
  if (n && k !== undefined) return n.map((v) => (v ? v * k * explode : 0));
  return [0, 0, assemblyLift(part, explode)];
}
const finishColor = (f) => ({ brass: COLOR.brass, black: COLOR.black, nylon: COLOR.nylon }[f] || COLOR.steel);
const fmt = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
/**
 * Pul iç yarıçapı. Kombi vidanın takılı pulu (ISO 10673, d1 < d: vida pulun altında inceltilmiş gövdeyle taşınır) montajda
 * tam çaplı gövde silindiriyle çakışmasın diye gövde çapına açılır; ayrı pulda d1.
 */
export const washerBore = (w, d) => (w.captive ? Math.max(w.d1, d || 0) : w.d1) / 2;

/** Vida: başın oturduğu nokta (x, y, z) ve shank yönü; havşa başta baş deliğin içindedir */
function screwPrims(s, z, down = true) {
  const dir = down ? DOWN : UP;
  const L = s.length || 0;
  const k = s.head_h || 0.6 * s.d;
  const dk = s.head_d_actual || s.head_d || 1.8 * s.d;
  const p0 = [s.x, s.y, z];
  if (s.head === 'countersunk') {
    // Baş z−k … z (yukarıda geniş), gövde z−L … z−k; ters vidada simetrik
    const headBase = down ? z - k : z;
    const prims = [
      down ? { k: 'cone', p: [s.x, s.y, headBase], h: k, r0: s.d / 2, r1: dk / 2 } : { k: 'cone', p: [s.x, s.y, headBase], h: k, r0: dk / 2, r1: s.d / 2 },
      { k: 'cyl', p: add3(p0, dir, k), dir, h: Math.max(L - k, 0.1), r: s.d / 2 },
    ];
    // Bombeli havşa (ISO 7047 / ISO 7051): oturma düzleminin dışında f yüksekliğinde bombe (kesik koniyle yaklaşık)
    const f = s.head_f || 0;
    if (f > 0) {
      prims.push(down ? { k: 'cone', p: [s.x, s.y, z], h: f, r0: dk / 2, r1: 0.6 * (dk / 2) }
        : { k: 'cone', p: [s.x, s.y, z - f], h: f, r0: 0.6 * (dk / 2), r1: dk / 2 });
    }
    return prims;
  }
  return [
    { k: 'cyl', p: p0, dir: down ? UP : DOWN, h: k, r: dk / 2 },
    { k: 'cyl', p: p0, dir, h: Math.max(L, 0.1), r: s.d / 2 },
  ];
}

const neg = (v) => v.map((x) => (x ? -x : 0));

/** Duvardaki vida (port kapağı): baş dışa (out), gövde içe; p0 başın oturduğu nokta. Havşa başta baş p0'ın içindedir. */
function screwPrimsOut(s, p0, out) {
  const inw = neg(out);
  const L = s.length || 0;
  const k = s.head_h || 0.6 * s.d;
  const dk = s.head_d_actual || s.head_d || 1.8 * s.d;
  if (s.head === 'countersunk') {
    const pk = add3(p0, inw, k);
    const prims = [
      { k: 'cone', p: pk, dir: out, h: k, r0: s.d / 2, r1: dk / 2 },
      { k: 'cyl', p: pk, dir: inw, h: Math.max(L - k, 0.1), r: s.d / 2 },
    ];
    const f = s.head_f || 0;
    if (f > 0) prims.push({ k: 'cone', p: p0, dir: out, h: f, r0: dk / 2, r1: 0.6 * (dk / 2) });
    return prims;
  }
  return [
    { k: 'cyl', p: p0, dir: out, h: k, r: dk / 2 },
    { k: 'cyl', p: p0, dir: inw, h: Math.max(L, 0.1), r: s.d / 2 },
  ];
}

/**
 * Port kapaklarının montaj elemanlarının yerleşimi (3B görünüm ve montaj aynı yerleşimi kullanır), d.geometry.covers sırasıyla:
 * { id, no, face, out (duvarın dış normali), names, oring (seçilen ölçü) | null, ring (oring.js coverRingsOf) | null,
 *   screws: [{ p (başın oturduğu nokta), screw (vida kaydı, d.screws biçiminde), washer: { p, d1, d2, s } | null }],
 *   inserts: [{ p (burcun dış yüzü, oturma düzleminde), id, kind, L, dOut, d2, dIn, P }] }.
 * Sızdırmazlık pulu kapağın dış yüzüne, baş pulun üstüne oturur; havşa başlı vidada pul yoktur, baş kapağın havşasına gömülür
 * (dış yüzle aynı düzlemde). Burç duvarın dış yüzünden içe doğrudur; kılavuzlu gövdede burç yoktur.
 */
export function coverParts(d) {
  const sc = d?.sealing?.covers || [];
  const rings = coverRingsOf(d);
  return (d?.geometry?.covers || []).map((cv, i) => {
    const s = sc.find((c) => c.id === cv.id) || {};
    const fs = s.fastener || {};
    const out = [0, 0, 0];
    out[cv.axis] = cv.dir;
    const at = (a, z, off) => {
      const q = [0, 0, 0];
      q[cv.along] = a;
      q[2] = z;
      q[cv.axis] = cv.seat + cv.dir * off;
      return q;
    };
    const sw = fs.screw || null;
    const w = sw ? fs.washer || null : null;
    const ins = sw && fs.kind === 'insert' && fs.insert ? fs.insert : null;
    return {
      id: cv.id, no: i + 1, face: cv.face, out, names: cv.names, oring: s.oring || null, ring: rings[i],
      screws: sw ? cv.screws.map((q) => ({ p: at(q.a, q.z, cv.T + (w ? w.s : 0)), screw: sw, washer: w ? { p: at(q.a, q.z, cv.T), d1: w.d1, d2: w.d2, s: w.s } : null })) : [],
      inserts: ins ? cv.screws.map((q) => ({ p: at(q.a, q.z, 0), id: ins.id, kind: 'heatset', L: ins.L, dOut: ins.d1, d2: ins.d2, dIn: fs.d, P: sw.P ?? null })) : [],
    };
  });
}

/**
 * d: computeDesign() sonucu, boardTop: PCB üst yüzü
 * Dönüş: [{ name, part: 'base'|'lid'|'clip'|'seal'|'coverSeal'|'coverFix', face?, color, prims }]  (clip: DIN ray klipsiyle
 * birlikte hareket eder; seal: kanaldaki O-ring, patlatmada gövdeyle kapağın arasında; coverSeal ve coverFix: port kapağının
 * O-ring'i ile vidaları ve pulları, face duvarının normali boyunca ayrılır, assemblyMove)
 */
export function assemblyItems(d, boardTop) {
  const items = [];
  if (!d || !d.geometry) return items;
  // O-ring: kanaldaki halka (3B görünümle aynı, oring.js sealRingOf); kordon yedek yolunda katı yok
  const ring = sealRingOf(d);
  if (ring) {
    const o = d.sealing.oring;
    items.push({ name: `O-ring ${fmt(o.id)}x${fmt(o.cs)}${o.material ? ' ' + o.material : ''}`, part: 'seal', color: ring.materialId === 'vmq' ? COLOR.silicone : COLOR.rubber,
      prims: [{ k: 'oring', c: [ring.cx, ring.cy, ring.z], L: ring.L, W: ring.W, r: ring.r, cs: ring.cs }] });
  }
  const zTop = d.geometry.zTop;
  let n = 0;
  for (const s of d.screws || []) {
    if (!s.length) continue;
    const seat = (s.zSeat ?? (s.lid ? zTop : boardTop)) + (s.seat || 0);
    const part = s.lid ? 'lid' : 'base';
    items.push({ name: `${s.code ? s.code + ' ' : ''}${s.size}x${fmt(s.length)} #${++n}`, part, color: finishColor(s.material?.finish), prims: screwPrims(s, seat, true) });
    if (s.washer) {
      const w = s.washer;
      items.push({ name: `${w.code}${w.form ? ' ' + w.form : ''} ${w.size} #${n}`, part, color: finishColor(w.material?.finish),
        prims: [{ k: 'cyl', p: [s.x, s.y, seat - (s.seat || w.s)], dir: UP, h: w.s, r: w.d2 / 2, rIn: washerBore(w, s.d) }] });
    }
  }
  // DIN ray klipsi vidaları (içeriden, tabana oturur) ve klipsteki insertler (klipsle birlikte)
  const dn = d.geometry.din;
  if (dn) {
    const ft = d.z?.floorTop ?? d.geometry.z0 + d.geometry.floor;
    (d.geometry.mountHoles || []).forEach((h, i) => {
      items.push({ name: `${dn.method === "self_tap" ? "Vida 3" : "ISO 7045 M3"}x${fmt(dn.len)} DIN #${i + 1}`, part: 'base', color: COLOR.steel,
        prims: screwPrims({ x: h.x, y: h.y, d: 3, length: dn.len, head_d: 5.6, head_h: 2.4 }, ft, true) });
      if (dn.method === 'insert') {
        items.push({ name: `Insert M3 DIN #${i + 1}`, part: 'clip', color: COLOR.brass,
          prims: [{ k: 'cyl', p: [h.x, h.y, dn.z0 - dn.insertL], dir: UP, h: dn.insertL, r: dn.holeD / 2 + 0.25, rIn: 1.5 }] });
      }
    });
  }
  let m = 0;
  const holders = [...(d.standoffs || []), ...(d.cornerBosses || [])];
  for (const st of holders) {
    const b = st.insert;
    if (!b) continue;
    m++;
    if (b.kind === 'heatset' || b.kind === 'helicoil') {
      items.push({ name: `${b.kind === 'helicoil' ? 'Helicoil' : 'Insert'} ${b.id} #${m}`, part: 'base', color: b.kind === 'helicoil' ? COLOR.steel : COLOR.brass,
        prims: [{ k: 'cyl', p: [st.x, st.y, st.z1 - b.L], dir: UP, h: b.L, r: b.dOut / 2, rIn: b.dIn / 2 }] });
    } else if (b.kind === 'nut') {
      const color = finishColor(b.material?.finish);
      if (b.shape === 'hex') {
        items.push({ name: `${b.id} #${m}`, part: 'base', color, prims: [{ k: 'hex', p: [st.x, st.y, b.zTop - b.m], dir: UP, h: b.m, af: b.s, rIn: b.dIn / 2 }] });
      } else {
        items.push({ name: `${b.id} #${m}`, part: 'base', color, prims: [{ k: 'box', min: [st.x - b.s / 2, st.y - b.s / 2, b.zTop - b.m], max: [st.x + b.s / 2, st.y + b.s / 2, b.zTop] }] });
      }
    } else if (b.kind === 'standoff') {
      const color = finishColor(b.material?.finish);
      const prims = [{ k: 'hex', p: [st.x, st.y, b.zBottom], dir: UP, h: b.L, af: b.sw, rIn: b.dIn / 2 }];
      if (b.ends === 'mf' && b.male) prims.push({ k: 'cyl', p: [st.x, st.y, b.zBottom], dir: DOWN, h: b.male, r: b.dIn / 2 });
      items.push({ name: `Aralayıcı ${b.dIn ? 'M' + fmt(b.dIn) : ''}x${fmt(b.L)} #${m}`, part: 'base', color, prims });
      if (b.bottom?.kind === 'screw' && b.bottom.length) {
        const top = (d.screws || []).find((s) => Math.abs(s.x - st.x) < 1e-6 && Math.abs(s.y - st.y) < 1e-6) || d.screws?.[0];
        // Kombi vidada (ISO 10644) takılı pul alt vidada da vardır: vida pulun altına oturur
        const cw = top?.washer?.captive ? top.washer : null;
        if (top) items.push({ name: `Alt vida ${top.size}x${fmt(b.bottom.length)} #${m}`, part: 'base', color: finishColor(top.material?.finish), prims: screwPrims({ ...top, length: b.bottom.length }, b.zBase - (cw ? cw.s : 0), false) });
        if (cw) items.push({ name: `${cw.code} ${cw.form || ''} ${cw.size} alt #${m}`.replace(/\s+/g, ' '), part: 'base', color: finishColor(cw.material?.finish),
          prims: [{ k: 'cyl', p: [st.x, st.y, b.zBase - cw.s], dir: UP, h: cw.s, r: cw.d2 / 2, rIn: washerBore(cw, top.d) }] });
      } else if (b.bottom?.kind === 'nut') {
        items.push({ name: `${b.bottom.code} somun #${m}`, part: 'base', color: finishColor(b.bottom.material?.finish),
          prims: [{ k: 'hex', p: [st.x, st.y, b.zBase], dir: DOWN, h: b.bottom.m, af: b.bottom.s, rIn: b.dIn / 2 }] });
      }
    }
  }
  // Panel elemanları (görsel tanımlarından): dış yüz noktası + dışa bakan yön
  let k = 0;
  for (const v of d.panel?.visuals || []) {
    const pd = v.pd || {};
    const dir = v.dir;
    const inv = dir.map((x) => -x);
    const t = v.t || 2;
    const a = v.anchor;
    const prims = [];
    let color = COLOR.steel;
    let name = '';
    if (v.kind === 'foot') {
      prims.push({ k: 'cyl', p: a, dir, h: v.h, r: v.d / 2 }); color = COLOR.rubber; name = `Lastik ayak Ø${fmt(v.d)}`;
    } else if (v.kind === 'lightpipe') {
      prims.push({ k: 'cyl', p: a, dir: inv, h: v.L, r: v.d / 2 }); color = COLOR.clear; name = `Işık borusu Ø${fmt(v.d)}x${fmt(v.L)}`;
    } else if (v.kind === 'rf') {
      const af = pd.af || 7.94;
      prims.push({ k: 'cyl', p: add3(a, inv, t + 2), dir, h: t + 2 + (pd.outer || 9), r: 3.175 });
      prims.push({ k: 'hex', p: a, dir, h: 2.4, af, rIn: 3.2 });
      prims.push({ k: 'hex', p: add3(a, inv, t), dir: inv, h: 2, af });
      color = COLOR.gold; name = 'SMA panel konnektörü';
    } else if (v.kind === 'gland' || v.kind === 'vent') {
      const dd = pd.size && /^M\d+/.test(pd.size) ? Number(pd.size.slice(1)) : 12;
      const af = pd.af || dd * 1.2;
      const hexH = Math.min(4, (pd.outer || dd) * 0.3);
      prims.push({ k: 'hex', p: a, dir, h: hexH, af });
      prims.push({ k: 'cyl', p: add3(a, dir, hexH), dir, h: Math.max((pd.outer || dd) - hexH, 1), r: (v.kind === 'vent' ? (pd.eo || af + 3) : af * 1.1) / 2 });
      prims.push({ k: 'cyl', p: a, dir: inv, h: t + (pd.inner || 7) - 0.5, r: dd / 2 });
      prims.push({ k: 'hex', p: add3(a, inv, t), dir: inv, h: Math.max(3, dd * 0.28), af, rIn: dd / 2 });
      color = v.kind === 'vent' ? COLOR.gray : COLOR.plastic;
      name = v.kind === 'vent' ? 'Basınç dengeleme M12' : `Kablo rakoru ${pd.size || ''}`;
    } else {
      const r = Math.max(0.5, (pd.holeD || 6) / 2 - 0.15);
      prims.push({ k: 'cyl', p: add3(a, inv, t + (pd.inner || 8)), dir, h: t + (pd.inner || 8) + (pd.outer || 8), r });
      if (pd.af) prims.push({ k: 'hex', p: a, dir, h: Math.min(3, (pd.outer || 8) * 0.4), af: pd.af, rIn: r });
      name = 'Özel panel elemanı';
    }
    items.push({ name: `${name} #${++k}`, part: v.part, color, prims });
  }
  // Port kapakları: O-ring'i (kanalda, duvar düzleminde), vidaları ve sızdırmazlık pulları (yatay); burçlar gövdede
  for (const c of coverParts(d)) {
    const tag = `port kapağı ${c.no}`;
    if (c.ring) {
      const o = c.oring;
      items.push({ name: `Port kapağı ${c.no} O-ring ${fmt(o.id)}x${fmt(o.cs)}${o.material ? ' ' + o.material : ''}`, part: 'coverSeal', face: c.face,
        color: c.ring.materialId === 'vmq' ? COLOR.silicone : COLOR.rubber,
        prims: [{ k: 'oring', c: [c.ring.cx, c.ring.cy, c.ring.z], L: c.ring.L, W: c.ring.W, r: c.ring.r, cs: c.ring.cs, plane: { ...c.ring.plane } }] });
    }
    c.screws.forEach((q, j) => {
      const s = q.screw;
      items.push({ name: `${s.code ? s.code + ' ' : ''}${s.size}x${fmt(s.length)} ${tag} #${j + 1}`, part: 'coverFix', face: c.face,
        color: finishColor(s.material?.finish), prims: screwPrimsOut(s, q.p, c.out) });
      if (q.washer) {
        const w = q.washer;
        items.push({ name: `Sızdırmazlık pulu ${s.size} ${tag} #${j + 1}`, part: 'coverFix', face: c.face, color: COLOR.rubber,
          prims: [{ k: 'cyl', p: w.p, dir: c.out, h: w.s, r: w.d2 / 2, rIn: w.d1 / 2 }] });
      }
    });
    c.inserts.forEach((b, j) => {
      items.push({ name: `Insert ${b.id} ${tag} #${j + 1}`, part: 'base', face: c.face, color: COLOR.brass,
        prims: [{ k: 'cyl', p: b.p, dir: neg(c.out), h: b.L, r: b.dOut / 2, rIn: b.dIn / 2 }] });
    });
  }
  return items;
}

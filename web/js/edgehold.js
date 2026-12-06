/*
 * Kart kenarı tutucu: montaj deliği olmayan (ya da ek tutma istenen) kartlar için kenardan tutma.
 * - Alt destek: tabana ve yan duvara bağlı blok; kartı kenar bandından (≈2 mm) alttan taşır.
 * - Üst baskı: kapaktan inen dil; kapak kapanınca kartı kenar bandından üstten sıkıştırır.
 * Yanal konum kavite duvarlarıyla (PCB–duvar boşluğu kadar). Yerler, kenar bandında altında / üstünde bileşen
 * olmayan noktalar arasından köşelere yayılacak şekilde (en uzak nokta seçimi) otomatik bulunur.
 * Kartın dengeli tutulması (V2.14, holdSpread / holdSpreadCheck): kullanılan delikler ve kenar destekleri birlikte
 * sınanır (FAS-HOLE-SPREAD); delikli kartta kenar tutucu vidalara ek alt destek koyar.
 * computeDesign() içinden çağrılır; yalnızca sayı üretir.
 */

const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const f = (v) => nf.format(Math.round(v * 100) / 100);
const GAP = 0.3; // mm: tutucu ile bileşen arası en az boşluk
const LEN = 4; // mm: tutucu boyu (kenar boyunca)
const LEN_MIN = 3;
const OVERLAPS = [2, 1.5, 1.2]; // mm: kartın kenarından içeri bindirme (önce geniş)
const COUNT = 4;

const hit = (a, b, g = GAP) => a.min[0] < b.max[0] + g && a.max[0] > b.min[0] - g &&
  a.min[1] < b.max[1] + g && a.max[1] > b.min[1] - g && a.min[2] < b.max[2] + g && a.max[2] > b.min[2] - g;
const cyl = (x, y, d, z0, z1) => ({ min: [x - d / 2, y - d / 2, z0], max: [x + d / 2, y + d / 2, z1] });

// Kartın dengeli tutulması (V2.14, FAS-HOLE-SPREAD): en az üç nokta (MOKO montaj deliği rehberi); yayılım ve en dar genişlik
// eşikleri kaynakta sayısal karşılığı olmayan varsayımdır (V). Yayılım EDGE-SUPPORT'taki ölçünün aynısıdır.
export const HOLD_MIN_POINTS = 3;
export const HOLD_MIN_SPREAD = 0.25; // noktaların sınır kutusu alanı / kartın sınır kutusu alanı (V)
export const HOLD_MIN_WIDTH = 0.25; // dışbükey zarfın en dar genişliği / kartın kısa kenarı (V)
const LINE_LIKE = 0.25; // yalnız metin seçimi: en dar genişlik en uzak iki nokta arasının bu kadarından azsa "tek bir doğru"

/**
 * Tutma noktalarının dağılımı. points: [[x, y], …]; box: kartın sınır kutusu ({min, max}).
 * Dönüş: { n, spread, width, widthRatio, extent } — spread: noktaların sınır kutusu alanı / kartın alanı (iki noktadan azsa 0);
 * width: dışbükey zarfın en dar genişliği (mm; üç noktadan azsa ya da hepsi bir doğru üzerindeyse 0); widthRatio: width / kartın
 * kısa kenarı; extent: en uzak iki nokta arası (mm). Ölçüler kutu farklarıyla alınır, kartın başlangıç noktasına bağlı değildir.
 */
export function holdSpread(points, box) {
  const p = (points || []).filter((q) => Number.isFinite(q?.[0]) && Number.isFinite(q?.[1]));
  const n = p.length;
  const L = box.max[0] - box.min[0];
  const W = box.max[1] - box.min[1];
  let spread = 0;
  if (n >= 2) {
    const xs = p.map((q) => q[0]);
    const ys = p.map((q) => q[1]);
    spread = ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))) / (L * W);
  }
  let extent = 0;
  // En dar genişlik: zarfın her kenarı iki noktadan geçer ve bütün noktalar onun bir yanındadır; genişlik o kenara en uzak nokta
  let width = n >= 3 ? Infinity : 0;
  for (let i = 0; i < n; i++) {
    for (let k = i + 1; k < n; k++) {
      const dx = p[k][0] - p[i][0];
      const dy = p[k][1] - p[i][1];
      const len = Math.hypot(dx, dy);
      extent = Math.max(extent, len);
      if (n < 3 || len < 1e-9) continue;
      let lo = 0;
      let hi = 0;
      for (const q of p) {
        const d = (dx * (q[1] - p[i][1]) - dy * (q[0] - p[i][0])) / len;
        if (d < lo) lo = d;
        if (d > hi) hi = d;
      }
      if (lo < -1e-9 && hi > 1e-9) continue; // noktalar doğrunun iki yanında: zarf kenarı değil
      width = Math.min(width, hi - lo);
    }
  }
  if (!Number.isFinite(width)) width = 0; // bütün noktalar üst üste
  const short = Math.min(L, W);
  return { n, spread, width, widthRatio: short > 0 ? width / short : 0, extent };
}

/**
 * FAS-HOLE-SPREAD bulgusu (V2.14): kart en az üç noktadan, tek bir doğru üzerinde olmadan ve karta yayılarak tutulmalı.
 * holes: kullanılan montaj delikleri [{x, y}]; pads: hesaba katılan kenar destekleri [{min, max}] (kenar tutucu kapalıysa boş);
 * box: kartın sınır kutusu; edgeActive: kenar tutucu açık mı (açıksa düzeltme önerilmez).
 * Dönüş: { level: 'ok'|'warn', text, fix, rule, measured, limit, op, unit } (design.js addC biçimi).
 */
export function holdSpreadCheck({ holes, pads = [], box, edgeActive = false }) {
  const pts = [...holes.map((h) => [h.x, h.y]), ...pads.map((q) => [(q.min[0] + q.max[0]) / 2, (q.min[1] + q.max[1]) / 2])];
  const r = holdSpread(pts, box);
  const r2 = (v) => Math.round(v * 100) / 100;
  const rule = 'FAS-HOLE-SPREAD';
  const what = `${holes.length} montaj deliği${pads.length ? ` ve ${pads.length} kenar desteği` : ''}`;
  const fix = edgeActive ? null : { key: 'edgeHold', value: 'on', label: 'Kart kenarı tutucu' };
  const tail = edgeActive ? ' Başka bir montaj deliği de kullanılmalı.' : ' Kart kenarı tutucu karta ek alt destek koyar.';
  if (r.n < HOLD_MIN_POINTS) {
    const how = r.n <= 1 ? 'bu nokta çevresinde dönüp eğilebilir' : 'iki noktayı birleştiren eksen çevresinde eğilebilir';
    return { level: 'warn', text: `Kart yalnız ${r.n} noktadan tutuluyor (${what}); en az ${HOLD_MIN_POINTS} nokta gerekir, kart ${how}.${tail}`,
      fix, rule, measured: r.n, limit: HOLD_MIN_POINTS, op: '>=', unit: 'adet' };
  }
  const spreadOk = r.spread >= HOLD_MIN_SPREAD;
  const widthOk = r.widthRatio >= HOLD_MIN_WIDTH;
  const widthText = `en dar genişlik ${f(r.width)} mm, kısa kenara oranı ${f(r.widthRatio)}; en az ${f(HOLD_MIN_WIDTH)}`;
  if (spreadOk && widthOk) {
    return { level: 'ok', text: `Kart ${r.n} noktadan dengeli tutuluyor (${what}): yayılım ${f(r.spread)}, en dar genişlik ${f(r.width)} mm (kısa kenara oranı ${f(r.widthRatio)}).`,
      fix: null, rule, measured: r2(r.spread), limit: HOLD_MIN_SPREAD, op: '>=', unit: '' };
  }
  if (r.width < LINE_LIKE * r.extent) {
    return { level: 'warn', text: `Kartı tutan ${r.n} nokta (${what}) neredeyse tek bir doğru üzerinde (${widthText}): kart bu doğru çevresinde eğilebilir.${tail}`,
      fix, rule, measured: r2(r.widthRatio), limit: HOLD_MIN_WIDTH, op: '>=', unit: '' };
  }
  const m = spreadOk ? { v: r.widthRatio, lim: HOLD_MIN_WIDTH, t: widthText } : { v: r.spread, lim: HOLD_MIN_SPREAD, t: `yayılım ${f(r.spread)}; en az ${f(HOLD_MIN_SPREAD)}` };
  return { level: 'warn', text: `Kartı tutan ${r.n} nokta (${what}) kartın bir bölgesinde toplanmış (${m.t}): kartın boşta kalan kısmı eğilir ve titreşimde yorulur.${tail}`,
    fix, rule, measured: r2(m.v), limit: m.lim, op: '>=', unit: '' };
}

/**
 * ctx: { mode: 'auto'|'on'|'off', hasHoles, b (board: box, top, bottom), cav, floorTop, cavTop, rIn, fit, clr,
 *        obstacles (bileşen kutuları {box,name}), standoffs, cornerBosses, cornerReach (köşe boss'u–duvar radyüsünün kavite
 *        köşesinden duvar boyunca uzandığı mesafe, mm), lidTubes, lidHoles, floorHoles, lidItems, rules }
 * Dönüş: { active, pads: [{min,max,edge}], pressers: [{min,max,edge}], checks, info }
 */
export function planEdgeHold(ctx) {
  const mode = ctx.mode || 'auto';
  const active = mode === 'on' || (mode === 'auto' && !ctx.hasHoles);
  const out = { active, pads: [], pressers: [], checks: [], info: null };
  if (!active) return out;
  // Kontrol kaydı: { level, text, fix, rule, measured?, limit?, op?, unit? } — rule: dfm/catalog.js kimliği (EDGE-*)
  const add = (level, text, fix = null, rule = 'EDGE-SUPPORT', meta = null) => out.checks.push({ level, text, fix, rule, ...(meta || {}) });
  const { b, cav, floorTop, cavTop, rIn, fit } = ctx;
  const pb = b.box;

  // Engeller: kartın altındaki (destek için) ve üstündeki (baskı için) her şey
  const below = [];
  const above = [];
  for (const o of ctx.obstacles || []) {
    if (o.box.min[2] < b.bottom - 0.01) below.push(o);
    if (o.box.max[2] > b.top + 0.01) above.push(o);
  }
  for (const s of ctx.standoffs || []) below.push({ box: cyl(s.x, s.y, s.insert?.kind === 'standoff' ? s.insert.sw * 1.155 : s.od, s.z0, b.bottom), name: 'standoff' });
  for (const c of ctx.cornerBosses || []) {
    if (c.edge && c.block) {
      // Kenar boss'u (V2.11): silindir + duvara uzanan blok, işlemsiz (içbükey radyüs yok)
      const r = c.od / 2;
      const bx = { min: [Math.min(c.block.min[0], c.x - r), Math.min(c.block.min[1], c.y - r), c.z0], max: [Math.max(c.block.max[0], c.x + r), Math.max(c.block.max[1], c.y + r), c.z1] };
      below.push({ box: bx, name: 'kenar boss' });
      above.push({ box: bx, name: 'kenar boss' });
      continue;
    }
    // Boss + duvar köşesi + boss–duvar içbükey radyüsü (GEO-CORNER-CONCAVE): radyüs duvar boyunca kavite köşesinden
    // cornerReach kadar uzanır (design.js; kapak dili ucuyla aynı bağıntı). Kutu köşeden iki duvar boyunca bu kadar büyür.
    const [wx, wy] = c.wall;
    const mx = Math.sign(c.x - wx) || 1;
    const my = Math.sign(c.y - wy) || 1;
    const ex = Math.max(Math.abs(c.x - wx) + c.od / 2, ctx.cornerReach || 0);
    const ey = Math.max(Math.abs(c.y - wy) + c.od / 2, ctx.cornerReach || 0);
    const bx = { min: [Math.min(wx, wx + mx * ex), Math.min(wy, wy + my * ey), c.z0], max: [Math.max(wx, wx + mx * ex), Math.max(wy, wy + my * ey), c.z1] };
    below.push({ box: bx, name: 'köşe boss' });
    above.push({ box: bx, name: 'köşe boss' });
  }
  for (const h of ctx.floorHoles || []) below.push({ box: cyl(h.x, h.y, h.d + 6, floorTop, b.bottom), name: 'taban montaj vidası' });
  for (const t of ctx.lidTubes || []) above.push({ box: cyl(t.x, t.y, t.od, t.z0, cavTop), name: 'kapak borusu' });
  for (const h of ctx.lidHoles || []) if (h.pad) above.push({ box: cyl(h.x, h.y, h.pad.od, cavTop - h.pad.h, cavTop), name: 'köşe vidası yastığı' });
  for (const it of ctx.lidItems || []) above.push(it);

  // Aday yerler: dört kenar boyunca 1 mm adımla
  const cands = { pad: [], presser: [] };
  const edges = [['-X', 0, -1], ['+X', 0, 1], ['-Y', 1, -1], ['+Y', 1, 1]];
  for (const [edge, axis, dir] of edges) {
    const along = 1 - axis;
    const pcbEdge = dir < 0 ? pb.min[axis] : pb.max[axis];
    const wallIn = dir < 0 ? cav.min[axis] : cav.max[axis];
    const lo = Math.max(pb.min[along], cav.min[along] + rIn) + LEN / 2 + 0.3;
    const hi = Math.min(pb.max[along], cav.max[along] - rIn) - LEN / 2 - 0.3;
    for (let a = lo; a <= hi + 1e-9; a += 1) {
      for (const kind of ['pad', 'presser']) {
        for (const ov of OVERLAPS) {
          const inner = pcbEdge - dir * ov; // kartın içine bindirme
          const outerEdge = kind === 'pad' ? wallIn + dir * 0.3 : wallIn - dir * fit; // destek duvara gömülür, baskı duvara değmez
          const min = [0, 0, 0];
          const max = [0, 0, 0];
          min[axis] = Math.min(inner, outerEdge); max[axis] = Math.max(inner, outerEdge);
          min[along] = a - LEN / 2; max[along] = a + LEN / 2;
          if (kind === 'pad') { min[2] = floorTop - 0.3; max[2] = b.bottom; } else { min[2] = b.top; max[2] = cavTop + 0.3; }
          const box = { min, max };
          const list = kind === 'pad' ? below : above;
          if (list.some((o) => hit(box, o.box))) continue;
          cands[kind].push({ edge, axis, dir, a, ov, box, p: [kind === 'pad' ? 0 : 0, 0], c: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2] });
          break;
        }
      }
    }
  }

  // En uzak nokta seçimi: önce kavite köşesine en yakın aday, sonra seçilenlerden en uzak olan
  const pick = (list) => {
    if (!list.length) return [];
    const chosen = [];
    const corner = [cav.min[0], cav.min[1]];
    chosen.push(list.reduce((m, c) => (Math.hypot(c.c[0] - corner[0], c.c[1] - corner[1]) < Math.hypot(m.c[0] - corner[0], m.c[1] - corner[1]) ? c : m)));
    while (chosen.length < COUNT) {
      let best = null;
      let bestD = 0;
      for (const c of list) {
        const d = Math.min(...chosen.map((q) => Math.hypot(q.c[0] - c.c[0], q.c[1] - c.c[1])));
        if (d > bestD) { bestD = d; best = c; }
      }
      if (!best || bestD < LEN + 2) break;
      chosen.push(best);
    }
    return chosen;
  };
  const pads = pick(cands.pad);
  const pressers = pick(cands.presser);
  out.pads = pads.map((c) => ({ min: c.box.min, max: c.box.max, edge: c.edge }));
  out.pressers = pressers.map((c) => ({ min: c.box.min, max: c.box.max, edge: c.edge }));

  // Destekler kartı en az üç noktadan ve geniş bir alana yayılarak taşımalı
  const spread = (list) => (list.length < 3 ? 0 : holdSpread(list.map((c) => c.c), pb).spread);
  const why = ctx.hasHoles ? '' : 'Kartta montaj deliği yok: ';
  out.info = { pads: pads.length, pressers: pressers.length, clr: ctx.clr, overlap: pads[0]?.ov ?? pressers[0]?.ov ?? null };
  if (ctx.hasHoles) {
    // V2.14: vidalar da kartı taşır; destek sayısı ve dağılımı vidalarla birlikte FAS-HOLE-SPREAD'de sınanır (design.js)
    if (!pads.length) {
      add('warn', 'Kart kenarı tutucu açık ama kartın kenar bandının (≈2 mm) altında destek için boş yer yok; kart yalnız vidalarla tutuluyor.',
        null, 'EDGE-SUPPORT', { measured: 0, limit: 1, op: '>=', unit: 'adet' });
    } else {
      add('ok', `Kart vidalara ek olarak ${pads.length} alt destekle kenarından taşınıyor (tabana ve duvara bağlı, kart kenarından ${f(pads[0].ov)} mm içeri); vida ve desteklerin dağılımı birlikte sınanır.`,
        null, 'EDGE-SUPPORT', { measured: pads.length, unit: 'adet' });
    }
  } else if (pads.length < 3) {
    add('error', `${why}kartı kenarından alttan taşıyacak yer bulunamadı (${pads.length} destek; en az 3 gerekir). Kartın kenar bandının (≈2 mm) altında bileşen/pin var; PCB altı yükseklik ya da kart–duvar boşluğu değiştirilmeli ya da kart pin başlıklarından dişi soket/aralayıcıyla tutulmalı.`,
      null, 'EDGE-SUPPORT', { measured: pads.length, limit: 3, op: '>=', unit: 'adet' });
  } else {
    const sp = spread(pads);
    add(sp < 0.25 ? 'warn' : 'ok', `${why}kart ${pads.length} alt destekle kenarından taşınıyor (tabana ve duvara bağlı, kart kenarından ${f(pads[0].ov)} mm içeri)${sp < 0.25 ? '; destekler bir bölgede toplanmış, kart eğilebilir' : ''}.`,
      null, 'EDGE-SUPPORT', { measured: Math.round(sp * 100) / 100, limit: 0.25, op: '>=', unit: '' });
  }
  if (!pressers.length && ctx.hasHoles) {
    add('info', 'Kapak baskısı için kenarda boş yer yok; kartı vidalar sıkıştırır.', null, 'EDGE-PRESSER');
  } else if (!pressers.length) {
    add('warn', 'Kartı üstten tutacak kapak baskısı için kenarda boş yer yok: kart desteklere oturur ama kapak kapanınca sıkışmaz. Desteklere çift taraflı köpük bant ya da kartın üstüne yumuşak ped önerilir.', null, 'EDGE-PRESSER');
  } else {
    add(pressers.length < 3 ? 'info' : 'ok', `${pressers.length} kapak baskısı kartı kenarından üstten sıkıştırır (kapak kapanınca temas; titreşimli ortamda baskı altına 0,5–1 mm silikon/EVA ped önerilir).`, null, 'EDGE-PRESSER',
      { measured: pressers.length, limit: 3, op: '>=', unit: 'adet', part: 'lid' });
  }
  add('info', `Kart yanal olarak kavite duvarlarıyla konumlanır (her yanda ${f(ctx.clr)} mm boşluk); daha sıkı konum için PCB–duvar boşluğu azaltılabilir.`, null, 'EDGE-LATERAL');
  if (ctx.rules?.process === 'cnc') add('info', 'CNC: alt destekler cep tabanında duvara bağlı adacıklar olarak işlenir; baskı dilleri kapağın iç yüzünden.', null, 'EDGE-CNC');
  return out;
}

/*
 * Malzemeye göre varsayılan görünüm (yalnızca görsel; three.js'siz, saf). Tablo: web/rules/appearance.json.
 * Kural setinin kimliğiyle (fdm/petg) kayıt bulunur; yüzey kayıtta yoksa sürecin varsayılanı alınır. FDM katman izinin ölçeği
 * kural setindeki katman yüksekliğidir (process_params.layer_height).
 */

export const SURFACES = ['layers', 'plain', 'brushed', 'texture'];

/** Kural setinin görünümü: { id, color, roughness, metalness, opacity, surface, scale } ya da tablo/kayıt yoksa null */
export function appearanceFor(table, rules) {
  if (!table?.materials || !rules?.id) return null;
  const m = table.materials[rules.id];
  if (!m) return null;
  const surface = m.surface || table.processes?.[rules.process] || 'plain';
  const def = table.surfaces?.[surface] || {};
  const lh = rules.process_params?.layer_height;
  const scale = surface === 'layers' && lh > 0 ? lh : def.scale ?? null;
  return { id: rules.id, color: m.color, roughness: m.roughness, metalness: m.metalness ?? 0, opacity: m.opacity ?? 1, surface, scale };
}

/** Tablo denetimi: kural listesindeki (index.json) her süreç/malzeme için geçerli kayıt; bulunan sorunlar (boşsa geçerli) */
export function checkAppearanceTable(table, index) {
  const problems = [];
  const unit = (v) => typeof v === 'number' && v >= 0 && v <= 1;
  for (const p of index?.processes || []) {
    const ps = table?.processes?.[p.id];
    if (!SURFACES.includes(ps)) problems.push(`${p.id}: süreç yüzeyi geçersiz (${ps})`);
    for (const mat of p.materials || []) {
      const key = `${p.id}/${mat.id}`;
      const m = table?.materials?.[key];
      if (!m) { problems.push(`${key}: görünüm kaydı yok`); continue; }
      if (!/^#[0-9a-f]{6}$/i.test(m.color || '')) problems.push(`${key}: renk #rrggbb değil (${m.color})`);
      for (const f of ['roughness', 'metalness', 'opacity']) if (m[f] !== undefined && !unit(m[f])) problems.push(`${key}: ${f} 0–1 dışında (${m[f]})`);
      if (m.roughness === undefined) problems.push(`${key}: roughness yok`);
      if (m.surface !== undefined && !SURFACES.includes(m.surface)) problems.push(`${key}: yüzey geçersiz (${m.surface})`);
    }
  }
  for (const s of ['layers', 'brushed', 'texture']) if (!(table?.surfaces?.[s]?.scale > 0)) problems.push(`yüzey ölçeği yok: ${s}`);
  return problems;
}

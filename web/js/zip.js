// Sıkıştırmasız ZIP yazıcı (yalnız "store", yöntem 0): birden çok STL'yi tek dosyada indirmek için.
// Biçim: PKWARE APPNOTE.TXT 6.3.10 — yerel dosya başlığı (4.3.7), merkez dizin (4.3.12), merkez dizin sonu (4.3.16);
// adlar UTF-8 (genel amaçlı bayrağın 11. biti, Ek D). ZIP64 yok: 65 535 dosya ya da 4 GiB aşılırsa hata atılır.

let TABLE = null;
/** CRC-32 tablosu (IEEE 802.3, ters polinom 0xEDB88320); ilk kullanımda bir kez kurulur */
function crcTable() {
  if (TABLE) return TABLE;
  TABLE = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    TABLE[n] = c >>> 0;
  }
  return TABLE;
}

/** Baytların CRC-32 değeri (işaretsiz) */
export function crc32(bytes) {
  const t = crcTable();
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** MS-DOS saat ve tarihi (yerel saat; saniye 2'lik adımla). 1980 öncesi 1980-01-01 00:00 yazılır. */
function dosDateTime(when) {
  const d = when instanceof Date && !Number.isNaN(when.getTime()) ? when : new Date();
  const y = d.getFullYear();
  if (y < 1980) return { time: 0, date: (1 << 5) | 1 };
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    date: ((Math.min(y, 2107) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

const MAX_U16 = 0xffff;
const MAX_U32 = 0xffffffff;
// APPNOTE 4.4.3: gereken sürüm, kullanılan en yüksek özelliğin sürümüdür; store için 1.0 (UTF-8 ad bayrağının sürümü yok).
// 4.4.2: yapan = üst bayt 0 (MS-DOS öznitelikleri; dış öznitelik 0), alt bayt bu belgenin sürümü (6.3, UTF-8 ad bayrağı).
const VERSION_NEEDED = 10;
const VERSION_MADE_BY = 63;
const UTF8_FLAG = 0x0800;

/**
 * Dosyaları sıkıştırmadan tek ZIP'te toplar: sırasıyla yerel başlıklar ve veri, merkez dizin, dizin sonu kaydı.
 * files: [{ name, data: Uint8Array | ArrayBuffer }]; date: dosyaların değişiklik zamanı. Ek alan ve yorum yazılmaz.
 */
export function zipStore(files, date) {
  const list = files || [];
  if (list.length > MAX_U16) throw new Error(`ZIP: en çok ${MAX_U16} dosya yazılabilir (ZIP64 yok).`);
  const enc = new TextEncoder();
  const entries = list.map((f) => {
    const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
    const name = enc.encode(String(f.name));
    if (name.length > MAX_U16) throw new Error('ZIP: dosya adı çok uzun.');
    return { name, data };
  });
  let localSize = 0;
  let cdSize = 0;
  for (const e of entries) {
    localSize += 30 + e.name.length + e.data.length;
    cdSize += 46 + e.name.length;
  }
  if (localSize + cdSize > MAX_U32) throw new Error('ZIP: 4 GiB sınırı aşıldı (ZIP64 yok).');
  for (const e of entries) e.crc = crc32(e.data);

  const { time, date: day } = dosDateTime(date);
  const out = new Uint8Array(localSize + cdSize + 22);
  const dv = new DataView(out.buffer);
  const offsets = [];
  let p = 0;
  for (const e of entries) {
    offsets.push(p);
    dv.setUint32(p, 0x04034b50, true); // yerel dosya başlığı imzası
    dv.setUint16(p + 4, VERSION_NEEDED, true);
    dv.setUint16(p + 6, UTF8_FLAG, true);
    dv.setUint16(p + 8, 0, true); // yöntem 0: store
    dv.setUint16(p + 10, time, true);
    dv.setUint16(p + 12, day, true);
    dv.setUint32(p + 14, e.crc, true);
    dv.setUint32(p + 18, e.data.length, true); // sıkıştırılmış boy
    dv.setUint32(p + 22, e.data.length, true); // sıkıştırılmamış boy
    dv.setUint16(p + 26, e.name.length, true);
    dv.setUint16(p + 28, 0, true); // ek alan yok
    out.set(e.name, p + 30);
    out.set(e.data, p + 30 + e.name.length);
    p += 30 + e.name.length + e.data.length;
  }
  const cdOff = p;
  entries.forEach((e, i) => {
    dv.setUint32(p, 0x02014b50, true); // merkez dizin kaydı imzası
    dv.setUint16(p + 4, VERSION_MADE_BY, true);
    dv.setUint16(p + 6, VERSION_NEEDED, true);
    dv.setUint16(p + 8, UTF8_FLAG, true);
    dv.setUint16(p + 10, 0, true);
    dv.setUint16(p + 12, time, true);
    dv.setUint16(p + 14, day, true);
    dv.setUint32(p + 16, e.crc, true);
    dv.setUint32(p + 20, e.data.length, true);
    dv.setUint32(p + 24, e.data.length, true);
    dv.setUint16(p + 28, e.name.length, true);
    // 30: ek alan, 32: yorum, 34: disk, 36: iç öznitelik, 38: dış öznitelik — hepsi 0
    dv.setUint32(p + 42, offsets[i], true);
    out.set(e.name, p + 46);
    p += 46 + e.name.length;
  });
  dv.setUint32(p, 0x06054b50, true); // merkez dizin sonu imzası; 4 ve 6: disk numaraları 0
  dv.setUint16(p + 8, entries.length, true);
  dv.setUint16(p + 10, entries.length, true);
  dv.setUint32(p + 12, p - cdOff, true);
  dv.setUint32(p + 16, cdOff, true);
  // 20: yorum uzunluğu 0
  return out;
}

/** Dosya adı kökü: \ / : * ? " < > | ve denetim karakterleri _ olur; baştaki ve sondaki boşluk ve nokta atılır; boşsa 'ikra' */
export function safeStem(name) {
  const s = String(name ?? '')
    .replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, '_')
    .replace(/^[\s.]+|[\s.]+$/g, '');
  return s || 'ikra';
}

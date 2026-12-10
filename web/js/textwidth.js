/**
 * Çizim yazısının genişliği (V2.20): DejaVu Sans 2.37.3 ilerleme genişlikleri, 1000 birim/em. PDF'i jsPDF bu yazıyla ve kerning
 * uygulamadan yazar: paftada tablo hücresi ve not kaydırma, çerçeve ve antet taşma denetimi bu ölçüyle yapılır.
 * Kaynak: dejavu-fonts-ttf 2.37.3 (drawing.js FONT_REG_URL ve FONT_BOLD_URL ile aynı dosyalar), karakter karakter ölçülmüştür.
 * Tabloda olmayan karakter için yazının rakam genişliği (normal 636, kalın 696) kullanılır.
 */

// Kod noktası aralıkları: REG ve BOLD dizileri bu aralıkları sırayla kaplar (ASCII, Latin-1 ve Latin Genişletilmiş-A: Türkçe harfler)
const RANGES = [[32, 126], [160, 383]];
const REG = '318,401,460,838,636,950,780,275,390,390,500,838,318,361,318,337,636,636,636,636,636,636,636,636,636,636,337,337,838,838,838,531,1000,684,686,698,770,632,575,775,752,295,295,656,557,863,748,787,603,787,695,635,611,732,684,989,685,611,685,390,337,390,838,500,500,613,635,550,635,615,352,635,634,278,278,579,278,974,634,612,635,635,411,521,392,634,592,818,592,592,525,636,337,636,838,318,401,636,636,636,636,337,500,500,1000,471,612,838,0,1000,500,500,838,401,401,500,636,636,318,500,401,471,612,969,969,969,531,684,684,684,684,684,684,974,698,632,632,632,632,295,295,295,295,775,748,787,787,787,787,787,838,787,732,732,732,732,611,605,630,613,613,613,613,613,613,982,550,615,615,615,615,278,278,278,278,612,634,612,612,612,612,612,838,612,634,634,634,634,592,635,592,684,613,684,613,684,613,698,550,698,550,698,550,698,550,770,635,775,635,632,615,632,615,632,615,632,615,632,615,775,635,775,635,775,635,775,635,752,634,916,695,295,278,295,278,295,278,295,278,295,278,590,556,295,278,656,579,579,557,278,557,278,557,375,557,342,562,284,748,634,748,634,748,634,813,748,634,787,612,787,612,787,612,1070,1023,695,411,695,411,695,411,635,521,635,521,635,521,635,521,611,392,611,392,611,392,732,634,732,634,732,634,732,634,732,634,732,634,989,818,611,592,611,685,525,685,525,685,525,352';
const BOLD = '348,456,521,838,696,1002,872,306,457,457,523,838,380,415,380,365,696,696,696,696,696,696,696,696,696,696,400,400,838,838,838,580,1000,774,762,734,830,683,683,821,837,372,372,775,637,995,837,850,733,850,770,720,682,812,774,1103,771,724,725,457,365,457,838,500,500,675,716,593,716,678,435,716,712,343,343,665,343,1042,712,687,716,716,493,595,478,712,652,924,645,652,582,712,365,712,838,348,456,696,696,636,696,365,500,500,1000,564,646,838,0,1000,500,500,838,438,438,500,736,636,380,500,438,564,646,1035,1035,1035,580,774,774,774,774,774,774,1085,734,683,683,683,683,372,372,372,372,838,837,850,850,850,850,850,838,850,812,812,812,812,724,738,719,675,675,675,675,675,675,1048,593,678,678,678,678,343,343,343,343,687,712,687,687,687,687,687,838,687,712,712,712,712,652,716,652,774,675,774,675,774,675,734,593,734,593,734,593,734,593,830,716,838,716,683,678,683,678,683,678,683,678,683,678,821,716,821,716,821,716,821,716,837,712,974,790,372,343,372,343,372,343,372,343,372,343,744,686,372,343,775,665,665,637,343,637,343,637,479,637,557,642,371,837,712,837,712,837,712,983,837,712,850,687,850,687,850,687,1167,1094,770,493,770,493,770,493,720,595,720,595,720,595,720,595,682,478,682,478,682,478,812,712,812,712,812,712,812,712,812,712,812,712,1103,924,724,652,724,725,582,725,582,725,582,435';
// Tipografik işaretler ve semboller (tire, üç nokta, eksi, çarpı, ±, ≤, ≥, ok, Yunan harfleri…)
const SYM_REG = {"‐":361,"–":500,"—":1000,"‘":318,"’":318,"‚":318,"“":518,"”":518,"„":518,"•":590,"…":1000,"‰":1342,"′":227,"″":374,"‹":400,"›":400,"€":636,"−":838,"×":838,"÷":838,"±":838,"≤":838,"≥":838,"≈":838,"≠":838,"→":838,"←":838,"↑":838,"↓":838,"↔":838,"⇔":838,"√":637,"∞":833,"∈":871,"∉":871,"∩":732,"∪":732,"⊕":838,"⊥":871,"∥":500,"⌈":390,"⌉":390,"⌊":390,"⌋":390,"✓":838,"★":896,"µ":636,"μ":636,"α":659,"β":638,"γ":592,"δ":612,"ε":541,"θ":612,"λ":592,"π":602,"σ":634,"φ":660,"ω":837,"Δ":684,"Σ":632,"Ω":764,"½":969,"¼":969,"¾":969,"⁴":401};
const SYM_BOLD = {"‐":415,"–":500,"—":1000,"‘":380,"’":380,"‚":380,"“":657,"”":657,"„":657,"•":639,"…":1000,"‰":1440,"′":264,"″":447,"‹":412,"›":412,"€":696,"−":838,"×":838,"÷":838,"±":838,"≤":838,"≥":838,"≈":838,"≠":838,"→":838,"←":838,"↑":838,"↓":838,"↔":838,"⇔":838,"√":667,"∞":833,"∈":896,"∉":896,"∩":812,"∪":812,"⊕":838,"⊥":914,"∥":500,"⌈":457,"⌉":457,"⌊":457,"⌋":457,"✓":838,"★":896,"µ":736,"μ":736,"α":687,"β":716,"γ":681,"δ":687,"ε":557,"θ":687,"λ":633,"π":791,"σ":779,"φ":782,"ω":869,"Δ":774,"Σ":683,"Ω":850,"½":1035,"¼":1035,"¾":1035,"⁴":438};
const FALLBACK = { reg: 636, bold: 696 };
/** Dikey ölçüler (em; DejaVu Sans hhea): taban çizgisinin üstü (İ'nin noktası dahil) ve altı (ş, ç çengeli dahil) */
export const FONT_ASCENT = 0.928;
export const FONT_DESCENT = 0.236;

let tables = null;
function build() {
  const make = (csv, sym) => {
    const m = new Map();
    const w = csv.split(',').map(Number);
    let i = 0;
    for (const [a, b] of RANGES) for (let c = a; c <= b; c++) m.set(c, w[i++]);
    for (const [ch, v] of Object.entries(sym)) m.set(ch.codePointAt(0), v);
    return m;
  };
  tables = { reg: make(REG, SYM_REG), bold: make(BOLD, SYM_BOLD) };
}

/** Yazının genişliği (mm): size yazı boyu (mm, em), bold kalın yazı */
export function textWidth(str, size, bold = false) {
  if (!tables) build();
  const t = bold ? tables.bold : tables.reg;
  const fb = bold ? FALLBACK.bold : FALLBACK.reg;
  let w = 0;
  for (const ch of String(str ?? '')) w += t.get(ch.codePointAt(0)) ?? fb;
  return (w / 1000) * size;
}

const BREAK_AFTER = new Set(['_', '-', '/', '.', ',', ':', ';', ')']);

/**
 * Sözcük kaydırma: her satır width'e (mm) sığar. Satıra tek başına sığmayan sözcük (uzun parça adı) sığan parçasının son alt
 * çizgi, tire, bölü, nokta ya da virgülünden, yoksa sığdığı yerden bölünür.
 * "\n" yeni satır başlatır. Dönüş: satırlar (en az bir, boş metinde [''])
 */
export function wrapToWidth(str, width, size, bold = false) {
  const lines = [];
  const fits = (s) => textWidth(s, size, bold) <= width + 1e-9;
  for (const para of String(str ?? '').split('\n')) {
    let cur = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      if (cur && fits(`${cur} ${word}`)) { cur = `${cur} ${word}`; continue; }
      if (cur) lines.push(cur);
      let w = word;
      while (!fits(w)) {
        const ch = [...w];
        if (ch.length < 2) break; // tek harf bile sığmıyor: olduğu gibi kalır (sonsuz döngü yok)
        let k = ch.length - 1;
        while (k > 1 && !fits(ch.slice(0, k).join(''))) k--;
        // Okunur bölme: sığan parçanın içinde alt çizgi, tire, bölü, nokta ya da virgülden sonra (çok kısa parça bırakmadan)
        for (let j = k - 1; j >= Math.ceil(k / 3); j--) if (BREAK_AFTER.has(ch[j])) { k = j + 1; break; }
        lines.push(ch.slice(0, k).join(''));
        w = ch.slice(k).join('');
      }
      cur = w;
    }
    lines.push(cur);
  }
  return lines;
}

/** Tek satıra sığdırma: yazı boyu minSize'a kadar küçülür; yine sığmazsa sonu "…" ile kısaltılır. Dönüş { str, size } */
export function fitLine(str, width, size, { bold = false, minSize = size * 0.75 } = {}) {
  const s = String(str ?? '');
  const w = textWidth(s, size, bold);
  if (w <= width + 1e-9) return { str: s, size };
  const sz = Math.max(minSize, Math.floor(((size * width) / w) * 100) / 100);
  if (textWidth(s, sz, bold) <= width + 1e-9) return { str: s, size: sz };
  const ch = [...s];
  let k = ch.length - 1;
  while (k > 1 && textWidth(`${ch.slice(0, k).join('')}…`, sz, bold) > width + 1e-9) k--;
  return { str: `${ch.slice(0, k).join('')}…`, size: sz };
}

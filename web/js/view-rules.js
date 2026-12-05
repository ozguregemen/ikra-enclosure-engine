/*
 * 3B görünümün görünürlük kuralları (yalnızca görsel; three.js'siz, saf). viewer.js kullanır.
 *
 * Kılavuzlar (kart ve zarf kutuları, montaj deliği işaretleri) kart tek başına gösterilirken çözümlemeye yardım eder;
 * kutu gösterilirken gövdenin ve kapağın içinden geçer, patlatılmış görünüşte kartla birlikte kalkar ve bitmiş tasarımı
 * bozar. Bu yüzden iki bağlamın ayrı ayarı vardır; Kılavuzlar düğmesi (G) o anki bağlamınkini değiştirir.
 */

/** Kılavuz bağlamı: kutu gösteriliyorsa 'box'; yalnız kart gösteriliyorsa (kutu yok ya da 1. adım) 'board' */
export function guideScope({ enclosure, boardOnly }) {
  return enclosure && !boardOnly ? 'box' : 'board';
}

/** Bağlama göre başlangıç ayarı: yalnız kartta açık, kutuda kapalı */
export const GUIDE_DEFAULTS = Object.freeze({ board: true, box: false });

/** Şeffaflaştır açıkken gövde ve kapağın en yüksek opaklığı */
export const TRANSPARENT_OPACITY = 0.32;

/**
 * Gövde ve kapak malzemesinin opaklığı. own: malzemenin doğal opaklığı (rules/appearance.json; PETG 0,82, PMMA 0,35).
 * Şeffaflaştır kapalıyken her malzeme opaktır: doğal saydamlık kutuyu düğme kapalıyken de saydam gösterirdi, saydam
 * çizimde (derinlik yazılmaz) yüzlerin çizim sırasına göre bazı duvarlar ötekilerden saydam görünürdü. Açıkken en çok
 * TRANSPARENT_OPACITY; doğal hâli bundan saydam malzeme kendi değerinde kalır.
 */
export function surfaceOpacity(own, transparent) {
  return transparent ? Math.min(TRANSPARENT_OPACITY, own ?? 1) : 1;
}

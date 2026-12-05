// Görünüm düzeyi (Temel / Gelişmiş). Seçim tarayıcıda hatırlanır; depolama yoksa, hata verirse
// ya da kayıtlı değer tanınmazsa Temel açılır. Saf modül: depolama nesnesi dışarıdan verilir (localStorage ya da sahte).

export const UI_MODE_KEY = 'ikra.uiMode';
export const UI_MODES = ['basic', 'advanced'];

/** Kayıtlı görünüm düzeyi: 'basic' | 'advanced'; okunamazsa 'basic' */
export function readUiMode(storage) {
  try {
    const v = storage ? storage.getItem(UI_MODE_KEY) : null;
    return UI_MODES.includes(v) ? v : 'basic';
  } catch {
    return 'basic';
  }
}

/** Görünüm düzeyini yazar. Geçersiz düzeyde ya da depolama hatasında false döner ve hiçbir şey yazılmaz. */
export function writeUiMode(storage, mode) {
  if (!storage || !UI_MODES.includes(mode)) return false;
  try {
    storage.setItem(UI_MODE_KEY, mode);
    return true;
  } catch {
    return false;
  }
}

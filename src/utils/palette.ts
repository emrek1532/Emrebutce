// Uygulama rengi: cihaz başına seçilir. Renk değerleri index.css içindeki html[data-renk] bloklarındadır.
export const PALETTES = [
  { id: 'mavi', label: 'Mavi', color: '#1d57c2' },
  { id: 'yesil', label: 'Yeşil', color: '#126b4e' },
  { id: 'mor', label: 'Mor', color: '#68359f' }
] as const;
export type PaletteId = (typeof PALETTES)[number]['id'];

const KEY = 'cebim_renk_v1';

export const readPalette = (): PaletteId => {
  const saved = localStorage.getItem(KEY);
  return PALETTES.find((p) => p.id === saved)?.id ?? 'mavi';
};

export function applyPalette(id: PaletteId) {
  document.documentElement.dataset.renk = id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PALETTES.find((p) => p.id === id)!.color);
}

export function savePalette(id: PaletteId) {
  localStorage.setItem(KEY, id);
  applyPalette(id);
}

// Tutar yazma: içeride "1234.5" (ondalık nokta), ekranda "1.234,5" tutulur
const clean = (raw: string) => {
  const [int, ...rest] = raw.replace(/[^\d.]/g, '').split('.');
  const whole = int.replace(/^0+(?=\d)/, '').slice(0, 9);
  return rest.length ? `${whole || '0'}.${rest.join('').slice(0, 2)}` : whole;
};

export const showAmount = (raw: string) => {
  if (!raw) return '';
  const [int, dec] = raw.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec === undefined ? grouped : `${grouped},${dec}`;
};

// Uygulama içi tuş takımı: rakam, "," ya da "sil"
export const pressAmountKey = (raw: string, key: string) => {
  if (key === 'sil') return raw.slice(0, -1);
  if (key === ',') return raw.includes('.') ? raw : `${raw || '0'}.`;
  return clean(raw + key);
};

// Bilgisayar klavyesi ya da yapıştırma. typed: son basılan karakter ("." da virgül sayılır)
export const readAmount = (text: string, typed?: string | null) => {
  let s = text.replace(/[^\d.,]/g, '');
  if (typed === '.' && s.endsWith('.')) s = `${s.slice(0, -1)},`;
  // Yapıştırılan "1234.56": tek nokta ve 1-2 hane ondalıktır
  if (typed == null && /^\d+\.\d{1,2}$/.test(s)) return clean(s);
  return clean(s.replace(/\./g, '').replace(',', '.'));
};

export const amountToRaw = (v: number) => (v > 0 ? String(Math.round(v * 100) / 100) : '');

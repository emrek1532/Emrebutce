// Harem Altın canlı fiyatları (socket.io, "price_changed" olayı). İstek kullanıcının kendi cihazından,
// olduğu gibi gider. Harem kabul etmezse uygulama elle yazılan Harem fiyatlarını kullanır.
export type HaremData = Record<string, any>;

const URL_WS = 'wss://hrmsocketonly.haremaltin.com/socket.io/?EIO=4&transport=websocket';
const REQUIRED = ['ALTIN', 'AYAR14', 'AYAR22', 'CEYREK_YENI', 'USDTRY', 'EURTRY'];
const isComplete = (d: HaremData) => REQUIRED.every((k) => d[k]);

// Gelen paketi işler; karşılık gönderilmesi gerekiyorsa onu döndürür
export function readPacket(packet: string, data: HaremData): string | null {
  if (packet.startsWith('0')) return '40'; // bağlantı açıldı → odaya katıl
  if (packet === '2') return '3'; // yaşıyor musun → evet
  if (packet.startsWith('44')) throw new Error('Harem isteği kabul etmedi');
  if (packet.startsWith('42')) {
    const [event, msg] = JSON.parse(packet.slice(2));
    if (event === 'price_changed') Object.assign(data, msg?.data ?? {});
  }
  return null;
}

export function readHarem(timeoutMs = 8000): Promise<HaremData> {
  return new Promise((resolve, reject) => {
    const data: HaremData = {};
    const ws = new WebSocket(URL_WS);
    const finish = () => {
      clearTimeout(timer);
      ws.onmessage = ws.onerror = ws.onclose = null;
      ws.close();
      if (isComplete(data)) resolve(data);
      else reject(new Error('Harem fiyatları alınamadı'));
    };
    const timer = setTimeout(finish, timeoutMs);
    ws.onerror = finish;
    ws.onclose = finish;
    ws.onmessage = (e) => {
      try {
        const reply = readPacket(String(e.data), data);
        if (reply) ws.send(reply);
        if (isComplete(data)) finish();
      } catch {
        finish();
      }
    };
  });
}

const num = (v: unknown): number | null => {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  let s = String(v).trim();
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return s && Number.isFinite(n) && n > 0 ? n : null;
};

// Harem kodları → uygulamadaki türler (hepsi alış)
export function haremItems(d: HaremData) {
  const buy = (code: string) => num(d[code]?.alis);
  const has = buy('ALTIN');
  return {
    has,
    ayar22: buy('AYAR22'),
    ayar18: buy('AYAR18') ?? (has ? has * 0.75 : null),
    ayar14: buy('AYAR14'),
    ceyrek: buy('CEYREK_YENI') ?? buy('CEYREK_ESKI'),
    yarim: buy('YARIM_YENI') ?? buy('YARIM_ESKI'),
    tam: buy('TEK_YENI') ?? buy('TEK_ESKI'),
    ata: buy('ATA_YENI') ?? buy('ATA_ESKI'),
    gremse: buy('GREMESE_YENI') ?? buy('GREMESE_ESKI'),
    ata5: buy('ATA5_YENI') ?? buy('ATA5_ESKI'),
    gumus: buy('GUMUSTRY'),
    USD: buy('USDTRY'),
    EUR: buy('EURTRY'),
    GBP: buy('GBPTRY')
  };
}

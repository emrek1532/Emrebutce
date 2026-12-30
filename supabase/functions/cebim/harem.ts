// Harem Altın canlı fiyatları (socket.io, "price_changed" olayı). Hazır istemci sunucu ortamında
// bağlanamadığı için protokolün gereken kadarı burada: önce WebSocket, olmazsa düz HTTP ile sorma.
// Bilinen durum (30 Aralık 2026): Harem sunucu isteklerini 403 ile engelliyor, fiyat gelmiyor.
export type HaremData = Record<string, any>;

export const HAREM_HOST = 'hrmsocketonly.haremaltin.com';
const HEADERS = { Origin: 'https://canlipiyasalar.haremaltin.com', 'User-Agent': 'Mozilla/5.0 Cebim' };
const REQUIRED = ['ALTIN', 'AYAR14', 'AYAR22', 'CEYREK_YENI', 'USDTRY', 'EURTRY'];

export const isComplete = (d: HaremData) => REQUIRED.every((k) => d[k]);

// Gelen paketi işler; karşılık gönderilmesi gerekiyorsa onu döndürür
export function readPacket(packet: string, data: HaremData): string | null {
  if (packet.startsWith('0')) return '40'; // bağlantı açıldı → odaya katıl
  if (packet === '2') return '3'; // yaşıyor musun → evet
  if (packet.startsWith('44')) throw new Error(`Harem reddetti: ${packet.slice(2, 120)}`);
  if (packet.startsWith('42')) {
    const [event, msg] = JSON.parse(packet.slice(2));
    if (event === 'price_changed') Object.assign(data, msg?.data ?? {});
  }
  return null;
}

export function viaWebSocket(timeoutMs = 7000): Promise<HaremData> {
  return new Promise((resolve, reject) => {
    const data: HaremData = {};
    const ws: WebSocket = new (WebSocket as any)(`wss://${HAREM_HOST}/socket.io/?EIO=4&transport=websocket`, { headers: HEADERS });
    const finish = (err?: Error) => {
      clearTimeout(timer);
      try {
        ws.close();
      } catch {
        // zaten kapalı
      }
      if (isComplete(data)) resolve(data);
      else reject(err ?? new Error('liste eksik geldi'));
    };
    const timer = setTimeout(() => finish(new Error('süre doldu')), timeoutMs);
    ws.onerror = (e: any) => finish(new Error(e?.message || 'bağlantı hatası'));
    ws.onclose = (e) => finish(new Error(`bağlantı kapandı (${e.code})`));
    ws.onmessage = (e) => {
      try {
        const reply = readPacket(String(e.data), data);
        if (reply) ws.send(reply);
        if (isComplete(data)) finish();
      } catch (err: any) {
        finish(err);
      }
    };
  });
}

export async function viaPolling(timeoutMs = 7000, get: typeof fetch = fetch): Promise<HaremData> {
  const data: HaremData = {};
  const signal = AbortSignal.timeout(timeoutMs);
  let url = `https://${HAREM_HOST}/socket.io/?EIO=4&transport=polling`;
  for (let i = 0; i < 12 && !isComplete(data); i++) {
    const res = await get(url, { headers: HEADERS, signal });
    const text = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status} ${text.slice(0, 80)}`);
    for (const packet of text.split('\x1e')) {
      if (packet.startsWith('0')) url += `&sid=${encodeURIComponent(JSON.parse(packet.slice(1)).sid)}`;
      const reply = readPacket(packet, data);
      if (reply) {
        const sent = await get(url, { method: 'POST', headers: { ...HEADERS, 'Content-Type': 'text/plain;charset=UTF-8' }, body: reply, signal });
        await sent.text();
        if (!sent.ok) throw new Error(`HTTP ${sent.status}`);
      }
    }
  }
  if (!isComplete(data)) throw new Error('liste eksik geldi');
  return data;
}

export async function harem(): Promise<HaremData> {
  const errors: string[] = [];
  for (const [name, run] of [['websocket', viaWebSocket], ['http', viaPolling]] as const) {
    try {
      return await run();
    } catch (err: any) {
      errors.push(`${name}: ${err?.message ?? err}`);
    }
  }
  throw new Error(`Harem fiyatları alınamadı (${errors.join(' | ')})`);
}

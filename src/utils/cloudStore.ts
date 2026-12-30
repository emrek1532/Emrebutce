// Şifreli kasa depolama katmanı.
// VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY tanımlıysa Supabase RPC'leri kullanılır
// (Cloudflare gibi statik barındırma için); yoksa yerel Express sunucusundaki /api/sync kullanılır.

export interface EncryptedVaultRecord {
  ciphertext: string;
  iv: string;
  salt: string;
  version?: number;
  updatedAt?: string;
  clientInfo?: string;
}

import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

export class VaultNotFoundError extends Error {}

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '');
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

// Yalnızca Realtime (anlık "kasa güncellendi" sinyali) için kullanılır; veri RPC ile taşınır.
// Kütüphane büyük olduğu için ekran açıldıktan sonra indirilir.
let realtimeClient: Promise<SupabaseClient> | null = null;
const getRealtimeClient = () => {
  realtimeClient ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL!, SUPABASE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  );
  // İnmezse bir sonraki bağlantıda yeniden denensin
  realtimeClient.catch(() => (realtimeClient = null));
  return realtimeClient;
};

const NOT_CONFIGURED_MESSAGE =
  'Bulut sunucusu yapılandırılmamış (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY eksik).';

export async function callRpc(fn: string, args: Record<string, unknown>): Promise<Response> {
  const body = JSON.stringify(args);
  return fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    // Uygulama arka plana geçerken/kapanırken de istek tamamlansın (tarayıcı sınırı ~64 KB)
    keepalive: body.length < 60000,
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_KEY!,
      Authorization: `Bearer ${SUPABASE_KEY}`
    },
    body
  });
}

// Sunucunun kaydettiği zaman damgasını döndürür (cihazlar arası "hangisi daha yeni" karşılaştırması için).
export class VaultWriteDeniedError extends Error {}
// Bu cihazın bildiği sürümden sonra başka bir cihaz yazmış: önce birleştirip tekrar denenmeli
export class VaultConflictError extends Error {}

// writeToken: anahtardan türetilen yazma belirteci. newWriteToken yalnızca anahtar değiştirilirken verilir.
export async function saveVault(
  vaultId: string,
  record: EncryptedVaultRecord,
  writeToken: string,
  newWriteToken?: string,
  // Bu cihazın bildiği son sunucu sürümü; sunucudaki farklıysa yazma reddedilir (kör üzerine yazma olmaz)
  expectedUpdatedAt?: string | null
): Promise<string | undefined> {
  const response = isSupabaseConfigured
    ? await callRpc('upsert_vault_v3', {
        p_expected_updated_at: expectedUpdatedAt ?? null,
        p_vault_id: vaultId,
        p_ciphertext: record.ciphertext,
        p_iv: record.iv,
        p_salt: record.salt,
        p_version: record.version ?? 1,
        p_client_info: record.clientInfo ?? null,
        p_write_token: writeToken,
        p_new_write_token: newWriteToken ?? null
      })
    : await fetch(`/api/sync/${encodeURIComponent(vaultId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record)
      });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    if (body.includes('vault_conflict')) {
      throw new VaultConflictError('Kasa başka bir cihazda güncellenmiş.');
    }
    if (body.includes('write_token')) {
      throw new VaultWriteDeniedError(
        'Bu cihazdaki şifreleme anahtarı kasayla eşleşmiyor (anahtar başka cihazda değiştirilmiş olabilir). Yeni anahtarı "Bu Kasaya Bağlan" ile girin.'
      );
    }
    throw new Error(`Bulut sunucu yanıtı başarısız (${response.status})`);
  }
  // Statik barındırmada (/api/sync yokken) SPA index.html'i 200 ile döner; bunu başarı sayma.
  if (!response.headers.get('content-type')?.includes('json')) {
    throw new Error(NOT_CONFIGURED_MESSAGE);
  }
  const data = await response.json();
  return typeof data === 'string' ? data : data?.updatedAt;
}

export async function loadVault(vaultId: string): Promise<EncryptedVaultRecord> {
  if (isSupabaseConfigured) {
    const response = await callRpc('get_vault', { p_vault_id: vaultId });
    if (!response.ok) {
      throw new Error(`Bulut bağlantı hatası: ${response.status}`);
    }
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new VaultNotFoundError('Bu Kasa Kodu ile kayıtlı bulut yedeği bulunamadı.');
    }
    const row = rows[0];
    return {
      ciphertext: row.ciphertext,
      iv: row.iv,
      salt: row.salt,
      version: row.version,
      updatedAt: row.updated_at,
      clientInfo: row.client_info
    };
  }

  const response = await fetch(`/api/sync/${encodeURIComponent(vaultId)}`);
  if (!response.ok) {
    if (response.status === 404) {
      throw new VaultNotFoundError('Bu Kasa Kodu ile kayıtlı bulut yedeği bulunamadı.');
    }
    throw new Error(`Bulut bağlantı hatası: ${response.status}`);
  }
  if (!response.headers.get('content-type')?.includes('json')) {
    throw new Error(NOT_CONFIGURED_MESSAGE);
  }
  return response.json();
}

// Kanal adı kasa kimliğinden türetilir; kasa kimliği ağda düz metin olarak görünmez.
async function vaultChannelName(vaultId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`ailve-vault:${vaultId}`));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `ailve-${hex.slice(0, 32)}`;
}

export interface VaultLiveLink {
  notifyUpdated: (updatedAt?: string) => void;
  close: () => void;
}

// Aynı kasayı kullanan diğer cihazlardan gelen "güncellendi" sinyallerini dinler.
// onUpdate, sinyal geldiğinde ve bağlantı (yeniden) kurulduğunda çağrılır (kaçırılan güncellemeler için).
export function connectVaultLive(vaultId: string, onUpdate: () => void): VaultLiveLink {
  if (!isSupabaseConfigured) {
    return { notifyUpdated: () => {}, close: () => {} };
  }
  let client: SupabaseClient | null = null;
  let channel: RealtimeChannel | null = null;
  let closed = false;

  Promise.all([vaultChannelName(vaultId), getRealtimeClient()]).then(([name, loaded]) => {
    if (closed) return;
    client = loaded;
    channel = client.channel(name, { config: { broadcast: { self: false } } });
    channel
      .on('broadcast', { event: 'vault-updated' }, () => onUpdate())
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') onUpdate();
      });
  }).catch((err) => console.warn('Anlık eşitleme başlatılamadı:', err));

  return {
    notifyUpdated: (updatedAt) => {
      channel
        ?.send({ type: 'broadcast', event: 'vault-updated', payload: { updatedAt } })
        .catch((err) => console.warn('Anlık eşitleme sinyali gönderilemedi:', err));
    },
    close: () => {
      closed = true;
      if (channel && client) client.removeChannel(channel);
    }
  };
}

// ---------- Otomatik şifreli yedekler (sunucu her gece alır) ----------
export interface VaultBackupInfo {
  slot: string;
  vault_updated_at: string | null;
  backed_up_at: string;
}

export async function listVaultBackups(vaultId: string): Promise<VaultBackupInfo[]> {
  const res = await callRpc('list_vault_backups', { p_vault_id: vaultId });
  if (!res.ok) throw new Error(`Yedekler alınamadı: ${res.status}`);
  return res.json();
}

export async function loadVaultBackup(vaultId: string, slot: string): Promise<EncryptedVaultRecord> {
  const res = await callRpc('get_vault_backup', { p_vault_id: vaultId, p_slot: slot });
  if (!res.ok) throw new Error(`Yedek alınamadı: ${res.status}`);
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('Yedek bulunamadı.');
  const row = rows[0];
  return { ciphertext: row.ciphertext, iv: row.iv, salt: row.salt, version: row.version, updatedAt: row.vault_updated_at };
}

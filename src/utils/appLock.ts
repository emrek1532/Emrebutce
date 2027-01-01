// Uygulama kilidi: bu cihazda 4 haneli şifre, isteğe bağlı parmak izi/yüz (telefonun kendi doğrulaması).
// Ekran kilididir: telefonu eline alanın bütçeyi görmesini engeller, veriyi ayrıca şifrelemez.
import { useSyncExternalStore } from 'react';

const KEY = 'cebim_lock_v1';
// Uygulamadan bu kadar uzak kalınca yeniden sorulur (ör. banka SMS'ine bakıp dönünce sorulmaz)
export const RELOCK_MS = 60_000;
const ITERATIONS = 150_000;

interface LockConfig {
  salt: string;
  hash: string;
  biometricId?: string;
  fails?: number;
  waitUntil?: number;
}

const toB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer)));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

const read = (): LockConfig | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
};

const listeners = new Set<() => void>();
const write = (c: LockConfig | null) => {
  if (c) localStorage.setItem(KEY, JSON.stringify(c));
  else localStorage.removeItem(KEY);
  listeners.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

export const lockOn = () => !!read();
export const biometricOn = () => !!read()?.biometricId;
export const useLockOn = () => useSyncExternalStore(subscribe, lockOn);
export const useBiometricOn = () => useSyncExternalStore(subscribe, biometricOn);

async function hashPin(pin: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return toB64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(salt), iterations: ITERATIONS }, key, 256));
}

export async function setPin(pin: string) {
  const salt = toB64(random(16));
  const hash = await hashPin(pin, salt);
  write({ salt, hash, biometricId: read()?.biometricId });
}

export const removeLock = () => write(null);

// 5 yanlıştan sonra bekletir; her yanlışta bekleme iki katına çıkar (en çok 1 saat)
export const waitAfter = (fails: number) => (fails < 5 ? 0 : Math.min(3_600_000, 30_000 * 2 ** (fails - 5)));
export const waitLeft = (now = Date.now()) => Math.max(0, (read()?.waitUntil ?? 0) - now);

export async function checkPin(pin: string): Promise<boolean> {
  const c = read();
  if (!c) return true;
  if (waitLeft() > 0) return false;
  const ok = (await hashPin(pin, c.salt)) === c.hash;
  const fails = ok ? 0 : (c.fails ?? 0) + 1;
  write({ ...c, fails, waitUntil: ok ? undefined : Date.now() + waitAfter(fails) });
  return ok;
}

// ---- Parmak izi / yüz ----
export async function biometricAvailable(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

export async function enableBiometric(): Promise<boolean> {
  const c = read();
  if (!c) return false;
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: random(32),
        rp: { name: 'Cebim' },
        user: { id: random(16), name: 'cebim', displayName: 'Cebim' },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        timeout: 60_000
      }
    })) as PublicKeyCredential | null;
    if (!cred) return false;
    write({ ...c, biometricId: toB64(cred.rawId) });
    return true;
  } catch {
    return false;
  }
}

export const disableBiometric = () => {
  const c = read();
  if (c) write({ ...c, biometricId: undefined });
};

export async function checkBiometric(): Promise<boolean> {
  const c = read();
  if (!c?.biometricId) return false;
  try {
    const got = await navigator.credentials.get({
      publicKey: {
        challenge: random(32),
        allowCredentials: [{ type: 'public-key', id: fromB64(c.biometricId), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60_000
      }
    });
    if (!got) return false;
    write({ ...c, fails: 0, waitUntil: undefined });
    return true;
  } catch {
    return false;
  }
}

import React, { useEffect, useRef, useState } from 'react';
import {
  biometricAvailable,
  checkBiometric,
  checkPin,
  disableBiometric,
  enableBiometric,
  lockOn,
  RELOCK_MS,
  removeLock,
  setPin,
  useBiometricOn,
  useLockOn,
  waitLeft
} from '../../utils/appLock';
import { ask } from '../../utils/ask';
import { notify } from '../../utils/notice';
import { Delete, Fingerprint, LockKeyhole, X } from 'lucide-react';

const PIN_LENGTH = 4;

// 4 haneli şifre tuşları; bilgisayarda klavyeyle de yazılır. Dört hane dolunca onDone çağrılır.
const PinPad: React.FC<{ onDone: (pin: string) => void; disabled?: boolean; left?: React.ReactNode }> = ({ onDone, disabled, left }) => {
  const [pin, setPinText] = useState('');
  const press = (k: string) => {
    if (disabled) return;
    if (k === 'sil') return setPinText(pin.slice(0, -1));
    const next = pin + k;
    if (next.length < PIN_LENGTH) return setPinText(next);
    setPinText('');
    onDone(next);
  };
  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) pressRef.current(e.key);
      else if (e.key === 'Backspace') pressRef.current('sil');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const key = 'h-16 rounded-2xl bg-current/10 text-2xl font-semibold tabular-nums flex items-center justify-center select-none active:bg-lime-300 active:text-sky-950 disabled:opacity-40';
  return (
    <div className="w-full max-w-xs mx-auto">
      <div className="flex justify-center gap-4 mb-6" role="status" aria-label={`${pin.length} hane yazıldı`}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span key={i} className={`w-4 h-4 rounded-full border-2 border-current ${i < pin.length ? 'bg-current' : ''}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => (
          <button key={k} type="button" disabled={disabled} onClick={() => press(k)} className={key}>
            {k}
          </button>
        ))}
        {left ?? <span />}
        <button type="button" disabled={disabled} onClick={() => press('0')} className={key}>
          0
        </button>
        <button type="button" disabled={disabled} onClick={() => press('sil')} aria-label="Sil" className={key}>
          <Delete className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};

const LockScreen: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const bio = useBiometricOn();
  const [error, setError] = useState('');
  const [wait, setWait] = useState(() => waitLeft());
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const scan = async () => {
    if (await checkBiometric()) onOpen();
  };
  // Açılışta parmak izi kendiliğinden sorulur; tarayıcı izin vermezse düğmeyle sorulur
  useEffect(() => {
    if (bio && document.visibilityState === 'visible') scan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setInterval(() => setWait(waitLeft()), 1000);
    return () => clearInterval(t);
  }, [wait > 0]);
  const tryPin = async (pin: string) => {
    setBusy(true);
    const ok = await checkPin(pin);
    setBusy(false);
    if (ok) return onOpen();
    setWait(waitLeft());
    setError('Şifre yanlış.');
  };
  return (
    <div role="dialog" aria-label="Uygulama kilitli" className="fixed inset-0 z-[100] hero text-white overflow-y-auto">
      <div className="min-h-full flex flex-col items-center justify-center gap-6 px-6 py-10">
        <div className="text-center">
          <span className="mx-auto w-14 h-14 rounded-2xl bg-lime-300 text-sky-950 flex items-center justify-center">
            <LockKeyhole className="w-7 h-7" />
          </span>
          <h1 className="mt-4 text-xl font-bold">Cebim kilitli</h1>
          <p className="mt-1 min-h-5 text-sm text-sky-100" role="alert">
            {wait > 0 ? `Çok fazla yanlış deneme. ${Math.ceil(wait / 1000)} saniye bekle.` : error || '4 haneli şifreni yaz'}
          </p>
        </div>
        <PinPad
          onDone={tryPin}
          disabled={busy || wait > 0}
          left={
            bio ? (
              <button type="button" onClick={scan} aria-label="Parmak izi ya da yüzle aç" className="h-16 rounded-2xl bg-lime-300 text-sky-950 flex items-center justify-center">
                <Fingerprint className="w-7 h-7" />
              </button>
            ) : undefined
          }
        />
        <button type="button" onClick={() => setHelp(!help)} aria-expanded={help} className="min-h-11 px-4 text-sm font-semibold text-sky-100">
          Şifremi unuttum
        </button>
        {help && (
          <p className="max-w-sm text-sm text-sky-100 text-center">
            Kayıtların bulutta duruyor. Bağlı diğer telefonda Ayarlar → Linki Paylaş’tan linki al. Sonra bu telefonun tarayıcı ayarlarından Cebim’in site verisini sil ve linki aç. Link elinde yoksa veriyi silme.
          </p>
        )}
      </div>
    </div>
  );
};

// Açılışta ve uygulamadan bir dakikadan uzun ayrılınca kilit ekranını gösterir
export const LockGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locked, setLocked] = useState(lockOn);
  // İlk açılışta içerik hiç çizilmez; sonradan kilitlenince yalnızca gizlenir ki yarım kalan form kaybolmasın
  const [opened, setOpened] = useState(!locked);
  useEffect(() => {
    let left = 0;
    const onChange = () => {
      if (document.visibilityState === 'hidden') left = Date.now();
      else if (left && lockOn() && Date.now() - left >= RELOCK_MS) setLocked(true);
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return (
    <>
      {opened && <div hidden={locked}>{children}</div>}
      {locked && (
        <LockScreen
          onOpen={() => {
            setOpened(true);
            setLocked(false);
          }}
        />
      )}
    </>
  );
};

// Kilit ayarları (Ayarlar → Uygulama kilidi)
export const LockSettings: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const on = useLockOn();
  const bio = useBiometricOn();
  const [canBio, setCanBio] = useState(false);
  const [step, setStep] = useState<'menu' | 'new' | 'again'>(on ? 'menu' : 'new');
  const [first, setFirst] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    biometricAvailable().then(setCanBio);
  }, []);
  const row = 'w-full min-h-13 flex items-center gap-3 px-4 rounded-2xl bg-neutral-100 dark:bg-neutral-800 font-semibold text-left';
  const typed = async (pin: string) => {
    if (step === 'new') {
      setFirst(pin);
      setError('');
      return setStep('again');
    }
    if (pin !== first) {
      setError('İki şifre aynı değil, baştan yaz.');
      return setStep('new');
    }
    await setPin(pin);
    setError('');
    setStep('menu');
    notify('Kilit kuruldu: Cebim artık şifre soracak.');
  };
  return (
    <div className="overlay z-50 bg-black/50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Uygulama kilidi"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-full overflow-y-auto bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">Uygulama kilidi</h3>
          <button type="button" onClick={onClose} aria-label="Kapat" className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-neutral-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        {step === 'menu' ? (
          <div className="space-y-2">
            <p className="text-sm text-neutral-600 dark:text-neutral-400">Cebim açılınca ve bir dakikadan uzun ayrılınca şifre sorar. Yalnızca bu cihazda geçerlidir.</p>
            {(canBio || bio) && (
              <button
                type="button"
                aria-pressed={bio}
                onClick={async () => {
                  if (bio) disableBiometric();
                  else if (!(await enableBiometric())) notify('Parmak izi/yüz açılamadı. Telefonun ayarlarında tanımlı olduğundan emin ol.');
                }}
                className={row}
              >
                <Fingerprint className="w-5 h-5 text-sky-600" />
                <span className="flex-1">Parmak izi / yüz ile aç</span>
                <span className={`w-10 h-6 rounded-full p-0.5 transition-colors ${bio ? 'bg-sky-600' : 'bg-neutral-300 dark:bg-neutral-600'}`}>
                  <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${bio ? 'translate-x-4' : ''}`} />
                </span>
              </button>
            )}
            <button type="button" onClick={() => setStep('new')} className={row}>
              <LockKeyhole className="w-5 h-5 text-sky-600" /> Şifreyi değiştir
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!(await ask('Uygulama kilidi kaldırılsın mı? Cebim şifre sormadan açılır.', 'Kaldır', true))) return;
                removeLock();
                onClose();
              }}
              className={`${row} text-rose-700 dark:text-rose-300`}
            >
              <X className="w-5 h-5" /> Kilidi kaldır
            </button>
          </div>
        ) : (
          <>
            <p className="text-center font-semibold">{step === 'new' ? 'Yeni 4 haneli şifre' : 'Aynı şifreyi bir daha yaz'}</p>
            {error && (
              <p role="alert" className="text-center text-sm text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}
            <PinPad key={step} onDone={typed} />
            <p className="text-xs text-neutral-500 text-center">Şifreyi unutursan bu cihazı paylaşım linkiyle yeniden bağlaman gerekir. Link bağlı diğer telefonda Ayarlar → Linki Paylaş’ta.</p>
          </>
        )}
      </div>
    </div>
  );
};

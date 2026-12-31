import { ask } from '../../utils/ask';
import { notify } from '../../utils/notice';
import { CountUp } from '../common/CountUp';
import React, { useEffect, useMemo, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import type { AssetHolding, AssetKind, AssetSnapshot } from '../../types/budget';
import { ASSET_LABELS, cachedPrices, fetchPrices, pickPrices, PriceSnapshot, unitPrice } from '../../utils/assetPrices';
import { amountToRaw, readAmount, showAmount } from '../../utils/amountInput';
import { convertCurrency, formatCurrency } from '../../utils/currencies';
import { AssetBadge, assetSurface } from '../common/AssetBadge';
import { budgetMonthOf } from '../../utils/budgetMonth';
import { monthLabel } from '../common/MonthSwitcher';
import { Plus, RefreshCw, Trash2, X } from 'lucide-react';

const KIND_ORDER: AssetKind[] = ['ayar22', 'ayar14', 'ayar18', 'has', 'ceyrek', 'yarim', 'tam', 'ata', 'gremse', 'ata5', 'gumus', 'USD', 'EUR', 'GBP', 'TRY'];

const amountText = (a: AssetHolding) => {
  const { unit } = ASSET_LABELS[a.kind];
  const n = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(a.amount);
  return unit === 'gr' || unit === 'adet' ? `${n} ${unit}` : `${unit}${n}`;
};

// Birikim sekmesinde elde tutulan altın, döviz ve TL birikimleri (Harem Altın alış fiyatıyla)
export const AssetsSection: React.FC = () => {
  const { assets, saveAsset, deleteAsset, familyMembers, currency, assetHistory, recordAssetSnapshot, planSettings, setPlanSettings, transactions, savingsGoals, updateTransaction, deleteTransaction } = useBudget();
  const [harem, setHarem] = useState<PriceSnapshot | null>(() => cachedPrices('Harem'));
  const [truncgil, setTruncgil] = useState<PriceSnapshot | null>(() => cachedPrices('Truncgil'));
  const prices = useMemo(() => pickPrices(harem, truncgil, planSettings.manualPrices), [harem, truncgil, planSettings.manualPrices]);
  const [typing, setTyping] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<AssetHolding | 'new' | null>(null);

  // Truncgil hemen gösterilir; Harem cevap verirse yerini alır
  const refresh = async (force = false) => {
    setLoading(true);
    await Promise.allSettled([fetchPrices('Truncgil', force).then(setTruncgil), fetchPrices('Harem', force).then(setHarem)]);
    setLoading(false);
  };

  useEffect(() => {
    refresh();
    const timer = setInterval(() => refresh(), 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const rows = useMemo(
    () =>
      [...assets]
        .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
        .map((a) => {
          const price = unitPrice(a.kind, prices);
          return { a, price, value: price === null ? null : price * a.amount };
        }),
    [assets, prices]
  );
  // Plan'dan ya da + ile ayrılan paralar (hedefe yazılanlar hedefte görünür; hedef silindiyse buraya döner)
  const aside = useMemo(() => transactions.filter((t) => t.type === 'saving' && !savingsGoals.some((g) => g.id === t.goalId)).sort((a, b) => b.date.localeCompare(a.date)), [transactions, savingsGoals]);
  const asideTotal = aside.reduce((sum, t) => sum + (t.turnedToAsset ? 0 : convertCurrency(t.amount, t.currency, 'TRY')), 0);
  const [showAllAside, setShowAllAside] = useState(false);
  const total = asideTotal + rows.reduce((sum, r) => sum + (r.value ?? 0), 0);
  const byGroup = (g: 'altin' | 'doviz' | 'tl') =>
    rows.filter((r) => ASSET_LABELS[r.a.kind].group === g).reduce((s, r) => s + (r.value ?? 0), 0);
  const money = (tl: number) => formatCurrency(convertCurrency(tl, 'TRY', currency), currency);

  // Güncel fiyat varken toplam değeri günlük geçmişe yaz
  const allPriced = rows.every((r) => r.value !== null);
  useEffect(() => {
    const today = !!prices && new Date(prices.updatedAt).toDateString() === new Date().toDateString();
    if (today && allPriced && (assets.length > 0 || asideTotal > 0)) recordAssetSnapshot(total);
  }, [total, prices, allPriced, assets.length]);

  const priced = prices && new Date(prices.updatedAt);
  const priceTime =
    priced &&
    (priced.toDateString() === new Date().toDateString()
      ? priced.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
      : priced.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }));
  const priceKinds = KIND_ORDER.filter((k) => k !== 'TRY' && assets.some((a) => a.kind === k));

  const groups = (
    [
      ['Altın', byGroup('altin'), 'bg-amber-400'],
      ['Döviz', byGroup('doviz'), 'bg-sky-300'],
      ['TL', byGroup('tl') + asideTotal, 'bg-lime-300']
    ] as const
  ).filter(([, v]) => v > 0);
  const whole = (tl: number) => money(Math.round(tl));

  return (
    <section className="space-y-3 text-neutral-900 dark:text-neutral-100">
      {(rows.length > 0 || asideTotal > 0) && (
        <div className="hero rounded-3xl text-white p-5">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-sky-100">Birikimim</span>
            <button type="button" onClick={() => refresh(true)} title="Fiyatları yenile" className="-my-2 min-h-11 flex items-center gap-1.5 font-semibold text-sky-100">
              {prices ? `${prices.source} alış · ${priceTime}${prices.manual ? ' (elle)' : ''}` : 'Fiyat yok'}
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums"><CountUp value={total} format={whole} /></p>
          {groups.length > 0 && (
            <>
              <div className="mt-4 h-3 flex gap-0.5 rounded-full overflow-hidden" aria-hidden="true">
                {groups.map(([label, v, color]) => (
                  <span key={label} className={color} style={{ width: `${(v / total) * 100}%` }} />
                ))}
              </div>
              <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
                {groups.map(([label, v, color]) => (
                  <span key={label} className="flex items-center gap-1.5">
                    <i className={`w-2.5 h-2.5 rounded-full ${color}`} /> {label} <b>{whole(v)}</b>
                  </span>
                ))}
              </p>
            </>
          )}
        </div>
      )}

      {rows.length === 0 && (
        <p className="p-5 rounded-3xl bg-white dark:bg-neutral-900 text-sm text-neutral-600 dark:text-neutral-400">
          Elindeki altını (ör. 22 ayar 50 gr, 3 çeyrek), dövizi ve TL birikimini ekle; değeri güncel alış fiyatıyla hesaplanır.
        </p>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        {rows.map(({ a, price, value }) => (
          <button key={a.id} type="button" onClick={() => setEditing(a)} aria-label={`${ASSET_LABELS[a.kind].label} ${amountText(a)}: düzenle`} className={`rounded-3xl p-4 text-left flex flex-col ${assetSurface(a.kind)}`}>
            <span className="flex items-center gap-2.5">
              <AssetBadge kind={a.kind} />
              <span className="font-semibold leading-tight tabular-nums">{amountText(a)}</span>
            </span>
            <span className="mt-3 text-sm leading-snug text-neutral-700 dark:text-neutral-300">{a.note || ASSET_LABELS[a.kind].label}</span>
            <span className="mt-auto pt-1 text-lg font-bold tracking-tight tabular-nums">{value === null ? 'fiyat yok' : whole(value)}</span>
            {a.kind !== 'TRY' && price !== null && (
              <span className="text-xs text-neutral-600 dark:text-neutral-400 tabular-nums">
                1 {ASSET_LABELS[a.kind].unit} = {money(price)}
              </span>
            )}
          </button>
        ))}
        <button type="button" onClick={() => setEditing('new')} className="min-h-32 rounded-3xl border-2 border-dashed border-neutral-300 dark:border-neutral-700 flex flex-col items-center justify-center gap-2 text-sm font-semibold text-neutral-600 dark:text-neutral-300">
          <Plus className="w-6 h-6" /> Varlık Ekle
        </button>
      </div>

      {aside.length > 0 && (
        <section className="rounded-3xl bg-white dark:bg-neutral-900 px-5 py-4" aria-label="Ayırdığım para">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-lg font-bold">Ayırdığım para</h3>
            <span className="font-bold tabular-nums">{whole(asideTotal)}</span>
          </div>
          <ul className="mt-1 divide-y divide-neutral-100 dark:divide-neutral-800">
            {(showAllAside ? aside : aside.slice(0, 5)).map((t) => {
              const amount = whole(convertCurrency(t.amount, t.currency, 'TRY'));
              return (
                <li key={t.id} className="py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold leading-snug">{t.description || 'Birikim'}</span>
                      <span className="block text-xs text-neutral-500 dark:text-neutral-400">
                        {new Date(`${t.date}T00:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} · {monthLabel(budgetMonthOf(t))} bütçesinden
                      </span>
                    </span>
                    <span className={`font-bold tabular-nums ${t.turnedToAsset ? 'text-neutral-400 line-through' : ''}`}>{amount}</span>
                    <button
                      type="button"
                      aria-label={`${amount} birikimi sil`}
                      onClick={async () => (await ask(`${amount} birikim kaydı silinsin mi? Para Plan'da yeniden boşta görünür.${t.assetBuy ? ' Aldığın altın/döviz de varlıklarından düşer.' : ''}`, 'Sil', true)) && deleteTransaction(t.id)}
                      className="shrink-0 -my-2 -mr-2 w-11 h-11 flex items-center justify-center text-rose-600 dark:text-rose-400"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateTransaction({ ...t, turnedToAsset: !t.turnedToAsset });
                      if (!t.turnedToAsset) setEditing('new');
                    }}
                    className="min-h-9 text-sm font-semibold text-sky-700 dark:text-sky-300"
                  >
                    {t.turnedToAsset ? 'Altın/döviz alındı · geri al' : 'Bununla altın/döviz aldım'}
                  </button>
                </li>
              );
            })}
          </ul>
          {aside.length > 5 && (
            <button type="button" aria-expanded={showAllAside} onClick={() => setShowAllAside(!showAllAside)} className="w-full min-h-11 text-sm font-semibold text-sky-700 dark:text-sky-300">
              {showAllAside ? 'Daha az göster' : `Tümünü göster (${aside.length - 5} kayıt daha)`}
            </button>
          )}
        </section>
      )}

      {priceKinds.length > 0 && (
        <div className="rounded-3xl bg-white dark:bg-neutral-900 px-5 py-3 flex items-center justify-between gap-3">
          <p className="text-xs text-neutral-600 dark:text-neutral-400">
            {loading ? 'Fiyatlar alınıyor…' : !prices ? 'Fiyat alınamadı; altın ve döviz toplama katılmadı.' : prices.source === 'Harem' ? 'Harem alış fiyatı kullanılıyor.' : 'Harem fiyat vermiyor, Truncgil alış fiyatı kullanılıyor.'}
          </p>
          <button type="button" onClick={() => setTyping(true)} aria-label="Harem fiyatını elle yaz" className="shrink-0 min-h-11 text-sm font-semibold text-sky-700 dark:text-sky-300">
            Elle yaz
          </button>
        </div>
      )}

      {rows.length > 0 && assetHistory.length > 1 && (
        <div className="rounded-3xl bg-white dark:bg-neutral-900 px-5 pt-2 pb-4">
          <AssetHistoryChart history={assetHistory} money={whole} />
        </div>
      )}

      {typing && (
        <PriceSheet
          kinds={priceKinds}
          prices={pickPrices(harem, null, planSettings.manualPrices)}
          onClose={() => setTyping(false)}
          onSave={(items) => {
            setPlanSettings({ ...planSettings, manualPrices: { updatedAt: new Date().toISOString(), items: { ...planSettings.manualPrices?.items, ...items } } });
            setTyping(false);
          }}
        />
      )}

      {editing && (
        <AssetModal
          asset={editing === 'new' ? null : editing}
          members={familyMembers.map((m) => m.name)}
          prices={prices}
          onClose={() => setEditing(null)}
          onDelete={async (a) => {
            if (!(await ask(`${ASSET_LABELS[a.kind].label} silinsin mi?`, 'Sil', true))) return;
            deleteAsset(a.id);
            setEditing(null);
          }}
          onSave={(a) => {
            saveAsset(a);
            setEditing(null);
          }}
        />
      )}
    </section>
  );
};

// Toplam birikim değerinin zaman içindeki değişimi (günlük kayıtlardan çizgi)
const AssetHistoryChart: React.FC<{ history: AssetSnapshot[]; money: (tl: number) => string }> = ({ history, money }) => {
  const points = history.slice(-180);
  const last = points[points.length - 1];
  const target = new Date(last.id);
  target.setDate(target.getDate() - 30);
  const monthAgo = [...points].reverse().find((p) => p.id <= target.toISOString().slice(0, 10)) ?? points[0];
  const change = last.total - monthAgo.total;
  const pct = monthAgo.total > 0 ? (change / monthAgo.total) * 100 : 0;
  const min = Math.min(...points.map((p) => p.total));
  const max = Math.max(...points.map((p) => p.total));
  const span = max - min || 1;
  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${((i / (points.length - 1)) * 100).toFixed(2)},${(38 - ((p.total - min) / span) * 34).toFixed(2)}`)
    .join(' ');
  const up = change >= 0;
  const fmtDate = (id: string) => id.split('-').reverse().slice(0, 2).join('.');
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-neutral-500">
          {fmtDate(monthAgo.id)} → {fmtDate(last.id)}
        </span>
        <span className={`font-mono font-semibold ${up ? 'text-sky-700 dark:text-sky-400' : 'text-rose-600'}`}>
          {up ? '+' : '−'}
          {money(Math.abs(change))} ({up ? '+' : '−'}%{Math.abs(pct).toLocaleString('tr-TR', { maximumFractionDigits: 1 })})
        </span>
      </div>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-12 mt-1" role="img" aria-label="Birikim değeri geçmişi">
        <path d={path} fill="none" stroke={up ? 'var(--color-sky-500)' : '#e11d48'} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
};

// Harem'in sitesindeki alış fiyatını yazma: yalnızca elde olan türler sorulur
const PriceSheet: React.FC<{
  kinds: AssetKind[];
  prices: PriceSnapshot | null;
  onClose: () => void;
  onSave: (items: Partial<Record<AssetKind, number>>) => void;
}> = ({ kinds, prices, onClose, onSave }) => {
  const [raw, setRaw] = useState<Partial<Record<AssetKind, string>>>(() =>
    Object.fromEntries(kinds.map((k) => [k, amountToRaw(unitPrice(k, prices) ?? 0)]))
  );
  return (
    <div className="overlay z-50 flex items-end sm:items-center justify-center bg-black/60" onClick={onClose}>
      <form
        role="dialog"
        aria-label="Harem alış fiyatları"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          const items = Object.fromEntries(kinds.map((k) => [k, Number(raw[k])]).filter(([, v]) => Number(v) > 0));
          if (Object.keys(items).length === 0) return notify('En az bir fiyat yazın.');
          onSave(items);
        }}
        className="w-full max-w-sm max-h-full flex flex-col bg-white dark:bg-neutral-900 rounded-t-3xl sm:rounded-3xl shadow-2xl"
      >
        <div className="px-5 pt-4 flex items-center justify-between">
          <h4 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Harem alış fiyatları</h4>
          <button type="button" aria-label="Kapat" onClick={onClose} className="p-2 -mr-2 text-neutral-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-5 pb-3 overflow-y-auto space-y-3">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            <a href="https://canlipiyasalar.haremaltin.com" target="_blank" rel="noreferrer" className="font-semibold text-sky-700 dark:text-sky-400 underline">
              Harem'i aç
            </a>
            , <b>Alış</b> sütunundaki rakamları yaz.
          </p>
          {kinds.map((k) => (
            <label key={k} className="flex items-center justify-between gap-3 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              <span>
                {ASSET_LABELS[k].label}
                <span className="block text-xs font-normal text-neutral-500">1 {ASSET_LABELS[k].unit} kaç ₺</span>
              </span>
              <input
                inputMode="decimal"
                value={showAmount(raw[k] ?? '')}
                onChange={(e) => setRaw({ ...raw, [k]: readAmount(e.target.value, (e.nativeEvent as InputEvent).data) })}
                placeholder="0"
                className="w-36 h-11 px-3 text-right font-mono font-bold rounded-xl bg-neutral-100 dark:bg-neutral-800"
              />
            </label>
          ))}
        </div>
        <div className="p-4 border-t border-neutral-100 dark:border-neutral-800">
          <button type="submit" className="w-full h-12 rounded-full bg-lime-300 text-sky-950 font-bold">
            Kaydet
          </button>
        </div>
      </form>
    </div>
  );
};

const AssetModal: React.FC<{
  asset: AssetHolding | null;
  members: string[];
  prices: PriceSnapshot | null;
  onClose: () => void;
  onDelete: (a: AssetHolding) => void;
  onSave: (a: Omit<AssetHolding, 'id' | 'updatedAt'> & { id?: string }) => void;
}> = ({ asset, members, prices, onClose, onDelete, onSave }) => {
  const [kind, setKind] = useState<AssetKind>(asset?.kind ?? 'ayar22');
  const [amount, setAmount] = useState(asset ? String(asset.amount).replace('.', ',') : '');
  const [member, setMember] = useState(asset?.member ?? members[0] ?? 'Ortak');
  const [note, setNote] = useState(asset?.note ?? '');
  const value = Number(amount.replace(/\./g, '').replace(',', '.'));
  const price = unitPrice(kind, prices);
  const input = 'w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800';

  return (
    <div className="overlay z-50 flex items-center justify-center bg-black/60 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!(value > 0)) return notify('Geçerli bir miktar girin.');
          onSave({ id: asset?.id, kind, amount: value, member, note: note.trim() || undefined });
        }}
        className="w-full max-w-sm max-h-full overflow-y-auto bg-white dark:bg-neutral-900 rounded-3xl p-5 space-y-3 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-neutral-900 dark:text-neutral-100">{asset ? 'Birikimi düzenle' : 'Birikim ekle'}</h4>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <label className="block text-xs text-neutral-500">
          Tür
          <select className={input} value={kind} onChange={(e) => setKind(e.target.value as AssetKind)}>
            <optgroup label="Gram altın">
              {(['ayar22', 'ayar14', 'ayar18', 'has', 'gumus'] as AssetKind[]).map((k) => (
                <option key={k} value={k}>{ASSET_LABELS[k].label}</option>
              ))}
            </optgroup>
            <optgroup label="Sikke altın (adet)">
              {(['ceyrek', 'yarim', 'tam', 'ata', 'gremse', 'ata5'] as AssetKind[]).map((k) => (
                <option key={k} value={k}>{ASSET_LABELS[k].label}</option>
              ))}
            </optgroup>
            <optgroup label="Döviz ve TL">
              {(['USD', 'EUR', 'GBP', 'TRY'] as AssetKind[]).map((k) => (
                <option key={k} value={k}>{ASSET_LABELS[k].label}</option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="block text-xs text-neutral-500">
          Miktar ({ASSET_LABELS[kind].unit})
          <input className={input} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Ör: 50" autoFocus={!asset} />
        </label>
        {kind !== 'TRY' && (
          <p className="text-[11px] text-neutral-500">
            {price === null
              ? 'Fiyat henüz alınamadı.'
              : `${prices?.source} alış: ${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(price)} ₺ / ${ASSET_LABELS[kind].unit}` +
                (value > 0 ? ` → ${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(price * value)} ₺` : '')}
            {kind === 'ayar18' && prices?.source === 'Harem' && !prices.manual ? ' (Harem 18 ayar yayınlamıyor; has fiyatının %75\'i alınır)' : ''}
          </p>
        )}
        <label className="block text-xs text-neutral-500">
          Kimin
          <select className={input} value={member} onChange={(e) => setMember(e.target.value)}>
            {Array.from(new Set([...members, 'Ortak'])).map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-neutral-500">
          Not (isteğe bağlı)
          <input className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ör: bilezik, kasada" />
        </label>
        <div className="flex gap-2 pt-1">
          {asset && (
            <button type="button" onClick={() => onDelete(asset)} className="h-12 px-5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold">
              Sil
            </button>
          )}
          <button type="submit" className="flex-1 h-12 rounded-2xl bg-lime-300 text-sky-950 font-bold">
            Kaydet
          </button>
        </div>
      </form>
    </div>
  );
};

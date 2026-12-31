import React from 'react';

// Gelirin nereye gittiğini tek satırda gösteren çubuk
export const MoneyBar: React.FC<{ parts: { label: string; value: number; color: string }[] }> = ({ parts }) => (
  <div className="mt-4 h-4 flex gap-0.5 rounded-full overflow-hidden bg-white/10" aria-hidden="true">
    {parts
      .filter((p) => p.value > 0)
      .map((p) => (
        <span key={p.label} style={{ flex: `${p.value} 0 0`, background: p.color }} />
      ))}
  </div>
);

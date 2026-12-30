import React from 'react';

export interface RingPart {
  label: string;
  value: number;
  color: string;
}

const SIZE = 240;
const WIDTH = 20;
const R = (SIZE - WIDTH) / 2;
const ROUND = 2 * Math.PI * R;

// Gelirin nereye gittiğini gösteren halka: uçları yuvarlak parçalar açılışta dolar
export const MoneyRing: React.FC<{ parts: RingPart[]; children: React.ReactNode }> = ({ parts, children }) => {
  const list = parts.filter((p) => p.value > 0);
  const total = list.reduce((s, p) => s + p.value, 0);
  let start = 0;
  return (
    <div className="relative w-60 h-60 shrink-0 mx-auto">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full h-full -rotate-90" aria-hidden="true">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" strokeWidth={WIDTH} stroke="rgb(255 255 255 / 0.08)" />
        {list.map((p) => {
          const len = (p.value / total) * ROUND;
          // Yuvarlak uçlar çizgiyi uzatır; parça o kadar kısa çizilir ki komşusuna binmesin
          const dash = Math.max(0.1, len - WIDTH - 3);
          const from = start + len / 2 - dash / 2;
          start += len;
          return (
            <circle
              key={p.label}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={p.color}
              strokeWidth={WIDTH}
              strokeLinecap="round"
              strokeDasharray={`${dash} ${ROUND}`}
              strokeDashoffset={-from}
              className="ring-part"
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 px-7 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
};

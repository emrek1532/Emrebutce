import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { PALETTES, readPalette, savePalette } from '../../utils/palette';

// Uygulama rengini seçme: dokununca hemen değişir
export const PalettePicker: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [current, setCurrent] = useState(readPalette);
  return (
    <div role="group" aria-label="Uygulama rengi" className={`flex flex-wrap gap-1 ${className}`}>
      {PALETTES.map((p) => (
        <button
          key={p.id}
          type="button"
          title={p.label}
          aria-label={p.label}
          aria-pressed={current === p.id}
          onClick={() => {
            savePalette(p.id);
            setCurrent(p.id);
          }}
          className="w-11 h-11 flex items-center justify-center"
        >
          <span className="w-8 h-8 rounded-full ring-1 ring-white/40 text-white flex items-center justify-center" style={{ backgroundColor: p.color }}>
            {current === p.id && <Check className="w-4 h-4" strokeWidth={3} />}
          </span>
        </button>
      ))}
    </div>
  );
};

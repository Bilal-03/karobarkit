'use client';
import Decimal from 'decimal.js';
import { useState } from 'react';
import { InputField } from './form-field';
export function DurationField({
  id,
  value,
  onChange,
  error,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const [unit, setUnit] = useState<'months' | 'years'>('years');
  const shown = (() => {
    if (value === '') return '';
    if (unit === 'months') return value;
    try {
      const parsed = new Decimal(value);
      return parsed.div(12).toDecimalPlaces(6).toString();
    } catch {
      return value;
    }
  })();
  return (
    <div className="duration-field">
      <InputField
        id={id}
        label="Duration"
        value={shown}
        inputMode="decimal"
        onChange={(event) => {
          const raw = event.target.value;
          if (unit === 'years' && raw.trim() !== '') {
            try {
              onChange(new Decimal(raw).times(12).toDecimalPlaces(2).toString());
              return;
            } catch {
              onChange(raw);
              return;
            }
          }
          onChange(raw);
        }}
        error={error}
        required
      />
      <label className="sr-only" htmlFor={`${id}-unit`}>
        Duration unit
      </label>
      <select
        id={`${id}-unit`}
        aria-label="Duration unit"
        value={unit}
        onChange={(event) => setUnit(event.target.value as 'months' | 'years')}
      >
        <option value="years">Years</option>
        <option value="months">Months</option>
      </select>
    </div>
  );
}

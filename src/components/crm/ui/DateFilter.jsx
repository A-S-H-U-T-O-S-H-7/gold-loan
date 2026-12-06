'use client';

import { useId, useState } from 'react';

const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export default function DateFilter({ onFilterChange, isDark = false, buttonLabels = { apply: 'Apply', clear: 'Clear' } }) {
  const inputId = useId();
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const currentDate = localToday();
  const hasDate = Boolean(dateRange.start || dateRange.end);

  const changeDate = (field, value) => {
    setDateRange((current) => {
      if (field === 'start') return { start: value, end: value && current.end && value > current.end ? '' : current.end };
      return { ...current, end: value };
    });
  };

  const clear = () => {
    const empty = { start: '', end: '' };
    setDateRange(empty);
    onFilterChange?.({ dateRange: empty });
  };

  const inputClass = `w-full cursor-pointer rounded-lg border-2 px-4 py-2.5 font-medium outline-none focus:ring-2 focus:ring-gold-500/20 ${isDark
    ? 'border-gold-600/50 bg-gray-700 text-white hover:border-gold-500 focus:border-gold-400'
    : 'border-gold-300 bg-white text-gray-900 hover:border-gold-400 focus:border-gold-500'}`;

  return (
    <div className={`mb-6 rounded-xl border p-4 transition-colors duration-300 ${isDark ? 'border-gold-700/30 bg-gray-800/80' : 'border-gold-200 bg-white/80 shadow-sm'}`}>
      <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
        <div>
          <label htmlFor={`${inputId}-from-date`} className={`mb-1.5 block text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>From Date</label>
          <input id={`${inputId}-from-date`} aria-label="From date" type="date" value={dateRange.start} max={currentDate}
            onChange={(event) => changeDate('start', event.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor={`${inputId}-to-date`} className={`mb-1.5 block text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>To Date</label>
          <input id={`${inputId}-to-date`} aria-label="To date" type="date" value={dateRange.end} min={dateRange.start || undefined} max={currentDate}
            onChange={(event) => changeDate('end', event.target.value)} className={inputClass} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => onFilterChange?.({ dateRange })} disabled={!hasDate}
            className={`flex-1 cursor-pointer rounded-lg bg-gradient-to-r px-6 py-2.5 font-semibold text-white shadow-lg transition-all duration-200 hover:scale-105 hover:shadow-xl disabled:scale-100 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${isDark
              ? 'from-gold-500 to-gold-600 hover:from-gold-400 hover:to-gold-500'
              : 'from-gold-500 to-gold-600 hover:from-gold-600 hover:to-gold-700'}`}>{buttonLabels.apply}</button>
          <button type="button" onClick={clear} disabled={!hasDate}
            className={`flex-1 cursor-pointer rounded-lg border px-6 py-2.5 font-medium transition-all duration-200 hover:scale-105 disabled:scale-100 disabled:cursor-not-allowed disabled:opacity-50 ${isDark
              ? 'border-gray-600 bg-gray-700 text-white hover:bg-gray-600'
              : 'border-gray-300 bg-gray-200 text-gray-800 hover:bg-gray-300'}`}>{buttonLabels.clear}</button>
        </div>
      </div>
    </div>
  );
}

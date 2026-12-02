'use client';

import { useMemo, useState } from 'react';
import { CalendarDays, ChevronDown, Info, ReceiptText } from 'lucide-react';
import { calculateRepaymentSchedule } from '@/lib/utils/repaymentSchedule';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const dateLabel = (date) => date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const localToday = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};

export default function RepaymentPreview({ form, isDark }) {
  const [startDate, setStartDate] = useState(localToday);
  const schedule = useMemo(() => calculateRepaymentSchedule({
    amount: form.offeredAmount,
    interestRate: form.interestRate,
    interestRatePeriod: form.interestRatePeriod,
    tenureValue: form.tenureValue,
    tenureUnit: form.tenureUnit,
    repaymentMode: form.repaymentMode,
    startDate,
  }), [form.offeredAmount, form.interestRate, form.interestRatePeriod, form.tenureValue, form.tenureUnit, form.repaymentMode, startDate]);
  const muted = isDark ? 'text-gray-400' : 'text-gray-600';
  const mode = form.repaymentMode;
  const rows = schedule?.rows.filter((row) => mode !== 'BULLET' || row.month === schedule.rows.length) || [];
  const last = schedule?.rows.at(-1);
  const mainLabel = mode === 'BULLET' ? 'One payment at maturity' : mode === 'MONTHLY_INTEREST' ? 'Interest due each month' : 'Monthly EMI';
  const mainAmount = schedule && (mode === 'BULLET' ? last.payment : mode === 'MONTHLY_INTEREST' ? schedule.rows[0].payment : schedule.monthlyPayment);
  const explanation = mode === 'BULLET'
    ? `Pay the full amount on ${last && dateLabel(last.dueDate)}.`
    : mode === 'MONTHLY_INTEREST'
      ? `Pay interest monthly. The final payment of ${money(last?.payment)} includes the principal.`
      : `Pay each month. The final EMI is ${money(last?.payment)} to clear the remaining balance.`;

  return <section aria-label="Repayment estimate" className={`overflow-hidden rounded-xl border ${isDark ? 'border-gray-600 bg-gray-900/30' : 'border-gold-200 bg-white'}`}>
    <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between lg:p-5">
      <div>
        <h3 className={`flex items-center gap-2 font-semibold ${isDark ? 'text-gold-300' : 'text-gold-700'}`}><ReceiptText className="h-4 w-4" />Repayment estimate</h3>
        <p className={`mt-1 text-xs ${muted}`}>Amounts update as you change the offer terms.</p>
      </div>
      <label className="block text-sm font-medium">
        <span className={`mb-1 flex items-center gap-1.5 ${muted}`}><CalendarDays className="h-4 w-4" />Expected disbursement date</span>
        <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={`w-full rounded-lg border px-3 py-2 outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-500/20 ${isDark ? 'border-gray-600 bg-gray-800 text-white' : 'border-gray-300 bg-white text-gray-900'}`} />
      </label>
    </div>
    {!schedule ? <p className={`border-t px-4 py-5 text-sm lg:px-5 ${isDark ? 'border-gray-700' : 'border-gold-100'} ${muted}`}>Enter the offered amount, interest rate and tenure to see repayment amounts. Tenure must be 1–600 months.</p> : <>
      <div className={`grid gap-5 border-t px-4 py-5 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:px-5 ${isDark ? 'border-gray-700' : 'border-gold-100'}`}>
        <div>
          <p className={`text-sm font-medium ${muted}`}>{mainLabel}</p>
          <p className={`mt-1 text-3xl font-bold tracking-tight tabular-nums ${isDark ? 'text-gold-300' : 'text-gold-700'}`}>{money(mainAmount)}</p>
          <p className={`mt-2 text-sm ${muted}`}>{explanation}</p>
        </div>
        <div className={`grid grid-cols-2 gap-4 border-t pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0 ${isDark ? 'border-gray-700' : 'border-gold-100'}`}>
          <div><span className={`block text-xs ${muted}`}>Total interest</span><strong className="mt-1 block text-base tabular-nums">{money(schedule.totalInterest)}</strong></div>
          <div><span className={`block text-xs ${muted}`}>Total to repay</span><strong className="mt-1 block text-base tabular-nums">{money(schedule.totalPayment)}</strong></div>
          <div className="col-span-2"><span className={`block text-xs ${muted}`}>Last estimated due date</span><strong className="mt-1 block text-sm">{dateLabel(last.dueDate)}</strong></div>
        </div>
      </div>
      <details className={`group border-t-2 ${isDark ? 'border-gold-600 bg-gold-900/20' : 'border-gold-400 bg-gold-50'}`}>
        <summary className={`flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 marker:hidden [&::-webkit-details-marker]:hidden lg:px-5 ${isDark ? 'hover:bg-gold-900/40' : 'hover:bg-gold-100'} focus-visible:outline-2 focus-visible:outline-gold-500`}>
          <span className="flex items-center gap-3"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${isDark ? 'bg-gold-700/40 text-gold-300' : 'bg-gold-200 text-gold-800'}`}><ReceiptText className="h-5 w-5" /></span><span><strong className={`block text-sm ${isDark ? 'text-gold-200' : 'text-gold-900'}`}>Payment schedule · {rows.length} {rows.length === 1 ? 'payment' : 'payments'}</strong><span className={`block text-xs ${muted}`}>See every due date, principal and interest amount</span></span></span>
          <span className="flex shrink-0 items-center gap-2 rounded-lg bg-gold-600 px-3 py-2 text-xs font-bold text-white"><span className="group-open:hidden">Show table</span><span className="hidden group-open:inline">Hide table</span><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /></span>
        </summary>
        <div className={`flex items-start gap-2 border-t px-4 py-3 text-xs lg:px-5 ${isDark ? 'border-gray-700 bg-gray-800/40 text-gray-300' : 'border-gold-200 bg-white text-gray-600'}`}><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>Dates are estimates from the selected date. EMI installments are rounded to whole rupees; the final EMI clears the balance. Fees and other charges are excluded.</span></div>
        <div className="max-h-80 overflow-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className={`sticky top-0 ${isDark ? 'bg-gray-800 text-gray-200' : 'bg-gold-100 text-gray-700'}`}><tr><th className="px-4 py-2.5">Payment</th><th className="px-4 py-2.5">Estimated due</th><th className="px-4 py-2.5 text-right">Principal</th><th className="px-4 py-2.5 text-right">Interest</th><th className="px-4 py-2.5 text-right">Amount due</th><th className="px-4 py-2.5 text-right">Balance</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.month} className={`border-t ${isDark ? 'border-gray-700' : 'border-gold-100'}`}><td className="px-4 py-2.5 font-medium">{mode === 'BULLET' ? 'Maturity' : `Month ${row.month}`}</td><td className="whitespace-nowrap px-4 py-2.5">{dateLabel(row.dueDate)}</td><td className="px-4 py-2.5 text-right tabular-nums">{money(row.principal)}</td><td className="px-4 py-2.5 text-right tabular-nums">{money(row.interest)}</td><td className="px-4 py-2.5 text-right font-semibold tabular-nums">{money(row.payment)}</td><td className="px-4 py-2.5 text-right tabular-nums">{money(row.balance)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </>}
  </section>;
}

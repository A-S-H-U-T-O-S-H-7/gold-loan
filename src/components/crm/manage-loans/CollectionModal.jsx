'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CreditCard, X } from 'lucide-react';
import { getCollectionQuote, recordCollection } from '@/lib/services/loanAccountService';
import LoanSoaLink from '@/components/crm/soa/LoanSoaLink';

const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const modeLabels = { BULLET: 'Bullet repayment', MONTHLY_INTEREST: 'Monthly interest', EMI: 'Monthly EMI' };
const modeHelp = {
  BULLET: 'Principal and interest are scheduled at maturity. You can collect a partial or full payment earlier.',
  MONTHLY_INTEREST: 'Interest is scheduled each month; principal is scheduled with the final payment. Early payments are allowed.',
  EMI: 'Each EMI includes scheduled interest and principal. Early payments are allowed.',
};

export default function CollectionModal({ loan, onClose, onSuccess, isDark = false }) {
  const [collectionDate, setCollectionDate] = useState(today);
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ amount: '', method: 'BANK', reference: '', remark: '', requestKey: crypto.randomUUID() });

  useEffect(() => {
    let active = true;
    setLoading(true);
    getCollectionQuote(loan.id, collectionDate).then((data) => {
      if (!active) return;
      setQuote(data);
      setForm((current) => ({ ...current, amount: current.amount || String(Number(data.dueNow) > 0 ? data.dueNow : data.nextInstallmentAmount) }));
    }).catch((error) => {
      if (active) {
        setQuote(null);
        toast.error(error.response?.status === 404
          ? 'Collection is not available on the configured API yet.'
          : error.response?.data?.message || 'Could not calculate the collection amount.');
      }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loan.id, collectionDate]);

  useEffect(() => {
    const onEscape = (event) => { if (event.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [busy, onClose]);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value, requestKey: crypto.randomUUID() }));
  const submit = async (event) => {
    event.preventDefault();
    if (!quote || busy) return;
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > Number(quote.outstanding)) return toast.error('Enter an amount up to the outstanding balance.');
    if (form.method !== 'CASH' && !form.reference.trim()) return toast.error('Enter the bank or UPI transaction reference.');
    setBusy(true);
    try {
      const payment = await recordCollection(loan.id, { ...form, amount: form.amount, collectionDate, reference: form.method === 'CASH' ? '' : form.reference.trim(), remark: form.remark.trim() });
      toast.success(payment.duplicate ? 'This collection was already recorded.' : `Collection recorded: ${money(payment.amount)}`);
      onSuccess();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not record collection.');
    } finally {
      setBusy(false);
    }
  };

  const panel = isDark ? 'border-gray-700 bg-gray-900/40' : 'border-emerald-100 bg-emerald-50/50';
  const input = `w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 ${isDark ? 'border-gray-600 bg-gray-700 text-white' : 'border-gray-300 bg-white text-gray-900'}`;
  const muted = isDark ? 'text-gray-400' : 'text-gray-600';

  return <div role="dialog" aria-modal="true" aria-label={`Collect payment for ${loan.loanNo}`} className="fixed inset-0 z-100 flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm" onClick={() => { if (!busy) onClose(); }}>
    <div className={`flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${isDark ? 'border-emerald-700 bg-gray-800 text-white' : 'border-emerald-300 bg-white text-gray-900'}`} onClick={(event) => event.stopPropagation()}>
      <header className={`flex items-start justify-between gap-3 border-b p-5 ${isDark ? 'border-emerald-700 bg-gray-900' : 'border-emerald-200 bg-emerald-50'}`}>
        <div><h2 className="flex items-center gap-2 text-xl font-bold"><CreditCard className="h-5 w-5 text-emerald-600" />Collection</h2><p className={`mt-1 text-sm ${muted}`}>{loan.customerName} · <LoanSoaLink loanId={loan.id} loanNo={loan.loanNo} isDark={isDark} /> · {modeLabels[loan.repaymentMode] || loan.repaymentMode}</p></div>
        <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="cursor-pointer rounded-lg p-2 hover:bg-gray-500/10"><X className="h-5 w-5" /></button>
      </header>
      <form onSubmit={submit} className="overflow-y-auto p-5">
        {loading ? <p className="py-8 text-center text-sm">Calculating the agreed repayment schedule…</p> : quote ? <>
          <p className={`mb-4 rounded-lg border p-3 text-sm ${panel}`}>{modeHelp[quote.repaymentMode]} Payments are applied to scheduled interest, then charges, then principal. No penalty, bounce, or renewal charge is added.</p>
          <div className={`mb-5 grid gap-3 rounded-xl border p-4 sm:grid-cols-2 ${panel}`}>
            {[
              ['Loan principal', money(quote.principalAmount)], ['Due now', money(quote.dueNow)],
              ['Remaining principal', money(quote.outstandingPrincipal)], ['Remaining scheduled interest', money(quote.outstandingInterest)],
              ['Total scheduled balance', money(quote.outstanding)], ['Next installment due date', quote.nextDueDate ? new Date(quote.nextDueDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'],
            ].map(([label, value]) => <div key={label}><p className={`text-xs ${muted}`}>{label}</p><p className="font-semibold tabular-nums">{value}</p></div>)}
          </div>
          <p className={`mb-4 text-xs ${muted}`}>Due now is the unpaid amount on or before the collection date. The scheduled balance also includes future installments. You can record an early payment even when due now is ₹0.00.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Collection Date *<input required type="date" min={new Date(new Date(loan.disbursementDate).getTime() + 330 * 60000).toISOString().slice(0, 10)} max={today()} value={collectionDate} onChange={(event) => { setCollectionDate(event.target.value); update('amount', ''); }} className={`mt-1 ${input}`} /><span className={`mt-1 block text-xs font-normal ${muted}`}>Date the customer pays; it can be before the next due date.</span></label>
            <label className="text-sm font-medium">Collection Amount *<input required type="number" min="0.01" max={quote.outstanding} step="0.01" value={form.amount} onChange={(event) => update('amount', event.target.value)} className={`mt-1 ${input}`} /></label>
            <label className="text-sm font-medium">Collection By *<select value={form.method} onChange={(event) => update('method', event.target.value)} className={`mt-1 ${input}`}><option value="BANK">By Bank</option><option value="UPI">UPI</option><option value="CASH">By Cash</option></select></label>
            <label className="text-sm font-medium">Transaction Reference {form.method === 'CASH' ? '' : '*'}<input required={form.method !== 'CASH'} disabled={form.method === 'CASH'} value={form.reference} onChange={(event) => update('reference', event.target.value)} placeholder={form.method === 'CASH' ? 'Receipt generated automatically' : 'Enter transaction ID'} className={`mt-1 ${input}`} /></label>
            <label className="text-sm font-medium sm:col-span-2">Remark<input value={form.remark} onChange={(event) => update('remark', event.target.value)} maxLength={1000} className={`mt-1 ${input}`} /></label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs"><span className={muted}>Fill amount:</span>{Number(quote.dueNow) > 0 && <button type="button" onClick={() => update('amount', quote.dueNow)} className="cursor-pointer font-semibold text-emerald-600">Due now {money(quote.dueNow)}</button>}<button type="button" onClick={() => update('amount', quote.outstanding)} className="cursor-pointer font-semibold text-emerald-600">Full balance {money(quote.outstanding)}</button></div>
        </> : <p className="py-8 text-center text-sm text-red-600">Collection details could not be loaded. Close and try again.</p>}
        <footer className="mt-6 flex gap-3 border-t pt-4"><button type="button" onClick={onClose} disabled={busy} className={`flex-1 cursor-pointer rounded-lg border px-4 py-2.5 ${isDark ? 'border-gray-600 bg-gray-700' : 'border-gray-300 bg-gray-100'}`}>Cancel</button><button type="submit" disabled={loading || busy || !quote || Number(quote.outstanding) <= 0} className="flex-1 cursor-pointer rounded-lg bg-emerald-600 px-4 py-2.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Recording…' : 'Submit Collection'}</button></footer>
      </form>
    </div>
  </div>;
}

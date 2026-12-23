'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Building2, CalendarDays, CheckCircle2, CreditCard, FileText, X } from 'lucide-react';
import { getPaymentDocument } from '@/lib/services/crmDisbursementService';
import { ATD_BANK_ACCOUNTS } from '@/lib/config/atdBankAccounts';
import { loanMaturityPreview } from '@/lib/utils/loanMaturityPreview';
import TransactionStatusBadge from '@/components/crm/transaction/TransactionStatusBadge';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const indiaDate = (value = new Date()) => new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0, 10);
const displayDate = (value) => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';

function emptyForm() {
  return { requestKey: crypto.randomUUID(), transactionReference: '', transactionDate: indiaDate(), bankId: '' };
}

export default function TransactionModal({ data, onClose, onRecord, busy = false, isDark = false }) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [busy, onClose]);

  if (!data) return null;
  const { application, disbursement, offer } = data;
  const attempts = disbursement?.attempts || [];
  const successfulAttempt = attempts.find((attempt) => attempt.status === 'SUCCESS');
  const blocked = ['PENDING', 'UNKNOWN', 'SUCCESS'].includes(disbursement?.status);
  const selectedBank = ATD_BANK_ACCOUNTS.find((bank) => bank.id === form.bankId);
  const dueDate = loanMaturityPreview(form.transactionDate, offer?.tenureValue, offer?.tenureUnit);
  const earliestDate = disbursement?.createdAt ? indiaDate(disbursement.createdAt) : '';
  const today = indiaDate();
  const field = `w-full rounded-xl border-2 px-4 py-3 text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/20 ${isDark
    ? 'border-gray-600 bg-gray-700 text-white' : 'border-gray-300 bg-white text-gray-900'}`;
  const readOnlyField = `w-full rounded-xl border-2 px-4 py-3 text-sm ${isDark
    ? 'border-gray-600 bg-gray-700/50 text-gray-300' : 'border-gray-300 bg-gray-100 text-gray-600'}`;
  const fieldLabel = `mb-2 block text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`;
  const iconColor = isDark ? 'text-gray-400' : 'text-gray-500';
  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  const submit = () => {
    if (!form.transactionReference.trim()) return toast.error('Enter the Transaction ID.');
    if (!form.transactionDate || form.transactionDate > today || (earliestDate && form.transactionDate < earliestDate)) {
      return toast.error('Select a transaction date from the transfer preparation date through today.');
    }
    if (!selectedBank) return toast.error('Select the ATD bank.');
    if (!dueDate) return toast.error('The offer tenure is unavailable. Reload this transaction.');
    onRecord({ ...form, bank: selectedBank });
  };

  const openReceipt = async () => {
    if (!successfulAttempt?.receiptAvailable) return;
    const tab = window.open('', '_blank');
    if (tab) {
      tab.opener = null;
      tab.document.title = 'Opening payment receipt';
      tab.document.body.textContent = 'Opening payment receipt...';
    }
    try {
      const blob = await getPaymentDocument(`/crm/disbursement-attempts/receipt/${successfulAttempt.id}`, 30000);
      if (!(blob instanceof Blob) || blob.size === 0) throw new Error('Payment receipt is empty.');
      const url = URL.createObjectURL(blob);
      if (tab) {
        tab.location.replace(url);
        window.setTimeout(() => URL.revokeObjectURL(url), 15 * 60 * 1000);
      } else {
        const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/jpeg' ? 'jpg' : 'pdf';
        const link = document.createElement('a');
        link.href = url;
        link.download = `${application.applicationNo}-transfer-receipt.${extension}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
        toast('Pop-up blocked. The receipt was downloaded instead.');
      }
    } catch (error) {
      if (tab && !tab.closed) tab.close();
      toast.error(error.response?.data?.message || error.message || 'Could not open payment receipt.');
    }
  };

  return <div role="dialog" aria-modal="true" aria-label={`Transaction details for ${application.applicationNo}`}
    className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
    onClick={() => { if (!busy) onClose(); }}>
    <div onClick={(event) => event.stopPropagation()}
      className={`flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 shadow-2xl ${isDark
        ? 'border-emerald-600/50 bg-gray-800 text-gray-100' : 'border-emerald-300 bg-white text-gray-900'}`}>
      <header className={`flex items-center justify-between gap-3 border-b p-6 ${isDark
        ? 'border-emerald-600/50 bg-gradient-to-r from-gray-900 to-gray-800'
        : 'border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50'}`}>
        <div className="flex min-w-0 items-center gap-4">
          <span className={`rounded-lg p-2.5 ${isDark ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-100 text-blue-600'}`}><CreditCard className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h2 className="text-xl font-bold">Transaction Details</h2>
            <p className={`mt-0.5 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
              of {application.name} | {blocked && disbursement?.disbursedAt ? `Disbursed: ${indiaDate(disbursement.disbursedAt)}` : `Application: ${application.applicationNo}`}
              {application.crnNo ? ` | CRN: ${application.crnNo}` : ''}
              {offer?.tenureValue ? ` | Tenure: ${offer.tenureValue} ${offer.tenureUnit === 'YEARS' ? 'years' : 'months'}` : ''}
            </p>
          </div>
        </div>
        <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="cursor-pointer rounded-lg p-2 text-gray-500 hover:bg-gray-500/10 disabled:opacity-50"><X className="h-5 w-5" /></button>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        {blocked ? <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">Recorded transfer</p>
            <TransactionStatusBadge status={disbursement?.status} isDark={isDark} />
          </div>
          <div className={`grid gap-3 rounded-xl border p-4 text-sm sm:grid-cols-2 ${isDark ? 'border-gray-700 bg-gray-900/30' : 'border-gray-200 bg-gray-50'}`}>
            <p><span className="block text-xs text-gray-500">Disbursement amount</span><strong>{money(disbursement?.netPayoutAmount)}</strong></p>
            <p><span className="block text-xs text-gray-500">Transaction ID</span><strong>{successfulAttempt?.transactionReference || '—'}</strong></p>
            <p><span className="block text-xs text-gray-500">Transaction date</span><strong>{displayDate(successfulAttempt?.attemptedAt)}</strong></p>
            <p><span className="block text-xs text-gray-500">ATD bank reference</span><strong>{successfulAttempt?.sendingAccountReference || '—'}</strong></p>
          </div>
          {attempts.length > 1 && <div className="space-y-2">
            <h3 className="text-sm font-semibold">Previous attempts</h3>
            {attempts.map((attempt) => <div key={attempt.id} className={`flex flex-wrap justify-between gap-2 rounded-lg border p-2 text-xs ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
              <span>{attempt.status}</span><span>{displayDate(attempt.attemptedAt)}</span><span>{attempt.transactionReference || attempt.failureReason || '—'}</span>
            </div>)}
          </div>}
          {successfulAttempt?.receiptAvailable && <button type="button" onClick={openReceipt} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-400 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"><FileText className="h-4 w-4" />View payment receipt</button>}
          {!successfulAttempt && <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-600">Payment status must be resolved before another transfer.</p>}
        </div> : <div className="space-y-8">
          <div className="grid gap-6 md:grid-cols-2">
            <label className="min-w-0">
              <span className={fieldLabel}>Disbursement Amount :</span>
              <span className="relative block"><CreditCard className={`pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 ${iconColor}`} />
                <input readOnly value={Number(disbursement?.netPayoutAmount || 0).toFixed(2)} className={`${readOnlyField} pl-10`} /></span>
            </label>
            <label className="min-w-0">
              <span className={fieldLabel}>Transaction Id : <span className="text-red-500">*</span></span>
              <span className="relative block"><CreditCard className={`pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 ${iconColor}`} />
                <input required value={form.transactionReference} onChange={(event) => update('transactionReference', event.target.value)} placeholder="Enter transaction ID" className={`${field} pl-10`} /></span>
            </label>
            <label className="min-w-0">
              <span className={fieldLabel}>Transaction date : <span className="text-red-500">*</span></span>
              <span className="relative block"><CalendarDays className={`pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 ${iconColor}`} />
                <input required type="date" min={earliestDate || undefined} max={today} value={form.transactionDate} onChange={(event) => update('transactionDate', event.target.value)} className={`${field} pl-10`} /></span>
              <span className="mt-2 block text-xs text-gray-500">Choose a date from {earliestDate || 'the transfer preparation date'} through today.</span>
            </label>
            <label className="min-w-0">
              <span className={fieldLabel}>Due date :</span>
              <span className="relative block"><CalendarDays className={`pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 ${iconColor}`} />
                <input readOnly type="date" value={dueDate} className={`${readOnlyField} pl-10`} /></span>
              <span className="mt-2 block text-xs text-gray-500">Auto-calculated from transaction date and offer tenure.</span>
            </label>
          </div>
          <div>
            <h3 className={`mb-5 border-b pb-3 text-lg font-semibold ${isDark ? 'border-emerald-600/30 text-emerald-400' : 'border-emerald-200 text-emerald-600'}`}>ATD Bank Details</h3>
            <div className="grid gap-6 md:grid-cols-2">
              <label className="min-w-0">
                <span className={fieldLabel}>Bank Name : <span className="text-red-500">*</span></span>
                <span className="relative block"><Building2 className={`pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 ${iconColor}`} />
                  <select required value={form.bankId} onChange={(event) => update('bankId', event.target.value)} className={`${field} pl-10`}>
                    <option value="">--Select Bank--</option>
                    {ATD_BANK_ACCOUNTS.map((bank) => <option key={bank.id} value={bank.id}>{bank.label}</option>)}
                  </select></span>
              </label>
              <label className="min-w-0">
                <span className={fieldLabel}>Branch Name :</span>
                <span className="relative block"><Building2 className={`pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 ${iconColor}`} />
                  <input readOnly value={selectedBank?.branchName || ''} placeholder="Auto-filled when bank is selected" className={`${readOnlyField} pl-10`} /></span>
              </label>
            </div>
          </div>
        </div>}
      </div>

      <footer className={`flex gap-4 border-t p-6 ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
        <button type="button" onClick={onClose} disabled={busy} className={`flex-1 cursor-pointer rounded-xl border px-4 py-3 font-medium transition-colors disabled:opacity-50 ${isDark
          ? 'border-gray-600 bg-gray-700 text-gray-200 hover:bg-gray-600'
          : 'border-gray-300 bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>{blocked ? 'Close' : 'Cancel'}</button>
        {!blocked && <button type="button" onClick={submit} disabled={busy || !form.transactionReference.trim() || !form.transactionDate || !selectedBank || !dueDate}
          className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 px-4 py-3 font-medium text-white shadow-lg transition-colors hover:from-blue-600 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
          <CheckCircle2 className="h-4 w-4" />{busy ? 'Submitting...' : 'Submit'}
        </button>}
      </footer>
    </div>
  </div>;
}

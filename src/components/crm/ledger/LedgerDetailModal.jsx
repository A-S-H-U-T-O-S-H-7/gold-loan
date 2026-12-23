'use client';

import { useEffect, useRef, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { FaFilePdf } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { getLedgerPdf } from '@/lib/services/ledgerService';
import LoanSoaLink from '@/components/crm/soa/LoanSoaLink';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';
const entries = [
  { key: 'date', label: 'Date', render: (row) => date(row.date) },
  { key: 'particular', label: 'Particulars', render: (row) => row.particular },
  { key: 'reference', label: 'Reference', render: (row) => row.reference || '—' },
  { key: 'debit', label: 'Debit', render: (row) => row.debit ? money(row.debit) : '—' },
  { key: 'credit', label: 'Credit', render: (row) => row.credit ? money(row.credit) : '—' },
  { key: 'balance', label: 'Running ledger balance', render: (row) => money(row.balance) },
];

export default function LedgerDetailModal({ statement, onClose, isDark }) {
  const { loan, totals, schedule } = statement;
  const cents = (value) => Math.round(Number(value || 0) * 100);
  const remainingPrincipal = schedule.reduce((sum, row) => sum + Math.max(0, cents(row.principalDue) - cents(row.principalPaid)), 0) / 100;
  const remainingInterestCharges = schedule.reduce((sum, row) => sum + Math.max(0, cents(row.interestDue) - cents(row.interestPaid)) + Math.max(0, cents(row.chargesDue) - cents(row.chargesPaid)), 0) / 100;
  const [tab, setTab] = useState('transactions');
  const [pdfUrl, setPdfUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const pdfFrame = useRef(null);
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);
  useEffect(() => {
    const escape = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose]);

  const previewPdf = async () => {
    setBusy(true);
    try {
      const blob = await getLedgerPdf(loan.id);
      setPdfUrl(URL.createObjectURL(blob));
      setTab('pdf');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load the ledger PDF.');
    } finally {
      setBusy(false);
    }
  };
  const downloadPdf = async () => {
    setBusy(true);
    try {
      const url = pdfUrl || URL.createObjectURL(await getLedgerPdf(loan.id));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `ledger-${loan.loanNo}.pdf`;
      anchor.click();
      if (!pdfUrl) setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not download the ledger PDF.');
    } finally {
      setBusy(false);
    }
  };
  const button = `inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-gold-600/50 text-gold-300 hover:bg-gold-500/10' : 'border-gold-300 text-gold-700 hover:bg-gold-50'}`;
  const pdfButton = `inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-red-700 bg-red-900/50 text-red-300 hover:bg-red-800' : 'border-red-200 bg-red-100 text-red-800 hover:bg-red-200'}`;
  const card = `rounded-xl border p-3 ${isDark ? 'border-gold-700/40 bg-gray-800' : 'border-gold-200 bg-gold-50/40'}`;
  const muted = isDark ? 'text-gray-400' : 'text-gray-600';
  const cell = `border-b px-3 py-2 text-left text-sm ${isDark ? 'border-gold-700/30' : 'border-gold-100'}`;

  return <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-2 sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-label={`Ledger for ${loan.loanNo}`} className={`flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${isDark ? 'border-gold-700 bg-gray-900 text-white' : 'border-gold-300 bg-white text-gray-900'}`}>
      <div className={`flex flex-wrap items-center justify-between gap-3 border-b p-4 ${isDark ? 'border-gold-700/40' : 'border-gold-200'}`}>
        <div><h2 className="text-xl font-bold">Ledger · <LoanSoaLink loanId={loan.id} loanNo={loan.loanNo} isDark={isDark} /></h2><p className={`text-sm ${muted}`}>{loan.customerName} · {loan.applicationNo} {loan.crnNo && `· CRN ${loan.crnNo}`}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={previewPdf} disabled={busy} className={pdfButton}><FaFilePdf className="h-4 w-4" />View PDF</button>
          <button type="button" onClick={downloadPdf} disabled={busy} className={pdfButton}><FaFilePdf className="h-4 w-4" />Download PDF</button>
          {pdfUrl && <button type="button" onClick={() => pdfFrame.current?.contentWindow?.print()} className={button}><Printer className="h-4 w-4" />Print</button>}
          <button type="button" onClick={onClose} aria-label="Close ledger" className={button}><X className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="overflow-y-auto p-4">
        <div className={`rounded-xl border p-4 ${isDark ? 'border-gold-700 bg-gray-800/70' : 'border-gold-300 bg-gold-50/60'}`}>
          <h3 className="font-semibold">How the amount left to repay is calculated</h3>
          <div className="mt-3 grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <div><p className={`text-sm ${muted}`}>Principal still unpaid</p><p className="text-xl font-bold">{money(remainingPrincipal)}</p></div>
            <span className={`text-xl ${muted}`}>+</span>
            <div><p className={`text-sm ${muted}`}>Remaining scheduled interest &amp; charges</p><p className="text-xl font-bold">{money(remainingInterestCharges)}</p></div>
            <span className={`text-xl ${muted}`}>=</span>
            <div className={`rounded-lg px-3 py-2 ${isDark ? 'bg-gold-900/40' : 'bg-white'}`}><p className="text-sm font-semibold">Total outstanding</p><p className="text-xl font-bold">{money(loan.totalOutstanding)}</p></div>
          </div>
          <p className={`mt-3 text-sm ${muted}`}>Total outstanding includes scheduled amounts due later. Past due now: {money(loan.overdueAmount)}.</p>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Original loan principal', money(loan.principalAmount)], ['Payments received', money(loan.totalReceived)],
            ['Disbursed', date(loan.disbursementDate)], ['Maturity', date(loan.maturityDate)],
            ['Status', loan.status], ['Branch', loan.branchName || 'Unassigned'],
          ].map(([label, value]) => <div key={label} className={card}><p className={`text-xs font-medium ${muted}`}>{label}</p><p className="mt-1 font-semibold">{value}</p></div>)}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            ['transactions', 'Transactions'], ['schedule', 'Repayment Schedule'], ['pdf', 'PDF Preview'],
          ].map(([key, label]) => <button key={key} type="button" onClick={() => key === 'pdf' && !pdfUrl ? previewPdf() : setTab(key)}
            className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold ${tab === key ? 'bg-gold-500 text-white' : isDark ? 'bg-gray-800 text-gray-300 hover:bg-gray-700' : 'bg-gold-50 text-gray-700 hover:bg-gold-100'}`}>{label}</button>)}
        </div>
        {tab === 'transactions' && <>
          <p className={`my-3 text-sm ${muted}`}>The running ledger balance tracks recorded debits and payments. “Interest on collection” shows the interest portion of a payment; it is not another payment. Final ledger balance: {money(totals.postedBalance)}.</p>
          <div className="overflow-x-auto rounded-xl border border-gold-300/50"><table className="w-full min-w-[850px]"><thead className={isDark ? 'bg-gray-800' : 'bg-gold-50'}><tr>{entries.map((field) => <th key={field.key} className={`${cell} font-bold`}>{field.label}</th>)}</tr></thead>
            <tbody>{statement.entries.map((row) => <tr key={row.id} className={isDark ? 'hover:bg-gray-800' : 'hover:bg-gold-50/50'}>{entries.map((field) => <td key={field.key} className={`${cell} ${field.key === 'debit' ? isDark ? 'text-blue-300' : 'text-blue-700' : field.key === 'credit' ? isDark ? 'text-emerald-300' : 'text-emerald-700' : ''}`}>{field.render(row)}</td>)}</tr>)}</tbody>
          </table></div>
        </>}
        {tab === 'schedule' && <div className="mt-3 overflow-x-auto rounded-xl border border-gold-300/50"><table className="w-full min-w-[900px]"><thead className={isDark ? 'bg-gray-800' : 'bg-gold-50'}><tr>{['#', 'Due Date', 'Principal Due', 'Interest Due', 'Charges Due', 'Principal Paid', 'Interest Paid', 'Charges Paid'].map((label) => <th key={label} className={`${cell} font-bold`}>{label}</th>)}</tr></thead>
          <tbody>{schedule.map((row) => <tr key={row.installmentNo}><td className={cell}>{row.installmentNo}</td><td className={cell}>{date(row.dueDate)}</td><td className={cell}>{money(row.principalDue)}</td><td className={cell}>{money(row.interestDue)}</td><td className={cell}>{money(row.chargesDue)}</td><td className={cell}>{money(row.principalPaid)}</td><td className={cell}>{money(row.interestPaid)}</td><td className={cell}>{money(row.chargesPaid)}</td></tr>)}</tbody>
        </table></div>}
        {tab === 'pdf' && (pdfUrl ? <iframe ref={pdfFrame} src={pdfUrl} title={`Ledger PDF for ${loan.loanNo}`} className="mt-3 h-[65vh] w-full rounded-xl border border-gold-300/50" /> : <p className={`mt-4 text-sm ${muted}`}>{busy ? 'Loading PDF...' : 'Select View PDF to load the statement.'}</p>)}
      </div>
    </section>
  </div>;
}

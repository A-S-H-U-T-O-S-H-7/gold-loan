'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { BarChart3, Download, FileText, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useThemeStore } from '@/lib/store/useThemeStore';
import { getManageApplications } from '@/lib/services/loanAccountService';
import { getSoaData } from '@/lib/services/soaService';
import PageHeader from '@/components/crm/ui/PageHeader';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';
const csvCell = (value) => {
  const safe = String(value ?? '').replace(/^[=+@\-\t\r]/, (match) => `'${match}`);
  return `"${safe.replaceAll('"', '""')}"`;
};
const columns = [
  { key: 'installmentNo', label: 'SN', width: 55, render: (row) => row.installmentNo },
  { key: 'dueDate', label: 'Due Date', width: 120, render: (row) => date(row.dueDate) },
  { key: 'principalDue', label: 'Principal Due', width: 125 },
  { key: 'interestDue', label: 'Interest Due', width: 125 },
  { key: 'chargesDue', label: 'Charges Due', width: 125 },
  { key: 'collectionDates', label: 'Collection Date(s)', width: 175, render: (row) => row.collectionDates.length ? row.collectionDates.map(date).join(', ') : '—' },
  { key: 'collectionReceived', label: 'Collection Received', width: 155 },
  { key: 'principalPaid', label: 'Principal Adjusted', width: 150 },
  { key: 'interestPaid', label: 'Interest Adjusted', width: 145 },
  { key: 'chargesPaid', label: 'Charges Adjusted', width: 145 },
  { key: 'principalRemaining', label: 'Principal Balance', width: 145 },
  { key: 'interestRemaining', label: 'Interest Balance', width: 145 },
  { key: 'chargesRemaining', label: 'Charges Balance', width: 145 },
  { key: 'totalRemaining', label: 'Total Scheduled Balance', width: 180 },
];
const amountKeys = new Set(['principalDue', 'interestDue', 'chargesDue', 'collectionReceived', 'principalPaid', 'interestPaid', 'chargesPaid', 'principalRemaining', 'interestRemaining', 'chargesRemaining', 'totalRemaining']);
const value = (column, row) => column.render ? column.render(row) : amountKeys.has(column.key) ? money(row[column.key]) : row[column.key];

export default function SoaPage() {
  const params = useSearchParams();
  const id = params.get('id');
  const loanNo = params.get('loanNo');
  const isDark = useThemeStore((state) => state.theme) === 'dark';
  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      setStatement(null);
      try {
        let loanId = id;
        if (!loanId && loanNo) {
          const result = await getManageApplications({ page: 1, per_page: 10, search_by: 'loan_no', search_value: loanNo });
          loanId = result.data?.find((loan) => loan.loanNo === loanNo)?.id;
        }
        if (!loanId || !/^\d+$/.test(String(loanId))) throw new Error('A valid loan number is required to open the statement.');
        const data = await getSoaData(loanId);
        if (active) setStatement(data);
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.message || requestError.message || 'Could not load the statement of account.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [id, loanNo]);

  const exportCsv = () => {
    if (!statement) return;
    const { loan, rows } = statement;
    const summary = [
      ['Statement of Account'], ['Loan No.', loan.loanNo], ['Application No.', loan.applicationNo], ['CRN No.', loan.crnNo],
      ['Customer', loan.customerName], ['Principal', loan.principalAmount],
      ['Outstanding', loan.totalOutstanding], [],
    ];
    const lines = [
      ...summary.map((row) => row.map(csvCell).join(',')),
      columns.map((column) => csvCell(column.label)).join(','),
      ...rows.map((row) => columns.map((column) => csvCell(column.render ? column.render(row) : row[column.key])).join(',')),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `SOA-${loan.loanNo}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success('Statement of account exported.');
  };
  const button = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-gold-600 text-gold-300 hover:bg-gold-500/10' : 'border-gold-300 bg-white text-gold-700 hover:bg-gold-50'}`;
  const card = `rounded-xl border p-3 ${isDark ? 'border-gold-700/40 bg-gray-800' : 'border-gold-200 bg-white'}`;
  const muted = isDark ? 'text-gray-400' : 'text-gray-600';
  const cell = `border-r px-2 py-3 text-center text-sm last:border-r-0 ${isDark ? 'border-gold-600/40' : 'border-gold-300/60'}`;
  const statusTone = (key) => key === 'collectionReceived' ? isDark ? 'font-semibold text-emerald-300' : 'font-semibold text-emerald-700'
    : key === 'totalRemaining' ? isDark ? 'font-semibold text-gold-300' : 'font-semibold text-gold-700'
      : key === 'interestDue' || key === 'chargesDue' ? isDark ? 'text-rose-300' : 'text-rose-700'
        : key === 'principalPaid' ? isDark ? 'text-blue-300' : 'text-blue-700' : '';

  return <div className={`min-h-screen w-full min-w-0 max-w-full overflow-x-hidden p-3 sm:p-4 md:p-6 ${isDark ? 'bg-gray-900 text-white' : 'bg-gold-50/30 text-gray-900'}`}>
    <PageHeader title="Statement of Account" isDark={isDark} actions={statement && <>
      <button type="button" onClick={() => setShowSummary(true)} className={button}><BarChart3 className="h-4 w-4" />Summary</button>
      <button type="button" onClick={exportCsv} className={button}><Download className="h-4 w-4" />Export CSV</button>
    </>} />
    {loading && <p role="status" className={`rounded-xl border p-8 text-center ${card}`}>Loading statement of account...</p>}
    {!loading && error && <div role="alert" className={`rounded-xl border p-8 text-center ${isDark ? 'border-red-700 bg-red-900/20 text-red-200' : 'border-red-200 bg-red-50 text-red-700'}`}><p className="font-semibold">Could not open the statement</p><p className="mt-2 text-sm">{error}</p></div>}
    {!loading && statement && <>
      <p className={`mb-4 text-sm ${muted}`}>{statement.loan.applicationNo} · {statement.loan.loanNo} · {statement.loan.customerName}</p>
      <section className={`mb-5 rounded-2xl border-2 p-4 ${isDark ? 'border-gold-700/50 bg-gray-800' : 'border-gold-300 bg-white'}`}>
        <h2 className={`mb-4 flex items-center gap-2 border-b pb-3 text-lg font-bold ${isDark ? 'border-gold-700/40 text-gold-300' : 'border-gold-200 text-gold-700'}`}><FileText className="h-5 w-5" />Loan Details</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          {[
            ['Loan No.', statement.loan.loanNo], ['Application No.', statement.loan.applicationNo], ['CRN No.', statement.loan.crnNo || '—'],
            ['Customer', statement.loan.customerName], ['Mobile', statement.loan.mobile || '—'],
            ['Branch', statement.loan.branchName || 'Unassigned'], ['Status', statement.loan.status],
            ['Disbursed', date(statement.loan.disbursementDate)], ['Maturity', date(statement.loan.maturityDate)],
            ['Principal', money(statement.loan.principalAmount)],
            ['Net Payout', money(statement.loan.netAmountTransferred)],
            ['Interest Rate', `${statement.loan.interestRate}% ${statement.loan.interestRatePeriod?.toLowerCase() || ''}`],
            ['Tenure', `${statement.loan.tenureValue} ${statement.loan.tenureUnit?.toLowerCase() || ''}`],
            ['Repayment Mode', statement.loan.repaymentMode?.replaceAll('_', ' ') || '—'],
            ['Processing Fee', money(statement.loan.processingFeeAmount)],
            ['Total Collected', money(statement.loan.totalReceived)],
            ['Outstanding', money(statement.loan.totalOutstanding)],
            ['Overdue', money(statement.loan.overdueAmount)],
            ['Next Due Date', date(statement.loan.nextDueDate)],
          ].map(([label, content]) => <div key={label} className={card}><p className={`text-xs font-medium ${muted}`}>{label}</p><p className="mt-1 break-words font-semibold">{content}</p></div>)}
        </div>
      </section>
      <section className={`overflow-hidden rounded-2xl border-2 shadow-xl ${isDark ? 'border-gold-700/50 bg-gray-800' : 'border-gold-300 bg-white'}`}>
        <div className="border-b border-gold-300/40 px-4 py-3"><h2 className="font-bold">Installment Statement</h2><p className={`text-xs ${muted}`}>Amounts are grouped by installment and include the collections allocated to each installment.</p></div>
        <div className="max-w-full overflow-x-auto" role="region" aria-label="Statement of account installment table" tabIndex={0}>
          <table className="w-full min-w-max"><thead className={isDark ? 'bg-gradient-to-r from-gray-900 to-gray-800' : 'bg-gradient-to-r from-gold-50 to-amber-50'}><tr>{columns.map((column) => <th key={column.key} scope="col" style={{ minWidth: column.width }} className={`${cell} font-bold`}>{column.label}</th>)}</tr></thead>
            <tbody>{statement.rows.map((row, index) => <tr key={row.installmentNo} className={`border-b ${isDark ? 'border-gold-700/30 hover:bg-gray-700/50' : 'border-gold-100 hover:bg-gold-50/50'} ${index % 2 ? isDark ? 'bg-gray-800/30' : 'bg-gold-50/30' : ''}`}>{columns.map((column) => <td key={column.key} className={`${cell} whitespace-nowrap ${statusTone(column.key)}`}>{value(column, row)}</td>)}</tr>)}</tbody>
          </table>
        </div>
        {!statement.rows.length && <p className={`p-8 text-center text-sm ${muted}`}>No repayment schedule is available.</p>}
      </section>
      <section className={`mt-5 overflow-hidden rounded-2xl border-2 ${isDark ? 'border-gold-700/50 bg-gray-800' : 'border-gold-300 bg-white'}`}>
        <div className="border-b border-gold-300/40 px-4 py-3"><h2 className="font-bold">Collections</h2></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[800px]"><thead className={isDark ? 'bg-gray-900' : 'bg-gold-50'}><tr>{['Date', 'Reference', 'Method', 'Amount', 'Principal', 'Interest', 'Charges'].map((label) => <th key={label} className={`${cell} font-bold`}>{label}</th>)}</tr></thead>
          <tbody>{statement.payments.map((payment) => {
            const allocated = (key) => (payment.allocations || []).filter((part) => part.component === key).reduce((sum, part) => sum + Number(part.amount || 0), 0);
            return <tr key={payment.id} className={isDark ? 'border-b border-gold-700/30' : 'border-b border-gold-100'}><td className={cell}>{date(payment.receivedAt)}</td><td className={`${cell} font-mono`}>{payment.reference}</td><td className={cell}>{payment.method}</td><td className={`${cell} font-semibold text-emerald-600`}>{money(payment.amount)}</td><td className={cell}>{money(allocated('PRINCIPAL'))}</td><td className={cell}>{money(allocated('INTEREST'))}</td><td className={cell}>{money(allocated('CHARGES'))}</td></tr>;
          })}</tbody></table></div>
        {!statement.payments.length && <p className={`p-6 text-center text-sm ${muted}`}>No collections recorded.</p>}
      </section>
      {showSummary && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-3" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowSummary(false); }}>
        <section role="dialog" aria-modal="true" aria-label="SOA summary" className={`w-full max-w-3xl rounded-2xl border p-4 shadow-2xl ${isDark ? 'border-gold-700 bg-gray-900' : 'border-gold-300 bg-white'}`}>
          <div className="mb-4 flex items-center justify-between"><div><h2 className="text-xl font-bold">SOA Summary</h2><p className={`text-sm ${muted}`}>{statement.loan.customerName} · {statement.loan.loanNo}</p></div><button type="button" onClick={() => setShowSummary(false)} aria-label="Close summary" className={button}><X className="h-4 w-4" /></button></div>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {[
              ['Principal', statement.totals.principalDue], ['Interest Scheduled', statement.totals.interestDue], ['Charges Scheduled', statement.totals.chargesDue],
              ['Principal Adjusted', statement.totals.principalPaid], ['Interest Adjusted', statement.totals.interestPaid], ['Charges Adjusted', statement.totals.chargesPaid],
              ['Collection Received', statement.totals.collectionReceived], ['Current Outstanding', statement.loan.totalOutstanding], ['Current Overdue', statement.loan.overdueAmount],
            ].map(([label, amount]) => <div key={label} className={card}><p className={`text-xs ${muted}`}>{label}</p><p className="mt-1 font-bold">{money(amount)}</p></div>)}
          </div>
        </section>
      </div>}
    </>}
  </div>;
}

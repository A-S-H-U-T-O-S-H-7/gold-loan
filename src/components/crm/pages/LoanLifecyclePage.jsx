'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Download, Eye, FileText, RefreshCw, ReceiptText } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '@/components/crm/ui/PageHeader';
import Pagination from '@/components/crm/ui/Pagination';
import CallButton from '@/components/crm/ui/CallButton';
import ApplicationListFilters from '@/components/crm/application-list/ApplicationListFilters';
import useApplicationList from '@/components/crm/application-list/useApplicationList';
import useStaffBranch from '@/components/crm/application-list/useStaffBranch';
import LoanSoaLink from '@/components/crm/soa/LoanSoaLink';
import ManageLoansModal from '@/components/crm/manage-loans/ManageLoansModal';
import { getLoanAccountDetail, getLoanPayments, getLoanSchedule } from '@/lib/services/loanAccountService';
import { getLifecycleLoans } from '@/lib/services/loanLifecycleService';
import { useThemeStore } from '@/lib/store/useThemeStore';

const loaders = { active: getLifecycleLoans('active'), closed: getLifecycleLoans('closed') };
const searchOptions = [
  { value: 'all', label: 'All fields' },
  { value: 'loan_no', label: 'Loan No.' },
  { value: 'application_no', label: 'Application No.' },
  { value: 'name', label: 'Customer' },
  { value: 'mobile', label: 'Mobile' },
];
const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';
const csvCell = (value) => {
  const safe = String(value ?? '').replace(/^[=+@\-\t\r]/, (match) => `'${match}`);
  return `"${safe.replaceAll('"', '""')}"`;
};
function saveCsv(rows, type) {
  const headings = ['Loan No.', 'Application No.', 'CRN No.', 'Customer', 'Mobile', 'Branch', 'Disbursed', 'Maturity', 'Principal', 'Collected', 'Outstanding', 'Status'];
  const values = (row) => [row.loanNo, row.applicationNo, row.crnNo, row.customerName, row.mobile, row.branchName, date(row.disbursementDate), date(row.maturityDate), row.principalAmount, row.totalReceived, row.totalOutstanding, row.status];
  const lines = [headings.map(csvCell).join(','), ...rows.map((row) => values(row).map(csvCell).join(','))];
  const url = URL.createObjectURL(new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${type}-loans-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default function LoanLifecyclePage({ type }) {
  const isDark = useThemeStore((state) => state.theme) === 'dark';
  const list = useApplicationList(loaders[type]);
  const branch = useStaffBranch();
  const [selected, setSelected] = useState(null);
  const [opening, setOpening] = useState(null);
  const [exporting, setExporting] = useState(false);
  const title = type === 'active' ? 'Active Loans' : 'Closed Loans';
  const summary = list.summary || { principal: 0, collected: 0, outstanding: 0, dueSoon: 0 };
  const button = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-gold-700 bg-gray-800 text-gold-300 hover:bg-gray-700' : 'border-gold-300 bg-white text-gold-800 hover:bg-gold-50'}`;
  const iconButton = `inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-blue-700 bg-blue-900/50 text-blue-300 hover:bg-blue-800' : 'border-blue-200 bg-blue-100 text-blue-800 hover:bg-blue-200'}`;
  const cell = `whitespace-nowrap border-r px-2 py-3 text-center text-sm last:border-r-0 ${isDark ? 'border-gold-700/40' : 'border-gold-200'}`;
  const card = `rounded-xl border p-4 ${isDark ? 'border-gold-700/50 bg-gray-800' : 'border-gold-200 bg-white'}`;
  const metric = (label, value, tone = '') => <div className={card}><p className={`mb-1 text-xs font-semibold uppercase tracking-wide ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{label}</p><p className={`text-xl font-bold ${tone}`}>{value}</p></div>;

  const openLoan = async (row, section = 'details') => {
    setOpening(row.id);
    try {
      const [detail, schedule, payments] = await Promise.all([
        getLoanAccountDetail(row.id), getLoanSchedule(row.id), getLoanPayments(row.id),
      ]);
      setSelected({ detail, schedule, payments, section });
    } catch (error) { toast.error(error.response?.data?.message || 'Could not load loan details.'); }
    finally { setOpening(null); }
  };
  const exportCsv = async () => {
    setExporting(true);
    try {
      const result = await loaders[type]({
        export_all: true,
        date_from: list.dates.start, date_to: list.dates.end,
        ...(list.branchId ? { branch_id: list.branchId } : {}),
        ...(list.search ? list.searchField && list.searchField !== 'all'
          ? { search_by: list.searchField, search_value: list.search }
          : { search: list.search } : {}),
      });
      if (!result.data.length) return toast.error('No loans to export.');
      saveCsv(result.data, type);
      toast.success(`${result.data.length} loans exported.`);
    } catch (error) { toast.error(error.response?.data?.message || 'Could not export loans.'); }
    finally { setExporting(false); }
  };

  return <div className={`min-h-screen min-w-0 max-w-full overflow-x-hidden p-3 sm:p-4 md:p-6 ${isDark ? 'bg-gray-900 text-white' : 'bg-gold-50/30 text-gray-900'}`}>
    <PageHeader title={title} count={list.pagination.total} isDark={isDark} actions={<>
      <button type="button" className={button} onClick={list.refresh} disabled={list.loading}><RefreshCw className={`h-4 w-4 ${list.loading ? 'animate-spin' : ''}`} />Refresh</button>
      <button type="button" className={button} onClick={exportCsv} disabled={exporting || list.loading || !list.pagination.total}><Download className="h-4 w-4" />{exporting ? 'Exporting...' : 'Export CSV'}</button>
    </>} />
    <p className={`mb-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
      {type === 'active' ? 'Unpaid loans within their agreed tenure. Loans move to Overdue after maturity if a balance remains.' : 'Loans fully repaid and closed. Open the statement or repayment history, and check the gold handover queue.'}
    </p>
    <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {metric('Loans', list.pagination.total || 0, isDark ? 'text-gold-300' : 'text-gold-700')}
      {metric('Principal', money(summary.principal), isDark ? 'text-blue-300' : 'text-blue-700')}
      {metric(type === 'active' ? 'Outstanding' : 'Collected', money(type === 'active' ? summary.outstanding : summary.collected), isDark ? 'text-emerald-300' : 'text-emerald-700')}
      {metric(type === 'active' ? 'Maturing in 30 days' : 'Remaining balance', type === 'active' ? summary.dueSoon : money(summary.outstanding), isDark ? 'text-amber-300' : 'text-amber-700')}
    </div>
    <p className={`mb-2 text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Date range filters the disbursement date.</p>
    <ApplicationListFilters list={list} isDark={isDark} branchName={branch} matchPendingStyle compact searchOptions={searchOptions} searchPlaceholder="Search loan no., application no., customer or mobile..." />
    {list.error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{list.error}</p>}
    <div className={`overflow-hidden rounded-2xl border-2 shadow-lg ${isDark ? 'border-gold-700/50 bg-gray-800' : 'border-gold-200 bg-white'}`}>
      <div className="overflow-x-auto" role="region" aria-label={`${title} table`} tabIndex={0}><table className="w-full min-w-max">
        <thead className={isDark ? 'border-b-2 border-gold-700 bg-gray-950 text-gold-300' : 'border-b-2 border-gold-300 bg-gold-50 text-gold-900'}><tr>
          {['SN', 'Call', 'Loan No.', 'CRN No.', 'Customer', 'Branch', 'Disbursed', 'Maturity', type === 'active' ? 'Next due' : 'Closed', 'Principal', 'Collected', 'Outstanding', 'Status', 'Actions'].map((heading) => <th key={heading} className={`${cell} text-xs font-bold uppercase`}>{heading}</th>)}
        </tr></thead>
        <tbody>{list.applications.map((row, index) => <tr key={row.id} className={`border-t ${isDark ? 'border-gold-700/40 hover:bg-gray-700/60' : 'border-gold-100 hover:bg-gold-50/60'}`}>
          <td className={cell}>{(list.page - 1) * list.perPage + index + 1}</td>
          <td className={cell}><CallButton mobile={row.mobile} isDark={isDark} /></td>
          <td className={cell}><LoanSoaLink loanId={row.id} loanNo={row.loanNo} isDark={isDark} /></td>
          <td className={`${cell} font-mono font-semibold`}>{row.crnNo || '—'}</td>
          <td className={`${cell} font-medium`}>{row.customerName}</td>
          <td className={cell}>{row.branchName || '—'}</td>
          <td className={cell}>{date(row.disbursementDate)}</td>
          <td className={cell}>{date(row.maturityDate)}</td>
          <td className={cell}>{date(type === 'active' ? row.nextDueDate : row.closedAt)}</td>
          <td className={`${cell} ${isDark ? 'text-blue-300' : 'text-blue-700'}`}>{money(row.principalAmount)}</td>
          <td className={`${cell} ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>{money(row.totalReceived)}</td>
          <td className={`${cell} font-semibold ${type === 'active' ? isDark ? 'text-amber-300' : 'text-amber-700' : isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>{money(row.totalOutstanding)}</td>
          <td className={cell}><span className={`rounded-full px-2 py-1 text-xs font-semibold ${type === 'closed' ? isDark ? 'bg-emerald-900/50 text-emerald-300' : 'bg-emerald-100 text-emerald-700' : row.status === 'OVERDUE' ? isDark ? 'bg-amber-900/50 text-amber-300' : 'bg-amber-100 text-amber-800' : isDark ? 'bg-gold-900/40 text-gold-300' : 'bg-gold-100 text-gold-800'}`}>{type === 'closed' ? 'CLOSED' : row.status === 'OVERDUE' ? 'INSTALLMENT DUE' : 'ACTIVE'}</span></td>
          <td className={cell}><div className="flex items-center justify-center gap-2">
            <button type="button" className={iconButton} onClick={() => openLoan(row)} disabled={opening === row.id} title="View loan" aria-label={`View ${row.loanNo}`}><Eye className="h-4 w-4" /></button>
            <button type="button" className={button} onClick={() => openLoan(row, 'payments')} disabled={opening === row.id} title="Repayment and payments"><ReceiptText className="h-4 w-4" />Payments</button>
            {type === 'active' ? <Link className="inline-flex cursor-pointer items-center rounded-lg bg-gold-600 px-3 py-2 text-sm font-semibold text-white hover:bg-gold-700" href={`/crm/collect-payment?id=${row.id}`}>Collect</Link>
              : <Link className={button} href="/crm/gold-release">Gold release</Link>}
          </div></td>
        </tr>)}</tbody>
      </table></div>
      {!list.applications.length && <div className={`flex flex-col items-center gap-2 py-12 text-center text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}><FileText className="h-10 w-10 opacity-50" />{list.loading ? 'Loading loans...' : list.error ? 'Could not load loans.' : `No ${type} loans found.`}</div>}
      {list.pagination.total_pages > 0 && <Pagination currentPage={list.page} totalPages={list.pagination.total_pages} onPageChange={list.setPage} totalItems={list.pagination.total} itemsPerPage={list.perPage} onPageSizeChange={list.setPerPage} pageSizeOptions={[10, 20, 50, 100]} isDark={isDark} />}
    </div>
    <ManageLoansModal isOpen={!!selected} loan={selected} onClose={() => setSelected(null)} isDark={isDark} />
  </div>;
}

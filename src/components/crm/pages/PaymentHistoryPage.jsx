'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { Download, FileText, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { useThemeStore } from '@/lib/store/useThemeStore';
import { getCollectionReport, getLoanAccountDetail } from '@/lib/services/loanAccountService';
import useApplicationList from '@/components/crm/application-list/useApplicationList';
import ApplicationListFilters from '@/components/crm/application-list/ApplicationListFilters';
import Pagination from '@/components/crm/ui/Pagination';
import PageHeader from '@/components/crm/ui/PageHeader';
import LoanSoaLink from '@/components/crm/soa/LoanSoaLink';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';
const modes = { BULLET: 'Bullet', MONTHLY_INTEREST: 'Monthly Interest', EMI: 'EMI' };
const columns = [
  { key: 'sn', label: 'SN', width: 45 },
  { key: 'collectionDate', label: 'Collection Date', width: 115 },
  { key: 'applicationNo', label: 'Application No.', width: 125 },
  { key: 'loanNo', label: 'Loan No.', width: 110 },
  { key: 'customerName', label: 'Name', width: 135 },
  { key: 'repaymentMode', label: 'Repayment Mode', width: 125 },
  { key: 'disbursementDate', label: 'Disbursement Date', width: 130 },
  { key: 'transactionDate', label: 'Transaction Date', width: 125 },
  { key: 'dueDate', label: 'Due Date', width: 100 },
  { key: 'principal', label: 'Principal', width: 105 },
  { key: 'interest', label: 'Interest', width: 100 },
  { key: 'charges', label: 'Charges', width: 100 },
  { key: 'amount', label: 'Collection Amount', width: 135 },
  { key: 'method', label: 'Payment Method', width: 115 },
  { key: 'reference', label: 'Transaction Reference', width: 155 },
  { key: 'receivedBy', label: 'Recorded By', width: 115 },
];
const amountKeys = ['principal', 'interest', 'charges', 'amount'];
const displayValue = (item, key, index) => {
  if (key === 'sn') return index + 1;
  if (['collectionDate', 'disbursementDate', 'transactionDate', 'dueDate'].includes(key)) return date(item[key]);
  if (amountKeys.includes(key)) return money(item[key]);
  if (key === 'repaymentMode') return modes[item[key]] || item[key] || '—';
  if (key === 'receivedBy') return item.receivedByAdminName || (item.receivedByAdminId ? `Admin #${item.receivedByAdminId}` : '—');
  return item[key] || '—';
};
const valueColor = (item, key, isDark) => {
  if (key === 'sn' || key === 'applicationNo' || key === 'loanNo') return isDark ? 'font-semibold text-gold-300' : 'font-semibold text-gold-700';
  if (key === 'principal') return isDark ? 'font-semibold text-blue-300' : 'font-semibold text-blue-700';
  if (key === 'interest') return isDark ? 'font-semibold text-cyan-300' : 'font-semibold text-teal-700';
  if (key === 'charges' && Number(item.charges) > 0) return isDark ? 'font-semibold text-rose-300' : 'font-semibold text-rose-700';
  if (key === 'amount') return isDark ? 'font-bold text-emerald-300' : 'font-bold text-emerald-700';
  return isDark ? 'text-gray-200' : 'text-gray-800';
};
const totalColor = (key, isDark) => ({
  amount: isDark ? 'text-emerald-300' : 'text-emerald-700',
  principal: isDark ? 'text-blue-300' : 'text-blue-700',
  interest: isDark ? 'text-cyan-300' : 'text-teal-700',
  charges: isDark ? 'text-rose-300' : 'text-rose-700',
})[key];

export default function PaymentHistoryPage() {
  const isDark = useThemeStore((state) => state.theme) === 'dark';
  const loanDetails = useRef(new Map());
  const loadReport = useCallback(async (params) => {
    const result = await getCollectionReport(params);
    const rows = result.data || [];
    const ids = [...new Set(rows.map((row) => row.loanId).filter(Boolean))];
    for (let offset = 0; offset < ids.length; offset += 10) {
      await Promise.all(ids.slice(offset, offset + 10).map(async (id) => {
        if (loanDetails.current.has(id)) return;
        try {
          loanDetails.current.set(id, await getLoanAccountDetail(id));
        } catch {
          // Keep the collection row visible if its loan detail cannot be loaded.
        }
      }));
    }
    return { ...result, data: rows.map((row) => {
      const loan = loanDetails.current.get(row.loanId);
      return { ...row, disbursementDate: loan?.disbursementDate || null, transactionDate: row.collectionDate };
    }) };
  }, []);
  const list = useApplicationList(loadReport);
  const [exporting, setExporting] = useState(false);
  const totals = useMemo(() => list.applications.reduce((sum, item) => {
    amountKeys.forEach((key) => { sum[key] += Number(item[key] || 0); });
    return sum;
  }, { principal: 0, interest: 0, charges: 0, amount: 0 }), [list.applications]);

  const exportReport = async () => {
    setExporting(true);
    try {
      const rows = [];
      const filters = { ...(list.search ? { search: list.search } : {}), date_from: list.dates.start, date_to: list.dates.end };
      let page = 1;
      let totalPages = 1;
      do {
        const result = await loadReport({ ...filters, page, per_page: 100 });
        rows.push(...(result.data || []));
        totalPages = result.pagination?.total_pages || 0;
        page += 1;
      } while (page <= totalPages);
      if (!rows.length) {
        toast.error('No collections to export.');
        return;
      }
      const csvCell = (value) => {
        const safe = String(value ?? '').replace(/^[=+@\-\t\r]/, (match) => `'${match}`);
        return `"${safe.replaceAll('"', '""')}"`;
      };
      const lines = [columns.map((column) => csvCell(column.label)).join(',')];
      rows.forEach((item, index) => lines.push(columns.map((column) => csvCell(displayValue(item, column.key, index))).join(',')));
      const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `collection-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(`${rows.length} collections exported.`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not export collections.');
    } finally {
      setExporting(false);
    }
  };

  const buttonStyle = `inline-flex items-center justify-center gap-2 rounded border px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-gold-600 text-gold-300 hover:bg-gold-500/10' : 'border-gold-300 bg-white text-gold-700 hover:bg-gold-50'}`;
  const cellStyle = `border-r px-2 py-3 text-center text-sm last:border-r-0 ${isDark ? 'border-gold-600/40' : 'border-gold-300/60'}`;

  return <div className={`min-h-screen w-full min-w-0 max-w-full overflow-x-hidden p-3 sm:p-4 md:p-6 ${isDark ? 'bg-gray-900 text-white' : 'bg-gold-50/30 text-gray-900'}`}>
    <PageHeader title="Collection Reporting" count={list.pagination.total} isDark={isDark} actions={<>
      <button type="button" onClick={list.refresh} disabled={list.loading} className={buttonStyle}><RefreshCw className={`h-4 w-4 ${list.loading ? 'animate-spin' : ''}`} />Refresh</button>
      <button type="button" onClick={exportReport} disabled={exporting || list.loading || !list.pagination.total} className={buttonStyle}><Download className="h-4 w-4" />{exporting ? 'Exporting...' : 'Export CSV'}</button>
    </>} />
    <ApplicationListFilters list={list} isDark={isDark} showBranch={false} compact
      searchOptions={[{ value: 'all', label: 'All fields' }]}
      searchPlaceholder="Search loan no., application no., name, or reference..." />
    {list.error && <p role="alert" className="mb-4 text-sm text-red-600">{list.error}</p>}
    <div className="mb-5">
      <p className={`mb-2 text-sm font-medium ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Current page totals</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Collection Amount', 'amount'], ['Principal', 'principal'],
          ['Interest', 'interest'], ['Charges', 'charges'],
        ].map(([label, key]) => <div key={key} className={`rounded-xl border p-3 ${isDark ? 'border-gold-700/50 bg-gray-800' : 'border-gold-300 bg-white'}`}>
          <p className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{label}</p>
          <p className={`mt-1 text-lg font-bold tabular-nums ${totalColor(key, isDark)}`}>{money(totals[key])}</p>
        </div>)}
      </div>
    </div>
    <div className={`min-w-0 max-w-full overflow-hidden rounded-2xl border-2 shadow-2xl ${isDark ? 'border-gold-700/50 bg-gray-800 shadow-gold-900/20' : 'border-gold-300 bg-white shadow-gold-500/10'}`}>
      <div className="max-w-full overflow-x-auto overscroll-x-contain" role="region" aria-label="Collection reporting table, scroll horizontally to view all columns" tabIndex={0}>
        <table className="w-full min-w-max">
          <thead className={`border-b-2 ${isDark ? 'border-gold-600/50 bg-gradient-to-r from-gray-900 to-gray-800' : 'border-gold-300 bg-gradient-to-r from-gold-50 to-amber-50'}`}>
            <tr>{columns.map((column) => <th key={column.key} scope="col" style={{ minWidth: column.width }} className={`${cellStyle} font-bold ${isDark ? 'text-gray-100' : 'text-gray-700'}`}>{column.label}</th>)}</tr>
          </thead>
          <tbody>{list.applications.map((item, index) => <tr key={item.id} className={`border-b transition-colors ${isDark ? `border-gold-700/30 ${index % 2 ? 'bg-gray-800/30' : 'bg-gray-800/50'} hover:bg-gray-700/50` : `border-gold-100 ${index % 2 ? 'bg-gold-50/30' : 'bg-white'} hover:bg-gold-50/50`}`}>
            {columns.map((column) => <td key={column.key} className={`${cellStyle} whitespace-nowrap ${valueColor(item, column.key, isDark)} ${amountKeys.includes(column.key) ? 'tabular-nums' : ''} ${['applicationNo', 'loanNo', 'reference'].includes(column.key) ? 'font-mono' : ''}`}>
              {column.key === 'loanNo' ? <LoanSoaLink loanId={item.loanId} loanNo={item.loanNo} isDark={isDark} /> : displayValue(item, column.key, (list.page - 1) * list.perPage + index)}
            </td>)}
          </tr>)}
            {list.applications.length > 0 && <tr className={`border-t-2 font-semibold ${isDark ? 'border-gold-600/50 bg-gray-700 text-gold-300' : 'border-gold-300 bg-gold-50 text-gold-700'}`}>
              {columns.map((column) => <td key={column.key} className={`${cellStyle} ${amountKeys.includes(column.key) ? totalColor(column.key, isDark) : ''}`}>{column.key === 'customerName' ? 'PAGE TOTAL' : amountKeys.includes(column.key) ? money(totals[column.key]) : ''}</td>)}
            </tr>}
          </tbody>
        </table>
      </div>
      {list.applications.length === 0 && <div className={`flex flex-col items-center gap-3 py-12 text-center ${isDark ? 'text-gray-400' : 'text-gray-500'}`}><FileText className="h-14 w-14 opacity-50" /><p className="text-lg font-medium">{list.loading ? 'Loading collections...' : 'No collections found.'}</p></div>}
      {list.pagination.total_pages > 0 && <Pagination currentPage={list.page} totalPages={list.pagination.total_pages} onPageChange={list.setPage} totalItems={list.pagination.total} itemsPerPage={list.perPage} onPageSizeChange={list.setPerPage} pageSizeOptions={[10, 20, 50, 100]} isDark={isDark} />}
    </div>
  </div>;
}

'use client';

import { useState } from 'react';
import { Download, Eye, FileText, RefreshCw } from 'lucide-react';
import { FaFilePdf } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { useThemeStore } from '@/lib/store/useThemeStore';
import { getLedgers, getLedgerDetail, getLedgerPdf } from '@/lib/services/ledgerService';
import useApplicationList from '@/components/crm/application-list/useApplicationList';
import useStaffBranch from '@/components/crm/application-list/useStaffBranch';
import ApplicationListFilters from '@/components/crm/application-list/ApplicationListFilters';
import PageHeader from '@/components/crm/ui/PageHeader';
import Pagination from '@/components/crm/ui/Pagination';
import CallButton from '@/components/crm/ui/CallButton';
import LedgerDetailModal from './LedgerDetailModal';
import LoanSoaLink from '@/components/crm/soa/LoanSoaLink';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';
const fields = [
  { key: 'sn', label: 'SN', width: 50 },
  { key: 'call', label: 'Call', width: 75 },
  { key: 'loanNo', label: 'Loan No.', width: 120 },
  { key: 'crnNo', label: 'CRN No.', width: 135 },
  { key: 'disbursementDate', label: 'Disbursed', width: 120 },
  { key: 'dueDate', label: 'Due Date', width: 115 },
  { key: 'customerName', label: 'Customer', width: 160 },
  { key: 'principalAmount', label: 'Principal', width: 120 },
  { key: 'totalReceived', label: 'Collected', width: 120 },
  { key: 'balance', label: 'Outstanding', width: 130 },
  { key: 'overdueAmount', label: 'Overdue', width: 120 },
  { key: 'status', label: 'Status', width: 100 },
  { key: 'actions', label: 'Actions', width: 175 },
];
const csvCell = (value) => {
  const safe = String(value ?? '').replace(/^[=+@\-\t\r]/, (match) => `'${match}`);
  return `"${safe.replaceAll('"', '""')}"`;
};

export default function LedgerPage() {
  const isDark = useThemeStore((state) => state.theme) === 'dark';
  const list = useApplicationList(getLedgers);
  const branch = useStaffBranch();
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [downloading, setDownloading] = useState(null);

  const openDetail = async (id) => {
    setDetailLoading(true);
    try {
      setSelected(await getLedgerDetail(id));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load ledger details.');
    } finally {
      setDetailLoading(false);
    }
  };
  const downloadPdf = async (row) => {
    setDownloading(row.id);
    try {
      const blob = await getLedgerPdf(row.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `ledger-${row.loanNo}.pdf`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not download the ledger PDF.');
    } finally {
      setDownloading(null);
    }
  };
  const exportCsv = async () => {
    setExporting(true);
    try {
      const rows = [];
      let page = 1;
      let totalPages = 1;
      const filters = {
        ...(list.search ? list.searchField && list.searchField !== 'all'
          ? { search_by: list.searchField, search_value: list.search }
          : { search: list.search } : {}),
        date_from: list.dates.start, date_to: list.dates.end,
        ...(list.branchId ? { branch_id: list.branchId } : {}),
      };
      do {
        const result = await getLedgers({ ...filters, page, per_page: 100 });
        rows.push(...(result.data || []));
        totalPages = result.pagination?.total_pages || 0;
        page += 1;
      } while (page <= totalPages);
      if (!rows.length) { toast.error('No ledger rows to export.'); return; }
      const headers = ['Loan No.', 'Application No.', 'CRN No.', 'Customer', 'Mobile', 'Branch', 'Disbursed', 'Due Date', 'Principal', 'Collected', 'Outstanding', 'Overdue', 'Status'];
      const values = (row) => [row.loanNo, row.applicationNo, row.crnNo, row.customerName, row.mobile, row.branchName, date(row.disbursementDate), date(row.dueDate), row.principalAmount, row.totalReceived, row.balance, row.overdueAmount, row.status];
      const lines = [headers.map(csvCell).join(','), ...rows.map((row) => values(row).map(csvCell).join(','))];
      const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `loan-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success(`${rows.length} ledger rows exported.`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not export ledgers.');
    } finally {
      setExporting(false);
    }
  };

  const button = `inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-gold-600/50 text-gold-300 hover:bg-gold-500/10' : 'border-gold-300 text-gold-700 hover:bg-gold-50'}`;
  const viewButton = `inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-blue-700 bg-blue-900/50 text-blue-300 hover:bg-blue-800' : 'border-blue-200 bg-blue-100 text-blue-800 hover:bg-blue-200'}`;
  const pdfButton = `inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-red-700 bg-red-900/50 text-red-300 hover:bg-red-800' : 'border-red-200 bg-red-100 text-red-800 hover:bg-red-200'}`;
  const cell = `border-r px-2 py-3 text-center text-sm last:border-r-0 ${isDark ? 'border-gold-600/40' : 'border-gold-300/60'}`;
  return <div className={`min-h-screen w-full min-w-0 max-w-full overflow-x-hidden p-3 sm:p-4 md:p-6 ${isDark ? 'bg-gray-900 text-white' : 'bg-gold-50/30 text-gray-900'}`}>
    <PageHeader title="Ledger" count={list.pagination.total} isDark={isDark} actions={<>
      <button type="button" onClick={list.refresh} disabled={list.loading} className={button}><RefreshCw className={`h-4 w-4 ${list.loading ? 'animate-spin' : ''}`} />Refresh</button>
      <button type="button" onClick={exportCsv} disabled={exporting || list.loading || !list.pagination.total} className={button}><Download className="h-4 w-4" />{exporting ? 'Exporting...' : 'Export CSV'}</button>
    </>} />
    <p className={`mb-2 text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Date range filters the disbursement date.</p>
    <ApplicationListFilters list={list} isDark={isDark} branchName={branch} matchPendingStyle compact
      searchOptions={[{ value: 'all', label: 'All fields' }, { value: 'loan_no', label: 'Loan No.' }, { value: 'application_no', label: 'Application No.' }, { value: 'name', label: 'Customer Name' }, { value: 'mobile', label: 'Mobile' }]}
      searchPlaceholder="Search loan no., application no., customer, or mobile..." />
    {list.error && <p role="alert" className="mb-4 text-sm text-red-600">{list.error}</p>}
    <div className={`min-w-0 max-w-full overflow-hidden rounded-2xl border-2 shadow-xl ${isDark ? 'border-gold-700/50 bg-gray-800' : 'border-gold-300 bg-white'}`}>
      <div className="max-w-full overflow-x-auto" role="region" aria-label="Loan ledger table" tabIndex={0}>
        <table className="w-full min-w-max">
          <thead className={`border-b-2 ${isDark ? 'border-gold-600/50 bg-gradient-to-r from-gray-900 to-gray-800' : 'border-gold-300 bg-gradient-to-r from-gold-50 to-amber-50'}`}>
            <tr>{fields.map((field) => <th key={field.key} scope="col" style={{ minWidth: field.width }} className={`${cell} font-bold`}>{field.label}</th>)}</tr>
          </thead>
          <tbody>{list.applications.map((row, index) => <tr key={row.id} className={`border-b ${isDark ? 'border-gold-700/30 hover:bg-gray-700/50' : 'border-gold-100 hover:bg-gold-50/60'} ${index % 2 ? isDark ? 'bg-gray-800/30' : 'bg-gold-50/30' : isDark ? 'bg-gray-800/50' : 'bg-white'}`}>
            {fields.map((field) => <td key={field.key} className={`${cell} whitespace-nowrap`}>
              {field.key === 'sn' && <span className={isDark ? 'font-bold text-gold-300' : 'font-bold text-gold-700'}>{(list.page - 1) * list.perPage + index + 1}</span>}
              {field.key === 'call' && <CallButton mobile={row.mobile} isDark={isDark} />}
              {field.key === 'loanNo' && <LoanSoaLink loanId={row.id} loanNo={row.loanNo} isDark={isDark} />}
              {field.key === 'crnNo' && <span className="font-mono font-semibold">{row.crnNo || '—'}</span>}
              {field.key === 'disbursementDate' && date(row.disbursementDate)}
              {field.key === 'dueDate' && date(row.dueDate)}
              {field.key === 'customerName' && <span className="font-medium">{row.customerName}</span>}
              {field.key === 'principalAmount' && <span className={isDark ? 'text-blue-300' : 'text-blue-700'}>{money(row.principalAmount)}</span>}
              {field.key === 'totalReceived' && <span className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>{money(row.totalReceived)}</span>}
              {field.key === 'balance' && <span className={`font-semibold ${isDark ? 'text-gold-300' : 'text-gold-700'}`}>{money(row.balance)}</span>}
              {field.key === 'overdueAmount' && <span className={Number(row.overdueAmount) > 0 ? isDark ? 'text-rose-300' : 'text-rose-700' : ''}>{money(row.overdueAmount)}</span>}
              {field.key === 'status' && <span className={`rounded-full px-2 py-1 text-xs font-semibold ${row.status === 'CLOSED' ? isDark ? 'bg-emerald-900/50 text-emerald-300' : 'bg-emerald-100 text-emerald-700' : row.status === 'OVERDUE' ? isDark ? 'bg-rose-900/50 text-rose-300' : 'bg-rose-100 text-rose-700' : isDark ? 'bg-gold-900/30 text-gold-300' : 'bg-gold-100 text-gold-700'}`}>{row.status}</span>}
              {field.key === 'actions' && <div className="flex justify-center gap-2">
                <button type="button" onClick={() => openDetail(row.id)} disabled={detailLoading} className={viewButton} title="View ledger details" aria-label={`View ledger details for ${row.loanNo}`}><Eye className="h-4 w-4" /></button>
                <button type="button" onClick={() => downloadPdf(row)} disabled={downloading === row.id} className={pdfButton} title="Download ledger PDF" aria-label={`Download ledger PDF for ${row.loanNo}`}><FaFilePdf className="h-4 w-4" /></button>
              </div>}
            </td>)}
          </tr>)}</tbody>
        </table>
      </div>
      {list.applications.length === 0 && <div className={`flex flex-col items-center gap-3 py-12 text-center ${isDark ? 'text-gray-400' : 'text-gray-500'}`}><FileText className="h-14 w-14 opacity-50" /><p className="text-lg font-medium">{list.loading ? 'Loading ledgers...' : 'No ledgers found.'}</p></div>}
      {list.pagination.total_pages > 0 && <Pagination currentPage={list.page} totalPages={list.pagination.total_pages} onPageChange={list.setPage} totalItems={list.pagination.total} itemsPerPage={list.perPage} onPageSizeChange={list.setPerPage} pageSizeOptions={[10, 20, 50, 100]} isDark={isDark} />}
    </div>
    {selected && <LedgerDetailModal statement={selected} onClose={() => setSelected(null)} isDark={isDark} />}
  </div>;
}

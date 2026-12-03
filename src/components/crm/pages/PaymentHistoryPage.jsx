'use client';

import { useCallback } from 'react';
import { useThemeStore } from '@/lib/store/useThemeStore';
import { getCollectionReport } from '@/lib/services/loanAccountService';
import useApplicationList from '@/components/crm/application-list/useApplicationList';
import Pagination from '@/components/crm/ui/Pagination';
import PageHeader from '@/components/crm/ui/PageHeader';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';
const modes = { BULLET: 'Bullet', MONTHLY_INTEREST: 'Monthly Interest', EMI: 'EMI' };
const headers = ['SN', 'Collection Date', 'Application No.', 'Loan No.', 'Name', 'Repayment Mode', 'Due Date', 'Principal', 'Interest', 'Charges', 'Collection Amount', 'Collected By', 'Transaction Reference', 'Recorded By'];

export default function PaymentHistoryPage() {
  const isDark = useThemeStore((state) => state.theme) === 'dark';
  const load = useCallback((params) => getCollectionReport(params), []);
  const list = useApplicationList(load);
  return <div className={`min-h-screen p-4 md:p-6 ${isDark ? 'bg-gray-900 text-white' : 'bg-gold-50/30 text-gray-900'}`}>
    <PageHeader title="Collection Reporting" count={list.pagination.total} description="Actual collections and their principal, interest, and charge allocations." isDark={isDark} />
    <div className={`mb-4 grid gap-3 rounded-xl border p-4 md:grid-cols-3 ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gold-200 bg-white'}`}>
      <label className="text-sm">Search<input type="search" value={list.search} onChange={(event) => list.setSearch(event.target.value)} placeholder="Loan no., application no., name, or reference" className={`mt-1 w-full rounded-lg border px-3 py-2 ${isDark ? 'border-gray-600 bg-gray-700' : 'border-gray-300 bg-white'}`} /></label>
      <label className="text-sm">From<input type="date" value={list.dates.start} onChange={(event) => list.setDates({ ...list.dates, start: event.target.value })} className={`mt-1 w-full rounded-lg border px-3 py-2 ${isDark ? 'border-gray-600 bg-gray-700' : 'border-gray-300 bg-white'}`} /></label>
      <label className="text-sm">To<input type="date" value={list.dates.end} onChange={(event) => list.setDates({ ...list.dates, end: event.target.value })} className={`mt-1 w-full rounded-lg border px-3 py-2 ${isDark ? 'border-gray-600 bg-gray-700' : 'border-gray-300 bg-white'}`} /></label>
    </div>
    {list.error && <p role="alert" className="mb-4 text-sm text-red-600">{list.error}</p>}
    <div className={`overflow-hidden rounded-xl border ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gold-200 bg-white'}`}>
      <div className="overflow-x-auto"><table className="w-full min-w-max text-sm">
        <thead className={isDark ? 'bg-gray-900 text-gray-200' : 'bg-emerald-50 text-gray-700'}><tr>{headers.map((label) => <th key={label} className="border-b px-3 py-3 text-left whitespace-nowrap">{label}</th>)}</tr></thead>
        <tbody>{list.applications.map((item, index) => <tr key={item.id} className={`border-b ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
          <td className="px-3 py-3">{(list.page - 1) * list.perPage + index + 1}</td><td className="px-3 py-3">{date(item.collectionDate)}</td><td className="px-3 py-3 font-mono">{item.applicationNo}</td><td className="px-3 py-3 font-mono font-semibold">{item.loanNo}</td><td className="px-3 py-3">{item.customerName}</td><td className="px-3 py-3">{modes[item.repaymentMode] || item.repaymentMode}</td><td className="px-3 py-3">{date(item.dueDate)}</td>
          <td className="px-3 py-3 tabular-nums">{money(item.principal)}</td><td className="px-3 py-3 tabular-nums">{money(item.interest)}</td><td className="px-3 py-3 tabular-nums">{money(item.charges)}</td><td className="px-3 py-3 font-semibold text-emerald-600 tabular-nums">{money(item.amount)}</td><td className="px-3 py-3">{item.method}</td><td className="px-3 py-3 font-mono">{item.reference}</td><td className="px-3 py-3">{item.receivedByAdminName || `Admin #${item.receivedByAdminId}`}</td>
        </tr>)}</tbody>
      </table></div>
      {!list.loading && list.applications.length === 0 && <p className="p-8 text-center text-sm">No collections found.</p>}
      {list.pagination.total_pages > 0 && <Pagination currentPage={list.page} totalPages={list.pagination.total_pages} onPageChange={list.setPage} totalItems={list.pagination.total} itemsPerPage={list.perPage} onPageSizeChange={list.setPerPage} pageSizeOptions={[10,20,50,100]} isDark={isDark} />}
    </div>
  </div>;
}

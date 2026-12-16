'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { useThemeStore } from '@/lib/store/useThemeStore';
import { getLoanAccountDetail, getManageApplications } from '@/lib/services/loanAccountService';
import useApplicationList from '@/components/crm/application-list/useApplicationList';
import ApplicationListFilters from '@/components/crm/application-list/ApplicationListFilters';
import Pagination from '@/components/crm/ui/Pagination';
import PageHeader from '@/components/crm/ui/PageHeader';
import CollectionModal from '@/components/crm/manage-loans/CollectionModal';
import LoanSoaLink from '@/components/crm/soa/LoanSoaLink';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';
const modes = { BULLET: 'Bullet', MONTHLY_INTEREST: 'Monthly Interest', EMI: 'EMI' };

export default function CollectPaymentPage() {
  const isDark = useThemeStore((state) => state.theme) === 'dark';
  const params = useSearchParams();
  const presetId = params.get('id');
  const [selected, setSelected] = useState(null);
  const load = useCallback((query) => getManageApplications({ ...query, status: 'ALL' }), []);
  const list = useApplicationList(load);

  useEffect(() => {
    if (!presetId || !/^\d+$/.test(presetId)) return undefined;
    let active = true;
    getLoanAccountDetail(presetId).then((loan) => { if (active) setSelected(loan); }).catch((error) => toast.error(error.response?.data?.message || 'Could not load loan.'));
    return () => { active = false; };
  }, [presetId]);

  const card = `overflow-hidden rounded-xl border ${isDark ? 'border-gray-700 bg-gray-800' : 'border-gold-200 bg-white'}`;
  return <div className={`min-h-screen p-4 md:p-6 ${isDark ? 'bg-gray-900 text-white' : 'bg-gold-50/30 text-gray-900'}`}>
    <PageHeader title="Collect Payment" count={list.pagination.total} description="Record collections against the accepted Bullet, Monthly Interest, or EMI schedule." isDark={isDark} />
    <ApplicationListFilters list={list} isDark={isDark} searchOptions={[{ value: 'all', label: 'All fields' }, { value: 'loan_no', label: 'Loan No.' }, { value: 'application_no', label: 'Application No.' }, { value: 'name', label: 'Name' }]} />
    {list.error && <p role="alert" className="mb-4 text-sm text-red-600">{list.error}</p>}
    <div className={card}>
      <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-sm">
        <thead className={isDark ? 'bg-gray-900 text-gray-200' : 'bg-emerald-50 text-gray-700'}><tr>{['SN', 'Loan No.', 'Application No.', 'Name', 'Repayment Mode', 'Due Date', 'Total Outstanding', 'Loan Status', 'Collection'].map((label) => <th key={label} className="border-b px-3 py-3 text-left">{label}</th>)}</tr></thead>
        <tbody>{list.applications.map((loan, index) => <tr key={loan.id} className={`border-b ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
          <td className="px-3 py-3">{(list.page - 1) * list.perPage + index + 1}</td><td className="px-3 py-3"><LoanSoaLink loanId={loan.id} loanNo={loan.loanNo} isDark={isDark} /></td><td className="px-3 py-3 font-mono">{loan.applicationNo}</td><td className="px-3 py-3">{loan.customerName}</td>
          <td className="px-3 py-3">{modes[loan.repaymentMode] || loan.repaymentMode}</td><td className="px-3 py-3">{date(loan.nextDueDate)}</td><td className="px-3 py-3 font-semibold tabular-nums">{money(loan.totalOutstanding)}</td><td className="px-3 py-3">{loan.status}</td>
          <td className="px-3 py-3"><button type="button" onClick={() => setSelected(loan)} disabled={loan.status === 'CLOSED'} className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Collect</button></td>
        </tr>)}</tbody>
      </table></div>
      {!list.loading && list.applications.length === 0 && <p className="p-8 text-center text-sm">No loans found.</p>}
      {list.pagination.total_pages > 0 && <Pagination currentPage={list.page} totalPages={list.pagination.total_pages} onPageChange={list.setPage} totalItems={list.pagination.total} itemsPerPage={list.perPage} onPageSizeChange={list.setPerPage} pageSizeOptions={[10,20,50,100]} isDark={isDark} />}
    </div>
    {selected && <CollectionModal key={selected.id} loan={selected} onClose={() => setSelected(null)} onSuccess={() => { setSelected(null); list.refresh(); }} isDark={isDark} />}
  </div>;
}

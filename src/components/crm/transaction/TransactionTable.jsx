'use client';

import { FileText } from 'lucide-react';
import Pagination from '@/components/crm/ui/Pagination';
import TransactionTableRow from '@/components/crm/transaction/TransactionTableRow';

const tableHeaders = [
  { key: 'applicationNo', label: 'Application No.', width: '150px' },
  { key: 'call', label: 'Call', width: '90px' },
  { key: 'branchName', label: 'Branch', width: '140px' },
  { key: 'name', label: 'Customer Name', width: '160px' },
  { key: 'mobile', label: 'Mobile', width: '130px' },
  { key: 'loanAmount', label: 'Sanctioned Amount', width: '150px' },
  { key: 'deductionAmount', label: 'Deductions', width: '130px' },
  { key: 'transferAmount', label: 'Disbursed Amount', width: '150px' },
  { key: 'bank', label: 'Customer Bank', width: '170px' },
  { key: 'transferMethod', label: 'Transfer Method', width: '140px' },
  { key: 'transactionReference', label: 'Transaction ID / UTR', width: '180px' },
  { key: 'transferStatus', label: 'Transfer Status', width: '140px' },
  { key: 'transferDate', label: 'Transaction Date', width: '170px' },
  { key: 'actions', label: 'Actions', width: '140px' },
];

export default function TransactionTable({ list, isDark, onAction }) {
  const headerStyle = `px-3 py-3 text-center text-sm font-bold border-r last:border-r-0 ${
    isDark ? 'text-gray-100 border-gold-600/40' : 'text-gray-700 border-gold-300/40'
  }`;

  return (
    <div className={`min-w-0 max-w-full overflow-hidden rounded-2xl border-2 shadow-2xl ${
      isDark
        ? 'border-gold-700/50 bg-gray-800 shadow-gold-900/20'
        : 'border-gold-300 bg-white shadow-gold-500/10'
    }`}>
      <div className="max-w-full overflow-x-auto overscroll-x-contain" role="region" aria-label="Transactions table, scroll horizontally to view all columns" tabIndex={0}>
        <table className="w-full min-w-max" style={{ minWidth: '2010px' }}>
          <thead className={`border-b-2 ${
            isDark
              ? 'border-gold-600/50 bg-gradient-to-r from-gray-900 to-gray-800'
              : 'border-gold-300 bg-gradient-to-r from-gold-50 to-amber-50'
          }`}>
            <tr>
              {tableHeaders.map((header) => (
                <th key={header.key} className={headerStyle} style={{ minWidth: header.width }}>
                  {header.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.applications.map((transaction, index) => (
              <TransactionTableRow
                key={transaction.id}
                transaction={transaction}
                index={index}
                isDark={isDark}
                onAction={onAction}
              />
            ))}
          </tbody>
        </table>
      </div>

      {list.applications.length === 0 && (
        <div className={`flex flex-col items-center gap-4 py-12 text-center ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
          <FileText className="h-16 w-16 opacity-50" />
          <p className="text-lg font-medium">{list.loading ? 'Loading transfers...' : 'No transfers in this tab.'}</p>
        </div>
      )}

      {list.pagination.total_pages > 0 && (
        <Pagination
          currentPage={list.page}
          totalPages={list.pagination.total_pages}
          onPageChange={list.setPage}
          totalItems={list.pagination.total}
          itemsPerPage={list.perPage}
          onPageSizeChange={list.setPerPage}
          pageSizeOptions={[10, 20, 50, 100]}
          isDark={isDark}
        />
      )}
    </div>
  );
}

'use client';

import CallButton from '@/components/crm/ui/CallButton';
import TransactionTransferButton from '@/components/crm/action-buttons/TransactionTransferButton';
import TransactionStatusBadge from '@/components/crm/transaction/TransactionStatusBadge';
import LoanSoaLink from '@/components/crm/soa/LoanSoaLink';
import { ATD_BANK_ACCOUNTS } from '@/lib/config/atdBankAccounts';

const empty = '—';
const money = (value) => value == null ? empty : `₹${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric' }) : empty;

export default function TransactionTableRow({ transaction, index, isDark, onAction }) {
  const cell = `border-r px-3 py-3 text-center text-sm last:border-r-0 ${isDark ? 'border-gold-600/80' : 'border-gold-300/90'}`;
  const muted = isDark ? 'text-gray-400' : 'text-gray-600';
  const stripe = index % 2 === 0
    ? isDark ? 'bg-gray-800/50' : 'bg-white'
    : isDark ? 'bg-gray-800/30' : 'bg-gold-50/30';
  const senderBank = ATD_BANK_ACCOUNTS.find((bank) => bank.accountReference === transaction.senderAccountReference);
  const value = (text) => text || empty;

  return (
    <tr className={`border-b transition-colors ${stripe} ${isDark ? 'border-gold-700/30 hover:bg-gray-700/50' : 'border-gold-100 hover:bg-gold-50/50'}`}>
      <td className={cell}>{index + 1}</td>
      <td className={cell}><LoanSoaLink loanNo={transaction.loanNo} isDark={isDark} /></td>
      <td className={`${cell} font-mono font-semibold text-gold-600 dark:text-gold-400`}>{value(transaction.applicationNo)}</td>
      <td className={`${cell} font-mono font-semibold`}>{value(transaction.crnNo)}</td>
      <td className={cell}><CallButton mobile={transaction.mobile} isDark={isDark} /></td>
      <td className={`${cell} ${muted}`}>{value(transaction.branchName)}</td>
      <td className={`${cell} font-medium`}>{value(transaction.name)}</td>
      <td className={`${cell} font-mono ${muted}`}>{value(transaction.mobile)}</td>
      <td className={`${cell} ${muted}`}>{date(transaction.disbursedAt)}</td>
      <td className={`${cell} font-mono font-semibold ${isDark ? 'text-blue-300' : 'text-blue-700'}`}>{value(transaction.transactionReference)}</td>
      <td className={`${cell} ${muted}`}>{date(transaction.attemptedAt)}</td>
      <td className={cell}>
        <span className={`inline-block rounded-md border px-2 py-1 font-semibold tabular-nums ${isDark ? 'border-orange-700/60 bg-orange-900/30 text-orange-200' : 'border-orange-300 bg-gradient-to-r from-orange-100 to-orange-200 text-orange-800'}`}>{money(transaction.loanAmount)}</span>
      </td>
      <td className={`${cell} ${muted}`}>{money(transaction.deductionAmount)}</td>
      <td className={cell}>
        <span className={`inline-block rounded-md border px-2 py-1 font-semibold tabular-nums ${isDark ? 'border-emerald-700/60 bg-emerald-900/30 text-emerald-200' : 'border-green-300 bg-gradient-to-r from-green-100 to-green-200 text-green-800'}`}>{money(transaction.transferAmount)}</span>
      </td>
      <td className={`${cell} font-mono ${muted}`}>{value(transaction.senderAccountReference)}</td>
      <td className={`${cell} ${muted}`}>{value(transaction.senderAccountName || senderBank?.accountHolderName)}</td>
      <td className={`${cell} font-medium`}>{value(transaction.beneficiaryAccountName)}</td>
      <td className={`${cell} ${muted}`}>{value(transaction.bankName)}</td>
      <td className={`${cell} font-mono ${muted}`}>{value(transaction.beneficiaryIfsc)}</td>
      <td className={`${cell} font-mono ${muted}`}>{value(transaction.beneficiaryAccountNumber || transaction.maskedBankAccount)}</td>
      <td className={`${cell} font-mono ${muted}`}>{value(transaction.transactionNarration)}</td>
      <td className={cell}><TransactionStatusBadge status={transaction.transferStatus} isDark={isDark} /></td>
      <td className={cell}><TransactionTransferButton onClick={() => onAction(transaction)} isDark={isDark} status={transaction.transferStatus} /></td>
    </tr>
  );
}

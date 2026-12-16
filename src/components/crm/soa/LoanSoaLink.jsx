'use client';

import Link from 'next/link';

export default function LoanSoaLink({ loanId, loanNo, isDark = false, className = '' }) {
  if (!loanNo) return <span>—</span>;
  const query = loanId ? `id=${encodeURIComponent(loanId)}` : `loanNo=${encodeURIComponent(loanNo)}`;
  return <Link href={`/crm/statement-of-account?${query}`}
    title={`Open statement of account for ${loanNo}`}
    className={`cursor-pointer font-mono font-semibold underline underline-offset-2 transition-colors ${isDark ? 'text-gold-300 hover:text-gold-200' : 'text-gold-700 hover:text-gold-900'} ${className}`}>
    {loanNo}
  </Link>;
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import { getApplicationOffer } from '@/lib/services/loanOfferApplicationService';

export default function LoanOfferActionButton({ applicationId, accepted = false, isDark = false }) {
  const [opening, setOpening] = useState(false);
  if (!applicationId) return null;

  const offerStyle = `inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded border px-3 py-1.5 text-xs font-semibold ${isDark
    ? 'border-indigo-700 bg-indigo-900/40 text-indigo-300'
    : 'border-indigo-300 bg-indigo-100 text-indigo-700'}`;

  const openAcceptedPdf = async () => {
    if (opening) return;
    const tab = window.open('', '_blank');
    if (tab) {
      tab.opener = null;
      tab.document.title = 'Preparing accepted loan offer';
      tab.document.body.textContent = 'Preparing accepted loan offer PDF...';
    }
    setOpening(true);
    try {
      const latest = (await getApplicationOffer(applicationId)).data;
      if (latest.currentOffer?.decision !== 'ACCEPTED') {
        throw new Error('The current offer is no longer accepted. Refresh the application list.');
      }
      const [{ pdf }, { default: LoanOfferPdf }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('@/components/crm/loan-offer/LoanOfferPdf'),
      ]);
      const blob = await pdf(<LoanOfferPdf application={latest.application} offer={latest.currentOffer} />).toBlob();
      if (!(blob instanceof Blob) || blob.size === 0) throw new Error('The loan offer PDF is empty.');
      const url = URL.createObjectURL(blob);
      if (tab) {
        tab.location.replace(url);
        window.setTimeout(() => URL.revokeObjectURL(url), 15 * 60 * 1000);
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = `Gold-Loan-Offer-${latest.application.applicationNo}-v${latest.currentOffer.version}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
        toast('Pop-up blocked. The offer PDF was downloaded instead.');
      }
    } catch (error) {
      if (tab && !tab.closed) tab.close();
      toast.error(error.response?.data?.message || error.message || 'Could not open the offer PDF.');
    } finally {
      setOpening(false);
    }
  };

  if (accepted) return <div className="inline-flex min-w-[116px] flex-col gap-1">
    <button type="button" disabled={opening} onClick={openAcceptedPdf} title="Open accepted loan offer as PDF"
      className={`inline-flex w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded border px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${isDark
        ? 'border-emerald-500 bg-gradient-to-r from-emerald-900 to-emerald-700 text-emerald-100 hover:from-emerald-800 hover:to-emerald-600'
        : 'border-emerald-400 bg-gradient-to-r from-emerald-100 to-emerald-300 text-emerald-800 hover:from-emerald-200 hover:to-emerald-400'}`}>
      <FileText className="h-3.5 w-3.5" />{opening ? 'Opening PDF...' : 'Offer Accepted'}
    </button>
    <button type="button" disabled className={`${offerStyle} cursor-not-allowed opacity-50`}>
      <FileText className="h-3.5 w-3.5" />Loan Offer
    </button>
  </div>;

  return <Link href={`/crm/loan-offer/${applicationId}`}
    className={`${offerStyle} cursor-pointer transition-all duration-200 hover:scale-105 ${isDark ? 'hover:bg-indigo-800' : 'hover:bg-indigo-200'}`}>
    <FileText className="h-3.5 w-3.5" />Loan Offer
  </Link>;
}

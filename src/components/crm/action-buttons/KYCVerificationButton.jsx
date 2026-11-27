'use client';
import { useState } from 'react';
import Link from 'next/link';
import { FileText, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { getApplicationKyc, getVerifiedKycPdf } from '@/lib/services/applicationKycService';

export default function KYCVerificationButton({ applicationId, verified = false, isDark = false, onClick, showDisabledVerification = true }) {
  const [generating, setGenerating] = useState(false);
  if (!applicationId) return null;

  const openVerifiedPdf = async () => {
    if (generating) return;
    const pdfWindow = window.open('', '_blank');
    if (pdfWindow) {
      pdfWindow.opener = null;
      pdfWindow.document.title = 'Preparing KYC report';
      pdfWindow.document.body.textContent = 'Preparing verified KYC report...';
    }
    setGenerating(true);
    try {
      let blob;
      let filename = `KYC-${applicationId}.pdf`;
      try {
        blob = await getVerifiedKycPdf(applicationId);
      } catch (error) {
        // Keep older API installations working until the PDF endpoint is deployed.
        if (error.response?.status !== 404) throw error;
        const record = await getApplicationKyc(applicationId);
        if (Number(record.kyc?.isVerified) !== 1) throw new Error('KYC is no longer verified. Refresh the application list.');
        const [{ pdf }, { default: KycReportPdf }] = await Promise.all([
          import('@react-pdf/renderer'),
          import('@/components/crm/kyc/KycReportPdf'),
        ]);
        blob = await pdf(<KycReportPdf record={record} />).toBlob();
        filename = `KYC-${record.applicationNo || applicationId}.pdf`;
      }
      if (!(blob instanceof Blob) || blob.size === 0) throw new Error('The KYC PDF is empty.');
      const url = URL.createObjectURL(blob);
      if (pdfWindow) {
        pdfWindow.location.replace(url);
        window.setTimeout(() => URL.revokeObjectURL(url), 15 * 60 * 1000);
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
        toast('Pop-up blocked. The KYC PDF was downloaded instead.');
      }
    } catch (error) {
      if (pdfWindow && !pdfWindow.closed) pdfWindow.close();
      toast.error(error.response?.data?.message || error.message || 'Could not create the KYC PDF.');
    } finally {
      setGenerating(false);
    }
  };

  const verificationStyle = `inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded text-xs font-semibold border ${
    isDark ? 'border-pink-700 bg-pink-900/40 text-pink-200' : 'border-pink-300 bg-pink-100 text-pink-700'
  }`;

  if (verified) return <div className="inline-flex min-w-[116px] flex-col gap-1">
    <button type="button" disabled={generating} onClick={openVerifiedPdf}
      title="Open verified KYC details as PDF" className={`inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded border px-3 py-1 text-xs font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-emerald-500 bg-gradient-to-r from-emerald-900 to-emerald-700 text-emerald-100 hover:from-emerald-800 hover:to-emerald-600' : 'border-emerald-400 bg-gradient-to-r from-emerald-100 to-emerald-300 text-emerald-800 hover:from-emerald-200 hover:to-emerald-400'} ${generating ? '' : 'cursor-pointer'}`}>
      <FileText className="h-3.5 w-3.5" />{generating ? 'Preparing PDF...' : 'KYC Verified'}
    </button>
    {showDisabledVerification && (
      <button type="button" disabled className={`${verificationStyle} w-full justify-center cursor-not-allowed opacity-50`}>
        <ShieldCheck className="w-3.5 h-3.5" />KYC Verification
      </button>
    )}
  </div>;

  return (
    <Link
      href={`/crm/kyc/${applicationId}`}
      onClick={onClick}
      className={`${verificationStyle} cursor-pointer transition-all duration-200 hover:scale-105 ${isDark ? 'hover:bg-pink-800' : 'hover:bg-pink-200'}`}
    >
      <ShieldCheck className="w-3.5 h-3.5" />
      KYC Verification
    </Link>
  );
}

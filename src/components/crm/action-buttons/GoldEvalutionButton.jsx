'use client';
import { useState } from 'react';
import Link from 'next/link';
import { FileText, Gem } from 'lucide-react';
import toast from 'react-hot-toast';
import { getEvaluatedReportPdf } from '@/lib/services/goldEvaluationService';

export default function GoldEvaluateButton({ applicationId, isDark = false, evaluated = false, showDisabledEvaluate = true }) {
  const [opening, setOpening] = useState(false);
  if (!applicationId) return null;

  const openReport = async () => {
    if (opening) return;
    const tab = window.open('', '_blank');
    if (tab) {
      tab.opener = null;
      tab.document.title = 'Preparing evaluation report';
      tab.document.body.textContent = 'Preparing evaluated gold report...';
    }
    setOpening(true);
    try {
      const blob = await getEvaluatedReportPdf(applicationId);
      if (!(blob instanceof Blob) || blob.size === 0) throw new Error('The evaluation PDF is empty.');
      const url = URL.createObjectURL(blob);
      if (tab) {
        tab.location.replace(url);
        window.setTimeout(() => URL.revokeObjectURL(url), 15 * 60 * 1000);
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = `Evaluation-${applicationId}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
        toast('Pop-up blocked. The evaluation PDF was downloaded instead.');
      }
    } catch (error) {
      if (tab && !tab.closed) tab.close();
      toast.error(error.response?.data?.message || error.message || 'Could not open evaluation report.');
    } finally {
      setOpening(false);
    }
  };

  const evaluateStyle = `inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded border px-3 py-1.5 text-xs font-semibold ${isDark
    ? 'border-gold-700 bg-gold-900/40 text-gold-300'
    : 'border-gold-300 bg-gold-100 text-gold-700'}`;

  if (evaluated) return <div className="inline-flex min-w-[116px] flex-col gap-1">
    <button type="button" disabled={opening} onClick={openReport} title="Open gold evaluation report as PDF"
      className={`inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded border px-3 py-1 text-xs font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${isDark
        ? 'border-purple-500 bg-gradient-to-r from-purple-900 to-purple-700 text-purple-100 hover:from-purple-800 hover:to-purple-600'
        : 'border-purple-400 bg-gradient-to-r from-purple-100 to-purple-300 text-purple-800 hover:from-purple-200 hover:to-purple-400'} ${opening ? '' : 'cursor-pointer'}`}>
      <FileText className="h-3.5 w-3.5" />{opening ? 'Opening PDF...' : 'Evaluated'}
    </button>
    {showDisabledEvaluate && <button type="button" disabled className={`${evaluateStyle} w-full cursor-not-allowed opacity-50`}>
      <Gem className="h-3.5 w-3.5" />Evaluate
    </button>}
  </div>;

  return <Link href={`/crm/gold-evaluation/${applicationId}`}
    className={`${evaluateStyle} shrink-0 cursor-pointer transition-all duration-200 hover:scale-105 ${isDark ? 'hover:bg-gold-800' : 'hover:bg-gold-200'}`}>
    <Gem className="h-3.5 w-3.5" />Evaluate
  </Link>;
}

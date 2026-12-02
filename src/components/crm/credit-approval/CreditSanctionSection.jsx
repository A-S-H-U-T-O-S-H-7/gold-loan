'use client';

import { FileCheck2, FileText } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { InfoRow } from '@/components/crm/ui/DetailSection';
import { cardClass, headingClass, mutedClass, tileClass } from '@/components/crm/ui/detailStyles';
import { getPaymentDocument } from '@/lib/services/crmDisbursementService';
import { formatDateTime } from '@/components/crm/credit-approval/creditReviewLabels';

const signedCopies = [
  { type: 'AGREEMENT', label: 'Signed loan agreement' },
  { type: 'PLEDGE_RECEIPT', label: 'Signed pledge receipt' },
  { type: 'KYC_ACKNOWLEDGEMENT', label: 'Signed KYC acknowledgement' },
  { type: 'SANCTION_LETTER', label: 'Signed sanction letter' },
];

export default function CreditSanctionSection({ sanction, error, isDark = false }) {
  const [openingType, setOpeningType] = useState(null);
  const documentUrls = useRef(new Map());

  useEffect(() => () => {
    for (const document of documentUrls.current.values()) URL.revokeObjectURL(document.url);
    documentUrls.current.clear();
  }, []);

  const openSignedCopy = async (type) => {
    if (openingType || !sanction) return;
    const tab = window.open('', '_blank');
    if (tab) {
      tab.opener = null;
      tab.document.title = 'Opening signed document';
      tab.document.body.textContent = 'Opening signed document...';
    }
    setOpeningType(type);
    try {
      const cacheKey = `${sanction.application.id}:${type}`;
      let cached = documentUrls.current.get(cacheKey);
      if (!cached) {
        const blob = await getPaymentDocument(`/crm/applications/sanction/signed-document/${sanction.application.id}?type=${type}`, 30000);
        if (!(blob instanceof Blob) || blob.size === 0) throw new Error('Signed document is empty.');
        cached = { url: URL.createObjectURL(blob), contentType: blob.type };
        documentUrls.current.set(cacheKey, cached);
      }
      if (tab) {
        tab.location.replace(cached.url);
      } else {
        const extension = cached.contentType === 'image/png' ? 'png' : cached.contentType === 'image/jpeg' ? 'jpg' : 'pdf';
        const link = document.createElement('a');
        link.href = cached.url;
        link.download = `${sanction.application.applicationNo}-${type.toLowerCase()}.${extension}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        toast('Pop-up blocked. The signed document was downloaded instead.');
      }
    } catch (openError) {
      if (tab && !tab.closed) tab.close();
      toast.error(openError.response?.data?.message || openError.message || 'Could not open signed document.');
    } finally {
      setOpeningType(null);
    }
  };

  return (
    <section className={cardClass(isDark)}>
      <h2 className={`${headingClass(isDark)} mb-2`}><FileCheck2 className="h-5 w-5" />Sanction Review</h2>
      <p className={`mb-4 text-sm ${mutedClass(isDark)}`}>Review the signed documents and gold custody recorded during Sanction.</p>
      {error && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-500">{error}</p>}
      {sanction && <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={`min-w-0 p-3 ${tileClass(isDark)}`}>
            <h3 className="mb-2 text-sm font-semibold">Signed agreement</h3>
            <InfoRow label="Reference" value={sanction.readiness?.agreement?.reference} isDark={isDark} />
            <InfoRow label="Signed on" value={formatDateTime(sanction.readiness?.agreement?.signedAt)} isDark={isDark} />
            <InfoRow label="Signature type" value={sanction.readiness?.agreement?.signatureType?.replaceAll('_', ' ')} isDark={isDark} />
          </div>
          <div className={`min-w-0 p-3 ${tileClass(isDark)}`}>
            <h3 className="mb-2 text-sm font-semibold">Gold custody</h3>
            <InfoRow label="Receipt number" value={sanction.readiness?.custody?.receiptNumber} isDark={isDark} />
            <InfoRow label="Storage location" value={sanction.readiness?.custody?.storageLocation} isDark={isDark} />
            <InfoRow label="Recorded on" value={formatDateTime(sanction.readiness?.custody?.recordedAt)} isDark={isDark} />
          </div>
        </div>
        <div className={`min-w-0 p-3 ${tileClass(isDark)}`}>
          <h3 className="mb-3 text-sm font-semibold">Signed copies</h3>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {signedCopies.map(({ type, label }) => {
              const available = sanction.documents?.signedDocuments?.[type];
              return <button key={type} type="button" disabled={!available || Boolean(openingType)} onClick={() => openSignedCopy(type)}
                className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${isDark
                  ? 'border-gold-700/40 bg-gray-800 text-gold-300 hover:bg-gray-700'
                  : 'border-gold-200 bg-white text-gold-700 hover:bg-gold-50'}`}>
                <FileText className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1">{label}</span>
                <span className="text-[11px]">{openingType === type ? 'Opening...' : available ? 'View' : 'Missing'}</span>
              </button>;
            })}
          </div>
        </div>
      </div>}
    </section>
  );
}

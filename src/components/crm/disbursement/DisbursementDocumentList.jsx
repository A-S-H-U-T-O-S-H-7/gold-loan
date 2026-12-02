'use client';

import { Download, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import { getPaymentDocument } from '@/lib/services/crmDisbursementService';
import { headingClass, tileClass } from '@/components/crm/ui/detailStyles';

const GENERATED_TYPES = { loan_agreement: 'LOAN_AGREEMENT', pledge_receipt: 'PLEDGE_RECEIPT', sanction_letter: 'SANCTION_LETTER' };
const SIGNED_TYPES = {
  signed_agreement: 'AGREEMENT',
  signed_pledge_receipt: 'PLEDGE_RECEIPT',
  signed_kyc_acknowledgement: 'KYC_ACKNOWLEDGEMENT',
  signed_sanction_letter: 'SANCTION_LETTER',
};

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default function DisbursementDocumentList({ data, isDark = false }) {
  const { application, readiness } = data;
  const documents = [
    { key: 'loan_agreement', label: 'Loan Agreement', available: data.documents?.loanAgreement },
    { key: 'pledge_receipt', label: 'Pledge Receipt', available: data.documents?.pledgeReceipt },
    { key: 'kyc_acknowledgement', label: 'KYC Acknowledgement', available: readiness.bankVerified },
    { key: 'sanction_letter', label: 'Sanction Letter', available: data.documents?.sanctionLetter },
  ];
  const signedDocuments = [
    { key: 'signed_agreement', label: 'Signed Loan Agreement', available: data.documents?.signedDocuments?.AGREEMENT },
    { key: 'signed_pledge_receipt', label: 'Signed Pledge Receipt', available: data.documents?.signedDocuments?.PLEDGE_RECEIPT },
    { key: 'signed_kyc_acknowledgement', label: 'Signed KYC Acknowledgement', available: data.documents?.signedDocuments?.KYC_ACKNOWLEDGEMENT },
    { key: 'signed_sanction_letter', label: 'Signed Sanction Letter', available: data.documents?.signedDocuments?.SANCTION_LETTER },
  ];

  // Agreement and pledge receipt come from the server; the KYC acknowledgement is rendered here.
  const download = async (doc) => {
    try {
      let blob;
      if (SIGNED_TYPES[doc.key]) {
        blob = await getPaymentDocument(`/crm/applications/sanction/signed-document/${application.id}?type=${SIGNED_TYPES[doc.key]}`);
      } else if (GENERATED_TYPES[doc.key]) {
        blob = await getPaymentDocument(`/crm/applications/disbursement/generated-document/${application.id}?type=${GENERATED_TYPES[doc.key]}`);
      } else {
        const [{ pdf }, { default: DisbursementDocumentPdf }] = await Promise.all([
          import('@react-pdf/renderer'),
          import('./DisbursementDocumentPdf'),
        ]);
        blob = await pdf(<DisbursementDocumentPdf type={doc.key} data={data} />).toBlob();
      }
      const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/jpeg' ? 'jpg' : 'pdf';
      saveBlob(blob, `${application.applicationNo}-${doc.key}.${extension}`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not download document.');
    }
  };

  return (
    <section className={`p-4 ${tileClass(isDark)}`}>
      <h3 className={`${headingClass(isDark)} mb-3 text-base`}><FileText className="h-4 w-4" />Documents</h3>
      <div className="grid gap-2 sm:grid-cols-4">
        {documents.map((doc) => (
          <div
            key={doc.key}
            className={`flex items-center justify-between gap-2 rounded-lg border p-3 ${isDark ? 'border-gold-700/30 bg-gray-800' : 'border-gold-200 bg-white'}`}
          >
            <div className="min-w-0">
              <p className="text-sm font-medium">{doc.label}</p>
              <span className={`text-xs font-semibold ${doc.available ? 'text-emerald-600' : isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                {doc.available ? 'Generated' : 'Pending'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => download(doc)}
              disabled={!doc.available}
              aria-label={`Download ${doc.label}`}
              className={`shrink-0 cursor-pointer rounded-lg p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                isDark ? 'text-gold-300 hover:bg-gray-700' : 'text-gold-700 hover:bg-gold-50'
              }`}
            >
              <Download className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      {signedDocuments.some((doc) => doc.available) && <>
        <h4 className="mb-2 mt-5 text-sm font-semibold">Uploaded signed copies</h4>
        <div className="grid gap-2 sm:grid-cols-2">
          {signedDocuments.map((doc) => <button key={doc.key} type="button" disabled={!doc.available} onClick={() => download(doc)}
            className={`flex items-center justify-between rounded-lg border p-3 text-left text-sm disabled:opacity-50 ${isDark ? 'border-gold-700/30' : 'border-gold-200'}`}>
            <span>{doc.label}</span><span>{doc.available ? 'View' : 'Pending'}</span>
          </button>)}
        </div>
      </>}
    </section>
  );
}

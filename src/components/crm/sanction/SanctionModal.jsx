'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Banknote, CheckCircle2, ClipboardList, FileUp, Landmark, X, XCircle } from 'lucide-react';
import { saveReadiness } from '@/lib/services/crmDisbursementService';
import { changeSanctionStatus, uploadSignedDocument } from '@/lib/services/sanctionService';
import DetailField from '@/components/crm/ui/DetailField';
import { DetailSection, InfoRow } from '@/components/crm/ui/DetailSection';
import { dividerClass, mutedClass } from '@/components/crm/ui/detailStyles';
import DisbursementDocumentList from '@/components/crm/disbursement/DisbursementDocumentList';

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const formatDateTime = (value) => (value ? new Date(value).toLocaleString('en-IN') : '—');
const signedDocumentFields = [
  { key: 'agreement', type: 'AGREEMENT', label: 'Signed loan agreement' },
  { key: 'pledgeReceipt', type: 'PLEDGE_RECEIPT', label: 'Signed pledge receipt' },
  { key: 'kycAcknowledgement', type: 'KYC_ACKNOWLEDGEMENT', label: 'Signed KYC acknowledgement' },
  { key: 'sanctionLetter', type: 'SANCTION_LETTER', label: 'Signed sanction letter' },
];

// Value for a datetime-local input, in the user's local time.
function localNow() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function ReadinessItem({ label, done, doneText, pendingText }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2 text-sm">
      <span>{label}</span>
      <span className={`inline-flex items-center gap-1.5 font-semibold ${done ? 'text-emerald-600' : 'text-red-500'}`}>
        {done ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
        {done ? doneText : pendingText}
      </span>
    </li>
  );
}

export default function SanctionModal({ data, onClose, onSuccess, isDark = false }) {
  const [busy, setBusy] = useState(false);
  const [signatureType, setSignatureType] = useState(
    data?.readiness?.agreement?.signatureType === 'PHYSICAL' ? 'PHYSICAL' : 'E_SIGN',
  );
  const [signedAt, setSignedAt] = useState(localNow);
  const [agreementReference, setAgreementReference] = useState('');
  const [signedFiles, setSignedFiles] = useState({});
  const [receiptNumber, setReceiptNumber] = useState('');
  const [storageLocation, setStorageLocation] = useState('');

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [busy, onClose]);

  if (!data) return null;

  const { application, offer, bank, readiness } = data;
  const needsReadiness = !readiness.agreementCompleted || !readiness.goldCustodyRecorded;
  const canPrepare = readiness.offerValid && readiness.bankVerified;

  const input = `w-full min-w-0 rounded-lg border px-3 py-2.5 text-sm outline-none transition-colors focus:border-gold-500 focus:ring-2 focus:ring-gold-500/20 ${
    isDark ? 'border-gray-600 bg-gray-800 text-white' : 'border-gray-300 bg-white text-gray-900'
  }`;
  const label = `mb-1.5 block text-xs font-semibold ${isDark ? 'text-gray-300' : 'text-gray-700'}`;
  const formPanel = `rounded-xl border p-4 ${isDark ? 'border-gray-700 bg-gray-800/70' : 'border-gold-200 bg-white'}`;
  const sectionTitle = `text-sm font-semibold ${isDark ? 'text-gray-100' : 'text-gray-900'}`;
  const required = <span className="text-red-500"> *</span>;

  const sendToCreditApproval = async () => {
    if (!canPrepare) {
      toast.error('An accepted offer and verified bank details are required.');
      return;
    }
    const readinessIncomplete = signedDocumentFields.some(({ key }) => !signedFiles[key]) || !signedAt || !agreementReference.trim()
      || !receiptNumber.trim() || !storageLocation.trim();
    if (needsReadiness && readinessIncomplete) {
      toast.error('Upload all four signed documents and complete the gold custody details.');
      return;
    }

    setBusy(true);
    try {
      if (needsReadiness) {
        const signedDocuments = {};
        for (const { key, type } of signedDocumentFields) {
          signedDocuments[type] = await uploadSignedDocument(application.id, type, signedFiles[key]);
        }
        await saveReadiness(application.id, {
          signedAt: new Date(signedAt).toISOString(),
          signatureType,
          agreementReference: agreementReference.trim(),
          signedDocuments,
          receiptNumber: receiptNumber.trim(),
          storageLocation: storageLocation.trim(),
        });
      }
      await changeSanctionStatus(application.id, 'CREDIT_APPROVAL');
      toast.success('Application sent to Credit Approval.');
      onSuccess();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not send to Credit Approval.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Sanction for ${application.applicationNo}`}
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-4"
      onClick={() => { if (!busy) onClose(); }}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className={`flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border-2 shadow-2xl ${
          isDark ? 'border-gold-700/50 bg-gray-800 text-gray-100' : 'border-gold-200 bg-white text-gray-900'
        }`}
      >
        <header className={`flex items-start justify-between gap-3 border-b px-5 py-4 ${dividerClass(isDark)}`}>
          <div className="min-w-0">
            <h2 className="text-xl font-bold">Sanction Review</h2>
            <p className={`mt-0.5 text-sm ${mutedClass(isDark)}`}>
              <span className="font-mono font-semibold text-gold-600">#{application.applicationNo}</span>
              {application.crnNo && <span className="ml-2 font-mono font-semibold">CRN {application.crnNo}</span>}
              {' · '}{application.name} · {application.mobile}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="cursor-pointer rounded-lg p-2 transition-colors hover:bg-gray-500/20 disabled:cursor-not-allowed"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <DetailField label="Offered Loan" value={money(offer?.approvedAmount)} isDark={isDark} />
            <DetailField label="Deductions" value={money(offer?.deductionAmount)} isDark={isDark} />
            <DetailField label="Net Payout" value={money(offer?.netPayoutAmount)} isDark={isDark} highlight />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <DetailSection title="Payout Account" icon={Landmark} isDark={isDark}>
              <InfoRow label="Account holder" value={bank?.accountHolderName} isDark={isDark} />
              <InfoRow label="Bank" value={bank?.bankName} isDark={isDark} />
              <InfoRow label="Account number" value={bank?.accountNumber} isDark={isDark} />
              <InfoRow label="IFSC" value={bank?.ifscCode} isDark={isDark} />
              <InfoRow label="Mode" value="Bank Transfer" isDark={isDark} />
            </DetailSection>

            <DetailSection title="Readiness" icon={ClipboardList} isDark={isDark}>
              <ul className={`divide-y ${isDark ? 'divide-gray-700' : 'divide-gold-200'}`}>
                <ReadinessItem label="Accepted offer" done={readiness.offerValid} doneText="Valid" pendingText="Needs review" />
                <ReadinessItem label="Bank details" done={readiness.bankVerified} doneText="Verified" pendingText="Not verified" />
                <ReadinessItem label="Signed agreement" done={readiness.agreementCompleted} doneText="Recorded" pendingText="Missing" />
                <ReadinessItem label="Gold receipt and storage" done={readiness.goldCustodyRecorded} doneText="Recorded" pendingText="Missing" />
              </ul>
              {readiness.agreementCompleted && (
                <p className={`mt-2 text-xs ${mutedClass(isDark)}`}>
                  Agreement {readiness.agreement.reference} · signed {formatDateTime(readiness.agreement.signedAt)}
                </p>
              )}
              {readiness.goldCustodyRecorded && (
                <p className={`mt-1 text-xs ${mutedClass(isDark)}`}>
                  Gold receipt {readiness.custody.receiptNumber} · stored at {readiness.custody.storageLocation}
                </p>
              )}
            </DetailSection>
          </div>

          <DisbursementDocumentList data={data} isDark={isDark} />

          {needsReadiness && (
            <DetailSection title="Agreement and Gold Custody" icon={Banknote} isDark={isDark}>
              <p className={`mb-4 text-sm ${mutedClass(isDark)}`}>
                Record the signed agreement, attach all four signed documents, and confirm where the gold is stored.
              </p>
              <div className="space-y-4">
                <div className={formPanel}>
                  <h4 className={`${sectionTitle} mb-3`}>Agreement details</h4>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="min-w-0">
                      <span className={label}>Signature type</span>
                      <select value={signatureType} onChange={(event) => setSignatureType(event.target.value)} className={input}>
                        <option value="E_SIGN">E-Sign</option>
                        <option value="PHYSICAL">Physical</option>
                      </select>
                    </label>
                    <label className="min-w-0">
                      <span className={label}>Agreement signed at{required}</span>
                      <input type="datetime-local" value={signedAt} onChange={(event) => setSignedAt(event.target.value)} className={input} />
                    </label>
                    <label className="min-w-0">
                      <span className={label}>Agreement reference{required}</span>
                      <input value={agreementReference} onChange={(event) => setAgreementReference(event.target.value)} className={input} placeholder="Enter reference number" />
                    </label>
                  </div>
                </div>

                <fieldset className={formPanel}>
                  <legend className="sr-only">Signed documents</legend>
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className={sectionTitle}>Signed documents <span className="text-red-500">*</span></h4>
                    <span className={`text-xs ${mutedClass(isDark)}`}>PDF, PNG or JPG · up to 5 MB each</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {signedDocumentFields.map(({ key, label: documentLabel }, index) => (
                      <label key={key} className={`group flex min-w-0 cursor-pointer flex-col rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-gold-500 ${
                        signedFiles[key]
                          ? isDark ? 'border-emerald-700 bg-emerald-900/20' : 'border-emerald-300 bg-emerald-50'
                          : isDark ? 'border-gray-600 bg-gray-900/40 hover:border-gold-500' : 'border-gray-200 bg-gray-50 hover:border-gold-400'
                      }`}>
                        <span className="mb-3 flex items-center justify-between">
                          <span className={`text-xs font-semibold ${mutedClass(isDark)}`}>{String(index + 1).padStart(2, '0')}</span>
                          {signedFiles[key] ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <FileUp className="h-4 w-4 text-gold-600" />}
                        </span>
                        <span className="min-h-10 text-sm font-semibold leading-5">{documentLabel}</span>
                        <span className={`mt-3 truncate text-xs ${signedFiles[key] ? 'text-emerald-600' : mutedClass(isDark)}`} title={signedFiles[key]?.name}>
                          {signedFiles[key]?.name || 'Choose file'}
                        </span>
                        <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="sr-only" onChange={(event) => setSignedFiles((previous) => ({ ...previous, [key]: event.target.files?.[0] || null }))} />
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className={formPanel}>
                  <h4 className={`${sectionTitle} mb-3`}>Gold custody</h4>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="min-w-0">
                      <span className={label}>Gold receipt number{required}</span>
                      <input value={receiptNumber} onChange={(event) => setReceiptNumber(event.target.value)} className={input} placeholder="Enter receipt number" />
                    </label>
                    <label className="min-w-0">
                      <span className={label}>Storage location{required}</span>
                      <input value={storageLocation} onChange={(event) => setStorageLocation(event.target.value)} className={input} placeholder="Vault or storage reference" />
                    </label>
                  </div>
                </div>
              </div>
            </DetailSection>
          )}

          {!canPrepare && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
              An accepted offer and verified bank details are required before sending to Credit Approval.
            </p>
          )}
        </div>

        <footer className={`flex flex-col-reverse gap-3 border-t px-5 py-4 sm:flex-row sm:justify-end ${dividerClass(isDark)}`}>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className={`cursor-pointer rounded-lg px-5 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              isDark ? 'border border-gray-600 bg-gray-700 text-white hover:bg-gray-600' : 'border border-gray-300 bg-gray-100 text-gray-800 hover:bg-gray-200'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={sendToCreditApproval}
            disabled={busy || !canPrepare}
            className="cursor-pointer rounded-lg bg-gold-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gold-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Sending...' : 'Send to Credit Approval'}
          </button>
        </footer>
      </div>
    </div>
  );
}

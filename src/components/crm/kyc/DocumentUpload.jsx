'use client';
import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Crop, FileText, Image, Loader2, Upload, X } from 'lucide-react';
import { getKycDocument } from '@/lib/services/applicationKycService';
import { findDuplicateKycFileName } from '@/lib/kycDocuments';
import ImageCropModal from '@/components/crm/kyc/ImageCropModal';
import toast from 'react-hot-toast';

const fields = [['aadhaarFront', 'Aadhaar Front'], ['aadhaarBack', 'Aadhaar Back'], ['panCard', 'PAN Card'], ['photo', 'Photo'], ['addressProof', 'Current Address Proof']];
const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
const maxSize = 5 * 1024 * 1024;
// The customer photo opens in a passport-style frame; ID cards and proofs keep their own shape.
const defaultCropAspect = { photo: 'portrait' };

export function DocumentField({ fieldName, label, formik, isDark, error, applicationId, onUploadFile, compact = false }) {
  const inputRef = useRef(null);
  const file = formik.values[fieldName];
  const [previewUrl, setPreviewUrl] = useState(null);
  const [cropSource, setCropSource] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('idle');
  const isLocalFile = typeof File !== 'undefined' && file instanceof File;
  const isPdf = isLocalFile ? file.type === 'application/pdf' : typeof file === 'string' && /\.pdf$/i.test(file);

  useEffect(() => {
    let active = true;
    let url;
    setPreviewUrl(null);

    if (isLocalFile) {
      if (file.type.startsWith('image/')) {
        url = URL.createObjectURL(file);
        setPreviewUrl(url);
      }
    } else if (typeof file === 'string' && !isPdf) {
      getKycDocument(applicationId, fieldName).then((blob) => {
        if (!active || !blob.type.startsWith('image/')) return;
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      }).catch(() => {
        // Keep the document available through View Document if a thumbnail cannot load.
      });
    }

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [applicationId, fieldName, file, isLocalFile, isPdf]);

  const viewDocument = async () => {
    let tab;
    try {
      if (isLocalFile) {
        const url = previewUrl || URL.createObjectURL(file);
        window.open(url, '_blank', 'noopener,noreferrer');
        if (!previewUrl) window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      } else if (typeof file === 'string') {
        tab = window.open('', '_blank');
        const blob = await getKycDocument(applicationId, fieldName);
        const url = URL.createObjectURL(blob);
        if (tab) { tab.opener = null; tab.location.href = url; } else window.open(url, '_blank', 'noopener,noreferrer');
        window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
    } catch (caught) { tab?.close(); toast.error(caught.response?.data?.message || 'Could not open document'); }
  };

  const rejectFile = () => {
    formik.setFieldError(fieldName, 'Use a JPG, PNG or PDF up to 5 MB');
    formik.setFieldTouched(fieldName, true, false);
  };

  const acceptFile = async (nextFile) => {
    if (nextFile.size === 0 || nextFile.size > maxSize) {
      rejectFile();
      return;
    }
    const duplicateField = findDuplicateKycFileName(formik.values, fieldName, nextFile.name);
    if (duplicateField) {
      const message = 'This filename is already used by another document. Choose a different file.';
      formik.setFieldError(fieldName, message);
      formik.setFieldTouched(fieldName, true, false);
      return;
    }
    const previousFile = file;
    formik.setFieldValue(fieldName, nextFile, false);
    formik.setFieldError(fieldName, undefined);
    setUploadStatus('uploading');
    try {
      await onUploadFile(fieldName, nextFile);
      setUploadStatus('success');
    } catch (caught) {
      formik.setFieldValue(fieldName, previousFile || null, false);
      formik.setFieldError(fieldName, caught.response?.data?.message || caught.message || 'Could not upload document');
      formik.setFieldTouched(fieldName, true, false);
      setUploadStatus(previousFile ? 'success' : 'error');
    }
  };

  // Images go through the crop view first; the 5 MB limit is checked on the final (cropped) file.
  const chooseFile = (nextFile) => {
    if (inputRef.current) inputRef.current.value = '';
    if (!nextFile) return;
    if (!allowedTypes.includes(nextFile.type)) {
      rejectFile();
      return;
    }
    const duplicateField = findDuplicateKycFileName(formik.values, fieldName, nextFile.name);
    if (duplicateField) {
      const message = 'This filename is already used by another document. Choose a different file.';
      formik.setFieldError(fieldName, message);
      formik.setFieldTouched(fieldName, true, false);
      return;
    }
    if (nextFile.type.startsWith('image/')) setCropSource(nextFile);
    else acceptFile(nextFile);
  };

  const finishCrop = (croppedFile) => {
    setCropSource(null);
    acceptFile(croppedFile);
  };

  return <div>
    <label className={`block text-xs font-medium mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{label} <span className="text-red-500">*</span></label>
    {file ? <div className={`flex items-center rounded border-2 ${compact ? 'flex-wrap gap-2 p-2' : 'gap-3 p-3'} ${isDark ? 'border-gold-600/50 bg-gray-700 text-gray-100' : 'border-gold-200 bg-gray-50 text-gray-900'}`}>
      <div className={`${compact ? 'h-9 w-9' : 'h-14 w-14'} shrink-0 rounded flex items-center justify-center ${isDark ? 'bg-gray-600 text-gold-300' : 'bg-gold-100 text-gold-700'}`}>
        {previewUrl && !isPdf ? <img src={previewUrl} alt={`${label} preview`} className={`${compact ? 'h-8 w-8' : 'h-12 w-12'} rounded object-cover`} /> : isPdf ? <FileText className="w-5 h-5" /> : <Image className="w-5 h-5" />}
      </div>
      <span className={`${compact ? 'basis-[calc(100%-3rem)] text-xs' : 'flex-1 text-sm'} min-w-0 truncate`}>{isLocalFile ? file.name : file.split('/').pop()}</span>
      {isLocalFile && !isPdf && (
        <button type="button" disabled={uploadStatus === 'uploading'} onClick={() => setCropSource(file)} className={`inline-flex cursor-pointer items-center gap-1 text-xs font-semibold hover:underline disabled:opacity-50 ${isDark ? 'text-gold-300' : 'text-gold-700'}`}>
          <Crop className="h-3.5 w-3.5" />Crop
        </button>
      )}
      <button type="button" onClick={viewDocument} className={`cursor-pointer text-xs font-semibold hover:underline ${isDark ? 'text-gold-300' : 'text-gold-700'}`}>View Document</button>
      <button type="button" disabled={uploadStatus === 'uploading'} aria-label={`Remove ${label}`} onClick={() => { formik.setFieldValue(fieldName, null); formik.setFieldError(fieldName, undefined); setUploadStatus('idle'); if (inputRef.current) inputRef.current.value = ''; }} className="cursor-pointer p-1 text-red-500 disabled:opacity-50"><X className="w-4 h-4" /></button>
    </div> : <button type="button" disabled={uploadStatus === 'uploading'} onClick={() => inputRef.current?.click()} className={`w-full cursor-pointer rounded border-2 border-dashed flex flex-col items-center justify-center disabled:cursor-not-allowed disabled:opacity-50 ${compact ? 'min-h-20 gap-1 p-2' : 'gap-2 p-6'} ${isDark ? 'border-gold-600/30 bg-gray-700/50 text-gray-200 hover:bg-gray-700' : 'border-gold-300 bg-gray-50 text-gray-700 hover:bg-gold-50'}`}>
      <Upload className={`${compact ? 'w-5 h-5' : 'w-8 h-8'} ${isDark ? 'text-gold-300' : 'text-gold-600'}`} /><span className={compact ? 'text-xs' : 'text-sm'}>Click to upload{compact ? '' : ` ${label}`}</span><span className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>JPG, PNG, PDF (Max 5 MB)</span>
    </button>}
    <input ref={inputRef} type="file" disabled={uploadStatus === 'uploading'} accept="image/jpeg,image/png,application/pdf" onChange={(event) => chooseFile(event.target.files?.[0])} className="hidden" />
    {uploadStatus === 'uploading' && <div role="status" className={`mt-1 flex items-center gap-1 text-xs ${isDark ? 'text-gold-300' : 'text-gold-700'}`}><Loader2 className="h-3.5 w-3.5 animate-spin" />Uploading...</div>}
    {file && !error && uploadStatus !== 'uploading' && uploadStatus !== 'error' && (typeof file === 'string' || uploadStatus === 'success') && <div role="status" className={`mt-1 flex items-center gap-1 text-xs font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}><Check className="h-3.5 w-3.5" />Uploaded successfully</div>}
    {error && <div className="text-xs mt-1 text-red-500 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /><span>{error}</span></div>}
    {cropSource && (
      <ImageCropModal
        file={cropSource}
        title={label}
        defaultAspect={defaultCropAspect[fieldName]}
        onCancel={() => setCropSource(null)}
        onDone={finishCrop}
      />
    )}
  </div>;
}

export default function DocumentUpload({ formik, isDark, errors = {}, touched = {}, applicationId, onUploadFile }) {
  return <div className={`rounded-xl shadow-lg border-2 overflow-hidden ${isDark ? 'bg-gray-800 border-gold-700/50' : 'bg-white border-gold-200'}`}>
    <div className="p-5"><h3 className={`text-lg font-semibold mb-4 ${isDark ? 'text-gold-400' : 'text-gold-600'}`}>KYC Documents</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{fields.map(([fieldName, label]) => <DocumentField key={fieldName} fieldName={fieldName} label={label} formik={formik} isDark={isDark} applicationId={applicationId} onUploadFile={onUploadFile} error={touched[fieldName] ? errors[fieldName] : null} />)}</div>
    </div>
  </div>;
}

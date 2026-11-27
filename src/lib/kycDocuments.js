export const KYC_DOCUMENT_FIELDS = [
  'aadhaarFront', 'aadhaarBack', 'panCard', 'photo', 'addressProof',
  'nomineeAadhaarFront', 'nomineeAadhaarBack', 'nomineePanCard',
];

export function findDuplicateKycFileName(values, fieldName, fileName) {
  const normalizedName = fileName?.trim().toLowerCase();
  if (!normalizedName) return null;
  return KYC_DOCUMENT_FIELDS.find((field) => {
    if (field === fieldName) return false;
    const selectedFile = values[field];
    return selectedFile && typeof selectedFile === 'object'
      && selectedFile.name?.trim().toLowerCase() === normalizedName;
  }) || null;
}

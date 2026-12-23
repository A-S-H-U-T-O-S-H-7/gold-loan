export const PROCESSING_FEE_GST_RATE = 0.18;
export const PROCESSING_FEE_GST_CHARGE = 'GST on Processing Fee (18%)';

export function processingFeeGst(fee) {
  return Math.round(Math.round(Number(fee)) * PROCESSING_FEE_GST_RATE);
}

export function hasCurrentProcessingFeeGst(offer, fee) {
  const expected = processingFeeGst(fee);
  const charges = offer?.charges?.filter((charge) => charge.name === PROCESSING_FEE_GST_CHARGE) || [];
  return expected === 0 ? charges.length === 0 : charges.length === 1 &&
    charges[0].deductedUpfront && Number(charges[0].amount) === expected;
}

export function calculateOfferEligibility(ltvAmount, interestRate, interestRatePeriod, tenureValue, tenureUnit, repaymentMode) {
  const ltv = Number(ltvAmount);
  const rate = Number(interestRate);
  const tenure = Number(tenureValue);
  const months = tenureUnit === 'YEARS' ? tenure * 12 : tenure;

  if (interestRate === '' || tenureValue === '' || !Number.isFinite(ltv) || ltv < 0 ||
      !Number.isFinite(rate) || rate < 0 || !Number.isInteger(months) || months < 1 || months > 600) {
    return null;
  }

  if (repaymentMode === 'MONTHLY_INTEREST' || repaymentMode === 'EMI') {
    return Math.floor(ltv);
  }
  if (repaymentMode !== 'BULLET') return null;

  const monthlyRate = rate / (interestRatePeriod === 'MONTHLY' ? 100 : 1200);
  return Math.floor(ltv / (1 + monthlyRate * months));
}

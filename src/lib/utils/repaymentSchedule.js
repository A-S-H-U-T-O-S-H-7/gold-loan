const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const roundRupee = (value) => Math.round(value + Number.EPSILON);

export function addMonths(dateString, months) {
  const [year, month, day] = dateString.split('-').map(Number);
  const target = new Date(year, month - 1 + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return target;
}

export function calculateRepaymentSchedule({ amount, interestRate, interestRatePeriod, tenureValue, tenureUnit, repaymentMode, startDate }) {
  const principal = Number(amount);
  const rate = Number(interestRate);
  const tenure = Number(tenureValue);
  const months = tenureUnit === 'YEARS' ? tenure * 12 : tenure;
  if (amount === '' || interestRate === '' || tenureValue === '' || !Number.isFinite(principal) || principal <= 0 || !Number.isFinite(rate) || rate < 0 || !Number.isInteger(months) || months < 1 || months > 600 || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return null;

  const monthlyRate = rate / (interestRatePeriod === 'MONTHLY' ? 100 : 1200);
  const emi = repaymentMode === 'EMI'
    ? roundRupee(monthlyRate === 0 ? principal / months : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months)))
    : 0;
  const rows = [];
  let balance = roundMoney(principal);
  let totalInterest = 0;
  let totalPayment = 0;

  for (let month = 1; month <= months; month += 1) {
    const interest = repaymentMode === 'BULLET'
      ? (month === months ? roundMoney(principal * monthlyRate * months) : 0)
      : repaymentMode === 'MONTHLY_INTEREST' && month === months
        ? roundMoney(principal * monthlyRate * months - totalInterest)
        : repaymentMode === 'EMI' ? roundRupee(balance * monthlyRate) : roundMoney(balance * monthlyRate);
    const principalPaid = repaymentMode === 'BULLET' || repaymentMode === 'MONTHLY_INTEREST'
      ? (month === months ? balance : 0)
      : (month === months ? balance : Math.min(balance, Math.max(0, roundMoney(emi - interest))));
    const payment = roundMoney(interest + principalPaid);
    balance = roundMoney(balance - principalPaid);
    totalInterest = roundMoney(totalInterest + interest);
    totalPayment = roundMoney(totalPayment + payment);
    rows.push({ month, dueDate: addMonths(startDate, month), interest, principal: principalPaid, payment, balance });
  }

  return { rows, monthlyPayment: emi, totalInterest, totalPayment };
}

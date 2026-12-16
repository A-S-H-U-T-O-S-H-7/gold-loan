const cents = (value) => Math.round(Number(value || 0) * 100);
const amount = (value) => Number((value / 100).toFixed(2));

export default function buildSoa(loan, scheduleRows = [], payments = []) {
  const paidBySchedule = new Map();
  payments.forEach((payment) => {
    (payment.allocations || []).forEach((allocation) => {
      if (allocation.repaymentScheduleId == null) return;
      const key = String(allocation.repaymentScheduleId);
      const current = paidBySchedule.get(key) || { principal: 0, interest: 0, charges: 0, dates: new Set() };
      const component = allocation.component?.toLowerCase();
      if (['principal', 'interest', 'charges'].includes(component)) current[component] += cents(allocation.amount);
      if (payment.receivedAt) current.dates.add(payment.receivedAt);
      paidBySchedule.set(key, current);
    });
  });

  const totals = {
    principalDue: cents(loan.principalAmount),
    interestDue: 0, chargesDue: 0,
    principalPaid: 0, interestPaid: 0, chargesPaid: 0,
    collectionReceived: cents(loan.totalReceived),
  };
  let cumulativeInterestDue = 0;
  let cumulativeChargesDue = 0;
  let cumulativePrincipalPaid = 0;
  let cumulativeInterestPaid = 0;
  let cumulativeChargesPaid = 0;
  const rows = [...scheduleRows].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate) || a.installmentNo - b.installmentNo).map((schedule) => {
    const paid = paidBySchedule.get(String(schedule.id)) || { principal: 0, interest: 0, charges: 0, dates: new Set() };
    const principalDue = cents(schedule.principalDue);
    const interestDue = cents(schedule.interestDue);
    const chargesDue = cents(schedule.chargesDue);
    cumulativeInterestDue += interestDue;
    cumulativeChargesDue += chargesDue;
    cumulativePrincipalPaid += paid.principal;
    cumulativeInterestPaid += paid.interest;
    cumulativeChargesPaid += paid.charges;
    totals.interestDue += interestDue;
    totals.chargesDue += chargesDue;
    totals.principalPaid += paid.principal;
    totals.interestPaid += paid.interest;
    totals.chargesPaid += paid.charges;
    const principalRemaining = Math.max(0, totals.principalDue - cumulativePrincipalPaid);
    const interestRemaining = Math.max(0, cumulativeInterestDue - cumulativeInterestPaid);
    const chargesRemaining = Math.max(0, cumulativeChargesDue - cumulativeChargesPaid);
    return {
      installmentNo: schedule.installmentNo,
      dueDate: schedule.dueDate,
      collectionDates: [...paid.dates].sort(),
      principalDue: amount(principalDue),
      interestDue: amount(interestDue),
      chargesDue: amount(chargesDue),
      collectionReceived: amount(paid.principal + paid.interest + paid.charges),
      principalPaid: amount(paid.principal),
      interestPaid: amount(paid.interest),
      chargesPaid: amount(paid.charges),
      principalRemaining: amount(principalRemaining),
      interestRemaining: amount(interestRemaining),
      chargesRemaining: amount(chargesRemaining),
      totalRemaining: amount(principalRemaining + interestRemaining + chargesRemaining),
    };
  });
  return {
    loan,
    rows,
    totals: Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, amount(value)])),
    payments,
  };
}

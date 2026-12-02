export function loanMaturityPreview(transactionDate, tenureValue, tenureUnit) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(transactionDate || '')) return '';
  const months = Number(tenureValue) * (tenureUnit === 'YEARS' ? 12 : 1);
  if (!Number.isInteger(months) || months <= 0) return '';
  const [year, month, day] = transactionDate.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, day));
  if (start.toISOString().slice(0, 10) !== transactionDate) return '';
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}

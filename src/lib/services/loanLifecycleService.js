import { getManageApplications, getLoanPayments } from '@/lib/services/loanAccountService';

const indiaToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const day = (value) => String(value || '').slice(0, 10);
const cents = (value) => Math.round(Number(value || 0) * 100);
const amount = (value) => Number((value / 100).toFixed(2));

async function allMatchingLoans(type, params) {
  const query = {
    status: type === 'closed' ? 'CLOSED' : 'ALL',
    per_page: 100,
    date_from: params.date_from || '',
    date_to: params.date_to || '',
    ...(params.branch_id ? { branch_id: params.branch_id } : {}),
    ...(params.search ? { search: params.search } : {}),
    ...(params.search_value ? { search_by: params.search_by, search_value: params.search_value } : {}),
  };
  const first = await getManageApplications({ ...query, page: 1 });
  const totalPages = Number(first.pagination?.total_pages || 1);
  const rows = [...(first.data || [])];
  for (let page = 2; page <= totalPages; page += 5) {
    const pages = Array.from({ length: Math.min(5, totalPages - page + 1) }, (_, index) => page + index);
    const responses = await Promise.all(pages.map((current) => getManageApplications({ ...query, page: current })));
    responses.forEach((response) => rows.push(...(response.data || [])));
  }
  return rows;
}

export const getLifecycleLoans = (type) => async (params = {}) => {
  const today = indiaToday();
  const rows = (await allMatchingLoans(type, params)).filter((loan) => {
    const outstanding = cents(loan.totalOutstanding);
    if (type === 'closed') return loan.status === 'CLOSED' && outstanding === 0;
    return loan.status !== 'CLOSED' && outstanding > 0 && day(loan.maturityDate) >= today;
  });
  const summary = {
    count: rows.length,
    principal: amount(rows.reduce((sum, loan) => sum + cents(loan.principalAmount), 0)),
    collected: amount(rows.reduce((sum, loan) => sum + cents(loan.totalReceived), 0)),
    outstanding: amount(rows.reduce((sum, loan) => sum + cents(loan.totalOutstanding), 0)),
    dueSoon: type === 'active' ? rows.filter((loan) => {
      const days = Math.floor((Date.parse(`${day(loan.maturityDate)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
      return days >= 0 && days <= 30;
    }).length : 0,
  };
  const page = Math.max(1, Number(params.page) || 1);
  const perPage = Math.min(100, Math.max(1, Number(params.per_page) || 10));
  const offset = (page - 1) * perPage;
  const data = rows.slice(offset, offset + perPage);
  if (type === 'closed' && !params.export_all) {
    for (let index = 0; index < data.length; index += 5) {
      await Promise.all(data.slice(index, index + 5).map(async (loan) => {
        try {
          const payments = await getLoanPayments(loan.id);
          loan.closedAt = (payments.data || []).reduce((latest, payment) => !latest || new Date(payment.receivedAt) > new Date(latest) ? payment.receivedAt : latest, null);
        } catch { loan.closedAt = null; }
      }));
    }
  }
  return {
    data: params.export_all ? rows : data,
    summary,
    pagination: { total: rows.length, current_page: page, per_page: perPage, total_pages: Math.ceil(rows.length / perPage) },
  };
};

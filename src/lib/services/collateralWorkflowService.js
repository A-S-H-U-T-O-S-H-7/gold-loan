import api from '@/utils/axiosInsatnce';
import { getManageApplications, getLoanAccountDetail } from '@/lib/services/loanAccountService';

const base = '/crm/collateral-workflow';
let workflowRoutesUnavailable = false;
const missingRoute = (error) => error.response?.status === 404 && String(error.response?.data?.message || '').includes('Route not found');
const indiaToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const dateOnly = (value) => String(value || '').slice(0, 10);
const indiaDate = (value) => value ? new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0, 10) : '';
const ninetyDaysAfter = (value) => new Date(Date.parse(`${dateOnly(value)}T00:00:00Z`) + 90 * 86400000).toISOString().slice(0, 10);
const daysSince = (value, today) => Math.max(0, Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dateOnly(value)}T00:00:00Z`)) / 86400000));
const asWorkflowRow = (loan, today = indiaToday()) => ({
  id: loan.id, loanNo: loan.loanNo, applicationNo: loan.applicationNo,
  customerName: loan.customerName, mobile: loan.mobile, email: loan.email,
  branchName: loan.branchName, maturityDate: loan.maturityDate,
  disbursementDate: loan.disbursementDate,
  outstanding: Number(loan.totalOutstanding || 0),
  overdueAmount: Number(loan.overdueAmount || 0),
  overdueDays: Number(loan.overdueDays || 0),
  daysPastMaturity: daysSince(loan.maturityDate, today),
  auctionEligibleOn: ninetyDaysAfter(loan.maturityDate),
  packetReference: loan.packetReference || loan.custody?.receiptNumber || null,
  storageLocation: loan.storageReference || loan.custody?.storageLocation || null,
  itemCount: loan.itemCount ?? loan.evaluation?.items?.length ?? 0,
  netWeight: Number(loan.totalNetWeight ?? loan.evaluation?.totalNetWeight ?? 0),
  valuation: Number(loan.valuation ?? loan.evaluation?.totalValuation ?? 0),
  goldItems: (loan.evaluation?.items || []).map((item) => ({ itemType: item.itemType, quantity: item.quantity, purity: item.purity, grossWeight: item.grossWeight, netWeight: item.netWeight, description: item.description })),
  closedAt: null, notice: null, notices: [], release: null, workflowAvailable: false,
});

async function getAllLoans(type, params) {
  const query = { per_page: 100, status: type === 'release' ? 'CLOSED' : 'ALL', date_from: params.date_from || '', date_to: params.date_to || '' };
  const first = await getManageApplications({ ...query, page: 1 });
  const totalPages = Number(first.pagination?.total_pages || 1);
  const rows = [...(first.data || [])];
  for (let page = 2; page <= totalPages; page += 5) {
    const results = await Promise.all(Array.from({ length: Math.min(5, totalPages - page + 1) }, (_, index) => getManageApplications({ ...query, page: page + index })));
    results.forEach((result) => rows.push(...(result.data || [])));
  }
  return rows;
}

async function localLoanQueue(type, params) {
  const today = indiaToday();
  const search = String(params.search || params.search_value || '').trim().toLocaleLowerCase();
  const rows = (await getAllLoans(type, params)).map((loan) => ({ ...asWorkflowRow(loan, today), status: loan.status }))
    .filter((loan) => type === 'release'
      ? loan.status === 'CLOSED' && loan.outstanding === 0
      : Number.isFinite(loan.outstanding) && loan.outstanding > 0 && (type === 'auction'
        ? loan.auctionEligibleOn <= today
        : loan.auctionEligibleOn > today && (loan.overdueAmount > 0 || dateOnly(loan.maturityDate) < today)))
    .filter((loan) => (!params.date_from || indiaDate(loan.disbursementDate) >= params.date_from) && (!params.date_to || indiaDate(loan.disbursementDate) <= params.date_to))
    .filter((loan) => !search || [loan.loanNo, loan.applicationNo, loan.customerName, loan.mobile].some((value) => String(value || '').toLocaleLowerCase().includes(search)))
    .sort((a, b) => dateOnly(a.maturityDate).localeCompare(dateOnly(b.maturityDate)) || Number(a.id) - Number(b.id));
  const page = Math.max(1, Number(params.page) || 1);
  const perPage = Math.min(100, Math.max(1, Number(params.per_page) || 10));
  return { data: rows.slice((page - 1) * perPage, page * perPage), pagination: { total: rows.length, current_page: page, per_page: perPage, total_pages: Math.ceil(rows.length / perPage) } };
}

export const getCollateralQueue = (type) => async (params = {}) => {
  if (workflowRoutesUnavailable) return localLoanQueue(type, params);
  try { return (await api.get(`${base}/queues/${type}`, { params })).data; }
  catch (error) {
    if (!missingRoute(error)) throw error;
    workflowRoutesUnavailable = true;
    return localLoanQueue(type, params);
  }
};
export const getCollateralDetail = async (loanId, allowLoanFallback = false) => {
  if (allowLoanFallback && workflowRoutesUnavailable) return asWorkflowRow(await getLoanAccountDetail(loanId));
  try { return (await api.get(`${base}/${loanId}`)).data; }
  catch (error) {
    if (!allowLoanFallback || !missingRoute(error)) throw error;
    workflowRoutesUnavailable = true;
    return asWorkflowRow(await getLoanAccountDetail(loanId));
  }
};
export const recordGoldRelease = async (loanId, payload) => (await api.post(`${base}/${loanId}/release`, payload)).data;
export const createAuctionNotice = async (loanId, payload) => (await api.post(`${base}/${loanId}/notices`, payload)).data;
export const recordNoticeDispatch = async (loanId, noticeId, payload) => (await api.post(`${base}/${loanId}/notices/${noticeId}/dispatch`, payload)).data;
export const recordNoticeAcknowledgement = async (loanId, noticeId, payload) => (await api.post(`${base}/${loanId}/notices/${noticeId}/acknowledgement`, payload)).data;
export const getNoticePdf = (loanId, noticeId) => api.get(`${base}/${loanId}/notices/${noticeId}/pdf`, { responseType: 'blob' });
export const getReleasePdf = (loanId) => api.get(`${base}/${loanId}/release/pdf`, { responseType: 'blob' });

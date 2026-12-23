import api from '@/utils/axiosInsatnce';
import { getManageApplications, getLoanAccountDetail, getLoanSchedule, getLoanPayments } from '@/lib/services/loanAccountService';

let ledgerRoutesUnavailable = false;
const missingRoute = (error) => error.response?.status === 404 && String(error.response?.data?.message || '').includes('Route not found');
const missingPdfRoute = async (error) => {
  if (error.response?.status !== 404) return false;
  const body = error.response.data;
  if (!(body instanceof Blob)) return missingRoute(error);
  try { return String((await body.text())).includes('Route not found'); }
  catch { return false; }
};
const cents = (value) => Math.round(Number(value || 0) * 100);
const amount = (value) => Number((value / 100).toFixed(2));

const localList = async (params) => {
  const result = await getManageApplications(params);
  return {
    ...result,
    data: (result.data || []).map((loan) => ({
      id: loan.id,
      loanNo: loan.loanNo,
      applicationNo: loan.applicationNo,
      customerName: loan.customerName,
      mobile: loan.mobile,
      branchName: loan.branchName,
      disbursementDate: loan.disbursementDate,
      dueDate: loan.nextDueDate || loan.maturityDate,
      principalAmount: loan.principalAmount,
      totalReceived: loan.totalReceived,
      balance: loan.totalOutstanding,
      overdueAmount: loan.overdueAmount,
      status: loan.status,
    })),
  };
};

const localDetail = async (id) => {
  const [loan, scheduleResult, paymentsResult] = await Promise.all([
    getLoanAccountDetail(id), getLoanSchedule(id), getLoanPayments(id),
  ]);
  const payments = paymentsResult.data || [];
  const events = [{
    id: 'opening', date: loan.disbursementDate, order: 0, particular: 'Loan disbursed',
    debit: cents(loan.principalAmount), credit: 0, reference: loan.transactionReference || '',
  }];
  const paidBySchedule = new Map();
  payments.forEach((payment) => {
    const interest = payment.allocations.filter((part) => part.component === 'INTEREST').reduce((sum, part) => sum + cents(part.amount), 0);
    const charges = payment.allocations.filter((part) => part.component === 'CHARGES').reduce((sum, part) => sum + cents(part.amount), 0);
    payment.allocations.forEach((part) => {
      const key = `${part.repaymentScheduleId}:${part.component}`;
      paidBySchedule.set(key, (paidBySchedule.get(key) || 0) + cents(part.amount));
    });
    if (interest) events.push({ id: `${payment.id}-interest`, date: payment.receivedAt, order: 1, particular: 'Interest on collection', debit: interest, credit: 0, reference: payment.reference });
    if (charges) events.push({ id: `${payment.id}-charges`, date: payment.receivedAt, order: 2, particular: 'Charges on collection', debit: charges, credit: 0, reference: payment.reference });
    events.push({ id: `${payment.id}-payment`, date: payment.receivedAt, order: 3, particular: `Collection received (${payment.method})`, debit: 0, credit: cents(payment.amount), reference: payment.reference });
  });
  events.sort((a, b) => {
    if (a.id === 'opening') return -1;
    if (b.id === 'opening') return 1;
    return new Date(a.date) - new Date(b.date) || a.order - b.order || String(a.id).localeCompare(String(b.id));
  });
  let runningBalance = 0;
  const entries = events.map((event) => {
    runningBalance += event.debit - event.credit;
    return { ...event, debit: amount(event.debit), credit: amount(event.credit), balance: amount(runningBalance) };
  });
  const schedule = (scheduleResult.data || []).map((row) => {
    const paid = (component) => paidBySchedule.get(`${row.id}:${component}`) || 0;
    return {
      installmentNo: row.installmentNo, dueDate: row.dueDate,
      principalDue: row.principalDue, interestDue: row.interestDue, chargesDue: row.chargesDue,
      principalPaid: amount(paid('PRINCIPAL')), interestPaid: amount(paid('INTEREST')), chargesPaid: amount(paid('CHARGES')),
    };
  });
  return {
    loan: {
      id: loan.id, loanNo: loan.loanNo, applicationNo: loan.applicationNo,
      customerName: loan.customerName, mobile: loan.mobile, branchName: loan.branchName,
      disbursementDate: loan.disbursementDate, maturityDate: loan.maturityDate,
      principalAmount: loan.principalAmount, totalReceived: loan.totalReceived,
      totalOutstanding: loan.totalOutstanding, overdueAmount: loan.overdueAmount,
      status: loan.status, repaymentMode: loan.repaymentMode,
    },
    entries, schedule,
    totals: {
      debits: amount(events.reduce((sum, event) => sum + event.debit, 0)),
      credits: amount(events.reduce((sum, event) => sum + event.credit, 0)),
      postedBalance: amount(runningBalance),
    },
  };
};

export const getLedgers = async (params = {}) => {
  if (ledgerRoutesUnavailable) return localList(params);
  try {
    return await api.get('/crm/ledger', { params });
  } catch (error) {
    if (!missingRoute(error)) throw error;
    ledgerRoutesUnavailable = true;
    return localList(params);
  }
};

export const getLedgerDetail = async (id) => {
  if (ledgerRoutesUnavailable) return localDetail(id);
  try {
    return (await api.get(`/crm/ledger/${id}`)).data;
  } catch (error) {
    if (!missingRoute(error)) throw error;
    ledgerRoutesUnavailable = true;
    return localDetail(id);
  }
};

export const getLedgerPdf = async (id) => {
  if (!ledgerRoutesUnavailable) {
    try {
      return await api.get(`/crm/ledger/${id}/pdf`, { responseType: 'blob' });
    } catch (error) {
      if (!await missingPdfRoute(error)) throw error;
      ledgerRoutesUnavailable = true;
    }
  }
  const statement = await localDetail(id);
  const { createLedgerPdf } = await import('@/components/crm/ledger/LedgerPdf');
  return createLedgerPdf(statement);
};

import api from '@/utils/axiosInsatnce';
import { getLoanAccountDetail, getLoanPayments, getLoanSchedule } from '@/lib/services/loanAccountService';
import buildSoa from '@/components/crm/soa/buildSoa';

export async function getSoaData(loanId) {
  try {
    return (await api.get(`/crm/statement-of-account/${loanId}`)).data;
  } catch (error) {
    const isUndeployedRoute = error.response?.status === 404
      && String(error.response?.data?.message || '').includes('Route not found');
    if (!isUndeployedRoute) throw error;
    const [loan, schedule, payments] = await Promise.all([
      getLoanAccountDetail(loanId),
      getLoanSchedule(loanId),
      getLoanPayments(loanId),
    ]);
    return buildSoa(loan, schedule.data || [], payments.data || []);
  }
}

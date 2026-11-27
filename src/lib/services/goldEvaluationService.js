import api from '@/utils/axiosInsatnce';

export async function getGoldEvaluationApplications(params = {}) {
  return api.get('/crm/applications', { params: { status: 'GOLD_EVALUATION', ...params } });
}

export async function getEvaluation(id) {
  const response = await api.get(`/crm/applications/evaluation/${id}`, { timeout: 30000 });
  return response.data;
}

export function getEvaluatedReportPdf(id) {
  return api.get(`/crm/applications/evaluation/report/${id}`, { responseType: 'blob', timeout: 60000 });
}

export async function saveEvaluationDraft(id, payload) {
  const response = await api.put(`/crm/applications/evaluation/${id}`, payload, { timeout: 60000 });
  return response.data;
}

export async function finalizeEvaluation(id) {
  const response = await api.post(`/crm/applications/evaluation/finalize/${id}`);
  return response.data;
}

export async function refreshEvaluationRates(id) {
  const response = await api.post(`/crm/applications/evaluation/refresh-rates/${id}`);
  return response.data;
}

export async function changeEvaluationApplicationStatus(id, status, remark) {
  const response = await api.patch(`/crm/applications/status/${id}`, { status, remark });
  return response.data;
}

export async function uploadGoldItemImage(id, file) {
  const response = await api.post(`/crm/applications/evaluation/images/${id}`, file, {
    headers: { 'Content-Type': 'application/octet-stream' },
    timeout: 30000,
  });
  return response.data.file_key;
}

export async function uploadGoldCertificate(id, file) {
  const response = await api.post(`/crm/applications/evaluation/certificate/${id}`, file, {
    headers: { 'Content-Type': 'application/octet-stream' },
    timeout: 30000,
  });
  return response.data.file_key;
}

export function getGoldCertificate(id) {
  return api.get(`/crm/applications/evaluation/certificate/${id}`, { responseType: 'blob' });
}

export function getGoldItemImage(imageId) {
  return api.get(`/crm/applications/evaluation/image/${imageId}`, { responseType: 'blob', timeout: 30000 });
}

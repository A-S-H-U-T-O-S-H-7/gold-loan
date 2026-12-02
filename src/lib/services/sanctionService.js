import api from '@/utils/axiosInsatnce';

export const getSanctionApplications = (params = {}) =>
  api.get('/crm/applications', { params: { ...params, status: 'SANCTION' } });

export const changeSanctionStatus = (id, status, remark) =>
  api.patch(`/crm/applications/status/${id}`, { status, remark });

export async function uploadSignedDocument(id, type, file) {
  const response = await api.post(`/crm/applications/sanction/signed-document/${id}`, file, {
    params: { type },
    headers: { 'Content-Type': 'application/octet-stream' },
    timeout: 30000,
  });
  return response.data.fileKey;
}

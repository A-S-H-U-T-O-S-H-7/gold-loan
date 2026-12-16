import { Suspense } from 'react';
import SoaPage from '@/components/crm/soa/SoaPage';

export default function Page() {
  return <Suspense fallback={<div className="p-6">Loading statement of account...</div>}><SoaPage /></Suspense>;
}

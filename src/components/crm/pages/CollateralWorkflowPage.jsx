'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Download, Eye, FileWarning, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '@/components/crm/ui/PageHeader';
import Pagination from '@/components/crm/ui/Pagination';
import LoanSoaLink from '@/components/crm/soa/LoanSoaLink';
import useApplicationList from '@/components/crm/application-list/useApplicationList';
import ApplicationListFilters from '@/components/crm/application-list/ApplicationListFilters';
import { useThemeStore } from '@/lib/store/useThemeStore';
import { getCollateralQueue, getCollateralDetail, recordGoldRelease, createAuctionNotice, recordNoticeDispatch, recordNoticeAcknowledgement, getNoticePdf, getReleasePdf } from '@/lib/services/collateralWorkflowService';

const loaders = { release: getCollateralQueue('release'), overdue: getCollateralQueue('overdue'), auction: getCollateralQueue('auction') };
const titles = { release: 'Gold Release', overdue: 'Overdue Loans', auction: 'Gold Auction' };
const descriptions = {
  release: 'Fully settled loans awaiting verified gold handover. Release is due the same day where possible.',
  overdue: 'Loans with unpaid instalments or an unpaid balance after maturity. Collect or settle before auction eligibility.',
  auction: 'Loans still unpaid 90 days after maturity. Prepare and record a repayment notice before any auction procedure.',
};
const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';
const errorText = (error) => error.response?.data?.message || 'The request could not be completed.';
function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const blankRelease = { recipientType: 'BORROWER', recipientName: '', idType: '', idLastFour: '', authorityReference: '', verifierName: '', custodianName: '', acknowledgementReference: '', itemCheckConfirmed: false, recipientConfirmed: false, remarks: '' };
const blankNotice = { responseDueDate: '', language: 'English' };
const blankDispatch = { channel: 'REGISTERED_POST', dispatchReference: '', acknowledgementReference: '' };

export default function CollateralWorkflowPage({ type }) {
  const isDark = useThemeStore((state) => state.theme) === 'dark';
  const list = useApplicationList(loaders[type]);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [release, setRelease] = useState(blankRelease);
  const [notice, setNotice] = useState(blankNotice);
  const [dispatch, setDispatch] = useState(blankDispatch);
  const [acknowledgement, setAcknowledgement] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const button = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${isDark ? 'border-gold-700 bg-gray-800 text-gold-300 hover:bg-gray-700' : 'border-gold-300 bg-white text-gold-800 hover:bg-gold-50'}`;
  const primary = 'inline-flex cursor-pointer items-center justify-center rounded-lg bg-gold-600 px-4 py-2 text-sm font-semibold text-white hover:bg-gold-700 disabled:cursor-not-allowed disabled:opacity-50';
  const input = `w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gold-400 ${isDark ? 'border-gray-600 bg-gray-800 text-white' : 'border-gold-300 bg-white text-gray-900'}`;
  const label = 'block text-xs font-semibold uppercase tracking-wide mb-1';
  const box = `rounded-xl border p-4 ${isDark ? 'border-gold-700/50 bg-gray-800' : 'border-gold-200 bg-white'}`;
  const refreshDetail = async (id) => { setDetail(await getCollateralDetail(id, true)); list.refresh(); };
  const open = async (row) => {
    setLoadingDetail(true);
    try {
      const next = await getCollateralDetail(row.id, true);
      setDetail(next);
      setRelease({ ...blankRelease, recipientName: next.customerName });
      setNotice(blankNotice);
      setDispatch(blankDispatch);
      setAcknowledgement('');
    } catch (error) { toast.error(errorText(error)); }
    finally { setLoadingDetail(false); }
  };
  const submitRelease = async (event) => {
    event.preventDefault();
    setSaving(true);
    try { await recordGoldRelease(detail.id, release); toast.success('Gold handover recorded.'); await refreshDetail(detail.id); }
    catch (error) { toast.error(errorText(error)); }
    finally { setSaving(false); }
  };
  const submitNotice = async (event) => {
    event.preventDefault();
    setSaving(true);
    try { await createAuctionNotice(detail.id, notice); toast.success('Notice created. Download and dispatch it, then record proof.'); await refreshDetail(detail.id); }
    catch (error) { toast.error(errorText(error)); }
    finally { setSaving(false); }
  };
  const submitDispatch = async (event) => {
    event.preventDefault();
    setSaving(true);
    try { await recordNoticeDispatch(detail.id, detail.notices[0].id, dispatch); toast.success('Notice dispatch proof recorded.'); await refreshDetail(detail.id); }
    catch (error) { toast.error(errorText(error)); }
    finally { setSaving(false); }
  };
  const submitAcknowledgement = async (event) => {
    event.preventDefault();
    setSaving(true);
    try { await recordNoticeAcknowledgement(detail.id, detail.notices[0].id, { acknowledgementReference: acknowledgement }); toast.success('Acknowledgement recorded.'); await refreshDetail(detail.id); }
    catch (error) { toast.error(errorText(error)); }
    finally { setSaving(false); }
  };
  const pdf = async (kind, noticeId) => {
    setPdfBusy(true);
    try { download(kind === 'release' ? await getReleasePdf(detail.id) : await getNoticePdf(detail.id, noticeId), `${kind}-${detail.loanNo}.pdf`); }
    catch (error) { toast.error(errorText(error)); }
    finally { setPdfBusy(false); }
  };
  const edit = (setter, key) => (event) => setter((current) => ({ ...current, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));
  const cell = `border-r px-2 py-3 text-center text-sm last:border-r-0 ${isDark ? 'border-gold-700/40' : 'border-gold-200'}`;

  return <div className={`min-h-screen min-w-0 p-3 sm:p-5 ${isDark ? 'bg-gray-900 text-white' : 'bg-gold-50/30 text-gray-900'}`}>
    <PageHeader title={titles[type]} count={list.pagination.total} isDark={isDark} actions={<button className={button} onClick={list.refresh} disabled={list.loading}><RefreshCw className="h-4 w-4" /> Refresh</button>} />
    <p className={`mb-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>{descriptions[type]}</p>
    <p className={`mb-2 text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Date range filters the disbursement date.</p>
    <ApplicationListFilters list={list} isDark={isDark} showBranch={false} compact matchPendingStyle
      searchOptions={[{ value: 'all', label: 'All fields' }]}
      searchPlaceholder="Search loan no., application no., customer or mobile..." />
    {type === 'release' && list.applications.some((row) => row.workflowAvailable === false) && <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Showing fully paid loan candidates. The live API cannot confirm whether gold has already been released, so handover recording is unavailable until the collateral workflow backend is deployed.</p>}
    {list.error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{list.error}{list.error.includes('Route not found') && ' Deploy the collateral workflow backend and database schema to enable this page.'}</p>}
    <div className={`overflow-hidden rounded-xl border-2 shadow-lg ${isDark ? 'border-gold-700 bg-gray-800' : 'border-gold-200 bg-white'}`}>
      <div className="overflow-x-auto"><table className="w-full min-w-max"><thead className={isDark ? 'bg-gray-950 text-gold-300' : 'bg-gold-50 text-gold-900'}><tr>
        {['Loan No.', 'Customer', 'Mobile', 'Maturity', type === 'release' ? 'Closed' : type === 'overdue' ? 'Days overdue' : 'Days past maturity', type === 'release' ? 'Gold packet' : type === 'overdue' ? 'Past due' : 'Outstanding', type === 'auction' ? 'Notice' : 'Gold', 'Action'].map((heading) => <th key={heading} className={`${cell} text-xs font-bold uppercase`}>{heading}</th>)}
      </tr></thead><tbody>{list.applications.map((row) => <tr key={row.id} className={`border-t ${isDark ? 'border-gold-700/40 hover:bg-gray-700' : 'border-gold-100 hover:bg-gold-50/70'}`}>
        <td className={cell}><LoanSoaLink loanId={row.id} loanNo={row.loanNo} isDark={isDark} /></td>
        <td className={`${cell} font-medium`}>{row.customerName}</td><td className={cell}>{row.mobile}</td><td className={cell}>{day(row.maturityDate)}</td>
        <td className={cell}>{type === 'release' ? row.workflowAvailable === false ? 'Paid in full' : day(row.closedAt) : <span className="font-semibold text-rose-600">{type === 'overdue' ? row.overdueDays || row.daysPastMaturity : row.daysPastMaturity} days</span>}</td>
        <td className={cell}>{type === 'release' ? row.packetReference || 'Missing' : <span className="font-semibold text-rose-600">{money(type === 'overdue' ? row.overdueAmount || row.outstanding : row.outstanding)}</span>}</td>
        <td className={cell}>{type === 'auction' ? <span className={row.workflowAvailable === false ? 'text-gray-500' : row.notice?.dispatchedAt ? 'text-emerald-600' : row.notice ? 'text-amber-600' : 'text-rose-600'}>{row.workflowAvailable === false ? 'Unavailable' : row.notice?.dispatchedAt ? 'Dispatched' : row.notice ? 'Drafted' : 'Not issued'}</span> : `${row.itemCount} item(s) · ${row.netWeight} g`}</td>
        <td className={cell}><button className={button} onClick={() => open(row)} disabled={loadingDetail} aria-label={`View ${row.loanNo}`}><Eye className="h-4 w-4" /> View</button></td>
      </tr>)}</tbody></table></div>
      {!list.applications.length && <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-500"><FileWarning className="h-5 w-5" />{list.loading ? 'Loading loans...' : `No ${titles[type].toLowerCase()} cases found.`}</div>}
      {list.pagination.total_pages > 0 && <Pagination currentPage={list.page} totalPages={list.pagination.total_pages} onPageChange={list.setPage} totalItems={list.pagination.total} itemsPerPage={list.perPage} onPageSizeChange={list.setPerPage} pageSizeOptions={[10, 20, 50, 100]} isDark={isDark} />}
    </div>

    {detail && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label={`${titles[type]} ${detail.loanNo}`} onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}>
      <div className={`max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border-2 p-5 shadow-2xl ${isDark ? 'border-gold-700 bg-gray-900 text-white' : 'border-gold-300 bg-gold-50 text-gray-900'}`}>
        <div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{detail.loanNo} · {detail.customerName}</h2><p className="text-sm opacity-70">{detail.branchName} · Maturity {day(detail.maturityDate)}</p></div><button className={button} onClick={() => setDetail(null)}>Close</button></div>
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <div className={box}><p className="text-xs uppercase opacity-70">Outstanding</p><p className="text-lg font-bold text-rose-600">{money(detail.outstanding)}</p></div>
          <div className={box}><p className="text-xs uppercase opacity-70">Pledge receipt / vault</p><p className="font-semibold">{detail.packetReference || 'Missing'} / {detail.storageLocation || 'Missing'}</p></div>
          <div className={box}><p className="text-xs uppercase opacity-70">Gold inventory</p><p className="font-semibold">{detail.itemCount} item(s) · {detail.netWeight} g net</p></div>
        </div>
        <div className={`${box} mb-4`}><h3 className="mb-2 font-semibold">Pledged items to verify</h3><div className="grid gap-2 sm:grid-cols-2">{detail.goldItems.map((item, index) => <div key={index} className="rounded-lg border border-gold-300/50 p-2 text-sm">{item.itemType || 'Gold item'} · {item.quantity || 1} pcs · {item.purity || 'Purity not recorded'} · {item.netWeight} g net{item.description ? ` · ${item.description}` : ''}</div>)}</div></div>

        {type === 'release' && (detail.workflowAvailable === false ? <div className={box}><h3 className="font-semibold">Handover status unavailable</h3><p className="mt-2 text-sm">This loan is fully paid. Confirm the physical custody record at the branch; the live API cannot verify or record gold release yet.</p></div> : detail.release ? <div className={box}><h3 className="font-semibold text-emerald-600">Gold released {day(detail.release.releasedAt)}</h3><p className="my-2 text-sm">Recipient: {detail.release.recipientName} · Signed acknowledgement: {detail.release.acknowledgementReference}</p><button className={button} onClick={() => pdf('release')} disabled={pdfBusy}><Download className="h-4 w-4" /> Handover PDF</button></div> : <form onSubmit={submitRelease} className={`${box} space-y-3`}><h3 className="text-lg font-bold">Record physical handover</h3><p className="text-sm opacity-70">Verify identity, original pledge receipt and every item against the assay certificate. Keep the signed handover acknowledgement on file.</p><div className="grid gap-3 sm:grid-cols-2">
          <div><label className={label}>Recipient</label><select className={input} value={release.recipientType} onChange={edit(setRelease, 'recipientType')}><option value="BORROWER">Borrower</option><option value="LEGAL_HEIR">Legal heir</option><option value="AUTHORISED_REPRESENTATIVE">Authorised representative</option></select></div>
          <div><label className={label}>Recipient name</label><input required className={input} value={release.recipientName} onChange={edit(setRelease, 'recipientName')} /></div>
          <div><label className={label}>Identity document type</label><input required className={input} placeholder="Aadhaar, passport, etc." value={release.idType} onChange={edit(setRelease, 'idType')} /></div>
          <div><label className={label}>Last 4 ID characters</label><input required maxLength={4} minLength={4} className={input} value={release.idLastFour} onChange={edit(setRelease, 'idLastFour')} /></div>
          {release.recipientType !== 'BORROWER' && <div><label className={label}>Authority / heir document reference</label><input required className={input} value={release.authorityReference} onChange={edit(setRelease, 'authorityReference')} /></div>}
          <div><label className={label}>Identity verifier</label><input required className={input} value={release.verifierName} onChange={edit(setRelease, 'verifierName')} /></div>
          <div><label className={label}>Vault custodian</label><input required className={input} value={release.custodianName} onChange={edit(setRelease, 'custodianName')} /></div>
          <div><label className={label}>Signed acknowledgement reference</label><input required className={input} value={release.acknowledgementReference} onChange={edit(setRelease, 'acknowledgementReference')} /></div>
        </div><label className="flex gap-2 text-sm"><input type="checkbox" checked={release.itemCheckConfirmed} onChange={edit(setRelease, 'itemCheckConfirmed')} />Every item matched the pledge/assay certificate in the recipient&apos;s presence</label><label className="flex gap-2 text-sm"><input type="checkbox" checked={release.recipientConfirmed} onChange={edit(setRelease, 'recipientConfirmed')} />Recipient confirmed condition and signed the acknowledgement</label><button className={primary} disabled={saving || !release.itemCheckConfirmed || !release.recipientConfirmed}>Confirm gold handover</button></form>)}

        {type === 'overdue' && <div className={`${box} flex flex-wrap items-center justify-between gap-3`}><div><h3 className="font-semibold">Collection follow up</h3><p className="text-sm opacity-70">Past due now: {money(detail.overdueAmount || detail.outstanding)}. Auction queue date: {day(detail.auctionEligibleOn)} (90 days from maturity). Payment or settlement removes the loan from this path.</p></div><Link className={primary} href={`/crm/collect-payment?id=${detail.id}`}>Collect payment</Link></div>}

        {type === 'auction' && <div className="space-y-4"><div className={`${box} flex flex-wrap items-center justify-between gap-3`}><div><h3 className="font-semibold">Settlement remains available</h3><p className="text-sm opacity-70">A notice is a repayment opportunity. Recheck live dues before every action.</p></div><Link className={primary} href={`/crm/collect-payment?id=${detail.id}`}>Collect payment</Link></div>
          <div className={box}><h3 className="mb-2 text-lg font-bold">Auction notice</h3><p className="mb-3 text-sm opacity-70">Use the notice period and borrower language required by the signed loan agreement. Download the PDF, send it through an approved channel, then record dispatch proof and acknowledgement. Creating a notice does not send it.</p>
          {detail.workflowAvailable === false ? <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Notice records are unavailable on the current live API. The eligible loan list is read-only until the collateral workflow backend is deployed.</p> : <>
          {detail.notices.length > 0 && <div className="mb-4 space-y-2">{detail.notices.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-300/50 p-3 text-sm"><div><strong>{item.noticeNumber}</strong> · Due {day(item.responseDueDate)}<p className="opacity-70">{item.dispatchedAt ? `Dispatched ${day(item.dispatchedAt)} via ${item.dispatchChannel}; proof ${item.dispatchReference}` : 'Awaiting dispatch'}{item.acknowledgementReference ? `; acknowledgement ${item.acknowledgementReference}` : ''}</p></div><button className={button} onClick={() => pdf('notice', item.id)} disabled={pdfBusy}><Download className="h-4 w-4" /> PDF</button></div>)}</div>}
          {!detail.notices.some((item) => !item.dispatchedAt) && <form onSubmit={submitNotice} className="flex flex-wrap items-end gap-3"><div><label className={label}>Response due date</label><input required type="date" min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} className={input} value={notice.responseDueDate} onChange={edit(setNotice, 'responseDueDate')} /></div><div><label className={label}>Borrower language</label><input required className={input} value={notice.language} onChange={edit(setNotice, 'language')} /></div><button className={primary} disabled={saving}>Create notice</button></form>}
          {detail.notices[0] && !detail.notices[0].dispatchedAt && <form onSubmit={submitDispatch} className="mt-4 grid gap-3 border-t border-gold-300/50 pt-4 sm:grid-cols-2"><div><label className={label}>Dispatch channel</label><select className={input} value={dispatch.channel} onChange={edit(setDispatch, 'channel')}><option value="REGISTERED_POST">Registered post</option><option value="COURIER">Courier</option><option value="EMAIL">Email</option><option value="HAND_DELIVERY">Hand delivery</option></select></div><div><label className={label}>Dispatch proof / tracking reference</label><input required className={input} value={dispatch.dispatchReference} onChange={edit(setDispatch, 'dispatchReference')} /></div><div><label className={label}>Acknowledgement reference (if received)</label><input className={input} value={dispatch.acknowledgementReference} onChange={edit(setDispatch, 'acknowledgementReference')} /></div><div className="flex items-end"><button className={primary} disabled={saving}>Record notice dispatch</button></div></form>}
          {detail.notices[0]?.dispatchedAt && !detail.notices[0].acknowledgementReference && <form onSubmit={submitAcknowledgement} className="mt-4 flex flex-wrap items-end gap-3 border-t border-gold-300/50 pt-4"><div className="min-w-64 flex-1"><label className={label}>Acknowledgement proof / reference</label><input required className={input} value={acknowledgement} onChange={(event) => setAcknowledgement(event.target.value)} /></div><button className={primary} disabled={saving}>Record acknowledgement</button></form>}
          </>}
          </div><p className="text-xs opacity-70">Auction scheduling and sale require separate approval, public advertisements, current valuation and reserve price checks. This page records notice preparation and dispatch only.</p></div>}
      </div>
    </div>}
  </div>;
}

'use client';

import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { padding: 34, fontFamily: 'Helvetica', fontSize: 9, color: '#1f2937' },
  eyebrow: { color: '#9a742c', fontFamily: 'Helvetica-Bold', fontSize: 10, marginBottom: 5 },
  title: { fontFamily: 'Helvetica-Bold', fontSize: 19, marginBottom: 10 },
  rule: { height: 1, backgroundColor: '#c5a65d', marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 },
  field: { width: '50%', marginBottom: 6, paddingRight: 10 },
  label: { color: '#64748b', fontSize: 8 },
  value: { fontFamily: 'Helvetica-Bold', marginTop: 2 },
  heading: { fontFamily: 'Helvetica-Bold', fontSize: 12, color: '#9a742c', marginTop: 8, marginBottom: 7 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#f9f1de', borderBottomWidth: 1, borderBottomColor: '#c5a65d', paddingVertical: 6 },
  row: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#eee7d8', paddingVertical: 6 },
  date: { width: '15%', paddingRight: 5 },
  particular: { width: '37%', paddingRight: 5 },
  amount: { width: '16%', textAlign: 'right', paddingLeft: 5 },
  bold: { fontFamily: 'Helvetica-Bold' },
  note: { marginTop: 13, color: '#64748b', fontSize: 8 },
  footer: { position: 'absolute', bottom: 20, left: 34, right: 34, textAlign: 'right', color: '#94a3b8', fontSize: 8 },
});
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '-';
const money = (value) => `Rs. ${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function LedgerDocument({ statement }) {
  const { loan, entries, schedule } = statement;
  const cents = (value) => Math.round(Number(value || 0) * 100);
  const remainingPrincipal = schedule.reduce((sum, row) => sum + Math.max(0, cents(row.principalDue) - cents(row.principalPaid)), 0) / 100;
  const remainingInterestCharges = schedule.reduce((sum, row) => sum + Math.max(0, cents(row.interestDue) - cents(row.interestPaid)) + Math.max(0, cents(row.chargesDue) - cents(row.chargesPaid)), 0) / 100;
  const fields = [
    ['Loan No.', loan.loanNo], ['Application No.', loan.applicationNo], ['CRN No.', loan.crnNo || '—'],
    ['Customer', loan.customerName], ['Mobile', loan.mobile || '-'],
    ['Branch', loan.branchName || 'Unassigned'], ['Status', loan.status],
    ['Disbursed', date(loan.disbursementDate)], ['Maturity', date(loan.maturityDate)],
    ['Original loan principal', money(loan.principalAmount)], ['Payments received', money(loan.totalReceived)],
    ['Past due now', money(loan.overdueAmount)],
  ];
  return <Document title={`Ledger - ${loan.loanNo}`} author="ATD Gold Loan">
    <Page size="A4" style={styles.page}>
      <Text style={styles.eyebrow}>ATD GOLD LOAN</Text>
      <Text style={styles.title}>Loan Ledger Statement</Text>
      <View style={styles.rule} />
      <View style={styles.grid}>{fields.map(([label, value]) => <View key={label} style={styles.field}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{String(value)}</Text></View>)}</View>
      <Text style={styles.heading}>Amount left to repay</Text>
      <Text>Principal still unpaid {money(remainingPrincipal)} + remaining scheduled interest and charges {money(remainingInterestCharges)} = total outstanding {money(loan.totalOutstanding)}</Text>
      <Text style={styles.note}>Total outstanding includes amounts due later. Past due now: {money(loan.overdueAmount)}.</Text>
      <Text style={styles.heading}>Transaction Ledger</Text>
      <View style={styles.tableHeader}><Text style={[styles.date, styles.bold]}>Date</Text><Text style={[styles.particular, styles.bold]}>Particulars / Reference</Text><Text style={[styles.amount, styles.bold]}>Debit</Text><Text style={[styles.amount, styles.bold]}>Credit</Text><Text style={[styles.amount, styles.bold]}>Running balance</Text></View>
      {entries.map((entry) => <View key={entry.id} style={styles.row} wrap={false}>
        <Text style={styles.date}>{date(entry.date)}</Text>
        <Text style={styles.particular}>{entry.particular}{entry.reference ? ` / ${entry.reference}` : ''}</Text>
        <Text style={styles.amount}>{entry.debit ? money(entry.debit) : '-'}</Text>
        <Text style={styles.amount}>{entry.credit ? money(entry.credit) : '-'}</Text>
        <Text style={styles.amount}>{money(entry.balance)}</Text>
      </View>)}
      <Text style={styles.note}>Interest on collection shows the interest portion of a payment; it is not another payment.</Text>
      <Text style={styles.footer} fixed render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </Page>
  </Document>;
}

export const createLedgerPdf = (statement) => pdf(<LedgerDocument statement={statement} />).toBlob();

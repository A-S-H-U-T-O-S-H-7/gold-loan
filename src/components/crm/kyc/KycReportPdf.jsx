import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { paddingTop: 34, paddingHorizontal: 38, paddingBottom: 48, fontFamily: 'Helvetica', fontSize: 9, color: '#1f2937' },
  header: { backgroundColor: '#17253b', padding: 18, marginBottom: 18 },
  brand: { color: '#e2bd6a', fontSize: 10, fontFamily: 'Helvetica-Bold', letterSpacing: 1.4 },
  title: { color: '#ffffff', fontSize: 20, fontFamily: 'Helvetica-Bold', marginTop: 6 },
  headerMeta: { color: '#d1d9e4', fontSize: 8, marginTop: 7 },
  verified: { alignSelf: 'flex-start', backgroundColor: '#e7f5ec', color: '#167347', paddingHorizontal: 10, paddingVertical: 5, fontFamily: 'Helvetica-Bold', fontSize: 8, marginBottom: 14 },
  section: { marginBottom: 14 },
  sectionTitle: { color: '#805b17', fontFamily: 'Helvetica-Bold', fontSize: 11, borderBottomWidth: 1, borderBottomColor: '#d4b06b', paddingBottom: 5, marginBottom: 8 },
  row: { flexDirection: 'row', marginBottom: 7 },
  field: { width: '50%', paddingRight: 14 },
  label: { color: '#64748b', fontSize: 7.5, marginBottom: 2 },
  value: { color: '#1f2937', fontSize: 9, fontFamily: 'Helvetica-Bold', lineHeight: 1.3 },
  fullField: { marginBottom: 7 },
  documentHeader: { flexDirection: 'row', backgroundColor: '#f7f0e2', paddingVertical: 6, paddingHorizontal: 8 },
  documentRow: { flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 8, borderBottomWidth: 0.5, borderBottomColor: '#e5e7eb' },
  documentName: { width: '58%' },
  documentStatus: { width: '21%' },
  documentText: { fontSize: 8 },
  footer: { position: 'absolute', bottom: 22, left: 38, right: 38, flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.5, borderTopColor: '#d4b06b', paddingTop: 7, color: '#64748b', fontSize: 7 },
});

const documentLabels = {
  aadhaarFront: 'Customer Aadhaar front', aadhaarBack: 'Customer Aadhaar back',
  panCard: 'Customer PAN card', photo: 'Customer photo', addressProof: 'Current address proof',
  nomineeAadhaarFront: 'Nominee Aadhaar front', nomineeAadhaarBack: 'Nominee Aadhaar back',
  nomineePanCard: 'Nominee PAN card',
};

const show = (value) => value === undefined || value === null || value === '' ? 'Not provided' : String(value);
const dateTime = (value) => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : 'Not provided';
const birthDate = (value) => typeof value === 'string' ? value
  : value?.day && value?.month && value?.year ? `${value.day}/${value.month}/${value.year}` : 'Not provided';
const addressType = (value) => value ? String(value).replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()) : 'Not provided';

function Field({ label, value, full = false }) {
  return <View style={full ? styles.fullField : styles.field}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{show(value)}</Text></View>;
}

function Pair({ left, right }) {
  return <View style={styles.row}><Field label={left[0]} value={left[1]} /><Field label={right[0]} value={right[1]} /></View>;
}

function Section({ title, children }) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>;
}

function AddressSection({ title, address }) {
  return <Section title={title}>
    <Pair left={['House / building number', address?.houseNo]} right={['Address type', addressType(address?.type)]} />
    <Field label="Address" value={address?.address} full />
    <Pair left={['State', address?.state]} right={['City', address?.city]} />
    <Pair left={['PIN code', address?.pinCode]} right={['Remark', address?.remark]} />
  </Section>;
}

export default function KycReportPdf({ record }) {
  const kyc = record.kyc || {};
  const details = kyc.details || {};
  const bank = details.bankDetails || {};
  const nominee = details.nominee || {};
  const guarantor = details.guarantor || {};
  const documents = kyc.documents || [];
  const documentTypes = [...new Set([...Object.keys(documentLabels), ...documents.map((item) => item.documentType)])];

  return <Document title={`KYC Verification - ${record.applicationNo || record.id}`} author="ATD Gold Loan" subject="Verified customer KYC record">
    <Page size="A4" style={styles.page}>
      <View style={styles.header}>
        <Text style={styles.brand}>ATD GOLD LOAN</Text>
        <Text style={styles.title}>KYC Verification Report</Text>
        <Text style={styles.headerMeta}>Application {show(record.applicationNo || record.id)}  |  KYC revision {show(kyc.revision)}  |  Verified {dateTime(kyc.verifiedAt)}</Text>
      </View>
      <Text style={styles.verified}>KYC VERIFIED</Text>

      <Section title="Customer details">
        <Pair left={['Full name', details.name || record.name]} right={['Gender', details.gender]} />
        <Pair left={['Aadhaar registered mobile', details.mobile || record.mobile]} right={['Alternative mobile', details.alternativePhone]} />
        <Pair left={['Email', details.email || record.email]} right={['Date of birth', birthDate(details.dob || record.dob)]} />
        <Pair left={['PAN number', details.pan]} right={['Aadhaar number', details.aadhaar]} />
        <Field label="Personal remark" value={details.remark} full />
      </Section>

      <AddressSection title="Current address" address={details.currentAddress} />
      <AddressSection title="Permanent address" address={details.permanentAddress} />

      <Section title="Bank details">
        <Pair left={['Bank name', bank.bankName]} right={['Branch name', bank.branchName]} />
        <Pair left={['Account holder', bank.accountHolderName]} right={['Account type', addressType(bank.accountType)]} />
        <Pair left={['Account number', bank.accountNumber]} right={['IFSC code', bank.ifscCode]} />
        <Field label="Bank remark" value={bank.remark} full />
      </Section>

      <Section title="Nominee details">
        <Pair left={['Name', nominee.name]} right={['Relation', nominee.relation]} />
        <Pair left={['Mobile', nominee.mobile]} right={['Email', nominee.email]} />
        <Pair left={['PAN number', nominee.pan]} right={['Aadhaar number', nominee.aadhaar]} />
        <Field label="Address" value={nominee.address} full />
        <Field label="Remark" value={nominee.remark} full />
      </Section>

      <Section title="Guarantor details">
        <Pair left={['Name', guarantor.name]} right={['Relation', guarantor.relation]} />
        <Pair left={['Mobile', guarantor.mobile]} right={['Email', guarantor.email]} />
        <Field label="Address" value={guarantor.address} full />
        <Field label="Remark" value={guarantor.remark} full />
      </Section>

      <Section title="Documents">
        <View style={styles.documentHeader}><Text style={[styles.documentName, styles.documentText]}>Document</Text><Text style={[styles.documentStatus, styles.documentText]}>Upload</Text><Text style={[styles.documentStatus, styles.documentText]}>Review</Text></View>
        {documentTypes.map((type) => {
          const document = documents.find((item) => item.documentType === type);
          const label = documentLabels[type] || type.replace(/([a-z])([A-Z])/g, '$1 $2');
          return <View key={type} style={styles.documentRow} wrap={false}>
            <View style={styles.documentName}><Text style={styles.documentText}>{label}</Text>{document?.verificationNote && <Text style={styles.label}>Note: {document.verificationNote}</Text>}</View>
            <Text style={[styles.documentStatus, styles.documentText]}>{document ? 'Uploaded' : 'Missing'}</Text>
            <Text style={[styles.documentStatus, styles.documentText]}>{document ? Number(document.isVerified) === 1 ? 'Verified' : 'Pending' : '-'}</Text>
          </View>;
        })}
      </Section>

      <Section title="Verification record">
        <Pair left={['CRN No.', record.crnNo || '-']} right={['Application No.', record.applicationNo || record.id]} />
        <Pair left={['Verified at', dateTime(kyc.verifiedAt)]} right={['Verified by admin ID', kyc.verifiedByAdminId]} />
      </Section>

      <View fixed style={styles.footer}><Text>ATD Gold Loan  |  Confidential KYC record  |  Application {show(record.applicationNo || record.id)}</Text><Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} /></View>
    </Page>
  </Document>;
}

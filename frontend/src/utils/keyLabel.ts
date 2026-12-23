/**
 * A catalogue key as a label people read: `soap_notes` -> "SOAP Notes",
 * `ehr` -> "EHR", `iot_device_sync` -> "IoT Device Sync".
 *
 * Every screen used to title-case keys word by word, so the wizard showed
 * "Ehr" and "Soap Notes". backend/key_label.py holds the same list for the
 * generated apps; tests/key-label.test.cjs checks the two stay equal.
 */
export const KEY_ACRONYMS: Record<string, string> = {
  abdm: 'ABDM', abha: 'ABHA', ai: 'AI', api: 'API', baa: 'BAA', bmi: 'BMI',
  cfr: 'CFR', cpt: 'CPT', crm: 'CRM', csv: 'CSV', ct: 'CT', dicom: 'DICOM',
  ecg: 'ECG', ed: 'ED', eeg: 'EEG', ehr: 'EHR', ekg: 'EKG', emr: 'EMR',
  er: 'ER', eu: 'EU', fhir: 'FHIR', gdpr: 'GDPR', hie: 'HIE', hipaa: 'HIPAA',
  hl7: 'HL7', icd: 'ICD', icu: 'ICU', id: 'ID', ids: 'IDs', iot: 'IoT',
  ivf: 'IVF', kyc: 'KYC', lims: 'LIMS', mfa: 'MFA', mri: 'MRI', nhs: 'NHS',
  npi: 'NPI', ocr: 'OCR', opd: 'OPD', otp: 'OTP', pacs: 'PACS', pdf: 'PDF',
  phi: 'PHI', phr: 'PHR', pii: 'PII', prom: 'PROM', proms: 'PROMs',
  qr: 'QR', rbac: 'RBAC', rcm: 'RCM', rpm: 'RPM', sms: 'SMS', soap: 'SOAP',
  sso: 'SSO', uk: 'UK', '2fa': '2FA',
};

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'via', 'with']);

export function keyToLabel(key: string): string {
  return String(key ?? '')
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((w, i) => {
      const low = w.toLowerCase();
      if (KEY_ACRONYMS[low]) return KEY_ACRONYMS[low];
      if (i > 0 && SMALL_WORDS.has(low)) return low;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}

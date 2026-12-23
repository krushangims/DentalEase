/**
 * A standard's badge in the preview: "HIPAA-ready", never "HIPAA Compliant".
 *
 * Generated code is built to support a standard's controls; whether the app
 * is compliant depends on how it is run, so the preview must not claim it.
 * A suffix starting with "-" is joined to the name ("-ready" -> "HIPAA-ready");
 * any other suffix follows a space. A suffix that says "compliant" or
 * "certified" (an older saved customisation) falls back to "-ready".
 */
/** A standard's name on a badge: a readable label stays as written ("DPDP Act",
 *  not "DPDP ACT"); a bare slug ("hipaa") is put in capitals. */
export function badgeName(standard: string): string {
  const t = String(standard || '');
  return /[a-z]/.test(t) && /[A-Z]/.test(t) ? t : t.toUpperCase();
}

export function complianceBadgeLabel(standard: string, suffix?: string): string {
  const name = badgeName(standard);
  const s = (suffix || '').trim();
  if (!s || /complian|certif/i.test(s)) return `${name}-ready`;
  return s.startsWith('-') ? `${name}${s}` : `${name} ${s}`;
}

/** How a standard's slug reads on a badge (backend compliance_claims.STANDARD_LABELS). */
const BADGE_LABELS: Record<string, string> = {
  hipaa: 'HIPAA', gdpr: 'GDPR', uk_gdpr: 'UK GDPR', ccpa: 'CCPA', cpra: 'CPRA', pipeda: 'PIPEDA',
  lgpd: 'LGPD', pdpa: 'PDPA', popia: 'POPIA', dpdp: 'DPDP Act', hitech: 'HITECH', fhir: 'HL7 FHIR', hl7: 'HL7',
  section508: 'Section 508', section_508: 'Section 508', wcag: 'WCAG 2.1', nist_csf: 'NIST CSF', nis2: 'NIS2',
};
/** Never on a badge or a "built to support" line (backend compliance_claims.NOT_A_BADGE):
 *  certifications need an audit the app cannot have (ISO 27001, SOC 2, HITRUST, PCI DSS);
 *  device and AI regulations need the customer's own clearance (FDA, EU MDR, EU AI Act);
 *  21 CFR Part 11 and 42 CFR Part 2 are never backed by the generated code. */
const NOT_A_BADGE = new Set(['soc2', 'soc_2', 'iso27001', 'iso_27001', 'hitrust', 'pci_dss', 'fda',
  'eu_mdr', 'eu_ai_act', '21_cfr_part_11', '42_cfr_part_2']);

/** The project's standards as badges may show them: readable names, and none that
 *  would claim a certification or a regulator's clearance. */
export function badgeStandards(standards: string[]): string[] {
  const out: string[] = [];
  for (const s of standards || []) {
    const key = String(s || '').trim().toLowerCase().replace(/[-\s]/g, '_');
    if (!key || NOT_A_BADGE.has(key) || NOT_A_BADGE.has(key.replace(/_/g, ''))) continue;
    const label = BADGE_LABELS[key] || key.split('_').filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    if (!out.includes(label)) out.push(label);
  }
  return out;
}

/** Preview text that must not claim compliance: a saved or default text that
 *  says "compliant" / "certified" is replaced by the fallback. */
export function withoutComplianceClaim(text: string | undefined, fallback: string): string {
  return text && !/complian|certif/i.test(text) ? text : fallback;
}

/**
 * Compliance standards configuration.
 * Single source of truth for all compliance-related data.
 */

export interface ComplianceConfig {
  number: number;
  label: string;
  value: string;
  description: string;
  icon: string;
  fullDescription: string;
  jurisdiction: string;
  keyRequirements: string[];
  appImpact: string[];
  recommendationLevel: 'required' | 'recommended' | 'optional';
  category: string;
  /** Idea keywords that suggest this compliance standard */
  ideaKeywords: string[];
  /** Features recommended when this compliance is selected */
  recommendedFeatures: string[];
}

export const COMPLIANCE_STANDARDS: ComplianceConfig[] = [
  {
    number: 1,
    label: 'HIPAA',
    value: 'hipaa',
    description: 'Health Insurance Portability and Accountability Act (US)',
    icon: 'shield',
    fullDescription: 'Federal law requiring protection of sensitive Dental Patient health information. Mandatory for any entity handling Protected Health Information (PHI) in the United States.',
    jurisdiction: 'United States',
    keyRequirements: [
      'PHI encryption at rest and in transit',
      'Role-based access controls (RBAC)',
      'Comprehensive audit logging',
      'Business Associate Agreements (BAA)',
      'Breach notification within 60 days',
    ],
    appImpact: [
      'End-to-end encryption for all health data',
      'User authentication with MFA',
      'Session timeout and auto-logout',
      'Data access audit trail',
    ],
    recommendationLevel: 'required',
    category: 'Healthcare',
    ideaKeywords: ['us', 'america', 'Dental Patient', 'united states', 'hipaa', 'clinic', 'Dental Clinic', 'Dental Record', 'Dental Health Record', 'ehr', 'prescription', 'Dentist', 'Dental Assistant', 'provider'],
    recommendedFeatures: ['patient_management', 'encryption'],
  },
  {
    number: 2,
    label: 'GDPR',
    value: 'gdpr',
    description: 'General Data Protection Regulation (EU)',
    icon: 'public',
    fullDescription: 'EU regulation governing collection and processing of personal data. Applies to any organization handling data of EU residents, regardless of location.',
    jurisdiction: 'European Union',
    keyRequirements: [
      'Explicit consent for data processing',
      'Right to access, rectify, and erase data',
      'Data portability in machine-readable format',
      'Data Protection Impact Assessments (DPIA)',
      '72-hour breach notification',
    ],
    appImpact: [
      'Cookie consent and privacy notices',
      'User data export functionality',
      'Account and data deletion workflows',
      'Data processing records',
    ],
    recommendationLevel: 'recommended',
    category: 'Privacy',
    ideaKeywords: ['eu', 'europe', 'gdpr', 'uk', 'britain', 'international', 'global', 'worldwide', 'privacy', 'data protection', 'consent', 'data rights', 'cross-border'],
    recommendedFeatures: ['data_privacy', 'audit_logging'],
  },
  {
    number: 3,
    label: 'FDA 21 CFR Part 11',
    value: 'fda',
    description: 'FDA regulations for electronic records and signatures',
    icon: 'verified',
    fullDescription: 'FDA regulations for electronic records and electronic signatures in medical device software. Required for Software as a Medical Device (SaMD) and clinical decision support tools.',
    jurisdiction: 'United States',
    keyRequirements: [
      'Electronic signature validation',
      'Complete audit trail for all records',
      'System validation and documentation',
      'Change control procedures',
      'Training documentation for users',
    ],
    appImpact: [
      'Digital signature capture and verification',
      'Immutable audit logs',
      'Version-controlled documentation',
      'User training tracking module',
    ],
    recommendationLevel: 'optional',
    category: 'Medical Device',
    ideaKeywords: ['device', 'Dental Examination', 'fda', 'medical device', 'clinical decision', 'alert', 'flag', 'predict', 'detect', 'monitor', 'wearable', 'sensor', 'diagnostic', 'samd', 'ai-powered', 'machine learning', 'screening', 'illness'],
    recommendedFeatures: ['audit_logging', 'analytics', 'encryption'],
  },
  {
    number: 4,
    label: 'SOC 2',
    value: 'soc2',
    description: 'Service Organization Control 2 - Trust Services Criteria',
    icon: 'security',
    fullDescription: 'Framework for managing customer data based on five trust service criteria: security, availability, processing integrity, confidentiality, and privacy.',
    jurisdiction: 'Global',
    keyRequirements: [
      'Security policies and procedures',
      'System availability monitoring',
      'Data processing integrity controls',
      'Confidentiality safeguards',
      'Annual third-party audits',
    ],
    appImpact: [
      'Infrastructure monitoring and alerting',
      'Incident response procedures',
      'Change management workflows',
      'Vendor risk assessments',
    ],
    recommendationLevel: 'recommended',
    category: 'Security',
    ideaKeywords: ['cloud', 'saas', 'platform', 'api', 'service', 'enterprise', 'multi-tenant', 'web app', 'web application', 'startup', 'hosting', 'infrastructure', 'insurance', 'pharmacy', 'integration', 'third-party', 'external system', 'data exchange', 'notify', 'notification'],
    recommendedFeatures: ['encryption', 'audit_logging', 'analytics'],
  },
  {
    number: 5,
    label: 'ISO 27001',
    value: 'iso27001',
    description: 'Information Security Management System standard',
    icon: 'workspace_premium',
    fullDescription: 'International standard for establishing, implementing, maintaining, and improving an Information Security Management System (ISMS).',
    jurisdiction: 'Global',
    keyRequirements: [
      'Information security risk assessment',
      'Security controls implementation',
      'Continuous improvement processes',
      'Management commitment and review',
      'Internal and external audits',
    ],
    appImpact: [
      'Risk assessment documentation',
      'Security incident management',
      'Business continuity planning',
      'Asset management and classification',
    ],
    recommendationLevel: 'optional',
    category: 'Security',
    ideaKeywords: ['enterprise', 'international', 'global', 'large scale', 'organization', 'corporate', 'security management', 'certification', 'iso'],
    recommendedFeatures: ['encryption', 'access_control', 'audit_logging'],
  },
  {
    number: 6,
    label: 'HITRUST CSF',
    value: 'hitrust',
    description: 'Health Information Trust Alliance Common Security Framework',
    icon: 'health_and_safety',
    fullDescription: 'Comprehensive security framework specifically designed for healthcare. Harmonizes requirements from HIPAA, NIST, ISO 27001, and other standards.',
    jurisdiction: 'United States',
    keyRequirements: [
      'Risk-based controls across 19 domains',
      'Third-party validated assessments',
      'Continuous monitoring requirements',
      'Incident management procedures',
      'Business continuity planning',
    ],
    appImpact: [
      'Multi-factor authentication',
      'Network segmentation',
      'Vulnerability management',
      'Security awareness training',
    ],
    recommendationLevel: 'optional',
    category: 'Healthcare',
    ideaKeywords: ['Dental Clinic', 'health system', 'payer', 'insurance', 'enterprise health', 'healthcare organization', 'comprehensive', 'hitrust', 'pharmacy', 'prior authorization', 'claims', 'coverage', 'insurance company', 'insurance plan'],
    recommendedFeatures: ['encryption', 'audit_logging', 'access_control', 'data_backup'],
  },
  {
    number: 7,
    label: '42 CFR Part 2',
    value: 'cfr42part2',
    description: 'US regulation for substance abuse/behavioral Dental Health Records',
    icon: 'psychology',
    fullDescription: 'Stricter than HIPAA for addiction Dental Treatment data. Governs the confidentiality of substance use disorder (SUD) Dental Patient records maintained by federally assisted programs.',
    jurisdiction: 'United States',
    keyRequirements: [
      'Dental Patient consent before any disclosure',
      'Qualified service organization agreements',
      'Special restrictions on re-disclosure',
      'Court order requirements',
      'Restrictions on use in criminal proceedings',
    ],
    appImpact: [
      'Explicit Dental Patient consent workflows',
      'Segmented access for SUD records',
      'Prohibition on re-disclosure without consent',
      'Special audit logging for behavioral health data',
    ],
    recommendationLevel: 'recommended',
    category: 'Healthcare',
    // Not bare "therapy" / "rehabilitation": a physiotherapy idea ("therapy
    // reports", "rehabilitation plans") got 42 CFR Part 2 (MediRehab 2026-12-04).
    ideaKeywords: ['substance abuse', 'behavioral health', 'addiction', 'mental health', 'counseling', 'addiction therapy', 'opioid', 'drug Dental Treatment', 'drug rehabilitation', 'alcohol rehabilitation', 'substance use disorder', 'SUD'],
    recommendedFeatures: ['encryption', 'audit_logging', 'access_control'],
  },
  {
    number: 8,
    label: 'EU AI Act',
    value: 'eu_ai_act',
    description: 'EU regulation classifying AI systems by risk level',
    icon: 'smart_toy',
    fullDescription: 'EU regulation classifying AI systems by risk level. Healthcare AI is classified as "high-risk" requiring conformity assessments and ongoing monitoring.',
    jurisdiction: 'European Union',
    keyRequirements: [
      'Risk classification and management system',
      'Data governance and quality requirements',
      'Technical documentation and logging',
      'Human oversight mechanisms',
      'Transparency and user notification',
      'Accuracy/robustness/cybersecurity requirements',
    ],
    appImpact: [
      'AI model documentation and versioning',
      'Bias detection and mitigation',
      'Human-in-the-loop decision workflows',
      'User notification of AI-driven decisions',
      'Model performance monitoring dashboards',
    ],
    recommendationLevel: 'recommended',
    category: 'AI Regulation',
    ideaKeywords: ['artificial intelligence', 'AI', 'machine learning', 'algorithm', 'prediction', 'Dental Examination', 'clinical decision', 'automated', 'neural network', 'deep learning', 'NLP', 'chatbot', 'recommendation engine'],
    recommendedFeatures: ['audit_logging', 'analytics', 'data_privacy'],
  },
  {
    number: 9,
    label: 'EU MDR 2017/745',
    value: 'eu_mdr',
    description: 'EU Medical Device Regulation for Software as Medical Device (SaMD)',
    icon: 'medical_services',
    fullDescription: 'EU Medical Device Regulation governing the design, manufacture, and distribution of medical devices including Software as a Medical Device (SaMD).',
    jurisdiction: 'European Union',
    keyRequirements: [
      'Quality management system (QMS)',
      'Clinical evaluation and post-market surveillance',
      'Unique device identification (UDI)',
      'Conformity assessment by notified body',
      'Technical documentation per Annex II/III',
    ],
    appImpact: [
      'QMS-compliant development lifecycle',
      'Adverse event reporting workflows',
      'Traceability from design to production',
      'UDI labeling and registration',
      'Clinical evidence documentation',
    ],
    recommendationLevel: 'optional',
    category: 'Medical Device',
    ideaKeywords: ['medical device', 'SaMD', 'diagnostic', 'clinical', 'CE mark', 'European', 'Dental Treatment', 'implant', 'wearable', 'Dental Patient monitoring', 'class I', 'class II', 'class III', 'notified body'],
    recommendedFeatures: ['audit_logging', 'analytics', 'encryption'],
  },
  {
    number: 10,
    label: 'Section 508 / WCAG 2.1',
    value: 'section508',
    description: 'US accessibility requirements + W3C Web Content Accessibility Guidelines',
    icon: 'accessible',
    fullDescription: 'US Section 508 accessibility requirements combined with W3C Web Content Accessibility Guidelines (WCAG) 2.1 for ensuring digital content is accessible to people with disabilities.',
    jurisdiction: 'United States / Global',
    keyRequirements: [
      'Perceivable content (text alternatives, captions, adaptable layout)',
      'Operable interface (keyboard accessible, sufficient time, no seizure triggers)',
      'Understandable content (readable, predictable, input assistance)',
      'Robust markup (compatible with assistive technologies)',
    ],
    appImpact: [
      'Semantic HTML with ARIA attributes',
      'Keyboard navigation for all functions',
      'Color contrast ratios meeting AA/AAA',
      'Screen reader compatible forms',
      'Focus management and skip navigation',
    ],
    recommendationLevel: 'recommended',
    category: 'Accessibility',
    ideaKeywords: ['accessibility', 'ADA', 'disabled', 'screen reader', 'assistive technology', 'inclusive', 'universal design', 'contrast', 'keyboard navigation', 'ARIA', 'a11y'],
    recommendedFeatures: ['patient_management', 'data_privacy'],
  },
  {
    number: 11,
    label: 'NIS2 Directive',
    value: 'nis2',
    description: 'EU Network and Information Security Directive for essential/important entities',
    icon: 'lan',
    fullDescription: 'EU Network and Information Security Directive for essential and important entities. Healthcare is classified as an essential sector requiring strict cybersecurity measures.',
    jurisdiction: 'European Union',
    keyRequirements: [
      'Risk management measures for ICT',
      'Incident reporting to CSIRT within 24 hours',
      'Supply chain security assessment',
      'Business continuity and crisis management',
      'Vulnerability disclosure policy',
    ],
    appImpact: [
      '24-hour incident notification system',
      'Supply chain vendor assessment',
      'Business continuity procedures',
      'Vulnerability management workflows',
      'Cybersecurity risk dashboards',
    ],
    recommendationLevel: 'optional',
    category: 'Cybersecurity',
    ideaKeywords: ['critical infrastructure', 'essential service', 'incident reporting', 'supply chain', 'cybersecurity', 'network security', 'EU directive', 'essential entity', 'important entity'],
    recommendedFeatures: ['encryption', 'audit_logging', 'data_backup'],
  },
  {
    number: 12,
    label: 'NIST CSF 2.0',
    value: 'nist_csf',
    description: 'US National Institute of Standards and Technology Cybersecurity Framework',
    icon: 'policy',
    fullDescription: 'US National Institute of Standards and Technology Cybersecurity Framework 2.0. Provides a structured approach to managing cybersecurity risk across six core functions.',
    jurisdiction: 'United States',
    keyRequirements: [
      'Govern (organizational context and risk strategy)',
      'Identify (asset management, risk assessment)',
      'Protect (access control, awareness, data security)',
      'Detect (continuous monitoring, anomaly detection)',
      'Respond (incident management, analysis, mitigation)',
      'Recover (recovery planning, improvements)',
    ],
    appImpact: [
      'Asset inventory and classification',
      'Continuous security monitoring',
      'Incident response playbooks',
      'Recovery and restoration procedures',
      'Risk assessment documentation',
    ],
    recommendationLevel: 'optional',
    category: 'Cybersecurity',
    ideaKeywords: ['NIST', 'federal', 'government', 'cybersecurity framework', 'risk management', 'critical infrastructure', 'security controls', 'federal agency'],
    recommendedFeatures: ['encryption', 'audit_logging', 'access_control', 'data_backup'],
  },
];

// ─── Region and the idea's own compliance list ───────────────────────────────
//
// LabFlow's idea said "Operating Region: United States" and named HIPAA,
// HITECH, CLIA and NIST; the saved project had GDPR, EU AI Act, EU MDR and
// NIS2 as well (LF-01), and the generation report then flagged them as
// "selected but the brief does not indicate it". EU-only frameworks are not
// suggested for a US-only idea any more; they stay selectable by hand.

/** Frameworks that only apply in the EU (GDPR, EU AI Act, EU MDR, NIS2). */
export const EU_ONLY_COMPLIANCE: string[] = COMPLIANCE_STANDARDS
  .filter(cs => cs.jurisdiction === 'European Union')
  .map(cs => cs.value);

/** True when the idea's region is the United States ("US", "USA", "United States"...). */
export function isUsOnlyRegion(region?: string): boolean {
  if (!region) return false;
  const r = region.toLowerCase().replace(/[.\s]+/g, ' ').trim();
  return ['us', 'u s', 'usa', 'u s a', 'united states', 'united states of america', 'america']
    .includes(r);
}

/** EU-only framework suggested for a US-only idea: don't pre-select or recommend it. */
export function isOutOfRegion(value: string, region?: string): boolean {
  return isUsOnlyRegion(region) && EU_ONLY_COMPLIANCE.includes(value);
}

/** "NIST CSF" / "nist_csf" / "HIPAA" → the catalogue value, or null when we have no such framework. */
export function findComplianceValue(name: string): string | null {
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (!key) return null;
  const hit = COMPLIANCE_STANDARDS.find(cs =>
    cs.value.replace(/[^a-z0-9]/g, '') === key
    || cs.label.toLowerCase().replace(/[^a-z0-9]+/g, '') === key
    // "NIST CSF" vs the label "NIST CSF 2.0"; "FDA" vs "FDA 21 CFR Part 11"
    || (key.length >= 3 && cs.label.toLowerCase().replace(/[^a-z0-9]+/g, '').startsWith(key)),
  );
  return hit ? hit.value : null;
}

/**
 * The compliance suggestion after applying what the idea states: drop EU-only
 * frameworks for a US-only region, add every named framework we support.
 * Returns the same list when the idea states neither.
 */
export function applyIdeaCompliance(
  suggested: string[],
  facts?: { region?: string; compliance_named?: string[]; compliance_inferred?: string[] } | null,
): string[] {
  const named = facts?.compliance_named || [];
  const inferred = facts?.compliance_inferred || [];
  // Only frameworks that have a card can be selected. DentaCare (2026-10-29)
  // named HITECH; the suggestion carried "hitech" through, the wizard sent
  // "HIPAA, hitech", and the step answered "Please select at least one
  // compliance standard" — stuck. Unsupported ones are shown as "Not
  // supported yet" instead (decision D3).
  const known = (list: string[]) => {
    const out: string[] = [];
    for (const v of list) {
      const value = findComplianceValue(v);
      if (value && !out.includes(value)) out.push(value);
    }
    return out;
  };
  if (!facts || (!facts.region && !named.length && !inferred.length)) {
    return known(suggested);
  }
  const out = known(suggested).filter(v => !isOutOfRegion(v, facts.region));
  // Named in the idea, or needed by the data it describes (patient records →
  // HIPAA) — compliance always follows the idea, never a blank default.
  for (const name of [...named, ...inferred]) {
    const value = findComplianceValue(name);
    if (value && !out.includes(value)) out.push(value);
  }
  return [...out, ...ideaOnlyCompliance(suggested, facts)];
}

/**
 * Frameworks the idea or its region calls for that have no card but are
 * built (DPDP, FHIR): kept, not dropped. HearWell said "Region: India" and
 * named DPDP and FHIR, and was saved with ISO 27001 and SOC 2 only (HW-05).
 * Never one the idea names that we cannot build (`compliance_unsupported`).
 */
export function ideaOnlyCompliance(
  suggested: string[],
  facts?: { compliance_named?: string[]; compliance_inferred?: string[]; compliance_unsupported?: string[] } | null,
): string[] {
  if (!facts) return [];
  const unsupported = facts.compliance_unsupported || [];
  const out: string[] = [];
  for (const v of [...suggested, ...(facts.compliance_named || []), ...(facts.compliance_inferred || [])]) {
    const key = String(v || '').toLowerCase();
    // a key ("dpdp"), not a model's wording of a card ("HIPAA Privacy Rule")
    if (/^[a-z][a-z0-9_]*$/.test(key) && !findComplianceValue(key) && !unsupported.includes(key) && !out.includes(key)) out.push(key);
  }
  return out;
}

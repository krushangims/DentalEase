// Auto-generated from project blueprint. Do not edit by hand.
// Regenerated on every build from the blueprint spec.

/** Register, manage, and search dental patients. */
export interface Patient {
  id?: number | string;
  patient_id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: string;
  phone: string;
  email?: string;
  address?: string;
  insurance_provider?: string;
  insurance_number?: string;
  status: string;
}

/** Book, manage, and track dental appointments. */
export interface Appointment {
  id?: number | string;
  appointment_id: string;
  patient_id: string;
  provider_id: string;
  appointment_date: string;
  appointment_type: string;
  notes?: string;
  status: string;
}

/** Manage digital dental medical records for each patient. */
export interface DentalRecord {
  id?: number | string;
  record_id: string;
  patient_id: string;
  visit_date: string;
  chief_complaint?: string;
  diagnosis?: string;
  clinical_notes?: string;
  status: string;
}

/** Upload, view, and manage dental X-rays and images. */
export interface DentalImage {
  id?: number | string;
  image_id: string;
  patient_id: string;
  upload_date: string;
  image_type: string;
  image_url: string;
  notes?: string;
  status: string;
}

/** Create and track dental treatment plans for patients. */
export interface TreatmentPlan {
  id?: number | string;
  plan_id: string;
  patient_id: string;
  created_date: string;
  plan_details: string;
  progress?: number;
  status: string;
}

/** Issue, manage, and track dental prescriptions. */
export interface Prescription {
  id?: number | string;
  prescription_id: string;
  patient_id: string;
  provider_id: string;
  date_issued: string;
  medications: string;
  notes?: string;
  status: string;
}

/** Manage billing, payments, and invoices for dental services. */
export interface Invoice {
  id?: number | string;
  invoice_id: string;
  patient_id: string;
  date_issued: string;
  amount: number;
  services_rendered: string;
  payment_status: string;
  due_date?: string;
}

/** Schedule and track patient follow-ups and reminders. */
export interface FollowUp {
  id?: number | string;
  followup_id: string;
  patient_id: string;
  scheduled_date: string;
  reminder_sent?: boolean;
  notes?: string;
  status: string;
}

/** Secure doctor-patient and staff communication. */
export interface Message {
  id?: number | string;
  message_id: string;
  sender_id: string;
  recipient_id: string;
  sent_at: string;
  subject: string;
  body: string;
  read?: boolean;
}

/** Manage clinic users, staff, and roles. */
export interface User {
  id?: number | string;
  user_id: string;
  first_name: string;
  last_name: string;
  role: string;
  email: string;
  phone?: string;
  status: string;
}

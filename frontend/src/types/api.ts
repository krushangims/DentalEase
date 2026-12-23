// Auto-generated TypeScript interfaces from API schema

export type gender = 'male' | 'female' | 'other';

export type status = 'active' | 'inactive' | 'pending' | 'completed' | 'cancelled';

export type role = 'dentist' | 'dental_surgeon' | 'dental_assistant' | 'clinic_administrator' | 'patient';

export type file_type = 'image' | 'document' | 'audio' | 'video';

export type payment_status = 'unpaid' | 'paid' | 'overdue';

export type image_type = 'xray' | 'panoramic' | 'periapical' | 'photo';

export type shift_type = 'morning' | 'afternoon' | 'evening' | 'night';

export interface Patient {
  id?: string;
  first_name?: string;
  last_name?: string;
  date_of_birth?: any;
  gender?: any;
  status?: any;
}

export interface Appointment {
  id?: string;
  patient_id?: string;
  provider_id?: string;
  appointment_date?: any;
  status?: any;
}

export interface DentalRecord {
  id?: string;
  patient_id?: string;
  visit_date?: any;
  diagnosis?: any;
  status?: any;
}

export interface Prescription {
  id?: string;
  patient_id?: string;
  provider_id?: string;
  date_issued?: any;
  status?: any;
}

export interface Invoice {
  id?: string;
  patient_id?: string;
  date_issued?: any;
  amount?: number;
  payment_status?: any;
}

export interface User {
  id?: string;
  first_name?: string;
  last_name?: string;
  role?: any;
  email?: string;
}

export interface FileUpload {
  id?: string;
  file_url?: string;
  file_type?: any;
  uploaded_at?: string;
  status?: any;
}

export interface TelehealthSession {
  id?: string;
  patient_id?: string;
  provider_id?: string;
  scheduled_time?: string;
  status?: any;
}

export interface HomeworkTask {
  id?: string;
  patient_id?: string;
  assigned_by?: string;
  due_date?: any;
  status?: any;
}

export interface HealthGoal {
  id?: string;
  patient_id?: string;
  goal?: string;
  progress?: number;
  status?: any;
}

export interface Resource {
  id?: string;
  title?: string;
  category?: string;
  url?: string;
  status?: any;
}

export interface ImagingStudy {
  id?: string;
  patient_id?: string;
  study_date?: any;
  image_type?: any;
  status?: any;
}

export interface StaffSchedule {
  id?: string;
  staff_id?: string;
  shift_date?: any;
  shift_type?: any;
  status?: any;
}

export interface Subscription {
  id?: string;
  user_id?: string;
  plan_id?: string;
  status?: any;
  renewal_date?: any;
}

export interface AuditLog {
  id?: string;
  user_id?: string;
  action?: string;
  timestamp?: string;
  resource?: string;
}

// API Service

export const apiService = {
  auth: {
    login: (data: AuthLogin, params?: Record<string, any>) =>
      api.post<AuthToken>('/api/auth/login', { params }),
    register: (data: AuthRegister, params?: Record<string, any>) =>
      api.post<User>('/api/auth/register', { params }),
    refresh: (params?: Record<string, any>) =>
      api.post<AuthToken>('/api/auth/refresh', { params }),
  },
  patients: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedPatients>('/api/patients', { params }),
    create: (data: Patient, params?: Record<string, any>) =>
      api.post<Patient>('/api/patients', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Patient>('/api/patients/{id}', { params }),
    update: (id: string, data: Patient, params?: Record<string, any>) =>
      api.put<Patient>('/api/patients/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/patients/{id}', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<PaginatedDentalRecords>('/api/patients/{id}/records', { params }),
    records: (id: string, data: DentalRecord, params?: Record<string, any>) =>
      api.post<DentalRecord>('/api/patients/{id}/records', { params }),
  },
  records: {
    getById: (id: string, params?: Record<string, any>) =>
      api.get<DentalRecord>('/api/records/{id}', { params }),
    update: (id: string, data: DentalRecord, params?: Record<string, any>) =>
      api.put<DentalRecord>('/api/records/{id}', { params }),
  },
  appointments: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedAppointments>('/api/appointments', { params }),
    create: (data: Appointment, params?: Record<string, any>) =>
      api.post<Appointment>('/api/appointments', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Appointment>('/api/appointments/{id}', { params }),
    update: (id: string, data: Appointment, params?: Record<string, any>) =>
      api.put<Appointment>('/api/appointments/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/appointments/{id}', { params }),
  },
  providers: {
    getById: (id: string, params?: Record<string, any>) =>
      api.get<ProviderAvailability>('/api/providers/{id}/availability', { params }),
  },
  billing: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedInvoices>('/api/billing/invoices', { params }),
    invoices: (data: Invoice, params?: Record<string, any>) =>
      api.post<Invoice>('/api/billing/invoices', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedClaims>('/api/billing/claims', { params }),
    claims: (data: Claim, params?: Record<string, any>) =>
      api.post<Claim>('/api/billing/claims', { params }),
    payments: (data: Payment, params?: Record<string, any>) =>
      api.post<Payment>('/api/billing/payments', { params }),
  },
  analytics: {
    list: (params?: Record<string, any>) =>
      api.get<AnalyticsDashboard>('/api/analytics/dashboard', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedReports>('/api/analytics/reports', { params }),
    list: (params?: Record<string, any>) =>
      api.get<AnalyticsKPIs>('/api/analytics/kpis', { params }),
    list: (params?: Record<string, any>) =>
      api.get<AnalyticsTrends>('/api/analytics/trends', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedAuditLogs>('/api/analytics/activity', { params }),
  },
  prescriptions: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedPrescriptions>('/api/prescriptions', { params }),
    create: (data: Prescription, params?: Record<string, any>) =>
      api.post<Prescription>('/api/prescriptions', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Prescription>('/api/prescriptions/{id}', { params }),
    update: (id: string, data: Prescription, params?: Record<string, any>) =>
      api.put<Prescription>('/api/prescriptions/{id}', { params }),
    refill: (id: string, params?: Record<string, any>) =>
      api.post<Prescription>('/api/prescriptions/{id}/refill', { params }),
  },
  users: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedUsers>('/api/users', { params }),
    create: (data: User, params?: Record<string, any>) =>
      api.post<User>('/api/users', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<User>('/api/users/{id}', { params }),
    update: (id: string, data: User, params?: Record<string, any>) =>
      api.put<User>('/api/users/{id}', { params }),
    update: (id: string, data: UserRoleUpdate, params?: Record<string, any>) =>
      api.put<User>('/api/users/{id}/role', { params }),
  },
  imaging: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedImagingStudies>('/api/imaging/studies', { params }),
    studies: (data: ImagingStudy, params?: Record<string, any>) =>
      api.post<ImagingStudy>('/api/imaging/studies', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<ImagingStudy>('/api/imaging/studies/{id}', { params }),
  },
  staff: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedStaffSchedules>('/api/staff/schedules', { params }),
    schedules: (data: StaffSchedule, params?: Record<string, any>) =>
      api.post<StaffSchedule>('/api/staff/schedules', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<ProviderAvailability>('/api/staff/{id}/availability', { params }),
  },
  dental: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedDentalRecords>('/api/dental/records', { params }),
    records: (data: DentalRecord, params?: Record<string, any>) =>
      api.post<DentalRecord>('/api/dental/records', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<DentalRecord>('/api/dental/records/{id}', { params }),
  },
  health-goals: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedHealthGoals>('/api/health-goals', { params }),
    create: (data: HealthGoal, params?: Record<string, any>) =>
      api.post<HealthGoal>('/api/health-goals', { params }),
    update: (id: string, data: HealthGoal, params?: Record<string, any>) =>
      api.put<HealthGoal>('/api/health-goals/{id}', { params }),
  },
  uploads: {
    create: (data: FileUpload, params?: Record<string, any>) =>
      api.post<FileUpload>('/api/uploads', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedFileUploads>('/api/uploads', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<FileUpload>('/api/uploads/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/uploads/{id}', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<FileDownload>('/api/uploads/{id}/download', { params }),
  },
  subscriptions: {
    create: (data: Subscription, params?: Record<string, any>) =>
      api.post<Subscription>('/api/subscriptions/create', { params }),
    list: (params?: Record<string, any>) =>
      api.get<Subscription>('/api/subscriptions/status', { params }),
    cancel: (params?: Record<string, any>) =>
      api.post<Subscription>('/api/subscriptions/cancel', { params }),
    upgrade: (data: SubscriptionUpgrade, params?: Record<string, any>) =>
      api.post<Subscription>('/api/subscriptions/upgrade', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedSubscriptionPlans>('/api/subscriptions/plans', { params }),
    webhook: (data: SubscriptionWebhook, params?: Record<string, any>) =>
      api.post<SuccessResponse>('/api/subscriptions/webhook', { params }),
  },
  homework: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedHomeworkTasks>('/api/homework', { params }),
    create: (data: HomeworkTask, params?: Record<string, any>) =>
      api.post<HomeworkTask>('/api/homework', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<HomeworkTask>('/api/homework/{id}', { params }),
    update: (id: string, data: HomeworkTask, params?: Record<string, any>) =>
      api.put<HomeworkTask>('/api/homework/{id}', { params }),
    complete: (id: string, params?: Record<string, any>) =>
      api.post<HomeworkTask>('/api/homework/{id}/complete', { params }),
    review: (id: string, data: HomeworkReview, params?: Record<string, any>) =>
      api.post<HomeworkTask>('/api/homework/{id}/review', { params }),
  },
  resources: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedResources>('/api/resources', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Resource>('/api/resources/{id}', { params }),
    list: (params?: Record<string, any>) =>
      api.get<ResourceCategories>('/api/resources/categories', { params }),
    bookmark: (data: ResourceBookmark, params?: Record<string, any>) =>
      api.post<SuccessResponse>('/api/resources/bookmark', { params }),
  },
  portal: {
    list: (params?: Record<string, any>) =>
      api.get<User>('/api/portal/profile', { params }),
    list: (params?: Record<string, any>) =>
      api.get<HealthSummary>('/api/portal/health-summary', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedFileUploads>('/api/portal/documents', { params }),
    messages: (data: Message, params?: Record<string, any>) =>
      api.post<Message>('/api/portal/messages', { params }),
  },
  telehealth: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedTelehealthSessions>('/api/telehealth/sessions', { params }),
    sessions: (data: TelehealthSession, params?: Record<string, any>) =>
      api.post<TelehealthSession>('/api/telehealth/sessions', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<TelehealthSession>('/api/telehealth/sessions/{id}', { params }),
    join: (id: string, params?: Record<string, any>) =>
      api.post<TelehealthSession>('/api/telehealth/sessions/{id}/join', { params }),
    end: (id: string, params?: Record<string, any>) =>
      api.post<TelehealthSession>('/api/telehealth/sessions/{id}/end', { params }),
  },
};

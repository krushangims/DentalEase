import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { ThemeProvider, CssBaseline, Box, CircularProgress } from '@mui/material';
import theme from './theme';
import { LocaleTheme } from './i18n';
import MainLayout from './layouts/MainLayout';
import { ToastProvider } from './components/ToastProvider';
import { AppProvider } from './context/AppContext';
import NotFound from './pages/NotFound';
import api from './api';
import { loadSession, isStaff, isAdmin } from './auth/session';
import SessionTimeout from './compliance/SessionTimeout';
import ConsentBanner from './compliance/ConsentBanner';
import PrivacyPolicy from './compliance/PrivacyPolicy';
import DataExport from './compliance/DataExport';
import AccountDeletion from './compliance/AccountDeletion';
import PrivacyRequests from './compliance/PrivacyRequests';
import Features from './pages/Features';
import Login from './pages/Login';
import Pricing from './pages/Pricing';
import Signup from './pages/Signup';
import Welcome from './pages/Welcome';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import MyHome from './pages/MyHome';
import DentalImages from './pages/DentalImages';
import DentalRecords from './pages/DentalRecords';
import FollowUps from './pages/FollowUps';
import Patients from './pages/Patients';
import Prescriptions from './pages/Prescriptions';
import Invoices from './pages/Invoices';
import Messages from './pages/Messages';
import AppointmentWorkflow from './pages/AppointmentWorkflow';
import Assistant from './pages/Assistant';
import BookVisit from './pages/BookVisit';
import CarePlans from './pages/CarePlans';
import DentalToothChart from './pages/DentalToothChart';
import Documentation from './pages/Documentation';
import Followup from './pages/Followup';
import Imaging from './pages/Imaging';
import MemberPlans from './pages/MemberPlans';
import MyImaging from './pages/MyImaging';
import MyPlan from './pages/MyPlan';
import MyReminders from './pages/MyReminders';
import MySubscription from './pages/MySubscription';
import MyTeeth from './pages/MyTeeth';
import MyVideoVisits from './pages/MyVideoVisits';
import NoticesSent from './pages/NoticesSent';
import PatientWorkflow from './pages/PatientWorkflow';
import PrescriptionWorkflow from './pages/PrescriptionWorkflow';
import RemindersBoard from './pages/RemindersBoard';
import ScheduleBoard from './pages/ScheduleBoard';
import StaffRoles from './pages/StaffRoles';
import StaffRoster from './pages/StaffRoster';
import TreatmentPlanWorkflow from './pages/TreatmentPlanWorkflow';
import VideoVisits from './pages/VideoVisits';
import WorkingHours from './pages/WorkingHours';
import Help from './pages/Help';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Users from './pages/Users';
import StaffScheduling from './pages/StaffScheduling';
import DischargePlanning from './pages/DischargePlanning';
import HealthGoals from './pages/HealthGoals';

// A screen that belongs to the people running this app, not to its
// customers. The menu already hides these; this is the same decision for an
// address typed straight into the bar.
//
// It is a UI affordance, not authorization -- the data still comes from the
// backend and the backend still has to check. An unknown role is treated as
// staff, so a backend that does not say who this is changes nothing.
const StaffRoute: React.FC = () => {
  const [role, setRole] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    loadSession().then(s => {
      if (alive) { setRole(s.role); setReady(true); }
    });
    return () => { alive = false; };
  }, []);
  if (!ready) return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  if (!isStaff(role)) return <Navigate to="/my-home" replace />;
  return <Outlet />;
};

// /home is each person's own front door: staff to theirs, customers to
// their home. An unknown role is treated as staff, as in StaffRoute.
const HomeByRole: React.FC = () => {
  const [role, setRole] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    loadSession().then(s => { if (alive) { setRole(s.role); setReady(true); } });
    return () => { alive = false; };
  }, []);
  if (!ready) return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  return <Navigate to={isStaff(role) ? "/dashboard" : "/my-home"} replace />;
};

const AdminRoute: React.FC = () => {
  const [role, setRole] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    loadSession().then(s => { if (alive) { setRole(s.role); setReady(true); } });
    return () => { alive = false; };
  }, []);
  if (!ready) return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  if (!isAdmin(role)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
};

const Landing: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const skipAuth = process.env.REACT_APP_SKIP_AUTH === 'true';
  const [auth, setAuth] = React.useState<'loading' | 'ok' | 'fail'>(skipAuth ? 'ok' : 'loading');
  React.useEffect(() => {
    if (skipAuth) return;
    api.get('/api/auth/me').then(() => setAuth('ok')).catch(() => setAuth('fail'));
  }, [skipAuth]);
  if (auth === 'loading') return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  return auth === 'ok' ? <Navigate to="/home" replace /> : children;
};

const PrivateRoute: React.FC = () => {
  const skipAuth = process.env.REACT_APP_SKIP_AUTH === 'true';
  const [auth, setAuth] = React.useState<'loading' | 'ok' | 'fail'>(skipAuth ? 'ok' : 'loading');
  React.useEffect(() => {
    if (skipAuth) return;
    api.get('/api/auth/me').then(() => setAuth('ok')).catch(() => setAuth('fail'));
  }, [skipAuth]);
  if (auth === 'loading') return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  if (auth === 'fail') return <Navigate to="/login" replace />;
  return <Outlet />;
};

const App: React.FC = () => (
  <ThemeProvider theme={theme}>
  <LocaleTheme>
    <CssBaseline />
    <AppProvider>
    <ToastProvider>
      <ConsentBanner />
    <BrowserRouter>
      <SessionTimeout />
      <Routes>
        {/* Public pages — no sidebar */}
        <Route path="/features" element={<Features />} />
        <Route path="/login" element={<Login />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/" element={<Landing><Welcome /></Landing>} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/home" element={<HomeByRole />} />

        {/* Authenticated pages — with sidebar + auth guard */}
        <Route element={<PrivateRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/health-goals" element={<HealthGoals />} />
            <Route path="/discharge-planning" element={<DischargePlanning />} />
            <Route path="/staff-scheduling" element={<StaffScheduling />} />
            <Route path="/my-home" element={<MyHome />} />
            <Route path="/follow-ups" element={<FollowUps />} />
            <Route path="/invoices" element={<Invoices />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/appointment-workflow" element={<AppointmentWorkflow />} />
            <Route path="/book-visit" element={<BookVisit />} />
            <Route path="/followup" element={<Followup />} />
            <Route path="/my-imaging" element={<MyImaging />} />
            <Route path="/my-plan" element={<MyPlan />} />
            <Route path="/my-reminders" element={<MyReminders />} />
            <Route path="/my-subscription" element={<MySubscription />} />
            <Route path="/my-teeth" element={<MyTeeth />} />
            <Route path="/my-video-visits" element={<MyVideoVisits />} />
            <Route path="/patient-workflow" element={<PatientWorkflow />} />
            <Route path="/help" element={<Help />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/data-export" element={<DataExport />} />
            <Route path="/account-deletion" element={<AccountDeletion />} />
            <Route path="/privacy-requests" element={<PrivacyRequests />} />
            <Route element={<StaffRoute />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/dental-images" element={<DentalImages />} />
                <Route path="/dental-records" element={<DentalRecords />} />
                <Route path="/patients" element={<Patients />} />
                <Route path="/prescriptions" element={<Prescriptions />} />
                <Route path="/assistant" element={<Assistant />} />
                <Route path="/care-plans" element={<CarePlans />} />
                <Route path="/tooth-chart" element={<DentalToothChart />} />
                <Route path="/documentation" element={<Documentation />} />
                <Route path="/imaging" element={<Imaging />} />
                <Route path="/member-plans" element={<MemberPlans />} />
                <Route path="/notices-sent" element={<NoticesSent />} />
                <Route path="/prescription-workflow" element={<PrescriptionWorkflow />} />
                <Route path="/reminders-board" element={<RemindersBoard />} />
                <Route path="/schedule-board" element={<ScheduleBoard />} />
                <Route path="/roster" element={<StaffRoster />} />
                <Route path="/treatment-plan-workflow" element={<TreatmentPlanWorkflow />} />
                <Route path="/video-visits" element={<VideoVisits />} />
                <Route path="/working-hours" element={<WorkingHours />} />
            </Route>
            <Route element={<AdminRoute />}>
                <Route path="/staff-roles" element={<StaffRoles />} />
                <Route path="/users" element={<Users />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
    </ToastProvider>
    </AppProvider>
  </LocaleTheme>
  </ThemeProvider>
);

export default App;

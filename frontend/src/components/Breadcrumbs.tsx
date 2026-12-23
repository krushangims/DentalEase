import React from 'react';
import { Breadcrumbs as MuiBreadcrumbs, Link, Typography, Box } from '@mui/material';
import { useLocation, Link as RouterLink } from 'react-router-dom';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';

const NAV_LABELS: Record<string, string> = {
  "/": "Store Home",
  "/account-deletion": "Ask for my data to be deleted",
  "/activity": "Activity",
  "/analysis": "Analysis",
  "/analytics": "Analytics",
  "/appointment-workflow": "Appointment Booking",
  "/appointments": "Appointments",
  "/assistant": "Assistant",
  "/billing": "Billing",
  "/blood-bank": "Blood Bank",
  "/book-visit": "Book a visit",
  "/care-coordination": "Care Coordination",
  "/care-plans": "Care plans",
  "/cart": "Cart",
  "/claims": "Claims",
  "/communication": "Dentist-Dental Patient Communication",
  "/coverage-check": "Coverage Check",
  "/dashboard": "Dashboard",
  "/data-export": "Get a copy of my data",
  "/dental": "Dental",
  "/dental-images": "Dental Images",
  "/dental-records": "Dental Records",
  "/doctor-patient-communication": "Dentist-Dental Patient communication",
  "/doctors": "Dentists",
  "/documentation": "AI Clinical Documentation",
  "/donor-registry": "Donor Registry",
  "/drug-search": "Drug Search",
  "/education": "Education",
  "/elder-care": "Elder Care",
  "/emergency": "Emergency",
  "/ems-dispatch": "EMS Dispatch",
  "/features": "Features",
  "/follow-ups": "Follow-Ups",
  "/followup": "Follow-ups & Reminders",
  "/goals": "Goals",
  "/health-analytics": "Health BI",
  "/health-records": "Dental Health Records",
  "/help": "Help",
  "/home": "Home",
  "/home-care": "Home Care",
  "/home-health": "Home Health",
  "/homework": "Homework",
  "/icu": "ICU",
  "/imaging": "Imaging",
  "/inventory": "Inventory",
  "/invoices": "Billing & Invoices",
  "/lab-results": "Lab Results",
  "/login": "Login",
  "/maternity": "Maternity",
  "/member-plans": "Plans & subscribers",
  "/messages": "Messages",
  "/monitoring": "Monitoring",
  "/mood": "Mood",
  "/my-home": "My Home",
  "/my-imaging": "My scans",
  "/my-plan": "My plan",
  "/my-reminders": "My reminders",
  "/my-subscription": "My subscription",
  "/my-teeth": "My teeth",
  "/my-video-visits": "My video visits",
  "/notices-sent": "Notices sent",
  "/notifications": "Notifications",
  "/nutrition": "Nutrition",
  "/oncology": "Oncology",
  "/operations": "Operations",
  "/orders": "Orders",
  "/patient-hub": "Dental Patient Hub",
  "/patient-registration-and-management": "Dental Patient registration and management",
  "/patient-workflow": "Dental Patient Registration",
  "/patients": "Dental Patients",
  "/patterns": "Patterns",
  "/pharmacy": "Pharmacy",
  "/pharmacy-finder": "Find Pharmacy",
  "/policies": "Policies",
  "/population-health": "Population Health",
  "/prescription-workflow": "Prescription & Billing",
  "/prescriptions": "Prescriptions",
  "/prescriptions/upload": "Upload Prescription",
  "/price-comparison": "Price Compare",
  "/pricing": "Pricing",
  "/privacy": "Privacy notice",
  "/privacy-requests": "Privacy requests",
  "/products": "Products",
  "/profile": "Profile",
  "/public-health": "Public Health",
  "/radiology": "Radiology",
  "/rehabilitation": "Rehabilitation",
  "/reminders-board": "Reminders",
  "/research": "Research",
  "/resources": "Resources",
  "/revenue-cycle": "Revenue Cycle",
  "/roster": "Roster",
  "/safety": "Safety Resources",
  "/schedule-board": "Schedule",
  "/settings": "Settings",
  "/shared-profile": "Shared Profile",
  "/signup": "Signup",
  "/sleep": "Sleep",
  "/staff-roles": "Staff Roles",
  "/subscriptions": "Subscriptions",
  "/surgical": "Surgical",
  "/telemedicine": "Telemedicine",
  "/tests": "Test Catalog",
  "/tooth-chart": "Tooth chart",
  "/treatment-plan-workflow": "Dental Treatment Planning",
  "/treatment-plans": "Dental Treatment Plans",
  "/uploads": "Uploads",
  "/users": "Users & Staff",
  "/veterinary": "Veterinary",
  "/video-visits": "Video visits",
  "/wellness": "Wellness",
  "/working-hours": "Working hours",
};

const Breadcrumbs: React.FC = () => {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  return (
    <Box sx={{ mb: 2 }}>
      <MuiBreadcrumbs separator={<NavigateNextIcon fontSize="small" />} sx={{ fontSize: '0.8rem' }}>
        <Link component={RouterLink} to="/home" underline="hover" color="inherit">Home</Link>
        {segments.map((seg, i) => {
          const path = '/' + segments.slice(0, i + 1).join('/');
          // `\b` — a single backslash here is a Python escape for BACKSPACE,
          // so this shipped as /\x08\w/g, which matches nothing: every
          // breadcrumb read `Home > medical intake` in lowercase.
          const label = NAV_LABELS[path] || seg.replace(/-/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase());
          const isLast = i === segments.length - 1;
          return isLast
            ? <Typography key={path} color="text.primary" sx={{ fontSize: '0.8rem', fontWeight: 600 }}>{label}</Typography>
            : <Link key={path} component={RouterLink} to={path} underline="hover" color="inherit">{label}</Link>;
        })}
      </MuiBreadcrumbs>
    </Box>
  );
};

export default Breadcrumbs;

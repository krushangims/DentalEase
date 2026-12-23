import PageTitle from '../design/PageTitle';
import React, { useEffect, useMemo, useState } from 'react';
import { Box, Typography, Paper, Button, CircularProgress, Chip } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useAppTheme } from '../hooks/useAppTheme';
import api from '../api';
import { hiddenFor, isAdmin, isStaff } from '../auth/session';

// The staff roles this clinic's brief names, in the API's spelling.
const STAFF_ROLE_KEYS = ['clinic_administrator', 'dentist', 'orthodontist', 'dental_surgeon', 'dental_assistant'];
// Menu labels for the screens a role's menu leaves off (MainLayout navGroups).
const SCREEN_LABELS: Record<string, string> = {
  '/dental-images': 'Dental Images',
  '/tooth-chart': 'Tooth chart',
  '/patients': 'Dental Patients',
  '/prescriptions': 'Prescriptions',
  '/care-plans': 'Care plans',
  '/patient-workflow': 'Dental Patient Registration',
  '/prescription-workflow': 'Prescription & Billing',
  '/schedule-board': 'Schedule',
};
const roleKey = (r: unknown): string =>
  String(r ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_').replace(/s$/, '');

const listOf = (d: any): any[] => Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items
  : Array.isArray(d?.results) ? d.results : Array.isArray(d?.data) ? d.data : [];
const nameOf = (o: any): string => String(o?.full_name ?? ([o?.first_name, o?.last_name].filter(Boolean).join(' ') || undefined)
  ?? o?.name ?? o?.title ?? o?.email ?? o?.id ?? '');
const fmtDate = (v: any): string => {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v)
    : d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};

const StaffRoles: React.FC = () => {
  const theme = useAppTheme();
  const navigate = useNavigate();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  useEffect(() => {
    api.get('/api/users', { params: { limit: 500 } })
      .then(r => setUsers(listOf(r?.data)))
      .catch((e: any) => setLoadError(e?.response?.status === 404 ? 'Users are not available yet' : e?.message || 'Failed to load'))
      .finally(() => setLoading(false));
  }, []);
  const groups = useMemo(() => {
    const m: Record<string, any[]> = {};
    // The clinic's staff roles are always listed, even before anyone holds them.
    STAFF_ROLE_KEYS.forEach(k => { m[k] = []; });
    users.forEach(u => {
      const raw = u?.role ?? u?.user_type;
      const role = raw ? roleKey(raw) : 'no_role';
      (m[role] = m[role] || []).push(u);
    });
    return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0]));
  }, [users]);
  const accessOf = (role: string): { full: boolean; customer: boolean; hidden: string[] } => {
    if (role === 'no_role') return { full: false, customer: false, hidden: [] };
    if (isAdmin(role)) return { full: true, customer: false, hidden: [] };
    if (!isStaff(role)) return { full: false, customer: true, hidden: [] };
    return { full: false, customer: false, hidden: hiddenFor(role).map(p => SCREEN_LABELS[p] || p) };
  };
  return (
    <Box sx={{ p: 3, bgcolor: theme.background, minHeight: '100vh', fontFamily: theme.fontFamily }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <PageTitle hint={"StaffRoles"}>Staff Roles</PageTitle>
        <Button variant="outlined" onClick={() => navigate('/users')} sx={{ textTransform: 'none' }}>Manage in Users</Button>
      </Box>
      {loading ? <CircularProgress size={22} /> : loadError ? (
        <Typography sx={{ color: theme.textSecondary }}>{loadError}</Typography>
      ) : (
        <>
          {users.length === 0 && (
            <Paper sx={{ p: 4, mb: 2, textAlign: 'center', border: `1px dashed ${theme.border}`, bgcolor: theme.surface }}>
              <Typography sx={{ color: theme.textSecondary }}>No staff yet. Add people in Users and give each a role.</Typography>
            </Paper>
          )}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', xl: '1fr 1fr 1fr' }, gap: 2, alignItems: 'start' }}>
            {groups.map(([role, members]) => {
              const access = accessOf(role);
              return (
                <Paper key={role} sx={{ p: 2.5, border: `1px solid ${theme.border}`, bgcolor: theme.surface, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
                    <Typography sx={{ fontWeight: 700, color: theme.text, textTransform: 'capitalize' }}>
                      {role === 'no_role' ? 'No role' : role.replace(/_/g, ' ')}
                    </Typography>
                    <Chip size="small" label={members.length} />
                  </Box>
                  {members.length === 0 ? (
                    <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary, py: 0.75 }}>No one has this role yet</Typography>
                  ) : members.map((u, i) => (
                    <Box key={u.id ?? i} sx={{ py: 0.75, borderTop: i ? `1px solid ${theme.border}` : 'none' }}>
                      <Typography sx={{ fontSize: '0.9rem', color: theme.text, overflowWrap: 'anywhere' }}>{nameOf(u)}</Typography>
                      {u.email && <Typography sx={{ fontSize: '0.78rem', color: theme.textSecondary, overflowWrap: 'anywhere' }}>{u.email}</Typography>}
                    </Box>
                  ))}
                  <Box sx={{ mt: 1.5, pt: 1.5, borderTop: `1px solid ${theme.border}` }}>
                    <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: theme.text, mb: 0.75 }}>What this role can do</Typography>
                    {access.full ? (
                      <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>Full access</Typography>
                    ) : access.customer ? (
                      <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>Patient screens only, limited to their own records</Typography>
                    ) : role === 'no_role' ? (
                      <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>No role given yet. Set one in Users.</Typography>
                    ) : access.hidden.length === 0 ? (
                      <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary }}>All staff screens except the admin-only ones</Typography>
                    ) : (
                      <>
                        <Typography sx={{ fontSize: '0.85rem', color: theme.textSecondary, mb: 0.75 }}>All staff screens except:</Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                          {access.hidden.map(label => <Chip key={label} size="small" variant="outlined" label={label} />)}
                        </Box>
                      </>
                    )}
                  </Box>
                </Paper>
              );
            })}
          </Box>
        </>
      )}
    </Box>
  );
};

export default StaffRoles;

import PageTitle from '../design/PageTitle';
import React, { useState, useEffect } from 'react';
import { Box, Typography, TextField, Button, Paper, CircularProgress } from '@mui/material';
import { useAppTheme } from '../hooks/useAppTheme';
import { useToast } from '../components/ToastProvider';
import api from '../api';

interface FormState { [k: string]: any; }

const REQUIRED_FIELDS: string[] = ["user_id", "first_name", "last_name", "email", "role"];
const EMAIL_FIELDS: string[] = ["email"];

const Profile: React.FC = () => {
  const theme = useAppTheme();
  const showToast = useToast();
  const [form, setForm] = useState<FormState>({ user_id: "", first_name: "", last_name: "", email: "", phone: "", role: "" });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Single-entity form: unwrap r.data OR r.data.data (wrapper) OR r.data.item
    api.get('/api/profile')
      .then(r => {
        const d = r?.data;
        const payload = (d && typeof d === 'object' && !Array.isArray(d))
          ? (d.data && typeof d.data === 'object' ? d.data : (d.item && typeof d.item === 'object' ? d.item : d))
          : d;
        if (payload && typeof payload === 'object') setForm({ ...{ user_id: "", first_name: "", last_name: "", email: "", phone: "", role: "" }, ...payload });
      })
      .catch(err => {
        // 404 is fine for a new user — they haven't saved yet. Surface
        // anything else to the console so it's not invisible.
        if (err?.response?.status !== 404) {
          console.error('[profile] load failed:', err?.response?.status, err?.message);
        }
      })
      .finally(() => {
        setLoading(false);
        // A new account has saved nothing yet, so a required email field
        // started empty and the first Save failed validation
        // (healthcare_marketplace001234 Settings: "notification email").
        // The signed-in user's own address is the obvious starting value.
        if (EMAIL_FIELDS.length) {
          api.get('/api/auth/me').then(r => {
            const u: any = r?.data?.user ?? r?.data ?? {};
            if (!u?.email) return;
            setForm(prev => {
              const next = { ...prev };
              EMAIL_FIELDS.forEach(f => { if (!next[f]) next[f] = u.email; });
              return next;
            });
          }).catch(() => {});
        }
      });
  }, []);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    for (const f of REQUIRED_FIELDS) {
      const v = form[f];
      if (v === undefined || v === null || v === '' ||
          (typeof v === 'string' && v.trim() === '')) {
        errors[f] = 'This field is required';
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      showToast('Please fix the errors in the form', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.put('/api/profile', form);
      showToast('Profile saved', 'success');
    } catch {
      showToast('Save failed. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, bgcolor: theme.background, minHeight: '100vh', fontFamily: theme.fontFamily }}>
      {/* The dashboard's header: heading and one muted line on the left, the
          main action on the right; the form sits in one white bordered card. */}
      <Box sx={{ maxWidth: 720, display: 'flex', alignItems: { xs: 'flex-start', sm: 'flex-end' },
                 justifyContent: 'space-between', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, mb: 3 }}>
        <Box sx={{ minWidth: 0 }}>
          <PageTitle hint={"Profile"}>
            Profile
          </PageTitle>
          <Typography sx={{ color: theme.textSecondary, fontSize: '0.9375rem', mt: 0.5 }}>
            Review your details and save any changes.
          </Typography>
        </Box>
      </Box>

      <Paper elevation={0} sx={{ p: 3, maxWidth: 720, borderRadius: theme.borderRadius + 'px', border: `1px solid ${theme.border}`,
                                 bgcolor: theme.surface, boxShadow: 'none' }}>
        <TextField fullWidth margin="normal" label="User ID" name="user_id" type="text" required value={form.user_id ?? ""} onChange={e => setForm({ ...form, user_id: e.target.value })} error={!!formErrors.user_id} helperText={formErrors.user_id || ""} />
        <TextField fullWidth margin="normal" label="First Name" name="first_name" type="text" required value={form.first_name ?? ""} onChange={e => setForm({ ...form, first_name: e.target.value })} error={!!formErrors.first_name} helperText={formErrors.first_name || ""} />
        <TextField fullWidth margin="normal" label="Last Name" name="last_name" type="text" required value={form.last_name ?? ""} onChange={e => setForm({ ...form, last_name: e.target.value })} error={!!formErrors.last_name} helperText={formErrors.last_name || ""} />
        <TextField fullWidth margin="normal" label="Email" name="email" type="text" required value={form.email ?? ""} onChange={e => setForm({ ...form, email: e.target.value })} error={!!formErrors.email} helperText={formErrors.email || ""} />
        <TextField fullWidth margin="normal" label="Phone" name="phone" type="text" value={form.phone ?? ""} onChange={e => setForm({ ...form, phone: e.target.value })} error={!!formErrors.phone} helperText={formErrors.phone || ""} />
        <TextField fullWidth margin="normal" label="Role" name="role" type="select" required value={form.role ?? ""} onChange={e => setForm({ ...form, role: e.target.value })} error={!!formErrors.role} helperText={formErrors.role || ""} />
        <Box sx={{ mt: 3, display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
          <Button type="submit" variant="contained" onClick={handleSave} disabled={saving}
            sx={{ bgcolor: theme.primary, textTransform: 'none', fontWeight: 600, borderRadius: '8px', boxShadow: 'none',
                  '&:hover': { bgcolor: theme.primaryDark || theme.primary, boxShadow: 'none' } }}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
};

export default Profile;

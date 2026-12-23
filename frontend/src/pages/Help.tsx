import PageTitle from '../design/PageTitle';
import React, { useEffect, useMemo, useState } from 'react';
import { Box, Typography, Accordion, AccordionSummary, AccordionDetails, TextField, InputAdornment } from '@mui/material';
import { ExpandMore as ExpandMoreIcon, Search as SearchIcon } from '@mui/icons-material';
import { useAppTheme } from '../hooks/useAppTheme';
import { loadSession, isStaff } from '../auth/session';

const ITEMS: { q: string; a: string; staff: boolean }[] = [{"q": "How do I add a new dental image?", "a": "Open Dental Images in the menu and press Add Dental Image. Fill in the form and press Save.", "staff": true}, {"q": "How do I change or remove a dental image?", "a": "Open Dental Images and use the pencil (edit) or bin (delete) on its row.", "staff": true}, {"q": "How do I add a new dental record?", "a": "Open Dental Records in the menu and press Add Dental Record. Fill in the form and press Save.", "staff": true}, {"q": "How do I change or remove a dental record?", "a": "Open Dental Records and use the pencil (edit) or bin (delete) on its row.", "staff": true}, {"q": "How do I add a new follow-up?", "a": "Open Follow-Ups in the menu and press Add Follow-Up. Fill in the form and press Save.", "staff": false}, {"q": "How do I change or remove a follow-up?", "a": "Open Follow-Ups and use the pencil (edit) or bin (delete) on its row.", "staff": false}, {"q": "How do I add a new Dental Patient?", "a": "Open Dental Patients in the menu and press Add Dental Patient. Fill in the form and press Save.", "staff": true}, {"q": "How do I change or remove a Dental Patient?", "a": "Open Dental Patients and use the pencil (edit) or bin (delete) on its row.", "staff": true}, {"q": "How do I add a new prescription?", "a": "Open Prescriptions in the menu and press Add Prescription. Fill in the form and press Save.", "staff": true}, {"q": "How do I change or remove a prescription?", "a": "Open Prescriptions and use the pencil (edit) or bin (delete) on its row.", "staff": true}, {"q": "How do I add a new billing & invoice?", "a": "Open Billing & Invoices in the menu and press Add Billing & Invoice. Fill in the form and press Save.", "staff": false}, {"q": "How do I change or remove a billing & invoice?", "a": "Open Billing & Invoices and use the pencil (edit) or bin (delete) on its row.", "staff": false}, {"q": "How do I add a new message?", "a": "Open Messages in the menu and press Add Message. Fill in the form and press Save.", "staff": false}, {"q": "How do I change or remove a message?", "a": "Open Messages and use the pencil (edit) or bin (delete) on its row.", "staff": false}, {"q": "How do I change my details?", "staff": false, "a": "Open Profile from the menu, press Edit, change what you need and press Save."}];

const Help: React.FC = () => {
  const theme = useAppTheme();
  const [search, setSearch] = useState('');
  const [staff, setStaff] = useState(true);
  useEffect(() => { loadSession().then(s => setStaff(isStaff(s.role))); }, []);
  const shown = useMemo(() => ITEMS.filter(i => (staff || !i.staff) &&
    (!search || (i.q + ' ' + i.a).toLowerCase().includes(search.toLowerCase()))), [search, staff]);
  return (
    <Box sx={{ p: 3, maxWidth: 1280, bgcolor: theme.background, minHeight: '100vh', fontFamily: theme.fontFamily }}>
      <PageTitle hint={"Help"}>Help</PageTitle>
      <Typography sx={{ color: theme.textSecondary, mb: 3 }}>How to do the everyday things in DentalEase.</Typography>
      <TextField fullWidth size="small" placeholder="Search help..." value={search}
        onChange={e => setSearch(e.target.value)} sx={{ mb: 2 }}
        InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
      {shown.length === 0 ? (
        <Typography sx={{ color: theme.textSecondary }}>Nothing matches "{search}".</Typography>
      ) : shown.map((i, n) => (
        <Accordion key={n} disableGutters variant="outlined" sx={{ mb: 1, bgcolor: theme.surface,
          border: `1px solid ${theme.border}`, borderRadius: theme.borderRadius + 'px !important', '&:before': { display: 'none' } }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography sx={{ fontWeight: 600, color: theme.text }}>{i.q}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Typography sx={{ color: theme.textSecondary }}>{i.a}</Typography>
          </AccordionDetails>
        </Accordion>
      ))}
    </Box>
  );
};

export default Help;

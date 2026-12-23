/**
 * Privacy choices for DentalEase: opt-in, recorded as chosen.
 *
 * Continuing to browse is not consent under any law this is built for,
 * and the banner names no law: the privacy notice does. Only what is
 * ticked is recorded, and sent to the server for a signed-in person.
 */

import React, { useState, useEffect, useRef } from "react";
import { Paper, Typography, Button, Checkbox, FormControlLabel, Stack, Box, Link } from "@mui/material";
import { useAppTheme } from "../hooks/useAppTheme";
import api from "../api";

interface ConsentPreferences {
  essential: boolean;
  gdpr_consent: boolean;
  [key: string]: boolean;
}

const defaultPreferences: ConsentPreferences = {
  essential: true,
  gdpr_consent: false,
  "patient_management": false,
  "ehr": false,
  "appointment_scheduling": false,
  "billing": false,
  "prescription_management": false
};

const ConsentBanner: React.FC = () => {
  const theme = useAppTheme();
  const [visible, setVisible] = useState(false);
  const [preferences, setPreferences] = useState<ConsentPreferences>(defaultPreferences);

  useEffect(() => {
    const stored = localStorage.getItem("cookie_consent");
    if (!stored) setVisible(true);
  }, []);

  // Kept on this device, and on the server for a signed-in person
  // (/api/gdpr/consents). Without a server the device copy still holds.
  const save = (chosen: ConsentPreferences) => {
    localStorage.setItem("cookie_consent", JSON.stringify(chosen));
    // Signed in or not is the login cookie's business (httpOnly, not
    // readable here). Asked with fetch, not the api client, so a visitor of
    // a public page is not sent to the sign-in by its 401.
    fetch((import.meta.env.VITE_API_URL || '') + '/api/auth/me', { credentials: 'include' })
      .then(r => {
        if (!r.ok) return;
        Object.entries(chosen).filter(([k]) => k !== 'essential').forEach(([k, v]) => {
          api.post('/api/gdpr/consents', { consent_type: k, granted: !!v }).catch(() => {});
        });
      })
      .catch(() => {});
    setVisible(false);
  };

  const handleAcceptAll = () => {
    const accepted = { ...defaultPreferences };
    Object.keys(accepted).forEach((k) => { accepted[k] = true; });
    save(accepted);
  };

  // only what was ticked
  const handleAcceptSelected = () => save({ ...preferences, essential: true });

  const handleReject = () => {
    const none = { ...defaultPreferences };
    Object.keys(none).forEach((k) => { none[k] = k === 'essential'; });
    save(none);
  };

  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!visible || !box.current) return;
    const keep = () => { document.body.style.paddingBottom = (box.current?.offsetHeight || 0) + 'px'; };
    keep();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(keep) : null;
    ro?.observe(box.current);
    window.addEventListener('resize', keep);
    return () => { ro?.disconnect(); window.removeEventListener('resize', keep); document.body.style.paddingBottom = ''; };
  }, [visible]);

  if (!visible) return null;

  return (
    <Paper ref={box} elevation={8} sx={{ position: "fixed", bottom: 0, left: 0, right: 0,
                 zIndex: 9999, p: { xs: 2, sm: 3 }, borderRadius: 0, maxHeight: '60vh', overflowY: 'auto',
                 borderTop: `1px solid ${theme.border}`,
                 bgcolor: theme.surface, color: theme.text }}>
      <Typography component="h2" sx={{ fontWeight: 700, mb: 1, color: theme.text }}>
        Your privacy choices
      </Typography>
      <Typography sx={{ color: theme.textSecondary, mb: 2 }}>
        Essential storage keeps you signed in. Choose what else you allow; you can change it at any time.
        {' '}<Link href="/privacy">Privacy notice</Link>
      </Typography>
      <Box sx={{ mb: 2 }}>
        <FormControlLabel control={<Checkbox checked disabled size="small" />}
                          label="Essential" />
        <FormControlLabel
          control={<Checkbox size="small"
            checked={preferences["patient_management"]}
            onChange={(e) => setPreferences({ ...preferences, "patient_management": e.target.checked })} />}
          label="Patient record management" />
        <FormControlLabel
          control={<Checkbox size="small"
            checked={preferences["ehr"]}
            onChange={(e) => setPreferences({ ...preferences, "ehr": e.target.checked })} />}
          label="Electronic health record access" />
        <FormControlLabel
          control={<Checkbox size="small"
            checked={preferences["appointment_scheduling"]}
            onChange={(e) => setPreferences({ ...preferences, "appointment_scheduling": e.target.checked })} />}
          label="Appointment scheduling" />
        <FormControlLabel
          control={<Checkbox size="small"
            checked={preferences["billing"]}
            onChange={(e) => setPreferences({ ...preferences, "billing": e.target.checked })} />}
          label="Billing and payment processing" />
        <FormControlLabel
          control={<Checkbox size="small"
            checked={preferences["prescription_management"]}
            onChange={(e) => setPreferences({ ...preferences, "prescription_management": e.target.checked })} />}
          label="Prescription tracking" />
      </Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
        <Button variant="contained" onClick={handleAcceptAll}
                sx={{ bgcolor: theme.primary, textTransform: "none", fontWeight: 600,
                      borderRadius: theme.borderRadius + "px",
                      "&:hover": { bgcolor: theme.primary, opacity: 0.9 } }}>
          Accept all
        </Button>
        <Button variant="outlined" onClick={handleAcceptSelected}
                sx={{ textTransform: "none", fontWeight: 600, color: theme.text,
                      borderColor: theme.border,
                      borderRadius: theme.borderRadius + "px" }}>
          Accept selected
        </Button>
        <Button variant="text" onClick={handleReject}
                sx={{ textTransform: "none", fontWeight: 600,
                      color: theme.textSecondary }}>
          Reject non-essential
        </Button>
      </Stack>
    </Paper>
  );
};

export default ConsentBanner;
